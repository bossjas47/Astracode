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
  const r = await ws.call('bash', { command: 'echo a; sleep 2; echo b', timeout_s: 1 }); assert.match(r, /moved to the background as id=bg1/);
  await new Promise(ok => setTimeout(ok, 2500)); assert.match(await ws.call('bash_output', { id: 'bg1' }), /exit 0\nb/);
});
test('reasoning replay: thinking of tool rounds in the current request is kept, older requests are stripped', () => {
  const { replayView } = require('../agent');
  const m = [{ role: 'system', content: 's' }, { role: 'user', content: 'first' }, { role: 'assistant', content: null, reasoning_content: 'old', tool_calls: [] }, { role: 'user', content: 'second' }, { role: 'assistant', content: null, reasoning_content: 'new', tool_calls: [] }, { role: 'user', content: '[Kyber Harness] verify' }];
  const v = replayView(m);
  assert.equal(v[2].reasoning_content, undefined); assert.equal(v[4].reasoning_content, 'new'); assert.equal(m[2].reasoning_content, 'old', 'history itself unchanged');
});
