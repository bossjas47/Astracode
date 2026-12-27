import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Follow } from '../src/core/follow.ts';

test('คีย์บอร์ดปิดตอนส่ง: ไม่ใช่ผู้ใช้เลื่อนขึ้น ต้องตามคำตอบต่อ และข้อความก้อนใหญ่หลังต่อสายใหม่ก็ยังตาม', () => {
  const f = new Follow(); f.end(); f.scroll(900, 760, 140); // อยู่ท้าย คีย์บอร์ดเปิดอยู่
  assert.equal(f.scroll(1240, 760, 140), false, 'เนื้อหาสูงขึ้น 340 ก่อนเลื่อนตาม'); assert.equal(f.held, false);
  assert.equal(f.scroll(600, 760, 0), false, 'คีย์บอร์ดปิด ความสูงหดและตำแหน่งขยับเอง'); assert.equal(f.held, false);
  assert.equal(f.grew(1700), true, 'มาทีเดียว 19 บรรทัด'); f.scroll(1700, 760, 940); assert.equal(f.grew(1720), false, 'เพิ่มนิดเดียว รายการตามเองได้');
});
test('ผู้ใช้เลื่อนขึ้นไปอ่าน: ไม่ดึงกลับ มีปุ่มไปท้าย · กลับมาใกล้ท้ายแล้วตามต่อ', () => {
  const f = new Follow(); f.scroll(3000, 760, 2240); f.drag(); assert.equal(f.scroll(3000, 760, 2140), false); assert.equal(f.held, false, 'ขยับนิดเดียวยังถือว่าอยู่ท้าย');
  f.drag(); assert.equal(f.scroll(3000, 760, 1500), true); assert.equal(f.grew(3400), false); assert.equal(f.scroll(3400, 760, 1500), true);
  assert.equal(f.scroll(3400, 760, 2600), false); assert.equal(f.held, false); assert.equal(f.grew(3800), true);
});
test('โปรแกรมอ่านจอเลื่อนขึ้นโดยไม่มีนิ้วลาก: ไม่ดึงกลับ · กดส่งหรือกดปุ่มไปท้ายแล้วตามใหม่', () => {
  const f = new Follow(); f.scroll(3000, 760, 2240); assert.equal(f.scroll(3000, 760, 1400), true); assert.equal(f.grew(3300), false); f.end(); assert.equal(f.grew(3300), true);
});
