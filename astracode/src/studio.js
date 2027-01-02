// ---------- หน้าสร้างวิดีโอและรูป (/studio) กับแพลนของมัน ----------
// แพลนวิดีโอและรูปแยกจากแพลนแชต ถือคู่กันได้: ตาราง media_plans (ที่ขาย) กับ media_subs (ที่ลูกค้าถือ คนละใบต่อบัญชี)
// แพลนทีม (seat_max > 1): ราคาและลิมิตคิดต่อที่นั่ง ทุกคนใช้ลิมิตก้อนเดียวในใบของหัวหน้า · media_mates = ใครอยู่ทีมไหน (หัวหน้าไม่อยู่ในตารางนี้ แต่นับเป็นหนึ่งที่นั่ง)
// ลิมิต = ต้นทุนจริงของงานที่ทำต่อรอบ 30 วัน หักตอนสั่ง คืนตอนงานล้มเหลว · ลูกค้าเห็นเป็น % ไม่เห็นต้นทุน · ไม่มีรอบ 4 ชม./สัปดาห์
// ไม่มีแพลน (หรือเลือกเอง) = จ่ายจากเครดิตตามวินาที/รูป: ต้นทุน × studio_markup
// โมเดล ต้นทุน และชื่อรุ่นที่ส่งไปผู้ให้บริการอยู่ใน settings.studio_models (JSON) ห้ามเขียนลงโค้ดหรือเอกสาร
// settings.studio_on = '1' เปิดให้ทุกคน · ไม่ตั้ง = เห็นเฉพาะแอดมิน (ลองก่อนเปิดขาย)
// สั่งในแชตได้สองทาง: บอก AI (เครื่องมือ generate_video / generate_image, mediaTools) หรือช่องพิมพ์ของแชตในโหมดวิดีโอและรูป (POST /api/studio พร้อม chat: true)
import { BUSY_MSG, PERIOD, err, esc, json, limited, plainErr, rand, schemaOnce, walletBusy, walletIdle } from './core.js';
import { mediaPost, small, wallCheck, withFiles } from './mediawall.js';
import { blockedText, getSetting, getSettings, mail, mailBox, notify, sideErr, siteUrl, walletAdd } from './billing.js';
import { leftThb } from './supply.js';
import { sendPush } from './push.js';
import { ensureVideos, fileKey, refundVideo, vidMarker } from './video.js';
import { providers } from './provider.js';
import { showList } from './mediashow.js';
import { clipAdmin, clipFits, clipSwitch, clipsView, ensureClips, giveBackClip, takeClip, teamClips } from './teamclips.js';
import { b64 } from './projects.js';

const bad = (message, status = 400, more) => Object.assign(new Error(message), { status, more });
const r4 = x => Math.round(x * 1e4) / 1e4, r2 = x => Math.round(x * 100) / 100;

// ── ตาราง ──
const TABLES = [
  'CREATE TABLE IF NOT EXISTS media_plans (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, price REAL NOT NULL, cap REAL NOT NULL, jobs INTEGER NOT NULL DEFAULT 2, lead TEXT, featured INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, seat_min INTEGER NOT NULL DEFAULT 0, seat_max INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS media_subs (user_id INTEGER PRIMARY KEY, plan_id INTEGER NOT NULL, cap REAL NOT NULL, extra REAL NOT NULL DEFAULT 0, used REAL NOT NULL DEFAULT 0, starts_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, seats INTEGER NOT NULL DEFAULT 1, code TEXT, reminded_at INTEGER)',
  'CREATE TABLE IF NOT EXISTS media_mates (user_id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL, joined_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS media_mates_owner ON media_mates(owner_id)',
];
export const ensureStudio = env => schemaOnce(env, 'studio', TABLES.join(';'), async () => { await env.DB.batch(TABLES.map(q => env.DB.prepare(q))); });

// ── โมเดล ──
const num = (v, d) => (Number.isFinite(+v) && +v > 0 ? +v : d);
/** อ่านรายการโมเดลจากค่าตั้ง · แถวที่ไม่มีต้นทุนหรือชื่อรุ่นถูกข้าม (ขายโดยไม่รู้ต้นทุน = ขาดทุน) */
export function parseModels(raw) {
  let list; try { list = JSON.parse(raw || '[]'); } catch { list = []; }
  return (Array.isArray(list) ? list : []).map(m => {
    const res = Object.fromEntries(Object.entries(m?.res || {}).filter(([, c]) => num(c, 0)).map(([k, c]) => [k, +c]));
    if (!m?.id || !m.name || !Object.keys(res).length || !(m.up || m.ups)) return null;
    const image = m.kind === 'image';
    return { id: String(m.id), name: String(m.name), by: String(m.by || ''), kind: image ? 'image' : 'video', unit: image ? 'image' : m.unit === 'clip' ? 'clip' : 's', up: m.up || '', ups: m.ups || {}, res, base: res[m.base] ? m.base : Object.keys(res)[0],
      min: num(m.min, 4), max: num(m.max, 10), def: num(m.def, 8), ar: Array.isArray(m.ar) && m.ar.length ? m.ar.map(String) : ['16:9', '9:16', '1:1'], refs: Math.max(0, Math.floor(+m.refs || 0)), audios: Math.max(0, Math.floor(+m.audios || 0)), sound: !!m.sound, mins: Math.max(0, Math.round(+m.mins || 0)),
      th: String(m.th || ''), en: String(m.en || ''), like: m.like || null, send: m.send || {}, channel: m.channel || null, key: m.key || null, on: m.on !== false };
  }).filter(Boolean);
}
export const unitsOf = (m, seconds) => (m.unit === 's' ? seconds : 1);
/** ต้นทุนของงานหนึ่งชิ้น (บาท) */
export const costOf = (m, res, seconds) => r4(m.res[res] * unitsOf(m, seconds));
/** ราคาจากเครดิต: หน้าเว็บคิดสูตรเดียวกันจาก thb ต่อหน่วยที่เซิร์ฟเวอร์ส่งไป (ปัดขึ้นที่ 10 สตางค์) */
export const creditPrice = (unitThb, units) => Math.ceil(r4(unitThb * units) * 10 - 1e-6) / 10;

// แชตกับวิดีโอใช้เงินที่ผู้ให้บริการก้อนเดียวกัน: กัน ฿50 ไว้ให้แชต เหลือน้อยกว่านั้นพักรับงานและพักขายแพลน (ไม่ขายของที่ยังทำให้ไม่ได้)
const KEEP = 50, PAUSED = 'ตอนนี้พักรับงานวิดีโอและรูปชั่วคราว ยังไม่หักลิมิตหรือเครดิต ลองใหม่อีกครั้งภายหลัง';
export async function studioConf(env) {
  const s = await getSettings(env, ['studio_on', 'studio_models', 'studio_markup', 'studio_rpm', 'studio_jobs', 'studio_health', 'video_key_name', 'key_wallets', 'api2_guard']), left = s.api2_guard === '0' ? null : leftThb(s.key_wallets), paused = left != null && left < KEEP;
  const base = (await providers(env)).api, health = (() => { try { return JSON.parse(s.studio_health || '{}'); } catch { return {}; } })();
  const models = parseModels(s.studio_models).filter(m => m.on), keyName = s.video_key_name || 'VIDEO_KEY';
  // สถานะเก่ากว่า 30 นาทีไม่ใช้ (ผู้ให้บริการอาจกลับมาแล้ว)
  const fresh = Date.now() - (+health.at || 0) < 30 * 60e3, st = id => (fresh ? health.m?.[id] : null) || 'ok';
  for (const m of models) { const ids = [m.up, ...Object.values(m.ups)].filter(Boolean); m.state = paused || (ids.length && ids.every(i => st(i) === 'down')) ? 'down' : ids.some(i => st(i) !== 'ok') ? 'slow' : 'ok'; }
  return { on: s.studio_on === '1', left, paused, ready: !!(base && env[keyName] && env.SLIPS && models.length), base, keyName, models, markup: num(s.studio_markup, 1.7), rpm: num(s.studio_rpm, 9), jobs: num(s.studio_jobs, 2) };
}
export const canUse = (c, u) => c.on || u?.role === 'admin';
/** แชต, Code และ API ใช้โมเดลชุดนี้แทนระบบคลิปราคาเดียว: เปิดขายแล้ว หรือแอดมินลองก่อนเปิด */
export const inUse = (c, u) => c.on || (canUse(c, u) && c.ready);
const keyOf = (env, c, m) => env[m?.key || c.keyName];

// ── แพลนที่ลูกค้าถือ ──
const OWN = 's.user_id=?1', MATE = 's.seats>1 AND s.user_id=(SELECT owner_id FROM media_mates WHERE user_id=?1)';
/** ใบที่ยังใช้ได้ (ของตัวเอง หรือของหัวหน้าทีม) · เลย 30 วันแล้วเริ่มรอบใหม่ให้เอง · user_id ในผล = เจ้าของใบ */
async function readSub(env, uid, now, whose) {
  await ensureStudio(env); const DB = env.DB, get = () => DB.prepare(`SELECT s.*, p.name, p.jobs, p.price FROM media_subs s JOIN media_plans p ON p.id=s.plan_id WHERE ${whose} AND s.expires_at>?2`).bind(uid, now).first();
  let s = await get(); if (!s) return null;
  const k = Math.floor((now - s.starts_at) / PERIOD);
  if (k > 0) { // เงื่อนไข starts_at เดิม: สองคำขอพร้อมกันเริ่มรอบใหม่ได้ครั้งเดียว
    const start = s.starts_at + k * PERIOD;
    await DB.prepare('UPDATE media_subs SET starts_at=?, used=0, extra=0 WHERE user_id=? AND starts_at=?').bind(start, s.user_id, s.starts_at).run();
    s = await get(); if (!s) return null;
  }
  const limit = r4(s.cap + s.extra); return { ...s, limit, left: Math.max(0, r4(limit - s.used)), reset: Math.min(s.starts_at + PERIOD, s.expires_at) };
}
/** แพลนที่บัญชีนี้ใช้ได้ตอนนี้: ใบของตัวเองก่อน หมดแล้วค่อยใช้ของทีมที่อยู่ */
export const mediaSub = async (env, uid, now = Date.now()) => (await readSub(env, uid, now, OWN)) || readSub(env, uid, now, MATE);
/** จำนวนที่นั่งที่ซื้อได้จริงของแพลน · แพลนคนเดียว = 1 เสมอ */
export const seatsOf = (p, n) => (p.seat_max > 1 ? Math.min(p.seat_max, Math.max(p.seat_min, Math.floor(+n) || 0)) : 1);
export const mediaPrice = (p, seats) => r2(p.price * seats);
const newCode = () => rand(5).toUpperCase(), matesOf = async (env, uid) => (await env.DB.prepare('SELECT COUNT(*) n FROM media_mates WHERE owner_id=?').bind(uid).first()).n;
const subView = (s, uid) => s && ({ own: s.user_id === uid, id: s.plan_id, name: s.name, jobs: s.jobs, left_pct: s.limit > 0 ? Math.max(0, Math.min(100, r2(s.left / s.limit * 100))) : 0, reset: s.reset, until: s.expires_at, extra: s.extra > 0, seats: s.seats });

/** เปิด/ต่อ/เปลี่ยนแพลน หลังเงินเข้าแล้ว
 *  แพลนเดิม: ต่อวันไปอีก 30 วัน · ลิมิตรอบนี้เหลือไม่ถึง 2% = เริ่มรอบใหม่ทันที (กติกาเดียวกับแพลนแชต)
 *  เปลี่ยนแพลนหรือจำนวนที่นั่ง: เริ่มรอบใหม่ทันที ลิมิตที่เหลือของเดิม (รวมรอบที่จ่ายล่วงหน้าไว้) ยกมาใช้ในรอบแรก · รหัสเชิญของทีมคงเดิมเสมอ */
export async function grantMedia(env, uid, p, now = Date.now(), seats = 1) {
  const DB = env.DB, s = await readSub(env, uid, now, OWN), cap = r4(p.cap * seats), code = seats > 1 ? newCode() : null;
  if (!s) { await DB.prepare('INSERT INTO media_subs (user_id,plan_id,cap,extra,used,starts_at,expires_at,created_at,seats,code) VALUES (?1,?2,?3,0,0,?4,?5,?4,?6,?7) ON CONFLICT(user_id) DO UPDATE SET plan_id=excluded.plan_id, cap=excluded.cap, extra=0, used=0, starts_at=excluded.starts_at, expires_at=excluded.expires_at, seats=excluded.seats, code=COALESCE(media_subs.code,excluded.code)').bind(uid, p.id, cap, now, now + PERIOD, seats, code).run(); return { fresh: true, until: now + PERIOD }; }
  const ahead = Math.max(0, s.expires_at - (s.starts_at + PERIOD)); // เวลาที่จ่ายไว้หลังจบรอบนี้
  const same = s.plan_id === p.id && s.seats === seats;
  if (same && s.left >= s.limit * 0.02) { await DB.prepare('UPDATE media_subs SET expires_at=expires_at+?, cap=MAX(cap,?) WHERE user_id=?').bind(PERIOD, cap, uid).run(); return { fresh: false, until: s.expires_at + PERIOD }; }
  const until = now + PERIOD + (same ? ahead : 0);
  await DB.prepare('UPDATE media_subs SET plan_id=?1, extra=MAX(0, ROUND(cap+extra-used + ?2*cap, 4)), cap=?3, used=0, starts_at=?4, expires_at=?5, seats=?7, code=COALESCE(code,?8) WHERE user_id=?6').bind(p.id, same ? 0 : Math.round(ahead / PERIOD), cap, now, until, uid, seats, code).run();
  return { fresh: true, until };
}
export const mediaPlanById = async (env, id) => { await ensureStudio(env); return env.DB.prepare('SELECT * FROM media_plans WHERE id=? AND active=1').bind(+id || 0).first(); };
export async function mediaPlanNames(env, ids) { if (!ids.length) return new Map(); try { return new Map((await env.DB.prepare(`SELECT id,name FROM media_plans WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results.map(r => [r.id, r.name])); } catch { return new Map(); } }

/** ทีมที่มีสมาชิกอยู่แล้วซื้อที่นั่งน้อยกว่าจำนวนคนไม่ได้ (ไม่งั้นต้องตัดคนออกเอง ซึ่งหัวหน้าควรเป็นคนเลือก) */
export async function seatShort(env, uid, seats) { if (seats < 2) return ''; await ensureStudio(env); const n = 1 + await matesOf(env, uid); return n > seats ? `ทีมของคุณมี ${n} คน เลือกอย่างน้อย ${n} ที่นั่ง หรือนำสมาชิกออกก่อน` : ''; }
/** ซื้อด้วยเครดิต (ปุ่มจ่ายจากเครดิต และตอนสลิปผ่าน: เงินเข้าเครดิตก่อนแล้วซื้อทันที) · ล้ม = คืนเงิน · shown = ยอดที่หน้าจอบอกลูกค้า */
export async function buyMedia(env, u, id, from, n, shown) {
  const p = await mediaPlanById(env, id); if (!p) return { error: 'ไม่พบแพลนนี้ หรือปิดขายแล้ว', status: 404 };
  const DB = env.DB, now = Date.now(), seats = seatsOf(p, n), total = mediaPrice(p, seats), ref = 'แพลนวิดีโอ ' + p.name + (seats > 1 ? ` ${seats} ที่นั่ง` : '') + (from ? ' · ' + from : '');
  if (+shown > 0 && !same(+shown, total)) return { error: `ราคาเปลี่ยนเป็น ฿${total} แล้ว โหลดหน้านี้ใหม่ก่อนจ่าย`, status: 409 };
  const short = await seatShort(env, u.id, seats); if (short) return { error: short, status: 409 };
  const took = await DB.prepare(`UPDATE users SET balance=ROUND(balance-?1,4) WHERE id=?2 AND balance>=?1 AND ${walletIdle(u.id)} RETURNING balance`).bind(total, u.id).first();
  if (!took && await walletBusy(env, u.id)) return { error: BUSY_MSG, status: 409 };
  if (!took) { const bal = (await DB.prepare('SELECT balance FROM users WHERE id=?').bind(u.id).first())?.balance || 0; return { error: `เครดิตไม่พอ (ต้องมี ฿${total})`, status: 402, need: r2(total - bal) }; }
  let g;
  try {
    await DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, -total, took.balance, 'mediaplan', ref, now).run();
    g = await grantMedia(env, u.id, p, now, seats);
  } catch (e) {
    console.log('media plan', e.message);
    const back = await DB.prepare('UPDATE users SET balance=ROUND(balance+?,4) WHERE id=? RETURNING balance').bind(total, u.id).first();
    await DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, total, back?.balance ?? 0, 'refund', ref, Date.now()).run().catch(() => {});
    return { error: 'ทำรายการไม่สำเร็จ คืนเครดิตให้แล้ว ลองใหม่อีกครั้ง', status: 500 };
  }
  return { ok: true, balance: took.balance, name: p.name, seats, ...g };
}

// ── ทีม ──
const mask = e => String(e || '').replace(/^(.{2}).*(@.*)$/, '$1***$2');
/** ทีมที่บัญชีนี้เป็นหัวหน้าหรือสมาชิก · หัวหน้าเห็นอีเมลกับส่วนของลิมิตที่แต่ละคนใช้ในรอบนี้ ไม่เห็นคำสั่งและผลงาน */
async function teamView(env, u, sub, now = Date.now()) {
  const DB = env.DB;
  if (sub?.user_id === u.id && sub.seats > 1) {
    const rows = (await DB.prepare(`SELECT x.id, x.joined_at, us.email, (SELECT COALESCE(SUM(v.cost),0) FROM videos v WHERE v.user_id=x.id AND v.src='plan' AND v.round=?2 AND v.status<>'failed') used
      FROM (SELECT ?1 id, 0 joined_at UNION ALL SELECT user_id, joined_at FROM media_mates WHERE owner_id=?1) x JOIN users us ON us.id=x.id ORDER BY x.joined_at`).bind(u.id, sub.starts_at).all()).results;
    return { role: 'owner', seats: sub.seats, code: sub.code, members: rows.map(r => ({ id: r.id, email: r.email, you: r.id === u.id, pct: sub.limit > 0 ? r2(r.used / sub.limit * 100) : 0 })) };
  }
  const t = await DB.prepare('SELECT us.email, s.seats, s.expires_at FROM media_mates m JOIN media_subs s ON s.user_id=m.owner_id JOIN users us ON us.id=m.owner_id WHERE m.user_id=?').bind(u.id).first();
  return t ? { role: 'mate', owner: t.email, live: t.seats > 1 && t.expires_at > now, later: sub?.user_id === u.id } : null;
}
/** /api/studio/team/<join|leave|remove|code> */
async function teamApi(req, env, u, what) {
  const DB = env.DB, b = await req.json().catch(() => ({})), now = Date.now();
  if (what === 'leave') { await DB.prepare('DELETE FROM media_mates WHERE user_id=?').bind(u.id).run(); return json({ ok: true }); }
  if (what === 'remove') { const r = await DB.prepare('DELETE FROM media_mates WHERE user_id=? AND owner_id=?').bind(+b.id || 0, u.id).run(); return r.meta.changes ? json({ ok: true }) : err('ไม่พบสมาชิกคนนี้', 404); }
  if (what === 'code') { const r = await DB.prepare('UPDATE media_subs SET code=? WHERE user_id=? AND seats>1 RETURNING code').bind(newCode(), u.id).first(); return r ? json({ ok: true, code: r.code }) : err('บัญชีนี้ไม่มีแพลนทีม', 404); }
  if (await limited(env, 'mjoin:' + u.id, 20, 3600e3)) return err('ลองหลายครั้งเกินไป รอสักครู่', 429); // กันเดารหัสเชิญ
  const code = String(b.code || '').trim().toUpperCase().slice(0, 20), t = code && await DB.prepare('SELECT s.user_id, s.seats, p.name, us.email, 1+(SELECT COUNT(*) FROM media_mates m WHERE m.owner_id=s.user_id) n FROM media_subs s JOIN media_plans p ON p.id=s.plan_id JOIN users us ON us.id=s.user_id WHERE s.code=? AND s.seats>1 AND s.expires_at>?').bind(code, now).first();
  if (!t) return err('รหัสเชิญไม่ถูกต้อง หรือแพลนของทีมนี้หมดอายุแล้ว', 404);
  if (t.user_id === u.id) return err('นี่คือทีมของคุณเอง', 409);
  const at = await DB.prepare('SELECT m.owner_id, (s.seats>1 AND s.expires_at>?2) live FROM media_mates m LEFT JOIN media_subs s ON s.user_id=m.owner_id WHERE m.user_id=?1').bind(u.id, now).first();
  if (at?.owner_id === t.user_id) return json({ ok: true, already: true });
  if (at?.live) return err('คุณอยู่ในทีมอื่นแล้ว ออกจากทีมเดิมก่อน', 409);
  if (t.n >= t.seats) return err('ทีมนี้ที่นั่งเต็มแล้ว ให้หัวหน้าทีมเพิ่มที่นั่งก่อน', 409);
  if (b.look) return json({ owner: mask(t.email), name: t.name, seats: t.seats, members: t.n });
  // นับที่นั่งกับเพิ่มสมาชิกในคำสั่งเดียว: เข้าพร้อมกันหลายคนก็ไม่เกินจำนวนที่นั่ง
  const r = await DB.prepare('INSERT INTO media_mates (user_id,owner_id,joined_at) SELECT ?1,?2,?3 WHERE (SELECT COUNT(*) FROM media_mates WHERE owner_id=?2)+1<?4 ON CONFLICT(user_id) DO UPDATE SET owner_id=excluded.owner_id, joined_at=excluded.joined_at').bind(u.id, t.user_id, now, t.seats).run();
  return r.meta.changes ? json({ ok: true }) : err('ทีมนี้ที่นั่งเต็มแล้ว ให้หัวหน้าทีมเพิ่มที่นั่งก่อน', 409);
}
/** ลบบัญชี: แพลนของตัวเองและความเป็นสมาชิกทั้งสองทาง */
export async function dropStudio(env, uid) { await Promise.all([ensureStudio(env), ensureClips(env)]); await env.DB.batch(['DELETE FROM media_subs WHERE user_id=?', 'DELETE FROM media_mates WHERE ? IN (user_id, owner_id)', 'DELETE FROM team_clips WHERE user_id=?'].map(q => env.DB.prepare(q).bind(uid))); }

/** แอดมินคืนเงินของสลิปแพลนวิดีโอ: ตัดวันของแพลนที่ได้จากสลิปนี้ออก
 *  เงินของสลิปเข้าเครดิตแล้วถูกใช้ซื้อแพลนไปแล้ว ยอดเครดิตจึงไม่ต้องหัก · ถ้าวันนั้นเปิดแพลนไม่ได้ เงินยังอยู่ในเครดิต ต้องหักออกเมื่อโอนคืน */
export async function undoMedia(env, p, toCredit) {
  await ensureStudio(env); const ref = 'payment#' + p.id, now = Date.now();
  const bought = await env.DB.prepare("SELECT 1 FROM wallet_tx t WHERE t.user_id=?1 AND t.kind='mediaplan' AND substr(t.ref,-length(?2)-1)=' '||?2 AND NOT EXISTS (SELECT 1 FROM wallet_tx b WHERE b.user_id=?1 AND b.kind='refund' AND b.ref=t.ref)").bind(p.user_id, ref).first();
  if (bought) await env.DB.prepare('UPDATE media_subs SET expires_at=MAX(?1, expires_at-?2) WHERE user_id=?3 AND plan_id=?4 AND expires_at>?1').bind(now, PERIOD, p.user_id, p.plan_id).run();
  if (!!bought === toCredit) await walletAdd(env, p.user_id, toCredit ? p.amount : -p.amount, 'refund', ref);
}

// ── สั่งงาน ──
const PIC = /^(data:image\/(png|jpe?g|webp);base64,|https:\/\/)/, SND = /^(data:audio\/|https:\/\/)/;
const RUNNING = "status IN ('new','queued','processing') AND COALESCE(kind,'video')<>'model'";
const same = (a, b) => Math.abs(a - b) < 0.005;

/** เลือกโมเดล ขนาด และความยาวที่ใช้ได้จริงจากคำสั่ง · ใช้ทั้งตอนบอกราคาและตอนสั่ง ราคาที่บอกจึงตรงกับที่ตัดเสมอ */
function choose(c, a) {
  if (c.paused) throw bad(PAUSED, 503);
  const kind = a.kind === 'image' ? 'image' : 'video', m = a.model ? c.models.find(x => x.id === a.model) : c.models.find(x => x.kind === kind && x.state !== 'down');
  if (!m) throw bad('ไม่พบโมเดลนี้ หรือปิดใช้แล้ว', 404);
  if (m.state === 'down') { const alt = c.models.find(x => x.id === m.like && x.state !== 'down'); throw bad(`${m.name} หยุดให้บริการชั่วคราว${alt ? ` ลองใช้ ${alt.name}` : ''}`, 503, { alt: alt?.id }); }
  return { m, res: m.res[a.res] ? a.res : m.base, aspect: m.ar.includes(a.aspect) ? a.aspect : m.ar[0], seconds: m.kind === 'image' ? null : Math.min(m.max, Math.max(m.min, Math.round(+a.seconds || m.def))) };
}
function bill(c, sub, { m, res, seconds }, pay) {
  const cost = costOf(m, res, seconds), price = creditPrice(m.res[res] * c.markup, unitsOf(m, seconds)), plan = !!sub && pay !== 'credit' && pay !== 'gift';
  return { cost, price, plan, pct: plan ? r2(cost / sub.limit * 100) : null };
}
/** ราคาของงานก่อนสั่ง (ให้ AI ในแชตบอกผู้ใช้ก่อนงานแพง) */
export async function quoteMedia(env, u, a) {
  await ensureStudio(env); const c = await studioConf(env); if (!canUse(c, u)) throw bad('ยังไม่เปิดให้ใช้', 503); if (!c.ready) throw bad('ระบบสร้างวิดีโอและรูปยังไม่พร้อม', 503);
  const q = choose(c, a), [sub, clips] = await Promise.all([mediaSub(env, u.id), teamClips(env, u.id)]), gift = a.pay !== 'credit' && a.pay !== 'plan' && clipFits(clips, q), b = bill(c, sub, q, gift ? 'gift' : a.pay);
  return { name: q.m.name, kind: q.m.kind, res: q.res, aspect: q.aspect, seconds: q.seconds, mins: q.m.mins, plan: b.plan, pct: b.pct, price: gift ? 0 : b.price, gift, clips: clips?.left > 0 ? clipsView(clips) : null }; // clips = คลิปแถมของทีมที่ยังเหลือ แม้งานนี้ใช้ไม่ได้
}

/** @param {{ model?: string, kind?: string, prompt: string, seconds?: number, res?: string, aspect?: string, images?: string[], audios?: string[], pay?: 'plan'|'credit'|'gift', price?: number, chat_id?: number, said?: string[], door?: string }} a */
export async function makeMedia(env, u, a) {
  await Promise.all([ensureVideos(env), ensureStudio(env)]); const c = await studioConf(env), DB = env.DB;
  if (!canUse(c, u)) throw bad('ยังไม่เปิดให้ใช้', 503); if (!c.ready) throw bad('ระบบสร้างวิดีโอและรูปยังไม่พร้อม', 503);
  const { m, res, aspect, seconds } = choose(c, a);
  const prompt = String(a.prompt || '').trim().slice(0, 4000); if (prompt.length < 5) throw bad('อธิบายสิ่งที่อยากได้ก่อน');
  if (await blockedText(env, prompt)) throw bad('ข้อความนี้มีคำที่ใช้ไม่ได้ แก้แล้วลองใหม่');
  const images = (Array.isArray(a.images) ? a.images : []).filter(x => typeof x === 'string' && PIC.test(x)), audios = (Array.isArray(a.audios) ? a.audios : []).filter(x => typeof x === 'string' && SND.test(x));
  if (images.length > m.refs) throw bad(m.refs ? `${m.name} ใส่รูปตัวอย่างได้ไม่เกิน ${m.refs} รูป` : `${m.name} ใส่รูปตัวอย่างไม่ได้`);
  if (await limited(env, 'studio:' + u.id, 120, 3600e3)) throw bad('สั่งงานถี่เกินไป รอสักครู่แล้วลองใหม่', 429);

  // คลิปแถมของทีมใช้ก่อนเมื่องานตรงเงื่อนไข · หน้าเว็บบอกว่าใช้คลิปแถมแต่คนในทีมเพิ่งใช้ไปหมด = ไม่ไปตัดเครดิตแทนเอง
  const [sub, clips] = await Promise.all([mediaSub(env, u.id), a.pay === 'credit' || a.pay === 'plan' ? null : teamClips(env, u.id)]), gift = clipFits(clips, { m, res, seconds }), noGift = () => bad('คลิปแถมของทีมหมดแล้ว งานนี้ยังไม่ถูกส่งและยังไม่ตัดเงิน', 402, { limit: true });
  if (a.pay === 'gift' && !gift) throw noGift();
  const { cost, price, plan, pct } = bill(c, sub, { m, res, seconds }, gift ? 'gift' : a.pay);
  if (!plan && !gift && a.price != null && !same(+a.price, price)) throw bad(`ราคาเปลี่ยนเป็น ฿${price} แล้ว กดสร้างอีกครั้งเพื่อยืนยัน`, 409, { price });
  if (plan && sub.left < cost) throw bad('ลิมิตแพลนวิดีโอเหลือไม่พอสำหรับงานนี้', 402, { limit: true });
  // งานที่กำลังทำยังไม่ถูกหักที่ผู้ให้บริการ (เขาคิดเงินตอนเสร็จ) จึงต้องหักออกเอง
  if (c.left != null && c.left - KEEP - ((await DB.prepare(`SELECT SUM(cost) n FROM videos WHERE src IS NOT NULL AND ${RUNNING}`).first())?.n || 0) < cost) throw bad('ตอนนี้ยังรับงานขนาดนี้ไม่ได้ ยังไม่หักลิมิตหรือเครดิต ลองงานที่สั้นลง หรือลองใหม่ภายหลัง', 503);
  const pass = await wallCheck(env, u, { prompt, refs: images, sounds: audios, said: a.said || [], door: a.door || 'studio', kind: m.kind }); // กำแพงกันสื่อ 18+: ไม่ผ่าน = หยุดก่อนตัดเงิน
  const jobs = sub ? sub.jobs : c.jobs, now = Date.now();
  // จองคิวก่อนตัดเงิน: นับงานที่ค้างกับเพิ่มแถวในคำสั่งเดียว กดรัวพร้อมกันก็ไม่เกินจำนวนของแพลน
  const v = await DB.prepare(`INSERT INTO videos (user_id,prompt,aspect,status,charged,cost,created_at,updated_at,chat_id,duration,model,kind,res,src,round,spec)
    SELECT ?1,?2,?3,'new',0,?4,?5,?5,?6,?7,?8,?9,?10,?11,?12,?13 WHERE (SELECT COUNT(*) FROM videos WHERE user_id=?1 AND ${RUNNING})<?14 RETURNING *`)
    .bind(u.id, prompt, aspect, cost, now, a.chat_id || null, seconds, m.id, m.kind, res, gift ? 'gift' : plan ? 'plan' : 'credit', plan ? sub.starts_at : null, JSON.stringify({ n: m.name, k: m.key || undefined, o: gift ? clips.user_id : plan && sub.user_id !== u.id ? sub.user_id : undefined, refs: images.length, w: m.mins || undefined, pct: pct ?? undefined }), jobs).first();
  if (!v) throw bad(`ทำพร้อมกันได้ ${jobs} งาน รอให้งานที่ค้างเสร็จก่อน`, 429, { busy: true });
  // ตัดเงินกับเปลี่ยนสถานะในทรานแซกชันเดียว: งานที่ยังไม่ได้ตัดเงินไม่มีวันถูกส่งออกไป
  let paid;
  if (gift) [paid] = await DB.batch([takeClip(env, clips, now), DB.prepare("UPDATE videos SET status='queued' WHERE id=? AND status='new' AND changes()=1").bind(v.id)]);
  else if (plan) [paid] = await DB.batch([
    DB.prepare('UPDATE media_subs SET used=ROUND(used+?1,4) WHERE user_id=?2 AND starts_at=?3 AND used+?1<=cap+extra+0.0001 RETURNING used').bind(cost, sub.user_id, sub.starts_at),
    DB.prepare("UPDATE videos SET status='queued' WHERE id=? AND status='new' AND changes()=1").bind(v.id)]);
  else [paid] = await DB.batch([
    DB.prepare('UPDATE users SET balance=ROUND(balance-?1,4) WHERE id=?2 AND balance>=?1 RETURNING balance').bind(price, u.id),
    DB.prepare("UPDATE videos SET status='queued', charged=? WHERE id=? AND status='new' AND changes()=1").bind(price, v.id),
    DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) SELECT ?1,?2,balance,?3,?4,?5 FROM users WHERE id=?1 AND changes()=1').bind(u.id, -price, m.kind, (m.kind === 'image' ? 'สร้างรูป #' : 'สร้างวิดีโอ #') + v.id, now)]);
  if (!paid.results.length) {
    await DB.prepare("DELETE FROM videos WHERE id=? AND status='new'").bind(v.id).run();
    throw gift ? noGift() : plan ? bad('ลิมิตแพลนวิดีโอเหลือไม่พอสำหรับงานนี้', 402, { limit: true }) : bad(`เครดิตไม่พอ (งานนี้ ฿${price})`, 402, { price });
  }
  Object.assign(v, { status: 'queued', charged: plan || gift ? 0 : price });
  const body = bodyOf(m, { prompt, aspect, seconds, res, images: [...pass.refs], audios: [...pass.sounds] });
  await send(env, c, v, m, body, pass);
  const after = (await DB.prepare('SELECT status,error FROM videos WHERE id=?').bind(v.id).first()) || {};
  if (after.status === 'failed') throw bad(`เริ่มงานไม่สำเร็จ (${gift ? 'คืนคลิปแถมแล้ว' : plan ? 'คืนลิมิตแล้ว' : 'คืนเงินแล้ว'}): ${after.error || ''}`, 502);
  return { id: v.id, kind: m.kind, name: m.name, seconds, res, aspect, mins: m.mins, plan, price: plan || gift ? 0 : price, pct, clips_left: gift ? paid.results[0].left_n : undefined, left_pct: plan ? Math.max(0, r2((sub.limit - paid.results[0].used) / sub.limit * 100)) : null, balance: plan || gift ? undefined : paid.results[0].balance };
}
/** คำสั่งที่ส่งผู้ให้บริการ · ชื่อช่องของรูปอ้างอิงต่างกันตามรุ่น จึงตั้งได้ใน send · send.res = ช่องที่ต้องเพิ่มเมื่อเลือกความละเอียดนั้น (บางรุ่นใช้ชื่อรุ่นเดียวทุกความละเอียด) */
export function bodyOf(m, { prompt, aspect, seconds, res, images = [], audios = [] }) {
  const model = m.ups[res] || m.up, pic = m.send.images || 'images', snd = m.send.audios || 'audios', chan = m.channel ? { channel_slug: m.channel } : {};
  const more = { ...(images.length ? { [pic]: images } : {}), ...(audios.length && m.audios ? { [snd]: audios.slice(0, m.audios) } : {}), ...(m.send.extra || {}), ...(m.send.res?.[res] || {}) };
  if (m.kind === 'image') return { path: images.length ? '/v1/images/edits' : '/v1/images/generations', body: { ...chan, async: true, model, prompt, n: 1, size: aspect, response_format: 'url', ...more } };
  return { path: '/v1/videos', body: Object.fromEntries(Object.entries({ ...chan, model, prompt, duration: seconds, aspect_ratio: aspect, resolution: res, ...more }).filter(([, v]) => v !== null)) }; // ช่องที่ตั้งเป็น null ใน send = รุ่นนั้นไม่รับช่องนี้ ไม่ต้องส่ง
}
const reqKey = v => fileKey(v).replace(/\.\w+$/, '.req');
const LATER = s => s === 429 || s === 408 || s >= 500; // ผู้ให้บริการแน่นหรือสะดุด: เก็บไว้ในคิวแล้วส่งใหม่
/** ส่งงานหนึ่งชิ้น · เต็มโควตาต่อนาทีหรือผู้ให้บริการแน่น = เก็บคำสั่งไว้ใน R2 ให้คิวส่งต่อ · ถูกปฏิเสธ = คืนเงิน */
async function send(env, c, v, m, q, pass) { // pass = บัตรผ่านกำแพง · ไม่มี = งานที่รอในคิว ต้องตรวจใหม่ก่อนส่ง (บัตรเก็บข้ามคำขอไม่ได้)
  const DB = env.DB, first = !!pass, keep = () => (first ? env.SLIPS.put(reqKey(v), JSON.stringify(q)) : null), drop = () => (first ? null : env.SLIPS.delete(reqKey(v)).catch(() => {}));
  if (await limited(env, `studio-rpm:${m.key || c.keyName}`, c.rpm, 60e3)) { await keep(); return; }
  if (!pass) { const L = k => [].concat(q.body[k] || []).filter(x => typeof x === 'string');
    try { pass = await wallCheck(env, { id: v.user_id }, { prompt: q.body.prompt, refs: L(m.send.images || 'images'), sounds: L(m.send.audios || 'audios'), door: 'studio', kind: m.kind }); }
    catch (e) { if (e.wall === 'dead') return; await refundVideo(env, v, e.message); await drop(); return; } } // ตัวตรวจไม่ตอบ = รอรอบหน้า
  let r, d = {};
  try { r = await mediaPost(env, pass, c.base + q.path, { ...withFiles(q.path, q.body), headers: { authorization: 'Bearer ' + keyOf(env, c, m) }, timeout: 90e3 }); d = await r.json().catch(() => ({})); }
  catch (e) { await sideErr(env, null, 'video', e); await refundVideo(env, v, plainErr(e)); await drop(); return; } // ไม่รู้ว่าผู้ให้บริการรับงานไปหรือยัง: ไม่ส่งซ้ำ
  if (r.ok && d.id) { await DB.prepare("UPDATE videos SET upstream_id=?, status='processing', updated_at=? WHERE id=? AND status='queued'").bind(String(d.id), Date.now(), v.id).run(); await drop(); return; }
  const why = `${r.status}: ${String(d.error?.message || d.error || d.message || d.code || 'request failed').slice(0, 200)}`; await sideErr(env, null, 'video', why);
  if (LATER(r.status) && Date.now() - v.created_at < 15 * 60e3) { await keep(); return; }
  await refundVideo(env, v, plainErr(why)); await drop();
}
/** งานที่ยังไม่ได้ส่ง (เรียกจากตัวจับเวลาและตอนลูกค้าเปิดหน้า) · จองด้วย checked_at กันสองที่ส่งพร้อมกัน */
export async function resumeMedia(env, v) {
  const now = Date.now(), DB = env.DB, take = await DB.prepare("UPDATE videos SET checked_at=?1 WHERE id=?2 AND status='queued' AND upstream_id IS NULL AND COALESCE(checked_at,0)<?1-8000 RETURNING id").bind(now, v.id).first(); if (!take) return v;
  const c = await studioConf(env), m = c.models.find(x => x.id === v.model), o = await env.SLIPS?.get(reqKey(v)), old = now - v.created_at;
  const q = o && JSON.parse(await new Response(o.body).text());
  if (q && m && c.ready && old < 30 * 60e3) await send(env, c, v, m, q, false);
  else if (old > (q ? 0 : 3 * 60e3)) { await refundVideo(env, v, 'คิวเต็มนานเกินไป'); await env.SLIPS?.delete(reqKey(v)).catch(() => {}); } // ไม่มีคำสั่งเก็บไว้ = Worker ดับระหว่างส่ง
  return (await DB.prepare('SELECT * FROM videos WHERE id=?').bind(v.id).first()) || v;
}
/** คืนคลิปแถมหรือลิมิตของงานที่ล้มเหลว · รอบเปลี่ยนไปแล้ว = ใส่เป็นส่วนเพิ่มของรอบปัจจุบัน · งานของสมาชิกทีมคืนเข้าใบของหัวหน้า (spec.o) */
export async function refundLimit(env, v) {
  if (v.src === 'gift') return giveBackClip(env, v);
  let owner = v.user_id; try { owner = JSON.parse(v.spec || '{}').o || owner; } catch { /* แถวเก่าไม่มี spec */ }
  await env.DB.prepare('UPDATE media_subs SET used=CASE WHEN starts_at=?1 THEN MAX(0,ROUND(used-?2,4)) ELSE used END, extra=CASE WHEN starts_at>?1 THEN ROUND(extra+?2,4) ELSE extra END WHERE user_id=?3').bind(v.round, v.cost, owner).run();
}
/** แถวที่จองไว้แต่ไม่ได้ตัดเงิน (Worker ดับกลางทาง) */
export const sweepNew = env => env.DB.prepare("DELETE FROM videos WHERE status='new' AND created_at<?").bind(Date.now() - 5 * 60e3).run();

// ── สถานะโมเดลจากผู้ให้บริการ (ทุก 5 นาทีเมื่อเปิดขาย) ──
export const stateOf = p => (/^(closed|disabled|down|outage|offline|maintenance|major)/i.test(p?.status || '') || p?.health?.verdict === 'bad' ? 'down' : p?.status && p.status !== 'operational' ? 'slow' : 'ok');
export async function cronStudio(env) {
  if ((await getSetting(env, 'studio_on')) !== '1') return;
  await sweepNew(env).catch(() => {});
  const c = await studioConf(env); if (c.paused && !await limited(env, 'studio:paused', 1, 6 * 3600e3)) await notify(env, `🎬 พักรับงานวิดีโอและรูป และพักขายแพลนวิดีโอ: เครดิตที่ผู้ให้บริการเหลือราว ฿${Math.round(c.left)} (กัน ฿${KEEP} ไว้ให้แชต) · เติมแล้วเปิดเองภายใน 5 นาที`).catch(() => {});
  const site = (await providers(env)).studio; if (!site) return; const m = {};
  for (const kind of ['video', 'image']) { const d = await fetch(`${site}/api/gen-preview?view=health&kind=${kind}`, { signal: AbortSignal.timeout(15e3) }).then(r => (r.ok ? r.json() : null)).catch(() => null); for (const p of d?.pairs || []) if (p?.model) { const s = stateOf(p); if (m[p.model] !== 'ok') m[p.model] = s; } } // หลายช่องทางขายรุ่นเดียวกัน: ช่องเดียวใช้ได้ = ใช้ได้
  if (Object.keys(m).length) await env.DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('studio_health',?)").bind(JSON.stringify({ at: Date.now(), m })).run();
}

/** เตือนก่อนแพลนหมด 3 วัน ครั้งเดียวต่อรอบ (แพลนชุดนี้ไม่ต่ออัตโนมัติ) · บอกจำนวนคนในทีมที่จะใช้ไม่ได้ */
export async function remindStudio(env, now = Date.now()) {
  if ((await getSetting(env, 'studio_on')) !== '1') return 0; await ensureStudio(env);
  const rows = (await env.DB.prepare('SELECT s.user_id,s.plan_id,s.seats,s.expires_at,p.name,p.active,u.email,(SELECT COUNT(*) FROM media_mates m WHERE m.owner_id=s.user_id) mates FROM media_subs s JOIN media_plans p ON p.id=s.plan_id JOIN users u ON u.id=s.user_id WHERE u.banned=0 AND s.expires_at BETWEEN ?1 AND ?2 AND COALESCE(s.reminded_at,0)<>s.expires_at LIMIT 50').bind(now, now + 3 * 864e5).all()).results;
  for (const r of rows) {
    await env.DB.prepare('UPDATE media_subs SET reminded_at=expires_at WHERE user_id=?').bind(r.user_id).run();
    const day = new Date(r.expires_at).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'long', year: 'numeric' }), to = r.active ? `/plans?media=${r.plan_id}${r.seats > 1 ? '&seats=' + r.seats : ''}` : '/studio?plans=1', crew = r.seats > 1 && r.mates ? ` คนในทีมอีก ${r.mates} คนใช้ลิมิตเดียวกันนี้` : '';
    await mail(env, r.email, `Kyber: แพลนวิดีโอ ${r.name} หมด ${day}`, mailBox('แพลนวิดีโอและรูปใกล้หมด', `${esc(r.name)} ใช้ได้ถึง ${day}${crew}<br><br>ต่ออายุก่อนหมดได้ วันจะต่อจากเดิม แพลนนี้ไม่ตัดเงินเองเมื่อครบรอบ`, 'ต่ออายุ', siteUrl(env) + to)).catch(() => {});
    await sendPush(env, r.user_id, { title: `แพลนวิดีโอ ${r.name} หมด ${day}`, body: 'ต่ออายุก่อนหมดได้ วันจะต่อจากเดิม', url: to }).catch(() => {});
  }
  return rows.length;
}

// ── สั่งจากช่องพิมพ์ของแชต ──
// ไม่เรียกโมเดลแชต จึงไม่กินลิมิตแชต: เก็บคำสั่งกับการ์ดผลงานไว้ในแชตนั้น AI เห็นในประวัติและทำต่อจากรูปที่ได้ได้
async function chatOf(env, u, id) {
  if (!id) return null; const c = await env.DB.prepare('SELECT id FROM chats WHERE id=? AND user_id=? AND deleted_at IS NULL AND project_id IS NULL').bind(+id || 0, u.id).first();
  if (!c) throw bad('ไม่พบแชตนี้', 404); return c.id;
}
const saidIn = async (env, cid) => (cid ? (await env.DB.prepare("SELECT content FROM messages WHERE chat_id=? AND role='user' ORDER BY id DESC LIMIT 2").bind(cid).all()).results.reverse().map(x => String(x.content || '').slice(0, 600)) : []);
async function keepInChat(env, u, cid, b, r) {
  const DB = env.DB, now = Date.now(), pics = (Array.isArray(b.images) ? b.images : []).filter(x => typeof x === 'string' && x.startsWith('data:image/')), { putImage } = await import('./ai.js');
  const kept = await Promise.all(pics.map(d => putImage(env, u.id, d.slice(5, d.indexOf(';')), d.slice(d.indexOf(',') + 1)).catch(() => null))), prompt = String(b.prompt).trim().slice(0, 4000);
  const said = (r.kind === 'image' ? '🎨 ' : '🎬 ') + prompt + (kept.every(Boolean) ? kept.map(src => `\n\n![รูปที่แนบ](${src})`).join('') : `\n\n[แนบรูป ${pics.length} รูป]`);
  if (!cid) cid = (await DB.prepare('INSERT INTO chats (user_id,title,created_at,folder_id) VALUES (?1,?2,?3,(SELECT id FROM folders WHERE id=?4 AND (user_id=?1 OR (team_id IS NOT NULL AND team_id=(SELECT team_id FROM team_members WHERE user_id=?1))))) RETURNING id').bind(u.id, prompt.slice(0, 40), now, +b.folder_id || null).first()).id;
  const add = (role, text) => DB.prepare('INSERT INTO messages (chat_id,role,content,created_at) VALUES (?,?,?,?) RETURNING id').bind(cid, role, text, now), [a, z] = await DB.batch([add('user', said), add('assistant', vidMarker(r.id).trim()), DB.prepare('UPDATE videos SET chat_id=? WHERE id=?').bind(cid, r.id)]);
  return { chat_id: cid, said: a.results[0].id, mid: z.results[0].id };
}
/** รูปของผู้ใช้เองที่ AI อ้างถึง: เลขงาน (12 หรือ #12) หรือที่อยู่ /api/img/… ในแชต → ไฟล์จริง */
export async function ownPictures(env, uid, list) {
  const out = [];
  for (const x of [].concat(list || []).slice(0, 9)) {
    const s = String(x).slice(0, 120), p = /\/api\/img\/(\d+)\/([\w-]+)\.(png|jpg)/.exec(s), id = p ? 0 : +(/\d+/.exec(s)?.[0] || 0); let d = null;
    if (p && +p[1] === uid) d = await import('./ai.js').then(A => A.loadImage(env, uid, p[2], p[3]));
    else if (id) { const v = await env.DB.prepare("SELECT * FROM videos WHERE id=? AND user_id=? AND kind='image' AND status='done' AND COALESCE(adult,0)=0").bind(id, uid).first(), o = v && await env.SLIPS.get(fileKey(v)); if (o) d = `data:${v.mime || 'image/png'};base64,${b64(await new Response(o.body).arrayBuffer())}`; }
    if (!d) throw bad(`ไม่พบรูป ${s} หรือรูปยังทำไม่เสร็จ`, 404); out.push(d.length > 4e6 ? await small(env, d, 2048) : d);
  }
  return out;
}

// ── เครื่องมือของ AI ในแชต ──
// ข้อความนี้อยู่ต้นบทสนทนาทุกข้อความ: ใส่ได้เฉพาะค่าที่นาน ๆ เปลี่ยน (ไม่ใส่ยอดเงิน ลิมิตที่เหลือ หรือสถานะโมเดล) ไม่งั้น cache หาย
const ASK_THB = 20, ASK_PCT = 10;
/** งานที่ต้องบอกราคาก่อน: เกิน ฿20 จากเครดิต หรือเกิน 10% ของลิมิตแพลน */
export const bigJob = q => (q.plan ? q.pct > ASK_PCT : q.price > ASK_THB);
/** คำตอบก่อนหน้าบอกราคาของงานนี้ไว้แล้วหรือยัง (ตัวเลขตรงกันในระยะปัดเศษ) */
export const saidPrice = (text, q) => { const n = q.plan ? q.pct : q.price; return (String(text || '').replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) || []).some(x => Math.abs(+x - n) <= Math.max(.5, n * .02)); };
const modelLine = (m, c) => `${m.id}: ${m.name}${m.kind === 'video' ? `, ${m.min === m.max ? m.max : m.min + '-' + m.max} s` : ''}, ${Object.entries(m.res).map(([k, b]) => `${k} ฿${creditPrice(b * c.markup, 1)}`).join(' ')} per ${{ s: 'second', clip: 'clip', image: 'picture' }[m.unit]}${m.refs ? `, up to ${m.refs} reference pictures` : ', no reference pictures'}${m.sound ? ', with sound' : ''}`;
/** @returns {{ video: string[], image: string[], text: (kind: 'video'|'image') => string, pick: (kind: 'video'|'image') => object } | null} */
export async function mediaTools(env, u) {
  const c = await studioConf(env); if (!inUse(c, u)) return null; if (!c.ready) return { video: [], image: [] };
  const of = k => c.models.filter(m => m.kind === k), all = (k, f) => [...new Set(of(k).flatMap(f))];
  return { video: of('video').map(m => m.id), image: of('image').map(m => m.id), text: k => of(k).map(m => '- ' + modelLine(m, c)).join('\n'),
    pick: k => ({ model: { type: 'string', enum: of(k).map(m => m.id) }, resolution: { type: 'string', enum: all(k, m => Object.keys(m.res)) }, aspect: { type: 'string', enum: all(k, m => m.ar) },
      pictures: { type: 'array', items: { type: 'string' }, description: 'Pictures made or attached earlier in this chat to use as references: the number of the job ("12") or the /api/img/... address' }, use_attached_images: { type: 'boolean', description: 'Use the pictures the user attached (this message, or the latest ones in this chat) as references' },
      confirmed: { type: 'boolean', description: 'true only after the user has said yes to the price the tool gave you' } }) };
}

// ── API ของหน้าเว็บ ──
const modelView = (m, c, sub) => ({ id: m.id, name: m.name, by: m.by, kind: m.kind, unit: m.unit, min: m.min, max: m.max, def: Math.min(m.max, Math.max(m.min, m.def)), ar: m.ar, refs: m.refs, sound: m.sound, mins: m.mins, th: m.th, en: m.en, like: m.like, state: m.state, base: m.base,
  res: Object.entries(m.res).map(([k, b]) => ({ k, thb: r4(b * c.markup), pct: sub?.limit > 0 ? Math.round(b / sub.limit * 1e6) / 1e4 : null })) });
/** แพลนบอกเป็นจำนวนที่ทำได้ของโมเดลอ้างอิง (คลิปหนึ่งตัว รูปหนึ่งตัว) คิดจากต้นทุนเดียวกับที่หักจริง */
export function planView(p, models) {
  const film = models.filter(m => m.kind === 'video'), v = [...film.filter(m => m.unit === 's'), ...film.filter(m => m.unit !== 's')], i = models.filter(m => m.kind === 'image'), secs = m => Math.floor(p.cap / m.res[m.base]);
  return { id: p.id, name: p.name, price: p.price, jobs: p.jobs, lead: p.lead || '', featured: !!p.featured, seats: p.seat_max > 1 ? [p.seat_min, p.seat_max] : null, video: v.map(m => ({ id: m.id, name: m.name, res: m.base, n: secs(m) })), image: i.flatMap(m => Object.entries(m.res).map(([k, b]) => ({ id: m.id, name: m.name, res: k, n: Math.floor(p.cap / b) }))) };
}
/** หน้าแพลนของคนที่ยังไม่ล็อกอิน: ชื่อ ราคา และจำนวนที่ทำได้ ไม่มีต้นทุน */
export async function publicPlans(env) {
  const c = await studioConf(env); if (!c.on) return { on: false, plans: [], models: [], shows: [] }; await ensureStudio(env);
  const [rows, shows] = await Promise.all([env.DB.prepare('SELECT * FROM media_plans WHERE active=1 ORDER BY sort,id').all().then(r => r.results), showList(env)]);
  return { on: true, paused: c.paused, shows, plans: rows.map(p => planView(p, c.models)), models: c.models.map(m => modelView(m, c, null)) };
}
export async function studioApi(req, env, u, path, M) {
  if (!path.startsWith('/api/studio')) return null;
  const c = await studioConf(env); if (!canUse(c, u)) return err('ยังไม่เปิดให้ใช้', 404);
  await Promise.all([ensureVideos(env), ensureStudio(env)]); const DB = env.DB;
  if (path === '/api/studio' && M === 'GET') {
    const sub = await mediaSub(env, u.id), [clips, team, shows, plans, run] = await Promise.all([teamClips(env, u.id), teamView(env, u, sub), showList(env), DB.prepare(`SELECT * FROM media_plans WHERE active=1${c.on ? '' : ' OR 1=1'} ORDER BY sort,id`).all().then(r => r.results), DB.prepare(`SELECT COUNT(*) n FROM videos WHERE user_id=? AND ${RUNNING}`).bind(u.id).first().then(r => r.n)]);
    return json({ on: c.on, ready: c.ready, paused: c.paused, balance: r2(u.balance || 0), plan: subView(sub, u.id), clips: clipsView(clips), team, jobs: sub ? sub.jobs : c.jobs, running: run, shows, models: c.models.map(m => modelView(m, c, sub)), plans: plans.map(p => planView(p, c.models)) });
  }
  if (path === '/api/studio' && M === 'POST') {
    const b = await req.json().catch(() => ({}));
    try { const cid = b.chat ? await chatOf(env, u, b.chat_id) : null, r = await makeMedia(env, u, { ...b, chat_id: cid, ...(b.chat ? { said: await saidIn(env, cid), door: 'chat' } : { said: [], door: 'studio' }) }); return json(b.chat ? { ...r, ...(await keepInChat(env, u, cid, b, r)) } : r); } catch (x) { if (!x.status) console.log('studio', x.message); return json({ error: x.status ? x.message : 'ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง', ...(x.more || {}) }, x.status || 500); }
  }
  const m = path.match(/^\/api\/studio\/plans\/(\d+)\/buy$/);
  if (m && M === 'POST') {
    if (c.paused) return err('ตอนนี้พักขายแพลนวิดีโอชั่วคราว ยังไม่ได้ตัดเครดิต ลองใหม่อีกครั้งภายหลัง', 503);
    if (await limited(env, 'mplan:' + u.id, 10, 3600e3)) return err('ซื้อบ่อยเกินไป ลองใหม่ภายหลัง', 429);
    const b = await req.json().catch(() => ({})), r = await buyMedia(env, u, +m[1], '', b.seats, b.shown); return r.error ? json({ error: r.error, need: r.need }, r.status || 400) : json(r);
  }
  const t = path.match(/^\/api\/studio\/team\/(join|leave|remove|code)$/); if (t && M === 'POST') return teamApi(req, env, u, t[1]);
  return err('not found', 404);
}

// ── หลังบ้าน: แพลน โมเดล กำไร และสวิตช์เปิดขาย (/api/admin/media) ──
const SET = { studio_on: v => (v ? '1' : '0'), studio_markup: v => (+v >= 1 && +v <= 10 ? String(+v) : null), studio_jobs: v => (+v >= 1 && +v <= 20 ? String(Math.floor(+v)) : null), studio_rpm: v => (+v >= 1 && +v <= 600 ? String(Math.floor(+v)) : null) };
export async function mediaAdmin(req, env, M, me, audit) {
  await Promise.all([ensureStudio(env), ensureVideos(env)]); const DB = env.DB;
  if (M === 'GET') {
    const [clips, c, raw, plans, subs, d30] = await Promise.all([clipAdmin(env), studioConf(env), getSetting(env, 'studio_models'), DB.prepare('SELECT * FROM media_plans ORDER BY sort,id').all().then(r => r.results),
      DB.prepare('SELECT s.user_id,u.email,s.plan_id,p.name plan,s.cap+s.extra cap,s.used,s.starts_at,s.expires_at,s.seats,1+(SELECT COUNT(*) FROM media_mates m WHERE m.owner_id=s.user_id) people FROM media_subs s JOIN users u ON u.id=s.user_id LEFT JOIN media_plans p ON p.id=s.plan_id WHERE s.expires_at>? ORDER BY s.used DESC LIMIT 300').bind(Date.now() - 7 * 864e5).all().then(r => r.results),
      DB.prepare("SELECT status, COUNT(*) n FROM videos WHERE src IS NOT NULL AND created_at>? GROUP BY status").bind(Date.now() - 30 * 864e5).all().then(r => r.results)]);
    const all = parseModels(raw);
    return json({ on: c.on, ready: c.ready, clips, markup: c.markup, jobs: c.jobs, rpm: c.rpm, key: c.keyName, key_set: !!env[c.keyName], raw: me.role === 'admin' ? raw || '' : null,
      models: all.map(m => ({ id: m.id, name: m.name, kind: m.kind, unit: m.unit, base: m.base, on: m.on, state: c.models.find(x => x.id === m.id)?.state || 'ok', res: Object.entries(m.res).map(([k, cost]) => ({ k, cost, sell: creditPrice(cost * c.markup, 1) })) })),
      plans: plans.map(p => ({ ...p, sold: subs.filter(x => x.plan_id === p.id && x.expires_at > Date.now()).length, gives: planView(p, c.models) })), holders: subs, jobs30: Object.fromEntries(d30.map(r => [r.status, r.n])) });
  }
  const b = await req.json().catch(() => ({}));
  if (M === 'PUT') { // ตั้งค่า · รายการโมเดลต้องอ่านได้และมีต้นทุนครบ ไม่งั้นไม่บันทึก (โมเดลหายจากหน้าเว็บเงียบ ๆ แย่กว่าขึ้นข้อความ)
    const w = [];
    for (const [k, f] of Object.entries(SET)) if (k in b) { const v = f(b[k]); if (v == null) return err('ค่าที่ใส่ไม่ถูกต้อง: ' + k); w.push([k, v]); }
    if ('studio_models' in b) {
      let list; try { list = JSON.parse(b.studio_models || '[]'); } catch { return err('รายการโมเดลไม่ใช่ JSON ที่ถูกต้อง'); }
      if (!Array.isArray(list)) return err('รายการโมเดลต้องเป็น [ ... ]');
      const good = parseModels(JSON.stringify(list)); if (good.length !== list.length) return err(`มี ${list.length - good.length} โมเดลที่ขาด id ชื่อ ต้นทุน หรือชื่อรุ่น`);
      if (new Set(good.map(m => m.id)).size !== good.length) return err('มี id ซ้ำกัน'); w.push(['studio_models', JSON.stringify(list)]);
    }
    if ('clips_on' in b) { if (b.clips_on && !(await clipAdmin(env)).ready) return err('ยังแถมคลิปไม่ได้: โมเดลที่ตั้งไว้ใน team_clips ไม่มีหรือปิดอยู่'); w.push(['team_clips', await clipSwitch(env, b.clips_on)]); }
    if (b.studio_on) { const c = await studioConf(env); if (!c.ready) return err('ยังเปิดไม่ได้: ต้องมีโมเดล key และที่เก็บไฟล์ให้ครบก่อน'); }
    if (!w.length) return err('ไม่มีอะไรให้บันทึก'); await audit('update studio', w.map(([k]) => k));
    await DB.batch(w.map(([k, v]) => DB.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').bind(k, v))); return json({ ok: true });
  }
  if (M !== 'POST') return err('method', 405);
  const name = String(b.name || '').trim().slice(0, 40), price = +b.price, cap = +b.cap, jobs = Math.floor(+b.jobs), row = [name, price, cap, jobs, String(b.lead || '').slice(0, 60) || null, b.featured ? 1 : 0, b.active ? 1 : 0, Math.floor(+b.sort) || 0], min = Math.floor(+b.seat_min) || 0, max = Math.floor(+b.seat_max) || 0; row.push(max > 1 ? min : 0, max > 1 ? max : 0);
  if (!name) return err('ใส่ชื่อแพลน'); if (!(price >= 1 && price <= 1e5)) return err('ราคาไม่ถูกต้อง'); if (!(jobs >= 1 && jobs <= 20)) return err('จำนวนงานพร้อมกันต้องอยู่ระหว่าง 1 ถึง 20');
  if (!(cap > 0 && cap < price)) return err('ลิมิตต้นทุนต้องมากกว่า 0 และต่ำกว่าราคาขาย'); if (max > 1 && !(min >= 2 && min <= max && max <= 100)) return err('แพลนทีมต้องมีที่นั่งขั้นต่ำตั้งแต่ 2 และไม่เกินจำนวนสูงสุด (ไม่เกิน 100)');
  if (await DB.prepare('SELECT 1 FROM media_plans WHERE name=? AND id<>?').bind(name, +b.id || 0).first()) return err('มีแพลนชื่อนี้แล้ว');
  await audit(b.id ? 'update media plan' : 'create media plan', { id: +b.id || null, name, price, cap, active: !!b.active });
  if (b.id) await DB.prepare('UPDATE media_plans SET name=?,price=?,cap=?,jobs=?,lead=?,featured=?,active=?,sort=?,seat_min=?,seat_max=? WHERE id=?').bind(...row, +b.id).run(); // คนที่ถืออยู่ใช้ลิมิตเดิมจนครบรอบที่จ่าย (cap อยู่ใน media_subs)
  else await DB.prepare('INSERT INTO media_plans (name,price,cap,jobs,lead,featured,active,sort,seat_min,seat_max,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(...row, Date.now()).run();
  return json({ ok: true });
}
