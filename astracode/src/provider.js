// ---------- ผู้ให้บริการโมเดล: ที่อยู่และชื่ออยู่ใน settings.providers ไม่อยู่ในโค้ด ----------
// repo นี้เป็นสาธารณะ และลูกค้าไม่ต้องรู้ว่าเราซื้อจากใคร: ห้ามเขียนชื่อหรือโดเมนของผู้ให้บริการในโค้ด หน้าเว็บ เทสต์ หรือเอกสาร (tests/hidden-names.test.mjs เฝ้าอยู่)
// { main: ชื่อบัญชีหลัก, api: ที่อยู่ API หลัก, studio: หน้าราคาสื่อ, key: ต้นของคีย์ที่อ่านยอดได้, token: ชื่อ secret ที่อ่านรายงานยอดใช้,
//   buffered: ต้นของชื่อ secret ที่ช่องทางส่งคำตอบทีเดียวตอนเขียนเสร็จ, hosts: { ชื่อบัญชี: โดเมน }, names: [ชื่ออื่นที่ต้องไม่ให้ลูกค้าเห็น] }
import { getSetting } from './billing.js';

export const NO_PROVIDERS = Object.freeze({ main: '', api: '', studio: '', key: '', token: '', buffered: '', hosts: {}, names: [] });
const str = v => (typeof v === 'string' ? v.trim() : ''), url = v => (/^https:\/\/[^\s/]+/.test(str(v)) ? str(v).replace(/\/+$/, '') : '');
export function parseProviders(raw) {
  let p; try { p = JSON.parse(raw || '{}') || {}; } catch { p = {}; }
  const hosts = Object.fromEntries(Object.entries(p.hosts && typeof p.hosts === 'object' ? p.hosts : {}).filter(([, h]) => str(h)).map(([k, h]) => [k, str(h).toLowerCase()]));
  return { main: str(p.main), api: url(p.api), studio: url(p.studio), key: str(p.key), token: str(p.token), buffered: str(p.buffered), hosts, names: (Array.isArray(p.names) ? p.names : []).map(str).filter(n => n.length > 3) };
}
const MEMO = 60e3, C = new WeakMap(); // เก็บค่าที่อ่านแล้ว ไม่เก็บ promise (คำขออื่นต้องไม่รอกัน)
let last = NO_PROVIDERS; // ชุดล่าสุดที่ isolate นี้อ่านได้ ให้ฟังก์ชันที่รอไม่ได้ใช้
export const setProviders = (env, raw, now = Date.now()) => { const p = parseProviders(raw); C.set(env.DB, { p, t: now }); return (last = p); };
export async function providers(env) {
  const c = C.get(env.DB); if (c && Date.now() - c.t < MEMO) return (last = c.p);
  try { return setProviders(env, await getSetting(env, 'providers')); } catch { return c?.p || last; }
}
export const lastProviders = () => last;

const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), W = new WeakMap();
const nameRe = p => { // ชื่อบัญชี โดเมน และชื่ออื่น ที่มีหรือไม่มีคำว่า AI ต่อท้าย · ยาวก่อนสั้น
  if (W.has(p)) return W.get(p);
  const all = [...new Set([...Object.keys(p.hosts), ...Object.values(p.hosts), ...p.names])].filter(n => n.length > 3).sort((a, b) => b.length - a.length);
  const re = all.length ? new RegExp(`(?:https?:\\/\\/)?(?:[a-z0-9-]+\\.)*(?:${all.map(rx).join('|')})(?:\\/[^\\s"'<>)]*)?(?:[ -]AI\\b)?`, 'gi') : null;
  W.set(p, re); return re;
};
/** ข้อความที่ลูกค้าจะเห็น: เปลี่ยนชื่อและที่อยู่ของผู้ให้บริการเป็นคำกลาง */
export const maskNames = (t, p = last, to = 'upstream') => { const re = nameRe(p); return re ? String(t ?? '').replace(re, to) : String(t ?? ''); };

// ---------- ไฟล์คลิปและรูปที่ผู้ให้บริการส่งมา ----------
// ป้ายข้อความในไฟล์ (ชื่อโปรแกรม คำอธิบาย ลิงก์) อาจมีชื่อผู้ให้บริการ: เขียนทับด้วยช่องว่างยาวเท่าเดิม ขนาดไฟล์และภาพไม่เปลี่ยน
// ไม่แตะเนื้อภาพและเสียง และไม่แตะใบรับรองที่บอกว่าไฟล์สร้างด้วย AI (C2PA): ลูกค้าและแพลตฟอร์มยังตรวจได้ตามเดิม
const u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0, cc = (b, i) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
let CRC; const crc32 = (b, from, to) => { if (!CRC) CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); let c = 0xffffffff; for (let i = from; i < to; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function blank(b, from, to, words) { // เขียนทับคำ (ไม่สนตัวใหญ่เล็ก) ด้วยช่องว่าง · คืนจำนวนที่แก้
  let n = 0; const low = c => (c > 64 && c < 91 ? c + 32 : c);
  for (let i = from; i < to; i++) for (const w of words) { if (i + w.length > to || low(b[i]) !== w[0]) continue; let k = 1; while (k < w.length && low(b[i + k]) === w[k]) k++; if (k === w.length) { b.fill(32, i, i + k); n++; i += k - 1; break; } }
  return n;
}
/** @returns {{ bytes: Uint8Array, hit: number, left: boolean }} hit = จำนวนป้ายที่แก้ · left = ยังมีชื่ออยู่ในใบรับรอง AI ที่เราไม่แตะ */
export function cleanMedia(buf, p = last) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf), enc = new TextEncoder(), /* แก้ในก้อนเดิม ไม่คัดลอก: คลิปอาจใหญ่หลายสิบ MB */ words = [...new Set([...Object.values(p.hosts), ...Object.keys(p.hosts), ...p.names])].filter(n => n.length > 3).sort((x, y) => y.length - x.length).map(n => enc.encode(n.toLowerCase()));
  let hit = 0, left = false; if (!words.length || b.length < 12) return { bytes: b, hit, left };
  const kept = (f, t) => { if (blank(b.slice(f, t), 0, t - f, words)) left = true; };
  if (cc(b, 4) === 'ftyp') { // MP4: ไล่ทีละกล่องชั้นนอก ข้าม mdat (ภาพและเสียง) · uuid = ใบรับรอง
    for (let i = 0; i + 8 <= b.length;) {
      let n = u32(b, i), t = cc(b, i + 4); if (n === 1) n = u32(b, i + 8) * 2 ** 32 + u32(b, i + 12); else if (n === 0) n = b.length - i; if (n < 8) break;
      const end = Math.min(b.length, i + n); if (t === 'uuid') kept(i + 8, end); else if (t !== 'mdat') hit += blank(b, i + 8, end, words); i = end;
    }
  } else if (b[0] === 0x89 && b[1] === 0x50) { // PNG: เฉพาะก้อนข้อความ แล้วคิดเลขตรวจใหม่
    for (let i = 8; i + 12 <= b.length;) { const n = u32(b, i), t = cc(b, i + 4), end = i + 8 + n; if (end + 4 > b.length) break; if (/^(tEXt|iTXt|eXIf)$/.test(t)) { const k = blank(b, i + 8, end, words); if (k) { hit += k; const c = crc32(b, i + 4, end); b[end] = c >>> 24; b[end + 1] = c >>> 16; b[end + 2] = c >>> 8; b[end + 3] = c; } } else if (t === 'caBX') kept(i + 8, end); if (t === 'IEND') break; i = end + 4; }
  } else if (b[0] === 0xff && b[1] === 0xd8) { // JPEG: ส่วนหัวก่อนเนื้อภาพ (FFDA) · APP11 = ใบรับรอง
    for (let i = 2; i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda;) { const m = b[i + 1], n = (b[i + 2] << 8) | b[i + 3], end = Math.min(b.length, i + 2 + n); if (n < 2) break; if (m === 0xeb) kept(i + 4, end); else if (m === 0xfe || (m >= 0xe0 && m <= 0xef)) hit += blank(b, i + 4, end, words); i = end; }
  } else if (cc(b, 0) === 'RIFF' && cc(b, 8) === 'WEBP') { // WebP: EXIF และ XMP
    for (let i = 12; i + 8 <= b.length;) { const n = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0, t = cc(b, i), end = Math.min(b.length, i + 8 + n); if (t === 'EXIF' || t === 'XMP ') hit += blank(b, i + 8, end, words); else if (t === 'C2PA') kept(i + 8, end); i = end + (n & 1); }
  }
  return { bytes: b, hit, left };
}
