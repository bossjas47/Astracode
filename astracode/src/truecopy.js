// ด่านกันค่าที่ผู้ใช้ไม่เคยพูด: ก่อนเอกสารของลูกค้าจะถูกเขียน โค้ดเทียบทุกคำของค่ากับข้อความที่ผู้ใช้พิมพ์และไฟล์ที่แนบ
// เจอจริงตอนวัด: ลูกค้าบอก "แขวงคลองเตย" แต่โมเดลส่งมาเป็นอีกแขวงพร้อมชื่อเขตที่ไม่มีใครบอก · ไม่มีการเดาแทน แค่ส่งกลับให้ลอกใหม่
const flat = s => String(s ?? '').normalize('NFKC').replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 0xe50)).toLowerCase().replace(/กทม\.?|กรุงเทพฯ/g, 'กรุงเทพมหานคร').replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
const MONTH = /^(?:ม\.?ค\.?|ก\.?พ\.?|มี\.?ค\.?|เม\.?ย\.?|พ\.?ค\.?|มิ\.?ย\.?|ก\.?ค\.?|ส\.?ค\.?|ก\.?ย\.?|ต\.?ค\.?|พ\.?ย\.?|ธ\.?ค\.?|มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)$/i;
const FREE = /^(?:นาย|นาง|นางสาว|น\.?ส\.?|คุณ|ด\.?[ชญ]\.?|mr\.?|mrs\.?|ms\.?|miss|x|-|ไม่มี|none|n\/a|ไทย|thai|บาท|baht)$/i, DATE = /^\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}$/;

const SPLIT = /[\s,;()"“”]+/;

/** คำในค่าที่ไม่มีในสิ่งที่ผู้ใช้ให้มา หรือถูกตัดกลางคำ · values = { ชื่อช่อง: ข้อความ } · told = คำที่โมเดลยืนยันแล้วว่ามาจากที่อื่น → [{ field, words, near }] */
export function strangers(values, said, told) {
  const raw = String(said || ''), hay = flat(raw), out = []; if (!hay) return out; const mine = new Set(raw.split(SPLIT).map(flat).filter(Boolean)), long = [...mine].filter(t => t.length > 3), sent = Object.values(values).flatMap(v => String(v ?? '').split(SPLIT)).map(flat).filter(Boolean), okay = new Set((Array.isArray(told) ? told : []).flatMap(w => String(w).split(SPLIT)).map(flat));
  // "แขวงคลอง" จาก "แขวงคลองเตย": มีอยู่จริงแต่ขาดท้าย · ท้ายที่หายไปอยู่ในช่องอื่น (ชื่อกับนามสกุลพิมพ์ติดกัน) ถือว่าถูก
  const tail = f => { if (f.length < 4 || mine.has(f)) return false; const T = long.filter(t => t.includes(f)); return T.length > 0 && T.every(t => { const rest = t.slice(t.indexOf(f) + f.length); return rest && rest.length <= 12 && !sent.some(x => x !== f && (rest.startsWith(x) || x.startsWith(rest))); }); };
  for (const [field, v] of Object.entries(values)) {
    const t = String(v ?? '').trim(); if (!t || FREE.test(t)) continue; const known = [], words = [];
    for (const w of t.split(SPLIT)) { const f = flat(w); if (!f || okay.has(f)) continue; const here = hay.includes(f); if (here && !tail(f)) { if (f.length > 2) known.push(w); continue; } if (!here && (FREE.test(w) || MONTH.test(w) || DATE.test(w) || /^\d{1,2}$/.test(f) || /^(?:20|25)\d\d$/.test(f) || f.length < 2)) continue; words.push(w.slice(0, 40)); }
    if (!words.length) continue; const k = known.sort((a, b) => b.length - a.length).find(w => raw.includes(w)), i = k ? raw.indexOf(k) : -1; out.push({ field, words, near: i < 0 ? '' : raw.slice(Math.max(0, i - 40), i + k.length + 90).replace(/\s+/g, ' ').trim() });
  }
  return out;
}
export const strangerText = L => `Not written yet, nothing was made. These words are in your values, but not in what the user wrote (or they stop in the middle of a word):\n${L.slice(0, 12).map(x => `- ${x.field}: ${x.words.slice(0, 8).map(w => `"${w}"`).join(', ')}${x.near ? ` · the user wrote: "…${x.near}…"` : ''}`).join('\n')}\nCopy what the user gave letter by letter and call again with ALL values; leave out what they did not give. Only a word that really comes from what you remember of the user, or that you worked out (an age, a name in English letters), may stay: list those words in "not_from_user": ["…"], and tell the user about them.`;
