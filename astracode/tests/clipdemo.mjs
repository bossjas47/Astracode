// ภาพตัวอย่างระบบ AI ตัดคลิป (Kyber Harness) บนเว็บจำลอง: ใช้คลิปที่เรนเดอร์จริงจาก desktop/clip.js
// node tests/clipdemo.mjs <โฟลเดอร์งานที่มี live-sale.mp4 + clips/> <โฟลเดอร์ผลภาพ>
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, extname, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { makeEnv, addModel, addPlan } from './helpers.mjs';
const require = createRequire(import.meta.url), pw = require('playwright'), clip = require('../../desktop/clip.js');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pub = join(root, 'public');
const work = process.argv[2], out = process.argv[3]; mkdirSync(out, { recursive: true });
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const asset = p => { let f = join(pub, p); if (!existsSync(f) || p.endsWith('/')) f = join(pub, (p.replace(/^\//, '').split('/')[0] || 'index') + '.html'); if (!existsSync(f)) f = join(pub, 'index.html'); return new Response(readFileSync(f), { headers: { 'content-type': MIME[extname(f)] || 'text/html' } }); };
const m = new Map(), SLIPS = { m, put: async (k, v) => { m.set(k, v instanceof Uint8Array ? v : typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(await new Response(v).arrayBuffer())); }, get: async k => m.has(k) ? { body: m.get(k), size: m.get(k).length, arrayBuffer: async () => m.get(k).buffer } : null, delete: async k => { m.delete(k); }, list: async () => ({ objects: [] }) };
let env, taskId, uid; const pendingRenders = [];
const AGENTBOX = { idFromName: n => n, get: () => ({ fetch: async (url, init) => {
  const b = init?.body ? JSON.parse(init.body) : null;
  if (url.endsWith('/start') && b?.run?.follow) pendingRenders.push(rerender(b.run.prompt)); // งานต่อ = ลูกค้าแก้คลิปแล้วกดเรนเดอร์ใหม่ → เรนเดอร์จริง
  return new Response('ok');
} }) };
const { finishCowork, coworkEvents } = await import('../src/cowork.js');
const keyOf = p => `cowork/${uid}/${taskId}/${p}`;
async function rerender(prompt) {
  const ids = JSON.parse((prompt.match(/only=(\[[^\]]*\])/) || [])[1] || '[]'), dir = join(work, '..', 'rerender'); mkdirSync(join(dir, 'clips'), { recursive: true });
  copyFileSync(join(work, 'live-sale.mp4'), join(dir, 'live-sale.mp4'));
  for (const p of ['clips/edit.json', 'clips/transcript.json']) writeFileSync(join(dir, p), m.get(keyOf(p)));
  await coworkEvents(env, taskId, [{ type: 'tool', id: 'r1', name: 'video_clip', args: { action: 'render', only: ids }, t: Date.now() }]);
  const r = JSON.parse((await clip.clipTool({ action: 'render', only: ids }, { root: dir })).split('\n')[0]);
  const files = []; for (const x of r.rendered) for (const p of [x.path, x.cover]) { const buf = readFileSync(join(dir, p)); m.set(keyOf(p), new Uint8Array(buf)); files.push({ path: p, size: buf.length, mtime: Date.now(), uploaded: true }); }
  await coworkEvents(env, taskId, [{ type: 'tool_result', id: 'r1', ok: true, t: Date.now() }, ...r.rendered.map(x => ({ type: 'video', path: x.path, t: Date.now() }))]);
  const cur = JSON.parse(t.DB.raw.prepare('SELECT files FROM cowork_tasks WHERE id=?').get(taskId).files); for (const f of cur) if (!files.some(x => x.path === f.path)) files.push({ path: f.path, size: f.size, mtime: f.mtime, uploaded: true }); // เครื่องจริงส่งรายการไฟล์ทั้งหมดในโฟลเดอร์
  await finishCowork(env, taskId, { status: 'done', final: `เรนเดอร์ใหม่แล้ว: ${r.rendered.map(x => `${x.id} (${x.seconds} วินาที)`).join(', ')} · ใช้สไตล์ซับและข้อความที่คุณแก้`, files });
  return r;
}
const t = await makeEnv({ K: 'k', AGENTBOX, SLIPS }); env = t.env || { ...t }; t.env.ASSETS = { fetch: async r => asset(new URL(r.url).pathname) }; env = t.env;
await t.json('/api/version');
const son = addModel(t.DB, { name: 'Claude Sonnet 5.5', base_url: 'http://127.0.0.1:9', effort: 'anthropic' });
const plan = addPlan(t.DB, { name: 'Pro', price: 749, limit_4h: 100, limit_week: 374, models: [son.id] }); t.DB.raw.prepare('UPDATE plans SET cowork=1 WHERE id=?').run(plan.id);
const u = await t.user({ email: 'demo@kyber.test' }); uid = u.id; t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 20 * 864e5, u.id);
taskId = (await t.json('/api/cowork', { method: 'POST', cookie: u.cookie, body: { prompt: 'x', files: [{ name: 'a.txt', text: 'x' }] } })).data.id;
// สถานะหลังรอบแรกจบ: ไฟล์ในงาน + ขั้นตอนที่ AI ทำ
const files = [], now = Date.now();
const walk = d => { for (const n of readdirSync(d)) { const a = join(d, n); if (statSync(a).isDirectory()) walk(a); else { const p = relative(work, a).split('\\').join('/'); m.set(keyOf(p), new Uint8Array(readFileSync(a))); files.push({ path: p, size: statSync(a).size, mtime: now, at: now, by: p === 'live-sale.mp4' ? 'user' : 'ai', ...(statSync(a).size > 8e6 ? { big: true } : {}) }); } } };
walk(work);
const prompt = 'ตัดคลิปเด็ดจากไลฟ์นี้ 2 คลิป แนวตั้งพร้อมซับไทย ตัดช่วงเงียบ ทำปกและแคปชัน TikTok ให้ด้วย';
const ev = [{ type: 'user', text: prompt, t: now - 600e3 }, { type: 'todos', todos: [{ content: 'ถอดเสียงพร้อมเวลา', status: 'completed' }, { content: 'เลือกช่วงเด็ด 2 ช่วง', status: 'completed' }, { content: 'เรนเดอร์คลิป 9:16 + ซับ + ปก', status: 'completed' }, { content: 'เขียนแคปชันและแฮชแท็ก', status: 'completed' }], t: now - 590e3 },
  { type: 'tool', name: 'video_clip', args: { action: 'analyze', path: 'live-sale.mp4' }, t: now - 580e3 }, { type: 'info', text: 'กำลังถอดเสียงวิดีโอ 1 นาที', t: now - 579e3 }, { type: 'info', text: 'ถอดเสียงแล้ว 1/1 ช่วง', t: now - 560e3 },
  { type: 'text', text: 'ถอดเสียงเสร็จ เจอ 2 ช่วงที่จบในตัวและเปิดด้วยประโยคดึงคน: "ทำยังไงให้คนหยุดดูใน 3 วินาทีแรก" กับ "บอกราคาตรงๆ"', t: now - 550e3 },
  { type: 'tool', name: 'write_file', args: { path: 'clips/edit.json' }, t: now - 540e3 }, { type: 'tool', name: 'video_clip', args: { action: 'render' }, t: now - 530e3 },
  { type: 'info', text: 'กำลังเรนเดอร์ clip1 · 3 วินาทีแรกที่ทำให้คนหยุดดู', t: now - 529e3 }, { type: 'video', path: 'clips/clip1.mp4', t: now - 500e3 }, { type: 'info', text: 'กำลังเรนเดอร์ clip2 · บอกราคาในคลิป ปิดการขายเร็วขึ้น', t: now - 499e3 }, { type: 'video', path: 'clips/clip2.mp4', t: now - 480e3 },
  { type: 'text', text: 'เสร็จแล้ว ได้ 2 คลิปแนวตั้ง 1080×1920 พร้อมซับไทยและปก\n\n- **clip1** 27 วินาที (ตัดช่วงเงียบออก 3.3 วินาที) · ปก "หยุดคนดูใน 3 วิ"\n- **clip2** 17 วินาที · แบบพื้นหลังเบลอเห็นภาพเต็ม\n\nแคปชันและแฮชแท็กอยู่ใน clips/captions.md · กด **แก้คลิปเอง** เพื่อปรับเวลา ซับ หรือสไตล์ แล้วเรนเดอร์ใหม่ได้', t: now - 470e3 }, { type: 'end', status: 'done', t: now - 469e3 }];
const evAll = ev.flatMap((e, i) => e.type === 'tool' ? [{ ...e, id: 't' + i }, { type: 'tool_result', id: 't' + i, ok: true, t: e.t + 1 }] : [e]);
t.DB.raw.prepare("UPDATE cowork_tasks SET title=?, status='done', events=?, files=?, history='[]', updated_at=? WHERE id=?").run('ตัดคลิปเด็ดจากไลฟ์ขายของ', JSON.stringify(evAll), JSON.stringify(files), now, taskId);
t.DB.raw.prepare('INSERT INTO cowork_memory (user_id,text,updated_at) VALUES (?,?,?)').run(u.id, '- ร้านชื่อ Moo Shop ขายของใช้ในบ้าน\n- ชอบซับตัวใหญ่ สีเหลือง\n- แคปชันสั้น เป็นกันเอง มีแฮชแท็ก #ขายของออนไลน์', now);
// เว็บจำลอง
const srv = createServer(async (rq, res) => { const body = await new Promise(r => { const b = []; rq.on('data', d => b.push(d)); rq.on('end', () => r(Buffer.concat(b))); });
  try { const r = await t.worker.default.fetch(new Request('http://' + rq.headers.host + rq.url, { method: rq.method, headers: rq.headers, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : body }), t.env, t.ctx);
    const h = {}; r.headers.forEach((v, k) => { if (!['set-cookie', 'content-security-policy', 'strict-transport-security'].includes(k)) h[k] = v; }); res.writeHead(r.status, h);
    if (r.body) { const rd = r.body.getReader(); for (;;) { const { value, done } = await rd.read(); if (done) break; res.write(Buffer.from(value)); } } res.end();
  } catch (e) { try { res.writeHead(500); } catch {} res.end(String(e)); } });
await new Promise(r => srv.listen(0, r)); const base = 'http://localhost:' + srv.address().port, sid = u.cookie.split('=')[1];
const b = await pw.chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
await ctx.addCookies([{ name: 'sid', value: sid, url: base }, { name: 'theme', value: 'dark', url: base }]);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', x => { if (x.type() === 'error') errs.push('console: ' + x.text()); });
const shot = async (name, opt = {}) => { await p.waitForTimeout(400); await p.screenshot({ path: join(out, name + '.png'), ...opt }); console.log('shot', name); };
// 1) สั่งงาน: แนบวิดีโอ (กำลังอัป 64%) + พิมพ์คำสั่ง
await p.goto(base + '/chat?mode=cowork', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
await p.evaluate(pr => { CW.pending = [{ name: 'live-sale-29nov.mp4', size: 1.4e9, pct: 64 }]; cwChips(); const t = document.querySelector('#cwt'); t.value = pr; t.oninput?.(); }, prompt);
await shot('1-upload');
// 2) ผลงาน: ขั้นตอน + คลิปที่เรนเดอร์ + แผง Artifacts
await p.goto(base + '/chat?mode=cowork&task=' + taskId, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
await p.evaluate(() => document.querySelector('#cwmsgs')?.scrollTo(0, 99999)); await shot('2-result');
// 3) หน้าแก้คลิป
await p.click('#cwclipedit'); await p.waitForTimeout(1200); await shot('3-editor');
const sheetSel = '.sheet .sheet-body, .sheet-body, .sheet';
await p.evaluate(() => { const c = document.querySelectorAll('.clip-card')[0]; c?.scrollIntoView({ block: 'start' }); }); await shot('4-editor-clip1');
// 4) ลูกค้าแก้: ซับเหลืองตัวใหญ่ขึ้นไว้กลางจอ + แก้ข้อความซับบรรทัดแรก + ข้อความปก
await p.fill('#ce-fs', '104'); await p.selectOption('#ce-pos', 'middle'); await p.evaluate(() => { const c = document.querySelector('#ce-color'); c.value = '#ffe14d'; });
const c1 = (await p.$$('.clip-card'))[0];
const subs = await c1.$('[data-k="subs"]'); const cur = await subs.inputValue(); await subs.fill(cur.replace('สวัสดีครับทุกคน วันนี้ไลฟ์ขายของกัน', 'หยุดก่อน! 3 วิแรกสำคัญที่สุด'));
await (await c1.$('[data-k="cover_text"]')).fill('3 วิแรก = ยอดขาย');
await (await c1.$('[data-k="start"]')).fill('0:0.3');
await p.evaluate(() => document.querySelectorAll('.clip-card')[0].scrollIntoView({ block: 'start' })); await shot('5-editor-edited');
const before = join(out, '_before.jpg'); execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1.5', '-i', join(work, 'clips/clip1.mp4'), '-frames:v', '1', '-vf', 'scale=432:-1', before]);
copyFileSync(join(work, 'clips/clip1.jpg'), join(out, '_cover_before.jpg'));
await (await c1.$('[data-render="0"]')).click(); await p.waitForTimeout(800);
await shot('6-rerendering');
await Promise.all(pendingRenders); await p.waitForTimeout(500);
// 5) หลังเรนเดอร์ใหม่
await p.goto(base + '/chat?mode=cowork&task=' + taskId, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('#cwmsgs')?.scrollTo(0, 99999)); await shot('7-after');
const after = join(out, '_after.jpg'), dir = join(work, '..', 'rerender'); execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1.5', '-i', join(dir, 'clips/clip1.mp4'), '-frames:v', '1', '-vf', 'scale=432:-1', after]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', before, '-i', join(out, '_cover_before.jpg'), '-i', after, '-i', join(dir, 'clips/clip1.jpg'), '-filter_complex', '[1:v]scale=432:-1[c1];[3:v]scale=432:-1[c2];[0:v][c1][2:v][c2]hstack=4', join(out, '8-before-after-frames.jpg')]);
// 6) แชร์เป็นลิงก์ + หน้าแชร์
await p.click('[data-cwshare="clips/clip1.mp4"]'); await p.waitForTimeout(800); await shot('9-share');
const link = await p.$eval('.sheet input[readonly], input[readonly]', e => e.value).catch(() => null);
await p.keyboard.press('Escape');
if (link) { const pg = await ctx.newPage(); await pg.setViewportSize({ width: 430, height: 900 }); await pg.goto(base + new URL(link).pathname, { waitUntil: 'networkidle' }); await pg.waitForTimeout(600); await pg.screenshot({ path: join(out, '10-share-page.png') }); console.log('shot 10-share-page'); await pg.close(); }
// 7) ความจำของ Harness
await p.goto(base + '/chat?mode=cowork&task=' + taskId, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
await p.click('#cwmem'); await p.waitForTimeout(800); await shot('11-memory');
console.log('errors', JSON.stringify(errs.slice(0, 8)));
await b.close(); srv.close(); process.exit(0);
