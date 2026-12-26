import { clamp, Frame, hex, int, lerp, mix, type Art, type RGB } from './frame.ts';
import type { Mood } from '../art.ts';

// ผลึก: พอร์ตจาก crystal() ใน astracode/public/dots.js บรรทัดต่อบรรทัด (tests/live.test.ts เทียบทุกช่องทุกอารมณ์กับตัวจริง)
const P = { a: '#d8f5fe', b: '#b9ecf8', c: '#5fc3ea', d: '#8f9bff', e: '#4b4fe0', f: '#2a2a94', g: '#d9409a', h: '#7c1f7d', k: '#120f33', w: '#ffffff', r: '#ff9cc4', o: '#ff885d', y: '#ffe59a' } as const;
const C = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, hex(v)])) as unknown as Record<keyof typeof P, RGB>, I = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, int(v)])) as Record<keyof typeof P, number>;
const GREY = hex('#777486');
export type Put = (x: number, y: number, rgb: number, a?: number) => void;

type Fixed = { x: number; r: number; rgb: number }[];
const bodies: { [k: string]: Fixed } = {};
const dim = (c: RGB, slow: boolean): number => int(slow ? mix(c, GREY, 0.45) : c);
/** ตัวผลึกไม่เปลี่ยนตามเวลา (แค่เลื่อนขึ้นลง) คิดสีครั้งเดียว */
function body(slow: boolean): Fixed {
  const k = slow ? 's' : 'a'; if (bodies[k]) return bodies[k]!;
  const out: Fixed = [];
  for (let r = 0; r < 19; r++) {
    const h = r <= 7 ? r + 1 : r <= 15 ? 8 : r === 16 ? 7 : r === 17 ? 6 : 5, f = r < 3 ? 0 : Math.min(r - 2, 5, h - 1);
    for (let x = 12 - h; x < 12 + h; x++) {
      let col = x < 12 - f ? mix(C.b, C.c, r / 15) : x >= 12 + f ? mix(C.g, C.h, (r - 2) / 17) : mix(C.d, C.e, (r - 3) / 13);
      if (x === 12 - f - 1 && r <= 8) col = C.a; if (x === 12 + f && r >= 1 && r <= 7) col = mix(C.g, C.a, 0.45); if (r >= 16) col = mix(col, C.f, 0.4);
      out.push({ x, r, rgb: dim(col, slow) });
    }
  }
  return bodies[k] = out;
}
function eyes(put: Put, m: Mood, t: number, y: number): void {
  const shut = m === 'sleep' || ((m === 'idle' || m === 'think' || m === 'ask') && t % 4.2 > 4.05), lx = m === 'think' ? Math.floor(t / 0.9) % 3 - 1 : 0;
  for (const x of [8, 14]) {
    const left = x === 8;
    if (m === 'fail') { for (const [i, j] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]] as const) put(x + i - (left ? 1 : 0), y + j, I.k); continue; }
    if (m === 'done') { const o = left ? -1 : 0; put(x + o, y + 1, I.k); put(x + o + 1, y, I.k); put(x + o + 2, y + 1, I.k); continue; }
    if (shut) { put(x, y + 1, I.k); put(x + 1, y + 1, I.k); put(x + (left ? -1 : 2), y + 1, I.k); continue; }
    const top = m === 'work' ? 1 : 0, up = m === 'think' ? -1 : 0;
    for (let j = top; j < 3; j++) for (let i = 0; i < 2; i++) put(x + i + lx, y + j + up, I.k);
    put(x + lx, y + top + up, I.w);
  }
}
const Z = [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]] as const, HAND = [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [1, 3]] as const, CRACK = [[13, 2], [14, 3], [13, 4], [14, 5], [15, 6], [14, 7]] as const;
function extras(put: Put, m: Mood, t: number): void {
  if (m === 'think') for (let i = 0; i < 3; i++) if (Math.floor(t * 2.4) % 4 > i) put(16 + i * 2, 1 - (i & 1), I.o);
  if (m === 'ask' && t % 1 < 0.65) for (const y of [0, 1, 2, 4]) { put(21, y, I.o); put(22, y, I.o); }
  if (m === 'sleep') { const s = t * 0.5 % 1, y = 3 - Math.round(s * 3), a = s < 0.85 ? 1 - s * 0.5 : 0; for (const [i, j] of Z) put(19 + i, y + j, I.o, a); }
  if (m === 'done') for (let i = 0; i < 6; i++) { const s = (t * 0.8 + i / 6) % 1, ang = i * 1.05 + 0.4; put(Math.round(11.5 + Math.cos(ang) * (8 + s * 5)), Math.round(9 + Math.sin(ang) * (6 + s * 5)), I.o, 1 - s); }
}
/** วาดผลึกหนึ่งเฟรมลงตาราง 24×24 · p = พลังของระดับการคิด (ไฟในอกแรงตาม) */
export function crystal(put: Put, m: Mood, t: number, p: number, halo: (x: number, y: number, r: number, a: number) => void): void {
  const slow = m === 'sleep', bob = slow ? 0 : m === 'done' ? -Math.round(Math.abs(Math.sin(t * 5)) * 2) : Math.round(Math.sin(t * (m === 'work' ? 7 : 2.4)) * 0.5 - 0.5), y0 = 2 + bob;
  const fire = slow ? 0.1 : m === 'think' ? 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * (3 + 4 * p))) : 0.4 + 0.6 * p, step = m === 'work' ? Math.floor(t * 5) % 2 : -1;
  for (const [x, k] of [[7, 0], [14, 1]] as const) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (!(j && i === (k ? 2 : 0))) put(x + i, 20 + j - (k === step ? 1 : 0), dim(k ? C.h : C.e, slow));
  for (const b of body(slow)) put(b.x, y0 + b.r, b.rgb);
  halo(11.5, y0 + 14, 3 + 6 * fire, 0.55 * fire);
  for (let r = -3; r <= 3; r++) for (let x = 8; x < 16; x++) { const q = Math.abs(r) + Math.abs(x - 11.5) - 0.5; if (q <= 1 + Math.round(fire * 2) && r < 3) put(x, y0 + 15 + r, q < 1 ? int(mix(C.y, C.w, fire * 0.5)) : q < 2 ? int(mix(C.o, C.y, 0.35 + fire * 0.4)) : I.o); }
  if (m === 'fail') for (const [x, y] of CRACK) put(x, y0 + y, I.k);
  eyes(put, m, t, y0 + 7); if (m !== 'sleep' && m !== 'fail') { put(7, y0 + 11, I.r, 0.9); put(16, y0 + 11, I.r, 0.9); }
  if (m === 'done') { for (const x of [10, 11, 12, 13]) put(x, y0 + 10, I.k); put(11, y0 + 11, I.r); put(12, y0 + 11, I.r); } else if (m === 'ask') { for (const y of [10, 11]) { put(11, y0 + y, I.k); put(12, y0 + y, I.k); } } else if (m !== 'fail') { put(11, y0 + 11, I.k); put(12, y0 + 11, I.k); }
  for (const k of [0, 1] as const) { const y = y0 + (m === 'done' ? 6 : 11) + (m === 'work' && k === step ? -1 : 0) + (slow ? 2 : Math.round(Math.sin(t * 2.4 + k * 1.5 + 1) * 0.5)); for (const [i, j] of HAND) put(k ? 23 - i : i, y + j, dim(k ? mix(C.g, C.h, j / 4) : mix(C.b, C.c, j / 3), slow)); }
  extras(put, m, t);
}

/** ผลึกหนึ่งตัว ขนาด size dp · ช่องที่วาดทับกันเหลือสีบนสุดสีเดียว */
export class PetArt implements Art {
  wake?: () => void;
  private t = 0; private grid = new Float64Array(26 * 26); private size: number; private mood: Mood = 'idle'; private power = 0.46; private solid: boolean;
  /** px = พิกเซลต่อ dp: ช่องเล็กกว่า 4 พิกเซลวางชิดกันให้ภาพคม */
  constructor(size: number, px: number) { this.size = size; this.solid = size / 26 * px < 4; }
  /** ว่างเกิน 40 วินาที: ยืนนิ่งแล้วกะพริบตาเป็นครั้งคราว ไม่กินแบตตอนเปิดหน้าทิ้งไว้ */
  private get tired(): boolean { return this.mood === 'idle' && this.t > 40; }
  private blink = false;
  get fps(): number { return this.tired ? (this.blink ? 1 / 0.15 : 1 / 4.05) : this.mood === 'idle' || this.mood === 'sleep' ? 12 : 20; }
  set(mood: Mood, power: number): void { if (mood === this.mood && power === this.power) return; this.mood = mood; this.power = power; this.t = 0; this.wake?.(); }
  step(out: Frame, dt: number, still: boolean): boolean {
    this.t += dt; if (this.tired) this.blink = !this.blink; const g = this.grid, u = this.size / 26, t = still ? 1 : this.tired ? (this.blink ? 4.12 : 1.9) : this.t; g.fill(0);
    crystal((x, y, rgb, a = 1) => {
      x = Math.round(x); y = Math.round(y); if (x < -1 || y < -1 || x > 24 || y > 24 || a <= 0) return;
      const i = (y + 1) * 26 + x + 1, was = g[i]!; let k = clamp(a);
      if (k < 1 && was) { const c = (was - 1) & 0xffffff, m = (s: number): number => Math.round(lerp((c >> s) & 255, (rgb >> s) & 255, k)); rgb = (m(16) << 16) | (m(8) << 8) | m(0); k = 1; }
      g[i] = rgb + 1 + Math.round(k * 255) * 0x1000000;
    }, this.mood, t, this.power, (x, y, r, a) => out.haze((x + 1.5) * u, (y + 1.5) * u, r * u, 0xffa45c, a));
    for (let i = 0; i < 676; i++) { const v = g[i]!; if (v) out.dot((i % 26 + 0.5) * u, ((i / 26 | 0) + 0.5) * u, this.solid ? u + 0.05 : u * 0.84, (v - 1) & 0xffffff, Math.floor((v - 1) / 0x1000000) / 255); }
    return !still;
  }
}
