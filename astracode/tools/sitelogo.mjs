// โลโก้สำรองของเว็บที่ไม่ยอมให้เซิร์ฟเวอร์เราเข้า (ใช้เมื่อ /logo/<โดเมน> ไปเอาของเว็บเองไม่ได้)
//   node tools/sitelogo.mjs example.com                        เอาจากเว็บนั้นเอง (บางเว็บปิดเฉพาะเซิร์ฟเวอร์ แต่ตอบเครื่องเรา)
//   node tools/sitelogo.mjs example.com logo.png "ที่มา"         จากไฟล์ PNG ที่หามา ดูด้วยตาก่อนว่าเป็นโลโก้ปัจจุบันของเว็บนั้นจริง
//   node tools/sitelogo.mjs                                    เขียนรายชื่อใหม่จากไฟล์ที่มี (หลังลบไฟล์)
// ได้ public/img/site/<โดเมน>.png บรรทัดที่มาใน sources.txt และรายชื่อใน src/sitelogos.js (เทสต์ตรวจว่าสามอย่างตรงกัน)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { SIDE, cleanHost, findLogo, readPng, useIcon } from '../src/sitelogo.js';

const dir = new URL('../public/img/site/', import.meta.url), list = new URL('sources.txt', dir), [name, file, from] = process.argv.slice(2);
if (name) {
  const host = cleanHost(name); if (!host || (file && !from)) { console.error('ใช้: node tools/sitelogo.mjs <โดเมน> [ไฟล์.png "ที่มา"]'); process.exit(1); }
  let got; if (file) { const b = new Uint8Array(readFileSync(file)), p = await readPng(b).catch(() => null); got = await useIcon(b); if (p && p.w === p.h && p.w <= SIDE && got && b.length < got.b.length) got.b = b; } else got = await findLogo(host); // ไฟล์ที่จัดขนาดและย่อจานสีมาแล้ว ใช้ตามเดิม
  if (got?.type !== 'image/png') { console.error(host, got ? 'ได้ ' + got.type + ' ต้องแปลงเป็น PNG ก่อน แล้วส่งเป็นไฟล์' : 'ไม่ได้โลโก้'); process.exit(1); }
  writeFileSync(new URL(host + '.png', dir), got.b); const old = existsSync(list) ? readFileSync(list, 'utf8').trimEnd().split('\n') : [];
  writeFileSync(list, [...old.filter(l => !l.startsWith(host + '\t')), `${host}\t${from || got.src}`].join('\n') + '\n'); console.log(host, got.w + ' px', got.b.length + ' ไบต์', from || got.src);
}
const all = readdirSync(dir).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)).sort();
writeFileSync(new URL('../src/sitelogos.js', import.meta.url), `// เว็บที่มีโลโก้สำรองใน public/img/site · เขียนโดย tools/sitelogo.mjs อย่าแก้มือ\nexport default \`${all.join('\n')}\`;\n`); console.log('มีโลโก้สำรอง', all.length, 'เว็บ');
