// OpenDex Public API: /v1/dex* ด้วย API key (Bearer sk-astra-...) · ใช้ตัวจัดการเดียวกับหน้าเว็บ (/api/dex*) ในนามเจ้าของ key
// สิทธิ์และลิมิตเหมือนผู้ใช้กดเอง (แพลน, งบรายวันของ Dex, เพดาน job, การอนุมัติ) · key ทำอะไรได้เท่าที่เจ้าของทำได้ ยกเว้นไฟล์ความรู้ เครื่องคอม และการใช้ Desktop Agent
import { limitedInfo } from './core.js';
import { DEX_OPENAPI } from './dexspec.js';

// /v1/dex/... → /api/dex/... (ชื่อพหูพจน์ items/jobs ตามแบบ REST · thread ย้าย id ไปท้าย)
export function mapPath(path) {
  const rest = path.slice('/v1/dex'.length);
  if (rest && !rest.startsWith('/')) return null;
  if (/^\/(?:files|accounts|computer|create|run\/|next$|done$|file$|shot$|openapi\.json$|desk)/.test(rest)) return null; // ไฟล์ (multipart), เครื่องคอม, Desktop Agent และบัญชี AI ของลูกค้า (ต้องอ่านและยอมรับเงื่อนไขเองบนเว็บ) ไม่เปิดผ่าน key
  let m;
  if ((m = rest.match(/^\/(\d+)\/thread$/))) return '/api/dex/thread/' + m[1];
  if ((m = rest.match(/^\/items\/(\d+)((?:\/file)?)$/))) return '/api/dex/item/' + m[1] + m[2];
  if ((m = rest.match(/^\/jobs\/(\d+)$/))) return '/api/dex/job/' + m[1];
  if (/^\/(?:thread|item|job)\//.test(rest)) return null;
  if (rest.length > 200 || /[^\w/.-]/.test(rest)) return null;
  return '/api/dex' + rest;
}

export async function dexPublic(req, env, k, path, out, fail) {
  if (path === '/v1/dex/openapi.json') return out(DEX_OPENAPI);
  const target = mapPath(path);
  if (!target) return fail('Unknown OpenDex endpoint. See /v1/dex/openapi.json', 404, 'not_found_error');
  const rl = await limitedInfo(env, 'dexapi:' + k.kid, 120, 60e3);
  if (rl.over) return fail('Rate limit reached: 120 OpenDex requests per minute per key.', 429, 'rate_limit_error', { 'retry-after': String(Math.max(1, Math.ceil((rl.reset - Date.now()) / 1000))) });
  const { dexApi } = await import('./dex.js');
  const url = new URL(req.url); url.pathname = target;
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await req.arrayBuffer();
  if (body && body.byteLength > 1024 * 1024) return fail('The request body is larger than 1 MiB.', 413);
  // ส่งต่อเป็นคำขอฝั่งเซิร์ฟเวอร์: ไม่มี cookie/origin ของเบราว์เซอร์ (ตัวตนมาจาก key เท่านั้น)
  const inner = new Request(url.href, { method: req.method, headers: { 'content-type': req.headers.get('content-type') || 'application/json' }, body });
  const u = { ...k, id: k.id }; // แถวผู้ใช้ (api.js เลือก u.* มาพร้อม key)
  const r = await dexApi(inner, env, u, target, req.method, true); // true = ข้อความเต็มในรายการ (หน้าเว็บได้แบบย่อแล้วเปิดอ่านทีหลัง)
  if (!r) return fail('Unknown OpenDex endpoint. See /v1/dex/openapi.json', 404, 'not_found_error');
  const text = await r.text();
  if (r.ok && /\/(?:file|story\.md)$/.test(target)) return out({ name: target.endsWith('.md') ? 'story.md' : url.searchParams.get('name'), text }); // ตัวเต็มของงาน (เนื้อไฟล์อาจเป็น JSON เอง: ไม่แกะ)
  let data; try { data = text ? JSON.parse(text) : {}; } catch { data = { result: text }; }
  if (r.status >= 400 && data && typeof data.error === 'string') return fail(data.error, r.status, r.status === 403 ? 'permission_error' : r.status === 404 ? 'not_found_error' : r.status === 409 ? 'conflict_error' : 'invalid_request_error');
  return out(data, r.status, r.headers.get('cache-control') ? { 'cache-control': r.headers.get('cache-control') } : {});
}
