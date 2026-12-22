// ทดลองบน Windows จริง: หน้าต่างลอยที่ไม่รับโฟกัสแบบไหนรับคลิกได้ และคลิกแล้วโปรแกรมข้างหลังยังอยู่หน้าสุดไหม · พิมพ์ผลเป็นบรรทัด CLICKS
const { app, BrowserWindow } = require('electron'), { spawn } = require('child_process'), { makeHost } = require('../../screenhost');
const wait = ms => new Promise(r => setTimeout(r, ms)), HTML = 'data:text/html,' + encodeURIComponent('<body style="margin:0;background:#0a0" onpointerdown="window.d=(window.d||0)+1" onclick="window.c=(window.c||0)+1">x</body>');
app.whenReady().then(async () => {
  const host = makeHost({ spawn }); await host.start(); const back = new BrowserWindow({ x: 500, y: 300, width: 300, height: 200 }); await back.loadURL('data:text/html,back'); back.focus(); await wait(500);
  const typed = async w => { w.setFocusable(true); w.show(); w.focus(); await wait(200); w.setFocusable(false); back.focus(); await wait(200); }, through = async w => { w.setIgnoreMouseEvents(true); await wait(120); w.setIgnoreMouseEvents(false); await wait(120); }, noop = async () => {};
  for (const [name, o, steps] of [
    ['transparent nofocus', { transparent: true, focusable: false }, noop], ['transparent nofocus through', { transparent: true, focusable: false }, through], ['transparent nofocus typed', { transparent: true, focusable: false }, typed],
    ['transparent nofocus typed through', { transparent: true, focusable: false }, async w => { await typed(w); await through(w); }], ['transparent focusable', { transparent: true }, noop], ['transparent focusable typed', { transparent: true }, typed], ['transparent focusable then off', { transparent: true }, async w => w.setFocusable(false)],
    ['opaque nofocus', { focusable: false }, noop], ['opaque nofocus typed through', { focusable: false }, async w => { await typed(w); await through(w); }],
  ]) {
    const w = new BrowserWindow({ x: 60, y: 60, width: 200, height: 120, show: false, frame: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, resizable: false, webPreferences: { sandbox: true }, ...o });
    w.setAlwaysOnTop(true, 'screen-saver'); await w.loadURL(HTML); w.showInactive(); w.setContentProtection(true); await wait(300); await steps(w); back.focus(); await wait(200); const was = await host.fg();
    const at = await host.at(160, 120); await host.call('click', 160, 120, 'l', 1); await wait(250); const n1 = await w.webContents.executeJavaScript('[window.d||0,window.c||0]'); await host.call('click', 160, 120, 'l', 1); await wait(250); const n2 = await w.webContents.executeJavaScript('[window.d||0,window.c||0]'), now = await host.fg();
    console.log(`CLICKS ${name.padEnd(36)} first ${n1} second ${n2} · front ${was.id === now.id ? 'kept' : 'CHANGED to ' + now.title} · under pointer ${at?.app} "${at?.title}"`); w.destroy(); await wait(100);
  }
  host.close(); app.exit(0);
}).catch(e => { console.log('CLICKS error', e.stack); app.exit(1); });
