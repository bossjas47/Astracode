import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';
import { computeNext, runDueSchedules, pruneSchedules } from '../src/dexsched.js';

const day = 864e5, base = '/api/dex/schedules';
const spec = { title: 'News', prompt: 'Summarise news', days: 'daily', hour: 9, minute: 15 };
test('Bangkok quarter hours, exact boundary, weekends and weekly rollover', () => {
  const at = (days, date, hour = 9, minute = 15) => new Date(computeNext({ days, hour, minute }, Date.parse(date))).toISOString();
  assert.equal(at('daily', '2026-03-08T16:59Z', 0, 0), '2026-03-08T17:00:00.000Z');
  assert.equal(at('weekdays', '2026-03-06T02:15Z'), '2026-03-09T02:15:00.000Z');
  assert.equal(at('sun,wed', '2026-03-07T18:30Z'), '2026-03-08T02:15:00.000Z');
  assert.equal(at('mon,wed', '2026-03-09T02:16Z'), '2026-03-11T02:15:00.000Z');
  assert.equal(at('thu', '2026-12-31T02:15Z'), '2027-01-07T02:15:00.000Z');
});

async function setup() {
  const calls = [], t = await makeEnv({ CHATRUN: { idFromName: x => x, get: key => ({ fetch: async () => calls.push(key) }) } });
  const db = t.DB.raw, plan = addPlan(t.DB, { name: 'Plus', price: 100 });
  db.exec("INSERT OR REPLACE INTO settings(key,value) VALUES('opendex','all')");
  async function user() {
    const u = await t.user();
    db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * day, u.id);
    return u;
  }
  const u = await user(), api = (path = '', body, who = u, method = body ? 'POST' : 'GET') => t.json(base + path, { method, cookie: who.cookie, body });
  assert.equal((await api()).status, 200);
  const dex_id = db.prepare("INSERT INTO dexes(user_id,name,goal,kind,created_at) VALUES(?,'Researcher','Research','apps',1) RETURNING id").get(u.id).id;
  const create = (data = {}, who) => api('', { ...spec, dex_id, ...data }, who);
  const res = await create();
  assert.equal(res.status, 200);
  const id = res.data.id, s = () => db.prepare('SELECT * FROM dex_schedules WHERE id=?').get(id);
  return { api, user, u, db, create, dex_id, s, path: '/' + id, calls, env: t.env, tick: (now = s().next_run) => runDueSchedules(t.env, now) };
}

test('competing ticks queue one owned task with a note, history and a 20 hour guard', async () => {
  const { api, u, db, dex_id, tick, s, calls } = await setup(), at = s().next_run;
  await Promise.all([tick(at), tick(at)]);
  assert.deepEqual(calls, ['dex:' + u.id]);
  const task = db.prepare("SELECT * FROM dex_items WHERE kind='task'").get();
  assert.deepEqual([task.user_id, task.thread, task.dex_id, task.title, task.text], [u.id, dex_id, dex_id, spec.title, spec.prompt]);
  assert.equal(db.prepare("SELECT body FROM dex_msgs WHERE kind='note' AND dex_id=? AND user_id=?").get(dex_id, u.id).body, 'Scheduled: News');
  assert.deepEqual([s().runs, s().last_run, s().next_run], [1, at, at + day]);
  db.prepare('UPDATE dex_schedules SET next_run=?').run(at);
  await tick(at + 20 * 3600e3 - 1);
  assert.equal(s().runs, 1);
  db.exec("UPDATE dex_items SET status='working'");
  const [row] = (await api('?dex=' + dex_id)).data.schedules;
  assert.deepEqual(row.history.map(r => [r.task_id, r.task_status]), [[task.id, 'working']]);
  await tick(at + 20 * 3600e3);
  assert.equal(s().runs, 2);
});

test('budget and inactive Dex skip without queuing, advance once, prune after 60 days', async () => {
  const { db, tick, s, calls, env } = await setup(), at = s().next_run;
  db.exec('UPDATE dexes SET budget=0');
  await tick(at); await tick(at + 300000);
  const r = db.prepare('SELECT * FROM dex_sched_runs').get();
  assert.equal(r.status, 'skipped'); assert.match(r.note, /budget/);
  assert.equal(s().next_run, at + day);
  assert.equal(db.prepare("SELECT n FROM rate WHERE key LIKE 'dexpush:%'").get().n, 1);
  db.exec('UPDATE dexes SET active=0,budget=40');
  await tick();
  assert.equal(calls.length, 0);
  await pruneSchedules(env, at + 60 * day + 1);
  assert.deepEqual(db.prepare('SELECT at FROM dex_sched_runs').all().map(x => x.at), [at + day]);
});

test('finished tasks count once, success resets the streak, third failure pauses before firing', async () => {
  const { db, tick, s, api, path, calls } = await setup();
  for (const [status, expected] of [['failed',1], ['done',0], ['failed',1], ['failed',2], ['failed',3]]) {
    await tick();
    db.prepare("UPDATE dex_items SET status=? WHERE status='queued'").run(status);
    await tick(s().last_run + 300000); await tick(s().last_run + 600000);
    assert.equal(s().fails, expected);
  }
  await tick();
  assert.equal(calls.length, 5);
  assert.equal(s().active, 0); assert.equal(s().paused_reason, 'failed 3 times');
  assert.equal(db.prepare("SELECT n FROM rate WHERE key LIKE 'dexpush:%'").get().n, 1);
  await api(path, { active: true });
  assert.deepEqual([s().active, s().fails, s().paused_reason], [1, 0, null]);
});

test('expired plan pauses and blocks manual execution', async () => {
  const { api, tick, s, db, calls, path } = await setup();
  db.exec('UPDATE users SET plan_expires=1,plan_id=NULL');
  await tick();
  assert.deepEqual([s().active, s().paused_reason], [0, 'plan']);
  assert.equal((await api(path, { run_now: true })).status, 403);
  assert.equal(calls.length, 0);
});

test('only the owner can create, list, edit, run or remove schedules', async () => {
  const { api, create, user, path, s, dex_id } = await setup(), other = await user();
  assert.equal((await create({}, other)).status, 404);
  assert.deepEqual((await api('?dex=' + dex_id, null, other)).data.schedules, []);
  assert.deepEqual((await api('?dex=' + (dex_id + 1))).data.schedules, []);
  for (const b of [{ active: false }, { title: 'Changed' }, { run_now: true }]) assert.equal((await api(path, b, other)).status, 404);
  assert.equal((await api(path, null, other, 'DELETE')).status, 404);
  await api(path, { days: 'sat,sun', minute: 45, active: false });
  assert.deepEqual([s().days, s().minute, s().active], ['sat,sun',45,0]);
  assert.equal((await api(path, null, undefined, 'DELETE')).status, 200);
  assert.equal(s(), undefined);
});

test('prompt, time, days and account limits', async () => {
  const { create, api, path } = await setup();
  for (const data of [{ prompt: 'x'.repeat(2001) }, { minute: 1 }, { hour: 24 }, { days: 'mon,bad' }]) assert.equal((await create(data)).status, 400);
  assert.equal((await api(path, { prompt: 'x'.repeat(2000) })).status, 200);
  for (let i = 1; i < 10; i++) assert.equal((await create()).status, 200);
  assert.equal((await create()).status, 409);
});

test('manual runs have a separate hourly limit, leave the automatic slot intact and show ten latest runs', async () => {
  const { api, path, tick, s, calls } = await setup(), at = s().next_run;
  for (let i = 0; i < 10; i++) assert.equal((await api(path, { run_now: true })).status, 200);
  assert.equal((await api(path, { run_now: true })).status, 429);
  assert.equal(s().last_run, null); assert.equal(s().next_run, at);
  await tick();
  assert.equal(calls.length, 11);
  const history = (await api()).data.schedules[0].history;
  assert.equal(history.length, 10); assert.equal(history[0].at, at);
});

test('Upcoming shows only the five nearest active schedules owned by the viewer', async () => {
  const { api, db, create, user } = await setup();
  for (let i = 0; i < 6; i++) await create();
  db.exec('UPDATE dex_schedules SET next_run=100-id,active=(id<>6)');
  const rows = (await api('?upcoming=1')).data.schedules;
  assert.deepEqual(rows.map(r => r.next_run), [93,95,96,97,98]);
  assert.deepEqual((await api('?upcoming=1', null, await user())).data.schedules, []);
  db.exec('UPDATE dexes SET active=0');
  assert.deepEqual((await api('?upcoming=1')).data.schedules, []);
});

test('editing the time respects the guard, and deleting the Dex releases schedules and history', async () => {
  const { db, tick, api, path, s } = await setup(), now = Date.now();
  db.prepare('UPDATE dex_schedules SET next_run=?').run(now);
  await tick(now);
  const soon = new Date(now + 8 * 3600e3);
  await api(path, { hour: soon.getUTCHours(), minute: 0 });
  assert.ok(s().next_run >= now + 20 * 3600e3);
  db.exec('DELETE FROM dexes');
  assert.equal(s(), undefined);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM dex_sched_runs').get().n, 0);
});
