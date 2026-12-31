// ย้ายภาษาโดยผลเหมือนเดิม (sameresults.js): บันทึกของเก่า เทียบของใหม่ทีละเคส · คู่ทดสอบเป็น CommonJS กับ ES module และเซิร์ฟเวอร์สองตัว จึงรันได้ทุกเครื่องที่มี Node
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs/promises'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
process.env.KYBER_HOME = require('fs').mkdtempSync(path.join(os.tmpdir(), 'sr-home-'));
const { Workspace, toolsFor, toolFit } = require('../agenttools'), { PORT } = require('../workkit');
async function make(files) { const dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'sr-'))), asked = [], write = async (p, c) => { await fs.mkdir(path.dirname(path.join(dir, p)), { recursive: true }); await fs.writeFile(path.join(dir, p), c); }; for (const [p, c] of Object.entries(files)) await write(p, c); const ws = new Workspace(dir, { ask: async r => { asked.push(r); return true; } }); return { dir, ws, asked, write, read: p => fs.readFile(path.join(dir, p), 'utf8'), go: a => ws.call('same_results', a), end: () => fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }).catch(() => {}) }; }
const OLD = "const vat = 0.07;\nfunction total(price, qty) { if (qty <= 0) throw new Error('qty'); return { sum: price * qty, all: Math.round(price * qty * (1 + vat) * 100) / 100 }; }\nmodule.exports = { total };\n", NEW = OLD.replace('module.exports = { total }', 'export { total }');

test('same_results is offered when code moves to another language, not for other kinds of moving', async () => {
  const names = o => toolsFor(o).map(t => t.function.name); assert.ok(!names({}).includes('same_results')); assert.ok(names({ port: true }).includes('same_results')); const x = await make({ 'a.txt': 'a' });
  try { assert.equal((await toolFit(x.dir, 'ย้ายระบบราคาจาก PHP เป็น Node')).port, true); assert.equal((await toolFit(x.dir, 'ต่อเลย', { port: true })).port, true, 'stays on'); } finally { await x.end(); }
  for (const t of ['ทำระบบนี้เป็นภาษา Go แทน Python', 'rewrite this in go', 'port the parser to rust', 'migrate from express to fastify', 'เขียนใหม่ด้วย TypeScript']) assert.ok(PORT.test(t), t); for (const t of ['ทำเว็บด้วย React ให้หน่อย', 'สร้าง API ด้วย Express', 'แปลงไฟล์เป็น PDF', 'move the button to the top', 'translate it to Thai', 'ย้ายปุ่มไปทางขวา']) assert.ok(!PORT.test(t), t);
});
test('functions: record the old program, find what the new one does differently, then all the same', async () => {
  const x = await make({ 'old/price.cjs': OLD, 'new/price.mjs': NEW.replace('* 100) / 100', '* 10) / 10') }); try {
    const p = await x.go({ action: 'plan', path: 'old' }); assert.match(p, /^1 file of the old program/); assert.match(p, /old\/price\.cjs/);
    const r = await x.go({ action: 'record', part: 'price', run: { file: 'old/price.cjs' }, cases: [{ call: 'total', args: [99.5, 3] }, { call: 'total', args: [10, 2] }] }); assert.match(r, /^RECORDED price: \d+ cases of the old program \(2 of yours, \d+ tried on top/); const kept = JSON.parse(await x.read('same-results/price.json')); assert.ok(kept.cases.length > 5);
    const d = await x.go({ action: 'compare', part: 'price', run: { file: 'new/price.mjs' } }); assert.match(d, /^DIFFERENT in price: \d+ of \d+ cases\./); assert.match(d, /total\(99, 3\) \(tried on top\)\n {3}all: was 317\.79, now 317\.8/); assert.match(d, /decimals: the new one keeps fewer digits after the point/);
    await x.write('new/price.mjs', NEW); x.ws.cwd = os.tmpdir(); // cd ในเทอร์มินัลพาออกนอกโปรเจกต์ไปแล้ว
    assert.match(await x.go({ action: 'compare', part: 'price', run: { file: 'new/price.mjs' } }), /^SAME: price, all \d+ cases give the same result as the old program/);
    assert.match(await x.go({ action: 'compare' }), /^SAME: price/, 'without part it runs what was compared before'); assert.match(await x.go({ action: 'compare', part: 'nothing', run: { file: 'new/price.mjs' } }), /^Error: /);
  } finally { await x.end(); }
});
test('a server: status, body and order count; what the user allows to differ does not', async () => {
  const srv = (o = {}) => `const http = require('http'); let l = [], n = 0; http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }).on('end', () => { const send = (s, x) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(x)); }; if (q.method === 'POST') { let v; try { v = JSON.parse(b); } catch { return send(400, { error: 'bad' }); } if (!v?.name) return send(${o.bad || 422}, { error: 'name' }); l.push({ id: ++n, name: v.name }); return send(201, l.at(-1)); } send(200, { by: '${o.by || 'old'}', items: l }); }); }).listen(process.env.PORT);`;
  const x = await make({ 'old/s.cjs': srv(), 'new/s.cjs': srv({ bad: 400, by: 'new' }) }); try {
    const cases = [{ method: 'POST', path: '/items', body: { name: 'ข้าว' }, keep: { id: 'id' } }, { method: 'POST', path: '/items', body: {} }, { method: 'GET', path: '/items' }];
    assert.match(await x.go({ action: 'record', part: 'api', run: { start: 'node old/s.cjs' }, cases, more: false }), /^RECORDED api: 3 cases/); const d = await x.go({ action: 'compare', part: 'api', run: { start: 'node new/s.cjs' }, ignore: ['by'] }); assert.match(d, /^DIFFERENT in api: 1 of 3 cases/); assert.match(d, /was 422, now 400/); assert.doesNotMatch(d, /was "old"/);
    await x.write('new/s.cjs', srv({ by: 'new' })); assert.match(await x.go({ action: 'compare', part: 'api', run: { start: 'node new/s.cjs' }, ignore: ['by'] }), /^SAME: api, all 3 cases/); assert.match(x.asked.map(a => a.args.command).join('\n'), /node old\/s\.cjs[^]*node new\/s\.cjs/, 'the commands are shown before they run');
  } finally { await x.end(); }
});
test('files the old and the new program write are put back, the code a person edits meanwhile is not touched', async () => {
  const srv = f => `const http = require('http'), fs = require('fs'), path = require('path'), f = path.join(__dirname, '${f}'); http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }).on('end', () => { const l = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []; if (q.method === 'POST') { l.push({ id: l.length + 1, name: JSON.parse(b).name }); fs.writeFileSync(f, JSON.stringify(l)); fs.mkdirSync(path.join(__dirname, 'log/day'), { recursive: true }); fs.appendFileSync(path.join(__dirname, 'log/day/x.log'), 'post\\n'); fs.writeFileSync(path.join(__dirname, 'note.js'), '// typed by a person'); } r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(l)); }); }).listen(process.env.PORT);`;
  const real = '[ {"id":1, "name":"ลูกค้าจริง"} ]\n', x = await make({ 'old/s.js': srv('orders.json'), 'old/orders.json': real, 'new/s.js': srv('orders.json'), 'new/orders.json': real, 'old/note.js': '' }), has = p => fs.access(path.join(x.dir, p)).then(() => true, () => false); try {
    const at = (await fs.stat(path.join(x.dir, 'old/orders.json'))).mtimeMs, r = await x.go({ action: 'record', part: 's', run: { start: 'node old/s.js' }, cases: [{ method: 'POST', path: '/orders', body: { name: 'ทดสอบ' } }, { method: 'GET', path: '/orders' }] });
    assert.match(r, /It wrote to old\/orders\.json, old\/log\/day\/x\.log\. That was put back as it was\./); assert.match(r, /tried on top/, 'its data is safe, so odd orders are sent too'); assert.ok(!/NOT COMPARED/.test(r), 'both runs start from the same data: ' + r);
    assert.equal(await x.read('old/orders.json'), real); assert.ok(Math.abs((await fs.stat(path.join(x.dir, 'old/orders.json'))).mtimeMs - at) < 5); assert.equal(await has('old/log'), false); assert.equal(await x.read('old/note.js'), '// typed by a person');
    const c = await x.go({ action: 'compare', part: 's', run: { start: 'node new/s.js' } }); assert.match(c, /^SAME: s, all \d+ cases/); assert.match(c, /It wrote to new\/orders\.json/); assert.equal(await x.read('new/orders.json'), real);
    assert.deepEqual((await fs.readdir(os.tmpdir())).filter(f => f.startsWith('kyber-data-')), [], 'the copy is gone');
  } finally { await x.end(); }
});
test('zero times a negative number is tried and named', async () => {
  const x = await make({ 'old/m.cjs': 'module.exports = { line: (p, q) => (p * q + 0).toFixed(2) };\n', 'new/m.mjs': "export const line = (p, q) => (p * q).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });\n" }); try {
    await x.go({ action: 'plan', path: 'old' }); await x.go({ action: 'record', part: 'm', run: { file: 'old/m.cjs' }, cases: [{ call: 'line', args: [19, 3] }] });
    const r = await x.go({ action: 'compare', part: 'm', run: { file: 'new/m.mjs' } }); assert.match(r, /line\(0, -1\)[^\n]*\n[^\n]*was "?0\.00"?, now "?-0\.00/); assert.match(r, /- minus zero: 0 times a negative number is -0/);
  } finally { await x.end(); }
});
test('rows with the same number and other names are tried by itself: the new sort must keep their order', async () => {
  const x = await make({ 'old/t.cjs': 'exports.top = l => [...l].sort((a, b) => b.sold - a.sold).slice(0, 3);\n', 'new/bad.mjs': 'export const top = l => [...l].reverse().sort((a, b) => b.sold - a.sold).slice(0, 3);\n' }); try {
    await x.go({ action: 'record', part: 't', run: { file: 'old/t.cjs' }, cases: [{ call: 'top', args: [[{ name: 'a', sold: 5 }, { name: 'b', sold: 12 }, { name: 'c', sold: 7 }, { name: 'd', sold: 20 }]] }] });
    const tie = JSON.parse(await x.read('same-results/t.json')).cases.find(c => c.auto && c.in.args[0].length === 4 && c.in.args[0].every(r => r.sold === 5)); assert.deepEqual(tie.out.value.map(r => r.name), ['a', 'b', 'c']);
    const r = await x.go({ action: 'compare', part: 't', run: { file: 'new/bad.mjs' } }); assert.doesNotMatch(r, /^SAME/m); assert.match(r, /was "?a"?, now "?d/, r);
  } finally { await x.end(); }
});
test('recording a part again adds cases; a part that is the same does not end the job while others wait', async () => {
  const x = await make({ 'old/a.cjs': 'module.exports = { one: n => n + 1, two: n => n * 2 };\n', 'old/b.cjs': 'module.exports = { three: n => n * 3 };\n', 'new/a.mjs': 'export const one = n => n + 1, two = n => n * 2;\n' }); try {
    await x.go({ action: 'plan', path: 'old' }); const run = { file: 'old/a.cjs' }; await x.go({ action: 'record', part: 'a', run, cases: [{ call: 'one', args: [1] }] }); const first = JSON.parse(await x.read('same-results/a.json')).cases;
    const r = await x.go({ action: 'record', part: 'a', run, cases: [{ call: 'two', args: [4] }, { call: 'one', args: [1] }] }), now = JSON.parse(await x.read('same-results/a.json')).cases; assert.ok(r.includes(`; ${first.length} were recorded before and stay)`), r); assert.ok(first.every(c => now.some(q => JSON.stringify(q.in) === JSON.stringify(c.in)))); assert.equal(now.filter(c => !c.auto).length, 2, 'the same case is not kept twice'); assert.match(r, /Yours:\n- two\(4\) → 8\n\n/); assert.match(r, /recorded 2 times and no new code was compared with it yet\. \d+ cases are enough\. Stop recording: read old\/a\.cjs if you have not, write the new a now/);
    assert.match(await x.go({ action: 'compare', part: 'a', run: { file: 'new/a.mjs' } }), /^SAME: a[^]*\nFiles of the old program without a recording: old\/b\.cjs\. If the user wants/); assert.match(await x.go({ action: 'record', part: 'b', run: { file: 'old/b.cjs' }, cases: [{ call: 'three', args: [2] }] }), /^RECORDED b: \d+/);
  } finally { await x.end(); }
  const { runAgent } = require('../agent'), say = (calls, text = '') => ({ ok: true, status: 200, headers: new Map(), json: async () => ({}), body: (async function* () { yield Buffer.from(`data: ${JSON.stringify({ choices: [{ delta: { content: text, ...(calls && { tool_calls: calls.map((c, index) => ({ index, id: 'c' + Math.random(), function: { name: c[0], arguments: JSON.stringify(c[1]) } })) }) }, finish_reason: calls ? 'tool_calls' : 'stop' }] })}\n\ndata: [DONE]\n\n`); })() });
  const same = 'SAME: a, all 9 cases give the same result as the old program.\n\nFiles of the old program without a recording: old/b.js, old/c.js. If the user wants the whole program moved, go on with the next one.', done = 'SAME: b, all 9 cases give the same result as the old program.\n\nThe proof covers these cases only.', read = Array.from({ length: 9 }, (_, i) => [['read_file', { path: `old/${i}.js` }]]);
  const steps = [[['write_file', { path: 'new/a.js', content: 'x' }]], [['same_results', { action: 'compare', part: 'a' }]], ...read, null, [['write_file', { path: 'new/b.js', content: 'x' }]], [['same_results', { action: 'compare', part: 'b' }]], null], seen = [], messages = [{ role: 'user', content: 'move it' }]; let n = 0;
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools: toolsFor({ port: true }), verifyGate: true, checks: [], callTool: async (name, a) => (name === 'same_results' ? (a.part === 'a' ? same : done) : 'ok'), fetchImpl: async (u, o) => { seen.push(JSON.parse(o.body)); const c = steps[n++]; return say(c, c ? '' : 'สรุป'); } });
  assert.equal(n, steps.length, 'nine rounds of reading did not end it'); assert.ok(seen.every(b => b.tools?.length), 'tools stay on'); assert.equal(messages.filter(m => m.role === 'user' && /Not moved yet: old\/b\.js, old\/c\.js\./.test(m.content)).length, 1);
});
test('PHP to Node: rounding, text length in bytes and thousands commas are named as the cause', async t => {
  try { execFileSync('php', ['-v'], { stdio: 'ignore' }); } catch { return t.skip('no php here'); }
  const x = await make({ 'old/f.php': "<?php\nfunction bill($n, $name) { return ['total' => number_format($n * 1.07, 2), 'len' => strlen($name)]; }\n", 'new/f.mjs': "export const bill = (n, name) => ({ total: (n * 1.07).toFixed(2), len: String(name ?? '').length });" }); try {
    assert.match(await x.go({ action: 'record', part: 'bill', run: { file: 'old/f.php' }, cases: [{ call: 'bill', args: [1500, 'สมชาย'] }] }), /^RECORDED bill/); const d = await x.go({ action: 'compare', part: 'bill', run: { file: 'new/f.mjs' } }); assert.match(d, /^DIFFERENT in bill/); assert.match(d, /bytes/i); assert.match(d, /1,605\.00/);
  } finally { await x.end(); }
});
test('the first recording of a file brings equivalents for what it calls; not again, and not for a move to another language', async t => {
  try { execFileSync('php', ['-v'], { stdio: 'ignore' }); } catch { return t.skip('no php here'); }
  const files = { 'old/f.php': "<?php\nfunction bill($n) { return number_format(round($n * 1.07, 2), 2); }\n" }, rec = { action: 'record', part: 'bill', run: { file: 'old/f.php' }, cases: [{ call: 'bill', args: [1500] }] };
  for (const [said, want] of [['', true], ['ย้าย PHP เป็น Node ให้หน่อย', true], ['go ahead, move this PHP to JavaScript', true], ['ok go on', true], ['ย้ายไป Go ให้หน่อย', false], ['port it to Go', false], ['ย้ายจาก PHP ไป Python', false], ['move it to Laravel', false], ['Java ไม่เอา ขอเป็น TypeScript', true]]) {
    const x = await make(files); try {
      if (said) x.ws.hear(said); const r = await x.go(rec); assert.match(r, /^RECORDED bill/); assert.equal(r.includes('const phpRound'), want, said); assert.equal(r.includes('const numberFormat'), want, said);
      if (want) assert.ok(!(await x.go({ ...rec, cases: [{ call: 'bill', args: [7] }] })).includes('const phpRound'), 'given twice');
    } finally { await x.end(); }
  }
});
