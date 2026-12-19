// ไฟล์โค้ดยาวในคำตอบของขั้นหนึ่ง ต้องถึงขั้นถัดไปครบ (เดิมถูกตัดที่รายงาน 6,000 ตัวและยุบช่องว่าง)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeFiles, PROMPT } from '../src/dex.js';

const page = '<!doctype html>\n<html>\n  <body>\n' + Array.from({ length: 600 }, (_, i) => `    <p data-book="${i}">Book ${i}</p>`).join('\n') + '\n  <a href="https://www.gutenberg.org/ebooks/215">Read</a>\n  </body>\n</html>';

test('codeFiles keeps long fenced blocks whole and skips short ones and the dex block', () => {
  const text = 'Here is the site.\n```html\n' + page + '\n```\nShort: ```js\nx()\n```\n```dex\n{"cards":[]}\n```';
  const f = codeFiles(text);
  assert.equal(f.length, 1);
  assert.equal(f[0].name, 'index.html');
  assert.equal(f[0].content, page + '\n');
  assert.equal(f[0].cut, false);
  assert.deepEqual(codeFiles('no code here'), []);
});

test('the next step sees the full file, with its line breaks, after the clipped report', () => {
  const report = 'Built the store.\n```html\n' + page + '\n```';
  const prior = [{ who: 'Astra', report, list: codeFiles(report) }];
  const p = PROMPT({ name: 'Helium', goal: 'Check the store', role: 'content', kind: 'connectors', watch: '' }, { job: { title: 'Shop', ask: 'Build a shop' }, prior, text: 'Check every link' });
  assert.match(p, /Astra: Built the store\. \[file attached below\]/);
  assert.match(p, /--- Astra: index\.html ---\n<!doctype html>\n<html>/);
  assert.ok(p.includes('<p data-book="599">Book 599</p>'), 'end of the file reaches the prompt');
  assert.ok(p.includes('gutenberg.org/ebooks/215'));
});

test('files over the per-step budget are named but left out', () => {
  const big = 'x'.repeat(119000);
  const mk = n => ({ who: 'A' + n, report: 'r', list: [{ name: 'index.html', content: big, cut: false }] });
  const p = PROMPT({ name: 'Q', goal: 'g', kind: 'connectors', watch: '' }, { job: { title: 't', ask: 'a' }, prior: [mk(1), mk(2)], text: 'go' });
  assert.match(p, /--- A1: index\.html ---/);
  assert.match(p, /--- A2: index\.html \(cut short\) ---/);
});
