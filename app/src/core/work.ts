import { ApiError } from './api.ts';
import type { Lang } from './steps.ts';

/** งานของคุณ (GET /api/work · astracode/src/workstate.js): แชต Code งานบน Cloud และ Dex ที่กำลังทำ รอคุณ หรือเสร็จแล้วยังไม่ได้เปิด · คำบนจอตรงกับ astracode/public/work.js */
export type Job = { k: string; src: 'chat' | 'code' | 'cloud' | 'dex'; st: 'ask' | 'run' | 'done' | 'fail'; at: number; title: string; project?: string; url: string; note?: string; chat_id?: number | null };
type Api = <T>(path: string, o?: { method?: string; body?: unknown }) => Promise<T>;
const NONE: Job[] = [], RANK = { ask: 0, done: 1, fail: 1, run: 2 };
export const over = (j: Job): boolean => j.st === 'done' || j.st === 'fail';
export const stateOf = (j: Job, th: boolean): string => ({ ask: th ? 'รอคุณ' : 'Needs you', run: th ? 'กำลังทำ' : 'Working', done: th ? 'เสร็จแล้ว' : 'Finished', fail: th ? 'ไม่สำเร็จ' : 'Failed' })[j.st];
/** รอเรื่องอะไร และอยู่ที่ไหน */
export function where(j: Job, lang: Lang): string {
  const th = lang === 'th', [, k, v] = /^(\w+)(?::([\s\S]*))?$/.exec(j.note ?? '') ?? [];
  const why = k === 'ok' ? (th ? `ขอใช้ ${v}` : `asks to use ${v}`) : k === 'pc' ? (th ? 'ขอทำบนคอมของคุณ' : 'asks to act on your computer') : k === 'plan' ? (th ? 'ดูแผนก่อนเริ่ม' : 'plan to approve') : k === 'cap' ? (th ? 'ถึงวงเงินของงาน' : 'reached the job cap') : k === 'bg' ? (th ? `งานเบื้องหลัง ${v} งาน` : `${v} in the background`) : '';
  return [why, j.src === 'chat' ? '' : j.src === 'code' ? j.project || 'Code' : j.src === 'dex' ? j.project || 'Dex' : 'Cloud'].filter(Boolean).join(' · ');
}

/** ถามเมื่อเปิดเมนู แล้วถามซ้ำเฉพาะตอนที่เมนูเปิดอยู่และยังมีงานเดิน */
export class Work {
  private api: Api;
  private listeners = new Set<() => void>();
  private list: Job[] = NONE;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private watching = false;
  private closed = false;
  /** เปิดหรือเอาออกแล้ว: คำตอบที่ถามไว้ก่อนหน้าต้องไม่พากลับมา · จบใหม่หลังจากนั้น = ขึ้นได้อีก */
  private gone = new Map<string, number>();
  constructor(api: Api) { this.api = api; }
  subscribe = (f: () => void): (() => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = (): Job[] => this.list;
  private set(l: Job[]): void { this.list = l.length ? l : NONE; for (const f of this.listeners) f(); }
  async refresh(): Promise<void> {
    try {
      const { items } = await this.api<{ items: Job[] }>('/api/work'); if (this.closed) return;
      this.set(items.filter(j => j.title && !(over(j) && (this.gone.get(j.k) ?? 0) >= j.at)).sort((a, b) => RANK[a.st] - RANK[b.st] || b.at - a.at));
    } catch (e) { if (!this.closed && e instanceof ApiError && e.status !== 0) this.set(NONE); } // ไม่มีเน็ต: ของเดิมยังจริงพอให้ดู
  }
  watch(on: boolean): void { this.watching = on; if (this.timer) clearTimeout(this.timer); this.timer = null; if (on) void this.loop(); }
  private async loop(): Promise<void> { await this.refresh(); if (this.watching && !this.closed) { if (this.timer) clearTimeout(this.timer); this.timer = setTimeout(() => void this.loop(), this.list.some(j => j.st === 'run') ? 5000 : 20000); } }
  /** เปิดดูแล้วหรือกดเอาออก: หายจากจอทันที แล้วบอกเซิร์ฟเวอร์ให้หายจากเครื่องอื่นด้วย */
  seen(jobs: Job[]): void {
    const l = jobs.filter(over); if (!l.length) return; const keys = l.map(j => j.k);
    for (const j of l) this.gone.set(j.k, j.at);
    this.set(this.list.filter(j => !keys.includes(j.k)));
    this.api('/api/work/seen', { method: 'POST', body: { keys: keys.filter(k => /^[acdjw]\d+$/.test(k)) } }).catch(() => {});
  }
  close(): void { this.closed = true; this.watch(false); }
}
