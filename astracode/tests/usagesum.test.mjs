// /usage: สรุปภาพรวม · โมเดล · ลิมิต ตามช่วงเวลา (เว็บใช้ cookie · CLI/Desktop ใช้ API key ที่ /v1/usage/summary)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan } from './helpers.mjs';

test('usage summary: tiles, top-3 + other series, 7d vs 30d range, quotas with plan/wallet/status; no cost leaked', async () => {
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const ms = ['Gemini 4 Neon', 'Gemini 4 Hydrogen', 'DeepSeek 4.1 Flash', 'Claude Sonnet 5.5', 'ChatGPT 6.2 Sol'].map(n => addModel(t.DB, { name: n, base_url: 'http://127.0.0.1:9', cost_in: 1, cost_out: 2 }));
  t.DB.raw.prepare('UPDATE models SET price_in=10, price_cache=1 WHERE id=?').run(ms[0].id);
  const plan = addPlan(t.DB, { name: 'Pro', price: 749, limit_4h: 10, limit_week: 100, models: ms.map(m => m.id) });
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, balance=150 WHERE id=?').run(plan.id, Date.now() + 20 * 864e5, u.id);
  const now = Date.now(), ins = t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src,charge) VALUES (?,?,?,?,?,?,?,?,?,?)');
  for (let d = 0; d < 5; d++) ins.run(u.id, ms[0].id, 1e6, 1e5, 9e6, 1, 1, now - d * 864e5, 'chat', null);
  ins.run(u.id, ms[1].id, 2e5, 1e4, 0, 1, 1, now - 864e5, 'api', 2.5);
  ins.run(u.id, ms[2].id, 1e4, 1e3, 0, 1, 1, now - 2 * 864e5, 'chat', null);
  ins.run(u.id, ms[3].id, 5e3, 5e2, 0, 1, 1, now - 3 * 864e5, 'chat', null);
  ins.run(u.id, ms[4].id, 7e6, 1e5, 0, 1, 1, now - 20 * 864e5, 'chat', null); // นอกช่วง 7 วัน
  ins.run(u.id, 0, 0, 0, 0, -5, 0, now, 'reset', null); // แถวรีเซ็ตลิมิต ไม่นับ

  const r7 = await t.json('/api/usage/summary?range=7', { cookie: u.cookie }); assert.equal(r7.status, 200);
  const o = r7.data.overview;
  assert.equal(o.messages, 8); assert.equal(o.active_days, 5); assert.equal(o.streak, 5);
  assert.equal(o.favorite.name, 'Gemini 4 Neon'); assert.ok(o.favorite.pct > 90);
  assert.ok(o.cache_pct > 80); assert.equal(o.saved, Math.round(5 * 9 * 9 * 100) / 100); // 45M cache × (10-1) บาท/1M
  assert.equal(o.split.api + o.split.chat + o.split.agent >= 99, true);
  assert.equal(o.heat.length, 182); assert.ok(o.heat.at(-1).n >= 1);
  const md = r7.data.models;
  assert.deepEqual(md.series, ['Gemini 4 Neon', 'Gemini 4 Hydrogen', 'DeepSeek 4.1 Flash', 'อื่นๆ']); assert.equal(md.buckets.length, 7); assert.equal(md.weekly, false);
  assert.ok(md.buckets.at(-1).v[0] > 0); assert.ok(md.buckets.some(b => b.v[3] > 0), 'Claude folds into อื่นๆ');
  assert.equal(md.list.some(m => m.name === 'ChatGPT 6.2 Sol'), false);
  const qt = r7.data.quotas;
  assert.equal(qt.plan.name, 'Pro'); assert.equal(qt.wallet.balance, 150); assert.equal(qt.wallet.spent7, 2.5);
  assert.ok(qt.status.find(s => s.name === 'Gemini')); assert.equal(qt.status.find(s => s.name === 'Gemini').state, 'ok');
  assert.ok(!JSON.stringify(r7.data).includes('"cost'), 'never exposes our cost');

  const r30 = await t.json('/api/usage/summary?range=30', { cookie: u.cookie });
  assert.equal(r30.data.overview.messages, 9); assert.equal(r30.data.models.buckets.length, 30); assert.ok(r30.data.models.list.some(m => m.name === 'ChatGPT 6.2 Sol'));
  assert.equal((await t.json('/api/usage/summary')).status, 401);
});
