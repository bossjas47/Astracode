import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan } from './helpers.mjs';
import { simulate } from '../src/runway.js';

const DAY = 864e5;

test('runway simulate: spending stops when the cycle limit runs out and starts again in the next cycle', () => {
  const now = Date.now();
  // limit 100 units/cycle, 90 used, cycle ends in 5 days, plan ends in 20 days · uses ฿10/day at 1 unit = ฿1
  const x = { plan_expires: now + 20 * DAY, limit_week: 100, once: 0, week_start: now - 25 * DAY, r0: 0, uw: 90, cost7: 70, units7: 70, first7: now - 7 * DAY };
  const s = simulate(x, now, null);
  assert.equal(Math.round(s.daily[0]), 10); assert.equal(Math.round(s.daily[1]), 0, 'limit of this cycle is gone after one day');
  assert.equal(Math.round(s.daily[5]), 10, 'new cycle starts on day 5');
  assert.equal(s.daily[20], 0, 'nothing after the plan ends');
  assert.equal(Math.round(s.worst), 10 + 100, 'worst = what is left now + one full new cycle before expiry');
  // promo: limit x1.2 while it lasts, on paid plans that are not one-off trials
  const b = simulate({ ...x, uw: 0 }, now, { until: now + 60 * DAY, xweek: 1.2 });
  assert.equal(Math.round(b.worst), 120 + 120);
  assert.equal(Math.round(simulate({ ...x, uw: 0, once: 1 }, now, { until: now + 60 * DAY, xweek: 1.2 }).worst), 200);
});

test('runway: admin and "no report" accounts are left out; wallet uses the real cost ratio; buckets and plan limits add up', async () => {
  const t = await makeEnv(), now = Date.now();
  const m = addModel(t.DB, { name: 'M', base_url: 'http://x' }), plan = addPlan(t.DB, { name: 'Plus', price: 349, limit_week: 100, models: [m.id] });
  const adm = await t.user({ role: 'admin' });
  const mk = async (o) => { const u = await t.user({ balance: o.balance || 0 }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, week_start=?, no_report=? WHERE id=?').run(plan.id, now + o.days * DAY, now - 10 * DAY, o.nr ? 1 : 0, u.id); return u; };
  const a = await mk({ days: 3 }), b = await mk({ days: 25, balance: 100 }), hidden = await mk({ days: 10, nr: 1, balance: 500 });
  const use = (uid, cost, units, charge = 0, at = now - DAY) => t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,charge,created_at) VALUES (?,?,0,0,0,?,?,?,?)').run(uid, m.id, units, cost, charge, at);
  use(a.id, 85, 85); use(b.id, 14, 14); use(hidden.id, 500, 500); use(adm.id, 999, 999);
  use(b.id, 10, 0, 40); // wallet: cost 10 for 40 charged → 25%
  use(b.id, 7, 0, 0); // pack/credit usage outside the limit and the wallet
  const r = (await t.json('/api/admin/runway', { cookie: adm.cookie })).data;
  assert.equal(r.parts.plans.n, 2, 'hidden and admin accounts are not counted');
  assert.equal(r.parts.wallet.balance, 100); assert.equal(r.parts.wallet.likely, 25);
  assert.equal(r.parts.non_limit.day, 1);
  const p = r.plans.find(x => x.plan === 'Plus');
  assert.equal(p.n, 2); assert.equal(p.full, 0); assert.equal(p.hi, 1, 'one customer used ≥80% of the limit');
  assert.deepEqual(r.buckets.map(x => x.n), [1, 0, 0, 1]);
  assert.ok(r.total.worst >= r.total.likely, 'worst case is never below the likely case');
  assert.ok(r.curve[0] > r.curve[10], 'cost per day drops when a plan ends');
  assert.equal((await t.json('/api/admin/runway', { cookie: a.cookie })).status, 403);
});
