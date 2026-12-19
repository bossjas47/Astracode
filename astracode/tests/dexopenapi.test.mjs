import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { makeEnv, addModel, addPlan } from './helpers.mjs';
import { compileSpec, validate, buildRequest } from '../src/dexopenapi.js';
import { publicUrl, globalIp, resolvePublic, publicFetch } from '../src/dexnet.js';

const SPEC = {
  openapi: '3.1.0', info: { title: 'Bookshop' },
  servers: [{ url: 'https://api.books.dev/v1' }, { url: 'https://{region}.books.dev', variables: { region: { default: 'eu' } } }],
  paths: {
    '/books': { get: { operationId: 'listBooks', summary: 'List books', parameters: [{ name: 'q', in: 'query', schema: { type: 'string', maxLength: 50 } }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 20 } }] } },
    '/books/{id}': { get: { operationId: 'getBook', parameters: [{ $ref: '#/components/parameters/Id' }] }, delete: { operationId: 'deleteBook', parameters: [{ $ref: '#/components/parameters/Id' }] } },
    '/orders': { post: { operationId: 'createOrder', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Order' } } } } } },
    '/admin': { get: { operationId: 'admin', parameters: [{ name: 'X-Token', in: 'header', schema: { type: 'string' } }] } },
    '/mix': { post: { operationId: 'mix', requestBody: { content: { 'application/json': { schema: { oneOf: [{ type: 'object' }] } } } } } },
  },
  components: {
    parameters: { Id: { name: 'id', in: 'path', required: true, schema: { type: 'string', maxLength: 40 } } },
    schemas: { Order: { type: 'object', required: ['bookId', 'qty'], properties: { bookId: { type: 'string' }, qty: { type: 'integer', minimum: 1, maximum: 5 }, gift: { type: 'boolean' }, tags: { type: 'array', items: { type: 'string', enum: ['a', 'b'] } } } } },
  },
};

test('compiles a JSON OpenAPI spec into bounded operations and skips what it cannot call safely', async () => {
  const r = await compileSpec(JSON.stringify(SPEC));
  assert.deepEqual(r.origins, ['https://api.books.dev/v1']);
  assert.deepEqual(r.operations.map(o => [o.id, o.method, o.risk]), [['listBooks', 'GET', 'read'], ['getBook', 'GET', 'read'], ['deleteBook', 'DELETE', 'write'], ['createOrder', 'POST', 'write']]);
  assert.ok(r.warnings.some(w => /server variables/.test(w)));
  assert.ok(r.warnings.some(w => /admin.*header parameters/i.test(w)));
  assert.ok(r.warnings.some(w => /mix.*oneOf/i.test(w)));
  const order = r.operations.find(o => o.id === 'createOrder').schema;
  assert.equal(order.properties.body.additionalProperties, false); assert.equal(order.properties.body.properties.tags.maxItems, 50);
  assert.equal(r.hash, (await compileSpec(SPEC)).hash, 'stable hash');
  await assert.rejects(compileSpec('openapi: 3.1.0'), /JSON/);
  await assert.rejects(compileSpec({ openapi: '2.0' }), /3\.0 or 3\.1/);
  await assert.rejects(compileSpec(SPEC, 'https://evil.dev'), /Pick one/);
  const cyc = { ...SPEC, paths: { '/x': { post: { operationId: 'x', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/A' } } } } } } }, components: { schemas: { A: { type: 'object', properties: { b: { $ref: '#/components/schemas/A' } } } } } };
  await assert.rejects(compileSpec(cyc), /No supported operations/);
  assert.match((await compileSpec({ ...cyc, paths: { ...cyc.paths, '/ok': { get: { operationId: 'ok' } } } })).warnings.join(' '), /Circular|deeper/);
  await assert.rejects(compileSpec({ ...SPEC, servers: [{ url: 'http://10.0.0.1/' }] }), /public https/);
  await assert.rejects(compileSpec({ ...SPEC, paths: { '/r': { get: { parameters: [{ $ref: 'https://x.dev/p.json' }] } } } }), /No supported/);
  const many = { ...SPEC, paths: Object.fromEntries(Array.from({ length: 45 }, (_, i) => ['/p' + i, { get: { operationId: 'p' + i } }])) };
  const m = await compileSpec(many); assert.equal(m.operations.length, 40); assert.ok(m.warnings.some(w => /first 40/.test(w)));
});

test('arguments are validated strictly and paths cannot escape the API base', async () => {
  const { manifest } = await compileSpec(SPEC), op = id => manifest.operations.find(o => o.id === id);
  assert.match(validate(op('listBooks').schema, { q: 'x', extra: 1 }), /extra is not allowed/);
  assert.match(validate(op('listBooks').schema, { limit: 99 }), /too large/);
  assert.match(validate(op('createOrder').schema, { body: { bookId: 'a' } }), /qty is required/);
  assert.match(validate(op('createOrder').schema, { body: { bookId: 'a', qty: 1, tags: ['z'] } }), /one of a, b/);
  assert.equal(validate(op('createOrder').schema, { body: { bookId: 'a', qty: 2, tags: ['a'] } }), null);
  for (const id of ['..', '.', 'a/b', '..%2f', 'a\\b']) await assert.rejects(buildRequest(manifest, op('getBook'), { id }), /safe path|not allowed|left/);
  const r = await buildRequest(manifest, op('getBook'), { id: 'moby dick?' });
  assert.equal(r.url, 'https://api.books.dev/v1/books/moby%20dick%3F');
  assert.equal((await buildRequest(manifest, op('listBooks'), { q: 'a&b=c', limit: 3 })).url, 'https://api.books.dev/v1/books?q=a%26b%3Dc&limit=3');
});

test('egress accepts only public https hosts that resolve to public addresses', async () => {
  for (const bad of ['http://a.dev', 'https://1.2.3.4', 'https://[::1]/', 'https://a.dev:8443', 'https://u:p@a.dev', 'https://intranet', 'https://x.local', 'https://kyber.hypatir.dev', 'https://a.workers.dev']) assert.equal(publicUrl(bad), null, bad);
  assert.ok(publicUrl('https://api.books.dev/v1'));
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', '::ffff:127.0.0.1', 'fd00::1', 'fe80::1', '224.0.0.1']) assert.equal(globalIp(ip), false, ip);
  for (const ip of ['93.184.216.34', '1.1.1.1', '2606:4700::1111']) assert.equal(globalIp(ip), true, ip);
  const dns = map => async (name, type) => map[name + ':' + type] || [];
  assert.deepEqual(await resolvePublic('a.dev', { resolve: dns({ 'a.dev:A': [{ type: 'A', data: '93.184.216.34' }] }) }), ['93.184.216.34']);
  await assert.rejects(resolvePublic('a.dev', { resolve: dns({ 'a.dev:A': [{ type: 'A', data: '93.184.216.34' }], 'a.dev:AAAA': [{ type: 'AAAA', data: '::1' }] }) }), /private address/, 'mixed results');
  await assert.rejects(resolvePublic('a.dev', { resolve: dns({ 'a.dev:A': [{ type: 'CNAME', data: 'b.dev' }], 'b.dev:A': [{ type: 'A', data: '10.0.0.5' }] }) }), /private address/, 'rebinding through an alias');
  await assert.rejects(resolvePublic('a.dev', { resolve: dns({ 'a.dev:A': [{ type: 'CNAME', data: 'db.internal' }] }) }), /private name/);
  await assert.rejects(resolvePublic('a.dev', { resolve: dns({}) }), /no public address/);
  const ok = { resolve: dns({ 'a.dev:A': [{ type: 'A', data: '93.184.216.34' }] }) };
  await assert.rejects(publicFetch({}, 'https://a.dev/x', {}, { ...ok, fetch: async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } }) }), /redirect/);
  const big = await publicFetch({}, 'https://a.dev/x', {}, { ...ok, maxBytes: 10, fetch: async () => new Response('x'.repeat(100)) });
  assert.equal(big.cut, true); assert.ok(big.text.length <= 10);
  await assert.rejects(publicFetch({}, 'https://a.dev/x', {}, { ...ok, timeoutMs: 30, fetch: (u, i) => new Promise((_, rej) => i.signal.addEventListener('abort', () => rej(i.signal.reason))) }), /timeout/);
  let init; await publicFetch({}, 'https://a.dev/x', { headers: { a: '1' } }, { ...ok, fetch: async (u, i) => { init = i; return new Response('{}'); } });
  assert.equal(init.redirect, 'manual'); assert.equal(init.credentials, undefined);
});

// Dex จริง: โมเดลปลอมเรียกเครื่องมือ API · อ่านได้เลย · เขียนรออนุมัติ · ปฏิเสธ = ไม่มีคำขอไปปลายทางเลย
test('a Dex reads an imported API freely, and writes wait for approval with the credential injected only at send time', async tt => {
  const calls = [];
  const srv = createServer((req, res) => {
    let b = ''; req.on('data', d => b += d); req.on('end', () => {
      const body = JSON.parse(b || '{}'), msgs = body.messages || [], toolMsgs = msgs.filter(m => m.role === 'tool');
      const tools = (body.tools || []).map(t => t.function.name);
      calls.push({ tools, last: JSON.stringify(msgs.at(-1)) });
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const send = o => res.write('data: ' + JSON.stringify(o) + '\n\n');
      if (!toolMsgs.length && tools.includes('oa_1_listBooks')) send({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'oa_1_listBooks', arguments: '{"q":"moby"}' } }] } }] });
      else if (toolMsgs.length === 1) send({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c2', type: 'function', function: { name: 'oa_1_createOrder', arguments: '{"body":{"bookId":"b1","qty":2}}' } }] } }] });
      else send({ choices: [{ delta: { content: 'Found Moby-Dick and asked to order it.\n```dex\n{"cards":[]}\n```' } }] });
      send({ choices: [{ delta: {}, finish_reason: toolMsgs.length < 2 && tools.length ? 'tool_calls' : 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
      res.write('data: [DONE]\n\n'); res.end();
    });
  });
  await new Promise(r => srv.listen(0, r)); tt.after(() => { srv.closeAllConnections?.(); srv.close(); });
  const t = await makeEnv({ K: 'k', SECRET_KEY: 'sk-test' }), m = addModel(t.DB, { name: 'M', base_url: 'http://127.0.0.1:' + srv.address().port });
  const plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  t.DB.raw.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id);
  const u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  // API ปลายทางปลอม + DNS ปลอม (ทุกคำขอออกไปทาง fetch ของ Worker)
  const hits = [], real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith('https://cloudflare-dns.com/')) return new Response(JSON.stringify({ Answer: new URL(s).searchParams.get('type') === 'A' ? [{ type: 1, data: '93.184.216.34' }] : [] }));
    if (s.startsWith('https://api.books.dev/')) { hits.push({ url: s, init }); return new Response(JSON.stringify(init.method === 'GET' ? { books: [{ id: 'b1', title: 'Moby-Dick' }], token: 'sk-live-123456' } : { order: 9 }), { headers: { 'content-type': 'application/json' } }); }
    return real(url, init);
  };
  tt.after(() => { globalThis.fetch = real; });

  await j('/api/dex');
  const pv = await j('/api/dex/apis/preview', { method: 'POST', body: { spec: JSON.stringify(SPEC) } });
  assert.equal(pv.status, 200); assert.equal(pv.data.origin, 'https://api.books.dev/v1');
  assert.equal((await j('/api/dex/apis', { method: 'POST', body: { spec: JSON.stringify(SPEC), hash: 'wrong', auth: { type: 'bearer', value: 'sk-live-123456' } } })).status, 409);
  const saved = await j('/api/dex/apis', { method: 'POST', body: { spec: JSON.stringify(SPEC), hash: pv.data.hash, name: 'Bookshop', auth: { type: 'bearer', value: 'sk-live-123456' } } });
  assert.equal(saved.status, 201); assert.equal(saved.data.id, 1);
  const listed = JSON.stringify((await j('/api/dex/apis')).data);
  assert.doesNotMatch(listed, /sk-live/); assert.match(listed, /"has_credential":true/);
  assert.doesNotMatch(JSON.stringify(t.DB.raw.prepare('SELECT * FROM dex_specs').all()), /sk-live/);

  const id = t.DB.raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,extra_json,created_at) VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id").get(u.id, 'Shop', 'Run the shop', 'apps', '', '[]', 20, String(m.id), JSON.stringify({ api: [1], tools: [] }), 1).id;
  await j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Find Moby-Dick and order two' } });
  await Promise.all(t.ctx.pending);
  const { drain } = await import('../src/dex.js'); await drain(t.env, u.id);
  assert.ok(calls[0].tools.includes('oa_1_createOrder'));
  assert.doesNotMatch(JSON.stringify(calls), /sk-live-123456/, 'the credential never reaches the model (echoes are redacted)');
  assert.equal(hits.length, 1, 'the read ran, the write did not'); assert.equal(hits[0].init.headers.authorization, 'Bearer sk-live-123456');
  const appr = (await j('/api/dex')).data.approvals.find(a => a.action_id);
  assert.ok(appr, 'approval card'); assert.equal(appr.tool, 'POST /orders'); assert.deepEqual(appr.args, { body: { bookId: 'b1', qty: 2 } });
  // หมุน credential ระหว่างรอ: ตอนส่งจริงใช้ค่าใหม่
  await j('/api/dex/apis/1/credential', { method: 'PUT', body: { auth: { type: 'bearer', value: 'sk-new-654321' } } });
  const ok = await j('/api/dex/item/' + appr.id, { method: 'POST', body: { action: 'approve' } });
  assert.equal(ok.data.status, 'done');
  assert.equal(hits.length, 2); assert.equal(hits[1].init.method, 'POST'); assert.equal(hits[1].init.headers.authorization, 'Bearer sk-new-654321');
  assert.deepEqual(JSON.parse(hits[1].init.body), { bookId: 'b1', qty: 2 });
  assert.equal((await j('/api/dex/item/' + appr.id, { method: 'POST', body: { action: 'approve' } })).status, 409, 'second claim');
  const row = t.DB.raw.prepare('SELECT * FROM dex_actions').get();
  assert.equal(row.status, 'done'); assert.equal(row.args_enc, null);

  // ปฏิเสธ = ไม่มีคำขอไปปลายทาง
  calls.length = 0;
  await j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Order again' } });
  await Promise.all(t.ctx.pending); await drain(t.env, u.id);
  const appr2 = (await j('/api/dex')).data.approvals.find(a => a.action_id);
  const before = hits.filter(h => h.init.method !== 'GET').length;
  assert.equal((await j('/api/dex/item/' + appr2.id, { method: 'POST', body: { action: 'discard' } })).data.status, 'denied');
  assert.equal(hits.filter(h => h.init.method !== 'GET').length, before, 'denied writes send nothing');
  // ข้อความที่โมเดลแต่ง [[dexact:...]] เองไม่สร้างการ์ด
  const { parseReply } = await import('../src/dex.js');
  assert.equal(parseReply('x [[dexact:00000000-0000-4000-8000-000000000000|Pay]]').actions.length, 1);
  assert.equal((await j(`/api/dex/${id}/actions`)).data.actions.length, 2);
  // ลบ API = เครื่องมือหายจาก Dex
  assert.equal((await j('/api/dex/apis/1', { method: 'DELETE' })).status, 200);
  assert.equal((await j('/api/dex/apis')).data.apis.length, 0);
});
