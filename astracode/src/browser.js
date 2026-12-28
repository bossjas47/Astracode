// เบราว์เซอร์จริงบนเซิร์ฟเวอร์ (Cloudflare Browser Run ผ่าน binding BROWSER ไม่ต้องมี token)
// 1) see_page: AI เปิดลิงก์แล้วเห็นหน้าเว็บขนาดคอมและมือถือ พร้อม error ของหน้า · แชต หน้า Code และ MCP ที่ /v1/mcp
// 2) htmlErrors / htmlShot: เปิดหน้าที่ AI เพิ่งเขียนเพื่อหา error ก่อนส่งงาน (agent.js เรียกใช้)
// เวลาเปิดเบราว์เซอร์รวมต่อเดือนนับไว้ใน settings (br_ms:YYYY-MM): แผนที่จ่ายอยู่รวม 10 ชั่วโมง เกินนั้นชั่วโมงละไม่กี่บาท จึงมีเพดานของเราเองกันบานปลาย
import { limited } from './core.js';
import { getSetting } from './billing.js';
import { safeUrl } from './dexwatch.js';
import { BLANK3D, HOOK3D, PAINT3D } from './scene3d.js';

export const SEE_HOUR = 20, SEE_FREE = 8; // หน้าเว็บต่อคนต่อชั่วโมง: แพลนเสียเงิน / ฟรี
const HOUR = 3600e3; export const CAP_SEE = 20 * HOUR, CAP_CHECK = 9 * HOUR; // เพดานต่อเดือน: ที่ผู้ใช้สั่ง / ที่ระบบตรวจเอง (อยู่ในโควตาที่รวมมาแล้ว)
const monthKey = () => 'br_ms:' + new Date().toISOString().slice(0, 7);
export const browserMs = async env => +(await getSetting(env, monthKey()).catch(() => 0)) || 0;
const spent = (env, ms) => ms > 0 && env.DB.prepare('INSERT INTO settings (key,value) VALUES (?1,?2) ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+?2').bind(monthKey(), Math.round(ms)).run().catch(() => {});

/** รันโค้ด Playwright หนึ่งชุดแล้วปิดเบราว์เซอร์ทันที → { result } | { error, status } */
export async function runBrowser(env, code, { timeout = 45e3 } = {}) {
  const t0 = Date.now(); let id = null, used = 0;
  try {
    const r = await env.BROWSER.script(code, { library: 'playwright', timeout, keepAlive: 10e3 });
    id = r.headers.get('cf-browser-session-id'); used = +r.headers.get('x-browser-ms-used') || 0;
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.success) { const why = String(d?.errors?.[0]?.message || 'status ' + r.status).slice(0, 200); console.log('browser', r.status, why); return { error: why, status: r.status }; }
    return { result: d.result };
  } catch (e) { console.log('browser', e.message); return { error: String(e.message || e).slice(0, 200), status: 0 }; }
  finally { if (id) await env.BROWSER.closeSession(id).catch(() => {}); await spent(env, used || Date.now() - t0); }
}
const B64 = `const b64 = b => { if (typeof Buffer !== 'undefined') return Buffer.from(b).toString('base64'); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };`;

// ---------- เปิดหน้าเว็บจริง ----------
export const VIEWS = { pc: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
export const PHONE_UA = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const seeCode = o => `async ({ page, browser }) => {
  const O = ${JSON.stringify(o)}, GL = ${JSON.stringify(HOOK3D)}, PAINT = ${JSON.stringify(PAINT3D)}; ${B64}
  const quiet = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  const look = async (pg, view) => {
    const errs = [], bad = [], at = u => u.split(/[?#]/)[0].slice(0, 130), ours = u => !/\\/\\/[^/]*challenges\\.cloudflare\\.com/.test(u), put = (l, s) => { s = String(s).replace(/\\s+/g, ' ').slice(0, 220); if (l.length < 12 && !l.includes(s)) l.push(s); };
    pg.on('pageerror', e => put(errs, e && e.message || e)); pg.on('console', m => { if (m.type() === 'error' && !/^%c|Failed to load resource/.test(m.text())) put(errs, m.text()); });
    pg.on('response', r => { if (r.status() >= 400 && ours(r.url())) put(bad, r.status() + ' ' + at(r.url())); }); pg.on('requestfailed', r => { const f = r.failure(); if (f && ours(r.url()) && !/ABORTED/.test(f.errorText)) put(bad, f.errorText.replace('net::', '') + ' ' + at(r.url())); });
    await pg.addInitScript(GL); const t0 = Date.now(); let status = 0;
    try { const r = await pg.goto(O.url, { waitUntil: 'domcontentloaded', timeout: 20000 }); status = r ? r.status() : 0; } catch (e) { return { view, err: String(e && e.message || e).split('\\n')[0].slice(0, 200) }; }
    await quiet(pg.waitForLoadState('load', { timeout: 9000 }), 9000); const load = Date.now() - t0;
    await quiet(pg.waitForLoadState('networkidle', { timeout: 3500 }), 3500);
    if (O.screen > 1) await quiet(pg.evaluate(n => window.scrollTo({ top: n * innerHeight, behavior: 'instant' }), O.screen - 1), 2000);
    await new Promise(r => setTimeout(r, O.screen > 1 ? 1100 : 500));
    const f = await pg.evaluate(() => { const d = document.documentElement, b = document.body; return { title: document.title, lang: d.lang, text: (b ? b.innerText : '').replace(/\\n{3,}/g, '\\n\\n').slice(0, 9000), tall: Math.max(d.scrollHeight, b ? b.scrollHeight : 0), wide: d.scrollWidth, h: innerHeight, w: d.clientWidth, y: Math.round(scrollY), n: performance.getEntriesByType('resource').length, kb: Math.round(performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation')).reduce((a, x) => a + (x.transferSize || 0), 0) / 1024) }; }).catch(e => ({ title: '', text: '', no: String(e && e.message || e).slice(0, 120) }));
    const gl = await quiet(pg.evaluate(PAINT), 6000), pic = await pg.screenshot({ type: 'jpeg', quality: 72, timeout: 12000, animations: 'disabled' }).then(b64).catch(() => '');
    return { view, gl, url: pg.url(), status, load, errs, bad, pic, ...f };
  };
  const jobs = [];
  if (O.pc) jobs.push(page.setViewportSize(O.pc).then(() => look(page, 'pc')));
  if (O.phone) jobs.push(browser.newContext({ viewport: O.phone, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true, userAgent: O.ua }).then(c => c.newPage()).then(p => look(p, 'phone')));
  return (await Promise.all(jobs.map(j => j.catch(e => ({ err: String(e && e.message || e).slice(0, 200) }))))).filter(Boolean);
}`;
/** เว็บที่ตัวกรองครอบครัวของ Cloudflare ปิดไว้ (เนื้อหาผู้ใหญ่ มัลแวร์): ไม่เปิดและไม่ถ่ายภาพ · ถามไม่ได้ = ไม่บล็อก */
export async function blockedSite(host) {
  try {
    const d = await (await fetch(`https://family.cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(2500) })).json();
    return (d.Answer || []).some(a => a.data === '0.0.0.0');
  } catch { return false; }
}
const NAME = { pc: 'PC screen 1280x800', phone: 'phone screen 390x844' };
const list = (t, l) => l?.length ? `${t}:\n${l.map(x => '- ' + x).join('\n')}` : '';
/** ข้อความที่ AI อ่าน: ข้อเท็จจริงของหน้า · error · ข้อความบนหน้า */
export function pageText(u, views, screen, sees) {
  const got = views.filter(v => !v.err), a = got[0], ph = got.find(v => v.view === 'phone'), all = k => [...new Set(got.flatMap(v => v[k] || []))].slice(0, 10);
  const pages = v => Math.max(1, Math.ceil(v.tall / v.h));
  return [`${a.title || '(no title)'}\n${a.url}${a.url !== u ? ` (opened from ${u})` : ''}`,
    `HTTP ${a.status || '?'}, loaded in ${(a.load / 1000).toFixed(1)} s, ${a.n} files, ${a.kb >= 1024 ? (a.kb / 1024).toFixed(1) + ' MB' : a.kb + ' KB'}`,
    got.map(v => `${NAME[v.view]}: the page is ${pages(v)} screen${pages(v) > 1 ? 's' : ''} tall${v.view === 'phone' && v.wide > v.w + 2 ? `, and WIDER than the phone (${v.wide}px > ${v.w}px), so it scrolls sideways` : ''}`).join('\n'),
    [403, 429, 503].includes(a.status) && 'The site may be refusing automated browsers: what you see can differ from what people see.',
    list('JavaScript errors', all('errs')) || 'JavaScript errors: none', list('Failed requests', all('bad')),
    sees ? `Pictures: ${got.filter(v => v.pic).map(v => NAME[v.view] + (screen > 1 ? `, screen ${screen}` : '')).join(' and ')}.${pages(a) > screen || (ph && pages(ph) > screen) ? ` Call see_page again with screen=${screen + 1} to look further down.` : ''}` : 'You cannot see pictures with this model; judge from the facts and the text.', sees && got.some(v => v.gl === 2) && BLANK3D,
    `Text on the page:\n${(a.text || '').trim().slice(0, 6000) || '(none)'}`].filter(Boolean).join('\n\n');
}
/** เปิดหน้าเว็บให้ AI ดู → { ok, result, pics: [{ view, b64 }], label } · who = ตัวนับลิมิต · sees = โมเดลอ่านรูปได้ */
export async function seePage(env, args = {}, { who, max = SEE_HOUR, sees = true } = {}) {
  const u = safeUrl(/^https?:\/\//i.test(String(args.url || '')) ? args.url : 'https://' + String(args.url || '').trim()), no = result => ({ ok: false, result, pics: [], label: 'เปิดเว็บ ' + String(args.url || '').slice(0, 60) });
  if (!u) return no('Error: this is not a public web address. Give a full http(s) URL without a port, IP address or login.');
  if (!env.BROWSER) return no('Error: the browser is not available now. Use web_fetch to read the text of the page instead.');
  if (who && await limited(env, 'see:' + who, max, HOUR)) return no(`Error: page limit reached (${max} pages an hour). Use web_fetch to read text, or go on with what you have.`);
  if (await browserMs(env) > CAP_SEE) return no('Error: the browser has used its time for this month. Use web_fetch to read the text of the page instead.');
  if (await blockedSite(u.hostname)) return no('Error: this site is on the filter for adult content or malware, so the browser does not open it.');
  const screen = Math.min(30, Math.max(1, Math.floor(+args.screen) || 1)), only = String(args.device || ''), pc = only !== 'phone', phone = only !== 'pc';
  const r = await runBrowser(env, seeCode({ url: u.href, screen, ...(pc && { pc: VIEWS.pc }), ...(phone && { phone: VIEWS.phone, ua: PHONE_UA }) }));
  const views = Array.isArray(r.result) ? r.result : [], got = views.filter(v => !v.err);
  if (!got.length) return no(`Error: the page did not open: ${(views[0]?.err || r.error || 'no answer').replace(/^page\.goto: /, '')}. Check the address, or use web_fetch.`);
  if (got.some(v => !safeUrl(v.url))) return no('Error: this address leads to one that is not public.');
  return { ok: true, result: pageText(u.href, views, screen, sees), pics: got.filter(v => v.pic).map(v => ({ view: v.view, b64: v.pic })), errs: new Set(got.flatMap(v => v.errs || [])).size, label: 'เปิดเว็บ ' + u.hostname + u.pathname.replace(/\/$/, '').slice(0, 50) };
}
export const seeTool = { type: 'function', function: { name: 'see_page', description: 'Open a public web page in a real browser and SEE it: pictures at PC and phone size, JavaScript errors, failed requests, load time, text. Use it to check a published site, to look at a site the user wants to copy the style of or complains about, and for pages web_fetch cannot read. To only read an article, web_fetch is faster.', parameters: { type: 'object', properties: { url: { type: 'string', description: 'http(s) URL' }, screen: { type: 'number', description: 'Which screenful to look at: 1 = top (default), 2 = one screen further down' }, device: { type: 'string', enum: ['both', 'pc', 'phone'], description: 'Default both' } }, required: ['url'] } } };

// ---------- เปิดหน้าที่ AI เพิ่งเขียน ----------
// เสิร์ฟ HTML จากที่อยู่จริง (ไม่ใช่ about:blank) เพราะหน้าเว็บส่วนใหญ่ใช้ localStorage ซึ่ง about:blank ห้าม จะได้ error ปลอม
const OWN = 'https://page.kyber.test/', htmlCode = (html, shot) => `async ({ page }) => {
  const errs = [], put = s => { s = String(s).replace(/\\s+/g, ' ').slice(0, 300); if (errs.length < 12 && !errs.includes(s)) errs.push(s); }; ${B64}
  page.on('pageerror', e => { const at = /(?:at |@)[^\\n]*?:(\\d+):\\d+/.exec(String(e && e.stack || '')); put((e && e.message || e) + (at ? ' (line ' + at[1] + ')' : '')); }); page.on('console', m => { if (m.type() === 'error') put(m.text()); }); page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.route(${JSON.stringify(OWN)} + '**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: ${JSON.stringify(html)} }) : r.abort());
  await page.addInitScript(${JSON.stringify(HOOK3D)}); await page.setViewportSize(${JSON.stringify(shot || VIEWS.pc)}); await page.goto(${JSON.stringify(OWN)}, { waitUntil: 'load', timeout: 12000 }).catch(e => { if (!/Timeout/.test(String(e))) throw e; });
  await new Promise(r => setTimeout(r, 900)); ${shot ? `await Promise.race([page.evaluate(${JSON.stringify(PAINT3D)}).catch(() => {}), new Promise(r => setTimeout(r, 6000))]);` : ''} return ${shot ? "{ pic: await page.screenshot({ type: 'jpeg', quality: 60 }).then(b64) }" : '{ errs }'};
}`;
// ไม่ใช่ความผิดของโค้ด: ไม่มีเซิร์ฟเวอร์หลังบ้านในหน้าทดลอง · เบราว์เซอร์นี้ไม่มีการ์ดจอ กล้อง เสียง และสิทธิ์ต่าง ๆ
const NOISE = /Failed to load resource|Failed to fetch|NetworkError|Load failed|net::ERR|ERR_[A-Z_]+|WebGL|WebGPU|\bGPU\b|GL_|AudioContext|NotAllowedError|NotFoundError: Requested device|permission|clipboard|service ?worker|manifest|favicon|Content Security Policy|CORS policy|Unexpected token '<'|is not valid JSON|end of JSON input/i;
/** error ของ JavaScript ตอนเปิดหน้า · null = ตรวจไม่ได้ */
export async function htmlErrors(env, html) {
  if (!env.BROWSER || !html || html.length > 6e6 || await browserMs(env) > CAP_CHECK) return null;
  const r = await runBrowser(env, htmlCode(html), { timeout: 20e3 }); return Array.isArray(r.result?.errs) ? r.result.errs.filter(e => !NOISE.test(e)) : null;
}
export async function htmlShot(env, html, view = VIEWS.phone) {
  if (!env.BROWSER || !html || html.length > 6e6 || await browserMs(env) > CAP_CHECK) return null;
  const r = await runBrowser(env, htmlCode(html, view), { timeout: 25e3 }); return r.result?.pic ? 'data:image/jpeg;base64,' + r.result.pic : null;
}
