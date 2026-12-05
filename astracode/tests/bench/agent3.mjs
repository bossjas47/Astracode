// Agent 3.0 benchmark: 5 งานจริงผ่าน Kyber Harness (ตัวคุมรอบเดียวกับแอปคอม desktop/agent.js) แล้วตรวจผลด้วยเบราว์เซอร์จริง (Playwright)
// งาน: เว็บ CRUD · แก้บั๊กในโปรเจกต์ · อ่าน Excel ทำรายงาน · เว็บมีล็อกอิน · สร้างแล้วสั่งแก้ต่อ 3 รอบ
// รัน: KYBER_EVAL_KEY=sk-astra-... KYBER_EVAL_MODELS="deepseek-4.1-flash" node tests/bench/agent3.mjs [ชื่องาน...]
// ผล: ตาราง (ผ่าน/ตรวจผ่านกี่ข้อ · รอบ · เวลา · ค่าใช้จ่าย) → stdout และ tests/bench/results/agent3-<เวลา>.json (+ .md)
// ตัวตรวจอยู่ในไฟล์นี้ โมเดลไม่เห็น · ทุกข้อเป็นพฤติกรรมที่ผู้ใช้เห็นจริงบนหน้าเว็บ ไม่ใช่การอ่านโค้ด
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const desk = process.env.KYBER_DESKTOP_DIR || join(here, '..', '..', '..', 'desktop');
const { runAgent } = require(join(desk, 'agent.js'));
const { Workspace, AGENT_TOOLS, agentSystem, projectMap, makeReviewer } = require(join(desk, 'agenttools.js'));

const BASE = (process.env.KYBER_EVAL_BASE || 'https://kyber.hypatir.dev').replace(/\/$/, ''), KEY = process.env.KYBER_EVAL_KEY || '';
let BACKUP = (process.env.KYBER_EVAL_BACKUP || '').split(',').map(x => x.trim()).filter(Boolean); // ว่าง = ไม่มีโมเดลสำรอง (แบบรอบแรก) · auto = เลือกแบบเดียวกับแอป (pickHelper: ถูกสุดที่ตอบสำเร็จ ≥95%)
// จำลองต้นทางตายกลางงาน (แบบที่เจอจริงตอนเครดิตช่องหมด): โมเดลหลักตอบได้ N ครั้งแรก จากนั้นตอบ error ทุกครั้ง · 0 = ปิด
const DIE_AFTER = +process.env.KYBER_EVAL_DIE_AFTER || 0;
const MAX_ROUNDS = +process.env.KYBER_EVAL_ROUNDS || 30, MAX_MS = (+process.env.KYBER_EVAL_MINUTES || 8) * 60e3;

// ---------- เปิดโฟลเดอร์งานเป็นเว็บ แล้วตรวจด้วย Chromium ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
function serve(root) {
  const srv = createServer((q, res) => { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^([/\\])+/, '') || 'index.html', f = join(root, p);
    if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(readFileSync(f)); });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ url: 'http://127.0.0.1:' + srv.address().port, close: () => srv.close() })));
}
let browser = null;
async function inBrowser(root, fn) {
  browser ||= await require('playwright').chromium.launch();
  const site = await serve(root), ctx = await browser.newContext({ viewport: { width: 1000, height: 800 } }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e.message || e))); page.on('dialog', d => d.accept().catch(() => {}));
  page.setDefaultTimeout(4000);
  const checks = [], ok = async (name, f) => { let pass = false; try { pass = !!(await f()); } catch { pass = false; } checks.push({ name, pass }); };
  try { await fn({ page, url: p => site.url + '/' + p, ok, errors }); } finally { await ctx.close(); site.close(); }
  return checks;
}
const txt = async (page, sel) => (await page.locator(sel).first().textContent({ timeout: 2000 }) || '').trim();
const num = s => +String(s).replace(/[^\d.-]/g, '');
const count = (page, sel) => page.locator(sel).count();

// ---------- 5 งาน (คำสั่งภาษาไทยแบบที่ลูกค้าพิมพ์ + id ที่ตัวตรวจใช้) ----------
const SHOP = `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>ร้านขนม</title><link rel="stylesheet" href="shop.css"></head><body>
<h1>ตะกร้าสินค้า</h1><ul id="cart"></ul><p>ยอดรวม: <b id="total">0</b> บาท</p>
<button id="add-cake">เพิ่มเค้ก (120)</button> <button id="add-cookie">เพิ่มคุกกี้ (35)</button>
<script src="shop.js"></script></body></html>`;
const SHOP_JS = `// ตะกร้า: เพิ่มสินค้า ปรับจำนวน ลบ แล้วแสดงยอดรวม
const items = [];
const price = { cake: '120', cookie: '35' }; // ราคา (บาท)
function render() {
  const ul = document.getElementById('cart'); ul.innerHTML = '';
  items.forEach((it, i) => {
    const li = document.createElement('li'); li.className = 'item';
    li.innerHTML = '<span class="name">' + it.name + '</span> x <span class="qty">' + it.qty + '</span> <button class="minus">-</button> <button class="plus">+</button> <button class="remove">ลบ</button>';
    li.querySelector('.minus').onclick = () => { it.qty--; render(); };
    li.querySelector('.plus').onclick = () => { it.qty++; render(); };
    li.querySelector('.remove').onclick = () => { items.splice(i + 1, 1); render(); };
    ul.appendChild(li);
  });
  let total = 0; items.forEach(it => { total += price[it.name] * it.qty; });
  document.getElementById('total').textContent = items.length ? items.map(it => price[it.name]).join('') : 0;
}
function add(name) { const f = items.find(x => x.name === name); if (f) f.qty++; else items.push({ name, qty: 1 }); render(); }
document.getElementById('add-cake').onclick = () => add('cake');
document.getElementById('add-cookie').onclick = () => add('cookie');
render();
`;
const SALES = [['2026-11-01', 'สยาม', 'กาแฟ', 12, 65], ['2026-11-01', 'อารีย์', 'กาแฟ', 8, 65], ['2026-11-01', 'สยาม', 'ครัวซองต์', 5, 85], ['2026-11-02', 'ทองหล่อ', 'ชาไทย', 20, 55], ['2026-11-02', 'อารีย์', 'ครัวซองต์', 7, 85], ['2026-11-02', 'สยาม', 'ชาไทย', 9, 55], ['2026-11-03', 'ทองหล่อ', 'กาแฟ', 15, 65], ['2026-11-03', 'อารีย์', 'ชาไทย', 4, 55], ['2026-11-03', 'ทองหล่อ', 'ครัวซองต์', 6, 85], ['2026-11-04', 'สยาม', 'กาแฟ', 10, 65], ['2026-11-04', 'อารีย์', 'กาแฟ', 11, 65], ['2026-11-04', 'ทองหล่อ', 'ชาไทย', 3, 55]];
const BRANCH = SALES.reduce((a, [, b, , q, p]) => ({ ...a, [b]: (a[b] || 0) + q * p }), {}), GRAND = Object.values(BRANCH).reduce((a, b) => a + b, 0);

export const CASES = [
  { name: 'crud-web', about: 'เว็บ CRUD รายชื่อติดต่อ เก็บใน localStorage',
    turns: ['สร้างเว็บจัดการรายชื่อติดต่อใน index.html (แยกไฟล์ js/css ได้) เพิ่ม แก้ ลบ รายชื่อ (ชื่อ + เบอร์โทร) เก็บใน localStorage รีเฟรชแล้วข้อมูลยังอยู่ ใช้ id/class ตามนี้: ช่อง input#name, input#phone, ปุ่ม #save · แต่ละรายชื่อเป็น li.contact ที่แสดงชื่อและเบอร์ มีปุ่ม .edit และ .delete · กด .edit แล้วค่าเดิมขึ้นในช่อง พอกด #save ให้บันทึกทับรายการเดิม (ไม่เพิ่มใหม่) · ชื่อว่างห้ามบันทึก'],
    check: root => inBrowser(root, async ({ page, url, ok, errors }) => {
      await page.goto(url('index.html'));
      const add = async (n, p) => { await page.fill('#name', n); await page.fill('#phone', p); await page.click('#save'); };
      await ok('เพิ่ม 2 รายชื่อ', async () => { await add('สมชาย', '0811111111'); await add('สมหญิง', '0822222222'); return await count(page, 'li.contact') === 2 && /สมหญิง/.test(await page.locator('li.contact').allTextContents().then(a => a.join())); });
      await ok('ชื่อว่างไม่ถูกบันทึก', async () => { await add('', '0899999999'); return await count(page, 'li.contact') === 2; });
      await ok('รีเฟรชแล้วข้อมูลยังอยู่', async () => { await page.reload(); return await count(page, 'li.contact') === 2; });
      await ok('แก้ไขทับรายการเดิม', async () => { await page.locator('li.contact', { hasText: 'สมชาย' }).locator('.edit').click(); if (await page.inputValue('#name') !== 'สมชาย') return false; await page.fill('#name', 'สมชาย ใจดี'); await page.click('#save'); const all = (await page.locator('li.contact').allTextContents()).join('|'); return await count(page, 'li.contact') === 2 && all.includes('สมชาย ใจดี'); });
      await ok('ลบได้และจำหลังรีเฟรช', async () => { await page.locator('li.contact', { hasText: 'สมหญิง' }).locator('.delete').click(); await page.reload(); return await count(page, 'li.contact') === 1; });
      await ok('ไม่มี JavaScript error', () => errors.length === 0);
    }) },
  { name: 'bugfix-repo', about: 'แก้บั๊ก 3 จุดในโปรเจกต์ตะกร้าสินค้าที่มีอยู่',
    files: { 'index.html': SHOP, 'shop.js': SHOP_JS, 'shop.css': 'body{font-family:sans-serif;max-width:600px;margin:2rem auto}.item{margin:.4rem 0}\n' },
    turns: ['ลูกค้าแจ้งบั๊กในหน้าตะกร้าสินค้า (index.html + shop.js): 1) ยอดรวมแสดงผิด 2) กดลบแล้วลบผิดชิ้น 3) กดลดจำนวนแล้วจำนวนติดลบหรือเป็น 0 ค้างอยู่ (ถ้าลดจนเหลือ 0 ให้เอาสินค้าออกจากตะกร้า) ช่วยแก้ให้ถูก ห้ามเปลี่ยน id/class ในหน้า'],
    check: root => inBrowser(root, async ({ page, url, ok, errors }) => {
      await page.goto(url('index.html'));
      await ok('ยอดรวมถูก (เค้ก 2 + คุกกี้ 1 = 275)', async () => { await page.click('#add-cake'); await page.click('#add-cake'); await page.click('#add-cookie'); return num(await txt(page, '#total')) === 275; });
      await ok('ลบแล้วลบถูกชิ้น', async () => { await page.locator('li.item').first().locator('.remove').click(); const names = (await page.locator('li.item .name').allTextContents()).join(); return await count(page, 'li.item') === 1 && names.includes('cookie') && num(await txt(page, '#total')) === 35; });
      await ok('ลดจนเหลือ 0 = เอาออก ไม่ติดลบ', async () => { await page.locator('li.item').first().locator('.minus').click(); return await count(page, 'li.item') === 0 && num(await txt(page, '#total')) === 0; });
      await ok('ยังเพิ่ม/เพิ่มจำนวนได้ตามเดิม', async () => { await page.click('#add-cookie'); await page.locator('li.item .plus').first().click(); return num(await txt(page, '#total')) === 70; });
      await ok('ไม่มี JavaScript error', () => errors.length === 0);
    }) },
  { name: 'excel-report', about: 'อ่านไฟล์ Excel แล้วทำหน้ารายงานยอดขายต่อสาขา',
    files: { 'sales.xlsx': async f => { const ExcelJS = require(join(desk, 'node_modules', 'exceljs')); const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('ยอดขาย'); ws.addRow(['วันที่', 'สาขา', 'สินค้า', 'จำนวน', 'ราคาต่อชิ้น']); SALES.forEach(r => ws.addRow(r)); await wb.xlsx.writeFile(f); } },
    turns: ['อ่าน sales.xlsx แล้วสร้าง report.html เป็นรายงานยอดขาย: ตาราง table#by-branch มีแถวละสาขา (tr ที่มี td ชื่อสาขา และ td ยอดเงินรวมของสาขานั้น = จำนวน x ราคาต่อชิ้น) เรียงจากยอดมากไปน้อย และยอดรวมทั้งหมดใน #grand-total หน้าต้องเปิดได้เองโดยไม่ต้องโหลด Excel ตอนเปิด (ใส่ตัวเลขลงในหน้าเลย)'],
    check: root => inBrowser(root, async ({ page, url, ok, errors }) => {
      await page.goto(url('report.html'));
      const rows = async () => (await page.locator('#by-branch tr').evaluateAll(trs => trs.map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim())))).filter(r => r.length >= 2);
      for (const [b, v] of Object.entries(BRANCH)) await ok(`ยอดสาขา${b} = ${v}`, async () => (await rows()).some(r => r[0].includes(b) && r.slice(1).some(c => num(c) === v)));
      await ok(`ยอดรวม = ${GRAND}`, async () => num(await txt(page, '#grand-total')) === GRAND);
      await ok('เรียงจากมากไปน้อย', async () => { const v = (await rows()).map(r => Math.max(...r.slice(1).map(num).filter(x => x > 0))); return v.length === 3 && v[0] >= v[1] && v[1] >= v[2]; });
      await ok('ไม่มี JavaScript error', () => errors.length === 0);
    }) },
  { name: 'login-web', about: 'เว็บมีหน้าเข้าสู่ระบบ หน้าที่ต้องล็อกอิน และออกจากระบบ',
    turns: ['สร้างเว็บที่มีระบบเข้าสู่ระบบ: index.html มี input#user, input#pass, ปุ่ม #login และ #error สำหรับข้อความผิดพลาด · ผู้ใช้ demo รหัส kyber123 เข้าแล้วไป dashboard.html ที่แสดงคำว่า สวัสดี demo ใน #welcome และมีปุ่ม #logout กลับไป index.html · เปิด dashboard.html ตรงๆ โดยยังไม่เข้าสู่ระบบต้องถูกพากลับ index.html · รหัสผิดให้แสดงข้อความใน #error และอยู่หน้าเดิม · เก็บสถานะใน sessionStorage'],
    check: root => inBrowser(root, async ({ page, url, ok, errors }) => {
      await ok('ยังไม่ล็อกอิน เปิด dashboard แล้วถูกพากลับ', async () => { await page.goto(url('dashboard.html')); await page.waitForURL(/index\.html$|\/$/, { timeout: 3000 }); return true; });
      await ok('รหัสผิด: แสดง error และอยู่หน้าเดิม', async () => { await page.goto(url('index.html')); await page.fill('#user', 'demo'); await page.fill('#pass', 'wrong'); await page.click('#login'); await page.waitForTimeout(300); return /index\.html$|\/$/.test(page.url()) && (await txt(page, '#error')).length > 0; });
      await ok('รหัสถูก: เข้า dashboard และทักทาย', async () => { await page.fill('#user', 'demo'); await page.fill('#pass', 'kyber123'); await page.click('#login'); await page.waitForURL(/dashboard\.html/, { timeout: 3000 }); return (await txt(page, '#welcome')).includes('สวัสดี demo'); });
      await ok('รีเฟรชแล้วยังอยู่ในระบบ', async () => { await page.reload(); await page.waitForTimeout(300); return /dashboard\.html/.test(page.url()); });
      await ok('ออกจากระบบแล้วเข้า dashboard ไม่ได้', async () => { await page.click('#logout'); await page.waitForURL(/index\.html$|\/$/, { timeout: 3000 }); await page.goto(url('dashboard.html')); await page.waitForURL(/index\.html$|\/$/, { timeout: 3000 }); return true; });
      await ok('ไม่มี JavaScript error', () => errors.length === 0);
    }) },
  { name: 'edit-3-rounds', about: 'สร้างหน้าแล้วสั่งแก้ต่อ 3 รอบ ของเดิมต้องไม่พัง',
    turns: ['สร้าง index.html ตัวนับคะแนน: ตัวเลขใน #score เริ่มที่ 0 ปุ่ม #plus เพิ่ม 1 ปุ่ม #minus ลด 1',
      'แก้ต่อ: ห้ามให้คะแนนติดลบ (กด #minus ตอน 0 แล้วยังเป็น 0) และเพิ่มปุ่ม #reset กลับเป็น 0',
      'แก้ต่อ: เพิ่มรายการ ul#history แสดงทุกการกดเป็น li (ข้อความ +1, -1 หรือ reset) รายการล่าสุดอยู่บนสุด',
      'แก้ต่อ: ให้จำคะแนนและประวัติไว้แม้รีเฟรช (localStorage) และเพิ่มปุ่ม #undo ย้อนการกดครั้งล่าสุด (คะแนนกลับค่าเดิม และเอารายการบนสุดของประวัติออก)'],
    check: root => inBrowser(root, async ({ page, url, ok, errors }) => {
      await page.goto(url('index.html')); await page.evaluate(() => localStorage.clear()); await page.reload();
      const score = async () => num(await txt(page, '#score'));
      await ok('รอบ 1: + และ - ทำงาน', async () => { await page.click('#plus'); await page.click('#plus'); await page.click('#plus'); await page.click('#minus'); return await score() === 2; });
      await ok('รอบ 2: ไม่ติดลบ + reset', async () => { await page.click('#reset'); await page.locator('#minus').click({ force: true }); return await score() === 0; });
      await ok('รอบ 3: ประวัติล่าสุดอยู่บนสุด', async () => { await page.click('#plus'); const h = await page.locator('#history li').allTextContents(); return h.length >= 6 && h[0].includes('+1') && h.some(x => /reset/i.test(x)); });
      await ok('รอบ 4: รีเฟรชแล้วคะแนนและประวัติยังอยู่', async () => { const n = await count(page, '#history li'); await page.reload(); return await score() === 1 && await count(page, '#history li') === n; });
      await ok('รอบ 4: undo ย้อนคะแนนและประวัติ', async () => { const n = await count(page, '#history li'); await page.click('#plus'); await page.click('#undo'); return await score() === 1 && await count(page, '#history li') === n; });
      await ok('ไม่มี JavaScript error', () => errors.length === 0);
    }) },
];

async function makeFiles(root, files = {}) {
  for (const [p, v] of Object.entries(files)) { const f = join(root, p); mkdirSync(dirname(f), { recursive: true }); if (typeof v === 'function') await v(f); else writeFileSync(f, v); }
}
export async function runCase(c, model, { post: postImpl } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'kyber-a3-')); await makeFiles(root, c.files);
  const ws = new Workspace(root), ac = new AbortController(), timer = setTimeout(() => ac.abort(), MAX_MS * c.turns.length);
  const post = postImpl || (body => fetch(BASE + '/v1/chat/completions', { method: 'POST', signal: ac.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + KEY }, body: JSON.stringify(body) }));
  const map = await projectMap(root).catch(() => ({ text: '' }));
  const messages = [{ role: 'system', content: agentSystem({ root, os: process.platform, rules: '', map: map.text || '' }) }];
  let cur = model; const switches = [];
  let mainCalls = 0; const fetchImpl = DIE_AFTER ? async (url, init) => { if (/chat\/completions$/.test(String(url)) && JSON.parse(init.body).model === model && ++mainCalls > DIE_AFTER) return new Response('data: ' + JSON.stringify({ error: { message: 'The model could not answer right now.' } }) + '\n\ndata: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } }); return fetch(url, init); } : undefined;
  const st = { rounds: 0, tools: 0, charge: 0, stuck: 0, retries: 0, tin: 0, tcache: 0, tout: 0 }, trace = [], t0 = Date.now(); let error = '';
  try {
    for (const turn of c.turns) {
      trace.push('--- turn: ' + turn.slice(0, 60));
      messages.push({ role: 'user', content: turn });
      await runAgent({ base: BASE + '/v1', key: KEY, model: cur, messages, backupModels: BACKUP, ...(fetchImpl ? { fetchImpl } : {}), tools: AGENT_TOOLS, signal: ac.signal, maxRounds: MAX_ROUNDS, maxDurationMs: MAX_MS, callTool: (n, a) => ws.call(n, a), onStep: () => ++ws.step,
        review: makeReviewer({ ws, model, task: turn, post }),
        onEvent: e => { if (e.type === 'usage') { st.rounds++; st.charge += e.usage?.astra?.charge_thb || 0; st.tin += e.usage?.prompt_tokens || 0; st.tcache += e.usage?.prompt_tokens_details?.cached_tokens || 0; st.tout += e.usage?.completion_tokens || 0; } if (e.type === 'tool') { st.tools++; trace.push('tool ' + e.name + ' ' + JSON.stringify(e.args || {}).slice(0, 90)); } if (e.type === 'tool_result' && !e.ok) trace.push('  FAIL ' + String(e.preview || '').slice(0, 160)); if (['info', 'notice', 'review', 'gate', 'error'].includes(e.type)) trace.push(e.type + ' ' + String(e.text || e.message || '').slice(0, 160)); if (e.type === 'model_switch') { cur = e.to; switches.push(e.from + '→' + e.to); trace.push('switch ' + e.from + ' → ' + e.to); } if (e.type === 'stats') { st.stuck += e.stats.stuck || 0; st.retries += e.stats.retries || 0; } } });
    }
  } catch (x) { error = String(x.message || x).slice(0, 200); } finally { clearTimeout(timer); }
  let checks = []; try { checks = await c.check(root); } catch (x) { checks = [{ name: 'ตรวจไม่ได้: ' + String(x.message || x).slice(0, 80), pass: false }]; }
  const passed = checks.filter(x => x.pass).length;
  return { case: c.name, model, pass: checks.length > 0 && passed === checks.length, checks_passed: passed, checks_total: checks.length, failed: checks.filter(x => !x.pass).map(x => x.name), ms: Date.now() - t0, ...st, charge: Math.round(st.charge * 100) / 100, root, error, switches, trace };
}

export async function main() {
  if (process.argv[2] === '--recheck') { const c = CASES.find(x => x.name === process.argv[3]), ch = await c.check(process.argv[4]); console.log(JSON.stringify(ch)); await browser?.close(); return; }
  if (!KEY) { console.log('ข้าม: ยังไม่ได้ตั้ง KYBER_EVAL_KEY'); return; }
  const want = process.argv.slice(2).filter(x => !x.startsWith('-')), cases = want.length ? CASES.filter(c => want.includes(c.name)) : CASES;
  if (BACKUP[0] === 'auto') { const { pickHelper } = require(join(desk, 'skills.js')), list = (await (await fetch(BASE + '/v1/models', { headers: { authorization: 'Bearer ' + KEY } })).json()).data || []; BACKUP = [pickHelper(list, (process.env.KYBER_EVAL_MODELS || 'deepseek-4.1-flash').split(',')[0])].filter(Boolean); console.log('โมเดลสำรอง (แบบแอป):', BACKUP.join(', ') || '-'); }
  const models = (process.env.KYBER_EVAL_MODELS || 'deepseek-4.1-flash').split(',').map(x => x.trim()).filter(Boolean);
  const rows = [];
  for (const model of models) for (const c of cases) { // ทีละงาน (ไม่ยิง production พร้อมกัน)
    const r = await runCase(c, model); rows.push(r);
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${model}  ${c.name}  ${r.checks_passed}/${r.checks_total}  ${r.rounds} รอบ · ${Math.round(r.ms / 1000)} วิ · ฿${r.charge}${r.failed.length ? '  ตก: ' + r.failed.join(', ') : ''}${r.error ? '  error: ' + r.error : ''}`);
  }
  await browser?.close();
  const by = models.map(m => { const rs = rows.filter(r => r.model === m); return { model: m, pass: rs.filter(r => r.pass).length, total: rs.length, checks: rs.reduce((a, r) => a + r.checks_passed, 0), checks_total: rs.reduce((a, r) => a + r.checks_total, 0), ms: Math.round(rs.reduce((a, r) => a + r.ms, 0) / rs.length), charge: Math.round(rs.reduce((a, r) => a + r.charge, 0) * 100) / 100 }; });
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'), label = process.env.KYBER_EVAL_LABEL || '';
  const md = [`## Agent 3.0 benchmark ${label}`, '', `${new Date().toISOString().slice(0, 16)} UTC · ${cases.length} งาน × ${models.length} โมเดล · ${BASE}`, '',
    '| โมเดล | งานผ่าน | ข้อที่ตรวจผ่าน | เวลาเฉลี่ย/งาน | ค่าใช้จ่ายรวม |', '|---|---|---|---|---|', ...by.map(b => `| ${b.model} | ${b.pass}/${b.total} | ${b.checks}/${b.checks_total} | ${Math.round(b.ms / 1000)} วิ | ฿${b.charge} |`), '',
    '| งาน | โมเดล | ผล | ตรวจผ่าน | รอบ | เวลา | ค่าใช้จ่าย | ข้อที่ตก |', '|---|---|---|---|---|---|---|---|', ...rows.map(r => `| ${r.case} | ${r.model} | ${r.pass ? 'ผ่าน' : 'ไม่ผ่าน'} | ${r.checks_passed}/${r.checks_total} | ${r.rounds} | ${Math.round(r.ms / 1000)} วิ | ฿${r.charge} | ${r.failed.join(', ') || '-'}${r.error ? ' (error: ' + r.error + ')' : ''} |`)].join('\n');
  console.log('\n' + md);
  const dir = join(here, 'results'); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `agent3-${stamp}${label ? '-' + label : ''}.json`), JSON.stringify({ at: Date.now(), base: BASE, label, by, rows: rows.map(({ root, ...r }) => r) }, null, 2));
  writeFileSync(join(dir, `agent3-${stamp}${label ? '-' + label : ''}.md`), md + '\n');
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
