// ถามกลับก่อนเริ่มงานใหญ่ (Agent เบื้องหลัง / Deep research / งานของ Dex)
// งานพวกนี้ทำต่อเองตอนผู้ใช้ไม่อยู่และถามกลางทางไม่ได้ ถ้าโจทย์ขาดตัวเลือกที่เปลี่ยนผลงานมาก ให้ถามสั้น ๆ แบบกดเลือกก่อนเริ่ม
// โมเดลถูกตอบ JSON · พังหรือช้าเกิน = ไม่ถาม (หน้าเว็บเริ่มงานต่อเลย ไม่ขวางผู้ใช้)
import { allowedModels, isUncen, json, limited, planOf, usageStatus } from './core.js';
import { callModel, fallbackFor, logUsage, modelDown } from './ai.js';
import { event, getSetting } from './billing.js';

export const CLARIFY_MARK = '[คำตอบก่อนเริ่มงาน]';
const KINDS = { agent: 'a background coding agent that edits the files of a web project', research: 'a background research agent that searches the web and writes a report', dex: 'a background AI teammate (a "Dex") that works on the task alone' };

export const CLARIFY_SYS = `You review a task before an AI agent starts it in the background. The agent cannot ask the user anything once it starts.
Decide whether the task is missing a decision that would substantially change the result: scope, audience, style or look, data source, technology, output format, length, or a must-have.
Return {"questions":[]} when the task is clear enough, when a sensible default obviously exists, or when the task is small.
Otherwise return 1 to 3 questions. Each question has 2 to 4 short options. Put your recommended default first.
Never ask about something the task already states. Never ask for secrets, passwords, personal data or permission. Never ask "are you sure".
Write the questions and options in the same language as the task. Keep each question under 90 characters and each option under 40.
Reply with JSON only, no prose: {"questions":[{"q":"...","options":["...","..."]}]}`;

const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// อ่าน JSON จากคำตอบโมเดล (อาจมี <think> หรือ ``` ห่อ) · คืนเฉพาะคำถามที่ใช้ได้ สูงสุด 3 ข้อ
export function parseQuestions(raw) {
  const s = String(raw || '').replace(/<think>[\s\S]*?<\/think>/g, ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return [];
  let o; try { o = JSON.parse(s.slice(a, b + 1)); } catch { return []; }
  const out = [];
  for (const x of Array.isArray(o?.questions) ? o.questions : []) {
    const q = clip(x?.q, 140), opts = [...new Set((Array.isArray(x?.options) ? x.options : []).map(y => clip(y, 60)).filter(Boolean))].slice(0, 4);
    if (q.length >= 4 && opts.length >= 2) out.push({ q, options: opts });
    if (out.length >= 3) break;
  }
  return out;
}

// ไม่ต้องเรียกโมเดล: ตอบไปแล้ว หรือสั้น/ยาวจนไม่ใช่งานที่ควรถาม
export function skipClarify(text) {
  const t = String(text || '').trim();
  return t.length < 10 || t.includes(CLARIFY_MARK);
}

export function clarifyUser(kind, text, files) {
  const list = (Array.isArray(files) ? files : []).map(f => clip(f, 120)).filter(Boolean).slice(0, 60);
  return `Agent: ${KINDS[kind] || KINDS.agent}\n${list.length ? `Files in the project: ${list.join(', ')}\n` : ''}\nTask:\n${String(text).slice(0, 4000)}`;
}

// โมเดลประหยัดสำหรับงานเล็กของระบบ (ถามกลับก่อนเริ่มงาน, แก้คำต่างภาษาที่หลุดใน mend.js): ตัวที่แอดมินตั้ง → ตัวที่งานนั้นขอ (like) → Haiku → DeepSeek 4.1 Flash → ตัวคูณต่ำสุดของแพลน
// ต้องเป็นตัวที่คิดสั้นได้: ตัวที่มีแต่ระดับ high (DeepSeek 4.1 Flash 1214) คิดจนหมดโทเคนหรือหมดเวลา ถามกลับพลาดหนึ่งในสาม ซ่อมคำไม่ทันเลย (วัด 31 ธ.ค. 2569) · ไม่ใช้โมเดล Uncen กับงานของโมเดลปกติ
export async function smallModel(env, plan, like = null) {
  const all = (await allowedModels(env, plan._planIds || plan.id)).filter(x => !['image', 'embedding'].includes(x.provider)), set = +(await getSetting(env, 'clarify_model')), calm = all.filter(x => !isUncen(x)), quick = calm.filter(x => /low|minimal|instant/.test(x.effort_levels || 'low')), ms = quick.length ? quick : calm.length ? calm : all;
  const named = re => ms.find(x => re.test(x.name)), pick = all.find(x => x.id === set) || like && named(like) || named(/haiku/i) || named(/deepseek.*4\.1.*flash/i) || [...ms].sort((a, c) => a.multiplier - c.multiplier)[0];
  return pick ? env.DB.prepare('SELECT * FROM models WHERE id=?').bind(pick.id).first() : null;
}
// ถามโมเดลประหยัดหนึ่งครั้งภายใน ms · ช่องของมันล่มอยู่หรือล่มตอนถาม = ถามตัวสำรองต่อในเวลาที่เหลือ (เดิมรอจนหมดเวลาแล้วไม่ได้อะไร) และจดไว้ให้ตัวตัดวงจรเห็น ครั้งต่อไปไม่ต้องรอ · m ที่คืน = ตัวที่ตอบ
export async function askSmall(env, u, m, content, { system, maxTokens, ms }) {
  const end = Date.now() + ms; if (await modelDown(env, m.id)) m = await fallbackFor(env, m) || m;
  for (let hop = 0; ; hop++) {
    let out = '', us = null;
    try { for await (const e of callModel(env, m, [{ role: 'user', content }], { effort: m.effort && m.effort !== 'none' ? 'low' : null, system, maxTokens, userId: u.id, signal: AbortSignal.timeout(Math.max(1, end - Date.now())) })) { if (e.back) out = ''; if (e.t) out += e.t; if (e.usage) us = e.usage; } }
    catch (e) {
      const down = !out.trim() && /^upstream (429|5\d\d)\b/.test(e.message); if (down) await event(env, 'error', m.id, 'helper: ' + e.message.slice(0, 200)).catch(() => {});
      const next = down && !hop && end - Date.now() > 3000 ? await fallbackFor(env, m).catch(() => null) : null; if (next) { m = next; continue; }
    }
    return { out, us, m };
  }
}
export async function clarifyApi(req, env, u) {
  const b = await req.json().catch(() => ({})), text = String(b.text || '').trim(), kind = KINDS[b.kind] ? b.kind : 'agent';
  if (skipClarify(text) || (await getSetting(env, 'clarify_on')) === '0') return json({ questions: [] });
  const plan = await planOf(env, u), st = await usageStatus(env, u, plan);
  if (st.pct4h >= 100 || st.pctWeek >= 100) return json({ questions: [] }); // ลิมิตเต็ม: ไม่ถาม ให้ endpoint ของงานจริงตอบเรื่องลิมิตเอง
  if (await limited(env, 'clarify:' + u.id, 40, 3600e3)) return json({ questions: [] });
  const m = await smallModel(env, plan); if (!m) return json({ questions: [] });
  let files = [];
  if (kind === 'agent' && +b.project_id) files = (await env.DB.prepare('SELECT f.path FROM project_files f JOIN projects p ON p.id=f.project_id WHERE f.project_id=? AND p.user_id=? ORDER BY f.path LIMIT 60').bind(+b.project_id, u.id).all().catch(() => ({ results: [] }))).results.map(r => r.path);
  const r = await askSmall(env, u, m, clarifyUser(kind, text, files), { system: CLARIFY_SYS, maxTokens: 600, ms: 14e3 });
  if (r.us) await logUsage(env, u.id, r.m, r.us, { plan }).catch(() => {});
  return json({ questions: parseQuestions(r.out) });
}

// ใช้ได้ทั้งหน้าเว็บและเทสต์: รวมคำตอบเป็นข้อความต่อท้ายคำสั่งงาน
export function withAnswers(text, answers) {
  const rows = (Array.isArray(answers) ? answers : []).filter(a => a && clip(a.a, 300)).map(a => `- ${clip(a.q, 140)}: ${clip(a.a, 300)}`);
  return rows.length ? `${String(text).trim()}\n\n${CLARIFY_MARK}\n${rows.join('\n')}` : String(text).trim();
}
