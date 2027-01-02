// ต่ออายุแพลนรายเดือน: ข้อเสนอในแอป (/api/me → renew) · เตือนซ้ำหลังแพลนหมด · อัตราต่ออายุสำหรับหลังบ้าน
// ตัวเลขก่อนทำ (8 ธ.ค. 2026, 30 วัน): Go → แพลนรายเดือน 14 จาก 103 · แพลนรายเดือนต่ออายุ 1 จาก 5 · โค้ด RENEW ออก 6 ใช้ 0
// แพลนทดลอง (once) ใช้ข้อเสนออัปเกรดใน trial.js อยู่แล้ว ไฟล์นี้ดูแลเฉพาะแพลนที่ต่ออายุได้
import { DAY, limited } from './core.js';
import { mail, mailBox, siteUrl } from './billing.js';
import { sendPush } from './push.js';
import { ownTeam } from './teams.js';

export const RENEW_SHOW_DAYS = 3, LAPSED_SHOW_DAYS = 14; // แถบเตือนในแอป: ก่อนหมด 3 วัน ถึงหลังหมด 14 วัน
const fmt = t => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);
// โค้ดต่ออายุส่วนตัวที่ยังใช้ได้ (ออกโดยงานเตือนใน jobs.js: note = 'ต่ออายุ <อีเมล>')
const liveCode = (env, email, now) => env.DB.prepare("SELECT code, value FROM coupons WHERE note=? AND code LIKE 'RENEW%' AND kind='percent' AND active=1 AND used<max_uses AND expires>? ORDER BY created_at DESC LIMIT 1").bind('ต่ออายุ ' + email, now).first().catch(() => null);
export const renewLink = (planId, code) => `/plans?plan=${planId}${code ? '&coupon=' + encodeURIComponent(code) : ''}`;

// สำหรับ /api/me: แพลนใกล้หมดหรือเพิ่งหมด และยังไม่ได้ต่อ → หน้าเว็บโชว์แถบพร้อมปุ่มไปหน้าจ่ายเงิน
export async function renewOffer(env, u, plan, now = Date.now()) {
  if (plan?._team ? plan._team.role === 'owner' : !(plan?.price > 0)) { const t = await teamOffer(env, u, now); if (t || plan?._team) return t; }
  if (!u.plan_id || !u.plan_expires || plan?._team) return null;
  const left = u.plan_expires - now; if (left > RENEW_SHOW_DAYS * DAY || left < -LAPSED_SHOW_DAYS * DAY) return null;
  const p = await env.DB.prepare('SELECT id, name, price, COALESCE(once,0) once, active FROM plans WHERE id=?').bind(u.plan_id).first();
  if (!p || !(p.price > 0) || p.once || !p.active) return null;
  if (left > 0 && u.auto_renew && u.balance >= p.price) return null; // จะต่อเองจาก Wallet
  const c = await liveCode(env, u.email, now);
  return { plan_id: p.id, name: p.name, exp: u.plan_expires, lapsed: left <= 0, code: c?.code || null, pct: c?.value || null };
}

// แพลนทีม: เฉพาะหัวหน้า (คนอื่นในทีมต่อให้ไม่ได้) · วันหมดอายุอยู่ที่ตาราง teams ไม่ใช่ users
async function teamOffer(env, u, now) {
  const t = await ownTeam(env, u.id), left = t ? t.expires - now : 0;
  return t && t.price > 0 && left <= RENEW_SHOW_DAYS * DAY && left >= -LAPSED_SHOW_DAYS * DAY ? { plan_id: t.plan_id, name: t.plan_name, exp: t.expires, lapsed: left <= 0, code: null, pct: null, team: true } : null;
}
// ทีมที่จะหมดใน 3 วัน: เตือนหัวหน้าครั้งเดียวต่อรอบ (งานไม่หยุดทั้งทีมเพราะหัวหน้าไม่รู้)
export async function teamReminders(env, now = Date.now()) {
  const rows = (await env.DB.prepare('SELECT t.id, t.expires, t.plan_id, p.name pname, u.id uid, u.email, (SELECT COUNT(*) FROM team_members WHERE team_id=t.id) n FROM teams t JOIN plans p ON p.id=t.plan_id JOIN users u ON u.id=t.owner_id WHERE u.banned=0 AND p.price>0 AND t.expires BETWEEN ? AND ? LIMIT 200').bind(now, now + RENEW_SHOW_DAYS * DAY).all()).results;
  let n = 0;
  for (const t of rows) {
    if (await limited(env, `teamrem:${t.id}:${t.expires}`, 1, 30 * DAY)) continue;
    const link = renewLink(t.plan_id), when = fmt(t.expires);
    await sendPush(env, t.uid, { title: `แพลนทีม ${t.pname} ใกล้หมดอายุ`, body: `หมด ${when} · คนในทีม ${t.n} คนจะใช้ต่อไม่ได้ ต่ออายุได้เลย`, url: link }).catch(() => {});
    await mail(env, t.email, `Kyber: แพลนทีม ${t.pname} ใกล้หมดอายุ`, mailBox('แพลนทีมใกล้หมดอายุ', `${t.pname} ของทีมคุณ (${t.n} คน) จะหมดอายุ ${when} ต่ออายุก่อนถึงวันนั้น ทุกคนในทีมใช้งานต่อได้โดยไม่สะดุด วันที่เหลือทบให้`, 'Renew plan', siteUrl(env) + link)).catch(() => false);
    n++;
  }
  return n;
}

// แพลนหมดมาแล้ว 1 ชม. ถึง 2 วัน และยังไม่ต่อ: เตือนอีกครั้งเดียว (อีเมล + push) ลิงก์ตรงไปหน้าจ่ายเงิน
export async function lapsedReminders(env, now = Date.now()) {
  const rows = (await env.DB.prepare('SELECT u.id, u.email, u.plan_id, u.plan_expires, p.name pname FROM users u JOIN plans p ON p.id=u.plan_id WHERE u.banned=0 AND p.price>0 AND p.active=1 AND COALESCE(p.once,0)=0 AND u.plan_expires BETWEEN ? AND ? LIMIT 100').bind(now - 2 * DAY, now - 3600e3).all()).results;
  let n = 0;
  for (const u of rows) {
    if (await limited(env, `lapsed:${u.id}:${u.plan_expires}`, 1, 30 * DAY)) continue;
    const c = await liveCode(env, u.email, now), link = renewLink(u.plan_id, c?.code), off = c ? ` ลด ${c.value}% ด้วยโค้ด ${c.code}` : '';
    await sendPush(env, u.id, { title: `แพลน ${u.pname} หมดแล้ว`, body: `แชตและไฟล์ยังอยู่ครบ ต่ออายุ${off} ได้เลย`, url: link }).catch(() => {});
    await mail(env, u.email, `Kyber: แพลน ${u.pname} หมดแล้ว${c ? ` · ต่ออายุลด ${c.value}%` : ''}`, mailBox(`แพลน ${u.pname} หมดแล้ว`, `แพลนหมดเมื่อ ${fmt(u.plan_expires)} แชต โปรเจกต์ และไฟล์ของคุณยังอยู่ครบ ต่ออายุแล้วใช้ต่อได้ทันที${c ? `<br><br>โค้ด <b>${c.code}</b> ลด ${c.value}% ยังใช้ได้ถึง ${fmt(u.plan_expires + 3 * DAY)} ลิงก์ด้านล่างใส่โค้ดให้แล้ว` : ''}`, 'Renew plan', siteUrl(env) + link)).catch(() => {});
    n++;
  }
  return n;
}

// หลังบ้าน: รอบแพลนที่หมดในช่วง days วันล่าสุด (หมดมาแล้วอย่างน้อย 3 วัน) ซื้อต่อภายใน 7 วันหลังหมดกี่ราย
// monthly = แพลนที่ต่ออายุได้ · trial = แพลนซื้อครั้งเดียว (Go) แล้วซื้อแพลนอื่นต่อ · ไม่นับ admin และบัญชีทดสอบ (no_report)
export async function renewStats(env, days = 30, now = Date.now()) {
  const DB = env.DB, grace = 7 * DAY;
  const rows = (await DB.prepare(`WITH per AS (SELECT p.user_id, p.created_at t, COALESCE(p.approved_at,p.created_at) + (CASE WHEN p.period='year' THEN 365 ELSE COALESCE(pl.days,30) END)*${DAY} e, COALESCE(pl.once,0) once
      FROM payments p JOIN plans pl ON pl.id=p.plan_id JOIN users u ON u.id=p.user_id WHERE p.kind='plan' AND p.status='approved' AND pl.price>0 AND u.role<>'admin' AND COALESCE(u.no_report,0)=0)
    SELECT once, COUNT(*) due, SUM(EXISTS(SELECT 1 FROM payments q WHERE q.user_id=per.user_id AND q.kind='plan' AND q.status='approved' AND q.created_at>per.t AND q.created_at<=per.e+${grace})
      OR EXISTS(SELECT 1 FROM wallet_tx w WHERE w.user_id=per.user_id AND w.kind='renew' AND w.created_at>per.t AND w.created_at<=per.e+${grace})) renewed
    FROM per WHERE e BETWEEN ? AND ? GROUP BY once`).bind(now - days * DAY, now - 3 * DAY).all()).results;
  const pick = o => { const r = rows.find(x => x.once === o) || { due: 0, renewed: 0 }; return { due: r.due, renewed: r.renewed || 0, rate: r.due ? Math.round((r.renewed || 0) / r.due * 100) : null }; };
  const live = "FROM users u JOIN plans p ON p.id=u.plan_id WHERE u.banned=0 AND u.role<>'admin' AND COALESCE(u.no_report,0)=0 AND p.price>0 AND COALESCE(p.once,0)=0";
  const [soon, lapsed, codes, mf] = await Promise.all([
    DB.prepare(`SELECT COUNT(*) n, SUM(u.auto_renew=1 AND u.balance>=p.price) auto ${live} AND u.plan_expires BETWEEN ? AND ?`).bind(now, now + 7 * DAY).first(),
    DB.prepare(`SELECT COUNT(*) n ${live} AND u.plan_expires BETWEEN ? AND ?`).bind(now - LAPSED_SHOW_DAYS * DAY, now).first(),
    DB.prepare("SELECT COUNT(*) n, SUM(used>0) used FROM coupons WHERE code LIKE 'RENEW%' AND created_at>?").bind(now - days * DAY).first(),
    DB.prepare("SELECT detail, created_at FROM events WHERE kind='mailfail' AND created_at>? ORDER BY id DESC LIMIT 1").bind(now - 2 * DAY).first().catch(() => null), // อีเมลเตือนส่งไม่ออกใน 2 วันล่าสุด
  ]);
  return { days, monthly: pick(0), trial: pick(1), soon7: soon.n, soon7_auto: soon.auto || 0, lapsed14: lapsed.n, codes: codes.n, codes_used: codes.used || 0, mail_fail: mf ? { why: mf.detail, at: mf.created_at } : null };
}
