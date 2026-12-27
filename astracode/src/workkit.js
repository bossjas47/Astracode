// ส่วนกลางของเครื่องมือชุด "ทำให้จบจริง" (ไม่ import อะไร): นิยามเครื่องมือ การแยกคำสั่งเป็นข้อ ๆ สมุดงาน และสรุปผลของการยิงพร้อมกัน
// เว็บใช้ผ่าน devtools.js / codetools.js · แอปคอม Kyber Cloud และชุดเครื่องมือในเครื่องลูกค้า (public/tools) ใช้สำเนา desktop/workkit.js
const S = d => ({ type: 'string', description: d }), N = d => ({ type: 'number', description: d }), B = d => ({ type: 'boolean', description: d }), L = (d, items = { type: 'string' }) => ({ type: 'array', items, description: d });
const def = (name, description, properties, required = []) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });
const cut = (s, n) => (String(s).length > n ? String(s).slice(0, n) + '…' : String(s));

const REQ = { type: 'object', description: '{method, path, headers, body, expect: {"status":200,"json":{"left":0}}, keep: {"id":"data.id"}}. {{id}} uses a kept value' };
export const WORK_TOOLS = {
  debug_run: def('debug_run', 'Run a command and see the real values of the variables at the line where it breaks, in every function on the way there. With watch it also shows the values each time a line is reached. Nothing in the files is changed. Use it for a failing test or a wrong result before you guess or add prints. Node (also TypeScript, jest, vitest, node --test) and Python (also pytest).', { command: S('e.g. "node --test tests/cart.test.js", "pytest tests/test_cart.py -k total"'), watch: L('Up to 8 lines to look at, e.g. "src/cart.js:42 total, item.price" or "src/cart.js:42 total if total < 0". Values are read just before the line runs; without names all variables of that line are shown'), requests: L('For a server: command starts it (port in PORT), then these are sent, e.g. {"method":"POST","path":"/api/cart","body":{}}', { type: 'object' }), timeout_s: N('Default 90') }, ['command']),
  check_done: def('check_done', 'Before you say the work is finished: one point for every thing the user asked for, each with a proof that this tool checks itself. It lists the points without proof and the parts of the request that no point covers. For a request with five or more things to make or change, or when the user asks whether everything is done; shorter work needs no check_done.', { asked: S('The request of the user, word for word'), points: L('One for each thing asked', { type: 'object', properties: { want: S('What was asked, short'), from: S('The exact words of the request this covers'), run: S('Command that must succeed'), shows: S('Text its output must have'), file: S('File to look in'), has: S('Text or /regex/ that must be in file'), gone: S('Text or /regex/ that must be left nowhere (in file, or in the whole project)'), no_proof: S('Why it cannot be checked here') }, required: ['want'] }) }, ['points']),
  find_break: def('find_break', 'Find the commit that broke something: runs a command that fails now on older versions in a separate copy (the project is not touched), halving the range each time, and shows the change that broke it. Use it when something worked before and the cause is not plain. Test files named in the command are used as they are now.', { command: S('Fails now, passed before, e.g. "node --test tests/cart.test.js"'), good: S('A commit, tag or date when it still worked. Found by itself when left out'), timeout_s: N('For each run, default 120') }, ['command']),
  race_check: def('race_check', 'Send the same request many times at the same moment to the server of this project, the way many users would, and check what must still hold: finds double payments, double bookings, stock below zero and lost updates. Runs only against a server on this computer. Use it after writing code that takes money, stock, seats, coupons or counters.', { before: L('Set-up, sent one by one. {{round}} is the round number', REQ), together: L('Sent at the same moment. {{i}} is 1, 2, 3 …', { type: 'object', properties: { method: S('GET when left out'), path: S('e.g. /api/seats/{{id}}/book'), headers: { type: 'object' }, body: { description: 'JSON or text' }, times: N('How many (default 20, up to 200)'), max_ok: N('How many may succeed, e.g. 1 for one seat') }, required: ['path'] }), after: L('Sent afterwards, same shape as before, with expect for what must hold', { type: 'object' }), rounds: N('Default 3'), start: S('Command that starts the server; it gets the port in PORT. Found by itself when left out'), url: S('Use a server that already runs here, e.g. http://localhost:3000'), port: N('Only when the server cannot take PORT') }, ['together']),
  try_ways: def('try_ways', 'Try 2 to 4 different fixes at once, each in its own copy of the project, run the same command on each and keep the one that passes. Only when the user asked for several ways, or typed /ways: every way costs tokens. Make the ways really different, not one idea in three versions.', { command: S('Passes when the fix is right, e.g. the failing test'), ways: L('2 to 4', { type: 'object', properties: { name: S('The idea in a few words'), edits: L('Changes of this way', { type: 'object', properties: { path: S('File'), old_string: S('Exact text now, once in the file'), new_string: S('Replacement'), content: S('Whole new file instead') }, required: ['path'] }) }, required: ['name', 'edits'] }), keep: B('false = only compare, change nothing') }, ['command', 'ways']),
  project_notes: def('project_notes', 'The work notebook of this project, shared by every program with Kyber tools on this computer: a new chat, or another program, starts from it. save: before you stop with something left, when the user wants to go on elsewhere, and at the end of long work that has a next part. A small job that is finished needs no note. Send the whole state each time, short; decided is added to what is there. read: what was saved.', { action: { type: 'string', enum: ['save', 'read'] }, goal: S('What the user wants in the end'), done: L('Finished, with the files'), left: L('What is left, next step first'), decided: L('Decisions with their reason'), know: L('Facts that cost time to find: commands that work, traps') }, ['action']),
};

// ---------- คำสั่งของผู้ใช้เป็นข้อ ๆ ----------
const JOIN = /(?:\r?\n)+|(?<=[^\d]);\s+|\s*(?:^|\s)(?:\d{1,2}[.)]|[-*•])\s+|(?<=[.!?])\s+(?=[A-Zก-๙])|,\s+(?:and|then|also)\s+|\s+(?:and then|and also|and|also|plus|then)\s+|\s*(?:แล้วก็|พร้อมทั้ง|พร้อมกับ|รวมถึง|รวมทั้ง|นอกจากนี้|จากนั้น|และ|พร้อม(?=[ทมใเ]))\s*/;
const NOISE = /^(?:please|thanks?|thank you|ok|hi|hello|ครับ|ค่ะ|นะ|ด้วย|หน่อย|ช่วย|ขอบคุณ|สวัสดี|ให้ด้วย|ให้หน่อย|ที)+[\s.!]*$/i;
/** คำขอ → รายการสิ่งที่ขอ (แยกแบบหยาบ: ขึ้นบรรทัด เลขข้อ และคำเชื่อม) · ไม่ใช้ lookbehind ในไฟล์ของเบราว์เซอร์ ไฟล์นี้รันบนเซิร์ฟเวอร์และ Node เท่านั้น */
export function pointsOf(text) {
  const t = String(text || '').replace(/```[\s\S]*?(?:```|$)/g, ' ').replace(/https?:\/\/\S+/g, ' ').slice(0, 6000);
  return t.split(JOIN).map(x => (x || '').replace(/\s+/g, ' ').trim().replace(/^(?:[,:;.\s]|\d{1,2}[.)]\s|[-*•]\s)+|[,:;.\s]+$/g, '')).filter(x => x.replace(/[^\p{L}]/gu, '').length >= 5 && !NOISE.test(x));
}
// เล่าว่าอะไรพัง (ไม่ใช่สิ่งที่ขอให้ทำ) และข้อที่ขอให้ตอบเป็นคำพูด: สองอย่างนี้ไม่มีหลักฐานให้รัน
const STATE = /\b(?:fails?|failing|crash(?:es|ed)|is broken|does(?:n['’]t| not) work)\b|พัง|ไม่ผ่าน|ใช้ไม่ได้|ไม่ทำงาน/i, ORDER = /\b(?:must|should|never|make|add|fix|if|when|show|return|answer|ensure|find|test it)\b|ต้อง|ถ้า|ห้าม|แก้|เพิ่ม|ให้|ทำ(?!งาน)/i, SAY = /^(?:then )?(?:say|tell|explain|answer|reply|describe|report|summari[sz]e)\b|^(?:บอก|อธิบาย|สรุป|ตอบ|รายงาน)/i;
/** ส่วนของคำขอที่ไม่มีข้อไหนพูดถึง (from = คำเดิมของผู้ใช้) */
export function uncovered(asked, froms) {
  const flat = s => { const at = []; let o = ''; for (let i = 0; i < s.length; i++) if (/[\p{L}\p{N}\p{M}]/u.test(s[i])) { o += s[i].toLowerCase(); at.push(i); } return { o, at }; };
  const a = flat(String(asked || '')), on = new Uint8Array(a.o.length); let any = false;
  for (const f of froms) { const b = flat(String(f || '')).o; if (b.length < 3) continue; for (let i = a.o.indexOf(b); i >= 0; i = a.o.indexOf(b, i + b.length)) { on.fill(1, i, i + b.length); any = true; } }
  if (!any) return []; const out = []; let from = 0; // ไม่มี from ที่ตรงเลย = โมเดลไม่ได้อ้างคำเดิม เทียบไม่ได้
  for (const p of pointsOf(asked)) { const b = flat(p).o, i = a.o.indexOf(b, from); if (i < 0) continue; from = i + b.length; let n = 0; for (let k = i; k < from; k++) n += on[k]; if (n < b.length * 0.3 && !(STATE.test(p) && !ORDER.test(p)) && !/^(?:then )?(?:say|tell|answer|reply)\b|^(?:find|figure)(?: out)? (?:the (?:cause|reason|bug)|why|what)\b|^หาสาเหตุ|^(?:บอก(?:ฉัน|ผม|หนู|เรา|ด้วย)|ตอบ)/i.test(p)) out.push(p); } return out;
}
/** 'ข้อความ' หรือ '/regex/i' → ฟังก์ชันหา (คืนตำแหน่ง หรือ -1) */
export function finder(want) { const s = String(want), m = /^\/(.+)\/([a-z]*)$/s.exec(s); if (m) try { const re = new RegExp(m[1], [...new Set(m[2].replace(/[gy]/g, '') + 'm')].join('')); return t => t.search(re); } catch { /* ไม่ใช่ regex: หาเป็นข้อความ */ } const w = s.replace(/\r\n/g, '\n'), loose = w.replace(/\s+/g, ' ').trim(); return t => { const i = t.indexOf(w); if (i >= 0 || !/\s/.test(loose)) return i; const j = t.replace(/\s+/g, ' ').indexOf(loose); return j < 0 ? -1 : t.indexOf(loose.split(' ')[0]); }; }
/** ผลของ check_done · rows: [{ want, from, ok: true|false|null, why }] */
export function doneText(rows, miss) {
  const talk = rows.filter(r => r.ok == null && SAY.test(r.want)), real = rows.filter(r => !talk.includes(r)), ok = real.filter(r => r.ok === true).length, bad = rows.map((r, i) => ({ ...r, i: i + 1 })).filter(r => r.ok !== true && !(r.ok == null && SAY.test(r.want))), all = !bad.length && !miss.length;
  return [`${ok} of ${real.length} points are proven${all ? '. Everything asked for is done.' : '.'}`,
    ...bad.map(r => `${r.ok === false ? 'NOT DONE' : 'NOT PROVEN'} ${r.i}. ${cut(r.want, 160)}: ${r.why}`),
    talk.length ? `For your answer: ${talk.map(r => cut(r.want, 120)).join('; ')}.` : '',
    miss.length ? `No point covers these parts of the request:\n${miss.map(x => '- "' + cut(x, 200) + '"').join('\n')}` : '',
    all ? '' : 'Finish what is missing and call this again. What cannot be proven here: tell the user plainly that it was not checked.'].filter(Boolean).join('\n');
}

// ---------- ยิงพร้อมกัน ----------
const mid = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))] ?? 0;
/** rounds: [{ shots: [{ r, a: { status, ms, text, err }, ok }], after: ผลของ runReqs, before: ผลของ runReqs }] */
export function raceText(rounds, { how = '', logs = '' } = {}) {
  const wrong = [], seen = new Set(), say = (n, t) => { const k = t.replace(/\d+/g, '#'); if (!seen.has(k)) { seen.add(k); wrong.push(`round ${n}: ${t}`); } }; let broke = 0;
  rounds.forEach((o, i) => { let bad = false; const by = new Map(); for (const s of o.shots) { let l = by.get(s.r); if (!l) by.set(s.r, l = []); l.push(s); }
    for (const [r, l] of by) { const ok = l.filter(s => s.ok).length; if (r.max_ok != null && ok > r.max_ok) { bad = true; say(i + 1, `${ok} of ${l.length} "${r.method} ${r.path}" succeeded at the same moment, at most ${r.max_ok} may`); } const odd = l.filter(s => s.a.err || s.a.status >= 500); if (odd.length) { bad = true; say(i + 1, `${odd.length} of ${l.length} "${r.method} ${r.path}" broke: ${odd[0].a.err || `status ${odd[0].a.status} ${cut(odd[0].a.text.replace(/\s+/g, ' '), 200)}`}`); } }
    for (const x of o.after?.out || []) if (x.bad?.length) { bad = true; say(i + 1, `afterwards ${x.r.method} ${x.r.path}: ${x.bad.join('; ')}${x.a?.text ? `\n   answer: ${cut(x.a.text.replace(/\s+/g, ' '), 260)}` : ''}`); } if (bad) broke++; });
  const all = rounds.flatMap(o => o.shots), ms = all.filter(s => !s.a.err).map(s => s.a.ms).sort((a, b) => a - b), st = {}; for (const s of all) { const k = s.a.err ? 'no answer' : s.a.status; st[k] = (st[k] || 0) + 1; }
  const holds = rounds.some(o => o.after?.out.length) || all.some(s => s.r.max_ok != null);
  return [broke ? `PROBLEM in ${broke} of ${rounds.length} rounds${how ? ` (${how})` : ''}.` : holds ? `Everything held in ${rounds.length} rounds${how ? ` (${how})` : ''}. A race can still be missed: it depends on timing.` : `All ${rounds.length} rounds were answered${how ? ` (${how})` : ''}, but nothing was checked: give max_ok or after with expect.`, wrong.slice(0, 8).join('\n'),
    `${all.length} requests, ${rounds[0]?.shots.length || 0} at the same moment. Status: ${Object.entries(st).map(([k, n]) => `${k} x${n}`).join(', ')}. Time: half under ${mid(ms, .5)} ms, 95% under ${mid(ms, .95)} ms, slowest ${ms.at(-1) ?? 0} ms.`,
    broke && holds ? 'The usual cause: the code reads a value, decides, then writes, and another request gets in between. Let the database decide in one step (UPDATE … SET n = n - 1 WHERE id = ? AND n > 0, then check the number of changed rows), or use a unique index, or a transaction that locks the row.' : '', broke && logs ? `Output of the server:\n${cut(logs.trim(), 1800)}` : ''].filter(Boolean).join('\n\n');
}

// ---------- สมุดงาน ----------
const list = (v, n, len = 300) => (Array.isArray(v) ? v : v ? [v] : []).map(x => cut(String(typeof x === 'string' ? x : JSON.stringify(x)).replace(/\s+/g, ' ').trim(), len)).filter(Boolean).slice(0, n);
const HIDDEN = /\b(?:sk|pk|ghp|gho|xox[abp]|AKIA|AIza)[-_A-Za-z0-9]{12,}|\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+|((?:password|passwd|secret|token|api[_-]?key)\s*[:=]\s*)[^\s\"\\,]+/gi;
/** รวมของใหม่เข้ากับของเดิม: สถานะแทนที่ทั้งหมด เรื่องที่ตัดสินใจและข้อควรรู้สะสม */
export function noteMerge(old, a, { by = '', at = Date.now(), git = null } = {}) {
  const join = (x, y, n) => [...new Set([...(x || []), ...y])].slice(-n), safe = o => JSON.parse(JSON.stringify(o).replace(HIDDEN, (m, k) => (k ? k + '(hidden)' : '(hidden)')));
  return safe({ goal: cut(String(a.goal || old?.goal || '').replace(/\s+/g, ' ').trim(), 400), done: list(a.done, 12), left: list(a.left, 12), decided: join(old?.decided, list(a.decided, 12), 20), know: join(old?.know, list(a.know, 12), 20), by, at, git });
}
const ago = ms => { const m = Math.round(ms / 60e3); return m < 2 ? 'just now' : m < 90 ? m + ' minutes ago' : m < 2880 ? Math.round(m / 60) + ' hours ago' : Math.round(m / 1440) + ' days ago'; };
/** สมุดงานเป็นข้อความ · since = สิ่งที่เปลี่ยนหลังบันทึก (บรรทัดเดียว) */
export function noteText(n, { now = Date.now(), since = '', max = 2400 } = {}) {
  if (!n || !(n.goal || n.done?.length || n.left?.length || n.decided?.length || n.know?.length)) return '';
  const part = (t, l) => (l?.length ? `${t}:\n${l.map(x => '- ' + x).join('\n')}` : '');
  return cut([`Saved ${ago(now - n.at)}${n.by ? ' in ' + n.by : ''}${n.git?.branch ? `, branch ${n.git.branch}` : ''}.${since ? ' ' + since : ''}`, n.goal && 'Goal: ' + n.goal, part('Left, next step first', n.left), part('Decided', n.decided), part('Good to know', n.know), part('Done', n.done)].filter(Boolean).join('\n'), max);
}

// ---------- เครื่องมือไหนควรมีในงานนี้ ----------
/** /ways <งาน> หรือขอเองว่าลองหลายทาง · คืน { on, text } (ตัดคำสั่งออกแล้ว) */
// อยากได้หน้าตาแบบเว็บที่ชอบ (site_style): บรรทัดเดียวกันพูดถึงสไตล์และมีชื่อเว็บ หรือมีลิงก์
const STYLE = /\b(?:styles?|styled|look(?:s|ing)? (?:and feel|like)|feel(?:s)? like|inspired|similar to|vibe|theme|design like)\b|สไตล์|สไตล|เหมือนเว็บ|แบบเว็บ|คล้าย|โทนสี|ธีม|หน้าตา|แนวเดียวกับ|ตามเว็บ|เว็บที่ชอบ|ชอบเว็บ/i, SITE = /https?:\/\/|\b[a-z0-9-]{2,}\.(?:com|net|org|io|app|dev|ai|co|th|so|design|studio|me|tv|gg|xyz|site|store|shop)\b/i;
export const wantsStyle = said => { const t = String(said || ''); return STYLE.test(t) && (/https?:\/\//i.test(t) || t.split('\n').some(x => STYLE.test(x) && SITE.test(x))); };
// งาน 3 มิติ (scenecheck.js, lib3d.js, glbtool.js, print3d.js): ดูจากโค้ดที่ใช้ three.js คำขอ และชื่อไฟล์โมเดล
export const THREE_IN = /from\s*['"]three(?:\/|['"])|\bthree@|\bnew\s+THREE\.|['"]three['"]\s*:/; const THREE_SAY = /three\.?js|webgl|\b3\s?-?d\b(?!\s*secure)|\.glb\b|\bgltf\b|(?:3|สาม)\s*มิติ|โมเดล\s*3/i, PRINT_SAY = /\b3\s?-?d\s*-?print|\.stl\b|\b3mf\b|\bstl\b.{0,30}(?:file|print|ไฟล์|พิมพ์)|(?:file|ไฟล์|print|พิมพ์).{0,14}\bstl\b|(?:พิมพ์|ปริ้น\S{0,3}|เครื่องพิมพ์)\s*(?:3|สาม)\s*(?:มิติ|d\b)/i;
export const threeKit = ({ code = '', asked = '', names = [] }) => { const on = THREE_IN.test(code) || THREE_SAY.test(asked); return [...(on ? ['check_scene', 'find_model'] : []), ...(names.some(n => /\.(?:glb|gltf)$/i.test(n)) || /\.(?:glb|gltf)\b/i.test(asked) ? ['shrink_model'] : []), ...(PRINT_SAY.test(asked) ? ['print_file'] : [])]; };
export function waysOf(text) { const t = String(text || ''), m = /^\s*\/ways(?=\s|$)\s*/i.exec(t); return m ? { on: true, cmd: true, text: t.slice(m[0].length) } : { on: /ลอง(?:ทำ|แก้)?\s*(?:หลาย|\d)\s*(?:ทาง|วิธี|แบบ)|(?:try|test|compare)\s+(?:several|multiple|different|\d|two|three|four)\s+(?:different\s+)?(?:ways|approaches|fixes|solutions)/i.test(t), cmd: false, text: t }; }
export const WAYS_NOTE = '[The user asked for several ways: work out 2 to 4 really different fixes, then call try_ways once with all of them and the command that proves the fix.]';
export const CROWD = /พร้อมกัน|จองซ้ำ|ตัดเงินซ้ำ|จ่ายซ้ำ|ซื้อซ้ำ|กดซ้ำ|race condition|concurren|double[- ](?:pay|book|charge|spend|submit)|oversell|load test/i;
/** คำขอมีหลายข้อพอที่ควรตรวจให้ครบก่อนจบไหม · ข้อความยาวมาก (วาง log หรือโค้ดมา) ไม่นับ */
export function manyPoints(text) { const t = String(text || ''); if (t.length > 3000) return []; const l = pointsOf(t); return l.length >= 5 && l.length <= 15 ? l : []; }
