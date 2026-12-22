// ไฟล์ที่ผู้ใช้แนบในแชต: ให้ AI เปิดอ่านเองได้ทุกไฟล์ ทุกส่วน ตลอดทั้งแชต
// เดิมไฟล์อยู่ในข้อความที่แนบเท่านั้น: คุยเกินหน้าต่างประวัติแล้วไฟล์หลุดไปเลย (zip เปิดไม่ได้อีก) และไฟล์ยาวถูกตัดเหลือท่อนที่เดาว่าเกี่ยวกับคำถาม
// ตอนนี้: ไฟล์ที่หลุดไปแล้วมีรายชื่อบอกไว้ต้นบทสนทนา (olderNote) · ไฟล์ยาวในข้อความเก่าเหลือท่อนคงที่ + ท่อนที่ตรงคำถามล่าสุด (shortenFiles) · ที่เหลือ AI เปิดเองด้วย read_file / grep_files (loadFiles, attTool)
export const FILE_BLOCK = /\[\[file:([^\]\n]+)\]\]\n([\s\S]*?)\n\[\[\/file\]\]/g;
const OPEN = '[[file:', CLOSE = '\n[[/file]]', ZIP_ID = /\[\[zipref:([0-9a-f]{16})\]\]/, MADE = /\[\[pyfile:[0-9a-f]{16}\]\]/;
export const filesOf = content => [...String(content || '').matchAll(FILE_BLOCK)].map(([, name, body]) => ({ name, body, zip: body.match(ZIP_ID)?.[1] || null }));
export const zipIdsIn = hist => hist.filter(x => x.role === 'user').flatMap(x => [...String(x.content).matchAll(/\[\[zipref:([0-9a-f]{16})\]\]/g)].map(y => y[1]));

// ---------- ไฟล์ยาว ----------
// แนบในข้อความ: รูป 20 · ไฟล์ 20 · รวม 1.8MB (เพดานจริงคือแถวในฐานข้อมูล D1 ~2MB) · ไฟล์ยาวไม่เกิน FILE_FULL ส่งเต็มให้โมเดล (ทุกโมเดล context 1.05M)
export const ATT_IMGS = 20, FILES_MAX = 20, ATT_BYTES = 1.8e6, FILE_FULL = 700000, FILE_CHUNK = 2000, FILE_CUR = 200000, FILE_OLD = 30000;
const grams = s => { const out = new Set(), t = String(s).toLowerCase(); for (const w of t.match(/[a-z0-9_]{3,}/g) || []) out.add(w); const th = t.replace(/[\x00-\x7f]+/g, ' '); for (let i = 0; i + 3 <= th.length; i++) { const g = th.slice(i, i + 3); if (!g.includes(' ')) out.add(g); } return out; };
// ไฟล์แนบที่ยาวมาก: ส่งเฉพาะท่อนที่เกี่ยวกับคำถาม (เทียบคำ/ชุดอักษร 3 ตัว) แทนการส่งทั้งไฟล์จนล้น context · ไฟล์สั้นส่งเต็ม
export function excerptFiles(content, question, full = FILE_FULL, tools = false) { // tools = โมเดลเปิดส่วนที่ตัดไปได้เอง
  return String(content || '').replace(/(\[\[file:[^\]\n]+\]\]\n)([\s\S]*?)(\n\[\[\/file\]\])/g, (all, open, body, close) => {
    if (body.length <= full) return all;
    const q = grams(question), chunks = []; for (let i = 0; i < body.length; i += FILE_CHUNK) chunks.push({ i, text: body.slice(i, i + FILE_CHUNK) });
    chunks.forEach((c, k) => { let s = 0; for (const g of grams(c.text)) if (q.has(g)) s++; c.score = s + (k === 0 ? 1e6 : 0); }); // ท่อนแรกเก็บเสมอ (หัวไฟล์/สารบัญ)
    const keep = new Set([...chunks].sort((a, b) => b.score - a.score).slice(0, Math.max(1, Math.floor(full / FILE_CHUNK))).map(c => c.i));
    // ท่อนที่ตัดมากลางหน้า: ใส่เลขหน้า/ชีตล่าสุดก่อนท่อนนั้นไว้ ให้ AI อ้างอิงหน้าได้ถูก
    const markAt = i => { const m = [...body.slice(Math.max(0, i - 200000), i).matchAll(/--- (หน้า \d+|ชีต [^\n]+) ---/g)].at(-1); return m ? `--- ${m[1]} (ต่อ) ---\n` : ''; };
    let outB = '', gap = false; for (const c of chunks) { if (keep.has(c.i)) { outB += (gap ? '\n[...ข้ามบางส่วน...]\n' + (/^\s*--- (หน้า|ชีต) /.test(c.text) ? '' : markAt(c.i)) : '') + c.text; gap = false; } else gap = true; }
    return `${open}[ไฟล์ยาว ${body.length.toLocaleString()} ตัวอักษร: แสดงเฉพาะส่วนที่เกี่ยวกับคำถาม ${tools ? 'ส่วนอื่นเปิดเองด้วย read_file (ระบุ from_line/to_line) หรือค้นด้วย grep_files' : 'ถ้าต้องการส่วนอื่นให้ผู้ใช้ถามเจาะจง'}]\n${outB}${close}`;
  });
}
// ท่อนของไฟล์ที่ตรงกับคำถาม พร้อมเลขบรรทัด ไม่เอาท่อนที่โมเดลเห็นอยู่แล้ว · คำที่มีทั่วไฟล์แทบไม่นับ · คำถามที่ไม่เกี่ยวกับไฟล์ (ขอบคุณ, ทำต่อ) ไม่ได้ท่อนไหนเลย
function partsFor(name, body, question, shown) {
  const q = [...grams(question)].slice(0, 400), chunks = []; for (let i = 0; i < body.length; i += FILE_CHUNK) chunks.push({ i, text: body.slice(i, i + FILE_CHUNK) });
  const df = new Map(), size = g => /^[a-z0-9_]/.test(g) ? Math.min(6, g.length - 2) : 1;
  for (const c of chunks) { const g = grams(c.text); c.hit = q.filter(x => g.has(x)); for (const x of c.hit) df.set(x, (df.get(x) || 0) + 1); }
  const rare = g => size(g) * Math.log(chunks.length / df.get(g)), best = [...df.keys()].reduce((a, g) => a + rare(g), 0);
  return chunks.map(c => ({ ...c, name, body, score: c.hit.reduce((a, g) => a + rare(g), 0), n: c.hit.reduce((a, g) => a + size(g), 0) }))
    .filter(c => c.n >= 4 && c.score > 0 && c.score >= best * .4 && !shown.includes(c.text));
}
// ประวัติที่ส่งให้โมเดล (แก้ hist ในที่): ข้อความปัจจุบันส่งเต็มถึง FILE_CUR · ข้อความเก่าเหลือ FILE_OLD
// tools = โมเดลเปิดไฟล์เองได้: ท่อนที่เก็บในข้อความเก่าเลือกจากคำถามที่แนบไฟล์มา จึงเหมือนเดิมทุกรอบ (prompt cache ใช้ต่อได้ทั้งแชต) แล้วท่อนที่ตรงคำถามล่าสุดไปอยู่ท้ายข้อความล่าสุด (near)
// เดิมเลือกท่อนใหม่ตามคำถามล่าสุดทุกข้อความ: ข้อความเก่าเปลี่ยนทุกครั้ง ทั้งแชตหลังไฟล์นั้นจึงอ่านใหม่เต็มราคาและช้า
export function shortenFiles(hist, question, tools) {
  const lastU = hist.findLastIndex(x => x.role === 'user'); let cut = false, parts = [];
  hist.forEach((x, i) => {
    if (x.role !== 'user' || typeof x.content !== 'string' || !x.content.includes(OPEN)) return;
    const cur = i === lastU, lim = cur ? FILE_CUR : FILE_OLD, fixed = tools && !cur; if (x.content.length <= lim) return;
    const s = excerptFiles(x.content, fixed ? x.content.slice(0, x.content.indexOf(OPEN)) : question, lim, tools); if (s === x.content) return;
    if (fixed) for (const f of filesOf(x.content)) if (f.body.length > lim) parts.push(...partsFor(f.name, f.body, question, s));
    cut = true; x.content = s;
  });
  parts = parts.sort((a, b) => b.score - a.score).slice(0, 5).sort((a, b) => a.name === b.name ? a.i - b.i : a.name < b.name ? -1 : 1);
  const lines = p => { const from = p.body.slice(0, p.i).split('\n').length; return `lines ${from}-${from + p.text.split('\n').length - 1}`; };
  return { cut, near: parts.length ? `[Added by Kyber, not written by the user: parts of the attached files that match this message. Open the rest with read_file or grep_files.]\n${parts.map(p => `--- ${p.name}, ${lines(p)} ---\n${p.text}`).join('\n')}` : '' };
}

// ---------- ไฟล์ที่หลุดจากหน้าต่างประวัติ ----------
// ชื่อ ขนาด และหัวไฟล์ของทุกไฟล์ในข้อความก่อนข้อความ id = first · ไม่ดึงเนื้อหาทั้งก้อน และอยู่ใน batch เดียวกับการอ่านประวัติ จึงไม่เพิ่มรอบไป-กลับ · แชตสั้นไม่มีแถวให้อ่านเลย
// k คู่ = rest เริ่มหลัง [[file: · k คี่ = rest เริ่มหลังปิดไฟล์ก่อนหน้า (เนื้อหาไฟล์ที่บังเอิญมีคำว่า [[file: จึงไม่ถูกนับเป็นไฟล์ใหม่)
const Q = s => `'${s.trim()}'`, NL = "char(10)||'[[/file]]'";
export const olderSQL = first => `WITH RECURSIVE m AS (SELECT id, content FROM messages WHERE chat_id=?1 AND role='user' AND id<${first} AND instr(content,${Q(OPEN)})>0 ORDER BY id DESC LIMIT 20),
f(id,k,rest) AS (SELECT id, 0, substr(content, instr(content,${Q(OPEN)})+7) FROM m UNION ALL
SELECT id, k+1, CASE WHEN k%2=0 THEN substr(rest, instr(rest,${NL})+10) ELSE substr(rest, instr(rest,${Q(OPEN)})+7) END FROM f WHERE k<40 AND instr(rest, CASE WHEN k%2=0 THEN ${NL} ELSE ${Q(OPEN)} END)>0)
SELECT id, substr(rest,1,3300) head, instr(rest,${NL})-1 n FROM f WHERE k%2=0 AND instr(rest,${NL})>0 ORDER BY id, k`;
export function olderFiles(rows) { // เก่าไปใหม่ · แนบชื่อเดิมซ้ำ: ใช้อันล่าสุด
  const out = new Map();
  for (const { head, n } of rows || []) {
    const m = String(head).match(/^([^\]\n]+)\]\]\n([\s\S]*)$/); if (!m) continue;
    const [, name, text] = m, whole = head.length >= n, body = whole ? text.slice(0, Math.max(0, n - name.length - 3)) : text.slice(0, Math.max(0, text.lastIndexOf('\n'))) || text, zip = body.match(ZIP_ID)?.[1] || null; // หัวไฟล์ถูกตัดกลางบรรทัด: ทิ้งบรรทัดสุดท้าย
    out.delete(name); out.set(name, { name, n: n - name.length - 3, zip, made: MADE.test(body), ...(zip ? { count: +(body.match(/(\d+) ไฟล์/)?.[1] || 0), list: body.split('\n').slice(1).map(l => l.split(' · ')[0].trim()).filter(l => l && !/^(?:รายชื่อไฟล์|…|\[\[)/.test(l)) } : {}) });
  }
  return [...out.values()];
}
// วางต้นบทสนทนา (ข้อความแรกที่โมเดลเห็น) ไม่ใช่ system prompt และไม่ใช่ข้อความล่าสุด: ข้อความนี้เหมือนเดิมจนกว่าหน้าต่างจะเลื่อน prompt cache จึงไม่หลุด · can = โมเดลเรียกเครื่องมือได้
export function olderNote(files, can) {
  if (!files?.length) return '';
  let left = 2500; const last = files.slice(-40), by = '[Note from Kyber, not written by the user: ';
  if (!can) return `${by}these files were attached earlier in this chat and you can no longer see their content: ${last.map(f => f.name).join(', ')}. If you need one, say so and ask the user to attach it again; do not guess what it says.]`;
  const line = f => {
    if (f.made) return `- ${f.name} (made earlier with Python; the user can download it)`;
    if (!f.zip) return `- ${f.name} (${f.n.toLocaleString('en-US')} characters)`;
    const l = []; for (const p of f.list) { if ((left -= p.length + 2) < 0) break; l.push(p); }
    return `- ${f.name} (archive${f.count ? ` with ${f.count} text files` : ''})${l.length ? ': ' + l.join(', ') + (f.count > l.length ? ', …' : '') : ''}`;
  };
  return `${by}these files were attached earlier in this chat, before the messages shown here. Whenever a request concerns them, open them with read_file or search them with grep_files. Do not guess their content, and do not ask the user to attach them again.\n${last.map(line).join('\n')}]`;
}

// ---------- เครื่องมือ read_file / grep_files ----------
export const ZIP_SYS = '\n\nThe user attached a project archive; its file list is in their message. Call read_file to open the files you need (and grep_files to find where something is) before answering. Never guess file contents. To change files, output each changed file in FULL in its own code block with file=<the same path as in the archive>; the page merges them back into the archive for download.';
export const ATT_TOOLS = [
  { type: 'function', function: { name: 'read_file', description: 'Read a file the user attached in this chat (its text), or a file inside an attached archive. Long files: pass from_line/to_line (1-based).', parameters: { type: 'object', properties: { path: { type: 'string', description: 'Name of the attached file, or the path as listed in the archive' }, from_line: { type: 'integer' }, to_line: { type: 'integer' }, from_char: { type: 'integer', description: 'Skip this many characters of the selected lines, to continue a cut result' } }, required: ['path'] } } },
  { type: 'function', function: { name: 'grep_files', description: 'Case-insensitive search (plain text or a regular expression) across every file the user attached in this chat, including the files inside attached archives. Returns path:line: text (max 80 hits).', parameters: { type: 'object', properties: { pattern: { type: 'string' }, path_prefix: { type: 'string', description: 'Only search under this folder (optional)' } }, required: ['pattern'] } } },
];
export const ATT_TOOL_NAMES = new Set(ATT_TOOLS.map(t => t.function.name)), READ_CHARS = 60e3;
// เนื้อหาทุกไฟล์ที่แนบในแชต { ชื่อหรือ path: ข้อความ } · โหลดเมื่อ AI เรียกเครื่องมือครั้งแรก · แนบทีหลังทับชื่อเดิม · cid ว่าง = แชตที่ไม่บันทึก
export async function loadFiles(env, uid, cid, hist) {
  const rows = cid ? (await env.DB.prepare(`SELECT content FROM (SELECT id, content, SUM(length(content)) OVER (ORDER BY id DESC) s FROM messages WHERE chat_id=? AND role='user' AND instr(content,${Q(OPEN)})>0 ORDER BY id DESC LIMIT 40) WHERE s<=8000000 ORDER BY id`).bind(cid).all()).results : hist.filter(x => x.role === 'user');
  const out = {}, all = rows.flatMap(r => filesOf(r.content));
  const zips = new Map(await Promise.all([...new Set(all.map(f => f.zip).filter(Boolean))].map(async id => { const o = await env.SLIPS?.get(`zip/${uid}/${id}.json`); return [id, o ? await o.json().catch(() => ({})) : {}]; }))); // คีย์มี user id: เปิดได้เฉพาะของตัวเอง
  for (const f of all) { out[f.name] = f.body; if (f.zip) Object.assign(out, zips.get(f.zip)); }
  return out;
}
export function attTool(name, a, files) {
  const paths = Object.keys(files);
  if (name === 'grep_files') {
    const pat = String(a.pattern || ''), q = pat.toLowerCase(), pre = String(a.path_prefix || ''); if (!q) return 'Error: empty pattern';
    // ไม่มี timeout ให้ regex ใน Worker: รูปแบบที่ย้อนซ้ำได้หลายชั้นค้นเป็นข้อความตรง ๆ · .* หัวท้ายไม่มีผลกับการค้น ตัดทิ้ง · บรรทัดยาวมาก (JSON หรือโค้ดที่ย่อแล้ว) ค้นทีละช่วง 2,000 ตัวอักษร เวลาจึงโตตามขนาดไฟล์เท่านั้น
    const src = pat.replace(/^\^?(?:\.\*\??)+/, '').replace(/(?<!\\)(?:\.\*\??)+\$?$/, ''), bare = src.replace(/\\./g, 'x').replace(/\[[^\]]*\]/g, 'x'), special = /[|\\[\](){}.*+?^$]/.test(pat);
    const heavy = special && (pat.length > 200 || /\([^)]*[+*|][^)]*\)[+*{]/.test(bare) || (bare.match(/[*+]|,\}/g) || []).length > 3), ends = /^\^|\$$/.test(src);
    let re = null; if (special && src && !heavy) try { re = new RegExp(src, 'i'); } catch { /* ข้อความธรรมดา */ }
    const hits = [], at = l => { const i = l.toLowerCase().indexOf(q); if (i >= 0 || !re) return i; if (l.length <= 2000 || ends) return l.length <= 5000 ? l.search(re) : -1; for (let s = 0; s < l.length; s += 1800) { const c = l.slice(s, s + 2000).search(re); if (c >= 0) return s + c; } return -1; };
    for (const p of paths) { if (pre && !p.startsWith(pre)) continue; const ls = files[p].split('\n'); for (let i = 0; i < ls.length && hits.length < 80; i++) { const c = at(ls[i]); if (c >= 0) hits.push(`${p}:${i + 1}: ${ls[i].length > 400 ? `(character ${c} of this long line) ${ls[i].slice(Math.max(0, c - 100), c + 200)}` : ls[i].trim().slice(0, 200)}`); } if (hits.length >= 80) break; }
    return hits.length ? hits.join('\n') + (hits.length >= 80 ? '\n…(more hits, narrow the search)' : '') : 'No matches.' + (heavy ? ' The pattern is too complex for this search, so it was looked up as plain text; try a simpler one.' : '');
  }
  const want = String(a.path || '').replace(/^\.?\/+/, ''), p = paths.find(x => x === want) || paths.find(x => x.endsWith('/' + want) || want.endsWith('/' + x));
  if (!p) { const base = want.split('/').pop().toLowerCase(), near = paths.filter(x => x.split('/').pop().toLowerCase() === base), some = near.length ? near : paths; return `Error: no file ${want}. ${near.length ? 'Files that look close' : 'Files you can open'}: ${some.slice(0, 40).join(', ') || '(none)'}${some.length > 40 ? `, … (${some.length} in total)` : ''}`; }
  const ls = files[p].split('\n'), from = Math.max(1, +a.from_line || 1), to = Math.min(ls.length, +a.to_line || ls.length), skip = Math.max(0, Math.floor(+a.from_char || 0));
  const all = ls.slice(from - 1, to).join('\n'), body = all.slice(skip, skip + READ_CHARS), next = skip + body.length;
  return `${p} (lines ${from}-${to} of ${ls.length}${skip ? `, from character ${skip}` : ''})\n${body}${next < all.length ? `\n…(cut at ${READ_CHARS} characters, ${all.length - next} left; read on with from_char=${next} and the same lines, or a smaller from_line/to_line)` : ''}`;
}
