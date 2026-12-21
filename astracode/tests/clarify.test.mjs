import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuestions, skipClarify, withAnswers, clarifyUser, CLARIFY_MARK } from '../src/clarify.js';

test('clarify: อ่าน JSON ที่ห่อด้วย think/``` และตัดเหลือ 3 ข้อ ตัวเลือก 2–4', () => {
  const raw = '<think>hmm {x}</think>```json\n{"questions":[{"q":"สไตล์หน้าเว็บแบบไหน","options":["มินิมอล","สีสด","มินิมอล"]},{"q":"ok?","options":["a"]},{"q":"ภาษา","options":["ไทย","อังกฤษ","สองภาษา","จีน","ญี่ปุ่น"]},{"q":"มีฟอร์มไหม","options":["มี","ไม่มี"]},{"q":"ข้อที่ห้า","options":["x","y"]}]}\n```';
  const q = parseQuestions(raw);
  assert.equal(q.length, 3);
  assert.deepEqual(q[0].options, ['มินิมอล', 'สีสด']);
  assert.equal(q[1].options.length, 4);
  assert.equal(q[2].q, 'มีฟอร์มไหม');
});
test('clarify: JSON พังหรือไม่มีคำถาม = ไม่ถาม', () => {
  assert.deepEqual(parseQuestions('no json here'), []);
  assert.deepEqual(parseQuestions('{"questions":[]}'), []);
  assert.deepEqual(parseQuestions('{"questions": [ {"q": 1'), []);
});
test('clarify: ข้ามเมื่อสั้นเกินหรือตอบไปแล้ว', () => {
  assert.equal(skipClarify('สั้น'), true);
  assert.equal(skipClarify('ทำหน้า Contact พร้อมฟอร์มให้หน่อย\n\n' + CLARIFY_MARK + '\n- a: b'), true);
  assert.equal(skipClarify('ทำหน้า Contact พร้อมฟอร์มให้หน่อย'), false);
});
test('clarify: ต่อท้ายคำตอบ ข้ามข้อที่ว่าง', () => {
  assert.equal(withAnswers('งาน', [{ q: 'สี', a: '' }]), 'งาน');
  assert.equal(withAnswers('งาน ', [{ q: 'สี', a: 'ฟ้า' }, { q: 'ภาษา', a: '' }]), `งาน\n\n${CLARIFY_MARK}\n- สี: ฟ้า`);
});
test('clarify: บอกชนิด agent และรายชื่อไฟล์ ไม่เกิน 60', () => {
  const s = clarifyUser('research', 'หาข้อมูลรถ EV', Array.from({ length: 80 }, (_, i) => 'f' + i + '.js'));
  assert.match(s, /research agent/);
  assert.match(s, /f59\.js/); assert.doesNotMatch(s, /f60\.js/);
});
