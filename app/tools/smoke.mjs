// แอปเปิดได้และวาดคำตอบครบบน Android รุ่นเก่าสุดและใหม่สุดที่รองรับ · node smoke.mjs <แอป.apk> <โฟลเดอร์ผล> · ไม่ต้องล็อกอิน ใช้หน้าทดสอบของ build สาขางาน
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { adb, into, lab, launch, PKG, see, sh, shot, sleep, until } from './device.mjs';

const [apk, dir] = process.argv.slice(2), out = into(dir), api = sh('getprop ro.build.version.sdk').trim(), rows = [], ok = (name, detail = '') => { rows.push([name, detail]); console.log('✓', name, detail); };
adb('install', apk); await sleep(1000); adb('logcat', '-b', 'main', '-c'); launch(); await see('#login', 90e3); await sleep(1500); shot(`api${api}-login`); ok('เปิดครั้งแรกถึงหน้าล็อกอิน');
sh('settings put system font_scale 2.0'); sh('am force-stop ' + PKG); launch(); await see('#login', 60e3); await sleep(1500); shot(`api${api}-login-200`); sh('settings put system font_scale 1.0'); ok('ตัวอักษรของระบบ 200%');
sh('am force-stop ' + PKG); adb('logcat', '-b', 'main', '-c'); sh(`am start -a android.intent.action.VIEW -d "dev.hypatir.kyber://lab?mode=split&calm=1&cps=1200&auto=1" ${PKG}`);
const done = await until('ข้อความไหลจนจบ', () => lab('done')[0], 120e3); shot(`api${api}-stream`); if (!done.ok) throw new Error('ข้อความไม่ครบ ' + JSON.stringify(done)); ok('คำตอบ 20,000 ตัวอักษรขึ้นครบ', `${done.chars} ตัวอักษร`);
const crash = adb('logcat', '-d', '-b', 'crash').split('\n').filter(l => l.includes(PKG)); if (crash.length) throw new Error('แอปล้ม ' + crash[0]); ok('ไม่ล้ม');
const md = [`### Android API ${api}`, '', ...rows.map(([a, b]) => `- ${a}${b ? ' · ' + b : ''}`)].join('\n'); writeFileSync(join(out, 'smoke.md'), md); if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n', { flag: 'a' });
