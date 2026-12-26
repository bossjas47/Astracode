// ตรวจแหล่งอ้างอิง: อ่านประโยคกับลิงก์, เทียบตัวเลข (หน่วย ปี ปัดเศษ คำนวณ), ลิงก์ตาย, แก้เฉพาะประโยคที่ผิด
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, fakeWeb, makeEnv, readSSE } from './helpers.mjs';
import { checkCites, citeNote, claimsIn, fixCites, hasNumber, numbersIn, opener, worthChecking } from '../src/citecheck.js';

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
const put = (res, o) => res.write('data: ' + JSON.stringify(o) + '\n\n'), end = (res, why) => { put(res, { choices: [{ delta: {}, finish_reason: why }], usage: { prompt_tokens: 10, completion_tokens: 5 } }); res.end('data: [DONE]\n\n'); };
async function chat(replies, web) {
  let n = 0; const fm = await fakeModel((q, res) => { const s = replies[Math.min(n++, replies.length - 1)]; res.writeHead(200, { 'content-type': 'text/event-stream' }); if (Array.isArray(s)) { put(res, { choices: [{ delta: { tool_calls: [{ index: 0, id: 'c' + n, type: 'function', function: { name: s[0], arguments: JSON.stringify(s[1]) } }] } }] }); return end(res, 'tool_calls'); } put(res, { choices: [{ delta: { content: s } }] }); end(res, 'stop'); });
  const real = globalThis.fetch, w = fakeWeb(web), fake = globalThis.fetch; globalThis.fetch = (u, i) => (String(u?.url || u).startsWith('http://127.0.0.1') ? real(u, i) : fake(u, i)); const t = await makeEnv({ K: 'k' }), u = await t.user(), m = addModel(t.DB, { name: 'C', base_url: fm.url }), plan = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6 }), db = t.DB.raw; await t.json('/api/version'); db.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id); db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'ยอดขายรถของ A เท่าไหร่' } })); await Promise.all(t.ctx.pending); w.end(); let s = ''; for (const e of ev) { if (e.cut) s = s.slice(0, s.length - e.cut); if (e.t) s += e.t; }
  return { ev, fm, shown: s, saved: db.prepare("SELECT content FROM messages WHERE role='assistant'").get().content, step: ev.filter(e => e.step?.k === 'cite').at(-1)?.step };
}
const HTML = `<!doctype html><title>Cars</title><main><h1>Annual report</h1>${'<p>In 2026 the company sold 1,234,567 cars, up 12.4% from 1,098,000 in 2025. The factory in Rayong has 3,200 workers and opened in 2019.</p>'.repeat(4)}</main>`;
test('Chat: an answer that cites pages is checked before it ends, one wrong sentence is corrected, the rest is left as it was', async () => {
  const A = 'ปี 2026 ขายได้ 1,234,567 คัน เพิ่มขึ้น 12.4% [รายงาน](https://a-cars.com/report)\nโรงงานมีคนงาน 4,500 คน [รายงาน](https://a-cars.com/report)\nจบ', FIXED = JSON.stringify({ fixes: [{ i: 1, text: 'โรงงานมีคนงาน 3,200 คน [รายงาน](https://a-cars.com/report)' }] });
  const c = await chat([['web_fetch', { url: 'https://a-cars.com/report' }], A, FIXED], { 'https://a-cars.com/report': [200, 'text/html', HTML] }); assert.ok(c.ev.find(e => e.done), JSON.stringify(c.ev.at(-1)));
  assert.match(c.saved, /1,234,567 คัน[^]*คนงาน 3,200 คน[^]*จบ/); assert.ok(!c.saved.includes('4,500')); assert.equal(c.shown.replace(/[\u2063\u0001]/g, '').trim(), c.saved.replace(/[\u2063\u0001]/g, '').trim(), 'the page shows what is saved'); assert.deepEqual([c.step.st, c.step.n, c.step.fx], ['ok', 0, 1]); assert.equal(c.fm.hits.length, 3); assert.match(JSON.stringify(c.fm.hits[2].body.messages), /4,500[^]*3,200 workers/);
  const good = await chat([['web_fetch', { url: 'https://a-cars.com/report' }], A.replace('4,500', '3,200'), 'x'], { 'https://a-cars.com/report': [200, 'text/html', HTML] }); assert.equal(good.fm.hits.length, 2, 'nothing wrong: no extra model call'); assert.ok(!good.saved.includes('> ')); assert.equal(good.step.n, 0);
  const plain = await chat(['สวัสดีครับ มี 3 ข้อ 12 24 36'], {}); assert.equal(plain.step, undefined); assert.equal(plain.fm.hits.length, 1);
});
test('a date or number that stands only in the corner of a page (side list, footer, page data) counts as being on the page', async () => {
  const page = `<!doctype html><title>Release</title><head><script type="application/ld+json">{"datePublished":"2024-04-24"}</script></head><body><main><h1>Release notes</h1>${'<p>The new version brings a faster start and a built-in test runner for everybody who writes servers.</p>'.repeat(8)}</main><aside>Last updated Apr 24, 2024 · Reading time 6 min</aside><footer>Call 0 2345 6789</footer></body>`, w = fakeWeb({ 'https://rel.example/v22': [200, 'text/html', page] });
  try { const { readLinks } = await import('../src/ai.js'), open = opener(readLinks), r = await checkCites('It came out on April 24, 2024 and reads in 6 minutes [notes](https://rel.example/v22). It has 900 modules [notes](https://rel.example/v22).', [], open); assert.deepEqual(r.wrong.map(x => x.miss), [['900']], JSON.stringify(r.wrong)); assert.ok(!r.wrong[0].says.includes('datePublished')); assert.equal((await readLinks('https://rel.example/v22'))[0].seen, undefined, 'only the check gets the whole page'); } finally { w.end(); }
});
