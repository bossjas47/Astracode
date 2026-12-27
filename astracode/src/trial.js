// เปลี่ยนคนทดลองเป็นลูกค้า: แพลนทดลอง (once) เหลือ ≤ 2 วัน → โค้ดลดเดือนแรก 20% (ใช้ได้ครั้งเดียว ถึง 3 วันหลังหมดทดลอง)
// แจ้ง 2 ครั้ง: ตอนเหลือ 2 วัน และหลังหมดทดลองแล้ว (ถ้ายังไม่ได้ซื้อ) · หน้าเว็บแสดงแถบโค้ดจาก /api/me (trial_offer)
import { mail, mailBox, siteUrl, TRIAL_PCT_HIGH, TRIAL_HIGH_FROM, TIER_TAG } from './billing.js';
import { sendPush } from './push.js';

export const TRIAL_PCT = 15, DAY = 864e5; // โค้ดที่ออกก่อนวันที่ 4 ธ.ค. 2026 เก็บ 20% ไว้ใน coupons.value ข้อความจึงอ่านจาก value ของโค้ดนั้น
const pctTxt = () => `ลด ${TRIAL_PCT}% (Pro ขึ้นไปลด ${TRIAL_PCT_HIGH}%)`; // ฟังก์ชัน: billing.js กับไฟล์นี้ import กันไปมา ค่าคงที่ยังไม่พร้อมตอนโหลด
const TABLE = 'CREATE TABLE IF NOT EXISTS trial_offers (user_id INTEGER PRIMARY KEY, code TEXT NOT NULL, trial_end INTEGER NOT NULL, sent_before INTEGER, sent_after INTEGER, created_at INTEGER NOT NULL)';
const ready = new WeakMap();
const ensure = env => { let p = ready.get(env.DB); if (!p) { p = env.DB.prepare(TABLE).run().catch(e => { ready.delete(env.DB); throw e; }); ready.set(env.DB, p); } return p; };
const fmt = t => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);

export async function trialOffers(env, now = Date.now()) {
  await ensure(env);
  const DB = env.DB;
  // ก่อนหมด 2 วัน: สร้างโค้ด + แจ้ง
  const soon = (await DB.prepare(`SELECT u.id, u.email, u.plan_expires FROM users u JOIN plans p ON p.id=u.plan_id WHERE COALESCE(p.once,0)=1 AND u.banned=0 AND u.plan_expires BETWEEN ? AND ? AND NOT EXISTS (SELECT 1 FROM trial_offers o WHERE o.user_id=u.id) LIMIT 100`).bind(now, now + 2 * DAY).all()).results;
  for (const u of soon) {
    const code = 'UP' + u.id + Math.random().toString(36).slice(2, 6).toUpperCase(), exp = u.plan_expires + 3 * DAY;
    if (!(await DB.prepare('INSERT OR IGNORE INTO trial_offers (user_id,code,trial_end,sent_before,created_at) VALUES (?,?,?,?,?)').bind(u.id, code, u.plan_expires, now, now).run()).meta?.changes) continue;
    await DB.prepare("INSERT INTO coupons (code,kind,value,max_uses,expires,note,active,created_at) VALUES (?,'percent',?,1,?,?,1,?)").bind(code, TRIAL_PCT, exp, TIER_TAG + u.email, now).run();
    await sendPush(env, u.id, { title: 'ทดลองใช้เหลือ 2 วัน · ดูสรุปว่าใช้ไปเท่าไร', body: `แพลนที่พอดีกับที่คุณใช้จริง พร้อมโค้ด${pctTxt()}`, url: '/start?sum=1' }).catch(() => {});
    await mail(env, u.email, `Kyber: ทดลองใช้เหลือ 2 วัน · อัปเกรด${pctTxt()}`, mailBox('อัปเกรดก่อนหมดทดลอง', `แพลนทดลองจะหมด ${fmt(u.plan_expires)}<br>อัปเกรดเป็นแพลนรายเดือนด้วยโค้ด <b>${code}</b> ${pctTxt()} เดือนแรก (ใช้ได้ถึง ${fmt(exp)}) ที่ <a href="${siteUrl(env)}/plans?coupon=${code}">หน้าแพลน</a><br>แพลน Pro ขึ้นไปใช้ Claude Haiku 5.5 + ChatGPT Luna ฟรีไม่จำกัด`)).catch(() => {});
  }
  // หมดทดลองแล้ว ยังไม่ได้ซื้อ: เตือนอีกครั้ง (ครั้งเดียว) ถ้าโค้ดยังไม่ถูกใช้
  const after = (await DB.prepare(`SELECT o.user_id, o.code, o.trial_end, u.email, c.note, c.value FROM trial_offers o JOIN users u ON u.id=o.user_id JOIN coupons c ON c.code=o.code WHERE o.sent_after IS NULL AND o.trial_end < ? AND o.trial_end > ? AND c.used < c.max_uses AND NOT (u.plan_expires > ? AND u.plan_id IN (SELECT id FROM plans WHERE price>0 AND COALESCE(once,0)=0)) LIMIT 100`).bind(now, now - 2 * DAY, now).all()).results;
  for (const o of after) {
    if (!(await DB.prepare('UPDATE trial_offers SET sent_after=? WHERE user_id=? AND sent_after IS NULL').bind(now, o.user_id).run()).meta?.changes) continue;
    const pt = String(o.note || '').startsWith(TIER_TAG) ? pctTxt() : `ลด ${o.value}%`; // โค้ดที่ออกก่อนแบ่งขั้น ลด 20% ทุกแพลน
    await sendPush(env, o.user_id, { title: `แพลนทดลองหมดแล้ว · โค้ด${pt} ยังใช้ได้`, body: `${o.code} ถึง ${fmt(o.trial_end + 3 * DAY)}`, url: '/plans?coupon=' + o.code }).catch(() => {});
    await mail(env, o.email, `Kyber: โค้ด${pt} ของคุณยังใช้ได้อีก ${Math.max(1, Math.ceil((o.trial_end + 3 * DAY - now) / DAY))} วัน`, mailBox('กลับมาใช้ต่อ', `แพลนทดลองหมดแล้ว แต่โค้ด <b>${o.code}</b> ${pt} ยังใช้ได้ถึง ${fmt(o.trial_end + 3 * DAY)} · <a href="${siteUrl(env)}/plans?coupon=${o.code}">เลือกแพลน</a>`)).catch(() => {});
  }
  return soon.length + after.length;
}
// สำหรับ /api/me: โค้ดที่ยังใช้ได้ (หน้าเว็บโชว์แถบอัปเกรด)
export async function trialOffer(env, uid, now = Date.now()) {
  await ensure(env);
  const r = await env.DB.prepare('SELECT o.code, o.trial_end, c.note, c.value FROM trial_offers o JOIN coupons c ON c.code=o.code WHERE o.user_id=? AND c.used < c.max_uses AND c.active=1 AND c.expires > ?').bind(uid, now).first();
  return r ? { code: r.code, pct: r.value, ...(String(r.note || '').startsWith(TIER_TAG) ? { pct_high: TRIAL_PCT_HIGH, high_from: TRIAL_HIGH_FROM } : {}), exp: r.trial_end + 3 * DAY, trial_end: r.trial_end } : null;
}

// แพลนถัดไปที่ควรแนะนำ (ป๊อปอัปตอนลิมิตใกล้เต็ม/เต็ม): แพลนรายเดือนที่ถูกที่สุดซึ่งลิมิตมากกว่าแพลนปัจจุบัน ไม่นับแพลนทีม
// ข้อมูล 3 ธ.ค.: 82 ใน 86 คนที่แพลนหมดแล้วไม่ต่อเป็น Go (ซื้อได้ครั้งเดียว) และ 20 คนใช้ลิมิตครบ แต่หน้าลิมิตเต็มมีแค่ปุ่ม Upgrade เฉยๆ
let plansCache = null;
async function monthly(env, now) { // แพลนรายเดือนที่ขายอยู่กับโมเดลของแต่ละแพลน (จำ 1 นาที) · ไม่นับแพลนทีมและแพลนซื้อครั้งเดียว
  if (!plansCache || plansCache.db !== env.DB || plansCache.exp < now) {
    const [rows, pm] = await Promise.all([env.DB.prepare('SELECT id,name,price,limit_week,count_req,days FROM plans WHERE active=1 AND price>0 AND COALESCE(once,0)=0 AND COALESCE(per_seat,0)=0 AND COALESCE(seats,0)<=1 ORDER BY price').all(), env.DB.prepare('SELECT pm.plan_id p, pm.model_id m FROM plan_models pm JOIN models x ON x.id=pm.model_id AND x.active=1').all()]);
    const ms = new Map(); for (const r of pm.results) { if (!ms.has(r.p)) ms.set(r.p, new Set()); ms.get(r.p).add(r.m); }
    plansCache = { db: env.DB, exp: now + 60e3, rows: rows.results, ms };
  }
  return plansCache;
}
/** แพลนที่ถูกที่สุดซึ่งลิมิตพอกับที่ใช้จริง (need = หน่วยต่อ 30 วัน เผื่อ 10%) และมีโมเดลที่ใช้อยู่ครบ · use = จะใช้กี่ % ของแพลนนั้น · over = ใช้เกินแพลนใหญ่สุด */
export async function fitPlan(env, { need, models = [] }, now = Date.now()) {
  const { rows, ms } = await monthly(env, now), live = new Set([...ms.values()].flatMap(s => [...s])), want = models.filter(m => live.has(m)); // โมเดลที่ปิดขายแล้วไม่ต้องหา
  const ok = rows.filter(p => !p.count_req && !(p.days > 0 && p.days < 28) && p.limit_week > 0 && want.every(m => ms.get(p.id)?.has(m))), p = ok.find(x => x.limit_week >= need * 1.1) || ok.at(-1);
  return p ? { id: p.id, name: p.name, price: p.price, use: Math.round(need / p.limit_week * 100), ...(p.limit_week < need ? { over: true } : {}) } : null;
}
export async function nextPlan(env, plan, now = Date.now()) {
  if (!plan || plan._team) return null;
  await monthly(env, now);
  // ต้องมีโมเดลครบทุกตัวที่แพลนเดิมมี (เดิมแนะนำ Go → Lite ซึ่งไม่มี ChatGPT Sol ลูกค้าอัปแล้วใช้โมเดลเดิมไม่ได้)
  const mine = plansCache.ms.get(plan.id) || new Set(), covers = id => { const s = plansCache.ms.get(id) || new Set(); for (const m of mine) if (!s.has(m)) return false; return true; };
  const cur = +plan.limit_week || 0, n = plansCache.rows.find(p => p.id !== plan.id && !p.count_req === !plan.count_req && p.limit_week > cur && (p.price > (+plan.price || 0) || plan.once) && covers(p.id));
  return n ? { id: n.id, name: n.name, price: n.price, x: cur > 0 ? Math.round(n.limit_week / cur * 10) / 10 : null } : null;
}
