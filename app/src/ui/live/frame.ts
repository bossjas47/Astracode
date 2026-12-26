// กระดานจุดไฟ: ภาพเคลื่อนไหวทุกชิ้นของแอปเขียนลงที่นี่เป็นรายการจุด แล้วตัววาด (Dots.tsx) ส่งให้เครื่องทั้งก้อน · ไม่พึ่ง React มีเทสต์เทียบกับโค้ดของเว็บ
export type RGB = readonly [number, number, number];
export type Mode = 'light' | 'dark';
export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const soft = (x: number): number => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
export const hash = (c: number, r: number): number => { const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453; return n - Math.floor(n); };
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const int = (c: RGB): number => (c[0] << 16) | (c[1] << 8) | c[2];
export const mix = (a: RGB, b: RGB, t: number): RGB => { const k = clamp(t); return [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))]; };
/** สีไล่ตามไฟ: 0 = อ่อนสุด 1 = เข้มสุด */
export const ramp = (stops: readonly RGB[], t: number): RGB => { const n = stops.length - 1, x = clamp(t) * n, i = Math.min(n - 1, x | 0); return mix(stops[i]!, stops[i + 1]!, x - i); };
const luts = new Map<string, number[]>();
/** สีไล่ 64 ขั้นคิดไว้ล่วงหน้า: ระหว่างขยับหยิบอย่างเดียว */
export function lutOf(stops: readonly string[]): number[] { const k = stops.join(), got = luts.get(k); if (got) return got; const s = stops.map(hex), out = Array.from({ length: 64 }, (_, i) => int(ramp(s, i / 63))); luts.set(k, out); return out; }

export class Frame {
  /** สี่ช่องต่อจุด: x, y กลางจุด, ขนาด (ติดลบ = วงกลมรัศมีเท่านั้น), สี ARGB · หน่วยเป็น dp */
  readonly f: Float32Array;
  private readonly c: Int32Array;
  private readonly cap: number;
  n = 0;
  constructor(cap: number) { this.cap = cap; this.f = new Float32Array(cap * 4); this.c = new Int32Array(this.f.buffer); }
  clear(): void { this.n = 0; }
  dot(x: number, y: number, size: number, rgb: number, a = 1): void {
    if (a <= 0.004 || this.n >= this.cap) return;
    const k = this.n++ * 4; this.f[k] = x; this.f[k + 1] = y; this.f[k + 2] = size; this.c[k + 3] = ((a >= 1 ? 255 : (a * 255 + 0.5) | 0) << 24) | rgb;
  }
  disc(x: number, y: number, r: number, rgb: number, a = 1): void { this.dot(x, y, -r, rgb, a); }
  /** แสงฟุ้งเป็นวง: วงโปร่งซ้อนกัน จางออกไปจนหมดที่รัศมี r */
  glow(x: number, y: number, r: number, rgb: number, a: number, rings = 7): void { let had = 0; for (let i = 0; i < rings; i++) { const t = 1 - (i + 0.5) / rings, want = a * (1 - t) ** 1.6, add = (want - had) / (1 - had); if (add > 0.004) this.disc(x, y, r * (1 - i / rings), rgb, add); had = Math.max(had, want); } }
  /** แสงฟุ้งหลังช่องไฟที่ชิดกัน (เห็นแค่ตามร่อง): สี่เหลี่ยมซ้อนพอ ใช้ตัววาดเดียวกับจุด */
  haze(x: number, y: number, r: number, rgb: number, a: number): void { for (const k of [1.7, 1.2, 0.7]) this.dot(x, y, r * k, rgb, a / 3); }
  /** สำหรับเทสต์และหน้าตัวอย่างในเบราว์เซอร์ */
  at(i: number): { x: number; y: number; size: number; rgb: number; a: number } { const k = i * 4, c = this.c[k + 3]!; return { x: this.f[k]!, y: this.f[k + 1]!, size: this.f[k + 2]!, rgb: c & 0xffffff, a: (c >>> 24) / 255 }; }
}
/** ภาพหนึ่งชิ้น: วาดหนึ่งเฟรมลงกระดาน คืน true = ยังขยับต่อ · still = ลดการเคลื่อนไหว ให้วาดภาพนิ่งที่สวยที่สุดแล้วคืน false */
export interface Art { step(out: Frame, dt: number, still: boolean): boolean; /** ตัววาดใส่ให้: เรียกเมื่อมีอะไรเปลี่ยนหลังหยุดไปแล้ว */ wake?: () => void; /** ภาพต่อวินาทีตอนนี้ (น้อยกว่า 1 ได้: รอหลายวินาทีก่อนภาพหน้า) */ readonly fps: number }
