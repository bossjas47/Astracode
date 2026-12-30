// โปรแกรมตัวจริงของค่าย (claude, codex) ผ่านระบบบัญชีของแอป คู่กับโมเดลจำลองในเครื่อง: ไม่มีบัญชีจริง ไม่เรียกโมเดลจริง · ข้ามเมื่อไม่ได้ติดตั้ง
// ดูว่ารูปแบบที่โปรแกรมพิมพ์ยังตรงกับที่ cliruns.js อ่าน โดยเฉพาะบน Windows (กล่องทรายของ Codex, ไฟล์ .cmd, Git Bash)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { createAccounts, find, places } = require('../../accounts'), { createCliRuns } = require('../../cliruns'), WIN = process.platform === 'win32';
const read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n').trim() : null;

/** Messages API จำลอง: สั่งเครื่องมือตามลำดับ แล้วตอบ */
const claudeModel = (acts, limitAfter) => (q, r, b) => {
  if (!/\/v1\/messages(\?|$)/.test(q.url)) { r.writeHead(404); return r.end('{}'); } const j = JSON.parse(b), ran = j.messages.flatMap(m => Array.isArray(m.content) ? m.content : []).filter(c => c.type === 'tool_result').length;
  if (limitAfter != null && ran >= limitAfter) { r.writeHead(429, { 'content-type': 'application/json', 'x-should-retry': 'false' }); return r.end('{"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your account\'s rate limit."}}'); }
  const step = (j.tools || []).length ? acts[ran] : null, id = 'x' + Math.random().toString(36).slice(2), block = step ? { type: 'tool_use', id: 'toolu_' + id, name: step[0], input: {} } : { type: 'text', text: '' }, delta = step ? { type: 'input_json_delta', partial_json: JSON.stringify(step[1]) } : { type: 'text_delta', text: 'Done.\n\nSummary: made two files.' };
  r.writeHead(200, { 'content-type': 'text/event-stream' }); for (const [e, d] of [['message_start', { message: { id: 'msg_' + id, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 2 } } }], ['content_block_start', { index: 0, content_block: block }], ['content_block_delta', { index: 0, delta }], ['content_block_stop', { index: 0 }], ['message_delta', { delta: { stop_reason: step ? 'tool_use' : 'end_turn' }, usage: { output_tokens: 20 } }], ['message_stop', {}]]) r.write(`event: ${e}\ndata: ${JSON.stringify({ type: e, ...d })}\n\n`); r.end();
};
/** Responses API จำลอง: Codex รุ่นนี้สั่งงานด้วย JavaScript ที่เรียก tools.* */
const codexModel = (js, limitAfter) => (q, r, b) => {
  if (!/responses/.test(q.url)) { r.writeHead(404); return r.end('{}'); } const j = JSON.parse(b), outs = (j.input || []).filter(x => /custom_tool_call_output/.test(x.type)).length, now = Math.floor(Date.now() / 1e3), full = limitAfter != null && outs >= limitAfter, got = (j.input || []).filter(x => /custom_tool_call_output/.test(x.type)).at(-1), id = Math.random().toString(36).slice(2);
  const lim = { 'x-codex-primary-used-percent': full ? '100' : '82', 'x-codex-primary-window-minutes': '300', 'x-codex-primary-reset-at': String(now + 8040), 'x-codex-secondary-used-percent': '41', 'x-codex-secondary-window-minutes': '10080', 'x-codex-secondary-reset-at': String(now + 4e5) };
  if (got) console.log('codex tool said:', JSON.stringify(got.output).slice(0, 700)); if (full) { r.writeHead(429, { 'content-type': 'application/json', ...lim }); return r.end(JSON.stringify({ error: { type: 'usage_limit_reached', message: 'The usage limit has been reached', plan_type: 'plus', resets_at: now + 8040 } })); }
  const item = js[outs] ? { type: 'custom_tool_call', id: 'ct' + id, call_id: 'cc' + id, name: 'exec', namespace: 'functions', input: js[outs], status: 'completed' } : { type: 'message', id: 'm' + id, role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: 'Done.\n\nSummary: made two files.' }] };
  r.writeHead(200, { 'content-type': 'text/event-stream', ...lim }); for (const o of [{ type: 'response.created', response: { id: 'r' + id } }, { type: 'response.output_item.done', output_index: 0, item }, { type: 'response.completed', response: { id: 'r' + id, usage: { input_tokens: 100, output_tokens: 20, total_tokens: 120 } } }]) r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`); r.end();
};
async function world(t, prog, model) {
  const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kyber real '))); t.after(async () => { A.stop(); for (let i = 0; ; i++) try { return fs.rmSync(d, { recursive: true, force: true }); } catch (e) { if (i > 40) throw e; await new Promise(ok => setTimeout(ok, 200)); } }); // ชื่อโฟลเดอร์มีช่องว่างโดยตั้งใจ
  const srv = http.createServer((q, r) => { let b = ''; q.on('data', c => { b += c; }); q.on('end', () => model(q, r, b)); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); t.after(() => { srv.closeAllConnections(); srv.close(); }); const url = 'http://127.0.0.1:' + srv.address().port, job = path.join(d, 'my job'); fs.mkdirSync(job); let list = [];
  const env = { ...process.env, NO_PROXY: '127.0.0.1,localhost', ANTHROPIC_API_KEY: 'must-not-pass', OPENAI_API_KEY: 'must-not-pass' }; for (const k of ['NODE_TEST_CONTEXT', 'NODE_OPTIONS']) delete env[k];
  const A = createAccounts({ dir: path.join(d, 'accounts'), load: () => list, save: l => { list = l; }, openPath() {}, report: e => console.error(e), changed() {}, home: path.join(d, 'home'), env }), a = A.add(prog, 'Work'), real = A.envOf;
  if (prog === 'codex') { const f = path.join(A.homeOf(a), 'config.toml'); fs.writeFileSync(f, `model_provider = "p"\nmodel = "gpt-6.2-sol"\n${fs.readFileSync(f, 'utf8')}\n[model_providers.p]\nname = "p"\nbase_url = "${url}/v1"\nwire_api = "responses"\n`); }
  A.envOf = q => { const e = real(q); assert.deepEqual(Object.keys(e).filter(k => /^(ANTHROPIC|OPENAI)_/.test(k)), []); return prog === 'claude' ? { ...e, ANTHROPIC_BASE_URL: url, ANTHROPIC_AUTH_TOKEN: 'x', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' } : e; };
  const asks = [], R = createCliRuns({ accounts: A, agents: new Map(), tmp: () => d, report: e => console.error(e), approve: async (ag, q) => { asks.push(`${q.kind}${q.danger ? '!' : ''}${q.outside ? ' outside' : ''}`); return !q.danger && !q.outside; } });
  return { d, job, A, a, asks, go: o => R.run({ sid: 'dex1', acct: a.id, text: 'Make made.txt and new.txt · ทดสอบ "100%"', cwd: job, copy: true, tools: 'all', ...o }) };
}
const has = p => !!find([p], places()), OUT = path.join(os.tmpdir(), 'kyber-outside.txt'), step = (o, msg) => { console.log(msg, JSON.stringify(o)); return o; };

test('Claude Code itself: command, file, question before a push and before a file outside, answer', { skip: !has('claude'), timeout: 120e3 }, async t => {
  const x = await world(t, 'claude', (q, r, b) => model(q, r, b)), model = claudeModel([['Bash', { command: 'echo hello > made.txt', description: 'make' }], ['Write', { file_path: path.join(x.job, 'new.txt'), content: 'hi\n' }], ['Write', { file_path: OUT, content: 'no' }], ['Bash', { command: 'git push origin main', description: 'push' }]]), o = step(await x.go({ model: 'sonnet' }), 'claude');
  assert.deepEqual([o.ok, o.final, o.files], [true, 'Done.\n\nSummary: made two files.', ['new.txt']]); assert.equal(read(path.join(x.job, 'made.txt')), 'hello'); assert.equal(read(path.join(x.job, 'new.txt')), 'hi'); assert.ok(x.asks.includes('edit outside') && x.asks.includes('bash!'), x.asks.join()); assert.equal(fs.existsSync(OUT), false); assert.deepEqual(fs.readdirSync(x.d).filter(f => f.startsWith('cc-')), []);
});
test('Claude Code itself: files only, and a full limit in the middle', { skip: !has('claude'), timeout: 120e3 }, async t => {
  const x = await world(t, 'claude', (q, r, b) => model(q, r, b)), model = claudeModel([['Write', { file_path: path.join(x.job, 'new.txt'), content: 'hi\n' }]], 1), o = step(await x.go({ tools: 'files' }), 'claude full'); assert.equal(o.ok, false); assert.ok(o.limit); assert.equal(read(path.join(x.job, 'new.txt')), 'hi'); assert.equal(x.A.list()[0].st, 'in'); assert.ok(x.A.list()[0].rest);
});
// เครื่องมือรันคำสั่งชื่อไม่เหมือนกันในแต่ละระบบ: โมเดลจริงเห็นรายชื่อ ตัวจำลองจึงลองทั้งสองชื่อ
const sh = c => `const c = ${JSON.stringify(c)}; text(Object.keys(tools).join(' ')); const r = tools.exec_command ? await tools.exec_command({cmd: c}) : await tools.shell_command({command: c}); text(r);`;
const make = f => WIN ? `Set-Content -Path ${f} -Value hello` : `echo hello > ${f}`;
test('Codex itself: command and file inside its sandbox, limits after the job', { skip: !has('codex'), timeout: 180e3 }, async t => {
  const x = await world(t, 'codex', codexModel([sh(make('made.txt')), 'const r = await tools.apply_patch("*** Begin Patch\\n*** Add File: new.txt\\n+hi\\n*** End Patch\\n"); text(r);', sh(make(WIN ? '"' + OUT + '"' : OUT.replace(os.tmpdir(), '/usr/local')))])), o = step(await x.go({}), 'codex');
  assert.deepEqual([o.ok, o.final], [true, 'Done.\n\nSummary: made two files.']); assert.equal(read(path.join(x.job, 'new.txt')), 'hi'); assert.equal(read(path.join(x.job, 'made.txt')), 'hello'); assert.ok(o.files.includes('new.txt')); assert.deepEqual(x.A.list()[0].lim.map(l => [l.k, l.used]), [['5h', 82], ['week', 41]]); console.log('outside file written:', fs.existsSync(OUT), fs.existsSync('/usr/local/kyber-outside.txt'));
});
test('Codex itself: files only, and a full limit in the middle with its reset time', { skip: !has('codex'), timeout: 180e3 }, async t => {
  const x = await world(t, 'codex', codexModel(['const r = await tools.apply_patch("*** Begin Patch\\n*** Add File: new.txt\\n+hi\\n*** End Patch\\n"); text(r);'], 1)), o = step(await x.go({ tools: 'files' }), 'codex full'); assert.equal(o.ok, false); assert.equal(o.limit.k, '5h'); assert.ok(Math.abs(o.limit.until - Date.now() - 8040e3) < 60e3); assert.equal(read(path.join(x.job, 'new.txt')), 'hi');
});
test('status and limits of an account that is not signed in: an answer, not a hang', { skip: !has('codex'), timeout: 60e3 }, async t => { const x = await world(t, 'codex', (q, r) => { r.writeHead(500); r.end(); }); const v = await x.A.check(x.a.id); console.log('codex status', JSON.stringify(v)); assert.ok(['in', 'out', 'unknown'].includes(v.st)); });
