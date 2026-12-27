// ที่ปรึกษา (/advisor): โมเดลที่เลือกทำงานเอง แล้วถามโมเดลที่เก่งกว่าเฉพาะจุดยาก · กติกาตรงกับ astracode/public/advisor.js (มีเทสต์เทียบ) เซิร์ฟเวอร์ตัดสินจริงใน src/advisor.js
import type { Model } from './models.ts';
import type { Lang, Step } from './steps.ts';

/** ที่ส่งไปกับคำขอ · first = ข้อความนี้สั่งให้ถามก่อนเริ่มงาน */
export type Advise = { id: number; max: number; first?: true };
/** ค่าใช้จ่ายของหนึ่งคำถาม: บาทจาก Wallet หรือ % ของลิมิต */
export type Cost = { b?: number; pct?: number };
export type Adviser = { id: number; name: string; est?: Cost | null };
/** ที่ปรึกษาในคำตอบล่าสุดของแชต · ask = เวลาที่เริ่มถามคำถามที่ยังรออยู่ · off = เหตุที่รอบนี้ไม่ถาม */
export type AdvisorLive = { id?: number; name?: string; max?: number; n: number; b: number; pct: number; ask?: number; off?: string };

const uncen = (m: { name: string }): boolean => /uncen/i.test(m.name);
const strong = (m: { name: string }): boolean => /\b(?:opus|astra)\b/i.test(m.name);
export const canAdvise = (m: Model | null | undefined): boolean => !!m && m.provider !== 'image' && strong(m) && !/\b(?:fast|eco)\b/i.test(m.name) && !uncen(m);
/** โมเดลที่เลือกอยู่ใช้ที่ปรึกษาไม่ได้เพราะอะไร · '' = ใช้ได้ (Auto ใช้ได้: เซิร์ฟเวอร์รู้ทีหลังว่าได้ตัวไหน) */
export const advisorSkip = (m: Model | null | undefined): '' | 'uncen' | 'kind' | 'strong' => !m?.id ? '' : uncen(m) ? 'uncen' : m.provider === 'image' ? 'kind' : strong(m) ? 'strong' : '';
export const advisers = (list: Model[]): Model[] => list.filter(m => canAdvise(m) && !m.locked);
export const adviserOf = (list: Model[], id?: number): Model | null => { const l = advisers(list); return l.find(m => m.id === id) ?? l.find(m => /\bastra\b/i.test(m.name)) ?? l[0] ?? null; };
export const maxOf = (n?: number): number => Math.min(5, Math.max(1, n || 3));

export function money(o: Cost | null | undefined, lang: Lang): string {
  if ((o?.b ?? 0) > 0) return `฿${o!.b! < 0.1 ? o!.b!.toFixed(3) : o!.b!.toFixed(2)}`;
  if ((o?.pct ?? 0) > 0) { const n = o!.pct! < 0.1 ? '<0.1' : o!.pct!.toFixed(1); return lang === 'th' ? `${n}% ของลิมิต` : `${n}% of the limit`; }
  return '';
}
/** ข้อความที่กำลังจะส่ง: null = ไม่ใช่คำสั่งนี้ · task = งานที่ให้ถามที่ปรึกษาก่อน */
export function advisorCommand(text: string): null | { do: 'on' | 'off' } | { do: 'task'; task: string } {
  const x = /^\/advisor(?:\s+([\s\S]*))?$/i.exec(text.trim()); if (!x) return null; const t = (x[1] ?? '').trim();
  return /^(?:off|ปิด)$/i.test(t) ? { do: 'off' } : !t || /^(?:on|เปิด)$/i.test(t) ? { do: 'on' } : { do: 'task', task: t };
}
/** เหตุการณ์จากสตรีม → สถานะ · คืนตัวเดิมถ้าไม่เกี่ยว */
export function follow(v: AdvisorLive | null, d: { advisor?: { id?: number; name?: string; max?: number; off?: string }; step?: Step; done?: boolean }, now: number): AdvisorLive | null {
  if (d.advisor) return d.advisor.off ? { n: 0, b: 0, pct: 0, off: d.advisor.off } : { n: 0, b: 0, pct: 0, ...d.advisor };
  if (d.done) return v?.ask ? { ...v, ask: 0 } : v;
  const s = d.step; if (s?.k !== 'adv') return v;
  if (s.full) return v ? { ...v, ask: 0 } : v; // ไม่ได้ถามจริง ไม่นับ
  const o: AdvisorLive = { ...(v ?? { n: 0, b: 0, pct: 0 }), ...(s.app ? { name: s.app } : {}) };
  if (s.st === 'run') return o.ask ? o : { ...o, ask: now };
  return o.ask || s.b || s.pct ? { ...o, ask: 0, n: o.n + 1, b: o.b + (s.b ?? 0), pct: o.pct + (s.pct ?? 0) } : o;
}

/** /ways <งาน>: ลองแก้หลายทางแล้วเก็บทางที่เทสต์ผ่าน (waysGo ใน astracode/public/advisor.js) · null = ไม่ใช่คำสั่งนี้ · '' = ลืมพิมพ์งาน */
export function waysCommand(text: string): string | null { const x = /^\s*\/ways(?:\s+([\s\S]*))?$/i.exec(text); return x ? (x[1] ?? '').trim() : null; }
