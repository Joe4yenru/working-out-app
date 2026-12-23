import test from 'node:test'; import assert from 'node:assert/strict';
import * as c from '../src/core.js'; import { reconcile, acknowledged } from '../src/sync.js'; import { demoState } from '../src/demo.js';
const T = Date.UTC(2026, 11, 1);
const train = (s, at) => { const id = s.exercises[0].id; s = c.startSet(s, id, at); s = c.startRest(s, at + 40000); return c.finish(s, at + 50000).state; };
class Dev { constructor(st = c.emptyState()) { this.s = st; this.b = {}; }
  sync(cloud) { for (let i = 0; i < 3; i++) { const r = reconcile(this.s, this.b, cloud); this.s = r.state; this.b = r.base;
    for (const [k, d] of Object.entries(r.push)) { cloud[k] = JSON.parse(JSON.stringify(d)); this.b[k] = acknowledged(d); } } return this; } }
const seed = () => train(c.addExercise(c.emptyState(), '硬舉', {}, T), T);
test('新裝置拿到雲端資料，不會用空白蓋掉', () => { const cl = {}, a = new Dev(seed()).sync(cl), b = new Dev().sync(cl); assert.deepEqual(b.s, a.s); });
test('刪除會傳到另一台，且不會復活', () => { const cl = {}, a = new Dev(seed()).sync(cl), b = new Dev().sync(cl);
  a.s = c.deleteSession(a.s, a.s.sessions[0].id); a.sync(cl); b.sync(cl); a.sync(cl); assert.equal(b.s.sessions.length, 0); assert.equal(a.s.sessions.length, 0); });
test('兩台離線各練一次，合併後兩次都在', () => { const cl = {}, a = new Dev(seed()).sync(cl), b = new Dev().sync(cl);
  a.s = train(a.s, T + 1e8); b.s = train(c.addExercise(b.s, '深蹲', {}, T + 5), T + 2e8); a.sync(cl); b.sync(cl); a.sync(cl);
  assert.equal(a.s.sessions.length, 3); assert.deepEqual(a.s.sessions, b.s.sessions); assert.equal(a.s.exercises.length, 2); });
test('本機資料消失後從雲端救回', () => { const cl = {}, a = new Dev(seed()).sync(cl), b = new Dev(); b.sync(cl); assert.equal(b.s.sessions.length, 1); assert.equal(cl[`s-${a.s.sessions[0].id}`].gone, undefined); });
test('雲端被清空時由本機補回', () => { const cl = {}, a = new Dev(seed()).sync(cl), n = {}; a.sync(n); assert.equal(a.s.sessions.length, 1); assert.equal(Object.keys(n).length, 2); });
test('取消的組不會被雲端舊版復活', () => { const cl = {}, a = new Dev(seed()); a.s = c.startSet(a.s, a.s.exercises[0].id, T + 9e8); a.sync(cl); a.s = c.cancelSet(a.s); a.sync(cl); assert.equal(a.s.active, null); assert.equal(cl.meta.body.active, null); });
test('示範資料不上傳', () => { const cl = {}, a = new Dev(demoState(T)).sync(cl); assert.deepEqual(cl, {}); assert.equal(a.s.sessions.length, 16); });
test('清除全部與復原', () => { const cl = {}, a = new Dev(seed()).sync(cl), old = a.s; a.s = c.emptyState(); a.sync(cl); assert.ok(cl.meta.gone); assert.equal(a.s.sessions.length, 0); a.s = old; a.sync(cl); assert.deepEqual(new Dev().sync(cl).s, old); });
test('格式錯誤的雲端文件不會弄壞本機', () => { const cl = { meta: { at: 1, body: { exercises: 3 } }, 's-q': { at: 1, body: {} } }, a = new Dev(seed()).sync(cl); assert.equal(a.s.sessions.length, 1); });
test('兩台都離線改過項目，聯集不遺失', () => { const cl = {}, a = new Dev(seed()).sync(cl), b = new Dev().sync(cl);
  a.s = c.updateSet(a.s, a.s.exercises[0].id, 0, { w: 77 }); b.s = c.addExercise(b.s, '腿推機', {}, T + 9); b.sync(cl); a.sync(cl); b.sync(cl);
  assert.equal(a.s.exercises.length, 2); assert.equal(b.s.exercises[0].sets[0].w, 77); });
test('兩台同時各有進行中訓練，另一台做完的組會留成紀錄', () => { const cl = {}, a = new Dev(seed()).sync(cl), b = new Dev().sync(cl), id = a.s.exercises[0].id;
  a.s = c.startRest(c.startSet(a.s, id, T + 1e8), T + 1e8 + 3e4); b.s = c.startRest(c.startSet(b.s, id, T + 1e8 + 5), T + 1e8 + 3e4); a.sync(cl); b.sync(cl); a.sync(cl);
  assert.equal(b.s.sessions.length, 2); assert.equal(a.s.sessions.length, 2); assert.equal(a.s.active.id, b.s.active.id); });
test('各組互相獨立、忘記按結束會改用估計', () => { const g = { w: 5, r: 10 }; let s = c.addExercise(c.emptyState(), 'x', { sets: [g, g] }, T); const id = s.exercises[0].id;
  s = c.updateSet(s, id, 1, { w: 9 }); assert.equal(s.exercises[0].sets[0].w, 5);
  s = c.finish(c.startSet(s, id, T), T + 5e7).state; assert.equal(c.sessionStats(s.sessions[0]).seconds, 40); });
test('結束後可接回、刪除單組會重算', () => { let s = seed(); const x = s.sessions[0].id; s = c.resume(s, x); assert.equal(s.sessions.length, 0); assert.equal(c.phase(s).kind, 'rest'); s = c.finish(s, T + 1e5).state; assert.equal(s.sessions[0].id, x);
  s = c.editEntry(s, x, T, { seconds: 20 }); assert.equal(s.sessions[0].endedAt, T + 20000); assert.equal(c.removeEntry(s, x, T).sessions.length, 0); });

const dup = s => s.active && s.sessions.some(x => x.id === s.active.id);
const work = (s, at) => c.startRest(c.startSet(s, s.exercises[0].id, at), at + 3e4);
test('一台離線續練、另一台按結束：併成一場，不重複', () => { const cl = {}, a = new Dev(seed()); a.s = work(a.s, T + 1e8); a.sync(cl); const b = new Dev().sync(cl);
  a.s = work(a.s, T + 1e8 + 1e5); b.s = c.finish(b.s, T + 1e8 + 9e4).state; b.sync(cl); a.sync(cl); b.sync(cl); a.sync(cl);
  assert.ok(!dup(a.s)); assert.equal(a.s.active.log.length, 2); assert.deepEqual(a.s, b.s); });
test('一台結束時，另一台沒動過就跟著結束', () => { const cl = {}, a = new Dev(seed()); a.s = work(a.s, T + 1e8); a.sync(cl); const b = new Dev().sync(cl);
  b.s = c.finish(b.s, T + 2e8).state; const r = reconcile(b.s, b.b, cl); a.sync({ ...cl, ...Object.fromEntries(Object.entries(r.push).filter(([k]) => k !== 'meta')) });
  b.sync(cl); a.sync(cl); assert.equal(a.s.active, null); assert.deepEqual(a.s, b.s); });
test('離線接回訓練、另一台改了重量：改動保留且不重複', () => { const cl = {}, a = new Dev(seed()).sync(cl), b = new Dev().sync(cl), id = a.s.sessions[0].id;
  a.s = c.resume(a.s, id); b.s = c.editEntry(b.s, id, T, { w: 62.5 }); b.sync(cl); a.sync(cl); b.sync(cl);
  assert.ok(!dup(a.s)); assert.equal(a.s.active.log[0].w, 62.5); a.s = c.finish(a.s, T + 1e6).state; a.sync(cl); b.sync(cl); assert.equal(a.s.sessions.length, 1); assert.deepEqual(a.s, b.s); });
test('兩台離線各加同一項目並各練一次：項目合併、紀錄歸同一項', () => { const cl = {}, a = new Dev(seed()).sync(cl), b = new Dev().sync(cl);
  const go = (d, at) => { d.s = c.addExercise(d.s, '槓鈴臥推', {}, at); const id = d.s.exercises[1].id; d.s = c.finish(c.startSet(d.s, id, at), at + 4e4).state; };
  go(a, T + 1e8); go(b, T + 2e8); a.sync(cl); b.sync(cl); a.sync(cl);
  assert.equal(a.s.exercises.length, 2); assert.equal(c.series(a.s, a.s.exercises[1].id).points.length, 2); assert.deepEqual(a.s, b.s); });
test('刪除一組後續練再復原：兩者都在；動作時間不會推動休息', () => { let s = work(work(seed(), T + 1e8), T + 1e8 + 1e5); const was = s.active, t = was.log[0].startAt;
  s = work(c.removeEntry(s, was.id, t), T + 1e8 + 2e5); s = c.putEntry(s, was, t); assert.equal(s.active.log.length, 3);
  const e = s.active.log[0].restEnd; s = c.editEntry(c.editEntry(s, was.id, t, { seconds: 500 }), was.id, t, { seconds: 40 }); assert.equal(s.active.log[0].restEnd, e); assert.equal(s.active.log[0].endAt, t + 4e4);
  s = c.finish(c.removeEntry(s, was.id, t), T + 3e8).state; s = c.putEntry(s, was, t); assert.equal(s.active, null); assert.equal(s.sessions.at(-1).log.length, 3); });

test('項目做完後換器材不計時，也不算進休息與訓練時間', () => { let s = c.addExercise(c.emptyState(), 'A', { sets: [{ w: 10, r: 10 }, { w: 10, r: 10 }] }, T); s = c.addExercise(s, 'B', { sets: [{ w: 5, r: 10 }] }, T);
  const [a, b] = s.exercises.map(e => e.id), set = (at, id) => { s = c.startRest(c.startSet(s, id, at), at + 3e4); };
  set(T, a); assert.equal(c.phase(s).kind, 'rest'); set(T + 1e5, a); assert.equal(c.phase(s).kind, 'move');
  assert.equal(c.phase(c.addSet(s, a)).kind, 'rest'); assert.equal(c.phase(c.undoRest(s)).kind, 'work');
  set(T + 9e5, b); s = c.finish(s, T + 1e6).state; const x = s.sessions[0];
  assert.deepEqual(x.log.map(l => l.restEnd), [T + 1e5, null, null]); assert.equal(c.itemStats(x, a).seconds, 130);
  const old = structuredClone(s); old.sessions[0].log[1].restEnd = T + 9e5; assert.equal(c.parseBackup(JSON.stringify(old)).sessions[0].log[1].restEnd, null); });

test('移除項目或刪掉已完成的組都維持不計時；晚按還沒做完不算走路時間', () => { let s = c.addExercise(c.emptyState(), 'A', { sets: [{ w: 10, r: 10 }, { w: 10, r: 10 }] }, T); const id = s.exercises[0].id;
  s = c.startRest(c.startSet(s, id, T), T + 3e4); assert.equal(c.phase(c.hideExercise(s, id)).kind, 'move');
  s = c.startRest(c.startSet(s, id, T + 1e5), T + 1.3e5); const cut = c.removeEntry(s, s.active.id, T); assert.equal(c.phase(cut).kind, 'move'); assert.equal(c.nextTarget(cut).exId, id);
  assert.equal(c.phase(c.addSet(s, id)).kind, 'rest');
  const late = c.startRest(c.undoRest(s, T + 4e5), T + 4.05e5).active.log.at(-1); assert.equal(late.endAt - late.startAt, 35000);
  const soon = c.startRest(c.undoRest(s, T + 1.35e5), T + 1.4e5).active.log.at(-1); assert.equal(soon.endAt - soon.startAt, 40000); });

test('換項目途中刪最後一組仍不計時，復原後各組休息不變；回頭補做的空檔不算休息', () => { let s = c.addExercise(c.emptyState(), 'A', {}, T); const id = s.exercises[0].id;
  for (const at of [T, T + 1e5, T + 2e5]) s = c.startRest(c.startSet(s, id, at), at + 4e4);
  s = c.startRest(c.undoRest(s, T + 5e5), T + 5.05e5); const was = s.active, t = was.log[2].startAt;
  for (const x of was.log) { const cut = c.removeEntry(s, was.id, x.startAt); assert.equal(c.phase(cut).kind, 'move'); assert.deepEqual(c.putEntry(cut, was, x.startAt), s); }
  const fewer = c.removeSet(c.removeEntry(s, was.id, t), id, 2); assert.equal(c.phase(c.removeEntry(fewer, was.id, T)).kind, 'move');
  const again = c.startRest(c.startSet(c.removeEntry(s, was.id, t), id, T + 9e5), T + 9.3e5); assert.equal(again.active.log[1].restEnd, null);
  const done = c.finish(again, T + 1e6).state; assert.equal(done.sessions[0].log[1].restEnd, null); assert.equal(done.sessions[0].log[0].restEnd, T + 1e5);
  assert.deepEqual(c.parseBackup(JSON.stringify(done)), done); });

test('暫停：動作與休息都扣掉暫停時間，換階段與結束時會收好', () => { let s = c.addExercise(c.emptyState(), 'A', {}, T); const id = s.exercises[0].id, S = 1000;
  s = c.startSet(s, id, T); s = c.pause(s, T + 10 * S); assert.equal(c.pause(s, T + 20 * S), s);
  s = c.unpauseNow(s, T + 310 * S); s = c.startRest(s, T + 330 * S); assert.equal(c.workMs(s.active.log[0]), 30 * S);
  s = c.pause(s, T + 350 * S); assert.equal(c.restClock(s, T + 9999 * S).elapsed, 20); s = c.startSet(s, id, T + 650 * S);
  assert.equal(c.restMs(s.active.log[0]), 20 * S); assert.equal(s.active.pausedAt, undefined);
  s = c.editEntry(s, s.active.id, T, { seconds: 25 }); assert.equal(c.workMs(s.active.log[0]), 25 * S);
  assert.equal(c.cancelSet(c.pause(s, T + 660 * S)).active.pausedAt, undefined);
  s = c.pause(s, T + 690 * S); const day = c.finish(s, T + 9e7).state.sessions[0]; assert.equal(day.endedAt, T + 690 * S); assert.equal(day.pausedAt, undefined);
  assert.equal(c.workMs(day.log[1]), 40 * S); assert.equal(c.itemStats(day, id).seconds, 25 + 25 + 40);
  assert.deepEqual(c.parseBackup(JSON.stringify(s)), s); });
test('暫停很久再繼續，不會被當成忘記結束', () => { let s = seed(); const id = s.exercises[0].id; s = c.unpauseNow(c.pause(c.startSet(s, id, T + 1e9), T + 1e9 + 2e4), T + 1e9 + 2e6);
  s = c.startRest(s, T + 1e9 + 2e6 + 1e4); assert.equal(s.active.log[0].est, undefined); assert.equal(c.workMs(s.active.log[0]), 3e4); });

test('休息暫停過再改長動作時間，休息不會變負；暫停中取消、刪除或結束後復原，暫停都還在', () => { const S = 1000; let s = c.addExercise(c.emptyState(), 'A', {}, T); const id = s.exercises[0].id;
  s = c.startRest(c.startSet(s, id, T), T + 30 * S); s = c.unpauseNow(c.pause(s, T + 40 * S), T + 340 * S); s = c.startSet(s, id, T + 370 * S);
  const long = c.editEntry(s, s.active.id, T, { seconds: 500 }).active.log[0]; assert.equal(c.restMs(long), 0); assert.equal(c.workMs(long), 70 * S);
  s = c.pause(s, T + 390 * S); const t = T + 370 * S; const back = c.putEntry(c.cancelSet(s), s.active, t); assert.equal(back.active.pausedAt, T + 390 * S);
  s = c.pause(c.startRest(c.unpauseNow(s, T + 700 * S), T + 710 * S), T + 720 * S); assert.equal(c.putEntry(c.removeEntry(s, s.active.id, t), s.active, t).active.pausedAt, T + 720 * S);
  const f = c.finish(s, T + 1020 * S); assert.equal(c.restClock(c.resume(f.state, f.session.id), T + 1025 * S).elapsed, 15); });
test('做完項目後隔很久才加一組，空檔不算休息', () => { let s = c.addExercise(c.emptyState(), 'A', { sets: [{ w: 1, r: 1 }] }, T); const id = s.exercises[0].id; s = c.startRest(c.startSet(s, id, T), T + 1e4);
  assert.equal(c.phase(c.addSet(s, id, T + 2e4)).kind, 'rest'); assert.equal(c.phase(c.addSet(s, id, T + 4e5)).kind, 'move'); });
