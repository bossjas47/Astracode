// ตัวเชื่อมกลาง (acp.js) กับโปรแกรมที่ทำตัวไม่ดี: พัง ค้าง ไม่ได้ล็อกอิน ไม่ยอมปิด · ต้องได้เหตุผล ไม่ค้างตามไปด้วย และรู้แน่ว่าโปรแกรมปิดแล้ว
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), { computer, tmp, until, WIN } = require('./fake/programs'), P = require('../acp');
/** โปรแกรมเล็ก ๆ ที่เขียนขึ้นเฉพาะข้อ */
const prog = (t, js) => { const d = tmp(t), f = path.join(d, 'p.js'); fs.writeFileSync(f, js); return { d, start: (on = {}) => P.connect({ file: process.execPath, args: [f], env: { ...process.env, NODE_TEST_CONTEXT: '' }, cwd: d, on }) }; };

test('Windows command line: names with spaces are quoted, what cmd.exe would read as a command is refused; prompts never go there', { skip: !WIN && 'Windows only' }, () => {
  const l = P.launch('C:\\Program Files\\x\\qwen.cmd', ['--acp', 'a b']); assert.match(l.args.at(-1), /"C:\\Program Files\\x\\qwen\.cmd" --acp "a b"/); for (const bad of ['a"b', '100%', 'x!', 'a\nb']) assert.throws(() => P.launch('C:\\x.cmd', [bad]), /cannot be passed/, bad); assert.deepEqual(P.launch('C:\\x\\grok.exe', ['a"b']).args, ['a"b']);
});
test('an answer, a question from the program, and lines that are not for us', async t => {
  const w = computer(t, { kimi: 'acp' }), a = w.A.add('kimi'); w.say({ acts: [{ kind: 'execute', command: 'npm test', ask: 1 }], final: 'สวัสดี' }); const seen = [], asked = [], c = P.connect({ file: w.A.binOf('kimi'), args: ['acp'], env: w.A.envOf(w.A.get(a.id)), cwd: w.d, on: { update: u => seen.push(u), ask: async q => { asked.push(q.toolCall.kind); return P.pick(q.options, true); } } });
  assert.equal((await c.call('initialize', P.hello, 2e4)).protocolVersion, 1); const s = await c.call('session/new', { cwd: w.d, mcpServers: [] }), r = await c.call('session/prompt', { sessionId: s.sessionId, prompt: [{ type: 'text', text: 'x' }] }); assert.equal(r.stopReason, 'end_turn'); assert.deepEqual(asked, ['execute']); assert.equal(seen.filter(u => u.sessionUpdate === 'agent_message_chunk').map(u => u.content.text).join(''), 'สวัสดี'); assert.equal(w.calls().find(x => x.act).got, 'yes');
  await assert.rejects(c.call('no/such'), e => e instanceof P.AcpError && e.code === -32601 && !e.auth); const at = Date.now(); await c.finish(); assert.ok(c.p.exitCode !== null || c.p.signalCode); assert.ok(Date.now() - at < 3000, 'a good program ends by itself');
});
test('a program that breaks, stays silent or prints rubbish: a reason in time', async t => {
  let c = prog(t, "console.log('hello, I am not JSON'); console.error('config broken at line 3'); setTimeout(() => process.exit(2), 50);").start(); await assert.rejects(c.call('initialize', P.hello), /config broken at line 3/); await assert.rejects(c.call('again'), /config broken/); await c.closed;
  c = prog(t, 'process.stdin.resume(); setInterval(() => {}, 1e3);').start(); const at = Date.now(); await assert.rejects(c.call('initialize', P.hello, 300), /did not answer/); assert.ok(Date.now() - at < 5000); await c.finish(100); assert.ok(c.p.exitCode !== null || c.p.signalCode, 'stopped for real');
  c = P.connect({ file: path.join(tmp(t), 'nothing-here'), args: [], env: process.env, cwd: process.cwd() }); await assert.rejects(c.call('initialize'), /not found on this computer/); await c.finish();
});
test('a program with children that will not go away: all of them are gone when finish() returns', async t => {
  const g = prog(t, "const { spawn } = require('child_process'); const k = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1e3)'], { stdio: 'ignore' }); process.on('SIGTERM', () => {}); process.stdin.resume(); console.log(JSON.stringify({ jsonrpc: '2.0', method: 'session/update', params: { update: { child: k.pid } } })); setInterval(() => {}, 1e3);");
  let child = 0; const c = g.start({ update: u => { child = u.child; } }); await until(() => child); const alive = p => { try { process.kill(p, 0); return true; } catch { return false; } }; assert.ok(alive(child)); await c.finish(50); await until(() => !alive(child), 3000); assert.ok(!alive(c.p.pid));
});
test('not signed in is told apart from every other fault', async t => {
  const w = computer(t, { kimi: 'acp' }), a = w.A.add('kimi'); w.say({ in: false }); const c = P.connect({ file: w.A.binOf('kimi'), args: ['acp'], env: w.A.envOf(w.A.get(a.id)), cwd: w.d }); await c.call('initialize', P.hello, 2e4); await assert.rejects(c.call('session/new', { cwd: w.d, mcpServers: [] }), e => e.auth === true && e.code === P.AUTH); await c.finish();
});
