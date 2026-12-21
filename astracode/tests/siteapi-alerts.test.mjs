import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';
import { compileSpec, ensureApi } from '../src/dexopenapi.js';
import { siteProxy } from '../src/siteapi.js';
import { flushHeld } from '../src/dexnotify.js';

async function setup(t) {
  const sent = [], send = (_, uid, msg) => sent.push({ uid, ...msg });
  const upstream = { fetch: () => Response.json({ note: 'private response' }) };
  const app = await makeEnv({ SLIPS: {}, DEX_EGRESS: upstream }), db = app.DB.raw;
  t.mock.method(globalThis, 'fetch', async url => {
    if (!String(url).startsWith('https://cloudflare-dns.com/')) throw new Error('Unexpected fetch');
    return Response.json({ Answer: new URL(url).searchParams.get('type') === 'A' ? [{ type: 1, data: '93.184.216.34' }] : [] });
  });
  const u = await app.user(), plan = addPlan(app.DB, { name: 'Plus', price: 100 });
  db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  db.exec("INSERT OR REPLACE INTO settings(key,value) VALUES ('opendex','all')");
  db.prepare("INSERT INTO sites(user_id,slug,title,src,src_id,ver,created_at,updated_at) VALUES (?,'shop','Bakery','artifact',1,1,1,1)").run(u.id);
  await ensureApi(app.env);
  const { manifest, hash } = await compileSpec({ openapi: '3.1.0', servers: [{ url: 'https://shop.example.org' }], paths: {
    '/orders': { get: { operationId: 'list' }, post: { operationId: 'createOrder', parameters: [{ in: 'query', name: 'note', schema: { type: 'string' } }] } }
  } });
  db.prepare("INSERT INTO dex_specs(user_id,name,origin,hash,manifest_json,auth_type,at) VALUES (?,'Shop',?,?,?,'none',1)").run(u.id, manifest.origin, hash, JSON.stringify(manifest));
  const owner = (body, cookie = u.cookie, path = '/api/sites/1/apis') => app.json(path, { method: body ? 'POST' : 'GET', cookie, body });
  await owner({ on: 1 });
  for (const op_id of ['list', 'createOrder']) await owner({ enabled: true, spec_id: 1, op_id });
  const call = (op = 'createOrder') => {
    const rest = '/__api/1/' + op;
    const req = new Request('https://t.test/s/shop' + rest, { method: 'POST', headers: { origin: 'https://t.test' }, body: JSON.stringify(op === 'list' ? {} : { note: 'private argument' }) });
    return siteProxy(req, app.env, 1, 'shop', rest, {}, { send });
  };
  return { app, db, owner, u, sent, send, call, upstream };
}

test('only a successful write alerts the owner, with metadata alone', async t => {
  const { call, sent, u, upstream } = await setup(t);
  assert.equal((await (await call('list')).json()).ok, true);
  const fetch = upstream.fetch;
  upstream.fetch = () => new Response('', { status: 400 });
  assert.equal((await (await call()).json()).ok, false);
  assert.equal(sent.length, 0);
  upstream.fetch = fetch;
  assert.equal((await (await call()).json()).ok, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].uid, u.id);
  assert.equal(sent[0].title, 'New createOrder on Bakery');
  assert.equal(sent[0].url, '/sites#apis-1');
  assert.equal(sent[0].body, new Date(sent[0].body).toISOString());
});

test('concurrent writes share a minute and carry the count to the next alert once', async t => {
  const { call, sent, db } = await setup(t);
  await Promise.all([call(), call(), call()]);
  assert.equal(sent.length, 1);
  for (const extra of [true, false]) {
    db.exec('UPDATE site_api_alerts SET sent_at=sent_at-60000');
    await call();
    assert.equal(sent.at(-1).body.endsWith(' and 2 more'), extra);
  }
  assert.equal(sent.length, 3);
});

test('site writes respect the switch and quiet hours', async t => {
  const { call, sent, send, owner, app, db } = await setup(t);
  const prefs = body => owner(body, undefined, '/api/dex/prefs');
  assert.equal((await prefs({ site_write: 0 })).data.site_write, 0);
  await call();
  const h = new Date(Date.now() + 7 * 3600e3).getUTCHours();
  await prefs({ site_write: 1, quiet_from: h, quiet_to: (h + 2) % 24 });
  await call();
  assert.equal(sent.length, 0);
  assert.equal(db.prepare('SELECT held_site_write FROM dex_prefs').get().held_site_write, 1);
  await flushHeld(app.env, Date.now() + 3 * 3600e3, () => true, send);
  assert.equal(sent[0].url, '/sites');
});

test('only owners see the latest 50 calls for this site', async t => {
  const { app, db, owner } = await setup(t);
  const log = cookie => owner(null, cookie, '/api/sites/1/apis/log');
  assert.equal((await log((await app.user()).cookie)).status, 404);
  for (let i = 1; i <= 52; i++) db.prepare("INSERT INTO site_api_log VALUES (?,1,'list',200,3,?)").run(i === 52 ? 2 : 1, i);
  const { data } = await log();
  assert.equal(data.length, 50);
  assert.deepEqual(data[0], { at: 51, spec_id: 1, op_id: 'list', status: 200, ms: 3 });
  assert.equal(data.at(-1).at, 2);
});

test('stop all revokes every grant even after access is turned back on', async t => {
  const { app, owner, call } = await setup(t);
  assert.equal((await owner({ stop_all: true }, (await app.user()).cookie)).status, 404);
  assert.equal((await call()).status, 200);
  assert.equal((await owner({ stop_all: true })).status, 200);
  const { cfg, specs } = (await owner()).data;
  assert.equal(cfg.on, 0);
  assert.ok(specs[0].operations.every(o => !o.enabled));
  await owner({ on: 1 });
  assert.equal((await call()).status, 403);
});

test('the shared push cap preserves suppressed writes for the next alert', async t => {
  const { call, sent, u, db } = await setup(t);
  db.prepare('INSERT INTO rate(key,n,reset) VALUES (?,8,?)').run('dexpush:' + u.id, Date.now() + 60000);
  await call();
  assert.equal(sent.length, 0);
  db.exec('UPDATE site_api_alerts SET sent_at=sent_at-60000');
  db.prepare('DELETE FROM rate WHERE key=?').run('dexpush:' + u.id);
  await call();
  assert.ok(sent[0].body.endsWith(' and 1 more'));
});
