// แถบงานด้านขวา (public/workpanel.js): การเทียบก่อนและหลังแก้ต้องบอกเฉพาะสิ่งที่เปลี่ยนจริง
import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const HELP = /const colL = .*/.exec(read('chat.js'))[0] + '\n' + /const blockFile = .*/.exec(read('app.js'))[0] + '\n' + /const WK_NOTE = .*/.exec(read('steps.js'))[0];
const c = vm.createContext({ window: {}, matchMedia: () => ({ matches: true, addEventListener() {} }), localStorage: { getItem: () => null }, L4: t => t, LOC: 'th-TH', document: { querySelector: () => null }, $: () => null });
vm.runInContext(HELP, c); vm.runInContext(read('workpanel.js'), c); const { sheets, cmp } = c.window.WP;
const book = rows => ({ sheets: [{ name: 'ธ.ค.', rows }] }), copy = x => JSON.parse(JSON.stringify(x));
const say = d => d.sheets.map(s => s.big ? 'ทั้งแผ่น' : s.fresh ? 'แผ่นใหม่' : s.gone ? 'แผ่นหาย' : s.list.map(x => x.swap ? `ย้าย ${x.swap}` : x.t ? `${x.t}${x.at}${x.col ? ' ' + x.text : ''}` : `${x.at} ${x.a}>${x.b}${x.kind ? ' ชนิด' : ''}`).join(' | ')).join(' || ');
const A = [['วันที่', 'สาขา', 'แก้ว', 'ราคา', 'รวม'], ['1 ธ.ค.', 'ริมคลอง', 84, 65, '=C2*D2'], ['2 ธ.ค.', 'ริมคลอง', 19, 65, '=C3*D3'], ['3 ธ.ค.', 'ตลาดเช้า', 60, 55, '=C4*D4'], ['4 ธ.ค.', 'ตลาดเช้า', 72, 55, '=C5*D5'], ['รวม', '', '', '', '=SUM(E2:E4)']];

test('ตาราง: แทรกแถวแล้วบอกแค่แถวที่เพิ่มกับช่องที่แก้จริง ไม่ใช่ทุกช่องใต้แถวนั้น', () => {
  const B = copy(A); B[2][2] = 91; B.splice(5, 0, ['5 ธ.ค.', 'ริมคลอง', 88, 65, '=C6*D6']); B[6][4] = '=SUM(E2:E6)';
  assert.equal(say(sheets(book(A), book(B))), 'C3 19>91 | +6 | E7 =SUM(E2:E4)>=SUM(E2:E6)');
  const T = copy(A); T.splice(1, 0, ['30 พ.ย.', 'ริมคลอง', 50, 65, '=C2*D2']); for (let i = 2; i < 6; i++) T[i][4] = `=C${i + 1}*D${i + 1}`; T[6][4] = '=SUM(E3:E5)';
  assert.equal(say(sheets(book(A), book(T))), '+2', 'สูตรที่เลื่อนตามแถวไม่ใช่การแก้');
});
test('ตาราง: แถวเลื่อนแต่สูตรไม่เลื่อนตาม ต้องเห็นว่าสูตรชี้ผิดแถว', () => {
  const Z = copy(A); Z.splice(1, 0, ['30 พ.ย.', 'ริมคลอง', 50, 65, '=C2*D2']); const out = say(sheets(book(A), book(Z)));
  assert.match(out, /^\+2 \| E3 =C3\*D3>=C2\*D2/); assert.match(out, /E7 =SUM\(E3:E5\)>=SUM\(E2:E4\)$/);
});
test('ตาราง: ลบแถว เพิ่มและลบคอลัมน์', () => {
  const D = copy(A); D.splice(3, 1); D[3][4] = '=C4*D4'; assert.equal(say(sheets(book(A), book(D))), '-4');
  const K = A.map((r, i) => [...r.slice(0, 4), i ? (i === 5 ? '' : 5) : 'ส่วนลด', i ? (i === 5 ? '=SUM(F2:F4)' : r[4]) : 'รวม']); assert.equal(say(sheets(book(A), book(K))), '+E ส่วนลด'); assert.equal(say(sheets(book(K), book(A))), '-E ส่วนลด');
});
test('ตาราง: เรียงลำดับใหม่ บอกว่าย้ายกี่แถว และแถวที่ย้ายแล้วแก้ด้วยบอกเฉพาะช่องที่แก้', () => {
  const V = Array.from({ length: 40 }, (_, i) => ['สินค้า ' + i, (i * 37) % 41, `=B${i + 2}*2`]), was = [['ชื่อ', 'ขาย', 'รวม'], ...V], now = [was[0], ...copy(V).sort((a, b) => b[1] - a[1]).map((r, i) => [r[0], r[1], `=B${i + 2}*2`])];
  assert.match(say(sheets(book(was), book(now))), /^ย้าย \d+$/); now[5][1] = 999; assert.match(say(sheets(book(was), book(now))), /^ย้าย \d+ \| B6 36>999$/);
});
test('ตาราง: ตัวเลขที่เคยเป็นข้อความ แผ่นงานที่เพิ่มและหาย และไม่มีอะไรเปลี่ยน', () => {
  const W = copy(A); W[2][2] = '19'; assert.equal(say(sheets(book(A), book(W))), 'C3 19>19 ชนิด'); assert.equal(sheets(book(A), book(copy(A))).cells, 0); assert.equal(sheets(null, book(A)).fresh, true);
  assert.equal(say(sheets({ sheets: [{ name: 'ก', rows: A }, { name: 'เก่า', rows: A }] }, { sheets: [{ name: 'ก', rows: A }, { name: 'ใหม่', rows: A }] })), 'แผ่นใหม่ || แผ่นหาย');
});
test('ตาราง: ไฟล์ 4,000 แถวเทียบเสร็จในพริบตา และเปลี่ยนทั้งแผ่นไม่ไล่ทีละช่อง', () => {
  const L = Array.from({ length: 4000 }, (_, i) => ['คน ' + i, i % 7, i, `=B${i + 1}*C${i + 1}`]), M = copy(L); M.splice(2000, 0, ['แทรก', 1, 2, '=B2001*C2001']); for (let i = 2001; i < M.length; i++) M[i][3] = `=B${i + 1}*C${i + 1}`;
  const t = performance.now(); assert.equal(say(sheets(book(L), book(M))), '+2001'); assert.ok(performance.now() - t < 1500);
  assert.equal(say(sheets(book(L), book(L.map((r, i) => ['x' + i * 3, i + .5, 'y' + i, ''])))), 'ทั้งแผ่น');
});
test('ข้อความ: บรรทัดที่เพิ่มและลบตรงกับของจริง และประกอบกลับได้ทั้งสองรุ่น', () => {
  const X = 'a b c d e f g h'.split(' '), Y = 'a x c d f g y h i'.split(' '), rows = cmp(X, Y), back = (skip, k, L) => rows.filter(r => r[0] !== skip).map(r => L[r[k]]);
  assert.deepEqual([...back('+', 1, X)], X); assert.deepEqual([...back('-', 2, Y)], Y); assert.equal(rows.filter(r => r[0] === '+').length, 3); assert.equal(rows.filter(r => r[0] === '-').length, 2);
  assert.equal(cmp(Array.from({ length: 900 }, (_, i) => 'p' + i), Array.from({ length: 900 }, (_, i) => 'q' + i)), null, 'ต่างกันเกินเพดาน = เปลี่ยนเกือบทั้งไฟล์');
});
test('หน้าเว็บที่มาเป็นก้อนโค้ดนับเป็นผลงาน แต่ตัวอย่างโค้ด แบบให้เลือก และหน้าที่ต้องใช้ไฟล์อื่น ไม่นับ', () => {
  const got = [], w = vm.createContext({ window: {}, matchMedia: () => ({ matches: true, addEventListener() {} }), localStorage: { getItem: () => null }, L4: t => t, LOC: 'th-TH', document: { querySelector: () => null }, $: () => ({ hidden: true }), UI1: true, chat: { msgs: [] }, parseTools: t => ({ text: t, files: [], approves: [], py: [] }), openCanvas: (t, self) => got.push([t, self]) });
  vm.runInContext(HELP, w); vm.runInContext(read('workpanel.js'), w); const page = (body, tag = 'html') => { got.length = 0; const m = { role: 'assistant', content: 'ได้แล้ว\n\n```' + tag + '\n' + body + '\n```\n' }; w.chat.msgs = [m]; w.window.WP.page(m); return got.length === 1 && got[0][0] === body && got[0][1] === true; }, full = x => `<!doctype html><html><head>${x}</head><body>ร้าน</body></html>`;
  assert.equal(page(full('<title>ร้าน</title>')), true); assert.equal(page(full('<script src="https://cdn.example/three.js"></script>')), true, 'ไฟล์จากเว็บอื่นเปิดได้'); assert.equal(page('<svg viewBox="0 0 9 9"><path d="M0 0h9"/></svg>', 'svg'), true); assert.equal(page('<?xml version="1.0"?>\n<svg viewBox="0 0 9 9"></svg>', 'xml'), true);
  assert.equal(page('<button>ซื้อ</button>'), false, 'ตัวอย่างโค้ดสั้น ๆ'); assert.equal(page(full('<link rel="stylesheet" href="style.css">')), false, 'หน้าที่ต้องใช้ไฟล์อื่น'); assert.equal(page(full('<script defer src=./app.js></script>')), false); assert.equal(page(full(''), 'html version=2'), false, 'แบบให้เลือกของ Kyber Design'); assert.equal(page('<note>x</note>', 'xml'), false); assert.equal(page('const a = 1;\n'.repeat(9), 'js'), false);
});
/** แชตจำลองของลูกค้าที่ไม่มี Artifact: ใส่คำตอบทีละข้อ แล้วดูว่าแถบงานเปิดหน้าไหน */
function talk() {
  const got = [], says = [], w = vm.createContext({ window: {}, matchMedia: () => ({ matches: true, addEventListener() {} }), localStorage: { getItem: () => null }, L4: t => t, LOC: 'th-TH', document: { querySelector: () => null }, $: () => ({ hidden: true }), UI1: true, chat: { id: 1, msgs: [] }, FILE_RE: /(?!)/g, KD_RE: /(?!)/g, BG_RES: '[bg]', PC_RES: '[pc]', PY_RES: '[py]', APPR_RES: '[ap]', KD_CHECK: /(?!)/, attImgsOf: () => [], noAttImgs: t => t, parseTools: t => ({ text: t, files: [], approves: [], py: [] }), openCanvas: (t, self) => got.push(t), toast: t => says.push(t) });
  vm.runInContext(HELP, w); vm.runInContext(read('workpanel.js'), w); const WP = w.window.WP;
  return { WP, says, say(...files) { got.length = 0; const m = { role: 'assistant', content: 'ได้แล้ว\n\n' + files.map(([tag, text]) => '```' + tag + '\n' + text + '\n```').join('\n\n') + '\n' }; w.chat.msgs = [...w.chat.msgs, { role: 'user', content: 'ทำต่อ' }, m]; WP.page(m); return got[0]; } };
}
const HTML = (head, foot = '', body = 'ร้าน') => `<!doctype html><html><head>${head}</head><body>${body}${foot}</body></html>`;
test('เว็บที่ AI แยกเป็นหลายไฟล์: รวมเป็นหน้าเดียวที่เปิดดูได้ แก้แค่ style.css ก็เป็นรุ่นถัดไป และไฟล์ยังไม่ครบไม่เปิด', () => {
  const c = talk(), idx = HTML('<link rel="stylesheet" href="css/style.css?v=2"><link rel="stylesheet" href="print.css" media="print"><script defer src="./app.js"></script>', '<img src="logo.svg"><script type="module" src=/mod.js></script>'), css = ['css file=css/style.css', 'h1{color:red}'], pr = ['css file=print.css', 'nav{display:none}'], js = ['js file=app.js', 'const a = "</script>$&";'], mod = ['js file=mod.js', "import * as T from 'three';"], pic = ['svg file=logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h9"/></svg>'];
  assert.equal(c.say(['html file=index.html', idx], css, pr, mod), undefined, 'ยังไม่มี app.js'); const t = c.say(js, pic);
  assert.ok(t.includes('<style>\nh1{color:red}\n</style><style media="print">\nnav{display:none}\n</style>'), t); assert.ok(t.includes('const a = "<\\/script>$&";\n</script>\n</body>'), 'สคริปต์ defer ไปท้ายหน้า และตัวอักษรพิเศษไม่เพี้ยน'); assert.ok(t.includes(`<script type="module">\nimport * as T from 'three';\n</script>`)); assert.ok(t.includes('<img src="data:image/svg+xml,%3Csvg')); assert.ok(!/href=|src="?[./]?(?:app|mod)/.test(t));
  assert.equal(c.WP.join(idx + '\n'), t, 'ปุ่ม Preview ของก้อนโค้ดได้หน้าที่รวมแล้ว'); assert.equal(c.WP.join('<b>x</b>'), '<b>x</b>');
  const u = c.say(['css file=css/style.css', 'h1{color:blue}']); assert.ok(u.includes('h1{color:blue}') && u.includes('nav{display:none}') && !u.includes('color:red')); assert.equal(c.say(['css file=other.css', 'p{margin:0}']), undefined, 'ไฟล์ที่หน้าไม่ได้ใช้ ไม่ทำให้เกิดรุ่นใหม่');
});
test('เว็บหลายไฟล์: AI ลืมใส่ชื่อไฟล์ก็จับคู่ได้เมื่อมีก้อนเดียว · import ไฟล์ข้างเคียง JSX และเทมเพลตฝั่งเซิร์ฟเวอร์เปิดไม่ได้ ต้องไม่เปิด', () => {
  const two = HTML('<link rel="stylesheet" href="style.css">', '<script src="script.js"></script>'), t = talk().say(['html', two], ['css', 'h1{color:red}'], ['javascript', 'let a = 1']); assert.ok(t?.includes('h1{color:red}') && t.includes('let a = 1'));
  assert.equal(talk().say(['html', two], ['css', 'h1{}'], ['css', 'h2{}'], ['js', 'let a']), undefined, 'มีสองก้อน ไม่รู้ว่าก้อนไหน'); assert.equal(talk().say(['html', two], ['css file=style.css', 'h1{}'], ['bash', 'npm start']), undefined);
  assert.equal(talk().say(['html file=index.html', HTML('', '<script type="module" src="main.js"></script>')], ['js file=main.js', "import { a } from './a.js'"], ['js file=a.js', 'export const a = 1']), undefined); assert.equal(talk().say(['html file=index.html', HTML('', "<script type=\"module\">import { a } from './a.js'</script>")]), undefined);
  assert.equal(talk().say(['html file=index.html', HTML('', '<script src="App.jsx"></script>')], ['jsx file=App.jsx', 'const a = <b/>']), undefined); assert.ok(talk().say(['html file=index.html', HTML('<script src="https://cdn.example/babel.js"></script>', '<script type="text/babel" src="App.jsx"></script>')], ['jsx file=App.jsx', 'const a = <b/>']));
  for (const x of ['{% extends "base.html" %}', '<?php echo 1 ?>', '<%= title %>', "{{ url_for('static', filename='a.css') }}"]) assert.equal(talk().say(['html file=index.html', HTML('', x)]), undefined, x); assert.ok(talk().say(['html file=index.html', HTML('', '{{ message }}')]), 'ตัวแปรของ Vue เปิดในเบราว์เซอร์ได้');
});
test('เว็บหลายหน้า: index เปิดก่อน แต่ละหน้าเป็นคนละชิ้น และคำตอบที่แก้หน้าเดียวเปิดหน้านั้น', () => {
  const c = talk(), css = ['css file=style.css', 'h1{color:red}'], pg = (n, x = '') => [`html file=${n}.html`, HTML(`<title>${n}</title><link rel="stylesheet" href="style.css">`, x)]; assert.ok(c.say(pg('index'), pg('about'), css).includes('<title>index</title>'));
  assert.ok(c.say(pg('about', '<p>ใหม่</p>')).includes('<p>ใหม่</p>')); assert.ok(c.say(['css file=style.css', 'h1{color:blue}']).includes('<title>index</title>'), 'แก้ไฟล์ที่ทุกหน้าใช้ = เปิดหน้าแรก');
  const one = c.say(pg('contact')); assert.ok(one.includes('<title>contact</title>') && one.includes('color:blue'), 'หน้าใหม่ใช้ style.css ล่าสุดของแชต');
});
test('แชตยาว 60 รอบที่มีเว็บหลายไฟล์: อ่านซ้ำทุกครั้งที่วาดแถบไม่หน่วง', () => {
  const c = talk(), big = 'body{color:#123456}\n'.repeat(2500), idx = ['html file=index.html', HTML('<link rel="stylesheet" href="style.css">', '<script src="app.js"></script>', 'ร้าน '.repeat(6000))]; c.say(idx, ['css file=style.css', big], ['js file=app.js', 'let a = 1;\n'.repeat(3000)]); for (let i = 0; i < 60; i++) c.say(['css file=style.css', big + `i{width:${i}px}`]);
  const t = performance.now(); for (let i = 0; i < 20; i++) c.say(['bash', 'npm start']); assert.ok(performance.now() - t < 700, `${Math.round(performance.now() - t)} ms`);
});
