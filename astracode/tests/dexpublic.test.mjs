// OpenDex Public API (/v1/dex*): ใช้ API key แทน cookie · สิทธิ์เท่าเจ้าของ key · ไฟล์/เครื่องคอม/Desktop Agent ไม่เปิดผ่าน key
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';
import { mapPath } from '../src/dexpublic.js';
import { DEX_OPENAPI } from '../src/dexspec.js';

test('mapPath maps REST names and blocks files, computer and desktop routes', () => {
  assert.equal(mapPath('/v1/dex'), '/api/dex');
  assert.equal(mapPath('/v1/dex/5/studio'), '/api/dex/5/studio');
  assert.equal(mapPath('/v1/dex/5/thread'), '/api/dex/thread/5');
  assert.equal(mapPath('/v1/dex/items/9'), '/api/dex/item/9');
  assert.equal(mapPath('/v1/dex/jobs/3'), '/api/dex/job/3');
  for (const p of ['/v1/dex/files', '/v1/dex/computer', '/v1/dex/next', '/v1/dex/done', '/v1/dex/desk/x', '/v1/dex/thread/1', '/v1/dex/item/1', '/v1/dexes', '/v1/dex/a b']) assert.equal(mapPath(p), null, p);
});

test('the OpenAPI document is valid 3.1 and every operation has a unique id', () => {
  assert.equal(DEX_OPENAPI.openapi, '3.1.0');
  const ids = Object.values(DEX_OPENAPI.paths).flatMap(o => Object.values(o).map(x => x.operationId));
  assert.equal(new Set(ids).size, ids.length);
  for (const p of Object.keys(DEX_OPENAPI.paths)) { const m = mapPath('/v1' + p.replace(/\{[^}]+\}/g, '1')); assert.ok(m, p); }
  const refs = JSON.stringify(DEX_OPENAPI).match(/#\/components\/[a-z]+\/\w+/gi);
  for (const r of refs) { const [, , kind, name] = r.split('/'); assert.ok(DEX_OPENAPI.components[kind][name], r); }
});

test('an API key lists, reads Studio and runs a Dex as its owner; strangers and blocked paths are refused', async tt => {
  const fm = await fakeModel((q, res) => fm.sse(res, 'Done.\n```dex\n{"cards":[]}\n```')); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url });
  const plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user(), other = await t.user();
  for (const x of [u, other]) t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, x.id);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  await t.json('/api/dex', { cookie: u.cookie });
  const id = t.DB.raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,created_at) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id").get(u.id, 'Writer', 'Write', 'apps', '', '[]', 20, String(m.id), 1).id;
  const mk = async uid => { const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12); t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(uid, 'k', await sha(key), key.slice(0, 14), Date.now()); return key; };
  const key = await mk(u.id), key2 = await mk(other.id);
  const v1 = async (path, body, k = key, method) => { const r = await t.call(path, { method: method || (body ? 'POST' : 'GET'), body, headers: k ? { authorization: 'Bearer ' + k } : {} }); const d = await r.json(); return { status: r.status, d }; };

  const spec = await v1('/v1/dex/openapi.json', null, null);
  assert.equal(spec.status, 200); assert.equal(spec.d.openapi, '3.1.0');
  assert.equal((await v1('/v1/dex', null, null)).status, 401);
  assert.equal((await v1('/v1/dex', null, 'sk-astra-nope')).status, 401);

  const list = await v1('/v1/dex');
  assert.equal(list.status, 200, JSON.stringify(list.d)); assert.ok(list.d.dexes.some(d => d.id === id));
  const st = await v1(`/v1/dex/${id}/studio`);
  assert.equal(st.status, 200, JSON.stringify(st.d)); assert.ok(st.d.config || st.d.rev != null);

  const run = await v1(`/v1/dex/${id}/run`, { text: 'Write one line' });
  assert.ok(run.status < 300, JSON.stringify(run.d));
  await Promise.all(t.ctx.pending);
  const th = await v1(`/v1/dex/${id}/thread`);
  assert.equal(th.status, 200);

  const s2 = await v1(`/v1/dex/${id}/studio`, null, key2);
  assert.ok([403, 404].includes(s2.status), 'another owner cannot read it'); assert.equal(typeof s2.d.error.message, 'string');
  const blocked = await v1('/v1/dex/files');
  assert.equal(blocked.status, 404); assert.match(blocked.d.error.message, /openapi\.json/);
  assert.ok(!(await v1('/v1/dex', null, key2)).d.dexes.some(d => d.id === id));
});
