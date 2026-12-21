import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';
import { compileSpec, ensureApi } from '../src/dexopenapi.js';
import { seal } from '../src/projects.js';
import { pruneSiteApi, siteOps } from '../src/siteapi.js';
import { sdk } from '../src/sites.js';

async function setup(t, value = crypto.randomUUID()) {
  const hits = [], upstream = { reply: () => new Response(JSON.stringify({ echo: value, token: 'hidden', books: [1] })) };
  const app = await makeEnv({ SECRET_KEY: crypto.randomUUID(), SLIPS: {}, DEX_EGRESS: { fetch(url, init) {
    hits.push({ method: init.method, authorized: init.headers.authorization === 'Bearer ' + value });
    return upstream.reply();
  } } });
  const real = globalThis.fetch;
  globalThis.fetch = async url => {
    if (!String(url).startsWith('https://cloudflare-dns.com/')) throw new Error('Unexpected fetch');
    return Response.json({ Answer: new URL(url).searchParams.get('type') === 'A' ? [{ type: 1, data: '93.184.216.34' }] : [] });
  };
  t.after(() => { globalThis.fetch = real; });
  const u = await app.user(), plan = addPlan(app.DB, { name: 'Plus', price: 100 }), db = app.DB.raw;
  db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('opendex','all')").run();
  db.prepare("INSERT INTO sites(user_id,slug,title,src,src_id,ver,created_at,updated_at,dex_task) VALUES (?,'shop','Shop','artifact',1,1,1,1,42)").run(u.id);
  await ensureApi(app.env);
  if (!db.prepare("SELECT 1 FROM pragma_table_info('dex_specs') WHERE name='status'").get()) db.exec('ALTER TABLE dex_specs ADD COLUMN status TEXT');
  const { manifest, hash } = await compileSpec({ openapi: '3.1.0', servers: [{ url: 'https://books.example.org' }], paths: {
    '/books': { get: { operationId: 'list', summary: 'untrusted description', parameters: [{ in: 'query', name: 'q', schema: { type: 'string' } }] }, post: { operationId: 'create' } }
  } });
  db.prepare("INSERT INTO dex_specs(user_id,name,origin,hash,manifest_json,auth_type,credential_enc,at) VALUES (?,'Books',?,?,?,'bearer',?,1)").run(u.id, manifest.origin, hash, JSON.stringify(manifest), await seal(app.env, value));
  const owner = (body, cookie = u.cookie) => app.json('/api/sites/1/apis', { method: body ? 'POST' : 'GET', body, cookie });
  const toggle = (op_id, enabled = true) => owner({ spec_id: 1, op_id, enabled });
  const call = (op = 'list', headers = { origin: 'https://t.test' }, body = {}) => app.json('/s/shop/__api/1/' + op, { method: 'POST', headers, body });
  return { app, db, u, value, hits, upstream, owner, toggle, call };
}

test('owner access, explicit grants for each write, kill switch and revocation', async t => {
  const { app, owner, toggle, call, hits, db } = await setup(t);
  const other = await app.user();
  for (const b of [undefined, { on: true }]) assert.equal((await owner(b, other.cookie)).status, 404);
  const initial = (await owner()).data;
  assert.equal(initial.cfg.on, 0);
  assert.ok(initial.specs[0].operations.every(o => !o.enabled));
  assert.equal((await owner({ per_min: 0 })).status, 400);
  await owner({ on: true });
  assert.equal((await call()).status, 403);
  await toggle('list');
  assert.equal((await call('create')).status, 403);
  await toggle('create');
  assert.equal((await call('create')).status, 200);
  await toggle('create', false);
  assert.equal((await call('create')).status, 403);
  await owner({ on: 0 });
  assert.equal((await call()).status, 403);
  await owner({ on: 1 });
  db.prepare('UPDATE dex_specs SET user_id=?').run(other.id);
  assert.equal((await call()).status, 403);
  assert.equal((await toggle('list')).status, 403);
  assert.deepEqual(hits, [{ method: 'POST', authorized: true }]);
});

test('sandbox requires matching slug, rejects conflicting headers and missing origin', async t => {
  const { app, owner, toggle, call, hits } = await setup(t);
  await owner({ on: 1 }); await toggle('list');
  const referer = 'https://t.test/s/shop/cart';
  for (const h of [{}, { origin: 'https://evil.test', referer }, { origin: 'null', referer: referer.replace('shop', 'shop2') }, { referer: 'https://evil.test/s/shop/' }]) assert.equal((await call('list', h)).status, 403);
  assert.equal((await app.call('/s/shop/__api/1/list', { method: 'OPTIONS' })).status, 204);
  assert.equal((await call('list', { origin: 'null', referer })).status, 200);
  assert.equal((await call('list', { origin: 'null' })).status, 200); // sandbox ส่ง Origin null ไม่มี Referer
  assert.equal((await call('list', { origin: 'null' }, { q: null })).status, 200); // null = ไม่ใส่
  await owner({ origin_lock: 0 });
  assert.equal((await call('list', {})).status, 200);
  assert.equal(hits.length, 4);
});

test('draft and offline sites cannot invoke, prompt contains enabled ids and params only', async t => {
  const { app, u, owner, toggle, call, db, hits } = await setup(t);
  await owner({ on: 1 }); await toggle('list');
  const ops = async () => JSON.parse(await siteOps(app.env, u.id, null, 42));
  assert.deepEqual(await ops(), [{ name: 'Books', id: 1, operations: [{ id: 'list', params: ['q'] }] }]);
  db.exec("UPDATE dex_specs SET status='draft'");
  assert.deepEqual(await ops(), []);
  assert.equal((await call()).status, 403);
  assert.equal((await toggle('create')).status, 403);
  db.exec("UPDATE dex_specs SET status='active'");
  assert.equal((await call()).status, 200);
  db.exec("UPDATE sites SET status='off'");
  assert.equal((await call()).status, 404);
  assert.equal(hits.length, 1);
});

test('site minute and day budgets span IPs, individual IPs are limited independently', async t => {
  const { owner, toggle, call, db } = await setup(t);
  await owner({ on: 1, per_min: 11, per_day: 12 }); await toggle('list');
  const visit = n => call('list', { origin: 'https://t.test', 'cf-connecting-ip': '192.0.2.' + n });
  for (let i = 0; i < 10; i++) assert.equal((await visit(1)).status, 200);
  assert.equal((await visit(1)).status, 429);
  assert.equal((await visit(2)).status, 200);
  assert.equal((await visit(3)).status, 429);
  db.exec("UPDATE rate SET reset=0 WHERE key LIKE 'siteapi:%:min'");
  assert.equal((await visit(3)).status, 200);
  assert.equal((await visit(4)).status, 429);
});

test('injection, redaction, generic failures, size cap, metadata-only usage and retention', async t => {
  const { app, db, value, owner, toggle, call, hits, upstream } = await setup(t);
  await owner({ on: 1 }); await toggle('list');
  assert.equal((await call('list', undefined, { q: 42 })).status, 400);
  const r = await call('list', undefined, { q: 'private query' });
  assert.ok(!JSON.stringify(r.data).includes(value));
  assert.deepEqual(r.data, { ok: true, status: 200, data: { echo: '[redacted]', token: '[redacted]', books: [1] } });
  assert.deepEqual(hits, [{ authorized: true, method: 'GET' }]);
  upstream.reply = () => new Response(value, { status: 401, headers: { 'x-secret': value } });
  const refused = await call();
  assert.ok(!JSON.stringify(refused.data).includes(value) && !refused.res.headers.has('x-secret'));
  assert.equal(refused.data.status, 401);
  upstream.reply = () => new Response('a'.repeat(20000));
  assert.equal((await call()).data.data.length, 20000);
  upstream.reply = () => new Response('a'.repeat(262145));
  assert.equal((await call()).status, 502);
  const rows = db.prepare('SELECT * FROM site_api_log').all();
  assert.deepEqual(Object.keys(rows[0]), ['site_id', 'spec_id', 'op_id', 'status', 'ms', 'at']);
  assert.ok(!JSON.stringify(rows).includes(value) && !JSON.stringify(rows).includes('private query'));
  const list = (await owner()).data;
  assert.ok(!JSON.stringify(list).includes(value));
  assert.deepEqual(list.usage, [{ spec_id: 1, op_id: 'list', calls: 5, errors: 3 }]);
  db.exec('UPDATE site_api_log SET at=1 WHERE status=401');
  assert.equal((await owner()).data.usage[0].calls, 4);
  await pruneSiteApi(app.env, Date.now());
  assert.equal(db.prepare('SELECT COUNT(*) n FROM site_api_log').get().n, 4);
});

test('short and JSON-escaped credentials stay hidden in text and JSON', async t => {
  const { value, upstream, call, owner, toggle } = await setup(t, crypto.randomUUID().slice(0, 3) + '"');
  await owner({ on: 1 }); await toggle('list');
  for (const body of [value, JSON.stringify({ echo: value })]) {
    upstream.reply = () => new Response(body);
    const r = await call();
    assert.ok(r.data.data === '[redacted]' || r.data.data?.echo === '[redacted]');
  }
});

test('browser SDK posts JSON to the published slug and returns the envelope', async () => {
  const w = {};
  new Function('window', 'fetch', sdk('shop').slice(8, -9))(w, async (p, o) => {
    assert.equal(p, '/s/shop/__api/1/list'); assert.equal(o.method, 'POST');
    assert.deepEqual(JSON.parse(o.body), { q: 'book' });
    return Response.json({ ok: true, status: 200, data: [1] });
  });
  assert.deepEqual((await w.kyber.api(1, 'list', { q: 'book' })).data, [1]);
});

test('grants stay with one site and access follows the owner’s OpenDex entitlement', async t => {
  const { app, u, db, owner, toggle, call, hits } = await setup(t);
  await owner({ on: true }); await toggle('list');
  db.prepare("INSERT INTO sites(user_id,slug,title,src,src_id,ver,created_at,updated_at) VALUES (?,'second','Other','project',2,1,1,1)").run(u.id);
  const r = await app.json('/api/sites/2/apis', { method: 'POST', cookie: u.cookie, body: { on: true } });
  assert.equal(r.status, 200);
  assert.equal((await app.call('/s/second/__api/1/list', { method: 'POST', headers: { origin: 'https://t.test' }, body: {} })).status, 403);
  assert.deepEqual(JSON.parse(await siteOps(app.env, u.id, null, null, 2)), []);
  assert.equal((await call('list', undefined, { q: 'a'.repeat(65537) })).status, 400);
  db.exec("UPDATE settings SET value='' WHERE key='opendex'");
  assert.equal((await owner()).status, 403);
  assert.equal((await call()).status, 403);
  assert.equal(hits.length, 0);
});
