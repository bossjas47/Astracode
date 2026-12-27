// เครื่องมือ script: หลายขั้นในคำขอเดียว (script.js) และการต่อเข้ากับตัวคุมรอบ (agent.js)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'), fs = require('fs'), path = require('path');
const { runScript } = require('../script');
const { runAgent } = require('../agent');
const { Workspace, AGENT_TOOLS, READ_ONLY } = require('../agenttools');

const dir = files => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kyber-s-')); for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); } return d; };
const at = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
const go = (d, code, o = {}) => { const ws = new Workspace(d, o.ws); return runScript(code, { call: (n, a) => ws.call(n, a), ...o }); };

test('script: search, change many files and run a command in one go', async () => {
  const d = dir({ 'a.js': 'const oldName = 1;\nmodule.exports = oldName;\n', 'lib/b.js': 'require("../a"); // oldName\n', 'c.txt': 'oldName' });
  const r = await go(d, `const hits = await grep('oldName', { glob: '*.js' });
const files = [...new Set(hits.map(h => h.path))];
for (const p of files) await edit(p, 'oldName', 'newName', { all: true });
const t = await sh('node -e "console.log(require(\\'./a.js\\'))"');
return { files: files.sort(), lines: hits.length, code: t.code, out: t.out.trim() };`);
  assert.equal(r.ok, true, r.text); assert.match(r.text, /edit_file 2/); assert.match(r.text, /Changed files: .*a\.js/);
  assert.deepEqual(JSON.parse(r.text.split('Result:\n')[1]), { files: ['a.js', 'lib/b.js'], lines: 3, code: 0, out: '1' });
  assert.equal(at(d, 'lib/b.js'), 'require("../a"); // newName\n'); assert.equal(at(d, 'c.txt'), 'oldName');
});

test('script: read gives the whole file as it is, so read, change and write back loses nothing', async () => {
  const long = 'x'.repeat(5000), body = Array.from({ length: 3000 }, (_, i) => 'line ' + i).join('\n') + '\n' + long + '\nsk-abcdefghijklmnopqrstuvwxyz\nError: not an error\n';
  const d = dir({ 'big.txt': body, 'err.txt': 'Error: this is the content\n' });
  const r = await go(d, `const t = await read('big.txt'); await write('big.txt', t.replace('line 7\\n', 'line seven\\n')); return [t.length, await read('big.txt', { offset: 8, limit: 1 }), await read('err.txt')];`);
  assert.equal(r.ok, true, r.text); assert.equal(at(d, 'big.txt'), body.replace('line 7\n', 'line seven\n'));
  assert.deepEqual(JSON.parse(r.text.split('Result:\n')[1]), [body.length, 'line seven', 'Error: this is the content\n']);
});

test('script: stops at the first error, names the line and what is already saved', async () => {
  const d = dir({ 'a.txt': 'one', 'b.txt': 'two' });
  const r = await go(d, `await edit('a.txt', 'one', 'ONE');\nprint('first done');\nawait edit('b.txt', 'nope', 'x');\nawait edit('b.txt', 'two', 'TWO');`);
  assert.equal(r.ok, false); assert.match(r.text, /^Error: the script stopped at line 3: /); assert.match(r.text, /Changed files: a\.txt \(these changes are saved/); assert.match(r.text, /first done/);
  assert.equal(at(d, 'a.txt'), 'ONE'); assert.equal(at(d, 'b.txt'), 'two');
  assert.match((await go(d, 'const x = ;')).text, /at line 1: SyntaxError/);
  assert.match((await go(d, '\n\nfoo.bar();')).text, /at line 3: ReferenceError: foo is not defined/);
  assert.match((await go(d, `const fs = require('fs');`)).text, /no modules here/);
  assert.match((await go(d, `await read('missing.txt')`)).text, /at line 1: .*missing\.txt/);
});

test('script: a failed command and a broken file are reported even when the script says nothing', async () => {
  const d = dir({ 'a.js': 'const a = 1;\n' });
  const r = await go(d, `await edit('a.js', 'const a = 1;', 'const a = ;'); await sh('node a.js');`);
  assert.equal(r.ok, true); assert.match(r.text, /syntax error/); assert.match(r.text, /sh exit 1: node a\.js/); assert.match(r.text, /nothing was returned/);
});

test('script: nothing on the computer is reachable except through the tools', async () => {
  const d = dir({ 'a.txt': 'x' });
  const probe = `const out = {}; const t = (k, f) => { try { out[k] = String(f()); } catch (e) { out[k] = 'no: ' + e.message; } };
t('process', () => typeof process); t('fetch', () => typeof fetch); t('send', () => typeof __send);
t('fn', () => Function('return typeof process')()); t('up', () => read.constructor.constructor('return typeof process')()); t('eval', () => eval('typeof process'));
t('err', () => { try { null.x; } catch (e) { return e.constructor.constructor('return typeof process')(); } });
t('caller', () => { const f = function () { return f.caller; }; return f(); });
return out;`;
  const r = await go(d, probe), o = JSON.parse(r.text.split('Result:\n')[1]);
  assert.equal(o.process, 'undefined'); assert.equal(o.fetch, 'undefined'); assert.equal(o.send, 'undefined');
  for (const k of ['fn', 'up', 'eval', 'err']) assert.match(o[k], /^no: /, k + ' ' + o[k]);
  assert.match((await go(d, 'while (true) {}', { idleMs: 700 })).text, /endless loop/);
  assert.match((await go(d, `for (let i = 0; i < 9; i++) await read('a.txt');`, { maxSteps: 5 })).text, /more than 5 steps/);
  const ac = new AbortController(); setTimeout(() => ac.abort(), 400); assert.equal((await go(d, 'await sleep(30000)', { signal: ac.signal })).ok, false);
});

test('script: every step still asks for permission, and changes outside the folder are refused like a direct call', async () => {
  const d = dir({ 'a.txt': 'one' }), asked = [];
  const r = await go(d, `await read('a.txt'); await edit('a.txt', 'one', 'two'); await sh('echo hi');`, { ws: { ask: async q => { asked.push(q.kind); return q.kind !== 'bash'; } } });
  assert.deepEqual([...new Set(asked)], ['read', 'edit', 'bash']); assert.equal(r.ok, false); assert.match(r.text, /ไม่อนุญาต/); assert.equal(at(d, 'a.txt'), 'two');
});

// โมเดลปลอมหนึ่งรอบ = ข้อความหรือการเรียกเครื่องมือ
const model = turns => { const seen = []; return { seen, fetch: async (u, init) => { seen.push(JSON.parse(init.body)); const t = turns.shift() || { text: 'จบ' }, ev = []; if (t.text) ev.push({ choices: [{ delta: { content: t.text } }] }); (t.calls || []).forEach(([name, args], i) => ev.push({ choices: [{ delta: { tool_calls: [{ index: i, id: `c${seen.length}_${i}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] })); const b = ev.map(e => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]'; return { ok: true, status: 200, body: (async function* () { yield new TextEncoder().encode(b); })() }; } }; };
const agent = async (d, turns, o = {}) => { const ws = new Workspace(d), ev = [], m = model(turns), messages = o.messages || [{ role: 'system', content: 's' }, { role: 'user', content: 'go' }]; let stats; await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools: AGENT_TOOLS, fetchImpl: m.fetch, onEvent: e => { ev.push(e); if (e.type === 'stats') stats = e.stats; }, retryWaits: [1], callTool: (n, a) => ws.call(n, a), onStep: () => ++ws.step, ...o }); return { ws, ev, messages, stats, seen: m.seen }; };

test('agent loop: steps inside a script count as real work (changed files, tests run, undo)', async () => {
  const d = dir({ 'a.js': 'module.exports = 1;\n', 'a.test.js': 'require("assert").equal(require("./a"), 2)\n' });
  const { ws, ev, messages, stats } = await agent(d, [{ calls: [['script', { title: 'แก้แล้วเทสต์', code: `await edit('a.js', '= 1', '= 2'); return (await sh('node a.test.js')).code;` }]] }, { text: 'เสร็จ' }]);
  assert.equal(at(d, 'a.js'), 'module.exports = 2;\n'); assert.equal(stats.scripts, 1); assert.equal(stats.scriptSteps, 2); assert.equal(stats.gated || 0, 0, 'edited and tested in the script: no reminder to verify');
  assert.match(messages.find(m => m.role === 'tool').content, /Script done: edit_file 1, bash 1/);
  assert.deepEqual(ev.filter(e => e.type === 'sub').map(e => [e.title, e.name]), [['แก้แล้วเทสต์', 'edit_file'], ['แก้แล้วเทสต์', 'bash']]);
  await ws.undo(); assert.equal(at(d, 'a.js'), 'module.exports = 1;\n');
});

test('agent loop: an edit in a script without a test still gets the reminder, and a failing test inside is not forgotten', async () => {
  const one = await agent(dir({ 'a.js': 'let a = 1;\n' }), [{ calls: [['script', { code: `await edit('a.js', '1', '2')` }]] }, { text: 'เสร็จ' }, { text: 'ไม่มีเทสต์' }]);
  assert.equal(one.stats.gated, 1);
  const two = await agent(dir({ 'a.js': 'process.exit(3);\n' }), [{ calls: [['script', { code: `await edit('a.js', '3', '4'); await sh('node a.js test');` }]] }, { text: 'เสร็จ' }, { text: 'ok' }, { text: 'ok' }, { text: 'ok' }]);
  assert.ok(two.messages.some(m => /last checks still fail/.test(String(m.content))));
});

test('agent loop: plan approval and plan mode also hold inside a script', async () => {
  const d = dir({ 'a.js': 'let a = 1;\n' });
  const r = await agent(d, [{ calls: [['script', { code: `await read('a.js'); await edit('a.js', '1', '2')` }]] }, { text: 'ok' }], { planGate: true, messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'x'.repeat(700) }] });
  assert.equal(at(d, 'a.js'), 'let a = 1;\n'); assert.match(r.messages.find(m => m.role === 'tool').content, /call propose_plan and wait/); assert.ok(READ_ONLY.has('script'));
  assert.match((await runScript(`await tool('script', { code: '1' })`, { call: async () => 'x' })).text, /cannot be used inside a script/);
});

test('script: map, rename and tests are functions, and count as work of the job', async () => {
  const d = dir({ 'package.json': '{"type":"commonjs","scripts":{"test":"node --test"}}', 'src/tax.js': 'function getTax(n) {\n  return n * 0.07;\n}\nmodule.exports = { getTax };\n', 'src/bill.js': "const { getTax } = require('./tax');\nfunction bill(n) {\n  return n + getTax(n);\n}\nmodule.exports = { bill };\n", 'test/bill.test.js': "const { test } = require('node:test'), assert = require('node:assert'); const { bill } = require('../src/bill');\ntest('bill adds tax', () => assert.equal(bill(100), 107));\n" });
  const r = await go(d, `const m = await map('getTax'); const n = await rename('getTax', 'taxFor', { path: 'src/tax.js' }); const t = await tests(); return { m, n, t };`);
  assert.equal(r.ok, true, r.text); const o = JSON.parse(r.text.split('Result:\n')[1]);
  assert.match(o.m, /src\/tax\.js:1-3 function getTax/); assert.match(o.m, /\[bill\]/); assert.match(at(d, 'src/bill.js'), /const \{ taxFor \} = require[\s\S]*n \+ taxFor\(n\)/); assert.match(o.t, /1 passed|pass/i);
  assert.match(r.text, /code_map 1, change_all 1, run_tests 1/);
});

test('script: a word edge that JavaScript turned into a backspace still finds the word', async () => {
  const d = dir({ 'a.js': 'const tax = 1;\nconst taxes = 2;\n' });
  const r = await go(d, `return (await grep('\\btax\\b')).map(x => x.line);`); assert.equal(r.ok, true, r.text); assert.deepEqual(JSON.parse(r.text.split('Result:\n')[1]), [1]);
});

test('agent loop: diff and grep that end with 1 only say "different" or "not found"; a failing test next to them still counts', async () => {
  const back = async cmd => (await agent(dir({ 'a.js': 'let a = 1;\n', 'b.js': 'let b = 1;\n', 't.js': 'process.exit(1);\n' }), [{ calls: [['script', { code: `await edit('a.js', '1', '2'); await sh('node -e "0" test'); await sh(${JSON.stringify(cmd)});` }]] }, { text: 'เสร็จ' }, { text: 'ok' }, { text: 'ok' }, { text: 'ok' }])).messages.some(m => /last checks still fail/.test(String(m.content)));
  assert.equal(await back('git diff --no-index a.js b.js'), false); assert.equal(await back('git grep nothing_here -- a.js || git diff --no-index a.js b.js'), false);
  assert.equal(await back('node t.js && git diff'), true); assert.equal(await back('node t.js'), true);
});
