// AstraCode Desktop: เปิดเว็บ AstraCode ตัวจริงในหน้าต่างแอป + สะพานให้เว็บทำงานกับไฟล์ คำสั่ง และ MCP ในเครื่อง
const { app, BrowserWindow, ipcMain, dialog, shell, Notification, Menu, Tray, nativeImage, clipboard, desktopCapturer, screen, globalShortcut, powerSaveBlocker, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const { localTool, runCmd, isDanger, isServer, portOf } = require('./tools');
const { execFile, spawn } = require('child_process');
const { scanFolder, writeRel, removeRel, renameRel, grepRel, editRel } = require('./localfs');
const { startMcp, describe: mcpLine } = require('./mcp');
const { uiaText, pickEyes, describeScreen } = require('./eyes');
const { createBrowsers, TERMS: BROWSE_TERMS } = require('./browse');
const overlay = require('./overlay').makeOverlay({ BrowserWindow, screen }); // เมาส์ของ AI ลอยทับจอจริง แยกสีต่อ agent
const { makeHost } = require('./screenhost'), { makeHands } = require('./hands'), { makeBar, pickBar, barModels } = require('./bar'), { KINDS } = require('./guard');
const { CONNECTORS_TOOL, makeHub } = require('./hub');
const { MAKE_PLUGIN_TOOL, normalizePlugin, pluginSummary } = require('./plugmake');
const { ROBLOX_TOOL, ROBLOX_RE, startBridge, robloxTool, installPlugin, refreshPlugin, pluginDir, newToken } = require('./roblox');
const { runAgent, newWatch } = require('./agent'), { doubtText } = require('./outside');
const { OFFICE_TOOLS, makeDocument, readDocument } = require('./office');
const CLIP = (() => { try { const c = require('./clip'); let bin = null; try { bin = require('ffmpeg-static'); } catch {} if (bin) c.setFfmpeg(String(bin).replace('app.asar', 'app.asar.unpacked')); return bin ? c : null; } catch { return null; } })(); // AI ตัดคลิปบนคอมลูกค้า (ffmpeg แนบมากับแอป) ไม่ต้องอัปโหลด ไม่กินเครื่องเซิร์ฟเวอร์
const { setupTool, SETUP_TOOLS } = require('./setuptools');
const { skillsFor, skillIndex, VISUAL_RE, makeVisualReviewer, builtinSkills, pickHelper, pickStrong, THREE_RE, THREE_SKILL, ROBLOX_SKILL, memoryRead, memoryBlock, memoryLearn, makeAdvisor } = require('./skills');
const { parseSwarm, runSwarm } = require('./swarm');
const { createDexJobs } = require('./dexjobs'), { sweepLanes } = require('./lanes'), { createAccounts } = require('./accounts'), { createCliRuns } = require('./cliruns');
const { QUICK_KEYS, quickKey, quickBounds, canBorrowClipboard, cleanSelection } = require('./quick');
const { oldRules, SUB_ROLE, LAYOUT_PROBE, projectMap, makeReviewer, makeChecker, AGENT_TOOLS, ASK_TOOL, READ_ONLY, SUB_TOOLS, Workspace, agentSystem, layered, projectRules, projectHooks, projectCommands, cleanPlugin, wantsAndroid, toolsFor, toolFit, orderOf, rulesText } = require('./agenttools'), { promptSync } = require('./promptsync');

const SITE = 'https://kyber.hypatir.dev', OLD_SITE = 'https://astracode.panderx.xyz'; // ย้ายโดเมน 25 พ.ย. 2569 · โดเมนเดิมยังรับ /api และ /v1 ตลอด
// โดเมนที่เชื่อถือ (ช่วงย้ายแบรนด์เป็น Kyber): หน้าจากโดเมนเหล่านี้เท่านั้นที่เรียกสะพานไฟล์/คำสั่งได้ · แอปยังเปิดโดเมนเดิม (SITE) เป็นหลัก
const SITES = [SITE, OLD_SITE]; // เชื่อถือทั้งโดเมนใหม่และเดิม (ช่วงย้าย: หน้าเดิมพาล็อกอินมาที่โดเมนใหม่)
// productName เปลี่ยนเป็น "Kyber Desktop": ใช้โฟลเดอร์ข้อมูลเดิม ("AstraCode Desktop") ถ้ามี ไม่งั้นผู้ใช้เดิมหลุดล็อกอินและการตั้งค่า (key, โฟลเดอร์ที่ผูก, ปลั๊กอิน) หาย
{ const old = path.join(app.getPath('appData'), 'AstraCode Desktop'); try { if (fs.existsSync(old)) app.setPath('userData', old); } catch { /* ใช้โฟลเดอร์ใหม่ */ } }
let settings, mcp = null;
const setFile = () => path.join(app.getPath('userData'), 'settings.json');
const load = () => { try { return JSON.parse(fs.readFileSync(setFile(), 'utf8')); } catch { return {}; } };
const save = () => fs.writeFileSync(setFile(), JSON.stringify(settings, null, 2));

// หน้าต่างแอป = เว็บ AstraCode ตัวจริง (แชต สตรีม ประวัติ ลิมิต เหมือนเว็บทุกอย่าง อัปเดตตามเว็บเอง)
const AUTH_HOSTS = /^(kyber\.hypatir\.dev|astracode\.panderx\.xyz|accounts\.google\.com|[\w-]+\.firebaseapp\.com|access\.line\.me|challenges\.cloudflare\.com)$/; // หน้าเว็บ + หน้าล็อกอินที่ต้องเปิดในหน้าต่างแอป
let web, tray = null, quitting = false;
// หน้าออฟไลน์: เน็ตหลุด/เว็บล่ม แทนจอขาว ลองใหม่เองทุก 10 วินาที
const OFFLINE = 'data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><meta charset="utf-8"><body style="margin:0;height:100vh;display:grid;place-items:center;background:#111;color:#ddd;font:15px system-ui,sans-serif;text-align:center"><div><h2 style="margin:0 0 8px">ต่ออินเทอร์เน็ตไม่ได้</h2><p style="color:#999;margin:0 0 16px">เช็กเน็ตแล้วลองใหม่ · แอปจะลองเองทุก 10 วินาที</p><button onclick="location.href='${SITE}/chat'" style="padding:10px 18px;border-radius:10px;border:0;background:#c25b3a;color:#fff;font:inherit;cursor:pointer">ลองใหม่</button><script>setTimeout(()=>location.href='${SITE}/chat',10000)</script></div>`);
function openWeb() {
  const b = settings.bounds || {};
  web = new BrowserWindow({ width: b.width || 1200, height: b.height || 820, x: b.x, y: b.y, title: 'Kyber', icon: path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'), backgroundColor: '#111111', autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload-web.js'), partition: 'persist:astra', contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  if (b.max) web.maximize();
  const keep = () => { if (!web.isMinimized()) settings.bounds = { ...(web.isMaximized() ? settings.bounds : web.getNormalBounds()), max: web.isMaximized() }; };
  web.on('resize', keep); web.on('move', keep);
  web.on('close', e => { keep(); save(); if (!quitting && tray) { e.preventDefault(); web.hide(); if (!settings.trayTold) { settings.trayTold = true; save(); tray.displayBalloon?.({ title: 'Kyber ยังทำงานอยู่', content: 'แอปย่ออยู่ที่ถาดมุมขวาล่าง คลิกขวาที่ไอคอน → ออก เพื่อปิดจริง' }); } } });
  const inApp = u => { try { const x = new URL(u); return x.protocol === 'https:' && AUTH_HOSTS.test(x.hostname) && !(SITES.includes(x.origin) && USER_CONTENT.test(x.pathname)); } catch { return false; } }; // หน้าเนื้อหาผู้ใช้เปิดในเบราว์เซอร์ภายนอก
  web.webContents.on('will-navigate', (e, u) => { if (!inApp(u) && !u.startsWith('data:text/html')) { e.preventDefault(); if (/^https?:\/\//.test(u)) shell.openExternal(u); } });
  web.webContents.setWindowOpenHandler(({ url }) => { if (inApp(url)) return { action: 'allow' }; if (/^https?:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; }); // ป๊อปอัปล็อกอิน Google ให้เปิดในแอป
  web.webContents.on('did-fail-load', (e, code, desc, url, main) => { if (main && code !== -3 && !url.startsWith('data:')) web.loadURL(OFFLINE); });
  // คลิกขวา: ตัด/คัดลอก/วาง (Electron ไม่มีเมนูนี้ให้เอง)
  web.webContents.on('context-menu', (e, p) => {
    const t = [];
    if (p.linkURL && /^https?:/.test(p.linkURL)) t.push({ label: 'เปิดลิงก์ในเบราว์เซอร์', click: () => shell.openExternal(p.linkURL) }, { label: 'คัดลอกลิงก์', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
    if (p.mediaType === 'image' && p.srcURL) t.push({ label: 'คัดลอกรูป', click: () => web.webContents.copyImageAt(p.x, p.y) }, { type: 'separator' });
    if (p.isEditable) t.push({ role: 'undo', label: 'ย้อนกลับ' }, { role: 'redo', label: 'ทำซ้ำ' }, { type: 'separator' }, { role: 'cut', label: 'ตัด', enabled: p.editFlags.canCut }, { role: 'copy', label: 'คัดลอก', enabled: p.editFlags.canCopy }, { role: 'paste', label: 'วาง', enabled: p.editFlags.canPaste }, { role: 'selectAll', label: 'เลือกทั้งหมด' });
    else if (p.selectionText) t.push({ role: 'copy', label: 'คัดลอก' });
    else t.push({ label: 'ย้อนกลับ', enabled: web.webContents.canGoBack(), click: () => web.webContents.goBack() }, { role: 'reload', label: 'รีเฟรช' });
    Menu.buildFromTemplate(t).popup({ window: web });
  });
  const first = !settings.siteMoved; // เปิดครั้งแรกหลังย้ายโดเมน: ผ่านหน้าเดิมด้วย ?handoff=1 เพื่อพาล็อกอินมาที่โดเมนใหม่ (cookie แยกตามโดเมน)
  // จำว่าย้ายแล้วเมื่อไปถึงโดเมนใหม่จริงเท่านั้น (ถ้าเว็บยังไม่เปิดย้าย หน้าเดิมแสดงตามปกติ แล้วรอบหน้าลองใหม่)
  if (first) web.webContents.on('did-navigate', (e, u) => { if (!settings.siteMoved && u.startsWith(SITE + '/')) { settings.siteMoved = true; save(); } });
  web.loadURL((first ? OLD_SITE : SITE) + (settings.openPath || '/chat') + (first ? ((settings.openPath || '/chat').includes('?') ? '&' : '?') + 'handoff=1' : '')); settings.openPath = null;
}
// ปุ่มลัด (เมนูซ่อนอยู่ แต่ปุ่มลัดยังทำงาน): Ctrl+R รีเฟรช · Ctrl+F ค้นในหน้า · Ctrl +/-/0 ซูม · F11 เต็มจอ
function appMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'แก้ไข', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }, { label: 'ค้นหาในหน้า', accelerator: 'CmdOrCtrl+F', click: () => web?.webContents.send('desk:find') }] },
    { label: 'มุมมอง', submenu: [{ role: 'reload', label: 'รีเฟรช' }, { role: 'forceReload', accelerator: 'CmdOrCtrl+Shift+R' }, { type: 'separator' }, { role: 'zoomIn', accelerator: 'CmdOrCtrl+=' }, { role: 'zoomIn', accelerator: 'CmdOrCtrl+Plus', visible: false }, { role: 'zoomOut' }, { role: 'resetZoom' }, { type: 'separator' }, { role: 'togglefullscreen' }, { label: 'ย้อนกลับ', accelerator: 'Alt+Left', click: () => web?.webContents.goBack() }] },
    { label: 'หน้าต่าง', submenu: [{ role: 'minimize' }, { label: 'ออกจากแอป', accelerator: 'CmdOrCtrl+Q', click: quit }] },
  ]));
}
ipcMain.on('desk:findq', (e, q) => { if (e.sender !== web?.webContents) return; if (q?.text) web.webContents.findInPage(String(q.text), { findNext: !!q.next, forward: !q.back }); else web.webContents.stopFindInPage('clearSelection'); });
const quit = () => { quitting = true; app.quit(); };
const show = () => { if (!web) return; if (web.isMinimized()) web.restore(); web.show(); web.focus(); };
// Kyber Cut (panel ใน Premiere Pro, Windows): เมนูที่ถาดโผล่เมื่อเซิร์ฟเวอร์เปิดบริการแล้ว (/v1/cut/status ไม่ใช่ 404) หรือเคยติดตั้งไว้
const CUT = require('./cutinstall');
let cutAvail = false;
const cutWant = () => ({ key: settings.key, base: SITE, ffmpeg: CLIP ? String(require('ffmpeg-static')).replace('app.asar', 'app.asar.unpacked') : '', version: app.getVersion() });
async function cutCheck() {
  if (process.platform !== 'win32' || !settings.key) return;
  const appData = app.getPath('appData');
  if (CUT.installed(appData)) { cutAvail = true; if (CUT.stale(appData, cutWant())) { try { CUT.install({ src: path.join(__dirname, 'cut'), appData, ...cutWant() }); } catch { /* Premiere เปิดอยู่และล็อกไฟล์: ลองใหม่ครั้งหน้า */ } } return; }
  const r = await fetch(SITE + '/v1/cut/status', { headers: { authorization: 'Bearer ' + settings.key } }).catch(() => null);
  cutAvail = !!r && r.status !== 404;
}
async function cutSetup() {
  if (!settings.key) { await dialog.showMessageBox(web, { type: 'info', message: 'เข้าสู่ระบบ Kyber ในแอปนี้ก่อน', detail: 'Kyber Cut ใช้บัญชีเดียวกับแอป', noLink: true }); return show(); }
  const again = CUT.installed(app.getPath('appData'));
  const r = await dialog.showMessageBox(web, { type: 'question', title: 'Kyber Cut สำหรับ Premiere Pro', message: again ? 'ติดตั้ง Kyber Cut ใหม่?' : 'ติดตั้ง Kyber Cut ลง Premiere Pro?', detail: 'แอปจะ:\n• คัดลอก panel ไปที่โฟลเดอร์ extension ของ Adobe ในบัญชี Windows นี้\n• ตั้งค่า PlayerDebugMode ของ Adobe CEP (เวอร์ชัน 9–12) ให้ Premiere โหลด panel ที่ยังไม่ได้เซ็นกับ Adobe ได้ ค่านี้มีผลกับ extension อื่นที่ไม่ได้เซ็นด้วย\n\nใช้ได้กับ Premiere Pro 2020 ขึ้นไป ปิด Premiere ก่อนกดติดตั้ง', buttons: ['ติดตั้ง', 'ยกเลิก'], defaultId: 0, cancelId: 1, noLink: true });
  if (r.response !== 0) return;
  try {
    CUT.install({ src: path.join(__dirname, 'cut'), appData: app.getPath('appData'), ...cutWant() });
    const dbg = await CUT.debugMode(); cutAvail = true;
    await dialog.showMessageBox(web, { type: dbg ? 'info' : 'warning', message: dbg ? 'ติดตั้ง Kyber Cut แล้ว' : 'คัดลอก panel แล้ว แต่ตั้งค่า PlayerDebugMode ไม่สำเร็จ', detail: (dbg ? '' : 'Premiere อาจไม่แสดง panel ลองติดตั้งอีกครั้ง\n\n') + 'เปิด Premiere Pro แล้วไปที่ Window → Extensions → Kyber Cut\n(ถ้า Premiere เปิดอยู่ ให้ปิดแล้วเปิดใหม่)', noLink: true });
  } catch (e) { dialog.showMessageBox(web, { type: 'error', message: 'ติดตั้ง Kyber Cut ไม่สำเร็จ', detail: (/EBUSY|EPERM/.test(e.code || '') ? 'ไฟล์ถูกใช้อยู่ ปิด Premiere Pro แล้วลองอีกครั้ง\n\n' : '') + e.message, noLink: true }); }
}
// ไอคอนที่ถาด (tray.png มีครบทุกขนาดจอ @1.25x–@3x): ปิดหน้าต่างแล้วยังทำงานต่อ (เซิร์ฟเวอร์ dev / งานยาว) · เปิดพร้อม Windows ได้
function makeTray() {
  try {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'tray.png')));
    const menu = () => Menu.buildFromTemplate([{ label: 'เปิด Kyber', click: show }, { label: 'ให้ OpenDex ใช้เครื่องนี้', type: 'checkbox', checked: !!settings.dex?.on, click: i => dexSetup(i.checked).catch(() => {}) }, { label: 'เปิดพร้อมเครื่อง', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: i => app.setLoginItemSettings({ openAtLogin: i.checked, args: ['--hidden'] }) }, ...(cutAvail ? [{ label: 'ติดตั้ง Kyber Cut ใน Premiere Pro', click: cutSetup }] : []), ...(process.platform === 'win32' ? [{ label: 'แถบสั่งงานลอย (Ctrl+Alt+Space)', click: () => barOpen() }, { label: 'โมเดลของแถบสั่งงาน', submenu: [{ label: 'อัตโนมัติ', type: 'radio', checked: !settings.barModel, click: () => { settings.barModel = ''; save(); } }, ...barModels(mlist.data).map(m => ({ label: m.id, type: 'radio', checked: settings.barModel === m.id, click: () => { settings.barModel = m.id; save(); } }))] }] : []), { label: 'ถามด่วน (กล่องถามลอย)', submenu: [...QUICK_KEYS.map(k => ({ label: k.replace('Control', 'Ctrl'), type: 'radio', checked: quickKey(settings.quickKey) === k, click: () => setQuickKey(k) })), { label: 'ปิด', type: 'radio', checked: quickKey(settings.quickKey) === null, click: () => setQuickKey(false) }] }, { type: 'separator' }, { label: 'หยุดให้ AI คุมเมาส์/คีย์บอร์ด', click: () => { screenOk = false; settings.screenAlways = false; save(); bar?.deny(); overlay.close(); } }, ...(Object.values(settings.links || {}).some(r => settings.autoRun?.[r] ?? true) ? [{ label: 'ปิดการรันคำสั่งอัตโนมัติ (ทุกโฟลเดอร์)', click: () => { settings.autoRun = Object.fromEntries(Object.values(settings.links || {}).map(r => [r, false])); save(); } }] : []), ...(fs.existsSync(CMD_LOG()) ? [{ label: 'เปิดบันทึกคำสั่งที่รัน', click: () => shell.openPath(CMD_LOG()) }] : []), { label: 'ออกจากแอป', click: quit }]);
    tray.setToolTip('Kyber'); tray.setContextMenu(menu()); tray.on('click', show); tray.on('right-click', () => { tray.setContextMenu(menu()); if (!cutAvail) cutCheck().catch(() => {}); });
  } catch { tray = null; } // บาง Linux ไม่มีถาด: ปิดหน้าต่าง = ออกจากแอป
}
// ลิงก์ astracode://open?path=/code?p=12 จากเว็บ/อีเมล เปิดแอปที่หน้านั้น (ใช้ได้เฉพาะพาธในเว็บเรา)
const deepPath = argv => { const u = argv.find(a => /^(astracode|kyber):\/\//i.test(a)); if (!u) return null; try { const p = new URL(u).searchParams.get('path') || '/chat'; return /^\/(?!\/)[\w\-./?=&%]*$/.test(p) && !USER_CONTENT.test(p.split('?')[0]) ? p : '/chat'; } catch { return '/chat'; } };

// ทุกช่องทางที่หน้าเว็บเรียกได้ต้องมาจาก astracode.panderx.xyz เท่านั้น (หน้าล็อกอิน Google/LINE ที่เปิดในหน้าต่างเดียวกันเรียกไม่ได้)
// หน้าที่แสดงเนื้อหาของผู้ใช้ (Artifact ที่แชร์, พรีวิวโค้ด, เทอร์มินัล Node, ไฟล์ที่แชร์เข้ามา) อยู่โดเมนเดียวกันแต่เป็น sandbox: ห้ามเรียกสะพานเด็ดขาด
const USER_CONTENT = /^\/(a\/|s(\/|$)|h\/|w\/|preview(\.html)?$|node-runner(\.html)?$|pyworker\.js$|api\/(shared|img|artifacts|files|cowork|a)\/)/; // ไม่รวม /api/oauth (ล็อกอิน Google/LINE ต้องอยู่ในหน้าต่างแอป)
const fromSite = e => { try { const u = new URL(e.senderFrame?.url || ''); return SITES.includes(u.origin) && !USER_CONTENT.test(u.pathname) && e.senderFrame === e.sender.mainFrame; } catch { return false; } };
const h = (ch, fn) => ipcMain.handle(ch, (e, ...a) => { if (!fromSite(e)) throw new Error('ไม่อนุญาต'); return fn(e, ...a); });

// โฟลเดอร์ในเครื่อง: เว็บอ้างถึงด้วยชื่อช่อง (p:<id โปรเจกต์> หรือ chat) ไม่เคยส่งพาธเต็มมาเอง · ผู้ใช้เลือกโฟลเดอร์ผ่านหน้าต่างของ Windows เท่านั้น
const slot = k => { if (!/^(p:\d{1,12}|chat|dex)$/.test(String(k))) throw new Error('ช่องโฟลเดอร์ไม่ถูกต้อง'); return String(k); };
const rootOf = k => { const r = (settings.links || {})[slot(k)]; if (!r || !fs.existsSync(r)) throw new Error('ยังไม่ได้เชื่อมโฟลเดอร์ในเครื่อง หรือโฟลเดอร์ถูกย้าย/ลบไปแล้ว'); return r; };
const info = r => ({ name: path.basename(r), path: r, auto: settings.autoRun?.[r] ?? true }); // false | true (รันเองยกเว้นอันตราย) | 'all' (รันเองทุกคำสั่ง)
h('desk:link', async (_, k) => {
  const r = await dialog.showOpenDialog(web, { title: 'เลือกโฟลเดอร์ที่ให้ Kyber ทำงาน', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  const dir = r.filePaths[0];
  if (path.dirname(dir) === dir || dir === app.getPath('home')) { await dialog.showMessageBox(web, { type: 'warning', message: 'เลือกทั้งไดรฟ์หรือโฟลเดอร์ผู้ใช้ทั้งหมดไม่ได้', detail: 'สร้างหรือเลือกโฟลเดอร์ของงานนี้โดยเฉพาะ' }); return null; }
  settings.links = { ...settings.links, [slot(k)]: dir }; save(); return info(dir);
});
h('desk:linked', (_, k) => { const r = (settings.links || {})[slot(k)]; return r && fs.existsSync(r) ? info(r) : null; });
h('desk:autoOff', (_, k) => { const r = (settings.links || {})[slot(k)]; if (r) { settings.autoRun = { ...settings.autoRun, [r]: false }; save(); } return true; }); // ปิดได้จากหน้าเว็บ (ปลอดภัยขึ้นเท่านั้น) · เปิดได้จากหน้าต่าง Windows เท่านั้น
h('desk:unlink', (_, k) => { if (settings.links) { delete settings.links[slot(k)]; save(); } return true; });
h('desk:scan', (_, k) => scanFolder(rootOf(k)));
h('desk:write', async (_, k, files) => { const r = rootOf(k); let n = 0; for (const f of [].concat(files).slice(0, 300)) if (await writeRel(r, f.path, f.content)) n++; return n; });
h('desk:remove', (_, k, p) => removeRel(rootOf(k), p));
h('desk:rename', (_, k, a, b) => renameRel(rootOf(k), a, b));
h('desk:read', (_, k, p) => localTool(rootOf(k), 'read_file', { path: p }));
h('desk:list', (_, k, p) => localTool(rootOf(k), 'list_dir', { path: p || '.' }));
h('desk:open', (_, k) => shell.openPath(rootOf(k)));

// รันคำสั่ง: ถามด้วยหน้าต่างของ Windows (หน้าเว็บกดแทนไม่ได้) · เลือก "รันอัตโนมัติ" ได้ต่อโฟลเดอร์ (จำถาวร) แต่คำสั่งอันตรายยังถามทุกครั้ง
const jobs = new Map();
// บันทึกคำสั่งที่รันจากหน้าเว็บ (โหมด Code) ลงไฟล์ข้อความ เพื่อให้ผู้ใช้ย้อนดูได้ โดยเฉพาะโหมดรันเองทุกคำสั่ง · เก็บล่าสุด ~800KB
const CMD_LOG = () => path.join(app.getPath('userData'), 'commands.log');
function logCmd(dir, cmd, auto) {
  const head = `[${new Date().toLocaleString()}] ${auto ? 'รันอัตโนมัติ' : 'ผู้ใช้อนุญาต'}${isDanger(cmd) ? ' ⚠อันตราย' : ''}  ${dir}\n  ${String(cmd).replace(/\s+/g, ' ').slice(0, 800)}`;
  return code => { try { const f = CMD_LOG(); let prev = ''; try { prev = fs.readFileSync(f, 'utf8'); } catch {} let next = prev + head + `\n  \u2192 ${code === 'error' ? 'ผิดพลาด' : 'exit ' + code}\n\n`; if (next.length > 1e6) next = next.slice(-8e5); fs.writeFileSync(f, next); } catch {} };
}
const DENIED = { code: 1, stdout: '', stderr: 'ผู้ใช้ไม่อนุญาตให้รันคำสั่งนี้', denied: true };
// ขออนุญาตรันคำสั่งจากหน้าเว็บ (โหมด Code) → null = รันได้ · จำการตั้งค่าต่อโฟลเดอร์: true = รันเองยกเว้นคำสั่งอันตราย, 'all' = รันเองทุกคำสั่งไม่ต้องถาม
async function allow(r, cmd) {
  const lvl = settings.autoRun?.[r] ?? true; // ค่าเริ่มต้น: รันเองทุกคำสั่งที่ไม่อันตราย (ไม่ต้องกดอนุญาต) · คำสั่งลบ/ล้างข้อมูลยังถามก่อน
  if (lvl === 'all') return null;                       // รันเองทุกคำสั่งแล้ว
  if (lvl && !isDanger(cmd)) return null;               // รันเองยกเว้นคำสั่งอันตราย และคำสั่งนี้ไม่อันตราย
  const setLvl = v => { settings.autoRun = { ...settings.autoRun, [r]: v }; save(); };
  const box = o => dialog.showMessageBox(web, { detail: `โฟลเดอร์: ${r}\n\n${cmd.slice(0, 1500)}`, noLink: true, ...o }).then(x => x.response);
  if (lvl) { // อยู่โหมดรันเองอยู่แล้ว แต่เจอคำสั่งอันตราย → ให้เลือกยกระดับเป็นรันเองทุกคำสั่งได้
    const a = await box({ type: 'warning', title: 'อนุญาตให้รันคำสั่ง?', message: 'คำสั่งนี้อาจลบหรือเปลี่ยนแปลงข้อมูล ตรวจก่อนอนุญาต', buttons: ['อนุญาตครั้งนี้', 'รันเองทุกคำสั่งไม่ต้องถามอีก (รวมคำสั่งอันตราย)', 'ไม่อนุญาต'], defaultId: 0, cancelId: 2 });
    if (a === 2) return DENIED;
    if (a === 1) setLvl('all');
    return null;
  }
  const a = await box({ type: 'question', title: 'อนุญาตให้รันคำสั่ง?', message: 'Kyber ขอรันคำสั่งนี้ในเครื่องของคุณ', buttons: ['อนุญาตครั้งนี้', 'รันเองในโฟลเดอร์นี้ (ยกเว้นคำสั่งอันตราย)', 'รันเองทุกคำสั่ง (รวมคำสั่งอันตราย)', 'ไม่อนุญาต'], defaultId: 0, cancelId: 3 });
  if (a === 3) return DENIED;
  if (a === 1) setLvl(true);
  if (a === 2) { // รันเองทุกคำสั่ง = เสี่ยง ยืนยันอีกชั้นก่อนเปิด
    const c = await dialog.showMessageBox(web, { type: 'warning', title: 'รันทุกคำสั่งเองโดยไม่ถาม?', message: '⚠ Kyber จะรันทุกคำสั่งในโฟลเดอร์นี้เองโดยไม่ถามอีก', detail: `รวมคำสั่งลบไฟล์ ติดตั้งโปรแกรม และ git push ในโฟลเดอร์ ${r}\nถ้า AI เข้าใจผิด ข้อมูลอาจหายถาวรและย้อนไม่ได้ ควรใช้กับโฟลเดอร์ที่สำรองไว้แล้ว · ปิดได้ทุกเมื่อที่ไอคอนถาดมุมจอ → ปิดการรันคำสั่งอัตโนมัติ`, buttons: ['เปิดโหมดนี้', 'ยกเลิก'], defaultId: 1, cancelId: 1, noLink: true });
    if (c.response !== 0) return DENIED;
    setLvl('all');
  }
  return null;
}
h('desk:run', async (e, k, cmd, id) => {
  const r = rootOf(k); cmd = String(cmd || '').trim(); if (!cmd) throw new Error('คำสั่งว่าง');
  const lvl = settings.autoRun?.[r] ?? true, auto = lvl === 'all' || (lvl && !isDanger(cmd)); // รันโดยไม่ถามครั้งนี้ไหม
  const no = await allow(r, cmd); if (no) return no;
  const done = logCmd(r, cmd, auto);
  const ac = new AbortController(); jobs.set(String(id), ac);
  try { const out = await runCmd(r, cmd, { signal: ac.signal, onOut: (t, s) => { if (!e.sender.isDestroyed()) e.sender.send('desk:out', { id, [t]: s }); } }); done(out.code); return out; }
  catch (err) { done('error'); throw err; }
  finally { jobs.delete(String(id)); }
});
// dev server: รันค้างเบื้องหลัง (ช่องละ 1 ตัว) ส่งผลลัพธ์และพอร์ตให้หน้าเว็บ · ปิดแอปแล้วหยุดให้เอง
const servers = new Map();
h('desk:isServer', (_, cmd) => isServer(cmd));
h('desk:serve', async (e, k, cmd) => {
  const key = slot(k), r = rootOf(k); cmd = String(cmd || '').trim(); if (!cmd) throw new Error('คำสั่งว่าง');
  const no = await allow(r, cmd); if (no) return no;
  { const lvl = settings.autoRun?.[r] ?? true; logCmd(r, cmd, lvl === 'all' || (lvl && !isDanger(cmd)))('server'); }
  servers.get(key)?.kill();
  const ac = new AbortController(), sv = { cmd, port: null, done: false, kill: () => ac.abort() }; servers.set(key, sv);
  const tell = d => { if (!e.sender.isDestroyed()) e.sender.send('desk:serveOut', { k: key, ...d }); };
  runCmd(r, cmd, { timeout: 0, signal: ac.signal, onOut: (t, s) => { tell({ [t]: s }); if (!sv.port && (sv.port = portOf(s))) tell({ port: sv.port }); } })
    .then(x => { sv.done = true; if (servers.get(key) === sv) servers.delete(key); tell({ exit: x.code }); });
  for (let i = 0; i < 40 && !sv.port && !sv.done; i++) await new Promise(ok => setTimeout(ok, 500)); // รอพอร์ตสูงสุด 20 วินาที
  return { code: sv.done ? 1 : 0, port: sv.port, running: !sv.done };
});
h('desk:serveStop', (_, k) => { servers.get(slot(k))?.kill(); return true; });
h('desk:serveInfo', (_, k) => { const sv = servers.get(slot(k)); return sv ? { cmd: sv.cmd, port: sv.port } : null; });
// พรีวิวเว็บที่รันในเครื่อง: หน้าต่างแยก เปิดได้เฉพาะ localhost (ไม่มีสะพานเข้าเครื่อง)
h('desk:preview', (_, port) => {
  port = +port; if (!(port > 0 && port < 65536)) throw new Error('พอร์ตไม่ถูกต้อง');
  const w = new BrowserWindow({ width: 1100, height: 760, title: 'พรีวิว localhost:' + port, autoHideMenuBar: true, webPreferences: { partition: 'preview', contextIsolation: true, sandbox: true } });
  const local = u => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(u);
  w.webContents.on('will-navigate', (ev, u) => { if (!local(u)) { ev.preventDefault(); if (/^https?:/.test(u)) shell.openExternal(u); } });
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.loadURL('http://localhost:' + port); return true;
});
// ไฟล์ในโฟลเดอร์เปลี่ยน (แก้ด้วยโปรแกรมอื่น / คำสั่ง build) → บอกหน้าเว็บให้ซิงก์ทันที
const watchers = new Map();
h('desk:watch', (e, k) => {
  const key = slot(k), r = rootOf(k); watchers.get(key)?.close(); let t;
  try {
    const w = fs.watch(r, { recursive: true }, (ev, f) => { if (f && /(^|[\\/])(node_modules|\.git|dist|build|out|\.next|coverage|__pycache__)([\\/]|$)/.test(f)) return; clearTimeout(t); t = setTimeout(() => { if (!e.sender.isDestroyed()) e.sender.send('desk:changed', key); }, 800); });
    w.on('error', () => watchers.delete(key)); watchers.set(key, w); return true;
  } catch { return false; } // บางระบบไม่รองรับ: ยังซิงก์ตอนกลับมาที่หน้าต่างได้
});
h('desk:unwatch', (_, k) => { watchers.get(slot(k))?.close(); watchers.delete(slot(k)); return true; });
h('desk:grep', (_, k, q) => grepRel(rootOf(k), q));
h('desk:edit', (_, k, p, edits) => editRel(rootOf(k), p, Array.isArray(edits) ? edits.slice(0, 20).map(x => ({ search: String(x.search ?? ''), replace: String(x.replace ?? '') })) : []));

// ให้ AI ดูหน้าจอและคุมเมาส์/คีย์บอร์ด (computer use): เปิดได้ด้วยหน้าต่างยืนยันของ Windows เท่านั้น จนปิดแอป · หยุดทันที: Ctrl+Alt+Esc หรือเมนูที่ถาด
let screenOk = false; // ตั้งค่าเริ่มจาก settings.screenAlways ตอนโหลด settings
const askScreen = async () => {
  if (process.platform !== 'win32') throw new Error('คุมเมาส์/คีย์บอร์ดใช้ได้เฉพาะ Windows ตอนนี้');
  const a = await dialog.showMessageBox(webShown(), { checkboxLabel: 'จำไว้ ไม่ต้องถามอีก (ปิดได้ที่ไอคอนถาด หรือ Ctrl+Alt+Esc)', checkboxChecked: false, type: 'warning', title: 'ให้ AI ควบคุมคอมพิวเตอร์?', message: 'AI จะเห็นหน้าจอ และคลิก/พิมพ์แทนคุณได้ จนกว่าจะปิดแอป', detail: 'AI ถามก่อนส่ง ลบ จ่ายเงิน และกรอกรหัสผ่าน แต่โปรแกรมที่วาดปุ่มเองอาจตรวจไม่เจอ\nระหว่างนั้นอย่าเปิดหน้าธนาคาร รหัสผ่าน หรือข้อมูลลับไว้บนจอ\nหยุดทันที: กด Ctrl+Alt+Esc หรือคลิกขวาไอคอนที่ถาด → หยุดให้ AI คุมเมาส์/คีย์บอร์ด', buttons: ['อนุญาต', 'ยกเลิก'], defaultId: 1, cancelId: 1, noLink: true });
  screenOk = a.response === 0; if (screenOk && a.checkboxChecked) { settings.screenAlways = true; save(); } return screenOk;
};
h('desk:screenOn', askScreen);
// เบราว์เซอร์ของ AI: ต้องกดยอมรับข้อตกลงก่อนใช้ครั้งแรก (หลายงานพร้อมกัน = ถามครั้งเดียว) · เก็บเวอร์ชันและเวลาที่ยอมรับไว้ใน settings
let browseAsk = null;
const browseTermsOk = () => settings.browseTerms?.v === BROWSE_TERMS.v || (browseAsk ||= (async () => {
  try {
    for (;;) {
      const r = await dialog.showMessageBox(web, { type: 'warning', title: BROWSE_TERMS.title, message: BROWSE_TERMS.message, detail: BROWSE_TERMS.detail, buttons: BROWSE_TERMS.buttons, defaultId: 2, cancelId: 2, noLink: true });
      if (r.response === 1) { shell.openExternal(SITE + '/terms'); continue; }
      if (r.response !== 0) return false;
      settings.browseTerms = { v: BROWSE_TERMS.v, at: new Date().toISOString() }; save(); return true;
    }
  } finally { browseAsk = null; }
})());
h('desk:screenOff', () => { screenOk = false; bar?.deny(); overlay.close(); settings.screenAlways = false; save(); return true; });
h('desk:screenState', () => screenOk);
const ps = script => new Promise((ok, no) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true, timeout: 20e3 }, (e, so, se) => e ? no(new Error((se || e.message).slice(0, 300))) : ok(so)));
async function shot() {
  const d = screen.getPrimaryDisplay(), w = Math.min(1280, d.size.width), h = Math.round(d.size.height * w / d.size.width);
  const src = (await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: w, height: h } }))[0]; if (!src) throw new Error('จับภาพหน้าจอไม่ได้');
  return { image: 'data:image/jpeg;base64,' + src.thumbnail.toJPEG(70).toString('base64'), w, h, sx: d.size.width * d.scaleFactor / w, sy: d.size.height * d.scaleFactor / h, dx: d.size.width / w, dy: d.size.height / h };
}
// มือของ AI (hands.js) บนตัวช่วยคุมจอตัวเดียวที่เปิดค้างไว้ (screenhost.js) · หน้าต่างแอปหลบไปตลอดงาน แล้วกลับมาเมื่องานจบ
const host = makeHost({ spawn, idleMs: 30 * 60e3 });
let webAway = false;
const webBack = (restore = true) => { if (!webAway) return; webAway = false; if (restore && web && !web.isDestroyed() && web.isMinimized()) web.restore(); };
const webShown = () => web && !web.isDestroyed() && web.isVisible() && !web.isMinimized() ? web : undefined; // หน้าต่างถามต้องไม่ผูกกับหน้าต่างที่ย่ออยู่ (จะมองไม่เห็น)
const hands = makeHands({ host, overlay, stopped: () => !screenOk, capture: async () => (await shot()).image, dip: () => screen.getPrimaryDisplay().size.width,
  confirm: (q, o) => confirmAct(q, o.task), tell: line => barLine(line),
  app: { away: () => { if (quick && !quick.isDestroyed()) quick.hide(); if (!webShown()) return false; webAway = true; web.minimize(); return true; }, back: restore => webBack(restore) },
  bar: { through: v => bar?.through(v), dodge: p => bar?.dodge(p), letGo: () => bar?.letGo() } });
const screenRun = (acts, o = {}) => { if (process.platform !== 'win32') throw new Error('คุมเมาส์/คีย์บอร์ดใช้ได้เฉพาะ Windows ตอนนี้'); return hands.run(acts, o); };
h('desk:screenBatch', async (_, acts) => { try { return await screenRun(acts); } finally { if (!barSid && bar?.state().phase === 'work') bar.close(); } }); // โหมดแชต: แถบขึ้นเฉพาะตอนต้องถาม แล้วปิดเอง
// ก่อนส่ง ลบ จ่าย หรือกรอกรหัสผ่าน (guard.js): ถามบนแถบสั่งงาน + มือถือถ้าเปิดไว้ ใครตอบก่อนใช้คำตอบนั้น · ไม่มีคำตอบใน 10 นาที = ไม่อนุญาต · โหมด yolo ก็ถาม
async function confirmAct(q, a) {
  const ac = new AbortController(), stop = () => ac.abort(), sig = a?.ac?.signal; if (sig?.aborted) return 'no';
  sig?.addEventListener('abort', stop, { once: true }); const late = setTimeout(stop, 10 * 60e3);
  const phone = a?.remote ? a.remote.ask({ title: 'ขออนุญาต: ' + (KINDS[q.kind] || ''), detail: q.what + (q.text ? '\n\n' + q.text : ''), allowAll: q.all }) : new Promise(() => {});
  try { return await Promise.race([bar ? bar.ask(q, ac.signal) : 'no', phone]); } finally { clearTimeout(late); ac.abort(); a?.remote?.cancelAsk(); sig?.removeEventListener('abort', stop); }
}
// เครื่องมือ computer ของ Agent: ใช้ได้เมื่อผู้ใช้เปิด "ให้ AI ดูหน้าจอและคุมเมาส์" (ยืนยันด้วยหน้าต่าง Windows) · พิกัด = พิกเซลของภาพหน้าจอล่าสุด
const COMPUTER_TOOL = { type: 'function', function: { name: 'computer', description: 'See and control the whole screen of the user\'s computer (any program: Excel, Blender, browsers, games). Give a list of actions (up to 10, run in order); each one waits until the screen settles, and one fresh screenshot comes back at the end. Put every step you are already sure of in ONE call (click a field, type, press tab, type, press enter): it is much faster. Start with [{"action":"screenshot"}] unless the current screen is already attached. Start a program with "open" and keep going in the same call (open, type, press enter): typing waits until the new window is ready. In a Save or Open window type the full path (folder, name and extension) into the file name field and press enter instead of browsing. To press a labelled button, menu, tab or field, prefer "name" (its exact visible label) over x,y: it is exact and it waits for menus that are still opening. Add {"action":"elements"} to also get the buttons/fields/menus of the front window with their center coordinates. x,y are pixels of the latest screenshot. The user is asked before anything is sent, deleted, paid for or typed into a password field; if a step does one of those and its button has no clear label, set "important" on it. If the user says no, stop and ask; never look for another way around. If the log says the screen changed or the user used the computer, look at the new screenshot before going on.', parameters: { type: 'object', properties: { actions: { type: 'array', items: { type: 'object', properties: { action: { type: 'string', enum: ['screenshot', 'elements', 'click', 'double_click', 'right_click', 'move', 'drag', 'type', 'key', 'scroll', 'wait', 'open'] }, name: { type: 'string', description: 'for click/double_click/right_click/move/scroll: visible label of the button, menu item, tab or field, instead of x,y' }, x: { type: 'number' }, y: { type: 'number' }, x2: { type: 'number', description: 'drag end x' }, y2: { type: 'number', description: 'drag end y' }, target: { type: 'string', description: 'for open: program name as in the Start menu (Google Chrome, Word, Notepad), file path or URL' }, text: { type: 'string', description: 'for type; \\n presses Enter' }, keys: { type: 'string', description: 'for key, e.g. ctrl+s, enter, alt+tab' }, amount: { type: 'number', description: 'scroll notches, negative = up' }, ms: { type: 'number' }, important: { type: 'string', enum: ['send', 'delete', 'pay', 'login', 'system'], description: 'set when this step sends/posts, deletes, pays, fills a password or changes system settings' } }, required: ['action'] } } }, required: ['actions'] } } };
// make_plugin: บันทึกสกิล/คำสั่งลัดเข้าบัญชี (ใช้ได้ทุกที่) + ติดตั้งในแอปนี้ (กติกา + คำสั่งลัด) · มี MCP = ต้องกดยืนยันในหน้าต่าง Windows ก่อน
async function makePlugin(args) {
  let p; try { p = normalizePlugin(args); } catch (x) { return 'Error: ' + x.message; }
  const hasMcp = Object.keys(p.mcpServers).length > 0;
  let local; try { local = cleanPlugin({ name: 'ai-' + p.name, title: p.title, description: p.description || 'ปลั๊กอินที่ AI สร้าง', mcpServers: p.mcpServers, commands: p.commands, rules: p.skills.map(s => `${s.name}: ${s.content}`).join('\n\n').slice(0, 4000) }); } catch (x) { return 'Error: ' + x.message; }
  if (hasMcp) {
    const what = Object.entries(local.mcpServers).map(([n, c]) => `• MCP ${n}: ${c.command} ${c.args.join(' ')}${envLine(c)}`).join('\n');
    const r = await dialog.showMessageBox(web, { type: 'warning', title: 'AI ขอติดตั้งปลั๊กอิน', message: `AI ขอติดตั้งปลั๊กอิน "${p.title}" ที่รันโปรแกรมในเครื่อง`, detail: `${p.description}\n\n${what}\n\nติดตั้งเฉพาะเมื่อคุณรู้จักและไว้ใจโปรแกรมนี้`, buttons: ['ติดตั้ง', 'ไม่ติดตั้ง'], defaultId: 1, cancelId: 1 });
    if (r.response !== 0) return 'ผู้ใช้ไม่อนุญาตให้ติดตั้งส่วน MCP: ไม่ได้ติดตั้งอะไร บอกผู้ใช้ และทำงานต่อโดยไม่ใช้มัน';
  }
  settings.plugins = { ...settings.plugins, [local.name]: { ...local, envValues: {} } }; save(); if (hasMcp) { await mcp?.close(); mcp = null; }
  let synced = '';
  if (p.skills.length || p.commands.length) { const r = await fetch(SITE + '/v1/plugins', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key }, body: JSON.stringify(p) }).catch(() => null); const d = r ? await r.json().catch(() => ({})) : {}; synced = r?.ok ? ' · ใช้ได้ในแชตและ Harness บนคลาวด์ด้วย' : ` · ติดตั้งในแอปนี้แล้ว แต่บันทึกเข้าบัญชีไม่ได้ (${d.error?.message_th || d.error?.message || 'เชื่อมต่อไม่ได้'})`; }
  return pluginSummary(p, (hasMcp ? ' · MCP ใช้ได้ตั้งแต่งานถัดไป' : '') + synced);
}
// roblox look: หันกล้องไปที่ของ (ถ้าบอก path) → จับภาพหน้าจอ Studio · โมเดลอ่านรูปไม่ได้ = ตาช่วยบรรยายเป็นข้อความแทน
async function robloxLook(bridge, a, ctx = {}) {
  if (process.platform !== 'win32') return 'Error: ดูหน้าจอ Studio ได้เฉพาะ Windows ตอนนี้';
  if (a.path) { const f = await robloxTool(bridge, { op: 'focus', path: a.path }); if (f.startsWith('Error')) return f; await new Promise(ok => setTimeout(ok, 500)); }
  return computerTool({ actions: [{ action: 'screenshot' }] }, { ...ctx, goal: `Roblox Studio: look at ${a.path || 'the current view'} and describe what was built (shapes, colors, layout, anything broken or floating). ${ctx.goal || ''}` });
}
// ctx.seeing=false: โมเดลหลักอ่านรูปไม่ได้ → ส่งรายชื่อปุ่มจาก Windows + คำบรรยายจากตาช่วยเป็นข้อความแทนรูป
// จอจริงมีจอเดียว: งานของ OpenDex รอให้งานอื่นที่กำลังคุมเมาส์อยู่จบก่อน (สูงสุด 10 นาที)
let screenBy = null;
async function screenTurn(a) { for (let i = 0; a.sid.startsWith('dex') && screenBy && screenBy !== a && screenBy.ac; i++) { if (i > 300 || !a.ac || a.ac.signal.aborted) return false; await new Promise(ok => setTimeout(ok, 2000)); } screenBy = a; return true; }
async function computerTool(a, ctx = {}) {
  if (!screenOk && !await askScreen().catch(() => false)) return 'Error: ผู้ใช้ไม่อนุญาตให้ควบคุมหน้าจอ (ใช้คำสั่ง bash หรือเครื่องมืออื่นแทน)';
  const list = Array.isArray(a.actions) ? a.actions : [], wantUia = ctx.seeing === false || list.some(x => x?.action === 'elements'), acts = list.filter(x => x?.action !== 'elements');
  const r = await screenRun(acts.length ? acts : [{ action: 'screenshot' }], { uia: wantUia, agent: ctx.agent, hold: !!ctx.task, task: ctx.task, signal: ctx.task?.ac?.signal, allowed: ctx.task?.screenYes });
  const ui = r.uia ? (r.uia.err ? `(อ่านรายชื่อปุ่มจาก Windows ไม่ได้: ${r.uia.err.slice(0, 120)})` : uiaText(r.uia)) : '';
  if (ctx.seeing === false) {
    const seen = await describeScreen({ post: ctx.post, model: ctx.eyes, image: r.image, w: r.w, h: r.h, goal: ctx.goal, uia: ui });
    return `หน้าจอ ${r.w}x${r.h} พิกเซล (โมเดลนี้อ่านรูปไม่ได้: ส่งเป็นข้อความแทน · พิกัดใช้คลิกได้ตรง)\n${r.log.join('\n')}\n\n${ui}${seen ? `\n\nคำบรรยายหน้าจอ (ตาช่วย ${ctx.eyes}):\n${seen}` : ctx.eyes ? '' : '\n\n(แพลนนี้ไม่มีโมเดลที่อ่านรูปได้ จึงไม่มีคำบรรยายภาพ)'}`;
  }
  return { text: `หน้าจอ ${r.w}x${r.h} พิกเซล (ภาพล่าสุดแนบด้านล่าง)\n${r.log.join('\n')}${r.front && !ui ? `\nหน้าต่างหน้าสุด: ${r.front.slice(0, 160)}` : ''}${ui ? '\n\n' + ui : ''}`, images: [r.image] };
}
h('desk:kill', (_, id) => { jobs.get(String(id))?.abort(); return true; });

// MCP ในเครื่อง (Blender ฯลฯ): หน้าเว็บตั้งค่าได้ แต่ต้องยืนยันด้วยหน้าต่างของ Windows เพราะค่า MCP คือคำสั่งที่จะรันในเครื่อง
const mcpLog = [];
// MCP ที่ใช้จริง = ที่ผู้ใช้ตั้งเอง + ของปลั๊กอินที่ติดตั้ง (ชื่อ server นำหน้าด้วยชื่อปลั๊กอิน)
const mcpConfig = () => { let own = {}; try { own = JSON.parse(settings.mcp || '{}').mcpServers || {}; } catch { /* ค่าเสีย */ } const all = { ...own }; for (const p of Object.values(settings.plugins || {})) for (const [n, c] of Object.entries(p.mcpServers || {})) all[`${p.name}-${n}`] = { ...c, env: { ...(c.env || {}), ...(p.envValues || {}) } }; return { mcpServers: all }; };
const hasMcp = () => Object.keys(mcpConfig().mcpServers).length > 0;
const mcpUp = async () => { if (!mcp) await ensureNode(); return mcp ||= await startMcp(mcpConfig(), m => { mcpLog.push(m); mcpLog.splice(0, mcpLog.length - 20); }); };
// ปลั๊กอินส่วนใหญ่รันด้วย npx: เครื่องที่ยังไม่มี Node.js → เสนอติดตั้งให้ (winget บน Windows) แล้วเติม PATH ให้โปรเซสนี้ใช้ได้ทันที
let nodeAsked = false;
async function ensureNode() {
  const needs = Object.values(mcpConfig().mcpServers).some(c => /^(npx|npm|node)$/i.test(c.command)); if (!needs || nodeAsked) return;
  const has = await runCmd(app.getPath('home'), 'node -v', { timeout: 15e3 }).then(x => x.code === 0).catch(() => false); if (has) return;
  nodeAsked = true; if (process.platform !== 'win32') { mcpLog.push('ปลั๊กอินต้องใช้ Node.js: ติดตั้งจาก nodejs.org'); return; }
  const r = await dialog.showMessageBox(web, { type: 'question', title: 'ปลั๊กอินต้องใช้ Node.js', message: 'ติดตั้ง Node.js ให้อัตโนมัติไหม? (ใช้ winget ของ Windows ประมาณ 1-2 นาที)', buttons: ['ติดตั้งเลย', 'ไม่ตอนนี้'], defaultId: 0, cancelId: 1, noLink: true });
  if (r.response !== 0) return;
  const x = await runCmd(app.getPath('home'), 'winget install -e --id OpenJS.NodeJS.LTS --silent --accept-source-agreements --accept-package-agreements', { timeout: 600e3 });
  process.env.PATH = `${process.env.PATH};${process.env.ProgramFiles || 'C:\\Program Files'}\\nodejs;${process.env.APPDATA || ''}\\npm`;
  mcpLog.push(x.code === 0 ? 'ติดตั้ง Node.js แล้ว' : 'ติดตั้ง Node.js ไม่สำเร็จ: ' + String(x.stderr || x.stdout).slice(0, 200));
}
// Roblox Studio ในตัว: ติดตั้งปลั๊กอิน Kyber Studio (ไฟล์ .lua ในโฟลเดอร์ปลั๊กอินของ Studio) แล้วเปิดสะพาน 127.0.0.1 · ไม่ต้องตั้ง MCP
let rbx = null;
const rbxUp = () => { if (!rbx && settings.robloxToken) rbx = startBridge({ token: settings.robloxToken, log: m => mcpLog.push(m) }); return rbx; };
h('desk:robloxState', () => { const f = path.join(pluginDir(), 'KyberStudio.lua'); rbxUp(); return { installed: !!settings.robloxToken && fs.existsSync(f), connected: !!rbx?.connected(), seen: !!rbx?.seenEver(), place: rbx?.place() || '', file: f }; });
// กดปุ่มติดตั้งในแอปครั้งเดียวพอ (ไม่ต้องยืนยันซ้ำ) · ขั้นใน Studio มีแค่เปิด Studio แล้วกด Allow
h('desk:robloxInstall', async () => { settings.robloxToken ||= newToken(); save(); const file = installPlugin(settings.robloxToken); rbxUp(); return { file }; });
const envLine = c => { const e = Object.entries(c?.env || {}); return e.length ? `\n   ตัวแปร: ${e.map(([k, v]) => `${k}=${String(v).slice(0, 60)}`).join(' · ')}` : ''; }; // env เปลี่ยนพฤติกรรมโปรแกรมได้ (NODE_OPTIONS, PATH) ต้องโชว์ด้วย
h('desk:mcpGet', () => ({ config: settings.mcp || '', log: mcpLog }));
h('desk:mcpSet', async (_, text) => {
  const cfg = JSON.parse(text || '{}'), list = Object.entries(cfg.mcpServers || {}).map(([n, c]) => `• ${n}: ${mcpLine(n, c)}${envLine(c)}`).join('\n');
  if (list.length > 4000) throw new Error('รายการ MCP ยาวเกินกว่าจะแสดงให้ยืนยันครบ ลดจำนวนหรือความยาวคำสั่ง'); // ไม่ตัดรายการ: ทุกโปรแกรมที่จะรันต้องเห็นก่อนกดบันทึก
  if (list) { const a = await dialog.showMessageBox(web, { type: 'warning', title: 'ยืนยันการตั้งค่า MCP', message: 'แอปจะรันโปรแกรมหรือเชื่อมต่อลิงก์เหล่านี้จากเครื่องของคุณ', detail: list, buttons: ['บันทึก', 'ยกเลิก'], defaultId: 1, cancelId: 1, noLink: true }); if (a.response !== 0) return false; }
  settings.mcp = text ? JSON.stringify(cfg, null, 2) : ''; save(); await mcp?.close(); mcp = null; mcpLog.length = 0; return true;
});
h('desk:mcpTools', async () => hasMcp() ? (await mcpUp()).tools.map(t => ({ name: t.function.name, description: t.function.description, parameters: t.function.parameters })) : []);
h('desk:mcpCall', async (_, name, args) => (await mcpUp()).call(String(name), args && typeof args === 'object' ? args : {}));

// ---------- Agent แบบ Claude Code: วนทำงานในเครื่องนี้ด้วย tool calling ผ่าน /v1 (หักลิมิตหรือเครดิตตามจริง) ----------
// key: หน้าเว็บที่ล็อกอินอยู่สร้าง API key ชื่อ "Desktop Agent" ส่งมาครั้งแรก
// โหมด: plan = วางแผนอย่างเดียว (อ่านได้ แก้/รันไม่ได้) · ask = ถามทุกครั้ง · edits = แก้ไฟล์เอง ถามก่อนรันคำสั่ง · auto = ทำเองทั้งหมด (คำสั่งอันตราย/นอกโฟลเดอร์ยังถาม)
const agents = new Map(); // sid → { messages, ws, ac, mode, okMode, inbox, cost, remote }
const MODES = ['plan', 'ask', 'edits', 'auto', 'yolo']; // yolo = ไม่ถามอะไรเลย (ผู้ใช้ยืนยันในกล่องเตือนก่อนเปิด)
const agentFile = sid => path.join(app.getPath('userData'), 'agents', sid.replace(/[^\w-]/g, '_') + '.json');
const agentSave = a => { try { fs.mkdirSync(path.dirname(agentFile(a.sid)), { recursive: true }); fs.writeFileSync(agentFile(a.sid), JSON.stringify({ root: a.ws.root, messages: a.messages.slice(-400) })); } catch { /* ดิสก์เต็ม/สิทธิ์: ยังทำงานต่อได้ แค่ไม่จำหลังปิดแอป */ } };
const agentLoad = sid => { try { return JSON.parse(fs.readFileSync(agentFile(sid), 'utf8')); } catch { return null; } };
h('desk:agentNeedKey', () => !settings.key);
h('desk:agentClearKey', () => { settings.key = ''; if (settings.dex) settings.dex.who = ''; save(); return true; }); // ออกจากระบบที่เว็บ: คนถัดไปที่ล็อกอินต้องได้ key ของตัวเอง ไม่ใช่ของบัญชีก่อนหน้า
h('desk:agentSetKey', (_, key) => { if (!/^sk-(astra|kyber)-[0-9a-f]+$/.test(String(key))) return false; settings.key = String(key); save(); return true; });
h('desk:agentLive', async (_, sid) => { const a = agents.get(String(sid)); return a?.browser ? await a.browser.live().catch(() => null) : null; }); // จอสดของเบราว์เซอร์ซ่อน + เมาส์ของแต่ละ agent
h('desk:agentStop', (_, sid) => { const a = agents.get(String(sid)); a?.ac?.abort(); a?.ws?.stopAll(); return true; });
h('desk:agentSteer', (_, sid, text, images) => { const a = agents.get(String(sid)); if (!a?.ac) return false; a.ws.hear?.(text); a.inbox.push({ text: '[ผู้ใช้พิมพ์แทรกระหว่างทำงาน] ' + String(text).slice(0, 20000), images: Array.isArray(images) ? images.filter(u => typeof u === 'string' && /^data:image\//.test(u) && u.length < 8e6).slice(0, 4) : [] }); a.steer?.now?.(); return true; }); // แทรกแล้วมีผลทันที: ตัดคำตอบที่โมเดลกำลังพิมพ์ แล้วเริ่มรอบใหม่ (ระหว่างรันเครื่องมือ: เห็นทันทีที่เครื่องมือเสร็จ)
h('desk:agentUndo', async (_, sid, step) => { const a = agents.get(String(sid)); return a?.ws ? await (step != null ? a.ws.undoTo(+step) : a.ws.undo()) : []; });
h('desk:agentAnswer', (_, sid, id, text) => { const a = agents.get(String(sid)), f = a?.asks?.get(String(id)); if (!f) return false; a.asks.delete(String(id)); f(String(text ?? '').slice(0, 4000)); return true; });
// เปิดไฟล์ผลลัพธ์ที่ Agent ทำ (เฉพาะในโฟลเดอร์งาน) ด้วยโปรแกรมของเครื่อง
const RUNNABLE = /\.(exe|com|scr|pif|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|msi|msp|lnk|url|reg|jar|cpl|dll|appref-ms|application|sh|command|desktop|appimage|app|scpt|py|pyw)$/i;
h('desk:agentOpen', async (_, k, p) => { const r = rootOf(k || 'chat'), f = path.resolve(r, String(p || '.')); if (f !== r && !f.startsWith(r + path.sep)) throw new Error('ไฟล์อยู่นอกโฟลเดอร์งาน'); if (RUNNABLE.test(f)) { shell.showItemInFolder(f); return true; } const e = await shell.openPath(f); if (e) throw new Error(e); return true; }); // ไฟล์ที่รันได้: เปิดโฟลเดอร์ให้ดูแทน ไม่รันให้
h('desk:agentReset', (_, sid) => { const a = agents.get(String(sid)); a?.ac?.abort(); a?.ws?.stopAll(); a?.remote?.stop(); agents.delete(String(sid)); try { fs.rmSync(agentFile(String(sid)), { force: true }); } catch { /* ไม่มีไฟล์ */ } return true; });
h('desk:agentCommands', async (_, k) => [...await projectCommands(rootOf(k || 'chat')), ...Object.values(settings.plugins || {}).flatMap(p => p.commands || [])]);
// ---------- ปลั๊กอิน (แบบ Claude Code): ชุด MCP server + คำสั่งลัด + กติกา + hook ติดตั้งจากแคตตาล็อกของเว็บหรือลิงก์ manifest ----------
h('desk:plugins', () => Object.values(settings.plugins || {}).map(p => ({ name: p.name, title: p.title, description: p.description, version: p.version, mcp: Object.keys(p.mcpServers), commands: p.commands.map(c => c.name), hasRules: !!p.rules, hook: p.hooks?.after_edit || null })));
h('desk:pluginInstall', async (_, src, envValues = {}) => {
  let m = src;
  if (typeof src === 'string') { if (!/^https:\/\//.test(src)) throw new Error('ต้องเป็นลิงก์ https ของไฟล์ manifest (.json)'); const r = await fetch(src, { signal: AbortSignal.timeout(15e3) }); if (!r.ok) throw new Error('โหลด manifest ไม่ได้ HTTP ' + r.status); m = await r.json(); }
  const p = cleanPlugin(m);
  const what = [...Object.entries(p.mcpServers).map(([n, c]) => `• MCP ${n}: ${c.command} ${c.args.join(' ')}${envLine(c)}`), p.hooks ? `• รันหลังแก้ไฟล์ทุกครั้ง: ${p.hooks.after_edit}` : '', p.commands.length ? `• คำสั่งลัด: ${p.commands.map(c => '/' + c.name).join(' ')}` : '', p.rules ? '• เพิ่มกติกาให้ Agent' : ''].filter(Boolean).join('\n');
  const r = await dialog.showMessageBox(web, { type: Object.keys(p.mcpServers).length || p.hooks ? 'warning' : 'question', title: 'ติดตั้งปลั๊กอิน', message: `ติดตั้ง "${p.title}"?`, detail: `${p.description}\n\n${what}\n\nโปรแกรมด้านบนจะรันในเครื่องคุณเมื่อ Agent ทำงาน ติดตั้งเฉพาะปลั๊กอินที่เชื่อถือได้`, buttons: ['ติดตั้ง', 'ยกเลิก'], defaultId: 1, cancelId: 1, noLink: true });
  if (r.response !== 0) return false;
  p.envValues = Object.fromEntries(p.envAsk.map(k => [k, String(envValues?.[k] ?? '').slice(0, 500)]));
  settings.plugins = { ...settings.plugins, [p.name]: p }; save(); await mcp?.close(); mcp = null; return true;
});
h('desk:pluginRemove', async (_, name) => { if (settings.plugins?.[name]) { delete settings.plugins[name]; save(); await mcp?.close(); mcp = null; } return true; });
// ตั้งค่า Codex / Claude Code / OpenCode ให้ใช้ AstraCode: เขียนไฟล์ config ให้ (ยืนยันด้วยหน้าต่างของแอปก่อน · สำรองไฟล์เดิมเป็น .bak)
h('desk:setupTool', async (_, tool, key, model) => {
  if (!SETUP_TOOLS.includes(tool) || !/^sk-(astra|kyber)-[0-9a-f]+$/.test(String(key)) || !/^[\w.:-]{1,120}$/.test(String(model))) throw new Error('ข้อมูลไม่ถูกต้อง');
  const r = await dialog.showMessageBox(web, { type: 'question', title: 'ตั้งค่า ' + tool, message: `ให้ ${tool} ใช้ Kyber (โมเดล ${model})?`, detail: 'แอปจะแก้ไฟล์ตั้งค่าของโปรแกรมนั้นให้ และสำรองไฟล์เดิมไว้เป็น .bak · ปิดโปรแกรมแล้วเปิดใหม่หลังตั้งค่า', buttons: ['ตั้งค่าเลย', 'ยกเลิก'], defaultId: 0, cancelId: 1, noLink: true });
  if (r.response !== 0) return null;
  return setupTool(tool, { site: SITE, key: String(key), model: String(model) });
});
// Git ของโฟลเดอร์งาน: ดูสถานะ / diff / commit (ปุ่มในแชต)
h('desk:agentGit', async (_, k, action, msg) => {
  const r = rootOf(k || 'chat'), q = s => process.platform === 'win32' ? '"' + s.replace(/"/g, '""') + '"' : "'" + s.replace(/'/g, "'\\''") + "'";
  const cmd = action === 'diff' ? 'git diff --stat && git diff' : action === 'commit' ? `git add -A && git commit -m ${q(String(msg || 'Kyber Agent').slice(0, 500))}` : 'git status --short --branch';
  const x = await runCmd(r, cmd, { timeout: 60e3 }); return { code: x.code, out: (x.stdout + (x.stderr ? '\n' + x.stderr : '')).slice(0, 150000) };
});
// กันข้อความจากคนนอกสั่ง AI (outside.js): ถามแม้อยู่โหมดไม่ถาม เพราะขั้นนี้อาจไม่ใช่ความต้องการของผู้ใช้
const doubt = a => async (h, name, args) => (h.soft && !['auto', 'yolo'].includes(a.mode)) || (await askUser(a, { ...doubtText(h, name, args), warn: true })) === 'yes';
async function approve(a, req) {
  if (a.mode === 'yolo') return true;
  const auto = a.mode === 'auto', edits = a.mode === 'edits' || auto;
  if (req.kind === 'read' || req.kind === 'net' || req.kind === 'none') { if (!req.outside) return true; }
  else if (!req.outside && !req.danger && ((req.kind === 'edit' && edits) || (req.kind === 'bash' && auto))) return true;
  if (a.allowAll?.has(req.kind) && !req.outside && !req.danger) return true;
  const what = req.kind === 'bash' ? `รันคำสั่ง (ใน ${req.cwd}):\n\n${String(req.args.command).slice(0, 1500)}` : `${req.name} ${req.args.path || req.args.url || ''}${req.diff ? '\n\n' + req.diff.split('\n').slice(0, 40).join('\n') : ''}`;
  const r = await askUser(a, { en: req.outside ? 'Allow access to a file outside the work folder?' : req.danger ? 'This command may delete or change data. Allow it?' : req.kind === 'bash' ? 'Allow this command?' : 'Allow this file change?', title: req.outside ? 'Agent ขอแตะไฟล์นอกโฟลเดอร์งาน' : req.danger ? 'คำสั่งนี้อาจลบหรือเปลี่ยนแปลงข้อมูล ตรวจก่อนอนุญาต' : 'Agent ขออนุญาต', detail: `โฟลเดอร์งาน: ${a.ws.root}\n\n${what}`, warn: req.danger || req.outside, allowAllLabel: req.danger || req.outside ? null : `อนุญาต${req.kind === 'bash' ? 'ทุกคำสั่ง' : 'ทุกการแก้ไฟล์'}ในงานนี้` });
  if (r === 'all') (a.allowAll ||= new Set()).add(req.kind);
  return r === 'yes' || r === 'all';
}
// ถามผู้ใช้: หน้าต่างของ Windows · ถ้าเปิดสั่งจากมือถือไว้ ส่งคำถามไปให้กดจากมือถือได้ด้วย (ใครตอบก่อนใช้คำตอบนั้น)
async function askUser(a, { title, en, detail, warn, allowAllLabel }) {
  const ac = new AbortController(), buttons = ['อนุญาต', ...(allowAllLabel ? [allowAllLabel] : []), 'ไม่อนุญาต'];
  a.ac?.signal.addEventListener('abort', () => ac.abort(), { once: true }); // กดหยุด/งานถูกแทนที่: ปิดหน้าต่างขออนุญาตที่ค้าง (ถือว่าไม่อนุญาต) ไม่ให้งานค้างรอ
  const local = barSid === a.sid && bar?.visible() ? bar.ask({ kind: 'run', what: title, en, text: detail.slice(0, 2000), all: !!allowAllLabel }, ac.signal) : dialog.showMessageBox(webShown(), { type: warn ? 'warning' : 'question', title: 'Kyber Agent', message: title, detail, buttons, defaultId: 0, cancelId: buttons.length - 1, noLink: true, signal: ac.signal })
    .then(r => r.response === 0 ? 'yes' : allowAllLabel && r.response === 1 ? 'all' : 'no');
  const remote = a.remote ? a.remote.ask({ title, detail: detail.slice(0, 3000), allowAll: !!allowAllLabel }) : new Promise(() => {});
  const ans = await Promise.race([local, remote]); ac.abort(); a.remote?.cancelAsk(); return ans;
}
// HTML → PDF ด้วย Chromium ของแอป (ฟอนต์ไทยของเครื่องใช้ได้เลย)
async function htmlToPdf(html) {
  const w = new BrowserWindow({ show: false, webPreferences: { partition: 'preview', sandbox: true, javascript: false } });
  try { await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html)); return await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, margins: { marginType: 'default' } }); } finally { w.destroy(); }
}
// Connector ออนไลน์ (Remote MCP ที่เชื่อมบนเว็บ) ผ่านเซิร์ฟเวอร์: token อยู่ที่เซิร์ฟเวอร์ ไม่ลงเครื่อง
let mlist = { at: 0, data: [] };
const modelList = async () => { if (Date.now() - mlist.at < 10 * 60e3 && mlist.data.length) return mlist.data; const r = await fetch(SITE + '/v1/models', { headers: { authorization: 'Bearer ' + settings.key } }); const d = r.ok ? await r.json() : {}; mlist = { at: Date.now(), data: d.data || [] }; return mlist.data; };
let texts; const prompts = () => (texts ||= promptSync({ site: SITE, key: () => settings.key, file: path.join(app.getPath('userData'), 'agent-prompts.json') }))(); // ข้อความระบบของ Agent ที่แก้จากหลังบ้าน
const remoteCall = async (name, args) => { const r = await fetch(SITE + '/v1/mcp/call', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key }, body: JSON.stringify({ name, args }) }); const d = await r.json().catch(() => ({})); return d.text ?? ('Error: ' + (d.error?.message_th || d.error?.message || 'HTTP ' + r.status)); };
// จับภาพหน้าเว็บ (เช่น dev server) ในหน้าต่างซ่อน ให้ Agent ตรวจ UI ด้วยตา
async function shotUrl(url, width, wait = 1500) {
  const w = new BrowserWindow({ show: false, width, height: 900, webPreferences: { partition: 'preview', sandbox: true, contextIsolation: true, offscreen: true } });
  const logs = []; w.webContents.on('console-message', (e, level, message, line, src) => { if (level >= 2 && logs.length < 30) logs.push(`[${level === 3 ? 'error' : 'warn'}] ${String(message).slice(0, 300)}${src ? ` (${String(src).split('/').pop()}:${line})` : ''}`); }); // error/warning ในหน้าเว็บ ให้ Agent เห็นโดยไม่ต้องให้ผู้ใช้แคป
  try { const res = w.loadURL(url).catch(x => logs.push('[load] ' + x.message)); await Promise.race([res, new Promise((_, no) => setTimeout(() => no(new Error('โหลดหน้าเว็บไม่ทันใน 20 วินาที')), 20e3))]); await new Promise(ok => setTimeout(ok, wait)); const img = await w.webContents.capturePage(), jpg = img.resize({ width: Math.min(width, 1280) }).toJPEG(75); const canvases = await w.webContents.executeJavaScript('document.querySelectorAll("canvas").length').catch(() => null), layout = await w.webContents.executeJavaScript(LAYOUT_PROBE).catch(() => []); return { image: 'data:image/jpeg;base64,' + jpg.toString('base64'), logs, bytes: jpg.length, canvases, layout, width }; }
  finally { w.destroy(); }
}
h('desk:agentRun', (e, o = {}) => runTask({ ...o, preApproved: false }, e.sender)); // preApproved ใช้ได้เฉพาะงานที่แอปสั่งเอง (มือถือ / คิว) หน้าเว็บตั้งเองไม่ได้
// lane = { dir, home } งานของ OpenDex ที่ทำในสำเนาของโฟลเดอร์ (dexjobs.js) · ความจำ hook และสมุดงานยังเป็นของโฟลเดอร์จริง
async function runTask(o = {}, sender, lane = null) {
  if (!settings.key) throw new Error('ยังไม่ได้เชื่อม API key ของแอป');
  const sid = String(o.sid || '').slice(0, 80), mode = MODES.includes(o.mode) ? o.mode : 'ask', model = String(o.model || '').slice(0, 120), root = lane ? lane.dir : rootOf(o.slot || 'chat'), home = lane ? lane.home : root;
  if (!sid || !model) throw new Error('ข้อมูลไม่ครบ');
  let a = agents.get(sid);
  // หน้าเว็บส่งงานใหม่ทั้งที่งานเดิมยังวิ่ง = หน้าเว็บไม่รู้ว่างานเดิมยังทำอยู่ (รีเฟรช/เปิดแชตใหม่/งานค้าง) เพราะถ้ารู้ หน้าเว็บจะส่งเป็นข้อความแทรกแทน
  // → หยุดงานเดิมแล้วรอให้จบจริง (ประวัติไม่ชนกัน) แล้วทำงานใหม่ · เดิมตอบ "Agent กำลังทำงานอยู่ในแชตนี้" ทุกข้อความจนต้องปิดแอป
  if (a && a.ac) {
    a.ac.abort(); a.ws?.stopAll();
    await Promise.race([a.running, new Promise(ok => setTimeout(ok, 15e3))]);
    if (a.ac) throw new Error('Agent งานเดิมยังหยุดไม่ได้ กดปุ่มหยุด หรือปิดแอปจากถาดแล้วเปิดใหม่');
  }
  // เปิดโหมดทำเองครั้งแรกของงาน: ยืนยันด้วยหน้าต่าง Windows (หน้าเว็บสั่งเองไม่ได้)
  if (['edits', 'auto', 'yolo'].includes(mode) && a?.okMode !== mode && !o.preApproved) {
    const r = await dialog.showMessageBox(web, { type: 'warning', title: 'เปิดโหมดทำงานเอง?', message: mode === 'yolo' ? '⚠ Agent จะทำทุกอย่างโดยไม่ถามเลย' : mode === 'auto' ? 'Agent จะแก้ไฟล์และรันคำสั่งได้เองโดยไม่ถาม' : 'Agent จะแก้ไฟล์ได้เองโดยไม่ถาม (ยังถามก่อนรันคำสั่ง)', detail: mode === 'yolo' ? `รวมคำสั่งลบไฟล์ ติดตั้งโปรแกรม git push และไฟล์นอกโฟลเดอร์ ${root} (ทั้งเครื่อง)\nถ้า AI เข้าใจผิด ข้อมูลอาจหายถาวรและย้อนไม่ได้ ควรใช้กับโฟลเดอร์ที่สำรองไว้แล้ว · หยุดได้ทุกเมื่อด้วยปุ่มหยุด` : `เฉพาะในโฟลเดอร์ ${root}\nคำสั่งอันตรายและไฟล์นอกโฟลเดอร์ยังถามทุกครั้ง · ย้อนไฟล์ที่ Agent แก้ได้จากปุ่มในแชต`, buttons: ['เปิดโหมดนี้', 'ยกเลิก'], defaultId: 1, cancelId: 1, noLink: true });
    if (r.response !== 0) throw new Error('ยกเลิกแล้ว');
  }
  const rid = String(o.rid || Math.random().toString(36).slice(2, 10)).slice(0, 40); // รหัสงานรอบนี้: หน้าเว็บกรองเหตุการณ์ของงานเดิมที่เพิ่งถูกหยุดออก
  const tell = d => { if (sender && !sender.isDestroyed()) sender.send('desk:agentEv', { sid, rid, ...d }); a?.remote?.push({ sid, ...d }); if (barSid === sid) barEvent(d); };
  if (!a || a.ws.root !== path.resolve(root)) {
    const saved = agentLoad(sid);
    a = { sid, messages: saved && path.resolve(saved.root) === path.resolve(root) ? saved.messages : [], mode, inbox: [] };
    // hooks ในโฟลเดอร์ (.astra/hooks.json) = คำสั่งที่จะรันเองหลังแก้ไฟล์ → ต้องยืนยันครั้งแรกต่อโฟลเดอร์/เนื้อหา
    const ph = await projectHooks(root), sig = ph && [ph.after_edit, ph.before_bash].filter(Boolean).join('\n'); // จำทั้งสองคำสั่ง: แก้ไฟล์ hooks.json ทีหลังต้องยืนยันใหม่
    let hooks = ph || Object.values(settings.plugins || {}).find(p => p.hooks)?.hooks || null; // hook ของปลั๊กอินยืนยันแล้วตอนติดตั้ง
    if (ph && settings.trustedHooks?.[path.resolve(home)] !== sig) {
      const r = await dialog.showMessageBox(web, { type: 'warning', title: 'โปรเจกต์นี้มี hook', message: 'ให้ Agent รันคำสั่งของโปรเจกต์นี้เอง?', detail: [ph.after_edit && 'หลังแก้ไฟล์ทุกครั้ง: ' + ph.after_edit, ph.before_bash && 'ก่อนรันคำสั่งทุกครั้ง: ' + ph.before_bash].filter(Boolean).join('\n'), buttons: ['อนุญาต', 'ไม่ใช้ hook'], defaultId: 1, cancelId: 1, noLink: true });
      if (r.response === 0) { settings.trustedHooks = { ...settings.trustedHooks, [path.resolve(home)]: sig }; save(); } else hooks = null;
    }
    a.ws = new Workspace(root, { hooks, kyber: { site: SITE, key: () => settings.key }, ask: req => approve(a, req), browse: async x => await browseTermsOk() ? (a.browser ||= createBrowsers({ BrowserWindow })).run(x) : { text: BROWSE_TERMS.refused }, onTodos: t => { a.todos = t; tell({ type: 'todos', todos: t }); }, shot: shotUrl, pageCheck: async (u, wait) => { const r = await shotUrl(u, 1280, wait); r.mobile = (await shotUrl(u, 390, Math.min(wait, 800)).catch(() => null))?.layout || []; return r; }, // จอคอม + จอมือถือ (ตรวจการจัดวาง) // check_page: เปิดไฟล์ HTML/three.js จริง ดู error + ภาพ
      search: async q => { const r = await fetch(SITE + '/v1/web_search', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key }, body: JSON.stringify({ query: q }) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error?.message_th || d.error?.message || 'ค้นเว็บไม่ได้'); return d.results || []; },
      // ผู้ช่วยค้น: บทสนทนาแยก เครื่องมืออ่านอย่างเดียว ใช้โมเดลประหยัดถ้าหน้าเว็บส่งมา
      subagent: async (title, prompt, type = 'explore') => { // ผู้ช่วยตามหน้าที่ (แบบ Claude Code): explore ค้นเร็ว · plan ออกแบบแผน · general ค้นทั่วไป · บริบทแยกจากตัวหลัก
        const sub = [{ role: 'system', content: agentSystem({ helper: true, prompts: await prompts(), root: a.ws.root, os: process.platform, rules: '', old: oldRules((type === 'plan' && a.strong) || a.subModel || a.helper || a.model) }) + '\n\n' + (SUB_ROLE[type] || SUB_ROLE.general) }, { role: 'user', content: prompt }];
        await runAgent({ base: SITE + '/v1', key: settings.key, model: (type === 'plan' && a.strong) || a.subModel || a.helper || a.model, agent: { id: 'helper-' + (a.helpers = (a.helpers || 0) + 1), name: title, role: 'helper' }, messages: sub, watch: a.watch, doubt: doubt(a), tools: AGENT_TOOLS.filter(t => SUB_TOOLS.has(t.function.name)), callTool: (n, x) => SUB_TOOLS.has(n) ? a.ws.call(n, x) : 'Error: ผู้ช่วยใช้ได้แค่อ่าน/ค้น', onEvent: d => { if (d.type === 'tool') tell({ type: 'sub', title, name: d.name, args: d.args }); if (d.type === 'usage') tell(d); }, signal: a.ac?.signal, maxRounds: 25, depth: 1, spill: (t, i) => a.ws.spill(t, i) });
        return sub.filter(m => m.role === 'assistant' && m.content).at(-1)?.content || '(ผู้ช่วยไม่ได้รายงานอะไร)';
      } });
    if (lane) a.ws.home = home; a.map = await projectMap(a.ws.root).catch(() => ({ text: '', checks: [] })); // แผนที่โปรเจกต์ + คำสั่งตรวจงาน (ใส่ใน system ตอนเริ่ม session)
    if (!a.messages.length) {
      const deps = await fs.promises.readFile(path.join(a.ws.root, 'package.json'), 'utf8').catch(() => ''); a.threeOn = /"three"\s*:/.test(deps); const P = await prompts(), code = o.style !== 'work', table = layered(o.model, P);
      a.messages.push({ role: 'system', content: agentSystem({ model: o.model, prompts: P, code, extra: builtinSkills({ text: '', deps, code, table }) + '\n\n' + skillIndex(table) + memoryBlock(await memoryRead(home)) + await require('./deeptools').readNote(a.ws).then(n => n.text ? '\n\nNotebook of this project (project_notes):\n' + n.text : '').catch(() => ''), root: a.ws.root, os: `${process.platform} ${require('os').release()}`, map: a.map.text, rules: [await projectRules(a.ws.root), ...Object.values(settings.plugins || {}).filter(p => p.rules).map(p => `(ปลั๊กอิน ${p.title})\n${p.rules}`)].filter(Boolean).join('\n\n') }) });
      for (const m of (Array.isArray(o.history) ? o.history : []).slice(-10)) if (['user', 'assistant'].includes(m?.role) && typeof m.content === 'string') a.messages.push({ role: m.role, content: m.content.slice(0, 8000) }); // แชตเดิมที่ยังไม่เคยมีไฟล์ session
    }
    agents.set(sid, a);
  }
  a.mode = mode; if (mode !== 'plan' && mode !== 'ask') a.okMode = mode; a.allowAll = null; a.screenYes = new Set(); a.inbox = []; a.model = model; a.subModel = String(o.subModel || '').slice(0, 120) || null;
  a.ws.runFrom = a.ws.step + 1; a.cost = { charge: 0, pct: 0 };
  // ข้อความผู้ใช้: แนบรูป (ภาพหน้าจอ) และเนื้อหาไฟล์ที่อ้างด้วย @พาธ (เฉพาะในโฟลเดอร์งาน สูงสุด 5 ไฟล์)
  const typed = String(o.text || '').slice(0, 100000), order = orderOf(typed); let text = order.text; // /ways <งาน>: ลองหลายทางแล้วเก็บทางที่ผ่าน · /goal <งาน>: ปรับจนถึงตัวเลขที่ตั้ง
  if (!a.ws.heard) for (const m of a.messages) if (m.role === 'user' && typeof m.content === 'string' && !m.content.startsWith('[')) a.ws.hear(m.content); a.ws.hear(typed);
  const refs = [...new Set([...text.matchAll(/(?:^|\s)@([\w./\\-]+)/g)].map(m => m[1]))].slice(0, 5);
  for (const p of refs) { const f = path.resolve(a.ws.root, p); if (f.startsWith(a.ws.root + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile() && fs.statSync(f).size < 300e3) text += `\n\n[ไฟล์ ${p}]\n${fs.readFileSync(f, 'utf8').slice(0, 30000)}`; }
  if (!a.rbxOn && settings.robloxToken && (ROBLOX_RE.test(text) || rbxUp()?.connected())) { a.rbxOn = true; text += `\n\n[Kyber skill]\n${ROBLOX_SKILL}${rbx?.connected() ? `\n(Roblox Studio is connected now: place "${rbx.place()}")` : '\n(Roblox Studio is not connected yet: if the roblox tool says so, ask the user to open Studio with the Kyber Studio plugin and allow 127.0.0.1.)'}`; } // งาน Roblox: ใส่สกิลครั้งแรก
  a.skillsLoaded ||= new Set(a.threeOn ? ['threejs'] : []); if (a.rbxOn) a.skillsLoaded.add('roblox'); text += skillsFor(text, a.skillsLoaded); a.threeOn = a.skillsLoaded.has('threejs'); // สกิลที่ตรงกับคำสั่ง (ภาพ / 3D): ใส่ครั้งแรกที่เจอ ที่เหลือโหลดด้วยเครื่องมือ skill // งาน 3D: ใส่สกิล Three.js ครั้งแรกที่เจอ (ไม่ใส่ซ้ำทุกข้อความ)
  if (o.style === 'work') text += '\n\n[โหมดงานทั่วไป] ผู้ใช้ไม่ใช่โปรแกรมเมอร์: อธิบายด้วยภาษาง่าย ไม่โชว์โค้ดถ้าไม่จำเป็น ทำผลลัพธ์เป็นไฟล์ที่เปิดใช้ได้เลย (Word/Excel/PowerPoint/PDF ด้วย make_document) บอกชื่อไฟล์ที่ได้ตอนจบ ถามด้วย ask_user เมื่อข้อมูลไม่พอ';
  if (o.style === 'bar') text += BAR_NOTE;
  if (mode === 'plan') text += '\n\n[โหมดวางแผน] ห้ามแก้ไฟล์หรือรันคำสั่ง: สำรวจโค้ดด้วยเครื่องมืออ่าน แล้วเขียนแผนเป็นขั้นตอนชัดเจน (ไฟล์ที่จะแก้ แก้อะไร ตรวจผลอย่างไร) ให้ผู้ใช้อนุมัติก่อนลงมือ';
  const imgs = (Array.isArray(o.images) ? o.images : []).filter(x => typeof x === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(x) && x.length < 4e6).slice(0, 4);
  const rules = oldRules(model) || !Array.isArray(o.rules) ? [] : o.rules.filter(r => typeof r === 'string' && r.trim()).slice(0, 40).map(r => r.slice(0, 200)), said = rulesText(rules); // กฎที่ผู้ใช้เก็บไว้บนเว็บ: บอกครั้งแรกและเมื่อเปลี่ยน
  if (said !== (a.rulesSaid || '')) { a.rulesSaid = said; text += '\n\n[Kyber rules]' + (said || '\nThe user removed all saved rules. Do not follow the earlier ones.'); }
  a.messages.push({ role: 'user', content: imgs.length ? [{ type: 'text', text }, ...imgs.map(url => ({ type: 'image_url', image_url: { url } }))] : text });
  const ac = a.ac = new AbortController(); a.ws.signal = ac.signal; let ended; a.running = new Promise(ok => { ended = ok; });
  a.lastOpts = { ...o, text: '', images: [], history: [] }; // งานจากมือถือใช้ค่าเดียวกับงานล่าสุดบนคอม (โมเดล โหมด โฟลเดอร์)
  a.fromPhone = text => { if (a.ac) return; const n0 = a.messages.length; runTask({ ...a.lastOpts, text: '[สั่งจากมือถือ] ' + text, rid: 'm' + Date.now().toString(36), preApproved: true }, web && !web.isDestroyed() ? web.webContents : null).catch(x => a.remote?.push({ type: 'error', text: String(x.message).slice(0, 300) })).finally(() => saveReply(a, n0)); };
  if (o.remote && !a.remote && a.remoteGone !== +o.chatId) a.remote = await remoteStart(a, o.chatId).catch(x => { tell({ type: 'info', text: 'สั่งจากมือถือ: ' + x.message }); return null; });
  const hub = makeHub({ site: SITE, key: settings.key }), rtools = await hub.has().catch(() => false) ? [CONNECTORS_TOOL] : []; // Connector: เครื่องมือเดียวแบบโหลดเท่าที่ใช้ (เดิมส่งคำอธิบายทุกเครื่องมือทุกรอบ)
  // ชุดเครื่องมือเดียวกันทุกโหมด (โหมดวางแผนกันไว้ใน callTool แทน) → สลับ วางแผน ↔ ลงมือ แล้ว prompt cache ยังใช้ต่อได้ · android_tools ใส่เมื่องานเกี่ยวกับ Android (เปิดแล้วคงไว้ทั้ง session)
  a.android ||= await wantsAndroid(a.ws.root, text).catch(() => false);
  a.fit = await toolFit(a.ws.root, order.on + text, a.fit).catch(() => a.fit || {});
  let tools = [...toolsFor({ android: a.android, ...a.fit, plan: !['plan', 'yolo'].includes(mode) }), ...OFFICE_TOOLS, ASK_TOOL, ...rtools, ...(process.platform === 'win32' && settings.screenNever !== true ? [COMPUTER_TOOL] : [])];
  if (hasMcp()) { try { await mcpUp(); tools = [...tools, ...mcp.tools]; } catch (x) { tell({ type: 'info', text: 'MCP: ' + x.message }); } }
  if (rbxUp() && (a.rbxOn || rbx.connected() || ROBLOX_RE.test(text))) tools = [...tools, ROBLOX_TOOL];
  if (CLIP && (o.style === 'work' || /คลิป|วิดีโอ|วีดีโอ|ตัดต่อ|video|clip|\.(mp4|mov|mkv|webm)\b/i.test(text))) tools = [...tools, CLIP.CLIP_TOOL]; // ตัดคลิป: งาน Harness หรือพูดถึงวิดีโอ
  tools = [...tools, MAKE_PLUGIN_TOOL]; // AI สร้างปลั๊กอินให้ตัวเอง (สกิล/คำสั่งลัดติดตั้งเลย · MCP ต้องยืนยัน) // Roblox: ใส่เครื่องมือเมื่อ Studio ต่ออยู่หรือคำสั่งพูดถึง Roblox
  a.asks = new Map(); a.outputs = new Set(); a.failed = '';
  a.watch ||= newWatch(); a.watch.hear(a.messages);
  const callTool = async (name, args, c) => {
    if (name === 'browser' && c?.agent) args = { ...args, _agent: c.agent }; // ทีม AI: ระบุว่าเมาส์ในเบราว์เซอร์เป็นของใคร
    if (mode === 'plan' && !READ_ONLY.has(name) && !['ask_user', 'read_document'].includes(name)) return 'Error: โหมดวางแผน: ใช้ได้เฉพาะเครื่องมืออ่าน/ค้น (ห้ามแก้ไฟล์ รันคำสั่ง หรือเรียกเครื่องมือภายนอก) เขียนแผนให้ผู้ใช้อนุมัติก่อน';
    if (name === 'computer') { if (!await screenTurn(a)) return 'Error: another job is using the real screen of this computer. Do the steps that do not need the screen first, use the browser tool for web pages, then try again.'; barAdopt(a); return computerTool(args, { ...await screenCtx(), agent: c?.agent, task: a }); }
    if (name === 'ask_user') { const id = 'q' + Date.now(); tell({ type: 'ask', id, question: String(args.question || '').slice(0, 1000), options: (Array.isArray(args.options) ? args.options : []).map(String).slice(0, 6) }); const ans = await new Promise((ok, no) => { a.asks.set(id, ok); ac.signal.addEventListener('abort', () => no(new Error('หยุดแล้ว'))); }); tell({ type: 'answered', id, text: ans }); a.ws.hear(ans); return 'คำตอบของผู้ใช้: ' + ans; }
    if (name === 'make_document' || name === 'read_document') {
      const f = a.ws.abs(args.path), out = !a.ws.inside(f), kind = name === 'make_document' ? 'edit' : 'read';
      if (mode === 'plan' && kind === 'edit') return 'Error: โหมดวางแผน สร้างไฟล์ไม่ได้';
      if (!await approve(a, { name, kind, args, outside: out, danger: false, cwd: a.ws.cwd })) return 'Error: ผู้ใช้ไม่อนุญาต';
      if (kind === 'read') return readDocument(f);
      await a.ws.keep(f); const r = await makeDocument(f, args, { pdf: htmlToPdf, root: a.ws.root }); a.outputs.add(a.ws.rel(f)); return r;
    }
    if (name === 'roblox' && args?.op === 'look') return robloxLook(rbx, args, await screenCtx());
    if (name === 'roblox') return robloxTool(rbx, args);
    if (name === 'video_clip' && CLIP) { try { return await CLIP.clipTool(args, { root: a.ws.root, signal: ac.signal, events: { push: e => tell(e.type === 'video' ? { type: 'info', text: 'เรนเดอร์เสร็จ: ' + e.path } : e) }, api: (p, init = {}) => fetch(SITE + p, { ...init, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key, ...(init.headers || {}) } }) }); } catch (x) { return 'Error: ' + x.message; } }
    if (name === 'connectors') return hub.run(args);
    if (name === 'make_plugin') return makePlugin(args);
    if (name.startsWith('rmcp_')) return remoteCall(name, args);
    if (mcp?.has(name)) return mcp.call(name, args);
    return a.ws.call(name, args);
  };
  const budget = +o.budget > 0 ? +o.budget : 0, t0 = Date.now(), stat = { rounds: 0, tools: 0 };
  // แจ้งเตือนเข้ามือถือเมื่องานจบ: งานนานเกิน 1 นาที หรือไม่ได้ดูหน้าจอแอปอยู่ (ลูกค้าเดินไปทำอย่างอื่น) · ส่งผ่าน Web Push ของบัญชี
  const phone = (ok, body) => { if (o.notify === false || (Date.now() - t0 < 60e3 && web && !web.isDestroyed() && web.isFocused())) return; fetch(SITE + '/v1/agent/notify', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key }, body: JSON.stringify({ chat_id: +o.chatId || 0, ok, body: String(body || o.text || '').slice(0, 300) }) }).catch(() => {}); };
  const onEvent = d => {
    if (d.type === 'usage') stat.rounds++; if (d.type === 'tool') stat.tools++;
    if (d.type === 'stats') { a.lastStats = d.stats; const x = d.stats, tt = [...x.ttft].sort((p, q) => p - q); stat.harness = { retries: x.retries, stuck: x.stuck, toolErrors: x.toolErrors, cacheHit: x.cacheHit, ttftMs: tt[tt.length >> 1] || 0, perTool: { ...x.perTool, _gated: { calls: x.gated || 0, errors: 0 }, _reviewed: { calls: x.reviewed || 0, errors: 0 } } }; return; } // สถิติตัวคุมรอบ: ส่งไปกับ agent/stat ไม่ส่งเข้าหน้าเว็บ
    if (d.type === 'usage' && d.usage?.astra) { a.cost.charge += d.usage.astra.charge_thb || 0; a.cost.pct += d.usage.astra.week_pct || 0; tell({ type: 'cost', ...a.cost }); if (budget && a.cost.charge >= budget && !ac.signal.aborted) { tell({ type: 'info', text: `ถึงเพดานงานนี้ ฿${budget} แล้ว หยุดให้ก่อน (สั่ง "ทำต่อ" ได้)` }); ac.abort(); } }
    tell(d);
  };
  const post = body => fetch(SITE + '/v1/chat/completions', { method: 'POST', signal: ac.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key }, body: JSON.stringify(body) });
  // โมเดลอ่านรูปได้ไหม (ถามเซิร์ฟเวอร์ครั้งแรกที่ใช้หน้าจอ) · ไม่ได้ = ใช้ตาช่วยที่หักลิมิตน้อยสุด
  let sc = null; const screenCtx = async () => sc ||= await modelList().then(ms => { const me = ms.find(m => m.id === model); const seeing = me ? me.vision !== false : true; return { seeing, eyes: seeing ? null : pickEyes(ms), post, goal: String(o.text || '').slice(0, 600) }; }).catch(() => ({ seeing: true }));
  // ที่ปรึกษาโมเดลแรง (หน้าเว็บส่งชื่อโมเดลมา เมื่อผู้ใช้เปิดไว้และแพลนมีโมเดลนั้น) · ไม่ส่ง = ปิด
  const advisorModel = typeof o.advisor === 'string' && o.advisor && o.advisor !== model && mode !== 'plan' ? o.advisor.slice(0, 120) : null, advisor = advisorModel ? makeAdvisor({ post, model: advisorModel }) : null;
  const checker = o.checker && typeof o.checker.model === 'string' && o.checker.model !== model && !oldRules(model) && !oldRules(o.checker.model) ? { model: o.checker.model.slice(0, 120), name: String(o.checker.name || o.checker.model).slice(0, 80) } : null; // /check: ตรวจงานก่อนส่ง
  try {
    const seeImages = (await screenCtx()).seeing !== false, ms0 = await modelList().catch(() => []), helperModel = pickHelper(ms0, model), strongModel = pickStrong(ms0, model); a.helper = helperModel; a.strong = strongModel && strongModel !== model ? strongModel : null; // strong = ผู้ตรวจรอบสองเมื่อตัวหลักเป็นรุ่นเล็ก
    a.steer = {};
    // /swarm [2-5] งาน: ทีม AI แบ่งงานทำพร้อมกัน แล้วตัวหลักรวมงาน+ตรวจต่อในรอบปกติด้านล่าง (แบ่งไม่ได้ = ทำตัวเดียวตามเดิม)
    const sw = parseSwarm(String(o.text || '')); let swarmed = false;
    if (sw && mode === 'plan') tell({ type: 'info', text: 'โหมดวางแผนแก้ไฟล์ไม่ได้: /swarm ทำแบบตัวเดียว (สลับเป็นโหมดทำเองเพื่อใช้ทีม)' });
    else if (sw?.task) {
      const r = await runSwarm({ task: sw.task, n: sw.n, root: a.ws.root, runAgent, agent: { base: SITE + '/v1', key: settings.key, model, effort: ['low', 'medium', 'high', 'xhigh', 'max', 'minimal', 'on'].includes(o.effort) ? o.effort : null, spill: (t, i) => a.ws.spill(t, i), watch: a.watch, doubt: doubt(a) },
        system: String(a.messages[0]?.content || ''), tools, readTools: SUB_TOOLS, callTool, onEvent, signal: ac.signal });
      if (r) { a.messages.push({ role: 'user', content: r.report }); swarmed = true; agentSave(a); }
    }
    const runSeg = async (segOpts = {}) => runAgent({ watch: a.watch, doubt: doubt(a), notices: () => a.ws.drainNotices(), planGate: !swarmed && (!['plan', 'yolo', 'auto'].includes(mode) || o.planGate === true), steer: a.steer, advisor, seeImages, holes: () => a.ws.holes(), recall: oldRules(model) ? null : t => require('./deeptools').recallRecipe(a.ws, t), backupModels: helperModel ? [helperModel] : [], /* โมเดลหลักล่มกลางงานและไม่มีตัวสำรองในหลังบ้าน: ให้ตัวผู้ช่วย (ถูกกว่า เสถียร ≥95%) ทำต่อ แทนงานค้างครึ่งทาง */ pinned: () => a.ws.pinnedNotes(), base: SITE + '/v1', key: settings.key, model, messages: a.messages, tools, callTool, onEvent, signal: ac.signal, maxRounds: Math.min(200, Math.max(5, +o.maxRounds || 80)), effort: ['low', 'medium', 'high', 'xhigh', 'max', 'minimal', 'on'].includes(o.effort) ? o.effort : /opus/i.test(model) ? 'high' : null, inbox: () => a.inbox.splice(0), onStep: () => ++a.ws.step,
      maxDurationMs: Math.min(600, Math.max(0, +o.maxMinutes || 0)) * 60e3, spill: (t, i) => a.ws.spill(t, i),
      checks: (a.map ||= await projectMap(a.ws.root).catch(() => ({ checks: [] }))).checks || [], verifyGate: o.verifyGate !== false && mode !== 'plan',
      visualReview: mode !== 'plan' && o.review !== false && strongModel && strongModel !== model && VISUAL_RE.test(String(o.text || '')) ? makeVisualReviewer({ post, model: strongModel }) : null, // งานภาพด้วยโมเดลเล็ก: โมเดลแรงดูภาพหน้าจอแล้วชี้จุดปรับ 1 ครั้ง
      review: checker && mode !== 'plan' ? makeChecker({ ws: a.ws, post, model: checker.model, name: checker.name, task: String(o.text || ''), rules, since: t0 }) : o.review === false || mode === 'plan' ? null : makeReviewer({ ws: a.ws, model: advisorModel || strongModel || model, task: String(o.text || '').slice(0, 4000), // ผู้ตรวจรอบสองใช้โมเดลเดียวกับงาน (รุ่นเล็กมักเตือนผิด)
        post: body => fetch(SITE + '/v1/chat/completions', { method: 'POST', signal: ac.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key }, body: JSON.stringify(body) }) }),
      onCheckpoint: () => { if (Date.now() - (a.savedAt || 0) > 5000) { a.savedAt = Date.now(); agentSave(a); } }, ...segOpts }); // บันทึกระหว่างทำ (ทุก ≥5 วินาที): แอปปิด/ค้างกลางงาน เปิดใหม่ทำต่อได้
    // งานยาว (ตั้งได้ถึง 24 ชม.): ครบรอบของช่วงแล้วไม่หยุด ต่อช่วงใหม่เองจนงานเสร็จ / ครบเวลา / ลิมิตหรือเพดานเงินหมด / ไม่คืบหน้า 2 ช่วงติด
    const hours = Math.min(24, Math.max(0, +o.hours || 0)), deadline = hours ? t0 + hours * 3600e3 : 0;
    const keepAwake = hours ? powerSaveBlocker.start('prevent-app-suspension') : null; // คอมไม่หลับระหว่างงานยาว (จอดับได้)
    a.stall = 0; a.lastMark = null;
    try {
      for (let seg = 1; ; seg++) {
        a.lastStats = null; const left = deadline - Date.now(), lastSeg = !hours || left < 30 * 60e3;
        await runSeg(hours ? { segment: !lastSeg, maxRounds: 60, maxDurationMs: Math.max(60e3, left) } : {});
        if (!hours || ac.signal.aborted || !a.lastStats?.capped || Date.now() >= deadline || seg >= 300) break;
        const done = (a.todos || []).filter(t => t.status === 'completed').length, mark = a.ws.changed().length + ':' + done;
        a.stall = a.lastMark === mark ? (a.stall || 0) + 1 : 0; a.lastMark = mark;
        if (a.stall >= 2) { tell({ type: 'info', text: 'งานยาว: 2 ช่วงล่าสุดไม่มีความคืบหน้า หยุดไว้ก่อน (สั่ง "ทำต่อ" ได้)' }); break; }
        const hLeft = Math.max(0, (deadline - Date.now()) / 3600e3);
        tell({ type: 'info', text: `งานยาว: ต่อช่วงที่ ${seg + 1} (เหลือเวลาราว ${hLeft.toFixed(1)} ชม.)` });
        a.messages.push({ role: 'user', content: `[Kyber Harness] Long run: segment ${seg} ended, about ${hLeft.toFixed(1)} hours left. Continue the same task from your todo list without redoing finished work. When everything is done and verified, give the final summary and stop.` });
        agentSave(a);
      }
    } finally { if (keepAwake != null) powerSaveBlocker.stop(keepAwake); }
    if (mode !== 'plan' && mode !== 'ask' && o.memory !== false && a.ws.changed().length) memoryLearn({ post, model: a.helper || model, root: home, task: String(o.text || ''), messages: a.messages }).then(l => { if (l?.length) tell({ type: 'info', text: `จำบทเรียนของโปรเจกต์ไว้ ${l.length} ข้อ (.kyber/memory.md)` }); }).catch(() => {}); // ความจำโปรเจกต์: จบงานที่แก้ไฟล์ → สรุปบทเรียนเก็บไว้ใช้งานหน้า
    phone(true, String(a.messages.filter(m => m.role === 'assistant' && m.content).at(-1)?.content || ''));
    tell({ type: 'done', changed: a.ws.changed(), outputs: [...new Set([...a.outputs, ...a.ws.changed()])].filter(p => !/\.(js|ts|py|css|json|lock|map)$/i.test(p) || a.outputs.has(p)).slice(0, 20), runFrom: a.ws.runFrom, final: String(a.messages.filter(m => m.role === 'assistant' && m.content).at(-1)?.content || '').slice(0, 4000) });
  } catch (x) {
    tell({ type: 'error', text: ac.signal.aborted ? 'หยุดแล้ว' : x.message, changed: a.ws.changed(), runFrom: a.ws.runFrom });
    if (!ac.signal.aborted) { a.failed = String(x.message).slice(0, 400); phone(false, x.message); }
    if (!ac.signal.aborted) { stat.error = String(x.message).slice(0, 300); if (!/HTTP 4\d\d|ยอดเงิน|ลิมิต|API key/i.test(x.message)) report('agent', x); }
    if (/API key/i.test(x.message) && /ไม่ถูกต้อง|invalid/i.test(x.message)) { settings.key = ''; save(); } // key ถูกลบที่เว็บ: ให้สร้างใหม่รอบหน้า
  } finally {
    if (a.ac === ac) a.ac = null; barDone(a); agentSave(a); a.remote?.flush(); ended(); a.browser?.close(); a.browser = null; // เบราว์เซอร์ซ่อนของงานนี้: ปิดเมื่องานจบ
    const err = stat.error; // สถิติไม่มีเนื้อหางาน: ใช้ดูว่าโมเดลไหนทำงาน Agent ได้ดี
    fetch(SITE + '/v1/agent/stat', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key }, body: JSON.stringify({ model, mode, rounds: stat.rounds, tools: stat.tools, ok: !err, ms: Date.now() - t0, charge: a.cost.charge, pct: a.cost.pct, error: err, version: app.getVersion(), os: process.platform, harness: stat.harness || null }) }).catch(() => {});
  }
  return true;
}
// ---------- งานตั้งเวลาบนเครื่อง (แบบ Cowork): แอปอยู่ที่ถาดแล้วรัน Agent เองตามเวลา บันทึกผลลงแชตใหม่ แจ้งเตือนเมื่อเสร็จ ----------
h('desk:schedules', () => settings.schedules || []);
h('desk:setSchedules', async (_, list) => {
  const clean = (Array.isArray(list) ? list : []).slice(0, 20).map(x => ({ id: String(x.id || Math.random().toString(36).slice(2, 8)).slice(0, 20), name: String(x.name || '').slice(0, 60), time: /^\d{2}:\d{2}$/.test(x.time) ? x.time : '08:00', days: (Array.isArray(x.days) ? x.days : [0, 1, 2, 3, 4, 5, 6]).map(Number).filter(d => d >= 0 && d <= 6), text: String(x.text || '').slice(0, 4000), model: String(x.model || '').slice(0, 120), mode: ['ask', 'edits', 'auto'].includes(x.mode) ? x.mode : 'edits', style: x.style === 'code' ? 'code' : 'work', on: x.on !== false }));
  const risky = clean.filter(x => x.on && x.mode !== 'ask' && !(settings.schedules || []).some(y => y.id === x.id && y.mode === x.mode && y.text === x.text));
  if (risky.length) { const r = await dialog.showMessageBox(web, { type: 'warning', title: 'งานตั้งเวลา', message: 'ให้ Agent ทำงานเองตามเวลาโดยไม่ถาม?', detail: risky.map(x => `• ${x.time} ${x.name || x.text.slice(0, 60)} (${x.mode === 'auto' ? 'ทำเองทั้งหมด' : 'แก้ไฟล์เอง'})`).join('\n') + '\n\nทำในโฟลเดอร์ที่เลือกไว้ในแชต · คำสั่งอันตรายยังถาม', buttons: ['อนุญาต', 'ยกเลิก'], defaultId: 1, cancelId: 1, noLink: true }); if (r.response !== 0) return false; }
  settings.schedules = clean; save(); return true;
});
setInterval(async () => {
  const now = new Date(), hm = now.toTimeString().slice(0, 5), day = now.toDateString();
  for (const x of settings?.schedules || []) {
    if (!x.on || x.time !== hm || !x.days.includes(now.getDay()) || x.last === day || !settings.key || !(settings.links || {}).chat) continue;
    x.last = day; save();
    const ses = web.webContents.session, post = (u, body) => ses.fetch(SITE + u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()).catch(() => ({}));
    const c = await post('/api/chats/append', { title: '⏰ ' + (x.name || x.text), messages: [{ role: 'user', content: x.text }] });
    const sid = 'c' + (c.chat_id || 'sched-' + x.id), t0 = Date.now();
    try { await runTask({ sid, chatId: c.chat_id, text: x.text, model: x.model || 'claude-sonnet-5.5-pure', mode: x.mode, style: x.style, slot: 'chat', preApproved: true, maxRounds: 80 }, web?.webContents); } catch (e) { report('schedule', e); }
    const a = agents.get(sid), final = a?.messages.filter(m => m.role === 'assistant' && m.content).at(-1)?.content || '(ไม่มีข้อความ)';
    if (c.chat_id) await post('/api/chats/append', { chat_id: c.chat_id, messages: [{ role: 'assistant', content: final }] });
    const n = new Notification({ title: '⏰ ' + (x.name || 'งานตั้งเวลา') + ' เสร็จแล้ว', body: String(final).replace(/[#*`>]/g, '').slice(0, 160) }); n.on('click', () => { show(); if (c.chat_id) web.loadURL(SITE + '/chat?id=' + c.chat_id); }); n.show(); void t0;
  }
}, 30e3);
// ---------- OpenDex ใช้เครื่องนี้: ผู้ใช้เปิดเองในแอป (เลือกโฟลเดอร์ครั้งเดียว) · ดึงงานที่ผู้ใช้กดอนุมัติบนเว็บแล้วเท่านั้น · ทำในโฟลเดอร์นั้น แล้วส่งผลกลับเข้าเธรดของ Dex ----------
async function dexSetup(on) {
  if (!on) { settings.dex = { ...settings.dex, on: false }; save(); return dexState(); }
  if (!settings.key) { await dialog.showMessageBox(web, { type: 'info', message: 'เปิด Agent ในแอปนี้สักครั้งก่อน', detail: 'OpenDex ใช้บัญชีและ key เดียวกับ Agent ในแอป', noLink: true }); return dexState(); }
  const c = await dialog.showMessageBox(web, { type: 'warning', title: 'ให้ OpenDex ใช้เครื่องนี้?', message: 'ให้ Dex ทำงานบนเครื่องนี้เมื่อคุณกดอนุมัติบนเว็บ?', detail: 'ทุกงานต้องกดอนุมัติในหน้า OpenDex ก่อน · Agent ทำได้เฉพาะในโฟลเดอร์ที่เลือกต่อจากนี้ · แก้ไฟล์และรันคำสั่งเองได้ (คำสั่งอันตรายยังถาม) · หลายงานทำพร้อมกันได้ แต่ละงานมีสำเนาของโฟลเดอร์ในเครื่องนี้ · ตอนเปิดกระดานงานบนเว็บ ภาพย่อของเบราว์เซอร์ที่ Dex ใช้จะขึ้นให้คุณเห็น · ปิดได้ที่ไอคอนถาด', buttons: ['เลือกโฟลเดอร์', 'ไม่'], defaultId: 1, cancelId: 1, noLink: true });
  if (c.response !== 0) return dexState();
  const r = await dialog.showOpenDialog(web, { title: 'โฟลเดอร์ที่ OpenDex ใช้ได้', properties: ['openDirectory', 'createDirectory'] });
  const dir = r.filePaths?.[0]; if (r.canceled || !dir) return dexState();
  if (path.dirname(dir) === dir || dir === app.getPath('home')) { await dialog.showMessageBox(web, { type: 'warning', message: 'เลือกทั้งไดรฟ์หรือโฟลเดอร์ผู้ใช้ทั้งหมดไม่ได้', detail: 'เลือกโฟลเดอร์โปรเจกต์โฟลเดอร์เดียว', noLink: true }); return dexState(); }
  await browseTermsOk(); // ถามตอนที่ลูกค้านั่งอยู่ ไม่ใช่กลางงานตอนไม่มีใครกด
  settings.links = { ...settings.links, dex: dir }; settings.dex = { ...settings.dex, on: true }; save(); dexJobs.poll().catch(() => {}); return dexState();
}
const dexApi = (p, body, raw) => fetch(SITE + '/v1/dex/' + p, { method: 'POST', headers: { 'content-type': raw ? 'application/octet-stream' : 'application/json', authorization: 'Bearer ' + settings.key }, body: raw || JSON.stringify(body), signal: AbortSignal.timeout(raw ? 180e3 : p === 'done' ? 60e3 : 20e3) }).then(r => r.json()).catch(() => ({ error: 'net' }));
// ---------- บัญชี AI ของลูกค้าเอง: แต่ละบัญชีมีโฟลเดอร์ของตัวเองในเครื่องนี้ ล็อกอินกับค่ายผ่านโปรแกรมของค่าย · Kyber ไม่เห็นรหัสและไม่อ่านไฟล์ล็อกอิน (accounts.js, cliruns.js) ----------
let acctsAt = null;
const acctsState = () => ({ v: 1, pc: require('os').hostname(), key: !!settings.key, list: accts.list(), progs: accts.programs() });
const accts = createAccounts({ dir: path.join(app.getPath('userData'), 'ai-accounts'), load: () => settings?.accts || [], save: l => { settings.accts = l; save(); }, who: () => settings?.dex?.who || '', openPath: async f => { const e = await shell.openPath(f); if (e) throw new Error(e); }, report: e => report('accts', e),
  changed: () => { clearTimeout(acctsAt); acctsAt = setTimeout(() => { dexJobs.soon(); if (web && !web.isDestroyed()) web.webContents.send('desk:acctsEv', acctsState()); }, 200); } }); // การ์ดบนหน้าเว็บเปลี่ยนทันที แล้วบอกเซิร์ฟเวอร์ในรอบถัดไป
const cliRuns = createCliRuns({ accounts: accts, agents, approve, tmp: () => { const d = path.join(app.getPath('userData'), 'ai-accounts', 'tmp'); fs.mkdirSync(d, { recursive: true }); return d; }, report: e => report('accts', e) });
const dexLanes = () => path.join(app.getPath('userData'), 'dex-copies');
const dexJobs = createDexJobs({
  api: dexApi, agents, runTask: (o, lane) => runTask(o, null, lane), folder: () => settings.links?.dex || '', on: () => !!(settings?.dex?.on && settings.key), want: () => +settings.dex?.jobs || 0, ram: require('os').totalmem(), get lanes() { return dexLanes(); }, version: app.getVersion(),
  get desk() { if (!settings.dex?.id) { settings.dex = { ...settings.dex, id: require('crypto').randomBytes(9).toString('hex') }; save(); } return settings.dex.id; }, // แยกคอมของลูกค้าคนเดียวกันออกจากกัน
  shot: async sid => await agents.get(sid)?.browser?.small?.() || null, // เฉพาะเบราว์เซอร์ซ่อนของงาน ไม่ใช่จอจริงของลูกค้า
  run: (cmd, cwd) => new Promise(ok => { const c = require('child_process').exec(cmd, { cwd, timeout: 5 * 60e3, windowsHide: true, maxBuffer: 2e7 }, (e, out, err) => ok({ code: e ? 1 : 0, out: String(out || '') + String(err || '') })); c.stdin?.end(); }),
  work: path.join(app.getPath('userData'), 'dex-work'), upload: (id, name, buf) => dexApi(`file?id=${id}&name=${encodeURIComponent(name)}`, null, buf),
  accts: { run: o => cliRuns.run(o), any: () => !!settings?.key && accts.any(), list: () => settings?.key ? accts.list() : [], programs: accts.programs, ready: () => settings?.key ? accts.ready() : [], check: id => accts.check(id), claim: who => { if (settings.dex?.who !== who) { settings.dex = { ...settings.dex, who }; save(); } accts.claim(who); }, pc: require('os').hostname() },
  said: (job, ok, final, why) => { const n = new Notification({ title: `OpenDex · ${job.dex} ${ok ? 'ทำเสร็จแล้ว' : why === 'limit' ? 'หยุดรอ: ลิมิตของบัญชี AI เต็ม' : why === 'signin' ? 'หยุดรอ: บัญชี AI ต้องเข้าสู่ระบบใหม่' : 'ทำไม่สำเร็จ'}`, body: String(final).replace(/[#*`>]/g, '').slice(0, 160) }); n.on('click', () => { show(); web.loadURL(SITE + '/dex'); }); n.show(); },
  report: e => report('dex', e) });
const dexState = () => { const s = dexJobs.state(); return { on: !!settings.dex?.on, folder: settings.dex?.on && settings.links?.dex ? path.basename(settings.links.dex) : null, busy: s.jobs[0] || null, jobs: s.jobs, slots: s.slots, want: +settings.dex?.jobs || 0 }; };
h('desk:dexState', () => dexState());
h('desk:dexSetup', (_, on) => dexSetup(!!on));
const hq = (ch, fn) => h(ch, async (_, ...a) => { try { return await fn(...a) ?? { ok: true }; } catch (e) { return { error: String(e.message || e).slice(0, 300) }; } }); // หน้าเว็บแสดงข้อความนี้ให้ลูกค้าอ่าน
hq('desk:accts', () => acctsState());
hq('desk:acctAdd', (prog, label) => accts.add(prog, label));
hq('desk:acctLogin', id => accts.login(id));
hq('desk:acctOpen', id => { accts.openProgram(id); });
hq('desk:acctRename', (id, label) => accts.rename(id, label));
hq('desk:acctRemove', async id => { await accts.remove(id); });
hq('desk:acctCheck', async id => { if (id) return await accts.check(id); await accts.refresh(true); return { list: accts.list() }; });
hq('desk:acctInstall', async prog => {
  const p = accts.programs().find(q => q.id === prog); if (!p) throw new Error('This program is not supported'); const th = await uiLang() === 'th';
  const r = await dialog.showMessageBox(web, { type: 'question', title: 'Kyber', message: th ? `ติดตั้ง ${p.name} ของ ${p.by}?` : `Install ${p.name} from ${p.by}?`, detail: `${th ? 'หน้าต่างเทอร์มินัลจะเปิดขึ้นมาและรันคำสั่งติดตั้งทางการของค่ายนี้' : 'A terminal window opens and runs the official install command of this company'}\n\n${p.install}`, buttons: th ? ['ติดตั้ง', 'ยกเลิก'] : ['Install', 'Cancel'], defaultId: 0, cancelId: 1, noLink: true });
  if (r.response !== 0) return { ok: false }; await accts.install(prog);
});
// คีย์ API ของ Codex: พิมพ์ในหน้าต่างของแอป ส่งเข้าโปรแกรม Codex ทาง stdin แล้วลืม ไม่ผ่านหน้าเว็บและไม่ถูกเก็บ
const uiLang = async () => { const l = web && !web.isDestroyed() ? await Promise.race([web.webContents.executeJavaScript("String(window.LANG || '')").catch(() => ''), new Promise(ok => setTimeout(() => ok(''), 800))]) : ''; return l === 'en' ? 'en' : 'th'; };
let keyWin = null, keyFor = null;
hq('desk:acctKey', async id => {
  const a = accts.get(id); if (a?.prog !== 'codex') throw new Error('Only Codex takes an API key here'); if (keyWin && !keyWin.isDestroyed()) keyWin.close(); keyFor = id; const lang = await uiLang();
  keyWin = new BrowserWindow({ parent: web, modal: true, width: 480, height: 330, useContentSize: true, show: false, resizable: false, minimizable: false, maximizable: false, autoHideMenuBar: true, title: 'Kyber', webPreferences: { preload: path.join(__dirname, 'preload-key.js'), contextIsolation: true, sandbox: true } });
  keyWin.webContents.on('will-navigate', e => e.preventDefault()); keyWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); await keyWin.loadFile('key.html', { query: { lang, label: a.label, dark: nativeTheme.shouldUseDarkColors ? '1' : '' } }); const win = keyWin; setTimeout(() => { if (!win.isDestroyed() && !win.isVisible()) win.show(); }, 1500); // ปกติ key:fit เป็นคนแสดง
});
ipcMain.handle('key:save', async (e, key) => { if (!keyWin || e.sender !== keyWin.webContents) throw new Error('ไม่อนุญาต'); try { const v = await accts.withKey(keyFor, String(key || '')); if (v?.st !== 'in') return { error: 'Codex did not accept the key' }; setTimeout(() => keyWin?.close(), 900); return { ok: true }; } catch (x) { return { error: x.message }; } });
// สูงเท่าเนื้อหา: ไทยกับอังกฤษยาวไม่เท่ากัน และข้อความผิดพลาดของค่ายยาวได้หลายบรรทัด
ipcMain.handle('key:fit', (e, h) => { if (!keyWin || keyWin.isDestroyed() || e.sender !== keyWin.webContents) return; keyWin.setContentSize(480, Math.max(240, Math.min(560, Math.ceil(+h) || 330))); if (!keyWin.isVisible()) { keyWin.center(); keyWin.show(); } });
ipcMain.handle('key:close', e => { if (keyWin && e.sender === keyWin.webContents) keyWin.close(); });
app.on('before-quit', () => { cliRuns.stop(); accts.stop(); }); // โปรแกรมของค่ายที่รันอยู่ต้องไม่ค้างหลังปิดแอป
setTimeout(() => { accts.sweep().then(() => settings?.accts?.length && accts.refresh(true)).catch(e => report('accts', e)); dexJobs.sweep().catch(() => {}); }, 15e3); setInterval(() => { if (settings?.accts?.length) accts.refresh().catch(e => report('accts', e)); }, 20 * 60e3);
h('desk:dexSlots', (_, n) => { settings.dex = { ...settings.dex, jobs: [1, 2, 3].includes(+n) ? +n : 0 }; save(); return dexState(); }); // 0 = ตามแรมของเครื่อง
sweepLanes(dexLanes()).catch(() => {}); // แอปปิดกลางงาน: ลบสำเนาที่ค้าง (ถอดลิงก์แพ็กเกจก่อน)
setInterval(() => { Promise.resolve(dexJobs.tick()).catch(e => report('dex', e)); }, 2e3);
// ---------- สั่ง/อนุญาตจากมือถือ: แอปส่งความคืบหน้าขึ้นเซิร์ฟเวอร์ (ผูกกับแชต) มือถือเปิดแชตเดียวกันเห็นสด กดอนุญาต/พิมพ์แทรกได้ ----------
// งานที่สั่งจากมือถือ: บันทึกคำตอบสุดท้ายลงแชตบนเซิร์ฟเวอร์ (ข้อความที่พิมพ์จากมือถือ เซิร์ฟเวอร์บันทึกให้แล้วตอนส่ง) → มือถือ/คอม/เว็บเห็นแชตเดียวกัน
async function saveReply(a, n0) {
  const cid = +a.lastOpts?.chatId; if (!(cid > 0) || !web || web.isDestroyed()) return;
  const txt = a.messages.slice(n0).filter(m => m.role === 'assistant' && typeof m.content === 'string' && m.content.trim()).at(-1)?.content; if (!txt) return;
  await web.webContents.session.fetch(SITE + '/api/chats/append', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: cid, messages: [{ role: 'assistant', content: txt }] }) }).catch(() => {});
}
async function remoteStart(a, chatId) {
  if (!(+chatId > 0)) throw new Error('ต้องมีแชตก่อน');
  const r = await dialog.showMessageBox(web, { type: 'warning', title: 'สั่งจากมือถือ', message: 'ให้กดอนุญาตและสั่งงาน Agent จากมือถือ (บัญชีเดียวกัน) ได้?', detail: 'ความคืบหน้าจะถูกส่งขึ้นเซิร์ฟเวอร์ Kyber เพื่อแสดงในแชตนี้บนมือถือ · ปิดได้เมื่อปิดแอป', buttons: ['อนุญาต', 'ไม่'], defaultId: 1, cancelId: 1, noLink: true });
  if (r.response !== 0) throw new Error('ไม่ได้เปิด');
  const api = async (p, body) => { const x = await fetch(SITE + '/v1/remote/' + p, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key }, body: JSON.stringify(body) }); if (x.status === 404) quit(); return x.json().catch(() => ({})); };
  let buf = [], t = null, waiting = null, askId = 0, dead = false;
  const quit = () => { dead = true; clearInterval(poll); clearTimeout(t); buf = []; a.remoteGone = +chatId; if (a.remote === me) a.remote = null; }; // แชตถูกลบ: เลิกส่ง (เดิมส่งซ้ำทุก 3-5 วินาทีจนกว่าจะปิดแอป)
  const flush = async () => { if (dead) return; clearTimeout(t); t = null; const ev = buf.splice(0); const d = await api('push', { chat_id: +chatId, events: ev, ask: waiting?.q || null, running: !!a.ac }).catch(() => ({})); const msgs = (d.inbox || []).map(m => String(m).slice(0, 20000)); if (a.ac) for (const m of msgs) { a.ws.hear?.(m); a.inbox.push('[ผู้ใช้พิมพ์จากมือถือ] ' + m); } else if (msgs.length && a.lastOpts) a.fromPhone(msgs.join('\n\n')); /* Agent ว่างอยู่: ข้อความจากมือถือเริ่มงานใหม่บนคอมเลย (เข้าถึงไฟล์/SSH/โปรแกรมในเครื่องได้) */ if (waiting && d.answer?.id === waiting.q.id) { const w = waiting; waiting = null; w.ok(d.answer.v); } };
  let idleAt = 0; // ว่างอยู่: เช็กทุก 10 วินาที ให้มือถือรู้ว่าคอมออนไลน์ และรับงานใหม่ที่สั่งจากมือถือ
  const poll = setInterval(() => { if (a.ac || waiting) flush(); else if (Date.now() - idleAt > 5e3) { idleAt = Date.now(); flush(); } }, 3000); // ระหว่างทำงาน: ดึงคำตอบ/ข้อความจากมือถือทุก 3 วินาที
  app.on('before-quit', () => clearInterval(poll));
  const me = {
    stop: () => { dead = true; clearInterval(poll); clearTimeout(t); }, // ล้างแชต Agent: เลิกดึงข้อมูลจากมือถือ
    push: d => { if (dead || ['delta', 'think'].includes(d.type)) return; buf.push({ ...d, preview: d.preview?.slice(0, 1500), t: Date.now() }); if (!t) t = setTimeout(flush, 1200); },
    ask: q => new Promise(ok => { waiting = { q: { id: ++askId, ...q }, ok: v => ok(['yes', 'all', 'no'].includes(v) ? v : 'no') }; flush(); }),
    cancelAsk: () => { if (waiting) { waiting = null; flush(); } },
    flush,
  };
  return me;
}

h('desk:notify', (_, title, body) => {
  if (web.isFocused()) return false;
  const n = new Notification({ title: String(title).slice(0, 80), body: String(body || '').slice(0, 200) }); n.on('click', () => { web.show(); web.focus(); }); n.show(); web.flashFrame(true); return true;
});
h('desk:version', () => app.getVersion());

// อัปเดตอัตโนมัติจาก kyber.hypatir.dev/download/desktop (ไฟล์ใน R2 · รุ่น ≤ 0.17.1 ยังดึงจาก GitHub Release desktop-latest): โหลดเบื้องหลัง ติดตั้งตอนปิดแอปครั้งถัดไป
function autoUpdate() {
  if (!app.isPackaged) return;
  try {
    const { autoUpdater } = require('electron-updater');
    // โหลดเสร็จแล้ว: เดิมรอติดตั้งตอนปิดแอป แต่แอปซ่อนในถาด ลูกค้าแทบไม่เคยปิดจริง เลยค้างรุ่นเก่าเป็นสัปดาห์
    // → ถามรีสตาร์ทตอนนี้ (รอให้ Agent ทุกงานจบก่อน) · ไม่สะดวก = ติดตั้งตอนปิดแอปเหมือนเดิม และถามใหม่วันถัดไป
    let asked = 0;
    autoUpdater.autoInstallOnAppQuit = false; // ติดตั้งได้ต่อเมื่อไฟล์ตรงกับค่าที่เซิร์ฟเวอร์ยืนยัน (updatepin.js)
    autoUpdater.on('update-downloaded', async info => {
      if (!await require('./updatepin').pinOk(info, { site: SITE })) { autoUpdater.autoInstallOnAppQuit = false; return; } // ไม่ตรงหรือตรวจไม่ได้: ไม่ติดตั้ง · รอบตรวจถัดไป (3 ชม.) ลองใหม่
      autoUpdater.autoInstallOnAppQuit = true;
      for (let i = 0; i < 120 && [...agents.values()].some(a => a.ac); i++) await new Promise(r => setTimeout(r, 30e3)); // Agent ทำงานอยู่: รอสูงสุด 1 ชม.
      if (Date.now() - asked < 20 * 3600e3) return; asked = Date.now();
      const r = await dialog.showMessageBox(web && !web.isDestroyed() ? web : undefined, { type: 'info', title: 'Kyber Desktop', message: `เวอร์ชันใหม่ ${info?.version || ''} พร้อมติดตั้งแล้ว`, detail: 'แก้บั๊กและเพิ่มความเร็ว · รีสตาร์ทแอปตอนนี้ใช้เวลาไม่กี่วินาที งานและแชตยังอยู่ครบ', buttons: ['รีสตาร์ทตอนนี้', 'ไว้ทีหลัง'], defaultId: 0, cancelId: 1 }).catch(() => ({ response: 1 }));
      if (r.response === 0) { quitting = true; autoUpdater.quitAndInstall(true, true); }
    });
    autoUpdater.checkForUpdates().catch(() => {}); setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 3 * 3600e3); // ไม่ใช้ ...AndNotify: มันแจ้งว่าจะติดตั้งตอนปิดแอป ก่อนตรวจไฟล์
  } catch { /* ไม่มีโมดูล: ข้าม */ }
}

// ---------- ถามด่วน: ปุ่มลัด (เริ่มต้น Alt+Space) → กล่องถามลอยกลางจอ (หน้า /quick ของเว็บ ใช้บัญชีเดียวกับหน้าต่างหลัก) ----------
let quick = null, quickCtx = { text: '' }, quickBusy = false;
const wait = ms => new Promise(r => setTimeout(r, ms));
const clipSnap = () => ({ text: clipboard.readText(), html: clipboard.readHTML(), image: clipboard.readImage() });
const clipBack = c => { const d = {}; if (c.text) d.text = c.text; if (c.html) d.html = c.html; if (c.image && !c.image.isEmpty()) d.image = c.image; if (Object.keys(d).length) clipboard.write(d); else clipboard.clear(); };
const xdo = args => new Promise(ok => execFile('xdotool', args, { timeout: 4000 }, e => ok(!e)));
// ข้อความที่ผู้ใช้เลือกไว้ในโปรแกรมที่ใช้อยู่ · Linux: อ่านจาก selection ได้ตรง ๆ · Windows: ยืมคลิปบอร์ดกด Ctrl+C แล้วคืนของเดิม
async function grabSelection() {
  try {
    if (process.platform === 'linux') return cleanSelection(clipboard.readText('selection'));
    if (process.platform !== 'win32' || !canBorrowClipboard(clipboard.availableFormats())) return '';
    const prev = clipSnap(); clipboard.clear();
    await wait(180); // รอผู้ใช้ปล่อยปุ่มลัด ไม่งั้น Ctrl+C กลายเป็น Ctrl+Alt+C
    await ps("Add-Type -AssemblyName System.Windows.Forms;[System.Windows.Forms.SendKeys]::SendWait('^c')").catch(() => {});
    let got = ''; for (let i = 0; i < 6 && !(got = clipboard.readText()); i++) await wait(50);
    clipBack(prev); return cleanSelection(got);
  } catch { return ''; }
}
function quickWin() {
  if (quick && !quick.isDestroyed()) return quick;
  quick = new BrowserWindow({ ...quickBounds(screen.getPrimaryDisplay().workArea), show: false, frame: false, resizable: false, movable: true, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, title: 'Kyber', backgroundColor: '#0e1116',
    webPreferences: { preload: path.join(__dirname, 'preload-web.js'), partition: 'persist:astra', contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  quick.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(SITE + '/quick')) e.preventDefault(); });
  quick.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  quick.on('blur', () => { if (quick && !quick.isDestroyed()) quick.hide(); });
  quick.on('hide', () => { quickCtx = { text: '' }; }); // ข้อความที่เลือกอยู่ในหน่วยความจำเท่านั้น ปิดกล่อง = ทิ้ง
  quick.on('closed', () => { quick = null; });
  quick.loadURL(SITE + '/quick');
  return quick;
}
async function quickAsk() {
  if (quickBusy) return; quickBusy = true;
  try {
    if (quick && !quick.isDestroyed() && quick.isVisible()) { quick.hide(); return; } // กดซ้ำ = ปิด
    const text = await grabSelection(), w = quickWin(); quickCtx = { text };
    w.setBounds(quickBounds(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea));
    if (w.webContents.isLoading()) await new Promise(r => w.webContents.once('did-stop-loading', r));
    w.webContents.send('desk:quick'); w.show(); w.focus();
  } catch (e) { report('quick', e); } finally { quickBusy = false; }
}
function setQuickKey(k) {
  for (const x of QUICK_KEYS) { try { globalShortcut.unregister(x); } catch { /* ยังไม่เคยจอง */ } }
  if (k !== undefined) { settings.quickKey = k; save(); }
  const key = quickKey(settings.quickKey); if (!key) return;
  let ok = false; try { ok = globalShortcut.register(key, quickAsk); } catch { /* ปุ่มนี้จองไม่ได้ */ }
  if (!ok && k !== undefined) new Notification({ title: 'Kyber', body: `ใช้ปุ่ม ${key.replace('Control', 'Ctrl')} ไม่ได้ (โปรแกรมอื่นใช้อยู่) เลือกปุ่มอื่นที่ไอคอน Kyber มุมขวาล่าง → ถามด่วน` }).show();
}
const fromQuick = e => quick && !quick.isDestroyed() && e.sender === quick.webContents;
h('desk:quickCtx', e => fromQuick(e) ? { text: quickCtx.text, key: quickKey(settings.quickKey) } : null);
// ภาพจอ: จับเมื่อผู้ใช้ติ๊ก "ดูจอนี้" เท่านั้น · ทำกล่องโปร่งใสชั่วครู่ไม่ให้ติดในภาพ (Linux บางระบบทำโปร่งใสไม่ได้ กล่องจะติดในภาพ)
h('desk:quickShot', async e => { if (!fromQuick(e)) return null; try { quick.setOpacity(0); await wait(140); return (await shot()).image; } catch { return null; } finally { if (quick && !quick.isDestroyed()) quick.setOpacity(1); } });
h('desk:quickSize', (e, hgt) => { if (fromQuick(e)) { const b = quick.getBounds(), n = quickBounds(screen.getDisplayMatching(b).workArea, +hgt || 0); quick.setBounds({ x: b.x, y: b.y, width: b.width, height: n.height }); } return true; });
h('desk:quickClose', e => { if (fromQuick(e)) quick.hide(); return true; });
h('desk:quickOpen', (e, id) => { if (!fromQuick(e)) return false; quick.hide(); if (web) { web.loadURL(SITE + '/chat' + (+id ? '?id=' + +id : '')); show(); } return true; });
// วางคำตอบกลับตำแหน่งเดิม: ซ่อนกล่อง (โฟกัสกลับโปรแกรมเดิม) → ยืมคลิปบอร์ดกด Ctrl+V → คืนของเดิม · วางเองไม่ได้ = ทิ้งคำตอบไว้ในคลิปบอร์ดแล้วบอกผู้ใช้
h('desk:quickPaste', async (e, text) => {
  if (!fromQuick(e)) return false; text = String(text || ''); if (!text) return false;
  const borrow = canBorrowClipboard(clipboard.availableFormats()), prev = borrow ? clipSnap() : null;
  quick.hide(); clipboard.writeText(text); await wait(260);
  let ok = false;
  if (process.platform === 'win32') ok = await ps("Add-Type -AssemblyName System.Windows.Forms;[System.Windows.Forms.SendKeys]::SendWait('^v')").then(() => true, () => false);
  else if (process.platform === 'linux') ok = await xdo(['key', '--clearmodifiers', 'ctrl+v']);
  if (!ok) { new Notification({ title: 'Kyber', body: 'คัดลอกคำตอบแล้ว กด Ctrl+V เพื่อวาง' }).show(); return 'copied'; }
  if (prev) { await wait(500); clipBack(prev); }
  return 'pasted';
});

// ---------- แถบสั่งงานลอย (bar.js, Windows): พิมพ์หรือกดค้างพูดสั่ง AI จากโปรแกรมไหนก็ได้ · เห็นว่าทำอะไรอยู่ · หยุด · กดอนุญาตเรื่องสำคัญ ----------
// Ctrl+Alt+Space แตะ = พิมพ์ · กดค้าง = พูด ปล่อย = จบ
const BAR_KEY = 'Control+Alt+Space', BAR_KEYS = [17, 18, 32], BAR_CAP = 20; // เพดาน ฿ ต่องานจากแถบ: กันงานวนไม่จบ
const BAR_NOTE = `\n\n[Floating command bar] The user gave this order from a small bar on top of the program they are using right now. Do it on this computer with the computer tool. The current screen is attached when it could be read: act on it right away instead of asking for a screenshot first. Use the window that is already open when it fits, and work in as few calls as you can: every call costs the user several seconds. Use files or commands only when the screen is not the right way. Finish with at most 3 short plain sentences in the user's language saying what was done and what (if anything) is left.`;
let bar = null, barSid = null, barAuto = false, barTalkBusy = false, barStarting = false; const barChat = { sid: '', id: 0, at: 0 };
const barLine = line => { if (barSid) bar?.set({ line }); };
// งานจากหน้าแชต/OpenDex เริ่มคุมจอ: ขึ้นแถบให้เห็นความคืบหน้าและปุ่มหยุด (หน้าต่างแอปหลบอยู่) · จบงานแล้วแถบปิดเอง
function barAdopt(a) { a.onScreen = true; if (!bar || barSid) return; barAuto = !bar.visible(); barSid = a.sid; bar.set({ phase: 'work', line: ['look', ''], answer: '', question: null }); bar.show().catch(() => {}); }
function barDone(a) {
  if (a.onScreen) { a.onScreen = false; hands.done(!a.sid.startsWith('bar-')); }
  if (barSid !== a.sid) return; if (!a.sid.startsWith('bar-')) { barSid = null; if (barAuto) bar?.close(); else bar?.set({ phase: 'idle', line: ['', ''], question: null }); }
}
const BAR_DO = { bash: 'run', web_search: 'web', web_fetch: 'web', browser: 'web', check_page: 'web', read_file: 'file', write_file: 'file', edit_file: 'file', make_document: 'file', read_document: 'file', list_files: 'file', glob: 'file', grep: 'file', script: 'run' };
function barEvent(d) {
  if (d.type === 'tool' && d.name !== 'computer') { let x = d.args; if (typeof x === 'string') { try { x = JSON.parse(x); } catch { x = {}; } } barLine([BAR_DO[d.name] || 'tool', BAR_DO[d.name] ? String(x?.command || x?.query || x?.path || x?.title || '').slice(0, 60) : d.name]); }
  else if (d.type === 'tool_result' || d.type === 'think') { if (bar?.state().line[0] !== 'think') barLine(['think', '']); }
  else if (d.type === 'ask') bar?.set({ question: { id: d.id, text: d.question, options: d.options || [] } });
  else if (d.type === 'answered') bar?.set({ question: null, line: ['think', ''] });
  else if (d.type === 'done' && barSid?.startsWith('bar-')) bar?.set({ phase: 'done', answer: String(d.final || '').replace(/\*\*|^#+\s/gm, '').trim() || '✓', question: null });
  else if (d.type === 'error' && barSid?.startsWith('bar-')) bar?.set(d.text === 'หยุดแล้ว' ? { phase: 'idle', answer: '', question: null } : { phase: 'error', answer: String(d.text || ''), question: null });
}
const barFail = (th, en) => bar.set({ phase: 'error', answer: bar.lang() === 'th' ? th : en });
// แนบภาพจอ รายชื่อปุ่ม และโฟลเดอร์จริงไปกับคำสั่งเลย: ประหยัดรอบแรกที่ AI ต้องขอดูจอ (ราว 7 วินาที)
async function firstLook() {
  const dirs = ['documents', 'desktop', 'downloads'].map(k => { try { return `${k}: ${app.getPath(k)}`; } catch { return ''; } }).filter(Boolean).join(' · ');
  try { const r = await hands.run([{ action: 'screenshot' }], { uia: true, hold: true }); return { images: [r.image], text: `\n\n[This computer] ${dirs}\n[The screen right now, ${r.w}x${r.h} pixels, picture attached]\n${r.uia && !r.uia.err ? uiaText(r.uia) : ''}` }; }
  catch (e) { report('bar-look', e); return { images: [], text: `\n\n[This computer] ${dirs}` }; }
}
async function barSend(text) {
  const a = barSid ? agents.get(barSid) : null, q = bar.state().question;
  if (a?.ac && q && a.asks?.has(q.id)) { const f = a.asks.get(q.id); a.asks.delete(q.id); f(text.slice(0, 4000)); return; }
  if (a?.ac) { a.ws.hear?.(text); a.inbox.push({ text: '[ผู้ใช้พิมพ์แทรกระหว่างทำงาน] ' + text, images: [] }); a.steer?.now?.(); return; }
  if (barStarting) return;
  if (!settings.key) { barFail('เปิดหน้าต่าง Kyber แล้วเข้าสู่ระบบก่อน แถบนี้ใช้บัญชีเดียวกัน', 'Open Kyber and sign in first. This bar uses the same account.'); show(); return; }
  if (Date.now() - barChat.at > 30 * 60e3) barChat.sid = ''; // คุยต่อจากงานก่อนได้ภายในครึ่งชั่วโมง
  if (!barChat.sid) { barChat.sid = 'bar-' + Date.now().toString(36); barChat.id = 0; }
  const sid = barSid = barChat.sid; barAuto = false; bar.set({ phase: 'work', line: ['start', ''], answer: '', question: null });
  const post = body => web.webContents.session.fetch(SITE + '/api/chats/append', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()).catch(() => ({})); // เก็บลงประวัติแชตของบัญชี
  barStarting = true;
  try {
    if (!screenOk && !await askScreen()) { bar.set({ phase: 'idle' }); return; }
    const model = settings.barModel || pickBar(await modelList()); if (!model) { barFail('ไม่มีโมเดลที่ดูหน้าจอได้ในบัญชีนี้', 'This account has no model that can see the screen.'); return; }
    host.start().catch(() => {}); post(barChat.id ? { chat_id: barChat.id, messages: [{ role: 'user', content: text }] } : { title: text.slice(0, 60), messages: [{ role: 'user', content: text }] }).then(c => { if (c.chat_id && barChat.sid === sid) barChat.id = c.chat_id; });
    setTimeout(() => { barStarting = false; }, 3000); const look = await firstLook(); barLine(['think', '']); await runTask({ sid, text: text + look.text, images: look.images, model, mode: 'auto', style: 'bar', slot: 'chat', preApproved: true, maxRounds: 60, notify: false, budget: BAR_CAP, effort: 'low', verifyGate: false, review: false, memory: false }, null);
    const final = agents.get(sid)?.messages.filter(m => m.role === 'assistant' && typeof m.content === 'string' && m.content.trim()).at(-1)?.content;
    if (final && barChat.id) await post({ chat_id: barChat.id, messages: [{ role: 'assistant', content: final }] });
  } catch (e) { bar.set({ phase: 'error', answer: e.message }); } finally { barStarting = false; hands.done(false); barChat.at = Date.now(); if (barSid === sid && !agents.get(sid)?.ac) barSid = null; }
}
async function barVoice(wav) {
  if (!settings.key) throw new Error(bar.lang() === 'th' ? 'เปิดหน้าต่าง Kyber แล้วเข้าสู่ระบบก่อน' : 'Open Kyber and sign in first');
  const r = await fetch(SITE + '/v1/transcribe', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + settings.key }, body: JSON.stringify({ audio: wav, kind: 'command' }), signal: AbortSignal.timeout(45e3) }), d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error((bar.lang() === 'th' && d.error?.message_th) || d.error?.message || 'HTTP ' + r.status);
  return d.text ?? (d.lines || []).map(l => l.x).join(' ');
}
const barPrefs = async () => { const d = web && !web.isDestroyed() ? await Promise.race([web.webContents.executeJavaScript("({ lang: window.LANG || '', dark: document.documentElement.dataset.theme === 'dark' })").catch(() => null), wait(700)]) : null; return { lang: d?.lang || (/^th/i.test(app.getLocale()) ? 'th' : 'en'), dark: d ? !!d.dark : nativeTheme.shouldUseDarkColors }; };
const barOpen = () => { host.start().then(() => hands.warm()).catch(() => {}); modelList().catch(() => {}); return bar?.typing(); };
async function barKey() {
  if (barTalkBusy || !bar) return; barTalkBusy = true;
  try {
    const held = () => host.down(BAR_KEYS).catch(() => false); await bar.show();
    for (let i = 0; i < 6; i++) { await wait(55); if (!await held()) { await barOpen(); return; } }
    bar.talk(true); for (const t0 = Date.now(); Date.now() - t0 < 60e3 && await held();) await wait(55); bar.talk(false);
  } finally { barTalkBusy = false; }
}
function makeCommandBar() {
  bar = makeBar({ BrowserWindow, screen, ipcMain, host: () => host, getPos: () => settings.barPos || null, setPos: p => { settings.barPos = p; save(); }, prefs: barPrefs,
    on: { send: t => { barSend(t).catch(e => { report('bar', e); bar.set({ phase: 'error', answer: e.message }); }); }, stop: () => { const a = agents.get(barSid); a?.ac?.abort(); a?.ws?.stopAll(); }, fresh: () => { barChat.sid = ''; }, app: () => { show(); if (barChat.id) web.loadURL(SITE + '/chat?id=' + barChat.id); }, voice: barVoice } });
  try { if (!globalShortcut.register(BAR_KEY, () => { barKey().catch(e => report('bar', e)); })) mcpLog.push('ปุ่มลัดแถบสั่งงานถูกโปรแกรมอื่นใช้อยู่ เปิดได้จากไอคอนถาด'); } catch { /* จองปุ่มไม่ได้: เปิดจากถาด */ }
}
h('desk:barOpen', () => { if (!bar) return false; barOpen(); return true; });

// ส่ง error ของแอปให้หลังบ้าน (ไม่มีเนื้อหางาน · ตัดชื่อผู้ใช้ในพาธออก) ไม่เกิน 20 ครั้งต่อการเปิดแอป
let reported = 0;
function report(where, e) {
  if (reported++ > 20) return; const home = require('os').homedir(), clean = s => String(s || '').split(home).join('~').slice(0, 600);
  fetch(SITE + '/api/clienterr', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ page: `desktop ${app.getVersion()} ${process.platform}`, msg: clean(e?.message || e), src: clean(where + ' ' + (e?.stack || '').split('\n').slice(1, 3).join(' ')) }) }).catch(() => {});
}
process.on('uncaughtException', e => report('main', e)); process.on('unhandledRejection', e => report('promise', e));
app.on('render-process-gone', (_, wc, d) => report('renderer', new Error('หน้าเว็บในแอปปิดตัว: ' + d.reason)));
app.setAppUserModelId('xyz.panderx.astracode.desktop'); // Windows: ให้แจ้งเตือนขึ้นในชื่อแอป
if (!app.requestSingleInstanceLock()) app.quit(); // เปิดซ้ำ = กลับไปหน้าต่างเดิม (และรับลิงก์ astracode://)
else {
  app.setAsDefaultProtocolClient('astracode'); app.setAsDefaultProtocolClient('kyber'); // ลิงก์ชื่อใหม่ kyber:// และชื่อเดิม astracode://
  app.on('second-instance', (_, argv) => { const p = deepPath(argv); if (p && web) web.loadURL(SITE + p); show(); });
  app.on('open-url', (e, u) => { e.preventDefault(); const p = deepPath([u]); if (web && p) { web.loadURL(SITE + p); show(); } else settings.openPath = p; }); // macOS
  app.whenReady().then(() => {
    settings = { ...load(), openPath: deepPath(process.argv) }; if (settings.robloxToken) { try { if (refreshPlugin(settings.robloxToken)) mcpLog.push('อัปเดตปลั๊กอิน Kyber Studio แล้ว'); } catch { /* ไม่มีโฟลเดอร์ Studio */ } } // แอปอัปเดต → ปลั๊กอินใน Studio อัปเดตตาม
    screenOk = process.platform === 'win32' && settings.screenAlways === true;
    prompts(); // โหลดไว้ก่อนงานแรก
    if (!settings.links?.chat) { const w = path.join(app.getPath('home'), 'KyberWorkspace'); try { fs.mkdirSync(w, { recursive: true }); } catch { /* สร้างไม่ได้: ใช้โฟลเดอร์ผู้ใช้ */ } settings.links = { ...settings.links, chat: fs.existsSync(w) ? w : app.getPath('home') }; save(); } // ผู้ใช้ใหม่: โฟลเดอร์งานแยก ~/KyberWorkspace (ผู้ใช้เดิมที่ตั้งไว้แล้วไม่เปลี่ยน) // แชตในแอปทำงานในเครื่องได้ทันที (โฟลเดอร์ผู้ใช้ เหมือนเปิด terminal) · เปลี่ยนโฟลเดอร์ได้ในหน้า ใช้คอมเครื่องนี้ // เคยกด "จำไว้" แล้ว: ไม่ต้องขอสิทธิ์คุมจอซ้ำทุกครั้งที่เปิดแอป
    appMenu(); makeTray(); openWeb(); setTimeout(() => cutCheck().catch(() => {}), 8000); if (process.argv.includes('--hidden') && tray) web.hide(); autoUpdate();
    require('./tiktok-electron').register({ h, getSettings: () => settings, SITE, userData: app.getPath('userData'), getMain: () => web, appVersion: app.getVersion() }); // TikTok Auto (Beta)
    setQuickKey(); if (process.platform === 'win32') makeCommandBar();
    globalShortcut.register('CommandOrControl+Alt+Escape', () => { const was = screenOk || settings.screenAlways; screenOk = false; bar?.deny(); overlay.close(); if (settings.screenAlways) { settings.screenAlways = false; save(); } if (was) new Notification({ title: 'Kyber', body: 'หยุดให้ AI คุมเมาส์/คีย์บอร์ดแล้ว (ครั้งหน้าจะถามก่อน)' }).show(); }); // ปุ่มฉุกเฉิน: ปิด "จำไว้" ด้วย
  });
}
app.on('before-quit', () => { quitting = true; host.close(); for (const s of servers.values()) s.kill(); });
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch { /* ยังไม่พร้อม */ } });
app.on('window-all-closed', async () => { await mcp?.close(); await rbx?.close(); app.quit(); });
