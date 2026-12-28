// OpenDex บนคอมของลูกค้า: แอปรับหลายงานพร้อมกัน แอปรุ่นเก่ายังทำทีละงานได้ ภาพหน้าจอเล็กเห็นเฉพาะเจ้าของ และผลที่ไม่ได้เอาเข้าโฟลเดอร์ต้องบอก
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, sha } from './helpers.mjs';

async function setup() {
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Astra', base_url: 'http://127.0.0.1:9' }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 }), raw = t.DB.raw, r2 = new Map();
  t.env.SLIPS = { put: async (k, v) => { r2.set(k, v); }, get: async k => r2.has(k) ? { body: r2.get(k) } : null, delete: async k => { for (const x of [k].flat()) r2.delete(x); }, list: async ({ prefix }) => ({ objects: [...r2.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }) };
  raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const user = async n => { const u = await t.user(); raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, balance=50 WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id); await t.json('/api/dex', { cookie: u.cookie }); await t.json('/api/dex/board', { cookie: u.cookie });
    raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,1)').run(u.id, 'Desktop Agent (PC)', await sha('sk-desk' + n), 'sk-desk'); u.call = (p, b) => t.json('/v1/dex/' + p, { method: 'POST', headers: { authorization: 'Bearer sk-desk' + n }, body: b }).then(r => r.data); return u; };
  const u = await user(1), dex = name => raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,created_at) VALUES (?,?,'g','apps','','[]',20,?,1) RETURNING id").get(u.id, name, String(m.id)).id, ids = [dex('Coder'), dex('Tester')];
  const run = (task, o = {}) => raw.prepare("INSERT INTO dex_runs (user_id,dex_id,thread,place,task,status,created_at) VALUES (?,?,?,'desktop',?,?,?) RETURNING id").get(u.id, o.dex || ids[0], o.dex || ids[0], task, o.status || 'queued', Date.now()).id, row = id => raw.prepare('SELECT * FROM dex_runs WHERE id=?').get(id), said = () => raw.prepare("SELECT body FROM dex_msgs WHERE user_id=? AND kind='report' ORDER BY id DESC LIMIT 1").get(u.id)?.body;
  return { t, u, user, raw, r2, run, row, said, ids };
}
const PIC = 'data:image/jpeg;base64,' + Buffer.from('tiny picture').toString('base64');

test('the app takes as many approved jobs as it has room for, reports each one, and hears which to stop', async () => {
  const { u, raw, run, row, ids } = await setup(), a = run('one'), b = run('two', { dex: ids[1] }), c = run('three'), d = run('four'); run('not approved', { status: 'ask' });
  let r = await u.call('next', { jobs: [], free: 3, slots: 3, desk: 'pc1', folder: 'shop', version: '0.24.0' });
  assert.deepEqual(r.runs.map(x => [x.id, x.task, x.dex]), [[a, 'one', 'Coder'], [b, 'two', 'Tester'], [c, 'three', 'Coder']]); assert.deepEqual(r.stop, []); assert.ok(r.runs[0].model); assert.equal(raw.prepare('SELECT slots FROM dex_desk WHERE user_id=?').get(u.id).slots, 3);
  r = await u.call('next', { jobs: [{ id: a, note: 'Step 1' }, { id: b, note: 'Step 9' }, { id: c }], free: 5, slots: 3, desk: 'pc1' }); assert.deepEqual([r.runs, row(a).progress, row(b).progress, row(d).status], [[], 'Step 1', 'Step 9', 'queued'], 'full: the fourth waits');
  raw.prepare("UPDATE dex_runs SET status='stopped' WHERE id=?").run(b); r = await u.call('next', { jobs: [{ id: a }, { id: b }, { id: c }], free: 0, slots: 3, desk: 'pc1' }); assert.deepEqual(r.stop, [b]);
  r = await u.call('next', { jobs: [{ id: a }, { id: c }], free: 1, slots: 3, desk: 'pc1' }); assert.deepEqual(r.runs.map(x => x.id), [d]);
});

test('an older app still gets one job at a time with the old questions', async () => {
  const { u, run, row } = await setup(), a = run('one'), b = run('two'); let r = await u.call('next', { ready: 1, folder: 'shop' }); assert.equal(r.run.id, a); r = await u.call('next', { running: a, note: 'Step 2' }); assert.deepEqual([r.stop, row(a).progress, row(b).status], [false, 'Step 2', 'queued']);
  await u.call('done', { id: a, ok: true, final: 'Summary: fine', changed: ['x.js'] }); assert.equal(row(a).status, 'done'); assert.equal((await u.call('next', { ready: 1 })).run.id, b); assert.equal((await u.call('next', { ready: 1 })).run, null);
});

test('jobs left by an app that was closed fail at once, but not those of another computer', async () => {
  const { u, run, row } = await setup(), a = run('one'), b = run('two'); await u.call('next', { jobs: [], free: 1, slots: 1, desk: 'pc1' }); await u.call('next', { jobs: [], free: 1, slots: 1, desk: 'pc2' });
  await u.call('next', { jobs: [], free: 0, slots: 1, desk: 'pc1', boot: 1 }); assert.equal(row(a).status, 'failed'); assert.match(row(a).final, /was closed before/); assert.equal(row(b).status, 'running');
});

test('the small picture: asked for only while the board is open, seen only by its owner, gone when the job ends', async () => {
  const { t, u, user, r2, run, row } = await setup(), a = run('one'), other = await user(2), look = async () => (await u.call('next', { jobs: [{ id: a }], free: 0, slots: 1, desk: 'pc1' })).look; await u.call('next', { jobs: [], free: 1, slots: 1, desk: 'pc1' });
  assert.equal(await look(), false); let b = (await t.json('/api/dex/board', { cookie: u.cookie })).data; assert.equal(b.runs[0].shot_at, null); assert.equal(await look(), true);
  assert.deepEqual(await u.call('shot', { id: a, img: PIC }), { ok: true }); b = (await t.json('/api/dex/board', { cookie: u.cookie })).data; assert.ok(b.runs[0].shot_at > 0);
  const get = who => t.call(`/api/dex/run/${a}/shot`, { cookie: who.cookie }), mine = await get(u); assert.equal(mine.status, 200); assert.equal(mine.headers.get('content-type'), 'image/jpeg'); assert.equal(await mine.text(), 'tiny picture'); assert.equal((await get(other)).status, 404);
  assert.equal((await other.call('shot', { id: a, img: PIC })).ok, false); for (const bad of ['data:text/html;base64,PGI+', 'data:image/jpeg;base64,<script>', 'data:image/jpeg;base64,' + 'A'.repeat(2e5 + 4)]) assert.ok((await u.call('shot', { id: a, img: bad })).error, bad.slice(0, 40));
  await u.call('done', { id: a, ok: true, final: 'ok' }); assert.equal(r2.size, 0); assert.equal((await get(u)).status, 404); assert.equal((await u.call('shot', { id: a, img: PIC })).ok, false); assert.equal(r2.size, 0); assert.equal(row(a).status, 'done');
});

test('files that were not put into the folder are always told, also after Stop on the site', async () => {
  const { t, u, run, said } = await setup(), go = async o => { const id = run('job ' + Math.random()); await u.call('next', { jobs: [], free: 1, slots: 2, desk: 'pc1' }); if (o.first) await t.json('/api/dex/run/' + id, { method: 'POST', cookie: u.cookie, body: {} }); await u.call('done', { id, final: 'Summary: Added a search box.', ...o }); return said(); };
  assert.equal(await go({ ok: true, changed: ['a.js', 'b.js'] }), 'Finished on My computer · 2 files changed. Added a search box.');
  assert.match(await go({ ok: true, changed: ['a.js'], kept: ['src/b.js'], where: '.kyber/dex-5' }), /src\/b\.js was also changed by someone else meanwhile, so your version stays and this job's version is in \.kyber\/dex-5\./);
  assert.match(await go({ ok: true, changed: ['a.js', 'b.js'], joined: ['a.js', 'b.js'] }), /Added a search box\. a\.js, b\.js were also changed by another job meanwhile, and both changes are in now\.$/);
  assert.match(await go({ ok: false, unfinished: true, kept: ['a.js'], where: '.kyber/dex-6', final: 'HTTP 402' }), /^Failed on My computer\. HTTP 402 Your folder was not changed\. The unfinished files are in \.kyber\/dex-6\./);
  assert.match(await go({ first: true, ok: false, stopped: true, unfinished: true, kept: ['a.js'], where: '.kyber/dex-7' }), /The unfinished files are in \.kyber\/dex-7\./); assert.match(await go({ ok: true, changed: ['package.json'], install: 'npm install' }), /New packages: run npm install in the folder\./);
});
