// เปิดทุกหน้าในเบราว์เซอร์จริง (Chromium) กับ API จำลอง: หน้าต้องวาดได้และไม่มี error ของ JavaScript
// รัน: npm run e2e (ต้องมี playwright) · ไม่ได้แตะ Worker จริง ทดสอบเฉพาะโค้ดฝั่งหน้าเว็บ
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CASES } from './noderun-cases.mjs';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = req('playwright-core'); } // CI ใช้ playwright-core กับ Chrome ของเครื่อง (CHROME_PATH)
const { chromium } = pw;
// หน้าเว็บส่งพร้อม CSP ตัวจริงของ Worker (บังคับใช้): สคริปต์/handler inline ที่ CSP บล็อก = หน้าพัง
const { CSP, sandboxed } = await import('../src/worker.js');
const PREVIEW_CSP = sandboxed(new Response(''), '/preview.html').headers.get('content-security-policy'); // /preview, /node-runner: CSP แยกเหมือนบนโปรดักชัน
const cspFor = f => /(preview|node-runner)\.html$/.test(f) ? PREVIEW_CSP : CSP;
const cspErr = m => /Content Security Policy|Refused to (execute|load|apply|evaluate|connect|frame)/i.test(m);
// เบราว์เซอร์แจ้ง "ResizeObserver loop" เป็น error ของ window (Playwright ไม่นับเป็น pageerror) หน้าแชตเคยเอาไปโชว์ลูกค้า
const SIZE_LOOP = () => addEventListener('error', e => { if (/ResizeObserver/.test(e.message || '')) console.error('size loop: ' + e.message); });
const pub = join(dirname(fileURLToPath(import.meta.url)), '../public');
const usage = { pct4h: 12, pctWeek: 34, reset4h: Date.now() + 3600e3, resetWeek: Date.now() + 5 * 864e5, use4h: true };
const models = [{ id: 1, name: 'Flash', provider: 'openai', multiplier: 1, vision: 1, effort: 'none', cap_pct: 0 }, { id: 2, name: 'Sonnet', provider: 'anthropic', multiplier: 5, vision: 1, effort: 'anthropic', effort_levels: 'low,high', cap_pct: 30 }];
const ME = admin => ({ email: 'tester@example.com', role: admin ? 'admin' : 'user', plan: { id: 2, name: 'Plus', paid: true, api_limit: true, expires: Date.now() + 9 * 864e5, period: 'month', team: null }, balance: 120, ref_code: 'AB12', email_verified: true, totp_on: false, has_password: true, instructions: '', wallet_overflow: false, auto_renew: true, usage, reset_credits: 0, reset_list: [], models, promptpay_id: '0800000000', pay_info: { bank_name: 'Bank', bank_account: '111-1-11111-1', bank_holder: 'Holder' } });
const plans = [{ id: 1, name: 'Free', price: 0, description: 'ฟรี', seats: 1, models: [{ name: 'Flash', week: 50 }] }, { id: 2, compare: 'ใช้ได้มากกว่า Claude Pro + ChatGPT Plus รวมกัน ~5 เท่า', name: 'Plus', price: 349, price_year: 3490, description: 'ดี', seats: 1, api_limit: 1, models: [{ name: 'Flash', week: 900 }, { name: 'Sonnet', week: 90 }] }, { id: 3, name: 'Team 5', price: 1790, price_year: 17900, description: 'ทีม', seats: 5, shared_pool: 1, api_limit: 1, models: [{ name: 'Flash', week: 5000 }] }];
const API = (admin, loggedIn) => ({
  '/api/me': loggedIn ? ME(admin) : null, '/api/settings/public': { search: true }, '/api/plans': plans,
  '/api/pricing': { note: '', plans: plans.map(p => ({ id: p.id, name: p.name, price: p.price, limit_week: 30 })), models: [{ id: 1, name: 'Flash', provider: 'openai', in: 2.5, out: 10, cache: 0.2, cache_write: 0, plans: [1, 2], multiplier: 1, official: { in: 0.3, out: 1.2 } }, { id: 9, name: 'PerRequest', provider: 'openai', req: 1.2, in: 0, out: 0, cache: 0, plans: [2], multiplier: 1 }] },
  '/api/pricing/calc': { per1: 0.01, month: 3, plans: [{ id: 2, pct: 12 }] },
  '/api/status': { updated: Date.now(), models: [{ name: 'Flash', uptime: 99.9, state: 'ok', down: false, days: Array.from({ length: 30 }, () => ({ ok: 5, err: 0 })) }] },
  '/api/wallet': { balance: 120, ref_code: 'AB12', referred: 0, referred_paid: 0, bonus: 20, tx: [{ amount: 100, balance_after: 120, kind: 'topup', ref: null, created_at: Date.now() }] },
  '/api/team': { team: null }, '/api/usage/daily': { days: [{ d: Date.now() - 864e5, n: 3, units: 0.4, pct: 1.2 }], models: [{ name: 'Flash', n: 3, units: 0.4 }] }, '/api/memories': [], '/api/tasks': [{ id: 1, prompt: 'สรุปข่าว', hour: 8 }], '/api/gift': [], '/api/docs': [], '/api/sessions': [], '/api/keys': [], '/api/keys/stats': [], '/api/admin-gate': { set: true, ok: true },
  '/api/admin/model-pnl': { days: 30, plan_rev: 5200, tpack_rev: 763, apack_rev: 0, models: [{ id: 54, name: 'DeepSeek Uncen Pro', mult: 1, n: 12000, cost: 1520, rev: 1310, profit: -210, ratio: 0.86, parts: { wallet: 420, plan: 700, tpack: 190, apack: 0 }, costs: { plan: 590, wallet: 225, pack: 300, free: 0, refund: 119, system: 13 } }, { id: 36, name: 'Claude Sonnet 5.5', mult: 3, n: 1264, cost: 900, rev: 1500, profit: 600, ratio: 1.67, parts: { wallet: 100, plan: 1400, tpack: 0, apack: 0 }, costs: { plan: 850, wallet: 50, pack: 0, free: 0, refund: 0, system: 0 } }], proposals: [{ id: 54, name: 'DeepSeek Uncen Pro', kind: 'multiplier', now: 1, next: 1.1, why: 'ลูกค้าแพลนใช้' }], tools: { total: 42, search: { n: 120, cost: 30 }, extract: { n: 40, cost: 8 }, container: { qty: 7200, cost: 4 } } }, '/api/admin/runway': { conv: { signups30: 120, d1: { n: 6, of: 110, pct: 5.5 }, d7: { n: 11, of: 90, pct: 12.2 }, weeks: [{ from: Date.now() - 7 * 864e5, to: Date.now(), signups: 30, d1: { n: 2, of: 25, pct: 8 }, d7: { n: 0, of: 0, pct: null } }] }, horizon: 30, boost: null, total: { likely: 5000, worst: 8000 }, parts: { plans: { likely: 4000, worst: 7000, n: 42 }, wallet: { balance: 1300, users: 16, ratio: 0.33, likely: 430, worst: 450 }, non_limit: { likely: 570, worst: 600, day: 19, day3: 20 } }, curve: Array.from({ length: 30 }, (_, i) => 600 - i * 19), weeks: [3500, 2600, 1700, 900], buckets: [{ from: 0, to: 7, n: 10, cost_day: 120 }, { from: 7, to: 14, n: 9, cost_day: 150 }, { from: 14, to: 21, n: 11, cost_day: 190 }, { from: 21, to: 31, n: 12, cost_day: 180 }], plans: [{ plan: 'Plus', price: 349, n: 31, avg_pct: 61, hi: 12, full: 11, pace: 2.1, cost_day: 440 }] },
  '/api/admin/profit': { days: 30, total: { rev: 1000, earned: 900, cost: 400, profit: 500, plan: 800, wallet: 100, cash: 1000 }, real: { plan_used: 300, wallet: 80, free_credit: 20, earned: 380, cost: 400, profit: -20, plan_ahead: 500 }, plans: [{ id: 1, name: 'Pro', price: 749, subs: 2, rev: 1498, cost: 300 }], wallet: { charges: 10, api_cost: 5, topups: 100, liability: 50 }, users: [], losers: 0, models: [{ id: 1, name: 'DeepSeek Uncen', n: 100, users: 5, cost: 30, tin: 1, tout: 1, tcache: 0, ttft: 6000, ms: 30000, tps: 40 }, { id: 2, name: 'ChatGPT 6 Luna', n: 50, users: 40, cost: 1, tin: 1, tout: 1, tcache: 0 }], daily: [], forecast: null },
  '/api/admin/winback': { segments: { paid_lapsed: { label: 'เคยจ่ายเงิน แพลนหมดแล้วไม่ต่อ', count: 3, paid: 1047, sample: [] }, free_gone: { label: 'ใช้ฟรี ไม่เคยจ่าย แล้วหายไป', count: 12, paid: 0, sample: [] } }, mail: { subject: 'Kyber: ส่วนลด 15%', html: '<p>x</p>' } }, '/api/admin/churn': [], '/api/admin/links': { days: 30, links: [{ tag: 'cc-1', name: 'โพสต์แรก', path: '/coding', archived: null, visits: 12, signups: 3, used: 2, payers: 1, baht: 69 }], refs: [{ name: 'facebook', visits: 4, signups: 1, used: 0, payers: 0, baht: 0 }], unknown: { visits: 0, signups: 2, used: 1, payers: 0, baht: 0 } },
  '/api/admin/search': { stats: { docs: 84210, withdocs: 3120, hosts: 7019, queue: 330400, due: 40, bytes: 251e6, facts: { gold: Date.now() - 12e4, oil: Date.now() - 6e5, lotto: 0 }, st: [{ st: '', n: 6890 }, { st: 'blocked', n: 103 }, { st: 'asked', n: 19 }, { st: 'junk', n: 7 }], days: [{ day: '20261225', req: 106437, docs: 88745, thin: 3894, noindex: 979, gone: 3213, fail: 227 }, { day: '20261224', req: 9100, docs: 6400, thin: 300, noindex: 40, gone: 90, fail: 12 }] }, d1: { n: 66, ok: 51, weak: 12, none: 3, reserve: 0, ms: 1320, p90: 2300 }, d7: { n: 259, ok: 201, weak: 47, none: 11, reserve: 4, ms: 1380, p90: 2450 }, bots: 3, on: true, reserve: true, credit: { at: Date.now() - 6e5, left: 0, max: 1000 } },
  '/api/admin/quality': { votes: [], reports: [], cache: [{ model_id: 1, name: 'Flash', n: 3, fresh: 100, cached: 300 }] },
  '/api/admin/settings': { env: {}, health_check: '0' }, '/api/admin/live': { accounts: [{ name: 'maxplus', host: 'maxplus-ai.cc', models: 9, keys: ['UNCEN_KEY', 'KIRO_KEY'], credits: 688, rate: 3, at: Date.now() - 3600e3, left: 150, days: 1.4, perDay: 35, topup: 195, topup_credits: 585 }], hosts: [{ host: 'maxplus-ai.cc', name: 'maxplus', d7: 245 }, { host: 'aihub.top', name: 'aihub', d7: 30 }], keys: [{ k: 'UNCEN_KEY', h1: 2.26, d1: 13.2, d3: 30, d7: 51, n: 40, flagged: 3, series: Array.from({ length: 24 }, (_, i) => i % 5), fund: { credits: 300, rate: 3, at: Date.now() - 3600e3 }, left: 260, days: 8.6 }], feed: [{ id: 1, t: Date.now(), uid: 5, email: 'a@b.c', model: 'ChatGPT 6 Astra Uncen', k: 'UNCEN_KEY', src: 'api', tin: 113000, tout: 1, tc: 0, cost: 2.26, charge: null, units: 2.26, ms: 900, flag: 'gone' }], errs: [], hot: [{ uid: 5, email: 'a@b.c', plan: 'Plus', n: 40, h1: 6, d1: 13, charge: 0, units: 13, balance: 0, flagged: 3 }], losers: [{ uid: 5, email: 'a@b.c', plan: 'Plus', paid: 349, cost: 400, profit: -51 }], settings: {} }, '/api/pay': [], '/api/skills': [{ id: 1, user_id: 0, name: 'translator', description: 'แปล', content: 'x', enabled: 1 }],
});
const APP_LINK = `/app/auth?c=${'ab'.repeat(32)}&s=${'cd'.repeat(16)}`; // แอปมือถือเปิดหน้านี้ในเบราว์เซอร์ของเครื่อง
const PAGES = [['/', 0, 1], ['/login', 0, 0], [APP_LINK, 0, 0], [APP_LINK, 0, 1], ['/app/auth', 0, 1], ['/app/return', 0, 0], ['/chat', 0, 1], ['/plans', 0, 1], ['/plans?team=1', 0, 1], ['/pricing', 0, 1], ['/pricing', 0, 0], ['/account', 0, 1], ['/developers', 0, 1], ['/coding', 0, 0], ['/coding', 0, 1], ['/status', 0, 0], ['/terms', 0, 0], ['/support', 0, 1], ['/security', 0, 0], ['/bot', 0, 0], ['/gallery', 0, 0], ['/gallery', 0, 1], ['/admin?tab=artifacts', 1, 1], ['/admin?tab=profit', 1, 1], ['/admin?tab=runway', 1, 1], ['/code', 0, 1], ['/admin?tab=quality', 1, 1], ['/admin?tab=live', 1, 1], ['/admin?tab=settings', 1, 1], ['/admin?tab=models', 1, 1], ['/admin?tab=connectors', 1, 1], ['/admin?tab=plugins', 1, 1], ['/admin?tab=links', 1, 1], ['/admin?tab=search', 1, 1]];
const GL = '--enable-unsafe-swiftshader', browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox', GL] } : { args: [GL] }); let failed = 0; // GL = วาด 3D ด้วยซีพียู (เครื่อง CI ไม่มีการ์ดจอ)
// E2E_ONLY=<regex>: รันเฉพาะหน้า/เส้นทางที่ชื่อตรง (เทสต์เฉพาะส่วนที่แก้) · ไม่ใส่ = รันทั้งหมด
const ONLY = process.env.E2E_ONLY ? new RegExp(process.env.E2E_ONLY, 'i') : null;
const SWEEP_API = process.env.SWEEP ? JSON.parse((await import('node:fs')).readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures/sweep-api.json'), 'utf8')) : {}; // ข้อมูลจริงจาก node tests/sweep-fixtures.mjs
const SWEEP_EXTRA = [['/blog', 0, 0], ['/sites', 0, 1], ['/meetings', 0, 1], ['/bots', 0, 1], ['/extract', 0, 1], ['/tiktok', 0, 1], ['/kyber25', 0, 0], ['/kyber35', 0, 0], ['/arena', 0, 1], ['/dex', 0, 1], ['/receipt?id=' + (SWEEP_API._receipt_id || 1), 0, 1], ['/translate', 0, 1], ...'stats live quality apistats agents profit payments users teams churn fraud abuse roadmap tickets artifacts sites plans teamplans models coupons tokenpacks tiktok skills connectors plugins mcp posts system settings'.split(' ').map(k => ['/admin?tab=' + k, 1, 1]).filter(([u]) => !PAGES.some(([p]) => p === u))]; // หน้าที่เทส e2e ปกติยังไม่ครอบ: เปิดดูเฉพาะตอน SWEEP
for (const [url, admin, loggedIn] of [...PAGES, ...(process.env.SWEEP ? SWEEP_EXTRA : [])].filter(([u]) => !ONLY || ONLY.test(u))) {
  const page = await browser.newPage({ viewport: { width: 400, height: 800 }, locale: 'th-TH' }), errs = [], api = { ...API(admin, loggedIn), ...(process.env.SWEEP ? SWEEP_API : {}) };
  await page.addInitScript(() => { try { if (!localStorage.getItem('lang')) localStorage.setItem('lang', 'th'); } catch {} });
  await page.addInitScript(SIZE_LOOP); page.on('console', m => { if (cspErr(m.text()) || m.text().startsWith('size loop')) errs.push('CSP: '.repeat(+cspErr(m.text())) + m.text().slice(0, 200)); });
  page.on('pageerror', e => errs.push(e.message + (process.env.STACK ? ' @ ' + String(e.stack).split('\n').slice(1, 4).join(' < ') : '')));
  await page.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname !== 't.test') return r.abort();
    if (u.pathname.startsWith('/api/')) { const d = api[u.pathname]; return d === null ? r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"unauthorized"}' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d ?? []) }); }
    const f = join(pub, u.pathname === '/' ? 'home.html' : u.pathname), hit = [f, f + '.html'].find(x => existsSync(x) && statSync(x).isFile());
    return hit ? r.fulfill({ path: hit, headers: /\.html$/.test(hit) ? { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': cspFor(hit) } : undefined }) : r.fulfill({ status: 404, body: '' });
  });
  await page.goto('http://t.test' + url); await page.waitForTimeout(900);
  if (process.env.SHOTP && process.env.SHOTP === url + (loggedIn ? '' : '#guest')) await page.screenshot({ path: process.env.SHOT }); // ภาพหน้าจอหน้าเดียว (ตรวจหน้าตา)
  if (process.env.SWEEP) { // SWEEP=<โฟลเดอร์>: ภาพเต็มหน้าที่จอ 390px ทุกหน้า + รายการ element ที่ล้นจอแนวนอน
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
    const name = (url.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home') + (loggedIn ? admin ? '-admin' : '' : '-guest');
    await page.screenshot({ path: join(process.env.SWEEP, name + '.png'), fullPage: true });
    const over = await page.evaluate(() => { const W = innerWidth, out = []; const sw = document.scrollingElement.scrollWidth; for (const el of document.querySelectorAll('body *')) { const r = el.getBoundingClientRect(); if (r.width && r.right > W + 1 && getComputedStyle(el).position !== 'fixed') { let p = el.parentElement, clipped = false; while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll' || o === 'hidden') && p.getBoundingClientRect().right <= W + 1) { clipped = o === 'hidden' ? 'cut' : true; break; } p = p.parentElement; } if (clipped !== true) out.push((clipped === 'cut' ? 'CUT ' : '') + (el.id ? '#' + el.id : el.tagName.toLowerCase()) + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' r=' + Math.round(r.right) + ' y=' + Math.round(r.top + scrollY) + ' in ' + (el.parentElement?.className || el.parentElement?.tagName || '').toString().slice(0, 40)); } } return { sw, W, out: out.slice(0, 8) }; });
    console.log(`SWEEP ${name} scrollW=${over.sw}/${over.W}${over.out.length ? ' OVER: ' + over.out.join(', ') : ''}`);
  }
  const text = (await page.locator('#app').innerText().catch(() => '')).trim();
  const broke = /Cannot read properties|is not defined|is not a function|โหลดนานผิดปกติ/.test(text); // หน้าที่จับ error แล้วโชว์ข้อความแทนเนื้อหา ก็นับว่าพัง
  const ok = !errs.length && text.length > 20 && !broke; if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${url}${loggedIn ? admin ? ' (admin)' : ' (user)' : ' (guest)'}${errs.length ? '  ' + errs.join(' | ').slice(0, 300) : ''}${text.length <= 20 ? '  (empty page)' : ''}${broke ? '  ' + text.match(/[^.\n]*(Cannot read properties|is not defined|is not a function|โหลดนานผิดปกติ)[^\n]*/)?.[0].slice(0, 160) : ''}`);
  await page.close();
}

// ---------- เส้นทางหลัก: กดใช้งานจริงกับ API จำลอง แล้วตรวจว่าส่งคำขอถูกและหน้าแสดงผลถูก ----------
async function open(url, extra = {}) {
  const page = await browser.newPage({ viewport: { width: 400, height: 800 }, locale: 'th-TH' }), errs = [], calls = [], api = { ...API(0, 1), ...extra };
  await page.addInitScript(() => { try { if (!localStorage.getItem('lang')) localStorage.setItem('lang', 'th'); } catch {} });
  await page.addInitScript(SIZE_LOOP); page.on('console', m => { if (cspErr(m.text()) || m.text().startsWith('size loop')) errs.push('CSP: '.repeat(+cspErr(m.text())) + m.text().slice(0, 200)); });
  page.on('pageerror', e => { if (process.env.E2E_STACK) console.log(e.stack); if (!/Transition was aborted/.test(e.message)) errs.push(e.message); }); // เบราว์เซอร์ยกเลิกเอฟเฟกต์เปลี่ยนหน้าเมื่อไปหน้าถัดไประหว่างเล่น: ไม่ใช่ error ของเว็บ
  await page.addInitScript(([first, wn]) => { try { localStorage.setItem('onb', '1'); localStorage.setItem('whatsnew:2026-11-code', '1'); if (!first) localStorage.setItem('codeRepoAsk', '1'); if (!wn) localStorage.setItem('kyberWhatsNew', 'v1'); } catch {} }, [!!extra.firstCode, !!extra.whatsNew]);
  if (extra.init) await page.addInitScript(extra.init); // เช่น จำลองแอป Desktop (window.astraDesktop)
  await page.route('**/*', r => {
    const q = r.request(), u = new URL(q.url()); if (u.hostname !== 't.test') return r.abort();
    if (u.pathname.startsWith('/api/')) {
      calls.push({ m: q.method(), p: u.pathname, body: q.postData() || '' });
      if (u.pathname === '/api/chat' && extra.chat) return r.fulfill({ status: 200, contentType: 'text/event-stream', body: extra.chat(q).map(x => 'data: ' + JSON.stringify(x) + '\n\n').join('') });
      if (u.pathname === '/api/chat') return r.fulfill({ status: 200, contentType: 'text/event-stream', body: ['{"chat_id":7}', '{"t":"สวัสดีครับ ทดสอบ"}', '{"done":true,"pct4h":12,"pctWeek":34,"mid":99}'].map(x => 'data: ' + x + '\n\n').join('') });
      const d = typeof api[u.pathname] === 'function' ? api[u.pathname](q) : api[u.pathname];
      if (d === null) return r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"unauthorized"}' }); // null = ยังไม่ล็อกอิน
      if (d?._html != null) return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: d._html }); // กรอบแสดงหน้าเว็บ
      if (d?._text != null) return r.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', body: d._text });
      if (d?._status) return r.fulfill({ status: d._status, contentType: 'application/json', body: JSON.stringify(d) }); // จำลองคำขอที่ล้ม
      if (d?._wait) return (d._wait.then ? d._wait : new Promise(ok => setTimeout(ok, d._wait))).then(() => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d.data) })).catch(() => {}); // จำลองเซิร์ฟเวอร์ช้า (มิลลิวินาที หรือ promise ที่เทสต์ปล่อยเอง)
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d ?? []) });
    }
    const f = join(pub, u.pathname === '/' ? 'home.html' : u.pathname.replace(/^\/blog\/.+/, '/blog')), hit = [f, f + '.html'].find(x => existsSync(x) && statSync(x).isFile());
    return hit ? r.fulfill({ path: hit, headers: /\.html$/.test(hit) ? { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': cspFor(hit) } : undefined }) : r.fulfill({ status: 404, body: '' });
  });
  await page.goto('http://t.test' + url); await page.waitForTimeout(800);
  return { page, errs, calls };
}
const V4 = () => { try { localStorage.setItem('ui', '4'); } catch { /* ไม่มีที่เก็บ */ } }; // หน้าตา 5.0 เดิม (ยังใช้เป็นทางถอยของ V1: ตั้งค่า ui_v1 = 0)
const STREAM = () => { const real = window.fetch, enc = new TextEncoder(); window.__s = []; window.__stops = 0; // สตรีมคำตอบที่เทสต์คุมจังหวะเอง: __s.at(-1).send({ t: '…' })
  window.fetch = (u, o) => { if (String(u) !== '/api/chat') return real(u, o); const b = JSON.parse(o.body); if (b.stop) { window.__stops++; return Promise.resolve(new Response('{}')); }
    if (window.__refuse) { const r = window.__refuse; window.__refuse = null; (window.__no ||= []).push(b); return Promise.resolve(new Response(JSON.stringify(r), { status: 409 })); } // เซิร์ฟเวอร์ไม่รับข้อความนี้ (ครั้งเดียว)
    let c; const body = new ReadableStream({ start: x => { c = x; } }); o.signal?.addEventListener('abort', () => { try { c.error(new DOMException('x', 'AbortError')); } catch { /* จบแล้ว */ } });
    window.__s.push({ b, end: () => { try { c.close(); } catch { /* ปิดไปแล้ว */ } }, send: d => { try { c.enqueue(enc.encode('data: ' + JSON.stringify(d) + '\n\n')); } catch { /* หน้าเว็บเลิกฟังแล้ว */ } } }); return Promise.resolve(new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })); }; };
// งานเบื้องหลัง: สถานะที่เทสต์เปลี่ยนเอง · chat 7 · bg.t(1, 'running') = งานหนึ่งรายการแบบที่ GET /api/tasks?chat= คืน
const BG_REPORT = (rows, tail = '') => '[ผลงานเบื้องหลัง]\nWritten by Kyber, not by the user. Go on from the results.\n\n' + rows.map(r => `[[bgres:${r.id}|${r.status || 'done'}|${r.secs ?? 75}|${r.title}]]${r.error ? '\nProblem: ' + r.error : ''}${r.files ? '\nChanged files: ' + r.files : ''}\n${r.text || '(no result)'}`).join('\n\n') + tail;
function bgMock() {
  const st = { tasks: [], last: 0, turn: false, msgs: [], files: null, paths: null, stops: [], full: {}, polls: 0 };
  const t = (id, status, title, more = {}) => ({ id, chat_id: 7, title, status, runs: 1, step: { steps: [], todo: null, doing: '' }, files: [], error: null, cost: 0, created_at: Date.now() - 9000, started_at: status === 'queued' ? null : Date.now() - 8000, finished_at: ['done', 'failed', 'stopped'].includes(status) ? Date.now() - 500 : null, told: 0, wait: 0, ...more });
  const api = { '/api/tasks': () => { st.polls++; return { tasks: st.tasks, last: st.last, turn: st.turn, now: Date.now(), ...(st.files ? { files: st.files, ...(st.paths ? { paths: st.paths } : {}) } : {}) }; }, '/api/chats/7': () => st.msgs };
  for (const id of [1, 2, 3]) { api[`/api/tasks/${id}/stop`] = () => { st.stops.push(id); const x = st.tasks.find(k => k.id === id); Object.assign(x, { status: 'stopped', finished_at: Date.now() }); return { ok: true }; }; api[`/api/tasks/${id}`] = () => ({ ...st.tasks.find(k => k.id === id), result: st.full[id] || '', made: '' }); }
  return { st, t, api };
}
// ความจำ: rows = [เลข, ข้อความ, หมวด, ที่มา, แชต] ที่เทสต์เปลี่ยนเอง · prev[เลข] = ข้อความก่อน AI แก้ · refuse = เซิร์ฟเวอร์ไม่รับข้อความถัดไป
function memMock(rows) {
  const st = { rows, prev: {}, gets: 0, next: 100, refuse: '', cleared: false }, body = q => JSON.parse(q.postData() || '{}'), at = id => st.rows.findIndex(r => r[0] === id);
  const api = { '/api/memories': q => {
    if (q.method() === 'GET') { st.gets++; return st.rows.map(([id, text, kind, src = 'chat', more]) => ({ id, text, kind, src, created_at: 1.79e12 + id, updated_at: null, chat_id: null, chat: null, project_id: null, ...more })); }
    const b = body(q); if (q.method() === 'DELETE') { st.cleared = b.all === true; if (b.all) st.rows = []; return { ok: true }; }
    if (st.refuse) { const error = st.refuse; st.refuse = ''; return { _status: 400, error }; }
    if (b.replaces && at(b.replaces) >= 0) { st.prev[b.replaces] = st.rows[at(b.replaces)][1]; st.rows[at(b.replaces)][1] = b.text; return { id: b.replaces, text: b.text }; }
    const id = st.next++; st.rows.push([id, b.text, b.kind || null, 'user']); return { id, text: b.text };
  }, '/api/memories/import': q => { const t = body(q).text.split('\n').map(x => x.replace(/^- /, '')); st.rows.push([st.next++, t[0], null, 'import']); return { added: 1, skipped: t.length - 1, total: st.rows.length }; } };
  for (let id = 40; id < 120; id++) {
    api['/api/memories/' + id] = q => { if (q.method() === 'DELETE') { st.rows = st.rows.filter(r => r[0] !== id); return { ok: true }; } const b = body(q); Object.assign(st.rows[at(id)], [id, b.text, b.kind]); return { id, text: b.text, kind: b.kind }; };
    api[`/api/memories/${id}/undo`] = () => { const p = st.prev[id]; if (p) { st.rows[at(id)][1] = p; delete st.prev[id]; return { ok: true, text: p }; } st.rows = st.rows.filter(r => r[0] !== id); return { ok: true }; };
  }
  return { st, api };
}
// เครื่องมือของฉัน: tools = รายการที่เทสต์เปลี่ยนเอง (แบบที่ GET /api/tools คืน) · keyFail = ลองกับคีย์แล้วไม่ผ่าน · sent = คำขอที่ไม่ใช่ GET ตามลำดับ
function toolMock(rows, more = {}) {
  const st = { on: true, keyFail: '', refuse: '', sent: [], ...more }, body = q => JSON.parse(q.postData() || '{}'), at = id => st.tools.find(t => t.id === id), CODE = "export const tool = { name: 'x' }; // <b>";
  const tool = (id, x) => ({ id, name: 'tool_' + id, title: 'เครื่องมือ ' + id, about: 'ทำอะไรสักอย่าง', status: 'new', ver: 0, shown: 1, last: 1, inputs: [{ name: 'kg', type: 'number', about: 'น้ำหนัก' }], hosts: [], writes: false, ask: true, keys: [], tested: [{ in: { kg: 1 }, state: 'ok', got: '{"baht":35}' }], runs: 0, last_run: null, error: null, chat_id: 7, created_at: 1.79e12, updated_at: 1.79e12, ...x });
  st.tools = rows.map(([id, x]) => tool(id, x)); const full = t => ({ ...t, code: CODE, versions: Array.from({ length: t.last }, (_, i) => ({ ver: t.last - i, title: t.title, created_at: 1.79e12 })), data: t.data || [] });
  const api = { '/api/tools': q => { if (q.method() === 'GET') return { on: st.on, max: 20, tools: st.tools }; st.sent.push(['POST tools', body(q)]); if (st.refuse) return { _status: 400, error: st.refuse }; st.tools.unshift(tool(30, { title: 'เขียนเอง', status: 'on', ver: 1 })); return full(at(30)); } };
  for (const id of [...rows.map(r => r[0]), 30]) {
    api['/api/tools/' + id] = q => { const t = at(id), m = q.method(); if (!t) return { _status: 404, error: 'ไม่พบเครื่องมือนี้ อาจลบไปแล้ว' }; if (m === 'GET') { const v = +new URL(q.url()).searchParams.get('v'); return full({ ...t, shown: v || t.shown }); }
      st.sent.push([m + ' ' + id, body(q)]); if (m === 'DELETE') { st.tools = st.tools.filter(x => x !== t); return { ok: true }; } if (m === 'PUT' && st.refuse) return { _status: 400, error: st.refuse }; if (m === 'PATCH') { const b = body(q); if ('on' in b) t.status = b.on ? 'on' : 'off'; if ('ask' in b) t.ask = b.ask; } return full(t); };
    const act = (name, fn) => { api[`/api/tools/${id}/${name}`] = q => { st.sent.push([name + ' ' + id, body(q)]); return fn(at(id), body(q)); }; };
    act('use', (t, b) => { if (t.keys.some(k => !k.set)) return { _status: 409, error: 'ใส่คีย์ก่อนเปิดใช้: ' + t.keys[0].name }; Object.assign(t, { status: 'on', ver: b.ver, shown: b.ver }); return full(t); });
    act('keys', (t, b) => { for (const k of t.keys) if (b.keys[k.name]) k.set = true; t.tested = [st.keyFail ? { in: { kg: 1 }, state: 'fail', error: st.keyFail } : { in: { kg: 1 }, state: 'ok', got: '{"baht":35}' }]; return full(t); });
    act('run', (t, b) => b.input.kg === '0' ? { ok: false, error: 'น้ำหนักต้องมากกว่า 0', logs: [], ms: 12, reqs: 0 } : { ok: true, text: '{ "baht": 50, "x": "<b>1</b>" }', logs: ['นับ 1'], ms: 1430, reqs: 2 }); act('data', t => { t.data = []; return { ok: true }; });
  }
  return { st, api };
}
const FLOWS = [
  ['Chat and Code: what the AI does is a live timeline, one line afterwards, and a tap shows every step with what was asked and what came back', async () => {
    const see = async ([kind, w, h, lang]) => {
      const out = [], th = lang === 'th', [url, inp, go] = kind === 'chat' ? ['/chat', '#t', '#go'] : ['/code?p=1', '#ct', '#cgo'], LOG = { 2: { a: { query: 'Zub AI' }, l: [['Zub AI home', 'https://zub-ai.dev/']] }, 4: { a: { path: 'a.js' }, r: 'line one\n<img src=x onerror=window.__bad=1>' } };
      const old = [{ id: 40, role: 'user', content: 'hello' }, { id: 41, role: 'assistant', content: 'old answer', model: 'M', work: JSON.stringify([{ id: 2, k: 'search', q: 'Zub AI', st: 'ok', n: 1, ms: 1800, g: 0, at: 0 }, { id: 4, k: 'read', q: 'a.js', st: 'ok', ms: 200, g: 0, at: 2000 }]) }];
      const { page, errs, calls } = await open(url, { init: STREAM, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] }, '/api/chats': [{ id: 80, title: 'Session' }], '/api/chats/80': old, '/api/messages/41/steps': LOG });
      page.setDefaultTimeout(7000); await page.setViewportSize({ width: w, height: h }); if (!th) { await page.evaluate(() => localStorage.setItem('lang', 'en')); await page.goto('http://t.test' + url + (kind === 'chat' ? '?id=80' : '')); await page.waitForTimeout(700); } else if (kind === 'chat') { await page.goto('http://t.test/chat?id=80'); await page.waitForTimeout(700); }
      const last = () => page.locator('.msg.ai').last(), text = async () => (await last().innerText()).replace(/\s+/g, ' '), step = d => page.evaluate(d => __s.at(-1).send({ step: { g: 0, at: 0, ...d } }), d), send = d => page.evaluate(d => __s.at(-1).send(d), d);
      await page.waitForSelector('.wk-sum'); const kept = await page.locator('.wk-sum').first().innerText(); if (!(th ? /ค้นเว็บ · อ่านไฟล์/ : /Searched the web · read a file/).test(kept)) out.push('kept steps: ' + kept); if (calls.some(c => /\/steps$/.test(c.p))) out.push('details loaded before they are wanted');
      await page.locator('.wk-sum').first().click(); await page.click('.wk-bg [data-wks="4"]'); await page.waitForFunction(() => /line one/.test(document.querySelector('.wk-bg')?.innerText || '')); const det = await page.locator('.wk-bg').innerText(); if (!/a\.js/.test(det) || !/<img src=x/.test(det) || await page.evaluate(() => window.__bad)) out.push('detail: ' + det.slice(0, 200));
      const box = await page.evaluate(() => { const r = document.querySelector('.wk-bg .sheet').getBoundingClientRect(), k = [...document.querySelectorAll('.wk-bg button')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect()).filter(b => b.height < 43.5).length; return { in: r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, small: k, wide: document.documentElement.scrollWidth <= innerWidth }; }); if (!box.in || box.small || !box.wide) out.push('sheet: ' + JSON.stringify(box));
      await page.keyboard.press('Escape'); if (await page.locator('.wk-bg [data-wks="2"]').isHidden()) out.push('Escape does not go back to the list'); await page.keyboard.press('Escape'); await page.waitForSelector('.wk-bg', { state: 'detached' });
      await page.fill(inp, 'What is Zub AI'); await page.click(go); await page.waitForFunction(() => __s.length > 0); await send({ chat_id: 80 }); await page.waitForSelector('.wk-live');
      await step({ id: 1, k: 'search', q: 'Zub AI', st: 'run', hosts: ['zub-ai.dev'] }); await page.waitForFunction(() => /zub-ai\.dev/.test([...document.querySelectorAll('.wk-live')].at(-1)?.innerText || '')); let t = await text(); if (!(th ? /กำลังค้นเว็บ Zub AI/ : /Searching the web Zub AI/).test(t)) out.push('running step: ' + t.slice(0, 160));
      await page.evaluate(() => { window.__row = [...document.querySelectorAll('.wk-live [data-wks="1"]')].at(-1); }); await step({ id: 1, k: 'search', q: 'Zub AI', st: 'ok', n: 2, ms: 1500, hosts: ['zub-ai.dev'], l: [['Zub AI home', 'https://zub-ai.dev/']] }); await step({ id: 2, k: 'think', st: 'run', at: 1500 }); await send({ th: '**Comparing the plans**\nThe price page is next.' }); await page.waitForTimeout(250);
      t = await text(); if (!/Comparing the plans/.test(t)) out.push('thought: ' + t.slice(0, 200)); if (!(await page.evaluate(() => window.__row?.isConnected))) out.push('the row was replaced while it changed (taps would get lost)');
      await page.locator('.wk-live [data-wks="2"]').last().click(); await send({ th: ' Now the limits.' }); await page.waitForFunction(() => /Now the limits/.test(document.querySelector('.wk-bg')?.innerText || '')); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForSelector('.wk-bg', { state: 'detached' });
      await step({ id: 2, k: 'think', q: 'Comparing the plans', st: 'ok', at: 1500, ms: 2500 }); await step({ id: 3, k: 'open', q: 'zub-ai.dev/price', st: 'bad', at: 4000, ms: 300 }); await send({ t: 'Zub AI is one key for many models.' }); await page.waitForFunction(() => /one key/.test([...document.querySelectorAll('.msg.ai')].at(-1).innerText)); t = await text(); if (await last().locator('.wk-live').count() || !(th ? /ไม่สำเร็จ 1/ : /1 did not work/).test(t)) out.push('folded: ' + t.slice(0, 200));
      await page.evaluate(() => { __s.at(-1).send({ done: true, mid: 99, pct4h: 1, pctWeek: 1 }); __s.at(-1).end(); }); await page.waitForTimeout(400); if (!(await last().locator('.wk-sum').count())) out.push('gone when the answer ended'); if (!th && /[ก-๛]/.test(await page.locator('.wk-sum').last().innerText())) out.push('Thai on the English page');
      if (errs.length) out.push(errs.join(' | ')); await page.close(); return out.map(x => `${kind} ${w} ${lang}: ${x}`);
    };
    const all = (await Promise.all([see(['chat', 390, 780, 'th']), see(['chat', 1280, 760, 'en']), see(['code', 390, 780, 'th']), see(['code', 1280, 760, 'th'])])).flat(); return [!all.length || all.join(' · ')];
  }],
  ['Code: a RUN line the AI writes after its steps really runs in the browser, and the result goes back to the AI by itself', async () => {
    const M = '\u2063\u2063', sol = 'export const add = (a, b) => a + b;\n', out = [];
    const { page, errs } = await open('/code?p=1', { init: STREAM, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'package.json', content: '{"type":"module","scripts":{"test":"node --test"}}\n' }, { path: 'solution.js', content: sol }, { path: 'old.txt', content: 'x\n' }] } });
    const del = []; page.on('request', r => { if (r.method() === 'DELETE') del.push(r.url()); }); page.setDefaultTimeout(9000); await page.evaluate(() => { window.openAI?.(true); }); await page.fill('#ct', 'check it'); await page.press('#ct', 'Control+Enter'); await page.waitForFunction(() => __s.length === 1);
    const say = (n, t) => page.evaluate(([n, t]) => { const s = __s[n]; s.send({ chat_id: 7 }); s.send({ t }); s.send({ done: true, mid: 9 + n }); s.end(); }, [n, t]);
    const next = async n => { await page.waitForFunction(n => __s.length === n, n + 1, { timeout: 15000 }); return page.evaluate(n => __s[n].b.text || '', n); };
    await say(0, "Added a check." + M + "\n```js path=test/a.test.js\nimport test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from '../solution.js';\ntest('adds', () => assert.equal(add(1, 2), 3));\ntest('wrong on purpose', () => assert.equal(add(1, 2), 4));\n```\n" + M + "RUN npm test\nRUN node --input-type=module - <<'EOF'\nimport fs from 'node:fs';\nimport { add } from './solution.js';\nconsole.log('sum', add(20, 22));\nfs.writeFileSync('made.txt', 'hello\\n'); fs.rmSync('old.txt');\nEOF\nSTOP");
    const r1 = await next(1); if (!/\$ npm test\n\(exit 1\)/.test(r1) || !/wrong on purpose/.test(r1) || !/3 !== 4/.test(r1)) out.push('npm test: ' + r1.slice(0, 600)); if (!/\(exit 0\)\nsum 42/.test(r1)) out.push('script: ' + r1.slice(-400)); if (/writeFileSync/.test(r1)) out.push('the script is sent back to the AI');
    const seen = await page.evaluate(() => ({ t: document.querySelector('#cmsgs, #amsgs, .ai-msgs, main')?.innerText || document.body.innerText, files: [...IDE.files.keys()].sort() })); if (/STOP|console\.log\('sum/.test(seen.t.replace(/^\$.*$/gm, ''))) out.push('the customer sees the script or STOP'); if (seen.files.join() !== 'made.txt,package.json,solution.js,test/a.test.js') out.push('files: ' + seen.files);
    if (!del.some(u => /old\.txt/.test(u))) out.push('the deleted file stays on the server');
    await say(1, 'Looping.' + M + "RUN node -e \"while (true) {}\"\nRUN node -e \"await0\"\nRUN node nope.js"); const r2 = await page.waitForFunction(() => __s.length === 3, null, { timeout: 40000 }).then(() => next(2)); if (!/\(exit 124\)/.test(r2)) out.push('endless loop: ' + r2.slice(0, 400)); if (!/await0 is not defined/.test(r2)) out.push('error text: ' + r2.slice(0, 600)); if (!/nope\.js/.test(r2)) out.push('missing file');
    await say(2, 'All good.'); await page.waitForTimeout(400); if (await page.evaluate(() => __s.length) !== 3) out.push('asked again after the end');
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['Code: the runner in the browser prints what real Node prints and ends with the same code', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'noderun-')), norm = x => String(x).replace(/^\s+at .*$/gm, '').replace(/\n+/g, '\n').trim(), out = [];
    const { page, errs } = await open('/code?p=1', { '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'a.txt', content: 'x\n' }] } }); await page.evaluate(() => nodeFrame());
    for (const [name, files, cmd] of CASES) {
      const w = join(dir, name.replace(/\W/g, '-')); mkdirSync(w); for (const [p, c] of Object.entries(files)) { mkdirSync(dirname(join(w, p)), { recursive: true }); writeFileSync(join(w, p), c); }
      const real = spawnSync('bash', ['-c', cmd], { cwd: w, env: { PATH: process.env.PATH, HOME: w, NO_COLOR: '1' }, encoding: 'utf8', timeout: 15000 });
      const mine = await page.evaluate(([cmd, files]) => new Promise(ok => { const id = 'c' + Math.random(); IDE.node.jobs.set(id, ok); IDE.node.f.contentWindow.postMessage({ id, cmd, files }, '*'); setTimeout(() => ok({ code: 'no answer', stdout: '' }), 9000); }), [cmd, Object.entries(files).map(([path, content]) => ({ path, content }))]);
      if (mine.code !== real.status) out.push(`${name}: code ${mine.code}, Node ${real.status} ${String(mine.stderr).slice(0, 200)}`); else if (!/test/.test(cmd) && norm(mine.stdout) !== norm(real.stdout)) out.push(`${name}: ${norm(mine.stdout).slice(0, 300)} != ${norm(real.stdout).slice(0, 300)}`); // รายงานของ node --test เปลี่ยนรูปแบบตามรุ่น: เทียบรหัสจบ
    }
    rmSync(dir, { recursive: true, force: true }); return [!errs.length || errs.join(' | '), !out.length || out.join('\n')];
  }],
  ['/autocompact in Chat and Code: the sheet suggests 400k and one press accepts it, a typed size is set at once, wrong sizes are explained, and the chat shows what was summed up', async () => {
    const see = async (kind, w, lang) => {
      const out = [], th = lang === 'th', [url, inp] = kind === 'chat' ? ['/chat', '#t'] : ['/code?p=1', '#ct'], models = [{ id: 1, name: 'Small One', provider: 'openai', multiplier: 1, ctx_k: 1050 }], ctx = { used: 390000, max: 1050000, reserve: 16000, free: 600000, pct: 38, msgs: 3, parts: [{ k: 'user', label: 'x', tok: 9 }], models: [], byModel: [], tokens: {}, sum: 9, compact_at: 1 };
      const { page, errs } = await open(url, { init: STREAM, '/api/me': { ...API(0, 1)['/api/me'], models, auto_compact: true, compact_at: 0 }, '/api/estimate': { pct: 1.3, name: 'Small One' }, '/api/context': ctx, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } });
      page.setDefaultTimeout(7000); await page.setViewportSize({ width: w, height: 800 }); await page.evaluate(l => { localStorage.setItem('lang', l); window.openAI?.(true); }, lang); if (!th) { await page.reload(); await page.waitForTimeout(700); } if (kind === 'code') await page.evaluate(() => window.openAI?.(true));
      const puts = []; page.on('request', r => { if (r.method() === 'PUT' && /\/api\/me$/.test(r.url())) puts.push(r.postData()); }); const send = async t => { await page.fill(inp, t); await page.press(inp, 'Control+Enter'); }, gone = () => page.waitForSelector('.acs', { state: 'detached' }), last = async want => { for (let i = 0; i < 30 && puts.at(-1) !== want; i++) await page.waitForTimeout(100); if (puts.at(-1) !== want) out.push(`saved ${puts.at(-1)}, not ${want}`); };
      await page.fill(inp, '/auto'); await page.waitForFunction(() => /\/autocompact/.test(document.body.innerText)); await page.press(inp, 'Enter'); await page.waitForSelector('.acs'); if (await page.inputValue(inp)) out.push('the command stays in the box'); if (await page.inputValue('.acs input') !== '400') out.push('not 400 at first');
      await page.waitForFunction(() => /1\.3%/.test(document.querySelector('.acs').innerText)); const shape = await page.evaluate(() => ({ small: [...document.querySelectorAll('.acs button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43).length, wide: document.scrollingElement.scrollWidth > innerWidth + 1, text: document.querySelector('.acs').innerText })); if (shape.small) out.push('small buttons'); if (shape.wide) out.push('wider than the screen'); if (!th && /[ก-ฺเ-๛]/.test(shape.text)) out.push('Thai on the English page: ' + shape.text);
      await page.click('.acs-go'); await gone(); await last('{"compact_at":400000}');
      await send('/autocompact 250k'); await last('{"compact_at":250000}'); if (await page.evaluate(() => __s.length)) out.push('the command went to the AI'); await page.waitForFunction(() => me.compact_at === 250000); await send('/autocompact 9m'); await page.waitForSelector('.acs'); if (await page.inputValue('.acs input') !== '250') out.push('the sheet lost the size'); await page.fill('.acs input', '20'); if (!(await page.isDisabled('.acs-go'))) out.push('20k can be chosen'); await page.click('.acs [data-n="200000"]'); if (!/200k/.test(await page.innerText('.acs-go'))) out.push('button'); await page.click('.acs-go'); await gone(); await last('{"compact_at":200000}');
      await send('/autocompact off'); await last('{"auto_compact":false}'); await send('/autocompact on'); await last('{"compact_at":200000}');
      await send('Build a booking system'); await page.waitForFunction(() => __s.length === 1); await page.evaluate(() => { __s.at(-1).send({ chat_id: 7 }); __s.at(-1).send({ t: 'Done.' }); __s.at(-1).send({ done: true, mid: 9, pct4h: 1, pctWeek: 1, squeeze: true, ctx: { used: 401000, max: 1050000 } }); __s.at(-1).end(); }); if (!(await page.waitForSelector('.sumln', { timeout: 9000 }).catch(() => 0))) { out.push('no line ' + await page.evaluate(() => JSON.stringify([typeof chat !== 'undefined' && chat.msgs, typeof IDE !== 'undefined' && IDE.msgs])).then(x => x.slice(0, 400))); } else if (!(th ? /สรุปแล้ว/ : /summed up/).test(await page.innerText('.sumln'))) out.push('line: ' + await page.innerText('.sumln'));
      if (errs.length) out.push(errs.join(' | ')); await page.close(); return out.map(x => `${kind} ${w}: ${x}`);
    };
    const all = (await Promise.all([see('chat', 390, 'th'), see('chat', 1280, 'en'), see('code', 390, 'en'), see('code', 1280, 'th')])).flat(); return [!all.length || all.join(' · ')];
  }],
  ['/advisor in Chat and Code: the command turns it on, a bar shows it, the sheet sets who and how often, the bar follows the question live and shows the cost, a job after the command asks first', async () => {
    const see = async (kind, w, lang) => {
      const out = [], th = lang === 'th', [url, inp] = kind === 'chat' ? ['/chat', '#t'] : ['/code?p=1', '#ct'], models = [{ id: 1, name: 'Small One', provider: 'openai', multiplier: 1 }, { id: 2, name: 'Test Opus', provider: 'openai', multiplier: 9 }, { id: 3, name: 'Chat 9 Astra', provider: 'openai', multiplier: 9 }];
      const { page, errs } = await open(url, { init: STREAM, '/api/me': { ...API(0, 1)['/api/me'], models }, '/api/advisors': [{ id: 2, name: 'Test Opus', est: { pct: 1.4 } }, { id: 3, name: 'Chat 9 Astra', est: { b: 0.8 } }], '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } });
      page.setDefaultTimeout(7000); await page.setViewportSize({ width: w, height: 800 }); await page.evaluate(l => { localStorage.setItem('lang', l); window.openAI?.(true); }, lang); if (!th) { await page.reload(); await page.waitForTimeout(700); } if (kind === 'code') await page.evaluate(() => window.openAI?.(true));
      const bar = () => page.locator('.advb:visible').first(), sent = i => page.evaluate(i => __s.at(i).b, i), send = async t => { await page.fill(inp, t); await page.press(inp, 'Control+Enter'); }, step = d => page.evaluate(d => __s.at(-1).send({ step: { id: 1, k: 'adv', g: 0, at: 0, ...d } }), d), fin = () => page.evaluate(() => { __s.at(-1).send({ t: 'Done.' }); __s.at(-1).send({ done: true, mid: 9, pct4h: 1, pctWeek: 1 }); __s.at(-1).end(); });
      if (await bar().count()) out.push('the bar is there before it is turned on'); await page.fill(inp, '/adv'); await page.waitForFunction(() => /\/advisor/.test(document.body.innerText)); await page.press(inp, 'Enter'); await bar().waitFor(); if (await page.inputValue(inp)) out.push('the command stays in the box');
      await page.click('.advb-m:visible'); await page.waitForFunction(() => /1\.4%/.test(document.querySelector('.advs')?.innerText || '')); await page.click('.advs [data-m="3"]'); await page.click('.advs [data-n="5"]'); await page.keyboard.press('Escape'); await page.waitForSelector('.advs', { state: 'detached' }); if (!/Astra/.test(await bar().innerText())) out.push('bar: ' + await bar().innerText());
      const small = await page.evaluate(() => [...document.querySelectorAll('.advb button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43).length); if (small) out.push('small buttons'); if (await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth + 1)) out.push('wider than the screen');
      await send('Build a booking system'); await page.waitForFunction(() => __s.length === 1); let b = await sent(0); if (JSON.stringify(b.advisor) !== '{"id":3,"max":5}') out.push('sent ' + JSON.stringify(b.advisor));
      await page.evaluate(() => { __s.at(-1).send({ chat_id: 7 }); __s.at(-1).send({ advisor: { id: 3, name: 'Chat 9 Astra', max: 5 } }); }); await step({ st: 'run', q: 'Which lock?', app: 'Chat 9 Astra' }); await page.waitForSelector('.advb[data-st=ask]:visible'); await step({ st: 'ok', q: 'Which lock?', app: 'Chat 9 Astra', ms: 9000, b: 0.82, r: 'A row lock.' }); await page.waitForFunction(() => [...document.querySelectorAll('.advb')].some(x => /฿0\.82/.test(x.innerText))); await fin(); await page.waitForSelector('.wk-adv');
      if (!/฿0\.82/.test(await page.locator('.wk-adv').first().innerText())) out.push('no cost on the card'); await page.waitForTimeout(500); await send('/advisor plan the tables'); await page.waitForFunction(() => __s.length === 2); b = await sent(1); if (b.advisor?.first !== true || !/plan the tables/.test(b.text) || /\/advisor/.test(b.text)) out.push('ask first: ' + JSON.stringify([b.advisor, b.text]).slice(0, 200)); await fin(); await page.waitForTimeout(500);
      await page.click('.advb [data-adv=off]:visible'); await page.waitForFunction(() => !document.querySelector('.advb')); await send('hello'); await page.waitForFunction(() => __s.length === 3); if ((await sent(2)).advisor) out.push('still sent after it was turned off');
      const words = await page.evaluate(() => [...document.querySelectorAll('.advb,.wk-adv')].map(x => x.innerText).join()); if (!th && /[ก-ฺเ-๛]/.test(words)) out.push('Thai on the English page: ' + JSON.stringify(words)); if (errs.length) out.push(errs.join(' | ')); await page.close(); return out.map(x => `${kind} ${w}: ${x}`);
    };
    const all = (await Promise.all([see('chat', 390, 'en'), see('code', 1280, 'th')])).flat(); return [!all.length || all.join(' · ')];
  }],
  ['Ultra fast in Chat and Code: a switch with its price under the model name, the badge stays on the model button, the request carries the lane, and turning it on in one page leaves the other page alone', async () => {
    const see = async (kind, w, lang) => {
      const out = [], th = lang === 'th', [url, inp, btn, key] = kind === 'chat' ? ['/chat', '#t', '#mdl', 'lane'] : ['/code?p=1', '#ct', '#cmdl', 'clane'], models = [{ id: 1, name: 'DeepSeek Uncen 1214', provider: 'openai', multiplier: 6.7, effort: 'deepseek', effort_levels: 'low,medium,high,max', fast_id: 9, fast_mult: 15, fast_x: 5.3 }, { id: 2, name: 'Test Opus', provider: 'openai', multiplier: 9 }, { id: 3, name: 'DeepSeek Plain', provider: 'openai', multiplier: 1 }, { id: 9, name: 'DeepSeek Uncen 1214 Fast', provider: 'openai', multiplier: 15 }];
      const { page, errs } = await open(url, { init: STREAM, '/api/me': { ...API(0, 1)['/api/me'], models }, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } });
      page.setDefaultTimeout(7000); await page.setViewportSize({ width: w, height: 760 }); await page.evaluate(l => { localStorage.setItem('lang', l); localStorage.setItem('model', '1'); }, lang); await page.reload(); await page.waitForTimeout(700); if (kind === 'code') await page.evaluate(() => window.openAI?.(true));
      const send = async t => { await page.fill(inp, t); await page.press(inp, 'Control+Enter'); }, fin = () => page.evaluate(() => { __s.at(-1).send({ t: 'Done.' }); __s.at(-1).send({ done: true, mid: 9, pct4h: 1, pctWeek: 1 }); __s.at(-1).end(); }), sw = page.locator('.v-lanes.on .v-lanb[data-ln=fast]'), on = () => sw.getAttribute('aria-checked');
      await page.locator(btn.replace('mdl', 'eff') + ':visible').first().click(); await sw.waitFor(); await page.waitForTimeout(600); const text = await sw.innerText(), box = await sw.boundingBox(), panel = await page.locator('.v-open').boundingBox(); if (!/Ultra fast/.test(text) || !(th ? /ใช้ลิมิตราว\s5\.3\sเท่า/ : /~5\.3×\slimit use/).test(text) || /6\.7|15/.test(text)) out.push('words: ' + JSON.stringify(text)); if (!th && /[ก-ฺเ-๛]/.test(text)) out.push('Thai on the English page: ' + text);
      if (box.height < 44 || box.x < panel.x || box.x + box.width > panel.x + panel.width || panel.y + panel.height > 760) out.push('does not fit: ' + JSON.stringify([box, panel])); if (await sw.evaluate(b => [...b.querySelectorAll('b, small')].some(x => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > b.getBoundingClientRect().right))) out.push('words are cut off');
      if (await page.locator('.v-open [data-id="9"]').count()) out.push('the lane is listed again as a model'); if (await on() !== 'false') out.push('on before it was pressed'); await sw.click(); if (await on() !== 'true') out.push('did not turn on'); const keys = await page.evaluate(() => [localStorage.getItem('lane'), localStorage.getItem('clane')]); if (keys[key === 'lane' ? 0 : 1] !== 'fast' || keys[key === 'lane' ? 1 : 0]) out.push('kept as ' + JSON.stringify(keys));
      await page.evaluate(() => document.querySelector('.v-open [data-id="3"]').click()); await page.waitForFunction(() => !document.querySelector('.v-lanes.on') && document.querySelector('.v-lanes').offsetHeight <= 1, null, { timeout: 4000 }).catch(() => {}); if (await page.locator('.v-lanes.on').count() || await page.locator('.v-lanes').evaluate(e => e.offsetHeight) > 1) out.push('the switch stays for a model without it'); await page.evaluate(() => document.querySelector('.v-open [data-id="1"]').click()); await sw.waitFor(); if (await on() !== 'true') out.push('forgotten after changing the model');
      await page.keyboard.press('Escape'); await page.waitForSelector('.v-open', { state: 'detached' }); if (!await page.locator(btn + ':visible .v-lnon').count()) out.push('no badge on the model button'); await send('one'); await page.waitForFunction(() => __s.length === 1); let b = await page.evaluate(() => __s[0].b); if (b.lane !== 'fast' || b.model_id !== 1) out.push('sent ' + JSON.stringify([b.lane, b.model_id])); await page.evaluate(() => __s.at(-1).send({ chat_id: 7 })); await fin(); await page.waitForTimeout(500);
      await page.locator(btn.replace('mdl', 'eff') + ':visible').first().click(); await sw.waitFor(); await sw.focus(); await page.keyboard.press('Space'); if (await on() !== 'false') out.push('the space bar does not turn it off'); await page.keyboard.press('Escape'); await page.waitForSelector('.v-open', { state: 'detached' }); if (await page.locator(btn + ':visible .v-lnon').count()) out.push('the badge stays'); await send('two'); await page.waitForFunction(() => __s.length === 2); b = await page.evaluate(() => __s[1].b); if (b.lane) out.push('still sent after it was turned off'); await fin();
      if (await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth + 1)) out.push('wider than the screen'); if (errs.length) out.push(errs.join(' | ')); await page.close(); return out.map(x => `${kind} ${w}: ${x}`);
    };
    const all = (await Promise.all([see('chat', 360, 'th'), see('chat', 1280, 'en'), see('code', 390, 'en'), see('code', 1280, 'th')])).flat(); return [!all.length || all.join(' · ')];
  }],
  ['background work in Chat: cards while the answer is typed, a row and a sheet with the steps, stop asks once more, then the results fold up and the AI goes on by itself', async () => {
    const { st, t, api } = bgMock(), { page, errs, calls } = await open('/chat', { init: STREAM, ...api }), out = []; page.setDefaultTimeout(6000);
    await page.fill('#t', 'เทียบราคากับร่างหน้าร้าน'); await page.click('#go'); await page.waitForFunction(() => __s.length === 1);
    st.tasks = [t(1, 'running', 'เทียบราคาเสื้อยืด', { step: { steps: [{ at: Date.now(), t: 'เปิดร้านที่ 3', ok: true }], todo: [{ content: 'เปิดรายชื่อร้าน', status: 'completed' }, { content: 'เทียบราคา', status: 'in_progress' }], doing: '' } }), t(2, 'queued', 'ร่างหน้าร้าน')];
    await page.evaluate(() => { __s[0].send({ chat_id: 7 }); __s[0].send({ t: '\n[[bg:1|เทียบราคาเสื้อยืด]]\n[[bg:2|ร่างหน้าร้าน]]\nเริ่มให้แล้ว [[b' }); });
    await page.waitForSelector('.bgw-chip >> nth=1'); const live = await page.locator('.msg.ai').last().innerText(); if (/\[\[/.test(live)) out.push('raw marker while typing: ' + live.slice(0, 120));
    await page.evaluate(() => { __s[0].send({ t: 'ye' }); __s[0].send({ done: true, mid: 21, pct4h: 1, pctWeek: 1 }); __s[0].end(); });
    await page.waitForFunction(() => /2/.test(document.querySelector('.bgw b')?.textContent || '')); const row = await page.locator('.bgw').innerText(); if (!/งานเบื้องหลัง 2 งาน/.test(row) || !/เปิดร้านที่ 3/.test(row)) out.push('row: ' + row);
    const chips = await page.$$eval('.bgw-chip', b => b.map(x => x.dataset.st)); if (chips.join() !== 'running,queued') out.push('cards: ' + chips);
    await page.click('.bgw'); await page.click('.bgw-t[data-bgt="1"] summary'); const list = await page.locator('.bgw-t[data-bgt="1"]').innerText(); if (!/เทียบราคา/.test(list) || !/เปิดร้านที่ 3/.test(list)) out.push('steps not shown: ' + list);
    await page.click('[data-bgstop="2"]'); if (st.stops.length) out.push('stopped at the first tap'); await page.click('[data-bgstop="2"].sure'); await page.waitForFunction(() => document.querySelector('[data-bgt="2"]')?.dataset.st === 'stopped'); if (st.stops.join() !== '2') out.push('stops: ' + st.stops);
    await page.keyboard.press('Escape'); await page.waitForSelector('.sheet-bg', { state: 'detached' });
    const rep = BG_REPORT([{ id: 1, title: 'เทียบราคาเสื้อยืด', text: '| ร้าน | ราคา |\n|---|---|\n| C | 149 |' }, { id: 2, title: 'ร่างหน้าร้าน', status: 'stopped', text: '(stopped by the user)' }]); // ทุกงานจบ: เซิร์ฟเวอร์ส่งผลให้ AI แล้วและกำลังตอบ
    st.tasks = [t(1, 'done', 'เทียบราคาเสื้อยืด', { told: 1 }), t(2, 'stopped', 'ร่างหน้าร้าน', { told: 1 })]; st.last = 22; st.turn = true;
    st.msgs = [{ id: 20, role: 'user', content: 'เทียบราคากับร่างหน้าร้าน' }, { id: 21, role: 'assistant', content: '\n[[bg:1|เทียบราคาเสื้อยืด]]\n[[bg:2|ร่างหน้าร้าน]]\nเริ่มให้แล้ว bye', model: 'Flash' }, { id: 22, role: 'user', content: rep }];
    await page.waitForFunction(() => __s.length === 2, null, { timeout: 9000 }); const again = await page.evaluate(() => __s[1].b); if (again.resume !== 'bg' && again.resume !== true || again.chat_id !== 7 || again.text) out.push('did not join the answer: ' + JSON.stringify(again));
    await page.evaluate(() => { __s[1].send({ chat_id: 7 }); __s[1].send({ t: 'ร้าน C ถูกที่สุด' }); }); await page.waitForFunction(() => /ร้าน C ถูกที่สุด/.test([...document.querySelectorAll('.msg.ai')].at(-1).innerText));
    st.turn = false; st.last = 23; st.msgs.push({ id: 23, role: 'assistant', content: 'ร้าน C ถูกที่สุด', model: 'Flash' }); await page.evaluate(() => { __s[1].send({ done: true, mid: 23, pct4h: 1, pctWeek: 1 }); __s[1].end(); });
    await page.waitForFunction(() => !document.querySelector('.bgw') && !chat.busy); const folds = await page.$$eval('.bgrep .bgw-r', l => l.map(x => x.dataset.st + ':' + x.open)); if (folds.join() !== 'done:false,stopped:false') out.push('results: ' + folds);
    if (await page.locator('.bgw-chip').count()) out.push('the start cards repeat the results'); if (/bgres|Written by Kyber/.test(await page.locator('#msgs').innerText())) out.push('raw report text');
    await page.click('.bgrep .bgw-r summary'); if (!(await page.locator('.bgrep .bgw-r table').count())) out.push('the result table is not drawn');
    await page.waitForTimeout(3600); const p0 = st.polls; await page.waitForTimeout(3400); if (st.polls !== p0) out.push('keeps asking the server when nothing is left'); if (await page.evaluate(() => __s.length) !== 2) out.push('asked for the answer again');
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · '), !calls.some(c => c.p === '/api/chat') || 'left the test stream'];
  }],
  ['background work in Chat: a message sent while the AI goes on waits in the queue and is sent when that answer ends; a chat without background work never asks', async () => {
    const { st, t, api } = bgMock(), { page, errs } = await open('/chat', { init: STREAM, ...api }), out = []; page.setDefaultTimeout(6000);
    await page.fill('#t', 'สวัสดี'); await page.click('#go'); await page.waitForFunction(() => __s.length === 1); await page.evaluate(() => { __s[0].send({ chat_id: 7 }); __s[0].send({ t: 'สวัสดีครับ' }); __s[0].send({ done: true, mid: 31, pct4h: 1, pctWeek: 1 }); __s[0].end(); }); await page.waitForTimeout(900); // พ้นจังหวะที่คิวของคำตอบแรกจะส่งต่อ (600 มิลลิวินาที)
    if (st.polls || await page.evaluate(() => !!window.BGW)) out.push('loads or asks without any background work');
    const rep = BG_REPORT([{ id: 1, title: 'สรุปไฟล์', text: 'เสร็จ' }]); st.tasks = [t(1, 'done', 'สรุปไฟล์', { told: 1 })]; st.last = 34; st.turn = true;
    st.msgs = [{ id: 30, role: 'user', content: 'สวัสดี' }, { id: 31, role: 'assistant', content: 'สวัสดีครับ', model: 'Flash' }, { id: 32, role: 'user', content: 'สรุปไฟล์นี้' }, { id: 33, role: 'assistant', content: '\n[[bg:1|สรุปไฟล์]]\nเริ่มแล้ว', model: 'Flash' }, { id: 34, role: 'user', content: rep }];
    await page.evaluate(() => { window.__refuse = { error: 'AI กำลังตอบต่อจากผลงานเบื้องหลังในแชตนี้ รอสักครู่แล้วส่งใหม่', busy: true }; }); await page.fill('#t', 'ข้อความแทรก'); await page.click('#go');
    await page.waitForFunction(() => document.querySelector('#queue')?.innerText.includes('ข้อความแทรก')); if (await page.evaluate(() => document.querySelector('#e').textContent)) out.push('shows an error');
    await page.waitForFunction(() => __s.length === 2, null, { timeout: 9000 }); await page.evaluate(() => { __s[1].send({ chat_id: 7 }); __s[1].send({ t: 'สรุปให้แล้ว' }); });
    st.turn = false; st.last = 35; st.msgs.push({ id: 35, role: 'assistant', content: 'สรุปให้แล้ว', model: 'Flash' }); await page.evaluate(() => { __s[1].send({ done: true, mid: 35, pct4h: 1, pctWeek: 1 }); __s[1].end(); });
    await page.waitForFunction(() => __s.length === 3).catch(async () => out.push('state: ' + JSON.stringify(await page.evaluate(() => ({ q: [...CQ.entries()], key: cqKey(), busy: chat.busy, n: __s.length, t: document.querySelector('#t').value, err: document.querySelector('#e').textContent, m: chat.msgs.map(x => x.role[0] + (x.id || x.mid) + x.content.slice(0, 20)) }))))); const b = await page.evaluate(() => __s.at(-1).b), all = await page.evaluate(() => chat.msgs.map(m => m.role[0] + ':' + m.content.slice(0, 11))); if (b.text !== 'ข้อความแทรก' || b.resume) out.push('queued message: ' + JSON.stringify(b).slice(0, 200));
    if (all.filter(x => x.includes('ข้อความแทรก')).length !== 1 || !all.some(x => x.includes('สรุปให้แล้ว'))) out.push('messages: ' + all.join(' / '));
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['Code: a project with nothing to run on a page is not "checked" (our own message used to go to the AI as an error); once it has a page, the check still comes', async () => {
    const { page, errs } = await open('/code?p=1', { init: STREAM, '/api/me': API(0, 1)['/api/me'], '/api/projects/1': { id: 1, name: 'Lib', instructions: '', gh: null, files: [] } }), out = []; page.setDefaultTimeout(8000); await page.evaluate(() => window.openAI?.(true));
    const say = async (ask, path, code, n) => { await page.fill('#ct', ask); await page.press('#ct', 'Control+Enter'); await page.waitForFunction(n => __s.length === n, n); await page.evaluate(([p, c]) => { const x = __s.at(-1); x.send({ chat_id: 7 }); x.send({ t: '```js path=' + p + '\n' + c + '\n```\nDone.' }); x.send({ done: true, mid: 40 + __s.length, pct4h: 1, pctWeek: 1 }); x.end(); }, [path, code]); await page.waitForFunction(p => IDE.files.has(p), path); };
    await say('a queue library, one file', 'queue.js', 'export class Queue {}', 1); await page.waitForFunction(() => !IDE.busy && !IDE.tail); await page.waitForTimeout(900); const extra = await page.evaluate(() => __s.slice(1).map(x => x.b.text)); if (extra.length) out.push('sent by itself: ' + extra[0].slice(0, 160));
    if (!extra.length) { await say('a page for it', 'index.html', '<h1>Queue</h1>', 2); await page.waitForFunction(() => __s.length === 3, null, { timeout: 12000 }).catch(() => out.push('no check with a page')); }
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['background work in Code: files arrive in the editor round by round without moving the cursor, unsaved text is kept, and what the AI wrote on the server is not written twice', async () => {
    const { st, t, api } = bgMock(), page0 = { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>One</h1>\n<p>two</p>\n' }, { path: 'style.css', content: 'h1{}\n' }] }, puts = [];
    st.last = 41; st.tasks = [t(1, 'running', 'ทำหน้าร้าน')]; st.msgs = [{ id: 40, role: 'user', content: 'ทำหน้าร้าน' }, { id: 41, role: 'assistant', content: '\n[[bg:1|ทำหน้าร้าน]]\nเริ่มแล้ว', model: 'Flash' }];
    const { page, errs, calls } = await open('/code?p=1', { init: STREAM, ...api, '/api/projects/1': () => page0, '/api/chats': [{ id: 7, title: 'ทำหน้าร้าน' }] }), out = []; page.setDefaultTimeout(8000);
    await page.waitForFunction(() => IDE.chatId && document.querySelector('.bgw')); await page.evaluate(() => { openFile('index.html'); IDE.view.dispatch({ selection: { anchor: 5 } }); });
    st.files = [{ path: 'index.html', content: '<h1>One</h1>\n<p>two</p>\n<p>three</p>\n' }, { path: 'shop.html', content: '<h1>Shop</h1>' }]; st.paths = ['index.html', 'style.css', 'shop.html'];
    await page.waitForFunction(() => IDE.files.has('shop.html')); const ed = await page.evaluate(() => ({ doc: IDE.view.state.doc.toString(), at: IDE.view.state.selection.main.head, dirty: [...IDE.dirty] })); if (!/three/.test(ed.doc) || ed.at !== 5 || ed.dirty.length) out.push('editor: ' + JSON.stringify(ed));
    st.files = [{ path: 'style.css', content: 'h1{color:blue}\n' }]; st.paths = null;
    if (await page.evaluate(async () => { IDE.files.set('style.css', 'h1{color:red}\n'); IDE.dirty.add('style.css'); await BGW.files(); const v = IDE.files.get('style.css'); IDE.dirty.delete('style.css'); return v; }) !== 'h1{color:red}\n') out.push('overwrote text the user is typing');
    st.tasks = [t(1, 'done', 'ทำหน้าร้าน', { told: 1, files: ['index.html', 'shop.html'] })]; st.files = []; st.last = 42; st.turn = true; st.msgs = [...st.msgs, { id: 42, role: 'user', content: BG_REPORT([{ id: 1, title: 'ทำหน้าร้าน', files: 'index.html, shop.html', text: 'หน้าร้านพร้อมแล้ว' }]) }];
    await page.waitForFunction(() => __s.length === 1, null, { timeout: 9000 }); calls.length = 0; const code = '```html path=about.html\n<h1>About</h1>\n```\nเพิ่มหน้าเกี่ยวกับร้านแล้ว'; page0.files.push({ path: 'shop.html', content: '<h1>Shop</h1>' }, { path: 'about.html', content: '<h1>About</h1>' }); st.files = [{ path: 'about.html', content: '<h1>About</h1>' }]; st.paths = ['index.html', 'style.css', 'shop.html', 'about.html'];
    st.turn = false; st.last = 43; st.msgs = [...st.msgs, { id: 43, role: 'assistant', content: code, applied: ['about.html'], model: 'Flash' }]; await page.evaluate(c => { __s[0].send({ chat_id: 7 }); __s[0].send({ t: c }); __s[0].send({ done: true, mid: 43, pct4h: 1, pctWeek: 1, applied: ['about.html'] }); __s[0].end(); }, code);
    await page.waitForFunction(() => IDE.files.has('about.html')); await page.waitForFunction(() => __s.length === 2, null, { timeout: 12000 }).catch(() => out.push('the page did not run and check the result')); // งานเบื้องหลังแก้ไฟล์แล้ว: หน้านี้รันและส่งผลให้ AI ตรวจเหมือนที่แก้เอง
    if (await page.evaluate(() => { __s[1]?.send({ t: 'ถูกต้องแล้ว' }); __s[1]?.send({ done: true, mid: 45, pct4h: 1, pctWeek: 1 }); __s[1]?.end(); return !/ตรวจผลลัพธ์อัตโนมัติ/.test(__s[1]?.b.text || ''); })) out.push('unexpected message');
    await page.waitForFunction(() => !IDE.busy && !IDE.tail); await page.waitForTimeout(700); puts.push(...calls.filter(c => c.m === 'PUT' || (c.m === 'POST' && /\/files/.test(c.p)))); if (puts.length) out.push('wrote the files again: ' + puts.map(c => c.p).join());
    const seen = await page.locator('#cmsgs').innerText(); if (/bgres|Written by Kyber|\[\[bg/.test(seen)) out.push('raw text: ' + seen.slice(0, 200)); if (await page.locator('.bgw').count()) out.push('the row stays'); if (!/ทำหน้าร้าน/.test(await page.locator('.bgrep').innerText())) out.push('no result fold');
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['background work and saved facts on a shared chat: the reader sees the text and the results, never the markers', async () => {
    const msgs = [{ role: 'user', content: 'ทำรายงาน' }, { role: 'assistant', content: 'เริ่มแล้ว\n[[bg:1|รายงาน]]\n[[mem:4|ชื่อร้านกาแฟดอย]]', model: 'Flash' }, { role: 'user', content: BG_REPORT([{ id: 1, title: 'รายงาน', text: 'ผลอยู่ตรงนี้', secs: 3725 }]) }, { role: 'assistant', content: 'สรุปแล้ว', model: 'Flash' }];
    const { page, errs } = await open('/share?t=abc', { '/api/me': null, '/api/share/abc': { title: 'รายงาน', created_at: Date.now(), messages: msgs } }); await page.waitForSelector('.bgrep');
    const a = await page.locator('.msgs').innerText(); await page.click('.bgrep summary'); const b = await page.locator('.bgrep').innerText();
    return [!errs.length || errs.join(' | '), !/\[\[|ชื่อร้านกาแฟดอย|Written by/.test(a) || 'markers: ' + a, /1:02:05/.test(b) && /ผลอยู่ตรงนี้/.test(b) || 'result: ' + b];
  }],
  ['bugs: a file card in Chat still opens the file after the Code page was used in the same tab', async () => {
    const file = { id: 5, name: 'ยอดขาย.xlsx', kind: 'sheet', ver: 1, shown: 1, chat_id: 7, versions: [{ ver: 1, note: 'created' }], data: { sheets: [{ name: 'S', header: true, rows: [['สินค้า', 'ทุน'], ['A', 6]] }] } };
    const { page, errs } = await open('/chat?id=7', { '/api/files/5': file, '/api/chats': [{ id: 7, title: 'ไฟล์' }], '/api/chats/7': [{ id: 1, role: 'user', content: 'ทำไฟล์' }, { id: 2, role: 'assistant', content: 'ทำแล้ว\n\n[[uf:5|1|ยอดขาย.xlsx]]\n', model: 'Flash' }] });
    await page.waitForSelector('.uf-card'); await page.evaluate(() => loadJs('/code.js')); await page.click('.uf-card'); await page.waitForSelector('#cv-s', { timeout: 4000 }).catch(() => {});
    return [!errs.length || errs.join(' | '), /สินค้า/.test(await page.locator('#cv-s').innerText().catch(() => '')) || 'the file did not open'];
  }],
  ['phone app login: opening the link sends nothing and no pop-up covers the button; pressing it asks for a ticket and goes to /app/return, which hides the ticket', async () => {
    const back = `http://t.test/app/return?t=${'ef'.repeat(32)}&s=${'cd'.repeat(16)}`, { page, errs, calls } = await open(APP_LINK, { whatsNew: true, '/api/settings/public': { search: true, popup: 'ประกาศ', popup_title: 'ข่าว', announcement: 'ปิดปรับปรุงคืนนี้' }, '/api/app/confirm': { url: back } });
    const quiet = calls.filter(c => c.p === '/api/app/confirm').length, body = await page.locator('#app').innerText(), over = await page.locator('.sheet-bg, dialog[open], .ann').count();
    await page.click('#appok', { timeout: 3000 }); await page.waitForURL('**/app/return', { timeout: 3000 }).catch(() => {}); const sent = calls.filter(c => c.p === '/api/app/confirm');
    return [!errs.length || errs.join(' | '), quiet === 0 || 'confirmed by itself', /tester@example\.com/.test(body) || 'does not say which account', over === 0 || 'something covers the page', sent.length === 1 && JSON.parse(sent[0].body).c === 'ab'.repeat(32) || 'sent ' + JSON.stringify(sent), page.url() === 'http://t.test/app/return' || 'ticket stays in the address bar: ' + page.url(), /กลับไปที่แอป/.test(await page.locator('h1').innerText()) || 'no help for a phone that did not open the app'];
  }],
  ['phone app login: guests log in on the same page and still have to confirm; cancel and another account send nothing to the app', async () => {
    let me = null; const { page, errs, calls } = await open(APP_LINK, { '/api/me': () => me, '/api/auth': () => { me = ME(false); return { ok: true }; }, '/api/logout': () => { me = null; return { ok: true }; } });
    const form = await page.locator('#f input[name=email]').count(), nav = await page.locator('.k4-top, .k4-pubh, nav').count();
    await page.fill('#f input[name=email]', 'tester@example.com'); await page.fill('#f input[name=password]', 'secret123'); await page.click('#f .k4-pri'); await page.waitForSelector('#appok', { timeout: 4000 });
    const url = page.url(); await page.click('#appsw'); await page.waitForSelector('#f input[name=email]', { timeout: 3000 }); const out = calls.some(c => c.p === '/api/logout'); me = ME(false); await page.reload(); await page.waitForSelector('#appno'); await page.click('#appno'); const end = await page.locator('h1').innerText();
    return [!errs.length || errs.join(' | '), form === 1 || 'no login form', nav === 0 || 'the site menu is in the way', url === 'http://t.test' + APP_LINK || 'left the page: ' + url, out || 'another account did not log out', /ยกเลิก/.test(end) || end, !calls.some(c => c.p === '/api/app/confirm') || 'a ticket was asked for'];
  }],
  ['Code New project: a repo chip above the box (like Claude Code); pick a repo, send, it is cloned with a % and the prompt goes to the AI; IMAGE lines after a thinking marker stay hidden', async () => {
    const { page, errs, calls } = await open('/code', { '/api/github': { connected: true, login: 'me' }, '/api/github/repos': [{ full_name: 'me/shop', branch: 'main', private: true, description: 'ร้านค้า', size: 300 }], '/api/projects': q => q.method() === 'POST' ? { id: 31 } : [], '/api/projects/31': { id: 31, name: 'shop', instructions: '', gh: { repo: 'me/shop', branch: 'main' }, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } });
    const before = await page.locator('#nrepo').innerText().catch(() => '');
    await page.click('#nrepo'); await page.click('[data-repo="me/shop"]'); const after = await page.locator('#nrepo').innerText();
    await page.fill('#nt', 'เพิ่มปุ่มสั่งซื้อ'); await page.click('#ngo'); for (let i = 0; i < 40 && !calls.some(c => c.p === '/api/chat'); i++) await page.waitForTimeout(200); // เครื่องเทสต์ที่งานเยอะอาจช้ากว่า 1.2 วินาที
    const link = calls.find(c => c.p === '/api/projects/31/github'), pull = calls.find(c => c.p === '/api/projects/31/github/pull'), send = calls.find(c => c.p === '/api/chat');
    const hidden = await page.evaluate(() => stripTools('ok\n\u2063\u2063IMAGE a voxel hill -> images/a.jpg\nต่อ'));
    return [!errs.length || errs.join(' | '), /เชื่อม GitHub repo|ยังไม่ผูก GitHub/.test(before) || 'chip: ' + before, /shop · main/.test(after) || 'picked: ' + after, /"repo":"me\/shop"/.test(link?.body || '') || 'repo not linked', !!pull || 'not pulled', /เพิ่มปุ่มสั่งซื้อ/.test(send?.body || '') || 'prompt not sent', !/IMAGE/.test(hidden) || 'IMAGE line shown'];
  }],
  ['account file: AI edits an Excel file, the side panel opens live with formulas worked out, a cell edit saves a version', async () => {
    const file = { id: 5, name: 'ยอดขาย.xlsx', kind: 'sheet', ver: 2, shown: 2, chat_id: 7, versions: [{ ver: 2, note: 'เพิ่มกำไร' }, { ver: 1, note: 'created' }], data: { sheets: [{ name: 'S', header: true, fmt: { D: '#,##0.00' }, rows: [['สินค้า', 'ทุน', 'ขาย', 'กำไร'], ['A', 6, 1000, '=C2-B2'], ['รวม', '=SUM(B2:B2)', '', '=SUM(D2:D2)']] }] } };
    const { page, errs, calls } = await open('/chat', { '/api/files/5': q => q.method() === 'PUT' ? { ok: true, ver: 3 } : file, '/api/files': [{ id: 5, name: 'ยอดขาย.xlsx', kind: 'sheet', ver: 2, updated_at: Date.now() }],
      chat: () => [{ chat_id: 7 }, { t: 'เพิ่มคอลัมน์กำไรแล้ว\n\n[[uf:5|2|ยอดขาย.xlsx]]\n' }, { done: true, msg_id: 1 }] });
    await page.fill('#t', 'เพิ่มคอลัมน์กำไร'); await page.click('#go'); await page.waitForTimeout(900);
    const grid = await page.locator('#cv-s').innerText().catch(() => '');
    const card = await page.locator('.uf-card').count();
    await page.dblclick('#cv-s td[data-r="1"][data-c="1"]'); await page.fill('.uf-in', '10'); await page.press('.uf-in', 'Enter'); await page.waitForTimeout(1000);
    if (process.env.SHOT) { await page.setViewportSize({ width: 1280, height: 760 }); await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOT }); }
    const put = calls.find(c => c.m === 'PUT' && c.p === '/api/files/5'), after = await page.locator('#cv-s').innerText().catch(() => '');
    return [!errs.length || errs.join(' | '), !(await page.locator('#canvas').isHidden()) || 'panel not opened', /994\.00/.test(grid) || 'formula not computed: ' + grid.slice(0, 120), card === 1 || 'no file card', !!put || 'cell edit not saved', /990\.00/.test(after) || 'recalc after edit failed'];
  }],
  ['cowork: switch to the Cowork mode, open a task with plan, tool cards, artifacts; start a new task with a file; answer an AI question with a button', async () => {
    const me = ME(0); me.plan = { ...me.plan, cowork: true }; me.models = [...me.models, { id: 36, name: 'Claude Sonnet 5.5 Eco', provider: 'anthropic', multiplier: 2.8, vision: 1, effort: 'none' }];
    const task = { id: 3, title: 'สรุปยอดขาย', status: 'done', files: [{ path: 'ยอดขาย.xlsx', size: 2048, by: 'user' }, { path: 'สรุป.xlsx', size: 9000, by: 'ai' }, { path: 'รายงาน.docx', size: 12000, by: 'ai' }], total: 6, model: 'Claude Sonnet 5.5 Eco',
      events: [{ type: 'user', text: 'สรุปยอดขายจากไฟล์' }, { type: 'todos', todos: [{ content: 'อ่านไฟล์', status: 'completed' }, { content: 'ทำ Excel', status: 'completed' }, { content: 'ทำรายงาน', status: 'in_progress' }] }, { type: 'tool', id: 't1', name: 'bash', args: { command: 'python3 sum.py' } }, { type: 'tool_result', id: 't1', ok: true, preview: 'total 120000' }, { type: 'text', text: 'ทำเสร็จแล้ว ได้ไฟล์ **สรุป.xlsx**' }, { type: 'end', status: 'done' }] };
    const { page, errs, calls } = await open('/chat', { '/api/me': me, '/api/cowork': q => q.method() === 'POST' ? { id: 4 } : [{ id: 3, title: 'สรุปยอดขาย', status: 'done', updated_at: Date.now() }], '/api/cowork/3': () => task, '/api/cowork/3/answer': { ok: true }, '/api/cowork/4': { ...task, id: 4, status: 'done', events: [{ type: 'user', text: 'ใหม่' }] } });
    await page.click('[data-wenv]'); await page.click('.v-open [data-v="cloud"]'); await page.waitForTimeout(800);
    const hello = await page.locator('#cwmain').innerText();
    await page.evaluate(() => document.querySelector('[data-cwt="3"]').click()); await page.waitForTimeout(700);
    const body = await page.locator('#cwmain').innerText();
    if (process.env.SHOT) { await page.setViewportSize({ width: 1280, height: 760 }); await page.waitForTimeout(300); await page.screenshot({ path: process.env.SHOT }); await page.setViewportSize({ width: 400, height: 800 }); }
    await page.evaluate(() => switchMode('cowork', '/chat?mode=cowork')); await page.waitForTimeout(400);
    await page.setInputFiles('#cwfile', { name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from('x,1') }); await page.waitForTimeout(200);
    await page.fill('#cwt', 'ทำรายงาน'); await page.evaluate(() => document.querySelector('#cwform').requestSubmit()); await page.waitForTimeout(800);
    const post = calls.find(c => c.m === 'POST' && c.p === '/api/cowork'), url = page.url();
    task.status = 'running'; task.events = [...task.events.slice(0, 5), { type: 'ask', id: 'q1', question: 'Excel หรือ Word?', options: ['Excel', 'Word'] }];
    await page.evaluate(() => document.querySelector('[data-cwt="3"]')?.click()); await page.waitForTimeout(700);
    await page.evaluate(() => [...document.querySelectorAll('[data-cwans]')].find(b => b.textContent === 'Excel')?.click()); await page.waitForTimeout(500);
    const ans = calls.find(c => c.p === '/api/cowork/3/answer');
    const inList = await page.locator('#list [data-cwt="3"]').count(); await page.evaluate(() => document.querySelector('#side a[data-chat=""]').click()); await page.waitForTimeout(500);
    const back = await page.evaluate(() => document.querySelector('#cwmain').hidden && !document.querySelector('.chat > .main').hidden);
    return [!errs.length || errs.join(' | '), inList === 1 || 'cloud task not in the chat list', back || 'new chat from a cloud task did not return to chat', /วันนี้ให้ช่วยทำงานอะไร/.test(hello) || 'hello missing', /Running command/.test(body) || 'tool card missing', /รายงาน\.docx/.test(body) || 'artifact missing', /ทำรายงาน/.test(body) || 'plan missing', /"prompt":"ทำรายงาน"/.test(post?.body || '') || 'task not created', /"name":"a\.csv"/.test(post?.body || '') || 'file not sent', /mode=cowork&task=4/.test(url) || 'url ' + url, /"ask_id":"q1".*"text":"Excel"/.test(ans?.body || '') || 'answer not sent'];
  }],
  ['developers: pick Codex + a plan model, create a one-line install command; Uncen model shows a wallet warning', async () => {
    const { page, errs, calls } = await open('/developers', { '/api/setup-cmd': { key: 'sk-astra-x', url: 'http://t.test/setup/abcdefghijklmnopqrst', unix: 'curl -fsSL http://t.test/setup/abcdefghijklmnopqrst.sh | sh', windows: 'powershell -c "irm http://t.test/setup/abcdefghijklmnopqrst.ps1 | iex"' }, '/api/keys': [], '/api/keys/stats': [] });
    await page.evaluate(() => document.querySelector('[data-tab="connect"], [data-t="connect"], .devtabs button:nth-child(2)')?.click()); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-os="unix"]')?.click());
    await page.evaluate(() => document.querySelector('#mkcmd')?.click()); await page.waitForTimeout(500);
    const text = await page.locator('#csnip').innerText(), post = calls.find(c => c.p === '/api/setup-cmd');
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
    return [!errs.length || errs.join(' | '), /"tool":"Codex"/.test(post?.body || '') || 'no setup request', /curl -fsSL .*\.sh \| sh/.test(text) || 'command not shown: ' + text.slice(0, 120)];
  }],
  ['coding page: a paying customer gets the real command for the tool they picked; a guest is sent to sign up and back', async () => {
    const cmd = { key: 'sk-astra-x', url: 'http://t.test/setup/abcdefghijklmnopqrst', unix: 'curl -fsSL http://t.test/setup/abcdefghijklmnopqrst.sh | sh', windows: 'powershell -c "irm http://t.test/setup/abcdefghijklmnopqrst.ps1 | iex"' };
    const { page, errs, calls } = await open('/coding', { '/api/setup-cmd': cmd, '/api/keys': q => q.method() === 'POST' ? { key: 'sk-astra-newkey123' } : [] });
    await page.click('[data-tool="Codex"]'); await page.click('#cOs [data-os="win"]'); await page.click('#cMake'); await page.waitForTimeout(400);
    const win = await page.locator('#cSteps').innerText(), post = calls.find(c => c.p === '/api/setup-cmd'); await page.click('#cOs [data-os="unix"]'); await page.waitForTimeout(150); const unix = await page.locator('#cSteps').innerText();
    await page.click('[data-tool="Cline"]'); await page.click('#cKey'); await page.waitForTimeout(400); const vals = await page.locator('#cSteps').innerText();
    const g = await open('/coding', { '/api/me': null }), to = await g.page.getAttribute('#cGo', 'href');
    return [!errs.concat(g.errs).length || errs.concat(g.errs).join(' | '), /"tool":"Codex"/.test(post?.body || '') || 'no setup request', win.includes(cmd.windows) || 'Windows command not shown', unix.includes(cmd.unix) || 'Mac command not shown', (vals.includes('sk-astra-newkey123') && vals.includes('http://t.test/v1')) || 'Cline values not shown', /^\/login\?next=%2Fcoding/.test(to || '') || 'guest link ' + to];
  }],
  ['send a chat message and see the streamed answer', async () => {
    const { page, errs, calls } = await open('/chat');
    await page.fill('#t', 'สวัสดี'); await page.click('#go'); await page.waitForTimeout(800);
    const sent = calls.find(c => c.p === '/api/chat'), text = await page.locator('#app').innerText();
    return [!errs.length || errs.join(' | '), !!sent || 'no /api/chat call', /"text":"สวัสดี"/.test(sent?.body || '') || 'text not sent', text.includes('สวัสดีครับ ทดสอบ') || 'answer not shown'];
  }],
  ['copy an AI answer gives clean text without markdown symbols', async () => {
    const { page, errs } = await open('/chat?id=81', { '/api/chats': [{ id: 81, title: 'คัดลอก' }], '/api/chats/81': [{ id: 1, role: 'user', content: 'ถาม' }, { id: 2, role: 'assistant', content: '## หัวข้อ\n\n**ตัวหนา** และ `โค้ด`\n\n- ข้อหนึ่ง' }] });
    await page.evaluate(() => { window.__clip = ''; const cb = { writeText: async t => { window.__clip = t; }, write: async items => { window.__clip = await (await items[0].getType('text/plain')).text(); } }; Object.defineProperty(navigator, 'clipboard', { value: cb, configurable: true }); }); // http://t.test ไม่ใช่ secure context: จำลอง clipboard
    await page.click('.msg.ai .cp-msg'); await page.waitForTimeout(300);
    const clip = await page.evaluate(() => window.__clip), label = await page.locator('.msg.ai .cp-msg').innerText();
    return [!errs.length || errs.join(' | '), /ตัวหนา/.test(clip) || 'nothing copied: ' + clip, !/[*#`]/.test(clip) || 'markdown left: ' + clip, /คัดลอกแล้ว/.test(label) || 'no copied feedback'];
  }],
  ['selecting text after opening chats several times shows one selection bar', async () => {
    const { page, errs } = await open('/chat?id=81', { '/api/chats': [{ id: 81, title: 'x' }], '/api/chats/81': [{ id: 1, role: 'user', content: 'ถาม' }, { id: 2, role: 'assistant', content: 'คำตอบยาวพอสำหรับเลือก' }] });
    for (let i = 0; i < 3; i++) { await page.evaluate(() => chatView(81)); await page.waitForTimeout(300); }
    await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.msg.ai .b p')); getSelection().removeAllRanges(); getSelection().addRange(r); }); await page.waitForTimeout(500);
    const n = await page.locator('.selbar:not(#selbar)').count();
    return [!errs.length || errs.join(' | '), n === 1 || `${n} selection bars`];
  }],
  ['developers: create an API key, see it once, and the connect tab fills it into the setup', async () => {
    const { page, errs, calls } = await open('/developers', { '/api/keys': q => q.method() === 'POST' ? { key: 'sk-astra-newkey123' } : [], '/api/keys/stats': [] });
    await page.fill('#kf [name=name]', 'cline'); await page.click('#kf button'); await page.waitForTimeout(500);
    const shown = await page.locator('#nk').inputValue().catch(() => '');
    await page.click('[data-dt="connect"]'); await page.click('[data-ct="curl"]'); await page.waitForTimeout(200);
    const snip = await page.locator('#csnip').innerText();
    return [!errs.length || errs.join(' | '), calls.some(c => c.m === 'POST' && c.p === '/api/keys') || 'no POST /api/keys', shown === 'sk-astra-newkey123' || 'new key not shown: ' + shown, snip.includes('sk-astra-newkey123') || 'snippet has no key'];
  }],
  ['desktop app login: allowing creates a Desktop key and sends it back to 127.0.0.1 with the state', async () => {
    const st = 'ab'.repeat(16), { page, errs, calls } = await open(`/desktop-auth?port=5555&state=${st}`, { '/api/keys': { key: 'sk-astra-0123abcd' } });
    const [req] = await Promise.all([page.waitForRequest(r => r.url().startsWith('http://127.0.0.1:5555/cb'), { timeout: 3000 }).catch(() => null), page.click('#dok')]);
    const bad = await open('/desktop-auth?port=80&state=x'), badText = await bad.page.locator('#app').innerText();
    return [!errs.length || errs.join(' | '), calls.some(c => c.m === 'POST' && c.p === '/api/keys' && /Desktop/.test(c.body)) || 'no Desktop key created', req?.url().includes('key=sk-astra-0123abcd&state=' + st) || 'no redirect to app: ' + req?.url(), /ไม่ถูกต้อง/.test(badText) || 'bad link not refused'];
  }],
  ['desktop app: Code project linked to a local folder syncs files both ways and RUN uses the real terminal', async () => {
    const init = () => { const log = window.__desk = []; window.astraDesktop = { fs: {
      linked: async k => (log.push(['linked', k]), k === 'p:1' ? { name: 'site', path: 'C:/site' } : null),
      scan: async () => ({ files: [{ path: 'index.html', content: '<h1>disk</h1>' }, { path: 'new.js', content: 'let n = 1' }], skipped: [] }),
      write: async (k, f) => (log.push(['write', k, f.map(x => x.path).join(',')]), 1), remove: async (k, p) => log.push(['remove', k, p]),
      run: async (k, cmd, on) => { log.push(['run', k, cmd]); on({ out: 'tests ok\n' }); return { code: 0, stdout: 'tests ok\n', stderr: '' }; }, kill() {},
      isServer: async c => /run dev/.test(c), serve: async (k, c) => (log.push(['serve', k, c]), window.__srv = { cmd: c, port: 5173 }, { code: 0, port: 5173, running: true }), serveInfo: async () => window.__srv || null, onServe() {}, onChanged() {}, watch: async k => (log.push(['watch', k]), true),
    }, mcp: { tools: async () => [] }, notify: async () => false }; };
    const { page, errs, calls } = await open('/code?p=1', { init, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }, { path: 'old.css', content: 'b{}' }] } });
    await page.waitForTimeout(600);
    const imp = calls.find(c => c.m === 'POST' && c.p === '/api/projects/1/import'), log1 = await page.evaluate(() => window.__desk.slice());
    await page.evaluate(() => { showRun(true); runTab('term'); }); await page.fill('#term-i', 'npm test'); await page.press('#term-i', 'Enter'); await page.waitForTimeout(700);
    await page.fill('#term-i', 'npm run dev'); await page.press('#term-i', 'Enter'); await page.waitForTimeout(700);
    const log2 = await page.evaluate(() => window.__desk.slice()), term = await page.locator('#term-o').innerText().catch(() => ''), btn = await page.locator('#localb').innerText().catch(() => '');
    const srv = await page.locator('#srvb').innerText().catch(() => '');
    return [!errs.length || errs.join(' | '), /<h1>disk<\/h1>/.test(imp?.body || '') && /new\.js/.test(imp?.body || '') || 'disk files not uploaded: ' + imp?.body?.slice(0, 120),
      log1.some(x => x[0] === 'write' && x[2].includes('old.css')) || 'project-only file not written to disk: ' + JSON.stringify(log1), !log1.some(x => x[0] === 'write' && x[2].includes('new.js')) || 'disk file written back to disk',
      log2.some(x => x[0] === 'run' && x[1] === 'p:1' && x[2] === 'npm test') || 'RUN did not use the local terminal', term.includes('tests ok') || 'no output: ' + term, btn.includes('site') || 'header does not show the folder: ' + btn,
      log2.some(x => x[0] === 'serve' && x[2] === 'npm run dev') || 'dev server not started in the background', srv.includes('5173') || 'server button missing: ' + srv, term.includes('localhost:5173') || 'server URL not shown', log1.some(x => x[0] === 'watch') || 'folder not watched'];
  }],
  ['desktop app: chat with "use this computer" runs the AI tool lines locally and sends the results back', async () => {
    const init = () => { try { localStorage.setItem('pc', '1'); } catch { return; } const log = window.__desk = []; window.astraDesktop = { fs: {
      linked: async k => k === 'chat' ? { name: 'work', path: 'C:/work' } : null, list: async (k, p) => (log.push(['list', k, p]), 'a.txt\nb.txt'),
      read: async (k, p) => (log.push(['read', k, p]), 'hello from a'), run: async () => ({ code: 0, stdout: '', stderr: '' }), write: async () => 1, kill() {},
      grep: async (k, q) => (log.push(['grep', k, q]), 'a.txt:1: hello from a'), edit: async (k, p, e) => (log.push(['edit', p, e[0].search, e[0].replace]), []), isServer: async () => false,
    }, mcp: { tools: async () => [{ name: 'mcp_blender_get_scene', description: 'scene', parameters: { properties: {} } }] }, notify: async () => false }; };
    let n = 0; const chat = () => ++n === 1 ? [{ chat_id: 7 }, { t: 'ขอดูไฟล์ก่อน\nLIST .\nREAD a.txt\nGREP hello\nCLICK 10 10\n```js file=a.js\n<<<<<<< SEARCH\nold\n=======\nnew\n>>>>>>> REPLACE\n```' }, { done: true, pct4h: 1, pctWeek: 1 }] : [{ t: 'ไฟล์ a.txt เขียนว่า hello' }, { done: true, pct4h: 1, pctWeek: 1 }];
    const { page, errs, calls } = await open('/chat', { init, chat });
    await page.fill('#t', 'ดูไฟล์ในโฟลเดอร์'); await page.press('#t', 'Enter'); await page.waitForTimeout(1500);
    const sent = calls.filter(c => c.p === '/api/chat').map(c => JSON.parse(c.body)), log = await page.evaluate(() => window.__desk.slice()), text = await page.locator('#msgs').innerText();
    return [!errs.length || errs.join(' | '), sent[0]?.local?.folder === 'work' && sent[0].local.mcp?.[0]?.name === 'mcp_blender_get_scene' || 'local info not sent: ' + JSON.stringify(sent[0]?.local),
      log.some(x => x[0] === 'list') && log.some(x => x[0] === 'read' && x[2] === 'a.txt') || 'tools not run: ' + JSON.stringify(log),
      sent.length === 2 && sent[1].text.startsWith('[ผลจากเครื่อง]') && sent[1].text.includes('hello from a') || 'results not sent back: ' + JSON.stringify(sent[1]?.text),
      log.some(x => x[0] === 'grep' && x[2] === 'hello') && log.some(x => x[0] === 'edit' && x[1] === 'a.js' && x[2] === 'old' && x[3] === 'new') || 'grep/edit not run: ' + JSON.stringify(log),
      /ยังไม่ได้เปิดให้ AI ดูหน้าจอ/.test(sent[1]?.text || '') || 'screen action ran without permission',
      text.includes('ไฟล์ a.txt เขียนว่า hello') || 'final answer missing', text.includes('ผลจากเครื่อง') || 'result bubble missing', /⚙ LIST/.test(text) || 'tool line not shown as a step'];
  }],
  ['desktop app: agent mode runs in the app, shows live steps and todos, saves the turn to the chat', async () => {
    const init = () => { try { localStorage.setItem('pc', '1'); localStorage.setItem('pcAgent', '1'); localStorage.setItem('pcAgentMode', 'edits'); } catch { return; } const subs = new Set(), log = window.__desk = [];
      window.astraDesktop = { notify: async () => false, fs: { linked: async k => k === 'chat' ? { name: 'proj', path: 'C:/proj' } : null }, mcp: { tools: async () => [] }, screen: { state: async () => false },
        agent: { needKey: async () => true, setKey: async k => (log.push(['key', k]), true), onEvent: f => (subs.add(f), () => subs.delete(f)), stop: async () => true, undo: async () => ['src/a.js'],
          run: async o => { log.push(['run', o.model, o.mode, o.text, o.sid]); const ev = d => subs.forEach(f => f({ sid: o.sid, ...d }));
            ev({ type: 'todos', todos: [{ content: 'อ่านโค้ด', status: 'completed' }, { content: 'แก้บั๊ก', status: 'in_progress' }] });
            ev({ type: 'tool', id: 't1', name: 'read_file', args: { path: 'src/a.js' } }); ev({ type: 'tool_result', id: 't1', ok: true, preview: '1\tconst x' });
            ev({ type: 'tool', id: 't2', name: 'edit_file', args: { path: 'src/a.js' } }); ev({ type: 'tool_result', id: 't2', ok: true, preview: 'แก้แล้ว' });
            ev({ type: 'usage', usage: { prompt_tokens: 1200, completion_tokens: 80 } }); ev({ type: 'delta', text: 'แก้ src/a.js เรียบร้อย' }); ev({ type: 'done', changed: ['src/a.js'] }); return true; } } }; };
    const { page, errs, calls } = await open('/chat', { init, '/api/keys': { key: 'sk-astra-abc123' }, '/api/chats/append': { chat_id: 55 } });
    await page.fill('#t', 'แก้บั๊กในโปรเจกต์'); await page.press('#t', 'Enter'); await page.waitForTimeout(900);
    const log = await page.evaluate(() => window.__desk.slice()), text = await page.locator('#msgs').innerText(), app = calls.find(c => c.p === '/api/chats/append');
    return [!errs.length || errs.join(' | '), log.some(x => x[0] === 'key' && x[1] === 'sk-astra-abc123') || 'no API key handed to the app', log.some(x => x[0] === 'run' && x[1] === 'sonnet' && x[2] === 'edits') || 'agent not run with model slug + mode: ' + JSON.stringify(log),
      !calls.some(c => c.p === '/api/chat') || 'went through the normal chat instead of the agent', /2 ขั้นตอน/.test(text) && /แก้บั๊ก/.test(text) || 'steps/todos not shown: ' + text.slice(0, 300),
      /ย้อนทั้งรอบ/.test(text) || 'undo button missing', calls.some(c => c.p === '/api/chats/append' && /แก้ src\/a.js เรียบร้อย/.test(c.body)) || 'answer not saved to chat', calls.some(c => c.p === '/api/chats/append' && /แก้บั๊กในโปรเจกต์/.test(c.body)) || 'prompt not saved first',
      log.some(x => x[0] === 'run' && x[4] === 'c55') || 'session not tied to the chat id'];
  }],
  ['desktop app: a weak model (Flash/Uncen) for Agent shows a warning; "use recommended" switches to Sonnet, cancel sends nothing', async () => {
    const init = () => { try { localStorage.setItem('pc', '1'); localStorage.setItem('pcAgent', '1'); localStorage.setItem('pcAgentMode', 'edits'); localStorage.setItem('agTour', '1'); localStorage.setItem('model', '1'); } catch { return; } const subs = new Set(), log = window.__desk = [];
      window.astraDesktop = { notify: async () => false, fs: { linked: async k => k === 'chat' ? { name: 'proj', path: 'C:/proj' } : null }, mcp: { tools: async () => [] }, screen: { state: async () => false },
        agent: { needKey: async () => false, setKey: async () => true, onEvent: f => (subs.add(f), () => subs.delete(f)), stop: async () => true,
          run: async o => { log.push(['run', o.model]); subs.forEach(f => f({ sid: o.sid, rid: o.rid, type: 'delta', text: 'เสร็จ' })); subs.forEach(f => f({ sid: o.sid, rid: o.rid, type: 'done', changed: [] })); return true; } } }; };
    const { page, errs } = await open('/chat', { init, '/api/chats/append': { chat_id: 56 } });
    await page.fill('#t', 'งานแรก'); await page.press('#t', 'Enter'); await page.waitForTimeout(500);
    const warn = await page.locator('.sheet').innerText().catch(() => '');
    await page.click('.sheet [data-w=rec]'); await page.waitForTimeout(700);
    const log1 = await page.evaluate(() => window.__desk.slice()), saved = await page.evaluate(() => localStorage.getItem('model'));
    await page.evaluate(() => localStorage.setItem('model', '1')); await page.goto(page.url()); await page.waitForTimeout(600);
    await page.fill('#t', 'งานสอง'); await page.press('#t', 'Enter'); await page.waitForTimeout(500);
    await page.click('.sheet .x'); await page.waitForTimeout(500);
    const log2 = await page.evaluate(() => window.__desk.slice());
    return [!errs.length || errs.join(' | '), /ไม่เหมาะกับงาน Agent/.test(warn) && /Sonnet/.test(warn) || 'no warning: ' + warn, log1.some(x => x[0] === 'run' && x[1] === 'sonnet') || 'not switched to Sonnet: ' + JSON.stringify(log1),
      saved === '2' || 'picker not switched: ' + saved, !log2.some(x => x[0] === 'run') || 'cancel still ran the agent'];
  }],
  ['desktop app: a model flagged by real Agent stats gets the warning with the reason, even when its name looks strong', async () => {
    const init = () => { try { localStorage.setItem('pc', '1'); localStorage.setItem('pcAgent', '1'); localStorage.setItem('pcAgentMode', 'edits'); localStorage.setItem('agTour', '1'); localStorage.setItem('model', '2'); } catch { return; } const subs = new Set(), log = window.__desk = [];
      window.astraDesktop = { notify: async () => false, fs: { linked: async k => k === 'chat' ? { name: 'proj', path: 'C:/proj' } : null }, mcp: { tools: async () => [] }, screen: { state: async () => false },
        agent: { needKey: async () => false, setKey: async () => true, onEvent: f => (subs.add(f), () => subs.delete(f)), stop: async () => true, run: async o => { log.push(['run', o.model]); subs.forEach(f => f({ sid: o.sid, type: 'done', changed: [] })); return true; } } }; };
    const { page, errs } = await open('/chat', { init, '/api/chats/append': { chat_id: 57 }, '/api/agent/quality': { flagged: [{ model: 'sonnet', n: 40, reason: 'งานสำเร็จแค่ 41%' }] } });
    await page.fill('#t', 'งาน'); await page.press('#t', 'Enter'); await page.waitForTimeout(500);
    const warn = await page.locator('.sheet').innerText().catch(() => '');
    await page.click('.sheet [data-w=mute]'); await page.click('.sheet [data-w=keep]'); await page.waitForTimeout(600);
    await page.fill('#t', 'งานสอง'); await page.press('#t', 'Enter'); await page.waitForTimeout(600);
    const log = await page.evaluate(() => window.__desk.slice()), again = await page.locator('.sheet').count();
    return [!errs.length || errs.join(' | '), /สถิติ 14 วัน[\s\S]*สำเร็จแค่ 41%[\s\S]*40 งาน/.test(warn) || 'no stats reason: ' + warn,
      log.filter(x => x[0] === 'run' && x[1] === 'sonnet').length === 2 || 'keep did not run with the chosen model: ' + JSON.stringify(log), again === 0 || 'warned again after "don\'t warn"'];
  }],
  ['phone: a chat with an agent running on the computer shows progress and lets you approve and type', async () => {
    const remote = { events: [{ type: 'tool', name: 'edit_file', args: { path: 'src/a.js' } }, { type: 'info', text: 'กำลังทำ' }], ask: { id: 3, title: 'ขอรันคำสั่ง', detail: 'npm test', allowAll: true }, running: true, live: true, updated_at: Date.now() };
    const { page, errs, calls } = await open('/chat?id=81', { '/api/chats': [{ id: 81, title: 'งานบนคอม' }], '/api/chats/81': [{ id: 1, role: 'user', content: 'แก้บั๊ก' }], '/api/remote/81': remote, '/api/remote/81/answer': { ok: true }, '/api/remote/81/say': { ok: true } });
    await page.waitForTimeout(900);
    const panel = await page.locator('#rmt').innerText().catch(() => '');
    await page.click('#rmt [data-rv="yes"]'); await page.waitForTimeout(300);
    await page.fill('#rmt .rmt-say input', 'ใช้ yarn'); await page.click('#rmt .rmt-say button'); await page.waitForTimeout(300);
    const ans = calls.find(c => c.p === '/api/remote/81/answer'), say = calls.find(c => c.p === '/api/remote/81/say');
    remote.ask = { id: 4, title: 'คำสั่งยาวมาก', detail: 'xxx\n… ยังมีอีก 900 ตัวอักษร ดูทั้งหมดที่คอม', allowAll: false, cut: true }; await page.evaluate(() => { document.activeElement?.blur(); return remoteWatch(); }); await page.waitForTimeout(400); const cut = [await page.locator('#rmt [data-rv]').evaluateAll(b => b.map(x => x.dataset.rv)), await page.locator('#rmt').innerText()];
    return [!errs.length || errs.join(' | '), /Agent บนคอม/.test(panel) && /แก้ไฟล์/.test(panel) && /src\/a\.js/.test(panel) && /ขอรันคำสั่ง/.test(panel) || 'panel missing: ' + panel, /"v":"yes"/.test(ans?.body || '') || 'answer not sent', /ใช้ yarn/.test(say?.body || '') || 'message not sent', cut[0].join() === 'no' && /ยังมีอีก 900/.test(cut[1]) || 'a cut question can be approved blind: ' + JSON.stringify(cut)];
  }],
  ['desktop app: plugin catalog installs a plugin through the app; the first agent toggle shows the guide', async () => {
    const init = () => { try { localStorage.setItem('pc', '1'); localStorage.setItem('pcAgent', '0'); } catch { return; } const log = window.__desk = [];
      window.astraDesktop = { notify: async () => false, fs: { linked: async k => k === 'chat' ? { name: 'proj', path: 'C:/proj' } : null, link: async () => null }, mcp: { tools: async () => [] }, screen: { state: async () => false },
        agent: { onEvent: () => () => {} }, plugins: { list: async () => [{ name: 'memory', title: 'ความจำถาวร', mcp: ['memory'], commands: [] }], install: async (p, env) => (log.push(['install', p.name, env]), true), remove: async n => (log.push(['remove', n]), true) } }; };
    const { page, errs } = await open('/chat', { init });
    await page.evaluate(() => pluginSheet()); await page.waitForTimeout(500);
    const sheetText = await page.locator('.sheet').innerText();
    await page.click('[data-pin="browser"]'); await page.waitForTimeout(300);
    await page.evaluate(() => pluginSheet()); await page.waitForTimeout(400); await page.click('[data-prm="memory"]'); await page.waitForTimeout(300);
    const log = await page.evaluate(() => window.__desk.slice());
    await page.evaluate(() => pcSheet()); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('#pcag').click()); await page.waitForTimeout(400);
    const tour = await page.locator('.sheet').innerText().catch(() => '');
    return [!errs.length || errs.join(' | '), /Playwright/.test(sheetText) && /ติดตั้งแล้ว/.test(sheetText) || 'catalog not shown: ' + sheetText.slice(0, 200), log.some(x => x[0] === 'install' && x[1] === 'browser') || 'install not called', log.some(x => x[0] === 'remove' && x[1] === 'memory') || 'remove not called', /เริ่มใช้โหมด Agent/.test(tour) || 'guide not shown'];
  }],
  ['desktop app: agent asks with choice buttons, shows output files that open, and schedules tasks', async () => {
    const init = () => { try { localStorage.setItem('pc', '1'); localStorage.setItem('pcAgent', '1'); localStorage.setItem('pcAgentMode', 'edits'); localStorage.setItem('pcAgentStyle', 'work'); localStorage.setItem('agTour', '1'); } catch { return; } const subs = new Set(), log = window.__desk = []; let sched = [];
      window.astraDesktop = { notify: async () => false, fs: { linked: async k => k === 'chat' ? { name: 'งาน', path: 'C:/work' } : null }, mcp: { tools: async () => [] }, screen: { state: async () => false },
        agent: { needKey: async () => false, commands: async () => [], onEvent: f => (subs.add(f), () => subs.delete(f)), stop: async () => true,
          answer: async (sid, id, t) => { log.push(['answer', id, t]); subs.forEach(f => f({ sid, type: 'answered', id, text: t })); window.__ans?.(); return true; },
          open: async (k, p) => (log.push(['open', p]), true), schedules: async () => sched, setSchedules: async l => { sched = l; log.push(['sched', l.length, l[0]?.time]); return true; },
          run: async o => { log.push(['run', o.style]); const ev = d => subs.forEach(f => f({ sid: o.sid, ...d }));
            ev({ type: 'ask', id: 'q1', question: 'ทำรายงานเป็นไฟล์อะไร?', options: ['Excel', 'Word'] });
            await new Promise(r => { window.__ans = r; });
            ev({ type: 'tool', id: 't1', name: 'make_document', args: { path: 'รายงาน.xlsx' } }); ev({ type: 'tool_result', id: 't1', ok: true, preview: 'สร้าง รายงาน.xlsx แล้ว' });
            ev({ type: 'delta', text: 'ทำรายงานเสร็จแล้ว' }); ev({ type: 'done', changed: ['รายงาน.xlsx'], outputs: ['รายงาน.xlsx'] }); return true; } } }; };
    const { page, errs } = await open('/chat', { init, '/api/chats/append': { chat_id: 66 } });
    await page.fill('#t', 'สรุปยอดขาย'); await page.press('#t', 'Enter'); await page.waitForTimeout(700);
    const askText = await page.locator('.agask').innerText().catch(() => '');
    await page.click('[data-agans="Excel"]'); await page.waitForTimeout(700);
    await page.click('[data-agopen="รายงาน.xlsx"]'); await page.waitForTimeout(200);
    await page.evaluate(() => scheduleSheet()); await page.waitForTimeout(400);
    await page.fill('#stx', 'สรุปยอดขายเมื่อวานเป็น Word'); await page.fill('#stm', '07:30'); await page.click('#sadd'); await page.waitForTimeout(400);
    const log = await page.evaluate(() => window.__desk.slice());
    return [!errs.length || errs.join(' | '), /ทำรายงานเป็นไฟล์อะไร/.test(askText) || 'ask not shown', log.some(x => x[0] === 'answer' && x[2] === 'Excel') || 'answer not sent', log.some(x => x[0] === 'open' && x[1] === 'รายงาน.xlsx') || 'output not opened', log.some(x => x[0] === 'run' && x[1] === 'work') || 'work style not passed', log.some(x => x[0] === 'sched' && x[2] === '07:30') || 'schedule not saved: ' + JSON.stringify(log)];
  }],
  ['desktop app: the agent "or type your answer" box can be typed into and sent, even while other agent events keep arriving', async () => {
    const init = () => { try { localStorage.setItem('pc', '1'); localStorage.setItem('pcAgent', '1'); localStorage.setItem('pcAgentMode', 'edits'); localStorage.setItem('agTour', '1'); } catch { return; } const subs = new Set(), log = window.__desk = [];
      window.astraDesktop = { notify: async () => false, fs: { linked: async k => k === 'chat' ? { name: 'งาน', path: 'C:/work' } : null }, mcp: { tools: async () => [] }, screen: { state: async () => false },
        agent: { needKey: async () => false, commands: async () => [], onEvent: f => (subs.add(f), () => subs.delete(f)), stop: async () => true,
          answer: async (sid, id, t) => { log.push(['answer', id, t]); subs.forEach(f => f({ sid, type: 'answered', id, text: t })); window.__ans?.(); return true; },
          run: async o => { const ev = d => subs.forEach(f => f({ sid: o.sid, ...d }));
            ev({ type: 'tool', id: 't1', name: 'ask_user', args: { question: 'โดเมนอะไร' } });
            ev({ type: 'ask', id: 'q1', question: 'ขอชื่อโดเมนที่จะใช้กับเว็บ', options: [] });
            const iv = setInterval(() => ev({ type: 'cost', charge: 0.01, pct: 0.02 }), 250); // งานอื่นยังส่งความคืบหน้าเข้ามาระหว่างรอคำตอบ
            await new Promise(r => { window.__ans = r; }); clearInterval(iv);
            ev({ type: 'tool_result', id: 't1', ok: true }); ev({ type: 'delta', text: 'รับทราบ' }); ev({ type: 'done', changed: [], outputs: [] }); return true; } } }; };
    const { page, errs } = await open('/chat', { init, '/api/chats/append': { chat_id: 67 } });
    await page.fill('#t', 'ติดตั้งเว็บบน VPS'); await page.press('#t', 'Enter'); await page.waitForTimeout(700);
    await page.click('.agask input'); await page.keyboard.type('panel.example.com Ubuntu 24.04', { delay: 40 });
    const typed = await page.locator('.agask input').inputValue().catch(() => '');
    await page.click('.agask form button'); await page.waitForTimeout(500);
    const log = await page.evaluate(() => window.__desk.slice());
    return [!errs.length || errs.join(' | '), typed === 'panel.example.com Ubuntu 24.04' || 'typed text lost: "' + typed + '"', log.some(x => x[0] === 'answer' && x[2] === 'panel.example.com Ubuntu 24.04') || 'answer not sent: ' + JSON.stringify(log)];
  }],
  ['phone: new sidebar switches to Code projects; the account menu and settings keep plans, top-up, API, desktop app, pricing and support', async () => {
    const { page, errs } = await open('/chat', { '/api/projects': [{ id: 7, name: 'โปรเจกต์ทดสอบ', updated_at: Date.now(), files: 3, shared: 0 }] });
    await page.click('#menu'); await page.waitForTimeout(200);
    await page.click('[data-mode=code]'); await page.waitForTimeout(800); // Code เปิดในหน้าเดียวกัน แถบข้างปิดเอง
    await page.click('#cmain [data-side]'); await page.waitForTimeout(300);
    const proj = await page.locator('#plist a[href="/code?p=7"]').count();
    await page.click('[data-mode=chat]'); await page.waitForTimeout(300); await page.click('#menu'); await page.waitForTimeout(200); await page.click('#acct'); await page.waitForTimeout(300);
    const menu = await page.locator('.v-open').innerText().catch(() => '');
    await page.click('.v-open [data-v=settings]'); await page.waitForTimeout(300);
    const hrefs = await page.$$eval('.sheet-bg a.opt', as => as.map(a => a.getAttribute('href')));
    const need = ['/plans', '/plans?topup=1', '/account', '/developers', '/#download', '/support', '/pricing'].filter(h => !hrefs.includes(h));
    return [!errs.length || errs.join(' | '), proj === 1 || 'project not listed in the Code tab', /ออกจากระบบ/.test(menu) && /เติมเงิน/.test(menu) || 'account menu incomplete: ' + menu.replace(/\s+/g, ' '), !need.length || 'settings missing ' + need.join(', ')];
  }],
  ['bookmark from the chat menu; Spaces hold chats outside the list and start chats in a space', async () => {
    const { page, errs, calls } = await open('/chat?id=81', { '/api/chats': [{ id: 81, title: 'แชตหนึ่ง' }, { id: 82, title: 'แชตสอง' }, { id: 83, title: 'แชตในสเปซ', folder_id: 9 }], '/api/folders': [{ id: 9, name: 'งานร้าน' }], '/api/chats/81': [{ id: 5, role: 'assistant', content: 'ok', model: 'Flash' }] });
    const answerStar = await page.locator('#msgs [data-star]').count(), spaceChatInList = await page.locator('#list [data-chat="83"]').count();
    await page.evaluate(() => document.querySelector('[data-cmenu="82"]').click()); await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('.sheet-bg [data-v=pin]').click()); await page.waitForTimeout(400);
    const on = calls.find(c => c.m === 'PUT' && c.p === '/api/chats/82' && /"pinned":1/.test(c.body));
    await page.evaluate(() => document.querySelector('#spc').click()); await page.waitForTimeout(500);
    const spaces = await page.locator('#vlib').innerText().catch(() => ''), inside = await page.locator('#vlib [data-f="9"] [data-chat="83"]').count();
    await page.click('#vlib [data-fnew="9"]'); await page.waitForTimeout(500); const shut = await page.locator('#vlib').count();
    const banner = await page.locator('#msgs .empty').innerText().catch(() => '');
    await page.fill('#t', 'สวัสดี'); await page.evaluate(() => document.querySelector('#go').click()); await page.waitForTimeout(500);
    const sent = calls.find(c => c.m === 'POST' && c.p === '/api/chat');
    return [!errs.length || errs.join(' | '), answerStar === 0 || 'star still under answers', spaceChatInList === 0 || 'space chat shown in the Chats list', !!on || 'no PUT pinned 1 from the chat menu',
      /งานร้าน/.test(spaces) || 'space not listed', inside === 1 || 'space chat not inside the space', shut === 0 || 'the library stays open over the new chat', /งานร้าน/.test(banner) || 'no "new chat in space" note', /"folder_id":9/.test(sent?.body || '') || 'new chat not sent with folder_id 9'];
  }],
  ['the + next to Chats starts a new chat', async () => {
    const { page, errs } = await open('/chat?id=81', { '/api/chats': [{ id: 81, title: 'แชตหนึ่ง' }], '/api/chats/81': [{ id: 5, role: 'user', content: 'hi' }] });
    await page.evaluate(() => document.querySelector('#newc').click()); await page.waitForTimeout(500);
    return [!errs.length || errs.join(' | '), new URL(page.url()).search === '' || 'still on the old chat: ' + page.url(), await page.locator('#msgs .empty').count() === 1 || 'empty chat not shown'];
  }],
  ['every page has the side list: sections, account menu and settings work outside the chat page too', async () => {
    const { page, errs } = await open('/arena', { '/api/chats': [{ id: 91, title: 'แชตล่าสุด', pinned: 1 }] }); // บัญชี แพลน ช่วยเหลือ ใช้แถบหัว 4.0 แทนแถบข้าง
    await page.waitForTimeout(300);
    await page.click('.v-menub'); await page.waitForTimeout(300); const links = await page.$$eval('.v-side a', as => as.map(a => a.getAttribute('href'))), miss = ['/chat', '/code', '/dex', '/account', '/plans', '/plans?topup=1', '/sites', '/arena', '/developers', '/pricing'].filter(h => !links.includes(h)), here = await page.locator('.v-side a[aria-current=page]').innerText().catch(() => '');
    await page.click('.nav [data-acct]'); await page.waitForTimeout(300);
    const menu = await page.locator('.v-open').innerText().catch(() => '');
    await page.click('.v-open [data-v=settings]'); await page.waitForTimeout(300);
    const hrefs = await page.$$eval('.sheet-bg a.opt', as => as.map(a => a.getAttribute('href')));
    const need = ['/plans?topup=1', '/developers', '/support', '/pricing', '/chat?open=bin', '/blog', '/status'].filter(h => !hrefs.includes(h));
    return [!errs.length || errs.join(' | '), !miss.length || 'side list misses ' + miss, /Arena/.test(here) || 'this page is not marked: ' + here, /Log out|ออกจากระบบ/.test(menu) || 'account menu missing', !need.length || 'settings missing ' + need.join(', ')];
  }],
  ['home: guests log in or sign up right on the home page; logged-in users still see Open Chat', async () => {
    const g = await open('/', { '/api/me': null });
    const form = await g.page.locator('#homeAuth form input[name=email]').count();
    await g.page.evaluate(() => document.querySelector('#homeAuth [data-m=register]').click()); await g.page.waitForTimeout(150);
    const reg = await g.page.locator('#homeAuth input[autocomplete=new-password]').count();
    await g.page.fill('#homeAuth input[name=email]', 'a@b.co'); await g.page.fill('#homeAuth input[name=password]', 'longpassword1');
    await g.page.evaluate(() => document.querySelector('#homeAuth form').requestSubmit()); await g.page.waitForTimeout(200);
    const early = g.calls.some(c => c.m === 'POST' && c.p === '/api/auth' && /"action":"register"/.test(c.body)); // ยังไม่ติ๊กยอมรับข้อตกลง = ส่งไม่ได้
    await g.page.check('#homeAuth #agree');
    await g.page.evaluate(() => document.querySelector('#homeAuth form').requestSubmit()); await g.page.waitForTimeout(300);
    const sent = g.calls.find(c => c.m === 'POST' && c.p === '/api/auth' && /"action":"register"/.test(c.body));
    const u = await open('/');
    const cta = await u.page.locator('.v-hero a#hOpen[href="/chat"]').count(), noForm = await u.page.locator('#homeAuth').count();
    return [!g.errs.length || g.errs.join(' | '), form === 1 || 'no login form on home', reg === 1 || 'sign up tab does not switch', !early || 'signed up without accepting the terms', !!sent || 'sign up did not call /api/auth', cta === 1 && noForm === 0 || 'logged-in home changed'];
  }],
  ['renew strip: an expired plan shows Renew plan with a close button; closing hides it and it stays hidden after reload', async () => {
    const me = { ...ME(0), renew: { plan_id: 3, name: 'Max', exp: Date.now() - 864e5, lapsed: true, code: 'RENEWTEST', pct: 10 } };
    const { page, errs } = await open('/chat', { '/api/me': me }); await page.waitForTimeout(400);
    const strip = page.locator('.ann-dock .ann', { hasText: 'Renew plan' }), shown = await strip.count();
    await strip.locator('button[aria-label="Close"]').click().catch(() => {}); await page.waitForTimeout(100); const gone = await strip.count();
    await page.reload(); await page.waitForTimeout(500); const again = await page.locator('.ann-dock .ann', { hasText: 'Renew plan' }).count();
    return [!errs.length || errs.join(' | '), shown === 1 || 'renew strip not shown', gone === 0 || 'close did not hide it', again === 0 || 'shown again after reload'];
  }],
  ['whats new (V1): a map of the new layout shows once to a signed-in user; Next, Back, arrow keys and Escape work, on a phone and on a computer; a guest never sees it', async () => {
    const { page, errs } = await open('/chat', { whatsNew: 1 }); const D = 'dialog.v-news', head = () => page.locator(D + ' h2').textContent(), at = () => page.locator(D + ' .v-map').getAttribute('data-at'); await page.locator(D).waitFor({ timeout: 5000 });
    const first = await head(), back0 = await page.locator(D + ' [data-nb]').isVisible(); await page.keyboard.press('ArrowRight'); const k1 = await at(); await page.click(D + ' [data-nn]'); const k2 = await at(); await page.click(D + ' [data-nb]'); const k3 = await at(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); const last = await page.locator(D + ' [data-nn]').textContent();
    await page.click(D + ' [data-nn]'); await page.waitForTimeout(150); const gone = await page.locator(D).count(), seen = await page.evaluate(() => localStorage.getItem('kyberWhatsNew')); await page.reload(); await page.waitForTimeout(700); const again = await page.locator(D).count();
    const m = await open('/chat', { whatsNew: 1 }); await m.page.locator(D).waitFor({ timeout: 5000 }); const wide = await open('/pricing', { whatsNew: 1 }); await wide.page.setViewportSize({ width: 1280, height: 800 }); await wide.page.reload(); await wide.page.locator(D).waitFor({ timeout: 5000 }); const pc = await wide.page.locator(D + ' .v-map.ph').count(); await m.page.keyboard.press('ArrowRight'); await m.page.waitForTimeout(600); const box = await m.page.locator(D).boundingBox(), side = await m.page.locator(D + ' .m-side').boundingBox(); await m.page.keyboard.press('Escape'); await m.page.waitForTimeout(150); const esc = await m.page.locator(D).count(), mseen = await m.page.evaluate(() => localStorage.getItem('kyberWhatsNew'));
    const g = await open('/', { '/api/me': null, whatsNew: 1 }); await g.page.waitForTimeout(700); const guest = await g.page.locator('dialog').count();
    return [!errs.length || errs.join(' | '), first === 'Kyber V1' || 'starts with ' + first, !back0 || 'Back shows on the first step', k1 + k2 + k3 === '121' || 'steps: ' + [k1, k2, k3], /^(Start|เริ่มใช้)$/.test(last) || 'last button reads ' + last, gone === 0 && seen === 'v1' || 'closing did not mark it seen: ' + seen, again === 0 || 'shown again after reload', pc === 0 || 'a computer gets the phone map', box.x >= 0 && box.x + box.width <= 400 && side.x > box.x || 'phone: ' + JSON.stringify([box, side]), esc === 0 && mseen === 'v1' || 'Escape does not close it for good', guest === 0 || 'shown to a guest'];
  }],
  ['whats new (5.0 look, OpenDex): shows once to a signed-in user, steps with Next/Back/arrow keys, the last button opens OpenDex and marks it seen', async () => {
    const { page, errs } = await open('/chat', { whatsNew: 1, init: V4 }); await page.waitForTimeout(300);
    const shown = await page.locator('dialog.wn[open]').count(), slides = await page.locator('dialog.wn .wn-slide').count();
    await page.keyboard.press('ArrowRight'); const second = await page.locator('dialog.wn .wn-slide:not([hidden]) h3').textContent();
    await page.click('dialog.wn [data-wn-back]'); const first = await page.locator('dialog.wn .wn-slide:not([hidden]) h3').textContent();
    for (let i = 1; i < slides; i++) await page.click('dialog.wn [data-wn-next]');
    const pre = [...errs], last = await page.locator('dialog.wn [data-wn-next]').textContent(), imgs = await page.locator('dialog.wn .wn-shot img').count();
    await Promise.all([page.waitForURL(/\/dex$/, { timeout: 5000 }).catch(() => {}), page.click('dialog.wn [data-wn-next]')]); await page.waitForTimeout(300);
    const onDex = /\/dex$/.test(page.url()), gone = await page.locator('dialog.wn').count(), seen = await page.evaluate(() => localStorage.getItem('kyberWhatsNew'));
    await page.reload(); await page.waitForTimeout(400); const again = await page.locator('dialog.wn').count();
    const g = await open('/', { '/api/me': null, whatsNew: 1 }); await g.page.waitForTimeout(300); const guest = await g.page.locator('dialog.wn').count();
    return [!pre.length || pre.join(' | '), shown === 1 || 'dialog not shown', slides === 4 || 'expected 4 slides, got ' + slides, /team work/i.test(second) || 'arrow key did not move to slide 2: ' + second, /OpenDex/.test(first) || 'Back did not return to slide 1', imgs === 4 || 'expected 4 screenshots, got ' + imgs,
      last === 'Open OpenDex' || 'last button reads ' + last, onDex || 'last button did not open /dex: ' + page.url(), gone === 0 && seen === '4.1-opendex' || 'closing did not mark it seen', again === 0 || 'shown again after reload', guest === 0 || 'shown to a guest'];
  }],
  ['chat tools: a file the AI made shows a download button; run_python runs in the browser and sends the output back', async () => {
    const b64 = s => Buffer.from(s, 'utf8').toString('base64');
    let n = 0;
    const { page, errs, calls } = await open('/chat', { chat: () => (++n === 1
      ? [{ chat_id: 7 }, { t: 'ไฟล์พร้อมแล้ว' }, { t: '\n\n[[dl:price.csv|' + b64('item,price\nA,10') + ']]\n' }, { t: '\n\n[[py:' + b64('print(2+2)') + ']]\n' }, { done: true, pct4h: 1, pctWeek: 1, mid: 5 }]
      : [{ chat_id: 7 }, { t: 'ได้ 4' }, { done: true, pct4h: 1, pctWeek: 1, mid: 6 }]) });
    await page.fill('#t', 'ทำไฟล์'); await page.evaluate(() => document.querySelector('#go').click()); await page.waitForTimeout(1500);
    const card = await page.locator('.dl-card').innerText().catch(() => '');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.evaluate(() => document.querySelector('.dl-card')?.click())]);
    await page.waitForTimeout(3000); const toastT = await page.locator('.toast').allInnerTexts().catch(() => []); const dlAttr = await page.locator('.dl-card').getAttribute('data-dl').catch(() => null);
    const back = calls.filter(c => c.m === 'POST' && c.p === '/api/chat').map(c => JSON.parse(c.body).text || '');
    return [!errs.length || errs.join(' | '), /price\.csv/.test(card) || 'no download card', dl?.suggestedFilename() === 'price.csv' || 'download did not start ' + JSON.stringify({ toastT, dlAttr, name: dl?.suggestedFilename() }), back.length === 2 && back[1].startsWith('[ผลรัน Python]') || 'python output not sent back: ' + JSON.stringify(back)];
  }],
  ['chat tools: Python gets the attached zip itself; the zip it writes has a download button that stays after a reload, and the AI is told what is inside', async () => {
    const b64 = x => Buffer.from(x, 'utf8').toString('base64'), OLD = '0123456789abcdef', NEW = 'fedcba9876543210', end = mid => ({ done: true, pct4h: 1, pctWeek: 1, mid }); let n = 0, extraMsgs = [];
    const msgs = [{ id: 1, role: 'user', content: `แก้โปรเจกต์\n\n[[file:proj.zip]]\n[zip: 1 ไฟล์ข้อความ] [[zipref:${OLD}]]\nรายชื่อไฟล์ (AI เปิดอ่านเองได้):\nmain.py · 5 ตัวอักษร\n[[/file]]\n\n[[file:งบ.xlsx]]\n--- ชีต ยอดขาย ---\na,b\n1,2\n--- ชีต Sheet2 ---\nc\n[[/file]]` }, { id: 2, role: 'assistant', content: 'ครับ' }];
    const { page, errs, calls } = await open('/chat?id=7', { '/api/chats': [{ id: 7, title: 'x' }], '/api/chats/7': () => [...msgs, ...extraMsgs], '/api/zipref': { id: NEW }, '/api/py/run': { out: 'done\n', code: 0, imgs: [], outs: [{ name: 'new.zip', b64: b64('PK new archive') }] },
      chat: () => ++n === 1 ? [{ chat_id: 7 }, { t: `แก้ให้ครับ\n\n[[py:${b64("import zipfile\nz = zipfile.ZipFile('/data/proj.zip')")}]]\n` }, end(5)] : [{ chat_id: 7 }, { t: 'เสร็จแล้ว' }, end(6)] });
    await page.route('**/api/zipref/*/raw', r => r.fulfill({ status: 200, contentType: 'application/zip', body: 'PK new archive' }));
    await page.evaluate(() => { loading.jszip = Promise.resolve(); window.JSZip = { loadAsync: async () => ({ files: { 'main.py': { name: 'main.py', async: async () => 'x = 2' } } }) }; }); // ไลบรารีจริงอยู่บน CDN
    await page.fill('#t', 'แก้ไฟล์ใน zip'); await page.evaluate(() => document.querySelector('#go').click()); await page.waitForTimeout(2500);
    const run = JSON.parse(calls.find(c => c.p === '/api/py/run')?.body || '{"files":[]}').files, keep = calls.find(c => c.p === '/api/zipref' && c.m === 'POST')?.body || '', back = calls.filter(c => c.m === 'POST' && c.p === '/api/chat').map(c => JSON.parse(c.body))[1] || {};
    const get = async () => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 4000 }).catch(() => null), page.locator('[data-ref]').last().click({ timeout: 3000 }).catch(() => {})]); return dl?.suggestedFilename(); }, now = await get();
    extraMsgs = [{ id: 3, role: 'user', content: 'แก้ไฟล์ใน zip' }, { id: 4, role: 'assistant', content: 'ครับ' }, { id: 5, role: 'user', content: `${back.text}\n\n[[file:${back.files?.[0]?.name}]]\n${back.files?.[0]?.text}\n[[/file]]` }, { id: 6, role: 'assistant', content: 'เสร็จแล้ว' }];
    await page.reload(); await page.waitForTimeout(900); await page.route('**/api/zipref/*/raw', r => r.fulfill({ status: 200, contentType: 'application/zip', body: 'PK new archive' })); const card = await page.locator('.pcres [data-ref]').innerText().catch(() => ''), shown = await page.locator('.pcres').innerText().catch(() => ''), later = await get();
    const base = await page.evaluate(() => { const u = chat.msgs.filter(m => m.role === 'user'), F = '```'; return ['a/main.py', 'report.txt', 'main.py'].map((p, k) => { chat.msgs = [u[0], { ...u.at(-1), content: u.at(-1).content.replace(/\nmain\.py/, k < 2 ? '\nreport.txt' : '\nmain.py') }, { role: 'assistant', content: `${F}py file=${p}\nx\n${F}` }]; return baseZip(2)?.ref; }); }); // zip ของ Python เป็นฐานเฉพาะเมื่อมีไฟล์ที่แก้
    return [!errs.length || errs.join(' | '), run.find(f => f.path === '/data/proj.zip')?.zip === OLD || 'the archive was not sent by id: ' + JSON.stringify(run).slice(0, 300), run.some(f => f.path === '/data/งบ__ยอดขาย.csv' && f.content === 'a,b\n1,2') || 'the sheets are not CSV files: ' + run.map(f => f.path), keep.includes('main.py') || 'the new archive was not kept with its files',
      /^\[ผลรัน Python\]/.test(back.text) && /download button for new\.zip/.test(back.text) || 'result text: ' + back.text, back.files?.[0]?.name === 'new.zip' && back.files[0].text.includes(`[[zipref:${NEW}]]\nmain.py`) || 'the AI does not get the new archive: ' + JSON.stringify(back.files), now === 'new.zip' || 'no download right away: ' + now, /new\.zip/.test(card) || 'no card after a reload', !/\[\[file:|\[\[zipref:/.test(shown) || 'raw markers are shown: ' + shown.slice(0, 200), later === 'new.zip' || 'no download after a reload: ' + later, base.join() === [OLD, NEW, NEW].join() || 'changed files are merged into the wrong archive: ' + base];
  }],
  ['chat tools: when the cloud cannot take the files, Python runs in the browser with the real bytes of the archive', async () => {
    const b64 = x => Buffer.from(x, 'utf8').toString('base64'), OLD = '0123456789abcdef'; let n = 0, raw = 0;
    const { page, errs, calls } = await open('/chat?id=7', { '/api/chats': [{ id: 7, title: 'x' }], '/api/chats/7': [{ id: 1, role: 'user', content: `ดู\n\n[[file:proj.zip]]\n[zip: 1 ไฟล์ข้อความ] [[zipref:${OLD}]]\nmain.py\n[[/file]]` }, { id: 2, role: 'assistant', content: 'ครับ' }], '/api/py/run': { _status: 413, error: 'x' }, '/api/zipref': { _status: 501, error: 'R2' },
      chat: () => ++n < 3 ? [{ chat_id: 7 }, { t: `[[py:${b64(n === 1 ? "open('/data/proj.zip','rb')" : 'print(1)')}]]\n` }, { done: true, pct4h: 1, pctWeek: 1, mid: 4 + n }] : [{ chat_id: 7 }, { t: 'เสร็จ' }, { done: true, pct4h: 1, pctWeek: 1, mid: 9 }] });
    await page.route('**/api/zipref/*/raw', r => { raw++; return r.fulfill({ status: 200, contentType: 'application/zip', body: Buffer.from([80, 75, 3, 4, 255, 0, 200]) }); });
    await page.route('**/pyworker.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: "onmessage = e => { const f = e.data.files.find(x => x.path === '/data/proj.zip'); postMessage({ out: f ? 'bytes ' + [...f.content].join() : 'no archive' }); if (f) postMessage({ outFile: { name: 'r.pdf', bytes: new Uint8Array([1, 2]) } }); postMessage({ done: true }); };" }));
    await page.fill('#t', 'เปิดไฟล์'); await page.evaluate(() => document.querySelector('#go').click()); await page.waitForTimeout(3000);
    const back = calls.filter(c => c.m === 'POST' && c.p === '/api/chat').map(c => JSON.parse(c.body).text || '');
    return [!errs.length || errs.join(' | '), /bytes 80,75,3,4,255,0,200/.test(back[1]) || 'the archive is damaged: ' + back[1], /Could not keep r\.pdf: the user does not have it/.test(back[1]) || 'the AI is not told that the file was lost: ' + back[1], /no archive/.test(back[2]) || 'code that does not need the archive downloads it: ' + back[2], raw === 1 || 'downloaded ' + raw + ' times'];
  }],
  ['a tool the AI made: its card comes up while the answer is typed, one card for several tries, turning it on and trying it are one tap each', async () => {
    const { st, api } = toolMock([[7, { title: 'ค่าส่ง <img src=x onerror=alert(1)>', shown: 2, last: 2, tested: [{ in: { kg: 1, zone: 'BKK', cod: true }, state: 'ok', got: '{"baht":35}' }] }]]), { page, errs, calls } = await open('/chat', { init: STREAM, ...api }), out = []; page.setDefaultTimeout(5000);
    await page.fill('#t', 'ทำเครื่องมือคิดค่าส่ง'); await page.click('#go'); await page.waitForFunction(() => __s.length === 1); await page.evaluate(() => { __s[0].send({ chat_id: 7 }); __s[0].send({ t: '\n\n[[tool:7|1|ค่าส่ง]]\n' }); __s[0].send({ t: '\n\n[[tool:7|2|ค่าส่ง <img src=x onerror=alert(1)>]]\nทำให้แล้ว [[to' }); });
    const card = page.locator('.myt'); await card.locator('.btn.blue').waitFor(); const live = await page.locator('.msg.ai').last().innerText(); if (/\[\[/.test(live)) out.push('raw marker while typing: ' + live.slice(0, 120)); if (await card.count() !== 1) out.push(await card.count() + ' cards');
    await page.evaluate(() => { __s[0].send({ t: 'ol:7' }); __s[0].send({ done: true, mid: 21, pct4h: 1, pctWeek: 1 }); __s[0].end(); }); await page.waitForTimeout(300); const text = await card.innerText();
    for (const x of ['ค่าส่ง <img src=x onerror=alert(1)>', 'kg 1 · zone BKK · cod', 'baht 35', 'ทำงานในกล่องปิด ไม่ออกเน็ต']) if (!text.includes(x)) out.push('missing ' + x + ' in ' + text); if (await card.locator('img').count()) out.push('the title became HTML');
    if (st.sent.length) out.push('sent before a tap: ' + JSON.stringify(st.sent)); await card.locator('.btn.blue').click(); await card.locator('[data-myd=ask]').waitFor(); if (JSON.stringify(st.sent) !== '[["use 7",{"ver":2}]]') out.push('sent ' + JSON.stringify(st.sent)); if (!/เรียกเองได้ในทุกแชต/.test(await card.innerText())) out.push('it does not say that the tool is on');
    await card.locator('[data-myd=ask]').click(); await page.waitForFunction(() => __s.length === 2); const b = await page.evaluate(() => __s[1].b); if (!/^ลองใช้เครื่องมือ ค่าส่ง/.test(b.message || b.text || '')) out.push('asked: ' + JSON.stringify(b).slice(0, 200));
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['a tool with a key: the typed key survives a redraw, a failed try is explained, a second tap turns it on anyway, and the key leaves the page', async () => {
    const { st, api } = toolMock([[8, { hosts: ['api.shop.dev'], keys: [{ name: 'SHOP_KEY', about: 'ตั้งค่าร้าน', set: false }], tested: [{ in: { kg: 1 }, state: 'skip', why: 'the user has not entered SHOP_KEY yet' }] }]], { keyFail: '401 <b>no</b>' });
    const { page, errs } = await open('/chat?id=7', { ...api, '/api/chats/7': [{ id: 1, role: 'user', content: 'ทำเครื่องมือ' }, { id: 2, role: 'assistant', model: 'Flash', content: '[[tool:8|1|ร้าน]]\nใส่คีย์ที่การ์ด' }], '/api/chats': [{ id: 7, title: 'ทำเครื่องมือ' }] }), out = []; page.setDefaultTimeout(5000);
    const card = page.locator('.myt'), key = card.locator('input[name=SHOP_KEY]'); await key.waitFor(); if (!/ต่อเน็ตได้เฉพาะ api\.shop\.dev/.test((await card.innerText()).replace(/\s+/g, ' '))) out.push('the host is not named');
    await card.locator('.btn.blue').click(); await page.waitForTimeout(200); if (st.sent.length) out.push('sent without a key'); if (await page.evaluate(() => document.activeElement?.name) !== 'SHOP_KEY') out.push('the empty key box is not focused');
    await key.fill('sk-12345'); await page.evaluate(() => renderAll()); await key.waitFor(); if (await key.inputValue() !== 'sk-12345') out.push('the typed key is lost when the chat is drawn again');
    await card.locator('.btn.blue').click(); await card.locator('.myt-no').waitFor(); const no = await card.locator('.myt-no').innerText(); if (!no.includes('401 <b>no</b>')) out.push('note: ' + no); if (JSON.stringify(st.sent) !== '[["keys 8",{"ver":1,"keys":{"SHOP_KEY":"sk-12345"}}]]') out.push('sent ' + JSON.stringify(st.sent)); if (await key.inputValue()) out.push('the saved key is still on the page');
    await card.locator('.btn.blue').click(); await card.locator('[data-myd=ask]').waitFor(); if (st.sent.at(-1)[0] !== 'use 8') out.push('second tap: ' + JSON.stringify(st.sent.at(-1)));
    if (await page.evaluate(() => document.documentElement.innerHTML.includes('sk-12345'))) out.push('the key is in the page'); return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['my tools page: ask for a tool, switch, try, edit with the reason of a refusal, versions, ask before each run, saved data, delete after a second tap', async () => {
    const { st, api } = toolMock([[7, { title: 'ค่าส่ง', status: 'on', ver: 1, runs: 3, last_run: 1.79e12, last: 2, data: [{ key: 'last', value: { a: 1 }, updated_at: 1.79e12 }] }], [8, { title: 'แจ้งทีม', writes: true, hosts: ['chat.shop.dev'], keys: [{ name: 'BOT', about: '', set: false }] }]]);
    const { page, errs, calls } = await open('/chat', { ...api, init: () => { try { localStorage.setItem('lang', 'en'); } catch { /* */ } } }), out = [], last = () => JSON.stringify(st.sent.at(-1)); page.setDefaultTimeout(5000);
    const small = async () => { const l = await page.evaluate(() => [...document.querySelectorAll('.myt-ui :is(button, select, .tg, input:not([type=checkbox]))')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => (b.textContent || b.name).trim().slice(0, 30)).join()); if (l) out.push('hard to tap: ' + l); };
    await page.evaluate(() => settingsSheet()); await page.click('.sheet-bg [data-k=tools]'); const ui = page.locator('.myt-ui'); await ui.locator('.myt-r').first().waitFor(); const text = await ui.innerText(); for (const x of ['Which tool should the AI have?', 'Used 3 times', 'Not turned on yet', '2 of 20']) if (!text.includes(x) && !(x === 'Used 3 times' && /A new version is waiting/.test(text))) out.push('missing ' + x + ' in ' + text); await small();
    await ui.locator('.myt-r[data-id="7"] .tg').click(); await page.waitForTimeout(250); if (last() !== '["PATCH 7",{"on":false}]') out.push('switch: ' + last());
    await ui.locator('.myt-r[data-id="8"] .tg').click(); await ui.locator('input[name=BOT]').waitFor(); if (await page.evaluate(() => document.activeElement?.name) !== 'BOT') out.push('turning on without a key does not lead to the key'); if (!/Enter the key first: BOT/.test(await page.locator('.toast').last().innerText())) out.push('toast: ' + await page.locator('.toast').last().innerText()); await small();
    await ui.locator('.myt-ask1').click(); await page.waitForTimeout(250); if (last() !== '["PATCH 8",{"ask":false}]') out.push('ask: ' + last());
    await ui.locator('[data-y=list]').click(); await ui.locator('.myt-r[data-id="7"] > button').click(); await ui.locator('[data-part=run] input[name=kg]').waitFor(); if (await ui.locator('input[name=kg]').inputValue() !== '1') out.push('the try form is not filled from the example');
    await ui.locator('[data-part=run] .btn').click(); await ui.locator('.myt-out pre').first().waitFor(); const ran = await ui.locator('.myt-out').innerText(); if (!/<b>1<\/b>/.test(ran) || !/1\.4 s · 2 web requests/.test(ran) || last() !== '["run 7",{"ver":1,"input":{"kg":"1"}}]') out.push('run: ' + ran + last());
    await ui.locator('input[name=kg]').fill('0'); await ui.locator('[data-part=run] .btn').click(); await ui.locator('.myt-out .myt-no').waitFor(); if (!/มากกว่า 0/.test(await ui.locator('.myt-out .myt-no').innerText())) out.push('the reason of a failed run is not shown');
    await ui.locator('[data-y=deldata]').click(); await page.waitForFunction(() => !document.querySelector('.myt-d')); if (last() !== '["data 7",{"key":"last"}]') out.push('data: ' + last());
    st.refuse = 'Test 1 failed:\nexpected 35'; await ui.locator('[data-y=edit]').click(); await ui.locator('.myt-code textarea').fill('export const x = 1'); await ui.locator('.myt-code .btn.blue').click(); await ui.locator('.myt-code .myt-no:not([hidden])').waitFor(); if (await ui.locator('.myt-code .myt-no').innerText() !== st.refuse || await ui.locator('.myt-code textarea').inputValue() !== 'export const x = 1') out.push('a refused edit loses the text or the reason'); await small(); st.refuse = ''; await ui.locator('[data-y=noedit]').click();
    await ui.locator('[data-y=ver]').selectOption('2'); await page.waitForFunction(() => document.querySelector('.myt-ui [data-y=ver]')?.value === '2'); await page.waitForTimeout(150); if (!calls.some(c => c.p === '/api/tools/7' && c.m === 'GET')) out.push('the version is not loaded');
    await ui.locator('[data-y=sure]').click(); if (st.sent.some(x => x[0] === 'DELETE 7')) out.push('deleted on the first tap'); await ui.locator('[data-y=del]').click(); await ui.locator('.myt-ask').waitFor(); if (last() !== '["DELETE 7",{}]' || await ui.locator('.myt-r').count() !== 1) out.push('delete: ' + last());
    const wide = await page.evaluate(() => { const b = document.querySelector('.sheet-b'); return b.scrollWidth - b.clientWidth; }); if (wide > 0) out.push('wider than the screen by ' + wide);
    await ui.locator('[data-y=idea]').nth(1).click(); await ui.locator('.myt-ask .btn.blue').click(); await page.waitForFunction(() => !document.querySelector('.sheet-bg')); const t = await page.locator('#t').inputValue(); if (!/^Make a tool for you to use: Take an npm package name/.test(t)) out.push('composer: ' + t); if (calls.some(c => c.p === '/api/chat')) out.push('sent without a tap');
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['my tools page when tools cannot be made: it says so, and the code page saves a tool written by hand', async () => {
    const { st, api } = toolMock([], { on: false }), { page, errs } = await open('/chat', api), out = []; page.setDefaultTimeout(5000);
    await page.evaluate(() => openTools()); const ui = page.locator('.myt-ui'); await ui.getByText('ตอนนี้ยังสร้างเครื่องมือไม่ได้').first().waitFor().catch(() => out.push('does not say so')); if (await ui.locator('.myt-ask').count()) out.push(await ui.innerText());
    st.on = true; await page.evaluate(() => openTools()); await ui.locator('[data-y=write]').click(); await ui.locator('.myt-code .btn.blue').click(); await ui.locator('.myt-top h3').waitFor(); if (st.sent[0][0] !== 'POST tools' || !/export async function run/.test(st.sent[0][1].code) || !/เขียนเอง/.test(await ui.locator('.myt-top').innerText())) out.push(JSON.stringify(st.sent).slice(0, 200));
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['settings: the look and the AI choices are saved, memory can be set to ask first or off, and its page opens from here', async () => {
    const { st, api } = memMock([[41, 'ชื่อบอส', 'you']]), { page, errs, calls } = await open('/chat', api), out = [], saved = () => calls.filter(c => c.m === 'PUT' && c.p === '/api/me').map(c => c.body); page.setDefaultTimeout(5000);
    await page.click('#menu'); await page.click('#acct'); await page.click('.v-open [data-v=settings]'); await page.waitForTimeout(200);
    await page.click('.set-tabs [data-tab=look]'); await page.click('.sheet-bg [data-ac=teal]'); // สีหลักที่ลูกค้าเลือก: มีผลทันทีและจำไว้ในเครื่อง
    const accent = await page.evaluate(() => [document.documentElement.dataset.accent, localStorage.getItem('ui_accent')].join()); if (accent !== 'teal,teal') out.push('accent ' + accent);
    await page.click('.set-tabs [data-tab=ai]'); await page.click('.sheet-bg [data-seg=tone] [data-v=direct]'); await page.click('.sheet-bg [data-seg=auto_memory] [data-v="0"]'); await page.click('.sheet-bg [data-seg=auto_memory] [data-v="-1"]'); await page.waitForTimeout(200);
    if (saved().join() !== '{"prefs":{"tone":"direct"}},{"auto_memory":0},{"auto_memory":-1}') out.push('saved: ' + saved());
    await page.click('.sheet-bg [data-mem]'); await page.waitForSelector('.mem-ui .mem-r'); const ui = await page.locator('.mem-ui').innerText(); if (!/ชื่อบอส/.test(ui) || !/1 จาก 100 เรื่อง/.test(ui)) out.push('memory page: ' + ui.slice(0, 200)); if (await page.locator('.mem-ui [data-mode="-1"][aria-pressed=true]').count() !== 1) out.push('the choice is not shown on the memory page');
    if (st.gets !== 1) out.push('asked for the list ' + st.gets + ' times');
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['memory in Chat: a note appears while the answer is typed, undo and bring back work in place, an offered fact is saved only on a tap, and the text opens the memory page', async () => {
    const { st, api } = memMock([[41, 'ชื่อบอส', 'you'], [43, 'ใช้ npm', 'work']]), { page, errs, calls } = await open('/chat', { init: STREAM, ...api }), out = []; page.setDefaultTimeout(5000);
    const say = async (n, t, ...ev) => { await page.fill('#t', t); await page.click('#go'); await page.waitForFunction(n => __s.length === n, n); await page.evaluate(([n, ev]) => ev.forEach(d => __s[n - 1].send(d)), [n, ev]); }, end = n => page.evaluate(n => { __s[n - 1].send({ done: true, mid: 20 + n, pct4h: 1, pctWeek: 1 }); __s[n - 1].end(); }, n);
    const looks = () => page.$$eval('.mem-note', l => l.map(x => x.dataset.look + ':' + x.innerText.replace(/\s*\n\s*/g, '|')).join(' / ')), want = async (what, re) => { await page.waitForFunction(re => new RegExp(re).test([...document.querySelectorAll('.mem-note')].map(x => x.dataset.look + ':' + x.innerText.replace(/\s*\n\s*/g, '|')).join(' / ')), re.source).catch(async () => out.push(what + ': ' + await looks())); };
    st.rows.push([42, 'ชอบ TypeScript', 'like']); await say(1, 'ผมชอบ TypeScript', { chat_id: 7 }, { t: '\n\n[[mem:42|ชอบ TypeScript]]\nได้เลย [[me' });
    await want('note while typing', /^saved:จำแล้ว: ชอบ TypeScript\|ยกเลิก$/); const live = await page.locator('.msg.ai').last().innerText(); if (/\[\[/.test(live)) out.push('raw marker: ' + live);
    st.rows.find(r => r[0] === 43)[1] = 'ใช้ Bun'; st.prev[43] = 'ใช้ npm'; await page.evaluate(() => __s[0].send({ t: 'm:43|ใช้ Bun]]\nจำแล้วนะ' })); await end(1); await want('second note', /saved:จำแล้ว: ชอบ TypeScript\|ยกเลิก \/ saved:จำแล้ว: ใช้ Bun\|ยกเลิก/);
    await page.click('.mem-note[data-id="42"] .mem-do'); await page.click('.mem-note[data-id="43"] .mem-do'); await want('undone', /^off:ไม่ได้จำแล้ว: ชอบ TypeScript \/ back:ย้อนเป็น: ใช้ npm$/);
    await say(2, 'ลืมชื่อผม แล้วผมแพ้ถั่ว', { chat_id: 7 }, { forgot: { id: 41, text: 'ชื่อบอส', kind: 'you' } }, { t: '\n\n[[memdel:41]]\nลบแล้ว\n\n```remember\nแพ้ถั่ว\n```\n```remember 43\nใช้ pnpm\n```\n`' }); st.rows = st.rows.filter(r => r[0] !== 41);
    await want('forgotten and offered', /gone:ลืมแล้ว: ชื่อบอส\|เอากลับ \/ ask:ให้จำเรื่องนี้ไหม: แพ้ถั่ว\|จำไว้ \/ ask:ให้จำเรื่องนี้ไหม: ใช้ pnpm\|จำไว้$/); await end(2); if (/remember|\[\[/.test(await page.locator('.msg.ai').last().innerText())) out.push('raw block in the answer');
    const posts = () => calls.filter(c => c.m === 'POST' && c.p === '/api/memories').map(c => c.body).join(); if (posts()) out.push('saved without a tap: ' + posts());
    await page.click('[data-mdo=back]'); await page.click('.mem-note[data-t="ใช้ pnpm"] .mem-do'); await want('saved on a tap', /saved:จำแล้ว: ชื่อบอส\|ยกเลิก \/ ask:[^/]*\/ saved:จำแล้ว: ใช้ pnpm\|ยกเลิก$/); if (posts() !== '{"text":"ชื่อบอส","kind":"you"},{"text":"ใช้ pnpm","kind":"","replaces":43}') out.push('sent: ' + posts());
    const undo = calls.filter(c => /undo$/.test(c.p)).map(c => c.p + c.body).join(); if (undo !== '/api/memories/42/undo{"text":"ชอบ TypeScript"},/api/memories/43/undo{"text":"ใช้ Bun"}') out.push('undo: ' + undo);
    st.refuse = 'ดูเหมือนรหัสผ่าน'; await page.click('.mem-note[data-look=ask] .mem-do'); await page.waitForSelector('.toast'); if (!/ดูเหมือนรหัสผ่าน/.test(await page.locator('.toast').last().innerText()) || await page.locator('.mem-note[data-look=ask] .mem-do:not(:disabled)').count() !== 1) out.push('a refusal is not explained, or the button stays off');
    await page.locator('.mem-t').first().click(); await page.waitForSelector('.sheet .mem-ui .mem-r'); return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['memory notes in an older chat: they show what is true now (changed later, deleted, already saved) and the list is asked for once', async () => {
    const { st, api } = memMock([[42, 'ชอบ TypeScript', 'like'], [43, 'ย้ายไป Deno', 'work'], [46, 'แพ้ถั่ว', 'you']]), msgs = [{ id: 1, role: 'user', content: 'หวัดดี' }, { id: 2, role: 'assistant', model: 'Flash', content: '[[mem:42|ชอบ TypeScript]]\n[[mem:43|ใช้ Bun]]\n[[mem:44|อยู่ลำปาง]]\n[[memdel:45]]\nสวัสดี\n\n```remember\nแพ้ถั่ว\n```\n```remember\nมีแมว <b>โมจิ</b>\n```' }];
    const { page, errs } = await open('/chat?id=7', { ...api, '/api/chats/7': msgs, '/api/chats': [{ id: 7, title: 'หวัดดี' }] }), out = []; page.setDefaultTimeout(5000);
    await page.waitForSelector('.mem-note[data-look=off]'); const l = await page.$$eval('.mem-note', l => l.map(x => x.dataset.look + ':' + x.innerText.replace(/\s*\n\s*/g, '|')).join(' / '));
    if (l !== 'saved:จำแล้ว: ชอบ TypeScript|ยกเลิก / old:แก้ภายหลังแล้ว: ใช้ Bun / off:ไม่ได้จำแล้ว: อยู่ลำปาง / gone:ลบเรื่องนี้ออกจากความจำแล้ว / saved:จำแล้ว: แพ้ถั่ว|ยกเลิก / ask:ให้จำเรื่องนี้ไหม: มีแมว <b>โมจิ</b>|จำไว้') out.push(l);
    if (await page.locator('.mem-note b').count()) out.push('text from the AI became HTML'); await page.evaluate(() => { renderAll(); renderAll(); }); await page.waitForTimeout(300); if (st.gets !== 1) out.push('asked for the list ' + st.gets + ' times');
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['memory page on the account page: mode, add, search, edit, delete with bring back, import, and delete all only after a second tap', async () => {
    const { st, api } = memMock([[41, 'ชื่อบอส <img src=x onerror=alert(1)>', 'you'], [42, 'ชอบคำตอบสั้น', 'like', 'code', { chat_id: 9, chat: 'ทำหน้าเมนู', project_id: 3 }], ...Array.from({ length: 7 }, (_, i) => [50 + i, 'งานที่ ' + (i + 1), 'work'])]), { page, errs, calls } = await open('/account', { ...api, init: () => { try { localStorage.setItem('lang', 'en'); } catch { /* */ } } }), out = []; page.setDefaultTimeout(5000);
    const sent = re => calls.filter(c => c.m !== 'GET' && re.test(c.p)).map(c => c.m + c.p.replace('/api', '') + c.body).join(); await page.waitForSelector('#memui .mem-r', { timeout: 15000 }); const ui = page.locator('#memui');
    const text = await ui.innerText(); for (const x of ['About you', 'How you like things done', 'What you work on', '9 of 100', '<img src=x onerror=alert(1)>', 'ชอบคำตอบสั้น']) if (!text.includes(x)) out.push('missing ' + x); if (await ui.locator('img').count()) out.push('a fact became HTML'); if (await ui.locator('a[href="/code?p=3&s=9"]').count() !== 1) out.push('no link to the chat it came from');
    await ui.locator('[data-mode="0"]').click(); await page.waitForTimeout(150); if (sent(/\/me$/) !== 'PUT/me{"auto_memory":0}' || !/only when you tap/.test(await ui.innerText())) out.push('mode: ' + sent(/\/me$/));
    await ui.locator('.mem-add input').fill('ใช้ Astro'); await page.keyboard.press('Enter'); await ui.locator('.mem-r', { hasText: 'ใช้ Astro' }).waitFor(); await ui.locator('.mem-q').fill('สั้น'); if (await ui.locator('.mem-r').count() !== 1) out.push('search does not filter');
    await ui.locator('[data-m=edit]').click(); await ui.locator('.mem-e textarea').fill('ชอบคำตอบยาว'); await page.keyboard.press('Escape'); if (await ui.locator('.mem-e').count() || /ยาว/.test(await ui.innerText())) out.push('Escape did not cancel the edit');
    await ui.locator('[data-m=edit]').click(); await ui.locator('.mem-e textarea').fill('ชอบคำตอบสั้นมาก'); await ui.locator('.mem-e select').selectOption('you'); await ui.locator('.mem-e .btn.blue').click(); await ui.locator('.mem-r', { hasText: 'ชอบคำตอบสั้นมาก' }).waitFor(); if (sent(/\/42$/) !== 'PUT/memories/42{"text":"ชอบคำตอบสั้นมาก","kind":"you"}') out.push('edit: ' + sent(/\/42$/));
    await ui.locator('[data-m=del]').click(); await ui.locator('[data-m=back]').click(); await ui.locator('[data-m=del]').waitFor(); if (!/DELETE\/memories\/42/.test(sent(/\/42$/)) || !/POST\/memories\{"text":"ชอบคำตอบสั้นมาก","kind":"you"\}/.test(sent(/memories$/))) out.push('delete and bring back: ' + sent(/memories/)); await ui.locator('.mem-q').fill('');
    await ui.locator('[data-m=imp]').click(); await ui.locator('.mem-imp textarea').fill('- มีแมว\n- ชื่อบอส'); const told = page.waitForSelector('.toast', { timeout: 15000 }).then(t => t.innerText()); await ui.locator('.mem-imp .btn.blue').click(); if (!/1 imported, 1 skipped/.test(await told)) out.push('import is not reported');
    await ui.locator('[data-m=clr]').click(); if (st.cleared) out.push('deleted all on the first tap'); await ui.locator('[data-m=clear]').click(); await page.waitForFunction(() => /Nothing yet/.test(document.querySelector('#memui').innerText)); if (sent(/memories$/).split(',').at(-1) !== 'DELETE/memories{"all":true}') out.push('clear: ' + sent(/memories$/));
    const small = await page.evaluate(() => [...document.querySelectorAll('#memui button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.textContent.trim()).join()); if (small) out.push('hard to tap: ' + small);
    return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['memory in Code: the note shows under the answer, and an offered fact is not mistaken for code that still has to go into a file', async () => {
    const { st, api } = memMock([]), { page, errs } = await open('/code?p=1', { init: STREAM, ...api, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>One</h1>\n' }] } }), out = []; page.setDefaultTimeout(5000);
    await page.waitForFunction(() => typeof IDE !== 'undefined' && IDE.files?.has('index.html')); await page.evaluate(() => { setPane('ai'); document.querySelector('#ct').value = 'ผมแพ้ถั่ว ใช้ Bun'; codeSend(); }); await page.waitForFunction(() => __s.length === 1); st.rows.push([42, 'ใช้ Bun', 'work']);
    await page.evaluate(() => { __s[0].send({ chat_id: 7 }); __s[0].send({ t: '[[mem:42|ใช้ Bun]]\nรับทราบ\n\n```remember\nแพ้ถั่ว\n```' }); }); await page.waitForSelector('#cmsgs .mem-note >> nth=1'); await page.evaluate(() => { __s[0].send({ done: true, mid: 21, pct4h: 1, pctWeek: 1 }); __s[0].end(); });
    await page.waitForFunction(() => !IDE.busy && !IDE.tail); await page.waitForTimeout(600); const l = await page.$$eval('#cmsgs .mem-note', l => l.map(x => x.dataset.look).join()), n = await page.evaluate(() => __s.length); if (l !== 'saved,ask') out.push('notes: ' + l); if (n !== 1) out.push('asked the AI again: ' + await page.evaluate(() => __s[1].b.text));
    if (/remember|\[\[/.test(await page.locator('#cmsgs').innerText())) out.push('raw text'); return [!errs.length || errs.join(' | '), !out.length || out.join(' · ')];
  }],
  ['delete a chat moves it to the trash', async () => {
    const { page, errs, calls } = await open('/chat?id=80', { '/api/chats': [{ id: 80, title: 'แชตทดสอบ' }], '/api/chats/80': [] });
    await page.waitForSelector('[data-cmenu="80"]', { state: 'attached', timeout: 6000 }); await page.evaluate(() => document.querySelector('[data-cmenu="80"]').click()); await page.waitForSelector('.sheet-bg [data-v=del]', { state: 'attached', timeout: 6000 });
    const menuText = await page.evaluate(() => document.querySelector('.sheet-bg [data-v=del]')?.outerHTML || '');
    await page.evaluate(() => document.querySelector('.sheet-bg [data-v=del]').click()); await page.waitForTimeout(400);
    const del = calls.find(c => c.m === 'DELETE' && c.p === '/api/chats/80'), toastText = await page.locator('.toast').last().innerText().catch(() => '');
    return [!errs.length || errs.join(' | '), /30 (days|วัน)/.test(menuText) || 'Delete option does not mention the 30-day trash', !!del || 'no DELETE /api/chats/80', /กู้คืน/.test(toastText) || 'no undo toast: ' + toastText];
  }],
  ['edit a file in Code mode saves it', async () => {
    const { page, errs, calls } = await open('/code?p=1', { '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } });
    await page.evaluate(() => setPane('code')); await page.click('.cm-content'); await page.keyboard.press('End'); await page.keyboard.type('<p>ok</p>'); await page.waitForTimeout(1800);
    const put = calls.find(c => c.m === 'PUT' && c.p === '/api/projects/1/file');
    return [!errs.length || errs.join(' | '), !!put || 'no save request', /<p>ok<\/p>/.test(put?.body || '') || 'typed text not saved'];
  }],
  ['Code: switching project while the AI answers, checks its work or has messages queued carries nothing over into the next project', async () => {
    const ans = 'แก้หัวข้อแล้ว\n```html path=index.html\n<h1>changed</h1>\n```', prj = (id, t) => ({ id, name: 'P' + id, instructions: '', gh: null, files: [{ path: 'index.html', content: `<h1>${t}</h1>` }] });
    const { page, errs, calls } = await open('/code?p=1', { '/api/projects/1': prj(1, 'one'), '/api/projects/2': prj(2, 'two'), '/api/projects/null/import': { _status: 404, error: 'not found' },
      init: STREAM });
    const say = t => page.evaluate(t => { document.querySelector('#ct').value = t; codeSend(); }, t), send = d => page.evaluate(d => __s.at(-1).send(d), d), to = async (u, ms = 900) => { await page.evaluate(u => switchMode('code', u), u); await page.waitForTimeout(ms); };
    const ask = async (t, chat, a) => { const n = await page.evaluate(() => __s.length); await say(t); await page.waitForFunction(n => __s.length > n, n, { timeout: 4000 }); await send({ chat_id: chat }); await send({ t: a }); await page.waitForTimeout(250); }, turns = () => page.evaluate(() => __s.map(x => x.b.project_id + ':' + x.b.text.split('\n')[0])), done = mid => send({ done: true, mid, pct4h: 1, pctWeek: 1 });
    await ask('แก้หัวข้อ', 7, ans); await say('แล้วเปลี่ยนสีด้วย'); await to('/code?p=2'); // ยังตอบไม่จบ และมีข้อความรอคิว
    const two = await page.evaluate(() => ({ pid: IDE.pid, chat: IDE.chatId, file: IDE.files.get('index.html'), stops: __stops })), sent = calls.filter(c => c.m === 'POST' && /^\/api\/projects\/(null|2)\/import$/.test(c.p)).length;
    await ask('โปรเจกต์สองมีอะไรบ้าง', 8, 'มีไฟล์เดียว'); await done(90); await page.waitForTimeout(900); const q = await turns();
    await to('/code?p=1'); const kept = await page.evaluate(() => document.querySelector('#ct').value); await ask('แก้หัวข้อ', 7, ans); await done(99); await page.waitForTimeout(500); const one = await page.evaluate(() => IDE.files.get('index.html')); await to('/code?p=2', 5000); const after = await turns(); // กำลังรันและจับภาพผลงานของตัวเองอยู่
    await to('/code?p=1'); await ask('แก้หัวข้อ', 7, 'กำลังทำ'); await to('/code', 700);
    return [!errs.length || errs.join(' | '), two.pid === 2 && two.chat === null && two.file === '<h1>two</h1>' && two.stops === 1 || 'next project: ' + JSON.stringify(two), sent === 0 || 'files sent to the wrong place', q.length === 2 || 'the queued message went on in the next project: ' + JSON.stringify(q),
      kept === 'แล้วเปลี่ยนสีด้วย' || 'the unsent message was lost: ' + kept, /changed/.test(one) || 'the edit did not reach its own project: ' + one, after.length === 3 || 'the self-check went on in the next project: ' + JSON.stringify(after)];
  }],
  ['Code: the picture the AI gets of a 3D scene shows the scene, not an empty canvas (drawn every frame, drawn once, slow to load)', async () => { // ตัวจับภาพจริงโหลดจาก CDN ซึ่งเทสต์ปิดไว้ จึงใส่ตัวแทนที่อ่าน canvas ทีหลังแบบเดียวกัน
    const scene = (js, img = '') => '<!DOCTYPE html><html><head><script>window.htmlToImage={toJpeg:async b=>{await new Promise(r=>setTimeout(r,120));return b.querySelector("canvas").toDataURL()}}</script></head><body><canvas width="80" height="60"></canvas>' + img + '<script>const g=document.querySelector("canvas").getContext("webgl"),draw=()=>{g.clearColor(1,0,0,1);g.clear(g.COLOR_BUFFER_BIT)};' + js + '</script></body></html>';
    const see = async (name, html) => {
      let n = 0; const { page, errs, calls } = await open('/code?p=1', { '/api/slow': { _wait: 2600, data: {} }, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] },
        chat: () => [{ chat_id: 7 }, { t: n++ ? 'เสร็จแล้ว' : 'ทำฉากแล้ว\n```html path=index.html\n' + html + '\n```' }, { done: true, mid: 98 + n, pct4h: 1, pctWeek: 1 }] });
      await page.fill('#ct', 'ทำฉาก 3D'); await page.click('#cgo'); for (let i = 0; i < 60 && calls.filter(c => c.p === '/api/chat').length < 2; i++) await page.waitForTimeout(200);
      const img = JSON.parse(calls.filter(c => c.p === '/api/chat')[1]?.body || '{}').images?.[0] || '', px = img && await page.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].join(); }, img);
      return [!errs.length || name + ': ' + errs.join(' | '), n === 2 || name + ': the self-check did not run: ' + n, /^25[345],[0-3],[0-3],255$/.test(px) || name + ': the AI got an empty picture: ' + (px || 'no picture')];
    };
    return (await Promise.all([see('every frame', scene('(function f(){draw();requestAnimationFrame(f)})()')), see('once', scene('draw()')), see('slow', scene('addEventListener("load",draw)', '<img src="http://t.test/api/slow">'))])).flat();
  }],
  ['Code in the desktop app: choosing "my computer" on the start page links a folder and opens it as a project', async () => {
    const init = () => { const log = window.__desk = []; window.astraDesktop = { notify: async () => false, fs: { linked: async () => null, link: async k => { log.push(k); return { name: 'ร้านกาแฟ', path: 'C:/shop' }; }, watch: () => {}, list: async () => [] }, mcp: { tools: async () => [] }, screen: { state: async () => false } }; };
    const { page, errs, calls } = await open('/code', { init, '/api/projects': q => q.method() === 'POST' ? { id: 5 } : [], '/api/projects/5': { id: 5, name: 'ร้านกาแฟ', instructions: '', gh: null, files: [] } });
    await page.locator('[data-nenv]').click({ timeout: 4000 }); await page.waitForTimeout(400); await page.locator('.v-open [data-v=pc]').click({ timeout: 4000 }); await page.waitForTimeout(1200);
    const log = await page.evaluate(() => window.__desk), name = calls.find(c => c.m === 'PUT' && c.p === '/api/projects/5')?.body || '';
    return [!errs.length || errs.join(' | '), log[0] === 'p:5' || 'no folder asked for: ' + JSON.stringify(log), /ร้านกาแฟ/.test(name) || 'project not named after the folder', /p=5/.test(page.url()) || page.url()];
  }],
  ['Code editor shows syntax problems under the editor and tapping one jumps to the line', async () => {
    const { page, errs } = await open('/code?p=1', { '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'app.js', content: 'const a = 1\nfunction f( {\n}\n' }, { path: 'index.html', content: '<h1>x</h1><script>for(let i=0;i<count;i++) draw(i); if (a<b && c>d) x();</script >' }] } });
    await page.evaluate(() => { setPane('code'); openFile('app.js'); }); await page.waitForTimeout(1200);
    const txt = await page.locator('#lintbar').innerText().catch(() => ''), shown = await page.locator('#lintbar').isVisible().catch(() => false), over = await page.evaluate(() => { const a = document.querySelector('#askai').getBoundingClientRect(), b = document.querySelector('#lintbar').getBoundingClientRect(); return a.height > 0 && a.bottom > b.top; });
    await page.evaluate(() => setPane('run')); const away = await page.locator('#lintbar').isHidden(); await page.evaluate(() => setPane('code'));
    await page.evaluate(() => openFile('index.html')); await page.waitForTimeout(1200);
    const clean = await page.locator('#lintbar').isHidden().catch(() => false);
    return [!errs.length || errs.join(' | '), shown || 'no problem bar', !over || 'Ask AI lies over the bar', /บรรทัด 3/.test(txt) || 'wrong line: ' + txt, away || 'bar over the preview on a phone', clean || 'bar stays on a clean file: ' + await page.locator('#lintbar').innerText()];
  }],
  ['Code: Problems tab lists issues of every file, Ctrl+P opens a file, rare tools sit in the ⋯ menu, and the Terminal runs on Kyber Cloud (cd sticks, new files come back)', async () => {
    const files = [{ path: 'app.js', content: 'const a = 1\nfunction f( {\n}\n' }, { path: 'index.html', content: '<h1>x</h1>' }, { path: 'src/util.js', content: 'export const u = 1\n' }];
    const { page, errs, calls } = await open('/code?p=1', { '/api/me': ME(true), '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files }, '/api/projects/1/env': { text: '' },
      '/api/cloud-term': q => { const b = JSON.parse(q.postData()); return !b.full ? { need_sync: true } : /^ls/.test(b.cmd) ? { code: 0, out: 'util.js\n', cwd: 'src', changed: [], deleted: [] } : { code: 1, out: 'Error: boom\n    at run (src/util.js:1:14)\n', ms: 900, cwd: 'src', changed: [{ path: 'gen.txt', content: 'made' }], deleted: [] }; } });
    await page.evaluate(() => { showRun(true); runTab('prob'); }); await page.waitForTimeout(500);
    const probs = await page.locator('#probs').innerText().catch(() => ''), badge = await page.locator('#probn').innerText().catch(() => '');
    await page.evaluate(() => setPane('code')); await page.keyboard.press('Control+p'); await page.waitForTimeout(200);
    const qo = await page.locator('.qopen').isVisible().catch(() => false); await page.keyboard.type('util'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    const active = await page.evaluate(() => IDE.active);
    await page.evaluate(() => { setPane('code'); }); await page.click('#toolmore'); await page.waitForTimeout(200);
    const menu = await page.locator('#toolmenu').isVisible().catch(() => false), inMenu = await page.locator('#toolmenu #fmtb, #toolmenu #hist').count();
    await page.keyboard.press('Escape'); await page.evaluate(() => { document.body.click(); showRun(true); runTab('term'); });
    const where = await page.locator('#twhere').innerText().catch(() => '');
    await page.fill('#term-i', 'npm test'); await page.press('#term-i', 'Enter'); await page.waitForTimeout(1500);
    await page.evaluate(() => runTab('prob')); await page.waitForTimeout(300); const probs2 = await page.locator('#probs').innerText().catch(() => ''); await page.evaluate(() => runTab('term'));
    await page.fill('#term-i', 'ls'); await page.press('#term-i', 'Enter'); await page.waitForTimeout(1500); // เครื่องถูกปิดไปตอนว่าง: ส่งไฟล์ทั้งหมดใหม่เอง
    const tc = calls.filter(c => c.p === '/api/cloud-term'), out = await page.locator('#term-o').innerText().catch(() => ''), ps = await page.locator('#tps').innerText().catch(() => '');
    const imp = calls.find(c => c.p === '/api/projects/1/import' && /gen\.txt/.test(c.body));
    return [!errs.length || errs.join(' | '), /app\.js/.test(probs) && /บรรทัด 3|Line 3/.test(probs) || 'Problems missing app.js:3: ' + probs.slice(0, 120), +badge >= 1 || 'no count badge', qo || 'Ctrl+P did not open', active === 'src/util.js' || 'quick open went to ' + active,
      menu || 'menu not shown', inMenu === 2 || 'format/history not in the menu', /Kyber Cloud/.test(where) || 'terminal not on cloud: ' + where,
      tc.length === 3 || 'cloud-term calls ' + tc.length, /"full":true/.test(tc[0]?.body || '') && /app\.js/.test(tc[0]?.body || '') || 'first command did not send the project',
      /"full":false/.test(tc[1]?.body || '') && !/app\.js/.test(tc[1]?.body || '') || 'second command resent unchanged files', /"full":true/.test(tc[2]?.body || '') || 'no full resend after need_sync', /boom/.test(out) || 'no output', /exit 1/.test(out) || 'no exit code', /^src \$/.test(ps) || 'cd not kept: ' + ps,
      !!imp || 'new file not saved to the project', /src\/util\.js/.test(probs2) && /1 · Terminal/.test(probs2) || 'terminal error not in Problems: ' + probs2.slice(0, 160)];
  }],
  ['Code: New project starts from a prompt, opens the editor in place and the AI starts right away', async () => {
    const { page, errs, calls } = await open('/code', { '/api/projects': q => q.method() === 'POST' ? { id: 7 } : [{ id: 3, name: 'Old', files: 1, size: 10, updated_at: Date.now() }], '/api/projects/7': { id: 7, name: 'เว็บร้านกาแฟ', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } });
    await page.evaluate(() => { window.__same = 1; });
    const pick = await page.evaluate(() => ({ m: !!document.querySelector('#nmdl:not([hidden])'), plus: !!document.querySelector('#nplus') }));
    await page.click('#nPick'); await page.waitForTimeout(300); await page.click('.v-open [data-mk="sonnet"]'); await page.waitForTimeout(300); const eff = await page.locator('.v-open .v-effort .dial').isVisible(); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.click('#nplus'); await page.waitForTimeout(200); const tools = await page.locator('.sheet .opt').count(); await page.click('.sheet .x');
    await page.fill('#nt', 'ทำเว็บร้านกาแฟ มีเมนูและปุ่มสั่งซื้อ'); await page.click('#ngo'); await page.waitForTimeout(1500);
    const make = calls.find(c => c.m === 'POST' && c.p === '/api/projects'), send = calls.find(c => c.p === '/api/chat');
    const st = await page.evaluate(() => ({ same: window.__same, url: location.pathname + location.search, ide: !!document.querySelector('.ide') }));
    await page.evaluate(() => document.querySelector('.dr-back').click()); await page.waitForTimeout(400);
    const back = await page.evaluate(() => ({ same: window.__same, home: !!document.querySelector('#nt'), url: location.pathname + location.search }));
    return [!errs.length || errs.join(' | '), /"template":"starter"/.test(make?.body || '') || 'no project created: ' + make?.body, /"name":"เว็บร้านกาแฟ/.test(make?.body || '') || 'name not from prompt: ' + make?.body,
      st.same === 1 || 'page reloaded', /^\/code\?p=7(&s=7)?$/.test(st.url) || 'url ' + st.url, st.ide || 'editor not open', /ร้านกาแฟ/.test(send?.body || '') || 'prompt not sent to AI', pick.m && pick.plus || 'no model/tools buttons', eff || 'no effort for a thinking model', tools >= 4 || 'tools sheet has ' + tools, /"model_id":2/.test(send?.body || '') || 'picked model not used', back.same === 1 && back.home && back.url === '/code' || 'back to New project failed: ' + JSON.stringify(back)];
  }],
  ['Chat and Code share one page: switching never reloads, and an open project is still there when coming back', async () => {
    const { page, errs } = await open('/chat', { '/api/projects': q => q.method() === 'POST' ? { id: 7 } : [], '/api/projects/7': { id: 7, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } });
    await page.evaluate(() => { window.__same = 1; document.querySelector('[data-mode="code"]').click(); }); await page.waitForTimeout(1200);
    const a = await page.evaluate(() => ({ url: location.pathname, composer: !!document.querySelector('#cmain:not([hidden]) #nt'), chatHidden: document.querySelector('.chat > .main').hidden }));
    await page.fill('#nt', 'เว็บทดสอบ'); await page.click('#ngo'); await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelector('.dr-exit').click()); await page.waitForTimeout(400);
    const b = await page.evaluate(() => ({ url: location.pathname, chat: !document.querySelector('.chat > .main').hidden, kept: !!document.querySelector('#cmain[hidden] .ide') }));
    await page.evaluate(() => document.querySelector('[data-mode="code"]').click()); await page.waitForTimeout(400);
    const c = await page.evaluate(() => ({ same: window.__same, url: location.pathname + location.search, ide: !!document.querySelector('#cmain:not([hidden]) .ide') }));
    await page.goBack(); await page.waitForTimeout(400); const d = await page.evaluate(() => location.pathname + ' ' + !document.querySelector('.chat > .main').hidden);
    return [!errs.length || errs.join(' | '), a.url === '/code' && a.composer && a.chatHidden || 'Code did not open: ' + JSON.stringify(a), b.url === '/chat' && b.chat && b.kept || 'back to chat failed: ' + JSON.stringify(b),
      c.same === 1 || 'page reloaded', c.url.startsWith('/code?p=7') && c.ide || 'project not kept: ' + JSON.stringify(c), d === '/chat true' || 'browser back: ' + d];
  }],
  ['Chat and Code: a number that arrives late never changes the address of the page on display, and is there when coming back', async () => {
    const { page, errs } = await open('/chat', { init: STREAM, '/api/projects': q => q.method() === 'POST' ? { id: 7 } : [], '/api/projects/7': { id: 7, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } });
    const at = () => page.evaluate(() => location.pathname + location.search), mode = m => page.evaluate(m => document.querySelector(`[data-mode="${m}"]`).click(), m), n = k => page.waitForFunction(k => window.__s.length >= k, k, { timeout: 5000 });
    let go; const made = new Promise(ok => { go = ok; }); await page.route('**/api/projects', async r => { if (r.request().method() === 'POST') await made; return r.fallback(); });
    await mode('code'); await page.waitForSelector('#nt'); await page.fill('#nt', 'a café site'); await page.click('#ngo'); await mode('chat'); go(); await n(1); const a = await at(); // กลับไปแชตก่อนสร้างโปรเจกต์เสร็จ
    await page.evaluate(() => window.__s[0].send({ chat_id: 9 })); await page.waitForTimeout(200); const b = await at(); await mode('code'); await page.waitForTimeout(300); const c = await at(); // เลขของ session ใน Code มาถึงตอนดูแชตอยู่
    await mode('chat'); await page.fill('#t', 'hello'); await page.click('#go'); await n(2); await mode('code'); await page.evaluate(() => window.__s[1].send({ chat_id: 12 })); await page.waitForTimeout(200); const d = await at(); await mode('chat'); const e = await at();
    return [!errs.length || errs.join(' | '), a === '/chat' || 'a new project took the address: ' + a, b === '/chat' || 'a session number took the address: ' + b, c === '/code?p=7&s=9' || 'session not kept for later: ' + c, d === '/code?p=7&s=9' || 'a chat number took the address: ' + d, e === '/chat?id=12' || 'chat number lost: ' + e];
  }],
  ['Code: AI tools show as collapsible steps, edits apply on their own, and the finished task is committed and pushed to GitHub', async () => {
    let n = 0;
    const { page, errs, calls } = await open('/code?p=7', {
      '/api/projects/7': { id: 7, name: 'Site', instructions: '', gh: { repo: 'me/site', branch: 'main' }, files: [{ path: 'index.html', content: '<h1>old</h1>' }] },
      '/api/projects/7/github/push': { ok: true, commit: 'abc1234def', url: 'https://github.com/me/site/commit/abc1234def', files: 1 },
      chat: () => ++n === 1 ? [{ chat_id: 70 }, { mcp: { server: 'ไฟล์', tool: 'อ่าน index.html', ok: true } }, { mcp: { server: 'ไฟล์', tool: 'แก้ index.html', ok: true } }, { t: 'แก้หัวข้อแล้ว\n\n```html path=index.html\n<h1>new</h1>\n```' }, { done: true, pct4h: 1, pctWeek: 1, mid: 1 }]
        : [{ chat_id: 70 }, { t: 'ตรวจแล้ว เรียบร้อย' }, { done: true, pct4h: 1, pctWeek: 1, mid: 2 }],
    });
    const pane = await page.evaluate(() => document.querySelector('.ide').dataset.pane);
    await page.fill('#ct', 'เปลี่ยนหัวข้อเป็น new'); await page.click('#cgo');
    await page.waitForSelector('.pushnote.st-ok', { timeout: 20000 }).catch(() => {});
    const r = await page.evaluate(() => ({ file: IDE.files.get('index.html'), steps: document.querySelector('.tsteps summary')?.textContent || '', push: document.querySelector('.pushnote')?.textContent || '' }));
    const push = calls.find(c => c.m === 'POST' && c.p === '/api/projects/7/github/push');
    return [!errs.length || errs.join(' | '), pane === 'ai' || 'phone did not open on the chat: ' + pane, r.file?.trim() === '<h1>new</h1>' || 'edit not applied: ' + r.file, /อ่าน 1/.test(r.steps) && /แก้ 1/.test(r.steps) || 'steps: ' + r.steps,
      /เปลี่ยนหัวข้อเป็น new/.test(push?.body || '') && /index\.html/.test(push?.body || '') || 'push message: ' + push?.body, /main/.test(r.push) && /abc1234/.test(r.push) || 'push note: ' + r.push];
  }],
  ['Code: a task that stops at the round limit (more: true) is continued automatically, at most twice, without the user typing', async () => {
    let n = 0;
    const { page, errs, calls } = await open('/code?p=9', {
      '/api/projects/9': { id: 9, name: 'Big', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] },
      chat: () => [{ chat_id: 90 }, { t: 'ทำไปส่วนหนึ่ง ' + (++n) }, { done: true, more: true, pct4h: 1, pctWeek: 1, mid: n }], // ครบรอบทุกครั้ง: ต้องหยุดที่ 1 + ทำต่อ 2 ครั้ง
    });
    await page.fill('#ct', 'ทำเว็บใหญ่'); await page.click('#cgo');
    await page.waitForFunction(() => (IDE.cont ?? 0) >= 2 && !IDE.busy, null, { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(800);
    const sends = calls.filter(c => c.m === 'POST' && c.p === '/api/chat' && !/"resume"|"stop"/.test(c.body));
    return [!errs.length || errs.join(' | '), sends.length === 3 || 'chat requests: ' + sends.length, /ทำต่ออัตโนมัติ/.test(sends[1]?.body || '') || 'no continue prompt: ' + (sends[1]?.body || '').slice(0, 120)];
  }],
  ['Code: attach an image and a .md file to a message; they go with the request, not into the project', async () => {
    const { page, errs, calls } = await open('/code?p=8', {
      '/api/projects/8': { id: 8, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] },
      chat: () => [{ chat_id: 80 }, { t: 'อ่านแล้ว' }, { done: true, pct4h: 1, pctWeek: 1, mid: 5 }],
    });
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await page.setInputFiles('#catt', [{ name: 'shot.png', mimeType: 'image/png', buffer: png }, { name: 'spec.md', mimeType: 'text/markdown', buffer: Buffer.from('# Spec\nทำปุ่มสีแดง') }]);
    await page.waitForFunction(() => document.querySelectorAll('#catts .catt').length === 2, null, { timeout: 4000 }).catch(() => {});
    const chips = await page.locator('#catts .catt').count();
    await page.fill('#ct', 'ทำตามไฟล์'); await page.click('#cgo'); await page.waitForTimeout(800);
    const req = calls.find(c => c.m === 'POST' && c.p === '/api/chat'), b = JSON.parse(req?.body || '{}');
    const after = await page.evaluate(() => ({ left: document.querySelectorAll('#catts .catt').length, inProject: IDE.files.has('spec.md') }));
    return [!errs.length || errs.join(' | '), chips === 2 || 'chips: ' + chips, b.images?.length === 1 && /^data:image\/jpeg/.test(b.images[0]) || 'image not sent', b.files?.[0]?.name === 'spec.md' && /ปุ่มสีแดง/.test(b.files[0].text) || 'md not sent', after.left === 0 || 'attachments not cleared', !after.inProject || 'md went into the project'];
  }],
  ['Code stream: a SEARCH/REPLACE edit is applied and saved as applied, no raw diff left on screen, Send comes back; after reload the card stays "applied" even when the file changed later', async () => {
    const edit = '```html path=index.html\n<<<<<<< SEARCH\n<h1>old</h1>\n=======\n<h1>new</h1>\n>>>>>>> REPLACE\n```';
    const { page, errs, calls } = await open('/code?p=8', {
      '/api/projects/8': { id: 8, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>old</h1>' }] },
      chat: () => [{ chat_id: 80 }, { mcp: { server: 'ไฟล์', tool: 'แก้ index.html', ok: true } }, { t: 'แก้หัวข้อ\n\n' + edit.slice(0, 40) }, { t: edit.slice(40) + '\nเสร็จแล้ว' }, { done: true, pct4h: 1, pctWeek: 1, mid: 5 }],
    });
    await page.fill('#ct', 'เปลี่ยนหัวข้อ'); await page.click('#cgo');
    await page.waitForFunction(() => !document.querySelector('#cgo').classList.contains('stop') && IDE.files.get('index.html')?.includes('new'), null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ file: IDE.files.get('index.html'), stop: document.querySelector('#cgo').classList.contains('stop'), text: document.querySelector('#cmsgs').innerText, live: !!document.querySelector('.tsteps.live') }));
    const saved = calls.find(c => c.p === '/api/messages/5/applied');
    const later = await open('/code?p=8&s=80', { '/api/projects/8': { id: 8, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>newer</h1>' }] }, '/api/chats': [{ id: 80, title: 'x' }],
      '/api/chats/80': [{ id: 4, role: 'user', content: 'เปลี่ยนหัวข้อ' }, { id: 5, role: 'assistant', content: 'แก้หัวข้อ\n\n' + edit, applied: '["index.html"]' }] });
    const card = await later.page.evaluate(() => document.querySelector('.chg')?.innerText || '');
    return [!errs.length || errs.join(' | '), !later.errs.length || later.errs.join(' | '), r.file?.trim() === '<h1>new</h1>' || 'edit not applied: ' + r.file, !r.stop || 'Stop button stuck', !r.live || 'step dot still live',
      !/REPLACE|SEARCH|<<<<<<<|>>>>>>>/.test(r.text) || 'raw diff on screen', /index\.html/.test(saved?.body || '') || 'applied state not saved', /ใช้แล้ว/.test(card) && !/Apply/.test(card) || 'card after reload: ' + card];
  }],
  ['Code like Claude Code: always Auto (no mode chip), a live to-do list, a new branch with a PR button, and sessions in the sidebar', async () => {
    let n = 0;
    const { page, errs, calls } = await open('/code?p=7', {
      '/api/projects/7': { id: 7, name: 'Site', instructions: '', gh: { repo: 'me/site', branch: 'main' }, files: [{ path: 'index.html', content: '<h1>old</h1>' }] },
      '/api/projects': [{ id: 7, name: 'Site', files: 1, size: 10, updated_at: Date.now() }],
      '/api/chats': [{ id: 70, title: 'งานแรก' }, { id: 71, title: 'งานสอง' }], '/api/chats/70': [], '/api/chats/71': [{ id: 1, role: 'user', content: 'สอง' }, { id: 2, role: 'assistant', content: 'ตอบงานสอง' }],
      '/api/projects/7/github/branches': { current: 'main', default: 'main', branches: ['main'] }, '/api/projects/7/github/branch': { ok: true },
      '/api/projects/7/github/push': { ok: true, commit: 'abc1234def', url: 'https://github.com/me/site/commit/abc1234def', files: 1 }, '/api/projects/7/github/pr': { ok: true, url: 'https://github.com/me/site/pull/5', number: 5 },
      chat: () => ++n === 1 ? [{ chat_id: 70 }, { todo: [{ content: 'อ่าน index.html', status: 'completed' }, { content: 'เปลี่ยนหัวข้อ', status: 'pending' }] }, { t: 'ทำแล้ว\n\n```html path=index.html\n<h1>new</h1>\n```' }, { done: true, pct4h: 1, pctWeek: 1, mid: 1 }]
        : [{ chat_id: 70 }, { t: 'ตรวจแล้ว' }, { done: true, pct4h: 1, pctWeek: 1, mid: 3 }],
    });
    const chip = await page.evaluate(() => !!document.querySelector('#cperm'));
    await page.fill('#ct', 'เปลี่ยนหัวข้อ'); await page.click('#cgo');
    await page.waitForSelector('.pushnote.st-ok', { timeout: 20000 }).catch(() => {});
    const plan = await page.evaluate(() => ({ todo: document.querySelector('.todos')?.textContent || '', file: IDE.files.get('index.html') }));
    const note = await page.evaluate(() => document.querySelector('.pushnote')?.textContent || '');
    await page.click('[data-pr]').catch(() => {}); await page.waitForTimeout(400);
    const pr = await page.evaluate(() => document.querySelector('.pushnote')?.textContent || '');
    const sess = await page.evaluate(() => [...document.querySelectorAll('#plist .sess-i')].map(a => a.textContent));
    await page.evaluate(() => document.querySelector('#plist .sess-i[href$="s=71"]')?.click()); await page.waitForTimeout(500);
    const sw = await page.evaluate(() => ({ url: location.search, id: IDE.chatId, text: document.querySelector('#cmsgs').textContent }));
    const sent = calls.filter(c => c.p === '/api/chat'), mk = calls.find(c => c.p === '/api/projects/7/github/branch');
    return [!errs.length || errs.join(' | '), !chip || 'mode chip still shown', /เปลี่ยนหัวข้อ/.test(plan.todo) || 'todo: ' + plan.todo, plan.file?.trim() === '<h1>new</h1>' || 'not applied: ' + plan.file,
      /"perm":"auto"/.test(sent[0]?.body || '') || 'not auto', /"name":"astra\//.test(mk?.body || '') || 'no new branch: ' + mk?.body, /astra\//.test(note) || 'note: ' + note, /Pull Request #5/.test(pr) || 'pr: ' + pr,
      sess.length === 2 || 'sessions: ' + sess, sw.id === 71 && /s=71/.test(sw.url) && /ตอบงานสอง/.test(sw.text) || 'session switch: ' + JSON.stringify(sw).slice(0, 200)];
  }],
  ['Connectors: connect from Settings, the AI asks before a write action, Allow runs it and the result goes back to the AI', async () => {
    let added = false;
    const dir = [{ slug: 'context7', name: 'Context7', description: 'Docs', auth: 'none', category: 'Dev', by: 'Upstash', icon: '#059669', enabled: true }, { slug: 'notion', name: 'Notion', description: 'Pages', auth: 'oauth', category: 'Docs', by: 'Notion', icon: '#000000', enabled: true }];
    const row = { id: 7, connector: 'context7', name: 'Context7', host: 'mcp.context7.com', icon: '#059669', auto: true, enabled: true, oauth: false, status: 'ok', tools: [{ name: 'get-docs', description: 'Docs', perm: 'allow' }] };
    const { page, errs, calls } = await open('/chat?id=9', {
      '/api/chats': [{ id: 9, title: 'Plan' }], '/api/chats/9': [{ id: 1, role: 'user', content: 'สร้างหน้าแผนงาน' }, { id: 2, role: 'assistant', content: 'จะสร้างหน้าให้\n\n[[approve:3|Notion · create_page]]' }],
      '/api/connectors': () => ({ directory: dir, mine: added ? [row] : [], github: false, google: false }),
      '/api/connectors/add/context7': () => { added = true; return { ok: true, id: 7 }; },
      '/api/connectors/approve/3': q => q.method() === 'POST' ? { id: 3, server: 'Notion', tool: 'create_page', args: { title: 'Plan' }, status: 'done', result: 'created page Plan' } : { id: 3, server: 'Notion', tool: 'create_page', args: { title: 'Plan' }, status: 'pending' },
    });
    await page.waitForSelector('[data-appr="3"]', { timeout: 5000 }).catch(() => {});
    const card = await page.locator('.approve').innerText().catch(() => '');
    await page.click('[data-appr="3"][data-d="once"]'); await page.waitForTimeout(900);
    const sent = calls.filter(c => c.p === '/api/chat').at(-1);
    await page.evaluate(() => openConnectors('connectors', 'browse')); await page.waitForTimeout(600);
    const cards = await page.locator('.cn-card').count();
    await page.click('[data-slug="context7"]'); await page.waitForTimeout(300); await page.click('[data-go]'); await page.waitForTimeout(800);
    const det = await page.locator('.sheet').innerText().catch(() => '');
    return [!errs.length || errs.join(' | '), /create_page/.test(card) && /Plan/.test(card) || 'card: ' + card, /ผลจากเครื่องมือที่อนุญาต/.test(sent?.body || '') && /created page Plan/.test(sent?.body || '') || 'result not sent to the AI: ' + sent?.body?.slice(0, 200),
      cards === 2 || 'cards ' + cards, calls.some(c => c.m === 'POST' && c.p === '/api/connectors/add/context7') || 'no connect call', /ใช้ในทุกแชต/.test(det) && /get-docs/.test(det) || 'detail: ' + det.slice(0, 200)];
  }],
  ['page audit finds missing title, alt and viewport, and passes a clean page', async () => {
    const { page, errs } = await open('/code?p=1', { '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<html><body><img src="a.png"><h1>x</h1></body></html>' }] } });
    const r = await page.evaluate(() => { const bad = auditProject(IDE.files); const good = auditProject(new Map([['index.html', '<html lang="th"><head><title>ร้าน</title><meta name="description" content="d"><meta name="viewport" content="width=device-width"><meta property="og:title" content="t"></head><body><h1>x</h1><img src="a.png" alt="a"></body></html>']])); return { bad, good }; });
    return [!errs.length || errs.join(' | '), r.bad.seo.some(x => /title/.test(x)) || 'missing title not found', r.bad.a11y.some(x => /alt/.test(x)) || 'missing alt not found', r.bad.seo.some(x => /viewport/.test(x)) || 'viewport not found', (r.good.seo.length + r.good.a11y.length + r.good.speed.length === 0) || 'clean page flagged: ' + JSON.stringify(r.good)];
  }],
  ['Arena: one question goes to two different models without saving a chat, both answers show, a vote is counted', async () => {
    const { page, errs, calls } = await open('/arena');
    await page.fill('#art', 'เขียนแคปชันขายกาแฟ'); await page.click('#arg'); await page.waitForTimeout(900);
    const sent = calls.filter(c => c.m === 'POST' && c.p === '/api/chat').map(c => JSON.parse(c.body));
    const cols = await page.$$eval('.ar-col .ar-body', els => els.map(e => e.textContent.trim()));
    await page.click('[data-vote="0"]'); await page.waitForTimeout(200);
    const tally = await page.$eval('#arw', e => e.textContent);
    return [!errs.length || errs.join(' | '), sent.length === 2 || 'expected 2 chat calls, got ' + sent.length, sent.every(b => b.ephemeral === true && b.text === 'เขียนแคปชันขายกาแฟ') || 'not ephemeral', new Set(sent.map(b => b.model_id)).size === 2 || 'same model twice',
      cols.length === 2 && cols.every(t => /สวัสดีครับ ทดสอบ/.test(t)) || 'answers not shown: ' + cols.join('|'), /1 ครั้ง/.test(tally) || 'vote not counted'];
  }],
  ['OpenDex: a failed step of a team job says why in plain words, runs again alone or with the whole job, and the live sheet fits a 360 px phone', async () => {
    const now = Date.now(), dx = (id, name, role) => ({ id, name, role, glyph: 'spark', color: '#b55031', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready' });
    const st = (id, title, status, o = {}) => ({ id, dex_id: 4, title, status, est: 4, cost: 0, ...o }), old = 'แอดมิน: upstream 524: {}', gone = 'The model did not answer within 90 seconds. Try again.';
    const job = { id: 7, lead_id: 3, thread: 3, title: 'Cafe', cap: 60, hops: 0, status: 'running', spent: 0, est: 12, steps: [st(40, 'Home page', 'failed', { report: old }), st(41, 'Menu page', 'working'), st(42, 'Poster', 'queued')] };
    const D = { allowed: true, max: 8, hops: 6, rules: [], dexes: [dx(3, 'Lead', 'lead'), dx(4, 'Designer', 'design')], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [job], tasks: job.steps.map(s => ({ ...s, job_id: 7, from_dex: 3, thread: 3, at: now })) };
    const say = (id, who, kind, body, data) => ({ id, dex_id: 3, who, kind, body, data, at: now + id }), msgs = [say(1, 0, 'text', 'ทำเว็บร้านกาแฟ'), say(2, 3, 'plan', 'Cafe', { job_id: 7 }), say(3, 0, 'text', 'Start the plan.'), say(4, 4, 'note', 'This run failed: ' + old, { task_id: 40 })];
    let round = 0; const live = () => { const end = round === 1; return { task: { id: 41, dex_id: 4, title: 'Menu page', status: end ? 'failed' : 'working', started_at: now - 131e3, done_at: end ? now : null, job_id: 7, why: end ? gone : null }, stage: end ? 'failed' : 'think', stages: [], main: { chars: 0, tail: '' }, lanes: end ? [] : [{ idx: 0, task: 'Drinks', status: 'working', chars: 1840, tail: '<h2>Latte</h2>', ms: 65e3 }], now }; };
    const { page, errs, calls } = await open('/dex?id=3', { '/api/dex': D, '/api/dex/thread/3': { msgs, busy: true, busy_dex: 4 }, '/api/dex/thread/0': { msgs: [], busy: false }, '/api/dex/live/41': live, '/api/dex/job/7': { ok: true }, '/api/dex/item/41': () => { round = 2; return { ok: true }; }, '/api/dex/item/41/files': { files: [] } });
    page.setDefaultTimeout(6000); await page.setViewportSize({ width: 360, height: 760 }); await page.waitForSelector('#dx article'); await page.waitForTimeout(400);
    const sr = s => page.locator('#dx ' + s), sheet = () => sr('dialog').innerText(), acts = p => calls.filter(c => c.m === 'POST' && c.p === p).map(c => JSON.parse(c.body).action).join(), thread = await sr('#page').innerText();
    await sr('[data-act="jretry:7"]').click(); await page.waitForTimeout(300);
    await sr('[data-act="watch:41"]').first().click(); await page.waitForTimeout(700); const seen = await sheet();
    const box = await sr('dialog').evaluate(d => { const r = d.getBoundingClientRect(), over = [...d.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.width && !e.closest('pre') && (b.left < r.left - .5 || b.right > r.right + .5); }).map(e => e.tagName + '.' + e.className); return { left: r.left, right: innerWidth - r.right, over: over.slice(0, 3).join(), text: Math.min(...[...d.querySelectorAll('.rail li')].map(e => parseFloat(getComputedStyle(e).fontSize))) }; });
    round = 1; await sr('dialog [data-act="redo:41"]').waitFor(); const failed = await sheet(); await sr('dialog [data-act="redo:41"]').click(); await page.waitForTimeout(700); const again = await sheet();
    job.status = 'done'; job.steps[1].status = job.steps[2].status = 'done'; await page.evaluate(() => localStorage.setItem('lang', 'en')); await page.reload(); await page.waitForSelector('#dx article'); await page.waitForTimeout(500); const en = await sr('#page').innerText();
    return [!errs.length || errs.join(' | '), /ทำไม่สำเร็จ: ผู้ให้บริการโมเดลตอบช้าเกินไป\s\(524\) ลองใหม่ได้เลย/.test(thread) && !/upstream|แอดมิน|Start the plan/.test(thread) && /เริ่มตามแผน/.test(thread) || 'thread: ' + thread.slice(-420),
      /ปิดหน้านี้หรือปิดแอปได้ งานทำต่อเอง/.test(thread) && /ลองขั้นที่ไม่สำเร็จใหม่/.test(thread) || 'plan card: ' + thread.slice(0, 500), acts('/api/dex/job/7') === 'retry' || 'whole job sent ' + acts('/api/dex/job/7'),
      /ดูงานสด/.test(seen) && /กำลังคิด…/.test(seen) && /ผู้ช่วย 1 ตัว/.test(seen) && /ปิดหน้านี้หรือปิดแอปได้/.test(seen) && !/Think|helper|Main Dex|chars|working/i.test(seen) || 'live sheet: ' + seen.slice(0, 400),
      box.left >= 0 && box.right >= 0 && !box.over && box.text >= 13 || 'sheet at 360 px: ' + JSON.stringify(box), /ไม่สำเร็จ · ใช้เวลา 2:11/.test(failed) && /ตอบช้าเกินไป/.test(failed) && !/did not answer|Failed/.test(failed) || 'failed sheet: ' + failed.slice(0, 400),
      acts('/api/dex/item/41') === 'retry' && /กำลังคิด…/.test(again) || 'one step sent ' + acts('/api/dex/item/41') + ' then ' + again.slice(0, 200),
      /Finished, but 1 step did not work\./.test(en) && /The model provider took too long to answer\s\(524\)\. Try again\./.test(en) && /Retry the failed step/.test(en) && !/[\u0E01-\u0E3A\u0E40-\u0E7F]/.test(en.replace('ทำเว็บร้านกาแฟ', '')) || 'English page: ' + en.slice(0, 700)];
  }],
  ['OpenDex tools: the job page tells every step in plain words with its pictures and details, a picture goes with the task, and Studio groups the tools with 44 px rows', async () => {
    const now = Date.now(), dex = { id: 4, name: 'Fin', role: 'design', glyph: 'spark', color: '#b55031', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready' };
    const px = '/api/img/1/aa.jpg', steps = [{ id: 1, k: 'see', q: 'shop-zz.dev', st: 'ok', n: 0, at: 0, ms: 2100, p: [['pc', px], ['phone', px]], more: 1 }, { id: 2, k: 'pkg', q: 'react', st: 'ok', n: 1, bad: 1, at: 2200, ms: 900 }, { id: 3, k: 'adv', q: 'Is a lock needed?', app: 'Astra', st: 'ok', b: 1.25, at: 3000, ms: 1500 }];
    const msgs = [{ id: 1, dex_id: 4, who: 0, kind: 'text', body: 'Look', data: { pics: [px] }, at: now }, { id: 2, dex_id: 4, who: 4, kind: 'report', body: 'Ready.', data: { task_id: 9, steps: 3 }, at: now }], all = ['web_search', 'web_fetch', 'see_page', 'find_fix'];
    const studio = { id: 4, rev: 3, config: { ...dex, custom: '', tools: all, toolset: 2, connectors: [{ id: 5, tools: ['parcel_price'] }], skills: [], api: [], rules: [], memoryEnabled: false, scheduled: false, subagents: 4 } };
    const { page, errs, calls } = await open('/dex?id=4', { init: () => { try { localStorage.setItem('lang', 'en'); } catch { /* */ } }, '/api/dex': { allowed: true, max: 8, hops: 6, rules: [], dexes: [dex], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] }, '/api/dex/thread/4': { msgs, busy: false }, '/api/dex/live/9': q => /steps=1/.test(q.url()) ? { steps: { main: [{ ...steps[0], a: { url: 'https://shop-zz.dev' }, r: 'HTTP 200' }] } } : { task: { id: 9, dex_id: 4, title: 'Cafe', status: 'done', started_at: now - 9e3, done_at: now }, stage: 'done', stages: [], steps, main: { chars: 0, tail: '' }, lanes: [], now }, '/api/dex/item/9/files': { files: [] },
      '/api/dex/4/studio': studio, '/api/dex/apis': { apis: [] }, '/api/dex/vault': { keys: [] }, '/api/dex/library': { skills: [], connectors: [{ id: 5, name: 'My tools', own: true, tools: ['parcel_price', 'post_note'], titles: { parcel_price: 'Parcel price', post_note: 'Post note' } }] }, '/api/connectors': { mine: [], directory: [] }, '/api/dex/4/run': { ok: true } });
    page.setDefaultTimeout(6000); await page.setViewportSize({ width: 360, height: 760 }); const sr = s => page.locator('#dx ' + s); await sr('[data-act="watch:9"]').waitFor(); const label = await sr('[data-act="watch:9"]').innerText(), mine = await sr('.mine img').count();
    await sr('[data-act="watch:9"]').click(); await sr('.did li').nth(2).waitFor(); const did = await sr('.did').first().innerText(), shots = await sr('.did .shots img').count(); await sr('.did summary').first().click(); await page.waitForTimeout(400); const more = await sr('.did details').first().innerText();
    const box = await sr('dialog').evaluate(d => ({ over: d.scrollWidth - d.clientWidth, low: Math.min(...[...d.querySelectorAll('.did summary, .did .stepHead')].map(e => e.getBoundingClientRect().height)) })); await sr('dialog').evaluate(d => d.close());
    await page.setInputFiles('#dx #docfile', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64') }); await sr('.docChip img').waitFor(); await sr('#compose textarea').fill('Like this'); await sr('#compose [data-act=send]').click(); await page.waitForTimeout(500); const sent = JSON.parse(calls.find(c => c.p === '/api/dex/4/run')?.body || '{}');
    await page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'studio:4'; document.querySelector('#dx').shadowRoot.querySelector('.app').append(b); b.click(); b.remove(); }); await sr('[data-act="ssec:tools"]').click(); await sr('.toolSet').first().waitFor();
    const sets = await sr('.toolSet legend').allInnerTexts(), rows = await sr('.toolSet .tick').evaluateAll(l => Math.min(...l.map(e => e.getBoundingClientRect().height))), on = await sr('.toolSet input:checked').evaluateAll(l => l.map(e => e.value)), wide = await sr('#scroll').evaluate(e => e.scrollWidth - e.clientWidth); await sr('input[value=use_page]').check(); await sr('input[value=post_note]').check(); await sr('#stools button.primary').click(); await page.waitForTimeout(400); const put = JSON.parse(calls.find(c => c.m === 'PUT' && c.p === '/api/dex/4/studio')?.body || '{}').config || {};
    return [!errs.length || errs.join(' | '), /What it did · 3 steps/.test(label) || 'button: ' + label, mine === 1 || 'attached picture not shown', /Looked at the site shop-zz\.dev/.test(did) && /Checked packages react/.test(did) && /1 to fix/.test(did) && /Asked Astra/.test(did) && /฿1\.25/.test(did) || 'steps: ' + did, shots === 2 || shots + ' pictures', /HTTP 200/.test(more) || 'details: ' + more, box.over <= 0 && box.low >= 44 || JSON.stringify(box),
      sent.text === 'Like this' && /^data:image\/jpeg;base64,/.test(sent.pictures?.[0] || '') || 'sent ' + JSON.stringify(sent).slice(0, 120), sets.join() === 'Web,Coding,Pictures,Extra help, costs more,Tools you made' || sets.join(), rows >= 44 && wide <= 0 || `rows ${rows}, wider by ${wide}`, on.join() === [...all, 'parcel_price'].join() || on.join(), put.tools?.join() === 'web_search,web_fetch,see_page,use_page,find_fix' && JSON.stringify(put.connectors) === '[{"id":5,"tools":["parcel_price","post_note"]}]' || JSON.stringify(put)];
  }],
  ['OpenDex: a ready-made Designer thinks with a text model (Auto) and picture models are not offered as a Dex\'s model', async () => {
    const me = ME(false); me.models = [...me.models, { id: 77, name: 'Picture Maker Image 2', provider: 'image' }];
    const { page, errs, calls } = await open('/dex', { '/api/me': me, '/api/dex': { allowed: true, max: 8, hops: 6, rules: [], dexes: [], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] }, '/api/dex/inbox': { needs: 0, items: [] }, '/api/dex/thread/0': { msgs: [], busy: false } });
    page.setDefaultTimeout(6000); await page.waitForTimeout(700); const sr = s => page.locator('#dx ' + s);
    await sr('[data-act="new"]').first().dispatchEvent('click'); await page.waitForTimeout(300); await sr('.templates button', { hasText: 'Designer' }).filter({ hasText: 'Designer' }).first().click(); await page.waitForTimeout(200);
    const names = await sr('#builder select[name=model] option').allInnerTexts(); await sr('#builder button.primary').click(); await page.waitForTimeout(300); const made = calls.filter(c => c.m === 'POST' && c.p === '/api/dex').map(c => JSON.parse(c.body))[0] || {};
    return [!errs.length || errs.join(' | '), names.length > 1 && !names.some(n => /Picture Maker/.test(n)) || 'models offered: ' + names.join(), made.role === 'design' && made.model === 'auto' || 'saved: ' + JSON.stringify(made).slice(0, 300)];
  }],
  ['OpenDex: the Dex thread shows findings, hand-offs and the Lead plan, approving posts once, a message queues a task and a new site Dex is created from the form', async () => {
    const dx = (id, name, role, glyph, color, o = {}) => ({ id, name, role, glyph, color, goal: 'g', kind: role === 'site' ? 'url' : 'apps', watch: role === 'site' ? 'https://field.example/' : '', budget: 40, every: 1, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Watching', ...o });
    const dexes = [dx(1, 'Site keeper', 'site', 'web', '#347469'), dx(2, 'Repo keeper', 'repo', 'code', '#526697'), dx(3, 'Lead', 'lead', 'spark', '#b55031', { budget: 60 })];
    const now = Date.now(), steps = [{ id: 21, dex_id: 1, title: 'Check the pages', status: 'planned', est: 5, cost: 0 }, { id: 22, dex_id: 2, title: 'Build the section', status: 'planned', est: 9, cost: 0 }];
    const D = { allowed: true, max: 8, hops: 6, rules: ['Read code', 'Read the site', 'Run tests', 'Open a branch', 'Open a draft PR', 'Write a draft fix', 'Build a preview', 'Summarise', 'Merge'], dexes, connectors: ['GitHub'], sites: [], log: [], usage: { plan_pct: 12, week: 3 },
      items: [{ id: 5, dex_id: 1, sev: 'fix', title: '1 broken link on /', body: '/docs returned 404', next: 'Draft link fixes', status: 'new', at: now - 6e5 }],
      approvals: [{ id: 9, dex_id: 2, sev: 'fix', title: 'GitHub · merge_pull_request', body: 'Merging PR 42.', status: 'new', at: now, server: 'GitHub', tool: 'merge_pull_request', args: { pull_number: 42 } }],
      tasks: [{ id: 30, dex_id: 2, title: 'Fix the footer', status: 'working', from_dex: 1, thread: 1, at: now }, ...steps.map(s => ({ ...s, job_id: 7, from_dex: 3, thread: 3, at: now }))],
      jobs: [{ id: 7, lead_id: 3, thread: 3, title: 'Portfolio', cap: 60, hops: 0, status: 'planned', steps, spent: 0, est: 14 }] };
    const msgs = [{ id: 1, dex_id: 1, who: 1, kind: 'finding', body: '1 broken link on /', data: { item_id: 5 }, at: now - 6e5 }, { id: 2, dex_id: 1, who: 1, kind: 'handoff', body: 'Fix the footer', data: { from: 1, to: 2, item_id: 30 }, at: now - 5e5 }];
    const { page, errs, calls } = await open('/dex?id=1', { '/api/dex': D, '/api/dex/thread/1': { msgs, busy: false }, '/api/dex/thread/3': { msgs: [{ id: 3, dex_id: 3, who: 3, kind: 'plan', body: 'Portfolio', data: { job_id: 7 }, at: now }], busy: false }, '/api/dex/item/9': { ok: true, status: 'done' }, '/api/dex/1/run': { ok: true, task_id: 31, status: 'queued' }, '/api/dex/thread/0': { msgs: [], busy: false } });
    await page.waitForSelector('#dx article'); const sr = s => page.locator('#dx ' + s);
    const thread = await sr('#page').innerText();
    await sr('#compose textarea').fill('Check again'); await sr('#compose [data-act=send]').click(); await page.waitForTimeout(300);
    const sent = calls.filter(c => c.m === 'POST' && c.p === '/api/dex/1/run').map(c => JSON.parse(c.body));
    await sr('[data-act="pick:-1"]').dispatchEvent('click'); await page.waitForTimeout(300); await sr('[data-act="team:Tasks"]').dispatchEvent('click'); await page.waitForTimeout(300); const tasks = await sr('#page').innerText();
    await sr('[data-act="approve:9"]').click(); await page.waitForTimeout(300);
    const dec = calls.filter(c => c.m === 'POST' && c.p === '/api/dex/item/9').map(c => JSON.parse(c.body));
    await sr('[data-act="new"]').dispatchEvent('click'); await sr('[data-act="tpl:1"]').click(); await sr('input[name=url]').fill('https://shop.example/'); await sr('#builder button.primary').click(); await page.waitForTimeout(300);
    const made = calls.filter(c => c.m === 'POST' && c.p === '/api/dex').map(c => JSON.parse(c.body))[0] || {};
    return [!errs.length || errs.join(' | '), /1 broken link/.test(thread) && /@Repo keeper/.test(thread) && /Picked up|รับงานแล้ว/.test(thread) || 'thread: ' + thread.slice(0, 300),
      sent.length === 1 && sent[0].text === 'Check again' || 'message: ' + JSON.stringify(sent), /(Needs you|รอคุณ)[\s\S]*merge_pull_request[\s\S]*Portfolio[\s\S]*(Start plan|เริ่ม)/.test(tasks) || 'tasks: ' + tasks.slice(0, 300),
      dec.length === 1 && dec[0].action === 'approve' || 'approve: ' + JSON.stringify(dec),
      made.kind === 'url' && made.role === 'site' && made.watch === 'https://shop.example/' && made.name === 'Site keeper' && Array.isArray(made.alone) || 'create body: ' + JSON.stringify(made)];
  }],
  ['+ menu keeps only the popular tools; Skills and Prompt library open from the Ctrl+K command bar; removed modes cannot stay stuck on', async () => {
    const { page, errs, calls } = await open('/chat', { init: () => { try { localStorage.setItem('pcAgent', '0'); localStorage.setItem('tutor', '1'); localStorage.setItem('bon', '1'); } catch { /* private mode */ } } });
    const list = () => page.evaluate(() => [...document.querySelectorAll('.v-open [data-v]')].map(b => b.dataset.v)); await page.click('#plus'); await page.waitForSelector('.v-open [data-v=web]'); const rows = await list(); await page.click('.v-open [data-more]'); await page.waitForTimeout(400); const more = await list(); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    const stuck = await page.evaluate(() => [localStorage.getItem('tutor'), localStorage.getItem('bon'), !!document.querySelector('#flags [data-flag=tut], #flags [data-flag=bon]')]);
    await page.keyboard.press('Control+k'); await page.waitForSelector('#cmdk [role=option]'); await page.locator('#cmdk input').fill('prompt library'); await page.waitForTimeout(400);
    await page.keyboard.press('Enter'); await page.waitForTimeout(700); const sheet = await page.evaluate(() => document.querySelector('.sheet')?.getAttribute('aria-label') || '');
    return [!errs.length || errs.join(' | '), !rows.some(v => ['tut', 'voice', 'bon', 'skl', 'prm', 'exp', 'meet'].includes(v)) || 'old rows still in + menu: ' + rows.join(','), rows.includes('web') || 'web search row missing: ' + rows.join(','), more.includes('skl') && more.includes('prm') && !more.some(v => ['tut', 'voice', 'bon'].includes(v)) || 'second page: ' + more.join(','),
      (stuck[0] == null && stuck[1] == null && !stuck[2]) || 'removed modes still on: ' + JSON.stringify(stuck), /prompt/i.test(sheet) || 'prompt library did not open from Ctrl+K: ' + sheet, calls.length >= 0];
  }],
  ['bugs: the same chat is being answered on another device, so the message waits in line, that answer is shown, then the message is sent', async () => {
    let list = [{ role: 'user', content: 'hi', id: 1 }, { role: 'assistant', content: 'hello', id: 2 }]; const { page, errs } = await open('/chat?c=7', { init: STREAM, '/api/chats/7': () => list }); await page.waitForTimeout(600);
    const start = await page.evaluate(() => { if (chat.id !== 7) return chatView(7).then(() => chat.id); return 7; }); await page.waitForTimeout(400); list = [...list, { role: 'user', content: 'from my phone', id: 3 }];
    await page.evaluate(() => { window.__refuse = { error: 'busy', busy: true, live: true }; }); await page.fill('#t', 'from my computer'); await page.click('#go'); await page.waitForFunction(() => window.__s.at(-1)?.b.resume, null, { timeout: 4000 });
    await page.evaluate(() => window.__s.at(-1).send({ t: 'answer for the phone' })); await page.waitForTimeout(300); const mid = await page.evaluate(() => [document.querySelector('#msgs, .msgs')?.innerText || document.body.innerText, document.querySelector('.cq-item')?.innerText || '']);
    await page.evaluate(() => { const s = window.__s.at(-1); s.send({ done: true, mid: 4 }); s.end(); }); await page.waitForFunction(() => window.__s.at(-1).b.text === 'from my computer', null, { timeout: 5000 }); await page.evaluate(() => window.__s.at(-1).end());
    return [!errs.length || errs.join(' | '), start === 7 || 'chat not open: ' + start, /from my phone/.test(mid[0]) && /answer for the phone/.test(mid[0]) || 'the other device\'s answer is not shown', /from my computer/.test(mid[1]) || 'message not in line: ' + mid[1]];
  }],
  // ---------- แผงรันของโหมด Code และ Kyber Design ----------
  ['Code: the Console names the real file and line, groups repeats, filters, runs a command in the page and hands an error to the AI', async () => {
    const files = [{ path: 'index.html', content: '<!doctype html>\n<html><head><title>Shop</title></head>\n<body><h1>Shop</h1>\n<script src="app.js"></script></body></html>' }, { path: 'app.js', content: 'for (let i = 0; i < 3; i++) console.log("loading");\nconsole.warn("big picture");\nfunction pay() {\n  document.querySelector("#total").textContent = "1";\n}\npay();\n' }];
    const { page, errs } = await open('/code?p=1', { init: STREAM, '/api/projects/1': { id: 1, name: 'Shop', instructions: '', gh: null, files } }); const own = () => errs.filter(x => !/Cannot set properties of null/.test(x)); // error ของหน้าที่รันอยู่ในกรอบ: ตั้งใจให้เกิด
    await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => { IDE.active = 'index.html'; return run(); }); await page.waitForFunction(() => IDE.logs.some(l => l.type === 'error'), null, { timeout: 8000 }); await page.click('[data-rtab=con]');
    const rows = await page.evaluate(() => [...document.querySelectorAll('.kc-row')].map(r => [r.dataset.t, r.querySelector('.kc-m').innerText, r.querySelector('.kc-n')?.innerText || '', r.querySelector('.kc-at')?.innerText || ''].join('|')));
    await page.click('.kc-f [data-f=error]'); const only = await page.locator('.kc-row').count(); await page.click('.kc-f [data-f=all]');
    await page.fill('#con-i', 'document.title + 1'); await page.press('#con-i', 'Enter'); await page.waitForFunction(() => document.querySelector('.kc-row[data-t=out]'), null, { timeout: 4000 }); const out = await page.locator('.kc-row[data-t=out] .kc-m').innerText();
    await page.click('[data-rtab=prob]'); const prob = await page.locator('#probs').innerText(); await page.click('[data-rtab=con]'); await page.click('.kc-row[data-t=error] .kc-fix'); await page.waitForFunction(() => window.__s.length === 1, null, { timeout: 5000 }); const asked = await page.evaluate(() => JSON.stringify(window.__s[0].b)); await page.evaluate(() => window.__s[0].end());
    return [!own().length || own().join(' | '), rows.includes('log|loading|3|app.js:1') || 'rows: ' + rows.join(' ; '), rows.includes('warn|big picture||app.js:2') || 'warn: ' + rows.join(' ; '), rows.some(r => /^error\|.*textContent.*\|\|app\.js:4$/.test(r)) || 'error: ' + rows.join(' ; '), only === 1 || 'filter shows ' + only, out.trim() === 'Shop1' || 'command gave ' + out, /app\.js/.test(prob) && /บรรทัด 4/.test(prob) || 'problems: ' + prob.slice(0, 160), /textContent/.test(asked) && /app\.js:4/.test(asked) || 'the AI did not get the place: ' + asked.slice(0, 300)];
  }],
  ['Kyber Design in Code: a locked part is put back when the AI changes it, one of three versions can be used, and a part can be removed without the AI', async () => {
    const html = '<!doctype html><html><head><title>Shop</title></head><body style="margin:0;padding:20px;font:18px sans-serif"><h1>Bread</h1><p class="intro">Fresh every day</p><a class="btn" href="#m">See menu</a><p id="m">Menu</p></body></html>', files = [{ path: 'index.html', content: html }], got = [];
    const { page, errs } = await open('/code?p=1', { init: STREAM, '/api/projects/1': { id: 1, name: 'Shop', instructions: '', gh: null, files } }); await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => { IDE.active = 'index.html'; return run(); }); await page.waitForSelector('.kd [data-tool=mark]'); await page.waitForTimeout(700);
    const src = () => page.evaluate(() => IDE.files.get('index.html')), tap = async sel => { await page.evaluate(() => setPane('run')); if (!await page.locator('.kd [data-tool=mark][aria-pressed=true]').count()) await page.click('.kd [data-tool=mark]'); await page.waitForTimeout(500); const f = page.frames().filter(x => /preview\.html/.test(x.url())).at(-1), box = await page.locator('#out iframe').last().boundingBox(), r = await f.evaluate(q => { const b = document.querySelector(q).getBoundingClientRect(); return [b.x + Math.min(b.width / 2, 40), b.y + b.height / 2, innerWidth]; }, sel), k = box.width / r[2]; await page.mouse.click(box.x + r[0] * k, box.y + r[1] * k); await page.waitForSelector('.kd .kd-note', { timeout: 5000 }); };
    let n = 0; const asks = [], reply = async t => { await page.waitForFunction(k => window.__s.length > k, n, { timeout: 12000 }); asks.push(await page.evaluate(([k, x]) => { const s = window.__s[k]; s.send({ t: x }); s.send({ done: true, mid: 10 + k }); s.end(); return s.b.text; }, [n, t])); n++; return asks.at(-1); };
    const settle = async () => { for (let i = 0, quiet = 0; i < 40 && quiet < 5; i++) { await page.waitForTimeout(300); if (await page.evaluate(k => window.__s.length > k, n)) { await reply('Looks right.'); quiet = 0; } else quiet = await page.evaluate(() => !!KD.S.looking || !!document.querySelector('.kd-run')) ? 0 : quiet + 1; } };
    await tap('h1'); await page.click('.kd [data-k=lock]'); await page.waitForTimeout(300); got.push(/1 locked part|ล็อกไว้ 1/.test(await page.locator('.kd').innerText()) || 'the lock is not shown');
    await tap('.btn'); await page.fill('.kd .kd-note', 'other words'); await page.click('.kd [data-k=send]'); const q1 = await reply('Done\n```html path=index.html\n' + html.replace('<h1>Bread</h1>', '<h1 class="x">Loud Bread</h1>').replace('See menu', 'Look at the menu') + '\n```');
    await page.waitForFunction(() => /Look at the menu/.test(IDE.files.get('index.html')) && /<h1>Bread<\/h1>/.test(IDE.files.get('index.html')), null, { timeout: 9000 }).catch(() => {}); const h1 = await src(); got.push(/ล็อก/.test(q1) && /h1/.test(q1) || 'the AI is not told about the lock: ' + q1.slice(0, 600), /<h1>Bread<\/h1>/.test(h1) || 'the locked part stayed changed: ' + h1, /Look at the menu/.test(h1) || 'the asked change is missing: ' + h1);
    await settle(); await tap('.intro'); await page.click('.kd [data-k=vers]'); const v = n => '```html version=' + n + '\n<!-- Look ' + n + ' -->\n<style>.in' + n + '{letter-spacing:' + n + 'px}</style>\n<p class="intro in' + n + '">Fresh every day, no. ' + n + '</p>\n```'; const q2 = await reply([1, 2, 3].map(v).join('\n')); await page.waitForSelector('.kd [data-v="2"]', { timeout: 9000 }); await page.click('.kd [data-v="2"]'); await page.waitForTimeout(400);
    const seen = await page.frames().filter(x => /preview\.html/.test(x.url())).at(-1).evaluate(() => document.body.innerText), before = await src(); await page.click('.kd [data-k=take]'); await page.waitForFunction(() => /no\. 2/.test(IDE.files.get('index.html')), null, { timeout: 6000 }).catch(() => {}); const h2 = await src(); got.push(/no\. 2/.test(seen) || 'version 2 is not shown on the page: ' + seen, !/no\. 2/.test(before) || 'saved before it was chosen', /no\. 2/.test(h2) && !/no\. [13]/.test(h2) && /letter-spacing: ?2px/.test(await page.evaluate(() => [...IDE.files.values()].join('\n'))) || 'version 2 not saved: ' + h2);
    await settle(); const sent = n; await tap('#m'); await page.click('.kd [data-k=del]'); await page.waitForFunction(() => !/id="m"/.test(IDE.files.get('index.html')), null, { timeout: 6000 }).catch(() => {}); const h3 = await src(); await page.waitForTimeout(900); await page.click('.kd [data-k=undo]').catch(() => got.push('no undo after removing')); await page.waitForFunction(() => /id="m"/.test(IDE.files.get('index.html')), null, { timeout: 6000 }).catch(() => {});
    return [!errs.length || errs.join(' | '), ...got, !/id="m"/.test(h3) && /See|Look/.test(h3) || 'not removed: ' + h3, /id="m"/.test(await src()) || 'undo did not bring it back', await page.evaluate(() => window.__s.length) === sent || 'removing asked the AI', /version=1/.test(q2) || 'three versions not asked for: ' + q2.slice(0, 300)];
  }],
  ['Kyber Design in Code: tap a part, say what to change, and the AI gets the file, the element and a rule to leave the rest', async () => {
    const files = [{ path: 'index.html', content: '<!doctype html><html><head><title>Shop</title><link rel="stylesheet" href="style.css"></head><body><h1>Bread</h1><a class="btn" href="#m">See menu</a><p id="m">Menu</p></body></html>' }, { path: 'style.css', content: 'body { background: #fff; color: #222; }\n.btn { background: #b4552d; color: #fff; padding: 14px 22px; border-radius: 12px; display: inline-block; }\n' }];
    const { page, errs, calls } = await open('/code?p=1', { init: STREAM, '/api/projects/1': { id: 1, name: 'Shop', instructions: '', gh: null, files } }); await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => { IDE.active = 'index.html'; return run(); }); await page.waitForSelector('.kd [data-tool=mark]'); await page.waitForTimeout(700);
    await page.click('.kd [data-tool=mark]'); await page.waitForTimeout(400); const f = page.frames().find(x => /preview\.html/.test(x.url())), box = await page.locator('#out iframe').boundingBox(), r = await f.evaluate(() => { const b = document.querySelector('.btn').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, innerWidth]; }), k = box.width / r[2]; await page.mouse.click(box.x + r[0] * k, box.y + r[1] * k);
    await page.waitForSelector('.kd .kd-note'); await page.fill('.kd .kd-note', 'bigger'); await page.click('.kd [data-k=send]'); await page.waitForFunction(() => window.__s.length === 1, null, { timeout: 9000 }); const q = await page.evaluate(() => window.__s[0].b.text); await page.evaluate(() => { window.__s[0].send({ done: true, mid: 3 }); window.__s[0].end(); }); await page.waitForTimeout(500);
    await page.evaluate(() => { setPane('run'); }); await page.click('.kd [data-tool=style]'); await page.waitForSelector('.kd [data-set^="round:"]'); await page.evaluate(() => document.querySelector('.kd [data-set="round:0"]').click()); await page.waitForFunction(() => /border-radius: 0/.test(IDE.files.get('style.css') || ''), null, { timeout: 6000 }).catch(() => {}); const css = await page.evaluate(() => IDE.files.get('style.css')), asks = await page.evaluate(() => window.__s.length);
    await page.setViewportSize({ width: 1280, height: 760 }); await page.evaluate(() => { setPane('run'); runTab('con'); }); if (!await page.locator('.kd .kd-style').count()) await page.click('.kd [data-tool=style]'); await page.waitForTimeout(700); const [top, stage] = await page.evaluate(() => [document.querySelector('.kd .kd-p:has(.kd-style)').getBoundingClientRect().top, document.querySelector('#out').getBoundingClientRect().top]);
    return [!errs.length || errs.join(' | '), top >= stage || `the style panel starts ${Math.round(stage - top)} px above the preview when the Console is open`, /bigger/.test(q) && /index\.html/.test(q) && /style\.css/.test(q) && /See menu/.test(q) || 'message: ' + q.slice(0, 500), /border-radius: 0/.test(css) || 'roundness not saved: ' + css, asks === 1 || 'style change asked the AI', calls.length > 0];
  }],
  ['Artifact in chat: the card shows the page, the whole card opens it, and a clean page ends with the AI saying it checked', async () => {
    const html = '<!doctype html><html lang="en"><head><title>Tea</title><meta name="viewport" content="width=device-width"><style>body{margin:0;padding:24px;font:16px/1.6 sans-serif;color:#222;background:#fff}h1{font-size:32px}</style></head><body><h1>Tea house</h1><p>Open every day from nine.</p></body></html>';
    const { page, errs } = await open('/chat', { init: STREAM, '/api/artifacts/1': { id: 1, title: 'Tea house', ver: 2, shown: 2, chat_id: 7, html, versions: [{ ver: 2 }, { ver: 1 }] }, '/api/artifacts/frame': { _html: "<!DOCTYPE html><html><body><script>addEventListener('message',e=>{if(e.source!==parent||!e.data||typeof e.data.html!=='string')return;document.open();document.write(e.data.html);document.close()});parent.postMessage({ready:true},'*')</script></body></html>" } });
    await page.fill('#t', 'make a tea page'); await page.click('#go'); await page.waitForFunction(() => window.__s.length === 1); await page.evaluate(() => { const s = window.__s[0]; s.send({ chat_id: 7 }); s.send({ t: 'Done.\n\n[[art:1|1|Tea house]]\n\n\n[[art:1|2|Tea house]]\n' }); s.send({ done: true, mid: 5 }); s.end(); });
    await page.waitForSelector('.ak[data-ak]'); const card = await page.locator('.ak[data-ak]').first().innerText(); await page.waitForFunction(() => chat.msgs.at(-1).look?.end, null, { timeout: 25000 }).catch(() => {}); const look = await page.evaluate(() => chat.msgs.at(-1).look?.end || ''), said = await page.locator('.kd-card').last().innerText().catch(() => ''), asks = await page.evaluate(() => window.__s.length);
    { const v = page.locator('.ak .ak-view').first(); await v.scrollIntoViewIfNeeded(); const b = await v.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); } await page.waitForTimeout(900); const open1 = await page.evaluate(() => [!document.querySelector('#canvas').hidden, document.querySelector('#cv-t')?.innerText]);
    const cards = await page.evaluate(() => [...document.querySelectorAll('.msg .ak, .msg .ak-s')].map(x => x.dataset.v || x.dataset.artv).join()); return [!errs.length || errs.join(' | '), cards === '2' || 'one answer that changed its page twice shows cards for versions ' + cards, /Tea house/.test(card) || 'card: ' + card, look === 'ok' || 'check ended: ' + look, /ตรวจแล้ว/.test(said) || 'card says: ' + said, asks === 1 || 'a clean page called the AI again', open1[0] && /Tea house/.test(open1[1] || '') || 'panel: ' + JSON.stringify(open1)];
  }],
  ['Artifact in chat: pale text alone is fixed by the page itself, saved into the same version, and the AI is not called', async () => {
    const html = '<!doctype html><html lang="en"><head><title>Tea</title><meta name="viewport" content="width=device-width"><style>:root{--muted:#8a9a90}body{margin:0;padding:24px;font:16px/1.6 sans-serif;color:#222;background:#fff}p{color:var(--muted)}.btn{display:inline-block;background:#c0702f;color:#fff;padding:14px 22px}</style></head><body><h1>Tea house</h1><p>Open every day from nine.</p><a class="btn" href="#top" id="top">Order</a></body></html>';
    const { page, errs, calls } = await open('/chat', { init: STREAM, '/api/artifacts/3': { id: 3, title: 'Tea house', ver: 1, shown: 1, chat_id: 7, html, versions: [{ ver: 1 }] }, '/api/artifacts/frame': { _html: "<!DOCTYPE html><html><body><script>addEventListener('message',e=>{if(e.source!==parent||!e.data||typeof e.data.html!=='string')return;document.open();document.write(e.data.html);document.close()});parent.postMessage({ready:true},'*')</script></body></html>" } });
    await page.fill('#t', 'make a tea page'); await page.click('#go'); await page.waitForFunction(() => window.__s.length === 1); await page.evaluate(() => { const s = window.__s[0]; s.send({ chat_id: 7 }); s.send({ t: 'Done.\n\n[[art:3|1|Tea house]]\n' }); s.send({ done: true, mid: 5 }); s.end(); });
    await page.waitForFunction(() => chat.msgs.at(-1).look?.end, null, { timeout: 40000 }).catch(() => {}); const [end, asks] = await page.evaluate(() => [chat.msgs.at(-1).look?.end || '', window.__s.length]), said = await page.locator('.kd-card').last().innerText().catch(() => ''), put = calls.filter(c => c.m === 'PUT' && c.p === '/api/artifacts/3').map(c => JSON.parse(c.body));
    return [!errs.length || errs.join(' | '), asks === 1 || 'the AI was called again', end === 'ok' || 'check ended: ' + end + ' ' + said, put.length === 1 && put[0].into === 1 && put[0].mend === 1 && !/#8a9a90|#c0702f/.test(put[0].html) || 'saved: ' + JSON.stringify(put).slice(0, 700), /2 จุด/.test(said) || 'card says: ' + said];
  }],
  ['Publishing a site with a key in its files: nothing goes public until the owner chooses, and the AI can be asked to take it out', async () => {
    const art = { id: 3, title: 'Tea house', ver: 1, shown: 1, chat_id: 7, html: '<h1>Tea</h1>', versions: [{ ver: 1 }] }, { page, errs } = await open('/chat', { init: STREAM, '/api/artifacts/3': art, '/api/sites': { sites: [{ id: 9, slug: 'tea', title: 'Tea', src: 'artifact', src_id: 3, ver: 2, status: 'live' }], quota: 3, paid: true } });
    const sent = []; await page.route('**/api/sites/9/publish', async r => { const b = r.request().postDataJSON() || {}; sent.push(b); return b.sure ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"ver":3,"files":1}' }) : r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'no', code: 'leak', leaks: [{ file: 'index.html', line: 48, t: 'A OpenAI key is written in the code', th: 'มี OpenAI key อยู่ในโค้ด' }] }) }); });
    const go = async () => { await page.evaluate(() => { sitePublish({ src: 'artifact', src_id: 3, title: 'Tea' }); }); await page.click('#spu'); await page.waitForSelector('.leaks li'); };
    await go(); const said = await page.textContent('.sheet'); await page.click('[data-back]'); await page.waitForSelector('.sheet-bg', { state: 'detached' }); const a = sent.length;
    await go(); await page.click('[data-fix]'); await page.waitForSelector('.sheet-bg', { state: 'detached' }); const box = await page.inputValue('#t'), b = sent.length;
    await go(); await page.click('[data-sure]'); await page.waitForSelector('.sheet-bg', { state: 'detached' }); const toastText = await page.textContent('.toast').catch(() => '');
    return [!errs.length || errs.join(' | '), /index\.html/.test(said) && /48/.test(said) || 'does not say where: ' + said, (a === 1 && b === 2 && !sent.slice(0, 3).some(x => x.sure)) || 'published too early ' + JSON.stringify(sent), /index\.html/.test(box) || 'the AI is not told: ' + box, sent.length === 4 && sent[3].sure === true || JSON.stringify(sent), /v3/.test(toastText) || 'no word that it is up: ' + toastText];
  }],
  ['Artifact in chat: a page asked to look like a picture keeps the colours of the picture, pale or not', async () => {
    const html = '<!doctype html><html lang="en"><head><title>Tea</title><meta name="viewport" content="width=device-width"><style>body{margin:0;padding:24px;font:16px/1.6 sans-serif;color:#222;background:#fff}p{color:#8a9a90}.btn{display:inline-block;background:#ef4b23;color:#fff;padding:14px 22px}</style></head><body><h1>Tea house</h1><p>Open every day from nine.</p><a class="btn" href="#top" id="top">Order</a></body></html>';
    const { page, errs, calls } = await open('/chat', { init: STREAM, '/api/artifacts/3': { id: 3, title: 'Tea house', ver: 1, shown: 1, chat_id: 7, html, versions: [{ ver: 1 }] }, '/api/artifacts/frame': { _html: "<!DOCTYPE html><html><body><script>addEventListener('message',e=>{if(e.source!==parent||!e.data||typeof e.data.html!=='string')return;document.open();document.write(e.data.html);document.close()});parent.postMessage({ready:true},'*')</script></body></html>" } });
    await page.setInputFiles('#file', { name: 'look.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP8z4APMOGVHbHSAEEsAROxCnMTAAAAAElFTkSuQmCC', 'base64') }); await page.waitForTimeout(700);
    await page.fill('#t', 'ทำหน้าเว็บให้เหมือนรูปนี้'); await page.click('#go'); await page.waitForFunction(() => window.__s.length === 1); await page.evaluate(() => { const s = window.__s[0]; s.send({ chat_id: 7 }); s.send({ t: 'Done.\n\n[[art:3|1|Tea house]]\n' }); s.send({ done: true, mid: 5 }); s.end(); });
    await page.waitForFunction(() => chat.msgs.at(-1).look?.end, null, { timeout: 40000 }).catch(() => {}); const [end, asks, pics] = await page.evaluate(() => [chat.msgs.at(-1).look?.end || '', window.__s.length, window.__s[0].b.images?.length]), put = calls.filter(c => c.m === 'PUT');
    return [!errs.length || errs.join(' | '), pics === 1 || 'the picture was not sent', asks === 1 || 'the AI was called again', end === 'ok' || 'check ended: ' + end, !put.length || 'the page changed a colour by itself: ' + put[0].body.slice(0, 300)];
  }],
  ['Artifact in chat: white words on a pale gradient are found where they stand, the gradient is left to the AI, and words on a see-through card are not reported', async () => {
    const html = '<!doctype html><html lang="en"><head><title>Clay</title><meta name="viewport" content="width=device-width"><style>body{margin:0;font:16px/1.6 sans-serif;color:#2b211a;background:#fffaf4}.hero{background:linear-gradient(135deg,#efe2d2 0%,#e2b996 55%,#7a3512 100%);color:#fff;padding:48px 24px}.card{background:rgba(255,250,244,.95);color:#6f6056;padding:24px;margin-top:40px}</style></head><body><div class="hero"><p>Slow pottery for everyone</p><div class="card"><p>Next class on Saturday</p></div></div><p style="padding:24px">Open every day</p></body></html>';
    const { page, errs, calls } = await open('/chat', { init: STREAM, '/api/artifacts/3': { id: 3, title: 'Clay', ver: 1, shown: 1, chat_id: 7, html, versions: [{ ver: 1 }] }, '/api/artifacts/frame': { _html: "<!DOCTYPE html><html><body><script>addEventListener('message',e=>{if(e.source!==parent||!e.data||typeof e.data.html!=='string')return;document.open();document.write(e.data.html);document.close()});parent.postMessage({ready:true},'*')</script></body></html>" } });
    await page.fill('#t', 'make a clay page'); await page.click('#go'); await page.waitForFunction(() => window.__s.length === 1); await page.evaluate(() => { const s = window.__s[0]; s.send({ chat_id: 7 }); s.send({ t: 'Done.\n\n[[art:3|1|Clay]]\n' }); s.send({ done: true, mid: 5 }); s.end(); });
    await page.waitForFunction(() => window.__s.length === 2, null, { timeout: 40000 }).catch(() => {}); const said = await page.evaluate(() => JSON.stringify(window.__s[1]?.b || '')), put = calls.filter(c => c.m === 'PUT');
    return [!errs.length || errs.join(' | '), /“Slow pottery for everyone” (?:อ่านยาก|is hard)/.test(said) || 'not found: ' + said.slice(0, 400), /gradient|ไล่สี/.test(said) || 'does not say it is a gradient', !/“Next class on Saturday/.test(said) || 'words on the card reported: ' + said.slice(0, 900), !put.length || 'the page changed a colour by itself: ' + put[0].body.slice(0, 300)];
  }],
  ['Artifact in chat: a locked part stays as it was after the panel is closed, the AI is told about it, and an English customer gets an English reply after the check', async () => {
    const make = (h, p) => `<!doctype html><html lang="en"><head><title>Tea</title><meta name="viewport" content="width=device-width"><style>body{margin:0;padding:24px;font:16px/1.6 sans-serif;color:#222;background:#fff}h1{font-size:32px}</style></head><body>${h}<p>${p}</p></body></html>`, pages = { 1: make('<h1>Tea house</h1>', 'Open every day.'), 2: make('<h1 class="big">TEA!!!</h1>', 'Open every day from nine.<a href="#nowhere">Map</a>') }; let ver = 1; const puts = [];
    const { page, errs } = await open('/chat', { init: STREAM, '/api/artifacts/3': (q, u) => { if (q.method() === 'PUT') { const b = JSON.parse(q.postData()); puts.push(b); pages[b.into || ++ver] = b.html; return { id: 3, title: 'Tea', ver, versions: [{ ver }] }; } const v = +new URL(q.url()).searchParams.get('v') || ver; return { id: 3, title: 'Tea', ver, chat_id: 7, html: pages[v], versions: Array.from({ length: ver }, (_, i) => ({ ver: ver - i })) }; }, '/api/artifacts/frame': { _html: "<!DOCTYPE html><html><body><script>addEventListener('message',e=>{if(e.source!==parent||!e.data||typeof e.data.html!=='string')return;document.open();document.write(e.data.html);document.close()});parent.postMessage({ready:true},'*')</script></body></html>" } });
    const answer = async (n, t) => { await page.waitForFunction(k => window.__s.length > k, n, { timeout: 30000 }); return page.evaluate(([k, x]) => { const s = window.__s[k]; s.send({ chat_id: 7 }); s.send({ t: x }); s.send({ done: true, mid: 5 + k }); s.end(); return s.b.text; }, [n, t]); };
    await page.fill('#t', 'make a tea page'); await page.click('#go'); await answer(0, 'Done.\n\n[[art:3|1|Tea]]\n'); await page.waitForFunction(() => chat.msgs.at(-1).look?.end, null, { timeout: 30000 });
    { const v = page.locator('.ak .ak-view').first(); await v.scrollIntoViewIfNeeded(); const b = await v.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); } await page.waitForSelector('.kd [data-tool=mark]'); await page.waitForTimeout(900); await page.click('.kd [data-tool=mark]'); await page.waitForTimeout(400);
    const box = await page.locator('#cv-f').boundingBox(), f = await page.locator('#cv-f').elementHandle().then(h => h.contentFrame()), r = await f.evaluate(() => { const b = document.querySelector('h1').getBoundingClientRect(); return [b.x + 30, b.y + b.height / 2, innerWidth]; }), k = box.width / r[2]; await page.mouse.click(box.x + r[0] * k, box.y + r[1] * k); await page.waitForSelector('.kd [data-k=lock]'); await page.click('.kd [data-k=lock]'); await page.waitForTimeout(200); await page.click('#cv-x'); await page.waitForTimeout(300);
    await page.fill('#t', 'say when it opens'); await page.click('#go'); await page.waitForFunction(() => window.__s.length > 1); ver = 2; const q = await answer(1, 'Done.\n\n[[art:3|2|Tea]]\n'), shown = await page.locator('.msg.user .b').last().innerText(), check = await answer(2, 'Fixed.');
    return [!errs.length || errs.join(' | '), /ล็อก/.test(q) && /id=3 .*h1/.test(q) && /in English\.\]$/.test(q) || 'the AI is not told about the lock: ' + q, shown.trim() === 'say when it opens' || 'the bubble shows: ' + shown, puts.some(b => b.into === 2 && b.mend === 1 && b.html.includes('<h1>Tea house</h1>') && b.html.includes('from nine')) || 'the locked part was not put back: ' + JSON.stringify(puts).slice(0, 600), /^ตรวจผลลัพธ์อัตโนมัติ/.test(check) && /in English\.\]$/.test(check) || 'the check does not ask for an English reply: ' + check.slice(-300)];
  }],
  ['Artifact in chat on a phone: a page with a fault goes back to the AI with the number of its Artifact, the panel still closed', async () => {
    const html = '<!doctype html><html lang="en"><head><title>Tea</title><meta name="viewport" content="width=device-width"><style>body{margin:0;padding:24px;font:16px/1.6 sans-serif;color:#222;background:#fff}.wide{width:760px;background:#eee}.pale{color:#ccc}.bag{position:relative;height:60px;width:120px;display:grid;place-items:center}.bag::after{content:"SPRING TEA";position:absolute;font-size:13px;top:19px;left:20px}</style></head><body><h1>Tea house</h1><div class="wide">Too wide for a phone</div><p class="pale">Pale words nobody can read</p><button class="pale" disabled>Not yet open</button><aside style="position:fixed;top:0;right:0;width:300px;height:100%;background:#fff;transform:translateX(105%)"><h2 class="pale">Your basket</h2></aside><div class="bag"><small>Oolong</small></div><p style="margin:0 -24px">Words that start right at the edge</p><header style="position:relative;background:#cde;padding:20px">Spring sale</header><div style="margin-top:-16px;border-radius:14px;background:#eee;height:120px;padding:30px 16px">Teapots</div><input id="qty" value="2" readonly><button class="p" id="plus">More</button><button class="c" id="copy">Copy</button><button class="z" id="none">Sleepy</button><script>plus.onclick=()=>{qty.value=+qty.value+1};copy.onclick=()=>navigator.clipboard.writeText("tea")</scr' + 'ipt></body></html>';
    const { page, errs, calls } = await open('/chat', { init: STREAM, '/api/artifacts/41': { id: 41, title: 'Tea house', ver: 1, shown: 1, chat_id: 7, html, versions: [{ ver: 1 }] }, '/api/artifacts/frame': { _html: "<!DOCTYPE html><html><body><script>addEventListener('message',e=>{if(e.source!==parent||!e.data||typeof e.data.html!=='string')return;document.open();document.write(e.data.html);document.close()});parent.postMessage({ready:true},'*')</script></body></html>" } });
    await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => { window.__live = []; const t = setInterval(() => { const e = document.querySelector('.kd-live.on'), k = document.querySelector('.ak[data-ak] .ak-view'); if (!e || !k) return; const a = e.getBoundingClientRect(), b = k.getBoundingClientRect(); window.__live.push(Math.round(Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width))); }, 60); setTimeout(() => clearInterval(t), 28000); }); await page.fill('#t', 'make a tea page'); await page.click('#go'); await page.waitForFunction(() => window.__s.length === 1); await page.evaluate(() => { const s = window.__s[0]; s.send({ chat_id: 7 }); s.send({ t: 'Done.\n\n[[art:41|1|Tea house]]\n' }); s.send({ done: true, mid: 5 }); s.end(); });
    await page.waitForFunction(() => window.__s.length === 2, null, { timeout: 25000 }).catch(() => {}); const [n, q, shut] = await page.evaluate(() => [window.__s.length, window.__s[1]?.b.text || '', document.querySelector('#canvas').hidden]); await page.waitForTimeout(700); const [live, left] = await page.evaluate(() => [window.__live, document.querySelectorAll('.kd-live').length]); if (n === 2) await page.evaluate(() => { window.__s[1].send({ t: 'Fixed.' }); window.__s[1].send({ done: true, mid: 7 }); window.__s[1].end(); });
    return [!errs.length || errs.join(' | '), n === 2 || 'requests: ' + n, shut || 'the panel opened by itself on a phone', live.length > 3 && live.filter(x => x > 2).length <= 2 || 'the live view was not on its card: ' + live.join(), left === 0 || 'the live view stayed after the check', /Artifact id=41 /.test(q) && !/```html/.test(q) || 'the AI was told: ' + q.slice(0, 400), /#cccccc → #7\w{5}/.test(q) && !/Pale words/.test(q.split('ที่วัดได้')[1]) && calls.some(c => c.m === 'PUT' && c.p === '/api/artifacts/41') && /บรรทัด \d/.test(q) && !/Not yet open|Your basket/.test(q.split("ที่วัดได้")[1]) && /Oolong” ซ้อนทับกับ “SPRING TEA”/.test(q) && /start right at the edge” ชิดขอบจอ/.test(q) && /“Spring sale” ทับขอบบนของกล่อง “Teapots” อยู่ 16 px/.test(q) && /กด “Sleepy” แล้วไม่มีอะไรเกิดขึ้น/.test(q) && !/กด “(?:More|Copy)”/.test(q) || 'faults: ' + q.slice(0, 1200)];
  }],
  // ---------- บัคที่แก้ 22 ธ.ค. 2569 ----------
  ['bugs: a cell edit is saved even when an old version is opened right away', async () => {
    const mk = (v, q) => ({ id: 5, name: 'sales.xlsx', kind: 'sheet', ver: 2, shown: v, chat_id: 7, versions: [{ ver: 2, note: 'b' }, { ver: 1, note: 'a' }], data: { sheets: [{ name: 'S', header: true, rows: [['Item', 'Qty'], ['Pen', q]] }] } });
    const { page, errs, calls } = await open('/chat', { '/api/files/5': q => q.method() === 'PUT' ? { ok: true, ver: 3 } : /v=1/.test(q.url()) ? mk(1, 1) : mk(2, 2), chat: () => [{ chat_id: 7 }, { t: 'ok\n\n[[uf:5|2|sales.xlsx]]\n' }, { done: true, msg_id: 1 }] });
    await page.fill('#t', 'ทำตาราง'); await page.click('#go'); await page.waitForSelector('#cv-s td[data-r="1"][data-c="1"]');
    await page.dblclick('#cv-s td[data-r="1"][data-c="1"]'); await page.fill('.uf-in', '777'); await page.press('.uf-in', 'Enter');
    await page.selectOption('#cv-v', '1'); await page.waitForTimeout(1200);
    const puts = calls.filter(c => c.m === 'PUT' && c.p === '/api/files/5'), cell = await page.locator('#cv-s td[data-r="1"][data-c="1"]').innerText();
    return [!errs.length || errs.join(' | '), puts.length === 1 && /777/.test(puts[0].body) || 'saved: ' + JSON.stringify(puts.map(p => p.body.slice(0, 160))), cell.trim() === '1' || 'old version not shown: ' + cell];
  }],
  ['bugs: a failed first answer is asked again from the start with another model, not resumed', async () => {
    let n = 0; const { page, errs, calls } = await open('/chat', { chat: () => n++ ? [{ chat_id: 7 }, { t: 'คำตอบจากตัวแทน' }, { done: true, msg_id: 2 }] : [{ chat_id: 7 }, { error: 'โมเดลไม่ว่าง' }] });
    await page.fill('#t', 'สวัสดี'); await page.click('#go'); await page.waitForTimeout(2500);
    const b = calls.filter(c => c.m === 'POST' && c.p === '/api/chat').map(c => JSON.parse(c.body)), text = await page.locator('#app').innerText();
    return [!errs.length || errs.join(' | '), b.length === 2 || 'calls: ' + b.length, b[1]?.regenerate === true && !b[1]?.resume && b[1]?.model_id !== b[0]?.model_id || 'second call: ' + JSON.stringify(b[1]).slice(0, 300), /คำตอบจากตัวแทน/.test(text) || 'no answer shown'];
  }],
  ['bugs: when a connected app was already used, a failed answer is not asked again by itself', async () => {
    const { page, errs, calls } = await open('/chat', { chat: () => [{ chat_id: 7 }, { mcp: { server: 'Gmail', tool: 'send_email', ok: true } }, { error: 'โมเดลไม่ว่าง' }] });
    await page.fill('#t', 'ส่งเมล'); await page.click('#go'); await page.waitForTimeout(1800);
    const n = calls.filter(c => c.m === 'POST' && c.p === '/api/chat').length; return [!errs.length || errs.join(' | '), n === 1 || 'asked ' + n + ' times', await page.locator('#retry').count() === 1 || 'no retry button'];
  }],
  ['bugs: OpenDex Spending keeps its numbers on screen while it refreshes', async () => {
    const d = { id: 1, name: 'Lead', role: 'lead', glyph: 'spark', color: '#b55031', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready' };
    const D = { allowed: true, max: 8, hops: 6, rules: [], dexes: [d], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] }, days = Array.from({ length: 7 }, (_, i) => ({ day: '2026-12-1' + i, total: 1, by: { 1: 1 } }));
    const { page, errs, calls } = await open('/dex', { '/api/dex': { _wait: 500, data: D }, '/api/dex/thread/0': { msgs: [], busy: false }, '/api/dex/inbox': { needs: 0, items: [] }, '/api/dex/costs': { _wait: 300, data: { days, dexes: [{ ...d, spent_today: 1, period_total: 7, runs: 7 }], top: [], month: { to_date: 7, projected: 20, days_left: 9 } } } });
    await page.locator('#dx [data-act="spending"]').first().dispatchEvent('click', {}, { timeout: 6000 }); const seen = []; for (let i = 0; i < 25; i++) { const t = await page.locator('#dx #costBody').innerText().catch(() => ''); const k = /Projected|คาดว่าทั้งเดือน/.test(t) ? 'N' : 'L'; if (seen.at(-1) !== k) seen.push(k); await page.waitForTimeout(100); }
    const n = calls.filter(c => c.p === '/api/dex/costs').length; return [!errs.length || errs.join(' | '), seen.join('') === 'LN' || 'screen went ' + seen.join(''), n === 1 || n + ' requests'];
  }],
  ['bugs: chat has no blank gap when thinking restarts before any text, and keeps every thinking round while streaming', async () => {
    const { page, errs } = await open('/chat'), M = '\u2063\u2063';
    const r = await page.evaluate(M => { chat.msgs = [{ role: 'assistant', content: 'LIST .', thinking: 'x' }, { role: 'assistant', content: `${M}\n\n${M}\n\n${M}\n\nLIST .`, thinking: 'x' }, { role: 'assistant', content: `\u200b\n\n\u200b\n\nLIST .`, thinking: 'x' }]; renderAll(); const h = [...document.querySelectorAll('#msgs .msg.ai .b')].map(b => Math.round(b.getBoundingClientRect().height));
      const live = { role: 'assistant', content: '', thinking: '', streaming: true }; for (const d of [{ th: 'a' }, { t: 'one' }, { t: M }, { th: 'b' }, { t: 'two' }]) onStreamEvent(live, d); return { h, th: live.thinking, segs: hasSegs(live) }; }, M);
    return [!errs.length || errs.join(' | '), r.h[1] === r.h[0] && r.h[2] === r.h[0] || 'heights ' + r.h, r.segs && r.th === 'a\u0001b' || JSON.stringify(r.th)];
  }],
  ['bugs: the repeated part of a stuck answer leaves the screen in chat, Code and Arena, and live thinking shows its topic and seconds', async () => {
    const LOOP = 'ญาติห้า '.repeat(45), ev = id => [{ chat_id: id }, { t: 'เริ่มดี ' }, { t: LOOP }, { cut: LOOP.length + 8 }, { round: 2, of: 3, doing: 'ข้อความวนซ้ำ ตัดออกแล้วตอบใหม่' }, { t: 'มุกตลกจริง' }, { done: true, pct4h: 1, pctWeek: 1, mid: 5 }], bad = [];
    for (const [url, box, go, sel, extra] of [['/chat', '#t', '#go', '#msgs .msg.ai .b'], ['/code?p=8', '#ct', '#cgo', '#cmsgs .msg.ai .b', { '/api/projects/8': { id: 8, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } }], ['/arena', '#art', '#arg', '.ar-col .ar-body']]) {
      const { page, errs } = await open(url, { ...extra, chat: () => ev(url === '/chat' ? 7 : 80) }); await page.fill(box, 'เล่ามุกหน่อย'); await page.click(go); await page.waitForTimeout(700);
      const t = (await page.locator(sel).last().innerText()).trim(); if (errs.length || t !== 'มุกตลกจริง') bad.push(url + ': ' + (errs.join(' | ') || t.slice(0, 80)));
      if (url === '/chat') { const live = await page.evaluate(async () => { const ai = { role: 'assistant', content: '', model: 'x', streaming: true }; chat.msgs.push(ai); appendMsg(ai); onStreamEvent(ai, { th: '**คิดต้นทุนต่อแก้ว**\nนม 6 บาท' }); ai.t0 -= 12e3; updateLast(); chat.busy = true; const bar = () => { chatWorkTick(); return document.querySelector('#chwork')?.textContent; }, one = bar(); onStreamEvent(ai, { t: 'ราคา 59' }); const two = bar(); ai.content = ''; updateLast(); return [document.querySelector('#msgs .msg.ai:last-child .think.live .think-s')?.textContent, one, two].join(' | '); }); if (!/กำลังคิด.*12 วิ.*คิดต้นทุนต่อแก้ว.*\| AI กำลังคิด.*\| AI กำลังเขียน/.test(live || '')) bad.push('live thinking: ' + live); }
    }
    return [!bad.length || bad.join(' || ')];
  }],
  ['bugs: the chat select bar never overlaps its buttons, at phone and desktop width', async () => {
    const res = [];
    for (const vp of [{ width: 1000, height: 600 }, { width: 390, height: 700 }]) {
      const { page, errs } = await open('/chat', { vp, '/api/chats': Array.from({ length: 12 }, (_, i) => ({ id: i + 1, title: 'Chat ' + i, created_at: Date.now() })) });
      const r = await page.evaluate(() => { selMode(true); document.querySelector('#selall').click(); const box = document.querySelector('#selbar'); if (!box.offsetWidth) document.body.append(box); const t = [...box.children].map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }); return { n: document.querySelector('#seln').textContent, ok: t.every((x, i) => !i || x.left >= t[i - 1].right + 4) && t.at(-1).right <= box.getBoundingClientRect().right }; });
      res.push(!errs.length || errs.join(' | '), r.ok && r.n === '12 selected' || vp.width + ' ' + JSON.stringify(r));
    }
    return res;
  }],
  ['api help: the short pay link opens the QR with the amount, and turning Wallet on is one tap', async () => {
    const full = { ...usage, pctWeek: 100 }, { page, errs, calls } = await open('/plans?topup=1&amt=250', { '/api/me': { ...ME(0), usage: full }, '/api/pay': [] });
    const amt = await page.inputValue('#amt'), qr = await page.locator('#tq img.qr').getAttribute('src'); await page.locator('#sPay .v-over .sw').click(); await page.waitForTimeout(300);
    const put = calls.find(c => c.m === 'PUT' && c.p === '/api/me'), out = await open('/plans?topup=1&amt=250', { '/api/me': null }); await out.page.waitForTimeout(300);
    return [!errs.length || errs.join(' | '), amt === '250' && /\/250\.png$/.test(qr) || amt + ' ' + qr, JSON.parse(put?.body || '{}').wallet_overflow === true || 'no PUT', await page.locator('#tpov').isChecked() || 'switch off', decodeURIComponent(out.page.url()).includes('/login?next=/plans?topup=1&amt=250') || out.page.url()];
  }],
  ['api help: the developers page warns before the limit, and the similar-model switch saves', async () => {
    const key = { id: 9, name: 'codex', prefix: 'sk-astra-abc', created_at: Date.now(), last_used: Date.now(), budget: null, models: null, use_plan: 1, spent: 0, flex: null };
    const at = async (u, me = {}) => { const o = await open('/developers', { '/api/keys': [key], '/api/keys/9': { ok: true }, '/api/me': { ...ME(0), ...me, usage: { ...usage, ...u } } }); return { ...o, note: (await o.page.locator('.dv-note').allInnerTexts()).join('') }; };
    const calm = await at({}), hi = await at({ pctWeek: 84 }), fu = await at({ pctWeek: 100 }), low = await at({}, { balance: 3, plan: { ...ME(0).plan, api_limit: false, paid: false } });
    await calm.page.locator('[data-ks="9"]').click(); await calm.page.locator('label:has(#kflex) .sw').click(); await calm.page.waitForTimeout(300); const put = calm.calls.find(c => c.m === 'PUT' && c.p === '/api/keys/9');
    return [![calm, hi, fu, low].some(x => x.errs.length) || [calm, hi, fu, low].flatMap(x => x.errs).join(' | '), calm.note === '' || calm.note, /84%/.test(hi.note) || hi.note, /เต็มแล้ว/.test(fu.note) || fu.note, /฿3/.test(low.note) || low.note, put?.body === '{"flex":true}' || JSON.stringify(put)];
  }],
  ['admin: web search page tries a question, lists sites, switches one off and on, adds one, and sets the number of collectors', async () => {
    const ops = { try: { ms: 1310, find: 28, opened: 7, tried: 9, weak: false, down: '', results: [{ title: 'อัตราค่าจ้างขั้นต่ำ ปี 2570', url: 'https://www.mol.go.th/อัตราค่าจ้างขั้นต่ำ', content: '(2026-12-20) เชียงใหม่ อำเภอเมือง 380 บาท' }] }, sites: { hosts: [{ name: 'www.mol.go.th', kind: 'gov', n: 210, st: '', why: '' }, { name: 'www.example.co.th', kind: 'th', n: 0, st: 'blocked', why: 'robots 403' }] }, site: { ok: true, added: true } };
    const { page, errs, calls } = await open('/admin?tab=search', { admin: 1, '/api/me': ME(1), '/api/admin/search': q => (q.method() === 'GET' ? API(0, 1)['/api/admin/search'] : ops[JSON.parse(q.postData()).op]) }); page.setDefaultTimeout(6000); await page.waitForSelector('#sxf'); const sent = () => calls.filter(c => c.m !== 'GET').map(c => JSON.parse(c.body || '{}'));
    const kpi = await page.$$eval('.kpis .stat', l => l.map(e => e.textContent)), facts = await page.locator('.panel', { hasText: 'ตัวเก็บหน้าเว็บ' }).innerText(); await page.fill('#sxf input', 'ค่าแรงขั้นต่ำ 2570'); await page.click('#sxf button'); await page.waitForSelector('.sx-r'); const got = await page.innerText('#sxout'), link = await page.getAttribute('.sx-r a', 'rel');
    await page.click('#sxs button'); await page.waitForSelector('[data-sx]'); const rows = await page.$$eval('#sxsites tr', l => l.length), names = await page.$$eval('[data-sx]', l => l.map(e => e.textContent)); await page.click('[data-sx="www.mol.go.th"]'); await page.waitForFunction(() => document.querySelector('[data-sx="www.mol.go.th"]:not([disabled])')); await page.click('[data-sx="www.example.co.th"]');
    await page.selectOption('#sxb', '4'); await page.waitForTimeout(200); await page.fill('#sxa [name=name]', 'www.new.go.th'); await page.selectOption('#sxa [name=kind]', 'gov'); await page.click('#sxa button'); await page.waitForTimeout(300); const b = sent(), wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); await page.close();
    return [kpi.join('|') === '84,210|66|78%|1.4 วิ' || 'numbers ' + kpi.join('|'), /ราคาทอง \d.* · น้ำมัน \d.* · ค่าเงิน ยังอ่านไม่ได้ · ผลหวย ยังอ่านไม่ได้/.test(facts) || 'live values ' + facts.slice(-300), /ใช้ 1\.3 วินาที · เปิดหน้าจริงได้ 7 จาก 9 หน้า/.test(got) && /380 บาท/.test(got) || 'try ' + got.slice(0, 200), /noopener/.test(link) || 'link', rows === 3 && names.join() === 'ปิด,ลองเก็บใหม่' || 'sites ' + rows + names, b.some(x => x.op === 'site' && x.name === 'www.mol.go.th' && x.on === false) && b.some(x => x.op === 'site' && x.name === 'www.example.co.th' && x.on === true) || 'switch ' + JSON.stringify(b), b.some(x => x.search_bots === '4') || 'collectors not saved', b.some(x => x.op === 'site' && x.name === 'www.new.go.th' && x.kind === 'gov' && x.on) || 'not added', wide <= 0 || 'too wide by ' + wide, !errs.length || errs.join(' | ')];
  }],
  ['api help: admin sees who came back after an error', async () => {
    const wk = (n, back, paid = 0, wait = 0) => ({ n, back, paid, wait }), t = Date.now(), { page, errs } = await open('/admin?tab=apistats', { admin: 1, '/api/me': ME(1), '/api/admin/apistats': { nd: 7, models: [], keys: [], errors: [], days: [], sales: [], total: { n: 0, sold: 0, cost_wallet: 0, cost_plan: 0 } }, '/api/admin/apiback': { weeks: [0, 1, 2, 3].map(i => ({ from: t - (4 - i) * 6048e5, to: t - (3 - i) * 6048e5 })), rows: [{ k: 'plan', label: 'ลิมิตแพลนเต็ม', w: [wk(10, 3), wk(8, 4, 1), wk(0, 0), wk(5, 4, 2, 3)] }] } });
    await page.waitForTimeout(400); const x = (await page.locator('#apiback').innerText()).replace(/\s+/g, ' ');
    return [!errs.length || errs.join(' | '), /30% 3\/10/.test(x) && /80% 4\/5 · จ่ายเงิน 2 รอผล 3/.test(x) || x.slice(0, 300)];
  }],
  ['bugs: a queued message in one new chat does not leak into the next new chat', async () => {
    const { page, errs } = await open('/chat');
    const r = await page.evaluate(() => { const a = cqKey(); CQ.set(a, [{ text: 'ของแชตแรก' }]); setChatId(41); const moved = CQ.get(41)?.[0]?.text, gone = !CQ.has(a); chat = { ...chat, id: null, qk: null }; const b = cqKey(); return { moved, gone, leak: CQ.has(b), diff: a !== b }; });
    return [!errs.length || errs.join(' | '), r.moved === 'ของแชตแรก' && r.gone && !r.leak && r.diff || JSON.stringify(r)];
  }],
  ['bugs: deep research with Auto sends "auto"', async () => {
    const { page, errs, calls } = await open('/chat', { '/api/clarify': { questions: [] }, '/api/agent': q => q.method() === 'POST' ? { ok: true, id: 1 } : [] });
    await page.evaluate(() => { window.clarifyRun = async (a, b, t) => t; const m = document.querySelector('#model'); m.add(new Option('Auto', 'auto')); m.value = 'auto'; researchSheet(); }).catch(e => errs.push(e.message)); page.setDefaultTimeout(5000); if (errs.length) return errs;
    await page.fill('#rsp', 'เปรียบเทียบรถยนต์ไฟฟ้าในไทยปีนี้'); await page.click('#rsgo'); await page.waitForTimeout(500);
    const b = calls.find(c => c.m === 'POST' && c.p === '/api/agent'); return [!errs.length || errs.join(' | '), JSON.parse(b?.body || '{}').model_id === 'auto' || 'sent: ' + b?.body];
  }],
  ['bugs: meeting audio that did not arrive is reported and can be sent again before the summary', async () => {
    let ok = false; const { page, errs, calls } = await open('/meetings', { '/api/meetings': q => q.method() === 'POST' ? { id: 3 } : { ready: true, meetings: [] }, '/api/meetings/3/seg/0': () => ok ? { status: 'done' } : { _status: 413, error: 'ไฟล์ใหญ่เกิน' }, '/api/meetings/3/finish': { ok: true }, '/api/meetings/3': { id: 3, title: 'x', status: 'done', lines: [], segs: [], created_at: Date.now(), dur: 1 } });
    await page.evaluate(() => { const b = meetWav(new Float32Array(16000)); meetProcessFile(new File([b], 'a.wav', { type: 'audio/wav' })).then(id => { window.__id = id; }, e => { window.__err = e.message; }); });
    await page.waitForFunction(() => /เสียงยังไม่ครบ/.test(document.body.innerText) || window.__id || window.__err, null, { timeout: 6000 }); const asked = await page.evaluate(() => document.querySelector('.sheet')?.innerText || ''), early = calls.some(c => c.p.endsWith('/finish'));
    ok = true; await page.locator('.sheet button', { hasText: 'ส่งอีกครั้ง' }).click(); await page.waitForFunction(() => window.__id || window.__err, null, { timeout: 6000 });
    const fin = calls.find(c => c.p.endsWith('/finish')); return [!errs.length || errs.join(' | '), /1 ช่วง/.test(asked) || 'not asked: ' + asked, !early || 'summarised before asking', JSON.parse(fin?.body || '{}').missing?.length === 0 || 'finish: ' + fin?.body, calls.filter(c => c.p.endsWith('/seg/0')).length === 2 || 'not sent again'];
  }],
  ['bugs: OpenDex leaves the welcome page after the first team, and a tab shows its new page at once', async () => {
    let made = false, slow = 0; const dx = (id, name, role) => ({ id, name, role, glyph: 'spark', color: '#b55031', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready', self: false });
    const D = () => ({ allowed: true, max: 8, hops: 6, rules: [], dexes: made ? [dx(1, 'Lead', 'lead'), dx(2, 'Coder', 'repo')] : [], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: made ? [{ id: 30, dex_id: 1, title: 'Fix the footer', status: 'queued', held: true, thread: 1, at: Date.now() }] : [] });
    const { page, errs, calls } = await open('/dex', { '/api/dex': q => { if (q.method() === 'POST') { made = true; return { ok: true, id: 1 }; } return slow ? { _wait: slow, data: D() } : D(); }, '/api/dex/team': () => { made = true; return { ok: true, ids: [1, 2] }; }, '/api/dex/thread/1': { msgs: [], busy: false }, '/api/dex/thread/0': { msgs: [], busy: false }, '/api/dex/schedules': { schedules: [] } });
    page.setDefaultTimeout(6000); const pg = page.locator('#dx #page'); await page.locator('#dx [data-act="starter"]').first().click(); await page.waitForTimeout(700);
    const left = await page.locator('#dx [data-act="starter"]').count(), tabs = await page.locator('#dx [data-act="team:Schedule"]').count(); if (left || !tabs) return ['still on the welcome page: ' + (await pg.innerText()).slice(0, 120)];
    slow = 2500; const t0 = Date.now(); await page.locator('#dx [data-act="team:Schedule"]').dispatchEvent('click'); await page.waitForFunction(() => /Loading|Schedule|กำลังโหลด|ตารางเวลา/.test((document.querySelector('#dx')?.shadowRoot || document).querySelector('#page :is(h1, h2)')?.textContent || ''), null, { timeout: 2000 }).catch(() => {}); const ms = Date.now() - t0;
    const now = await pg.innerText(); slow = 0; await page.waitForTimeout(2600); await page.locator('#dx [data-act="team:Tasks"]').dispatchEvent('click'); await page.waitForTimeout(400); const held = await pg.innerText(); const n = calls.filter(c => c.p === '/api/dex').length; await page.waitForTimeout(4200);
    return [!errs.length || errs.join(' | '), /Schedule|ตารางเวลา/.test(now) && ms < 1000 || 'tab after ' + ms + ' ms: ' + now.slice(0, 80), /Waiting for budget|รองบ/.test(held) || 'held: ' + held.slice(0, 200), calls.filter(c => c.p === '/api/dex').length - n <= 1 || 'keeps polling for a held task'];
  }],
  ['bugs: OpenDex shows the team and the message box while the conversation is still on its way, and keeps what is typed meanwhile', async () => {
    const dx = (id, name, role) => ({ id, name, role, glyph: 'spark', color: '#b55031', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready', self: false });
    const D = { allowed: true, max: 8, hops: 6, rules: [], dexes: [dx(1, 'Lead', 'lead'), dx(2, 'Coder', 'repo')], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] };
    const { page, errs } = await open('/dex?id=2', { '/api/dex': D, '/api/dex/thread/2': { _wait: 3000, data: { msgs: [{ id: 1, dex_id: 2, who: 2, kind: 'report', body: 'The footer is fixed.', data: {}, at: Date.now() }], busy: false } } });
    page.setDefaultTimeout(6000); const pg = page.locator('#dx #page'), box = page.locator('#dx #compose textarea'); await box.waitFor({ timeout: 2000 }).catch(() => {}); if (!await box.count()) return ['an empty frame: ' + (await page.locator('#dx .app').innerText()).slice(0, 80)];
    const early = await pg.innerText(), side = await page.locator('#dx aside').textContent(), title = await page.locator('#dx #title').innerText(); await box.fill('Check the header too'); await pg.getByText('The footer is fixed.').waitFor();
    return [!errs.length || errs.join(' | '), /Loading|กำลังโหลด/.test(early) || 'page: ' + early.slice(0, 80), /Lead[\s\S]*Coder/.test(side) || 'side: ' + side.slice(0, 120), /Coder/.test(title) || 'title: ' + title, await box.inputValue() === 'Check the header too' || 'typed text lost'];
  }],
  ['OpenDex writing: a chapter opens whole in the reader, the next one is one press, the notes can be edited and a file goes with the message', async () => {
    const tale = '# The lamps\n\n' + Array.from({ length: 60 }, (_, i) => `Paragraph ${i + 1} of the harbour.`).join('\n\n'), w = { kind: 'chapter', n: 1, title: 'The lamps', summary: 'Theo is back.', chars: tale.length, name: 'chapter-1.md' };
    const d = { id: 1, name: 'Iris', role: 'writer', glyph: 'feather', color: '#a54e6b', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready', self: false };
    const D = { allowed: true, max: 8, hops: 6, rules: [], uncen_model: null, dexes: [d], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [{ id: 30, dex_id: 1, title: 'Start', status: 'done', from_dex: 0, thread: 1, at: Date.now(), work: w }] };
    const story = { role: 'writer', notes: 'Mara is 34.', mine: false, chapters: [{ ...w, task_id: 30, at: 1 }], chars: w.chars, max: 6000 };
    const { page, errs, calls } = await open('/dex?id=1', { '/api/dex': D, '/api/dex/thread/1': { msgs: [{ id: 1, dex_id: 1, who: 1, kind: 'report', body: 'Paragraph 1 of the harbour.', data: { task_id: 30, files: ['chapter-1.md'], work: w }, at: Date.now() }], busy: false }, '/api/dex/1/story': q => q.method() === 'GET' ? story : { ok: true }, '/api/dex/item/30/file': { _text: tale }, '/api/dex/1/run': { ok: true, task_id: 31, status: 'queued' } });
    page.setDefaultTimeout(6000); const sr = s => page.locator('#dx ' + s), sent = (p, m = 'POST') => calls.filter(c => c.m === m && c.p === p).map(c => JSON.parse(c.body));
    await sr('.work').click(); await sr('#read .readText').waitFor(); const read = await sr('#read .readText').innerText(), heads = await sr('#read .readText h1').count(); await page.keyboard.press('Escape');
    await sr('#compose textarea').fill('It rains'); await sr('#howmany').selectOption('2'); await sr('#strip [data-act="next:1"]').click(); await page.waitForTimeout(500); const left = await sr('#compose textarea').inputValue();
    await sr('[data-act=notes]').click(); await sr('#notesform textarea').fill('Mara is 34 and left-handed.'); await sr('#notesform button.primary').click(); await page.waitForTimeout(400);
    await sr('#docfile').setInputFiles({ name: 'old.txt', mimeType: 'text/plain', buffer: Buffer.from('ฝนตกที่ท่าเรือ') }); await sr('#doc .docChip').waitFor(); await sr('#compose textarea').fill('Use this'); await sr('#compose [data-act=send]').click(); await page.waitForTimeout(500);
    const runs = sent('/api/dex/1/run'), notes = sent('/api/dex/1/story', 'PUT');
    return [!errs.length || errs.join(' | '), /Paragraph 1 of[\s\S]*Paragraph 60 of the harbour\./.test(read) || 'reader: ' + read.slice(-200), heads === 0 || 'the title is shown twice', JSON.stringify(runs[0]) === JSON.stringify({ chapters: 2, text: 'It rains' }) || 'next: ' + JSON.stringify(runs[0]), left === '' || 'left in the box: ' + left,
      notes.length === 1 && notes[0].notes === 'Mara is 34 and left-handed.' || 'notes: ' + JSON.stringify(notes), JSON.stringify(runs[1]) === JSON.stringify({ text: 'Use this', source: { name: 'old.txt', text: 'ฝนตกที่ท่าเรือ' } }) || 'file: ' + JSON.stringify(runs[1]), await sr('#doc .docChip').count() === 0 || 'the file is still attached'];
  }],
  ['OpenDex writing: presets take the suggested model only when the plan has it, a message shows before the server answers and a failed send gives the text back', async () => {
    let made = false, fail = false; const d = { id: 1, name: 'Kai', role: 'character', glyph: 'spark', color: '#855890', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: '1', active: 1, alone: [], spent: 0, status: 'Ready', self: false };
    const D = uncen_talk => () => ({ allowed: true, max: 8, hops: 6, rules: [], uncen_model: uncen_talk && 2, uncen_talk, dexes: made ? [d] : [], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] });
    const api = m => ({ '/api/dex': q => { if (q.method() === 'POST') { made = true; return { ok: true, id: 1 }; } return D(m)(); }, '/api/dex/thread/1': { msgs: [{ id: 1, dex_id: 1, who: 1, kind: 'note', body: 'Say something and I will answer in character.', at: Date.now() }], busy: false }, '/api/dex/1/story': { role: 'character', notes: '', mine: false, chapters: [], chars: 0, max: 6000 }, '/api/dex/1/run': () => fail ? { _status: 429, error: 'สั่งงานถี่เกินไป รออีกสักครู่' } : { _wait: 1500, data: { ok: true, task_id: 31, status: 'queued' } } });
    const create = async m => { made = false; const o = await open('/dex', api(m)); o.page.setDefaultTimeout(6000); const sr = s => o.page.locator('#dx ' + s); await sr('[data-act="tpl:10"]').first().click(); const label = await sr('#page').innerText(); await sr('#builder textarea[name=custom]').fill('Dry humour.'); await sr('#builder button.primary').click(); await o.page.waitForTimeout(500); return { ...o, sr, label, body: JSON.parse(o.calls.find(c => c.m === 'POST' && c.p === '/api/dex')?.body || '{}') }; };
    const plain = await create(null); await plain.page.close(); const { page, errs, sr, label, body } = await create(1);
    const hello = await sr('#scroll').innerText(); await sr('#compose textarea').fill('Is it still open?'); await sr('#compose [data-act=send]').click(); await page.waitForTimeout(300); const early = await sr('.mine').innerText(), typing = await sr('#scroll').innerText(), empty = await sr('#compose textarea').inputValue();
    await page.waitForTimeout(1800); fail = true; await sr('#compose textarea').fill('And the kitchen?'); await sr('#compose [data-act=send]').click(); await page.waitForTimeout(500); const back = await sr('#compose textarea').inputValue();
    return [!errs.length || errs.join(' | '), body.role === 'character' && String(body.model) === '1' && body.custom === 'Dry humour.' || 'create: ' + JSON.stringify(body), String(plain.body.model) !== '1' || 'model without a suggestion: ' + plain.body.model, /uncensored|ไม่เซ็นเซอร์/i.test(label) && !/uncensored|ไม่เซ็นเซอร์/i.test(plain.label) || 'label of the row: ' + label.slice(0, 300),
      /answer in character/.test(hello) || 'no greeting: ' + hello, early === 'Is it still open?' && /Typing|กำลังพิมพ์/.test(typing) && empty === '' || 'not shown at once: ' + typing, back === 'And the kitchen?' || 'text lost: ' + back];
  }],
  ['OpenDex writing: while a chapter is being written the page shows the text so far and what is happening', async () => {
    const d = { id: 1, name: 'Iris', role: 'writer', glyph: 'feather', color: '#a54e6b', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Working', self: false }; let stage = 'think', chars = 0;
    const D = { allowed: true, max: 8, hops: 6, rules: [], uncen_model: null, uncen_talk: null, dexes: [d], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [{ id: 31, dex_id: 1, title: 'Next chapter', status: 'working', from_dex: 0, thread: 1, at: Date.now() }] };
    const { page, errs } = await open('/dex?id=1', { '/api/dex': D, '/api/dex/thread/1': { msgs: [{ id: 1, dex_id: 1, who: 0, kind: 'text', body: 'Next chapter', at: Date.now() }], busy: true }, '/api/dex/1/story': { role: 'writer', notes: '', mine: false, chapters: [], chars: 0, max: 6000 },
      '/api/dex/live/31': () => ({ task: { id: 31, dex_id: 1, title: 'Next chapter', status: 'working' }, stage, stages: [], main: { chars, tail: chars ? 'The rain had stopped.' : '', note: null }, lanes: [], now: Date.now() }) });
    page.setDefaultTimeout(6000); const note = () => page.locator('#dx #liveNote').innerText(), until = async re => { for (let i = 0; i < 40; i++) { if (re.test(await note())) return true; await page.waitForTimeout(150); } return 'line: ' + await note(); };
    const a = await until(/Thinking|กำลังคิด/); chars = 5200; const b = await until(/(Writing|กำลังเขียน).*5,200/), text = await page.locator('#dx #live').innerText(); stage = 'check'; const c = await until(/Checking the words|กำลังตรวจคำ/);
    return [!errs.length || errs.join(' | '), a, b, /The rain had stopped/.test(text) || 'text: ' + text, c];
  }],
  // ---------- หน้าตา V1 ----------
  ['V1 model panel: every part is on the screen of a phone from Chat and from Code; the effort dial follows drag, tap and arrow keys and goes out with the message', async () => {
    const me = ME(0), out = []; me.models = [{ id: 3, name: 'Opus', provider: 'anthropic', multiplier: 5, vision: 1, effort: 'anthropic', cap_pct: 0 }, ...models];
    const parts = page => page.evaluate(() => ['.v-ptop', '.v-hero', '.v-names', '.v-effort', '.v-makers', '[data-all]'].filter(s => { const e = document.querySelector('.v-open ' + s), r = e?.getBoundingClientRect(); const g = document.querySelector('.v-open > .v-plate')?.getBoundingClientRect(); return !r || !g || r.height < 20 || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth || r.top < g.top - 2 || r.bottom > g.bottom + 2 || r.left < g.left - 2 || r.right > g.right + 2; })); // ทุกส่วนต้องอยู่บนจอและอยู่ในแผ่นแก้วของแผง
    for (const [url, btn] of [['/code', '#nPick'], ['/chat', '#eff']]) {
      const { page, errs, calls } = await open(url, { '/api/me': me, '/api/projects': [] }); page.setDefaultTimeout(5000); await page.waitForTimeout(400); await page.click(btn); const dial = page.locator('.v-open .v-effort .dial'); await dial.waitFor(); await page.waitForTimeout(500);
      const off = await parts(page); out.push(!off.length || `${url}: off the screen or outside the glass: ${off}`); if (url === '/code') { out.push(!errs.length || errs.join(' | ')); await page.close(); continue; }
      const now = () => dial.getAttribute('aria-valuetext'), saved = () => page.evaluate(() => localStorage.getItem('effort')), start = await now(), r = await dial.boundingBox(), y = r.y + r.height / 2;
      await page.mouse.move(r.x + r.width / 2, y); await page.mouse.down(); for (let i = 1; i <= 6; i++) await page.mouse.move(r.x + r.width / 2 + i * r.width / 12, y); await page.mouse.up(); const right = [await now(), await saved()];
      const touch = await page.context().newCDPSession(page), at = (type, dy = 0) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: r.x + 20, y: y + dy }] });
      await at('touchStart'); for (let i = 1; i <= 8; i++) await at('touchMove', -i * 12); await at('touchEnd'); const swiped = await now(); await at('touchStart'); await at('touchEnd'); await page.waitForTimeout(150); const tapped = await now();
      await page.click('.v-marks [data-lv="medium"]'); const named = await now(); await dial.focus(); await page.keyboard.press('ArrowRight'); const key = [await now(), await saved()]; await page.keyboard.press('Home'); const none = await now(); await page.keyboard.press('End'); await page.keyboard.press('ArrowLeft'); const last = await now();
      await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('.v-open') && document.querySelector('#eff')?.innerText.trim(), null, { timeout: 4000 }).catch(() => 0); const shut = await page.locator('.v-open').count(), chip = (await page.locator('#eff').innerText()).trim(); await page.fill('#t', 'สวัสดี'); await page.keyboard.press('Enter'); await page.waitForTimeout(700); const body = JSON.parse(calls.find(c => c.p === '/api/chat')?.body || '{}');
      out.push(!errs.length || errs.join(' | '), start === 'Medium' || 'starts at ' + start, String(right) === 'Max,max' || 'drag: ' + right, swiped === 'Max' || 'a swipe up changed it to ' + swiped, tapped === 'Instant' || 'tap: ' + tapped, named === 'Medium' || 'name: ' + named, String(key) === 'High,high' || 'arrow: ' + key,
        none === 'Instant' && last === 'High' || `Home ${none}, End then left ${last}`, shut === 0 || 'the panel stays open', chip === 'High' || 'chip: ' + chip, body.effort === 'high' || 'sent: ' + body.effort); await page.close();
    }
    return out;
  }],
  ['a model with one level shows it in words, not as a slider (V1 and 5.0, Chat and Code), sends it, and leaves the saved level alone', async () => {
    const me = ME(0), out = []; me.models = [{ id: 6, name: 'DeepSeek One', provider: 'openai', multiplier: 1, vision: 0, effort: 'deepseek', effort_levels: 'high', cap_pct: 0 }, { id: 3, name: 'Opus', provider: 'anthropic', multiplier: 5, vision: 1, effort: 'anthropic', cap_pct: 0 }];
    const keep = { init: () => { try { localStorage.setItem('model', '6'); if (!localStorage.getItem('effort')) localStorage.setItem('effort', 'max'); } catch { /* กรอบที่ปิดที่เก็บ */ } } };
    for (const [url, btn] of [['/chat', '#eff'], ['/code', '#nPick']]) {
      const { page, errs, calls } = await open(url, { ...keep, '/api/me': me, '/api/projects': [] }); page.setDefaultTimeout(5000); await page.waitForTimeout(400); const chip = (await page.locator(url === '/chat' ? '#eff' : '#neff').innerText()).trim();
      await page.click(btn); await page.locator('.v-open .v-marks p').waitFor(); await page.waitForTimeout(400); const text = (await page.locator('.v-open .v-marks').innerText()).trim(), dial = await page.locator('.v-open .v-effort .dial').isVisible();
      await page.click('.v-open [data-mk^="claude"], .v-open [data-mk="anthropic"], .v-open .v-makers button:not([aria-checked="true"])'); await page.waitForTimeout(400); const other = await page.locator('.v-open .v-effort .dial').getAttribute('aria-valuetext'), seen = await page.locator('.v-open .v-effort .dial').isVisible();
      out.push(!errs.length || url + ': ' + errs.join(' | '), chip === 'High' || `${url}: chip ${chip}`, /High/.test(text) && !dial || `${url}: ${text} · slider ${dial}`, seen && other === 'Max' || `${url}: the other model shows ${other}, slider ${seen}`);
      if (url === '/chat') { await page.click('.v-open .v-makers button:not([aria-checked="true"])'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(500); await page.fill('#t', 'hi'); await page.keyboard.press('Enter'); await page.waitForTimeout(700); const body = JSON.parse(calls.find(c => c.p === '/api/chat')?.body || '{}'); out.push(body.effort === 'high' && +body.model_id === 6 || 'sent: ' + body.effort + ' to ' + body.model_id, await page.evaluate(() => localStorage.getItem('effort')) === 'max' || 'the saved level changed'); }
      await page.close();
    }
    const { page, errs } = await open('/chat', { init: () => { try { localStorage.setItem('ui', '4'); localStorage.setItem('model', '6'); localStorage.setItem('effort', ''); } catch { /* กรอบที่ปิดที่เก็บ */ } }, '/api/me': me }); await page.waitForTimeout(400); await page.click('#eff'); await page.locator('.efc').waitFor(); const old = await page.locator('.efc').innerText(), dial = await page.locator('.efc .dial').count(); await page.close();
    return [...out, !errs.length || errs.join(' | '), /High/.test(old) && /one level|ระดับเดียว/.test(old) && dial === 0 || 'the 5.0 card: ' + old.replace(/\s+/g, ' ') + ' · slider ' + dial];
  }],
  ['a team led by another model gets the level of that model, not the only level of the one that is open', async () => {
    const me = ME(0); me.models = [{ id: 6, name: 'DeepSeek One', provider: 'openai', multiplier: 1, vision: 0, effort: 'deepseek', effort_levels: 'high', cap_pct: 0 }, { id: 3, name: 'Opus', provider: 'anthropic', multiplier: 5, vision: 1, effort: 'anthropic', cap_pct: 0 }];
    const { page, errs, calls } = await open('/code?p=1', { init: () => { try { localStorage.setItem('model', '6'); } catch { /* กรอบที่ปิดที่เก็บ */ } }, '/api/me': me, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] }, '/api/clarify': {}, '/api/agent': q => q.method() === 'POST' ? { ok: true, id: 5 } : [] }); page.setDefaultTimeout(5000);
    const send = async lead => { await page.evaluate(() => bgAgentSheet()); await page.fill('#agp', 'Make a contact page with a form'); if (lead) { await page.evaluate(() => { const t = document.querySelector('#agteam'); t.checked = true; t.dispatchEvent(new Event('change', { bubbles: true })); }); await page.evaluate(v => { document.querySelector('#aglead').value = v; }, lead); } await page.click('#agg'); for (let i = 0; i < 20 && !calls.some(c => c.m === 'POST' && c.p === '/api/agent'); i++) await page.waitForTimeout(150); const at = calls.findIndex(c => c.m === 'POST' && c.p === '/api/agent'), b = JSON.parse(calls[at]?.body || '{}'); calls.splice(at, 1); await page.evaluate(() => document.querySelector('.sheet-bg')?.remove()); return b.model_id + ':' + b.effort; };
    const own = await send(''), other = await send('3');
    return [!errs.length || errs.join(' | '), own === '6:high' || 'the open model sent ' + own, other === '3:medium' || 'the other leader got ' + other];
  }],
  ['the 5.0 look still opens Chat, Code, OpenDex, plans and home without errors (the way back from V1), and ?ui=1 returns', async () => {
    const out = [];
    for (const [url, sel] of [['/chat', '.cbox #model, .cbox .cb.pick'], ['/code', '#nt'], ['/dex', '#dx'], ['/plans', '.k4'], ['/', '.k-hero']]) {
      const { page, errs } = await open(url, { init: V4, '/api/projects': [], '/api/settings/public': { search: true, opendex: 'all' }, '/api/dex': { allowed: true, max: 8, hops: 6, rules: [], dexes: [], connectors: [], sites: [], log: [], usage: {}, items: [], approvals: [], jobs: [], tasks: [] } }); await page.waitForTimeout(500);
      const st = await page.evaluate(q => ({ v1: document.documentElement.classList.contains('v1'), el: !!document.querySelector(q), glass: document.querySelectorAll('.v-isle').length }), sel); out.push(!errs.length || url + ': ' + errs.join(' | '), !st.v1 && !st.glass || url + ' still shows V1', st.el || `${url}: ${sel} is missing`); await page.close();
    }
    const { page } = await open('/plans?ui=4'); await page.waitForTimeout(300); const four = await page.evaluate(() => [localStorage.getItem('ui'), document.documentElement.classList.contains('v1')]); await page.goto('http://t.test/plans?ui=1'); await page.waitForTimeout(400); const one = await page.evaluate(() => document.documentElement.classList.contains('v1'));
    return [...out, four[0] === '4' && !four[1] || '?ui=4: ' + four, one || '?ui=1 does not come back'];
  }],
  ['prices (V1): per 1M tokens, the official price stands right under ours, headings and names line up, on a computer and an upright tablet', async () => {
    const { page, errs } = await open('/pricing'), out = []; page.setDefaultTimeout(6000);
    for (const [w, h] of [[1440, 900], [1000, 760], [768, 1024]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForSelector('.token-prices tbody tr'); await page.click('[data-per=M]'); await page.waitForTimeout(250);
      out.push(...await page.evaluate(w => { const R = e => { const n = [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim()).at(-1), g = document.createRange(); g.selectNodeContents(n || e); return g.getBoundingClientRect(); }, t = document.querySelector('.token-prices'), row = [...t.querySelectorAll('tbody tr:not([hidden])')].find(r => r.querySelector('td s')); if (!row) return [w + ': no official price in the sample']; const bad = [], heads = [...t.querySelectorAll('thead th')], names = new Set();
        [...row.cells].forEach((c, i) => { const s = c.querySelector('s'), h = R(heads[i]); if (!i) return; if (c.matches('.cost') && !c.querySelector('.unavailable') && Math.abs(h.right - R(c).right) > 2) bad.push(`${w}: heading "${heads[i].textContent}" ends at ${Math.round(h.right)}, its cell at ${Math.round(R(c).right)}`); if (s && Math.abs(R(s).right - R(c).right) > 2) bad.push(`${w}: official price ends at ${Math.round(R(s).right)}, ours at ${Math.round(R(c).right)}`); });
        for (const d of t.querySelectorAll('tbody tr:not([hidden]) .k4-mx > div')) { const x = [...d.childNodes].find(n => n.nodeType === 3 && n.data.trim()), g = document.createRange(); g.selectNode(x); names.add(Math.round(g.getBoundingClientRect().left)); } if (names.size > 1) bad.push(`${w}: names start at ${[...names]}`); if (document.documentElement.scrollWidth > innerWidth) bad.push(w + ': the page is wider than the screen'); return bad; }, w)); }
    await page.close(); return [!out.length || out.slice(0, 3).join(' · '), !errs.length || errs.join(' | ')];
  }],
  ['Dex (V1): the team panel stays inside the screen, its list scrolls and the account row can be reached, on a small phone, a phone and a computer', async () => {
    const dx = (id, name, role) => ({ id, name, role, glyph: 'spark', color: '#b55031', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready', self: false }), out = [];
    const D = { allowed: true, max: 20, hops: 6, rules: [], dexes: [dx(1, 'Lead', 'lead'), ...Array.from({ length: 11 }, (_, i) => dx(i + 2, 'Coder ' + (i + 1), 'repo'))], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] };
    const { page, errs } = await open('/dex?id=1', { '/api/dex': D, '/api/dex/thread/1': { msgs: [], busy: false } }); page.setDefaultTimeout(6000); await page.locator('#dx aside .list').waitFor({ state: 'attached' });
    for (const [w, h] of [[360, 640], [390, 844], [1280, 640]]) { await page.setViewportSize({ width: w, height: h }); if (w < 900) await page.locator('#dx header [data-act=drawer]').click(); await page.waitForTimeout(600);
      const r = await page.evaluate(() => { const r = document.querySelector('#dx').shadowRoot, a = r.querySelector('aside'), q = a.getBoundingClientRect(), l = r.querySelector('.list'), f = [...a.querySelectorAll('button, a')].at(-1).getBoundingClientRect(), hit = r.elementFromPoint(f.left + 40, f.top + f.height / 2); l.scrollTop = 9999; return { left: q.left, top: q.top, bottom: innerHeight - q.bottom, scroll: l.scrollTop, foot: innerHeight - f.bottom, hit: a.contains(hit) }; });
      if (!(r.left >= 0 && r.top >= 0 && r.bottom >= 0 && r.foot >= 0 && r.scroll > 0 && r.hit)) out.push(`${w}x${h} ${JSON.stringify(r)}`); if (w < 900) { await page.locator('#dx aside [data-act=drawer]').click(); await page.waitForTimeout(500); } }
    await page.close(); return [!out.length || out.join(' · '), !errs.length || errs.join(' | ')];
  }],
  ['V1 on a phone: nothing behind the chat list or a sheet can be read through it, and the old Code announcement does not come up', async () => {
    const { page, errs } = await open('/chat', { '/api/chats': [{ id: 81, title: 'x' }, { id: 82, title: 'y' }], init: () => { try { localStorage.removeItem('whatsnew:2026-11-code'); } catch {} } }); page.setDefaultTimeout(6000); await page.waitForSelector('#menu'); await page.waitForTimeout(700); const old = await page.$$eval('.sheet-bg', x => x.length);
    await page.click('#menu'); await page.waitForTimeout(600);
    const alpha = c => +(c.match(/^rgba\(.*,\s*([\d.]+)\)$/) || [0, 1])[1], plate = await page.evaluate(() => { const p = document.querySelector('.side > .v-plate'); return [getComputedStyle(p).backgroundColor, getComputedStyle(p, '::after').backgroundColor]; }), see = (1 - alpha(plate[0])) * (1 - alpha(plate[1])), row = await page.evaluate(() => { const m = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }; return Math.abs(m(document.querySelector('.side-sec > span')) - m(document.querySelector('.selb'))); });
    await page.goto('http://t.test/chat?open=skills'); await page.waitForSelector('.sheet-bg .sheet'); const sheet = await page.$eval('.sheet-bg .sheet', e => getComputedStyle(e).backgroundColor);
    await page.close(); return [!old || 'old announcement', see < .12 || 'list lets ' + see.toFixed(2) + ' through', row < 1.5 || 'heading and its button are ' + row + ' px apart', alpha(sheet) === 1 || 'sheet ' + sheet, !errs.length || errs.join(' | ')];
  }],
  ['V1: the last line of a page scrolls clear of the bar that floats at the bottom (home, prices, plans), and the Code start page has its limit ring and an even margin', async () => {
    const out = [], all = [];
    for (const [url, extra, bar] of [['/', { '/api/me': null }, '.v-hcap'], ['/pricing', {}, '.v-dock2'], ['/plans', {}, '.v-dock2']]) { const { page, errs } = await open(url, extra); all.push(...errs); page.setDefaultTimeout(6000); await page.waitForSelector(bar);
      for (const [w, h] of [[360, 640], [768, 1024], [1280, 640]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200); for (let i = 0; i < 3; i++) { await page.evaluate(() => scrollTo(0, 1e6)); await page.waitForTimeout(120); }
        const r = await page.evaluate(bar => { const b = document.querySelector(bar).getBoundingClientRect(); let low = 0, who = ''; for (const e of document.querySelectorAll('#app .view *')) { if (e.closest('.v-isle, .v-side') || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue; const q = e.getBoundingClientRect(); if (q.width > 3 && q.top < innerHeight && q.right > b.left && q.left < b.right && q.bottom > low) { low = q.bottom; who = e.textContent.trim().slice(0, 20); } } return { gap: Math.round(b.top - low), who }; }, bar); if (r.gap < 0) out.push(`${url} ${w}x${h}: "${r.who}" is ${-r.gap} px under the bar`); }
      await page.close(); }
    const { page, errs } = await open('/code'); all.push(...errs); page.setDefaultTimeout(6000); await page.waitForSelector('.v-row1 .v-ring'); await page.waitForTimeout(500); const c = await page.evaluate(() => { const r = document.querySelector('.v-row1 .v-ring'), m = document.querySelector('.v-row1 .menu-btn').getBoundingClientRect(), q = r.getBoundingClientRect(); return { dots: r.querySelectorAll('.v-gauge rect').length, label: r.getAttribute('aria-label'), left: Math.round(m.left), right: Math.round(innerWidth - q.right) }; }); await page.close();
    return [!out.length || out.join(' · '), c.dots > 9 || 'the ring is empty', /%/.test(c.label) || 'ring label: ' + c.label, c.left === c.right && c.left >= 6 || `margins ${c.left} and ${c.right}`, !all.length || all.join(' | ')];
  }],
  ['V1: below 900 px every mode has a menu button that opens the list on the left (chat, Code, Cloud), also on an upright tablet', async () => {
    const out = [], all = [];
    for (const url of ['/chat', '/code', '/chat?mode=cowork']) { const { page, errs } = await open(url); all.push(...errs); page.setDefaultTimeout(6000); await page.waitForSelector('.v-side', { state: 'attached' }); await page.waitForTimeout(400);
      for (const w of [390, 768, 899, 900]) { await page.setViewportSize({ width: w, height: 800 }); await page.waitForTimeout(350);
        const r = await page.evaluate(() => { const b = [...document.querySelectorAll('.menu-btn')].filter(e => { const q = e.getBoundingClientRect(), h = q.width ? document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2) : null; return h && e.contains(h); }), s = document.querySelector('.v-side').getBoundingClientRect(); return { n: b.length, side: s.right > 60 }; });
        if (w < 900 ? r.n !== 1 : r.n || !r.side) out.push(`${url} at ${w}: ${r.n} menu buttons, list ${r.side ? 'shown' : 'hidden'}`);
        if (w === 768 && r.n) { await page.evaluate(() => [...document.querySelectorAll('.menu-btn')].find(e => e.getBoundingClientRect().width).click()); await page.waitForTimeout(500); if (!await page.evaluate(() => document.querySelector('.v-side').getBoundingClientRect().left >= 0)) out.push(url + ': the list did not open'); await page.keyboard.press('Escape'); await page.waitForTimeout(400); } }
      await page.close(); }
    return [!out.length || out.join(' · '), !all.length || all.join(' | ')];
  }],
  ['V1 Code: the conversation scrolls by hand when a project is opened directly, and it fades out under the top row', async () => {
    const history = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, role: i % 2 ? 'assistant' : 'user', content: (i % 2 ? 'I changed style.css and index.html. ' : 'Please change the page. ').repeat(i % 2 ? 24 : 3), created_at: 1 })), out = [];
    for (const [w, h] of [[1280, 760], [390, 780]]) {
      const { page, errs } = await open('/code?p=1', { '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] }, '/api/chats': [{ id: 80, title: 'Session' }], '/api/chats/80': history });
      page.setDefaultTimeout(8000); await page.setViewportSize({ width: w, height: h }); await page.waitForFunction(() => { const m = document.querySelector('.ide-ai .msgs'); return m && m.scrollHeight > m.clientHeight + 300; }); await page.evaluate(() => { document.querySelector('.ide-ai .msgs').scrollTop = 0; });
      const at = await page.evaluate(() => { const r = document.querySelector('.ide-ai').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await page.mouse.move(at[0], at[1]); await page.mouse.wheel(0, 240); await page.waitForTimeout(400);
      const r = await page.evaluate(() => { const f = getComputedStyle(document.querySelector('.ide-ai'), '::before'); return { top: Math.round(document.querySelector('.ide-ai .msgs').scrollTop), fade: f.content !== 'none' && f.display !== 'none' && /gradient/.test(f.backgroundImage) && f.pointerEvents === 'none', scene: document.querySelector('.chat.view').dataset.scene }; });
      if (r.top < 200) out.push(`${w}: a wheel moved it ${r.top} px (scene ${r.scene})`); if (!r.fade) out.push(w + ': no fade under the top row'); if (errs.length) out.push(errs.join(' | ')); await page.close();
    }
    return [!out.length || out.join(' · ')];
  }],
  ['Chat and Code: scrolling up while the answer is written stops the page from following, the place stays when the answer ends, and back at the end it follows again', async () => {
    const history = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, role: i % 2 ? 'assistant' : 'user', content: (i % 2 ? 'I changed style.css and index.html. ' : 'Please change the page. ').repeat(i % 2 ? 20 : 3), created_at: 1 }));
    const see = async (kind, w, h) => {
      const [url, box, inp, go] = kind === 'chat' ? ['/chat?id=80', '#msgs', '#t', '#go'] : ['/code?p=1', '#cmsgs', '#ct', '#cgo'], out = [], name = kind + ' ' + w;
      const { page, errs } = await open(url, { init: STREAM, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] }, '/api/chats': [{ id: 80, title: 'Session' }], '/api/chats/80': history });
      page.setDefaultTimeout(8000); await page.setViewportSize({ width: w, height: h }); await page.waitForFunction(b => { const m = document.querySelector(b); return m && m.scrollHeight > m.clientHeight + 300; }, box);
      const at = () => page.evaluate(b => { const m = document.querySelector(b), u = [...m.querySelectorAll('.msg.user')].at(-1); return { y: Math.round(u.getBoundingClientRect().top), left: Math.round(m.scrollHeight - m.clientHeight - m.scrollTop) }; }, box);
      const wheel = async (d, now = async () => (await at()).y) => { for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, d); await page.waitForTimeout(25); } for (let i = 0, p = null; i < 10; i++) { await page.waitForTimeout(200); const q = await now(); if (q === p) break; p = q; } }; // รอจนล้อหยุด: เครื่องช้าส่งล้อครั้งท้ายมาทีหลัง
      await page.fill(inp, 'Make the title blue'); await page.click(go); await page.waitForFunction(() => __s.length > 0);
      await page.evaluate(() => { __s.at(-1).send({ chat_id: 80 }); let n = 0; window.__t = setInterval(() => __s.at(-1).send({ t: 'Line ' + ++n + ' of the answer, long enough to be read.\n\n' }), 90); });
      await page.waitForTimeout(1200); const run = await at(); if (run.left > 60) out.push('does not follow the answer: ' + run.left + ' px left');
      const r = await page.evaluate(b => { const q = document.querySelector(b).getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, box); await page.mouse.move(r[0], r[1]);
      await wheel(-30); const up = await at(); await page.waitForTimeout(700); const still = await at(); if (Math.abs(still.y - up.y) > 3 || still.left < up.left + 60) out.push(`the page went on following: ${JSON.stringify([run, up, still])}`);
      for (let i = 0; i < 6 && (await at()).left > 60; i++) await wheel(900); await page.waitForTimeout(500); const back = await at(); if (back.left > 60) out.push('does not follow again at the end: ' + back.left);
      await wheel(-30); await page.evaluate(() => { clearInterval(window.__t); }); await page.waitForTimeout(300); const before = await at(); await page.evaluate(() => { __s.at(-1).send({ done: true, mid: 99, pct4h: 1, pctWeek: 1 }); __s.at(-1).end(); }); await page.waitForTimeout(900); const end = await at();
      if (before.left < 150 || Math.abs(end.y - before.y) > 3) out.push(`the page jumped when the answer ended: ${JSON.stringify([before, end])}`);
      if (w > 1000) { // กล่องความคิดที่กำลังไหล: เลื่อนขึ้นไปอ่านในกล่องได้เหมือนกัน
        await page.fill(inp, 'Why blue?'); await page.click(go); await page.waitForFunction(() => __s.length > 1); await page.evaluate(() => { __s.at(-1).send({ chat_id: 80 }); let n = 0; window.__t = setInterval(() => __s.at(-1).send({ th: 'Thought ' + ++n + ': look at the page once more before the change is made.\n' }), 60); });
        const th = page.locator(box + ' .msg.ai:last-child .think'), tb = th.locator('.think-b'); await th.waitFor(); await th.evaluate(d => { d.open = true; }); await page.waitForFunction(b => { const m = document.querySelector(b + ' .msg.ai:last-child .think-b'); return m && m.scrollHeight > m.clientHeight + 200; }, box);
        const pos = () => tb.evaluate(m => ({ top: Math.round(m.scrollTop), max: Math.round(m.scrollHeight - m.clientHeight) })); await tb.evaluate(m => { m.scrollTop = m.scrollHeight; }); await tb.hover(); await wheel(-10, async () => (await pos()).top); const a = await pos(); await page.waitForTimeout(600); const z = await pos();
        if (a.max - a.top < 60 || Math.abs(z.top - a.top) > 2 || z.max <= a.max) out.push(`the thinking box went on following: ${JSON.stringify([a, z])}`); await page.evaluate(() => { clearInterval(window.__t); __s.at(-1).send({ done: true, mid: 101, pct4h: 1, pctWeek: 1 }); __s.at(-1).end(); });
      }
      if (errs.length) out.push(errs.join(' | ')); await page.close(); return out.map(x => name + ': ' + x);
    };
    const all = (await Promise.all([see('chat', 1280, 720), see('chat', 390, 700), see('code', 1280, 720), see('code', 390, 760)])).flat();
    return [!all.length || all.join(' · ')];
  }],
  ['V1: a page that is still hidden while it loads, with reduced motion: no error, and its light and its text are there once it is shown', async () => {
    const HIDDEN = () => { const mm = window.matchMedia.bind(window), s = new CSSStyleSheet(); window.matchMedia = q => /reduced-motion/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); s.replaceSync('#app, #dx { display: none !important }'); document.adoptedStyleSheets = [s]; window.__show = () => { document.adoptedStyleSheets = []; }; };
    const dex = { allowed: true, max: 8, hops: 6, rules: [], dexes: [{ id: 1, name: 'Mali', role: 'page', kind: 'apps', watch: '', glyph: 'kat', color: '#b8641f', goal: 'g', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready' }], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] };
    const see = async (url, extra, host, art, words) => { // host = กล่องที่มี shadow root · art = ผืนที่ต้องมีจุดไฟ
      const { page, errs } = await open(url, { ...extra, init: HIDDEN }); page.setDefaultTimeout(8000); await page.evaluate(() => window.__show()); await page.waitForTimeout(700);
      const [n, text] = await page.evaluate(([h, a]) => { const r = h && document.querySelector(h)?.shadowRoot || document, c = a && r.querySelector(a), t = (r.querySelector('#app') || r).textContent; if (!a) return [1, t]; if (!c?.width) return ['no picture', t]; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) k++; return [k, t]; }, [host, art]);
      await page.close(); return [!errs.length || `${url}: ${errs.join(' | ')}`, n === 1 && !art || n > 200 || `${url}: the light is ${n}`, words.test(text) || `${url}: the text is missing`].filter(x => x !== true);
    };
    const bad = (await Promise.all([
      see('/chat', {}, '', '#vField canvas:last-of-type', /./), see('/chat?id=81', { '/api/chats': [{ id: 81, title: 'x' }], '/api/chats/81': [{ id: 1, role: 'user', content: 'Hello there' }, { id: 2, role: 'assistant', content: 'The answer is here' }] }, '', '', /The answer is here/),
      see('/dex', { '/api/dex': dex, '/api/dex/inbox': { needs: 0, items: [] }, '/api/dex/thread/0': { msgs: [], busy: false }, '/api/dex/thread/1': { msgs: [], busy: false } }, '#dx', '#face', /Mali/), see('/', { '/api/me': null }, '', '#hHolo', /./), see('/login', { '/api/me': null }, '', '#lField canvas:last-of-type', /./),
    ])).flat();
    return [!bad.length || bad.join(' · ')];
  }],
  ['Chat and Code: a picture that arrives late does not push the last answer out of view, and a reader further up, or one who has just pressed something, stays put', async () => {
    const PIC = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420"><rect width="300" height="420" fill="#c96"/></svg>', long = 'The first answer is long enough to fill the screen on its own. '.repeat(40), msgs = [{ id: 1, role: 'user', content: 'Draw a pelican' }, { id: 2, role: 'assistant', content: long }, { id: 3, role: 'user', content: 'Again' }, { id: 4, role: 'assistant', content: 'Here it is\n\n![pelican](/api/img/slow.svg)\n\nThe last answer is here' }];
    const see = async (url, sel, extra, W) => {
      const { page, errs } = await open('/login', { '/api/chats': [{ id: 81, title: 'x' }], '/api/chats/81': msgs, ...extra }), out = [], left = () => page.evaluate(q => { const b = document.querySelector(q); return [Math.round(b.scrollHeight - b.clientHeight - b.scrollTop), Math.round(b.scrollHeight - b.clientHeight), Math.round(b.scrollTop)]; }, sel); page.setDefaultTimeout(9000);
      for (const up of [0, 1, 2]) { let go; const wait = new Promise(k => { go = k; }); await page.unroute('**/slow.svg').catch(() => {}); await page.route('**/slow.svg', async r => { await wait; await r.fulfill({ contentType: 'image/svg+xml', body: PIC }).catch(() => {}); }); await page.setViewportSize({ width: W, height: 640 }); await page.goto('http://t.test' + url);
        await page.waitForFunction(q => { const b = document.querySelector(q); return b && b.scrollHeight > b.clientHeight + 200 && b.querySelector('img[src="/api/img/slow.svg"]'); }, sel); await page.waitForTimeout(600); const [a] = await left();
        if (up) { const c = await page.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel); await page.mouse.move(c[0], c[1]); if (up > 1) await page.mouse.click(c[0], c[1]); else for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, -40); await page.waitForTimeout(40); } await page.waitForTimeout(150); }
        const one = await left(); go(); await page.waitForFunction(q => document.querySelector(q + ' img[src="/api/img/slow.svg"]')?.complete, sel); await page.waitForTimeout(350); const two = await left();
        if (up ? up < 2 && one[0] < 60 || Math.abs(two[2] - one[2]) > 2 : a > 2 || two[1] < one[1] + 150 || two[0] > 2) out.push(`${url} at ${W}${['', ' reading further up', ' after a press'][up]}: ${JSON.stringify([a, one, two])}`); }
      if (errs.length) out.push(errs.join(' | ')); await page.close(); return out;
    };
    const code = { '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } };
    const bad = (await Promise.all([see('/chat?id=81', '#msgs', {}, 1280), see('/chat?id=81', '#msgs', {}, 390), see('/code?p=1', '#cmsgs', code, 1280)])).flat(); return [!bad.length || bad.join(' · ')];
  }],
  ['V1: a box that grows while typing shows no error in Chat and Code, and the last answer stays above it', async () => {
    const long = 'Plan the summer menu for my café with prices and costs. '.repeat(14), msgs = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, role: i % 2 ? 'assistant' : 'user', content: `Line ${i + 1}. ` + 'Some words to read here. '.repeat(6) }));
    const see = async (url, sel, field, W) => { const { page, errs } = await open('/login', { '/api/chats': [{ id: 81, title: 'x' }], '/api/chats/81': msgs, '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } }), out = []; await page.setViewportSize({ width: W, height: 720 }); await page.goto('http://t.test' + url); await page.waitForFunction(q => document.querySelectorAll(q + ' .msg').length > 8, sel); await page.waitForTimeout(500);
      const look = () => page.evaluate(([q, f]) => { const c = document.querySelector(f).closest('.compose'), l = document.querySelector(q + ' > .msg:last-of-type').getBoundingClientRect(); return { h: c.offsetHeight, gap: Math.round(c.getBoundingClientRect().top - l.bottom), said: [...document.querySelectorAll('#e, #ce')].map(x => x.textContent.trim()).join('') }; }, [sel, field]);
      const a = await look(); await page.fill(field, long); await page.waitForTimeout(500); const b = await look(); await page.fill(field, ''); await page.waitForTimeout(500); const c = await look();
      if (b.h < a.h + 40 || Math.min(a.gap, b.gap, c.gap) < 0 || a.said + b.said + c.said) out.push(`${url} at ${W}: ${JSON.stringify([a, b, c])}`); if (errs.length) out.push(url + ' ' + errs[0]); await page.close(); return out; };
    const bad = (await Promise.all([see('/chat?id=81', '#msgs', '#t', 390), see('/chat?id=81', '#msgs', '#t', 1280), see('/code?p=1', '#cmsgs', '#ct', 390), see('/code?p=1', '#cmsgs', '#ct', 1280)])).flat(); return [!bad.length || bad.join(' · ')];
  }],
  ['English: no Thai word of ours is left on the main pages and in a running Cloud job', async () => {
    const ev = [{ type: 'user', text: 'Make a menu' }, { type: 'think', text: 'Read the notes first.' }, { type: 'text', text: 'The page is ready. '.repeat(8) }, { type: 'tool', id: 'b', name: 'browser', args: { action: 'open', url: 'http://localhost/menu.html' } }, { type: 'tool_result', id: 'b', ok: true, preview: 'opened' }, { type: 'usage', usage: { prompt_tokens: 48210, completion_tokens: 3210, cached_tokens: 30100 } }];
    const cw = st => ({ '/api/cowork': [{ id: 5, title: 'Menu', status: st, updated_at: 1 }], '/api/cowork/5': { id: 5, title: 'Menu', status: st, files: [{ path: 'menu.html', size: 2048 }], model: 'M', total: ev.length, events: ev } }), chat = { '/api/chats/1': { id: 1, title: 'Small talk', messages: [{ id: 1, role: 'user', content: 'Hello there' }, { id: 2, role: 'assistant', content: 'Hi! How can I help?', think: 'A greeting.' }] } };
    const seen = async (url, extra = {}) => { const { page, errs } = await open(url, { '/api/chats': [], ...extra, init: "try { localStorage.setItem('lang', 'en'); localStorage.setItem('li', '1'); } catch { /* preview frame */ }" }); await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(1200); const left = await page.evaluate(() => window.i18nMissing ? i18nMissing() : ['the English files are not loaded']); await page.close(); return [...left, ...errs].map(x => url + ': ' + x); };
    const bad = (await Promise.all([seen('/chat'), seen('/chat?id=1', chat), seen('/code'), seen('/chat?mode=cowork', cw('done')), seen('/chat?mode=cowork&task=5', cw('running')), seen('/chat?mode=cowork&task=5', cw('error')), seen('/account'), seen('/developers')])).flat(); return [!bad.length || bad.join(' · ').slice(0, 900)];
  }],
  ['English: an error from the server is in English on Chat, in a notice, inside Dex and at sign-in', async () => {
    const init = "try { localStorage.setItem('lang', 'en'); localStorage.setItem('li', '1'); } catch { /* preview frame */ }", bad = [];
    const A = await open('/chat', { '/api/chats': [], init, chat: () => [{ chat_id: 7 }, { error: 'ตอนนี้มีคนใช้โมเดลนี้เยอะ ลองใหม่อีกครั้งในไม่กี่วินาที หรือเลือกโมเดลอื่น' }] }); await A.page.fill('#t', 'Hello'); await A.page.click('#go'); await A.page.waitForTimeout(900);
    const a = await A.page.evaluate(() => document.querySelector('#e').innerText); if (!/^Many people are using this model right now/.test(a) || /[ก-ฺเ-๛]/.test(a)) bad.push('Chat: ' + a);
    const B = await open('/chat?open=files', { init, '/api/files': { _status: 429, error: 'อัปโหลดบ่อยเกินไป รอสักครู่' }, '/api/chats': [] }); await B.page.evaluate(() => api('/files').catch(e => toast(e.message, 'bad'))); await B.page.waitForTimeout(300);
    const b = await B.page.evaluate(() => document.querySelector('.toast')?.innerText); if (b !== 'Too many uploads. Wait a moment.') bad.push('notice: ' + b);
    const d = { id: 1, name: 'Lead', role: 'lead', glyph: 'spark', color: '#b55031', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready' }, D = { allowed: true, max: 8, hops: 6, rules: [], dexes: [d], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] };
    const C = await open('/dex', { init, '/api/dex': D, '/api/dex/thread/0': { msgs: [], busy: false }, '/api/dex/inbox': { needs: 0, items: [] }, '/api/dex/costs': { _status: 403, error: 'แพลนของคุณใช้โมเดลนี้ไม่ได้' } }); await C.page.locator('#dx [data-act="spending"]').first().dispatchEvent('click', {}, { timeout: 6000 }); await C.page.waitForTimeout(700);
    const c = await C.page.locator('#dx #costBody').innerText().catch(() => ''); if (c.trim() !== 'Your plan does not include this model') bad.push('Dex: ' + c);
    const L = await open('/login', { init: "try { localStorage.setItem('lang', 'en'); } catch { /* preview frame */ }", '/api/me': null }), l = await L.page.evaluate(() => i18nText('รหัสผ่านต้องยาวอย่างน้อย 8 ตัว')); if (l !== 'The password needs at least 8 characters') bad.push('sign-in: ' + l);
    for (const x of [A, B, C, L]) { bad.push(...x.errs); await x.page.close(); } return [!bad.length || bad.join(' · ').slice(0, 900)];
  }],
  ['Reminder bars (plan ends soon, trial, news): in the chosen language, never over the message box or the team, every button can be pressed, and a closed bar stays away', async () => {
    const dex = { allowed: true, max: 8, hops: 6, rules: [], dexes: [{ id: 1, name: 'Mali', role: 'page', kind: 'apps', watch: '', glyph: 'kat', color: '#b8641f', goal: 'g', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready' }], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] }, bad = [];
    const see = async (url, lang, W, kind) => { const day = 864e5, me = { ...ME(0), ...(kind === 'trial' ? { trial_offer: { trial_end: Date.now() + 1.5 * day, pct: 20, pct_high: 30, code: 'TRY20' } } : { renew: { plan_id: 3, name: 'Max', exp: Date.now() + 1.5 * day, code: 'BACK10', pct: 10 } }) }, at = `${url} ${lang} ${W} ${kind}: `;
      const { page, errs } = await open('/login', { '/api/me': me, '/api/chats': [], '/api/dex': dex, init: `try { localStorage.setItem('lang', '${lang}'); } catch { /* preview frame */ }` }); await page.setViewportSize({ width: W, height: 740 }); await page.goto('http://t.test' + url); const bar = page.locator('.ann-dock .ann', { hasText: kind === 'trial' ? 'TRY20' : 'BACK10' }); await bar.waitFor(); await page.waitForTimeout(500);
      const r = await page.evaluate(() => { const b = document.querySelector('.ann-dock').getBoundingClientRect(), R = document.querySelector('#dx')?.shadowRoot || document, hit = [...R.querySelectorAll('#dock, .crew, .compose, #compose, .v-top, .v-pickc')].filter(e => e.offsetHeight).filter(e => { const k = e.getBoundingClientRect(); return k.right > b.left && k.left < b.right && k.bottom > b.top + 1 && k.top < b.bottom - 1; }).map(e => e.id || e.className);
        const press = [...document.querySelectorAll('.ann-dock .ann-go, .ann-dock button')].filter(e => { const k = e.getBoundingClientRect(); return k.height < 44 || !e.contains(document.elementFromPoint(k.x + k.width / 2, k.y + k.height / 2)); }).length; return { hit, press, out: b.left < 0 || b.right > innerWidth, text: document.querySelector('.ann-dock').innerText.replace(/\s+/g, ' ') }; });
      if (r.hit.length || r.press || r.out) bad.push(at + JSON.stringify(r)); if (/[\u0e00-\u0e7f]/.test(r.text) !== (lang === 'th')) bad.push(at + r.text);
      await bar.locator('button').click(); await page.reload(); await page.waitForTimeout(700); if (await bar.count()) bad.push(at + 'came back after closing'); if (errs.length) bad.push(at + errs[0]); await page.close(); };
    await Promise.all([['/chat', 'en', 390, 'renew'], ['/chat', 'th', 1280, 'trial'], ['/dex', 'en', 1280, 'renew'], ['/dex', 'th', 390, 'renew'], ['/account', 'en', 390, 'trial']].map(x => see(...x))); return [!bad.length || bad.join(' · ')];
  }],
  ['A short notice stands in the middle, inside the screen and above the message box, in the new and the old look', async () => {
    const TEXT = 'The message was not sent because the server took too long. Press send again or pick another model at the top.', bad = [];
    const see = async (url, field, W) => { const { page, errs } = await open('/login', { '/api/chats': [], '/api/projects/1': { id: 1, name: 'Site', instructions: '', gh: null, files: [{ path: 'index.html', content: '<h1>x</h1>' }] } }); await page.setViewportSize({ width: W, height: 740 }); await page.goto('http://t.test' + url); await page.locator(field).waitFor(); await page.waitForTimeout(400);
      const r = await page.evaluate(async ([t, f]) => { toast(t, 'bad'); await new Promise(x => setTimeout(x, 450)); const e = document.querySelector('.toast'), k = e.getBoundingClientRect(), box = document.querySelector(f).closest('form').getBoundingClientRect(), v1 = document.documentElement.classList.contains('v1'), half = k.width / 2 + 16, want = v1 && innerWidth > 899 ? Math.max(half, Math.min(innerWidth - half, (box.left + box.right) / 2)) : innerWidth / 2;
        return { left: Math.round(k.left), right: Math.round(k.right), off: Math.round((k.left + k.right) / 2 - want), cut: e.scrollWidth > e.clientWidth + 1, under: k.bottom > box.top && k.top < box.bottom }; }, [TEXT, field]);
      if (Math.abs(r.off) > 2 || r.left < 8 || r.right > W - 8 || r.cut || r.under) bad.push(`${url} at ${W}: ${JSON.stringify(r)}`); if (errs.length) bad.push(url + ' ' + errs[0]); await page.close(); };
    await Promise.all([['/chat', '#t', 360], ['/chat', '#t', 1280], ['/code?p=1', '#ct', 360], ['/code?p=1', '#ct', 1280], ['/chat?ui=4', '#t', 360], ['/chat?ui=4', '#t', 1280]].map(x => see(...x))); return [!bad.length || bad.join(' · ')];
  }],
  ['V1: a Cloud job at work: the box, the stop button and the live screen can be pressed, the steps share one column, and the last line stays above the box when it grows', async () => {
    const me = ME(0); me.plan = { ...me.plan, cowork: true }; me.models = [...me.models, { id: 36, name: 'Claude Sonnet 5.5 Eco', provider: 'anthropic', multiplier: 2.8, vision: 1, effort: 'none' }]; const long = 'The page is ready and I checked it at the size of a phone as well. '.repeat(12);
    const ev = [{ type: 'user', text: 'Make a menu' }, { type: 'think', text: 'Read the notes first.' }, { type: 'text', text: long }, { type: 'tool', id: 'b', name: 'browser', args: { action: 'open', url: 'http://localhost/a-very-long-address/menu.html' } }, { type: 'tool_result', id: 'b', ok: true, preview: 'opened' }, { type: 'usage', usage: { prompt_tokens: 48210, completion_tokens: 3210, cached_tokens: 30100, astra: { week_pct: .8 } } }, { type: 'text', text: long }, { type: 'ask', id: 'q1', question: 'Which colour?', options: ['Orange', 'Green'] }], bad = [];
    for (const [W, H] of [[390, 760], [1280, 720]]) { const { page, errs } = await open('/login', { '/api/me': me, '/api/cowork': [{ id: 5, title: 'Menu', status: 'running', updated_at: 1 }], '/api/cowork/5': q => { const from = +new URL(q.url()).searchParams.get('from') || 0; return { id: 5, title: 'Menu', status: 'running', files: [{ path: 'menu.html', size: 2048 }], model: 'M', total: ev.length, events: ev.slice(from) }; } }); page.setDefaultTimeout(9000);
      await page.route('**/api/cowork/5/live**', r => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="860"/>' })); await page.setViewportSize({ width: W, height: H }); await page.goto('http://t.test/chat?mode=cowork&task=5'); await page.locator('#cwwatch:not([hidden])').waitFor(); await page.waitForTimeout(500);
      const see = () => page.evaluate(() => { const o = [], m = document.querySelector('#cwmsgs'), kids = [...m.children].filter(x => x.checkVisibility()).map(x => x.getBoundingClientRect()), box = document.querySelector('#cwform').getBoundingClientRect();
        for (const q of ['#cwt', '#cwgo', '#cwatt', '#cwwatch', '#cwmod', '#cwpane']) { const e = document.querySelector(q), k = e.getBoundingClientRect(); if (![.2, .5, .8].every(f => e.contains(document.elementFromPoint(k.x + k.width * f, k.y + k.height / 2)))) o.push(q + ' is covered'); }
        if (Math.max(...kids.map(k => k.width)) - Math.min(...kids.map(k => k.width)) > 1 || Math.max(...kids.map(k => k.x)) - Math.min(...kids.map(k => k.x)) > 1) o.push('steps stand at different places'); if (kids.at(-1).bottom > box.top - 8) o.push('last line ' + Math.round(kids.at(-1).bottom - box.top) + ' under the box'); if (m.scrollHeight - m.clientHeight < 60) o.push('nothing to scroll'); return [o, Math.round(box.height)]; });
      const [a, h1] = await see(); await page.locator('#cwt').click(); await page.keyboard.insertText('one\ntwo\nthree\nfour\nfive'); await page.waitForTimeout(400); const [b, h2] = await see(); if (h2 < h1 + 40) b.push('the box did not grow'); for (const x of new Set([...a, ...b])) bad.push(W + ': ' + x); if (errs.length) bad.push(errs.join(' | ')); await page.close(); }
    return [!bad.length || bad.join(' · ')];
  }],
  ['V1 on a phone held sideways: no heading under the input, the price bar is one row; and the loading frame sits beside the side panel', async () => {
    const at = (page, host, sel) => page.evaluate(([h, q]) => { const e = (h && document.querySelector(h)?.shadowRoot || document).querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round); }, [host, sel]);
    const dex = { allowed: true, max: 8, hops: 6, rules: [], dexes: [{ id: 1, name: 'Mali', role: 'page', kind: 'apps', watch: '', glyph: 'kat', color: '#b8641f', goal: 'g', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready' }], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] };
    const above = async (url, extra, host, head, bar) => { const { page, errs } = await open(url, extra); await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500); const [h, b] = [await at(page, host, head), await at(page, host, bar)]; await page.close(); return [!errs.length || `${url}: ${errs.join(' | ')}`, h && b && h[1] >= 0 && h[3] <= b[1] + 2 || `${url}: heading ${h}, bar ${b}`]; };
    const prices = async () => { const { page } = await open('/plans'); await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(400); const b = await at(page, '', '#sDock'); await page.close(); return [b && b[3] - b[1] < 126 || `the price bar is ${b}`]; };
    const frame = async (W, side) => { const { page } = await open('/account'); await page.setViewportSize({ width: W, height: 760 }); await page.route('**/api/sites', () => {}); await page.goto('http://t.test/sites').catch(() => {}); await page.waitForSelector('.skel', { timeout: 6000 }); const f = await at(page, '', '.skel .sk'), n = await at(page, '', side); await page.close(); return [f && n && (W < 900 ? f[1] >= n[3] : f[0] >= n[2]) || `loading frame at ${W}: ${f}, beside ${n}`]; };
    return (await Promise.all([above('/', { '/api/me': null }, '', '.v-hero h1', '.v-hcap'), above('/code', {}, '', '.v-cs .cs-h', '#nf'), above('/dex', { '/api/dex': dex, '/api/dex/inbox': { needs: 0, items: [] }, '/api/dex/thread/0': { msgs: [], busy: false }, '/api/dex/thread/1': { msgs: [], busy: false } }, '#dx', '#hi', '.crew'), prices(), frame(1280, '.v-nav > .v-side'), frame(390, '.v-nav > .v-menub')])).flat();
  }],
  ['Cloud and Dex: new work that arrives while the user reads further up does not pull the page down', async () => {
    const me = ME(0); me.plan = { ...me.plan, cowork: true }; me.models = [...me.models, { id: 36, name: 'Claude Sonnet 5.5 Eco', provider: 'anthropic', multiplier: 2.8, vision: 1, effort: 'none' }]; let n = 14, sent = false, answer; const measured = new Promise(ok => { answer = ok; }); const text = i => ({ type: i % 6 ? 'text' : 'user', text: 'Step ' + i + ': read the file, change it, then check the result once more before going on. '.repeat(3) });
    const dex = { allowed: true, max: 8, hops: 6, rules: [], dexes: [{ id: 1, name: 'Mali', role: 'page', kind: 'apps', watch: '', glyph: 'kat', color: '#b8641f', goal: 'g', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready' }], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] };
    const said = (i, who, body) => ({ id: i, dex_id: 1, who, kind: 'text', body, at: 1 }), old = Array.from({ length: 12 }, (_, i) => said(i + 1, i % 2, 'Here is what I found on the page today. '.repeat(8)));
    const see = async (name, url, extra, find, act, seen = () => {}) => {
      const { page, errs } = await open(url, extra), out = []; page.setDefaultTimeout(8000); await page.setViewportSize({ width: 1280, height: 680 }); await page.waitForFunction(([d, s]) => { const m = (d ? document.querySelector('#dx')?.shadowRoot : document)?.querySelector(s); return m && m.scrollHeight > m.clientHeight + 300; }, find).catch(async () => { throw Error(name + ' has nothing to scroll: ' + (await page.locator('body').innerText()).slice(0, 200) + errs.join(' | ')); }); const box = page.locator(find.filter(Boolean).join(' '));
      const at = () => box.evaluate(m => ({ y: Math.round(m.scrollTop), max: Math.round(m.scrollHeight - m.clientHeight) })); await act(page);
      const r = await box.evaluate(m => { const q = m.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }); await page.mouse.move(r[0], r[1]);
      const y0 = (await at()).y; for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, -30); await page.waitForTimeout(30); } await page.waitForTimeout(150); for (let i = 0; i < 20 && (await at()).y > y0 - 88; i++) await page.waitForTimeout(100); /* เครื่องยุ่ง: รอให้เลื่อนครบทั้งสามครั้งก่อนวัด */ const up = await at(); seen(); let now = up; for (let i = 0; i < 30 && now.max <= up.max + 20; i++) { await page.waitForTimeout(200); now = await at(); }
      if (up.max - up.y < 60 || now.max <= up.max + 20 || Math.abs(now.y - up.y) > 2) out.push(`${name}: ${JSON.stringify([up, now])}`); if (errs.length) out.push(errs.join(' | ')); await page.close(); return out;
    };
    const cloud = q => { const from = +new URL(q.url()).searchParams.get('from') || 0; if (from) n += 3; return { id: 5, title: 'Work', status: 'running', files: [], model: 'M', total: n, events: Array.from({ length: n }, (_, i) => text(i)).slice(from) }; };
    const all = (await Promise.all([
      see('Cloud', '/chat?mode=cowork&task=5', { '/api/me': me, '/api/cowork': [{ id: 5, title: 'Work', status: 'running', updated_at: 1 }], '/api/cowork/5': cloud }, ['', '#cwmsgs'], async () => {}),
      see('Dex', '/dex?id=1', { '/api/dex': dex, '/api/dex/inbox': { needs: 0, items: [] }, '/api/dex/1/run': () => ({ _wait: measured.then(() => { sent = true; }), data: { ok: true } }), '/api/dex/thread/1': () => ({ msgs: sent ? [...old, said(13, 0, 'And now?'), said(14, 1, 'The new answer is here. '.repeat(30))] : old, busy: false }) }, ['#dx', '#scroll'],
        async page => { await page.locator('#dx textarea').first().fill('And now?'); await page.locator('#dx textarea').first().press('Enter'); await page.waitForTimeout(300); }, answer)])).flat(); // คำตอบใหม่มาหลังวัดตำแหน่งแรกเสมอ เครื่องช้าก็ไม่พลาด
    return [!all.length || all.join(' · ')];
  }],
  ['V1 Dex: a Lead plan that waits is counted on the start page and can be started from the inbox, and the light behind the face fades out before the edge', async () => {
    const dx = (id, name, role, glyph, color) => ({ id, name, role, glyph, color, goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready' });
    const job = { id: 7, lead_id: 1, thread: 1, title: 'Opening day poster', cap: 40, hops: 0, status: 'planned', spent: 0, est: 5, steps: [{ id: 21, dex_id: 2, title: 'Find poster styles', status: 'planned', est: 5, cost: 0 }] };
    const D = { allowed: true, max: 8, hops: 6, rules: [], dexes: [dx(1, 'Lead', 'lead', 'spark', '#b55031'), dx(2, 'Rae', 'repo', 'code', '#526697')], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [job], tasks: [] };
    const { page, errs, calls } = await open('/dex', { '/api/dex': D, '/api/dex/inbox': { needs: 0, items: [] }, '/api/dex/thread/0': { msgs: [], busy: false }, '/api/dex/thread/1': { msgs: [], busy: false }, '/api/dex/job/7': { ok: true } });
    page.setDefaultTimeout(6000); await page.waitForTimeout(1500); const sr = s => page.locator('#dx ' + s);
    const edge = await sr('#face').evaluate(c => { const g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const x = g.getContext('2d'); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, row = y => { let m = 0; for (let i = 0; i < c.width; i++) m = Math.max(m, d[(y * c.width + i) * 4 + 3]); return m; }; return { top: row(0), end: row(c.height - 1), mid: row(c.height >> 1) }; });
    const pill = await sr('.pills [data-act="inbox"]').innerText(); await sr('.pills [data-act="inbox"]').click(); await page.waitForTimeout(500); const box = await sr('#page').innerText();
    await sr('#page [data-act="jstart:7"]').click(); await page.waitForTimeout(400); const go = calls.filter(c => c.m === 'POST' && c.p === '/api/dex/job/7').map(c => JSON.parse(c.body).action);
    return [!errs.length || errs.join(' | '), /1/.test(pill) || 'start page says ' + pill, /Opening day poster/.test(box) && !/Nothing needs you/.test(box) || 'inbox says ' + box.slice(0, 160), go.join() === 'start' || 'start sent ' + go.join(), edge.mid > 60 && edge.top <= 4 && edge.end <= 4 || 'light is cut at the edge: ' + JSON.stringify(edge)];
  }],
  ['V1: the panel on the left stands in one place on Chat, Code, Dex and Account, and centred headings share one middle (home on a phone, Arena)', async () => {
    const out = [], all = [], at = {}, dex = { '/api/dex': { dexes: [{ id: 1, name: 'Coder', role: 'code', status: 'idle', prompt: '', model: null, effort: '', glyph: 'kat', color: '#8b9cff', cap_day: 60, spent_today: 0, spent_week: 0, paused: 0 }], tasks: [], cap_all: 0, spent_all: 0, open: 0 }, '/api/dex/thread/1': { msgs: [], busy: false } };
    for (const url of ['/chat', '/code', '/dex', '/account']) { const { page, errs } = await open(url, url === '/dex' ? dex : {}); all.push(...errs); page.setDefaultTimeout(6000); await page.setViewportSize({ width: 1440, height: 810 }); await page.waitForTimeout(900);
      at[url] = await page.evaluate(() => { const s = document.querySelector('#dx')?.shadowRoot, P = s ? s.querySelector('aside') : document.querySelector('.v-side'), r = e => { if (!e) return 'none'; const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round).join(','); }, row = n => [...P.querySelectorAll('a, button')].find(e => e.textContent.trim() === n); return [r(P), r(row('Chat')), r(row('Dex')), r(P.querySelector('.v-me, .who'))].join(' '); }); await page.close(); }
    for (const url of ['/code', '/dex', '/account']) if (at[url] !== at['/chat']) out.push(`${url} ${at[url]} but chat ${at['/chat']}`);
    for (const [url, w, sel, extra] of [['/', 390, 'h1 > span', { '/api/me': null }], ['/arena', 1440, 'h1, .ar-blind', {}]]) { const { page, errs } = await open(url, extra); all.push(...errs); page.setDefaultTimeout(6000); await page.setViewportSize({ width: w, height: 810 }); await page.waitForSelector(sel); await page.waitForTimeout(500);
      const m = await page.$$eval(sel, l => l.map(e => { const g = document.createRange(); g.selectNodeContents(e); const q = e.matches('.ar-blind') ? e.getBoundingClientRect() : g.getBoundingClientRect(); return Math.round((q.left + q.right) / 2); })); if (m.length < 2 || Math.max(...m) - Math.min(...m) > 2) out.push(`${url} middles ${m}`); await page.close(); }
    return [!out.length || out.join(' · '), !all.length || all.join(' | ')];
  }],
  ['V1: the admin switch saves the look, and the setting takes every page back to 5.0 and on again by itself', async () => {
    const { page, errs, calls } = await open('/admin?tab=system', { admin: 1, '/api/me': ME(1), '/api/admin/settings': { env: {}, maintenance: '0' }, '/api/admin/backups': [], '/api/admin/events': [], '/api/admin/audit': [], '/api/admin/alerts': [] }); page.setDefaultTimeout(6000);
    const sw = page.locator('#mf [name=ui_v1]'); await sw.waitFor({ state: 'attached' }); const first = await sw.isChecked(); await page.locator('#mf label:has([name=ui_v1])').click(); await page.locator('#mf').evaluate(f => f.requestSubmit()); await page.waitForTimeout(300);
    const put = calls.find(c => c.m === 'PUT' && c.p === '/api/admin/settings'), sent = put ? JSON.parse(put.body).ui_v1 : null; await page.close();
    let on = '0'; const { page: p2, errs: e2 } = await open('/plans', { '/api/settings/public': () => ({ search: true, ui_v1: on }) }), v1 = () => p2.evaluate(() => document.documentElement.classList.contains('v1'));
    await p2.waitForFunction(() => localStorage.getItem('uisrv') === '4' && !document.documentElement.classList.contains('v1'), null, { timeout: 6000 }).catch(() => {}); await p2.waitForTimeout(500); const off = await v1(); on = '1'; await p2.reload(); await p2.waitForFunction(() => !localStorage.getItem('uisrv') && document.documentElement.classList.contains('v1'), null, { timeout: 6000 }).catch(() => {}); await p2.waitForTimeout(300); const back = await v1(); await p2.close();
    return [first || 'the switch is off although V1 is on', sent === '0' || 'saved ' + sent, !off || 'setting 0 still shows V1', back || 'setting 1 does not bring V1 back', ![...errs, ...e2].length || [...errs, ...e2].join(' | ')];
  }],
  ['home (V1, computer): the hologram scrolls with the heading, stands beside the content after it, and is never on top of the words on the way down or back up', async () => {
    const { page, errs } = await open('/'); await page.setViewportSize({ width: 1440, height: 810 }); await page.reload(); await page.waitForSelector('#hHolo'); await page.waitForTimeout(700);
    const at = () => page.evaluate(() => { const c = document.querySelector('#hHolo').getBoundingClientRect(), r = c.height / 2.9, my = c.top + c.height / 2, mx = c.left + c.width / 2, t = [...document.querySelectorAll('#hCap, .v-hero h1 span, [data-hsec] h2, [data-hsec] h2 + p')].map(e => e.getBoundingClientRect()).filter(b => b.width && b.bottom > 90); return { y: Math.round(scrollY), pin: document.querySelector('.v-home').classList.contains('pin'), hit: t.some(b => my + r * .9 > b.top + 4 && my - r * .9 < b.bottom && mx + r * .9 > b.left && mx - r * .9 < b.right) }; });
    const seen = []; for (let y = 0; y <= 640; y += 40) { await page.evaluate(v => scrollTo(0, v), y); await page.waitForTimeout(40); seen.push(await at()); } for (let i = 0; i < 18; i++) { await page.waitForTimeout(50); seen.push(await at()); } const beside = await at(); for (let y = 640; y >= 0; y -= 40) { await page.evaluate(v => scrollTo(0, v), y); await page.waitForTimeout(40); seen.push(await at()); } await page.waitForTimeout(500); const top = await at();
    const hits = seen.filter(s => s.hit).map(s => s.y); return [!hits.length || 'on top of the heading at scroll ' + hits.join(', '), beside.pin || 'not beside the content', !top.pin && !top.hit || 'does not return above the heading', !errs.length || errs.join(' | ')];
  }],
  ['effort slider (5.0 look): drag, tap a name and arrow keys pick a level, a swipe up over it does not; the chip, the saved choice and the message all follow', async () => {
    const me = ME(0); me.models = [{ id: 3, name: 'Opus', provider: 'anthropic', multiplier: 5, vision: 1, effort: 'anthropic', cap_pct: 0 }, { id: 4, name: 'Luna', provider: 'openai', multiplier: 1, vision: 1, effort: 'openai', effort_levels: 'low,medium,high,xhigh,max', cap_pct: 0 }, ...models];
    const { page, errs, calls } = await open('/chat', { init: V4, '/api/me': me }); page.setDefaultTimeout(5000);
    const dial = page.locator('.efc .dial'), chip = async () => (await page.locator('#eff').innerText()).trim(), now = () => dial.getAttribute('aria-valuetext'), saved = () => page.evaluate(() => localStorage.getItem('effort'));
    const first = await chip(); await page.click('#eff'); await dial.waitFor(); const start = await now(), names = await page.locator('.efc-s button').allInnerTexts();
    await page.evaluate(() => Promise.all(document.getAnimations().filter(x => x.effect?.getComputedTiming().iterations !== Infinity).map(x => x.finished.catch(() => 0)))); // การ์ดเปิดนิ่งก่อนค่อยวัดตำแหน่ง เครื่องช้าจะได้ไม่ลากพลาด
    const r = await dial.boundingBox(), y = r.y + r.height / 2; await page.mouse.move(r.x + r.width / 2, y); await page.mouse.down(); for (let i = 1; i <= 6; i++) await page.mouse.move(r.x + r.width / 2 + i * r.width / 12, y); await page.mouse.up(); const right = [await now(), await saved(), await chip()];
    const touch = await page.context().newCDPSession(page), at = (type, dy = 0) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: r.x + 20, y: y + dy }] });
    await at('touchStart'); for (let i = 1; i <= 8; i++) await at('touchMove', -i * 12); await at('touchEnd'); const swiped = await now(); await at('touchStart'); await at('touchEnd'); await page.waitForTimeout(120); const tapped = await now();
    await page.click('.efc-s [data-ef="medium"]'); const named = await now(); await dial.focus(); await page.keyboard.press('ArrowRight'); const key = [await now(), await saved()]; await page.keyboard.press('Home'); await page.keyboard.press('End'); await page.keyboard.press('ArrowLeft'); const last = await now();
    const lit = () => page.evaluate(() => { const c = document.querySelector('.efc .dial canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] - d[i + 2] > 90) n++; return n; }); await page.waitForTimeout(700); const high = await lit();
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.keyboard.press('Home'); await page.waitForTimeout(150); const none = await lit(); await page.keyboard.press('End'); await page.waitForTimeout(150); const full = await lit(); await page.click('.efc-s [data-ef="high"]');
    await page.keyboard.press('Escape'); await page.waitForTimeout(350); const closed = await page.locator('.efc').count(); await page.fill('#t', 'สวัสดี'); await page.keyboard.press('Enter'); await page.waitForTimeout(700); const body = JSON.parse(calls.find(c => c.p === '/api/chat')?.body || '{}');
    return [!errs.length || errs.join(' | '), first === 'Medium' && start === 'Medium' || `starts at ${first} / ${start}`, names.length === 5 || 'levels: ' + names, String(right) === 'Max,max,Max' || 'drag: ' + right, swiped === 'Max' || 'a swipe up changed it to ' + swiped, tapped === 'Instant' || 'tap: ' + tapped,
      named === 'Medium' || 'name: ' + named, String(key) === 'High,high' || 'arrow: ' + key, last === 'High' || 'Home, End, left: ' + last, high > 200 && full > high && none === 0 || `lit dots: high ${high}, Max ${full}, Instant ${none}`, closed === 0 || 'the card stays open', body.effort === 'high' || 'sent: ' + body.effort];
  }],
  ['effort slider (5.0 look): only the levels a model has; what was saved for another model moves to a level that exists and never above it', async () => {
    const list = [{ id: 4, name: 'Luna', effort: 'openai', effort_levels: 'low,medium,high,xhigh,max' }, { id: 5, name: 'Neon', effort: 'openai' }, { id: 6, name: 'Carbon', effort: 'openai', effort_levels: 'low,medium,high' }, { id: 7, name: 'Two', effort: 'anthropic', effort_levels: 'low,high' }, { id: 8, name: 'Plain', effort: 'none' }].map(m => ({ provider: 'openai', multiplier: 1, vision: 1, cap_pct: 0, ...m })), out = [];
    const see = async (saved, model) => { const me = ME(0); me.models = list; const { page, errs } = await open('/chat', { '/api/me': me, init: `try { localStorage.setItem('ui', '4'); localStorage.setItem('effort', ${JSON.stringify(saved)}); localStorage.setItem('model', '${list.find(m => m.name === model).id}'); } catch {}` }); page.setDefaultTimeout(5000);
      const shown = await page.locator('#eff').isVisible(); let v = '', n = []; if (shown) { v = (await page.locator('#eff').innerText()).trim(); await page.click('#eff'); await page.locator('.efc .dial').waitFor(); n = await page.$$eval('.efc-s [data-ef]', b => b.map(x => x.dataset.ef)); } out.push(errs.join(' | ')); await page.close(); return `${v}: ${n}`; };
    const [a, b, c, d, e] = [await see('max', 'Luna'), await see('', 'Neon'), await see('max', 'Carbon'), await see('medium', 'Two'), await see('high', 'Plain')];
    return [!out.join('') || out.join(' | '), a === 'Extra High: low,medium,high,xhigh' || a, b === 'Low: low,medium,high,xhigh' || b, c === 'Medium: low,medium,high' || c, /^(Low|High): low,high$/.test(d) || d, e === ': ' || 'a model without levels shows ' + e];
  }],
  ['appearance: an accent colour picked in Settings is used in chat, on the public pages and in OpenDex, in both themes', async () => {
    const out = [], want = { light: '#1a62d6', dark: '#6cb6ff' };
    for (const theme of ['light', 'dark']) {
      const { page, errs } = await open('/chat', { '/api/settings/public': { search: true, opendex: 'all' }, '/api/dex': { allowed: true, max: 8, hops: 6, rules: [], dexes: [], connectors: [], sites: [], log: [], usage: {}, items: [], approvals: [], jobs: [], tasks: [] }, init: `try { localStorage.setItem('theme', '${theme}'); } catch {}` }); page.setDefaultTimeout(5000);
      const accent = q => page.evaluate(q => getComputedStyle(document.querySelector(q)).getPropertyValue('--accent').trim(), q), before = await accent('body');
      await page.evaluate(() => settingsSheet('look')); await page.click('[data-ac="blue"]'); const got = [await accent('body')];
      for (const [url, q] of [['/plans', '.wrap'], ['/dex', '#dx']]) { await page.goto('http://t.test' + url); await page.waitForSelector(q); got.push(await accent(q)); }
      out.push(!errs.length || errs.join(' | '), before !== want[theme] || 'the default is already blue', got.every(x => x.includes(want[theme])) || theme + ': ' + got); await page.close();
    }
    return out;
  }],
  ['mascot: on a new chat, off everywhere from Settings and still off after a reload', async () => {
    const { page, errs } = await open('/chat'); page.setDefaultTimeout(5000); const seen = (q = '.empty-pet') => page.locator(q).isVisible(), before = await seen();
    const drawn = await page.evaluate(() => { const c = document.querySelector('.empty-pet'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n; });
    const flip = async v => { await page.evaluate(() => settingsSheet('look')); await page.click(`[data-seg="pet"] [data-v="${v}"]`); await page.keyboard.press('Escape'); await page.waitForTimeout(350); };
    await flip('0'); const off = await seen(), hello = await page.locator('.empty .stat').isVisible(); await page.reload(); await page.waitForTimeout(800); const still = await seen(); await page.goto('http://t.test/404'); await page.waitForTimeout(700); const lost = await seen('#nfc'), text = await page.locator('#app').innerText(); await page.goto('http://t.test/chat'); await page.waitForTimeout(800); await flip(''); const back = await seen();
    return [!errs.length || errs.join(' | '), before || 'no mascot on a new chat', drawn > 500 || 'an empty picture: ' + drawn, !off && !still && !lost || `still there: after the switch ${off}, after a reload ${still}, not found ${lost}`, hello || 'the greeting went away with it', /ไม่พบหน้านี้/.test(text) || 'not found page: ' + text.slice(0, 80), back || 'does not come back'];
  }],
  ['OpenDex: faces show what each Dex is doing, old Dexes get a new face, and the picked face and colour are saved', async () => {
    const now = Date.now(), dx = (id, name, role, glyph, color, o = {}) => ({ id, name, role, glyph, color, goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready', self: false, ...o });
    const dexes = [dx(1, 'Lead', 'lead', 'spark', '#b55031'), dx(2, 'Coder', 'repo', 'code', '#526697', { status: 'Working' }), dx(3, 'Inbox', 'inbox', 'book', '#926731', { active: 0, status: 'Paused' }), dx(4, 'Site', 'site', 'web', '#347469')];
    const D = { allowed: true, max: 8, hops: 6, rules: [], dexes, connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], jobs: [], tasks: [{ id: 30, dex_id: 2, title: 'Fix the footer', status: 'working', from_dex: 0, thread: 2, at: now }], approvals: [{ id: 9, dex_id: 4, sev: 'fix', title: 'Publish', body: 'x', status: 'new', at: now }] };
    const { page, errs, calls } = await open('/dex?id=1', { '/api/dex': q => q.method() === 'POST' ? { ok: true, id: 5 } : D, '/api/dex/thread/1': { msgs: [{ id: 1, dex_id: 1, who: 1, kind: 'report', body: 'Ready.', data: {}, at: now }], busy: false } }); page.setDefaultTimeout(5000); const sr = s => page.locator('#dx ' + s);
    const face = i => page.evaluate(i => document.querySelector('#dx').shadowRoot.querySelectorAll('aside .dface')[i]?.getAttribute('class') || '', i), moods = [await face(0), await face(1), await face(2), await face(3)], stamp = await sr('#page use').first().getAttribute('href');
    await sr('[data-act="new"]').first().dispatchEvent('click'); await sr('[data-act="tpl:1"]').first().click(); await sr('.faces button').first().waitFor(); const count = [await sr('.faces button').count(), await sr('.tones button').count()];
    await sr('.faces [data-act="glyph:cat"]').click(); await sr('.tones [data-act="color:#58b7ff"]').click(); const wide = await page.evaluate(() => document.scrollingElement.scrollWidth);
    await sr('input[name=url]').fill('https://shop.example/').catch(() => {}); await sr('#builder button.primary').click(); await page.waitForTimeout(400); const made = JSON.parse(calls.find(c => c.m === 'POST' && c.p === '/api/dex')?.body || '{}');
    return [!errs.length || errs.join(' | '), /s-idle/.test(moods[0]) && /s-work/.test(moods[1]) && /s-sleep/.test(moods[2]) && /s-ask/.test(moods[3]) || 'moods: ' + moods.join(' / '), stamp === '#df-crystal' || 'face in the thread: ' + stamp, String(count) === '18,8' || 'pickers: ' + count, made.glyph === 'cat' && made.color === '#58b7ff' || 'saved: ' + made.glyph + ' ' + made.color, wide <= 400 || 'the page is ' + wide + ' wide'];
  }],
  ['OpenDex: the frame is there before the first answer, and a second message written while the first is on its way goes out after it', async () => {
    const d = { id: 1, name: 'Coder', role: 'repo', glyph: 'robot', color: '#58b7ff', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready', self: false }, order = [];
    const D = { allowed: true, max: 8, hops: 6, rules: [], dexes: [d], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] };
    const { page, errs } = await open('/dex?id=1', { '/api/settings/public': { search: true, opendex: 'all' }, '/api/dex': { _wait: 2500, data: D }, '/api/dex/thread/1': { msgs: [{ id: 1, dex_id: 1, who: 1, kind: 'report', body: 'Ready.', data: {}, at: Date.now() }], busy: false }, '/api/dex/1/run': q => { order.push([JSON.parse(q.postData()).text, Date.now()]); return { _wait: 900, data: { ok: true, task_id: 30 + order.length, status: 'queued' } }; } }); page.setDefaultTimeout(6000); const sr = s => page.locator('#dx ' + s);
    const early = await page.evaluate(() => { const s = document.querySelector('#dx')?.shadowRoot; return { skel: !!s?.querySelector('#page .skel, #page [role=status]'), name: !!s?.querySelector('header [data-act="drawer"]'), welcome: !!s?.querySelector('[data-act="starter"]') }; });
    const box = sr('#compose textarea'); await box.waitFor(); await box.fill('one'); await box.press('Enter'); await page.waitForTimeout(150); await box.fill('two'); await box.press('Enter'); await page.waitForTimeout(200); const held = order.length; await page.waitForTimeout(2300);
    return [!errs.length || errs.join(' | '), early.skel && early.name && !early.welcome || 'first look: ' + JSON.stringify(early), held === 1 || 'sent at once: ' + held, String(order.map(x => x[0])) === 'one,two' || 'sent: ' + order.map(x => x[0]), await box.inputValue() === '' || 'left in the box: ' + await box.inputValue()];
  }],
  ['OpenDex: on a device that opened it before, the frame is there before the account answers, and the page goes on in the same frame', async () => {
    const d = { id: 1, name: 'Coder', role: 'repo', glyph: 'robot', color: '#58b7ff', goal: 'g', kind: 'apps', watch: '', budget: 40, every: 24, hour: 8, model: 'auto', active: 1, alone: [], spent: 0, status: 'Ready', self: false };
    const D = { allowed: true, max: 8, hops: 6, rules: [], dexes: [d], connectors: [], sites: [], log: [], usage: { plan_pct: 1, week: 1 }, items: [], approvals: [], jobs: [], tasks: [] }, base = { '/api/settings/public': { search: true, opendex: 'all' }, '/api/dex': D, '/api/dex/thread/1': { msgs: [], busy: false } };
    const look = page => page.evaluate(() => { const h = document.querySelector('#dx'), s = h?.shadowRoot; if (h && !window.__first) window.__first = h; return { frame: !!s?.querySelector('main header'), load: !!s?.querySelector('#page [role=status]'), name: /Coder/.test(s?.querySelector('aside')?.textContent || ''), same: h === window.__first, kept: localStorage.getItem('dexok') }; });
    const slow = { ...base, '/api/me': { _wait: 1800, data: API(0, 1)['/api/me'] } }, seen = () => { try { localStorage.setItem('li', '1'); localStorage.setItem('dexok', '1'); } catch { /* */ } };
    const a = await open('/dex?id=1', { ...slow, init: () => { try { localStorage.setItem('li', '1'); } catch { /* */ } } }), first = await look(a.page); await a.page.waitForTimeout(1700); const later = await look(a.page); // เครื่องใหม่: รอบัญชีก่อน แล้วจำไว้
    const b = await open('/dex?id=1', { ...slow, init: seen }), early = await look(b.page); await b.page.waitForTimeout(1700); const done = await look(b.page);
    const c = await open('/dex', { ...base, '/api/settings/public': { search: true, opendex: '' }, '/api/dex': { allowed: false, paid: true }, init: seen }), shut = await c.page.evaluate(() => [/OpenDex is your AI team/.test(document.querySelector('#dx').shadowRoot.textContent), localStorage.getItem('dexok')]); // เลิกใช้ได้แล้ว = หน้าแนะนำ และไม่วาดกรอบก่อนอีก
    return [![...a.errs, ...b.errs, ...c.errs].length || [...a.errs, ...b.errs, ...c.errs].join(' | '), !first.frame && later.name && later.kept === '1' || 'new device: ' + JSON.stringify([first, later]), early.frame && early.load && !early.name || 'early: ' + JSON.stringify(early), done.name && done.same && !done.load || 'after: ' + JSON.stringify(done), shut[0] && shut[1] === null || 'not allowed: ' + JSON.stringify(shut)];
  }],
  ['Status: models without money to answer are said plainly on the status page, in the footer, in the help box and in chat, never as "a backup answers", in Thai and English', async () => {
    const st = v => ({ updated: Date.now(), models: ['Flash', 'Pro'].map(name => ({ name, uptime: 99.9, state: v === 'part' ? 'degraded' : 'down', down: true, part: v === 'part', paused: v === 'paused', routed: false, days: Array.from({ length: 30 }, () => ({ ok: 5, err: 0 })) })) }), out = [];
    for (const [v, en, head, badge, help, chat] of [['paused', 0, 'หยุดพักชั่วคราว 2 โมเดล', 'หยุดพักชั่วคราว', 'ตอนนี้หยุดพักชั่วคราว 2 โมเดล เป็นปัญหาฝั่งเรา', 'หยุดพักชั่วคราว เป็นปัญหาฝั่งเรา'], ['part', 0, '2 โมเดลตอบได้แค่บางคำขอ', 'ตอบได้บางคำขอ', 'ตอนนี้ 2 โมเดลตอบได้แค่บางคำขอ เป็นปัญหาฝั่งเรา', 'ตอบได้บางคำขอ เป็นปัญหาฝั่งเรา'], ['part', 1, '2 models can answer only some requests', 'Some requests only', '2 models can answer only some requests right now', 'Some requests only']]) {
      const x = { '/api/status': st(v), ...(en ? { init: () => { try { localStorage.setItem('lang', 'en'); } catch { /* กรอบที่ปิดไว้ */ } } } : {}) }, [a, b, c] = await Promise.all([open('/status', { ...x, '/api/me': null }), open('/support', x), open('/chat', x)]), errs = [...a.errs, ...b.errs, ...c.errs];
      const r = await a.page.evaluate(() => ({ h: document.querySelector('.k4-now h1').textContent, b: document.querySelector('.k4m .k4-s').textContent, foot: document.querySelector('#k4St:not([hidden])')?.textContent || '', wide: document.documentElement.scrollWidth - innerWidth }));
      await b.page.click('[data-hq="model"]', { timeout: 4000 }); await b.page.waitForTimeout(400); const h = await b.page.evaluate(() => document.querySelector('#hla').innerText);
      const pill = await c.page.evaluate(async () => { $('#model').value = '1'; modelUI(); await new Promise(ok => setTimeout(ok, 300)); const e = $('#mpill'); return e && !e.hidden ? e.textContent : ''; });
      out.push(!errs.length || errs.join(' | '), r.h === head || 'headline: ' + r.h, r.b === badge || 'label: ' + r.b, /2/.test(r.foot) || 'footer: ' + r.foot, r.wide <= 0 || 'wider than the phone', h.includes(help) || 'help: ' + h.slice(0, 900).replace(/\n+/g, ' / '), pill.startsWith(chat) || 'chat: ' + pill);
    }
    return out;
  }],
  ['Blog: an article shows its own pictures, real headings, tables and code you can read; links to our pages stay in the tab; Thai stays Thai in English mode', async () => {
    const body = 'ย่อหน้าแรก ดู[หน้าต่อ](/coding)\n\n## ลงโปรแกรม\n\n```bash\ncurl -fsSL https://claude.ai/install.sh | bash # จบ\n```\n\n![ปุ่มสร้างคำสั่ง](/posts/setup-steps.webp)\n\n| โมเดล | บาท |\n|---|---|\n| Luna | 0.03 |';
    const { page, errs } = await open('/blog/x', { '/api/blog/x': { title: 'ต่อเครื่องมือ', summary: 's', cover: '/posts/price.jpg', body, created_at: Date.now() }, init: () => localStorage.setItem('lang', 'en') });
    const r = await page.evaluate(async () => { const a = document.querySelector('.post-body'), $ = s => a.querySelector(s), img = $('.post-fig img'); await img.decode().catch(() => {}); const lum = c => { const v = c.match(/\d+/g).slice(0, 3).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }; const [x, y] = [getComputedStyle($('pre code')).color, getComputedStyle($('pre')).backgroundColor].map(lum).sort((p, q) => q - p);
      return { h2: $('h2')?.textContent, title: $('h1').textContent, pic: img.naturalWidth > 0, cap: $('figcaption')?.textContent, cover: !!$('.cover'), tab: $('.b a[href="/coding"]')?.target === '', td: $('td')?.textContent, read: Math.round((x + .05) / (y + .05)), faded: [...a.querySelectorAll('.tk-c')].map(x => x.textContent).join('|'), go: a.querySelector('.btn')?.getAttribute('href'), over: document.documentElement.scrollWidth - innerWidth }; });
    return [!errs.length || errs.join(' | '), r.h2 === 'ลงโปรแกรม' && r.title === 'ต่อเครื่องมือ' || 'heading: ' + r.h2 + ' / ' + r.title, r.pic && r.cap === 'ปุ่มสร้างคำสั่ง' && !r.cover || 'picture: ' + JSON.stringify([r.pic, r.cap, r.cover]), r.tab || 'our own link opens a new tab', r.td === 'Luna' || 'table: ' + r.td, r.read >= 5 || 'code contrast ' + r.read, r.faded === '# จบ' || 'faded: ' + r.faded, r.go === '/coding' || 'button: ' + r.go, r.over <= 0 || 'too wide ' + r.over];
  }],
  ['pay for a plan with a slip uploads the image', async () => {
    const { page, errs, calls } = await open('/plans');
    await page.click('[data-plan="2"]'); await page.waitForTimeout(300);
    await page.setInputFiles('input[name=slip]', { name: 's.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]) });
    await page.click('#f button'); await page.waitForTimeout(500);
    const pay = calls.find(c => c.m === 'POST' && c.p === '/api/pay');
    return [!errs.length || errs.join(' | '), !!pay || 'no /api/pay call', /name="plan_id"[\s\S]*2/.test(pay?.body || '') || 'plan id missing'];
  }],
];
for (const [name, fn] of FLOWS.filter(([n]) => !process.env.SWEEP && (!ONLY || ONLY.test(n)))) {
  let res; try { res = await fn(); } catch (e) { if (process.env.E2E_STACK) console.log(e.stack); res = [e.message.split("\n")[0]]; }
  const bad = res.filter(x => x !== true); if (bad.length) failed++;
  console.log(`${bad.length ? 'FAIL' : 'ok  '} flow: ${name}${bad.length ? '  ' + bad.join(' · ') : ''}`);
}
await browser.close(); console.log(failed ? `${failed} check(s) failed` : 'all pages ok'); process.exit(failed ? 1 : 0);
