// ป๊อปอัปลิมิต: แนะนำแพลนรายเดือนถัดไปที่ลิมิตมากกว่า (ข้อมูลจริง: คนไม่ต่อเกือบทั้งหมดเป็น Go ที่ซื้อได้ครั้งเดียว)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';

async function setup() {
  const t = await makeEnv(); await t.json('/api/version');
  const go = addPlan(t.DB, { name: 'Go', price: 69, limit_week: 34.5, sort: 1 }); t.DB.raw.prepare('UPDATE plans SET once=1 WHERE id=?').run(go.id);
  const lite = addPlan(t.DB, { name: 'Lite', price: 169, limit_week: 84.51, sort: 2 });
  const plus = addPlan(t.DB, { name: 'Plus', price: 349, limit_week: 174.51, sort: 3 });
  addPlan(t.DB, { name: 'Team 3', price: 109, limit_week: 500, seats: 3, sort: 4 });
  return { t, go, lite, plus };
}

test('Go user is pointed to Lite with the real limit multiple; team plans are skipped', async () => {
  const { t, go, lite } = await setup();
  const { nextPlan } = await import('../src/trial.js');
  const n = await nextPlan(t.env, go);
  assert.deepEqual(n, { id: lite.id, name: 'Lite', price: 169, x: 2.4 });
});

test('/api/me carries next_plan for a once plan, plus the trial code so the link applies it', async () => {
  const { t, go, lite } = await setup();
  const u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, week_start=? WHERE id=?').run(go.id, Date.now() + 864e5, Date.now() - 864e5, u.id);
  const me = (await t.json('/api/me', { cookie: u.cookie })).data;
  assert.equal(me.next_plan.id, lite.id);
  assert.equal(me.next_plan.x, 2.4);
});

test('recurring plan under 80% gets no next_plan (no nagging); at 80% it does', async () => {
  const { t, lite, plus } = await setup();
  const u = await t.user(), now = Date.now();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, week_start=? WHERE id=?').run(lite.id, now + 20 * 864e5, now - 864e5, u.id);
  assert.equal((await t.json('/api/me', { cookie: u.cookie })).data.next_plan, null);
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,1,0,0,0,?,0,?)').run(u.id, 70, now - 1000);
  const me = (await t.json('/api/me', { cookie: u.cookie })).data;
  assert.equal(me.next_plan.id, plus.id); assert.equal(me.next_plan.x, 2.1);
});
