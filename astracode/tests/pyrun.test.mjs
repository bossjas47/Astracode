// รัน Python บนคลาวด์: API (สิทธิ์ แพลน ส่งต่อเข้าเครื่อง) + ตัวรันในเครื่อง (import ข้ามไฟล์ · /out · หมดเวลา)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeEnv, addPlan } from './helpers.mjs';

const give = (DB, u, plan) => DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
test('cloud python API: paid plans are forwarded to the per-user machine; free plans and missing machines tell the page to run in the browser', async () => {
  const seen = []; const box = { idFromName: n => n, get: n => ({ fetch: async (url, init) => { seen.push([n, url, JSON.parse(init.body)]); return new Response(JSON.stringify({ out: 'hi\n', code: 0, imgs: [], outs: [] })); } }) };
  const t = await makeEnv({ AGENTBOX: box }), paid = addPlan(t.DB, { price: 100 }), free = addPlan(t.DB, { name: 'F', price: 0 });
  const a = await t.user(), b = await t.user(); give(t.DB, a, paid); give(t.DB, b, free);
  const body = { main: 'main.py', files: [{ path: 'main.py', content: 'print("hi")' }] };
  const r = await t.json('/api/py/run', { method: 'POST', cookie: a.cookie, body }); assert.equal(r.status, 200); assert.equal(r.data.out, 'hi\n');
  assert.equal(seen[0][0], 'py:' + a.id, 'one machine per user'); assert.equal(seen[0][2].main, 'main.py');
  const adm = await t.user({ role: 'admin' }), q = (await t.json('/api/admin/quality', { cookie: adm.cookie })).data;
  t.DB.raw.prepare('CREATE TABLE IF NOT EXISTS eval_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, data TEXT NOT NULL)').run(); t.DB.raw.prepare('INSERT INTO eval_runs (at,data) VALUES (?,?)').run(Date.now(), JSON.stringify({ by: [{ model: 'M', pass: 4, total: 5, rate: 80, rounds: 6, charge: 1.2 }] }));
  const q2 = (await t.json('/api/admin/quality', { cookie: adm.cookie })).data; assert.equal(q2.evals[0].by[0].model, 'M', 'live eval runs reach the admin page');
  assert.equal(q.py[0].n, 1); assert.equal(q.py[0].users, 1); assert.equal(q.py[0].fail, 0, 'runs are counted for the admin quality page');
  assert.equal((await t.json('/api/py/run', { method: 'POST', cookie: b.cookie, body })).status, 402);
  assert.equal((await t.json('/api/py/run', { method: 'POST', body })).status, 401);
  const n = await makeEnv(), c = await n.user(); give(n.DB, c, addPlan(n.DB, { price: 100 }));
  assert.equal((await n.json('/api/py/run', { method: 'POST', cookie: c.cookie, body })).status, 503);
});

test('cloud python: a stored archive goes to the machine byte for byte, only the owner\'s, and never too much at once', async () => {
  const seen = [], box = { idFromName: n => n, get: () => ({ fetch: async (url, init) => { seen.push(JSON.parse(init.body)); return Response.json({ out: 'ok', code: 0, imgs: [], outs: [] }); } }) };
  const store = new Map(), SLIPS = { put: async (k, v) => { store.set(k, typeof v === 'string' ? v : new Uint8Array(v)); }, get: async k => { const v = store.get(k); return v ? { arrayBuffer: async () => v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) } : null; } };
  const t = await makeEnv({ AGENTBOX: box, SLIPS }), paid = addPlan(t.DB, { price: 100 }), a = await t.user(), b = await t.user(); give(t.DB, a, paid); give(t.DB, b, paid);
  const bytes = new Uint8Array(100000).map((_, i) => (i * 7 + (i >> 8)) & 255), fd = new FormData(); fd.set('zip', new File([bytes], 'p.zip')); fd.set('files', '{}');
  const { id } = await (await t.worker.default.fetch(new Request('https://t.test/api/zipref', { method: 'POST', headers: { cookie: a.cookie }, body: fd }), t.env, t.ctx)).json(); assert.match(id, /^[0-9a-f]{16}$/);
  const run = (u, files) => t.json('/api/py/run', { method: 'POST', cookie: u.cookie, body: { main: 'main.py', files: [{ path: 'main.py', content: 'x' }, ...files] } }), ref = { path: '/data/งาน.zip', zip: id };
  assert.equal((await run(a, [ref])).data.out, 'ok'); const got = seen[0].files[1]; assert.equal(got.path, '/data/งาน.zip'); assert.match(got.content, /^data:application\/octet-stream;base64,/); assert.deepEqual(new Uint8Array(Buffer.from(got.content.split(',')[1], 'base64')), bytes);
  const other = await run(b, [ref]); assert.equal(seen[1].files.length, 1, 'another user gets nothing'); assert.match(other.data.out, /Not stored any more: งาน\.zip/);
  assert.equal((await run(a, [{ path: '/data/x.zip', zip: '../' + a.id }])).status, 200); assert.equal(seen[2].files.length, 1, 'only well-formed ids are looked up');
  store.set(`zip/${a.id}/${id}.zip`, new Uint8Array(6e6)); assert.equal((await run(a, [ref, { ...ref, path: '/data/b.zip' }])).status, 413, 'too big for the machine: the page runs it in the browser'); assert.equal(seen.length, 3);
});

const hasPy = (() => { try { execFileSync('python3', ['--version']); return true; } catch { return false; } })();
test('cloud python runner: imports project files, reads attachments, returns /out files, stops runaway code', { skip: !hasPy && 'no python3' }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kyber-py-'));
  Object.assign(process.env, { PY_ROOT: join(dir, 'run'), PY_DATA: join(dir, 'data'), PY_OUT: join(dir, 'out') });
  const { pyExec } = createRequire(import.meta.url)('../container/pyexec.js');
  const r = await pyExec({ files: [{ path: 'main.py', content: `import util, os\nprint(util.f(2))\nprint(open(os.environ['PY_DATA'] + '/a.csv').read().strip())\nopen(os.environ['PY_OUT'] + '/r.txt', 'w').write('ok')` }, { path: 'util.py', content: 'def f(x): return x * 21' }, { path: '/data/a.csv', content: 'x,y' }] });
  assert.equal(r.code, 0, r.out); assert.match(r.out, /42\nx,y/); assert.deepEqual(r.outs.map(o => [o.name, Buffer.from(o.b64, 'base64').toString()]), [['r.txt', 'ok']]);
  const zip = Buffer.from('UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA==', 'base64'), z = await pyExec({ files: [{ path: 'main.py', content: `import zipfile, os\nz = zipfile.ZipFile(os.environ['PY_DATA'] + '/งาน.zip')\nprint(len(z.namelist()))\nwith zipfile.ZipFile(os.environ['PY_OUT'] + '/new.zip', 'w') as n: n.writestr('a.txt', 'hi')` }, { path: '/data/งาน.zip', content: 'data:application/octet-stream;base64,' + zip.toString('base64') }] });
  assert.equal(z.code, 0, z.out); assert.match(z.out, /^0/); assert.equal(z.outs[0].name, 'new.zip'); assert.equal(Buffer.from(z.outs[0].b64, 'base64').subarray(0, 2).toString(), 'PK', 'an attached archive is a real file and the new one comes back');
  const slow = await pyExec({ files: [{ path: 'main.py', content: 'import time\nwhile True: time.sleep(1)' }], timeoutMs: 5000 });
  assert.match(slow.out, /หยุด: รันนานเกิน/); assert.ok(slow.ms < 15000);
  await assert.rejects(pyExec({ files: [{ path: '../evil.py', content: 'x' }] }), /พาธ/);
});
