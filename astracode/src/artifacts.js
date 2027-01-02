// Artifact: หน้าเว็บ (HTML+JS) ที่ AI สร้างในแชต · เก็บทุกเวอร์ชัน · เป็นส่วนตัวจนกว่าเจ้าของกดแชร์
// ความปลอดภัย: หน้าที่แชร์ส่งพร้อม CSP sandbox (origin ทึบ อ่าน cookie / เรียก API ในชื่อผู้ใช้ไม่ได้) และ noindex
import { err, esc, json, limited, planOf, rand } from './core.js';
import { notify } from './billing.js';
import { dashSpec } from './dashpage.js';
import { NO_EMOJI, emojiIn, finishPage, htmlWarning } from './edits.js';
import { serious } from './seccheck.js';
import { intoHead, storeShim } from './pagefiles.js';

export const ART_MAX = 2e6, ART_VERS = 30, ART_SHARES = 20, ART_REPORT_OFF = 5;
export const artPaid = plan => plan?.price > 0 && !plan.once; // แพลนทดลอง (once) และฟรีใช้ไม่ได้
export const ART_TABLES = [
  'CREATE TABLE IF NOT EXISTS artifacts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, chat_id INTEGER, title TEXT NOT NULL, ver INTEGER NOT NULL DEFAULT 1, share_token TEXT, share_ver INTEGER, reports INTEGER NOT NULL DEFAULT 0, gallery INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS artifacts_user ON artifacts(user_id, updated_at)',
  'CREATE UNIQUE INDEX IF NOT EXISTS artifacts_share ON artifacts(share_token)',
  'CREATE TABLE IF NOT EXISTS artifact_versions (artifact_id INTEGER NOT NULL, ver INTEGER NOT NULL, html TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (artifact_id, ver))',
];
export const artMarker = (id, ver, title) => `\n\n[[art:${id}|${ver}|${String(title).replace(/[\]|\n]/g, ' ')}]]\n`;

// โมเดลบางตัววางหน้าเว็บทั้งหน้าเป็นบล็อกโค้ดทั้งที่มีเครื่องมือ Artifact: หาว่าบล็อกนั้นอยู่ตรงไหน ระบบจะเก็บเป็น Artifact ให้เอง (ผู้ใช้เห็นหน้าเว็บทันที ตรวจและแก้เฉพาะจุดได้)
// ไม่ทำเมื่อผู้ใช้ขอโค้ดหรือไฟล์ เมื่อมีหลายไฟล์ หรือเมื่อแชตนี้คุยกันเป็นโค้ดอยู่แล้ว
const ASKS_CODE = /โค้ด|โค๊ด|ซอร์ส|ไฟล์|ก๊อป|สคริปต์|\b(?:source|code|html|files?|copy|snippet|script)\b|\.html/i, FENCE = /```([\w+-]*)([^\n]*)\n([\s\S]*?)\n```/g;
export function pageIn(text, ask = '', before = []) {
  if (ASKS_CODE.test(ask) || before.some(m => m.role === 'assistant' && /```html/i.test(String(m.content)))) return null;
  const all = [...String(text).matchAll(FENCE)]; if (all.length !== 1) return null;
  const [b, lang, , html] = all[0]; if (!/^(?:html?)?$/i.test(lang) || html.length < 1500 || !/^\s*(?:<!doctype html|<html[\s>])/i.test(html) || !/<\/html>\s*$/i.test(html)) return null;
  if (!alone(html)) return null;
  return { at: all[0].index, len: b.length, html, title: pageTitle(html) };
}
/** อ้างไฟล์อื่นในโปรเจกต์ = ไม่ใช่หน้าเดียวจบ */
const alone = html => !/<(?:script|link|img)\b[^>]*\b(?:src|href)=["'](?!https?:|data:|\/\/|#)[^"']/i.test(html);
const pageTitle = html => (/<title[^>]*>([^<]{1,200})<\/title>/i.exec(html)?.[1] || '').replace(/&amp;/g, '&').replace(/&(?:#\d+|[a-z]+);/gi, ' ').split(/\s[|·–—-]\s/)[0].replace(/\s+/g, ' ').trim().slice(0, 80) || 'หน้าเว็บ';
/** AI สั่งทำไฟล์ .html ที่จบในหน้าเดียว: เก็บเป็น Artifact ผู้ใช้เห็นหน้าเว็บทันที ระบบตรวจและแก้ต่อได้ (เดิมได้แค่ปุ่มดาวน์โหลด) · ไม่ใช่หน้าเดียวจบหรือเก็บไม่ได้ = null */
export async function fileToPage(env, u, cid, html, o) {
  if (!/^\s*(?:<!doctype html|<html[\s>])/i.test(html) || !/<\/body>|<\/html>/i.test(html) || !alone(html)) return null;
  const r = await artifactTool(env, u, cid, { title: pageTitle(html), html }, o).catch(() => null);
  return r?.ok ? { ...r, result: 'This is a web page, so it opens in the chat instead of being a file to download; the user can download it as a file from there. ' + r.result } : null;
}

/** บอก AI ว่าหน้าที่ทำไว้ในแชตนี้แก้ยังไง ('' = แชตนี้ไม่มีหน้าเว็บ) */
export async function pageHow(env, u, cid) {
  const p = cid && await env.DB.prepare('SELECT id,title FROM artifacts WHERE user_id=? AND chat_id=? ORDER BY updated_at DESC LIMIT 1').bind(u.id, cid).first();
  return p ? ` The page made in this chat is saved as artifact id=${p.id} "${p.title}". To see its code call artifact with id=${p.id} and read=true; to change it call artifact with id=${p.id} and edits=[{old_string, new_string}]. Do not write the whole page again for a change.` : '';
}
/** AI ใช้เครื่องมือของไฟล์กับหน้าเว็บในแชตนี้ (create_file ที่เป็นหน้าเว็บถูกเก็บเป็น Artifact): ทำกับหน้านั้นให้เลย · เดิมตอบว่าไม่มีไฟล์ AI จึงเขียนใหม่ทั้งหน้า · null = แชตนี้ไม่มีหน้าเว็บ */
export async function pageAsFile(env, u, cid, name, a, o) {
  const L = cid ? (await env.DB.prepare('SELECT id,title FROM artifacts WHERE user_id=? AND chat_id=? ORDER BY updated_at DESC LIMIT 5').bind(u.id, cid).all()).results : []; if (!L.length) return null;
  const p = L.find(x => x.id === +a.file_id) || (+a.file_id ? null : L[0]), ops = Array.isArray(a.ops) ? a.ops : [], use = id => `change it with the artifact tool: id=${id} and edits=[{old_string, new_string}]; do not write the page again`;
  if (!p) return { result: `Error: no file with that file_id in this account. This chat has ${L.length > 1 ? 'web pages' : 'a web page'}: ${L.map(x => `artifact id=${x.id} "${x.title}"`).join(', ')}. To change one, ${use('its id')}`, ok: false, label: 'Artifact' };
  if (name === 'read_account_file') return artRead(env, u, p.id, {});
  if (ops.length === 1 && ops[0]?.op === 'rewrite') return artifactTool(env, u, cid, { id: p.id, title: p.title, html: ops[0].text }, o);
  const edits = ops.map(x => x?.op === 'replace' ? { old_string: x.find, new_string: x.with, replace_all: x.all } : x?.op === 'insert_after' ? { old_string: x.find, new_string: `${x.find}\n${x.text ?? ''}` } : null);
  return edits.length && edits.every(Boolean) ? artifactTool(env, u, cid, { id: p.id, edits }, o) : { result: `Error: ${p.id} is a web page, not a saved file; ${use(p.id)}`, ok: false, label: 'Artifact ' + p.title };
}

// บางโมเดลบอกว่า "แก้หน้าให้ไม่ได้ ส่ง HTML มา" ทั้งที่ยังไม่ได้ลองเปิดหน้าที่ทำไว้ในแชตนี้: บอกไว้ข้างชื่อหน้า และถ้ายังตอบแบบนั้น ระบบให้ลงมือแก้จริง (ai.js)
export const artHint = t => String(t).replace(/\[artifact id=(\d+) (v\d+): ([^\]\n]*)\]/g, '[artifact id=$1 $2: $3 | saved page, open it and change it with the artifact tool]');
const SKIPS = [/\b(?:I|I[’']m|I[’']ve)\s+(?:still\s+)?(?:couldn[’']?t|could not|can[’']?t|cannot|haven[’']?t|have not|wasn[’']?t able to|was not able to|unable to|not able to|don[’']?t have (?:access|a way))\b[^.\n]{0,50}\b(?:updat|chang|edit|open|sav|appl|access|modif|appl)\w*[^.\n]{0,60}\b(?:page|site|artifact|edits?|it|version|FAQ|headings?)\b/i,
  /\b(?:paste|upload|share|send)\b[^.\n]{0,60}\b(?:HTML|index\.html|page[’']s code)\b/i, /(?:ยังไม่ได้|ไม่สามารถ|ยังแก้|ไม่ได้)[^\n.]{0,30}(?:แก้|อัปเดต|อัพเดต|เปลี่ยน|บันทึก|เปิด)[^\n]{0,40}(?:หน้า|ปุ่ม|Artifact)|แก้[^\n]{0,30}(?:หน้า|Artifact)[^\n]{0,20}ไม่ได้/i, /(?:ส่ง|วาง|อัปโหลด|แนบ)[^\n]{0,30}\bHTML/i];
/** คำตอบที่บอกว่าแก้หน้าที่ทำไว้ไม่ได้ → id ของหน้านั้น (ไม่ใช่ = 0) */
export function artSkipped(said, hist) {
  const head = String(said).trim().slice(0, 260); if (!head || !SKIPS.some(r => r.test(head))) return 0;
  return +([...hist.filter(x => x.role === 'assistant').map(x => String(x.content)).join('\n').matchAll(/\[artifact id=(\d+) v\d+/g)].at(-1)?.[1] || 0);
}
export const artNudge = id => `[System] That is not right: the page is saved as artifact id=${id} and you can change it. You have not tried yet. If the user asked for a change to it, do it now: call the artifact tool with that id and read=true, then call it with edits. The user has not seen your last message, so do not mention it.`;

// เครื่องมือของ AI: สร้างใหม่ หรือแก้ชิ้นเดิม (id) เป็นเวอร์ชันใหม่
// แก้บางส่วน: แทนข้อความตรงตัว (old_string ต้องเจอที่เดียว) ทีละข้อ · ข้อที่ไม่ตรงข้ามไปแล้วบอกโมเดล ข้อที่เหลือยังได้ผล (เดิมพลาดข้อเดียวทิ้งทั้งชุด โมเดลช้าเสียหลายนาทีต่อรอบ) · ตรงน้อยกว่าครึ่ง = ไม่แก้เลย
// ช่องว่างหรือขึ้นบรรทัดต่างกันนับว่าตรง ถ้าเจอที่เดียว
const loose = (t, o) => { if (o.trim().length < 12 || o.length > 4000) return null; const m = [...t.matchAll(new RegExp(o.trim().split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'g'))]; return m.length === 1 ? m[0][0] : null; };
export function artEdit(html, edits) {
  let t = html, done = 0; const miss = [], L = edits.slice(0, 50);
  for (const [i, e] of L.entries()) {
    let o = String(e?.old_string ?? ''), n = o ? t.split(o).length - 1 : 0; const at = L.length > 1 ? `edit ${i + 1}: ` : '';
    if (o && !n) { const like = loose(t, o); if (like) { o = like; n = 1; } }
    if (!o) miss.push(at + 'old_string is empty');
    else if (!n) miss.push(at + 'old_string was not found in the current HTML');
    else if (n > 1 && !e.replace_all) miss.push(at + `old_string appears ${n} times; include more surrounding text or set replace_all`);
    else { t = e.replace_all ? t.split(o).join(String(e.new_string ?? '')) : t.replace(o, () => String(e.new_string ?? '')); done++; }
  }
  if (miss.length && done < Math.max(1, L.length / 2)) return { error: `${miss[0]} (call artifact with read=true and copy the text exactly; nothing was changed)` };
  return { html: t, done, miss };
}
// บางโมเดลส่ง edits มาเป็นข้อความ JSON หรือเป็นข้อเดียวไม่ใส่วงเล็บเหลี่ยม
const editList = v => { if (typeof v === 'string') try { v = JSON.parse(v); } catch { return []; } return Array.isArray(v) ? v : v && typeof v === 'object' ? [v] : []; };
// AI เห็นเนื้อหาจริงของ Artifact ก่อนแก้ (เดิมเห็นแค่ [artifact id=N] จึงต้องเขียนใหม่ทั้งหน้าจากความจำ → ของเดิมหาย/ได้หน้าโครงเปล่า วนแก้หลายสิบรอบ)
// หน้าไม่ยาว = ส่งทั้งหน้าเสมอแม้ AI ขอทีละท่อน (เคยเปิดอ่านทีละท่อนจนครบเพดานรอบ เลยไม่เหลือรอบให้แก้)
const ART_WHOLE = 40000;
/** หน้าที่ make_dashboard ทำ: คำสั่งที่ใช้ทำ (แก้ต่อโดยไม่ต้องอ่าน HTML) · หน้าอื่น = null */
export async function artSpec(env, u, id) { const r = await env.DB.prepare('SELECT v.html FROM artifacts a JOIN artifact_versions v ON v.artifact_id=a.id AND v.ver=a.ver WHERE a.id=? AND a.user_id=?').bind(+id, u.id).first(); return r ? dashSpec(r.html) : null; }
async function artRead(env, u, id, a) {
  const row = await env.DB.prepare('SELECT a.title, a.ver, v.html FROM artifacts a JOIN artifact_versions v ON v.artifact_id=a.id AND v.ver=a.ver WHERE a.id=? AND a.user_id=?').bind(id, u.id).first();
  if (!row) return { result: 'Error: no artifact with that id in this account', ok: false, label: 'Artifact' };
  const dash = !a.offset && dashSpec(row.html); if (dash) return { result: `Artifact ${id} "${row.title}" version ${row.ver} is a dashboard made by make_dashboard from a file, with these settings:\n${JSON.stringify(dash)}\n\nTo change figures, charts, dates, title or colour call make_dashboard with id=${id} and only what changes; the numbers are counted again from the file. Only for a change it has no setting for (a heading, a note): read again with offset=1 and use edits.`, ok: true, label: 'อ่าน Artifact ' + row.title };
  const lines = row.html.split('\n').map(l => dashSpec(row.html) && l.length > 4000 ? l.slice(0, 300) + ' …(long line, not shown)' : l), all = row.html.length <= ART_WHOLE, from = all ? 1 : Math.max(1, +a.offset || 1), n = all ? lines.length : Math.min(Math.max(+a.limit || 1500, 300), 3000), part = lines.slice(from - 1, from - 1 + n).join('\n');
  const more = from - 1 + n < lines.length ? `\n…(${lines.length} lines in total; read on with offset=${from + n})` : '';
  return { result: `Artifact ${id} "${row.title}" version ${row.ver} (${row.html.length.toLocaleString()} characters, lines ${from}-${Math.min(lines.length, from - 1 + n)} of ${lines.length}):\n${part.slice(0, 120000)}${more}\n\nTo change it, call artifact with id=${id} and edits=[{old_string, new_string}] copied exactly from this text; only send the whole html for a full redesign.`, ok: true, label: 'อ่าน Artifact ' + row.title };
}
/** o.look = AI เพิ่งทำหน้านี้ให้ลูกค้าในแชต: ตรวจของที่รู้ได้จากโค้ดแล้วบอกให้แก้ในคำตอบเดียวกัน · o.emoji = ลูกค้าขออิโมจิเอง */
export async function artifactTool(env, u, cid, a, o = {}) {
  const fail = m => ({ result: 'Error: ' + m, ok: false, label: 'Artifact' });
  if (a.read) { if (!+a.id) return fail('read needs the id of an artifact in this chat'); return artRead(env, u, +a.id, a); }
  let html = String(a.html ?? ''), miss = [], before = ''; const edits = editList(a.edits);
  if (edits.length && !html.trim() && !+a.id && cid) a = { ...a, id: (await env.DB.prepare('SELECT id FROM artifacts WHERE user_id=? AND chat_id=? ORDER BY updated_at DESC LIMIT 1').bind(u.id, cid).first())?.id }; // ลืมใส่ id: หมายถึงหน้าล่าสุดของแชตนี้
  if (+a.id && edits.length && !html.trim()) { // แก้บางส่วนจากเวอร์ชันล่าสุด (ไม่ต้องส่งทั้งหน้า: เร็วกว่า ไม่ชนเพดานความยาวคำตอบ ของเดิมไม่หาย)
    const cur = await env.DB.prepare('SELECT v.html, a.title FROM artifacts a JOIN artifact_versions v ON v.artifact_id=a.id AND v.ver=a.ver WHERE a.id=? AND a.user_id=?').bind(+a.id, u.id).first();
    if (!cur) return fail('no artifact with that id in this account; omit id to create a new one');
    const r = artEdit(cur.html, edits); if (r.error) return fail(r.error);
    before = cur.html; html = r.html; miss = r.miss; a.title ||= cur.title;
  }
  const title = String(a.title || '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Artifact';
  if (!html.trim()) return fail(+a.id ? `nothing to save: send edits=[{old_string, new_string}] with id=${+a.id}, or the whole page in html` : 'html is empty');
  if (html.length > ART_MAX) return fail('html is over 2,000,000 characters');
  if (o.look) html = finishPage(html, title);
  const now = Date.now(); let id = +a.id || 0, ver = 1;
  if (id) {
    const row = await env.DB.prepare('SELECT ver FROM artifacts WHERE id=? AND user_id=?').bind(id, u.id).first();
    if (!row) return fail('no artifact with that id in this account; omit id to create a new one');
    ver = row.ver + 1;
    await env.DB.batch([
      env.DB.prepare('UPDATE artifacts SET ver=?, title=?, updated_at=? WHERE id=?').bind(ver, title, now, id),
      env.DB.prepare('INSERT INTO artifact_versions (artifact_id,ver,html,created_at) VALUES (?,?,?,?)').bind(id, ver, html, now),
      env.DB.prepare('DELETE FROM artifact_versions WHERE artifact_id=? AND ver<=?').bind(id, ver - ART_VERS), // เก็บ 30 เวอร์ชันล่าสุด
    ]);
  } else {
    id = (await env.DB.prepare('INSERT INTO artifacts (user_id,chat_id,title,created_at,updated_at) VALUES (?,?,?,?,?) RETURNING id').bind(u.id, cid || null, title, now, now).first()).id;
    await env.DB.prepare('INSERT INTO artifact_versions (artifact_id,ver,html,created_at) VALUES (?,?,?,?)').bind(id, 1, html, now).run();
  }
  const emo = o.look && !o.emoji && emojiIn(html), had = emo && before ? emojiIn(before) : null, was = o.look ? new Set(before ? serious([['index.html', before]]).map(x => x.replace(/ line \d+/, '')) : []) : null; // มีอยู่ก่อนแล้วในหน้าเดิม: ไม่ไปแก้ให้เอง
  const fix = o.look ? [emo && !(had?.times >= emo.times) && NO_EMOJI(emo), ...serious([['index.html', html]]).filter(x => !was.has(x.replace(/ line \d+/, ''))).map(x => 'Security: ' + x)].filter(Boolean) : [];
  const broken = htmlWarning(html); // วงเล็บ/เครื่องหมายคำพูดใน <script> ไม่ครบ = ทั้งหน้าไม่ทำงาน: บอกโมเดลให้แก้ในคำตอบเดียวกัน
  return { id, result: `Artifact ${id} saved as version ${ver}. The user sees a card under your answer and can open it. Do not paste the HTML again; to change it later call artifact with id=${id}.${miss.length ? ` ${edits.length - miss.length} of ${edits.length} edits were applied. Not applied: ${miss.slice(0, 6).join('; ')}. Send only those again if they still matter, with the text copied exactly from read=true.` : ''}${broken ? ` Warning: a syntax error keeps its script from running: ${broken}. Fix it now: call artifact with id=${id} and edits.` : ''}${fix.length ? `\nBefore you answer, correct this with id=${id} and edits (leave a point that is not a real fault on this page):\n${fix.map(x => '- ' + x).join('\n')}` : ''}`, emit: artMarker(id, ver, title), ok: true, label: 'Artifact ' + title };
}

const badge = '<div style="position:fixed;right:10px;bottom:10px;z-index:2147483647;font:12px system-ui,sans-serif;background:rgba(20,20,24,.82);color:#fff;padding:5px 10px;border-radius:999px;pointer-events:none">สร้างด้วย Kyber</div>';
/** หน้าที่แชร์ (และหน้าตัวอย่างของ OpenDex) อยู่ในกรอบของเรา: ลิงก์ไปเว็บอื่น (LINE เฟซบุ๊ก แผนที่) ต้องเปิดแท็บใหม่ เว็บพวกนั้นไม่ยอมให้แสดงในกรอบ กดแล้วหน้าหาย */
export const OUT = '<script>addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a[href]"),t=a?a.getAttribute("target"):0;if(a&&!e.defaultPrevented&&/^https?:$/.test(a.protocol||"")&&a.host!==location.host&&(!t||/^_(self|top|parent)$/i.test(t))){a.setAttribute("target","_blank");a.setAttribute("rel","noopener")}})</script>';
const LIB3D = 'connect-src https://kyber.hypatir.dev/lib3d/ https://kyber.hypatir.dev/made3d/ blob: data:'; // GLTFLoader โหลดโมเดลจากคลังฟรีของเรา (blob: = รูปที่ฝังในไฟล์โมเดล) ปลายทางอื่นยังไปไม่ได้
/** store = หน้าที่ AI ทำ: ใส่ที่เก็บแทน localStorage ให้ (sandbox ปิดของจริง หน้าที่ใช้จะหยุดทำงาน) · กรอบเปล่ากับงานตัวอย่างหน้าแรกไม่ต้องใส่ */
export function artPage(html, { share = false, store = share } = {}) {
  const add = badge + OUT, own = store ? intoHead(html, storeShim(true)) : html, body = share ? (/<\/body>/i.test(own) ? own.replace(/<\/body>(?![\s\S]*<\/body>)/i, add + '</body>') : own + add) : own;
  return new Response(body, { headers: {
    'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'cache-control': 'private, max-age=0',
    // ไม่มี allow-same-origin: โค้ดในหน้าอยู่ origin ทึบ · โหลดสคริปต์ได้จาก cdnjs/jsdelivr เท่านั้น · fetch ได้แค่คลังโมเดล 3 มิติของเรา
    'content-security-policy': "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; style-src 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; img-src * data: blob:; media-src * data: blob:; " + LIB3D + "; frame-ancestors 'self'; form-action 'none'; sandbox allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox",
  } });
}

// หน้าที่แชร์มีหน้าเดียว: กดลิงก์ไปหน้าอื่นของมัน (โลโก้ที่พาไป / เมนู about.html) กรอบเปล่าจะตอบ empty แล้วเรากลับมาหน้านี้ (ไม่เกิน 5 ครั้ง กันหน้าที่พาตัวเองออกไม่หยุด)
// หน้าแชร์สาธารณะ /a/:token: กรอบของเว็บเรา (ชื่อ · รายงาน · ทำแบบนี้ให้ฉัน) + iframe โหลดเนื้อหาจริงที่ /a/:token/raw (sandbox)
export async function artShell(env, token) {
  const a = await env.DB.prepare('SELECT a.title FROM artifacts a JOIN users u ON u.id=a.user_id WHERE a.share_token=? AND u.banned=0').bind(token).first(); // บัญชีถูกแบน: ลิงก์แชร์ปิดตาม (แบบเดียวกับ Kyber Sites)
  if (!a) return new Response('ไม่พบหน้านี้ หรือเจ้าของปิดการแชร์แล้ว', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' } });
  const t = esc(a.title);
  const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${t} · สร้างด้วย Kyber</title>
<meta property="og:title" content="${t}"><meta property="og:description" content="หน้าเว็บที่สร้างด้วย AI บน Kyber"><meta property="og:image" content="/og.png">
<style>html,body{margin:0;height:100%;background:#141210;font-family:system-ui,'Prompt',sans-serif;color:#f3eee7}.bar{display:flex;align-items:center;gap:10px;height:44px;padding:0 12px;border-bottom:1px solid #2c2824;font-size:14px}.bar b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bar a,.bar button{color:#f3eee7;text-decoration:none;background:none;border:1px solid #3a352f;border-radius:999px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}.bar a.cta{background:#d97757;border-color:#d97757;color:#fff}iframe{display:block;width:100%;height:calc(100% - 45px);border:0;background:#fff}@media(max-width:520px){.bar .hide{display:none}}</style></head>
<body><div class="bar"><b>${t}</b><button type="button" id="rep" class="hide">รายงาน</button><a class="cta" href="/?ref=artifact">ทำแบบนี้ให้ฉัน</a></div>
<iframe src="/a/${token}/raw" sandbox="allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox" title="${t}"></iframe>
<script>{const f=document.querySelector('iframe');let n=0;addEventListener('message',e=>{if(e.source===f.contentWindow&&e.data&&e.data.empty&&++n<6)f.src='/a/${token}/raw'})}
document.getElementById('rep').onclick=async e=>{if(!confirm('รายงานหน้านี้ว่าไม่เหมาะสม หรือหลอกลวง?'))return;e.target.disabled=true;try{const r=await fetch('/api/a/${token}/report',{method:'POST'});e.target.textContent=r.ok?'รายงานแล้ว ขอบคุณ':'ลองใหม่ภายหลัง'}catch{e.target.textContent='ลองใหม่ภายหลัง'}}</script></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=0',
    'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; frame-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" } });
}
// แกลเลอรีสาธารณะ: เฉพาะที่เจ้าของเลือกโชว์ ยังแชร์อยู่ และถูกรายงานน้อยกว่า 2 ครั้ง
export async function artGallery(env) {
  return json((await env.DB.prepare('SELECT title, share_token token, updated_at FROM artifacts WHERE gallery=1 AND share_token IS NOT NULL AND reports<2 ORDER BY updated_at DESC LIMIT 60').all()).results);
}
// หลังบ้าน: รายการที่แชร์อยู่ (ถูกรายงานมากสุดก่อน) · ปิดลิงก์ / เอาออกจากแกลเลอรี
export async function artAdmin(req, env, path, M) {
  if (path === '/api/admin/artifacts' && M === 'GET') return json((await env.DB.prepare('SELECT a.id, a.title, a.share_token, a.gallery, a.reports, a.updated_at, u.email FROM artifacts a JOIN users u ON u.id=a.user_id WHERE a.share_token IS NOT NULL OR a.reports>0 ORDER BY a.reports DESC, a.updated_at DESC LIMIT 200').all()).results);
  const m = path.match(/^\/api\/admin\/artifacts\/(\d+)$/);
  if (m && M === 'PUT') {
    const b = await req.json().catch(() => ({}));
    if (b.unshare) await env.DB.prepare('UPDATE artifacts SET share_token=NULL, gallery=NULL WHERE id=?').bind(+m[1]).run();
    if ('gallery' in b) await env.DB.prepare('UPDATE artifacts SET gallery=? WHERE id=?').bind(b.gallery ? 1 : null, +m[1]).run();
    return json({ ok: true });
  }
  return null;
}
export async function artPublic(env, token) {
  const a = await env.DB.prepare('SELECT a.id, a.ver, a.share_ver FROM artifacts a JOIN users u ON u.id=a.user_id WHERE a.share_token=? AND u.banned=0').bind(token).first();
  if (!a) return new Response('ไม่พบหน้านี้ หรือเจ้าของปิดการแชร์แล้ว', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' } });
  const v = await env.DB.prepare('SELECT html FROM artifact_versions WHERE artifact_id=? AND ver<=? ORDER BY ver DESC LIMIT 1').bind(a.id, a.share_ver || a.ver).first();
  return artPage(v?.html || '', { share: true });
}
export async function artReport(env, token, who) {
  if (await limited(env, 'artrep:' + who, 10, 3600e3)) return err('รายงานถี่เกินไป', 429);
  const a = await env.DB.prepare('UPDATE artifacts SET reports=reports+1 WHERE share_token=? RETURNING id, reports').bind(token).first();
  if (!a) return err('ไม่พบหน้านี้', 404);
  // ถูกรายงานถึงเกณฑ์: แจ้งแอดมินให้ตัดสิน (ปิดลิงก์ได้ที่หลังบ้าน) · ไม่ปิดเอง เพราะคนที่มีหลาย IP กดรายงานปิดลิงก์ของคนอื่นได้ · แกลเลอรีซ่อนเองตั้งแต่ 2 รายงานอยู่แล้ว
  if (a.reports === ART_REPORT_OFF) await notify(env, `🚩 Artifact #${a.id} ถูกรายงาน ${a.reports} ครั้ง · หลังบ้าน → Artifact (ปิดลิงก์ได้ที่นั่น)`).catch(() => {});
  return json({ ok: true });
}

/** กรอบเปล่าของ Artifact ในแชต (html = public/preview.html): แสดงภายใต้กฎเดียวกับหน้าที่แชร์ จึงเห็นตรงกับที่คนอื่นจะเห็น · ที่อยู่ของฟอนต์เพิ่มไว้ให้ฝังลงภาพที่จับ (หน้า Code ใช้ /preview ซึ่งผ่อนกฎกว่า) */
export function artFrame(html) {
  const r = artPage(html), k = 'content-security-policy'; r.headers.set('cache-control', 'private, max-age=3600'); r.headers.set(k, r.headers.get(k).replace('connect-src ', 'connect-src https://fonts.googleapis.com https://fonts.gstatic.com ')); return r;
}
/** ผู้ใช้แก้หน้าเอง (ไม่เรียก AI): เป็นเวอร์ชันใหม่ · into = เวอร์ชันล่าสุดที่การแก้ชุดเดียวกันเพิ่งสร้าง ให้ทับของเดิม (เลื่อนสีสิบครั้งไม่กินที่เก็บ 30 เวอร์ชัน) */
async function artSave(req, env, u, a) {
  const b = await req.json().catch(() => ({})), html = typeof b.html === 'string' ? b.html : '', now = Date.now();
  if (!html.trim()) return err('หน้าว่าง บันทึกไม่ได้', 400); if (html.length > ART_MAX) return err('หน้านี้ใหญ่เกิน 2 ล้านตัวอักษร', 413);
  if (await limited(env, 'artsave:' + u.id, 300, 3600e3)) return err('บันทึกถี่เกินไป รอสักครู่', 429);
  let id = a?.id, ver = 1, title = a?.title;
  if (b.mend) { // หน้าเว็บปรับสีที่อ่านยากให้ทันทีหลัง AI ทำเสร็จ (design.js: mend): ทับเวอร์ชันนั้นเลย ไม่เพิ่มเวอร์ชัน · มีเวอร์ชันใหม่กว่าแล้วไม่แตะ
    const ok = a && +b.into === a.ver && (await env.DB.prepare('UPDATE artifact_versions SET html=? WHERE artifact_id=? AND ver=? AND created_at>?').bind(html, id, a.ver, now - 900e3).run()).meta.changes; return ok ? json({ ok: true, id, ver: a.ver, title }) : err('หน้านี้มีเวอร์ชันใหม่กว่าแล้ว', 409);
  }
  if (!a) {
    if (!artPaid(await planOf(env, u))) return err('เก็บเป็น Artifact ได้ตั้งแต่แพลน Lite ขึ้นไป', 403);
    const chat = +b.chat_id ? await env.DB.prepare('SELECT id FROM chats WHERE id=? AND user_id=?').bind(+b.chat_id, u.id).first() : null; title = String(b.title || '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Artifact';
    id = (await env.DB.prepare('INSERT INTO artifacts (user_id,chat_id,title,created_at,updated_at) VALUES (?,?,?,?,?) RETURNING id').bind(u.id, chat?.id ?? null, title, now, now).first()).id;
    await env.DB.prepare('INSERT INTO artifact_versions (artifact_id,ver,html,created_at) VALUES (?,?,?,?)').bind(id, 1, html, now).run();
  } else if (+b.into === a.ver && a.ver > 1 && (await env.DB.prepare('UPDATE artifact_versions SET html=? WHERE artifact_id=? AND ver=? AND created_at>?').bind(html, id, a.ver, now - 3600e3).run()).meta.changes) {
    ver = a.ver; await env.DB.prepare('UPDATE artifacts SET updated_at=? WHERE id=?').bind(now, id).run();
  } else {
    ver = a.ver + 1;
    await env.DB.batch([
      env.DB.prepare('UPDATE artifacts SET ver=?, updated_at=? WHERE id=?').bind(ver, now, id),
      env.DB.prepare('INSERT INTO artifact_versions (artifact_id,ver,html,created_at) VALUES (?,?,?,?)').bind(id, ver, html, now),
      env.DB.prepare('DELETE FROM artifact_versions WHERE artifact_id=? AND ver<=?').bind(id, ver - ART_VERS),
    ]);
  }
  const versions = (await env.DB.prepare('SELECT ver, created_at FROM artifact_versions WHERE artifact_id=? ORDER BY ver DESC').bind(id).all()).results;
  return json({ ok: true, id, ver, title, versions });
}

// API ของเจ้าของ (ล็อกอินแล้ว)
export async function artApi(req, env, u, path, M, url) {
  if (!path.startsWith('/api/artifacts')) return null;
  if (path === '/api/artifacts' && M === 'GET') return json((await env.DB.prepare('SELECT id, chat_id, title, ver, share_token, share_ver, gallery, updated_at FROM artifacts WHERE user_id=? ORDER BY updated_at DESC LIMIT 300').bind(u.id).all()).results);
  if (path === '/api/artifacts' && M === 'POST') return artSave(req, env, u);
  const m = path.match(/^\/api\/artifacts\/(\d+)(\/share|\/raw)?$/); if (!m) return err('not found', 404);
  const a = await env.DB.prepare('SELECT * FROM artifacts WHERE id=? AND user_id=?').bind(+m[1], u.id).first();
  if (!a) return err('ไม่พบ Artifact', 404);
  if (m[2] === '/raw' && M === 'GET') { // แสดงใน iframe ของแชต (เจ้าของเท่านั้น · sandbox เหมือนหน้าแชร์)
    const v = await env.DB.prepare('SELECT html FROM artifact_versions WHERE artifact_id=? AND ver=?').bind(a.id, +url.searchParams.get('v') || a.ver).first();
    return v ? artPage(v.html, { store: true }) : err('ไม่พบเวอร์ชันนี้', 404);
  }
  if (!m[2] && M === 'GET') {
    const vers = (await env.DB.prepare('SELECT ver, created_at FROM artifact_versions WHERE artifact_id=? ORDER BY ver DESC').bind(a.id).all()).results;
    const v = await env.DB.prepare('SELECT html FROM artifact_versions WHERE artifact_id=? AND ver=?').bind(a.id, +url.searchParams.get('v') || a.ver).first();
    return json({ id: a.id, title: a.title, ver: a.ver, chat_id: a.chat_id, share_token: a.share_token, share_ver: a.share_ver, gallery: !!a.gallery, versions: vers, html: v?.html ?? '' });
  }
  if (!m[2] && M === 'PUT') return artSave(req, env, u, a);
  if (!m[2] && M === 'DELETE') { await env.DB.batch([env.DB.prepare('DELETE FROM artifact_versions WHERE artifact_id=?').bind(a.id), env.DB.prepare('DELETE FROM artifacts WHERE id=?').bind(a.id)]); return json({ ok: true }); }
  if (m[2] === '/share' && M === 'POST') {
    const b = await req.json().catch(() => ({}));
    if (!b.on) { await env.DB.prepare('UPDATE artifacts SET share_token=NULL, share_ver=NULL, gallery=NULL WHERE id=?').bind(a.id).run(); return json({ ok: true, share_token: null }); }
    if (!artPaid(await planOf(env, u))) return err('แชร์ Artifact ได้ตั้งแต่แพลน Lite ขึ้นไป', 403);
    if (!a.share_token && (await env.DB.prepare('SELECT COUNT(*) n FROM artifacts WHERE user_id=? AND share_token IS NOT NULL').bind(u.id).first()).n >= ART_SHARES) return err(`เปิดแชร์ได้พร้อมกันไม่เกิน ${ART_SHARES} ลิงก์ ปิดแชร์ชิ้นเก่าก่อน`, 403);
    const ver = b.ver ? Math.min(+b.ver, a.ver) : null, tok = a.share_token || rand(16);
    await env.DB.prepare('UPDATE artifacts SET share_token=?, share_ver=?, gallery=? WHERE id=?').bind(tok, ver, b.gallery ? 1 : null, a.id).run(); // ถูกรายงานแล้วไม่ล้างตัวนับ (กันปิด-เปิดหลบ)
    return json({ ok: true, share_token: tok, share_ver: ver, gallery: !!b.gallery });
  }
  return err('not found', 404);
}
