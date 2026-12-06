import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan } from './helpers.mjs';
import { proposals } from '../src/modelpnl.js';

const DAY = 864e5;

test('profit per model: wallet charge, plan fee shared by limit units, token pack sales shared by pack cost; admins left out', async () => {
  const t = await makeEnv(), now = Date.now();
  const a = addModel(t.DB, { name: 'A', base_url: 'http://x', cost_in: 10, cost_out: 10 }), b = addModel(t.DB, { name: 'B', base_url: 'http://x', cost_in: 10, cost_out: 10 }), c = addModel(t.DB, { name: 'C', base_url: 'http://x' });
  t.DB.raw.prepare('UPDATE models SET multiplier=2 WHERE id=?').run(a.id);
  const plan = addPlan(t.DB, { name: 'P', price: 300, limit_week: 1000, models: [a.id, b.id] });
  const adm = await t.user({ role: 'admin' }), u = await t.user(), w = await t.user();
  // plan paid 10 days ago for 30 days → ฿100 used in the last 30 days
  t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,status,kind,slip_key,created_at,approved_at) VALUES (?,?,300,'approved','plan','x',?,?)").run(u.id, plan.id, now - 10 * DAY, now - 10 * DAY);
  t.DB.raw.exec("CREATE TABLE IF NOT EXISTS token_packs (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, models TEXT NOT NULL, ref_model INTEGER NOT NULL, tokens REAL NOT NULL, price REAL NOT NULL, days INTEGER NOT NULL DEFAULT 30, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0, note TEXT, compare INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)");
  t.DB.raw.prepare("INSERT INTO token_packs (name,models,ref_model,tokens,price,created_at) VALUES ('S',?,?,1,109,?)").run(String(c.id), c.id, now);
  t.DB.raw.prepare("INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,-109,0,'tokenpack','แพ็ก S',?)").run(w.id, now - DAY);
  const use = (uid, m, cost, units, charge = null, flag = null, src = 'chat') => t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,charge,flag,src,created_at) VALUES (?,?,0,0,0,?,?,?,?,?,?)').run(uid, m.id, units, cost, charge, flag, src, now - DAY);
  use(u.id, a, 60, 120); use(u.id, b, 20, 40); // plan units 120 : 40 → ฿75 : ฿25
  use(w.id, b, 10, 0, 30); // wallet
  use(w.id, c, 50, 0); // pack credit → all of the pack sale
  use(u.id, a, 5, 0, null, 'part+refund', 'api'); // refunded failure: cost, no revenue
  use(adm.id, a, 999, 999);
  const { data, status } = await t.json('/api/admin/model-pnl?days=30', { cookie: adm.cookie });
  assert.equal(status, 200);
  const A = data.models.find(m => m.name === 'A'), B = data.models.find(m => m.name === 'B'), C = data.models.find(m => m.name === 'C');
  assert.equal(data.plan_rev, 100);
  assert.equal(A.cost, 65, 'admin usage is left out'); assert.equal(A.parts.plan, 75); assert.equal(A.costs.refund, 5);
  assert.equal(B.parts.plan, 25); assert.equal(B.parts.wallet, 30); assert.equal(B.rev, 55); assert.equal(B.profit, 25);
  assert.equal(C.parts.tpack, 109); assert.equal(C.costs.pack, 50);
  assert.equal((await t.json('/api/admin/model-pnl', { cookie: u.cookie })).status, 403);
});

test('profit per model: proposals only list changes for losing models and never apply them', () => {
  const base = { mult: 2, price: { in: 10, out: 40 }, parts: { wallet: 0, plan: 0, tpack: 0, apack: 0 }, costs: { plan: 0, wallet: 0, pack: 0, free: 0, refund: 0, system: 0 } };
  const P = proposals([
    { ...base, id: 1, name: 'PlanHeavy', cost: 100, ratio: 0.5, parts: { ...base.parts, plan: 50 }, costs: { ...base.costs, plan: 100 } },
    { ...base, id: 2, name: 'WalletHeavy', cost: 100, ratio: 0.9, parts: { ...base.parts, wallet: 90 }, costs: { ...base.costs, wallet: 100 } },
    { ...base, id: 3, name: 'Fine', cost: 100, ratio: 1.6, parts: { ...base.parts, plan: 160 }, costs: { ...base.costs, plan: 100 } },
    { ...base, id: 4, name: 'Tiny', cost: 5, ratio: 0.1, costs: { ...base.costs, plan: 5 } },
  ]);
  assert.deepEqual(P.map(p => p.name), ['PlanHeavy', 'WalletHeavy']);
  assert.equal(P[0].kind, 'multiplier'); assert.equal(P[0].next, 5.2, '×2 at 50% → ×5.2 for 130%');
  assert.equal(P[1].kind, 'price'); assert.equal(P[1].next.in, 14.4);
});
