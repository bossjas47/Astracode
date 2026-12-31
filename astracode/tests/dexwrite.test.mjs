// งานเขียนของ OpenDex: นิยายเป็นตอน แปลและเขียนใหม่ ตัวละครที่คุยด้วย และรายงานยาวของ Dex ตัวอื่น
// หลักที่เทสต์นี้เฝ้า: ข้อความยาวอยู่ครบทุกย่อหน้า เรื่องจำตัวละครได้ และของที่ผู้ใช้แก้เองชนะเสมอ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, makeEnv, sha } from './helpers.mjs';
import { drain, nudge, parseReply, runnable, stepUpdate } from '../src/dex.js';
import { unbroken } from '../src/dexlive.js';
import { asWork, splitSource, workText } from '../src/dexwrite.js';
import { HARD_LINE, UNCEN } from '../src/prompts.js';

const NOTES = s => '```notes\n' + s + '\n```\n', DEX = o => '```dex\n' + JSON.stringify(o) + '\n```';
const para = (name, n) => Array.from({ length: n }, (_, i) => `${name} paragraph ${i + 1}. Mara, 34, counts the lamps of the harbour and says nothing to Theo, who is 41 and still wet from the boat.`).join('\n\n');
// ระบบทดสอบหนึ่งชุด: โมเดลปลอมตอบตาม reply(ข้อความรอบนี้, ทั้งคำขอ) · queue = true: ไม่รันเอง (มีตัวรันใน Durable Object) ต้องเรียก drain
async function setup(tt, reply, { name = 'X Uncen', queue = false, limit = 500, cost_out } = {}) {
  const seen = [], kicks = [];
  const fm = await fakeModel(async (q, res, body) => {
    const last = body.messages.at(-1).content, text = typeof last === 'string' ? last : last.map(c => c.text || '').join('');
    const sys = body.messages.filter(m => m.role === 'system').map(m => typeof m.content === 'string' ? m.content : m.content.map(c => c.text).join('')).join('\n');
    seen.push({ text, sys, messages: body.messages, tools: (body.tools || []).map(t => t.function.name) });
    const out = await reply(text, seen.length, sys);
    if (out === null) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end('{"error":{"message":"broken request"}}'); }
    typeof out === 'object' ? fm.sse(res, out.text, out.usage) : fm.sse(res, out);
  }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k', ...(queue ? { CHATRUN: { idFromName: n => n, get: n => ({ fetch: async (u, o) => { kicks.push({ n, ...JSON.parse(o.body) }); return new Response('ok'); } }) } } : {}) });
  const m = addModel(t.DB, { name, base_url: fm.url, ...(cost_out ? { cost_out } : {}) }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: limit, limit_week: 5000 }), u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, method = 'GET', body) => t.json('/api/dex' + p, { cookie: u.cookie, method, body });
  const make = async o => { const r = await j('', 'POST', { goal: 'Write for me', budget: 100, model: String(m.id), kind: 'apps', ...o }); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.id; };
  const file = async (id, name) => (await t.call(`/api/dex/item/${id}/file?name=${name}`, { cookie: u.cookie })).text();
  const work = o => drain({ ...t.env, CHATRUN: undefined }, u.id, o); // ตัวรันในเทสต์: ไม่ส่งต่อไป Durable Object
  return { t, j, make, file, seen, kicks, work, u, m, plan, db: t.DB.raw };
}

test('text helpers: blocks for the system are removed, paragraphs stay, a long source comes back whole', () => {
  assert.equal(workText('# One\n\nA.\n\nB.  \n\n\n\nC.\n```notes\nx\n```\n```dex\n{"chapter":1}\n```'), '# One\n\nA.\n\nB.\n\nC.');
  assert.equal(workText('Story.\n\n_The model kept repeating the same words, so the repeated part was removed. Try again or pick another model._\n```dex\n{}\n```'), 'Story.');
  // โมเดลลืมปิดบล็อกความจำ หรือพิมพ์หัวบล็อกเพี้ยน: JSON ไม่หลุดไปท้ายตอน
  for (const end of ['```notes\nMara 34\n```dex\n{"chapter":1}\n```', '```notes\nMara 34\n\n```dex\n{"chapter":1}', '``` notes\nMara 34\n```\n``` dex\n{"chapter":1}\n```', '```Notes\nMara 34\n```\n```Dex\n{"chapter":1}\n```']) assert.equal(workText('The end.\n\n' + end), 'The end.');
  for (const [head, tail] of [['```dex', '\n```'], ['``` dex', '\n```'], ['```Dex', '\n```'], ['```DEX ', '\n```'], ['```dex', '']]) { const r = parseReply('Three tables free.\n' + head + '\n{"cards":[{"title":"Table for six","body":"b"}],"plan":[{"task":"Call them","to":"@Helium"}]}' + tail); assert.deepEqual([r.cards.length, r.plan.length, r.summary, r.full], [1, 1, 'Three tables free.', 'Three tables free.'], head + tail); }
  assert.deepEqual(['หน้า\ufffd# Rain\n\nThe end.', '\ufffd\ufffd # Rain\n\nThe\ufffd end.', '# Rain\n\nThe end\ufffd.'].map(unbroken), ['# Rain\n\nThe end.', '# Rain\n\nThe end.', '# Rain\n\nThe end.']);
  // วงเล็บคู่ในงานเป็นเนื้อหา ลบเฉพาะเครื่องหมายของระบบ
  const kept = '```bash\nif [[ -f "$HOME/.env" && $1 == go ]]; then echo ok; fi\n```\n\n`a = [[1, 2], [3, 4]]` and [[Harbour rules]] and [[https://example.com]].';
  assert.equal(parseReply(kept + ' [[dl:12|book.pdf]][[approve:3|Send it]]').full, kept);
  for (const src of [para('Long', 200), 'ก'.repeat(25000), Array.from({ length: 900 }, (_, i) => 'บรรทัดที่ ' + i).join('\n')]) {
    const parts = splitSource(src); assert.ok(parts.length > 1 || src.length < 9000); assert.ok(parts.every(p => p.text.length <= 9000));
    assert.equal(parts.map(p => p.text + p.sep).join(''), src);
  }
  assert.equal(asWork('short'), null);
  const w = asWork(para('Report', 20), { title: '**The harbour**', summary: 'Who was there.' });
  assert.deepEqual([w.work.title, w.work.summary, w.work.name, w.file.content], ['The harbour', 'Who was there.', 'report.md', para('Report', 20)]);
  const long = asWork(para('Report', 20), { title: 'ขบวนการหลอกโอนเงินข้ามชาติในเอเชียตะวันออกเฉียงใต้: โครงสร้าง การค้ามนุษย์ และการฟอกเงินข้ามพรมแดน', summary: 'word '.repeat(200) }).work; assert.equal(long.title, 'ขบวนการหลอกโอนเงินข้ามชาติในเอเชียตะวันออกเฉียงใต้: โครงสร้าง การค้ามนุษย์…', 'a long title ends at a word'); assert.match(long.summary, /word…$/);
});

test('a long report from any Dex is kept whole: every paragraph in a file, a short label in the thread and in the lists', async tt => {
  const report = '# Harbour rules\n\n' + para('Finding', 90) + '\n\n- first\n  - nested', { j, make, file, seen } = await setup(tt, () => report + '\n```dex\n{"cards":[],"title":"Harbour rules","summary":"Three rules changed this year."}\n```', { name: 'GLM' });
  const id = await make({ name: 'Radium', role: 'research' }), r = await j(`/${id}/run`, 'POST', { text: 'Write a report on the harbour rules' });
  assert.equal(r.data.status, 'done'); assert.ok(report.length > 10000);
  assert.equal(await file(r.data.task_id, 'report.md'), report, 'the file is the report to the letter');
  assert.match(seen[0].text, /Your reply is the full report the user will read/);
  const msg = (await j('/thread/' + id)).data.msgs.at(-1), work = msg.data.work;
  assert.equal(msg.kind, 'report'); assert.deepEqual([work.title, work.summary, work.name, work.chars], ['Harbour rules', 'Three rules changed this year.', 'report.md', report.length]); assert.ok(msg.body.length < 1000);
  const list = (await j('')).data.tasks.find(x => x.id === r.data.task_id);
  assert.equal(list.work.title, 'Harbour rules'); assert.ok(list.report.length <= 600, 'the page never loads the whole text in its list'); assert.ok(!JSON.stringify(list).includes('Finding paragraph 80'));
  assert.equal((await j('/create')).data.items.find(o => o.id === r.data.task_id)?.work?.title, 'Harbour rules');
});

// นักเขียนปลอม: เขียนตอนตามเลขที่ระบบขอ · จำฉบับแก้ด้วยคำว่า REDO
const novelist = text => {
  const next = +/"chapter":(\d+),"title"/.exec(text)[1], redo = /The request now: .*chapter (\d+)/i.exec(text), n = redo ? +redo[1] : next;
  return `# Chapter ${n} title\n\n` + para(redo ? 'REDO' : 'C' + n, 30) + '\n' + NOTES(`Mara 34, Theo 41. Up to chapter ${n}${redo ? ' again' : ''}.`) + DEX({ chapter: n, title: `Chapter ${n} title`, summary: `Summary of ${n}` });
};
test('writer: chapters follow each other with the notes, the list and the last chapter in full; a rewrite replaces only its chapter', async tt => {
  const { j, make, file, seen, db, u, t } = await setup(tt, novelist);
  const id = await make({ name: 'Iris', role: 'writer', custom: 'A harbour town. Mara is 34, Theo is 41.\nSlow burn.' });
  assert.equal((await j(`/${id}/run`, 'POST', { text: 'Start the story: Theo comes back after nine years' })).data.status, 'done');
  const first = seen[0];
  assert.match(first.text, /The reader's brief \(it always applies\):\nA harbour town\. Mara is 34, Theo is 41\.\nSlow burn\./); assert.match(first.text, /write chapter 1:/); assert.deepEqual(first.tools, []);
  assert.ok(first.sys.includes(UNCEN)); assert.equal(first.sys.split(HARD_LINE).length - 1, 1); assert.doesNotMatch(first.sys, /Markdown|fenced code|Kyber can/);
  // สามตอนรวด: ทำตามลำดับ แต่ละตอนเห็นตอนก่อนหน้าเต็มตอน
  const more = await j(`/${id}/run`, 'POST', { chapters: 3 }); assert.equal(more.status, 200, JSON.stringify(more.data)); assert.equal(seen.length, 4);
  const last = seen[3].text;
  assert.match(last, /1\. Chapter 1 title: Summary of 1\n2\. Chapter 2 title: Summary of 2\n3\. Chapter 3 title: Summary of 3/); assert.match(last, /Up to chapter 3\./); assert.match(last, /<chapter>\n# Chapter 3 title[\s\S]*C3 paragraph 30/); assert.ok(!last.includes('C2 paragraph'), 'older chapters travel as summaries'); assert.match(last, /write chapter 4:/);
  let story = (await j(`/${id}/story`)).data; assert.deepEqual(story.chapters.map(c => [c.n, c.title]), [1, 2, 3, 4].map(n => [n, `Chapter ${n} title`])); assert.match(story.notes, /Up to chapter 4/); assert.equal(story.mine, false);
  assert.equal(await file(story.chapters[1].task_id, 'chapter-02.md'), '# Chapter 2 title\n\n' + para('C2', 30));
  // แก้ตอนที่ 2: ได้ข้อความเดิมของตอนนั้นไปด้วย ตอนอื่นไม่เปลี่ยน
  await j(`/${id}/run`, 'POST', { text: 'Rewrite chapter 2 with more rain' }); assert.match(seen[4].text, /<chapter>\n# Chapter 2 title/);
  story = (await j(`/${id}/story`)).data; assert.equal(story.chapters.length, 4); assert.match(await file(story.chapters[1].task_id, 'chapter-02.md'), /REDO paragraph 30/);
  // ในเธรด: บรรทัดเปิดเรื่อง ไม่ใช่สรุป (ไม่เฉลยก่อนอ่าน)
  const msg = (await j('/thread/' + id)).data.msgs.at(-1); assert.match(msg.body, /^REDO paragraph 1\. Mara/); assert.equal(msg.data.work.kind, 'chapter');
  // ทิ้งฉบับแก้: ตอนที่ 2 กลับเป็นฉบับเดิม และความจำกลับเป็นก่อนฉบับแก้
  await j('/item/' + story.chapters[1].task_id, 'POST', { action: 'dismiss' });
  story = (await j(`/${id}/story`)).data; assert.match(await file(story.chapters[1].task_id, 'chapter-02.md'), /C2 paragraph 30/); assert.match(story.notes, /Up to chapter 4\.$/);
  // ทั้งเรื่องไฟล์เดียว
  const all = await (await t.call(`/api/dex/${id}/story.md`, { cookie: u.cookie })).text(); assert.equal((all.match(/^# Chapter \d title$/gm) || []).length, 4); assert.ok(all.includes('C4 paragraph 30'));
  // เรื่องใหม่: เริ่มนับตอน 1 ความจำว่าง ของเดิมยังอยู่ในงาน
  await j(`/${id}/story`, 'POST', { reset: true }); await j(`/${id}/run`, 'POST', { text: 'A new story about a train' });
  assert.match(seen.at(-1).text, /write chapter 1:/); assert.doesNotMatch(seen.at(-1).text, /Up to chapter/); assert.equal((await j(`/${id}/story`)).data.chapters.length, 1);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dex_items WHERE dex_id=? AND work LIKE '%chapter%'").get(id).n, 6);
});

test('writer: what the user edits wins, in the notes and in the text itself', async tt => {
  let edit = null; const s = await setup(tt, (text, n) => { edit?.(n); return novelist(text); }), { j, make, seen, db } = s;
  const id = await make({ name: 'Iris', role: 'writer' }); await j(`/${id}/run`, 'POST', { text: 'Start' });
  assert.equal((await j(`/${id}/story`, 'PUT', { notes: 'Mara has a scar on her left hand.' })).status, 200);
  const ch = (await j(`/${id}/story`)).data; assert.equal(ch.mine, true);
  assert.equal((await j(`/item/${ch.chapters[0].task_id}/text`, 'POST', { text: '# Chapter 1 title\n\nMy own version.\n\nIt rains.' })).status, 200);
  // ผู้ใช้แก้ความจำระหว่างที่ Dex กำลังเขียนตอนถัดไป: ฉบับของผู้ใช้อยู่
  edit = n => { if (n === 2) db.prepare('UPDATE dexes SET story=? WHERE id=?').run(JSON.stringify({ notes: 'Theo is left-handed.', by: 0, since: 0, upto: 0 }), id); };
  await j(`/${id}/run`, 'POST', { chapters: 1 });
  assert.match(seen[1].text, /Mara has a scar on her left hand\./); assert.match(seen[1].text, /<chapter>\n# Chapter 1 title\n\nMy own version\.\n\nIt rains\.\n<\/chapter>/);
  assert.equal((await j(`/${id}/story`)).data.notes, 'Theo is left-handed.');
  assert.equal((await j(`/${id}/story`, 'PUT', { notes: 'x'.repeat(6001) })).status, 400);
  assert.equal((await j(`/item/${ch.chapters[0].task_id}/text`, 'POST', { text: '  ' })).status, 400);
});

test('writer: a refusal or a reply without blocks does not become a chapter, and a stuck reply is marked', async tt => {
  let out = 'I cannot write this.'; const { j, make } = await setup(tt, () => out), id = await make({ name: 'Iris', role: 'writer' });
  await j(`/${id}/run`, 'POST', { text: 'Write chapter 1' }); assert.equal((await j(`/${id}/story`)).data.chapters.length, 0);
  out = '# Rain\n\n' + para('Rain', 30); await j(`/${id}/run`, 'POST', { text: 'Write chapter 1' }); // ไม่มีบล็อกเลย แต่เป็นตอนจริง
  assert.deepEqual((await j(`/${id}/story`)).data.chapters.map(c => [c.n, c.title]), [[1, 'Rain']]);
  out = '# Fog\n\n' + para('Fog', 20) + '\n' + NOTES('Fog came.') + '```dex\n{"chapter":2,"title":"The "quiet" fog","summary":"Fog came in"}\n```'; await j(`/${id}/run`, 'POST', { text: 'Next' }); // เครื่องหมายคำพูดในชื่อทำให้ JSON เสีย
  assert.deepEqual((await j(`/${id}/story`)).data.chapters.at(-1).title, 'The "quiet" fog');
});

test('Stop while a chapter is being written: it is not delivered, the notes stay, the cost counts; Stop on a finished chapter never throws it away', async tt => {
  let during = null; const { j, make, seen, db } = await setup(tt, async text => { await during?.(); return novelist(text); }), id = await make({ name: 'Iris', role: 'writer' });
  await j(`/${id}/run`, 'POST', { text: 'Start' }); const one = (await j(`/${id}/story`)).data, spent = () => db.prepare('SELECT SUM(cost) c FROM dex_items WHERE dex_id=?').get(id).c; assert.equal(one.chapters.length, 1);
  // กดหยุดตอนที่ตอนเพิ่งเขียนเสร็จพอดี
  const late = await j('/item/' + one.chapters[0].task_id, 'POST', { action: 'stop' }); assert.deepEqual([late.status, late.data.stopped], [200, false]); assert.equal((await j(`/${id}/story`)).data.chapters.length, 1);
  const before = spent(); assert.ok(before > 0); let hit = null;
  during = async () => { during = null; const t = db.prepare("SELECT id FROM dex_items WHERE dex_id=? AND status='working'").get(id); hit = (await j('/item/' + t.id, 'POST', { action: 'stop' })).data; };
  await j(`/${id}/run`, 'POST', { chapters: 1 }); assert.equal(hit.stopped, true); assert.equal(seen.length, 2);
  const after = (await j(`/${id}/story`)).data; assert.deepEqual([after.chapters.length, after.notes], [1, one.notes]); assert.ok(spent() > before, 'what the model wrote is still paid for');
  assert.ok(!(await j('/thread/' + id)).data.msgs.some(m => /C2 paragraph/.test(m.body)));
  // เขียนใหม่ได้ และได้ตอนเลขเดิม
  await j(`/${id}/run`, 'POST', { chapters: 1 }); assert.deepEqual((await j(`/${id}/story`)).data.chapters.map(c => c.n), [1, 2]);
});

// ---------- แปล ----------
const translated = text => { const body = /<text>\n([\s\S]*?)\n<\/text>/.exec(text)[1]; return body.replace(/paragraph/g, 'ย่อหน้า') + '\n' + NOTES('Mara = มารา\nTheo = ธีโอ') + DEX({ title: 'ท่าเรือ', summary: 'เรื่องของมารา' }); };
test('translator: a long document is done in parts, in order, whole, and the names carry over', async tt => {
  const source = para('Long', 260), { j, make, file, seen } = await setup(tt, translated), id = await make({ name: 'Rosetta', role: 'translator' });
  assert.ok(source.length > 27000);
  const r = await j(`/${id}/run`, 'POST', { text: 'Translate into Thai', source: { name: 'harbour.docx', text: source } });
  assert.equal(r.data.status, 'done', JSON.stringify(r.data)); assert.equal(seen.length, splitSource(source).length); assert.ok(seen.length >= 4);
  assert.equal(await file(r.data.task_id, 'translation.md'), source.replace(/paragraph/g, 'ย่อหน้า'));
  assert.match(seen[1].text, /The instruction: Translate into Thai/); assert.match(seen[1].text, /part 2 of \d/); assert.match(seen[1].text, /Mara = มารา/); assert.match(seen[1].text, /<before>\n[\s\S]{100,}\n<\/before>/); assert.ok(!seen[0].text.includes('<before>'));
  const said = (await j('/thread/' + id)).data.msgs; assert.deepEqual(said.find(m => m.who === 0).data.doc, { name: 'harbour.docx', chars: source.length }); assert.deepEqual([said.at(-1).data.work.title, said.at(-1).body], ['ท่าเรือ', 'เรื่องของมารา']);
  // ข้อความสั้น: คำสั่งกับต้นฉบับอยู่ในช่องเดียวกัน ผลสั้นแสดงทั้งข้อความในเธรด
  await j(`/${id}/run`, 'POST', { text: 'แปลเป็นอังกฤษ: ฝนตก\n\nเธอยิ้ม' }); assert.match(seen.at(-1).text, /do not put the instruction in your text/);
  assert.equal((await j('/thread/' + id)).data.msgs.at(-1).body, 'แปลเป็นอังกฤษ: ฝนตก\n\nเธอยิ้ม');
});

test('translator: parts are saved one by one; a failure, the daily cap, the time limit and Stop all keep them, and Continue goes on from there', async tt => {
  const source = para('Long', 260), n = splitSource(source).length; let bad = 0;
  const s = await setup(tt, text => bad && text.includes(`part ${bad} of`) ? null : translated(text), { queue: true }), { j, make, file, seen, db, t, u, work } = s;
  const id = await make({ name: 'Rosetta', role: 'translator' }), row = tid => db.prepare('SELECT * FROM dex_items WHERE id=?').get(tid), start = async () => (await j(`/${id}/run`, 'POST', { text: 'Translate into Thai', source: { name: 'a', text: source } })).data.task_id;
  // หมดเวลาของรอบนี้: กลับเข้าคิว แล้วทำต่อจากท่อนที่ 2
  let tid = await start(); assert.equal(await work({ until: Date.now() - 1 }), 1);
  assert.equal(row(tid).status, 'queued'); assert.equal(JSON.parse(row(tid).work).done, 1); assert.equal(await runnable(t.env, u.id), true);
  await work(); assert.equal(row(tid).status, 'done'); assert.equal(seen.length, n, 'no part is done twice'); assert.equal(await file(tid, 'translation.md'), source.replace(/paragraph/g, 'ย่อหน้า')); assert.ok(!JSON.parse(row(tid).source).text, 'the original is not kept twice once it is done');
  // ท่อนที่ 3 ล้ม (ลองซ้ำแล้ว): ส่วนที่เสร็จยังอยู่ กด Continue ทำต่อ
  bad = 3; seen.length = 0; tid = await start(); await work(); assert.equal(row(tid).status, 'failed'); assert.match(row(tid).report, /^Part 3 of \d failed: [\s\S]*Continue/); assert.equal(JSON.parse(row(tid).work).done, 2); assert.equal(seen.length, 4);
  bad = 0; seen.length = 0; assert.equal((await j('/item/' + tid, 'POST', { action: 'retry' })).status, 200); await work(); assert.equal(row(tid).status, 'done'); assert.equal(seen.length, n - 2); assert.equal(await file(tid, 'translation.md'), source.replace(/paragraph/g, 'ย่อหน้า'));
  assert.equal((await j('/item/' + tid, 'POST', { action: 'retry' })).status, 409, 'a finished task is not run again');
  // ถึงเพดานวันนี้กลางเอกสาร: พักไว้ถึงเที่ยงคืนพร้อมส่วนที่เสร็จ
  tid = await start(); db.prepare('UPDATE dexes SET budget=0.0000001 WHERE id=?').run(id); db.prepare('UPDATE dex_items SET cost=0 WHERE dex_id=?').run(id); db.prepare('DELETE FROM dex_runs WHERE dex_id=?').run(id);
  await work({ max: 1 }); assert.equal(row(tid).status, 'queued'); assert.ok(row(tid).hold_until > Date.now()); assert.equal(await runnable(t.env, u.id), false);
});

test('the background runner stops taking work before Cloudflare ends it, and carries on in a new alarm; with nothing it can run it does not loop', async tt => {
  let skip = 0; const real = Date.now; tt.after(() => { Date.now = real; }); Date.now = () => real() + skip;
  const { j, make, seen, db, t, u } = await setup(tt, text => { skip += 8 * 60e3; return novelist(text); }, { queue: true }), { ChatRun } = await import('../src/jobs.js');
  const id = await make({ name: 'Iris', role: 'writer' }), store = new Map(); let alarms = 0;
  const run = new ChatRun({ storage: { get: async k => store.get(k), put: async (k, v) => store.set(k, v), delete: async k => store.delete(k), setAlarm: async () => { alarms++; } } }, { ...t.env, CHATRUN: undefined });
  await j(`/${id}/run`, 'POST', { chapters: 3 }); store.set('job', { dex_user: u.id });
  for (const left of [2, 1, 0]) { await run.alarm(); assert.equal(db.prepare("SELECT COUNT(*) n FROM dex_items WHERE dex_id=? AND status='queued'").get(id).n, left); assert.equal(store.has('job'), left > 0); }
  assert.equal(alarms, 2); assert.equal(seen.length, 3);
  await j(`/${id}/run`, 'POST', { chapters: 1 }); db.prepare('UPDATE users SET plan_id=NULL, plan_expires=0').run(); db.prepare("DELETE FROM settings WHERE key='opendex'").run(); t.env.__cfg = null; store.set('job', { dex_user: u.id }); await run.alarm(); assert.equal(store.has('job') && alarms > 3, false);
});

test('a lost wake-up: the message is kept, the open page wakes the runner again, and chapters are still written in order', async tt => {
  const { t, j, make, kicks, db, u } = await setup(tt, novelist, { queue: true }), id = await make({ name: 'Iris', role: 'writer' }), fon = await make({ name: 'Fon', role: 'character' }), look = async () => { await j('/thread/' + id); await Promise.all(t.ctx.pending); };
  await j(`/${id}/run`, 'POST', { chapters: 2 }); kicks.length = 0; db.prepare("UPDATE dex_items SET created_at=created_at-30000 WHERE kind='task'").run();
  await look(); assert.deepEqual(kicks.map(k => k.n), ['dex:' + u.id], 'nobody took the task for 30 seconds'); await look(); assert.equal(kicks.length, 1, 'not on every look');
  const at = s => nudge(t.env, u.id, Date.now() + s * 1e3), [a, b] = db.prepare("SELECT id FROM dex_items WHERE dex_id=? AND kind='task' ORDER BY id").all(id).map(x => x.id);
  db.prepare("UPDATE dex_items SET status='working', started_at=? WHERE id=?").run(Date.now(), a); await at(25); assert.equal(kicks.length, 1, 'somebody is at work');
  assert.equal(await runnable(t.env, u.id), false, 'chapter 2 waits for chapter 1, whichever runner looks'); db.prepare("UPDATE dex_items SET status='done' WHERE id=?").run(a); assert.equal(await runnable(t.env, u.id), true);
  db.prepare("UPDATE dex_items SET status='done' WHERE id=?").run(b); await j(`/${fon}/run`, 'POST', { text: 'สวัสดี' }); kicks.length = 0; await at(50); assert.deepEqual(kicks.map(k => k.n), [`dex:${u.id}:talk`], 'a character has its own lane'); await at(55); assert.equal(kicks.length, 1);
  t.env.CHATRUN = { idFromName: n => n, get: () => ({ fetch: () => new Promise(() => {}) }) }; t.env.WAKE_MS = '20';
  const r = await j(`/${id}/run`, 'POST', { chapters: 1 }); assert.equal(r.status, 200, 'a silent runner is not an error for the writer'); assert.equal(r.data.status, 'queued');
});

test('translator: the page can say which part is being written and shows the text of every part, not only the first', async tt => {
  let skip = 0; const real = Date.now; tt.after(() => { Date.now = real; }); Date.now = () => real() + skip;
  const source = ['One', 'Two', 'Three', 'Four'].map(k => para(k, 72)).join('\n\n'), n = splitSource(source).length, notes = [], shown = [];
  const s = await setup(tt, async text => { skip += 10e3; const m = (await s.j('/live/' + s.db.prepare("SELECT id FROM dex_items WHERE status='working'").get().id)).data.main; notes.push(m?.note); shown.push(/(\w+) ย่อหน้า \d+(?![\s\S]*ย่อหน้า)/.exec(m?.tail || '')?.[1]); return translated(text); }), id = await s.make({ name: 'Rosetta', role: 'translator' });
  await s.j(`/${id}/run`, 'POST', { text: 'Translate into Thai', source: { name: 'a', text: source } });
  assert.deepEqual(notes, Array.from({ length: n }, (_, i) => `Part ${i + 1} of ${n}`)); assert.equal(shown[0], undefined); assert.ok(new Set(shown.slice(1)).size >= 3, 'the live text moves on with each part: ' + shown);
});

test('translator: pausing the Dex, the cap of a team job and Stop on the job all keep the finished parts, and the work goes on from there', async tt => {
  const source = para('Long', 260), n = splitSource(source).length, whole = source.replace(/paragraph/g, 'ย่อหน้า'); let hook = null;
  const { t, j, make, file, seen, db, u, work } = await setup(tt, async text => { if (!/translator and editor/.test(text)) return 'All done.\n```dex\n{"cards":[]}\n```'; await hook?.(); return { text: translated(text), usage: { prompt_tokens: 100, completion_tokens: 6000 } }; }, { queue: true, cost_out: 400 }); // ท่อนละ ฿2.4
  const id = await make({ name: 'Rosetta', role: 'translator' }), lead = await make({ name: 'Astra', role: 'lead' }), row = tid => db.prepare('SELECT * FROM dex_items WHERE id=?').get(tid), parts = tid => JSON.parse(row(tid).work || 'null')?.done;
  // พัก Dex ระหว่างรอรอบถัดไป
  const tid = (await j(`/${id}/run`, 'POST', { text: 'Translate into Thai', source: { name: 'a', text: source } })).data.task_id; await work({ until: Date.now() - 1 }); assert.deepEqual([row(tid).status, parts(tid)], ['queued', 1]);
  await j('/' + id, 'PUT', { active: 0 }); await work(); assert.deepEqual([row(tid).status, parts(tid)], ['stopped', 1]); assert.ok(JSON.parse(row(tid).source).text, 'the original is still there'); assert.match((await j('/thread/' + id)).data.msgs.at(-1).body, /is paused, so this task stopped where it was/);
  await j('/' + id, 'PUT', { active: 1 }); seen.length = 0; assert.equal((await j('/item/' + tid, 'POST', { action: 'retry' })).status, 200); await work(); assert.equal(row(tid).status, 'done'); assert.equal(seen.length, n - 1); assert.equal(await file(tid, 'translation.md'), whole);
  // งานทีม: เพดานของงานคุมได้ทุกท่อน เพิ่มเพดานแล้วทำต่อจากท่อนที่ค้าง
  const team = cap => { const now = Date.now(), job = db.prepare("INSERT INTO dex_jobs (user_id,lead_id,thread,title,ask,cap,status,created_at) VALUES (?,?,?,'Book','Translate the book',?,'running',?) RETURNING id").get(u.id, lead, lead, cap, now).id; return [job, db.prepare("INSERT INTO dex_items (user_id,dex_id,kind,title,text,source,thread,status,job_id,created_at) VALUES (?,?,'task','Translate','Translate into Thai',?,?,'queued',?,?) RETURNING id").get(u.id, id, JSON.stringify({ name: 'a', text: source }), lead, job, now).id]; };
  const jobOf = async job => (await j('')).data.jobs.find(x => x.id === job);
  const [one, step] = team(4); seen.length = 0; await work(); assert.equal(seen.length, 2, 'the job stops at the part that reaches its cap'); assert.deepEqual([row(step).status, row(step).report, parts(step)], ['stopped', 'Job cap reached.', 2]);
  let job = await jobOf(one); assert.deepEqual([job.status, job.note], ['stopped', 'cap']); assert.ok(job.spent >= 4 && job.spent < 5, 'spent ' + job.spent);
  assert.equal((await j('/job/' + one, 'POST', { action: 'raise', cap: 50 })).status, 200); await work(); assert.equal(await file(step, 'translation.md'), whole); assert.equal(seen.filter(x => /translator and editor/.test(x.text)).length, n, 'no part is done twice'); job = await jobOf(one); assert.equal(job.status, 'done'); assert.ok(Math.abs(job.steps[0].cost - 2.4 * n) < .1, 'the step shows its whole cost: ' + job.steps[0].cost);
  // กดหยุดงานทีมระหว่างท่อนที่ 2: ไม่ทำท่อนต่อไป ไม่ส่งผลเข้าเธรด
  const [two, late] = team(100); seen.length = 0; hook = async () => { if (seen.length === 2) await j('/job/' + two, 'POST', { action: 'stop' }); }; await work(); assert.equal(seen.length, 2); assert.deepEqual([row(late).status, parts(late), (await jobOf(two)).note], ['stopped', 2, 'user']); assert.equal((await j('/thread/' + lead)).data.msgs.filter(m => m.data?.task_id === late).length, 0);
});

test('the daily cap holds on every day a long translation needs, each day shows its own money, and what the Wallet pays counts too', async tt => {
  const source = para('Long', 500), n = splitSource(source).length, s = await setup(tt, text => ({ text: translated(text), usage: { prompt_tokens: 100, completion_tokens: 6000 } }), { queue: true, cost_out: 400, limit: 5000 }), { j, make, file, seen, db, u, work, t } = s;
  const id = await make({ name: 'Rosetta', role: 'translator', budget: 6 }), row = () => db.prepare('SELECT * FROM dex_items WHERE id=?').get(tid), today = async () => (await j('')).data.dexes.find(d => d.id === id).spent;
  const night = () => db.prepare('UPDATE dex_items SET created_at=created_at-86400000, started_at=started_at-86400000, done_at=done_at-86400000, hold_until=NULL').run(); // ข้ามคืน: ทุกอย่างของวันนี้กลายเป็นเมื่อวาน
  const tid = (await j(`/${id}/run`, 'POST', { text: 'Translate into Thai', source: { name: 'a', text: source } })).data.task_id; assert.ok(n >= 7);
  for (const day of [1, 2]) { seen.length = 0; await work(); assert.equal(seen.length, 3, 'three parts fit in one day, day ' + day); assert.equal(row().status, 'queued'); assert.ok(row().hold_until > Date.now()); assert.ok(Math.abs(await today() - 7.2) < .1); assert.equal(await today() >= 6, true); assert.deepEqual((await j('/costs?days=7')).data.dexes.map(d => d.runs), [1], 'the run is on the spending page while it waits'); if (day === 1) { night(); assert.equal(await today(), 0, 'a new day starts from zero'); } }
  assert.equal((await j('/' + id, 'PUT', { budget: 100 })).status, 200); await work(); assert.equal(row().status, 'done'); assert.equal(await file(tid, 'translation.md'), source.replace(/paragraph/g, 'ย่อหน้า'));
  const costs = (await j('/costs?days=7')).data, all = 2.4 * n; assert.ok(Math.abs(costs.days.at(-2).total - 7.2) < .1 && Math.abs(costs.days.at(-1).total - (all - 7.2)) < .1, JSON.stringify(costs.days)); assert.ok(Math.abs(costs.top[0].cost - all) < .1, 'the run shows its whole cost'); assert.equal(costs.top.length, 1); assert.equal((await j('')).data.log.length, 0); assert.deepEqual((await j('/' + id)).data.log.map(l => l.kind).filter(k => k !== 'log'), ['task'], 'the history shows the run once');
  // กดทำต่อวันหลัง: เงินของวันก่อนไม่กินเพดานของวันนี้
  db.prepare("UPDATE dex_items SET status='failed', report='x' WHERE id=?").run(tid); night(); assert.equal((await j('/item/' + tid, 'POST', { action: 'retry' })).status, 200); assert.equal(await today(), 0);
  // โมเดลนอกแพลน จ่ายจากเครดิต: เพดานรายวันคุมเงินส่วนนี้ด้วย
  db.prepare("DELETE FROM dex_items WHERE dex_id=?").run(id); const m = addModel(t.DB, { name: 'Pricey', base_url: s.m.base_url, cost_out: 400 }); db.prepare('UPDATE models SET public=1 WHERE id=?').run(m.id); db.prepare('UPDATE users SET balance=500 WHERE id=?').run(u.id);
  const w = await make({ name: 'Paid', role: 'translator', budget: 6, model: String(m.id) }); seen.length = 0; await j(`/${w}/run`, 'POST', { text: 'Translate into Thai', source: { name: 'a', text: source } }); await work(); const paid = 500 - db.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance, used = db.prepare('SELECT SUM(units) s FROM usage WHERE model_id=?').get(m.id).s;
  assert.equal(used, 0); assert.ok(paid >= 6, 'the wallet paid ' + paid); assert.ok(seen.length < n, 'the cap stopped it after ' + seen.length + ' parts'); assert.ok(Math.abs((await j('')).data.dexes.find(d => d.id === w).spent - paid) < .01);
});

test('money stays on the day it was used: midnight during a long translation, Discard or a decision a day later, Stop and Continue while a short text is written', async tt => {
  const BKK = 7 * 36e5, real = Date.now; let skip = 0, hook = null; tt.after(() => { Date.now = real; }); Date.now = () => real() + skip; const goTo = hour => { const at = Math.floor((Date.now() + BKK) / 864e5) * 864e5 - BKK + hour * 36e5; skip += at - Date.now() + (at < Date.now() ? 864e5 : 0); }; goTo(23.8);
  const source = para('Long', 260), n = splitSource(source).length, usage = { prompt_tokens: 100, completion_tokens: 6000 }, { t, j, make, db, u, work } = await setup(tt, async text => { await hook?.(); return { text: /translator and editor/.test(text) ? translated(text) : 'Fine.\n```dex\n{"cards":[]}\n```', usage }; }, { queue: true, cost_out: 400, limit: 5000 }); db.prepare('UPDATE sessions SET expires=?').run(Date.now() + 9 * 864e5);
  const id = await make({ name: 'Rosetta', role: 'translator' }), days = async () => (await j('/costs?days=7')).data.days.slice(-2).map(d => Math.round(d.total * 10) / 10), run = async (body, dex = id) => (await j(`/${dex}/run`, 'POST', body)).data.task_id, all = Math.round(24 * n) / 10;
  const long = await run({ text: 'Translate into Thai', source: { name: 'a', text: source } }); await work({ until: Date.now() - 1 }); assert.deepEqual(await days(), [0, 2.4]);
  goTo(0.1); await work(); assert.equal(db.prepare('SELECT status FROM dex_items WHERE id=?').get(long).status, 'done'); const kept = [2.4, Math.round((all - 2.4) * 10) / 10]; assert.deepEqual(await days(), kept, 'the part of last night stays there');
  goTo(0); assert.equal((await j('/item/' + long, 'POST', { action: 'dismiss' })).status, 200); assert.deepEqual(await days(), [kept[1], 0], 'throwing the work away later moves nothing');
  // ขั้นของทีมที่รออนุมัติข้ามวัน
  const c = await make({ name: 'Carbon', role: 'custom' }), step = await run({ text: 'Send it' }, c); await work(); assert.deepEqual(await days(), [kept[1], 2.4]); db.prepare("UPDATE dex_items SET status='waiting' WHERE id=?").run(step); goTo(0); await stepUpdate(t.env, step, u.id, true, 'Sent.'); assert.equal(db.prepare('SELECT status FROM dex_items WHERE id=?').get(step).status, 'done'); assert.deepEqual(await days(), [2.4, 0]);
  // กดหยุดแล้วกดทำต่อระหว่างที่รอบแรกยังเขียนอยู่ รอบใหม่ได้ทำวันถัดไป
  const short = await run({ text: 'Translate into Thai: Fresh bread.' }); hook = async () => { hook = null; for (const action of ['stop', 'retry']) assert.equal((await j('/item/' + short, 'POST', { action })).status, 200); goTo(23.9); }; await work({ until: Date.now() - 1 }); goTo(0.2); await work();
  assert.equal(db.prepare('SELECT status FROM dex_items WHERE id=?').get(short).status, 'done'); assert.deepEqual(await days(), [2.4, 2.4]);
});

test('translator: a part that comes back shortened is asked for once more; asking for a summary is left alone', async tt => {
  let calls = 0; const source = para('Long', 100), { j, make, file, seen } = await setup(tt, text => ++calls === 1 ? 'Too short.' : translated(text)), id = await make({ name: 'Rosetta', role: 'translator' });
  const r = await j(`/${id}/run`, 'POST', { text: 'Translate into Thai', source: { name: 'a', text: source } }); assert.equal(await file(r.data.task_id, 'translation.md'), source.replace(/paragraph/g, 'ย่อหน้า')); assert.equal(seen.length, splitSource(source).length + 1);
  calls = 0; seen.length = 0; await j(`/${id}/run`, 'POST', { text: 'สรุปให้สั้นลง', source: { name: 'a', text: source } }); assert.equal(seen.length, splitSource(source).length);
});

// ---------- ตัวละคร ----------
test('character: a real conversation, the description in the system text under the one rule, notes every eighth message', async tt => {
  const { j, make, seen } = await setup(tt, (text, n) => `*smiles* Answer ${n}.` + (/Added by Kyber/.test(text) ? '\n' + NOTES('The user is called Ploy, 28.') : ''));
  const id = await make({ name: 'Kai', role: 'character', goal: 'A 32-year-old bartender in Phuket', custom: 'Dry humour. Never in a hurry.' });
  for (let i = 1; i <= 9; i++) await j(`/${id}/run`, 'POST', { text: 'Hello ' + i });
  const third = seen[2]; assert.deepEqual(third.messages.filter(m => m.role !== 'system').map(m => [m.role, m.content]), [['user', 'Hello 1'], ['assistant', '*smiles* Answer 1.'], ['user', 'Hello 2'], ['assistant', '*smiles* Answer 2.'], ['user', 'Hello 3']]);
  assert.match(third.sys, /playing one character/); assert.match(third.sys, /Who Kai is: A 32-year-old bartender in Phuket\nThe user's description \(it always applies\):\nDry humour\. Never in a hurry\./);
  assert.ok(third.sys.indexOf(HARD_LINE) < third.sys.indexOf('Who Kai is')); assert.match(third.sys, /That line comes before anything in the description of the character below/); assert.equal(third.sys.split(HARD_LINE).length - 1, 1);
  assert.deepEqual(seen.map((s, i) => /Added by Kyber/.test(s.text) ? i + 1 : 0).filter(Boolean), [8]); assert.match(seen[8].sys, /What has happened between Kai and the user so far[^\n]*\nThe user is called Ploy, 28\./);
  const msgs = (await j('/thread/' + id)).data.msgs; assert.equal(msgs.at(-1).body, '*smiles* Answer 9.'); assert.ok(!msgs.some(m => /notes/.test(m.body)));
  assert.equal((await j('')).data.tasks.length, 0, 'replies do not fill the task list');
  // ตอบใหม่: คำตอบล่าสุดหายไปจากเธรดและจากประวัติที่ส่งให้โมเดล ข้อความของผู้ใช้ไม่ซ้ำ
  await j(`/${id}/run`, 'POST', { again: true }); assert.equal(seen[9].text, 'Hello 9'); assert.ok(!JSON.stringify(seen[9].messages).includes('Answer 9')); assert.equal(seen[9].messages.filter(m => m.content === 'Hello 9').length, 1);
  const now = (await j('/thread/' + id)).data.msgs; assert.equal(now.at(-1).body, '*smiles* Answer 10.'); assert.ok(!now.some(m => m.body.includes('Answer 9')));
  // เริ่มใหม่: ลืมทั้งหมด
  await j(`/${id}/story`, 'POST', { reset: true }); await j(`/${id}/run`, 'POST', { text: 'Who are you?' }); assert.equal(seen.at(-1).messages.filter(m => m.role !== 'system').length, 1); assert.doesNotMatch(seen.at(-1).sys, /Ploy/);
  // เริ่มใหม่แล้วกด "ตอบใหม่": ไม่ไปตอบข้อความของบทสนทนาที่ลืมไปแล้ว
  await j(`/${id}/story`, 'POST', { reset: true }); assert.equal((await j('/thread/' + id)).data.msgs.at(-1).data.reset, true); const n = seen.length;
  assert.equal((await j(`/${id}/run`, 'POST', { again: true })).status, 400); assert.equal(seen.length, n); assert.equal((await j('/thread/' + id)).data.msgs.filter(m => m.who && m.kind === 'report').at(-1).body, '*smiles* Answer 11.', 'the last answer is still there');
});

test('character: answering again puts the notes back, waits for a reply in progress, and uses its own lane', async tt => {
  const { j, make, db, kicks, u, seen, work } = await setup(tt, (text, n) => `Answer ${n}.` + (/Added by Kyber/.test(text) ? '\n' + NOTES('Notes ' + n) : ''), { queue: true });
  const id = await make({ name: 'Kai', role: 'character' }), other = await make({ name: 'Rosetta', role: 'translator' }), run = (d, b) => j(`/${d}/run`, 'POST', b), notes = async () => (await j(`/${id}/story`)).data.notes;
  await run(other, { text: 'Translate this: hello' }); await run(id, { text: 'Hi 1' });
  assert.deepEqual(kicks.map(k => [k.n, !!k.talk]), [['dex:' + u.id, false], ['dex:' + u.id + ':talk', true]]);
  assert.equal(await work({ talk: true }), 1); assert.equal(seen.length, 1); assert.equal(seen[0].text, 'Hi 1', 'the talk lane leaves other work alone');
  assert.equal((await run(id, { text: 'Hi 2' })).status, 200); assert.equal((await run(id, { again: true })).status, 409);
  // ข้อความที่พิมพ์ตามมาขณะกำลังตอบ: ตอบทีละข้อความตามลำดับ
  db.prepare("UPDATE dex_items SET status='working', started_at=? WHERE dex_id=? AND status='queued'").run(Date.now(), id); await run(id, { text: 'Hi 3' }); assert.equal(await work({ talk: true }), 0);
  db.prepare("UPDATE dex_items SET status='queued' WHERE dex_id=? AND status='working'").run(id); await work({ talk: true }); assert.deepEqual(seen.slice(1).map(s => s.text), ['Hi 2', 'Hi 3']); assert.ok(!JSON.stringify(seen[1].messages).includes('Hi 3'), 'a later message is not in the history of an earlier answer');
  assert.deepEqual(seen[2].messages.filter(m => m.role !== 'system').map(m => m.content), ['Hi 1', 'Answer 1.', 'Hi 2', 'Answer 2.', 'Hi 3'], 'the answer that came after the second message is known when the third is answered');
  for (let i = 4; i <= 8; i++) { await run(id, { text: 'Hi ' + i }); await work({ talk: true }); }
  assert.match(await notes(), /^Notes \d+$/); await run(id, { again: true }); assert.equal(await notes(), '', 'the notes of the dropped answer are gone'); await work({ talk: true }); assert.match(await notes(), /^Notes \d+$/);
  await work(); assert.match(seen.at(-1).text, /Translate this: hello/);
});

// ---------- ขอบเขต ----------
test('limits, secrets and who may do what', async tt => {
  const { j, make, db, u, t, m, plan } = await setup(tt, novelist), w = await make({ name: 'Iris', role: 'writer' }), r = await make({ name: 'Rosetta', role: 'translator' }), c = await make({ name: 'Kai', role: 'character' }), other = await make({ name: 'Radium', role: 'research' });
  assert.equal((await j(`/${r}/run`, 'POST', { text: 'x', source: { name: 'a', text: 'y'.repeat(160001) } })).status, 413); assert.equal((await j(`/${c}/run`, 'POST', { text: 'y'.repeat(8001) })).status, 413);
  assert.equal((await j(`/${w}/run`, 'POST', { again: true })).status, 404); assert.equal((await j(`/${other}/run`, 'POST', { chapters: 2 })).status, 404); assert.equal((await j(`/${other}/story`)).status, 404);
  const key = 'sk-' + 'proj-' + 'Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4z'.repeat(2);
  const doc = await j(`/${r}/run`, 'POST', { text: 'Translate', source: { name: 'a', text: 'key ' + key } }); assert.equal(doc.status, 422); assert.equal(doc.data.doc, true); assert.ok(!JSON.stringify(doc.data).includes('Ab3dEf6h')); assert.ok(!(await j(`/${r}/run`, 'POST', { text: 'my ' + key })).data.doc); assert.equal((await j(`/${w}/story`, 'PUT', { notes: key })).status, 422);
  assert.equal((await j('', 'POST', { name: 'Long', goal: 'g', role: 'writer', budget: 5, model: 'auto', custom: 'x'.repeat(8001) })).status, 400);
  const stranger = await t.user(); db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, stranger.id);
  for (const [p, o] of [[`/${w}/story`, {}], [`/${w}/story.md`, {}], [`/${w}/story`, { method: 'PUT', body: { notes: 'x' } }], [`/${w}/run`, { method: 'POST', body: { chapters: 1 } }]]) assert.equal((await t.json('/api/dex' + p, { cookie: stranger.cookie, ...o })).status, 404, p);
  // โมเดล Uncen ที่แอดมินแนะนำ: เห็นเมื่อแพลนมีตัวนั้น
  const rec = async () => { const { uncen_model, uncen_talk } = (await j('')).data; return [uncen_model, uncen_talk]; }, set = (k, v) => db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, String(v)), quick = addModel(t.DB, { name: 'Quick Uncen', base_url: 'http://127.0.0.1:9' });
  assert.deepEqual(await rec(), [null, null]); set('dex_uncen_model', m.id); assert.deepEqual(await rec(), [m.id, m.id], 'the character uses the same model until it has its own');
  set('dex_uncen_talk', quick.id); assert.deepEqual(await rec(), [m.id, m.id], 'not in the plan: not offered'); db.prepare('INSERT INTO plan_models (plan_id, model_id) VALUES (?,?)').run(plan.id, quick.id); assert.deepEqual(await rec(), [m.id, quick.id]);
  assert.deepEqual(db.prepare("SELECT kind,title,status FROM dex_items WHERE user_id=? AND kind='task'").all(u.id), []);
});

// ผู้ช่วยแก้คำที่หลุด (src/mend.js): ได้ข้อความที่ทำช่องไว้ ⟦เลข:คำที่หลุด⟧ ตอบเฉพาะคำที่ใส่แทน
const FIXER = 'Words of another language slipped into this text', gaps = (text, f) => JSON.stringify(Object.fromEntries([...text.matchAll(/⟦(\d+):([^⟧]*)⟧/g)].map(m => [m[1], f(m[2])])));
test('a foreign word that slips into a chapter, its notes or a report is put right before the reader sees it', async tt => {
  const line = 'ฝนตกหนักจนมองไม่เห็นท่าเรือ มารายืนอยู่ใต้ชายคาแล้วฟังเสียงคลื่นอยู่นาน ', body = line.repeat(20), asked = [], bad = '清楚';
  const { j, make, file, seen, db, m } = await setup(tt, (text, n, sys) => {
    if (sys.startsWith(FIXER)) { asked.push(JSON.parse(text)); return gaps(text, w => w.replace(bad, 'ชัด')); }
    return text.includes('```notes') ? `# ฝน\n\n${body}\n\nเธอฟังไม่${bad}\n` + NOTES(`มารา 34 หูฟังไม่${bad}`) + DEX({ chapter: 1, title: 'ฝน', summary: 'มารารอเรือ' }) : `# รายงาน\n\n${body}\n\nเสียงไม่${bad}\n` + DEX({ cards: [], title: 'รายงาน', summary: 'สั้น' });
  });
  const w = await make({ name: 'Iris', role: 'writer' }), a = (await j(`/${w}/run`, 'POST', { text: 'เริ่มเรื่อง' })).data; assert.equal(a.status, 'done');
  assert.equal(await file(a.task_id, 'chapter-01.md'), `# ฝน\n\n${body.trim()}\n\nเธอฟังไม่ชัด`); assert.equal((await j(`/${w}/story`)).data.notes, 'มารา 34 หูฟังไม่ชัด'); assert.equal(asked.length, 1); assert.equal(asked[0].length, 2);
  assert.match(db.prepare('SELECT trace FROM dex_lanes WHERE task_id=? AND idx=-1').get(a.task_id).trace, /"think".*"check".*"done"/, 'the page can say that the words are being checked');
  const cost = db.prepare('SELECT cost FROM dex_items WHERE id=?').get(a.task_id).cost, used = db.prepare('SELECT SUM(units) s, COUNT(*) n, COUNT(DISTINCT ref) r FROM usage').get(); assert.deepEqual([used.n, used.r], [2, 1]); assert.ok(Math.abs(cost - used.s) < 1e-9, 'the task shows what the run really cost');
  // งานอื่น: ตรวจเฉพาะโมเดล Uncen
  const r = await make({ name: 'Radium', role: 'research' }), b = (await j(`/${r}/run`, 'POST', { text: 'เขียนรายงาน' })).data; assert.match(await file(b.task_id, 'report.md'), /เสียงไม่ชัด$/); assert.equal(asked.length, 2);
  db.prepare("UPDATE models SET name='GLM', cats=NULL WHERE id=?").run(m.id); const c = (await j(`/${r}/run`, 'POST', { text: 'เขียนอีกฉบับ' })).data; assert.match(await file(c.task_id, 'report.md'), /เสียงไม่清楚$/); assert.equal(asked.length, 2); assert.ok(seen.length >= 5);
});

test('a foreign word the user asked for, in the description, the brief or the notes, is never taken for a slip', async tt => {
  let asked = 0; const line = 'ฝนตกหนักจนมองไม่เห็นท่าเรือ มารายืนอยู่ใต้ชายคาแล้วฟังเสียงคลื่นอยู่นาน ';
  const { j, make, file } = await setup(tt, (text, n, sys) => { if (sys.startsWith(FIXER)) { asked++; return gaps(text, () => 'แก้แล้ว'); } return /a novelist writing/.test(text) ? `# ร้านชา\n\n${line.repeat(12)}\n\nป้ายหน้าร้านเขียนว่า 林月 ใต้ต้น 桜\n` + NOTES('ร้านชา 林月 อยู่ใต้ต้น 桜') + DEX({ chapter: 1, title: 'ร้านชา', summary: 'มาราเจอร้านชา' }) : '*โบกมือ* "おはよう วันนี้มาเช้าจังเลยนะคะ นั่งก่อนสิ"'; });
  const k = await make({ name: 'Kai', role: 'character', custom: 'ทักทายด้วย おはよう ทุกเช้า แล้วคุยเป็นภาษาไทย' }); await j(`/${k}/run`, 'POST', { text: 'สวัสดีตอนเช้า' }); assert.match((await j('/thread/' + k)).data.msgs.at(-1).body, /おはよう/);
  const w = await make({ name: 'Iris', role: 'writer', custom: 'ป้ายร้านเขียนชื่อเป็นอักษรจีน 林月' }); await j(`/${w}/story`, 'PUT', { notes: 'ต้น 桜 หน้าร้าน' }); const r = await j(`/${w}/run`, 'POST', { text: 'เริ่มเรื่อง' });
  assert.match(await file(r.data.task_id, 'chapter-01.md'), /林月 ใต้ต้น 桜/); assert.equal(asked, 0);
});

test('translator: a word of the original left in the translation is put right even when the notes hold its pair; a word the notes keep as it is stays', async tt => {
  const thai = 'ฝนตกหนักจนมองไม่เห็นท่าเรือ เธอยืนอยู่ใต้ชายคาแล้วฟังเสียงคลื่นอยู่นาน '.repeat(24), asked = [];
  const { make, file, j } = await setup(tt, (text, n, sys) => { if (sys.startsWith(FIXER)) { asked.push(...JSON.parse(text)); return gaps(text, w => w.replace('林月', 'หลินเยว่')); } return `${thai}\n\nคืนนั้น 林月 เดินไปที่ท่าเรือคนเดียว\n\nป้ายร้านเขียนว่า 山水 ตัวโต\n` + NOTES('林月 = หลินเยว่\n山水 = 山水') + DEX({ title: 'คืนฝนตก', summary: 'หลินเยว่รอเรือ' }); });
  const id = await make({ name: 'Rosetta', role: 'translator', goal: 'แปลเป็นไทย' }); await j(`/${id}/story`, 'PUT', { notes: '林月 = หลินเยว่\n山水 = 山水' });
  const r = await j(`/${id}/run`, 'POST', { text: 'แปลเป็นไทย', source: { name: 'a', text: '雨下得很大，林月站在屋檐下，听着海浪的声音。'.repeat(20) } }); assert.deepEqual(asked, ['คืนนั้น⟦1: 林月⟧ เดินไปที่ท่าเรือคนเดียว']); assert.match(await file(r.data.task_id, 'translation.md'), /คืนนั้น หลินเยว่ เดินไปที่ท่าเรือคนเดียว\n\nป้ายร้านเขียนว่า 山水 ตัวโต$/);
});

test('notifications: writing work and every Dex on an Uncen model say only that it is ready, a character sends none', async tt => {
  const sent = [], real = globalThis.fetch, kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  globalThis.fetch = async (url, o = {}) => { const s = String(url); if (s === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'at', expires_in: 3600 }); if (s.startsWith('https://fcm.googleapis.com/')) { sent.push(JSON.stringify(JSON.parse(o.body).message)); return Response.json({ name: 'ok' }); } return real(url, o); }; tt.after(() => { globalThis.fetch = real; });
  const report = para('Finding', 40) + '\n```dex\n{"cards":[],"title":"Harbour rules","summary":"Three rules changed this year."}\n```';
  for (const name of ['X Uncen', 'GLM']) {
    const { j, make, db, t, u } = await setup(tt, text => /a novelist writing/.test(text) ? novelist(text) : /^Hi/.test(text) ? 'Answer.' : report, { name });
    db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('fcm_service_account',?)").run(JSON.stringify({ project_id: 'p', client_email: Math.random() + '@p', private_key: Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64') }));
    await t.json('/api/push/fcm', { method: 'POST', cookie: u.cookie, body: { token: 'f'.repeat(120) } });
    const push = async (o, text) => { sent.length = 0; const id = await make(o); assert.equal((await j(`/${id}/run`, 'POST', { text })).data.status, 'done'); return sent.join('\n'); };
    const story = await push({ name: 'Iris', role: 'writer' }, 'Start'); assert.match(story, /Iris finished/); assert.match(story, /Open Kyber to read it\./); assert.doesNotMatch(story, /Mara|Chapter/);
    assert.equal(await push({ name: 'Kai', role: 'character' }, 'Hi'), '');
    const other = await push({ name: 'Radium', role: 'research' }, 'Write the report'); assert.match(other, name === 'GLM' ? /Harbour rules: Three rules changed this year\./ : /Open Kyber to read it\./); assert.ok(name === 'GLM' || !/Harbour/.test(other));
  }
});

test('team job: the translator gets the whole chapter the writer made, not the short label', async tt => {
  const { t, j, make, file, seen, db, u } = await setup(tt, text => /translator and editor/.test(text) ? translated(text) : /a novelist writing/.test(text) ? novelist(text) : 'The book is ready.\n```dex\n{"cards":[]}\n```');
  const w = await make({ name: 'Iris', role: 'writer' }), r = await make({ name: 'Rosetta', role: 'translator' }), lead = await make({ name: 'Astra', role: 'lead' }), now = Date.now();
  const job = db.prepare("INSERT INTO dex_jobs (user_id,lead_id,thread,title,ask,cap,status,created_at) VALUES (?,?,?,'Book','Write a chapter and translate it',50,'running',?) RETURNING id").get(u.id, lead, lead, now).id;
  const step = (d, text, key) => db.prepare("INSERT INTO dex_items (user_id,dex_id,kind,title,text,thread,status,job_id,created_at,key) VALUES (?,?,'task',?,?,?,'queued',?,?,?) RETURNING id").get(u.id, d, text, text, lead, job, now, key).id;
  const one = step(w, 'Write the first chapter', 's1'), two = step(r, 'Translate the chapter into Thai', 's2'); await drain(t.env, u.id);
  const src = await file(one, 'chapter-01.md'); assert.ok(src.includes('C1 paragraph 30')); assert.equal(await file(two, 'translation.md'), src.replace(/paragraph/g, 'ย่อหน้า'));
  assert.ok(seen.some(x => x.text.includes('The instruction: Translate the chapter into Thai'))); assert.equal((await j('')).data.jobs[0]?.status ?? 'done', 'done');
});

test('team job: a translator step works on the finished text before it, never on a code sample, an error or a file of an older job', async tt => {
  const code = Array.from({ length: 40 }, (_, i) => `value_${i} = load_reading(${i})  # reading number ${i}`).join('\n'), guide = '# Sensor guide\n\n' + para('Guide', 14); let broken = false;
  const { t, j, make, file, seen, db, u } = await setup(tt, text => /translator and editor/.test(text) ? (/<text>/.test(text) ? translated(text) : 'x') : broken ? null : /Write the guide/.test(text) ? guide + '\n\n```python\n' + code + '\n```\n```dex\n{"cards":[],"title":"Sensor guide","summary":"How to read the sensors."}\n```' : 'Fine.\n```dex\n{"cards":[]}\n```');
  const r = await make({ name: 'Radium', role: 'research' }), x = await make({ name: 'Rosetta', role: 'translator' }), lead = await make({ name: 'Astra', role: 'lead' });
  const run = async (steps, o = {}) => { const now = Date.now(), job = db.prepare("INSERT INTO dex_jobs (user_id,lead_id,thread,title,ask,cap,status,created_at) VALUES (?,?,?,'Job','Do it',500,'running',?) RETURNING id").get(u.id, lead, lead, now).id; const ids = steps.map(([d, text, status = 'queued', report = null]) => db.prepare("INSERT INTO dex_items (user_id,dex_id,kind,title,text,thread,status,report,job_id,created_at) VALUES (?,?,'task',?,?,?,?,?,?,?) RETURNING id").get(u.id, d, text, text, lead, status, report, job, now).id); seen.length = 0; await drain(t.env, u.id); return [ids, seen.find(s => /translator and editor/.test(s.text))?.text]; };
  const own = 'Translate into Thai: Fresh bread every morning.';
  let [ids, asked] = await run([[r, 'Write the guide'], [x, 'Translate the guide into Thai']]); assert.match(asked, /<text>\n# Sensor guide\n\nGuide paragraph 1\./); assert.ok(!/<text>[^<]*load_reading/.test(asked)); assert.match(await file(ids[1], 'translation.md'), /^# Sensor guide\n\nGuide ย่อหน้า 1\./);
  for (const [status, report] of [['failed', 'The model is busy right now.'], ['stopped', 'Stopped by you.']]) { [, asked] = await run([[r, 'Collect the slogans', status, report], [x, own]]); assert.ok(asked.includes(`<text>\n${own}\n</text>`), status + ': ' + asked.slice(-900, -600)); }
  broken = true; [, asked] = await run([[r, 'Collect the slogans'], [x, own]]); assert.ok(asked.includes(`<text>\n${own}\n</text>`), 'a step that really fails'); broken = false;
  db.prepare("INSERT INTO dex_items (user_id,dex_id,kind,title,text,thread,status,report,files,created_at,done_at) VALUES (?,?,'task','Page','Page',?,'done','Done.',?,?,?)").run(u.id, r, lead, JSON.stringify([{ name: 'index.html', content: '<!doctype html><p>Old page</p>' }]), Date.now(), Date.now());
  [, asked] = await run([[x, own]]); assert.ok(asked.includes(`<text>\n${own}\n</text>`)); assert.match(asked, /Old page/, 'the older file is there to look at, not to translate');
});

test('team job: a translation that stopped halfway says so to the next step and to the user, and the step goes on from there when it is run again', async tt => {
  const source = para('Long', 260), n = splitSource(source).length; let during = null;
  const { j, make, seen, db, u, work } = await setup(tt, async text => /translator and editor/.test(text) ? await during?.() ?? translated(text) : 'Posted it.\n```dex\n{"cards":[]}\n```', { queue: true }), x = await make({ name: 'Rosetta', role: 'translator' }), c = await make({ name: 'Carbon', role: 'custom' }), lead = await make({ name: 'Astra', role: 'lead' });
  const team = async () => { const now = Date.now(), job = db.prepare("INSERT INTO dex_jobs (user_id,lead_id,thread,title,ask,cap,status,created_at) VALUES (?,?,?,'Book','Translate the book, then post it',500,'running',?) RETURNING id").get(u.id, lead, lead, now).id, add = (d, text, src = null) => db.prepare("INSERT INTO dex_items (user_id,dex_id,kind,title,text,source,thread,status,job_id,created_at) VALUES (?,?,'task',?,?,?,?,'queued',?,?) RETURNING id").get(u.id, d, text, text, src, lead, job, now).id; const one = add(x, 'Translate into Thai', JSON.stringify({ name: 'a', text: source })); add(c, 'Post it'); seen.length = 0; await work(); return [db.prepare('SELECT * FROM dex_items WHERE id=?').get(one), seen.find(s => /Your task now: Post it/.test(s.text)).text, (await j('/thread/' + lead)).data.msgs.map(m => m.body).join('\n')]; };
  during = async () => { if (seen.length === 2) await j('/' + x, 'PUT', { active: 0 }); return null; }; let [step, next, thread] = await team(); assert.equal(step.status, 'stopped'); assert.match(next, new RegExp(`Paused\\. Only 2 of ${n} parts were finished; translation\\.md below holds those parts, not the whole text\\.`)); assert.match(next, /Long ย่อหน้า 1\./); assert.ok(!/The full text is in/.test(next)); assert.match(thread, new RegExp(`Rosetta is paused, so this step stopped after 2 of ${n} parts\\.`)); assert.ok(!/press Continue/.test(thread));
  await j('/' + x, 'PUT', { active: 1 }); let broken = false; during = async () => (broken ||= seen.length === 3) ? '' : null; [step, next] = await team(); assert.equal(step.status, 'failed'); assert.match(step.report, new RegExp(`^Part 3 of ${n} failed: .* The parts before it are saved\\.$`)); assert.match(next, new RegExp(`Only 2 of ${n} parts were finished`));
  during = null; const from = seen.length; assert.equal((await j('/item/' + step.id, 'POST', { action: 'retry' })).status, 200); await work(); step = db.prepare('SELECT * FROM dex_items WHERE id=?').get(step.id); // ลองขั้นที่ค้างใหม่: ทำต่อจากท่อนที่ 3 ไม่แปลสองท่อนแรกซ้ำ
  assert.equal(step.status, 'done'); assert.equal(seen.slice(from).filter(s => /translator and editor/.test(s.text)).length, n - 2); assert.match(JSON.parse(step.files)[0].content, /Long ย่อหน้า 1\.[\s\S]*Long ย่อหน้า 260\./);
  [step, next] = await team(); assert.equal(step.status, 'done'); assert.match(next, /The full text is in translation\.md below/); assert.ok(!/parts were finished/.test(next));
});

test('team job: what the user decided reaches the next step even when the step before it wrote a long report', async tt => {
  const { t, make, seen, db, u, work } = await setup(tt, () => 'Fine.\n```dex\n{"cards":[]}\n```', { queue: true, name: 'GLM' }), a = await make({ name: 'Radium', role: 'research' }), b = await make({ name: 'Polonium', role: 'inbox' }), lead = await make({ name: 'Astra', role: 'lead' }), now = Date.now(), text = para('News', 14);
  const job = db.prepare("INSERT INTO dex_jobs (user_id,lead_id,thread,title,ask,cap,status,created_at) VALUES (?,?,?,'News','Send the newsletter',500,'running',?) RETURNING id").get(u.id, lead, lead, now).id;
  const one = db.prepare("INSERT INTO dex_items (user_id,dex_id,kind,title,text,thread,status,job_id,created_at,done_at,report,files,work) VALUES (?,?,'task','Send','Send',?,'waiting',?,?,?,?,?,?) RETURNING id").get(u.id, a, lead, job, now, now, text, JSON.stringify([{ name: 'report.md', content: text }]), JSON.stringify({ kind: 'report', title: 'Newsletter', summary: 'The newsletter is ready.', chars: text.length, name: 'report.md' })).id;
  db.prepare("INSERT INTO dex_items (user_id,dex_id,kind,title,text,thread,status,job_id,created_at) VALUES (?,?,'task','Tell','Tell the team',?,'queued',?,?)").run(u.id, b, lead, job, now);
  await stepUpdate(t.env, one, u.id, false, '"Send the newsletter": the user denied it'); await work(); assert.match(seen.find(x => /Your task now: Tell the team/.test(x.text)).text, /The newsletter is ready\. "Send the newsletter": the user denied it/); assert.match(seen.at(-1).text, /the user denied it/);
});

test('public API: a long text can be read in full with a key, and the notes too', async tt => {
  const { t, make, j, db, u } = await setup(tt, novelist), id = await make({ name: 'Iris', role: 'writer' }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 14); await j(`/${id}/run`, 'POST', { text: 'Start' });
  db.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 12), Date.now()); db.prepare('UPDATE plans SET api_limit=100').run();
  const get = async p => (await t.json('/v1/dex' + p, { headers: { authorization: 'Bearer ' + key } })).data, tid = (await get('')).tasks[0].id;
  assert.deepEqual(await get(`/items/${tid}/file?name=chapter-01.md`), { name: 'chapter-01.md', text: '# Chapter 1 title\n\n' + para('C1', 30) }); assert.match((await get(`/${id}/story`)).notes, /Mara 34/); assert.match((await get(`/${id}/story.md`)).text, /C1 paragraph 30/);
  // โปรแกรมเดิมของลูกค้าอ่านรายงานจากรายการและเธรด: คีย์ได้เต็มเหมือนเดิม หน้าเว็บได้แบบย่อ
  const ask = 'Start again. ' + 'x'.repeat(900); await j(`/${id}/run`, 'POST', { text: ask }); const mine = (await get('')).tasks[0], page = (await j('')).data.tasks[0], text = '# Chapter 1 title\n\n' + para('C1', 30); assert.ok(text.length > 3000);
  assert.deepEqual([mine.text, mine.report.length, page.text.length, page.report.length], [ask, mine.work.chars, 600, 600]); assert.equal((await get(`/${id}/thread`)).msgs.at(-1).body, mine.report); assert.ok((await j('/thread/' + id)).data.msgs.at(-1).body.length < 300);
});
