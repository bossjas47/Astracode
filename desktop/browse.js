// เบราว์เซอร์ซ่อนของแต่ละงาน Agent: เปิดเว็บ คลิก พิมพ์ hover เลื่อน แล้วอ่านกลไก/อนิเมชันของหน้าเป็นข้อความ + ภาพต่อเนื่อง
// · หน้าต่างซ่อน (ไม่แย่งเมาส์ผู้ใช้) และ session แยกในหน่วยความจำ (ไม่เห็นคุกกี้/ล็อกอินของผู้ใช้หรือของ Kyber)
// · หลายงานรันพร้อมกันได้: งานละหน้าต่าง
// · กติกา: ไม่พิมพ์ลงช่องรหัสผ่าน/บัตร · ไม่กด captcha · จำกัดการเปิดหน้าต่อโดเมน · เฉพาะ http(s)
// · ไม่เปิดเว็บรัฐ/ทหาร/การศึกษา/ธนาคาร/โรงพยาบาล · ข้อความรูปแบบโจมตี (SQLi/XSS/path traversal...) ส่งได้เฉพาะเว็บในเครื่องหรือวงแลน
// · อ่าน console / error / request ที่พังของหน้าให้ AI เป็นข้อความ (ไม่ต้องเปิด DevTools)
'use strict';

const OPEN_PER_HOST = 40, MIN_GAP_MS = 400, MAX_FRAMES = 4, MAX_ELEMS = 60;
const CAPTCHA_RE = /(recaptcha|hcaptcha|challenges\.cloudflare\.com|turnstile|arkoselabs|funcaptcha|geetest)/i;
const SECRET_RE = /^(password)$|^cc-|card|cvc|cvv|otp|one-time-code/i;
const MAX_LOGS = 300;

// เว็บอ่อนไหว: เปิดไม่ได้เลย (รวมถึงตอนถูก redirect หรือกดลิงก์ไป)
const SENSITIVE_TLD = /(^|\.)(go\.th|mi\.th|ac\.th|police\.go\.th|gov|mil|edu|gov\.[a-z]{2,3}|gob\.[a-z]{2}|gouv\.[a-z]{2}|govt\.[a-z]{2}|mil\.[a-z]{2}|edu\.[a-z]{2}|ac\.[a-z]{2}|nhs\.uk)$/i;
const SENSITIVE_HOSTS = ['bot.or.th', 'set.or.th', 'sec.or.th', 'gsb.or.th', 'baac.or.th', 'ghbank.co.th', 'exim.go.th', 'scb.co.th', 'scbeasy.com', 'kasikornbank.com', 'kbank.co.th', 'kasikornbank.co.th', 'krungthai.com', 'ktb.co.th', 'bangkokbank.com', 'bbl.co.th', 'krungsri.com', 'ttbbank.com', 'tmbbank.com', 'uob.co.th', 'cimbthai.com', 'kkpfg.com', 'tisco.co.th', 'lhbank.co.th', 'icbcthai.com', 'tcrbank.com', 'ibank.co.th', 'promptpay.io', 'truemoney.com', 'paypal.com', 'stripe.com', 'visa.com', 'mastercard.com'];
const SENSITIVE_WORD = /(^|[.-])(bank|banking|hospital|clinic|hosp)([.-]|$)/i;
const isSensitive = host => { const h = String(host || '').toLowerCase().replace(/\.$/, ''); return SENSITIVE_TLD.test(h) || SENSITIVE_HOSTS.some(d => h === d || h.endsWith('.' + d)) || SENSITIVE_WORD.test(h); };
const SENSITIVE_MSG = host => `Error: ${host} is a government / military / education / bank / payment / hospital site. The browser tool does not open these sites at all. Tell the user.`;

// เว็บในเครื่องหรือวงแลนของผู้ใช้ (เช่นเว็บที่กำลังพัฒนา): ทดสอบความปลอดภัยได้เต็มที่
const isLocal = host => { const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, ''); return h === 'localhost' || h.endsWith('.localhost') || h === '::1' || /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h === '0.0.0.0' || h.endsWith('.local') || h.endsWith('.test'); };

// ข้อความรูปแบบโจมตีเว็บ: ส่งได้เฉพาะเว็บในเครื่อง/วงแลน (กันเอา AI ไปเจาะเว็บคนอื่น)
const ATTACK = [
  ['SQL injection', /'\s*(or|and)\s*['"(\d]|'\s*(or|and)\s+\w+\s*=|\bunion\b[\s\S]{0,20}\bselect\b|;\s*(drop|delete|insert|update|truncate|alter)\s|\b(sleep|benchmark|pg_sleep)\s*\(\s*\d|waitfor\s+delay|information_schema|'\s*(--|#|\/\*)|\bor\s+1\s*=\s*1\b|"\s*(or|and)\s*"|\bxp_cmdshell\b/i],
  ['XSS', /<\s*script|<\s*\/\s*script|javascript\s*:|\bon(error|load|mouseover|focus|click|toggle|begin|animationstart)\s*=|<\s*(svg|img|iframe|body|details|video|audio|object|embed)\b[^>]*\bon\w+|\bdocument\.cookie\b|\balert\s*\(|\bprompt\s*\(\s*\d|String\.fromCharCode|<\s*iframe/i],
  ['path traversal', /\.\.[\/\\]|%2e%2e(%2f|%5c|\/)|\/etc\/(passwd|shadow|hosts)|\bwin\.ini\b|boot\.ini|c:\\windows/i],
  ['command injection', /(;|&&|\|\||\||`)\s*(cat|ls|id|whoami|uname|curl|wget|nc|ncat|bash|sh|zsh|powershell|cmd|ping|nslookup|rm)\b|\$\(\s*\w+|`\s*(id|whoami|cat|ls|uname)\b/i],
  ['template / expression injection', /\{\{\s*\d+\s*[*+]\s*\d+\s*\}\}|\$\{\s*\d+\s*[*+]\s*\d+\s*\}|\$\{\s*jndi\s*:|<%=|#\{\s*\d+\s*\*|\{\{\s*(config|self|request|cycler|lipsum)\b/i],
  ['XXE', /<!ENTITY|<!DOCTYPE[^>]*\[|SYSTEM\s+["']file:/i],
  ['SSRF', /169\.254\.169\.254|metadata\.google\.internal|\b(file|gopher|dict|ldap):\/\//i],
  ['NoSQL injection', /\{\s*"?\$(ne|gt|lt|gte|where|regex|or|nin)"?\s*:|\[\s*\$(ne|gt|lt|regex|where)\s*\]/i],
];
const decodeAll = v => { let s = String(v ?? ''); for (let i = 0; i < 3; i++) { try { const d = decodeURIComponent(s.replace(/\+/g, ' ')); if (d === s) break; s = d; } catch { break; } } return s.replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#x?0*(27|39);/gi, "'"); };
const attackKind = v => { const s = decodeAll(v); const hit = ATTACK.find(([, re]) => re.test(s)); return hit ? hit[0] : ''; };
const ATTACK_MSG = (kind, host) => `Error: this looks like a ${kind} test payload, and ${host} is not a site on the user's own computer or local network. The browser tool only sends attack payloads to localhost / 127.0.0.1 / LAN addresses. To security-test the user's own site: read its source code for the bug, run it locally (e.g. npm run dev) and test http://localhost. Do not try to rephrase or encode the payload to get around this.`;

// สคริปต์ที่ฉีดเข้าหน้า: จดอนิเมชัน/transition ที่เริ่ม (ไว้ดูว่า hover/คลิกแล้วอะไรขยับ) + ตัวช่วยหา selector
const HOOK = `(() => { if (window.__kyb) return; const K = window.__kyb = { log: [], t0: performance.now() };
  const sel = el => { if (!el || el.nodeType !== 1) return ''; if (el.id) return '#' + CSS.escape(el.id); const p = []; for (let e = el; e && e.nodeType === 1 && p.length < 4; e = e.parentElement) { let s = e.tagName.toLowerCase(); if (e.id) { p.unshift('#' + CSS.escape(e.id)); break; } const cl = [...e.classList].filter(c => !/^(is-|has-|active|hover|open|show)/.test(c)).slice(0, 2); if (cl.length) s += '.' + cl.map(c => CSS.escape(c)).join('.'); const sib = e.parentElement ? [...e.parentElement.children].filter(x => x.tagName === e.tagName) : []; if (sib.length > 1 && !cl.length) s += ':nth-of-type(' + (sib.indexOf(e) + 1) + ')'; p.unshift(s); } return p.join(' > '); };
  K.sel = sel;
  const rec = (kind, e) => { if (K.log.length > 300) K.log.shift(); K.log.push({ t: Math.round(performance.now()), kind, name: e.animationName || e.propertyName || '', el: sel(e.target), dur: e.elapsedTime }); };
  for (const ev of ['animationstart', 'transitionrun']) document.addEventListener(ev, e => rec(ev === 'animationstart' ? 'css-animation' : 'transition', e), true);
})()`;

const ELEMS = `(() => { const out = [], seen = new Set(), W = innerWidth, H = innerHeight;
  for (const el of document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[role=link],[role=tab],[onclick],summary,[tabindex]:not([tabindex="-1"])')) {
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue; const st = getComputedStyle(el); if (st.visibility === 'hidden' || st.display === 'none' || +st.opacity === 0) continue;
    const text = (el.innerText || el.value || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.title || el.alt || '').trim().replace(/\\s+/g, ' ').slice(0, 60);
    const s = window.__kyb.sel(el); if (seen.has(s)) continue; seen.add(s);
    out.push({ tag: el.tagName.toLowerCase() + (el.type && el.tagName === 'INPUT' ? '[' + el.type + ']' : ''), text, sel: s, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), vis: r.bottom > 0 && r.top < H && r.right > 0 && r.left < W });
    if (out.length >= ${MAX_ELEMS}) break; }
  const heads = [...document.querySelectorAll('h1,h2,h3')].slice(0, 12).map(h => h.tagName.toLowerCase() + ': ' + h.innerText.trim().replace(/\\s+/g, ' ').slice(0, 80));
  return { title: document.title, url: location.href, scrollY: Math.round(scrollY), height: document.documentElement.scrollHeight, viewport: [W, H], heads, elems: out }; })()`;

// อ่านกลไกอนิเมชันของหน้า: อนิเมชันที่เล่นอยู่ (Web Animations API) + @keyframes ในสไตล์ชีต + ไลบรารีที่โหลด + canvas/WebGL
const ANIMS = `(() => { const K = window.__kyb, num = v => typeof v === 'number' ? Math.round(v) : v;
  const list = document.getAnimations({ subtree: true }).slice(0, 40).map(a => { const ef = a.effect, t = ef?.getTiming?.() || {}, kf = (ef?.getKeyframes?.() || []).slice(0, 6).map(k => { const o = {}; for (const [p, v] of Object.entries(k)) if (!['computedOffset', 'composite'].includes(p) && v != null && v !== '') o[p] = typeof v === 'string' ? v.slice(0, 80) : num(v); return o; });
    return { type: a.constructor.name, name: a.animationName || a.transitionProperty || a.id || '', el: K.sel(ef?.target), state: a.playState, duration: num(t.duration), delay: num(t.delay), easing: t.easing, iterations: t.iterations === Infinity ? 'infinite' : t.iterations, direction: t.direction, fill: t.fill, keyframes: kf }; });
  const frames = []; for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch { continue; } for (const r of rules) if (r.type === 7 && frames.length < 25) frames.push(r.name + ' { ' + [...r.cssRules].map(k => k.keyText + ' { ' + k.style.cssText.slice(0, 120) + ' }').join(' ').slice(0, 400) + ' }'); }
  const libs = []; const w = window; if (w.gsap) libs.push('GSAP ' + (w.gsap.version || '')); if (w.ScrollTrigger) libs.push('GSAP ScrollTrigger'); if (w.THREE) libs.push('three.js r' + (w.THREE.REVISION || '')); if (w.lottie || w.bodymovin) libs.push('Lottie'); if (w.anime) libs.push('anime.js'); if (w.Swiper) libs.push('Swiper'); if (w.AOS) libs.push('AOS (scroll reveal)'); if (w.Lenis || document.documentElement.classList.contains('lenis')) libs.push('Lenis (smooth scroll)'); if (w.PIXI) libs.push('PixiJS'); if (w.Motion || document.querySelector('[data-framer-component-type],[data-framer-name]')) libs.push('Framer Motion / Framer'); if (w.Matter) libs.push('Matter.js (physics)'); if (w.p5) libs.push('p5.js'); if (w.Rive || document.querySelector('canvas.rive')) libs.push('Rive');
  const scripts = [...document.scripts].map(s => s.src).filter(Boolean).map(s => s.split('?')[0].split('/').slice(-1)[0]).filter(s => /gsap|three|lottie|anime|swiper|aos|lenis|pixi|motion|framer|matter|rive|barba|locomotive|scroll/i.test(s)).slice(0, 12);
  const canvases = [...document.querySelectorAll('canvas')].slice(0, 6).map(c => { const r = c.getBoundingClientRect(); let ctx = 'unknown'; try { ctx = c.getContext('webgl2') ? 'webgl2' : c.getContext('webgl') ? 'webgl' : '2d?'; } catch { /* ใช้ context อื่นไปแล้ว */ } return { sel: K.sel(c), size: Math.round(r.width) + 'x' + Math.round(r.height), ctx }; });
  const sticky = [...document.querySelectorAll('*')].filter(e => { const p = getComputedStyle(e).position; return p === 'sticky' || p === 'fixed'; }).slice(0, 8).map(e => K.sel(e) + ' (' + getComputedStyle(e).position + ')');
  return { running: list, keyframes: frames, libs, scripts, canvases, sticky, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches }; })()`;

const INSPECT = sel => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; const s = getComputedStyle(el), r = el.getBoundingClientRect();
  const keys = ['display','position','transform','transform-origin','transition','animation','opacity','filter','backdrop-filter','will-change','color','background','background-image','box-shadow','border-radius','font','letter-spacing','clip-path','mix-blend-mode','perspective','z-index'];
  const o = {}; for (const k of keys) { const v = s.getPropertyValue(k); if (v && !/^(none|normal|auto|0s|0s ease 0s 1 normal none running|all 0s ease 0s|rgba\\(0, 0, 0, 0\\)|static|visible|1)$/.test(v)) o[k] = v.slice(0, 160); }
  return { sel: window.__kyb.sel(el), box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], text: (el.innerText || '').trim().slice(0, 120), style: o, html: el.outerHTML.slice(0, 600) }; })()`;

// หา element จาก selector หรือข้อความที่มองเห็น → เลื่อนให้อยู่ในจอ → คืนพิกัดกลาง + ข้อมูลกันพิมพ์ลงช่องลับ/กด captcha
const LOCATE = (sel, text) => `(() => { let el = null; try { el = ${sel ? `document.querySelector(${JSON.stringify(sel)})` : 'null'}; } catch { return { err: 'bad selector' }; }
  if (!el && ${JSON.stringify(text || '')}) { const want = ${JSON.stringify(String(text || '').toLowerCase())}; const cands = [...document.querySelectorAll('a,button,[role=button],[role=link],[role=tab],input,label,summary,li,span,div,p,h1,h2,h3')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().toLowerCase().includes(want); }); cands.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length); el = cands[0] || null; }
  if (!el) return { err: 'not found' };
  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect();
  const ac = (el.getAttribute('autocomplete') || '') + ' ' + (el.name || '') + ' ' + (el.id || ''), secret = el.type === 'password' || /(^|\\s)(cc-|current-password|new-password|one-time-code)/.test(ac) || /card.?num|cvc|cvv|otp/i.test(ac);
  const fr = el.tagName === 'IFRAME' ? el.src : '';
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), sel: window.__kyb.sel(el), tag: el.tagName.toLowerCase(), secret, frame: fr }; })()`;

// ข้อตกลงที่ผู้ใช้ต้องกดยอมรับก่อน AI ใช้เบราว์เซอร์ครั้งแรก (เปลี่ยนเนื้อหา = เปลี่ยน V ให้ถามใหม่)
const TERMS = {
  v: '2026-12-05',
  title: 'ข้อตกลงการใช้เบราว์เซอร์ของ AI',
  message: 'AI ขอเปิดเว็บและกดใช้งานในเบราว์เซอร์ของตัวเอง โปรดอ่านและยอมรับข้อตกลงนี้ก่อน',
  detail: [
    '1. คุณรับผิดชอบต่อเว็บที่สั่งให้ AI เปิด และสิ่งที่ AI ทำบนเว็บนั้น เหมือนคุณทำเอง',
    '2. ห้ามใช้เพื่อเข้าถึง ทดสอบเจาะ หรือรบกวนระบบที่คุณไม่ได้เป็นเจ้าของหรือไม่ได้รับอนุญาตจากเจ้าของ การกระทำนี้อาจผิด พ.ร.บ.คอมพิวเตอร์ฯ',
    '3. การทดสอบความปลอดภัย (เช่น SQL injection, XSS) และการรันโค้ดในหน้าเว็บ ทำได้เฉพาะเว็บในเครื่องหรือวงแลนของคุณ (localhost, 127.0.0.1, 192.168.x)',
    '4. AI จะไม่เปิดเว็บหน่วยงานรัฐ ทหาร สถานศึกษา ธนาคาร การชำระเงิน และโรงพยาบาล ไม่พิมพ์รหัสผ่าน ข้อมูลบัตร หรือ OTP และไม่แก้ captcha',
    '5. ห้ามใช้ยิงคำขอจำนวนมากใส่เว็บ หรือเก็บข้อมูลส่วนบุคคลของผู้อื่น',
    '6. หากฝ่าฝืน Kyber อาจระงับบัญชีตามเงื่อนไขการใช้บริการ',
  ].join('\n'),
  buttons: ['ยอมรับ', 'อ่านเงื่อนไขฉบับเต็ม', 'ไม่ยอมรับ'],
  refused: 'Error: the user has not accepted the browser tool terms, so the browser cannot be used. Tell the user they can accept them the next time you use the browser, and continue the task without it.',
};

function createBrowser({ BrowserWindow, partition = 'kyber-browse-' + Math.random().toString(36).slice(2) } = {}) {
  let win = null, lastAt = 0, seq = 0; const opens = new Map(), logs = [];
  // เมาส์ของแต่ละ agent (ทีม AI ใช้หน้าต่างเดียวกัน): จุดล่าสุดที่แต่ละตัวชี้/กด/พิมพ์ ให้หน้าแชตวาดเมาส์แยกสีทับจอสด
  const cursors = new Map(); let chain = Promise.resolve();
  const mark = (who, x, y) => { const c = cursors.get(who.id) || { id: String(who.id).slice(0, 40), x: 120 + cursors.size % 8 * 130, y: 96 }; if (x != null) { c.x = Math.round(x); c.y = Math.round(y); } c.name = String(who.name || who.id).slice(0, 40); c.t = Date.now(); cursors.set(who.id, c); };
  const push = x => { logs.push({ n: ++seq, t: Date.now(), ...x }); if (logs.length > MAX_LOGS) logs.shift(); };
  const fmtLog = x => `- [${x.level}] ${x.msg}${x.src ? '  (' + x.src + ')' : ''}`;
  const problemsSince = n => { const l = logs.filter(x => x.n > n && ['error', 'network', 'blocked'].includes(x.level)); return l.length ? `\n\nnew console errors / failed requests (${l.length}):\n` + l.slice(-15).map(fmtLog).join('\n') : ''; };
  const host = () => { try { return new URL(win.webContents.getURL()).hostname; } catch { return ''; } };
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  const ensure = async (width = 1280, height = 800) => {
    if (win && !win.isDestroyed()) { const [w, h] = win.getContentSize(); if (w !== width || h !== height) { win.setContentSize(width, height); await wait(200); } return win; }
    win = new BrowserWindow({ show: false, width, height, useContentSize: true, webPreferences: { partition, offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    win.webContents.setAudioMuted(true); win.webContents.setFrameRate(30); // offscreen = วาดต่อเนื่องแม้ซ่อน (หน้าต่างซ่อนธรรมดาหยุดวาด อนิเมชันไม่เดิน)
    win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) win.loadURL(url).catch(() => {}); return { action: 'deny' }; }); // ลิงก์เปิดแท็บใหม่ = เปิดในหน้าต่างเดิม
    win.webContents.session.setPermissionRequestHandler((_, __, cb) => cb(false)); // ไม่ให้กล้อง/ไมค์/ตำแหน่ง/แจ้งเตือน
    win.webContents.session.on('will-download', e => e.preventDefault());
    win.webContents.on('dom-ready', () => win.webContents.executeJavaScript(HOOK).catch(() => {}));
    // ไม่ให้ไปเว็บอ่อนไหวทุกทาง (redirect, ลิงก์, iframe) + URL ที่มี payload โจมตีไปเว็บที่ไม่ใช่ในเครื่อง
    win.webContents.session.webRequest.onBeforeRequest((d, cb) => { let h = ''; try { h = new URL(d.url).hostname; } catch { /* data:/blob: */ } const bad = h && (isSensitive(h) || (!isLocal(h) && ['mainFrame', 'subFrame', 'xhr'].includes(d.resourceType) && attackKind(d.url.replace(/^[^?#]*?:\/\/[^/]+/, '')))); if (bad) push({ level: 'blocked', msg: `Kyber blocked ${d.resourceType} request to ${d.url.slice(0, 200)}` }); cb({ cancel: !!bad }); });
    // console ของหน้า: log / warn / error + error ที่ไม่ถูกจับ (Chromium พิมพ์ลง console ให้)
    win.webContents.on('console-message', (...args) => { const e = args[0], o = e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' ? e : { level: args[1], message: args[2], lineNumber: args[3], sourceId: args[4] }; const lv = typeof o.level === 'number' ? ['log', 'log', 'warn', 'error'][o.level] || 'log' : o.level === 'info' || o.level === 'verbose' ? 'log' : o.level === 'warning' ? 'warn' : String(o.level || 'log'); if (/^%cElectron Security Warning/.test(String(o.message || ''))) return; push({ level: lv === 'debug' ? 'log' : lv, msg: String(o.message || '').slice(0, 800), src: o.sourceId ? String(o.sourceId).split('?')[0].slice(-120) + (o.lineNumber ? ':' + o.lineNumber : '') : '' }); });
    win.webContents.on('did-navigate', (_, u) => push({ level: 'nav', msg: 'navigated to ' + String(u).slice(0, 200) }));
    win.webContents.on('render-process-gone', (_, d) => push({ level: 'error', msg: 'page crashed: ' + (d?.reason || '?') }));
    win.webContents.session.webRequest.onCompleted(d => { if (d.statusCode >= 400) push({ level: 'network', msg: `${d.method} ${d.url.slice(0, 200)} → ${d.statusCode}`, src: d.resourceType }); });
    win.webContents.session.webRequest.onErrorOccurred(d => { if (!/ERR_ABORTED|ERR_BLOCKED_BY_CLIENT|ERR_CACHE_MISS/.test(d.error)) push({ level: 'network', msg: `${d.method} ${d.url.slice(0, 200)} → ${d.error}`, src: d.resourceType }); });
    return win;
  };
  const js = (code, ms = 8000) => Promise.race([win.webContents.executeJavaScript(code, true), wait(ms).then(() => { throw new Error('page script timed out'); })]);
  const shot = async (w = 900) => { const img = await win.webContents.capturePage(); return 'data:image/jpeg;base64,' + img.resize({ width: Math.min(w, img.getSize().width) }).toJPEG(70).toString('base64'); };
  const mouse = async (type, x, y, extra = {}) => win.webContents.sendInputEvent({ type, x, y, ...extra });
  const pageText = p => `${p.title || '(no title)'} · ${p.url}\nscroll ${p.scrollY}/${p.height}px · viewport ${p.viewport.join('x')}${p.heads.length ? '\nheadings: ' + p.heads.join(' | ') : ''}\nelements (selector → text, center x,y${''}):\n` + p.elems.map(e => `- ${e.tag} "${e.text}" → ${e.sel} @${e.x},${e.y}${e.vis ? '' : ' (off screen)'}`).join('\n');
  const startedSince = async t0 => { const l = await js(`(window.__kyb?.log || []).filter(x => x.t >= ${t0})`).catch(() => []); if (!l.length) return 'nothing animated (no CSS animation or transition started)'; const g = new Map(); for (const x of l) { const k = `${x.kind} ${x.name} on ${x.el}`; g.set(k, (g.get(k) || 0) + 1); } return [...g].slice(0, 25).map(([k, n]) => `- ${k}${n > 1 ? ' ×' + n : ''}`).join('\n'); };
  const frames = async (n, every) => { const out = []; for (let i = 0; i < n; i++) { out.push(await shot(640)); if (i < n - 1) await wait(every); } return out; };
  const now = () => js('Math.round(performance.now())').catch(() => 0);

  // ทีละคำสั่ง: agent หลายตัวสั่งพร้อมกัน ไม่ให้การกดของตัวหนึ่งแทรกกลางขั้นของอีกตัว
  const run = a => { const r = chain.then(() => runOne(a)); chain = r.catch(() => {}); return r; };
  // ภาพจอสด + เมาส์ของทุก agent ให้หน้าแชตในแอป (null = ยังไม่ได้เปิดเบราว์เซอร์)
  const live = async () => { if (!win || win.isDestroyed()) return null; const [w, h] = win.getContentSize(), now = Date.now(); return { at: lastAt, image: await shot(960), url: win.webContents.getURL().slice(0, 1500), w, h, cursors: [...cursors.values()].filter(c => now - c.t < 120e3).sort((a, b) => b.t - a.t).slice(0, 8).map(c => ({ id: c.id, name: c.name, x: c.x, y: c.y, age: now - c.t })) }; };
  async function runOne(a = {}) {
    const act = String(a.action || ''), who = a._agent?.id ? a._agent : { id: 'main', name: 'Kyber' };
    const gap = Date.now() - lastAt; if (gap < MIN_GAP_MS) await wait(MIN_GAP_MS - gap); lastAt = Date.now();
    if (act === 'close') { if (win && !win.isDestroyed()) win.destroy(); win = null; cursors.clear(); return { text: 'browser closed' }; }
    mark(who);
    const width = Math.max(320, Math.min(1920, +a.width || 1280)), height = Math.max(400, Math.min(1400, +a.height || (width < 700 ? 844 : 800)));
    if (act === 'open') {
      let u; try { u = new URL(String(a.url || '')); } catch { return { text: 'Error: give a full http(s) URL' }; }
      if (!/^https?:$/.test(u.protocol)) return { text: 'Error: only http(s) pages can be opened' };
      if (isSensitive(u.hostname)) return { text: SENSITIVE_MSG(u.hostname) };
      { const k = !isLocal(u.hostname) && attackKind(u.pathname + u.search + u.hash); if (k) return { text: ATTACK_MSG(k, u.hostname) }; }
      const n = (opens.get(u.host) || 0) + 1; if (n > OPEN_PER_HOST) return { text: `Error: opened ${u.host} ${OPEN_PER_HOST} times in this task already. Work with the pages you have loaded (click/scroll) instead of reloading.` }; opens.set(u.host, n);
      await ensure(width, height); const n0 = seq;
      await Promise.race([win.loadURL(u.href).catch(e => { if (!/ERR_ABORTED/.test(e.message)) throw e; }), wait(25000)]).catch(e => { throw new Error('could not load the page: ' + e.message); });
      await wait(Math.min(10000, Math.max(300, +a.ms || 1500))); await js(HOOK).catch(() => {});
      const p = await js(ELEMS), cap = CAPTCHA_RE.test(await js('[...document.querySelectorAll("iframe,script")].map(e => e.src).join(" ")').catch(() => '')) ? '\nNote: this page has a captcha / bot check. Do not try to solve or click it; ask the user to do it if it blocks you.' : '';
      if (isSensitive(host())) { win.loadURL('about:blank').catch(() => {}); return { text: SENSITIVE_MSG(host()) }; }
      return { text: pageText(p) + cap + problemsSince(n0), images: [await shot()] };
    }
    if (!win || win.isDestroyed()) return { text: 'Error: no page open. Call browser with action "open" and a url first.' };
    await ensure(width, height);
    const settle = Math.min(5000, Math.max(0, a.ms != null ? +a.ms : 900)), nf = Math.min(MAX_FRAMES, Math.max(0, +a.frames || 0));
    const n0 = seq;
    const after = async (t0, label) => { const imgs = nf ? await frames(nf, Math.max(60, Math.round(settle / Math.max(1, nf - 1)))) : (await wait(settle), [await shot()]); const p = await js(ELEMS); return { text: `${label}\nanimations/transitions that started:\n${await startedSince(t0)}\n\n${pageText(p)}${problemsSince(n0)}`, images: imgs }; };
    if (['click', 'double_click', 'hover', 'type'].includes(act)) {
      let pt;
      if (a.selector || a.text) { pt = await js(LOCATE(a.selector, a.text)); if (pt.err) return { text: `Error: element ${pt.err} (${a.selector || a.text}). Use a selector or visible text from the element list.` }; if (pt.frame && CAPTCHA_RE.test(pt.frame)) return { text: 'Error: that is a captcha / bot check. Do not solve it; ask the user.' }; }
      else if (a.x != null && a.y != null) pt = { x: Math.round(+a.x), y: Math.round(+a.y), sel: `(${a.x},${a.y})` };
      else return { text: 'Error: give selector, text, or x and y' };
      const hit = await js(`(() => { const e = document.elementFromPoint(${pt.x}, ${pt.y}); if (!e) return {}; const ac = (e.getAttribute('autocomplete') || '') + ' ' + (e.name || '') + ' ' + (e.id || ''); return { tag: e.tagName, frame: e.tagName === 'IFRAME' ? e.src : '', secret: e.type === 'password' || /(^|\\s)(cc-|current-password|new-password|one-time-code)/.test(ac) || /card.?num|cvc|cvv|otp/i.test(ac) }; })()`).catch(() => ({}));
      if (hit.frame && CAPTCHA_RE.test(hit.frame)) return { text: 'Error: that is a captcha / bot check. Do not solve it; ask the user.' };
      if (act === 'type') { const k = !isLocal(host()) && attackKind(a.value); if (k) return { text: ATTACK_MSG(k, host()) }; }
      if (act === 'type' && (pt.secret || hit.secret || SECRET_RE.test(String(a.field || '')))) return { text: 'Error: this is a password / card / one-time-code field. The browser tool does not type secrets; ask the user to sign in or pay themselves.' };
      const t0 = await now(); mark(who, pt.x, pt.y);
      await mouse('mouseMove', pt.x, pt.y);
      if (act === 'hover') return after(t0, `hovered ${pt.sel} at ${pt.x},${pt.y}`);
      const clicks = act === 'double_click' ? 2 : 1;
      for (let i = 1; i <= clicks; i++) { await mouse('mouseDown', pt.x, pt.y, { button: 'left', clickCount: i }); await mouse('mouseUp', pt.x, pt.y, { button: 'left', clickCount: i }); }
      if (act === 'type') { await wait(80); if (a.clear) { await win.webContents.selectAll?.(); await win.webContents.delete?.(); } await win.webContents.insertText(String(a.value ?? '').slice(0, 2000)); if (a.enter) { win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Return' }); win.webContents.sendInputEvent({ type: 'char', keyCode: '\r' }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Return' }); } }
      return after(t0, `${act === 'type' ? 'typed into' : act === 'double_click' ? 'double-clicked' : 'clicked'} ${pt.sel} at ${pt.x},${pt.y}`);
    }
    if (act === 'press') { const k = String(a.key || 'Enter').slice(0, 20), t0 = await now(); win.webContents.sendInputEvent({ type: 'keyDown', keyCode: k }); if (k.length === 1) win.webContents.sendInputEvent({ type: 'char', keyCode: k }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode: k }); return after(t0, `pressed ${k}`); }
    if (act === 'scroll') { const t0 = await now(), dy = Math.max(-20000, Math.min(20000, a.to != null ? 0 : +a.dy || 600)); if (a.to != null) await js(`scrollTo({ top: ${+a.to || 0}, behavior: 'instant' })`); else { const steps = Math.min(12, Math.max(1, Math.ceil(Math.abs(dy) / 300))); for (let i = 0; i < steps; i++) { await mouse('mouseWheel', Math.round(width / 2), Math.round(height / 2), { deltaX: 0, deltaY: -dy / steps, canScroll: true }); await wait(60); } } return after(t0, a.to != null ? `scrolled to ${a.to}px` : `scrolled by ${dy}px (wheel, so scroll-driven effects run)`); }
    if (act === 'back') { const t0 = await now(); if (win.webContents.navigationHistory?.canGoBack?.() ?? win.webContents.canGoBack()) (win.webContents.navigationHistory?.goBack ? win.webContents.navigationHistory.goBack() : win.webContents.goBack()); await wait(1500); await js(HOOK).catch(() => {}); return after(t0, 'went back'); }
    if (act === 'wait') { await wait(Math.min(10000, Math.max(100, +a.ms || 1000))); return { text: 'waited ' + (+a.ms || 1000) + 'ms', images: [await shot()] }; }
    if (act === 'screenshot') { const p = await js(ELEMS); return { text: pageText(p), images: nf ? await frames(nf, Math.max(60, Math.round((+a.ms || 1000) / Math.max(1, nf - 1)))) : [await shot(+a.full ? 1280 : 900)] }; }
    if (act === 'frames') { const n = Math.max(2, nf || 4), every = Math.max(60, Math.round((+a.ms || 1000) / (n - 1))); return { text: `${n} frames, ${every}ms apart (oldest first)`, images: await frames(n, every) }; }
    if (act === 'animations') { const r = await js(ANIMS); const fmt = x => `- ${x.type} "${x.name}" on ${x.el || '?'} · ${x.state} · ${x.duration}ms${x.delay ? ' delay ' + x.delay + 'ms' : ''} · ${x.easing} · ×${x.iterations}${x.direction && x.direction !== 'normal' ? ' ' + x.direction : ''}${x.keyframes?.length ? '\n    keyframes: ' + JSON.stringify(x.keyframes).slice(0, 500) : ''}`;
      return { text: `running animations (${r.running.length}):\n${r.running.map(fmt).join('\n') || '- none right now (hover, click or scroll first, or use the started-list those actions return)'}\n\n@keyframes in stylesheets (${r.keyframes.length}):\n${r.keyframes.map(k => '- ' + k).join('\n') || '- none readable'}\n\nlibraries: ${r.libs.join(', ') || 'none detected'}${r.scripts.length ? '\nanimation-related scripts: ' + r.scripts.join(', ') : ''}\ncanvas: ${r.canvases.map(c => `${c.sel} ${c.size} ${c.ctx}`).join(', ') || 'none'}\nsticky/fixed: ${r.sticky.join(', ') || 'none'}` }; }
    if (act === 'console') {
      const want = String(a.level || 'all'), pick = want === 'errors' || want === 'error' ? ['error', 'network', 'blocked'] : want === 'warn' ? ['warn', 'error', 'network', 'blocked'] : null;
      const l = logs.filter(x => pick ? pick.includes(x.level) : true), cnt = lv => logs.filter(x => x.level === lv).length;
      let out = `console of ${win.webContents.getURL().slice(0, 200)} (since the browser opened; ${cnt('error')} errors, ${cnt('warn')} warnings, ${cnt('log')} logs, ${cnt('network')} failed requests${cnt('blocked') ? ', ' + cnt('blocked') + ' blocked by Kyber' : ''}):\n` + (l.slice(-80).map(fmtLog).join('\n') || '- (empty)');
      if (a.code != null && String(a.code).trim()) {
        const h = host();
        if (!isLocal(h)) out += `\n\ncode not run: running JavaScript in the page is only allowed on sites on the user's own computer or LAN (localhost, 127.0.0.1, 192.168.x). On ${h} use the console output above, "animations" and "inspect" instead.`;
        else { const n1 = seq; let r; try { r = await js(`(async () => { try { const v = await (0, eval)(${JSON.stringify(String(a.code).slice(0, 4000))}); return { ok: true, v: typeof v === 'string' ? v : (() => { try { return JSON.stringify(v, null, 1); } catch { return String(v); } })() }; } catch (e) { return { ok: false, v: String(e && e.stack || e) }; } })()`, 10000); } catch (e) { r = { ok: false, v: e.message }; }
          out += `\n\n> ${String(a.code).slice(0, 300)}\n${r.ok ? '' : 'Error: '}${String(r.v ?? 'undefined').slice(0, 4000)}` + problemsSince(n1); }
      }
      if (a.clear) logs.length = 0;
      return { text: out };
    }
    if (act === 'inspect') { if (!a.selector) return { text: 'Error: give a selector' }; const r = await js(INSPECT(a.selector)).catch(() => null); if (!r) return { text: 'Error: no element matches ' + a.selector }; return { text: `${r.sel} box ${r.box.join(',')}${r.text ? ' "' + r.text + '"' : ''}\nstyle:\n${Object.entries(r.style).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\nhtml: ${r.html}` }; }
    return { text: 'Error: unknown action. Use open, click, double_click, hover, type, press, scroll, back, wait, screenshot, frames, animations, inspect, console or close.' };
  }
  const small = async () => { if (!win || win.isDestroyed()) return null; const i = await win.webContents.capturePage(); return { at: lastAt, img: i.isEmpty() ? '' : 'data:image/jpeg;base64,' + i.resize({ width: 520 }).toJPEG(62).toString('base64') }; }; // ภาพเล็กสำหรับกระดานงานของ OpenDex
  return { run, live, small, close: () => { if (win && !win.isDestroyed()) win.destroy(); win = null; cursors.clear(); } };
}

// ทีม AI: หน้าต่างเบราว์เซอร์แยกต่อ agent (คุกกี้แยกกัน) → ทำงานพร้อมกันได้จริง ไม่ต้องรอคิวหน้าต่างเดียว
// เกิน MAX_AGENT_WINDOWS ตัว = ตัวที่เหลือใช้หน้าต่างของหัวหน้าร่วมกัน (ผลัดกันเหมือนเดิม) กันเครื่องลูกค้าหนัก
const MAX_AGENT_WINDOWS = 5;
function createBrowsers({ BrowserWindow, partition = 'kyber-browse-' + Math.random().toString(36).slice(2) } = {}) {
  const all = new Map(), names = new Map();
  const of = who => {
    let id = who?.id ? String(who.id).slice(0, 40) : 'main';
    if (!all.has(id) && id !== 'main' && [...all.keys()].filter(k => k !== 'main').length >= MAX_AGENT_WINDOWS) id = 'main';
    if (!all.has(id)) all.set(id, createBrowser({ BrowserWindow, partition: partition + '-' + id }));
    if (id !== 'main' || !who?.id) names.set(id, String(who?.name || 'Kyber').slice(0, 40));
    return all.get(id);
  };
  const run = a => of(a?._agent).run(a);
  // จอสดของทุก agent: ตัวที่เพิ่งทำล่าสุดอยู่บนสุด (ภาพย่อในแชตใช้ตัวนั้น) · screens = ทุกจอ ให้หน้าแชตวาดเป็นตาราง
  const live = async () => {
    const screens = (await Promise.all([...all].map(async ([id, b]) => { const s = await b.live().catch(() => null); return s && { id, name: names.get(id) || 'Kyber', ...s }; }))).filter(Boolean).sort((a, b) => b.at - a.at);
    return screens.length ? { ...screens[0], screens } : null;
  };
  const small = async () => (await Promise.all([...all.values()].map(b => b.small().catch(() => null)))).filter(x => x?.img).sort((a, b) => b.at - a.at)[0]?.img || null; // หน้าต่างที่ขยับล่าสุด
  return { run, live, small, close: () => { for (const b of all.values()) b.close(); all.clear(); names.clear(); } };
}

module.exports = { createBrowser, createBrowsers, MAX_AGENT_WINDOWS, HOOK, ELEMS, ANIMS, INSPECT, LOCATE, CAPTCHA_RE, OPEN_PER_HOST, TERMS, isSensitive, isLocal, attackKind };
