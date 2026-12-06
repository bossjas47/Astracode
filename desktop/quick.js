// ถามด่วน: กดปุ่มลัด (เริ่มต้น Alt+Space) จากโปรแกรมไหนก็ได้ กล่องถามลอยขึ้นกลางจอ
// ข้อความที่เลือกไว้ถูกใส่ให้ · ติ๊ก "ดูจอนี้" เพื่อแนบภาพจอ · วางคำตอบกลับตำแหน่งเดิม หรือเปิดเป็นแชต
// ส่วนนี้เป็นตรรกะล้วน (เทสต์ได้โดยไม่มี Electron) · หน้าต่างและปุ่มลัดอยู่ใน main.js
const QUICK_KEYS = ['Alt+Space', 'Control+Space', 'Control+Shift+Space', 'Control+Shift+K'];
const QUICK_DEFAULT = QUICK_KEYS[0];
// ค่าที่เก็บในการตั้งค่า → ปุ่มลัดที่ใช้จริง: ไม่เคยตั้ง = ค่าเริ่มต้น · false = ปิด · ค่าแปลก = ค่าเริ่มต้น
const quickKey = v => v === false ? null : QUICK_KEYS.includes(v) ? v : QUICK_DEFAULT;
const QUICK_W = 680, QUICK_MIN = 132, QUICK_MAX = 600;
// วางกล่องกลางจอที่เมาส์อยู่ ค่อนขึ้นบน (22% จากขอบบนของพื้นที่ใช้งาน)
function quickBounds(area, h = QUICK_MIN) {
  const w = Math.min(QUICK_W, area.width - 24), hh = Math.max(QUICK_MIN, Math.min(QUICK_MAX, Math.round(h), area.height - 24));
  return { x: Math.round(area.x + (area.width - w) / 2), y: Math.round(area.y + Math.min(area.height * 0.22, Math.max(0, area.height - hh - 12))), width: w, height: hh };
}
// คลิปบอร์ดที่มีแต่ของที่เราคืนให้ไม่ได้ (เช่น ไฟล์ที่คัดลอกไว้) ห้ามยืมใช้ ไม่งั้นของผู้ใช้หาย
const canBorrowClipboard = formats => !formats.length || formats.some(f => /^text\/(plain|html|rtf)|^image\//.test(f));
const cleanSelection = s => { s = String(s || '').replace(/\r\n/g, '\n').trim(); return s.length > 20000 ? s.slice(0, 20000) : s; };
module.exports = { QUICK_KEYS, QUICK_DEFAULT, quickKey, quickBounds, canBorrowClipboard, cleanSelection, QUICK_MIN, QUICK_MAX };
