// หนึ่งแชตที่เปิดอยู่: ส่ง รับสตรีม หยุด แก้ ตอบใหม่ ต่อหลังเน็ตหลุด คิวข้อความ และงานเบื้องหลัง · ไม่พึ่ง React เทสต์กับ Worker ตัวจริงใน tests/chat.test.ts
import type { Advise, AdvisorLive } from './advisor.ts';
import { ApiError, BASE, call, type Fetch } from './api.ts';
import { troubleFrom, troubleOf, type Trouble } from './errors.ts';
import { allowedText, autoSaid, paintable, parseImage, PICTURE, saidOf, type PictureSize } from './marks.ts';
import type { Effort, Lane, ModelId, Usage } from './models.ts';
import { readWork, type Step } from './steps.ts';
import { applyEvent, newAnswer, Pacer, SseReader, type Answer, type Forgot, type Note, type Todo } from './stream.ts';

export type Message = {
  /** คงที่ตลอดอายุของข้อความในรายการ */
  key: string;
  id: number | null;
  role: 'user' | 'assistant';
  content: string;
  thinking: string;
  work: Step[];
  sources: { title: string; url: string }[];
  model: string;
  vote: number;
  starred: boolean;
  /** เวลาที่ส่ง (ms) */
  at: number;
  files?: { name: string; chars: number }[];
  /** รูปที่เพิ่งแนบ (ในเครื่อง) ก่อนเซิร์ฟเวอร์ตอบที่อยู่จริงกลับมา */
  pictures?: string[];
  streaming?: boolean;
  stopped?: boolean;
  /** เวลาเริ่มของคำตอบที่กำลังมา ใช้นับวินาที */
  start?: number;
  notes?: Note[];
  todos?: Todo[];
  forgot?: Forgot[];
  cost?: number;
  tokens?: { in: number; out: number } | null;
};
export type Attached = { name: string; text: string };
/** ข้อความที่จะส่ง · pictures = data URL ที่ย่อแล้ว (ไม่เกิน 1.5 MB ต่อรูป) */
export type Draft = { text: string; pictures?: string[]; files?: Attached[]; audio?: { name: string; data: string }[]; /** ข้อความนี้สั่ง /advisor นำหน้า: ถามที่ปรึกษาก่อนเริ่ม */ advisor?: Advise };
export type Choice = { model: ModelId; effort: Effort | null; /** ช่องพิเศษของโมเดล */ lane?: Lane; search?: boolean; folder?: number | null; sub?: number | null; /** Smart: Opus วางแผน อีกโมเดลลงมือ (เฉพาะแชตที่เป็นงาน) */ smart?: boolean; mcpOff?: number[]; skills?: number[]; /** ขนาดรูปเมื่อเลือกโมเดลสร้างภาพ */ size?: PictureSize; /** เปิดที่ปรึกษาไว้ */ advisor?: Advise };
export type Queued = { key: string; draft: Draft };
export type Phase = 'idle' | 'sending' | 'answering' | 'reconnecting';
export type Snapshot = {
  id: number | null; title: string; folder: number | null; messages: Message[]; phase: Phase; trouble: Trouble | null; queue: Queued[];
  /** ยังมีข้อความเก่ากว่านี้ที่เซิร์ฟเวอร์ */
  older: boolean;
  loading: boolean;
  /** กำลังแสดงของที่เก็บไว้ในเครื่อง เพราะต่อเซิร์ฟเวอร์ไม่ได้ */
  offline: boolean;
  tasks: Task[];
  /** ข้อความถึงเลขนี้อยู่ในฉบับสรุปแล้ว AI อ่านจากฉบับสรุป (0 = ยังไม่เคยย่อ) */
  sum: number;
  /** ที่ปรึกษาในคำตอบล่าสุด */
  advisor: AdvisorLive | null;
};
export type Task = { id: number; title: string; status: 'queued' | 'running' | 'done' | 'failed' | 'stopped'; step?: { steps?: { at: number; t: string; ok: boolean }[]; todo?: Todo[] | null; doing?: string } | null; files?: string[]; error?: string | null; cost?: number; created_at: number; started_at?: number | null; finished_at?: number | null; told?: number | boolean | null; wait?: number | null };

type Wire = { id: number; role: 'user' | 'assistant'; content: string; thinking: string | null; sources: { title: string; url: string }[]; model: string | null; starred: boolean; vote: number; created_at: number; files?: { name: string; chars: number }[]; work?: unknown; tin?: number | null; tout?: number | null };
type Page = { chat: { id: number; title: string; folder_id?: number | null; sum?: number }; items: Wire[]; more: boolean };

/** ที่เก็บแชตในเครื่อง (core/cache.ts) */
export type Shelf = { readChat(id: number): Promise<{ title: string; messages: Message[]; older: boolean } | null>; saveChat(id: number, title: string, messages: Message[], older: boolean): Promise<void> };
export type Deps = {
  fetch: Fetch;
  /** เรียก API ปกติด้วยโทเคน (Session.api) */
  api<T>(path: string, o?: { method?: string; body?: unknown; signal?: AbortSignal }): Promise<T>;
  token(): string | null;
  shelf?: Shelf;
  /** ลิมิตใหม่หลังตอบเสร็จ */
  onUsage?(u: Usage): void;
  /** รายการแชตเปลี่ยน (มีแชตใหม่ ตั้งชื่อแล้ว หรือมีข้อความใหม่) */
  onChange?(chatId: number): void;
  /** ย่อแชตเสร็จหลังคำตอบ · at = จำนวน context ที่ผู้ใช้ตั้งไว้ (0 = ค่าปกติ) */
  onSummed?(at: number): void;
  now?(): number;
  /** เวลาที่ใช้รอ ย่อได้ในเทสต์ */
  waits?: Partial<Waits>;
};
type Waits = { /** ไม่มีข้อมูลเลยนานเท่านี้ = สายหลุด (เซิร์ฟเวอร์ส่ง ping ทุก 15 วินาที) */ silent: number; retry: number[]; stop: number; poll: number; first: number; /** ถามว่าย่อแชตเสร็จหรือยัง */ sum: number[] };
const WAITS: Waits = { silent: 33e3, retry: [600, 1500, 3000, 6000, 10e3, 15e3], stop: 4000, poll: 3000, first: 60e3, sum: [5e3, 8e3, 14e3, 25e3, 40e3] };

const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>(r => { const t = setTimeout(done, ms); function done() { clearTimeout(t); signal?.removeEventListener('abort', done); r(); } signal?.addEventListener('abort', done); });
let serial = 0;
const nextKey = (kind: string) => `${kind}${++serial}`;

export function fromWire(m: Wire): Message {
  return { key: 'm' + m.id, id: m.id, role: m.role, content: m.content, thinking: m.thinking ?? '', work: readWork(m.work), sources: Array.isArray(m.sources) ? m.sources : [], model: m.model ?? '', vote: m.vote || 0, starred: !!m.starred, at: m.created_at, ...(m.files ? { files: m.files } : {}), ...(m.tin || m.tout ? { tokens: { in: m.tin ?? 0, out: m.tout ?? 0 } } : {}) };
}

export class Conversation {
  /** ไม่ซ้ำกันในแต่ละครั้งที่เปิด · แชตใหม่ที่เพิ่งได้เลขยังเป็นตัวเดิม ช่องพิมพ์จึงไม่ถูกสร้างใหม่กลางคัน */
  readonly uid = ++serial;
  private deps: Deps;
  private waits: Waits;
  private listeners = new Set<() => void>();
  private s: Snapshot;
  /** คำตอบที่กำลังรับ */
  private run: { ac: AbortController; answer: Answer; key: string; stopped: boolean; kick(): void } | null = null;
  readonly pacer: { current: Pacer | null } = { current: null };
  private closed = false;
  private active = true;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSeen = 0;
  private idleTurns = 0;

  constructor(deps: Deps, o: { id?: number | null; title?: string; folder?: number | null } = {}) {
    this.deps = deps;
    this.waits = { ...WAITS, ...deps.waits };
    this.s = { id: o.id ?? null, title: o.title ?? '', folder: o.folder ?? null, messages: [], phase: 'idle', trouble: null, queue: [], older: false, loading: !!o.id, offline: false, tasks: [], sum: 0, advisor: null };
  }

  subscribe = (f: () => void): (() => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = (): Snapshot => this.s;
  private set(p: Partial<Snapshot>): void { this.s = { ...this.s, ...p }; for (const f of this.listeners) f(); }
  private now = () => (this.deps.now ?? Date.now)();
  get busy(): boolean { return this.s.phase !== 'idle'; }
  /** ไม่มีอะไรค้างแล้ว ปิดได้โดยไม่มีของหาย: ตอบจบ เก็บครบ คิวว่าง */
  get settled(): boolean { return !this.busy && !this.after && !this.s.queue.length; }
  private after = 0;

  // ---------- เปิดแชต ----------
  /** ของในเครื่องขึ้นก่อน แล้วค่อยแทนด้วยของเซิร์ฟเวอร์ · คำถามล่าสุดยังไม่มีคำตอบ = ต่อสตรีมที่เซิร์ฟเวอร์ยังทำอยู่ */
  async open(): Promise<void> {
    const id = this.s.id;
    if (!id) return this.set({ loading: false });
    const kept = await this.deps.shelf?.readChat(id).catch(() => null);
    if (this.closed) return;
    if (kept && !this.s.messages.length) this.set({ title: kept.title, messages: kept.messages, older: kept.older });
    await this.reload();
    if (!this.closed && this.waiting()) void this.answer({ resume: true, chat_id: id }, true);
    void this.watch();
  }
  private waiting(): boolean { return !this.busy && this.s.messages.at(-1)?.role === 'user'; }

  private rev = 0;
  /** อ่านหน้าล่าสุดจากเซิร์ฟเวอร์ · ข้อความเก่ากว่าที่โหลดไว้แล้วยังอยู่ */
  async reload(): Promise<boolean> {
    const id = this.s.id, rev = this.rev;
    if (!id) return false;
    try {
      const page = await this.deps.api<Page>(`/api/app/chats/${id}?limit=30`);
      if (this.closed || this.s.id !== id) return false;
      if (rev !== this.rev) return true; // ถามไว้ก่อนกดแก้หรือตอบใหม่: หน้านี้ยังมีคำตอบที่เพิ่งถูกแทน
      const fresh = page.items.map(fromWire), first = fresh[0]?.id ?? Infinity, before = this.s.messages.filter(m => m.id != null && m.id < first);
      const older = before.length ? this.s.older : page.more;
      const merged = this.carry([...before, ...fresh]), have = new Set(merged.map(m => m.key));
      // ส่งข้อความใหม่ไปแล้วระหว่างรอคำตอบของคำขอนี้: ของที่เซิร์ฟเวอร์ยังไม่ได้เก็บต้องอยู่ต่อ
      const local = this.busy ? this.s.messages.filter(m => m.id == null && !have.has(m.key)) : [];
      this.set({ title: page.chat.title, folder: page.chat.folder_id ?? null, sum: page.chat.sum ?? this.s.sum, messages: [...merged, ...local], older, loading: false, offline: false, ...(this.s.trouble?.load ? { trouble: null } : {}) });
      this.lastSeen = Math.max(this.lastSeen, fresh.at(-1)?.id ?? 0);
      this.keep();
      return true;
    } catch (e) {
      const t = troubleFrom(e), gone = e instanceof ApiError && e.status === 404;
      this.set({ loading: false, offline: t.code === 'offline', ...(gone ? { messages: [], trouble: { code: 'gone' } } : this.s.messages.length ? {} : { trouble: { ...t, code: t.code === 'offline' ? 'unread' as const : t.code, retry: true, load: true } }) });
      return false;
    }
  }
  /** key และของที่มีเฉพาะในเครื่องอยู่กับข้อความเดิม (รายการบนจอจึงไม่กระพริบ) */
  private carry(fresh: Message[]): Message[] {
    const old = this.s.messages;
    return fresh.map((m, i) => {
      const o = old.find(x => x.id != null && x.id === m.id) ?? old.find((x, k) => x.id == null && !(x.streaming && this.busy) && x.role === m.role && k >= i - 2 && (x.role === 'assistant' || m.content.startsWith(x.content.trim()) || saidOf(m.content).text === saidOf(x.content).text));
      if (!o) return m;
      return { ...m, key: o.key, ...(o.notes ? { notes: o.notes } : {}), ...(o.todos?.length ? { todos: o.todos } : {}), ...(o.forgot?.length ? { forgot: o.forgot } : {}), ...(o.cost ? { cost: o.cost } : {}), ...(o.stopped ? { stopped: true } : {}), ...(!m.work.length && o.work.length ? { work: o.work } : {}) };
    });
  }
  private keep(): void {
    const { id, title, messages, older } = this.s;
    if (id && !this.busy) void this.deps.shelf?.saveChat(id, title, messages.filter(m => m.id != null), older).catch(() => {});
  }

  private loadingOlder = false;
  async loadOlder(): Promise<void> {
    const { id, older, messages } = this.s, first = messages.find(m => m.id != null)?.id;
    if (!id || !older || !first || this.loadingOlder) return;
    this.loadingOlder = true;
    try {
      const page = await this.deps.api<Page>(`/api/app/chats/${id}?limit=30&before=${first}`);
      const have = new Set(this.s.messages.map(m => m.id));
      this.set({ messages: [...page.items.map(fromWire).filter(m => !have.has(m.id)), ...this.s.messages], older: page.more });
      this.keep();
    } catch { /* เลื่อนขึ้นอีกครั้งจะลองใหม่ */ } finally { this.loadingOlder = false; }
  }

  // ---------- ส่ง ----------
  /** คืน draft เมื่อเซิร์ฟเวอร์ไม่ได้รับ (ให้หน้าจอใส่กลับในช่องพิมพ์ ไม่ส่งเองโดยไม่บอก) · null = รับแล้วหรือเข้าคิวแล้ว */
  async send(draft: Draft, choice: Choice): Promise<Draft | null> {
    if (this.busy) { this.set({ queue: [...this.s.queue, { key: nextKey('q'), draft }] }); this.choice = choice; return null; }
    this.choice = choice;
    const said: Message = { key: nextKey('u'), id: null, role: 'user', content: draft.text, thinking: '', work: [], sources: [], model: '', vote: 0, starred: false, at: this.now(), ...(draft.pictures?.length ? { pictures: draft.pictures } : {}), ...(draft.files?.length ? { files: draft.files.map(f => ({ name: f.name, chars: f.text.length })) } : {}) };
    this.set({ messages: [...this.s.messages, said], trouble: null });
    const took = await this.answer({ ...this.wire(choice), text: draft.text, images: draft.pictures ?? [], files: draft.files ?? [], ...(draft.audio?.length ? { audio: draft.audio } : {}), ...(draft.advisor ? { advisor: draft.advisor } : {}), chat_id: this.s.id, ...(!this.s.id && this.s.folder ? { folder_id: this.s.folder } : {}) }, false, draft);
    if (took) return null;
    this.set({ messages: this.s.messages.filter(m => m.key !== said.key) });
    return draft;
  }
  /** ข้อความที่ไม่ได้มาจากช่องพิมพ์ (ปุ่มในการ์ด ผลของเครื่องมือ): ส่งไม่ได้ก็รออยู่ในคิว กดลองใหม่ได้ ไม่หาย · คืน false = ยังไม่ถึงเซิร์ฟเวอร์ */
  async tell(text: string, choice: Choice = this.choice): Promise<boolean> { const back = await this.send({ text }, choice); if (back) this.hold(back); return !back; }
  private hold(draft: Draft): void { const t = this.s.trouble; this.set({ queue: [{ key: nextKey('q'), draft }, ...this.s.queue], trouble: { ...(t ?? { code: 'other' }), code: !t || t.code === 'offline' ? 'held' : t.code, retry: true } }); }
  private choice: Choice = { model: 'auto', effort: null };
  /** ตัวเลือกล่าสุดของหน้าจอ ใช้กับข้อความในคิวและการตอบใหม่ */
  use(choice: Choice): void { this.choice = choice; }
  private wire(c: Choice): Record<string, unknown> {
    return { model_id: c.model, effort: c.effort, ...(c.lane ? { lane: c.lane } : {}), search: !!c.search, ...(c.sub ? { sub_id: c.sub } : {}), ...(c.smart ? { smart: true } : {}), ...(c.mcpOff?.length ? { mcp_off: c.mcpOff } : {}), ...(c.skills?.length ? { skill_ids: c.skills } : {}), ...(c.size ? { img_size: PICTURE[c.size] } : {}), ...(c.advisor ? { advisor: c.advisor } : {}) };
  }

  async regenerate(choice: Choice = this.choice): Promise<void> {
    if (this.busy || !this.s.id) return;
    this.rev++;
    const last = this.s.messages.at(-1), kept = last?.role === 'assistant' ? last : null;
    this.set({ messages: kept ? this.s.messages.slice(0, -1) : this.s.messages, trouble: null });
    if (!await this.answer({ ...this.wire(choice), regenerate: true, chat_id: this.s.id }, true) && kept && this.s.messages.at(-1)?.role === 'user') this.set({ messages: [...this.s.messages, kept] }); // เซิร์ฟเวอร์ไม่รับ: คำตอบเดิมยังอยู่
  }
  /** แก้ข้อความเดิมแล้วให้ตอบใหม่จากตรงนั้น · คืน false = เซิร์ฟเวอร์ไม่รับ ของเดิมกลับมา */
  async edit(message: Message, text: string, choice: Choice = this.choice): Promise<boolean> {
    const at = this.s.messages.findIndex(m => m.key === message.key), before = this.s.messages;
    if (this.busy || at < 0 || !message.id || !this.s.id) return false;
    this.rev++;
    this.set({ messages: [...before.slice(0, at), { ...before[at]!, content: text, files: undefined, pictures: undefined }], trouble: null });
    const ok = await this.answer({ ...this.wire(choice), edit_id: message.id, text, chat_id: this.s.id }, true);
    if (!ok) this.set({ messages: before });
    return ok;
  }
  /** ลองใหม่หลังล้ม: คำถามค้างอยู่ที่เซิร์ฟเวอร์ */
  async retry(choice: Choice = this.choice): Promise<void> {
    if (this.s.trouble?.load) { await this.reload(); if (this.waiting()) void this.answer({ resume: true, chat_id: this.s.id }, true); return void this.watch(); }
    if (this.s.id && this.s.messages.at(-1)?.role === 'user') return this.regenerate(choice);
    if (this.s.queue.length) { this.choice = choice; this.set({ trouble: null }); return this.next(); }
    if (this.s.id) await this.reload();
  }
  dismiss(): void { this.set({ trouble: null }); }

  dropQueued(key: string): void { this.set({ queue: this.s.queue.filter(q => q.key !== key) }); }
  editQueued(key: string, text: string): void { this.set({ queue: text.trim() ? this.s.queue.map(q => q.key === key ? { ...q, draft: { ...q.draft, text: text.trim() } } : q) : this.s.queue.filter(q => q.key !== key) }); }
  private next(): void {
    const [first, ...rest] = this.s.queue;
    if (!first || this.busy || this.closed || this.s.trouble) return;
    this.set({ queue: rest });
    void this.send(first.draft, this.choice).then(back => { if (back) this.hold(back); });
  }

  // ---------- หยุด ----------
  /** ข้อความที่ได้มาแล้วอยู่ครบ · เซิร์ฟเวอร์บันทึกส่วนนั้นให้ */
  async stop(): Promise<void> {
    const r = this.run;
    if (!r && this.art) { this.set({ messages: this.s.messages.filter(m => m.key !== this.art), phase: 'idle' }); this.art = null; return; } // รูปสั่งยกเลิกที่ผู้ให้บริการไม่ได้: เลิกรอ เสร็จแล้วจะขึ้นในแชตเอง
    if (!r || r.stopped) return;
    r.stopped = true;
    this.draw(true);
    const id = this.s.id ?? r.answer.chatId;
    await this.deps.api('/api/chat', { body: { stop: true, chat_id: id } }).catch(() => {});
    setTimeout(() => r.ac.abort(), this.waits.stop); // ปกติสตรีมปิดเองทันทีหลังบันทึก
  }

  // ---------- รับคำตอบ ----------
  private draw(final = false): void {
    const r = this.run;
    if (!r) return;
    const a = r.answer, live = !final && !r.stopped && !a.done;
    const m: Message = { key: r.key, id: a.messageId, role: 'assistant', content: a.content, thinking: a.thinking, work: a.work, sources: a.sources, model: a.model, vote: 0, starred: false, at: a.start || this.now(), streaming: live, start: a.start, notes: a.notes, todos: a.todos, forgot: a.forgot, cost: a.cost, tokens: a.tokens, ...(r.stopped ? { stopped: true } : {}) };
    const list = this.s.messages, i = list.findIndex(x => x.key === r.key);
    this.set({ messages: i < 0 ? [...list, m] : list.map((x, k) => k === i ? m : x), ...(a.advisor !== this.s.advisor && (a.advisor || a.start) ? { advisor: a.advisor } : {}) });
  }
  /** เปลี่ยนการตั้งค่าที่ปรึกษา: แถบเลิกพูดถึงคำตอบก่อน */
  forgetAdvisor(): void { if (this.s.advisor && !this.busy) this.set({ advisor: null }); }
  /** เซิร์ฟเวอร์กำลังย่อแชตหลังตอบเสร็จ: ถามเป็นระยะจนเสร็จ */
  private async squeezed(id: number, model: Choice['model']): Promise<void> {
    const was = this.s.sum;
    for (const ms of this.waits.sum) {
      await sleep(ms); if (this.closed || this.s.id !== id) return;
      const r = await this.deps.api<{ sum?: number; compact_at?: number }>(`/api/context?chat_id=${id}&model_id=${model === 'auto' ? '' : model}`).catch(() => null);
      if (this.closed || this.s.id !== id) return;
      if ((r?.sum ?? 0) > was) { this.set({ sum: r!.sum! }); this.deps.onSummed?.(r!.compact_at ?? 0); return; }
    }
  }

  /** ส่งคำขอแล้วรับจนจบ ต่อเองเมื่อสายหลุด · คืน false = เซิร์ฟเวอร์ไม่รับคำขอ (ไม่มีอะไรถูกบันทึก) */
  private async answer(body: Record<string, unknown>, quiet: boolean, draft?: Draft): Promise<boolean> {
    const ac = new AbortController(), r = { ac, answer: newAnswer(), key: nextKey('a'), stopped: false, kick: () => {} }, resuming = body.resume === true;
    this.run = r;
    const pacer = new Pacer(() => { if (this.run === r && !r.stopped) this.draw(); }, 20);
    this.pacer.current = pacer;
    const from0 = this.now();
    let reader = new SseReader(), run = '', got = false, tries = 0, ask: Record<string, unknown> = body, idle = false, fail: Trouble | null = null;
    this.set({ phase: resuming ? 'reconnecting' : 'sending' });
    if (!resuming) this.draw(); // จุดไฟ "กำลังอ่านคำถาม" ขึ้นทันที
    const end = (took: boolean) => {
      pacer.stop();
      if (this.run === r) { this.run = null; this.pacer.current = null; }
      return took;
    };
    for (;;) {
      let lost: unknown = null;
      try {
        const res = await this.once(got, r, signal => this.deps.fetch(BASE + '/api/chat', { method: 'POST', headers: { accept: 'text/event-stream', 'content-type': 'application/json', authorization: 'Bearer ' + (this.deps.token() ?? '') }, body: JSON.stringify(ask), credentials: 'omit', signal }));
        if (!res.ok) {
          const data = await res.json().catch(() => null) as Record<string, unknown> | null;
          if (res.status === 401) await this.deps.api('/api/app/chats?limit=1').catch(() => {}); // ให้ Session พาไปหน้าล็อกอิน
          if (got && res.status >= 500) throw new Error('server ' + res.status);
          fail = troubleOf(res.status, data);
          if (!got) {
            this.set({ messages: this.s.messages.filter(m => m.key !== r.key), phase: 'idle', trouble: resuming ? null : fail });
            if (fail.usage) this.deps.onUsage?.(fail.usage);
            if (fail.code === 'busy' && draft) { // AI กำลังตอบอยู่ (อีกเครื่องส่งมา หรืองานเบื้องหลังเพิ่งเสร็จ): ข้อความนี้เข้าคิว ส่งให้เองเมื่อคำตอบนั้นจบ
              end(true);
              this.set({ trouble: null, messages: this.s.messages.filter(m => !(m.id == null && m.role === 'user' && m.content === draft.text)), queue: [{ key: nextKey('q'), draft }, ...this.s.queue] });
              if (data?.live) void this.reload().then(() => { if (!this.closed && !this.busy) void this.answer({ resume: true, chat_id: this.s.id }, true); }); else void this.watch();
              return true;
            }
            return end(false);
          }
          break;
        }
        const from = res.headers?.get('x-kyber-from'), id = res.headers?.get('x-kyber-run') ?? '';
        if (!/event-stream/.test(res.headers?.get('content-type') ?? 'text/event-stream')) { idle = true; break; } // {idle:true}: ตอบจบไปนานแล้ว อ่านจากแชต
        if (got && (from === '0' || (run && id && id !== run))) { r.answer = newAnswer(); reader = new SseReader(); } // คนละคำตอบ: ล้างของเดิม
        run = id || run;
        got = true;
        this.set({ phase: 'answering' });
        await this.read(res.body!, r, reader, pacer);
        if (r.answer.done || r.stopped) break;
        if (r.answer.error) { fail = { ...troubleOf(200, { error: r.answer.error }), retry: true }; break; }
        idle = true; break; // ปิดสายโดยไม่มีเหตุการณ์จบ: อ่านผลจากแชต
      } catch (e) {
        if (this.closed) return end(true);
        if (r.stopped) break;
        lost = e;
        if (e instanceof Error && e.message === 'woken') tries = 0; // เน็ตเพิ่งเปลี่ยนหรือเพิ่งเปิดแอป: เริ่มนับใหม่ ไม่ต้องรอนานตามครั้งที่พลาดบนเน็ตเก่า
      }
      if (lost) {
        // ยังไม่รู้ว่าเซิร์ฟเวอร์ได้รับไหม: ถามก่อน ห้ามส่งซ้ำเอง
        if (!got) {
          const here = await this.received(draft, from0, resuming);
          if (here === 'no') { this.set({ messages: this.s.messages.filter(m => m.key !== r.key), phase: 'idle', trouble: { code: 'offline' } }); return end(false); }
          if (here === 'answered') { idle = true; got = true; break; }
          got = true;
        }
        const cid = this.s.id ?? r.answer.chatId;
        if (!cid || tries >= 60) { fail = { code: 'lost', retry: true }; break; }
        this.set({ phase: 'reconnecting' });
        const wait = this.waits.retry[Math.min(tries++, this.waits.retry.length - 1)]!;
        await Promise.race([sleep(wait, ac.signal), new Promise<void>(ok => { r.kick = ok; })]);
        if (this.closed) return end(true);
        if (r.stopped) break;
        ask = { resume: true, chat_id: cid, from: reader.count, ...(run ? { run } : {}) };
      }
    }
    end(true);
    this.finish(r, { idle, fail, quiet, mine: !resuming });
    return true;
  }

  /** หนึ่งครั้งของการเรียก · ต่อสายเดิมอยู่ (again) แล้วเน็ตเปลี่ยน: ทิ้งครั้งที่ค้างบนเน็ตเก่าแล้วลองใหม่ทันที · ครั้งแรกที่ส่งคำถามห้ามทิ้ง เซิร์ฟเวอร์อาจได้รับไปแล้ว */
  private async once<T>(again: boolean, r: NonNullable<Conversation['run']>, go: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (!again) return go(r.ac.signal);
    const one = new AbortController(), stop = () => one.abort();
    if (r.ac.signal.aborted) stop(); else r.ac.signal.addEventListener('abort', stop); // ปิดแชตหรือกดหยุดต้องปิดสายนี้ด้วย รวมตอนที่อ่านคำตอบอยู่
    try {
      const res = go(one.signal); res.catch(() => {});
      return await Promise.race([res, new Promise<never>((_, no) => { r.kick = () => { no(new Error('woken')); one.abort(); }; })]);
    } finally { r.kick = () => {}; }
  }

  private async read(body: NonNullable<Awaited<ReturnType<Fetch>>['body']>, r: NonNullable<Conversation['run']>, reader: SseReader, pacer: Pacer): Promise<void> {
    const rd = body.getReader(), dec = new TextDecoder();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      for (;;) {
        const quiet = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('silent')), this.waits.silent); r.kick = () => no(new Error('woken')); });
        quiet.catch(() => {});
        const { done, value } = await Promise.race([rd.read(), quiet]);
        clearTimeout(timer);
        if (done) return;
        for (const e of reader.push(dec.decode(value, { stream: true }))) {
          if (r.stopped && (e.t || e.th || e.step)) continue; // กดหยุดแล้ว: ข้อความที่เห็นต้องไม่ขยับอีก
          applyEvent(r.answer, e, this.now());
          if (e.chat_id && !this.s.id) { this.set({ id: e.chat_id }); this.deps.onChange?.(e.chat_id); }
        }
        if (r.answer.done) return;
        pacer.touch();
      }
    } finally { clearTimeout(timer); r.kick = () => {}; void rd.cancel().catch(() => {}); }
  }

  /** สายหลุดก่อนได้คำตอบแรก: เซิร์ฟเวอร์ได้รับข้อความนี้แล้วหรือยัง */
  private async received(draft: Draft | undefined, since: number, resuming: boolean): Promise<'yes' | 'no' | 'answered'> {
    if (resuming) return 'yes';
    const mine = (m: Wire | undefined) => !!m && m.role === 'user' && (!draft || saidOf(m.content).text === draft.text.trim()) && m.created_at > since - 120e3;
    for (let i = 0; i < 4; i++) {
      try {
        let id = this.s.id;
        if (!id) {
          const { items } = await this.deps.api<{ items: { id: number; created_at: number }[] }>('/api/app/chats?limit=5');
          id = items.filter(c => c.created_at > since - 120e3).sort((a, b) => b.id - a.id)[0]?.id ?? null;
          if (!id) return 'no';
        }
        const { items } = await this.deps.api<Page>(`/api/app/chats/${id}?limit=2`), last = items.at(-1);
        const ok = mine(last) ? 'yes' : last?.role === 'assistant' && mine(items.at(-2)) ? 'answered' : 'no';
        if (ok !== 'no' && !this.s.id) { this.set({ id }); this.deps.onChange?.(id); }
        return ok;
      } catch (e) {
        if (!(e instanceof ApiError) || (e.status !== 0 && e.status < 500)) return 'no';
        await sleep(this.waits.retry[i] ?? 3000, this.run?.ac.signal);
        if (this.closed) return 'no';
      }
    }
    return 'no';
  }

  private finish(r: NonNullable<Conversation['run']>, o: { idle: boolean; fail: Trouble | null; quiet: boolean; mine: boolean }): void {
    const a = r.answer, empty = !a.content.replace(/\u2063/g, '').trim() && !a.thinking.replace(/\u0001/g, '').trim(); // มีแต่ขั้นตอน ไม่มีคำตอบ = ไม่มีอะไรถูกบันทึก (เหมือนเว็บ)
    const drop = empty || (o.idle && !a.done);
    this.run = r; if (!drop) this.draw(true); this.run = null;
    const trouble = o.fail ?? (a.error ? { ...troubleOf(200, { error: a.error }), retry: true } : empty && !o.idle && !r.stopped ? { code: 'empty' as const, retry: true } : null);
    if (this.s.advisor?.ask) this.set({ advisor: { ...this.s.advisor, ask: 0 } }); // หยุดหรือสายหลุดระหว่างถาม
    this.set({ phase: 'idle', trouble, ...(drop ? { messages: this.s.messages.filter(m => m.key !== r.key) } : {}) });
    if (a.usage) this.deps.onUsage?.(a.usage);
    const id = this.s.id;
    if (!id) return;
    this.lastSeen = Math.max(this.lastSeen, a.messageId ?? 0);
    this.deps.onChange?.(id);
    if (a.squeeze) void this.squeezed(id, this.choice.model);
    this.after++;
    void (async () => {
      // เลขของข้อความผู้ใช้ รูปที่เก็บแล้ว และคำตอบที่ถูกหยุด มาจากเซิร์ฟเวอร์ · ไม่มีเน็ตก็ใช้ของที่ได้มาแล้ว
      if (r.stopped) await sleep(300);
      await this.reload();
      const art = !trouble && !r.stopped && o.mine ? parseImage(a.content) : null; // AI สั่งสร้างรูป: เครื่องที่ส่งคำถามเป็นคนสั่งต่อ (เหมือนเว็บ) เครื่องอื่นที่เปิดแชตเดียวกันไม่สั่งซ้ำ
      if (art && paintable(art.prompt)) await this.paint(art.prompt, { silent: true, size: art.size });
      if (!trouble && !r.stopped) this.next();
      void this.watch();
    })().finally(() => { this.after--; if (!this.closed) this.set({}); });
  }

  // ---------- สร้างรูป ----------
  private art: string | null = null;
  /** silent = AI เป็นคนสั่ง ไม่มีข้อความฝั่งผู้ใช้ · ปิดแอประหว่างรอ เซิร์ฟเวอร์ยังทำจนเสร็จและเก็บไว้ในแชต */
  async paint(prompt: string, o: { silent?: boolean; size?: PictureSize; pictures?: string[] } = {}): Promise<void> {
    if (this.busy || !prompt.trim()) return;
    const key = nextKey('a'), said = nextKey('u'), blank = { id: null, thinking: '', sources: [], model: '', vote: 0, starred: false, at: this.now() };
    this.art = key;
    this.set({ phase: 'answering', trouble: null, messages: [...this.s.messages, ...(o.silent ? [] : [{ ...blank, key: said, role: 'user' as const, content: '🎨 ' + prompt, work: [] }]), { ...blank, key, role: 'assistant' as const, content: '', work: [{ id: 'paint', k: 'image', g: 0, st: 'run' as const, at: 0 }], streaming: true, start: this.now() }] });
    try {
      const r = await this.deps.api<{ src: string; usage?: Usage }>('/api/image', { body: { prompt, chat_id: this.s.id, silent: !!o.silent, size: PICTURE[o.size ?? this.choice.size ?? 'sq'], ...(o.pictures?.length ? { images: o.pictures } : {}) } });
      if (this.closed) return;
      if (this.art !== key) return void this.reload();
      this.art = null;
      this.set({ messages: this.s.messages.map(m => m.key === key ? { ...m, content: `![${prompt.slice(0, 80).replace(/[[\]\s]+/g, ' ').trim()}](${r.src})`, work: [], streaming: false } : m), phase: 'idle' });
      if (r.usage) this.deps.onUsage?.(r.usage);
      if (this.s.id) this.deps.onChange?.(this.s.id);
      await this.reload();
    } catch (e) {
      if (this.closed || this.art !== key) return;
      this.art = null;
      this.set({ messages: this.s.messages.filter(m => m.key !== key && m.key !== said), phase: 'idle', trouble: troubleFrom(e) });
    }
  }

  // ---------- แอปกลับมาหน้าจอ / เน็ตกลับมา ----------
  /** เปิดแอปกลับมา: สายที่ค้างไว้อาจตายไปแล้วโดยไม่มีใครบอก ต่อใหม่จากตำแหน่งเดิมทันที */
  wake(): void {
    this.active = true;
    if (this.run) return this.run.kick();
    if (!this.s.id) return;
    void this.reload().then(ok => { if (ok && this.waiting()) void this.answer({ resume: true, chat_id: this.s.id }, true); return this.watch(); });
  }
  sleep(): void { this.active = false; if (this.pollTimer) clearTimeout(this.pollTimer); this.pollTimer = null; }
  close(): void { this.closed = true; this.sleep(); this.pacer.current?.stop(); this.run?.ac.abort(); this.listeners.clear(); }

  // ---------- งานเบื้องหลังของแชตนี้ (astracode/src/bg.js) ----------
  /** ถามเฉพาะแชตที่เคยมีงานเบื้องหลัง และเฉพาะตอนที่ยังมีเรื่องค้าง */
  async watch(): Promise<void> {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = null;
    const id = this.s.id;
    if (!id || this.closed || !this.active) return;
    if (!this.s.tasks.length && !this.s.messages.some(m => m.content.includes('[[bg:') || autoSaid(m.content) === 'tasks')) return;
    let gap = 0;
    try {
      const d = await this.deps.api<{ tasks: Task[]; last: number; turn: boolean }>(`/api/tasks?chat=${id}`);
      if (this.closed || this.s.id !== id) return;
      if (JSON.stringify(d.tasks) !== JSON.stringify(this.s.tasks)) this.set({ tasks: d.tasks });
      const live = d.tasks.some(t => t.status === 'queued' || t.status === 'running'), told = d.tasks.every(t => t.told || t.status === 'queued' || t.status === 'running');
      if (!this.busy && (d.last > this.lastSeen || d.turn)) {
        if (d.last > this.lastSeen) { this.lastSeen = d.last; await this.reload(); }
        if (this.waiting() && (d.turn || autoSaid(this.s.messages.at(-1)!.content) === 'tasks')) { this.idleTurns = d.turn ? this.idleTurns + 1 : 9; if (this.idleTurns < 12) { void this.answer({ resume: true, chat_id: id }, true); return; } }
      }
      if (!d.turn) this.idleTurns = 0;
      gap = live || d.turn ? this.waits.poll : told ? 0 : d.tasks.some(t => t.wait) ? 30e3 : this.waits.poll;
      if (!gap && !this.busy) this.next();
    } catch { gap = 10e3; }
    if (gap && !this.closed && this.active) this.pollTimer = setTimeout(() => void this.watch(), gap);
  }
  async stopTask(id: number): Promise<void> { await this.deps.api(`/api/tasks/${id}/stop`, { method: 'POST' }); await this.watch(); }

  // ---------- ปุ่มใต้คำตอบ ----------
  private patch(key: string, p: Partial<Message>): void { this.set({ messages: this.s.messages.map(m => m.key === key ? { ...m, ...p } : m) }); this.keep(); }
  async vote(m: Message, vote: 1 | -1): Promise<void> {
    if (!m.id) return;
    const to = m.vote === vote ? 0 : vote;
    this.patch(m.key, { vote: to });
    try { await this.deps.api('/api/feedback', { body: { message_id: m.id, vote: to } }); } catch (e) { this.patch(m.key, { vote: m.vote }); throw e; }
  }
  async star(m: Message): Promise<void> {
    if (!m.id) return;
    this.patch(m.key, { starred: !m.starred });
    try { await this.deps.api(`/api/messages/${m.id}/star`, { method: 'POST', body: { on: !m.starred } }); } catch (e) { this.patch(m.key, { starred: m.starred }); throw e; }
  }
  report(m: Message, reason: string): Promise<unknown> { return this.deps.api('/api/report', { body: { message_id: m.id, reason } }); }

  /** ตอบคำขออนุญาตของ AI ในแชตนี้ · อนุญาตแล้วผลของเครื่องมือกลับไปให้ AI ทำต่อเอง (แบบเดียวกับเว็บ) */
  async decide(id: number, decision: 'once' | 'always' | 'all' | 'deny', choice: Choice = this.choice): Promise<{ status: string }> {
    const v = await this.deps.api<{ status: string; server?: string; tool?: string; result?: string }>('/api/connectors/approve/' + id, { body: { decision } });
    if (decision !== 'deny' && v.status !== 'running') void this.tell(allowedText(v), choice); // ไม่รอคำตอบของ AI: การ์ดต้องบอกผลทันที
    return v;
  }
}
export { call };
