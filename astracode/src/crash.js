// ตาข่ายสุดท้ายของเซิร์ฟเวอร์: เรื่องที่ไม่มีใครรับไว้ต้องไม่ถึงลูกค้าเป็นหน้า "Worker threw exception" ของ Cloudflare
// เปิดเป็นหน้า (รวมกรอบดูตัวอย่างที่อยู่ใต้ /api) = หน้าสั้นสองภาษาที่กดลองใหม่ได้ · /api และ /v1 = JSON แบบเดียวกับ error อื่น · ที่เหลือ = ข้อความบรรทัดเดียว
import { json } from './core.js';

const told = new Map(); // เรื่องเดิมจากที่เดิม บันทึกไม่เกินนาทีละครั้งต่อ isolate
/** จดลง events ให้หลังบ้านเห็น · เก็บแค่ต้นที่อยู่ (ส่วนหลังอาจเป็นลิงก์ลับ) และตัดข้อความในเครื่องหมายคำพูดออก (อาจเป็นสิ่งที่ลูกค้าพิมพ์) */
export function noteCrash(env, ctx, path, e) {
  const at = path.split('/').slice(0, /^\/(?:api|v1)\//.test(path) ? 3 : 2).map(x => (/^[\w.-]{0,40}$/.test(x) ? x : '…')).join('/'), now = Date.now();
  console.log('crash', at, e?.stack || e); if (now - (told.get(at) || 0) < 60e3) return; if (told.size > 200) told.clear(); told.set(at, now);
  const why = `${e?.name || 'Error'}: ${String(e?.message ?? e).replace(/"[^"]*"?|'[^']*'?/g, '"…"').slice(0, 200)}`;
  try { ctx?.waitUntil?.(env.DB.prepare("INSERT INTO events (kind,detail,created_at) VALUES ('crash',?,?)").bind(`${at} · ${why}`, now).run().catch(() => {})); } catch { /* จดไม่ได้ ก็ยังต้องตอบลูกค้า */ }
}

const T = {
  th: { h: 'เปิดหน้านี้ไม่สำเร็จ', p: 'ระบบของเราสะดุดไปชั่วครู่ กดลองใหม่ได้เลย ถ้ายังไม่เปิด รอสักครู่แล้วลองอีกครั้ง', go: 'ลองใหม่', st: 'ดูสถานะระบบ' },
  en: { h: 'This page did not open', p: 'Something went wrong on our side. Try again now, or in a moment if it still does not open.', go: 'Try again', st: 'See system status' },
};
/** หน้านี้ต้องแสดงได้แม้อย่างอื่นล้มหมด: ไม่เรียกไฟล์อื่น ไม่มีสคริปต์ · เว็บของลูกค้า (/s /w /a /h) และในกรอบดูตัวอย่างไม่ใส่ลิงก์ของ Kyber */
export function crashPage(path, accept = '') {
  const a = /^\s*th\b/i.test(accept) ? 'th' : 'en', b = a === 'th' ? 'en' : 'th', x = T[a], y = T[b], ours = !/^\/(?:[swah]|api|preview)(?:\/|$)/.test(path);
  return `<!doctype html><html lang="${a}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark"><title>${x.h}</title><style>
:root{--g:#f1f1ee;--i:#191a18;--b:#31322e;--m:#5d5e59;--o:#fbfbf9;--f:#4b4fe0}@media(prefers-color-scheme:dark){:root{--g:#121311;--i:#f7f5ef;--b:#dcdad3;--m:#a8a8a1;--o:#121311;--f:#a9acff}}
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;background:var(--g);color:var(--b);font:400 16px/1.65 Anuphan,Inter,"Noto Sans Thai",system-ui,sans-serif}
main{box-sizing:border-box;width:100%;max-width:460px;padding:32px 24px}h1{margin:0 0 8px;color:var(--i);font-size:26px;line-height:1.3;font-weight:600;letter-spacing:-.01em;text-wrap:balance}p{margin:0;text-wrap:pretty}
nav{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;margin:24px 0 32px}a{display:inline-flex;align-items:center;min-height:44px;color:var(--i);font-weight:500;text-underline-offset:3px}a.go{padding:0 22px;border-radius:999px;background:var(--i);color:var(--o);text-decoration:none}a:focus-visible{outline:2px solid var(--f);outline-offset:3px;border-radius:999px}
.y{color:var(--m);font-size:14px}</style></head><body><main><h1>${x.h}</h1><p>${x.p}</p><nav><a class="go" href="">${x.go}</a>${ours ? `<a href="/status">${x.st}</a>` : ''}</nav><p class="y" lang="${b}">${y.h}${b === 'en' ? '.' : ''} ${y.p}</p></main></body></html>`;
}
export function crashed(req, env, ctx, e) {
  const path = new URL(req.url).pathname, h = { 'cache-control': 'no-store' }; noteCrash(env, ctx, path, e);
  if (path.startsWith('/v1/')) return json({ type: 'error', error: { type: 'api_error', message: 'Internal server error.', message_th: 'เซิร์ฟเวอร์ผิดพลาด' } }, 500, { ...h, 'access-control-allow-origin': '*' }); // รูปเดียวใช้ได้ทั้งโปรแกรมแบบ OpenAI และ Anthropic
  const page = /text\/html/.test(req.headers.get('accept') || ''); if (path.startsWith('/api/') && !page) return json({ error: 'เซิร์ฟเวอร์ผิดพลาด' }, 500, h);
  if (!page) return new Response('Server error. Try again in a moment.', { status: 500, headers: { ...h, 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' } });
  return new Response(crashPage(path, req.headers.get('accept-language') || ''), { status: 500, headers: { ...h, 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" } });
}
