// ภาพหน้าจอ UI 3.0 ขณะ Agent กำลังทำงาน (จอคอม + มือถือ 390px) กับแอป Desktop จำลอง
// รัน: node tests/ui3.shot.mjs [โฟลเดอร์ปลายทาง] (ต้องมี playwright)
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeEnv, addModel, addPlan } from './helpers.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pub = join(root, 'public');
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = req('playwright-core'); }
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const asset = p => { let f = join(pub, p); if (!existsSync(f) || p.endsWith('/')) f = join(pub, (p.replace(/^\//, '').split('/')[0] || 'index') + '.html'); if (!existsSync(f)) f = join(pub, 'index.html'); return new Response(readFileSync(f), { headers: { 'content-type': MIME[extname(f)] || 'text/html' } }); };
const t = await makeEnv({ K: 'k' }); t.env.ASSETS = { fetch: async r => asset(new URL(r.url).pathname) };
const mid = addModel(t.DB, { name: 'Claude Sonnet 5.5 Eco', base_url: 'http://127.0.0.1:9' }).id;
const plan = addPlan(t.DB, { name: 'Pro', price: 749, limit_4h: 16, limit_week: 64, models: [mid] }); t.DB.raw.prepare('UPDATE plans SET agent=1 WHERE id=?').run(plan.id);
const u = await t.user({ email: 'q@kyber.test' }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 20 * 864e5, u.id);
const srv = createServer(async (rq, res) => {
  const body = await new Promise(r => { const b = []; rq.on('data', d => b.push(d)); rq.on('end', () => r(Buffer.concat(b))); });
  try { const r = await t.worker.default.fetch(new Request('http://' + rq.headers.host + rq.url, { method: rq.method, headers: rq.headers, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : body }), t.env, t.ctx);
    const h = {}; r.headers.forEach((v, k) => { if (!['set-cookie', 'content-security-policy', 'strict-transport-security'].includes(k)) h[k] = v; }); res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer())); }
  catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise(r => srv.listen(0, r)); const base = 'http://localhost:' + srv.address().port;
// ภาพหน้าจอ UI 3.0 ขณะ Agent กำลังทำงาน (จอคอม + มือถือ 390px): node tests/ui3.shot.mjs [โฟลเดอร์ปลายทาง]
const out = process.argv[2] || join(root, 'tests/bench/results');
const FAKE = () => { if (window !== window.top) return;
  const subs = new Set(), emit = d => subs.forEach(f => f(d)), nop = async () => null, wait = ms => new Promise(r => setTimeout(r, ms));
  const agent = { needKey: async () => false, setKey: nop, commands: async () => [], stop: async () => true, steer: async () => true, answer: nop, undo: async () => [],
    onEvent: f => { subs.add(f); return () => subs.delete(f); },
    run: async o => { const e = d => emit({ sid: o.sid, rid: o.rid, ...d });
      e({ type: 'todos', todos: [['อ่านโปรเจกต์', 'completed'], ['โครงหน้า', 'completed'], ['ข้อมูลเมนู', 'completed'], ['การ์ดเมนู', 'in_progress'], ['ปุ่ม LINE', 'pending'], ['ทดสอบมือถือ', 'pending']].map(([content, status]) => ({ content, status })) });
      e({ type: 'tool', id: 'a', name: 'list_dir', args: { path: '.' }, step: 1 }); e({ type: 'tool_result', id: 'a', ok: true, preview: '' });
      e({ type: 'tool', id: 'b', name: 'edit_file', args: { path: 'menu.html' }, step: 2 }); e({ type: 'tool_result', id: 'b', ok: true, preview: '+ <section class="menu-grid">\n+   <article class="item">\n- <div class="menu">' });
      e({ type: 'tool', id: 'c', name: 'check_syntax', args: { path: 'menu.html' }, step: 3 }); e({ type: 'tool_result', id: 'c', ok: true, preview: 'ok' });
      e({ type: 'tool', id: 'd', name: 'edit_file', args: { path: 'menu.css' }, step: 4 });
      e({ type: 'tool_result', id: 'd', ok: true, preview: '  .menu-grid {\n+   display: grid;\n+   grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));\n-   display: flex;\n+   gap: 12px;' });
      e({ type: 'tool', id: 'e', name: 'write_file', args: { path: 'line-button.js' }, step: 5 });
      e({ type: 'usage', usage: { prompt_tokens: 48200, completion_tokens: 3100 } });
      await wait(60000); e({ type: 'done', changed: ['menu.html', 'menu.css'] }); },
  };
  window.astraDesktop = new Proxy({ agent, fs: { linked: async () => ({ name: 'cafe', auto: true }), link: nop }, screen: { state: async () => false }, notify: () => {}, plugins: { list: async () => [] } }, { get: (o, k) => k in o ? o[k] : new Proxy({}, { get: () => nop }) });
  localStorage.setItem('pc', '1'); localStorage.setItem('pcAgent', '1');
};
const browser = await pw.chromium.launch();
for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['390px', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
  await ctx.addCookies([{ name: 'sid', value: u.cookie.split('=')[1], domain: 'localhost', path: '/' }]); await ctx.addInitScript(FAKE);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base + '/chat', { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await p.keyboard.press('Escape');
  await p.waitForTimeout(400); await p.screenshot({ path: join(out, `ui3-chat-empty-${name}.png`) });
  await p.click('#plus'); await p.waitForTimeout(500); await p.screenshot({ path: join(out, `ui3-chat-menu-${name}.png`) }); await p.keyboard.press('Escape'); await p.mouse.click(5, vp.height / 2); await p.waitForTimeout(300);
  await p.fill('#t', 'ทำหน้าเมนูเว็บร้านกาแฟให้หน่อย มีรูป ราคา และปุ่มสั่งผ่าน LINE ใช้ได้ดีบนมือถือ'); await p.keyboard.press('Enter');
  await p.waitForTimeout(1800); await p.evaluate(() => document.activeElement?.blur());
  await p.screenshot({ path: join(out, `ui3-chat-agent-${name}.png`) });
  if (process.env.PAGES) for (const pg of process.env.PAGES.split(',')) { await p.goto(base + pg, { waitUntil: 'networkidle' }); await p.waitForTimeout(600); await p.screenshot({ path: join(out, `ui3-page${pg.replace(/\W+/g, '-')}-${name}.png`) }); }
  console.log(name, errs.length ? 'errors: ' + errs.join(' | ') : 'no page errors'); await ctx.close();
}
await browser.close(); srv.close(); process.exit(0);
