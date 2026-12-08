// ตรวจทั้ง repo (8 ธ.ค. 2569): เทสต์ของข้อที่แก้ฝั่งเซิร์ฟเวอร์ · รายการเต็มอยู่ใน HANDOFF.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, addModel } from './helpers.mjs';

const DAY = 864e5;
const pay = (t, u, o) => t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,approved_at,created_at,kind,period) VALUES (?,?,?,?,'approved',?,?,?,'month') RETURNING *").get(u.id, o.plan_id, o.amount, o.slip || 'slip/x', Date.now(), Date.now(), o.kind);
const userRow = (t, u) => t.DB.raw.prepare('SELECT * FROM users WHERE id=?').get(u.id);

test('refund: a pack payment never closes the plan whose id equals the pack id; a plan refund still closes the plan', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  const plan = addPlan(t.DB, { name: 'Plus', price: 349 }), admin = await t.user({ role: 'admin' }), u = await t.user({ balance: 0 }), exp = Date.now() + 20 * DAY;
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, exp, u.id);
  // แพ็กที่ id ตรงกับ id แพลนของลูกค้า (plan_id ของรายการแพ็ก = id แพ็ก)
  const p1 = pay(t, u, { plan_id: plan.id, amount: 199, kind: 'pack' });
  let r = await t.json(`/api/admin/payments/${p1.id}/refund`, { method: 'POST', cookie: admin.cookie, body: {} });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(userRow(t, u).plan_expires, exp, 'plan untouched by a pack refund');
  assert.equal(userRow(t, u).balance, -199, 'the top-up half of the pack payment is reversed');
  // แพ็ก + คืนเป็นเครดิต: เงินอยู่ใน Wallet ตามเดิม ไม่แตะแพลน
  const p2 = pay(t, u, { plan_id: plan.id, amount: 100, kind: 'pack', slip: 'slip/y' });
  r = await t.json(`/api/admin/payments/${p2.id}/refund`, { method: 'POST', cookie: admin.cookie, body: { wallet: true } });
  assert.equal(r.status, 200); assert.equal(userRow(t, u).balance, -199); assert.equal(userRow(t, u).plan_expires, exp);
  // แพลน: ปิดแพลนและคืนเข้า Wallet ตามเดิม
  const p3 = pay(t, u, { plan_id: plan.id, amount: 349, kind: 'plan', slip: 'slip/z' });
  r = await t.json(`/api/admin/payments/${p3.id}/refund`, { method: 'POST', cookie: admin.cookie, body: { wallet: true } });
  assert.equal(r.status, 200); assert.ok(userRow(t, u).plan_expires <= Date.now(), 'plan closed'); assert.equal(userRow(t, u).balance, 150);
});

test('admin settings: nobody is sent the Web Push private key; a viewer does not see alert targets or provider balances; support cannot approve more than the slip shows', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  const admin = await t.user({ role: 'admin' }), viewer = await t.user({ role: 'viewer' }), support = await t.user({ role: 'support' }), u = await t.user();
  for (const [k, v] of [['vapid_jwk', '{"d":"secret"}'], ['alert_discord', 'https://discord.test/hook'], ['alert_line_to', 'U1'], ['key_funds', '{}'], ['maintenance', '0']]) t.DB.raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, v);
  t.DB.raw.prepare('UPDATE sessions SET admin_ok=?').run(Date.now() + DAY); // ทีมงานปลดล็อกชั้นที่สองแล้ว
  const a = (await t.json('/api/admin/settings', { cookie: admin.cookie })).data, v = (await t.json('/api/admin/settings', { cookie: viewer.cookie })).data;
  assert.equal(a.vapid_jwk, undefined); assert.equal(a.alert_discord, 'https://discord.test/hook');
  assert.deepEqual([v.vapid_jwk, v.alert_discord, v.alert_line_to, v.key_funds], [undefined, undefined, undefined, undefined]); assert.equal(v.maintenance, '0');
  const p = t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,slip_amount,status,created_at,kind,period) VALUES (?,0,100,'slip/s',100,'pending',?,'topup','month') RETURNING *").get(u.id, Date.now());
  const no = await t.json(`/api/admin/payments/${p.id}/approve`, { method: 'POST', cookie: support.cookie, body: { amount: 50000 } });
  assert.equal(no.status, 403); assert.equal(userRow(t, u).balance, 0);
  const ok = await t.json(`/api/admin/payments/${p.id}/approve`, { method: 'POST', cookie: support.cookie, body: { amount: 100 } });
  assert.equal(ok.status, 200, JSON.stringify(ok.data)); assert.ok(userRow(t, u).balance >= 100);
});

test('model credit: two requests that both saw the same remainder take it once, and the shortfall is charged to the Wallet', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Pack Model', base_url: 'https://m.test/v1', cost_in: 10, cost_out: 10 }), u = await t.user({ balance: 100 });
  const { grantModelCredit, useModelCredit, payModelCredit, modelCreditLeft } = await import('../src/credits.js');
  await grantModelCredit(t.env, u.id, { models: [m.id], amount: 5, days: 30, note: 'test' }, null);
  // จำลองสองคำขอที่อ่านยอดเหลือ ฿5 พร้อมกัน: คำขอที่สองต้องหักไม่ได้ซ้ำ
  const [a, b] = await Promise.all([useModelCredit(t.env, u.id, m.id, 5), useModelCredit(t.env, u.id, m.id, 5)]);
  assert.equal(a.concat(b).reduce((s, x) => s + x.take, 0), 5, 'only ฿5 of credit exists');
  assert.equal(await modelCreditLeft(t.env, u.id, m.id), 0);
  const before = userRow(t, u).balance; await payModelCredit(t.env, u.id, [m], 2);
  assert.ok(userRow(t, u).balance < before, 'no credit left: the cost goes to the Wallet');
});

test('cloud add-on and agent pack: a second purchase extends once more or is refused, never charged for nothing', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  for (const [k, v] of [['cloud_addon_on', '1'], ['cloud_addon_price', '199'], ['cloud_addon_days', '30'], ['agent_pack_enabled', '1'], ['agent_pack_price', '199'], ['agent_pack_days', '30']]) t.DB.raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, v);
  const u = await t.user({ balance: 1000 });
  const r1 = await t.json('/api/cloud-addon', { method: 'POST', cookie: u.cookie }), r2 = await t.json('/api/cloud-addon', { method: 'POST', cookie: u.cookie });
  assert.equal(r1.status, 200, JSON.stringify(r1.data)); assert.equal(r2.status, 200);
  assert.equal(Math.round((r2.data.until - r1.data.until) / DAY), 30, 'paid twice = two periods'); assert.equal(userRow(t, u).balance, 602);
  const p1 = await t.json('/api/agent-pack', { method: 'POST', cookie: u.cookie }), p2 = await t.json('/api/agent-pack', { method: 'POST', cookie: u.cookie });
  assert.equal(p1.status, 200, JSON.stringify(p1.data)); assert.equal(p2.status, 409, 'an active pack is not overwritten'); assert.equal(userRow(t, u).balance, 403);
});

test('team renewal with a different seat count converts the remaining time by paid seat-days', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  const team = addPlan(t.DB, { name: 'Team', price: 300 }); t.DB.raw.prepare('UPDATE plans SET seats=3 WHERE id=?').run(team.id);
  const u = await t.user(), { applyPayment } = await import('../src/billing.js'), now = Date.now();
  const mk = seats => { const p = pay(t, u, { plan_id: team.id, amount: 100 * seats, kind: 'plan', slip: 'slip/' + seats + Math.random() }); p.seats = seats; return p; };
  await applyPayment(t.env, mk(3));
  const tm = () => t.DB.raw.prepare('SELECT * FROM teams WHERE owner_id=?').get(u.id);
  t.DB.raw.prepare('UPDATE teams SET expires=?, max_seats=3 WHERE owner_id=?').run(now + 300 * DAY, u.id); // เหลือ 300 วัน × 3 ที่นั่ง
  await applyPayment(t.env, mk(30)); // ต่อ 1 เดือนด้วย 30 ที่นั่ง
  const left = (tm().expires - Date.now()) / DAY;
  assert.equal(tm().max_seats, 30); assert.ok(left > 59 && left < 61, `300 days × 3 seats = 30 days × 30 seats, plus the new 30 days (got ${left.toFixed(1)})`);
});
