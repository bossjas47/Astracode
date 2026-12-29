// ---------- โลโก้ของเว็บที่ค้นเจอ ----------
// /logo/<โดเมน> → PNG จัตุรัสไม่เกิน 128 px (เว็บที่มีแต่ SVG ได้ SVG ที่ตัดสคริปต์ออกแล้ว) · ไม่มีโลโก้ = แผ่นตัวอักษรแรกของชื่อเว็บ ที่อยู่นี้จึงใส่ในหน้าเว็บหรือสไลด์ที่ AI ทำได้โดยไม่มีวันเป็นรูปเสีย
// หน้าเว็บของเราขอ ?only (ไม่มี = 204 แล้ววาดตัวอักษรเองตามธีม) · แอปมือถือขอ ?png (อ่าน SVG ไม่ได้) 
// ?kept = ที่อยู่ที่ AI เขียนเอง (ในคำตอบ สไลด์ ไฟล์ Word): ได้เฉพาะโลโก้ที่เก็บไว้แล้วหรือเว็บในรายชื่อที่ตายตัว หน้าเว็บที่หลอก AI ให้แอบใส่ข้อมูลลูกค้าในชื่อเว็บ จะได้ไม่มีใครไปเปิดที่อยู่นั้นให้
// เซิร์ฟเวอร์เราเป็นคนไปเอามาจากเว็บนั้นเอง: เว็บปลายทางจึงไม่เห็นว่าลูกค้าคนไหนค้นเจอเขา และไม่ผ่านบริการแจกไอคอนของใคร
// เก็บใน R2 (logo/<โดเมน>) 30 วัน · หาไม่เจอจำไว้ 3 วัน · ครบกำหนดแล้วส่งของเดิมไปก่อน ไปเอาใหม่อยู่ข้างหลัง
import { crc32 } from './zipkit.js';
import { BOT_UA } from './webtext.js';
import { ip, limited } from './core.js';
import { TOP } from './searchbrands.js';
import { seedHosts } from './searchseeds.js';
import SPARE from './sitelogos.js';

export const SIDE = 128;
const KEEP = 30 * 864e5, KEEP_NONE = 3 * 864e5, MAX = 600e3, SVG_MAX = 120e3, RAW_MAX = 60e3;
const LOCAL = /(^|\.)(localhost|local|internal|lan|intranet|home|corp|localdomain|arpa|test|invalid|example|onion)$/, OWN = /(^|\.)(hypatir\.dev|panderx\.xyz)$/;
// ที่ฝากเว็บของคนอื่น: หน้าที่ฝากไม่มีโลโก้ของตัวเอง ห้ามเอาโลโก้ของที่ฝากมาแทน (จะดูเหมือนเป็นเว็บของเจ้าของที่ฝาก)
const HOSTED = /(^|\.)(github\.io|gitlab\.io|vercel\.app|netlify\.app|pages\.dev|workers\.dev|web\.app|firebaseapp\.com|herokuapp\.com|onrender\.com|blogspot\.com|wordpress\.com|weebly\.com|wixsite\.com|substack\.com|tumblr\.com|notion\.site|webflow\.io|readthedocs\.io|r2\.dev|amazonaws\.com|cloudfront\.net|myshopify\.com|hf\.space|replit\.app)$/;

/** ชื่อเว็บที่ขอมา → โดเมนสาธารณะแบบสะอาด · ไม่ใช่ = '' */
export function cleanHost(s) {
  let h; try { h = decodeURIComponent(String(s || '')).trim().toLowerCase(); if (/[\s/\\@?#:]/.test(h)) return ''; h = new URL('https://' + h).host; } catch { return ''; }
  h = h.replace(/^www\./, '').replace(/\.$/, '');
  return h.length < 100 && /^(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(h) && !LOCAL.test(h) ? h : '';
}
/** docs.example.co.th → example.co.th · ถึงชื่อหลักแล้ว หรือเป็นที่ฝากเว็บ = '' */
export function parentHost(h) {
  if (HOSTED.test(h)) return ''; const p = h.split('.').slice(1), min = p.at(-1)?.length === 2 && /^(?:co|com|net|org|ac|go|or|in|mi|gov|edu|ne|gob|gen)$/.test(p.at(-2) || '') ? 3 : 2;
  return p.length >= min ? p.join('.') : '';
}

// ---------- รูปไหนใช้เป็นโลโก้ได้ ----------
const attr = (tag, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(tag); return m ? (m[1] ?? m[2] ?? m[3]).replace(/&amp;/g, '&').replace(/&#x2f;/gi, '/').trim() : ''; };
// อ่านหน้าเว็บแบบเดินหน้าอย่างเดียว ห้ามใช้ regex ที่ไล่หาปลายแท็กเอง: ใครก็ทำหน้าที่เปิดแท็กหรือความเห็นค้างไว้เป็นแสนตัวให้เซิร์ฟเวอร์เราคิดเป็นนาทีได้
const bare = h => { let o = '', i = 0; for (;;) { const a = h.indexOf('<!--', i); if (a < 0) return o + h.slice(i); o += h.slice(i, a); const b = h.indexOf('-->', a + 2); if (b < 0) return o; i = b + 3; } };
function* tags(h, name) { const re = new RegExp(`<${name}(?=[\\s/>])`, 'gi'); for (let m; (m = re.exec(h));) { const e = h.indexOf('>', m.index); if (e < 0) return; if (e - m.index < SVG_MAX * 3) yield [h.slice(m.index, e + 1), e + 1]; re.lastIndex = e + 1; } }
/** <link rel="icon"> ทุกตัวในหน้า เรียงจากตัวที่เหมาะที่สุด: รูปแบบจุดขนาด 48 px ขึ้นไป (ใกล้ 128 px ก่อน) → SVG → รูปเล็ก */
export function iconLinks(html, base) {
  const out = [], seen = new Set();
  for (const [tag] of tags(bare(String(html)), 'link')) {
    if (out.length > 60) break; const rel = attr(tag, 'rel').toLowerCase(), touch = /apple-touch-icon/.test(rel); if (!touch && !/(^|\s)icon(\s|$)/.test(rel)) continue;
    const href = attr(tag, 'href'); let url; if (!href || /^data:,?$/.test(href)) continue; try { url = /^data:/i.test(href) ? href : new URL(href, base).href; } catch { continue; }
    if (!/^(?:https?|data):/i.test(url) || seen.has(url)) continue; seen.add(url);
    const type = attr(tag, 'type').toLowerCase(), sizes = [...attr(tag, 'sizes').matchAll(/(\d+)x\d+/gi)].map(m => +m[1]), path = url.split(/[?#]/)[0], svg = /svg/.test(type) || /\.svg$/i.test(path) || /^data:image\/svg/i.test(url), named = +(/(\d{2,3})x\1/.exec(path)?.[1] || 0);
    out.push({ url, svg, touch, size: svg ? 0 : sizes.length ? Math.max(...sizes) : named || (touch ? 180 : /\.ico$/i.test(path) ? 32 : 40), dark: /dark/i.test(attr(tag, 'media')) });
  }
  const far = x => (x.svg ? 5 : x.size >= 48 ? Math.abs(Math.log2(x.size / SIDE)) : 6 + 48 / x.size) + (x.dark ? 10 : 0); return out.sort((a, b) => far(a) - far(b));
}
export function kindOf(b) {
  if (b.length < 16) return ''; const s = (i, n) => String.fromCharCode(...b.subarray(i, i + n));
  if (b[0] === 0x89 && s(1, 3) === 'PNG') return 'png'; if (b[0] === 255 && b[1] === 216) return 'jpeg'; if (s(0, 4) === 'GIF8') return 'gif'; if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'webp'; if (s(4, 4) === 'ftyp' && /^avi[fs]/.test(s(8, 4))) return 'avif';
  if (!b[0] && !b[1] && b[2] === 1 && !b[3] && b[4]) return 'ico'; return /^(?:\ufeff)?\s*(?:<\?xml[^>]*>\s*)?(?:<!DOCTYPE[^>[]*>\s*)?<svg[\s>]/i.test(bare(new TextDecoder().decode(b.subarray(0, 3000)))) ? 'svg' : '';
}
/** SVG แสดงผ่าน <img> เท่านั้นและส่งพร้อม CSP sandbox · ตรงนี้ตัดของที่รันได้ออกอีกชั้น และไม่ให้สีเปลี่ยนตามโหมดมืดของเครื่อง (แผ่นรองเป็นสีขาวเสมอ) */
export function safeSvg(s) {
  if (/<!ENTITY/i.test(s)) return ''; s = s.slice(Math.max(0, s.search(/<svg[\s>]/i))).replace(/<(script|foreignObject|iframe|audio|video)\b[\s\S]*?(?:<\/\1\s*>|\/>)/gi, '').replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/((?:xlink:)?href\s*=\s*["']?)\s*(?:javascript|https?|\/\/)[^"'\s>]*/gi, '$1').replace(/prefers-color-scheme\s*:\s*dark/gi, 'min-width:99999px');
  if (!/<\/svg\s*>\s*$/i.test(s)) return ''; s = s.replace(/^<svg(?![^>]*\sxmlns\s*=)/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  const paint = [...s.matchAll(/(?:fill|stroke|stop-color)\s*[:=]\s*["']?\s*([#\w(),.% ]+)/gi)].map(m => m[1].trim().toLowerCase()).filter(c => !/^(?:none|transparent|inherit|evenodd|nonzero|\d)/.test(c)), white = c => /^(?:white|#fff|#ffff|#ffffff|#ffffffff|rgba?\(255, ?255, ?255(?:, ?1)?\))$/.test(c); // ลายเส้นสีขาวล้วน (ทำไว้วางบนพื้นเข้ม): รองพื้นเข้มให้ แบบเดียวกับ ground()
  if (paint.length && paint.every(white) && (/^<svg[^>]*\bfill\s*=\s*["']?(?:white|#fff)/i.test(s) || paint.length >= (s.match(/<(?:path|circle|rect|polygon|ellipse|line|polyline|text)\b/gi) || []).length)) s = /^<svg[^>]*\sstyle\s*=\s*"/i.test(s) ? s.replace(/^(<svg[^>]*\sstyle\s*=\s*")/i, '$1background:#202020;') : s.replace(/^<svg/i, '<svg style="background:#202020"');
  return frameSvg(s);
}
/** SVG ลงกรอบจัตุรัสแบบเดียวกับ square(): ขยาย viewBox ออกข้างละ 10% ยกเว้นตัวที่มีพื้นทึบเต็มแผ่นอยู่แล้ว */
function frameSvg(s) {
  const root = /^<svg[^>]*>/i.exec(s)?.[0]; if (!root) return s; const num = n => +(/^\s*([\d.]+)(?:px)?\s*$/.exec(attr(root, n))?.[1] || 0);
  let [x, y, w, h] = attr(root, 'viewBox').split(/[\s,]+/).map(Number); if (!(w > 0 && h > 0)) { [x, y, w, h] = [0, 0, num('width'), num('height')]; if (!(w > 0 && h > 0)) return s; }
  const wide = (v, n) => v === '100%' || parseFloat(v) >= n * .98, full = /background:#202020/.test(root) || (Math.min(w, h) > Math.max(w, h) * .9 && [...s.matchAll(/<rect\b[^>]*>/gi)].some(([r]) => wide(attr(r, 'width'), w) && wide(attr(r, 'height'), h) && !/^(?:none|transparent)$/.test(attr(r, 'fill'))));
  const S = Math.max(w, h) * (full ? 1 : 1.2), n = v => +v.toFixed(3); return s.replace(root, root.replace(/\s(?:viewBox|width|height|preserveAspectRatio)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/^<svg/i, `<svg viewBox="${n(x + w / 2 - S / 2)} ${n(y + h / 2 - S / 2)} ${n(S)} ${n(S)}"`));
}

// ---------- ถอดรูปเป็นจุดสี แล้วย่อเป็น PNG เล็ก ๆ แบบเดียวกันทุกเว็บ ----------
// ป้อนทีละ 8 KB และหยุดทันทีที่ได้ครบ max: ไฟล์รูปไม่กี่ร้อย KB อาจจงใจทำให้คลายออกมาเป็นหลายร้อย MB
const pipe = async (b, s, max = Infinity) => {
  let i = 0, n = 0; const L = [], rd = new ReadableStream({ pull(c) { if (i >= b.length) c.close(); else c.enqueue(b.subarray(i, i += 8192)); } }).pipeThrough(s).getReader();
  while (n < max) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; } if (n >= max) rd.cancel().catch(() => {});
  const o = new Uint8Array(n); let k = 0; for (const x of L) { o.set(x, k); k += x.length; } return o;
};
const view = b => new DataView(b.buffer, b.byteOffset, b.byteLength);
/** PNG → { w, h, d: RGBA } · แบบสานแถว (interlace) = null */
export async function readPng(b) {
  const v = view(b), w = v.getUint32(16), h = v.getUint32(20), bit = b[24], ct = b[25], n = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct]; if (!n || b[28] || !w || !h || w * h > 1.7e6 || ![1, 2, 4, 8, 16].includes(bit)) return null;
  const idat = []; let pal = null, tr = null; for (let p = 8; p + 12 <= b.length;) { const len = v.getUint32(p), t = String.fromCharCode(...b.subarray(p + 4, p + 8)), d = b.subarray(p + 8, p + 8 + len); if (t === 'IDAT') idat.push(d); else if (t === 'PLTE') pal = d; else if (t === 'tRNS') tr = d; else if (t === 'IEND') break; p += 12 + len; }
  const all = new Uint8Array(idat.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of idat) { all.set(x, o); o += x.length; }
  const bpp = Math.max(1, n * bit >> 3), row = Math.ceil(w * n * bit / 8), raw = await pipe(all, new DecompressionStream('deflate'), (row + 1) * h); if (raw.length < (row + 1) * h) return null;
  const cur = new Uint8Array(row * h), d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], at = y * (row + 1) + 1, to = y * row;
    for (let i = 0; i < row; i++) {
      const a = i >= bpp ? cur[to + i - bpp] : 0, u = y ? cur[to + i - row] : 0, c = y && i >= bpp ? cur[to + i - row - bpp] : 0; let q = 0;
      if (f === 1) q = a; else if (f === 2) q = u; else if (f === 3) q = a + u >> 1; else if (f === 4) { const e = a + u - c, pa = Math.abs(e - a), pb = Math.abs(e - u), pc = Math.abs(e - c); q = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
      cur[to + i] = raw[at + i] + q;
    }
  }
  if (bit === 8 && (ct === 6 || ct === 2 && !tr)) { if (ct === 6) return { w, h, d: cur }; for (let i = 0, k = 0; i < cur.length; i += 3, k += 4) { d[k] = cur[i]; d[k + 1] = cur[i + 1]; d[k + 2] = cur[i + 2]; d[k + 3] = 255; } return { w, h, d }; }
  const get = (y, i) => bit === 8 ? cur[y * row + i] : bit === 16 ? cur[y * row + i * 2] : cur[y * row + (i * bit >> 3)] >> 8 - bit - i * bit % 8 & (1 << bit) - 1, up = bit < 8 ? 255 / ((1 << bit) - 1) : 1, tv = tr && ct !== 3 ? Array.from({ length: n }, (_, k) => bit === 16 ? tr[k * 2] : tr[k * 2 + 1]) : null;
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
    if (ct === 3) { const c = get(y, x) * 3; d[k] = pal?.[c]; d[k + 1] = pal?.[c + 1]; d[k + 2] = pal?.[c + 2]; d[k + 3] = tr && c / 3 < tr.length ? tr[c / 3] : 255; continue; }
    const p = Array.from({ length: n }, (_, j) => get(y, x * n + j)), rgb = n < 3 ? [p[0], p[0], p[0]] : p; d[k] = rgb[0] * up; d[k + 1] = rgb[1] * up; d[k + 2] = rgb[2] * up;
    d[k + 3] = n === 2 ? p[1] : n === 4 ? p[3] : tv && tv.every((t, j) => t === p[j]) ? 0 : 255;
  }
  return { w, h, d };
}
/** ICO → รูปที่ใหญ่พอดีในไฟล์: ข้างในเป็น PNG หรือ BMP (1 4 8 24 32 บิต กับหน้ากากโปร่งใส) */
export async function readIco(b) {
  const v = view(b), list = Array.from({ length: Math.min(v.getUint16(4, true), 40) }, (_, i) => { const p = 6 + i * 16; return p + 16 <= b.length ? { s: b[p] || 256, bits: v.getUint16(p + 6, true), n: v.getUint32(p + 8, true), at: v.getUint32(p + 12, true) } : null; }).filter(x => x && x.n > 40 && x.at + 40 < b.length);
  list.sort((a, c) => Math.min(c.s, SIDE) - Math.min(a.s, SIDE) || a.s - c.s || c.bits - a.bits);
  for (const { at, n } of list) {
    const e = b.subarray(at, at + n); if (kindOf(e) === 'png') { const r = await readPng(e).catch(() => null); if (r) return r; continue; }
    const q = view(e), head = q.getUint32(0, true), w = q.getInt32(4, true), h = Math.abs(q.getInt32(8, true)) >> 1, bit = q.getUint16(14, true), pk = q.getUint32(16, true); if (head < 40 || w < 1 || h < 1 || w > 512 || h > 512 || ![1, 4, 8, 24, 32].includes(bit) || (pk !== 0 && pk !== 3)) continue;
    const pal = head + (pk === 3 ? 12 : 0), colors = bit <= 8 ? q.getUint32(32, true) || 1 << bit : 0, px = pal + colors * 4, row = Math.ceil(w * bit / 32) * 4, mask = px + row * h, mrow = Math.ceil(w / 32) * 4, d = new Uint8Array(w * h * 4); if (e.length < mask) continue; let any = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = ((h - 1 - y) * w + x) * 4, s = px + y * row, c = bit === 32 ? s + x * 4 : bit === 24 ? s + x * 3 : pal + (e[s + (x * bit >> 3)] >> 8 - bit - x * bit % 8 & (1 << bit) - 1) * 4;
      d[k] = e[c + 2]; d[k + 1] = e[c + 1]; d[k + 2] = e[c]; d[k + 3] = bit === 32 ? e[c + 3] : 255; if (bit === 32 && e[c + 3]) any = true;
    }
    if ((bit !== 32 || !any) && e.length >= mask + mrow * h) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[((h - 1 - y) * w + x) * 4 + 3] = e[mask + y * mrow + (x >> 3)] >> 7 - x % 8 & 1 ? 0 : 255;
    return { w, h, d };
  }
  return null;
}
/** ย่อด้วยค่าเฉลี่ยของจุดที่ทับกัน (คิดความโปร่งใสด้วย ขอบจึงไม่มีเงาดำ) */
export function shrink({ w, h, d }, side = SIDE) {
  const f = side / Math.max(w, h); if (f >= 1) return { w, h, d }; const W = Math.max(1, Math.round(w * f)), H = Math.max(1, Math.round(h * f)), o = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = x * w / W, x1 = (x + 1) * w / W, y0 = y * h / H, y1 = (y + 1) * h / H; let r = 0, g = 0, b = 0, a = 0, s = 0;
    for (let j = Math.floor(y0); j < y1; j++) for (let i = Math.floor(x0); i < x1; i++) { const m = (Math.min(i + 1, x1) - Math.max(i, x0)) * (Math.min(j + 1, y1) - Math.max(j, y0)), k = (j * w + i) * 4, q = d[k + 3] * m; r += d[k] * q; g += d[k + 1] * q; b += d[k + 2] * q; a += q; s += m; }
    const k = (y * W + x) * 4; if (a) { o[k] = r / a + .5; o[k + 1] = g / a + .5; o[k + 2] = b / a + .5; o[k + 3] = a / s + .5; }
  }
  return { w: W, h: H, d: o };
}
/** ตัดขอบใสรอบโลโก้ออก (เหลือไว้นิดเดียว): บางเว็บเว้นขอบไว้เยอะจนตัวโลโก้เล็กเกินอ่านเมื่อแสดงที่ 18 px */
export function trim(p) {
  let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1; for (let y = 0, k = 3; y < p.h; y++) for (let x = 0; x < p.w; x++, k += 4) if (p.d[k] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null; const S = Math.max(x1 - x0, y1 - y0) + 1, m = Math.round(S * .03); if (S + m * 2 >= Math.max(p.w, p.h) * .94) return p;
  const n = S + m * 2, ox = Math.round((x0 + x1 + 1 - n) / 2), oy = Math.round((y0 + y1 + 1 - n) / 2), d = new Uint8Array(n * n * 4); for (let y = Math.max(0, -oy); y < n && y + oy < p.h; y++) for (let x = Math.max(0, -ox); x < n && x + ox < p.w; x++) { const i = ((y + oy) * p.w + x + ox) * 4, k = (y * n + x) * 4; d[k] = p.d[i]; d[k + 1] = p.d[i + 1]; d[k + 2] = p.d[i + 2]; d[k + 3] = p.d[i + 3]; }
  return { w: n, h: n, d };
}
/** จัดลงจัตุรัส: โลโก้ที่ทึบเต็มขอบ (แบบไอคอนแอป) ได้เต็มแผ่น · โลโก้ที่ลอยบนพื้นใสเว้นขอบข้างละราว 8% ไม่ให้ชนมุมโค้งของแผ่นรอง */
export function square(p) {
  const on = (x, y) => p.d[(y * p.w + x) * 4 + 3] > 200 ? 1 : 0; let n = 0; for (let x = 0; x < p.w; x++) n += on(x, 0) + on(x, p.h - 1); for (let y = 0; y < p.h; y++) n += on(0, y) + on(p.w - 1, y);
  const S0 = Math.max(p.w, p.h), full = n > (p.w + p.h) * 1.8 && Math.min(p.w, p.h) > S0 * .9, S = S0 + (full ? 0 : Math.max(1, Math.round(S0 * .1)) * 2); if (S === p.w && S === p.h) return p;
  const ox = S - p.w >> 1, oy = S - p.h >> 1, d = new Uint8Array(S * S * 4); for (let y = 0; y < p.h; y++) d.set(p.d.subarray(y * p.w * 4, (y + 1) * p.w * 4), ((y + oy) * S + ox) * 4); return { w: S, h: S, d };
}
/** โลโก้สีขาวบนพื้นใส (ทำไว้วางบนแถบเข้ม) จะหายไปบนแผ่นรองสีขาว → รองพื้นเข้มให้ในตัวรูป */
export function ground(p) {
  let seen = 0, light = 0, clear = 0; for (let k = 0; k < p.d.length; k += 4) { const a = p.d[k + 3]; if (a < 40) { clear++; continue; } seen += a; if (p.d[k] * .3 + p.d[k + 1] * .59 + p.d[k + 2] * .11 > 226) light += a; }
  if (!seen) return null; if (clear * 4 < p.d.length * .12 || light < seen * .93) return p;
  const d = new Uint8Array(p.d.length); for (let k = 0; k < d.length; k += 4) { const a = p.d[k + 3] / 255; for (let c = 0; c < 3; c++) d[k + c] = p.d[k + c] * a + 32 * (1 - a); d[k + 3] = 255; } return { w: p.w, h: p.h, d };
}
export async function writePng({ w, h, d }) {
  const row = w * 4, raw = new Uint8Array((row + 1) * h), t = [new Uint8Array(row), new Uint8Array(row), new Uint8Array(row)];
  for (let y = 0; y < h; y++) { // เลือกวิธีเก็บแถวที่ค่ารวมน้อยที่สุด: ดิบ ต่างจากจุดซ้าย ต่างจากจุดบน
    const s = [0, 0, 0]; for (let i = 0; i < row; i++) { const c = d[y * row + i]; t[0][i] = c; t[1][i] = c - (i > 3 ? d[y * row + i - 4] : 0); t[2][i] = c - (y ? d[(y - 1) * row + i] : 0); for (let f = 0; f < 3; f++) s[f] += Math.min(t[f][i], 256 - t[f][i]); }
    const f = s.indexOf(Math.min(...s)); raw[y * (row + 1)] = f; raw.set(t[f], y * (row + 1) + 1);
  }
  const z = await pipe(raw, new CompressionStream('deflate')), part = (name, b) => { const o = new Uint8Array(12 + b.length), v = view(o); v.setUint32(0, b.length); for (let i = 0; i < 4; i++) o[4 + i] = name.charCodeAt(i); o.set(b, 8); v.setUint32(8 + b.length, crc32(o.subarray(4, 8 + b.length))); return o; };
  const ihdr = new Uint8Array(13), v = view(ihdr); v.setUint32(0, w); v.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 6; const l = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), part('IHDR', ihdr), part('IDAT', z), part('IEND', new Uint8Array())], out = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of l) { out.set(x, o); o += x.length; } return out;
}
/** ไฟล์ไอคอนหนึ่งไฟล์ → { b, type, w } ที่ส่งให้หน้าเว็บได้ · ใช้ไม่ได้ = null */
export async function useIcon(b) {
  const k = kindOf(b); if (k === 'svg') { const s = b.length <= SVG_MAX && safeSvg(new TextDecoder().decode(b)); return s ? { b: new TextEncoder().encode(s), type: 'image/svg+xml', w: 0 } : null; }
  if (k === 'png' || k === 'ico') { let p = await (k === 'png' ? readPng(b) : readIco(b)).catch(() => null); if (p) { if (!(p = trim(p)) || Math.max(p.w, p.h) < 8) return null; const w = Math.min(SIDE, Math.max(p.w, p.h)); p = ground(shrink(square(p))); return p && { b: await writePng(p), type: 'image/png', w }; } if (k === 'ico') return null; }
  if (k === 'gif' && Math.max(b[6] | b[7] << 8, b[8] | b[9] << 8) < 8) return null; // จุดใสสำหรับนับคนเข้าเว็บ
  return k && b.length <= RAW_MAX ? { b, type: 'image/' + k, w: SIDE } : null; // JPEG WebP GIF AVIF และ PNG แบบสานแถว: ส่งตามเดิมถ้าไฟล์เล็กพอ
}

// ---------- ไปเอามาจากเว็บ ----------
// ไอคอนตั้งต้นของเครื่องมือทำเว็บที่เจ้าของยังไม่ได้เปลี่ยน (WordPress Joomla Drupal Moodle Wix Squarespace Webflow Google Sites และที่ติดมากับชุดเริ่มโปรเจกต์) ไม่ใช่โลโก้ของเว็บนั้น: รู้จากที่อยู่ หรือจากขนาดกับ crc32 ของไฟล์
const STOCK_AT = /\/wp-(?:includes|admin)\/images\/|joomla-favicon|\/media\/system\/images\/|\/(?:core\/)?misc\/(?:favicon|druplicon)|\/theme\/image\.php\/|\/pfavico\.ico|default-favicon|website-files\.com\/img\/(?:favicon|webclip)|\/atari\/images\/public\//i;
export const STOCK = new Set(['25931-1wbj5mq', '15086-xir587' /* Next.js */, '3870-tua0cp', '5347-z1gct7', '9664-kk2pvw' /* React */, '1497-244h31', '9522-1r686vz' /* Vite */, '4286-vxbzcb' /* Vue */, '8636-1t2o2gi' /* Nuxt */, '3626-1rkvx92' /* Docusaurus */, '766-9lsk4g' /* Read the Docs */, '3638-atjm3a' /* Blogger */, '12399-1gwh479' /* Joomla */]);
// โดเมนที่ส่งต่อไปเพจโซเชียลหรือร้านในตลาดกลาง: ไอคอนที่ได้เป็นของแพลตฟอร์ม
const SOCIAL = /(?:^|\.)(?:facebook\.com|fb\.\w+|youtube\.com|youtu\.be|instagram\.com|tiktok\.com|twitter\.com|x\.com|t\.co|line\.me|lin\.ee|linktr\.ee|shopee\.co\.th|lazada\.co\.th)$/;
const away = (url, host) => /^https?:/i.test(url) && SOCIAL.test(new URL(url).hostname) && !SOCIAL.test(host);
async function get(url, accept, max, ms) {
  if (/^data:/i.test(url)) { const m = /^data:([^,]*),([\s\S]*)$/i.exec(url); if (!m || m[2].length > SVG_MAX) return null; const t = decodeURIComponent(m[2].replace(/%(?![0-9a-f]{2})/gi, '%25')); return { b: /;base64/i.test(m[1]) ? Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)) : new TextEncoder().encode(t), url }; }
  const r = await fetch(url, { headers: { 'user-agent': BOT_UA, accept, 'accept-language': 'en;q=0.8,th;q=0.7' }, redirect: 'follow', signal: AbortSignal.timeout(ms) }); if (!r.ok || !r.body) { r.body?.cancel().catch(() => {}); return null; }
  const rd = r.body.getReader(), L = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; if (n >= max) { rd.cancel().catch(() => {}); break; } }
  const b = new Uint8Array(n); let o = 0; for (const x of L) { b.set(x, o); o += x.length; } return { b, url: r.url || url, cut: n >= max };
}
/** หน้าแรกที่มีไว้ส่งต่ออย่างเดียว (พบบ่อยในเว็บโรงเรียนและหน่วยงานไทย) → ที่อยู่หน้าจริงในเว็บเดียวกัน · ไม่ใช่หน้าส่งต่อ หรือส่งไปเว็บอื่น = '' */
export function nextPage(html, at) {
  let to = ''; for (const [tag] of tags(html, 'meta')) if (/^refresh$/i.test(attr(tag, 'http-equiv'))) { to = /\burl\s*=\s*["']?\s*([^"'>\s]+)/i.exec(attr(tag, 'content'))?.[1] || ''; break; }
  if (!to) for (const [, end] of tags(html, 'script')) if ((to = /^\s*(?:(?:window|document|top|self)\.)?location(?:\.href)?\s*(?:=|\.replace\()\s*["']([^"'\s]+)["']\s*\)?\s*;?\s*<\/script/i.exec(html.slice(end, end + 400))?.[1] || '')) break;
  if (!to) return '';
  try { const a = new URL(at), u = new URL(to.replace(/&amp;/g, '&'), at), site = x => x.hostname.replace(/^www\./, ''); u.hash = ''; return /^https?:$/.test(u.protocol) && ('.' + site(u)).endsWith('.' + site(a)) && u.href !== a.href ? u.href.replace(/^http:/, 'https:') : ''; } catch { return ''; }
}
/** หาโลโก้ของเว็บหนึ่ง (flat = ไม่เอา SVG สำหรับแอปมือถือที่วาด SVG ไม่ได้): ไอคอนที่หน้าแรกประกาศไว้ → ที่อยู่มาตรฐาน → เว็บแม่ (docs.example.com → example.com) · null = เจอแต่รูปที่ไม่ใช่โลโก้ของเว็บ · undefined = ไม่เจออะไรเลย (เว็บไม่ตอบ หรือตอบเป็นหน้ากันบอต) */
export async function findLogo(host, until = Date.now() + 12000, flat = false) {
  const left = (n = 5000) => Math.max(300, Math.min(n, until - Date.now())), base = `https://${host}/`; let page = null, best = null, junk = false;
  // ชื่อหลักของเว็บ: หลายเว็บเปิดได้เฉพาะที่มี www. จึงลองสองที่อยู่พร้อมกัน · เอาหน้าที่ประกาศไอคอนไว้ก่อน (บางเว็บตอบหน้าเปล่าที่ชื่อเดียว)
  const seen1 = [], open = async (u, last = false) => { const p = await get(u, 'text/html,application/xhtml+xml', 700e3, left()); if (!p) throw new Error('closed'); if (away(p.url, host)) { junk = true; throw new Error('elsewhere'); } const t = new TextDecoder().decode(p.b), to = (p.links = iconLinks(t, p.url)).length || last ? '' : nextPage(t, p.url), real = to && await open(to, true).catch(() => null); if (real) return real; seen1.push(p); if (!p.links.length) throw new Error('no icon'); return p; };
  page = await Promise.any([open(base), ...(parentHost(host) ? [] : [open(`https://www.${host}/`)])]).catch(() => seen1[0] || null);
  const at = page?.url || base, all = (page?.links || []).filter(x => !flat || !x.svg), links = all.slice(0, 4), late = all.slice(4).sort((a, b) => a.touch - b.touch).slice(0, 5).map(x => ({ ...x, late: true })), seen = new Set(all.map(x => x.url)), std = ['/apple-touch-icon.png', '/favicon.ico'].map(p => new URL(p, at).href).filter(u => !seen.has(u));
  // ประกาศไอคอนที่คมพอไว้แล้ว: ใช้ตามนั้น · มีแต่ตัวเล็กหรือไม่ประกาศเลย: ลองที่อยู่มาตรฐานก่อน
  const list = links[0]?.size >= 48 || links[0]?.svg ? [...links, ...std.map(url => ({ url }))] : [{ url: std[0] }, ...links, { url: std[1] }];
  for (const x of [...list, ...late]) { // late: หน้าเว็บประกาศไว้หลายไฟล์ แต่ตัวแรก ๆ เปิดไม่ได้ (ไฟล์ถูกย้ายหรือปิด) จึงลองตัวที่เหลือ
    if (x.late && best) break; if (!x.url || Date.now() > until) continue; if (STOCK_AT.test(x.url)) { junk = true; continue; } const f = await get(x.url, 'image/png,image/svg+xml,image/*;q=0.8,*/*;q=0.5', MAX, left(4000)).catch(() => null); if (!f || f.cut) continue;
    const u = !STOCK_AT.test(f.url) && !away(f.url, host) && (host === 'nextjs.org' || !STOCK.has(`${f.b.length}-${crc32(f.b).toString(36)}`)) && await useIcon(f.b).catch(() => null); if (!u && kindOf(f.b)) junk = true; if (flat && u && !u.w) continue;
    if (u && (!best || u.w > best.w)) best = { ...u, src: x.url.slice(0, 300) }; if (best && (best.w >= 48 || !best.w)) return best;
  }
  if (best) return best; const up = parentHost(host), r = up && Date.now() < until ? await findLogo(up, until, flat) : undefined; return r || (junk ? null : r);
}

// ---------- ส่งให้หน้าเว็บ ----------
const HEAD = { 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox", 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' };
const none = (sec, status = 204) => new Response(null, { status, headers: { ...HEAD, 'cache-control': `public, max-age=${sec}` } }), good = (b, type, sec = 604800) => new Response(b, { headers: { ...HEAD, 'content-type': type, 'cache-control': `public, max-age=${sec}, stale-while-revalidate=${sec * 4}` } });
// แต่ละคำขอไปเอาเอง ห้ามให้หลายคำขอรอ promise ตัวเดียวกัน: ลูกค้าเปลี่ยนหน้ากลางทางแล้วงานของคำขอนั้นถูกยกเลิก คนที่รออยู่ด้วยจะค้างไม่มีวันจบ · waitUntil = คนขอไปแล้วก็ยังเก็บให้เสร็จ
const RULE = 2, MORE = 3; // RULE: แก้วิธีเลือกโลโก้แล้วเพิ่มเลขนี้ ของที่เก็บไว้ด้วยวิธีเก่าจะไปเอาใหม่เมื่อมีคนขอครั้งถัดไป · MORE (ไม่น้อยกว่า RULE): เพิ่มทางหาโลโก้แล้วเพิ่มเลขนี้ เฉพาะเว็บที่เคยหาไม่เจอจะลองใหม่
const PIX = '@png', isSvg = o => o?.httpMetadata?.contentType === 'image/svg+xml'; // logo/<โดเมน>@png = ไอคอนแบบจุดภาพของเว็บที่โลโก้หลักเป็น SVG
const fresh = (env, ctx, host, flat = false) => {
  const key = `logo/${host}${flat ? PIX : ''}`, job = findLogo(host, undefined, flat).catch(() => undefined).then(async r => {
    const was = r === undefined ? await env.SLIPS?.get(key).catch(() => null) : null, now = Date.now(), v = String(MORE); // เว็บล่มหรือปิดประตูตอนครบกำหนด: โลโก้เดิมใช้ต่อ อีก 3 วันค่อยลองใหม่
    if (was && !was.customMetadata?.none) await env.SLIPS.put(key, await new Response(was.body).arrayBuffer(), { httpMetadata: was.httpMetadata, customMetadata: { ...was.customMetadata, v, at: String(now - KEEP + KEEP_NONE) } }).catch(() => {});
    else await env.SLIPS?.put(key, r?.b || new Uint8Array(), { httpMetadata: { contentType: r?.type || 'text/plain' }, customMetadata: { v, at: String(now), ...(r ? { src: r.src } : { none: '1' }) } }).catch(() => {});
    return r;
  }); ctx?.waitUntil?.(job); return job;
};
let fixed = null; const famous = host => (fixed ||= new Set([...seedHosts().map(h => h.name), ...TOP.split('\n').map(x => (x.includes('.') ? x : x + '.com'))].map(h => h.replace(/^www\./, '')))).has(host); // เว็บในคลังค้นของเรากับเว็บที่ทั่วโลกอ้างถึงมากสุด
const again = new Map(), due = host => { const now = Date.now(); if (now - (again.get(host) || 0) < 60e3) return false; if (again.size > 500) again.clear(); again.set(host, now); return true; }; // ของเก่าครบกำหนด: ไปเอาใหม่คนเดียวพอ
// เว็บที่ไม่ยอมให้เซิร์ฟเวอร์เราเข้า (หน่วยงาน ธนาคาร มหาวิทยาลัยของไทย และเว็บใหญ่บางแห่ง): มีโลโก้สำรองที่ดูด้วยตาแล้วใน public/img/site/<โดเมน>.png เพิ่มด้วย tools/sitelogo.mjs
export const HELD = new Set(SPARE.split('\n')); const heldOf = h => (!h || HELD.has(h) ? h : heldOf(parentHost(h)));
/** แผ่นตัวอักษรแรกของชื่อเว็บ */
const letterOf = h => { const p = h.split('.'), c = (p.length > 2 && /^(?:docs?|m|en|th|blog|help|support|developers?|api|app|shop|news)$/.test(p[0]) ? p[1] : p[0])[0]; return /[a-z0-9]/.test(c) ? c.toUpperCase() : '#'; };
const letter = h => good(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#e9e9e4"/><text x="32" y="43.5" text-anchor="middle" font-family="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif" font-size="33" font-weight="600" fill="#5d5e59">${letterOf(h)}</text></svg>`, 'image/svg+xml', 86400);
export async function serveLogo(req, env, ctx, path) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return none(60, 405);
  const host = cleanHost(path.slice(6)), q = new URL(req.url).searchParams, flat = q.has('png'); if (!host) return none(86400);
  const own = async (f, sec) => good((await env.ASSETS.fetch(new Request(new URL(f, req.url)))).body, 'image/png', sec); if (OWN.test(host)) return own('/icon-192.png');
  // ไม่ได้โลโก้ของเว็บเอง: ของสำรอง → ของเว็บแม่ที่เก็บไว้แล้ว (หน่วยงานย่อย คณะ สาขา) → ไม่มี
  const at = (h, s = '') => env.SLIPS?.get(`logo/${h}${s}`).catch(() => null), held = heldOf(host), kin = async h => { let o = h && await at(h); if (flat && isSvg(o)) o = await at(h, PIX); return !h ? null : o && !o.customMetadata?.none ? o : kin(parentHost(h)); };
  const no = async sec => { if (held) return own(`/img/site/${held}.png`, 86400); const o = await kin(parentHost(host)); return o ? good(o.body, o.httpMetadata?.contentType || 'image/png', 86400) : flat || q.has('only') ? none(sec) : letter(host); };
  let o = await at(host); const pix = flat && isSvg(o); if (pix) o = await at(host, PIX);
  if (o) { const bad = !!o.customMetadata?.none, old = (+o.customMetadata?.v || 1) < (bad ? MORE : RULE), age = Date.now() - (+o.customMetadata?.at || 0); if ((old || age > (bad ? KEEP_NONE : KEEP)) && due(host)) fresh(env, ctx, host, pix); return bad ? no(old ? 600 : 86400) : good(o.body, o.httpMetadata?.contentType || 'image/png', old ? 600 : undefined); }
  if (q.has('kept') && !famous(host)) return no(300);
  if (await limited(env, 'logo:' + ip(req, env), 300, 3600e3).catch(() => false)) return no(600); // เว็บที่ยังไม่เคยเก็บ: กันคนใช้เซิร์ฟเวอร์เราไล่ยิงเว็บอื่น
  if (held) { if (due(host)) fresh(env, ctx, host, pix); return no(); } // มีของสำรอง: ส่งไปก่อน ไม่ต้องรอเว็บที่มักไม่ตอบ
  let r = await fresh(env, ctx, host, pix); if (flat && r?.type === 'image/svg+xml') r = await fresh(env, ctx, host, true); return r ? good(r.b, r.type) : no(3600);
}
