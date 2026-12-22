// โมเดลบางตัวหลุดไปพิมพ์วลีเดิมวนไม่หยุดจนเต็มเพดานความยาว ผู้ใช้รอนานและจ่ายค่าข้อความขยะ
// runChat เฝ้าข้อความที่ไหลเข้ามา วนเมื่อไรก็ตัดส่วนที่ซ้ำทิ้งแล้วให้ตอบใหม่ทันที
// เคร่งกับร้อยแก้ว · ผ่อนกับของที่ซ้ำได้จริง: โค้ด ตัวเลข เส้น ช่องว่างในฟอร์ม แถวที่เหมือนกัน และเมื่อผู้ใช้สั่งให้พิมพ์ซ้ำ
const UNIT = 240, KEY = 10, LOOK = 6000, STEP = 64; // วลีที่วนยาวสุด · ตัวอักษรท้ายที่ใช้หาคาบ · ดูย้อนหลังไม่เกินเท่านี้ · ตรวจทุกกี่ตัวอักษร

// ท้ายข้อความเป็นวลีเดิมซ้ำกันไหม · from = จุดที่วลีนั้นเริ่มครั้งแรก, len = ความยาวส่วนที่ซ้ำ (ไม่นับครั้งแรก)
export function repeatTail(text) {
  const s = text.slice(-LOOK), n = s.length, key = s.slice(-KEY); let at = n - KEY, best = null;
  for (let k = 0; k < 6; k++) { // วลีหนึ่งอาจมีคำซ้ำอยู่ข้างใน จึงลองหลายคาบแล้วเอาคาบที่ซ้ำได้ยาวสุด
    at = at > 0 ? s.lastIndexOf(key, at - 1) : -1; const p = n - KEY - at; if (at < 0 || p > UNIT) break;
    let i = n - 1; while (i >= p && s[i] === s[i - p]) i--;
    if (!best || n - 1 - i > best.len) best = { unit: s.slice(n - p), len: n - 1 - i, from: text.length - (n - 1 - i) - p };
  }
  return best;
}
export const wantsRepeat = ask => /ซ้ำ|วนไป|ต่อกัน|(?:\d[\d,]*|ร้อย|พัน|หมื่น|แสน|ล้าน|หลาย)\s*(?:ครั้ง|รอบ|ที|หน|คำ|ตัว|บรรทัด|แถว|times?|copies|lines|rows)|\brepeat|over and over/i.test(ask || '');
// คืนตำแหน่งที่ควรตัด (หลังวลีนั้นครั้งแรก) หรือ -1 เมื่อยังปกติ
export function stuckAt(text, ask = '') {
  if (text.length < 300) return -1;
  const r = repeatTail(text); if (!r || r.len < 300) return -1;
  const p = r.unit.length, loose = wantsRepeat(ask) || !/\p{L}/u.test(r.unit) || (text.match(/^```/gm) || []).length % 2 === 1;
  return r.len >= (loose ? LOOK - UNIT : r.unit.includes('\n') ? Math.max(600, p * 10) : Math.max(300, p * 6)) ? r.from + p : -1;
}
export const stuckWatch = ask => { let at = 0; return text => text.length - at < STEP ? -1 : stuckAt(text, ask, at = text.length); }; // หนึ่งตัวต่อหนึ่งรอบของโมเดล
// ตัดท้ายข้อความ n ตัวอักษร โดยไม่ย้อนเกิน from และไม่ข้ามตัวคั่นช่วงคิด
export const trimTail = (s, n, from, mark) => { const m = s.lastIndexOf(mark); return s.slice(0, Math.max(s.length - n, from, m < 0 ? 0 : m + mark.length)); };

export const STUCK_KEEP = 400; // เขียนดีมาอย่างน้อยเท่านี้ = เก็บไว้แล้วให้เขียนต่อ · สั้นกว่านี้ตอบใหม่ตั้งแต่ต้น (คำขอเดิม แคชเดิม)
export const STUCK_NUDGE = '[System] Your previous text got stuck repeating the same words, so it was cut where the repetition began. Continue from the end of the text above in the same language: do not restart, do not repeat what is already there, and finish the answer.';
export const stuckEnd = ask => /[฀-๿]/.test(ask || '') ? '_โมเดลพิมพ์คำเดิมวนซ้ำ ระบบตัดส่วนที่ซ้ำออกแล้ว กดตอบใหม่ หรือเลือกโมเดลอื่น_' : '_The model kept repeating the same words, so the repeated part was removed. Try again or pick another model._';
