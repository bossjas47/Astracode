/** วางข้อความยาวเกินที่ช่องแชตรับได้ = แนบเป็นไฟล์ .txt (longPaste / pasteInto / pasteAsk ใน astracode/public/app.js) */
export const PASTE = 20000, PASTE_MIN = 1000; // วางไม่กี่คำต่อท้ายข้อความที่ยาวอยู่แล้ว = ยังเป็นข้อความ
/** ตัวอักษรต่อไฟล์ · จำนวนไฟล์และรูปต่อข้อความ · ไบต์ของทุกไฟล์รวมกัน (เซิร์ฟเวอร์รับเท่านี้: src/attach.js) */
export const FILE_MAX = 700_000, FILES_MAX = 20, PICTURES_MAX = 20, ALL_MAX = 1.8e6;
type Lang = 'th' | 'en';

/** ข้อความที่เพิ่งวางเข้ามาก้อนใหญ่จนช่องพิมพ์เกิน: text = ก้อนนั้น rest = ที่เหลือในช่อง · null = พิมพ์ตามปกติ
 *  เทียบก่อนกับหลังแทนการดักคำสั่งวาง: แป้นพิมพ์บางตัวใส่ข้อความจากคลิปบอร์ดเอง */
export function pasted(was: string, now: string): { text: string; rest: string } | null {
  if (now.length - was.length < PASTE_MIN || now.length <= PASTE) return null;
  let i = 0, j = 0;
  while (i < was.length && was[i] === now[i]) i++;
  while (j < was.length - i && was[was.length - 1 - j] === now[now.length - 1 - j]) j++;
  const text = now.slice(i, now.length - j).replace(/\r\n?/g, '\n').trim();
  return text ? { text, rest: now.slice(0, i) + now.slice(now.length - j) } : null;
}
export function pasteName(used: readonly string[], lang: Lang): string {
  const b = lang === 'th' ? 'ข้อความที่วาง' : 'Pasted text'; let s = b + '.txt', n = 1;
  while (used.includes(s)) s = `${b} ${++n}.txt`;
  return s;
}
/** ข้อความนี้ไปถึง AI ใช้คำเดียวกับเว็บ */
export const fileCut = (t: string): string => t.length > FILE_MAX ? t.slice(0, FILE_MAX) + `\n…(ไฟล์ยาวเกิน ตัดเหลือ ${FILE_MAX.toLocaleString('en-US')} ตัวอักษรแรก)` : t;
/** ไบต์ของข้อความแบบ UTF-8 (ภาษาไทยตัวละ 3) */
export function bytesOf(t: string): number { let n = 0; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); n += c < 0x80 ? 1 : c < 0x800 ? 2 : c >= 0xd800 && c < 0xe000 ? 2 : 3; } return n; }
/** แนบเพิ่มได้ไหม · 'many' = ครบจำนวนแล้ว 'big' = รวมกันใหญ่เกิน · null = ได้ */
export const noRoom = (texts: readonly string[], more: string): 'many' | 'big' | null => texts.length >= FILES_MAX ? 'many' : texts.reduce((n, t) => n + bytesOf(t), bytesOf(more)) > ALL_MAX ? 'big' : null;
export function pasteSaid(n: number, lang: Lang): string {
  const all = n.toLocaleString('en-US'), max = FILE_MAX.toLocaleString('en-US');
  return n > FILE_MAX ? lang === 'th' ? `ข้อความยาว ${all} ตัวอักษร แนบเป็นไฟล์ให้ ${max} ตัวแรก` : `The text has ${all} characters, so the first ${max} are attached as a file`
    : lang === 'th' ? `ข้อความยาว ${all} ตัวอักษร แนบเป็นไฟล์ให้แล้ว` : `The text has ${all} characters, so it is attached as a file`;
}
/** ส่งแต่ไฟล์ที่วางมาโดยไม่พิมพ์อะไร: คำสั่งมักอยู่ในข้อความนั้นเอง */
export const pasteAsk = (files: readonly { paste?: boolean }[], lang: Lang): string => files.length && files.every(f => f.paste) ? lang === 'th' ? 'ทำตามข้อความในไฟล์นี้' : 'Follow the text in this file' : '';
/** ขนาดของไฟล์เป็นคำสั้น ๆ */
export const sizeOf = (n: number): string => n > 1000 ? '~' + Math.round(n / 3 / 100) / 10 + 'k token' : '~' + Math.ceil(n / 3) + ' token';

// ---------- ดูข้อความในไฟล์ ----------
export const SHOW = 100_000;
/** ข้อความของไฟล์ลำดับที่ k ในข้อความของผู้ใช้ (เซิร์ฟเวอร์เก็บเนื้อหาไว้ในข้อความนั้นเอง) */
export const fileIn = (content: string, k: number): string | null => [...content.matchAll(/\n*\[\[file:([^\]\n]+)\]\]\n([\s\S]*?)\n\[\[\/file\]\]/g)][k]?.[2] ?? null;
export const clean = (t: string): string => t.replace(/ ?\[\[(?:zipref|pyfile):[0-9a-f]+\]\]/g, '');
/** แบ่งเป็นก้อนตามบรรทัดให้รายการวาดทีละก้อน: ข้อความแสนตัวในกล่องเดียวทำให้มือถือค้าง */
export function blocks(t: string, size = 1500): string[] {
  const out: string[] = []; let at = 0;
  while (at < t.length) {
    if (t.length - at <= size) { out.push(t.slice(at)); break; }
    let end = t.lastIndexOf('\n', at + size); if (end <= at) end = t.lastIndexOf(' ', at + size); if (end <= at) end = at + size;
    out.push(t.slice(at, end)); at = /[\n ]/.test(t[end]!) ? end + 1 : end;
  }
  return out;
}
