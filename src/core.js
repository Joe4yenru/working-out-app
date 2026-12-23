// 純邏輯：不碰 DOM、不碰儲存、不自己讀時鐘（now 由外部傳入），所以全部可以用 node --test 驗證。
// 每個函式都回傳新的 state；操作不合法時回傳原本的 state。

export const SCHEMA = 1;
const MAX_REPS_FOR_1RM = 12;

export const DEFAULT_PROMPT =
  '你是我的重訓助理。請根據以下紀錄，指出進步或退步的地方，並建議下次每個項目的重量、次數與休息時間。';

export const emptyState = () => ({
  schema: SCHEMA, exercises: [], active: null, sessions: [], prompt: DEFAULT_PROMPT,
});

const edit = (state, fn) => { const s = structuredClone(state); fn(s); return s; };
const newId = now => now.toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- 訓練項目 ----------

export const visible = state => state.exercises.filter(e => !e.hidden);
export const getExercise = (state, id) => state.exercises.find(e => e.id === id);

export function addExercise(state, name, opts = {}, now) {
  name = name.trim();
  if (!name) return state;
  return edit(state, s => {
    const old = s.exercises.find(e => e.name === name);
    if (old) { Object.assign(old, structuredClone(opts), { hidden: false, sets: old.sets }); return; }
    s.exercises.push({
      id: newId(now), name, hidden: false,
      bar: opts.bar ?? 0,
      ...(opts.cat && { cat: opts.cat }), ...(opts.part && { part: opts.part }), ...(opts.gear && { gear: opts.gear }), ...(opts.assist && { assist: true }),
      rest: opts.rest ?? 90,
      sets: (opts.sets ?? Array(3).fill({ w: 20, r: 10 })).map(x => ({ ...x })),
    });
  });
}

export const updateExercise = (state, id, patch) =>
  edit(state, s => Object.assign(getExercise(s, id), patch));

export const hideExercise = (state, id) => updateExercise(state, id, { hidden: true });

export const moveUp = (state, id, among = () => true) => edit(state, s => {
  const shown = s.exercises.filter(e => !e.hidden && among(e));
  const above = shown[shown.findIndex(e => e.id === id) - 1];
  if (!above) return;
  const from = s.exercises.findIndex(e => e.id === id);
  const [ex] = s.exercises.splice(from, 1);
  s.exercises.splice(s.exercises.indexOf(above), 0, ex);
});

// 訓練中途加入的項目排在目前項目後面，做完這項就接著它
export const placeNext = (state, id, after = null) => edit(state, s => {
  const now = s.active && (after ?? s.active.log.at(-1).exId);
  if (!now || now === id) return;
  const [ex] = s.exercises.splice(s.exercises.findIndex(e => e.id === id), 1);
  s.exercises.splice(s.exercises.findIndex(e => e.id === now) + 1, 0, ex);
});

export const updateSet = (state, id, index, patch) =>
  edit(state, s => Object.assign(getExercise(s, id).sets[index], patch));

export const addSet = (state, id, now = 0) => edit(state, s => {
  const { sets } = getExercise(s, id);
  sets.push({ ...(sets.at(-1) ?? { w: 20, r: 10 }) });
  const l = s.active?.log.at(-1);
  // 剛做完就加一組：接著倒數；已經離開超過休息時間：維持不計時
  if (l?.exId === id && !(now - l.endAt > l.restTarget * 1000)) delete l.moved;
});

export function removeSet(state, id, index) {
  if (index < doneCount(state, id) || getExercise(state, id).sets.length <= 1) return state;
  return edit(state, s => { getExercise(s, id).sets.splice(index, 1); });
}

// ---------- 訓練流程 ----------
// 階段不另外存，由 log 最後一筆推導，重新整理後自然接得回來：
//   endAt 為 null → 進行中（work）；已結束但這個項目還有組沒做 → 休息中（rest）；整個項目做完 → 換項目（move），不計時
// 休息只算同一個項目的組與組之間；換到別的項目時 restEnd 留 null

export function phase(state) {
  const entry = state.active?.log.at(-1);
  if (!entry) return { kind: 'none', entry: null };
  if (entry.endAt === null) return { kind: 'work', entry };
  const ex = getExercise(state, entry.exId);
  const more = ex && !ex.hidden && doneCount(state, entry.exId) < ex.sets.length;
  return { kind: more && !entry.moved ? 'rest' : 'move', entry };
}

// ---------- 暫停 ----------
// 暫停中：active.pausedAt。繼續時把暫停長度累加到最後一組：動作中記在 wp，休息中記在 rp。實際時刻不動，只在算長度時扣掉
export const workMs = l => l.endAt - l.startAt - (l.wp ?? 0);
export const restMs = l => (l.restEnd === null ? 0 : Math.max(0, l.restEnd - l.endAt - (l.rp ?? 0)));
const unpause = (s, now) => {
  const at = s.active?.pausedAt;
  if (!at) return;
  const l = s.active.log.at(-1), key = l.endAt === null ? 'wp' : 'rp';
  l[key] = (l[key] ?? 0) + Math.max(0, now - at);
  delete s.active.pausedAt;
};
export const pause = (state, now) => (['work', 'rest'].includes(phase(state).kind) && !state.active.pausedAt
  ? edit(state, s => { s.active.pausedAt = now; }) : state);
export const unpauseNow = (state, now) => (state.active?.pausedAt ? edit(state, s => unpause(s, now)) : state);

export const doneCount = (state, exId) =>
  state.active?.log.filter(l => l.exId === exId).length ?? 0;

export function startSet(state, exId, now) {
  if (phase(state).kind === 'work') return state;
  const ex = getExercise(state, exId);
  const index = doneCount(state, exId);
  const plan = ex?.sets[index];
  if (!plan) return state;
  return edit(state, s => {
    unpause(s, now);
    s.active ??= { id: newId(now), startedAt: now, log: [] };
    const last = s.active.log.at(-1);
    if (last) last.restEnd = last.exId === exId && !last.moved ? now : null;
    s.active.log.push({
      exId, name: ex.name, w: plan.w, r: plan.r, planW: plan.w, planR: plan.r,
      startAt: now, endAt: null, restTarget: ex.rest, restEnd: null, ...(ex.assist && { assist: true }),
    });
  });
}

// 忘了按結束的組：超過 15 分鐘就不採計實際時間，改以每下 4 秒估計，並標記 est
export const FORGOT = 15 * 60000;
function close(entry, now) {
  const forgot = now - entry.startAt - (entry.wp ?? 0) > FORGOT;
  entry.endAt = forgot ? entry.startAt + entry.r * 4000 : now;
  if (forgot) { entry.est = true; delete entry.wp; }
}
export const lastEvent = state => { const l = state.active?.log.at(-1); return l ? Math.max(l.endAt ?? l.startAt, state.active.pausedAt ?? 0) : null; };

export const idle = (state, now) => !!state.active && now - lastEvent(state) > 3 * 3600000;

export function startRest(state, now) {
  if (phase(state).kind !== 'work') return state;
  return edit(state, s => {
    unpause(s, now);
    const l = s.active.log.at(-1);
    close(l, now);
    if (doneCount(s, l.exId) >= (getExercise(s, l.exId)?.sets.length ?? 0)) l.moved = true; // 項目做完了；之後刪掉其中一組也不會跳回休息倒數
  });
}

// 走開一陣子才按「還沒做完」：中間那段不算動作時間，把開始時間往後移
export function undoRest(state, now) {
  if (!['rest', 'move'].includes(phase(state).kind)) return state;
  return edit(state, s => { const l = s.active.log.at(-1); 
    unpause(s, now);
    if (now - l.endAt > 15000) l.startAt += now - l.endAt; else if (l.rp) l.wp = (l.wp ?? 0) + l.rp;
    delete l.rp;
    l.endAt = null; delete l.est; delete l.moved;
  });
}

export function cancelSet(state) {
  if (phase(state).kind !== 'work') return state;
  return edit(state, s => {
    s.active.log.pop();
    delete s.active.pausedAt;
    const last = s.active.log.at(-1);
    if (last) last.restEnd = null; else s.active = null;
  });
}

// 一次訓練可能在進行中，也可能已存進歷史；一律用訓練 id 加上該組的開始時間來找，另一台裝置刪改後才不會對錯組
export const holder = (s, id) => (s.active?.id === id ? s.active : s.sessions.find(x => x.id === id));
export const findEntry = (state, id, t) => holder(state, id)?.log.find(l => l.startAt === t) ?? null;
// 每組的休息只到同項目的下一組為止
export const linkRests = log => log.forEach((l, i) => { const next = log[i + 1]; l.restEnd = next?.exId === l.exId && !l.moved ? l.restEnd ?? next.startAt : null; });
function settle(s, h) {
  h.log.sort((a, b) => a.startAt - b.startAt);
  linkRests(h.log);
  if (h !== s.active) h.endedAt = h.log.at(-1).endAt;
}

export const editEntry = (state, id, t, patch) => edit(state, s => {
  const l = findEntry(s, id, t);
  if (!l) return;
  if (patch.seconds !== undefined && l.endAt !== null) {
    l.endAt = Math.min(l.startAt + patch.seconds * 1000 + (l.wp ?? 0), l.restEnd !== null ? l.restEnd - (l.rp ?? 0) : holder(s, id).log.find(x => x.startAt > t)?.startAt ?? Infinity);
    delete l.est;
  }
  if (patch.w !== undefined) l.w = patch.w;
  if (patch.r !== undefined) l.r = patch.r;
  if (holder(s, id) !== s.active) settle(s, holder(s, id));
});

export const removeEntry = (state, id, t) => edit(state, s => {
  const h = holder(s, id);
  if (!h) return;
  const moving = h === s.active && phase(s).kind === 'move';
  if (h === s.active && h.log.at(-1).startAt === t) delete h.pausedAt;
  h.log = h.log.filter(l => l.startAt !== t);
  if (moving && h.log.length) h.log.at(-1).moved = true; // 換項目途中刪掉一組，仍然不計時
  if (h.log.length) return settle(s, h);
  if (h === s.active) s.active = null; else s.sessions = s.sessions.filter(x => x !== h);
});

// 復原被刪除或取消的一組：只放回那一組，其他後來的操作都保留。was 是操作前的整次訓練
export const putEntry = (state, was, t) => edit(state, s => {
  const h = holder(s, was.id), l = structuredClone(was.log.find(x => x.startAt === t));
  if (h) {
    if (h.log.some(x => x.startAt === t)) return;
    l.endAt ??= h.log.find(x => x.startAt > t)?.startAt ?? (h === s.active ? null : t + l.r * 4000);
    // 刪除時前一組的休息與標記可能跟著變，一併放回
    for (const x of h.log) {
      const old = was.log.find(o => o.startAt === x.startAt);
      if (!old) continue;
      x.restEnd = old.restEnd ?? x.restEnd;
      if (old.moved) x.moved = true; else delete x.moved;
    }
    h.log.push(l);
    settle(s, h);
    if (h === s.active && was.pausedAt && was.log.at(-1).startAt === t && h.log.at(-1) === l) h.pausedAt = was.pausedAt;
  } else if (was.endedAt) { s.sessions.push(structuredClone(was)); s.sessions.sort((a, b) => a.startedAt - b.startedAt); }
  else if (!s.active) s.active = structuredClone(was);
});

export const discard = state => edit(state, s => { s.active = null; });

// 把剛才的實際重量套用到還沒做、原訂重量相同的組
export const applyWeight = state => edit(state, s => {
  const l = s.active.log.at(-1);
  for (const x of getExercise(s, l.exId).sets.slice(doneCount(state, l.exId))) if (x.w === l.planW) x.w = l.w;
});
export const canApply = state => {
  const l = state.active?.log.at(-1);
  return !!l && l.w !== l.planW && !!getExercise(state, l.exId)?.sets.slice(doneCount(state, l.exId)).some(x => x.w === l.planW);
};

export const setRestTarget = (state, seconds) => edit(state, s => {
  s.active.log.at(-1).restTarget = Math.max(0, seconds);
});

export function restClock(state, now) {
  const { entry } = phase(state);
  const elapsed = Math.max(0, Math.floor(((state.active.pausedAt ?? now) - entry.endAt - (entry.rp ?? 0)) / 1000));
  const target = entry.restTarget;
  return { left: Math.max(0, target - elapsed), over: Math.max(0, elapsed - target), elapsed, target };
}

export function nextTarget(state, among = () => true) {
  const pending = e => doneCount(state, e.id) < e.sets.length;
  const list = visible(state).filter(among);
  const at = list.findIndex(e => e.id === phase(state).entry?.exId);
  const order = at < 0 ? list : [...list.slice(at), ...list.slice(0, at)];
  const ex = order.find(pending);
  return ex ? { exId: ex.id, index: doneCount(state, ex.id) } : null;
}

export function finish(state, now, note = '') {
  if (!state.active) return { state, session: null };
  const next = edit(state, s => {
    const last = s.active.log.at(-1);
    if (last.endAt === null) close(last, s.active.pausedAt ?? now); // 暫停著就結束：算到按暫停那一刻
    unpause(s, now); // 接回訓練時，暫停的時間才不會變成超時
    last.restEnd = null;
    s.sessions = s.sessions.filter(x => x.id !== s.active.id);
    s.sessions.push({ ...s.active, endedAt: last.endAt, note: note.trim() || s.active.note || '' });
    s.sessions.sort((a, b) => a.startedAt - b.startedAt);
    s.active = null;
  });
  return { state: next, session: next.sessions.find(x => x.id === state.active.id) };
}

// 誤按結束時接回去
export function resume(state, id) {
  if (state.active) return state;
  return edit(state, s => {
    const { endedAt, ...rest } = s.sessions.find(x => x.id === id);
    s.sessions = s.sessions.filter(x => x.id !== id);
    s.active = rest;
  });
}
export const putSession = (state, session) => edit(state, s => {
  if (holder(s, session.id)) return;
  s.sessions.push(structuredClone(session));
  s.sessions.sort((a, b) => a.startedAt - b.startedAt);
});

export const setNote = (state, id, note) =>
  edit(state, s => { const x = s.sessions.find(k => k.id === id); if (x) x.note = note; });

export const deleteSession = (state, id) =>
  edit(state, s => { s.sessions = s.sessions.filter(x => x.id !== id); });

// ---------- 統計 ----------

export function e1rm(w, r) {
  if (!w || r < 1 || r > MAX_REPS_FOR_1RM) return null;
  return r === 1 ? w : w * (1 + r / 30);
}

const statsOf = log => ({
  sets: log.length,
  reps: log.reduce((n, l) => n + l.r, 0),
  volume: log.reduce((n, l) => n + (l.assist ? 0 : l.w * l.r), 0),
  seconds: Math.round(log.reduce((n, l) => n + workMs(l) + restMs(l), 0) / 1000),
  best: Math.max(0, ...log.map(l => (l.assist ? null : e1rm(l.w, l.r)) ?? 0)) || null,
});

export const sessionStats = session => statsOf(session.log);
export const itemStats = (session, exId) => statsOf(session.log.filter(l => l.exId === exId));
const has = (session, exId) => session.log.some(l => l.exId === exId);

export function previous(state, session, exId) {
  return state.sessions.filter(x => x.startedAt < session.startedAt && has(x, exId)).at(-1) ?? null;
}

export function series(state, exId) {
  const rows = state.sessions.filter(x => has(x, exId))
    .map(x => ({ id: x.id, t: x.startedAt, ...itemStats(x, exId) }))
    .sort((a, b) => a.t - b.t);
  const bodyweight = rows.length > 0 && rows.every(p => p.volume === 0);
  return {
    unit: bodyweight ? '下' : 'kg',
    label: bodyweight ? '總次數' : '訓練容量',
    points: rows.map(p => ({ ...p, load: bodyweight ? p.reps : p.volume })),
  };
}

// ---------- 日曆 ----------

export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

export function byDay(state) {
  const days = new Map();
  for (const s of state.sessions) {
    const k = dayKey(s.startedAt);
    if (days.has(k)) days.get(k).push(s); else days.set(k, [s]);
  }
  return days;
}

// ---------- 槓片 ----------

export function plates(total, bar) {
  let left = Math.max(0, (total - bar) / 2);
  const side = [];
  for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) {
    while (left >= p - 1e-9) { side.push(p); left -= p; }
  }
  return { side, rest: Math.round(left * 200) / 100 };
}

// ---------- 文字 ----------

const two = n => String(n).padStart(2, '0');
export const num = n => (Math.round(n * 100) / 100).toLocaleString('en-US');
export const clock = sec => `${Math.floor(sec / 60)}:${two(sec % 60)}`;
export const load = (w, assist) => (w > 0 ? `${assist ? '輔助 ' : ''}${num(w)} kg` : '自體重');
export const shortDate = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const hhmm = t => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
export const fullDate = t => {
  const d = new Date(t);
  return `${d.getFullYear()}/${two(d.getMonth() + 1)}/${two(d.getDate())}（${'日一二三四五六'[d.getDay()]}）`;
};
export const duration = sec => (sec < 60 ? `${sec} 秒` : `${Math.floor(sec / 60)} 分${sec % 60 ? ` ${sec % 60} 秒` : ''}`);
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + num(Math.abs(n));

function setLine(l, i) {
  const missed = l.w !== l.planW ? `（目標 ${load(l.planW, l.assist)} × ${l.planR} 下）`
    : l.r !== l.planR ? `（目標 ${l.planR} 下）` : '';
  const parts = [`${i + 1}. ${load(l.w, l.assist)} × ${l.r} 下${missed}`, `用時 ${l.est ? '約 ' : ''}${Math.round(workMs(l) / 1000)} 秒`];
  if (l.restEnd !== null) {
    parts.push(`休息 ${Math.round(restMs(l) / 1000)} 秒（目標 ${l.restTarget} 秒）`);
  }
  return parts.join('，');
}

export function summary(state, session) {
  const all = sessionStats(session);
  const mins = Math.round((session.endedAt - session.startedAt) / 1000);
  const out = [
    `訓練紀錄 ${fullDate(session.startedAt)}${hhmm(session.startedAt)}–${hhmm(session.endedAt)}`,
    `總時間 ${duration(mins)}，共 ${all.sets} 組，總容量 ${num(all.volume)} kg`,
  ];
  for (const exId of new Set(session.log.map(l => l.exId))) {
    const log = session.log.filter(l => l.exId === exId);
    const now = statsOf(log);
    out.push('', `【${log[0].name}】`);
    out.push(...log.map(setLine));
    out.push(`小計：容量 ${num(now.volume)} kg，${now.reps} 下，時間 ${duration(now.seconds)}（含組間休息）`
      + (now.best ? `，預估最高肌力 1RM ${num(Math.round(now.best * 10) / 10)} kg` : ''));
    const prev = previous(state, session, exId);
    if (prev) {
      const was = itemStats(prev, exId);
      out.push(now.volume || was.volume
        ? `比上次（${shortDate(prev.startedAt)}）：容量 ${signed(now.volume - was.volume)} kg，次數 ${signed(now.reps - was.reps)} 下`
        : `比上次（${shortDate(prev.startedAt)}）：次數 ${signed(now.reps - was.reps)} 下`);
    }
  }
  if (session.note) out.push('', `備註：${session.note}`);
  return out.join('\n');
}

export const summaryWithPrompt = (state, session) =>
  [state.prompt.trim(), summary(state, session)].filter(Boolean).join('\n\n');

// ---------- 備份 ----------

export function parseBackup(text) {
  const d = JSON.parse(text);
  const ok = (cond, what) => { if (!cond) throw new Error(`備份檔的${what}格式不對`); };
  const isNum = Number.isFinite, isStr = v => typeof v === 'string';
  const time = v => v === null || isNum(v);
  const idOk = v => isStr(v) && /^[\w-]+$/.test(v);
  const logOk = log => Array.isArray(log) && log.length > 0 && log.every(l =>
    idOk(l.exId) && isStr(l.name) && [l.w, l.r, l.planW, l.planR, l.startAt, l.restTarget].every(isNum)
    && time(l.endAt) && time(l.restEnd) && [l.wp, l.rp].every(v => v === undefined || isNum(v)));
  ok(d && d.schema === SCHEMA, '版本');
  ok(isStr(d.prompt), '設定');
  ok(Array.isArray(d.exercises) && d.exercises.every(e =>
    idOk(e.id) && isStr(e.name) && isNum(e.rest) && isNum(e.bar)
    && [e.cat, e.part, e.gear].every(v => v === undefined || isStr(v))
    && Array.isArray(e.sets) && e.sets.length > 0 && e.sets.every(x => isNum(x.w) && isNum(x.r))), '訓練項目');
  ok(Array.isArray(d.sessions) && d.sessions.every(x =>
    idOk(x.id) && isNum(x.startedAt) && isNum(x.endedAt) && isStr(x.note)
    && logOk(x.log) && x.log.every(l => l.endAt !== null)), '訓練紀錄');
  ok(d.active === null || (idOk(d.active?.id) && isNum(d.active.startedAt) && [undefined, 'number'].includes(d.active.pausedAt === undefined ? undefined : typeof d.active.pausedAt) && logOk(d.active.log)), '進行中訓練');
  for (const h of [...d.sessions, ...(d.active ? [d.active] : [])]) linkRests(h.log); // 舊紀錄把換項目的時間算成休息，一併更正
  return d;
}
