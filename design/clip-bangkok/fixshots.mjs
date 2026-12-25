// node fixshots.mjs <port> <out prefix> <view,…> : the same camera in different states of the demo site
import { createRequire } from 'node:module'; const { chromium } = createRequire('/home/user/Astracode/astracode/')('playwright');
const [port, out, views, dpr = '1.5'] = process.argv.slice(2), b = await chromium.launch({ headless: false, channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'] });
const T = { river: 960, siam: 960, dusk: +(process.env.DUSK || 1055), night: 1200 };
for (const v of views.split(',')) { const t0 = Date.now(), p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: +dpr, reducedMotion: 'reduce' }); p.setDefaultTimeout(40000); const E = []; p.on('pageerror', e => E.push('PAGE ' + e.message.slice(0, 160)));
  await p.goto(`http://127.0.0.1:${port}/?t=${T[v]}&still=1&dpr=${dpr}`); const ready = async () => { await p.waitForTimeout(400); await p.waitForFunction(() => window.atlasMetrics?.ready && document.fonts.status === 'loaded', null, { timeout: 40000 }).catch(() => E.push('not ready')); await p.waitForTimeout(500); }; await ready();
  const zoom = async (x, y, k) => { await p.mouse.move(x, y); await p.mouse.wheel(0, -k * 420); await p.waitForTimeout(300); await ready(); };
  if (v === 'river') { for (const button of ['right', 'left']) { if (button === 'left') await p.keyboard.down('Shift'); await p.mouse.move(152, 565); await p.mouse.down({ button }); await p.mouse.move(720, 471); await p.mouse.up({ button }); if (button === 'left') await p.keyboard.up('Shift'); } await zoom(720, 471, 1); }
  if (v === 'siam') { await zoom(675, 470, 2.55); await zoom(730, 510, 2); }
  await p.mouse.move(720, 40); await p.waitForTimeout(300); await p.screenshot({ path: `${out}-${v}.png` }); console.log(port, v, ((Date.now() - t0) / 1000).toFixed(1) + 's', E.join(' | ')); await p.close(); }
await b.close();
