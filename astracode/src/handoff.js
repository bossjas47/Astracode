// ส่งไฟล์ใหญ่ให้เบราว์เซอร์บนเซิร์ฟเวอร์หยิบเองและส่งผลกลับเอง ไม่ผ่านหน่วยความจำของ Worker (PDF 20 MB แปลงเป็นข้อความแล้วเกือบเต็ม)
// ใบส่งของหนึ่งใบใช้ได้กับงานเดียว: ชื่อสุ่ม 48 ตัว อายุสั้น เปิดได้เฉพาะไฟล์ที่ระบุ และลบทิ้งเมื่องานจบ · เก็บใต้ orig/ ที่มีงานล้างรายวันอยู่แล้ว
import { rand } from './core.js';
import { siteUrl } from './billing.js';

export const OUT_MAX = 60e6;
const key = t => `orig/job/${t}.json`, CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PUT', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' }, no = s => new Response(null, { status: s, headers: CORS });

export async function openHandoff(env, uid, keys, ms = 120e3) {
  const t = rand(24); await env.SLIPS.put(key(t), JSON.stringify({ uid, keys, exp: Date.now() + ms }));
  return { url: `${siteUrl(env)}/handoff/${t}`, close: () => env.SLIPS.delete(key(t)).catch(() => {}) };
}
/** GET /handoff/<ใบ>/<ลำดับไฟล์> · PUT /handoff/<ใบ>/out → { id } ของไฟล์ที่เก็บแล้ว */
export async function handoffApi(req, env, path) {
  if (req.method === 'OPTIONS') return no(204); const m = /^\/handoff\/([0-9a-f]{48})\/(out|\d{1,2})$/.exec(path); if (!m || !env.SLIPS) return no(404);
  const o = await env.SLIPS.get(key(m[1])), J = o ? JSON.parse(await new Response(o.body).text()) : null; if (!J || J.exp < Date.now()) return no(404);
  if (req.method === 'GET' && m[2] !== 'out') { const f = J.keys[+m[2]] && await env.SLIPS.get(J.keys[+m[2]]); return f ? new Response(f.body, { headers: { ...CORS, 'content-type': 'application/octet-stream' } }) : no(404); }
  if (req.method !== 'PUT' || m[2] !== 'out') return no(405); const n = +req.headers.get('content-length'); if (!(n > 0) || n > OUT_MAX) return no(413);
  const id = rand(8); await env.SLIPS.put(`zip/${J.uid}/${id}.zip`, req.body, { httpMetadata: { contentType: 'application/octet-stream' } }); await env.SLIPS.put(`zip/${J.uid}/${id}.json`, '{}', { httpMetadata: { contentType: 'application/json' } });
  return new Response(JSON.stringify({ id }), { headers: { ...CORS, 'content-type': 'application/json' } });
}
