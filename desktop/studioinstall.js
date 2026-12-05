// ติดตั้ง panel Kyber Studio ลง Premiere Pro (Windows): คัดลอกไฟล์ไปโฟลเดอร์ CEP ของผู้ใช้ + เขียน studio.json
// คัดลอกทีละไฟล์ด้วย readFileSync (อ่านจากใน app.asar ได้ · fs.cpSync อ่าน asar ไม่ได้)
'use strict';
const fs = require('fs'), path = require('path');
const { execFile } = require('child_process');

const ID = 'dev.hypatir.kyber.studio';
const destDir = appData => path.join(appData, 'Adobe', 'CEP', 'extensions', ID);
// panel ยังไม่ได้เซ็นด้วยใบรับรองของ Adobe: ต้องเปิด PlayerDebugMode ให้ Premiere โหลด (CEP 9–12 = Premiere 2020 ถึงปัจจุบัน)
const CSXS = [9, 10, 11, 12];

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  let n = 0;
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const a = path.join(src, e.name), b = path.join(dst, e.name);
    if (e.isDirectory()) n += copyDir(a, b); else { fs.writeFileSync(b, fs.readFileSync(a)); n++; }
  }
  return n;
}

// ลบของเดิมแล้วคัดลอกใหม่ทั้งชุด (ไฟล์ที่เลิกใช้ไม่ค้าง) แล้วเขียนค่าที่ panel ต้องใช้
function install({ src, appData, key, base, ffmpeg, version }) {
  const dst = destDir(appData);
  fs.rmSync(dst, { recursive: true, force: true });
  const files = copyDir(src, dst);
  writeConfig(dst, { key, base, ffmpeg, version });
  return { dst, files };
}

// คีย์อยู่ในโฟลเดอร์ผู้ใช้ (AppData) ที่เดียวกับ settings ของแอป
const writeConfig = (dst, { key, base, ffmpeg, version }) => fs.writeFileSync(path.join(dst, 'studio.json'), JSON.stringify({ key, base, ffmpeg, version }, null, 2));

const installed = appData => fs.existsSync(path.join(destDir(appData), 'CSXS', 'manifest.xml'));

// ต้องคัดลอกใหม่เมื่อแอปอัปเดต หรือเปลี่ยนบัญชี/ที่อยู่ ffmpeg
function stale(appData, want) {
  try { const c = JSON.parse(fs.readFileSync(path.join(destDir(appData), 'studio.json'), 'utf8')); return ['key', 'base', 'ffmpeg', 'version'].some(k => c[k] !== want[k]); } catch (e) { return true; }
}

const reg = args => new Promise(ok => execFile('reg', args, { windowsHide: true, timeout: 10e3 }, e => ok(!e)));
async function debugMode() {
  const r = await Promise.all(CSXS.map(v => reg(['add', `HKCU\\Software\\Adobe\\CSXS.${v}`, '/v', 'PlayerDebugMode', '/t', 'REG_SZ', '/d', '1', '/f'])));
  return r.some(Boolean);
}

module.exports = { ID, destDir, install, installed, stale, writeConfig, debugMode, copyDir };
