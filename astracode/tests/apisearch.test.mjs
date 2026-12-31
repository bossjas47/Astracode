// ค้นเว็บของ Kyber ในโปรแกรมที่ต่อด้วย API key: WebSearch ของ Claude Code (/v1/messages) และ MCP ที่ /v1/mcp
import test from 'node:test'; import assert from 'node:assert/strict';
import { fakeWeb, makeEnv, makeIndex } from './helpers.mjs';
import { docRow } from '../src/searchbot.js';

const page = (t, b) => `<!doctype html><html lang="en"><head><title>${t}</title></head><body><main><h1>${t}</h1>${b}</main></body></html>`;
const long = s => (s + ' is explained here with one short example for people who write code. ').repeat(12);
async function world(o = {}) {
  const x = await makeIndex(), hosts = ['docs.lib-zz.dev', 'blog.other-zz.com'];
  await x.call('seed', { hosts: hosts.map(name => ({ name, kind: 'code', w: .9, cap: 50 })), ver: 'v1' });
  const pages = { 'https://docs.lib-zz.dev/retry': ['Zebrafetch retry option', long('The retry option of zebrafetch takes a number, default 3')], 'https://blog.other-zz.com/zebra': ['Zebrafetch retry tips', long('Our notes on the zebrafetch retry option')] };
  await x.call('bulk', { docs: Object.entries(pages).map(([url, [title, text]]) => ({ host: new URL(url).hostname, ...docRow(url, { title, text, kind: 'code' }) })) });
  const t = await makeEnv({ SEARCHIDX: x.ns, ...o }), u = await t.user({ balance: 10 }), { data: k } = await t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'laptop' } });
  const web = fakeWeb(Object.fromEntries(Object.entries(pages).map(([url, [title, text]]) => [url, page(title, `<p>${text}</p>`)])));
  return { t, k: k.key, web, post: (path, body, h = {}) => t.call(path, { method: 'POST', headers: { authorization: 'Bearer ' + k.key, ...h }, body }) };
}
const claude = (query, o = {}) => ({ model: 'any-model', max_tokens: 4000, stream: true, system: [{ type: 'text', text: 'You are an assistant for performing a web search tool use' }], messages: [{ role: 'user', content: [{ type: 'text', text: 'Perform a web search for the query: ' + query }] }], tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 8, ...o }] });
const events = s => s.trim().split('\n\n').map(e => JSON.parse(e.split('\ndata: ')[1]));

test('Claude Code web search is answered by our own search: no model, no charge, the shape it expects', async () => {
  const w = await world();
  try {
    const r = await w.post('/v1/messages', claude('zebrafetch retry option')); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/event-stream/);
    const ev = events(await r.text()), starts = ev.filter(e => e.type === 'content_block_start').map(e => e.content_block);
    assert.deepEqual([ev[0].type, ev.at(-2).type, ev.at(-1).type], ['message_start', 'message_delta', 'message_stop']); assert.equal(ev.at(-2).delta.stop_reason, 'end_turn');
    assert.deepEqual(starts.map(s => s.type), ['server_tool_use', 'web_search_tool_result', 'text']); assert.equal(starts[0].id, starts[1].tool_use_id);
    assert.equal(JSON.parse(ev.find(e => e.delta?.type === 'input_json_delta').delta.partial_json).query, 'zebrafetch retry option');
    assert.ok(starts[1].content.some(x => x.type === 'web_search_result' && x.url === 'https://docs.lib-zz.dev/retry' && x.title)); assert.match(ev.find(e => e.delta?.type === 'text_delta').delta.text, /takes a number, default 3/);
    assert.equal(w.t.DB.raw.prepare('SELECT count(*) n FROM usage').get().n, 0); assert.equal(w.t.DB.raw.prepare("SELECT src FROM tool_usage WHERE kind='search'").get().src, 'api');
    const only = await (await w.post('/v1/messages', { ...claude('zebrafetch retry option', { allowed_domains: ['other-zz.com'] }), stream: false })).json();
    assert.deepEqual(only.content[1].content.map(x => x.url), ['https://blog.other-zz.com/zebra']); assert.equal(only.usage.server_tool_use.web_search_requests, 1);
    const not = await (await w.post('/v1/messages', { ...claude('zebrafetch retry option', { blocked_domains: ['blog.other-zz.com'] }), stream: false })).json(); assert.ok(not.content[1].content.length && not.content[1].content.every(x => !/other-zz/.test(x.url)));
  } finally { w.web.end(); }
});

test('Claude Code web search: needs a key, has an hourly limit, and an ordinary question with a search tool still goes to the model', async () => {
  const w = await world();
  try {
    const bad = await w.t.call('/v1/messages', { method: 'POST', headers: { authorization: 'Bearer nope' }, body: claude('x') }); assert.equal(bad.status, 401); assert.equal((await bad.json()).error.type, 'authentication_error');
    const { claudeSearch } = await import('../src/apisearch.js');
    assert.equal(claudeSearch({ ...claude('x'), messages: [{ role: 'user', content: 'hello' }] }), null); assert.equal(claudeSearch({ ...claude('x'), tools: [...claude('x').tools, { name: 'Bash', input_schema: {} }] }), null); assert.equal(claudeSearch({ messages: [] }), null);
    const { SEARCH_HOUR } = await import('../src/apisearch.js'), { limited } = await import('../src/core.js'), kid = w.t.DB.raw.prepare('SELECT id FROM api_keys').get().id; for (let i = 0; i < SEARCH_HOUR; i++) await limited(w.t.env, 'vws:' + kid, SEARCH_HOUR, 3600e3);
    const full = await (await w.post('/v1/messages', { ...claude('zebrafetch'), stream: false })).json(); assert.deepEqual(full.content[1].content, []); assert.match(full.content[2].text, /limit reached: 60 searches an hour/);
  } finally { w.web.end(); }
});

test('MCP at /v1/mcp: hello, tool list, search and reading a page with the Kyber key', async () => {
  const w = await world(), rpc = async (method, params, id = 1) => { const r = await w.post('/v1/mcp', { jsonrpc: '2.0', ...(id == null ? {} : { id }), method, params }); return { status: r.status, d: r.status === 202 ? null : await r.json() }; };
  try {
    const hi = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } }); assert.equal(hi.d.result.protocolVersion, '2025-06-18'); assert.equal(hi.d.result.serverInfo.name, 'kyber');
    assert.notEqual((await rpc('initialize', { protocolVersion: '1999-01-01' })).d.result.protocolVersion, '1999-01-01'); assert.equal((await rpc('notifications/initialized', {}, null)).status, 202); assert.deepEqual((await rpc('ping')).d.result, {});
    const { tools } = (await rpc('tools/list')).d.result; assert.deepEqual(tools.map(x => x.name), ['web_search', 'web_fetch', 'check_package', 'find_fix', 'version_docs', 'check_security', 'code_map', 'site_errors', 'check_sources', 'webhook_box', 'tools_3d']); // ไม่มีเบราว์เซอร์และไม่ได้เปิดที่ปรึกษา: ไม่มีเครื่องมือที่ต้องใช้สองอย่างนั้น
    assert.ok(tools.every(x => x.inputSchema.type === 'object' && x.annotations.readOnlyHint === (x.name !== 'webhook_box') && x.description.length < 620));
    const s = (await rpc('tools/call', { name: 'web_search', arguments: { query: 'zebrafetch retry option' } })).d.result; assert.equal(s.isError, false); assert.match(s.content[0].text, /https:\/\/docs\.lib-zz\.dev\/retry\n[\s\S]*default 3/);
    const f = (await rpc('tools/call', { name: 'web_fetch', arguments: { url: 'https://docs.lib-zz.dev/retry' } })).d.result; assert.equal(f.isError, false); assert.match(f.content[0].text, /default 3/);
    assert.equal((await rpc('tools/call', { name: 'web_fetch', arguments: { url: 'http://127.0.0.1/x' } })).d.result.isError, true); assert.equal((await rpc('tools/call', { name: 'web_search', arguments: {} })).d.result.isError, true);
    assert.equal((await rpc('tools/call', { name: 'rm' })).d.error.code, -32602); assert.equal((await rpc('nope')).d.error.code, -32601);
    assert.equal((await w.t.call('/v1/mcp', { headers: { authorization: 'Bearer ' + w.k } })).status, 405); assert.equal((await w.t.call('/v1/mcp', { method: 'POST', body: { jsonrpc: '2.0', id: 1, method: 'ping' } })).status, 401);
    const many = await (await w.post('/v1/mcp', [{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/x' }, { jsonrpc: '2.0', id: 2, method: 'ping' }])).json(); assert.deepEqual(many.map(x => x.id), [1, 2]);
  } finally { w.web.end(); }
});

test('MCP: see_page returns pictures, check_package answers, and ask_advisor is there only when the address asks for it, billed to the key', async () => {
  const { addModel, fakeModel } = await import('./helpers.mjs'), fm = await fakeModel((q, res, b) => { const content = /refuse/.test(JSON.stringify(b.messages)) || /silent first/.test(JSON.stringify(b.messages)) && b.model !== 'other' ? '' : 'Use one transaction.', usage = { prompt_tokens: 4000, completion_tokens: 500 }; if (!b.stream) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }], usage })); } res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end(`data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: 'stop' }], usage })}\n\ndata: [DONE]\n\n`); });
  const pic = Buffer.from('jpeg').toString('base64'), v = o => ({ url: 'https://shop-zz.dev/', status: 200, load: 900, errs: [], bad: [], pic, title: 'Zub', text: 'Hi', tall: 800, h: 800, wide: 390, w: 390, n: 3, kb: 9, ...o }), BROWSER = { script: async () => new Response(JSON.stringify({ success: true, result: [v({ view: 'pc' }), v({ view: 'phone' })] }), { headers: { 'cf-browser-session-id': 's', 'x-browser-ms-used': '900' } }), closeSession: async () => {} };
  const w = await world({ K: 'k', BROWSER }), rpc = async (path, method, params) => (await (await w.post(path, { jsonrpc: '2.0', id: 1, method, params })).json()).result, names = async path => (await rpc(path, 'tools/list')).tools.map(x => x.name); w.web.end();
  const small = addModel(w.t.DB, { name: 'Small One', base_url: fm.url }), big = addModel(w.t.DB, { name: 'Test Astra', base_url: fm.url, cost_in: 50, cost_out: 250 }), astra = addModel(w.t.DB, { name: 'Chat 9 Opus', base_url: fm.url, cost_in: 50, cost_out: 250 }); addModel(w.t.DB, { name: 'Test Opus Uncen', base_url: fm.url });
  const seen = await rpc('/v1/mcp', 'tools/call', { name: 'see_page', arguments: { url: 'https://shop-zz.dev' } }); assert.equal(seen.isError, false); assert.deepEqual(seen.content.map(c => c.type), ['text', 'image', 'image']); assert.deepEqual([seen.content[1].data, seen.content[1].mimeType], [pic, 'image/jpeg']);
  assert.match((await rpc('/v1/mcp', 'tools/call', { name: 'check_package', arguments: { packages: ['fs'] } })).content[0].text, /npm fs/);
  assert.ok(!(await names('/v1/mcp')).includes('ask_advisor')); assert.ok(!(await names('/v1/mcp?advisor=0')).includes('ask_advisor')); assert.equal(fm.hits.length, 0); assert.equal((await (await w.post('/v1/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'ask_advisor', arguments: { question: 'x' } } })).json()).error.code, -32602, 'cannot be called when it is not on');
  assert.ok((await names('/v1/mcp?advisor=1')).includes('ask_advisor')); const said = async (path, q = 'Lock or index?') => rpc(path, 'tools/call', { name: 'ask_advisor', arguments: { question: q, context: 'let a = 1' } }), a = await said('/v1/mcp?advisor=1'); assert.equal(a.isError, false, a.content[0].text); assert.match(a.content[0].text, /Advice from Test Astra:\nUse one transaction\./); assert.match(JSON.stringify(fm.hits[0].body.messages), /let a = 1[\s\S]*Lock or index\?/);
  await Promise.all(w.t.ctx.pending); const db = w.t.DB.raw, row = db.prepare('SELECT model_id, charge FROM usage').get(); assert.equal(row.model_id, big.id); assert.ok(row.charge > 0); assert.ok(db.prepare('SELECT balance FROM users').get().balance < 10); assert.match((await said('/v1/mcp?advisor=chat-9-opus')).content[0].text, /Chat 9 Opus/); assert.match((await said('/v1/mcp?advisor=small-one')).content[0].text, /Test Astra:/, 'a weak model is not taken'); assert.match((await said('/v1/mcp?advisor=test-opus-uncen')).content[0].text, /Test Astra:/);
  const none = await said('/v1/mcp?advisor=1', 'refuse'); assert.equal(none.isError, true); assert.match(none.content[0].text, /gave no answer/); assert.ok(small.id && astra.id);
  db.prepare("UPDATE models SET key_name='K2', api_model='other' WHERE id=?").run(astra.id); w.t.env.K2 = 'k2'; const other = await said('/v1/mcp?advisor=1', 'silent first'); assert.match(other.content[0].text, /Advice from Chat 9 Opus:/, 'a strong model of another provider answers when the first one is silent'); assert.equal(fm.hits.at(-1).body.model, 'other');
  db.prepare("INSERT INTO events (kind,model_id,created_at) VALUES ('advmute',?,?),('advmute',?,?)").run(big.id, Date.now(), big.id, Date.now()); const n0 = fm.hits.length; assert.match((await rpc('/v1/mcp?advisor=1', 'tools/list')).tools.find(x => x.name === 'ask_advisor').description, /Chat 9 Opus/); assert.match((await said('/v1/mcp?advisor=1', 'silent first')).content[0].text, /Advice from Chat 9 Opus:/); assert.ok(fm.hits.slice(n0).every(h => h.body.model === 'other'), 'after three silences in an hour the other one is asked at once');
  db.prepare("UPDATE api_keys SET models='small-one'").run(); assert.ok(!(await names('/v1/mcp?advisor=1')).includes('ask_advisor'), 'a key limited to other models cannot ask');
  db.prepare("UPDATE api_keys SET models=''").run(); db.prepare('UPDATE users SET balance=0').run(); const n = fm.hits.length, poor = await w.post('/v1/mcp?advisor=1', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'ask_advisor', arguments: { question: 'x', context: 'y' } } }); assert.ok(poor.status >= 400); assert.match(await poor.text(), /Not enough credit/); assert.equal(fm.hits.length, n);
});

test('Codex: tools of the customer\'s MCP servers reach the model as single functions and come back in their group', async () => {
  const { addModel, fakeModel } = await import('./helpers.mjs'), long = 'a_tool_with_a_name_that_is_much_longer_than_most_programs_allow_for_one_function'; let n = 0;
  const fm = await fakeModel((q, res, b) => {
    const call = b.tools?.map(t => t.function.name).filter(x => /^mcp__/.test(x))[n++ % 2], tc = [{ index: 0, id: 'call_' + n, type: 'function', function: { name: call, arguments: '{"a":1}' } }];
    if (!b.stream) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ choices: [{ message: { content: null, tool_calls: tc }, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 5, completion_tokens: 5 } })); }
    res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const d of [{ choices: [{ index: 0, delta: { tool_calls: tc } }] }, { choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 5, completion_tokens: 5 } }]) res.write('data: ' + JSON.stringify(d) + '\n\n'); res.end('data: [DONE]\n\n');
  });
  const w = await world({ K: 'k' }), fn = name => ({ type: 'function', name, description: name, parameters: { type: 'object', properties: { a: { type: 'number' } } } }); w.web.end(); addModel(w.t.DB, { name: 'Chat One', base_url: fm.url });
  const tools = [fn('exec_command'), { type: 'namespace', name: 'multi_agent_v1', tools: [fn('spawn_agent')] }, { type: 'namespace', name: 'mcp__my-db', description: 'x', tools: [fn('query'), fn(long)] }, { type: 'web_search' }], ask = (o = {}) => w.post('/v1/responses', { model: 'chat-one', input: 'hi', tools, ...o });
  try {
    const a = (await (await ask()).json()).output.find(o => o.type === 'function_call'); assert.deepEqual([a.name, a.namespace, a.arguments], ['query', 'mcp__my-db', '{"a":1}']);
    const sent = fm.hits.at(-1).body.tools.map(t => t.function.name); assert.deepEqual(sent.slice(0, 2), ['exec_command', 'mcp__my-db__query']); assert.equal(sent.length, 3, 'the groups Codex brings itself stay out'); assert.ok(sent[2].length <= 64 && /^mcp__my-db__a_tool/.test(sent[2]));
    const ev = (await (await ask({ stream: true })).text()).split('\n\n').filter(x => x.includes('data: {')).map(x => JSON.parse(x.split('data: ')[1])), done = ev.find(e => e.type === 'response.output_item.done').item; assert.deepEqual([done.name, done.namespace], [long, 'mcp__my-db']);
    await ask({ input: [{ role: 'user', content: 'hi' }, { type: 'function_call', call_id: 'c1', name: long, namespace: 'mcp__my-db', arguments: '{}' }, { type: 'function_call_output', call_id: 'c1', output: 'ok' }] }); assert.equal(fm.hits.at(-1).body.messages.at(-2).tool_calls[0].function.name, sent[2], 'the same name as in the tool list');
  } finally { fm.close(); }
});

test('Codex: tools that come inside the input (names Codex knows itself) reach the model, and the raw-text tool comes back as Codex expects', async () => {
  const { addModel, fakeModel } = await import('./helpers.mjs'), js = 'text(await tools.exec_command({cmd:"ls -a"}))\n';
  const fm = await fakeModel((q, res, b) => {
    const last = b.messages.at(-1).content, wait = last === 'wait', a = JSON.stringify(wait ? { cell_id: 1 } : { input: js }), tc = { index: 0, id: 'call_1', type: 'function', function: { name: wait ? 'wait' : 'exec', arguments: a } };
    if (!b.stream) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ choices: [{ message: { content: null, tool_calls: [tc] }, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 5, completion_tokens: 5 } })); }
    res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const d of [{ choices: [{ index: 0, delta: { tool_calls: [{ ...tc, function: { name: tc.function.name, arguments: a.slice(0, 9) } }] } }] }, { choices: [{ index: 0, delta: { tool_calls: [{ index: 0, function: { arguments: a.slice(9) } }] } }] }, { choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 5, completion_tokens: 5 } }]) res.write('data: ' + JSON.stringify(d) + '\n\n'); res.end('data: [DONE]\n\n');
  });
  const w = await world({ K: 'k' }), fn = name => ({ type: 'function', name, description: name, parameters: { type: 'object', properties: {} } }); w.web.end(); addModel(w.t.DB, { name: 'Chat One', base_url: fm.url });
  const kit = { type: 'additional_tools', role: 'developer', tools: [{ type: 'namespace', name: 'functions', tools: [{ type: 'custom', name: 'exec', description: 'Run JavaScript', format: { type: 'grammar' } }, fn('wait')] }, { type: 'namespace', name: 'collaboration', tools: [fn('spawn_agent')] }, { type: 'namespace', name: 'mcp__db', tools: [fn('query')] }] };
  const ask = (text, o = {}, more = []) => w.post('/v1/responses', { model: 'chat-one', input: [kit, { role: 'user', content: [{ type: 'input_text', text: 'hi' }] }, ...more, { role: 'user', content: text }], tool_choice: 'auto', ...o });
  try {
    const a = (await (await ask('go')).json()).output[0]; assert.deepEqual([a.type, a.name, a.input, a.call_id], ['custom_tool_call', 'exec', js, 'call_1']);
    const sent = fm.hits.at(-1).body; assert.deepEqual(sent.tools.map(t => t.function.name), ['exec', 'wait', 'mcp__db__query']); assert.deepEqual(sent.tools[0].function.parameters.required, ['input']);
    const ev = (await (await ask('go', { stream: true })).text()).split('\n\n').filter(x => x.includes('data: {')).map(x => JSON.parse(x.split('data: ')[1]));
    assert.equal(ev.find(e => e.type === 'response.output_item.done').item.input, js); assert.equal(ev.find(e => e.type === 'response.custom_tool_call_input.done').input, js); assert.equal(ev.at(-1).response.output[0].type, 'custom_tool_call');
    const f = (await (await ask('wait')).json()).output[0]; assert.deepEqual([f.type, f.name, f.arguments], ['function_call', 'wait', '{"cell_id":1}']);
    await ask('go', {}, [{ type: 'custom_tool_call', call_id: 'c9', name: 'exec', input: js }, { type: 'custom_tool_call_output', call_id: 'c9', output: [{ type: 'input_text', text: 'Output:\n' }, { type: 'input_text', text: '{"exit_code":0}' }] }]);
    const ms = fm.hits.at(-1).body.messages, i = ms.findIndex(m => m.tool_calls); assert.deepEqual(JSON.parse(ms[i].tool_calls[0].function.arguments), { input: js }); assert.equal(ms[i + 1].role, 'tool'); assert.equal(ms[i + 1].content, 'Output:\n\n{"exit_code":0}', 'plain text, not JSON inside JSON');
  } finally { fm.close(); }
});

test('models.sys_role: the system text goes out in the role the provider can cache, "user" only for Codex, and stays "system" everywhere else', async () => {
  const { addModel, fakeModel } = await import('./helpers.mjs');
  const fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 5 } })); });
  const w = await world({ K: 'k' }); w.web.end(); const a = addModel(w.t.DB, { name: 'Chat One', base_url: fm.url }), ask = async codex => { await (await w.post('/v1/chat/completions', { model: 'chat-one', messages: [{ role: 'system', content: 'Be brief.' }, { role: 'user', content: 'hi' }] }, codex ? { 'user-agent': 'codex_cli_rs/1.0' } : {})).text(); return fm.hits.at(-1).body.messages[0]; };
  try {
    const now = await ask(); assert.equal(now.role, 'system');
    // 'user' gives the system text no more weight than the person's own message: only for Codex, never for a customer's own app
    for (const [role, codex, sent] of [['developer', false, 'developer'], ['user', false, 'system'], ['user', true, 'user'], ['assistant', true, 'system'], [null, true, 'system']]) {
      w.t.DB.raw.prepare('UPDATE models SET sys_role=? WHERE id=?').run(role, a.id);
      const got = await ask(codex); assert.equal(got.role, sent, role + ' ' + codex); assert.equal(got.content, now.content, 'the same text');
    }
  } finally { fm.close(); }
});
