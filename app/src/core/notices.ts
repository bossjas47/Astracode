import type { Lang } from './steps.ts';

/** รายการในกระดิ่ง (/api/notifications): เซิร์ฟเวอร์คำนวณสดจากการจ่ายเงิน แพลน งบ API ลิมิต และการสลับโมเดล · ข้อความเป็นไทย */
export type Notice = { t: number; kind: 'ok' | 'warn' | 'bad' | 'update'; text: string; /** อัปเดตของ Kyber มาพร้อมข้อความอังกฤษ */ en?: string; href: string };
/** อัปเดตของ Kyber ที่บัญชีนี้ยังไม่เห็น (/api/me: updates มาจาก src/updates.js ของเว็บ) */
export type Update = { v: string; at: number; t: { th: string; en: string }; d: { th: string; en: string }[] };

const EN: [RegExp, (m: string[]) => string][] = [
  [/^เติมเงิน (฿\S+) เข้า Wallet แล้ว$/, m => `${m[1]} was added to your Wallet`],
  [/^ชำระเงิน (฿\S+) สำเร็จ เปิดแพลน (.*?) ?แล้ว$/, m => `Your payment of ${m[1]} went through${m[2] ? `. The ${m[2]} plan is on` : ''}`],
  [/^สลิป (฿\S+) ไม่ผ่านการตรวจ$/, m => `The slip for ${m[1]} was not accepted`],
  [/^แพลนจะหมดอายุ (\S+)$/, m => `Your plan ends on ${m[1]}`],
  [/^API key "(.*)" ใช้งบเดือนนี้ไป (฿\S+) จาก (฿\S+)$/, m => `API key "${m[1]}" has used ${m[2]} of its ${m[3]} budget this month`],
  [/^ลิมิตเดือนเต็มแล้ว/, () => 'Your monthly limit is used up. Renew or upgrade your plan to start again, or top up your Wallet to keep going'],
  [/^ใช้ลิมิตเดือนไป (\d+)% แล้ว$/, m => `You have used ${m[1]}% of your monthly limit`],
  [/^(.+) ไม่พร้อมใช้งานชั่วคราว ระบบสลับไปใช้ (.+) ให้อัตโนมัติ (\d+) ครั้งใน 24 ชม\.( \(ผ่าน API\))?$/, m => `${m[1]} was not available for a while. Kyber used ${m[2]} instead, ${m[3]} ${m[3] === '1' ? 'time' : 'times'} in 24 hours${m[4] ? ' (through the API)' : ''}`],
];
export function noticeText(text: string, lang: Lang): string {
  if (lang === 'th') return text;
  for (const [re, f] of EN) { const m = re.exec(text); if (m) return f(m); }
  return text;
}
/** มีรายการใหม่กว่าที่เปิดดูล่าสุดไหม */
export const unseen = (list: Notice[], seen: number): boolean => list.some(n => n.t > seen);
