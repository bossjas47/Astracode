// เบราว์เซอร์ของ Kyber Harness บนคลาวด์ (Chromium ในเครื่องเสมือน): AI เปิดเว็บ อ่าน กด พิมพ์ และจับภาพหน้าจอได้
// เครื่องแยกต่องาน ทิ้งหลังจบ · ไม่มีคุกกี้/รหัสผ่านของลูกค้า (ล็อกอินเว็บที่ต้องใช้บัญชีลูกค้าไม่ได้ ต้องให้ลูกค้าบอกข้อมูลเอง)
const fs = require('fs/promises');
const path = require('path');
const { LAYOUT_PROBE } = require(path.join(process.env.AGENT_LIB || path.join(__dirname, 'app'), 'agenttools')); // ตรวจการจัดวาง (ไฟล์เดียวกับแอปคอม)

const S = d => ({ type: 'string', description: d });
const BROWSER_TOOL = { type: 'function', function: { name: 'browser', description: 'Use a real Chromium browser in your sandbox. Actions: "open" (url), "read" (page text + numbered links/buttons/inputs with their current values and options), "click" (target = number from read, CSS selector or visible text; works for buttons, links, checkboxes and radio buttons), "type" (target + text; set submit=true to press Enter), "select" (target = a dropdown + text = the option to choose), "press" (key, e.g. Enter, PageDown), "screenshot" (saved as a PNG in the working folder and shown to the user), "back". Prefer web_fetch for plain pages; use this for pages that need JavaScript, clicking or forms. Never type passwords or payment details. When a page needs the user\'s own login, a captcha or a payment, use action "handoff": the user takes over this same browser on their screen, does it, and you continue logged in (the session stays for this task).', parameters: { type: 'object', properties: {
  action: { type: 'string', enum: ['open', 'read', 'click', 'type', 'select', 'press', 'screenshot', 'back', 'handoff'] }, reason: S('For handoff: what the user should do, e.g. "Log in to your Shopee seller account"'), url: S('For open'), target: S('For click/type: number from the last read, a CSS selector, or visible text'), text: S('For type'), submit: { type: 'boolean' }, key: S('For press'), name: S('For screenshot: file name, e.g. screens/home.png'),
}, required: ['action'] } } };

let br = null, page = null, marks = [], boot = null;
// หน้าเบราว์เซอร์ของหัวหน้า (main) · agent หลายตัวเรียกพร้อมกันตอนยังไม่เปิด = เปิดครั้งเดียว
const ensure = () => page && !page.isClosed() ? Promise.resolve(page) : (boot ||= openMain().finally(() => { boot = null; }));
async function openMain() {
  const { chromium } = require('playwright-core');
  br ||= await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); // WebGL บนเครื่องไม่มีการ์ดจอ (three.js)
  const ctx = await br.newContext({ viewport: { width: 1280, height: 860 }, locale: 'th-TH', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36 KyberCowork' });
  await ctx.route('**/*', route => {
    const u = route.request().url();
    if (/^(data:|blob:|about:)/.test(u)) return route.request().isNavigationRequest() ? route.abort('blockedbyclient') : route.continue();
    return okUrl(u) ? route.continue() : route.abort('blockedbyclient');
  });
  page = await ctx.newPage(); page.setDefaultTimeout(20000); return page;
}
const okUrl = u => { try { const x = new URL(u), h = x.hostname.toLowerCase(); if (!/^https?:$/.test(x.protocol) || x.username || x.password || !h) return false; if (/^(localhost\.?|127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|198\.1[89]\.|192\.0\.0\.|2[2-5]\d\.)/.test(h)) return false; if (/\.(local|internal|localhost|localdomain|intranet|lan)$/.test(h) || /^\d+$/.test(h) || h.includes(':')) return false; return true; } catch { return false; } };
async function readPage(p) {
  const d = await p.evaluate(() => {
    const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const els = [...document.querySelectorAll('a[href],button,input,textarea,select,[role=button],[onclick]')].filter(vis).slice(0, 120);
    document.querySelectorAll('[data-astra-n]').forEach(e => e.removeAttribute('data-astra-n')); // ลบเลขจากการอ่านครั้งก่อน (ปุ่มที่ซ่อนไปแล้วยังมีเลขเดิม → คลิกเลขชนกัน 2 ตัว)
    els.forEach((e, i) => e.setAttribute('data-astra-n', String(i + 1)));
    return { title: document.title, url: location.href, text: (document.body?.innerText || '').replace(/\n{3,}/g, '\n\n').slice(0, 24000),
      items: els.map((e, i) => { const tag = e.tagName.toLowerCase(), lab = (e.labels?.[0]?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60);
        if (tag === 'select') return `[${i + 1}] select${lab ? ' "' + lab + '"' : ''} = "${e.selectedOptions?.[0]?.text || ''}" · options: ${[...e.options].map(o => o.text.trim()).filter(Boolean).slice(0, 25).join(' | ')} (use action select)`;
        if (/^(checkbox|radio)$/.test(e.type)) return `[${i + 1}] ${e.type} ${lab || e.value || e.name || ''}${e.checked ? ' [checked]' : ' [not checked]'}`;
        return `[${i + 1}] ${tag}${e.type ? ':' + e.type : ''} ${lab && /input|textarea/.test(tag) ? '"' + lab + '" ' : ''}${(e.innerText || (/^(submit|button)$/.test(e.type) ? e.value : '') || e.placeholder || e.getAttribute('aria-label') || e.name || e.href || '').trim().replace(/\s+/g, ' ').slice(0, 80)}${/input|textarea/.test(tag) && !/^(submit|button)$/.test(e.type) && e.value ? ' = "' + String(e.value).slice(0, 40) + '"' : ''}`; }) };
  });
  marks = d.items; return `${d.title}\n${d.url}\n\n${d.text}\n\nInteractive elements:\n${d.items.join('\n')}`;
}
const loc = (p, t) => { t = String(t || '').trim(); if (/^\d+$/.test(t)) return p.locator(`[data-astra-n="${t}"]`).first(); if (/^[#.[]|^[a-z]+[#.[]/i.test(t)) return p.locator(t).first(); return p.getByText(t, { exact: false }).first(); };

// เครื่องมือ browser ของ AI: รอถ้าผู้ใช้กำลังคุมเบราว์เซอร์เอง · หลังคืนให้ บอก AI ว่าหน้าอาจเปลี่ยน · เก็บภาพทุกขั้นไว้ทำวิดีโอย้อนหลัง
// เมาส์ของแต่ละ agent: ทีม AI ใช้เบราว์เซอร์หน้าเดียวกัน · จำจุดล่าสุดที่แต่ละตัวกด/พิมพ์ ให้หน้าเว็บวาดเมาส์แยกสีทับจอสด
const MAIN = { id: 'main', name: 'Kyber' }, cursors = new Map(); let chain = Promise.resolve();
function point(who, x, y) {
  const c = cursors.get(who.id) || { id: String(who.id).slice(0, 40), x: 120 + cursors.size % 8 * 130, y: 96 };
  if (x != null) { c.x = Math.round(Math.max(0, Math.min(1280, x))); c.y = Math.round(Math.max(0, Math.min(860, y))); }
  c.name = String(who.name || who.id).slice(0, 40); c.t = Date.now(); cursors.set(who.id, c);
}
const aim = async (who, l) => { const b = await l.boundingBox({ timeout: 3000 }).catch(() => null); if (b) point(who, b.x + b.width / 2, b.y + b.height / 2); };
const cursorList = scr => [...cursors.values()].filter(c => Date.now() - c.t < 120e3 && (!scr || (c.scr || 'main') === scr)).sort((a, b) => b.t - a.t).slice(0, 8).map(c => ({ id: c.id, name: c.name, x: c.x, y: c.y, age: Date.now() - c.t }));
// ทีม AI: แท็บแยกต่อ agent → ทำพร้อมกันได้จริง · เกิน MAX_AGENT_PAGES ตัว = ที่เหลือใช้แท็บของหัวหน้าร่วมกัน (กัน RAM ของเครื่องงาน)
const MAX_AGENT_PAGES = 5, slots = new Set(), pages = new Map(), chains = new Map();
const slotOf = who => who.id === 'main' || slots.has(who.id) ? who.id : slots.size < MAX_AGENT_PAGES ? (slots.add(who.id), who.id) : 'main';
async function pageOf(slot) {
  const main = await ensure(); if (slot === 'main') return main;
  let p = pages.get(slot); if (p && !p.isClosed()) return p;
  p = await main.context().newPage(); p.setDefaultTimeout(20000); pages.set(slot, p); return p;
}
// ทีละคำสั่งต่อแท็บ: ตัวที่ใช้แท็บเดียวกันไม่แทรกกลางขั้นของกัน · คนละแท็บเดินพร้อมกัน
function browserTool(a, root, onShot, who = MAIN) {
  const slot = slotOf(who);
  const run = (chains.get(slot) || chain).then(async () => {
    if (hold) await hold.p;
    const note = touched ? 'Note: the user took control of the browser and has now handed it back. The page may have changed (for example they logged in or solved a captcha). What they typed is private.\n\n' : ''; touched = false;
    const p = await pageOf(slot), r = await browserAct(a, root, onShot, who, p, slot); await snap(p);
    return note && typeof r === 'string' ? note + r : r;
  });
  chains.set(slot, run.catch(() => {})); return run;
}
async function browserAct(a, root, onShot, who, p, slot) {
  const act = a.action; point(who); cursors.get(who.id).scr = slot;
  if (act === 'open') { if (!okUrl(a.url)) return 'Error: only public http(s) URLs'; await p.goto(a.url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(800); return readPage(p); }
  if (act === 'read') return readPage(p);
  if (act === 'back') { await p.goBack(); return readPage(p); }
  if (act === 'click') { const l = loc(p, a.target); await aim(who, l); const opt = await l.evaluate(e => e.tagName === 'OPTION' ? { v: e.value } : null).catch(() => null); if (opt) await l.locator('xpath=..').selectOption(opt.v); else await l.click(); await p.waitForTimeout(900); return readPage(p); } // คลิกตัวเลือกใน dropdown = เลือกตัวเลือกนั้น
  if (act === 'select' || (act === 'type' && await loc(p, a.target).evaluate(e => e.tagName === 'SELECT').catch(() => false))) { // dropdown: เลือกตามข้อความที่เห็น หรือ value (เดิมไม่มีคำสั่งนี้ โมเดลเล็กวนกดไม่จบ)
    const l = loc(p, a.target), want = String(a.text ?? a.value ?? '').trim(); await aim(who, l);
    const opts = await l.evaluate(e => e.tagName === 'SELECT' ? [...e.options].map(o => ({ v: o.value, t: o.text.trim() })) : null).catch(() => null);
    if (!opts) return 'Error: target is not a dropdown (<select>); use click or type';
    const hit = opts.find(o => o.t === want || o.v === want) || opts.find(o => o.t.toLowerCase().includes(want.toLowerCase()) && want);
    if (!hit) return `Error: no option "${want}". Options: ${opts.map(o => o.t).join(' | ')}`;
    await l.selectOption(hit.v); await p.waitForTimeout(700); return readPage(p);
  }
  if (act === 'type') { if (/password|รหัสผ่าน|card|cvv/i.test(String(a.target))) return 'Error: never type passwords or payment details'; const l = loc(p, a.target); await aim(who, l); await l.fill(String(a.text ?? '')); if (a.submit) await l.press('Enter'); await p.waitForTimeout(900); return readPage(p); }
  if (act === 'press') { await p.keyboard.press(String(a.key || 'Enter')); await p.waitForTimeout(600); return readPage(p); }
  if (act === 'screenshot') {
    const rel = String(a.name || `screens/shot-${Date.now()}.png`).replace(/^\/+/, '').replace(/\.\.+/g, '.'), abs = path.resolve(root, rel);
    if (!abs.startsWith(root + path.sep)) return 'Error: bad name';
    await fs.mkdir(path.dirname(abs), { recursive: true }); await p.screenshot({ path: abs }); onShot?.(rel);
    return `Saved screenshot ${rel} (${p.url()})`;
  }
  return 'Error: unknown action';
}
// PDF จาก HTML (ให้ make_document ทำ .pdf ได้ในเครื่องเสมือน · ฟอนต์ไทยจาก fonts-thai-tlwg)
async function htmlToPdf(html) { await ensure(); const pg = await page.context().newPage(); try { await pg.route('**/*', route => /^(data:|blob:|about:)/.test(route.request().url()) ? route.continue() : route.abort('blockedbyclient')); await pg.setContent(html, { waitUntil: 'load' }); return await pg.pdf({ format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '12mm', right: '12mm' } }); } finally { await pg.close(); } }
async function closeBrowser() { takeEnd(); touched = false; cursors.clear(); slots.clear(); pages.clear(); chains.clear(); lastShot.clear(); try { await br?.close(); } catch {} br = page = null; }
// ผู้ใช้ควบคุมเบราว์เซอร์เอง (ล็อกอิน/แคปช่า/จ่ายเงิน): หน้าเว็บของเราดึงภาพหน้าจอเป็นระยะ แล้วส่งคลิก/พิมพ์/เลื่อนกลับมา
// สิ่งที่ผู้ใช้พิมพ์ไม่ถูกเก็บในเหตุการณ์หรือส่งให้ AI · AI เห็นแค่หน้าเว็บหลังผู้ใช้กดเสร็จ
let live = null; // { id, until } ขณะส่งต่อให้ผู้ใช้
const liveOn = id => live && live.id === id && Date.now() < live.until;
function liveStart(id, ms) { live = { id, until: Date.now() + ms }; }
function liveEnd() { live = null; }
// id "watch" = ลูกค้าดูจอของ AI สด (ดูอย่างเดียว) ได้ทุกเมื่อที่เบราว์เซอร์เปิดอยู่ · ไม่เปิดเบราว์เซอร์ขึ้นมาเพื่อการนี้
// "watch" = จอของ agent ที่เพิ่งทำล่าสุด · "watch:<id>" = จอของ agent ตัวนั้น · มีหลายจอ → cursors = { c: เมาส์ในจอนี้, s: รายชื่อจอ, a: จอที่ส่งมา }
// ภาพล่าสุดของแต่ละจอ: แท็บที่ Chromium ยังไม่วาดเฟรมใหม่ (อยู่เบื้องหลัง/เครื่องหนัก) ถ่ายไม่ทัน 2.5 วิ = ส่งภาพเดิมแทนการค้าง 20 วิ
const lastShot = new Map(), slotOfPage = p => [...pages].find(([, x]) => x === p)?.[0] || 'main';
const freshShot = async (slot, p) => { try { const img = await p.screenshot({ type: 'jpeg', quality: 50, timeout: 2500 }); lastShot.set(slot, img); return img; } catch { return lastShot.get(slot) || null; } };
async function liveShot(id) { if (/^watch(:|$)/.test(id)) {
    const open = new Map([['main', page], ...pages].filter(([, p]) => p && !p.isClosed())); if (open.size > 1 && page?.url() === 'about:blank') open.delete('main'); // หัวหน้าทีมไม่ได้เปิดเว็บ: ไม่ต้องโชว์จอเปล่า
    if (!open.size) return null;
    const want = id.slice(6), a = open.has(want) ? want : cursorList().map(c => c.scr || 'main').find(s => open.has(s)) || [...open.keys()][0], p = open.get(a);
    const s = [...open.keys()].map(k => ({ id: k, name: k === 'main' ? 'Kyber' : cursors.get(k)?.name || k }));
    const img = await freshShot(a, p); if (!img) return null;
    return { img, url: p.url(), title: '', cursors: s.length > 1 ? { c: cursorList(a), s, a } : cursorList() }; }
  if (!liveOn(id)) return null; const p = await ensure(); return { img: await p.screenshot({ type: 'jpeg', quality: 60 }), url: p.url(), title: await p.title().catch(() => '') }; }
async function liveInput(id, x) {
  if (!liveOn(id)) return false; const p = await ensure();
  if (x.type === 'click') await p.mouse.click(Math.max(0, Math.min(1280, +x.x || 0)), Math.max(0, Math.min(860, +x.y || 0)));
  else if (x.type === 'type') await p.keyboard.type(String(x.text || '').slice(0, 500), { delay: 15 });
  else if (x.type === 'key' && /^(Enter|Tab|Backspace|Escape|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|PageDown|PageUp)$/.test(x.key)) await p.keyboard.press(x.key);
  else if (x.type === 'scroll') await p.mouse.wheel(0, Math.max(-2000, Math.min(2000, +x.dy || 0)));
  else if (x.type === 'goto' && okUrl(x.url)) await p.goto(x.url, { waitUntil: 'domcontentloaded' });
  else if (x.type === 'back') await p.goBack().catch(() => {});
  else return false;
  await p.waitForTimeout(250); return true;
}
// check_page: เปิดไฟล์ HTML (file://) หรือเว็บในบริบทแยก เก็บ error ใน console / หน้าโหลดไม่ขึ้น แล้วจับภาพ (WebGL ใช้ SwiftShader)
async function pageCheck(url, wait = 1500, local = null) { // local = origin ของเซิร์ฟเวอร์ไฟล์ชั่วคราว (127.0.0.1) ที่อนุญาตเฉพาะรอบตรวจนี้
  await ensure(); const ctx = await br.newContext({ viewport: { width: 1280, height: 800 } }); const logs = [];
  await ctx.route('**/*', r => { const u = r.request().url(); return /^(data:|blob:)/.test(u) || (local && u.startsWith(local + '/')) || okUrl(u) ? r.continue() : r.abort('blockedbyclient'); });
  const pg = await ctx.newPage();
  pg.on('console', m => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && logs.length < 30 && !/GL Driver Message|Failed to load resource/.test(t)) logs.push(`[${m.type() === 'error' ? 'error' : 'warn'}] ${t.slice(0, 300)}`); }); // เสียงรบกวนของ WebGL ซอฟต์แวร์ / 404 รายงานแยกพร้อม URL ด้านล่าง
  pg.on('response', q => { if (q.status() >= 400 && !/favicon\.ico$/.test(q.url()) && logs.length < 30) logs.push(`[error] ${q.status()} ${q.url().replace(local || '#', '').slice(0, 200)}`); });
  pg.on('pageerror', e => logs.length < 30 && logs.push('[error] Uncaught ' + String(e.message).slice(0, 300)));
  pg.on('requestfailed', q => logs.length < 30 && logs.push(`[error] failed to load ${q.url().slice(0, 200)} (${q.failure()?.errorText || ''})`));
  try {
    await pg.goto(url, { waitUntil: 'load', timeout: 20000 }).catch(e => logs.push('[error] ' + e.message.slice(0, 200)));
    await pg.waitForTimeout(wait);
    const img = await pg.screenshot({ type: 'jpeg', quality: 70 }), canvases = await pg.evaluate(() => document.querySelectorAll('canvas').length).catch(() => null), layout = await pg.evaluate(LAYOUT_PROBE).catch(() => []);
    await pg.setViewportSize({ width: 390, height: 800 }); await pg.waitForTimeout(Math.min(wait, 800)); const mobile = await pg.evaluate(LAYOUT_PROBE).catch(() => []); // จอมือถือ: ตรวจการจัดวางอีกรอบ
    return { image: 'data:image/jpeg;base64,' + img.toString('base64'), logs, bytes: img.length, canvases, layout, mobile, width: 1280 };
  } finally { await ctx.close().catch(() => {}); }
}
// ผู้ใช้กด "ให้ฉันทำเอง": AI หยุดรอที่การใช้เบราว์เซอร์ครั้งถัดไปจนผู้ใช้กด "AI ทำต่อ" (หรือครบเวลา) · id ของช่วงนี้คือ "user"
let hold = null, touched = false;
function takeStart(ms) { takeEnd(); let rel; const p = new Promise(r => { rel = r; }); hold = { p, rel, tm: setTimeout(takeEnd, ms) }; liveStart('user', ms); touched = false; }
function takeEnd() { if (!hold) return false; clearTimeout(hold.tm); const h = hold; hold = null; if (live?.id === 'user') liveEnd(); touched = true; h.rel(); return true; }
const taking = () => !!hold;
// วิดีโอย้อนหลัง: ภาพหลังทุกขั้นที่ AI ทำในเบราว์เซอร์ (ไม่เก็บช่วงที่ผู้ใช้คุมเอง) → ffmpeg ต่อเป็น mp4 ตอนจบงาน
const os = require('os'), { execFile } = require('child_process');
const FRAME_MAX = 240, frameDir = path.join(os.tmpdir(), 'kyber-replay'); let frames = 0;
let snapChain = Promise.resolve();
const snap = p => (snapChain = snapChain.then(() => snapOne(p))); // ทีละภาพ: หลายแท็บจบขั้นพร้อมกัน เลขเฟรมไม่ชนกัน
async function snapOne(page) { if (hold || !page || page.isClosed() || frames >= FRAME_MAX) return; try { if (!frames) { await fs.rm(frameDir, { recursive: true, force: true }); await fs.mkdir(frameDir, { recursive: true }); } const img = await page.screenshot({ type: 'jpeg', quality: 55 }); lastShot.set(slotOfPage(page), img); await fs.writeFile(path.join(frameDir, String(++frames).padStart(4, '0') + '.jpg'), img); } catch { /* ไม่มีภาพขั้นนี้ */ } }
async function replayMake(root, name = 'browser-replay.mp4') {
  const n = frames; frames = 0; if (n < 3) return null;
  try {
    await new Promise((ok, no) => execFile('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1.5', '-i', path.join(frameDir, '%04d.jpg'), '-vf', 'scale=960:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(root, name)], { timeout: 120e3 }, e => e ? no(e) : ok()));
    return name;
  } catch { return null; } finally { await fs.rm(frameDir, { recursive: true, force: true }).catch(() => {}); }
}
module.exports = { pageCheck, BROWSER_TOOL, browserTool, htmlToPdf, closeBrowser, liveStart, liveEnd, liveShot, liveInput, takeStart, takeEnd, taking, replayMake };
