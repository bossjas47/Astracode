// เครื่องมือคุยกับ emulator ที่ upgrade.mjs และ gate.mjs ใช้ร่วมกัน: หน้าจอ log ใบรับรองทดสอบ และทางไปเซิร์ฟเวอร์ทดสอบ
// emulator ต้อง root ได้ (google_apis ไม่เกิน API 33 เพราะรุ่นใหม่กว่าเก็บใบรับรองของระบบไว้ที่อื่น)
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PKG = 'dev.hypatir.kyber', HOST = 'kyber.hypatir.dev';
export const run = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 180e3, ...o });
export const adb = (...a) => run('adb', a), sh = cmd => adb('shell', cmd), sleep = ms => new Promise(r => setTimeout(r, ms));
let out = '.';
export const into = dir => { out = resolve(dir); mkdirSync(out, { recursive: true }); return out; };
export const shot = name => writeFileSync(join(out, name + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28, timeout: 60e3 }));
/** ส่วนของเนื้อหาที่ต่างจากสีพื้น (0–1) อ่านจากพิกเซลจริงบนจอ · หน้าที่โหลดแล้วแต่ไม่ได้วาดได้ 0 */
export function inked(top = 0.13) {
  const b = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 1 << 28, timeout: 60e3 }), w = b.readUInt32LE(0), h = b.readUInt32LE(4), at = b.length - w * h * 4, count = new Map(); let n = 0;
  for (let y = Math.round(h * top); y < h * 0.96; y += 3) for (let x = 4; x < w - 4; x += 3) { const c = b.readUInt32LE(at + (y * w + x) * 4) & 0xf8f8f8; count.set(c, (count.get(c) || 0) + 1); n++; }
  return 1 - Math.max(...count.values()) / n;
}
/** ส่วนของจอที่เปลี่ยนไปใน ms มิลลิวินาที (0–1) ไม่นับแถบสถานะ · ใช้ดูว่าภาพขยับจริงบนจอ */
export async function moved(ms = 900) {
  const grab = () => execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 1 << 28, timeout: 60e3 }), a = grab(); await sleep(ms); const b = grab(), w = a.readUInt32LE(0), h = a.readUInt32LE(4), at = a.length - w * h * 4; let n = 0, d = 0;
  for (let y = Math.round(h * 0.06); y < h; y += 3) for (let x = 0; x < w; x += 3) { const i = at + (y * w + x) * 4; n++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) d++; }
  return d / n;
}
export const seen = () => readFileSync(join(out, 'requests.log'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
/** เส้นทางที่แอปเรียกถี่ที่สุดในช่วง 10 วินาทีใด ๆ · บั๊กที่วนยิงเซิร์ฟเวอร์ไม่ทำให้หน้าจอผิด ต้องนับเอง */
export function busiest(rows, span = 10e3) {
  const by = new Map(); for (const r of rows) if (r.from === 'app') { const k = r.method + ' ' + r.path.replace(/\d+/g, '#'); if (!by.has(k)) by.set(k, []); by.get(k).push(r.at); }
  let best = { n: 0, path: '' }; for (const [path, t] of by) for (let i = 0, j = 0; i < t.length; i++) { while (t[i] - t[j] > span) j++; if (i - j + 1 > best.n) best = { n: i - j + 1, path }; }
  return best;
}
export async function until(what, f, ms = 60e3) { for (const end = Date.now() + ms; Date.now() < end; await sleep(700)) { const v = await f(); if (v) return v; } try { shot('failed'); writeFileSync(join(out, 'failed.xml'), dump()); writeFileSync(join(out, 'failed-logcat.txt'), adb('logcat', '-d', '-t', '1500')); } catch (e) { console.log('เก็บหลักฐานไม่ได้ (emulator อาจปิดไปแล้ว)', String(e.message).split('\n')[0]); } throw new Error('รอนานเกินไป: ' + what); }
/** บรรทัดที่ build ทดสอบพิมพ์ไว้ · ไม่มีโทเคน อีเมล หรือข้อความของใคร */
export const lab = at => adb('logcat', '-d', '-v', 'epoch', '-s', 'ReactNativeJS').split('\n').filter(l => l.includes('KYBER_LAB ')).map(l => ({ time: +l.trim().split(/\s+/)[0] * 1000, ...JSON.parse(l.slice(l.indexOf('KYBER_LAB ') + 10).replace(/^[^{]*/, '').replace(/'\s*$/, '')) })).filter(x => x.at === at);
export const states = () => lab('session');
export const dump = () => { try { return sh('rm -f /data/local/tmp/ui.xml; uiautomator dump /data/local/tmp/ui.xml >/dev/null 2>&1; cat /data/local/tmp/ui.xml 2>/dev/null'); } catch { return ''; } };
/** แผนผังที่โปรแกรมอ่านจอใช้จริง: ไม่มีของที่ถูกแผ่นหรือหน้าล็อกปิดทับ */
export const heard = () => { try { return sh('rm -f /data/local/tmp/ui2.xml; uiautomator dump --compressed /data/local/tmp/ui2.xml >/dev/null 2>&1; cat /data/local/tmp/ui2.xml'); } catch { return ''; } };
/** label: ข้อความตรงตัว, regex หรือ #testID */
export const find = (xml, label) => { for (const m of xml.matchAll(/<node [^>]*?>/g)) { const a = k => { const v = m[0].match(new RegExp(` ${k}=(?:"([^"]*)"|'([^']*)')`)); return v?.[1] ?? v?.[2] ?? ''; }; if (label instanceof RegExp ? label.test(a('text')) || label.test(a('content-desc')) : label.startsWith('#') ? a('resource-id') === label.slice(1) : a('text') === label || a('content-desc') === label) { const [x1, y1, x2, y2] = a('bounds').match(/\d+/g).map(Number); return { x: (x1 + x2) >> 1, y: (y1 + y2) >> 1, text: a('text') || a('content-desc') }; } } return null; };
export const see = (label, ms) => until('บนจอมี ' + label, () => find(dump(), label), ms);
export async function tap(label, ms) { const at = await see(label, ms); await sleep(400); sh(`input tap ${at.x} ${at.y}`); return at; }
export async function scrollTo(label, times = 8) { for (let i = 0; i < times && !find(dump(), label); i++) { sh('input swipe 360 1200 360 500 250'); await sleep(500); } return see(label, 5000); }
export const launch = () => sh(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1`);

/** เซิร์ฟเวอร์ทดสอบ + เครื่องเชื่อใบรับรองทดสอบ + ชื่อโดเมนชี้มาที่นี่
 *  via 'reverse' = ผ่านสาย adb (127.0.0.1) · 'host' = ผ่านเน็ตเวิร์กของเครื่อง (10.0.2.2) โหมดเครื่องบินจึงตัดได้จริง ต้องให้พอร์ต 443 ของเครื่องที่รันเปิดได้ */
export async function world({ via = 'reverse', control = '', plain = false } = {}) {
  const dir = join(process.env.RUNNER_TEMP || '/tmp', 'kyber-tls'); mkdirSync(dir, { recursive: true }); const at = f => join(dir, f), ssl = (...a) => run('openssl', a, { stdio: ['ignore', 'pipe', 'ignore'] });
  ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=Kyber test CA', '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign', '-keyout', at('ca.key'), '-out', at('ca.pem'));
  ssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=' + HOST, '-keyout', at('tls.key'), '-out', at('tls.csr'));
  writeFileSync(at('ext'), `subjectAltName=DNS:${HOST}\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n`);
  ssl('x509', '-req', '-in', at('tls.csr'), '-CA', at('ca.pem'), '-CAkey', at('ca.key'), '-CAcreateserial', '-days', '2', '-extfile', at('ext'), '-out', at('tls.pem'));
  const port = via === 'host' ? '443' : '8443', ip = via === 'host' ? '10.0.2.2' : '127.0.0.1';
  const server = spawn(process.execPath, [fileURLToPath(new URL('server.mjs', import.meta.url)), at('tls.pem'), at('tls.key'), join(out, 'requests.log'), port, control], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, MAKERS: '1', ...(plain ? { PLAIN: '1' } : {}) } });
  const real = await new Promise((ok, no) => { server.stdout.on('data', d => { const m = /ready (\d+)/.exec(d); if (m) ok(m[1]); }); server.on('exit', c => no(new Error('เซิร์ฟเวอร์ทดสอบปิดไป ' + c))); }); process.on('exit', () => server.kill());

  for (let i = 0; ; i++) { try { adb('root'); await sleep(3000); adb('wait-for-device'); if (sh('id -u').trim() === '0') break; } catch (e) { if (i > 5) throw e; } await sleep(4000); } // เครื่องที่เพิ่งเปิดเสร็จตัดสายได้ช่วงแรก
  const hash = ssl('x509', '-subject_hash_old', '-noout', '-in', at('ca.pem')).trim(); adb('push', at('ca.pem'), `/data/local/tmp/${hash}.0`);
  sh(`set -e; C=/system/etc/security/cacerts; T=/data/local/tmp/ca; rm -rf $T; mkdir $T; cp $C/* $T/; cp /data/local/tmp/${hash}.0 $T/; mount -t tmpfs tmpfs $C; cp $T/* $C/; chown root:root $C/*; chmod 644 $C/*; chcon u:object_r:system_file:s0 $C $C/*;
  cp /system/etc/hosts /data/local/tmp/hosts; echo "${ip} ${HOST}" >> /data/local/tmp/hosts; chmod 644 /data/local/tmp/hosts; chcon u:object_r:system_file:s0 /data/local/tmp/hosts; mount --bind /data/local/tmp/hosts /system/etc/hosts`);
  if (via !== 'host') adb('reverse', 'tcp:443', 'tcp:' + real); else if (real !== port) sh(`iptables -t nat -I OUTPUT -p tcp -d ${ip} --dport 443 -j DNAT --to-destination ${ip}:${real}`);
  sh(`echo "chrome --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line; am set-debug-app --persistent com.android.chrome`);
}

/** จากหน้าล็อกอินของแอป: Chrome เปิดหน้ายืนยัน กดแล้วกลับเข้าแอป · onConfirm = ก่อนกดยืนยัน */
export async function login(onConfirm = () => {}) {
  const OK = /Use this account|ใช้บัญชีนี้ในแอป/;
  await tap('#login');
  await sleep(8000); if (find(dump(), '#login')) { console.log('แตะล็อกอินครั้งแรกแล้วเบราว์เซอร์ไม่เปิด แตะอีกครั้ง', JSON.stringify(lab('login-failed'))); shot('login-again'); if (find(dump(), '#login')) await tap('#login'); }
  let back = 0; // หน้ายืนยันหายไปเองก่อนกด (เจอหนึ่งครั้งใน 25 ธ.ค. ยังไม่รู้สาเหตุ): เก็บ log ทั้งเครื่องไว้ แล้วแตะอีกครั้งเหมือนที่ผู้ใช้จะทำ · ผู้เรียกต้องรายงานจำนวนครั้ง
  for (let i = 0; i < 40; i++) {
    const x = dump(); if (find(x, OK)) break;
    if (find(x, '#login') && back < 3) { back++; console.log('หน้ายืนยันหายไปก่อนกด กลับมาที่หน้าล็อกอินของแอป ครั้งที่', back); shot('login-back-' + back); try { writeFileSync(join(out, `login-back-${back}.txt`), adb('logcat', '-d', '-b', 'main,system,crash,events')); } catch { /* log ไม่ใช่สิ่งที่ตรวจ */ } await tap('#login'); await sleep(8000); continue; }
    const b = find(x, /^(Accept & continue|Use without an account|No thanks|Got it)$/i); if (b) sh(`input tap ${b.x} ${b.y}`); await sleep(1500);
  }
  await see(OK, 30e3); await onConfirm();
  adb('logcat', '-b', 'main', '-c'); await tap(OK);
  await until('กลับเข้าแอปพร้อมล็อกอิน', () => states().some(x => x.state === 'in'), 40e3); await see('#composer'); return back;
}
