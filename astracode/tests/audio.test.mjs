import test from 'node:test';
import assert from 'node:assert/strict';
import { geminiOai as hearsAudio, histTokens } from '../src/core.js';

test('only Gemini models on the OpenAI-style API take audio in chat', () => {
  assert.equal(hearsAudio({ provider: 'openai', name: 'Gemini 4 Neon', api_model: 'x' }), true);
  assert.equal(hearsAudio({ provider: 'openai', name: 'ASHBORN 1 LAW', api_model: 'gemini-3.8-flash' }), true);
  assert.equal(hearsAudio({ provider: 'openai', name: 'GPT', api_model: 'gpt-5' }), false);
  assert.equal(hearsAudio({ provider: 'anthropic', name: 'Gemini', api_model: 'gemini' }), false);
});
test('audio is counted by length, not as base64 text', () => {
  const t = histTokens([{ role: 'user', content: [{ type: 'input_audio', input_audio: { data: 'A'.repeat(1333 * 60), format: 'wav' } }] }]);
  assert.ok(t >= 60 && t < 200, String(t));
});

test('a line break moved inside <svg / </svg> by the provider is put back, across chunks', async () => {
  const { fixTagBreak } = await import('../src/ai.js');
  const run = async chunks => { let o = ''; const ev = []; for await (const e of fixTagBreak((async function* () { for (const c of chunks) yield typeof c === 'string' ? { t: c } : c; })())) { if (e.t) o += e.t; else ev.push(e); } return [o, ev.length]; };
  assert.deepEqual(await run(['```svg<\nsvg xmlns="x">', '<g></g></\nsvg>\n```']), ['```svg\n<svg xmlns="x"><g></g>\n</svg>\n```', 0]);
  assert.deepEqual(await run(['```svg<', '\n', 'svg a>', '</g><', '/', '\nsv', 'g>', { usage: 1 }]), ['```svg\n<svg a></g>\n</svg>', 1]);
  assert.deepEqual(await run(['if (a <\nb) x = a <', { th: 'x' }, '\n  c; <svg>ok</svg> 1 <']), ['if (a <\nb) x = a <\n  c; <svg>ok</svg> 1 <', 1]);
});
