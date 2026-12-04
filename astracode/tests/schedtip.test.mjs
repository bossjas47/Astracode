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
  assert.match(src, /if \(!me\?\.plan\?\.paid \|\| me\.plan\.once\) return;/);
  assert.match(src, /'schtip:' \+ new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/);
  assert.match(src, /chat\.schedTipped/);
  assert.match(src, /schedForm\(null, \[/);
  assert.match(src, /firstTip\(\); schedTip\(\);/);
});
