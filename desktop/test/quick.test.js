// ถามด่วน (Alt+Space): ปุ่มลัดที่ตั้งได้ · ตำแหน่งกล่อง · ไม่ทำของในคลิปบอร์ดผู้ใช้หาย
const test = require('node:test');
const assert = require('node:assert');
const { QUICK_KEYS, quickKey, quickBounds, canBorrowClipboard, cleanSelection, QUICK_MIN, QUICK_MAX } = require('../quick');

test('quick ask key: default when unset or unknown, off when turned off', () => {
  assert.equal(quickKey(undefined), 'Alt+Space'); assert.equal(quickKey('Control+Space'), 'Control+Space');
  assert.equal(quickKey('rm -rf'), 'Alt+Space'); assert.equal(quickKey(false), null); assert.ok(QUICK_KEYS.length >= 3);
});
test('quick ask box is centred on the display with the cursor and stays inside it', () => {
  const b = quickBounds({ x: 1920, y: 0, width: 1920, height: 1040 }, 300);
  assert.deepEqual(b, { x: 1920 + (1920 - 680) / 2, y: Math.round(1040 * 0.22), width: 680, height: 300 });
  assert.equal(quickBounds({ x: 0, y: 0, width: 1920, height: 1040 }, 5).height, QUICK_MIN); assert.equal(quickBounds({ x: 0, y: 0, width: 1920, height: 1040 }, 9999).height, QUICK_MAX);
  const s = quickBounds({ x: 0, y: 0, width: 500, height: 400 }, 9999); assert.ok(s.width <= 476 && s.y + s.height <= 400 && s.x >= 0, JSON.stringify(s));
});
test('quick ask never borrows a clipboard it cannot give back', () => {
  assert.equal(canBorrowClipboard([]), true); assert.equal(canBorrowClipboard(['text/plain', 'text/html']), true); assert.equal(canBorrowClipboard(['image/png']), true);
  assert.equal(canBorrowClipboard(['text/uri-list']), false); assert.equal(canBorrowClipboard(['FileNameW']), false);
  assert.equal(cleanSelection('  a\r\nb  '), 'a\nb'); assert.equal(cleanSelection('x'.repeat(30000)).length, 20000);
});
