// ลิงก์โพสต์ที่นับได้ (src/links.js): นับการเปิด จดที่มาตอนสมัครทุกทาง และตัวเลขในหลังบ้าน
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { makeEnv, addPlan } from './helpers.mjs';
import { cleanTag, REFS } from '../src/links.js';
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', 'cf-connecting-ip': '9.9.9.9' };
const post = (t, body, h = {}) => t.call('/api/v', { method: 'POST', body, headers: { ...UA, ...h } });

test('post links: only links made in the back office and known websites are counted, never robots', async () => {
  const t = await makeEnv(), a = await t.user({ role: 'admin' }); await t.json('/api/version');
  const mk = b => t.json('/api/admin/links', { method: 'POST', cookie: a.cookie, body: b });
  assert.equal((await mk({ name: 'โพสต์แรก', path: '/coding', tag: 'cc-1' })).data.tag, 'cc-1');
  assert.match((await mk({ name: 'Claude Code ภาษาไทย', path: '/coding' })).data.tag, /^claude-code-[a-z0-9]{3,6}$/, 'a tag is made from the name');
  assert.match((await mk({ name: 'ภาษาไทยล้วน', path: '/' })).data.tag, /^p-[a-z0-9]{3,6}$/);
  for (const bad of [{ name: '', path: '/' }, { name: 'x', path: '/', tag: 'cc-1' }, { name: 'x', path: '/', tag: 'ref-google' }, { name: 'x', path: '/', tag: 'artifact' }, { name: 'x', path: '/', tag: 'มี ช่องว่าง' }, { name: 'x', path: 'https://evil.example' }, { name: 'x', path: '//evil.example' }, { name: 'x', path: '/a?b=1' }]) assert.equal((await mk(bad)).status, 400, JSON.stringify(bad));
  for (const v of ['cc-1', 'cc-1', 'ref-facebook', 'nobody-made-this', 'ref-madeup', 'artifact', '', null, { a: 1 }]) assert.equal((await post(t, { t: v })).status, 204);
  await post(t, { t: 'cc-1' }, { 'user-agent': 'facebookexternalhit/1.1 (+bot)' }); await post(t, { t: 'cc-1' }, { 'user-agent': 'Googlebot/2.1' });
  assert.deepEqual(t.DB.raw.prepare('SELECT tag, visits FROM src_days ORDER BY tag').all().map(r => ({ ...r })), [{ tag: 'cc-1', visits: 2 }, { tag: 'ref-facebook', visits: 1 }]);
  assert.equal(cleanTag('A'.repeat(33)), null); assert.equal(cleanTag('CC-1'), 'cc-1');
  const u = await t.user({}); assert.ok([401, 403, 404].includes((await t.json('/api/admin/links', { cookie: u.cookie })).status), 'customers cannot read it');
});

test('post links: the source is kept for every way to sign up, once, and the back office counts sign-ups, payers and baht', async () => {
  const t = await makeEnv({ LINE_CHANNEL_ID: 'c', LINE_CHANNEL_SECRET: 's', GOOGLE_CLIENT_ID: 'g', GOOGLE_CLIENT_SECRET: 'gs' }), a = await t.user({ role: 'admin' }); await t.json('/api/version');
  for (const tag of ['cc-1', 'cc_2']) await t.json('/api/admin/links', { method: 'POST', cookie: a.cookie, body: { name: tag, path: '/coding', tag } });
  const { fbSession } = await import('../src/core.js'), at = ip => new Request('https://t.test/api/auth', { headers: { 'cf-connecting-ip': ip } }), row = email => t.DB.raw.prepare('SELECT * FROM users WHERE email=?').get(email);
  await fbSession(at('1.1.1.1'), t.env, { sub: 'f1', email: 'one@x.test' }, { src: 'cc-1' }); assert.equal(row('one@x.test').src, 'cc-1');
  await fbSession(at('1.1.1.1'), t.env, { sub: 'f1', email: 'one@x.test' }, { src: 'cc_2' }); assert.equal(row('one@x.test').src, 'cc-1', 'logging in later never changes it');
  await fbSession(at('1.1.1.2'), t.env, { sub: 'f2', email: 'two@x.test' }, { src: 'made-up' }); assert.equal(row('two@x.test').src, null, 'unknown tags are not kept');
  await fbSession(at('1.1.1.3'), t.env, { sub: 'f3', email: 'three@x.test' }, {}); assert.equal(row('three@x.test').src, null);
  // Google / LINE: แท็กเดินทางไปกับคุกกี้ของการล็อกอิน
  const real = globalThis.fetch, b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  globalThis.fetch = async (u, o) => /oauth2\.googleapis\.com\/token/.test(String(u)) ? Response.json({ id_token: `x.${b64({ sub: 'g1', email: 'four@x.test', email_verified: true })}.y` }) : /oauth2\/v2\.1\/token/.test(String(u)) ? Response.json({ id_token: 'x' }) : /oauth2\/v2\.1\/verify/.test(String(u)) ? Response.json({ sub: 'l1' }) : real(u, o);
  try {
    for (const [who, src] of [['google', 'cc_2'], ['line', 'ref-facebook']]) {
      const go = await t.call(`/api/oauth/${who}?src=${src}`), ck = go.headers.get('set-cookie').split(';')[0], state = new URL(go.headers.get('location')).searchParams.get('state');
      const cb = await t.call(`/api/oauth/${who}/callback?code=c&state=${state}`, { cookie: ck, headers: { 'cf-connecting-ip': '2.2.2.' + who.length } }); assert.equal(cb.headers.get('location'), 'https://t.test/chat', who);
    }
  } finally { globalThis.fetch = real; }
  assert.equal(row('four@x.test').src, 'cc_2'); assert.equal(row('line-l1@users.local').src, 'ref-facebook');
  assert.ok(!(await t.call('/api/oauth/google?src=%3Cscript%3E')).headers.get('set-cookie').includes('script'), 'nothing odd gets into the cookie');
  // จ่ายเงิน: นับเฉพาะเงินที่โอนเข้าจริงของคนที่มาจากลิงก์ · พนักงานและบัญชีทดสอบไม่นับ
  const p = addPlan(t.DB, { name: 'Go', price: 69 }), one = row('one@x.test').id, pay = (id, amount, status, slip) => t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,created_at,approved_at) VALUES (?,?,?,?,?,'plan',?,?)").run(id, p.id ?? p, amount, slip, status, Date.now(), Date.now());
  pay(one, 69, 'approved', 'slip/a'); pay(one, 169, 'approved', 'slip/b'); pay(one, 349, 'approved', 'wallet'); pay(one, 500, 'pending', 'slip/c');
  t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,1,1,1,0,1,1,?)").run(one, Date.now());
  await fbSession(at('1.1.1.4'), t.env, { sub: 'f5', email: 'test@x.test' }, { src: 'cc-1' }); t.DB.raw.prepare("UPDATE users SET no_report=1 WHERE email='test@x.test'").run();
  await fbSession(at('1.1.1.5'), t.env, { sub: 'f6', email: 'old@x.test' }, { src: 'cc-1' }); t.DB.raw.prepare("UPDATE users SET created_at=? WHERE email='old@x.test'").run(Date.now() - 40 * 864e5);
  await post(t, { t: 'cc-1' });
  const get = async days => (await t.json('/api/admin/links?days=' + days, { cookie: a.cookie })).data, d = await get(30), l = d.links.find(x => x.tag === 'cc-1');
  assert.deepEqual([l.visits, l.signups, l.used, l.payers, l.baht], [1, 1, 1, 1, 238]);
  assert.equal(d.links.find(x => x.tag === 'cc_2').signups, 1); assert.deepEqual(d.refs.map(r => [r.name, r.signups]), [['facebook', 1]]); assert.equal(d.unknown.signups, 2);
  assert.equal((await get(90)).links.find(x => x.tag === 'cc-1').signups, 2, 'a longer period takes older sign-ups');
  assert.equal((await t.json('/api/admin/links/cc-1', { method: 'PUT', cookie: a.cookie, body: { archived: true } })).status, 200); assert.equal((await get(30)).links.find(x => x.tag === 'cc-1').archived, 1);
});

// theme.js เป็นสคริปต์แรกของทุกหน้า: รันจริงกับเบราว์เซอร์จำลอง
function open(path, { ref = '', store = {}, ua = UA['user-agent'] } = {}) {
  const src = fs.readFileSync(new URL('../public/theme.js', import.meta.url), 'utf8'), url = new URL(path, 'https://kyber.test'), sent = [], el = { classList: { toggle() {} }, dataset: {}, style: { setProperty() {} }, toggleAttribute() {}, setAttribute() {} };
  const w = { location: url, URL, URLSearchParams, Date, JSON, Object, Set, Math, matchMedia: () => ({ matches: false, addEventListener() {} }), navigator: { userAgent: ua, deviceMemory: 8 }, addEventListener() {}, fetch: (u, o) => { sent.push([u, o?.body]); return Promise.resolve(); },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }, document: { documentElement: el, referrer: ref, querySelector: () => null, write() {} } };
  w.window = w; vm.runInNewContext(src, w); return { lang: w.LANG, store, visits: sent.filter(([u]) => u === '/api/v').map(([, b]) => JSON.parse(b).t), src: store.src && JSON.parse(store.src).t };
}
test('language and source on the first visit: Thai for people from a post, English inside the site, a choice always wins', () => {
  assert.equal(open('/').lang, 'en'); assert.equal(open('/', { ref: 'https://www.google.com/' }).lang, 'en');
  assert.equal(open('/coding').lang, 'th'); assert.equal(open('/coding', { ref: 'https://kyber.test/' }).lang, 'en', 'coming from our own page');
  const a = open('/?from=cc-1', { ref: 'https://l.facebook.com/' }); assert.deepEqual([a.lang, a.src, a.visits, a.store.lang], ['th', 'cc-1', ['cc-1'], 'th']);
  const b = open('/coding?from=cc-1', { ref: 'https://l.facebook.com/', store: a.store }); assert.deepEqual(b.visits, [], 'once a day');
  assert.deepEqual(open('/?from=cc-2', { store: a.store }).visits, ['cc-2']); assert.equal(JSON.parse(a.store.src).t, 'cc-2', 'the last post gets the sign-up');
  assert.deepEqual(open('/?from=cc-1', { store: a.store }).visits, [], 'going back and forth does not count twice');
  assert.equal(open('/coding?lang=en').lang, 'en'); assert.equal(open('/coding?lang=en&from=x1', { store: { lang: 'th' } }).lang, 'th', 'a stored choice wins');
  const g = open('/plans', { ref: 'https://www.google.co.th/' }); assert.deepEqual([g.src, g.visits, g.lang], ['ref-google', ['ref-google'], 'en']);
  const old = { src: JSON.stringify({ t: 'cc-1', at: Date.now() - 5 * 864e5 }) }; open('/', { ref: 'https://www.google.com/', store: old }); assert.equal(JSON.parse(old.src).t, 'cc-1', 'a search later does not take the post\'s place');
  for (const x of [{ ref: 'https://accounts.google.com/' }, { ref: 'https://some.blog/' }, { ref: 'https://www.google.com/', store: { li: '1' } }, { ua: 'Googlebot/2.1' }]) assert.deepEqual(open('/chat', x).visits, [], JSON.stringify(x));
  assert.deepEqual(open('/plans?from=artifact').visits, []); assert.deepEqual(open('/?from=ref-google').visits, []); assert.deepEqual(open('/?from=<b>').visits, []);
  assert.equal(open('/', { ua: 'Mozilla/5.0 (iPhone) Safari Line/15.0' }).src, 'ref-line'); assert.equal(open('/', { ua: 'Mozilla/5.0 [FBAN/FBIOS]' }).src, 'ref-facebook');
  assert.equal(open('/coding?from=cc-1', { ua: 'Googlebot/2.1' }).lang, 'th');
});
test('the websites theme.js can name are the ones the server accepts', () => {
  const s = fs.readFileSync(new URL('../public/theme.js', import.meta.url), 'utf8'), names = [...s.match(/const REF = \{(.+?)\};/)[1].matchAll(/(?:^|, | )([a-z]+): \//g)].map(m => m[1]);
  assert.deepEqual(names, REFS);
});
