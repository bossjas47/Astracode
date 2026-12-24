// node ride2.mjs <port> <w> <h> <outprefix> <minute> <from> <to> <seconds,seconds…> name=JSON … : one page load, many camera settings at each moment of the ride
import { createRequire } from 'node:module'; const { chromium } = createRequire('/home/user/Astracode/astracode/')('playwright');
const [port, w, h, out, t, from, to, secs, ...V] = process.argv.slice(2), touch = +w < 700, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: +w, height: +h }, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 }), p = await c.newPage(); p.setDefaultTimeout(9000);
const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200))); await p.addInitScript(() => { window.LAB = {}; });
await p.goto(`http://127.0.0.1:${port}/?t=${t}&from=${from}&to=${to}&still=1`); await p.waitForFunction(() => window.atlasMetrics?.ready, null, { timeout: 40000 }).catch(() => errs.push('not ready'));
await p.evaluate(() => { const q = []; let at = performance.now(); window.requestAnimationFrame = f => { q.push(f); return q.length; }; window.STEP = ms => { at += ms; const l = q.splice(0); l.forEach(f => f(at)); }; performance.now = () => at; });
await p.evaluate(() => { document.querySelector('#journey').requestSubmit(); }); await p.evaluate(() => document.querySelector('#ride').click()); let done = 0;
for (const s of secs.split(',').map(Number)) { await p.evaluate(n => { for (let i = 0; i < n; i++) window.STEP(90); }, Math.round((s - done) * 1000 / 90)); done = s; await p.waitForTimeout(900);
  for (const v of V) { const i = v.indexOf('='), n = v.slice(0, i); await p.evaluate(l => { for (const k in window.LAB) delete window.LAB[k]; Object.assign(window.LAB, JSON.parse(l)); window.STEP(1); window.STEP(1); }, v.slice(i + 1) || '{}'); await p.screenshot({ path: `${out}-${n}-${s}.jpg`, type: 'jpeg', quality: 90 }); } }
console.log(errs.length ? errs.slice(0, 3) : 'ok'); await b.close();
