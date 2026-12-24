// node ride.mjs <port> <w> <h> <outprefix> <minute> <from> <to> <seconds,seconds…> name=JSON … : how the ride looks with given lab numbers
import { createRequire } from 'node:module'; const { chromium } = createRequire('/home/user/Astracode/astracode/')('playwright');
const [port, w, h, out, t, from, to, secs, ...V] = process.argv.slice(2), touch = +w < 700, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const v of V) { const i = v.indexOf('='), n = v.slice(0, i), lab = v.slice(i + 1), c = await b.newContext({ viewport: { width: +w, height: +h }, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 }), p = await c.newPage(); p.setDefaultTimeout(9000);
  const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200))); await p.addInitScript(l => { window.LAB = JSON.parse(l); }, lab || '{}');
  await p.goto(`http://127.0.0.1:${port}/?t=${t}&from=${from}&to=${to}&still=1`); await p.waitForFunction(() => window.atlasMetrics?.ready, null, { timeout: 40000 }).catch(() => errs.push('not ready'));
  // the ride's own clock is moved on by hand: the page thinks that <s> seconds have gone by
  await p.evaluate(() => { const q = []; let at = performance.now(); window.requestAnimationFrame = f => { q.push(f); return q.length; }; window.STEP = ms => { at += ms; const l = q.splice(0); l.forEach(f => f(at)); }; const real = performance.now.bind(performance); performance.now = () => Math.max(at, 0); void real; });
  await p.evaluate(() => { document.querySelector('#journey').requestSubmit(); }); await p.evaluate(() => document.querySelector('#ride').click()); let done = 0;
  for (const s of secs.split(',').map(Number)) { await p.evaluate(n => { for (let i = 0; i < n; i++) window.STEP(90); }, Math.round((s - done) * 1000 / 90)); done = s; await p.waitForTimeout(700); await p.evaluate(() => window.STEP(1)); await p.screenshot({ path: `${out}-${n}-${s}.jpg`, type: 'jpeg', quality: 90 }); }
  console.log(n, errs.length ? errs.slice(0, 3) : 'ok'); await c.close(); }
await b.close();
