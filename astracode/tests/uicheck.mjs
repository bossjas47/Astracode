// ตรวจหน้าจอจริงก่อน deploy: เปิดหน้าหลักด้วย Worker จริง (D1 จำลอง + ข้อมูลตัวอย่าง) ในเบราว์เซอร์จริง
// ทุกธีม (สว่าง/มืด) × ทุกขนาดจอ (มือถือ/คอม) แล้วจับ 2 อย่างที่ลูกค้าเจอบ่อย:
//   1) ตัวหนังสืออ่านไม่ได้ (สีตัวอักษรกลืนกับพื้นหลัง เช่น ดำบนดำ · contrast < 1.6)
//   2) error ของ JavaScript ในหน้า
// รัน: npm run uicheck (ต้องมี playwright หรือ playwright-core + Chrome) · พบปัญหา = exit 1 พร้อมรายการและภาพหน้าจอใน tests/uicheck-out/
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeEnv, addModel, addPlan } from './helpers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pub = join(root, 'public'), outDir = process.env.UICHECK_OUT || join(root, 'tests', 'uicheck-out');
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = req('playwright-core'); }
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json' };
const asset = p => { let f = join(pub, p); if (!extname(p) && existsSync(f + '.html')) f += '.html'; if (!existsSync(f) || p.endsWith('/')) f = join(pub, (p.replace(/^\//, '').split('/')[0] || 'index') + '.html'); if (!existsSync(f)) f = join(pub, 'index.html'); return new Response(readFileSync(f), { headers: { 'content-type': MIME[extname(f)] || 'text/html' } }); };

// ---- ข้อมูลตัวอย่าง: ผู้ใช้แพลน Pro + งาน Harness ที่เสร็จแล้ว + แชตที่มีโค้ด ----
const t = await makeEnv({ K: 'k' });
t.env.ASSETS = { fetch: async r => asset(new URL(r.url).pathname) };
const ids = ['Claude Sonnet 5.5 Eco', 'Claude Opus 5.5', 'ChatGPT 6.2 Sol', 'DeepSeek 4.1 Flash 1017', 'DeepSeek 4.1 Flash Uncen'].map(n => addModel(t.DB, { name: n, base_url: 'http://127.0.0.1:9' }).id);
const plan = addPlan(t.DB, { name: 'Pro', price: 749, limit_4h: 16, limit_week: 64, models: ids }); t.DB.raw.prepare('UPDATE plans SET cowork=1, price_year=7490, compare=? WHERE id=?').run('แชต Claude Sonnet ~40 ข้อความ/วัน · งาน Agent ~43–103 งาน/เดือน', plan.id);
// หน้าแพลนมีของครบแบบเว็บจริง: แถบเลื่อนหลายขั้น รายปี แพลนทีม แพลนลอง 7 วัน
[['Lite', 169, 8, 1690, 'DeepSeek Flash ~105 ข้อความ/วัน'], ['Max', 1490, 128, 14900, 'แชต Claude Sonnet ~80 ข้อความ/วัน'], ['Team 3', 1090, 96, 10900, 'งบรวม 3 คน'], ['Go', 69, 4, null, 'แชต Claude Sonnet ~16 ข้อความ/วัน ตลอด 7 วัน']].forEach(([name, price, limit_week, year, cmp], i) => {
  const p = addPlan(t.DB, { name, price, limit_week, sort: i + 2, seats: name === 'Team 3' ? 3 : 1, models: ids }), go = name === 'Go'; t.DB.raw.prepare('UPDATE plans SET price_year=?, compare=?, days=?, once=? WHERE id=?').run(year, cmp, go ? 7 : null, go ? 1 : 0, p.id);
});
const u = await t.user({ email: 'ui@kyber.test' }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 20 * 864e5, u.id);
const now = Date.now();
t.DB.raw.prepare('UPDATE models SET price_in=cost_in*4.7 WHERE 1').run(); t.DB.raw.prepare('UPDATE users SET balance=150 WHERE id=?').run(u.id);
t.DB.raw.exec('CREATE TABLE IF NOT EXISTS token_packs (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, models TEXT NOT NULL, ref_model INTEGER NOT NULL, tokens REAL NOT NULL, price REAL NOT NULL, days INTEGER NOT NULL DEFAULT 30, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0, note TEXT, compare INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)');
if (process.env.SHOTS_REAL) { // ภาพหน้าซื้อด้วยแพ็กจริง (ต้นทุนเท่าของจริง)
  const real = [['DeepSeek 4.1 Uncen Lite', 0.5467, 1], ['DeepSeek 4.1 Uncen Abliterated', 1.33, 2.4], ['DeepSeek 4.1 Flash Uncen Ultra', 6.8, 10]].map(([n, c, pr]) => { const m = addModel(t.DB, { name: n, base_url: 'http://127.0.0.1:9', cost_in: c }); t.DB.raw.prepare('UPDATE models SET price_in=? WHERE id=?').run(pr, m.id); return m.id; });
  const gem = [['Gemini 3.8 Flash', 1.45], ['Gemini 4 Argon', 5.29], ['Gemini 4 Carbon', 5.29], ['Gemini 4 Hydrogen', 3.95], ['Gemini 4 Neon', 18.44]].map(([n, c]) => addModel(t.DB, { name: n, base_url: 'http://127.0.0.1:9', cost_in: c }).id);
  for (const [n, ms, ref, tk, pr, so] of [['Uncen S', real, real[1], 50e6, 109, 1], ['Uncen M', real, real[1], 150e6, 339, 2], ['Uncen L', real, real[1], 400e6, 899, 3], ['Gemini S', gem, gem[1], 10e6, 89, 4], ['Gemini M', gem, gem[1], 30e6, 269, 5], ['Gemini L', gem, gem[1], 80e6, 719, 6]]) t.DB.raw.prepare('INSERT INTO token_packs (name,models,ref_model,tokens,price,days,sort,created_at) VALUES (?,?,?,?,?,7,?,?)').run(n, ms.join(','), ref, tk, pr, so, Date.now());
  if (process.env.SHOTS_PACK) { // ภาพหลอดแพ็ก: ลูกค้าซื้อ Uncen M เมื่อ 2 วันก่อน ใช้ไปแล้ว 60%
    t.DB.raw.exec('CREATE TABLE IF NOT EXISTS model_credits (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, models TEXT NOT NULL, amount REAL NOT NULL, used REAL NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL, note TEXT, by_user INTEGER, created_at INTEGER NOT NULL)');
    const amt = 150 * 1.33; t.DB.raw.prepare('INSERT INTO model_credits (user_id,models,amount,used,expires_at,note,created_at) VALUES (?,?,?,?,?,?,?)').run(u.id, real.join(','), amt, amt * 0.6, Date.now() + 5 * 864e5, 'แพ็ก Uncen M', Date.now() - 2 * 864e5);
    if (process.env.SHOTS_USAGE) { // ภาพ /usage: ใช้หลายโมเดลย้อนหลัง 7 สัปดาห์
      const ins = t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src,charge) VALUES (?,?,?,?,?,?,?,?,?,?)');
      t.DB.raw.prepare('UPDATE models SET price_in=?, price_cache=? WHERE id=?').run(25, 2.5, gem[4]);
      for (let d = 0; d < 50; d++) { if (d > 6 && (d * 7) % 3) continue; const k = d < 7 ? 1 : .3; for (let j = 0; j < 4; j++) ins.run(u.id, gem[4], 2.5e6 * k * (1 + (d % 3)), 4e4, 8e6 * k * (1 + (d % 3)), 1, 1, Date.now() - d * 864e5 - j * 36e5, j ? 'chat' : 'api', j ? null : 1.2);
        ins.run(u.id, gem[3], 9e5 * k, 3e4, 1e6 * k, 1, 1, Date.now() - d * 864e5 - 5e6, 'chat', null); if (d % 2 === 0) ins.run(u.id, real[2], 3e5, 2e4, 0, 1, 1, Date.now() - d * 864e5 - 6e6, 'chat', null); if (d % 3 === 0) ins.run(u.id, ids[0], 1e5, 5e3, 0, 1, 1, Date.now() - d * 864e5 - 7e6, 'chat', null); }
    }
    if (String(process.env.SHOTS).includes('/admin')) { // หน้าหลังบ้าน: ทำให้เป็นแอดมิน + มีลูกค้าถือแพ็กหลายคน
      t.DB.raw.prepare("UPDATE users SET role='admin' WHERE id=?").run(u.id); t.DB.raw.prepare('UPDATE sessions SET admin_ok=? WHERE user_id=?').run(Date.now() + 36e5, u.id);
      for (const [e, pk, tk, usedPct, ago, left] of [['nut@example.com', 'Uncen L', 400, 0.92, 4, 3], ['mint@example.com', 'Uncen S', 50, 0.35, 1, 6], ['game@example.com', 'Uncen M', 150, 1, 6, 1]]) {
        const v = await t.user({ email: e }), a2 = tk * 1.33; t.DB.raw.prepare('INSERT INTO model_credits (user_id,models,amount,used,expires_at,note,created_at) VALUES (?,?,?,?,?,?,?)').run(v.id, real.join(','), a2, a2 * usedPct, Date.now() + left * 864e5, 'แพ็ก ' + pk, Date.now() - ago * 864e5);
      }
    }
  }
} else for (const [n, m, tk, pr, note] of [['Claude 10M', ids[0] + ',' + ids[1], 10e6, 39, 'ใช้ร่วมกันได้ทั้ง Sonnet และ Opus'], ['DeepSeek 50M', String(ids[3]), 50e6, 199, ''], ['Uncen 20M', String(ids[4]), 20e6, 79, 'ตอบตรง ไม่ปฏิเสธ']]) t.DB.raw.prepare('INSERT INTO token_packs (name,models,ref_model,tokens,price,days,note,compare,created_at) VALUES (?,?,?,?,?,30,?,?,?)').run(n, m, +m.split(',')[0], tk, pr, note, n === 'Claude 10M' ? 1 : 0, Date.now()); // แพ็กเหมา Token ตัวอย่าง
const ev = [{ type: 'user', text: 'สรุปยอดขายเป็น Excel' }, { type: 'tool', id: 'a', name: 'read_file', args: { path: 'sales.csv' } }, { type: 'tool_result', id: 'a', ok: true, preview: '10 rows' }, { type: 'text', text: 'เสร็จแล้ว `สรุป.xlsx`\n\n```js\nconsole.log(1)\n```' }, { type: 'end', status: 'done' }];
t.DB.raw.prepare('INSERT INTO cowork_tasks (user_id,title,status,events,files,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run(u.id, 'งานตัวอย่าง', 'done', JSON.stringify(ev), JSON.stringify([{ path: 'สรุป.xlsx', size: 4000 }]), now, now);
const chat = t.DB.raw.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,?) RETURNING id').get(u.id, 'แชตตัวอย่าง', now).id;
t.DB.raw.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at) VALUES (?,?,?,?,?)').run(chat, 'user', 'ช่วยเขียนโค้ด', ids[0], now);
t.DB.raw.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at) VALUES (?,?,?,?,?)').run(chat, 'assistant', 'ได้ครับ ใช้ `npm run dev` แล้วดูตาราง\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```bash\nnpm install\n```', ids[0], now + 1);
if (process.env.SHOTS_TEAM) { // ภาพแชตของทีม: ui เป็นหัวหน้าทีม มีเพื่อนร่วมทีมเปิดแชตให้อ่านใน Workspace ที่แชร์ (id โฟลเดอร์ 1 · แชตเพื่อน = id 2)
  const mate = await t.user({ email: 'mint@kyber.test' }), R = t.DB.raw;
  const tid = R.prepare("INSERT INTO teams (name,owner_id,plan_id,expires,invite_code,max_seats,shared_pool,created_at) VALUES ('ACME',?,?,?,'ACME1',5,0,?) RETURNING id").get(u.id, plan.id, now + 20 * 864e5, now).id;
  for (const [id, role] of [[u.id, 'owner'], [mate.id, 'member']]) R.prepare('INSERT INTO team_members (team_id,user_id,role,joined_at) VALUES (?,?,?,?)').run(tid, id, role, now);
  const fid = R.prepare("INSERT INTO folders (user_id,name,created_at,instructions,team_id) VALUES (?,'ฝ่ายขาย',?,'ตอบแบบฝ่ายขาย',?) RETURNING id").get(u.id, now, tid).id;
  R.prepare('UPDATE chats SET folder_id=? WHERE id=?').run(fid, chat);
  const c2 = R.prepare("INSERT INTO chats (user_id,title,created_at,folder_id,team_shared) VALUES (?,'ใบเสนอราคาลูกค้า A',?,?,1) RETURNING id").get(mate.id, now, fid).id;
  R.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at) VALUES (?,?,?,?,?)').run(c2, 'user', 'ร่างใบเสนอราคา 3 แพ็กเกจ', ids[0], now);
  R.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at) VALUES (?,?,?,?,?)').run(c2, 'assistant', 'ได้ครับ\n\n| แพ็กเกจ | ราคา |\n|---|---|\n| Starter | ฿9,900 |\n| Pro | ฿24,900 |', ids[0], now);
}
const proj = t.DB.raw.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(u.id, 'demo', now, now)?.id;
if (proj) t.DB.raw.prepare('INSERT INTO project_files (project_id,path,content,updated_at) VALUES (?,?,?,?)').run(proj, 'index.html', '<h1>hi</h1>', now);

const srv = createServer(async (rq, res) => {
  const body = await new Promise(r => { const b = []; rq.on('data', d => b.push(d)); rq.on('end', () => r(Buffer.concat(b))); });
  try {
    const r = await t.worker.default.fetch(new Request('https://t.test' + rq.url, { method: rq.method, headers: rq.headers, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : body }), t.env, t.ctx);
    const h = {}; r.headers.forEach((v, k) => { if (!['set-cookie', 'content-security-policy', 'strict-transport-security'].includes(k)) h[k] = v; });
    res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise(r => srv.listen(0, r));
const base = 'http://localhost:' + srv.address().port, sid = u.cookie.split('=')[1];

const PAGES = process.env.SHOTS_ONLY ? [process.env.SHOTS_ONLY.replace('PROJ', proj)] : [...(String(process.env.SHOTS).includes('/admin') ? ['/admin?tab=tokenpacks'] : []), `/app/auth?c=${'ab'.repeat(32)}&s=${'cd'.repeat(16)}`, '/app/return', '/chat', '/chat?id=' + chat, '/chat?mode=cowork', '/chat?mode=cowork&task=1', ...(proj ? ['/code?p=' + proj] : []), '/coding', '/try', '/try?job=shop&step=4', '/developers', '/account', '/plans', '/plans?packs=1', '/tiktok', '/arena', '/pricing', '/status', '/recap', '/support', '/kyber25', '/kyber35', '/'];
const THEMES = process.env.SHOTS_THEME ? [process.env.SHOTS_THEME] : ['light', 'dark'], SIZES = [['desktop', { width: 1440, height: 900 }], ['phone', { width: +process.env.SHOTS_PW || 390, height: 844 }]];

// ในหน้า: หาข้อความที่มองเห็นได้แต่สีตัวอักษรกลืนกับพื้นหลังจริง หรือไม่ได้ใช้ฟอนต์ของเว็บ (เดินขึ้นหาพื้นหลังทึบ · ข้ามพื้นรูป/ไล่สีเพราะคำนวณไม่ได้)
const SCAN = () => {
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const parse = s => { const q = s.match(/color\(srgb ([^)]+)\)/); if (q) { const p = q[1].split(/[ /]+/).filter(Boolean).map(Number); return { c: p.slice(0, 3).map(v => v * 255), a: p.length > 3 ? p[3] : 1 }; } const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = el => { const stack = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; const p = parse(cs.backgroundColor); if (p && p.a > 0) { stack.push(p); if (p.a >= 0.95) break; } } let c = [255, 255, 255]; for (const p of stack.reverse()) c = c.map((v, i) => v * (1 - p.a) + p.c[i] * p.a); return c; };
  const bad = [], seen = new Set(), tagOf = el => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 2).join('.') : '');
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const txt = n.textContent.trim(); if (txt.length < 2) continue;
    const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight * 3) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity < 0.3 || cs.display === 'none') continue;
    let hidden = false; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.3 || e.hidden) { hidden = true; break; } } if (hidden) continue;
    if (/^(Arial|"?Times New Roman"?|monospace)$/.test(cs.fontFamily) && el.tagName !== 'OPTION') bad.push({ text: txt.slice(0, 50), tag: tagOf(el), font: cs.fontFamily }); // ปุ่มไม่รับฟอนต์จากหน้าเอง: ตัวหนังสือข้างในหลุดไปใช้ฟอนต์ของเบราว์เซอร์ได้
    const fg = parse(cs.color), bg = bgOf(el); if (!fg || !bg || fg.a < 0.3) continue;
    const f = fg.c.map((v, i) => v * fg.a + bg[i] * (1 - fg.a)), l1 = lum(f), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    if (ratio < 1.6) bad.push({ text: txt.slice(0, 50), tag: tagOf(el), ratio: Math.round(ratio * 100) / 100 });
  }
  return bad;
};

const exe = process.env.CHROME_PATH || undefined;
const browser = await pw.chromium.launch(exe ? { executablePath: exe, args: ['--no-sandbox'] } : {});
mkdirSync(outDir, { recursive: true });
const problems = [];
for (const theme of THEMES) for (const [sz, vp] of SIZES) {
  const ctx = await browser.newContext({ viewport: vp, locale: 'th-TH', deviceScaleFactor: process.env.SHOTS ? +process.env.SHOTS_DSF || 2 : 1, ...(process.env.SHOTS_ALL ? { reducedMotion: 'reduce' } : {}) }); // SHOTS_ALL: ปิด animation เลื่อนแล้วค่อยโผล่ ให้ภาพเต็มหน้าเห็นครบ // ภาพที่ส่งให้คนดู: คมชัด 2 เท่า
await ctx.addInitScript(() => { try { if (!localStorage.getItem('lang')) localStorage.setItem('lang', 'th'); } catch {} });
  await ctx.addCookies([{ name: 'sid', value: sid, domain: 'localhost', path: '/' }]);
  await ctx.addInitScript(() => { if (location.pathname !== '/tiktok') return; const now = Date.now(); // สะพานแอป Desktop จำลอง (หน้า TikTok Auto)
    const st = { allowed: true, consent: true, running: true, busy: false, accounts: [{ id: 'a1', label: 'ร้านหลัก', folder: 'C:\\Users\\shop\\TikTok คลิป', pending: 12, today: 3, paused: null, products: ['ครีมกันแดด SPF50', 'เซรั่มวิตามินซี'], settings: { perDay: 6, gapMin: 45, from: '09:00', to: '22:00' } }, { id: 'a2', label: 'บัญชีรอง', folder: '', pending: 0, today: 0, paused: 'captcha', products: [], settings: { perDay: 4, gapMin: 60, from: '10:00', to: '21:00' } }],
      log: [{ at: now - 6e4, acc: 'ร้านหลัก', text: '✅ โพสต์ clip-07.mp4 แล้ว · ปักตะกร้า ครีมกันแดด SPF50', kind: 'ok' }, { at: now - 9e5, acc: 'บัญชีรอง', text: '❌ clip-02.mp4: TikTok ขอยืนยันตัวตน (CAPTCHA) หยุดบัญชีนี้ไว้', kind: 'bad' }, { at: now - 2e6, acc: 'ร้านหลัก', text: 'AI: สินค้า "ครีมกันแดด SPF50"', kind: 'info' }] };
    const r = () => Promise.resolve(JSON.parse(JSON.stringify(st)));
    window.astraDesktop = { tiktok: { models: () => Promise.resolve([{ id: 'gemini-3.8-flash', multiplier: 1.1 }, { id: 'gemini-4-hydrogen', multiplier: 5.7 }]), state: r, consent: r, add: r, login: r, show: r, folder: r, update: r, remove: r, run: r, now: r, onEvent: () => () => {} } }; });
  await ctx.addInitScript(([th, mid]) => { try { localStorage.setItem('theme', th); localStorage.setItem('model', String(mid)); localStorage.setItem('kyberWhatsNew', 'v1'); } catch { /* */ } }, [theme, ids[4]]); // เลือกโมเดล Uncen: ตรวจป้ายเตือนอ่านออกทุกธีมด้วย
  await ctx.addInitScript(() => addEventListener('error', e => { if (/ResizeObserver/.test(e.message || '')) console.error('size loop: ' + e.message); })); // Playwright ไม่นับเป็น pageerror
  for (const path of PAGES) {
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push('JS error: ' + e.message.split('\n')[0]));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::|favicon|status of 4\d\d|status of 5\d\d|ERR_/i.test(m.text())) errs.push('console: ' + m.text().slice(0, 160)); });
    try { await p.goto(base + path, { waitUntil: 'networkidle', timeout: 20000 }); } catch { /* หน้ารอเชื่อมต่อค้าง: ตรวจเท่าที่โหลดได้ */ }
    await p.waitForTimeout(800);
    if (process.env.SHOTS_CLICK && path.includes(process.env.SHOTS || '~')) { await p.click(process.env.SHOTS_CLICK).catch(() => {}); await p.waitForTimeout(500); }
    if (process.env.SHOTS_EVAL && path.includes(process.env.SHOTS || '~')) { for (const [i, code] of process.env.SHOTS_EVAL.split('||').entries()) { await p.evaluate(code).catch(() => {}); await p.waitForTimeout(900); await p.screenshot({ path: join(outDir, `shot-${theme}-${sz}-${i}.png`) }); } } // SHOTS_EVAL="usageSheet('ov')||..." ภาพหลายสถานะในหน้าเดียว
    if (process.env.SHOTS && path.includes(process.env.SHOTS)) await p.screenshot({ path: join(outDir, `shot-${theme}-${sz}.png`), fullPage: true }); // SHOTS=/plans?packs เก็บภาพหน้าที่ต้องการดู
    if (process.env.SHOTS_ALL) await p.screenshot({ path: join(outDir, `all-${path.replace(/[^\w]+/g, '_')}-${theme}-${sz}.png`), fullPage: true }); // SHOTS_ALL=1 เก็บภาพทุกหน้าไว้ตรวจดีไซน์
    const bad = await p.evaluate(SCAN).catch(e => [{ text: 'scan failed: ' + e.message, tag: '-', ratio: 0 }]);
    const tag = `${theme}/${sz} ${path}`;
    if (bad.length || errs.length) {
      const shot = join(outDir, `${theme}-${sz}-${path.replace(/[^a-z0-9]+/gi, '_')}.png`); await p.screenshot({ path: shot }).catch(() => {});
      for (const b of bad) problems.push(`${tag} · ${b.font ? 'ฟอนต์ของเบราว์เซอร์ ' + b.font : `อ่านไม่ได้ (contrast ${b.ratio})`} <${b.tag}> "${b.text}"`);
      for (const e of [...new Set(errs)]) problems.push(`${tag} · ${e}`);
    }
    await p.close();
  }
  await ctx.close();
}
await browser.close(); srv.close();
const checked = THEMES.length * SIZES.length * PAGES.length;
if (problems.length) { console.log(`UI check: พบ ${problems.length} ปัญหา จาก ${checked} หน้าจอ (ภาพอยู่ใน tests/uicheck-out/)\n` + problems.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log(`UI check: ผ่าน ${checked} หน้าจอ (${PAGES.length} หน้า × ธีมสว่าง/มืด × คอม/มือถือ)`); process.exit(0);
