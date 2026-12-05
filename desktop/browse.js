// เบราว์เซอร์ซ่อนของแต่ละงาน Agent: เปิดเว็บ คลิก พิมพ์ hover เลื่อน แล้วอ่านกลไก/อนิเมชันของหน้าเป็นข้อความ + ภาพต่อเนื่อง
// · หน้าต่างซ่อน (ไม่แย่งเมาส์ผู้ใช้) และ session แยกในหน่วยความจำ (ไม่เห็นคุกกี้/ล็อกอินของผู้ใช้หรือของ Kyber)
// · หลายงานรันพร้อมกันได้: งานละหน้าต่าง
// · กติกา: ไม่พิมพ์ลงช่องรหัสผ่าน/บัตร · ไม่กด captcha · จำกัดการเปิดหน้าต่อโดเมน · เฉพาะ http(s)
'use strict';

const OPEN_PER_HOST = 40, MIN_GAP_MS = 400, MAX_FRAMES = 4, MAX_ELEMS = 60;
const CAPTCHA_RE = /(recaptcha|hcaptcha|challenges\.cloudflare\.com|turnstile|arkoselabs|funcaptcha|geetest)/i;
const SECRET_RE = /^(password)$|^cc-|card|cvc|cvv|otp|one-time-code/i;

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

function createBrowser({ BrowserWindow, partition = 'kyber-browse-' + Math.random().toString(36).slice(2) } = {}) {
  let win = null, lastAt = 0; const opens = new Map();
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  const ensure = async (width = 1280, height = 800) => {
    if (win && !win.isDestroyed()) { const [w, h] = win.getContentSize(); if (w !== width || h !== height) { win.setContentSize(width, height); await wait(200); } return win; }
    win = new BrowserWindow({ show: false, width, height, useContentSize: true, webPreferences: { partition, offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    win.webContents.setAudioMuted(true); win.webContents.setFrameRate(30); // offscreen = วาดต่อเนื่องแม้ซ่อน (หน้าต่างซ่อนธรรมดาหยุดวาด อนิเมชันไม่เดิน)
    win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) win.loadURL(url).catch(() => {}); return { action: 'deny' }; }); // ลิงก์เปิดแท็บใหม่ = เปิดในหน้าต่างเดิม
    win.webContents.session.setPermissionRequestHandler((_, __, cb) => cb(false)); // ไม่ให้กล้อง/ไมค์/ตำแหน่ง/แจ้งเตือน
    win.webContents.session.on('will-download', e => e.preventDefault());
    win.webContents.on('dom-ready', () => win.webContents.executeJavaScript(HOOK).catch(() => {}));
    return win;
  };
  const js = (code, ms = 8000) => Promise.race([win.webContents.executeJavaScript(code, true), wait(ms).then(() => { throw new Error('page script timed out'); })]);
  const shot = async (w = 900) => { const img = await win.webContents.capturePage(); return 'data:image/jpeg;base64,' + img.resize({ width: Math.min(w, img.getSize().width) }).toJPEG(70).toString('base64'); };
  const mouse = async (type, x, y, extra = {}) => win.webContents.sendInputEvent({ type, x, y, ...extra });
  const pageText = p => `${p.title || '(no title)'} · ${p.url}\nscroll ${p.scrollY}/${p.height}px · viewport ${p.viewport.join('x')}${p.heads.length ? '\nheadings: ' + p.heads.join(' | ') : ''}\nelements (selector → text, center x,y${''}):\n` + p.elems.map(e => `- ${e.tag} "${e.text}" → ${e.sel} @${e.x},${e.y}${e.vis ? '' : ' (off screen)'}`).join('\n');
  const startedSince = async t0 => { const l = await js(`(window.__kyb?.log || []).filter(x => x.t >= ${t0})`).catch(() => []); if (!l.length) return 'nothing animated (no CSS animation or transition started)'; const g = new Map(); for (const x of l) { const k = `${x.kind} ${x.name} on ${x.el}`; g.set(k, (g.get(k) || 0) + 1); } return [...g].slice(0, 25).map(([k, n]) => `- ${k}${n > 1 ? ' ×' + n : ''}`).join('\n'); };
  const frames = async (n, every) => { const out = []; for (let i = 0; i < n; i++) { out.push(await shot(640)); if (i < n - 1) await wait(every); } return out; };
  const now = () => js('Math.round(performance.now())').catch(() => 0);

  async function run(a = {}) {
    const act = String(a.action || '');
    const gap = Date.now() - lastAt; if (gap < MIN_GAP_MS) await wait(MIN_GAP_MS - gap); lastAt = Date.now();
    if (act === 'close') { if (win && !win.isDestroyed()) win.destroy(); win = null; return { text: 'browser closed' }; }
    const width = Math.max(320, Math.min(1920, +a.width || 1280)), height = Math.max(400, Math.min(1400, +a.height || (width < 700 ? 844 : 800)));
    if (act === 'open') {
      let u; try { u = new URL(String(a.url || '')); } catch { return { text: 'Error: give a full http(s) URL' }; }
      if (!/^https?:$/.test(u.protocol)) return { text: 'Error: only http(s) pages can be opened' };
      const n = (opens.get(u.host) || 0) + 1; if (n > OPEN_PER_HOST) return { text: `Error: opened ${u.host} ${OPEN_PER_HOST} times in this task already. Work with the pages you have loaded (click/scroll) instead of reloading.` }; opens.set(u.host, n);
      await ensure(width, height);
      await Promise.race([win.loadURL(u.href).catch(e => { if (!/ERR_ABORTED/.test(e.message)) throw e; }), wait(25000)]).catch(e => { throw new Error('could not load the page: ' + e.message); });
      await wait(Math.min(10000, Math.max(300, +a.ms || 1500))); await js(HOOK).catch(() => {});
      const p = await js(ELEMS), cap = CAPTCHA_RE.test(await js('[...document.querySelectorAll("iframe,script")].map(e => e.src).join(" ")').catch(() => '')) ? '\nNote: this page has a captcha / bot check. Do not try to solve or click it; ask the user to do it if it blocks you.' : '';
      return { text: pageText(p) + cap, images: [await shot()] };
    }
    if (!win || win.isDestroyed()) return { text: 'Error: no page open. Call browser with action "open" and a url first.' };
    await ensure(width, height);
    const settle = Math.min(5000, Math.max(0, a.ms != null ? +a.ms : 900)), nf = Math.min(MAX_FRAMES, Math.max(0, +a.frames || 0));
    const after = async (t0, label) => { const imgs = nf ? await frames(nf, Math.max(60, Math.round(settle / Math.max(1, nf - 1)))) : (await wait(settle), [await shot()]); const p = await js(ELEMS); return { text: `${label}\nanimations/transitions that started:\n${await startedSince(t0)}\n\n${pageText(p)}`, images: imgs }; };
    if (['click', 'double_click', 'hover', 'type'].includes(act)) {
      let pt;
      if (a.selector || a.text) { pt = await js(LOCATE(a.selector, a.text)); if (pt.err) return { text: `Error: element ${pt.err} (${a.selector || a.text}). Use a selector or visible text from the element list.` }; if (pt.frame && CAPTCHA_RE.test(pt.frame)) return { text: 'Error: that is a captcha / bot check. Do not solve it; ask the user.' }; }
      else if (a.x != null && a.y != null) pt = { x: Math.round(+a.x), y: Math.round(+a.y), sel: `(${a.x},${a.y})` };
      else return { text: 'Error: give selector, text, or x and y' };
      const hit = await js(`(() => { const e = document.elementFromPoint(${pt.x}, ${pt.y}); if (!e) return {}; const ac = (e.getAttribute('autocomplete') || '') + ' ' + (e.name || '') + ' ' + (e.id || ''); return { tag: e.tagName, frame: e.tagName === 'IFRAME' ? e.src : '', secret: e.type === 'password' || /(^|\\s)(cc-|current-password|new-password|one-time-code)/.test(ac) || /card.?num|cvc|cvv|otp/i.test(ac) }; })()`).catch(() => ({}));
      if (hit.frame && CAPTCHA_RE.test(hit.frame)) return { text: 'Error: that is a captcha / bot check. Do not solve it; ask the user.' };
      if (act === 'type' && (pt.secret || hit.secret || SECRET_RE.test(String(a.field || '')))) return { text: 'Error: this is a password / card / one-time-code field. The browser tool does not type secrets; ask the user to sign in or pay themselves.' };
      const t0 = await now();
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
    if (act === 'inspect') { if (!a.selector) return { text: 'Error: give a selector' }; const r = await js(INSPECT(a.selector)).catch(() => null); if (!r) return { text: 'Error: no element matches ' + a.selector }; return { text: `${r.sel} box ${r.box.join(',')}${r.text ? ' "' + r.text + '"' : ''}\nstyle:\n${Object.entries(r.style).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\nhtml: ${r.html}` }; }
    return { text: 'Error: unknown action. Use open, click, double_click, hover, type, press, scroll, back, wait, screenshot, frames, animations, inspect or close.' };
  }
  return { run, close: () => { if (win && !win.isDestroyed()) win.destroy(); win = null; } };
}

module.exports = { createBrowser, HOOK, ELEMS, ANIMS, INSPECT, LOCATE, CAPTCHA_RE, OPEN_PER_HOST };
