import { webcrypto } from 'node:crypto';
globalThis.crypto ??= webcrypto;
import test from 'node:test';
import assert from 'node:assert/strict';

test('effort qwen: enable_thinking follows effort; kimi sends thinking type only', async () => {
  const { callModel } = await import('../src/ai.js');
  const origFetch = globalThis.fetch, sent = [];
  globalThis.fetch = async (url, o) => { sent.push(JSON.parse(o.body)); return new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n', { status: 200, headers: { 'content-type': 'text/event-stream' } }); };
  try {
    for (const [effort, eType] of [['on', 'qwen'], [null, 'qwen'], ['on', 'kimi'], [null, 'kimi']]) {
      const m = { provider: 'openai', api_model: 'qwen4-max', base_url: 'https://mock.local', key_name: 'K', effort: eType };
      for await (const _ of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], { effort })) {}
    }
  } finally { globalThis.fetch = origFetch; }
  assert.equal(sent[0].enable_thinking, true); assert.equal(sent[0].thinking.type, 'enabled');
  assert.equal(sent[1].enable_thinking, false); assert.equal(sent[1].thinking.type, 'disabled');
  assert.equal(sent[2].enable_thinking, undefined); assert.equal(sent[2].thinking.type, 'enabled');
  assert.equal(sent[3].thinking.type, 'disabled');
});
