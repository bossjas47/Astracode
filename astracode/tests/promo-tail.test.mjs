// โปรเพิ่มลิมิตจบแล้ว หลอดลิมิตต้องไม่เด้ง: รอบเดือนที่เริ่มก่อนโปรจบได้ตัวคูณต่อจนจบรอบ · รอบใหม่ใช้ลิมิตปกติ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';

const DAY = 864e5;
async function setup({ until, xweek = 1.2, weekStart, once = 0 }) {
  const t = await makeEnv(); await t.json('/api/version');
  const { planOf, usageStatus } = await import('../src/core.js');
  const set = (k, v) => t.DB.raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, String(v));
  set('promo_until', until); set('promo_x4h', 1); set('promo_xweek', xweek);
  const plan = addPlan(t.DB, { name: 'Plus', price: 349, limit_4h: 1000, limit_week: 100, models: [] });
  if (once) t.DB.raw.prepare('UPDATE plans SET once=1 WHERE id=?').run(plan.id);
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, week_start=? WHERE id=?').run(plan.id, Date.now() + 20 * DAY, weekStart, u.id);
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,1,0,0,0,?,0,?)').run(u.id, 110, weekStart + 1000);
  const user = t.DB.raw.prepare('SELECT * FROM users WHERE id=?').get(u.id);
  const p = await planOf(t.env, user), st = await usageStatus(t.env, user, p);
  return { p, st, t, u };
}

test('promo running: monthly limit is multiplied (unchanged behaviour)', async () => {
  const { p, st } = await setup({ until: Date.now() + DAY, weekStart: Date.now() - 5 * DAY });
  assert.equal(p.limit_week, 120); assert.equal(st.pctWeek, 91.7); assert.equal(p.boost.tail, undefined);
});

test('promo ended mid-cycle: the bonus stays until that cycle ends, so the bar does not jump and nobody is locked out', async () => {
  const ws = Date.now() - 5 * DAY, { p, st } = await setup({ until: Date.now() - DAY, weekStart: ws });
  assert.equal(p.limit_week, 120, 'still 1.2x for the cycle that started during the promo');
  assert.equal(st.pctWeek, 91.7, 'same percentage as just before the promo ended (would be 100% = locked without this)');
  assert.equal(p.boost.tail, true); assert.equal(p.boost.until, ws + 30 * DAY, 'bonus ends with the customer’s own cycle');
});

test('promo ended: a cycle that starts after the promo uses the normal limit', async () => {
  const { p } = await setup({ until: Date.now() - 2 * DAY, weekStart: Date.now() - DAY });
  assert.equal(p.limit_week, 100); assert.equal(p.boost, undefined);
});

test('promo ended: one-time trial plans never get the bonus, and old promos (over 30 days) are ignored', async () => {
  assert.equal((await setup({ until: Date.now() - DAY, weekStart: Date.now() - 5 * DAY, once: 1 })).p.limit_week, 100);
  assert.equal((await setup({ until: Date.now() - 31 * DAY, weekStart: Date.now() - 29 * DAY })).p.limit_week, 100);
});
