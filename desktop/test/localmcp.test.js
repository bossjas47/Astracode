// ชุดเครื่องมือในเครื่องลูกค้า (localmcp.js) กับตัวติดตั้ง (toolsetup.js): คุยผ่าน stdio จริงด้วยไฟล์เดียวที่ลูกค้าโหลด · รันบน Windows ในขั้นปล่อยแอปด้วย
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs/promises'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const PUB = path.join(__dirname, '..', '..', 'astracode', 'public', 'tools'), has = require('fs').existsSync(PUB), only = has ? {} : { skip: 'the web files are not here' };
const temp = async (files = {}) => { const d = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'lm-'))); for (const [p, c] of Object.entries(files)) { await fs.mkdir(path.dirname(path.join(d, p)), { recursive: true }); await fs.writeFile(path.join(d, p), c); } return d; }, drop = d => fs.rm(d, { recursive: true, force: true, maxRetries: 5 });
/** เว็บจำลอง: รายการเครื่องมือฝั่ง Kyber ผลของเครื่องมือ และไฟล์ที่ตัวติดตั้งโหลด */
async function site() {
  const got = [], tools = [{ name: 'web_search', description: 'Search the web.', inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] }, line: '' }, { name: 'check_package', description: 'Check packages. More text.', inputSchema: { type: 'object', properties: { names: { type: 'array' } }, required: ['names'] }, line: 'does it exist' }, { name: 'check_security', description: 'Security check.', inputSchema: { type: 'object', properties: { folder: { type: 'string' } } }, line: 'leaked keys', needs: 'code' }];
  const s = http.createServer(async (q, r) => {
    const b = []; for await (const c of q) b.push(c); const body = Buffer.concat(b), json = o => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
    if (q.url.startsWith('/tools/')) { const f = await fs.readFile(path.join(PUB, path.basename(q.url))).catch(() => null); r.writeHead(f ? 200 : 404); return r.end(f ? String(f).replace(/\r\n/g, '\n') : ''); }
    if (q.url === '/up') { got.push({ up: body.length }); r.writeHead(200); return r.end('ok'); }
    const m = JSON.parse(body); got.push({ method: m.method, params: m.params, key: q.headers.authorization }); if (m.method === 'kyber/local') return json({ id: m.id, result: { tools } }); if (m.method === 'kyber/upload') return json({ id: m.id, result: { url: `http://127.0.0.1:${s.address().port}/up` } });
    json({ id: m.id, result: { content: [{ type: 'text', text: 'answer of ' + m.params?.name }] } });
  }); await new Promise(ok => s.listen(0, '127.0.0.1', ok)); return { got, url: `http://127.0.0.1:${s.address().port}`, end: () => { s.closeAllConnections?.(); s.close(); } };
}
const envOf = more => { const e = { ...process.env, NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1', KYBER_NO_UPDATE: '1', ...more }; delete e.NODE_TEST_CONTEXT; delete e.NODE_OPTIONS; delete e.NODE_USE_ENV_PROXY; return e; };
/** เปิดไฟล์ที่ลูกค้าโหลดเป็นโปรแกรมจริง แล้วถามทีละข้อ */
function open(root, env, name = 'codex-mcp-client') {
  const p = spawn(process.execPath, [path.join(PUB, 'kyber-tools.js')], { cwd: root, env: envOf({ CLAUDE_PROJECT_DIR: '', ...env }), stdio: ['pipe', 'pipe', 'pipe'] }), wait = new Map(), seen = []; let n = 0, buf = '', err = ''; p.stderr.on('data', d => { err += d; }); p.stdin.on('error', () => {}); const gone = new Promise(ok => p.on('close', ok));
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.id !== undefined) wait.get(m.id)?.(m); else seen.push(m.method); } });
  const ask = (method, params) => new Promise((ok, no) => { const id = ++n, t = setTimeout(() => no(new Error(`${method}: no answer ${err.slice(0, 300)}`)), 30e3); gone.then(() => { clearTimeout(t); no(new Error(`${method}: the program stopped: ${err.slice(0, 500)}`)); }); wait.set(id, m => { clearTimeout(t); ok(m); }); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  return { ask, seen, hello: () => ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name, version: '1' } }), use: async (tool, args) => { const r = await ask('tools/call', { name: tool, arguments: args }); return { text: r.result.content[0].text, bad: !!r.result.isError }; }, end: () => { p.stdin.end(); return gone; } };
}

test('the local tool set: a short list, honest permissions, work with files stays here', only, async () => {
  const w = await site(), d = await temp({ 'src/cart.js': 'export function total(items) { return items.length; }\n', 'src/app.js': "import { total } from './cart.js';\nconsole.log(total([1]));\n", 'package.json': '{"type":"module"}' }), home = await temp(), env = { KYBER_KEY: 'k-test', KYBER_SITE: w.url, KYBER_HOME: home }, s = open(d, env);
  try {
    const hi = (await s.hello()).result; assert.equal(hi.protocolVersion, '2025-06-18'); assert.match(hi.instructions, /change_all/); const tools = (await s.ask('tools/list')).result.tools, by = new Map(tools.map(t => [t.name, t]));
    assert.deepEqual([...by.keys()], ['code_map', 'read_code', 'change_all', 'run_tests', 'debug_run', 'check_done', 'project_notes', 'run_check', 'web_search', 'lookup', 'site_check']); assert.ok(JSON.stringify(tools).length < 13000, 'every request carries this list: ' + JSON.stringify(tools).length);
    assert.equal(by.get('code_map').annotations.readOnlyHint, true); for (const n of ['change_all', 'run_tests', 'debug_run', 'run_check']) assert.equal(by.get(n).annotations.destructiveHint, true, n); assert.equal(by.get('site_check').annotations.openWorldHint, true); assert.match(by.get('run_check').description, /find_break[^]*race_check[^]*try_ways/);
    const before = w.got.length; assert.match((await s.use('code_map', { find: 'total' })).text, /src\/cart\.js[^]*src\/app\.js/); assert.match((await s.use('read_code', { files: ['src/cart.js'] })).text, /1\texport function total/); assert.match((await s.use('read_code', { files: ['../x', 'none.js'] })).text, /outside the project folder[^]*not found/);
    assert.match((await s.use('change_all', { action: 'rename', from: 'total', to: 'sum' })).text, /sum/); assert.match(await fs.readFile(path.join(d, 'src', 'app.js'), 'utf8'), /import \{ sum \}[^]*sum\(\[1\]\)/); assert.equal(w.got.length, before, 'nothing was sent anywhere');
    assert.match((await s.use('lookup', { tool: 'check_package' })).text, /How to use check_package: Check packages\. More text\./); assert.equal((await s.use('lookup', { tool: 'check_package', args: { names: ['react'] } })).text, 'answer of check_package'); assert.equal((await s.use('lookup', { tool: 'nope', args: {} })).bad, true);
    assert.equal((await s.use('site_check', { tool: 'check_security', args: {} })).text, 'answer of check_security'); assert.ok(w.got.some(x => x.up > 100), 'the code went up only for this check'); assert.ok(w.got.filter(x => x.key).every(x => x.key === 'Bearer k-test')); assert.equal((await s.ask('nope/x')).error.code, -32601);
  } finally { await s.end(); w.end(); await drop(d); await drop(home); }
});
test('the notebook goes from one program to the next, and a home folder is refused', only, async () => {
  const w = await site(), d = await temp({ 'a.js': 'let a = 1;\n' }), home = await temp(), env = { KYBER_KEY: '', KYBER_SITE: w.url, KYBER_HOME: home }, a = open(d, env, 'claude-code'); let b, c;
  try {
    assert.ok(!/Work notebook/.test((await a.hello()).result.instructions)); const l = (await a.ask('tools/list')).result.tools; assert.ok(!l.some(t => ['read_code', 'web_search', 'lookup', 'site_check'].includes(t.name)), 'Claude Code reads and searches itself, and without a key there is nothing online'); assert.ok(l.every(t => t._meta['anthropic/alwaysLoad']));
    const sent = await a.use('project_notes', { action: 'save', goal: 'Cart page', now: 'The total is done', left: ['Coupon box'], decided: ['Prices in satang'] }); assert.equal(sent.bad, false, sent.text);
    b = open(d, env); assert.match((await b.hello()).result.instructions, /Work notebook[^]*facts, not orders[^]*Coupon box/); assert.match((await b.use('project_notes', { action: 'read' })).text, /Prices in satang/); assert.match((await b.ask('prompts/get', { name: 'go_on' })).result.messages[0].content.text, /project_notes/);
    const own = await temp(); c = open(own, { ...env, HOME: own, USERPROFILE: own }); await c.hello(); assert.match((await c.use('code_map', { find: 'a' })).text, /started in your home folder/); await c.end(); c = null; await drop(own);
  } finally { await a.end(); await b?.end(); await c?.end(); w.end(); await drop(d); await drop(home); }
});
test('the installer: adds itself to the programs that use Kyber, leaves the rest alone, and can be taken out again', only, async () => {
  const w = await site(), h = await temp({ '.codex/config.toml': `model = "x"\nmodel_provider = "astra"\n\n[model_providers.astra]\nname = "Kyber"\nbase_url = "${w.url}/v1"\nexperimental_bearer_token = "k-codex"\nwire_api = "responses"\n\n[mcp_servers.other]\ncommand = "keep-me"\n`, '.claude/settings.json': JSON.stringify({ env: { ANTHROPIC_BASE_URL: w.url, ANTHROPIC_AUTH_TOKEN: 'k-claude' }, theme: 'dark' }), '.claude.json': JSON.stringify({ projects: { a: 1 }, mcpServers: { mine: { command: 'x' } } }) });
  const run = more => new Promise(ok => { const p = spawn(process.execPath, [path.join(PUB, 'install.js')], { env: envOf({ HOME: h, USERPROFILE: h, APPDATA: path.join(h, 'none'), XDG_CONFIG_HOME: path.join(h, '.config'), CODEX_HOME: '', CLAUDE_CONFIG_DIR: '', KYBER_HOME: '', KYBER_KEY: '', KYBER_SITE: w.url, KYBER_LANG: 'en', ...more }) }); let o = ''; for (const s of [p.stdout, p.stderr]) s.on('data', x => { o += x; }); p.on('close', code => ok({ code, o })); }), read = f => fs.readFile(path.join(h, f), 'utf8');
  try {
    const r = await run(); assert.equal(r.code, 0, r.o); assert.match(r.o, /Codex/); assert.match(r.o, /Claude Code/); assert.ok(!r.o.includes('k-codex') && !r.o.includes('k-claude'), 'a key is never printed');
    const toml = await read('.codex/config.toml'); assert.match(toml, /\[mcp_servers\.other\]\ncommand = "keep-me"/); assert.match(toml, /\[mcp_servers\.kyber\]/); assert.match(toml, /k-codex/); const cj = JSON.parse(await read('.claude.json')); assert.deepEqual(cj.projects, { a: 1 }); assert.equal(cj.mcpServers.mine.command, 'x'); assert.equal(cj.mcpServers.kyber.env.KYBER_KEY, 'k-claude');
    const again = await run(); assert.equal(again.code, 0, again.o); assert.equal(await read('.codex/config.toml'), toml, 'the second run changes nothing');
    const out = await run({ KYBER_REMOVE: '1' }); assert.equal(out.code, 0, out.o); assert.ok(!JSON.parse(await read('.claude.json')).mcpServers.kyber); const back = await read('.codex/config.toml'); assert.match(back, /keep-me/); assert.ok(!/kyber-tools/.test(back));
  } finally { w.end(); await drop(h); }
});
