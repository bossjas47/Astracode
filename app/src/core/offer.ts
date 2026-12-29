import type { Model } from './models.ts';
import type { Lang } from './steps.ts';

/** โปรของโมเดล (models[].offer): less = ใช้ลิมิตน้อยลงกี่ % · off = ราคาที่จ่ายจากเครดิตลดกี่ % · until = หมดเมื่อไร · ตรงกับ offerNow … mulOf ใน astracode/public/app.js (มีเทสต์เทียบ) */
export type Offer = { less: number; off: number; until: number | null };
type M = Pick<Model, 'offer' | 'wallet' | 'multiplier'>;
/** จ่ายด้วยลิมิตดูแค่ less จ่ายจากเครดิตดูแค่ off · หมดเวลาแล้วหายเอง */
export const offerNow = (m: M | null | undefined, now = Date.now()): Offer | null => { const o = m?.offer; return !o || (o.until && o.until <= now) || !(m!.wallet ? o.off : o.less) ? null : o; };
export const offerCut = (m: M, now = Date.now()): number => { const o = offerNow(m, now); return !o ? 0 : m.wallet ? o.off : o.less; };
export const shortDay = (t: number, lang: Lang): string => new Date(t).toLocaleDateString(lang === 'en' ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short' });
/** ป้ายสั้นในรายการ */
export const offerTag = (m: M, lang: Lang, now = Date.now()): string => { const n = offerCut(m, now); return !n ? '' : m.wallet ? lang === 'th' ? `ลด ${n}%` : `${n}% off` : lang === 'th' ? `ลิมิต −${n}%` : `Limit −${n}%`; };
/** บรรทัดเต็ม: ใช้ลิมิตน้อยลง 50% ถึง 29 ธ.ค. */
export function offerLine(m: M, lang: Lang, now = Date.now()): string {
  const o = offerNow(m, now), n = offerCut(m, now), th = lang === 'th', d = o?.until ? shortDay(o.until, lang) : '';
  return !o ? '' : (m.wallet ? th ? `ราคาลด ${n}%` : `${n}% off the price` : th ? `ใช้ลิมิตน้อยลง ${n}%` : `Uses ${n}% less of your limit`) + (d ? th ? ` ถึง ${d}` : ` until ${d}` : '');
}
/** ตัวคูณลิมิตที่ใช้จริงตอนนี้ */
export const mulOf = (m: M, now = Date.now()): number => Math.round((+(m.multiplier ?? 0) || 0) * (m.wallet ? 1 : 1 - offerCut(m, now) / 100) * 100) / 100;
