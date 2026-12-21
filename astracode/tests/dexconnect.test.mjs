import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel } from './helpers.mjs';
import { toolsFor, apiTool } from '../src/dexopenapi.js';

const spec = { openapi: '3.0.3', info: { title: 'Orders' }, servers: [{ url: 'https://orders.example.org/v1' }],
  paths: { '/orders': { get: { operationId: 'list', summary: 'List orders' }, post: { operationId: 'create', summary: 'Create order' } } },
  components: { securitySchemes: { auth: { type: 'http', scheme: 'bearer' } } } };
const docs = 'https://docs.example.org/api', about = 'List orders';
async function setup(tt, replies = []) {
  const fm = await fakeModel((req, res) => fm.sse(res, replies.shift() ?? JSON.stringify(spec)));
  tt.after(() => fm.close());
  const t = await makeEnv({ K: crypto.randomUUID(), SECRET_KEY: crypto.randomUUID() }), db = t.DB.raw;
  const model = addModel(t.DB, { name: 'Orders', base_url: fm.url }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [model.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user(), other = await t.user();
  db.prepare('UPDATE users SET plan_id=?,plan_expires=?').run(plan.id, Date.now() + 864e5);
  db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const call = (path, body, user = u, method = body ? 'POST' : 'GET') => t.json('/api/dex' + path, { method, cookie: user.cookie, body });
  const dex = await call('', { name: 'Orders', goal: 'Review orders', role: 'custom', kind: 'apps', budget: 40, model: String(model.id) });
  assert.ok(dex.data.id);
  const id = dex.data.id, draft = (extra = {}) => call('/connect', { dex_id: id, about, ...extra });
  const real = globalThis.fetch, network = { docs: JSON.stringify(spec), calls: 0, sent: false, key: crypto.randomUUID() };
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('https://cloudflare-dns.com/')) return Response.json({ Answer: [{ type: 1, data: '93.184.216.34' }] });
    if (String(url) === docs) return new Response(network.docs);
    if (String(url) === 'https://orders.example.org/v1/orders') {
      network.calls++; network.sent = init.method === 'GET' && init.headers.authorization === 'Bearer ' + network.key;
      return Response.json({ echo: network.key, other: crypto.randomUUID() });
    }
    return real(url, init);
  };
  tt.after(() => { globalThis.fetch = real; });
  return { call, draft, id, db, network, env: t.env, u, other, hits: fm.hits };
}

test('owner reviews a draft, saves a key separately, activates Studio and tests a GET without exposing the response', async tt => {
  const { call, draft, id, db, network, env, u, other, hits } = await setup(tt);
  const r = await draft(); assert.equal(r.status, 201);
  const sid = r.data.id, base = '/apis/' + sid;
  const row = () => db.prepare('SELECT * FROM dex_specs WHERE id=?').get(sid);
  assert.equal(row().status, 'draft');
  assert.deepEqual(await toolsFor(env, u.id, [sid]), []);
  const studio = '/' + id + '/studio', rev = (await call(studio)).data.rev;
  assert.equal((await call(studio, { baseRev: rev, config: { api: [sid] } }, u, 'PUT')).status, 404);
  assert.equal((await call(base + '/activate', {})).status, 400);
  assert.equal((await apiTool(env, u, { apis: [sid] }, 'oa_' + sid + '_list', {})).ok, false);
  assert.equal((await call(base + '/test', {})).status, 409);
  assert.equal((await call('/connect', { dex_id: id, about }, other)).status, 404);
  for (const action of ['activate','discard','test']) assert.equal((await call(base + '/' + action, {}, other)).status, 404);
  const save = value => call(base + '/credential', { auth: { type: 'bearer', value } }, u, 'PUT');
  assert.equal((await save(network.key.slice(0, 8))).data.api.credential_hint, null);
  const saved = await save(network.key);
  assert.ok(saved.data.api.credential_hint === network.key.slice(-4));
  assert.ok(row().credential_enc && !JSON.stringify(row()).includes(network.key));
  assert.equal((await call(base + '/activate', {})).status, 200);
  assert.equal(row().status, 'active');
  assert.deepEqual((await call('/' + id + '/studio')).data.config.api, [sid]);
  assert.equal((await toolsFor(env, u.id, [sid])).length, 2);
  const result = await call(base + '/test', {});
  assert.equal(result.data.http, 200); assert.ok(!result.data.preview);
  assert.ok(network.sent && network.calls === 1);
  const thread = (await call('/thread/' + id)).data;
  assert.deepEqual(thread.msgs.find(m => m.kind === 'connect').data, { spec_id: sid });
  assert.equal(thread.connections[0].status, 'active');
  assert.equal((await draft()).status, 201);
  assert.ok(!JSON.stringify([hits, thread, saved.data, result.data, db.prepare('SELECT * FROM dex_items').all()]).includes(network.key));
});

test('refuses private docs and credentials, strips HTML and retries validation once', async tt => {
  const { draft, network, hits, call, id } = await setup(tt, ['{"openapi":"2.1"}']);
  assert.equal((await draft({ docs: 'https://127.0.0.1/api' })).status, 400);
  assert.equal((await draft({ about: 'API key: ' + network.key })).status, 400);
  assert.equal((await call('/' + id + '/run', { text: 'Connect with token=' + network.key })).status, 422);
  assert.equal(hits.length, 0);
  network.docs = '<style>hiddenCSS</style><script>hiddenScript</script><pre><code>GET /orders</code></pre><p>Authorization: Bearer ' + network.key + '</p>';
  assert.equal((await draft({ docs, credential: network.key })).status, 201);
  assert.equal(hits.length, 2);
  const prompts = JSON.stringify(hits);
  assert.ok(!prompts.includes(network.key) && !/hiddenCSS|hiddenScript/.test(prompts));
  assert.ok(prompts.includes('GET /orders') && prompts.includes('Only OpenAPI'));
});

test('two invalid answers stop without storing a draft', async tt => {
  const { draft, db, hits } = await setup(tt, ['{}','{}']);
  assert.equal((await draft()).status, 400);
  assert.equal(hits.length, 2);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM dex_specs').get().n, 0);
});

test('direct JSON bypasses model, limits drafts per user even after discard', async tt => {
  const { draft, call, hits, network } = await setup(tt);
  network.docs = JSON.stringify({ ...spec, components: { securitySchemes: { oauth: { type: 'oauth2' } } } });
  for (let i = 0; i < 10; i++) {
    const r = await draft({ docs }); assert.equal(r.status, 201);
    assert.equal(r.data.api.auth, 'none'); assert.ok(r.data.api.warnings.length);
    assert.equal((await call('/apis/' + r.data.id + '/discard', {})).status, 200);
  }
  assert.equal((await draft()).status, 429); assert.equal(hits.length, 0);
});

test('chat signal drafts Swagger directly for the requesting Dex', async tt => {
  const { call, id, hits, network } = await setup(tt, ['Review it.\n```dex\n' + JSON.stringify({ connect: { about, docs } }) + '\n```']);
  network.docs = JSON.stringify({ swagger: '2.0', host: 'orders.example.org', basePath: '/v1', paths: spec.paths, securityDefinitions: { key: { type: 'apiKey', in: 'header', name: 'X-Key' } } });
  await call('/' + id + '/run', { text: 'Connect orders API ' + docs });
  const t = (await call('/thread/' + id)).data;
  assert.equal(t.connections.length, 1); assert.equal(t.connections[0].header, 'X-Key');
  assert.equal(t.connections[0].origin, spec.servers[0].url); assert.equal(hits.length, 1);
});

test('bounds docs and actions, keeps relevant operations and never tests a parameterized GET', async tt => {
  const { draft, network, hits, call } = await setup(tt);
  network.docs = 'a'.repeat(600 * 1024 + 1);
  assert.equal((await draft({ docs })).status, 400);
  const paths = Object.fromEntries(Array.from({ length: 16 }, (_, i) => ['/products/' + i, { post: { operationId: 'create' + i } }]));
  paths['/orders/{id}'] = { get: { operationId: 'order', parameters: [{ in: 'path', name: 'id', schema: { type: 'integer' } }] } };
  network.docs = JSON.stringify({ ...spec, paths, components: {} });
  const r = await draft({ docs }); assert.equal(r.status, 201);
  assert.equal(r.data.api.operations.length, 15); assert.equal(r.data.api.operations[0].id, 'order');
  assert.equal(r.data.api.can_test, false);
  const base = '/apis/' + r.data.id;
  assert.equal((await call(base + '/activate', {})).status, 200);
  assert.equal((await call(base + '/discard', {})).status, 409);
  assert.equal((await call(base + '/test', {})).status, 400);
  assert.equal(network.calls, 0); assert.equal(hits.length, 0);
});

test('existing API rows migrate with null status and stay usable', async () => {
  const { DB, env } = await makeEnv();
  DB.raw.exec('CREATE TABLE dex_specs(id INTEGER PRIMARY KEY,user_id INTEGER,name TEXT,manifest_json TEXT)');
  const { compileSpec } = await import('../src/dexopenapi.js');
  const { ensureCols } = await import('../src/core.js');
  DB.raw.prepare('INSERT INTO dex_specs VALUES(1,1,?,?)').run('Orders', JSON.stringify((await compileSpec(spec)).manifest));
  await ensureCols(env);
  const old = DB.raw.prepare('SELECT status, credential_hint FROM dex_specs').get();
  assert.equal(old.status, null); assert.equal(old.credential_hint, null);
  assert.equal((await toolsFor(env, 1, [1])).length, 2);
});

test('an HTML docs page that links its OpenAPI file on the same host is used directly, without the model', async tt => {
  const { draft, network, hits } = await setup(tt, []);
  const json = network.docs, linked = new URL('/openapi.json', docs).href, real = globalThis.fetch;
  network.docs = '<h1>Orders API</h1><p>OpenAPI: <a href="/openapi.json">/openapi.json</a> · <a href="https://elsewhere.example/openapi.json">mirror</a></p>';
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push(String(url)); return String(url) === linked ? new Response(json) : real(url, init); };
  tt.after(() => { globalThis.fetch = real; });
  const r = await draft({ docs });
  assert.equal(r.status, 201);
  assert.equal(hits.length, 0);
  assert.ok(seen.includes(linked) && !seen.some(u => u.includes('elsewhere.example')));
});
