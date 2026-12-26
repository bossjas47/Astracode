import { ApiError } from './api.ts';
import { allowedText } from './marks.ts';

type Call = { path: string; body: unknown };
/** หนึ่งเรื่องที่รอผู้ใช้ตัดสิน (GET /api/app/inbox) · ไม่มี allow = ต้องเปิดดูก่อนถึงอนุญาตได้ */
export type Item = {
  id: string; kind: 'tool' | 'computer' | 'dex' | 'publish' | 'plan' | 'cap'; from: string; app: string; action: string; title?: string; detail?: string; args?: Record<string, unknown>;
  chat_id: number | null; url: string; at: number; expires: number | null; cut?: boolean; ro?: boolean; /** Dex เสนอให้จำเรื่องใน detail · มาจากเซิร์ฟเวอร์เท่านั้น ห้ามเดาจากชื่อแอปหรือเครื่องมือ (คนอื่นตั้งชื่อซ้ำได้) */ remember?: boolean; allow?: Call; deny?: Call;
};
export type InboxState = { count: number; items: Item[]; loading: boolean; offline: boolean };
type Api = <T>(path: string, o?: { method?: string; body?: unknown }) => Promise<T>;
/** ผลของการกด: done = ทำแล้ว · taken = เครื่องอื่นตอบไปก่อน · full = ความจำเต็ม ยังไม่ได้ตัดสิน · gone = ทำไม่ได้แล้ว (หมดอายุ หรือเลิกเชื่อมต่อไปแล้ว) · failed = อนุญาตแล้วแต่ทำไม่สำเร็จ */
export type Outcome = { result: 'done' | 'taken' | 'full' | 'gone' | 'failed'; text?: string; /** เครื่องมือในแชตทำแล้ว: ต้องส่งผลนี้เข้าแชตให้ AI ทำต่อ เซิร์ฟเวอร์ไม่ส่งให้เอง */ tell?: string };

export class Inbox {
  private api: Api;
  private listeners = new Set<() => void>();
  private s: InboxState = { count: 0, items: [], loading: true, offline: false };
  private timer: ReturnType<typeof setTimeout> | null = null;
  private watching = false;
  private closed = false;
  /** กดไปแล้ว รอผล: ห้ามกลับมาแสดงจากคำตอบที่ถามไว้ก่อนหน้า */
  private sent = new Set<string>();
  constructor(api: Api) { this.api = api; }
  subscribe = (f: () => void): (() => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = (): InboxState => this.s;
  private set(p: Partial<InboxState>): void { this.s = { ...this.s, ...p }; this.s.count = this.s.items.length; for (const f of this.listeners) f(); }

  async refresh(): Promise<void> {
    try {
      const { items } = await this.api<{ items: Item[] }>('/api/app/inbox');
      if (this.closed) return;
      this.set({ items: items.filter(i => !this.sent.has(i.id)), loading: false, offline: false });
    } catch (e) { if (!this.closed) this.set({ loading: false, offline: e instanceof ApiError && e.status === 0 }); }
  }
  /** หน้างานเปิดอยู่: ถามทุก 5 วินาที (คำขอจากคอมหมดอายุเร็ว) */
  watch(on: boolean): void { this.watching = on; if (this.timer) clearTimeout(this.timer); this.timer = null; if (on) void this.loop(); }
  private async loop(): Promise<void> { await this.refresh(); if (this.watching && !this.closed) { if (this.timer) clearTimeout(this.timer); this.timer = setTimeout(() => void this.loop(), 5000); } }
  /** แอปกลับมาหน้าจอ: ถามใหม่ และถ้าหน้างานเปิดค้างอยู่ให้ถามต่อเป็นระยะเหมือนเดิม */
  wake(): void { if (this.closed) return; if (this.watching) void this.loop(); else void this.refresh(); }
  sleep(): void { if (this.timer) clearTimeout(this.timer); this.timer = null; }
  close(): void { this.closed = true; this.watching = false; this.sleep(); this.listeners.clear(); }

  /** กดได้ครั้งเดียว · สองเครื่องกดพร้อมกัน เซิร์ฟเวอร์ให้เครื่องเดียว อีกเครื่องได้ taken */
  async answer(item: Item, yes: boolean): Promise<Outcome> {
    const call = yes ? item.allow : item.deny;
    if (!call) throw new Error('open it first');
    this.sent.add(item.id);
    this.set({ items: this.s.items.filter(i => i.id !== item.id) });
    try {
      const r = await this.api<{ status?: string; server?: string; tool?: string; result?: unknown }>(call.path, { method: 'POST', body: call.body });
      const tell = yes && item.kind === 'tool' && item.chat_id && (r?.status === 'done' || r?.status === 'failed') ? { tell: allowedText(r) } : {};
      return yes && r?.status === 'failed' ? { result: 'failed', text: typeof r.result === 'string' ? r.result : undefined, ...tell } : { result: 'done', ...tell };
    } catch (e) {
      if (item.remember && e instanceof ApiError && e.status === 409 && e.message.includes('เต็ม')) { this.sent.delete(item.id); await this.refresh(); return { result: 'full', text: e.message }; } // การ์ดยังรออยู่ที่เซิร์ฟเวอร์
      if (e instanceof ApiError && [404, 409, 410].includes(e.status)) return { result: e.status === 409 ? 'taken' : 'gone', text: e.message };
      this.sent.delete(item.id); // เน็ตหลุดหรือเซิร์ฟเวอร์ล่ม: ยังไม่รู้ผล เอากลับมาให้ตัดสินใหม่จากสถานะล่าสุด
      await this.refresh();
      throw e;
    }
  }
}
/** ถือว่าย้อนไม่ได้เสมอ นอกจากเซิร์ฟเวอร์ยืนยันว่าเครื่องมือนั้นอ่านอย่างเดียว หรือเป็นเรื่องที่จะจำ (ลบได้ในหน้าความจำ) · ไม่เดาจากชื่อ */
export const reversible = (i: Item): boolean => i.remember === true || (i.kind === 'tool' && i.ro === true);
