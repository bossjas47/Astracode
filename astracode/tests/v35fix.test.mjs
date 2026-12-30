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

import { fakeModel } from './helpers.mjs';
test('โหมดติวเตอร์: เปิดแล้ว system prompt มีคำสั่งสอนทีละขั้น · ปิดไม่มี · โมเดลที่มีข้อความของตัวเองได้ด้วย (ข้อความของโมเดลยังอยู่ครบและมาก่อน)', async () => {
  let fm; fm = await fakeModel((req, res) => fm.sse(res, 'ok'));
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Flash', base_url: fm.url }), own = addModel(t.DB, { name: 'Own', base_url: fm.url });
  t.DB.raw.prepare("UPDATE models SET sys_prompt='KEEP ME' WHERE id=?").run(own.id);
  const p = addPlan(t.DB, { models: [m.id, own.id], limit_4h: 1e6, limit_week: 1e6, price: 299 }), u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async (model_id, tutor) => { fm.hits.length = 0; const r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'สอนเศษส่วน', model_id, ephemeral: true, tutor } }); await r.text(); return JSON.stringify(fm.hits.at(-1)?.body || {}); };
  assert.match(await ask(m.id, true), /Tutor mode is ON/);
  assert.doesNotMatch(await ask(m.id, false), /Tutor mode is ON/);
  assert.match(await ask(own.id, true), /KEEP ME[\s\S]*Tutor mode is ON/); assert.doesNotMatch(await ask(own.id, false), /Tutor mode is ON/);
  fm.close();
});

test('/v1 stream wrappers: when the client is gone during a silent phase, chatChunks stops and cancels the inner stream', async () => {
  const { chatChunks, sseOut } = await import('../src/api.js');
  let cancelled = false;
  const body = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('data: {"a":1}\n')); }, cancel() { cancelled = true; } }); // ไม่ปิด = โมเดลกำลังคิด
  const o = sseOut(': ping\n\n', 5); await o.readable.cancel(); // ลูกค้าตัดการเชื่อมต่อ: ping ถัดไปส่งไม่ออก
  const got = []; for await (const j of chatChunks({ body }, o.gone)) got.push(j);
  assert.deepEqual(got, [{ a: 1 }]); assert.equal(cancelled, true);
});
