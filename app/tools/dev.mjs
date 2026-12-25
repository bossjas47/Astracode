// เซิร์ฟเวอร์ตัวอย่างในเครื่อง (http) ให้หน้าเว็บของ Expo เรียก · node tools/dev.mjs [พอร์ต] · KYBER_WEB=<โฟลเดอร์ astracode อื่น> ลองกับรุ่นที่ยังไม่ขึ้น
// GET /__cookie = ล็อกอินหน้าเว็บด้วยบัญชีทดสอบ (ดูหน้าตาของเว็บเทียบกับแอป)
import { createServer } from 'node:http';
import { makeWorld } from './world.mjs';

const port = +(process.argv[2] || 8787), base = 'http://localhost:' + port, w = await makeWorld({ base });
createServer(async (q, s) => {
  const cors = q.headers.origin ? { 'access-control-allow-origin': q.headers.origin, 'access-control-allow-headers': 'authorization,content-type,accept', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'x-kyber-run,x-kyber-from,x-kyber-idle' } : {};
  if (q.method === 'OPTIONS') { s.writeHead(204, cors); return s.end(); }
  if (q.url.startsWith('/__cookie')) { s.writeHead(302, { location: new URL(q.url, base).searchParams.get('next') || '/chat', 'set-cookie': w.user.cookie + '; Path=/' }); return s.end(); }
  const parts = []; for await (const d of q) parts.push(d);
  const h = { ...q.headers }; if (/^Bearer kya_/.test(h.authorization || '')) delete h.origin; // แอปจริงไม่มี origin
  const r = await w.t.worker.default.fetch(new Request(base + q.url, { method: q.method, headers: h, body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(parts) }), w.t.env, w.t.ctx).catch(e => new Response(String(e?.stack || e), { status: 500 }));
  if (r.status >= 500) console.log(q.method, q.url, r.status);
  const out = {}; r.headers.forEach((v, k) => { out[k] = v; }); s.writeHead(r.status, { ...out, ...cors });
  if (!r.body) return s.end();
  const rd = r.body.getReader(); s.on('close', () => rd.cancel().catch(() => {}));
  for (;;) { const { value, done } = await rd.read().catch(() => ({ done: true })); if (done) break; s.write(value); }
  s.end();
}).listen(port, () => console.log('ready', base, 'token', w.token.slice(0, 8) + '…'));
