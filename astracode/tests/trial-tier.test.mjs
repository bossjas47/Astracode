// โค้ดอัปเกรดจากทดลอง: แพลนรายเดือนตั้งแต่ ฿749 (Pro ขึ้นไป) ลด 10% · ถูกกว่านั้นลด 15% · โค้ดที่ออกก่อนแบ่งขั้นยังลด 20% ทุกแพลน
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';

test('new trial code: 15% below Pro, 10% on Pro and up (monthly and yearly); old codes stay 20%', async () => {
  const { trialOffers } = await import('../src/trial.js');
  const t = await makeEnv(), trial = addPlan(t.DB, { price: 69 }), lite = addPlan(t.DB, { name: 'Lite', price: 169 }), pro = addPlan(t.DB, { name: 'Pro', price: 749 }), u = await t.user();
  t.DB.raw.prepare('UPDATE plans SET once=1, days=7 WHERE id=?').run(trial.id);
  t.DB.raw.prepare('UPDATE plans SET price_year=7490 WHERE id=?').run(pro.id);
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(trial.id, Date.now() + 864e5, u.id);
  assert.equal(await trialOffers(t.env), 1);
  const code = t.DB.raw.prepare("SELECT code FROM coupons WHERE code LIKE 'UP%'").get().code;
  const chk = (plan_id, period) => t.json('/api/coupon/check', { method: 'POST', cookie: u.cookie, body: { code, plan_id, period } }).then(r => r.data);
  assert.deepEqual([(await chk(lite.id)).discount, (await chk(lite.id)).value], [25.35, 15]);
  assert.deepEqual([(await chk(pro.id)).discount, (await chk(pro.id)).value], [74.9, 10]);
  assert.equal((await chk(pro.id, 'year')).discount, 749);
  const me = (await t.json('/api/me', { cookie: u.cookie })).data.trial_offer;
  assert.deepEqual([me.pct, me.pct_high, me.high_from], [15, 10, 749]);
  // โค้ดเก่า (note แบบเดิม) ลด 20% กับ Pro เหมือนที่บอกลูกค้าไว้
  t.DB.raw.prepare("UPDATE coupons SET note='อัปเกรดจากทดลอง x@y', value=20 WHERE code=?").run(code);
  assert.equal((await chk(pro.id)).discount, 149.8);
  const old = (await t.json('/api/me', { cookie: u.cookie })).data.trial_offer;
  assert.deepEqual([old.pct, old.pct_high], [20, undefined], 'old code shows its own 20%');
});
