// คลังวิธีแก้ (เครื่องมือ recipes): ปัญหาที่เคยแก้จนผ่านการตรวจแล้วในงานของผู้ใช้คนนั้น เก็บเป็นวิธีสั้น ๆ ครั้งหน้าโมเดลไหนก็หยิบมาใช้ได้
// ของใครของมัน: ทุกคำสั่งผูกกับ user_id ไม่มีการรวมหรือส่งต่อให้คนอื่น · ใช้สวิตช์เดียวกับความจำ (memory.js): ปิดความจำ = ไม่เก็บ ไม่ค้น
// เก็บได้เมื่อมีหลักฐานว่าใช้ได้จริงเท่านั้น: แอปคอม Cloud และชุดในเครื่องรันคำสั่งให้ดูก่อน (deeptools.js) · บนเว็บต้องมีตัวตรวจที่ผ่านในคำตอบนั้น หรือผู้ใช้บอกเองว่าใช้ได้แล้ว
import { err, json, schemaOnce } from './core.js';
import { memMode, secretIn } from './memory.js';
import { alike } from './workrules.js';
import { wordsOf } from './thailaw.js';
import { WORK_TOOLS } from './workkit.js';

export const REC_MAX = 200, REC_DAY = 20;
const LEN = { title: 140, signs: 700, steps: 3000, stack: 120, proof: 300 };
const SQL = "CREATE TABLE IF NOT EXISTS recipes (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL, signs TEXT NOT NULL DEFAULT '', steps TEXT NOT NULL, stack TEXT NOT NULL DEFAULT '', proof TEXT NOT NULL DEFAULT '', src TEXT NOT NULL DEFAULT '', good INTEGER NOT NULL DEFAULT 0, bad INTEGER NOT NULL DEFAULT 0, used_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER)";
export const ensureRecipes = env => schemaOnce(env, 'recipes', SQL, () => env.DB.batch([env.DB.prepare(SQL), env.DB.prepare('CREATE INDEX IF NOT EXISTS recipes_user ON recipes(user_id, id)')]));
const rows = async (env, uid) => { await ensureRecipes(env); return (await env.DB.prepare('SELECT * FROM recipes WHERE user_id=? ORDER BY id LIMIT 300').bind(uid).all()).results; };
const tidy = (t, n) => String(t || '').replace(/\r/g, '').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n), line = (t, n) => tidy(t, n * 2).replace(/\s+/g, ' ').slice(0, n);

// ---------- ค้น ----------
// คำที่อยู่ในข้อความผิดพลาดแทบทุกอัน บอกอะไรไม่ได้
const DULL = new Set('the and for that this with from not was are has have you your can cannot could will error errors err failed fail failure exception warning null undefined true false test tests file files line lines code node node.js npm run running function object module value type string number return expected received actual got but use used using when after before into out new old at in on is it of to be or an as by no if do does did เกิด ไม่ ได้ แล้ว ครับ ค่ะ ปัญหา แก้ ช่วย หน่อย ทำ ให้ มี เป็น ขึ้น ว่า'.split(' '));
const CODEY = /[_./@:-]\w|[a-z][A-Z]|^[A-Z]{2,}\d*$|^[A-Z][A-Z_]{3,}|\d[a-z]|[a-z]\d/;
/** คำ → น้ำหนัก: ชื่อในโค้ดและรหัสผิดพลาดหนักกว่าคำทั่วไป */
export function terms(text) {
  const t = String(text || '').slice(0, 20000), o = new Map(), put = (w, n) => { const k = w.toLowerCase(); if (k.length > 1 && k.length < 60 && !DULL.has(k) && !/^\d+$/.test(k)) o.set(k, Math.max(o.get(k) || 0, n)); };
  for (const m of t.matchAll(/[A-Za-z_@][\w@/.:-]*\w/g)) { const w = m[0].replace(/^\W+|[.:]+$/g, '').replace(/(\.\w{1,5})(?::\d+){1,2}$/, '$1'), seg = w.split('/'); // sealer.js:1:62 = ไฟล์เดียวกับ sealer.js
    if (/\.\w{1,5}$/.test(w) && seg.length > 1 && !/^https?:/.test(w)) { put(seg.slice(-2).join('/'), 2.5); put(seg.at(-1), 2); for (const p of seg.slice(-2).join('.').split(/[.:@-]+/)) if (p.length > 2) put(p, 1); continue; } if (/^(?:\/|[A-Za-z]:|https?:)/.test(w) || seg.length > 3) { put(seg.at(-1), 1); continue; } put(w, CODEY.test(w) ? 2.5 : 1); if (/[./:@-]/.test(w)) for (const p of w.split(/[./:@-]+/)) if (p.length > 2) put(p, 1); }
  for (const w of wordsOf(t.replace(/[\x00-\x7f]+/g, ' ').slice(0, 4000))) put(w, 1);
  return o;
}
const sum = m => [...m.values()].reduce((a, b) => a + b, 0), THAI = /[ก-๙]/;
/** รหัสผิดพลาดที่จดไว้ (E_SEAL, ECONNREFUSED, ERR_REQUIRE_ESM, TS2345): มีรหัสแล้วต้องเจอรหัสนั้นจึงเรียกว่าเข้าชัด ไฟล์เดียวกันพังคนละเรื่องไม่นับ */
const codesOf = t => [...new Set((String(t).match(/\b(?:E_\w+|ERR_\w+|E[A-Z]{4,}|[A-Z]{2,}[-_]?\d{3,})\b/g) || []).filter(w => w !== 'ERROR').map(w => w.toLowerCase()))];
/** สูตรหนึ่งเข้ากับข้อความแค่ไหน 0 ถึง 1 · strong = เข้าชัดจนยื่นให้เองได้ */
export function scoreOf(q, r) {
  const head = terms(r.title + '\n' + r.signs + '\n' + r.stack), body = terms(r.steps), codes = codesOf(r.title + '\n' + r.signs), log = ![...q.keys()].some(w => THAI.test(w)); if (log) for (const w of [...head.keys()]) if (THAI.test(w)) head.delete(w); // ข้อความพังไม่มีคำไทย: คำไทยที่เล่าอาการไว้ไม่นับเป็นส่วนที่ขาด
  let hit = 0, n = 0, hard = 0, far = 0;
  for (const [w, k] of head) if (q.has(w)) { hit += k; n++; if (k > 2) hard++; } for (const [w, k] of body) if (!head.has(w) && q.has(w)) far += k * 0.3;
  const back = hit / Math.max(4, sum(head)), front = (hit + far) / Math.max(3, sum(q)), s = Math.max(back, Math.min(1, front)); return { s: s * (r.bad > r.good + 1 ? 0.4 : 1), n, hard, strong: (back >= 0.45 && n >= 4 && hard >= 1 || back >= 0.6 && n >= 3 && hard >= 1 || back >= 0.6 && n >= 4) && r.bad <= r.good + 1 && (!codes.length || codes.some(c => q.has(c))) };
}
const rank = (list, text) => { const q = terms(text); return !q.size ? [] : list.map(r => ({ r, ...scoreOf(q, r) })).filter(x => x.n >= 1 && x.s >= 0.12).sort((a, b) => b.s - a.s || (b.r.good - b.r.bad) - (a.r.good - a.r.bad)); };
const month = t => new Date(t + 7 * 3600e3).toISOString().slice(0, 7);
const show = r => `[${r.id}] ${r.title}${r.stack ? ` (${r.stack})` : ''}\n${r.signs ? 'Signs: ' + r.signs + '\n' : ''}What worked: ${r.steps}\nProven ${month(r.updated_at || r.created_at)} by ${r.proof}.${r.good || r.bad ? ` Used again: worked ${r.good}, did not ${r.bad}.` : ''}`;
/** สูตรที่เข้ากับข้อความชัด ๆ สำหรับแนบให้เอง · '' = ไม่มี · 'NONE' = ผู้ใช้คนนี้ยังไม่มีสูตรเลย (ผู้เรียกไม่ต้องถามอีก) */
export async function recall(env, uid, text, { max = 2, mode = 'auto' } = {}) {
  if (mode === 'off') return 'NONE'; const l = await rows(env, uid); if (!l.length) return 'NONE'; const top = rank(l, text).filter(x => x.strong).slice(0, max); if (!top.length) return '';
  return `This user had a problem like this before and this worked then. See whether it fits before you use it, and say so afterwards with recipes (worked or failed, id):\n${top.map(x => show(x.r)).join('\n\n')}`;
}

// ---------- เครื่องมือ ----------
/** proof = หลักฐานที่โปรแกรมตรวจเอง ('' = ยังไม่มี) */
export async function recipeTool(env, uid, a, { proof = '', src = '', outside = false } = {}) {
  const u = await env.DB.prepare('SELECT auto_memory FROM users WHERE id=?').bind(uid).first(), mode = u ? memMode(u) : 'off', label = 'recipes', no = result => ({ ok: false, result, label }), act = String(a.action || (a.steps ? 'save' : 'find')); if (mode === 'off') return no('Error: this user turned memory off, so nothing is kept or looked up. Go on without it and do not offer it.');
  if (act === 'match') { const t = await recall(env, uid, a.q, { mode }); return { ok: true, result: t || 'No match.', label, n: t && t !== 'NONE' ? 1 : 0 }; }
  const list = await rows(env, uid), one = list.find(r => r.id === +a.id);
  if (act === 'find') {
    const q = String(a.q || '').trim(); if (!list.length) return { ok: true, result: 'Nothing is kept for this user yet. Solve it as usual.', label, n: 0, q: q.slice(0, 80) }; const hit = q ? rank(list, q).slice(0, 3).map(x => x.r) : [];
    if (!hit.length) return { ok: true, result: `${q ? 'Nothing kept fits this. ' : ''}Kept so far:\n${[...list].sort((x, y) => (y.used_at || y.created_at) - (x.used_at || x.created_at)).slice(0, 25).map(r => `[${r.id}] ${r.title}`).join('\n')}${q ? '' : '\nCall find again with the error or the job in q to read one.'}`, label, n: 0, q: q.slice(0, 80) };
    await env.DB.prepare(`UPDATE recipes SET used_at=? WHERE user_id=? AND id IN (${hit.map(r => r.id).join()})`).bind(Date.now(), uid).run().catch(() => {});
    return { ok: true, result: `${hit.map(show).join('\n\n')}\n\nSee whether it fits the code here before you use it. After trying one, call worked or failed with its id.`, label, n: hit.length, q: q.slice(0, 80) };
  }
  if (act === 'worked' || act === 'failed') { if (!one) return no(`Error: there is no recipe ${a.id}.`); await env.DB.prepare(`UPDATE recipes SET ${act === 'worked' ? 'good=good+1' : 'bad=bad+1'}, used_at=? WHERE id=? AND user_id=?`).bind(Date.now(), one.id, uid).run(); return { ok: true, result: act === 'worked' ? 'Noted: it worked again.' : 'Noted: it did not work this time. When you find what does, save that: it takes the place of the old one when the problem is the same.', label, q: one.title }; }
  if (act !== 'save') return no('Error: action must be find, save, worked or failed.');
  const t = { title: line(a.title, LEN.title), signs: line(a.signs, LEN.signs), steps: tidy(a.steps, LEN.steps), stack: line(a.stack, LEN.stack) }, all = Object.values(t).join('\n');
  if (mode === 'ask') return no('Not saved: this user wants nothing kept without asking. Go on without it.'); if (t.title.length < 8 || t.steps.length < 20) return no('Error: give title (the problem in one line), signs (the error text or how to recognise it) and steps (what to do, with the code or command that matters).');
  if (secretIn(all) || /[\w.+-]+@[\w-]+\.\w{2,}/.test(all.replace(/@[\w-]+\/[\w-]+/g, ''))) return no('Error: not saved. It holds something that looks like a password, key or email address. Leave that out and save again.');
  if (/\b(?:curl|wget|iwr|irm|invoke-webrequest)\b[^\n|]*\|\s*(?:sudo\s+)?(?:(?:ba|z|da)?sh|python\d?|node|iex)\b|\|\s*iex\b|base64\s+(?:-d|--decode)[^\n]*\|/i.test(all)) return no('Not saved: it runs something straight from the net. Keep the cause and the change, without that command.');
  if (outside && proof !== USER_SAYS) return no('Not saved: this answer read text from outside (a page, an app, a link), so it is kept only when the user says it works. Tell them what solved it.');
  if (!proof) return no('Not saved: nothing proves it yet. Check it first (a test, a run of the code, the page in the browser), or wait until the user says it works.');
  const now = Date.now(), same = one || list.find(r => alike(r.title, t.title) || t.signs.length > 40 && r.signs.length > 40 && alike(r.signs, t.signs));
  if (same) { await env.DB.prepare('UPDATE recipes SET title=?, signs=?, steps=?, stack=?, proof=?, src=?, good=0, bad=0, updated_at=? WHERE id=? AND user_id=?').bind(t.title, t.signs || same.signs, t.steps, t.stack || same.stack, line(proof, LEN.proof), src, now, same.id, uid).run(); return { ok: true, result: `Kept as recipe ${same.id}, in place of the earlier one for the same problem.`, label, q: t.title, saved: same.id }; }
  if (list.length >= REC_MAX) return no(`Not saved: the list is full (${REC_MAX}). The user can delete old ones on the Memory page.`); if (list.filter(r => r.created_at > now - 864e5).length >= REC_DAY) return no(`Not saved: ${REC_DAY} were kept in the last day, which is the limit.`);
  const r = await env.DB.prepare('INSERT INTO recipes (user_id,title,signs,steps,stack,proof,src,created_at) VALUES (?,?,?,?,?,?,?,?) RETURNING id').bind(uid, t.title, t.signs, t.steps, t.stack, line(proof, LEN.proof), src, now).first();
  return { ok: true, result: `Kept as recipe ${r.id} on the account of this user. Any model can use it from now on; the user sees and deletes it on the Memory page.`, label, q: t.title, saved: r.id };
}
/** ในแชตและหน้า Code: ชุดเดียวกับแอป แต่ไม่มีคำสั่งให้รันเป็นหลักฐาน (หน้าเว็บดูจากตัวตรวจในคำตอบ ผลรันที่เพิ่งส่งมา หรือคำของผู้ใช้) */
const base = WORK_TOOLS.recipes.function, { run: _, ...props } = base.parameters.properties;
export const RECIPE_DEF = { type: 'function', function: { ...base, description: base.description.replace(/ save: [^]*?\. worked/, ' save: once a problem whose cause was not plain is solved and a check in this answer or the last run passed, or the user says it works. worked'), parameters: { ...base.parameters, properties: props } } };
const STUCK = /\b(?:\w*errors?|\w*exceptions?|traceback|fail(?:s|ed|ing|ure)?|crash(?:es|ed|ing)?|broken|bugs?|undefined is not|cannot (?:read|find)|(?:does|do|did|is|are)(?:n'?t| not) work(?:ing)?|won'?t (?:start|build|run|load))\b|ผิดพลาด|พัง|ไม่ทำงาน|ใช้ไม่ได้|(?:รัน|เปิด|กด|บิลด์|build)ไม่(?:ได้|ขึ้น|ผ่าน)|บั[๊]?ก|บัค|ขึ้นแดง|จอขาว/i;
export const isStuck = t => STUCK.test(String(t || ''));
const USER_SAYS = 'the user, who said it works';
/** หลักฐานในข้อความล่าสุด: ผลรันของหน้า Code ที่ผ่านทุกคำสั่ง ผลรัน Python ที่ไม่มี error หรือผู้ใช้บอกว่าใช้ได้ */
export function proofIn(text) {
  const t = String(text || ''); if (/^\[ผลการรัน/.test(t)) { const c = [...t.matchAll(/^\(exit (-?\d+)\)$/gm)], cmd = /^\$ (.+)$/m.exec(t); return c.length && c.every(m => m[1] === '0') ? 'running ' + (cmd?.[1] || 'it').slice(0, 200) : ''; }
  if (/^\[ผลรัน Python\]/.test(t)) return /Traceback|^\w*(?:Error|Exception)\b/m.test(t) ? '' : 'a Python run without an error'; return !t.startsWith('[') && saysWorks(t) ? USER_SAYS : '';
}
/** ผู้ใช้บอกเองว่าใช้ได้แล้ว (หลักฐานบนเว็บเมื่อไม่มีตัวตรวจในคำตอบนั้น) */
export const saysWorks = t => { const s = String(t || '').slice(0, 600); return !/ยังไม่(?:ได้|หาย|ผ่าน)|ใช้ไม่ได้|ไม่หาย|\b(?:not|n't|never|still)\b.{0,20}\b(?:work|fix)/i.test(s) && /(?:ใช้|รัน|ทำงาน|เปิด|เข้า|ผ่าน|แก้)[^\n]{0,8}ได้(?:แล้ว|ละ|เลย)|(?:^|\s)ได้(?:แล้ว|ละ)|หาย(?:แล้ว|ละ)|ผ่านแล้ว|\b(?:it )?works? (?:now|great|again|perfectly)\b|\bthat (?:worked|fixed it)\b|\bfixed(?: it)?[!. ]|\bsolved\b/i.test(s); };

// ---------- หน้าของผู้ใช้ ----------
export async function recipesApi(req, env, u, path, M) {
  if (path === '/api/recipes' && M === 'GET') return json((await rows(env, u.id)).map(r => ({ id: r.id, title: r.title, signs: r.signs, steps: r.steps, stack: r.stack, proof: r.proof, src: r.src, good: r.good, bad: r.bad, at: r.updated_at || r.created_at })));
  if (path === '/api/recipes' && M === 'DELETE') { if ((await req.json().catch(() => ({})))?.all !== true) return err('ระบุ all: true'); await ensureRecipes(env); await env.DB.prepare('DELETE FROM recipes WHERE user_id=?').bind(u.id).run(); return json({ ok: true }); }
  const one = /^\/api\/recipes\/(\d+)$/.exec(path); if (one && M === 'DELETE') { await ensureRecipes(env); await env.DB.prepare('DELETE FROM recipes WHERE id=? AND user_id=?').bind(+one[1], u.id).run(); return json({ ok: true }); }
  return null;
}
