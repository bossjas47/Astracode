// webhook_box: ที่อยู่ชั่วคราวรับ webhook เก็บทุกไบต์ ส่งซ้ำเข้าโค้ดได้ ลบเองใน 24 ชั่วโมง
import { loadWorker, makeEnv } from './helpers.mjs';
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createHmac } from 'node:crypto';
const W = (await loadWorker()).default; const { webhookBox, hookClean, senderOf } = await import('../src/webhookbox.js');
const setup = async () => { const t = await makeEnv({}), run = (a, o = {}) => webhookBox(a, { env: t.env, who: 'u1', uid: o.uid || 1, files: o.files }), post = (url, body, headers = {}, method = 'POST') => W.fetch(new Request(url, { method, headers, body: method === 'GET' ? undefined : body }), t.env, { waitUntil() {} }); return { t, run, post }; };
const urlOf = r => /https?:\/\/\S+\/in\/[0-9a-f]{24}/.exec(r.result)[0];

test('a box takes a LINE event, keeps every byte, and the signature still fits when it is sent again', async () => {
  const { run, post } = await setup(), a = await run({ action: 'new', sender: 'line' }); assert.ok(a.ok, a.result); assert.match(a.result, /Messaging API channel/); const url = urlOf(a), body = '{"destination":"U1", "events":[{"type":"message","message":{"type":"text","text":"สวัสดี 😀"}}]}', sig = createHmac('sha256', 'shh').update(body).digest('base64');
  const r = await post(url + '/hook?x=1', body, { 'content-type': 'application/json', 'x-line-signature': sig, 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '1.2.3.4' }); assert.equal(r.status, 200); assert.equal(await r.text(), 'ok'); assert.match(r.headers.get('content-security-policy'), /sandbox/);
  const w = await run({ action: 'wait', seconds: 3 }); assert.match(w.result, /from LINE[^]*สวัสดี 😀[^]*HMAC-SHA256\(channel secret/); assert.doesNotMatch(w.result, /1\.2\.3\.4/, 'the address of the sender is not kept'); assert.match((await run({ action: 'list' })).result, /POST \/hook\?x=1 LINE: message text: "สวัสดี 😀"/);
  let got; const files = new Map([['src/index.js', 'export default { async fetch(r) { return new Response("x"); } }']]), LOADER = { get: () => ({ getEntrypoint: () => ({ go: async s => { got = JSON.parse(s); return JSON.stringify({ status: createHmac('sha256', 'shh').update(got.body).digest('base64') === got.headers['x-line-signature'] ? 200 : 401, type: 'text/plain', text: 'fine', ms: 3, cookies: [] }); } }) }) };
  const env = (await setup()).t.env; void env; const { t: t2, run: run2, post: post2 } = await setup(); t2.env.LOADER = LOADER; const u2 = urlOf(await run2({ action: 'new' })); await post2(u2, body, { 'x-line-signature': sig }); const p = await run2({ action: 'replay', path: '/webhook' }, { files }); assert.ok(p.ok, p.result); assert.match(p.result, /answer 200/); assert.equal(got.path, '/webhook'); assert.equal(got.body, body);
});
test('address checks are answered, the answer can be set, and it can never be a web page', async () => {
  const { run, post } = await setup(), url = urlOf(await run({ action: 'new', reply: { status: 201, json: { got: true } } })); const r = await post(url, '{}', {}); assert.equal(r.status, 201); assert.deepEqual(await r.json(), { got: true });
  assert.equal(await (await post(url + '?hub.mode=subscribe&hub.challenge=777', null, {}, 'GET')).text(), '777'); assert.equal(await (await post(url, '{"type":"url_verification","challenge":"abc"}')).text(), 'abc');
  const page = urlOf(await run({ action: 'new', reply: { text: '<h1>Log in</h1>' } })), h = await post(page, 'x'); assert.match(h.headers.get('content-type'), /^text\/plain/); assert.equal(h.headers.get('x-content-type-options'), 'nosniff');
});
test('limits: five boxes, a size, other people cannot read, closing and time delete everything', async () => {
  const { t, run, post } = await setup(), urls = []; for (let i = 0; i < 5; i++) urls.push(urlOf(await run({ action: 'new', name: 'n' + i }))); assert.match((await run({ action: 'new' })).result, /5 boxes are open already/); assert.equal((await post(urls[0], 'x'.repeat(140000))).status, 413); await post(urls[0], Buffer.from([0, 255, 1]));
  assert.equal((await run({ action: 'list', box: urls[0] }, { uid: 2 })).n, 0); const n = t.DB.raw.prepare('SELECT id FROM hook_hits').get().id; assert.equal((await run({ action: 'show', request: n }, { uid: 2 })).ok, false); assert.match((await run({ action: 'show', request: n })).result, /binary, base64\) AP8B/);
  assert.ok((await run({ action: 'close', box: urls[0] })).ok); assert.equal((await post(urls[0], 'x')).status, 410); assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM hook_hits').get().n, 0); await post(urls[1], 'x'); t.DB.raw.exec('UPDATE hook_boxes SET expires=1'); assert.equal((await post(urls[1], 'x')).status, 410); await hookClean(t.env); assert.equal(t.DB.raw.prepare('SELECT (SELECT COUNT(*) FROM hook_hits)+(SELECT COUNT(*) FROM hook_boxes) n').get().n, 0);
});
test('it only sends again to sites of the user, and says where a computer at home is reached', async () => {
  const { run, post } = await setup(), url = urlOf(await run({ action: 'new' })); await post(url, '{"a":1}'); assert.match((await run({ action: 'replay', to: 'http://localhost:3000/webhook' })).result, /on the computer of the user/); assert.match((await run({ action: 'replay', to: 'https://example.com/hook' })).result, /not been confirmed yet/); assert.equal((await run({ action: 'nope', box: url })).ok, false);
  assert.equal(senderOf({ 'x-github-event': 'push' }), 'github'); assert.equal(senderOf({}, { object: 'event', key: 'charge.complete' }), 'omise'); assert.equal(senderOf({}, { a: 1 }), '');
});
