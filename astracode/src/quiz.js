// เครื่องมือ quiz: ติวสอบจากไฟล์เรียนของผู้ใช้
// AI เขียนคำถามพร้อมข้อความในไฟล์ที่ใช้อ้าง (quote) · โค้ดตรวจว่าข้อความนั้นอยู่ในไฟล์จริง หาเลขหน้า สลับตัวเลือก ตรวจคำตอบ จำข้อที่ผิด และเลือกข้อที่ถึงเวลาทบทวน
// คลังคำถามเก็บต่อวิชาในตาราง work_data (kind = quiz) · ชุดที่ถามแต่ละรอบ kind = qset · ทำข้อต่อไปและรอบใหม่ได้จากการ์ดโดยไม่เรียก AI
import { err, json, rand } from './core.js';
import { recall, remember } from './office.js';

export const MAX_Q = 300, STEP = [1, 3, 7, 16, 35], DAYMS = 864e5, SETS_DAYS = 120;
const S = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), LAST = /^(?:ถูก(?:ทุกข้อ|ทั้งหมด|ทั้ง)|ผิดทุกข้อ|ไม่มีข้อ(?:ใด)?ถูก|ข้อ .{1,12} ถูก|all of the above|none of the above|both )/i;
/** เทียบข้อความโดยไม่สนช่องว่าง เครื่องหมาย และสระที่ PDF แยกออกจากกัน */
export const bare = s => String(s ?? '').normalize('NFKC').replace(/ํา/g, 'ำ').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
export const subjectKey = s => S(s, 80).toLowerCase() || 'ทั่วไป';

/** ไฟล์ → ข้อความล้วนพร้อมตำแหน่งขึ้นหน้าใหม่ */
export function indexDoc({ name, text, pdf }) {
  const marks = []; let flat = ''; if (!pdf) return { name, flat: bare(text), marks };
  const parts = String(text).split(/^--- (?:หน้า|สไลด์) (\d+) ---$/m); flat = bare(parts[0]); for (let i = 1; i < parts.length; i += 2) { marks.push([flat.length, +parts[i]]); flat += bare(parts[i + 1]); } return { name, flat, marks };
}
export function findQuote(docs, quote) {
  const q = bare(quote); if (q.length < 10) return null; // สั้นกว่านี้ไปเจอที่ไหนก็ได้
  for (const d of docs) { const at = d.flat.indexOf(q); if (at >= 0) return { file: d.name, page: d.marks.findLast(m => m[0] <= at)?.[1] || 0 }; } return null;
}
/** ตรวจคำถามหนึ่งข้อ → { x } หรือ { why } */
export function takeQuestion(raw, docs, have) {
  const q = S(raw?.q ?? raw?.question, 700), why = S(raw?.why ?? raw?.explain, 700), t = S(raw?.topic, 60) || 'ทั่วไป', quote = String(raw?.quote ?? '').slice(0, 500); if (q.length < 4) return { why: 'the question is empty' };
  if (have.has(bare(q))) return { why: 'already in the bank' };
  const c = (Array.isArray(raw.choices) ? raw.choices : []).map(x => S(x, 300).replace(/^(?:[ก-งa-d1-6][.)]\s+)/i, '')).filter(Boolean).slice(0, 6); let a = raw.answer;
  if (c.length) {
    if (c.length < 2 || new Set(c.map(x => bare(x) || x)).size < c.length) return { why: 'two choices are the same' };
    if (typeof a === 'string') { const k = c.findIndex(x => bare(x) === bare(a) || x === a.trim()); a = k >= 0 ? k : /^\d$/.test(a.trim()) ? +a : -1; } if (!Number.isInteger(a) || a < 0 || a >= c.length) return { why: '"answer" must be the place of the right choice, counted from 0, or its exact text' };
  } else { a = (Array.isArray(a) ? a : String(a ?? '').split('|')).map(x => S(x, 200)).filter(Boolean).slice(0, 6); if (!a.length) return { why: 'no answer given' }; }
  const src = docs.length ? findQuote(docs, quote) : null; if (docs.length && !src) return { why: quote ? 'the quote is not in the file word for word' : 'no quote from the file' };
  return { x: { id: rand(4), t, q, ...(c.length && { c }), a, why, ...(src && { src: { ...src, quote: S(quote, 300) } }), s: { box: 0, n: 0, w: 0, due: 0 } } };
}
export const right1 = (x, v) => { // true / false · null = คำตอบเขียนเอง เทียบด้วยโค้ดไม่ได้ ให้ผู้เรียนตัดสิน
  if (x.c) return v === x.a; const w = bare(v), num = s => { const m = /^-?[\d,]+(?:\.\d+)?$/.exec(String(s).trim().replace(/\s*[%฿]$/, '')); return m ? +m[0].replace(/,/g, '') : NaN; }; if (!w) return false;
  return x.a.some(k => bare(k) === w || (Number.isFinite(num(k)) && num(k) === num(v))) ? true : null;
};
/** จดผล: ถูก = เว้นนานขึ้น 1, 3, 7, 16, 35 วัน (ไม่เลยวันสอบ) · ผิด = กลับมารอบหน้า */
export function mark(x, ok, now, exam = 0) { const s = x.s; s.n++; s.last = now; if (ok) { s.box = Math.min(STEP.length, s.box + 1); s.due = now + STEP[s.box - 1] * DAYMS; if (exam > now) s.due = Math.min(s.due, Math.max(now + DAYMS / 2, exam - DAYMS)); } else { s.w++; s.box = 0; s.due = now; } return s; }
export const topics = B => { const m = new Map(); for (const x of B.q) { const t = m.get(x.t) || { t: x.t, all: 0, seen: 0, n: 0, w: 0, firm: 0 }; t.all++; if (x.s.n) t.seen++; t.n += x.s.n; t.w += x.s.w; if (x.s.box >= 3) t.firm++; m.set(x.t, t); } return [...m.values()].map(t => ({ ...t, pct: t.n ? Math.round((t.n - t.w) / t.n * 100) : null })).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101)); };
/** เลือกข้อของรอบนี้: ถึงกำหนดทบทวนก่อน เหลือที่ให้ข้อใหม่อย่างน้อยหนึ่งในสาม ข้อใหม่เริ่มจากเรื่องที่อ่อน */
export function pick(B, n, now, topic = '') {
  const weak = new Map(topics(B).map((t, i) => [t.t, t.pct == null ? 50 : t.pct + i / 100])), L = topic ? B.q.filter(x => x.t === topic || x.t.includes(topic)) : B.q;
  const due = L.filter(x => x.s.n && x.s.due <= now).sort((a, b) => a.s.box - b.s.box || a.s.due - b.s.due), fresh = L.filter(x => !x.s.n).sort((a, b) => weak.get(a.t) - weak.get(b.t)), later = L.filter(x => x.s.n && x.s.due > now).sort((a, b) => a.s.box - b.s.box || a.s.due - b.s.due);
  const keep = Math.min(fresh.length, Math.ceil(n / 3)), out = due.slice(0, n - keep); out.push(...fresh.slice(0, n - out.length)); out.push(...due.slice(out.filter(x => due.includes(x)).length).slice(0, n - out.length)); out.push(...later.slice(0, n - out.length)); return out.slice(0, n);
}
const mix = l => { const r = [...l], b = crypto.getRandomValues(new Uint32Array(r.length)); for (let i = r.length - 1; i > 0; i--) { const j = b[i] % (i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };
export async function newSet(env, uid, key, B, n, topic) { // ลำดับตัวเลือกของชุดนี้เก็บไว้ในชุด: "ถูกทุกข้อ" อยู่ท้ายเสมอ
  const L = pick(B, n, Date.now(), topic); if (!L.length) return null; const id = rand(8), it = mix(L).map(x => ({ id: x.id, ...(x.c && { o: [...mix(x.c.map((_, i) => i).filter(i => !LAST.test(x.c[i]))), ...x.c.map((_, i) => i).filter(i => LAST.test(x.c[i]))] }) }));
  await remember(env, uid, 'qset', id, { key, name: B.name, it, at: Date.now() }); return { id, n: it.length, it };
}
const setMark = (s, B) => `\n\n[[qz:${s.id}|${B.name.replace(/[\]|[\n]/g, ' ').slice(0, 60)}|${s.n}]]\n`;
/** ชุดที่ส่งให้หน้าเว็บ: ข้อที่ยังไม่ตอบไม่มีเฉลย */
function view(set, B) {
  const by = new Map(B.q.map(x => [x.id, x])), it = set.it.map((s, i) => { const x = by.get(s.id); if (!x) return null; const done = s.r !== undefined; return { i, t: x.t, q: x.q, ...(x.c && { c: s.o.map(k => x.c[k]) }), ...(s.v !== undefined && { v: s.v }), ...(done && { ok: s.r }), ...((done || s.v !== undefined) && { a: x.c ? s.o.indexOf(x.a) : x.a[0], why: x.why, src: x.src, due: x.s.due }) }; }).filter(Boolean);
  const ok = it.filter(x => x.ok === true).length, left = it.filter(x => x.ok === undefined).length; return { name: set.name, it, ok, left, ...(set.nx && { nx: set.nx }), ...(!left && { sum: { topics: topics(B).filter(t => t.n).slice(0, 6), due: B.q.filter(x => x.s.n && x.s.due <= Date.now()).length, fresh: B.q.filter(x => !x.s.n).length, all: B.q.length, next: Math.min(...B.q.filter(x => x.s.n && x.s.due > Date.now()).map(x => x.s.due), Infinity) || 0, exam: B.exam || 0 } }) };
}
/** ตอบหนึ่งข้อ · v = เลขตัวเลือกบนหน้าจอ หรือข้อความ · self = ผู้เรียนตัดสินเอง (คำตอบเขียนเอง) */
function answer(set, B, i, v, self, now) {
  const s = set.it[i], x = s && B.q.find(q => q.id === s.id); if (!x || s.r !== undefined) return false;
  if (typeof self === 'boolean' && !x.c && s.v !== undefined) { s.r = self; mark(x, self, now, B.exam); return true; } if (s.v !== undefined) return false;
  const pickd = x.c ? s.o[v] : S(v, 300); if (x.c && !Number.isInteger(pickd)) return false; s.v = x.c ? v : pickd; const r = right1(x, pickd); if (r !== null) { s.r = r; mark(x, r, now, B.exam); } return true;
}
const LET = { ก: 0, ข: 1, ค: 2, ง: 3, จ: 4, ฉ: 5, a: 0, b: 1, c: 2, d: 3, e: 4, f: 5 };
const report = B => { const T = topics(B), now = Date.now(), due = B.q.filter(x => x.s.n && x.s.due <= now).length; return `Subject "${B.name}": ${B.q.length} questions, ${B.q.filter(x => x.s.n).length} asked so far, ${B.q.filter(x => x.s.box >= 3).length} firmly known, ${due} due for review now.${B.exam ? ` Exam: ${new Date(B.exam + 7 * 36e5).toISOString().slice(0, 10)}.` : ''}\nBy topic, weakest first:\n${T.map(t => `- ${t.t}: ${t.n ? `${t.pct}% right of ${t.n} answers` : 'not asked yet'}, ${t.all} questions`).join('\n')}`; };

export async function quizTool(a, ctx) {
  const bad = m => ({ ok: false, label: 'quiz', result: 'Error: ' + m }), { env, uid } = ctx; if (!ctx.recall || !uid) return bad('there is no question bank here.'); if (ctx.temp) return bad('this is a temporary chat, so nothing can be kept. Tell the user to open a normal chat to practise with a question bank, or ask the questions here one by one without this tool.');
  const act = String(a.do || (a.questions ? 'add' : a.answers ? 'mark' : 'ask')).toLowerCase(), now = Date.now(); let set = null; if (act === 'mark') { set = await recall(env, uid, 'qset', String(a.set || '')); if (!set) return bad('"set" is the id of a round that was asked before.'); }
  const name = S(a.subject, 80) || set?.name || 'ทั่วไป', key = set?.key || subjectKey(name), B = await recall(env, uid, 'quiz', key) || { name, q: [], exam: 0 }, n = Math.min(20, Math.max(1, Math.round(+a.n) || 5));
  if (/^\d{4}-\d{2}-\d{2}$/.test(a.exam || '')) { let y = +a.exam.slice(0, 4); if (y > 2400) y -= 543; const at = Date.parse(`${y}${a.exam.slice(4)}T00:00:00+07:00`); if (at > now) B.exam = at; }
  if (act === 'delete') { await env.DB.prepare("DELETE FROM work_data WHERE user_id=? AND kind='quiz' AND key=?").bind(uid, key).run(); return { ok: true, label: name, q: name, result: B.q.length ? `Deleted the bank "${B.name}" (${B.q.length} questions).` : `There is no bank called "${name}".` }; }
  if (act === 'progress') { if (B.q.length) return { ok: true, label: name, q: B.name, n: B.q.length, step: { what: 'sum' }, result: report(B) + '\nTell the user in their language: what is weak, and what to do next.' }; const l = await env.DB.prepare("SELECT key FROM work_data WHERE user_id=? AND kind='quiz' ORDER BY updated_at DESC LIMIT 20").bind(uid).all(); return { ok: true, label: name, q: name, n: 0, step: { what: 'sum' }, result: `No bank called "${name}" yet.${l.results.length ? ` Subjects so far: ${l.results.map(x => x.key).join(', ')}.` : ''}` }; }
  if (act === 'mark') {
    const L = a.answers && typeof a.answers === 'object' ? Object.entries(a.answers) : [], out = []; for (const [k, v] of L) { const i = parseInt(k, 10) - 1, x = B.q.find(q => q.id === set.it[i]?.id); if (!x) continue; const t = String(v ?? '').trim(), c = x.c ? LET[t[0]?.toLowerCase()] ?? (/^\d/.test(t) ? parseInt(t, 10) - 1 : set.it[i].o.findIndex(o => bare(x.c[o]) === bare(t))) : t; answer(set, B, i, c, undefined, now); const s = set.it[i]; out.push(`${i + 1}. ${s.r === true ? 'RIGHT' : s.r === false ? 'WRONG' : 'compare it yourself'} · answered: ${x.c ? x.c[s.o[s.v]] ?? '-' : s.v ?? '-'} · right answer: ${x.c ? x.c[x.a] : x.a.join(' / ')}${x.why ? ` · ${x.why}` : ''}${x.src ? ` · ${x.src.file}${x.src.page ? ` page ${x.src.page}` : ''}` : ''}`); }
    await remember(env, uid, 'quiz', key, B); await remember(env, uid, 'qset', String(a.set), set); return { ok: true, label: name, q: B.name, n: out.length, step: { what: 'mark' }, result: `${out.join('\n')}\n\n${report(B)}` };
  }
  let note = '', added = 0;
  if (act === 'add') {
    const docs = []; for (const f of (await ctx.docNames?.() || []).slice(0, 20)) { const d = await ctx.docText(f); if (d?.text) docs.push(indexDoc(d)); } if (Number(a.file_id) > 0) { const d = await ctx.docText?.('file_id=' + a.file_id); if (d) docs.push(indexDoc(d)); }
    const L = Array.isArray(a.questions) ? a.questions.slice(0, 40) : [], have = new Set(B.q.map(x => bare(x.q))), no = []; if (!L.length) return bad('"questions" is empty.');
    L.forEach((raw, i) => { const r = takeQuestion(raw, docs, have); if (r.x) { B.q.push(r.x); have.add(bare(r.x.q)); added++; } else no.push(`${i + 1}. ${S(raw?.q, 60)}: ${r.why}`); }); if (B.q.length > MAX_Q) B.q = [...B.q].sort((x, y) => (y.s.box < 5) - (x.s.box < 5)).slice(0, MAX_Q);
    note = `Added ${added} of ${L.length} questions to "${B.name}"${docs.length ? ', each quote found in the file' : ' (no file in this chat, so nothing was checked against a source: say so)'}.${a.questions.length > 40 ? ` One call takes 40, so ${a.questions.length - 40} more were left out: send them in another call.` : ''}${no.length ? `\nNot added:\n${no.join('\n')}${docs.length ? '\nCopy each quote exactly from the file, 5 to 30 words, and send only those again.' : ''}` : ''}`; if (!added && !B.q.length) return { ...bad(note), label: name };
  } else if (!B.q.length) return bad(`there is no question in "${name}" yet. Write 8 to 12 questions from the user's file and send them with do "add".`);
  await remember(env, uid, 'quiz', key, B); const s = await newSet(env, uid, key, B, n, S(a.topic, 60)); if (!s) return bad(`no question on "${a.topic}" in this bank.`);
  const by = new Map(B.q.map(x => [x.id, x]));
  return { ok: true, label: name, q: B.name, n: s.n, step: { what: 'ask', ...(added && { add: added }) }, emit: setMark(s, B), result: `${note}${note ? '\n' : ''}A round of ${s.n} questions (set ${s.id}) is on the user's screen as a card they answer by tapping; code marks it and plans the review. The questions:\n${s.it.map((q, i) => { const x = by.get(q.id); return `${i + 1}. ${x.q}${x.c ? ` [${q.o.map((o, k) => `${'กขคงจฉ'[k]} ${x.c[o]}`).join(' · ')}]` : ''}`; }).join('\n')}\n\nNow end with one short line in the user's language. Do not repeat the questions and do not give answers. If the user types answers in the chat, call quiz with do "mark", this set and "answers" {"1":"ข"}.` };
}

/** /api/quiz/<ชุด>: ดูชุด ตอบ และขอรอบใหม่ (เฉพาะของตัวเอง ไม่เรียก AI) */
export async function quizApi(req, env, u, path) {
  const m = /^\/api\/quiz\/([0-9a-f]{16})(\/next)?$/.exec(path); if (!m) return err('ไม่พบ', 404); const set = await recall(env, u.id, 'qset', m[1]), B = set && await recall(env, u.id, 'quiz', set.key); if (!set || !B) return err('ชุดนี้ถูกลบหรือหมดอายุแล้ว', 404);
  if (m[2] && req.method === 'POST') { const old = set.nx && await recall(env, u.id, 'qset', set.nx); if (old) return json({ id: set.nx, ...view(old, B) }); // กดซ้ำหรือกดจากอีกเครื่อง = รอบเดิม
    const s = await newSet(env, u.id, set.key, B, set.it.length); if (!s) return err('ไม่มีข้อเหลือแล้ว', 404); set.nx = s.id; await remember(env, u.id, 'qset', m[1], set); return json({ id: s.id, ...view(await recall(env, u.id, 'qset', s.id), B) }); }
  if (req.method === 'POST') { const b = await req.json().catch(() => ({})), i = Math.floor(+b.i); if (!(i >= 0 && i < set.it.length)) return err('ไม่พบข้อนี้', 404); if (answer(set, B, i, typeof b.v === 'number' ? Math.floor(b.v) : b.v, b.self, Date.now())) { await remember(env, u.id, 'quiz', set.key, B); await remember(env, u.id, 'qset', m[1], set); } return json(view(set, B)); }
  return json(view(set, B));
}
export const cleanSets = (env, now = Date.now()) => env.DB.prepare("DELETE FROM work_data WHERE kind='qset' AND updated_at<?").bind(now - SETS_DAYS * DAYMS).run();
