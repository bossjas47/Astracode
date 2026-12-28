// see_page (src/browser.js): เปิดเว็บจริงด้วยเบราว์เซอร์บนเซิร์ฟเวอร์ แล้วให้ AI เห็นรูปหน้าจอ error และข้อความ · เบราว์เซอร์จำลอง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';
import { browserMs, htmlErrors, htmlShot, pageText, runBrowser, seePage } from '../src/browser.js';

const PIC = Buffer.from('fake-jpeg').toString('base64'), view = (v, o = {}) => ({ view: v, url: 'https://shop-zz.dev/', status: 200, load: 1234, errs: [], bad: [], pic: PIC, title: 'Zub Shop', lang: 'th', text: 'Welcome to the shop', tall: v === 'pc' ? 1600 : 2500, h: v === 'pc' ? 800 : 844, wide: v === 'pc' ? 1280 : 390, w: v === 'pc' ? 1280 : 390, n: 12, kb: 340, ...o });
/** เบราว์เซอร์จำลอง: จดโค้ดที่ส่งไป แล้วคืนผลตามที่กำหนด */
function browser(reply) {
  const b = { codes: [], opts: [], closed: [], async script(code, o) { new Function('return (' + code + ')'); b.codes.push(code); b.opts.push(o); const r = typeof reply === 'function' ? reply(code) : reply; return r instanceof Response ? r : new Response(JSON.stringify({ success: true, result: r }), { headers: { 'cf-browser-session-id': 's' + b.codes.length, 'x-browser-ms-used': '1500' } }); }, async closeSession(id) { b.closed.push(id); } }; return b;
}
test('a page opened: facts, errors, text and both pictures; the browser is closed and its time counted', async () => {
  const B = browser([view('pc', { errs: ['cart is not defined'], bad: ['404 https://shop-zz.dev/a.js'] }), view('phone', { wide: 520 })]), t = await makeEnv({ BROWSER: B }), r = await seePage(t.env, { url: 'shop-zz.dev' }, { who: 'u1' });
  assert.ok(r.ok); assert.deepEqual(r.pics.map(p => p.view), ['pc', 'phone']); assert.match(r.result, /Zub Shop\nhttps:\/\/shop-zz\.dev\//); assert.match(r.result, /HTTP 200, loaded in 1\.2 s, 12 files, 340 KB/); assert.match(r.result, /JavaScript errors:\n- cart is not defined/); assert.match(r.result, /Failed requests:\n- 404/); assert.match(r.result, /WIDER than the phone \(520px > 390px\)/); assert.match(r.result, /Welcome to the shop/); assert.match(r.result, /screen=2/);
  assert.deepEqual(B.closed, ['s1']); assert.equal(await browserMs(t.env), 1500); assert.ok(B.codes[0].includes('"https://shop-zz.dev/"')); assert.equal(B.opts[0].library, 'playwright'); assert.match(B.codes[0], /w: d\.clientWidth/, 'innerWidth grows with a page that is too wide, so a phone would never be told');
  await seePage(t.env, { url: 'https://shop-zz.dev', device: 'phone', screen: 3 }, {}); assert.ok(!/"pc":\{/.test(B.codes[1]) && /"screen":3/.test(B.codes[1]));
  assert.match(pageText('https://shop-zz.dev/', [view('pc')], 1, false), /You cannot see pictures with this model/); assert.match(pageText('https://a.dev/', [view('pc', { status: 403 })], 1, true), /may be refusing automated browsers/);
});
test('not opened: private addresses, no browser, over the limit, a site that fails, an address that leads inside', async () => {
  const B = browser([view('pc')]), t = await makeEnv({ BROWSER: B }), bad = async (a, re, o = {}, env = t.env) => { const r = await seePage(env, a, o); assert.equal(r.ok, false); assert.deepEqual(r.pics, []); assert.match(r.result, re); };
  for (const url of ['http://127.0.0.1/', 'http://10.0.0.8/x', 'http://localhost', 'file:///etc/passwd', 'https://me:pw@shop-zz.dev/', 'https://shop-zz.dev:8443/', '']) await bad({ url }, /not a public web address/); assert.equal(B.codes.length, 0);
  await bad({ url: 'https://shop-zz.dev' }, /not available now/, {}, { ...t.env, BROWSER: undefined });
  for (let i = 0; i < 2; i++) assert.ok((await seePage(t.env, { url: 'https://shop-zz.dev' }, { who: 'u9', max: 2 })).ok); await bad({ url: 'https://shop-zz.dev' }, /page limit reached \(2 pages an hour\)/, { who: 'u9', max: 2 });
  await bad({ url: 'https://shop-zz.dev' }, /did not open: net::ERR_NAME_NOT_RESOLVED/, {}, { ...t.env, BROWSER: browser([{ view: 'pc', err: 'page.goto: net::ERR_NAME_NOT_RESOLVED' }]) }); await bad({ url: 'https://shop-zz.dev' }, /did not open: too many/, {}, { ...t.env, BROWSER: browser(new Response(JSON.stringify({ success: false, errors: [{ message: 'too many browsers' }] }), { status: 429 })) });
  await bad({ url: 'https://shop-zz.dev' }, /leads to one that is not public/, {}, { ...t.env, BROWSER: browser([view('pc', { url: 'http://169.254.169.254/latest' })]) });
  t.DB.raw.prepare("INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run('br_ms:' + new Date().toISOString().slice(0, 7), String(21 * 3600e3)); await bad({ url: 'https://shop-zz.dev' }, /used its time for this month/);
});
test('the page the AI just wrote: errors come back, noise and a broken browser do not', async () => {
  const run = async (reply, html = '<script>x()</script>') => { const t = await makeEnv({ BROWSER: browser(reply) }); return htmlErrors(t.env, html); };
  assert.deepEqual(await run({ errs: ['x is not defined (line 1)', 'Failed to fetch', 'WebGL not supported'] }), ['x is not defined (line 1)']); assert.deepEqual(await run({ errs: [] }), []); assert.equal(await run(new Response('{}', { status: 503 })), null);
  const t = await makeEnv({ BROWSER: browser({ pic: PIC }) }); assert.ok(await htmlShot(t.env, '<h1>a</h1>', { width: 800, height: 600 })); assert.match((await runBrowser({ ...t.env, BROWSER: { script: async () => { throw new Error('gone'); } } }, 'async () => 1')).error, /gone/);
});
const put = (res, o) => res.write('data: ' + JSON.stringify(o) + '\n\n'), end = (res, why) => { put(res, { choices: [{ delta: {}, finish_reason: why }], usage: { prompt_tokens: 10, completion_tokens: 5 } }); res.end('data: [DONE]\n\n'); };
test('Chat: the model opens a page and gets the pictures after the tool result; a model that cannot see gets the text', async () => {
  for (const vision of [1, 0]) {
    let n = 0; const fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); if (!n++) { put(res, { choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'see_page', arguments: '{"url":"https://shop-zz.dev"}' } }] } }] }); return end(res, 'tool_calls'); } put(res, { choices: [{ delta: { content: 'ok' } }] }); end(res, 'stop'); });
    const B = browser([view('pc'), view('phone')]), t = await makeEnv({ K: 'k', BROWSER: B }), u = await t.user(), m = addModel(t.DB, { name: 'C', base_url: fm.url }), plan = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6 }), db = t.DB.raw; await t.json('/api/version'); db.prepare("UPDATE models SET tools='on', vision=? WHERE id=?").run(vision, m.id); db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
    const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'look at shop-zz.dev' } })); await Promise.all(t.ctx.pending); assert.ok(ev.find(e => e.done)); assert.ok(fm.hits[0].body.tools.some(x => x.function.name === 'see_page'));
    const l = fm.hits[1].body.messages, at = l.findIndex(x => x.role === 'tool'); assert.match(l[at].content, /Zub Shop/); const after = l.slice(at + 1), pics = after.flatMap(x => Array.isArray(x.content) ? x.content : []).filter(p => p.type === 'image_url'); assert.equal(pics.length, vision ? 2 : 0);
    if (vision) { assert.equal(after.at(-1).role, 'user'); assert.ok(pics[0].image_url.url.startsWith('data:image/jpeg;base64,')); } else assert.match(l[at].content, /cannot see pictures/); const s = ev.filter(e => e.step?.k === 'see').at(-1).step; assert.equal(s.st, 'ok'); assert.match(s.q, /shop-zz\.dev/);
  }
  const t = await makeEnv({ K: 'k' }), fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); put(res, { choices: [{ delta: { content: 'ok' } }] }); end(res, 'stop'); }), u = await t.user({ balance: 20 }), m = addModel(t.DB, { name: 'C', base_url: fm.url }); await t.json('/api/version'); t.DB.raw.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id);
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'x' } })); assert.ok(!(fm.hits[0].body.tools || []).some(x => x.function.name === 'see_page'), 'no browser on this server: no tool');
});
