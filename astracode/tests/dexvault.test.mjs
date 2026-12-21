import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, sha } from './helpers.mjs';
import { looksSecret } from '../src/dexvault.js';
import { seal } from '../src/projects.js';
import { invoke } from '../src/dexopenapi.js';
import { scrubText } from '../src/dexlive.js';

const synthetic = () => 'sk-' + crypto.randomUUID();
const mixed = 'aB3r6z7L9Ux8KtaQ5knSmP2EZjW4_Vv0';
test('key patterns and entropy return only precise UTF-16 offsets', () => {
  const positive = [...['sk-', 'sk_live_', 'sk_test_', 'pk_live_', 'rk_live_', 'ghp_', 'gho_', 'github_pat_', 'xoxa-', 'xoxb-', 'xoxp-', 'xoxr-', 'xoxs-', 'AIza', 'ya29.', 'glpat-', 'shpat_', 'EAAG'].map(p => p + 'A'.repeat(20)),
    'AKIA' + 'A'.repeat(16), 'ASIA' + '1'.repeat(16), 'A'.repeat(98) + '+/', 'A'.repeat(99) + '=', 'eyJabc.eyJdef.xyz', 'Bearer abc123', 'api_key = example', 'API-KEY: demo', 'apiKey:test', mixed];
  for (const [i, token] of positive.entries()) {
    const before = '🔒 ขอใช้ ', spans = looksSecret(before + token + ' please');
    assert.equal(spans.length, 1, 'positive ' + i);
    assert.deepEqual(Object.keys(spans[0]).sort(), ['end','kind','start']);
    assert.equal(spans[0].start, before.length); assert.equal(spans[0].end, before.length + token.length);
  }
  assert.equal(looksSecret('Bearer ' + synthetic() + ' and ' + mixed).length, 2);
  assert.equal(looksSecret('https://example.test/path?api_key=' + synthetic()).length, 1);
});
test('normal messages, IDs, constants, links and embedded images pass', () => {
  const negative = ['', 'ช่วยเขียนเว็บขายกาแฟหน่อย', 'API key', 'Add a key', 'Please use the secure key box', 'https://example.test/' + mixed, 'https://example.test/sk-' + mixed, 'data:image/png;base64,' + mixed.repeat(5) + '==', crypto.randomUUID(), 'dex_' + crypto.randomUUID(), 'chatcmpl-0123456789abcdef01234567', '0123456789abcdef'.repeat(2) + '12345678', 'const SIZE = 32;', 'let x = "demo";', 'const task = "task-management";', 'A'.repeat(90), 'aB1'.repeat(20), mixed.slice(1), '1234567890'.repeat(5), 'abcdefghijklmnopqrstuvwxyzaaaaaa'];
  for (const [i, token] of negative.entries()) assert.equal(looksSecret(token).length, 0, 'negative ' + i);
});
test('replay scrubs old high entropy and provider tokens before clipping', () => {
  for (const x of [mixed, 'shpat_' + 'a'.repeat(20), 'A'.repeat(99) + '=']) assert.ok(!scrubText('use ' + x, 22).includes(x.slice(0, 12)));
});

async function setup(url) {
  const t = await makeEnv({ SECRET_KEY: crypto.randomUUID(), K: crypto.randomUUID() }), db = t.DB.raw;
  const model = addModel(t.DB, { name: 'M', base_url: url || 'http://127.0.0.1:9' });
  const plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [model.id], limit_4h: 500, limit_week: 5000 });
  const owner = await t.user(), other = await t.user();
  for (const u of [owner, other]) db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  db.exec("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')");
  const call = (path, method = 'GET', body, u = owner) => t.json('/api/dex' + path, { method, cookie: u.cookie, body });
  await call('');
  const id = db.prepare("INSERT INTO dexes(user_id,name,goal,kind,watch,alone,budget,model,created_at) VALUES (?,'Writer','Write','apps','','[]',20,?,1) RETURNING id").get(owner.id, String(model.id)).id;
  return { t, db, call, owner, other, id };
}
test('run and public run reject before chat, queue, or model side effects', async tt => {
  const model = tt.mock.method(globalThis, 'fetch', async () => new Response('{}'));
  const { t, db, call, owner, id } = await setup('https://model.example.test'), value = synthetic(), key = 'sk-astra-' + crypto.randomUUID();
  db.prepare("INSERT INTO api_keys(user_id,name,key_hash,prefix,created_at) VALUES (?,'test',?,?,?)").run(owner.id, await sha(key), key.slice(0,14), Date.now());
  const body = { text: 'use ' + value };
  for (const r of [await call('/' + id + '/run', 'POST', body), await t.json('/v1/dex/' + id + '/run', { method: 'POST', body, headers: { authorization: 'Bearer ' + key } })]) {
    assert.equal(r.status, 422); assert.equal(r.data.secret, true);
    assert.equal(r.data.spans[0].start, 4); assert.equal(r.data.spans[0].end, body.text.length);
    assert.ok(!JSON.stringify(r.data).includes(value));
  }
  assert.equal((await call('/' + id + '/run', 'POST', { text: 'do it', title: value })).status, 422);
  assert.equal((await call('/schedules', 'POST', { dex_id: id, prompt: value, title: 'test', days: 'daily', hour: 9 })).status, 422);
  await Promise.all(t.ctx.pending);
  for (const table of ['dex_msgs','dex_items','dex_schedules']) assert.equal(db.prepare('SELECT COUNT(*) n FROM ' + table).get().n, 0);
  const card = db.prepare("INSERT INTO dex_items(dex_id,user_id,title,created_at) VALUES (?,?,'Review',1) RETURNING id").get(id, owner.id);
  assert.equal((await call('/item/' + card.id, 'POST', { action: 'instruct', text: value })).status, 422);
  assert.equal((await call('/studio/test', 'POST', { id, config: {}, sample: value })).status, 422);
  assert.equal((await call('/' + id + '/memory', 'POST', body)).status, 422);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM dex_msgs').get().n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM dex_items').get().n, 1);
  assert.equal(model.mock.callCount(), 0);
});
test('vault CRUD is scoped to its owner, sealed and capped', async () => {
  const { db, call, other } = await setup(), value = synthetic(), name = 'Example';
  const r = await call('/vault', 'POST', { name, value });
  assert.equal(r.status, 201); assert.ok(!JSON.stringify(r.data).includes(value));
  const path = '/vault/' + r.data.id;
  const row = db.prepare('SELECT * FROM dex_vault').get();
  assert.ok(row.credential_enc && !JSON.stringify(row).includes(value)); assert.equal(row.credential_hint, value.slice(-4));
  const list = (await call('/vault')).data;
  assert.equal(list.keys.length, 1); assert.ok(!JSON.stringify(list).includes(value) && !('credential_enc' in list.keys[0]));
  assert.equal((await call('/vault', 'GET', null, other)).data.keys.length, 0);
  for (const method of ['PUT','DELETE']) assert.equal((await call(path, method, { value }, other)).status, 404);
  assert.equal((await call(path, 'PUT', { value: 'x'.repeat(11) })).data.credential_hint, null);
  assert.equal((await call(path, 'PUT', { value: 'y'.repeat(12) })).data.credential_hint, 'yyyy');
  for (const bad of ['', 'a\rb', 'a\nb', 'x'.repeat(4001)]) assert.equal((await call(path, 'PUT', { value: bad })).status, 400);
  assert.equal((await call(path, 'DELETE')).status, 200);
  for (let i = 0; i <= 20; i++) assert.equal((await call('/vault', 'POST', { name: name + i, value })).status, i === 20 ? 403 : 201);
});
test('attach checks both owners and moves ciphertext unchanged, spec reads only show a hint', async () => {
  const { t, db, call, owner, other } = await setup(), value = synthetic();
  await call('/apis');
  for (const u of [owner, other]) db.prepare(`INSERT INTO dex_specs(user_id,name,origin,hash,manifest_json,auth_type,at) VALUES (?,'Demo','https://example.com','hash','{"operations":[]}','none',1)`).run(u.id);
  const r = await call('/vault', 'POST', { name: 'Example', kind: 'header', header: 'X-Api-Key', value });
  assert.equal(r.status, 201);
  const path = '/vault/' + r.data.id + '/attach', enc = db.prepare('SELECT credential_enc FROM dex_vault').get().credential_enc;
  assert.equal((await call(path, 'POST', { spec_id: 2 })).status, 404);
  assert.equal((await call(path, 'POST', { spec_id: 2 }, other)).status, 404);
  assert.equal((await call(path, 'POST', { spec_id: 1 })).status, 200);
  assert.equal((await call('/vault')).data.keys.length, 0);
  const spec = db.prepare('SELECT * FROM dex_specs WHERE id=1').get();
  assert.ok(spec.credential_enc === enc); assert.equal(spec.credential_hint, value.slice(-4)); assert.equal(spec.header, 'X-Api-Key');
  for (const url of ['/apis','/apis/1']) {
    const d = (await call(url)).data;
    assert.ok(!JSON.stringify(d).includes(value) && !JSON.stringify(d).includes(enc));
    assert.equal((d.api || d.apis[0]).credential_hint, value.slice(-4));
  }
  const op = { method: 'GET', path: '/echo', params: [], schema: { type: 'object', properties: {} } };
  let attached = false;
  const result = await invoke(t.env, spec, op, {}, {
    resolve: async (_, type) => type === 'A' ? [{ type, data: '93.184.216.34' }] : [],
    fetch: async (_, init) => { attached = init.headers['x-api-key'] === value; return new Response(value); }
  });
  assert.ok(attached && result.ok && !result.text.includes(value));
  assert.ok((await call('/apis/1')).data.api.last_used_at > 0);
  const auth = { type: 'bearer', value: synthetic() };
  assert.equal((await call('/apis/1/credential', 'PUT', { auth })).data.api.credential_hint, auth.value.slice(-4));
  assert.equal((await call('/apis/1/credential', 'PUT', { auth: { type: 'none' } })).data.api.credential_hint, null);
});
test('existing imported credentials migrate without decryption or fabricated hints', async () => {
  const t = await makeEnv(), db = t.DB.raw, enc = await seal({ SECRET_KEY: crypto.randomUUID() }, synthetic());
  db.exec('CREATE TABLE dex_specs (id INTEGER PRIMARY KEY, user_id INTEGER, credential_enc TEXT)');
  db.prepare('INSERT INTO dex_specs VALUES (1,1,?)').run(enc);
  await t.call('/api/me');
  const columns = db.prepare('PRAGMA table_info(dex_specs)').all().map(c => c.name);
  assert.ok(columns.includes('credential_hint') && columns.includes('last_used_at'));
  const row = db.prepare('SELECT * FROM dex_specs').get();
  assert.ok(row.credential_enc === enc && row.credential_hint === null);
});
