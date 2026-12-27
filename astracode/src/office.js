// เครื่องมืองานเอกสาร งานขาย เงิน กฎหมาย เรียน และตารางเวร ในแชต · นิยามรวมอยู่ที่นี่ devtools.js เอาไปรวมกับเครื่องมืออื่น
// เสนอเฉพาะเมื่อบทสนทนาเข้าเรื่อง (fitOffice) · ตัวเลขและการตรวจทำด้วยโค้ดทั้งหมด AI มีหน้าที่อ่านคำขอกับเล่าผล
// officeCtx = ของที่เครื่องมือเหล่านี้ใช้: ไฟล์ในบัญชี ไฟล์แนบ ไฟล์ที่ทำให้ (R2) และข้อมูลที่จำไว้ต่อคน (ตาราง work_data)
import { rand, schemaOnce } from './core.js';
import { compareTool } from './doccompare.js';
import { createAccountFile, getFile, saveVer, sheetText, ufMarker } from './files.js';
import { fillForm } from './formfill.js';
import { makeSchedule } from './rota.js';
import { checkSheet } from './sheetcheck.js';
import { makeBill } from './thaibill.js';
import { thaiLaw } from './thailaw.js';
import { thaiMoney } from './thaimoney.js';

const S = d => ({ type: 'string', description: d }), N = d => ({ type: 'number', description: d }), O = d => ({ type: 'object', description: d }), L = (items, d) => ({ type: 'array', items, description: d });
const def = (name, description, properties, required = []) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });
const SIDE = d => ({ type: 'object', description: d, properties: Object.fromEntries(['name', 'address', 'tax_id', 'branch', 'phone', 'email'].map(k => [k, { type: 'string' }])) });

export const OFFICE_TOOLS = {
  check_sheet: def('check_sheet', 'Check a spreadsheet of the user cell by cell with code: wrong or inconsistent formulas, totals that miss rows, numbers stored as text, duplicates, odd values. The cells are marked in the file. Use it when they ask to check a file or say its numbers are wrong.', { file_id: { type: 'integer' }, sheet: S('Only this sheet') }, ['file_id']),
  compare_docs: def('compare_docs', 'Compare two versions of a document with code: clauses added, removed, moved or changed, and every changed number, with page. Use it instead of comparing by eye.', { old: S('Earlier version: file name in this chat, or file_id ("12@2" = version 2)'), new: S('Later version, given the same way') }, ['old', 'new']),
  fill_form: def('fill_form', 'Fill in a PDF or Word form the user attached and get the finished file. First call it with the form alone: you get its blanks, numbered, and a picture. Then call it with values. Ask the user only for what is missing; never make up a value.', { form: S('form_id from the message, or the file name'), values: O('{"1":"text","5":"x"} by blank number; "x" ticks a box'), put: L({ type: 'object', properties: { page: { type: 'integer' }, x: N('% from the left'), y: N('% from the top, of the text line'), text: { type: 'string' }, size: N('pt') }, required: ['x', 'y', 'text'] }, 'Text at a place where no blank was found') }, ['form']),
  make_bill: def('make_bill', 'Make a Thai quotation, invoice, receipt, tax invoice or delivery note as a PDF. Code computes the sums, VAT, withholding tax and the amount in Thai words, numbers the document and draws the PromptPay QR. The seller is remembered for next time, so leave out what was given before.', {
    kind: { type: 'string', enum: ['quotation', 'invoice', 'receipt', 'tax_invoice', 'receipt_tax', 'delivery'] }, seller: { ...SIDE('Who issues it'), properties: { ...SIDE('').properties, bank: S('Bank account line'), promptpay: S('PromptPay number for the QR') } }, buyer: SIDE('The customer'),
    items: L({ type: 'object', properties: { name: { type: 'string' }, note: { type: 'string' }, qty: { type: 'number' }, unit: { type: 'string' }, price: N('per unit'), discount: S('baht or "10%"') }, required: ['name', 'price'] }, 'Lines'),
    vat: { type: 'string', enum: ['none', 'add', 'included'], description: 'add = on top of the prices' }, wht: N('Withholding tax %, e.g. 3'), discount: S('Whole bill, baht or "10%"'), shipping: { type: 'number' }, date: S('YYYY-MM-DD, default today'), due: S('YYYY-MM-DD'), due_days: { type: 'number' }, number: S('Leave out to number it by itself'), ref: S('Reference document'), notes: S('Terms'), copy: S('e.g. สำเนา'), color: S('#rrggbb') }, ['kind', 'items']),
  thai_money: def('thai_money', 'Compute Thai personal income tax, a home loan or a car loan exactly, with each step, the rates used and their source. Use it for every such figure; never work it out yourself.', { kind: { type: 'string', enum: ['tax', 'home_loan', 'car_loan'] }, data: O('tax: {"year":2569,"income":[{"type":"salary","monthly":50000,"bonus":0}],"deductions":{"children":1,"life_insurance":20000},"withholding":0,"age":40}, income types salary, freelance, royalty, interest_dividend, rent_house, rent_land, doctor, profession, contractor, business (yearly amount in "amount"). home_loan: {"amount":3000000,"years":30,"rate":[{"years":3,"rate":2.9},{"rate":5.5}],"extra":2000,"lump":0,"lump_month":12,"income":60000,"excel":true}. car_loan: {"price":700000,"down_pct":20,"months":60,"flat_rate":2.8,"vehicle":"new car","close_after":24}') }, ['kind', 'data']),
  thai_law: def('thai_law', 'Read the real text of Thai law: a section by number, or a search by words of the law, with the official link and later amendments. Use it before you state what Thai law says; quote it exactly, and say so when nothing is found.', { law: S('Name, e.g. "ประมวลกฎหมายแพ่งและพาณิชย์", "คุ้มครองแรงงาน"'), section: S('One or several numbers, e.g. "118" or "386, 387"'), find: S('Words that stand in the law, in formal Thai, e.g. "เลิกจ้าง ค่าชดเชย"') }),
  make_schedule: def('make_schedule', 'Find a staff rota or a school timetable that meets every condition, checked by code, saved as an Excel file; when there is none it says which conditions clash. Use it instead of arranging by hand.', { title: S('Name of the file'), data: O('Rota: {"days":{"start":"2026-06-01","count":30},"shifts":[{"name":"เช้า","start":"08:00","end":"16:00","need":2}],"people":["Ann",{"name":"Bo","off":["Sun","2026-06-05"],"skills":["RN"],"only":[],"max":20}],"rules":{"min_rest_hours":8,"max_days_in_a_row":6,"max_nights_in_a_row":3,"max_shifts_a_week":6,"max_hours_a_week":48,"not_together":[["Ann","Bo"]],"not_after":[["ดึก","เช้า"]]},"fixed":[]}; need may be {"default":2,"weekend":3}. Timetable: {"days":["Mon","Tue"],"periods":8,"breaks":[4],"lessons":[{"class":"ม.1/1","subject":"คณิต","teacher":"ครูเอ","per_week":4,"double":false,"room":""}],"teachers":{"ครูเอ":{"off":["Fri"],"max_a_day":5}},"fixed":[]}') }, ['data']),
};
export const OFFICE_NAMES = Object.keys(OFFICE_TOOLS);
export const OFFICE_RUN = { check_sheet: checkSheet, compare_docs: compareTool, fill_form: fillForm, make_bill: makeBill, thai_money: (a, ctx) => thaiMoney(a, ctx, ctx.newFile), thai_law: thaiLaw, make_schedule: makeSchedule };
export const OFFICE_NEEDS = { fill_form: 'BROWSER', make_bill: 'BROWSER', thai_law: 'ASSETS' };
/** ไม่ได้อ่านของจากข้างนอก: ทำงานกับไฟล์และข้อมูลของผู้ใช้เอง หรือคลังที่อยู่กับเรา */
export const OFFICE_OWN = new Set(OFFICE_NAMES);

// ---------- เสนอเมื่อไหร่ ----------
const FILES = /\[\[file:[^\]\n]+\]\]/g, SHEET = /\.(?:xlsx?|xlsm|ods|csv)\b|\bexcel\b|spreadsheet|google sheets?|เอ็?กเซล|สเปรดชีต|ชีต/i, CHECK = /ตรวจ|เช็[กค]|ผิด|เพี้ยน|ไม่ตรง|ซ้ำ|สูตร|รีวิว|\b(?:check|audit|verify|review|wrong|errors?|mistakes?|formulas?|duplicates?|reconcile)\b/i,
  DIFF = /เทียบ|ต่าง(?:กัน|จาก|ยังไง)|เปลี่ยน(?:ไป|อะไร|ตรงไหน)|ฉบับ(?:เก่า|ใหม่|เดิม|แก้|ก่อน)|\b(?:compare|diff(?:erence)?s?|redline|changed|versions?)\b/i, FORM = /form_id=|แบบฟอร์ม|ฟอร์ม|กรอก|\b(?:fill (?:in|out|up)|form)\b/i,
  BILL = /ใบเสนอราคา|ใบแจ้งหนี้|ใบวางบิล|ใบเสร็จ|ใบกำกับ|ใบส่งของ|ออกบิล|\b(?:quotations?|invoices?|receipts?|billing)\b/i, MONEY = /ภาษี|ลดหย่อน|สรรพากร|ผ่อน|เงินกู้|กู้(?:บ้าน|ซื้อ|เงิน|รถ)|สินเชื่อ|ดอกเบี้ย|ไฟแนนซ์|เช่าซื้อ|\b(?:income tax|tax(?:es)?|mortgage|home loan|car loan|hire purchase|instal?lments?|refinance)\b/i,
  LAW = /กฎหมาย|มาตรา|พ\.?\s?ร\.?\s?บ|พระราชบัญญัติ|ประมวล|ฟ้อง|คดี|ทนาย|ความผิด|โทษ(?:จำ|ปรับ|ตาม)|ผิดสัญญา|บอกเลิกสัญญา|เลิกจ้าง|ค่าชดเชย|มรดก|พินัยกรรม|หย่า|สินสมรส|ละเมิด|หมิ่นประมาท|ลิขสิทธิ์|ทวงหนี้|มัดจำ|pdpa|\b(?:thai law|legal(?:ly)?|lawsuit|sue|statute|severance|labou?r law|civil code|penal code)\b/i,
  ROTA = /เวร|เข้ากะ|จัดกะ|กะ(?:เช้า|บ่าย|ดึก|กลางคืน|ทำงาน)|ตาราง(?:สอน|เรียน|งาน|กะ|พนักงาน|สอบ)|จัดตาราง|\b(?:rota|rosters?|shifts?|timetables?|staff schedule)\b/i;
/** เครื่องมือที่เข้ากับบทสนทนานี้ · asked = ข้อความของผู้ใช้ทั้งหมด · all = ทั้งบทสนทนา (ยาวขึ้นอย่างเดียว เสนอแล้วไม่หายกลางแชต) */
export function fitOffice({ asked, all }) {
  const files = (all.match(FILES) || []).length, made = /\[\[uf:|file_id=/.test(all);
  return [...((SHEET.test(asked) || /\.xlsx?\|?/i.test(all) && made) && CHECK.test(asked) ? ['check_sheet'] : []), ...((files > 1 || made) && DIFF.test(asked) ? ['compare_docs'] : []), ...(/form_id=/.test(all) || files && FORM.test(asked) ? ['fill_form'] : []), ...(BILL.test(asked) ? ['make_bill'] : []), ...(MONEY.test(asked) ? ['thai_money'] : []), ...(LAW.test(asked) ? ['thai_law'] : []), ...(ROTA.test(asked) ? ['make_schedule'] : [])];
}
/** งานของ OpenDex: ไม่มีไฟล์ในบัญชีและไม่มีการ์ดดาวน์โหลด ใช้ได้เฉพาะตัวที่ตอบเป็นข้อความ */
export const DEX_OFFICE = ['compare_docs', 'thai_money', 'thai_law', 'make_schedule'];
export const fitDexOffice = (say, files) => { const f = fitOffice({ asked: say, all: files.map(n => `[[file:${n}]]`).join('\n') + '\n' + say }); return DEX_OFFICE.filter(n => f.includes(n)); };

// ---------- จำต่อคน ----------
const SQL = 'CREATE TABLE IF NOT EXISTS work_data (user_id INTEGER NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, kind, key))', DATA_MAX = 600e3;
export const ensureWork = env => schemaOnce(env, 'work', SQL, () => env.DB.prepare(SQL).run());
export async function recall(env, uid, kind, key) { await ensureWork(env); const r = await env.DB.prepare('SELECT data FROM work_data WHERE user_id=? AND kind=? AND key=?').bind(uid, kind, String(key).slice(0, 120)).first(); try { return r ? JSON.parse(r.data) : null; } catch { return null; } }
export async function remember(env, uid, kind, key, value) {
  await ensureWork(env); const s = JSON.stringify(value); if (s.length > DATA_MAX) throw new Error('too much to remember for one subject');
  await env.DB.prepare('INSERT INTO work_data (user_id,kind,key,data,updated_at) VALUES (?1,?2,?3,?4,?5) ON CONFLICT(user_id,kind,key) DO UPDATE SET data=?4, updated_at=?5').bind(uid, kind, String(key).slice(0, 120), s, Date.now()).run();
}

// ---------- ไฟล์ต้นฉบับที่แนบมา (แบบฟอร์ม สไลด์) เก็บ 30 วัน ----------
export const ORIG_MAX = 6e6, ORIG_DAYS = 30, ORIG_TYPE = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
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
export const madeMarker = (id, name, thumb = '') => `\n\n[[gf:${id}|${String(name).replace(/[\]|[\n]/g, ' ').slice(0, 110)}|${thumb}]]\n`;

/** ของที่เครื่องมือชุดนี้ใช้ในแชต · files() = ไฟล์ที่แนบทั้งแชต { ชื่อ: ข้อความ } · put = เก็บภาพของแชต (putImage) · fix = false เมื่อห้ามเขียนอะไร */
export function officeCtx(env, u, cid, { files = async () => ({}), put } = {}) {
  let got; const att = () => got ||= Promise.resolve(files()).then(f => f || {}).catch(() => ({})), own = async ref => { const m = /^\s*(?:file_id\s*=?\s*)?#?(\d{1,12})(?:\s*(?:@|v\.?)\s*(\d{1,4}))?\s*$/i.exec(String(ref ?? '')), f = m && await getFile(env, u, +m[1]); if (!f || !m[2] || +m[2] === f.ver) return f || null; const v = await env.DB.prepare('SELECT ver,data FROM user_file_versions WHERE file_id=? AND ver=?').bind(f.id, +m[2]).first(); return v ? { ...f, ...v, name: `${f.name} v${v.ver}` } : null; };
  return {
    accountFile: async (ref, kind) => { let f = await own(ref); if (!f && ref != null && !/^\s*\d+\s*$/.test(String(ref))) f = await env.DB.prepare('SELECT * FROM user_files WHERE user_id=? AND name=? ORDER BY updated_at DESC LIMIT 1').bind(u.id, String(ref).trim().slice(0, 100)).first(); return f && (!kind || f.kind === kind) ? f : null; },
    saveFile: async (f, data, note) => { const ver = await saveVer(env, f, data, note); return { ver, emit: ufMarker(f.id, ver, f.name) }; },
    newFile: (name, content) => createAccountFile(env, u, cid, name, typeof content === 'string' ? content : JSON.stringify(content)),
    docNames: async () => Object.keys(await att()),
    docText: async ref => {
      const f = await own(ref); if (f) { const d = JSON.parse(f.data); return { name: f.name, text: f.kind === 'sheet' ? sheetText(d) : String(d.md || ''), pdf: false }; }
      const A = await att(), n = nameLike(Object.keys(A), String(ref ?? '').replace(/^\s*file_id\s*=.*$/, '')); if (n) { const text = String(A[n]).replace(HEAD, ''); return { name: n, text, pdf: /^\s*--- หน้า \d+ ---/.test(text) }; }
      const r = await env.DB.prepare('SELECT * FROM user_files WHERE user_id=? AND name=? ORDER BY updated_at DESC LIMIT 1').bind(u.id, String(ref ?? '').trim().slice(0, 100)).first(); return r ? { name: r.name, text: r.kind === 'sheet' ? sheetText(JSON.parse(r.data)) : String(JSON.parse(r.data).md || ''), pdf: false } : null;
    },
    /** ไฟล์ต้นฉบับจากเลข form_id หรือชื่อไฟล์ที่แนบ */
    origFile: async (ref, types = ['pdf', 'docx']) => {
      const A = await att(), all = Object.entries(A).map(([name, t]) => [name, ORIG_REF.exec(HEAD.exec(String(t))?.[0] || '')]).filter(x => x[1] && types.includes(x[1][2])), m = ORIG_REF.exec(String(ref || '')) || all.find(x => x[0] === nameLike(all.map(q => q[0]), ref))?.[1] || (all.length === 1 ? all[0][1] : null); if (!m || !types.includes(m[2]) || !env.SLIPS) return null;
      const o = await env.SLIPS.get(`orig/${u.id}/${m[1]}.${m[2]}`); return o ? { id: m[0], ext: m[2], name: all.find(x => x[1][1] === m[1])?.[0] || `form.${m[2]}`, b64: b64of(o.arrayBuffer ? await o.arrayBuffer() : await new Response(o.body).arrayBuffer()) } : { gone: true, name: all.find(x => x[1][1] === m[1])?.[0] || '' };
    },
    recall: (kind, key) => recall(env, u.id, kind, key), remember: (kind, key, v) => remember(env, u.id, kind, key, v),
    /** ไฟล์ที่ทำเสร็จ: เก็บใน R2 แล้วขึ้นเป็นการ์ดในคำตอบ (โหลดได้เฉพาะเจ้าของ ผ่าน /api/zipref/<id>/raw) */
    keepFile: !env.SLIPS ? undefined : async (name, b64, { thumb } = {}) => {
      const id = rand(8); await env.SLIPS.put(`zip/${u.id}/${id}.zip`, unb64(b64), { httpMetadata: { contentType: 'application/octet-stream' } }); await env.SLIPS.put(`zip/${u.id}/${id}.json`, '{}', { httpMetadata: { contentType: 'application/json' } });
      const pic = thumb && put ? await put(env, u.id, 'image/jpeg', thumb).catch(() => '') : ''; return { id, emit: madeMarker(id, name, pic) };
    },
  };
}
