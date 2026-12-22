// ติดตั้งแอปเดิมจากเว็บจริง ล็อกอิน แล้วติดตั้งแอปใหม่ทับ: ต้องเข้าใช้ได้เลย · จากนั้นออกจากระบบแล้วล็อกอินใหม่ผ่านเบราว์เซอร์ของเครื่องจนกลับเข้าแอป
// ใช้: node upgrade.mjs <แอปเดิม.apk> <แอปใหม่.apk> <โฟลเดอร์ผล> · ต้องมี emulator ที่ root ได้ (google_apis ไม่เกิน API 33 เพราะรุ่นใหม่กว่าเก็บใบรับรองของระบบไว้ที่อื่น)
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [oldApk, newApk, out] = process.argv.slice(2), PKG = 'dev.hypatir.kyber', HOST = 'kyber.hypatir.dev';
mkdirSync(out, { recursive: true });
const run = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 28, ...o });
const adb = (...a) => run('adb', a), sh = cmd => adb('shell', cmd), sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = name => writeFileSync(join(out, name + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));
const log = join(resolve(out), 'requests.log'), seen = () => readFileSync(log, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const steps = [], step = (name, detail) => { steps.push({ name, detail }); console.log('✓', name, detail === undefined ? '' : JSON.stringify(detail)); };
async function until(what, f, ms = 60e3) { for (const end = Date.now() + ms; Date.now() < end; await sleep(700)) { const v = await f(); if (v) return v; } shot('failed'); writeFileSync(join(out, 'failed.xml'), dump()); writeFileSync(join(out, 'failed-logcat.txt'), adb('logcat', '-d', '-t', '1500')); throw new Error('รอนานเกินไป: ' + what); }
const states = () => adb('logcat', '-d', '-v', 'raw', '-s', 'ReactNativeJS').split('\n').filter(l => l.includes('KYBER_LAB ')).map(l => JSON.parse(l.slice(l.indexOf('{')))).filter(x => x.at === 'session');
const dump = () => { try { return sh('uiautomator dump /data/local/tmp/ui.xml >/dev/null 2>&1; cat /data/local/tmp/ui.xml'); } catch { return ''; } };
const find = (xml, label) => { for (const m of xml.matchAll(/<node [^>]*?>/g)) { const a = k => { const v = m[0].match(new RegExp(` ${k}=(?:"([^"]*)"|'([^']*)')`)); return v?.[1] ?? v?.[2] ?? ''; }; if ((label instanceof RegExp ? label.test(a('text')) || label.test(a('content-desc')) : a('text') === label || a('content-desc') === label)) { const [x1, y1, x2, y2] = a('bounds').match(/\d+/g).map(Number); return { x: (x1 + x2) >> 1, y: (y1 + y2) >> 1, text: a('text') || a('content-desc') }; } } return null; };
const see = (label, ms) => until('ข้อความ ' + label, () => find(dump(), label), ms);
async function tap(label, ms) { const at = await see(label, ms); await sleep(400); sh(`input tap ${at.x} ${at.y}`); return at; }

// ---------- เครื่องเชื่อใบรับรองทดสอบ และชื่อโดเมนชี้มาที่เซิร์ฟเวอร์ทดสอบ ----------
const dir = join(process.env.RUNNER_TEMP || '/tmp', 'kyber-tls'); mkdirSync(dir, { recursive: true }); const at = f => join(dir, f), ssl = (...a) => run('openssl', a, { stdio: ['ignore', 'pipe', 'ignore'] });
ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=Kyber test CA', '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign', '-keyout', at('ca.key'), '-out', at('ca.pem'));
ssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=' + HOST, '-keyout', at('tls.key'), '-out', at('tls.csr'));
writeFileSync(at('ext'), `subjectAltName=DNS:${HOST}\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n`);
ssl('x509', '-req', '-in', at('tls.csr'), '-CA', at('ca.pem'), '-CAkey', at('ca.key'), '-CAcreateserial', '-days', '2', '-extfile', at('ext'), '-out', at('tls.pem'));
const server = spawn(process.execPath, [fileURLToPath(new URL('server.mjs', import.meta.url)), at('tls.pem'), at('tls.key'), log, '8443'], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, no) => { server.stdout.on('data', d => /ready/.test(d) && ok()); server.on('exit', c => no(new Error('เซิร์ฟเวอร์ทดสอบปิดไป ' + c))); }); process.on('exit', () => server.kill());

adb('root'); await sleep(3000); adb('wait-for-device');
const hash = ssl('x509', '-subject_hash_old', '-noout', '-in', at('ca.pem')).trim(); adb('push', at('ca.pem'), `/data/local/tmp/${hash}.0`);
sh(`set -e; C=/system/etc/security/cacerts; T=/data/local/tmp/ca; rm -rf $T; mkdir $T; cp $C/* $T/; cp /data/local/tmp/${hash}.0 $T/; mount -t tmpfs tmpfs $C; cp $T/* $C/; chown root:root $C/*; chmod 644 $C/*; chcon u:object_r:system_file:s0 $C $C/*;
  cp /system/etc/hosts /data/local/tmp/hosts; echo "127.0.0.1 ${HOST}" >> /data/local/tmp/hosts; chmod 644 /data/local/tmp/hosts; chcon u:object_r:system_file:s0 /data/local/tmp/hosts; mount --bind /data/local/tmp/hosts /system/etc/hosts`);
adb('reverse', 'tcp:443', 'tcp:8443');
sh(`echo "chrome --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line; am set-debug-app --persistent com.android.chrome`);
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
adb('logcat', '-c'); let mark = Date.now(); const launch = () => sh(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1`); launch();
await until('แอปใหม่รู้ผลการล็อกอิน', () => states().at(-1)); const moved = states().at(-1).state;
const asked = seen().filter(r => r.at >= mark && r.path === '/api/app/session');
if (moved !== 'in') { shot('2-upgraded'); throw new Error('ย้ายการล็อกอินไม่สำเร็จ ' + JSON.stringify({ moved, asked, cookie: jar() })); }
const who = await see(/^Logged in as /); shot('2-upgraded'); await sleep(1500); step('เปิดแอปใหม่ครั้งแรก: เข้าบัญชีเดิมได้เลย ไม่ต้องล็อกอิน', { asked, screen: who.text });
sh('am force-stop ' + PKG); adb('logcat', '-c'); mark = Date.now(); launch(); await until('เปิดซ้ำ', () => states().at(-1)?.state === 'in'); step('ปิดแล้วเปิดใหม่: ยังล็อกอินอยู่ ไม่ถามเซิร์ฟเวอร์ซ้ำ', { asked: seen().filter(r => r.at >= mark && r.path === '/api/app/session').length });

// ---------- ล็อกอินผ่านเบราว์เซอร์ แล้วกลับเข้าแอปทาง App Links ----------
await tap('Log out'); await see('Log in'); step('ออกจากระบบ');
const links = () => sh('pm get-app-links ' + PKG).split('\n').map(l => l.trim()).filter(l => l.startsWith(HOST)).join(' ');
step('สถานะ App Links ที่ Android ตรวจเอง (ผ่านอินเทอร์เน็ตจริง)', links());
sh(`pm set-app-links --package ${PKG} 1 ${HOST}`); // เซิร์ฟเวอร์ทดสอบอยู่ในเครื่อง บริการตรวจของ Google มองไม่เห็น จึงอนุมัติเอง
const count = () => seen().filter(r => r.path === '/api/app/confirm').length, before = count();
await tap('Log in');
for (let i = 0; i < 40 && !find(dump(), /Use this account|ใช้บัญชีนี้ในแอป/); i++) { const x = dump(), b = find(x, /^(Accept & continue|Use without an account|No thanks|Got it)$/i); if (b) sh(`input tap ${b.x} ${b.y}`); await sleep(1500); }
await see(/Use this account|ใช้บัญชีนี้ในแอป/, 30e3); shot('3-confirm'); if (count() !== before) throw new Error('ได้ตั๋วก่อนกดยืนยัน'); step('หน้ายืนยันเปิดในเบราว์เซอร์ของเครื่อง ยังไม่มีตั๋วจนกว่าจะกด', { url: (sh('dumpsys activity activities').match(/mResumedActivity.*|topResumedActivity.*/) || [''])[0].replace(/.*u0 (\S+).*/, '$1') });
adb('logcat', '-c'); await tap(/Use this account|ใช้บัญชีนี้ในแอป/);
await until('กลับเข้าแอปพร้อมล็อกอิน', () => states().some(x => x.state === 'in'), 40e3); const back = await see(/^Logged in as /); shot('4-logged-in'); step('กดยืนยันแล้ว Chrome ส่งกลับเข้าแอป และแอปแลกตั๋วเป็นโทเคนสำเร็จ', { screen: back.text });
// ---------- Android ตรวจ App Links กับเว็บจริงเอง (ไม่มีเซิร์ฟเวอร์ทดสอบ ไม่มีการอนุมัติแทน) ----------
sh('umount /system/etc/hosts; umount /system/etc/security/cacerts'); adb('reverse', '--remove-all'); sh(`pm set-app-links --package ${PKG} 0 ${HOST}`);
const opens = path => sh(`cmd package resolve-activity --brief --query-flags 65536 -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "https://${HOST}${path}"`).trim().split('\n').at(-1); // 65536 = MATCH_DEFAULT_ONLY ที่ startActivity ใช้เสมอ ไม่ใส่แล้วระบบข้ามการดู App Links
const early = { state: links(), return: opens('/app/return') };
await until('Android ยืนยันลิงก์กับเว็บจริง', async () => { sh('pm verify-app-links --re-verify ' + PKG); await sleep(8000); return /: verified$/.test(links()); }, 120e3);
const live = { state: links(), return: opens('/app/return?t=x&s=y'), chat: opens('/chat') };
if (early.return.startsWith(PKG + '/') || !live.return.startsWith(PKG + '/') || live.chat.startsWith(PKG + '/')) throw new Error('ลิงก์เปิดผิดแอป ' + JSON.stringify({ early, live }));
step('Android ตรวจ App Links กับเว็บจริงผ่านเอง: ลิงก์กลับเข้าแอปเปิดแอปเรา หน้าอื่นไม่เปิด', { before: early, after: live });
writeFileSync(join(out, 'upgrade.json'), JSON.stringify({ device: sh('getprop ro.build.fingerprint').trim(), webview: (sh('dumpsys webviewupdate').match(/Current WebView package.*/) || [''])[0], steps }, null, 1));
const md = ['### ติดตั้งทับแอปเดิม และล็อกอินผ่านเบราว์เซอร์', '', ...steps.map((s, i) => `${i + 1}. ${s.name}${s.detail === undefined ? '' : ' · `' + JSON.stringify(s.detail) + '`'}`)].join('\n'); if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n', { flag: 'a' });
process.exit(0);
