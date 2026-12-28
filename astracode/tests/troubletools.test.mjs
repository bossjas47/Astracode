// stress_page, try_migration, api_docs: เครื่องมือที่ลองของก่อนใช้จริง (ในเทสต์ใช้ของแทนเบราว์เซอร์ ฐานข้อมูล และกล่องปิด)
import { addModel, addPlan, fakeModel, loadWorker, makeEnv, readSSE } from './helpers.mjs';
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite';
await loadWorker(); await import('../src/worker.js');
const { fitChat, fitCode } = await import('../src/chatkit.js'), { fitTools } = await import('../src/dextools.js'), { judge, stressPage } = await import('../src/stresspage.js'), { rehearse, tryMigration } = await import('../src/trymigrate.js'), { apiDocs } = await import('../src/apidoc.js');
const F = o => new Map(Object.entries(o)), u = s => [{ role: 'user', content: s }];

// ---------- เสนอเมื่อไร ----------
test('the Code page and Chat offer each of them for its own job only', () => {
  const page = { 'index.html': "<script>fetch('/api/x')</script>" }, api = { 'server.js': "const app = require('express')(); app.get('/a', h); app.listen(3000)" }, db = { 'migrations/001.sql': 'create table a (id int);' };
  assert.deepEqual(fitCode(F(page)), ['stress_page']); assert.deepEqual(fitCode(F({ 'index.html': '<p>hi' })), []); assert.deepEqual(fitCode(F({ 'index.html': '<p>hi' }), { asked: 'หน้านี้ค้างตอนเน็ตช้า' }).filter(n => n === 'stress_page'), ['stress_page']);
  assert.ok(fitCode(F(db)).includes('try_migration')); assert.ok(!fitCode(F(api)).includes('api_docs')); assert.ok(fitCode(F(api), { asked: 'ช่วยเขียนคู่มือ API ให้หน่อย' }).includes('api_docs')); assert.ok(fitCode(F(api), { asked: 'รับ webhook จาก LINE' }).includes('webhook_box'));
  const c = s => fitChat({ hist: u(s) }); assert.ok(c('```sql\nALTER TABLE users DROP COLUMN name;\n```\nลบคอลัมน์นี้ได้ไหม').includes('try_migration')); for (const s of ['สวัสดี', 'แก้คำผิดให้หน่อย', 'ช่วยเลือกโต๊ะกินข้าว', 'write a poem about a hook']) assert.ok(!c(s).some(n => /stress_page|webhook_box|try_migration|api_docs/.test(n)), s);
  const all = ['check_security', 'try_sql', 'try_migration', 'try_api', 'api_docs'], d = { role: 'custom', goal: 'ดูแลระบบ' }; assert.ok(fitTools(all, d, { text: 'เปลี่ยนชื่อคอลัมน์ในฐานข้อมูลนี้', files: ['schema.sql'] }).includes('try_migration')); assert.ok(fitTools(all, d, { text: 'เขียนเอกสาร API', files: ['server.js'] }).includes('api_docs')); assert.ok(!fitTools(all, d, { text: 'สรุปข่าววันนี้' }).length);
});

// ---------- stress_page ----------
const view = (text, o = {}) => ({ text, lines: text.split('\n'), spin: [], can: [], typed: [], out: [], n: 20, wide: null, ...o }), GET = { m: 'GET', u: '/api/x', step: 0, json: true };
const base = { errs: [], open: view('Orders\nTea 45.00\nCoffee 120.50'), end: view('Orders\nTea 45.00\nCoffee 120.50'), calls: [GET] }, round = (kind, text, { end, ...o } = {}) => ({ kind, errs: [], says: [], calls: [GET], open: view(text), end: view(text, end), wait: null, ...o });
test('stress_page: what counts as broken, weak and handled', () => {
  assert.deepEqual(judge(round('down', 'Orders\nโหลดไม่สำเร็จ ลองใหม่อีกครั้ง', { end: { can: [['ลองใหม่', false]] } }), base).bad, []);
  assert.match(judge(round('down', 'Orders\nLoading...'), base).bad.join(), /still shows that it is loading/); assert.match(judge(round('offline', 'Orders\nTypeError: Failed to fetch'), base).bad.join(), /message for programmers/);
  assert.match(judge(round('empty', 'Orders'), base).bad.join(), /empty list looks like a broken page/); assert.deepEqual(judge(round('empty', 'Orders\nยังไม่มีคำสั่งซื้อ'), base).bad, []); assert.match(judge(round('missing', 'Orders\nTea undefined'), base).bad.join(), /people read: "Tea undefined"/);
  assert.match(judge(round('long', 'Orders\nx', { end: { wide: { by: 240, who: ['b.name'] } } }), base).bad.join(), /240px wider/); assert.match(judge(round('down', 'x'), { ...base, end: view('Orders\nTea 45.00\nCoffee 120.50\nGreen tea cake 85.00') }).bad.join(), /blank/); assert.match(judge(round('slow', 'Orders\nTea 45.00\nCoffee 120.50', { twice: 2 }), base).bad.join(), /sends it twice/);
});
test('stress_page: says what is missing instead of guessing, and never writes for real', async () => {
  const box = result => ({ asked: [], async script(code) { this.asked.push(code); return Response.json({ success: true, result }); }, async closeSession() {} }), t = await makeEnv({ K: 'k' }), usr = await t.user(), go = (a, B, files = F({ 'index.html': '<p>x' })) => stressPage(a, { env: { ...t.env, BROWSER: B }, who: 'u' + usr.id, uid: usr.id, paid: true, sees: true, files });
  assert.match((await go({}, undefined)).result, /not available/); assert.match((await go({ url: 'https://other.example/' }, box({}))).result, /stress_page|site of/i); assert.match((await go({}, box({ base: { ...base, calls: [] }, res: [] }))).result, /asks no server/);
  assert.match((await go({}, box({ base: { ...base, calls: [{ ...GET, none: true }] }, res: [] }))).result, /Call stress_page again with answers/);
  const B = box({ base, res: [round('down', 'Orders\nLoading...'), round('empty', 'Orders\nยังไม่มีคำสั่งซื้อ')], sheet: 'QUJD' }), r = await go({ cases: ['down', 'empty'], answers: [{ path: '/api/x', json: [{ id: 1 }] }] }, B); assert.ok(r.ok, r.result); assert.deepEqual(r.step, { of: 2, broke: 1 }); assert.match(r.result, /1 of 2 situations break[^]*down[^]*BROKEN[^]*empty[^]*ok/); assert.equal(r.pics.length, 1); assert.match(B.asked[0], /"path":"\/api\/x"/);
});

// ---------- try_migration ----------
const fresh = () => { const d = new DatabaseSync(':memory:'); return { run: (s, p = []) => { const st = d.prepare(s); if (st.columns().length) return { rows: st.all(...p), read: 0, wrote: 0 }; st.run(...p); return { rows: [], read: 0, wrote: 0 }; } }; };
const SCRATCH = { newUniqueId: () => 1, get: () => ({ fetch: async (_, r) => Response.json(rehearse(fresh(), JSON.parse(r.body))) }) }, mig = (a, files) => tryMigration(a, { env: { SCRATCH }, files });
const S = 'CREATE TABLE users (id SERIAL PRIMARY KEY, full_name TEXT NOT NULL, email VARCHAR(255) UNIQUE, age INT);\nCREATE TABLE orders (id SERIAL PRIMARY KEY, user_id INT REFERENCES users(id), total NUMERIC(10,2) NOT NULL, note TEXT);';
test('try_migration: data that is lost for good, a way back that restores nothing, and code that still uses the old name', async () => {
  const r = await mig({ schema: S, up: 'ALTER TABLE users DROP COLUMN full_name; ALTER TABLE users ADD COLUMN display_name TEXT;', down: 'ALTER TABLE users DROP COLUMN display_name; ALTER TABLE users ADD COLUMN full_name TEXT;' }, F({ 'src/a.js': 'const r = await db.query("SELECT full_name, email FROM users");\n' })); assert.ok(r.ok, r.result);
  assert.ok(r.step.lost >= 1, JSON.stringify(r.step)); assert.match(r.result, /full_name/); assert.match(r.result, /src\/a\.js:1/); const g = await mig({ schema: S, up: 'ALTER TABLE users ADD COLUMN phone TEXT;', down: 'ALTER TABLE users DROP COLUMN phone;' }); assert.ok(g.ok); assert.equal(g.step.lost, 0); assert.equal(g.step.fail, 0);
});
test('try_migration: a rule that existing rows break fails here, not on the real database', async () => {
  const r = await mig({ schema: S, up: 'ALTER TABLE users ADD COLUMN phone TEXT NOT NULL;' }); assert.ok(r.step.fail >= 1, r.result); assert.match(r.result, /DEFAULT/i); const w = await mig({ schema: S, up: 'DROP TABLE orders;', down: 'CREATE TABLE orders (id SERIAL PRIMARY KEY);' }); assert.ok(w.step.lost >= 1, w.result);
  const f = await mig({}, F({ 'db/schema.sql': S, 'migrations/002_phone.up.sql': 'ALTER TABLE users ADD COLUMN phone TEXT;', 'migrations/002_phone.down.sql': 'ALTER TABLE users DROP COLUMN phone;' })); assert.ok(f.ok, f.result); assert.match(f.result, /002_phone\.up\.sql after db\/schema\.sql/); assert.equal(f.step.fail, 0); assert.equal((await mig({}, F({ 'a.js': 'x' }))).ok, false);
});

// ---------- api_docs ----------
const SRC = `export default { async fetch(request) { const url = new URL(request.url);\n// All notes\nif (url.pathname === '/api/notes' && request.method === 'GET') return Response.json([{ id: 1, title: 'a' }]);\nif (url.pathname === '/api/notes' && request.method === 'POST') { const body = await request.json(); if (!body.title) return Response.json({ error: 'title is required' }, { status: 400 }); return Response.json({ id: 2, title: body.title }, { status: 201 }); }\nreturn new Response('no', { status: 404 }); } };`;
const LOADER = { get: () => ({ getEntrypoint: () => ({ go: async json => { const { method = 'GET', path, body } = JSON.parse(json), b = typeof body === 'string' ? (() => { try { return JSON.parse(body); } catch { return null; } })() : body, R = (status, d) => JSON.stringify({ status, type: 'application/json', text: JSON.stringify(d), ms: 3, cookies: [], logs: [], errs: [] }); return !/^\/api\/notes(?:\?|$)/.test(path) ? R(404, { error: 'no' }) : method === 'GET' ? R(200, [{ id: 1, title: 'a' }]) : b?.title ? R(201, { id: 2, title: b.title }) : R(400, { error: 'title is required' }); } }) }) };
test('api_docs: the manual holds the real answers of every route', async () => {
  const files = F({ 'package.json': '{"type":"module"}', 'src/index.js': SRC }), r = await apiDocs({ title: 'สมุดโน้ต', about: { 'GET /api/notes': 'โน้ตทั้งหมด' } }, { env: { LOADER }, files, uid: 1 }); assert.ok(r.ok, r.result); assert.deepEqual(r.save.map(x => x.path), ['docs/API.md', 'docs/openapi.json']); assert.deepEqual(r.step, { of: 2, good: 2 });
  assert.match(r.md, /สมุดโน้ต/); assert.match(r.md, /โน้ตทั้งหมด/); assert.match(r.md, /"title": "a"/); assert.match(r.md, /201/); const o = JSON.parse(r.save[1].text); assert.ok(o.openapi.startsWith('3.')); assert.ok(o.paths['/api/notes'].get && o.paths['/api/notes'].post); assert.equal((await apiDocs({}, { env: { LOADER }, files: F({ 'a.js': 'let x = 1' }) })).ok, false);
});
test('a value of the wrong kind becomes what was meant, for every tool', async () => {
  const { fitArgs } = await import('../src/workkit.js'), P = { start: { type: 'string' }, save: { type: 'string' }, look: { type: 'boolean' }, writes: { type: 'boolean' }, seconds: { type: 'number' }, steps: { type: 'array' }, env: { type: 'object' }, path: { type: 'string' } };
  assert.deepEqual(fitArgs({ start: true, save: true, look: 'true', writes: ['a.md'], seconds: '30', steps: '[{"do":"click"}]', env: '{"A":"1"}', path: null, other: 5 }, P), { save: true, look: true, seconds: 30, steps: [{ do: 'click' }], env: { A: '1' }, other: 5 }); assert.deepEqual(fitArgs({ start: 'npm run dev', look: false, seconds: 3, env: 'x', path: '' }, P), { start: 'npm run dev', look: false, seconds: 3, env: 'x', path: '' }); assert.deepEqual(fitArgs(undefined, undefined), {});
});
test('api_docs on a bare node server with a key: routes with an id, the right header in the examples, and what is missing is said', async () => {
  const D = await import('../src/apidocs.js'), src = `import http from 'node:http'; const items = new Map([[1, { id: 1, title: 'a' }]]); const KEY = process.env.API_KEY || 'dev-key';
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), id = Number(/^\\/api\\/notes\\/(\\d+)$/.exec(u.pathname)?.[1]);
  if (u.pathname === '/health') return send(200, { ok: true });
  if (q.headers['x-api-key'] !== KEY) return send(401, { error: 'no key' });
  if (q.method === 'GET' && u.pathname === '/api/notes') return send(200, [...items.values()]);
  if (q.method === 'POST' && u.pathname === '/api/notes') { let j; try { j = JSON.parse(b); } catch { return send(400); } if (!j.title) return send(422, {}); return send(201, { id: 2, title: j.title }); }
  if (id && q.method === 'GET') return send(200, items.get(id));
  if (id && q.method === 'PATCH') { Object.assign(items.get(id), JSON.parse(b)); return send(200, items.get(id)); }
}).listen(process.env.PORT || 3500);`, files = F({ 'server.js': src }), routes = D.routesOf(files), plan = D.planOf(routes, files);
  assert.deepEqual(routes.map(r => `${r.method} ${r.path}`).sort(), ['GET /api/notes', 'GET /api/notes/{id}', 'GET /health', 'PATCH /api/notes/{id}', 'POST /api/notes']); assert.equal(D.homeOf(files), 'http://localhost:3500'); assert.equal(plan.key.name, 'x-api-key'); assert.equal(plan.key.only, true);
  let up = true, starts = 0; const send = async q => { if (!up) return { err: 'no answer: ECONNREFUSED' }; const J = (status, o) => ({ status, type: 'application/json', text: JSON.stringify(o ?? null) }), id = /\/api\/notes\/(\d+)$/.exec(q.path)?.[1]; if (q.path === '/health') return J(200, { ok: true }); if (q.headers['x-api-key'] !== 'dev-key') return J(401, { error: 'no key' }); if (id === '999999') { up = false; return { err: 'no answer: UND_ERR_SOCKET' }; } if (q.method === 'PATCH') return J(200, { id: 2, title: JSON.parse(q.body).title }); if (q.method === 'POST') return JSON.parse(q.body).title ? J(201, { id: 2, title: 'x' }) : J(422, {}); return J(200, id ? { id: +id, title: 'a' } : [{ id: 1, title: 'a' }]); };
  const none = await D.callAll(plan, send), d0 = D.writeDocs(routes, plan, none.out, {}); assert.equal(d0.locked.length, 4); assert.match(D.docsText(routes, plan, d0), /header x-api-key \(server\.js:5\): call api_docs once more with headers \{"x-api-key":"…"\}/); assert.doesNotMatch(d0.md.split('### GET /health')[1], /Needs|x-api-key/);
  up = true; const all = await D.callAll(D.planOf(routes, files), send, { headers: { 'X-API-Key': 'dev-key' }, again: async () => { starts++; up = true; return true; } }), d = D.writeDocs(routes, plan, all.out, { base: D.homeOf(files) }), o = JSON.parse(d.json);
  assert.equal(starts, 1); assert.equal(d.good, 5); assert.match(D.docsText(routes, plan, d), /GET \/api\/notes\/\{id\}[^\n]*the server crashed on this request \(an id that does not exist\)/); assert.match(d.md, /curl "http:\/\/localhost:3500\/api\/notes" \\\n {2}-H "x-api-key: YOUR_KEY"/); assert.doesNotMatch(d.md, /Bearer|dev-key/); assert.match(d.md, /`401` \(without the key or login\)/); assert.doesNotMatch(d.md.split('### GET /health')[1], /x-api-key/);
  assert.deepEqual(o.components.securitySchemes, { apiKey: { type: 'apiKey', in: 'header', name: 'x-api-key' } }); assert.deepEqual(o.paths['/api/notes/{id}'].patch.security, [{ apiKey: [] }]); assert.ok(o.paths['/api/notes/{id}'].patch.requestBody.content['application/json'].schema.properties.title); assert.equal(o.paths['/health'].get.security, undefined);
  assert.deepEqual(D.docFiles({ save: true }, d).map(f => f.path), ['docs/API.md', 'docs/openapi.json'], 'save: true is not a file name'); assert.equal(D.docFiles({ save: 'manual' }, d)[0].path, 'manual.md');
});
test('api_docs in the Code page writes both files into the project; in Chat the manual becomes a file of the user', async () => {
  let n = 0; const fm = await fakeModel((q, res, b) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); const put = d => res.write('data: ' + JSON.stringify(d) + '\n\n'), used = b.messages.some(m => m.role === 'tool'); if (b.tools?.length && !used) put({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c' + ++n, function: { name: 'api_docs', arguments: '{"lang":"en"}' } }] } }] }); else put({ choices: [{ delta: { content: 'done' } }] }); put({ choices: [{ delta: {}, finish_reason: used ? 'stop' : 'tool_calls' }], usage: { prompt_tokens: 5, completion_tokens: 2 } }); res.end('data: [DONE]\n\n'); });
  const t = await makeEnv({ K: 'k', LOADER }), usr = await t.user(), m = addModel(t.DB, { name: 'C', base_url: fm.url }), plan = addPlan(t.DB, { models: [m.id], price: 100 }), db = t.DB.raw; await t.json('/api/version'); db.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id); db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, usr.id);
  const p = db.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(usr.id, 'P', 1, 1); for (const [k, v] of [['package.json', '{"type":"module"}'], ['src/index.js', SRC]]) db.prepare('INSERT INTO project_files (project_id,path,content,updated_at) VALUES (?,?,?,?)').run(p.id, k, v, 1);
  try {
    const say = async body => { const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: usr.cookie, body: { model_id: m.id, ...body } })); await Promise.all(t.ctx.pending); return ev; };
    const a = await say({ project_id: p.id, text: 'เขียนเอกสาร API ให้หน่อย' }), txt = a.map(e => e.t || '').join(''); assert.equal(a.findLast(e => e.step?.k === 'manual')?.step.st, 'ok', txt); assert.match(txt, /path=docs\/API\.md/); assert.match(txt, /~~~json/); assert.match(txt, /path=docs\/openapi\.json/);
    db.exec('DELETE FROM rate'); const c = await say({ text: 'เขียนเอกสาร API ของโค้ดนี้\n```js file=src/index.js\n' + SRC + '\n```\n```json file=package.json\n{"type":"module"}\n```' }), ct = c.map(e => e.t || '').join(''); assert.match(ct, /\[\[uf:\d+\|/); assert.equal(db.prepare("SELECT count(*) n FROM user_files WHERE name='API.md'").get().n, 1);
  } finally { fm.close(); }
});
