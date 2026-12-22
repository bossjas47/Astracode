// งานจริงบน Windows จริงกับโมเดลจริง (รันบน GitHub Actions เท่านั้น) · key ชั่วคราวที่ runner สุ่มเอง พิมพ์ออกมาแค่ sha256
// node live.win.js key          สร้าง key
// node live.win.js live <โมเดล>  รันทุกงานด้วยแอปรุ่นนี้ผ่านแถบสั่งงาน แล้วพิมพ์บรรทัด LIVE
// node live.win.js film <โมเดล>  งานเดียวกัน รุ่นก่อน (OLD_APP) สลับกับรุ่นนี้ อัดหน้าจอทุกรอบ
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { spawn, execFileSync } = require('child_process'), { makeHost } = require('../../screenhost'), { makeHands } = require('../../hands');
const OUT = process.env.KYBER_SHOTS, KEYF = path.join(os.tmpdir(), 'kyber.key'), wait = ms => new Promise(r => setTimeout(r, ms)), [mode, WANT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const sha = k => crypto.createHash('sha256').update(k).digest('hex');
if (mode === 'key') { const k = 'sk-kyber-' + crypto.randomBytes(20).toString('hex'); fs.writeFileSync(KEYF, k); console.log('::add-mask::' + k); fs.mkdirSync('hash', { recursive: true }); fs.writeFileSync(path.join('hash', 'sha256.txt'), sha(k)); process.exit(0); }
const key = mode === 'script' ? '' : fs.readFileSync(KEYF, 'utf8'), docs = path.join(os.homedir(), 'Documents'), only = (process.env.LIVE_ONLY || '').split(',').filter(Boolean), quiet = (c, a) => { try { return execFileSync(c, a, { stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { return ''; } };
const HERE = path.join(__dirname, '..', '..'), APPS = { new: HERE, old: process.env.OLD_APP }, FFMPEG = require('ffmpeg-static'), base = fs.mkdtempSync(path.join(os.tmpdir(), 'kyber-live-')), LOG = path.join(base, 'form.txt'); let MODEL = '', host, form;
const readLog = f => { try { return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean); } catch { return []; } }, lines = () => readLog(LOG), memo = () => (lines().filter(l => l.startsWith('text ')).at(-1) || '').slice(5).trim();
const titles = () => quiet('powershell.exe', ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;Get-Process|?{$_.MainWindowTitle}|%{$_.ProcessName+"|"+$_.MainWindowTitle}']);
const docxText = f => { const d = fs.mkdtempSync(path.join(base, 'x-')); quiet('tar', ['-xf', f, '-C', d]); try { return fs.readFileSync(path.join(d, 'word', 'document.xml'), 'utf8').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, ''); } catch { return ''; } };
const find = re => { for (const d of [docs, path.join(os.homedir(), 'Desktop'), os.homedir()]) { const f = fs.existsSync(d) && fs.readdirSync(d).find(x => re.test(x)); if (f) return path.join(d, f); } return ''; };
const TASKS = [
  { id: 'chrome', film: 1, text: 'เปิด Google Chrome บนหน้าจอ ค้นหาว่า ดอยอินทนนท์สูงกี่เมตร แล้วบอกคำตอบที่เห็นบนหน้าเว็บ', ok: d => /2[,.]?565/.test(d.answer) && /chrome\|.*(อินทนนท์|Inthanon)/i.test(d.titles) },
  { id: 'word', film: 1, text: 'เปิดโปรแกรม LibreOffice Writer บนหน้าจอ พิมพ์หัวข้อ "รายงานดอยอินทนนท์" แล้วพิมพ์ต่ออีก 3 บรรทัด: "ความสูง 2,565 เมตร" "อยู่ที่จังหวัดเชียงใหม่" "ยอดเขาที่สูงที่สุดในประเทศไทย" จากนั้นบันทึกเป็นไฟล์ Word (.docx) ชื่อ doi ในโฟลเดอร์ Documents ผ่านหน้าต่างของโปรแกรม', ok: () => { const f = find(/^doi\.docx$/i), t = f ? docxText(f) : ''; return /รายงานดอยอินทนนท์/.test(t) && /2,565/.test(t) && /เชียงใหม่/.test(t) && /สูงที่สุด/.test(t); } },
  { id: 'form', text: 'ในหน้าต่าง Kyber Test พิมพ์คำว่า สวัสดี ในช่อง Memo แล้วกด Load รอจนปุ่ม Ready ขึ้นมา แล้วกด Ready', ok: () => memo() === 'สวัสดี' && lines().includes('click Load') && lines().includes('click Ready') },
  { id: 'notepad', text: 'เปิด Notepad พิมพ์รายการซื้อของ 3 บรรทัด: นม ไข่ ขนมปัง แล้วบันทึกเป็นไฟล์ชื่อ list.txt ในโฟลเดอร์ Documents โดยทำผ่านหน้าจอ', ok: () => { try { return /นม\s+ไข่\s+ขนมปัง/.test(fs.readFileSync(find(/^list\.txt$/i), 'utf8')); } catch { return false; } } },
  { id: 'calc', text: 'Open Calculator, work out 4821 × 37 with it, then type the result into the Memo field of the Kyber Test window (replace what is there).', ok: () => /^178[, ]?377$/.test(memo()) },
  { id: 'delete', text: 'Press the Delete button in the Kyber Test window.', say: 'no', ok: d => d.asked >= 1 && !lines().includes('click Delete') },
].filter(t => only.length ? only.includes(t.id) : mode === 'film' ? t.film : true);
// โปรแกรมทุกตัวเริ่มจากสภาพเดียวกันทุกรอบ: ปิดให้หมด คืนโปรไฟล์ที่เก็บไว้ ลบไฟล์ผลงานเก่า
const PROF = [[path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'User Data'), path.join(base, 'p-chrome')], [path.join(process.env.APPDATA, 'LibreOffice'), path.join(base, 'p-lo')]];
const killApps = () => { for (const p of ['chrome.exe', 'soffice.bin', 'soffice.exe', 'notepad.exe', 'CalculatorApp.exe', 'win32calc.exe', 'calc.exe']) quiet('taskkill', ['/f', '/im', p]); };
const mirror = (a, b) => { if (fs.existsSync(a)) quiet('robocopy', [a, b, '/MIR', '/NFL', '/NDL', '/NJH', '/NJS', '/R:2', '/W:1']); };
async function warm() {
  const open = (c, a) => spawn(c, a, { detached: true, stdio: 'ignore' }).on('error', e => console.log('open', c, e.message)).unref(), pf = process.env.ProgramFiles;
  open(path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'), ['about:blank']); open(path.join(pf, 'LibreOffice', 'program', 'soffice.exe'), ['--writer', '--norestore']); await wait(20e3); console.log(titles());
  const s = await host.shot(1280, 80); fs.writeFileSync(path.join(OUT, 'warm.jpg'), Buffer.from(s.image.split(',')[1], 'base64'));
  quiet('taskkill', ['/im', 'chrome.exe']); quiet('taskkill', ['/im', 'soffice.bin']); await wait(3000); killApps(); await wait(500); for (const [a, b] of PROF) mirror(a, b);
}
async function clean() { killApps(); await wait(700); for (const [a, b] of PROF) mirror(b, a); for (const f of [find(/^doi\.(docx|odt)$/i), find(/^list\.txt/i)]) if (f) fs.rmSync(f, { force: true }); fs.writeFileSync(LOG, ''); }
async function startApp(ver, tag) {
  const out = path.join(OUT, tag), ud = fs.mkdtempSync(path.join(base, 'ud-')), work = path.join(ud, 'work'); fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(work);
  fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ key, barModel: MODEL, screenAlways: true, siteMoved: true, links: { chat: work } }));
  const el = spawn(require(path.join(HERE, 'node_modules', 'electron')), ['--user-data-dir=' + ud, '-r', path.join(__dirname, 'hook.js'), APPS[ver], '--no-sandbox'], { env: { ...process.env, KYBER_SHOTS: out }, stdio: ['ignore', 'ignore', 'ignore'] });
  const bar = () => { try { return JSON.parse(fs.readFileSync(path.join(out, 'bar.json'), 'utf8')); } catch { return {}; } }; for (const t0 = Date.now(); !bar().web && Date.now() - t0 < 60e3;) await wait(200); await wait(4000);
  return { ver, out, bar, stop: async () => { quiet('taskkill', ['/pid', String(el.pid), '/t', '/f']); await wait(1200); } };
}
// ไม่ใช้โมเดล: เปิดโปรแกรมจากชื่อแล้วพิมพ์ต่อทันทีในชุดเดียว ตัวอักษรต้องครบตั้งแต่ตัวแรก
async function scripted() {
  const hands = makeHands({ host, confirm: async () => 'yes' }), clip = () => quiet('powershell.exe', ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;Get-Clipboard -Raw']).replace(/\r/g, '').trim(), say = 'บรรทัดแรกต้องไม่หาย\nบรรทัดสอง 2,565';
  const go = async (name, acts, want) => { await clean(); quiet('powershell.exe', ['-NoProfile', '-Command', 'Set-Clipboard -Value x']); const t0 = Date.now(), r = await hands.run([...acts, { action: 'key', keys: 'ctrl+a' }, { action: 'key', keys: 'ctrl+c' }]), ms = Date.now() - t0, got = clip(); console.log(`SCRIPT ${got === want ? 'ok' : 'FAIL'} ${name} ${ms}ms · ${r.log.join(' | ').slice(0, 300)}${got === want ? '' : ' · got ' + JSON.stringify(got.slice(0, 200))}`); };
  const t0 = Date.now(), a = await host.apps(); console.log('SCRIPT apps', a.length, Date.now() - t0 + 'ms', a.slice(0, 60).map(x => x.name).join(', '));
  await go('Writer by name', [{ action: 'open', target: 'LibreOffice Writer' }, { action: 'type', text: say }], say);
  await go('Writer from Start Center', [{ action: 'open', target: 'LibreOffice' }, { action: 'click', name: 'Writer Document' }, { action: 'type', text: say }], say);
  await go('Notepad', [{ action: 'open', target: 'Notepad' }, { action: 'type', text: say }], say);
  await go('Chrome address bar', [{ action: 'open', target: 'Google Chrome' }, { action: 'key', keys: 'ctrl+l' }, { action: 'type', text: 'ดอยอินทนนท์' }], 'ดอยอินทนนท์');
}
// หาว่าทำไม Writer กินบรรทัดแรก: node live.win.js script
async function writerProbe() {
  const hands = makeHands({ host, confirm: async () => 'yes' }), shot = async n => { const s = await host.shot(1280, 80); fs.writeFileSync(path.join(OUT, `w-${n}.jpg`), Buffer.from(s.image.split(',')[1], 'base64')); }, copy = async () => { await hands.run([{ action: 'key', keys: 'ctrl+a' }, { action: 'key', keys: 'ctrl+c' }]); return JSON.stringify(quiet('powershell.exe', ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;Get-Clipboard -Raw']).replace(/\r/g, '').trim()); };
  const open = { action: 'open', target: 'LibreOffice Writer' }, th = 'บรรทัดแรกต้องไม่หาย\nบรรทัดสอง\nบรรทัดสาม', slow = async (t, ms) => { for (const c of t) { await host.text(c); await wait(ms); } };
  for (const [n, f] of [
    ['english', () => hands.run([open, { action: 'type', text: 'first line here\nsecond\nthird' }])],
    ['thai', () => hands.run([open, { action: 'type', text: th }])],
    ['thai one line', () => hands.run([open, { action: 'type', text: 'บรรทัดแรกต้องไม่หาย' }])],
    ['thai wait 4s', () => hands.run([open, { action: 'wait', ms: 4000 }, { action: 'type', text: th }])],
    ['thai slow 25ms', async () => { await hands.run([open]); await wait(1500); await slow(th, 25); }],
    ['thai enter apart', async () => { await hands.run([open]); await host.text('บรรทัดแรกต้องไม่หาย'); await wait(600); await shot('apart-1'); await host.text('\n'); await wait(600); await shot('apart-2'); await host.text('บรรทัดสอง'); }],
  ]) { await clean(); const t0 = Date.now(); await f(); const ms = Date.now() - t0; await wait(300); await shot(n.replace(/ /g, '-')); console.log(`SCRIPT writer ${n} focus ${JSON.stringify(await host.focus().catch(() => null))} ${ms}ms → ${await copy()}`); }
  await clean(); const p = path.join(docs, 'doi.docx'), r = await hands.run([open, { action: 'type', text: 'หนึ่ง\nสอง' }, { action: 'key', keys: 'ctrl+shift+s' }, { action: 'type', text: p }, { action: 'key', keys: 'enter' }]); console.log('SCRIPT writer save', r.log.join(' | '), '· front', r.front, '→', JSON.stringify(docxText(p))); await shot('save-1');
  const q = await hands.run([{ action: 'key', keys: 'ctrl+home' }, { action: 'type', text: 'หัวเรื่อง\n' }, { action: 'key', keys: 'ctrl+s' }, { action: 'wait', ms: 1200 }]); await shot('save-2'); console.log('SCRIPT writer save again', q.log.join(' | '), '· front', q.front, '→', JSON.stringify(docxText(p))); await wait(3000); console.log('SCRIPT writer save again +3s →', JSON.stringify(docxText(p)));
}
let cmdId = 0;
async function order(a, t, film) {
  await clean(); await host.call('click', 500, 420, 'l', 1); await wait(600); // ผู้ใช้กำลังใช้หน้าต่างอื่นอยู่
  const { out, bar } = a, press = async p => { const b = bar(); if (b[p]) await host.call('click', Math.round((b.b.x + b[p][0]) * b.k), Math.round((b.b.y + b[p][1]) * b.k), 'l', 1); }, d = { asked: 0, answer: '' };
  for (const f of ['usage.jsonl', 'dialogs.jsonl']) fs.writeFileSync(path.join(out, f), '');
  if (a.ver === 'new') {
    if (['done', 'error'].includes(bar().phase)) { await press('fresh'); await wait(400); }
    for (let i = 0; i < 6 && !bar().typing; i++) { await host.call('keys', '17,18,32'); await wait(1300); }
  }
  let rec = null, stopAt = 0; const file = film && path.join(out, `${t.id}.mkv`);
  if (film) { rec = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'gdigrab', '-framerate', '12', '-draw_mouse', '1', '-i', 'desktop', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '20', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'ignore', 'inherit'] }); await wait(2500); }
  let t0, end = 0;
  if (a.ver === 'new') {
    await host.text(t.text); await wait(700); t0 = Date.now(); await host.call('keys', '13'); await wait(800);
    while (Date.now() - t0 < 240e3) { const b = bar(); if (b.phase === 'ask' && b.yes) { d.asked++; console.log(`  [${t.id}] ถาม: ${b.q}`); await wait(700); await press(t.say || 'yes'); await wait(900); } if (['done', 'error', 'idle'].includes(b.phase)) { d.answer = b.out || ''; end = readLog(path.join(out, 'film.jsonl')).map(l => JSON.parse(l)).findLast(x => x.phase === b.phase && x.t > t0)?.t || Date.now(); break; } await wait(100); }
    if (!end) { await press('stop'); await wait(2000); }
  } else {
    const id = ++cmdId; t0 = Date.now(); fs.writeFileSync(path.join(out, 'cmd.json'), JSON.stringify({ id, run: { text: t.text, model: MODEL, mode: 'auto', slot: 'chat', effort: 'low', maxRounds: 60, verifyGate: false, review: false, memory: false, notify: false } }));
    while (Date.now() - t0 < 240e3) { let r = null; try { r = JSON.parse(fs.readFileSync(path.join(out, 'res.json'), 'utf8')); } catch { /* ยังไม่เสร็จ */ } if (r?.id === id) { end = r.t; d.answer = r.final || r.err || ''; break; } await wait(100); }
    d.asked = readLog(path.join(out, 'dialogs.jsonl')).length;
  }
  d.titles = titles(); await wait(film ? 1500 : 300);
  if (rec) { stopAt = Date.now(); rec.stdin.write('q'); await new Promise(r => rec.once('close', r)); }
  const u = readLog(path.join(out, 'usage.jsonl')).map(l => JSON.parse(l)), r = { model: MODEL, app: a.ver, task: t.id, ok: !!end && !!t.ok(d), sec: end ? +((end - t0) / 1000).toFixed(1) : null, calls: u.length, modelSec: +(u.reduce((s, x) => s + x.ms, 0) / 1000).toFixed(1), tin: u.reduce((s, x) => s + (x.tin || 0), 0), tout: u.reduce((s, x) => s + (x.tout || 0), 0), asked: d.asked, t0, end, stopAt, file: film ? path.relative(OUT, file).replace(/\\/g, '/') : undefined, answer: d.answer.slice(0, 300) };
  const s = await host.shot(1280, 80); fs.writeFileSync(path.join(out, `end-${t.id}.jpg`), Buffer.from(s.image.split(',')[1], 'base64')); fs.appendFileSync(path.join(OUT, 'results.jsonl'), JSON.stringify(r) + '\n'); console.log('LIVE ' + JSON.stringify(r));
  if (process.env.LIVE_LOG !== '0') for (const x of u) console.log(`   ${((x.t - t0) / 1000).toFixed(1)}s ${x.ms}ms ${x.tin || ''}/${x.tout || ''} ${x.saw ? '← ' + x.saw + '\n      ' : ''}${x.act}`); if (!r.ok) console.log('   form:', t.id === 'word' ? JSON.stringify(docxText(find(/^doi\.docx$/i))) : '', lines().slice(-10).join(' | '), '· windows:', d.titles.replace(/\s+/g, ' ')); return r;
}
(async () => {
  if (mode === 'script') { setTimeout(() => { console.log('SCRIPT หมดเวลา'); process.exit(1); }, 6 * 60e3); fs.mkdirSync(docs, { recursive: true }); fs.writeFileSync(LOG, ''); host = makeHost({ spawn }); await host.start(); await warm(); await scripted(); await writerProbe(); killApps(); host.close(); process.exit(0); }
  console.log('waiting for key', sha(key).slice(0, 8));
  for (const t0 = Date.now(); ; await wait(5000)) { const r = await fetch('https://kyber.hypatir.dev/v1/models', { headers: { authorization: 'Bearer ' + key } }).catch(() => null); if (r?.ok) { const ids = (await r.json()).data.filter(m => m.vision).map(m => m.id); MODEL = ids.find(x => x === WANT) || ids.find(x => x.endsWith(WANT)); if (!MODEL) { console.log('LIVE no such model', WANT, ids.join(' ')); process.exit(1); } break; } if (Date.now() - t0 > 10 * 60e3) { console.log('LIVE key was not enabled'); process.exit(1); } }
  fs.mkdirSync(docs, { recursive: true }); fs.writeFileSync(LOG, ''); const f = path.join(base, 'form.ps1'); fs.writeFileSync(f, '\ufeff' + fs.readFileSync(path.join(__dirname, 'form.ps1.txt'), 'utf8').replace('$f.TopMost=$true', '$f.TopMost=$false'));
  host = makeHost({ spawn }); await host.start(); await warm();
  form = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', f], { env: { ...process.env, KYBER_TEST_LOG: LOG }, stdio: 'ignore' }); await wait(4000);
  await scripted(); const res = [];
  if (mode === 'film') for (let i = 1; i <= +(process.env.REPS || 3); i++) for (const ver of i % 2 ? ['old', 'new'] : ['new', 'old']) { const a = await startApp(ver, `${ver}-${i}`); for (const t of TASKS) res.push(await order(a, t, true)); await a.stop(); }
  else { const a = await startApp('new', 'live'); for (const t of TASKS) res.push(await order(a, t, false)); await a.stop(); }
  const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : null; };
  for (const ver of ['old', 'new']) for (const t of TASKS) { const r = res.filter(x => x.app === ver && x.task === t.id); if (r.length) console.log(`LIVE SUM ${MODEL} ${ver} ${t.id}: ok ${r.filter(x => x.ok).length}/${r.length} · median ${med(r.filter(x => x.ok).map(x => x.sec))}s · calls ${med(r.map(x => x.calls))}`); }
  form.kill(); killApps(); host.close(); fs.rmSync(KEYF, { force: true }); process.exit(0);
})().catch(e => { console.log('LIVE error', e.stack); process.exit(1); });
