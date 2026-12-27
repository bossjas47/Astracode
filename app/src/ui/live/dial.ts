import { clamp, Frame, hash, hex, int, lerp, ramp, type Art, type RGB } from './frame.ts';

// แถบไฟเลือกระดับการคิด: พอร์ตจาก dial() ใน astracode/public/dots.js · ไฟไหลตามระดับ ประกายที่ระดับบนสุด ปุ่มเลื่อนเป็นสปริง
const PITCH = 5, CELL = 3.5, ROWS = 4;
const CORE = [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1], [0, -2], [2, 0], [0, 2], [-2, 0], [1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]] as const;
export type DialLook = { stops: readonly string[]; off: string; knob: string; line: string };
/** กระดานยื่นเลยแถบออกไปให้ประกายลอยได้ */
export const BLEED = { x: 18, top: 46, h: 148 } as const;
/** ตำแหน่งของแถบบนกระดานกว้าง w: ox = ขอบซ้ายของช่องไฟ C = จำนวนคอลัมน์ k0–k1 = ช่วงที่ปุ่มเลื่อนไปได้ */
export const track = (w: number): { C: number; ox: number; oy: number; k0: number; k1: number } => { const C = Math.max(1, Math.floor((w - 48) / PITCH)), ox = (w - C * PITCH) / 2; return { C, ox, oy: BLEED.h / 2 - ROWS * PITCH / 2, k0: ox + 12, k1: ox + C * PITCH - 12 }; };
type Spark = { x: number; y: number; vx: number; vy: number; t: number; life: number };

export class Dial implements Art {
  wake?: () => void;
  private n: number; private near: number; private ranks: readonly number[]; private pos: number; private pow = 0; private vel = 0; private dragging = false; private held = false; private t = 0; private lit: Float32Array; private sp: Spark[] = []; private w: number; private moving = false;
  private stops!: RGB[]; private off!: number; private knob!: number; private line!: RGB;
  constructor(look: DialLook, w: number, ranks: readonly number[], near: number) { this.w = w; this.ranks = ranks; this.n = ranks.length; this.near = near; this.pos = this.at(near); this.lit = new Float32Array(track(w).C * ROWS); this.dress(look); }
  get fps(): number { return this.moving || this.dragging || this.sp.length ? 60 : 30; }
  dress(l: DialLook): void { this.stops = l.stops.map(hex); this.off = int(hex(l.off)); this.knob = int(hex(l.knob)); this.line = hex(l.line); this.wake?.(); }
  at(i: number): number { return this.n < 2 ? 0.5 : i / (this.n - 1); }
  private top(): boolean { return this.n > 2 && this.near === this.n - 1; }
  /** เปลี่ยนระดับ · burst = มีประกายพุ่งจากปุ่ม */
  set(i: number, burst = true): void { if (i === this.near) return; this.near = i; if (burst) { const k = 6 + 16 * (this.ranks[i] ?? 0), { k0, k1 } = track(this.w); for (let j = 0; j < k; j++) this.spark(lerp(k0, k1, this.pos) + (Math.random() - 0.5) * 46); } this.wake?.(); }
  /** นิ้วลาก: ปุ่มตามนิ้ว คืนระดับที่ใกล้ที่สุด · x = พิกัดบนกระดาน */
  drag(x: number): number { const { k0, k1 } = track(this.w); this.dragging = this.held = true; this.pos = clamp((x - k0) / (k1 - k0)); this.vel = 0; this.wake?.(); return Math.round(this.pos * (this.n - 1)); }
  release(): void { this.dragging = this.held = false; this.wake?.(); }
  private spark(x: number): void { if (this.sp.length >= 90) return; const up = Math.random() < 0.5 ? -1 : 1, { oy } = track(this.w); this.sp.push({ x, y: oy + (up < 0 ? -2 : ROWS * PITCH + 2), vx: (Math.random() - 0.5) * 26, vy: up * (14 + Math.random() * 44), t: 0, life: 0.55 + Math.random() * 0.95 }); }

  step(out: Frame, dt: number, still: boolean): boolean {
    this.t += dt; const { C, ox, oy, k0, k1 } = track(this.w), goal = this.dragging ? this.pos : this.at(this.near), want = this.ranks[this.near] ?? 0; let move = this.dragging;
    if (still) { this.pos = goal; this.pow = want; this.sp.length = 0; } else {
      if (!this.dragging) { this.vel += ((goal - this.pos) * 260 - this.vel * 24) * dt; this.pos += this.vel * dt; if (Math.abs(goal - this.pos) > 0.0005 || Math.abs(this.vel) > 0.002) move = true; else { this.pos = goal; this.vel = 0; } }
      this.pow += (want - this.pow) * Math.min(1, dt * 7); if (Math.abs(want - this.pow) > 0.004) move = true;
      if (this.top() && Math.random() < dt * 46) this.spark(lerp(ox, k1 + 14, Math.random() ** 0.6));
    }
    this.moving = move;
    const now = this.t, kx = lerp(k0, k1, this.pos), hot = clamp(this.pow), mid = BLEED.h / 2, stops = this.stops, floor = clamp((hot - 0.3) / 0.5), knobC = (kx - ox) / PITCH; let busy = false;
    const cell = (c: number, r: number, rgb: number, a: number): void => out.dot(ox + (c + 0.5) * PITCH, oy + (r + 0.5) * PITCH, CELL, rgb, a);
    if (hot > 0.05) out.glow(kx, mid, 24 + 48 * hot, int(ramp(stops, 0.55)), 0.5 * hot, 9);
    for (let c = 0; c < C; c++) for (let r = 0; r < ROWS; r++) {
      if ((c === 0 || c === C - 1) && (r === 0 || r === ROWS - 1)) continue; // มุมมน
      const i = c * ROWS + r, f = clamp((c + 0.5) / Math.max(1, knobC)), on = hot > 0.04 && c + 0.5 < knobC && hash(c, r) < lerp(floor, 1, f ** 1.7) * clamp(hot * 3.2) ? 1 : 0;
      let a = this.lit[i]!; if (still) a = on; else { a += (on - a) * Math.min(1, dt * (on ? 9 : 14)); if (Math.abs(on - a) > 0.01) busy = true; if (on && hot > 0.4 && Math.random() < 0.0016 * hot) a = 0.15; } this.lit[i] = a;
      if (a < 0.99) cell(c, r, this.off, 0.9 * (1 - a));
      if (a > 0.01) cell(c, r, int(ramp(stops, 0.14 + 0.72 * f * (0.45 + 0.55 * hot) + (hash(r + 9, c) - 0.5) * 0.22 + (still ? 0 : Math.sin(c * 0.33 - now * (2 + 4 * hot)) * 0.1 * hot))), a);
    }
    for (let i = this.sp.length - 1; i >= 0; i--) { const s = this.sp[i]!; s.t += dt; if (s.t > s.life) { this.sp.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.vy *= 1 - 1.1 * dt; const p = s.t / s.life; cell(Math.round((s.x - ox) / PITCH), Math.round((s.y - oy) / PITCH), int(ramp(stops, 0.8 - 0.5 * p)), (1 - p) ** 1.2); }
    const R = this.held ? 18.5 : 17; for (let i = 0; i < 4; i++) out.disc(kx, mid + 2, R + 5 - i * 1.6, 0x14100c, 0.05); // เงาใต้ปุ่ม
    out.disc(kx, mid, R, this.knob); const ring = hot > 0.04 ? int(ramp([this.line, ...[ramp(stops, 0.62)]], 0.35 + 0.6 * hot)) : int(this.line); out.disc(kx, mid, R, ring); out.disc(kx, mid, R - 1.4, this.knob);
    const dots = Math.round(lerp(1, 21, hot)), beat = this.top() && !still ? 0.82 + 0.18 * Math.sin(now * 5) : 1; // จุดกลางปุ่ม 1 → 21 จุดตามระดับ
    CORE.forEach(([x, y], i) => { const on = i < dots && hot > 0.04; out.dot(kx + x * 4.1, mid + y * 4.1, 3, on ? int(ramp(stops, 0.45 + 0.4 * hot * (1 - i / 30))) : this.off, on ? beat : i < dots ? 1 : 0.55); });
    return !still && (busy || this.sp.length > 0 || hot > 0.4 || move);
  }
}
/** ความกว้างโดยประมาณของป้าย (ฟอนต์ของแอป ตัวหนากว่าปกติ) เผื่อขอบไว้ให้ไม่ถูกตัดเป็นจุดสามจุด */
export const wordWidth = (text: string, size = 13): number => { let w = 0; for (const ch of text) w += /[iIl.]/.test(ch) ? 0.29 : /[ tfrj]/.test(ch) ? 0.37 : /[mMwW]/.test(ch) ? 0.9 : /[A-Z]/.test(ch) ? 0.73 : 0.6; return w * size + 7; };
/** ป้ายใต้แถบ: อยู่ตรงจุดของตัวเอง ไม่ล้นขอบ และไม่ทับกัน · ตัวที่เลือกได้ก่อน แล้วสองปลาย แล้วตัวอื่น · คืนตำแหน่งซ้ายของป้ายที่แสดงได้ (null = ซ่อนชื่อ จุดยังแตะได้) */
export function places(width: number, spots: readonly number[], widths: readonly number[], on: number, gap = 6): (number | null)[] {
  const left = spots.map((x, i) => clamp(x - widths[i]! / 2, 0, Math.max(0, width - widths[i]!))), out: (number | null)[] = spots.map(() => null), n = spots.length;
  for (const i of [on, 0, n - 1, ...spots.keys()]) { if (i < 0 || out[i] != null) continue; if (out.every((x, j) => x == null || left[i]! + widths[i]! + gap <= x || x + widths[j]! + gap <= left[i]!)) out[i] = left[i]!; }
  return out;
}
