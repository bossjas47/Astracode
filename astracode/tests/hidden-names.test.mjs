// ชื่อผู้ให้บริการโมเดลต้องไม่อยู่ใน repo (สาธารณะ) ไม่อยู่บนหน้าเว็บ และไม่อยู่ในสิ่งที่ลูกค้าได้รับ
// เก็บเฉพาะค่าแฮชของชื่อ (tests/names.mjs) · ชื่อจริงอยู่ใน settings.providers ของ production เท่านั้น
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { hiddenIn } from './names.mjs';
import { cleanMedia, maskNames, parseProviders, providers } from '../src/provider.js';
import { upstreamBadRequest } from '../src/api.js';
import { makeEnv, addModel } from './helpers.mjs';

const ROOT = new URL('../..', import.meta.url).pathname, SKIP = /(^|\/)(node_modules|\.git|\.claude|dist|build|tools|searchbrands\.js|cm\.js|fb\.js|node-[\w-]+\.js|package-lock\.json)$/, TEXT = /\.(m?js|cjs|json|html|css|md|yml|yaml|sql|py|sh|txt|tsx?|toml|jsonc)$/;
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => { const p = join(d, e.name); return SKIP.test(p) || e.isSymbolicLink() ? [] : e.isDirectory() ? walk(p) : TEXT.test(p) && statSync(p).size < 3e6 ? [p] : []; });

test('no supplier name in the code, the pages, the tests or the documents', () => {
  const files = walk(ROOT); assert.ok(files.length > 300, 'reads the whole repo: ' + files.length);
  assert.deepEqual(files.filter(f => hiddenIn(readFileSync(f, 'utf8')).length).map(f => f.slice(ROOT.length)), []);
});

const P = parseProviders(JSON.stringify({ main: 'mainsup', api: 'https://api.mainsup.test/', hosts: { mainsup: 'mainsup.test', sidesup: 'sidesup.test' }, names: ['main sup'] }));
test('texts shown to customers: names and addresses become a neutral word', () => {
  assert.equal(P.api, 'https://api.mainsup.test');
  assert.equal(maskNames('Mainsup AI: image could not be decoded', P), 'upstream: image could not be decoded');
  assert.equal(maskNames('see https://docs.api.mainsup.test/errors#x for help', P), 'see upstream for help');
  assert.equal(maskNames('MAIN SUP is busy, ask sidesup', P), 'upstream is busy, ask upstream');
  assert.equal(maskNames('nothing here', P), 'nothing here'); assert.equal(maskNames('mainsup', parseProviders('')), 'mainsup');
  assert.equal(parseProviders('{bad').api, ''); assert.equal(parseProviders('{"api":"http://plain.test"}').api, '', 'https only');
});

const enc = new TextEncoder(), join2 = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const be = n => new Uint8Array([n >>> 24, n >>> 16, n >>> 8, n]), box = (t, body) => join2(be(body.length + 8), enc.encode(t), body), has = (b, s) => Buffer.from(b).toString('latin1').toLowerCase().includes(s);
test('files: tags that carry the name are blanked, picture and sound bytes stay as they are', () => {
  const pix = enc.encode('mainsup inside the picture data'), mp4 = join2(box('ftyp', enc.encode('isom0000')), box('moov', box('udta', enc.encode('©too Mainsup.test Studio'))), box('mdat', pix));
  const a = cleanMedia(mp4.buffer, P); assert.equal(a.hit, 1); assert.equal(a.left, false); assert.equal(a.bytes.length, mp4.length);
  assert.ok(!has(a.bytes.slice(0, mp4.length - pix.length), 'mainsup')); assert.deepEqual(a.bytes.slice(-pix.length), pix);
  const c2pa = cleanMedia(join2(box('ftyp', enc.encode('isom0000')), box('uuid', enc.encode('signed by mainsup'))).buffer, P);
  assert.equal(c2pa.hit, 0); assert.equal(c2pa.left, true, 'the certificate that says a file was made by AI is never changed, only reported'); assert.ok(has(c2pa.bytes, 'mainsup'));
  const chunk = (t, body) => join2(be(body.length), enc.encode(t), body, be(0)), png = join2(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('tEXt', enc.encode('Software\0Mainsup')), chunk('IDAT', enc.encode('mainsup')), chunk('IEND', new Uint8Array()));
  const p = cleanMedia(png.buffer, P); assert.equal(p.hit, 1); assert.equal(Buffer.from(p.bytes).toString('latin1').match(/mainsup/gi).length, 1, 'only the picture data keeps its bytes'); assert.notDeepEqual(p.bytes.slice(8 + 8 + 16, 8 + 8 + 20), be(0), 'new check number');
  const none = cleanMedia(mp4.buffer, parseProviders('')); assert.equal(none.hit, 0); assert.deepEqual(none.bytes, mp4);
  assert.equal(cleanMedia(new Uint8Array([1, 2, 3]).buffer, P).hit, 0);
});

test('a supplier error on /v1 reaches the customer without the name, also on the first request', async () => {
  const t = await makeEnv({ K: 'sk' }), real = globalThis.fetch, { newKey } = await import('./names.mjs'); addModel(t.DB, { name: 'M', base_url: 'https://api.mainsup.test/v1' });
  const u = await t.user({ balance: 50 }), key = await newKey(t, u);
  globalThis.fetch = async (url, o) => (String(url).startsWith('https://api.mainsup.test') ? new Response(JSON.stringify({ error: { message: 'Mainsup AI: field x is wrong, see https://mainsup.test/docs' } }), { status: 400 }) : real(url, o));
  try {
    const r = await t.call('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: { model: 'm', messages: [{ role: 'user', content: 'hi' }] } }), body = await r.text();
    assert.equal(r.status, 400, body); assert.doesNotMatch(body + JSON.stringify([...r.headers]), /mainsup/i); assert.match(body, /field x is wrong/);
  } finally { globalThis.fetch = real; }
  await providers(t.env); assert.doesNotMatch(upstreamBadRequest('upstream 400: {"error":{"message":"Mainsup AI: no"}}'), /mainsup/i);
});
