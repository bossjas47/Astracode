// ผู้ใช้ส่งรูปมาแล้วขอให้ทำหน้าเว็บเหมือนรูป: ระบบเทียบให้เอง โมเดลแก้ แล้วใช้ฉบับที่เหมือนที่สุด (likeness.js)
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, makeEnv, readSSE } from './helpers.mjs';
import { FIXES, likeness, selfMatched, wantsLike } from '../src/likeness.js';
import { fitWidth, measured, parseRead } from '../src/picmap.js';

const res = score => ({ ok: true, score, n: score, result: `Likeness: ${score} of 100.\n\nWhat is different, biggest first:\n1. the heading is 14 px too low\n\nFix these, then call match_picture again. Stop at 93.`, pics: [{ view: 'match', b64: 'QQ==' }] });
const run = async (scores, msgs = () => []) => { let i = 0; const seen = [], L = likeness({ compare: async first => { seen.push(first); return typeof scores[i] === 'number' ? res(scores[i++]) : scores[i++]; }, page: async () => 'page ' + i }), out = []; for (let k = 0; k < 9; k++) { const x = await L.next({ msgs: msgs(k) }); out.push(x); if (!x?.note) break; } return { out, seen }; };

test('which requests want the picture copied', () => {
  for (const t of ['ทำหน้าเว็บให้เหมือนรูปนี้', 'ทำตามรูปเป๊ะ ๆ', 'make it look like this', 'recreate this page', 'clone this design in HTML']) assert.ok(wantsLike(t), t);
  for (const t of ['ทำหน้าเว็บขายกาแฟ ใช้รูปนี้เป็นภาพหลัก', 'what is in this picture?', 'I would like a landing page with this photo', 'ตรวจผลลัพธ์อัตโนมัติ รอบ 1 · พบ 2 ให้เหมือนรูปเดิม', '']) assert.ok(!wantsLike(t), t);
});
test('fix rounds: stop when close, when nothing moves, or after the last round, and go back to the best page', async () => {
  let r = await run([95]); assert.deepEqual(r.out, [null]);
  r = await run([40, 78, 93]); assert.equal(r.out.length, 3); assert.equal(r.out[2], null); assert.deepEqual(r.seen, [true, false, false]); assert.match(r.out[0].note, /laid the page you just made over that picture/); assert.ok(!r.out[0].note.includes('call match_picture again')); assert.match(r.out[0].note, /writing the whole page again/); assert.match(r.out[1].note, /Last time the likeness was 40/);
  r = await run([40, 60, 61]); assert.equal(r.out.length, 3); assert.equal(r.out[2], null);
  r = await run([40, 55, 70, 80, 90, 99]); assert.equal(r.seen.length, FIXES + 1); assert.equal(r.out.at(-1), null);
  r = await run([40, 72, 50]); assert.deepEqual(r.out[2], { back: 'page 2', score: 72 }); assert.equal(r.out.length, 3);
  r = await run([40, 30, 66]); assert.match(r.out[1].note, /made it worse/);
  r = await run([79, 81]); assert.deepEqual(r.out.slice(1), [null]); r = await run([84, 88, 89]); assert.equal(r.out.length, 3); // ขึ้นไม่ถึง 3 คะแนน = หยุด ไม่กินเวลาและลิมิตของผู้ใช้ต่อ
  r = await run([{ ok: false, result: 'Error' }]); assert.deepEqual(r.out, [null]);
});
test('a model that compared the page itself after its last change is left alone', async () => {
  const call = (name, a = {}) => ({ role: 'assistant', tool_calls: [{ function: { name, arguments: JSON.stringify(a) } }] });
  assert.deepEqual(selfMatched([call('artifact', { html: 'x' }), call('match_picture')]), { n: 1, fresh: true }); assert.deepEqual(selfMatched([call('match_picture'), call('artifact', { id: 1, edits: [] })]), { n: 1, fresh: false }); assert.equal(selfMatched([call('match_picture'), call('artifact', { id: 1, read: true })]).fresh, true);
  assert.deepEqual((await run([40], () => [call('artifact'), call('match_picture')])).seen, []);
});

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const toolSSE = (r, name, args) => { r.writeHead(200, { 'content-type': 'text/event-stream' }); r.write('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c' + Math.random(), type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] }) + '\n\n'); r.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); r.write('data: [DONE]\n\n'); r.end(); };
/** แชตจริง: โมเดลทำหน้า → ระบบเทียบ → โมเดลแก้ */
const MAP = { W: 1440, H: 960, bg: '#10294a', boxes: [{ k: 'box', x: 792, y: 176, w: 592, h: 424, c: '#0b1f3a', r: 20, t: 0 }, { k: 'tilted', x: 48, y: 653, w: 308, h: 164, c: '#fff3d6', r: 0, t: -5 }, { k: 'circle', x: 22, y: 104, w: 16, h: 16, c: '#ffb81c', r: 0, t: 0 }, { k: 'line', x: 936, y: 236, w: 1, h: 310, c: '#27466f', r: 0, t: 0 }], texts: [{ x: 57, y: 31, w: 156, h: 20, c: '#fff3d6' }], art: [{ x: 380, y: 726, w: 380, h: 234, stripes: 0 }], sheets: ['U0hFRVQ='], mark: 'TUFSSw==' };
async function chat(scores, { text = 'ทำหน้าเว็บให้เหมือนรูปนี้', plan, map = MAP, reads, name = 'M' } = {}) {
  let k = 0, n = 0, m1 = 0; const asked = [], page = v => `<!doctype html><html><head><title>Zub</title></head><body><h1>v${v}</h1></body></html>`;
  const BROWSER = { async script(code) { if (!code.includes('nothing on the page matches')) { m1++; return new Response(JSON.stringify({ success: true, result: map })); } return new Response(JSON.stringify({ success: true, result: { score: scores[Math.min(k++, scores.length - 1)], side: 'U0lERQ==', frame: [56, 1384, 128, 1312], items: [{ s: 'the heading is 14 px too low' }], more: 0, errs: [], pw: 1280, ph: 800, W: 1280, H: 800, tall: 800, wide: 1280 } })); }, async closeSession() {} };
  const fm = await fakeModel((req, r, body) => { if (body.model === 'reader') { asked.push(body); return fm.sse(r, reads); } n++; if (plan) return plan(n, r, body, fm); return n % 2 ? toolSSE(r, 'artifact', n === 1 ? { title: 'Zub', html: page(1) } : { id: 1, edits: [{ old_string: `<h1>v${(n - 1) / 2}</h1>`, new_string: `<h1>v${(n + 1) / 2}</h1>` }] }) : fm.sse(r, 'แก้แล้ว'); });
  const t = await makeEnv({ K: 'k', BROWSER }), m = addModel(t.DB, { name, base_url: fm.url }); await t.json('/api/version'); if (reads) { const x = addModel(t.DB, { name: 'Reader', api_model: 'reader', base_url: fm.url }); t.DB.raw.prepare('UPDATE models SET vision=1 WHERE id=?').run(x.id); t.DB.raw.prepare("INSERT INTO settings(key,value) VALUES('reader_model',?)").run(String(x.id)); } t.DB.raw.prepare("UPDATE models SET tools='on', vision=1 WHERE id=?").run(m.id);
  const p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6, price: 299 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: m.id, images: [PNG] } })), html = t.DB.raw.prepare('SELECT v.html, v.ver FROM artifact_versions v ORDER BY ver DESC LIMIT 1').get();
  return { ev, fm, html, k, m1, asked, used: t.DB.raw.prepare('SELECT m.name, u.src FROM usage u JOIN models m ON m.id=u.model_id').all(), steps: ev.filter(e => e.step?.k === 'match'), text: ev.filter(e => e.t).map(e => e.t).join('') };
}
test('chat: the page is compared and corrected without the model asking, and the user sees each score', async () => {
  const r = await chat([40, 70, 94]); assert.equal(r.k, 3); assert.equal(r.fm.hits.length, 6); assert.match(r.html.html, /v3/); assert.equal(r.html.ver, 3); assert.match(r.text, /\[\[art:1\|3\|/);
  const note = r.fm.hits[2].body.messages.at(-1); assert.ok(Array.isArray(note.content)); assert.match(note.content[0].text, /Likeness: 40 of 100/); assert.match(note.content[0].text, /from x 56 to x 1384/); assert.equal(note.content.filter(x => x.type === 'image_url').length, 1); assert.ok(!/Automatic check|Likeness/.test(r.text)); assert.ok(r.steps.length >= 3);
});
test('chat: the last fix made it worse, so the best page comes back as the newest version', async () => {
  const r = await chat([40, 80, 60]); assert.equal(r.k, 3); assert.match(r.html.html, /v2/); assert.equal(r.html.ver, 4); assert.match(r.text, /\[\[art:1\|4\|/);
});
test('chat: a picture that is only material, or a question about it, is never compared', async () => {
  let r = await chat([40], { text: 'ทำหน้าเว็บขายกาแฟ ใช้รูปนี้เป็นภาพหลัก' }); assert.deepEqual([r.k, r.m1], [0, 0]);
  assert.equal((await chat([40], { text: 'รูปนี้เหมือนที่ไหน', plan: (n, r, b, fm) => fm.sse(r, 'เชียงใหม่') })).k, 0);
});
test('chat: the picture is measured before the model writes, so it gets exact numbers and readable words', async () => {
  const r = await chat([95]); assert.deepEqual([r.m1, r.k], [1, 1]); const first = r.fm.hits[0].body.messages.at(-1); assert.equal(first.role, 'user'); assert.match(first.content[0].text, /ทำหน้าเว็บให้เหมือนรูปนี้/);
  const t = first.content.filter(x => x.type === 'text').at(-1).text; assert.match(t, /^\[Added by Kyber, not written by the user\]\nMEASURED IN THE USER'S PICTURE/); assert.match(t, /792 176 592 424 #0b1f3a r20; 48 653 308 164 #fff3d6 \(box turned -5deg/); assert.match(t, /T1 57 31 156 20 #fff3d6/); assert.equal(first.content.filter(x => x.type === 'image_url').length, 2);
  const s = r.ev.filter(e => e.step?.k === 'rule').at(-1).step; assert.deepEqual([s.st, s.n, s.of], ['ok', 4, 1]); assert.equal(s.p.length, 1); assert.ok(!/MEASURED|Added by Kyber/.test(r.text));
});
test('chat: a model that compares by itself is told to stop when a change barely helps, and is not measured twice', async () => {
  const page = v => `<!doctype html><html><head><title>Zub</title></head><body><h1>v${v}</h1></body></html>`, edit = v => ({ id: 1, edits: [{ old_string: `<h1>v${v}</h1>`, new_string: `<h1>v${v + 1}</h1>` }] });
  const r = await chat([79, 81], { plan: (n, x, b, fm) => { const c = [['match_picture', { measure: true }], ['artifact', { title: 'Zub', html: page(1) }], ['match_picture', { url: 'artifact://1' }], ['artifact', edit(1)], ['match_picture', {}]][n - 1]; return c ? toolSSE(x, ...c) : fm.sse(x, 'เสร็จแล้ว'); } }), said = i => JSON.stringify(r.fm.hits[i].body.messages.filter(m => m.role === 'tool').at(-1).content);
  assert.equal(r.m1, 1); assert.match(said(1), /Already measured/); assert.match(said(3), /Likeness: 79 of 100/); assert.match(said(3), /call match_picture again/); assert.match(said(5), /Likeness: 81 of 100/); assert.match(said(5), /do not change the page again/); assert.ok(!/call match_picture again/.test(said(5))); assert.equal(r.k, 2); assert.equal(r.fm.hits.length, 6); assert.match(r.html.html, /v2/);
});
test('chat: a picture that cannot be measured does not stop the work', async () => {
  const r = await chat([95], { map: { dead: 'the picture is too small' } }); assert.equal(r.k, 1); assert.equal(r.fm.hits[0].body.messages.at(-1).content.length, 2); assert.equal(r.ev.filter(e => e.step?.k === 'rule').at(-1).step.st, 'bad'); assert.match(r.html.html, /v1/);
});
test('the table for the model, and the page width a picture stands for', () => {
  const t = measured(MAP); assert.match(t, /page 1440 px wide and 960 px tall\. Page background #10294a/); assert.match(t, /Circles \(x y diameter colour\): 22 104 16 #ffb81c/); assert.match(t, /Straight lines: 936 236 1 310/); assert.match(t, /Drawings, look at the picture for them: 380 726 380 234/);
  assert.deepEqual([[1440, 960], [780, 1688], [1170, 2532], [2880, 1800], [200, 400], [1280, 720]].map(p => fitWidth(...p)), [1440, 390, 390, 1440, 390, 1280]);
});
test('chat: another model reads the words in the picture, and the model that writes the page gets them as text', async () => {
  const r = await chat([95], { reads: 'T1 งานวัดริมคลอง\nFONT: Mitr, 400' }); assert.equal(r.asked.length, 1); assert.equal(r.asked[0].messages.at(-1).content.filter(x => x.type === 'image_url').length, 1);
  const c = r.fm.hits.find(h => h.body.model !== 'reader').body.messages.at(-1).content, t = c.filter(x => x.type === 'text').at(-1).text; assert.match(t, /57 31 156 20 #fff3d6 "งานวัดริมคลอง"/); assert.match(t, /Google Fonts family Mitr\./); assert.ok(!/reading sheet/.test(t)); assert.equal(c.filter(x => x.type === 'image_url').length, 1); assert.ok(r.used.some(x => x.name === 'Reader'));
  const u = await chat([95], { reads: 'T1 งานวัดริมคลอง', name: 'M Uncen' }); assert.equal(u.asked.length, 0);
  const bad = await chat([95], { reads: 'I cannot read this.' }), b = bad.fm.hits.find(h => h.body.model !== 'reader').body.messages.at(-1).content; assert.match(b.filter(x => x.type === 'text').at(-1).text, /T1 57 31 156 20/); assert.equal(b.filter(x => x.type === 'image_url').length, 2);
});
test('what the reader answered', () => {
  assert.deepEqual(parseRead('T1 งานวัด\nT2: 12-14 ก.พ. 2570\n**T3** ฿30\nFONT: Mitr, 200, 300', 4), { words: { 1: 'งานวัด', 2: '12-14 ก.พ. 2570', 3: '฿30' }, font: 'Mitr' });
  assert.equal(parseRead('T1 a', 9), null); assert.equal(parseRead('', 3), null); assert.deepEqual(parseRead('T1 a\nT99 b', 1), { words: { 1: 'a' }, font: '' });
});
