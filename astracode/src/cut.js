// ---------- Kyber Cut (panel ใน Premiere Pro): add-on แยกจากแพลน ซื้อด้วย Wallet ----------
// ฿399/30 วัน · ฿3,990/365 วัน · AI (ถอดเสียง ซับ ไฮไลต์) 60 ชม./เดือน · ตัดเงียบไม่จำกัด (รันในเครื่องลูกค้า)
// ทดลอง 7 วัน ถอดเสียงได้ 3 ชม. ครั้งเดียวต่อบัญชี
// ปิดอยู่จนกว่าแอดมินตั้ง settings.cut_on = '1' (ระหว่างปิด ทุกเส้นทางตอบ 404 ยกเว้นแอดมิน: ไว้ทดสอบก่อนเปิดขาย)
import { json } from './core.js';
import { getSetting } from './billing.js';

export const CUT = {
  month: { price: 399, days: 30, label: 'Kyber Cut รายเดือน' },
  year: { price: 3990, days: 365, label: 'Kyber Cut รายปี' },
  trialDays: 7, trialAiSec: 3 * 3600, aiSec: 60 * 3600,
};
const DAY = 864e5, BKK = 7 * 3600e3;
const T = 'CREATE TABLE IF NOT EXISTS cut_subs (user_id INTEGER PRIMARY KEY, plan TEXT, until INTEGER NOT NULL DEFAULT 0, trial_at INTEGER, ai_used REAL NOT NULL DEFAULT 0, ai_period TEXT, updated_at INTEGER NOT NULL)';
const ready = new WeakMap();
const ensure = env => { let p = ready.get(env.DB); if (!p) { p = env.DB.prepare(T).run().catch(e => { ready.delete(env.DB); throw e; }); ready.set(env.DB, p); } return p; };
const err = (m, s = 400, extra) => json({ error: m, ...(extra || {}) }, s);

// รอบโควตา AI: แพลนจ่ายเงิน = เดือนปฏิทิน (เวลาไทย) · ทดลอง = ทั้งช่วงทดลอง (ไม่รีเซ็ต)
const period = (plan, now = Date.now()) => plan === 'trial' ? 'trial' : new Date(now + BKK).toISOString().slice(0, 7);
const limitOf = plan => plan === 'trial' ? CUT.trialAiSec : CUT.aiSec;

export async function cutOn(env, u) { return (await getSetting(env, 'cut_on')) === '1' || u?.role === 'admin'; }
async function row(env, uid) { await ensure(env); return env.DB.prepare('SELECT * FROM cut_subs WHERE user_id=?').bind(uid).first(); }

export async function cutStatus(env, u, now = Date.now()) {
  const r = await row(env, u.id), active = !!r && r.until > now;
  const used = r && r.ai_period === period(r.plan, now) ? r.ai_used : 0, lim = r ? limitOf(r.plan) : 0;
  return {
    active, plan: r ? r.plan : null, until: r ? r.until : 0, trialUsed: !!r, // เคยทดลองหรือเคยซื้อแล้ว = ไม่มีสิทธิ์ทดลอง
    ai: active ? { limitH: lim / 3600, usedH: Math.round(used / 36) / 100, leftH: Math.max(0, Math.round((lim - used) / 36) / 100) } : null,
    prices: { month: CUT.month.price, year: CUT.year.price },
  };
}

// ทดลองฟรี: ครั้งเดียวต่อบัญชี (คำสั่งเดียวแบบ atomic: กดซ้ำพร้อมกันได้สิทธิ์ครั้งเดียว) · คนที่เคยจ่ายแล้วไม่ได้ทดลอง
export async function cutTrial(env, u, now = Date.now()) {
  await ensure(env);
  const r = await env.DB.prepare(`INSERT INTO cut_subs (user_id,plan,until,trial_at,ai_used,ai_period,updated_at) VALUES (?1,'trial',?2,?3,0,'trial',?3)
    ON CONFLICT(user_id) DO NOTHING RETURNING until`).bind(u.id, now + CUT.trialDays * DAY, now).first();
  if (!r) return { error: 'บัญชีนี้ใช้สิทธิ์ทดลอง Kyber Cut ไปแล้ว', status: 409 };
  return { ok: true, until: r.until };
}

// ซื้อด้วย Wallet: ตัดเงินแบบ atomic แล้วต่ออายุ (ต่อจากวันหมดเดิมถ้ายังเป็นแพลนจ่ายเงินอยู่ · จากช่วงทดลอง = เริ่มวันนี้) · ล้ม = คืนเงิน
export async function cutBuy(env, u, kind, now = Date.now()) {
  const p = CUT[kind]; if (!p || !p.price) return { error: 'เลือกแพ็กเกจรายเดือนหรือรายปี', status: 400 };
  await ensure(env);
  const bal = (await env.DB.prepare('SELECT balance FROM users WHERE id=?').bind(u.id).first())?.balance || 0;
  const took = await env.DB.prepare('UPDATE users SET balance=ROUND(balance-?1,4) WHERE id=?2 AND balance>=?1 RETURNING balance').bind(p.price, u.id).first();
  if (!took) return { error: `ยอดเงินใน Wallet ไม่พอ (ต้องมี ฿${p.price.toLocaleString('en-US')})`, status: 402, need: Math.round((p.price - bal) * 100) / 100 };
  try {
    await env.DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, -p.price, took.balance, 'cut', p.label, now).run();
    const r = await env.DB.prepare(`INSERT INTO cut_subs (user_id,plan,until,ai_used,ai_period,updated_at) VALUES (?1,?2,?3,0,?4,?5)
      ON CONFLICT(user_id) DO UPDATE SET
        until = (CASE WHEN cut_subs.plan IN ('month','year') AND cut_subs.until > ?5 THEN cut_subs.until ELSE ?5 END) + ?6,
        ai_used = CASE WHEN cut_subs.plan IN ('month','year') AND cut_subs.ai_period = ?4 THEN cut_subs.ai_used ELSE 0 END,
        ai_period = ?4,
        plan = CASE WHEN cut_subs.plan = 'year' AND cut_subs.until > ?5 THEN 'year' ELSE ?2 END,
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
export async function cutAiCharge(env, uid, sec, now = Date.now()) {
  await ensure(env); sec = Math.max(0, Math.ceil(+sec || 0));
  const r = await env.DB.prepare(`UPDATE cut_subs SET
      ai_used = (CASE WHEN ai_period = (CASE WHEN plan='trial' THEN 'trial' ELSE ?3 END) THEN ai_used ELSE 0 END) + ?2,
      ai_period = CASE WHEN plan='trial' THEN 'trial' ELSE ?3 END, updated_at = ?4
    WHERE user_id=?1 AND until > ?4
      AND (CASE WHEN ai_period = (CASE WHEN plan='trial' THEN 'trial' ELSE ?3 END) THEN ai_used ELSE 0 END) + ?2 <= (CASE WHEN plan='trial' THEN ?5 ELSE ?6 END)
    RETURNING ai_used`).bind(uid, sec, period('month', now), now, CUT.trialAiSec, CUT.aiSec).first();
  return r ? { ok: true, used: r.ai_used } : { ok: false };
}

// คืนโควตา (ถอดเสียงไม่สำเร็จหลังหักไปแล้ว)
export async function cutAiRefund(env, uid, sec) { await ensure(env); await env.DB.prepare('UPDATE cut_subs SET ai_used=MAX(0, ai_used-?) WHERE user_id=?').bind(Math.max(0, Math.ceil(+sec || 0)), uid).run(); }

// ความยาวเสียง WAV (base64) เป็นวินาที จากหัวไฟล์ (byte rate ที่ตำแหน่ง 28) · หัวไฟล์ผิด = คิดแบบ 16kHz mono 16-bit
export function wavSeconds(b64) {
  const t = String(b64), bytes = Math.floor(t.length * 3 / 4) - (t.endsWith('==') ? 2 : t.endsWith('=') ? 1 : 0);
  let rate = 32000;
  try { const h = atob(String(b64).slice(0, 64)); const r = h.charCodeAt(28) | h.charCodeAt(29) << 8 | h.charCodeAt(30) << 16 | h.charCodeAt(31) << 24; if (h.slice(0, 4) === 'RIFF' && r > 1000 && r < 1e7) rate = r; } catch { /* ใช้ค่าเริ่มต้น */ }
  return Math.max(1, Math.ceil(Math.max(0, bytes - 44) / rate - 0.01));
}

// AI ตัดคลิป (ถอดเสียง /v1/transcribe) เมื่อเปิด Kyber Cut แล้ว: ต้องมีสิทธิ์ Kyber Cut และหักโควตาชั่วโมง AI แทนลิมิตแพลน
// คืน { sec } = หักแล้ว (ล้มให้เรียก cutAiRefund) · { error, status } = ใช้ไม่ได้ · null = ยังไม่เปิด Kyber Cut (ใช้ลิมิตแพลนแบบเดิม)
export async function cutTranscribeGate(env, k, audio) {
  if ((await getSetting(env, 'cut_on')) !== '1') return null;
  const sec = wavSeconds(audio), r = await cutAiCharge(env, k.id, sec);
  if (r.ok) return { sec };
  const s = await cutStatus(env, k);
  return s.active ? { error: `โควตา AI ของ Kyber Cut ${s.plan === 'trial' ? 'ช่วงทดลอง' : 'เดือนนี้'}เหลือ ${s.ai.leftH} ชม. ไม่พอสำหรับเสียงช่วงนี้`, status: 402 }
    : { error: 'AI ตัดคลิปเป็นส่วนหนึ่งของ Kyber Cut เริ่มทดลองฟรี 7 วันหรือซื้อได้ที่ ' + 'https://kyber.hypatir.dev/cut', status: 402 };
}

// panel ใน Premiere (API key ของแอปคอม): GET /v1/cut/status · POST /v1/cut/trial
export async function cutV1(req, env, k, path, out, fail) {
  if (!await cutOn(env, k)) return fail('ไม่พบ', 404, 'not_found_error');
  if (path === '/v1/cut/status' && req.method === 'GET') return out(await cutStatus(env, k));
  if (path === '/v1/cut/trial' && req.method === 'POST') { const r = await cutTrial(env, k); return r.error ? fail(r.error, r.status) : out(r); }
  return fail('ไม่พบ', 404, 'not_found_error');
}

// เว็บ (ล็อกอิน): GET /api/cut · POST /api/cut/trial · POST /api/cut/buy {plan:'month'|'year'}
export async function cutApi(req, env, u, path, M, { limited }) {
  if (!path.startsWith('/api/cut')) return null;
  if (!await cutOn(env, u)) return err('ไม่พบ', 404);
  if (path === '/api/cut' && M === 'GET') return json({ ...(await cutStatus(env, u)), balance: u.balance });
  if (path === '/api/cut/trial' && M === 'POST') { const r = await cutTrial(env, u); return r.error ? err(r.error, r.status) : json(r); }
  if (path === '/api/cut/buy' && M === 'POST') {
    if (await limited(env, 'cut:' + u.id, 10, 3600e3)) return err('ทำรายการบ่อยเกินไป ลองใหม่ภายหลัง', 429);
    const b = await req.json().catch(() => ({}));
    const r = await cutBuy(env, u, b.plan);
    return r.error ? err(r.error, r.status, r.need != null ? { need: r.need } : undefined) : json(r);
  }
  return err('ไม่พบ', 404);
}
