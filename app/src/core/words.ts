/** คำอธิบายโมเดลเป็นไทยในฐานข้อมูล เว็บแปลด้วยตารางใน public/i18n-en*.js · แอปอ่านตารางเดียวกันจากเว็บ (อ่านเป็นข้อความ ไม่รันโค้ด) จึงตรงกันเสมอเมื่อแก้คำแปลที่เว็บ */
export const THAI = /[ก-ฺเ-๛]/;
export const TABLES = ['/i18n-en2.js', '/i18n-en.js'] as const;
/** หาคำแปลของข้อความทั้งก้อนในไฟล์ตาราง · ไม่มี = null */
export function lookup(table: string, th: string): string | null {
  const key = JSON.stringify(th); let at = table.indexOf(key);
  for (; at >= 0; at = table.indexOf(key, at + 1)) {
    const m = /^\s*:\s*("(?:[^"\\]|\\.)*")/.exec(table.slice(at + key.length, at + key.length + 4000));
    if (m) try { return JSON.parse(m[1]!) as string; } catch { /* หาตัวถัดไป */ }
  }
  return null;
}
