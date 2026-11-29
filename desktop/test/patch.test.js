// apply_patch (รูปแบบ DeepSeek Harness/Codex): ตรวจทั้งหมดก่อน ผิดจุดเดียวไม่แก้ · แก้หลายไฟล์ในครั้งเดียว · คำสั่งนานย้ายไปเบื้องหลัง
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { Workspace, parsePatch } = require('../agenttools');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kp-'));
test('apply_patch updates, adds and deletes in one call; a bad hunk changes nothing', async () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'a.js'), 'const x = 1;\nconst y = 2;\n'); fs.writeFileSync(path.join(d, 'b.txt'), 'old\n');
  const ws = new Workspace(d); await ws.call('read_file', { path: 'a.js' }); await ws.call('read_file', { path: 'b.txt' });
  const bad = await ws.call('apply_patch', { input: '*** Begin Patch\n*** Update File: a.js\n@@\n-const y = 3;\n+const y = 4;\n*** Delete File: b.txt\n*** End Patch' });
  assert.match(bad, /^Error: hunk 1/); assert.ok(fs.existsSync(path.join(d, 'b.txt')), 'nothing deleted when a hunk fails');
  const ok = await ws.call('apply_patch', { input: '*** Begin Patch\n*** Update File: a.js\n@@\n const x = 1;\n-const y = 2;\n+const y = 20;\n*** Add File: c/new.js\n+module.exports = 1;\n*** Delete File: b.txt\n*** End Patch' });
  assert.match(ok, /Patch applied \(3 files\)/);
  assert.equal(fs.readFileSync(path.join(d, 'a.js'), 'utf8'), 'const x = 1;\nconst y = 20;\n');
  assert.equal(fs.readFileSync(path.join(d, 'c/new.js'), 'utf8'), 'module.exports = 1;\n');
  assert.ok(!fs.existsSync(path.join(d, 'b.txt')));
  assert.deepEqual(await ws.undoTo(0).then(x => x.sort()), ['a.js', 'b.txt', 'c/new.js']); assert.equal(fs.readFileSync(path.join(d, 'b.txt'), 'utf8'), 'old\n');
});
test('apply_patch needs the file read first and rejects a malformed patch', async () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'a.js'), 'x\n'); const ws = new Workspace(d);
  assert.match(await ws.call('apply_patch', { input: '*** Begin Patch\n*** Update File: a.js\n@@\n-x\n+y\n*** End Patch' }), /read a\.js with read_file/);
  assert.throws(() => parsePatch('no header'), /Begin Patch/);
});
test('bash past its timeout keeps running in the background instead of being killed', async () => {
  const ws = new Workspace(tmp());
  const r = await ws.call('bash', { command: 'node -e "console.log(\'a\');setTimeout(()=>console.log(\'b\'),2000)"', timeout_s: 1 }); assert.match(r, /moved to the background as id=bg1/);
  await new Promise(ok => setTimeout(ok, 2500)); assert.match(await ws.call('bash_output', { id: 'bg1' }), /exit 0\nb/);
});
test('reasoning replay: thinking of tool rounds in the current request is kept, older requests are stripped', () => {
  const { replayView } = require('../agent');
  const m = [{ role: 'system', content: 's' }, { role: 'user', content: 'first' }, { role: 'assistant', content: null, reasoning_content: 'old', tool_calls: [] }, { role: 'user', content: 'second' }, { role: 'assistant', content: null, reasoning_content: 'new', tool_calls: [] }, { role: 'user', content: '[Kyber Harness] verify' }];
  const v = replayView(m);
  assert.equal(v[2].reasoning_content, undefined); assert.equal(v[4].reasoning_content, 'new'); assert.equal(m[2].reasoning_content, 'old', 'history itself unchanged');
});
test('web page work counts as verified only after check_page (a script that just patches files does not)', async () => {
  const { runAgent } = require('../agent');
  const calls = [[['write_file', { path: 'index.html', content: '<p>x</p>' }]], [['bash', { command: "python3 - <<'PY'\np='app.js'\nPY" }]], [], [['check_page', { path: 'index.html' }]], []];
  let n = 0; const sent = [];
  const fetchImpl = async (u, init) => { const body = JSON.parse(init.body); sent.push(body.messages.at(-1)); const c = calls[n++] || []; const chunks = c.length ? [{ choices: [{ delta: { tool_calls: c.map(([name, a], i) => ({ index: i, id: 'c' + n + i, type: 'function', function: { name, arguments: JSON.stringify(a) } })) } }] }] : [{ choices: [{ delta: { content: 'done' } }] }];
    const txt = chunks.map(x => 'data: ' + JSON.stringify(x) + '\n\n').join('') + 'data: [DONE]\n\n'; return new Response(txt, { status: 200 }); };
  const tools = ['write_file', 'bash', 'check_page'].map(name => ({ type: 'function', function: { name, parameters: { type: 'object', properties: {} } } }));
  await runAgent({ base: 'http://x', key: 'k', model: 'm', messages: [{ role: 'user', content: 'make a page' }], tools, callTool: async name => name === 'bash' ? 'exit 0\nok' : 'ok', fetchImpl, maxRounds: 10 });
  assert.ok(sent.some(m => /Open every page you changed with check_page/.test(String(m.content))), 'gate asks for the page check');
});
const fakeRun = (calls) => { let n = 0; const sent = []; return { sent, fetchImpl: async (u, init) => { const body = JSON.parse(init.body); sent.push(body.messages); const c = calls[n++] || []; const chunks = c.length ? [{ choices: [{ delta: { tool_calls: c.map(([name, a], i) => ({ index: i, id: 'c' + n + i, type: 'function', function: { name, arguments: JSON.stringify(a) } })) } }] }] : [{ choices: [{ delta: { content: 'done' } }] }];
  return new Response(chunks.map(x => 'data: ' + JSON.stringify(x) + '\n\n').join('') + 'data: [DONE]\n\n', { status: 200 }); } }; };
const toolDefs = names => names.map(name => ({ type: 'function', function: { name, parameters: { type: 'object', properties: {} } } }));
test('big task: edits are blocked until the user approves the plan from propose_plan', async () => {
  const { runAgent } = require('../agent'); const asked = [], done = [];
  const f = fakeRun([[['write_file', { path: 'a.js', content: 'x' }]], [['propose_plan', { plan: '1. edit a.js' }]], [['write_file', { path: 'a.js', content: 'x' }]], []]);
  await runAgent({ base: 'http://x', key: 'k', model: 'm', planGate: true, messages: [{ role: 'user', content: 'ทำระบบ:\n1. login\n2. cart\n3. pay' }], tools: toolDefs(['write_file', 'propose_plan', 'ask_user']), fetchImpl: f.fetchImpl, maxRounds: 8, verifyGate: false,
    callTool: async (name, a) => { if (name === 'ask_user') { asked.push(a.question); return 'อนุมัติแผน'; } done.push(name); return 'ok'; } });
  assert.equal(asked.length, 1); assert.match(asked[0], /edit a\.js/);
  assert.deepEqual(done, ['write_file'], 'first write blocked, the one after approval ran');
});
test('finished background jobs are reported in the next round; skills load on demand', async () => {
  const { runAgent } = require('../agent'); let once = true;
  const f = fakeRun([[['read_file', { path: 'a' }]], []]);
  await runAgent({ base: 'http://x', key: 'k', model: 'm', messages: [{ role: 'user', content: 'go' }], tools: toolDefs(['read_file']), fetchImpl: f.fetchImpl, maxRounds: 5, callTool: async () => 'ok', notices: () => once ? (once = false, ['background job bg1 finished with exit 0']) : [] });
  assert.ok(f.sent[0].some(m => /bg1 finished/.test(String(m.content))));
  const ws = new Workspace(tmp()); assert.match(await ws.call('skill', { name: 'visual' }), /Skill: visual/); assert.match(await ws.call('skill', { name: 'nope' }), /Available: visual/);
  const { skillsFor } = require('../skills'), seen = new Set(); assert.match(skillsFor('ทำ animation วัว', seen), /visual/); assert.equal(skillsFor('ทำ animation อีก', seen), '', 'not added twice');
});
test('task helpers get a role prompt (explore / plan)', async () => {
  let got; const ws = new Workspace(tmp(), { subagent: async (t, p, type) => { got = type; return 'report'; } });
  await ws.call('task', { description: 'find', prompt: 'x', agent_type: 'plan' }); assert.equal(got, 'plan');
  await ws.call('task', { description: 'find', prompt: 'x' }); assert.equal(got, 'explore');
  assert.match(require('../agenttools').SUB_ROLE.plan, /implementation/);
});
