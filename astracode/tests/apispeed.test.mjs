// API 2.0 เฟส 0: api_log บอกได้ว่าคำขอช้าที่เราหรือที่ต้นทาง · นับคำสั่งเครื่องมือที่พัง · สตรีมที่ล้มลง log · หน้าหลังบ้าน "ช้าที่ใคร"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';
import { toolBad } from '../src/apiplus.js';

const TOOLS = [{ type: 'function', function: { name: 'write_file', parameters: { type: 'object', properties: { path: { type: 'string' }, n: { type: 'integer' }, mode: { type: 'string', enum: ['a', 'w'] }, tags: { type: ['array', 'null'] } }, required: ['path'] } } }, { type: 'function', function: { name: 'ls' } }];
const call = (name, args) => ({ function: { name, arguments: args } });

async function setup(handler, { kname = 'k' } = {}) {
  const fm = await fakeModel((q, res, body) => handler(q, res, body, fm)), t = await makeEnv({ K: 'k' });
  const m = addModel(t.DB, { name: 'Chat One', base_url: fm.url, cost_in: 1, cost_out: 2 });
  const u = await t.user(), plan = addPlan(t.DB, { name: 'Paid', price: 100, limit_4h: 1000, limit_week: 1000, api_limit: 1, agent: 1, models: [m.id] });
  t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, kname, await sha(key), key.slice(0, 14), Date.now());
  const go = async (path, body) => { const r = await t.call(path, { method: 'POST', body, headers: { authorization: 'Bearer ' + key } }), text = await r.text(); await Promise.all(t.ctx.pending); return { status: r.status, text }; };
  const say = (extra = {}) => go('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: 'hi' }], ...extra });
  const log = () => t.DB.raw.prepare('SELECT * FROM api_log ORDER BY id DESC LIMIT 1').get();
  return { t, fm, m, u, go, say, log };
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const toolStream = (res, args) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); const w = d => res.write('data: ' + JSON.stringify(d) + '\n\n'); w({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'write_file', arguments: args.slice(0, 5) } }] } }] }); w({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: args.slice(5) } }] } }] }); w({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 9, completion_tokens: 9 } }); res.write('data: [DONE]\n\n'); res.end(); };

test('toolBad counts only the calls a client could not run', () => {
  assert.equal(toolBad([call('write_file', '{"path":"a.js","n":2,"mode":"w","tags":null}'), call('ls', ''), call('ls', '{"extra":1}')], TOOLS), 0);
  assert.equal(toolBad([call('write_file', '{"path":')], TOOLS), 1, 'broken JSON');
  assert.equal(toolBad([call('write_file', '{"n":1}')], TOOLS), 1, 'a required field is missing');
  assert.equal(toolBad([call('write_file', '{"path":7}')], TOOLS), 1, 'wrong type');
  assert.equal(toolBad([call('write_file', '{"path":"a","n":1.5}'), call('write_file', '{"path":"a","mode":"x"}')], TOOLS), 2);
  assert.equal(toolBad([call('nope', '{}'), call('ls', '[1]')], TOOLS), 2, 'unknown tool, and arguments that are not an object');
  assert.equal(toolBad([], TOOLS), 0); assert.equal(toolBad([call('ls', '{}')], undefined), 1);
});

for (const stream of [true, false]) test(`the log separates our time from the upstream's (stream: ${stream})`, async () => {
  const s = await setup(async (q, res, b, fm) => { await wait(150); fm.sse(res, 'hello'); });
  const r = await s.say({ stream, reasoning_effort: 'high' }), l = s.log();
  assert.equal(r.status, 200); assert.equal(l.status, 200); assert.equal(l.stream, stream ? 1 : 0); assert.equal(l.effort, 'high'); assert.equal(l.finish, 'stop');
  assert.ok(l.wait_ms >= 140, 'upstream wait ' + l.wait_ms); assert.ok(l.prep_ms >= 0 && l.prep_ms < l.wait_ms, 'ours ' + l.prep_ms); assert.ok(l.body_ms >= 0 && l.end_ms >= 0);
  assert.ok(Math.abs(l.ttft - (l.body_ms + l.prep_ms + l.wait_ms)) <= 15, `${l.ttft} = ${l.body_ms} + ${l.prep_ms} + ${l.wait_ms}`); assert.equal(l.tool_bad, null);
  for (const p of ['/v1/messages', '/v1/responses']) { await s.go(p, { model: 'chat-one', stream, max_tokens: 50, messages: [{ role: 'user', content: 'hi' }], input: 'hi' }); const x = s.log(); assert.equal(x.path, p); assert.ok(x.wait_ms >= 140 && x.body_ms != null && x.stream === (stream ? 1 : 0), p); }
  s.fm.close();
});

test('a second try after an empty answer counts only its own wait, the total still shows what the client felt', async () => {
  let n = 0; const s = await setup(async (q, res, b, fm) => { if (++n === 1) { await wait(200); return fm.sse(res, ''); } fm.sse(res, 'ok'); });
  await s.say({ stream: true }); const l = s.log(); assert.equal(l.status, 200); assert.ok(l.wait_ms < 150, 'wait ' + l.wait_ms); assert.ok(l.ttft >= 200); s.fm.close();
});

test('streamed tool calls: a broken one is counted, and still reaches the client unchanged', async () => {
  let args = '{"path":"a.js"}'; const s = await setup((q, res) => toolStream(res, args));
  assert.match((await s.say({ stream: true, tools: TOOLS })).text, /write_file/); assert.deepEqual([s.log().tool_bad, s.log().finish], [0, 'tool_calls']);
  args = '{"path":"a.js'; const r = await s.say({ stream: true, tools: TOOLS }); assert.match(r.text, /"arguments":"h\\":\\"a\.js"/); assert.equal(s.log().tool_bad, 1); s.fm.close();
});

test('a stream that fails before any text is logged as an error (it used to leave no trace)', async () => {
  const s = await setup((q, res) => { res.writeHead(403); res.end('{"error":{"message":"channel closed"}}'); });
  const r = await s.say({ stream: true }); assert.match(r.text, /could not answer/); const l = s.log(); assert.equal(l.status, 502); assert.equal(l.model, 'chat-one'); assert.equal(l.err, 'The model could not answer right now.');
  assert.equal(s.t.DB.raw.prepare('SELECT COUNT(*) n FROM api_log').get().n, 1); assert.equal(s.t.DB.raw.prepare('SELECT COUNT(*) n FROM usage').get().n, 0); s.fm.close();
});

test('the phone link of a deleted chat answers 404 without filling the log; other refusals are still logged', async () => {
  const a = await setup((q, res, b, fm) => fm.sse(res, 'x'), { kname: 'Desktop Agent' }); assert.equal((await a.go('/v1/remote/push', { chat_id: 999 })).status, 404); assert.equal(a.log(), undefined); a.fm.close();
  const b = await setup((q, res, x, fm) => fm.sse(res, 'x')); assert.equal((await b.go('/v1/remote/push', { chat_id: 999 })).status, 403); assert.equal(b.log().status, 403); b.fm.close();
});

test('a database without api_log gets a table that takes every column the log writes', async () => {
  const s = await setup((q, res, b, fm) => fm.sse(res, 'x')); s.t.DB.raw.exec('DROP TABLE api_log');
  assert.equal((await s.say()).status, 200); const l = s.log(); assert.equal(l.status, 200); assert.equal(l.retries, 0); assert.ok(l.wait_ms >= 0); s.fm.close();
});

test('admin › API › who is slow: medians per model, ours and the upstream apart, admins only', async () => {
  const s = await setup((q, res, b, fm) => fm.sse(res, 'x')), db = s.t.DB.raw, now = Date.now(); await s.t.json('/api/version');
  const add = db.prepare('INSERT INTO api_log (key_id,user_id,path,model,status,ttft,body_ms,prep_ms,wait_ms,end_ms,stream,finish,tool_bad,retries,ms,created_at) VALUES (1,1,?,?,?,?,1,?,?,?,1,?,?,0,1,?)');
  for (let i = 1; i <= 100; i++) add.run('/v1/chat/completions', 'slow-up', 200, i * 100 + 50, 50, i * 100, 0, 'tool_calls', i <= 2 ? 1 : 0, now - 3600e3);
  for (let i = 1; i <= 10; i++) add.run('/v1/chat/completions', 'slow-us', 200, 1000, 800, 200, 300, 'stop', null, now - 3600e3);
  add.run('/v1/chat/completions', 'slow-us', 502, null, null, null, null, null, null, now - 3600e3); add.run('/v1/chat/completions', 'old', 200, 9000, null, null, null, 'stop', null, now - 3 * 864e5);
  assert.equal((await s.t.json('/api/admin/apispeed?h=24', { cookie: s.u.cookie })).status, 403);
  const ad = await s.t.user({ role: 'admin' }), d = (await s.t.json('/api/admin/apispeed?h=24', { cookie: ad.cookie })).data, up = d.rows.find(r => r.model === 'slow-up'), us = d.rows.find(r => r.model === 'slow-us');
  assert.deepEqual([up.wait.p50, up.wait.p90, up.wait.p99, up.prep.p50, up.tools, up.tools_bad, up.up_pct], [5000, 9000, 9900, 50, 100, 2, 99]);
  assert.deepEqual([us.n, us.down, us.ours, us.up_pct], [11, 1, 1100, 15]); assert.ok(!d.rows.some(r => r.model === 'old')); assert.equal(d.total.timed, 110);
  const w = (await s.t.json('/api/admin/apispeed?h=168', { cookie: ad.cookie })).data.rows.find(r => r.model === 'old'); assert.equal(w.first.p50, 9000); assert.equal(w.wait, null); assert.equal(w.up_pct, null); s.fm.close();
});
