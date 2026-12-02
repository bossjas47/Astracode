// TikTok Auto (Beta) ฝั่งแอป Desktop: หน้าต่างเบราว์เซอร์แยกโปรไฟล์ต่อบัญชี (persist:tt-<id>) · คุมผ่าน Chrome DevTools Protocol
// ลูกค้าล็อกอินเองในหน้าต่างนั้น (คุกกี้อยู่ในเครื่องนี้เท่านั้น) · โพสต์ตามคิว/เวลาที่ตั้ง · ล้ม = ส่งรายงาน (ภาพหน้าจอ) ให้ Kyber แก้ขั้นตอน
const { BrowserWindow, Notification, dialog, powerSaveBlocker } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os'), { pathToFileURL } = require('url');
const TT = require('./tiktok');

function electronDriver(win) {
  const wc = win.webContents, dbg = wc.debugger;
  const cdp = async (m, p = {}) => { if (!dbg.isAttached()) dbg.attach('1.3'); return dbg.sendCommand(m, p); };
  const key = async (k, code, vk, mods = 0) => { for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: mods }); };
  return {
    goto: u => wc.loadURL(u).catch(() => {}), url: () => wc.getURL(),
    eval: (fn, ...args) => wc.executeJavaScript(`(${fn})(...${JSON.stringify(args)})`, true),
    click: async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
    insertText: t => cdp('Input.insertText', { text: t }),
    press: k => k === 'Enter' ? key('Enter', 'Enter', 13) : k === 'Backspace' ? key('Backspace', 'Backspace', 8) : key(k, k, 0),
    selectAll: () => wc.executeJavaScript("document.execCommand('selectAll')"),
    setFiles: async (sel, files) => { const { root } = await cdp('DOM.getDocument', { depth: -1, pierce: true }); const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector: sel }); if (!nodeId) throw new Error('ไม่เจอช่องเลือกไฟล์'); await cdp('DOM.setFileInputFiles', { nodeId, files }); },
    screenshot: async () => (await wc.capturePage()).resize({ width: 1000 }).toPNG(),
  };
}

// ดึงภาพ 3 จังหวะจากคลิป (15% / 50% / 85%) ด้วยหน้าต่างซ่อน · คืน data URL (jpeg กว้าง 512)
async function grabFrames(file) {
  const html = path.join(os.tmpdir(), 'kyber-tt-frames.html');
  fs.writeFileSync(html, '<!doctype html><video id=v muted preload=auto></video><canvas id=c></canvas>');
  const w = new BrowserWindow({ show: false, webPreferences: { offscreen: true, sandbox: true } });
  try {
    await w.loadFile(html);
    return await w.webContents.executeJavaScript(`(async (src) => { const v = document.getElementById('v'), c = document.getElementById('c'); v.src = src;
      await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error('เปิดคลิปไม่ได้')); setTimeout(() => no(new Error('เปิดคลิปช้าเกิน')), 20000); });
      const out = []; for (const f of [0.15, 0.5, 0.85]) { v.currentTime = Math.max(0, (v.duration || 1) * f); await new Promise(r => { v.onseeked = r; setTimeout(r, 4000); });
        const k = 512 / (v.videoWidth || 512); c.width = 512; c.height = Math.round((v.videoHeight || 512) * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); out.push(c.toDataURL('image/jpeg', 0.7)); }
      return out; })(${JSON.stringify(pathToFileURL(file).href)})`, true);
  } finally { w.destroy(); }
}

function register({ h, getSettings, SITE, userData, getMain, appVersion }) {
  const store = TT.makeStore(path.join(userData, 'tiktok.json'));
  const wins = new Map(); let timer = null, busy = false, flow = TT.FLOW, flowAt = 0, psb = null;
  const api = (p, init = {}) => fetch(SITE + p, { ...init, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + getSettings().key, ...(init.headers || {}) } });
  const emit = d => { const m = getMain(); if (m && !m.isDestroyed()) m.webContents.send('desk:ttEv', d); };
  const log = (acc, text, kind = 'info') => { store.set(s => { s.log.unshift({ at: Date.now(), acc: acc?.label || '', text: String(text).slice(0, 300), kind }); s.log = s.log.slice(0, 300); }); emit({ type: 'log' }); };
  const winOf = (acc, show = false) => {
    let w = wins.get(acc.id);
    if (!w || w.isDestroyed()) { w = new BrowserWindow({ width: 1280, height: 900, show, title: 'TikTok · ' + acc.label, autoHideMenuBar: true, webPreferences: { partition: 'persist:tt-' + acc.id, contextIsolation: true, sandbox: true } }); w.on('close', e => { if (!quitting) { e.preventDefault(); w.hide(); } }); wins.set(acc.id, w); }
    if (show) { w.show(); w.focus(); }
    return w;
  };
  let quitting = false; require('electron').app.on('before-quit', () => { quitting = true; });
  const allowed = async () => { try { const r = await api('/v1/tiktok/allowed'); return r.ok && (await r.json()).ok; } catch { return false; } };
  const loadFlow = async () => { if (Date.now() - flowAt < 30 * 60e3) return flow; flowAt = Date.now(); try { const r = await api('/v1/tiktok/flow'); if (r.ok) { const f = (await r.json()).flow || {}; flow = { ...TT.FLOW, ...f, limits: { ...TT.FLOW.limits, ...(f.limits || {}) } }; } } catch { /* ใช้ค่าเดิม */ } return flow; };
  const visionModels = async () => { try { const d = await (await api('/v1/models')).json(); return (d.data || []).filter(m => m.vision).sort((a, b) => (a.cost || 9e9) - (b.cost || 9e9)); } catch { return []; } };
  // แคปชัน: ตัวที่ลูกค้าเลือก > Gemini 3.8 Flash > อ่านรูปได้ถูกสุด · AI ช่วยดูหน้าจอ: ตัวที่เลือก > Gemini 4 Hydrogen > ถูกสุด
  const pickModel = async (want, prefer) => { const v = await visionModels(); return (v.find(m => m.id === want) || v.find(m => prefer.test(m.id)) || v[0])?.id || null; };
  const report = async (acc, e, w) => { let shot = null; try { shot = (await electronDriver(w).screenshot()).toString('base64'); } catch { /* ไม่มีภาพ */ } api('/v1/tiktok/report', { method: 'POST', body: JSON.stringify({ step: e.step || 'unknown', msg: e.message, url: w?.webContents.getURL() || '', shot, app: appVersion, flow: flow.version || 0 }) }).catch(() => {}); };

  async function postOne(acc, file) {
    const s = store.get(), name = path.basename(file), w = winOf(acc, false);
    log(acc, `เตรียมคลิป ${name}`);
    let cap = { product: '', caption: '' };
    const side = (() => { try { return fs.readFileSync(file + '.caption.txt', 'utf8').trim(); } catch { return ''; } })(); // คลิปที่ส่งมาจาก Kyber Harness มีแคปชันที่ AI ตัดคลิปเขียนไว้แล้ว
    if (side) { cap.caption = side.slice(0, 2200); log(acc, 'ใช้แคปชันจาก Kyber Harness'); } else
    try {
      const model = await pickModel(acc.captionModel, /^gemini-3\.8-flash$/); if (!model) throw new Error('ไม่มีโมเดลอ่านรูปในแพลน');
      cap = await TT.aiCaption({ post: b => api('/v1/chat/completions', { method: 'POST', body: JSON.stringify(b) }), model, frames: await grabFrames(file), products: acc.products || [], fileName: name, style: acc.style || '' });
      log(acc, `AI: ${cap.product ? 'สินค้า "' + cap.product + '"' : 'ไม่แน่ใจสินค้า (โพสต์ไม่ปักตะกร้า)'}`);
    } catch (e) { log(acc, 'AI เขียนแคปชันไม่ได้: ' + e.message + ' · ใช้แคปชันพื้นฐาน', 'warn'); cap.caption = acc.fallbackCaption || name.replace(TT.VIDEO_RE, ''); }
    const assistModel = acc.assistOff ? null : await pickModel(acc.assistModel, /^gemini-4-hydrogen$/);
    const assist = assistModel ? TT.makeScreenAssist({ post: b => api('/v1/chat/completions', { method: 'POST', body: JSON.stringify(b) }), model: assistModel }) : null;
    const learned = { ...(store.get().learned || {}) };
    const run = TT.makeFlowRunner(electronDriver(w), await loadFlow(), { log: st => emit({ type: 'step', acc: acc.id, step: st }), assist, learned,
      onAssist: a => log(acc, `AI ช่วยดูหน้าจอ (${a.key}): ${a.action}${a.text ? ' "' + a.text + '"' : ''}${a.why ? ' · ' + a.why : ''}`),
      onLearn: (key, c) => { store.set(x => { (x.learned ||= {})[key] = [c]; }); api('/v1/tiktok/report', { method: 'POST', body: JSON.stringify({ step: 'learned:' + key, msg: 'AI แก้ผ่านด้วย ' + JSON.stringify(c), app: appVersion, flow: flow.version || 0 }) }).catch(() => {}); } });
    try {
      await run.post({ file, caption: cap.caption, product: cap.product || null });
      store.set(x => { (x.posted[acc.id] ||= []).push(name); const a = x.accounts.find(y => y.id === acc.id); (a.history ||= []).push({ at: Date.now(), ok: true, file: name, product: cap.product }); a.history = a.history.slice(-200); a.nextAt = Date.now() + TT.nextGap(a.settings); });
      log(acc, `✅ โพสต์ ${name} แล้ว${cap.product ? ' · ปักตะกร้า ' + cap.product : ''}`, 'ok');
    } catch (e) {
      const pause = e.captcha ? 'captcha' : e.loggedOut ? 'login' : null;
      store.set(x => { const a = x.accounts.find(y => y.id === acc.id); (a.history ||= []).push({ at: Date.now(), ok: false, file: name, step: e.step, msg: e.message }); a.history = a.history.slice(-200); if (pause) a.paused = pause; a.nextAt = Date.now() + 15 * 60e3; if (e.productMissing) (x.posted[acc.id] ||= []).push(name); });
      log(acc, `❌ ${name}: ${e.captcha ? 'TikTok ขอยืนยันตัวตน (CAPTCHA) หยุดบัญชีนี้ไว้ เปิดหน้าต่างแล้วกดผ่านเอง จากนั้นกด "ทำต่อ"' : e.loggedOut ? 'บัญชีหลุดล็อกอิน กด "ล็อกอิน" ใหม่' : e.message}`, 'bad');
      if (pause) { try { new Notification({ title: 'TikTok Auto หยุดบัญชี ' + acc.label, body: pause === 'captcha' ? 'TikTok ขอยืนยันตัวตน เปิดแอปแล้วกดผ่านเอง' : 'บัญชีหลุดล็อกอิน' }).show(); } catch { /* */ } winOf(acc, true); }
      if (!pause) report(acc, e, w);
    }
  }

  async function tick() {
    if (busy) return; const s = store.get(); if (!s.running || !s.consent) return;
    const acc = TT.dueAccount(s); if (!acc) return;
    const file = TT.pendingVideos(acc, s.posted)[0];
    if (!file) { if (!acc.emptyNoted) { store.set(x => { x.accounts.find(y => y.id === acc.id).emptyNoted = true; }); log(acc, 'คลิปในโฟลเดอร์โพสต์ครบแล้ว รอคลิปใหม่'); } return; }
    busy = true; emit({ type: 'busy', acc: acc.id });
    try { if (!await allowed()) { store.set(x => { x.running = false; }); log(null, 'TikTok Auto ใช้ได้กับแพลนที่ชำระเงินเท่านั้น หยุดการทำงานแล้ว', 'bad'); return; } await postOne(acc, file); }
    finally { busy = false; emit({ type: 'idle' }); }
  }
  const startLoop = () => { if (!timer) timer = setInterval(() => tick().catch(e => log(null, 'ผิดพลาด: ' + e.message, 'bad')), 30e3); if (psb == null) psb = powerSaveBlocker.start('prevent-app-suspension'); };
  const stopLoop = () => { clearInterval(timer); timer = null; if (psb != null) { powerSaveBlocker.stop(psb); psb = null; } };
  if (store.get().running && store.get().consent) startLoop();

  const pub = () => { const s = store.get(); return { consent: s.consent, running: !!s.running, busy, accounts: s.accounts.map(a => ({ ...a, pending: TT.pendingVideos(a, s.posted).length, today: (a.history || []).filter(x => x.ok && new Date(x.at).toDateString() === new Date().toDateString()).length, settings: { ...TT.DEFAULTS, ...a.settings } })), log: s.log.slice(0, 100) }; };
  h('desk:ttState', async () => ({ ...pub(), allowed: await allowed() }));
  h('desk:ttModels', async () => (await visionModels()).map(m => ({ id: m.id, multiplier: m.multiplier })));
  h('desk:ttConsent', () => { store.set(s => { s.consent = true; }); return pub(); });
  h('desk:ttAddAccount', (e, label) => { const id = Math.random().toString(36).slice(2, 10); store.set(s => { s.accounts.push({ id, label: String(label || 'บัญชี ' + (s.accounts.length + 1)).slice(0, 40), folder: '', products: [], settings: {}, history: [] }); }); const acc = store.get().accounts.find(a => a.id === id); winOf(acc, true).loadURL(TT.FLOW.loginUrl); return pub(); });
  h('desk:ttLogin', (e, id) => { const acc = store.get().accounts.find(a => a.id === id); if (!acc) throw new Error('ไม่พบบัญชี'); winOf(acc, true).loadURL(flow.loginUrl || TT.FLOW.loginUrl); return true; });
  h('desk:ttShow', (e, id) => { const acc = store.get().accounts.find(a => a.id === id); if (acc) winOf(acc, true); return true; });
  h('desk:ttPickFolder', async (e, id) => { const r = await dialog.showOpenDialog({ properties: ['openDirectory'], title: 'เลือกโฟลเดอร์คลิปของบัญชีนี้' }); if (r.canceled || !r.filePaths[0]) return pub(); store.set(s => { const a = s.accounts.find(x => x.id === id); if (a) { a.folder = r.filePaths[0]; a.emptyNoted = false; } }); return pub(); });
  h('desk:ttUpdate', (e, id, patch = {}) => { store.set(s => { const a = s.accounts.find(x => x.id === id); if (!a) return; if (Array.isArray(patch.products)) a.products = patch.products.map(x => String(x).trim()).filter(Boolean).slice(0, 300); if (typeof patch.style === 'string') a.style = patch.style.slice(0, 500); if (typeof patch.label === 'string') a.label = patch.label.slice(0, 40); if (typeof patch.captionModel === 'string') a.captionModel = patch.captionModel.slice(0, 80); if (typeof patch.assistModel === 'string') a.assistModel = patch.assistModel.slice(0, 80); if (typeof patch.assistOff === 'boolean') a.assistOff = patch.assistOff; if (patch.settings) a.settings = { ...a.settings, ...Object.fromEntries(Object.entries(patch.settings).filter(([k]) => ['perDay', 'gapMin', 'from', 'to'].includes(k))) }; if (patch.resume) { a.paused = null; a.nextAt = 0; a.emptyNoted = false; } }); return pub(); });
  h('desk:ttImport', (e, id, name, data, caption) => { // คลิปจาก Kyber Harness (AI ตัดคลิป) → โฟลเดอร์ของบัญชี + แคปชันคู่กัน
    const acc = store.get().accounts.find(a => a.id === id); if (!acc?.folder) throw new Error('บัญชีนี้ยังไม่ได้เลือกโฟลเดอร์คลิป');
    const base = path.basename(String(name || 'clip.mp4')).replace(/[^\w.\-ก-๙ ]/g, '_'); if (!TT.VIDEO_RE.test(base)) throw new Error('รองรับเฉพาะไฟล์วิดีโอ');
    const buf = Buffer.from(data); if (!buf.length || buf.length > 300e6) throw new Error('ไฟล์ไม่ถูกต้อง');
    const out = path.join(acc.folder, base); fs.writeFileSync(out, buf); if (caption) fs.writeFileSync(out + '.caption.txt', String(caption).slice(0, 2200));
    return pub();
  });
  h('desk:ttRemove', (e, id) => { wins.get(id)?.destroy(); wins.delete(id); store.set(s => { s.accounts = s.accounts.filter(a => a.id !== id); delete s.posted[id]; }); return pub(); });
  h('desk:ttRun', async (e, on) => { if (on && !store.get().consent) throw new Error('ต้องยอมรับเงื่อนไขก่อน'); if (on && !await allowed()) throw new Error('TikTok Auto ใช้ได้กับแพลนที่ชำระเงินเท่านั้น'); store.set(s => { s.running = !!on; }); if (on) { startLoop(); tick().catch(() => {}); } else stopLoop(); log(null, on ? 'เริ่มทำงาน' : 'หยุดทำงาน'); return pub(); });
  h('desk:ttNow', async (e, id) => { if (!await allowed()) throw new Error('TikTok Auto ใช้ได้กับแพลนที่ชำระเงินเท่านั้น'); const s = store.get(), acc = s.accounts.find(a => a.id === id); if (!acc) throw new Error('ไม่พบบัญชี'); if (busy) throw new Error('กำลังโพสต์อีกคลิปอยู่'); const file = TT.pendingVideos(acc, s.posted)[0]; if (!file) throw new Error('ไม่มีคลิปใหม่ในโฟลเดอร์'); busy = true; try { await postOne(acc, file); } finally { busy = false; } return pub(); });
}

module.exports = { register, electronDriver, grabFrames };
