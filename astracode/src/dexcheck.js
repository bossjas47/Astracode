// OpenDex: ตรวจงานก่อนส่ง + กฎจากจุดที่พลาด (second_check ใน Studio · ปิดไว้ก่อน เพราะเสียเงินทุกครั้งที่ตรวจ)
// งานที่เป็นคำตอบของ Dex เอง: ai.js ตรวจและแก้ในคำตอบเดิม (dexKit.check) · งานที่เซิร์ฟเวอร์ประกอบจากผู้ช่วย: checkMade อ่านไฟล์ที่ประกอบแล้ว แล้ว dex.js ให้ Dex แก้ด้วย find/replace
import { CHECK_SYS, checkBrief, checkRun, readCheck } from './checker.js';
import { alike, cleanRule } from './workrules.js';
import { toolOff } from './dextools.js';
import { planOf } from './core.js';

const clip = (s, n) => String(s ?? '').slice(0, n), parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
/** Dex ตัวนี้เปิดให้โมเดลอีกตัวตรวจงานไหม · หัวหน้าทีมวางแผนอย่างเดียว ตัวละครคุยเล่น: ไม่มีงานให้ตรวจ */
export const wantsCheck = d => d.role !== 'lead' && d.role !== 'character' && !toolOff(d.extra_json, 'second_check');
const customOf = d => String(parse(d.extra_json, {}).custom || d.custom || '');
const linesOf = t => String(t || '').split('\n').map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(l => l.length > 3);

/** สิ่งที่ผู้ตรวจต้องรู้: งานที่สั่ง เป้าหมายประจำของ Dex งานทีม และผลของขั้นก่อน · กฎ = คำสั่งประจำที่ผู้ใช้ตั้งใน Studio */
export function checkAsk(d, x) {
  const w = x.write || {}, task = w.part ? `${w.part.ask || x.text || 'Translate the text.'}${w.part.of > 1 ? `\n(The text is long. This is part ${w.part.i + 1} of ${w.part.of}: check only this part.)` : ''}\n\nThe source text of this part:\n${w.part.text}` : x.text || '';
  return { rules: linesOf(customOf(d)).slice(0, 60).map(l => clip(l, 400)), request: [task || (x.item ? '' : 'A routine round of its standing job.'), x.item && `The card it had to handle: "${x.item.title}" ${x.item.body || ''}${x.item.next ? `\nSuggested step: ${x.item.next}` : ''}`, x.job?.ask && `This is one step of a team job. The user asked the team: ${clip(x.job.ask, 2000)}\nJudge only this step.`,
    `The standing job of "${d.name}", which did the work: ${clip(d.goal, 600)}`, !w.part && x.source?.text && `The text or file the user attached:\n${clip(x.source.text, 20000)}`, x.evidence && `What the watcher had just seen:\n${clip(x.evidence, 4000)}`,
    x.prior?.length && 'Results of earlier steps it was given:\n' + x.prior.map(p => `- ${p.who}: ${clip(p.report, 3000)}`).join('\n'), w.chapters?.length && 'Earlier chapters:\n' + w.chapters.map(c => `${c.n}. ${c.title || ''}: ${c.summary || ''}`).join('\n').slice(0, 6000), w.notes && `Notes of the story or the translation so far (fixed facts):\n${clip(w.notes, 6000)}`,
    'The reply may end with a fenced ```dex or ```notes block for the system. It is not part of the work.'].filter(Boolean).join('\n\n') };
}

/** ตรวจไฟล์ที่ประกอบแล้วหนึ่งครั้ง → { n, faults, rule, name, cost } · null = ไม่มีผู้ตรวจหรือตรวจไม่ได้ งานเดินต่อ */
export async function checkMade(env, d, u, { steps, main, files, ask, before = '' }) {
  const { checker: c } = await checkRun(env, u, await planOf(env, u), main || { name: 'Auto' }, { id: 0 }); if (!c) return null;
  const { quickAsk, refCost } = await import('./dexsub.js'), t0 = Date.now(), ref = crypto.randomUUID(), id = steps.start('chk', '', { app: c.name, ...(before && { again: 1 }) });
  const r = await quickAsk(env, { ...d, model: c.id }, u, `${CHECK_SYS}\n\n${checkBrief({ request: ask.request, rules: ask.rules, files, before })}`, ref, 'medium'), v = r.text ? readCheck(r.text) : null, cost = await refCost(env, u.id, t0, ref);
  steps.end(id, !!v, { r: v ? v.faults || 'OK' : clip(r.status, 200), ...(v && { n: v.n }), ...(v?.rule && !before && { rule: v.rule }), ...(cost > 0 && { b: +cost.toFixed(2) }) });
  return { ...(v || { n: 0, faults: '', rule: '' }), ok: !!v, name: c.name, cost };
}
/** ข้อความที่ส่งจุดผิดกลับไปให้ Dex แก้ไฟล์ที่ประกอบแล้ว */
export const madeFaults = v => `${v.name}, another model, read the assembled files next to the request and reports the faults below. Test each one against the code first, skip what is wrong, and fix the rest.\n${v.faults}`;

/** ผลการตรวจของงานหนึ่ง สำหรับบรรทัดใต้รายงาน: { app, n: พบครั้งแรก, left: เหลือหลังแก้, rule } · bad = ตรวจไม่สำเร็จ · ไม่ได้ตรวจ = null */
export function checkedOf(steps) {
  const l = steps.filter(s => s.k === 'chk' && s.st !== 'run' && s.st !== 'off'); if (!l.length) return null; const ok = l.filter(s => s.st === 'ok'), app = l[0].app; if (!ok.length) return { app, bad: 1 };
  const parts = []; for (const s of ok) if (s.again && parts.length) parts.at(-1).left = s.n || 0; else parts.push({ n: s.n || 0, left: s.n || 0 }); // งานแปลยาวตรวจทีละท่อน: รวมทุกท่อน
  const sum = k => parts.reduce((a, p) => a + p[k], 0), rule = ok.find(s => s.rule)?.rule; return { app, n: sum('n'), left: sum('left'), ...(rule && { rule: cleanRule(rule).slice(0, 160) }) };
}

/** ข้อมูลของบรรทัด "ตรวจแล้ว" ใต้รายงาน → { chk } หรือ {} · กฎที่เสนอซ้ำไม่ได้ไม่ขึ้น */
export async function checkLine(env, u, d, x) {
  const chk = checkedOf(x.steps?.all || []); if (!chk) return {}; if (chk.rule) chk.rule = await offerRule(env, u, d, x.task_id, chk).catch(e => { console.log('dex rule', e.message); return ''; }); if (!chk.rule) delete chk.rule; return { chk };
}

/** จุดที่น่าจะพลาดซ้ำ → เสนอเป็นคำสั่งประจำของ Dex ในรายการเดียวกับการทบทวนงาน · มีอยู่แล้ว เคยเสนอ หรือเคยข้าม = ไม่เสนอซ้ำ → ข้อความกฎ หรือ '' */
export async function offerRule(env, u, d, taskId, said) {
  const rule = cleanRule(said?.rule).slice(0, 160); if (rule.length < 8 || !taskId) return ''; const { ensureLive } = await import('./dexlive.js'); await ensureLive(env);
  const old = (await env.DB.prepare('SELECT rules FROM dex_retros WHERE user_id=? AND dex_id=? ORDER BY id DESC LIMIT 40').bind(u.id, d.id).all()).results.flatMap(r => parse(r.rules, [])).map(r => r.rule); if ([...old, ...linesOf(customOf(d))].some(t => alike(t, rule))) return '';
  await env.DB.prepare(`INSERT INTO dex_retros(user_id,dex_id,task_id,status,went_well,issues,rules,cost,created_at) VALUES (?1,?2,?3,'check','','[]',json_array(json(?4)),0,?5) ON CONFLICT(user_id,task_id) DO UPDATE SET rules=json_insert(COALESCE(rules,'[]'),'$[#]',json(?4))`)
    .bind(u.id, d.id, taskId, JSON.stringify({ rule, why: '', by: clip(said.app, 60), state: 'new' }), Date.now()).run();
  return rule;
}
