// ความจำระยะยาวของบัญชี: ชุดเดียวใช้ทั้งแชต, Code, Kyber Cloud และ OpenDex
// หนึ่งแถวใน memories = หนึ่งเรื่อง · AI เพิ่ม แก้ (replaces) หรือลืมด้วยเครื่องมือ save_memory · ผู้ใช้เห็น แก้ ลบ และปิดได้ (public/memory.js)
// ข้อความระบบของแชตหนึ่งต้องคงที่ (prefix cache): เรื่องที่จำหลังเริ่มแชตไม่ย้อนเข้าไปในข้อความระบบของแชตนั้น แต่ไปต่อท้ายข้อความล่าสุดแทน
import { DAY, err, json, limited } from './core.js';
import { getSetting } from './billing.js';
import { stripMarkers } from './codetools.js';

export const MEM_MAX = 100, MEM_LEN = 300, MEM_DAY = 10; // จำได้กี่เรื่อง · ตัวอักษรต่อเรื่อง · AI จำเองได้วันละกี่เรื่อง
const MEM_SYS = 4000, KINDS = new Set(['you', 'like', 'work']), BY_AI = new Set(['chat', 'code', 'cloud', 'dex']); // ตัวอักษรที่ส่งไปกับทุกข้อความ (เกินนี้ส่งบางส่วน ที่เหลือ AI ค้นได้)
// auto = AI จำเอง (ค่าเริ่มต้น) · ask = เสนอให้ผู้ใช้กดก่อน · off = ไม่จำ ไม่ใช้ และไม่ค้นแชตเก่า
export const memMode = u => u.auto_memory === 0 ? 'ask' : u.auto_memory < 0 ? 'off' : 'auto';
export const MODES = { auto: 1, ask: 0, off: -1 };
const cleanFact = t => String(t || '').replace(/[`[\]|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MEM_LEN);
const kindOf = k => KINDS.has(k) ? k : null, touched = r => r.updated_at || r.created_at;
const month = t => new Date(t + 7 * 3600e3).toISOString().slice(0, 7);

// ---------- เรื่องที่ไม่ควรจำ ----------
const luhn = n => [...n].reverse().reduce((a, c, i) => a + (i % 2 ? (+c > 4 ? +c * 2 - 9 : +c * 2) : +c), 0) % 10 === 0;
const thaiId = n => n.length === 13 && (11 - [...n.slice(0, 12)].reduce((a, c, i) => a + +c * (13 - i), 0) % 11) % 10 === +n[12];
const KEYWORD = '(?:รหัสผ่าน|พาสเวิร์ด|password|passwd|passcode|passphrase|\\bpin\\b|\\botp\\b|\\bcvv\\b|\\bcvc\\b|seed phrase|private key|secret key|api[ _-]?key|รหัส\\s*(?:atm|เอทีเอ็ม|pin|พิน|บัตร))';
/** รหัสผ่าน คีย์ เลขบัตร: ไม่เก็บเลย เพราะความจำถูกส่งไปกับทุกแชต */
export const secretIn = t => /\b(?:sk|pk|rk|gh[pousr]|glpat|xox[abpr]|AKIA|AIza|eyJ)[-_A-Za-z0-9.]{12,}|-----BEGIN /.test(t)
  || new RegExp(`${KEYWORD}[^\\n=:：]{0,24}?\\s*(?:(?:คือ|[=:：])\\s*\\S{3}|(?:is\\s+)?(?=\\S*\\d)\\S{4})`, 'i').test(t)
  || /\b[a-f0-9]{32,}\b/i.test(t) || /(?=\w*\d)(?=\w*[a-z])(?=\w*[A-Z])[A-Za-z0-9]{32,}/.test(t)
  || [...t.matchAll(/\d(?:[ -]?\d){12,18}/g)].some(m => { const n = m[0].replace(/\D/g, ''); return luhn(n) || (n[0] !== '0' && thaiId(n)); }); // 13 หลักขึ้นต้น 0 = เลขผู้เสียภาษีของบริษัท ใช้ออกเอกสารได้
export const linkIn = t => /https?:\/\/|\bwww\./i.test(t); // ลิงก์ในความจำถูกใช้หลอกให้ AI ส่งข้อมูลออกได้ ต้องให้ผู้ใช้กดเอง
/** เรื่องละเอียดอ่อน (สุขภาพ ศาสนา การเมือง เรื่องเพศ คดี) และเบอร์/ที่อยู่: ให้ผู้ใช้กดยืนยันก่อนเสมอ */
export const sensitiveIn = t => /โรค|ป่วย|มะเร็ง|เบาหวาน|ซึมเศร้า|ไบโพลาร์|เอชไอวี|ตั้งครรภ์|แท้ง|แพ้ยา|พิการ|ศาสนา|นับถือ|มุสลิม|อิสลาม|คริสต์|ชาวพุทธ|การเมือง|ลงคะแนน|เชื้อชาติ|รสนิยมทางเพศ|เพศสภาพ|เกย์|เลสเบี้ยน|ทรานส์|เซ็กส์|ถูกฟ้อง|คดี|ติดคุก|ประวัติอาชญากรรม|ที่อยู่บ้าน|บ้านเลขที่|เงินเดือน|หนี้|เลขบัญชี|เลขที่บัญชี/.test(t)
  || /\b(?:disease|illness|cancer|diabet|depress|bipolar|hiv|pregnan|miscarr|medication|disabilit|diagnos|religio|muslim|islam|christian|buddhis|catholic|jewish|hindu|atheis|politic|ethnic|sexual|gay|lesbian|bisexual|transgender|convict|arrested|criminal record|home address|salary|debt|bank account)/i.test(t)
  || /(?:^|\D)(?:0[689]\d|\+66 ?\d{2})[ -]?\d{3}[ -]?\d{4}(?!\d)/.test(t);

// ---------- เก็บ แก้ ลืม ----------
export const factRows = async (env, uid) => (await env.DB.prepare('SELECT id,text,kind,src,chat_id,prev,created_at,updated_at FROM memories WHERE user_id=? ORDER BY id LIMIT 200').bind(uid).all()).results;
const norm = s => s.toLowerCase().replace(/[\s.,!?'"“”‘’()/:;·-]+/g, ''), NOT = /ไม่ได้|ไม่|เลิก|\bno longer\b|\bnot\b|n't\b|\bnever\b|\bstopped\b/gi, bare = s => norm(s.replace(NOT, ''));
// same = จำไว้แล้ว · new = เรื่องเดิมที่กลับด้าน (ชอบ → ไม่ชอบ) ให้เขียนทับ · อย่างอื่นนับเป็นคนละเรื่อง: จำซ้ำบางส่วนยังดีกว่าเขียนทับผิดเรื่อง
export const sameFact = (old, now) => norm(old) === norm(now) ? 'same' : bare(now) && bare(old) === bare(now) ? 'new' : '';
/** @returns {Promise<{id?: number, text?: string, was?: string, kind?: string, dup?: 1, forgot?: string, full?: 1, busy?: 1, secret?: 1, none?: 1}>} */
export async function remember(env, uid, { text, kind, replaces, src = 'chat', chat = null, auto = true }) {
  const t = cleanFact(text), rows = await factRows(env, uid), now = Date.now(), byId = +replaces > 0 ? rows.find(r => r.id === +replaces) : null;
  if (!t) {
    if (!byId) return { none: 1 };
    await env.DB.prepare('DELETE FROM memories WHERE id=? AND user_id=?').bind(byId.id, uid).run(); return { forgot: byId.text, kind: byId.kind, id: byId.id };
  }
  if (secretIn(t)) return { secret: 1 };
  let old = byId;
  if (!old) for (const r of rows) { const c = sameFact(r.text, t); if (c === 'same') return { dup: 1, id: r.id, text: r.text }; if (c) { old = r; break; } }
  if (old?.text === t) return { dup: 1, id: old.id, text: t };
  if (old) { // prev = ข้อความก่อนแก้: ย้อนได้ และแชตที่เปิดอยู่ก่อนแก้ยังส่งข้อความระบบเดิม (cache ไม่หลุด) ส่วนที่แก้ไปท้ายข้อความล่าสุด
    await env.DB.prepare('UPDATE memories SET text=?, kind=COALESCE(?,kind), src=?, chat_id=?, prev=?, updated_at=? WHERE id=? AND user_id=?').bind(t, kindOf(kind), src, chat, auto ? old.text : null, now, old.id, uid).run();
    return { id: old.id, text: t, was: old.text };
  }
  if (rows.length >= MEM_MAX) return { full: 1 };
  if (auto && rows.filter(r => BY_AI.has(r.src) && r.created_at > now - DAY).length >= MEM_DAY) return { busy: 1 };
  const row = await env.DB.prepare('INSERT INTO memories (user_id,text,kind,src,chat_id,created_at) VALUES (?,?,?,?,?,?) RETURNING id').bind(uid, t, kindOf(kind), src, chat, now).first();
  return { id: row.id, text: t };
}

// ---------- ส่งให้โมเดล ----------
// ลำดับตามเลขเสมอ · เกินเพดาน: เก็บเรื่องตัวตนกับความชอบก่อน แล้วเรื่องใหม่กว่า
function fit(rows, max) {
  if (rows.reduce((n, r) => n + r.text.length + 8, 0) <= max) return rows;
  const rank = r => (r.kind === 'you' || r.kind === 'like' ? 1 : 0), keep = new Set(); let left = max;
  for (const r of [...rows].sort((a, b) => rank(b) - rank(a) || touched(b) - touched(a) || b.id - a.id)) if ((left -= r.text.length + 8) >= 0) keep.add(r.id); else break;
  return rows.filter(r => keep.has(r.id));
}
/** ข้อความระบบ (sys) กับส่วนต่อท้ายข้อความล่าสุด (tail)
 * from = เวลาของข้อความแรกที่โมเดลเห็น: เรื่องที่จำหลังจากนั้นไปอยู่ใน tail ยกเว้นที่ seen บอกว่าอยู่ในบทสนทนาแล้ว
 * ids = มีเครื่องมือ save_memory ให้อ้างเลข · Uncen ใช้หัวข้อและรูปแบบเดิมทุกตัวอักษร (ข้อความระบบของสายนี้แก้ได้เมื่อเจ้าของอนุญาตเท่านั้น) */
export function memoryText(rows, { uncen = false, ids = true, from = Infinity, seen = () => false } = {}) {
  const base = [], fresh = [], num = x => ids && !uncen ? `[${x.id}] ` : '';
  for (const r of rows) {
    if (r.created_at >= from) fresh.push(r);
    else if (r.prev && r.updated_at >= from) { base.push({ ...r, text: r.prev, updated_at: null }); fresh.push(r); } else base.push(r);
  }
  const list = fit(base, MEM_SYS), more = base.length - list.length, late = fit(fresh.filter(r => !seen(r.text)), 1500);
  const sys = !list.length ? '' : uncen ? `\n\nThings the user asked you to remember (use them naturally when relevant; do not recite them or mention that you remember):\n${list.map(x => '- ' + x.text).join('\n')}`
    : `\n\nWhat you know about this user from earlier chats${ids ? ' (the number is for save_memory)' : ''}. Use it when it changes the answer, without reciting it or saying that you remember; what the user says now wins over it:\n${list.map(x => (num(x) || '- ') + x.text + (x.kind === 'work' ? ` (${month(touched(x))})` : '')).join('\n')}${more ? `\n(${more} more saved facts are not listed here${ids ? '; search_chats finds them' : ''}.)` : ''}`;
  return { sys, tail: late.length ? `(Remembered about the user since this chat began: ${late.map(x => num(x) + x.text).join(' · ')})` : '' };
}
/** บรรทัดละเรื่อง สำหรับงานที่ไม่ผ่าน systemFor (Kyber Cloud, OpenDex) */
export const memoryLines = (rows, max = 4000, ids = false) => fit(rows, max).map(x => (ids ? `[${x.id}] ` : '- ') + x.text).join('\n');
export async function memoryFor(env, uid, max, ids = false) { // ids = ใส่เลขของแต่ละเรื่อง ให้ save_memory แก้เรื่องเดิมได้
  const u = await env.DB.prepare('SELECT auto_memory FROM users WHERE id=?').bind(uid).first(); if (!u || memMode(u) === 'off') return '';
  return memoryLines(await factRows(env, uid), max, ids);
}

// ---------- เครื่องมือ save_memory ----------
// note = เรื่องเดียวกับ emit ในรูปข้อมูล: OpenDex ไม่มีคำตอบให้แปะโน้ต จึงทำเป็นบรรทัดหรือการ์ดของงานเอง (dex.js)
export async function saveTool(env, u, cid, a, { src = 'chat', outside = false } = {}) {
  const mode = memMode(u), text = cleanFact(a.text), label = 'ความจำ', rep = +a.replaces > 0 ? +a.replaces : 0;
  if (mode === 'off') return { result: 'Error: the user turned memory off. Do not offer to remember things.', ok: false, label };
  if (!text && !rep) return { result: 'Error: text is empty.', ok: false, label };
  if (!text && src === 'dex') return { result: 'Error: a Dex cannot delete facts. Say in your report that the user can delete it under Memory.', ok: false, label }; // ไม่มีใครเฝ้าอยู่กดเอากลับ
  if (text && secretIn(text)) return { result: 'Error: not saved. Passwords, keys, card and ID numbers are never kept in memory; tell the user so if they asked for it.', ok: false, label };
  const offer = why => ({ result: `${why} The user sees a button to save it; it is not saved until they tap it.`, note: { ask: text, replaces: rep, kind: a.kind }, emit: `\n\n\`\`\`remember${rep ? ' ' + rep : ''}\n${text}\n\`\`\`\n`, ok: true, label: 'เสนอให้จำ' });
  if (text && mode === 'ask') return offer('Suggested.');
  if (text && sensitiveIn(text)) return offer('This is a personal matter, so it is only suggested.');
  if (text && (outside || linkIn(text))) return offer('This answer read outside content or the fact holds a link, so it is only suggested.');
  if (!text && outside) return { result: 'Error: nothing was deleted, because this answer read outside content. Ask the user to delete it under Memory, or to ask again in a new message.', ok: false, label };
  const r = await remember(env, u.id, { text, kind: a.kind, replaces: rep, src, chat: cid || null });
  if (r.none) return { result: `Error: there is no saved fact number ${rep}.`, ok: false, label };
  if (r.dup) return { result: 'Already remembered; nothing new saved.', ok: true, label: 'จำไว้แล้ว' };
  if (r.full) return { result: `Error: memory is full (${MEM_MAX} facts). Pass the number of an outdated fact in replaces, or tell the user they can clear some under Memory.`, ok: false, label };
  if (r.busy) return offer(`The daily limit for saving by yourself (${MEM_DAY}) is reached, so it is only suggested.`);
  if (r.forgot) return { result: `Forgotten: fact ${r.id} is deleted. Do not repeat what it said.`, emit: `\n\n[[memdel:${r.id}]]\n`, send: { forgot: { id: r.id, text: r.forgot, kind: r.kind } }, ok: true, label: 'ลืมเรื่องนี้แล้ว' }; // ข้อความที่ลบไม่ถูกเก็บในแชต: ส่งให้หน้าที่เปิดอยู่ไว้กดเอากลับเท่านั้น
  return { result: r.was ? `Updated fact ${r.id}. The user can undo it from the note under your answer.` : `Saved to memory as fact ${r.id}. The user can undo it from the note under your answer.`, note: { id: r.id, text: r.text }, emit: `\n\n[[mem:${r.id}|${r.text}]]\n`, ok: true, label: r.was ? 'แก้ความจำ' : 'บันทึกความจำ' };
}

// ---------- ค้นแชตเก่า ----------
// คำไทยไม่มีช่องว่าง: ตัดคำก่อนค้น ไม่งั้นต้องพิมพ์ตรงทั้งประโยคจึงเจอ · ใช้ instr เพราะ LIKE ของ D1 รับรูปแบบได้ไม่เกิน 50 ไบต์ (ไทย ~16 ตัวอักษร)
const STOP = new Set('ที่ และ หรือ ของ ใน จาก กับ ให้ ว่า เป็น คือ มี ได้ ไม่ แล้ว จะ เรา ผม ฉัน คุณ นี้ นั้น อัน เรื่อง เมื่อ วัน วาน เคย ก่อน ไหม มั้ย อะไร ยังไง ครับ ค่ะ คะ นะ คุย แชต เก่า กัน ด้วย ทำ ไป มา อยู่ ก็ ถึง แบบ ตอน หา ช่วย หน่อย อีก the an of to in on for and or is are was were we you it that this about what how my our chat talked last'.split(' '));
let seg = null;
/** คำที่ใช้ค้น: ทั้งประโยค (ตรงเป๊ะได้คะแนนเพิ่ม) + คำสำคัญยาวไปสั้น ไม่เกิน 6 */
export function termsOf(q) {
  const s = String(q || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 300); let w;
  try { seg ||= new Intl.Segmenter('th', { granularity: 'word' }); w = [...seg.segment(s)].filter(x => x.isWordLike).map(x => x.segment); } catch { w = s.split(/[^\p{L}\p{M}\p{N}]+/u); }
  const all = [...new Set(w.filter(x => x.length >= 2))], main = all.filter(x => !STOP.has(x)), list = (main.length ? main : all).sort((a, b) => b.length - a.length).slice(0, 5);
  return list.length > 1 && s.length <= 80 ? [s, ...list] : list;
}
const plain = t => stripMarkers(t).replace(/\n*\[\[file:([^\]\n]+)\]\]\n[\s\S]*?(?:\n\[\[\/file\]\]|$)/g, ' [file $1] ').replace(/```[^\n]*\n[\s\S]*?(?:```|$)/g, m => m.length > 300 ? ' [code] ' : m).replace(/[A-Za-z0-9+/=]{80,}/g, ' … ').replace(/\s+/g, ' ').trim();
const dayOf = t => new Date(t + 7 * 3600e3).toISOString().slice(0, 10), who = r => r === 'user' ? 'user' : 'you', head = c => `Chat ${c.id} "${c.title}" · ${dayOf(c.created_at)}${c.project ? ` · Code project "${c.project}"` : ''}`;
const MINE = "c.user_id=?1 AND c.id<>?2 AND c.deleted_at IS NULL AND c.title NOT LIKE '◆ %'", COLS = 'c.id, c.title, c.created_at, p.name project', FROM = 'FROM chats c LEFT JOIN projects p ON p.id=c.project_id', READ_MAX = 9000, ONE = 1200;
/** เครื่องมือ search_chats: ไม่มีคำค้น = แชตล่าสุด · มีคำค้น = แชตและเรื่องที่จำไว้ที่ตรง · chat = เปิดอ่านแชตนั้น */
export async function searchChats(env, uid, cid, { query, chat }) {
  const DB = env.DB, terms = termsOf(query), me = [uid, cid || 0], all = q => q.all().then(r => r.results);
  if (+chat > 0) {
    const c = await DB.prepare(`SELECT ${COLS}, c.summary ${FROM} WHERE ${MINE} AND c.id=?3`).bind(...me, +chat).first();
    if (!c) return { result: `Error: ${+chat} is not another chat of this user.`, ok: false, label: 'เปิดแชตเก่า' };
    const rows = (await all(DB.prepare('SELECT role, substr(content,1,20000) content FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 120').bind(c.id))).reverse().map(r => ({ role: r.role, text: plain(r.content) })).filter(r => r.text);
    // ยาวเกินที่ส่งได้: เอาข้อความที่ตรงคำค้นก่อน แล้วไล่จากท้ายแชต
    const hit = rows.map(r => terms.filter(w => r.text.toLowerCase().includes(w)).length), keep = new Set(); let left = READ_MAX;
    for (const i of rows.map((_, i) => i).sort((a, b) => hit[b] - hit[a] || b - a)) { if ((left -= Math.min(rows[i].text.length, ONE) + 8) < 0) break; keep.add(i); }
    const lines = rows.map((r, i) => keep.has(i) ? `${who(r.role)}: ${r.text.length > ONE ? r.text.slice(0, ONE) + '…' : r.text}` : !i || keep.has(i - 1) ? '(…)' : '').filter(Boolean);
    return { result: `${head(c)}${c.summary && keep.size < rows.length ? `\nSummary: ${String(c.summary).slice(0, 2500)}` : ''}\n${lines.join('\n')}`, ok: true, label: 'เปิดแชตเก่า ' + String(c.title).slice(0, 40) };
  }
  if (!terms.length) {
    const rows = await all(DB.prepare(`SELECT ${COLS} ${FROM} WHERE ${MINE} ORDER BY COALESCE(c.updated_at,c.created_at) DESC LIMIT 15`).bind(...me));
    return { result: rows.length ? `Latest chats, newest first:\n${rows.map(head).join('\n')}\nTo read one, pass its number in chat.` : 'There are no earlier chats.', ok: true, label: 'ดูแชตล่าสุด' };
  }
  const label = 'ค้นแชตเก่า ' + String(query).trim().slice(0, 40), at = col => terms.map((_, i) => `instr(lower(${col}),?${i + 3})`), hits = col => at(col).map(x => `(${x}>0)`).join('+');
  const [msgs, titles, facts] = await Promise.all([
    all(DB.prepare(`SELECT m.chat_id, m.role, ${hits('m.content')} h, substr(m.content, max(1, COALESCE(${at('m.content').map(x => `NULLIF(${x},0)`).join(',')},1)-140), 420) s FROM chats c JOIN messages m ON m.chat_id=c.id WHERE ${MINE} AND (${hits('m.content')})>0 ORDER BY h DESC, m.id DESC LIMIT 40`).bind(...me, ...terms)),
    all(DB.prepare(`SELECT ${COLS}, ${hits('c.title')} h ${FROM} WHERE ${MINE} AND (${hits('c.title')})>0 ORDER BY h DESC, c.id DESC LIMIT 12`).bind(...me, ...terms)),
    factRows(env, uid)]);
  const chats = new Map(), get = id => chats.get(id) || chats.set(id, { id, score: 0, snips: [] }).get(id);
  for (const r of titles) Object.assign(get(r.id), r, { score: r.h * 2 });
  for (const m of msgs) { const c = get(m.chat_id); if (c.snips.length < 2) c.snips.push(m); c.best = Math.max(c.best || 0, m.h); }
  const top = [...chats.values()].sort((a, b) => b.score + (b.best || 0) * 3 - a.score - (a.best || 0) * 3 || b.id - a.id).slice(0, 6), miss = top.filter(c => c.title == null).map(c => c.id);
  if (miss.length) for (const r of await all(DB.prepare(`SELECT ${COLS} ${FROM} WHERE c.id IN (${miss.map(() => '?')})`).bind(...miss))) Object.assign(get(r.id), r);
  const known = facts.filter(f => terms.some(w => f.text.toLowerCase().includes(w))).slice(0, 8);
  if (!top.length && !known.length) return { result: 'No earlier chats match. Try other words once, or leave query out for the latest chats.', ok: true, label };
  return { result: [known.length && 'Saved facts:\n' + known.map(f => `[${f.id}] ${f.text}`).join('\n'), ...top.map(c => head(c) + c.snips.map(m => `\n  ${who(m.role)}: …${plain(m.s)}…`).join('')), top.length && 'To read one of them, pass its number in chat.'].filter(Boolean).join('\n\n'), ok: true, label };
}

// ---------- หน้าความจำของผู้ใช้ ----------
const SECRET_ERR = 'ดูเหมือนรหัสผ่าน คีย์ หรือเลขบัตร เก็บไว้ในความจำไม่ได้ เพราะข้อความนี้ถูกส่งไปกับทุกแชต';
export async function memoryApi(req, env, u, path, M) {
  const DB = env.DB, body = async () => await req.json().catch(() => ({})) || {};
  if (path === '/api/memories' && M === 'GET') return json((await DB.prepare('SELECT m.id, m.text, m.kind, m.src, m.created_at, m.updated_at, c.id chat_id, c.title chat, c.project_id FROM memories m LEFT JOIN chats c ON c.id=m.chat_id AND c.user_id=m.user_id AND c.deleted_at IS NULL WHERE m.user_id=? ORDER BY m.id').bind(u.id).all()).results);
  if (path === '/api/memories' && M === 'POST') { // เพิ่มเอง หรือกดปุ่มที่ AI เสนอ (replaces = เรื่องเดิมที่จะเขียนทับ)
    const b = await body(); if (!cleanFact(b.text)) return err('ข้อความว่าง');
    const r = await remember(env, u.id, { text: b.text, kind: b.kind, replaces: b.replaces, src: 'user', auto: false });
    if (r.secret) return err(SECRET_ERR); if (r.full) return err(`จำได้สูงสุด ${MEM_MAX} เรื่อง ลบเรื่องเก่าก่อน`);
    return json({ id: r.id, text: r.text, ...(r.dup ? { dup: true } : {}) });
  }
  if (path === '/api/memories' && M === 'DELETE') { // ลบทั้งหมด (หน้าเว็บถามก่อน)
    if ((await body()).all !== true) return err('ระบุ all: true'); await DB.prepare('DELETE FROM memories WHERE user_id=?').bind(u.id).run(); return json({ ok: true });
  }
  if (path === '/api/memories/import' && M === 'POST') { // วางข้อความจาก ChatGPT/Claude: แยกเป็นเรื่อง ข้ามที่ซ้ำ เติมจนครบ
    if (await limited(env, 'memimp:' + u.id, 20, 3600e3)) return err('ลองบ่อยเกินไป รอสักครู่', 429);
    const raw = String((await body()).text || '').slice(0, 30000), have = (await factRows(env, u.id)).map(x => x.text), now = Date.now(), q = [];
    const items = [...new Set(raw.split(/\r?\n|(?<=[.!?])\s+(?=[A-Z])/).map(l => l.replace(/^\s*([-*•·▪●]|\d+[.)])\s*/, '').replace(/^(user|ผู้ใช้)\s*[:：]\s*/i, '').trim()).filter(l => l.length >= 4 && !/^(saved memories|memory|ความจำ|manage memories)$/i.test(l)))];
    let added = 0, skipped = 0;
    for (const it of items) {
      const t = cleanFact(it); if (!t || have.length >= MEM_MAX || secretIn(t) || have.some(x => norm(x) === norm(t))) { skipped++; continue; }
      have.push(t); q.push(DB.prepare("INSERT INTO memories (user_id,text,src,created_at) VALUES (?,?,'import',?)").bind(u.id, t, now + added)); added++;
    }
    if (q.length) await DB.batch(q);
    return json({ added, skipped, total: have.length });
  }
  const r = path.match(/^\/api\/memories\/(\d+)(\/undo)?$/); if (!r) return null;
  if (r[2] && M === 'POST') { // ยกเลิกสิ่งที่ AI เพิ่งจำ: เรื่องที่แก้กลับเป็นข้อความเดิม เรื่องใหม่หายไป
    const { text } = await body(), x = await DB.prepare('SELECT text, prev FROM memories WHERE id=? AND user_id=?').bind(+r[1], u.id).first(); if (!x) return json({ ok: true });
    if (text != null && cleanFact(text) !== x.text) return err('เรื่องนี้ถูกแก้หลังจากนั้นแล้ว แก้หรือลบได้ที่หน้าความจำ', 409); // ปุ่มยกเลิกในคำตอบเก่า: ไม่ลบเรื่องที่ใหม่กว่า
    await DB.prepare(x.prev ? 'UPDATE memories SET text=prev, prev=NULL, updated_at=NULL WHERE id=? AND user_id=?' : 'DELETE FROM memories WHERE id=? AND user_id=?').bind(+r[1], u.id).run(); return json({ ok: true, ...(x.prev ? { text: x.prev } : {}) });
  }
  if (!r[2] && M === 'PUT') { // แก้เอง: ข้อความเก่าต้องหายจากทุกแชตทันที จึงไม่เก็บ prev
    const b = await body(), t = cleanFact(b.text); if (!t) return err('ข้อความว่าง'); if (secretIn(t)) return err(SECRET_ERR);
    const x = await DB.prepare('UPDATE memories SET text=?, kind=?, prev=NULL, updated_at=? WHERE id=? AND user_id=? RETURNING id,text,kind').bind(t, kindOf(b.kind), Date.now(), +r[1], u.id).first();
    return x ? json(x) : err('ไม่พบเรื่องนี้ อาจถูกลบไปแล้ว', 404);
  }
  if (!r[2] && M === 'DELETE') { await DB.prepare('DELETE FROM memories WHERE id=? AND user_id=?').bind(+r[1], u.id).run(); return json({ ok: true }); }
  return null;
}

// ---------- ความจำเดิมของ Kyber Cloud (ข้อความก้อนเดียวต่อบัญชี) ----------
/** ย้ายเข้าความจำชุดเดียวกันครั้งเดียวต่อบัญชี (งานทุก 5 นาทีใน worker.js) · ของเดิมไม่ถูกลบ แค่ทำเครื่องหมายว่าย้ายแล้ว · คืนจำนวนบัญชีที่ย้ายรอบนี้ */
export async function moveCloudMemory(env, n = 40) {
  const DB = env.DB;
  if (await getSetting(env, 'cloud_mem_moved') === '1') return 0;
  await DB.prepare('ALTER TABLE cowork_memory ADD COLUMN moved INTEGER').run().catch(() => {}); // มีแล้ว หรือยังไม่มีใครใช้ Kyber Cloud (ไม่มีตาราง)
  const rows = await DB.prepare("SELECT user_id, text, updated_at FROM cowork_memory WHERE moved IS NULL AND text<>'' LIMIT ?").bind(n).all().then(r => r.results).catch(() => []);
  for (const r of rows) {
    const have = (await factRows(env, r.user_id)).map(x => norm(x.text)), q = [];
    for (const l of String(r.text).split('\n').map(x => cleanFact(x.replace(/^\s*[-*•]\s*/, ''))).filter(x => x.length >= 4))
      if (have.length < MEM_MAX && !secretIn(l) && !have.includes(norm(l))) { have.push(norm(l)); q.push(DB.prepare("INSERT INTO memories (user_id,text,src,created_at) VALUES (?,?,'cloud',?)").bind(r.user_id, l, r.updated_at || Date.now())); }
    await DB.batch([...q, DB.prepare('UPDATE cowork_memory SET moved=1 WHERE user_id=?').bind(r.user_id)]);
  }
  if (!rows.length) await DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('cloud_mem_moved','1')").run();
  return rows.length;
}
