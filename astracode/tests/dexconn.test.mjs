import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan } from './helpers.mjs';
import { connTools } from '../src/connectors.js';

const list = '/connectors?studio=1', custom = '/connectors/custom?studio=1';
const config = id => ({ name: 'Inbox', goal: 'Check messages', kind: 'apps', connectors: [{ id, tools: ['list_messages'] }] });
async function setup() {
  const app = await makeEnv({ K: 'k', SECRET_KEY: crypto.randomUUID() }), db = app.DB.raw;
  const model = addModel(app.DB, { name: 'Studio', api_model: 'gpt-4o', base_url: 'https://model.example' });
  const plan = addPlan(app.DB, { models: [model.id], limit_4h: 500, limit_week: 5000 });
  db.prepare("INSERT OR REPLACE INTO settings VALUES ('opendex','all')").run();
  const user = await app.user(), other = await app.user();
  db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, user.id);
  const api = (path, method = 'GET', body) => app.json('/api' + path, { cookie: user.cookie, method, body });
  const add = (name, uid = user.id) => db.prepare('INSERT INTO mcp_servers(user_id,name,url,tools_json,created_at) VALUES (?,?,?,?,1) RETURNING id')
    .get(uid,name,'https://' + name + '.example.com/mcp',JSON.stringify([{ name: 'list_messages', ro: true, inputSchema: {} },{ name: 'send', ro: false, inputSchema: {} }])).id;
  return { api, add, user, other, db, model, env: app.env };
}

test('Studio selection limits both the model tools and the server list even for automatic connections', async t => {
  const { api, add, env, user, model } = await setup(), a = add('a'), b = add('b');
  const saved = await api('/dex/studio','POST',{ config: { ...config(a), model: String(model.id) } });
  assert.equal(saved.status,201);
  const path = '/dex/' + saved.data.id, selected = (await api(path + '/studio')).data.config.connectors;
  let names;
  t.mock.method(globalThis,'fetch',async (_,opts) => {
    names = JSON.parse(opts.body).tools.map(t => t.function.name).filter(n => n.startsWith('mcp_'));
    return new Response('data: {"choices":[{"delta":{"content":"Done"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',{ headers: { 'content-type': 'text/event-stream' } });
  });
  assert.equal((await api(path + '/run','POST',{ text: 'Check' })).status,200);
  assert.deepEqual(names,['mcp_' + a + '_list_messages']);
  const tools = await connTools(env,user.id,{ ids: [a,b], selected, strict: true });
  assert.deepEqual(tools.servers.map(s => s.id),[a]);
  assert.equal((await connTools(env,user.id,{ selected: [] })).map.size,0);
});

test('Studio reports write risk independently of saved permission and round-trips switches and all three permissions', async () => {
  const { api, add } = await setup(), id = add('a');
  const row = async () => (await api(list)).data.mine[0];
  assert.deepEqual((await row()).tools.map(t => [t.ro,t.perm]),[[true,'allow'],[false,'ask']]);
  for (const perm of ['allow','deny','ask']) {
    const enabled = perm !== 'deny';
    assert.equal((await api('/connectors/mine/' + id,'PATCH',{ enabled, perms: { send: perm } })).status,200);
    const s = await row();
    assert.equal(s.enabled,enabled);
    assert.equal(s.tools[1].perm,perm);
    assert.equal(s.tools[1].ro,false);
  }
});

test('Studio lists only owned connections and rejects foreign and shared ids on save and PATCH', async () => {
  const { api, add, other } = await setup(), a = add('a'), b = add('b',other.id), shared = add('shared',0);
  assert.deepEqual((await api(list)).data.mine.map(s => s.id),[a]);
  for (const id of [b,shared]) {
    assert.equal((await api('/dex/studio','POST',{ config: config(id) })).status,404);
    assert.equal((await api('/connectors/mine/' + id,'PATCH',{ enabled: false })).status,404);
  }
});

test('Studio guards DNS, preserves MCP sessions, seals tokens and rejects reflected credentials', async t => {
  const { api, db } = await setup(), url = 'https://tools.example.com/mcp';
  let privateHost = true, reflect = false, calls = 0, session = false;
  t.mock.method(globalThis,'fetch',async (target,opts) => {
    if (target.startsWith('https://cloudflare-dns.com/')) return Response.json({ Answer: [{ type: 1, data: privateHost ? '10.0.0.1' : '93.184.216.34' }] });
    calls++;
    const method = JSON.parse(opts.body).method;
    if (method === 'tools/list') session = opts.headers['mcp-session-id'] === 'session';
    return Response.json({ result: { tools: [{ name: reflect ? opts.headers.authorization : 'read' }] } },{ headers: { 'mcp-session-id': 'session' } });
  });
  assert.equal((await api(custom,'POST',{ url })).status,400);
  assert.equal(calls,0);
  privateHost = false;
  for (const size of [12,11]) {
    const token = crypto.randomUUID().slice(0,size);
    assert.equal((await api(custom,'POST',{ url, token })).status,200);
    assert.ok(session);
    const row = db.prepare('SELECT * FROM mcp_servers').get(), data = (await api(list)).data.mine[0];
    assert.ok(row.token_enc && !JSON.stringify([row,data]).includes(token));
    assert.ok(data.credential_hint === (size >= 12 ? token.slice(-4) : null));
    assert.equal(data.url,undefined);
  }
  reflect = true;
  const token = crypto.randomUUID(), r = await api(custom,'POST',{ url, token });
  assert.ok(r.status === 400 && !JSON.stringify(r.data).includes(token));
  assert.ok(!db.prepare('SELECT tools_json FROM mcp_servers').get().tools_json.includes(token));
});
