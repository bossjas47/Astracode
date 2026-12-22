import { ApiError, BASE, call, type Fetch } from './api.ts';

// การล็อกอินของแอป (ฝั่งเซิร์ฟเวอร์: astracode/src/appapi.js)
// แอปสุ่มรหัสลับ v เก็บไว้เอง ส่งแค่ SHA-256 ของมันไปกับหน้า /app/auth ในเบราว์เซอร์ → ผู้ใช้กดยืนยัน → ตั๋วกลับมาทาง App Links
// → แลกตั๋ว + v เป็นโทเคน · แอปอื่นที่ได้ตั๋วไปจึงใช้ไม่ได้ และตั๋วที่แอปไม่ได้ขอเอง (s ไม่ตรง) แอปไม่รับ

export type User = { id: number; email: string };
export type State = { at: 'loading' } | { at: 'out'; error?: string } | { at: 'in'; user: User };
/** ที่เก็บที่เข้ารหัสของเครื่อง */
export type Store = { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void>; del(key: string): Promise<void> };
export type Device = { fetch: Fetch; store: Store; random(bytes: number): string; sha256(text: string): Promise<string>; open(url: string): Promise<unknown>; name: string; /** เครื่องนี้อาจเคยมีแอปเดิม (Android) */ upgrade: boolean; /** ภาษาของเครื่อง */ lang: 'en' | 'th'; /** โทเคนแจ้งเตือนของเครื่อง (อ่านไม่ได้ = null) */ push(): Promise<string | null>; now?(): number };

const LOGIN = 'login', PENDING = 'pending', MOVED = 'moved', PENDING_MS = 15 * 60e3;
type Login = { token: string; user: User };
type Pending = { v: string; s: string; at: number };

const parse = <T>(text: string | null): T | null => { try { return text ? JSON.parse(text) as T : null; } catch { return null; } };

/** ตั๋วจากลิงก์กลับเข้าแอป · รับเฉพาะ https ของเรา ไม่รับ scheme ที่แอปไหนก็ส่งมาได้ */
export function ticketOf(url: string): { t: string; s: string } | null {
  if (!url.startsWith(BASE + '/app/return?')) return null;
  const q = new URLSearchParams(url.slice(url.indexOf('?') + 1).split('#')[0]), t = q.get('t') ?? '', s = q.get('s') ?? '';
  return /^[a-f0-9]{64}$/.test(t) && /^[a-f0-9]{16,64}$/.test(s) ? { t, s } : null;
}

export class Session {
  state: State = { at: 'loading' };
  token: string | null = null;
  private device: Device;
  private listeners = new Set<() => void>();
  private busy: Promise<void> | null = null;

  constructor(device: Device) {
    this.device = device;
  }

  subscribe = (f: () => void): (() => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = (): State => this.state;
  private set(state: State): void { this.state = state; for (const f of this.listeners) f(); }

  /** ตอนเปิดแอป: ใช้โทเคนที่เก็บไว้ ถ้าไม่มี ลองย้ายการล็อกอินจากแอปเดิมที่ติดตั้งทับไป */
  start(): Promise<void> {
    if (this.state.at !== 'loading') return Promise.resolve();
    return this.busy ??= (async () => {
      const saved = parse<Login>(await this.device.store.get(LOGIN));
      if (saved?.token) { this.token = saved.token; return this.set({ at: 'in', user: saved.user }); }
      if (!this.device.upgrade || await this.device.store.get(MOVED)) return this.set({ at: 'out' });
      try {
        await this.accept(await call<Login>(this.device.fetch, '/api/app/session', { body: { from: 'webview', ...await this.about() }, cookies: true }));
      } catch (e) {
        // เซิร์ฟเวอร์ตอบว่าไม่มีอะไรให้ย้าย = ไม่ต้องถามอีก · เน็ตไม่มีหรือเซิร์ฟเวอร์ล่ม = ลองใหม่ตอนเปิดแอปครั้งหน้า
        if (e instanceof ApiError && e.status === 401) await this.device.store.set(MOVED, '1');
        this.set({ at: 'out' });
      }
    })().finally(() => { this.busy = null; });
  }

  /** บอกเซิร์ฟเวอร์ว่าเครื่องไหนล็อกอิน · โทเคนแจ้งเตือนใช้ผูกของที่แอปเดิมลงทะเบียนไว้กับการล็อกอินนี้ ออกจากระบบแล้วเครื่องนี้จะได้ไม่ได้รับแจ้งเตือนต่อ */
  private async about(): Promise<{ device: string; lang: string; push?: string }> {
    const push = await this.device.push().catch(() => null);
    return { device: this.device.name, lang: this.device.lang, ...(push ? { push } : {}) };
  }

  private async accept({ token, user }: Login): Promise<void> {
    await this.device.store.set(LOGIN, JSON.stringify({ token, user })); // เก็บก่อนบอกว่าล็อกอินแล้ว: แอปถูกปิดกลางทางต้องไม่เสียโทเคนที่แลกมา
    await this.device.store.set(MOVED, '1');
    this.token = token;
    this.set({ at: 'in', user });
  }

  async login(): Promise<void> {
    const pending: Pending = { v: this.device.random(32), s: this.device.random(16), at: (this.device.now ?? Date.now)() };
    await this.device.store.set(PENDING, JSON.stringify(pending)); // ระบบอาจปิดแอประหว่างที่ผู้ใช้อยู่ในเบราว์เซอร์
    await this.device.open(`${BASE}/app/auth?c=${await this.device.sha256(pending.v)}&s=${pending.s}`);
  }

  /** ลิงก์กลับเข้าแอป · คืน false = ไม่ใช่ตั๋วที่เราขอ ไม่ทำอะไรเลย */
  async handle(url: string): Promise<boolean> {
    await this.start(); // ลิงก์ที่เปิดแอปขึ้นมาใหม่: อ่านของเดิมให้จบก่อน ไม่งั้นผลของสองอย่างทับกัน
    const got = ticketOf(url), pending = parse<Pending>(await this.device.store.get(PENDING));
    if (!got || !pending || got.s !== pending.s || (this.device.now ?? Date.now)() - pending.at > PENDING_MS) return false;
    await this.device.store.del(PENDING); // ตั๋วใช้ได้ครั้งเดียว ลิงก์เดิมที่ระบบส่งมาซ้ำต้องไม่ทำให้ขึ้นข้อผิดพลาดทับการล็อกอินที่สำเร็จแล้ว
    try {
      await this.accept(await call<Login>(this.device.fetch, '/api/app/session', { body: { t: got.t, v: pending.v, ...await this.about() } }));
    } catch (e) {
      this.set({ at: 'out', error: e instanceof ApiError ? e.code : 'unknown' });
    }
    return true;
  }

  /** เรียก API ด้วยโทเคน · ถูกยกเลิกจากเครื่องอื่นหรือหมดอายุ = กลับไปหน้าล็อกอินทันที */
  async api<T>(path: string, o: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
    const token = this.token;
    try {
      return await call<T>(this.device.fetch, path, { ...o, token });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && token && token === this.token) await this.forget();
      throw e;
    }
  }

  async logout(): Promise<void> {
    const token = this.token;
    await this.forget();
    if (token) await call(this.device.fetch, '/api/logout', { method: 'POST', token }).catch(() => {}); // ไม่มีเน็ตก็ต้องออกได้
  }

  private async forget(): Promise<void> {
    this.token = null;
    await this.device.store.del(LOGIN);
    this.set({ at: 'out' });
  }
}
