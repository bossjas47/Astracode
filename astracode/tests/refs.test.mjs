// check_refs: อ่านรายการอ้างอิงหลายแบบ เทียบกับฐานข้อมูล (ของปลอมในเทสต์) จัด APA 7 และอ้างในเนื้อความตรงกับรายการไหม
import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import { loadWorker } from './helpers.mjs';

let P, A, C, K; before(async () => { await loadWorker(); await import('../src/worker.js'); P = await import('../src/refparse.js'); K = await import('../src/reflook.js'); A = await import('../src/refapa.js'); C = await import('../src/refcheck.js'); for (const k in K.GAPS) K.GAPS[k] = 0; });
const read = t => P.splitRefs(t).map(P.parseRef), au = (...L) => L.map(([family, given]) => ({ family, given }));
const work = (o = {}) => ({ DOI: '10.5555/sleep.1', type: 'journal-article', title: ['Sleep and Memory in Working Adults'], author: au(['Marlow', 'Tessa J.'], ['Okafor', 'Ben']), issued: { 'date-parts': [[2019, 3]] }, 'container-title': ['Journal of Sleep Studies'], volume: '28', issue: '3', page: '112-129', publisher: 'Example Press', ...o });
/** ฐานข้อมูลปลอม: { doi: { เลข: งาน }, cr: [งาน], dc: [...], ep: [...], ol: [...], pages: { url: html } } · ค่า = ตัวเลข = ตอบด้วยรหัสนั้น */
function net(db, seen = []) {
  const J = (o, status = 200) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async u => { u = String(u?.url || u); seen.push(u); const h = new URL(u).hostname, v = (x, f) => (typeof x === 'number' ? J('no', x) : f(x || []));
    if (h === 'doi.org') { const d = decodeURIComponent(new URL(u).pathname.slice(1)).toLowerCase(); if (d.startsWith('doira/')) return J([{ DOI: d.slice(6), status: 'DOI does not exist' }]); const w = (db.doi || {})[d]; return typeof w === 'number' ? J('no', w) : w ? J(w) : J('no', 404); }
    if (h === 'api.crossref.org') return v(db.cr, L => J({ message: { items: L } })); if (h === 'api.datacite.org') return v(db.dc, L => J({ data: L })); if (h === 'www.ebi.ac.uk') return v(db.ep, L => J({ resultList: { result: L } })); if (h === 'openlibrary.org') return v(db.ol, L => J({ docs: L }));
    const p = (db.pages || {})[u]; return p ? new Response(p, { headers: { 'content-type': 'text/html' } }) : J('no', 404); };
  return seen;
}
const check = async (a, db, ctx = {}) => { const seen = net(db), r = await C.checkRefs(typeof a === 'string' ? { text: a } : a, { env: null, budget: 9000, ...ctx }); return { ...r, seen }; };

test('reads APA, Vancouver, IEEE and Chicago entries, Thai ones and lines broken by a PDF', () => {
  const [a, b, c] = read('Marlow, T. J., & Okafor, B. (2019). Sleep and memory in working adults. Journal of Sleep Studies, 28(3), 112–129. https://doi.org/10.5555/sleep.1\nvan der Berg, W. (2016). Process maps: Data at work (2nd ed.). Example Press.\nสมชาย ใจดี และสมหญิง รักเรียน. (2560). ความพึงพอใจของลูกค้าต่อร้านกาแฟ. วารสารตัวอย่าง, 7(2), 1-12.');
  assert.deepEqual([a.fam, a.year, a.title, a.box, a.vol, a.iss, a.first, a.last, a.doi], [['Marlow', 'Okafor'], 2019, 'Sleep and memory in working adults', 'Journal of Sleep Studies', '28', '3', '112', '129', '10.5555/sleep.1']);
  assert.deepEqual([b.fam, b.kind, b.ed, b.title], [['van der Berg'], 'book', '2', 'Process maps: Data at work']); assert.deepEqual([c.year, c.be, c.vol, c.iss, c.fam.length, c.thai], [2017, true, '7', '2', 2, true]);
  const [v] = read('1. Smith J, Doe AB, Lee K, et al. Effects of sleep on memory in adults. J Sleep Res. 2019;28(3):436-44.'); assert.deepEqual([v.fam, v.title, v.box, v.vol, v.last], [['Smith', 'Doe', 'Lee'], 'Effects of sleep on memory in adults', 'J Sleep Res', '28', '444']);
  const [i] = read('[1] A. Marlow, N. Shah, and N. Park, "Attention in long texts," in Proc. Example Conf., vol. 30, 2017, pp. 5998–6008.'); assert.deepEqual([i.fam, i.title, i.year, i.first], [['Marlow', 'Shah', 'Park'], 'Attention in long texts', 2017, '5998']);
  const [g] = read('Granger, Mark S. "The Strength of Loose Ties." American Journal of Examples 78, no. 6 (1973): 1360-80.'); assert.deepEqual([g.fam, g.year, g.vol, g.iss, g.first, g.last], [['Granger'], 1973, '78', '6', '1360', '1380']);
  const pdf = read('Ajax, I. (1991). The theory of planned examples.\nOrganizational Behavior and Examples, 50(2), 179–\n211. https://doi.org/10.5555/0749-\n5978(91)90020-T\nBaker, L. (2001). Second entry of the list. Example Press.'); assert.equal(pdf.length, 2); assert.equal(pdf[0].doi, '10.5555/0749-5978(91)90020-T');
});

test('a right entry passes, a wrong year and wrong pages are named with the true value, and the list comes out in APA 7', async () => {
  const good = 'Marlow, T. J., & Okafor, B. (2019). Sleep and memory in working adults. Journal of Sleep Studies, 28(3), 112-129.';
  let r = await check(good, { cr: [work()] }); assert.equal(r.ok, true); assert.match(r.result, /1\. FOUND, all correct/); assert.match(r.result, /added in the list below: DOI/);
  assert.ok(r.result.includes('Marlow, T. J., & Okafor, B. (2019). Sleep and memory in working adults. *Journal of Sleep Studies*, *28*(3), 112–129. https://doi.org/10.5555/sleep.1'), r.result); assert.deepEqual(r.step, { fix: 0, none: 0 });
  r = await check(good.replace('2019', '2016').replace('112-129', '112-139'), { cr: [work()] }); assert.match(r.result, /year: 2016 → 2019/); assert.match(r.result, /pages: 112–139 → 112–129/); assert.match(r.result, /\(2019\)\. Sleep and memory/); assert.equal(r.step.fix, 1);
});

test('a made-up reference: its DOI leads to another work, or does not exist', async () => {
  const fake = 'Hollis, G., & Marlowe, T. (2019). Emotional resonance in networks for elderly care. Journal of Example Learning, 20(4), 112–139. https://doi.org/10.5555/sleep.1';
  let r = await check(fake, { doi: { '10.5555/sleep.1': work() } }); assert.match(r.result, /1\. NOT FOUND in/); assert.match(r.result, /its DOI leads to another work: "Sleep and Memory in Working Adults" \(Marlow et al\., 2019\)/); assert.match(r.result, /\[NOT FOUND\]/); assert.equal(r.step.none, 1);
  r = await check(fake, {}); assert.match(r.result, /its DOI 10\.5555\/sleep\.1 does not exist/);
  r = await check('Marlow, T. J., & Okafor, B. (2019). Sleep and memory in working adults. Journal of Sleep Studies, 28(3), 112-129. https://doi.org/10.5555/wrong.9', { cr: [work()] }); assert.match(r.result, /DOI: 10\.5555\/wrong\.9 → 10\.5555\/sleep\.1 \(the DOI given does not exist\)/); // งานมีจริงแต่ DOI ผิด
});

test('a service that does not answer is never reported as "does not exist"', async () => {
  const r = await check('Marlow, T. J. (2019). Sleep and memory in working adults. Journal of Sleep Studies, 28(3), 112-129.', { cr: 503, ep: [], dc: [] });
  assert.match(r.result, /1\. NOT CHECKED: .*Crossref.* did not answer/); assert.doesNotMatch(r.result, /NOT FOUND in/); assert.match(r.result, /Call check_refs once more with the same input/); assert.match(r.result, /\[not verified\]/);
});

test('withdrawn papers are pointed out, from Crossref and from Europe PMC', async () => {
  const ref = 'Marlow, T. J., & Okafor, B. (2019). Sleep and memory in working adults. Journal of Sleep Studies, 28(3), 112-129.';
  let r = await check(ref + ' https://doi.org/10.5555/sleep.1', { doi: { '10.5555/sleep.1': work({ title: ['RETRACTED: Sleep and Memory in Working Adults'], 'updated-by': [{ type: 'retraction', updated: { 'date-parts': [[2021, 2, 1]] } }] }) } }); assert.match(r.result, /FOUND, but withdrawn/); assert.match(r.result, /RETRACTED in 2021/); assert.doesNotMatch(r.result.split('LIST IN APA')[1], /RETRACTED/);
  r = await check(ref, { ep: [{ id: '1', source: 'MED', doi: '10.5555/sleep.1', title: 'Sleep and memory in working adults.', authorList: { author: [{ lastName: 'Marlow', firstName: 'Tessa J' }, { lastName: 'Okafor', firstName: 'Ben' }] }, journalInfo: { volume: '28', issue: '3', yearOfPublication: 2019, journal: { title: 'Journal of sleep studies' } }, pageInfo: '112-29', pubTypeList: { pubType: ['Journal Article', 'Retracted Publication'] } }] });
  assert.match(r.result, /RETRACTED/); assert.ok(!r.seen.some(u => u.includes('crossref')), 'found at once: the slow service is left alone'); assert.match(r.result, /\*Journal of Sleep Studies\*, \*28\*\(3\), 112–129/);
});

test('books: a review of the book is not the book, another edition is not a mistake', async () => {
  const b = 'Bourne, P. (1984). Distinction: A social study of taste. Example University Press.', review = work({ DOI: '10.5555/rev', title: ['Distinction: A Social Study of Taste'], author: au(['Warren', 'M.'], ['Bourne', 'Pierre']), issued: { 'date-parts': [[1985]] }, 'container-title': ['MLN'], page: '1133' });
  let r = await check(b, { cr: [review], ol: [] }); assert.doesNotMatch(r.result, /Warren, M/); assert.match(r.result, /NOT FOUND/);
  r = await check(b, { cr: [review], ol: [{ key: '/works/OL1W', title: 'La distinction', author_name: ['Pierre Bourne', 'Tony B - undifferentiated'], publish_year: [1979, 1984, 2010], editions: { docs: [{ title: 'Distinction', subtitle: 'A Social Study of Taste' }] } }] }); assert.match(r.result, /1\. FOUND, all correct/); assert.ok(r.result.includes('Bourne, P. (1984). *Distinction: A social study of taste*. Example University Press.'));
  r = await check('Coe, J. (1988). Power analysis for the examples (2nd ed.). First Publisher.', { cr: [work({ type: 'book', title: ['Power Analysis for the Examples'], author: au(['Coe', 'Jacob']), issued: { 'date-parts': [[2013]] }, 'container-title': [], volume: undefined, issue: undefined, page: undefined, publisher: 'Later House' })] }); assert.match(r.result, /another edition \(Later House, 2013\)/); assert.ok(r.result.includes('Coe, J. (1988). *Power analysis for the examples* (2nd ed.). First Publisher.'), r.result);
});

test('Thai works: read with their Buddhist year, and "not listed" is not called made up', async () => {
  const th = 'สุดา ตัวอย่างดี. (2558). ปัจจัยภาวะผู้นำการเปลี่ยนแปลงของผู้บริหารโรงเรียน. วารสารตัวอย่าง, 7(2), 1-12.';
  const dc = { attributes: { doi: '10.14456/ex.2015.24', titles: [{ title: 'ปัจจัยภาวะผู้นำการเปลี่ยนแปลงของผู้บริหารโรงเรียน' }], creators: [{ name: 'สุดา ตัวอย่างดี' }], publicationYear: 2558, container: { title: '7' }, types: { resourceTypeGeneral: 'Text' }, publisher: 'สำนักตัวอย่าง' } };
  let r = await check(th, { dc: [dc] }); assert.match(r.result, /1\. FOUND, all correct/); assert.ok(r.result.includes('สุดา ตัวอย่างดี. (2558). ปัจจัยภาวะผู้นำการเปลี่ยนแปลงของผู้บริหารโรงเรียน. *วารสารตัวอย่าง*, *7*(2), 1–12. https://doi.org/10.14456/ex.2015.24'), r.result);
  r = await check(th, {}); assert.match(r.result, /NOT LISTED in/); assert.match(r.result, /no sign that it is made up/); assert.doesNotMatch(r.result.split('LIST IN APA')[1], /\. \[NOT FOUND\]/); assert.equal(r.step.none, 0);
});

test('an early version of a journal paper does not turn the year into a mistake', async () => {
  const pre = { attributes: { doi: '10.48550/arxiv.1512.00001', titles: [{ title: 'Deep Examples for Image Recognition' }], creators: [{ familyName: 'Hu', givenName: 'Kai', name: 'Hu, Kai' }], publicationYear: 2015, types: { resourceTypeGeneral: 'Preprint' }, publisher: 'arXiv' } }, ref = 'Hu, K. (2016). Deep examples for image recognition. Journal of Example Vision, 4(1), 770-778.';
  let r = await check(ref, { dc: [pre] }); assert.doesNotMatch(r.result, /year: 2016 → 2015/); assert.match(r.result, /ON THE WEB, not in a database/); r = await check(ref, { dc: [pre], cr: 429 }); assert.match(r.result, /NOT CHECKED: .*an early version exists/);
  r = await check('Hu, K. (2015). Deep examples for image recognition. arXiv. https://arxiv.org/abs/1512.00001', { doi: { '10.48550/arxiv.1512.00001': { DOI: '10.48550/arXiv.1512.00001', type: 'article', title: 'Deep Examples for Image Recognition', author: au(['Hu', 'Kai']), issued: { 'date-parts': [[2015]] }, publisher: 'arXiv' } } }); assert.ok(r.result.includes('Hu, K. (2015). *Deep examples for image recognition*. arXiv. https://doi.org/10.48550/arXiv.1512.00001'), r.result);
});

test('a page of our own network is never opened, a normal one gives its record', async () => {
  const until = Date.now() + 5000; for (const u of ['http://localhost/x', 'http://127.0.0.1/x', 'http://10.0.0.8/', 'http://db.internal/', 'https://example.org:8443/x', 'file:///etc/passwd']) { const seen = net({}); assert.deepEqual(await K.byPage(u, until), { none: true }, u); assert.equal(seen.length, 0); }
  const p = K.fromPage('<meta name="citation_title" content="ผลของการนอน"><meta name="citation_author" content="สุดา ดีงาม"><meta name="citation_publication_date" content="2020/06/30"><meta name="citation_journal_title" content="วารสารตัวอย่าง"><meta name="citation_firstpage" content="5">', 'https://so01.example.org/a/1'); assert.deepEqual([p.title, p.authors[0].name, p.years, p.box, p.first, p.type], ['ผลของการนอน', 'สุดา ดีงาม', [2020], 'วารสารตัวอย่าง', '5', 'article-journal']);
});

test('citations in the text against the list, the same work twice, and two works of one author and year', async () => {
  const doc = 'บทที่ 2\nงานก่อนหน้า (Marlow & Okafor, 2019) พบว่า… และ Gray (2012) เสนอ… ต่อมา (Good et al., 2016)\nเอกสารอ้างอิง\nMarlow, T. J., & Okafor, B. (2019). Sleep and memory in working adults. Journal of Sleep Studies, 28(3), 112-139.\nGray, L. (2011). Slow thinking. Example Press.\nUnused, A. (2000). Never cited here. Example Press.';
  const r = await check({ file: 'บท2.docx' }, { cr: [work()] }, { docText: async n => ({ name: n, text: doc }) }); assert.match(r.result, /Cited in the text but not in the list: Gray \(2012\) \(the list has this author with 2011\)/); assert.match(r.result, /not in the list: \(Good et al\., 2016\)/); assert.match(r.result, /never cited: numbers 2, 3/); assert.match(r.result, /call edit_word/);
  const one = 'Marlow, T. J., & Okafor, B. (2019). Sleep and memory in working adults. Journal of Sleep Studies, 28(3), 112-129.'; assert.match((await check(`${one}\n${one}`, { cr: [work()] })).result, /SAME WORK TWICE: 1 and 2/);
  const two = await check(`${one}\nMarlow, T. J., & Okafor, B. (2019). Naps at work. Journal of Sleep Studies, 28(4), 200-210.`, { cr: [work(), work({ DOI: '10.5555/naps', title: ['Naps at Work'], issue: '4', page: '200-210' })] }); assert.match(two.result, /\(2019a\)\. Naps at work/); assert.match(two.result, /\(2019b\)\. Sleep and memory/);
});

test('APA details: sentence case keeps names, more than twenty authors, chapters', () => {
  assert.equal(A.sentence('The Effects of Social Media on Thai Students: A Study of DNA in Bangkok'), 'The effects of social media on Thai students: A study of DNA in Bangkok'); assert.equal(A.sentence('Learning with iPads and mRNA'), 'Learning with iPads and mRNA');
  const many = Array.from({ length: 24 }, (_, i) => ({ family: 'Au' + String.fromCharCode(97 + i), given: 'Bo C.' })); const s = A.people(many, false); assert.match(s, /Aus, B\. C\., \. \. \. Aux, B\. C\.$/); assert.equal(s.split('B. C.').length - 1, 20);
  assert.equal(A.people([{ family: '', given: '', name: 'World Example Organization' }], false), 'World Example Organization'); assert.equal(A.initials('Jean-Paul M'), 'J.-P. M.');
  const [r] = P.splitRefs('Lee, K. (2020). Working from home. In A. Editor & B. Second (Eds.), Handbook of examples (pp. 10-25). Example Press.').map(P.parseRef); assert.equal(r.kind, 'chapter');
});

test('nothing readable, an unknown file and a long file without a heading say what to do', async () => {
  for (const [a, ctx, re] of [[{ text: 'สวัสดี' }, {}, /no references were found/], [{}, {}, /give the reference list/], [{ file: 'x.docx' }, { docText: async () => null }, /no attached file with that name/], [{ file: 'x.docx' }, { docText: async () => ({ name: 'x.docx', text: 'ย่อหน้า\n'.repeat(5000) }) }, /has no heading such as/]]) { net({}); const r = await C.checkRefs(a, ctx); assert.equal(r.ok, false); assert.match(r.result, re); }
});

test('offered for reference lists and academic citations, not for every "reference" or request for sources', async () => {
  const { fitOffice, fitDexOffice } = await import('../src/officetools.js'), has = s => fitOffice({ asked: s, all: s }).includes('check_refs');
  for (const s of ['ช่วยตรวจบรรณานุกรมให้หน่อย', 'เขียนอ้างอิงแบบ APA 7', 'หางานวิจัยเรื่องการนอน 5 เรื่องพร้อมอ้างอิง', 'check my references', 'format these citations']) assert.ok(has(s), s); for (const s of ['ขอแหล่งอ้างอิงด้วย', 'use this picture as a reference', 'what does IEEE 754 mean', 'ทำรูปให้เหมือนภาพอ้างอิง']) assert.ok(!has(s), s);
  assert.ok(fitDexOffice('ตรวจเอกสารอ้างอิงในบทที่ 5', ['บท5.docx']).includes('check_refs'));
});
