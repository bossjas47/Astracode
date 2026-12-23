// ทดสอบ OpenDex ใช้เครื่องแบบครบทาง: เบราว์เซอร์จริงกดทุกขั้นบนหน้า /dex · Worker จริง (D1 จำลอง) ผ่าน HTTP · แอปเดสก์ท็อปจำลองเรียก /v1/dex ทาง HTTP แล้วเขียนไฟล์จริง
// รัน: OUT=<โฟลเดอร์ภาพ> node tests/dex-flow.mjs (ต้องมี playwright) · ไม่อยู่ใน npm test
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdtempSync, writeFileSync, readdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';
import { finishJob } from '../src/cloud.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pub = join(root, 'public'), out = process.env.OUT || '/tmp';
const pw = createRequire(import.meta.url)('playwright');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const asset = p => { let f = join(pub, p); if (!existsSync(f) || p.endsWith('/')) f = join(pub, (p.replace(/^\//, '').split('/')[0] || 'index') + '.html'); if (!existsSync(f)) f = join(pub, 'index.html'); return new Response(readFileSync(f), { headers: { 'content-type': MIME[extname(f)] || 'text/html' } }); };
const log = (...a) => console.log('·', ...a);
const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); log('ok', m); };

// โมเดลจำลอง: ตอบตามคำสั่งล่าสุด
const prompts = [];
const fm = await fakeModel((q, res, body) => {
  const last = String(body.messages?.at(-1)?.content || ''); prompts.push(last);
  const ask = (last.match(/\n\n([^\n]*)$/) || [])[1] || last;
  if (/lighthouse/i.test(last)) return fm.sse(res, 'That needs the local build.\n```dex\n{"cards":[],"computer":{"task":"Run the Lighthouse check on the local build and write the slowest pages to report.md"}}\n```');
  if (/footer/i.test(last)) return fm.sse(res, 'The footer link points to /contact-us, which is gone. I will fix it on the cloud machine.\n```dex\n{"cards":[],"computer":{"task":"In footer.html change /contact-us to /contact and run the tests"}}\n```');
  fm.sse(res, 'Checked. ' + ask.slice(0, 40) + '\n```dex\n{"cards":[]}\n```');
});
const t = await makeEnv({ K: 'k' });
t.env.ASSETS = { fetch: async r => asset(new URL(r.url).pathname) };
const m = addModel(t.DB, { name: 'Claude Sonnet 5.5', base_url: fm.url });
const plan = addPlan(t.DB, { name: 'Pro', price: 749, limit_4h: 500, limit_week: 5000, models: [m.id] });
const u = await t.user({ email: 'ui@kyber.test' }), R = t.DB.raw, now = Date.now();
R.prepare('UPDATE users SET plan_id=?, plan_expires=?, cloud_until=? WHERE id=?').run(plan.id, now + 20 * 864e5, now + 864e5, u.id);
R.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
const pid = R.prepare("INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,'field-site',?,?) RETURNING id").get(u.id, now, now).id;
R.prepare("INSERT INTO project_files (project_id,path,content,updated_at) VALUES (?,'footer.html','<a href=\"/contact-us\">Contact</a>',?)").run(pid, now);
// เครื่องคลาวด์จำลอง: รับงาน แล้วอีก 1.5 วิ ส่งผลด้วยทางเดียวกับเครื่องจริง (finishJob → applyChanges เขียนไฟล์โปรเจกต์)
const boxes = [];
t.env.AGENTBOX = { idFromName: n => n, get: () => ({ fetch: async (url, init) => { if (!String(url).endsWith('/start')) return new Response('{}'); const b = JSON.parse(init.body); boxes.push(b);
  setTimeout(() => finishJob(t.env, b.id, { status: 'done', final: 'Changed the footer link to /contact. 3 tests pass.', changed: [{ path: 'footer.html', content: '<a href="/contact">Contact</a>' }], deleted: [] }).catch(e => console.log('finish', e)), 1500);
  return new Response('{}'); } }) };

const srv = createServer(async (rq, res) => {
  const body = await new Promise(r => { const b = []; rq.on('data', d => b.push(d)); rq.on('end', () => r(Buffer.concat(b))); });
  try {
    const r = await t.worker.default.fetch(new Request('https://t.test' + rq.url, { method: rq.method, headers: { ...rq.headers, ...(rq.headers.origin ? { origin: 'https://t.test' } : {}), host: 't.test' }, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : body }), t.env, t.ctx);
    const h = {}; r.headers.forEach((v, k) => { if (!['set-cookie', 'content-security-policy', 'strict-transport-security'].includes(k)) h[k] = v; });
    res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise(r => srv.listen(0, r));
const base = 'http://localhost:' + srv.address().port;
const br = await pw.chromium.launch(), ctx = await br.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addCookies([{ name: 'sid', value: u.cookie.split('=')[1], domain: 'localhost', path: '/' }]);
await ctx.addInitScript(() => { try { localStorage.setItem('kyberWhatsNew', '4.1-opendex'); } catch { /* */ } });
const p = await ctx.newPage(), errs = [];
await p.route('**/*', r => r.continue()); p.on('pageerror', e => errs.push(e.message));
const W = s => p.locator('#dx').locator(s); // ทุกอย่างอยู่ใน shadow DOM ของ #dx (locator ทะลุ shadow ให้เอง)
const shot = n => p.screenshot({ path: join(out, n + '.png') });
const click = async s => { await W(s).first().click(); await p.waitForTimeout(400); };
try {
  await p.goto(base + '/dex'); await p.waitForTimeout(1200);
  // 1) สร้าง Repo keeper จากแม่แบบ
  await click('[data-act="new"]'); await click('[data-act="tpl:2"]');
  await W('#builder [type="submit"], #builder button.primary').last().click(); await p.waitForTimeout(1200);
  const dex = R.prepare('SELECT * FROM dexes').get(); ok(dex?.name === 'Repo keeper', 'created Repo keeper from the template');
  // 2) แท็บ Computer: ให้ใช้ Kyber Cloud · field-site
  await p.goto(base + '/dex?tab=Computer'); await p.waitForTimeout(1200);
  await W(`select[data-machine="${dex.id}"]`).selectOption('cloud:' + pid); await p.waitForTimeout(800);
  ok(JSON.parse(R.prepare('SELECT computer FROM dexes WHERE id=?').get(dex.id).computer).project_id === pid, 'Computer tab saved Kyber Cloud · field-site');
  await shot('1-computer-tab');
  // 3) แชต: สั่งงาน → Dex ขอใช้เครื่อง → กด Approve ในการ์ด
  await p.goto(base + '/dex?id=' + dex.id); await p.waitForTimeout(1000);
  await W('#compose textarea').fill('The contact link in the footer is broken, please fix it'); await click('[data-act="send"]');
  await p.waitForTimeout(2500);
  ok(prompts.some(x => /Kyber Cloud machine that holds the user's project "field-site"/.test(x)), 'the model was told it can use the cloud project');
  ok(await W('text=Approval needed').count() > 0, 'approval card shows in the thread');
  ok(boxes.length === 0, 'nothing ran before approval');
  await shot('2-approval');
  await click('.approve [data-act^="approve:"]'); await p.waitForTimeout(800);
  ok(boxes.length === 1 && /contact-us to \/contact/.test(boxes[0].run.prompt), 'approve started a Kyber Cloud run with the task');
  await p.waitForTimeout(2500); await p.reload(); await p.waitForTimeout(1500);
  ok(await W('text=Finished on Kyber Cloud').count() > 0, 'the cloud result came back to the thread');
  ok(R.prepare("SELECT content FROM project_files WHERE project_id=? AND path='footer.html'").get(pid).content.includes('/contact"'), 'the project file really changed');
  await shot('3-cloud-done');
  // 4) เปลี่ยนเป็น My computer · แอปเดสก์ท็อป (จำลองทาง HTTP) เปิดรับงาน
  await p.goto(base + '/dex?tab=Computer'); await p.waitForTimeout(1200);
  await W(`select[data-machine="${dex.id}"]`).selectOption('desktop'); await p.waitForTimeout(800);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 14);
  R.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'Desktop Agent', await sha(key), key.slice(0, 14), Date.now());
  const folder = mkdtempSync(join(tmpdir(), 'dexdesk-'));
  const v1 = (path, b) => fetch(base + '/v1/dex/' + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify(b) }).then(r => r.json());
  ok((await v1('next', { ready: 1, folder: 'field-site', version: '0.32.0' })).run === null, 'desktop app polls and finds nothing yet');
  await p.goto(base + '/dex?id=' + dex.id); await p.waitForTimeout(1000);
  await W('#compose textarea').fill('Run lighthouse on my local build'); await click('[data-act="send"]'); await p.waitForTimeout(2500);
  ok((await v1('next', { ready: 1 })).run === null, 'desktop app gets nothing before approval');
  await click('.approve [data-act^="approve:"]'); await p.waitForTimeout(800);
  const job = (await v1('next', { ready: 1, folder: 'field-site' })).run; ok(job && /Lighthouse/.test(job.task), 'desktop app picked up the approved run');
  await p.reload(); await p.waitForTimeout(1500); ok(await W('text=Running').count() > 0, 'thread shows the run as Running'); await shot('4-desktop-running');
  writeFileSync(join(folder, 'report.md'), '# Slowest pages\n- /pricing 3.1s\n- /blog 2.4s\n'); // งานจริงบนดิสก์
  ok((await v1('next', { running: job.id })).stop === false, 'run is not stopped');
  await v1('done', { id: job.id, ok: true, final: 'Wrote report.md. Slowest: /pricing 3.1s, /blog 2.4s.', changed: readdirSync(folder) });
  await p.reload(); await p.waitForTimeout(1500);
  ok(await W('text=Finished on My computer').count() > 0, 'desktop result came back to the thread');
  await shot('5-desktop-done');
  await p.goto(base + '/dex?tab=Computer'); await p.waitForTimeout(1500); ok(await W('text=Recent runs').count() > 0, 'Computer tab lists runs'); await shot('6-computer-runs');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log('ALL PASSED');
} catch (e) { await shot('fail'); console.log(e.message); process.exitCode = 1; }
await br.close(); srv.close(); fm.close();
