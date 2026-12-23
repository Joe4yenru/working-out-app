// 兩層儲存：先寫瀏覽器（離線也能記），再同步到這個 artifact 的雲端資料庫（換手機、清快取都還在）。
import { emptyState, parseBackup } from './core.js';
import { reconcile, acknowledged } from './sync.js';

const KEY = 'liftlog:v1';
const BACKUP_AT = 'liftlog:backup-at';
let base = {}, uid = null;

// 讀不懂的資料不能直接蓋掉：先另存一份，再從空白開始。
export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return { state: emptyState(), problem: null };
    const { sync, ...state } = parseBackup(raw);
    if (sync?.base) { base = sync.base; uid = sync.uid; }
    return { state, problem: null };
  } catch (err) {
    try { if (raw) localStorage.setItem(`liftlog:broken-${Date.now()}`, raw); } catch { /* 空間不足也不擋啟動 */ }
    return { state: emptyState(), problem: `讀不到先前的資料（${err.message}），已另外保留原始內容` };
  }
}

function saveLocal(state) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...state, sync: { base, uid } })); return true; } catch { return false; }
}

// 同一台裝置開了兩個分頁：另一頁存檔後這頁跟上，才不會用舊內容蓋回去
addEventListener('storage', e => { if (e.key === KEY && e.newValue) hooks?.apply(load().state); });

// ---------- 雲端 ----------

let hooks = null, notes = null, remote = null, busy = false, timer = 0, wait = 0;
// 不在 Claude 裡開啟（例如 GitHub Pages）：沒有雲端，只存在這台裝置
export const alone = !window.claude && window.self === window.top;
export let status = alone ? 'device' : 'connecting'; // connecting | synced | saving | offline | local | full
const setStatus = s => { if (s !== status) { status = s; hooks?.status(); } };

export function save(state) {
  const ok = saveLocal(state);
  if (notes) { if (status === 'synced') setStatus('saving'); schedule(700); }
  return ok || (notes !== null && remote !== null);
}

const schedule = ms => { clearTimeout(timer); timer = setTimeout(flush, ms); };

async function flush() {
  if (!remote || busy) return;
  busy = true;
  let r = reconcile(hooks.get(), base, remote), failed = null;
  // 推送前先讀這幾份的最新版，才不會拿離線期間的舊快照蓋掉別台裝置的變更
  try {
    const active = hooks.get().active, ids = Object.keys(r.push);
    if (r.push.meta && active && !ids.includes(`s-${active.id}`)) ids.push(`s-${active.id}`); // 可能已被另一台按結束
    const fresh = await Promise.all(ids.map(id => notes.doc(id).get()));
    const now = { ...remote };
    fresh.forEach((d, i) => { if (d.exists && d.data().at >= (now[ids[i]]?.at ?? 0)) now[ids[i]] = d.data(); });
    remote = now;
    r = reconcile(hooks.get(), base, remote);
  } catch (err) { failed = err; r = { ...r, push: {} }; }
  base = r.base;
  if (r.changed) hooks.apply(r.state);
  saveLocal(hooks.get());
  for (const [id, doc] of Object.entries(r.push)) {
    try {
      await notes.doc(id).set(doc);
      base = { ...base, [id]: acknowledged(doc) };
      remote = { ...remote, [id]: doc };
    } catch (err) { failed = err; break; }
  }
  saveLocal(hooks.get());
  busy = false;
  if (failed) {
    if (['quota_exceeded', 'invalid_argument', 'revoked', 'not_granted', 'capability_disabled'].includes(failed.code)) return setStatus('full');
    setStatus('offline');
    wait = Math.min(60000, wait * 2 || 4000);
    return schedule(wait);
  }
  wait = 0;
  // 寫入期間又有新的變動就再跑一輪
  const again = reconcile(hooks.get(), base, remote);
  if (again.changed || Object.keys(again.push).length) schedule(300); else setStatus('synced');
}

export async function connect(h) {
  hooks = h;
  if (alone) return;
  const slow = setTimeout(() => setStatus('offline'), 10000);
  try {
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]);
    const id = await user?.id();
    if (!db || !id) { clearTimeout(slow); return setStatus('local'); }
    if (uid !== id) { base = {}; uid = id; }
    notes = db.collection(`data/users/${id}`);
    notes.onSnapshot(snap => {
      if (snap.metadata.fromCache) return;
      clearTimeout(slow);
      const seen = {};
      for (const d of snap.docs) seen[d.id] = d.data();
      // 自己剛寫入的版本可能比這份快照新
      for (const k in remote ?? {}) if (!seen[k] || seen[k].at < remote[k].at) if (remote[k].at === base[k]?.at) seen[k] = remote[k];
      remote = seen;
      schedule(0);
    }, () => { clearTimeout(slow); notes = remote = null; setStatus('local'); });
  } catch { clearTimeout(slow); setStatus('local'); }
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && notes) { clearTimeout(timer); flush(); } });
addEventListener('online', () => { if (notes) schedule(0); });

export const askPersistence = () => navigator.storage?.persist?.().catch(() => false);
export const backupAt = () => { try { return Number(localStorage.getItem(BACKUP_AT)) || null; } catch { return null; } };
export const markBackup = now => { try { localStorage.setItem(BACKUP_AT, String(now)); } catch { /* 只影響提示 */ } };
export const forgetBackup = () => { try { localStorage.removeItem(BACKUP_AT); } catch { /* 只影響提示 */ } };
