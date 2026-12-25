// ติดตั้งแอปเดิมจากเว็บจริง ล็อกอิน แล้วติดตั้งแอปใหม่ทับ: ต้องเข้าใช้ได้เลย · จากนั้นออกจากระบบแล้วล็อกอินใหม่ผ่านเบราว์เซอร์ของเครื่องจนกลับเข้าแอป
// ใช้: node upgrade.mjs <แอปเดิม.apk> <แอปใหม่.apk> <โฟลเดอร์ผล>
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { adb, busiest, HOST, into, launch, login, PKG, scrollTo, see, seen, sh, shot, sleep, states, tap, until, world } from './device.mjs';

const [oldApk, newApk, dir] = process.argv.slice(2), out = into(dir);
const steps = [], step = (name, detail) => { steps.push({ name, detail }); console.log('✓', name, detail === undefined ? '' : JSON.stringify(detail)); };
await world({ plain: true }); // เว็บในแอปเดิมใช้หน้าตาชุดก่อน: แสงและแก้วของ V1 ทำให้ emulator (ไม่มีการ์ดจอ) ปิดตัวเอง และไม่เกี่ยวกับสิ่งที่ตรวจที่นี่ คือการย้ายล็อกอิน
const version = () => (sh('dumpsys package ' + PKG).match(/versionCode=(\d+)/) || [])[1];

// ---------- แอปเดิม ----------
adb('install', oldApk); step('ติดตั้งแอปเดิมจากหน้าดาวน์โหลดจริง', { versionCode: version() });
sh(`am start -W -n ${PKG}/.MainActivity`);
await until('แอปเดิมล็อกอิน', () => seen().some(r => r.from === 'webview' && r.path === '/api/me' && r.status === 200 && r.cookie));
// WebView เขียนคุกกี้ลงเครื่องราว 30 วินาทีหลังได้มา และ Android หยุดแอปที่พับไว้: ต้องเปิดค้างไว้จนเห็นคุกกี้ในไฟล์ (ผู้ใช้จริงล็อกอินมานานแล้ว ผ่านจุดนี้ไปแล้ว)
const jar = () => { try { return sh(`sqlite3 $(ls -d /data/data/${PKG}/app_webview/Default/Cookies /data/data/${PKG}/app_webview/Cookies 2>/dev/null | head -1) "SELECT name || ' httponly=' || is_httponly || ' secure=' || is_secure FROM cookies WHERE host_key LIKE '%${HOST}%'"`).trim(); } catch (e) { return ''; } }; // ชื่อกับชนิดเท่านั้น ไม่อ่านค่า
await until('คุกกี้ของแอปเดิมลงเครื่อง', () => /^sid /m.test(jar()), 90e3); shot('1-old-app');
step('แอปเดิมล็อกอินอยู่ คุกกี้อยู่ในที่เก็บของ WebView', { cookie: jar() });
sh('input keyevent KEYCODE_HOME'); await sleep(3000);

// ---------- ติดตั้งทับ ----------
adb('install', '-r', newApk); step('ติดตั้งแอปใหม่ทับได้ (กุญแจเซ็นเดียวกัน เลขรุ่นสูงกว่า)', { versionCode: version(), cookie: jar() });
adb('logcat', '-b', 'main', '-c'); let mark = Date.now(); launch();
await until('แอปใหม่รู้ผลการล็อกอิน', () => states().at(-1)); const moved = states().at(-1).state;
const asked = seen().filter(r => r.at >= mark && r.path === '/api/app/session');
if (moved !== 'in') { shot('2-upgraded'); throw new Error('ย้ายการล็อกอินไม่สำเร็จ ' + JSON.stringify({ moved, asked, cookie: jar() })); }
/** บัญชีที่แอปใหม่แสดงในหน้า "ฉัน" */
const account = async () => { await tap('#menu'); await tap('#nav-me'); return (await see(/^[^\s@]+@kyber\.test$/)).text; };
await see('#composer'); shot('2-upgraded'); const who = await account(); shot('2-account'); step('เปิดแอปใหม่ครั้งแรก: เข้าบัญชีเดิมได้เลย ไม่ต้องล็อกอิน', { asked, account: who });
sh('am force-stop ' + PKG); adb('logcat', '-b', 'main', '-c'); mark = Date.now(); launch(); await until('เปิดซ้ำ', () => states().at(-1)?.state === 'in'); step('ปิดแล้วเปิดใหม่: ยังล็อกอินอยู่ ไม่ถามเซิร์ฟเวอร์ซ้ำ', { asked: seen().filter(r => r.at >= mark && r.path === '/api/app/session').length });

// ---------- ล็อกอินผ่านเบราว์เซอร์ แล้วกลับเข้าแอปทาง App Links ----------
await see('#composer'); await account(); await scrollTo('#logout'); await tap('#logout'); await tap('#confirm-ok'); await see('#login'); shot('2-logged-out'); step('ออกจากระบบ');
const links = () => sh('pm get-app-links ' + PKG).split('\n').map(l => l.trim()).filter(l => l.startsWith(HOST)).join(' ');
step('สถานะ App Links ที่ Android ตรวจเอง (ผ่านอินเทอร์เน็ตจริง)', links());
sh(`pm set-app-links --package ${PKG} 1 ${HOST}`); // เซิร์ฟเวอร์ทดสอบอยู่ในเครื่อง บริการตรวจของ Google มองไม่เห็น จึงอนุมัติเอง
const count = () => seen().filter(r => r.path === '/api/app/confirm').length, before = count();
await login(() => { shot('3-confirm'); if (count() !== before) throw new Error('ได้ตั๋วก่อนกดยืนยัน'); step('หน้ายืนยันเปิดในเบราว์เซอร์ของเครื่อง ยังไม่มีตั๋วจนกว่าจะกด', { url: (sh('dumpsys activity activities').match(/mResumedActivity.*|topResumedActivity.*/) || [''])[0].replace(/.*u0 (\S+).*/, '$1') }); });
shot('4-logged-in'); step('กดยืนยันแล้ว Chrome ส่งกลับเข้าแอป และแอปแลกตั๋วเป็นโทเคนสำเร็จ', { account: await account() });
// ---------- Android ตรวจ App Links กับเว็บจริงเอง (ไม่มีเซิร์ฟเวอร์ทดสอบ ไม่มีการอนุมัติแทน) ----------
sh('umount /system/etc/hosts; umount /system/etc/security/cacerts'); adb('reverse', '--remove-all'); sh(`pm set-app-links --package ${PKG} 0 ${HOST}`);
const opens = path => sh(`cmd package resolve-activity --brief --query-flags 65536 -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "https://${HOST}${path}"`).trim().split('\n').at(-1); // 65536 = MATCH_DEFAULT_ONLY ที่ startActivity ใช้เสมอ ไม่ใส่แล้วระบบข้ามการดู App Links
const early = { state: links(), return: opens('/app/return') };
await until('Android ยืนยันลิงก์กับเว็บจริง', async () => { sh('pm verify-app-links --re-verify ' + PKG); await sleep(8000); return /: verified$/.test(links()); }, 120e3);
const live = { state: links(), return: opens('/app/return?t=x&s=y'), chat: opens('/chat') };
if (early.return.startsWith(PKG + '/') || !live.return.startsWith(PKG + '/') || live.chat.startsWith(PKG + '/')) throw new Error('ลิงก์เปิดผิดแอป ' + JSON.stringify({ early, live }));
step('Android ตรวจ App Links กับเว็บจริงผ่านเอง: ลิงก์กลับเข้าแอปเปิดแอปเรา หน้าอื่นไม่เปิด', { before: early, after: live });
{ const storm = busiest(seen()); if (storm.n > 10) throw new Error(`แอปยิงคำขอรัว ${storm.n} ครั้งใน 10 วินาที: ${storm.path}`); }
writeFileSync(join(out, 'upgrade.json'), JSON.stringify({ device: sh('getprop ro.build.fingerprint').trim(), webview: (sh('dumpsys webviewupdate').match(/Current WebView package.*/) || [''])[0], steps }, null, 1));
const md = ['### ติดตั้งทับแอปเดิม และล็อกอินผ่านเบราว์เซอร์', '', ...steps.map((s, i) => `${i + 1}. ${s.name}${s.detail === undefined ? '' : ' · `' + JSON.stringify(s.detail) + '`'}`)].join('\n'); if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n', { flag: 'a' });
process.exit(0);
