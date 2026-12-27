import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slimTools } from '../src/ai.js';
test('slimTools: old long connector/MCP results are trimmed, the last 2 rounds stay whole', () => {
  const big = 'x'.repeat(20000), m = [{ role: 'user', content: 'q' }];
  for (let i = 0; i < 4; i++) m.push({ role: 'assistant', content: '', tool_calls: [{ id: 't' + i }] }, { role: 'tool', tool_call_id: 't' + i, content: big });
  assert.equal(slimTools(m), 2); assert.ok(m[2].content.startsWith('[old]') && m[2].content.length < 2000);
  assert.equal(m[8].content, big); assert.equal(slimTools(m), 0);
});
test('slimTools with a minimum waits until enough old text has gathered, so one answer with many tool steps does not lose the cache at every step', () => {
  const m = [{ role: 'user', content: 'q' }]; let changed = 0;
  for (let i = 0; i < 20; i++) { m.push({ role: 'assistant', content: '', tool_calls: [{ id: 't' + i }] }, { role: 'tool', tool_call_id: 't' + i, content: i + 'x'.repeat(10000) }); if (slimTools(m, 2, 2000, 60000)) changed++; }
  assert.equal(changed, 3); assert.ok(m.filter(x => x.content.length > 9000).length <= 8);
});
