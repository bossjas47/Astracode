// ทดลองบน Windows จริง: หน้าต่างแบบไหนไม่ติดในภาพหน้าจอ (รันด้วย electron) · พิมพ์ผลเป็นบรรทัด PROTECT
const { app, BrowserWindow, screen, desktopCapturer, nativeImage } = require('electron'), { spawn } = require('child_process'), { makeHost } = require('../../screenhost');
const wait = ms => new Promise(r => setTimeout(r, ms));
app.whenReady().then(async () => {
  const host = makeHost({ spawn }), C = [];
  const mk = async (name, o, steps) => {
    const i = C.length, w = new BrowserWindow({ x: 20 + (i % 5) * 190, y: 20 + Math.floor(i / 5) * 140, width: 170, height: 120, show: false, frame: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, resizable: false, webPreferences: { sandbox: true }, ...o });
    C.push({ name, w }); await w.loadURL('data:text/html,<body style="margin:0;background:%23ff00ff">'); await steps(w);
  };
  await mk('plain', {}, w => w.showInactive());
  await mk('opaque before', {}, w => { w.setContentProtection(true); w.showInactive(); });
  await mk('opaque after', {}, w => { w.showInactive(); w.setContentProtection(true); });
  await mk('transparent before', { transparent: true }, w => { w.setContentProtection(true); w.showInactive(); });
  await mk('transparent after', { transparent: true }, w => { w.showInactive(); w.setContentProtection(true); });
  await mk('opaque nofocus before', { focusable: false }, w => { w.setContentProtection(true); w.showInactive(); });
  await mk('opaque then focusable', { focusable: false }, w => { w.setContentProtection(true); w.showInactive(); w.setFocusable(true); w.show(); });
  await mk('opaque then ignoremouse', {}, w => { w.setContentProtection(true); w.showInactive(); w.setIgnoreMouseEvents(true); w.setIgnoreMouseEvents(false); });
  await mk('transparent off/on after', { transparent: true }, async w => { w.showInactive(); await wait(300); w.setContentProtection(false); w.setContentProtection(true); });
  await mk('opaque hide/show', {}, async w => { w.setContentProtection(true); w.showInactive(); await wait(200); w.hide(); w.showInactive(); });
  await wait(1500);
  const s = await host.shot(1280, 95), a = nativeImage.createFromDataURL(s.image), d = screen.getPrimaryDisplay(), src = (await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: s.w, height: s.h } }))[0].thumbnail;
  const px = (im, b) => { const W = im.getSize().width, m = im.toBitmap(), k = s.w / d.size.width, x = Math.round((b.x + b.width / 2) * k), y = Math.round((b.y + b.height / 2) * k), i = (y * W + x) * 4; return m[i] > 200 && m[i + 1] < 90 && m[i + 2] > 200 ? 'VISIBLE' : 'hidden'; };
  for (const { name, w } of C) console.log(`PROTECT ${name.padEnd(28)} GDI ${px(a, w.getBounds())}  desktopCapturer ${px(src, w.getBounds())}`);
  console.log('PROTECT gpu', JSON.stringify(app.getGPUFeatureStatus().gpu_compositing)); host.close(); app.exit(0);
}).catch(e => { console.log('PROTECT error', e.stack); app.exit(1); });
