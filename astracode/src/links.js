// ลิงก์โพสต์ที่นับได้: ?from=<แท็ก> บอกว่าใครมาจากโพสต์ไหน แล้วสมัครกับจ่ายเงินกี่คน (หลังบ้าน › ลิงก์โพสต์)
// เบราว์เซอร์จำแท็กล่าสุดไว้ (public/theme.js) ส่งมาตอนสมัคร เก็บที่ users.src · ไม่มีแท็กแต่มาจากเว็บที่รู้จัก เก็บเป็น ref-<ชื่อเว็บ>
import { BKK, DAY, err, ip, json, limited, schemaOnce } from './core.js';
const SQL = ['CREATE TABLE IF NOT EXISTS src_links (tag TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, lang TEXT, created_at INTEGER NOT NULL, archived INTEGER)',
  'CREATE TABLE IF NOT EXISTS src_days (day INTEGER NOT NULL, tag TEXT NOT NULL, visits INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, tag))'];
const ensure = env => schemaOnce(env, 'links', SQL.join(';'), async () => { for (const s of SQL) await env.DB.prepare(s).run(); });
// ชื่อเว็บต้นทางที่ public/theme.js ส่งมาได้ (tests/links.test.mjs เทียบสองรายการนี้)
export const REFS = ['facebook', 'instagram', 'threads', 'google', 'bing', 'duckduckgo', 'youtube', 'tiktok', 'line', 'x', 'pantip', 'github', 'reddit', 'discord', 'chatgpt', 'perplexity', 'claude'];
const TAG = /^[a-z0-9][a-z0-9_-]{1,31}$/, day = t => Math.floor((t + BKK) / DAY);
export const cleanTag = v => { const t = String(v || '').toLowerCase(); return TAG.test(t) && t !== 'artifact' ? t : null; }; // ?from=artifact ใช้ในเว็บเองอยู่แล้ว (แชต › เปิดแพลน)
// แท็กที่นับ: ลิงก์ที่สร้างในหลังบ้าน หรือเว็บต้นทางที่รู้จัก · อย่างอื่นไม่เก็บ (ใครก็พิมพ์ ?from= เองได้)
export async function knownSrc(env, v) {
  const t = cleanTag(v); if (!t) return null;
  if (t.startsWith('ref-')) return REFS.includes(t.slice(4)) ? t : null;
  await ensure(env); return await env.DB.prepare('SELECT 1 FROM src_links WHERE tag=?').bind(t).first() ? t : null;
}
// บัญชีใหม่มาจากลิงก์ไหน: พลาดได้โดยการสมัครไม่ล้ม
export async function markSrc(env, uid, v) { try { const t = await knownSrc(env, v); if (t) await env.DB.prepare('UPDATE users SET src=? WHERE id=? AND src IS NULL').bind(t, uid).run(); } catch { /* นับไม่ได้ก็ไม่เป็นไร */ } }
// POST /api/v {t}: เปิดลิงก์หนึ่งครั้ง (เบราว์เซอร์ส่งครั้งเดียวต่อวันต่อแท็ก) · ไม่เก็บ IP หรืออะไรที่ระบุตัวคน
export async function visit(req, env) {
  const no = new Response(null, { status: 204 }), ua = req.headers.get('user-agent') || '';
  if (!ua || /bot|crawl|spider|slurp|preview|lighthouse|headless|curl|wget|python/i.test(ua) || await limited(env, 'v:' + ip(req, env), 30, 3600e3)) return no;
  const t = await knownSrc(env, (await req.json().catch(() => null))?.t); if (!t) return no;
  await ensure(env); await env.DB.prepare('INSERT INTO src_days (day,tag,visits) VALUES (?,?,1) ON CONFLICT(day,tag) DO UPDATE SET visits=visits+1').bind(day(Date.now()), t).run();
  return no;
}
// เงินที่โอนเข้าจริง นิยามเดียวกับรายได้ในหน้าภาพรวม (revenueByDay ใน admin.js)
const PAID = "SELECT user_id, COUNT(*) n, SUM(amount) v FROM payments WHERE status='approved' AND kind IN ('plan','topup','pack','media') AND COALESCE(slip_key,'') NOT IN ('wallet','coupon') GROUP BY user_id";
export async function linksAdmin(req, env, M, path, url, audit = async () => {}) {
  await ensure(env); const DB = env.DB;
  if (M === 'GET') {
    const days = Math.min(3650, Math.max(1, +url.searchParams.get('days') || 30)), from = (day(Date.now()) - days + 1) * DAY - BKK;
    const [links, vis, ppl] = await Promise.all([
      DB.prepare('SELECT * FROM src_links ORDER BY COALESCE(archived,0), created_at DESC').all(),
      DB.prepare('SELECT tag, SUM(visits) v FROM src_days WHERE day>=? GROUP BY tag').bind(day(from)).all(),
      // คนที่สมัครในช่วงนี้ แล้วจ่ายเงินมาแล้วเท่าไร (นับถึงวันนี้) · ลูกค้าเก่าที่กดลิงก์ไม่นับเป็นคนสมัคร
      DB.prepare(`SELECT COALESCE(u.src,'') tag, COUNT(*) signups, SUM(EXISTS(SELECT 1 FROM usage x WHERE x.user_id=u.id)) used, SUM(p.n>0) payers, COALESCE(SUM(p.v),0) baht FROM users u LEFT JOIN (${PAID}) p ON p.user_id=u.id WHERE u.created_at>=? AND u.role='user' AND COALESCE(u.no_report,0)<>1 GROUP BY 1`).bind(from).all(),
    ]);
    const V = new Map(vis.results.map(r => [r.tag, r.v])), P = new Map(ppl.results.map(r => [r.tag, r])), num = tag => { const p = P.get(tag) || {}; return { visits: V.get(tag) || 0, signups: p.signups || 0, used: p.used || 0, payers: p.payers || 0, baht: Math.round((p.baht || 0) * 100) / 100 }; };
    return json({ days, links: links.results.map(l => ({ ...l, ...num(l.tag) })), refs: REFS.map(r => ({ name: r, ...num('ref-' + r) })).filter(r => r.visits || r.signups), unknown: num('') });
  }
  const b = await req.json().catch(() => ({}));
  if (M === 'POST') {
    const name = String(b.name || '').trim().slice(0, 80), to = String(b.path || '/').trim().slice(0, 200), lang = b.lang === 'en' ? 'en' : null; if (!name) return err('ใส่ชื่อโพสต์');
    if (!/^\/(?![/\\])[^\s?#]*$/.test(to)) return err('หน้าปลายทางต้องเป็นหน้าในเว็บ เช่น /coding');
    let tag = String(b.tag || '').trim().toLowerCase(); // ไม่ใส่แท็ก: ตั้งจากตัวอังกฤษในชื่อ ไม่มีก็สุ่มสั้น ๆ
    if (!tag) { const s = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24).replace(/-$/, ''); tag = (s.length > 2 ? s + '-' : 'p-') + Array.from(crypto.getRandomValues(new Uint8Array(3)), x => (x % 36).toString(36)).join(''); }
    if (!cleanTag(tag) || tag.startsWith('ref-')) return err('แท็กใช้ a-z 0-9 - _ ยาว 2-32 ตัว และห้ามขึ้นต้นด้วย ref-');
    if (await DB.prepare('SELECT 1 FROM src_links WHERE tag=?').bind(tag).first()) return err('มีแท็กนี้แล้ว');
    await audit('create post link', { tag, path: to });
    await DB.prepare('INSERT INTO src_links (tag,name,path,lang,created_at) VALUES (?,?,?,?,?)').bind(tag, name, to, lang, Date.now()).run(); return json({ ok: true, tag });
  }
  if (M === 'PUT') { const tag = cleanTag(path.split('/')[4]); if (!tag) return err('ไม่พบลิงก์', 404); await audit('archive post link', { tag, archived: !!b.archived }); await DB.prepare('UPDATE src_links SET archived=? WHERE tag=?').bind(b.archived ? 1 : null, tag).run(); return json({ ok: true }); }
  return err('not found', 404);
}
