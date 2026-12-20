import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';
import { logTool } from '../src/toolcost.js';

async function setup() {
  const t = await makeEnv(), u = await t.user(), admin = await t.user({ role: 'admin' });
  const detail = async (cookie = admin.cookie) => t.json('/api/admin/users/' + u.id, { cookie });
  return { ...t, u, admin, detail, db: t.DB.raw };
}

test('user drawer compares approved cash, wallet debits and actual costs across both periods', async () => {
  const { DB, db, env, u, admin, detail } = await setup(), now = Date.now(), old = now - 31 * 864e5;
  const plan = addPlan(DB);
  db.prepare('UPDATE plans SET min_margin=60 WHERE id=?').run(plan.id);
  db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, now + 864e5, u.id);
  const pay = db.prepare('INSERT INTO payments(user_id,plan_id,kind,amount,status,slip_key,created_at,approved_at) VALUES (?,1,?,?,?,?,?,?)');
  pay.run(u.id, 'plan', 70, 'approved', 'a', old, now);
  pay.run(u.id, 'topup', 20, 'approved', 'b', now, null);
  pay.run(u.id, 'pack', 10, 'approved', 'c', now, now);
  pay.run(u.id, 'plan', 100, 'approved', 'd', old, old);
  pay.run(u.id, 'plan', 20, 'approved', 'wallet', now, now);
  pay.run(u.id, 'plan', 500, 'pending', 'e', now, null);
  pay.run(admin.id, 'plan', 500, 'approved', 'f', now, now);
  const tx = db.prepare('INSERT INTO wallet_tx(user_id,kind,amount,balance_after,created_at) VALUES (?,?,?,0,?)');
  tx.run(u.id, 'reset', -4, old); tx.run(u.id, 'reset', -5, now); tx.run(u.id, 'reset', 2, now);
  tx.run(u.id, 'api', -3, now); tx.run(admin.id, 'reset', -20, now);
  const use = db.prepare('INSERT INTO usage(user_id,model_id,tokens_in,tokens_out,tokens_cache,src,cost,units,flag,created_at) VALUES (?,1,0,0,0,?,?,?,?,?)');
  use.run(u.id, 'api', 30, 9, null, now); use.run(u.id, 'chat', 5, 1, null, now);
  use.run(u.id, 'system', 4, 0, null, now); use.run(u.id, 'chat', 6, 0, 'part,refund', now);
  use.run(u.id, 'reset', 0, -5, null, now); use.run(u.id, 'chat', 8, 10, null, old);
  use.run(admin.id, 'api', 99, 1, null, now);
  await logTool(env, u.id, 'container', { cost: 2 });
  db.prepare('UPDATE tool_usage SET created_at=?').run(old);
  await logTool(env, u.id, 'search', { cost: 5 }); await logTool(env, admin.id, 'extract', { cost: 50 });
  const { status, data } = await detail();
  assert.equal(status, 200);
  const { recent: r, all: a, min_margin } = data.profit;
  assert.equal(min_margin, 60);
  assert.deepEqual(r.payments, { plan: 70, topup: 20, pack: 10 });
  assert.deepEqual(r.wallet, { reset: 5, api: 3 });
  assert.deepEqual([r.resets, a.resets, a.wallet.reset], [1, 2, 9]);
  assert.deepEqual([r.sources.api, r.sources.chat, r.sources.system, r.refunded], [30, 11, 4, 6]);
  assert.deepEqual([r.unit_cost, a.unit_cost], [3.5, 2.15]);
  assert.deepEqual([r.tools.search.cost, r.tools.total, a.tools.total], [5, 5, 7]);
  assert.deepEqual([r.paid, r.model, r.gross, r.margin, r.low], [100, 45, 50, 50, true]);
  assert.deepEqual([a.paid, a.model, a.gross, a.margin, a.low], [200, 53, 140, 70, false]);
});

test('user profit stays admin-only and handles no payments or positive units', async () => {
  const { u, detail, env } = await setup();
  assert.equal((await detail(u.cookie)).status, 403);
  const empty = (await detail()).data.profit.recent;
  assert.deepEqual([empty.margin, empty.unit_cost, empty.gross, empty.low], [null, null, 0, false]);
  await logTool(env, u.id, 'extract', { cost: 1 });
  const loss = (await detail()).data.profit.all;
  assert.deepEqual([loss.gross, loss.margin, loss.low], [-1, null, true]);
});

test('drawer renders two periods, highlights only the loss and escapes unknown kinds', async () => {
  const { env, u, detail, db } = await setup();
  await logTool(env, u.id, 'search', { cost: 2 });
  db.prepare("INSERT INTO payments(user_id,plan_id,kind,amount,status,slip_key,created_at) VALUES (?,1,'<other>',10,'approved','old',?)").run(u.id, Date.now() - 40 * 864e5);
  const { profit } = (await detail()).data;
  const js = readFileSync(new URL('../public/admin.js', import.meta.url), 'utf8');
  const render = js.slice(js.indexOf('function userProfitTable('), js.indexOf('async function userDrawer('));
  const html = runInNewContext(render + '\nuserProfitTable(profit)', { profit, esc: s => s.replaceAll('<', '&lt;'), baht: String, num: String });
  assert.match(html, /กำไรจากลูกค้าคนนี้[\s\S]*30 วัน[\s\S]*ทั้งหมด/);
  assert.match(html, /class="bad">฿-2<\/td><td class="">฿8/);
  assert.match(html, /class="bad">—<\/td><td class="">80.0%/);
  assert.match(html, /&lt;other/);
  assert.doesNotMatch(html, /<other>|NaN|Infinity/);
});
