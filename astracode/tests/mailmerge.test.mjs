// mail_merge: แบบ Word + รายชื่อ → เอกสารของทุกคน · ช่องแตกหลาย run, Mail Merge ของ Word, ข้อความตัวอย่างในไฟล์เก่า
import { loadWorker } from './helpers.mjs';
import { test } from 'node:test'; import assert from 'node:assert/strict';
await loadWorker(); await import('../src/worker.js'); const { mailMerge, everyPara, holesIn, swapText } = await import('../src/mailmerge.js'), { readZip, writeZip, partText, setPart } = await import('../src/zipkit.js'), { parseXml, runsOf, xml } = await import('../src/worddoc.js');
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', run = (t, pr = '') => `<w:r>${pr}<w:t xml:space="preserve">${t}</w:t></w:r>`, para = (...r) => `<w:p>${r.join('')}</w:p>`, SECT = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>';
const word = async (body, more = {}) => { const z = new Map(); await setPart(z, '[Content_Types].xml', '<Types/>'); await setPart(z, 'word/document.xml', `<?xml version="1.0"?><w:document ${NS}><w:body>${body}${SECT}</w:body></w:document>`); for (const [k, v] of Object.entries(more)) await setPart(z, k, v); return Buffer.from(writeZip(z)); };
const read = async u => everyPara(parseXml(await partText(readZip(u).get('word/document.xml')))).map(p => runsOf(p).map(r => r.t).join(''));
const go = async (buf, rows, a = {}, fmt = {}) => { const out = {}, r = await mailMerge({ template: 'แบบ.docx', data: '5', ...a }, { env: {}, origFile: async () => ({ name: 'แบบ.docx', b64: buf.toString('base64') }), accountFile: async () => ({ name: 'รายชื่อ.xlsx', ver: 1, data: JSON.stringify({ sheets: [{ name: 'S', header: true, rows, fmt }] }) }), docNames: async () => [], keepFile: async (n, u) => { out[n] = u; return { id: '1', emit: `[[gf:${n}]]` }; } }); return { r, out }; };
const LIST = [['คำนำหน้า', 'ชื่อ', 'นามสกุล', 'วันที่', 'ยอดเงิน'], ['นางสาว', 'พิมพ์', 'ใจดี', 45931, 1500], ['นาย', 'ธีร์', 'สุข', 45932, 2350.5]];

test('every person gets a copy: a field split over runs, in a text box, in a Word merge field; formats; the zip and the one file agree', async () => {
  const fld = '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> MERGEFIELD ยอดเงิน </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>«ยอดเงิน»</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>';
  const buf = await word(para(run('มอบให้ '), run('{{ชื่อ', '<w:rPr><w:b/></w:rPr>'), run('-สกุล}}'), run(' ไว้')) + para(run('ณ {{วันที่|วันที่ยาว}} ('), fld, run(' {{ยอดเงิน|บาท}})')) + `<w:p><w:r><w:pict><w:txbxContent>${para(run('ที่ {{ลำดับ}}'))}</w:txbxContent></w:pict></w:r></w:p>`), { r, out } = await go(buf, LIST, {}, { D: 'dd/mm/yyyy' }); assert.ok(r.ok, r.result);
  const names = Object.keys(out), z = readZip(out[names.find(n => n.endsWith('.zip'))]); assert.deepEqual([...z.keys()], ['แบบ นางสาวพิมพ์ ใจดี.docx', 'แบบ นายธีร์ สุข.docx']); const one = await read(z.get('แบบ นายธีร์ สุข.docx').data);
  assert.deepEqual(one.filter(Boolean), ['มอบให้ นายธีร์ สุข ไว้', 'ณ 2 ตุลาคม พ.ศ. 2568 (2,350.50 สองพันสามร้อยห้าสิบบาทห้าสิบสตางค์)', 'ที่ 2']); assert.doesNotMatch(await partText(readZip(z.get('แบบ นายธีร์ สุข.docx').data).get('word/document.xml')), /fldChar|instrText/, 'Word would write over the value when printing');
  const all = out[names.find(n => n.endsWith('.docx'))], X = await partText(readZip(all).get('word/document.xml')); assert.deepEqual((await read(all)).filter(t => /^มอบ/.test(t)), ['มอบให้ นางสาวพิมพ์ ใจดี ไว้', 'มอบให้ นายธีร์ สุข ไว้']); assert.equal((X.match(/<w:sectPr>/g) || []).length, 2); assert.match(r.result, /คำนำหน้า \+ ชื่อ \+ นามสกุล/);
});
test('an old letter without fields: first the words are listed, then map says which of them change', async () => {
  const buf = await word(para(run('เรียน คุณสมชาย ใจดี')) + para(run('ยอดที่ค้าง ............ บาท'))), a = await go(buf, LIST); assert.equal(a.r.n, 0); assert.match(a.r.result, /- เรียน คุณสมชาย ใจดี/); const { r, out } = await go(buf, LIST, { map: { 'คุณสมชาย ใจดี': 'คุณ{ชื่อ}', '............': 'ยอดเงิน' }, name: '{ลำดับ} {ชื่อ}' }); assert.ok(r.ok, r.result);
  const z = readZip(Object.entries(out).find(([n]) => n.endsWith('.zip'))[1]); assert.deepEqual([...z.keys()], ['1 พิมพ์.docx', '2 ธีร์.docx']); assert.deepEqual(await read(z.get('1 พิมพ์.docx').data), ['เรียน คุณพิมพ์', 'ยอดที่ค้าง 1,500.00 บาท']);
});
test('nothing is lost in silence: unknown fields stop it, empty cells, repeated names and a total row are told', async () => {
  const buf = await word(para(run('{{ชื่อ}} {{ตำแหน่ง}}'))); assert.match((await go(buf, LIST)).r.result, /no value for \{\{ตำแหน่ง\}\}/); const { r } = await go(await word(para(run('{{ชื่อ}} [วิชา] {{แผนก}}'))), [['ชื่อ', 'แผนก', 'คะแนน'], ['ก้อง', 'บัญชี', 5], ['ก้อง', '', 7], ['รวม', '', 12]]); assert.match(r.result, /row 3 has no แผนก/); assert.match(r.result, /ก้อง ×2/); assert.match(r.result, /row 4 looks like a total/); assert.match(r.result, /\[วิชา\]/);
});
test('lists with numbers and a header that differs do not go into one file', async () => {
  const num = await go(await word(para('<w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr>', run('{{ชื่อ}}'))), LIST); assert.match(num.r.result, /numbering of its lists/); assert.equal(Object.keys(num.out).length, 1); const head = await go(await word(para(run('x')), { 'word/header1.xml': `<w:hdr ${NS}>${para(run('{{ชื่อ}}'))}</w:hdr>` }), LIST); assert.match(head.r.result, /header or footer differs/);
});
test('text goes in with the look of the first letter, and XML signs stay text', () => {
  const p = parseXml(para(run('ab{{', '<w:rPr><w:i/></w:rPr>'), run('x}}cd'))).k[0]; swapText(p, 2, 7, 'A&B\nC'); assert.equal(xml(p), '<w:p><w:r><w:rPr><w:i/></w:rPr><w:t xml:space="preserve">ab</w:t><w:t xml:space="preserve">A&amp;B</w:t><w:br/><w:t xml:space="preserve">C</w:t></w:r><w:r><w:t xml:space="preserve">cd</w:t></w:r></w:p>'); assert.equal(holesIn('[1] {{a|b|c}}', () => false).length, 1);
});
test('300 certificates with a picture take seconds', async () => {
  const buf = await (async () => { const z = readZip(await word(para(run('{{ชื่อ}} {{นามสกุล}}')))); z.set('word/media/a.png', { name: 'word/media/a.png', method: 0, crc: 0, usize: 200000, data: new Uint8Array(200000) }); return Buffer.from(writeZip(z)); })(), t = Date.now(), { r, out } = await go(buf, [LIST[0], ...Array.from({ length: 300 }, (_, i) => ['นาย', 'ชื่อ' + i, 'สกุล', 45931, i])]); assert.ok(r.ok, r.result); assert.equal(Object.keys(out).filter(n => n.endsWith('.zip')).length, 3, 'zips of at most 24 MB'); assert.ok(Date.now() - t < 15000);
});
