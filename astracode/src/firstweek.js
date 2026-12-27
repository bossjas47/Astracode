// ---------- สัปดาห์แรกหลังจ่ายเงิน ----------
// จ่ายเงินแล้วถามว่าจะใช้ทำอะไร พาไปทำงานแรก รู้เองเมื่อเสร็จ · ต่อ Codex / Claude Code ดูให้จนคำขอแรกผ่าน และบอกวิธีแก้ตามที่เห็นจริงใน api_log
// ก่อนครบ 7 วันสรุปว่าใช้ไปเท่าไร แพลนไหนพอดี · แพลนหมดแล้วไม่ต่อ ถามเหตุผลหนึ่งข้อครั้งเดียว · ไม่แจกเครดิต ไม่ลดราคาเพิ่ม ไม่ส่งอีเมล
// หน้าเว็บ: public/firstweek.js (/start กับแถบในแชต) และขั้นที่ 5 ของ public/coding.js · หลังบ้าน: การ์ดในแท็บ "ลูกค้าหาย"
import { DAY, err, json, limited, planOf } from './core.js';
import { SETUP_TOOLS, SETUP_TTL } from './setup.js';
import { fitPlan, trialOffer } from './trial.js';

export const GOALS = ['tool', 'web', 'chat', 'team'], WHYS = ['price', 'limit', 'unused', 'setup', 'quality', 'once', 'other'];
const WEEK = 7 * DAY, SUM_FROM = 5 * DAY, WHY_DAYS = 30;
const TABLE = 'CREATE TABLE IF NOT EXISTS first_week (user_id INTEGER PRIMARY KEY, start_at INTEGER, goal TEXT, goal_at INTEGER, done_at INTEGER, ask_off INTEGER, sum_off INTEGER, why TEXT, why_text TEXT, why_end INTEGER, why_plan TEXT, why_at INTEGER)';
const ready = new WeakMap(), ensure = env => { let p = ready.get(env.DB); if (!p) { p = env.DB.prepare(TABLE).run().catch(e => { ready.delete(env.DB); throw e; }); ready.set(env.DB, p); } return p; };
const put = async (env, uid, set) => { const k = Object.keys(set); await env.DB.prepare(`INSERT INTO first_week (user_id,${k}) VALUES (?${',?'.repeat(k.length)}) ON CONFLICT(user_id) DO UPDATE SET ${k.map(x => `${x}=excluded.${x}`)}`).bind(uid, ...Object.values(set)).run(); };

async function load(env, u) {
  await ensure(env);
  const [p, f] = await env.DB.batch([env.DB.prepare("SELECT MIN(COALESCE(approved_at,created_at)) t FROM payments WHERE user_id=? AND status='approved' AND slip_key NOT IN ('wallet','coupon')").bind(u.id), env.DB.prepare('SELECT * FROM first_week WHERE user_id=?').bind(u.id)]);
  return { t0: p.results[0]?.t || null, f: f.results[0] || {} };
}
// งานแรกของแต่ละเป้าหมายเสร็จหรือยัง ดูจากงานจริง (คำขอที่ตอบได้ แชต โปรเจกต์ รายงานของ Dex) ไม่ใช่จากการกดปุ่ม
const DONE = {
  tool: "SELECT created_at t, model name, ms FROM api_log WHERE user_id=?1 AND created_at>=?2 AND status<400 AND model IS NOT NULL ORDER BY created_at LIMIT 1",
  web: "SELECT m.created_at t, p.id, p.name FROM chats c JOIN messages m ON m.chat_id=c.id JOIN projects p ON p.id=c.project_id WHERE c.user_id=?1 AND c.project_id IS NOT NULL AND m.role='assistant' AND m.created_at>=?2 ORDER BY m.created_at LIMIT 1",
  chat: "SELECT m.created_at t, c.id, c.title name FROM chats c JOIN messages m ON m.chat_id=c.id WHERE c.user_id=?1 AND c.project_id IS NULL AND c.deleted_at IS NULL AND m.role='assistant' AND m.created_at>=?2 ORDER BY m.created_at LIMIT 1",
  team: "SELECT created_at t, dex_id id, '' name FROM dex_msgs WHERE user_id=?1 AND kind='report' AND created_at>=?2 ORDER BY id LIMIT 1",
};
const firstDone = async (env, uid, goal, from) => DONE[goal] ? await env.DB.prepare(DONE[goal]).bind(uid, from).first().catch(() => null) : null; // ยังไม่เคยเปิด OpenDex = ยังไม่มีตาราง

/** สำหรับ /api/me: ask = ยังไม่ได้บอกว่าจะทำอะไรและยังไม่ได้เริ่มใช้ · goal = เลือกแล้วแต่งานแรกยังไม่เสร็จ · sum = ถึงเวลาดูสรุป · why = แพลนหมดแล้วยังไม่ได้บอกเหตุผล */
export async function firstWeek(env, u, plan, now = Date.now()) {
  const lapsed = !(plan?.price > 0) && u.plan_id && u.plan_expires < now && now - u.plan_expires < WHY_DAYS * DAY;
  if (!(plan?.price > 0) && !(u.balance > 0) && !lapsed) return null; // ไม่เคยจ่าย: ไม่ต้องอ่านอะไรเลย
  const { t0, f } = await load(env, u); if (!t0) return null;
  if (lapsed) return f.why_end === u.plan_expires ? null : { why: { end: u.plan_expires } };
  const age = now - t0; if (age > WEEK + DAY || plan?._team) return null;
  if (age >= SUM_FROM && !f.sum_off && await env.DB.prepare('SELECT 1 FROM usage WHERE user_id=? AND created_at>=? LIMIT 1').bind(u.id, t0).first()) return { sum: true };
  if (f.ask_off || f.done_at) return null;
  if (!f.goal) return await env.DB.prepare('SELECT 1 FROM usage WHERE user_id=? AND created_at>=? LIMIT 1').bind(u.id, t0).first() ? null : { ask: true };
  if (!await firstDone(env, u.id, f.goal, t0)) return { goal: f.goal };
  await put(env, u.id, { done_at: now }); return null;
}

/** ต่อโปรแกรมถึงขั้นไหนแล้ว: none ยังไม่ได้สร้างคำสั่ง · run รอเครื่องลูกค้าเรียกคำสั่ง · late คำสั่งหมดอายุก่อนถูกเรียก · hello ตั้งค่าแล้ว รอคำถามแรก · bad คำขอล่าสุดไม่ผ่าน (fix บอกว่าต้องทำอะไร) · ok */
export async function connState(env, uid, tool, now = Date.now()) {
  const cli = SETUP_TOOLS.includes(tool), k = await env.DB.prepare('SELECT id, created_at FROM api_keys WHERE user_id=? AND name=? AND revoked=0 ORDER BY id DESC LIMIT 1').bind(uid, cli ? 'Setup ' + tool : tool).first(); if (!k) return { state: 'none' };
  const log = (await env.DB.prepare('SELECT path, model, req_model, status, err, ms, ttft, created_at t FROM api_log WHERE key_id=? ORDER BY id DESC LIMIT 20').bind(k.id).all()).results, good = log.find(r => r.status < 400 && r.model), last = log.find(r => r.status >= 400 || r.model);
  if (good && (last === good || now - good.t < DAY)) return { state: 'ok', model: good.model, ms: good.ttft || good.ms, at: good.t };
  if (last) return { state: 'bad', at: last.t, model: last.req_model || last.model || null, fix: fixOf(last), ...(fixOf(last) === 'other' ? { err: String(last.err || '').slice(0, 200) } : {}) };
  if (!cli) return { state: 'hello', at: k.created_at };
  const s = await env.DB.prepare('SELECT uses FROM setup_tokens WHERE user_id=? AND expires_at=?').bind(uid, k.created_at + SETUP_TTL).first().catch(() => null); // แถวถูกลบเมื่อหมดอายุแล้วมีคนสร้างคำสั่งใหม่
  return s?.uses > 0 ? { state: 'hello', at: k.created_at } : { state: now - k.created_at > SETUP_TTL ? 'late' : 'run', at: k.created_at };
}
export function fixOf(r) {
  const e = String(r.err || '');
  if (r.status === 402) return 'wallet';
  if (r.status === 429) return /limit reached|cap/i.test(e) && !/rate limit/i.test(e) ? 'limit' : 'busy';
  if (r.status === 404) return /model/i.test(e) ? 'model' : 'path';
  if (r.status === 403) return /IP address/i.test(e) ? 'ip' : 'other';
  if (r.status === 400) return /accept images/i.test(e) ? 'image' : /safety|content that is not accepted/i.test(e) ? 'refused' : 'other';
  return r.status >= 500 ? 'down' : 'other';
}

/** สรุปสัปดาห์แรก: ใช้ไปกี่ % ของแพลน กี่คำถาม โมเดลไหนบ้าง และแพลนรายเดือนที่พอดีกับความเร็วที่ใช้จริง */
export async function weekSum(env, u, plan, t0, now = Date.now()) {
  const end = Math.min(now, t0 + WEEK), rows = (await env.DB.prepare("SELECT g.model_id id, m.name, COALESCE(g.src,'chat') src, COUNT(*) n, SUM(MAX(COALESCE(g.units,0),0)) units, MIN(g.created_at) a, MAX(g.created_at) z, COUNT(DISTINCT CAST((g.created_at+25200000)/86400000 AS INT)) d FROM usage g LEFT JOIN models m ON m.id=g.model_id WHERE g.user_id=? AND g.created_at>=? AND g.created_at<=? AND COALESCE(g.src,'chat') NOT IN ('system','reset') GROUP BY 1,2,3").bind(u.id, t0, end).all()).results;
  const n = rows.reduce((a, r) => a + r.n, 0); if (!n) return { n: 0 };
  const units = rows.reduce((a, r) => a + r.units, 0), by = {}; for (const r of rows) if (r.name) by[r.name] = (by[r.name] || 0) + r.n;
  const last = Math.max(...rows.map(r => r.z)), pct = plan?.limit_week > 0 ? Math.min(100, Math.round(units / plan.limit_week * 1000) / 10) : null;
  // ความเร็ว: หน่วยต่อวันนับจากวันที่จ่าย · ใช้จนเต็มแล้วหยุด = นับถึงคำขอสุดท้าย ไม่งั้นวันที่ใช้ไม่ได้ทำให้ดูเหมือนใช้น้อย
  const days = Math.max(1, ((pct >= 98 ? last : end) - t0) / DAY), need = units / days * 30, days_used = (await env.DB.prepare("SELECT COUNT(DISTINCT CAST((created_at+25200000)/86400000 AS INT)) d FROM usage WHERE user_id=? AND created_at>=? AND created_at<=? AND COALESCE(src,'chat') NOT IN ('system','reset')").bind(u.id, t0, end).first()).d;
  const fit = await fitPlan(env, { need, models: rows.filter(r => r.units > 0).map(r => r.id) });
  return { n, pct, days_used, api: rows.filter(r => r.src === 'api').reduce((a, r) => a + r.n, 0), top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, n]) => ({ name, n })), fit };
}

export async function firstWeekApi(req, env, u, path) {
  const M = req.method, now = Date.now(), q = new URL(req.url).searchParams;
  if (path === '/api/first-week/conn' && M === 'GET') {
    if (await limited(env, 'fwconn:' + u.id, 60, 60e3)) return err('เช็กถี่เกินไป รอสักครู่', 429);
    return json(await connState(env, u.id, String(q.get('tool') || '').slice(0, 30), now));
  }
  if (path !== '/api/first-week') return err('not found', 404);
  const plan = await planOf(env, u), { t0, f } = await load(env, u);
  if (M === 'PUT') {
    const b = await req.json().catch(() => ({})), set = {};
    if (b.goal !== undefined) { if (!GOALS.includes(b.goal)) return err('เลือกงานจากรายการ'); Object.assign(set, { goal: b.goal, goal_at: now, start_at: t0, ...(f.done_at ? {} : { ask_off: null }) }); }
    if (b.off === 'ask') set.ask_off = now; if (b.off === 'sum') set.sum_off = now;
    if (b.why !== undefined) { if (b.why !== 'skip' && !WHYS.includes(b.why)) return err('เลือกเหตุผลจากรายการ'); if (!u.plan_expires) return err('ยังไม่เคยมีแพลน');
      const pl = await env.DB.prepare('SELECT name FROM plans WHERE id=?').bind(u.plan_id).first(); Object.assign(set, { why: b.why, why_text: String(b.text || '').trim().slice(0, 300) || null, why_end: u.plan_expires, why_plan: pl?.name || null, why_at: now }); }
    if (!Object.keys(set).length) return err('ไม่มีอะไรให้บันทึก');
    await put(env, u.id, set); return json({ ok: true });
  }
  if (M !== 'GET') return err('method not allowed', 405);
  const paid = plan?.price > 0, had = paid ? plan : u.plan_expires ? await env.DB.prepare('SELECT * FROM plans WHERE id=?').bind(u.plan_id).first() : null, from = f.goal_at && (f.done_at ? f.goal_at > f.done_at : f.goal_at > (t0 || 0) + WEEK) ? f.goal_at : t0 || now, // เลือกงานใหม่หลังงานแรกเสร็จ หรือลูกค้าเก่าเพิ่งเลือก: นับจากตอนเลือก
    done = f.goal ? await firstDone(env, u.id, f.goal, from) : null;
  if (done && !f.done_at) await put(env, u.id, { done_at: now });
  const keys = f.goal === 'tool' ? (await env.DB.prepare("SELECT name FROM api_keys WHERE user_id=? AND revoked=0 AND (name LIKE 'Setup %' OR name IN ('Cursor','Cline')) ORDER BY id DESC LIMIT 1").bind(u.id).all()).results : [], tool = keys[0]?.name.replace(/^Setup /, '') || null;
  const sum = t0 ? await weekSum(env, u, had, now - t0 > 2 * WEEK ? now - WEEK : t0, now) : { n: 0 }, code = plan?.once || u.plan_expires < now ? await trialOffer(env, u.id, now).catch(() => null) : null;
  return json({ paid_at: t0, goal: f.goal || null, done: done ? { at: done.t, name: done.name, ...(done.id ? { url: f.goal === 'web' ? '/code?p=' + done.id : f.goal === 'team' ? '/dex?id=' + done.id : '/chat?id=' + done.id } : {}) } : null,
    tool, conn: tool ? await connState(env, u.id, tool, now) : null, plan: paid ? { name: plan.name, once: !!plan.once, end: plan._team ? null : u.plan_expires, agent: !!plan.agent } : null, balance: u.balance, sum, code: code && { code: code.code, pct: code.pct, exp: code.exp }, why: f.why_end === u.plan_expires ? f.why : null, lapsed: !paid && u.plan_expires > 0 && u.plan_expires < now });
}

/** หลังบ้าน: คนจ่ายครั้งแรกใน days วัน เริ่มใช้ไหม เลือกทำอะไร เสร็จกี่คน และเหตุผลที่ไม่ต่อ · ไม่นับแอดมินกับบัญชีทดสอบ */
export async function weekStats(env, days = 30, now = Date.now()) {
  await ensure(env); const DB = env.DB, from = now - days * DAY, REAL = "u.role<>'admin' AND COALESCE(u.no_report,0)=0";
  const [first, why, texts] = await DB.batch([
    DB.prepare(`SELECT x.goal, COUNT(*) n, SUM(x.done_at IS NOT NULL) done, SUM(x.used) used FROM (SELECT w.goal, w.done_at, EXISTS(SELECT 1 FROM usage g WHERE g.user_id=p.user_id AND g.created_at BETWEEN p.t AND p.t+${WEEK}) used FROM (SELECT user_id, MIN(COALESCE(approved_at,created_at)) t FROM payments WHERE status='approved' AND slip_key NOT IN ('wallet','coupon') GROUP BY user_id HAVING t>=?) p JOIN users u ON u.id=p.user_id LEFT JOIN first_week w ON w.user_id=p.user_id WHERE ${REAL}) x GROUP BY x.goal`).bind(from),
    DB.prepare(`SELECT w.why, COUNT(*) n FROM first_week w JOIN users u ON u.id=w.user_id WHERE w.why IS NOT NULL AND w.why_at>=? AND ${REAL} GROUP BY w.why ORDER BY n DESC`).bind(from),
    DB.prepare(`SELECT w.why, w.why_text text, w.why_plan plan, w.why_at at FROM first_week w JOIN users u ON u.id=w.user_id WHERE w.why_text IS NOT NULL AND w.why_at>=? AND ${REAL} ORDER BY w.why_at DESC LIMIT 30`).bind(from),
  ]);
  return { days, goals: first.results, why: why.results, texts: texts.results };
}
