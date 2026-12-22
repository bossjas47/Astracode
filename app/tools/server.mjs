// เซิร์ฟเวอร์ทดสอบให้ emulator: Worker ตัวจริง + ฐานข้อมูลจำลอง + หน้าเว็บจริง อยู่หลัง TLS ของ kyber.hypatir.dev · ไม่แตะ production
// node server.mjs <cert.pem> <key.pem> <ไฟล์ log> [พอร์ต] · log หนึ่งบรรทัดต่อคำขอ ไม่มีโทเคนหรือตั๋ว
import { createServer } from 'node:https';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [cert, key, log, port = '443'] = process.argv.slice(2), web = fileURLToPath(new URL('../../astracode/', import.meta.url)), BASE = 'https://kyber.hypatir.dev';
const { makeEnv, addPlan } = await import(web + 'tests/helpers.mjs'), { sessionCookie } = await import(web + 'src/core.js');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const t = await makeEnv({ PUBLIC_URL: BASE });
t.env.ASSETS = { fetch: async r => { const p = new URL(r.url).pathname, f = join(web, 'public', extname(p) ? p : p + '.html'); return existsSync(f) ? new Response(readFileSync(f), { headers: { 'content-type': MIME[extname(f)] || 'application/octet-stream' } }) : new Response('', { status: 404 }); } };
addPlan(t.DB, { name: 'Free', price: 0 });
const user = await t.user({ email: 'test@kyber.test' });
writeFileSync(log, '');

createServer({ cert: readFileSync(cert), key: readFileSync(key) }, async (q, s) => {
  const parts = []; for await (const d of q) parts.push(d);
  const url = new URL(q.url, BASE), ua = String(q.headers['user-agent'] || ''), from = /; wv\)/.test(ua) ? 'webview' : /Chrome\//.test(ua) ? 'browser' : 'app';
  const req = new Request(url, { method: q.method, headers: q.headers, body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(parts) });
  let r;
  // แทนการกรอกฟอร์ม (อีเมลจริงต้องผ่าน Firebase): เปิดหน้าเว็บครั้งแรกแล้วล็อกอินให้ ด้วยฟังก์ชันเดียวกับที่ล็อกอินจริงใช้ออกคุกกี้
  if (q.method === 'GET' && /text\/html/.test(q.headers.accept || '') && !/(^|;\s*)sid=/.test(q.headers.cookie || '') && (from === 'webview' || url.pathname === '/app/auth')) r = new Response(null, { status: 302, headers: { location: url.pathname === '/' ? '/chat' : url.pathname + url.search, 'set-cookie': await sessionCookie(t.env, user.id, req) } });
  else r = await t.worker.default.fetch(req, t.env, t.ctx).catch(e => new Response(String(e), { status: 500 }));
  const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
  appendFileSync(log, JSON.stringify({ at: Date.now(), from, method: q.method, path: url.pathname, status: r.status, cookie: /(^|;\s*)sid=/.test(q.headers.cookie || ''), bearer: /^Bearer kya_/.test(q.headers.authorization || ''), ...(from === 'app' ? { ua: ua.slice(0, 60) } : {}) }) + '\n');
  s.writeHead(r.status, h); s.end(Buffer.from(await r.arrayBuffer()));
}).listen(+port, '0.0.0.0', () => console.log('ready'));
