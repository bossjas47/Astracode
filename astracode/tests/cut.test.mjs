// Kyber Cut add-on: ปิดอยู่จนแอดมินเปิด · ทดลอง 7 วันครั้งเดียว (แม้ Wallet ว่าง) · ซื้อด้วย Wallet ฿399/฿3,990 · ต่ออายุ · โควตา AI 3 ชม./60 ชม.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';
import { cutAiCharge, CUT } from '../src/cut.js';

test('kyber cut: hidden until enabled, one trial per account, wallet purchase, renewal, AI quota', async () => {
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const u = await t.user({ balance: 1 }), admin = await t.user({ role: 'admin' });
  const { data: key } = await t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'Desktop Agent' } });
  t.DB.raw.prepare('UPDATE users SET balance=0 WHERE id=?').run(u.id); // Wallet ว่าง
  const v1 = (p, m = 'GET') => t.json(p, { method: m, headers: { authorization: 'Bearer ' + key.key } });

  // ปิดอยู่: ลูกค้าเห็น 404 ทุกทาง (เมนูในแอปคอมไม่โผล่) · แอดมินทดสอบได้
  assert.equal((await v1('/v1/cut/status')).status, 404);
  assert.equal((await t.json('/api/cut', { cookie: u.cookie })).status, 404);
  assert.equal((await t.json('/api/cut', { cookie: admin.cookie })).status, 200);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('cut_on','1')").run();

  // Wallet ว่าง ยังดูสถานะและเริ่มทดลองได้ (เส้นทางนี้อยู่ก่อนเช็ก Wallet ของ /v1)
  let s = (await v1('/v1/cut/status')).data;
  assert.equal(s.active, false); assert.equal(s.trialUsed, false); assert.deepEqual(s.prices, { month: 399, year: 3990 });
  const tr = await v1('/v1/cut/trial', 'POST'); assert.equal(tr.status, 200, JSON.stringify(tr.data));
  s = (await v1('/v1/cut/status')).data;
  assert.equal(s.active, true); assert.equal(s.plan, 'trial'); assert.equal(s.ai.limitH, 3);
  assert.ok(Math.abs(s.until - (Date.now() + 7 * 864e5)) < 60e3);
  const again = await v1('/v1/cut/trial', 'POST'); assert.equal(again.status, 409); assert.match(again.data.error.message_th, /ทดลอง.*ไปแล้ว/);
  const both = await Promise.all([1, 2].map(() => t.json('/api/cut/trial', { method: 'POST', cookie: admin.cookie })));
  assert.deepEqual(both.map(r => r.status).sort(), [200, 409], 'double click gets the trial once');

  // โควตาทดลอง 3 ชม.: เกินไม่หักเลย
  assert.equal((await cutAiCharge(t.env, u.id, 2.5 * 3600)).ok, true);
  assert.equal((await cutAiCharge(t.env, u.id, 0.6 * 3600)).ok, false);
  assert.equal((await v1('/v1/cut/status')).data.ai.usedH, 2.5);

  // ซื้อ: Wallet ไม่พอ → 402 พร้อมยอดที่ขาด
  const poor = await t.json('/api/cut/buy', { method: 'POST', cookie: u.cookie, body: { plan: 'month' } });
  assert.equal(poor.status, 402); assert.equal(poor.data.need, 399);
  assert.equal((await t.json('/api/cut/buy', { method: 'POST', cookie: u.cookie, body: { plan: 'week' } })).status, 400);
  t.DB.raw.prepare('UPDATE users SET balance=5000 WHERE id=?').run(u.id);
  const now = Date.now(), m1 = await t.json('/api/cut/buy', { method: 'POST', cookie: u.cookie, body: { plan: 'month' } });
  assert.equal(m1.status, 200); assert.equal(m1.data.balance, 4601); assert.equal(m1.data.plan, 'month');
  assert.ok(Math.abs(m1.data.until - (now + 30 * 864e5)) < 60e3, 'buying during a trial starts today (trial days are not added)');
  assert.equal(t.DB.raw.prepare("SELECT kind FROM wallet_tx WHERE user_id=? ORDER BY id DESC").get(u.id).kind, 'cut');
  s = (await t.json('/api/cut', { cookie: u.cookie })).data;
  assert.equal(s.ai.limitH, 60); assert.equal(s.ai.usedH, 0, 'paid plan starts a fresh AI quota'); assert.equal(s.trialUsed, true);

  // ต่ออายุรายปีระหว่างรายเดือนยังไม่หมด: ต่อจากวันหมดเดิม
  const y = await t.json('/api/cut/buy', { method: 'POST', cookie: u.cookie, body: { plan: 'year' } });
  assert.equal(y.data.balance, 611); assert.equal(y.data.plan, 'year');
  assert.ok(Math.abs(y.data.until - (m1.data.until + 365 * 864e5)) < 60e3);

  // 60 ชม./เดือน · เดือนใหม่เริ่มนับใหม่
  assert.equal((await cutAiCharge(t.env, u.id, 59 * 3600)).ok, true);
  assert.equal((await cutAiCharge(t.env, u.id, 2 * 3600)).ok, false);
  assert.equal((await cutAiCharge(t.env, u.id, 2 * 3600, Date.now() + 32 * 864e5)).ok, true, 'next month resets');

  // หมดอายุ: ใช้ AI ไม่ได้ · สถานะ active=false · ยังเห็นว่าเคยทดลองแล้ว
  t.DB.raw.prepare('UPDATE cut_subs SET until=? WHERE user_id=?').run(Date.now() - 1000, u.id);
  assert.equal((await cutAiCharge(t.env, u.id, 1)).ok, false);
  s = (await v1('/v1/cut/status')).data; assert.equal(s.active, false); assert.equal(s.ai, null); assert.equal(s.trialUsed, true);

  // ยอดขาย Kyber Cut นับเป็นรายได้ Wallet ในหน้าแอดมิน
  const { WALLET_SPEND } = await import('../src/admin.js'); assert.match(WALLET_SPEND, /'cut'/);
  assert.equal(CUT.month.price, 399); assert.equal(CUT.year.price, 3990);
});

test('kyber cut: once enabled, AI clip transcription needs Kyber Cut, uses its hour quota instead of the plan, refunds on failure', async () => {
  const { fakeModel, addModel, addPlan } = await import('./helpers.mjs');
  let fail = false; const fm = await fakeModel((req, res) => fail ? (res.writeHead(500), res.end('x')) : fm.sse(res, '{"t":0.5,"e":2,"x":"สวัสดี"}'));
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const g = addModel(t.DB, { name: 'Gemini 3.8 Flash', base_url: fm.url }), pro = addPlan(t.DB, { models: [g.id], limit_4h: 1e6, limit_week: 1e6, price: 749 });
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(pro.id, Date.now() + 864e5, u.id);
  const { data: k } = await t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'x' } });
  // WAV 16kHz mono 16-bit ยาว 60 วินาที (หัวไฟล์จริง + ข้อมูลศูนย์)
  const sec = 60, buf = Buffer.alloc(44 + sec * 32000); buf.write('RIFF', 0); buf.write('WAVE', 8); buf.writeUInt32LE(32000, 28);
  const audio = buf.toString('base64'), tr = () => t.json('/v1/transcribe', { method: 'POST', headers: { authorization: 'Bearer ' + k.key }, body: { audio } });
  const { wavSeconds } = await import('../src/cut.js'); assert.equal(wavSeconds(audio), 60);

  assert.equal((await tr()).status, 200, 'before Kyber Cut is enabled: works on the plan like before');
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM usage WHERE user_id=? AND src='clip' AND units>0").get(u.id).n, 1);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('cut_on','1')").run();
  const no = await tr(); assert.equal(no.status, 402); assert.match(no.data.error.message_th, /Kyber Cut.*\/cut/);
  await t.json('/api/cut/trial', { method: 'POST', cookie: u.cookie });
  const ok = await tr(); assert.equal(ok.status, 200, JSON.stringify(ok.data)); assert.equal(ok.data.lines[0].x, 'สวัสดี');
  const row = () => t.DB.raw.prepare('SELECT ai_used FROM cut_subs WHERE user_id=?').get(u.id).ai_used;
  assert.equal(row(), 60, 'one minute of audio used from the Kyber Cut quota');
  const cutRow = t.DB.raw.prepare("SELECT units, cost FROM usage WHERE user_id=? AND src='cut'").get(u.id); assert.equal(cutRow.units, 0, 'plan limit not charged'); 
  fail = true; assert.equal((await tr()).status, 502); assert.equal(row(), 60, 'failed transcription is refunded'); fail = false;
  t.DB.raw.prepare('UPDATE cut_subs SET ai_used=? WHERE user_id=?').run(3 * 3600 - 30, u.id);
  const full = await tr(); assert.equal(full.status, 402); assert.match(full.data.error.message_th, /โควตา AI ของ Kyber Cut ช่วงทดลองเหลือ/);
  fm.close();
});
