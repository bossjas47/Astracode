// ส่วนท้าย: อาร์กิวเมนต์ของเครื่องมือที่โมเดลเขียน JSON พลาด
// คำตอบที่ทำงานนาน: ตัวรันของ Cloudflare อยู่ได้ 15 นาที เกินนั้นคำตอบหายทั้งก้อนและไม่ถูกคิดเงิน จึงต้องสรุปหรือบันทึกเท่าที่มีก่อนถึงเส้น
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';

const chunk = (res, delta, more = {}) => res.write('data: ' + JSON.stringify({ choices: [{ delta, ...more.c }], ...more.o }) + '\n\n'), PAGE = '<html><body><h1>Tea</h1></body></html>';
const tool = (res, name, args) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); chunk(res, { tool_calls: [{ index: 0, id: 'c' + Math.random(), type: 'function', function: { name, arguments: JSON.stringify(args) } }] }); chunk(res, {}, { c: { finish_reason: 'tool_calls' }, o: { usage: { prompt_tokens: 100, completion_tokens: 50 } } }); res.end('data: [DONE]\n\n'); };
const hang = (res, words) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const w of words) chunk(res, { content: w }); }; // เขียนแล้วเงียบไปเลย ไม่จบ
async function setup(env, plan) {
  let fm; fm = await fakeModel((req, res, body) => plan(fm, res, body)); const t = await makeEnv({ K: 'k', ...env }), m = addModel(t.DB, { name: 'M', base_url: fm.url }); await t.json('/api/version'); t.DB.raw.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id);
  const p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6, price: 299 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const row = q => t.DB.raw.prepare(q).get(), ask = async (text, more = {}) => { const t0 = Date.now(), ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: m.id, ...more } })); return { ev, ms: Date.now() - t0, said: ev.filter(e => e.t).map(e => e.t).join('') }; };
  return { t, m, u, fm, row, ask };
}

test('an answer that reaches the limit in the middle of writing is saved, charged and explained', async () => {
  const { t, fm, row, ask } = await setup({ RUN_HARD_MS: '400' }, (fm, res) => hang(res, ['The first ', 'half']));
  const { ev, ms, said } = await ask('Write a long story'); assert.ok(ms < 5000, ms + ' ms'); assert.equal(said, 'The first half\n\nThis answer reached its 14 minute limit. The work finished so far is saved. Type "continue" to go on from here.');
  assert.ok(!ev.some(e => e.error) && ev.at(-1).done && ev.at(-1).mid, 'ends like any other answer'); assert.equal(row("SELECT content FROM messages WHERE role='assistant'").content, said);
  assert.equal(row('SELECT COUNT(*) n FROM usage').n, 1); assert.equal(row("SELECT COUNT(*) n FROM events WHERE kind='timeup'").n, 1); assert.equal(row("SELECT COUNT(*) n FROM events WHERE kind IN ('error','empty','fallback')").n, 0, 'the model is not blamed');
  assert.equal(fm.hits.length, 1, 'not tried again'); assert.match((await ask('เล่าเรื่องยาว ๆ')).said, /พิมพ์ "ทำต่อ"/); fm.close(); t.DB.raw.close?.();
});
test('the page made before the limit stays, and both rounds are charged', async () => {
  const { fm, row, ask } = await setup({ RUN_HARD_MS: '700' }, (fm, res, body) => body.messages.some(x => x.role === 'tool') ? hang(res, ['Now I add']) : tool(res, 'artifact', { title: 'Tea', html: PAGE }));
  const { said, ev } = await ask('make a tea page'); assert.match(said, /\[\[art:1\|1\|Tea\]\][^]*Now I add[^]*Type "continue"/); assert.equal(ev.at(-1).done, true); assert.equal(row('SELECT html FROM artifact_versions').html, PAGE);
  const use = row('SELECT COUNT(*) n, SUM(tokens_in) i, SUM(tokens_out) o FROM usage'); assert.equal(use.n, 1); assert.ok(use.i > 100 && use.o > 50, JSON.stringify(use)); fm.close();
});
test('near the limit: a finished page is still saved, other tools do not run any more', async () => {
  const { fm, row, ask } = await setup({ RUN_SOFT_MS: '1' }, (fm, res, body) => body.messages.some(x => x.role === 'tool') ? fm.sse(res, 'Here is the page.') : tool(res, 'artifact', { title: 'Tea', html: PAGE }));
  const { said } = await ask('make a tea page'); assert.match(said, /\[\[art:1\|1\|Tea\]\][^]*Here is the page\./); assert.equal(fm.hits.length, 2); assert.doesNotMatch(fm.hits[1].body.messages.at(-1).content, /^Not run/); assert.equal(row('SELECT html FROM artifact_versions').html, PAGE); fm.close();
  const b = await setup({ RUN_SOFT_MS: '1' }, (fm, res, body) => body.messages.some(x => x.role === 'tool') ? fm.sse(res, 'I could not look it up.') : tool(res, 'web_search', { query: 'tea' }));
  assert.equal((await b.ask('search the web for tea')).said, 'I could not look it up.'); assert.match(b.fm.hits[1].body.messages.at(-1).content, /^Not run/); b.fm.close();
});
const calls = (res, list, end = true) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); list.forEach(([name, args], i) => chunk(res, { tool_calls: [{ index: i, id: 'c' + i + Math.random(), type: 'function', function: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) } }] })); if (!end) return; chunk(res, {}, { c: { finish_reason: 'tool_calls' }, o: { usage: { prompt_tokens: 100, completion_tokens: 50 } } }); res.end('data: [DONE]\n\n'); };
const project = async (t, u) => { const p = await t.json('/api/projects', { method: 'POST', cookie: u.cookie, body: { name: 'shop' } }); return p.id || p.data?.id || t.DB.raw.prepare('SELECT id FROM projects').get().id; };
const wrote = ev => ev.filter(e => e.step?.k === 'write' || e.k === 'write').map(e => e.step || e).filter(s => s.st === 'ok').map(s => s.q);
test('Code: a file finished after the time line is saved, and the page goes on by itself to check it', async () => {
  const { t, u, fm, ask } = await setup({ RUN_SOFT_MS: '1' }, (fm, res) => calls(res, [['write_file', { path: 'index.html', content: PAGE }]])), pid = await project(t, u);
  const { ev } = await ask('build the page', { project_id: pid }); assert.equal(fm.hits.length, 1, 'not asked to write it again'); assert.ok(JSON.stringify(ev).includes('<h1>Tea</h1>'), 'the page gets the file'); assert.deepEqual(wrote(ev), ['index.html']); assert.equal(ev.at(-1).more, true); fm.close();
});
test('Code: cut in the middle of the second file, the first one stays', async () => {
  const { t, u, fm, ask } = await setup({ RUN_HARD_MS: '500' }, (fm, res) => calls(res, [['write_file', { path: 'index.html', content: PAGE }], ['write_file', '{"path":"app.js","content":"let half = 1; let']], false)), pid = await project(t, u);
  const { ev, ms } = await ask('build the page', { project_id: pid }); assert.ok(ms < 6000, ms + ' ms'); assert.equal(fm.hits.length, 1); assert.deepEqual(wrote(ev), ['index.html']); assert.equal(ev.at(-1).more, true); assert.ok(!ev.some(e => e.error)); fm.close();
});
test('a model that keeps calling tools after that still ends', async () => {
  const { fm, ask } = await setup({ RUN_SOFT_MS: '1' }, (fm, res) => tool(res, 'artifact', { title: 'Tea', html: PAGE })); const { ev } = await ask('make a tea page'); assert.equal(ev.at(-1).done, true); assert.ok(fm.hits.length <= 3, String(fm.hits.length)); fm.close();
});
test('Code: when the limit is reached the page is told that work is left, so it goes on by itself', async () => {
  const { t, u, fm, ask } = await setup({ RUN_HARD_MS: '400' }, (fm, res) => hang(res, ['I will start'])); const p = await t.json('/api/projects', { method: 'POST', cookie: u.cookie, body: { name: 'shop' } }), pid = p.id || p.data?.id || t.DB.raw.prepare('SELECT id FROM projects').get().id;
  const { ev, said } = await ask('build it', { project_id: pid }); assert.equal(ev.at(-1).more, true); assert.equal(said, 'I will start'); fm.close();
});
test('the last look at a page that copies a picture: no more fixes, but a better earlier page comes back', async () => {
  const { likeness } = await import('../src/likeness.js'); let i = 0; const scores = [70, 60], L = likeness({ compare: async () => ({ ok: true, score: scores[i++], result: 'x' }), page: async () => 'page ' + i });
  assert.ok((await L.next({ msgs: [] })).note); assert.deepEqual(await L.next({ msgs: [], last: true }), { back: 'page 1', score: 70 }); assert.equal(await likeness({ compare: async () => assert.fail('nothing to go back to'), page: async () => '' }).next({ msgs: [], last: true }), null);
});

test('tool calls with slightly broken JSON are read, badly broken ones are explained to the model', async () => {
  const { toolArgs } = await import('../src/toolargs.js'); assert.deepEqual(toolArgs('{"a":"x\\ny"}'), { args: { a: 'x\ny' } }); assert.deepEqual(toolArgs(''), { args: {} }); assert.deepEqual(toolArgs('[1]').args, {});
  assert.deepEqual(toolArgs('{"a":"line 1\nline\t2","b":"it\\\'s \\d+",}'), { args: { a: 'line 1\nline\t2', b: "it's \\d+" }, mended: true });
  assert.match(toolArgs('{"html":"<p class="a">Hi</p>"}').bad, /not valid JSON, near: "[^]*class[^]*write " as \\"/); assert.match(toolArgs('{"html":"<p>Hi').bad, /they stop before the end[^]*fewer or shorter edits/);
  const raw = (res, args) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); chunk(res, { tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'artifact', arguments: args } }] }); chunk(res, {}, { c: { finish_reason: 'tool_calls' }, o: { usage: { prompt_tokens: 10, completion_tokens: 5 } } }); res.end('data: [DONE]\n\n'); }; let n = 0;
  const { fm, row, ask } = await setup({}, (fm, res) => ++n === 1 ? raw(res, '{"title":"Tea","html":"<p class="a">Tea</p>"}') : n === 2 ? raw(res, '{"title":"Tea","html":"<html><body>\n<h1>Tea</h1></body></html>"}') : fm.sse(res, 'Done.'));
  const { said } = await ask('make a tea page'); assert.match(said, /\[\[art:1\|1\|Tea\]\]/); assert.match(fm.hits[1].body.messages.at(-1).content, /not valid JSON/); assert.equal(row('SELECT html FROM artifact_versions').html, '<html><body>\n<h1>Tea</h1></body></html>');
  for (const h of fm.hits.slice(1)) for (const m of h.body.messages) for (const c of m.tool_calls || []) JSON.parse(c.function.arguments); assert.equal(row("SELECT detail FROM events WHERE kind='badargs'").detail, 'artifact 45'); fm.close();
});
