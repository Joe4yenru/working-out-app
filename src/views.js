// 只負責把 state 變成 HTML 字串。所有使用者輸入的文字都要經過 esc。
import * as c from './core.js';
import { hasDemo } from './demo.js';
import { CATALOG, GEARS, PARTS, icon, metaOf, search } from './catalog.js';

export const esc = s => String(s).replace(/[&<>"']/g, m => `&#${m.charCodeAt(0)};`);
const kgReps = (s, assist = s.assist) => `${c.load(s.w, assist)} × ${s.r} 下`;

const stepper = (act, value, label, attrs = '', mode = 'numeric') => `
  <span class="step">
    <button data-act="${act}" data-dir="-1" ${attrs} aria-label="${label}減少">−</button>
    <input data-input="${act}" ${attrs} value="${value}" inputmode="${mode}" aria-label="${label}">
    <button data-act="${act}" data-dir="1" ${attrs} aria-label="${label}增加">＋</button>
  </span>`;

const WEEK = '日一二三四五六';
const tile = ex => `<span class="tile">${icon(metaOf(ex).pose)}</span>`;
const bar = (title, to = 'home') => `<nav class="nav"><button data-act="go" data-to="${to}">‹ ${to === 'home' ? '主畫面' : title}</button></nav>`;
const group = cls => (act, list, now, label) => `<div class="${cls}" role="group" aria-label="${label}">${list.map(([v, n]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${v === now}">${n}</button>`).join('')}</div>`;
const chips = group('chips'), seg = group('seg');

function planText(ex) {
  const span = k => [...new Set([Math.min(...ex.sets.map(s => s[k])), Math.max(...ex.sets.map(s => s[k]))])];
  const w = span('w'), r = span('r');
  const what = `${ex.sets.length} 組 ${w.length > 1 ? `${c.num(w[0])}–` : ''}${c.load(w.at(-1), ex.assist && w.length === 1)} × ${r.join('–')} 下`;
  return `${what}　<span class="nw">休息 ${c.clock(ex.rest)}</span>`;
}

const PLATE = { 25: ['#a5605a', 60], 20: ['#5a7084', 60], 15: ['#d6b981', 52], 10: ['#8a9a83', 44], 5: ['#f5f4f2', 34], 2.5: ['#4a4743', 27], 1.25: ['#a8a29a', 21] };

export function barbell(w, bar) {
  if (!bar || w < bar) return '';
  const { side, rest } = c.plates(w, bar);
  let x = 40;
  const rects = side.map(p => {
    const [fill, h] = PLATE[p], wide = p >= 10 ? 12 : 8;
    const r = `<rect x="${x}" y="${32 - h / 2}" width="${wide}" height="${h}" rx="2" fill="${fill}" class="plate"/>`;
    x += wide + 2;
    return r;
  }).join('');
  const text = side.length ? `單邊 ${side.join(' + ')}` : '空槓';
  return `<div class="bar"><svg viewBox="0 0 ${Math.max(120, x + 20)} 64" height="64" aria-hidden="true">
    <rect x="0" y="29" width="34" height="6" class="shaft"/><rect x="32" y="24" width="6" height="16" class="shaft"/>
    <rect x="38" y="27" width="${Math.max(80, x - 24)}" height="10" class="shaft"/>${rects}</svg>
    <span>${text}${rest ? `，單邊還差 ${rest} kg 配不出來` : ''}</span></div>`;
}

// ---------- 訓練 ----------

const short = l => `${l.assist ? '輔助 ' : ''}${l.w ? `${c.num(l.w)}×` : ''}${l.r}`;
// 連續同重量合併：60×8/8/7、65×5
const recap = log => log.reduce((out, l, i) => out + (i && l.w === log[i - 1].w ? `/${l.r}` : `${i ? '、' : ''}${short(l)}`), '');
function lastTime(state, ex) {
  const s = state.sessions.findLast(x => x.log.some(l => l.exId === ex.id));
  return s ? { s, log: s.log.filter(l => l.exId === ex.id) } : null;
}

function exercise(state, ex, open) {
  const done = c.doneCount(state, ex.id), p = c.phase(state);
  const working = p.kind === 'work', here = working && p.entry.exId === ex.id;
  const a = `data-id="${ex.id}"`;
  const finished = done - (here ? 1 : 0);
  const pips = ex.sets.map((_, i) => `<i class="${i < finished ? 'done' : here && i === finished ? 'now' : ''}"></i>`).join('');
  // 面板縮小時，也能直接在卡片上結束這一組
  const go = here ? (state.active.pausedAt ? '<button class="go" data-act="pause">繼續計時</button>'
    : `<button class="go" data-act="rest">${done >= ex.sets.length ? '完成這個項目' : '組間休息'}</button>`)
    : done >= ex.sets.length ? '<span class="state">做完了</span>'
    : `<button class="go" data-act="start" ${a} ${working ? 'disabled' : ''}>開始第 ${done + 1} 組</button>`;
  const rows = ex.sets.map((s, i) => {
    if (i < done) {
      const l = state.active.log.filter(x => x.exId === ex.id)[i];
      return `<li class="past"><b>${i + 1}</b><span>${kgReps(l)}</span>${l.endAt === null ? '<span>進行中</span>' : `<button data-act="fix" data-s="${state.active.id}" data-t="${l.startAt}" aria-label="修改第 ${i + 1} 組">修改</button>`}</li>`;
    }
    const at = `${a} data-i="${i}"`;
    return `<li><b>${i + 1}</b>${stepper('w', s.w, `第 ${i + 1} 組重量`, at, 'decimal')}<em>kg</em>${stepper('r', s.r, `第 ${i + 1} 組次數`, at)}<em>下</em></li>`;
  }).join('');
  const was = lastTime(state, ex);
  const next = ex.sets[Math.min(done, ex.sets.length - 1)];
  return `<article id="ex-${ex.id}" class="ex${open ? ' open' : ''}">
    <div class="head">
      ${tile(ex)}<button class="name" data-act="toggle" ${a} aria-expanded="${open}">
        <strong>${esc(ex.name)}</strong><small data-plan="${ex.id}">${planText(ex)}</small>${was ? `<small>上次 ${c.shortDate(was.s.startedAt)}：${recap(was.log)}</small>` : ''}<span class="pips">${pips}</span>
      </button>${go}
    </div>
    ${open ? `<div class="body">
      <ol><li class="cap" aria-hidden="true"><span>kg</span><span>下</span></li>${rows}</ol>
      <div class="pair"><button data-act="less" ${a} ${ex.sets.length <= Math.max(1, done) ? 'disabled' : ''}>減一組</button><button data-act="more" ${a}>加一組</button></div>
      <div class="field"><span>組間休息（秒）</span>${stepper('rest', ex.rest, '組間休息秒數', a)}</div>
      ${barbell(next.w, ex.bar)}
      <div class="pair"><button data-act="up" ${a}>上移</button><button data-act="edit" ${a}>編輯</button><button data-act="hide" ${a} ${here ? 'disabled' : ''}>移除</button></div>
    </div>` : ''}
  </article>`;
}

export const inPart = part => ex => !part || metaOf(ex).part === part;
const partsOf = list => [...PARTS, '其他'].filter(p => list.some(inPart(p)));

export function train(state, ui, now) {
  const all = c.visible(state), d = new Date(now);
  if (!all.length) {
    return `${bar('訓練')}<header><h1>先挑你會做的項目</h1><p>可以一次選很多個，之後每次打開都會列在這裡。</p></header>
      <button class="primary wide" data-act="pick-open">從清單挑選</button>
      <button class="wide" data-act="new">自訂項目</button>
      ${state.sessions.length ? '' : '<button class="link" data-act="demo">先用示範資料看看</button>'}`;
  }
  const parts = partsOf(all), part = parts.includes(ui.part) ? ui.part : null, list = all.filter(inPart(part));
  const log = state.active?.log.filter(l => l.endAt !== null);
  return `${bar('訓練')}<header><div class="titled"><h1>${d.getMonth() + 1} 月 ${d.getDate()} 日 週${WEEK[d.getDay()]}</h1><button data-act="pick-open">新增項目</button></div>
    <p>${log ? `${c.hhmm(state.active.startedAt)} 開始，已完成 ${log.length} 組，${c.num(c.sessionStats({ log }).volume)} kg`
      : '按「開始第 1 組」就會開始計時'}</p></header>
    ${c.idle(state, now) && ui.goOn !== state.active.id ? `<div class="notice"><p>${c.fullDate(state.active.startedAt)}的訓練還沒結束，要存起來嗎？</p><div class="pair"><button data-act="discard">刪除</button><button data-act="go-on">繼續練</button><button class="primary" data-act="finish">結束並存檔</button></div></div>` : ''}
    ${parts.length > 1 ? chips('part', [['', '全部'], ...parts.map(p => [p, p])], part ?? '', '今天練的部位') : ''}
    ${list.map(e => exercise(state, e, e.id === ui.openId)).join('')}
    <button class="wide" data-act="pick-open">新增項目</button>`;
}

export function dock(state, screen, part, small) {
  const p = c.phase(state);
  if (p.kind === 'none') return '';
  if (screen !== 'train') {
    return `<button class="mini" data-act="go" data-to="train"><output id="clock">0:00</output><span><b id="rest-label">${{ work: '進行中', rest: '休息剩餘', move: '換項目' }[p.kind]}</b>${esc(p.entry.name)}</span><em>回到訓練</em></button>`;
  }
  const grip = `<button class="grip" data-act="size" aria-label="${small ? '展開' : '縮小'}計時面板"></button>`;
  // 縮小：時間、下一步、結束。點時間、點拖曳條或上滑都能展開
  if (small) {
    const done = c.doneCount(state, p.entry.exId) >= (c.getExercise(state, p.entry.exId)?.sets.length ?? 0);
    const to = c.nextTarget(state, inPart(part));
    const step = state.active.pausedAt ? ['data-act="pause"', '繼續']
      : p.kind === 'work' ? ['data-act="rest"', done ? '完成' : '休息']
      : to ? [`data-act="start" data-id="${to.exId}"`, to.exId === p.entry.exId ? '下一組' : '下一項']
      : part && c.nextTarget(state) ? ['data-act="part" data-v=""', '其他部位'] : null;
    return `${grip}<div class="tiny"><button class="mini" data-act="size" aria-label="展開計時面板"><output id="clock"></output><b id="rest-label"></b></button>
      ${step ? `<button class="step-on" ${step[0]}>${step[1]}</button>` : ''}<button data-act="finish" aria-label="結束訓練">結束</button></div>`;
  }
  const paused = !!state.active.pausedAt, tools = `<span class="tools">${p.kind === 'move' ? '' : `<button data-act="pause">${paused ? '繼續' : '暫停'}</button>`}<button data-act="size">縮小</button></span>`;
  const e = p.entry, ex = c.getExercise(state, e.exId), nth = c.doneCount(state, e.exId);
  const title = `<div><h2>${esc(e.name)}</h2><small>第 ${nth} 組，共 ${ex?.sets.length ?? nth} 組</small></div>${tools}`;
  const go = '<button class="primary" data-act="pause">繼續計時</button>';
  if (p.kind === 'work') {
    return `${grip}<div class="top">${icon(metaOf(ex ?? e).pose)}${title}</div>
      <div class="main"><div><b id="rest-label">進行中</b><output id="clock">0:00</output></div><b>${kgReps(e)}</b></div>
      ${barbell(e.w, ex?.bar)}
      ${paused ? go : `<button class="primary" data-act="rest">${nth >= (ex?.sets.length ?? 0) ? '完成這個項目' : '組間休息'}</button>`}
      <div class="pair"><button data-act="cancel">取消這組</button><button data-act="pick-open">新增項目</button><button data-act="finish">做完並結束</button></div>`;
  }
  const next = c.nextTarget(state, inPart(part)), more = part && !next && c.nextTarget(state), nx = next && c.getExercise(state, next.exId);
  const at = `data-t="${e.startAt}" data-s="${state.active.id}"`, was = nx && lastTime(state, nx)?.log[next.index];
  // 整個項目做完：走去下一台器材的時間不計時，只留下修正與下一步
  if (p.kind === 'move') {
    return `${grip}<div class="top">${icon(metaOf(ex ?? e).pose)}<div><h2>${esc(e.name)}</h2><small id="rest-label">做完了</small></div>${tools}</div>
    <div class="fix"><div class="cap2"><span>最後一組實際做了</span></div>
      ${stepper('fixw', e.w, '實際重量', at, 'decimal')}<em>kg</em>${stepper('fixr', e.r, '實際次數', at)}<em>下</em></div>
    ${nx ? `<button class="primary" data-act="start" data-id="${nx.id}">開始${esc(nx.name)}<small class="wide-only">${kgReps(nx.sets[next.index], nx.assist)}</small></button>`
    : more ? `<button class="primary" data-act="part" data-v="">「${part}」做完了，看其他部位</button>`
    : '<button class="primary" data-act="finish">結束訓練，看總結</button>'}
    <div class="pair">${ex && !ex.hidden ? `<button data-act="more" data-id="${e.exId}">再加一組</button>` : ''}<button data-act="pick-open">新增項目</button></div>
    <div class="pair"><button data-act="undo">還沒做完</button>${nx || more ? '<button data-act="finish">結束訓練</button>' : ''}</div>`;
  }
  return `${grip}<div class="top">${icon(metaOf(ex ?? e).pose)}${title}</div>
    <div class="main"><div><b id="rest-label">休息剩餘</b><output id="clock">0:00</output></div>
      <span class="pair"><button data-act="resttime" data-dir="-1">−15 秒</button><button data-act="resttime" data-dir="1">＋15 秒</button></span></div>
    <div class="fix"><div class="cap2"><span>剛才實際做了</span>${c.canApply(state) ? `<button data-act="apply">剩下的組也改 ${c.num(e.w)} kg</button>` : ''}</div>
      ${stepper('fixw', e.w, '實際重量', at, 'decimal')}<em>kg</em>${stepper('fixr', e.r, '實際次數', at)}<em>下</em></div>
    ${paused ? go : nx ? `<button class="primary" data-act="start" data-id="${nx.id}">開始${nx.id === e.exId ? '下一組' : esc(nx.name)}<small>${kgReps(nx.sets[next.index], nx.assist)}${was ? `<span class="wide-only">，上次 ${short(was)}</span>` : ''}</small></button>` : ''}
    <div class="pair"><button data-act="undo">還沒做完</button><button data-act="pick-open">新增項目</button><button data-act="finish">結束訓練</button></div>`;
}

// ---------- 主畫面 ----------

const ago = (t, now) => {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86400000);
  return days <= 0 ? '今天' : days === 1 ? '昨天' : `${days} 天前`;
};
const partsIn = (state, sessions) => partsOf([...new Map(sessions.flatMap(s => s.log).map(l => [l.exId, c.getExercise(state, l.exId) ?? l])).values()]);

// 主畫面版和 Safari 各有各的儲存空間，所以要在開始記錄之前就提醒
const installTip = tip => tip ? `<div class="notice install"><p>先加入主畫面再開始記錄</p>
  <span>在 Safari 按「分享」→「加入主畫面」，之後從桌面圖示開啟。兩邊的紀錄分開存，不會互通。</span>
  <button data-act="tip-off">我只想在 Safari 用</button></div>` : '';
const backupNote = (state, status, backup, now) => status !== 'device' || !state.sessions.length ? SYNC[status]
  : backup ? `上次備份：${ago(backup, now)}` : '還沒備份過';
export const needsBackup = (state, status, backup, now) => status === 'device' && state.sessions.length > 0 && (backup ? now - backup > 7 * 86400000 : 'never');

export function home(state, now, status, { tip, backup } = {}) {
  const d = new Date(now), days = c.byDay(state), last = state.sessions.at(-1);
  const total = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const month = Array.from({ length: total }, (_, i) => new Date(d.getFullYear(), d.getMonth(), i + 1).getTime());
  const hit = month.filter(t => days.has(c.dayKey(t))).length;
  const lead = state.active ? `${c.hhmm(state.active.startedAt)} 開始的訓練還沒結束`
    : last ? `上次是${ago(last.startedAt, now)}，練${partsIn(state, [last]).join('、')}` : '挑項目、記錄每一組、自動倒數休息';
  return `${installTip(tip)}<div class="home">
    <button class="panel train" data-act="go" data-to="train">
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect x="-300" y="93" width="1000" height="14" fill="#e6e3df"/><rect x="-300" y="102" width="1000" height="5" fill="#b5afa7"/>
        ${[[96, 172, 30, '#d6b981', '#c0a26a'], [132, 140, 24, '#6f8598', '#5a7084'], [162, 100, 18, '#f0ede8', '#d2cec8'], [274, 172, 30, '#d6b981', '#c0a26a'], [244, 140, 24, '#6f8598', '#5a7084'], [220, 100, 18, '#f0ede8', '#d2cec8']]
          .map(([x, h, w, f, g]) => `<rect x="${x}" y="${100 - h / 2}" width="${w}" height="${h}" rx="5" fill="${f}"/><rect x="${x}" y="${100 + h / 4}" width="${w}" height="${h / 4}" rx="5" fill="${g}"/>`).join('')}
        <rect x="84" y="80" width="9" height="40" rx="2" fill="#d2cec8"/><rect x="307" y="80" width="9" height="40" rx="2" fill="#d2cec8"/>
      </svg>
      <strong>${state.active ? '繼續訓練' : '開始訓練'}</strong><span>${esc(lead)}</span>
    </button>
    <button class="panel log" data-act="go" data-to="history">
      <span class="dots" aria-hidden="true">${'<i class="gap"></i>'.repeat(new Date(month[0]).getDay())}${month.map(t => `<i class="${days.has(c.dayKey(t)) ? 'hit' : ''}${c.dayKey(t) === c.dayKey(now) ? ' today' : ''}"></i>`).join('')}</span>
      <strong>查詢歷史資料</strong><span>${hit ? `${d.getMonth() + 1} 月練了 ${hit} 天` : last ? `${d.getMonth() + 1} 月還沒有紀錄` : '練完第一次就會出現在這裡'}</span>
    </button>
    <button class="foot" data-act="go" data-to="setup"><span id="sync">${backupNote(state, status, backup, now)}</span><b>設定與備份</b></button></div>`;
}

export const SYNC = {
  connecting: '正在讀取雲端資料', synced: '已存到你的 Claude 帳號', saving: '正在存到雲端',
  device: '只存在這台裝置', offline: '連不上雲端，先存在這台裝置', local: '只存在這個瀏覽器，請記得備份', full: '雲端存不進去，請先匯出備份',
};

// ---------- 紀錄 ----------

export function history(state, ui, now) {
  const [y, m] = ui.month, days = c.byDay(state), key = ui.day, today = c.dayKey(now);
  const total = new Date(y, m + 1, 0).getDate();
  const keys = Array.from({ length: total }, (_, i) => c.dayKey(new Date(y, m, i + 1).getTime()));
  const trained = keys.filter(k => days.has(k));
  const volume = trained.flatMap(k => days.get(k)).reduce((n, s) => n + c.sessionStats(s).volume, 0);
  const t = new Date(now), isNow = y === t.getFullYear() && m === t.getMonth();
  const cells = keys.map((k, i) => {
    const list = days.get(k), cls = `${k === today ? 'today' : ''}`;
    if (!list) return `<span class="${cls}">${i + 1}</span>`;
    const parts = partsIn(state, list);
    return `<button data-act="day" data-k="${k}" class="${cls}" aria-pressed="${k === key}" aria-label="${m + 1} 月 ${i + 1} 日，練${parts.join('、')}">${i + 1}<small>${parts.map(p => p === '手臂' ? '臂' : p === '核心' ? '核' : p === '其他' ? '他' : p).slice(0, 3).join('')}</small></button>`;
  }).join('');
  const items = [...new Map(state.sessions.flatMap(s => s.log.map(l => [l.exId, { l, s }]))).values()].reverse()
    .sort((a, b) => b.s.startedAt - a.s.startedAt);
  return `${bar('歷史資料')}
    <div class="month"><button data-act="month" data-dir="-1" aria-label="上個月">‹</button>
      <h1>${y === t.getFullYear() ? '' : `${y} 年 `}${m + 1} 月</h1>
      <button data-act="month" data-dir="1" aria-label="下個月" ${isNow ? 'disabled' : ''}>›</button></div>
    <p class="sum">${trained.length ? `練了 <b>${trained.length}</b> 天，總容量 <b>${c.num(volume)}</b> kg` : '這個月沒有訓練紀錄'}</p>
    <div class="cal">${[...WEEK].map(w => `<em>${w}</em>`).join('')}${'<i></i>'.repeat(new Date(y, m, 1).getDay())}${cells}</div>
    ${(days.get(key) ?? []).map(s => day(state, s)).join('')}
    ${items.length ? `<h2>依項目查詢</h2><div class="rows">${items.map(({ l, s }) => row(state, l, s, `最近 ${c.shortDate(s.startedAt)}，${c.itemStats(s, l.exId).sets} 組`)).join('')}</div>`
      : '<button class="primary wide" data-act="go" data-to="train">去訓練</button>'}`;
}

const nameOf = (state, l) => c.getExercise(state, l.exId)?.name ?? l.name;
const row = (state, l, s, text, end = '') => `<button class="row" data-act="item" data-id="${l.exId}" data-s="${s.id}">
  ${tile(c.getExercise(state, l.exId) ?? l)}<strong>${esc(nameOf(state, l))}</strong><small>${text}</small><span>${end}</span></button>`;

function day(state, s) {
  const x = c.sessionStats(s), secs = Math.round((s.endedAt - s.startedAt) / 1000);
  return `<section class="day"><h2>${c.fullDate(s.startedAt)}</h2>
    <p class="hint">${c.hhmm(s.startedAt)}–${c.hhmm(s.endedAt)}，${c.duration(secs)}，${x.sets} 組，${c.num(x.volume)} kg</p>
    <div class="rows">${[...new Set(s.log.map(l => l.exId))].map(id => {
      const l = s.log.find(k => k.exId === id), i = c.itemStats(s, id);
      return row(state, l, s, `${i.sets} 組，${i.volume ? `容量 ${c.num(i.volume)} kg` : `共 ${i.reps} 下`}`, i.best ? `1RM<br>${c.num(Math.round(i.best * 10) / 10)}` : '');
    }).join('')}</div>
    <button class="wide" data-act="open" data-id="${s.id}">文字總結、備註與刪除</button></section>`;
}

// ---------- 單一項目：時間軸與折線圖 ----------

export const RANGES = [[30, '30 天'], [90, '90 天'], [0, '全部']];
const METRICS = [['load', '訓練容量'], ['best', '預估最高肌力'], ['time', '訓練時間']];

export function itemData(state, ui, now) {
  const g = c.series(state, ui.exId);
  const pts = g.points.filter(p => !ui.range || p.t >= now - ui.range * 86400000);
  const kind = {
    load: { label: g.label, unit: g.unit, v: p => p.load, format: n => `${c.num(n)} ${g.unit}` },
    best: { label: '預估最高肌力（1RM）', unit: 'kg', v: p => p.best, format: n => `${c.num(Math.round(n * 10) / 10)} kg` },
    time: { label: '訓練時間，含組間休息', unit: '分', v: p => p.seconds / 60, format: n => c.clock(Math.round(n * 60)) },
  }[ui.metric];
  return { ...kind, all: g.points, rows: pts, bodyweight: g.unit === '下', loadLabel: g.label,
    points: pts.filter(p => kind.v(p) !== null).map(p => ({ t: p.t, v: kind.v(p), id: p.id })) };
}

export function item(state, ui, now) {
  const h = itemData(state, ui, now), at = h.all.findIndex(p => p.id === ui.sessionId);
  const s = state.sessions.find(x => x.id === h.all[at]?.id);
  const log = s.log.filter(l => l.exId === ui.exId), ex = c.getExercise(state, ui.exId) ?? log[0], meta = metaOf(ex), x = h.all[at];
  const first = h.points[0], last = h.points.at(-1), diff = h.points.length > 1 ? last.v - first.v : 0;
  return `${bar('歷史資料', 'history')}
    <header class="who">${tile(ex)}<div><h1>${esc(nameOf(state, log[0]))}</h1><p>${meta.part}，${meta.gear}，共 ${h.all.length} 次訓練</p></div></header>
    <div class="month small"><button data-act="near" data-id="${h.all[at - 1]?.id ?? ''}" ${at > 0 ? '' : 'disabled'} aria-label="前一次">‹</button>
      <h2>${c.fullDate(s.startedAt)}</h2>
      <button data-act="near" data-id="${h.all[at + 1]?.id ?? ''}" ${h.all[at + 1] ? '' : 'disabled'} aria-label="後一次">›</button></div>
    <p class="sum">${x.volume ? `容量 <b>${c.num(x.volume)}</b> kg` : `共 <b>${x.reps}</b> 下`}${x.best ? `，1RM 約 <b>${c.num(Math.round(x.best * 10) / 10)}</b> kg` : ''}，歷時 <b>${c.clock(x.seconds)}</b></p>
    ${timeline(s, log)}
    <h2>歷次變化</h2>
    ${seg('metric', METRICS, ui.metric, '圖表內容')}
    ${h.points.length ? `<p class="hint">${h.label}（${h.unit}）${h.points.length > 1 ? `，這段期間${Math.abs(diff) < 0.05 ? '持平' : `${diff > 0 ? '增加' : '減少'} ${h.format(Math.abs(diff))}`}` : ''}</p>
      <div class="chart" id="chart"></div>`
    : `<p class="hint empty">${!h.rows.length ? '這段期間沒有練這個項目，換個期間看看。' : h.bodyweight ? '自體重與輔助項目沒有實際負重，無法估算最高肌力。' : '每組超過 12 下時估算不準，所以沒有數字。'}</p>`}
    ${seg('range', RANGES, ui.range, '期間')}
    ${h.rows.length ? `<details ${ui.table ? 'open' : ''}><summary>看數字</summary><table><thead><tr><th>日期</th><th>${h.loadLabel}</th><th>1RM</th><th>時間</th></tr></thead>
      <tbody>${h.rows.toReversed().map(p => `<tr><td>${c.shortDate(p.t)}</td><td>${c.num(p.load)}</td><td>${p.best ? c.num(Math.round(p.best * 10) / 10) : '無'}</td><td>${c.clock(p.seconds)}</td></tr>`).join('')}</tbody></table>
      <p class="hint">最高肌力以 Epley 公式估算：重量 ×（1 + 次數 ÷ 30），只採計 12 下以內的組，取當天最高值。</p></details>` : ''}`;
}

// 上方一條是整場訓練，標出這個項目在什麼時候做；下方每組一列，長度依實際秒數。
function timeline(s, log) {
  const span = Math.max(1, s.endedAt - s.startedAt), pct = n => `${(n * 100).toFixed(2)}%`;
  const sec = l => ({ work: c.workMs(l) / 1000, rest: c.restMs(l) / 1000 });
  const max = Math.max(1, ...log.map(l => sec(l).work + sec(l).rest));
  return `<div class="strip" role="img" aria-label="整場訓練 ${c.hhmm(s.startedAt)} 到 ${c.hhmm(s.endedAt)}，這個項目從 ${c.hhmm(log[0].startAt)} 開始">${s.log.map(l =>
    `<i class="${l.exId === log[0].exId ? 'on' : ''}" style="left:${pct((l.startAt - s.startedAt) / span)};width:${pct((l.endAt - l.startAt) / span)}"></i>`).join('')}</div>
    <div class="ends"><span>${c.hhmm(s.startedAt)}</span><span>整場訓練</span><span>${c.hhmm(s.endedAt)}</span></div>
    <ol class="time">${log.map((l, i) => {
      const { work, rest } = sec(l), over = Math.max(0, rest - l.restTarget);
      return `<li><time>${c.hhmm(l.startAt)}</time><div><div class="set"><b>第 ${i + 1} 組　${kgReps(l)}</b><button data-act="fix" data-s="${s.id}" data-t="${l.startAt}" aria-label="修改第 ${i + 1} 組">修改</button></div>
        <span class="lane"><i class="w" style="width:${pct(work / max)}"></i><i class="r" style="width:${pct((rest - over) / max)}"></i><i class="o" style="width:${pct(over / max)}"></i></span>
        <small>動作 ${l.est ? '約 ' : ''}${Math.round(work)} 秒${l.est ? '（忘了按結束，時間為估計）' : ''}${l.restEnd === null ? '' : `，休息 ${Math.round(rest)} 秒${over >= 1 ? `，超時 ${Math.round(over)} 秒` : ''}`}</small></div></li>`;
    }).join('')}</ol>`;
}

// ---------- 設定 ----------

export function settings(state, { backup, canSave, status }) {
  return `${bar('設定')}<header><h1>設定</h1></header>
    <h2><label for="prompt">給 AI 助理的開頭指示</label></h2>
    <p class="hint">複製總結時會放在最前面。可以寫上你的目標、傷勢或訓練頻率。</p>
    <textarea id="prompt" data-input="prompt" rows="5">${esc(state.prompt)}</textarea>
    <h2>備份</h2>
    <p class="hint"><span id="sync">${SYNC[status]}</span>。${status === 'device' ? '刪除桌面圖示或清除網站資料就會一起消失。建議每週匯出一次，在分享選單選「儲存到檔案」並放進 iCloud 雲碟。' : status === 'local' ? '清除瀏覽器資料就會一起消失。' : '同一個帳號在手機和電腦打開都是同一份資料，沒有網路時會先存在裝置上，連線後補傳。'}${backup ? `上次備份：${c.fullDate(backup)}` : '還沒有另外備份過。'}</p>
    <div class="pair">${canSave ? '<button data-act="export">匯出備份檔</button>' : ''}<button data-act="copy-backup">複製備份內容</button></div>
    <label class="wide file">從備份檔還原<input type="file" id="import" accept=".json,.txt,application/json,text/plain"></label>
    ${hasDemo(state) ? '<h2>示範資料</h2><button class="wide" data-act="undemo">移除示範資料</button>' : ''}
    <h2>清除</h2><button class="wide danger" data-act="wipe">清除所有資料</button>`;
}

// ---------- 對話框 ----------

export function pickSheet(state, part) {
  return `<div class="pick"><div class="stick"><div class="top"><h2>新增項目</h2><button data-act="close" class="primary">完成</button></div>
    <input id="pick-q" data-input="find" type="search" placeholder="搜尋名稱、部位或器材" aria-label="搜尋項目" autocomplete="off">
    <div id="pick-parts">${pickParts(part)}</div></div>
    <div id="pick-list">${pickList(state, part, '')}</div>
    <button class="wide" data-act="new">找不到？自訂項目</button></div>`;
}
export const pickParts = part => chips('pick-part', [['', '全部'], ...PARTS.map(p => [p, p])], part, '訓練部位');

export function pickList(state, part, q) {
  const have = new Set(c.visible(state).map(e => metaOf(e).cat)), found = search(q).filter(x => !part || x.part === part);
  if (!found.length) return `<p class="hint empty">${part && search(q).length ? `「${part}」裡沒有符合的項目，切到「全部」看看。` : '沒有符合的項目，可以在下面自訂。'}</p>`;
  return PARTS.filter(p => found.some(x => x.part === p)).map(p => `<h3>${p}</h3><div class="rows">${GEARS.flatMap(g => found.filter(x => x.part === p && x.gear === g)).map(x => {
    const on = have.has(x.name);
    return `<button class="row" data-act="pick-toggle" data-i="${CATALOG.indexOf(x)}" aria-pressed="${on}"><span class="tile">${icon(x.pose)}</span><strong>${x.name}</strong><small>${x.gear}</small><span>${on ? '已加入' : '加入'}</span></button>`;
  }).join('')}</div>`).join('');
}

const options = (name, list, now) => `<fieldset><legend>${name === 'part' ? '訓練部位' : '器材'}</legend>${list.map(v => `<label><input type="radio" name="${name}" value="${v}" ${v === now ? 'checked' : ''}><span>${v}</span></label>`).join('')}</fieldset>`;

export const formSheet = (ex, part, name = '') => {
  const m = ex ? metaOf(ex) : { part: part || '胸', gear: '機械' };
  return `<form data-form="exercise" data-id="${ex?.id ?? ''}">
  <h2>${ex ? '編輯項目' : '自訂項目'}</h2>
  <label>名稱<input name="name" value="${esc(ex?.name ?? name)}" maxlength="40" required autocomplete="off"></label>
  ${options('part', m.part === '其他' ? [...PARTS, '其他'] : PARTS, m.part)}${options('gear', GEARS, m.gear)}
  <label class="check"><input type="checkbox" name="bar" ${ex?.bar ? 'checked' : ''}><span>使用 20 kg 槓鈴<small>重量填含槓的總重，會顯示單邊要裝的槓片</small></span></label>
  <p class="hint">啞鈴填單手重量，自體重填 0。同一個項目的填法要固定，曲線才能比較。</p>
  <div class="pair"><button type="button" data-act="close">取消</button><button class="primary">${ex ? '儲存' : '新增'}</button></div></form>`;
};

const canResume = (state, s) => !state.active && s === state.sessions.at(-1) && Date.now() - s.endedAt < 3 * 3600000;
export const sessionSheet = (state, s, fresh, remind) => `<div data-session="${s.id}">
  <h2>${fresh ? '訓練完成' : c.fullDate(s.startedAt)}</h2>
  ${canResume(state, s) ? `<button class="wide" data-act="resume" data-id="${s.id}">還沒練完，繼續這次訓練</button>` : ''}
  ${remind ? `<div class="notice gap"><p>${remind === 'never' ? '紀錄只存在這台裝置，建議先備份一次' : '超過一週沒備份了'}</p><button data-act="export">匯出備份檔</button></div>` : ''}
  <label>備註<textarea data-input="note" data-id="${s.id}" rows="2" placeholder="狀態、疼痛、睡眠，想讓 AI 知道的事">${esc(s.note)}</textarea></label>
  <pre id="summary">${esc(c.summary(state, s))}</pre>
  <button class="primary wide" data-act="copy" data-id="${s.id}">複製給 AI 助理</button>
  <div class="pair"><button data-act="delete" data-id="${s.id}">刪除這次</button><button data-act="close">關閉</button></div></div>`;

export const confirmSheet = (title, text, act, label) => `<h2>${title}</h2><p>${text}</p>
  <div class="pair"><button data-act="close">取消</button><button class="danger" data-act="${act}">${label}</button></div>`;


export function fixSheet(state, sid, t) {
  const l = c.findEntry(state, sid, t), nth = c.holder(state, sid).log.filter(x => x.exId === l.exId && x.startAt <= t).length;
  const at = `data-t="${t}" data-s="${sid}"`;
  return `<h2>${esc(nameOf(state, l))}，第 ${nth} 組</h2>
    <div class="field"><span>${l.assist ? '輔助重量' : '重量'}（kg）</span>${stepper('fixw', l.w, '重量', at, 'decimal')}</div>
    <div class="field"><span>次數</span>${stepper('fixr', l.r, '次數', at)}</div>
    <div class="field"><span>動作時間（秒）</span>${stepper('fixt', Math.round(c.workMs(l) / 1000), '動作時間', at)}</div>
    <div class="pair"><button class="danger" data-act="fix-delete" ${at}>刪除這組</button><button class="primary" data-act="close">完成</button></div>`;
}
