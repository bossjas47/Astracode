// โลโก้ของเว็บที่ค้นเจอ (/logo/<โดเมน>): หาไอคอน ถอดรูป ย่อเป็นแผ่นจัตุรัส เก็บใน R2 และส่งแบบปลอดภัย
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { makeEnv, fakeWeb } from './helpers.mjs';
import * as L from '../src/sitelogo.js';
import { crc32 } from '../src/zipkit.js';

const u32 = n => Uint8Array.of(n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255), cat = (...l) => { const o = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };
const chunk = (t, b) => { const d = cat(new TextEncoder().encode(t), b); return cat(u32(b.length), d, u32(crc32(d))); };
// PNG แบบใดก็ได้: rows = ไบต์ของแต่ละแถว (ไม่รวมตัวกรอง)
const png = (w, h, bit, ct, rows, extra = [], lace = 0) => cat(Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', cat(u32(w), u32(h), Uint8Array.of(bit, ct, 0, 0, lace))), ...extra, chunk('IDAT', new Uint8Array(deflateSync(cat(...rows.map(r => cat(Uint8Array.of(0), Uint8Array.from(r))))))), chunk('IEND', new Uint8Array()));
const solid = (w, h, [r, g, b, a = 255], hole = () => false) => ({ w, h, d: Uint8Array.from({ length: w * h * 4 }, (_, i) => { const p = i >> 2, x = p % w, y = p / w | 0; return hole(x, y) ? 0 : [r, g, b, a][i % 4]; }) });
const at = (p, x, y) => [...p.d.subarray((y * p.w + x) * 4, (y * p.w + x) * 4 + 4)];
const bucket = () => { const m = new Map(); return { m, async get(k) { const o = m.get(k); return o ? { body: o.b, httpMetadata: o.httpMetadata, customMetadata: o.customMetadata } : null; }, async put(k, b, o) { m.set(k, { b, ...o }); } }; };

test('ชื่อเว็บ: รับเฉพาะโดเมนสาธารณะ และรู้จักเว็บแม่', () => {
  for (const [a, b] of [['WWW.Example-Shop.com', 'example-shop.com'], ['docs.python.org', 'docs.python.org'], ['ร้านเรา.ไทย', 'xn--q3ctb2dc6fwc.xn--o3cw4h'], ['a.co.th', 'a.co.th']]) assert.equal(L.cleanHost(a), b, a);
  for (const x of ['', 'localhost', '127.0.0.1', '10.0.0.8', '[::1]', '0x7f.1', '2130706433', 'printer.local', 'db.internal', 'shop.test', 'a', 'a.com:8080', 'user@a.com', 'a.com/../b', 'a b.com', '%', 'x'.repeat(120) + '.com']) assert.equal(L.cleanHost(x), '', x);
  assert.equal(L.parentHost('docs.example.com'), 'example.com'); assert.equal(L.parentHost('www2.ku.ac.th'), 'ku.ac.th'); assert.equal(L.parentHost('ku.ac.th'), ''); assert.equal(L.parentHost('example.com'), ''); assert.equal(L.parentHost('a.b.example.co.uk'), 'b.example.co.uk');
  assert.equal(L.parentHost('myshop.github.io'), '', 'เว็บที่ฝากไว้กับที่อื่นต้องไม่ได้โลโก้ของที่ฝาก');
});

test('ไอคอนที่หน้าแรกประกาศ: เรียงตัวที่คมพอมาก่อน รับ data: และข้ามที่ไม่ใช่ไอคอน', () => {
  const l = L.iconLinks(`<link rel="stylesheet" href="/icon.css"><!-- <link rel="icon" href="/old.png"> --><link rel="shortcut icon" href=/favicon.ico><link href="/i-32x32.png?v=2&amp;x=1" sizes="32x32" rel='icon'><link rel="apple-touch-icon" href="//cdn.example.com/touch.png"><link rel="icon" type="image/svg+xml" href="logo.svg"><link rel="mask-icon" href="/mask.svg"><link rel="icon" href="data:,"><link rel="icon" sizes="192x192" href="/i192.png">`, 'https://www.example.com/th/');
  assert.deepEqual(l.map(x => x.url), ['https://cdn.example.com/touch.png', 'https://www.example.com/i192.png', 'https://www.example.com/th/logo.svg', 'https://www.example.com/favicon.ico', 'https://www.example.com/i-32x32.png?v=2&x=1']);
  assert.equal(L.iconLinks('<link rel="icon" href="data:image/svg+xml,%3Csvg/%3E">', 'https://a.com/')[0].svg, true);
  assert.equal(L.iconLinks('<link rel="icon" href="javascript:alert(1)"><link rel="icon" href="file:///etc/passwd">', 'https://a.com/').length, 0);
});

test('หน้าแรกที่มีไว้ส่งต่ออย่างเดียว: ตามไปหน้าจริงในเว็บเดียวกันหนึ่งขั้น ไม่ตามไปเว็บอื่น', async () => {
  const n = L.nextPage, at = 'https://school.example.com/'; assert.equal(n('<META HTTP-EQUIV="Refresh" CONTENT="0;URL=https://www.school.example.com/home/">', at), 'https://www.school.example.com/home/'); assert.equal(n("<meta http-equiv=refresh content='0;url=/webnew'>", at), at + 'webnew');
  assert.equal(n('<script>location.href = "/excise"</script><html>', at), at + 'excise'); assert.equal(n("<script type='text/javascript'>window.location.replace('th/index.php');</script>", at), at + 'th/index.php'); assert.equal(n('<meta http-equiv="refresh" content="0;url=http://web.school.example.com/">', at), 'https://web.school.example.com/');
  for (const x of ['<meta http-equiv="refresh" content="600">', '<meta http-equiv="refresh" content="0;url=https://other.example.org/">', '<meta http-equiv="refresh" content="0;url=https://evilschool.example.com/">', '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">', '<script>if (small) location.href = "/m"</script>', `<meta http-equiv="refresh" content="5;url=${at}">`, '<p>refresh</p>']) assert.equal(n(x, at), '', x);
  const icon = await L.writePng(solid(64, 64, [9, 120, 9])), web = fakeWeb({ 'https://school.example.com/': () => new Response('<meta http-equiv="refresh" content="0;url=/home/">'), 'https://school.example.com/home/': () => new Response('<link rel="icon" sizes="64x64" href="mark.png">'), 'https://school.example.com/home/mark.png': () => new Response(icon), 'https://ring.example.com/': () => new Response('<meta http-equiv="refresh" content="0;url=/b">'), 'https://ring.example.com/b': () => new Response('<meta http-equiv="refresh" content="0;url=/c">'), 'https://ring.example.com/c': () => new Response('<link rel="icon" href="/x.png">') });
  try { assert.equal((await L.findLogo('school.example.com')).src, 'https://school.example.com/home/mark.png'); await L.findLogo('ring.example.com'); assert.ok(!web.urls().includes('https://ring.example.com/c'), 'ตามแค่ขั้นเดียว'); } finally { web.end(); }
});
test('หน้าเว็บประกาศไอคอนไว้หลายไฟล์แต่ตัวแรก ๆ เปิดไม่ได้: ลองตัวที่เหลือจนเจอ · ได้โลโก้แล้วไม่ขอเพิ่ม', async () => {
  const icon = await L.writePng(solid(64, 64, [9, 9, 120])), small = await L.writePng(solid(32, 32, [120, 9, 9])), touch = [58, 80, 120, 152, 180, 167].map(n => `<link rel="apple-touch-icon" sizes="${n}x${n}" href="/i-${n}.png">`).join('');
  const web = fakeWeb({ 'https://tv.example.com/': () => new Response(`${touch}<link rel="icon" href="/logo.png">`), 'https://tv.example.com/logo.png': () => new Response(icon), 'https://shop.example.com/': () => new Response([16, 24, 32, 40, 41, 42].map(n => `<link rel="icon" sizes="${n}x${n}" href="/s-${n}.png">`).join('')), ...Object.fromEntries([40, 41, 42, 32].map(n => [`https://shop.example.com/s-${n}.png`, () => new Response(small)])) });
  try { assert.equal((await L.findLogo('tv.example.com')).src, 'https://tv.example.com/logo.png'); const n = web.hits.length; assert.equal((await L.findLogo('shop.example.com')).w, 32); assert.ok(!web.urls().slice(n).some(u => /s-(?:16|24)\.png/.test(u)), 'มีโลโก้แล้ว ไม่ไล่ขอไฟล์ที่เหลือ'); } finally { web.end(); }
});
test('หน้าเว็บหรือไฟล์ที่จงใจทำให้อ่านช้า: จบในเสี้ยววินาที และไม่คลายไฟล์เกินขนาดรูป', async () => {
  const n = 700 * 1024, fast = (name, f) => { const t = performance.now(), r = f(); assert.ok(performance.now() - t < 1500, `${name} ${Math.round(performance.now() - t)} ms`); return r; };
  for (const x of ['<link ', '<!--', '<link rel=icon href=/1>', '<link rel=icon ']) fast('ไอคอน ' + x, () => L.iconLinks(x.repeat(n / x.length), 'https://a.example.com/'));
  for (const x of ['<meta ', '<script ', '<script>location ', '<meta http-equiv=refresh ']) fast('ส่งต่อ ' + x, () => L.nextPage(x.repeat(n / x.length), 'https://a.example.com/'));
  assert.equal(fast('ความเห็นว่างเรียงกัน', () => L.kindOf(new TextEncoder().encode('<!---->'.repeat(400) + '<p>'))), ''); assert.equal(L.kindOf(new TextEncoder().encode('<!-- a --><!-- b --><svg xmlns="http://www.w3.org/2000/svg"></svg>')), 'svg');
  assert.deepEqual(L.iconLinks('<!--[if IE]><link rel="icon" href="/ie.ico"><![endif]--><!--[if !IE]><!--><link rel="icon" href="/a.png"><!--<![endif]-->', 'https://a.example.com/').map(x => x.url), ['https://a.example.com/a.png']);
  // PNG 16×16 ที่ข้อมูลข้างในคลายออกได้ 64 MB
  const small = await L.writePng(solid(16, 16, [1, 2, 3])), big = new Uint8Array(await new Response(new Blob([new Uint8Array(64e6)]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), at = small.findIndex((_, i) => small[i] === 73 && small[i + 1] === 68 && small[i + 2] === 65 && small[i + 3] === 84) - 4;
  const bomb = new Uint8Array(at + 12 + big.length + 12); bomb.set(small.subarray(0, at)); new DataView(bomb.buffer).setUint32(at, big.length); bomb.set([73, 68, 65, 84], at + 4); bomb.set(big, at + 8); bomb.set(small.subarray(-12), at + 12 + big.length);
  const was = process.memoryUsage().arrayBuffers, p = await L.readPng(bomb); assert.equal(p.w, 16); assert.ok(process.memoryUsage().arrayBuffers - was < 40e6, 'หยุดเมื่อได้ครบขนาดรูป'); bomb[24] = 255; assert.equal(await L.readPng(bomb), null, 'บิตต่อสีที่ไม่มีจริง');
});
test('PNG ทุกแบบสี: จริง มีจานสี เทา 16 บิต ตัวกรองแถว และจุดโปร่งใส', async () => {
  const p = await L.readPng(png(2, 1, 8, 6, [[255, 0, 0, 255, 0, 0, 255, 128]])); assert.deepEqual(at(p, 0, 0), [255, 0, 0, 255]); assert.deepEqual(at(p, 1, 0), [0, 0, 255, 128]);
  const pal = await L.readPng(png(4, 1, 2, 3, [[0b00011011]], [chunk('PLTE', Uint8Array.of(1, 2, 3, 10, 20, 30, 40, 50, 60, 70, 80, 90)), chunk('tRNS', Uint8Array.of(255, 0))])); assert.deepEqual([0, 1, 2, 3].map(x => at(pal, x, 0)), [[1, 2, 3, 255], [10, 20, 30, 0], [40, 50, 60, 255], [70, 80, 90, 255]]);
  const g = await L.readPng(png(8, 1, 1, 0, [[0b10000001]])); assert.equal(at(g, 0, 0)[0], 255); assert.equal(at(g, 1, 0)[0], 0); assert.equal(at(g, 7, 0)[3], 255);
  const deep = await L.readPng(png(1, 1, 16, 2, [[200, 1, 100, 1, 50, 1]])); assert.deepEqual(at(deep, 0, 0), [200, 100, 50, 255]);
  const key = await L.readPng(png(2, 1, 8, 2, [[9, 8, 7, 1, 2, 3]], [chunk('tRNS', Uint8Array.of(0, 9, 0, 8, 0, 7))])); assert.equal(at(key, 0, 0)[3], 0); assert.equal(at(key, 1, 0)[3], 255);
  assert.equal(await L.readPng(png(2, 1, 8, 6, [[0, 0, 0, 0, 0, 0, 0, 0]], [], 1)), null, 'แบบสานแถวไม่ถอดเอง');
  // เขียนแล้วอ่านกลับได้ภาพเดิม (ผ่านตัวกรองแถวทั้งสามแบบ)
  const src = { w: 40, h: 30, d: Uint8Array.from({ length: 4800 }, (_, i) => (i * 7 + (i >> 5) * 13) & 255) }, back = await L.readPng(await L.writePng(src)); assert.equal(back.w, 40); assert.deepEqual(back.d, src.d);
});

test('ICO: เลือกรูปใหญ่สุดในไฟล์ ทั้งแบบ 32 บิต 24 บิต และมีจานสีกับหน้ากาก', async () => {
  const le = (n, b) => Array.from({ length: b }, (_, i) => n >>> 8 * i & 255);
  const dib = (s, bit, pal, rows, mask) => Uint8Array.from([...le(40, 4), ...le(s, 4), ...le(s * 2, 4), 1, 0, ...le(bit, 2), ...le(0, 24), ...pal, ...rows, ...mask]);
  const ico = (...l) => { let off = 6 + l.length * 16; const head = [0, 0, 1, 0, l.length, 0]; for (const { s, bit, b } of l) { head.push(s, s, 0, 0, 1, 0, ...le(bit, 2), ...le(b.length, 4), ...le(off, 4)); off += b.length; } return cat(Uint8Array.from(head), ...l.map(x => x.b)); };
  const small = dib(2, 32, [], Array(4).fill([1, 1, 1, 255]).flat(), Array(8).fill(0)), big = dib(4, 24, [], Array(4).fill([...Array(4).fill([30, 20, 10]).flat()]).flat(), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x80, 0, 0, 0]);
  const r = await L.readIco(ico({ s: 2, bit: 32, b: small }, { s: 4, bit: 24, b: big })); assert.equal(r.w, 4); assert.deepEqual(at(r, 1, 0), [10, 20, 30, 255]); assert.equal(at(r, 0, 0)[3], 0, 'แถวล่างสุดในไฟล์คือแถวบนสุดของภาพ และบิตหน้ากาก = โปร่งใส');
  const one = await L.readIco(ico({ s: 2, bit: 1, b: dib(2, 1, [0, 0, 0, 0, 255, 255, 255, 0], [0x40, 0, 0, 0, 0x80, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0]) })); assert.equal(at(one, 0, 0)[0], 255); assert.equal(at(one, 1, 0)[0], 0);
  const inside = await L.readIco(ico({ s: 0, bit: 32, b: await L.writePng(solid(12, 12, [5, 6, 7])) })); assert.deepEqual(at(inside, 3, 3), [5, 6, 7, 255]);
  assert.equal(await L.readIco(Uint8Array.of(0, 0, 1, 0, 9, 0, 1, 1, 0, 0, 1, 0, 1, 0, 255, 255, 255, 255, 1, 1, 1, 1)), null, 'ไฟล์โกหกขนาด: ไม่พัง');
});

test('แผ่นโลโก้: ตัดขอบใส เต็มแผ่นเมื่อทึบ เว้นขอบเมื่อลอย ย่อไม่เกิน 128 และรองพื้นเข้มให้โลโก้ขาว', async () => {
  const pad = L.trim(solid(100, 100, [200, 0, 0], (x, y) => x < 40 || x >= 60 || y < 40 || y >= 60)); assert.ok(pad.w <= 22 && pad.w >= 20, `ขอบใสถูกตัด (${pad.w})`);
  const full = L.square(solid(64, 64, [10, 20, 30])); assert.equal(full.w, 64); const wide = L.square(solid(60, 20, [10, 20, 30])); assert.equal(wide.w, 72); assert.equal(wide.h, 72); assert.equal(at(wide, 0, 0)[3], 0); assert.deepEqual(at(wide, 36, 36), [10, 20, 30, 255]);
  const s = L.shrink(solid(512, 256, [90, 80, 70])); assert.deepEqual([s.w, s.h], [128, 64]); assert.deepEqual(at(s, 5, 5), [90, 80, 70, 255]);
  const white = L.ground(L.square(solid(40, 40, [255, 255, 255], (x, y) => x > 8 && y > 8))); assert.deepEqual(at(white, 0, 0), [32, 32, 32, 255]); const ink = L.square(solid(40, 40, [20, 20, 20], (x, y) => x > 8 && y > 8)); assert.equal(L.ground(ink), ink);
  assert.equal(L.ground(solid(20, 20, [0, 0, 0, 0])), null, 'รูปว่างใช้ไม่ได้'); assert.equal(L.trim(solid(20, 20, [0, 0, 0, 0])), null);
  const u = await L.useIcon(await L.writePng(solid(300, 300, [0, 90, 200]))); assert.equal(u.type, 'image/png'); const o = await L.readPng(u.b); assert.deepEqual([o.w, o.h], [128, 128]);
  assert.equal(await L.useIcon(new TextEncoder().encode('<!doctype html><html><body>not found</body></html>')), null);
});

test('SVG: ตัดสคริปต์กับลิงก์ออก ไม่เปลี่ยนสีตามโหมดมืด จัดลงกรอบจัตุรัส และรองพื้นให้ลายเส้นขาว', () => {
  const s = L.safeSvg('<?xml version="1.0"?><!-- c --><svg viewBox="0 0 100 50" width="1em" onload="alert(1)"><script>alert(2)</script><foreignObject><b>x</b></foreignObject><style>@media (prefers-color-scheme: dark){path{fill:#fff}}</style><a href="https://evil.example/x"><path onclick=go() fill="#c00" d="M0 0h9v9z"/></a><image xlink:href="https://evil.example/t.png"/></svg>');
  assert.doesNotMatch(s, /script|alert|foreignObject|onload|onclick|evil|prefers-color-scheme/); assert.match(s, /^<svg viewBox="-10 -35 120 120"/); assert.match(s, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/); assert.doesNotMatch(s, /width="1em"/);
  assert.match(L.safeSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#0a0"/><path fill="#fff" d="M0 0h1"/></svg>'), /^<svg viewBox="0 0 10 10"/, 'มีพื้นทึบอยู่แล้ว ไม่ต้องเว้นขอบ');
  assert.match(L.safeSvg('<svg width="24" height="24"><path fill="white" d="M0 0h1"/></svg>'), /background:#202020/); assert.doesNotMatch(L.safeSvg('<svg width="24" height="24"><path d="M0 0h1"/><path fill="#fff" d="M0 0h1"/></svg>'), /background/);
  assert.equal(L.safeSvg('<!DOCTYPE svg [<!ENTITY a "b">]><svg>&a;</svg>'), ''); assert.equal(L.safeSvg('<svg viewBox="0 0 1 1"><path d="M0'), '', 'ไฟล์ขาดกลางทาง');
  assert.equal(L.kindOf(new TextEncoder().encode('\n<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "x" "y">\n<svg xmlns="a"></svg>')), 'svg'); assert.equal(L.kindOf(new TextEncoder().encode('<!doctype html><html><svg></svg></html>')), '');
});

test('/logo/<โดเมน>: ไปเอามาครั้งเดียว เก็บไว้ใช้ต่อ และส่งพร้อมหัวที่กันการรัน', async () => {
  const S = bucket(), t = await makeEnv({ SLIPS: S }), icon = await L.writePng(solid(180, 180, [200, 30, 30]));
  const web = fakeWeb({ 'https://news.example.org/': '<html><link rel="apple-touch-icon" href="/t.png"></html>', 'https://news.example.org/t.png': () => new Response(icon, { headers: { 'content-type': 'image/png' } }) });
  try {
    const [a, b] = await Promise.all([t.call('/logo/news.example.org?only'), t.call('/logo/www.NEWS.example.org?only')]); assert.equal(a.status, 200); assert.equal(b.status, 200); assert.equal(a.headers.get('content-type'), 'image/png');
    assert.match(a.headers.get('content-security-policy'), /default-src 'none'.*sandbox/); assert.equal(a.headers.get('x-content-type-options'), 'nosniff'); assert.match(a.headers.get('cache-control'), /max-age=604800/); assert.equal((await L.readPng(new Uint8Array(await a.arrayBuffer()))).w, 128);
    assert.ok(web.hits.filter(h => h.url.endsWith('/t.png')).length <= 2, 'ขอพร้อมกันสองคน ต่างคนต่างไปเอา'); assert.equal(t.ctx.pending.length, 2, 'คนขอเปลี่ยนหน้าไปแล้วก็ยังเก็บให้เสร็จ'); assert.match(web.hits[0].ua, /bot/i, 'บอกตัวตนเป็นบอตตรง ๆ');
    const n = web.hits.length; assert.equal((await t.call('/logo/news.example.org')).status, 200); assert.equal(web.hits.length, n, 'ครั้งต่อไปใช้ของที่เก็บไว้');
    S.m.get('logo/news.example.org').customMetadata.at = String(Date.now() - 40 * 864e5); t.ctx.pending.length = 0; assert.equal((await t.call('/logo/news.example.org')).status, 200); await Promise.all(t.ctx.pending); assert.ok(web.hits.length > n, 'ครบเดือนแล้วไปเอาใหม่ข้างหลัง'); assert.ok(Date.now() - S.m.get('logo/news.example.org').customMetadata.at < 60e3);
  } finally { web.end(); }
});

test('/logo/<โดเมน>: คนแรกเปลี่ยนหน้าไปกลางทาง คนถัดไปต้องไม่ค้างตาม', async () => {
  const S = bucket(), t = await makeEnv({ SLIPS: S }), icon = await L.writePng(solid(64, 64, [9, 9, 120])); let n = 0;
  const web = fakeWeb({ 'https://left.example.org/': () => (n++ ? new Response('<link rel="icon" sizes="64x64" href="/i.png">') : new Promise(() => {})), 'https://left.example.org/i.png': () => new Response(icon) });
  try {
    t.call('/logo/left.example.org?only'); for (let i = 0; i < 100 && !n; i++) await new Promise(r => setTimeout(r, 10)); assert.equal(n, 1);
    const r = await Promise.race([t.call('/logo/left.example.org?only'), new Promise(r => setTimeout(() => r(null), 3000))]); assert.equal(r?.status, 200, 'งานของคนแรกไม่มีวันจบ คนที่สองต้องได้โลโก้');
    // ครบกำหนดแล้วมีคนขอพร้อมกันหลายคน: ทุกคนได้ของเดิมทันที และไปเอาใหม่แค่ครั้งเดียว
    S.m.get('logo/left.example.org').customMetadata.at = '1'; const was = n; const all = await Promise.all([1, 2, 3].map(() => t.call('/logo/left.example.org?only'))); assert.deepEqual(all.map(x => x.status), [200, 200, 200]); await Promise.all(t.ctx.pending.slice(2)); assert.equal(n, was + 1);
  } finally { web.end(); }
});

test('/logo/<โดเมน>?kept: ที่อยู่ที่ AI เขียนเองได้เฉพาะโลโก้ที่เก็บไว้แล้ว ระบบไม่ไปเปิดเว็บนั้น (กันหน้าเว็บที่หลอก AI ให้ส่งข้อมูลลูกค้าออกทางชื่อเว็บ)', async () => {
  const S = bucket(), t = await makeEnv({ SLIPS: S }), icon = await L.writePng(solid(64, 64, [9, 9, 120])), web = fakeWeb({ 'https://known.dev/': '<link rel="icon" sizes="64x64" href="/i.png">', 'https://known.dev/i.png': () => new Response(icon) });
  try {
    const miss = await t.call('/logo/my-secret.evil.dev?only&kept'); assert.equal(miss.status, 204); assert.match(miss.headers.get('cache-control'), /max-age=300/); assert.equal((await t.call('/logo/known.dev?only&kept')).status, 204); assert.equal(web.hits.length, 0, 'ไม่แตะเว็บใดเลย'); assert.match(await (await t.call('/logo/my-secret.evil.dev?kept')).text(), />M<\/text>/, 'ในสไลด์กับไฟล์ Word ได้แผ่นตัวอักษรแทน');
    const S2 = web.hits.length; await t.call('/logo/svelte.dev?only&kept'); assert.ok(web.hits.length > S2, 'เว็บในรายชื่อที่ตายตัวไปเอามาได้'); const S3 = web.hits.length; await t.call('/logo/www.youtube.com?only&kept'); assert.ok(web.hits.length > S3); const S4 = web.hits.length; await t.call('/logo/my-secret.svelte.dev?only&kept'); assert.equal(web.hits.length, S4, 'ชื่อย่อยที่แต่งขึ้นไม่ได้อยู่ในรายชื่อ');
    assert.equal((await t.call('/logo/known.dev?only')).status, 200); const n = web.hits.length; assert.equal((await t.call('/logo/known.dev?only&kept')).status, 200, 'เก็บแล้วใช้ได้'); assert.equal(web.hits.length, n);
  } finally { web.end(); }
});
test('/logo/<โดเมน>: ไม่มีโลโก้ได้ 204 สำหรับหน้าของเรา และแผ่นตัวอักษรสำหรับที่อื่น จำไว้ไม่ไปรบกวนซ้ำ', async () => {
  const S = bucket(), t = await makeEnv({ SLIPS: S }), web = fakeWeb({ 'https://www.plain.co.th/': '<html><title>x</title></html>' });
  try {
    const r = await t.call('/logo/plain.co.th?only'); assert.equal(r.status, 204); assert.match(r.headers.get('cache-control'), /max-age=3600/); const n = web.hits.length; assert.ok(n >= 3 && n <= 6, `ลองไม่กี่ที่อยู่ (${n})`);
    const l = await t.call('/logo/plain.co.th'); assert.equal(l.headers.get('content-type'), 'image/svg+xml'); assert.match(await l.text(), />P<\/text>/); assert.equal((await t.call('/logo/plain.co.th?png')).status, 204); assert.equal(web.hits.length, n, 'หาไม่เจอจำไว้ 3 วัน');
    for (const bad of ['/logo/', '/logo/localhost', '/logo/10.0.0.1', '/logo/%', '/logo/a.com/../../api/me']) assert.equal((await t.call(bad)).status, bad.includes('..') ? (await t.call(bad)).status : 204, bad); assert.equal(web.hits.length, n);
    assert.equal((await t.call('/logo/plain.co.th', { method: 'POST' })).status, 405); assert.equal(await (await t.call('/logo/kyber.hypatir.dev?only')).text(), 'asset', 'เว็บเราเองใช้ไอคอนของเรา ไม่ยิงหาตัวเอง');
  } finally { web.end(); }
});

test('/logo/<โดเมน>: เว็บย่อยใช้โลโก้ของเว็บแม่ · SVG ไม่ส่งให้แอปที่อ่านไม่ได้ · มีเพดานต่อคนสำหรับเว็บใหม่', async () => {
  const S = bucket(), t = await makeEnv({ SLIPS: S }), icon = await L.writePng(solid(64, 64, [1, 99, 1]));
  const web = fakeWeb({ 'https://docs.mother.example.net/': '<html></html>', 'https://mother.example.net/': '<link rel="icon" sizes="64x64" href="/i.png">', 'https://mother.example.net/i.png': () => new Response(icon), 'https://vector.org/': '<link rel="icon" type="image/svg+xml" href="/v.svg">', 'https://vector.org/v.svg': [200, 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><circle r="4" cx="4" cy="4" fill="red"/></svg>'] });
  try {
    assert.equal((await t.call('/logo/docs.mother.example.net?only')).headers.get('content-type'), 'image/png');
    const v = await t.call('/logo/vector.org?only'); assert.equal(v.headers.get('content-type'), 'image/svg+xml'); assert.equal((await t.call('/logo/vector.org?png')).status, 204);
    t.DB.raw.prepare('INSERT INTO rate (key,n,reset) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET n=excluded.n, reset=excluded.reset').run('logo:local', 5000, Date.now() + 3600e3); const n = web.hits.length;
    assert.equal((await t.call('/logo/another-site.com?only')).status, 204); assert.equal(web.hits.length, n, 'เกินเพดาน: ไม่ยิงออก'); assert.equal((await t.call('/logo/vector.org?only')).status, 200, 'ของที่เก็บไว้แล้วยังได้');
  } finally { web.end(); }
});

test('/logo/<โดเมน>: ครบกำหนดแล้วเว็บต้นทางล่ม โลโก้เดิมที่ดีอยู่ต้องไม่หาย และค่อยลองใหม่อีก 3 วัน', async () => {
  const S = bucket(), t = await makeEnv({ SLIPS: S }), icon = await L.writePng(solid(64, 64, [9, 9, 120])); let up = true;
  const web = fakeWeb({ 'https://down.example.org/': () => new Response(up ? '<link rel="icon" sizes="64x64" href="/i.png">' : '', { status: up ? 200 : 503 }), 'https://down.example.org/i.png': () => (up ? new Response(icon) : new Response('', { status: 503 })) });
  try {
    assert.equal((await t.call('/logo/down.example.org?only')).status, 200); const o = S.m.get('logo/down.example.org'), size = new Uint8Array(o.b).length; up = false; o.customMetadata.at = String(Date.now() - 40 * 864e5); t.ctx.pending.length = 0;
    assert.equal((await t.call('/logo/down.example.org?only')).status, 200); await Promise.all(t.ctx.pending); const n = S.m.get('logo/down.example.org'); assert.equal(n.customMetadata.none, undefined); assert.equal(new Uint8Array(n.b).length, size); assert.equal(n.httpMetadata.contentType, 'image/png');
    const left = 30 * 864e5 - (Date.now() - +n.customMetadata.at); assert.ok(left > 2.9 * 864e5 && left < 3.1 * 864e5, `ลองใหม่อีกราว 3 วัน (${left / 864e5})`); assert.equal((await t.call('/logo/down.example.org?only')).status, 200);
  } finally { web.end(); }
});

test('โลโก้สำรองของเว็บที่ปิดประตูให้บอต: ได้ทันทีไม่ต้องรอเว็บนั้น เว็บย่อยได้ด้วย และเปลี่ยนเป็นของเว็บเองเมื่อไปเอามาได้', async () => {
  const host = [...L.HELD].find(h => !L.parentHost(h)), S = bucket(), t = await makeEnv({ SLIPS: S }), icon = await L.writePng(solid(64, 64, [9, 9, 120])); let open = false; const asked = []; t.env.ASSETS = { fetch: async r => { asked.push(new URL(r.url).pathname); return new Response('spare'); } };
  const web = fakeWeb({ [`https://${host}/`]: () => (open ? new Response('<link rel="icon" sizes="64x64" href="/i.png">') : new Promise(() => {})), [`https://${host}/i.png`]: () => (open ? new Response(icon) : new Response('', { status: 403 })) });
  try {
    const r = await Promise.race([t.call(`/logo/${host}?only`), new Promise(z => setTimeout(() => z(null), 2000))]); assert.equal(r?.status, 200, 'ไม่รอเว็บที่ไม่ตอบ'); assert.equal(await r.text(), 'spare'); assert.equal(r.headers.get('content-type'), 'image/png'); assert.match(r.headers.get('cache-control'), /max-age=86400/); assert.equal(asked.at(-1), `/img/site/${host}.png`);
    const n = web.hits.length; assert.equal(await (await t.call(`/logo/not-in-any-list.${host}?only&kept`)).text(), 'spare', 'เว็บย่อยได้โลโก้สำรองของเว็บแม่'); assert.equal(web.hits.length, n, '?kept ไม่เปิดเว็บ');
    S.m.set(`logo/${host}`, { b: new Uint8Array(), httpMetadata: { contentType: 'text/plain' }, customMetadata: { at: String(Date.now()), none: '1' } }); for (const q of ['?only', '?png', '']) assert.equal(await (await t.call(`/logo/${host}${q}`)).text(), 'spare', 'เคยไปเอาแล้วไม่ได้' + q);
    S.m.set(`logo/${host}`, { b: icon, httpMetadata: { contentType: 'image/png' }, customMetadata: { at: String(Date.now()) } }); assert.equal((await (await t.call(`/logo/${host}?only`)).arrayBuffer()).byteLength, icon.length, 'ของเว็บเองมาก่อนของสำรอง');
  } finally { open = true; web.end(); }
});

test('ไฟล์โลโก้สำรอง: ครบทุกเว็บในรายชื่อ เปิดได้ เล็ก และบอกที่มา', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), dir = new URL('../public/img/site/', import.meta.url), files = readdirSync(dir).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)), src = readFileSync(new URL('sources.txt', dir), 'utf8');
  assert.deepEqual(files.sort(), [...L.HELD].sort()); let sum = 0;
  for (const h of files) { const b = new Uint8Array(readFileSync(new URL(h + '.png', dir))), p = await L.readPng(b); assert.equal(L.cleanHost(h), h); assert.ok(p && p.w === p.h && p.w >= 16 && p.w <= 128, `${h} ${p?.w}x${p?.h}`); assert.ok(b.length < 9e3, `${h} ${b.length} ไบต์`); assert.ok(src.includes(`\n${h}\t`), `ที่มาของ ${h}`); sum += b.length; }
  assert.ok(sum < 800e3, `รวม ${sum} ไบต์`);
});

test('ไอคอนที่ไม่ใช่โลโก้ของเว็บนั้นไม่ถูกหยิบมา: ของเครื่องมือทำเว็บ เพจโซเชียลที่เว็บส่งต่อไป และจุดใสนับคนเข้า', async () => {
  const icon = await L.writePng(solid(64, 64, [9, 9, 120])), other = await L.writePng(solid(64, 64, [120, 9, 9])), stock = await L.writePng(solid(32, 32, [1, 200, 90])); L.STOCK.add(`${stock.length}-${crc32(stock).toString(36)}`);
  const from = (url, body) => () => Object.defineProperty(new Response(body), 'url', { value: url }), page = links => () => new Response(links), gif = Uint8Array.of(...new TextEncoder().encode('GIF89a'), 1, 0, 1, 0, 128, 0, 0, 0, 0, 0, 255, 255, 255, 33, 249, 4, 1, 0, 0, 0, 0, 44, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 68, 1, 0, 59);
  const web = fakeWeb({
    'https://blog.maker.example.org/': page('<link rel="icon" sizes="192x192" href="/wp-includes/images/w-logo-blue-white-bg.png">'), 'https://blog.maker.example.org/wp-includes/images/w-logo-blue-white-bg.png': () => new Response(other), 'https://maker.example.org/': page('<link rel="icon" sizes="64x64" href="/own.png">'), 'https://maker.example.org/own.png': () => new Response(icon),
    'https://starter.example.net/': page('<title>x</title>'), 'https://starter.example.net/favicon.ico': () => new Response(stock),
    'https://shop.example.net/': from('https://www.facebook.com/shopexample', '<link rel="icon" sizes="64x64" href="https://static.xx.fbcdn.net/f.png">'), 'https://static.xx.fbcdn.net/f.png': () => new Response(other), 'https://shop.example.net/favicon.ico': from('https://www.facebook.com/favicon.ico', other),
    'https://count.example.net/': page('<link rel="icon" sizes="64x64" href="/dot.gif">'), 'https://count.example.net/dot.gif': () => new Response(gif),
  });
  try {
    assert.equal((await L.findLogo('blog.maker.example.org')).src, 'https://maker.example.org/own.png', 'ข้ามโลโก้ WordPress ไปใช้ของเว็บแม่');
    for (const h of ['starter.example.net', 'shop.example.net', 'count.example.net']) assert.equal(await L.findLogo(h), null, h + ' เจอแต่รูปที่ไม่ใช่โลโก้ของเว็บ');
    assert.equal(await L.findLogo('nobody.example.net'), undefined, 'เว็บไม่ตอบเลย');
  } finally { web.end(); }
});

test('/logo/<โดเมน>: ของที่เก็บด้วยวิธีเก่าไปเอาใหม่เมื่อมีคนขอ เจอแต่ไอคอนตั้งต้น = เลิกใช้ของเดิม เจอหน้ากันบอต = ใช้ของเดิมต่อ', async () => {
  const S = bucket(), t = await makeEnv({ SLIPS: S }), icon = await L.writePng(solid(64, 64, [9, 9, 120])), put = (h, m) => S.m.set('logo/' + h, { b: icon, httpMetadata: { contentType: 'image/png' }, customMetadata: { at: String(Date.now()), ...m } }), ask = h => t.call(`/logo/${h}?only`);
  const web = fakeWeb({ 'https://wp.example.net/': () => new Response('<link rel="icon" sizes="192x192" href="/wp-includes/images/w-logo-blue-white-bg.png">'), 'https://guard.example.net/': () => new Response('<title>Checking</title>'), 'https://now.example.net/': () => new Response('<title>x</title>') });
  try {
    put('wp.example.net', {}); const r = await ask('wp.example.net'); assert.equal(r.status, 200, 'ส่งของเดิมไปก่อน'); assert.match(r.headers.get('cache-control'), /max-age=600,/, 'แต่ไม่ให้เบราว์เซอร์จำนาน');
    put('guard.example.net', {}); await ask('guard.example.net'); await Promise.all(t.ctx.pending);
    assert.equal(S.m.get('logo/wp.example.net').customMetadata.none, '1'); assert.equal((await ask('wp.example.net')).status, 204);
    const kept = S.m.get('logo/guard.example.net').customMetadata; assert.ok(!kept.none && kept.v); assert.match((await ask('guard.example.net')).headers.get('cache-control'), /max-age=604800,/);
    const n = web.hits.length; put('now.example.net', { v: '2' }); assert.equal((await ask('now.example.net')).status, 200); assert.equal(web.hits.length, n, 'ของรุ่นนี้ที่ยังไม่ครบกำหนด ไม่ต้องไปเอาใหม่');
    put('now.example.net', { v: '2', none: '1' }); await t.DB.raw.exec('DELETE FROM rate'); assert.equal((await ask('now.example.net')).status, 204); await Promise.all(t.ctx.pending); assert.ok(web.hits.length > n, 'เว็บที่เคยหาไม่เจอ ลองใหม่เมื่อมีทางหาเพิ่ม');
  } finally { web.end(); }
});

test('/logo/<โดเมน>?png (แอปมือถือ): เว็บที่โลโก้หลักเป็น SVG ได้ไอคอนแบบจุดภาพของเว็บเดียวกัน เก็บแยกกันและไม่ปนกับที่หน้าเว็บใช้', async () => {
  const S = bucket(), t = await makeEnv({ SLIPS: S }), icon = await L.writePng(solid(32, 32, [20, 20, 160])), svg = [200, 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><circle r="4" cx="4" cy="4" fill="red"/></svg>'], page = '<link rel="icon" type="image/svg+xml" href="/v.svg"><link rel="icon" sizes="32x32" href="/small.png">';
  const web = fakeWeb({ 'https://both.example.org/': page, 'https://both.example.org/v.svg': svg, 'https://both.example.org/small.png': () => new Response(icon), 'https://first.example.org/': page, 'https://first.example.org/v.svg': svg, 'https://first.example.org/small.png': () => new Response(icon), 'https://onlyvec.example.org/': page, 'https://onlyvec.example.org/v.svg': svg });
  const type = async p => { const r = await t.call(p); return r.status === 200 ? r.headers.get('content-type') : r.status; };
  try {
    assert.equal(await type('/logo/both.example.org?only'), 'image/svg+xml'); assert.equal(await type('/logo/both.example.org?png'), 'image/png'); const n = web.hits.length;
    assert.equal(await type('/logo/both.example.org?png'), 'image/png'); assert.equal(await type('/logo/both.example.org?only'), 'image/svg+xml', 'หน้าเว็บยังได้ตัวคมเหมือนเดิม'); assert.equal(web.hits.length, n, 'ครั้งต่อไปใช้ของที่เก็บไว้');
    assert.equal(await type('/logo/first.example.org?png'), 'image/png', 'แอปเป็นคนแรกที่ถาม'); assert.equal(await type('/logo/first.example.org?only'), 'image/svg+xml'); assert.deepEqual([...S.m.keys()].filter(k => k.includes('first')).sort(), ['logo/first.example.org', 'logo/first.example.org@png']);
    assert.equal(await type('/logo/onlyvec.example.org?png'), 204); const m = web.hits.length; assert.equal(await type('/logo/onlyvec.example.org?png'), 204); assert.equal(web.hits.length, m, 'จำไว้ว่าไม่มี'); assert.equal(await type('/logo/onlyvec.example.org?only'), 'image/svg+xml');
    assert.equal(await type('/logo/sub.both.example.org?png'), 'image/png', 'เว็บย่อยใช้ของเว็บแม่'); S.m.delete('logo/both.example.org@png'); const k = web.hits.length; assert.equal(await type('/logo/both.example.org?png&kept'), 204); assert.equal(web.hits.length, k, 'ที่อยู่ที่ AI เขียน: ไม่เปิดเว็บ');
  } finally { web.end(); }
});

test('/logo/<โดเมน>: หน่วยงานย่อยที่ไม่ตอบ ได้โลโก้ของเว็บแม่ที่เก็บไว้แล้ว โดยไม่เปิดเว็บเพิ่มเมื่อเป็นที่อยู่ที่ AI เขียน', async () => {
  const S = bucket(), t = await makeEnv({ SLIPS: S }), icon = await L.writePng(solid(64, 64, [9, 9, 120])), web = fakeWeb({}), at = String(Date.now()), size = async p => (await (await t.call(p)).arrayBuffer()).byteLength;
  S.m.set('logo/uni.example.net', { b: icon, httpMetadata: { contentType: 'image/png' }, customMetadata: { at, v: '2' } }); S.m.set('logo/vector.example.net', { b: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'), httpMetadata: { contentType: 'image/svg+xml' }, customMetadata: { at, v: '2' } });
  try {
    assert.equal(await size('/logo/law.uni.example.net?only&kept'), icon.length); assert.equal(web.hits.length, 0, 'ที่อยู่ที่ AI เขียน: ไม่เปิดเว็บ'); assert.equal(await size('/logo/a.b.uni.example.net?only'), icon.length); assert.equal(await size('/logo/a.b.uni.example.net'), icon.length, 'ครั้งถัดไปที่จำว่าไม่มี');
    assert.equal((await t.call('/logo/x.vector.example.net?png')).status, 204, 'แอปมือถืออ่าน SVG ไม่ได้'); assert.equal((await t.call('/logo/other.example.net?only')).status, 204);
  } finally { web.end(); }
});
