// ใช้วันกรุงเทพฯ เดียวกันทั้งเพดาน กราฟ และการแจ้งเตือน
import { BKK, DAY, schemaOnce } from './core.js';
import { sendPush } from './push.js';

const dayStart = now => Math.floor((now + BKK) / DAY) * DAY - BKK;
export const nextDay = now => dayStart(now) + DAY; // เที่ยงคืนถัดไป (กรุงเทพฯ)
const dateKey = ms => new Date(ms + BKK).toISOString().slice(0, 10);
const round = n => Math.round(n * 100) / 100;
// เงินนับเข้าวันที่ทำ ไม่ใช่วันที่สั่ง: งานที่พักข้ามคืนเพราะเต็มงบต้องใช้งบของวันใหม่ · created_at มีไว้ให้ใช้ดัชนี (ย้อน 30 วัน)
// งานหนึ่งทำได้หลายวัน (แปลเอกสารยาว หรือกดทำต่อวันหลัง): ส่วนที่ใช้ไปแล้วลงบัญชีวันนั้นเป็นแถว kind='part' (งานแปลลงทุกท่อน) · paid ของงาน = ส่วนที่ลงแล้ว · cost ของงานยังเป็นยอดทั้งงาน
const SPENT_AT = 'COALESCE(i.done_at,i.started_at,i.created_at)', DUE = '(i.cost-COALESCE(i.paid,0))', BACK = 30 * 864e5; // ไม่ใช้ DAY ตรงนี้: core.js ยังโหลดไม่เสร็จตอนไฟล์นี้เริ่ม (import วนกัน)
export const spentToday = async (env, id, uid, start = dayStart(Date.now())) => (await env.DB.prepare(`SELECT COALESCE(SUM(${DUE}),0) s FROM dex_items i WHERE i.dex_id=? AND i.user_id=? AND i.cost>0 AND i.created_at>=? AND ${SPENT_AT}>=? AND ${SPENT_AT}<?`).bind(id, uid, start - BACK, start, start + DAY).first()).s;
// เรียกก่อนพักงานข้ามวันและก่อนกดทำต่อ (เงื่อนไขเลือกงานใน where) · เพดานของวันใหม่จึงเริ่มนับจาก 0 จริง
export const bookSpent = (env, where, ...args) => env.DB.batch([
  env.DB.prepare(`INSERT INTO dex_items (dex_id,user_id,kind,title,status,cost,created_at) SELECT dex_id,user_id,'part',title,'done',cost-COALESCE(paid,0),COALESCE(done_at,started_at,created_at) FROM dex_items WHERE kind='task' AND cost>COALESCE(paid,0) AND ${where}`).bind(...args),
  env.DB.prepare(`UPDATE dex_items SET paid=cost WHERE kind='task' AND cost>COALESCE(paid,0) AND ${where}`).bind(...args)]);

export async function dexCosts(env, uid, period, now = Date.now()) {
  const n = [7, 30, 90].includes(+period) ? +period : 7, today = dayStart(now), start = today - (n - 1) * DAY;
  const date = new Date(today + BKK), month = today - (date.getUTCDate() - 1) * DAY;
  const days_left = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate() - date.getUTCDate();
  // ดึงย้อนหลังให้พอคำนวณเดือนนี้และ 7 วันเต็ม แม้เลือกดูแค่สัปดาห์เดียว
  const week = today - 7 * DAY, until = today + DAY;
  const [groups, tasks] = await env.DB.batch([
    env.DB.prepare(`SELECT d.id,d.name,d.color,d.glyph,d.budget,CAST((${SPENT_AT}+?)/86400000 AS INTEGER)*86400000-? AS stamp,
      SUM(${DUE}) AS amount, SUM(CASE WHEN i.kind='task' THEN 1 ELSE 0 END) AS runs
      FROM dexes d LEFT JOIN dex_items i ON i.dex_id=d.id AND i.user_id=d.user_id AND i.created_at>=? AND ${SPENT_AT}>=? AND ${SPENT_AT}<? AND i.kind IN ('task','part','log') AND (${DUE}>0 OR (i.kind='task' AND i.cost>0))
      WHERE d.user_id=? GROUP BY d.id,stamp ORDER BY d.id,stamp`).bind(BKK, BKK, Math.min(start, month, week) - BACK, Math.min(start, month, week), until, uid),
    env.DB.prepare(`SELECT i.id task_id,i.dex_id,i.title,ROUND(i.cost,2) cost,${SPENT_AT} at FROM dex_items i JOIN dexes d ON d.id=i.dex_id AND d.user_id=i.user_id
      WHERE i.user_id=? AND i.kind='task' AND i.cost>0 AND i.created_at>=? AND ${SPENT_AT}>=? AND ${SPENT_AT}<? ORDER BY i.cost DESC,i.id DESC LIMIT 10`).bind(uid, start - BACK, start, until)
  ]);
  const days = Array.from({ length: n }, (_, i) => ({ day: dateKey(start + i * DAY), total: 0, by: {} })), team = new Map();
  let mtd = 0, full = 0;
  for (const { stamp, amount, runs, ...dex } of groups.results) {
    if (!team.has(dex.id)) team.set(dex.id, { ...dex, spent_today: 0, period_total: 0, runs: 0 });
    if (stamp == null) continue;
    if (stamp >= month) mtd += amount;
    if (stamp >= week && stamp < today) full += amount;
    if (stamp < start) continue;
    const d = team.get(dex.id), day = days[(stamp - start) / DAY];
    day.total += amount; day.by[d.id] = round(amount);
    d.period_total += amount; d.runs += runs;
    if (stamp === today) d.spent_today = round(amount);
  }
  const dexes = [...team.values()];
  for (const day of days) day.total = round(day.total);
  for (const d of dexes) d.period_total = round(d.period_total);
  return { days, dexes, top: tasks.results, month: { to_date: round(mtd), projected: round(mtd + full / 7 * days_left), days_left } };
}

const SQL = 'CREATE TABLE IF NOT EXISTS dex_budget_alerts(dex_id INTEGER NOT NULL,day TEXT NOT NULL,level INTEGER NOT NULL,PRIMARY KEY(dex_id,day,level))';
const ensureAlerts = env => schemaOnce(env, 'dexcost', SQL, () => env.DB.prepare(SQL).run());
export async function pruneAlerts(env, now) {
  await ensureAlerts(env);
  await env.DB.prepare('DELETE FROM dex_budget_alerts WHERE day<?').bind(dateKey(now - 14 * DAY)).run();
}

export async function budgetWatch(env, d, push = sendPush) {
  try {
    const start = dayStart(Date.now()), spent = await spentToday(env, d.id, d.user_id, start);
    if (!(d.budget > 0 && spent * 100 >= d.budget * 80)) return;
    await ensureAlerts(env);
    // จองสิทธิ์ก่อนส่ง กันงานที่จบพร้อมกันแจ้งซ้ำ
    for (const level of [80, 100]) {
      if (spent * 100 < d.budget * level) break;
      const sent = await env.DB.prepare('INSERT OR IGNORE INTO dex_budget_alerts(dex_id,day,level) VALUES (?,?,?)').bind(d.id, dateKey(start), level).run();
      if (sent.meta.changes) await push(env, d.user_id, { title: 'OpenDex · Spending', body: level === 80 ? `${d.name} used 80% of today's ฿${d.budget} budget` : `${d.name} reached today's budget; new work waits until midnight`, url: '/dex?view=spending', kind: 'limit' });
    }
  } catch (e) { console.log('dex budget', e.message); } // แจ้งเตือนพลาดต้องไม่ทำให้งานล้ม
}
