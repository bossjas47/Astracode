// ย่อแชตเองเมื่อ context ถึงจำนวนที่ตั้ง (/autocompact) · กติกาตรงกับ astracode/public/autocompact.js (มีเทสต์เทียบ)
import type { Me } from './models.ts';

export const REC = 400e3, MIN = 50e3, MAX = 1e6, STEPS = [100e3, 200e3, 400e3, 800e3] as const;
const UNIT: Record<string, number> = { k: 1e3, พัน: 1e3, หมื่น: 1e4, แสน: 1e5, m: 1e6, ล้าน: 1e6 };
/** "400k" "0.5m" "200,000" "4 แสน" · เลขไม่มีหน่วยไม่เกิน 1000 = พัน · อ่านไม่ออก = NaN */
export function parseSize(s: string): number {
  const x = /^([\d,]*\.?\d+)\s*(k|m|พัน|หมื่น|แสน|ล้าน)?\s*(?:tokens?|context|โทเคน)?$/i.exec(s.trim()); if (!x) return NaN;
  const n = parseFloat(x[1]!.replace(/,/g, '')); return Math.round(n * (x[2] ? UNIT[x[2].toLowerCase()]! : n <= 1000 ? 1e3 : 1));
}
export const sizeOk = (n: number): boolean => n >= MIN && n <= MAX;
export const short = (n: number): string => n >= 1e6 ? +(n / 1e6).toFixed(2) + 'M' : +(n / 1e3).toFixed(1) + 'k';
/** ขนาดที่ AI อ่านได้ และจุดที่ต้องย่อก่อนเสมอ (75%) */
export const windowOf = (m: { ctx_k?: number | null } | null): number => ((m?.ctx_k ?? 0) > 0 ? m!.ctx_k! : 128) * 1e3;
export type Shorten = { compact_at: number | null } | { auto_compact: false };
/** ข้อความที่กำลังจะส่ง: null = ไม่ใช่คำสั่งนี้ · open = เปิดแผ่นตั้งค่า (bad = จำนวนที่พิมพ์ใช้ไม่ได้) */
export function compactCommand(text: string, me: Pick<Me, 'compact_at'> | null): null | { save: Shorten } | { open: true; bad?: true } {
  const x = /^\/autocompact(?:\s+(.*))?$/i.exec(text.trim()); if (!x) return null; const t = (x[1] ?? '').trim();
  if (!t) return { open: true }; if (/^(?:off|ปิด)$/i.test(t)) return { save: { auto_compact: false } }; if (/^(?:default|normal|ปกติ|ค่าปกติ)$/i.test(t)) return { save: { compact_at: null } }; if (/^(?:on|เปิด)$/i.test(t)) return { save: { compact_at: me?.compact_at || REC } };
  const n = parseSize(t); return sizeOk(n) ? { save: { compact_at: n } } : { open: true, bad: true };
}
/** ข้อความสุดท้ายที่อยู่ในสรุปแล้ว (เส้นบอกในแชตอยู่ใต้ข้อความนี้) · sum = เลขข้อความจากเซิร์ฟเวอร์ */
export const summedUp = <T extends { id: number | null }>(list: readonly T[], sum: number): T | null => sum > 0 ? list.findLast(m => m.id != null && m.id <= sum) ?? null : null;
