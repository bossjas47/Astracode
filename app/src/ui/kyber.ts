import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { adviserOf, maxOf, type Advise } from '@/core/advisor';
import { Cache, type Db } from '@/core/cache';
import { ChatList } from '@/core/chats';
import { Conversation, type Choice } from '@/core/chat';
import { short, type Shorten } from '@/core/compact';
import type { News } from '@/core/banners';
import { canSmart } from '@/core/estimate';
import { Inbox } from '@/core/inbox';
import { Work, type Job } from '@/core/work';
import { subToSend, usageNow, withUsage } from '@/core/limits';
import { type Notice, unseen } from '@/core/notices';
import { L } from '@/i18n';
import { AUTO, effortFor, effortsOf, laneOf, modelOf, type Effort, type Lane, type Me, type Model, type ModelId, type Usage } from '@/core/models';
import { openDb, wipeDb } from './db';
import { net } from './net';
import { onNetwork } from './online';
import { toast } from './overlay';
import { prefs, type Prefs } from './prefs';
import { session } from './session';

export type Site = News & { search?: boolean; image?: boolean; picker_mult?: string; model_icons?: string; uncen_notice?: string; /** '1' = เปิดขายวิดีโอและรูป (/studio) */ studio_on?: string };
export type Folder = { id: number; name: string; shared?: number | boolean };
type State = { me: Me | null; site: Site; folders: Folder[]; conv: Conversation | null; /** กระดิ่ง · null = ยังไม่ได้อ่าน */ notes: Notice[] | null };

/** ของที่ทั้งแอปใช้ร่วมกันหลังล็อกอิน: บัญชี รายการแชต กล่องรวม และแชตที่เปิดอยู่ · ออกจากระบบ = ทิ้งทั้งหมด */
class Kyber {
  private s: State = { me: null, site: {}, folders: [], conv: null, notes: null };
  private listeners = new Set<() => void>();
  private db: Db | null = null;
  private user = 0;
  cache: Cache | null = null;
  list: ChatList | null = null;
  inbox: Inbox | null = null;
  work: Work | null = null;

  constructor() {
    session.subscribe(() => this.follow());
    onNetwork(up => { for (const c of [this.s.conv, ...this.parked.keys()]) if (c?.busy) c.wake(); if (up) this.wake(); }); // สายที่ค้างอยู่ตายไปแล้วโดยไม่มีใครบอก: บอกผู้ใช้ทันที และต่อใหม่ทันทีที่เน็ตกลับมา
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
      this.work = new Work(this.api);
      void this.list.start();
      void this.cache.get('me').then(v => { if (v && !this.s.me) this.set({ me: JSON.parse(v) as Me }); }).catch(() => {});
      this.open(null);
      void this.refresh();
      void this.inbox.refresh();
    } else if (st.at === 'out' && this.user) {
      for (const [c, off] of this.parked) { off(); c.close(); }
      this.parked.clear();
      this.user = 0;
      if (this.db) void wipeDb(this.db);
      this.s.conv?.close();
      this.inbox?.close();
      this.work?.close();
      for (const k of ['skills', 'sub', 'notes', 'shut'] as const) prefs.set(k, undefined); // เป็นของบัญชี ไม่ใช่ของเครื่อง
      this.db = null; this.cache = null; this.list = null; this.inbox = null; this.work = null;
      this.rung = 0;
      this.set({ me: null, folders: [], conv: null, notes: null });
    }
  }
  private wake(): void { if (!this.user) return; this.s.conv?.wake(); for (const c of this.parked.keys()) c.wake(); void this.list?.refresh(); this.inbox?.wake(); if (Date.now() - this.fresh > 5 * 60e3) void this.refresh(); }

  private fresh = 0;
  async refresh(): Promise<void> {
    const user = this.user;
    const [me, site, folders] = await Promise.all([this.api<Me>('/api/me').catch(() => null), this.api<Site>('/api/settings/public').catch(() => null), this.api<Folder[]>('/api/folders').catch(() => null)]);
    if (user !== this.user) return;
    if (me) { this.fresh = Date.now(); void this.cache?.put('me', JSON.stringify(me)).catch(() => {}); }
    this.set({ ...(me ? { me } : {}), ...(site ? { site } : {}), ...(folders ? { folders } : {}) });
  }
  setUsage(usage: Usage): void { if (this.s.me) this.set({ me: withUsage(this.s.me, usage) }); }
  /** ลิมิตของแพลนที่ใช้อยู่ */
  usage(): Usage | undefined { return usageNow(this.s.me, prefs.get('sub')); }
  /** หลายแพลน: เลือกใบที่ใช้ · 0 = อัตโนมัติ (ใบหลักก่อน เต็มแล้วใบถัดไป) */
  useSub(id: number): void { prefs.set('sub', id || undefined); this.s.conv?.use(this.choice()); }
  private rung = 0;
  /** กระดิ่ง: ถามไม่ถี่กว่า 5 นาที */
  async ring(now = false): Promise<void> {
    if (!this.user || !now && Date.now() - this.rung < 5 * 60e3) return;
    const user = this.user; this.rung = Date.now();
    const notes = await this.api<Notice[]>('/api/notifications').catch(e => { this.rung = 0; if (now) throw e; return null; });
    if (notes && user === this.user) this.set({ notes });
  }
  get news(): boolean { return unseen(this.s.notes ?? [], prefs.get('notes') ?? 0); }
  patchMe(p: Partial<Me>): void { if (this.s.me) this.set({ me: { ...this.s.me, ...p } }); }

  /** เปิดแชต (null = แชตใหม่) · แชตเดิมที่ AI ยังตอบอยู่ทำต่อที่เซิร์ฟเวอร์ เปิดกลับมาแล้วต่อสตรีมเอง */
  open(id: number | null, folder: number | null = null): Conversation {
    const now = this.s.conv, at = now?.snapshot();
    if (now && at!.id === id && id !== null) { now.wake(); return now; }
    if (now && id === null && at!.id === null && !at!.messages.length && at!.folder === folder) return now;
    const back = id === null ? undefined : this.find(id), conv = back ?? this.make(id, folder);
    if (back) { this.parked.get(back)?.(); this.parked.delete(back); }
    if (now) this.park(now);
    conv.use(this.choice());
    this.set({ conv });
    if (!back) void conv.open(); else if (!back.busy) back.wake();
    return conv;
  }
  /** ลบหรือเก็บถาวรแล้ว: เลิกตามแชตนั้น และถ้าเปิดอยู่ให้ไปแชตใหม่ */
  leave(id: number): void {
    const conv = this.find(id);
    if (!conv) return;
    this.parked.get(conv)?.(); this.parked.delete(conv); conv.close();
    if (conv === this.s.conv) { this.s = { ...this.s, conv: null }; this.open(null); }
  }
  private make(id: number | null, folder: number | null = null): Conversation { const conv: Conversation = new Conversation({ fetch: net, api: this.api, token: () => session.token, shelf: this.cache ?? undefined, onUsage: u => this.setUsage(u), onChange: () => void this.list?.refresh(), onSummed: at => { if (this.s.conv === conv) toast(at ? L(`Chat shortened at the ${short(at)} you set`, `ย่อแชตแล้ว ถึง ${short(at)} ที่ตั้งไว้`) : L('Chat shortened. Older messages were summed up', 'ย่อแชตแล้ว ข้อความเก่าถูกสรุปไว้')); } }, { id, title: this.list?.snapshot().chats.find(c => c.id === id)?.title, folder }); return conv; }
  private find(id: number): Conversation | undefined { return [this.s.conv, ...this.parked.keys()].find(c => c?.snapshot().id === id) ?? undefined; }
  /** แชตที่ยังมีของค้าง (กำลังตอบ มีข้อความในคิว หรือรอสั่งวาดรูป) ทำต่อไปแม้ผู้ใช้เปิดแชตอื่น จนไม่มีอะไรค้างจึงปิด */
  private parked = new Map<Conversation, () => void>();
  private park(conv: Conversation): void {
    if (conv.settled) return conv.close();
    const off = conv.subscribe(() => { if (conv.settled && this.parked.has(conv)) { off(); this.parked.delete(conv); conv.close(); } });
    this.parked.set(conv, off);
  }
  /** ส่งข้อความเข้าแชตหนึ่งโดยไม่ต้องเปิดแชตนั้น (ผลของเครื่องมือที่อนุญาตจากหน้างาน) · false = ยังไม่ถึง AI */
  async tell(id: number, text: string): Promise<boolean> {
    const open = this.find(id), conv = open ?? this.make(id), sent = conv.tell(text, this.choice());
    if (!open) { this.park(conv); void conv.open(); }
    return sent;
  }

  // ---------- โมเดลที่เลือก ----------
  model(): Model { const id = prefs.get('model') ?? AUTO, m = modelOf(this.s.me, id); return m.locked ? modelOf(this.s.me, AUTO) : m; }
  effort(): Effort { return effortFor(this.model(), prefs.get('effort') ?? null); }
  pick(id: ModelId): void { prefs.set('model', id); this.s.conv?.use(this.choice()); }
  /** ช่องพิเศษ: เปิดได้ทีละหนึ่ง กดซ้ำ = ปิด */
  lane(k: Lane): Lane | undefined { const on = laneOf(this.model(), prefs.get('lane')) === k ? undefined : k; prefs.set('lane', on); this.s.conv?.use(this.choice()); return on; }
  /** ที่ปรึกษา: ตัวที่จะถาม และเปิดอยู่ไหม · advisor() = เปลี่ยนการตั้งค่า */
  adviser(): Model | null { return adviserOf(this.s.me?.models ?? [], prefs.get('advM')); }
  get advising(): boolean { return prefs.get('adv') === true; }
  advise(first = false): Advise | undefined { return this.advising || first ? { id: this.adviser()?.id ?? 0, max: this.advising ? maxOf(prefs.get('advN')) : 1, ...(first ? { first: true as const } : {}) } : undefined; }
  advisor(p: Partial<Pick<Prefs, 'adv' | 'advM' | 'advN'>>): void { for (const k of Object.keys(p) as (keyof typeof p)[]) prefs.set(k, p[k]); this.s.conv?.forgetAdvisor(); this.s.conv?.use(this.choice()); }
  /** ย่อแชตเอง: จำนวน context ที่ตั้ง ค่าปกติ หรือปิด */
  async shorten(b: Shorten): Promise<void> { await this.api('/api/me', { method: 'PUT', body: b }); this.patchMe('auto_compact' in b ? { auto_compact: false } : { auto_compact: true, compact_at: b.compact_at ?? 0 }); }
  think(e: Effort): void { prefs.set('effort', e); this.s.conv?.use(this.choice()); }
  /** แชตที่เปิดอยู่เป็นงาน (สั่งจากหน้างานบนเว็บ) และโมเดลนี้ใช้ Smart ได้ */
  smartable(): boolean { const id = this.s.conv?.snapshot().id; return canSmart(this.model(), !!id && !!this.list?.snapshot().chats.find(c => c.id === id)?.task); }
  get smart(): boolean { return prefs.get('smart') === true && this.smartable(); }
  setSmart(on: boolean): void { prefs.set('smart', on || undefined); this.s.conv?.use(this.choice()); }
  choice(): Choice { const m = this.model(), lane = laneOf(m, prefs.get('lane')), sub = subToSend(this.s.me, prefs.get('sub')); return { model: m.id || AUTO, effort: effortsOf(m).length ? this.effort() || null : null, ...(lane ? { lane } : {}), ...(this.advising ? { advisor: this.advise() } : {}), ...(sub ? { sub } : {}), ...(this.smart ? { smart: true } : {}), search: !!prefs.get('search') && !!this.s.site.search, mcpOff: prefs.get('mcpOff'), skills: prefs.get('skills'), ...(m.provider === 'image' ? { size: prefs.get('size') ?? 'sq' } : {}) }; }
  /** โหมดสร้างภาพ = เลือกโมเดลสร้างภาพ จำโมเดลเดิมไว้แล้วกลับเมื่อปิด */
  picture(on: boolean, image?: ModelId): void { if (on && image != null) { if (this.model().provider !== 'image') prefs.set('before', prefs.get('model')); this.pick(image); } else if (!on) this.pick(prefs.get('before') ?? AUTO); }
}
export const kyber = new Kyber();
export const useKyber = () => useSyncExternalStore(kyber.subscribe, kyber.snapshot);
const empty = { subscribe: () => () => {}, chats: { chats: [], loading: true, offline: false, more: false }, inbox: { count: 0, items: [], loading: true, offline: false } };
export const useChats = () => useSyncExternalStore(kyber.list?.subscribe ?? empty.subscribe, () => kyber.list?.snapshot() ?? empty.chats);
const noJobs: Job[] = [];
export const useWork = () => useSyncExternalStore(kyber.work?.subscribe ?? empty.subscribe, () => kyber.work?.snapshot() ?? noJobs);
export const useInbox = () => useSyncExternalStore(kyber.inbox?.subscribe ?? empty.subscribe, () => kyber.inbox?.snapshot() ?? empty.inbox);
