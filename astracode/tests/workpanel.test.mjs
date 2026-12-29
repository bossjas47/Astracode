// แถบงานด้านขวา (public/workpanel.js): การเทียบก่อนและหลังแก้ต้องบอกเฉพาะสิ่งที่เปลี่ยนจริง
import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const c = vm.createContext({ window: {}, matchMedia: () => ({ matches: true, addEventListener() {} }), localStorage: { getItem: () => null }, L4: t => t, LOC: 'th-TH', document: { querySelector: () => null }, $: () => null });
vm.runInContext(/const colL = .*/.exec(read('chat.js'))[0], c); vm.runInContext(read('workpanel.js'), c); const { sheets, cmp } = c.window.WP;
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
