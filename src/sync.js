// 本機與雲端的合併規則。純邏輯，不碰網路，可用 node --test 驗證。
// 每次訓練一份文件（s-<id>），其餘（項目、規劃、進行中訓練）一份 meta。
// base 記錄每份文件上次兩邊一致時的雜湊，藉此分辨是哪一邊改過。刪除會留下墓碑，舊裝置才不會把它傳回來。
import { DEFAULT_PROMPT, emptyState, parseBackup } from './core.js';
import { removeDemo } from './demo.js';
import { metaOf } from './catalog.js';

const NONE = 'x';
const canon = v => Array.isArray(v) ? `[${v.map(canon).join()}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canon(v[k])}`).join()}}`
  : JSON.stringify(v);

function hash(doc) {
  if (!doc || doc.gone) return NONE;
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const ch of canon(doc.body)) {
    const n = ch.codePointAt(0);
    a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

export function toDocs(state) {
  const { sessions, exercises, prompt, active } = removeDemo(state);
  const docs = {};
  if (exercises.length || active || prompt !== DEFAULT_PROMPT) docs.meta = { body: { exercises, prompt, active } };
  for (const s of sessions) docs[`s-${s.id}`] = { body: s };
  return docs;
}

function valid(id, doc) {
  if (doc.gone) return true;
  try {
    parseBackup(JSON.stringify(id === 'meta' ? { ...emptyState(), ...doc.body } : { ...emptyState(), sessions: [doc.body] }));
    return true;
  } catch { return false; }
}

const rename = (h, alias) => (h.log.some(l => alias[l.exId]) ? { ...h, log: h.log.map(l => ({ ...l, exId: alias[l.exId] ?? l.exId })) } : h);

// 兩台裝置都改過項目：聯集，本機的規劃優先
function mergeMeta(mine, theirs, sessionIds) {
  const have = new Set(mine.exercises.map(e => e.id)), alias = {};
  // 兩台各自加了同一個項目：併成一個，紀錄改指到同一個 id
  for (const e of theirs.exercises) {
    const cat = metaOf(e).cat, twin = !have.has(e.id) && mine.exercises.find(x => x.name === e.name || (cat && metaOf(x).cat === cat));
    if (twin) alias[e.id] = twin.id;
  }
  const open = [mine.active, theirs.active].filter(a => a && !sessionIds.has(a.id));
  const same = open.length === 2 && open[0].id === open[1].id;
  const active = (same ? open.sort((a, b) => b.log.length - a.log.length)[0] : open[0]) ?? null;
  return { alias, body: {
    exercises: [...mine.exercises, ...theirs.exercises.filter(e => !have.has(e.id) && !alias[e.id])],
    prompt: mine.prompt === DEFAULT_PROMPT ? theirs.prompt : mine.prompt, active: active && rename(active, alias),
  } };
}

export function reconcile(state, base, remote) {
  const local = toDocs(state), next = { ...local }, nextBase = { ...base }, push = {};
  const ids = [...new Set([...Object.keys(local), ...Object.keys(base), ...Object.keys(remote)])].sort((a, b) => (a === 'meta') - (b === 'meta'));
  const take = (id, doc) => { if (doc.gone) delete next[id]; else next[id] = doc; };
  const stamp = k => { push[k] = { ...(next[k] ?? { gone: true }), at: Math.max(Date.now(), (remote[k]?.at ?? 0) + 1, (base[k]?.at ?? 0) + 1) }; };
  for (const id of ids) {
    const theirs = remote[id];
    if (theirs && (!valid(id, theirs) || theirs.at < (base[id]?.at ?? 0))) continue; // 看不懂或比已知更舊
    const L = hash(local[id]), R = hash(theirs), at = theirs?.at ?? 0;
    const B = theirs ? base[id]?.h ?? NONE : NONE;
    const send = doc => { push[id] = { ...(doc ?? { gone: true }), at: Math.max(Date.now(), at + 1, (base[id]?.at ?? 0) + 1) }; };
    if (L === R) nextBase[id] = { h: R, at };
    else if (L === B) { take(id, theirs); nextBase[id] = { h: R, at }; }
    else if (R === B) send(local[id]);
    else if (L === NONE) { take(id, theirs); nextBase[id] = { h: R, at }; }
    else if (id === 'meta' && R !== NONE) {
      const done = new Set(Object.keys(next).filter(k => k !== 'meta').map(k => k.slice(2)));
      // 兩台同時各有一場進行中：留本機的，另一場已完成的組收成一次訓練，不丟掉
      const a = local.meta.body.active, b = theirs.body.active;
      if (a && b && a.id !== b.id && !done.has(a.id) && !done.has(b.id)) {
        const log = structuredClone(b.log.filter(l => l.endAt !== null));
        if (log.length) {
          log.at(-1).restEnd = null;
          const key = `s-${b.id}`;
          next[key] = { body: { ...b, log, endedAt: log.at(-1).endAt, note: '' } };
          stamp(key);
          done.add(b.id);
        }
      }
      const merged = mergeMeta(local.meta.body, theirs.body, onlyTheirs(done, a));
      next.meta = { body: merged.body };
      for (const k of Object.keys(next)) {
        if (k === 'meta') continue;
        const body = rename(next[k].body, merged.alias);
        if (body !== next[k].body) { next[k] = { body }; stamp(k); }
      }
      if (hash(next.meta) === R) nextBase.meta = { h: R, at }; else send(next.meta);
    } else send(local[id]);
  }
  // 同一次訓練既在進行中又在歷史：本機還在練（meta 有未送出的變更）就併回進行中；
  // 本機沒動過則不處理，等另一台的 meta 送到
  const act = next.meta?.body.active, twin = act && `s-${act.id}`;
  if (twin && next[twin] && push.meta) {
    const saved = next[twin].body.log, known = new Set(saved.map(l => l.startAt));
    const log = [...saved.map(l => ({ ...act.log.find(x => x.startAt === l.startAt), ...l })), ...act.log.filter(l => !known.has(l.startAt))].sort((a, b) => a.startAt - b.startAt);
    log.forEach((l, i) => { l.restEnd = log[i + 1] ? l.restEnd ?? log[i + 1].startAt : null; });
    next.meta = { body: { ...next.meta.body, active: { ...act, log } } };
    delete next[twin];
    stamp('meta'); stamp(twin);
  }
  const changed = Object.keys({ ...local, ...next }).some(id => hash(local[id]) !== hash(next[id]));
  return { state: changed ? fromDocs(next, state) : state, changed, base: nextBase, push };
}

// 本機進行中的訓練若也在歷史裡，留給結尾合併，不在這裡丟掉
const onlyTheirs = (done, mine) => { const d = new Set(done); if (mine) d.delete(mine.id); return d; };

function fromDocs(docs, state) {
  const meta = structuredClone(docs.meta?.body ?? { exercises: [], prompt: DEFAULT_PROMPT, active: null });
  const have = new Set(meta.exercises.map(e => e.id));
  const demo = x => x.id.startsWith('demo');
  return {
    ...emptyState(), ...meta,
    exercises: [...meta.exercises, ...state.exercises.filter(e => demo(e) && !have.has(e.id))],
    sessions: [...state.sessions.filter(demo), ...Object.keys(docs).filter(k => k !== 'meta').map(k => structuredClone(docs[k].body))]
      .sort((a, b) => a.startedAt - b.startedAt),
  };
}

export const acknowledged = doc => ({ h: hash(doc), at: doc.at });
