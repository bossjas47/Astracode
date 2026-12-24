// many.mjs <port> <w> <h> <outprefix> <path> name=JSON ...
import { createRequire } from 'node:module'; const { chromium } = createRequire('/')('playwright');
const [port, w, h, out, path, ...vs] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 })).newPage(); p.on('pageerror', e => console.log('ERR', String(e).slice(0, 300)));
await p.goto(`http://127.0.0.1:${port}${path}`); const t0 = Date.now(); while (Date.now() - t0 < 45000) { if (await p.evaluate(() => !!(window.atlasMetrics && window.atlasMetrics.ready))) break; await new Promise(r => setTimeout(r, 400)); } await new Promise(r => setTimeout(r, 3500));
for (const v of vs) { const i = v.indexOf('='), n = v.slice(0, i), P = JSON.parse(v.slice(i + 1)); await p.evaluate(P => window.LAB(P), P); await new Promise(r => setTimeout(r, 1200)); await p.screenshot({ path: `${out}-${n}.jpg`, type: 'jpeg', quality: 88 }); console.log(n, ((Date.now() - t0) / 1000).toFixed(1)); }
await b.close();
