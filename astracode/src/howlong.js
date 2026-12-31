// ความยาวที่ลูกค้าสั่งไว้เป็นตัวเลข ("3 บรรทัด" "ไม่เกิน 300 ตัวอักษร" "สั้นลงครึ่งหนึ่ง"): นับคำตอบก่อนส่ง เกินแล้วให้โมเดลเขียนใหม่หนึ่งครั้ง
// โมเดลนับเองพลาดบ่อย ส่วนโปรแกรมนับไม่พลาด · ตรวจเฉพาะคำสั่งที่แน่ใจว่าหมายถึงคำตอบ ไม่แน่ใจ = ไม่ตรวจ และโมเดลตอบ ✓ ได้ถ้าตัวเลขนั้นหมายถึงเรื่องอื่น
let seg = null; // ตัวตัดคำไทย สร้างครั้งแรกที่ใช้
const WORDS = { หนึ่ง: 1, สอง: 2, สาม: 3, สี่: 4, ห้า: 5, หก: 6, เจ็ด: 7, แปด: 8, เก้า: 9, สิบ: 10, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const N = `(\\d[\\d,]*|${Object.keys(WORDS).join('|')})`, CAP = '(ไม่(?:ให้)?เกิน|ห้ามเกิน|อย่า(?:ให้)?เกิน|ภายใน|สูงสุด|at most|no (?:more|longer) than|not more than|under|up to|within|(?:less|fewer) than|max(?:imum)?(?: of)?)?';
const UNIT = '(บรรทัด|ตัวอักษร|ตัวหนังสือ|อักขระ|คำ(?!ถาม|ตอบ|สั่ง|ศัพท์|คม|ขวัญ|นำ|กลอน|อวย|ผวน|พูด|แนะ|ชม|ด่า|ขอ|ว่า|โปรย|เตือน|บรรยาย|อธิบาย|ทำนาย|ใบ้|ฟ้อง|ร้อง|ซ้ำ)|(?:lines?|characters?|chars?|words?)\\b)';
const ORDER = new RegExp(`${CAP}\\s*${N}\\s*${UNIT}`, 'gi');
const WRITE = /ขอ|เขียน|แต่ง|สรุป|ย่อ|ตอบ|เอา|ทำ|คิด|เล่า|ร่าง|อธิบาย|บอก|แปล|ด่า|ชม|แซว|write|give|summari[sz]e|answer|explain|make|tell|draft|describe|keep|reply/i;
const EACH = /(?:ละ|ต่อ|แต่ละ[^\n,.]{0,14}|each[^\n,.]{0,14}|every[^\n,.]{0,14}|per)\s*(?:ให้|ขอ|เขียน|ยาว|is|of|be|should be)?\s*$/i; // "ข้อละไม่เกิน 60 ตัวอักษร" = ความยาวของแต่ละข้อ ไม่ใช่ของทั้งคำตอบ
const THING = /(?:รหัส(?:ผ่าน)?|ชื่อผู้ใช้|ชื่อไฟล์|ช่อง|ฟิลด์|คอลัมน์|ไฟล์|โค้ด|มี|บรรทัดที่|password|username|field|input|column|file|code|has|have)[^\n]{0,16}$/i; // ตัวเลขของสิ่งที่พูดถึง ไม่ใช่ของคำตอบ
const MANY = /(?:\d+|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|หลาย|two|three|four|five|six|several|some)\s*(?:แบบ|เวอร์ชั่?น|ตัวเลือก|อัน|ชุด|โพสต์|แคปชั่?น|บท|ตอน|ฉบับ|options?|versions?|variants?|captions?|posts?)/i, NAMES = /สโลแกน|ชื่อ|พาดหัว|หัวข้อ|คำโปรย|\b(?:slogans?|headlines?|titles?|taglines?|names?)\b/i; // ขอหลายแบบในครั้งเดียว: ความยาวเป็นของแต่ละแบบ
// ย่อเหลือครึ่ง: "ลด ตัด เหลือ" นับเฉพาะเมื่อพูดถึงข้อความ ("ลดราคาครึ่งหนึ่ง" "ย่อรูปลงครึ่งหนึ่ง" เป็นเรื่องอื่น)
const HALF = /(?:สั้น|ย่อ|กระชับ)[^\n]{0,24}ครึ่ง|(?:ลด|ตัด|เหลือ)(?:\s|ลง|ทอน|เหลือ|ให้|มา|สัก|แค่|เอา|ออก|ความยาว|เนื้อหา|เนื้อเรื่อง|ข้อความ|คำตอบ|เรื่อง|บท)*ครึ่ง|half (?:as long|the length)|(?:cut|shorten|make)[^\n]{0,14}(?:in|by) half/i, LESS = /สั้น(?:กว่า(?:นี้|เดิม)|ลง|อีก)|กระชับ(?:กว่า|ขึ้น|ลง)|\b(?:shorter|more concise)\b/i;
const OTHER = /ถ้า|หาก|ราคา|บาท|เงิน|ทุน|งบ|ยอด|กำไร|ดอกเบี้ย|เวลา|ประชุม|คิว|แถว|รูป|ภาพ|ขนาด|ไฟล์|ปุ่ม|ฟอนต์|กระโปรง|กางเกง|ผม(?:สั้น|ยาว)|ยังไง|อย่างไร|ทำไม|\b(?:if|price|cost|budget|image|picture|size|file|how (?:to|do|can)|why)\b/i;
const MORE = /แปล|(?:สอง|2)\s*ภาษา|พร้อม|(?:แล้ว|และ|จากนั้น|ตามด้วย)\s*(?:ก็\s*)?(?:ขอ|เขียน|บอก|อธิบาย|สรุป|ทำ|คิด|ให้|ช่วย|แนะนำ|เสนอ|แนบ|ใส่)|translat|\b(?:and|then|plus|followed by)\s+(?:also\s+)?(?:explain|list|give|write|suggest|tell|add|an?)\b/i; // มีงานอื่นต่อท้าย: ความยาวเป็นของส่วนแรกเท่านั้น
const num = s => WORDS[String(s).toLowerCase()] || +String(s).replace(/,/g, '');
/** ข้อความที่ลูกค้าเห็นจริง: ไม่นับปุ่มคำถามต่อ เครื่องหมายภายใน และเครื่องหมายจัดรูปแบบ */
export const bareText = t => String(t || '').replace(/```followups[\s\S]*?(?:```|$)/g, '').replace(/\u2063/g, '\n').replace(/\[\[[^\]]*\]\]/g, '').replace(/^\s*(?:[-*_]\s*){3,}$/gm, '').replace(/\*\*|__|^#{1,6}\s+|^>\s?/gm, '').trim();
const chars = s => [...s].length, rows = s => s.split('\n').map(x => x.trim()).filter(Boolean);
const words = s => { seg ||= new Intl.Segmenter('th', { granularity: 'word' }); let n = 0; for (const x of seg.segment(s)) if (x.isWordLike) n++; return n; };

/** คำสั่งเรื่องความยาวในข้อความล่าสุด → { unit, n, cap, was } หรือ null · before = คำตอบก่อนหน้า (ใช้กับ "สั้นลงครึ่งหนึ่ง") */
export function askedLength(text, before = '') {
  const t = String(text || '').replace(/[๐-๙]/g, d => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).trim(); if (!t || t.length > 1200 || /```/.test(t)) return null;
  const last = bareText(before), was = /```/.test(String(before).replace(/```followups[\s\S]*?(?:```|$)/g, '')) ? 0 : chars(last);
  if (was >= 160 && t.length <= 240 && !OTHER.test(t) && !MORE.test(t)) { if (HALF.test(t)) return { unit: 'half', n: Math.round(was / 2), was }; if (LESS.test(t) && !/\d/.test(t)) return { unit: 'less', n: Math.round(was * .9), was }; }
  for (const m of t.matchAll(ORDER)) {
    const head = t.slice(0, m.index), tail = t.slice(m.index + m[0].length), n = num(m[2]), u = m[3].toLowerCase(), unit = /บรรทัด|line/.test(u) ? 'line' : /คำ|word/.test(u) ? 'word' : 'char';
    if (!n || EACH.test(head) || THING.test(head) || /^\s*(?:ต่อ|ละ|\/|per\b|each\b|นี้|นั้น|แรก|สุดท้าย|บน|ล่าง|ข้าง|นี่|ที่|this|that|above|below|of code)/i.test(tail) || /(?:of (?:the )?|these |those |first |last )$/i.test(head)) continue;
    if (!m[1] && (!WRITE.test(t) || unit !== 'line' || n > 40)) continue; // ไม่มีคำว่า "ไม่เกิน": เชื่อเฉพาะจำนวนบรรทัดในคำสั่งให้เขียน
    if (unit === 'char' && n < 20 || n > 6000 || MANY.test(t) || MORE.test(tail) || unit === 'line' && NAMES.test(t)) continue;
    return { unit, n, cap: !!m[1] };
  }
  return null;
}
/** คำตอบนี้ยาวเกินที่สั่งไหม → null หรือ { have, say } (say = ประโยคบอกโมเดล) */
export function overLength(ask, answer) {
  if (!ask) return null; const s = bareText(answer), r = rows(s), n = ask.n; if (!s) return null;
  if (ask.unit === 'half' || ask.unit === 'less') { const have = chars(s); return have > (ask.unit === 'half' ? ask.was * .68 : ask.was * .97) ? { have, say: `They asked for a shorter version${ask.unit === 'half' ? ', half as long' : ''}. The one before has ${ask.was} characters, so this one should have about ${ask.unit === 'half' ? n : Math.round(ask.was * .7)}; yours has ${have}.` } : null; }
  if (ask.unit === 'line') { const have = r.length, fat = chars(s) > n * 170; return have > (n <= 5 ? n : Math.ceil(n * 1.2)) || fat ? { have: fat ? Math.max(have, Math.ceil(chars(s) / 90)) : have, say: `They asked for ${ask.cap ? 'at most ' : ''}${n} line${n > 1 ? 's' : ''}; yours has ${have}${fat ? ` with ${chars(s)} characters, which is far more on a screen (a line holds about 60 to 90)` : ''}.` } : null; }
  if (ask.unit === 'word') { const have = words(s); return have > n * 1.25 ? { have, say: `They asked for at most ${n} words; yours has about ${have}.` } : null; }
  const list = n < 120 && r.length > 1, have = list ? Math.max(...r.map(x => chars(x.replace(/^(?:[-•*]|\d{1,2}[.)])\s*/, '').replace(/\s*\(\d+[^)]*\)\s*$/, '')))) : chars(s); // หลายตัวเลือก: นับทีละข้อ
  return have > n * 1.02 ? { have, say: `They asked for at most ${n} characters${list ? ' (each choice)' : ''}; yours has ${have}.` } : null;
}
export const askShorter = say => `[Automatic check, not written by the user] ${say} Write the answer again so that it keeps to the length they asked for: leave out whole points or moments, keep the best ones, and do everything else they asked. Send only the new answer, without a word about this check. If that number is not about the length of your answer, reply with exactly ✓`;
