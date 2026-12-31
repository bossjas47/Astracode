// ความยาวที่ลูกค้าสั่งเป็นตัวเลข: นับก่อนส่ง เกินแล้วให้เขียนใหม่หนึ่งครั้ง
import assert from 'node:assert/strict';
import test from 'node:test';
import { askedLength, askShorter, overLength } from '../src/howlong.js';
import { addModel, addPlan, fakeModel, makeEnv, readSSE } from './helpers.mjs';

const say = (t, before) => { const a = askedLength(t, before); return a && `${a.unit}:${a.n}${a.cap ? ':cap' : ''}`; }, long = 'คืนนั้นฝนตกหนัก ลมพัดป้ายปั๊มจนเอียง '.repeat(20);

test('orders about the length of the answer are read, in Thai and in English', () => {
  for (const [t, want] of [['เขียนคำอวยพรวันเกิดให้คุณแม่ 3 บรรทัด ห้ามมีคำว่า สุขภาพ', 'line:3'], ['เขียนประกาศตามหาแมวหาย ไม่เกิน 300 ตัวอักษร ส่งมาแค่ตัวประกาศ', 'char:300:cap'], ['ยาวไป เอาแค่สัปดาห์แรก ไม่เกิน 5 บรรทัด', 'line:5:cap'], ['สรุปให้หน่อย ไม่เกินห้าบรรทัด', 'line:5:cap'], ['สรุปข่าวนี้ให้ไม่เกิน ๑๐๐ คำ', 'word:100:cap'], ['write a birthday wish in 3 lines', 'line:3'], ['Summarise it in no more than 80 words', 'word:80:cap'], ['ด่าแก้วกาแฟที่หกใส่คีย์บอร์ดให้หน่อย 3 บรรทัด ไม่ต้องเกริ่น', 'line:3']]) assert.equal(say(t), want, t);
  assert.equal(say('เอาใหม่ สั้นกว่าเดิมครึ่งนึง แล้วจบแบบหักมุม', long), 'half:' + Math.round([...long.trim()].length / 2)); assert.match(say('ขอสั้นกว่านี้', long), /^less:/); assert.match(say('make it half as long', long), /^half:/);
});

test('numbers about something else are left alone', () => {
  for (const t of ['สรุปข้อดีของการนอนเร็วเป็น 4 ข้อ ข้อละไม่เกิน 60 ตัวอักษร', 'อธิบาย 3 เรื่อง แต่ละเรื่องไม่เกิน 2 บรรทัด', 'ขอ 5 ข้อ 2 บรรทัดต่อข้อ', 'ไฟล์นี้มี 300 บรรทัด ช่วยหาบั๊กให้หน่อย', 'แปล 3 บรรทัดนี้ให้หน่อย', 'แก้โค้ด 20 บรรทัดนี้ให้หน่อย', 'ทำไมรหัสผ่านไม่เกิน 20 ตัวอักษร', 'เขียนเรื่องสั้น 1,000 คำ', 'ตอบ 2 คำถามนี้ให้หน่อย', 'ราคาถูกกว่าตลาดครึ่งนึง ซื้อดีไหม', 'give me 5 words that rhyme with sun', 'สวัสดี', '', 'สรุป 3 บรรทัดแรกให้หน่อย', 'คิดแคปชัน 3 บรรทัด มา 5 แบบ', 'คิดสโลแกนไม่เกิน 2 บรรทัด', 'write 3 captions of 2 lines']) assert.equal(say(t, long), null, t);
  assert.equal(say('เอาใหม่ สั้นลงครึ่งนึง', 'สั้นอยู่แล้ว'), null); assert.equal(say('เอาใหม่ สั้นลงครึ่งนึง', '```js\n' + 'a();\n'.repeat(90) + '```'), null); assert.equal(say('ไม่เกิน 5 บรรทัด ' + 'ก'.repeat(1300)), null);
});

test('half of something else, and a length that belongs to only one part of the order', () => {
  for (const t of ['ถ้าลดราคาครึ่งหนึ่งจะเหลือกำไรเท่าไร', 'ลดราคาครึ่งหนึ่งดีไหม', 'ย่อรูปนี้ลงครึ่งหนึ่ง', 'ทำยังไงให้ประชุมสั้นลง', 'เหลือลูกค้าครึ่งเดียวต้องทำอะไรก่อน', 'ขอสั้นลงครึ่งนึง แล้วแปลเป็นอังกฤษด้วย', 'how do I make the queue shorter', 'cut the price in half']) assert.equal(say(t, long), null, t);
  for (const t of ['เขียนรีวิวไม่เกิน 100 คำ แล้วแปลเป็นอังกฤษด้วย', 'เขียนคำคม 2 บรรทัด พร้อมคำอธิบาย', 'write a review in at most 80 words and explain why it works']) assert.equal(say(t), null, t);
  for (const t of ['ตัดเหลือครึ่งนึง', 'ลดเนื้อหาลงครึ่งหนึ่ง', 'ลดความยาวลงครึ่งนึง', 'ย่อให้เหลือครึ่งเดียว']) assert.match(say(t, long) || '', /^half:/, t);
  assert.equal(say('อธิบายว่าทำไมท้องฟ้าเป็นสีฟ้า พร้อมยกตัวอย่าง ไม่เกิน 2 บรรทัด'), 'line:2:cap', 'the limit comes after everything it covers');
});

test('counting: what the reader sees, not marks or the buttons under the answer', () => {
  const l3 = askedLength('เขียนกลอน 3 บรรทัด'), c = askedLength('ตั้งชื่อร้านขนมให้หน่อย ชื่อไม่เกิน 20 ตัวอักษร'), h = askedLength('สั้นลงครึ่งนึง', long);
  assert.equal(overLength(l3, 'หนึ่ง\nสอง\nสาม\n\n```followups\n- อีกแบบ\n- สั้นกว่านี้\n```'), null); assert.match(overLength(l3, 'หนึ่ง\nสอง\nสาม\n\nอยากได้แบบอื่นบอกได้นะ').say, /asked for 3 lines; yours has 4/); assert.ok(overLength(l3, 'ยาวมาก '.repeat(120)), 'three "lines" that fill the screen');
  assert.equal(c && overLength(c, '1. ครัวบ้านสวน\n2. หวานใจ\n3. ขนมปังอุ่น'), null, 'each choice is counted by itself'); assert.ok(overLength(askedLength('เขียนประกาศ ไม่เกิน 40 ตัวอักษร'), 'ก'.repeat(55)));
  assert.equal(overLength(h, long.slice(0, long.length * .55)), null); assert.match(overLength(h, long).say, /half as long[\s\S]*should have about/); assert.equal(overLength(null, 'x'), null); assert.match(askShorter('X.'), /reply with exactly ✓$/);
});

test('chat: an answer that is too long is written again once, and the screen gets the short one; ✓ keeps it; a right one costs no extra call', async () => {
  let plan = [], got = []; const fm = await fakeModel((req, res, body) => { got.push(body.messages.at(-1).content); fm.sse(res, plan.shift() ?? 'extra'); });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const m = addModel(t.DB, { name: 'Main', api_model: 'm', base_url: fm.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async (text, list) => { plan = list; got = []; const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: m.id } })); for (const x of t.ctx.pending) await x; let o = ''; for (const e of ev) { if (e.cut) o = o.slice(0, -e.cut); if (e.t) o += e.t; } return { text: o.replace(/\u2063/g, '').trim(), saved: t.DB.raw.prepare("SELECT content FROM messages WHERE role='assistant' ORDER BY id DESC").get().content.replace(/\u2063/g, '').trim(), calls: got.length }; };
  const four = 'สุขสันต์วันเกิดครับแม่\nขอให้แม่ยิ้มได้ทุกวัน\nขอบคุณที่อยู่ข้างกัน\n\nอยากได้แบบซึ้งกว่านี้บอกได้นะครับ', three = 'สุขสันต์วันเกิดครับแม่\nขอให้แม่ยิ้มได้ทุกวัน\nขอบคุณที่อยู่ข้างกันเสมอ';
  let r = await ask('เขียนคำอวยพรวันเกิดให้คุณแม่ 3 บรรทัด', [four, three]); assert.equal(r.calls, 2); assert.equal(r.text, three); assert.equal(r.saved, three); assert.match(got[1], /asked for 3 lines; yours has 4/); assert.match(t.DB.raw.prepare("SELECT detail FROM events WHERE kind='chatcheck' ORDER BY id DESC").get().detail, /^length line:3 4>ok$/);
  r = await ask('เขียนคำอวยพรวันเกิดให้คุณแม่ 3 บรรทัด', [four, '✓']); assert.equal(r.text, four); r = await ask('เขียนคำอวยพรวันเกิดให้คุณแม่ 3 บรรทัด', [three]); assert.equal(r.calls, 1);
  r = await ask('เขียนคำอวยพรวันเกิดให้คุณแม่ 3 บรรทัด', [four, four + '\nอีกบรรทัด']); assert.equal(r.text, four, 'a second try that is no better is dropped'); fm.close();
});
