// ผู้ให้บริการโมเดลล้ม: ลูกค้าเห็นเป็นประโยค ไม่เห็นชื่อผู้ให้บริการ ชื่อคีย์ ที่อยู่ หรือ JSON · แอดมินเห็นตัวดิบพร้อมป้ายว่าเห็นคนเดียว · ตัวดิบยังลง events ให้ไล่ต่อ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel } from './helpers.mjs';
import { plainErr, userErr } from '../src/core.js';
import { enErr } from '../src/dex.js';

const RAW = { error: { message: 'BrandCo AI is temporarily unavailable. Please try again shortly.', type: 'server_error' } };
const LEAK = /brandco|upstream|server_error|temporarily unavailable|127\.0\.0\.1|[{}]/i;

test('plain error: provider text becomes a sentence, our own Thai text stays', () => {
  const p = m => plainErr(new Error(m));
  assert.match(p('upstream 503: ' + JSON.stringify(RAW)), /มีคนใช้เยอะ/);
  assert.match(p('ผู้ให้บริการแจ้ง error กลางคำตอบ: BrandCo AI is temporarily unavailable'), /มีคนใช้เยอะ/);
  assert.match(p('upstream 402: Insufficient credit'), /ปัญหาฝั่งเรา/); assert.match(p('The operation was aborted due to timeout'), /นานเกินไป/);
  assert.match(p('upstream 400: rejected by our safety system'), /ตัวกรองเนื้อหา/); assert.match(p('422: bad size'), /ปรับข้อความหรือไฟล์/);
  for (const m of ['missing key SOME_KEY', 'socket hang up at api.brandco.example', 'fetch failed']) assert.equal(p(m), 'โมเดลตอบไม่ได้ตอนนี้ ลองใหม่อีกครั้ง');
  assert.equal(p('โมเดลส่งคำตอบว่างกลับมา'), 'โมเดลส่งคำตอบว่างกลับมา'); assert.equal(plainErr(userErr('Pick a file first')), 'Pick a file first');
});

test('a failing provider: chat, translate, Canvas, meetings and speech show no provider text to a customer; the raw text is kept for the back office', async () => {
  const fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end('data: ' + JSON.stringify(RAW) + '\n\n'); });
  const SLIPS = { put: async () => {}, get: async () => ({ body: new Uint8Array(2000) }), delete: async () => {} };
  try {
    const t = await makeEnv({ K: 'k', SLIPS }), m = addModel(t.DB, { name: 'Gemini 3.8 Flash', base_url: fm.url, vision: 1 }), plan = addPlan(t.DB, { price: 749, models: [m.id], limit_4h: 1e6, limit_week: 1e6 });
    const u = await t.user(), boss = await t.user({ role: 'admin' }); for (const x of [u, boss]) t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e6, x.id);
    const post = (path, body, o = {}) => t.json(path, { method: 'POST', cookie: u.cookie, body, ...o }), clean = (r, what) => { const s = JSON.stringify(r.data?.error ?? r.data); assert.ok(s.length > 10, what); assert.doesNotMatch(s.replace(/^\{"message":|"(message_th|type)":|\}$|^\{/g, ''), LEAK, what + ': ' + s); return s; };
    clean(await post('/api/canvas/rewrite', { text: 'ข้อความ', action: 'shorter', model_id: m.id }), 'canvas');
    clean(await post('/api/translate', { texts: ['สวัสดี'], to: 'en', model_id: m.id }), 'translate');
    const meet = (await post('/api/meetings', { title: 'x' })).data.id, wav = new Uint8Array(1044); wav.set([82, 73, 70, 70], 0); wav.set([87, 65, 86, 69], 8);
    const seg = await t.worker.default.fetch(new Request(`https://t.test/api/meetings/${meet}/seg/0?dur=60`, { method: 'POST', headers: { cookie: u.cookie, 'content-type': 'audio/wav' }, body: wav }), t.env, t.ctx).then(r => r.json());
    assert.match(seg.error, /ถอดเสียงไม่สำเร็จ: /); assert.doesNotMatch(seg.error, LEAK);
    t.DB.raw.prepare('UPDATE meeting_segs SET error=?').run('ถอดเสียงไม่สำเร็จ: upstream 503: ' + JSON.stringify(RAW)); // แถวเก่าที่เก็บข้อความดิบไว้ก่อนแก้
    const old = (await t.json('/api/meetings/' + meet, { cookie: u.cookie })).data; assert.match(JSON.stringify(old.seg_list), /ถอดเสียงไม่สำเร็จ: /); assert.doesNotMatch(old.seg_list[0].error, LEAK);
    const { data: k } = await post('/api/keys', { name: 'x' });
    const sp = await post('/v1/transcribe', { audio: 'UklGRg==' }, { headers: { authorization: 'Bearer ' + k.key } }); assert.doesNotMatch(sp.data.error.message, LEAK); assert.doesNotMatch(sp.data.error.message_th, LEAK);
    const talk = async who => { const r = await t.call('/api/chat', { method: 'POST', cookie: who.cookie, body: { text: 'hi', model_id: m.id } }), s = await r.text(); return /"error":"((?:[^"\\]|\\.)*)"/.exec(s)?.[1] || s; };
    const cust = await talk(u); assert.doesNotMatch(cust, LEAK); assert.match(cust, /มีคนใช้โมเดลนี้เยอะ/);
    const adm = await talk(boss); assert.match(adm, /เห็นเฉพาะแอดมิน: .*BrandCo/); assert.equal(enErr('เห็นเฉพาะแอดมิน: upstream 502: <html>'), 'The provider had a problem (502). Try again.');
    const ev = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='error'").all().map(x => x.detail).join('\n'); for (const w of ['canvas', 'translate', 'meeting', 'transcribe']) assert.match(ev, new RegExp(`^${w}: .*BrandCo`, 'm'), w);
  } finally { fm.close(); }
});
