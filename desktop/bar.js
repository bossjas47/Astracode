// แถบสั่งงานลอย: กล่องเล็กอยู่บนสุดของจอ พิมพ์หรือกดค้างพูดสั่ง AI เห็นว่า AI ทำอะไรอยู่ กดหยุด และกดอนุญาตเรื่องสำคัญได้
// หน้าเป็นไฟล์ในแอป (bar.html) ไม่ใช่เว็บ · ไม่ติดในภาพหน้าจอ (AI มองไม่เห็น) · ตอน AI ขยับเมาส์ กล่องปล่อยคลิกทะลุ AI จึงกดปุ่มอนุญาตเองไม่ได้
const path = require('path');
const W = 460, MIN_H = 60, MAX_H = 460, GAP = 18;
// กลางขอบล่างของจอ หรือที่ผู้ใช้ลากไว้ · อยู่ในจอเสมอ (จอที่เคยใช้ถูกถอดออก)
function barBounds(area, h, pos = null) {
  const hh = Math.max(MIN_H, Math.min(MAX_H, Math.round(+h || MIN_H))), w = Math.min(W, area.width);
  const bottom = pos && isFinite(pos.b) ? pos.b : area.y + area.height - GAP, left = pos && isFinite(pos.x) ? pos.x : area.x + (area.width - w) / 2;
  const x = Math.round(Math.min(area.x + area.width - w, Math.max(area.x, left))), y = Math.round(Math.min(area.y + area.height - hh, Math.max(area.y, bottom - hh)));
  return { x, y, width: w, height: hh };
}
// โมเดลของแถบ: ต้องอ่านภาพได้ · อัตโนมัติ = ตัวแรกในรายการนี้ที่บัญชีใช้ได้ (วัดจากงานจริงบน Windows) ไม่มีเลย = ตัวที่อ่านภาพได้และหักลิมิตน้อยสุด
const PREFER = [/gpt-6\.1-terra/i, /haiku-5\.5/i, /gpt-6-luna/i, /sonnet-5\.5/i];
const barModels = (ms = []) => ms.filter(m => m.vision && !/image|embed/i.test(m.owned_by || '') && !/image|embed|video|tts|whisper/i.test(m.id)).sort((a, b) => (a.multiplier ?? 1) - (b.multiplier ?? 1) || (a.cost ?? 0) - (b.cost ?? 0)).slice(0, 16);
function pickBar(ms = []) { const ok = barModels(ms), up = ok.filter(m => m.ok == null || m.ok >= 90); for (const re of PREFER) { const m = up.find(x => re.test(x.id)); if (m) return m.id; } return (up[0] || ok[0])?.id || null; }
// Windows รับคำสั่ง "ไม่ติดในภาพหน้าจอ" เฉพาะหน้าต่างที่แสดงอยู่แล้ว (วัดจริงด้วย test/win/protect.probe.js): ต้องสั่งใหม่ทุกครั้งที่แสดง
const hideFromShots = w => { const on = () => { if (!w.isDestroyed()) { w.setContentProtection?.(false); w.setContentProtection?.(true); } }; on(); w.on('show', on); };
// เลขหน้าต่างในแบบเดียวกับที่ตัวช่วย (screenhost.js) ตอบ · ใช้เฉพาะ Windows
const winId = w => { try { const b = w.getNativeWindowHandle(); return String(b.length >= 8 ? b.readBigInt64LE(0) : b.readInt32LE(0)); } catch { return ''; } };
function makeBar({ BrowserWindow, screen, ipcMain, host = null, idOf = process.platform === 'win32' ? winId : () => '', getPos = () => null, setPos = () => {}, prefs = async () => ({}), on = {} }) {
  let win = null, ready = null, ask = null, keys = false, prev = null, height = MIN_H, moving = null, passing = 0, hid = false;
  let st = { phase: 'idle', line: ['', ''], answer: '', ask: null, question: null };
  let queue = Promise.resolve(), lang = 'en';
  const live = () => win && !win.isDestroyed(), send = (ch, d) => { if (live()) win.webContents.send(ch, d); };
  // โปรแกรมอื่นที่ตั้งอยู่บนสุดเหมือนกันบังปุ่มหยุด/อนุญาตได้: ยกแถบขึ้นบนสุดระหว่างทำงาน
  let raised = 0; const raise = now => { if (!live() || !win.isVisible() || (!now && Date.now() - raised < 400)) return; raised = Date.now(); win.moveTop?.(); };
  const set = d => { st = { ...st, ...d }; send('bar:state', st); if (st.phase === 'work') raise(); };
  const place = () => { if (!live()) return; const b = barBounds(screen.getPrimaryDisplay().workArea, height, getPos()); moving = Date.now(); win.setBounds(b); };
  const open = () => {
    if (live()) return ready;
    height = MIN_H; const w = win = new BrowserWindow({ ...barBounds(screen.getPrimaryDisplay().workArea, height, getPos()), show: false, frame: false, transparent: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, focusable: false, title: 'Kyber',
      webPreferences: { preload: path.join(__dirname, 'preload-bar.js'), partition: 'kyber-bar', sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    w.setAlwaysOnTop(true, 'screen-saver'); hideFromShots(w); w.setVisibleOnAllWorkspaces?.(true);
    // ไมค์ใช้ได้เฉพาะหน้านี้ และเฉพาะเสียง · สิทธิ์อื่นปิดหมด
    w.webContents.session.setPermissionRequestHandler((wc, p, cb, d) => cb(wc === w.webContents && p === 'media' && !(d?.mediaTypes || []).includes('video')));
    w.webContents.session.setPermissionCheckHandler?.((wc, p) => p === 'media' && (!wc || wc === w.webContents));
    w.webContents.on('will-navigate', e => e.preventDefault()); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.on('moved', () => { if (Date.now() - moving < 300) return; const b = w.getBounds(); setPos({ x: b.x, b: b.y + b.height }); });
    w.on('blur', async () => { if (!keys || win !== w) return; keys = false; prev = null; const f = await host?.()?.fg().catch(() => null); if (keys || win !== w || w.isDestroyed()) return; relax(); if (f?.id && f.id !== '0') host().front(f.id).catch(() => {}); }); // ผู้ใช้คลิกโปรแกรมอื่น: โปรแกรมนั้นต้องยังอยู่หน้าสุด
    w.on('closed', () => { if (win !== w) return; win = ready = null; keys = false; answer('no'); });
    return ready = Promise.all([w.loadFile(path.join(__dirname, 'bar.html')), prefs().catch(() => ({}))]).then(([, p]) => { lang = p?.lang === 'th' ? 'th' : 'en'; send('bar:prefs', p); send('bar:state', st); });
  };
  const show = async () => { await open(); hid = false; if (live() && !win.isVisible()) win.showInactive(); };
  // รับคีย์บอร์ดเฉพาะตอนผู้ใช้จะพิมพ์ · จำโปรแกรมที่ใช้อยู่ไว้คืนให้ตอนส่งคำสั่ง
  const typing = async () => {
    await show(); if (!live() || keys) { if (live()) { win.focus(); send('bar:focus'); await inFront(); } return; }
    prev = await host?.()?.fg().catch(() => null) || null; if (!live()) return;
    keys = true; win.setFocusable(true); win.setSkipTaskbar(true); win.show(); win.focus(); win.webContents.focus(); send('bar:focus');
    await inFront();
  };
  // Windows ปฏิเสธการขึ้นหน้าสุดได้โดยไม่บอก: แถบดูเหมือนพร้อมพิมพ์ แต่ตัวหนังสือไปลงโปรแกรมที่เปิดอยู่ข้างหลัง → ถามระบบว่าใครอยู่หน้าสุดจริง ไม่ใช่แถบก็ให้ตัวช่วยดันขึ้น
  const inFront = async () => {
    const w = win, h = host?.(), id = idOf(w); if (!h || !id) return;
    for (let i = 0; i < 4; i++) {
      const f = await h.fg().catch(() => null); if (!f?.id || f.id === id || win !== w || w.isDestroyed() || !keys) return;
      await h.front(id).catch(() => {}); if (win !== w || w.isDestroyed() || !keys) return;
      w.focus(); w.webContents.focus(); send('bar:focus'); await new Promise(ok => setTimeout(ok, 40));
    }
  };
  function relax() { keys = false; if (live()) { win.setFocusable(false); win.setAlwaysOnTop(true, 'screen-saver'); } }
  // setFocusable(false) ของ Electron บน Windows ดันหน้าต่างถัดไป (เช่นแถบงาน) ขึ้นมาหน้าสุด: ต้องคืนโปรแกรมเดิมหลังจากนั้นเสมอ
  const letGo = async () => { if (!keys || !live()) return; const p = prev; prev = null; relax(); if (p?.id && p.id !== '0') await host?.()?.front(p.id).catch(() => {}); };
  function answer(v) { const a = ask; if (!a) return false; ask = null; set({ ask: null, phase: st.phase === 'ask' ? 'work' : st.phase }); a(v); return true; }
  // q: { title, what, text, all } → 'yes' | 'all' | 'no' · signal ยกเลิก = 'no'
  // ถามทีละข้อ: ทีม AI หลายตัวขอพร้อมกันได้
  const askUser = (q, signal) => { const p = queue.then(() => askOne(q, signal)); queue = p.catch(() => {}); return p; };
  const askOne = async (q, signal) => {
    if (signal?.aborted) return 'no'; await show(); if (!live()) return 'no'; raise(true);
    return new Promise(ok => { ask = ok; signal?.addEventListener('abort', () => { if (ask === ok) answer('no'); }, { once: true }); set({ phase: 'ask', ask: { kind: q.kind, what: q.what, en: q.en || '', text: q.text || '', all: !!q.all, at: Date.now() } }); });
  };
  const close = () => { answer('no'); const w = win; win = ready = null; keys = false; prev = null; if (w && !w.isDestroyed()) w.destroy(); };
  const mine = (ch, fn) => ipcMain.handle(ch, (e, ...a) => { if (!live() || e.sender !== win.webContents || e.senderFrame !== win.webContents.mainFrame) throw new Error('ไม่อนุญาต'); return fn(...a); });
  mine('bar:size', h => { const n = Math.max(MIN_H, Math.min(MAX_H, Math.round(+h || 0))); if (n !== height) { height = n; place(); } return true; });
  mine('bar:type', () => typing());
  mine('bar:send', async t => { t = String(t || '').trim().slice(0, 8000); if (!t) return false; await letGo(); on.send?.(t); return true; });
  mine('bar:stop', () => { answer('no'); on.stop?.(); return true; });
  // กดอนุญาตได้หลังกล่องขึ้นอย่างน้อย 400 ms: กันคลิกที่ผู้ใช้กำลังกดอย่างอื่นอยู่พอดี
  mine('bar:answer', (v, at) => st.ask && +at === st.ask.at && Date.now() - st.ask.at > 400 && passing === 0 && (v !== 'all' || st.ask.all) ? answer(['yes', 'all'].includes(v) ? v : 'no') : false);
  mine('bar:close', async () => { if (st.phase === 'work' || st.phase === 'ask') return false; await letGo(); close(); on.close?.(); return true; });
  mine('bar:new', () => { on.fresh?.(); set({ phase: 'idle', answer: '', line: ['', ''], question: null }); return true; });
  mine('bar:app', () => { on.app?.(); return true; });
  mine('bar:voice', async wav => { try { return { text: String(await on.voice?.(String(wav || '')) || '') }; } catch (x) { return { error: String(x.message || x).slice(0, 200) }; } });
  return {
    show, typing, letGo, close, set, ask: askUser, visible: () => !!live() && win.isVisible(), busyTyping: () => keys, state: () => st, window: () => win,
    // AI กำลังขยับเมาส์: ปล่อยคลิกทะลุกล่องลงไปถึงโปรแกรมข้างล่าง
    through: v => { passing = Math.max(0, passing + (v ? 1 : -1)); if (live()) win.setIgnoreMouseEvents(passing > 0); },
    // จุดที่ AI จะกดอยู่ใต้แถบพอดี: ซ่อนแถบชั่วครู่ (การปล่อยคลิกทะลุอย่างเดียวไม่พอบน Windows และตัวตรวจจะเห็นแถบแทนปุ่มจริง) · dodge(null) = กลับมา
    dodge: pts => {
      if (!pts) { if (hid && live()) { hid = false; win.showInactive(); raise(true); } return; }
      if (!live() || !win.isVisible()) return; const b = win.getBounds(), on = ([x, y]) => x > b.x - 6 && x < b.x + b.width + 6 && y > b.y - 6 && y < b.y + b.height + 6;
      if (pts.some(on)) { hid = true; win.hide(); }
    },
    talk: v => send('bar:talk', !!v), deny: () => answer('no'), lang: () => lang,
  };
}
module.exports = { makeBar, hideFromShots, barBounds, barModels, pickBar };
