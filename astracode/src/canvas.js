// Kyber Canvas: AI แก้เฉพาะส่วนที่ลูกค้าเลือกในเอกสาร (หน้ากระดาษข้างแชต) · หักลิมิตแพลนเหมือนงานแปล
import { err, json, limited, planOf, pickBucket, plainErr, usageStatus } from './core.js';
import { sideErr } from './billing.js';
import { callModel, logUsage, fallbackFor, logFallback, FB_HOPS } from './ai.js';
import { pickModel } from './translate.js';

export const CV_MAX = 12000; // ตัวอักษรต่อการแก้หนึ่งครั้ง
export const CV_ACTIONS = {
  shorter: 'Make it shorter and tighter. Keep every fact, number and name.',
  formal: 'Rewrite it in a more formal, professional register.',
  translate: 'Translate it: Thai text becomes natural English, any other language becomes natural Thai.',
  expand: 'Expand it with more detail and explanation. Do not invent facts, numbers or names that are not implied by the text.',
  fix: 'Fix spelling, grammar and punctuation only. Do not change wording or meaning.',
};
// โมเดลบางตัวห่อคำตอบด้วย ``` หรือเครื่องหมายคำพูด: เอาออกเมื่อข้อความเดิมไม่มี
export function cleanRewrite(out, orig) {
  let s = String(out || '').replace(/^\s*\n/, '').replace(/\s+$/, '');
  const f = /^```[\w-]*\n([\s\S]*?)\n?```$/.exec(s); if (f && !/^```/.test(orig.trim())) s = f[1];
  const q = /^(["“])([\s\S]*)(["”])$/.exec(s); if (q && !/^["“]/.test(orig.trim())) s = q[2];
  return s;
}

export async function canvasApi(req, env, u, path, M) {
  if (path !== '/api/canvas/rewrite') return null;
  if (M !== 'POST') return err('not found', 404);
  const b = await req.json().catch(() => ({})), text = String(b.text || '');
  if (!text.trim()) return err('เลือกข้อความก่อน');
  if (text.length > CV_MAX) return err(`เลือกได้ครั้งละไม่เกิน ${CV_MAX.toLocaleString()} ตัวอักษร`, 413);
  const custom = String(b.custom || '').trim().slice(0, 500), how = CV_ACTIONS[b.action] || (custom && `Follow this instruction from the user: ${custom}`);
  if (!how) return err('ไม่รู้จักคำสั่งนี้');
  if (await limited(env, 'cv:' + u.id, 300, 3600e3)) return err('ใช้ถี่เกินไป ลองใหม่ภายหลัง', 429);
  let plan = await planOf(env, u), model = await pickModel(env, plan, b.model_id);
  if (!model) return err('ไม่มีโมเดลที่ใช้ได้', 403);
  if (plan._subs?.length) plan = await pickBucket(env, u, plan, model.id);
  const st = await usageStatus(env, u, plan); if (st.pct4h >= 100 || st.pctWeek >= 100) return json({ error: 'ลิมิตเต็มแล้ว', ...st }, 429);
  const ctxOf = (s, tail) => { s = String(s || ''); return tail ? s.slice(-1500) : s.slice(0, 1500); };
  const sys = `You edit one passage of a document written in Markdown. ${how}
Reply with ONLY the rewritten passage: no preface, no explanation, no quotes, no code fence around it. Keep the Markdown structure of the passage (headings, lists, tables, bold) unless the instruction changes it. Keep the language of the passage unless the instruction is to translate.
The text before and after the passage is context only; never repeat it.`;
  const user = `${b.title ? `Document: ${String(b.title).slice(0, 120)}\n` : ''}<before>\n${ctxOf(b.before, true)}\n</before>\n<passage>\n${text}\n</passage>\n<after>\n${ctxOf(b.after, false)}\n</after>`;
  let out = '', usage = null; const tried = new Set();
  for (let hop = 0; ; hop++) { // โมเดลที่เลือกล่มหรือบัญชีผู้ให้บริการเงินหมด: ไปโมเดลสำรองเหมือนแชต
    try { for await (const e of callModel(env, model, [{ role: 'user', content: user }], { effort: null, system: sys, maxTokens: Math.min(16000, 1500 + text.length * 3), userId: u.id, signal: AbortSignal.timeout(120e3) })) { if (e.back) out = ''; if (e.t) out += e.t; if (e.usage) usage = e.usage; } break; }
    catch (e) {
      const fb = !out && hop < FB_HOPS ? await fallbackFor(env, model, { tried }).catch(() => null) : null;
      if (!fb) { await sideErr(env, model.id, 'canvas', e); return err('แก้ไม่สำเร็จ: ' + plainErr(e), 502); }
      await logFallback(env, model, fb, 'error: ' + String(e.message || e).slice(0, 120), 'canvas', u.id); model = fb;
    }
  }
  if (usage) await logUsage(env, u.id, model, usage, { plan, src: 'canvas' });
  const res = cleanRewrite(out, text); if (!res.trim()) return err('โมเดลไม่ได้ตอบ ลองใหม่ หรือเลือกโมเดลอื่น', 502);
  return json({ text: res, model: model.name });
}
