// /v1 (API แบบ OpenAI สำหรับนักพัฒนา): เงิน, งบ key, rate limit, พารามิเตอร์, รูป, ข้อความ error
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';

async function setup(opt = {}) {
  const fm = await fakeModel((q, res, body) => {
    globalThis.__lastBody = body;
    if (q.url.endsWith('/embeddings')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ data: [{ object: 'embedding', index: 0, embedding: [0.1, 0.2] }], usage: { prompt_tokens: 7, total_tokens: 7 } })); }
    if (body.tools) { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: 'get_time', arguments: '' } }] } }] }) + '\n\n'); res.write('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '{"tz":"UTC"}' } }] } }] }) + '\n\n'); res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 12, completion_tokens: 6 } }) + '\n\n'); res.write('data: [DONE]\n\n'); return res.end(); }
    if (q.url.endsWith('/images/generations') || q.url.endsWith('/images/edits')) { globalThis.__imgHit = { url: q.url, raw: body.raw || '' }; res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ data: [{ b64_json: Buffer.from(globalThis.__bigImg ? 'P'.repeat(400000) : 'PIXELS').toString('base64') }] })); }
    fm.sse(res, 'hello');
  });
  const t = await makeEnv({ K: 'k' });
  const m = addModel(t.DB, { name: 'Chat One', base_url: fm.url, cost_in: 1000, cost_out: 2000 });
  const img = addModel(t.DB, { name: 'Pic One', provider: 'image', base_url: fm.url, cost_out: 4 });
  const emb = addModel(t.DB, { name: 'Embed One', provider: 'embedding', base_url: fm.url, cost_in: 1000 });
  const u = await t.user({ balance: opt.balance ?? 100 }), paidPlan = addPlan(t.DB, { name: 'Paid', price: 100 }); t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(paidPlan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at,budget,models) VALUES (?,?,?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now(), opt.budget ?? null, opt.models ?? null);
  const v1 = async (path, body, k = key) => { const r = await t.call(path, { method: body ? 'POST' : 'GET', body, headers: { authorization: 'Bearer ' + k } }); const d = await r.json(); await Promise.all(t.ctx.pending); return { status: r.status, d, h: r.headers }; };
  const bal = () => t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance;
  const raw = async (path, body, hdr = {}) => { const r = await t.call(path, { method: 'POST', body, headers: { 'x-api-key': key, ...hdr } }); const text = await r.text(); await Promise.all(t.ctx.pending); return { status: r.status, text, h: r.headers, json: () => JSON.parse(text) }; };
  return { t, fm, m, img, emb, u, key, v1, raw, bal };
}
const events = txt => txt.split('\n\n').filter(Boolean).map(b => ({ name: b.match(/^event: (.*)$/m)?.[1], data: JSON.parse(b.match(/^data: (.*)$/m)[1]) }));
const msg = { model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] };

test('chat completion bills the wallet, sets rate-limit headers, errors are English with a Thai copy', async () => {
  const { t, fm, v1, bal } = await setup(), before = bal();
  const r = await v1('/v1/chat/completions', msg);
  assert.equal(r.status, 200); assert.equal(r.d.choices[0].message.content, 'hello');
  assert.ok(bal() < before);
  const row = t.DB.raw.prepare('SELECT src,charge FROM usage ORDER BY id DESC').get(); assert.equal(row.src, 'api'); assert.ok(Math.abs(row.charge - (before - bal())) < 1e-6); // หลังบ้านเห็นที่มาและยอดหัก assert.equal(r.h.get('x-ratelimit-limit-requests'), '60'); assert.equal(r.h.get('x-ratelimit-remaining-requests'), '59');
  const bad = await v1('/v1/chat/completions', msg, 'sk-astra-nope');
  assert.equal(bad.status, 401); assert.equal(bad.d.error.message, 'Invalid API key.'); assert.match(bad.d.error.message_th, /ไม่ถูกต้อง/);
  const nom = await v1('/v1/chat/completions', { ...msg, model: 'zzz' });
  assert.equal(nom.status, 404); assert.match(nom.d.error.message, /does not exist/);
  fm.close();
});

test('sampling parameters are validated and forwarded', async () => {
  const { fm, v1 } = await setup();
  assert.equal((await v1('/v1/chat/completions', { ...msg, temperature: 5 })).status, 400);
  assert.equal((await v1('/v1/chat/completions', { ...msg, stop: [1] })).status, 400);
  assert.equal((await v1('/v1/chat/completions', { ...msg, response_format: { type: 'xml' } })).status, 400);
  const ok = await v1('/v1/chat/completions', { ...msg, temperature: 0.3, top_p: 0.9, seed: 7, stop: 'END', response_format: { type: 'json_object' } });
  assert.equal(ok.status, 200);
  const body = fm.hits.at(-1).body;
  assert.equal(body.temperature, 0.3); assert.equal(body.top_p, 0.9); assert.equal(body.seed, 7); assert.deepEqual(body.stop, ['END']); assert.deepEqual(body.response_format, { type: 'json_object' });
  fm.close();
});

test('rate limit answers 429 with retry-after after 60 calls a minute', async () => {
  const { t, fm, v1, u } = await setup();
  t.DB.raw.prepare('INSERT INTO rate (key,n,reset) VALUES (?,?,?)').run('api:1', 60, Date.now() + 30e3);
  const r = await v1('/v1/chat/completions', msg);
  assert.equal(r.status, 429); assert.equal(r.d.error.type, 'rate_limit_error'); assert.ok(+r.h.get('retry-after') >= 1); assert.equal(r.h.get('x-ratelimit-remaining-requests'), '0');
  fm.close();
});

test('key budget, model restriction and empty wallet are refused', async () => {
  const a = await setup({ budget: 0 }); // งบ 0 = ใช้ครบแล้วตั้งแต่ต้น
  const r = await a.v1('/v1/chat/completions', msg); assert.equal(r.status, 429); assert.equal(r.d.error.type, 'insufficient_quota'); assert.match(r.d.error.message, /monthly budget/);
  a.fm.close();
  const b = await setup({ models: 'pic-one' });
  assert.equal((await b.v1('/v1/chat/completions', msg)).status, 404);
  b.fm.close();
  const c = await setup({ balance: 0 });
  const e = await c.v1('/v1/chat/completions', msg); assert.equal(e.status, 402); assert.match(e.d.error.message, /^Not enough credit/); assert.equal(e.d.error.paid_from, 'wallet', 'the desktop app up to 0.24.1 looks for this word to know the customer ran out, not our provider');
  c.fm.close();
});

test('images/generations returns b64_json, charges per picture, validates input', async () => {
  const { fm, v1, bal } = await setup(), before = bal();
  const r = await v1('/v1/images/generations', { prompt: 'a cat', size: '512x512' });
  assert.equal(r.status, 200); assert.equal(Buffer.from(r.d.data[0].b64_json, 'base64').toString(), 'PIXELS');
  assert.ok(before - bal() > 0.5, 'wallet charged'); assert.equal(fm.hits.at(-1).body.size, '512x512');
  assert.equal((await v1('/v1/images/generations', { prompt: 'x', n: 2 })).status, 400);
  assert.equal((await v1('/v1/images/generations', { prompt: '' })).status, 400);
  assert.equal((await v1('/v1/images/generations', { prompt: 'x', size: 'huge' })).status, 400);
  assert.equal((await v1('/v1/images/generations', { prompt: 'x', model: 'chat-one' })).status, 404); // ไม่ใช่โมเดลรูป
  fm.close();
  const poor = await setup({ balance: 0.001 });
  assert.equal((await poor.v1('/v1/images/generations', { prompt: 'cat' })).status, 402);
  poor.fm.close();
});

test('embeddings are billed by input tokens and kept out of chat', async () => {
  const { fm, v1, bal, t } = await setup(), before = bal();
  const r = await v1('/v1/embeddings', { model: 'embed-one', input: ['a', 'b'] });
  assert.equal(r.status, 200); assert.equal(r.d.data[0].embedding.length, 2); assert.equal(r.d.usage.prompt_tokens, 7); assert.ok(bal() < before);
  assert.equal((await v1('/v1/embeddings', { model: 'embed-one', input: [] })).status, 400);
  assert.equal((await v1('/v1/chat/completions', { ...msg, model: 'embed-one' })).status, 404);
  assert.equal((await v1('/v1/embeddings', { model: 'chat-one', input: 'x' })).status, 404);
  const list = await t.json('/api/models'); void list;
  fm.close();
});

test('Anthropic /v1/messages: plain, streaming, tools, errors, x-api-key', async () => {
  const { fm, raw } = await setup();
  const a = await raw('/v1/messages', { model: 'chat-one', max_tokens: 50, system: 'be brief', messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }] });
  assert.equal(a.status, 200); const j = a.json(); assert.equal(j.type, 'message'); assert.equal(j.content[0].text, 'hello'); assert.equal(j.stop_reason, 'end_turn'); assert.ok(j.usage.output_tokens >= 0);
  assert.equal(fm.hits.at(-1).body.messages[0].role, 'system');
  const s = await raw('/v1/messages', { model: 'chat-one', max_tokens: 50, stream: true, messages: [{ role: 'user', content: 'hi' }] });
  const ev = events(s.text), names = ev.map(e => e.name);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) === i), ['message_start', 'content_block_start', 'content_block_delta', 'content_block_stop', 'message_delta', 'message_stop']);
  assert.equal(ev.find(e => e.name === 'content_block_delta').data.delta.text, 'hello');
  const tool = await raw('/v1/messages', { model: 'chat-one', max_tokens: 50, tools: [{ name: 'get_time', description: 'd', input_schema: { type: 'object', properties: {} } }], messages: [{ role: 'user', content: 'time?' }] });
  const tj = tool.json(); assert.equal(tj.stop_reason, 'tool_use'); assert.deepEqual(tj.content.at(-1), { type: 'tool_use', id: 'call_1', name: 'get_time', input: { tz: 'UTC' } });
  assert.equal(fm.hits.at(-1).body.tools[0].function.name, 'get_time');
  const back = await raw('/v1/messages', { model: 'chat-one', max_tokens: 50, messages: [{ role: 'user', content: 'time?' }, { role: 'assistant', content: [{ type: 'tool_use', id: 'call_1', name: 'get_time', input: { tz: 'UTC' } }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'call_1', content: '10:00' }] }] });
  assert.equal(back.status, 200); const bm = fm.hits.at(-1).body.messages; assert.equal(bm.at(-1).role, 'tool'); assert.equal(bm.at(-1).tool_call_id, 'call_1'); assert.equal(bm.at(-2).tool_calls[0].function.arguments, '{"tz":"UTC"}');
  const bad = await raw('/v1/messages', { model: 'chat-one', max_tokens: 5, messages: [{ role: 'user', content: 'x' }] }, { 'x-api-key': 'sk-astra-nope' });
  assert.equal(bad.status, 401); assert.equal(bad.json().error.type, 'authentication_error'); assert.equal(bad.json().type, 'error');
  const ct = await raw('/v1/messages/count_tokens', { model: 'chat-one', messages: [{ role: 'user', content: 'hello there' }] });
  assert.equal(ct.status, 200); assert.ok(ct.json().input_tokens > 0);
  fm.close();
});

test('OpenAI /v1/responses: plain, streaming, function calls', async () => {
  const { fm, v1, raw, key } = await setup(), auth = { authorization: 'Bearer ' + key, 'x-api-key': '' };
  const r = await v1('/v1/responses', { model: 'chat-one', instructions: 'brief', input: 'hi' });
  assert.equal(r.status, 200); assert.equal(r.d.object, 'response'); assert.equal(r.d.output[0].content[0].text, 'hello'); assert.equal(r.d.status, 'completed');
  assert.equal(fm.hits.at(-1).body.messages[0].content, 'brief');
  const s = await raw('/v1/responses', { model: 'chat-one', input: [{ role: 'user', content: [{ type: 'input_text', text: 'hi' }] }], stream: true }, auth);
  const ev = events(s.text), names = ev.map(e => e.name);
  assert.equal(names[0], 'response.created'); assert.equal(names.at(-1), 'response.completed'); assert.ok(names.includes('response.output_text.delta'));
  assert.equal(ev.at(-1).data.response.output[0].content[0].text, 'hello'); assert.ok(ev.at(-1).data.response.usage.total_tokens > 0);
  const f = await v1('/v1/responses', { model: 'chat-one', input: 'time?', tools: [{ type: 'function', name: 'get_time', parameters: { type: 'object', properties: {} } }] });
  const call = f.d.output.find(o => o.type === 'function_call'); assert.equal(call.name, 'get_time'); assert.equal(call.arguments, '{"tz":"UTC"}');
  await v1('/v1/responses', { model: 'chat-one', input: [{ role: 'user', content: 'time?' }, { type: 'function_call', call_id: 'call_1', name: 'get_time', arguments: '{}' }, { type: 'function_call_output', call_id: 'call_1', output: '10:00' }] });
  const bm = fm.hits.at(-1).body.messages; assert.equal(bm.at(-1).role, 'tool'); assert.equal(bm.at(-2).tool_calls[0].id, 'call_1');
  assert.equal((await v1('/v1/responses', { model: 'zzz', input: 'x' })).status, 404);
  fm.close();
});

// รูปที่โปรแกรมเขียนโค้ดเปิดดู (view_image ของ Codex · Read ของ Claude Code): โมเดลต้องได้รูปจริง ไม่ใช่ตัวหนังสือ base64 และห้ามหายไปเฉย ๆ
test('a chat that ends with the AI\'s own message goes on: Codex after a dropped connection, and clients that ask to continue', async () => {
  const { fm, v1 } = await setup(), last = () => fm.hits.at(-1).body.messages, said = { role: 'assistant', content: [{ type: 'output_text', text: 'I will start the patch now.' }] };
  let r = await v1('/v1/responses', { model: 'chat-one', input: [{ role: 'user', content: 'build it' }, { type: 'message', ...said }] }); // เคสจริง: ข้อความส่งครบ สายหลุดตอนกำลังเขียน patch
  assert.equal(r.status, 200, JSON.stringify(r.d)); assert.deepEqual(last().filter(x => x.role !== 'system').map(x => x.role), ['user', 'assistant', 'user']); assert.match(JSON.stringify(last().at(-1).content), /Continue from where you stopped/); assert.match(JSON.stringify(last().at(-2).content), /start the patch now/);
  r = await v1('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: 'a story' }, { role: 'assistant', content: 'Once upon' }] }); assert.equal(r.status, 200); assert.match(JSON.stringify(last().at(-1).content), /Continue from where/);
  r = await v1('/v1/chat/completions', msg); assert.equal(last().at(-1).role, 'user'); assert.doesNotMatch(JSON.stringify(last()), /Continue from where/, 'an ordinary request is not touched');
  const call = { id: 'c1', type: 'function', function: { name: 'x', arguments: '{}' } }; r = await v1('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: 'go' }, { role: 'assistant', content: null, tool_calls: [call] }] });
  assert.equal(r.status, 400, 'a tool call without its result is still the caller\'s mistake'); assert.match(r.d.error.message, /last message/); assert.equal((await v1('/v1/chat/completions', { model: 'chat-one', messages: [] })).status, 400);
  fm.close();
});

// เคสจริง: Codex แทรก <command_sessions> ทุกครั้งที่คำสั่งเบื้องหลังเริ่มหรือจบ เดิมเราย้ายไปไว้บนสุด ต้นบทสนทนาเปลี่ยน prompt cache หลุดทั้งก้อน (หลุด 32 จาก 32 ครั้ง)
test('a message the program adds in the middle of a job stays where it is: the start of the conversation never changes, so the prompt cache lives', async () => {
  const { t, fm, m, raw, v1 } = await setup({ balance: 1e6 }), sent = () => fm.hits.at(-1).body.messages, url = 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(30000);
  t.DB.raw.prepare('UPDATE models SET vision=1 WHERE id=?').run(m.id);
  const dev = text => ({ type: 'message', role: 'developer', content: [{ type: 'input_text', text }] }), run = (id, output) => [{ type: 'function_call', call_id: id, name: 'exec_command', arguments: '{}' }, { type: 'function_call_output', call_id: id, output }];
  const tools = [{ type: 'function', name: 'exec_command', parameters: { type: 'object', properties: {} } }], input = [dev('You are Codex.'), dev('<permissions>all</permissions>'), { role: 'user', content: 'build the site' }], prefix = [];
  for (const more of [[], run('a', 'one'), [...run('b', 'Process running with session ID 7'), dev('<command_sessions>running 7</command_sessions>')], [...run('c', [{ type: 'input_text', text: 'exited' }, { type: 'input_image', image_url: url }]), dev('<command_sessions>none</command_sessions>')],
    [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'The site is ready.' }] }, dev('<mode>plan</mode>'), { role: 'user', content: 'now a menu' }]]) {
    input.push(...more); const r = await raw('/v1/responses', { model: 'chat-one', tools, stream: true, input }); assert.equal(r.status, 200, r.text);
    const now = sent().map(x => JSON.stringify(x)); assert.deepEqual(now.slice(0, prefix.length), prefix, 'everything sent before is sent again unchanged'); prefix.splice(0, prefix.length, ...now);
  }
  const all = sent(); assert.deepEqual(all.map(x => x.role), ['system', 'user', 'assistant', 'tool', 'assistant', 'tool', 'assistant', 'tool', 'user', 'assistant', 'user']);
  assert.equal(all[0].content, 'You are Codex.\n\n<permissions>all</permissions>'); assert.equal(all[5].content, 'Process running with session ID 7\n\n<command_sessions>running 7</command_sessions>');
  assert.match(all[7].content, /^exited\n<command_sessions>none<\/command_sessions>\n\[The image is in the next message\]$/); assert.equal(all[8].content[1].image_url.url, url); assert.equal(all[10].content, '<mode>plan</mode>\n\nnow a menu');
  // แชตที่ไม่มีเครื่องมือ (เช่นโปรแกรมโรลเพลย์): ข้อความ system ยังรวมอยู่บนสุดเหมือนเดิม
  const chat = [{ role: 'system', content: 'A' }, { role: 'user', content: 'hi' }, { role: 'assistant', content: 'yo' }, { role: 'user', content: 'go' }, { role: 'system', content: 'B' }];
  assert.equal((await v1('/v1/chat/completions', { model: 'chat-one', messages: chat })).status, 200); assert.deepEqual(sent().map(x => [x.role, x.content]), [['system', 'A\n\nB'], ['user', 'hi'], ['assistant', 'yo'], ['user', 'go']]);
  fm.close();
});

test('sysInPlace: never between a tool call and its result, nothing lost, ordinary conversations untouched', async () => {
  const { sysInPlace } = await import('../src/api.js'), S = content => ({ role: 'system', content }), U = content => ({ role: 'user', content }), A = (content, ...ids) => ({ role: 'assistant', content, ...(ids.length ? { tool_calls: ids.map(id => ({ id })) } : {}) }), T = (tool_call_id, content) => ({ role: 'tool', tool_call_id, content });
  const plain = [S('1'), { role: 'developer', content: '2' }, U('q'), A('a')]; assert.equal(sysInPlace(plain), plain); assert.deepEqual(sysInPlace([S('only')]), [S('only')]); assert.deepEqual(sysInPlace([]), []);
  assert.deepEqual(sysInPlace([U('q'), A(null, 'a', 'b'), S('X'), T('a', 'one'), S('Y'), T('b', ''), S('Z')]), [U('q'), A(null, 'a', 'b'), T('a', 'one\n\nX\n\nY'), T('b', 'Z')]);
  assert.deepEqual(sysInPlace([U('q'), A('text'), S('X'), S([{ type: 'text', text: 'Y' }]), A(null, 'a'), T('a', 'r')]), [U('q'), A('text'), U('X\n\nY'), A(null, 'a'), T('a', 'r')]);
  assert.deepEqual(sysInPlace([U('q'), A('text'), S('X'), U([{ type: 'text', text: 'pic' }])]), [U('q'), A('text'), U([{ type: 'text', text: 'X' }, { type: 'text', text: 'pic' }])]); assert.deepEqual(sysInPlace([U('q'), A('who is next'), S('Pick one')]).at(-1), U('Pick one'));
  assert.deepEqual(sysInPlace([U('q'), A(null, 'a'), S('X')]), [U('q'), A(null, 'a')], 'a call without its result stays the caller\'s mistake'); assert.deepEqual(sysInPlace([U('q'), S('  '), A('a')]), [U('q'), A('a')]);
  const input = [U('q'), S('X')]; sysInPlace(input); assert.deepEqual(input, [U('q'), S('X')], 'the caller\'s messages are not changed');
});

test('pictures returned by tools reach the model as pictures: Codex, Claude Code and chat completions', async () => {
  const { t, fm, m, raw, v1 } = await setup(), PNG = 'iVBORw0KGgo' + 'A'.repeat(300000), url = 'data:image/png;base64,' + PNG, sent = () => fm.hits.at(-1).body.messages;
  t.DB.raw.prepare('UPDATE models SET vision=1 WHERE id=?').run(m.id);
  const call = id => ({ type: 'function_call', call_id: id, name: 'view_image', arguments: '{}' });
  // Codex: สองรูปในรอบเดียว → ผลเครื่องมือครบก่อน แล้วรูปทั้งสองมาในข้อความ user เดียว
  let r = await v1('/v1/responses', { model: 'chat-one', input: [{ role: 'user', content: 'check the page' }, call('a'), call('b'), { type: 'function_call_output', call_id: 'a', output: [{ type: 'input_text', text: '1440x900' }, { type: 'input_image', image_url: url, detail: 'high' }] }, { type: 'function_call_output', call_id: 'b', output: [{ type: 'input_image', image_url: url }] }] });
  assert.equal(r.status, 200, JSON.stringify(r.d)); assert.deepEqual(sent().map(x => x.role), ['user', 'assistant', 'tool', 'tool', 'user']);
  assert.match(sent()[2].content, /^1440x900\n/); assert.ok(!JSON.stringify(sent().filter(x => x.role === 'tool')).includes('iVBOR'), 'no base64 as text');
  assert.deepEqual(sent()[4].content.map(p => p.type), ['text', 'image_url', 'image_url']); assert.equal(sent()[4].content[1].image_url.url, url);
  // รอบถัดไปต้องส่งส่วนต้นเหมือนเดิมทุกตัว (prompt cache)
  const before = JSON.stringify(sent());
  await v1('/v1/responses', { model: 'chat-one', input: [{ role: 'user', content: 'check the page' }, call('a'), call('b'), { type: 'function_call_output', call_id: 'a', output: [{ type: 'input_text', text: '1440x900' }, { type: 'input_image', image_url: url, detail: 'high' }] }, { type: 'function_call_output', call_id: 'b', output: [{ type: 'input_image', image_url: url }] }, { role: 'assistant', content: [{ type: 'output_text', text: 'the title is cut' }] }, call('c'), { type: 'function_call_output', call_id: 'c', output: 'fixed' }] });
  assert.ok(JSON.stringify(sent()).startsWith(before.slice(0, -1)));
  // Claude Code กับโมเดลค่ายอื่น: รูปกับ system-reminder มาในข้อความเดียว → รวมเป็นข้อความ user เดียว ผลเครื่องมืออยู่หน้า
  const cc = { model: 'chat-one', max_tokens: 50, messages: [{ role: 'user', content: 'look' }, { role: 'assistant', content: [{ type: 'tool_use', id: 'r1', name: 'Read', input: {} }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'r1', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: PNG } }] }, { type: 'text', text: '<system-reminder>x</system-reminder>' }] }] };
  r = await raw('/v1/messages', cc); assert.equal(r.status, 200, r.text); assert.deepEqual(sent().map(x => x.role), ['user', 'assistant', 'tool', 'user']);
  assert.ok(sent()[2].content.length > 5 && sent()[2].content.length < 200); assert.deepEqual(sent()[3].content.map(p => p.type), ['text', 'image_url', 'text']); assert.equal(sent()[3].content[1].image_url.url, url);
  // /context และการย่อบทสนทนาของ Claude Code: รูปนับเป็นรูป ไม่ใช่ตัวหนังสือ 300,000 ตัว
  const ct = await raw('/v1/messages/count_tokens', cc); assert.ok(ct.json().input_tokens > 1500 && ct.json().input_tokens < 4000, ct.text);
  // chat completions: ผลเครื่องมือแบบเป็นชิ้น · ไฟล์ที่เปิดให้ไม่ได้บอกโมเดลตรง ๆ
  await v1('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: 'x' }, { role: 'assistant', content: null, tool_calls: [{ id: 'z', type: 'function', function: { name: 'shot', arguments: '{}' } }] }, { role: 'tool', tool_call_id: 'z', content: [{ type: 'text', text: 'done' }, { type: 'image_url', image_url: { url } }] }] });
  assert.equal(sent()[2].content.split('\n')[0], 'done'); assert.equal(sent()[3].content[1].image_url.url, url);
  await raw('/v1/messages', { ...cc, messages: [{ role: 'user', content: [{ type: 'document', title: 'a.pdf', source: { type: 'base64', media_type: 'application/pdf', data: PNG } }, { type: 'text', text: 'sum it up' }] }] });
  assert.match(sent()[0].content[0].text, /a\.pdf.*cannot open/); assert.ok(!JSON.stringify(sent()).includes('iVBOR'));
  fm.close();
});
test('a picture from a tool: a model without vision keeps working with a note, and the picture is not priced as text', async () => {
  const { fm, v1, bal } = await setup({ balance: 40 }), url = 'data:image/png;base64,' + 'A'.repeat(900000); // 900,000 ตัวอักษร ÷ 2 × 1,000 บาทต่อล้าน = 450 บาท ถ้านับเป็นตัวหนังสือ
  const body = { model: 'chat-one', input: [{ role: 'user', content: 'check' }, { type: 'function_call', call_id: 'a', name: 'view_image', arguments: '{}' }, { type: 'function_call_output', call_id: 'a', output: [{ type: 'input_image', image_url: url }] }] };
  const r = await v1('/v1/responses', body); assert.equal(r.status, 200, JSON.stringify(r.d)); const sent = fm.hits.at(-1).body.messages;
  assert.deepEqual(sent.map(x => x.role), ['user', 'assistant', 'tool']); assert.match(sent[2].content, /cannot see images/);
  const v = await v1('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] }); assert.equal(v.status, 200); assert.ok(bal() > 0);
  fm.close();
});

test('a long coding job that sends dozens of big screenshots again and again: the oldest are left out, the newest reach the model, for all three request shapes', async () => {
  const { t, fm, m, raw, key } = await setup({ balance: 1e6 }), sent = () => fm.hits.at(-1).body.messages, shot = i => String.fromCharCode(65 + i).repeat(1.9e6), url = i => 'data:image/png;base64,' + shot(i);
  t.DB.raw.prepare('UPDATE models SET vision=1,ctx_k=1000 WHERE id=?').run(m.id);
  const left = () => sent().flatMap(x => Array.isArray(x.content) ? x.content : []).filter(p => p.type === 'image_url').map(p => p.image_url.url.at(-1)).join(''), notes = () => JSON.stringify(sent().map(x => x.content), (k, v) => typeof v === 'string' && v.length > 1e6 ? '' : v).split('An earlier image was removed').length - 1;
  const codex = n => ({ model: 'chat-one', input: [{ role: 'user', content: [{ type: 'input_text', text: 'ทำเว็บให้เสร็จ' }] }, ...Array.from({ length: n }, (_, i) => [{ type: 'function_call', call_id: 'c' + i, name: 'view_image', arguments: '{"path":"a \\"b\\".png"}' }, { type: 'function_call_output', call_id: 'c' + i, output: [{ type: 'input_image', image_url: url(i) }] }]).flat()] });
  let r = await raw('/v1/responses', codex(12)); assert.equal(r.status, 200, r.text); assert.equal(left(), 'ABCDEFGHIJKL'); assert.equal(notes(), 0); // ไม่เกินเพดาน: ส่งครบ
  r = await raw('/v1/responses', codex(14)); assert.equal(r.status, 200, r.text); assert.equal(left(), 'HIJKLMN'); assert.equal(notes(), 7); // เกิน: ตัดทีละก้อนใหญ่ เหลือรูปล่าสุด
  assert.equal(sent()[0].content[0].text ?? sent()[0].content, 'ทำเว็บให้เสร็จ'); assert.equal(sent().filter(x => x.role === 'tool').length, 14); assert.equal(sent()[1].tool_calls[0].function.arguments, '{"path":"a \\"b\\".png"}');
  r = await raw('/v1/messages', { model: 'chat-one', max_tokens: 50, messages: [{ role: 'user', content: 'ดูหน้าเว็บ' }, ...Array.from({ length: 14 }, (_, i) => [{ role: 'assistant', content: [{ type: 'tool_use', id: 'r' + i, name: 'Read', input: {} }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'r' + i, content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: shot(i) } }] }] }]).flat()] });
  assert.equal(r.status, 200, r.text); assert.equal(left(), 'HIJKLMN'); assert.equal(notes(), 7);
  r = await raw('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: [{ type: 'text', text: 'เทียบรูป' }, ...Array.from({ length: 14 }, (_, i) => ({ type: 'image_url', image_url: { url: url(i) } }))] }] });
  assert.equal(r.status, 200, r.text); assert.equal(left(), 'HIJKLMN'); assert.equal(notes(), 7);
  // ข้อความยาวล้วน ๆ ไม่ใช่รูป: ไม่ถูกตัด · JSON พังยังตอบ 400
  r = await raw('/v1/responses', { model: 'chat-one', input: 'x'.repeat(13e6) }); assert.equal(r.status, 413, r.text);
  for (const h of [{}, { 'content-length': '13000028' }, { 'content-length': '40' }]) assert.equal((await t.call('/v1/responses', { method: 'POST', rawBody: '{"model":"chat-one","input":"' + 'y'.repeat(13e6), headers: { 'x-api-key': key, 'content-type': 'application/json', ...h } })).status, 400);
  fm.close();
});

test('Cursor agent mode: a Responses-style body on /v1/chat/completions is answered as chat completions; flat tools work and custom tools are left out', async () => {
  const { fm, v1, raw, key } = await setup(), auth = { authorization: 'Bearer ' + key, 'x-api-key': '' }, flat = { type: 'function', name: 'get_time', description: 'd', parameters: { type: 'object', properties: {} } }, custom = { type: 'custom', name: 'ApplyPatch', format: { type: 'grammar' } };
  const r = await v1('/v1/chat/completions', { model: 'chat-one', user: 'u1', input: [{ role: 'system', content: 'be brief' }, { role: 'user', content: [{ type: 'input_text', text: 'hi' }] }], tools: [flat, custom], stream: false });
  assert.equal(r.status, 200, JSON.stringify(r.d)); assert.equal(r.d.object, 'chat.completion'); const sent = fm.hits.at(-1).body;
  assert.deepEqual(sent.messages.map(m => m.role), ['system', 'user']); assert.deepEqual(sent.tools.map(x => x.function.name), ['get_time']); assert.equal(r.d.choices[0].message.tool_calls[0].function.name, 'get_time');
  const s = await raw('/v1/chat/completions', { model: 'chat-one', stream: true, input: [{ role: 'user', content: 'time?' }, { type: 'function_call', call_id: 'call_1', name: 'get_time', arguments: '{}' }, { type: 'function_call_output', call_id: 'call_1', output: '10:00' }] }, auth);
  assert.equal(s.status, 200); assert.match(s.text, /chat\.completion\.chunk/); assert.doesNotMatch(s.text, /response\./); assert.equal(fm.hits.at(-1).body.messages.at(-1).role, 'tool');
  await v1('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: 'time?' }], tools: [flat, custom], tool_choice: { type: 'function', name: 'get_time' } });
  const b = fm.hits.at(-1).body; assert.deepEqual(b.tools.map(x => x.function.name), ['get_time']); assert.deepEqual(b.tool_choice, { type: 'function', function: { name: 'get_time' } });
  const only = await v1('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: 'hi' }], tools: [custom] }); assert.equal(only.status, 200); assert.equal(fm.hits.at(-1).body.tools, undefined);
  fm.close();
});

test('IP allowlist, request log, usage history and budget crossing', async () => {
  const { t, fm, v1, key, u } = await setup({ budget: 100 });
  t.DB.raw.prepare('UPDATE api_keys SET ip_allow=?').run('203.0.113.0/24, 198.51.100.7');
  const call = (ipaddr) => t.call('/v1/chat/completions', { method: 'POST', body: msg, headers: { authorization: 'Bearer ' + key, 'cf-connecting-ip': ipaddr } });
  assert.equal((await call('203.0.113.9')).status, 200);
  assert.equal((await call('198.51.100.7')).status, 200);
  const no = await call('8.8.8.8'); assert.equal(no.status, 403); assert.equal((await no.json()).error.type, 'permission_error');
  assert.equal((await call('203.0.114.1')).status, 403); // นอกช่วง /24
  await Promise.all(t.ctx.pending);
  t.DB.raw.prepare('UPDATE api_keys SET ip_allow=NULL').run();
  await v1('/v1/chat/completions', msg);
  const rows = t.DB.raw.prepare('SELECT status,model,tin,tout,charge FROM api_log ORDER BY id').all();
  assert.deepEqual(rows.map(r => r.status), [200, 200, 403, 403, 200]); assert.equal(rows[0].model, 'chat-one'); assert.ok(rows[0].tin > 0 && rows[0].charge > 0);
  const us = await v1('/v1/usage?days=7'); assert.equal(us.status, 200); assert.equal(us.d.history.at(-1).requests, 5); assert.equal(us.d.by_model[0].model, 'chat-one');
  // key งบ: ข้ามเส้น 80% ต้องไม่ทำให้คำขอพัง (อีเมลส่งเฉพาะเมื่อมี RESEND_KEY)
  t.DB.raw.prepare('UPDATE api_keys SET budget=0.0001, spent=0, spent_month=NULL').run();
  assert.equal((await v1('/v1/chat/completions', msg)).status, 200);
  assert.equal((await v1('/v1/chat/completions', msg)).status, 429);
  void u; fm.close();
});

test('free plan without wallet money cannot create API keys and old keys stop working; a paid plan or wallet balance unlocks them', async () => {
  const { t, fm, v1, u, key } = await setup();
  t.DB.raw.prepare('UPDATE users SET plan_id=NULL, balance=0 WHERE id=?').run(u.id); // แพลนหมด = ฟรี และไม่มีเครดิต
  const r = await v1('/v1/chat/completions', msg); assert.equal(r.status, 402); assert.equal(r.d.error.type, 'insufficient_quota');
  assert.equal((await v1('/v1/models')).status, 200, 'read-only calls still answer, so a tool can show the real balance');
  const mk = await t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'x' } }); assert.equal(mk.status, 403);
  const paid = addPlan(t.DB, { name: 'P2', price: 50 }); t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(paid.id, Date.now() + 864e5, u.id);
  assert.equal((await t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'x' } })).status, 200);
  assert.equal((await v1('/v1/models')).status, 200); void key; fm.close();
});

test('a flat-priced DeepSeek channel thinks at High when the caller sets no effort (thinking costs nothing extra there)', async () => {
  const { fm, t, m, v1 } = await setup({ balance: 3 });
  t.DB.raw.prepare("UPDATE models SET effort='deepseek' WHERE id=?").run(m.id);
  await v1('/v1/chat/completions', msg);
  assert.equal(globalThis.__lastBody.thinking?.type, 'disabled', 'token-priced: no effort = thinking off as before');
  t.DB.raw.prepare("UPDATE models SET bill='request', req_cost=0.03, req_price=0.09 WHERE id=?").run(m.id);
  await v1('/v1/chat/completions', msg);
  assert.equal(globalThis.__lastBody.thinking?.type, 'enabled'); assert.equal(globalThis.__lastBody.reasoning_effort, 'high');
  await v1('/v1/chat/completions', { ...msg, reasoning_effort: 'max' });
  assert.equal(globalThis.__lastBody.reasoning_effort, 'max', 'an explicit effort is kept');
  fm.close();
});

test('a model with a flat per-request price charges that price whatever the token count', async () => {
  const { fm, t, m, u, v1, bal } = await setup({ balance: 3 });
  const paidPlan = t.DB.raw.prepare('SELECT plan_id FROM users WHERE id=?').get(u.id).plan_id;
  t.DB.raw.prepare('UPDATE users SET plan_id=NULL WHERE id=?').run(u.id); // ไม่ใช่สมาชิก: จ่ายราคาขาย
  t.DB.raw.prepare('UPDATE models SET req_cost=0.5, req_price=1.2 WHERE id=?').run(m.id);
  const tok = bal(); await v1('/v1/chat/completions', msg); const tokCharge = tok - bal(); assert.ok(tokCharge > 0 && tokCharge !== 1.2, 'without bill=request the per-request fields are ignored (token pricing)');
  t.DB.raw.prepare("UPDATE models SET bill='request' WHERE id=?").run(m.id);
  const b0 = bal(), r = await v1('/v1/chat/completions', { ...msg, messages: [{ role: 'user', content: 'x'.repeat(5000) }] });
  assert.equal(r.status, 200); assert.equal(+(b0 - bal()).toFixed(4), 1.2, 'wallet charged the flat price');
  const row = t.DB.raw.prepare('SELECT cost, units FROM usage WHERE model_id=? ORDER BY id DESC').get(m.id);
  assert.equal(row.cost, 0.5); assert.equal(row.units, 0, 'wallet mode does not touch the plan limit');
  const { logUsage } = await import('../src/ai.js'); await logUsage(t.env, 1, { ...m, bill: 'request', req_cost: 0.5 }, { fresh: 1e6, read: 0, write: 0, out: 1e6 }, { units: true });
  assert.equal(t.DB.raw.prepare('SELECT units FROM usage ORDER BY id DESC').get().units, 0.5, 'plan limit units use the flat cost');
  await logUsage(t.env, 1, { ...m, bill: 'request', req_cost: 0.5 }, { fresh: 1, read: 0, write: 0, out: 1, n: 3 }, { units: true });
  assert.equal(t.DB.raw.prepare('SELECT cost FROM usage ORDER BY id DESC').get().cost, 1.5, 'three upstream requests in one answer cost three flat fees');
  await logUsage(t.env, 1, { ...m, bill: null, cost_in: 100, cost_out: 100 }, { fresh: 1e6, read: 0, write: 0, out: 1e6, n: 2 }, { units: true, plan: { count_req: 1 } });
  assert.equal(t.DB.raw.prepare('SELECT units FROM usage ORDER BY id DESC').get().units, 2, 'request-count plan: units = upstream requests, not cost');
  await logUsage(t.env, 1, { ...m, bill: null, cost_in: 100, cost_out: 100 }, { fresh: 1e6, read: 0, write: 0, out: 1e6, n: 2 }, { units: true, plan: { count_req: 1, price: 300, limit_week: 1000 } });
  assert.equal(t.DB.raw.prepare('SELECT units FROM usage ORDER BY id DESC').get().units, 1334, 'request-count plan: a token-billed answer costing ฿200 counts by cost (฿0.15 budget per request)');
  await logUsage(t.env, 1, { ...m, bill: 'request', req_cost: 0.5 }, { fresh: 1, read: 0, write: 0, out: 1, n: 3 }, { units: true, plan: { count_req: 1, price: 300, limit_week: 1000 } });
  assert.equal(t.DB.raw.prepare('SELECT units FROM usage ORDER BY id DESC').get().units, 3, 'request-count plan: per-request models always count 1 per upstream request');
  const { reqUnits, win4 } = await import('../src/core.js');
  assert.equal(reqUnits({ price: 300, limit_week: 1000 }, 0.01), 1, 'cheap extras still count one request');
  assert.equal(reqUnits({ price: 0, limit_week: 50 }, 9), 1, 'free request plan: no budget, count the call');
  assert.deepEqual(win4({ count_req: 1, limit_week: 100, limit_4h: 20, use_4h: 1 }, {}, { u4: 5, uw: 30.5 }).req, { left: 69, lim: 100, left4: 15, lim4: 20 });
  assert.equal(win4({ limit_week: 100 }, {}, { u4: 5, uw: 30 }).req, undefined, 'normal plans keep showing %');
  t.DB.raw.prepare('UPDATE users SET balance=0.8').run(); const low = await v1('/v1/chat/completions', msg); assert.equal(low.status, 402, 'balance 0.8 < 1.2 is refused up front');
  const p = (await t.json('/api/pricing')).data.models.find(x => x.id === m.id); assert.equal(p.req, 1.2);
  t.DB.raw.prepare('UPDATE users SET balance=3, plan_id=?, plan_expires=? WHERE id=?').run(paidPlan, Date.now() + 864e5, u.id); t.DB.raw.exec("DELETE FROM rate WHERE key LIKE 'walletlock:%'");
  const b1 = bal(); assert.equal((await v1('/v1/chat/completions', msg)).status, 200);
  assert.equal(+(b1 - bal()).toFixed(4), 0.55, 'a paid-plan member pays cost +10% (0.5 × 1.1), not the 1.2 sale price');
  fm.close();
});

test('IP allowlist supports IPv4 and IPv6 CIDR; token estimate counts Thai denser than English', async () => {
  const a = await import('../src/api.js');
  assert.ok(a.ipAllowed('2001:db8::/32', '2001:db8:1::5')); assert.ok(!a.ipAllowed('2001:db8::/32', '2001:db9::1'));
  assert.ok(a.ipAllowed('10.0.0.0/8, 1.2.3.4', '1.2.3.4')); assert.ok(!a.ipAllowed('10.0.0.0/8', '11.0.0.1'));
  assert.ok(a.ipAllowed('::1', '::1')); assert.ok(!a.ipAllowed('2001:db8::/200', '2001:db8::1'));
  const { estTokens } = await import('../src/core.js'); assert.ok(estTokens('สวัสดีครับ') > estTokens('hello now'));
});

test('model sys_prompt is sent before the caller system message (specialist models like a finance model)', async () => {
  const { t, fm, m, v1 } = await setup();
  t.DB.raw.prepare('UPDATE models SET sys_prompt=? WHERE id=?').run('You are a finance assistant.', m.id);
  const r = await v1('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'system', content: 'Be brief.' }, { role: 'user', content: 'hi' }] });
  assert.equal(r.status, 200);
  const sys = globalThis.__lastBody.messages.filter(x => x.role === 'system').map(x => typeof x.content === 'string' ? x.content : x.content.map(c => c.text).join('')).join('\n');
  assert.match(sys, /You are a finance assistant\.\s+Be brief\./);
  fm.close();
});

test('wallet: up to 8 requests can run at once; a 9th waits; the balance never goes below zero', async () => {
  const { t, fm, key, bal } = await setup({ balance: 1 });
  for (let i = 0; i < 8; i++) t.DB.raw.prepare('INSERT INTO rate (key,n,reset) VALUES (?,1,?)').run('walletlock:' + t.DB.raw.prepare('SELECT user_id FROM api_keys LIMIT 1').get().user_id + (i ? ':' + i : ''), Date.now() + 60e3);
  const busy = await t.call('/v1/chat/completions', { method: 'POST', body: msg, headers: { authorization: 'Bearer ' + key } });
  assert.equal(busy.status, 429, 'all 8 slots busy'); assert.ok(busy.headers.get('retry-after'));
  t.DB.raw.exec("DELETE FROM rate WHERE key LIKE 'walletlock:%'");
  const rs = await Promise.all([0, 1, 2].map(() => t.call('/v1/chat/completions', { method: 'POST', body: msg, headers: { authorization: 'Bearer ' + key } })));
  assert.deepEqual(rs.map(r => r.status), [200, 200, 200], 'parallel requests are not refused'); await Promise.all(t.ctx.pending);
  assert.ok(bal() >= 0, 'balance ' + bal());
  fm.close();
});

test('api: OpenRouter-style /v1/credits and /v1/key answer instead of 404; /v1/models/<id> works', async () => {
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Flash X', provider: 'openai', base_url: 'http://x' }), u = await t.user();
  t.DB.raw.prepare('UPDATE users SET balance=50 WHERE id=?').run(u.id);
  const { data: k } = await t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'cline' } });
  const h = { authorization: 'Bearer ' + k.key };
  const c = await t.json('/v1/credits', { headers: h }); assert.equal(c.status, 200); assert.equal(c.data.data.total_credits - c.data.data.total_usage, 50);
  const kk = await t.json('/v1/key', { headers: h }); assert.equal(kk.data.data.label, 'cline');
  const list = await t.json('/v1/models', { headers: h }), id = list.data.data[0].id;
  assert.equal((await t.json('/v1/models/' + id, { headers: h })).data.id, id);
  assert.equal((await t.json('/v1/models/nope', { headers: h })).status, 404);
  void m;
});

test('api: an answer the provider breaks mid-stream bills only the output the customer received, never the input', async () => {
  const fm = await fakeModel((q, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'abcdefghij'.repeat(50) } }] }) + '\n\n');
    setTimeout(() => { res.write('data: ' + JSON.stringify({ error: { message: 'The upstream service could not complete this stream.' } }) + '\n\n'); res.end(); }, 100);
  });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Breaks Midway', base_url: fm.url, cost_in: 1000, cost_out: 2000 });
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'breaks-midway', stream: true, messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } });
  const txt = await r.text(); await Promise.all(t.ctx.pending);
  assert.match(txt, /could not answer/);
  const row = t.DB.raw.prepare("SELECT units, charge, cost, flag, tokens_in FROM usage WHERE user_id=? AND src='api' AND flag!='bill-out'").get(u.id);
  assert.ok(row, 'the failed answer was not logged for the admin'); assert.ok(row.cost > 0);
  assert.equal(row.units, 0); assert.ok(!row.charge); assert.match(row.flag, /part.*outonly/); assert.ok(row.tokens_in > 0, 'full upstream cost kept for the admin');
  const bill = t.DB.raw.prepare("SELECT charge, cost, tokens_in, tokens_out FROM usage WHERE user_id=? AND flag='bill-out'").get(u.id);
  assert.ok(bill && bill.charge > 0, 'customer pays for the 500 characters they got'); assert.equal(bill.cost, 0); assert.equal(bill.tokens_in, 0, 'input not billed');
  assert.ok(bill.tokens_out <= 250, 'output capped by characters actually sent: ' + bill.tokens_out);
  const bal = t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance;
  assert.ok(Math.abs(100 - bill.charge - bal) < 1e-6, 'wallet charged exactly the output part');
  void m; fm.close();
});

test('api: a client that disconnects mid-stream is still billed (the provider already charged us for the input)', async () => {
  const fm = await fakeModel((q, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'x' } }] }) + '\n\n');
    setTimeout(() => { res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'more text' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5000, completion_tokens: 7 } }) + '\n\n'); setTimeout(() => { res.write('data: [DONE]\n\n'); res.end(); }, 100); }, 300);
  });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Long One', base_url: fm.url, cost_in: 1000, cost_out: 2000 });
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'long-one', stream: true, messages: [{ role: 'user', content: 'a'.repeat(4000) }] }, headers: { authorization: 'Bearer ' + key } });
  const rd = r.body.getReader(); await rd.read(); await rd.cancel(); // ลูกค้าตัดหลังได้ชิ้นแรก
  await Promise.all(t.ctx.pending);
  const row = t.DB.raw.prepare("SELECT tokens_in, charge FROM usage WHERE user_id=? AND src='api'").get(u.id);
  assert.ok(row, 'no usage row: the request was not billed'); assert.equal(row.tokens_in, 5000, 'not billed by the real token count'); assert.ok(row.charge > 0);
  assert.ok(t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance < 100);
  assert.equal(t.DB.raw.prepare("SELECT flag FROM usage WHERE user_id=? AND src='api'").get(u.id).flag, 'gone'); // หลังบ้านเห็นว่าลูกค้าตัดกลางทาง
  void m; fm.close();
});

test('api: /v1/messages client that disconnects is billed; a provider error mid-answer is billed for what was produced', async () => {
  const fm = await fakeModel((q, res, body) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'partial answer' } }] }) + '\n\n');
    if (body.messages?.some(m => String(m.content).includes('BREAK'))) return setTimeout(() => { res.write('data: ' + JSON.stringify({ error: { message: 'upstream exploded' } }) + '\n\n'); res.end(); }, 50);
    setTimeout(() => { res.write('data: [DONE]\n\n'); res.end(); }, 300);
  });
  const t = await makeEnv({ K: 'k' }); addModel(t.DB, { name: 'Long Two', provider: 'openai', base_url: fm.url, cost_in: 1000, cost_out: 2000 });
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const rows = () => t.DB.raw.prepare("SELECT COUNT(*) n FROM usage WHERE user_id=? AND src='api' AND flag IS NOT 'bill-out'").get(u.id).n; // แถว bill-out = ส่วนที่คิดลูกค้าของคำตอบที่พังกลางทาง
  const r = await t.call('/v1/messages', { method: 'POST', body: { model: 'long-two', max_tokens: 100, stream: true, messages: [{ role: 'user', content: 'a'.repeat(3000) }] }, headers: { 'x-api-key': key } });
  const rd = r.body.getReader(); await rd.read(); await rd.cancel(); await Promise.all(t.ctx.pending);
  assert.equal(rows(), 1, '/v1/messages disconnect not billed');
  const r2 = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'long-two', stream: true, messages: [{ role: 'user', content: 'BREAK ' + 'b'.repeat(3000) }] }, headers: { authorization: 'Bearer ' + key } });
  await r2.text(); await Promise.all(t.ctx.pending);
  assert.equal(rows(), 2, 'mid-answer provider error not billed');
  assert.ok(t.DB.raw.prepare("SELECT charge FROM usage WHERE user_id=? AND flag='bill-out'").get(u.id)?.charge > 0, 'the partial answer was charged');
  fm.close();
});

test('agent pack: Desktop Agent keys use the plan only on plans that include Agent, else the pack, else the wallet; pack is bought with the wallet', async () => {
  const fm = await fakeModel((q, res) => fm.sse(res, 'ok', { prompt_tokens: 1000, completion_tokens: 100 }));
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Ag One', base_url: fm.url, cost_in: 1000, cost_out: 2000 });
  const plus = addPlan(t.DB, { name: 'Plus', price: 349, models: [m.id] }), pro = addPlan(t.DB, { name: 'Pro', price: 790, models: [m.id] });
  t.DB.raw.prepare('UPDATE plans SET api_limit=1, limit_week=100, agent=? WHERE id=?').run(0, plus.id); t.DB.raw.prepare('UPDATE plans SET api_limit=1, limit_week=100, agent=1 WHERE id=?').run(pro.id);
  const mk = async (planId, balance) => { const u = await t.user({ balance }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(planId, Date.now() + 864e5, u.id); const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12); t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'Desktop Agent', await sha(key), key.slice(0, 14), Date.now()); return { u, key }; };
  const ask = key => t.json('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: { model: 'ag-one', messages: [{ role: 'user', content: 'hi' }] } });
  const row = uid => t.DB.raw.prepare('SELECT units, charge, pack FROM usage WHERE user_id=? ORDER BY id DESC').get(uid);
  // Pro (รวม Agent): หักลิมิตแพลน
  const a = await mk(pro.id, 0); assert.equal((await ask(a.key)).status, 200); await Promise.all(t.ctx.pending); assert.ok(row(a.u.id).units > 0 && !row(a.u.id).pack);
  // Plus ไม่มีแพ็ก ไม่มีเงิน: ใช้ลิมิตแพลนกับ Agent ไม่ได้
  const b = await mk(plus.id, 0); assert.equal((await ask(b.key)).status, 402);
  // เปิดขายแพ็ก แล้วซื้อจากเครดิต → หักแพ็ก ไม่หักลิมิต/เงิน
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('agent_pack_enabled','1'),('agent_pack_price','199'),('agent_pack_units','120')").run();
  const c = await mk(plus.id, 250);
  const buy = await t.json('/api/agent-pack', { method: 'POST', cookie: c.u.cookie }); assert.equal(buy.status, 200); assert.equal(buy.data.balance, 51);
  assert.equal((await ask(c.key)).status, 200); await Promise.all(t.ctx.pending);
  const r = row(c.u.id); assert.equal(r.units, 0); assert.ok(r.pack > 0); assert.ok(!r.charge);
  assert.ok((await t.json('/api/agent-pack', { cookie: c.u.cookie })).data.pct > 0);
  assert.equal((await t.json('/api/agent-pack', { method: 'POST', cookie: (await t.user({ balance: 10 })).cookie })).status, 402);
  fm.close();
});

test('cloud agent: starts a job in a fake container, streams events, writes changed files back and revokes the job key', async () => {
  const t = await makeEnv({ K: 'k' }); addModel(t.DB, { name: 'Claude Sonnet X', base_url: 'http://x' });
  const u = await t.user({ balance: 20 }), u2 = await t.user({ balance: 0 });
  const p = await t.json('/api/projects', { method: 'POST', cookie: u.cookie, body: { name: 'C', files: { 'a.js': 'old', 'gone.js': 'x' } } }); const pid = p.data.id ?? p.data.project?.id;
  assert.equal((await t.json('/api/cloud-agent', { method: 'POST', cookie: u.cookie, body: { project_id: pid, prompt: 'go' } })).status, 503); // ยังไม่เปิด Containers
  // เครื่องเสมือนปลอม: จำ /run แล้วตอบ events/result
  let run = null; const box = { running: false, start() { this.running = true; }, destroy() { this.running = false; }, getTcpPort: () => ({ fetch: async (url, init) => {
    const q = new URL(url);
    if (q.pathname === '/run') { run = JSON.parse(init.body); return new Response('ok'); }
    if (q.pathname === '/events') return Response.json({ status: 'done', events: [{ type: 'tool', name: 'bash', args: { command: 'npm test' } }] });
    if (q.pathname === '/result') return Response.json({ status: 'done', final: 'เสร็จ', changed: [{ path: 'a.js', content: 'new' }], deleted: ['gone.js'] });
    return new Response('', { status: 404 });
  } }) };
  const store = new Map(), state = { container: box, storage: { get: async k => store.get(k), put: async (k, v) => store.set(k, v), delete: async k => store.delete(k), setAlarm: async () => {} } };
  const obj = new t.worker.AgentBox(state, t.env);
  t.env.AGENTBOX = { idFromName: n => n, get: () => ({ fetch: (u2, init) => obj.fetch(new Request(u2, init)) }) };
  assert.equal((await t.json('/api/cloud-agent', { method: 'POST', cookie: u2.cookie, body: { project_id: pid, prompt: 'go' } })).status, 404); // โปรเจกต์คนอื่น
  assert.equal((await t.json('/api/cloud-agent', { method: 'POST', cookie: u.cookie, body: { project_id: pid, prompt: 'go' } })).status, 402); // มีแค่ Wallet: ต้องมีแพลน Pro / Cloud Add-on
  t.DB.raw.prepare('UPDATE users SET cloud_until=? WHERE id=?').run(Date.now() + 864e5, u.id);
  const r = await t.json('/api/cloud-agent', { method: 'POST', cookie: u.cookie, body: { project_id: pid, prompt: 'แก้ a.js' } }); assert.equal(r.status, 200);
  assert.equal(run.prompt, 'แก้ a.js'); assert.ok(run.key.startsWith('sk-astra-')); assert.equal(run.model, 'claude-sonnet-x'); assert.deepEqual(run.files.map(f => f.path).sort(), ['a.js', 'gone.js']);
  assert.equal((await t.json('/api/cloud-agent', { method: 'POST', cookie: u.cookie, body: { project_id: pid, prompt: 'อีก' } })).status, 429); // งานเดียวต่อคน
  await obj.alarm();
  const j = await t.json('/api/cloud-agent/' + r.data.id, { cookie: u.cookie });
  assert.equal(j.data.status, 'done'); assert.equal(j.data.events.length, 1); assert.deepEqual(j.data.changed.sort(), ['a.js', 'gone.js (ลบ)']);
  const files = Object.fromEntries(t.DB.raw.prepare('SELECT path, content FROM project_files WHERE project_id=?').all(pid).map(f => [f.path, f.content]));
  assert.deepEqual(files, { 'a.js': 'new' });
  assert.equal(t.DB.raw.prepare("SELECT revoked FROM api_keys WHERE name='Cloud Agent'").get().revoked, 1);
  assert.equal(box.running, false);
  assert.equal((await t.json('/api/cloud-agent/' + r.data.id, { cookie: u2.cookie })).status, 404);
  // ไฟล์แนบของคำสั่ง (รวมข้อความยาวที่วาง): เครื่องได้ไฟล์ใน _attached/ และรู้ว่าต้องอ่าน แต่ไม่เข้าโปรเจกต์แม้ Agent แก้หรือลบ
  const go = files => t.json('/api/cloud-agent', { method: 'POST', cookie: u.cookie, body: { project_id: pid, prompt: 'ทำตามนี้', files } }), long = 'ก'.repeat(25000);
  assert.equal((await go(Array.from({ length: 21 }, () => ({ name: 'a.txt', text: 'x' })))).status, 413); assert.equal((await go([{ name: 'a.txt', text: 'ก'.repeat(700000) }])).status, 413); assert.equal((await go([{ name: 'a.txt' }])).status, 413);
  const r2 = await go([{ name: '../ข้อความ ที่วาง.txt', text: long }, { name: 'ข้อความ-ที่วาง.txt', text: 'b' }]); assert.equal(r2.status, 200);
  assert.deepEqual(run.files.map(f => f.path).sort(), ['_attached/2-ข้อความ-ที่วาง.txt', '_attached/ข้อความ-ที่วาง.txt', 'a.js']); assert.equal(run.files.find(f => f.path === '_attached/ข้อความ-ที่วาง.txt').content, long);
  assert.match(run.prompt, /^ทำตามนี้\n\n\[ไฟล์ที่ผู้ใช้แนบ[^\n]+\]\n_attached\/ข้อความ-ที่วาง\.txt \(25,000 ตัวอักษร\)/); assert.equal((await t.json('/api/cloud-agent/' + r2.data.id, { cookie: u.cookie })).data.prompt, 'ทำตามนี้');
  const { finishJob } = await import('../src/cloud.js'); await finishJob(t.env, r2.data.id, { status: 'done', final: 'ok', changed: [{ path: 'b.js', content: 'b' }, { path: '_attached/x.txt', content: 'x' }], deleted: ['_attached/ข้อความ-ที่วาง.txt'] });
  assert.deepEqual(t.DB.raw.prepare('SELECT path FROM project_files WHERE project_id=? ORDER BY path').all(pid).map(f => f.path), ['a.js', 'b.js']); assert.equal((await t.json('/api/cloud-agent/' + r2.data.id, { cookie: u.cookie })).data.status, 'done');
});

test('connect Google: consent flow stores a sealed refresh token, adds a Google MCP row, tools call Google with a refreshed access token, disconnect revokes', async () => {
  const t = await makeEnv({ K: 'k', GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', SECRET_KEY: 'x'.repeat(40) }), u = await t.user({ balance: 5 });
  const start = await t.call('/api/google/connect', { cookie: u.cookie }); assert.equal(start.status, 302);
  const loc = new URL(start.headers.get('location')); assert.match(loc.searchParams.get('scope'), /gmail\.modify/); assert.equal(loc.searchParams.get('access_type'), 'offline');
  const gconn = start.headers.get('set-cookie').match(/gconn=([\w.]+)/)[1], state = loc.searchParams.get('state');
  const real = globalThis.fetch, seen = []; let tokenCalls = 0;
  globalThis.fetch = async (url, init = {}) => {
    const s = String(url); seen.push([s, init.headers?.authorization]);
    if (s.startsWith('https://oauth2.googleapis.com/token')) { tokenCalls++; const b = new URLSearchParams(init.body); return Response.json(b.get('grant_type') === 'authorization_code' ? { access_token: 'acc1', refresh_token: 'ref1', expires_in: -100, id_token: 'x.' + btoa(JSON.stringify({ email: 'me@gmail.com' })) + '.y' } : { access_token: 'acc2', expires_in: 3600 }); }
    if (s.includes('gmail.googleapis.com') && s.includes('/messages?')) return Response.json({ messages: [{ id: 'm1' }] });
    if (s.includes('gmail.googleapis.com') && s.includes('/messages/m1')) return Response.json({ snippet: 'hi', payload: { headers: [{ name: 'Subject', value: 'Hello' }, { name: 'From', value: 'a@b.c' }] } });
    if (s.startsWith('https://oauth2.googleapis.com/revoke')) return new Response('');
    return real(url, init);
  };
  try {
    // คุกกี้ผิดคน/ผิด state = ไม่เชื่อม
    const other = await t.user();
    const bad = await t.call(`/api/oauth/google/callback?state=${state}&code=c`, { cookie: `${other.cookie}; gconn=${gconn}` }); assert.match(bad.headers.get('location'), /google=/);
    assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM mcp_servers').get().n, 0);
    const cb = await t.call(`/api/oauth/google/callback?state=${state}&code=c`, { cookie: `${u.cookie}; gconn=${gconn}` });
    assert.match(cb.headers.get('location'), /google=ok&mcp_on=\d+/);
    const link = t.DB.raw.prepare('SELECT * FROM google_links WHERE user_id=?').get(u.id); assert.ok(link && !link.refresh_enc.includes('ref1')); // เก็บแบบเข้ารหัส
    const mcp = (await t.json('/api/mcp', { cookie: u.cookie })).data.find(x => x.name.startsWith('Google')); assert.ok(mcp.tools.includes('gmail_search'));
    assert.equal((await t.json('/api/google', { cookie: u.cookie })).data.connected, true);
    // เรียกผ่าน /v1/mcp (ทางที่ Agent ในแอป/คลาวด์ใช้) → access token หมดอายุ จึง refresh ก่อน
    const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
    t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'Desktop Agent', await sha(key), key.slice(0, 14), Date.now());
    const r = await t.json('/v1/mcp/call', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: { name: `rmcp_${mcp.id}_gmail_search`, args: { query: 'newer_than:1d' } } });
    assert.match(r.data.text, /Hello/); assert.equal(tokenCalls, 2); assert.ok(seen.some(([s, a]) => s.includes('gmail') && a === 'Bearer acc2'));
    assert.equal((await t.json('/api/google', { method: 'DELETE', cookie: u.cookie })).status, 200);
    assert.ok(seen.some(([s]) => s.startsWith('https://oauth2.googleapis.com/revoke')));
    assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM mcp_servers WHERE url='astra://google'").get().n, 0);
  } finally { globalThis.fetch = real; }
});

test('/v1 after reading everything in parallel: rate-limit counter, blocked words, price markup and the daily wallet cap still apply', async () => {
  const { t, u, v1, bal } = await setup();
  t.DB.raw.prepare('UPDATE users SET plan_id=NULL WHERE id=?').run(u.id); // ไม่ใช่สมาชิก: จ่ายราคาขาย (ส่วนบวก price_markup มีผล)
  const a = await v1('/v1/chat/completions', msg), b = await v1('/v1/chat/completions', msg);
  assert.equal(a.h.get('x-ratelimit-remaining-requests'), '59'); assert.equal(b.h.get('x-ratelimit-remaining-requests'), '58');
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('block_words','badword')").run();
  const blocked = await v1('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: 'a BadWord here' }] });
  assert.equal(blocked.status, 400);
  t.DB.raw.prepare("DELETE FROM settings WHERE key='block_words'").run();
  const c0 = bal(); await v1('/v1/chat/completions', msg); const plain = c0 - bal();
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('price_markup','100')").run();
  const c1 = bal(); await v1('/v1/chat/completions', msg); const marked = c1 - bal();
  assert.ok(marked > plain * 1.4, `markup raises the charge: ${plain} → ${marked}`); // ส่วนบวกใช้กับราคาที่ไม่ได้ตั้งเอง (ผลเท่ากับโค้ดก่อนปรับ)
  t.DB.raw.prepare('UPDATE users SET wallet_day_cap=0.000001').run();
  const capped = await v1('/v1/chat/completions', msg);
  assert.equal(capped.status, 429); assert.match(capped.d.error.message, /Daily credit limit/);
});

test('desktop Agent on a plan without Agent: the error says Agent is not in the plan (not "model not included"); normal chat key on the same plan works', async () => {
  const { t, fm, m, u, v1 } = await setup({ balance: 0 });
  const plan = t.DB.raw.prepare('SELECT plan_id FROM users WHERE id=?').get(u.id).plan_id;
  t.DB.raw.prepare('INSERT INTO plan_models (plan_id,model_id) VALUES (?,?)').run(plan, m.id); t.DB.raw.prepare('UPDATE plans SET agent=0, api_limit=1, limit_4h=1e6, limit_week=1e6 WHERE id=?').run(plan);
  const ak = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'Desktop Agent (PC)', await sha(ak), ak.slice(0, 14), Date.now());
  const body = { model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] };
  const r = await v1('/v1/chat/completions', body, ak);
  assert.equal(r.status, 402); assert.match(JSON.stringify(r.d), /Agent mode/); assert.doesNotMatch(JSON.stringify(r.d), /does not include this model/);
  assert.equal((await v1('/v1/chat/completions', body)).status, 200, 'a normal key uses the plan');
  fm.close();
});

test('wallet slots: streamed requests that fail before any answer free their slot (no "too many wallet-billed requests" after retries)', async () => {
  const { t, fm, raw } = await setup();
  const bad = await fakeModel((q, res) => { res.writeHead(402, { 'content-type': 'application/json' }); res.end('{"error":{"message":"insufficient credit"}}'); });
  addModel(t.DB, { name: 'Broke One', base_url: bad.url });
  for (let i = 0; i < 3; i++) { const r = await raw('/v1/chat/completions', { model: 'broke-one', stream: true, messages: [{ role: 'user', content: 'hi' }] }); assert.equal(r.status, 200); assert.match(r.text, /paused for a short time/); }
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM rate WHERE key LIKE 'walletlock:%'").get().n, 0, 'every failed request released its wallet slot');
  const ok = await raw('/v1/chat/completions', { model: 'chat-one', stream: true, messages: [{ role: 'user', content: 'hi' }] });
  assert.match(ok.text, /hello/); bad.close(); fm.close();
});

test('/v1 refuses a model the moment it is disabled or hidden (the model list is read fresh for every call)', async () => {
  const { t, fm, m, raw } = await setup(), ask = () => raw('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] });
  assert.equal((await ask()).status, 200);
  const before = fm.hits.length;
  t.DB.raw.prepare('UPDATE models SET active=0 WHERE id=?').run(m.id);
  const off = await ask(); assert.equal(off.status, 404); assert.match(off.json().error.message, /has been retired/);
  t.DB.raw.prepare('UPDATE models SET active=1, public=0 WHERE id=?').run(m.id);
  assert.equal((await ask()).status, 404);
  assert.equal((await raw('/v1/messages', { model: 'chat-one', max_tokens: 5, messages: [{ role: 'user', content: 'hi' }] })).status, 404);
  assert.equal(fm.hits.length, before); // หลังปิดไม่มีคำขอไปถึงผู้ให้บริการเลย
  fm.close();
});

test('/v1 watchdog: a model that never answers is cut at first_token_s and the fallback answers (stream and non-stream)', async () => {
  const hang = await fakeModel(() => { /* ไม่ตอบเลย */ });
  const good = await fakeModel((q, res) => good.sse(res, 'from backup'));
  const t = await makeEnv({ K: 'k' });
  const backup = addModel(t.DB, { name: 'Backup', base_url: good.url });
  const main = addModel(t.DB, { name: 'Main', base_url: hang.url, fallback_id: backup.id });
  t.DB.raw.prepare('UPDATE models SET first_token_s=0.3, cost_in=10 WHERE id=?').run(main.id);
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const raw = async body => { const r = await t.call('/v1/chat/completions', { method: 'POST', body, headers: { authorization: 'Bearer ' + key } }); const text = await r.text(); await Promise.all(t.ctx.pending); return { status: r.status, text }; };
  const t0 = Date.now(), r = await raw({ model: 'main', messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(r.status, 200); const j = JSON.parse(r.text); assert.equal(j.choices[0].message.content, 'from backup'); assert.deepEqual(j.astra_fallback, { requested: 'main', answered_by: 'backup' });
  assert.ok(Date.now() - t0 < 5000);
  const s = await raw({ model: 'main', stream: true, messages: [{ role: 'user', content: 'hi' }] });
  const cs = s.text.split('\n').filter(l => l.startsWith('data: {')).map(l => JSON.parse(l.slice(6)));
  assert.deepEqual(cs[0].astra_fallback, { requested: 'main', answered_by: 'backup' }); assert.equal(cs.map(x => x.choices?.[0]?.delta?.content || '').join(''), 'from backup');
  // รอบที่ตัดทิ้งเพราะหมดเวลา: บันทึกต้นทุน input ไว้ (ผู้ให้บริการคิดเงินเราแล้ว) แต่ไม่หักลิมิต/ไม่คิดเงินลูกค้า
  const lost = t.DB.raw.prepare("SELECT * FROM usage WHERE model_id=? AND flag='lost'").all(main.id);
  assert.ok(lost.length >= 2, 'one row per cut attempt: ' + lost.length); assert.ok(lost.every(x => x.cost > 0 && x.units === 0 && x.src === 'system' && !x.charge && x.tokens_in > 0));
  hang.close(); good.close();
});

test('/v1: an upstream that ends at the length limit with nothing (Pure channel dropped a cut write_file) goes to the fallback, without retrying the same model', async () => {
  let hits = 0;
  const empty = await fakeModel((q, res) => { hits++; res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write(': ping\n\n'); res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'length' }], usage: { prompt_tokens: 50, completion_tokens: 1 } }) + '\n\n'); res.end('data: [DONE]\n\n'); });
  const good = await fakeModel((q, res) => good.sse(res, 'from backup'));
  const t = await makeEnv({ K: 'k' });
  const backup = addModel(t.DB, { name: 'Backup', base_url: good.url }), main = addModel(t.DB, { name: 'Main', base_url: empty.url, fallback_id: backup.id });
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const raw = async body => { const r = await t.call('/v1/chat/completions', { method: 'POST', body, headers: { authorization: 'Bearer ' + key } }); const text = await r.text(); await Promise.all(t.ctx.pending); return { status: r.status, text }; };
  try {
    const s = await raw({ model: 'main', stream: true, messages: [{ role: 'user', content: 'hi' }] });
    const cs = s.text.split('\n').filter(l => l.startsWith('data: {')).map(l => JSON.parse(l.slice(6)));
    assert.equal(cs.map(x => x.choices?.[0]?.delta?.content || '').join(''), 'from backup');
    assert.deepEqual(cs[0].astra_fallback, { requested: 'main', answered_by: 'backup' });
    assert.equal(hits, 1, 'no self-heal retry on the same model');
    const r = await raw({ model: 'main', messages: [{ role: 'user', content: 'hi' }] });
    assert.equal(JSON.parse(r.text).choices[0].message.content, 'from backup'); assert.equal(hits, 2);
  } finally { empty.close(); good.close(); }
  const { UPSTREAM_REFUSAL } = await import('../src/ai.js');
  assert.ok(UPSTREAM_REFUSAL.test("This request was blocked as it seems to violate Anthropic's Terms of Service restrictions"));
});

test('/v1 stream sends keepalive pings while the model is slow', async () => {
  const fm = await fakeModel((q, res) => setTimeout(() => fm.sse(res, 'hello'), 250));
  const t = await makeEnv({ K: 'k', SSE_PING_MS: '40' }); addModel(t.DB, { name: 'Slow One', base_url: fm.url });
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'slow-one', stream: true, messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } });
  const text = await r.text(); await Promise.all(t.ctx.pending);
  assert.match(text, /^: ping$/m); assert.match(text, /hello/); assert.match(text, /data: \[DONE\]\s*$/);
  fm.close();
});

test('context guard: a very long agent history gets old tool results trimmed before the model (OpenCode with a 1M context setting)', async () => {
  const { fm, v1 } = await setup({ balance: 1000 }), big = 'L'.repeat(60000), messages = [{ role: 'user', content: 'fix the bot' }];
  for (let i = 0; i < 14; i++) messages.push({ role: 'assistant', content: '', tool_calls: [{ id: 'c' + i, type: 'function', function: { name: 'read', arguments: '{}' } }] }, { role: 'tool', tool_call_id: 'c' + i, content: big });
  messages.push({ role: 'user', content: 'go on' });
  const r = await v1('/v1/chat/completions', { model: 'chat-one', messages }); assert.equal(r.status, 200);
  const sent = globalThis.__lastBody.messages.filter(m => m.role === 'tool');
  assert.ok(sent[0].content.startsWith('[old]') && sent[0].content.length < 2500, 'old result trimmed');
  assert.equal(sent.at(-1).content, big, 'recent results stay whole');
  fm.close();
});

test('/v1/plugins: an agent saves skills and commands for its user, reads them back, replaces by name; secrets refused', async () => {
  const { t, v1, u } = await setup();
  const body = { name: 'team-review', title: 'รีวิวทีม', skills: [{ name: 'review', content: 'check nulls' }], commands: [{ name: 'weekly', text: 'สรุปงาน' }] };
  assert.equal((await v1('/v1/plugins', body)).status, 403, 'an ordinary key cannot plant plugins'); assert.equal((await v1('/v1/mcp/tools')).status, 403);
  t.DB.raw.exec("UPDATE api_keys SET name='Desktop Agent'");
  const r = await v1('/v1/plugins', body); assert.equal(r.status, 200); assert.equal(r.d.skills, 1);
  const g = await v1('/v1/plugins'); assert.equal(g.d.plugins[0].name, 'team-review'); assert.equal(g.d.plugins[0].commands[0].name, 'weekly');
  await v1('/v1/plugins', { ...body, skills: [{ name: 'review2', content: 'v2' }] });
  assert.deepEqual(t.DB.raw.prepare("SELECT name FROM skills WHERE user_id=? AND plugin='ai:team-review' AND as_text=0").all(u.id).map(x => x.name), ['review2']);
  assert.equal((await v1('/v1/plugins', { name: 'leak', title: 'x', skills: [{ name: 'a', content: 'token ghp_abcdefghijklmnopqrstuvwxyz123456' }] })).status, 400);
  assert.equal((await v1('/v1/plugins', { name: 'Bad Name', skills: [{ name: 'a', content: 'b' }] })).status, 400);
});

test('reference images: /v1/images/edits (JSON or multipart) sends the pictures to the provider edits endpoint; generations without refs stays text-only', async () => {
  const { fm, v1, key, t } = await setup({ balance: 100 });
  const png = 'data:image/png;base64,' + Buffer.from('fakepng').toString('base64');
  const png2 = 'data:image/png;base64,' + Buffer.from('fakepng2').toString('base64');
  const r = await v1('/v1/images/edits', { model: 'pic-one', prompt: 'make it blue', images: [png, png2, png] });
  assert.equal(r.status, 200); assert.ok(r.d.data[0].b64_json);
  assert.match(globalThis.__imgHit.url, /\/images\/edits$/); assert.equal((globalThis.__imgHit.raw.match(/name="image\[\]"/g) || []).length, 2, 'two different refs, duplicate dropped'); assert.match(globalThis.__imgHit.raw, /make it blue/);
  assert.equal((await v1('/v1/images/edits', { model: 'pic-one', prompt: 'x' })).status, 400, 'edits needs at least one image');
  const fd = new FormData(); fd.append('model', 'pic-one'); fd.append('prompt', 'cat in hat'); fd.append('image', new Blob([Buffer.from('fakejpg')], { type: 'image/jpeg' }), 'a.jpg');
  const mr = await t.call('/v1/images/edits', { method: 'POST', rawBody: fd, headers: { authorization: 'Bearer ' + key } }); await Promise.all(t.ctx.pending);
  assert.equal(mr.status, 200); assert.match(globalThis.__imgHit.raw, /cat in hat/); assert.match(globalThis.__imgHit.raw, /name="image"/);
  const g = await v1('/v1/images/generations', { model: 'pic-one', prompt: 'a dog' }); assert.equal(g.status, 200); assert.match(globalThis.__imgHit.url, /\/images\/generations$/);
  fm.close();
});

test('a large generated image (over 300KB) still comes back to API callers as b64_json, not an internal link', async () => {
  const { fm, v1 } = await setup({ balance: 100 }); globalThis.__bigImg = true;
  try { const r = await v1('/v1/images/generations', { model: 'pic-one', prompt: 'big' }); assert.equal(r.status, 200); assert.ok(r.d.data[0].b64_json.length > 300000); }
  finally { globalThis.__bigImg = false; fm.close(); }
});

test('DeepSeek thinking: reasoning_content of earlier tool rounds is sent back upstream (only for DeepSeek-style models)', async () => {
  const { t, m, v1 } = await setup();
  const conv = { model: 'chat-one', messages: [{ role: 'user', content: 'fix it' }, { role: 'assistant', content: null, reasoning_content: 'I should read a.js first', tool_calls: [{ id: 'c1', type: 'function', function: { name: 'read_file', arguments: '{"path":"a.js"}' } }] }, { role: 'tool', tool_call_id: 'c1', content: 'x=1' }] };
  await v1('/v1/chat/completions', conv);
  assert.equal(globalThis.__lastBody.messages.find(x => x.role === 'assistant').reasoning_content, undefined, 'not sent to other providers');
  t.DB.raw.prepare("UPDATE models SET effort='deepseek' WHERE id=?").run(m.id);
  await v1('/v1/chat/completions', conv);
  assert.equal(globalThis.__lastBody.messages.find(x => x.role === 'assistant').reasoning_content, 'I should read a.js first');
});

test('Anthropic thinking: blocks with signature from a client (Claude Code) are kept; adaptive thinking maps to an effort', async () => {
  const { anthropicToChat } = await import('../src/api.js');
  const o = anthropicToChat({ model: 'm', thinking: { type: 'adaptive' }, output_config: { effort: 'max' }, messages: [{ role: 'user', content: 'go' }, { role: 'assistant', content: [{ type: 'thinking', thinking: 'plan it', signature: 'S1' }, { type: 'tool_use', id: 't1', name: 'read', input: {} }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] }] });
  const a = o.messages.find(m => m.role === 'assistant');
  assert.equal(a.reasoning_content, 'plan it'); assert.equal(a.reasoning_signature, 'S1'); assert.equal(o.reasoning_effort, 'max');
});

test('Anthropic /v1/messages to an Anthropic upstream sends the client messages as-is (thinking in every turn, documents, client cache_control) and still bills', async () => {
  const seen = [];
  const fm = await fakeModel((q, res, body) => {
    seen.push(body); res.writeHead(200, { 'content-type': 'text/event-stream' });
    const ev = (n, d) => res.write(`event: ${n}\ndata: ${JSON.stringify({ type: n, ...d })}\n\n`);
    ev('message_start', { message: { usage: { input_tokens: 100, cache_read_input_tokens: 900 } } });
    ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
    ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'ok' } });
    ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 5 } }); ev('message_stop', {}); res.end();
  });
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Claude Pass', provider: 'anthropic', base_url: fm.url, cost_in: 1000, cost_out: 2000 });
  const u = await t.user({ balance: 100 }), plan = addPlan(t.DB, { name: 'Paid', price: 100 }); t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const messages = [
    { role: 'user', content: [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: 'JVBERi0=' } }, { type: 'text', text: 'read this', cache_control: { type: 'ephemeral' } }] },
    { role: 'assistant', content: [{ type: 'thinking', thinking: 'plan A', signature: 'sigA' }, { type: 'text', text: 'done A' }] },
    { role: 'user', content: [{ type: 'text', text: 'next', cache_control: { type: 'ephemeral' } }] },
  ];
  const tools = [{ name: 'get_time', description: 'd', input_schema: { type: 'object', properties: {} }, cache_control: { type: 'ephemeral' } }];
  const r = await t.call('/v1/messages', { method: 'POST', body: { model: 'claude-pass', max_tokens: 50, system: [{ type: 'text', text: 'sys', cache_control: { type: 'ephemeral' } }], tools, messages }, headers: { 'x-api-key': key } });
  const text = await r.text(); await Promise.all(t.ctx.pending);
  assert.equal(r.status, 200, text);
  const up = seen[0];
  assert.deepEqual(up.messages[1].content[0], { type: 'thinking', thinking: 'plan A', signature: 'sigA' }, 'thinking of a turn without tools is kept');
  assert.equal(up.messages[0].content[0].type, 'document', 'document block kept');
  assert.deepEqual(up.messages[2].content[0].cache_control, { type: 'ephemeral' }, 'client cache_control kept');
  const marks = JSON.stringify(up).match(/cache_control/g).length; assert.ok(marks <= 4, 'never more than 4 cache breakpoints, got ' + marks);
  assert.equal(up.tools[0].name, 'get_time');
  assert.ok(t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance < 100 || t.DB.raw.prepare('SELECT COUNT(*) n FROM usage WHERE user_id=?').get(u.id).n > 0, 'still billed/metered');
  const go = await t.call('/v1/messages', { method: 'POST', body: { model: 'claude-pass', max_tokens: 50, messages: messages.slice(0, 2) }, headers: { 'x-api-key': key } }); await go.text(); await Promise.all(t.ctx.pending); // จบด้วยข้อความของ AI: ต้นทาง Claude ไม่รับ จึงต่อท้ายให้
  assert.equal(go.status, 200); assert.equal(seen.at(-1).messages.length, 3); assert.equal(seen.at(-1).messages.at(-1).role, 'user'); assert.match(JSON.stringify(seen.at(-1).messages.at(-1).content), /Continue from where/); assert.equal(seen.at(-1).messages[1].content[0].signature, 'sigA');
  fm.close();
});

test('TikTok Auto endpoints: paid plan only; flow from admin settings; reports stored without query strings', async () => {
  const { t, fm, v1 } = await setup();
  assert.equal((await v1('/v1/tiktok/allowed')).d.ok, true);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('tiktok_flow', ?)").run(JSON.stringify({ version: 5, post: [{ text: '^Publish$' }] }));
  assert.equal((await v1('/v1/tiktok/flow')).d.flow.version, 5);
  const r = await v1('/v1/tiktok/report', { step: 'product', msg: 'ไม่เจอสินค้า', url: 'https://www.tiktok.com/tiktokstudio/upload?token=secret', shot: 'iVBORw0KGgo=', app: '0.14.0', flow: 5 });
  assert.equal(r.status, 200);
  const row = t.DB.raw.prepare('SELECT step,url,flow FROM tiktok_reports').get();
  assert.equal(row.step, 'product'); assert.equal(row.url, 'https://www.tiktok.com/tiktokstudio/upload'); assert.equal(row.flow, 5);
  t.DB.raw.exec("UPDATE plans SET price=0");
  assert.equal((await v1('/v1/tiktok/report', { step: 'x' })).status >= 400, true, 'free plan blocked');
  fm.close();
});

test('DeepSeek DSML tool calls written as text are turned into real tool_calls for API clients (stream and non-stream)', async () => {
  const dsml = 'ok.\n<｜DSML｜function_calls>\n<｜DSML｜invoke name="get_time">\n<｜DSML｜parameter name="tz" string="true">Asia/Bangkok</｜DSML｜parameter>\n<｜DSML｜parameter name="n" string="false">3</｜DSML｜parameter>\n</｜DSML｜invoke>\n</｜DSML｜function_calls>';
  const fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' });
    for (let i = 0; i < dsml.length; i += 7) res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: dsml.slice(i, i + 7) } }] }) + '\n\n'); // ตัดเป็นชิ้นเล็ก: แท็กถูกตัดข้ามชิ้น
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); res.end('data: [DONE]\n\n'); });
  const t = await makeEnv({ K: 'k' }); addModel(t.DB, { name: 'DS Abl', base_url: fm.url });
  const u = await t.user({ balance: 100 }), plan = addPlan(t.DB, { name: 'Paid', price: 100 }); t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12); t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const tools = [{ type: 'function', function: { name: 'get_time', parameters: { type: 'object', properties: { tz: { type: 'string' }, n: { type: 'number' } } } } }];
  const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'ds-abl', tools, messages: [{ role: 'user', content: 'time?' }] }, headers: { authorization: 'Bearer ' + key } });
  const d = await r.json(); await Promise.all(t.ctx.pending);
  const msg = d.choices[0].message;
  assert.equal(d.choices[0].finish_reason, 'tool_calls'); assert.equal(msg.tool_calls[0].function.name, 'get_time');
  assert.deepEqual(JSON.parse(msg.tool_calls[0].function.arguments), { tz: 'Asia/Bangkok', n: 3 });
  assert.doesNotMatch(msg.content || '', /DSML/); assert.match(msg.content || '', /^ok\./);
  const s = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'ds-abl', stream: true, tools, messages: [{ role: 'user', content: 'time?' }] }, headers: { authorization: 'Bearer ' + key } });
  const txt = await s.text(); await Promise.all(t.ctx.pending);
  assert.doesNotMatch(txt, /DSML/); assert.match(txt, /"name":"get_time"/); assert.match(txt, /"finish_reason":"tool_calls"/);
  fm.close();
});

test('Gemini printing "**Web Search**(q)" as text is returned to API clients as a web_search tool call', async () => {
  const fm = await fakeModel((q, res) => fm.sse(res, '**Web Search**(Next.js latest version)\n\n'));
  const t = await makeEnv({ K: 'k' }); addModel(t.DB, { name: 'Gemini 3.8 Flash', api_model: 'gemini-3.8-flash', base_url: fm.url });
  const u = await t.user({ balance: 100 }), plan = addPlan(t.DB, { name: 'Paid', price: 100 }); t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12); t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const tools = [{ type: 'function', function: { name: 'web_search', parameters: { type: 'object', properties: { query: { type: 'string' } } } } }];
  const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'gemini-3.8-flash', tools, messages: [{ role: 'user', content: 'latest next.js?' }] }, headers: { authorization: 'Bearer ' + key } });
  const d = await r.json(); await Promise.all(t.ctx.pending);
  assert.equal(d.choices[0].finish_reason, 'tool_calls'); assert.deepEqual(JSON.parse(d.choices[0].message.tool_calls[0].function.arguments), { query: 'Next.js latest version' });
  assert.doesNotMatch(d.choices[0].message.content || '', /Web Search/);
  fm.close();
});

test('/v1/usage/summary: CLI and Desktop read the same /usage data with an API key', async () => {
  const { v1, fm } = await setup();
  const r = await v1('/v1/usage/summary?range=30'); assert.equal(r.status, 200);
  assert.equal(r.d.range, '30'); assert.ok(r.d.overview && r.d.models && r.d.quotas); assert.equal(r.d.overview.heat.length, 182);
  fm.close();
});

test('/v1 image sent to a model that cannot read images goes straight to a vision fallback; no vision fallback = clear 400', async () => {
  const hits = [];
  const blind = await fakeModel((q, res) => { hits.push('blind'); blind.sse(res, 'blind'); });
  const eye = await fakeModel((q, res) => { hits.push('eye'); eye.sse(res, 'pelican'); });
  const t = await makeEnv({ K: 'k' });
  const vis = addModel(t.DB, { name: 'Eye', base_url: eye.url });
  t.DB.raw.prepare('UPDATE models SET vision=1 WHERE id=?').run(vis.id);
  const main = addModel(t.DB, { name: 'Blind', base_url: blind.url, fallback_id: vis.id });
  const lone = addModel(t.DB, { name: 'Lone', base_url: blind.url, api_model: 'lone-only' });
  t.DB.raw.prepare('UPDATE models SET vision=0 WHERE id IN (?,?)').run(main.id, lone.id);
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const raw = async body => { const r = await t.call('/v1/chat/completions', { method: 'POST', body, headers: { authorization: 'Bearer ' + key } }); const text = await r.text(); await Promise.all(t.ctx.pending); return { status: r.status, text }; };
  const content = [{ type: 'text', text: 'what is it' }, { type: 'image_url', image_url: { url: 'data:image/png;base64,iVBORw0KGgo=' } }];
  const r = await raw({ model: 'blind', messages: [{ role: 'user', content }] });
  assert.equal(r.status, 200); const j = JSON.parse(r.text);
  assert.equal(j.choices[0].message.content, 'pelican'); assert.deepEqual(j.astra_fallback, { requested: 'blind', answered_by: 'eye' }); assert.deepEqual(hits, ['eye']);
  const no = await raw({ model: 'lone', messages: [{ role: 'user', content }] });
  assert.equal(no.status, 400); assert.match(no.text, /images|รูปภาพ/);
  blind.close(); eye.close();
});

test('healable: 429 and timeouts skip same-model retries when a fallback exists; hard 4xx never retried', async () => {
  const { healable } = await import('../src/api.js');
  assert.equal(healable('upstream 429: {"type":"rate_limit_error"}', { fallback_id: 54 }), false);
  assert.equal(healable('no response from the model within 180 s', { fallback_id: 54 }), false);
  assert.equal(healable('upstream 429: busy', { fallback_id: null }), true);
  assert.equal(healable('no response from the model within 180 s', {}), true);
  assert.equal(healable('upstream 502: bad gateway', { fallback_id: 54 }), true);
  assert.equal(healable('upstream 413: too large', {}), false);
  const gate = 'upstream 503: {"type":"error","error":{"type":"service_unavailable","message":"The gateway received an invalid response from its backend. Please try again shortly.","code":"bad_gateway"}}'; assert.equal(healable(gate, { fallback_id: 54 }), false); assert.equal(healable(gate, {}), true);
  assert.equal(healable('upstream 503: down', { fallback_id: 54 }), true); assert.equal(healable('upstream 503: down', { fallback_id: 54 }, true), false); assert.equal(healable('upstream 502: bad gateway', { fallback_id: 54 }, true), true);
});

test('/v1: a new release that is down at the provider hands over to its previous release on the same channel after one round; other backups still wait for the same-model retries', async () => {
  let down = 0; const fm = await fakeModel((q, res, b) => { if (b.model !== 'm-new') return fm.sse(res, 'from ' + b.model); down++; res.writeHead(503, { 'content-type': 'application/json', 'retry-after': '0.01' }); res.end('{"error":{"type":"service_unavailable"}}'); });
  const t = await makeEnv({ K: 'k' }), same = { base_url: fm.url, cost_in: 1, cost_out: 4 };
  const old = addModel(t.DB, { name: 'Flash 1017 (backup)', api_model: 'm-old', ...same }), dear = addModel(t.DB, { name: 'Dear', api_model: 'm-dear', base_url: fm.url, cost_in: 2, cost_out: 8 });
  addModel(t.DB, { name: 'Flash 1214', api_model: 'm-new', fallback_id: old.id, ...same }); addModel(t.DB, { name: 'Flash X', api_model: 'm-new', fallback_id: dear.id, ...same });
  t.DB.raw.prepare('UPDATE models SET public=0 WHERE id=?').run(old.id); // ตัวสำรองซ่อนจากลูกค้า แต่ตอบแทนได้
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const ask = async (model, content = 'hi', stream = false) => { const n = down, r = await t.call('/v1/chat/completions', { method: 'POST', body: { model, stream, messages: [{ role: 'user', content }] }, headers: { authorization: 'Bearer ' + key } }), text = await r.text(); await Promise.all(t.ctx.pending); return { status: r.status, text, tries: down - n }; };
  try {
    const a = await ask('flash-1214'), j = JSON.parse(a.text); assert.equal(a.status, 200); assert.equal(j.choices[0].message.content, 'from m-old'); assert.deepEqual(j.astra_fallback, { requested: 'flash-1214', answered_by: 'flash-1017-backup' }); assert.equal(a.tries, 4, 'one round of busy retries, then the previous release');
    const b = await ask('flash-1214', 'hi', true); assert.match(b.text, /from m-old/); assert.equal(b.tries, 4);
    const c = await ask('flash-x'); assert.match(c.text, /from m-dear/); assert.equal(c.tries, 12, 'a dearer backup: the same model is retried first');
    assert.equal((await ask('flash-1017-backup')).status, 404, 'the hidden backup cannot be called by name');
  } finally { fm.close(); }
});

test('/v1 model id typed loosely (capitals, spaces, underscores) still finds the model', async () => {
  const { v1, fm } = await setup();
  for (const id of ['Chat One', 'CHAT_ONE', 'chat-one']) { const r = await v1('/v1/chat/completions', { model: id, messages: [{ role: 'user', content: 'hi' }] }); assert.equal(r.status, 200, id); }
  const bad = await v1('/v1/chat/completions', { model: 'chat two', messages: [{ role: 'user', content: 'hi' }] }); assert.equal(bad.status, 404);
  fm.close();
});

test('/v1 model id without the dot (OpenBot rejects dots: chat-6-2-one / chat-62-one) still finds "Chat 6.2 One"', async () => {
  const t = await makeEnv({ K: 'k' }), fm = await fakeModel((q, res) => fm.sse(res, 'hello'));
  addModel(t.DB, { name: 'Chat 6.2 One', base_url: fm.url, cost_in: 1000, cost_out: 2000 });
  const u = await t.user({ balance: 100 }), key = (await t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'k' } })).data.key;
  const call = model => t.call('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: { model, messages: [{ role: 'user', content: 'hi' }] } });
  try {
    for (const id of ['chat-6.2-one', 'chat-6-2-one', 'chat-62-one']) assert.equal((await call(id)).status, 200, id);
    assert.equal((await call('chat-63-one')).status, 404);
  } finally { fm.close(); }
});

test('noagent tag: picker hides tagged models in Agent mode and the warning says Agent uses another model', async () => {
  const fs = await import('node:fs'), app = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'), chatJs = fs.readFileSync(new URL('../public/chat.js', import.meta.url), 'utf8');
  const noAgent = eval(app.match(/const noAgent = (m => [^;]+);/)[1]);
  assert.equal(noAgent({ cats: 'code,noagent' }), true); assert.equal(noAgent({ cats: 'code' }), false); assert.equal(noAgent({}), false);
  assert.match(app, /pickOrder\(me\.models, cur\)\.filter\(m => !\(which === '#model' && typeof agentOn === 'function' && agentOn\(\) && noAgent\(m\)\)\)/);
  assert.match(chatJs, /agentOn\(\) && noAgent\(curModel\(\)\)/);
});

test('Kyber Cloud Add-on: Plus buys with Wallet, gets Kyber Cloud and every chat model in the plan; Pro cannot double-buy', async () => {
  const t = await makeEnv({ K: 'k' });
  const sonnet = addModel(t.DB, { name: 'Claude Sonnet 5.5', base_url: 'http://x' }), ds = addModel(t.DB, { name: 'DeepSeek X', base_url: 'http://x' });
  const img = addModel(t.DB, { name: 'Pic', provider: 'image', base_url: 'http://x' });
  const plus = addPlan(t.DB, { name: 'Plus', models: [ds.id, img.id] }), pro = addPlan(t.DB, { name: 'Pro', models: [ds.id] }); t.DB.raw.prepare('UPDATE plans SET cowork=1 WHERE id=?').run(pro.id);
  const u = await t.user({ balance: 250 }), p = await t.user({ balance: 500 });
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plus.id, Date.now() + 864e5, u.id);
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(pro.id, Date.now() + 864e5, p.id);
  assert.equal((await t.json('/api/me', { cookie: u.cookie })).data.plan.cowork, false);
  const info = (await t.json('/api/cloud-addon', { cookie: u.cookie })).data; assert.equal(info.price, 199); assert.equal(info.inPlan, false); assert.equal(info.until, null);
  assert.equal((await t.json('/api/cowork', { method: 'POST', cookie: u.cookie, body: { prompt: 'x' } })).status, 402);
  const r = await t.json('/api/cloud-addon', { method: 'POST', cookie: u.cookie }); assert.equal(r.status, 200); assert.equal(r.data.balance, 51);
  assert.ok(r.data.until > Date.now() + 29 * 864e5);
  assert.equal(t.DB.raw.prepare("SELECT amount FROM wallet_tx WHERE user_id=? AND kind='cloudaddon'").get(u.id).amount, -199);
  const me = (await t.json('/api/me', { cookie: u.cookie })).data; assert.equal(me.plan.cowork, true); assert.ok(me.plan.cloud_addon);
  assert.equal((await t.json('/api/cloud-addon', { method: 'POST', cookie: u.cookie })).status, 402, 'Wallet ไม่พอซื้อซ้ำ');
  const names = (await t.json('/api/cowork/models', { cookie: u.cookie })).data.map(m => m.name);
  assert.deepEqual(names, ['Claude Sonnet 5.5', 'DeepSeek X'], 'ตัวหลักขึ้นก่อน ตามด้วยทุกโมเดลแชตในแพลน · ไม่มีโมเดลสร้างรูป');
  assert.equal((await t.json('/api/cloud-addon', { method: 'POST', cookie: p.cookie })).status, 400, 'Pro รวมอยู่แล้ว');
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('cloud_addon_on','0')").run();
  assert.equal((await t.json('/api/cloud-addon', { method: 'POST', cookie: u.cookie })).status, 403);
});
