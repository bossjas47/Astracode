// จุดไฟของ Kyber V1: คำนวณครั้งเดียวต่อขนาดจอ แล้ววาดเป็นเส้นทาง SVG ต่อสี (ไม่วาดซ้ำทุกเฟรม) · สูตรเดียวกับ lightField ใน astracode/public/v1.js
import { BLUE } from './art';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const soft = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** สีไล่ตามไฟ: 0 = อ่อนสุด 1 = เข้มสุด */
export function ramp(stops: string[], t: number): string {
  const n = stops.length - 1, x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), a = hex(stops[i]!), b = hex(stops[i + 1]!);
  return '#' + a.map((v, k) => Math.round(lerp(v, b[k]!, x - i)).toString(16).padStart(2, '0')).join('');
}
export const hash = (c: number, r: number) => { const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453; return n - Math.floor(n); };
let blue: Uint8Array | null = null;
const noise = (c: number, r: number) => { blue ??= Uint8Array.from(atob(BLUE), x => x.charCodeAt(0)); return (blue[((r & 31) << 5) | (c & 31)]! + 0.5) / 256; };

type Box = { x: number; y: number; w: number; h: number; r: number };
const sdBox = (x: number, y: number, b: Box) => { const qx = Math.abs(x - b.x - b.w / 2) - (b.w / 2 - b.r), qy = Math.abs(y - b.y - b.h / 2) - (b.h / 2 - b.r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - b.r; };

/** หนึ่งชั้น = เส้นทางต่อสี · สามชั้นหายใจสลับกัน แสงจึงดูมีชีวิตโดยไม่ต้องคิดใหม่ */
export type Layer = { color: string; d: string }[];
const TONES = 9, square = (x: number, y: number, s: number) => `M${x} ${y}h${s}v${s}h${-s}z`;

/** ไฟเต็มจอของหน้าเริ่ม: แผ่จากช่องพิมพ์ (box) ขึ้นไป · power 0–1 = ระดับการคิด */
export function field(w: number, h: number, box: Box, stops: string[], isDark: boolean, power: number, pitch = 6): Layer[] {
  const layers: Map<number, string[]>[] = [new Map(), new Map(), new Map()], t0 = isDark ? 0.06 : 0.02, t1 = isDark ? 0.98 : 1, C = Math.ceil(w / pitch), R = Math.ceil(h / pitch);
  const reach = Math.max(120, box.y) * lerp(0.24, 0.76, power), deep = lerp(0.72, 1, power), w1 = Math.max(0.0066, 5.2 / w), cell = pitch * 2 / 3;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const x = (c + 0.5) * pitch, y = (r + 0.5) * pitch, d = sdBox(x, y, box), e = clamp((x - box.x) / (box.w - box.h * 0.5)), dist = Math.max(0, d) * (1.14 - 0.24 * e);
    const s = 0.56 * Math.sin(x * w1 + 1.1) + 0.3 * Math.sin(x * w1 * 2.3 - y * 0.006 + 0.4) + 0.14 * Math.sin((x + y) * 0.013 + 2), u = dist / reach * (1 - 0.11 * s);
    if (u >= 1 || d < -box.h) continue;
    const k = 1 - u, q = (u * 2.7 + s * 0.36 - 0.35) % 1, wave = q < 0 ? q + 1 : q, crest = wave ** 3;
    let v = k * k * (1.5 - 0.5 * k) * (0.36 + 0.64 * wave) + 0.66 * Math.sqrt(k) * crest * soft(k * 7);
    if (u < 0.34) v = lerp(1.1, v, soft((u - 0.06) / 0.28));
    let tone = k ** 1.35 * (0.74 + 0.26 * e) + 0.1 * crest * k;
    if (d < 0) { const m = soft((-d - 1) / 11); v = lerp(v, 0.22 + 0.8 * e ** 1.4 + 0.13, m); tone = lerp(tone, 0.1 + 0.32 * e ** 1.6 + 0.04, m); }
    const on = v < 0.02 ? 0 : soft((v - noise(c, r)) / 0.14 + 0.5);
    if (on < 0.3) continue;
    const step = Math.round(clamp(t0 + (t1 - t0) * tone * deep + (hash(c + 7, r + 13) - 0.5) * 0.13) * TONES);
    const edge = clamp((u - 0.25) / 0.75), phase = hash(r, c) < edge * 0.8 ? 1 + ((c * 7 + r * 13) % 2) : 0; // ใกล้แหล่งไฟนิ่ง ขอบคลื่นระยิบ
    const by = layers[phase]!; if (!by.has(step)) by.set(step, []);
    by.get(step)!.push(square(+(c * pitch + (pitch - cell) / 2).toFixed(1), +(r * pitch + (pitch - cell) / 2).toFixed(1), cell));
  }
  return layers.map(by => [...by].map(([step, p]) => ({ color: ramp(stops, step / TONES), d: p.join('') })));
}

/** ถ่านรอบขอบช่องพิมพ์หลังแสงเต็มจอหรี่ลงแล้ว: หนาแน่นที่มุมปุ่มส่ง */
export function ember(w: number, h: number, stops: string[], pad = 12, pitch = 6): Layer[] {
  const layers: Map<number, string[]>[] = [new Map(), new Map(), new Map()], b = { x: 0, y: 0, w, h, r: Math.min(29, h / 2) };
  for (let j = 0; j < (h + 2 * pad) / pitch; j++) for (let i = 0; i < (w + 2 * pad) / pitch; i++) {
    const x = (i + 0.5) * pitch - pad, y = (j + 0.5) * pitch - pad, sd = sdBox(x, y, b);
    if (sd < -5 || sd > 10) continue;
    const near = Math.exp(-Math.hypot(x - (w - 29), y - (h - 29)) / 90), v = (sd > 0 ? 1 - sd / 12 : 1) * (0.16 + 0.95 * near);
    if (v < noise(i, j)) continue;
    const step = Math.round(clamp(0.2 + 0.55 * near + (hash(i, j) - 0.5) * 0.3) * TONES), by = layers[(i * 5 + j * 3) % 3]!;
    if (!by.has(step)) by.set(step, []);
    by.get(step)!.push(square(+(i * pitch + 1).toFixed(1), +(j * pitch + 1).toFixed(1), 4));
  }
  return layers.map(by => [...by].map(([step, p]) => ({ color: ramp(stops, step / TONES), d: p.join('') })));
}

/** ช่องไฟ 4 แถวของแถบเลือกระดับการคิด · ช่องไหนติด ขึ้นกับตำแหน่งปุ่มและระดับ */
export function dial(columns: number, knob: number, hot: number, stops: string[], pitch = 5): { on: Layer; off: string } {
  const by = new Map<number, string[]>(), off: string[] = [], floor = clamp((hot - 0.3) / 0.5);
  for (let c = 0; c < columns; c++) for (let r = 0; r < 4; r++) {
    if ((c === 0 || c === columns - 1) && (r === 0 || r === 3)) continue;
    const f = clamp((c + 0.5) / Math.max(1, knob)), lit = hot > 0.04 && c + 0.5 < knob && hash(c, r) < lerp(floor, 1, f ** 1.7) * clamp(hot * 3.2), p = square(c * pitch + 0.75, r * pitch + 0.75, 3.5);
    if (!lit) { off.push(p); continue; }
    const step = Math.round(clamp(0.14 + 0.72 * f * (0.45 + 0.55 * hot) + (hash(r + 9, c) - 0.5) * 0.22) * TONES);
    if (!by.has(step)) by.set(step, []);
    by.get(step)!.push(p);
  }
  return { on: [...by].map(([step, p]) => ({ color: ramp(stops, step / TONES), d: p.join('') })), off: off.join('') };
}
