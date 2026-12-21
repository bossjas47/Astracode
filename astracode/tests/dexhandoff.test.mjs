import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReply, lastThreadFiles, enErr } from '../src/dex.js';

test('parseReply drops long code fences from the summary but keeps short ones', () => {
  const css = '```css\n' + 'body{color:#111;margin:0}\n'.repeat(20) + '```';
  const p = parseReply(`Built the page.\n${css}\nDone.`);
  assert.ok(!p.summary.includes('margin:0'));
  assert.match(p.summary, /Built the page/);
  assert.match(p.summary, /Done/);
  const s = parseReply('Run ```sh\nnpm i\n``` first.');
  assert.match(s.summary, /npm i/);
});

const fakeEnv = row => ({ DB: { prepare: () => ({ bind: (...a) => ({ first: async () => (fakeEnv.args = a, row) }) }) } });

test('lastThreadFiles returns the previous job files for the same thread', async () => {
  const env = fakeEnv({ who: 'Coder', files: JSON.stringify([{ name: 'index.html', key: 'k' }]) });
  const r = await lastThreadFiles(env, 7, 'th', 12);
  assert.equal(r.list.length, 1);
  assert.match(r.who, /Coder/);
  assert.deepEqual(fakeEnv.args.slice(0, 4), [7, 7, 'th', 12]);
});

test('lastThreadFiles returns null with no files or bad json', async () => {
  assert.equal(await lastThreadFiles(fakeEnv(null), 1, 't', 2), null);
  assert.equal(await lastThreadFiles(fakeEnv({ who: 'x', files: '{bad' }), 1, 't', 2), null);
});

test('enErr turns Thai chat errors into English for the Dex page', () => {
  assert.match(enErr('ตอนนี้มีคนใช้โมเดลนี้เยอะ ลองใหม่อีกครั้งในไม่กี่วินาที หรือเลือกโมเดลอื่น'), /busy/);
  assert.equal(enErr('HTTP 500'), 'HTTP 500');
});
