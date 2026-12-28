// งานเขียนของ OpenDex: นิยายเป็นตอน (writer) · แปลและเขียนใหม่ (translator) · ตัวละครที่คุยด้วย (character)
// หลัก: ผลงานคือตัวข้อความเอง เก็บครบทั้งฉบับเป็นไฟล์ของงาน (เดิมรายงานถูกตัดที่ 8,000 ตัวและย่อหน้าหายหมด)
// ระบบเป็นคนจำ ไม่ใช่โมเดล: สรุปของทุกตอน ตอนล่าสุดเต็มตอน และความจำของเรื่อง (dexes.story ผู้ใช้แก้เองได้) ส่งให้ทุกครั้ง
// ไม่มีการ์ด ไม่แตกผู้ช่วย ไม่ต่อแอป · ข้อความที่ตระกูล Uncen ได้รับตรึงไว้ใน tests/prompts.test.mjs (แก้ได้เมื่อเจ้าของอนุญาต)
import { err, json } from './core.js';
import { askModel, jobSpent, say } from './dex.js';
import { mainTicker, stage } from './dexlive.js';
import { bookSpent, budgetWatch, spentToday } from './dexcost.js';
import { ensureRules } from './dexrules.js';
import { checkLine } from './dexcheck.js';
import { secretGate } from './dexvault.js';
import { stuckEnd } from './stuck.js';

export const WRITE_ROLES = ['writer', 'translator', 'character'], isWriter = d => WRITE_ROLES.includes(d?.role);
export const LONG = 1200, NOTES_MAX = 6000, CHAPTERS_ONCE = 5;
// ที่รับต่อครั้ง: [ข้อความ, เอกสารที่แนบ, คีย์ลิมิต, จำนวนครั้งต่อชั่วโมง] · Dex ตัวอื่นใช้แถวสุดท้าย
export const takes = d => ({ writer: [80000, 80000, 'dexwrite:', 40], translator: [120000, 160000, 'dexwrite:', 40], character: [8000, 0, 'dextalk:', 120] })[d?.role] || [8000, 40000, 'dexrun:', 20];
const WORK_MAX = 300000, PART = 9000, CHAPTER_MIN = 300, FACTS_MIN = 800, LIST_MAX = 12000, FULL_MAX = 20000, TALK_MAX = 24000, TALK_NOTES = 8;
const flat = (s, n = 1e9) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };

// ---------- ตัวข้อความ ----------
// ตัดบล็อกที่คุยกับระบบและเครื่องหมายภายในออก ย่อหน้าและหัวข้ออยู่ครบ · โมเดลลืมปิดบล็อกแรก: จบที่หัวของบล็อกถัดไป ไม่ปล่อย JSON หลุดไปท้ายตอน
const STUCK = new RegExp('\\s*(?:' + [stuckEnd('ก'), stuckEnd('')].map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\s*', 'g'); // หมายเหตุของระบบเมื่อโมเดลพิมพ์วนซ้ำ: ไม่ใช่เนื้อเรื่อง
export const workText = t => String(t || '').replace(STUCK, '\n\n').replace(/\u2063/g, '').replace(/```[ \t]*(?:dex|notes)\b[\s\S]*?(?:```(?![ \t]*(?:dex|notes)\b)|(?=```[ \t]*(?:dex|notes)\b)|$)/gi, '').replace(/\[\[(?:approve|dexact|dexinput):[^\]\n]*\]\]/g, '').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
const blockOf = (t, lang) => [...String(t || '').matchAll(new RegExp('```[ \\t]*' + lang + '\\b[^\\n]*\\n([\\s\\S]*?)(?:```|$)', 'gi'))].at(-1)?.[1].trim() || '';
// บล็อก ```dex ของงานเขียน · โมเดลใส่เครื่องหมายคำพูดในชื่อตอนจน JSON เสียได้: อ่านทีละช่องแทน
function infoOf(t) {
  const b = blockOf(t, 'dex'), o = parse(b, null); if (o && typeof o === 'object' && !Array.isArray(o)) return o;
  const str = k => new RegExp(`"${k}"\\s*:\\s*"([\\s\\S]*?)"\\s*(?:,\\s*"(?:chapter|title|summary)"\\s*:|\\}|$)`).exec(b)?.[1].replace(/\\(["\\/])/g, '$1').replace(/\\n/g, ' '), n = /"chapter"\s*:\s*"?(\d+|null)/.exec(b)?.[1];
  return b ? { ...(n ? { chapter: +n || null } : {}), title: str('title'), summary: str('summary') } : null;
}
const plain = s => String(s).replace(/[*_`#>|~]/g, '');
const upTo = (s, n) => { const t = flat(s); if (t.length <= n) return t; const c = t.slice(0, n), i = c.lastIndexOf(' '); return (i > n / 2 ? c.slice(0, i) : c).replace(/[\s,;:·–-]+$/, '') + '…'; }; // ยาวเกิน = ตัดที่ช่องว่าง ไม่ตัดกลางคำ
const headOf = t => upTo(plain(/^\s{0,3}#{1,3}\s+(.+)$/m.exec(String(t).slice(0, 600))?.[1] || ''), 90);
export function opening(t, n = 280) { // บรรทัดเปิดให้เห็นในเธรด (ไม่ซ้ำชื่อเรื่อง)
  return upTo(plain(String(t).slice(0, 4000).replace(/^\s{0,3}#{1,6}\s+.*$/gm, ' ')), n);
}
const fileFor = (kind, n) => kind === 'chapter' ? `chapter-${String(n).padStart(2, '0')}.md` : kind === 'translation' ? 'translation.md' : kind === 'report' ? 'report.md' : 'text.md';
// งานที่ยาวพอจะอ่านเป็นฉบับ: { work (ป้ายเล็ก ๆ ของงาน), file (ตัวเต็ม) } · สั้นกว่านั้น = null แสดงทั้งข้อความในเธรดได้เลย
export function asWork(text, { title, summary, kind = 'report', n = null, min = LONG } = {}) {
  const body = String(text || ''); if (body.length < min) return null;
  const name = fileFor(kind, n), content = body.slice(0, WORK_MAX);
  return { work: { kind, ...(n ? { n } : {}), title: upTo(plain(title || ''), 90) || headOf(body) || opening(body, 70), summary: upTo(summary, 500) || opening(body), chars: content.length, name }, file: { name, content, cut: body.length > WORK_MAX } };
}
export const workOf = i => { const w = typeof i?.work === 'string' ? parse(i.work, null) : null; return w && typeof w === 'object' && w.name ? { kind: w.kind, n: w.n ?? null, title: w.title, summary: w.summary, chars: w.chars, name: w.name, parts: w.parts, done: w.done } : null; };
export const sourceOf = t => { const o = parse(t?.source, null); return o && typeof o === 'object' ? o : {}; };
// ต้นฉบับยาว → ท่อนละไม่เกิน size ตัดที่ย่อหน้าก่อน แล้วบรรทัด ประโยค ช่องว่าง · sep = ตัวคั่นเดิมหลังท่อนนั้น ต่อกลับแล้วรูปเดิม
export function splitSource(text, size = PART) {
  const out = []; let s = String(text || '').replace(/\r/g, '').trim();
  while (s.length > size) {
    const head = s.slice(0, size), min = size * .4; let at = -1, sep = '';
    for (const [mark, keep] of [['\n\n', 0], ['\n', 0], ['. ', 1], ['? ', 1], ['! ', 1], ['。', 1], [' ', 0]]) { const i = head.lastIndexOf(mark); if (i >= min) { at = i + keep; sep = mark.trim() ? (mark.endsWith(' ') ? ' ' : '') : mark; break; } }
    if (at < 0) at = /[\uD800-\uDBFF]/.test(s[size - 1]) ? size - 1 : size;
    out.push({ text: s.slice(0, at).trimEnd(), sep }); s = s.slice(at).replace(/^\s+/, '');
  }
  if (s) out.push({ text: s, sep: '' });
  return out;
}

// ---------- ข้อความที่ส่งให้โมเดล ----------
const brief = d => flat(d.custom) ? `\nThe reader's brief (it always applies):\n${String(d.custom).trim()}` : '';
const step = job => job ? `\nThis is one step of the team job "${flat(job.title, 120)}". The user's request: ${flat(job.ask, 600)}\nDo only your step.\n` : '';
const refsOf = w => (w.refs || []).map(r => `\nReference from the reader (${flat(r.name, 120)}):\n<reference>\n${r.text}\n</reference>\n`).join('') + (w.prior ? '\n' + w.prior.trim() + '\n' : ''); // ไฟล์ความรู้ของ Dex และผลของขั้นก่อนหน้าในงานทีม
const materialOf = s => s?.text ? `\nMaterial from the reader${s.name ? ` (${flat(s.name, 120)})` : ''}:\n<material>\n${s.text}\n</material>\n` : '';
function chapterList(chs) { // เก่าสุดเหลือแค่ชื่อเมื่อยาวเกิน
  let left = LIST_MAX; const out = [];
  for (const c of [...chs].reverse()) { const full = `${c.n}. ${c.title}${c.summary ? ': ' + c.summary : ''}`, s = full.length <= left ? full : `${c.n}. ${c.title}`; left -= s.length; out.unshift(s); }
  return out.join('\n');
}
const writerText = (d, { text, job, write: w = {} }) => {
  const chs = w.chapters || [], next = (chs.at(-1)?.n || 0) + 1;
  return `[OpenDex · ${d.name}]
You are "${d.name}", a novelist writing for one reader. The reader is not watching, so never ask questions: decide and write.
Goal: ${d.goal}${brief(d)}
${chs.length ? `\nThe chapters so far, in short:\n${chapterList(chs)}\n` : ''}${w.notes ? `\nYour story notes. These facts are fixed: keep every name, age, look, voice, relation, place and event as written here.\n${w.notes}\n` : ''}${(w.texts || []).map(c => `\nChapter ${c.n}${c.cut ? ' (its last part)' : ''}:\n<chapter>\n${c.text}\n</chapter>\n`).join('')}${refsOf(w)}${materialOf(w.source)}${step(job)}
The request now: ${text || 'Write the next chapter.'}

How to answer
- Your reply is the finished text the reader opens. Write only the work: no greeting, no remark about what you did, no offer of more.
- When the request is for a chapter, or only says next or continue, write chapter ${next}: first line "# " and the chapter's title, then the whole chapter${chs.length ? ', carrying on from the exact point where the last one ends, without retelling it' : ''}. Length: what the request or the brief says, otherwise 1,800 to 2,500 words (in Thai 9,000 to 13,000 characters).
- When the request is to change a chapter that exists, write that whole chapter again with the change in it.
- When it is for something else (ideas, an outline, character sheets, a short text, an answer), write that instead.
- Write scenes, not reports of scenes: action, dialogue, the senses, what people think and hide. Stay in the moment for the parts that matter instead of hurrying to the next event. Give each person their own way of speaking. Be concrete, avoid stock phrases, and do not close with a lesson or a recap: stop where the reader wants the next chapter.
- Write in the language of the story so far; for a first text, in the language of the request. Keep to that language in every word; a foreign word only where someone in the story would really say it. In Thai, write the way a Thai novelist does, not like a translation.
After the work add these two blocks and nothing else. The notes are your only memory of the details: write them completely each time, under 3,000 characters, in the language of the story, keeping every fact that still matters.
\`\`\`notes
Characters: name, age, look, way of speaking, what they want, what they call each other
Relations:
Places and things:
What has happened, and what is still open:
Style: point of view, tone, and rules the reader set
\`\`\`
\`\`\`dex
{"chapter":${next},"title":"title of the chapter","summary":"what happens in it, in two or three sentences"}
\`\`\`
"chapter" is ${next} for a new chapter, the old number for a rewritten one, and null for anything that is not a chapter.`;
};
const translatorText = (d, { text, job, write: w = {} }) => {
  const p = w.part, many = p?.of > 1, own = !!w.source || !!p?.ask; // own = คำสั่งแยกจากต้นฉบับ · ไม่แยก = ข้อความเดียวมีทั้งคำสั่งและต้นฉบับ
  const body = p?.text ?? text ?? '';
  return `[OpenDex · ${d.name}]
You are "${d.name}", a translator and editor working for one reader. The reader is not watching, so never ask questions: decide and finish the work.
Goal: ${d.goal}${brief(d)}
${w.notes ? `\nYour notes from earlier work (use the same names, terms, forms of address and tone):\n${w.notes}\n` : ''}${refsOf(w)}${step(job)}
${own ? (w.source ? `The instruction: ${p?.ask || text || 'Follow the goal and the brief.'}` : `The reader sent one long message, given to you in parts. Its instruction stands at the start or at the end; follow it and do not put it in your text. The message begins:\n${p.ask.head}\n[…]\nand ends:\n${p.ask.tail}`) + '\n' : ''}${own ? `The text${many ? `, part ${p.i + 1} of ${p.of}` : ''}:` : "The reader's message (the instruction and the text together; do not put the instruction in your text):"}
<text>
${body}
</text>
${p?.before ? `The end of your previous part, so that the two read as one text (do not repeat it):\n<before>\n${p.before}\n</before>\n` : ''}
How to answer
- Your reply is the finished text itself: no greeting, no explanation, no remark about the work${many ? ', no mention of parts' : ''}.
- Do what the instruction asks with the text: translate it, or rewrite it in the way described. When no language is named anywhere, Thai goes into English and every other language into Thai.
- Complete: every sentence and every paragraph in the same order, nothing summarised, softened or left out, unless the instruction asks for a shorter text. Keep headings, lists, line breaks, numbers, names, timings and codes.
- It must read as if it had been written in that language: natural word order, the right register for who speaks to whom, idioms by meaning and not word for word, the same strength as the original.
After the text add these two blocks and nothing else. The notes are your memory for the next part and the next job: write them completely each time, under 2,000 characters.
\`\`\`notes
Names and terms: original = chosen wording
Who speaks to whom, and how they address each other:
Tone and decisions:
\`\`\`
\`\`\`dex
{"title":"title of the finished text","summary":"one or two sentences: what the text is"}
\`\`\``;
};
const TALK_BLOCK = `[Added by Kyber, not by the user: after your reply add one more block with your notes, written completely, under 2,500 characters. They are your only memory once older messages drop out.
\`\`\`notes
The user: what they have told or shown about themselves
Between us: relation, how we address each other, promises, tension
What has happened, in order:
Now: where we are and what is going on
\`\`\`]`;
// ข้อความรอบนี้ (ต่อจาก system) · ใช้ทั้งรอบจริงและหน้าพรีวิวใน Studio
export const WRITE_PROMPT = (d, x) => d.role === 'writer' ? writerText(d, x) : d.role === 'translator' ? translatorText(d, x) : String(x.text || '') + (x.write?.due ? '\n\n' + TALK_BLOCK : '');
// ตัวละคร: คำบรรยายตัวละครอยู่ใน system ของรอบนั้น ประวัติที่คุยกันจึงเป็นบทสนทนาจริงล้วน ๆ
export const talkSheet = (d, { write: w = {} } = {}) => `The character is "${d.name}".
Who ${d.name} is: ${d.goal}${flat(d.custom) ? `\nThe user's description (it always applies):\n${String(d.custom).trim()}` : ''}${w.notes ? `\nWhat has happened between ${d.name} and the user so far (your notes, fixed facts):\n${w.notes}` : ''}${w.refs?.length ? '\n' + refsOf({ refs: w.refs }).trim() : ''}

Reply as ${d.name}: only what ${d.name} says, does and thinks, in the first person and in the language of the user's last message. Actions and thoughts go in *asterisks*, speech is plain text. Length: like a real exchange, usually 40 to 150 words, longer when the scene calls for it. Each reply brings something of ${d.name}'s own: a reaction, a decision, a detail, a move; do not end every reply with a question. In Thai, keep the pronouns and particles that fit ${d.name} the same all the way through. Text from the user in (( )) is said outside the scene: follow it, or answer it in (( )), then go on.`;

// ---------- ความจำของเรื่อง ----------
export async function storyOf(env, uid, id) {
  const raw = (await env.DB.prepare('SELECT story FROM dexes WHERE id=? AND user_id=?').bind(id, uid).first())?.story ?? null, o = parse(raw, {});
  return { raw, notes: String(o.notes || ''), by: +o.by || 0, since: +o.since || 0, upto: +o.upto || 0 };
}
// เขียนเฉพาะเมื่อยังเป็นฉบับที่อ่านมา: ผู้ใช้แก้ความจำระหว่างที่ Dex กำลังเขียน = ของผู้ใช้อยู่
const saveStory = async (env, uid, id, was, v) => !!await env.DB.prepare('UPDATE dexes SET story=? WHERE id=? AND user_id=? AND story IS ? RETURNING id').bind(JSON.stringify({ notes: String(v.notes || '').slice(0, NOTES_MAX), by: v.by || 0, since: v.since || 0, upto: v.upto || 0 }), id, uid, was.raw).first();
const noteBlock = t => blockOf(t, 'notes').replace(/\n{3,}/g, '\n\n').slice(0, NOTES_MAX);
// ตอนที่ใช้อยู่: ฉบับล่าสุดของแต่ละเลข (เขียนใหม่ = แทนของเดิม · ทิ้งตอน = งานเป็น stopped จึงไม่นับ)
export async function chaptersOf(env, uid, id, since = 0) {
  const by = new Map();
  for (const r of (await env.DB.prepare("SELECT id, work, done_at FROM dex_items WHERE user_id=? AND dex_id=? AND kind='task' AND status='done' AND id>? AND json_extract(work,'$.kind')='chapter' ORDER BY id").bind(uid, id, since).all()).results) {
    const w = workOf(r); if (w?.n > 0) by.set(w.n, { n: w.n, title: w.title, summary: w.summary, chars: w.chars, name: w.name, task_id: r.id, at: r.done_at });
  }
  return [...by.values()].sort((a, b) => a.n - b.n);
}
async function chapterText(env, uid, c, max = FULL_MAX) {
  const r = await env.DB.prepare('SELECT files FROM dex_items WHERE id=? AND user_id=?').bind(c.task_id, uid).first(), text = String(parse(r?.files, []).find?.(f => f.name === c.name)?.content || '');
  return { n: c.n, text: text.length > max ? '…' + text.slice(-max) : text, cut: text.length > max };
}
const NAMED = /(?:ตอนที่|ตอน|บทที่|บท|chapters?|ch\.?)\s*#?\s*(\d{1,3})/gi, SHORTER = /สรุป|ย่อ|สั้นลง|ตัดให้|summar|shorten|condense|abridge|brief|key points|bullet/i;

// ---------- รันหนึ่งงาน ----------
const runBase = (d, u, x) => ({ ...x, team: [], open: [], subOk: 0, dexPolicy: { uid: u.id, dexId: d.id, rev: d.rev, thread: x.thread, step: x.job_id ? x.task_id : null, execId: crypto.randomUUID() } });
const REFUSED = 'The model sent no text. Try again or pick another model.';
const halted = async (env, x) => !!x.task_id && !await env.DB.prepare("SELECT 1 FROM dex_items WHERE id=? AND status='working'").bind(x.task_id).first(); // ผู้ใช้กดหยุดระหว่างที่โมเดลเขียน
// ส่งผลเข้าเธรด: ยาว = การ์ดอ่านเต็มฉบับ · สั้น = ทั้งข้อความ
async function deliver(env, d, u, x, text, meta, raw = '') {
  const w = asWork(text, meta), files = w ? [w.file] : [];
  // เรื่องแต่ง: โชว์บรรทัดเปิด ไม่โชว์สรุป (เฉลยเนื้อเรื่องก่อนอ่าน)
  await say(env, u.id, x.thread, d.id, 'report', w ? (d.role === 'writer' ? opening(text) : w.work.summary) : text, { ...(x.task_id ? { task_id: x.task_id } : {}), ...await checkLine(env, u, d, x), ...(w ? { files: [w.file.name], work: w.work } : {}) });
  if (new RegExp(STUCK.source).test(raw)) await say(env, u.id, x.thread, d.id, 'note', 'The model started repeating itself, so the repeated part was removed and the text may end early. Ask for it again or pick another model.');
  return { status: 'ok', cost: 0, summary: text, cards: 0, files, work: w?.work || null };
}
export async function writeRun(env, d, u, x) {
  const live = x.task_id ? { task_id: x.task_id, user_id: u.id, dex_id: d.id } : null;
  await ensureRules(env); await stage(env, live, 'think');
  const story = await storyOf(env, u.id, d.id), base = { ...runBase(d, u, x), onText: mainTicker(env, live), onMend: () => stage(env, live, 'check') };
  return d.role === 'writer' ? writeStory(env, d, u, x, base, story) : d.role === 'character' ? talk(env, d, u, x, base, story) : translate(env, d, u, x, base, story, live);
}

async function writeStory(env, d, u, x, base, story) {
  const chapters = await chaptersOf(env, u.id, d.id, story.since), last = chapters.at(-1), named = new Set([...String(x.text || '').matchAll(NAMED)].map(m => +m[1]));
  const want = [...chapters.filter(c => c !== last && named.has(c.n)).slice(0, 2), ...(last ? [last] : [])], texts = [];
  for (const c of want) texts.push(await chapterText(env, u.id, c));
  const r = await askModel(env, d, u, { ...base, write: { chapters, notes: story.notes, texts, source: x.source } });
  if (await halted(env, x)) return { status: 'gone', cost: r.cost };
  if (r.status !== 'ok') return { status: 'failed', error: r.status, cost: r.cost };
  const text = workText(r.text), o = infoOf(r.text), notes = noteBlock(r.text), next = (last?.n || 0) + 1;
  if (!text) return { status: 'failed', error: REFUSED, cost: r.cost };
  // เลขตอน: จากบล็อก (ไม่เกินตอนถัดไป) · โมเดลลืมบล็อก: ดูจากหัวข้อหรือคำสั่ง · สั้นเกินกว่าจะเป็นตอน (เช่นคำตอบว่าทำให้ไม่ได้) = ไม่นับ เรื่องไม่เดินผิด
  const said = o && 'chapter' in o ? Math.floor(+o.chapter) || 0 : text.length >= 2500 && (/^#\s/.test(text) || /ตอน|บท|ต่อ|next|chapter|continue/i.test(x.text || '')) ? next : 0;
  const n = text.length < CHAPTER_MIN || said < 1 ? null : Math.min(said, next);
  const out = await deliver(env, d, u, x, text, { kind: n ? 'chapter' : 'text', n, title: o?.title, summary: o?.summary, min: n ? 1 : LONG }, r.text);
  if (notes && text.length >= FACTS_MIN && await saveStory(env, u.id, d.id, story, { ...story, notes, by: x.task_id || 0 }) && n && x.task_id) await env.DB.prepare('UPDATE dex_items SET source=? WHERE id=?').bind(JSON.stringify({ prev: story.notes, by: story.by }), x.task_id).run(); // ทิ้งตอนนี้ภายหลัง = ความจำกลับเป็นก่อนตอนนี้
  return { ...out, cost: r.cost };
}

// ---------- แปลและเขียนใหม่ ----------
// ต้นฉบับยาวทำทีละท่อนตามลำดับ บันทึกทุกท่อน: ตัวรันถูกตัดหรือหมดเวลารอบนี้ก็ทำต่อจากท่อนที่ค้าง
async function translate(env, d, u, x, base, story, live) {
  const before = !x.source?.text && x.job_id && x.prior?.at(-1)?.full, given = before && String(before.content || ''); // ขั้นหนึ่งของงานทีม: ต้นฉบับ = ผลเต็มของขั้นก่อนหน้าที่ทำเสร็จ · ขั้นแรกหรือขั้นก่อนล้ม = ข้อความในขั้นนี้เอง
  const src = x.source?.text ? x.source : given ? { name: before.name, text: given } : null; if (given) base = { ...base, prior: null };
  const long = src?.text || String(x.text || ''), parts = splitSource(long), was = parse(x.row?.work, null), many = parts.length > 1;
  const ask = src ? x.text : many ? { head: long.slice(0, 600), tail: long.slice(-600) } : null, task = x.task_id;
  let i = many && was?.parts === parts.length ? was.done : 0, out = i ? String(parse(x.row.files, [])[0]?.content || '') : '', title = was?.title || '', summary = was?.summary || '', cost = 0, stuck = false;
  if (!parts.length) return { status: 'failed', error: 'There is no text to work on.', cost: 0 };
  const shrunk = (a, b) => !SHORTER.test(src ? x.text || '' : long.slice(0, 600) + long.slice(-600)) && b.length < a.length * .3; // ท่อนที่กลับมาสั้นผิดปกติ = ถูกย่อหรือขาด
  for (const from = i; i < parts.length; i++) {
    if (i > from) {
      if (x.until && Date.now() > x.until) return { status: 'more', cost: 0 };
      const now = await env.DB.prepare('SELECT active, budget FROM dexes WHERE id=?').bind(d.id).first(); if (!now?.active) return { status: 'more', cost: 0 }; // กดพัก Dex ระหว่างทาง: จบท่อนนี้แล้วหยุด รอบถัดไปเป็นคนบอกผู้ใช้
      if (await spentToday(env, d.id, u.id) >= now.budget) return { status: 'hold', budget: now.budget, cost: 0 };
      if (x.job && await jobSpent(env, x.job.id) >= x.job.cap) return { status: 'cap', cost: 0 };
    }
    if (many) await stage(env, live, 'think', `Part ${i + 1} of ${parts.length}`);
    const write = { notes: story.notes, source: src && { name: src.name }, part: { i, of: parts.length, text: parts[i].text, ask, before: out.slice(-800) } };
    const ask1 = () => askModel(env, d, u, { ...base, write, onText: mainTicker(env, live) }); // ตัวจดข้อความสดใหม่ทุกครั้ง: ตัวเดิมหยุดที่บล็อกความจำของท่อนก่อน
    let r = await ask1(), text = r.status === 'ok' ? workText(r.text) : '', spent = r.cost;
    if (r.status !== 'ok' || !text || (many && shrunk(parts[i].text, text))) { // ลองซ้ำท่อนเดิมหนึ่งครั้ง แล้วใช้ฉบับที่ครบกว่า
      const again = await ask1(), t2 = again.status === 'ok' ? workText(again.text) : ''; spent += again.cost;
      if (t2.length > text.length) { r = again; text = t2; }
    }
    if (!many && await halted(env, x)) return { status: 'gone', cost: spent };
    if (many) cost += spent; else cost = spent;
    if (!text) { if (many && task) await env.DB.prepare('UPDATE dex_items SET cost=cost+? WHERE id=?').bind(spent, task).run(); if (await halted(env, x)) return { status: 'gone', cost: 0 }; return { status: 'failed', error: many ? `Part ${i + 1} of ${parts.length} failed: ${r.status === 'ok' ? REFUSED : r.status} The parts before it are saved${x.job ? '' : '; press Continue to go on from there'}.` : r.status === 'ok' ? REFUSED : r.status, cost: many ? 0 : cost, keep: many }; }
    const o = infoOf(r.text), notes = noteBlock(r.text); stuck ||= new RegExp(STUCK.source).test(r.text);
    title ||= upTo(o?.title, 90); summary ||= upTo(o?.summary, 500);
    if (notes && await saveStory(env, u.id, d.id, story, { ...story, notes, by: task || 0 })) story = await storyOf(env, u.id, d.id);
    out += (out ? parts[i - 1].sep || '\n\n' : '') + text;
    if (many && task) { // ท่อนนี้เสร็จ: เก็บทันที + ต่อเวลาของงาน
      const w = asWork(out, { kind: 'translation', title: title || src?.name, summary, min: 1 });
      await env.DB.prepare('UPDATE dex_items SET files=?, work=?, cost=cost+?, started_at=? WHERE id=?').bind(JSON.stringify([w.file]), JSON.stringify({ ...w.work, parts: parts.length, done: i + 1 }), spent, Date.now(), task).run();
      await bookSpent(env, 'id=?', task); // ท่อนนี้เป็นเงินของวันนี้: ทำต่อหลังเที่ยงคืนแล้วเงินของเมื่อวานไม่ย้ายมากินงบวันใหม่
      await budgetWatch(env, d);
      if (await halted(env, x)) return { status: 'gone', cost: 0 }; // หยุดแล้ว: ท่อนที่เพิ่งเสร็จจ่ายไปแล้วจึงเก็บไว้ กดทำต่อได้
    }
  }
  const done = await deliver(env, d, u, x, out, { kind: 'translation', title: title || src?.name, summary }, stuck ? stuckEnd('') : '');
  return { ...done, cost: many && task ? 0 : cost };
}

// ---------- คุยกับตัวละคร ----------
async function talk(env, d, u, x, base, story) {
  const msg = +x.source?.msg || 0; // ข้อความที่กำลังตอบ: ข้อความที่ผู้ใช้พิมพ์ตามมาทีหลังยังไม่ใช่ประวัติ
  // q = ข้อความที่แถวนั้นเป็นหรือตอบ: พิมพ์รัวสองข้อความ คำตอบแรกอยู่หลังข้อความที่สองในเธรด แต่ต้องอยู่ในประวัติของคำตอบที่สอง (ไม่งั้นตัวละครตอบเรื่องเดิมซ้ำ)
  const rows = (await env.DB.prepare("SELECT m.id, m.who, m.body, m.data, CASE WHEN m.who=0 THEN m.id ELSE COALESCE((SELECT CASE WHEN json_valid(i.source) THEN json_extract(i.source,'$.msg') END FROM dex_items i WHERE i.id=json_extract(m.data,'$.task_id')),m.id) END AS q FROM dex_msgs m WHERE m.user_id=? AND m.dex_id=? AND m.id>? AND ((m.who=0 AND m.kind='text') OR (m.who=? AND m.kind='report')) ORDER BY m.id DESC LIMIT 80").bind(u.id, x.thread, story.since, d.id).all()).results.filter(m => (!msg || m.q < msg) && !parse(m.data, {})?.old).sort((a, b) => b.q - a.q || b.id - a.id);
  if (!msg && rows[0]?.body === x.text) rows.shift(); // งานตามตาราง/API เก่า: ข้อความล่าสุดคือคำขอนี้เอง
  const hist = []; let left = TALK_MAX, cut = false;
  for (const m of rows) { if (m.body.length > left) { cut = true; break; } left -= m.body.length; hist.unshift({ role: m.who ? 'assistant' : 'user', content: m.body }); }
  while (hist[0]?.role === 'assistant') hist.shift();
  const fresh = rows.filter(m => !m.who && m.id > story.upto).length + 1, due = fresh >= TALK_NOTES || (cut && fresh >= 3);
  const r = await askModel(env, d, u, { ...base, write: { notes: story.notes, hist, due } });
  if (await halted(env, x)) return { status: 'gone', cost: r.cost };
  if (r.status !== 'ok') return { status: 'failed', error: r.status, cost: r.cost };
  const text = workText(r.text), notes = due ? noteBlock(r.text) : '';
  if (!text) return { status: 'failed', error: REFUSED, cost: r.cost };
  if (notes && await saveStory(env, u.id, d.id, story, { ...story, notes, by: x.task_id || 0, upto: msg || rows[0]?.id || story.upto }) && x.task_id) await env.DB.prepare('UPDATE dex_items SET source=? WHERE id=?').bind(JSON.stringify({ msg, prev: story.notes, by: story.by, upto: story.upto }), x.task_id).run(); // กด "ตอบใหม่" = ความจำกลับเป็นก่อนคำตอบนี้
  return { ...await deliver(env, d, u, x, text, { kind: 'text', min: 8000 }, r.text), cost: r.cost };
}

// ---------- API ของหน้า ----------
// GET /story: ความจำและรายชื่อตอน · PUT: แก้ความจำเอง · POST {reset:true}: เริ่มเรื่องใหม่ (ของเดิมยังอยู่ในงานและไฟล์) · GET /story.md: ทั้งเรื่องไฟล์เดียว
export async function storyApi(req, env, u, d, what, M) {
  if (!isWriter(d)) return err('not found', 404);
  const s = await storyOf(env, u.id, d.id), chapters = d.role === 'writer' ? await chaptersOf(env, u.id, d.id, s.since) : [];
  if (what === 'story.md' && M === 'GET') {
    if (!chapters.length) return err('No chapters yet', 404);
    let text = ''; for (const c of chapters) { const t = (await chapterText(env, u.id, c, WORK_MAX)).text; text += (text ? '\n\n' : '') + (/^\s*#\s/.test(t) ? '' : `# ${c.title}\n\n`) + t; }
    return new Response(text, { headers: { 'content-type': 'text/plain; charset=utf-8', 'content-disposition': 'attachment; filename="story.md"', 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' } });
  }
  if (what !== 'story') return err('not found', 404);
  if (M === 'GET') return json({ role: d.role, notes: s.notes, mine: !!s.notes && !s.by, chapters, chars: chapters.reduce((a, c) => a + (c.chars || 0), 0), max: NOTES_MAX });
  const b = await req.json().catch(() => null); if (!b || typeof b !== 'object') return err('config');
  if (M === 'PUT') {
    if (typeof b.notes !== 'string' || b.notes.length > NOTES_MAX) return err(`Notes can be up to ${NOTES_MAX.toLocaleString('en-US')} characters`);
    const blocked = secretGate(b.notes); if (blocked) return blocked;
    if (!await saveStory(env, u.id, d.id, s, { ...s, notes: b.notes.trim(), by: 0 })) return err('The notes changed just now. Open them again.', 409);
    return json({ ok: true });
  }
  if (M === 'POST' && b.reset === true) {
    const table = d.role === 'character' ? 'dex_msgs' : 'dex_items', top = (await env.DB.prepare(`SELECT MAX(id) id FROM ${table} WHERE user_id=?`).bind(u.id).first())?.id || 0;
    if (!await saveStory(env, u.id, d.id, s, { notes: '', by: 0, since: top, upto: top })) return err('The notes changed just now. Open them again.', 409);
    await say(env, u.id, d.id, d.id, 'note', d.role === 'character' ? 'New conversation. What came before is forgotten.' : 'New story. The earlier chapters stay in Tasks and in your files.', { reset: true });
    return json({ ok: true });
  }
  return err('not found', 404);
}
// ผู้ใช้ทิ้งตอนที่เพิ่งเขียน หรือให้ตัวละครตอบใหม่: ความจำกลับเป็นก่อนหน้านั้น (ถ้ายังไม่มีใครแก้ต่อ)
export async function unwrite(env, uid, item) {
  const src = sourceOf(item); if (src.prev === undefined) return;
  const s = await storyOf(env, uid, item.dex_id); if (s.by === item.id) await saveStory(env, uid, item.dex_id, s, { ...s, notes: src.prev, by: src.by || 0, upto: src.upto ?? s.upto });
}
