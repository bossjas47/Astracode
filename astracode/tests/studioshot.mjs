// ภาพหน้า OpenDex Studio (ตรวจ UI ก่อน deploy): node tests/studioshot.mjs <outdir>
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeEnv, addModel, addPlan } from './helpers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pub = join(root, 'public'), out = process.argv[2] || join(root, 'tests', 'uicheck-out');
const pw = createRequire(import.meta.url)('playwright');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const asset = p => { let f = join(pub, p); if (!existsSync(f) || p.endsWith('/')) f = join(pub, (p.replace(/^\//, '').split('/')[0] || 'index') + '.html'); if (!existsSync(f)) f = join(pub, 'index.html'); return new Response(readFileSync(f), { headers: { 'content-type': MIME[extname(f)] || 'text/html' } }); };
const t = await makeEnv({ K: 'k', SECRET_KEY: 'x'.repeat(32) });
t.env.ASSETS = { fetch: async r => asset(new URL(r.url).pathname) };
const ids = ['Claude Opus 5.5', 'GPT 6.3 Astra', 'Gemini 4 Helium'].map(n => addModel(t.DB, { name: n, base_url: 'http://127.0.0.1:9' }).id);
t.DB.raw.prepare("UPDATE models SET effort=CASE id WHEN ? THEN 'anthropic' WHEN ? THEN 'openai' ELSE 'gemini' END").run(ids[0], ids[1]);
const plan = addPlan(t.DB, { name: 'Pro', price: 749, limit_4h: 16, limit_week: 64, models: ids });
const u = await t.user({ email: 'ui@kyber.test' }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, balance=150 WHERE id=?').run(plan.id, Date.now() + 20 * 864e5, u.id);
t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
await t.json('/api/dex', { cookie: u.cookie });
const mk = (n, g, glyph, color, m) => t.DB.raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,glyph,color,role,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id").get(u.id, n, g, 'apps', '', '[]', 40, String(m), glyph, color, 'custom', 1).id;
const id = mk('Helium Writer', 'Write book blurbs and shop copy', 'feather', '#855890', ids[2]); mk('Astra Coder', 'Build the store site', 'code', '#526697', ids[1]);
const srv = createServer(async (rq, res) => {
  const body = await new Promise(r => { const b = []; rq.on('data', d => b.push(d)); rq.on('end', () => r(Buffer.concat(b))); });
  try { const r = await t.worker.default.fetch(new Request('https://t.test' + rq.url, { method: rq.method, headers: { ...rq.headers, ...(rq.headers.origin ? { origin: 'https://t.test' } : {}) }, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : body }), t.env, t.ctx);
    const h = {}; r.headers.forEach((v, k) => { if (!['set-cookie', 'content-security-policy', 'strict-transport-security'].includes(k)) h[k] = v; }); res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer())); }
  catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise(r => srv.listen(0, r));
const base = 'http://localhost:' + srv.address().port;
const browser = await pw.chromium.launch(); mkdirSync(out, { recursive: true });
const errs = [];
for (const [sz, vp] of [['pc', { width: 1360, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addCookies([{ name: 'sid', value: u.cookie.split('=')[1], domain: 'localhost', path: '/' }]);
  await ctx.addInitScript(() => { try { localStorage.setItem('lang', 'en'); localStorage.setItem('kyberWhatsNew', '4.1-opendex'); } catch { /* */ } });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(sz + ' ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(sz + ' console ' + m.text()));
  await p.goto(base + '/dex?id=' + id); await p.waitForTimeout(1200);
  const h = p.locator('#dx');
  await h.locator('[data-act=dexmenu]').click(); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${sz}-menu.png` });
  await h.locator('[data-act^="studio:"]').first().click(); await p.waitForTimeout(800);
  for (const s of ['behavior', 'tools', 'memory', 'triggers', 'versions', 'test']) {
    await h.locator(`[data-act="ssec:${s}"]`).click(); await p.waitForTimeout(600);
    await p.screenshot({ path: `${out}/${sz}-${s}.png`, fullPage: false });
  }
  if (sz === 'pc') {
    await h.locator('[data-act="ssec:behavior"]').click(); await p.waitForTimeout(400);
    await h.locator('#sbeh textarea[name=custom]').fill('Write in a warm, bookish voice. Cite the edition year.');
    await h.locator('#sbeh select[name=effort]').selectOption('high'); await h.locator('#sbeh select[name=subagents]').selectOption('3');
    await h.locator('#sbeh button.primary').click(); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${sz}-saved.png` });
    await h.locator('[data-act="ssec:triggers"]').click(); await p.waitForTimeout(500);
    await h.locator('#shook input[name=enabled]').check(); await h.locator('#shook button.primary').click(); await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${sz}-hook-once.png` });
    await h.locator('[data-act="ssec:versions"]').click(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${sz}-versions2.png` });
    await h.locator('[data-act="ssec:memory"]').click(); await p.waitForTimeout(500);
    await h.locator('#snote input').fill('Prefer public-domain editions.'); await h.locator('#snote button').click(); await p.waitForTimeout(700);
    await h.locator('#srule input').fill('send_email'); await h.locator('#srule button').click(); await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/${sz}-memory2.png` });
    await p.goto(base + '/dex'); await p.waitForTimeout(900); await h.locator('[data-act=new]').click(); await p.waitForTimeout(500);
    await h.locator('[data-act=tpls]').click(); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${sz}-templates.png` });
  }
  await ctx.close();
}
const cfg = JSON.parse(t.DB.raw.prepare('SELECT extra_json FROM dexes WHERE id=?').get(id).extra_json);
console.log('saved', JSON.stringify({ effort: cfg.effort, subagents: cfg.subagents, custom: cfg.custom?.slice(0, 20), rules: cfg.rules }));
console.log('errors', errs.length ? errs.join('\n') : 'none');
await browser.close(); srv.close(); process.exit(0);
