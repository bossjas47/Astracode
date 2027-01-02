// แอปมือถือ 2.0 (docs/APP-PLAN.md ข้อ 3): ล็อกอินและโทเคน ตั๋ว ซิงก์แชต ต่อสตรีม กล่องรวม แจ้งเตือน และความเป็นส่วนตัวระหว่างบัญชี
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { addModel, addPlan, fakeModel, makeEnv, readSSE, sha } from './helpers.mjs';

const DAY = 864e5, V = 'ab'.repeat(32), S = 'cd'.repeat(16), SITE = { origin: 'https://t.test', 'sec-fetch-site': 'same-origin' };
const WV = 'Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const as = token => ({ headers: { authorization: 'Bearer ' + token } }), hashOf = u => sha(u.cookie.slice(4));
const confirm = async (t, u, { v = V, headers = SITE } = {}) => t.json('/api/app/confirm', { method: 'POST', cookie: u.cookie, headers, body: { c: await sha(v), s: S } });
const ticketOf = async (t, u, v) => new URL((await confirm(t, u, { v })).data.url).searchParams.get('t');
const redeem = (t, b) => t.json('/api/app/session', { method: 'POST', body: b });
async function login(t, u, { v = V, device = 'Pixel 9' } = {}) { const r = await redeem(t, { t: await ticketOf(t, u, v), v, device }); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.token; }
const n = (t, sql, ...a) => t.DB.raw.prepare(sql).get(...a).n;
/** เปิดหน้าเว็บในแอป: ขอตั๋วแล้วเปิดด้วยหัวที่ได้ คืนคุกกี้ของหน้าเว็บ */
async function openWeb(t, token, next = '/plans') {
  const r = await t.json('/api/app/web-ticket', { method: 'POST', ...as(token), body: { next } }); assert.equal(r.status, 200, JSON.stringify(r.data));
  const u = new URL(r.data.url), res = await t.call(u.pathname + u.search, { headers: r.data.headers });
  return { ...r.data, res, location: res.headers.get('location'), cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}

// ---------- แถว 8: App Links ----------
test('assetlinks.json names our package and the certificate the app is really signed with', async () => {
  const t = await makeEnv(), r = await t.call('/.well-known/assetlinks.json');
  assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /application\/json/); assert.equal(r.headers.get('location'), null);
  const [x] = await r.json(), hex = x.target.sha256_cert_fingerprints.map(f => f.replaceAll(':', '').toLowerCase());
  assert.deepEqual(x.relation, ['delegate_permission/common.handle_all_urls']); assert.equal(x.target.package_name, 'dev.hypatir.kyber');
  const sign = new URL('../../app/tools/sign.sh', import.meta.url); if (existsSync(sign)) assert.ok(hex.includes(/^CERT=([a-f0-9]{64})$/m.exec(readFileSync(sign, 'utf8'))[1]), 'same certificate as the signing script');
});

// ---------- แถว 2: ล็อกอินผ่านหน้าเว็บ ----------
test('opening the login link gives nothing: a ticket needs a press on our own page', async () => {
  const t = await makeEnv(), u = await t.user(), link = `/app/auth?c=${await sha(V)}&s=${S}`;
  for (const [path, opt] of [[link, {}], [link, { method: 'HEAD' }], [link + '&confirm=1', {}], ['/api/app/confirm?c=' + await sha(V) + '&s=' + S, {}], ['/app/return', {}]]) {
    const r = await t.call(path, { cookie: u.cookie, ...opt }); await r.text();
    assert.equal(r.headers.get('set-cookie'), null); assert.equal(r.headers.get('location'), null, path);
  }
  // คำขอที่ไม่ได้มาจากปุ่มบนหน้าเว็บของเรา
  assert.equal((await confirm(t, u, { headers: {} })).status, 403, 'no Origin');
  assert.equal((await confirm(t, u, { headers: { origin: 'https://evil.example' } })).status, 403, 'another site');
  assert.equal((await confirm(t, u, { headers: { origin: 'https://t.test', 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal((await confirm(t, { cookie: 'sid=' + 'a'.repeat(64) })).status, 401, 'not logged in');
  for (const body of [{}, { c: 'zz', s: S }, { c: await sha(V), s: '"><script>' }]) assert.equal((await t.json('/api/app/confirm', { method: 'POST', cookie: u.cookie, headers: SITE, body })).status, 400);
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name='app_tickets'").get().n && n(t, 'SELECT COUNT(*) n FROM app_tickets'), 0, 'no ticket so far');
  const ok = await confirm(t, u); assert.equal(ok.status, 200);
  const url = new URL(ok.data.url); assert.equal(url.origin + url.pathname, 'https://t.test/app/return', 'an https App Link, never a custom scheme'); assert.equal(url.searchParams.get('s'), S);
  assert.equal(n(t, 'SELECT COUNT(*) n FROM app_tickets WHERE hash=?', url.searchParams.get('t')), 0, 'only a hash is stored');
});

test('a ticket works once, for 2 minutes, with the secret of the app that asked', async () => {
  const t = await makeEnv(), u = await t.user(), k = await ticketOf(t, u);
  for (const b of [{ t: k }, { t: k, v: 'ff'.repeat(32) }, { t: k, v: 'short' }, { v: V }, { t: 'ab'.repeat(32), v: V }, {}]) { const r = await redeem(t, b); assert.equal(r.status, 401, JSON.stringify(b)); assert.equal(r.data.code, 'ticket'); }
  const both = await Promise.all([redeem(t, { t: k, v: V }), redeem(t, { t: k, v: V })]);
  assert.deepEqual(both.map(r => r.status).sort(), [200, 401], 'two requests at once: one token');
  assert.equal((await redeem(t, { t: k, v: V })).status, 401, 'reused');
  const old = await ticketOf(t, u); assert.ok(n(t, 'SELECT MAX(expires) n FROM app_tickets') <= Date.now() + 120e3); t.DB.raw.prepare('UPDATE app_tickets SET expires=?').run(Date.now() - 1);
  assert.equal((await redeem(t, { t: old, v: V })).status, 401, 'expired');
  // ออกจากระบบในเบราว์เซอร์ หรือบัญชีถูกระงับ ระหว่างที่ตั๋วยังไม่ถูกใช้
  const gone = await ticketOf(t, u); await t.call('/api/logout', { method: 'POST', cookie: u.cookie }); assert.equal((await redeem(t, { t: gone, v: V })).status, 401, 'the session that approved it has ended');
  const b = await t.user(), ban = await ticketOf(t, b); t.DB.raw.prepare('UPDATE users SET banned=1 WHERE id=?').run(b.id); assert.equal((await redeem(t, { t: ban, v: V })).status, 401, 'banned');
  // เดาตั๋วรัว ๆ จากที่เดียว
  let last; for (let i = 0; i < 32; i++) last = await redeem(t, { t: 'ab'.repeat(32), v: V }); assert.equal(last.status, 429);
  assert.equal((await redeem(t, { t: await ticketOf(t, await t.user()), v: V })).status, 200, 'a good ticket still works');
});

test('Google and LINE come back to the confirm page, with 2FA and errors too, and never link LINE to whoever is logged in', async () => {
  const t = await makeEnv({ LINE_CHANNEL_ID: 'cid', LINE_CHANNEL_SECRET: 'sec', GOOGLE_CLIENT_ID: 'g', GOOGLE_CLIENT_SECRET: 's' }), c = await sha(V), flow = `${c}_${S}`, back = `/app/auth?c=${c}&s=${S}`;
  const go = async q => (await t.call('/api/oauth/line' + q)).headers.get('set-cookie').split(';')[0];
  assert.ok((await go('?flow=' + flow)).endsWith('.' + flow)); for (const bad of ['https://evil.example', '/app/auth', c]) assert.ok((await go('?flow=' + encodeURIComponent(bad))).endsWith('.'), 'only the app code, never a URL');
  const real = globalThis.fetch; let sub = 'Umint';
  globalThis.fetch = async (u, o) => /oauth2\/v2\.1\/token/.test(String(u)) ? Response.json({ id_token: 'x' }) : /oauth2\/v2\.1\/verify/.test(String(u)) ? Response.json({ sub, email: 'taken@corp.co' }) : real(u, o);
  try {
    const u = await t.user(), other = await t.user({ email: 'taken@corp.co' }); t.DB.raw.prepare("UPDATE users SET line_id='Umint' WHERE id=?").run(u.id);
    const cb = (more = '', f = flow) => t.call('/api/oauth/line/callback?code=c&state=st', { cookie: `oauth=st...${f}; ${more}` });
    const ok = await cb(); assert.equal(ok.headers.get('location'), 'https://t.test' + back); assert.match(ok.headers.get('set-cookie'), /^sid=/, 'logged in on the web; the app still gets nothing until the user confirms');
    assert.equal((await cb('', '')).headers.get('location'), 'https://t.test/chat', 'normal web login is unchanged');
    t.DB.raw.prepare('UPDATE users SET totp_on=1 WHERE id=?').run(u.id);
    const mfa = new URL((await cb()).headers.get('location')); assert.equal(mfa.pathname, '/login'); assert.ok(mfa.searchParams.get('mfa')); assert.equal(mfa.searchParams.get('next'), back);
    sub = 'Unew'; const no = await cb(other.cookie), e = new URL(no.headers.get('location'));
    assert.ok(e.searchParams.get('error')); assert.equal(e.searchParams.get('next'), back); assert.equal(no.headers.get('set-cookie'), null);
    assert.equal(t.DB.raw.prepare('SELECT line_id FROM users WHERE id=?').get(other.id).line_id, null, 'a login for the app must not attach LINE to the account already open in the browser');
  } finally { globalThis.fetch = real; }
});

// ---------- แถว 1: session ของแอป ----------
test('the app token logs in by header only, is stored as a hash, and cannot reach the admin area', async () => {
  const t = await makeEnv(), u = await t.user(), other = await t.user(), token = await login(t, u);
  assert.match(token, /^kya_[a-f0-9]{64}$/); assert.equal(n(t, 'SELECT COUNT(*) n FROM sessions WHERE token=?', token), 0); assert.equal(n(t, 'SELECT COUNT(*) n FROM sessions WHERE token=? AND app=1', await sha(token)), 1);
  const me = await t.json('/api/me', as(token)); assert.equal(me.status, 200); assert.equal(me.data.email, u.email);
  assert.ok(!JSON.stringify(me.data).includes(await sha(token)) && !('viaApp' in me.data), 'nothing about the session leaks into /api/me');
  assert.equal((await t.json('/api/me', { ...as(token), cookie: other.cookie })).data.email, u.email, 'the header wins over a cookie');
  assert.equal((await t.json('/api/me', { ...as('kya_' + 'a'.repeat(64)), cookie: other.cookie })).status, 401, 'a dead token never falls back to the cookie');
  assert.equal((await t.json('/api/me', { cookie: 'sid=' + token.slice(4) })).status, 401, 'the token is not a cookie');
  assert.equal((await t.call('/v1/models', as(token))).status, 401, 'nor an API key');
  assert.equal((await t.json('/api/me', { method: 'PUT', headers: { ...as(token).headers, origin: 'https://evil.example' }, body: {} })).status, 403);
  const boss = await t.user({ role: 'admin' }), at = await login(t, boss, { v: '12'.repeat(32) }), web = await openWeb(t, at);
  assert.equal((await t.json('/api/admin/settings', { cookie: boss.cookie })).status, 200); t.DB.raw.exec('UPDATE sessions SET admin_ok=9e15');
  for (const o of [as(at), { cookie: web.cookie }]) for (const p of ['/api/admin/settings', '/api/admin-gate']) assert.equal((await t.json(p, o)).status, 403, 'a lost phone does not open the admin area');
});

test('revoking takes effect on the next request: token, its web pages and its notifications', async () => {
  const t = await makeEnv(), u = await t.user(), { sent } = await fcm(t);
  const start = async v => { const token = await login(t, u, { v }), web = await openWeb(t, token); await t.json('/api/push/fcm', { method: 'POST', ...as(token), body: { token: v.repeat(3) } }); return { token, web: web.cookie }; };
  const alive = async a => [(await t.json('/api/me', as(a.token))).status, (await t.json('/api/me', { cookie: a.web })).status, await pushes(t, u, sent)];
  const list = async () => (await t.json('/api/sessions', { cookie: u.cookie })).data;
  let a = await start('a1'.repeat(32)); assert.deepEqual(await alive(a), [200, 200, 1]);
  const row = (await list()).find(x => x.app); assert.equal(row.ua, 'Kyber app · Pixel 9'); assert.equal((await list()).length, 2, 'the page inside the app is not another device');
  await t.json('/api/sessions/' + row.id, { method: 'DELETE', cookie: u.cookie }); assert.deepEqual(await alive(a), [401, 401, 0], 'removed from the device list');
  a = await start('a2'.repeat(32)); await t.json('/api/sessions', { method: 'DELETE', cookie: u.cookie }); assert.deepEqual(await alive(a), [401, 401, 0], 'log out everywhere else');
  a = await start('a3'.repeat(32)); await t.json('/api/logout', { method: 'POST', ...as(a.token) }); assert.deepEqual(await alive(a), [401, 401, 0], 'logged out in the app');
  a = await start('a4'.repeat(32)); await t.json('/api/logout', { method: 'POST', cookie: a.web }); assert.deepEqual(await alive(a), [200, 401, 1], 'logging out of the page keeps the app');
  // "เครื่องอื่นทั้งหมด" จากในแอป หรือจากหน้าเว็บในแอป: เหลือแอปเครื่องนี้
  const w = await openWeb(t, a.token); assert.ok((await t.json('/api/sessions', { cookie: w.cookie })).data.find(x => x.app).current, 'the page counts as this app');
  await t.json('/api/sessions', { method: 'DELETE', cookie: w.cookie }); assert.equal((await t.json('/api/me', as(a.token))).status, 200); assert.equal((await t.json('/api/me', { cookie: w.cookie })).status, 200); assert.equal((await t.json('/api/me', { cookie: u.cookie })).status, 401);
  t.DB.raw.prepare('UPDATE users SET banned=1 WHERE id=?').run(u.id); assert.equal((await t.json('/api/me', as(a.token))).status, 401, 'banned');
});

test('nothing made from the app outlives it, and an admin account has no admin power there', async () => {
  const t = await makeEnv({ PUBLIC_URL: 'https://kyber.hypatir.dev', LINE_CHANNEL_ID: 'cid', LINE_CHANNEL_SECRET: 'sec' }), u = await t.user({ role: 'admin' }), other = await t.user(), raw = t.DB.raw, id = o => raw.prepare('SELECT * FROM users WHERE id=?').get(o.id);
  raw.prepare('UPDATE users SET balance=100').run(); const pay = raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,kind,status,created_at) VALUES (?,0,349,'s','topup','approved',?) RETURNING id").get(other.id, Date.now()).id;
  const token = await login(t, u), web = { cookie: (await openWeb(t, token)).cookie }, post = (p, o, body = {}) => t.json(p, { method: 'POST', ...o, body }), LASTING = ['/api/passkey/register-options', '/api/passkey/register', '/api/keys', '/api/setup-cmd', '/api/2fa/setup', '/api/2fa/enable', '/api/2fa/disable', '/api/push/sub', '/api/dex/1/hook', '/api/dex/1/hook/rotate', '/api/dex/1/subscriptions'];
  const real = globalThis.fetch; globalThis.fetch = async (x, o) => /oauth2\/v2\.1\/token/.test(String(x)) ? Response.json({ id_token: 'x' }) : /oauth2\/v2\.1\/verify/.test(String(x)) ? Response.json({ sub: 'Uthief' }) : real(x, o);
  try {
    for (const o of [as(token), web]) {
      const old = await t.call('/chat', o); assert.equal(old.status, 301, 'the old domain treats it as logged out: no ticket for a normal web session'); assert.ok(!/handoff/.test(old.headers.get('location')));
      for (const p of LASTING) for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) { const r = await t.json(p, { method, ...o, body: {} }); assert.equal(r.status, 403, method + ' ' + p); assert.equal(r.data.code, 'use_browser', p); }
      assert.equal((await t.json('/api/keys', o)).status, 200, 'looking is fine'); for (const p of ['/api/receipt/' + pay, `/api/img/${other.id}/a.png`]) assert.equal((await t.json(p, o)).status, 404, p);
      assert.equal((await post('/api/me/delete', o, { confirm: u.email })).status, 400); assert.equal(id(u).banned, 0, 'an admin account still cannot be deleted');
    }
    await t.call('/api/oauth/line/callback?code=c&state=st', { cookie: `oauth=st..; ${web.cookie}` }); assert.equal(id(u).line_id, null, 'a page in the app does not link LINE');
  } finally { globalThis.fetch = real; }
  assert.equal(n(t, 'SELECT COUNT(*) n FROM sessions WHERE user_id=? AND app IS NULL AND parent IS NULL', u.id), 1, 'only the browser login from the start');
  const now = Date.now(); raw.prepare('UPDATE sessions SET admin_ok=? WHERE token=?').run(now + DAY, await hashOf(u)); // เว็บปกติทำได้เหมือนเดิม
  assert.match((await t.call('/chat', u)).headers.get('location'), /handoff/); assert.equal((await post('/api/passkey/register-options', { cookie: u.cookie })).status, 200); assert.match((await post('/api/keys', { cookie: u.cookie }, { name: 'x' })).data.key, /^sk-astra-/); assert.equal((await t.json('/api/keys', { method: 'PUT', cookie: u.cookie, body: { name: 'x' } })).status, 405, 'PUT used to make a key without the plan and team checks'); assert.equal((await t.json('/api/receipt/' + pay, { cookie: u.cookie })).status, 200);
});

test('sweep: called from the app, no API route in the source creates a key, login, webhook or push registration that is not tied to the app', async () => {
  const t = await makeEnv({ SECRET_KEY: 'k'.repeat(32) }), p = addPlan(t.DB, { price: 100 }), u = await t.user(), raw = t.DB.raw, now = Date.now(), token = await login(t, u), page = { cookie: (await openWeb(t, token)).cookie };
  raw.prepare('UPDATE users SET balance=100, plan_id=?, plan_expires=? WHERE id=?').run(p.id, now + DAY, u.id); raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run(); await t.json('/api/dex', { cookie: u.cookie });
  raw.prepare("INSERT INTO dexes (user_id,name,goal,created_at) VALUES (?,'D','g',?)").run(u.id, now); addChat(t, u, 'c', now); raw.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?)').run(u.id, 'p', now, now);
  // เส้นทางทั้งหมดอ่านจากโค้ด: เส้นทางใหม่ถูกตรวจเองโดยไม่ต้องมาเพิ่มที่นี่
  const src = readdirSync(new URL('../src/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')).join('\n'), paths = new Set([...src.matchAll(/'(\/api\/[a-z0-9/_-]+)'/g)].map(m => m[1]));
  const expand = s => { const m = /\(([^()]*)\)(\?)?/.exec(s); return m ? [...m[1].split('|'), ...(m[2] ? [''] : [])].flatMap(a => expand(s.slice(0, m.index) + a + s.slice(m.index + m[0].length))) : [s]; };
  for (const [, re] of src.matchAll(/\/\^(\\\/api(?:[^/\n]|\\\/)+)\$\//g)) for (const x of expand(re.replace(/\\\//g, '/').replace(/\(\?:/g, '(').replace(/\\d(\{[\d,]+\}|\+)/g, '1').replace(/\[[^\]]+\](\{[\d,]+\}|\+)/g, 'a'.repeat(16)))) if (/^\/api\/[\w/-]+$/.test(x)) paths.add(x);
  for (const must of ['/api/keys', '/api/dex/1/hook', '/api/dex/1/hook/rotate', '/api/push/fcm', '/api/setup-cmd']) assert.ok(paths.has(must), 'the sweep reaches ' + must); assert.ok(paths.size > 250, paths.size + ' routes');
  const body = { name: 'Desktop Agent', tool: 'Codex', model: 'm', token: 'q'.repeat(120), endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'a'.repeat(87), auth: 'a'.repeat(22) }, verify: 'none', mode: 'task', instruction: 'x', url: 'https://example.com/h', events: ['task.finished'], text: 'x', title: 'x', code: '123456' };
  const LEFT = ['api_keys', 'passkeys', 'push_subs', 'dex_hooks', 'dex_subs', 'setup_tokens', 'handoffs', 'tokens', 'sessions WHERE app IS NULL AND parent IS NULL', 'fcm_tokens WHERE sess IS NULL', 'users WHERE totp_on=1 OR totp_secret IS NOT NULL OR line_id IS NOT NULL'], count = () => Object.fromEntries(LEFT.map(x => { try { return [x, n(t, 'SELECT COUNT(*) n FROM ' + x)]; } catch { return [x, 0]; } }));
  const before = count(), real = globalThis.fetch; globalThis.fetch = async () => { throw new Error('no network in this test'); };
  try { for (const path of [...paths].filter(x => !/logout|\/me\/delete|^\/api\/(auth|login|oauth|passkey\/login|app\/session)/.test(x))) await Promise.all([['POST', as(token)], ['PUT', as(token)], ['POST', page]].map(([method, o]) => Promise.race([t.json(path, { method, ...o, body }).catch(() => {}), new Promise(r => setTimeout(r, 400))]))); } finally { globalThis.fetch = real; }
  assert.equal((await t.json('/api/me', as(token))).status, 200, 'the session survived the sweep, so the calls were really logged in'); assert.deepEqual(count(), before);
});

test('one user cannot revoke the session of another', async () => {
  const t = await makeEnv(), a = await t.user(), b = await t.user(), token = await login(t, a), id = (await sha(token)).slice(0, 16);
  await t.json('/api/sessions/' + id, { method: 'DELETE', cookie: b.cookie }); await t.json('/api/sessions', { method: 'DELETE', cookie: b.cookie });
  assert.equal((await t.json('/api/me', as(token))).status, 200); assert.ok(!JSON.stringify((await t.json('/api/sessions', { cookie: b.cookie })).data).includes(id));
});

test('the token lives 90 days from last use and is written at most once a day', async () => {
  const t = await makeEnv(), u = await t.user(), token = await login(t, u), h = await sha(token), exp = () => n(t, 'SELECT expires n FROM sessions WHERE token=?', h), set = x => t.DB.raw.prepare('UPDATE sessions SET expires=? WHERE token=?').run(x, h);
  assert.ok(Math.abs(exp() - Date.now() - 90 * DAY) < 60e3);
  const fresh = Date.now() + 89.5 * DAY; set(fresh); await t.call('/api/me', as(token)); assert.equal(exp(), fresh, 'used today already: no write');
  set(Date.now() + 5 * DAY); await t.call('/api/me', as(token)); assert.ok(exp() > Date.now() + 89 * DAY, 'extended');
  set(Date.now() - 1); assert.equal((await t.json('/api/me', as(token))).status, 401); assert.equal((await t.json('/api/me', as(token))).status, 401, 'an expired token does not come back');
  const web = await t.user(), before = n(t, 'SELECT expires n FROM sessions WHERE token=?', await hashOf(web)); await t.call('/api/me', { cookie: web.cookie }); assert.equal(n(t, 'SELECT expires n FROM sessions WHERE token=?', await hashOf(web)), before, 'web sessions keep their fixed life');
});

test('installing over the old app: its WebView login becomes a token, and nothing else does', async () => {
  const t = await makeEnv(), u = await t.user(), ask = (o = {}) => t.json('/api/app/session', { method: 'POST', cookie: u.cookie, body: { from: 'webview', device: 'Pixel 9' }, ...o });
  assert.equal((await ask()).status, 401, 'a normal browser login is refused');
  t.DB.raw.prepare('UPDATE sessions SET ua=? WHERE user_id=?').run(WV, u.id);
  for (const headers of [{ origin: 'https://t.test' }, { 'sec-fetch-site': 'same-origin' }, { 'sec-fetch-mode': 'cors' }]) assert.equal((await ask({ headers })).status, 401, 'a script in a page cannot turn the HttpOnly cookie into a token');
  assert.equal((await ask({ cookie: '' })).status, 401);
  const r = await ask(); assert.equal(r.status, 200); assert.equal(r.data.user.email, u.email); assert.match(r.res.headers.get('set-cookie'), /^sid=;.*Max-Age=0/, 'the old cookie is cleared');
  assert.equal((await t.json('/api/me', as(r.data.token))).data.email, u.email);
  assert.ok(n(t, 'SELECT expires n FROM sessions WHERE token=?', await hashOf(u)) <= Date.now() + 600e3, 'the old session ends within 10 minutes'); assert.equal((await ask()).status, 200, 'the answer got lost: asking again still works');
  const web = await openWeb(t, r.data.token); t.DB.raw.prepare('UPDATE sessions SET ua=? WHERE parent IS NOT NULL').run(WV);
  assert.equal((await ask({ cookie: web.cookie })).status, 401, 'a page opened by the new app cannot make more tokens');
});

// ---------- แถว 7: หน้าเว็บในแอป ----------
test('web pages inside the app: one-time ticket in a header, a short session tied to the app', async () => {
  const t = await makeEnv(), u = await t.user(), mails = []; const token = await login(t, u);
  assert.equal((await t.json('/api/app/web-ticket', { method: 'POST', cookie: u.cookie, headers: SITE, body: { next: '/' } })).status, 403, 'only for the app');
  const a = await openWeb(t, token, '/plans?x=1'); assert.equal(a.location, '/plans?x=1'); assert.match(a.res.headers.get('set-cookie'), /^sid=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400$/);
  assert.equal((await t.json('/api/me', { cookie: a.cookie })).data.email, u.email); assert.ok(!a.url.includes(a.headers['x-kyber-ticket']), 'the ticket is not in the address');
  const at = headers => t.call('/handoff?next=/chat', { headers }).then(r => r.headers.get('set-cookie'));
  assert.equal(await at(a.headers), null, 'used'); assert.equal(await at({}), null);
  const k = (await t.json('/api/app/web-ticket', { method: 'POST', ...as(token), body: {} })).data.headers['x-kyber-ticket'];
  assert.equal((await t.call(`/handoff?a=${k}&t=${k}&x-kyber-ticket=${k}`)).headers.get('set-cookie'), null, 'a link cannot log a browser in to someone else\'s account');
  assert.equal((await redeem(t, { t: k, v: V })).status, 401, 'nor can it be exchanged for an app token'); assert.ok(n(t, 'SELECT MAX(expires) n FROM app_tickets') <= Date.now() + 60e3);
  t.DB.raw.prepare('UPDATE app_tickets SET expires=?').run(Date.now() - 1); assert.equal(await at({ 'x-kyber-ticket': k }), null, 'expired');
  const login2 = await ticketOf(t, u); assert.equal(await at({ 'x-kyber-ticket': login2 }), null, 'a login ticket is not a web ticket');
  for (const next of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)']) assert.equal((await openWeb(t, token, next)).location, '/');
  const b = await openWeb(t, token); assert.equal((await t.json('/api/me', { cookie: a.cookie })).status, 401, 'one page session per app'); assert.equal((await t.json('/api/me', { cookie: b.cookie })).status, 200);
  assert.equal((await confirm(t, { cookie: b.cookie })).status, 403, 'a page inside the app cannot approve another app'); assert.equal((await t.json('/api/app/confirm', { method: 'POST', headers: { ...SITE, ...as(token).headers }, body: { c: await sha(V), s: S } })).status, 403);
  assert.equal((await t.json('/api/app/web-ticket', { method: 'POST', cookie: b.cookie, headers: SITE, body: {} })).status, 403); assert.equal(mails.length, 0);
});

// ---------- แถว 4: ซิงก์แชต ----------
const addChat = (t, u, title, at, more = {}) => { const c = t.DB.raw.prepare('INSERT INTO chats (user_id,title,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(u.id, title, at, at).id; for (const [k, v] of Object.entries(more)) t.DB.raw.prepare(`UPDATE chats SET ${k}=? WHERE id=?`).run(v, c); t.DB.raw.prepare('UPDATE chats SET updated_at=? WHERE id=?').run(at, c); return c; };
const addMsg = (t, c, role, content, more = {}) => t.DB.raw.prepare('INSERT INTO messages (chat_id,role,content,thinking,sources,created_at) VALUES (?,?,?,?,?,?) RETURNING id').get(c, role, content, more.thinking ?? null, more.sources ?? null, more.at ?? Date.now()).id;

test('chat list: pages cover every chat once, newest first, pinned ones on the first page', async () => {
  const t = await makeEnv(), u = await t.user(), token = await login(t, u), get = q => t.json('/api/app/chats' + q, as(token)).then(r => r.data), T = Date.now() - 9 * DAY, ids = [];
  for (let i = 0; i < 125; i++) ids.push(addChat(t, u, 'c' + i, T + Math.floor(i / 5) * 1000)); // ห้าแชตต่อเวลาเดียวกัน
  const pin = addChat(t, u, 'old pin', T - DAY, { pinned: 1 }), hidden = [addChat(t, u, 'gone', T, { deleted_at: T }), addChat(t, u, 'kept', T, { archived: 1 }), addChat(t, u, 'proj', T, { project_id: 5 }), addChat(t, u, '◆ dex', T)];
  const first = await get(''); assert.equal(first.items.length, 51); assert.equal(first.items[0].id, pin); assert.equal(first.items[0].pinned, true); assert.ok(+first.sync >= T);
  const seen = first.items.map(x => x.id); let p = first, guard = 0; while (p.next && guard++ < 20) { p = await get('?limit=20&before=' + p.next); assert.equal(p.sync, undefined); seen.push(...p.items.map(x => x.id)); }
  assert.equal(new Set(seen).size, 126); assert.equal(seen.length, 127, 'the pinned chat shows once more at its own place, nothing else repeats'); assert.ok(!hidden.some(h => seen.includes(h)));
  const order = first.items.slice(1); assert.ok(order.every((x, i) => !i || order[i - 1].updated_at > x.updated_at || (order[i - 1].updated_at === x.updated_at && order[i - 1].id > x.id)));
  for (const q of ['?before=x', '?before=123', '?since=', '?since=abc']) assert.equal((await t.json('/api/app/chats' + q, as(token))).status, 400, q);
  assert.equal((await get('?limit=99999')).items.length, 101);
});

test('chat sync: every kind of change shows up, including deleting; nothing changed means nothing sent', async () => {
  const t = await makeEnv(), u = await t.user(), token = await login(t, u), get = q => t.json('/api/app/chats' + q, as(token)).then(r => r.data), T = Date.now() - 5 * DAY;
  const c = Array.from({ length: 6 }, (_, i) => addChat(t, u, 'c' + i, T + i)); let sync = (await get('')).sync;
  const diff = async () => { const r = await get('?since=' + sync); sync = r.sync; return r; }; assert.deepEqual((await diff()).items.map(x => x.id), [c[5]], 'the same millisecond is sent again, so a change in it is never missed');
  const web = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const step = async (what, id, fn) => { await new Promise(r => setTimeout(r, 3)); await fn(); const x = (await diff()).items.find(i => i.id === id); assert.ok(x, what); return x; };
  assert.equal((await step('rename', c[0], () => web('/api/chats/' + c[0], { method: 'PUT', body: { title: 'ชื่อใหม่' } }))).title, 'ชื่อใหม่');
  assert.equal((await step('pin', c[1], () => web('/api/chats/' + c[1], { method: 'PUT', body: { pinned: true } }))).pinned, true);
  assert.equal((await step('archive', c[2], () => web('/api/chats/' + c[2], { method: 'PUT', body: { archived: true } }))).archived, true);
  assert.equal((await step('delete', c[3], () => web('/api/chats/' + c[3], { method: 'DELETE' }))).deleted, true);
  await step('new message', c[4], () => addMsg(t, c[4], 'user', 'hi')); const m = addMsg(t, c[4], 'assistant', 'yo'); await diff();
  await step('edited message', c[4], () => t.DB.raw.prepare('UPDATE messages SET content=? WHERE id=?').run('edited', m)); await step('starred message', c[4], () => t.DB.raw.prepare('UPDATE messages SET starred=1 WHERE id=?').run(m)); await step('removed message', c[4], () => t.DB.raw.prepare('DELETE FROM messages WHERE id=?').run(m));
  const quiet = await diff(); await new Promise(r => setTimeout(r, 3)); assert.deepEqual((await diff()).items.map(x => x.updated_at), quiet.items.map(x => x.updated_at), 'reading a chat is not a change');
  // เปลี่ยนพร้อมกันจำนวนมาก แบ่งเป็นหน้าแล้วต้องครบ
  t.DB.raw.prepare('UPDATE chats SET updated_at=? WHERE user_id=?').run(Date.now() + 5, u.id); const got = []; let r = await get('?limit=2&since=' + sync), g = 0; got.push(...r.items); while (r.more && g++ < 9) { r = await get('?limit=2&since=' + r.sync); got.push(...r.items); }
  assert.deepEqual(got.map(x => x.id).sort((a, b) => a - b), c); assert.deepEqual(await get('?since=' + (Date.now() - 26 * DAY)), { full: true }, 'away longer than the trash keeps chats: reload');
});

test('a database from before the app gets the columns, the triggers and the time of the last message', async () => {
  const t = await makeEnv(), u = await t.user(), raw = t.DB.raw;
  for (const q of ['sessions DROP COLUMN app', 'sessions DROP COLUMN parent', 'chats DROP COLUMN updated_at']) raw.exec('ALTER TABLE ' + q); raw.exec("DELETE FROM settings WHERE key LIKE 'schema%'");
  const c = raw.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,1000) RETURNING id').get(u.id, 'old').id, empty = raw.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,1500) RETURNING id').get(u.id, 'empty').id; for (const at of [2000, 3000]) addMsg(t, c, 'user', 'x', { at });
  assert.equal((await t.json('/api/me', { cookie: u.cookie })).status, 200, 'the first request after a deploy');
  const at = id => raw.prepare('SELECT updated_at n FROM chats WHERE id=?').get(id).n; assert.deepEqual([at(c), at(empty)], [3000, 1500]);
  const m = addMsg(t, c, 'assistant', 'y'); assert.ok(at(c) > Date.now() - 5e3 && at(c) <= Date.now() + 5, 'milliseconds of the database clock');
  for (const q of ['UPDATE messages SET content=? WHERE id=?', 'UPDATE messages SET starred=? WHERE id=?']) { raw.prepare('UPDATE chats SET updated_at=5 WHERE id=?').run(c); raw.prepare(q).run('1', m); assert.ok(at(c) > 5, q); }
  raw.prepare('UPDATE chats SET updated_at=5 WHERE id=?').run(c); raw.prepare('DELETE FROM messages WHERE id=?').run(m); assert.ok(at(c) > 5);
  assert.match(await login(t, u), /^kya_/);
  const plan = raw.prepare('EXPLAIN QUERY PLAN DELETE FROM sessions WHERE token=?1 OR parent=?1').all('x').map(r => r.detail).join(' | '); assert.ok(!/SCAN/.test(plan), 'logging out does not read every session: ' + plan);
});

test('messages of a chat: newest page first, attached files as names, only live chats', async () => {
  const t = await makeEnv(), u = await t.user(), token = await login(t, u), c = addChat(t, u, 'x', Date.now()), get = (q = '', id = c) => t.json(`/api/app/chats/${id}${q}`, as(token)), body = 'ลับ'.repeat(5000);
  const ids = Array.from({ length: 25 }, (_, i) => addMsg(t, c, i % 2 ? 'assistant' : 'user', 'm' + i));
  const file = addMsg(t, c, 'user', `ดูไฟล์นี้\n\n[[file:งบ.xlsx]]\n${body}\n[[/file]]\n\n[[file:b.txt]]\nx\n[[/file]]`), ans = addMsg(t, c, 'assistant', 'อ่านแล้ว [[file:ไม่ใช่ไฟล์แนบ]]', { thinking: 'คิด', sources: '[{"title":"a","url":"https://a.co"}]' }); addMsg(t, c, 'assistant', 'z', { sources: '{broken' });
  const p1 = (await get('?limit=5')).data; assert.equal(p1.more, true); assert.deepEqual(p1.items.map(m => m.id).slice(0, 4), [ids[23], ids[24], file, ans]); assert.equal(p1.chat.id, c);
  assert.deepEqual(p1.items[2].files, [{ name: 'งบ.xlsx', chars: body.length }, { name: 'b.txt', chars: 1 }]); assert.equal(p1.items[2].content, 'ดูไฟล์นี้'); assert.ok(!JSON.stringify(p1).includes(body));
  assert.equal(p1.items[3].thinking, 'คิด'); assert.deepEqual(p1.items[3].sources, [{ title: 'a', url: 'https://a.co' }]); assert.match(p1.items[3].content, /\[\[file:/, 'answers are left as they are'); assert.deepEqual(p1.items[4].sources, []);
  const all = [...p1.items]; let more = true; while (more) { const p = (await get('?limit=7&before=' + all[0].id)).data; all.unshift(...p.items); more = p.more; } assert.deepEqual(all.map(m => m.id), [...ids, file, ans, ans + 1]);
  t.DB.raw.prepare('UPDATE messages SET work=?, work_log=? WHERE id=?').run('[{"id":1,"k":"search","q":"x","g":0,"st":"ok","at":0,"ms":5}]', '{"1":{"r":"ผลยาว"}}', ans); const w = (await get('?limit=3')).data.items; assert.match(w[1].work, /"k":"search"/, 'the steps come with the answer'); assert.ok(!JSON.stringify(w).includes('ผลยาว'), 'their details are loaded when opened'); assert.ok(!('work' in w[0]));
  assert.equal(p1.chat.sum, 0); t.DB.raw.prepare('UPDATE chats SET summary=?, summary_upto=? WHERE id=?').run('- สรุป', ids[23], c); assert.equal((await get('?limit=2')).data.chat.sum, ids[23], 'how far the chat is summed up');
  await t.json('/api/chats/' + c, { method: 'DELETE', cookie: u.cookie }); assert.equal((await get()).status, 404, 'deleted'); assert.equal((await get('', 99999)).status, 404);
});

// ---------- แถว 5: กล่องรวม ----------
test('inbox: chat tools, the computer and OpenDex in one list, each with a request that answers it', async () => {
  const t = await makeEnv(), u = await t.user(), token = await login(t, u), get = async () => (await t.json('/api/app/inbox', as(token))).data, now = Date.now();
  assert.deepEqual(await get(), { count: 0, items: [] }, 'works before any of the tables exist');
  await t.json('/api/connectors/approve/1', { cookie: u.cookie }); await t.json('/api/remote/1', { cookie: u.cookie }); // สร้างตาราง
  const c = addChat(t, u, 'Trip', now), tool = (at, status = 'pending', chat = c) => t.DB.raw.prepare("INSERT INTO tool_approvals (user_id,chat_id,server_id,server,tool,args_json,status,created_at) VALUES (?,?,1,'Gmail','send_email',?,?,?) RETURNING id").get(u.id, chat, '{"to":"a@b.co"}', status, at).id;
  const a = tool(now); tool(now - DAY - 1); tool(now, 'done'); tool(now, 'pending', addChat(t, u, 'trash', now, { deleted_at: now }));
  const remote = (chat, at, ask) => t.DB.raw.prepare("INSERT OR REPLACE INTO agent_remote (chat_id,user_id,events,ask,running,updated_at) VALUES (?,?,'[]',?,1,?)").run(chat, u.id, ask, at);
  remote(c, now, JSON.stringify({ id: 7, title: 'รันคำสั่ง', detail: 'npm test' })); remote(addChat(t, u, 'pc off', now), now - 61e3, '{"id":1,"title":"x"}'); remote(addChat(t, u, 'broken', now), now, '{"id":1,"ti');
  let r = await get(); assert.equal(r.count, 2); const by = k => r.items.find(x => x.kind === k);
  assert.deepEqual([by('tool').from, by('tool').app, by('tool').action, by('tool').args, by('tool').chat_id], ['Trip', 'Gmail', 'send_email', { to: 'a@b.co' }, c]); assert.deepEqual([by('computer').action, by('computer').detail], ['รันคำสั่ง', 'npm test']);
  for (const k of ['tool', 'computer']) { const x = by(k).deny, d = await t.json(x.path, { method: 'POST', ...as(token), body: x.body }); assert.equal(d.status, 200, k + JSON.stringify(d.data)); }
  assert.equal(t.DB.raw.prepare('SELECT status FROM tool_approvals WHERE id=?').get(a).status, 'denied'); assert.deepEqual(JSON.parse(t.DB.raw.prepare('SELECT answer FROM agent_remote WHERE chat_id=?').get(c).answer), { id: 7, v: 'no' });
  assert.deepEqual(await get(), { count: 0, items: [] }, 'answered anywhere: gone everywhere');
});

test('inbox: OpenDex approvals appear once, with plans that wait to start', async () => {
  const t = await makeEnv(), p = addPlan(t.DB, { price: 100 }), u = await t.user({ plan_id: p.id }), token = await login(t, u), now = Date.now(), raw = t.DB.raw;
  raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, now + DAY, u.id); raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  await t.json('/api/dex', { cookie: u.cookie }); await t.json('/api/connectors/approve/1', { cookie: u.cookie });
  const d = raw.prepare("INSERT INTO dexes (user_id,name,goal,created_at) VALUES (?,'Mail keeper','g',?) RETURNING id").get(u.id, now).id, a = raw.prepare("INSERT INTO tool_approvals (user_id,server_id,server,tool,args_json,created_at) VALUES (?,1,'Gmail','send_email','{}',?) RETURNING id").get(u.id, now).id;
  raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,status,approval_id,created_at) VALUES (?,?,'card','Reply to the supplier','new',?,?)").run(d, u.id, a, now);
  for (const [title, status, note] of [['Plan A', 'planned', null], ['Over budget', 'stopped', 'cap'], ['Finished', 'done', null]]) raw.prepare('INSERT INTO dex_jobs (user_id,lead_id,thread,title,cap,status,note,created_at) VALUES (?,?,?,?,10,?,?,?)').run(u.id, d, d, title, status, note, now - 5);
  const r = (await t.json('/api/app/inbox', as(token))).data; assert.deepEqual(r.items.map(x => [x.kind, x.from, x.title || x.action]).sort(), [['cap', 'Mail keeper', 'Over budget'], ['dex', 'Mail keeper', 'Reply to the supplier'], ['plan', 'Mail keeper', 'Plan A']]);
  assert.ok(r.items.filter(x => x.kind !== 'dex').every(x => !x.allow && x.url), 'plans and budgets must be opened first: no blind approval');
  const no = r.items.find(x => x.kind === 'dex').deny; assert.equal((await t.json(no.path, { method: 'POST', ...as(token), body: no.body })).status, 200); assert.ok(!(await t.json('/api/app/inbox', as(token))).data.items.some(x => x.kind === 'dex'));
});

test('inbox: a fact a Dex suggests is marked as one, saved once when allowed, and a tool that only borrows the name is not', async () => {
  const t = await makeEnv(), p = addPlan(t.DB, { price: 100 }), u = await t.user({ plan_id: p.id }), token = await login(t, u), now = Date.now(), raw = t.DB.raw, get = async () => (await t.json('/api/app/inbox', as(token))).data.items;
  raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, now + DAY, u.id); raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  await t.json('/api/dex', { cookie: u.cookie }); await t.json('/api/connectors/approve/1', { cookie: u.cookie }); await t.json('/api/memories', { cookie: u.cookie });
  const d = raw.prepare("INSERT INTO dexes (user_id,name,goal,created_at) VALUES (?,'Scout','g',?) RETURNING id").get(u.id, now).id, a = raw.prepare("INSERT INTO tool_approvals (user_id,server_id,server,tool,args_json,created_at) VALUES (?,1,'Kyber','Remember','{}',?) RETURNING id").get(u.id, now).id;
  raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,status,approval_id,created_at) VALUES (?,?,'card','Not a fact','new',?,?)").run(d, u.id, a, now);
  raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,body,key,status,created_at) VALUES (?,?,'card','Remember','Ships orders on Mondays','mem:0:work:ab12','new',?)").run(d, u.id, now);
  const list = await get(), m = list.find(x => x.remember); assert.equal(list.length, 2); assert.equal(list.filter(x => x.remember).length, 1); assert.deepEqual([m.kind, m.from, m.detail, m.expires], ['dex', 'Scout', 'Ships orders on Mondays', null]);
  assert.equal((await t.json(m.allow.path, { method: 'POST', ...as(token), body: m.allow.body })).status, 200); assert.equal((await t.json(m.allow.path, { method: 'POST', ...as(token), body: m.allow.body })).status, 409);
  assert.ok(!(await get()).some(x => x.remember)); assert.ok(JSON.stringify((await t.json('/api/memories', { cookie: u.cookie })).data).includes('Ships orders on Mondays'));
});

// ---------- ผู้ใช้หนึ่งคนไม่เห็นของอีกคน ----------
test('no new endpoint shows or changes anything of another user', async () => {
  const t = await makeEnv(), a = await t.user(), b = await t.user(), mark = 'ONLY-A-SEES-THIS', now = Date.now(), tb = await login(t, b, { v: '34'.repeat(32) });
  await t.json('/api/connectors/approve/1', { cookie: a.cookie }); await t.json('/api/remote/1', { cookie: a.cookie });
  const c = addChat(t, a, mark, now), m = addMsg(t, c, 'user', mark), ap = t.DB.raw.prepare("INSERT INTO tool_approvals (user_id,chat_id,server_id,server,tool,args_json,created_at) VALUES (?,?,1,?,'x','{}',?) RETURNING id").get(a.id, c, mark, now).id;
  t.DB.raw.prepare("INSERT INTO agent_remote (chat_id,user_id,events,ask,running,updated_at) VALUES (?,?,'[]',?,1,?)").run(c, a.id, JSON.stringify({ id: 1, title: mark }), now);
  for (const p of ['/api/app/chats', '/api/app/chats?since=1' , `/api/app/chats?since=${now - DAY}`, `/api/app/chats?before=${now + DAY}_0`, '/api/app/chats/' + c, `/api/app/chats/${c}?before=${m + 1}`, '/api/app/inbox', '/api/sessions']) {
    const r = await t.json(p, as(tb)); assert.ok([200, 404].includes(r.status), p); assert.ok(!JSON.stringify(r.data).includes(mark), p); assert.equal((await t.json(p)).status, 401, 'needs a login: ' + p);
  }
  // แถวที่ข้อมูลไม่ตรงกัน (คำขอของ A อ้างแชตของ B) ต้องไม่เปิดชื่อแชตให้อีกฝ่าย
  const cb = addChat(t, b, 'B-TITLE', now); t.DB.raw.prepare("INSERT INTO tool_approvals (user_id,chat_id,server_id,server,tool,args_json,created_at) VALUES (?,?,1,'s','x','{}',?)").run(a.id, cb, now);
  assert.ok(!JSON.stringify((await t.json('/api/app/inbox', { cookie: a.cookie })).data).includes('B-TITLE'));
  assert.deepEqual((await t.json('/api/chat', { method: 'POST', ...as(tb), body: { resume: true, chat_id: c, from: 0, run: 'x' } })).data, { ok: true, idle: true });
  await t.json('/api/connectors/approve/' + ap, { method: 'POST', ...as(tb), body: { decision: 'once' } }); await t.json(`/api/remote/${c}/answer`, { method: 'POST', ...as(tb), body: { id: 1, v: 'yes' } });
  assert.equal(t.DB.raw.prepare('SELECT status FROM tool_approvals WHERE id=?').get(ap).status, 'pending'); assert.equal(t.DB.raw.prepare('SELECT answer FROM agent_remote WHERE chat_id=?').get(c).answer, null);
});

// ---------- แถว 3: ต่อสตรีม ----------
/** Durable Object จำลอง: ใช้คลาส ChatRun ตัวจริง หนึ่งตัวต่อชื่อ · evict = Cloudflare ปิดตัวที่ว่างแล้วเปิดใหม่ (หน่วยความจำหาย ที่เก็บยังอยู่) */
function runner(t) {
  const live = new Map(), store = new Map(), alarms = [];
  const get = id => { if (!live.has(id)) { if (!store.has(id)) store.set(id, new Map()); const m = store.get(id); const o = new t.worker.ChatRun({ storage: { get: async k => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async k => m.delete(k), setAlarm: async () => { alarms.push(new Promise(r => setTimeout(r, 1)).then(() => o.alarm())); } } }, t.env); live.set(id, o); } return live.get(id); };
  t.env.CHATRUN = { idFromName: x => x, get: id => ({ fetch: (url, init) => get(id).fetch(new Request(url, init)) }) };
  return { evict: () => live.clear(), idle: () => Promise.all(alarms) };
}
/** อ่านสตรีมทีละเหตุการณ์ แล้วหยุดเมื่อครบ (= เน็ตหลุด) */
async function readSome(res, count) { const rd = res.body.getReader(), out = []; let buf = ''; while (out.length < count) { const { value, done } = await rd.read(); if (done) break; buf += new TextDecoder().decode(value); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 2); if (line.startsWith('data:')) out.push(JSON.parse(line.slice(5))); } } await rd.cancel(); return out; }

test('resume: continues at the event the app already has, starts over for another answer, and says when there is nothing to resume', async () => {
  let open; const gate = new Promise(r => { open = r; }), parts = Array.from({ length: 30 }, (_, i) => `ท่อนที่ ${i} ของคำตอบ `), full = parts.join('').trim(); // ยาวพอที่เซิร์ฟเวอร์จะปล่อยออกมาระหว่างทาง (ช่วงต้นสั้น ๆ ถูกพักไว้ก่อน)
  const f = await fakeModel(async (q, s) => { s.writeHead(200, { 'content-type': 'text/event-stream' }); const say = x => s.write('data: ' + JSON.stringify({ choices: [{ delta: { content: x } }] }) + '\n\n'); parts.slice(0, 25).forEach(say); await gate; parts.slice(25).forEach(say); s.end('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 5 } }) + '\n\ndata: [DONE]\n\n'); });
  const t = await makeEnv({ K: 'k', NOTICE_MS: '1' }), DO = runner(t);
  try {
    const m = addModel(t.DB, { name: 'M', base_url: f.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1000, limit_week: 1000 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + DAY, u.id);
    const token = await login(t, u), post = body => t.call('/api/chat', { method: 'POST', ...as(token), body }), text = ev => ev.map(e => e.t || '').join('');
    const r1 = await post({ model_id: m.id, text: 'นับให้หน่อย' }), run = r1.headers.get('x-kyber-run'); assert.match(run, /^[a-f0-9]{16}$/); assert.equal(r1.headers.get('x-kyber-from'), '0');
    const head = await readSome(r1, 12), cid = head.find(e => e.chat_id)?.chat_id; assert.ok(cid, JSON.stringify(head));
    setTimeout(open, 40); const r2 = await post({ resume: true, chat_id: cid, from: head.length, run }); assert.deepEqual([r2.headers.get('x-kyber-run'), r2.headers.get('x-kyber-from')], [run, String(head.length)]);
    const tail = await readSSE(r2); assert.equal(text([...head, ...tail]).trim(), full, 'nothing repeats, nothing is lost'); assert.ok(!text(head).includes('ท่อนที่ 20'), 'the first connection really ended half way'); assert.ok(tail.at(-1).done);
    const web = await readSSE(await post({ resume: true, chat_id: cid })); assert.deepEqual(web, [...head, ...tail], 'without from and run: from the start');
    const other = await post({ resume: true, chat_id: cid, from: 3, run: 'feedfeedfeedfeed' }); assert.equal(other.headers.get('x-kyber-from'), '0'); assert.equal((await readSSE(other)).length, head.length + tail.length, 'another answer: from the start');
    assert.equal((await post({ resume: true, chat_id: cid, from: 9999, run })).headers.get('x-kyber-from'), '0'); assert.equal(other.headers.get('x-kyber-len'), String(head.length + tail.length)); assert.match(other.headers.get('x-kyber-age'), /^\d+$/); assert.equal((await post({ resume: true, chat_id: cid, from: -5, run })).headers.get('x-kyber-from'), '0');
    await DO.idle(); DO.evict(); assert.deepEqual(await (await post({ resume: true, chat_id: cid, from: 2, run })).json(), { ok: true, idle: true }, 'forgotten: read the answer from the chat');
    assert.equal((await t.json('/api/app/chats/' + cid, as(token))).data.items.at(-1).content.trim(), full); assert.deepEqual(await readSSE(await post({ resume: true, chat_id: cid })), [], 'the web gets the same empty stream as before');
  } finally { f.close(); }
});

/** ตัวรันที่ถูก Cloudflare ปิดกลางคำตอบได้: kill() = หน่วยความจำและงานที่ทำค้างหายไปทันที ที่เก็บยังอยู่ แล้ว alarm เดิมถูกเรียกซ้ำในตัวใหม่ */
function fragile(t) {
  const store = new Map(), jobs = []; let n = 0, o;
  const box = () => { const me = ++n, dead = () => me !== n, hang = () => new Promise(() => {}), db = t.env.DB, stuck = f => (...a) => dead() ? hang() : f(...a);
    const wrap = q => ({ bind: (...a) => wrap(q.bind(...a)), run: stuck(() => q.run()), all: stuck(() => q.all()), first: stuck((...a) => q.first(...a)), raw: q }), env = { ...t.env, DB: { prepare: s => wrap(db.prepare(s)), batch: stuck(l => db.batch(l.map(q => q.raw || q))) } };
    return new t.worker.ChatRun({ storage: { get: stuck(async k => structuredClone(store.get(k))), put: stuck(async (k, v) => { store.set(k, structuredClone(v)); }), delete: stuck(async k => store.delete(k)), getAlarm: async () => null, setAlarm: stuck(async () => { const it = o; jobs.push(new Promise(r => setTimeout(r, 1)).then(() => it === o && it.alarm())); }) } }, env); };
  o = box(); t.env.CHATRUN = { idFromName: x => x, get: () => ({ fetch: (url, init) => o.fetch(new Request(url, init)) }) };
  return { store, kill: () => { o = box(); const it = o; setTimeout(() => it === o && it.alarm(), 5); }, get now() { return o; } };
}
const until = async (f, ms = 4000) => { const end = Date.now() + ms; while (!await f()) { if (Date.now() > end) throw new Error('waited too long'); await new Promise(r => setTimeout(r, 10)); } };

test('a release in the middle of an answer: the answer starts again by itself and is saved once; not when an outside app was already used, and not for ever', async () => {
  let open, hits = 0; const gate = () => new Promise(r => { open = r; }), long = Array.from({ length: 30 }, (_, i) => `ท่อนที่ ${i} ของคำตอบ `), say = (s, x) => s.write('data: ' + JSON.stringify({ choices: [{ delta: { content: x } }] }) + '\n\n');
  let hold = 1; const f = await fakeModel(async (q, s, b) => { if (!b.stream || !JSON.stringify(b.messages.at(-1)).includes('งานทดสอบ')) { s.writeHead(200, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ choices: [{ message: { content: 'x' } }] })); } hits++; s.writeHead(200, { 'content-type': 'text/event-stream' }); say(s, `ครั้งที่ ${hits} `); long.forEach(x => say(s, x)); if (hits <= hold) await gate(); s.end('data: ' + JSON.stringify({ choices: [{ delta: { content: ' จบ' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 5 } }) + '\n\ndata: [DONE]\n\n'); });
  const t = await makeEnv({ K: 'k', NOTICE_MS: '1' }), DO = fragile(t);
  try {
    const m = addModel(t.DB, { name: 'M', base_url: f.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1000, limit_week: 1000 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + DAY, u.id);
    const post = body => t.call('/api/chat', { method: 'POST', cookie: u.cookie, body }), text = ev => ev.map(e => e.t || '').join(''), rows = cid => t.DB.raw.prepare('SELECT role,content FROM messages WHERE chat_id=? ORDER BY id').all(cid), ask = async (say, cid) => { const r = await post({ model_id: m.id, text: say, ...(cid ? { chat_id: cid } : {}) }), head = await readSome(r, 4); return { run: r.headers.get('x-kyber-run'), head, cid: cid || head.find(e => e.chat_id).chat_id }; };
    // ปิดกลางคำตอบหนึ่งครั้ง: หน้าเว็บต่อสายมา ได้รหัสรอบใหม่ เล่นจากต้น มีหมายเหตุ และบันทึกคำตอบเดียว
    const a = await ask('งานทดสอบ 1'); assert.ok(DO.store.has('job') && DO.store.get('on').n === 1); DO.kill(); await until(() => hits === 2);
    const back = await post({ resume: true, chat_id: a.cid, from: a.head.length, run: a.run }); assert.notEqual(back.headers.get('x-kyber-run'), a.run); assert.equal(back.headers.get('x-kyber-from'), '0'); assert.ok(+back.headers.get('x-kyber-age') < 20e3 && back.headers.get('x-kyber-len') !== null);
    const ev = await readSSE(back); assert.ok(ev[0].again, 'the page is told why it starts again'); assert.ok(ev.at(-1).done); assert.match(text(ev), /^ครั้งที่ 2/); assert.deepEqual(rows(a.cid).map(x => x.role), ['user', 'assistant']); assert.match(rows(a.cid)[1].content, /^ครั้งที่ 2/); await until(() => !DO.store.has('job') && !DO.store.has('on'));
    // ปิดซ้ำสองครั้ง: เลิกลอง บอกเหตุผล และส่งข้อความใหม่ได้ทันที
    hits = 0; hold = 9; const b = await ask('งานทดสอบ 2', a.cid); DO.kill(); await until(() => hits === 2); DO.kill(); const twice = await readSSE(await post({ resume: true, chat_id: a.cid, from: 0, run: '-' })); assert.match(twice.find(e => e.error).error, /ระบบเพิ่งอัปเดต/); assert.ok(twice.at(-1).done); assert.equal(hits, 2); await until(() => !DO.store.has('job')); assert.equal(rows(b.cid).at(-1).role, 'user');
    assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM rate WHERE key LIKE 'chatlock:%'").get().n, 0, 'the lock is free');
    // สั่งแอปข้างนอกไปแล้ว: ไม่ทำซ้ำ
    hits = 0; const c = await ask('งานทดสอบ 3', a.cid); DO.store.set('on', { ...DO.store.get('on'), acted: true }); DO.kill(); const acted = await readSSE(await post({ resume: true, chat_id: c.cid, from: 0, run: '-' })); assert.match(acted.find(e => e.error).error, /มีบางขั้นทำไปแล้ว/); assert.equal(hits, 1);
    // คำตอบบันทึกไปแล้วก่อนถูกปิด: ไม่ตอบซ้ำ หน้าเว็บอ่านจากแชต
    hits = 0; const d = await ask('งานทดสอบ 4', a.cid); t.DB.raw.prepare("INSERT INTO messages (chat_id,role,content,created_at) VALUES (?,'assistant','บันทึกแล้ว',?)").run(d.cid, Date.now() + 5); DO.kill(); await until(() => !DO.store.has('job')); await until(() => DO.now.done); assert.equal(hits, 1); assert.deepEqual(await (await post({ resume: true, chat_id: d.cid, from: 3, run: d.run })).json(), { ok: true, idle: true }); assert.equal(rows(d.cid).at(-1).content, 'บันทึกแล้ว');
    // กดหยุดแล้วถูกปิดพอดี: ไม่เริ่มใหม่
    hits = 0; const e = await ask('งานทดสอบ 5', a.cid); await post({ stop: true, chat_id: e.cid }); assert.ok(!DO.store.has('job') && !DO.store.has('on')); DO.kill(); await new Promise(r => setTimeout(r, 60)); assert.equal(hits, 1, 'a stopped answer stays stopped');
    open?.();
  } finally { f.close(); }
});

// ---------- แถว 6: แจ้งเตือน ----------
/** Firebase จำลอง: คืนข้อความที่ส่งทั้งหมด */
async function fcm(t) {
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']), sent = [];
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('fcm_service_account',?)").run(JSON.stringify({ project_id: 'p', client_email: Math.random() + '@p', private_key: Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64') }));
  const real = globalThis.fetch; globalThis.fetch = async (url, o = {}) => { const s = String(url); if (s === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'at', expires_in: 3600 }); if (s.startsWith('https://fcm.googleapis.com/')) { sent.push(JSON.parse(o.body).message); return Response.json({ name: 'ok' }); } return real(url, o); };
  return { sent, restore: () => { globalThis.fetch = real; } };
}
const pushes = async (t, u, sent) => { sent.length = 0; await t.json('/api/push/test', { method: 'POST', cookie: u.cookie }); if (sent.length) return sent.length; const { sendPush } = await import('../src/push.js'); sent.length = 0; await sendPush(t.env, u.id, { title: 'x' }); return sent.length; };
const OLD = 'o'.repeat(120), NEW = 'n'.repeat(120);

test('push: the old app gets what it always got; the new app gets kind, chat and its own language', async () => {
  const t = await makeEnv(), u = await t.user(), F = await fcm(t), token = await login(t, u), { sendPush, pushApp } = await import('../src/push.js');
  try {
    await t.json('/api/push/fcm', { method: 'POST', cookie: u.cookie, body: { token: OLD } }); await t.json('/api/push/fcm', { method: 'POST', ...as(token), body: { token: NEW, lang: 'th' } });
    await sendPush(t.env, u.id, { title: 'งานเสร็จแล้ว', body: 'สรุป', url: '/chat?id=9', kind: 'job_done', chat_id: 9 });
    const old = F.sent.find(m => m.token === OLD), neu = F.sent.find(m => m.token === NEW);
    assert.deepEqual(old, { token: OLD, notification: { title: 'งานเสร็จแล้ว', body: 'สรุป' }, data: { url: '/chat?id=9', kind: 'job_done', chat_id: '9' }, android: { priority: 'HIGH' } });
    assert.equal(neu.notification, undefined, 'data only: the app draws it, so it can add buttons and replace an old one'); assert.deepEqual([neu.data.title, neu.data.message, neu.data.channelId, neu.data.tag], ['งานเสร็จแล้ว', 'แตะเพื่อดูผล', 'job_done', 'chat:9']); assert.deepEqual(JSON.parse(neu.data.body), { url: '/chat?id=9', kind: 'job_done', chat_id: '9' });
    assert.ok(Object.values(neu.data).every(v => typeof v === 'string'), 'FCM data must be strings');
    F.sent.length = 0; await pushApp(t.env, u.id, { kind: 'needs_you', chat_id: 9, url: '/chat?id=9', en: ['EN', 'e'], th: ['TH', 'ท'] }); assert.deepEqual(F.sent.map(m => [m.token, m.data.title, m.data.categoryId]), [[NEW, 'TH', 'needs_you']], 'only the new app');
    await t.json('/api/push/fcm', { method: 'POST', ...as(token), body: { token: NEW, lang: 'th', mute: ['job_done', 'ไม่มีชนิดนี้'] } }); assert.equal(t.DB.raw.prepare('SELECT mute FROM fcm_tokens WHERE token=?').get(NEW).mute, 'job_done'); F.sent.length = 0; await sendPush(t.env, u.id, { title: 'x', url: '/chat?id=9', kind: 'job_done', chat_id: 9 }); assert.deepEqual(F.sent.map(m => m.token), [OLD], 'a kind switched off in the app is not sent to it');
    F.sent.length = 0; await pushApp(t.env, u.id, { kind: 'needs_you', chat_id: 9, url: '/chat?id=9', en: ['EN', 'e'], th: ['TH', 'ท'] }); assert.equal(F.sent.length, 1, 'other kinds still arrive');
    await t.json('/api/push/fcm', { method: 'POST', ...as(token), body: { token: OLD } }); assert.equal(t.DB.raw.prepare('SELECT app FROM fcm_tokens WHERE token=?').get(OLD).app, 2, 'installed over the old app with the same Firebase token');
    const b = await t.user(); await t.json('/api/push/fcm', { method: 'DELETE', cookie: b.cookie, body: { token: NEW } }); assert.equal(n(t, 'SELECT COUNT(*) n FROM fcm_tokens WHERE token=?', NEW), 1, 'another user cannot remove it');
  } finally { F.restore(); }
});

test('a phone moved from the old app: its old push registration follows the new login and dies with it', async () => {
  const { sendPush } = await import('../src/push.js'), setup = async () => { const t = await makeEnv(), F = await fcm(t), a = await t.user(); t.DB.raw.prepare('UPDATE sessions SET ua=? WHERE user_id=?').run(WV, a.id); await t.json('/api/push/fcm', { method: 'POST', cookie: a.cookie, body: { token: OLD } }); return { t, F, a, got: async u => { F.sent.length = 0; await sendPush(t.env, u.id, { title: 'x', body: 'y' }); return F.sent.length; }, move: more => t.json('/api/app/session', { method: 'POST', cookie: a.cookie, body: { from: 'webview', ...more } }) }; };
  for (const more of [{ push: OLD, lang: 'th' }, {}]) { // แอปรู้โทเคนของเครื่อง · แอปอ่านโทเคนไม่ได้
    const { t, F, a, got, move } = await setup(); try {
      const token = (await move(more)).data.token; assert.equal(await got(a), more.push ? 1 : 0, 'still on after the move when the phone is known');
      await t.json('/api/logout', { method: 'POST', ...as(token) }); assert.equal(await got(a), 0, 'logged out: nothing more on this phone');
    } finally { F.restore(); }
  }
  const { t, F, a, got } = await setup(); try { // ล็อกอินเดิมหมดอายุไปแล้ว แล้วอีกคนล็อกอินบนเครื่องเดียวกัน
    const b = await t.user(), r = await redeem(t, { t: await ticketOf(t, b), v: V, push: OLD }); assert.equal(r.status, 200); assert.equal(await got(a), 0, 'the previous owner of the phone'); assert.equal(await got(b), 0, 'and the new one is asked by the app first');
  } finally { F.restore(); }
});

test('the lock screen of the new app shows no answers, prompts or customer data unless a caller wrote the text for it', async () => {
  const { fcmMessage } = await import('../src/push.js'), body = 'ข้อความลับ a@b.co', of = (m, r = { token: NEW, app: 2, lang: 'th' }) => JSON.stringify(fcmMessage(r, { title: 'T', body, url: '/chat', ...m }));
  for (const m of [{ kind: 'job_done' }, { kind: 'needs_you' }, { kind: 'chat_done' }, { url: '/admin?tab=payments' }]) { assert.ok(!of(m).includes('ลับ'), JSON.stringify(m)); assert.ok(of(m, { token: OLD, app: null }).includes('ลับ'), 'the old app is unchanged'); }
  assert.ok(of({ kind: 'limit' }).includes('ลับ')); assert.ok(of({}).includes('ลับ'), 'plan and news messages are written for this');
  const two = { kind: 'job_done', title: 'งานเบื้องหลังเสร็จแล้ว', en: ['Background work is done', 'Tap'], th: ['งานเสร็จ', 'แตะ'] }, old = JSON.parse(of(two, { token: OLD, app: null, lang: null })).notification;
  assert.deepEqual([old.title, old.body], [two.title, body], 'the old app has no language of its own: it gets the text it always got'); assert.match(of(two), /งานเสร็จ/); assert.match(of(two, { token: NEW, app: 2, lang: 'en' }), /Background work is done/);
});

test('chat_done: sent once when nobody read the end, never for a stopped answer, never with chat text', async () => {
  const f = await fakeModel((q, s) => f.sse(s, 'เนื้อหาลับของคำตอบ')), t = await makeEnv({ K: 'k', NOTICE_MS: '1' }), DO = runner(t), F = await fcm(t);
  try {
    const m = addModel(t.DB, { name: 'M', base_url: f.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1000, limit_week: 1000 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + DAY, u.id);
    const token = await login(t, u); await t.json('/api/push/fcm', { method: 'POST', ...as(token), body: { token: NEW } }); await t.json('/api/push/fcm', { method: 'POST', cookie: u.cookie, body: { token: OLD } });
    const ask = o => t.call('/api/chat', { method: 'POST', ...o, body: { model_id: m.id, text: 'คำถามลับ' } });
    await readSSE(await ask(as(token))); await DO.idle(); assert.equal(F.sent.length, 0, 'the app read to the end of a quick answer');
    const cid = (await readSome(await ask(as(token)), 1))[0].chat_id; await DO.idle(); assert.equal(F.sent.length, 1, 'the app was closed'); const d = F.sent[0]; assert.equal(d.token, NEW); assert.deepEqual([d.data.channelId, JSON.parse(d.data.body).chat_id], ['chat_done', String(cid)]); assert.ok(!/ลับ/.test(JSON.stringify(d)), 'nothing from the chat on the lock screen');
    F.sent.length = 0; await readSome(await ask({ cookie: u.cookie }), 1); await DO.idle(); assert.equal(F.sent.length, 0, 'a quick answer asked on the web is not news');
    const { chatNotice } = await import('../src/push.js'), J = more => ({ cid: 5, u: { id: u.id, viaApp: true }, ...more }), sent = async (j, s) => { F.sent.length = 0; const { seen: read = true, ...more } = s; await chatNotice(t.env, j, { ms: 5e3, failed: false, seen: async () => read, ...more }); return F.sent.map(x => x.data.channelId + '|' + x.data.title); };
    const web = { u: { id: u.id } }; assert.deepEqual(await sent(J(), { ms: 16e3 }), ['chat_done|Your answer is ready'], 'long answers always, in case the phone dropped off without telling');
    assert.deepEqual(await sent(J(web), { seen: false, ms: 31e3 }), ['chat_done|Your answer is ready']); assert.deepEqual(await sent(J(web), { seen: true, ms: 9e5 }), []); assert.deepEqual(await sent(J(web), { seen: false, ask: 'Gmail' }), ['needs_you|Kyber needs your OK']);
    assert.deepEqual(await sent(J(), { seen: false, failed: true }), ['chat_done|The answer did not finish']); for (const k of ['task', 'pid', 'eph', 'dex', 'studio']) assert.deepEqual(await sent(J({ [k]: 1 }), { seen: false, ms: 9e5 }), [], k + ' has its own notification');
  } finally { F.restore(); f.close(); }
});

test('a stopped answer is not announced', async () => { // โมเดลปลอมไม่จบเอง: จบเพราะผู้ใช้กดหยุดเท่านั้น
  const f = await fakeModel((q, s) => { s.writeHead(200, { 'content-type': 'text/event-stream' }); for (let i = 0; i < 30; i++) s.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'กำลังตอบไปเรื่อย ๆ ' } }] }) + '\n\n'); }), t = await makeEnv({ K: 'k', NOTICE_MS: '1' }), DO = runner(t), F = await fcm(t);
  try {
    const m = addModel(t.DB, { name: 'M', base_url: f.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1000, limit_week: 1000 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + DAY, u.id);
    const token = await login(t, u); await t.json('/api/push/fcm', { method: 'POST', ...as(token), body: { token: NEW } });
    const cid = (await readSome(await t.call('/api/chat', { method: 'POST', ...as(token), body: { model_id: m.id, text: 'x' } }), 5))[0].chat_id; assert.equal((await t.json('/api/chat', { method: 'POST', ...as(token), body: { resume: true, chat_id: cid, stop: true } })).status, 200);
    await DO.idle(); assert.equal(F.sent.length, 0);
  } finally { F.restore(); f.close(); }
});

test('the Agent on the computer asks: phones hear it once per question, and long commands stay readable', async () => {
  const t = await makeEnv(), u = await t.user({ balance: 10 }), F = await fcm(t), token = await login(t, u), key = 'sk-astra-' + 'ab'.repeat(24), c = addChat(t, u, 'งานบนคอม', Date.now());
  try {
    t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'Desktop Agent', await sha(key), key.slice(0, 14), Date.now()); t.DB.raw.prepare('UPDATE users SET balance=10 WHERE id=?').run(u.id);
    await t.json('/api/push/fcm', { method: 'POST', ...as(token), body: { token: NEW } }); const push = async ask => { const r = await t.json('/v1/remote/push', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: { chat_id: c, running: true, ...(ask ? { ask } : {}) } }); assert.equal(r.status, 200, JSON.stringify(r.data)); await Promise.all(t.ctx.pending); return r.data; };
    const q = { id: 1, title: 'รันคำสั่ง', detail: 'รันคำสั่ง (ใน C:\\work):\n\n' + 'echo "x"\n'.repeat(150), allowAll: true }; await push(q); await push(q); await push(q); assert.equal(F.sent.length, 1, 'the computer repeats the question every 3 seconds'); assert.equal(F.sent[0].data.channelId, 'needs_you'); assert.ok(!/echo/.test(JSON.stringify(F.sent[0])));
    const box = (await t.json('/api/app/inbox', as(token))).data; assert.equal(box.count, 1); assert.equal(box.items[0].detail, q.detail, 'the whole command is visible');
    await t.json(box.items[0].allow.path, { method: 'POST', ...as(token), body: box.items[0].allow.body }); assert.deepEqual((await push(q)).answer, { id: 1, v: 'yes' }); await push(); await push({ ...q, id: 2, detail: 'rm x' }); assert.equal(F.sent.length, 2, 'a new question is announced');
    for (const detail of ['รันคำสั่ง (ใน C:\\work):\n\n' + 'y'.repeat(1500), 'โฟลเดอร์งาน: C:\\work\n\nรันคำสั่ง (ใน C:\\work):\n\n' + 'y'.repeat(1500), 'โฟลเดอร์งาน: C:\\work\n\nedit_file a.js\n\n' + Array(40).fill('+ x').join('\n'), 'z'.repeat(3000)]) { await push({ id: 9, title: 'x', detail }); const [i] = (await t.json('/api/app/inbox', as(token))).data.items; assert.equal(i.allow, undefined, 'the desktop app cuts at this length without saying so'); assert.equal(i.cut, true); assert.ok(i.deny); }
    await push({ id: 3, title: 'รันคำสั่ง', detail: 'x'.repeat(30000) + 'rm -rf /', allowAll: true }); const cut = (await t.json('/api/app/inbox', as(token))).data.items[0], web = (await t.json('/api/remote/' + c, { cookie: u.cookie })).data.ask;
    assert.match(cut.detail, /ยังมีอีก 10008 ตัวอักษร/); assert.equal(cut.allow, undefined, 'cannot approve what is not shown'); assert.ok(cut.deny); assert.match(web.detail, /ยังมีอีก 10008/); assert.equal(web.allowAll, false);
  } finally { F.restore(); }
});

test('app statistics: totals per day only, no user id, no content, nothing unknown gets in', async () => {
  const t = await makeEnv(), u = await t.user(), token = await login(t, u), send = (body, o = as(token)) => t.json('/api/app/stats', { method: 'POST', ...o, body }), base = { ver: '2.0.0 (10042)', os: 'android 14' };
  assert.equal((await send({ ...base, open: 3, send: 2, crash: 1, note: 'ลับ', email: u.email })).status, 200); assert.equal((await send({ ...base, open: 2, notice: 1e9, send: -5 })).status, 200);
  const rows = t.DB.raw.prepare('SELECT * FROM app_stats ORDER BY k').all(); assert.deepEqual(rows.map(r => [r.ver, r.os, r.k, r.n]), [[base.ver, base.os, 'crash', 1], [base.ver, base.os, 'notice', 1000], [base.ver, base.os, 'open', 5], [base.ver, base.os, 'send', 2]]);
  assert.deepEqual(Object.keys(rows[0]).sort(), ['day', 'k', 'n', 'os', 'ver']); assert.match(rows[0].day, /^\d{4}-\d\d-\d\d$/);
  for (const bad of [{ os: base.os, open: 1 }, { ...base, ver: '<b>', open: 1 }, { ...base, os: 'android 14; Pixel of Somchai', open: 1 }]) assert.equal((await send(bad)).status, 400);
  assert.equal((await send({ ...base, open: 1 }, { cookie: u.cookie })).status, 403, 'only the app sends these'); for (let i = 0; i < 12; i++) await send({ ...base, open: 100 }); assert.ok(t.DB.raw.prepare("SELECT n FROM app_stats WHERE k='open'").get().n < 700, 'one phone cannot drown the totals');
});

test('an app that registers for notices in a loop is stopped, and its phone stays registered', async () => {
  const t = await makeEnv(), u = await t.user(), token = await login(t, u), NEW = 'n'.repeat(140), post = o => t.json('/api/push/fcm', { method: 'POST', ...o, body: { token: NEW } }); let last;
  for (let i = 0; i < 70; i++) last = await post(as(token)); assert.equal(last.status, 429); assert.equal(n(t, 'SELECT COUNT(*) n FROM fcm_tokens WHERE app=2'), 1);
  assert.equal((await post(as(await login(t, await t.user())))).status, 200, 'other people are not affected'); for (let i = 0; i < 70; i++) last = await post({ cookie: u.cookie }); assert.equal(last.status, 200, 'the website and the old app are not limited here');
});

test('beta: the app learns the newest trial build, and hears "none" before there is one', async () => {
  const files = new Map(), t = await makeEnv({ SLIPS: { get: async k => files.has(k) ? { text: async () => files.get(k) } : null } }), u = await t.user(), token = await login(t, u), ask = async () => (await t.json('/api/app/beta', as(token))).data;
  assert.deepEqual(await ask(), { build: null }); files.set('dl/beta.txt', '10042\n'); assert.deepEqual(await ask(), { build: 10042 }); files.set('dl/beta.txt', 'oops'); assert.deepEqual(await ask(), { build: null });
});

test('inbox: "only reads" comes from the tool itself, never from its name', async () => {
  const t = await makeEnv(), u = await t.user(), token = await login(t, u), c = addChat(t, u, 'Drive', Date.now()); await t.json('/api/connectors/approve/1', { cookie: u.cookie }); await t.json('/api/connectors', { cookie: u.cookie });
  const sv = t.DB.raw.prepare("INSERT INTO mcp_servers (user_id,name,url,tools_json,enabled,created_at) VALUES (?,'Drive','https://mcp.example/x',?,1,?) RETURNING id").get(u.id, JSON.stringify([{ name: 'find_and_replace' }, { name: 'list_files', ro: true }]), Date.now()).id;
  for (const tool of ['find_and_replace', 'list_files', 'list_gone']) t.DB.raw.prepare("INSERT INTO tool_approvals (user_id,chat_id,server_id,server,tool,args_json,created_at) VALUES (?,?,?,'Drive',?,'{}',?)").run(u.id, c, sv, tool, Date.now());
  const { items } = (await t.json('/api/app/inbox', as(token))).data; assert.deepEqual(Object.fromEntries(items.map(i => [i.action, i.ro])), { find_and_replace: undefined, list_files: true, list_gone: undefined });
});
