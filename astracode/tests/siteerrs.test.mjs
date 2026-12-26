// บั๊กจากคนใช้จริงบนเว็บที่เผยแพร่: รับ error, รวมเรื่องซ้ำ, ไม่เก็บข้อมูลคนเข้าชม, โค้ดตรงบรรทัด, เวอร์ชันใหม่, สิทธิ์ของเจ้าของ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';
import { errShim, fileOf, ownScripts, scrub, siteErrorsTool } from '../src/siteerrs.js';

const r2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, v instanceof Uint8Array ? v : new TextEncoder().encode(String(v))); }, get: async k => (m.has(k) ? { body: m.get(k), size: m.get(k).length, text: async () => new TextDecoder().decode(m.get(k)) } : null), delete: async ks => { for (const k of [].concat(ks)) m.delete(k); } }; };
async function setup() {
  const t = await makeEnv({ SLIPS: r2() }), plan = addPlan(t.DB, { name: 'Plus', price: 100 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  const pid = t.DB.raw.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,1,1) RETURNING id').get(u.id, 'web').id, file = (p, c) => t.DB.raw.prepare('INSERT OR REPLACE INTO project_files (project_id,path,content,updated_at) VALUES (?,?,?,1)').run(pid, p, c);
  file('index.html', '<!doctype html><html><head><title>x</title></head>\n<body><script src="js/cart.js"></script></body></html>'); file('js/cart.js', 'const items = [];\nfunction total(cart) {\n  return cart.items.length;\n}\ntotal();\n');
  const api = (path, o = {}) => t.json('/api/sites' + path, { cookie: u.cookie, ...o }), site = (await api('', { method: 'POST', body: { slug: 'cart-shop', title: 'Cart', src: 'project', src_id: pid } })).data.site;
  const hit = (b, h = {}) => t.call('/s/cart-shop/__err', { method: 'POST', headers: { origin: 'null', 'user-agent': 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36', ...h }, rawBody: JSON.stringify(b) });
  return { t, u, pid, file, api, site, hit };
}
const E = { k: 'error', m: "Uncaught TypeError: Cannot read properties of undefined (reading 'items')", f: 'https://kyber.test/s/cart-shop/js/cart.js?v=2', l: 3, c: 15, p: '/s/cart-shop/', s: 'TypeError: x\n    at total (https://kyber.test/s/cart-shop/js/cart.js:3:15)\n    at https://kyber.test/s/cart-shop/js/cart.js:5:1' };

test('visitor errors: grouped, with file, line and code; private details are not kept', async () => {
  const { t, u, pid, api, site, hit } = await setup(), page = await (await t.call('/s/cart-shop/')).text();
  assert.ok(page.includes(errShim('cart-shop'))); assert.equal(page.split('\n').length, 2, 'line numbers of the page stay the same'); assert.ok(page.includes('<script crossorigin src="js/cart.js">'), 'without this the browser only says "Script error."'); new Function(/<script>([\s\S]*?)<\/script>/.exec(errShim('cart-shop'))[1]);
  assert.equal((await hit(E)).status, 204); await hit(E); await hit({ k: 'promise', m: 'Error: no user somchai@mail.com phone 081-234-5678', f: '', s: 'Error\n    at load (https://kyber.test/s/cart-shop/js/cart.js:1:1)', p: '/s/cart-shop/about' });
  for (const b of [{ k: 'error', m: 'Script error.', p: '/' }, { ...E, f: 'https://ads.example/x.js', s: '' }, { ...E, m: 'ResizeObserver loop completed' }, { k: 'zzz', m: 'x' }]) assert.equal((await hit(b)).status, 204); await hit(E, { 'user-agent': 'Googlebot/2.1' });
  assert.equal((await api('')).data.sites[0].errs, 2); const d = (await api(`/${site.id}/errors`)).data; assert.equal(d.errors.length, 2); const a = d.errors[0];
  assert.deepEqual([a.file, a.line, a.n, a.page, a.ua, a.old], ['js/cart.js', 3, 2, 'index.html', 'Chrome 143 on Android', false]); assert.match(a.msg, /^TypeError: Cannot read/); assert.match(a.code, /3> {3}return cart\.items\.length;/);
  assert.equal(d.errors[1].msg, 'Error: no user [email] phone [number]'); assert.equal(d.errors[1].page, 'about.html'); assert.doesNotMatch(JSON.stringify(t.DB.raw.prepare('SELECT * FROM site_errors').all()), /somchai|081-234|\d+\.\d+\.\d+\.\d+/);
  const r = await siteErrorsTool({}, { env: t.env, uid: u.id, pid }); assert.equal(r.n, 2); assert.match(r.result, /js\/cart\.js:3 \(page index\.html\), 2 times/); assert.match(r.result, /called from: total js\/cart\.js:3 <- \(top\) js\/cart\.js:5/);
});
test('visitor errors: a new version starts clean, hiding works, other people see nothing', async () => {
  const { t, u, api, site, file, hit } = await setup(); await hit(E); await api(`/${site.id}/publish`, { method: 'POST' }); assert.equal((await api('')).data.sites[0].errs, 0); assert.equal((await api(`/${site.id}/errors`)).data.errors[0].old, true); assert.match((await siteErrorsTool({ site: '/s/cart-shop/' }, { env: t.env, uid: u.id })).result, /no errors from visitors of the live version[\s\S]*probably fixed/);
  file('js/cart.js', 'x\ny\nz(cart.items)\n'); await t.call('/s/cart-shop/'); if (globalThis.caches) await caches.default?.delete?.('https://cache.internal/site-meta/cart-shop'); await hit(E); const e = (await api(`/${site.id}/errors`)).data.errors[0]; assert.deepEqual([e.old, e.n], [false, 1]);
  assert.equal((await api(`/${site.id}/errors/${e.id}`, { method: 'DELETE' })).status, 200); assert.equal((await api('')).data.sites[0].errs, 0); await hit(E); assert.equal((await api('')).data.sites[0].errs, 0, 'hidden stays hidden in the same version');
  const o = await t.user(); assert.equal((await t.json(`/api/sites/${site.id}/errors`, { cookie: o.cookie })).status, 404); assert.match((await siteErrorsTool({ site: 'cart-shop' }, { env: t.env, uid: o.id })).result, /has not published any site/); assert.equal((await siteErrorsTool({}, { env: t.env, uid: 0 })).ok, false);
  await api(`/${site.id}`, { method: 'DELETE' }); assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM site_errors').get().n, 0);
});
test('visitor errors: addresses to files and hidden details', () => {
  assert.equal(fileOf('/s/a-b/', 'a-b'), 'index.html'); assert.equal(fileOf('https://x/s/a-b/shop/about#x', 'a-b'), 'shop/about.html'); assert.equal(fileOf('https://cdn/x.js', 'a-b'), ''); assert.equal(scrub('GET /x?token=abc123&u=1 failed'), 'GET /x?… failed'); assert.equal(scrub('line 12 of 340'), 'line 12 of 340');
});
test('visitor errors: only the site\'s own script files are asked for in the way that lets the browser name the file', () => {
  const f = h => ownScripts(h, 'zub'); for (const h of ['<script src="a.js">', "<script defer src='./js/a.js?v=1'>", '<script type="module" src=../a.js>', '<script\n src="/s/zub/a.js">', '<script async src="เมนู.js">']) assert.equal(f(h), h.replace('<script', '<script crossorigin'));
  for (const h of ['<script src="https://cdn.example/a.js">', '<script src="//cdn.example/a.js">', '<script src="/other.js">', '<script src="/s/other/a.js">', '<script crossorigin="use-credentials" src="a.js">', '<script src="a.js" crossorigin>', '<script src="">', '<script data-src="a.js">', '<script>const src = "a.js";', '<scripts src="a.js">', '<script src="data:text/javascript,1">']) assert.equal(f(h), h);
});
test('visitor errors: the third visitor sends one notice; the new app gets its own language and no error text on the lock screen', async () => {
  const { t, u, hit } = await setup(), kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']), sent = new Map(), real = globalThis.fetch;
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('fcm_service_account',?)").run(JSON.stringify({ project_id: 'p', client_email: 'x@p', private_key: Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64') }));
  globalThis.fetch = async (url, o = {}) => { const s = String(url); if (s === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'at', expires_in: 3600 }); if (s.startsWith('https://fcm.googleapis.com/')) { const m = JSON.parse(o.body).message; sent.set(m.token[0], [...(sent.get(m.token[0]) || []), JSON.stringify(m)]); return Response.json({ name: 'ok' }); } return real(url, o); };
  try {
    await (await import('../src/push.js')).sendPush(t.env, u.id, { title: 'x' }); const sess = t.DB.raw.prepare('SELECT token FROM sessions WHERE user_id=?').get(u.id).token, add = t.DB.raw.prepare('INSERT INTO fcm_tokens (token,user_id,created_at,app,sess,lang) VALUES (?,?,1,?,?,?)'); add.run('o'.repeat(120), u.id, null, null, null); add.run('e'.repeat(120), u.id, 2, sess, 'en'); add.run('t'.repeat(120), u.id, 2, sess, 'th');
    await hit(E); await hit(E); await new Promise(r => setTimeout(r, 30)); assert.equal(sent.size, 0); await hit(E); await hit(E); for (let i = 0; i < 100 && sent.size < 3; i++) await new Promise(r => setTimeout(r, 20));
    assert.deepEqual([...sent].map(([k, v]) => k + v.length).sort(), ['e1', 'o1', 't1']); assert.match(sent.get('e')[0], /Visitors had a problem on cart-shop/); assert.match(sent.get('t')[0], /แตะเพื่อดู/); assert.match(sent.get('o')[0], /คนใช้เว็บ cart-shop เจอปัญหา[\s\S]*Cannot read/); for (const k of ['e', 't']) assert.doesNotMatch(sent.get(k)[0], /Cannot read/);
  } finally { globalThis.fetch = real; }
});
