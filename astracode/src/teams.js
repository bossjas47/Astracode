// แพลนทีม (Business): ลิมิตก้อนเดียวใช้ร่วมกันทั้งทีม · หัวหน้าซื้อลิมิตเพิ่ม เพิ่มคนกลางเดือนโดยจ่ายเฉพาะวันที่เหลือ และรู้ว่าใครใช้เกินส่วน
// ยอดใช้ของทีม = ยอดของคนที่อยู่ในทีมตอนนี้ ตั้งแต่วันที่เข้าทีม ลบสมุดบัญชี team_pool (teamWinSql ใน core.js) · หน่วยเดียวกับ usage.units
import { BUSY_MSG, DAY, HALF_PCT, LOW_PCT, PERIOD, err, json, limited, mateUse, usageStatus, walletBusy, walletIdle } from './core.js';
import { audit } from './billing.js';

export const teamLog = (env, teamId, uid, action, detail = '') => env.DB.prepare('INSERT INTO team_log (team_id,user_id,action,detail,created_at) VALUES (?,?,?,?,?)').bind(teamId, uid || null, action, String(detail || '').slice(0, 300), Date.now()).run().catch(() => {});
const r2 = v => Math.round(v * 100) / 100;
export const OLD_RENEW = 30 * 864e5; // ทีมที่แพลนเดิมปิดขายแล้ว: หัวหน้าต่อแพลนเดิมราคาเดิมได้ จนถึง 30 วันหลังหมดอายุ
/** ทีมล่าสุดที่คนนี้เป็นหัวหน้า พร้อมแพลนและจำนวนคน (ตัวเดียวกับที่ applyPayment ต่ออายุให้) */
export const ownTeam = (env, uid) => env.DB.prepare('SELECT t.*, p.name plan_name, p.price, p.price_year, p.limit_week, p.seats, COALESCE(p.active,0) active, (SELECT COUNT(*) FROM team_members WHERE team_id=t.id) n FROM teams t JOIN plans p ON p.id=t.plan_id WHERE t.owner_id=? ORDER BY t.id DESC LIMIT 1').bind(uid).first();
/** รายเดือนหรือรายปี ตามที่จ่ายแพลนทีมนี้ครั้งล่าสุด (users.plan_period เป็นของแพลนส่วนตัว) */
export const teamPeriod = async (env, uid, planId) => (await env.DB.prepare("SELECT period FROM payments WHERE user_id=? AND plan_id=? AND kind='plan' AND status='approved' ORDER BY COALESCE(approved_at,created_at) DESC, id DESC LIMIT 1").bind(uid, planId).first())?.period === 'year' ? 'year' : 'month';
/** ซื้อขนาดที่เล็กกว่าจำนวนคนในทีมไม่ได้ (ตรวจก่อนรับสลิป) */
export async function tooSmall(env, uid, seats) {
  const t = await ownTeam(env, uid);
  return t && t.n > seats ? `ทีมของคุณมี ${t.n} คน แพลนนี้ใช้ได้ ${seats} คน เลือกขนาดที่พอ หรือนำคนออกจากทีมก่อน` : null;
}
/** คนออกจากทีม: ยอดที่ใช้ไปแล้วในรอบนี้ยังนับเป็นของทีม (ไม่งั้นเอาคนออกแล้วลิมิตเต็มก้อนกลับมา) · ?1 = user id */
export const leftSql = (now, teamId = 0) => `INSERT INTO team_pool (team_id,user_id,units,price,kind,created_at) SELECT t.id, m.user_id, -${mateUse('m')}, 0, 'left', ${+now} FROM team_members m JOIN teams t ON t.id=m.team_id WHERE m.user_id=?1 ${teamId ? `AND t.id=${+teamId}` : ''} AND t.shared_pool=1 AND t.week_start+${PERIOD}>${+now} AND ${mateUse('m')}>0`;

// ---------- หัวหน้าซื้อลิมิตเพิ่ม (ราคาเดียวกับซื้อรีเซ็ตของแพลนเดี่ยว) ----------
export const poolLast = async (env, teamId) => (await env.DB.prepare("SELECT COALESCE(MAX(id),0) x FROM team_pool WHERE team_id=? AND kind='buy'").bind(teamId).first()).x;
export async function buyPool(env, u, team, q, last) { // q = { pct, units, price } · last = แถวซื้อล่าสุดตอนคิดราคา: มีใหม่กว่านี้ = ราคาเก่าแล้ว
  const now = Date.now(), at = now + Math.random(), mine = "EXISTS (SELECT 1 FROM team_pool WHERE team_id=?1 AND user_id=?2 AND kind='buy' AND created_at=?3)";
  const rs = await env.DB.batch([
    env.DB.prepare(`INSERT INTO team_pool (team_id,user_id,units,price,kind,created_at) SELECT ?1,?2,?4,?5,'buy',?3 FROM users WHERE id=?2 AND balance>=?5 AND ${walletIdle(u.id)} AND NOT EXISTS (SELECT 1 FROM team_pool WHERE team_id=?1 AND kind='buy' AND id>?6)`).bind(team.id, u.id, at, q.units, q.price, last),
    env.DB.prepare(`UPDATE users SET balance=ROUND(balance-?4,4) WHERE id=?2 AND ${mine} RETURNING balance`).bind(team.id, u.id, at, q.price),
    env.DB.prepare(`INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) SELECT ?2,?4,(SELECT balance FROM users WHERE id=?2),'reset',?5,?6 WHERE ${mine}`).bind(team.id, u.id, at, -q.price, `ซื้อลิมิตให้ทีม ${q.pct}%`, now),
  ]);
  const paid = rs[1]?.results?.[0];
  if (!paid && await poolLast(env, team.id) > last) return { error: err('ลิมิตเพิ่งถูกคืนไปแล้ว ราคาเปลี่ยน ลองใหม่อีกครั้ง', 409) };
  if (!paid && await walletBusy(env, u.id)) return { error: err(BUSY_MSG, 409) };
  if (!paid) return { error: err(`เครดิตไม่พอ (ต้องใช้ ฿${q.price})`, 402) };
  await teamLog(env, team.id, u.id, 'buy limit', `${q.pct}% (฿${q.price})`);
  return { balance: paid.balance };
}

// ---------- เพิ่มคนหรือเปลี่ยนเป็นแพลนที่ใหญ่ขึ้นกลางเดือน ----------
const perDay = (p, period) => period === 'year' ? p.price_year / 365 : p.price / 30;
/** ส่วนต่างราคาต่อวัน × วันที่เหลือ · ลิมิตของรอบนี้เพิ่มตามสัดส่วนเวลาที่เหลือของรอบ (less = ส่วนที่ไม่ได้จ่าย ลงสมุดบัญชีเป็นลบ) · start = ยังไม่มีรอบเดินอยู่ ต้องเริ่มตอนนี้ */
export function growQuote(t, next, period, now = Date.now()) {
  const on = t.week_start > 0 && t.week_start + PERIOD > now, end = Math.min(on ? t.week_start + PERIOD : now + PERIOD, t.expires), part = Math.min(1, Math.max(0, (end - now) / PERIOD));
  return { price: Math.max(1, Math.ceil((perDay(next, period) - perDay(t, period)) * (t.expires - now) / DAY - 1e-6)), less: r2((next.limit_week - t.limit_week) * (1 - part)), start: !on && part < 1 };
}
const bigger = async (env, t, period) => (await env.DB.prepare(`SELECT id,name,price,price_year,limit_week,seats FROM plans WHERE active=1 AND seats>1 AND shared_pool=1 AND COALESCE(per_seat,0)=0 AND COALESCE(contact,0)=0 AND price>?1 AND limit_week>?2 AND seats>=?3 ${period === 'year' ? 'AND price_year>0' : ''} ORDER BY price`).bind(t.price, t.limit_week, Math.max(t.n, t.max_seats)).all()).results;
/** หน้าแพลนและหน้าบัญชีของหัวหน้าทีม: แพลนที่ใช้อยู่ จำนวนคน และขนาดที่เพิ่มได้พร้อมราคาของวันที่เหลือ */
export async function teamPlans(env, u, now = Date.now()) {
  const t = await ownTeam(env, u.id); if (!t) return { plan: null, grow: [] };
  const period = await teamPeriod(env, u.id, t.plan_id), live = t.expires > now;
  return { plan: { id: t.plan_id, name: t.plan_name, seats: t.max_seats, period, expires: t.expires, live, old: !t.active, renew: !!t.active || t.expires > now - OLD_RENEW }, members: t.n, balance: u.balance, days: live ? Math.ceil((t.expires - now) / DAY) : 0,
    grow: live && t.shared_pool ? (await bigger(env, t, period)).map(p => ({ id: p.id, name: p.name, seats: p.seats, price: period === 'year' ? p.price_year : p.price, now: growQuote(t, p, period, now).price })) : [] };
}
export async function teamGrow(req, env, u) {
  if (await limited(env, 'tgrow:' + u.id, 10, 60e3)) return err('กดเร็วเกินไป รอสักครู่', 429);
  const b = await req.json().catch(() => ({})), now = Date.now(), t = await ownTeam(env, u.id);
  if (!t) return err('เฉพาะหัวหน้าทีมเท่านั้น', 403);
  if (!(t.expires > now) || !t.shared_pool) return err('แพลนทีมหมดอายุแล้ว ต่ออายุหรือเลือกแพลนใหม่ที่หน้าแพลน', 409);
  if (+b.plan_id === t.plan_id) return err('ทีมใช้แพลนนี้อยู่แล้ว โหลดหน้านี้ใหม่', 409);
  const period = await teamPeriod(env, u.id, t.plan_id), p = (await bigger(env, t, period)).find(x => x.id === +b.plan_id);
  if (!p) return err('ไม่พบแพลนที่ใหญ่กว่านี้ให้เลือก', 404);
  const q = growQuote(t, p, period, now);
  if (!(+b.price >= q.price)) return err('ราคาเปลี่ยนแล้ว โหลดหน้านี้ใหม่แล้วลองอีกครั้ง', 409); // เวลาผ่านไปราคามีแต่ลดลง: คิดราคาล่าสุดซึ่งไม่เกินที่หน้าจอบอก
  // แถวในสมุดบัญชีเป็นตัวบอกว่าคำขอนี้ผ่าน: เงินพอ และแพลนของทีมยังเป็นใบเดิม (กดซ้ำหรือสองแท็บพร้อมกันหักเงินครั้งเดียว) · ทั้งชุดเป็นทรานแซกชันเดียว
  const at = now + Math.random(), mine = "EXISTS (SELECT 1 FROM team_pool WHERE team_id=?1 AND user_id=?2 AND kind='grow' AND created_at=?3)";
  const rs = await env.DB.batch([
    env.DB.prepare(`INSERT INTO team_pool (team_id,user_id,units,price,kind,created_at) SELECT t.id,?2,?4,?5,'grow',?3 FROM teams t JOIN users x ON x.id=t.owner_id WHERE t.id=?1 AND x.id=?2 AND t.plan_id=?6 AND t.expires=?7 AND x.balance>=?5 AND ${walletIdle(u.id)}`).bind(t.id, u.id, at, -q.less, q.price, t.plan_id, t.expires),
    env.DB.prepare(`UPDATE users SET balance=ROUND(balance-?4,4) WHERE id=?2 AND ${mine} RETURNING balance`).bind(t.id, u.id, at, q.price),
    env.DB.prepare(`INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) SELECT ?2,?4,(SELECT balance FROM users WHERE id=?2),'plan',?5,?6 WHERE ${mine}`).bind(t.id, u.id, at, -q.price, `${t.plan_name} → ${p.name}`, now),
    env.DB.prepare(`INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,discount,created_at,approved_at) SELECT ?2,?4,?5,'wallet','approved','plan',?6,0,?7,?7 WHERE ${mine}`).bind(t.id, u.id, at, p.id, q.price, period, now),
    env.DB.prepare(`UPDATE teams SET plan_id=?4, max_seats=?5${q.start ? ', week_start=?6, sess_start=?6' : ''} WHERE id=?1 AND ${mine}`).bind(t.id, u.id, at, p.id, p.seats, ...(q.start ? [now] : [])),
  ]);
  const paid = rs[1]?.results?.[0];
  if (!paid) {
    const t2 = await ownTeam(env, u.id); if (t2?.plan_id !== t.plan_id || t2?.expires !== t.expires) return err('แพลนของทีมเพิ่งเปลี่ยน โหลดหน้านี้ใหม่แล้วลองอีกครั้ง', 409);
    return await walletBusy(env, u.id) ? err(BUSY_MSG, 409) : err(`เครดิตไม่พอ (ต้องใช้ ฿${q.price})`, 402);
  }
  // ทีมเดิมที่ย้ายมา Business ครั้งแรกด้วยวิธีนี้ ได้คลิปแถมเหมือนซื้อใหม่
  await import('./teamclips.js').then(async C => C.giveClips(env, { user_id: u.id, id: (await env.DB.prepare("SELECT id FROM payments WHERE user_id=? AND plan_id=? AND kind='plan' ORDER BY id DESC LIMIT 1").bind(u.id, p.id).first())?.id || 0, created_at: now }, { ...p, active: 1, shared_pool: 1 }, now)).catch(e => console.log('team clips', e.message));
  await teamLog(env, t.id, u.id, 'grow', `${t.plan_name} → ${p.name} (฿${q.price})`);
  await audit(env, u, 'team grow', { from: t.plan_id, to: p.id, price: q.price }).catch(() => {});
  return json({ ok: true, name: p.name, seats: p.seats, price: q.price, balance: paid.balance });
}

// ---------- ใครใช้ไปเท่าไรในรอบนี้ ----------
const overOf = (pct, seats) => pct > 100 / Math.max(1, seats) + 0.05;
/** ยอดของแต่ละคนในรอบนี้เป็น % ของลิมิตทีม · share = ส่วนของหนึ่งคน (100 / จำนวนที่นั่ง) · over = ใช้เกินส่วนนั้น */
export async function shares(env, teamId, now = Date.now()) {
  const rows = (await env.DB.prepare(`SELECT m.user_id id, m.role, x.email, t.max_seats, t.week_start, p.limit_week, ${mateUse('m')} used FROM teams t JOIN plans p ON p.id=t.plan_id JOIN team_members m ON m.team_id=t.id JOIN users x ON x.id=m.user_id WHERE t.id=?1 AND t.shared_pool=1 AND t.week_start+${PERIOD}>?2`).bind(teamId, now).all()).results;
  return rows.map(r => { const pct = r.limit_week > 0 ? Math.round(r.used / r.limit_week * 1000) / 10 : 0; return { id: r.id, role: r.role, email: r.email, pct, over: overOf(pct, r.max_seats), share: Math.round(1000 / Math.max(1, r.max_seats)) / 10, reset: r.week_start + PERIOD }; });
}
const overKey = (teamId, uid, reset) => `teamover:${teamId}:${uid}:${Math.round(reset / 60e3)}`;
const looked = new Map(); // ทีมที่เพิ่งดูไปใน 5 นาที (ต่อ isolate) ไม่ต้องรวมยอดใหม่ทุกข้อความ
/** ทีมใช้ลิมิตไปครึ่งหนึ่งแล้ว: บอกหัวหน้าเมื่อมีคนใช้เกินส่วนของตัวเอง และเมื่อทีมใช้ถึง 80% หรือเต็ม (หัวหน้าอาจไม่ได้ใช้เองเลยจึงไม่รู้) · เรื่องละครั้งต่อรอบ */
export async function teamAlert(env, u, plan, { tell, once, limKey }, now = Date.now()) {
  const t = plan?._team; if (!t?.shared_pool) return;
  const k = env.DB.raw ? null : t.id; if (k && looked.get(k) > now - 300e3) return; if (k) { if (looked.size > 500) looked.clear(); looked.set(k, now); }
  const st = await usageStatus(env, { id: t.owner_id }, plan); if (!(st.pctWeek >= HALF_PCT) || !st.resetWeek) return;
  const o = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(t.owner_id).first(); if (!o || o.banned) return;
  for (const m of (await shares(env, t.id, now)).filter(x => x.over && x.id !== o.id)) if (await once(env, overKey(t.id, m.id, m.reset), PERIOD)) {
    const s = overText(m); await tell(env, o, s.th[0], s.th[1], 'ดูการใช้ของทีม', '/account', true, { en: s.en, th: s.th });
  }
  const lvl = st.pctWeek >= 100 ? 100 : st.pctWeek >= LOW_PCT ? LOW_PCT : 0;
  if (lvl && o.id !== u.id && await once(env, limKey(o.id, plan, 'wk', lvl, st.resetWeek), PERIOD)) // กุญแจเดียวกับที่เตือนหัวหน้าจากการใช้ของตัวเอง: ไม่เตือนซ้ำ
    await tell(env, o, lvl === 100 ? 'ลิมิตของทีมเต็มแล้ว' : `ทีมใช้ลิมิตไป ${Math.floor(st.pctWeek)}% แล้ว`, 'ซื้อลิมิตเพิ่มหรือเปลี่ยนเป็นแพลนที่ใหญ่ขึ้นได้ที่หน้าบัญชี ทุกคนในทีมใช้ต่อได้ทันที', 'จัดการลิมิตของทีม', '/account');
}
const overText = m => ({ th: [`${m.email} ใช้ลิมิตทีมเกินส่วนของหนึ่งคน`, `ใช้ไป ${m.pct}% ของลิมิตทีม ส่วนของหนึ่งคนคือ ${m.share}% · ตั้งเพดานของแต่ละคนได้ที่หน้าบัญชี`], en: [`${m.email} has used more than one person’s share`, `${m.pct}% of the team limit so far. One person’s share is ${m.share}%. You can set a cap for each person on the Account page.`] });
/** กระดิ่งของหัวหน้าทีม: คนที่เตือนไปแล้วในรอบนี้ ใช้เวลาที่เตือนจริง */
export async function teamNotices(env, plan, now = Date.now()) {
  if (plan?._team?.role !== 'owner' || !plan._team.shared_pool) return [];
  const over = (await shares(env, plan._team.id, now)).filter(x => x.over && x.role !== 'owner'); if (!over.length) return [];
  const told = new Map((await env.DB.prepare(`SELECT key, reset FROM rate WHERE key IN (${over.map(() => '?')})`).bind(...over.map(m => overKey(plan._team.id, m.id, m.reset))).all()).results.map(r => [r.key, r.reset - PERIOD]));
  return over.flatMap(m => { const t = told.get(overKey(plan._team.id, m.id, m.reset)), s = overText(m); return t ? [{ t, kind: 'warn', text: s.th.join(' · '), en: s.en.join(' · '), href: '/account' }] : []; });
}
