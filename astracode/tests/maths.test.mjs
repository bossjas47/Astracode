// สูตรในคำตอบ: ทุกแบบที่โมเดลเขียนต้องกลายเป็นสูตรบรรทัดเดียวที่ตัววาดอ่านออก · ราคาเป็นดอลลาร์ โค้ด และวงเล็บธรรมดาต้องไม่กลายเป็นสูตร
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'), a = src.indexOf('const TEX_LIKE = '), b = src.indexOf('function md(s) {', a);
const mathLines = new Function(src.slice(a, b) + '\nreturn mathLines;')();

test('formulas over several lines and with bracket marks become one line between dollar signs', () => {
  assert.equal(mathLines('ได้\n$$\nx = \\frac{-b}{2a}\n$$\nจบ'), 'ได้\n$$x = \\frac{-b}{2a}$$\nจบ');
  assert.equal(mathLines('\\[\nE = mc^2\n\\]'), '$$E = mc^2$$'); assert.equal(mathLines('\\[ E = mc^2 \\]'), '$$E = mc^2$$');
  assert.equal(mathLines('ค่า \\(a^2+b^2\\) กับ \\( x \\)'), 'ค่า $a^2+b^2$ กับ $x$');
  assert.equal(mathLines('1. ข้อแรก\n   $$\n   a = b\n   $$\n2. ข้อสอง'), '1. ข้อแรก\n   $$a = b$$\n2. ข้อสอง');
  assert.equal(mathLines('> $$\n> a = b \\\\\n> c = d\n> $$'), '> $$a = b \\\\ c = d$$'); assert.equal(mathLines('\\[ v = \\frac{\\text{ระยะทาง}}{\\text{เวลา}} \\]'), '$$v = \\frac{\\text{ระยะทาง}}{\\text{เวลา}}$$');
});
test('money, code, escaped brackets and text between two dollar pairs stay as they were', () => {
  for (const t of ['ราคา $5 กับ $10 ต่อชิ้น', '$$x = 1$$', '`\\(a\\)` ในโค้ด', 'อ้างอิง \\[1\\] กับ \\[ดูหน้า 3\\]', 'ชื่อ \\(ตัวอย่าง\\)', 'ได้ $$ เยอะ\n\nแต่ยังไม่พอ $$', 'echo $$\nps aux\necho $$']) assert.equal(mathLines(t), t, t);
});
