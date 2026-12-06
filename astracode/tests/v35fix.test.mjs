// แก้บั๊กจากการสแกนก่อน Kyber 3.5
import test from 'node:test';
import assert from 'node:assert/strict';
import { healReason } from '../src/apiplus.js';

test('tool JSON ที่ถูกตัดที่เพดาน token ไม่ถูกรันซ้ำ', () => {
  const tc = [{ function: { name: 'write_file', arguments: '{"path":"a.js","content":"abc' } }];
  assert.equal(healReason({ toolCalls: tc, finish: 'length' }), null);
  assert.equal(healReason({ toolCalls: tc, finish: 'tool_calls' }), 'tool_bad_json');
});
