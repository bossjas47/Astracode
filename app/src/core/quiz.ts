import type { Lang } from './steps.ts';

/** ชุดข้อสอบจาก /api/quiz/<ชุด> (astracode/src/quiz.js) · คำตอบและคะแนนอยู่ที่เซิร์ฟเวอร์ ข้อที่ยังไม่ตอบไม่มีเฉลยมาด้วย */
export type Question = { i: number; t: string; q: string; /** ตัวเลือก (ไม่มี = เขียนตอบ) */ c?: string[]; /** ที่ตอบไป */ v?: number | string; ok?: boolean; /** เฉลย */ a?: number | string; why?: string; src?: { file: string; page?: number; quote?: string } | null; due?: number };
export type Quiz = { id?: string; name: string; it: Question[]; ok: number; left: number; /** รอบถัดไปที่เปิดไว้แล้ว */ nx?: string; sum?: { topics: { t: string; n: number; pct: number; all: number }[]; due: number; fresh: number; all: number; next: number; exam: number } };
export const LETTERS = 'กขคงจฉ';

/** ข้อแรกที่ยังไม่ตัดสิน · ครบแล้ว = จำนวนข้อ (หน้าสรุป) */
export const firstOpen = (d: Quiz): number => { const i = d.it.findIndex(x => x.ok === undefined); return i < 0 ? d.it.length : i; };
/** กด "ข้อต่อไป" ไปที่ไหน: ข้อที่ยังไม่ตอบถัดไป แล้วค่อยวนกลับมาข้อที่ค้าง */
export const nextOpen = (d: Quiz, at: number): number => { const k = d.it.findIndex((x, i) => i > at && x.ok === undefined); return k >= 0 ? k : firstOpen(d); };
const day = (t: number, lang: Lang) => new Date(t).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short' });
/** สรุปท้ายรอบ: เรื่องที่อ่อนมาก่อน และจะเจอกันอีกเมื่อไร */
export function ending(d: Quiz, lang: Lang): { topics: { t: string; pct: number }[]; note: string; wrong: number } {
  const u = d.sum!, th = lang === 'th', weak = u.topics.filter(t => t.pct < 80);
  const next = u.due ? (th ? `มี ${u.due} ข้อที่ควรทบทวนตอนนี้` : `${u.due} due for review now`) : u.fresh ? (th ? `ยังมีข้อใหม่อีก ${u.fresh} ข้อ` : `${u.fresh} new questions left`) : u.next ? (th ? `ทบทวนครั้งต่อไป ${day(u.next, lang)}` : `Next review ${day(u.next, lang)}`) : '';
  return {
    topics: (weak.length ? weak : u.topics).slice(0, 4), wrong: d.it.filter(x => !x.ok).length,
    note: (weak.length ? (th ? 'เรื่องที่ควรอ่านเพิ่มอยู่บนสุด' : 'The topic to read again is at the top') : th ? 'ทุกเรื่องถูกตั้งแต่ 80% ขึ้นไป' : 'Every topic is at 80% or more') + (next ? ' · ' + next : '') + (u.exam ? (th ? ` · สอบวันที่ ${day(u.exam, lang)}` : ` · exam on ${day(u.exam, lang)}`) : ''),
  };
}
/** ข้อความที่ส่งให้ AI สอนข้อที่ผิด */
export const teach = (d: Quiz, lang: Lang): string => { const L = (th: string, en: string) => lang === 'th' ? th : en; return L('ช่วยสอนข้อที่ตอบผิดในรอบนี้ให้เข้าใจ พร้อมตัวอย่าง:\n', 'Teach me the questions I got wrong in this round, with an example:\n') + d.it.filter(x => !x.ok).slice(0, 8).map((x, k) => `${k + 1}. ${x.q}\n${L('ตอบ', 'Mine')}: ${x.c ? x.c[x.v as number] ?? '-' : x.v} · ${L('เฉลย', 'Answer')}: ${x.c ? x.c[x.a as number] : x.a}${x.src ? ` (${x.src.file}${x.src.page ? L(` หน้า ${x.src.page}`, ` page ${x.src.page}`) : ''})` : ''}`).join('\n'); };
export const dueWord = (x: Question, lang: Lang): string => !x.due ? '' : x.ok ? (lang === 'th' ? `เจอกันอีกครั้ง ${day(x.due, lang)}` : `Back on ${day(x.due, lang)}`) : lang === 'th' ? 'จะถามซ้ำรอบหน้า' : 'Comes back next round';
