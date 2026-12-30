// ทดสอบ Kyber Harness: ตัวคุมรอบ (agent.js) และเครื่องมือใหม่ (agenttools.js) · ไม่ต้องใช้ Electron / เน็ต
const { test } = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { runAgent, compact, repairHistory, validateArgs, maskSecrets, retryAfterMs, backoffMs, SPILL_AT } = require('../agent');
const { Workspace, AGENT_TOOLS, ASK_TOOL, READ_ONLY, SUB_TOOLS, applyEdits, wantsAndroid, toolsFor, toolRegistry, agentSystem } = require('../agenttools');

// โมเดลปลอม: แต่ละรอบ = { text, calls: [[name, args|rawString]], status, headers, usage } · ส่งเป็น SSE แบบ /v1/chat/completions
const enc = s => new TextEncoder().encode(s);
function script(turns) {
  const seen = [];
  const fetch = async (url, init) => {
    seen.push(JSON.parse(init.body));
    const t = turns.shift() || { text: 'จบ' };
    if (t.status && t.status !== 200) return { ok: false, status: t.status, headers: new Map(Object.entries(t.headers || {})), json: async () => ({ error: { message: 'busy' } }), body: { cancel: async () => {} } };
    if (t.nonStream) return { ok: true, status: 200, json: async () => t.nonStream };
    const ev = [];
    if (t.think) ev.push({ choices: [{ delta: { reasoning_content: t.think } }] });
    if (t.sig) ev.push({ choices: [{ delta: { reasoning_signature: t.sig } }] });
    if (t.text) ev.push({ choices: [{ delta: { content: t.text } }] });
    (t.calls || []).forEach(([name, args], i) => ev.push({ choices: [{ delta: { tool_calls: [{ index: i, id: 'c' + seen.length + '_' + i, type: 'function', function: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) } }] } }] }));
    if (t.finish) ev.push({ choices: [{ delta: {}, finish_reason: t.finish }] });
    if (t.usage) ev.push({ choices: [], usage: t.usage });
    const body = ev.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('') + 'data: [DONE]';
    return { ok: true, status: 200, body: (async function* () { yield enc(body); })() };
  };
  return { seen, fetch };
}
const tools = AGENT_TOOLS; // schema จริง ใช้ตรวจ argument
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kyber-h-'));
const run = (s, o = {}) => { const ev = []; const messages = o.messages || [{ role: 'system', content: 's' }, { role: 'user', content: 'go' }]; return runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools, fetchImpl: s.fetch, onEvent: e => ev.push(e), retryWaits: [1, 1, 1], ...o }).then(() => ({ ev, messages, stats: ev.find(e => e.type === 'stats')?.stats })); };

test('harness: invalid tool arguments get a helpful error and never reach the tool', async () => {
  const s = script([{ calls: [['read_file', {}], ['grep', '{bad json']] }, { text: 'ok' }]), called = [];
  const { messages } = await run(s, { callTool: async n => { called.push(n); return 'x'; } });
  assert.deepEqual(called, []);
  const outs = messages.filter(m => m.role === 'tool').map(m => m.content);
  assert.match(outs[0], /missing "path".*Expected parameters: path \(string, required\)/);
  assert.match(outs[1], /not valid JSON/);
  assert.equal(validateArgs({ type: 'object', properties: { n: { type: 'number' }, e: { type: 'string', enum: ['a'] } } }, { n: 'x', e: 'b' }), '"n" must be number; "e" must be one of a');
});

test('harness: stuck-loop detector warns once after 3 identical calls', async () => {
  const same = { calls: [['grep', { pattern: 'foo' }]] };
  const s = script([same, same, same, same, { text: 'เปลี่ยนวิธีแล้ว' }]);
  const { messages, stats, ev } = await run(s, { callTool: async () => 'ไม่พบ' });
  const hints = messages.filter(m => m.role === 'tool' && m.content.includes('[Kyber Harness]'));
  assert.equal(hints.length, 1); assert.equal(stats.stuck, 1); assert.ok(ev.some(e => e.type === 'info' && /วนซ้ำ/.test(e.text)));
});

test('harness: the same error 3 times in a row also triggers a hint', async () => {
  const s = script([1, 2, 3].map(i => ({ calls: [['edit_file', { path: 'a.js', old_string: 'x' + i, new_string: 'y' }]] })).concat([{ text: 'ok' }]));
  const { messages } = await run(s, { callTool: async () => 'Error: ไม่เจอ old_string ในไฟล์' });
  assert.match(messages.filter(m => m.role === 'tool').at(-1).content, /same error has happened 3 times/);
});

test('harness: retries 429/503 with Retry-After, then continues the same round', async () => {
  const s = script([{ status: 429, headers: { 'retry-after': '0' } }, { status: 503 }, { text: 'สำเร็จ' }]);
  const { ev, stats } = await run(s, { callTool: async () => '' });
  assert.equal(s.seen.length, 3); assert.equal(stats.retries, 2);
  assert.deepEqual(ev.filter(e => e.type === 'info').map(e => e.text.match(/\((\d+)\)/)?.[1]), ['429', '503']);
  assert.equal(retryAfterMs({ headers: new Map([['retry-after', '3']]) }), 3000);
  assert.equal(retryAfterMs({ headers: new Map() }), null);
  for (let i = 0; i < 6; i++) { const w = backoffMs(i); assert.ok(w >= Math.min(30000, 2000 * 2 ** i) && w < Math.min(30000, 2000 * 2 ** i) + 1000); }
});

test('harness: gives up after the retry budget with the provider error', async () => {
  const s = script([{ status: 503 }, { status: 503 }, { status: 503 }, { status: 503 }]);
  await assert.rejects(run(s, { callTool: async () => '' }), /busy/);
});

test('harness: reads run in parallel, writes run alone and in order, results keep the call order', async () => {
  const s = script([{ calls: [['read_file', { path: 'a' }], ['read_file', { path: 'b' }], ['write_file', { path: 'c', content: '1' }], ['read_file', { path: 'd' }], ['read_file', { path: 'e' }]] }, { text: 'ok' }]);
  let live = 0, peak = 0, writeAlone = true; const order = [];
  const { messages } = await run(s, { callTool: async (n, a) => { live++; peak = Math.max(peak, live); if (n === 'write_file' && live > 1) writeAlone = false; await new Promise(r => setTimeout(r, 15)); order.push(a.path); live--; return 'r:' + a.path; } });
  assert.equal(peak, 2); assert.ok(writeAlone);
  assert.deepEqual(order.slice(2, 3), ['c']); // เขียนหลังอ่าน a,b เสร็จ และก่อนอ่าน d,e
  assert.deepEqual(messages.filter(m => m.role === 'tool').map(m => m.content), ['r:a', 'r:b', 'r:c', 'r:d', 'r:e']);
});

test('harness: long output is spilled to a file (head + tail + path); read_file output is never spilled', async () => {
  const big = 'บรรทัด\n'.repeat(4000), spilled = [];
  const s = script([{ calls: [['bash', { command: 'cat big.txt' }], ['read_file', { path: 'big.txt' }]] }, { text: 'ok' }]);
  const { messages } = await run(s, { callTool: async () => big, spill: async (t, i) => { spilled.push([t.length, i.name]); return '.kyber-tmp/out-1.txt'; } });
  const [b, r] = messages.filter(m => m.role === 'tool').map(m => m.content);
  assert.deepEqual(spilled, [[big.length, 'bash']]);
  assert.ok(b.length < 12000 && b.includes('.kyber-tmp/out-1.txt') && b.includes('4,001 บรรทัด'));
  assert.ok(r.length > SPILL_AT); // เนื้อไฟล์ที่โมเดลขออ่าน: ส่งเต็ม
});

test('harness: a long test log keeps the failure that sits in the middle, and names the file with everything', async () => {
  const ok = Array.from({ length: 900 }, (_, i) => `ok ${i} - passes`).join('\n'), log = `${ok}\nnot ok 901 - sums\n  Error: expected 3 got 4\n${ok}\n# fail 1\n`;
  const { messages } = await run(script([{ calls: [['bash', { command: 'npm test' }]] }, { text: 'ok' }]), { callTool: async () => log, spill: async () => '.kyber-tmp/out-2.txt' }), t = messages.find(m => m.role === 'tool').content;
  assert.ok(t.length < 4000, String(t.length)); assert.match(t, /expected 3 got 4/); assert.match(t, /\.kyber-tmp\/out-2\.txt/);
});

test('harness: secrets in tool output are masked', async () => {
  const s = script([{ calls: [['bash', { command: 'cat .env' }]] }, { text: 'ok' }]);
  const keys = ['sk-astra-0123456789abcdef0123', 'ghp_' + 'a'.repeat(36), 'github_pat_' + 'B'.repeat(30), 'AIza' + 'c'.repeat(35), 'sk-ant-api03-' + 'x'.repeat(40)];
  const { messages } = await run(s, { callTool: async () => keys.join('\n') });
  const out = messages.find(m => m.role === 'tool').content;
  for (const k of keys) assert.ok(!out.includes(k), k);
  assert.equal((out.match(/\[ซ่อน\]/g) || []).length, keys.length);
  assert.equal(maskSecrets('no secrets here sk-short'), 'no secrets here sk-short');
});

test('harness: budgets stop the run cleanly (rounds, time, tokens) and helpers cannot nest', async () => {
  const loop = () => script(Array.from({ length: 10 }, () => ({ calls: [['list_dir', { path: '.' }]], usage: { prompt_tokens: 600, completion_tokens: 10 } })));
  const r1 = await run(loop(), { callTool: async () => 'x', maxRounds: 2 });
  assert.equal(r1.stats.rounds, 2); assert.match(r1.ev.filter(e => e.type === 'delta').at(-1).text, /ครบ 2 รอบ/);
  const r2 = await run(loop(), { callTool: async () => 'x', maxTokens: 1000 });
  assert.equal(r2.stats.rounds, 2); assert.match(r2.ev.at(-2).text, /token ครบเพดาน/);
  const r3 = await run(loop(), { callTool: async () => new Promise(r => setTimeout(() => r('x'), 30)), maxDurationMs: 20 });
  assert.equal(r3.stats.rounds, 1);
  const s = script([{ calls: [['task', { description: 'd', prompt: 'p' }]] }, { text: 'ok' }]), called = [];
  const { messages } = await run(s, { depth: 1, callTool: async n => { called.push(n); return 'x'; } });
  assert.deepEqual(called, []); assert.match(messages.find(m => m.role === 'tool').content, /cannot start another helper/);
});

test('harness: resume repairs dangling tool calls and checkpoints every round', async () => {
  const messages = [{ role: 'system', content: 's' }, { role: 'user', content: 'go' }, { role: 'assistant', content: null, tool_calls: [{ id: 'x1', type: 'function', function: { name: 'write_file', arguments: '{}' } }, { id: 'x2', type: 'function', function: { name: 'bash', arguments: '{}' } }] }, { role: 'tool', tool_call_id: 'x1', content: 'done' }, { role: 'user', content: 'ทำต่อ' }];
  const cps = [];
  const s = script([{ calls: [['list_dir', { path: '.' }]] }, { text: 'ok' }]);
  const { ev } = await run(s, { messages, callTool: async () => 'x', onCheckpoint: c => cps.push(c.round) });
  assert.deepEqual(messages.slice(3, 5).map(m => m.tool_call_id), ['x1', 'x2']); assert.match(messages[4].content, /interrupted/);
  assert.equal(s.seen[0].messages[4].role, 'tool'); // คำขอแรกหลังซ่อมถูกรูปแบบแล้ว
  assert.ok(ev.some(e => e.type === 'info' && /ค้าง/.test(e.text))); assert.deepEqual(cps, [0, 1]);
  assert.equal(repairHistory(messages), 0); // ซ่อมซ้ำไม่เพิ่มอะไร
});

test('harness: compaction keeps the todo list, changed files and open errors, plus the last rounds', async () => {
  const state = { todos: [{ content: 'แก้ login', status: 'in_progress' }], changed: new Set(['src/a.js']), errors: new Map([['bash:npm test', 'bash npm test: 2 failing']]) };
  const messages = [{ role: 'system', content: 'sys' }, { role: 'user', content: 'งานใหญ่' }];
  for (let i = 0; i < 8; i++) messages.push({ role: 'assistant', content: null, tool_calls: [{ id: 't' + i, type: 'function', function: { name: 'read_file', arguments: '{}' } }] }, { role: 'tool', tool_call_id: 't' + i, content: 'x'.repeat(100) });
  let asked;
  await compact({ post: async b => { asked = b; return { ok: true, json: async () => ({ choices: [{ message: { content: 'สรุปเก่า' } }] }) }; }, model: 'm', messages, onEvent: () => {}, state });
  assert.equal(asked.stream, false); assert.equal(messages[0].content, 'sys');
  assert.match(messages[1].content, /สรุปเก่า[\s\S]*\[in_progress\] แก้ login[\s\S]*src\/a\.js[\s\S]*2 failing/);
  assert.equal(messages.filter(m => m.role === 'assistant' && m.tool_calls).length, 6); // 6 รอบล่าสุดเต็มข้อความ
  assert.match(asked.messages[0].content, /already found[\s\S]*URLs/); // สรุปต้องเก็บสิ่งที่ค้นเจอแล้ว ไม่ให้ค้นซ้ำหลังหยุด/สั่งต่อ
  assert.equal(messages[3].role, 'assistant'); // ไม่เริ่มด้วย tool ที่ไม่มีคู่
});

test('harness: stats report tool calls, errors, cache hit and TTFT', async () => {
  const s = script([{ calls: [['read_file', { path: 'a' }]], usage: { prompt_tokens: 1000, completion_tokens: 10, prompt_tokens_details: { cached_tokens: 900 } } }, { text: 'ok', usage: { prompt_tokens: 1000, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 700 } } }]);
  const { stats } = await run(s, { callTool: async () => 'Error: nope' });
  assert.equal(stats.rounds, 2); assert.equal(stats.toolCalls, 1); assert.equal(stats.toolErrors, 1); assert.deepEqual(stats.perTool.read_file, { calls: 1, errors: 1 });
  assert.equal(stats.cacheHit, 80); assert.equal(stats.ttft.length, 2);
});

// ---------- เครื่องมือ ----------
test('tools: multi_edit is atomic — one bad edit writes nothing; a good batch is one undo step', async () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'a.js'), 'const a = 1;\r\nconst b = 2;\r\n');
  const ws = new Workspace(d); await ws.call('read_file', { path: 'a.js' });
  const bad = await ws.call('multi_edit', { path: 'a.js', edits: [{ old_string: 'const a', new_string: 'let a' }, { old_string: 'nope', new_string: 'x' }] });
  assert.match(bad, /edit 2\/2.*ไม่ได้แก้อะไร/); assert.equal(fs.readFileSync(path.join(d, 'a.js'), 'utf8'), 'const a = 1;\r\nconst b = 2;\r\n');
  ws.step = 1; ws.runFrom = 1;
  const ok = await ws.call('multi_edit', { path: 'a.js', edits: [{ old_string: 'const a = 1;\nconst b', new_string: 'let a = 1;\nlet b' }, { old_string: '2', new_string: '3' }] });
  assert.match(ok, /แก้ a\.js แล้ว 2 จุด/); assert.equal(fs.readFileSync(path.join(d, 'a.js'), 'utf8'), 'let a = 1;\r\nlet b = 3;\r\n'); // คง CRLF เดิม
  assert.deepEqual(await ws.undo(), ['a.js']); assert.equal(fs.readFileSync(path.join(d, 'a.js'), 'utf8'), 'const a = 1;\r\nconst b = 2;\r\n');
  assert.match(await ws.call('multi_edit', { path: 'missing.js', edits: [{ old_string: 'a', new_string: 'b' }] }), /ไม่พบไฟล์/);
  assert.deepEqual(applyEdits('aa', [{ old_string: 'a', new_string: 'b', replace_all: true }]), { text: 'bb', count: 2 });
});

test('tools: a syntax error after an edit is reported in the tool result; valid edits stay quiet', async () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'a.js'), 'const a = 1;\n'); fs.writeFileSync(path.join(d, 'c.json'), '{"a":1}'); fs.writeFileSync(path.join(d, 'tsconfig.json'), '{"a":1}');
  fs.writeFileSync(path.join(d, 'App.js'), 'export default () => <div/>;\n');
  const ws = new Workspace(d); for (const f of ['a.js', 'c.json', 'tsconfig.json', 'App.js']) await ws.call('read_file', { path: f });
  assert.doesNotMatch(await ws.call('edit_file', { path: 'a.js', old_string: '1', new_string: '2' }), /syntax/);
  assert.match(await ws.call('edit_file', { path: 'a.js', old_string: '2;', new_string: '(;' }), /\[syntax error · node --check\] a\.js[\s\S]*SyntaxError/);
  assert.match(await ws.call('write_file', { path: 'c.json', content: '{"a":1,}' }), /\[syntax error · JSON\]/);
  assert.doesNotMatch(await ws.call('write_file', { path: 'tsconfig.json', content: '{ // comment\n"a":1}' }), /syntax error/); // JSONC
  assert.doesNotMatch(await ws.call('edit_file', { path: 'App.js', old_string: 'div', new_string: 'span' }), /syntax error/); // JSX ใน .js ไม่ฟ้องผิด
});

test('tools: check_syntax for JS, JSON, Python and unsupported files', async (t) => {
  const d = tmp(); const ws = new Workspace(d);
  fs.writeFileSync(path.join(d, 'ok.mjs'), 'export const a = 1;\n'); fs.writeFileSync(path.join(d, 'bad.json'), '{'); fs.writeFileSync(path.join(d, 'x.txt'), 'hi');
  assert.match(await ws.call('check_syntax', { path: 'ok.mjs' }), /ไม่มี syntax error/);
  assert.match(await ws.call('check_syntax', { path: 'bad.json' }), /syntax error · JSON/);
  assert.match(await ws.call('check_syntax', { path: 'x.txt' }), /ยังไม่รองรับ/);
  assert.match(await ws.call('check_syntax', { path: 'none.js' }), /ไม่พบไฟล์/);
  let py = true; try { execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['--version']); } catch { py = false; }
  if (!py) return t.skip('ไม่มี python');
  fs.writeFileSync(path.join(d, 'a.py'), 'x = (1,\n');
  const out = await ws.call('check_syntax', { path: 'a.py' });
  assert.match(out, /syntax error · python ast[\s\S]*a\.py/); assert.doesNotMatch(out, /Traceback|ast\.py/);
});

test('tools: TypeScript check asks permission like a command (it runs project code)', async () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'a.ts'), 'let a: number = 1;'); const asks = [];
  const ws = new Workspace(d, { ask: async r => { asks.push(r); return false; } });
  assert.equal(await ws.call('check_syntax', { path: 'a.ts' }), 'Error: ผู้ใช้ไม่อนุญาต');
  assert.equal(asks[0].kind, 'bash'); assert.match(asks[0].args.command, /typescript/);
  const ws2 = new Workspace(d);
  assert.match(await ws2.call('check_syntax', { path: 'a.ts' }), /ไม่มีแพ็กเกจ typescript/);
});

test('terminal program: no tools that need the app window, and it ends although a server was left running', { timeout: 40000 }, async () => {
  const asks = [], ev = d => 'data: ' + JSON.stringify({ choices: [{ delta: d, finish_reason: d.tool_calls ? 'tool_calls' : 'stop' }] }) + '\n\ndata: [DONE]\n\n', dir = tmp(), home = tmp();
  const srv = require('http').createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => {
    if (!/chat\/completions/.test(q.url)) { r.writeHead(404); return r.end('{}'); } asks.push(JSON.parse(b)); r.writeHead(200, { 'content-type': 'text/event-stream' });
    r.end(asks.length === 1 ? ev({ tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'bash', arguments: JSON.stringify({ command: `node -e "setInterval(()=>{},1000)"`, background: true }) } }] }) : ev({ content: 'เปิดเซิร์ฟเวอร์แล้ว' })); }); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  try {
    const kid = require('child_process').spawn(process.execPath, [path.join(__dirname, '..', 'cli.js'), 'เปิดเซิร์ฟเวอร์', '--mode', 'auto', '--dir', dir], { env: { ...process.env, KYBER_SITE: `http://127.0.0.1:${srv.address().port}`, ASTRA_KEY: 'sk-astra-test', HOME: home, USERPROFILE: home }, stdio: ['pipe', 'pipe', 'pipe'] }); let out = ''; kid.stdout.on('data', d => { out += d; }); kid.stderr.on('data', d => { out += d; });
    const code = await new Promise(ok => { const t = setTimeout(() => { kid.kill('SIGKILL'); ok('ไม่จบ'); }, 25000); kid.on('exit', c => { clearTimeout(t); ok(c); }); });
    assert.equal(code, 0, out); assert.match(out, /หยุดโปรแกรมที่เปิดไว้เบื้องหลัง: node -e/); const names = asks[0].tools.map(t => t.function.name); for (const n of ['browser', 'check_page', 'screenshot_url', 'task']) assert.ok(!names.includes(n), n); assert.ok(names.includes('bash')); assert.doesNotMatch(asks[0].messages[0].content, /check_page/);
  } finally { srv.close(); }
});

test('tools: git_inspect is read-only and refuses option injection', async (t) => {
  let git = true; try { execFileSync('git', ['--version']); } catch { git = false; }
  if (!git) return t.skip('ไม่มี git');
  const d = tmp(), ws = new Workspace(d);
  assert.match(await ws.call('git_inspect', { op: 'status' }), /ไม่ใช่ git repo/);
  fs.writeFileSync(path.join(d, 'a.txt'), 'one\n');
  execFileSync('git', ['init', '-q'], { cwd: d }); execFileSync('git', ['add', '-A'], { cwd: d }); execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=a', 'commit', '-qm', 'first'], { cwd: d });
  fs.appendFileSync(path.join(d, 'a.txt'), 'two\n');
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: d }).toString();
  assert.match(await ws.call('git_inspect', { op: 'status' }), /M a\.txt/);
  assert.match(await ws.call('git_inspect', { op: 'diff' }), /\+two/);
  assert.match(await ws.call('git_inspect', { op: 'log', limit: 1 }), /first/);
  assert.match(await ws.call('git_inspect', { op: 'show' }), /\+one/);
  await ws.call('bash', { command: 'cd ' + (process.platform === 'win32' ? '..' : '/') }); assert.match(await ws.call('git_inspect', { op: 'log' }), /first/); // เทอร์มินัลอยู่นอกโฟลเดอร์งาน: ดู git ของงานได้เหมือนเดิม
  assert.match(await ws.call('git_inspect', { op: 'log', ref: '--output=/tmp/pwn' }), /ref ไม่ถูกต้อง/);
  assert.match(await ws.call('git_inspect', { op: 'reset' }), /op ต้องเป็น/);
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: d }).toString(), head); assert.match(fs.readFileSync(path.join(d, 'a.txt'), 'utf8'), /two/);
});

test('tools: spill writes under .kyber-tmp with a .gitignore and returns a relative path', async () => {
  const d = tmp(), ws = new Workspace(d);
  const p = await ws.spill('x'.repeat(20000), { id: 'call/../../evil' });
  assert.match(p, /^\.kyber-tmp\/out-[\w-]+\.txt$/); assert.equal(fs.readFileSync(path.join(d, p), 'utf8').length, 20000);
  assert.equal(fs.readFileSync(path.join(d, '.kyber-tmp', '.gitignore'), 'utf8'), '*\n');
  const hits = await ws.call('glob', { pattern: '**/*.txt' }); assert.doesNotMatch(hits, /kyber-tmp/); // ไม่ถูกสแกนเป็นไฟล์งาน
});

test('tools: temporary outputs go after a day, the full text of a shortened conversation stays two weeks', async () => {
  const d = tmp(), dir = path.join(d, '.kyber-tmp'), ago = days => new Date(Date.now() - days * 864e5); fs.mkdirSync(dir);
  for (const [f, days] of [['out-a1.txt', 2], ['out-history-new.txt', 3], ['out-history-old.txt', 15]]) { fs.writeFileSync(path.join(dir, f), 'x'); fs.utimesSync(path.join(dir, f), ago(days), ago(days)); }
  await new Workspace(d).spill('y', { id: 'history-now' });
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.startsWith('out-')).sort(), ['out-history-new.txt', 'out-history-now.txt']);
});

test('tools: permission prompts are shown one at a time even when reads run in parallel', async () => {
  const d = tmp(), out = tmp(); fs.writeFileSync(path.join(out, 'a.txt'), 'a'); fs.writeFileSync(path.join(out, 'b.txt'), 'b');
  let open = 0, peak = 0;
  const ws = new Workspace(d, { ask: async () => { open++; peak = Math.max(peak, open); await new Promise(r => setTimeout(r, 20)); open--; return true; } });
  await Promise.all([ws.call('read_file', { path: path.join(out, 'a.txt') }), ws.call('read_file', { path: path.join(out, 'b.txt') })]);
  assert.equal(peak, 1);
});

test('tools: android_tools is offered only for Android work; tool registry and shared ask_user', async () => {
  const d = tmp();
  assert.equal(await wantsAndroid(d, 'แก้ css หน้าแรก'), false);
  assert.equal(await wantsAndroid(d, 'แตก apk นี้ให้หน่อย'), true);
  fs.mkdirSync(path.join(d, 'app', 'src', 'main'), { recursive: true }); fs.writeFileSync(path.join(d, 'app', 'src', 'main', 'AndroidManifest.xml'), '<manifest/>');
  assert.equal(await wantsAndroid(d, ''), true);
  assert.ok(!toolsFor().some(t => t.function.name === 'android_tools')); assert.ok(toolsFor({ android: true }).some(t => t.function.name === 'android_tools'));
  for (const n of ['multi_edit', 'git_inspect', 'check_syntax']) assert.ok(AGENT_TOOLS.some(t => t.function.name === n), n);
  assert.ok(READ_ONLY.has('git_inspect') && SUB_TOOLS.has('check_syntax') && !READ_ONLY.has('multi_edit'));
  assert.equal(ASK_TOOL.function.name, 'ask_user'); assert.ok(!AGENT_TOOLS.some(t => t.function.name === 'ask_user')); // เครื่องเสมือนบนคลาวด์มี ask_user ของตัวเอง (กันชื่อซ้ำ)
  const reg = toolRegistry(new Workspace(d));
  const me = reg.get('multi_edit');
  assert.deepEqual(Object.keys(me).sort(), ['execute', 'formatPreview', 'kind', 'name', 'schema', 'validate']);
  assert.equal(me.kind, 'edit'); assert.match(me.validate({ path: 'a' }), /missing "edits"/); assert.equal(me.validate({ path: 'a', edits: [{ old_string: 'a', new_string: 'b' }] }), null);
  assert.equal(reg.get('grep').formatPreview({ pattern: 'TODO' }), 'grep TODO');
  assert.match(await reg.get('list_dir').execute({ path: '.' }), /\[dir\] app/);
  assert.match(agentSystem({ root: d, os: "x" }), /# Before you finish\n[\s\S]*git_inspect/);
});

test('harness: a model that sends nothing is cut after firstByteMs and retried once, then the run ends instead of hanging', async () => {
  let calls = 0;
  const silent = (url, init) => new Promise((ok, no) => { calls++; init.signal.addEventListener('abort', () => no(new Error('aborted')), { once: true }); }); // ไม่ตอบเลย
  const ev = [], t0 = Date.now();
  await assert.rejects(runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages: [{ role: 'user', content: 'go' }], tools, fetchImpl: silent, callTool: async () => '', onEvent: e => ev.push(e), retryWaits: [1, 1, 1], firstByteMs: 60, fallbackOf: async () => null }), /ไม่ตอบภายใน[\s\S]*ลองแล้ว 2 ครั้ง/);
  assert.equal(calls, 2); assert.ok(Date.now() - t0 < 2000);
  assert.ok(ev.some(e => e.type === 'info' && /ไม่ตอบภายใน/.test(e.text)));
});

test('harness: a stream that goes silent mid-answer ends the run with a clear error (no hang, no duplicate text)', async () => {
  const half = (url, init) => Promise.resolve({ ok: true, status: 200, body: (async function* () {
    yield enc('data: ' + JSON.stringify({ choices: [{ delta: { content: 'ครึ่งแรก' } }] }) + '\n\n');
    await new Promise((_, no) => init.signal.addEventListener('abort', () => no(new Error('aborted')), { once: true })); // เงียบจนถูกตัด
  })() });
  const ev = [];
  await assert.rejects(runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages: [{ role: 'user', content: 'go' }], tools, fetchImpl: half, callTool: async () => '', onEvent: e => ev.push(e), stallMs: 60 }), /ไม่ตอบภายใน[\s\S]*หยุดกลางคำตอบ/);
  assert.equal(ev.filter(e => e.type === 'delta').map(e => e.text).join(''), 'ครึ่งแรก'); // ไม่ลองใหม่ซ้ำข้อความ
});

test('harness: keepalive pings reset the stall timer (slow but alive models are not cut)', async () => {
  const slow = () => Promise.resolve({ ok: true, status: 200, body: (async function* () {
    for (let i = 0; i < 4; i++) { await new Promise(r => setTimeout(r, 40)); yield enc(': ping\n\n'); }
    yield enc('data: ' + JSON.stringify({ choices: [{ delta: { content: 'ตอบแล้ว' } }] }) + '\n\ndata: [DONE]\n\n');
  })() });
  const ev = [];
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages: [{ role: 'user', content: 'go' }], tools, fetchImpl: slow, callTool: async () => '', onEvent: e => ev.push(e), firstByteMs: 100, stallMs: 100 });
  assert.equal(ev.filter(e => e.type === 'delta').map(e => e.text).join(''), 'ตอบแล้ว');
});

test('tools: a file must be read before it is edited or overwritten, and re-read after it changes elsewhere', async () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'a.txt'), 'one\n'); const ws = new Workspace(d);
  assert.match(await ws.call('edit_file', { path: 'a.txt', old_string: 'one', new_string: 'two' }), /read a\.txt with read_file before editing/);
  assert.match(await ws.call('write_file', { path: 'a.txt', content: 'x' }), /before overwriting/);
  assert.equal(fs.readFileSync(path.join(d, 'a.txt'), 'utf8'), 'one\n'); // ไม่ถูกแตะ
  assert.match(await ws.call('write_file', { path: 'new.txt', content: 'x' }), /เขียน new\.txt/); // ไฟล์ใหม่เขียนได้เลย
  await ws.call('read_file', { path: 'a.txt' });
  assert.match(await ws.call('edit_file', { path: 'a.txt', old_string: 'one', new_string: 'two' }), /แก้ a\.txt แล้ว/);
  assert.match(await ws.call('edit_file', { path: 'a.txt', old_string: 'two', new_string: 'three' }), /แก้ a\.txt แล้ว/); // แก้ต่อจากของตัวเองได้
  await new Promise(r => setTimeout(r, 20)); fs.writeFileSync(path.join(d, 'a.txt'), 'changed by someone\n'); // เปลี่ยนจากที่อื่น (formatter/ผู้ใช้)
  assert.match(await ws.call('edit_file', { path: 'a.txt', old_string: 'changed', new_string: 'x' }), /changed since you last read it/);
  assert.match(await new Workspace(d, { requireRead: false }).call('edit_file', { path: 'a.txt', old_string: 'changed', new_string: 'x' }), /แก้ a\.txt แล้ว/);
});

test('harness: verify gate — code edits without a test/build run get one reminder before finishing; docs-only or verified work finishes directly', async () => {
  const edit = p => ({ calls: [['edit_file', { path: p, old_string: 'a', new_string: 'b' }]] });
  // แก้โค้ดแล้วจะจบเลย → ถูกเตือนครั้งเดียว (พร้อมคำสั่งตรวจของโปรเจกต์) → รันเทสต์ → จบ
  const s1 = script([edit('src/a.js'), { text: 'เสร็จ' }, { calls: [['bash', { command: 'npm test' }]] }, { text: 'เสร็จ ผ่านแล้ว' }]);
  const r1 = await run(s1, { callTool: async n => n === 'bash' ? 'exit 0' : 'แก้แล้ว', checks: ['npm test'] });
  const gate = r1.messages.find(m => m.role === 'user' && /\[Kyber Harness\]/.test(m.content));
  assert.ok(gate && /`npm test`/.test(gate.content)); assert.equal(r1.stats.gated, 1); assert.equal(s1.seen.length, 4);
  // แก้แค่เอกสาร: ไม่เตือน
  const s2 = script([edit('README.md'), { text: 'เสร็จ' }]); const r2 = await run(s2, { callTool: async () => 'แก้แล้ว' });
  assert.equal(s2.seen.length, 2); assert.equal(r2.stats.gated, undefined);
  // แก้แล้วรันเทสต์ก่อนจบเอง: ไม่เตือน
  const s3 = script([edit('a.py'), { calls: [['bash', { command: 'pytest -q' }]] }, { text: 'เสร็จ' }]); await run(s3, { callTool: async () => 'ok' });
  assert.equal(s3.seen.length, 3);
  // อ้างว่าผ่านทั้งที่ไม่ได้รันอะไร: เตือน · โมเดลยังไม่รันอีก ก็ไม่เตือนซ้ำ (ไม่วน)
  const s4 = script([{ text: 'ทดสอบผ่านหมดแล้วครับ' }, { text: 'ไม่มีเทสต์ให้รันครับ' }]); const r4 = await run(s4, { callTool: async () => '' });
  assert.equal(s4.seen.length, 2); assert.equal(r4.stats.gated, 1);
  // ผู้ช่วย (depth 1) และปิดด้วย verifyGate:false: ไม่เตือน
  const s5 = script([edit('a.js'), { text: 'เสร็จ' }]); await run(s5, { callTool: async () => 'ok', verifyGate: false }); assert.equal(s5.seen.length, 2);
});

test('harness: second-pass reviewer — flagged notes trigger one fix round; LGTM finishes', async () => {
  // ไม่มีเทสต์ให้ตรวจ: ผู้ตรวจรอบสองอ่าน diff แทน
  const s = script([{ calls: [['edit_file', { path: 'a.js', old_string: 'a', new_string: 'b' }]] }, { text: 'เสร็จ' }, { text: 'แก้ตามที่ตรวจแล้ว' }]);
  const asked = [];
  const r = await run(s, { verifyGate: false, callTool: async () => 'ok', review: async x => { asked.push(x.changed); return '- a.js: missing null check on line 3'; } });
  assert.deepEqual(asked, [['a.js']]); assert.equal(s.seen.length, 3); assert.equal(r.stats.reviewed, 1);
  assert.match(r.messages.find(m => /\[Kyber Harness · review\]/.test(m.content || '')).content, /missing null check/);
  const s2 = script([{ calls: [['edit_file', { path: 'a.js', old_string: 'a', new_string: 'b' }]] }, { text: 'เสร็จ' }]);
  await run(s2, { verifyGate: false, callTool: async () => 'ok', review: async () => 'LGTM' }); assert.equal(s2.seen.length, 2);
  // เทสต์ผ่านหลังแก้ล่าสุด: เชื่อผลเทสต์ ข้ามผู้ตรวจ Opus
  const s4 = script([{ calls: [['edit_file', { path: 'a.js', old_string: 'a', new_string: 'b' }]] }, { calls: [['bash', { command: 'npm test' }]] }, { text: 'เสร็จ' }]); let c4 = 0;
  const r4 = await run(s4, { callTool: async () => 'ok', review: async () => { c4++; return 'x'; } }); assert.equal(c4, 0); assert.equal(r4.stats.reviewSkipped, 1);
  const s3 = script([{ text: 'ตอบคำถามเฉย ๆ' }]); let called = 0; await run(s3, { callTool: async () => '', review: async () => { called++; return 'x'; } }); assert.equal(called, 0); // ไม่ได้แก้ไฟล์: ไม่ตรวจ
});

test('project map: tree, scripts, deps and the checks to run; nothing for the home folder', async () => {
  const { projectMap, agentSystem } = require('../agenttools');
  const d = tmp(); fs.mkdirSync(path.join(d, 'src')); fs.mkdirSync(path.join(d, 'node_modules/x'), { recursive: true }); fs.writeFileSync(path.join(d, 'src/index.ts'), '');
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'shop', scripts: { test: 'vitest run', build: 'vite build', dev: 'vite' }, dependencies: { react: '^18.3.1' } }));
  fs.writeFileSync(path.join(d, 'pnpm-lock.yaml'), '');
  const m = await projectMap(d);
  assert.match(m.text, /src\/\n  index\.ts/); assert.doesNotMatch(m.text, /node_modules/);
  assert.match(m.text, /Node project "shop" · package manager: pnpm/); assert.match(m.text, /react@\^18\.3\.1/);
  assert.deepEqual(m.checks, ['pnpm test', 'pnpm build']);
  assert.match(agentSystem({ root: d, os: 'x', map: m.text }), /Project map \(generated when the task started/);
  const py = tmp(); fs.writeFileSync(path.join(py, 'requirements.txt'), 'flask\npytest\n'); assert.deepEqual((await projectMap(py)).checks, ['pytest -q']);
  assert.deepEqual(await projectMap(os.homedir()), { text: '', checks: [] });
  const npmNoTest = tmp(); fs.writeFileSync(path.join(npmNoTest, 'package.json'), JSON.stringify({ scripts: { test: 'echo "Error: no test specified" && exit 1', lint: 'eslint .' } }));
  assert.deepEqual((await projectMap(npmNoTest)).checks, ['npm run lint']);
});

test('harness: a request the model\'s own filter declines stops the job with the reason, asks nobody again and keeps the work so far', async () => {
  const run = async turns => { const s = script(turns), ev = [], messages = [{ role: 'system', content: 's' }, { role: 'user', content: 'go' }]; await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools, callTool: async () => 'x', onEvent: e => ev.push(e), fetchImpl: s.fetch }); return { n: s.seen.length, messages, said: ev.filter(e => e.type === 'delta').map(e => e.text).join(''), stats: ev.findLast(e => e.type === 'stats').stats }; };
  const a = await run([{ calls: [['read_file', { path: 'a.txt' }]] }, { text: '', finish: 'content_filter' }, { text: 'never asked' }]);
  assert.equal(a.n, 2); assert.match(a.said, /ตัวกรองของโมเดลไม่รับคำขอนี้/); assert.equal(a.stats.declined, true); assert.equal(a.stats.capped, undefined, 'a long run must not start another part on its own'); assert.equal(a.messages.at(-1).role, 'tool');
  const b = await run([{ text: 'Half of it', finish: 'content_filter' }, { text: 'never asked' }]);
  assert.equal(b.n, 1); assert.match(b.said, /^Half of it[\s\S]*ตัดคำตอบกลางทาง/); assert.equal(b.messages.at(-1).content, 'Half of it');
});

test('harness: an empty reply at the output limit (upstream dropped the cut write_file) asks the model to write in small parts instead of stopping', async () => {
  const s = script([{ text: '', finish: 'length' }, { text: 'done' }]), ev = [];
  const messages = [{ role: 'system', content: 's' }, { role: 'user', content: 'go' }];
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools, callTool: async () => 'x', onEvent: e => ev.push(e), fetchImpl: s.fetch, verifyGate: false });
  assert.equal(s.seen.length, 2);
  assert.match(JSON.stringify(s.seen[1].messages.at(-1)), /came back empty[\s\S]*append=true/);
  assert.ok(ev.some(e => e.type === 'info' && /แบ่งเขียน/.test(e.text)));
});

test('reviewer: reads only this task\'s diff, skips non-code work, returns the model notes', async () => {
  const { makeReviewer } = require('../agenttools');
  const d = tmp(); fs.writeFileSync(path.join(d, 'a.js'), 'let x = 1;\n'); fs.writeFileSync(path.join(d, 'notes.md'), 'hi\n');
  const ws = new Workspace(d); ws.step = 1; ws.runFrom = 1;
  await ws.call('read_file', { path: 'a.js' }); await ws.call('edit_file', { path: 'a.js', old_string: 'let x = 1;', new_string: 'let x = null.y;' });
  await ws.call('write_file', { path: 'b.js', content: 'new file' });
  let sent = null; const post = async body => { sent = body; return { ok: true, json: async () => ({ choices: [{ message: { content: '- a.js: null.y throws' } }] }) }; };
  const notes = await makeReviewer({ ws, post, model: 'm', task: 'fix x' })({ changed: ['a.js', 'b.js'] });
  assert.equal(notes, '- a.js: null.y throws'); assert.equal(sent.stream, false);
  assert.match(sent.messages[1].content, /fix x[\s\S]*=== a\.js\n[\s\S]*- let x = 1;\n\+ let x = null\.y;[\s\S]*=== b\.js \(new file\)/);
  assert.equal(await makeReviewer({ ws, post, model: 'm' })({ changed: ['notes.md'] }), null); // ไม่ใช่โค้ด: ไม่เรียก
});

test('harness: a tool call cut off by the output limit is not run and the model is told to write in parts; cut text is continued, not restarted', async () => {
  const big = '{"path":"big.py","content":"' + 'x = 1\\n'.repeat(500); // ถูกตัดกลาง JSON
  const s = script([{ calls: [['write_file', big]], finish: 'length' }, { text: 'ครึ่งแรก', finish: 'length' }, { text: ' ครึ่งหลัง' }]), called = [], ev = [];
  const messages = [{ role: 'system', content: 's' }, { role: 'user', content: 'go' }];
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools, callTool: async n => { called.push(n); return 'x'; }, onEvent: e => ev.push(e), fetchImpl: s.fetch, verifyGate: false });
  assert.deepEqual(called, [], 'cut tool call never runs');
  assert.match(JSON.stringify(s.seen[1].messages), /hit the output length limit and the write_file call was cut off[\s\S]*append=true/);
  assert.ok(!s.seen[1].messages.some(m => m.tool_calls), 'no dangling tool_calls in history');
  assert.match(JSON.stringify(s.seen[2].messages.at(-1)), /Continue exactly where it stopped/);
  assert.ok(ev.some(e => e.type === 'info' && /แบ่งเขียน/.test(e.text)));
  assert.equal(messages.filter(m => m.role === 'assistant').map(m => m.content).join(''), '(cut off)ครึ่งแรก ครึ่งหลัง');
});

test('tools: write_file append builds a big file in parts without re-reading', async () => {
  const dir = tmp(), ws = new Workspace(dir, { ask: async () => true, requireRead: true });
  assert.match(await ws.call('write_file', { path: 'big.py', content: 'a = 1\n' }), /big\.py/);
  assert.match(await ws.call('write_file', { path: 'big.py', content: 'b = 2\n', append: true }), /ต่อท้าย big\.py แล้ว/);
  assert.equal(fs.readFileSync(path.join(dir, 'big.py'), 'utf8'), 'a = 1\nb = 2\n');
  fs.writeFileSync(path.join(dir, 'user.py'), 'old');
  assert.match(await ws.call('write_file', { path: 'user.py', content: 'x', append: true }), /read user\.py with read_file/, 'appending to an unread user file still needs a read');
});

test('skills: coding discipline always for code work, Three.js only for 3D work or three projects', () => {
  const { builtinSkills } = require('../skills');
  assert.match(builtinSkills({ text: 'แก้บั๊ก' }), /coding discipline/); assert.doesNotMatch(builtinSkills({ text: 'แก้บั๊ก' }), /Three\.js/);
  assert.match(builtinSkills({ text: 'ทำแอนิเมชัน 3D ด้วย three.js' }), /Three\.js[\s\S]*check_page/);
  assert.match(builtinSkills({ text: 'x', deps: '{"dependencies":{"three":"^0.170.0"}}' }), /GLTFLoader/);
  assert.equal(builtinSkills({ text: 'สวัสดี', code: false }), '');
  assert.match(builtinSkills({ text: 'สรุปรายงานยอดขายเป็น Excel', code: false }), /spreadsheets and reports/);
  assert.match(builtinSkills({ text: 'ทำสไลด์นำเสนอ', code: false }), /slide decks/); assert.doesNotMatch(builtinSkills({ text: 'ทำสไลด์นำเสนอ', code: false }), /spreadsheets and reports/);
  assert.match(builtinSkills({ text: 'ตัดคลิปเด็ดจากไลฟ์', code: false }), /video_clip/);
  const { agentSystem } = require('../agenttools'); assert.match(agentSystem({ root: '/p', os: 'x', rules: '', model: 'claude-opus-5.5' }), /strongest model/); assert.match(agentSystem({ root: '/p', os: 'x', rules: '', model: 'claude-sonnet-5.5' }), /Work fast and direct/); assert.match(agentSystem({ root: '/p', os: 'x', rules: '', model: 'deepseek-v4' }), /valid JSON/); assert.match(agentSystem({ root: '/p', os: 'x', rules: '', model: 'gpt-5.5' }), /Keep going/); assert.match(agentSystem({ root: '/p', os: 'x', rules: '', model: 'gemini-3-pro' }), /drive-by/); assert.doesNotMatch(agentSystem({ root: '/p', os: 'x', rules: '', model: 'kyber-x' }), /# This model/);
});

test('tools: check_page reports console errors and a blank screen with the screenshot; notes survive and are pinned', async () => {
  const dir = tmp(); fs.writeFileSync(path.join(dir, 'index.html'), '<canvas></canvas>');
  const seen = [];
  const ws = new Workspace(dir, { pageCheck: async (u, w) => { seen.push([u, w]); return { image: 'data:image/jpeg;base64,AA', logs: ['[error] Uncaught ReferenceError: THREE is not defined'], bytes: 3000, canvases: 1 }; } });
  const r = await ws.call('check_page', { path: 'index.html' });
  assert.match(seen[0][0], /^http:\/\/127\.0\.0\.1:\d+\/index\.html$/, 'served over a temporary local web server (file:// blocks ES modules)'); assert.equal(seen[0][1], 1500);
  assert.match(r.text, /พบ error 1[\s\S]*THREE is not defined[\s\S]*ดูเหมือนว่าง/); assert.equal(r.images.length, 1);
  assert.match(await ws.call('check_page', { path: 'nope.html' }), /ไม่พบไฟล์/);
  assert.match(await ws.call('check_page', { path: '../x.html' }), /inside the working folder/);
  await ws.call('notes', { action: 'add', text: 'ใช้ three@0.170.0 จาก CDN' });
  assert.match(await ws.call('notes', { action: 'list' }), /three@0\.170\.0/); assert.match(ws.pinnedNotes(), /Your notes so far/);
});

test('harness: advisor plans once per request and helps when stuck; failed page check blocks finishing until fixed', async () => {
  const asked = [];
  const advisor = { model: 'opus', plan: async t => { asked.push('plan:' + t.slice(0, 10)); return '1. read index.html 2. fix camera'; }, unstuck: async () => { asked.push('unstuck'); return 'the import map points to a missing file'; } };
  const s = script([
    { calls: [['read_file', { path: 'a.js' }]] }, { calls: [['read_file', { path: 'a.js' }]] }, { calls: [['read_file', { path: 'a.js' }]] },
    { calls: [['check_page', { path: 'index.html' }]] }, { text: 'เสร็จแล้ว' }, { calls: [['check_page', { path: 'index.html' }]] }, { text: 'แก้แล้ว ผ่าน' }]);
  let pageOk = false; const messages = [{ role: 'system', content: 's' }, { role: 'user', content: 'ทำฉาก 3D ด้วย three.js ให้กล้องหมุนรอบโมเดลและมีแสงสวย ๆ ในหน้า index.html '.repeat(20) }];
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools, advisor, fetchImpl: s.fetch, callTool: async n => n === 'check_page' ? (pageOk ? 'ตรวจหน้า index.html\nconsole ไม่มี error' : 'ตรวจหน้า index.html\nพบ error 1 รายการ') : 'same' });
  assert.equal(asked[0], 'plan:ทำฉาก 3D ด'); assert.match(JSON.stringify(s.seen[0].messages), /advisor plan[\s\S]*fix camera/);
  assert.ok(asked.includes('unstuck')); assert.match(JSON.stringify(s.seen[3].messages), /advisor opus\] the import map/);
  assert.match(JSON.stringify(s.seen[5].messages), /last checks still fail/, 'finishing with a failing page check is pushed back');
  pageOk = true;
  assert.equal(asked.filter(x => x.startsWith('plan')).length, 1);
});

test('memory: lessons from a task are written to .kyber/memory.md, deduped by the model, and read back', async () => {
  const { memoryLearn, memoryRead, memoryBlock } = require('../skills'); const dir = tmp();
  const post = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '- Run tests with `npm test -- --runInBand` (jest hangs otherwise)\n- three.js is loaded from the import map in index.html\nnot a bullet' } }] }) });
  const l = await memoryLearn({ post, model: 'm', root: dir, task: 'fix', messages: [{ role: 'user', content: 'x' }] });
  assert.equal(l.length, 2);
  const mem = await memoryRead(dir); assert.match(mem, /# Kyber project memory[\s\S]*runInBand[\s\S]*import map/); assert.match(memoryBlock(mem), /Project memory/);
  const none = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'NONE' } }] }) });
  assert.equal(await memoryLearn({ post: none, model: 'm', root: dir }), null);
});

test('slim: old file contents, old long outputs and old screenshots leave the context; recent turns stay whole', () => {
  const { slim } = require('../agent');
  const big = 'x'.repeat(5000), m = [{ role: 'system', content: 'sys' }, { role: 'user', content: 'task' }];
  for (let i = 0; i < 8; i++) {
    m.push({ role: 'assistant', content: null, tool_calls: [{ id: 'c' + i, type: 'function', function: { name: 'write_file', arguments: JSON.stringify({ path: `f${i}.js`, content: big }) } }] });
    m.push({ role: 'tool', tool_call_id: 'c' + i, content: 'out ' + big });
    m.push({ role: 'user', content: [{ type: 'text', text: 'ภาพจากเครื่องมือด้านบน' }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,AAA' } }] });
  }
  const before = JSON.stringify(m).length, n = slim(m);
  assert.ok(n > 0 && JSON.stringify(m).length < before * 0.7);
  assert.equal(JSON.parse(m[2].tool_calls[0].function.arguments).path, 'f0.js'); // ยังรู้ว่าเขียนไฟล์ไหน
  assert.match(JSON.parse(m[2].tool_calls[0].function.arguments).content, /already applied/);
  assert.equal(JSON.parse(m.at(-3).tool_calls[0].function.arguments).content, big); // รอบล่าสุดเต็ม
  assert.equal(m.filter(x => Array.isArray(x.content)).length, 1); // ภาพเหลือภาพล่าสุดภาพเดียว
  assert.equal(slim(m), 0); // ทำซ้ำไม่เปลี่ยนอีก
});

test('advisor plan: skipped for short follow-ups (saves limits), used again for a long new request; old run_code arguments are trimmed', async () => {
  const { slim } = require('../agent'); const asked = [];
  const advisor = { model: 'opus', plan: async t => { asked.push(t); return 'plan'; }, unstuck: async () => null };
  const msgs = [{ role: 'system', content: 's' }, { role: 'user', content: 'ทำเกม Roblox' }, { role: 'assistant', content: 'ok' }, { role: 'user', content: 'แก้สีปุ่มหน่อย' }];
  let s = script([{ text: 'done' }]); await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages: msgs, tools, advisor, verifyGate: false, fetchImpl: s.fetch, callTool: async () => 'ok' });
  assert.equal(asked.length, 0);
  msgs.push({ role: 'user', content: 'ฟีเจอร์ใหม่: '.padEnd(1300, 'ก') }); s = script([{ text: 'done' }]);
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages: msgs, tools, advisor, verifyGate: false, fetchImpl: s.fetch, callTool: async () => 'ok' });
  assert.equal(asked.length, 1);
  const m = [{ role: 'user', content: 't' }]; for (let i = 0; i < 8; i++) m.push({ role: 'assistant', content: null, tool_calls: [{ id: 'r' + i, type: 'function', function: { name: 'mcp_roblox_run_code', arguments: JSON.stringify({ code: 'print(1)\n'.repeat(400) }) } }] }, { role: 'tool', tool_call_id: 'r' + i, content: 'ok' });
  slim(m); assert.match(JSON.parse(m[1].tool_calls[0].function.arguments).code, /already run/); assert.ok(!/already run/.test(JSON.parse(m.at(-2).tool_calls[0].function.arguments).code));
});

test('wrap-up: 3 rounds before the cap the AI is told to summarize; after checks pass and 6 quiet rounds it is nudged to finish', async () => {
  const s = script(Array.from({ length: 10 }, () => ({ calls: [['read_file', { path: 'a.js' }]] })));
  await run(s, { callTool: async () => 'x', maxRounds: 10 });
  assert.match(JSON.stringify(s.seen[7].messages), /Only 3 rounds left/);
  const calls = [{ calls: [['edit_file', { path: 'a.js', old_string: 'a', new_string: 'b' }]] }, { calls: [['bash', { command: 'npm test' }]] }, ...Array.from({ length: 8 }, (_, i) => ({ calls: [['read_file', { path: 'f' + i + '.js' }]] })), { text: 'done' }];
  const s2 = script(calls); const r2 = await run(s2, { callTool: async () => 'ok', maxRounds: 40 });
  assert.ok(s2.seen.some(x => /have not changed anything since/.test(JSON.stringify(x.messages))), 'nudge after 3 quiet rounds');
  const stopAt = s2.seen.findIndex(x => !x.tools); assert.ok(stopAt > 0 && stopAt < 9, 'tools switched off after 6 quiet rounds'); assert.equal(r2.stats.doneStop, 1);
  // todo ค้าง = ยังไม่หยุด
  const s3 = script([{ calls: [['todo_write', { todos: [{ content: 'a', status: 'completed' }, { content: 'b', status: 'pending' }] }]] }, ...calls]); await run(s3, { callTool: async () => 'ok', maxRounds: 40 });
  assert.ok(s3.seen.every(x => x.tools), 'pending todos keep the tools on');
});

test('advisor does not block: a slow plan arrives later and is added once before a later round', async () => {
  let release; const slow = new Promise(r => { release = r; });
  const advisor = { model: 'opus', plan: () => slow, unstuck: async () => null };
  const s = script([{ calls: [['read_file', { path: 'a.js' }]] }, { calls: [['read_file', { path: 'b.js' }]] }, { text: 'done' }]);
  const messages = [{ role: 'system', content: 's' }, { role: 'user', content: 'สร้างระบบล็อกอินพร้อมสมัครสมาชิกและลืมรหัสผ่านให้เว็บนี้ทั้งหมด ครบทุกหน้า '.repeat(20) }];
  const p = runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools, advisor, verifyGate: false, fetchImpl: s.fetch, callTool: async () => { release('1. read auth.js'); return 'x'; } });
  await p;
  assert.ok(!/advisor plan/.test(JSON.stringify(s.seen[0].messages)), 'first request did not wait for the plan');
  assert.equal((JSON.stringify(s.seen.at(-1).messages).match(/advisor plan/g) || []).length, 1);
});

test('helper model: cheapest text model by plan multiplier for side jobs; none cheaper = main model', () => {
  const { pickHelper } = require('../skills');
  const ms = [{ id: 'opus', multiplier: 8, cost: 30 }, { id: 'flash', multiplier: 1, cost: 2 }, { id: 'luna', multiplier: 0.3, cost: 1.2 }, { id: 'pic', owned_by: 'image', multiplier: 0.1 }];
  assert.equal(pickHelper(ms, 'opus'), 'luna'); assert.equal(pickHelper(ms, 'luna'), null); assert.equal(pickHelper([], 'x'), null);
  assert.equal(pickHelper([...ms, { id: 'haiku-eco', multiplier: 0.1, cost: 0.1, ok: 69 }, { id: 'x-uncen', multiplier: 0.05, cost: 0.1 }], 'opus'), 'luna', 'skips unstable (ok < 95) and uncen helpers');
  assert.match(agentSystem({ root: '/p', os: 'x', rules: '' }), /start 2-3 helpers \(task\) in one reply/);
});

test('system prompt: the new code tools are named, and the text for Uncen models keeps every letter', () => {
  const s = agentSystem({ root: '/p', os: 'x', rules: '', model: 'claude-opus-5.6' }); for (const n of ['code_map', 'change_all', 'run_tests']) assert.ok(s.includes(n), n);
  const h = m => require('crypto').createHash('sha256').update(agentSystem({ root: '/p', os: 'x', rules: '', model: m })).digest('hex').slice(0, 16);
  assert.equal(h('deepseek-uncen-1214'), '22bfaa9be64f091d'); assert.equal(h('chatgpt-6.2-sol-uncen'), '0960043915601592');
});

test('system prompt: new visual work aims for a polished piece; "smallest change" stays for edits', () => {
  const s = agentSystem({ root: '/p', os: 'x', rules: '' });
  assert.match(s, /Visual and creative work[\s\S]*quality comes first/);
  assert.match(s, /UI: icons are inline SVG from one set, never emoji[\s\S]*Fits the real content[\s\S]*Password: at least 8 characters[\s\S]*never innerHTML/);
  assert.match(s, /Never shrink, simplify or remove detail while fixing/);
  assert.match(s, /Make the smallest change that fully does the task/);
});

test('last round: tools are switched off so the AI must write the summary', async () => {
  const s = script([...Array.from({ length: 9 }, () => ({ calls: [['read_file', { path: 'a.js' }]] })), { text: 'สรุป: แก้แล้ว' }]);
  const r = await run(s, { callTool: async () => 'x', maxRounds: 10 });
  assert.ok(!s.seen[9].tools, 'no tools on the last round'); assert.match(JSON.stringify(s.seen[9].messages), /tools are off now/);
  assert.equal(r.messages.at(-1).content, 'สรุป: แก้แล้ว');
});

test('an error sent inside the stream before any answer is retried instead of ending the task', async () => {
  let n = 0; const enc = new TextEncoder();
  const body = o => ({ ok: true, status: 200, headers: new Map(), body: (async function* () { yield enc.encode('data: ' + JSON.stringify(o) + '\n\ndata: [DONE]\n\n'); })() });
  const fetchImpl = async () => (++n === 1 ? body({ error: { message: 'model unavailable', message_th: 'โมเดลตอบไม่ได้ตอนนี้' } }) : body({ choices: [{ delta: { content: 'ok' }, finish_reason: 'stop' }] }));
  const messages = [{ role: 'user', content: 'hi' }];
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools: [], callTool: async () => '', fetchImpl, retryWaits: [1, 1], verifyGate: false });
  assert.equal(n, 2); assert.equal(messages.at(-1).content, 'ok');
});

test('harness: a reply that promises to act but calls no tool is pushed to actually do it (max 2 times)', async () => {
  const s = script([{ text: 'เข้าใจแล้วครับ ไม่ถามแล้ว ทำเลยครับ' }, { calls: [['read_file', { path: 'a.js' }]] }, { text: 'แก้เสร็จแล้ว: ตัด bridge ออกจาก bundle' }]), called = [];
  const ev = []; await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages: [{ role: 'user', content: 'go' }], tools, fetchImpl: s.fetch, callTool: async n => { called.push(n); return 'x'; }, onEvent: e => ev.push(e), verifyGate: false });
  assert.deepEqual(called, ['read_file'], 'the tool ran after the nudge');
  assert.ok(s.seen[1].messages.some(m => m.role === 'user' && /did not call any tool/.test(m.content)));
  assert.ok(ev.some(e => e.type === 'info' && /ยังไม่ลงมือ/.test(e.text)));
  // พูดซ้ำแบบเดิมเรื่อยๆ: เตือนได้แค่ 2 ครั้งแล้วจบ (ไม่วนไม่จบ)
  const s2 = script([{ text: 'ผมจะแก้ให้ครับ' }, { text: 'ผมจะแก้ให้ครับ' }, { text: 'ผมจะแก้ให้ครับ' }, { text: 'ผมจะแก้ให้ครับ' }]);
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages: [{ role: 'user', content: 'go' }], tools, fetchImpl: s2.fetch, callTool: async () => 'x', onEvent: () => {}, verifyGate: false });
  assert.equal(s2.seen.length, 3);
  // คำตอบสรุปธรรมดา (ไม่มีคำรับปาก) จบได้เลย
  const s3 = script([{ text: 'สรุป: ไฟล์นี้ใช้ React 18' }]);
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages: [{ role: 'user', content: 'go' }], tools, fetchImpl: s3.fetch, callTool: async () => 'x', onEvent: () => {}, verifyGate: false });
  assert.equal(s3.seen.length, 1);
});

test('harness: strong model for the reviewer when the worker is small; files being edited keep their latest read', () => {
  const { pickStrong } = require('../skills'), { slim } = require('../agent');
  const ms = [{ id: 'claude-sonnet-5.5', ok: 99 }, { id: 'chatgpt-6.2-sol', ok: 100 }, { id: 'deepseek-4.1-flash-uncen', ok: 99 }];
  assert.equal(pickStrong(ms, 'deepseek-4.1-flash-uncen'), 'claude-sonnet-5.5');
  assert.equal(pickStrong(ms, 'claude-opus-5.5'), 'claude-opus-5.5', 'strong worker keeps itself');
  assert.equal(pickStrong([{ id: 'claude-sonnet-5.5', ok: 60 }, { id: 'chatgpt-6.2-sol', ok: 99 }], 'x-flash'), 'chatgpt-6.2-sol', 'skips unstable');
  const big = 'x'.repeat(5000), m = [{ role: 'user', content: 'go' }];
  for (let i = 0; i < 12; i++) { m.push({ role: 'assistant', content: null, tool_calls: [{ id: 'r' + i, type: 'function', function: { name: 'read_file', arguments: JSON.stringify({ path: i % 2 && i < 8 ? 'a.js' : 'b.js' }) } }] }); m.push({ role: 'tool', tool_call_id: 'r' + i, content: big }); }
  slim(m, new Set(['a.js']));
  const lastA = m.findIndex(x => x.role === 'tool' && x.tool_call_id === 'r7'), firstA = m.findIndex(x => x.tool_call_id === 'r1' && x.role === 'tool'), oldB = m.findIndex(x => x.tool_call_id === 'r0' && x.role === 'tool');
  assert.ok(m[firstA].content.startsWith('[old]'), 'an older read of the same file is trimmed');
  assert.ok(m[oldB].content.startsWith('[old]'), 'old read of a file not being edited is trimmed');
  assert.equal(m[lastA].content.length, 5000, 'latest read of a file being edited is kept whole');
});

test('harness: steer cuts the answer being typed and restarts the round with the user message (with image)', async () => {
  const seen = [], steer = {}, inbox = [];
  const fetch = async (url, init) => {
    seen.push(JSON.parse(init.body));
    if (seen.length === 1) { // คำตอบแรกพิมพ์ช้า: ผู้ใช้แทรกกลางทาง
      return { ok: true, status: 200, body: (async function* () {
        yield enc('data: ' + JSON.stringify({ choices: [{ delta: { content: 'กำลังทำแบบเดิม…' } }] }) + '\n\n');
        inbox.push({ text: '[ผู้ใช้พิมพ์แทรกระหว่างทำงาน] เปลี่ยนเป็นสีแดง', images: ['data:image/png;base64,AAAA'] }); steer.now();
        await new Promise((ok, no) => init.signal.aborted ? no(new Error('aborted')) : init.signal.addEventListener('abort', () => no(new Error('aborted')), { once: true }));
      })() };
    }
    return { ok: true, status: 200, body: (async function* () { yield enc('data: ' + JSON.stringify({ choices: [{ delta: { content: 'เปลี่ยนเป็นสีแดงแล้ว' }, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]'); })() };
  };
  const ev = [], messages = [{ role: 'system', content: 's' }, { role: 'user', content: 'ทำปุ่ม' }];
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools: [], fetchImpl: fetch, onEvent: e => ev.push(e), inbox: () => inbox.splice(0), steer, verifyGate: false, maxRounds: 5 });
  assert.equal(seen.length, 2, 'ตัดคำตอบแรกแล้วเริ่มรอบใหม่ทันที');
  const last = seen[1].messages.at(-1);
  assert.equal(last.role, 'user'); assert.match(JSON.stringify(last.content), /สีแดง/); assert.match(JSON.stringify(last.content), /image_url/);
  assert.ok(ev.some(e => e.type === 'info' && /แทรก/.test(e.text)));
});

test('harness: compaction keeps the user\'s first request word for word above the summary', async () => {
  const messages = [{ role: 'system', content: 'sys' }, { role: 'user', content: 'ย้ายไฟล์ทั้งหมดใน docs/ ไป archive/ แล้วสรุปตัวเลขในเอกสาร' }];
  for (let i = 0; i < 10; i++) messages.push({ role: 'assistant', content: null, tool_calls: [{ id: 'g' + i, type: 'function', function: { name: 'read_file', arguments: '{}' } }] }, { role: 'tool', tool_call_id: 'g' + i, content: 'x'.repeat(50) });
  await compact({ post: async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'สรุป' } }] }) }), model: 'm', messages, onEvent: () => {} });
  assert.match(messages[1].content, /คำสั่งแรกของผู้ใช้[\s\S]*ย้ายไฟล์ทั้งหมดใน docs\/ ไป archive\/[\s\S]*สรุปงานก่อนหน้า/);
});

test('visual review that arrives after tools were switched off turns the tools back on so the AI can act on it', async () => {
  const calls = [{ calls: [['write_file', { path: 'index.html', content: '<p>x</p>' }]] }, { calls: [['check_page', { path: 'index.html' }]] }, ...Array.from({ length: 7 }, (_, i) => ({ calls: [['read_file', { path: 'f' + i }]] })), { text: 'done' }, { calls: [['edit_file', { path: 'index.html', old_string: 'x', new_string: 'y' }]] }, { calls: [['check_page', { path: 'index.html' }]] }, { text: 'fixed' }];
  const s = script(calls); let reviewed = 0;
  const r = await run(s, { maxRounds: 40, visualReview: async () => { reviewed++; return '1. The cow is not on the saddle.'; }, callTool: async n => n === 'check_page' ? { text: 'page ok', images: ['data:image/jpeg;base64,AAA'] } : 'ok' });
  assert.equal(reviewed, 1);
  const at = s.seen.findIndex(x => /visual review/.test(JSON.stringify(x.messages)));
  assert.ok(at > 0 && s.seen[at].tools, 'tools are on in the round after the visual review');
  assert.equal(r.stats.visualReviewed, 1);
});

test('Claude: thinking with its signature is kept whole and sent back on the next tool round; plan-first note for bigger tasks; more quiet rounds before tools go off', async () => {
  const long = 'x'.repeat(20000);
  const s = script([{ think: long, sig: 'SIG123', calls: [['read_file', { path: 'a.js' }]] }, { text: 'done' }]);
  await run(s, { model: 'claude-opus-5.5', callTool: async () => 'ok', messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'ทำงานใหญ่ '.repeat(30) }] });
  const a = s.seen[1].messages.find(m => m.role === 'assistant' && m.tool_calls);
  assert.equal(a.reasoning_content.length, 20000); assert.equal(a.reasoning_signature, 'SIG123');
  assert.ok(s.seen[0].messages.some(m => /Plan first/.test(m.content || '')));
  const s2 = script([{ think: 'short', calls: [['read_file', { path: 'a.js' }]] }, { text: 'done' }]);
  await run(s2, { model: 'deepseek-4.1', callTool: async () => 'ok' });
  assert.ok(!s2.seen[0].messages.some(m => /Plan first/.test(m.content || '')));
  assert.equal(s2.seen[1].messages.find(m => m.tool_calls).reasoning_signature, undefined);
  const calls = [{ calls: [['edit_file', { path: 'a.js', old_string: 'a', new_string: 'b' }]] }, { calls: [['bash', { command: 'npm test' }]] }, ...Array.from({ length: 9 }, (_, i) => ({ calls: [['read_file', { path: 'f' + i + '.js' }]] })), { text: 'done' }];
  const s3 = script(calls); await run(s3, { model: 'claude-sonnet-5.5', callTool: async () => 'ok', maxRounds: 40 });
  assert.ok(s3.seen.slice(0, 10).every(x => x.tools), 'Claude keeps tools for 10 quiet rounds');
});

test('tool calls that arrive as <tool_calls> text are turned back into real calls (unknown names are ignored)', async () => {
  const { textToolCalls } = require('../agent');
  const tl = [{ function: { name: 'write_file' } }, { function: { name: 'bash' } }];
  const r = textToolCalls('เขียนไฟล์\n<tool_calls>[{"name":"write_file","arguments":{"path":"a.html","content":"<p>x</p>"}},{"name":"nope","arguments":{}}]</tool_calls>', tl);
  assert.equal(r.calls.length, 1); assert.equal(r.calls[0].function.name, 'write_file'); assert.equal(JSON.parse(r.calls[0].function.arguments).path, 'a.html'); assert.equal(r.rest, 'เขียนไฟล์');
  assert.equal(textToolCalls('no calls here', tl), null);
  const s = script([{ text: '<tool_calls>[{"name":"read_file","arguments":{"path":"a.js"}}]' }, { text: 'done' }]); const seen = [];
  await run(s, { callTool: async (n, a) => { seen.push(n + ':' + a.path); return 'ok'; } });
  assert.deepEqual(seen, ['read_file:a.js']);
});

test('harness: a model that keeps failing switches once to its backup model (fallback from /v1/models) and finishes the job', async () => {
  const seen = [], ev = [];
  const fetchImpl = async (url, init) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'abl', fallback: 'ultra' }] }));
    const b = JSON.parse(init.body); seen.push(b.model);
    if (b.model === 'abl') return new Response('busy', { status: 503 });
    return new Response('data: ' + JSON.stringify({ choices: [{ delta: { content: 'เสร็จแล้ว' }, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  };
  const messages = [{ role: 'user', content: 'go' }];
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'abl', messages, tools: [], fetchImpl, callTool: async () => '', onEvent: e => ev.push(e), retryWaits: [1, 1], verifyGate: false });
  assert.deepEqual([...new Set(seen)], ['abl', 'ultra']);
  assert.ok(ev.some(e => e.type === 'model_switch' && e.to === 'ultra'));
  assert.match(messages.at(-1).content, /เสร็จแล้ว/);
});

test('harness (Kyber 3.0): model dies mid-task with no server fallback: after the retries it hands over to the backup model with all the work so far, and stays on it', async () => {
  const seen = [], ev = []; let calls = 0;
  const sse = c => new Response('data: ' + JSON.stringify({ choices: [{ delta: c, finish_reason: c.tool_calls ? 'tool_calls' : 'stop' }] }) + '\n\ndata: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  const fetchImpl = async (url, init) => {
    if (url.endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'gem', fallback: null }] }));
    const b = JSON.parse(init.body); seen.push(b.model + ':' + b.messages.length); calls++;
    if (b.model === 'gem' && calls === 1) return sse({ tool_calls: [{ index: 0, id: 'w1', type: 'function', function: { name: 'write_file', arguments: '{"path":"a.txt","content":"x"}' } }] });
    if (b.model === 'gem') return new Response('data: ' + JSON.stringify({ error: { message: 'The model could not answer right now.' } }) + '\n\ndata: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
    return sse({ content: 'ทำต่อจนเสร็จ' });
  };
  const messages = [{ role: 'user', content: 'go' }];
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'gem', messages, tools: [{ type: 'function', function: { name: 'write_file', parameters: {} } }], fetchImpl, callTool: async () => 'ok', onEvent: e => ev.push(e), retryWaits: [1, 1], verifyGate: false, backupModels: ['gem', 'flash'] });
  assert.equal(seen.filter(x => x.startsWith('flash')).length, 1, seen.join(' '));
  assert.equal(seen.find(x => x.startsWith('flash')), 'flash:3', 'the backup gets the request, the tool call and its result');
  assert.ok(ev.some(e => e.type === 'model_switch' && e.from === 'gem' && e.to === 'flash'));
  assert.match(messages.at(-1).content, /ทำต่อจนเสร็จ/);
});

test('harness (Kyber 3.0): out of credit (402) or "unavailable on the selected channel" switches at once (retrying never helps); the customer\'s own 402 does not', async () => {
  for (const [status, msg, expectSwitch] of [[402, 'Insufficient credit', true], [400, 'This model is unavailable on the selected Channel', true], [402, 'ยอดเงินใน Wallet ไม่พอ', false], [402, 'เครดิตไม่พอ · สแกน QR เติมเงินแล้วใช้ต่อได้ทันที', false], [402, 'Not enough credit. Top up with a QR code to keep going now', false], [400, 'messages: too long', false]]) {
    const seen = [];
    const fetchImpl = async (url, init) => {
      if (url.endsWith('/models')) return new Response(JSON.stringify({ data: [] }));
      const b = JSON.parse(init.body); seen.push(b.model);
      if (b.model === 'broke') return new Response(JSON.stringify({ error: { message: msg } }), { status });
      return new Response('data: ' + JSON.stringify({ choices: [{ delta: { content: 'ok' }, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n');
    };
    const run = runAgent({ base: 'http://x/v1', key: 'k', model: 'broke', messages: [{ role: 'user', content: 'go' }], tools: [], fetchImpl, callTool: async () => '', onEvent: () => {}, retryWaits: [5000, 5000], verifyGate: false, backupModels: ['spare'] });
    if (expectSwitch) { await run; assert.deepEqual(seen, ['broke', 'spare'], msg); }
    else { await assert.rejects(run, new RegExp(msg.slice(0, 8))); assert.deepEqual(seen, ['broke'], msg + ': no retry, no silent switch'); }
  }
});

test('harness: checks that fail twice in a row bring in the advisor (strong model) once, then the main model carries on', async () => {
  let n = 0, asked = 0; const ev = [];
  const call = c => 'data: ' + JSON.stringify({ choices: [{ delta: c, finish_reason: c.tool_calls ? 'tool_calls' : 'stop' }] }) + '\n\ndata: [DONE]\n\n';
  const fetchImpl = async (url, init) => {
    const b = JSON.parse(init.body); n++;
    const last = JSON.stringify(b.messages.at(-1));
    if (n <= 2) return new Response(call({ tool_calls: [{ index: 0, id: 'c' + n, type: 'function', function: { name: 'bash', arguments: JSON.stringify({ command: 'npm test' }) } }] }));
    assert.match(last, /failed twice in a row[\s\S]*use the other import/);
    return new Response(call({ content: 'fixed' }));
  };
  const messages = [{ role: 'user', content: 'make tests pass' }];
  const advisor = { model: 'opus', unstuck: async () => { asked++; return 'use the other import'; } };
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'flash', messages, tools: [{ type: 'function', function: { name: 'bash', parameters: { type: 'object', properties: { command: { type: 'string' } } } } }], fetchImpl, callTool: async () => 'Error: exit code 1\n1 failing', onEvent: e => ev.push(e), retryWaits: [1], verifyGate: false, advisor });
  assert.equal(asked, 1);
  assert.ok(ev.some(e => e.type === 'info' && /ตรวจไม่ผ่าน 2 รอบติด/.test(e.text)));
});

test('vendored Anthropic skills: cloud-only office skills, design skills everywhere, file reads stay inside the skill folder, hints by task', async () => {
  const s = require('../skills'), was = process.env.KYBER_CLOUD;
  try {
    delete process.env.KYBER_CLOUD;
    assert.equal(s.skillText('pptx'), '', 'office toolkits need LibreOffice: cloud only');
    assert.ok(s.skillNames().includes('frontend-design') && !s.skillNames().includes('xlsx'));
    process.env.KYBER_CLOUD = '1';
    const t = s.skillText('xlsx');
    assert.match(t, /Apache-2\.0/); assert.match(t, /recalc\.py/); assert.doesNotMatch(t, /^---\nname:/m, 'frontmatter stripped');
    assert.match(s.skillText('theme-factory', 'themes/ocean-depths.md'), /Ocean Depths/);
    assert.match(s.skillText('pdf', '../../skills.js'), /outside the skill folder/);
    assert.match(s.skillText('pdf', 'nope.md'), /no such file/);
    assert.deepEqual(s.vskillHints('ทำสไลด์นำเสนอยอดขาย', false), ['pptx', 'frontend-design', 'theme-factory']);
    assert.deepEqual(s.vskillHints('แก้สัญญา contract.docx ให้หน่อย'), ['docx']);
    assert.deepEqual(s.vskillHints('อยากให้จำสไตล์ของร้านไว้เขียนแคปชันทุกวัน'), ['skillmaker']);
    assert.match(s.builtinSkills({ text: 'ทำไฟล์ Excel งบการเงิน', code: false }), /load with the skill tool before you start this task: xlsx/);
    assert.match(s.skillIndex(), /webapp-testing/);
    const ws = new Workspace(tmp());
    assert.match(await ws.skill({ name: 'skillmaker' }), /make_plugin/);
    assert.match(await ws.skill({ name: 'nope' }), /Available: .*pptx/);
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'vskills', 'pptx', 'LICENSE.txt')) && fs.existsSync(path.join(__dirname, '..', 'vskills', 'NOTICE.md')));
  } finally { if (was == null) delete process.env.KYBER_CLOUD; else process.env.KYBER_CLOUD = was; }
});

test('desktop app tasks: the first message also suggests the open skills (frontend-design for visual work) once', () => {
  const { skillsFor } = require('../skills'); const loaded = new Set();
  assert.match(skillsFor('ทำหน้าเว็บ landing ขายเสื้อ', loaded), /load with the skill tool before you start this task: frontend-design/);
  assert.doesNotMatch(skillsFor('ทำหน้าเว็บ landing ขายเสื้ออีกหน้า', loaded), /frontend-design/, 'not repeated');
});

test('helper agents: explore takes a breadth, plan ends with critical files, all helpers share the report/privacy rules; team workers restate their job and report done/blocked', () => {
  const { SUB_ROLE } = require('../agenttools');
  assert.match(SUB_ROLE.explore, /quick = one targeted lookup/); assert.match(SUB_ROLE.plan, /Critical files/);
  for (const k of ['explore', 'plan', 'general']) assert.match(SUB_ROLE[k], /never the user's approval/);
  const sw = fs.readFileSync(path.join(__dirname, '..', 'swarm.js'), 'utf8');
  assert.match(sw, /restating your job/); assert.match(sw, /"done:" or "blocked: <reason>"/);
});

test('browser tool: identical calls in one reply run once, and old images are dropped so a request never carries more than 6', async () => {
  const shot = 'data:image/jpeg;base64,AAAA', calls = [];
  const s = script([
    { calls: [['browser', { action: 'open', url: 'https://a.test/' }], ['browser', { action: 'open', url: 'https://a.test/' }]] },
    { calls: [['browser', { action: 'frames', frames: 4 }]] },
    { calls: [['browser', { action: 'frames', frames: 4 }]] },
    { text: 'done' }]);
  const messages = [{ role: 'system', content: 's' }, { role: 'user', content: 'study https://a.test/' }];
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools, fetchImpl: s.fetch, verifyGate: false, onEvent: () => {},
    callTool: async (n, a) => { calls.push(a.action); return { text: 'ok ' + a.action, images: a.action === 'frames' ? [shot, shot, shot, shot] : [shot] }; } });
  assert.deepEqual(calls, ['open', 'frames', 'frames']);
  const dup = messages.find(m => m.role === 'tool' && /Duplicate of an identical call/.test(m.content)); assert.ok(dup);
  for (const body of s.seen) { const n = body.messages.reduce((a, m) => a + (Array.isArray(m.content) ? m.content.filter(p => p.type === 'image_url').length : 0), 0); assert.ok(n <= 6, 'images in one request: ' + n); }
});

test('browser tool: schema is offered, and outside the desktop app it says so instead of failing', async () => {
  const b = AGENT_TOOLS.find(t => t.function.name === 'browser'); assert.ok(b);
  assert.deepEqual(b.function.parameters.required, ['action']);
  assert.ok(b.function.parameters.properties.action.enum.includes('animations'));
  const ws = new Workspace(tmp());
  assert.match(await ws.call('browser', { action: 'open', url: 'https://a.test/' }), /only available in the Kyber desktop app/);
  const ws2 = new Workspace(tmp(), { browse: async a => ({ text: 'opened ' + a.url, images: [] }) });
  assert.deepEqual(await ws2.call('browser', { action: 'open', url: 'https://a.test/' }), { text: 'opened https://a.test/', images: [] });
});

test('browser tool guards: secret fields and captchas are recognised', () => {
  const { CAPTCHA_RE, LOCATE } = require('../browse');
  assert.ok(CAPTCHA_RE.test('https://www.google.com/recaptcha/api2/anchor')); assert.ok(CAPTCHA_RE.test('https://challenges.cloudflare.com/cdn-cgi/challenge-platform'));
  assert.ok(!CAPTCHA_RE.test('https://example.com/app.js'));
  assert.match(LOCATE('#pw', ''), /type === 'password'/);
});

test('browser tool: each agent of a team leaves its own cursor, actions run one at a time, live() returns the screen', async () => {
  const { createBrowser } = require('../browse');
  let busy = 0, overlap = false; const sent = [];
  const page = { title: 'Shop', url: 'https://shop.example/', scrollY: 0, height: 800, viewport: [1280, 800], heads: [], elems: [] };
  const wc = { setAudioMuted() {}, setFrameRate() {}, setWindowOpenHandler() {}, on() {}, session: { setPermissionRequestHandler() {}, on() {}, webRequest: { onBeforeRequest() {}, onCompleted() {}, onErrorOccurred() {} } },
    loadURL: async () => {}, getURL: () => 'https://shop.example/', sendInputEvent: e => sent.push(e), insertText: async () => {},
    capturePage: async () => ({ getSize: () => ({ width: 1280 }), resize: () => ({ toJPEG: () => Buffer.from('jpg') }) }),
    executeJavaScript: async code => { busy++; if (busy > 1) overlap = true; await new Promise(r => setTimeout(r, 5)); busy--;
      const m = /document\.querySelector\("#(\w+)"\)/.exec(code); if (m && /scrollIntoView/.test(code)) return { x: m[1] === 'a' ? 200 : 900, y: m[1] === 'a' ? 230 : 530, sel: '#' + m[1], tag: 'button' };
      if (/elementFromPoint/.test(code)) return {}; if (/performance\.now/.test(code)) return 1; if (/__kyb\?\.log/.test(code)) return []; if (/iframe,script/.test(code)) return ''; return page; } };
  const b = createBrowser({ BrowserWindow: function () { return { isDestroyed: () => false, getContentSize: () => [1280, 800], setContentSize() {}, destroy() {}, loadURL: async () => {}, webContents: wc }; } });
  assert.equal(await b.live(), null); // ยังไม่ได้เปิด = ไม่มีจอ
  await b.run({ action: 'open', url: 'https://shop.example/', ms: 300 });
  await Promise.all([b.run({ action: 'click', selector: '#a', ms: 0, _agent: { id: 't1', name: 'หน้าสินค้า' } }), b.run({ action: 'click', selector: '#b', ms: 0, _agent: { id: 't2', name: 'ตะกร้า' } })]);
  assert.equal(overlap, false, 'two agents never run page code at the same moment');
  const l = await b.live(), by = Object.fromEntries(l.cursors.map(c => [c.id, c]));
  assert.match(l.image, /^data:image\/jpeg;base64,/); assert.deepEqual([l.w, l.h, l.url], [1280, 800, 'https://shop.example/']);
  assert.deepEqual([by.t1.x, by.t1.y, by.t1.name], [200, 230, 'หน้าสินค้า']); assert.deepEqual([by.t2.x, by.t2.y, by.t2.name], [900, 530, 'ตะกร้า']); assert.equal(by.main.name, 'Kyber');
  assert.ok(sent.some(e => e.type === 'mouseDown' && e.x === 900 && e.y === 530));
  b.close(); assert.equal(await b.live(), null);
});

test('browser tool safety: sensitive sites are never opened, attack payloads only go to localhost/LAN, terms are versioned', async () => {
  const { isSensitive, isLocal, attackKind, TERMS, createBrowser } = require('../browse');
  for (const h of ['www.rd.go.th', 'chula.ac.th', 'whitehouse.gov', 'online.kasikornbank.com', 'scb.co.th', 'www.paypal.com', 'city-hospital.com', 'army.mil']) assert.ok(isSensitive(h), h);
  for (const h of ['kyber.hypatir.dev', 'github.com', 'mybank.com', 'bankrate.com', 'animate.style', 'localhost']) assert.ok(!isSensitive(h), h);
  for (const h of ['localhost', '127.0.0.1', '192.168.1.20', '10.0.0.5', '172.20.1.1', 'app.localhost', '[::1]', 'myapp.test']) assert.ok(isLocal(h), h);
  for (const h of ['example.com', '172.32.0.1', '8.8.8.8', 'localhost.evil.com']) assert.ok(!isLocal(h), h);
  const bad = { "' OR 1=1--": 'SQL injection', "1 UNION SELECT password FROM users": 'SQL injection', '<img src=x onerror=alert(1)>': 'XSS', '%3Cscript%3Ealert(1)%3C%2Fscript%3E': 'XSS', '....//....//etc/passwd': 'path traversal', 'a && whoami': 'command injection', '{{7*7}}': 'template / expression injection', '${jndi:ldap://x/a}': 'template / expression injection', 'http://169.254.169.254/latest': 'SSRF', '{"$ne": null}': 'NoSQL injection' };
  for (const [v, k] of Object.entries(bad)) assert.equal(attackKind(v), k, v);
  for (const v of ['hello world', "it's a nice day or not", 'Cats & cat food', 'test@example.com', 'ราคา 1,200 บาท', 'SELECT is a SQL keyword', 'Rock & Roll | best']) assert.equal(attackKind(v), '', v);
  assert.match(TERMS.v, /^\d{4}-\d{2}-\d{2}$/); assert.deepEqual(TERMS.buttons, ['ยอมรับ', 'อ่านเงื่อนไขฉบับเต็ม', 'ไม่ยอมรับ']); assert.match(TERMS.detail, /พ\.ร\.บ\.คอมพิวเตอร์/);
  // ถูกปฏิเสธก่อนสร้างหน้าต่างเลย (ไม่ต้องมี Electron)
  const b = createBrowser({ BrowserWindow: function () { throw new Error('should not open a window'); } });
  assert.match((await b.run({ action: 'open', url: 'https://www.rd.go.th/' })).text, /does not open these sites/);
  assert.match((await b.run({ action: 'open', url: "https://example.com/item?id=1' OR '1'='1" })).text, /SQL injection test payload.*only sends attack payloads to localhost/s);
  const schema = AGENT_TOOLS.find(t => t.function.name === 'browser').function;
  assert.ok(schema.parameters.properties.action.enum.includes('console')); assert.ok(schema.parameters.properties.code); assert.match(schema.description, /console/);
});

test('team browser: every agent gets its own window and they load at the same time; at most 5 extra windows', async () => {
  const { createBrowsers, MAX_AGENT_WINDOWS } = require('../browse');
  const wins = []; let loading = 0, peak = 0;
  const BW = function (o) {
    const w = { part: o.webPreferences.partition, url: '', dead: false, isDestroyed: () => w.dead, getContentSize: () => [1280, 800], setContentSize() {}, destroy() { w.dead = true; },
      loadURL: async u => { loading++; peak = Math.max(peak, loading); await new Promise(r => setTimeout(r, 300)); loading--; w.url = u; } };
    w.webContents = { setAudioMuted() {}, setFrameRate() {}, setWindowOpenHandler() {}, on() {}, session: { setPermissionRequestHandler() {}, on() {}, webRequest: { onBeforeRequest() {}, onCompleted() {}, onErrorOccurred() {} } },
      getURL: () => w.url, sendInputEvent() {}, capturePage: async () => ({ getSize: () => ({ width: 1280 }), resize: () => ({ toJPEG: () => Buffer.from(w.url) }) }),
      executeJavaScript: async code => /iframe,script/.test(code) ? '' : { title: 'p', url: w.url, scrollY: 0, height: 800, viewport: [1280, 800], heads: [], elems: [] } };
    wins.push(w); return w;
  };
  const b = createBrowsers({ BrowserWindow: BW, partition: 'p' }), T = n => ({ id: 't' + n, name: 'Agent ' + n });
  assert.equal(await b.live(), null);
  await Promise.all([b.run({ action: 'open', url: 'https://a.example/', ms: 300 }), b.run({ action: 'open', url: 'https://b.example/', ms: 300, _agent: T(1) }), b.run({ action: 'open', url: 'https://c.example/', ms: 300, _agent: T(2) })]);
  assert.equal(peak, 3, 'three pages loaded at the same time');
  assert.deepEqual(wins.map(w => w.part).sort(), ['p-main', 'p-t1', 'p-t2'], 'one window and one cookie jar per agent');
  const l = await b.live();
  assert.deepEqual(l.screens.map(s => [s.id, s.name, s.url, s.cursors.map(c => c.id).join()]).sort(), [['main', 'Kyber', 'https://a.example/', 'main'], ['t1', 'Agent 1', 'https://b.example/', 't1'], ['t2', 'Agent 2', 'https://c.example/', 't2']]);
  assert.ok(l.image && l.id === l.screens[0].id, 'the top-level screen is the most recent one (thumbnail)');
  await b.run({ action: 'close', _agent: T(1) }); assert.equal((await b.live()).screens.length, 2, 'an agent closing its browser leaves the others open');
  for (let n = 3; n <= 8; n++) await b.run({ action: 'open', url: 'https://d.example/', ms: 300, _agent: T(n) });
  assert.equal(new Set(wins.map(w => w.part)).size, 1 + MAX_AGENT_WINDOWS, 'extra agents share the lead window');
  b.close(); assert.ok(wins.filter(w => w.url).every(w => w.dead)); assert.equal(await b.live(), null);
});

// ---------- /check: ตรวจงานก่อนส่ง โดยโมเดลอีกค่าย ----------
const { makeChecker, rulesText: sayRules } = require('../agenttools');
test('check: runs even when the tests passed, sends the faults back once, looks again, and replaces the ordinary reviewer', async () => {
  const edit = n => ({ calls: [['edit_file', { path: 'a.js', old_string: 'a' + n, new_string: 'b' + n }]] });
  const s = script([edit(1), { calls: [['bash', { command: 'npm test' }]] }, { text: 'Done, the total is 40' }, edit(2), { calls: [['bash', { command: 'npm test' }]] }, { text: 'Fixed' }]), asked = [];
  const review = Object.assign(async x => { asked.push(x); return asked.length === 1 ? { ok: false, faults: '1. a.js: the total is wrong', n: 1, rule: 'Every total includes VAT', usage: { prompt_tokens: 900, astra: { charge_thb: 0.12, week_pct: 0 } } } : { ok: true, faults: '', n: 0, rule: '' }; }, { check: 'Test Sol' });
  const r = await run(s, { callTool: async n => n === 'bash' ? 'exit code: 0\nok' : 'ok', review }), c = r.ev.filter(e => e.type === 'check');
  assert.equal(asked.length, 2); assert.equal(asked[0].final, 'Done, the total is 40'); assert.equal(asked[1].before, '1. a.js: the total is wrong'); assert.equal(s.seen.length, 6); assert.equal(r.stats.reviewed, undefined);
  assert.match(r.messages.find(m => /\[Kyber Harness · check\]/.test(m.content || '')).content, /\[Check by Test Sol\][\s\S]*the total is wrong[\s\S]*Correct every point/);
  assert.deepEqual(c.map(e => [e.st, e.n, e.again, e.rule, e.b]), [['run', undefined, undefined, undefined, undefined], ['ok', 1, undefined, 'Every total includes VAT', 0.12], ['run', undefined, 1, undefined, undefined], ['ok', 0, 1, undefined, undefined]]);
  assert.ok(r.ev.some(e => e.type === 'usage' && e.agent?.role === 'checker'), 'its use is counted with the job');
});
test('check: stops after the second look, is not run again when nothing was changed, and a broken check never stops the work', async () => {
  const edit = { calls: [['edit_file', { path: 'a.js', old_string: 'a', new_string: 'b' }]] }, bad = () => ({ ok: false, faults: '1. a.js: wrong', n: 1, rule: '' });
  let n = 0; const r = await run(script([edit, { text: 'A' }, edit, { text: 'B' }, { text: 'never' }]), { callTool: async () => 'ok', verifyGate: false, review: Object.assign(async () => { n++; return bad(); }, { check: 'X' }) }); assert.equal(n, 2); assert.equal(r.messages.at(-1).content, 'B');
  n = 0; const s2 = script([edit, { text: 'A' }, { text: 'The point is wrong because a is right' }]); await run(s2, { callTool: async () => 'ok', verifyGate: false, review: Object.assign(async () => { n++; return bad(); }, { check: 'X' }) }); assert.equal(n, 1); assert.equal(s2.seen.length, 3);
  const r3 = await run(script([edit, { text: 'A' }]), { callTool: async () => 'ok', verifyGate: false, review: Object.assign(async () => { throw new Error('down'); }, { check: 'X' }) }); assert.deepEqual(r3.ev.filter(e => e.type === 'check').map(e => e.st), ['run', 'bad']);
  n = 0; const r4 = await run(script([{ text: 'Only talk' }]), { callTool: async () => 'ok', review: Object.assign(async () => { n++; return bad(); }, { check: 'X' }) }); assert.equal(n, 0); assert.equal(r4.ev.some(e => e.type === 'check'), false);
});
test('check: the checker reads the request, every changed file (not only code), files a script made, and the saved rules', async () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'notes.md'), 'price 100\n'); const since = Date.now() - 50 /* เวลาของไฟล์ช้ากว่านาฬิกาได้หลายมิลลิวินาที */, ws = new Workspace(d); ws.step = 1; ws.runFrom = 1;
  await ws.call('read_file', { path: 'notes.md' }); await ws.call('edit_file', { path: 'notes.md', old_string: 'price 100', new_string: 'price 170' }); fs.writeFileSync(path.join(d, 'sum.csv'), 'item,price\nA,170\n'); fs.writeFileSync(path.join(d, 'bill.pdf'), '%PDF'); fs.mkdirSync(path.join(d, 'node_modules')); fs.writeFileSync(path.join(d, 'node_modules', 'x.js'), 'secret');
  let sent; const reply = t => async body => { sent = body; return { ok: true, json: async () => ({ choices: [{ message: { content: t } }], usage: { prompt_tokens: 5 } }) }; }, mk = (t, o = {}) => makeChecker({ ws, post: reply(t), model: 'sol', name: 'Sol', task: 'Raise the price to 107', rules: ['Every price includes VAT'], since, read: async () => 'Bill 170', ...o });
  const v = await mk('FIX\n1. notes.md: 170 -> 107\nRULE: Work prices out again before writing them')({ final: 'Price is 170' }), q = sent.messages[1].content;
  assert.deepEqual([v.ok, v.n, v.rule, v.usage.prompt_tokens], [false, 1, 'Work prices out again before writing them', 5]); assert.equal(sent.stream, false); assert.match(sent.messages[0].content, /last check on finished work/);
  for (const re of [/Raise the price to 107/, /=== notes\.md\n[\s\S]*- price 100\n\+ price 170/, /=== sum\.csv\nitem,price/, /=== bill\.pdf\nBill 170/, /Price is 170/, /- Every price includes VAT/]) assert.match(q, re); assert.doesNotMatch(q, /secret/);
  assert.equal((await mk('OK')({ before: '1. x' })).ok, true); assert.match(sent.messages[1].content, /second look[\s\S]*1\. x/);
  assert.equal(await mk('I am not sure')({}), null); assert.equal(await makeChecker({ ws, post: async () => ({ ok: false }), model: 'm' })({}), null); assert.equal(await makeChecker({ ws, post: () => new Promise(() => {}), model: 'm', ms: 20 })({}), null);
  const e = tmp(), w2 = new Workspace(e); w2.step = 1; w2.runFrom = 1; assert.equal(await makeChecker({ ws: w2, post: reply('OK'), model: 'm' })({ final: 'x' }), undefined); assert.equal(sayRules([]), '');
});
