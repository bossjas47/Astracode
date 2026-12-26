// logs.js: ย่อผลเทสและผลติดตั้งยาว ๆ ก่อนถึงโมเดล · ห้ามแตะเนื้อไฟล์ ข้อความเดิมต้องได้ผลเดิม (prompt cache) ปิดได้ต่อ key และต่อคำขอ
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { addModel, fakeModel, makeEnv } from './helpers.mjs';
import { cmdOf, isLog, looksLog, squeeze, squeezeRaw, squeezeRuns, squeezeTools } from '../src/logs.js';

const oks = (n, a = 0) => Array.from({ length: n }, (_, i) => `ok ${a + i} - passes`).join('\n'), LOG = `${oks(400)}\nnot ok 401 - sums the cart\n  Error: expected 3 got 4\n      at cart.js:12:5\n${oks(400, 402)}\n# tests 801\n# fail 1`;
const bash = (id, command, content, name = 'Bash') => [{ role: 'assistant', content: null, tool_calls: [{ id, type: 'function', function: { name, arguments: JSON.stringify({ command }) } }] }, { role: 'tool', tool_call_id: id, content }];

test('which commands print logs, and which print something the AI must see word for word', () => {
  for (const c of ['npm test', 'cd app && npm ci', 'pnpm build 2>&1 | tail -200', 'pytest -q', 'pip install -r requirements.txt', 'cargo build', 'npx vitest run', 'gh run view 12 --log-failed', 'gh api "repos/a/b/actions/jobs/1/logs"', 'glab ci trace']) assert.ok(isLog(c) > 0, c);
  for (const c of ['cat src/app.js', 'git diff', "sed -n '1,200p' a.py", 'npm test # full', 'npm test && cat out.txt', 'rg todo', 'gh run view 12', 'gh run list', 'gh run view 12 --log # full', '']) assert.equal(isLog(c), 0, c);
  assert.equal(isLog('node scripts/list.js'), 1); assert.ok(!looksLog(JSON.stringify(Array.from({ length: 90 }, (_, i) => ({ id: i, name: 'x' })), null, 1))); assert.ok(looksLog(LOG));
  assert.equal(cmdOf('Read', { file_path: 'a' }), ''); assert.equal(cmdOf('shell', '{"command":["bash","-lc","npm test"]}'), 'bash -lc npm test'); assert.equal(cmdOf('exec', '{broken'), '');
});
test('the failure, its place and the summary stay; the same text always gives the same result; short text is left alone', () => {
  const s = squeeze(LOG); assert.ok(s.length < LOG.length * .3, `${s.length} of ${LOG.length}`); for (const re of [/not ok 401 - sums the cart/, /expected 3 got 4/, /cart\.js:12:5/, /# fail 1/, /lines left out \(\d+ passed tests\)/, /Shortened by Kyber: 805 lines to \d+/, /# full/]) assert.match(s, re);
  assert.equal(squeeze(LOG), s); assert.equal(squeeze(s), s); assert.equal(squeeze('ok 1\nnot ok 2'), 'ok 1\nnot ok 2');
  const code = Array.from({ length: 500 }, (_, i) => `const value${i} = compute(${i}, "text ${i}");`).join('\n'), h = [...bash('a', 'cat big.js', code), ...bash('b', 'node print.js', code), ...bash('c', 'npm test # full', LOG)], before = JSON.stringify(h); assert.deepEqual(squeezeTools(h), { saved: 0, fresh: 0 }); assert.equal(JSON.stringify(h), before);
});
test('a whole conversation: old and new logs, both message shapes, and only the newest is counted', () => {
  const h = [{ role: 'user', content: 'fix it' }, ...bash('a', 'npm test', LOG), ...bash('b', 'npm test', [{ type: 'text', text: LOG }])], r = squeezeTools(h); assert.ok(r.fresh > 5000 && r.saved === 2 * r.fresh); assert.ok(h[2].content.length < 5000 && h[4].content[0].text.length < 5000);
  const raw = [{ role: 'user', content: 'x' }, { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'npm test' } }, { type: 'tool_use', id: 't2', name: 'Read', input: { file_path: 'a' } }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: LOG, cache_control: { type: 'ephemeral' } }, { type: 'tool_result', tool_use_id: 't2', content: LOG }] }], keep = JSON.stringify(raw), o = squeezeRaw(raw);
  assert.equal(JSON.stringify(raw), keep, 'the original is not changed'); assert.ok(o[2].content[0].content.length < 5000); assert.deepEqual(o[2].content[0].cache_control, { type: 'ephemeral' }); assert.equal(o[2].content[1].content, LOG); assert.equal(squeezeRaw(raw.slice(0, 1)).length, 1);
});
test('run results from the Code page: an error in the middle of a long log is not cut away; other text is cut in the middle as before', () => {
  const t = `[ผลการรันคำสั่ง]\n\n$ npm test\n(exit 1)\n${LOG}\n\n$ node a.js\n(exit 0)\nhello\n\nดูผลแล้วแก้ต่อถ้ายังมีปัญหา`, s = squeezeRuns(t); assert.ok(s.length < 5000); assert.match(s, /expected 3 got 4/); assert.match(s, /\]\n\n\$ node a\.js\n\(exit 0\)\nhello\n\nดูผลแล้ว/);
  const long = squeezeRuns(`x\n\n$ node a.js\n(exit 0)\n${'some words here. '.repeat(2000)}`); assert.ok(long.length < 7000); assert.match(long, /ตัดกลาง/); assert.equal(squeezeRuns('hello $ npm test'), 'hello $ npm test');
});
test('API: on by itself, off for one request, off for a key; the total is counted without saying whose it is', async () => {
  const fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ id: 'x', choices: [{ message: { role: 'assistant', content: 'ok' }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 2 } })); });
  const t = await makeEnv({ K: 'k' }), u = await t.user({ balance: 20 }); addModel(t.DB, { name: 'Chat One', base_url: fm.url }); const { data: k } = await t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'laptop' } }), id = (await t.json('/api/keys', { cookie: u.cookie })).data[0].id;
  const ask = async (h = {}) => { const r = await t.call('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + k.key, ...h }, body: { model: 'chat-one', messages: [{ role: 'user', content: 'fix it' }, ...bash('a', 'npm test', LOG)], tools: [{ type: 'function', function: { name: 'Bash', parameters: { type: 'object', properties: {} } } }] } }); assert.equal(r.status, 200, await r.clone().text()); await r.text(); await Promise.all(t.ctx.pending); return fm.hits.at(-1).body.messages.find(m => m.role === 'tool').content; };
  const short = await ask(); assert.ok(short.length < 5000); assert.match(short, /expected 3 got 4/); const sum = () => +(t.DB.raw.prepare("SELECT value FROM settings WHERE key LIKE 'log_saved:%'").get()?.value || 0), one = sum(); assert.ok(one > 5000);
  assert.equal(await ask({ 'x-kyber-full-context': '1' }), LOG); assert.equal((await t.json('/api/keys/' + id, { method: 'PUT', cookie: u.cookie, body: { full_log: true } })).status, 200); assert.equal((await t.json('/api/keys', { cookie: u.cookie })).data[0].full_log, 1); assert.equal(await ask(), LOG); assert.equal(sum(), one);
  await t.json('/api/keys/' + id, { method: 'PUT', cookie: u.cookie, body: { full_log: false } }); assert.ok((await ask()).length < 5000);
  const c = await t.call('/v1/messages', { method: 'POST', headers: { 'x-api-key': k.key }, body: { model: 'chat-one', max_tokens: 100, messages: [{ role: 'user', content: 'fix it' }, { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'npm test' } }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: LOG }] }] } }); assert.equal(c.status, 200); await c.text(); assert.ok(JSON.stringify(fm.hits.at(-1).body).length < 9000);
});

test('a long CI log: the time in front of each line does not hide what passed, and every check that failed survives', () => {
  const stamp = i => `2026-12-17T11:58:${String(i % 60).padStart(2, '0')}.6825575Z `, pass = Array.from({ length: 900 }, (_, i) => `ok ${i + 1} - an error number ${i} from the shop is shown, failed payments are refunded and the missing item is refused`), warn = Array.from({ length: 60 }, (_, i) => `# (node:${2000 + i}) Warning: Module type of file:///home/runner/work/shop/src/part${String.fromCharCode(97 + i % 26)}${i}.js is not specified`), bad = ['FAIL flow: the cart keeps its items  2 items instead of 3', 'FAIL flow: a slip can be sent twice  button still there'];
  const log = [...pass.slice(0, 500), ...warn, ...pass.slice(500, 800), bad[0], 'ok   flow: sign in with an error message', bad[1], ...pass.slice(800), '2 check(s) failed', '##[error]Process completed with exit code 1.', 'Post job cleanup.'].map((l, i) => stamp(i) + l).join('\n'), s = squeeze(log);
  for (const l of [...bad, '2 check(s) failed', 'exit code 1']) assert.ok(s.includes(l), l); assert.ok(s.length < 9000, 'too long: ' + s.length); assert.doesNotMatch(s, /2026-12-17T/); assert.match(s, /time in front of each line was removed/); assert.equal(squeeze(log), s);
  const gh = squeeze(log.split('\n').map((l, i) => (i < 700 ? 'test\tUnit tests\t' : 'pages\tBrowser\t') + l).join('\n')); assert.match(gh, /\n\[pages > Browser\]\n/); for (const l of bad) assert.ok(gh.includes(l), l);
});
test('more failures than fit: the first ones and the last ones stay, and it stays short', () => {
  const s = squeeze(Array.from({ length: 700 }, (_, i) => `FAIL tests/part-${String.fromCharCode(97 + i % 26)}${String.fromCharCode(97 + (i / 26 | 0) % 26)}.test.js  the total of the ${['cart', 'shop', 'slip', 'plan'][i % 4]} is wrong in case ${String.fromCharCode(97 + (i / 7 | 0) % 26)}`).join('\n') + '\nTests: 700 failed, 3 passed');
  assert.match(s, /part-aa\.test/); assert.match(s, /Tests: 700 failed/); assert.match(s, /lines left out/); assert.ok(s.length < 12500, 'too long: ' + s.length);
});
