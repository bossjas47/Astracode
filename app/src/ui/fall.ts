// เงาของแก้วบน Android: วาดเป็นแถบรอบกล่องที่จางลงเรื่อย ๆ แทน boxShadow ของ React Native
// boxShadow สั่งให้ GPU เบลอ ตัวเบลอต้องคอมไพล์ก่อนใช้ ภาพแรกหลังเปิดแอปจึงช้าไปราว 0.6 วินาทีบน emulator (วัดโดยถอดของบนจอแรกทีละอย่าง) · ใช้ค่าเงาชุดเดียวกับ theme.ts
type Shadow = { x: number; y: number; blur: number; spread: number; color: string; a: number };
/** อ่านเงาแบบ CSS: "0 10px 28px -10px rgba(…), …" */
export const shadowsOf = (css: string): Shadow[] => [...css.matchAll(/(-?[\d.]+)(?:px)? (-?[\d.]+)px (-?[\d.]+)px(?: (-?[\d.]+)px)? rgba\((\d+), ?(\d+), ?(\d+), ?([\d.]+)\)/g)].map(m => ({ x: +m[1]!, y: +m[2]!, blur: +m[3]!, spread: +(m[4] ?? 0), color: `rgb(${m[5]},${m[6]},${m[7]})`, a: +m[8]! }));

/** สัดส่วนของการกระจายปกติที่อยู่ต่ำกว่า z (คลาดเคลื่อนไม่เกิน 0.0005) */
const below = (z: number): number => { const t = Math.abs(z) / Math.SQRT2, p = 0.5 / (1 + t * (0.278393 + t * (0.230389 + t * (0.000972 + t * 0.078108)))) ** 4; return z < 0 ? p : 1 - p; };
const n = (v: number): number => Math.round(v * 100) / 100;
/** สี่เหลี่ยมมุมมน เดินตามเข็มหรือทวนเข็ม · วางซ้อนกันคนละทาง ตรงกลางหักกันเป็นศูนย์ = รูโหว่ (ไม่ใช้ evenodd ซึ่งไลบรารี SVG บน Android อ่านคนละที่กับเว็บ) */
function box(x: number, y: number, w: number, h: number, r: number, back = false): string {
  if (w <= 0 || h <= 0) return '';
  const q = Math.max(0, Math.min(r, w / 2, h / 2)), a = (dx: number, dy: number): string => `a${n(q)} ${n(q)} 0 0 ${back ? 0 : 1} ${n(dx)} ${n(dy)}`;
  return back ? `M${n(x + q)} ${n(y)}${a(-q, q)}v${n(h - 2 * q)}${a(q, q)}h${n(w - 2 * q)}${a(q, -q)}v${n(2 * q - h)}${a(-q, -q)}z` : `M${n(x + q)} ${n(y)}h${n(w - 2 * q)}${a(q, q)}v${n(h - 2 * q)}${a(-q, q)}h${n(2 * q - w)}${a(-q, -q)}v${n(2 * q - h)}${a(q, -q)}z`;
}

/** ความเข้มที่ต่างกันระหว่างแถบ: ไม่ถึงสองระดับสี ตาไม่เห็นเป็นขั้น */
const STEP = 2 / 255;
export type Band = { d: string; color: string; a: number };
/** แถบเงารอบกล่อง w×h มุม r · pad = ขอบที่เผื่อรอบกล่อง · clip = ทุกที่ยกเว้นใต้กล่อง แก้วโปร่งจึงไม่หม่น */
export function fall(w: number, h: number, r: number, css: string): { pad: number; clip: string; bands: Band[] } {
  const all = shadowsOf(css), pad = Math.ceil(Math.max(0, ...all.map(s => s.blur * 1.2 + s.spread + Math.max(Math.abs(s.x), Math.abs(s.y))))), bands: Band[] = [];
  for (const s of all) {
    const sd = s.blur / 2, W = w + 2 * s.spread, H = h + 2 * s.spread; if (W <= 0 || H <= 0 || sd <= 0) continue;
    const thin = Math.min(W, H), long = Math.max(W, H), cap = 2 * below(long / 2 / sd) - 1;
    const at = (e: number): number => s.a * cap * (below((e + thin) / sd) - below(e / sd)); // ความเข้มที่ห่างจากขอบเงาออกไป e · กล่องเล็กกว่ารัศมีเบลอเงาจางลงเอง
    const from = -s.spread - Math.max(Math.abs(s.x), Math.abs(s.y)); // วงที่เล็กกว่านี้อยู่ใต้กล่องทั้งวง
    let inner = '';
    for (let k = Math.floor(at(from) / STEP + 0.5); k >= 1; k--) { // จากในออกนอก แต่ละแถบวาดครั้งเดียวด้วยความเข้มของมันเอง · ซ้อนชั้นจาง ๆ แล้วเศษสีถูกปัดทิ้งทุกชั้นจนเพี้ยน
      let lo = from, hi = s.blur * 1.5; const want = (k - 0.5) * STEP;
      for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (at(mid) > want) lo = mid; else hi = mid; }
      const e = lo + s.spread, at4 = [pad - e + s.x, pad - e + s.y, w + 2 * e, h + 2 * e, Math.max(0, r + e)] as const;
      bands.push({ d: box(...at4) + inner, color: s.color, a: k * STEP }); inner = box(...at4, true);
    }
  }
  return { pad, bands, clip: `M0 0H${w + 2 * pad}V${h + 2 * pad}H0z` + box(pad + 0.4, pad + 0.4, w - 0.8, h - 0.8, r - 0.4, true) }; // หดเข้า 0.4 ให้รอยตัดอยู่ใต้ขอบแก้ว
}
