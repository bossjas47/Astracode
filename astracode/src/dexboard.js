// กระดานงานของ OpenDex: จอเล็กของงานที่กำลังทำ หนึ่งจอต่องาน (ขั้นล่าสุด รูปล่าสุด ข้อความล่าสุด) อ่านจากแถวเดียวกับ War Room ในคำสั่งเดียว
// การ์ดในช่องอื่นหน้าเว็บมีข้อมูลครบแล้วจาก /api/dex · หน้าเว็บถามทุก ~2.5 วิเฉพาะตอนเปิดกระดานอยู่และมีงานวิ่ง
import { ensureLive, lightStep, shownOf, unfence } from './dexlive.js';
import { limOf, viaOf } from './dexaccts.js';

const TAIL = 420, parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const JSON_OK = 'CASE WHEN l.idx<-1 AND json_valid(l.text) THEN';
/** done = ขอสิ่งที่ใช้กับการ์ดที่เสร็จแล้วด้วย (รูปล่าสุด และใครตรวจ) หน้าเว็บขอเมื่อมีงานเสร็จเพิ่มเท่านั้น */
export async function boardView(env, uid, done = false, now = Date.now()) {
  await ensureLive(env); const DB = env.DB;
  const [tasks, rows, runs, over] = await Promise.all([
    DB.prepare("SELECT id, started_at FROM dex_items WHERE user_id=? AND kind='task' AND status='working' ORDER BY id DESC LIMIT 12").bind(uid).all(),
    DB.prepare(`SELECT l.task_id, l.idx, l.status, l.chars, l.updated_at, l.started_at, CASE WHEN l.idx>=-1 THEN l.tail END tail, CASE WHEN l.idx=-1 THEN l.task END note,
      ${JSON_OK} json_extract(l.text,'$[#-1]') END step, ${JSON_OK} (SELECT json_extract(value,'$.p') FROM json_each(l.text) WHERE json_extract(value,'$.p') IS NOT NULL ORDER BY key DESC LIMIT 1) END pics
      FROM dex_lanes l WHERE l.task_id IN (SELECT id FROM dex_items WHERE user_id=?1 AND kind='task' AND status='working' ORDER BY id DESC LIMIT 12) ORDER BY l.task_id, l.idx`).bind(uid).all(),
    DB.prepare("SELECT id, task_id, dex_id, place, status, progress, started_at, shot_at, acct, via, why, lim, resume_at, CASE WHEN task_id IS NULL THEN substr(task,1,120) END title FROM dex_runs WHERE user_id=? AND status IN ('queued','running','paused') ORDER BY status='paused', id DESC LIMIT 20").bind(uid).all(),
    done ? DB.prepare(`SELECT l.task_id, (SELECT json_extract(value,'$.p') FROM json_each(l.text) WHERE json_extract(value,'$.p') IS NOT NULL ORDER BY key DESC LIMIT 1) pics,
      (SELECT json_extract(value,'$.app') FROM json_each(l.text) WHERE json_extract(value,'$.k')='chk' AND json_extract(value,'$.st')='ok' ORDER BY key DESC LIMIT 1) chk
      FROM dex_lanes l WHERE l.idx=-2 AND json_valid(l.text) AND l.task_id IN (SELECT id FROM dex_items WHERE user_id=? AND kind='task' AND status='done' AND done_at>? ORDER BY id DESC LIMIT 24)`).bind(uid, now - 3 * 864e5).all() : { results: [] }]);
  if (runs.results.some(r => r.place === 'desktop' && r.status === 'running')) await DB.prepare('UPDATE dex_desk SET look=?1 WHERE user_id=?2 AND COALESCE(look,0)<?1-12000').bind(now, uid).run(); // แอปบนคอมส่งภาพเฉพาะตอนที่มีคนเปิดกระดานดูอยู่
  const live = {}, pic = s => { const p = parse(s, []).find(([, u]) => /^\/api\/img\//.test(u)); return p ? { v: p[0], u: p[1] } : null; };
  for (const t of tasks.results) {
    const mine = rows.results.filter(r => r.task_id === t.id), head = mine.find(r => r.idx === -1), help = mine.filter(r => r.idx >= 0), busy = help.filter(r => r.status === 'working');
    // ผู้ช่วยทำอยู่ = ดูผู้ช่วยที่เพิ่งขยับล่าสุด · นอกนั้นดู Dex หลัก
    const who = busy.sort((a, b) => b.updated_at - a.updated_at)[0], steps = mine.find(r => r.idx === (who ? -(3 + who.idx) : -2)), step = parse(steps?.step, null);
    const text = who ? unfence(who.tail) : shownOf(String(head?.tail || '')).trimEnd();
    live[t.id] = { stage: head?.status || 'think', at: t.started_at || head?.started_at || now, step: step && { ...lightStep(step), p: undefined }, fresh: !!step?.p, pic: pic(steps?.pics) || pic(mine.find(r => r.idx === -2)?.pics), tail: String(text || '').slice(-TAIL), chars: (who || head)?.chars || 0, code: !!who, note: head?.note || null, ...(help.length ? { help: [help.length - busy.length, help.length] } : {}) };
  }
  // needs = ลิมิตของบัญชีลูกค้าเต็มหรือหลุดล็อกอิน และรอให้เลือกทางไปต่อ (ช่อง "Needs you") · รอเวลารีเซ็ตอยู่ = ไม่ต้องทำอะไร
  const work = runs.results.map(({ via, ...r }) => ({ ...r, acct: viaOf({ ...r, via }), lim: limOf(r), needs: r.status === 'paused' && !r.resume_at }));
  return { live, runs: work, ...(done ? { done: Object.fromEntries(over.results.map(r => [r.task_id, { pic: pic(r.pics), chk: r.chk || null }])) } : {}), now };
}
