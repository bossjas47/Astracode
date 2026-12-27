// ซ้อมถอยกลับ: แอป 2.0 ที่ล็อกอินอยู่ → ติดตั้งแอปเดิมที่ออกเลขรุ่นใหม่ทับ → ต้องเปิดได้ → ติดตั้ง 2.0 ทับอีกครั้ง ต้องยังใช้ได้
// ใช้: node rollback.mjs <แอป 2.0.apk> <แอปเดิมเลขใหม่.apk> <โฟลเดอร์ผล> · ไม่แตะ production
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { adb, inked, into, launch, login, PKG, see, seen, sh, shot, sleep, states, until, world } from './device.mjs';

const [newApk, oldApk, dir] = process.argv.slice(2), out = into(dir), steps = [], step = (name, detail) => { steps.push({ name, detail }); console.log('✓', name, detail === undefined ? '' : JSON.stringify(detail)); };
await world({ plain: true });
const version = () => +(sh('dumpsys package ' + PKG).match(/versionCode=(\d+)/) || [])[1], crashed = () => adb('logcat', '-d', '-b', 'crash').split('\n').filter(l => l.includes(PKG));
const alive = what => { const c = crashed(); if (c.length || !sh(`pidof ${PKG} || true`).trim()) throw new Error(what + ': แอปล้ม ' + (c[0] || '')); };

adb('install', newApk); sh(`pm set-app-links --package ${PKG} 1 kyber.hypatir.dev`); sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`);
launch(); await login(); shot('1-new'); const from = version(); step('แอป 2.0 ล็อกอินอยู่', { versionCode: from });
sh('input keyevent KEYCODE_HOME'); await sleep(2000);

adb('install', '-r', oldApk); const back = version(); // ไม่ใส่ -d: เครื่องลูกค้าไม่ยอมลงรุ่นที่เลขต่ำกว่า จึงต้องผ่านแบบนี้
if (back <= from) throw new Error('เลขรุ่นไม่สูงกว่า ลูกค้าติดตั้งทับไม่ได้');
step('ติดตั้งแอปเดิมทับได้โดยไม่ต้องถอน', { versionCode: back });
let mark = Date.now(); launch();
const page = await until('แอปเดิมโหลดหน้าเว็บ', () => seen().find(r => r.at >= mark && r.from === 'webview'));
await until('แอปเดิมใช้งานได้', () => seen().some(r => r.at >= mark && r.from === 'webview' && r.path === '/api/me' && r.status === 200)); const loaded = Date.now(); let drawn = 0;
await until('แอปเดิมวาดหน้าแชตขึ้นจอ', () => { alive('แอปเดิม'); drawn = inked(); return drawn > 0.02; }, 60e3); await sleep(1500); shot('2-old');
step('แอปเดิมเปิดและโหลดหน้าแชตได้', { stillLoggedIn: page.cookie, ink: +drawn.toFixed(3), paintedAfterMs: Date.now() - loaded - 1500 }); // false = ลูกค้าต้องล็อกอินใหม่หนึ่งครั้ง
sh('input keyevent KEYCODE_HOME'); await sleep(2000);

adb('install', '-r', '-d', newApk); // -d ได้เฉพาะเครื่องจำลอง · ของจริงใช้เลขรุ่นที่สูงขึ้นอีก
adb('logcat', '-b', 'main', '-c'); mark = Date.now(); launch(); await until('แอป 2.0 เปิดอีกครั้ง', () => states().at(-1)?.state === 'in'); await see('#composer'); alive('แอป 2.0'); shot('3-new-again');
step('กลับไป 2.0 อีกครั้ง: การล็อกอินเดิมยังใช้ได้', { asked: seen().filter(r => r.at >= mark && r.path === '/api/app/session').length });

writeFileSync(join(out, 'rollback.json'), JSON.stringify(steps, null, 1));
const md = ['### ซ้อมถอยกลับไปแอปเดิม', '', ...steps.map((s, i) => `${i + 1}. ${s.name}${s.detail === undefined ? '' : ' · `' + JSON.stringify(s.detail) + '`'}`)].join('\n'); if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n', { flag: 'a' });
process.exit(0);
