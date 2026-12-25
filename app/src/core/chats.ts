import { ApiError } from './api.ts';
import type { Cache } from './cache.ts';

export type ChatRow = { id: number; title: string; folder_id: number | null; pinned: boolean; task: boolean; created_at: number; updated_at: number; archived?: boolean; deleted?: boolean };
export type ListState = { chats: ChatRow[]; loading: boolean; offline: boolean; /** ยังมีแชตเก่ากว่านี้ */ more: boolean };
type Api = <T>(path: string, o?: { method?: string; body?: unknown }) => Promise<T>;
type Page = { items: ChatRow[]; next?: string | null; sync?: string; more?: boolean; full?: boolean };

const order = (a: ChatRow, b: ChatRow) => b.updated_at - a.updated_at || b.id - a.id;

/** รายการแชต: ของในเครื่องขึ้นก่อน แล้วถามเฉพาะที่เปลี่ยน (แชตที่ลบหรือเก็บถาวรจากเครื่องอื่นหายไปด้วย) */
export class ChatList {
  private api: Api;
  private cache: Cache;
  private listeners = new Set<() => void>();
  private s: ListState = { chats: [], loading: true, offline: false, more: false };
  private rows = new Map<number, ChatRow>();
  private sync: string | null = null;
  private next: string | null = null;
  private busy: Promise<void> | null = null;
  private again = false;
  constructor(api: Api, cache: Cache) { this.api = api; this.cache = cache; }

  subscribe = (f: () => void): (() => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = (): ListState => this.s;
  private show(p: Partial<ListState> = {}): void { this.s = { ...this.s, ...p, chats: [...this.rows.values()].sort(order) }; for (const f of this.listeners) f(); }

  async start(): Promise<void> {
    for (const c of await this.cache.chats().catch(() => [])) this.rows.set(c.id, c);
    this.sync = await this.cache.get('sync').catch(() => null);
    this.next = await this.cache.get('next').catch(() => null);
    this.show({ loading: !this.rows.size, more: !!this.next });
    await this.refresh();
  }

  /** เรียกซ้ำระหว่างที่กำลังถามอยู่ = ถามอีกรอบเมื่อเสร็จ (แชตที่เพิ่งเปลี่ยนต้องไม่ตกหล่น) */
  refresh(): Promise<void> {
    if (this.busy) { this.again = true; return this.busy; }
    return this.busy = this.pull().finally(() => { this.busy = null; if (this.again) { this.again = false; void this.refresh(); } });
  }
  private async pull(): Promise<void> {
    try {
      if (this.sync) {
        for (;;) {
          const p: Page = await this.api<Page>(`/api/app/chats?since=${this.sync}`);
          if (p.full) { this.sync = null; break; }
          await this.take(p.items);
          this.sync = p.sync ?? this.sync;
          await this.cache.put('sync', this.sync);
          if (!p.more) return this.show({ loading: false, offline: false });
        }
      }
      const p = await this.api<Page>('/api/app/chats?limit=50');
      this.rows.clear();
      await this.cache.clearChats();
      await this.take(p.items);
      this.sync = p.sync ?? null; this.next = p.next ?? null;
      await this.cache.put('sync', this.sync); await this.cache.put('next', this.next);
      this.show({ loading: false, offline: false, more: !!this.next });
    } catch (e) { this.show({ loading: false, offline: e instanceof ApiError && e.status === 0 }); }
  }
  private async take(items: ChatRow[]): Promise<void> {
    const gone = items.filter(c => c.deleted || c.archived).map(c => c.id), live = items.filter(c => !c.deleted && !c.archived);
    for (const id of gone) this.rows.delete(id);
    for (const c of live) this.rows.set(c.id, c);
    await this.cache.putChats(live, gone).catch(() => {});
  }
  async loadMore(): Promise<void> {
    if (!this.next || this.busy) return;
    const before = this.next;
    this.next = null;
    try {
      const p = await this.api<Page>(`/api/app/chats?limit=50&before=${before}`);
      await this.take(p.items);
      this.next = p.next ?? null;
      await this.cache.put('next', this.next);
      this.show({ more: !!this.next });
    } catch { this.next = before; }
  }

  /** เปลี่ยนบนจอทันที · เซิร์ฟเวอร์ไม่รับ = กลับเป็นเดิมแล้วโยนข้อผิดพลาดให้หน้าจอบอก */
  private async change(id: number, patch: Partial<ChatRow> | null, send: () => Promise<unknown>): Promise<void> {
    const old = this.rows.get(id);
    if (patch && old) this.rows.set(id, { ...old, ...patch }); else this.rows.delete(id);
    this.show();
    try { await send(); await this.cache.putChats(patch && old ? [{ ...old, ...patch }] : [], patch ? [] : [id]); } catch (e) { if (old) this.rows.set(id, old); this.show(); throw e; }
  }
  rename(id: number, title: string) { return this.change(id, { title }, () => this.api(`/api/chats/${id}`, { method: 'PUT', body: { title } })); }
  pin(id: number, pinned: boolean) { return this.change(id, { pinned }, () => this.api(`/api/chats/${id}`, { method: 'PUT', body: { pinned } })); }
  move(id: number, folder_id: number | null) { return this.change(id, { folder_id }, () => this.api(`/api/chats/${id}`, { method: 'PUT', body: { folder_id } })); }
  archive(id: number) { return this.change(id, null, () => this.api(`/api/chats/${id}`, { method: 'PUT', body: { archived: true } })); }
  remove(id: number) { return this.change(id, null, () => this.api(`/api/chats/${id}`, { method: 'DELETE' })); }
  async restore(id: number): Promise<void> { await this.api(`/api/chats/${id}/restore`, { method: 'POST' }); await this.refresh(); }
}

/** กลุ่มในเมนู: ปักหมุด วันนี้ เมื่อวาน 7 วัน 30 วัน เก่ากว่านั้น */
export type Group = { key: 'pinned' | 'today' | 'yesterday' | 'week' | 'month' | 'older'; chats: ChatRow[] };
export function grouped(chats: ChatRow[], now = Date.now()): Group[] {
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  const day0 = d.getTime(), DAY = 864e5, g: Record<Group['key'], ChatRow[]> = { pinned: [], today: [], yesterday: [], week: [], month: [], older: [] };
  for (const c of chats) g[c.pinned ? 'pinned' : c.updated_at >= day0 ? 'today' : c.updated_at >= day0 - DAY ? 'yesterday' : c.updated_at >= day0 - 7 * DAY ? 'week' : c.updated_at >= day0 - 30 * DAY ? 'month' : 'older'].push(c);
  return (Object.keys(g) as Group['key'][]).filter(k => g[k].length).map(key => ({ key, chats: g[key] }));
}
