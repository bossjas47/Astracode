import { clamp, Frame, hash, hex, int, ramp, type Art, type RGB } from './frame.ts';

/** แถบไฟตอน AI ทำงาน: พอร์ตจาก strip() ใน astracode/public/dots.js */
export class StripArt implements Art {
  wake?: () => void; readonly fps = 30;
  private t = 0; private w: number; private stops: RGB[]; private off: number; private p: number;
  constructor(w: number, stops: readonly string[], off: string, power: number) { this.w = w; this.stops = stops.map(hex); this.off = int(hex(off)); this.p = Math.max(0.12, power); }
  step(out: Frame, dt: number, still: boolean): boolean {
    this.t += dt; const now = still ? 1 : this.t, p = this.p, C = Math.floor(this.w / 5);
    for (let c = 0; c < C; c++) for (let r = 0; r < 3; r++) { const w = 0.5 + 0.5 * Math.sin(c * 0.42 - now * (3 + 3 * p) + Math.sin(now * 0.9 + r) * 0.8), v = clamp(w * w * (0.35 + 0.9 * p) - hash(c, r) * (1 - p) * 0.55), lit = v > 0.06; out.dot(c * 5 + 2.5, r * 5 + 2.5, 3.5, lit ? int(ramp(this.stops, 0.15 + 0.75 * v)) : this.off, lit ? 0.35 + 0.65 * v : 0.9); }
    return !still;
  }
}
