import type { Lane, Model } from './models.ts';
import type { Lang } from './steps.ts';

/** ประมาณลิมิตของข้อความที่กำลังพิมพ์ (/api/estimate) · pct null = บอกไม่ได้ (แพลนที่นับเป็นครั้ง โมเดลสร้างภาพ) */
export type Estimate = { pct: number | null; alt?: { id: number; name: string; pct: number } };

/** Smart: Opus วางแผนและตรวจ อีกโมเดลลงมือ · เซิร์ฟเวอร์ทำเฉพาะแชตที่เป็นงาน (chats.task) */
export const canSmart = (m: Model, task: boolean): boolean => task && /\bopus\b(?!.*\beco\b)/i.test(m.name);
/** แถวที่คิดเงินจริง: ช่องพิเศษที่เปิดอยู่มีราคาของตัวเอง */
export const billed = (m: Model, lane: Lane | undefined): number => (lane && m[`${lane}_id`]) || m.id;
/** '' = ไม่ต้องถาม (ยังไม่พิมพ์ เลือกโมเดลอัตโนมัติ หรือกำลังสร้างภาพ) */
export function estimatePath(o: { model: Model; lane?: Lane; chat: number | null; text: string; files: number; smart: boolean }): string {
  if (!o.text.trim() || !o.model.id || o.model.provider === 'image') return '';
  return `/api/estimate?model_id=${billed(o.model, o.lane)}&chat_id=${o.chat ?? ''}&chars=${o.text.length + o.files}&smart=${o.smart ? 1 : 0}`;
}
const share = (p: number, lang: Lang) => p < 0.1 ? lang === 'th' ? 'ไม่ถึง 0.1%' : 'under 0.1%' : `~${p}%`;
export function estimateText(chars: number, e: Estimate, lang: Lang): { text: string; alt: string } | null {
  if (e.pct == null) return null;
  const tok = Math.ceil(chars / 3.5).toLocaleString('en-US');
  return { text: lang === 'th' ? `ประมาณ ~${tok} token · ${share(e.pct, lang)} ของลิมิตเดือน` : `About ${tok} tokens · ${share(e.pct, lang)} of your monthly limit`, alt: e.alt ? lang === 'th' ? `ใช้ ${e.alt.name} ${share(e.alt.pct, lang)}` : `Use ${e.alt.name} ${share(e.alt.pct, lang)}` : '' };
}
