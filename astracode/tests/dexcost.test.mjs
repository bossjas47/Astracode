import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';
import { budgetWatch, dexCosts, pruneAlerts } from '../src/dexcost.js';

const day = 864e5, midnight = Date.parse('2026-02-02T00:00:00+07:00');
async function setup() {
  const t = await makeEnv(), db = t.DB.raw, u = await t.user(), other = await t.user(), free = await t.user();
  const plan = addPlan(t.DB, { name: 'Plus', price: 100 });
  db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id IN (?,?)').run(plan.id, Date.now() + day, u.id, other.id);
  db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES('opendex','all')").run();
  const get = (user, n = 7) => t.json('/api/dex/costs?days=' + n, { cookie: user.cookie });
  await t.json('/api/dex', { cookie: u.cookie });
  const dex = (user, name) => db.prepare("INSERT INTO dexes(user_id,name,goal,kind,budget,created_at) VALUES(?,?,'Test','apps',10,1) RETURNING *").get(user.id, name);
  const add = (d, cost, at, kind = 'task', uid = d.user_id) => db.prepare("INSERT INTO dex_items(dex_id,user_id,title,kind,cost,created_at,status) VALUES(?,?,'Run',?,?,?,'done')").run(d.id, uid, kind, cost, at);
  return { t, env: t.env, db, u, other, free, get, add, a: dex(u, 'Lead'), b: dex(u, 'Writer'), c: dex(other, 'Private') };
}

test('Bangkok days include logs, count paid tasks and project from seven full days across months', async () => {
  const { env, u, add, a, b } = await setup();
  add(a, 7, midnight - 7 * day);
  add(a, 50, midnight - 7 * day - 1);
  add(b, 7, midnight - 1);
  add(a, 2.123, midnight);
  add(a, 3, midnight, 'log');
  add(b, 1, midnight);
  const r = await dexCosts(env, u.id, 7, midnight + 1);
  assert.equal(r.days.length, 7);
  assert.deepEqual(r.days[0], { day: '2026-01-27', total: 0, by: {} });
  assert.deepEqual(r.days[5], { day: '2026-02-01', total: 7, by: { [b.id]: 7 } });
  assert.deepEqual(r.days[6], { day: '2026-02-02', total: 6.12, by: { [a.id]: 5.12, [b.id]: 1 } });
  assert.deepEqual(r.dexes.map(d => [d.spent_today, d.period_total, d.runs]), [[5.12, 5.12, 1], [1, 8, 2]]);
  assert.deepEqual(r.top.map(t => t.cost), [7, 2.12, 1]);
  assert.deepEqual(r.month, { to_date: 13.12, projected: 65.12, days_left: 26 });
  assert.deepEqual((await dexCosts(env, u.id, 90, midnight)).month, r.month);
});

test('costs route checks access and isolates owners in totals, rankings and roster', async () => {
  const { t, u, other, free, get, add, a, b, c } = await setup();
  const now = Date.now();
  for (let i = 1; i <= 11; i++) add(a, i, now);
  add(c, 500, now); add(a, 600, now, 'task', other.id);
  const { status, data } = await get(u, 30);
  assert.equal(status, 200);
  assert.equal(data.days.length, 30);
  assert.equal(data.days.at(-1).total, 66);
  assert.deepEqual(data.dexes.map(d => d.id), [a.id, b.id]);
  assert.deepEqual(data.top.map(t => t.cost), [11,10,9,8,7,6,5,4,3,2]);
  assert.equal((await get(other)).data.month.to_date, 500);
  assert.equal((await get(free)).status, 403);
  const save = user => t.json('/api/dex/' + a.id, { cookie: user.cookie, method: 'PUT', body: { budget: 15.5 } });
  assert.equal((await save(other)).status, 404);
  assert.equal((await save(u)).status, 200);
  assert.equal((await get(u)).data.dexes[0].budget, 15.5);
});

test('budget pushes are atomic per threshold, owner and Bangkok date, then expire', async tt => {
  const { env, db, add, a, c } = await setup();
  tt.mock.timers.enable({ apis: ['Date'], now: midnight - 1 });
  const pushes = [], watch = () => budgetWatch(env, a, (_, uid, msg) => pushes.push([uid, msg.body, msg.url]));
  add(c, 12, Date.now()); add(a, 9, Date.now(), 'task', c.user_id);
  add(a, 7, Date.now()); await watch();
  assert.equal(pushes.length, 0);
  add(a, 1, Date.now(), 'log'); await Promise.all([watch(), watch()]);
  assert.equal(pushes.length, 1);
  add(a, 2, Date.now()); await watch(); await watch();
  const both = ["Lead used 80% of today's ฿10 budget", "Lead reached today's budget; new work waits until midnight"].map(body => [a.user_id, body, '/dex?view=spending']);
  assert.deepEqual(pushes, both);
  tt.mock.timers.tick(1);
  add(a, 10, Date.now()); await watch(); await watch();
  assert.deepEqual(pushes, [...both, ...both]);
  await pruneAlerts(env, midnight + 14 * day);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM dex_budget_alerts').get().n, 2);
});
