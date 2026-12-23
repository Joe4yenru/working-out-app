import * as c from './core.js';
import * as store from './store.js';
import * as v from './views.js';
import { demoState, removeDemo } from './demo.js';
import { lineChart } from './chart.js';
import { CATALOG, metaOf } from './catalog.js';

const $ = id => document.getElementById(id);
const loaded = store.load();
let state = loaded.state, stale = false;
const thisMonth = () => { const d = new Date(); return [d.getFullYear(), d.getMonth()]; };
const ui = { screen: 'home', openId: null, part: null, month: thisMonth(), day: null, exId: null, sessionId: null, range: 90, metric: 'load', pickPart: '', table: false, goOn: null, small: false };
let savedScreen = 'home';
const KEEP = 'liftlog:ui';
try { const old = JSON.parse(sessionStorage.getItem(KEEP)); savedScreen = old?.screen ?? 'home'; Object.assign(ui, old, { screen: 'home' }); } catch { /* 第一次開啟 */ }
let downloads = null;

// ---------- 更新與繪製 ----------

function commit(next, draw = true) {
  state = next;
  if (!store.save(state)) toast('存不進這台裝置，請先到設定匯出備份');
  if (draw) render();
}

function render() {
  const now = Date.now();
  if (ui.screen === 'item' && !state.sessions.some(s => s.id === ui.sessionId && s.log.some(l => l.exId === ui.exId))) { ui.screen = 'history'; if (location.hash === '#item') location.replace('#history'); }
  const was = document.activeElement?.closest?.('#view [data-act], #dock [data-act]')?.dataset, find = was && { ...was };
  document.body.dataset.screen = ui.screen;
  $('view').innerHTML = {
    home: () => v.home(state, now, store.status, { tip: installTip(), backup: store.backupAt() }), train: () => v.train(state, ui, now), history: () => v.history(state, ui, now),
    item: () => v.item(state, ui, now), setup: () => v.settings(state, { backup: store.backupAt(), canSave: store.alone || downloads !== null, status: store.status }),
  }[ui.screen]();
  $('dock').innerHTML = v.dock(state, ui.screen, ui.part, ui.small);
  $('dock').hidden = !state.active || (c.idle(state, now) && ui.goOn !== state.active.id);
  tick();
  drawCharts();
  keepAwake();
  revealChips();
  // 整塊重畫後把鍵盤焦點放回同一顆按鈕
  if (find) [...document.querySelectorAll(`[data-act="${find.act}"]`)].find(b => ['id', 'i', 's', 't', 'dir', 'v', 'k'].every(k => b.dataset[k] === find[k]))?.focus({ preventScroll: true });
  try { const { openId, ...rest } = ui; sessionStorage.setItem(KEEP, JSON.stringify(rest)); } catch { /* 只影響重新整理後的位置 */ }
}
function revealChips() {
  for (const b of document.querySelectorAll('.chips [aria-pressed=true]')) {
    const box = b.parentElement, over = b.offsetLeft - box.offsetLeft + b.offsetWidth + 60 - box.clientWidth;
    if (over > 0) box.scrollLeft = over;
  }
}

function drawCharts() {
  if (ui.screen !== 'item' || !$('chart')) return;
  const h = v.itemData(state, ui, Date.now());
  lineChart($('chart'), h.points, { label: h.label, format: h.format, focus: ui.sessionId });
}

const TIP = 'liftlog:tip-off';
function installTip() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  try { return store.alone && ios && !navigator.standalone && !localStorage.getItem(TIP); } catch { return false; }
}

// 畫面跟著網址的 # 走，手機的返回鍵才會回上一頁
const SCREENS = ['home', 'train', 'history', 'item', 'setup'];
function go(screen) {
  if (screen === ui.screen) return render();
  ui.screen = screen;
  if (screen === 'history' && !ui.day) latestDay();
  try { location.hash = screen; } catch { /* 沒有返回鍵支援也能用 */ }
  render(); scrollTo(0, 0);
}
addEventListener('hashchange', () => {
  const to = location.hash.slice(1) || 'home';
  if (to !== 'sheet' && $('sheet').open) $('sheet').close();
  if (to === ui.screen || !SCREENS.includes(to)) return;
  ui.screen = to;
  if (to === 'history' && !ui.day) latestDay();
  render(); scrollTo(0, 0);
});
function latestDay() {
  const pre = c.dayKey(new Date(...ui.month, 1).getTime()).slice(0, 8);
  ui.day = [...c.byDay(state).keys()].filter(k => k.startsWith(pre)).at(-1) ?? null;
}

let beeped = null;
function tick() {
  const p = c.phase(state), out = $('clock'), box = $('dock'), top = $('sheet-clock');
  if (top) top.hidden = p.kind === 'none';
  if (p.kind === 'none') return;
  if (p.kind === 'move') {
    box.className = 'move';
    if (out) out.textContent = '';
    if (out && ui.small) $('rest-label').textContent = '換項目';
  } else if (out) paintClock(p, out, box);
  if (top) { top.className = box.className; top.textContent = `${$('rest-label').textContent} ${out?.textContent ?? ''}`; }
}
function paintClock(p, out, box) {
  const paused = state.active.pausedAt, now = paused ?? Date.now();
  if (p.kind === 'work') {
    box.className = paused ? 'paused' : 'work';
    $('rest-label').textContent = paused ? '已暫停' : '進行中';
    out.textContent = c.clock(Math.max(0, Math.floor((now - p.entry.startAt - (p.entry.wp ?? 0)) / 1000)));
    return;
  }
  const r = c.restClock(state, now), over = r.left === 0;
  box.className = paused ? 'paused' : over ? 'over' : 'rest';
  out.textContent = over ? `+${c.clock(r.over)}` : c.clock(r.left);
  out.classList.toggle('long', out.textContent.length > 6); // 破百分鐘時縮小字級，才不會壓到按鈕
  $('rest-label').textContent = paused ? (ui.small ? '已暫停' : '休息已暫停') : over ? '休息時間到' : '休息剩餘';
  if (paused) return;
  // 剛到點才響；離開很久再回來就不補響
  if (over && beeped !== p.entry.endAt) { beeped = p.entry.endAt; if (r.over < 3) { beep(); navigator.vibrate?.([300, 150, 300]); } }
  if (!over && beeped === p.entry.endAt) beeped = null;
}
setInterval(tick, 250);

// ---------- 裝置功能：沒有支援時略過，不影響紀錄 ----------

let audio = null;
function unlockAudio() {
  try {
    // transient：提示音短暫壓低音樂，不會中斷播放（iOS Safari 才有這個屬性）
    if (navigator.audioSession) navigator.audioSession.type = 'transient';
    audio ??= new AudioContext();
    audio.resume();
  } catch { audio = null; }
}
function beep() {
  if (!audio) return;
  for (const [i, f] of [660, 660, 990].entries()) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.22;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + 0.2);
  }
}

let lock = null;
async function keepAwake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  if (state.active && !lock) {
    lock = 'pending';
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch { lock = null; }
  } else if (!state.active && lock?.release) lock.release();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tick(); keepAwake(); } });

let toastTimer, undoState = null;
function toast(text, undo = null) {
  undoState = undo;
  $('toast').innerHTML = `<span>${v.esc(text)}</span>${undo ? '<button data-act="restore">復原</button>' : ''}`;
  ($('sheet').open ? $('sheet') : document.body).append($('toast')); // 視窗開著時放進視窗，才不會被遮罩蓋住
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, undo ? 6000 : 2600);
}

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); return true; } catch {
    const pre = $('summary');
    if (pre) getSelection().selectAllChildren(pre);
    toast('這裡不能自動複製，請長按文字手動複製');
    return false;
  }
}

// 開視窗時多疊一層網址，手機返回鍵就只關視窗
function sheet(html) {
  document.body.append($('toast'));
  $('sheet').innerHTML = `<div id="sheet-clock" hidden></div>${html}`;
  if (!$('sheet').open) { $('sheet').showModal(); if (location.hash !== '#sheet') location.hash = 'sheet'; }
  $('sheet').scrollTop = 0;
  tick(); revealChips();
}
$('sheet').addEventListener('close', () => {
  document.body.append($('toast'));
  $('sheet').innerHTML = '';
  const cards = fresh.map(id => $(`ex-${id}`)).filter(Boolean);
  for (const card of cards) card.classList.add('fresh');
  cards[0]?.scrollIntoView({ block: 'start' });
  fresh = [];
  if (location.hash === '#sheet') history.back(); });

// ---------- 按鈕 ----------

const STEP = { r: 1, rest: 15, fixr: 1, fixt: 5 };
const entry = d => c.findEntry(state, d.s, Number(d.t));
// 啞鈴一般 1 kg 一級，其他 2.5
const stepOf = (kind, d) => STEP[kind] ?? (metaOf(c.getExercise(state, d.id ?? entry(d).exId) ?? entry(d)).gear === '啞鈴' ? 1 : 2.5);
const session = id => state.sessions.find(s => s.id === id);

function applyNumber(kind, d, value) {
  if (kind === 'w' || kind === 'r') return c.updateSet(state, d.id, Number(d.i), { [kind]: value });
  if (kind === 'rest') return c.updateExercise(state, d.id, { rest: value });
  return c.editEntry(state, d.s, Number(d.t), { [{ fixw: 'w', fixr: 'r', fixt: 'seconds' }[kind]]: value });
}
const currentNumber = (kind, d) =>
  kind === 'rest' ? c.getExercise(state, d.id).rest
  : kind === 'w' || kind === 'r' ? c.getExercise(state, d.id).sets[d.i][kind]
  : kind === 'fixt' ? Math.round(c.workMs(entry(d)) / 1000) : entry(d)[kind === 'fixw' ? 'w' : 'r'];
const minOf = kind => (['r', 'fixr', 'fixt'].includes(kind) ? 1 : 0);
const stepNumber = kind => (d, b) => {
  commit(applyNumber(kind, d, Math.max(minOf(kind), Math.round((currentNumber(kind, d) + d.dir * stepOf(kind, d)) * 100) / 100)));
  const box = b.closest('dialog .step')?.querySelector('input');
  if (box) box.value = currentNumber(kind, d);
};
const startRest = () => {
  commit(c.startRest(state, Date.now()));
  if (state.active.log.at(-1).est) toast('這組超過 15 分鐘，動作時間改用估計值');
};
// 面板換階段後，新按鈕會出現在手指底下；0.6 秒內的第二下不算數
let fresh = [], added = { key: null, ids: [] };
function arrived(ex) {
  fresh.push(ex.id);
  if (ui.part && ui.part !== metaOf(ex).part) ui.part = null; // 正在篩選別的部位時，新項目才不會看不見
  // 做同一個項目期間陸續加入的，依加入順序排；換了項目或換了一次訓練就重新從目前項目後面排
  const key = state.active && `${state.active.id}/${state.active.log.at(-1).exId}`;
  if (added.key !== key) added = { key, ids: [] };
  added.ids = added.ids.filter(id => id !== ex.id);
  const shown = new Set(c.visible(state).map(e => e.id));
  commit(c.placeNext(state, ex.id, added.ids.findLast(id => shown.has(id) && !c.doneCount(state, id)) ?? null));
  added.ids.push(ex.id);
}
let switchedAt = 0;
const stage = () => { const p = c.phase(state); return `${state.active?.id}${state.active?.log.length}${p.kind}${!!state.active?.pausedAt}`; };
let sizedAt = 0;
function resize(small) {
  const box = $('dock'), before = box.offsetHeight;
  ui.small = small; sizedAt = Date.now(); render();
  const from = small ? box.offsetHeight / 2 : Math.max(0, box.offsetHeight - before);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) box.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
}

// 拖曳條：下滑縮小、上滑展開。面板上不是按鈕的地方也能滑，流汗時不必對準那一條
let drag = null, swallow = false;
$('dock').addEventListener('pointerdown', e => {
  swallow = false;
  if (!e.isPrimary || e.button || ui.screen !== 'train' || (e.target.closest('button, input') && !e.target.closest('.grip, .mini'))) return;
  drag = { id: e.pointerId, y: e.clientY, dy: 0, on: false, trail: [{ y: e.clientY, t: e.timeStamp }] };
});
$('dock').addEventListener('pointermove', e => {
  if (e.pointerId !== drag?.id) return;
  drag.dy = e.clientY - drag.y;
  // 只留最近 0.1 秒，用放手前的速度判斷是不是快滑
  const since = e.timeStamp - 100, held = drag.trail.findLast(p => p.t < since);
  drag.trail = [...(held ? [{ y: held.y, t: since }] : []), ...drag.trail.filter(p => p.t >= since), { y: e.clientY, t: e.timeStamp }];
  if (!drag.on && Math.abs(drag.dy) > 8) { drag.on = true; $('dock').setPointerCapture(e.pointerId); }
  // 往可以動的方向跟著手指走，反方向不動
  if (drag.on) $('dock').style.transform = `translateY(${ui.small ? Math.max(-24, Math.min(0, drag.dy)) : Math.max(0, drag.dy)}px)`;
});
for (const type of ['pointerup', 'pointercancel']) $('dock').addEventListener(type, e => {
  if (e.pointerId !== drag?.id) return;
  const { on, dy, trail } = drag;
  drag = null;
  $('dock').style.transform = '';
  if (!on) return;
  swallow = true; setTimeout(() => { swallow = false; }, 50); // 滑完那一下不算點擊
  const go = ui.small ? -dy : dy, speed = (e.clientY - trail[0].y) / Math.max(16, e.timeStamp - trail[0].t), fast = (ui.small ? -speed : speed) > 0.3;
  if (type === 'pointerup' && (go > 48 || (go > 16 && fast))) resize(!ui.small);
});
// 視窗開著時，另一台裝置可能已刪掉正在看的內容
function missing(d, act) {
  const lost = (d.t && !entry(d)) || (['copy', 'delete', 'resume', 'open', 'note'].includes(act) && !session(d.id));
  if (lost) { $('sheet').close(); toast('這筆資料已在別的裝置刪除'); render(); }
  return lost;
}

const actions = {
  w: stepNumber('w'), r: stepNumber('r'), rest: (d, b) => (d.dir ? stepNumber('rest')(d, b) : startRest()),
  fixw: stepNumber('fixw'), fixr: stepNumber('fixr'), fixt: stepNumber('fixt'),
  go: d => go(d.to),
  part: d => { ui.part = d.v || null; render(); },
  month: d => { const t = new Date(ui.month[0], ui.month[1] + Number(d.dir), 1); ui.month = [t.getFullYear(), t.getMonth()]; latestDay(); render(); },
  day: d => { ui.day = d.k; render(); document.querySelector('.day')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  item: d => { ui.exId = d.id; ui.sessionId = d.s; go('item'); },
  near: d => { ui.sessionId = d.id; render(); },
  metric: d => { ui.metric = d.v; render(); },
  toggle: d => { ui.openId = ui.openId === d.id ? null : d.id; render(); },
  start: d => { unlockAudio(); store.askPersistence(); commit(c.startSet(state, d.id, Date.now())); },
  cancel: () => { const was = state.active, t = was.log.at(-1).startAt; commit(c.cancelSet(state)); toast('已取消這組', () => c.putEntry(state, was, t)); },
  discard: () => { const was = state.active; commit(c.discard(state)); toast('已刪除那次訓練', () => (state.active || session(was.id) ? state : { ...state, active: was })); },
  'go-on': () => { ui.goOn = state.active.id; render(); },
  undo: () => commit(c.undoRest(state, Date.now())),
  resttime: d => {
    const k = c.restClock(state, Date.now()), from = k.over && d.dir > 0 ? k.elapsed : k.target; // 超時後按＋，從現在再休息 15 秒
    commit(c.setRestTarget(state, from + d.dir * 15));
  },
  pause: () => { unlockAudio(); commit(state.active.pausedAt ? c.unpauseNow(state, Date.now()) : c.pause(state, Date.now())); },
  size: () => resize(!ui.small),
  apply: () => commit(c.applyWeight(state)),
  fix: d => sheet(v.fixSheet(state, d.s, Number(d.t))),
  'fix-delete': d => {
    const was = c.holder(state, d.s), t = Number(d.t); $('sheet').close();
    commit(c.removeEntry(state, d.s, t));
    toast('已刪除這組', () => c.putEntry(state, was, t));
  },
  resume: d => {
    if (state.active) return toast('已經有進行中的訓練');
    location.replace('#train'); ui.screen = 'train';
    commit(c.resume(state, d.id)); $('sheet').close(); scrollTo(0, 0);
  },
  finish: () => {
    const { state: next, session: s } = c.finish(state, Date.now());
    ui.openId = null; ui.month = thisMonth(); ui.day = null;
    commit(next, false);
    latestDay(); go('history');
    sheet(v.sessionSheet(state, s, true, v.needsBackup(state, store.status, store.backupAt(), Date.now())));
  },
  more: d => commit(c.addSet(state, d.id, Date.now())),
  less: d => commit(c.removeSet(state, d.id, c.getExercise(state, d.id).sets.length - 1)),
  up: d => commit(c.moveUp(state, d.id, v.inPart(ui.part))),
  'pick-open': () => { ui.pickPart = ui.part ?? ''; sheet(v.pickSheet(state, ui.pickPart)); },
  'pick-part': d => { ui.pickPart = d.v; $('pick-parts').innerHTML = v.pickParts(d.v); revealChips(); drawPick(); },
  'pick-toggle': d => {
    const x = CATALOG[d.i], shown = c.visible(state).find(e => metaOf(e).cat === x.name);
    if (shown) {
      if (state.active?.log.some(l => l.exId === shown.id)) return toast('這次訓練已經做過，結束後才能移除');
      commit(c.hideExercise(state, shown.id));
    } else {
      const old = state.exercises.find(e => metaOf(e).cat === x.name);
      const sets = [1, 2, 3].map(() => ({ w: x.w, r: 10 }));
      commit(old ? c.updateExercise(state, old.id, { hidden: false })
        : c.addExercise(state, x.name, { bar: x.bar, cat: x.name, part: x.part, gear: x.gear, assist: x.assist, sets }, Date.now()), false);
      arrived(c.visible(state).find(e => metaOf(e).cat === x.name));
    }
    drawPick();
  },
  new: () => sheet(v.formSheet(null, ui.pickPart || ui.part, $('pick-q')?.value.trim())),
  edit: d => sheet(v.formSheet(c.getExercise(state, d.id))),
  hide: d => { commit(c.hideExercise(state, d.id)); toast('已移除，歷史紀錄還在', () => c.updateExercise(state, d.id, { hidden: false })); },
  range: d => { ui.range = Number(d.v); render(); },
  open: d => sheet(v.sessionSheet(state, session(d.id), false)),
  copy: d => copy(c.summaryWithPrompt(state, session(d.id)), '已複製，貼到 AI 助理就行'),
  delete: d => { const gone = session(d.id); $('sheet').close(); const day = ui.day; commit(c.deleteSession(state, d.id), false); if (!c.byDay(state).has(day)) latestDay(); render(); toast('已刪除這次訓練', () => c.putSession(state, gone)); },
  close: () => $('sheet').close(),
  restore: () => { if (undoState) commit(undoState()); $('toast').hidden = true; },
  'tip-off': () => { try { localStorage.setItem(TIP, '1'); } catch { /* 下次再提示 */ } render(); },
  demo: () => commit(demoState(Date.now())),
  undemo: () => { commit(removeDemo(state)); toast('已移除示範資料'); },
  'copy-backup': async () => { if (await copy(JSON.stringify(state), '已複製備份內容，貼到備忘錄存起來')) { store.markBackup(Date.now()); render(); } },
  export: async () => {
    const d = new Date(), name = `liftlog-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    try { if (store.alone) await saveFile(name, JSON.stringify(state)); else await downloads.save({ filename: name, data: JSON.stringify(state) }); }
    catch (err) { if (err.code !== 'declined' && err.name !== 'AbortError') toast('這裡不能存檔，請改用「複製備份內容」'); return; }
    store.markBackup(Date.now()); render();
    $('sheet').querySelector('.notice')?.remove(); toast('已匯出備份');
  },
  wipe: () => sheet(v.confirmSheet('清除所有資料？', `訓練項目與紀錄都會刪除，${store.alone ? '' : '雲端那份也會一起刪掉，'}而且無法復原。`, 'wipe-yes', '全部清除')),
  'wipe-yes': () => { $('sheet').close(); ui.openId = ui.exId = ui.day = null; store.forgetBackup(); commit(c.emptyState()); toast('已清除'); },
};

// iPhone 用分享選單存到「檔案」；不支援分享檔案的瀏覽器改用一般下載
async function saveFile(name, text) {
  const files = [[name, 'application/json'], [name.replace('.json', '.txt'), 'text/plain']].map(([n, type]) => new File([text], n, { type }));
  const file = matchMedia('(pointer: coarse)').matches && files.find(f => navigator.canShare?.({ files: [f] }));
  if (file) return navigator.share({ files: [file] });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(files[0]); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const drawPick = () => { $('pick-list').innerHTML = v.pickList(state, ui.pickPart, $('pick-q').value); };

let incoming = null;
actions['import-yes'] = () => { $('sheet').close(); commit(incoming); incoming = null; toast('已還原備份'); };

// 瀏覽器要有點擊才准發聲；重新整理或從背景回來後，下一次點擊就重新啟用
document.addEventListener('click', () => { if (state.active && audio?.state !== 'running') unlockAudio(); }, true);
document.addEventListener('click', e => {
  if (swallow) { swallow = false; return; }
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) {
    if (Date.now() - switchedAt < 600 && b.closest('#dock, #sheet, .go')) return;
    if (Date.now() - sizedAt < 500 && (ui.small || b.closest('#dock .pair'))) return; // 縮放後手指底下會換成別的按鈕
    if (missing(b.dataset, b.dataset.act)) return;
    const was = stage(), leaving = b.dataset.act === 'part' && b.closest('#dock'); // 重畫後按鈕就不在頁面上了，要先判斷
    actions[b.dataset.act](b.dataset, b);
    if (was !== stage() || leaving) switchedAt = Date.now();
  }
  else if (e.target === $('sheet')) $('sheet').close();
});

// 輸入時只存不重畫。若在這裡重畫，iOS 上「輸入完直接點按鈕」的那一下會落在被換掉的 DOM 上而失效。
document.addEventListener('input', e => {
  const kind = e.target.dataset.input, d = e.target.dataset;
  if (!kind) return;
  if (kind === 'find') return drawPick();
  if (kind === 'prompt') return commit({ ...state, prompt: e.target.value }, false);
  if (missing(d, kind)) return;
  if (kind === 'note') {
    commit(c.setNote(state, d.id, e.target.value), false);
    $('summary').textContent = c.summary(state, session(d.id));
    return;
  }
  stale = true; // 離開欄位後重畫，摘要與按鈕上的數字才會跟上
  const n = Number(e.target.value.replace(',', '.'));
  const ok = e.target.value.trim() !== '' && Number.isFinite(n) && n >= minOf(kind) && n < 10000;
  e.target.setAttribute('aria-invalid', String(!ok));
  if (ok) commit(applyNumber(kind, d, kind === 'w' || kind === 'fixw' ? n : Math.round(n)), false);
});
document.addEventListener('focusin', e => { if (e.target.closest('.step')) e.target.select?.(); });

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.elements.name.value.trim(), bar = f.elements.bar.checked ? 20 : 0;
  const part = f.elements.part.value, gear = f.elements.gear.value;
  if (!name) return;
  if (f.dataset.id) {
    if (state.exercises.some(x => x.name === name && x.id !== f.dataset.id)) return toast('已經有同名的項目');
    const { cat } = metaOf(c.getExercise(state, f.dataset.id));
    commit(c.updateExercise(state, f.dataset.id, { name, bar, part, gear, ...(cat && { cat }) }));
  } else {
    if (c.visible(state).some(x => x.name === name)) return toast('已經有同名的項目');
    const w = gear === '自體重' ? 0 : 20;
    commit(c.addExercise(state, name, { bar, part, gear, sets: [1, 2, 3].map(() => ({ w, r: 10 })) }, Date.now()), false);
    arrived(state.exercises.find(x => x.name === name));
    ui.openId = fresh.at(-1);
    render();
  }
  $('sheet').close();
});

document.addEventListener('toggle', e => { if (e.target.matches('#view details')) ui.table = e.target.open; }, true);
document.addEventListener('change', async e => {
  if (e.target.name === 'gear') e.target.form.elements.bar.checked = e.target.value === '槓鈴';
  if (e.target.id !== 'import' || !e.target.files[0]) return;
  try {
    incoming = c.parseBackup(await e.target.files[0].text());
    sheet(v.confirmSheet('用備份取代目前資料？', `備份內有 ${incoming.exercises.length} 個項目、${incoming.sessions.length} 次訓練。目前的資料會被取代。`, 'import-yes', '還原'));
  } catch (err) { toast(err instanceof SyntaxError ? '這不是備份檔' : err.message); }
  e.target.value = '';
});

try { history.scrollRestoration = 'manual'; } catch { /* 只影響捲動位置 */ }
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; drawCharts(); } });

// 正在打字時不重畫，等離開欄位再補
const typing = () => document.activeElement?.matches('#view input, #view textarea, #dock input, #sheet input[data-act], .step input');
let pressing = false;
document.addEventListener('pointerdown', () => { pressing = true; }, true);
for (const x of ['pointerup', 'pointercancel']) document.addEventListener(x, () => setTimeout(() => { pressing = false; if (stale) refresh(); }, 60), true);
const refresh = () => { if (pressing || typing()) stale = true; else { stale = false; render(); } };
document.addEventListener('focusout', () => setTimeout(() => { if (stale) refresh(); }, 400));

const start = location.hash === '#sheet' ? savedScreen : location.hash.slice(1);
if (location.hash === '#sheet') location.replace(`#${start}`);
if (SCREENS.includes(start)) ui.screen = start;
else {
  if (state.active) ui.screen = 'train';
  if (start || state.active) location.replace(`#${ui.screen}`);
}
if (ui.screen === 'history' && !ui.day) latestDay();
render();
if (loaded.problem) toast(loaded.problem);
store.connect({
  get: () => state,
  apply: next => { state = next; if (ui.screen === 'history' && !ui.day) latestDay(); refresh(); },
  status: () => { if ($('sync')) $('sync').textContent = v.SYNC[store.status]; },
});
window.claude?.use('downloads').then(d => { downloads = d; if (d && ui.screen === 'setup') refresh(); }, () => {});
if (store.alone && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* 沒有離線快取仍可使用 */ });
