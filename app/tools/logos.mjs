// โลโก้ค่ายโมเดล (VENDOR_SVG ใน public/app.js) → src/ui/live/logos.ts: เส้นสำหรับไอคอนเล็ก + ตารางจุดไฟ 32×32 สำหรับโฮโลแกรม
// ตารางจุดได้จากฟังก์ชัน trace ใน public/v1.js ตัวเดียวกับที่เว็บใช้ รันในเบราว์เซอร์ · รันซ้ำเมื่อเว็บเพิ่มค่าย: node tools/logos.mjs (ต้องมี Playwright)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const web = f => readFileSync(new URL('../../astracode/public/' + f, import.meta.url), 'utf8'), app = web('app.js'), v1 = web('v1.js');
const VENDOR = JSON.parse(app.match(/const VENDOR_SVG = (\{.*?\});/s)[1]), ALIAS = Object.fromEntries([...app.match(/const VENDOR_ALIAS = \{(.*?)\};/s)[1].matchAll(/(\w+): '(\w+)'/g)].map(m => [m[1], m[2]]));
const cut = (from, to) => { const a = v1.indexOf(from), b = v1.indexOf(to, a); if (a < 0 || b < 0) throw new Error('ไม่เจอในเว็บ: ' + from); return v1.slice(a, b); };
const trace = cut('const trace = (n, paint) => {', 'const LUT = new Map()');
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), b = await chromium.launch(), p = await b.newPage();
const font = readFileSync(new URL('../assets/fonts/KyberSans-Bold.ttf', import.meta.url)).toString('base64');
const grids = await p.evaluate(async ({ trace, VENDOR, font }) => {
  const f = new FontFace('Kyber', `url(data:font/ttf;base64,${font})`); await f.load(); document.fonts.add(f);
  const run = new Function('clamp', 'hash', trace + '; return trace;')((v, a = 0, c = 1) => Math.min(c, Math.max(a, v)), () => 0), out = {};
  const pack = ({ n, cells }) => { const g = Array(n * n).fill('.'); // หนึ่งช่องหนึ่งตัวอักษร: ขนาดจุด 8 ขั้น × ทิศของขอบ 5 ขั้น
    for (const q of cells) g[Math.round(q.v * n - .5) * n + Math.round(q.u * n - .5)] = String.fromCharCode(48 + Math.min(7, Math.max(0, Math.round((q.c - .36) / .64 * 7))) * 5 + Math.round((q.e + 1) * 2)); return g.join('').replace(/\.{2,}/g, m => '~' + m.length + '~'); };
  for (const [k, s] of Object.entries(VENDOR)) out[k] = pack(run(32, x => { for (const m of s.matchAll(/ d="([^"]+)"/g)) x.fill(new Path2D(m[1]), /evenodd/.test(s) ? 'evenodd' : 'nonzero'); }));
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') out['=' + c] = pack(run(32, x => { x.font = '700 24px Kyber'; x.textAlign = 'center'; x.fillText(c, 12, 20.6); }));
  return out;
}, { trace, VENDOR, font });
await b.close();
const svg = Object.fromEntries(Object.entries(VENDOR).map(([k, s]) => [k, [[...s.matchAll(/ d="([^"]+)"/g)].map(m => m[1]).join(''), /evenodd/.test(s) ? 1 : 0]]));
writeFileSync(new URL('../src/ui/live/logos.ts', import.meta.url), `// สร้างจาก tools/logos.mjs ห้ามแก้มือ · ต้นฉบับอยู่ในเว็บ (public/app.js): Simple Icons (CC0), LobeHub Icons (MIT)
/** ชื่อที่หน้าเลือกโมเดลใช้ → ค่าย */
export const ALIAS: Record<string, string> = ${JSON.stringify(ALIAS)};
/** ค่าย → [เส้น 24×24, 1 = evenodd] */
export const LOGO: Record<string, [d: string, evenodd: number]> = ${JSON.stringify(svg)};
/** ค่าย หรือ '=' ตามด้วยตัวอักษร → ตาราง 32×32 · ~n~ = ว่าง n ช่อง · ตัวอักษร = 48 + ขนาด×5 + ทิศของขอบ */
export const GRID: Record<string, string> = ${JSON.stringify(grids)};
`);
console.log(Object.keys(VENDOR).length, 'ค่าย', JSON.stringify(grids).length, 'ตัวอักษรของตารางจุด');
