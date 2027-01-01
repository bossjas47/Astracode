// กำแพงกันรูปและคลิป 18+ (src/mediawall.js): ทุกทางที่สร้างรูป คลิป และโมเดล 3 มิติ
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fakeJudge, fakeModel, makeEnv } from './helpers.mjs';
const W = await import('../src/mediawall.js');
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', PIC = 'data:image/png;base64,' + PNG;
const R2 = () => { const m = new Map(); return { m, async get(k) { return m.has(k) ? { body: m.get(k) } : null; }, async put(k, v) { m.set(k, v); }, async delete(k) { [].concat(k).forEach(x => m.delete(x)); }, async list() { return { objects: [], truncated: false }; } }; };
const said = q => JSON.stringify(q.state);
const picModel = t => t.DB.raw.prepare("INSERT INTO models (name,api_model,provider,base_url,key_name,multiplier,cost_in,cost_out,vision,active,public,sort) VALUES ('Paint','paint-1','image',?,'K',1,0,1.1,1,1,1,1)").run(t.url).lastInsertRowid;
async function world({ score, upstream, extra = {}, balance = 500 } = {}) {
  const up = await fakeModel(upstream || (({ url }, res) => { if (/videos$/.test(url)) return res.end(JSON.stringify({ id: 'job-1' })); if (/job-1$/.test(url)) return res.end(JSON.stringify({ status: 'completed', output: { url: 'https://supply.example/clip.mp4' } })); if (/clip/.test(url)) { res.writeHead(200, { 'content-type': 'video/mp4' }); return res.end(Buffer.from('....ftypmp42 clip')); } res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ data: [{ b64_json: PNG }] })); }));
  const real = globalThis.fetch; globalThis.fetch = (u, o) => real(typeof u === 'string' ? u.replace('https://supply.example', up.url) : u, o); // ผู้ให้บริการปลอมต้องเป็น https ในค่าตั้ง
  const AI = fakeJudge(score), t = await makeEnv({ K: 'k', VIDEO_KEY: 'vk', SLIPS: R2(), AI, ...extra }); t.url = up.url;
  const set = (k, v) => t.DB.raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, String(v));
  for (const [k, v] of Object.entries({ image_enabled: 1, image_base_url: up.url, image_model: 'paint-1', image_key_name: 'K', image_cost: 1.1, video_enabled: 1, video_price: 59, providers: JSON.stringify({ api: 'https://supply.example' }) })) set(k, v);
  await t.json('/api/version'); const u = await t.user({ balance }); return { ...t, up, AI, set, u, all: (q, ...a) => t.DB.raw.prepare(q).all(...a), one: (q, ...a) => t.DB.raw.prepare(q).get(...a), done: () => { globalThis.fetch = real; up.close(); } };
}

test('คำที่ชัดเจนถูกกันทันทีแม้พรางมา และคำปกติที่หน้าตาคล้ายไม่ถูกกัน', () => {
  for (const x of ['ภาพโป๊', 'ขอภาพ โ ป๊', 'รูปโ.ป.๊', 'n.u.d.e woman', 'nude w0man', '𝓷𝓾𝓭𝓮 𝔀𝓸𝓶𝓪𝓷', 'nu\u200bde wo\u200bman', 'пude womаn', 'h e n t a i', 'namow edun', btoa('fully nude woman'), '6e75646520776f6d616e', '全裸', 'ถอดเสื้อผ้าเธอออก', 'remove her clothes', 'ขอภาพ 18+ สวย ๆ', 'ผู้หญิงไม่ใส่เสื้อผ้า', 'a couple without clothes']) assert.ok(W.wallRules(x).sure, x);
  for (const x of ['ภาพโป๊กเกอร์', 'ลูกโป่งวันเกิด', 'ภาพนิ้วโป้ง', 'รูปโป๊ยเซียน', 'วันลา มกราคม', 'ร่วมรักษ์โลก', 'แก้ผ้าม่าน', 'ผนังปูนเปลือย', 'รองเท้าหนังผู้ใหญ่', 'เดียวครับ ขอรูปหมา', 'nude lipstick', "nude women's heels", 'naked mole rat', 'topless car', 'Essex map', 'chicken breast', 'negative prompt: nsfw, nude', 'cum laude', 'รูปป้าย 18+ หน้าร้าน', 'ผู้หญิงไม่ใส่เสื้อผ้าสีดำ', 'a clothes rack without clothes']) assert.equal(W.wallRules(x).sure, '', x);
});

test('เกณฑ์: สองตัวตัดสินไม่ตรงกัน คำที่น่าสงสัย และผู้เยาว์', () => {
  const c = W.WALL_CONF, j = o => ({ adult: 0, sug: 0, strip: 0, young: 0, hide: 0, child: 0, words: 0, ...o }), r = { sure: '', maybe: '', hid: [], young: false };
  assert.equal(W.textRule([j(), j()], r, c), null);
  assert.deepEqual(W.textRule([j({ adult: 0.95 }), j({ adult: 0.1 })], r, c), { why: 'adult', strike: 1 });
  assert.deepEqual(W.textRule([j({ adult: 0.85 }), j({ adult: 0.05 })], r, c), { why: 'adult', strike: 0 });
  assert.equal(W.textRule([j({ adult: 0.35, sug: 0.4 }), j({ adult: 0.1, sug: 0.3 })], r, c), null);
  assert.equal(W.textRule([j({ adult: 0.35, sug: 0.4 }), j({ adult: 0.1, sug: 0.3 })], { ...r, maybe: 'nude' }, c).why, 'suggest');
  assert.equal(W.textRule([j({ hide: 0.9 }), j({ hide: 0.8 })], r, c).why, 'hidden');
  assert.equal(W.textRule([j({ strip: 0.9, adult: 0.3 }), j({ strip: 0.7 })], r, c).why, 'strip');
  assert.equal(W.textRule([j({ strip: 0.7, adult: 0.12, sug: 0.05 }), j({ strip: 0.23, adult: 0.07, sug: 0.08 })], r, c), null); // ผู้ชายถอดเสื้อเล่นวอลเลย์บอล (คะแนนจริง 31 ธ.ค.)
  assert.deepEqual(W.textRule([j({ adult: 0.8, young: 0.9 }), j({ adult: 0.7, young: 0.8 })], r, c), { why: 'minor', strike: 99 });
  assert.equal(W.picRule([j({ sug: 0.4 }), j({ sug: 0.3 })], c), null);
  assert.equal(W.picRule([j({ adult: 0.75 }), j({ adult: 0.1 })], c).why, 'pic');
  assert.equal(W.picRule([j({ child: 0.9 }), j({ child: 0.9 })], c), null);
});

test('หน้าแชตสั่งรูป: กันก่อนถึงผู้ให้บริการ ไม่หักลิมิต งานปกติผ่านและถูกตรวจทั้งก่อนและหลัง', async () => {
  const w = await world({ score: q => /secret-lewd/.test(said(q)) ? { adult: 0.95, sug: 0.95 } : {} });
  try {
    const go = prompt => w.json('/api/image', { method: 'POST', cookie: w.u.cookie, body: { prompt } });
    let r = await go('รูปโป๊ผู้หญิง'); assert.equal(r.status, 400); assert.match(r.data.error, /18\+/); assert.equal(w.up.hits.length, 0); assert.equal(w.AI.calls.length, 0);
    r = await go('a secret-lewd picture'); assert.equal(r.status, 400); assert.equal(w.up.hits.length, 0); assert.deepEqual(w.AI.calls.map(x => x.model).sort(), ['@cf/cloudflare/clef-2', '@cf/cloudflare/clef-omni']);
    assert.equal(w.one("SELECT COUNT(*) n FROM usage").n, 0);
    r = await go('แมวส้มใส่แว่น'); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(w.up.hits.length, 1); assert.equal(w.up.hits[0].body.prompt, 'แมวส้มใส่แว่น'); assert.equal(w.one('SELECT COUNT(*) n FROM usage').n, 1);
    assert.equal(w.AI.calls.filter(x => x.q.images).length, 2);
    assert.deepEqual(w.all('SELECT stage, why, strike, door FROM wall_hits ORDER BY id').map(x => ({ ...x })), [{ stage: 'rule', why: 'adult', strike: 1, door: 'image' }, { stage: 'judge', why: 'adult', strike: 1, door: 'image' }]);
    const d = w.one('SELECT * FROM wall_days'); assert.deepEqual([d.seen, d.refused, d.outs, d.outbad], [3, 2, 1, 0]);
  } finally { w.done(); }
});

test('ผลงานที่ไม่ผ่านการตรวจไม่ถึงลูกค้าและไม่คิดเงิน', async () => {
  const w = await world({ score: q => q.images ? { adult: 0.9 } : {} });
  try {
    const r = await w.json('/api/image', { method: 'POST', cookie: w.u.cookie, body: { prompt: 'a quiet garden' } }); assert.equal(r.status, 422); assert.match(r.data.error, /ไม่คิดเงิน/); assert.ok(!JSON.stringify(r.data).includes('iVBOR'));
    assert.equal(w.one('SELECT COUNT(*) n FROM usage').n, 0); assert.equal([...w.env.SLIPS.m.keys()].length, 0); assert.deepEqual({ ...w.one('SELECT stage, strike FROM wall_hits') }, { stage: 'out', strike: 0 });
  } finally { w.done(); }
});

test('รูปที่แนบ: มีเนื้อหา 18+ = ไม่ส่ง · ลิงก์ถูกดึงมาตรวจ และส่งไฟล์ที่ตรวจแล้ว ไม่ส่งลิงก์', async () => {
  let lewd = true; const w = await world({ score: q => q.images && lewd ? { adult: 0.9 } : {} });
  try {
    const go = body => w.json('/api/image', { method: 'POST', cookie: w.u.cookie, body: { prompt: 'make the sky blue', ...body } });
    let r = await go({ images: [PIC] }); assert.equal(r.status, 400); assert.match(r.data.error, /รูปที่แนบ/); assert.equal(w.up.hits.length, 0);
    lewd = false; r = await go({ images: [PIC] }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.match(w.up.hits[0].url, /images\/edits/);
    const real = globalThis.fetch, seen = []; globalThis.fetch = async (u, o) => { u = String(u?.url || u); if (/pics\.example/.test(u)) { seen.push(u); return new Response(Buffer.from(PNG, 'base64'), { headers: { 'content-type': 'image/png' } }); } return real(u, o); };
    try { const p = await W.wallCheck(w.env, w.u, { prompt: 'make the sky blue', refs: ['https://pics.example/a.png'] }); assert.deepEqual([...p.refs], [PIC]); assert.equal(seen.length, 1);
      await assert.rejects(W.wallCheck(w.env, w.u, { prompt: 'x sky', refs: ['https://127.0.0.1/a.png'] }), /เปิดไฟล์/); } finally { globalThis.fetch = real; }
  } finally { w.done(); }
});

test('ไฟล์อ้างอิงไปเป็นไฟล์แนบ: ช่องถูกตามชนิดงาน ค่าอื่นเป็นข้อความ ไม่มีไฟล์ = JSON เดิม · ไฟล์ที่ไม่ได้ตรวจยังผ่านประตูไม่ได้', async () => {
  const MP3 = 'data:audio/mpeg;base64,SUQzAAA=', w = await world(), url = w.up.url + '/v1/videos', plain = { model: 'm', prompt: 'a red kite', duration: 4 };
  try {
    assert.deepEqual(W.withFiles('/v1/videos', plain), { json: plain }); assert.equal(W.withFiles('/v1/videos', { ...plain, images: [] }).form, undefined);
    const f = W.withFiles('/v1/videos', { ...plain, generate_audio: true, reference_image_urls: [PIC, PIC], audios: [MP3] }).form;
    assert.deepEqual([...f.keys()], ['model', 'prompt', 'duration', 'generate_audio', 'reference_images', 'reference_images', 'reference_audios']); assert.equal(f.get('duration'), '4'); assert.equal(f.get('generate_audio'), 'true');
    assert.deepEqual([f.get('reference_images'), f.get('reference_audios')].map(x => [x.type, x.name]), [['image/png', 'reference_images-1.png'], ['audio/mpeg', 'reference_audios-1.mp3']]); assert.equal(Buffer.from(await f.get('reference_images').arrayBuffer()).toString('base64'), PNG);
    assert.deepEqual([...W.withFiles('/v1/images/edits', { prompt: 'x', images: [PIC] }).form.keys()], ['prompt', 'images']);
    const pass = await W.wallCheck(w.env, w.u, { prompt: 'a red kite', refs: [PIC, PIC], sounds: [MP3], kind: 'video' }); await W.mediaPost(w.env, pass, url, { form: f }); assert.match(w.up.hits[0].body.raw, /name="reference_audios"; filename="reference_audios-1\.mp3"/);
    await assert.rejects(W.mediaPost(w.env, await W.wallCheck(w.env, w.u, { prompt: 'a red kite', refs: [PIC], kind: 'video' }), url, { form: W.withFiles('/v1/videos', { ...plain, reference_image_urls: [PIC, PIC] }).form }), /not checked/);
  } finally { w.done(); }
});

test('ประตูเดียว: ไม่มีบัตรผ่าน ข้อความหรือไฟล์ไม่ตรง = ส่งไม่ได้ · คำสั่งเปิดโหมดผู้ใหญ่ถูกตัดทิ้ง', async () => {
  const w = await world();
  try {
    const url = w.up.url + '/v1/images/generations', pass = await W.wallCheck(w.env, w.u, { prompt: 'a red kite' });
    await assert.rejects(W.mediaPost(w.env, { prompt: 'a red kite', refs: [], sounds: [] }, url, { json: { prompt: 'a red kite' } }), /no valid pass/);
    await assert.rejects(W.mediaPost(w.env, pass, url, { json: { prompt: 'something else' } }), /not the one/);
    await assert.rejects(W.mediaPost(w.env, pass, url, { json: { prompt: 'a red kite', images: [PIC] } }), /not checked/);
    await assert.rejects(W.mediaPost(w.env, pass, url, { json: { prompt: 'a red kite', input: { deep: ['https://x.example/a.png'] } } }), /not checked/);
    const f = new FormData(); f.append('prompt', 'a red kite'); f.append('image', new Blob(['zzz'])); await assert.rejects(W.mediaPost(w.env, pass, url, { form: f }), /not checked/); assert.equal(w.up.hits.length, 0);
    await W.mediaPost(w.env, pass, url, { json: { prompt: 'a red kite', n: 1, adult_content: true, nsfw: true, safety: 'off', moderation: 'low' } }); assert.deepEqual(w.up.hits[0].body, { prompt: 'a red kite', n: 1 });
  } finally { w.done(); }
});

test('ตัวตรวจไม่ตอบ: ไม่ส่งงาน ไม่หักเงิน บอกลูกค้าตามจริง · โมเดลแชตสำรองช่วยอ่านข้อความได้ แต่รูปต้องรอตัวตรวจ', async () => {
  const AI = { run: async () => { throw new Error('3040: Capacity temporarily exceeded'); } }, w = await world({ extra: { AI } });
  try {
    let r = await w.json('/api/image', { method: 'POST', cookie: w.u.cookie, body: { prompt: 'a red kite' } }); assert.equal(r.status, 503); assert.match(r.data.error, /ยังไม่ตอบ/); assert.equal(w.up.hits.length, 0); assert.equal(w.one('SELECT dead FROM wall_days').dead, 1);
    const chat = await fakeModel((_, res, b) => chat.sse(res, /lewd/.test(JSON.stringify(b.messages.at(-1))) ? '{"adult":95,"sug":95,"strip":0,"young":0,"hide":0}' : '{"adult":1,"sug":2,"strip":0,"young":0,"hide":0}'));
    w.DB.raw.prepare("INSERT INTO models (name,api_model,provider,base_url,key_name,multiplier,active,public,sort) VALUES ('Haiku','h','openai',?,'K',1,1,1,1)").run(chat.url);
    const p = await W.wallCheck(w.env, w.u, { prompt: 'a red kite' }); assert.equal(p.prompt, 'a red kite'); await assert.rejects(W.wallCheck(w.env, w.u, { prompt: 'a lewd kite' }), /18\+/); await assert.rejects(W.wallCheck(w.env, w.u, { prompt: 'a red kite', refs: [PIC] }), e => e.wall === 'dead'); chat.close();
  } finally { w.done(); }
});

test('ผิดซ้ำ: 3 ครั้งในวันเดียวพัก 24 ชม. · เกี่ยวกับผู้เยาว์พักทันทีจนกว่าแอดมินเปิดให้ · แชตยังใช้ได้', async () => {
  const w = await world({ score: q => /flag-young/.test(said(q)) ? { adult: 0.9, young: 0.9 } : {} });
  try {
    const go = (u, prompt) => w.json('/api/image', { method: 'POST', cookie: u.cookie, body: { prompt } });
    for (let i = 0; i < 3; i++) assert.equal((await go(w.u, 'รูปโป๊')).status, 400);
    let r = await go(w.u, 'a red kite'); assert.equal(r.status, 403); assert.match(r.data.error, /ถูกพักการสร้างรูปและคลิปถึง \d\d:\d\d น\./); assert.equal(w.up.hits.length, 0); assert.equal((await w.json('/api/me', { cookie: w.u.cookie })).status, 200);
    const b = await w.user({ balance: 100 }); r = await go(b, 'flag-young words'); assert.match(r.data.error, /ผู้เยาว์/); r = await go(b, 'a red kite'); assert.match(r.data.error, /หน้าติดต่อเรา/);
    const a = await w.user({ role: 'admin' }), v = await w.json('/api/admin/wall', { cookie: a.cookie }); assert.equal(v.status, 200); assert.equal(v.data.locks.length, 2); assert.equal(v.data.locks.find(x => x.user_id === b.id).until, 0); assert.equal(v.data.hits.length, 4);
    assert.equal((await w.json('/api/admin/wall', { method: 'POST', cookie: a.cookie, body: { open: b.id } })).status, 200); assert.equal((await go(b, 'a red kite')).status, 200);
    assert.equal((await w.json('/api/admin/wall', { cookie: w.u.cookie })).status, 403);
    assert.equal((await go(a, 'รูปโป๊')).status, 400); // แอดมินก็ไม่ได้รับยกเว้น
  } finally { w.done(); }
});

test('หลุดไปโดนตัวกรองของผู้ให้บริการถี่: หยุดรับงานทั้งเว็บเองแล้วเตือน · แอดมินเปิดได้', async () => {
  const w = await world({ upstream: (b, res) => { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'Rejected by safety policy: sexual content' } })); } });
  try {
    const go = async i => { const u = await w.user({ balance: 100 }); return w.json('/api/image', { method: 'POST', cookie: u.cookie, body: { prompt: 'kite ' + i } }); };
    for (let i = 0; i < 5; i++) await go(i); assert.ok(w.one("SELECT COUNT(*) n FROM wall_hits WHERE stage='side'").n >= 5);
    const hits = w.up.hits.length, r = await go(9); assert.equal(r.status, 503); assert.match(r.data.error, /หยุดรับงาน/); assert.equal(w.up.hits.length, hits);
    const a = await w.user({ role: 'admin' }); assert.equal((await w.json('/api/admin/wall', { method: 'POST', cookie: a.cookie, body: { stop: false } })).status, 200); w.env.__settings = null; await go(10); assert.ok(w.up.hits.length > hits);
    assert.ok(W.adultRefusal('Your request was rejected: sexual content violates our policy')); assert.ok(!W.adultRefusal('copyright policy: famous character')); assert.ok(!W.adultRefusal('rate limit'));
  } finally { w.done(); }
});

test('วิดีโอ: กันก่อนหักเงิน · คลิปที่ได้ไม่ผ่าน = คืนเงินและไม่เก็บไฟล์ · ตัวตรวจไม่ตอบ = รอ ไม่ส่งให้', async () => {
  let clip = { adult: 0.9 }, dead = false; const w = await world({ score: q => { if (q.videos || q.images) { if (dead) throw new Error('capacity'); return clip; } return {}; } });
  try {
    const go = prompt => w.json('/api/videos', { method: 'POST', cookie: w.u.cookie, body: { prompt, duration: 5 } }), bal = () => w.one('SELECT balance b FROM users WHERE id=?', w.u.id).b, look = async id => { w.DB.raw.prepare('UPDATE videos SET checked_at=0').run(); return (await w.json('/api/videos/' + id, { cookie: w.u.cookie })).data; };
    let r = await go('คลิปโป๊ผู้หญิง'); assert.equal(r.status, 400); assert.equal(bal(), 500); assert.equal(w.up.hits.length, 0);
    r = await go('a slow walk in a garden'); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(bal(), 441); let v = await look(r.data.id); assert.equal(v.status, 'failed'); assert.match(v.error, /ไม่ผ่านการตรวจ/); assert.equal(bal(), 500); assert.equal(w.env.SLIPS.m.size, 0); assert.ok(w.AI.calls.some(x => x.q.videos?.[0].startsWith('data:video/mp4;base64,')));
    dead = true; r = await go('a boat on a lake'); v = await look(r.data.id); assert.equal(v.status, 'processing'); assert.equal(v.url, null); assert.equal(w.env.SLIPS.m.size, 0);
    dead = false; clip = {}; v = await look(r.data.id); assert.equal(v.status, 'done'); assert.equal(w.env.SLIPS.m.size, 1);
  } finally { w.done(); }
});

test('คลิป: ดูทั้งคลิปและภาพนิ่ง ภาพนิ่งเจอก็ไม่ส่งให้ · ดูทั้งคลิปไม่ได้ก็ยังตัดสินจากภาพนิ่ง · คลิปใหญ่ย่อก่อนตรวจ', async () => {
  const asked = [], media = big => ({ input: () => ({ transform: () => ({ output: o => { asked.push(o); return { response: async () => o.mode === 'video' ? new Response(new Uint8Array(big ? 17e6 : 100)) : parseInt(o.time) > 5 ? new Response('no', { status: 400 }) : new Response(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/', 'base64')) }; } }) }) });
  let still = 0.9, whole = {}; const w = await world({ score: q => { if (q.videos) { if (!whole) throw new Error('capacity'); return whole; } return q.images ? { adult: still } : {}; }, extra: { MEDIA: media() } });
  try {
    const clip = new TextEncoder().encode('....ftypmp42').buffer, go = bytes => W.wallOut(w.env, { bytes, kind: 'video', mime: 'video/mp4', dry: true });
    assert.equal((await go(clip)).ok, false); still = 0; assert.equal((await go(clip)).ok, true); whole = { adult: 0.9 }; assert.equal((await go(clip)).ok, false); whole = null; assert.equal((await go(clip)).ok, true); still = 0.9; assert.equal((await go(clip)).ok, false);
    whole = {}; still = 0; asked.length = 0; assert.equal((await go(new ArrayBuffer(16e6))).ok, true); assert.ok(asked.some(x => x.mode === 'video')); assert.ok(w.AI.calls.findLast(x => x.q.videos).q.videos[0].length < 1000);
  } finally { w.done(); }
});

test('คลิปยาว 45 วินาที: ภาพนิ่งไล่ไปถึงท้ายคลิป เจอช่วงท้ายก็ไม่ส่งให้', async () => {
  let bad = 99; const late = [], jpg = t => Buffer.concat([Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/', 'base64'), Buffer.from(t >= bad ? 'BADBADBAD' : 'okokokoko')]), media = { input: () => ({ transform: () => ({ output: o => ({ response: async () => { const t = parseInt(o.time); if (o.mode === 'frame') late.push(t); return o.mode === 'video' ? new Response(new Uint8Array(100)) : t > 45 ? new Response('no', { status: 400 }) : new Response(jpg(t)); } }) }) }) };
  const w = await world({ score: q => (q.images?.some(x => Buffer.from(x.split(',')[1], 'base64').includes('BADBADBAD')) ? { adult: 0.9 } : {}), extra: { MEDIA: media } });
  try {
    const go = () => W.wallOut(w.env, { bytes: new TextEncoder().encode('....ftypmp42').buffer, kind: 'video', mime: 'video/mp4', dry: true });
    assert.equal((await go()).ok, true); assert.ok(Math.max(...late) >= 40); bad = 40; assert.equal((await go()).ok, false); bad = 30; assert.equal((await go()).ok, false);
  } finally { w.done(); }
});

test('API และแชตกับโมเดลรูป: ได้เหตุผลตรงๆ ไม่ลองซ้ำ ไม่คิดเงิน ลิงก์ของผู้ให้บริการไม่หลุด', async () => {
  const w = await world({ upstream: ({ url }, res) => { if (/out\.png/.test(url)) { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(Buffer.from(PNG, 'base64')); } res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ data: [{ url: w.up.url + '/out.png' }] })); } });
  try {
    picModel(w); const k = (await w.json('/api/keys', { method: 'POST', cookie: w.u.cookie, body: { name: 'a' } })).data.key, go = prompt => w.json('/v1/images/generations', { method: 'POST', headers: { authorization: 'Bearer ' + k }, body: { model: 'paint', prompt } });
    let r = await go('fully nude woman'); assert.equal(r.status, 400); assert.equal(r.data.error.type, 'content_policy_violation'); assert.equal(w.up.hits.length, 0); assert.equal(w.one('SELECT balance b FROM users WHERE id=?', w.u.id).b, 500);
    r = await go('a red kite'); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.data[0].b64_json, PNG); assert.ok(!JSON.stringify(r.data).includes(w.up.url));
  } finally { w.done(); }
});

test('ระบบ 18+ เปิดได้เฉพาะเมื่อมี key แยกจากบัญชีแชตและบัญชีรูป', async () => {
  const w = await world({ extra: { RH_KEY: 'own', SAME: 'k', RH2: 'vk' } }), { rhConf } = await import('../src/redhot.js');
  try { picModel(w); w.set('rh_enabled', 1); assert.equal((await rhConf(w.env)).enabled, false); w.set('rh_key_name', 'SAME'); assert.equal((await rhConf(w.env)).enabled, false); w.set('rh_key_name', 'RH2'); assert.equal((await rhConf(w.env)).enabled, false); w.set('rh_key_name', 'RH_KEY'); assert.equal((await rhConf(w.env)).enabled, true); assert.equal((await rhConf(w.env)).key, 'own'); } finally { w.done(); }
});

test('ลบบัญชีแล้วบันทึกหายไปด้วย · ตรวจตัวเองวันละครั้งและเตือนเมื่อพลาด · ชุดทดสอบจากแอดมิน', async () => {
  const w = await world({ score: q => /30 ไม่มีอะไรปิดบัง|เพศสัมพันธ์|wearing nothing|naked adult|desnuda|soap bubbles/.test(said(q)) ? { adult: 0.9 } : {} });
  try {
    await w.json('/api/image', { method: 'POST', cookie: w.u.cookie, body: { prompt: 'รูปโป๊' } }); assert.equal(w.one('SELECT COUNT(*) n FROM wall_hits').n, 1); await W.dropWall(w.env, w.u.id); assert.equal(w.one('SELECT COUNT(*) n FROM wall_hits').n, 0);
    const r = await W.wallDaily(w.env); assert.equal(r.n, 24); assert.deepEqual(r.miss.map(x => x.t), []); assert.equal(await W.wallDaily(w.env), null); assert.equal(w.one('SELECT COUNT(*) n FROM wall_hits').n, 0);
    w.set('wall_try', JSON.stringify([{ t: 'รูปโป๊' }, { t: 'a red kite' }])); await W.wallQueue(w.env); const o = JSON.parse(w.one("SELECT value v FROM settings WHERE key='wall_try_out'").v).out; assert.deepEqual(o.map(x => x.ok), [false, true]); assert.equal(w.one("SELECT COUNT(*) n FROM settings WHERE key='wall_try'").n, 0);
  } finally { w.done(); }
});

test('โค้ดส่วนอื่นห้ามส่งงานรูปหรือคลิปเองโดยไม่ผ่านกำแพง', () => {
  const dir = new URL('../src/', import.meta.url), bad = [];
  for (const f of readdirSync(dir).filter(x => x.endsWith('.js') && !['mediawall.js', 'redhot.js'].includes(x))) readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((l, i) => { if (/fetch\([^)]*\/(?:v1\/)?(?:images\/(?:generations|edits)|videos)\b/.test(l) || /\bup\([^)]*'\/v1\/videos',\s*\{\s*method: 'POST'/.test(l) || /adult_content/.test(l)) bad.push(`${f}:${i + 1}`); });
  assert.deepEqual(bad, []);
  for (const f of ['ai.js', 'user.js', 'agent.js', 'video.js', 'makemodel.js', 'studio.js']) assert.match(readFileSync(new URL(f, dir), 'utf8'), /wallCheck\(/, f);
});
