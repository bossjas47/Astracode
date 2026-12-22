// โมเดลพิมพ์วลีเดิมวนไม่หยุด: จับได้เร็ว ไม่จับของที่ซ้ำได้จริง ตัดส่วนที่ซ้ำแล้วตอบใหม่ให้ลูกค้า
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';
import { repeatTail, stuckAt, stuckWatch, trimTail, wantsRepeat } from '../src/stuck.js';

const GOOD = 'ร้านกาแฟเปิดใหม่ควรเริ่มจากเมนูสั้น ๆ ก่อน แล้วค่อยเพิ่มตามที่ลูกค้าถามหา ';
// ป้อนทีละก้อนเหมือนสตรีม คืนความยาวตอนที่จับได้และจุดที่ตัด
const feed = (text, ask = '', step = 7) => { const w = stuckWatch(ask); for (let i = step; i < text.length + step; i += step) { const at = w(text.slice(0, i)); if (at >= 0) return { seen: Math.min(i, text.length), at }; } return null; };

test('a phrase that repeats without end is caught within a few hundred characters and cut after its first copy', () => {
  for (const unit of ['พอ ', 'ญาติห้า ', 'ขอโทษนะ ไม่ใช่แบบนั้น — ', 'I cannot stop. ', 'ฮ่า', 'the cat sat on the mat and then went back to where it had been before, ']) {
    const r = feed(GOOD + unit.repeat(400)); assert.ok(r, unit);
    assert.ok(r.seen - GOOD.length < 300 + unit.length * 7 + 80, `${unit}: caught after ${r.seen - GOOD.length}`);
    assert.ok(r.at >= GOOD.length && r.at <= GOOD.length + unit.length * 2, `${unit}: cut at ${r.at - GOOD.length}`);
  }
});
test('a loop is still caught when the model slips now and then', () => {
  const slip = Array.from({ length: 12 }, (_, i) => 'ขอโทษที ไม่ใช่ — '.repeat(24) + 'ขอโทด' + i + ' ').join('');
  const r = feed(GOOD + slip); assert.ok(r && r.seen < 700, JSON.stringify(r));
});
test('text that repeats for a good reason is left alone', () => {
  const rows = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('\n');
  for (const [name, text, ask] of [
    ['ordinary Thai prose', Array.from({ length: 80 }, (_, i) => GOOD.replace('เมนู', 'เมนูที่ ' + i)).join('')],
    ['numbered list with the same wording', rows(120, i => `${i + 1}. ตรวจความเรียบร้อยของห้องแล้วเซ็นชื่อ`)],
    ['table with similar rows', '| วัน | งาน | สถานะ |\n|---|---|---|\n' + rows(60, i => `| ${i + 1} | ออกกำลังกาย 30 นาที | ยังไม่เริ่ม |`)],
    ['blank form lines', rows(30, () => '| ________________ | ________________ | ________ |')],
    ['a long rule', GOOD + '\n' + '-'.repeat(900)],
    ['a few laughs', GOOD + '5'.repeat(120) + ' ' + 'ฮ่า'.repeat(40)],
    ['song with a repeated line', rows(8, () => 'โอ้เธอ กลับมาหาฉันสักที') + '\nจบเพลง'],
    ['signature lines', rows(12, () => 'ลงชื่อ ........................ กรรมการ')],
    ['tile map in code', '```js\nconst map = [\n' + rows(60, () => '  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],') + '\n];\n```'],
    ['repeated markup in code', '```html\n' + rows(150, () => '<div class="star"></div>') + '\n```'],
    ['the user asked for it', 'รักนะ '.repeat(500), 'พิมพ์คำว่ารักนะ 500 ครั้ง'],
    ['the user asked for it in English', 'I will be good. '.repeat(100), 'write "I will be good" 100 times'],
  ]) assert.equal(feed(text, ask), null, name);
  assert.ok(wantsRepeat('พิมพ์คำว่ารัก ซ้ำๆ') && wantsRepeat('repeat after me') && wantsRepeat('เขียน 20 บรรทัด')); assert.ok(!wantsRepeat('เล่าเรื่องผีให้ฟังหน่อย'));
});
test('even requested or coded repetition stops once it has filled 6,000 characters', () => {
  assert.ok(feed('รักนะ '.repeat(3000), 'พิมพ์คำว่ารักนะ 500 ครั้ง')?.seen < 6300);
  assert.ok(feed('```js\nconst a = [' + '0, '.repeat(5000))?.seen < 6300);
});
test('helpers: the found unit, the check every 64 characters, and a cut that never crosses a thinking mark', () => {
  const r = repeatTail('abc' + 'hello there '.repeat(30)); assert.equal(r.unit.length, 12); assert.equal(stuckAt('สั้น'), -1);
  const w = stuckWatch(''); const loop = 'พอ '.repeat(300); assert.ok(w(loop) >= 0); assert.equal(w(loop + 'พอ'), -1, 'not checked again until 64 more characters');
  assert.equal(trimTail('หนึ่ง##สองสาม', 3, 0, '##'), 'หนึ่ง##สอง'); assert.equal(trimTail('หนึ่ง##สอง', 99, 0, '##'), 'หนึ่ง##'); assert.equal(trimTail('หนึ่งสอง', 99, 5, '##'), 'หนึ่ง');
});

// ---------- ทั้งเส้นทาง: โมเดลปลอมที่วน ----------
const stream = (res, pieces, { th = '', end = 'stop', hold = false } = {}) => { // hold = ไม่มีวันจบเอง ต้องถูกตัดสาย
  res.writeHead(200, { 'content-type': 'text/event-stream' }); const d = delta => res.write('data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\n');
  if (th) d({ reasoning_content: th });
  for (const x of pieces) d({ content: x });
  if (hold) return;
  res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: end }], usage: { prompt_tokens: 1000, completion_tokens: 50 } }) + '\n\ndata: [DONE]\n\n'); res.end();
};
const LOOP = Array(300).fill('ญาติห้า '); const text = ev => ev.reduce((a, e) => { if (e.cut) a = a.slice(0, -e.cut); return a + (e.t || ''); }, '');
async function chat(handler, { ask = 'เล่ามุกตลกหน่อย', body = {} } = {}) {
  const closed = []; let n = 0; const fm = await fakeModel((q, res, b) => { const i = n++; res.on('close', () => closed.push(i)); handler(i, res, b); });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Loopy', base_url: fm.url }); addPlan(t.DB, { models: [m.id], price: 0 }); const u = await t.user({ balance: 100 });
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: ask, ...body } }));
  const row = t.DB.raw.prepare("SELECT content, thinking FROM messages WHERE role='assistant' ORDER BY id DESC LIMIT 1").get(), use = t.DB.raw.prepare("SELECT tokens_in tin, tokens_out tout, tokens_cache tc FROM usage WHERE src='chat' ORDER BY id DESC LIMIT 1").get();
  const events = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='stuck' ORDER BY id").all().map(x => JSON.parse(x.detail)); fm.close();
  return { ev, row, use, events, hits: fm.hits, closed };
}

test('an answer that starts looping is cut, the same request is sent again and the customer gets only the good answer', async () => {
  const r = await chat((i, res) => i ? stream(res, ['มุกตลก: ', 'ปลาอะไรไม่ว่ายน้ำ ปลาทูในเข่ง']) : stream(res, ['เอา ', ...LOOP], { hold: true }));
  assert.equal(r.hits.length, 2); assert.ok(r.closed.includes(0), 'the first connection was closed by us');
  assert.equal(JSON.stringify(r.hits[1].body.messages), JSON.stringify(r.hits[0].body.messages), 'same request = same prompt cache');
  assert.equal(text(r.ev), 'มุกตลก: ปลาอะไรไม่ว่ายน้ำ ปลาทูในเข่ง'); assert.equal(r.row.content, text(r.ev), 'saved text = text on screen');
  assert.ok(r.ev.filter(e => e.t).length < 90, 'the garbage stopped early'); assert.ok(r.ev.some(e => e.done)); assert.ok(!r.ev.some(e => e.error));
  assert.deepEqual(r.events, [{ n: 0, kept: 0, code: false }]);
  assert.ok(r.use.tout < 400 && r.use.tout > 50, 'both rounds are counted once: ' + JSON.stringify(r.use));
});
test('a long good answer that starts looping keeps the good part and is continued', async () => {
  const good = Array.from({ length: 12 }, (_, i) => `${i + 1}) ` + GOOD).join('');
  const r = await chat((i, res) => i ? stream(res, ['แล้วจบด้วยโปรโมชันเปิดร้าน']) : stream(res, [good, ...LOOP], { hold: true }));
  assert.equal(r.hits.length, 2); const m = r.hits[1].body.messages;
  assert.equal(m.at(-2).role, 'assistant'); assert.ok(m.at(-2).content.startsWith(good) && m.at(-2).content.length < good.length + 20); assert.match(JSON.stringify(m.at(-1).content), /got stuck repeating/);
  assert.ok(text(r.ev).startsWith(good) && text(r.ev).endsWith('แล้วจบด้วยโปรโมชันเปิดร้าน')); assert.equal(r.row.content, text(r.ev)); assert.ok(r.row.content.length < good.length + 60);
});
test('a model that loops every time is asked three times at most, then the answer says so', async () => {
  const r = await chat((i, res) => stream(res, ['เอา ', ...LOOP], { hold: true }));
  assert.equal(r.hits.length, 3); assert.match(text(r.ev), /พิมพ์คำเดิมวนซ้ำ/); assert.ok(text(r.ev).length < 160, text(r.ev)); assert.equal(r.row.content, text(r.ev)); assert.equal(r.events.length, 3);
  const en = await chat((i, res) => stream(res, Array(300).fill('again and '), { hold: true }), { ask: 'tell me a joke' }); assert.match(text(en.ev), /kept repeating the same words/);
});
test('a loop inside the hidden thinking is stopped as well, and good text before a second thinking part stays', async () => {
  const r = await chat((i, res) => i ? stream(res, ['สวัสดีครับ']) : stream(res, [], { th: 'ต้องคิดก่อน ' + 'Wait, let me check again. '.repeat(40), hold: true }));
  assert.equal(r.hits.length, 2); assert.equal(text(r.ev), 'สวัสดีครับ'); assert.ok(r.row.thinking.length < 120, r.row.thinking);
});
test('an answer the user asked to repeat goes through untouched', async () => {
  const r = await chat((i, res) => stream(res, Array(100).fill('รักนะ ')), { ask: 'พิมพ์คำว่ารักนะ 100 ครั้ง' });
  assert.equal(r.hits.length, 1); assert.equal(text(r.ev), 'รักนะ '.repeat(100)); assert.ok(!r.ev.some(e => e.cut));
});
test('every reader of the stream takes the cut text back', () => {
  const src = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  for (const p of ['public/app.js', 'public/pages.js', 'src/dex.js', 'src/dexsub.js', 'src/schedules.js', '../app/src/core/stream.ts']) assert.match(src(p), /\.cut\) [\w.]+ = [\w.]+\.slice\(0, -\w+\.cut\)/, p);
  assert.match(src('public/chat.js'), /d\.t \|\| d\.th \|\| d\.cut/); assert.match(src('public/code.js'), /d\.t \|\| d\.th \|\| d\.cut/);
});
