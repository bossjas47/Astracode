// หน้าตัวอย่างทำงานเหมือนเว็บจริง (ส่วนที่ไม่ต้องใช้เบราว์เซอร์): เซิร์ฟเวอร์พาหน้าในกรอบกลับมาที่กรอบเปล่า · หาไฟล์ของหน้าจากที่อยู่ · ที่เก็บแทน localStorage
// ของจริงในเบราว์เซอร์อยู่ที่ tests/preview.e2e.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { makeEnv, addPlan } from './helpers.mjs';
import { STORAGE_SHIM, intoHead, pageStore, storeShim } from '../src/pagefiles.js';
const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), PAGE = read('preview.html'), APP = read('app.js');
const INSIDE = { 'sec-fetch-dest': 'iframe', 'sec-fetch-site': 'cross-site' }, OURS = { 'sec-fetch-dest': 'iframe', 'sec-fetch-site': 'same-origin' };

test('a page inside a preview that moves to one of our addresses comes back to the empty frame, and never reaches a real page or the API', async () => {
  const t = await makeEnv({ ASSETS: { fetch: async r => new Response('asset ' + new URL(r.url).pathname, { headers: { 'content-type': 'text/html' } }) } }), u = await t.user();
  const to = async (path, opt) => { const r = await t.call(path, opt); return [r.status, r.headers.get('location')]; };
  assert.deepEqual(await to('/about.html?id=3', { headers: INSIDE }), [303, '/preview/about.html?id=3']); assert.deepEqual(await to('/', { headers: INSIDE }), [303, '/preview/']); assert.deepEqual(await to('/chat', { headers: { ...INSIDE, 'sec-fetch-site': 'none' } }), [303, '/preview/chat']);
  assert.deepEqual(await to('//evil.example/x', { headers: INSIDE }), [303, '/preview//evil.example/x'], 'stays on our site'); assert.equal((await t.call('/about', { headers: INSIDE })).headers.get('cache-control'), 'no-store', 'the same address opened normally must not be sent here');
  // ฟอร์มหรือสคริปต์ของหน้าตัวอย่างสั่งงานบัญชีลูกค้าไม่ได้ แม้คุกกี้จะติดมา
  assert.deepEqual(await to('/api/projects', { method: 'POST', body: { name: 'x' }, cookie: u.cookie, headers: INSIDE }), [303, '/preview/api/projects#kyber-post']); assert.equal((await t.json('/api/projects', { cookie: u.cookie })).data.length, 0); assert.deepEqual(await to('/preview/api/order?a=1', { method: 'POST', body: {}, headers: INSIDE }), [303, '/preview/api/order?a=1#kyber-post']);
  // กรอบที่เว็บเราเปิดเอง คำขอปกติ และเบราว์เซอร์เก่าที่ไม่บอกว่าเป็นกรอบ: เหมือนเดิม
  for (const headers of [OURS, {}, { 'sec-fetch-dest': 'document', 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-dest': 'empty', 'sec-fetch-site': 'cross-site' }]) assert.doesNotMatch(String((await t.call('/about', { headers })).headers.get('location')), /preview/);
  // ที่แสดงในกรอบได้เองอยู่แล้ว: เว็บที่เผยแพร่ บอทของร้าน ลิงก์แชร์ งานตัวอย่างหน้าแรก
  for (const p of ['/s/tea-shop/menu.html', '/w/abcdefgh', '/a/abcdefgh12/raw', '/showcase/tea', '/preview', '/preview.html', '/preview/x.html', '/node-runner', '/api/artifacts/frame', '/download/desktop/latest.yml', '/logo/a.example']) assert.doesNotMatch(String((await t.call(p, { headers: INSIDE })).headers.get('location')), /^\/preview/, p);
});

test('the empty frame answers at every address below /preview/, only as a page; the frame of an Artifact needs no sign-in and keeps the rules of a shared page', async () => {
  const t = await makeEnv({ ASSETS: { fetch: async r => new Response('asset ' + new URL(r.url).pathname, { headers: { 'content-type': 'text/html' } }) } });
  for (const p of ['/preview', '/preview.html', '/preview/', '/preview/shop/cart.html?x=1']) { const r = await t.call(p, { headers: INSIDE }), csp = r.headers.get('content-security-policy'); assert.equal(r.status, 200, p); assert.equal(await r.text(), 'asset /preview'); assert.match(csp, /frame-ancestors 'self'; sandbox allow-scripts allow-modals allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads$/); assert.doesNotMatch(csp, /allow-same-origin|allow-top/); }
  for (const d of ['image', 'script', 'empty', 'style']) assert.equal((await t.call('/preview/logo.png', { headers: { 'sec-fetch-dest': d } })).status, 404, d + ': a file that is not in the project');
  const f = await t.call('/api/artifacts/frame', { headers: INSIDE }), csp = f.headers.get('content-security-policy'); assert.equal(f.status, 200); assert.equal(await f.text(), 'asset /preview'); assert.match(csp, /form-action 'none'/); assert.doesNotMatch(csp, /allow-same-origin|allow-top/); assert.equal((await t.call('/api/artifacts')).status, 401, 'the rest of the Artifacts still needs sign-in');
});

test('folders of a project that carry the name of one of our own framed addresses keep the /preview/ address', async () => {
  const { FRAMED } = await import('../src/worker.js'), skip = vm.runInNewContext(/\/\^\(\?:s\|w\|[^/]+\/[^/]*\/(?=\.test\(at\))/.exec(PAGE)?.[0] || /if \(!art && !(\/.+?\/)\.test\(at\)\)/.exec(PAGE)[1]);
  const names = [...new Set(FRAMED.source.match(/[a-z0-9]+(?:-[a-z]+)*/gi))].filter(n => [`/${n}/x`, `/${n}`, `/${n}/abc/raw`, `/${n}/artifacts/frame`].some(p => FRAMED.test(p))); assert.ok(names.length >= 13, names.join());
  for (const n of names) assert.ok(skip.test(n + '/x') && skip.test(n), n); for (const n of ['shop/x', 'about.html', '', 'story/1', 'sale', 'app/index.html']) assert.ok(!skip.test(n), n);
});

test('storage for sandboxed pages: works like the real one; pages in our frames carry it to the next page, published sites never touch window.name', () => {
  assert.ok(PAGE.includes(pageStore.toString()), 'public/preview.html holds a copy of pageStore (src/pagefiles.js): change both'); for (const k of [0, 1]) assert.ok(!storeShim(k).includes('\n'), 'one line: line numbers in the customer\'s errors stay right'); assert.equal(STORAGE_SHIM, storeShim(false));
  const load = (name, keep, real, top) => { // sandbox: อ่าน localStorage / cookie ของจริงแล้วเกิดข้อผิดพลาด
    const on = {}, later = [], w = { name, performance: { now: () => 0 }, setTimeout: f => later.push(f), addEventListener: (k, f) => { on[k] = f; }, document: {} }, no = () => { throw new Error('sandboxed'); }; w.window = w; w.parent = top ? w : {};
    if (real) Object.assign(w, { localStorage: { getItem: () => null }, sessionStorage: {}, document: { cookie: '' } }); else { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(w, k, { configurable: true, get: no }); Object.defineProperty(w.document, 'cookie', { configurable: true, get: no, set: no }); }
    vm.runInNewContext(/^<script>([\s\S]*)<\/script>$/.exec(storeShim(keep))[1], vm.createContext(w)); return { w, on, flush: () => { for (const f of later.splice(0)) f(); } };
  };
  const a = load('', 1), L = a.w.localStorage; L.setItem('note-1', 'a'); L.setItem(5, 7); L.score = 12; a.w.document.cookie = 'who=Mint; path=/'; a.w.document.cookie = 'old=1'; a.w.document.cookie = 'old=; expires=Thu, 01 Jan 2020 00:00:00 GMT';
  assert.deepEqual([L.getItem('note-1'), L.getItem(5), L.score, L.getItem('none'), L.length, Object.keys(L).join(), 'score' in L, JSON.stringify(L)], ['a', '7', '12', null, 3, 'note-1,5,score', true, '{"note-1":"a","5":"7","score":"12"}']); a.flush();
  const b = load(a.w.name, 1); assert.deepEqual([b.w.localStorage.getItem('note-1'), b.w.localStorage.score, b.w.document.cookie], ['a', '12', 'who=Mint'], 'the next page finds it'); b.w.localStorage.clear(); b.w.document.cookie = 'who=; max-age=0'; b.on.pagehide(); assert.equal(b.w.name, '');
  const p = load(a.w.name, 0); assert.equal(p.w.localStorage.getItem('note-1'), null); p.w.localStorage.setItem('x', 1); p.flush(); assert.deepEqual([p.w.name, Object.keys(p.on).length], [a.w.name, 0], 'a published page neither reads nor writes the name'); const o = load(a.w.name, 1, false, true); o.w.localStorage.setItem('x', 1); o.flush(); assert.deepEqual([o.w.localStorage.getItem('note-1'), o.w.name], [null, a.w.name], 'nor does any page that owns its tab: other sites opened there could read it');
  const n = load('mapFrame', 1); n.w.localStorage.setItem('x', 1); n.flush(); assert.equal(n.w.name, 'mapFrame', 'a name the page chose itself stays'); const r = load('kyber:{"localStorage":{"a":"1"}}', 1, true); assert.deepEqual([Object.keys(r.on).length, r.w.name], [0, 'kyber:{"localStorage":{"a":"1"}}'], 'real storage works, or another copy is there already: leave it alone'); assert.equal(load('kyber:{broken', 1).w.localStorage.length, 0);
});

test('scripts we add never come before the doctype, and a <header> is not the <head>', () => {
  assert.equal(intoHead('<!doctype html><html><head lang="x"><title>a</title>', 'S'), '<!doctype html><html><head lang="x">S<title>a</title>'); assert.equal(intoHead('<!DOCTYPE html>\n<html lang="th"><body><header>a</header>', 'S'), '<!DOCTYPE html>\n<html lang="th">S<body><header>a</header>'); assert.equal(intoHead('<!doctype html><title>a</title>', '$&'), '<!doctype html>$&<title>a</title>'); assert.equal(intoHead('<h1>a</h1>', 'S'), 'S<h1>a</h1>');
});

test('the page of an address: file names, folders and .html left out are found; a missing page, a form and an endless reload are told to the customer and the AI', async () => {
  const cut = APP.slice(APP.indexOf('const FRAME_BOX ='), APP.indexOf('/** ใช้กับกรอบที่มีหน้าเดียว')), make = vm.runInNewContext(`(L4, esc, setTimeout) => { ${cut}; return { frameFeed, frameURL }; }`)((th, en) => en, s => String(s), setTimeout);
  assert.deepEqual(['index.html', 'shop/index.html', 'about us.html', undefined].map(make.frameURL), ['/preview/', '/preview/shop/', '/preview/about%20us.html', '/preview/']);
  const world = (o = {}) => { const sent = [], went = [], said = [], f = { dataset: {}, getAttribute: () => 'x', contentWindow: { postMessage: d => sent.push(d), location: { replace: u => went.push(u) } } }, L = ['index.html', 'about.html', 'shop/index.html', 'shop/cart.html']; const feed = make.frameFeed(f, { page: 'index.html', pages: () => L, html: p => 'page ' + p, say: (t, k) => said.push(k + ': ' + t), ...o }); return { f, feed, sent, went, said, ready: async (at, more) => { sent.length = 0; feed.on({ ready: true, empty: 1, at, ...more }); await new Promise(r => setImmediate(r)); return sent.at(-1); } }; };
  const w = world(); w.feed.start(); assert.deepEqual(w.went.splice(0), ['/preview/']); assert.equal((await w.ready('')).html, 'page index.html'); assert.equal(w.sent[0].keep, false, 'a fresh run starts with empty storage');
  for (const [at, want] of [['about.html', 'about.html'], ['about', 'about.html'], ['', 'index.html'], ['index.html', 'index.html'], ['shop/', 'shop/index.html'], ['shop/cart', 'shop/cart.html']]) { w.f.kHits = []; const d = await w.ready(at); assert.equal(d?.html, 'page ' + want, at); assert.equal(d.keep, true); assert.ok(d.pages.includes('shop/cart.html')); }
  w.f.kHits = []; assert.equal(await w.ready('shop'), undefined); assert.deepEqual(w.went.splice(0), ['/preview/shop/'], '/shop is really /shop/: links in that page would be wrong'); w.f.kHits = [];
  const no = await w.ready('login.html'); assert.match(no.html, /login\.html/); assert.match(no.html, /kyberBack/); assert.match(w.said.pop(), /^error: .*login\.html/); assert.equal(w.feed.lost, true); w.feed.on({ kyberBack: 1 }); assert.equal(w.went.length, 1);
  w.feed.on({ miss: 'team.html', at: 'team.html' }); assert.match(w.said.pop(), /^warn: .*team\.html/); w.feed.on({ form: '/api/order' }); assert.match(w.said.pop(), /^warn: .*api\/order/); w.feed.on({ form: '__form' }); assert.match(w.said.pop(), /published/); assert.match((await w.ready('api/order', { post: true })).html, /not sent/); assert.match(w.said.pop(), /^error/);
  w.f.kHits = []; let last; for (let i = 0; i < 9; i++) last = await w.ready(''); assert.match(last.html, /keeps reloading/); assert.match(w.said.pop(), /^error: .*location\.reload/);
  const go = [], g = world({ go: p => { go.push(p); } }); g.feed.start(); await g.ready(''); assert.equal(await g.ready('about.html'), undefined); assert.deepEqual([go.join(), g.f.dataset.at], ['about.html', 'about.html'], 'the panel opens the page itself, the frame waits there'); const near = world({ near: true, pages: () => ['site/index.html', 'site/about.html'], page: 'site/index.html' }); near.feed.start(); await near.ready('site/'); near.f.kHits = []; await near.ready('about.html'); assert.deepEqual(near.went.at(-1), '/preview/site/about.html', 'found in another folder: opened at its real address');
});

test('shared Artifacts: storage works, links to other sites open a new tab, a dead link comes back to the shared page', async () => {
  const t = await makeEnv(), p = addPlan(t.DB, { price: 300 }), u = await t.user(), call = (path, body) => t.call(path, { cookie: u.cookie, method: body ? 'POST' : 'GET', body }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?').run(p.id, Date.now() + 864e5); await call('/api/artifacts');
  await call('/api/artifacts', { html: '<!doctype html><html><head><title>T</title></head><body><h1>Tea</h1></body></html>', title: 'Tea' }); const tok = (await (await call('/api/artifacts/1/share', { on: true, ver: 1 })).json()).share_token, own = await (await call('/api/artifacts/1/raw')).text(), pub = await (await t.call(`/a/${tok}/raw`)).text(), shell = await (await t.call('/a/' + tok)).text();
  for (const x of [own, pub]) assert.ok(x.startsWith('<!doctype html><html><head>' + storeShim(true) + '<title>')); assert.match(pub, /setAttribute\("target","_blank"\)/); assert.doesNotMatch(own, /setAttribute\("target","_blank"\)/); assert.match(shell, new RegExp(`e\\.data\\.empty&&\\+\\+n<6\\)f\\.src='/a/${tok}/raw'`));
});
