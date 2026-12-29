// วัดการเลื่อนและการไหลของข้อความบน emulator/เครื่องจริงที่ต่อ adb · ใช้: node measure.mjs <โฟลเดอร์ผล>
// เฟรมช้า = "Janky frames" ของ dumpsys gfxinfo (เฟรมที่ไม่ทันกำหนดของจอ) นับเฉพาะช่วงที่วัด
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sample } from './sample.mjs';

const PKG = 'dev.hypatir.kyber', out = process.argv[2] || 'measure-out', CPS = Number(process.env.CPS) || 400;
// แบบที่วัด: split = ตัดเป็นช่วง (ตัวที่ใช้จริง) · split-busy = ตัดเป็นช่วงแต่วาดถี่ตลอด · whole = วาดทั้งข้อความใหม่ทุกครั้ง (สองแบบหลังไว้เทียบ)
const MODES = (process.env.MODES || 'split').split(',');
mkdirSync(out, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const sh = cmd => adb('shell', cmd), sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = name => writeFileSync(join(out, name + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));

const lab = () => adb('logcat', '-d', '-v', 'raw', '-s', 'ReactNativeJS').split('\n').filter(l => l.includes('KYBER_LAB ')).map(l => JSON.parse(l.slice(l.indexOf('{'), l.lastIndexOf('}') + 1)));
async function until(at, ms) { for (const end = Date.now() + ms; Date.now() < end; await sleep(500)) { const e = lab().find(x => x.at === at); if (e) return e; } writeFileSync(join(out, 'stuck.txt'), adb('logcat', '-d', '-b', 'main,system,crash,events', '-t', '6000')); shot('stuck'); throw new Error(`รอ ${at} เกิน ${ms / 1000} วินาที (log เต็มอยู่ใน stuck.txt)\n` + adb('logcat', '-d', '-b', 'crash,events', '-t', '4000').split('\n').filter(l => /am_(crash|kill|proc_died|proc_start|anr)|wm_finish|FATAL|signal|backtrace|#\d\d /.test(l)).slice(-60).join('\n')); }

function frames(pkg = PKG) {
  const t = sh('dumpsys gfxinfo ' + pkg), n = re => Number((t.match(re) || [])[1] ?? NaN);
  return { frames: n(/Total frames rendered: (\d+)/), slow: n(/Janky frames: (\d+)/), slowPct: n(/Janky frames: \d+ \(([\d.]+)%\)/), legacyPct: n(/Janky frames \(legacy\): \d+ \(([\d.]+)%\)/),
    p50: n(/50th percentile: (\d+)ms/), p90: n(/90th percentile: (\d+)ms/), p95: n(/95th percentile: (\d+)ms/), p99: n(/99th percentile: (\d+)ms/), gpu50: n(/50th gpu percentile: (\d+)ms/), gpu95: n(/95th gpu percentile: (\d+)ms/),
    slowUi: n(/Number Slow UI thread: (\d+)/), slowDraw: n(/Number Slow issue draw commands: (\d+)/), histogram: (t.match(/HISTOGRAM: (.*)/) || [])[1] };
}
const reset = (pkg = PKG) => sh(`dumpsys gfxinfo ${pkg} reset`);
// เลื่อนขึ้นลงแบบนิ้วจริง (ปัดเร็วแล้วปล่อยไหล) วนบนเครื่องเองเพื่อไม่ให้ความช้าของ adb ปนในผล
const K = Number(sh('wm size').match(/(\d+)x\d+/)[1]) / 720, swipe = (from, to, ms) => `input swipe ${[360, from, 360, to].map(v => Math.round(v * K)).join(' ')} ${ms}`; // พิกัดคิดจากจอกว้าง 720
const swipes = n => sh(`for i in $(seq ${n}); do ${swipe(600, 1250, 140)}; sleep 0.7; ${swipe(600, 1250, 140)}; sleep 0.7; ${swipe(1250, 600, 140)}; sleep 0.7; done`);

async function open(mode, auto) {
  let t = '';
  for (let i = 0; i < 3 && !/TotalTime/.test(t); i++) { // สั่งเปิดทันทีที่ปิด Android เคยไม่เริ่มแอปให้เลย · บางครั้งตอบ LaunchState: UNKNOWN โดยไม่มีเวลา สั่งใหม่ได้
    sh('am force-stop ' + PKG); await sleep(1500 * (i + 1)); adb('logcat', '-c');
    t = sh(`am start -W -a android.intent.action.VIEW -d "dev.hypatir.kyber://lab?mode=${mode.split('-')[0]}&calm=${mode === 'split' ? 1 : 0}&cps=${CPS}&auto=${auto}" ${PKG}`);
  }
  if (!/TotalTime/.test(t)) throw new Error('Android ไม่ได้เริ่มแอป: ' + t);
  await until('ready', 40e3);
  return Number((t.match(/TotalTime: (\d+)/) || [])[1]);
}

const result = { device: { api: sh('getprop ro.build.version.sdk').trim(), abi: sh('getprop ro.product.cpu.abi').trim(), size: sh('wm size').trim(), density: sh('wm density').trim(), cores: sh('nproc').trim() }, cps: CPS, modes: {} };
sh(`cmd package compile -m speed -f ${PKG}`); // เหมือนเครื่องที่ใช้มาสักพัก (ระบบคอมไพล์แอปให้แล้ว)

// พื้นของเครื่องจำลอง: แอป Settings ของระบบ เลื่อนด้วยท่าเดียวกัน
sh('am start -W -a android.settings.SETTINGS'); await sleep(3000); swipes(1); reset('com.android.settings'); swipes(4); result.floor = frames('com.android.settings');

for (const mode of MODES) {
  const r = result.modes[mode] = {};
  r.coldStartMs = await open(mode, 0); await sleep(4000);
  if (mode === 'split') shot('chat');
  reset(); swipes(6); r.scroll = frames();                                   // เลื่อนแชต 300 ข้อความเฉย ๆ
  await open(mode, 1); await until('start', 15e3); reset();                  // ข้อความไหล ไม่แตะจอ
  await sleep(12e3); shot(`stream-${mode}`);
  r.followRun = await until('done', 120e3); r.follow = frames();
  await open(mode, 1); await until('start', 15e3); await sleep(3000); reset(); // เลื่อนอ่านไปเรื่อย ๆ ระหว่างข้อความไหล
  swipes(Math.floor(20000 / CPS / 3.2)); r.read = frames();
  r.readRun = await until('done', 120e3);
  r.memoryMb = Math.round(Number((sh('dumpsys meminfo ' + PKG).match(/TOTAL PSS:\s+(\d+)/) || [])[1]) / 1024);
  await sleep(1500);
  if (process.env.TEXT !== '0') r.text = await textOnScreen(mode);
  writeFileSync(join(out, 'measure.json'), JSON.stringify(result, null, 1));
}

/** ไล่อ่านข้อความที่ขึ้นจอจริงจากต้นถึงท้ายคำตอบ เทียบกับต้นฉบับทีละย่อหน้า บรรทัดโค้ด และช่องตาราง */
async function textOnScreen(mode) {
  const flat = s => s.replace(/[\s\u200b]+/g, ''), seen = new Set(), snaps = [['ย่อหน้า 3ข', 'python'], ['ย่อหน้า 6ข', 'sql'], ['ย่อหน้า 9ข', 'typescript']];
  const dump = () => { let xml = ''; for (let k = 0; k < 3 && !xml.includes('<node'); k++) xml = sh('uiautomator dump /data/local/tmp/ui.xml >/dev/null 2>&1; cat /data/local/tmp/ui.xml'); return xml; };
  let end = false, flings = 0; for (; !end && flings < 60; flings += 5) { for (let i = 0; i < 5; i++) sh(swipe(1400, 200, 60)); await sleep(1200); end = dump().includes('จบตัวอย่าง'); } // ปัดจนเห็นบรรทัดสุดท้ายจริง ไม่ใช่นับครั้ง
  const top = sample(20000).split('\n')[0].replace(/^#+ /, ''); let first = false, pages = 0, last = ''; // หยุดเมื่อเห็นหัวข้อแรก · ย่อหน้าแรกขึ้นจอก่อนหัวข้อที่อยู่เหนือมัน
  while (!first && pages < 90) {
    const xml = dump();
    for (const m of xml.matchAll(/(?:text|content-desc)=(?:"([^"]+)"|'([^']+)')/g)) seen.add(flat((m[1] ?? m[2]).replace(/&#10;/g, '\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')));
    if (!pages) writeFileSync(join(out, `ui-${mode}.xml`), xml);
    const s = snaps.findIndex(([t]) => xml.includes(t)); if (s >= 0) { const [, name] = snaps.splice(s, 1)[0]; writeFileSync(join(out, `ui-${mode}-${name}.xml`), xml); shot(`text-${mode}-${name}`); } // ภาพของโค้ดแต่ละภาษา
    first = xml.includes(top); pages++;
    if (xml === last) break; last = xml;
    sh(swipe(500, 1250, 700)); await sleep(250); // ลากช้า ไม่ไหลเลยหน้า
  }
  const all = [...seen].join('\u0000'), units = [];
  let code = false;
  for (const line of sample(20000).split('\n')) {
    if (line.startsWith('```')) { code = !code; continue; }
    if (!line.trim() || /^\|[-:|]+\|$/.test(line)) continue;
    if (code) units.push(line);
    else if (line.startsWith('|')) units.push(...line.split('|').filter(x => x.trim()));
    else units.push(...line.replace(/^(#+|>|-|\d+\.) /, '').replace(/[*`]/g, '').split(/\[([^\]]+)\]\([^)]+\)/).filter(x => x.trim())); // ลิงก์เป็นชิ้นแยกให้โปรแกรมอ่านจอ
  }
  const missing = units.filter(u => !all.includes(flat(u)));
  return { pages, flings, reachedEnd: end, reachedStart: first, units: units.length, found: units.length - missing.length, missing };
}

writeFileSync(join(out, 'measure.json'), JSON.stringify(result, null, 1));
const row = (name, f) => `| ${name} | ${f.frames} | ${f.slowPct}% | ${f.p50} / ${f.p90} / ${f.p95} / ${f.p99} | ${f.gpu50} / ${f.gpu95} | ${f.slowUi} |`;
const md = [`### Android ${result.device.api} · ${result.device.abi} · จอ ${result.device.size.replace(/\D*(\d+x\d+)[\s\S]*/, '$1')} · ${CPS} ตัวอักษร/วินาที`, '', '| ช่วง | เฟรม | เฟรมช้า | ms ที่ p50/p90/p95/p99 | GPU p50/p95 | UI ช้า |', '|---|---:|---:|---|---|---:|', row('แอป Settings ของระบบ', result.floor),
  ...Object.entries(result.modes).flatMap(([m, r]) => [row(`${m}: เลื่อนแชต`, r.scroll), row(`${m}: ข้อความไหล`, r.follow), row(`${m}: เลื่อนระหว่างไหล`, r.read)]), '',
  ...Object.entries(result.modes).map(([m, r]) => `- ${m}: เปิดเย็น ${r.coldStartMs} ms · หน่วยความจำ ${r.memoryMb} MB · ข้อความครบ ${r.followRun.ok && r.readRun.ok} (${r.readRun.chars}) · ขึ้นจอจริง ${r.text ? `${r.text.found}/${r.text.units}` : '-'} · เฟรม JS ช้า ${r.readRun.js.slow}/${r.readRun.js.frames}`)].join('\n');
writeFileSync(join(out, 'measure.md'), md); console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n', { flag: 'a' });
