import { hex, int, type Art, type Frame } from './frame.ts';

/** จุดไฟวิ่งผ่านแถบ Ultra fast ที่เปิดอยู่ (v-dash ใน astracode/public/style.css): ช่องไฟทุก 6 หน่วย สว่างขึ้นไปทางขวาแล้วขาด วิ่งรอบละ 1.5 วินาที */
export class DashArt implements Art {
  wake?: () => void; readonly fps = 30;
  private t = 0; private w: number; private h: number; private rgb: number;
  constructor(w: number, h: number, color: string) { this.w = w; this.h = h; this.rgb = int(hex(color)); }
  step(out: Frame, dt: number, still: boolean): boolean {
    this.t = (this.t + dt / 1.5) % 1; const wide = this.w * 0.6, x0 = still ? this.w - wide : -wide + this.t * (this.w + 2 * wide * 0.8);
    for (let x = 1.5; x < this.w; x += 6) { const a = (x - x0) / wide; if (a > 0 && a <= 1) for (let y = 1.5; y < this.h; y += 6) out.dot(x, y, 3, this.rgb, a * 0.34); }
    return !still;
  }
}
