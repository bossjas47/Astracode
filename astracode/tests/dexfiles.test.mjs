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

// Dex ที่ตั้งค่าใน Studio: ผลของขั้นก่อนหน้าที่ยาวเกิน 20,000 ตัว ต้องไม่ทำให้ขั้นถัดไปล้ม ("Studio prompt unavailable")
test('a Studio-configured Dex gets the full earlier file instead of failing on size', async t => {
  const { makeEnv } = await import('./helpers.mjs');
  const { compileSaved } = await import('../src/dexcreative.js');
  const app = await makeEnv(), db = app.DB.raw;
  db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('opendex','all')").run();
  const owner = await app.user({ role: 'admin' });
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected fetch'); });
  const r = await app.json('/api/dex/studio', { method: 'POST', body: { config: { name: 'Checker', goal: 'Check the store', custom: 'Be exact.' } }, cookie: owner.cookie });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const row = db.prepare('SELECT * FROM dexes WHERE id=?').get(r.data.id);
  const big = page + '\n' + Array.from({ length: 900 }, (_, i) => `<!-- line ${i} -->`).join('\n');
  const report = 'Built the store.\n```html\n' + big + '\n```';
  assert.ok(report.length > 20000);
  const c = await compileSaved(app.env, owner.id, row, { text: 'Check every link', job: { title: 'Shop', ask: 'Build a shop' }, prior: [{ who: 'Astra', report, list: codeFiles(report) }] });
  assert.match(c.userText, /--- Astra: index\.html ---/);
  assert.ok(c.userText.includes('<!-- line 899 -->'), 'end of the file reaches the prompt');
  assert.ok(c.userText.includes('Check every link'));
});
