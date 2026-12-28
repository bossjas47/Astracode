// ตรวจงานก่อนจบ (/check): โมเดลอีกค่ายอ่านคำขอกับงานที่เสร็จแล้วหาจุดผิด · เจอ = โมเดลหลักแก้หนึ่งรอบ แล้วตรวจซ้ำว่าแก้จริง
// ผู้ใช้เปิดเองเท่านั้น จ่ายเท่ากับใช้โมเดลที่ตรวจเอง (หักลิมิตแพลนหรือ Wallet) · ผู้ตรวจเป็นโมเดลทั่วไปเสมอ และไม่รับงานจากตระกูล Uncen
// คนละค่ายกับตัวที่ทำงาน เพราะโมเดลค่ายเดียวกันมักพลาดที่เดียวกัน · จุดผิดที่น่าจะเกิดซ้ำมากับ RULE ให้ผู้ใช้เลือกเก็บเป็นกฎ (workrules.js)
import { advisorBrief, advisorFor, advisorList } from './advisor.js';
import { isUncenAny } from './ai.js';
import { allowedModels } from './core.js';
import { rulesFor } from './workrules.js';
import { lineDiff } from './codekit.js';
import { AGAIN, CHECK_SYS, CHK_FAULTS, CHK_HEAD, fixFiles, readCheck } from './workkit.js';
export { CHECK_SYS, CHK_FAULTS, fixFiles, readCheck };

// ต่อคำตอบ: ตรวจ แก้ ตรวจซ้ำ · ต่องานที่หน้า Code ส่งผลรันให้ทำต่อเอง: ไม่เกิน CHK_JOB ครั้ง
export const CHK_MAX = 2, CHK_JOB = 4, CHK_OUT = 5000, CHK_MS = 120e3;
const CHAT = m => !['image', 'embedding', 'video', 'audio', 'tts'].includes(m?.provider);
const FAMILY = [['claude', /claude|opus|sonnet|haiku/i], ['gpt', /gpt|\b(?:sol|astra|luna)\b/i], ['gemini', /gemini/i], ['deepseek', /deepseek/i], ['grok', /grok/i], ['qwen', /qwen/i]];
export const familyOf = m => FAMILY.find(([, re]) => re.test(m?.name || ''))?.[0] || String(m?.name || '').split(' ')[0].toLowerCase();
// ลำดับที่เลือกให้เองเมื่อผู้ใช้ไม่ได้เลือก (หน้าเว็บใช้ลำดับเดียวกัน: CHK_RANK ใน public/checker.js)
const RANK = [/\b6\.2 sol\b/i, /\bsonnet 5\.6\b/i, /\bdeepseek\b.*1214/i, /\bsol\b/i, /\bsonnet\b/i, /\bopus\b|\bastra\b/i, /\bgemini\b/i, /\bgrok\b/i];
const rank = m => { const i = RANK.findIndex(re => re.test(m.name)); return i < 0 ? RANK.length : i; };
/** ตรวจงานของ main ได้ไหม (main = null: ตรวจได้โดยทั่วไป) */
export const canCheck = (m, main = null) => !!m && CHAT(m) && !isUncenAny(m) && rank(m) < RANK.length && !/\b(?:lite|fast)\b/i.test(m.name) && (!main || familyOf(m) !== familyOf(main));
export const chkSkip = m => isUncenAny(m) ? 'uncen' : !CHAT(m) ? 'kind' : '';
export const pickChecker = (list, want, main) => { const l = list.filter(m => canCheck(m, main)); return l.find(m => m.id === want) || l.sort((a, b) => rank(a) - rank(b))[0] || null; };
/** ผู้ตรวจของคำตอบนี้ รูปเดียวกับ advisorFor: { m, name, next, pay, max } หรือ { off } */
export const checkerFor = (env, J, ask) => advisorFor(env, J, { id: ask.id, max: CHK_MAX }, { skip: chkSkip, ok: m => canCheck(m, J.m), pick: (l, want) => pickChecker(l, want, J.m) });
/** งานที่ Agent ทำเองนอกแชต (Kyber Cloud · Agent บนเซิร์ฟเวอร์): { checker: { id, model (ชื่อใน /v1), name } | null, rules } · ask = { id } จากหน้าเว็บ */
export async function checkRun(env, u, plan, m, ask, pid = null) {
  if (isUncenAny(m)) return { checker: null, rules: [] }; const rules = (await rulesFor(env, u.id, pid)).list; if (!ask || typeof ask !== 'object' || !plan || chkSkip(m)) return { checker: null, rules };
  const a = pickChecker(await allowedModels(env, plan._planIds || plan.id), +ask.id || 0, m); return { rules, checker: a ? { id: a.id, model: (await import('./api.js')).slug(a), name: a.name } : null };
}
/** ผู้ตรวจที่เลือกได้ พร้อมค่าใช้จ่ายโดยประมาณต่อการตรวจหนึ่งครั้ง (อ่าน 7,000 เขียน 900 token) */
export const checkerList = async (env, u, plan) => (await advisorList(env, u, plan, m => canCheck(m), { fresh: 7000, out: 900 })).map(x => [x, rank(x)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);

const cutTo = (t, n) => t.length > n ? `${t.slice(0, Math.floor(n * .7))}\n…(${t.length - n} characters left out here, do not report them as missing)…\n${t.slice(-Math.floor(n * .3))}` : t;
/** ไฟล์ที่มีอยู่ก่อน: ส่งเฉพาะช่วงที่เปลี่ยนพร้อมบรรทัดรอบ ๆ และบรรทัดที่หายไป · ไฟล์ใหม่หรือสั้น = ทั้งไฟล์ */
export function changedPart(before, now, pad = 25) {
  if (typeof before !== 'string' || !before || typeof now !== 'string' || now.length < 6000 || before.startsWith('data:')) return now;
  const a = before.split('\n'), b = now.split('\n'), mark = new Map(), gone = new Map(), out = []; let last = -1;
  for (const [x, y, u, v] of lineDiff(a, b)) { for (let i = Math.max(0, u - pad); i < Math.min(b.length, v + pad); i++) mark.set(i, i >= u && i < v ? '+' : mark.get(i) || ' '); if (y > x) gone.set(Math.min(u, b.length - 1), a.slice(x, y).slice(0, 60)); }
  for (const i of [...mark.keys()].sort((p, q) => p - q)) { if (i !== last + 1) out.push('…'); out.push(...(gone.get(i) || []).map(l => `-\t${l}`), `${mark.get(i)}${i + 1}\t${b[i]}`); last = i; }
  const t = out.join('\n'); return out.length && t.length < now.length * .7 ? `(${b.length} lines in the file; only the changed parts are shown, with line numbers, + new and - removed)\n${t}` : now;
}
/** สิ่งที่ผู้ตรวจได้อ่าน · before = จุดที่เจอรอบก่อน (ตรวจซ้ำ) · result = คำตอบที่เป็นข้อความ · rules = กฎที่ผู้ใช้เก็บไว้ · files = [[ชื่อ, เนื้อหา]] */
export function checkBrief({ request, msgs = [], files = [], result = '', rules = [], before = '' }) {
  const shown = files.slice(-6), rest = files.slice(0, -6).map(f => f[0]), read = new Map(shown);
  const ask = [rules.length && `<rules>\n${rules.map(r => '- ' + r).join('\n')}\n</rules>`, result && `<result>\n${cutTo(result, 40000)}\n</result>`, rest.length && `Also changed but not shown, so do not report on them: ${rest.slice(0, 30).join(', ')}.`,
    before ? AGAIN(before) : 'The work is finished. Check it.'].filter(Boolean).join('\n\n');
  return advisorBrief({ request, msgs, files: [...read.keys()], read: p => read.get(p), question: ask, room: 20000, ask: 60000 });
}

/** งานเป็นหน้า Artifact หรือไฟล์ของบัญชี */
export const fixMade = (name, t) => `${CHK_HEAD(name, t)} Correct every point that is right now, with the same tool you made it with and small edits (use its id). Then say in one or two lines what changed.`;
// ---------- งานเป็นข้อความหรือโค้ดในคำตอบ: แก้เฉพาะจุดในคำตอบเดิม ----------
export const FIX_SYS = `You wrote the answer below for a user. A checker read it and reports faults. Correct your answer with edits.
Test each point against the request first. Skip a point that is wrong. Correct everything that depends on a corrected value too, such as totals and conclusions.
Reply only with edit blocks in this exact form, nothing before or after them:
<<<<<<< FIND
text copied exactly from the answer, long enough to appear only once
=======
the text that replaces it
>>>>>>> END
Keep each block small. Keep the language, tone and form of the answer. Never mention the checker or that something was corrected. When every point is wrong, reply only NONE.`;
export const fixAsk = (request, answer, name, t) => `<request>\n${cutTo(String(request || ''), 20000)}\n</request>\n\n<answer>\n${answer}\n</answer>\n\n<faults reported_by="${name}">\n${t}\n</faults>`;
const EDIT = /<{4,}[ \t]*FIND[ \t]*\n([\s\S]*?)\n={4,}[ \t]*\n(?:([\s\S]*?)\n)?>{4,}[ \t]*END/g, esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const dexOk = t => [...t.matchAll(/```[ \t]*dex[^\n]*\n([\s\S]*?)```/gi)].every(m => { try { JSON.parse(m[1]); return true; } catch { return false; } });
/** ใส่การแก้ลงในคำตอบ: แต่ละข้อต้องเจอที่เดียว (ช่องว่างต่างกันได้) · แก้แล้วบล็อกของ OpenDex อ่านไม่ออก = ไม่ใช้การแก้ทั้งชุด → { text, n } */
export function putEdits(answer, reply) {
  let text = answer, n = 0;
  for (const m of String(reply || '').replace(/\r/g, '').matchAll(EDIT)) {
    const find = m[1].trim() ? m[1] : '', put = m[2] || ''; if (!find) continue; const i = text.indexOf(find);
    if (i >= 0) { if (text.indexOf(find, i + 1) < 0) { text = text.slice(0, i) + put + text.slice(i + find.length); n++; } continue; }
    const words = find.trim().split(/\s+/); if (words.length > 1500) continue; const hits = [...text.matchAll(new RegExp(words.map(esc).join('[\\s\\u2063]+'), 'g'))]; if (hits.length !== 1) continue;
    text = text.slice(0, hits[0].index) + put.trim() + text.slice(hits[0].index + hits[0][0].length); n++;
  }
  return n && text.trim() && !(dexOk(answer) && !dexOk(text)) ? { text, n } : { text: answer, n: 0 };
}

// ---------- คำตอบแบบไหนคุ้มที่จะตรวจ ----------
const MADE = /\[\[(?:art|uf|dash):/;
/** ทักทาย คำตอบสั้น คำถามกลับ และขั้นที่ Dex แค่แบ่งงาน = ไม่ตรวจ ไม่เสียเงิน */
export function worthCheck(out) {
  const t = String(out || '').replace(/\u2063/g, '').replace(/```[ \t]*dex[^\n]*\n([\s\S]*?)```/gi, '$1'); if (/"subagents"\s*:\s*\[\s*[{"]/.test(t) || /\[\[(?:ask|approve|pyfile):/.test(t)) return false;
  if (MADE.test(t)) return true; const code = [...t.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].reduce((n, x) => n + x[1].split('\n').length, 0), words = t.replace(/```[\s\S]*?(?:```|$)/g, '').replace(/\[\[[^\]]*\]\]/g, '').trim();
  return code >= 8 || words.length >= 500 || (words.match(/\d[\d,.]*/g) || []).length >= 8;
}
/** หน้า Artifact และไฟล์ที่ทำในคำตอบนี้ → [[ชื่อ, เนื้อหา]] */
export async function madeFiles(env, uid, out) {
  const got = new Map(), DB = env.DB;
  for (const m of [...String(out || '').matchAll(/\[\[(art|uf):(\d+)\|(\d+)\|([^\]]*)\]\]/g)].slice(-6)) {
    const [, kind, id, ver, name] = m, r = kind === 'art' ? await DB.prepare('SELECT v.html t FROM artifact_versions v JOIN artifacts a ON a.id=v.artifact_id WHERE a.id=? AND a.user_id=? AND v.ver=?').bind(+id, uid, +ver).first().catch(() => null)
      : await DB.prepare('SELECT data t FROM user_files WHERE id=? AND user_id=?').bind(+id, uid).first().catch(() => null);
    if (r?.t) got.set(kind + id, [name.trim() || kind + id, String(r.t)]);
  }
  return [...got.values()];
}
