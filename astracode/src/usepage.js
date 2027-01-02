// เครื่องมือ use_page: ใช้หน้าเว็บเหมือนคนจริง คลิก กรอก ไปทีละขั้นในเบราว์เซอร์บนเซิร์ฟเวอร์ แล้วบอกว่าติดตรงไหนพร้อมภาพ
// ใช้ได้กับ 1) หน้าที่ AI ทำในแชตหรือโปรเจกต์ (เสิร์ฟจากไฟล์ ไม่ต้องขึ้นเว็บก่อน ส่งข้อมูลออกข้างนอกไม่ได้) 2) เว็บที่ผู้ใช้เผยแพร่บน Kyber 3) เว็บข้างนอกที่พิสูจน์ว่าเป็นของผู้ใช้ด้วยไฟล์ /kyber.txt
// บนเว็บจริงไม่กดจ่ายเงิน สั่งซื้อ หรือลบ และไม่กรอกเลขบัตร: หยุดก่อนถึงขั้นนั้นแล้วบอก
/* global document, location, scrollY, getComputedStyle, MutationObserver, kybO, Buffer, O_OPEN, O_FIND */ // ของฝั่งเบราว์เซอร์
import { limited, sha } from './core.js';
import { VIEWS, browserMs, blockedSite, CAP_SEE, PHONE_UA, runBrowser } from './browser.js';
import { safeUrl } from './dexwatch.js';
import { siteUrl } from './billing.js';
import { mimeOf } from './sites.js';
import { BLANK3D, GL3D } from './scene3d.js';

export const USE_HOUR = 20, USE_FREE = 6, STEPS = 15; // ครั้งต่อคนต่อชั่วโมง: แพลนเสียเงิน / ฟรี
export const HOME = 'https://page.kyber.test/';
/** ทำฟังก์ชันจริงให้เป็นสคริปต์ที่ส่งไปรันข้างเบราว์เซอร์ · __name = ตัวช่วยที่ตัวแพ็กโค้ดใส่เพิ่มเอง ไม่มีอยู่ฝั่งโน้น */
export const remote = (fn, o) => `async x => { const __name = f => f; return (${fn.toString()})(x, ${JSON.stringify(o)}); }`;

/** ไฟล์ของโปรเจกต์ → ของที่เสิร์ฟให้เบราว์เซอร์ได้ · { files, start } หรือ { why } */
export function serveSet(files, want) {
  if (!files?.size) return { why: 'Error: there is no page here yet. Make the page first, or give the url of a site of the user.' };
  const out = {}; let total = 0;
  for (const [p0, c] of files) { const p = String(p0).replace(/^\/+/, ''), t = String(c ?? ''), d = /^data:([\w.+/-]*);base64,/.exec(t); if (/(?:^|\/)(?:\.|node_modules\/)/.test(p) || (total += t.length) > 5e6) continue; out[p] = d ? { m: d[1] || mimeOf(p), b: t.slice(d[0].length) } : { m: mimeOf(p), t }; }
  const pages = Object.keys(out).filter(p => /\.html?$/i.test(p)), w = String(want || '').replace(/^artifact\b.*$|^\d+$/i, '').replace(/^\.?\//, '').split(/[?#]/)[0], // โมเดลชอบส่งเลขหรือชื่อ artifact มาแทนที่อยู่ = หน้าที่ทำไว้ที่นี่
     start = (w && pages.find(p => p === w || p === w + '.html' || p === w.replace(/\/?$/, '/index.html'))) || (!w && (pages.find(p => /^(?:public\/|dist\/|src\/)?index\.html?$/i.test(p)) || (pages.length === 1 && pages[0])));
  if (!start) return { why: pages.length ? `Error: ${w ? `no page named "${w}"` : 'no index.html'} here. Pages: ${pages.slice(0, 20).join(', ')}` : 'Error: this project has no HTML page that opens by itself. Run it, publish it or open a tunnel, and give the url.' };
  if (/<script\b[^>]*\bsrc=["']?[^"'>\s]+\.(?:tsx?|jsx|vue)\b/i.test(out[start].t || '')) return { why: 'Error: this project needs a build step (its page loads .tsx, .ts, .jsx or .vue files), so it cannot be opened from the files alone. Publish it or open a tunnel, and give the url.' };
  return { files: out, start };
}
export const siteCode = async uid => 'kyber-' + (await sha('own-site:' + uid)).slice(0, 20);
/** เว็บนี้เป็นของผู้ใช้คนนี้จริงไหม → '' = ใช่ · ข้อความ = ไม่ใช่ หรือยังพิสูจน์ไม่ได้ */
export async function notOwn(env, uid, u) {
  const ours = new URL(siteUrl(env)).host, main = env.PUBLIC_URL ? new URL(env.PUBLIC_URL).host : ours;
  if (u.host === ours || u.host === main) {
    const slug = /^\/s\/([\w-]+)/.exec(u.pathname)?.[1], s = slug && await env.DB.prepare('SELECT user_id FROM sites WHERE slug=?').bind(slug).first().catch(() => null);
    return s && s.user_id === uid ? '' : 'Error: this address is not a site this user published. use_page works only on the user\'s own sites.';
  }
  const code = await siteCode(uid), get = async p => { try { const r = await fetch(new URL(p, u.origin), { redirect: 'manual', headers: { 'user-agent': 'KyberBot/1.0 (+https://kyber.hypatir.dev/bot)' }, signal: AbortSignal.timeout(6000) }); return r.ok ? (await r.text()).slice(0, 300000) : ''; } catch { return ''; } };
  if ((await get('/kyber.txt')).includes(code) || (await get(u.pathname)).includes(code)) return '';
  return `Error: use_page works only on sites of this user, and ${u.host} has not been confirmed yet. If it is theirs and you can edit it, put a file at ${u.origin}/kyber.txt that contains exactly\n${code}\n(or add <meta name="kyber" content="${code}"> to the page) and call use_page again. A page that runs only on this computer needs a tunnel first, for example: cloudflared tunnel --url http://localhost:3000. To only look at a public page, use see_page.`;
}

// ---------- รันข้างเบราว์เซอร์ (ส่งไปเป็นข้อความ ห้ามอ้างอะไรนอกฟังก์ชัน) ----------
/** เปิดหน้าเริ่มต้น + เสิร์ฟไฟล์ + จด error · ใช้ร่วมกับ match_picture */
export async function openPage(x, O) {
  const at0 = Date.now(), log = { errs: [], bad: [], says: [], step: 0 }, put = (l, s) => { s = String(s).replace(/\s+/g, ' ').slice(0, 220); if (l.length < 12 && !l.some(y => y.s === s)) l.push({ s, n: log.step }); };
  const ctx = await x.browser.newContext({ viewport: O.view, deviceScaleFactor: O.dpr || 1, ...(O.phone ? { isMobile: true, hasTouch: true, userAgent: O.ua } : {}), ...(O.still ? { reducedMotion: 'reduce' } : {}), ...(O.locale ? { locale: O.locale } : {}) }), pg = await ctx.newPage(), own = !!O.files;
  await ctx.addInitScript('globalThis.__name = f => f;'); if (O.init) await ctx.addInitScript(O.init);
  const bytes = f => (typeof Buffer !== 'undefined' ? Buffer.from(f.b, 'base64') : Uint8Array.from(atob(f.b), c => c.charCodeAt(0)));
  if (own) await ctx.route('**/*', r => {
    const q = r.request(), u = new URL(q.url()); if (u.origin + '/' !== O.home) return q.method() === 'GET' ? r.continue() : r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }); // หน้าทดลอง: ส่งข้อมูลออกข้างนอกไม่ได้
    const p = decodeURIComponent(u.pathname).replace(/^\/+/, ''), dir = O.start.includes('/') ? O.start.slice(0, O.start.lastIndexOf('/') + 1) : '', f = [p, dir + p, p + '.html', p.replace(/\/?$/, '/index.html'), dir + p + '.html'].map(k => O.files[k]).find(Boolean) || (p ? null : O.files[O.start]);
    return f ? r.fulfill({ status: 200, contentType: f.m, body: f.b ? bytes(f) : f.t }) : r.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' });
  });
  if (x.pre) await x.pre(ctx, log); // ตัวดักคำขอของผู้เรียก: ลงทะเบียนทีหลัง จึงได้คำขอก่อนตัวเสิร์ฟไฟล์
  const watch = p => {
    p.on('pageerror', e => put(log.errs, (e && e.message) || e)); p.on('console', m => { if (m.type() === 'error' && !/^%c|Failed to load resource/.test(m.text())) put(log.errs, m.text()); });
    p.on('response', r => { if (r.status() >= 400 && !/favicon|challenges\.cloudflare/.test(r.url())) put(log.bad, `${r.status()} ${r.request().method()} ${r.url().split(/[?#]/)[0].replace(O.home, '/').slice(0, 130)}`); });
    p.on('dialog', d => { put(log.says, `${d.type()}: ${d.message()}`); const no = !own && /ลบ|ชำระ|จ่าย|delete|remove|pay/i.test(d.message()); (no ? d.dismiss() : d.accept(d.type() === 'prompt' ? 'test' : undefined)).catch(() => {}); });
  };
  watch(pg); let err = '';
  try { const r = await pg.goto(own ? O.home + (O.start === 'index.html' ? '' : O.start) : O.url, { waitUntil: 'domcontentloaded', timeout: 20000 }); if (r && r.status() >= 400) err = 'HTTP ' + r.status(); } catch (e) { err = String((e && e.message) || e).split('\n')[0].slice(0, 200); }
  const quiet = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  await quiet(pg.waitForLoadState('load', { timeout: 8000 }), 8000); await quiet(pg.waitForLoadState('networkidle', { timeout: 2500 }), 2500); await new Promise(r => setTimeout(r, 400));
  return { ctx, pg, log, watch, quiet, err, at0, paint: () => (O.paint ? quiet(pg.evaluate(O.paint), 6000) : Promise.resolve(0)) };
}
/** หาของบนหน้าจากชื่อที่คนเรียก (ข้อความบนปุ่ม ป้ายของช่อง หรือ CSS) · page = () => หน้าที่เปิดอยู่ · ใช้ร่วมกับ stress_page */
export function findOn(page) {
  const nap = ms => new Promise(r => setTimeout(r, ms));
  return async (on, kind, ms) => {
    const pg = page(), s = String(on || '').trim(); if (!s) return null; const q = JSON.stringify(s), css = /^[#.[]|^[a-z][\w-]*(?:[#.[:]\S|\s*>\s*\S)|^(?:input|button|select|textarea|form|a|h[1-6]|canvas|svg|img|video|dialog|iframe|table)$/i.test(s), end = Date.now() + ms;
    const tries = pg => [...(css ? [pg.locator(s)] : []), ...(kind === 'field' ? [pg.getByLabel(s, { exact: true }), pg.getByPlaceholder(s, { exact: true }), pg.locator(`[name=${q}],[id=${q}]`), pg.getByLabel(s), pg.getByPlaceholder(s), pg.getByRole('textbox', { name: s })] : []),
      ...['button', 'link', 'tab', 'menuitem', 'option', 'checkbox', 'radio', 'switch'].map(r => pg.getByRole(r, { name: s, exact: true })), pg.getByText(s, { exact: true }), ...['button', 'link', 'checkbox', 'radio'].map(r => pg.getByRole(r, { name: s })), pg.getByLabel(s), pg.getByText(s), pg.locator(`[title=${q}],[alt=${q}],[placeholder=${q}],[name=${q}],[data-testid=${q}],[value=${q}]`)];
    for (;;) { const box = pg.locator('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]').last(), top = await box.isVisible().catch(() => false); // มีหน้าต่างเปิดทับอยู่: หาในนั้นก่อน เดิมไปกดปุ่มชื่อคล้ายกันที่อยู่ข้างหลังจนหน้าต่างปิด
      for (const l of top ? [...tries(box), ...tries(pg)] : tries(pg)) { let n = 0; try { n = Math.min(await l.count(), 8); } catch { continue; } for (let i = 0; i < n; i++) if (await l.nth(i).isVisible().catch(() => false)) return l.nth(i); } if (Date.now() > end) return null; await nap(250); }
  };
}
async function walk(x, O) {
  const b64 = b => { if (typeof Buffer !== 'undefined') return Buffer.from(b).toString('base64'); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
  const S = await O_OPEN(x, O), { ctx, log, quiet } = S; let pg = S.pg; const nap = ms => new Promise(r => setTimeout(r, ms)), short = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60), where = () => pg.url().replace(O.home, '/').slice(0, 120);
  if (S.err && !/^HTTP/.test(S.err)) return { dead: S.err };
  ctx.on('page', p => { S.watch(p); pg = p; }); // เปิดแท็บใหม่: ตามไปแท็บนั้น
  const find = O_FIND(() => pg);
  const info = l => l.evaluate(e => { const a = e.closest('a[href]'), b = e.closest('button,[role=button],a,input,select,textarea,label') || e; return { tag: b.tagName.toLowerCase(), type: b.type || '', text: (b.innerText || b.value || b.getAttribute('aria-label') || '').slice(0, 120), nav: !!a && !/^(?:#|javascript:)/.test(a.getAttribute('href') || '#'), card: /cc-|card.?num|cvv|cvc/i.test([e.autocomplete, e.name, e.id, e.placeholder].join(' ')), off: !!b.disabled }; }).catch(() => ({ tag: '', text: '' }));
  const see = () => pg.evaluate(() => { const vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 4 && r.height > 4 && c.visibility !== 'hidden' && +c.opacity > .05; }, t = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 48); return { title: document.title, text: (document.body ? document.body.innerText : '').replace(/\n{3,}/g, '\n\n').slice(0, 5000), can: [...new Set([...document.querySelectorAll('button,a[href],[role=button],[role=tab],input[type=submit]')].filter(vis).map(e => t(e.innerText || e.value || e.getAttribute('aria-label') || e.title)).filter(Boolean))].slice(0, 30), fields: [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]),select,textarea')].filter(vis).map(e => t((e.labels && e.labels[0] && [...e.labels[0].childNodes].filter(n => n.nodeType === 3 || !/SELECT|OPTION/.test(n.nodeName)).map(n => n.textContent).join(' ').trim()) || e.getAttribute('aria-label') || e.placeholder || e.name || e.id || e.type)).filter(Boolean).slice(0, 20) }; }).catch(() => ({ title: '', text: '', can: [], fields: [] }));
  const mark = () => pg.evaluate(() => { globalThis.kybN = 0; if (!globalThis.kybO) { globalThis.kybO = new MutationObserver(l => { globalThis.kybN += l.length; }); kybO.observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); } return [location.href, document.querySelectorAll('*').length, scrollY].join('|'); }).catch(() => '');
  const moved = was => pg.evaluate(w => globalThis.kybN > 0 || [location.href, document.querySelectorAll('*').length, scrollY].join('|') !== w, was).catch(() => true);
  const settle = async () => { await nap(120); await quiet(pg.waitForLoadState('domcontentloaded', { timeout: 6000 }), 6000); await quiet(pg.waitForLoadState('networkidle', { timeout: 1500 }), 1500); await nap(200); };
  const done = []; let stop = null;
  for (let i = 0; i < O.steps.length && !stop; i++) {
    const s = O.steps[i], on = s.on || '', text = s.text == null ? '' : String(s.text), name = `${s.do}${on ? ` "${short(on)}"` : ''}${text ? `${on ? ' : ' : ' '}"${short(text)}"` : ''}`; log.step = i + 1; const says = log.says.length, url0 = pg.url(); let note = '', bad = '';
    if (Date.now() - S.at0 > O.ms) { stop = { n: i + 1, name, why: 'out of time (the steps before it took too long)' }; break; }
    try {
      if (s.do === 'open') { const u = new URL(text || on || '/', pg.url()); if (u.origin !== new URL(pg.url()).origin) bad = 'this address is on another site'; else await pg.goto(u.href, { waitUntil: 'domcontentloaded', timeout: 12000 }); }
      else if (s.do === 'wait') { if (text && !/^\d+$/.test(text)) { if (!await find(text, '', 8000)) bad = `"${short(text)}" did not appear in 8 s`; } else await nap(Math.min(5000, +text || 1000)); }
      else if (s.do === 'expect') { const want = text || on; if (!await find(want, '', 5000)) { const all = await pg.evaluate(() => document.body.innerText).catch(() => ''); if (!all.replace(/\s+/g, ' ').toLowerCase().includes(want.replace(/\s+/g, ' ').toLowerCase())) bad = `"${short(want)}" is not on the page after 5 s`; } }
      else if (s.do === 'press') { if (on) { const l = await find(on, 'field', 4000); if (l) await l.focus(); } await pg.keyboard.press(text || 'Enter'); }
      else {
        const l = await find(on, s.do === 'click' ? '' : 'field', 5000); if (!l) bad = `nothing on the page is called "${short(on)}"`;
        else {
          const f = await info(l), w = `${f.text} ${on}`;
          if (O.live && s.do === 'click' && !f.nav && /ชำระเงิน|จ่ายเงิน|ยืนยันการ(?:ชำระ|สั่งซื้อ|โอน)|โอนเงิน|\bpay\b|place (?:your )?order|buy now|confirm (?:payment|purchase|order)|donate|ลบ|ยกเลิก(?:บัญชี|สมาชิก|แพลน)|delete|(?:remove|close) account|\bdestroy\b/i.test(w)) { stop = { n: i + 1, name, held: true, why: 'this would pay, order or delete on a real site, so it was not pressed. Everything before it worked' }; break; }
          if (O.live && s.do === 'fill' && f.card) { stop = { n: i + 1, name, held: true, why: 'this is a card number field on a real site, so nothing was typed' }; break; }
          const was = await mark();
          if (s.do === 'fill') { if (f.off) bad = 'the field is turned off (disabled)'; else await l.fill(text, { timeout: 4000 }).catch(async () => { await l.click({ timeout: 3000 }); await pg.keyboard.type(text); }); }
          else if (s.do === 'choose') { if (f.tag === 'select') await l.selectOption({ label: text }, { timeout: 2500 }).catch(() => l.selectOption(text, { timeout: 2500 })); else if (/checkbox|radio/.test(f.type)) await l.check({ timeout: 3000 }).catch(() => l.click({ force: true, timeout: 2000 })); else { await l.click({ timeout: 4000 }); if (text) { await nap(250); const o = await find(text, '', 3000); if (!o) bad = `there is no choice "${short(text)}"`; else await o.click({ timeout: 3000 }); } } }
          else if (f.off) bad = 'the button is turned off (disabled)';
          else { await l.click({ timeout: 5000 }).catch(async e => { const m = /<([^>]{1,80})>[^\n]*intercepts pointer events/.exec(String((e && e.message) || e)); if (m) bad = `it is covered by <${m[1]}>, so a person cannot press it`; else throw e; }); if (!bad) { await settle(); if (!await moved(was) && log.says.length === says) note = await pg.evaluate(() => !!document.querySelector('canvas')).catch(() => false) ? 'only the picture in the canvas can have changed: look at it' : 'NOTHING HAPPENED: the page did not change after this click'; } }
        }
      }
    } catch (e) { bad = String((e && e.message) || e).split('\n')[0].slice(0, 160); }
    if (!bad && !note) await settle(); if (pg.url() !== url0) note = `now at ${where()}`; if (log.says.length > says) note += `${note ? '; ' : ''}the page said "${short(log.says.at(-1).s)}"`;
    if (bad) stop = { n: i + 1, name, why: bad }; else done.push({ name, note });
  }
  const now = await see(), gl = await S.quiet(pg.evaluate(O.paint), 6000), pic = await pg.screenshot({ type: 'jpeg', quality: 72, timeout: 12000, animations: 'disabled' }).then(b64).catch(() => ''), out = { done, stop, gl, ...now, url: where(), href: pg.url(), errs: log.errs, bad: log.bad, says: log.says, pic, start: S.err };
  await ctx.close().catch(() => {}); return out;
}
const code = O => remote(walk, O).replace('O_OPEN', () => `(${openPage.toString()})`).replace('O_FIND', () => `(${findOn.toString()})`);

export async function usePage(a, ctx) {
  const { env, who, uid, paid, sees } = ctx, steps = (Array.isArray(a.steps) ? a.steps : []).filter(s => s && typeof s === 'object' && s.do).slice(0, STEPS), no = result => ({ ok: false, result, label: 'use the page', q: String(a.url || '').slice(0, 80) });
  if (!env.BROWSER) return no('Error: the browser is not available now.');
  if (!steps.length) return no('Error: give the steps, for example [{"do":"click","on":"Sign up"},{"do":"fill","on":"Email","text":"a@example.com"},{"do":"expect","text":"Welcome"}].');
  const phone = a.device === 'phone', o = { ...GL3D, home: HOME, steps: steps.map(s => ({ do: String(s.do), on: s.on == null ? '' : String(s.on).slice(0, 200), text: s.text == null ? null : String(s.text).slice(0, 2000) })), view: phone ? VIEWS.phone : VIEWS.pc, phone, ua: PHONE_UA, ms: 40e3 }; let name = '';
  if (/^https?:\/\//i.test(String(a.url || '')) || (a.url && !ctx.files?.size)) {
    const u = safeUrl(/^https?:\/\//i.test(a.url) ? a.url : 'https://' + a.url); if (!u) return no('Error: this is not a public web address. Give a full http(s) URL without a port, IP address or login.');
    const why = await notOwn(env, uid, u); if (why) return no(why); if (await blockedSite(u.hostname)) return no('Error: this site is on the filter for adult content or malware, so the browser does not open it.');
    Object.assign(o, { url: u.href, live: true }); name = u.host + u.pathname.replace(/\/$/, '');
  } else { const s = serveSet(ctx.files, a.url); if (s.why) return no(s.why); Object.assign(o, { files: s.files, start: s.start }); name = s.start; }
  if (who && await limited(env, 'use:' + who, paid ? USE_HOUR : USE_FREE, 3600e3)) return no(`Error: limit reached (${paid ? USE_HOUR : USE_FREE} tries an hour). Go on with what you know.`);
  if (await browserMs(env) > CAP_SEE) return no('Error: the browser has used its time for this month.');
  const r = await runBrowser(env, code(o), { timeout: 60e3 }), d = r.result;
  if (!d || d.dead) return no(`Error: the page did not open: ${String(d?.dead || r.error || 'no answer').replace(/^page\.goto: /, '')}`);
  if (o.live && !safeUrl(d.href)) return no('Error: the page went to an address that is not public.');
  const all = steps.length, ls = (t, l) => (l?.length ? `${t}:\n${l.map(x => `- ${x.s}${x.n ? ` (step ${x.n})` : ' (when the page opened)'}`).join('\n')}` : '');
  const text = [d.stop ? (d.stop.held ? `Stopped on purpose before step ${d.stop.n} of ${all}: ${d.stop.name}. ${d.stop.why}.` : `STUCK at step ${d.stop.n} of ${all}: ${d.stop.name}. ${d.stop.why}.`) : `All ${all} steps worked.`,
    [...d.done.map((s, i) => `${i + 1}. ${s.name}: ok${s.note ? ` (${s.note})` : ''}`), ...(d.stop && !d.stop.held ? [`${d.stop.n}. ${d.stop.name}: STUCK`] : [])].join('\n'),
    d.start && `The first page answered ${d.start}.`, sees && d.gl === 2 && BLANK3D, ls('JavaScript errors', d.errs) || 'JavaScript errors: none', ls('Failed requests', d.bad), `Page now: ${d.title || '(no title)'} ${o.live ? d.href : d.url}${sees && d.pic ? ` (see the picture, ${phone ? 'phone' : 'PC'} size)` : ''}`,
    d.stop && !d.stop.held && [d.can.length && `Can be clicked there: ${d.can.join(' | ')}`, d.fields.length && `Fields there: ${d.fields.join(' | ')}`].filter(Boolean).join('\n'), `Text on the page:\n${(d.text || '').trim().slice(0, d.stop ? 2500 : 1500) || '(none)'}`,
    !o.live && 'This was the page from the files: nothing was sent to other servers, so answers from an API are empty here.'].filter(Boolean).join('\n\n');
  return { ok: true, result: text, label: d.stop ? (d.stop.held ? `stopped before step ${d.stop.n}` : `stuck at step ${d.stop.n} of ${all}`) : `${all} steps worked`, q: name, n: d.done.length, pics: d.pic ? [{ view: phone ? 'phone' : 'pc', b64: d.pic }] : [], step: { of: all, ...(d.stop && (d.stop.held ? { held: d.stop.n } : { halt: d.stop.n })) } };
}
