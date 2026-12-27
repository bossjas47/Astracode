import Storage from '@/ui/storage';
import type { PictureSize } from '@/core/marks';
import type { Effort, Lane, ModelId } from '@/core/models';

/** ค่าที่ผู้ใช้เลือกไว้ในเครื่องนี้ อ่านได้ทันทีตอนเปิดแอป (ไม่มีข้อมูลบัญชี) */
export type Prefs = {
  lang: 'en' | 'th'; theme: 'system' | 'light' | 'dark'; model: ModelId; effort: Effort; search: boolean; lock: boolean; pet: boolean; calm: boolean; stats: boolean;
  /** ช่องแจ้งเตือนที่ปิดไว้ */ mute: string[]; asked: boolean; mcpOff: number[]; skills: number[]; clarify: boolean; seenJobs: number; size: PictureSize; /** โมเดลก่อนเข้าโหมดสร้างภาพ */ before: ModelId; lane: Lane; /** ที่ปรึกษา: เปิดอยู่ โมเดลที่ถาม และถามได้มากสุดกี่ครั้ง */ adv: boolean; advM: number; advN: number; /** แพลนใบที่เลือกใช้เมื่อมีหลายใบ (0 = อัตโนมัติ) */ sub: number; /** เปิดดูกระดิ่งล่าสุดเมื่อไร */ notes: number; /** แถบที่ปิดไปแล้ว (core/banners.ts) */ shut: Record<string, string>; /** ประกาศแบบแผ่นที่อ่านแล้ว */ popup: string; /** Smart: Opus วางแผน อีกโมเดลลงมือ */ smart: boolean; /** ให้ AI ปรับคำสั่งก่อนสร้างภาพ (ไม่ตั้ง = เปิด เหมือนเว็บ) */ imgAuto: boolean; /** กลุ่มโมเดลนอก 5 ช่องแรกที่ใช้ล่าสุด */ pickG: string; /** เรียงหน้าทุกโมเดล */ sort: 'maker' | 'price';
};
class Store {
  private data: Partial<Prefs>;
  private listeners = new Set<() => void>();
  constructor() { try { this.data = JSON.parse(Storage.getItemSync('prefs') ?? '{}') as Partial<Prefs>; } catch { this.data = {}; } }
  subscribe = (f: () => void): (() => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  get<K extends keyof Prefs>(k: K): Prefs[K] | undefined { return this.data[k]; }
  set<K extends keyof Prefs>(k: K, v: Prefs[K] | undefined): void { this.data = { ...this.data, [k]: v }; if (v === undefined) delete this.data[k]; Storage.setItemSync('prefs', JSON.stringify(this.data)); for (const f of this.listeners) f(); }
}
export const prefs = new Store();
