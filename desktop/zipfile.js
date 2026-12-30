// ไฟล์ .zip จากรายการ [ชื่อ, Buffer] ในหน่วยความจำ (งานของ Dex ที่ทำไฟล์ไว้มากเกินส่งทีละไฟล์) · ชื่อเป็น UTF-8 เวลาไม่ใส่ เนื้อเหมือนกัน = ไฟล์เหมือนกัน
'use strict';
const zlib = require('zlib');
function zipOf(list) {
  const parts = [], dir = []; let at = 0;
  for (const [name, buf] of list) {
    const n = Buffer.from(String(name).replace(/\\/g, '/').replace(/^\/+/, '')), z = zlib.deflateRawSync(buf), pack = z.length < buf.length, data = pack ? z : buf, h = Buffer.alloc(30), d = Buffer.alloc(46), crc = zlib.crc32(buf);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(pack ? 8 : 0, 8); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(buf.length, 22); h.writeUInt16LE(n.length, 26);
    d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(20, 4); h.copy(d, 6, 4, 30); d.writeUInt32LE(at, 42); parts.push(h, n, data); dir.push(d, n); at += 30 + n.length + data.length;
  }
  const size = dir.reduce((s, b) => s + b.length, 0), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(list.length, 8); e.writeUInt16LE(list.length, 10); e.writeUInt32LE(size, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...parts, ...dir, e]);
}
module.exports = { zipOf };
