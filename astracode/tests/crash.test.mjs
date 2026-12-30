// คำขอที่ถูกทิ้งกลางทาง (ลูกค้าปิดหน้า) ต้องไม่ทำให้คำขอถัดไปล้ม และเรื่องที่หลุดถึงชั้นนอกสุดต้องตอบเป็นหน้าของเรา
// 30 ธ.ค. 2569: promise ที่เก็บไว้ระดับโมดูลให้หลายคำขอรอร่วมกัน = คนแรกหายไป ทุกคำขอหลังจากนั้นเห็น "Worker threw exception"
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { loadWorker, makeDB, makeEnv } from './helpers.mjs';
import { ensureCols, ensureSubs, once, schemaOnce } from '../src/core.js';
import { ensureFb, ensureImgTable } from '../src/ai.js'; import { ensureConnectors } from '../src/connectors.js'; import { ensureVideos } from '../src/video.js';
import { seats } from '../src/searchbot.js'; import { crashPage } from '../src/crash.js';

const gone = new Promise(() => {}), mute = { bind: () => mute, first: () => gone, all: () => gone, run: () => gone };
const lost = db => ({ raw: db.raw, prepare: () => mute, batch: () => gone }); // ฐานข้อมูลเดียวกัน แต่คำขอนี้ถูกยกเลิกแล้ว ไม่มีคำตอบกลับมาอีก
const soon = (p, what, ms = 3000) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('ค้าง: ' + what)), ms); })]).finally(() => clearTimeout(t)); };

test('งานเตรียมฐานข้อมูล: คำขอแรกหายไปกลางทาง คำขอถัดไปทำเองจนเสร็จ และครั้งต่อไปไม่ทำซ้ำ', async () => {
  let made = 0; const all = { ensureCols, ensureSubs, ensureImgTable, ensureFb, ensureConnectors, ensureVideos, schemaOnce: e => schemaOnce(e, 'ทดสอบ', 'v1', async () => { made++; await e.DB.prepare('SELECT 1').run().catch(() => {}); }) };
  for (const [name, f] of Object.entries(all)) {
    const db = makeDB(); let asked = 0; const env = { DB: { ...db, prepare: q => { asked++; return db.prepare(q); }, batch: l => { asked++; return db.batch(l); } } };
    f({ DB: lost(db) }); await soon(f(env), name); assert.ok(asked > 0, name); asked = 0; await soon(f(env), name); assert.equal(asked, 0, name + ' ครั้งที่สองไม่ถามฐานข้อมูล');
  }
  assert.equal(made, 1);
});
test('once: ล้มแล้วไม่จำว่าเสร็จ และฐานข้อมูลคนละก้อนไม่ปนกัน', async () => {
  const a = { DB: makeDB() }, b = { DB: makeDB() }; let n = 0; const f = async () => { if (++n === 1) throw new Error('พัง'); };
  await assert.rejects(once(a, 'x', f), /พัง/); await once(a, 'x', f); await once(a, 'x', f); assert.equal(n, 2); await once(b, 'x', f); assert.equal(n, 3); await once(a, 'y', f); assert.equal(n, 4);
});
test('ทั้งเว็บ: ลูกค้าคนแรกของ isolate ปิดหน้าไปก่อน คนถัดไปยังใช้ได้ทุกทาง', async () => {
  for (const path of ['/api/version', '/api/pricing', '/v1/models', '/s/no-such-shop/', '/a/abcdefgh1234', '/w/none', '/api/gallery']) {
    const t = await makeEnv(); t.worker.default.fetch(new Request('https://t.test' + path), { ...t.env, DB: lost(t.DB) }, { waitUntil() {} });
    const r = await soon(t.call(path), path); assert.notEqual(r.status, 500, path);
  }
});
test('เลขเวอร์ชันของไฟล์หน้าเว็บ: คำขอที่หายไปไม่ทำให้หน้าถัดไปค้าง', async () => {
  globalThis.HTMLRewriter = class { l = []; on(q, h) { this.l.push([q.startsWith('script') ? 'src' : 'href', h]); return this; } transform(res) { const { l } = this; return new Response(new ReadableStream({ async start(c) { let t = await res.text(); for (const [a, h] of l) for (const m of [...t.matchAll(new RegExp(`${a}="([^"]+\\.(?:js|css))"`, 'g'))]) { let v = m[1]; await h.element({ getAttribute: () => v, setAttribute: (_, x) => { v = x; } }); t = t.replace(m[0], `${a}="${v}"`); } c.enqueue(new TextEncoder().encode(t)); c.close(); } })); } };
  try {
    const { versioned } = await loadWorker(), url = new URL('https://t.test/chat'), html = () => new Response('<script src="/app.js"></script><link rel="stylesheet" href="/style.css">', { headers: { 'content-type': 'text/html' } }), env = f => ({ VERSION: 'cafe0123456789', ASSETS: { fetch: f } });
    versioned(html(), '/chat', url, env(() => gone)).text(); let n = 0; const good = env(async () => { n++; return new Response(null, { headers: { etag: '"0123456789abcdef"' } }); });
    assert.equal(await soon(versioned(html(), '/chat', url, good).text(), 'หน้าเว็บ'), '<script src="/app.js?v=0123456789"></script><link rel="stylesheet" href="/style.css?v=0123456789">'); assert.equal(n, 2);
    await versioned(html(), '/chat', url, good).text(); assert.equal(n, 2, 'รู้แล้วไม่ถามอีก');
  } finally { delete globalThis.HTMLRewriter; }
});
test('ที่นั่งจำกัด: คนที่หายไปไม่คืนที่นั่ง คนถัดไปได้เมื่อครบเวลา ไม่เกินจำนวน และรอไม่เกินที่บอก', async () => {
  const take = seats(1, 120); await take(); const t0 = Date.now(), b = await soon(take(), 'ที่นั่งของคนที่หายไป'); assert.ok(Date.now() - t0 >= 100); assert.equal(await take(Date.now() + 30), null, 'หมดเวลารอ');
  b.end = Date.now() + 70; const t1 = Date.now(); const c = await take(); assert.ok(Date.now() - t1 >= 60, 'เว้นช่วงตามที่ตั้ง'); c.end = 0; const t2 = Date.now(); await take(); assert.ok(Date.now() - t2 < 40);
  const two = seats(2, 5000); let now = 0, top = 0; await Promise.all(Array.from({ length: 9 }, async () => { const s = await two(); top = Math.max(top, ++now); await new Promise(r => setTimeout(r, 15)); now--; s.end = 0; })); assert.equal(top, 2);
});

const boom = db => ({ ...db, prepare: q => { if (/schema_ver/.test(q)) throw new Error('D1_ERROR: near "รหัสลับของลูกค้า": syntax error'); return db.prepare(q); } });
test('หลุดถึงชั้นนอกสุด: หน้าเว็บได้หน้าที่กดลองใหม่ได้ โปรแกรมได้ JSON ของมัน ไม่ใช่หน้า error ของ Cloudflare', async () => {
  const t = await makeEnv(); t.env.DB = boom(t.DB); const html = { accept: 'text/html,application/xhtml+xml', 'accept-language': 'th-TH,th;q=0.9,en;q=0.8' };
  const api = await t.json('/api/me'); assert.equal(api.status, 500); assert.deepEqual(api.data, { error: 'เซิร์ฟเวอร์ผิดพลาด' }); assert.match(api.res.headers.get('content-type'), /json/);
  const v1 = await t.json('/v1/models'); assert.equal(v1.status, 500); assert.equal(v1.data.error.type, 'api_error'); assert.equal(v1.data.type, 'error'); assert.equal(v1.data.error.message, 'Internal server error.'); assert.equal(v1.res.headers.get('access-control-allow-origin'), '*');
  const a = await t.call('/s/somchai-shop/menu', { headers: html }), page = await a.text(); assert.equal(a.status, 500); assert.match(a.headers.get('content-type'), /text\/html/); assert.equal(a.headers.get('cache-control'), 'no-store'); assert.match(page, /<html lang="th">/); assert.match(page, /<h1>เปิดหน้านี้ไม่สำเร็จ<\/h1>/); assert.match(page, /<a class="go" href="">ลองใหม่<\/a>/); assert.match(page, /This page did not open/); assert.doesNotMatch(page, /Kyber|\/status|<script|somchai/, 'เว็บของลูกค้าไม่มีชื่อหรือลิงก์ของเรา');
  const b = await t.call('/dex/gallery', { headers: { ...html, 'accept-language': 'en-US' } }), en = await b.text(); assert.match(en, /<html lang="en">/); assert.match(en, /<h1>This page did not open<\/h1>/); assert.match(en, /href="\/status">See system status/); assert.match(en, /เปิดหน้านี้ไม่สำเร็จ/);
  const f = await t.call('/api/dex/item/5/preview', { headers: html }), frame = await f.text(); assert.match(f.headers.get('content-type'), /text\/html/, 'กรอบดูตัวอย่างไม่ขึ้นเป็น JSON'); assert.match(frame, /ลองใหม่/); assert.doesNotMatch(frame, /\/status/); assert.equal(f.headers.get('x-frame-options'), null);
  const c = await t.call('/w/x.js', { headers: { accept: '*/*' } }); assert.equal(c.status, 500); assert.match(c.headers.get('content-type'), /text\/plain/); assert.ok((await c.text()).length < 80);
  assert.match(a.headers.get('content-security-policy'), /default-src 'none'/); assert.ok(!/https?:\/\//.test(crashPage('/chat', 'th')), 'ไม่เรียกไฟล์จากที่อื่น');
});
test('หลังบ้านเห็นเรื่องที่ล้ม: ไม่มีลิงก์ลับและข้อความของลูกค้าในบันทึก และเรื่องเดิมไม่จดซ้ำรัว ๆ', async () => {
  const t = await makeEnv(); t.env.DB = boom(t.DB); for (const p of ['/a/TOPSECRETLINK99', '/a/TOPSECRETLINK99', '/api/me', '/api/me', '/api/chats/77']) await t.call(p); await Promise.all(t.ctx.pending);
  const rows = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='crash' ORDER BY id").all().map(r => r.detail); assert.deepEqual(rows, ['/a · Error: D1_ERROR: near "…": syntax error', '/api/me · Error: D1_ERROR: near "…": syntax error', '/api/chats · Error: D1_ERROR: near "…": syntax error']);
  t.env.DB = t.DB; const u = await t.user(); t.env.DB = { ...t.DB, prepare: q => { if (/FROM chats/.test(q)) throw new TypeError('ล้มข้างใน'); return t.DB.prepare(q); } }; const r = await t.json('/api/chats/5', { cookie: u.cookie }); await Promise.all(t.ctx.pending); assert.equal(r.status, 500); assert.deepEqual(r.data, { error: 'เซิร์ฟเวอร์ผิดพลาด' });
});
test('โค้ดเซิร์ฟเวอร์: ไม่มีที่ไหนเก็บ promise ระดับโมดูลไว้ให้คำขออื่นรอ', () => {
  const dir = new URL('../src/', import.meta.url), bad = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) fs.readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((line, i) => {
    if (/^(?:export )?(?:const|let|function|async function)\b/.test(line) && /\|\|= *(?:\(?async\b|env\.|fetch\(|import\(|new Promise|\w+\(env\b)|\.set\([\w. ]+, *(?:\(?async\b|env\.\w+\.|fetch\(|new Promise|p\))/.test(line)) bad.push(`${f}:${i + 1}`);
  });
  assert.deepEqual(bad, [], 'ใช้ once() ใน src/core.js หรือจำเฉพาะค่าที่ทำเสร็จแล้ว');
});
