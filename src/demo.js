import { emptyState, SCHEMA } from './core.js';

const DAY = 86400000;

// 八週的示範資料，id 都以 demo 開頭，方便整批移除。
export function demoState(now) {
  const start = new Date(now); start.setHours(19, 0, 0, 0);
  const plan = [
    { id: 'demo-bench', name: '槓鈴臥推', bar: 20, rest: 120, w: 50, up: 2.5, r: 8, n: 4 },
    { id: 'demo-row', name: '啞鈴划船', bar: 0, rest: 90, w: 20, up: 1, r: 10, n: 3 },
    { id: 'demo-pull', name: '引體向上', bar: 0, rest: 120, w: 0, up: 0, r: 5, n: 3 },
    { id: 'demo-squat', name: '槓鈴深蹲', bar: 20, rest: 150, w: 60, up: 2.5, r: 8, n: 4 },
    { id: 'demo-press', name: '坐姿肩推機', bar: 0, rest: 90, w: 20, up: 2.5, r: 10, n: 3 },
  ];
  const sessions = [];
  for (let k = 0; k < 16; k++) {
    let t = start.getTime() - (16 - k) * 3.5 * DAY;
    t = new Date(t).setHours(19, (k * 7) % 25, 0, 0);
    const startedAt = t, log = [];
    for (const p of k % 2 ? plan.slice(3) : plan.slice(0, 3)) {
      const w = p.w + p.up * Math.floor(k / 2.5), r0 = p.up ? p.r : p.r + Math.floor(k / 4);
      for (let i = 0; i < p.n; i++) {
        const r = Math.max(3, r0 - ((k * 5 + i * 3) % 7 === 0 ? 2 : i === p.n - 1 && k % 3 === 0 ? 1 : 0));
        const endAt = t + (r * 4 + 6 + (k + i) % 5) * 1000;
        const restEnd = endAt + (p.rest + ((k * 11 + i * 17) % 40) - 10) * 1000;
        log.push({ exId: p.id, name: p.name, w, r, planW: w, planR: r0, startAt: t, endAt, restTarget: p.rest, restEnd });
        t = restEnd;
      }
      log.at(-1).restEnd = null;
    }
    sessions.push({ id: `demo-s${k}`, startedAt, endedAt: log.at(-1).endAt, log, note: '' });
  }
  const last = p => sessions.findLast(s => s.log.some(l => l.exId === p.id));
  return {
    ...emptyState(), schema: SCHEMA, sessions,
    exercises: plan.map(p => ({
      id: p.id, name: p.name, hidden: false, bar: p.bar, rest: p.rest,
      sets: last(p).log.filter(l => l.exId === p.id).map(l => ({ w: l.planW, r: l.planR })),
    })),
  };
}

const isDemo = id => id.startsWith('demo');
export const hasDemo = state => state.sessions.some(s => isDemo(s.id));

export function removeDemo(state) {
  const sessions = state.sessions.filter(s => !isDemo(s.id));
  const used = new Set([...sessions, ...(state.active ? [state.active] : [])].flatMap(s => s.log.map(l => l.exId)));
  return { ...state, sessions, exercises: state.exercises.filter(e => !isDemo(e.id) || used.has(e.id)) };
}
