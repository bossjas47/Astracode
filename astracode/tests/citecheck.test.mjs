// ตรวจแหล่งอ้างอิง: อ่านประโยคกับลิงก์, เทียบตัวเลข (หน่วย ปี ปัดเศษ คำนวณ), ลิงก์ตาย, แก้เฉพาะประโยคที่ผิด
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './helpers.mjs';
import { checkCites, citeNote, claimsIn, fixCites, hasNumber, numbersIn, worthChecking } from '../src/citecheck.js';

const S = [{ url: 'https://a.test/x', title: 'A' }, { url: 'https://b.test/y', title: 'B' }, { url: 'https://c.test/z', title: 'C' }];
const PAGE = { 'https://a.test/x': 'Annual report. In 2026 the company sold 1,234,567 cars, up 12.4% from 1,098,000 in 2025. The factory in Rayong has 3,200 workers and opened on December 26, 2019. '.repeat(3), 'https://b.test/y': 'ราคาทองวันนี้ บาทละ 62,450 บาท เพิ่มขึ้น 300 บาท จากเมื่อวาน ร้านทองทั่วประเทศมีมากกว่า 7,000 ร้าน ข้อมูล ณ วันที่ 5 มกราคม 2569 '.repeat(4) };
const open = async u => (PAGE[u] ? { text: PAGE[u] } : u.includes('gone') ? { dead: true } : null);

test('sources: numbers with units, Thai digits and years', () => {
  assert.deepEqual(numbersIn('๑,๒๓๔ คัน 1.2 ล้าน 45% $3.5bn').map(n => [n.v, n.pct]), [[1234, false], [1200000, false], [45, true], [3500000000, false]]);
  const p = numbersIn(PAGE[S[0].url]), has = t => hasNumber(numbersIn(t)[0], p); for (const t of ['1.2 ล้าน', '1.23 million', '12.4%', '12%', '1,234,567', '3,200', '2569', '2026', '3.2 พัน']) assert.equal(has(t), true, t); for (const t of ['1.3 ล้าน', '15%', '3,300', '2020', '1,234,568']) assert.equal(has(t), false, t);
});
test('sources: which sentence belongs to which link', () => {
  const c = claimsIn('# หัวข้อ\n1. ขายได้ 1,234,567 คัน [1] และมีพนักงาน 3,200 คน [2][3]\n- iPhone 17 ราคา 62,450 บาท ([ข่าว](https://b.test/y)) เมื่อ 19:30 น.\n| ปี | 2569 | [1] |\nไม่มีแหล่ง 999\n```\n555 [1]\n```\n**แหล่งที่มา**\n[1] [A](https://a.test/x) 888\n', S);
  assert.deepEqual(c.map(x => [x.nums.map(n => n.raw), x.urls.length]), [[['1,234,567'], 1], [['3,200'], 2], [['62,450'], 1], [['2569'], 1]]); assert.equal(worthChecking('a 12 [1] b 55 [2] c 77 [1]', S), true); assert.equal(worthChecking('a 12 [1]', S), false);
});
test('sources: wrong numbers are found; rounded, approximate and worked-out ones are left alone', async () => {
  const t = ['ปี 2569 ขายได้ 1.23 ล้านคัน เพิ่มขึ้น 12.4% [1]', 'ขายเพิ่มขึ้น 136,567 คัน จาก 1,098,000 เป็น 1,234,567 คัน [1]', 'โรงงานมีคนงาน 4,500 คน [1]', 'ทองบาทละ 63,450 บาท [2]', 'คนงานประมาณ 9,999 คน [1]', 'หน้านี้อ่านไม่ได้ 88 [3]', 'ร้านทองมี 3,200 ร้าน [2]', 'ข้อมูล 77 [ลิงก์](https://gone.test/q)'].join('\n'), r = await checkCites(t, S, open);
  assert.deepEqual(r.wrong.map(w => w.miss), [['4,500'], ['63,450'], ['3,200']]); assert.match(r.wrong[0].says, /3,200 workers/); assert.deepEqual(r.wrong[2].other, [S[0].url]); assert.deepEqual(r.dead, ['https://gone.test/q']); assert.deepEqual(r.unread, [S[2].url]);
  let asked = ''; const f = await fixCites(t, S, r, async (sys, q) => { asked = q; return 'ok {"fixes":[{"i":1,"text":"โรงงานมีคนงาน 3,200 คน [1]"},{"i":2,"text":"ทองบาทละ 64,000 บาท [2]"},{"i":3,"text":"ร้านทองมีมากกว่า 7,000 ร้าน [2]"}]}'; });
  assert.match(asked, /1\. Sentence: โรงงานมีคนงาน 4,500 คน \[1\]/); assert.match(asked, /Found on: \[1\]/); assert.equal(f.fixed, 2); assert.ok(f.text.includes('โรงงานมีคนงาน 3,200 คน [1]')); assert.ok(f.text.includes('ทองบาทละ 63,450'), 'a new number that is on no page is not accepted'); assert.match(citeNote(f, true), /63,450[\s\S]*gone\.test/); assert.equal((await fixCites(t, S, r, async () => { throw new Error('x'); })).text, t);
});
