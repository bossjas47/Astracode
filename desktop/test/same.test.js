// ย้ายภาษาโดยผลเหมือนเดิม (sameresults.js): บันทึกของเก่า เทียบของใหม่ทีละเคส · คู่ทดสอบเป็น CommonJS กับ ES module และเซิร์ฟเวอร์สองตัว จึงรันได้ทุกเครื่องที่มี Node
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs/promises'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
process.env.KYBER_HOME = require('fs').mkdtempSync(path.join(os.tmpdir(), 'sr-home-'));
const { Workspace, toolsFor, toolFit } = require('../agenttools'), { PORT } = require('../workkit');
async function make(files) { const dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'sr-'))), asked = [], write = async (p, c) => { await fs.mkdir(path.dirname(path.join(dir, p)), { recursive: true }); await fs.writeFile(path.join(dir, p), c); }; for (const [p, c] of Object.entries(files)) await write(p, c); const ws = new Workspace(dir, { ask: async r => { asked.push(r); return true; } }); return { dir, ws, asked, write, read: p => fs.readFile(path.join(dir, p), 'utf8'), go: a => ws.call('same_results', a), end: () => fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }).catch(() => {}) }; }
const OLD = "const vat = 0.07;\nfunction total(price, qty) { if (qty <= 0) throw new Error('qty'); return { sum: price * qty, all: Math.round(price * qty * (1 + vat) * 100) / 100 }; }\nmodule.exports = { total };\n", NEW = OLD.replace('module.exports = { total }', 'export { total }');

test('same_results is offered when code moves to another language, not for other kinds of moving', async () => {
  const names = o => toolsFor(o).map(t => t.function.name); assert.ok(!names({}).includes('same_results')); assert.ok(names({ port: true }).includes('same_results')); const x = await make({ 'a.txt': 'a' });
  try { assert.equal((await toolFit(x.dir, 'ย้ายระบบราคาจาก PHP เป็น Node')).port, true); assert.equal((await toolFit(x.dir, 'ต่อเลย', { port: true })).port, true, 'stays on'); } finally { await x.end(); }
  for (const t of ['rewrite this in go', 'port the parser to rust', 'migrate from express to fastify', 'เขียนใหม่ด้วย TypeScript']) assert.ok(PORT.test(t), t); for (const t of ['แปลงไฟล์เป็น PDF', 'move the button to the top', 'translate it to Thai', 'ย้ายปุ่มไปทางขวา']) assert.ok(!PORT.test(t), t);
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
test('PHP to Node: rounding, text length in bytes and thousands commas are named as the cause', async t => {
  try { execFileSync('php', ['-v'], { stdio: 'ignore' }); } catch { return t.skip('no php here'); }
  const x = await make({ 'old/f.php': "<?php\nfunction bill($n, $name) { return ['total' => number_format($n * 1.07, 2), 'len' => strlen($name)]; }\n", 'new/f.mjs': "export const bill = (n, name) => ({ total: (n * 1.07).toFixed(2), len: String(name ?? '').length });" }); try {
    assert.match(await x.go({ action: 'record', part: 'bill', run: { file: 'old/f.php' }, cases: [{ call: 'bill', args: [1500, 'สมชาย'] }] }), /^RECORDED bill/); const d = await x.go({ action: 'compare', part: 'bill', run: { file: 'new/f.mjs' } }); assert.match(d, /^DIFFERENT in bill/); assert.match(d, /bytes/i); assert.match(d, /1,605\.00/);
  } finally { await x.end(); }
});
