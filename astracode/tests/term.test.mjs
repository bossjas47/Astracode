// เทอร์มินัลจริงบน Kyber Cloud (หน้า Code): สิทธิ์ใช้ · เครื่องต่อผู้ใช้ · ตัวรัน bash ในเครื่อง (ไฟล์ซิงก์สองทาง · cd ติด · ออกนอกโปรเจกต์ไม่ได้)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeEnv, addPlan } from './helpers.mjs';

const req = createRequire(import.meta.url);
const root = mkdtempSync(join(tmpdir(), 'kterm-')); process.env.TERM_ROOT = root; process.once('exit', () => rmSync(root, { recursive: true, force: true }));
const { shExec } = req('../container/shexec.js'), { scanFolder } = req('../../desktop/localfs.js');
const sh = b => shExec(b, { scanFolder });

test('cloud terminal runner: full sync, files made by the command come back, cd sticks, deletes go both ways', async () => {
  assert.deepEqual(await sh({ pid: 5, cmd: 'ls' }), { need_sync: true }, 'a fresh machine asks for the whole project');
  const a = await sh({ pid: 5, full: true, cmd: 'mkdir -p gen && echo hi > gen/a.txt && cat main.js && cd gen', files: [{ path: 'main.js', content: 'console.log(1)' }, { path: 'old.txt', content: 'x' }] });
  assert.equal(a.code, 0); assert.match(a.out, /console\.log\(1\)/);
  assert.deepEqual(a.changed.map(f => [f.path, f.content]), [['gen/a.txt', 'hi\n']]); assert.equal(a.cwd, 'gen');
  const b = await sh({ pid: 5, cmd: 'pwd && rm ../main.js', cwd: a.cwd, files: [], del: ['old.txt'] });
  assert.match(b.out, /\/p5\/gen/); assert.deepEqual(b.deleted, ['main.js'], 'file removed by the command is reported'); assert.ok(!existsSync(join(root, 'p5', 'old.txt')), 'file deleted in the project is removed on the machine');
  const c = await sh({ pid: 5, cmd: 'cd / && false', cwd: 'gen' });
  assert.equal(c.code, 1); assert.equal(c.cwd, 'gen', 'cd outside the project is not kept');
  await assert.rejects(sh({ pid: 5, cmd: 'ls', files: [{ path: '../escape.txt', content: 'x' }] }), /พาธ/);
  await assert.rejects(sh({ pid: '1;rm', cmd: 'ls' }), /project/);
});

test('cloud terminal API: Kyber Cloud plans only, one machine per user, only own projects', async () => {
  const seen = [];
  const box = { idFromName: n => n, get: n => ({ fetch: async (url, init) => { seen.push([n, url, JSON.parse(init.body)]); return Response.json({ code: 0, out: 'ok\n', cwd: '', changed: [], deleted: [] }); } }) };
  const t = await makeEnv({ AGENTBOX: box });
  const cloudPlan = addPlan(t.DB, { name: 'Pro', price: 300 }), basic = addPlan(t.DB, { name: 'Plus', price: 100 });
  t.DB.raw.prepare('UPDATE plans SET cowork=1 WHERE id=?').run(cloudPlan.id);
  const a = await t.user(), b = await t.user();
  for (const [u, p] of [[a, cloudPlan], [b, basic]]) t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const pa = t.DB.raw.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(a.id, 'P', 1, 1).id;
  const pb = t.DB.raw.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(b.id, 'Q', 1, 1).id;
  const r = await t.json('/api/cloud-term', { method: 'POST', cookie: a.cookie, body: { project_id: pa, cmd: 'ls', full: true, files: [{ path: 'a.js', content: '1' }] } });
  assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.out, 'ok\n');
  assert.equal(seen[0][0], 'term:' + a.id); assert.equal(seen[0][1], 'https://box/sh'); assert.equal(seen[0][2].pid, pa); assert.equal(seen[0][2].full, true);
  assert.equal((await t.json('/api/cloud-term', { method: 'POST', cookie: b.cookie, body: { project_id: pb, cmd: 'ls' } })).status, 402, 'plan without Kyber Cloud');
  assert.equal((await t.json('/api/cloud-term', { method: 'POST', cookie: a.cookie, body: { project_id: pb, cmd: 'ls' } })).status, 404, 'someone else\'s project');
  const t2 = await makeEnv(), c = await t2.user({ role: 'admin' });
  assert.equal((await t2.json('/api/cloud-term', { method: 'POST', cookie: c.cookie, body: { project_id: 1, cmd: 'ls' } })).status, 503, 'no cloud machines configured');
});
