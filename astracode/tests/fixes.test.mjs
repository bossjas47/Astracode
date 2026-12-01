import { webcrypto } from 'node:crypto';
globalThis.crypto ??= webcrypto;
import test from 'node:test';
import assert from 'node:assert/strict';

test('derToRaw: rejects non-DER and oversized (>32 byte) integers safely', async () => {
  const { derToRaw } = await import('../src/passkey.js');
  assert.equal(derToRaw(new Uint8Array([0x00, 0x01])), null);
  assert.equal(derToRaw(new Uint8Array([0x30, 0x24, 0x02, 0x22, ...Array(34).fill(1)])), null);
  const r = new Uint8Array(32).fill(7), s = new Uint8Array(32).fill(9);
  const valid = new Uint8Array([0x30, 68, 0x02, 32, ...r, 0x02, 32, ...s]);
  const raw = derToRaw(valid);
  assert.equal(raw?.length, 64);
  assert.equal(raw[0], 7);
  assert.equal(raw[32], 9);
});

test('anthropicToChat + callModel: preserves system blocks and places up to 4 cache_control breakpoints', async () => {
  const { anthropicToChat } = await import('../src/api.js');
  const { callModel } = await import('../src/ai.js');
  const chat = anthropicToChat({
    model: 'claude-opus-5.5-eco',
    system: [
      { type: 'text', text: 'Static rules', cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Dynamic clock: 15:46' },
    ],
    messages: [{ role: 'user', content: 'hello' }],
  });
  assert.equal(chat._sys_blocks?.length, 2);
  assert.ok(chat._sys_blocks[0].cache_control);
  assert.equal(chat._sys_blocks[1].cache_control, undefined);

  const origFetch = globalThis.fetch;
  let sent = null;
  globalThis.fetch = async (_u, init) => {
    sent = JSON.parse(init.body);
    return new Response('data: {"type":"message_start","message":{"usage":{"input_tokens":5,"cache_read_input_tokens":500,"cache_creation_input_tokens":0}}}\n\ndata: {"type":"message_stop"}\n\n', { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  try {
    const m = { provider: 'anthropic', api_model: 'claude-opus-5.5-eco', base_url: 'https://mock.local', key_name: 'K' };
    const msgs = [
      { role: 'user', content: 'm1' },
      { role: 'assistant', content: 'a1' },
      { role: 'user', content: 'm2' },
      { role: 'assistant', content: 'a2' },
      { role: 'user', content: [{ type: 'text', text: 'm3' }, { type: 'text', text: '   ' }] },
    ];
    const tools = [{ type: 'function', function: { name: 'read_file', description: 'read', parameters: { type: 'object' } } }];
    for await (const _ of callModel({ K: 'k' }, m, msgs, { system: 'Static\nDynamic', systemBlocks: chat._sys_blocks, tools, cacheTtl: '1h' })) {}
  } finally { globalThis.fetch = origFetch; }

  const countCc = o => !o || typeof o !== 'object' ? 0 : (o.cache_control ? 1 : 0) + Object.values(o).reduce((a, v) => a + countCc(v), 0);
  assert.equal(countCc(sent), 4);
  assert.equal(sent.tools[0].cache_control?.ttl, '1h');
  assert.ok(sent.system[0].cache_control);
  assert.equal(sent.system[1].cache_control, undefined);
  assert.ok(sent.messages[2].content[0].cache_control);
  assert.ok(sent.messages[4].content[0].cache_control, 'skips trailing whitespace-only text block');
  assert.equal(sent.messages[4].content[1].cache_control, undefined);
});

test('chat: a model that ends its turn with thinking only gets one nudge and the user sees a real answer (Uncen Abliterated empty replies)', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs');
  let n = 0;
  const fm = await fakeModel((req, res, body) => {
    n++; res.writeHead(200, { 'content-type': 'text/event-stream' });
    if (n === 1) res.write('data: ' + JSON.stringify({ choices: [{ delta: { reasoning_content: 'I should read the files first. Let me list them.' } }] }) + '\n\n');
    else { assert.match(JSON.stringify(body.messages.at(-1)), /ended after thinking/); res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'คำตอบจริง' } }] }) + '\n\n'); }
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); res.write('data: [DONE]\n\n'); res.end();
  });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Abl', base_url: fm.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6 });
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ตรวจแล้วผลเป็นยังไง', model_id: m.id } }));
  assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /คำตอบจริง/); assert.equal(n, 2);
  fm.close();
});

test('bell: automatic model switches in the last 24h are shown, grouped per pair, only to that user', async () => {
  const { makeEnv } = await import('./helpers.mjs');
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const u = await t.user(), other = await t.user(), now = Date.now();
  const ev = (uid, ago) => t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('fallback',1,?,?)").run(JSON.stringify({ from: 'DeepSeek 4.1 Uncen Abliterated', to: 'DeepSeek 4.1 Flash Uncen Ultra', to_id: 2, why: 'x', src: 'api', user: uid }), now - ago);
  ev(u.id, 60e3); ev(u.id, 120e3); ev(other.id, 60e3); ev(u.id, 2 * 864e5);
  const n = (await t.json('/api/notifications', { cookie: u.cookie })).data.filter(x => /สลับไปใช้/.test(x.text));
  assert.equal(n.length, 1); assert.match(n[0].text, /Abliterated ไม่พร้อมใช้งานชั่วคราว ระบบสลับไปใช้ DeepSeek 4.1 Flash Uncen Ultra ให้อัตโนมัติ 2 ครั้งใน 24 ชม\. \(ผ่าน API\)/);
});

test('chat system prompt: tools/date/Kyber facts for normal models; Uncen models keep the original prompt untouched', async () => {
  const { chatSystem, SYSTEM } = await import('../src/core.js');
  const now = Date.UTC(2026, 10, 30, 18, 0); // 1 ธ.ค. 01:00 เวลาไทย
  const n = chatSystem({ name: 'Claude Opus 5.5 Pure', cats: 'code' }, { tools: true, now });
  assert.doesNotMatch(n, /You have no tools/); assert.match(n, /Use the tools you are given/); assert.match(n, /Today is Tuesday 2026-12-01 \(Thailand time\)/); assert.match(n, /Token packs/);
  assert.match(chatSystem({ name: 'GLM 5.4' }, { tools: false, now }), /You have no tools/);
  assert.equal(chatSystem({ name: 'DeepSeek 4.1 Uncen Abliterated', cats: 'uncen' }, { tools: true, now }), SYSTEM);
  assert.equal(chatSystem({ name: 'X', cats: 'general,uncen' }, { tools: true, now }), SYSTEM);
});

test('Gemini writing "**Web Search**(query)" as text becomes a real web_search call', async () => {
  const { SEARCH_TEXT_RE } = await import('../src/ai.js');
  assert.equal('**Web Search**(ราคาทองวันนี้ สมาคมค้าทองคำ)\n\n'.match(SEARCH_TEXT_RE)[1], 'ราคาทองวันนี้ สมาคมค้าทองคำ');
  assert.equal('ราคาทองวันนี้ 40,000 บาท'.match(SEARCH_TEXT_RE), null);
});

test('DeepSeek thinking + tools: client dropped reasoning → thinking off for that round (no upstream 400); a 400 "must be passed back" retries with thinking off', async () => {
  const { callModel } = await import('../src/ai.js');
  const origFetch = globalThis.fetch, sent = [];
  const ok = 'data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n';
  const m = { id: 9001, provider: 'openai', effort: 'deepseek', api_model: 'deepseek-v4-pro', base_url: 'https://mock.local', key_name: 'K' };
  const tc = [{ id: 'c1', type: 'function', function: { name: 'read_file', arguments: '{}' } }];
  const tools = [{ type: 'function', function: { name: 'read_file', parameters: { type: 'object' } } }];
  try {
    globalThis.fetch = async (_u, init) => { sent.push(JSON.parse(init.body)); return new Response(ok, { status: 200 }); };
    const lost = [{ role: 'user', content: 'go' }, { role: 'assistant', content: null, tool_calls: tc }, { role: 'tool', tool_call_id: 'c1', content: 'x' }];
    for await (const _ of callModel({ K: 'k' }, m, lost, { tools, effort: 'high' })) {}
    assert.equal(sent[0].thinking.type, 'disabled'); assert.equal(sent[0].reasoning_effort, undefined);
    const kept = [{ role: 'user', content: 'go' }, { role: 'assistant', content: null, tool_calls: tc, reasoning_content: 'plan' }, { role: 'tool', tool_call_id: 'c1', content: 'x' }];
    for await (const _ of callModel({ K: 'k' }, m, kept, { tools, effort: 'high' })) {}
    assert.equal(sent[1].thinking.type, 'enabled'); assert.equal(sent[1].messages[2].reasoning_content, 'plan');
    sent.length = 0; let n = 0;
    globalThis.fetch = async (_u, init) => { sent.push(JSON.parse(init.body)); return n++ ? new Response(ok, { status: 200 }) : new Response('{"error":{"message":"The `reasoning_text` in the thinking mode must be passed back to the API."}}', { status: 400 }); };
    let txt = ''; for await (const e of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], { tools, effort: 'high' })) if (e.t) txt += e.t;
    assert.equal(txt, 'ok'); assert.equal(sent[0].thinking.type, 'enabled'); assert.equal(sent.at(-1).thinking.type, 'disabled');
  } finally { globalThis.fetch = origFetch; }
});
