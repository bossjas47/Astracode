// แก้บั๊กจากการสแกนก่อน Kyber 3.5
import test from 'node:test';
import assert from 'node:assert/strict';
import { healReason } from '../src/apiplus.js';

test('tool JSON ที่ถูกตัดที่เพดาน token ไม่ถูกรันซ้ำ', () => {
  const tc = [{ function: { name: 'write_file', arguments: '{"path":"a.js","content":"abc' } }];
  assert.equal(healReason({ toolCalls: tc, finish: 'length' }), null);
  assert.equal(healReason({ toolCalls: tc, finish: 'tool_calls' }), 'tool_bad_json');
});

// หลังบ้าน: รีเซ็ตลิมิตแบบเลือก % (1-100)
import { makeEnv, addModel, addPlan } from './helpers.mjs';
test('admin คืนลิมิตบางส่วน: 25% ของลิมิตรอบนี้ ไม่เกินที่ใช้ไป · 100% = ล้างทั้งหมด', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Opus', base_url: 'http://127.0.0.1:9' });
  const p = addPlan(t.DB, { models: [m.id], limit_4h: 100, limit_week: 100, price: 299 }), u = await t.user(), adm = await t.user({ role: 'admin' });
  t.DB.raw.prepare('UPDATE plans SET use_4h=0 WHERE id=?').run(p.id);
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, week_start=? WHERE id=?').run(p.id, Date.now() + 864e5, Date.now() - 1000, u.id);
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,60,60,?)').run(u.id, m.id, Date.now() - 500);
  const pctNow = async () => (await t.json('/api/me', { cookie: u.cookie })).data.usage.pctWeek;
  const reset = pct => t.json('/api/admin/reset-limits', { method: 'POST', cookie: adm.cookie, body: { target: 'email', email: u.email, pct } });
  assert.equal(await pctNow(), 60);
  assert.equal((await reset(0)).status, 400);
  const r = await reset(25); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.count, 1);
  assert.equal(await pctNow(), 35);
  await reset(90); assert.equal(await pctNow(), 0, 'คืนไม่เกินที่ใช้ไป');
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,40,40,?)').run(u.id, m.id, Date.now());
  assert.equal((await reset(100)).status, 200); assert.equal(await pctNow(), 0);
});
