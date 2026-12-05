// Retention (Kyber 3.0 งาน 4): หน้าแรกของผู้ใช้ใหม่เป็นภาษาไทย แตะหัวข้อแล้วส่งเลย ไม่มีป๊อปอัปบังก่อนข้อความแรก · คำตอบแรกล้มให้โมเดลอื่นตอบแทน · มีการ์ดชวนคุยต่อหลังคำตอบแรก
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'), chat = readFileSync(new URL('../public/chat.js', import.meta.url), 'utf8');
const en = readFileSync(new URL('../public/i18n-en.js', import.meta.url), 'utf8');

test('first screen: Thai starters that send a complete prompt in one tap, no feature-tour sheet in front of the first message', () => {
  const sug = eval(app.match(/const SUGGEST = (\[[\s\S]*?\]\]);/)[1]);
  assert.ok(sug.length >= 4);
  for (const [, label, prompt] of sug) { assert.match(label, /[ก-๙]/, 'Thai label: ' + label); assert.ok(prompt.length > 40 && /ถาม/.test(prompt), 'self-contained prompt that asks the user back: ' + prompt); assert.ok(en.includes(JSON.stringify(label)), 'English translation for ' + label); }
  assert.match(chat, /t\.value = SUGGEST\[\+b\.dataset\.s\]\[2\]; t\.oninput\(\); if \(!chat\.busy\) send\(\);/);
  assert.doesNotMatch(chat, /sheet\('เริ่มใช้ Kyber'/);
  assert.doesNotMatch(chat, /'Pick a model below and start typing'|'Ask anything · type \/ for Skills'|How can I help today\?/);
});

test('first answer fails: another usable model answers once by itself; the first-answer tip appears once', () => {
  const src = chat.match(/const altModel = ([^\n]+);/)[1], me = { models: [{ id: 1, name: 'Dead', multiplier: 1 }, { id: 2, name: 'Pricey', multiplier: 9 }, { id: 3, name: 'Cheap', multiplier: 0.5 }, { id: 4, name: 'Locked', multiplier: 0.1, locked: true }, { id: 5, name: 'Image Gen', multiplier: 0.1 }] };
  const altModel = new Function('me', 'return ' + src)(me);
  assert.equal(altModel('Dead', { id: 1 }).name, 'Cheap');
  assert.equal(altModel('Cheap', { id: 'auto' }).name, 'Dead');
  assert.equal(new Function('me', 'return ' + src)({ models: [{ id: 1, name: 'Only' }] })('Only', { id: 1 }), null);
  assert.match(chat, /firstAsk && chat\.id && autoRetry < 1/);
  assert.match(chat, /localStorage\.getItem\('tip1'\)/);
});
