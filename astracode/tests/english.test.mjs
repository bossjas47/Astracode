// ภาษาอังกฤษเป็นค่าเริ่มต้นของเว็บ: ข้อความบนหน้าที่คนเจอบ่อยต้องแปลครบ (รวมข้อความที่มีตัวเลขหรือชื่อแทรก) ด้วยตัวแปลตัวจริงของหน้าเว็บ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pageTexts } from './pagetexts.mjs';
const src = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), window = { LANG: 'en' };
new Function('window', src('i18n-en.js'))(window);
new Function('window', src('i18n-en2.js'))(window);
const read = texts => { // หน้าจำลองที่มีแค่ข้อความ แล้วให้ i18n.js แปล
  const parent = { closest: () => null }, nodes = texts.map(t => ({ nodeType: 3, nodeValue: t, parentElement: parent }));
  const document = { title: '', documentElement: {}, body: { nodeType: 1, closest: () => null, hasAttribute: () => false, childNodes: nodes } };
  new Function('window', 'document', 'MutationObserver', 'addEventListener', src('i18n.js'))(window, document, class { observe() {} }, () => {});
  return nodes.map(n => n.nodeValue);
};

test('English: menus and panels that change with numbers or names are translated as a whole', () => {
  const out = read(['ให้ AI ทำงานที่ไหน: เบราว์เซอร์', 'รีเซ็ตใน 3 ชม. · 23 Dec 2026, 17:47', 'รีเซ็ตใน 12 นาที · 23 Dec 2026, 14:59', 'รีเซ็ตใน 30 วัน · 22 Jan 2027, 13:47', 'AI จำบทสนทนาได้อีก 98% (ใช้ 2.0k จาก 128.0k token) · แตะดูรายละเอียด',
    'Context เหลือ 98%', 'session นี้ทำงานแบบ Normal Chat · แตะเพื่อเริ่ม session ใหม่ที่อื่น', 'session นี้ทำงาน: Kyber Cloud · แตะเพื่อเริ่ม session ใหม่ที่อื่น', 'session ใหม่บน Kyber Harness', '/30 วัน · หักจากเครดิต (มี ฿150)', 'แนะนำ · มาตรฐาน คุ้มลิมิต เหมาะกับงานทั่วไป']);
  for (const t of out) assert.doesNotMatch(t, /[ก-ฺเ-๛]/, 'still Thai: ' + t);
  assert.equal(out[0], 'Where the AI works: Browser'); assert.equal(out[1], 'Resets in 3 h · 23 Dec 2026, 17:47'); assert.equal(out[4], "Room left in the AI's memory of this chat: 98% (used 2.0k of 128.0k tokens) · Tap for details");
  assert.equal(read(['ทดสอบข้อความที่ไม่มีในพจนานุกรม เบราว์เซอร์'])[0], 'ทดสอบข้อความที่ไม่มีในพจนานุกรม เบราว์เซอร์'); // แปลไม่ครบ = คงไทยทั้งก้อน ไม่ปนกัน
});

test('English: every place the AI can work in has a full English description', () => {
  const env = src('app.js').match(/const ENVS = \{([\s\S]*?)\n\};/)[1], texts = [...env.matchAll(/'([^']*[ก-๛][^']*)'/g)].map(m => m[1]); assert.ok(texts.length >= 5);
  for (const [i, t] of read(texts).entries()) assert.doesNotMatch(t, /[ก-ฺเ-๛]/, texts[i]);
});

test('English: whole texts with a value inside keep the value, and short ones only take numbers', () => {
  const pairs = [['เฉลี่ย 34 / วัน', 'Average 34 a day'], [' แชร์ เมนู.docx เป็นลิงก์ ', ' Share เมนู.docx as a link '], ['5 ตัว', '5 AIs'], ['การใช้', 'Usage'], ['🎁 แถม Claude Eco เหลือ ≈ $1.20 · ใช้ได้ถึง 3 Jan', '🎁 Claude Eco gift: ≈ $1.20 left · until 3 Jan'], ['ใช้ไป 1.2k (30%)', '1.2k used (30%)'],
    ['รอบที่ 2/6 · อ่าน a.js, เมนู.md +2 · 12 วินาที', 'Round 2/6 · reading a.js, เมนู.md +2 · 12 seconds'], ['รอบที่ 3/6 · ตรวจงานที่แก้ · 4 วินาที', 'Round 3/6 · Checking the changes · 4 seconds'], ['คำขอไม่ถูกต้อง (ต้องเป็น JSON)', 'The request is not valid (it must be JSON)'], ['เปิดเครื่องบนคลาวด์ไม่สำเร็จ: timeout', 'Could not start the cloud computer: timeout'],
    ['ช่วยกันทำหลาย ตัว', 'ช่วยกันทำหลาย ตัว'], ['เพื่อนของฉันแชร์รูปให้ดู', 'เพื่อนของฉันแชร์รูปให้ดู'], ['คิว ซักผ้า', 'คิว ซักผ้า'], ['คิว 3', 'Line 3'], ['ใช้ไป ฿12.50', '฿12.50 used']]; // ชื่อที่ลูกค้าตั้งเอง: ไม่ใช่ข้อความของระบบ ห้ามแปลครึ่ง ๆ
  assert.deepEqual(read(pairs.map(p => p[0])), pairs.map(p => p[1]));
});

test('English: every whole text has as many values as its English, and no Thai is left in it', () => {
  const W = window.I18N_WHOLE, n = x => x.split('#').length; assert.ok(Object.keys(W).length > 1200);
  for (const [th, en] of Object.entries(W)) { assert.equal(n(en), n(th), th); assert.doesNotMatch(en, /[ก-ฺเ-๛]/, th); assert.match(th, /[ก-ฺเ-๛]/, th); }
});

test('English: the invite text, the long-input prices and the Arena question box, exactly as the live site shows them', () => {
  const out = read(['เพื่อนสมัครผ่านลิงก์นี้ แล้วจ่ายเงินครั้งแรก รับเครดิตคนละ ฿25 · Affiliate: รับค่าคอม 10% ทุกครั้งที่คนที่คุณชวนจ่ายเงิน เข้าเป็นเครดิตอัตโนมัติ', 'input ตั้งแต่ 272K token ต่อคำขอ: Input/Cache ×2.01 · Output ×1.5', 'พิมพ์คำถามหรืองานที่อยากให้ลอง เช่น เขียนแคปชันขายกาแฟ 3 แบบ']);
  assert.equal(out[0], 'When a friend signs up with this link and pays for the first time, you both get ฿25 credit · Affiliate: earn 10% each time someone you invited pays, added to your credit');
  assert.equal(out[1], 'From 272K input tokens per request: Input/Cache ×2.01 · Output ×1.5'); assert.doesNotMatch(out[2], /[ก-ฺเ-๛]/);
});

test('English: no text on a page is glued together from pieces ("In progressTask", seen by a customer on 25 Dec)', () => {
  const D = window.I18N_EN, marked = { LANG: 'en', I18N_WHOLE: window.I18N_WHOLE, I18N_EN: Object.fromEntries(Object.entries(D).map(([k, v]) => [k, '\u0003' + v + '\u0004'])) }; // ทำเครื่องหมายรอบทุกชิ้น จะได้เห็นว่าชิ้นไหนชนกัน
  new Function('window', 'document', 'MutationObserver', 'addEventListener', src('i18n.js'))(marked, { documentElement: {}, title: '', body: null }, class { observe() {} }, () => {});
  const glued = t => { const o = marked.i18nText(t); return !/[ก-ฺเ-๛]/.test(o) && /[\w)%]\u0004\u0003[\w(]/.test(o); };
  assert.ok(glued('ไฟล์แพลน') && !glued('ไฟล์ แพลน'), 'the check itself must see two pieces that touch');
  const tries = s => s.includes('\u0001') ? [s, s.replace(/\u0001(?=[^\u0001]*$)/, '')].flatMap(x => ['3', 'abc'].map(v => x.replaceAll('\u0001', v).trim())) : [s]; // ค่าที่แทรก: ตัวเลข คำ และส่วนท้ายที่บางครั้งว่าง
  const own = new Set(src('dex.js').split('\n').flatMap((l, i) => l.includes('const TH = {') ? [0, 1, 2].map(k => 'dex.js:' + (i + 1 + k)) : [])); assert.equal(own.size, 3, 'the Thai word list of OpenDex'); // แสดงเฉพาะหน้าไทย
  const all = pageTexts(); assert.ok(all.length > 4000, 'texts found: ' + all.length);
  const bad = all.filter(({ s, at }) => !own.has(at) && tries(s).every(glued));
  assert.deepEqual([...new Set(bad.map(b => `${b.at} ${b.s.replaceAll('\u0001', '#')}`))], [], 'give each of these a whole translation in public/i18n-en2.js');
});

test('English: pieces that touch get a space, and the more exact whole text wins', () => {
  assert.deepEqual(read(['กำลังทำงาน', 'Agent กำลังทำงาน', 'เปิดไฟล์', 'ไฟล์A', 'ชวนแล้ว 5 คน', 'ชวนแล้ว 5 คน · จ่ายแล้ว 2 คน', 'งานระบบ']), ['Working', 'The Agent is working', 'Open file', 'File A', '5 invited', '5 invited · 2 paid', 'Task System']);
  assert.deepEqual(read(['AI กำลังเขียน…', 'AI กำลังคิด…', 'กำลังเตรียมขั้นต่อไป…', 'คิดไป 5 วินาที']), ['The AI is writing…', 'The AI is thinking…', 'Getting ready for the next step…', 'Thought for 5 s']); // แถบสถานะเติม … ท้ายข้อความเอง
});

test('หน้าต่างยืนยัน: ทุกป้ายปุ่มและหัวข้อภาษาอังกฤษที่โค้ดส่งให้ confirmSheet / promptSheet มีคำไทยสำหรับหน้าไทย', () => {
  const dir = new URL('../public/', import.meta.url), app = readFileSync(new URL('app.js', dir), 'utf8'), th = new Function('return ' + /const SHEET_TH = (\{[\s\S]*?\});/.exec(app)[1])(), miss = []; let n = 0;
  for (const f of readdirSync(dir).filter(x => /\.js$/.test(x) && !/^(i18n-en|node-runner)/.test(x))) {
    const s = readFileSync(new URL(f, dir), 'utf8');
    for (const m of s.matchAll(/\b(?:confirmSheet|promptSheet)\(/g)) {
      let j = m.index + m[0].length, d = 1, q = ''; const from = j; // จบวงเล็บของการเรียกครั้งนั้น ข้ามวงเล็บที่อยู่ในข้อความ
      for (; j < s.length && d && j < from + 3000; j++) { const c = s[j]; if (q) { if (c === '\\') j++; else if (c === q) q = ''; } else if (c === "'" || c === '"' || c === '`') q = c; else if (c === '(') d++; else if (c === ')') d--; }
      for (const [, w] of s.slice(from, j).matchAll(/\b(?:ok|cancel|title): '([A-Za-z][A-Za-z ]*)'/g)) { n++; if (!th[w] && !['Commit', 'Google'].includes(w)) miss.push(`${f}: ${w}`); }
    }
  }
  assert.ok(n > 30, 'หาไม่เจอ ' + n); assert.deepEqual([...new Set(miss)], [], 'เพิ่มคำไทยของป้ายเหล่านี้ใน SHEET_TH ของ public/app.js');
});
