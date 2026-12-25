import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { Cache, type Db } from '@/core/cache';
import { ChatList } from '@/core/chats';
import { Conversation, type Choice } from '@/core/chat';
import { Inbox } from '@/core/inbox';
import { AUTO, effortFor, effortsOf, modelOf, type Effort, type Me, type Model, type ModelId, type Usage } from '@/core/models';
import { openDb, wipeDb } from './db';
import { net } from './net';
import { prefs } from './prefs';
import { session } from './session';

export type Site = { search?: boolean; image?: boolean; announcement?: string };
export type Folder = { id: number; name: string; shared?: number | boolean };
type State = { me: Me | null; site: Site; folders: Folder[]; conv: Conversation | null };

/** ของที่ทั้งแอปใช้ร่วมกันหลังล็อกอิน: บัญชี รายการแชต กล่องรวม และแชตที่เปิดอยู่ · ออกจากระบบ = ทิ้งทั้งหมด */
class Kyber {
  private s: State = { me: null, site: {}, folders: [], conv: null };
  private listeners = new Set<() => void>();
  private db: Db | null = null;
  private user = 0;
  cache: Cache | null = null;
  list: ChatList | null = null;
  inbox: Inbox | null = null;

  constructor() {
    session.subscribe(() => this.follow());
    AppState.addEventListener('change', a => { if (a === 'active') this.wake(); else if (a === 'background') { this.s.conv?.sleep(); this.inbox?.sleep(); } });
  }
  subscribe = (f: () => void): (() => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = (): State => this.s;
  private set(p: Partial<State>): void { this.s = { ...this.s, ...p }; for (const f of this.listeners) f(); }
  api = <T>(path: string, o?: { method?: string; body?: unknown; signal?: AbortSignal }): Promise<T> => session.api<T>(path, o);

  private follow(): void {
    const st = session.state;
    if (st.at === 'in' && st.user.id !== this.user) {
      this.user = st.user.id;
      this.db = openDb(st.user.id);
      this.cache = new Cache(this.db);
      this.list = new ChatList(this.api, this.cache);
      this.inbox = new Inbox(this.api);
      void this.list.start();
      void this.cache.get('me').then(v => { if (v && !this.s.me) this.set({ me: JSON.parse(v) as Me }); }).catch(() => {});
      this.open(null);
      void this.refresh();
      void this.inbox.refresh();
    } else if (st.at === 'out' && this.user) {
      this.user = 0;
      if (this.db) void wipeDb(this.db);
      this.s.conv?.close();
      this.inbox?.close();
      this.db = null; this.cache = null; this.list = null; this.inbox = null;
      this.set({ me: null, folders: [], conv: null });
    }
  }
  private wake(): void { if (!this.user) return; this.s.conv?.wake(); void this.list?.refresh(); void this.inbox?.refresh(); if (Date.now() - this.fresh > 5 * 60e3) void this.refresh(); }

  private fresh = 0;
  async refresh(): Promise<void> {
    const user = this.user;
    const [me, site, folders] = await Promise.all([this.api<Me>('/api/me').catch(() => null), this.api<Site>('/api/settings/public').catch(() => null), this.api<Folder[]>('/api/folders').catch(() => null)]);
    if (user !== this.user) return;
    if (me) { this.fresh = Date.now(); void this.cache?.put('me', JSON.stringify(me)).catch(() => {}); }
    this.set({ ...(me ? { me } : {}), ...(site ? { site } : {}), ...(folders ? { folders } : {}) });
  }
  setUsage(usage: Usage): void { if (this.s.me) this.set({ me: { ...this.s.me, usage: { ...this.s.me.usage, ...usage } } }); }
  patchMe(p: Partial<Me>): void { if (this.s.me) this.set({ me: { ...this.s.me, ...p } }); }

  /** เปิดแชต (null = แชตใหม่) · แชตเดิมที่ AI ยังตอบอยู่ทำต่อที่เซิร์ฟเวอร์ เปิดกลับมาแล้วต่อสตรีมเอง */
  open(id: number | null, folder: number | null = null): Conversation {
    const now = this.s.conv, at = now?.snapshot();
    if (now && at!.id === id && id !== null) { now.wake(); return now; }
    if (now && id === null && at!.id === null && !at!.messages.length && at!.folder === folder) return now;
    now?.close();
    const conv = new Conversation({ fetch: net, api: this.api, token: () => session.token, shelf: this.cache ?? undefined, onUsage: u => this.setUsage(u), onChange: () => void this.list?.refresh() }, { id, title: this.list?.snapshot().chats.find(c => c.id === id)?.title, folder });
    conv.use(this.choice());
    this.set({ conv });
    void conv.open();
    return conv;
  }

  // ---------- โมเดลที่เลือก ----------
  model(): Model { const id = prefs.get('model') ?? AUTO, m = modelOf(this.s.me, id); return m.locked ? modelOf(this.s.me, AUTO) : m; }
  effort(): Effort { return effortFor(this.model(), prefs.get('effort') ?? null); }
  pick(id: ModelId): void { prefs.set('model', id); this.s.conv?.use(this.choice()); }
  think(e: Effort): void { prefs.set('effort', e); this.s.conv?.use(this.choice()); }
  choice(): Choice { const m = this.model(); return { model: m.id || AUTO, effort: effortsOf(m).length ? this.effort() || null : null, search: !!prefs.get('search') && !!this.s.site.search, mcpOff: prefs.get('mcpOff'), skills: prefs.get('skills'), ...(m.provider === 'image' ? { size: prefs.get('size') ?? 'sq' } : {}) }; }
  /** โหมดสร้างภาพ = เลือกโมเดลสร้างภาพ จำโมเดลเดิมไว้แล้วกลับเมื่อปิด */
  picture(on: boolean, image?: ModelId): void { if (on && image != null) { prefs.set('before', prefs.get('model')); this.pick(image); } else if (!on) this.pick(prefs.get('before') ?? AUTO); }
}
export const kyber = new Kyber();
export const useKyber = () => useSyncExternalStore(kyber.subscribe, kyber.snapshot);
const empty = { subscribe: () => () => {}, chats: { chats: [], loading: true, offline: false, more: false }, inbox: { count: 0, items: [], loading: true, offline: false } };
export const useChats = () => useSyncExternalStore(kyber.list?.subscribe ?? empty.subscribe, () => kyber.list?.snapshot() ?? empty.chats);
export const useInbox = () => useSyncExternalStore(kyber.inbox?.subscribe ?? empty.subscribe, () => kyber.inbox?.snapshot() ?? empty.inbox);
