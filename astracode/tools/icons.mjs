// ไฟล์โลโก้ทั้งหมดของ Kyber: ผลึกจากจุดไฟ (รูปและสีอยู่ใน public/dots.js ที่เดียว)
// รัน: node tools/icons.mjs (ต้องมี Playwright + Chromium) → ไอคอนของเว็บ, แอปคอม, รูปแชร์ลิงก์ และไฟล์แบรนด์ใน ../brand
// ขนาดไม่เกิน 48 = จุดชิดกัน ไม่มีพื้น (คมทุกพิกเซล) · ใหญ่กว่านั้น = จุดมีช่องไฟบนพื้นหมึก
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TILE, INK, PAPER, WORD, tight, dots, raster, word } from './logo.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), repo = join(root, '..');
const svg = (inner, w = 512, h = w, vb = `0 0 ${w} ${h}`, x = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}"${x}>${inner}</svg>`;
const SMALL = svg(tight(), 512, 512, '0 0 16 16', ' shape-rendering="crispEdges"');
const ICON = svg(`<rect width="512" height="512" rx="112" fill="${TILE}"/>${dots(24)}`);
const FULL = p => svg(`<rect width="512" height="512" fill="${TILE}"/>${dots(p)}`); // เต็มกรอบ: ระบบปฏิบัติการตัดมุมเอง · Android ตัดเป็นวงกลม 80%
const lock = (dark, bg) => { const cap = 150, k = cap / WORD.cap, w = Math.round(228 + WORD.w * k), x = (1200 - w) / 2; return svg(`${bg ? `<rect width="1200" height="400" fill="${bg}"/>` : ''}<svg x="${x - 44}" y="84" width="232" height="232" viewBox="0 0 512 512">${dots(32, { glow: dark })}</svg>${word(x + 206, 200 + cap / 2 + 4, cap, dark ? '#f7f5ef' : INK)}`, 1200, 400); };

const out = {
  'astracode/public/icon.svg': SMALL,
  'brand/kyber-icon.svg': ICON, 'brand/kyber-mark-dark.svg': svg(dots(32)), 'brand/kyber-mark-light.svg': svg(dots(32, { glow: false })), 'brand/kyber-mark-mono.svg': svg(dots(32, { mono: INK })),
  'brand/kyber-logo-dark.svg': lock(true), 'brand/kyber-logo-light.svg': lock(false),
};
// ไฟเต็มภาพของรูปแชร์ลิงก์: แผ่จากขอบล่างขึ้นมา
const hash = (c, r) => { const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453; return n - Math.floor(n); }, STOP = ['#ffd0b8', '#f2844f', '#c3441e', '#74210a'];
const ember = (w, h, p = 10) => { const by = new Map(); for (let j = 0; j < h / p; j++) for (let i = 0; i < w / p; i++) { const x = i * p / w, y = 1 - j * p / h, top = .16 + .3 * x ** 1.4 + .05 * Math.sin(x * 9 + 1), k = 1 - y / top; if (k <= 0 || hash(i, j) > k ** 1.2 * 1.25) continue; const c = STOP[Math.min(3, Math.floor((k * .8 + hash(j, i) * .3) * 3.2))]; by.set(c, (by.get(c) || '') + `M${i * p + 1.5} ${j * p + 1.5}h7v7h-7z`); } return [...by].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join(''); };
const OG = `<div style="position:relative;width:1200px;height:630px;background:${PAPER};color:${INK};font-family:Inter,sans-serif;overflow:hidden"><svg width="1200" height="630" style="position:absolute;inset:0">${ember(1200, 630)}</svg>
<svg width="356" height="356" viewBox="0 0 512 512" style="position:absolute;right:28px;top:112px">${dots(32, { glow: false })}</svg>
<div style="position:absolute;left:80px;top:78px;display:flex;align-items:center;gap:14px;font-size:38px;font-weight:600;letter-spacing:-.6px"><svg width="36" height="48" viewBox="2 0 12 16" shape-rendering="crispEdges">${tight()}</svg>Kyber</div>
<div style="position:absolute;left:78px;top:206px;font-size:70px;line-height:1.14;font-weight:600;letter-spacing:-2.3px;white-space:nowrap">Every frontier model.<br>One account.</div>
<div style="position:absolute;left:80px;top:392px;font-size:28px;color:#3f403b">Claude, ChatGPT, Gemini, DeepSeek</div></div>`;
// [ไฟล์, ภาพ, กว้าง, สูง, พื้นโปร่งใส]
const png = [
  ['astracode/public/icon-192.png', ICON, 192, 192, true], ['astracode/public/icon-512.png', ICON, 512, 512, true], ['astracode/public/icon-maskable-512.png', FULL(20), 512, 512], ['astracode/public/apple-touch-icon.png', FULL(23), 180, 180],
  ['astracode/public/badge.png', svg(tight('#ffffff'), 96, 96, '0 0 16 16', ' shape-rendering="crispEdges"'), 96, 96, true], ['astracode/public/og.png', OG, 1200, 630],
  ['desktop/build/icon.png', ICON, 1024, 1024, true], ...[['', 16], ['@1.25x', 20], ['@1.5x', 24], ['@2x', 32], ['@3x', 48]].map(([k, n]) => [`desktop/build/tray${k}.png`, SMALL, n, n, true]),
  ['brand/kyber-icon-1024.png', ICON, 1024, 1024, true], ['brand/kyber-profile-1024.png', FULL(22), 1024, 1024], ['brand/kyber-logo-dark.png', lock(true, TILE), 1200, 400], ['brand/kyber-logo-light.png', lock(false, '#ffffff'), 1200, 400],
];
for (const [f, s] of Object.entries(out)) { mkdirSync(dirname(join(repo, f)), { recursive: true }); writeFileSync(join(repo, f), s + '\n'); }
// โลโก้ในชุดภาพของหน้าเก่า (k4art.js): แทนที่เฉพาะ <symbol id="k4-mark">
const art = join(root, 'public/k4art.js'), was = readFileSync(art, 'utf8');
writeFileSync(art, was.replace(/<symbol id=\\"k4-mark\\".*?<\/symbol>/, () => JSON.stringify(`<symbol id="k4-mark" viewBox="0 0 16 16" shape-rendering="crispEdges">${tight()}</symbol>`).slice(1, -1)));

const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), p = await b.newPage(), ico = new Map();
const shoot = async (s, w, h, clear) => {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<!doctype html>${/font-family/.test(s) ? '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap" rel="stylesheet">' : ''}<style>html,body{margin:0;background:transparent}body>svg{display:block;width:${w}px;height:${h}px}</style>${s}`);
  await p.evaluate(() => document.fonts.ready); return p.screenshot({ omitBackground: !!clear });
};
for (const [f, s, w, h, clear] of png) writeFileSync(join(repo, f), await shoot(s, w, h, clear));
ico.set(64, await shoot(svg(`<rect width="64" height="64" rx="14" fill="${TILE}"/><g shape-rendering="crispEdges" transform="translate(8 8) scale(3)">${tight()}</g>`, 64), 64, 64, true)); for (const n of [128, 256]) ico.set(n, await shoot(ICON, n, n, true)); // 64 = จุดละ 3 พิกเซลพอดี
await b.close();
// ไอคอน Windows: 16–48 = จุดภาพที่วาดเอง (BMP อ่านได้ทุกที่) · 64 ขึ้นไป = PNG
const bmp = n => { const a = raster(n), row = Math.ceil(n / 32) * 4, d = Buffer.alloc(40 + n * n * 4 + row * n); d.writeUInt32LE(40, 0); d.writeInt32LE(n, 4); d.writeInt32LE(n * 2, 8); d.writeUInt16LE(1, 12); d.writeUInt16LE(32, 14); d.writeUInt32LE(n * n * 4 + row * n, 20); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, o = 40 + ((n - 1 - y) * n + x) * 4; d[o] = a[i + 2]; d[o + 1] = a[i + 1]; d[o + 2] = a[i]; d[o + 3] = a[i + 3]; if (!a[i + 3]) d[40 + n * n * 4 + (n - 1 - y) * row + (x >> 3)] |= 128 >> (x & 7); } return d; };
for (const n of [16, 20, 24, 32, 40, 48]) ico.set(n, bmp(n));
const sizes = [...ico.keys()].sort((x, y) => x - y), head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let at = head.length;
sizes.forEach((n, i) => { const o = 6 + i * 16, d = ico.get(n); head[o] = head[o + 1] = n % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(d.length, o + 8); head.writeUInt32LE(at, o + 12); at += d.length; });
writeFileSync(join(repo, 'desktop/build/icon.ico'), Buffer.concat([head, ...sizes.map(n => ico.get(n))]));
console.log(Object.keys(out).length + png.length + 1, 'files');
