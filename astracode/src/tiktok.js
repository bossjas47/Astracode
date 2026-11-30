// Kyber TikTok Auto (Beta) ฝั่งเซิร์ฟเวอร์: ขั้นตอน/ตัวเลือกปุ่มที่แอป Desktop ใช้ (แก้จากหลังบ้านได้ทันที) · รับรายงานตอนโพสต์ล้ม (ภาพหน้าจอ ไม่มีรหัส/คุกกี้) · ใช้ได้เฉพาะแพลนเสียเงิน
import { getSetting, notify } from './billing.js';
import { limited } from './core.js';

const T = 'CREATE TABLE IF NOT EXISTS tiktok_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, step TEXT, msg TEXT, url TEXT, shot TEXT, app TEXT, flow INTEGER, created_at INTEGER NOT NULL)';
const ready = new WeakMap();
const ensure = env => { let p = ready.get(env.DB); if (!p) { p = env.DB.prepare(T).run().catch(e => { ready.delete(env.DB); throw e; }); ready.set(env.DB, p); } return p; };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json' } });

export const tiktokAllowed = plan => (plan?.price || 0) > 0;

// /v1/tiktok/* (ยืนยันตัวด้วย API key ของแอป Desktop · k = ผู้ใช้ · plan = แพลนปัจจุบัน)
export async function tiktokV1(req, env, k, plan, path) {
  if (path === '/v1/tiktok/allowed') return json({ ok: tiktokAllowed(plan), plan: plan?.name || null });
  if (!tiktokAllowed(plan)) return json({ error: { message: 'TikTok Auto ใช้ได้กับแพลนที่ชำระเงินเท่านั้น', type: 'permission_error' } }, 403);
  if (path === '/v1/tiktok/flow') { let f = {}; try { f = JSON.parse(await getSetting(env, 'tiktok_flow') || '{}'); } catch { f = {}; } return json({ flow: f && typeof f === 'object' ? f : {} }); }
  if (path === '/v1/tiktok/report' && req.method === 'POST') {
    if (await limited(env, 'ttrep:' + k.id, 60, 3600e3)) return json({ ok: false, error: 'too many reports' }, 429);
    const b = await req.json().catch(() => ({}));
    const shot = typeof b.shot === 'string' && /^[A-Za-z0-9+/=]+$/.test(b.shot.slice(0, 200)) && b.shot.length <= 800000 ? b.shot : null; // png base64 ≤ ~600KB
    await ensure(env);
    const r = await env.DB.prepare('INSERT INTO tiktok_reports (user_id,step,msg,url,shot,app,flow,created_at) VALUES (?,?,?,?,?,?,?,?) RETURNING id')
      .bind(k.id, String(b.step || '').slice(0, 40), String(b.msg || '').slice(0, 500), String(b.url || '').replace(/[?#].*$/, '').slice(0, 200), shot, String(b.app || '').slice(0, 20), +b.flow || 0, Date.now()).first();
    if (!await limited(env, 'ttrep-notify:' + String(b.step || ''), 1, 3600e3)) await notify(env, `🎬 TikTok Auto ล้มที่ขั้น "${String(b.step || '?').slice(0, 40)}": ${String(b.msg || '').slice(0, 160)} (ดูหลังบ้าน → TikTok)`).catch(() => {});
    return json({ ok: true, id: r?.id });
  }
  return json({ error: { message: 'not found' } }, 404);
}

// หลังบ้าน: รายงานล่าสุด (ไม่รวมรูป) · รูปของรายงาน · แก้ขั้นตอน (settings.tiktok_flow)
export async function tiktokAdmin(req, env, path, audit) {
  await ensure(env);
  if (path === '/api/admin/tiktok') {
    if (req.method === 'PUT') { const b = await req.json().catch(() => ({})); let f; try { f = JSON.parse(String(b.flow || '{}')); } catch { return json({ error: 'JSON ไม่ถูกต้อง' }, 400); } await env.DB.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').bind('tiktok_flow', JSON.stringify(f)).run(); await audit('save tiktok flow', { keys: Object.keys(f) }); return json({ ok: true }); }
    const rows = (await env.DB.prepare('SELECT r.id,r.step,r.msg,r.url,r.app,r.flow,r.created_at,u.email,(r.shot IS NOT NULL) has_shot FROM tiktok_reports r LEFT JOIN users u ON u.id=r.user_id ORDER BY r.id DESC LIMIT 100').all()).results;
    const steps = (await env.DB.prepare('SELECT step, COUNT(*) n FROM tiktok_reports WHERE created_at>? GROUP BY step ORDER BY n DESC').bind(Date.now() - 7 * 864e5).all()).results;
    return json({ reports: rows, steps, flow: await getSetting(env, 'tiktok_flow') || '{}' });
  }
  const m = path.match(/^\/api\/admin\/tiktok\/(\d+)\/shot$/);
  if (m) { const r = await env.DB.prepare('SELECT shot FROM tiktok_reports WHERE id=?').bind(+m[1]).first(); if (!r?.shot) return new Response('not found', { status: 404 }); return new Response(Uint8Array.from(atob(r.shot), c => c.charCodeAt(0)), { headers: { 'content-type': 'image/png', 'cache-control': 'private, max-age=3600' } }); }
  return null;
}
