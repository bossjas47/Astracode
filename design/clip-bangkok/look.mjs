// node look.mjs <port> <outprefix> name:w:h:dpr:path[:zoom] … : my own look at a state of the demo site
import { createRequire } from 'node:module'; const { chromium } = createRequire('/home/user/Astracode/astracode/')('playwright');
const [port, out, ...L] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const s of L) { const [n, w, h, d, path, zoom] = s.split('|'), t = Date.now(), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +d, isMobile: +w < 600, hasTouch: +w < 600 }); p.setDefaultTimeout(25000); const E = []; p.on('pageerror', e => E.push('PAGE ' + e.message.slice(0, 200))); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GL Driver/i.test(m.text()) && E.push(m.text().slice(0, 160)));
  await p.goto(`http://127.0.0.1:${port}/${path}`); await p.waitForFunction(() => window.atlasMetrics?.ready, null, { timeout: 25000 }).catch(() => E.push('not ready')); await p.waitForTimeout(3200);
  if (zoom) { const [x, y, k] = zoom.split(',').map(Number); await p.mouse.move(x, y); for (let i = 0; i < k; i++) { await p.mouse.wheel(0, -240); await p.waitForTimeout(60); } await p.waitForTimeout(1500); }
  await p.screenshot({ path: `${out}-${n}.png` }); console.log(n, ((Date.now() - t) / 1000).toFixed(1) + 's', JSON.stringify(await p.evaluate(() => window.atlasMetrics)).slice(0, 260), E.length ? E.slice(0, 4) : ''); await p.close(); }
await b.close();
