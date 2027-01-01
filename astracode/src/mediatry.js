// งานทดลองสร้างรูปและคลิปที่เจ้าของอนุมัติไว้ · อ่านจาก settings.media_try (JSON ใน D1) ไม่มีหน้าเว็บหรือ API ให้ลูกค้าเรียก
// { uid: บัญชีทดสอบ, max: เพดานรวมเป็นบาท, jobs: [{ kind, path, cost, body: { model, prompt, … }, refs: ช่องที่ใส่รูปตัวอย่าง }] }
// ผลเก็บเป็นแถวใน videos ของบัญชีทดสอบ (ไม่คิดเงิน) ตัวจับเวลาเดิมของวิดีโอรับช่วงต่อ: ตามงาน ตรวจผลงาน เก็บไฟล์
import { getSettings } from './billing.js';
import { mediaPost, wallCheck, withFiles } from './mediawall.js';
import { providers } from './provider.js';
import { ensureVideos } from './video.js';

const MAX_JOBS = 12, PATHS = new Set(['/v1/videos', '/v1/images/generations', '/v1/images/edits']);
const setTo = (env, k, v) => env.DB.prepare('INSERT INTO settings (key,value) VALUES (?1,?2) ON CONFLICT(key) DO UPDATE SET value=?2').bind(k, v).run();

export async function mediaTry(env) {
  if (!(await env.DB.prepare("SELECT 1 FROM settings WHERE key='media_try'").first())) return null;
  // หยิบคำสั่งออกในคำสั่งเดียว: สองรอบชนกันหรือ Worker ดับกลางทาง งานก็ไม่ถูกส่งซ้ำ (งานพวกนี้เสียเงินจริง)
  const took = await env.DB.prepare("DELETE FROM settings WHERE key='media_try' RETURNING value").first(); if (!took) return null;
  const end = async o => { await setTo(env, 'media_try_out', JSON.stringify({ at: Date.now(), ...o })); return o; };
  let o; try { o = JSON.parse(took.value); } catch { return end({ err: 'JSON เสีย' }); }
  const jobs = (Array.isArray(o.jobs) ? o.jobs : []).filter(j => PATHS.has(j?.path) && j.body?.model && j.body?.prompt), sum = jobs.reduce((a, j) => a + (+j.cost > 0 ? +j.cost : Infinity), 0);
  if (!jobs.length || jobs.length > MAX_JOBS || !(+o.uid > 0)) return end({ err: 'รายการไม่ถูกต้อง' });
  if (!(sum <= +o.max)) return end({ err: `รวม ฿${sum} เกินเพดาน ฿${o.max}` });
  const s = await getSettings(env, ['video_key_name']), key = env[s.video_key_name || 'VIDEO_KEY'], base = (await providers(env)).api; if (!key || !base) return end({ err: 'ยังไม่มี key หรือที่อยู่ผู้ให้บริการ' });
  await ensureVideos(env); const out = [];
  for (const j of jobs) {
    const row = { model: j.body.model, cost: +j.cost }, kind = j.kind === 'image' ? 'image' : 'video', slot = j.refs || 'images';
    try {
      const refs = [].concat(j.body[slot] || []), pass = await wallCheck(env, { id: +o.uid }, { prompt: j.body.prompt, refs, door: 'try', kind }), t0 = Date.now();
      const r = await mediaPost(env, pass, base + j.path, { ...withFiles(j.path, { ...j.body, ...(refs.length ? { [slot]: [...pass.refs] } : {}) }), headers: { authorization: 'Bearer ' + key }, timeout: 60e3 }), text = await r.text();
      let d = {}; try { d = JSON.parse(text); } catch { /* ตอบไม่ใช่ JSON */ } Object.assign(row, { status: r.status, ms: Date.now() - t0, said: text.slice(0, 500) });
      if (r.ok && d.id) row.id = (await env.DB.prepare("INSERT INTO videos (user_id,prompt,aspect,status,upstream_id,charged,cost,created_at,updated_at,duration,model,kind,res) VALUES (?,?,?,'processing',?,0,?,?,?,?,?,?,?) RETURNING id")
        .bind(+o.uid, j.body.prompt, String(j.body.aspect_ratio || j.body.size || ''), String(d.id), +j.cost, Date.now(), Date.now(), +j.body.duration || null, j.name || 'try', kind, j.body.resolution || null).first()).id;
    } catch (e) { row.err = String(e?.message || e).slice(0, 200); }
    out.push(row);
  }
  return end({ sum, out });
}
