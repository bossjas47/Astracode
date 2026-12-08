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
