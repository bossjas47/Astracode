import { ApiError } from './api.ts';
import type { Usage } from './models.ts';

/** เหตุที่ส่งหรือตอบไม่ได้ หน้าจอแปลเป็นข้อความสองภาษาเอง (i18n/errors.ts) */
export type Trouble = {
  code: 'offline' | 'held' | 'unread' | 'lost' | 'limit' | 'cap' | 'busy' | 'fast' | 'slots' | 'maintenance' | 'paused' | 'wallet' | 'plan' | 'picture' | 'audio' | 'files' | 'long' | 'blocked' | 'stopped' | 'empty' | 'refused' | 'unfit' | 'crowded' | 'model' | 'gone' | 'other';
  /** ข้อความเดิมจากเซิร์ฟเวอร์ (ไทย) แสดงเมื่อผู้ใช้ใช้ภาษาไทย */
  text?: string;
  model?: string;
  usage?: Usage;
  wallet?: number;
  plan?: { id: number; name: string; price: number } | null;
  /** อ่านแชตไม่ได้ (ไม่ใช่ส่งไม่ได้): หายเองเมื่ออ่านสำเร็จ */
  load?: boolean;
  /** กดลองใหม่ได้: คำถามอยู่ที่เซิร์ฟเวอร์แล้ว รออยู่ในคิว หรือแค่อ่านแชตไม่ได้ */
  retry?: boolean;
};

// ข้อความของเซิร์ฟเวอร์เป็นไทยและไม่มีรหัส: จับจากคำที่เจาะจง · เทสต์ไล่ทุกข้อความของ chat() ใน src/ai.js ว่าไม่ตกไปที่ other โดยไม่รู้ตัว
const KNOWN: [RegExp, Trouble['code']][] = [
  [/ลิมิตเต็มแล้ว/, 'limit'],
  [/ถึงเพดานรายเดือน|ครบ .* ครั้งใน 4 ชั่วโมง/, 'cap'],
  [/ตอบต่อจากผลงานเบื้องหลัง|กำลังตอบข้อความก่อนหน้า/, 'busy'],
  [/ส่งเร็วเกินไป/, 'fast'],
  [/ตอบพร้อมกันครบ/, 'slots'],
  [/ปิดปรับปรุง/, 'maintenance'],
  [/ฝั่งเรา|หยุดให้บริการ AI ชั่วคราว|พัก AI/, 'paused'],
  [/ตัวกรองเนื้อหา|ไม่สร้างรูปนี้|ระบบกรอง/, 'refused'],
  [/คนใช้โมเดลนี้เยอะ|คนใช้เยอะ|คนเยอะ/, 'crowded'],
  [/คำขอนี้ใช้ไม่ได้/, 'unfit'],
  [/แพลนของคุณใช้โมเดลนี้ไม่ได้|^ใช้โมเดลนี้ไม่ได้|ไม่มีช่องที่เลือก|ช่องนี้ใช้ไม่ได้/, 'plan'],
  [/เครดิตไม่พอ|ใช้เครดิตครบเพดาน|ยอดแถมที่เหลือ|เครดิตที่เหลือ|Wallet/, 'wallet'],
  [/อ่านรูปไม่ได้|รูปต้องเป็น/, 'picture'],
  [/ฟังเสียงไม่ได้|ไฟล์เสียง/, 'audio'],
  [/ไฟล์แนบไม่ถูกต้อง|ไฟล์รวมกันใหญ่/, 'files'],
  [/ยาวเกิน|ข้อความรวมไฟล์/, 'long'],
  [/ระบบไม่รับ/, 'blocked'],
  [/ไม่พบแชต|ไม่พบข้อความ|ไม่พบโปรเจกต์|ไม่มีข้อความให้/, 'gone'],
  [/โมเดล.*(?:ตอบไม่ได้|ตอบคำขอนี้ไม่ได้|ขัดข้อง|ไม่ตอบ|ช้า)|ผู้ให้บริการ|ขัดข้อง|ใช้เวลานานเกินไป/, 'model'],
];
export const codeOf = (text: string): Trouble['code'] => KNOWN.find(([re]) => re.test(text))?.[1] ?? 'other';

/** ข้อผิดพลาดจากคำขอ /api/chat (ยังไม่เริ่มตอบ) */
export function troubleOf(status: number, body: Record<string, unknown> | null): Trouble {
  const text = String(body?.error ?? '');
  if (status === 503 && body?.maintenance) return { code: 'maintenance', text };
  if (status === 429 && body && 'pct4h' in body) return { code: 'limit', text, usage: body as unknown as Usage, wallet: Number(body.wallet) || 0, plan: (body.next_plan as Trouble['plan']) ?? null };
  if (body?.busy) return { code: 'busy', text };
  if (body?.cap) return { code: 'cap', text, model: /^(.+?) ใช้/.exec(text)?.[1] };
  const code = codeOf(text);
  return { code: code === 'other' && status >= 500 ? 'model' : code, text };
}
export const troubleFrom = (e: unknown): Trouble => e instanceof ApiError ? (e.status === 0 ? { code: 'offline' } : { code: codeOf(e.message), text: e.message }) : { code: 'other', text: e instanceof Error ? e.message : String(e) };
