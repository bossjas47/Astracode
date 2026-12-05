// ---------- Kyber Studio (panel ใน Premiere Pro): add-on แยกจากแพลน ซื้อด้วย Wallet ----------
// ฿399/30 วัน · ฿3,990/365 วัน · AI (ถอดเสียง ซับ ไฮไลต์) 60 ชม./เดือน · ตัดเงียบไม่จำกัด (รันในเครื่องลูกค้า)
// ทดลอง 7 วัน ถอดเสียงได้ 3 ชม. ครั้งเดียวต่อบัญชี
// ปิดอยู่จนกว่าแอดมินตั้ง settings.studio_on = '1' (ระหว่างปิด ทุกเส้นทางตอบ 404 ยกเว้นแอดมิน: ไว้ทดสอบก่อนเปิดขาย)
import { json } from './core.js';
import { getSetting } from './billing.js';

export const STUDIO = {
  month: { price: 399, days: 30, label: 'Kyber Studio รายเดือน' },
  year: { price: 3990, days: 365, label: 'Kyber Studio รายปี' },
  trialDays: 7, trialAiSec: 3 * 3600, aiSec: 60 * 3600,
};
const DAY = 864e5, BKK = 7 * 3600e3;
const T = 'CREATE TABLE IF NOT EXISTS studio_subs (user_id INTEGER PRIMARY KEY, plan TEXT, until INTEGER NOT NULL DEFAULT 0, trial_at INTEGER, ai_used REAL NOT NULL DEFAULT 0, ai_period TEXT, updated_at INTEGER NOT NULL)';
const ready = new WeakMap();
const ensure = env => { let p = ready.get(env.DB); if (!p) { p = env.DB.prepare(T).run().catch(e => { ready.delete(env.DB); throw e; }); ready.set(env.DB, p); } return p; };
const err = (m, s = 400, extra) => json({ error: m, ...(extra || {}) }, s);

// รอบโควตา AI: แพลนจ่ายเงิน = เดือนปฏิทิน (เวลาไทย) · ทดลอง = ทั้งช่วงทดลอง (ไม่รีเซ็ต)
const period = (plan, now = Date.now()) => plan === 'trial' ? 'trial' : new Date(now + BKK).toISOString().slice(0, 7);
const limitOf = plan => plan === 'trial' ? STUDIO.trialAiSec : STUDIO.aiSec;

export async function studioOn(env, u) { return (await getSetting(env, 'studio_on')) === '1' || u?.role === 'admin'; }
async function row(env, uid) { await ensure(env); return env.DB.prepare('SELECT * FROM studio_subs WHERE user_id=?').bind(uid).first(); }

export async function studioStatus(env, u, now = Date.now()) {
  const r = await row(env, u.id), active = !!r && r.until > now;
  const used = r && r.ai_period === period(r.plan, now) ? r.ai_used : 0, lim = r ? limitOf(r.plan) : 0;
  return {
    active, plan: r ? r.plan : null, until: r ? r.until : 0, trialUsed: !!r, // เคยทดลองหรือเคยซื้อแล้ว = ไม่มีสิทธิ์ทดลอง
    ai: active ? { limitH: lim / 3600, usedH: Math.round(used / 36) / 100, leftH: Math.max(0, Math.round((lim - used) / 36) / 100) } : null,
    prices: { month: STUDIO.month.price, year: STUDIO.year.price },
  };
}

// ทดลองฟรี: ครั้งเดียวต่อบัญชี (คำสั่งเดียวแบบ atomic: กดซ้ำพร้อมกันได้สิทธิ์ครั้งเดียว) · คนที่เคยจ่ายแล้วไม่ได้ทดลอง
export async function studioTrial(env, u, now = Date.now()) {
  await ensure(env);
  const r = await env.DB.prepare(`INSERT INTO studio_subs (user_id,plan,until,trial_at,ai_used,ai_period,updated_at) VALUES (?1,'trial',?2,?3,0,'trial',?3)
    ON CONFLICT(user_id) DO NOTHING RETURNING until`).bind(u.id, now + STUDIO.trialDays * DAY, now).first();
  if (!r) return { error: 'บัญชีนี้ใช้สิทธิ์ทดลอง Kyber Studio ไปแล้ว', status: 409 };
  return { ok: true, until: r.until };
}

// ซื้อด้วย Wallet: ตัดเงินแบบ atomic แล้วต่ออายุ (ต่อจากวันหมดเดิมถ้ายังเป็นแพลนจ่ายเงินอยู่ · จากช่วงทดลอง = เริ่มวันนี้) · ล้ม = คืนเงิน
export async function studioBuy(env, u, kind, now = Date.now()) {
  const p = STUDIO[kind]; if (!p || !p.price) return { error: 'เลือกแพ็กเกจรายเดือนหรือรายปี', status: 400 };
  await ensure(env);
  const bal = (await env.DB.prepare('SELECT balance FROM users WHERE id=?').bind(u.id).first())?.balance || 0;
  const took = await env.DB.prepare('UPDATE users SET balance=ROUND(balance-?1,4) WHERE id=?2 AND balance>=?1 RETURNING balance').bind(p.price, u.id).first();
  if (!took) return { error: `ยอดเงินใน Wallet ไม่พอ (ต้องมี ฿${p.price.toLocaleString('en-US')})`, status: 402, need: Math.round((p.price - bal) * 100) / 100 };
  try {
    await env.DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, -p.price, took.balance, 'studio', p.label, now).run();
    const r = await env.DB.prepare(`INSERT INTO studio_subs (user_id,plan,until,ai_used,ai_period,updated_at) VALUES (?1,?2,?3,0,?4,?5)
      ON CONFLICT(user_id) DO UPDATE SET
        until = (CASE WHEN studio_subs.plan IN ('month','year') AND studio_subs.until > ?5 THEN studio_subs.until ELSE ?5 END) + ?6,
        ai_used = CASE WHEN studio_subs.plan IN ('month','year') AND studio_subs.ai_period = ?4 THEN studio_subs.ai_used ELSE 0 END,
        ai_period = ?4,
        plan = CASE WHEN studio_subs.plan = 'year' AND studio_subs.until > ?5 THEN 'year' ELSE ?2 END,
        updated_at = ?5
      RETURNING until, plan`).bind(u.id, kind, now + p.days * DAY, period(kind, now), now, p.days * DAY).first();
    return { ok: true, balance: took.balance, until: r.until, plan: r.plan };
  } catch {
    await env.DB.prepare('UPDATE users SET balance=ROUND(balance+?,4) WHERE id=?').bind(p.price, u.id).run().catch(() => {});
    await env.DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, p.price, took.balance + p.price, 'refund', p.label, Date.now()).run().catch(() => {});
    return { error: 'ทำรายการไม่สำเร็จ คืนเงินเข้า Wallet แล้ว ลองใหม่อีกครั้ง', status: 500 };
  }
}

// หักโควตา AI เป็นวินาทีของเสียง (ใช้ตอนถอดเสียง/ซับ/ไฮไลต์ใน P2–P3): ไม่พอ = false ไม่หักเลย · ขึ้นเดือนใหม่เริ่มนับใหม่
export async function studioAiCharge(env, uid, sec, now = Date.now()) {
  await ensure(env); sec = Math.max(0, Math.ceil(+sec || 0));
  const r = await env.DB.prepare(`UPDATE studio_subs SET
      ai_used = (CASE WHEN ai_period = (CASE WHEN plan='trial' THEN 'trial' ELSE ?3 END) THEN ai_used ELSE 0 END) + ?2,
      ai_period = CASE WHEN plan='trial' THEN 'trial' ELSE ?3 END, updated_at = ?4
    WHERE user_id=?1 AND until > ?4
      AND (CASE WHEN ai_period = (CASE WHEN plan='trial' THEN 'trial' ELSE ?3 END) THEN ai_used ELSE 0 END) + ?2 <= (CASE WHEN plan='trial' THEN ?5 ELSE ?6 END)
    RETURNING ai_used`).bind(uid, sec, period('month', now), now, STUDIO.trialAiSec, STUDIO.aiSec).first();
  return r ? { ok: true, used: r.ai_used } : { ok: false };
}

// panel ใน Premiere (API key ของแอปคอม): GET /v1/studio/status · POST /v1/studio/trial
export async function studioV1(req, env, k, path, out, fail) {
  if (!await studioOn(env, k)) return fail('ไม่พบ', 404, 'not_found_error');
  if (path === '/v1/studio/status' && req.method === 'GET') return out(await studioStatus(env, k));
  if (path === '/v1/studio/trial' && req.method === 'POST') { const r = await studioTrial(env, k); return r.error ? fail(r.error, r.status) : out(r); }
  return fail('ไม่พบ', 404, 'not_found_error');
}

// เว็บ (ล็อกอิน): GET /api/studio · POST /api/studio/trial · POST /api/studio/buy {plan:'month'|'year'}
export async function studioApi(req, env, u, path, M, { limited }) {
  if (!path.startsWith('/api/studio')) return null;
  if (!await studioOn(env, u)) return err('ไม่พบ', 404);
  if (path === '/api/studio' && M === 'GET') return json({ ...(await studioStatus(env, u)), balance: u.balance });
  if (path === '/api/studio/trial' && M === 'POST') { const r = await studioTrial(env, u); return r.error ? err(r.error, r.status) : json(r); }
  if (path === '/api/studio/buy' && M === 'POST') {
    if (await limited(env, 'studio:' + u.id, 10, 3600e3)) return err('ทำรายการบ่อยเกินไป ลองใหม่ภายหลัง', 429);
    const b = await req.json().catch(() => ({}));
    const r = await studioBuy(env, u, b.plan);
    return r.error ? err(r.error, r.status, r.need != null ? { need: r.need } : undefined) : json(r);
  }
  return err('ไม่พบ', 404);
}
