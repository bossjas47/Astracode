// ภาษาอังกฤษเป็นค่าเริ่มต้นของเว็บ: ข้อความบนหน้าที่คนเจอบ่อยต้องแปลครบ (รวมข้อความที่มีตัวเลขหรือชื่อแทรก) ด้วยตัวแปลตัวจริงของหน้าเว็บ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), window = { LANG: 'en' };
new Function('window', src('i18n-en.js'))(window);
const read = texts => { // หน้าจำลองที่มีแค่ข้อความ แล้วให้ i18n.js แปล
  const parent = { closest: () => null }, nodes = texts.map(t => ({ nodeType: 3, nodeValue: t, parentElement: parent }));
  const document = { title: '', documentElement: {}, body: { nodeType: 1, closest: () => null, hasAttribute: () => false, childNodes: nodes } };
  new Function('window', 'document', 'MutationObserver', 'addEventListener', src('i18n.js'))(window, document, class { observe() {} }, () => {});
  return nodes.map(n => n.nodeValue);
};

test('English: menus and panels that change with numbers or names are translated as a whole', () => {
  const out = read(['ให้ AI ทำงานที่ไหน: เบราว์เซอร์', 'รีเซ็ตใน 3 ชม. · 23 Dec 2026, 17:47', 'รีเซ็ตใน 12 นาที · 23 Dec 2026, 14:59', 'รีเซ็ตใน 30 วัน · 22 Jan 2027, 13:47', 'AI จำบทสนทนาได้อีก 98% (ใช้ 2.0k จาก 128.0k token) · แตะดูรายละเอียด',
    'Context เหลือ 98%', 'session นี้ทำงานแบบ Normal Chat · แตะเพื่อเริ่ม session ใหม่ที่อื่น', 'session นี้ทำงาน: Kyber Cloud · แตะเพื่อเริ่ม session ใหม่ที่อื่น', 'session ใหม่บน Kyber Harness', '/30 วัน · หักจาก Wallet (มี ฿150)', 'แนะนำ · มาตรฐาน คุ้มลิมิต เหมาะกับงานทั่วไป']);
  for (const t of out) assert.doesNotMatch(t, /[ก-ฺเ-๛]/, 'still Thai: ' + t);
  assert.equal(out[0], 'Where the AI works: Browser'); assert.equal(out[1], 'Resets in 3 h · 23 Dec 2026, 17:47'); assert.equal(out[4], "Room left in the AI's memory of this chat: 98% (used 2.0k of 128.0k tokens) · Tap for details");
  assert.equal(read(['ทดสอบข้อความที่ไม่มีในพจนานุกรม เบราว์เซอร์'])[0], 'ทดสอบข้อความที่ไม่มีในพจนานุกรม เบราว์เซอร์'); // แปลไม่ครบ = คงไทยทั้งก้อน ไม่ปนกัน
});

test('English: every place the AI can work in has a full English description', () => {
  const env = src('app.js').match(/const ENVS = \{([\s\S]*?)\n\};/)[1], texts = [...env.matchAll(/'([^']*[ก-๛][^']*)'/g)].map(m => m[1]); assert.ok(texts.length >= 5);
  for (const [i, t] of read(texts).entries()) assert.doesNotMatch(t, /[ก-ฺเ-๛]/, texts[i]);
});
