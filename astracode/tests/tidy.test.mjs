// คำขอที่ GPT Fast (โมเดล 41/42) ตอบ 400 แต่โมเดลอื่นรับได้ (ทดสอบของจริง 6 ธ.ค.): ชื่อเครื่องมือมีจุด · ผลเครื่องมือไม่มีการเรียกนำ · เรียกเครื่องมือแล้วไม่มีผล
// + Uncen X ที่ย้ายตัวอักษรท้ายความคิดมาไว้หน้าคำตอบ ("rBoth…") + รูปแบบคำขอแบบย่อใน error 400
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, fakeModel, sha } from './helpers.mjs';
import { tidyMsgs, tidyToolNames, strayLead } from '../src/ai.js';
import { reqShape } from '../src/api.js';

const call = (id, name = 'f') => ({ id, type: 'function', function: { name, arguments: '{}' } });

test('tidyMsgs: orphan tool results become user text, missing results get a placeholder, mismatched ids pair up', () => {
  const out = tidyMsgs([
    { role: 'user', content: 'hi' },
    { role: 'tool', tool_call_id: 'zz', content: 'old output' }, // ไม่มีการเรียกนำหน้า
    { role: 'assistant', content: null, tool_calls: [call('c1'), call('c2')] },
    { role: 'tool', tool_call_id: 'c1', content: 'one' }, // c2 ไม่มีผล
    { role: 'user', content: 'next' },
    { role: 'assistant', content: null, tool_calls: [call('c3')] },
    { role: 'tool', tool_call_id: 'other', content: 'three' }, // id ไม่ตรง
  ]);
  assert.deepEqual(out.map(x => x.role), ['user', 'user', 'assistant', 'tool', 'tool', 'user', 'assistant', 'tool']);
  assert.match(out[1].content, /\[tool result zz\]\nold output/);
  assert.deepEqual([out[3].tool_call_id, out[4].tool_call_id, out[4].content], ['c1', 'c2', '(no result)']);
  assert.equal(out[7].tool_call_id, 'c3'); assert.equal(out[7].content, 'three');
  const plain = [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }, { role: 'assistant', content: 'a' }, { role: 'user', content: 'u2' }];
  assert.deepEqual(tidyMsgs(plain), plain, 'normal conversations are left alone');
});

test('tidyToolNames: names with dots or over 64 characters get safe names that map back', () => {
  const long = 'mcp__' + 'x'.repeat(80);
  const { fwd, back } = tidyToolNames([{ function: { name: 'mcp.server.read' } }, { function: { name: long } }, { function: { name: 'ok_name' } }]);
  assert.equal(fwd.get('mcp.server.read'), 'mcp_server_read'); assert.equal(back.get('mcp_server_read'), 'mcp.server.read');
  assert.ok(/^[a-zA-Z0-9_-]{1,64}$/.test(fwd.get(long)));
  assert.ok(!fwd.has('ok_name'));
  const clash = tidyToolNames([{ function: { name: 'a.b' } }, { function: { name: 'a_b' } }]);
  assert.notEqual(clash.fwd.get('a.b'), 'a_b', 'never renames onto a name the client already uses');
});

test('strayLead: drops the one stray letter only before a capitalised word', () => {
  assert.equal(strayLead('rBoth images'), 'Both images');
  assert.equal(strayLead('tThe color'), 'The color');
  for (const keep of ['iPhone 17 is', 'eBay sells', 'ok then', 'Hello', 'xY', 'สวัสดี']) assert.equal(strayLead(keep), keep);
});

test('reqShape: short request outline without any message text', () => {
  const s = reqShape([{ role: 'user', content: 'secret words' }, { role: 'assistant', content: null, tool_calls: [call('a')] }, { role: 'tool', tool_call_id: 'a', content: 'x' }, { role: 'user', content: [{ type: 'text', text: 'y' }, { type: 'image_url', image_url: { url: 'data:' } }] }], [{}, {}], 8000);
  assert.equal(s, '[m4 u2 a1 tc1 t1 img1 tools2 mt8000 0k]');
  assert.ok(!s.includes('secret'));
});

test('/v1 with a strict OpenAI-style upstream: dotted tool names and broken tool history still get an answer with the original tool name', async () => {
  const seen = [];
  const fm = await fakeModel((q, res, body) => {
    seen.push(body);
    const bad = (body.tools || []).some(t => !/^[a-zA-Z0-9_-]{1,64}$/.test(t.function.name));
    const ids = new Set(), ok = body.messages.every((x, i) => { // แบบ GPT: ผลเครื่องมือต้องตามการเรียก · การเรียกต้องมีผลครบ
      if (x.role === 'assistant' && x.tool_calls) { x.tool_calls.forEach(c => ids.add(c.id)); const next = body.messages.slice(i + 1); return x.tool_calls.every(c => next.some(y => y.role === 'tool' && y.tool_call_id === c.id)); }
      return x.role !== 'tool' || ids.has(x.tool_call_id);
    });
    if (bad || !ok) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ error: { message: 'The request is invalid for this endpoint.', code: 'invalid_request' } })); }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_9', type: 'function', function: { name: body.tools[0].function.name, arguments: '{"q":1}' } }] } }] }) + '\n\n');
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n');
    res.end('data: [DONE]\n\n');
  });
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Strict One', base_url: fm.url });
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  try {
    const r = await t.call('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: {
      model: 'strict-one', tools: [{ type: 'function', function: { name: 'mcp.files.read', parameters: { type: 'object', properties: {} } } }],
      messages: [{ role: 'user', content: 'go' }, { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'mcp.files.read', arguments: '{}' } }] }, { role: 'user', content: 'again' }, { role: 'tool', tool_call_id: 'gone', content: 'late' }] } });
    const d = await r.json(); await Promise.all(t.ctx.pending);
    assert.equal(r.status, 200, JSON.stringify(d).slice(0, 300));
    assert.equal(d.choices[0].message.tool_calls[0].function.name, 'mcp.files.read', 'client sees its own tool name');
    assert.equal(seen.at(-1).tools[0].function.name, 'mcp_files_read');
    assert.equal(seen.at(-1).messages.find(x => x.tool_calls).tool_calls[0].function.name, 'mcp_files_read', 'history uses the same safe name');
  } finally { fm.close(); }
});

test('upstream 400 on /v1 is logged with the request outline (no message text)', async () => {
  const fm = await fakeModel((q, res) => { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'The request is invalid for this endpoint.' } })); });
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Bad One', base_url: fm.url });
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  try {
    const r = await t.call('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: { model: 'bad-one', max_tokens: 500, messages: [{ role: 'user', content: 'private text' }] } });
    await r.text(); await Promise.all(t.ctx.pending);
    assert.equal(r.status, 400);
    const ev = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='error' ORDER BY id DESC").get().detail;
    assert.match(ev, /^api: \[m1 u1 a0 tc0 t0 mt500 0k\] upstream 400/);
    assert.ok(!ev.includes('private text'));
  } finally { fm.close(); }
});

test('channel that rejects extra fields (400 unsupported_parameter): thinking is dropped, the answer comes back, and later requests skip it', async () => {
  const fm = await fakeModel((q, res, body) => {
    if (body.thinking || 'enable_thinking' in body) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'One or more request parameters are not supported on this endpoint. Remove unsupported fields and retry.', code: 'unsupported_parameter' } })); }
    fm.sse(res, 'OK');
  });
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Kimi Like', base_url: fm.url, effort: 'kimi' });
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  try {
    const ask = async () => { const r = await t.call('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: { model: 'kimi-like', messages: [{ role: 'user', content: 'hi' }] } }); const d = await r.json(); await Promise.all(t.ctx.pending); return { r, d }; };
    const a = await ask();
    assert.equal(a.r.status, 200, JSON.stringify(a.d).slice(0, 300));
    assert.equal(a.d.choices[0].message.content, 'OK');
    assert.equal(fm.hits.length, 2, 'one failed try, one retry without the extra fields');
    assert.ok(!('thinking' in fm.hits[1].body));
    const b = await ask();
    assert.equal(b.r.status, 200);
    assert.equal(fm.hits.length, 3, 'the model is remembered: no failed try the second time');
  } finally { fm.close(); }
});
