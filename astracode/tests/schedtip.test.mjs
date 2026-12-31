// เสนอให้ตั้งงานตามเวลาเมื่อคำถามน่าจะถามซ้ำทุกวัน (เฉพาะแพลนรายเดือน · วันละครั้ง)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../public/chat.js', import.meta.url), 'utf8');
const RE = eval(src.match(/const SCHED_RE = (\/.*\/i);/)[1]);

test('recurring-type questions match, one-off questions do not', () => {
  for (const q of ['สรุปข่าวเทคโนโลยีวันนี้', 'ราคาทองวันนี้เท่าไหร่', 'ขอค่าเงินบาทล่าสุด', "today's market news"]) assert.ok(RE.test(q), q);
  for (const q of ['เขียนเกมงูด้วย python', 'แปลข้อความนี้เป็นอังกฤษ', 'ช่วยแก้บั๊ก React']) assert.ok(!RE.test(q), q);
});

test('tip is gated: monthly paid plans only, once per day, once per chat, opens the prefilled form', () => {
  const body = src.slice(src.indexOf('function schedTip() {'), src.indexOf('function firstTip() {')), saved = {}, forms = [];
  const run = (me, text, chat = { msgs: [{ role: 'user', content: text }] }) => { // คืนปุ่มถ้าขึ้นคำแนะนำ
    const btn = {}, box = { html: '', insertAdjacentHTML(_, h) { this.html += h; }, lastElementChild: { querySelector: () => btn, remove() {} } };
    new Function('me', 'chat', '$', 'ic', 'schedForm', 'localStorage', 'SCHED_RE', body + '\nschedTip();')(me, chat, () => box, () => '', (...a) => forms.push(a), { getItem: k => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } }, RE);
    return box.html ? btn : null;
  };
  const paid = { plan: { paid: true } }, q = 'สรุปข่าวเทคโนโลยีวันนี้', chat = { msgs: [{ role: 'user', content: q }] };
  for (const me of [null, {}, { plan: { paid: false } }, { plan: { paid: true, once: 1 } }]) assert.equal(run(me, q), null);
  assert.equal(run(paid, 'เขียนเกมงูด้วย python'), null); assert.deepEqual(saved, {}, 'nothing used up yet');
  const b = run(paid, q, chat); assert.ok(b); b.onclick(); assert.equal(forms[0][0], null); assert.equal(forms[0][1][1], q);
  assert.equal(run(paid, q), null, 'once per day');
  for (const k in saved) delete saved[k]; assert.equal(run(paid, q, chat), null, 'once per chat'); assert.ok(run(paid, q), 'another chat, another day');
});
