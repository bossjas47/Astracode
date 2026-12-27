import { clamp, Frame, hash, lerp, lutOf, type Art, type Mode } from './frame.ts';
import { crystal } from './crystal.ts';
import { ALIAS, GRID, LOGO } from './logos.ts';

// โลโก้ค่ายโมเดลเป็นจุดไฟที่ลอยและมีแสงกวาด: พอร์ตจาก hologram() ใน astracode/public/v1.js · ไฟติดจากล่างขึ้นบนตามระดับการคิด
/** คำแรกของชื่อโมเดล → ค่าย (ตรงกับ vendorKey ของเว็บ) */
export const makerKey = (name: string): string => { const raw = (name.trim().split(/\s+/)[0] ?? '').toLowerCase(); return raw === 'auto' || raw === 'อัตโนมัติ' ? 'auto' : ALIAS[raw] ?? raw; };
const NAMES: Record<string, string> = { auto: 'Auto', openai: 'OpenAI', claude: 'Claude', gemini: 'Gemini', deepseek: 'DeepSeek', x: 'xAI', meta: 'Meta', kimi: 'Kimi', zhipu: 'GLM' };
export const makerName = (name: string): string => NAMES[makerKey(name)] ?? (name.trim().split(/\s+/)[0] || 'Kyber');
/** ชื่อรุ่นโดยไม่ซ้ำชื่อค่าย (ตรงกับ short ของเว็บ) */
export const shortName = (name: string): string => { const w = name.trim().split(/\s+/); return w.length > 1 && !/^(auto|อัตโนมัติ)$/i.test(w[0]!) && w.slice(1).join(' ').length > 1 && /\p{L}/u.test(w.slice(1).join(' ')) ? w.slice(1).join(' ') : name; };
/** กลุ่มในหน้าเลือกโมเดล: DeepSeek Uncen อยู่กับ DeepSeek · Uncen ของค่ายอื่นอยู่ด้วยกันในช่อง Uncen */
export const groupKey = (m: { id: number; name: string }): string => { const v = makerKey(m.name); return m.id && v !== 'deepseek' && /uncen/i.test(m.name) ? 'uncen' : v; };
/** แถวค่าย n ช่อง · Uncen มีที่เสมอ · กลุ่มที่เกินมา ถ้าใช้ล่าสุด (saved) ได้ช่องสุดท้ายที่ไม่ใช่ Uncen จะได้กลับไปหาได้หลังสลับค่าย · all = กลุ่มทั้งหมดตามลำดับ now = กลุ่มที่เลือกอยู่ */
export const slotsOf = (all: readonly string[], now: string, saved: string | null | undefined, n: number): string[] => {
  const a = all.slice(0, n); if (all.includes('uncen') && !a.includes('uncen')) a[n - 1] = 'uncen';
  const x = a.includes(now) ? saved : now, end = a.at(-1) === 'uncen' ? a.length - 2 : a.length - 1;
  if (x && !a.includes(x) && (x === now || all.includes(x))) { if (a.length < n) a.push(x); else if (a[end] !== now) a[end] = x; }
  return a;
};
/** แถวกว้างเท่านี้ใส่ได้กี่ค่าย: ช่องละ 44dp ขึ้นไป */
export const placesOf = (width: number): number => Math.min(8, Math.max(5, Math.floor((width || 328) / 44)));

type Cell = { u: number; v: number; c: number; e: number; h: number };
type Figure = { n: number; pet: boolean; cells: Cell[] };
const made = new Map<string, Figure>();
export function figure(key: string): Figure {
  const got = made.get(key); if (got) return got;
  const f: Figure = { n: key === 'auto' ? 25 : 32, pet: key === 'auto', cells: [] };
  if (!f.pet) {
    const first = (key[0] ?? 'K').toUpperCase(), grid = GRID[LOGO[key] ? key : '=' + (GRID['=' + first] ? first : 'K')]!.replace(/~(\d+)~/g, (_, n: string) => '.'.repeat(+n));
    for (let k = 0; k < 1024; k++) { if (grid[k] === '.') continue; const i = k & 31, j = k >> 5, z = grid.charCodeAt(k) - 48; f.cells.push({ u: (i + 0.5) / 32, v: (j + 0.5) / 32, c: 0.36 + Math.floor(z / 5) / 7 * 0.64, e: (z % 5) / 2 - 1, h: hash(i, j) }); }
  }
  made.set(key, f); return f;
}
const HOLO = { light: { cold: 0xaaa79d, tone: 0.6, slope: 0.36, glint: -0.34, halo: 0.2, off: 0.5 }, dark: { cold: 0x60625c, tone: 0.66, slope: 0.3, glint: 0.3, halo: 0.3, off: 0.55 } } as const, CYAN = 0x14b8d9, PINK = 0xd9409a;
type Spark = { x: number; y: number; vx: number; vy: number; t: number; life: number };
export type Look = { stops: readonly string[]; mode: Mode; off: number };

export class Holo implements Art {
  wake?: () => void;
  private look: Look; private W: number; private y: number; private size: number;
  private fig = figure('auto'); private old: Figure | null = null; private wave = 1; private dir = 1; private rise = 1; private from = 0; private pow = 0.5; private want = 0.5; private tug = 0; private tugTo = 0; private t = 0; private sp: Spark[] = []; private busy = false;
  /** w = ความกว้างกระดาน · y = กลางโลโก้จากขอบบน · size = ความกว้างโลโก้ */
  constructor(look: Look, w: number, y = 126, size = 146) { this.look = look; this.W = w; this.y = y; this.size = size; }
  get fps(): number { return this.busy ? 60 : 30; }
  dress(look: Look, w: number): void { this.look = look; this.W = w; this.wake?.(); }
  power(p: number): void { if (p === this.want) return; this.want = p; this.wake?.(); }
  /** เปลี่ยนโลโก้ด้วยคลื่นจุด · way 1 = จากซ้ายไปขวา · ค่ายเดิมก็มีคลื่นผ่านให้รู้ว่ารุ่นเปลี่ยน */
  show(key: string, way = 1, still = false): void { const f = figure(key); this.old = f === this.fig ? f : this.fig; this.fig = f; this.dir = way || 1; this.wave = still ? 1 : 0; this.wake?.(); }
  /** ตอนแผงเปิด: โลโก้พุ่งขึ้นจากปุ่ม */
  open(key: string, from: number, power: number, still = false): void { this.fig = figure(key); this.old = null; this.wave = 1; this.pow = this.want = power; if (!still) { this.rise = 0.16; this.from = from; } this.wake?.(); }
  /** ดึงโลโก้ตามนิ้วที่ปัดชื่อรุ่น −1 ถึง 1 */
  pull(v: number): void { this.tugTo = clamp(v, -1, 1); this.wake?.(); }

  step(out: Frame, dt: number, still: boolean): boolean {
    this.t += dt;
    if (still) { this.pow = this.want; this.wave = this.rise = 1; this.old = null; this.sp.length = 0; this.tug = this.tugTo = 0; } else {
      this.pow += (this.want - this.pow) * Math.min(1, dt * 7);
      if (this.wave < 1) { this.wave = Math.min(1, this.wave + dt / 0.52); if (this.wave === 1) this.old = null; }
      if (this.rise < 1) { this.rise = Math.min(1, this.rise + (1.02 - this.rise) * Math.min(1, dt * 9)); if (this.rise > 0.995) this.rise = 1; }
      this.tug += (this.tugTo - this.tug) * Math.min(1, dt * 14); this.tugTo *= 1 - Math.min(1, dt * 6);
      const p = this.pow, os = this.size;
      if (this.sp.length < 40 && p > 0.3 && this.rise === 1 && Math.random() < dt * 26 * p * p) { const a = Math.random() * 6.3, r = os * (0.3 + Math.random() * 0.22); this.sp.push({ x: this.W / 2 + Math.cos(a) * r, y: this.y - Math.abs(Math.sin(a)) * r * 0.8, vx: (Math.random() - 0.5) * 12, vy: 12 + Math.random() * 34, t: 0, life: 0.7 + Math.random() }); }
    }
    this.busy = this.wave < 1 || this.rise < 1 || Math.abs(this.want - this.pow) > 0.02 || Math.abs(this.tugTo - this.tug) > 0.02;
    if (this.old && this.wave < 1) this.paint(out, this.old, -1, still);
    this.paint(out, this.fig, 1, still);
    const lut = lutOf(this.look.stops), light = this.look.mode === 'light';
    for (let i = this.sp.length - 1; i >= 0; i--) {
      const s = this.sp[i]!; s.t += dt; if (s.t > s.life) { this.sp.splice(i, 1); continue; } s.x += s.vx * dt; s.y -= s.vy * dt;
      const q = s.t / s.life; out.dot(Math.round(s.x / 5) * 5, Math.round(s.y / 5) * 5, 3, lut[((light ? 0.3 + 0.35 * q : 0.85 - 0.45 * q) * 63) | 0]!, (1 - q) ** 1.3 * 0.9);
    }
    return !still;
  }
  private paint(out: Frame, f: Figure, side: 1 | -1, still: boolean): void { // side 1 = ตัวใหม่ (หลังคลื่น) · -1 = ตัวเก่า (หน้าคลื่น)
    const k = HOLO[this.look.mode], lut = lutOf(this.look.stops), S = this.size * (f.pet ? 1.06 : 1) * this.rise, p = S / f.n, t = this.t, pow = this.pow, dir = this.dir, cx = this.W / 2 + this.tug * 16;
    const cy = (this.rise < 1 ? lerp(this.from, this.y, clamp((this.rise - 0.16) / 0.84)) : this.y) + (still ? 0 : Math.sin(t * 1.15) * 1.8), front = this.wave * 1.6 - 0.3, spin = t * 1.7, sweep = (t * 0.34) % 2.6 - 0.3, full = this.wave >= 1;
    let see = 1, hot = 0;
    const at = (u: number): boolean => { see = 1; hot = 0; if (full) return true; const z = clamp((front - (dir > 0 ? u : 1 - u)) / 0.24); see = side > 0 ? z : 1 - z; hot = 1 - Math.abs(z * 2 - 1); return see >= 0.03; };
    const X = (u: number): number => cx + (u - 0.5) * S - dir * hot * 5, Y = (v: number, h: number): number => cy + (v - 0.5) * S + (hot ? (h - 0.5) * 26 * hot : 0);
    if (f.pet) {
      const g = new Map<number, [number, number]>(); // วาดทับกันเหลือสีบนสุด
      crystal((x, y, rgb, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x > 24 || y > 24) return; g.set(y * 25 + x, [rgb, a]); }, 'idle', still ? 1 : t, pow, () => {});
      for (const [i, [rgb, a]] of g) { const u = (i % 25 + 1) / 25, v = ((i / 25 | 0) + 0.5) / 25; if (at(u)) out.dot(X(u), Y(v, hash(u * 25, v * 25)), p * 0.84 * (0.5 + 0.5 * see), rgb, a * see); }
      return;
    }
    // ชั้นล่าง = เงาสีเหลื่อมที่ขอบ ฟ้าซ้ายบน ชมพูขวาล่าง · ชั้นบน = ตัวโลโก้
    for (let layer = 0; layer < 2; layer++) for (const q of f.cells) {
      if (!layer && Math.abs(q.e) < 0.16) continue; if (!at(q.u)) continue;
      const x = X(q.u), y = Y(q.v, q.h), lit = clamp((pow * 1.3 - (1 - q.v) + (q.h - 0.5) * 0.36) / 0.16), s = p * 0.84 * q.c * (0.55 + 0.45 * see) * (1 + hot * 0.25);
      if (!layer) { const w = p * 0.56 * Math.sign(q.e); out.dot(x - w, y - w, s, q.e > 0 ? CYAN : PINK, see * Math.min(1, Math.abs(q.e) * 1.2) * (0.2 + 0.38 * lit)); continue; }
      if (lit < 0.99) out.dot(x, y, s, k.cold, see * (1 - lit) * 0.82);
      if (lit > 0.01) { const z = q.u + q.v - sweep, gl = still ? 0 : Math.exp(-z * z * 34), tone = clamp(k.tone + (q.v - 0.5) * k.slope + (still ? 0 : Math.sin(q.u * 6 - q.v * 4 - spin) * 0.07) + (q.h - 0.5) * 0.2 + gl * k.glint * pow + hot * 0.2); out.dot(x, y, s, lut[(tone * 63) | 0]!, see * lit); }
    }
  }
}
/** พื้นหลังของโลโก้: ช่องไฟที่ดับ จางหายเป็นวงกลม · ภาพนิ่ง วาดใหม่เมื่อธีมเปลี่ยน */
export class Bed implements Art {
  wake?: () => void; readonly fps = 1; private look: Look; private W: number; private y: number; private size: number;
  constructor(look: Look, w: number, y = 126, size = 146) { this.look = look; this.W = w; this.y = y; this.size = size; }
  dress(look: Look, w: number): void { this.look = look; this.W = w; this.wake?.(); }
  step(out: Frame): boolean { const R = this.size * 0.78, P = 6, C = Math.ceil(R * 1.34 / P), a = HOLO[this.look.mode].off; for (let i = -C; i <= C; i++) for (let j = -C; j <= C; j++) { const r = Math.hypot(i, j) * P / (R * 1.34); if (r < 1) out.dot(this.W / 2 + i * P, this.y + j * P, 3, this.look.off, (1 - r) ** 1.5 * a); } return false; }
}
export const haloOf = (mode: Mode, power: number): number => HOLO[mode].halo * (0.25 + 0.75 * power);
