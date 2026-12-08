// วัดความลื่นของพื้นหลังแชต (public/bg.js) บนเครื่องอ่อน (ไม่ใช่เทสต์ ไม่อยู่ใน npm test)
// เบราว์เซอร์ headless วาด canvas ด้วย CPU ล้วน (โหมดซอฟต์แวร์) แล้วหน่วง CPU ซ้ำผ่าน CDP
// รัน: node tests/bench/bg-fps.mjs [CPU_X=4] [วินาทีต่อฉาก=9]
// ผลต่อฉาก: draw = เวลาวาดต่อเฟรม (ms, มัธยฐาน / p95) · fps = เฟรมที่วาดจริงต่อวินาทีช่วง 3 วินาทีสุดท้าย · busy = % เวลาที่เธรดหลักถูกใช้วาด (สูง = แชตหน่วง) · worst = เฟรมที่ช้าสุด · ระดับ = ขั้นคุณภาพที่ bg.js เลือกเอง (0 เต็ม … 5 ต่ำสุด, นิ่ง = ภาพนิ่ง)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = req('playwright-core'); }
const pub = join(dirname(fileURLToPath(import.meta.url)), '../../public'), CPU = +(process.argv[2] ?? 4), SEC = +(process.argv[3] ?? 9);
const SCENES = { aurora: 'preset', dusk: 'preset', ocean: 'preset', forest: 'preset', ember: 'preset', paper: 'preset', stars: '3d', waves: '3d', shapes: '3d', mesh: '3d' };
const browser = await pw.chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
async function run(id, vp, dsf) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dsf }), page = await ctx.newPage();
  await page.route('**/*', r => { const u = new URL(r.request().url()); return u.pathname === '/bg.js' ? r.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(join(pub, 'bg.js')) }) : r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#000"><div id="app"></div><script src="/bg.js"></script>' }); });
  await page.addInitScript(([id, kind]) => { localStorage.setItem('kbg', JSON.stringify({ kind, id, dim: 0, blur: 0 }));
    const F = window.__f = [], raf = window.requestAnimationFrame.bind(window); // [เวลาเริ่ม, เวลาที่ใช้] ของทุก callback
    window.requestAnimationFrame = cb => raf(ts => { const a = performance.now(); cb(ts); F.push([a, performance.now() - a]); });
  }, [id, SCENES[id]]);
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await page.goto('http://t.test/chat'); await page.waitForTimeout(SEC * 1000);
  const r = await page.evaluate(() => { const F = window.__f, end = performance.now(), drawn = F.filter(f => f[1] > .3), tail = drawn.filter(f => f[0] > end - 3000), d = tail.map(f => f[1]).sort((a, b) => a - b), cv = document.querySelector('#kbg canvas');
    return { med: d[d.length >> 1] || 0, p95: d[Math.floor(d.length * .95)] || 0, fps: tail.length / 3, busy: tail.reduce((s, f) => s + f[1], 0) / 30, px: cv ? cv.width + 'x' + cv.height : '-', first: drawn[0]?.[1] || 0, lv: (() => { try { return JSON.parse(localStorage.getItem('kbgq')).l; } catch { return 0; } })(), worst: Math.max(0, ...tail.map(f => f[1])) }; });
  await ctx.close(); return r;
}
const rows = [];
for (const [dev, vp, dsf] of [['phone', { width: 390, height: 844 }, 3], ['desktop', { width: 1440, height: 900 }, 1]]) for (const id of Object.keys(SCENES)) {
  const r = await run(id, vp, dsf); rows.push({ dev, id, ...r });
  console.log(dev.padEnd(8), id.padEnd(7), r.px.padEnd(10), 'draw', r.med.toFixed(1).padStart(6), '/', r.p95.toFixed(1).padStart(6), 'ms  fps', r.fps.toFixed(1).padStart(5), ' busy', r.busy.toFixed(0).padStart(3) + '%', ' worst', r.worst.toFixed(0).padStart(4), 'ms  ระดับ', r.lv === 6 ? 'นิ่ง' : r.lv);
}
const avg = (dev, k) => { const a = rows.filter(r => r.dev === dev); return a.reduce((s, r) => s + r[k], 0) / a.length; };
for (const dev of ['phone', 'desktop']) console.log(dev, 'เฉลี่ย: draw', avg(dev, 'med').toFixed(1), 'ms · fps', avg(dev, 'fps').toFixed(1), '· busy', avg(dev, 'busy').toFixed(0) + '%', '· ฉากที่ fps < 24:', rows.filter(r => r.dev === dev && r.fps < 24).map(r => r.id).join(', ') || 'ไม่มี');
await browser.close();
