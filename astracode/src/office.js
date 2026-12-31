// เครื่องมืองานเอกสาร งานขาย เงิน กฎหมาย เรียน และตารางเวร ในแชต · นิยามอยู่ใน officetools.js ที่นี่คือตัวทำงานและของที่มันใช้
// ตัวเลขและการตรวจทำด้วยโค้ดทั้งหมด AI มีหน้าที่อ่านคำขอกับเล่าผล
// officeCtx = ของที่เครื่องมือเหล่านี้ใช้: ไฟล์ในบัญชี ไฟล์แนบ ไฟล์ที่ทำให้ (R2) และข้อมูลที่จำไว้ต่อคน (ตาราง work_data)
import { rand, schemaOnce } from './core.js';
import { makeDashboard } from './dash.js'; import { bestPlan } from './bestplan.js';
import { checkRefs } from './refcheck.js';
import { compareTool } from './doccompare.js';
import { createAccountFile, getFile, kindOf, parseSheetContent, saveVer, sheetText, ufMarker } from './files.js';
import { fillForm } from './formfill.js';
import { quizTool } from './quiz.js';
import { productPhoto } from './productpic.js';
import { checkSlides } from './slidekit.js';
import { makeSchedule } from './rota.js';
import { checkSheet } from './sheetcheck.js';
import { makeBill } from './thaibill.js';
import { openHandoff } from './handoff.js';
import { pdfKit } from './pdfkit.js';
import { editWordTool } from './worddoc.js';
import { thaiLaw } from './thailaw.js';
import { thaiMoney } from './thaimoney.js';
import { joinSheets } from './joinsheets.js';
import { mailMerge } from './mailmerge.js';
import { surveyStats } from './surveystat.js';
import { formatThesis } from './thesis.js';

export const OFFICE_RUN = { best_plan: bestPlan, check_sheet: checkSheet, compare_docs: compareTool, fill_form: fillForm, make_bill: makeBill, thai_money: (a, ctx) => thaiMoney(a, ctx, ctx.newFile), thai_law: thaiLaw, quiz: quizTool, product_photo: productPhoto, check_slides: checkSlides, make_schedule: makeSchedule, edit_word: editWordTool, pdf_kit: pdfKit, make_dashboard: makeDashboard, check_refs: checkRefs, mail_merge: mailMerge, survey_stats: surveyStats, join_sheets: joinSheets, format_thesis: formatThesis };
export * from './officetools.js';

// ---------- จำต่อคน ----------
const SQL = 'CREATE TABLE IF NOT EXISTS work_data (user_id INTEGER NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, kind, key))', DATA_MAX = 600e3;
export const ensureWork = env => schemaOnce(env, 'work', SQL, () => env.DB.prepare(SQL).run());
export async function recall(env, uid, kind, key) { await ensureWork(env); const r = await env.DB.prepare('SELECT data FROM work_data WHERE user_id=? AND kind=? AND key=?').bind(uid, kind, String(key).slice(0, 120)).first(); try { return r ? JSON.parse(r.data) : null; } catch { return null; } }
export async function remember(env, uid, kind, key, value) { // value = null: ลบ
  await ensureWork(env); if (value === null) return void await env.DB.prepare('DELETE FROM work_data WHERE user_id=? AND kind=? AND key=?').bind(uid, kind, String(key).slice(0, 120)).run(); const s = JSON.stringify(value); if (s.length > DATA_MAX) throw new Error('too much to remember for one subject');
  await env.DB.prepare('INSERT INTO work_data (user_id,kind,key,data,updated_at) VALUES (?1,?2,?3,?4,?5) ON CONFLICT(user_id,kind,key) DO UPDATE SET data=?4, updated_at=?5').bind(uid, kind, String(key).slice(0, 120), s, Date.now()).run();
}

// ---------- ไฟล์ต้นฉบับที่แนบมา (แบบฟอร์ม สไลด์) เก็บ 30 วัน ----------
export const ORIG_MAX = 6e6, DECK_MAX = 12e6, PDF_MAX = 20e6, DOC_MAX = 20e6, ORIG_DAYS = 30, ORIG_TYPE = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
const HEAD = /^(?:\[(?:ไฟล์นี้บันทึกในบัญชีแล้ว|ไฟล์ต้นฉบับ)[^\n]*\]\n)+/, ORIG_REF = /([0-9a-f]{16})\.(pdf|docx|pptx)/;
/** เก็บต้นฉบับ → "<id>.<ชนิด>" · ตรวจหัวไฟล์จริง ไม่เชื่อนามสกุล */
export async function keepOrig(env, uid, buf) {
  const h = new Uint8Array(buf.slice(0, 1024)), t = String.fromCharCode(...h), zip = h[0] === 0x50 && h[1] === 0x4b, has = s => { const b = new Uint8Array(buf), q = [...s].map(c => c.charCodeAt(0)); for (let i = b.length - q.length; i >= 0; i--) if (b[i] === q[0] && q.every((c, k) => b[i + k] === c)) return true; return false; };
  const ext = t.includes('%PDF-') ? 'pdf' : zip && has('word/document.xml') ? 'docx' : zip && has('ppt/presentation.xml') ? 'pptx' : ''; if (!ext) return null;
  const id = rand(8); await env.SLIPS.put(`orig/${uid}/${id}.${ext}`, buf, { httpMetadata: { contentType: ORIG_TYPE[ext] } }); return `${id}.${ext}`;
}
export async function cleanOrig(env, now = Date.now()) {
  if (!env.SLIPS) return 0; const cut = now - ORIG_DAYS * 864e5; let cursor, n = 0;
  for (let p = 0; p < 10; p++) { const l = await env.SLIPS.list({ prefix: 'orig/', limit: 1000, cursor }), old = l.objects.filter(o => !(o.uploaded?.getTime?.() > cut)).map(o => o.key); if (old.length) { await env.SLIPS.delete(old); n += old.length; } if (!l.truncated) break; cursor = l.cursor; } return n;
}

const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64of = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
const tidy = s => String(s || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
/** ชื่อที่ AI เรียก → ชื่อไฟล์จริง: ตรงตัวก่อน แล้วค่อยแบบหลวม */
export const nameLike = (names, want) => { const w = tidy(want), base = s => tidy(s).replace(/\.[a-z0-9]{2,5}$/, ''); if (!w) return ''; return names.find(n => n === want) || names.find(n => tidy(n) === w) || names.find(n => base(n) === base(w)) || names.find(n => tidy(n).includes(base(w))) || names.find(n => w.includes(base(n)) && base(n).length > 3) || ''; };
/** ทำไฟล์เดิมซ้ำในคำตอบเดียวกัน (กรอกใหม่เพราะช่องผิด · ไฟล์ในบัญชีได้เวอร์ชันใหม่): การ์ดใบก่อนหายไป เหลือใบล่าสุดใบเดียว · cut = ถอยหน้าจอกี่ตัวก่อนส่ง t */
export function sameCard(out, emit) { const M = /\n*\[\[(gf|uf|art):([0-9a-f]+)\|([^|\]\n]*)[^\]\n]*\]\]\n?/g, id = m => m[1] === 'gf' ? 'gf|' + m[3] : m[1] + m[2], want = new Set([...emit.matchAll(M)].map(id)), old = [...out.matchAll(M)].filter(m => want.has(id(m))); if (!old.length) return { cut: 0, t: emit, out: out + emit }; let rest = '', p = old[0].index; for (const m of old) { rest += out.slice(p, m.index); p = m.index + m[0].length; } const t = rest + out.slice(p) + emit; return { cut: out.length - old[0].index, t, out: out.slice(0, old[0].index) + t }; }
export const madeMarker = (id, name, thumb = '') => `\n\n[[gf:${id}|${String(name).replace(/[\]|[\n]/g, ' ').slice(0, 110)}|${thumb}]]\n`;

/** ของที่เครื่องมือชุดนี้ใช้ในแชต · files() = ไฟล์ที่แนบทั้งแชต { ชื่อ: ข้อความ } · put = เก็บภาพของแชต (putImage) · fix = false เมื่อห้ามเขียนอะไร */
export function officeCtx(env, u, cid, { files = async () => ({}), put, pic, temp = false, said, made = new Map(), page = null } = {}) {
  let got; const att = () => got ||= Promise.resolve(files()).then(f => f || {}).catch(() => ({})), own = async ref => { const m = /^\s*(?:file_id\s*=?\s*)?#?(\d{1,12})(?:\s*(?:@|v\.?)\s*(\d{1,4}))?\s*$/i.exec(String(ref ?? '')), f = m && await getFile(env, u, +m[1]); if (!f || !m[2] || +m[2] === f.ver) return f || null; const v = await env.DB.prepare('SELECT ver,data FROM user_file_versions WHERE file_id=? AND ver=?').bind(f.id, +m[2]).first(); return v ? { ...f, ...v, name: `${f.name} v${v.ver}` } : null; };
  return {
    /** หน้าเว็บของแดชบอร์ด: { spec: id } = คำสั่งที่ใช้ทำหน้านั้น · { key, id, title, html } = เก็บเป็น Artifact · ทำงานเดิมซ้ำในคำตอบเดียวกัน = เวอร์ชันใหม่ของหน้าเดิม · แพลนที่ไม่มี Artifact หรือแชตชั่วคราว = ไม่มี */
    art: page && !temp ? async ({ key, ...a }) => { if (a.spec) return page(a); const r = await page({ ...a, id: a.id || made.get('page:' + key) || 0 }); if (r?.ok) made.set('page:' + key, r.id); return r; } : null,
    temp, once: k => !made.has('~' + k) && !!made.set('~' + k, 1), said: said && (async () => said() + '\n' + Object.entries(await att()).map(([n, t]) => n + '\n' + t).join('\n').slice(0, 400000)), accountFile: async (ref, kind) => { let f = await own(ref); if (!f && ref != null && !/^\s*\d+\s*$/.test(String(ref))) f = await env.DB.prepare('SELECT * FROM user_files WHERE user_id=? AND name=? ORDER BY updated_at DESC LIMIT 1').bind(u.id, String(ref).trim().slice(0, 100)).first(); return f && (!kind || f.kind === kind) ? f : null; },
    saveFile: async (f, data, note) => { const ver = await saveVer(env, f, data, note); return { ver, emit: ufMarker(f.id, ver, f.name) }; },
    /** again = กุญแจของงานเดียวกัน: ทำซ้ำในคำตอบเดียวกัน (ครั้งแรกลืมเงื่อนไข) = เวอร์ชันใหม่ของไฟล์เดิม ไม่เหลือไฟล์ผิดค้างในแชต */
    newFile: async (name, content, { again } = {}) => {
      const text = typeof content === 'string' ? content : JSON.stringify(content), f = again && made.has(again) ? await getFile(env, u, made.get(again)) : null;
      if (f && f.kind === kindOf(name)) { const ver = await saveVer(env, f, f.kind === 'sheet' ? parseSheetContent(text) : { md: text }, 'made again'); return { id: f.id, ver, ok: true, emit: ufMarker(f.id, ver, f.name), result: `The file from before in this answer now holds this version instead: file_id=${f.id} "${f.name}" v${ver}. There is one file, not two.` }; }
      const r = await createAccountFile(env, u, cid, name, text); if (again) made.set(again, r.id); return r;
    },
    docNames: async () => Object.keys(await att()),
    docText: async ref => {
      const f = await own(ref); if (f) { const d = JSON.parse(f.data); return { name: f.name, text: f.kind === 'sheet' ? sheetText(d) : String(d.md || ''), pdf: false }; }
      const A = await att(), n = nameLike(Object.keys(A), String(ref ?? '').replace(/^\s*file_id\s*=.*$/, '')); if (n) { const text = String(A[n]).replace(HEAD, ''); return { name: n, text, pdf: /^\s*--- หน้า \d+ ---/.test(text) }; }
      const r = await env.DB.prepare('SELECT * FROM user_files WHERE user_id=? AND name=? ORDER BY updated_at DESC LIMIT 1').bind(u.id, String(ref ?? '').trim().slice(0, 100)).first(); return r ? { name: r.name, text: r.kind === 'sheet' ? sheetText(JSON.parse(r.data)) : String(JSON.parse(r.data).md || ''), pdf: false } : null;
    },
    /** ไฟล์ต้นฉบับจากเลข form_id หรือชื่อ: ที่แนบมา ที่ส่งตามมาทีหลัง (/api/orig พร้อมเลขแชต) และไฟล์ที่ Kyber ทำให้ในแชตนี้ → { key, id, ext, name, size } ยังไม่โหลดเนื้อไฟล์ */
    origRef: async (ref, types = ['pdf', 'docx']) => {
      if (!env.SLIPS) return null; const A = await att(), ends = new RegExp(`\\.(${types.join('|')})$`, 'i'), at = (id, ext) => `orig/${u.id}/${id}.${ext}`, all = []; for (const [name, t] of Object.entries(A)) { const m = ORIG_REF.exec(HEAD.exec(String(t))?.[0] || ''); if (m && types.includes(m[2])) all.push({ name, id: m[0], ext: m[2], key: at(m[1], m[2]) }); else if (!m && cid && ends.test(name)) { const q = ORIG_REF.exec(await recall(env, u.id, 'orig', `${cid}:${name}`).catch(() => '') || ''); if (q && types.includes(q[2])) all.push({ name, id: q[0], ext: q[2], key: at(q[1], q[2]) }); } }
      const mine = [...made].filter(([k]) => k.startsWith('gf:')).map(([k, id]) => [k.slice(3), id]); if (cid) for (const r of (await env.DB.prepare("SELECT content FROM messages WHERE chat_id=? AND role='assistant' AND instr(content,'[[gf:')>0 ORDER BY id DESC LIMIT 20").bind(cid).all().catch(() => ({ results: [] }))).results) for (const m of [...r.content.matchAll(/\[\[gf:([0-9a-f]{16})\|([^|\]\n]{1,120})\|/g)].reverse()) if (!mine.some(x => x[0] === m[2])) mine.push([m[2], m[1]]);
      const done = mine.filter(x => ends.test(x[0])).map(([name, id]) => ({ name, id: `${id}.${ends.exec(name)[1].toLowerCase()}`, ext: ends.exec(name)[1].toLowerCase(), key: `zip/${u.id}/${id}.zip` })), m = ORIG_REF.exec(String(ref || '')), pool = [...done, ...all], names = pool.map(q => q.name);
      const f = (m && types.includes(m[2]) && (pool.find(q => q.id === m[0]) || { name: `form.${m[2]}`, id: m[0], ext: m[2], key: at(m[1], m[2]) })) || pool.find(q => q.name === nameLike(names, ref)) || (all.length === 1 && !done.length ? all[0] : null); if (!f) return null;
      const h = env.SLIPS.head ? await env.SLIPS.head(f.key) : await env.SLIPS.get(f.key); return h ? { ...f, size: h.size || 0 } : { gone: true, name: f.name };
    },
    /** เหมือนกันแต่โหลดเนื้อไฟล์มาด้วย (base64) · ไฟล์ใหญ่เกินที่ Worker ถือไหวบอก big */
    async origFile(ref, types, most = ORIG_MAX) { const f = await this.origRef(ref, types); if (!f || f.gone) return f; if (f.size > (f.ext === 'pptx' ? DECK_MAX : f.ext === 'docx' ? most : ORIG_MAX)) return { ...f, big: true }; const o = await env.SLIPS.get(f.key); return { ...f, b64: b64of(o.arrayBuffer ? await o.arrayBuffer() : await new Response(o.body).arrayBuffer()) }; },
    /** ให้เบราว์เซอร์บนเซิร์ฟเวอร์หยิบไฟล์และส่งผลกลับเอง (handoff.js) */
    handoff: !env.SLIPS ? undefined : keys => openHandoff(env, u.id, keys),
    keptFile: async (id, name, { thumb } = {}) => { const pic = thumb && put ? await put(env, u.id, 'image/jpeg', thumb).catch(() => '') : ''; made.set('gf:' + name, id); return { id, emit: madeMarker(id, name, pic) }; },
    /** รูปในคลังของผู้ใช้เอง (/api/img/<เลขผู้ใช้>/<ชื่อ>.<ชนิด>) → data URL */
    picture: async url => { const m = /^\/api\/img\/(\d+)\/([\w-]+)\.(png|jpg)$/.exec(url || ''); return m && +m[1] === u.id && pic ? pic(env, u.id, m[2], m[3]) : null; },
    recall: (kind, key) => recall(env, u.id, kind, key), remember: (kind, key, v) => remember(env, u.id, kind, key, v),
    /** ไฟล์ที่ทำเสร็จ: เก็บใน R2 แล้วขึ้นเป็นการ์ดในคำตอบ (โหลดได้เฉพาะเจ้าของ ผ่าน /api/zipref/<id>/raw) */
    keepFile: !env.SLIPS ? undefined : async (name, b64, { thumb } = {}) => {
      const id = rand(8); await env.SLIPS.put(`zip/${u.id}/${id}.zip`, typeof b64 === 'string' ? unb64(b64) : b64, { httpMetadata: { contentType: 'application/octet-stream' } }); await env.SLIPS.put(`zip/${u.id}/${id}.json`, '{}', { httpMetadata: { contentType: 'application/json' } });
      const pic = thumb && put ? await put(env, u.id, 'image/jpeg', thumb).catch(() => '') : ''; made.set('gf:' + name, id); return { id, emit: madeMarker(id, name, pic) };
    },
  };
}
