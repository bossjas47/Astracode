// อ่านและเขียนไฟล์ zip ของ Office (.docx .xlsx) ใน Worker: ไฟล์ข้างในที่ไม่ได้แก้ส่งต่อทั้งก้อนเดิม ไม่บีบใหม่
// ไฟล์ใบ (ไม่ import อะไร) · ใช้โดย worddoc.js
const TABLE = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
export const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const PART_MAX = 60e6; // กัน zip ระเบิด: ไฟล์เดียวข้างในโตเกินนี้ไม่แตก (นับของจริงตอนแตก ขนาดที่ไฟล์บอกเองเชื่อไม่ได้)
const through = async (b, s) => { const r = new Blob([b]).stream().pipeThrough(s).getReader(), L = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > PART_MAX) { r.cancel().catch(() => {}); throw new Error('the file is too large inside'); } L.push(value); } const o = new Uint8Array(n); let i = 0; for (const x of L) { o.set(x, i); i += x.length; } return o; };

/** → Map ชื่อ → { name, method, crc, usize, data } ตามลำดับเดิม · ไฟล์เสียหรือเข้ารหัส = โยน Error */
export function readZip(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), dec = new TextDecoder(), out = new Map();
  let e = u8.length - 22; const stop = Math.max(0, e - 65535); while (e >= stop && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < stop || e < 0) throw new Error('the file is damaged (not a complete zip)');
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('the file is damaged (its list of parts is broken)');
    const flags = v.getUint16(p + 8, true), nl = v.getUint16(p + 28, true), lo = v.getUint32(p + 42, true), size = v.getUint32(p + 20, true), name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    if (flags & 1) throw new Error('the file is locked with a password');
    const at = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
    if (!name.endsWith('/')) out.set(name, { name, method: v.getUint16(p + 10, true), crc: v.getUint32(p + 16, true), usize: v.getUint32(p + 24, true), data: u8.subarray(at, at + size) });
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
export async function partText(z) {
  if (!z) return ''; if (z.usize > PART_MAX || z.data.length > PART_MAX) throw new Error('the file is too large inside');
  if (z.method !== 0 && z.method !== 8) throw new Error('the file is packed in a way that cannot be read');
  return new TextDecoder().decode(z.method ? await through(z.data, new DecompressionStream('deflate-raw')) : z.data);
}
export async function setPart(zip, name, text) { const b = new TextEncoder().encode(text); zip.set(name, { name, method: 8, crc: crc32(b), usize: b.length, data: await through(b, new CompressionStream('deflate-raw')) }); }
export function writeZip(zip) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  for (const z of zip.values()) {
    const n = enc.encode(z.name), h = new Uint8Array(30 + n.length), c = new Uint8Array(46 + n.length), a = new DataView(h.buffer), b = new DataView(c.buffer);
    a.setUint32(0, 0x04034b50, true); a.setUint16(4, 20, true); a.setUint16(6, 0x800, true); a.setUint16(8, z.method, true); a.setUint16(12, 0x21, true); a.setUint32(14, z.crc, true); a.setUint32(18, z.data.length, true); a.setUint32(22, z.usize, true); a.setUint16(26, n.length, true); h.set(n, 30);
    b.setUint32(0, 0x02014b50, true); b.setUint16(4, 20, true); b.setUint16(6, 20, true); b.setUint16(8, 0x800, true); b.setUint16(10, z.method, true); b.setUint16(14, 0x21, true); b.setUint32(16, z.crc, true); b.setUint32(20, z.data.length, true); b.setUint32(24, z.usize, true); b.setUint16(28, n.length, true); b.setUint32(42, at, true); c.set(n, 46);
    parts.push(h, z.data); dir.push(c); at += h.length + z.data.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), end = new Uint8Array(22), v = new DataView(end.buffer); v.setUint32(0, 0x06054b50, true); v.setUint16(8, dir.length, true); v.setUint16(10, dir.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22); let i = 0; for (const x of [...parts, ...dir, end]) { out.set(x, i); i += x.length; } return out;
}
