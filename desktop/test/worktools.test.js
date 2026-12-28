// แผนที่โค้ด เปลี่ยนทั้งโปรเจกต์ เทสต์เฉพาะที่เกี่ยว และการอ่านซ้ำเฉพาะที่เปลี่ยน ในแอปคอมและ Kyber Cloud
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs/promises'), os = require('os'), path = require('path');
const { Workspace, AGENT_TOOLS, KIND, READ_ONLY, SUB_TOOLS } = require('../agenttools'), { again } = require('../agent');
process.env.TMPDIR = process.env.TEMP = process.env.TMP = require('fs').mkdtempSync(path.join(os.tmpdir(), 'wt-tmp-')); // ไฟล์เทสต์รันพร้อมกันหลายไฟล์: แยกโฟลเดอร์ชั่วคราว จะได้นับสำเนาที่ค้างเฉพาะของไฟล์นี้
const FILES = {
  'package.json': '{"type":"module","scripts":{"test":"node --test"}}\n', 'src/price.js': 'export const price = x => x.p * x.n;\nexport const old = () => 1;\n', 'src/cart.js': "import { price } from './price.js';\nexport function total(items) {\n  return items.reduce((s, x) => s + price(x), 0);\n}\n",
  'tests/cart.test.js': "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { total } from '../src/cart.js';\ntest('adds up', () => assert.equal(total([{ p: 2, n: 3 }]), 6));\ntest('broken since long ago', () => assert.equal(1, 2));\n",
  'tests/far.test.js': "import test from 'node:test';\ntest('far', () => {});\n", 'img/a.png': '\u0000png',
};
async function make(more = {}, opt = {}) { const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'wt-')); for (const [p, c] of Object.entries({ ...FILES, ...more })) { await fs.mkdir(path.dirname(path.join(dir, p)), { recursive: true }); await fs.writeFile(path.join(dir, p), c); } const ws = new Workspace(dir, opt); ws.step = 1; return { dir, ws, read: p => fs.readFile(path.join(dir, p), 'utf8'), end: () => fs.rm(dir, { recursive: true, force: true }) }; }

test('the three tools are offered with the right permission', () => { const n = new Set(AGENT_TOOLS.map(t => t.function.name)); assert.ok(n.has('code_map') && n.has('change_all') && n.has('run_tests')); assert.deepEqual([KIND.code_map, KIND.change_all, KIND.run_tests], ['read', 'edit', 'bash']); assert.ok(READ_ONLY.has('code_map') && SUB_TOOLS.has('code_map') && !READ_ONLY.has('change_all') && !READ_ONLY.has('run_tests')); });
test('code_map reads the folder on disk', async () => { const x = await make(); try { const t = await x.ws.call('code_map', { find: 'price' }); assert.match(t, /src\/price\.js:1 function price/); assert.match(t, /3\t\[total\]/); assert.match(await x.ws.call('code_map', { path: 'src' }), /src\/cart\.js \(4 lines, used by 1\): total/); assert.match(await x.ws.call('code_map', { path: '../..' }), /^Error/); } finally { await x.end(); } });
test('change_all asks once, writes every file, moves pictures too, and can be undone', async () => {
  const asked = [], x = await make({}, { ask: async r => { asked.push(r); return true; } }); try {
    assert.match(await x.ws.call('change_all', { action: 'rename', from: 'price', to: 'cost' }), /Renamed price to cost: 3 places in 2 files/); assert.match(await x.read('src/cart.js'), /import \{ cost \}[^]*s \+ cost\(x\)/); assert.equal(asked.length, 1); assert.equal(asked[0].kind, 'edit'); assert.match(asked[0].diff, /src\/cart\.js: 2/);
    assert.match(await x.ws.call('change_all', { action: 'move', from: 'src', to: 'app/lib' }), /Moved 2 files/); assert.match(await x.read('tests/cart.test.js'), /\.\.\/app\/lib\/cart\.js/); await assert.rejects(x.read('src/cart.js')); await x.ws.call('change_all', { action: 'move', from: 'img', to: 'pics' }); assert.equal(await x.read('pics/a.png'), '\u0000png');
    x.ws.runFrom = 0; await x.ws.undo(); assert.equal(await x.read('src/cart.js'), FILES['src/cart.js']); assert.equal(await x.read('img/a.png'), '\u0000png');
  } finally { await x.end(); }
  const no = await make({}, { ask: async () => false }); try { assert.match(await no.ws.call('change_all', { action: 'replace', from: 'price', to: 'x' }), /^Error/); assert.equal(await no.read('src/price.js'), FILES['src/price.js']); assert.match(await no.ws.call('change_all', { action: 'move', from: 'src', to: '../out' }), /inside the working folder/); } finally { await no.end(); }
});
test('run_tests picks the tests of the change and names only what it broke', async () => {
  const x = await make(); try {
    assert.match(await x.ws.call('run_tests', {}), /Nothing has been changed yet/); await x.ws.call('read_file', { path: 'src/price.js' }); await x.ws.call('edit_file', { path: 'src/price.js', old_string: 'x.p * x.n', new_string: 'x.p + x.n' }); const t = await x.ws.call('run_tests', {});
    assert.match(t, /^1 test file \(tests\/cart\.test\.js\)/); assert.match(t, /1 new failure:/); assert.match(t, /adds up/); assert.match(t, /5 !== 6/); assert.match(t, /Failed before your change too \(1[^]*broken since long ago/); assert.doesNotMatch(t, /far/);
    assert.equal((await fs.readdir(os.tmpdir())).filter(f => f.startsWith('kyber-before-')).length, 0, 'the copy is gone'); await x.ws.call('edit_file', { path: 'src/price.js', old_string: 'x.p + x.n', new_string: 'x.n * x.p' }); assert.match(await x.ws.call('run_tests', {}), /Nothing new is broken/); assert.match(await x.ws.call('run_tests', { files: ['tests/far.test.js'] }), /All pass/);
  } finally { await x.end(); }
});
test('a file read again: only what changed, as long as the first reading is still in the conversation', () => {
  const L = Array.from({ length: 120 }, (_, i) => 'const value' + i + ' = ' + i + ';'), num = l => l.map((x, i) => String(i + 1).padStart(6) + '\t' + x).join('\n'), M = [{ role: 'assistant', tool_calls: [{ id: 'a', function: { name: 'read_file', arguments: '{"path":"x.js"}' } }] }, { role: 'tool', tool_call_id: 'a', content: num(L) }], now = [...L]; now[60] = 'const other = 1;';
  assert.match(again(M, './x.js', num(L)), /has not changed since you read it/); const t = again(M, 'x.js', num(now)); assert.match(t, /61\tconst other = 1;/); assert.ok(t.length < 900); assert.equal(again(M, 'y.js', num(now)), '');
  assert.equal(again([...M, { role: 'assistant', tool_calls: [{ id: 'b', function: { name: 'read_file', arguments: '{"path":"x.js"}' } }] }, { role: 'tool', tool_call_id: 'b', content: again(M, 'x.js', num(L)) }], 'x.js', num(L)), '', 'asked twice: the whole file'); assert.equal(again([M[0], { ...M[1], content: '[old] ' + num(L).slice(0, 900) }], 'x.js', num(L)), '', 'trimmed: the whole file');
});
test('web_fetch: a discussion comes whole from the site itself, a long page is read on from where it stopped, a closed door is said plainly', async () => {
  const { Workspace } = require('../agenttools.js'), asked = [], page = '<title>x</title><p>' + 'word '.repeat(12000) + 'END</p>';
  const ws = new Workspace(os.tmpdir(), { ask: async () => true, fetchImpl: async u => { asked.push(String(u)); return /busy\.example/.test(u) ? new Response('no', { status: 429 }) : /hn\.algolia|firebaseio/.test(u) ? Response.json({ id: 12, title: 'A new database', author: 'ann', points: 5, text: '', created_at_i: 1.7e9, children: [{ id: 13, author: 'bob', text: 'It lost my data <p>twice', created_at_i: 1.7e9, children: [] }] }) : new Response(page, { headers: { 'content-type': 'text/html' } }); } });
  const t = await ws.web_fetch({ url: 'https://news.ycombinator.com/item?id=12' }); assert.match(t, /^A new database/); assert.match(t, /It lost my data/); assert.ok(!asked.some(u => /news\.ycombinator/.test(u)), 'read from the public interface');
  const one = await ws.web_fetch({ url: 'https://long.example/a' }); assert.match(one, /^HTTP 200/); assert.match(one, /To read on: web_fetch with start=40000/); assert.match(await ws.web_fetch({ url: 'https://long.example/a', start: 40000 }), /END$/);
  assert.match(await ws.web_fetch({ url: 'https://forum.busy.example/t/help/5' }), /^Error: forum\.busy\.example is turning our server away/);
});
