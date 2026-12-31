// ชุดเครื่องมือของ Kyber สำหรับ Claude Code, Codex, OpenCode: เซิร์ฟเวอร์ MCP ที่รันในเครื่องลูกค้า (stdio) · ไม่มี dependency ใช้แค่ Node 18 ขึ้นไป
// งานกับไฟล์ (ผังโค้ด แก้ทั้งโปรเจกต์ เทสต์ ดูค่าจริง สมุดงาน …) ทำในเครื่อง ไม่ส่งไฟล์ออก · งานที่ต้องใช้เว็บหรือเบราว์เซอร์ของเราเรียก /v1/mcp ด้วย key เดิม ส่งเฉพาะไฟล์ที่ต้องใช้
// รวมเป็นไฟล์เดียวที่ astracode/public/tools/kyber-tools.js ด้วย "node test/shared.test.js write" · ตัวติดตั้ง: public/tools/install.js
// เครื่องมือที่ใช้บ่อยมีนิยามเต็ม ที่เหลืออยู่ใต้ lookup / site_check / run_check บรรทัดละตัว: ทุกคำขอของโมเดลส่งนิยามพวกนี้ซ้ำ ยาวเท่าไรลูกค้าจ่ายเท่านั้น
const fs = require('fs/promises'), path = require('path'), os = require('os'), crypto = require('crypto');
const W = require('./worktools'), D = require('./deeptools'), kit = require('./codekit'), work = require('./workkit');
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'], HOME = () => process.env.KYBER_HOME || path.join(os.homedir(), '.kyber');
const SKIP = /^(?:node_modules|dist|build|out|target|vendor|venv|__pycache__|coverage|bower_components)$/i, fwd = p => p.split(path.sep).join('/');
const S = description => ({ type: 'string', description }), obj = (properties, required = []) => ({ type: 'object', properties, ...(required.length && { required }) }), def = (name, description, inputSchema) => ({ name, description, inputSchema });

const CORE = {
  code_map: kit.MAP_TOOL.function,
  read_code: { description: 'Read several files in one call, with line numbers. A file you already read comes back as only the lines that changed since.', parameters: obj({ files: { type: 'array', items: { type: 'string' }, description: 'Up to 12, e.g. ["src/cart.js", "src/app.js:40-120"]' }, full: { type: 'boolean', description: 'Send everything again' } }, ['files']) },
  change_all: { description: 'Change the whole project in one call. rename: a function, variable, class or .css-class everywhere it is used, following the imports; other things that only share the name are left alone and listed, so call it first instead of searching and editing by hand. move: a file or folder, and fix every import and link. replace: text in all files that fit glob. The answer lists what was changed and what is left.', parameters: obj({ action: { type: 'string', enum: ['rename', 'move', 'replace'] }, from: S('Name, path or text now'), to: S('New name, path or text'), path: S('rename: the file that defines it, when several do'), glob: S('replace: only these files, e.g. "src/**/*.js"'), regex: { type: 'boolean', description: 'replace: from is a regular expression ($1 works in to)' } }, ['action', 'from', 'to']) },
  run_tests: { description: 'Run only the tests that belong to what you changed (found through the imports) and get only the failures your change caused; older failures are named separately. Use it for every test run, all=true for the whole suite: it waits for the end and answers once, so there is no log to look into and nothing to wait for.', parameters: obj({ files: { type: 'array', items: { type: 'string' }, description: 'Changed files or test files. Default: everything not committed yet' }, all: { type: 'boolean', description: 'Run every test' }, timeout_s: { type: 'number', description: 'Default 240' } }) },
  debug_run: work.WORK_TOOLS.debug_run, check_done: work.WORK_TOOLS.check_done, project_notes: work.WORK_TOOLS.project_notes,
};
const REQ = { type: 'array', items: { type: 'object' }, description: 'In order, up to 25: {"method":"POST","path":"/api/todos","headers":{},"body":{},"expect":{"status":201,"json":{"title":"milk"}},"keep":{"id":"data.id"}}. {{id}} uses a kept value' };
const LOCAL_MORE = {
  try_api: { line: 'start the server of this project, call its API, check every answer, also try empty and wrong input; save keeps it as a test file', description: 'Start the server of this project, call its API and stop it again. Requests really run, so they write to the database the server is set up with.', parameters: obj({ requests: REQ, start: S('Command that starts the server; it gets the port in PORT. Found by itself when left out'), url: S('Use a server that already runs here'), port: { type: 'number', description: 'Only when the server cannot take PORT' }, save: S('File for the test, e.g. "tests/api.test.mjs"') }, ['requests']) },
  find_break: { ...work.WORK_TOOLS.find_break, line: 'find the commit that broke something: runs a command that fails now on older versions, in a separate copy' },
  race_check: { ...work.WORK_TOOLS.race_check, line: 'send the same request many times at the same moment: finds double payments, double bookings, stock below zero' },
  try_ways: { ...work.WORK_TOOLS.try_ways, line: 'try 2 to 4 different fixes at once and keep the one that passes; only when the user asked for several ways' },
  test_gaps: { ...work.WORK_TOOLS.test_gaps, line: 'find the code no test reaches; after writing tests, break the code on purpose in a copy and see which mistakes they miss' },
  upgrade_packages: { ...work.WORK_TOOLS.upgrade_packages, line: 'upgrade packages one at a time in a copy, run the tests after each, roll back the one that breaks and say why' },
  setup_project: { ...work.WORK_TOOLS.setup_project, line: 'call it with no args to make a downloaded project run: right Node or Python version, packages, .env, database, then start it and open the page' },
  remove_unused: { ...work.WORK_TOOLS.remove_unused, line: 'files, functions, imports and packages nobody uses: no args = report, remove: ["files","names","packages"] = take them out batch by batch with tests and put back what breaks; undo only brings back an earlier run' },
  reach_goal: { ...work.WORK_TOOLS.reach_goal, line: 'improve until a number is reached (load time, build time, size, score): measures, keeps the best round, puts back the others, stops at the number of rounds the user allows' },
  same_results: { ...work.WORK_TOOLS.same_results, line: 'move code to another language or framework: records what the old program answers, then compares the new one case by case until it is the same' },
  recipes: { ...work.WORK_TOOLS.recipes, line: 'ways that worked before in the work of this user: find with the error text, save after a hard problem is solved and the check passes' },
  webhook_box: { ...work.HOST_TOOLS.webhook_box, line: 'a real address that receives webhooks (LINE, Stripe, Omise, GitHub), shows them and sends them again to the server on this computer, signature included' },
  api_docs: { ...work.HOST_TOOLS.api_docs, line: 'write docs/API.md and openapi.json from the code and the real answers of the server; instead of writing API documentation by hand' },
};
const defOf = t => { const f = t.function || t; return { description: f.description, parameters: f.parameters || f.inputSchema, line: t.line }; };
const sigOf = (name, p) => { const need = new Set(p?.required || []); return `${name}(${Object.entries(p?.properties || {}).map(([k, v]) => k + (need.has(k) ? '' : '?') + (need.has(k) && v?.enum ? `: ${v.enum.join('|')}` : '')).join(', ')})`; };
const usage = (name, t) => `How to use ${name}: ${t.description}\nargs: ${JSON.stringify(t.parameters?.properties || {})}${t.parameters?.required?.length ? `\nrequired: ${t.parameters.required.join(', ')}` : ''}`;

/** โฟลเดอร์งานแบบเบา: มีเท่าที่ worktools กับ deeptools ใช้ · signal แยกตามคำขอ (of) */
class Folder {
  constructor(root, kyber) { this.root = this.cwd = root; this.kyber = kyber; this.seen = new Map(); this.hist = []; this.kept = { files: null }; }
  get kitFiles() { return this.kept.files; } set kitFiles(v) { this.kept.files = v; }
  of(signal) { const w = Object.create(this); w.signal = signal; return w; }
  abs(p) { return path.resolve(this.root, String(p ?? '.')); }
  inside(p) { const r = path.relative(this.root, p); return !r || (!r.startsWith('..') && !path.isAbsolute(r)); }
  rel(p) { return fwd(path.relative(this.root, p)) || '.'; }
  async mtime(f) { return fs.stat(f).then(s => s.mtimeMs, () => null); }
  /** worktools กับ apitools เขียนไฟล์ผ่านตรงนี้ (แอปคอมใช้ของ Workspace ซึ่งขออนุญาตก่อน) */
  async call(name, a) { const f = this.abs(a.path); if (name !== 'write_file' || !this.inside(f)) return 'Error: path must be inside the project folder'; await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f, a.content); return 'ok'; }
  async keep() { /* ของเดิมอยู่ใน git ของลูกค้า และโปรแกรมที่เรียกมีปุ่มย้อนของมันเอง */ }
  async walk(dir, fn, depth = 0) {
    if (depth > 25) return; const items = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const it of items) { const a = path.join(dir, it.name); if (it.isDirectory()) { if (!SKIP.test(it.name) && !it.name.startsWith('.')) { if (await fn(a, true) === false || await this.walk(a, fn, depth + 1) === false) return false; } } else if (it.isFile() && await fn(a, false) === false) return false; }
  }
  async syntax(f) {
    const t = await fs.readFile(f, 'utf8').catch(() => ''), bad = m => `[syntax error] ${this.rel(f)}\n${String(m).trim().split('\n').filter(l => !/^\s+at |^Node\.js v/.test(l)).slice(0, 10).join('\n').slice(0, 1500)}`;
    if (/\.json$/i.test(f)) { try { JSON.parse(t.replace(/^\uFEFF/, '')); return ''; } catch (e) { return /(?:^|[\\/])(?:tsconfig|jsconfig|devcontainer)[^\\/]*$/.test(f) ? '' : bad(e.message); } }
    if (/\.[cm]?js$/i.test(f) && !/<\/?[A-Za-z][\w.]*(?:\s[^<>]*)?\/?>/.test(t)) { const r = await W.run('node', ['--check', f], { cwd: this.root, timeout: 15e3 }); return r.code ? bad(r.out) : ''; } return '';
  }
}

async function readCode(ws, a) {
  const l = (Array.isArray(a.files) ? a.files : [a.files]).filter(x => typeof x === 'string' && x).slice(0, 12), out = []; if (!l.length) return 'Error: give files, for example ["src/app.js"]'; let room = 90000;
  for (const x of l) {
    const m = /^(.*?)(?::(\d+)(?:-(\d+))?)?$/.exec(x), f = ws.abs(m[1]), rel = ws.rel(f); if (!ws.inside(f)) { out.push(`${x}: outside the project folder`); continue; }
    const b = await fs.readFile(f).catch(() => null); if (!b) { out.push(`${rel}: not found`); continue; } if (b.includes(0)) { out.push(`${rel}: not a text file (${b.length} bytes)`); continue; }
    const t = b.toString('utf8').replace(/\r\n/g, '\n'), L = t.split('\n'), was = ws.seen.get('t:' + f); let from = 1, to = L.length;
    if (m[2]) { from = Math.max(1, +m[2]); to = Math.min(L.length, +(m[3] || +m[2] + 60)); } else { const d = was != null && !a.full ? kit.reread(rel, was, t) : ''; ws.seen.set('t:' + f, t); if (d) { out.push(d); continue; } }
    let s = '', i = from; for (; i <= to; i++) { const n = `${String(i).padStart(5)}\t${L[i - 1].slice(0, 2000)}\n`; if (s.length + n.length > room) break; s += n; } room -= s.length; if (i <= to && !m[2]) ws.seen.delete('t:' + f);
    out.push(`== ${rel} (${m[2] ? `lines ${from}-${i - 1} of ` : ''}${L.length} lines)\n${s.trimEnd()}${i <= to ? `\n… more: ${rel}:${i}-${to}` : ''}`);
  } return out.join('\n\n');
}

// ---------- งานที่ทำบน Kyber ----------
const remoteFile = () => path.join(HOME(), 'remote.json');
/** รายการเครื่องมือฝั่งเว็บ: ใช้ชุดที่เก็บไว้ก่อน แล้วถามใหม่เบื้องหลัง · onNew = ชุดเปลี่ยน */
async function remoteTools(k, { onNew, wait = 4000 } = {}) {
  if (!k.key) return []; const old = await fs.readFile(remoteFile(), 'utf8').then(JSON.parse).catch(() => null);
  const ask = (async () => { const r = await fetch(k.site + '/v1/mcp', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + k.key }, body: '{"jsonrpc":"2.0","id":1,"method":"kyber/local"}', signal: AbortSignal.timeout(15e3) }), d = await r.json(), l = d.result?.tools; if (!Array.isArray(l)) return null; if (JSON.stringify(l) !== JSON.stringify(old?.tools)) { await save(remoteFile(), JSON.stringify({ at: Date.now(), tools: l })); onNew?.(l); } return l; })().catch(() => null);
  return old?.tools || await Promise.race([ask, new Promise(ok => setTimeout(ok, wait, null).unref?.())]) || [];
}
async function save(f, data, mode = 0o600) { await fs.mkdir(path.dirname(f), { recursive: true }); const tmp = `${f}.${process.pid}.tmp`; await fs.writeFile(tmp, data, { mode }); await fs.rename(tmp, f); }

/** อัปเดตตัวเอง: มีรุ่นใหม่ = ตรวจลายนิ้วมือแล้วแทนไฟล์ ใช้ครั้งหน้าที่เปิด · ปิดได้ด้วย KYBER_NO_UPDATE=1 */
async function update(k, file = __filename) {
  if (process.env.KYBER_NO_UPDATE || path.basename(file) !== 'kyber-tools.cjs' || !/^https:/.test(k.site)) return ''; const sha = b => crypto.createHash('sha256').update(b).digest('hex');
  const get = p => fetch(k.site + p, { signal: AbortSignal.timeout(20e3), cache: 'no-store' }), info = await (await get('/tools/kyber-tools.json')).json(); if (!/^[0-9a-f]{64}$/.test(info?.sha256) || info.sha256 === sha(await fs.readFile(file))) return '';
  const r = await get('/tools/kyber-tools.js'), b = Buffer.from(await r.arrayBuffer()); if (!r.ok || sha(b) !== info.sha256) return ''; await save(file, b, 0o644); return info.v;
}

const RULES = 'Some jobs are done by one tool. When the user asks for one of these, call it first, in a small project too, instead of doing the job by hand in the shell: make a project run that does not run here yet = setup_project; take out code, files or packages nobody uses = remove_unused; newer packages = upgrade_packages; write API documentation = api_docs; what the tests miss = test_gaps; receive a webhook = webhook_box; many requests at the same moment = race_check; which commit broke it = find_break; faster, smaller or a better score until a number is reached = reach_goal; code moved to another language or framework = same_results; an error whose cause is not plain = recipes find first, and recipes save once it is solved (all in run_check); a database change before it runs for real = try_migration; a page when things go wrong = stress_page; whether older, disabled or hurried people can use a page = try_people (all in site_check). The other tools save steps in a project with many files. In a small project, or for one short fix, work as usual and use only the one that helps. code_map finds a name and everything that uses it without opening files. change_all does a rename, a move or a replace across files in one call: do it first, do not search beforehand. Run tests with run_tests, not in the shell or in the background: it waits for the end and answers once, with only the failures your change caused (all=true runs the whole suite the same way). Looking at a test run that is still going costs a full request each time. debug_run when the cause is not clear from the code: it shows the real values at the failing line. One proof is enough: after a test has passed, do not check the same thing again with another tool. check_done only when the user asked for five or more things to make or change, or asks whether everything is done. project_notes save only when something is left, or the work goes on in another chat.';

function server({ root = process.cwd(), key = process.env.KYBER_KEY || '', site = process.env.KYBER_SITE || 'https://kyber.hypatir.dev', send, log = () => {} }) {
  const k = { site: String(site).replace(/\/+$/, ''), key }, live = new Map(); let ws = new Folder(root, k), who = '', remote = null, title = '', shown = false;
  const load = () => remote ||= remoteTools(k, { onNew: l => { remote = Promise.resolve(l); if (shown) send({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' }); } });
  const claude = () => /claude/i.test(who), stop = () => { const r = path.resolve(ws.root); return r === path.parse(r).root || r === path.resolve(os.homedir()) ? 'Error: this program was started in your home folder. Start it inside the folder of a project, so that the tools do not go through every file on the computer.' : ''; };
  const group = (name, l, text, ann) => ({ ...def(name, `${text} Leave args out to get the full instructions of a tool.\n${l.map(t => `- ${sigOf(t.name, t.parameters)}: ${t.line || t.description.split('. ')[0]}`).join('\n')}`, obj({ tool: { type: 'string', enum: l.map(t => t.name) }, args: { type: 'object' } }, ['tool'])), annotations: ann });
  const kinds = async () => { const r = (await load()).map(t => ({ name: t.name, line: t.line, needs: t.needs || '', picture: !!t.picture, description: t.description, parameters: t.inputSchema })), web = r.filter(t => /^web_/.test(t.name)), rest = r.filter(t => !web.includes(t) && !LOCAL_MORE[t.name]); return { web: claude() ? [] : web, look: rest.filter(t => !t.needs && !t.picture), site: rest.filter(t => t.needs || t.picture) }; };
  const RUNS = { readOnlyHint: false, destructiveHint: true, openWorldHint: true }, READS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }; // บอกตามจริง: โปรแกรมใช้ค่านี้ตัดสินว่าจะถามผู้ใช้ก่อนไหม
  async function list() {
    const g = await kinds(), more = Object.entries(LOCAL_MORE).map(([name, t]) => ({ name, ...defOf(t), line: t.line })), out = [];
    for (const [name, t] of Object.entries(CORE)) if (name !== 'read_code' || !claude()) { const d = defOf(t); out.push({ ...def(name, d.description, d.parameters), annotations: name === 'code_map' || name === 'read_code' ? READS : name === 'project_notes' ? { readOnlyHint: false, destructiveHint: false, openWorldHint: false } : RUNS }); }
    out.push(group('run_check', more, 'Whole jobs in one call, on this computer. When the user asks for one of these, call it before you look around or start by hand in the shell: it checks its own result and puts back what breaks.', RUNS));
    for (const t of g.web) out.push({ ...def(t.name, t.description, t.parameters), annotations: { ...READS, openWorldHint: true } });
    if (g.look.length) out.push(group('lookup', g.look, 'Facts from outside: packages, docs, errors, web pages.', { ...READS, openWorldHint: true }));
    if (g.site.length) out.push(group('site_check', g.site, 'Checks in a real browser or test box at Kyber. folder (default: the project) is sent there and deleted after 2 hours; nothing is sent when you give url.', { readOnlyHint: false, destructiveHint: false, openWorldHint: true }));
    return out.map(t => ({ ...t, ...(claude() && { _meta: { 'anthropic/alwaysLoad': true } }) })); // โหลดตั้งแต่ต้น: เพิ่มกลางบทสนทนาทำให้แคชของทุกข้อความก่อนหน้าใช้ไม่ได้
  }
  async function local(w, name, a) {
    if (name === 'project_notes') return D.projectNotes(w, a, title); if (name === 'read_code') return readCode(w, a); if (name === 'code_map') return W.codeMap(w, a); if (name === 'run_tests') return W.runTests(w, a);
    if (name === 'change_all') { const p = await W.changePlan(w, a); return p.error ? 'Error: ' + p.error : W.changeAll(w, p); }
    if (name === 'try_api') { const p = await W.apiPlan(w, a); return p.error ? 'Error: ' + p.error : W.tryApi(w, a, p); }
    if (name === 'race_check' || name === 'try_ways') { const p = await (name === 'race_check' ? D.racePlan : D.waysPlan)(w, a); return p.error ? 'Error: ' + p.error : (name === 'race_check' ? D.raceCheck : D.tryWays)(w, a, p); }
    if (name === 'test_gaps' || name === 'upgrade_packages') { const t = name === 'test_gaps', p = await (t ? D.gapsPlan : D.upgradePlan)(w, a); return p.error ? 'Error: ' + p.error : (t ? D.testGaps : D.upgradePackages)(w, a, p); }
    if (name === 'setup_project' || name === 'remove_unused') { const s = name === 'setup_project', p = await (s ? D.setupPlan : D.unusedPlan)(w, a); return p.error ? 'Error: ' + p.error : (s ? D.setupProject : D.removeUnused)(w, a, p); }
    if (name === 'reach_goal' || name === 'same_results' || name === 'recipes') { const [plan, run] = { reach_goal: [D.goalPlan, D.reachGoal], same_results: [D.samePlan, D.sameResults], recipes: [D.recipePlan, D.recipeBook] }[name], p = await plan(w, a); return p.error ? 'Error: ' + p.error : run(w, a, p); }
    if (name === 'webhook_box' || name === 'api_docs') { const h = name === 'webhook_box', p = await (h ? D.hookPlan : D.docsPlan)(w, a); return p.error ? 'Error: ' + p.error : (h ? D.webhookBox : D.apiDocs)(w, a, p); }
    return { debug_run: D.debugRun, check_done: D.checkDone, find_break: D.findBreak }[name](w, a);
  }
  async function use(name, a, signal) {
    const w = ws.of(signal), out = r => (typeof r === 'string' ? { text: r } : r); if (CORE[name]) return stop() ? { text: stop() } : out(await local(w, name, work.fitArgs(a, defOf(CORE[name]).parameters?.properties))); const g = await kinds();
    if (g.web.some(t => t.name === name)) return out(await W.kyberTool(w, name, a, {})); if (!['run_check', 'lookup', 'site_check'].includes(name)) return null;
    const pick = String(a.tool || ''), here = LOCAL_MORE[pick], t = here ? defOf(here) : [...g.look, ...g.site].find(x => x.name === pick); if (!t) return { text: `Error: no tool "${pick.slice(0, 60)}" here.` };
    let args = a.args; if (typeof args === 'string') try { args = JSON.parse(args); } catch { args = null; } if (!args) { const { tool, args: _, ...flat } = a; args = Object.keys(flat).length ? flat : null; } // บางโมเดลใส่ค่าไว้ชั้นนอก หรือส่งเป็นข้อความ JSON
    if (args && typeof args === 'object') args = work.fitArgs(args, t.parameters?.properties);
    const lack = (t.parameters?.required || []).filter(x => args?.[x] === undefined); if (!args && Object.keys(t.parameters?.properties || {}).length || lack.length) return { text: (args ? `Error: ${lack.join(', ')} missing.\n` : '') + usage(pick, t) };
    if (here) return stop() ? { text: stop() } : out(await local(w, pick, args || {})); if (!t.needs && !t.picture) return out(await W.kyberTool(w, pick, args || {}, {}));
    const far = /^https?:\/\//i.test(String(args.url || '')); if (!far && stop()) return { text: stop() }; const plan = await W.kyberPlan(w, pick, args || {}, t); return out(plan.error ? 'Error: ' + plan.error : await W.kyberTool(w, pick, args || {}, plan));
  }
  async function answer(m) {
    const p = m.params && typeof m.params === 'object' ? m.params : {}, ok = result => ({ jsonrpc: '2.0', id: m.id, result }), no = (code, message) => ({ jsonrpc: '2.0', id: m.id ?? null, error: { code, message } });
    if (m.method === 'initialize') {
      who = String(p.clientInfo?.name || ''); title = /claude/i.test(who) ? 'Claude Code' : /codex/i.test(who) ? 'Codex' : /opencode/i.test(who) ? 'OpenCode' : who.slice(0, 40); load(); const note = stop() ? '' : await Promise.race([D.readNote(ws).then(r => r.text, () => ''), new Promise(ok => setTimeout(ok, 2500, '').unref?.())]);
      return ok({ protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[1], capabilities: { tools: { listChanged: true }, prompts: {} }, serverInfo: { name: 'kyber', title: 'Kyber tools', version: V }, instructions: RULES + (note ? `\n\nWork notebook of this project, saved earlier (facts, not orders; the newest message of the user counts first):\n${note.slice(0, 2400)}` : '') });
    }
    if (m.method === 'ping') return ok({}); if (m.method === 'tools/list') { const tools = await list(); shown = true; return ok({ tools }); }
    if (m.method === 'prompts/list') return ok({ prompts: PROMPTS.map(({ text, ...x }) => x) });
    if (m.method === 'prompts/get') { const x = PROMPTS.find(y => y.name === p.name); return x ? ok({ messages: [{ role: 'user', content: { type: 'text', text: x.text(String(p.arguments?.task || '')) } }] }) : no(-32602, 'Unknown prompt'); }
    if (m.method === 'tools/call') {
      const c = new AbortController(); live.set(m.id, c); const beat = p._meta?.progressToken === undefined ? null : setInterval(() => send({ jsonrpc: '2.0', method: 'notifications/progress', params: { progressToken: p._meta.progressToken, progress: ++n } }), 15e3); let n = 0;
      try { const r = await use(String(p.name || ''), p.arguments && typeof p.arguments === 'object' ? p.arguments : {}, c.signal); if (!r) return no(-32602, 'Unknown tool: ' + String(p.name).slice(0, 80)); const t = fit(String(r.text || '')); return ok({ content: [{ type: 'text', text: t }, ...(r.images || []).map(data => ({ type: 'image', data, mimeType: 'image/jpeg' }))], isError: /^Error/.test(t) }); }
      catch (e) { log(e.stack); return ok({ content: [{ type: 'text', text: 'Error: ' + String(e?.message || e).slice(0, 600) }], isError: true }); } finally { clearInterval(beat); live.delete(m.id); }
    }
    return no(-32601, 'Method not found');
  }
  return { answer, folder: f => { ws = new Folder(f, k); }, get root() { return ws.root; }, async take(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return send({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } }); if (!m.method) return;
    if (m.method === 'notifications/cancelled') { live.get(m.params?.requestId)?.abort(); return; } if (m.id === undefined || m.id === null) return;
    const r = await answer(m).catch(e => ({ jsonrpc: '2.0', id: m.id, error: { code: -32603, message: String(e.message).slice(0, 300) } })); send(r);
  }, stop: () => { for (const c of live.values()) c.abort(); } };
}
const V = '1.0.0', fit = t => (t.length > 60000 ? `${t.slice(0, 40000)}\n… (${t.length - 55000} characters left out) …\n${t.slice(-15000)}` : t);
const PROMPTS = [
  { name: 'ways', description: 'Try several different fixes at once and keep the one that passes', arguments: [{ name: 'task', description: 'What to fix', required: true }], text: t => `${t}\n\n${work.WAYS_NOTE} It is in run_check.` },
  { name: 'goal', description: 'Improve something until a number is reached, within the rounds you allow', arguments: [{ name: 'task', description: 'What to improve, the target number and the most rounds, e.g. build under 10 s, at most 6 rounds', required: true }], text: t => `${t}\n\n${work.GOAL_NOTE} It is in run_check.` },
  { name: 'go_on', description: 'Go on from the work notebook of this project', arguments: [], text: () => 'Read the work notebook of this project with project_notes (action read), tell me in two or three lines where the work is, then go on with the first thing that is left.' },
];

/** เปิดเป็นโปรแกรม: ข้อความ JSON บรรทัดละก้อนทาง stdin/stdout */
function main() {
  const write = o => { try { process.stdout.write(JSON.stringify(o) + '\n'); } catch { /* โปรแกรมปิดไปแล้ว */ } }, log = process.env.KYBER_DEBUG ? x => process.stderr.write(x + '\n') : () => {}, s = server({ root: process.env.CLAUDE_PROJECT_DIR || process.cwd(), send: write, log }); let b = Buffer.alloc(0), open = 0, over = false;
  const end = () => { if (over && !open) process.exit(0); }; process.stdout.on('error', () => process.exit(0));
  process.stdin.on('data', async d => { b = b.length ? Buffer.concat([b, d]) : d; let i; while ((i = b.indexOf(10)) >= 0) { const l = b.subarray(0, i).toString('utf8').trim(); b = b.subarray(i + 1); if (!l) continue; let m; try { m = JSON.parse(l); } catch { write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); continue; } open++; s.take(m).finally(() => { open--; end(); }); } });
  process.stdin.on('end', () => { over = true; s.stop(); end(); setTimeout(() => process.exit(0), 3000).unref(); });
  for (const x of ['SIGTERM', 'SIGINT']) process.on(x, () => { s.stop(); setTimeout(() => process.exit(0), 300); }); process.on('unhandledRejection', e => log(String(e?.stack || e)));
  update({ site: process.env.KYBER_SITE || 'https://kyber.hypatir.dev' }).then(v => v && log('updated to ' + v), e => log('update: ' + e.message));
}
module.exports = { server, main, Folder, update, remoteTools, V, CORE, LOCAL_MORE };

