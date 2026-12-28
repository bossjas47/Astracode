// เซิร์ฟเวอร์ทดสอบให้ emulator: โลกทดสอบใน world.mjs (Worker ตัวจริง ฐานข้อมูลจำลอง โมเดลปลอม) อยู่หลัง TLS ของ kyber.hypatir.dev · ไม่แตะ production
// node server.mjs <cert.pem> <key.pem> <ไฟล์ log> [พอร์ต] [พอร์ตสั่งการ] · log หนึ่งบรรทัดต่อคำขอ ไม่มีโทเคนหรือตั๋ว
import { createServer } from 'node:https';
import { createServer as plain } from 'node:http';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { makeWorld, WEB } from './world.mjs';

// Maestro อ่านหน้าจอได้เมื่อจอนิ่งครึ่งวินาที คำตอบช้าจึงมาทีละบรรทัดทุก 1.3 วินาที
process.env.SLOW_MS ||= '1300'; process.env.SLOW_LINES ||= '24';
const [cert, key, log, port = '443', control = ''] = process.argv.slice(2), BASE = 'https://kyber.hypatir.dev';
const w = await makeWorld({ base: BASE }), { t, user, db } = w, { sessionCookie } = await import(WEB + 'src/core.js'), { UPDATES, outUpdates } = await import(WEB + 'src/updates.js');
const after = () => Math.max(Date.now(), UPDATES[0].at); // คนทดสอบสมัครหลังอัปเดตล่าสุดเสมอ แผ่นอัปเดตจึงไม่ขึ้นมาทับการทดสอบเรื่องอื่น
db.prepare('UPDATE users SET created_at=? WHERE id=?').run(after(), user.id);
writeFileSync(log, '');

const sockets = new Set();
let off = false;
const server = createServer({ cert: readFileSync(cert), key: readFileSync(key) }, async (q, s) => {
  const parts = []; for await (const d of q) parts.push(d);
  const url = new URL(q.url, BASE), ua = String(q.headers['user-agent'] || ''), from = /; wv\)/.test(ua) ? 'webview' : /Chrome\//.test(ua) ? 'browser' : 'app';
  const req = new Request(url, { method: q.method, headers: q.headers, body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(parts) });
  let r;
  // แทนการกรอกฟอร์ม (อีเมลจริงต้องผ่าน Firebase): เปิดหน้าเว็บครั้งแรกแล้วล็อกอินให้ ด้วยฟังก์ชันเดียวกับที่ล็อกอินจริงใช้ออกคุกกี้ · /handoff ของแอปใหม่ต้องได้คุกกี้จากตั๋วของมันเอง
  if (q.method === 'GET' && /text\/html/.test(q.headers.accept || '') && !/(^|;\s*)sid=/.test(q.headers.cookie || '') && url.pathname !== '/handoff' && (from === 'webview' || url.pathname === '/app/auth')) r = new Response(null, { status: 302, headers: { location: (url.pathname === '/' ? '/chat' : url.pathname + url.search) + (process.env.PLAIN && from === 'webview' ? (url.search ? '&' : '?') + 'ui=4' : ''), 'set-cookie': await sessionCookie(t.env, user.id, req) } });
  else r = await t.worker.default.fetch(req, t.env, t.ctx).catch(e => new Response(String(e), { status: 500 }));
  const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
  appendFileSync(log, JSON.stringify({ at: Date.now(), from, method: q.method, path: url.pathname, status: r.status, cookie: /(^|;\s*)sid=/.test(q.headers.cookie || ''), bearer: /^Bearer kya_/.test(q.headers.authorization || ''), ...(from === 'app' ? { ua: ua.slice(0, 60) } : {}) }) + '\n');
  s.writeHead(r.status, h);
  if (!r.body) return s.end();
  const rd = r.body.getReader(); s.on('close', () => rd.cancel().catch(() => {})); // คำตอบเป็นสตรีม: ส่งต่อทีละชิ้นเหมือนเซิร์ฟเวอร์จริง
  for (;;) { const { value, done } = await rd.read().catch(() => ({ done: true })); if (done) break; s.write(value); }
  s.end();
});
server.on('secureConnection', c => { if (off) return c.destroy(); sockets.add(c); c.on('close', () => sockets.delete(c)); });
// เครื่องของ GitHub บางครั้งมีโปรแกรมอื่นใช้พอร์ต 443 อยู่: ใช้พอร์ตอื่นแล้วบอก device.mjs ให้ส่งต่อจากในเครื่องจำลอง
let use = +port; const open = () => server.listen(use, '0.0.0.0', () => console.log('ready ' + use));
server.on('error', e => { if (e.code !== 'EADDRINUSE' || use !== +port) throw e; use = 18443; open(); });
open();

// ช่องสั่งการสำหรับสคริปต์ทดสอบบนเครื่องเดียวกันเท่านั้น: ตัดสาย ต่อสาย รับแจ้งเตือน ให้คอมขออนุญาต และดูว่าฐานข้อมูลได้อะไรไป
let job = null;
if (control) plain((q, s) => { orders(new URL(q.url, 'http://x')).then(o => { s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); }, e => { console.error(e); s.writeHead(500); s.end('{}'); }); }).listen(+control, '127.0.0.1');
async function orders(u) {
  const out = {};
  if (u.pathname === '/cut') { off = true; for (const c of sockets) c.destroy(); } else if (u.pathname === '/join') off = false;
  if (u.pathname === '/state') {
    const last = db.prepare('SELECT id,title FROM chats WHERE user_id=? ORDER BY id DESC LIMIT 1').get(user.id);
    out.chats = db.prepare('SELECT COUNT(*) n FROM chats WHERE user_id=?').get(user.id).n;
    out.messages = last ? db.prepare('SELECT role,content FROM messages WHERE chat_id=? ORDER BY id').all(last.id).map(m => ({ role: m.role, text: m.content, pictures: (m.content.match(/\]\(\/api\/img\//g) || []).length })) : [];
    out.approvals = db.prepare('SELECT status,COUNT(*) n FROM tool_approvals GROUP BY status').all();
    out.told = db.prepare("SELECT COUNT(*) n FROM messages WHERE chat_id=1 AND id>=(SELECT MIN(id) FROM messages WHERE chat_id=1 AND role='user' AND content LIKE '[ผลจากเครื่องมือที่อนุญาต]%ส่งอีเมลถึง%')").get().n; // ผลของเครื่องมือที่อนุญาต + คำตอบต่อของ AI
    out.orig = [...w.t.env.SLIPS.m.keys()].filter(k => k.startsWith('orig/')).map(k => k.split('.').pop()); try { out.why = db.prepare('SELECT why,why_text FROM first_week WHERE user_id=?').get(user.id) ?? null; } catch { out.why = null; }
    out.phones = db.prepare('SELECT COUNT(*) n FROM fcm_tokens WHERE app=2').get().n;
    out.memories = db.prepare('SELECT COUNT(*) n FROM memories WHERE user_id=?').get(user.id).n;
  }
  if (u.pathname === '/outbox') out.sent = w.outbox.splice(0).map(({ data }) => ({ data })); // ไม่มีโทเคนของเครื่อง
  if (u.pathname === '/first') { // เพิ่งจ่ายเงินครั้งแรก เลือกงานแรกแล้วแต่ยังไม่ได้ทำ
    const now = Date.now(); db.prepare("UPDATE payments SET created_at=?, approved_at=? WHERE user_id=? AND status='approved'").run(now, now, user.id); // บัญชีทดสอบมีรายการจ่ายเงินอยู่แล้ว: ย้ายมาเป็นเมื่อครู่นี้
    db.prepare("INSERT OR REPLACE INTO first_week (user_id,start_at,goal,goal_at) VALUES (?,?,'chat',?)").run(user.id, now, now); out.ok = true;
  }
  if (u.pathname === '/ended') db.prepare('UPDATE users SET plan_expires=? WHERE id=?').run(Date.now() - 864e5, user.id); // แพลนหมดเมื่อวานและยังไม่ต่อ
  if (u.pathname === '/renewed') db.prepare('UPDATE users SET plan_expires=? WHERE id=?').run(Date.now() + 20 * 864e5, user.id);
  if (u.pathname === '/joined') { if (u.searchParams.has('again')) db.prepare("UPDATE users SET prefs=json_remove(prefs,'$.upd') WHERE id=? AND json_valid(prefs)").run(user.id); db.prepare('UPDATE users SET created_at=? WHERE id=?').run(+u.searchParams.get('at') || after(), user.id); out.seen = JSON.parse(db.prepare('SELECT prefs FROM users WHERE id=?').get(user.id).prefs || '{}').upd || ''; out.job = outUpdates(Date.now())[0]?.go?.map(g => g.l.filter(j => !j.href?.startsWith('/download/'))).find(l => l.length)?.[0]; } // again = ลืมว่าเห็นแล้ว · สมัครมาตั้งแต่เมื่อไร: คนที่สมัครก่อนอัปเดตเท่านั้นที่เห็นแผ่นอัปเดต
  if (u.pathname === '/office') Object.assign(out, await w.office());
  if (u.pathname === '/computer') { job ??= await w.computer(); Object.assign(out, job); }
  return out;
}
