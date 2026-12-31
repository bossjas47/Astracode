// try_people: คนแปดแบบลองทำงานเดียวกันบนหน้าเว็บ (ในเทสต์ใช้ของแทนเบราว์เซอร์)
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { loadWorker, makeEnv } from './helpers.mjs';
await loadWorker(); await import('../src/worker.js');
const { fitChat, fitCode } = await import('../src/chatkit.js'), { PEOPLE, sum, tryPeople } = await import('../src/trypeople.js');
const F = o => new Map(Object.entries(o)), base = { start: ['สั่งซื้อ'], end: { lines: ['ขอบคุณค่ะ'] }, calls: [], errs: [] }, one = (who, o = {}) => ({ who, hard: [], good: [], end: { lines: ['ขอบคุณค่ะ'] }, calls: [], ...o }), box = result => ({ asked: [], async script(code) { this.asked.push(code); return Response.json({ success: true, result }); }, async closeSession() {} });
const STEPS = [{ do: 'fill', on: 'เบอร์โทร', text: '0812345678' }, { do: 'click', on: 'ยืนยัน' }, { do: 'expect', text: 'ขอบคุณ' }];

test('offered when the user talks about who can use the page, not for every page', () => {
  const p = F({ 'index.html': '<button>x' }); assert.deepEqual(fitCode(p), []); for (const s of ['ผู้สูงอายุใช้หน้านี้ได้ไหม', 'ลองเป็นผู้ใช้หลายแบบให้หน่อย', 'check accessibility of this page', 'หน้านี้ใช้ยากไหม', 'ลองใช้คีย์บอร์ดอย่างเดียวสั่งซื้อได้ไหม', 'ฝรั่งใช้เว็บนี้รู้เรื่องไหม']) assert.deepEqual(fitCode(p, { asked: s }), ['try_people'], s); assert.ok(fitCode(p, { asked: 'ทดสอบว่าคนใช้เน็ตช้าสมัครสมาชิกได้ไหม' }).includes('try_people')); assert.ok(!fitCode(F({ 'a.js': 'x' }), { asked: 'ผู้สูงอายุ' }).includes('try_people'));
  const c = s => fitChat({ hist: [{ role: 'user', content: s }] }).includes('try_people'); assert.ok(c('ช่วยดู https://kyber.example/s/shop ว่าผู้สูงอายุใช้ได้ไหม')); for (const s of ['อาหารสำหรับผู้สูงอายุ', 'เน็ตช้ามากวันนี้', 'สวัสดี', 'https://a.example คืออะไร']) assert.ok(!c(s), s);
});
test('the same trouble in several steps is one line, and what untidy typing did is told', () => {
  const j = sum(one('elder', { hard: [{ s: 'the text of "ก" is cut off', n: 2 }, { s: 'the text of "ข" is cut off', n: 3 }] }), base); assert.equal(j.stuck, ''); assert.equal(j.hard.length, 1); assert.match(j.hard[0], /"ก", "ข"[^]*steps 2, 3/); assert.match(sum({ who: 'slow', dead: 'timeout' }, base).stuck, /did not open/); assert.ok(sum({ who: 'slow', late: 1, hard: [], good: [] }, base).none);
});
test('try_people: asks for the steps, never opens a site of somebody else, tells who got stuck and why', async () => {
  const t = await makeEnv({ K: 'k' }), u = await t.user(), go = (a, B, files = F({ 'index.html': '<p>x' })) => tryPeople(a, { env: { ...t.env, BROWSER: B }, who: 'u' + u.id, uid: u.id, paid: true, sees: true, files });
  assert.match((await go({ steps: STEPS }, undefined)).result, /not available/); assert.match((await go({}, box({}))).result, /give the steps/); assert.match((await go({ steps: STEPS, url: 'https://other.example/' }, box({}))).result, /try_people|site of/i);
  let B = box({ base: { ...base, stuck: { n: 2, name: 'click "ยืนยัน"', why: 'there is no such button' } }, pic: 'QUJD' }), r = await go({ steps: STEPS }, B); assert.match(r.result, /without any difficulty already gets stuck at step 2/); assert.deepEqual(r.step, { of: 0, halt: 2 });
  B = box({ base, res: [one('elder', { hard: [{ s: 'small text', n: 1 }] }), one('keyboard', { stuck: { n: 2, name: 'click "ยืนยัน"', why: 'the Tab key never gets to "ยืนยัน"' } })], pic: 'QUJD' }); r = await go({ steps: STEPS, people: ['elder', 'keyboard', 'nobody'] }, B); assert.ok(r.ok, r.result); assert.deepEqual(r.step, { of: 2, broke: 1 }); assert.match(r.result, /^1 of 2 people got stuck, 1 more had trouble/); assert.match(r.result, /keyboard[^\n]*STUCK[^\n]*Tab key/); assert.equal(r.pics.length, 1); assert.match(B.asked[0], /"people":\["elder","keyboard"\]/);
  assert.doesNotMatch(B.asked[0], /\bO_[A-Z]+\b/, 'every part the browser needs is filled in'); new Function('return async (page, context, browser) => {' + B.asked[0].replace(/^export default/m, 'const _ =').replace(/^import [^\n]*$/gm, '') + '\n}'); assert.match(B.asked[0], /ArrowDown/, 'radio buttons and tabs are walked with the arrow keys');
  r = await go({ steps: STEPS }, box({ base, res: Object.keys(PEOPLE).map(k => one(k)), pic: '' })); assert.match(r.result, /^All 8 people got it done/); assert.deepEqual(r.step, { of: 8, broke: 0 });
});
