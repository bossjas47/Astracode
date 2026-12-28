// ประตูเฟส 2 และ 3 บน emulator: ล็อกอินจริงผ่าน Chrome แล้วรัน Maestro (app/maestro) กับเซิร์ฟเวอร์ทดสอบ · ไม่แตะ production ไม่เรียกโมเดลจริง
// ใช้: node gate.mjs <แอป.apk> <โฟลเดอร์ผล> · ONLY=<regex ของชื่อไฟล์> รันเฉพาะบางข้อ
import { execFileSync, spawn } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { firsts, keys, pastes } from './keys.mjs';
import { ended, forms, office, twenty, updates } from './office.mjs';
import { notices } from './notices.mjs';
import { pages } from './pages.mjs';
import { readable } from './readable.mjs';
import { adb, busiest, dump, find, HOST, into, lab, launch, login, moved, PKG, see, seen, sh, shot, sleep, tap, until, world } from './device.mjs';

const [apk, dir] = process.argv.slice(2), out = into(dir), FLOWS = fileURLToPath(new URL('../maestro/', import.meta.url)), CONTROL = 'http://127.0.0.1:8444', only = new RegExp(process.env.ONLY || '.');
const rows = [], note = (name, ok, detail = '') => { rows.push({ name, ok, detail }); console.log(ok ? '✓' : '✗', name, detail); };
const call = async path => (await fetch(CONTROL + path)).json(), state = () => call('/state');
await world({ via: 'host', control: '8444' });
adb('install', apk); sh(`pm set-app-links --package ${PKG} 1 ${HOST}`); // บริการตรวจของ Google มองไม่เห็นเซิร์ฟเวอร์ทดสอบ · ตัวจริงตรวจใน upgrade.mjs
sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`);
launch(); const lost = await login(() => shot('00-confirm')); shot('00-logged-in'); note('ล็อกอินผ่าน Chrome', true, lost ? `หน้ายืนยันหายไปเอง ${lost} ครั้งก่อนกด ดู login-back-*.txt` : '');

// ---------- เปิดแอปซ้ำจนพิมพ์ได้ ----------
// จบเมื่อระบบแจ้งว่าภาพแรกขึ้นจอแล้ว (Displayed) และช่องพิมพ์พร้อม แล้วแต่อย่างไหนมาทีหลัง · โค้ดของเราพร้อมก่อนภาพขึ้นจริงได้เป็นวินาที จับแค่ช่องพิมพ์พร้อมจึงได้ตัวเลขดีเกินจริง
// เทียบกับแอปตั้งค่าของเครื่องในเวลาเดียวกันทุกครั้ง: เครื่องของ GitHub ช้าเร็วไม่เท่ากัน ตัวเลขนี้บอกว่าช้าเพราะแอปหรือเพราะเครื่อง
const drawn = at => adb('logcat', '-d', '-b', 'main,system', '-v', 'epoch').split('\n').filter(l => l.includes('Displayed ' + PKG + '/')).map(l => +l.trim().split(/\s+/)[0] * 1000).find(t => t >= at);
async function open() {
  sh('input keyevent KEYCODE_HOME; am force-stop ' + PKG); await sleep(2500); adb('logcat', '-b', 'main', '-c');
  const at = +sh(`date +%s%3N; am start -n ${PKG}/.MainActivity >/dev/null`).trim().split('\n')[0];
  const ready = (await until('ช่องพิมพ์พร้อม', () => lab('ready')[0], 30e3)).time, shown = await until('ภาพแรกขึ้นจอ', () => drawn(at), 30e3), ms = t => Math.round((t ?? at) - at);
  return { at, code: ms(lab('session')[0]?.time), ready: ms(ready), shown: ms(shown), typing: ms(Math.max(ready, shown)) };
}
const middle = a => [...a].sort((x, y) => x - y)[a.length >> 1], opens = [], parts = [];
if (only.test('opens')) {
  sh('am force-stop com.android.chrome'); await sleep(8000);
  for (let i = 0; i < 9; i++) {
    sh('am force-stop com.android.settings'); await sleep(1000); const settings = +(sh('am start -W -n com.android.settings/.Settings').match(/TotalTime: (\d+)/) || [])[1] || 0, { at, ...o } = await open();
    opens.push(o.typing); parts.push({ settings, ...o });
    if (o.typing > 2000) writeFileSync(join(out, `open-slow-${i}.txt`), adb('logcat', '-d', '-b', 'main,system,events', '-v', 'epoch', '-t', '4000').split('\n').filter(l => +l.trim().split(/\s+/)[0] * 1000 >= at - 200).slice(0, 2500).join('\n')); // เปิดช้าผิดปกติ: เก็บ log ไว้ดูว่ารออะไร
  }
  const mid = middle(opens), of = k => middle(parts.map(p => p[k]));
  note('เปิดซ้ำจนเห็นจอและพิมพ์ได้ไม่เกิน 2 วินาที (ค่ากลาง 9 ครั้ง)', mid <= 2000, `${mid} ms · ${opens.join(', ')} · แอปตั้งค่าของเครื่อง ${of('settings')} ms · โค้ดของเราเริ่ม ${of('code')} ms · ช่องพิมพ์พร้อม ${of('ready')} ms`);
}
// ---------- เทียบเวลาเปิดของสองรุ่นบนเครื่องเดียวกัน (only=versus กับเลข run ของรุ่นที่เทียบ) ----------
// เครื่องของ GitHub ช้าเร็วต่างกันได้ 40% ข้ามรอบจึงเทียบตัวเลขตรง ๆ ไม่ได้: สลับติดตั้งทีละรุ่นหลายรอบ ทิ้งครั้งแรกหลังติดตั้ง
if (process.env.VERSUS) {
  const apps = [['รุ่นก่อน', process.env.VERSUS], ['รุ่นนี้', apk]], got = { 'รุ่นก่อน': [], 'รุ่นนี้': [] };
  sh('am force-stop com.android.chrome');
  for (let i = 0; i < 6; i++) for (const [name, file] of i % 2 ? [...apps].reverse() : apps) {
    adb('install', '-r', '-d', file); await sleep(4000); await open(); await sleep(3000); // ครั้งแรกหลังติดตั้งระบบยังเตรียมโค้ดอยู่ ไม่นับ
    for (let k = 0; k < 5; k++) { const { at, ...o } = await open(); got[name].push(o); }
  }
  const mid = (name, k) => middle(got[name].map(o => o[k])), say = name => `${name} ${mid(name, 'typing')} ms (โค้ดเริ่ม ${mid(name, 'code')} · พร้อม ${mid(name, 'ready')} · ภาพขึ้น ${mid(name, 'shown')})`, more = mid('รุ่นนี้', 'typing') / mid('รุ่นก่อน', 'typing') - 1;
  writeFileSync(join(out, 'versus.json'), JSON.stringify(got)); note('เปิดแอปไม่ช้ากว่ารุ่นก่อนเกิน 5% (เครื่องเดียวกัน รุ่นละ 30 ครั้ง)', more <= 0.05, `${(more * 100).toFixed(1)}% · ${say('รุ่นก่อน')} · ${say('รุ่นนี้')}`);
}
// ---------- สืบปัญหาตอนเปิดแอป (รันเมื่อขอเท่านั้น: only=stress เปิดซ้ำ 80 ครั้งหาแอปปิดตัวเอง · only=trace ดูว่า GPU ใช้เวลากับอะไรในภาพแรก) ----------
if (process.env.ONLY === 'stress') {
  const died = [], times = [];
  for (let i = 0; i < 80; i++) {
    const link = i % 2; adb('logcat', '-b', 'all', '-c'); sh('am force-stop ' + PKG); await sleep(700);
    const t = sh(link ? `am start -W -a android.intent.action.VIEW -d "dev.hypatir.kyber://lab?mode=split&calm=1&cps=400&auto=0" ${PKG}` : `am start -W -n ${PKG}/.MainActivity`); times.push(+(t.match(/TotalTime: (\d+)/) || [])[1] || 0);
    let ok = false; for (let k = 0; k < 30 && !ok; k++) { ok = lab('ready').length > 0; if (!ok) await sleep(500); } await sleep(600);
    const all = adb('logcat', '-d', '-b', 'events,crash').split('\n'), from = all.findLastIndex(l => /am_proc_start/.test(l) && l.includes(PKG)), ev = all.slice(from + 1).filter(l => l.includes(PKG) && /am_(crash|proc_died|kill|anr)|FATAL|signal/.test(l)); // นับเฉพาะหลังเปิดรอบนี้ การปิดก่อนหน้าเป็นคำสั่งของสคริปต์เอง
    if (!ok || ev.length) { died.push(i); writeFileSync(join(out, `died-${i}.txt`), adb('logcat', '-d', '-b', 'main,system,crash,events')); shot('died-' + i); console.log('ครั้งที่', i, link ? 'ลิงก์' : 'หน้าแรก', ok, ev.slice(0, 4).join('\n')); }
  }
  note('เปิดแอปใหม่ 80 ครั้ง ไม่มีครั้งไหนปิดตัวเองหรือไม่ขึ้น', !died.length, `ครั้งที่มีปัญหา: ${died.join(', ') || 'ไม่มี'} · ค่ากลาง ${middle(times)} ms`);
}
if (process.env.ONLY === 'trace') {
  sh('setprop debug.hwui.skia_tracing_enabled true; setprop debug.hwui.skia_atrace_enabled true');
  for (let i = 0; i < 3; i++) { sh('am force-stop ' + PKG); await sleep(1500); sh('atrace --async_start -c -b 65536 -a ' + PKG + ' gfx view'); try { const o = await open(); console.log(JSON.stringify(o)); await sleep(1200); } finally { sh('atrace --async_stop > /data/local/tmp/trace.txt; gzip -f /data/local/tmp/trace.txt'); adb('pull', '/data/local/tmp/trace.txt.gz', join(out, `trace-${i}.txt.gz`)); } }
}
/** ปิดภาพเคลื่อนไหวแบบเดียวกับที่ผู้ใช้ปิดในการตั้งค่าเครื่อง (Remove animations): Maestro รอจอนิ่งก่อนอ่านทุกครั้ง จุดไฟที่ขยับตลอดทำให้อ่านไม่ได้จนคำตอบจบ */
const still = on => { for (const k of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) sh(`settings put global ${k} ${on ? 0 : 1}`); };
// ---------- จอขยับจริงไหม ----------
if (only.test('motion')) {
  const look = async (name, before) => { sh('am force-stop ' + PKG); before(); launch(); await see('#composer'); await sleep(3500); const home = await moved(); await tap('#model'); await see('#dial'); await sleep(1500); const panel = await moved(); shot('motion-' + name); return [home, panel]; }, pc = v => (v * 100).toFixed(2) + '%';
  /** คลิปของแผงโมเดลที่ขยับจริง: ไล่ระดับการคิด เปลี่ยนค่าย ปัดรุ่น */
  const clip = async name => {
    const xml = dump(), at = id => { const p = find(xml, '#' + id); return p ? `input tap ${p.x} ${p.y}` : 'true'; }, film = spawn('adb', ['shell', `screenrecord --bit-rate 8000000 --time-limit 30 /sdcard/${name}.mp4`], { stdio: 'ignore' }); await sleep(1500);
    for (const c of ['low', 'high', 'max', 'medium'].map(e => at('effort-' + e))) { sh(c); await sleep(1500); }
    for (const c of ['openai', 'claude', 'gemini', 'openai'].map(k => at('maker-' + k))) { sh(c); await sleep(1700); }
    sh('input swipe 510 530 300 530 260'); await sleep(2500);
    sh('pkill -INT screenrecord || true'); await sleep(1500); film.kill(); try { adb('pull', `/sdcard/${name}.mp4`, join(out, name + '.mp4')); } catch { /* บางเครื่องอัดจอไม่ได้ */ }
    sh('input keyevent KEYCODE_BACK'); await sleep(500);
  };
  const plain = await look('normal', () => still(false)); await clip('motion-light');
  { // เปลี่ยนระดับการคิดแล้วแถบต้องไม่ขยับหนีนิ้ว (คำอธิบายยาวสั้นไม่เท่ากัน)
    await tap('#model'); await tap('#maker-openai'); await sleep(1800); const y = async () => (await see('#dial')).y, a = await y(); await tap('#effort-low'); await sleep(900); const b = await y(); await tap('#effort-high'); await sleep(900); const c = await y();
    note('เปลี่ยนระดับการคิดแล้วแถบอยู่ที่เดิม', a === b && b === c, `${a} → ${b} → ${c}`); await tap('#maker-auto'); await sleep(1200); sh('input keyevent KEYCODE_BACK'); await sleep(500);
  }
  const saver = await look('saver', () => sh('cmd uimode night yes; cmd battery unplug; settings put global low_power 1')), saving = sh('settings get global low_power').trim(); await clip('motion-dark-saver'); sh('settings put global low_power 0; cmd battery reset; cmd uimode night no');
  const off = await look('still', () => still(true)); still(false); sh('am force-stop ' + PKG);
  note('หน้าแรกและแผงโมเดลขยับ ทั้งปกติและโหมดประหยัดแบต และนิ่งสนิทเมื่อผู้ใช้ลดการเคลื่อนไหว', saving === '1' && [...plain, ...saver].every(v => v > 0.002) && off.every(v => v < 0.0005), `หน้าแรก/แผง: ปกติ ${plain.map(pc).join(' ')} · ประหยัดแบต ${saver.map(pc).join(' ')} · ลดการเคลื่อนไหว ${off.map(pc).join(' ')}`);
}
// ---------- ของที่แชร์มาจากแอปอื่น ----------
const picture = async name => { // รูปต้องอยู่ในคลังของเครื่องก่อน ไม่งั้นตัวเลือกรูปว่าง
  adb('push', join(FLOWS, 'media/shirt.jpg'), '/sdcard/Pictures/' + name); sh('content call --uri content://media --method scan_volume --arg external_primary >/dev/null 2>&1 || true');
  await until('รูปขึ้นในคลังของเครื่อง', () => sh('content query --uri content://media/external/images/media --projection _display_name').includes(name), 40e3);
};
const share = {
  '03-picture': () => picture('gallery.jpg'),
  '04-share-text': () => sh(`am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Shared from another app https://loom-house.example/price' -n ${PKG}/.MainActivity`),
  // แชร์จริงจากแอปไฟล์ของเครื่อง: สิทธิ์อ่านรูปมากับแผ่นแชร์ของระบบ (คำสั่ง am ยกสิทธิ์ให้ของใน EXTRA_STREAM ไม่ได้)
  '05-share-picture': async () => {
    await picture('share.jpg');
    sh('am start -a android.intent.action.VIEW -t vnd.android.document/directory -d content://com.android.externalstorage.documents/document/primary%3APictures');
    const at = await see(/^share\.jpg$/, 30e3); await sleep(800); sh(`input swipe ${at.x} ${at.y} ${at.x} ${at.y} 1300`); await tap(/^(Share|แชร์)$/, 15e3); await sleep(2500);
    for (let i = 0; i < 5 && !find(dump(), 'Kyber'); i++) { sh('input swipe 360 1250 360 500 300'); await sleep(1200); }
    shot('05-share-sheet'); await tap('Kyber', 8000);
  },
};
/** ข้อความที่แอปคัดลอกให้ต้องเท่ากับที่เซิร์ฟเวอร์เก็บ: ไม่มีบรรทัดหายหรือซ้ำหลังเน็ตหลุด */
async function same() {
  await sleep(9000); await tap('#composer'); await sleep(800); sh('input keyevent 279'); await sleep(1500); // รอแถบคัดลอกของ Android ที่ลอยทับช่องพิมพ์หายไปก่อน แล้ววาง
  const box = [...dump().matchAll(/<node [^>]*?>/g)].map(m => m[0]).find(n => / resource-id="composer"/.test(n)) || '', got = [...(box.match(/ text="([^"]*)"/)?.[1] || '').matchAll(/บรรทัดที่ (\d+) /g)].map(m => +m[1]), kept = [...((await state()).messages.at(-1)?.text || '').matchAll(/บรรทัดที่ (\d+) /g)].map(m => +m[1]);
  const ok = got.length === 24 && got.every((n, i) => n === i + 1) && kept.join() === got.join(); note('07: คำตอบบนจอตรงกับเซิร์ฟเวอร์ครบ 24 บรรทัด', ok, `บนจอ ${got.length} · เซิร์ฟเวอร์ ${kept.length}`);
  sh('input keyevent KEYCODE_MOVE_END'); sh(`for i in 1 2 3; do input keyevent --longpress 67; done`);
}

const env = { ...process.env, MAESTRO_CLI_NO_ANALYTICS: '1', MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true' };
for (const f of readdirSync(FLOWS).filter(f => f.endsWith('.yaml') && only.test(f)).sort()) {
  const name = f.replace('.yaml', ''), film = spawn('adb', ['shell', `screenrecord --bit-rate 2000000 --time-limit 175 /sdcard/${name}.mp4`], { stdio: 'ignore' });
  let ok = true, why = '';
  still(!/^(01|10)/.test(name));
  try { await share[name]?.(); execFileSync('maestro', ['test', '--no-ansi', '-e', 'CONTROL=' + CONTROL, '--test-output-dir', join(out, name), join(FLOWS, f)], { env, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', timeout: 420e3 }); if (name === '07-cut') await same(); }
  catch (e) { ok = false; why = String(e.stdout || e.message).split('\n').filter(l => /FAILED|not found|not visible|เซิร์ฟเวอร์|Error|Assertion/i.test(l)).slice(-3).join(' | ').slice(0, 400); console.log(e.stdout || e.message); shot(name + '-failed'); writeFileSync(join(out, name + '-failed.xml'), dump()); writeFileSync(join(out, name + '-logcat.txt'), adb('logcat', '-d', '-t', '2500')); }
  sh('cmd connectivity airplane-mode disable'); sh('settings put system user_rotation 0'); sh('pkill -INT screenrecord || true'); await sleep(1500); film.kill();
  try { adb('pull', `/sdcard/${name}.mp4`, join(out, name + '.mp4')); } catch { /* บางเครื่องอัดจอไม่ได้ */ }
  note(name, ok, why);
}
still(true);
await notices({ note, call, out, only });
if (only.test('readable')) await readable({ note, out }).catch(e => { sh('settings put system font_scale 1.0'); note('ไล่หน้าที่ตัวอักษร 200%', false, String(e.message).slice(0, 300)); });
if (only.test('keys')) await keys({ note, out }).catch(e => { shot('keys-failed'); note('แผ่นที่มีช่องพิมพ์ตอนคีย์บอร์ดเปิด', false, String(e.message).slice(0, 300)); });
if (only.test('pastes')) await pastes({ note, state }).catch(e => { shot('pastes-failed'); note('วางหรือแชร์ข้อความยาว', false, String(e.message).slice(0, 300)); });
if (only.test('firsts')) await firsts({ note, call, state }).catch(e => { shot('firsts-failed'); note('งานแรกจากหน้า /start', false, String(e.message).slice(0, 300)); }); // หลัง pastes: ทิ้งข้อความร่างไว้ในช่องพิมพ์
for (const [k, f, what] of [['office', office, 'เครื่องมืองานเอกสาร'], ['forms', forms, 'แนบแบบฟอร์มและสไลด์'], ['twenty', twenty, 'รูปยี่สิบรูป'], ['ended', ended, 'แพลนหมดแล้วไม่ต่อ'], ['updates', updates, 'อัปเดตของ Kyber']]) if (only.test(k)) await f({ note, call, state, out }).catch(e => { shot(k + '-failed'); note(what, false, String(e.message).slice(0, 300)); });
if (only.test('pages')) await pages({ note, out }).catch(e => note('หน้าเว็บใน WebView', false, String(e.message).slice(0, 300)));
const storm = busiest(seen()); note('แอปไม่ยิงคำขอรัว (เส้นทางเดียวกันไม่เกิน 10 ครั้งใน 10 วินาที)', storm.n <= 10, `มากสุด ${storm.n} ครั้ง · ${storm.path}`);
const bad = seen().filter(r => r.status >= 500); note('เซิร์ฟเวอร์ทดสอบไม่มีข้อผิดพลาด 5xx', !bad.length, bad.slice(0, 3).map(r => r.method + ' ' + r.path + ' ' + r.status).join(', '));
let crash = ['emulator ปิดตัวเอง อ่าน log ไม่ได้'], device = ''; try { crash = adb('logcat', '-d', '-b', 'crash').split('\n').filter(l => l.includes(PKG)); device = sh('getprop ro.build.fingerprint').trim(); } catch { /* emulator ปิดตัวเอง: ยังต้องได้ผลของข้อที่ตรวจไปแล้ว */ } note('แอปไม่ล้ม', !crash.length, crash[0] || '');
writeFileSync(join(out, 'gate.json'), JSON.stringify({ device, opens, parts, rows }, null, 1));
const md = ['### ประตูบน emulator (' + (process.env.PART || 'ทั้งหมด') + ')', '', '| ข้อ | ผล | รายละเอียด |', '|---|---|---|', ...rows.map(r => `| ${r.name} | ${r.ok ? 'ผ่าน' : '**ไม่ผ่าน**'} | ${r.detail.replace(/\|/g, '/')} |`)].join('\n'); if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n', { flag: 'a' });
process.exit(rows.every(r => r.ok) ? 0 : 1);
