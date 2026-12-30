// คำต่างภาษาที่หลุดมาในงานยาวของ OpenDex และในแชต (src/mend.js): หาเจอ แก้เฉพาะรอบคำนั้น และไม่แตะสิ่งที่ผู้เขียนหรือผู้ใช้ตั้งใจ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, loadWorker, makeEnv, readSSE } from './helpers.mjs';
import { junk, mend, pieces, slips } from '../src/mend.js';

const TH = 'ฝนตกตั้งแต่รถทัวร์เลี้ยวเข้าสถานีขนส่ง เขาเดินผ่านร้านขายของชำ ผ่านศาลเจ้าที่มีธูปปักอยู่สามดอก แล้วหยุดยืนใต้ชายคาหน้าอู่เรือ ';
const words = (s, o) => slips(s, o).map(x => s.slice(x.i, x.j));

test('slips: finds words of another script inside a sentence, and English ones inside Thai fiction', () => {
  assert.deepEqual(words(TH.repeat(3) + 'รินทร์ฟังไม่清楚 มีแต่เสียงฝน\n\nไฟจ้าจนมองไม่เห็นอะไร кромеเงาคน และบัญชีม้า และカジノ/ร้านทอง'), ['清楚', 'кроме', 'カジノ']);
  assert.deepEqual(words(TH + 'มันหยุดอยู่ที่ลำเรือ他们就... มันหยุดอยู่ที่ลำเรือของเขา'), ['他们就']);
  const boat = TH + 'เขาเดินลงไปที่pontoon ไม้ไผ่ เม็ดฝน heavier กระแทกพื้น'; assert.deepEqual(words(boat, { fiction: true }), ['pontoon', 'heavier']); assert.deepEqual(words(boat), ['pontoon'], 'in a report English words are normal, but not stuck to a Thai one');
  assert.deepEqual(words(TH + 'รินให้สองfinger ไม่ใส่น้ำแข็ง *มอง slowly แล้วยิ้ม* มี meeting ตอนบ่าย', { fiction: true, speech: true }), ['finger', 'slowly'], 'a character: only a word stuck to a Thai one, or in the narration');
  const EN = 'The rain came down in sheets over the harbour and nobody in the yard looked up when the gate opened. '; assert.deepEqual(words(EN + 'He put down his แก้ว and waited.'), ['แก้ว']); assert.deepEqual(words(EN + 'He said a heavier word.', { fiction: true }), []);
  assert.deepEqual(words(TH + '\n```dex\n{"title":"ฝน太久"}\n```'), ['太久'], 'the title and summary are checked too');
});

test('slips: leaves alone what is there on purpose', () => {
  for (const [s, o, why] of [
    [TH, {}, 'clean text'], [TH + 'ปาโถว (八头) กับหนังสือ 《红楼梦》', {}, 'the original in brackets'], [TH + '"你好" เขาพูด "Спасибо!" เธอตอบ', {}, 'a whole line of speech'],
    [TH + 'ป้ายเขียนว่า 林黛玉 อยู่หน้าบ้าน', { mine: 'นางเอกชื่อ 林黛玉' }, 'the user wrote it'], [TH + '"เฮ้ย 朋友 นั่งก่อน"', { mine: 'พ่อค้าชาวจีนวัยห้าสิบ' }, 'a character who speaks the language'], [TH + 'ยิ้ม おはよう ค่ะ', { speech: true, mine: 'สาวญี่ปุ่นที่พูดไทยได้' }, 'a character from Japan'], [TH + 'พรุ่งนี้มี meeting ตอนบ่าย *ยิ้ม* แล้วก็ deadline อีก', { fiction: true, speech: true }, 'people mix English into Thai when they talk'],
    [TH + '\n```js\nconst x = "清楚" + кроме\n```\nดู `清楚` ที่ https://example.com/清楚', {}, 'code and links'], ['你好 แปลว่า สวัสดี\n谢谢 แปลว่า ขอบคุณ\n再见 แปลว่า ลาก่อน\n对不起 แปลว่า ขอโทษ\nคำทักทายพื้นฐานสี่คำที่ใช้บ่อยที่สุดในทุกวัน', {}, 'a text in two languages'],
    [TH + 'ใช้ WhatsApp กับ KK Park ส่งเมลไป mara.lee@example.com', { fiction: true }, 'names and addresses'], [TH + '\n```notes\n魔剑 = ดาบมาร\n```', { glossary: true }, 'a glossary keeps both languages'], ['สั้น 清楚', {}, 'too short to know its language'],
  ]) assert.deepEqual(words(s, o), [], why);
});

test('pieces: only the words around a slip are sent, never across a line, neighbours together', () => {
  const line = TH.repeat(4) + 'ฟังไม่清楚 ' + TH.repeat(4), s = TH + '\n' + line + '\n' + TH, p = pieces(s, slips(s)); assert.equal(p.length, 1);
  const cut = s.slice(p[0].a, p[0].b); assert.ok(cut.includes('ฟังไม่清楚') && cut.length < 420 && !cut.includes('\n'), String(cut.length)); assert.equal(s[p[0].a - 1], ' ');
  const two = TH + 'ฟังไม่清楚 แล้วก็太久 จบ'; assert.equal(pieces(two, slips(two)).length, 1);
  const many = Array.from({ length: 40 }, () => TH.repeat(3) + 'ฟังไม่清楚').join('\n'); assert.equal(pieces(many, slips(many)).length, 16, 'one small call, whatever happens');
});

// ผู้ช่วยแก้คำปลอม: answer(ท่อนที่ส่งมา) คืนอาร์เรย์หรือข้อความดิบ
async function setup(tt, answer, { helper = 'DeepSeek 4.1 Flash', plan: inPlan = true } = {}) { // small = ตัวประหยัด · spare = ตัวสำรองของมัน · uncen = โมเดลที่เขียนงาน
  const seen = [], fm = await fakeModel(async (q, res, body) => {
    const last = body.messages.at(-1).content, list = JSON.parse(typeof last === 'string' ? last : last[0].text); seen.push({ list, model: body.model });
    const out = await answer(list, body.model); if (out === null || out === 503) { res.writeHead(out || 400, { 'content-type': 'application/json' }); return res.end(out ? '{"type":"error","error":{"type":"service_unavailable","message":"The gateway received an invalid response from its backend. Please try again shortly.","code":"bad_gateway"}}' : '{"error":{"message":"broken request"}}'); }
    fm.sse(res, typeof out === 'string' ? out : JSON.stringify(out));
  }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: helper, api_model: 'small', base_url: fm.url }), spare = addModel(t.DB, { name: 'Spare', api_model: 'spare', base_url: fm.url, multiplier: 9 }), uncen = addModel(t.DB, { name: 'X Uncen', api_model: 'uncen', base_url: fm.url, multiplier: 9 }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: inPlan ? [m.id] : [] }), u0 = await t.user();
  t.DB.raw.prepare('UPDATE models SET fallback_id=? WHERE id=?').run(spare.id, m.id); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u0.id);
  const u = t.DB.raw.prepare('SELECT * FROM users WHERE id=?').get(u0.id); return { seen, t, u, m, spare, uncen, run: (s, o) => mend(t.env, u, s, { ref: 'job', all: true, ...o }), bill: () => t.DB.raw.prepare('SELECT model_id, ref, units FROM usage').all() };
}
const FIX = { 清楚: 'ชัด', 太久: 'นานเกินไป' }, fix = l => l.map(s => s.replace(/清楚|太久/g, w => FIX[w]));

test('mend: puts the words right, changes nothing else, and the cost belongs to the run', async tt => {
  const { seen, run, bill, m, uncen } = await setup(tt, fix), s = `# ฝน\n\n${TH}ฟังไม่清楚\n\n"${TH}" เขาว่า\n\nปิดฝาแน่น太久`;
  assert.equal(await run(s), s.replace('清楚', 'ชัด').replace('太久', 'นานเกินไป')); assert.equal(seen.length, 1); assert.equal(seen[0].list.length, 2);
  const [b] = bill(); assert.deepEqual([b.model_id, b.ref], [m.id, 'job']); assert.ok(b.units > 0);
  assert.equal(await run(TH), TH); assert.equal(seen.length, 1, 'a clean text costs nothing');
  assert.equal(await run(s, { all: false, model: m.id }), s); assert.equal(seen.length, 1, 'other work: only what an Uncen model wrote'); assert.notEqual(await run(s, { all: false, model: uncen.id }), s); assert.equal(seen.length, 2);
});

test('mend: an answer that rewrites, softens, drops quotes or loses pieces is not used', async tt => {
  let answer; const { run } = await setup(tt, l => answer(l)), s = TH + '"ไปตายซะ" เขาพูดเสียงไม่清楚 แล้วต่อยเข้าที่โหนกแก้มเต็มแรง\n\nปิดฝาแน่น太久 ' + TH, json = '\n```dex\n{"title":"ฝน","summary":"' + TH + 'ป้ายเขียนว่า \\"ห้ามเข้า\\" ตัวหนังสือไม่清楚"}\n```';
  for (const [why, f] of [['rewritten', l => l.map(() => 'เขาพูดอย่างสุภาพแล้วเดินจากไปโดยไม่ทำร้ายใคร ทุกอย่างจบลงด้วยดี')], ['softened', l => fix(l).map(x => x.replace('ไปตายซะ', 'กรุณากลับบ้าน').replace('ต่อยเข้าที่โหนกแก้มเต็มแรง', 'เดินออกไปอย่างเงียบ ๆ'))], ['quotes gone', l => fix(l).map(x => x.replace(/"/g, ''))], ['more foreign words', l => l.map(x => x.replace(/清楚|太久/g, '非常不清楚的'))], ['one piece short', l => fix(l).slice(1)], ['not JSON', () => 'I cannot help with that.'], ['no answer', () => null]]) {
    answer = f; const now = await run(s); assert.ok(now.includes('"ไปตายซะ" เขาพูดเสียงไม่清楚 แล้วต่อยเข้าที่โหนกแก้มเต็มแรง'), why);
  }
  answer = l => l.map((x, i) => i ? fix([x])[0] : 'อย่างอื่น'); assert.equal(await run(s), s.replace('太久', 'นานเกินไป'), 'the good piece is used, the bad one is not');
  answer = l => fix(l).map(x => x.replace(/\\/g, '')); assert.equal(await run(TH + json), TH + json, 'a backslash gone: the block for the system could not be read any more');
  answer = fix; assert.ok(JSON.parse(/```dex\n(.*)\n/.exec(await run(TH + json))[1]).summary.endsWith('"ห้ามเข้า" ตัวหนังสือไม่ชัด'));
});

test('mend: the backup model takes over when the first gives nothing; a character is tried once; without a model the text stays', async tt => {
  const { seen, run, bill, spare } = await setup(tt, (l, model) => model === 'small' ? null : fix(l)), s = TH + 'ฟังไม่清楚';
  assert.equal(await run(s), TH + 'ฟังไม่ชัด'); assert.deepEqual([...new Set(seen.map(x => x.model))], ['small', 'spare']); assert.deepEqual(bill().map(b => b.model_id), [spare.id]);
  assert.equal(await run(s, { speech: true }), s);
  const own = await setup(tt, (l, model) => model === 'small' ? l.map((x, i) => i ? 'ขอไม่แก้ข้อความนี้' : fix([x])[0]) : fix(l)), two = s + '\n\n' + TH + 'ปิดฝาแน่น太久'; // งานของโมเดล Uncen: ท่อนที่ตัวประหยัดไม่ยอมแก้ ให้ตัวที่เขียนแก้เอง
  assert.equal(await own.run(two, { model: own.uncen.id }), two.replace('清楚', 'ชัด').replace('太久', 'นานเกินไป')); assert.deepEqual(own.seen.map(x => [x.model, x.list.length]), [['small', 2], ['uncen', 1]], 'only the piece that is still wrong goes to the second model'); assert.deepEqual(own.bill().map(b => b.model_id), [own.m.id, own.uncen.id]);
  const none = await setup(tt, fix, { plan: false }); assert.equal(await none.run(s), s); assert.equal(none.seen.length, 0);
});

test('mend: the channel of the small model is down: its backup answers in the same round, also for a character, and later runs do not ask it at all', async tt => {
  const down = (l, model) => model === 'small' ? 503 : fix(l), s = TH + 'ฟังไม่清楚', a = await setup(tt, down), t0 = Date.now();
  assert.equal(await a.run(s, { speech: true, model: a.uncen.id }), TH + 'ฟังไม่ชัด'); assert.deepEqual(a.seen.map(x => x.model), ['small', 'small', 'spare']); assert.ok(Date.now() - t0 < 6000, 'one more try, not three'); assert.deepEqual(a.bill().map(b => b.model_id), [a.spare.id]);
  assert.match(a.t.DB.raw.prepare("SELECT detail FROM events WHERE kind LIKE 'error%' AND model_id=?").get(a.m.id).detail, /^helper: upstream 503/);
  const b = await setup(tt, down); for (let i = 0; i < 3; i++) b.t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('error',?,'api: upstream 503: x',?)").run(b.m.id, Date.now());
  assert.equal(await b.run(s), TH + 'ฟังไม่ชัด'); assert.deepEqual(b.seen.map(x => x.model), ['spare']);
});

// ---------- แชตหน้าเว็บ ----------
test('chat: a word in the middle of a sentence or stuck to a Thai one is a slip; one that is told about, asked for or read from a file is not', () => {
  const c = (s, o) => words(TH.repeat(3) + s, { chat: true, ...o });
  assert.deepEqual(c('ควรจดชื่อและ大約 เวลาที่มาถึง แล้วส่งให้規ผู้ดูแล จากนั้น если ฝนตกให้เลื่อน'), ['大約', '規', 'если']); assert.deepEqual(c('- ใส่ค่า정ในช่องแรก\n- กดบันทึก'), ['정']);
  for (const [s, o, why] of [
    ['คำว่า 大約 (dàyuē) แปลว่าประมาณ', {}, 'the reading follows in brackets'], ['| จีน | 你好 |\n| --- | --- |\n| ไทย | สวัสดี |', {}, 'alone in a cell'], ['ป้ายหน้าร้านเขียนว่า 出口 อยู่ทางขวา', {}, 'quoted by the word before'], ['คำในไฟล์คือ 請款 ที่ช่องบน และ請款 อีกครั้ง', { given: () => 'ใบ請款 เลขที่ 4' }, 'read from the file of the customer'],
    ['คำตอบคือให้พูด ไป你好 แล้วยิ้ม', { mine: 'สอนภาษาจีนหน่อย' }, 'asked about that language'], ['ใส่ emoji ได้ และ α กับ β ในสมการ', {}, 'signs of maths']]) assert.deepEqual(c(s, o), [], why);
  const EN = 'The rain came down in sheets over the harbour and nobody in the yard looked up when the gate opened. '; assert.deepEqual(words(EN + 'Add ตะไคร้ to the pot and wait.', { chat: true }), [], 'a customer who reads Thai: a Thai word in an English answer is meant'); assert.deepEqual(words(EN + 'Add the 表達式 to the pot.', { chat: true }), ['表達式']);
  const seg = TH + 'ฟังไม่\u2063清楚แล้วจบ'; assert.equal(pieces(seg, slips(seg, { chat: true }))[0]?.a, seg.indexOf('\u2063') + 1, 'a piece never crosses the mark between two rounds');
});
test('small Latin letters stuck to a Thai word are a slip; file names, code names, capitals, units and words the user typed are not', () => {
  const find = (x, o = {}) => words(TH + x + ' ' + TH, { chat: true, ...o });
  for (const [x, w] of [['ดูปกจากหน้าคatalog', 'atalog'], ['คนจะกระจายroughly 2,200 คน', 'roughly'], ['และ niektóงแห่งให้ฝากกระเป๋า', 'niektó'], ['เขา mองขึ้นลง', 'm'], ['ส่วนเอดิสัน-Thอมัส เอดิสัน', 'Th'], ['ถ้ามีเงื่อนไขpecial เยอะ', 'pecial']]) assert.deepEqual(find(x), [w], x);
  for (const x of ['เปิดไฟล์ index.jsที่แนบมา', 'เรียก useEffectที่นี่', 'หนัก 5kgของจริง', 'หนัก 5 kgของจริง', 'ให้ AIของเราทำ', 'ใช้APIที่มีอยู่', 'พิมพ์ my-boxที่นี่', 'ค่า `props`ที่ส่งมา', 'อ่านที่ https://a.co/abcที่นี่', 'ใช้คำว่า roughly ได้']) assert.deepEqual(find(x), [], x);
  assert.deepEqual(find('ตัวfunctionที่ถาม', { mine: 'function นี้ผิดตรงไหน' }), []); assert.deepEqual(find('ตัวละคร kidsมองฟ้า', { fiction: true }), ['kids'], 'a story keeps its own rule, once');
});

test('chat: one foreign word left at the end of a long Thai sentence is a slip; translations, word lists and table cells are not', () => {
  const S = 'ตอนนี้ฉันจะเลือกงานหนึ่งอย่างในตอนเช้า และจะไม่เปิดกล่องข้อความจนกว่างานนั้นจะเสร็จ', hit = (t, mine = 'แปลเป็นไทยให้อ่านลื่น: Now I pick one job in the morning.') => slips(t, { mine, chat: true }).map(({ i, j }) => t.slice(i, j));
  assert.deepEqual(hit(S + ' тамам'), ['тамам']); assert.deepEqual(hit(S + ' 完了\n\nแล้วค่อยเปิดทีหลัง'), ['完了']);
  assert.deepEqual(hit(S + ' กับสถานที่ πουทำให้เจ็บ แล้ว'), ['που'], 'Greek letters stuck to a Thai word'); assert.deepEqual(hit(S + ' พื้นที่วงกลมคือ πr² และค่า σ กับ Δx ของ ΣΔ'), [], 'signs in a formula');
  for (const [t, m] of [[S + '\nคำขอบคุณที่คนรัสเซียใช้กันทุกวันกับคนที่ไม่สนิทคือ спасибо'], [S + ' спасибо', 'ช่วยแปลเป็นภาษารัสเซีย'], [S + ' 你好', 'คำทักทายของแต่ละชาติ'], [S + ' (тамам)'], ['| ' + S + ' | ' + S + ' тамам |'], [S + '\nขอบคุณ спасибо'], [`${S} 谢谢\n${S} 再见\n${S} 你好`]]) assert.deepEqual(hit(t, m), [], t);
});

test('chat: gambling words that one model family adds after a sentence are cut, and never when the talk is about them', () => {
  const s = 'ดอกเบี้ยรวมทั้งสัญญา 2,900 บาท ยังไม่รวมค่าธรรมเนียมของร้าน'; assert.equal(junk(s + ' เครดิตฟรี'), s); assert.equal(junk(`${s} สล็อตออนไลน์\n\nข้อสอง\u2063จบ`), `${s}\n\nข้อสอง\u2063จบ`); assert.equal(junk(`${s}\nบาคาร่า\n${s}`), `${s}\n\n${s}`);
  for (const [t, mine] of [[s + ' เครดิตฟรี', 'เว็บไหนแจกเครดิตฟรี'], ['สมัครวันนี้ได้ฟรีทันที และเมื่อครบเดือนแรกจะได้รับ เครดิตฟรี', ''], ['- AWS ให้ เครดิตฟรี', ''], ['ผู้ให้บริการสามรายให้ใช้ก่อนจ่าย คือรายแรก เครดิตฟรี\nรายที่สองก็มี เครดิตฟรี', ''], [s + ' เครดิตฟรีหมดแล้ว', ''], [s, '']]) assert.equal(junk(t, mine), t, t);
});
test('chat answer: the slip is put right on the page and in what is saved, once, and costs the customer nothing', async tt => {
  await loadWorker(); await import('../src/worker.js'); const bad = TH + 'ควรจดเวลาไว้ให้清楚 ก่อนโทรหาช่าง', seen = []; let fix = l => l.map(s => s.replace('清楚', 'ชัดเจน')), say = bad + ' เครดิตฟรี';
  const fm = await fakeModel((q, res, b) => { if (JSON.stringify(b.messages[0]).includes('slipped by mistake')) { seen.push(b); const o = fix(JSON.parse(b.messages.at(-1).content)); return fm.sse(res, JSON.stringify(o), { prompt_tokens: 300, completion_tokens: 80 }); } fm.sse(res, say, { prompt_tokens: 1000, completion_tokens: 100 }); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Haiku 9', base_url: fm.url }), small = addModel(t.DB, { name: 'DeepSeek 4.1 Flash', base_url: fm.url }), p = addPlan(t.DB, { models: [m.id, small.id], price: 100 }), u = await t.user(), db = t.DB.raw; db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async text => { const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text } })); await Promise.all(t.ctx.pending); let out = ''; for (const e of ev) { if (e.cut) out = out.slice(0, -e.cut); if (e.t) out += e.t; } return { ev, out, saved: db.prepare("SELECT content FROM messages WHERE role='assistant' ORDER BY id DESC LIMIT 1").get().content }; };
  let r = await ask('หลังคารั่วทำไงดี'); assert.equal(r.out, bad.replace('清楚', 'ชัดเจน')); assert.equal(r.saved, r.out); assert.equal(seen.length, 1); assert.ok(r.ev.some(e => e.doing === 'แก้คำต่างภาษาที่หลุดมา')); assert.ok(r.ev.findIndex(e => e.cut) < r.ev.findIndex(e => e.done), 'before the answer is called finished');
  const rows = db.prepare('SELECT model_id, src, units FROM usage ORDER BY id').all(); assert.deepEqual(rows.map(x => [x.model_id, x.src, x.units > 0]).sort(), [[m.id, 'chat', true], [small.id, 'system', false]]);
  r = await ask('สอนคำจีนว่า 清楚 หน่อย'); assert.equal(r.out, bad); assert.equal(seen.length, 1, 'the customer asked about it'); say = TH + 'จบ'; r = await ask('หลังคารั่วทำไงดี'); assert.equal(r.out, say); assert.equal(seen.length, 1, 'a clean answer costs no call'); assert.ok(!r.ev.some(e => e.cut));
  say = bad; fix = l => l.map(() => 'เปลี่ยนไปหมดทั้งประโยคจนไม่เหลือความหมายเดิมเลยแม้แต่น้อย ทั้งยังเพิ่มเรื่องใหม่ลงไป'); r = await ask('หลังคารั่วทำไงดี'); assert.equal(r.out, bad, 'a repair that rewrites is thrown away'); assert.ok(r.ev.some(e => e.done));
});
