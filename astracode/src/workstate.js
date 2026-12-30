// งานของคุณ: แชต Code งานบน Cloud และ OpenDex อยู่ในรายการเดียว บอกว่ากำลังทำ รอคุณ หรือเสร็จแล้วยังไม่ได้เปิดดู
// ตาราง work_state มีแถวเฉพาะเรื่องที่ยังไม่จบ: c<แชต> run | done | fail · เปิดดูแล้วลบแถว · งานที่มีตารางของตัวเอง (a w j d) อ่านสถานะสด แล้วเก็บแค่ seen
// ไม่เรียกโมเดล ไม่เพิ่มค่าใช้จ่าย · พังแล้วต้องไม่ทำให้คำตอบพังตาม (ทุกการเขียนกลืน error เอง)
import { err, json, limited, schemaOnce } from './core.js';

// ห้ามใช้ WITHOUT ROWID: การสำรองรายวัน (backup.js) อ่านทุกตารางตาม rowid
const SQL = 'CREATE TABLE IF NOT EXISTS work_state (user_id INTEGER NOT NULL, k TEXT NOT NULL, st TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, k))';
export const ensureWorkState = env => schemaOnce(env, 'workstate', SQL, () => env.DB.prepare(SQL).run());
const quiet = p => p.catch(e => console.log('workstate', e.message));
const STALE = 20 * 60e3; // คำตอบหนึ่งรอบอยู่ได้ไม่เกิน 15 นาที: นานกว่านี้ = ตัวรันหายไปกลางทาง
const DAY = 864e5, KEEP = 3 * DAY, MAX = 40; // เสร็จแล้วไม่เปิดดูเกินสามวัน ไม่ต้องตามต่อ

/** คำตอบนี้ต้องติดตามไหม: เฉพาะแชตที่ผู้ใช้เห็นในรายการ */
const tracked = J => !!J?.cid && !J.bg && !J.eph && !J.sub && !J.dex && !J.dexPolicy && !J.studio;
const going = new WeakMap(); // งาน → เวลาเริ่มที่จดลงตารางแล้ว: คำตอบที่จบเร็วต้องรอให้แถวเริ่มเขียนเสร็จก่อน
export function begin(env, J) {
  if (!tracked(J)) return null;
  const p = quiet((async () => {
    await ensureWorkState(env); const at = Date.now();
    await env.DB.prepare("INSERT INTO work_state (user_id,k,st,at) VALUES (?1,?2,'run',?3) ON CONFLICT(user_id,k) DO UPDATE SET st='run', at=?3").bind(J.u.id, 'c' + J.cid, at).run(); return at;
  })()); going.set(J, p); return p;
}
/** seen = มีหน้าจออ่านถึงท้ายคำตอบแล้ว หรือผู้ใช้กดหยุดเอง · เทียบเวลาเริ่ม: รอบเก่าที่เพิ่งปิดตัวต้องไม่ทับรอบใหม่ของแชตเดียวกัน */
export const finish = (env, J, { failed = false, seen = false } = {}) => going.has(J) ? quiet((async () => {
  const at = await going.get(J); going.delete(J); if (!at) return;
  if (seen) await env.DB.prepare("DELETE FROM work_state WHERE user_id=? AND k=? AND st='run' AND at=?").bind(J.u.id, 'c' + J.cid, at).run();
  else await env.DB.prepare("UPDATE work_state SET st=?, at=? WHERE user_id=? AND k=? AND st='run' AND at=?").bind(failed ? 'fail' : 'done', Date.now(), J.u.id, 'c' + J.cid, at).run();
})()) : null;
/** งานที่ไม่ได้ผ่าน runChat แต่ผลอยู่ในแชต (Agent บนคอม) */
export const mark = (env, uid, k, st) => quiet((async () => { await ensureWorkState(env); await env.DB.prepare('INSERT INTO work_state (user_id,k,st,at) VALUES (?1,?2,?3,?4) ON CONFLICT(user_id,k) DO UPDATE SET st=?3, at=?4').bind(uid, k, st, Date.now()).run(); })());
/** เปิดแชตดูแล้ว (แอปมือถือเรียกตอนโหลดข้อความ) */
export const opened = (env, uid, cid) => quiet((async () => { await ensureWorkState(env); await env.DB.prepare("DELETE FROM work_state WHERE user_id=? AND k=? AND st IN ('done','fail')").bind(uid, 'c' + cid).run(); })());

const clean = t => String(t || '').replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '').trim();
const ORDER = { ask: 0, fail: 1, done: 1, run: 2 };
const OVER = new Set(['done', 'failed']);

/** รายการทั้งหมด: รอคุณก่อน แล้วเสร็จหรือไม่สำเร็จ แล้วกำลังทำ · { items: [{ k, src, st, at, title, project, url, note, chat_id }] } */
export async function workList(env, u, waiting) {
  await ensureWorkState(env);
  const DB = env.DB, now = Date.now(), all = (sql, ...a) => DB.prepare(sql).bind(...a).all().then(r => r.results).catch(e => { if (!/no such (table|column)/i.test(e.message)) console.log('worklist', e.message); return []; }); // ตารางของฟีเจอร์ที่ยังไม่มีใครใช้ = ว่าง
  const [rows, bg, desk, agents, cloud, jobs, solo, asks] = await Promise.all([
    all(`SELECT w.k, w.st, w.at, c.id cid, c.title, c.project_id pid, p.name project FROM work_state w LEFT JOIN chats c ON substr(w.k,1,1)='c' AND c.id=CAST(substr(w.k,2) AS INTEGER) AND c.user_id=w.user_id AND c.deleted_at IS NULL LEFT JOIN projects p ON p.id=c.project_id WHERE w.user_id=? ORDER BY w.at DESC LIMIT 200`, u.id),
    all("SELECT b.chat_id cid, MIN(COALESCE(b.started_at,b.created_at)) at, COUNT(*) n, c.title, c.project_id pid, p.name project FROM bg_tasks b JOIN chats c ON c.id=b.chat_id AND c.user_id=b.user_id AND c.deleted_at IS NULL LEFT JOIN projects p ON p.id=c.project_id WHERE b.user_id=? AND b.status IN ('queued','running') GROUP BY b.chat_id", u.id),
    all('SELECT r.chat_id cid, r.updated_at at, c.title, c.project_id pid, p.name project FROM agent_remote r JOIN chats c ON c.id=r.chat_id AND c.user_id=r.user_id AND c.deleted_at IS NULL LEFT JOIN projects p ON p.id=c.project_id WHERE r.user_id=? AND r.running=1 AND r.updated_at>?', u.id, now - 60e3),
    all("SELECT a.id, a.status, a.prompt, a.created_at, a.finished_at, a.chat_id cid, a.project_id pid, p.name project FROM agent_jobs a LEFT JOIN projects p ON p.id=a.project_id WHERE a.user_id=?1 AND a.parent_id IS NULL AND (a.status IN ('queued','running','team','reviewing','plan') OR (a.status IN ('done','failed') AND a.finished_at>?2)) ORDER BY a.id DESC LIMIT 20", u.id, now - KEEP),
    all("SELECT id, title, status, updated_at at FROM cowork_tasks WHERE user_id=?1 AND (status IN ('running','queued') OR (status IN ('idle','error') AND updated_at>?2)) ORDER BY updated_at DESC LIMIT 20", u.id, now - KEEP),
    all("SELECT id, thread, title, status, created_at, done_at FROM dex_jobs WHERE user_id=?1 AND (status='running' OR (status='done' AND done_at>?2)) ORDER BY id DESC LIMIT 20", u.id, now - KEEP),
    all("SELECT i.id, i.dex_id, i.title, i.status, i.created_at, i.done_at, d.name dex FROM dex_items i JOIN dexes d ON d.id=i.dex_id WHERE i.user_id=?1 AND i.kind='task' AND i.job_id IS NULL AND d.role<>'character' AND (i.status IN ('queued','working') OR (i.status IN ('done','failed') AND i.done_at>?2) OR (i.status='waiting' AND EXISTS (SELECT 1 FROM dex_runs r WHERE r.task_id=i.id AND r.user_id=i.user_id AND (r.status IN ('queued','running') OR (r.status='paused' AND r.resume_at IS NOT NULL))))) ORDER BY i.id DESC LIMIT 20", u.id, now - KEEP), // waiting = คอมหรือเครื่องคลาวด์กำลังทำอยู่ (รวมบัญชีของลูกค้าที่รอลิมิตรีเซ็ต) · ระหว่างรออนุมัติมีแถว "รอคุณ" แทน
    Promise.resolve(waiting).catch(() => [])]);
  const own = new Map(rows.filter(r => r.k[0] !== 'c').map(r => [r.k, r])), out = new Map();
  const put = x => { const had = out.get(x.k); if (!had || ORDER[x.st] < ORDER[had.st]) out.set(x.k, { ...had, ...x }); };
  const chat = (r, st, at, note) => ({ k: 'c' + r.cid, src: r.pid ? 'code' : 'chat', st, at, title: clean(r.title), ...(r.pid ? { project: r.project || '' } : {}), url: r.pid ? `/code?p=${r.pid}&s=${r.cid}` : '/chat?id=' + r.cid, chat_id: r.cid, ...(note ? { note } : {}) });
  // งานที่เสร็จแล้วของตารางอื่น: โชว์จนกว่าผู้ใช้จะเปิดหรือติ๊ก (seen ใหม่กว่าเวลาเสร็จ)
  const fresh = (k, at) => !(own.get(k)?.st === 'seen' && own.get(k).at >= at);
  for (const r of rows) if (r.k[0] === 'c' && r.cid) {
    if (r.st === 'run' && now - r.at > STALE) { if (now - r.at < KEEP) put(chat(r, 'fail', r.at)); } else if (r.st === 'run' || now - r.at < KEEP) put(chat(r, r.st, r.at));
  }
  for (const r of bg) { out.delete('c' + r.cid); put(chat(r, 'run', r.at, 'bg:' + r.n)); } // ยังมีงานเบื้องหลังค้าง = แชตนี้ยังไม่จบ แม้คำตอบแรกจบแล้ว
  for (const r of desk) { out.delete('c' + r.cid); put(chat(r, 'run', r.at, 'pc')); }
  for (const a of agents) {
    const k = 'a' + a.id, live = !['done', 'failed'].includes(a.status), at = live ? a.created_at : a.finished_at;
    if (live || fresh(k, at)) put({ k, src: 'cloud', st: a.status === 'plan' ? 'ask' : live ? 'run' : a.status === 'done' ? 'done' : 'fail', at, title: clean(a.prompt).slice(0, 120), project: a.project || '', url: a.project_id || a.pid ? '/code?p=' + a.pid : '/chat?id=' + a.cid, ...(a.status === 'plan' ? { note: 'plan' } : {}) });
  }
  for (const t of cloud) if (['running', 'queued'].includes(t.status) || fresh('w' + t.id, t.at)) put({ k: 'w' + t.id, src: 'cloud', st: t.status === 'idle' ? 'done' : t.status === 'error' ? 'fail' : 'run', at: t.at, title: clean(t.title), url: '/chat?mode=cowork&task=' + t.id });
  for (const j of jobs) if (j.status === 'running' || fresh('j' + j.id, j.done_at)) put({ k: 'j' + j.id, src: 'dex', st: j.status === 'running' ? 'run' : 'done', at: j.done_at || j.created_at, title: clean(j.title), url: '/dex?id=' + j.thread });
  for (const t of solo) if (!OVER.has(t.status) || fresh('d' + t.id, t.done_at)) put({ k: 'd' + t.id, src: 'dex', st: !OVER.has(t.status) ? 'run' : t.status === 'done' ? 'done' : 'fail', at: OVER.has(t.status) ? t.done_at : t.created_at, title: clean(t.title), project: t.dex, url: '/dex?id=' + t.dex_id });
  for (const a of await asks || []) { // กล่องรวม (appapi.js): คำขออนุญาตของแชตเปลี่ยนแถวของแชตนั้น · เรื่องของ Dex มีแถวของตัวเอง
    if (a.kind === 'dex' && a.remember) continue; // Dex ขอจำเรื่องหนึ่ง: ไม่เร่ง ดูในหน้า OpenDex ได้
    if (a.chat_id) { const k = 'c' + a.chat_id, had = out.get(k); out.set(k, { ...(had || { k, src: 'chat', title: clean(a.from), url: a.url, chat_id: a.chat_id }), st: 'ask', at: a.at, note: 'ok:' + String(a.app || '').slice(0, 40) }); }
    else { const id = a.id.split(':'), k = id[0] === 'plan' ? 'j' + id[1] : 'q' + id[1]; out.set(k, { ...(out.get(k) || {}), k, src: 'dex', st: 'ask', at: a.at, title: clean(a.title || a.action), project: a.from, url: a.url, note: a.kind === 'plan' ? 'plan' : a.kind === 'cap' ? 'cap' : 'ok:' + String(a.app || '').slice(0, 40) }); }
  }
  const items = [...out.values()].sort((a, b) => ORDER[a.st] - ORDER[b.st] || b.at - a.at);
  return { items: items.slice(0, MAX), more: Math.max(0, items.length - MAX), now };
}

/** ดูแล้ว: keys = ['c12','w3',…] หรือ all (ทุกเรื่องที่จบแล้ว) · เรื่องที่กำลังทำหรือรอคุณไม่หาย */
async function seen(req, env, u) {
  const b = await req.json().catch(() => ({})), keys = (Array.isArray(b.keys) ? b.keys : []).map(String).filter(k => /^[acdjw]\d{1,15}$/.test(k)).slice(0, 100);
  if (!keys.length) return err('ไม่มีรายการ');
  if (await limited(env, 'workseen:' + u.id, 600, 3600e3)) return err('กดถี่เกินไป รอสักครู่', 429);
  await ensureWorkState(env); const now = Date.now();
  await env.DB.batch(keys.map(k => k[0] === 'c' ? env.DB.prepare("DELETE FROM work_state WHERE user_id=? AND k=? AND (st<>'run' OR at<?)").bind(u.id, k, now - STALE)
    : env.DB.prepare("INSERT INTO work_state (user_id,k,st,at) VALUES (?1,?2,'seen',?3) ON CONFLICT(user_id,k) DO UPDATE SET st='seen', at=?3").bind(u.id, k, now)));
  return json({ ok: true });
}
export async function workApi(req, env, u, path) {
  if (path === '/api/work' && req.method === 'GET') { const { waitingItems } = await import('./appapi.js'); return json(await workList(env, u, waitingItems(env, u)), 200, { 'cache-control': 'no-store' }); }
  if (path === '/api/work/seen' && req.method === 'POST') return seen(req, env, u);
  if (path === '/api/work/mark' && req.method === 'POST') { // หน้าเว็บบอกว่า Agent บนคอมจบแล้วโดยที่ผู้ใช้ไม่ได้เปิดแชตนั้นอยู่
    const b = await req.json().catch(() => ({})), id = +b.chat_id; if (!(id > 0) || !['done', 'fail'].includes(b.st)) return err('ข้อมูลไม่ถูกต้อง');
    if (await limited(env, 'workmark:' + u.id, 120, 3600e3) || !await env.DB.prepare('SELECT 1 FROM chats WHERE id=? AND user_id=? AND deleted_at IS NULL').bind(id, u.id).first()) return err('ไม่พบแชต', 404);
    await mark(env, u.id, 'c' + id, b.st); return json({ ok: true });
  }
  return null;
}
/** งานรายวัน: แถวที่ไม่มีใครเปิดดู และแถว seen ของงานที่พ้นช่วงแสดงแล้ว */
export const pruneWork = env => env.DB.prepare('DELETE FROM work_state WHERE at<?').bind(Date.now() - KEEP - DAY).run().catch(() => {});
