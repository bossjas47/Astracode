// เครื่องมือ stress_page: เปิดหน้าเดิมหลายรอบ แต่ละรอบทำให้ข้อมูลที่หน้าดึงมามีปัญหาแบบหนึ่ง (ช้า เซิร์ฟเวอร์ล่ม เน็ตหลุด ว่าง ยาว เยอะ ขาด) แล้วบอกว่ารอบไหนค้าง เงียบ หรือพัง
// ไม่เรียกโมเดล · ดักคำขอในเบราว์เซอร์ จึงไม่มีอะไรไปถึงเซิร์ฟเวอร์จริงในรอบที่จำลองว่าล่ม และคำขอที่เขียนข้อมูล (POST …) ไม่ถูกส่งออกไปเลยทุกรอบ
/* global document, getComputedStyle, Buffer, O_OPEN, O_FIND, O_LOOK, O_CHANGE */ // ของฝั่งเบราว์เซอร์
import { limited } from './core.js';
import { CAP_SEE, PHONE_UA, VIEWS, blockedSite, browserMs, runBrowser } from './browser.js';
import { safeUrl } from './dexwatch.js';
import { GL3D } from './scene3d.js';
import { HOME, findOn, notOwn, openPage, remote, serveSet } from './usepage.js';

export const STRESS_HOUR = 15, STRESS_FREE = 5;
export const CASES = { slow: 'slow connection (answers after 3 s)', down: 'server error 500', offline: 'no connection', empty: 'nothing in the lists', long: 'very long texts and big numbers', many: '200 rows', missing: 'fields without a value' };

// ---------- รันข้างเบราว์เซอร์ (ส่งไปเป็นข้อความ ห้ามอ้างอะไรนอกฟังก์ชัน) ----------
/** แก้คำตอบของ API ตามรอบ · shown = ข้อความบนหน้าปกติ ใช้เลือกว่าช่องไหนถูกแสดงจริง (รหัส วันที่ ที่อยู่รูป ไม่แตะ) */
function changeJson(kind, data, shown) {
  const LONG = 'บริษัทตัวอย่างชื่อยาวมากจำกัดมหาชน สาขากรุงเทพมหานครอมรรัตนโกสินทร์ Donaudampfschifffahrtsgesellschaftskapitaen', seen = v => shown.includes(String(v).replace(/\s+/g, ' ').trim());
  const id = k => /^(?:_?id|uuid|slug|key|type|status|kind|role|currency|locale)$|(?:Id|_id|At|_at|Url|_url|Date|_date)$/.test(k), code = v => /^(?:https?:|\/|data:|#[0-9a-f]{3,8}$|\d{4}-\d\d-\d\d)|^[\w.+-]+@[\w-]+\.\w/i.test(v);
  let grown = false;
  const go = (v, k, deep) => {
    if (deep > 8) return v;
    if (Array.isArray(v)) {
      if (kind === 'empty') return [];
      if (kind === 'many' && !grown && v.length && v[0] && typeof v[0] === 'object') { grown = true; return Array.from({ length: 200 }, (_, i) => { const r = { ...v[i % v.length] }; for (const q of ['id', '_id', 'uuid', 'key', 'slug']) if (r[q] != null && i >= v.length) r[q] = typeof r[q] === 'number' ? 900000 + i : `${r[q]}-${i}`; return r; }); }
      return v.map(x => go(x, k, deep + 1));
    }
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([q, x]) => [q, go(x, q, deep + 1)]));
    if (kind === 'long') return typeof v === 'string' && !id(k) && !code(v) && v.trim().length > 1 && seen(v) ? LONG : typeof v === 'number' && !id(k) && (seen(v) || seen(v.toLocaleString('en-US'))) ? 123456789.5 : v;
    if (kind === 'missing') return (typeof v === 'string' || typeof v === 'number') && !/^(?:_?id|uuid|key|slug)$/.test(k) && (seen(v) || (typeof v === 'number' && seen(v.toLocaleString('en-US')))) ? null : v;
    return v;
  };
  return go(data, '', 0);
}
/** สิ่งที่คนเห็นบนหน้าตอนนี้ และร่องรอยของปัญหา */
function look() {
  const d = document.documentElement, W = d.clientWidth, name = e => (e.id && /^[a-z][\w-]*$/i.test(e.id) ? '#' + e.id : e.tagName.toLowerCase() + [...e.classList].filter(c => /^[a-z][\w-]*$/i.test(c)).slice(0, 2).map(c => '.' + c).join(''));
  const vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 2 && r.height > 2 && c.visibility !== 'hidden' && +c.opacity > .05; };
  const text = (document.body ? document.body.innerText : '').replace(/\u200b/g, ''), lines = [...new Set(text.split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean))].slice(0, 700), out = [], wide = [], spin = [];
  const all = [...document.body.querySelectorAll('*')].slice(0, 6000);
  for (const e of all) {
    if (/^(?:SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(e.tagName)) continue; const c = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || c.visibility === 'hidden') continue;
    const cls = String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || '');
    if (spin.length < 6 && (/(?:^|[\s_-])(?:spinner|spin|loader|loading|skeleton|shimmer|placeholder-glow)(?:$|[\s_-])/i.test(cls) || e.getAttribute('aria-busy') === 'true' || e.getAttribute('role') === 'progressbar' || (c.animationName !== 'none' && c.animationIterationCount === 'infinite' && r.width < 160 && r.height < 160)) && vis(e)) spin.push(name(e));
    if (r.right > W + 3 && c.position !== 'fixed' && wide.length < 40) { let p = e.parentElement, held = false; while (p && p !== document.body) { if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) { held = true; break; } p = p.parentElement; } if (!held) wide.push([Math.round(r.right - W), name(e)]); }
    if (out.length < 12 && e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
      const g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(); let b = e; while (b && b !== document.body) { const s = getComputedStyle(b); if (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderRightWidth) > 0 || /auto|scroll/.test(s.overflowX)) break; b = b.parentElement; }
      if (b && b !== document.body && !/auto|scroll/.test(getComputedStyle(b).overflowX)) { const q = b.getBoundingClientRect(), cut = getComputedStyle(b).overflowX !== 'visible' || c.overflowX !== 'visible'; if (!cut && t.right > q.right + 3) out.push(`${name(e)} runs ${Math.round(t.right - q.right)}px out of ${name(b)}`); }
    }
  }
  return { text, lines, out: [...new Set(out)].slice(0, 6), wide: d.scrollWidth > W + 2 ? { by: d.scrollWidth - W, who: [...new Set(wide.sort((a, b) => b[0] - a[0]).map(x => x[1]))].slice(0, 3) } : null, spin: [...new Set(spin)], n: all.length, typed: [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea')].filter(vis).map(e => e.value).filter(Boolean).slice(0, 8), can: [...document.querySelectorAll('button,a[href],[role=button],input[type=submit]')].filter(vis).map(e => [(e.innerText || e.value || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40), !!e.disabled || e.getAttribute('aria-disabled') === 'true']).filter(x => x[0]).slice(0, 60) };
}
async function stress(x, O) {
  const b64 = b => { if (typeof Buffer !== 'undefined') return Buffer.from(b).toString('base64'); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
  const nap = ms => new Promise(r => setTimeout(r, ms)), t0 = Date.now(), change = O_CHANGE, known = new Map(), key = q => q.method() + ' ' + q.url().split('#')[0], short = u => { const v = new URL(u); return (v.origin + '/' === O.home ? '' : O.host && v.host === O.host ? '' : v.origin) + v.pathname; };
  const mine = (m, u) => { const v = new URL(u), p = v.pathname + v.search; return O.answers.find(a => a.method === m && (a.path === p || a.path === v.pathname || a.path === u.split('#')[0])); };
  const once = async (kind, shown) => {
    const calls = [], late = [];
    const pre = async ctx => ctx.route('**/*', async r => {
      const q = r.request(); if (!/^(?:fetch|xhr)$/.test(q.resourceType()) || /\.(?:js|css|html?|svg|png|jpe?g|webp|gif|woff2?|wasm|glb|gltf)(?:$|\?)/i.test(q.url())) return r.fallback();
      const m = q.method(), write = !/^(?:GET|HEAD|OPTIONS)$/.test(m), a = mine(m, q.url()), c = { m, u: short(q.url()), write, at: Date.now(), step: S0.step }; calls.push(c); const head = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (kind === 'offline') { c.st = 'offline'; return r.abort('internetdisconnected').catch(() => {}); }
      if (kind === 'down') { c.st = 500; return r.fulfill({ status: 500, headers: head, contentType: 'text/html', body: '<html><body><h1>500 Internal Server Error</h1></body></html>' }).catch(() => {}); }
      let body = null, status = 200, type = 'application/json';
      if (a) { status = a.status || 200; body = typeof a.json === 'undefined' ? String(a.text || '') : JSON.stringify(a.json); if (typeof a.json === 'undefined') type = 'text/plain'; }
      else if (write) { c.guess = true; body = '{"ok":true,"success":true}'; }
      else if (known.has(key(q))) ({ body, status, type } = known.get(key(q)));
      else if (O.files) { c.st = 404; c.none = true; return r.fallback(); }
      else { try { const w = await r.fetch({ timeout: 12000, maxRedirects: 3 }); status = w.status(); type = w.headers()['content-type'] || type; body = await w.text(); known.set(key(q), { body, status, type }); } catch { c.st = 'failed'; return r.abort().catch(() => {}); } }
      c.st = status; let v = null; if (/json/i.test(type) || /^\s*[[{]/.test(body)) try { v = JSON.parse(body); } catch { /* ไม่ใช่ JSON */ } if (v !== null) { c.json = true; if (kind && kind !== 'slow') body = JSON.stringify(change(kind, v, shown)); }
      if (kind === 'slow') { c.late = true; late.push(nap(3000)); await nap(3000); } return r.fulfill({ status, headers: head, contentType: type, body }).catch(() => {});
    });
    const S0 = { step: 0 }, S = await O_OPEN({ ...x, pre }, O), { ctx, pg, log } = S, find = O_FIND(() => pg), out = { kind, stuck: '', calls }, see = () => pg.evaluate(O_LOOK).catch(e => ({ text: '', lines: [], out: [], spin: [], can: [], typed: [], dead: String(e && e.message || e).slice(0, 120) }));
    if (S.err && !/^HTTP/.test(S.err)) { await ctx.close().catch(() => {}); return { kind, dead: S.err }; } out.http = S.err;
    if (kind === 'slow') { out.wait = await see(); await Promise.all(late); await nap(700); }
    out.open = await see(); let last = null;
    for (let i = 0; i < O.steps.length && !out.stuck; i++) {
      const s = O.steps[i], on = s.on, text = kind === 'long' && s.do === 'fill' && s.text && !/^\s*[\d.,/:+-]+\s*$|@|^https?:/.test(s.text) ? 'บริษัทตัวอย่างชื่อยาวมากจำกัดมหาชน สาขากรุงเทพมหานครอมรรัตนโกสินทร์ Donaudampfschifffahrtsgesellschaftskapitaen' : s.text; S0.step = log.step = i + 1; const before = calls.length;
      try {
        if (s.do === 'wait') { if (text && !/^\d+$/.test(text)) { if (!await find(text, '', kind === 'slow' ? 6000 : 3000)) out.stuck = `step ${i + 1}: "${text.slice(0, 40)}" did not appear`; } else await nap(Math.min(4000, +text || 800)); continue; }
        if (s.do === 'press') { await pg.keyboard.press(text || 'Enter'); } else {
          const l = await find(on, s.do === 'click' ? '' : 'field', 3000); if (!l) { out.stuck = `step ${i + 1}: nothing is called "${String(on).slice(0, 40)}"`; break; }
          if (s.do === 'fill') await l.fill(text, { timeout: 3000 }); else if (s.do === 'choose') await l.selectOption({ label: text }, { timeout: 2000 }).catch(() => l.selectOption(text, { timeout: 2000 })).catch(() => l.click({ timeout: 2000 })); else { await l.click({ timeout: 4000 }); last = l; }
        }
      } catch (e) { out.stuck = `step ${i + 1}: ${String(e && e.message || e).split('\n')[0].slice(0, 120)}`; break; }
      await nap(kind === 'slow' ? 500 : 300);
      if (kind === 'slow' && last && calls.slice(before).some(c => c.write)) { out.sending = await see(); const w = calls.slice(before).find(c => c.write), n = calls.filter(c => c.write && c.u === w.u).length; if (await last.isVisible().catch(() => false) && await last.isEnabled().catch(() => false)) await last.click({ timeout: 1200 }).catch(() => {}); await nap(300); if (calls.filter(c => c.write && c.u === w.u).length > n) out.twice = `${w.m} ${w.u}`; }
      if (kind === 'slow') { await Promise.all(late); await nap(400); }
    }
    if (O.steps.length) { await S.quiet(pg.waitForLoadState('networkidle', { timeout: 1500 }), 1500); await nap(300); }
    out.end = await see(); out.errs = log.errs; out.says = log.says; out.pic = await pg.screenshot({ type: 'jpeg', quality: 60, timeout: 9000, animations: 'disabled' }).then(b64).catch(() => ''); await ctx.close().catch(() => {}); return out;
  };
  const base = await once('', ''); if (base.dead) return { dead: base.dead }; const shown = base.end.text.replace(/\s+/g, ' ') + ' ' + base.open.text.replace(/\s+/g, ' '), res = [], todo = [...O.cases];
  if (base.calls.length || O.steps.length) await Promise.all([0, 1, 2].map(async () => { while (todo.length) { const k = todo.shift(); if (Date.now() - t0 > O.ms) { res.push({ kind: k, late: true }); continue; } res.push(await once(k, shown).catch(e => ({ kind: k, dead: String(e && e.message || e).split('\n')[0].slice(0, 160) }))); } }));
  // ภาพทุกรอบในแผ่นเดียว: AI เห็นทั้งหมดในรูปเดียว
  const pics = [base, ...O.cases.map(k => res.find(r => r.kind === k))].filter(r => r && r.pic); let sheet = '';
  if (pics.length > 1) { const w = O.phone ? 300 : 460, ctx = await x.browser.newContext({ viewport: { width: Math.min(4, pics.length) * (w + 16) + 16, height: 600 } }), pg = await ctx.newPage(); await pg.setContent(`<body style="margin:16px;background:#e9e9e4;font:600 17px sans-serif;display:flex;flex-wrap:wrap;gap:16px">${pics.map(r => `<div style="width:${w}px"><div style="padding:0 0 6px">${r.kind || 'normal'}</div><img style="width:100%;display:block;border:1px solid #999" src="data:image/jpeg;base64,${r.pic}"></div>`).join('')}</body>`); await nap(200); sheet = await pg.screenshot({ type: 'jpeg', quality: 70, fullPage: true, timeout: 9000 }).then(b64).catch(() => ''); await ctx.close().catch(() => {}); }
  for (const r of [base, ...res]) delete r.pic; return { base, res, sheet };
}
const code = O => remote(stress, O).replace('O_OPEN', () => `(${openPage.toString()})`).replace('O_FIND', () => `(${findOn.toString()})`).replace('O_CHANGE', () => `(${changeJson.toString()})`).replace('O_LOOK', () => `(${look.toString()})`);

// ---------- อ่านผล ----------
const JUNK = /\bundefined\b|\bNaN\b|\[object \w+\]|\bInvalid Date\b|(?<![\w"'])null(?![\w"'])/, SAID = /ผิดพลาด|ไม่สำเร็จ|ลองใหม่|ลองอีกครั้ง|เชื่อมต่อ|อินเทอร์เน็ต|ขัดข้อง|ไม่สามารถ|โหลดไม่|ล้มเหลว|\b(?:errors?|fail(?:ed|ure)?|try again|retry|offline|connection|unavailable|could ?n.?t|cannot|can.?t|unable|went wrong|problem|sorry|oops)\b/i, RAW = /Failed to fetch|NetworkError|Unexpected token|is not valid JSON|TypeError|SyntaxError|Internal Server Error|Cannot read propert|<html|\bat \w+ \(/i, WAIT = /กำลังโหลด|โปรดรอ|กรุณารอ|รอสักครู่|กำลังดึง|\bloading\b|please wait|just a moment|fetching/i, RETRY = /ลองใหม่|ลองอีก|โหลดใหม่|รีเฟรช|\b(?:retry|try again|reload|refresh)\b/i;
const cutS = (s, n = 70) => (s.length > n ? s.slice(0, n) + '…' : s);
/** ผลของรอบเดียวเทียบกับรอบปกติ → { bad: [หนัก], soft: [ควรดู], good: [ที่ทำได้] } */
export function judge(r, base) {
  const bad = [], soft = [], good = []; if (r.late) return { bad, soft: ['not tried: out of time'], good }; if (r.dead) return { bad: [`the page did not open: ${r.dead}`], soft, good }; if (r.end.dead) return { bad: ['the page crashed'], soft, good };
  const k = r.kind, was = new Set([...base.end.lines, ...base.open.lines]), fresh = r.end.lines.filter(l => !was.has(l)), had = base.end.text.replace(/\s+/g, '').length, has = r.end.text.replace(/\s+/g, '').length, errs = (r.errs || []).filter(e => !(base.errs || []).some(b => b.s === e.s)), fail = k === 'down' || k === 'offline', touched = r.calls.length > 0;
  const say = [...fresh, ...(r.says || []).map(s => s.s)].filter(l => SAID.test(l) || (r.says || []).some(s => s.s === l)), stay = r.end.spin.filter(s => !base.end.spin.includes(s)), waits = r.end.lines.filter(l => WAIT.test(l) && l.length < 80 && !base.end.lines.includes(l)), junk = r.end.lines.filter(l => JUNK.test(l) && !base.end.lines.includes(l));
  if (had > 30 && has < 12) bad.push('the page is blank'); if (errs.length) bad.push(`the script stopped: ${errs.slice(0, 3).map(e => cutS(e.s, 160)).join(' | ')}`);
  if (waits.length || stay.length) bad.push(`it still shows that it is loading after everything was answered (${[...waits.slice(0, 1).map(s => `"${cutS(s, 40)}"`), ...stay.slice(0, 2)].join(', ')})`);
  if (junk.length && k !== 'long') bad.push(`people read: ${junk.slice(0, 3).map(s => `"${cutS(s, 60)}"`).join(', ')}`);
  if (fail && touched) {
    const raw = fresh.filter(l => RAW.test(l)), other = fresh.filter(l => !waits.includes(l)); if (raw.length) bad.push(`it shows a message for programmers: "${cutS(raw[0], 90)}"`);
    else if (say.length) good.push(`says "${cutS(say[0], 60)}"`); else bad.push(other.length ? `no word that something failed (new on the page: ${other.slice(0, 3).map(s => `"${cutS(s, 40)}"`).join(', ')})` : 'it says nothing: the person cannot tell that it failed');
    if (say.length && !raw.length && !r.end.can.some(c => RETRY.test(c[0])) && r.calls.some(c => !c.write)) soft.push('no button to try again');
    const typed = r.calls.some(c => c.write) && base.calls.some(c => c.write) && r.fills?.filter(f => !r.end.typed.includes(f)); if (typed?.length) bad.push(`what was typed is gone after the failure ("${cutS(typed[0], 30)}")`);
    const off = r.calls.some(c => c.write) && r.end.can.filter(c => c[1] && base.open.can.some(b => b[0] === c[0] && !b[1])); if (off?.length) bad.push(`the button "${off[0][0]}" stays turned off after the failure, so nobody can try again`);
  }
  if (k === 'slow') {
    const w = r.wait, tell = (v, from) => v && (v.spin.some(s => !from.spin.includes(s)) || v.lines.some(l => WAIT.test(l) || /กำลัง|sending|saving|submitting|processing|\.{3}$|…$/i.test(l) && !from.lines.includes(l)));
    if (w && r.calls.some(c => !c.write && !c.none && c.step === 0) && !tell(w, base.end)) (w.text.replace(/\s+/g, '').length < 12 ? bad : soft).push(w.text.replace(/\s+/g, '').length < 12 ? 'the page is blank while it waits' : 'nothing shows that it is loading'); else if (w && tell(w, base.end)) good.push('shows that it is loading');
    if (r.twice) bad.push(`pressing the button twice sends it twice (${r.twice})`); else if (r.sending) good.push('a second press sends nothing'); if (r.sending && !tell(r.sending, r.open) && !r.sending.can.some(c => c[1])) soft.push('after pressing, nothing shows that it is being sent');
  }
  if (k === 'empty' && r.calls.some(c => c.json)) { const gone = base.end.lines.filter(l => !r.end.lines.includes(l)).length; if (!fresh.filter(l => /\p{L}{3}/u.test(l)).length && gone) bad.push('it says nothing: an empty list looks like a broken page'); else if (fresh.length) good.push(`says "${cutS(fresh.find(l => /\p{L}{3}/u.test(l)) || fresh[0], 60)}"`); }
  if (['long', 'many', 'missing'].includes(k)) {
    if (r.end.wide && !base.end.wide) bad.push(`the page gets ${r.end.wide.by}px wider than the screen${r.end.wide.who.length ? ` (${r.end.wide.who.join(', ')})` : ''}`); const o = r.end.out.filter(t => !base.end.out.includes(t)); if (o.length) bad.push(o.slice(0, 3).join('; '));
    if (k === 'many' && r.end.n > 5500) soft.push('it draws every row at once: show the rows in pages or as people scroll');
  }
  if (r.stuck && !base.stuck && !fail) bad.push(`could not go on: ${r.stuck}`); return { bad, soft, good };
}

export async function stressPage(a, ctx) {
  const { env, who, uid, paid, sees } = ctx, no = result => ({ ok: false, result, label: 'stress the page', q: String(a.url || '').slice(0, 80) }); if (!env.BROWSER) return no('Error: the browser is not available now.');
  const steps = (Array.isArray(a.steps) ? a.steps : []).filter(s => s && typeof s === 'object' && /^(?:click|fill|choose|press|wait)$/.test(s.do)).slice(0, 8).map(s => ({ do: s.do, on: s.on == null ? '' : String(s.on).slice(0, 200), text: s.text == null ? '' : String(s.text).slice(0, 500) }));
  const answers = (Array.isArray(a.answers) ? a.answers : a.answers && typeof a.answers === 'object' ? Object.entries(a.answers).map(([path, json]) => ({ path, json })) : []).filter(q => q && q.path).slice(0, 20).map(q => { const m = /^([A-Z]+)\s+(.+)$/.exec(String(q.path).trim()); let json = q.json; if (typeof json === 'string' && /^\s*[[{]/.test(json)) try { json = JSON.parse(json); } catch { /* ข้อความธรรมดา */ } return { method: String(q.method || m?.[1] || 'GET').toUpperCase(), path: (m?.[2] || String(q.path)).replace(/^(?!\/|https?:)/, '/'), json, text: q.text, status: +q.status || 0 }; });
  if (JSON.stringify(answers).length > 200000) return no('Error: the answers are too long: 3 rows of each list are enough.');
  const want = (Array.isArray(a.cases) ? a.cases : []).filter(k => k in CASES), phone = a.device !== 'pc', o = { ...GL3D, home: HOME, steps, answers, cases: want.length ? want : Object.keys(CASES), view: phone ? VIEWS.phone : VIEWS.pc, phone, ua: PHONE_UA, ms: 38e3 }; let name = '';
  if (/^https?:\/\//i.test(String(a.url || '')) || (a.url && !ctx.files?.size)) {
    const u = safeUrl(/^https?:\/\//i.test(a.url) ? a.url : 'https://' + a.url); if (!u) return no('Error: this is not a public web address. Give a full http(s) URL without a port, IP address or login.');
    const why = await notOwn(env, uid, u); if (why) return no(why.replaceAll('use_page', 'stress_page')); if (await blockedSite(u.hostname)) return no('Error: this site is on the filter for adult content or malware, so the browser does not open it.');
    Object.assign(o, { url: u.href, host: u.host }); name = u.host + u.pathname.replace(/\/$/, '');
  } else { const s = serveSet(ctx.files, a.url); if (s.why) return no(s.why); Object.assign(o, { files: s.files, start: s.start }); name = s.start; }
  if (who && await limited(env, 'stress:' + who, paid ? STRESS_HOUR : STRESS_FREE, 3600e3)) return no(`Error: limit reached (${paid ? STRESS_HOUR : STRESS_FREE} an hour). Go on with what you know.`);
  if (await browserMs(env) > CAP_SEE) return no('Error: the browser has used its time for this month.');
  const r = await runBrowser(env, code(o), { timeout: 60e3 }), d = r.result; if (!d || d.dead) return no(`Error: the page did not open: ${String(d?.dead || r.error || 'no answer').replace(/^page\.goto: /, '')}`);
  const B = d.base, none = [...new Set(B.calls.filter(c => c.none).map(c => `${c.m} ${c.u}`))], pic = sees && d.sheet;
  if (!B.calls.length && !d.res.length) return no('Error: this page asks no server for data when it opens, so there is nothing to disturb. Give steps that make it send something, for example fill in the form and press the button.');
  if (none.length && !B.calls.some(c => !c.none)) return no(`Error: the page asks for ${none.slice(0, 8).join(', ')}, and nothing answers here. Call stress_page again with answers: a normal answer for each, with 2 or 3 rows, e.g. {"path":"${none[0]}","json":{"items":[{"id":1,"name":"Tea"}]}}.`);
  const fills = steps.filter(s => s.do === 'fill').map(s => s.text), rows = o.cases.map(k => { const x = d.res.find(y => y.kind === k); if (x) x.fills = fills; return [k, x ? judge(x, B) : { bad: [], soft: ['not tried'], good: [] }]; }), broken = rows.filter(([, j]) => j.bad.length), weak = rows.filter(([, j]) => !j.bad.length && j.soft.length);
  const line = ([k, j]) => `- ${k} (${CASES[k]}): ${j.bad.length ? 'BROKEN. ' + [...j.bad, ...j.soft].join('. ') : j.soft.length ? 'weak: ' + j.soft.join('. ') : 'ok'}${j.good.length ? `. Good: ${j.good.join(', ')}` : ''}`, first = B.end.lines.filter(l => JUNK.test(l));
  const text = [broken.length ? `${broken.length} of ${rows.length} situations break the page.` : weak.length ? `Nothing breaks, ${weak.length} of ${rows.length} situations could be handled better.` : `The page handled all ${rows.length} situations.`, rows.map(line).join('\n'),
    [B.errs?.length && `Also when all is well there are JavaScript errors: ${B.errs.slice(0, 3).map(e => e.s).join(' | ')}`, first.length && `Also when all is well people read: ${first.slice(0, 2).map(s => `"${cutS(s, 60)}"`).join(', ')}`, B.stuck && `Also when all is well the steps got stuck at ${B.stuck}`].filter(Boolean).join('\n'),
    `Data the page asks for: ${[...new Set(B.calls.map(c => `${c.m} ${c.u}${c.none ? ' (no answer here: give it in answers)' : c.guess ? ' (not sent; answered with {"ok":true})' : ''}`))].slice(0, 12).join(', ') || 'nothing'}`, pic && `The picture shows every situation side by side (${phone ? 'phone' : 'PC'} size).`, broken.length || weak.length ? 'Fix these in the code, then call stress_page again.' : ''].filter(Boolean).join('\n\n');
  return { ok: true, result: text, label: broken.length ? `${broken.length} of ${rows.length} break` : `${rows.length} situations`, q: name, n: broken.length, pics: d.sheet ? [{ view: 'sheet', b64: d.sheet }] : [], step: { of: rows.length, broke: broken.length } };
}
