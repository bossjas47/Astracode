// งานทดลองที่เสียเงินจริง (src/mediatry.js): ส่งครั้งเดียว ไม่เกินเพดาน ผ่านกำแพงก่อนเสมอ
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeJudge, fakeModel, makeEnv } from './helpers.mjs';
const { mediaTry } = await import('../src/mediatry.js');

async function world() {
  const sent = [], up = await fakeModel((q, res, body) => { sent.push(body); if (/broken/.test(body.prompt)) { res.statusCode = 400; return res.end('{"error":{"message":"unknown field"}}'); } res.end(JSON.stringify({ id: 'job-' + sent.length, status: 'queued' })); });
  const real = globalThis.fetch; globalThis.fetch = (u, o) => real(typeof u === 'string' ? u.replace('https://supply.example', up.url) : u, o);
  const t = await makeEnv({ VIDEO_KEY: 'vk', AI: fakeJudge(), SLIPS: { async get() { return null; }, async put() {}, async delete() {}, async list() { return { objects: [] }; } } });
  const set = (k, v) => t.DB.raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, typeof v === 'string' ? v : JSON.stringify(v));
  set('providers', { api: 'https://supply.example' }); await t.json('/api/version'); const u = await t.user({ balance: 0 });
  const out = () => JSON.parse(t.DB.raw.prepare("SELECT value v FROM settings WHERE key='media_try_out'").get().v), uid = t.DB.raw.prepare('SELECT MAX(id) id FROM users').get().id;
  return { ...t, u, uid, sent, set, out, rows: () => t.DB.raw.prepare('SELECT * FROM videos').all(), done: () => { globalThis.fetch = real; up.close(); } };
}
const clip = (o = {}) => ({ kind: 'video', path: '/v1/videos', cost: 4, body: { model: 'clip-1', prompt: 'a red kite over a green hill', duration: 4, aspect_ratio: '16:9', resolution: '720p' }, ...o });

test('ส่งครั้งเดียว เก็บเป็นงานของบัญชีทดสอบโดยไม่คิดเงิน และรอบถัดไปไม่ส่งซ้ำ', async () => {
  const w = await world(); try {
    w.set('media_try', { uid: w.uid, max: 10, jobs: [clip(), clip({ kind: 'image', path: '/v1/images/generations', cost: 1, body: { model: 'pic-1', prompt: 'a bowl of oranges', size: '1:1' } })] });
    await Promise.all([mediaTry(w.env), mediaTry(w.env)]); assert.equal(await mediaTry(w.env), null); assert.equal(w.sent.length, 2);
    const v = w.rows(); assert.deepEqual(v.map(x => [x.kind, x.status, x.charged, x.cost, x.user_id]), [['video', 'processing', 0, 4, w.uid], ['image', 'processing', 0, 1, w.uid]]); assert.deepEqual(w.out().out.map(x => x.status), [200, 200]);
  } finally { w.done(); }
});
test('เกินเพดาน ไม่บอกต้นทุน หรือปลายทางอื่น ไม่ส่งเลย', async () => {
  const w = await world(); try {
    for (const jobs of [[clip({ cost: 6 }), clip({ cost: 6 })], [clip({ cost: undefined })], [clip({ path: '/v1/chat/completions' })], []]) { w.set('media_try', { uid: w.uid, max: 10, jobs }); await mediaTry(w.env); assert.ok(w.out().err); }
    w.set('media_try', '{bad'); await mediaTry(w.env); assert.ok(w.out().err); assert.equal(w.sent.length, 0); assert.equal(w.rows().length, 0);
  } finally { w.done(); }
});
test('กำแพงกันสื่อ 18+ หยุดงานก่อนส่ง และงานที่ผู้ให้บริการไม่รับถูกจดไว้โดยงานอื่นไปต่อ', async () => {
  const w = await world(); try {
    const say = p => ({ body: { ...clip().body, prompt: p } }); w.set('media_try', { uid: w.uid, max: 20, jobs: [clip(say('ภาพโป๊')), clip(say('broken field test')), clip()] }); await mediaTry(w.env);
    const o = w.out().out; assert.ok(o[0].err && !o[0].status); assert.equal(o[1].status, 400); assert.equal(o[2].status, 200); assert.equal(w.sent.length, 2); assert.equal(w.rows().length, 1);
  } finally { w.done(); }
});
test('งานที่มีรูปตัวอย่าง: รูปที่ตรวจแล้วไปเป็นไฟล์แนบในช่องที่ผู้ให้บริการรับ', async () => {
  const w = await world(); try {
    const pic = 'data:image/png;base64,iVBORw0KGgo='; w.set('media_try', { uid: w.uid, max: 10, jobs: [clip({ refs: 'reference_image_urls', body: { ...clip().body, reference_image_urls: [pic] } }), clip({ kind: 'image', path: '/v1/images/edits', body: { model: 'pic-1', prompt: 'put it on a desk', n: 1, images: [pic] } })] }); await mediaTry(w.env);
    assert.deepEqual(w.out().out.map(x => x.status), [200, 200]); assert.match(w.sent[0].raw, /name="reference_images"; filename=/); assert.doesNotMatch(w.sent[0].raw, /reference_image_urls|data:image/); assert.match(w.sent[1].raw, /name="images"; filename=/);
  } finally { w.done(); }
});
