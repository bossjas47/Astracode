// เครื่องมืองานเอกสารและสำนักงาน (office.js): ตรวจ Excel, เทียบเอกสาร, แบบฟอร์ม, ใบเสนอราคา, ภาษีและเงินกู้, กฎหมาย, ติวสอบ, ตารางเวร
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { loadWorker, makeEnv } from './helpers.mjs';
await loadWorker(); // ลำดับโหลดเหมือนของจริง (ไฟล์ใน src อ้างกันเป็นวง)
const { DEX_OFFICE, OFFICE_NAMES, OFFICE_TOOLS, fitDexOffice, fitOffice, officeCtx, recall } = await import('../src/office.js');
const { runDevTool } = await import('../src/devtools.js');
const { stripMarkers } = await import('../src/codetools.js');
const { bahtText, billHtml, billTotals, taxIdOk } = await import('../src/thaibill.js');
const { bracketTax } = await import('../src/thaimoney.js');
const { promptpay, qrMatrix } = await import('../src/qr.js');
const { bare, findQuote, indexDoc, mark, pick, takeQuestion } = await import('../src/quiz.js');

const R2 = () => { const m = new Map(), b = { m, put: async (k, v) => { m.set(k, v); }, delete: async k => { for (const x of [].concat(k)) m.delete(x); }, list: async ({ prefix = '' } = {}) => ({ objects: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key, uploaded: new Date(0) })), truncated: false }), get: async k => { if (!m.has(k)) return null; const v = m.get(k), buf = typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v.buffer || v); return { body: new Blob([buf]).stream(), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), json: async () => JSON.parse(new TextDecoder().decode(buf)), text: async () => new TextDecoder().decode(buf) }; } }; return b; };
const LAW = { fetch: async r => { try { return new Response(readFileSync(new URL('../public' + new URL(r.url).pathname, import.meta.url))); } catch { return new Response('', { status: 404 }); } } };
const setup = async (files = {}, extra = {}) => { const t = await makeEnv({ SLIPS: R2(), ASSETS: LAW, ...extra }), u = await t.user(), kit = officeCtx(t.env, u, null, { files: async () => files }); return { t, u, kit, run: (n, a, o = {}) => runDevTool(n, a, { env: t.env, uid: u.id, who: 'u' + u.id, paid: true, sees: true, files: new Map(), ...kit, ...o }) }; };

test('check_sheet: finds the planted mistakes with cell and fix, marks them in the file, leaves good cells alone', async () => {
  const { t, u, run } = await setup(), P = [['A', 3, 120], ['B', 2, 450], ['C', 10, 35], ['D', 1, 990], ['E', 4, 250], ['F', 6, 80], ['G', 2, 1500], ['H', 5, 60]], rows = [['ลำดับ', 'เลขที่บิล', 'สินค้า', 'จำนวน', 'ราคา', 'รวมเงิน']];
  P.forEach(([n, q, p], i) => rows.push([i + 1, 'IV-' + (100 + i), n, q, p, `=D${i + 2}*E${i + 2}`])); rows[4][5] = 900; rows[6][4] = '80 '; rows[8][1] = 'IV-103'; rows.push(['รวม', '', '', '', '', '=SUM(F2:F8)']);
  const f = (await t.json('/api/files', { method: 'POST', cookie: u.cookie, body: { name: 'บิล.xlsx', kind: 'sheet', data: { sheets: [{ name: 'บิล', rows }] } } })).data; assert.ok(f.id, JSON.stringify(f));
  const r = await run('check_sheet', { file_id: f.id }); assert.ok(r.ok, r.result); for (const c of ['F5', 'E7', 'F10', 'B9']) assert.match(r.result, new RegExp(`\\b${c}\\b`)); assert.match(r.result, /=SUM\(F2:F9\)/); assert.match(r.emit, /^\s*\[\[uf:/); assert.ok(r.step.bad >= 3);
  const d = JSON.parse(t.DB.raw.prepare('SELECT data FROM user_files WHERE id=?').get(f.id).data).sheets[0]; assert.equal(d.rows[4][5], 900); assert.ok(Object.keys(d.marks).length >= 4); assert.equal(Object.keys(d.marks).some(k => /F3|E3|D4/.test(k)), false);
  const v = await t.user(); assert.equal((await runDevTool('check_sheet', { file_id: f.id }, { env: t.env, uid: v.id, who: 'x', ...officeCtx(t.env, v, null, {}) })).ok, false); // ไฟล์ของคนอื่นเปิดไม่ได้
});
test('compare_docs: added, removed, changed numbers and renumbered clauses, with the page of the PDF', async () => {
  const A = `--- หน้า 1 ---\nสัญญาเช่าอาคารพาณิชย์\nข้อ 1 ผู้ให้เช่าตกลงให้เช่าอาคารเลขที่ 99/1 ถนนตัวอย่าง มีกำหนดเวลา 3 ปี\nข้อ 2 ผู้เช่าตกลงชำระค่าเช่าเดือนละ 25,000 บาท ภายในวันที่ 5 ของทุกเดือน\n--- หน้า 2 ---\nข้อ 3 ห้ามผู้เช่าดัดแปลงอาคารโดยไม่ได้รับความยินยอมเป็นหนังสือ\nข้อ 4 ผู้เช่าเป็นผู้ชำระภาษีที่ดินและสิ่งปลูกสร้าง`;
  const B = `สัญญาเช่าอาคารพาณิชย์\n\nข้อ ๑ ผู้ให้เช่าตกลงให้เช่าอาคารเลขที่ 99/1 ถนนตัวอย่าง มีกำหนดเวลา 3 ปี\n\nข้อ 2 ผู้เช่าตกลงชำระค่าเช่าเดือนละ 28,000 บาท ภายในวันที่ 5 ของทุกเดือน\n\nข้อ 3 หากผู้เช่าเลิกสัญญาก่อนกำหนด ผู้ให้เช่ามีสิทธิริบเงินประกันทั้งหมด\n\nข้อ 4 ห้ามผู้เช่าดัดแปลงอาคารโดยไม่ได้รับความยินยอมเป็นหนังสือ`;
  const { run } = await setup({ 'สัญญาเดิม.pdf': A, 'สัญญาใหม่.docx': B }), r = await run('compare_docs', { old: 'สัญญาเดิม.pdf', new: 'สัญญาใหม่' }); assert.ok(r.ok, r.result);
  assert.match(r.result, /\[old: 25,000\] → \[new: 28,000\]/); assert.match(r.result, /\+ ADDED new "ข้อ 3"/); assert.match(r.result, /- REMOVED old p\.2 "ข้อ 4"/); assert.match(r.result, /old p\.2 "ข้อ 3" → new "ข้อ 4"/); assert.doesNotMatch(r.result, /ADDED[^\n]*ดัดแปลง/);
  assert.equal((await run('compare_docs', { old: 'สัญญาเดิม.pdf', new: 'ไม่มีไฟล์นี้' })).ok, false);
});
test('make_bill: Thai words for amounts, VAT inside or on top, withholding, tax id check, a QR that carries the amount, seller remembered', async () => {
  for (const [n, s] of [[0, 'ศูนย์บาทถ้วน'], [11, 'สิบเอ็ดบาทถ้วน'], [21.25, 'ยี่สิบเอ็ดบาทยี่สิบห้าสตางค์'], [101, 'หนึ่งร้อยเอ็ดบาทถ้วน'], [1000001, 'หนึ่งล้านเอ็ดบาทถ้วน'], [0.5, 'ห้าสิบสตางค์']]) assert.equal(bahtText(n), s);
  const items = [{ name: 'ออกแบบ', qty: 1, price: 10000 }, { name: 'ดูแล', qty: 2, price: 500, discount: '10%' }], T = billTotals({ items, vat: 'add', wht: 3 }); assert.deepEqual([T.base, T.vat, T.total, T.wht, T.net], [10900, 763, 11663, 327, 11336]);
  const I = billTotals({ items: [{ name: 'x', qty: 1, price: 107 }], vat: 'included' }); assert.deepEqual([I.base, I.vat, I.total], [100, 7, 107]);
  assert.equal(taxIdOk('0105500000003'), true); assert.equal(taxIdOk('0105500000001'), false); const p = promptpay('0812345678', 1500.5); assert.match(p, /^000201010212.*54071500\.50.*6304[0-9A-F]{4}$/); assert.equal(qrMatrix(p).length % 4, 1); assert.equal(promptpay('12', 5), '');
  const codes = [], BROWSER = { script: async code => { codes.push(code); return new Response(JSON.stringify({ success: true, result: { pdf: btoa('%PDF-1.4'), shots: [btoa('jpg')], pages: 1 } }), { headers: { 'content-type': 'application/json' } }); } };
  const { run } = await setup({}, { BROWSER }), seller = { name: 'บริษัท ตัวอย่างการค้า จำกัด', address: '99/9 ถนนตัวอย่าง', tax_id: '0105500000003', promptpay: '0812345678' }, a = { kind: 'invoice', data: { seller, buyer: { name: 'ลูกค้าทดสอบ' }, items, vat: 'add' } };
  const r = await run('make_bill', a); assert.ok(r.ok, r.result); assert.match(r.emit, /\[\[gf:[0-9a-f]{16}\|[^\]]*\.pdf\|/); assert.match(codes[0], /ตัวอย่างการค้า/); assert.doesNotMatch(billHtml.toString(), /' : ''\}\$\{'/);
  const again = await run('make_bill', { ...a, data: { ...a.data, seller: undefined } }); assert.ok(again.ok, again.result); assert.match(codes.at(-1), /ตัวอย่างการค้า/); // ครั้งหน้าไม่ต้องกรอกข้อมูลร้านซ้ำ
  assert.equal((await run('make_bill', { kind: 'tax_invoice', data: { seller: { ...seller, tax_id: '0105500000001' }, buyer: { name: 'x' }, items, vat: 'add' } })).ok, false);
});
test('thai_money: tax, home loan and car loan worked out by code, with the steps', async () => {
  assert.equal(bracketTax(454500).tax, 22950); const { run } = await setup();
  let r = await run('thai_money', { kind: 'tax', income: [{ type: 'business', amount: 3000000 }] }); assert.ok(r.ok, r.result); assert.match(r.result, /TAX FOR THE YEAR: 150,000 baht/); assert.match(r.result, /registration for VAT/); assert.match(r.sources[0].url, /rd\.go\.th/);
  r = await run('thai_money', { kind: 'home_loan', amount: 1000000, years: 10, rate: 6 }); assert.match(r.result, /Monthly payment: 11,200 \(/); // สูตรมาตรฐานได้ 11,102.05 ธนาคารปัดขึ้นหลักร้อย
  r = await run('thai_money', { kind: 'car_loan', price: 800000, down_pct: 20, months: 60, flat_rate: 2.79, vat: true, close_after: 24 }); assert.match(r.result, /effective rate 5\.26%/); assert.match(r.sources[0].url, /ratchakitcha\.soc\.go\.th/);
  assert.equal((await run('thai_money', { kind: 'tax' })).ok, false);
});
test('thai_law: the real text of a section, the right section first when searched, and a plain "not found"', async () => {
  const { run } = await setup(), top = r => [...r.result.matchAll(/^## ([^\n]+)/gm)].map(m => m[1]);
  let r = await run('thai_law', { law: 'พรบ.คุ้มครองแรงงาน', section: '118' }); assert.match(r.result, /ค่าชดเชย/); assert.match(r.result, /https:\/\/searchlaw\.ocs\.go\.th\//); assert.equal(r.n, 1);
  r = await run('thai_law', { law: 'ป.พ.พ.', section: '9999' }); assert.match(r.result, /NOT IN THIS LAW: มาตรา 9999/); r = await run('thai_law', { law: 'พ.ร.บ.การขนส่งทางราง 2568' }); assert.match(top(r)[0], /การขนส่งทางราง พ\.ศ\. 2568/);
  for (const [find, sec] of [['เลิกจ้าง ค่าชดเชย', 'คุ้มครองแรงงาน พ.ศ. 2541, มาตรา 118'], ['ขับรถ เมาสุรา', 'จราจรทางบก พ.ศ. 2522, มาตรา 43'], ['มัดจำ ริบ', 'แพ่งและพาณิชย์, มาตรา 378'], ['หมิ่นประมาท ใส่ความ', 'อาญา, มาตรา 326']]) assert.ok(top(await run('thai_law', { find })).slice(0, 3).some(x => x.includes(sec)), find + ' → ' + sec);
  r = await run('thai_law', { law: 'พ.ร.บ.แมวบินได้' }); assert.equal(r.ok, false); assert.match(r.result, /Do not answer from memory/);
});
test('make_schedule: a rota that keeps every rule, and the reason when it cannot be done', async () => {
  const { run } = await setup(), people = ['ก', 'ข', 'ค', 'ง', 'จ', 'ฉ'].map((name, i) => ({ name, off: i === 0 ? ['Sun'] : [] })), shifts = [{ name: 'เช้า', start: '08:00', end: '16:00', need: 2 }, { name: 'บ่าย', start: '16:00', end: '00:00', need: 1 }];
  let r = await run('make_schedule', { days: { start: '2027-01-04', count: 7 }, people, shifts, rules: { max_days_in_a_row: 5, min_rest_hours: 11, not_together: [['ก', 'ข']] } }); assert.ok(r.ok, r.result); assert.equal(r.step?.bad ?? 0, 0); assert.match(r.emit, /\[\[uf:/);
  r = await run('make_schedule', { days: { start: '2027-01-04', count: 7 }, people: people.slice(1, 3), shifts, rules: { max_days_in_a_row: 5 } }); assert.match(r.label, /จัดไม่ได้/); assert.match(r.result, /need|short|people/i);
  r = await run('make_schedule', { days: { start: '2027-01-04', count: 7 }, people, shifts }, { newFile: undefined }); assert.ok(r.ok, r.result); assert.ok(!r.emit); // OpenDex ไม่มีไฟล์ของบัญชี: ได้ตารางเป็นข้อความ
});

const DOC = '--- หน้า 1 ---\nการสังเคราะห์ด้วยแสงเกิดขึ้นที่คลอโรพลาสต์ของเซลล์พืช โดยใช้พลังงานแสงเปลี่ยนน้ำและคาร์บอนไดออกไซด์\n--- หน้า 2 ---\nผลที่ได้คือกลูโคสและแก๊สออกซิเจน ไมโทคอนเดรียทำหน้าที่สลายกลูโคสเพื่อสร้างพลังงาน ATP';
const Q = (i, o = {}) => ({ topic: i % 2 ? 'หายใจระดับเซลล์' : 'สังเคราะห์แสง', q: `คำถามที่ ${i} เกี่ยวกับเซลล์พืช`, choices: ['คลอโรพลาสต์', 'ไรโบโซม', 'นิวเคลียส', 'ถูกทุกข้อ'], answer: 0, why: 'อยู่ในหน้า 1', quote: 'การสังเคราะห์ด้วยแสงเกิดขึ้นที่คลอโรพลาสต์', ...o });
test('quiz: a question must stand on words of the file, wrong keys are refused, the page is found by code', () => {
  const D = [indexDoc({ name: 'ชีว.pdf', text: DOC, pdf: true })], no = new Set(); assert.deepEqual(findQuote(D, 'ผลที่ได้คือกลูโคส และแก๊ส ออกซิเจน'), { file: 'ชีว.pdf', page: 2 }); assert.equal(findQuote(D, 'พืชหายใจทางใบ เสมอ'), null); assert.equal(bare('น้ํา A-1'), bare('น้ำa1'));
  assert.match(takeQuestion(Q(1, { quote: 'ข้อความที่แต่งขึ้นเองทั้งหมด' }), D, no).why, /word for word/); assert.match(takeQuestion(Q(1, { answer: 7 }), D, no).why, /answer/); assert.match(takeQuestion(Q(1, { choices: ['ก', 'ก', 'ข'] }), D, no).why, /same/);
  const x = takeQuestion(Q(1, { answer: 'ไรโบโซม' }), D, no).x; assert.equal(x.a, 1); assert.equal(x.src.page, 1); const B = { q: [] }, now = 1e12; for (let i = 0; i < 9; i++) B.q.push(takeQuestion(Q(i), D, no).x);
  mark(B.q[1], false, now - 9e7); mark(B.q[3], false, now - 9e7); mark(B.q[0], true, now); assert.equal(B.q[0].s.due, now + 864e5); assert.equal(mark(B.q[0], true, now, now + 5 * 864e5).due, now + 3 * 864e5); // ไม่เลยวันสอบ
  const L = pick(B, 5, now); assert.equal(L.length, 5); assert.deepEqual(L.slice(0, 2), [B.q[1], B.q[3]]); assert.equal(L[2].t, 'หายใจระดับเซลล์'); assert.ok(!L.includes(B.q[0])); // ข้อที่ผิดก่อน แล้วข้อใหม่ของเรื่องที่อ่อน
});
test('quiz: the round on the screen is marked by code, hides the answers, goes on from another device, and belongs to its owner', async () => {
  const { t, u, run } = await setup({ 'ชีว.pdf': DOC }); let r = await run('quiz', { do: 'add', subject: 'ชีวะ ม.4', n: 3, exam: '2570-03-01', questions: [Q(0), Q(1), Q(2), Q(3, { quote: 'ไม่มีข้อความนี้ในไฟล์เลยนะ' })] }); assert.ok(r.ok, r.result); assert.match(r.result, /Added 3 of 4/); assert.match(r.result, /Not added:\n4\./);
  const id = /\[\[qz:([0-9a-f]{16})\|ชีวะ ม\.4\|3\]\]/.exec(r.emit)[1], get = (p = '', o = {}) => t.json(`/api/quiz/${id}${p}`, { cookie: u.cookie, ...o }), say = body => get('', { method: 'POST', body }); let d = (await get()).data; assert.equal(d.it.length, 3); assert.equal(JSON.stringify(d).includes('why'), false); assert.ok(d.it.every(x => x.a === undefined && x.c[3] === 'ถูกทุกข้อ'));
  d = (await say({ i: 0, v: d.it[0].c.indexOf('คลอโรพลาสต์') })).data; assert.equal(d.it[0].ok, true); assert.equal(d.it[0].src.page, 1); const wrong = (await say({ i: 1, v: d.it[1].c.indexOf('ไรโบโซม') })).data; assert.equal(wrong.it[1].ok, false); assert.equal(wrong.it[1].c[wrong.it[1].a], 'คลอโรพลาสต์');
  await say({ i: 1, v: wrong.it[1].a }); assert.equal((await get()).data.ok, 1); // ตอบซ้ำไม่เปลี่ยนคะแนน
  d = (await say({ i: 2, v: d.it[2].c.indexOf('คลอโรพลาสต์') })).data; assert.equal(d.left, 0); assert.equal(d.sum.due, 1); const n1 = (await get('/next', { method: 'POST' })).data, n2 = (await get('/next', { method: 'POST' })).data; assert.equal(n1.id, n2.id); assert.equal((await get()).data.nx, n1.id);
  const v = await t.user(); assert.equal((await t.json(`/api/quiz/${id}`, { cookie: v.cookie })).status, 404); assert.match(stripMarkers(r.emit), /quiz card/);
  r = await run('quiz', { do: 'mark', subject: 'ชีวะ ม.4', set: n1.id, answers: { 1: 'ก' } }); assert.match(r.result, /^1\. (?:RIGHT|WRONG)/); r = await run('quiz', { do: 'progress', subject: 'ชีวะ ม.4' }); assert.match(r.result, /3 questions, 3 asked so far/); assert.match(r.result, /Exam: 2027-03-01/);
  r = await run('quiz', { do: 'add', subject: 'อื่น', questions: [Q(0, { choices: undefined, answer: 'คลอโรพลาสต์|chloroplast' })] }); const open = /qz:([0-9a-f]{16})/.exec(r.emit)[1], ans = b => t.json('/api/quiz/' + open, { cookie: u.cookie, method: 'POST', body: b }); d = (await ans({ i: 0, v: 'อยู่ที่ใบ' })).data; assert.equal(d.it[0].ok, undefined); assert.equal(d.it[0].a, 'คลอโรพลาสต์'); d = (await ans({ i: 0, self: true })).data; assert.equal(d.it[0].ok, true);
  assert.equal((await run('quiz', { do: 'ask', subject: 'ชีวะ ม.4' }, { temp: true })).ok, false); await run('quiz', { do: 'delete', subject: 'ชีวะ ม.4' }); assert.equal(await recall(t.env, u.id, 'quiz', 'ชีวะ ม.4'), null);
});

test('forms: the original is kept for its owner only, other files are refused, old ones are cleared, and the filled file is a card', async () => {
  const pdf = new TextEncoder().encode('%PDF-1.7\n' + 'x'.repeat(200)), result = { n: 1, pages: [{ blanks: [{ id: 1, label: 'ชื่อ', w: 80 }] }], pics: [{ page: 1, b64: btoa('jpg') }] }; let out = result; const BROWSER = { script: async () => new Response(JSON.stringify({ success: true, result: out }), { headers: { 'content-type': 'application/json' } }) }, files = {}, { t, u, run } = await setup(files, { BROWSER });
  const up = (buf, c = u.cookie) => t.call('/api/orig', { method: 'POST', cookie: c, rawBody: (() => { const f = new FormData(); f.set('file', new File([buf], 'x.pdf')); return f; })() }).then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) })); const k = await up(pdf); assert.equal(k.status, 200, JSON.stringify(k.d)); assert.match(k.d.id, /^[0-9a-f]{16}\.pdf$/); assert.equal((await up(new TextEncoder().encode('<html>hello there, not a form</html>'))).status, 400); assert.equal((await up(pdf, '')).status, 401);
  files['ใบสมัคร.pdf'] = `[ไฟล์ต้นฉบับ form_id=${k.d.id} · ถ้าผู้ใช้ให้กรอกแบบฟอร์มนี้ ใช้ fill_form]\n--- หน้า 1 ---\nชื่อ ........`; let r = await run('fill_form', { form: k.d.id }); assert.ok(r.ok, r.result); assert.equal(r.n, 1); assert.equal(r.pics.length, 1);
  out = { n: 1, pdf: btoa('%PDF-1.7 filled'), pics: result.pics, left: [[2, 'ลงชื่อ'], [3, 'ที่อยู่']], warn: [] }; r = await run('fill_form', { form: 'ใบสมัคร.pdf', values: { 1: 'สมหญิง ทดสอบ' } }); assert.ok(r.ok, r.result); assert.equal(r.step.left, 1); const id = /\[\[gf:([0-9a-f]{16})\|ใบสมัคร-กรอกแล้ว\.pdf\|/.exec(r.emit)[1];
  const raw = await t.call(`/api/zipref/${id}/raw`, { cookie: u.cookie }); assert.equal(raw.status, 200); assert.match(await raw.text(), /filled/); const v = await t.user(); assert.notEqual((await t.call(`/api/zipref/${id}/raw`, { cookie: v.cookie })).status, 200);
  assert.equal((await runDevTool('fill_form', { form: k.d.id }, { env: t.env, uid: v.id, who: 'v', ...officeCtx(t.env, v, null, {}) })).ok, false); const { cleanOrig } = await import('../src/office.js'); await cleanOrig(t.env); assert.equal([...t.env.SLIPS.m.keys()].some(x => x.startsWith('orig/')), false); assert.match((await run('fill_form', { form: k.d.id })).result, /no longer kept/);
  assert.match(stripMarkers(r.emit), /file made and given to the user: ใบสมัคร-กรอกแล้ว\.pdf/);
});

test('which office tool a chat gets: nothing for ordinary talk, the right one for the job, once given it stays', () => {
  const f = (asked, all = asked) => fitOffice({ asked, all }); for (const s of ['สวัสดี', 'เขียนฟังก์ชันเรียงเลขให้หน่อย', 'แปลข้อความนี้เป็นอังกฤษ', 'ขอสอบถามราคาแพ็กเกจ', 'แก้บั๊กปุ่ม login ให้หน่อย']) assert.deepEqual(f(s), [], s);
  for (const [s, n] of [['ช่วยออกข้อสอบจากไฟล์นี้ 10 ข้อ', 'quiz'], ['ติวสอบชีวะให้หน่อย', 'quiz'], ['ทำใบเสนอราคาให้ลูกค้า', 'make_bill'], ['คำนวณภาษีเงินได้ปีนี้', 'thai_money'], ['โดนเลิกจ้าง กฎหมายแรงงานว่ายังไง', 'thai_law'], ['จัดตารางเวรพยาบาลเดือนหน้า', 'make_schedule']]) assert.ok(f(s).includes(n), s + ' → ' + f(s));
  assert.ok(f('ข้อต่อไป', 'ชุดก่อน [[qz:0123456789abcdef|ชีวะ|5]]').includes('quiz')); assert.deepEqual(DEX_OFFICE.filter(n => !OFFICE_NAMES.includes(n)), []); assert.deepEqual(fitDexOffice('สวัสดี', []), []); assert.ok(fitDexOffice('ค้นมาตราเรื่องค่าชดเชยเลิกจ้าง กฎหมายแรงงาน', []).includes('thai_law'));
  const size = JSON.stringify(Object.values(OFFICE_TOOLS)).length; assert.ok(size < 13000, 'office tool descriptions are ' + size + ' characters'); for (const x of Object.values(OFFICE_TOOLS)) assert.equal(x.type, 'function');
});
test('work data and form originals go with the account', async () => {
  const { t, u, run } = await setup({ 'ชีว.pdf': DOC }); await run('quiz', { do: 'add', subject: 'ชีวะ', questions: [Q(0)] }); const n = () => t.DB.raw.prepare('SELECT COUNT(*) n FROM work_data WHERE user_id=?').get(u.id).n; assert.equal(n(), 2);
  const x = await t.json('/api/me/export', { cookie: u.cookie }); if (x.status === 200) assert.ok(JSON.stringify(x.data).includes('ชีวะ')); const { cleanSets } = await import('../src/quiz.js'); await cleanSets(t.env, Date.now() + 130 * 864e5); assert.equal(n(), 1);
});
