import { secretGate } from './dexvault.js';
// ตั้งเวลาสั่งงานในเธรดเดิม แยกจากรอบตรวจเว็บของตัวเฝ้า
import { BKK, err, json, limited, planOf, schemaOnce } from './core.js';
import { notify } from './dexnotify.js';
import { dexAllowed, ensure, kick, newTask, say, spentToday } from './dex.js';
import { setOf } from './dexaccts.js';

const DAYS = 'sun mon tue wed thu fri sat'.split(' '), GAP = 20 * 3600e3;
const TABLES = [
  'CREATE TABLE IF NOT EXISTS dex_schedules (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, dex_id INTEGER NOT NULL REFERENCES dexes(id) ON DELETE CASCADE, title TEXT NOT NULL, prompt TEXT NOT NULL, days TEXT NOT NULL, hour INTEGER NOT NULL, minute INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1, last_run INTEGER, next_run INTEGER NOT NULL, runs INTEGER NOT NULL DEFAULT 0, fails INTEGER NOT NULL DEFAULT 0, paused_reason TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS dex_sched_due ON dex_schedules(active,next_run)',
  'CREATE INDEX IF NOT EXISTS dex_sched_owner ON dex_schedules(user_id,dex_id)',
  'CREATE TABLE IF NOT EXISTS dex_sched_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, schedule_id INTEGER NOT NULL REFERENCES dex_schedules(id) ON DELETE CASCADE, user_id INTEGER NOT NULL, task_id INTEGER, status TEXT NOT NULL, note TEXT, at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS dex_sched_history ON dex_sched_runs(schedule_id,id)',
  'CREATE INDEX IF NOT EXISTS dex_sched_pending ON dex_sched_runs(status,id)',
  'CREATE INDEX IF NOT EXISTS dex_sched_age ON dex_sched_runs(at)'
];
async function setup(env) {
  await ensure(env);
  return schemaOnce(env, 'dexsched', JSON.stringify(TABLES), () => env.DB.batch(TABLES.map(q => env.DB.prepare(q))));
}
export async function pruneSchedules(env, now) {
  await setup(env);
  await env.DB.prepare('DELETE FROM dex_sched_runs WHERE at<?').bind(now - 60 * 864e5).run();
}

// ใช้ปฏิทินไทยแบบ UTC+7 คงที่ เลือกรอบถัดไปหลัง now เสมอ
export function computeNext(s, now) {
  const d = new Date(now + BKK), days = s.days.split(',');
  d.setUTCHours(s.hour, s.minute, 0, 0);
  for (let i = 0; i <= 7; i++, d.setUTCDate(d.getUTCDate() + 1)) {
    const w = d.getUTCDay(), at = d.getTime() - BKK;
    if (at > now && (s.days === 'daily' || (s.days === 'weekdays' && w >= 1 && w <= 5) || days.includes(DAYS[w]))) return at;
  }
}
const next = (s, now) => computeNext(s, Math.max(now, (s.last_run ?? -GAP) + GAP - 1));

// อ่านผลจริงหลังงานจบ รวมงานที่รอเครื่องอยู่ด้วย · เปลี่ยนสถานะพร้อมตัวนับ กัน cron ซ้อนนับซ้ำ
async function settle(env, now) {
  const DB = env.DB, rows = (await DB.prepare(`SELECT r.*, t.status outcome FROM dex_sched_runs r JOIN dex_items t ON t.id=r.task_id AND t.user_id=r.user_id
    WHERE r.status='queued' AND t.status IN ('done','failed','stopped') ORDER BY r.id LIMIT 60`).all()).results;
  for (const r of rows) {
    const failed = +(r.outcome === 'failed');
    const [result] = await DB.batch([
      DB.prepare(`UPDATE dex_schedules SET fails=(fails+1)*?1, active=CASE WHEN ?1 AND fails>=2 THEN 0 ELSE active END,
        paused_reason=CASE WHEN ?1 AND fails>=2 AND active THEN 'failed 3 times' ELSE paused_reason END, updated_at=?2
        WHERE id=?3 AND user_id=?4 AND EXISTS(SELECT 1 FROM dex_sched_runs WHERE id=?5 AND status='queued') RETURNING dex_id,title,fails,paused_reason`).bind(failed, now, r.schedule_id, r.user_id, r.id),
      DB.prepare("UPDATE dex_sched_runs SET status=? WHERE id=? AND user_id=? AND status='queued'").bind(r.outcome, r.id, r.user_id)
    ]);
    const s = result.results[0];
    if (s?.fails === 3 && s.paused_reason === 'failed 3 times') await notify(env, r.user_id, 'failed', { title: 'Schedule paused', body: s.title + ' failed 3 times', dexId: s.dex_id });
  }
}

async function fire(env, s, now, manual = false) {
  const DB = env.DB, uid = s.user_id;
  const u = await DB.prepare('SELECT * FROM users WHERE id=? AND banned=0').bind(uid).first();
  if (!u || !await dexAllowed(env, u, await planOf(env, u))) {
    await DB.prepare("UPDATE dex_schedules SET active=0,paused_reason='plan',updated_at=? WHERE id=? AND user_id=?").bind(now, s.id, uid).run();
    return err('OpenDex access required', 403);
  }
  const blocked = secretGate(s.prompt, s.title);
  if (blocked) {
    if (!manual) await DB.prepare("UPDATE dex_schedules SET active=0,paused_reason='Check for keys',updated_at=? WHERE id=? AND user_id=?").bind(now, s.id, uid).run();
    return blocked;
  }
  const d = await DB.prepare('SELECT * FROM dexes WHERE id=? AND user_id=?').bind(s.dex_id, uid).first();
  if (!d?.active && manual) return err('Resume this Dex first', 409);
  const note = !d?.active ? 'Dex is paused' : !setOf(d) && await spentToday(env, d.id, uid) >= d.budget ? "today's budget is used" : null;
  // จองรอบก่อนเข้าคิว ตรวจทั้งเวลาและเวอร์ชัน เผื่อมีคนแก้ตารางระหว่างนั้น
  if (!manual) {
    const claimed = await DB.prepare(`UPDATE dex_schedules SET last_run=?,next_run=?,runs=runs+?,updated_at=?
      WHERE id=? AND user_id=? AND active=1 AND next_run=? AND updated_at=? AND (last_run IS NULL OR last_run<=?) RETURNING id`)
      .bind(now, next({ ...s, last_run: now }, now), +!note, now, s.id, uid, s.next_run, s.updated_at, now - GAP).first();
    if (!claimed) return;
  } else if (!note && !await DB.prepare('UPDATE dex_schedules SET runs=runs+1 WHERE id=? AND user_id=? RETURNING id').bind(s.id, uid).first()) return err('Schedule not found', 404);
  const task = note ? null : await newTask(env, d, uid, s.prompt, { thread: d.id, title: s.title });
  const status = task ? 'queued' : 'skipped', task_id = task?.id ?? null;
  await DB.prepare('INSERT INTO dex_sched_runs(schedule_id,user_id,task_id,status,note,at) VALUES(?,?,?,?,?,?)').bind(s.id, uid, task_id, status, note, now).run();
  if (task) {
    await say(env, uid, d.id, d.id, 'note', 'Scheduled: ' + s.title);
    await kick(env, uid);
  } else if (d?.active) await notify(env, uid, 'failed', { title: 'Schedule skipped', body: d.name + ' skipped ' + s.title + ': ' + note, dexId: d.id });
  return json({ ok: true, task_id, status, note });
}

export async function runDueSchedules(env, now = Date.now()) {
  await setup(env);
  await settle(env, now);
  const rows = (await env.DB.prepare('SELECT * FROM dex_schedules WHERE active=1 AND next_run<=? AND (last_run IS NULL OR last_run<=?) ORDER BY next_run LIMIT 30').bind(now, now - GAP).all()).results;
  for (const s of rows) {
    try { await fire(env, s, now); } catch (e) { console.log('dex schedule', s.id, e.message); }
  }
}

export async function scheduleApi(req, env, u, path, M) {
  await setup(env);
  const DB = env.DB, uid = u.id, now = Date.now(), id = Number(path.split('/')[4] || 0);
  if (path !== '/api/dex/schedules' && (!Number.isSafeInteger(id) || id < 1)) return err('Schedule not found', 404);
  if (!id && M === 'GET') {
    const params = new URL(req.url).searchParams, dex = params.get('dex');
    if (params.has('upcoming')) return json({ schedules: (await DB.prepare('SELECT s.dex_id,s.title,s.next_run,s.active FROM dex_schedules s JOIN dexes d ON d.id=s.dex_id AND d.user_id=s.user_id WHERE s.user_id=? AND s.active=1 AND d.active=1 ORDER BY s.next_run LIMIT 5').bind(uid).all()).results });
    const schedules = (await DB.prepare('SELECT * FROM dex_schedules WHERE user_id=? AND (? IS NULL OR dex_id=?) ORDER BY next_run').bind(uid, dex, dex).all()).results;
    for (const s of schedules) s.history = (await DB.prepare(`SELECT r.*,t.status task_status FROM dex_sched_runs r LEFT JOIN dex_items t ON t.id=r.task_id AND t.user_id=r.user_id
      WHERE r.schedule_id=? AND r.user_id=? ORDER BY r.id DESC LIMIT 10`).bind(s.id, uid).all()).results;
    return json({ schedules });
  }
  const old = id && await DB.prepare('SELECT * FROM dex_schedules WHERE id=? AND user_id=?').bind(id, uid).first();
  if (id && !old) return err('Schedule not found', 404);
  if (old && M === 'DELETE') {
    await DB.prepare('DELETE FROM dex_schedules WHERE id=? AND user_id=?').bind(id, uid).run();
    return json({ ok: true });
  }
  if (M !== 'POST') return err('Not found', 404);
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object' || Array.isArray(b)) return err('Invalid schedule');
  if (old && b.run_now === true) {
    if (await limited(env, 'dexsched:' + uid, 10, 3600e3)) return err('Limit of 10 manual runs per hour', 429);
    return fire(env, old, now, true);
  }
  const dex = old ? old.dex_id : Number(b.dex_id);
  if (!Number.isSafeInteger(dex) || !await DB.prepare('SELECT id FROM dexes WHERE id=? AND user_id=?').bind(dex, uid).first()) return err('Dex not found', 404);
  const { title, prompt, days, hour, minute = 0, active = true } = { ...old, ...b };
  const blocked = secretGate(prompt, title); if (blocked) return blocked;
  if (typeof title !== 'string' || !title.trim() || title.length > 120 || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000) return err('Enter a title (up to 120 characters) and instructions (up to 2000 characters)');
  if (typeof days !== 'string' || !(['daily','weekdays'].includes(days) || (days.split(',').length <= 7 && days.split(',').every(x => DAYS.includes(x))))) return err('Choose days');
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || ![0,15,30,45].includes(minute) || ![true,false,1,0].includes(active)) return err('Invalid time or status');
  const changed = !old || old.days !== days || old.hour !== hour || old.minute !== minute || (active && !old.active);
  const at = changed ? next({ days, hour, minute, last_run: old?.last_run }, now) : old.next_run;
  if (old) {
    const resume = active && !old.active;
    // ถ้า cron ปิดงานระหว่างแก้ ห้ามเขียนตัวนับเก่าทับผลล่าสุด
    const saved = await DB.prepare('UPDATE dex_schedules SET title=?,prompt=?,days=?,hour=?,minute=?,active=?,next_run=?,fails=?,paused_reason=?,updated_at=? WHERE id=? AND user_id=? AND updated_at=? RETURNING id')
      .bind(title.trim(), prompt.trim(), days, hour, minute, +active, at, resume ? 0 : old.fails, active ? null : old.paused_reason, Math.max(now, old.updated_at + 1), id, uid, old.updated_at).first();
    if (!saved) return err('Schedule changed. Please try again.', 409);
    return json({ ok: true, id });
  }
  const row = await DB.prepare(`INSERT INTO dex_schedules(user_id,dex_id,title,prompt,days,hour,minute,active,next_run,created_at,updated_at)
    SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM dex_schedules WHERE user_id=?)<10 RETURNING id`)
    .bind(uid, dex, title.trim(), prompt.trim(), days, hour, minute, +active, at, now, now, uid).first();
  return row ? json({ ok: true, id: row.id }) : err('Limit of 10 schedules per account', 409);
}
