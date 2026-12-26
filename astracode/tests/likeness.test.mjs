// ผู้ใช้ส่งรูปมาแล้วขอให้ทำหน้าเว็บเหมือนรูป: ระบบเทียบให้เอง โมเดลแก้ แล้วใช้ฉบับที่เหมือนที่สุด (likeness.js)
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, makeEnv, readSSE } from './helpers.mjs';
import { FIXES, likeness, selfMatched, wantsLike } from '../src/likeness.js';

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
async function chat(scores, { text = 'ทำหน้าเว็บให้เหมือนรูปนี้', plan } = {}) {
  let k = 0, n = 0; const page = v => `<!doctype html><html><head><title>Zub</title></head><body><h1>v${v}</h1></body></html>`;
  const BROWSER = { async script() { return new Response(JSON.stringify({ success: true, result: { score: scores[Math.min(k++, scores.length - 1)], side: 'U0lERQ==', near: ['TkVBUg=='], frame: [56, 1384, 128, 1312], items: [{ s: 'the heading is 14 px too low' }], more: 0, errs: [], pw: 1280, ph: 800, W: 1280, H: 800, tall: 800, wide: 1280 } })); }, async closeSession() {} };
  const fm = await fakeModel((req, r, body) => { n++; if (plan) return plan(n, r, body, fm); return n % 2 ? toolSSE(r, 'artifact', n === 1 ? { title: 'Zub', html: page(1) } : { id: 1, edits: [{ old_string: `<h1>v${(n - 1) / 2}</h1>`, new_string: `<h1>v${(n + 1) / 2}</h1>` }] }) : fm.sse(r, 'แก้แล้ว'); });
  const t = await makeEnv({ K: 'k', BROWSER }), m = addModel(t.DB, { name: 'M', base_url: fm.url }); await t.json('/api/version'); t.DB.raw.prepare("UPDATE models SET tools='on', vision=1 WHERE id=?").run(m.id);
  const p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6, price: 299 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: m.id, images: [PNG] } })), html = t.DB.raw.prepare('SELECT v.html, v.ver FROM artifact_versions v ORDER BY ver DESC LIMIT 1').get();
  return { ev, fm, html, k, steps: ev.filter(e => e.step?.k === 'match'), text: ev.filter(e => e.t).map(e => e.t).join('') };
}
test('chat: the page is compared and corrected without the model asking, and the user sees each score', async () => {
  const r = await chat([40, 70, 94]); assert.equal(r.k, 3); assert.equal(r.fm.hits.length, 6); assert.match(r.html.html, /v3/); assert.equal(r.html.ver, 3); assert.match(r.text, /\[\[art:1\|3\|/);
  const note = r.fm.hits[2].body.messages.at(-1); assert.ok(Array.isArray(note.content)); assert.match(note.content[0].text, /Likeness: 40 of 100/); assert.match(note.content[0].text, /from x 56 to x 1384/); assert.equal(note.content.filter(x => x.type === 'image_url').length, 2); assert.ok(!/Automatic check|Likeness/.test(r.text)); assert.ok(r.steps.length >= 3);
});
test('chat: the last fix made it worse, so the best page comes back as the newest version', async () => {
  const r = await chat([40, 80, 60]); assert.equal(r.k, 3); assert.match(r.html.html, /v2/); assert.equal(r.html.ver, 4); assert.match(r.text, /\[\[art:1\|4\|/);
});
test('chat: a picture that is only material, or a question about it, is never compared', async () => {
  assert.equal((await chat([40], { text: 'ทำหน้าเว็บขายกาแฟ ใช้รูปนี้เป็นภาพหลัก' })).k, 0);
  assert.equal((await chat([40], { text: 'รูปนี้เหมือนที่ไหน', plan: (n, r, b, fm) => fm.sse(r, 'เชียงใหม่') })).k, 0);
});
