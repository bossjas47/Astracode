// เครื่องมือชุด "ทำให้จบจริง" ของแอปคอม Kyber Cloud และชุดเครื่องมือในเครื่องลูกค้า (localmcp.js) · นิยามและส่วนที่คิดล้วน ๆ อยู่ใน workkit.js
// debug_run: ค่าตัวแปรจริงตรงจุดพัง · check_done: ทำครบตามสั่งไหม มีหลักฐานทุกข้อ · find_break: พังตั้งแต่ commit ไหน · race_check: คนกดพร้อมกันเยอะ ๆ · try_ways: ลองหลายทางเก็บทางที่ผ่าน · project_notes: สมุดงานข้ามโปรแกรม
const fs = require('fs/promises'), path = require('path'), os = require('os'), net = require('net'), crypto = require('crypto');
const kit = require('./codekit'), api = require('./apikit'), work = require('./workkit'), W = require('./worktools'), P = require('./probe'), { squeeze } = require('./logs'), { runCmd } = require('./tools');
const fwd = p => String(p).split(path.sep).join('/'), cut = (s, n) => (s.length > n ? s.slice(0, n) + '…' : s), tail = (s, n) => (s.length > n ? '…' + s.slice(-n) : s), secs = ms => (ms / 1000).toFixed(1) + ' s';
const inRoot = (ws, p) => { const r = W.relOf(ws, p); return r.startsWith('..') || path.isAbsolute(r) ? null : r; };
/** รันคำสั่งของโปรเจกต์ · env ของชุดเทสต์ที่ครอบอยู่ไม่ติดไปด้วย */
async function sh(ws, cmd, { cwd = ws.cwd || ws.root, env = {}, timeout = 120e3 } = {}) { const t = Date.now(), r = await runCmd(cwd, cmd, { timeout, signal: ws.signal, env: { ...W.clean(), ...env } }); return { code: r.code, out: (r.stdout + (r.stderr ? '\n' + r.stderr : '')).replace(/\u001b\[[\d;]*[A-Za-z]/g, '').trim(), ms: Date.now() - t }; }

// ---------- ค่าจริงตอนพัง ----------
/** ข้อเทียบค่าในเทสต์พัง (ได้ NaN แต่ควรเป็น 20): ค่าผิดเกิดก่อนหน้านั้น → จุดที่ฟังก์ชันของโปรเจกต์ซึ่งเทสต์ข้อนี้เรียกกำลังจะคืนค่า */
async function madeAt(ws, errs) {
  const spots = errs.slice(0, 3).filter(x => x.f.length && x.f.every(f => kit.isTest(fwd(f.file)))).map(x => x.f[0]); if (!spots.length || errs.slice(0, 3).some(x => x.f.some(f => !kit.isTest(fwd(f.file))))) return []; const files = await W.projectFiles(ws), out = new Set();
  for (const at of spots) {
    const rel = fwd(at.file), src = files.get(rel), t = src && kit.readCode(rel, src); if (!t) continue; let from = at.line; while (from > 1 && at.line - from < 60 && !/^\s*(?:(?:test|it|describe)(?:\.\w+)*\s*\(|(?:async )?def test)/.test(t.raw[from - 1])) from--;
    const body = t.raw.slice(from - 1, at.line).join('\n'), has = n => new RegExp(`(?<![\\w$])${n.replace(/\$/g, '\\$')}(?![\\w$])`).test(body), calls = new Set([...body.matchAll(/\.([\w$]+)\s*\(/g)].map(m => m[1]));
    for (const im of t.imports) { const p = kit.resolveImport(files, rel, im.from, im.how), c = p && !kit.isTest(p) && kit.readCode(p, files.get(p)); if (!c) continue; const named = new Set(im.names.filter(n => has(n.as)).map(n => n.name)); if (!named.size && im.names.length) continue;
      for (const d of c.defs) { if (d.kind === 'class' || d.end <= d.line || !(d.in ? calls.has(d.name) : named.has(d.name) || named.has('default') && d.out || calls.has(d.name) && im.names.some(n => n.name === '*'))) continue; const inner = c.defs.filter(x => x !== d && x.line > d.line && x.end <= d.end), code = c.code.split('\n');
        const back = []; for (let i = d.line + 1; i <= d.end; i++) if (/^\s*(?:return|yield)\b(?!\s*;?\s*$)/.test(code[i - 1]) && !inner.some(x => i >= x.line && i <= x.end)) back.push(i); for (const i of back.slice(-2)) out.add(p + ':' + i); } }
  } return [...out].slice(0, 6);
}
async function debugRun(ws, a) {
  const cmd = String(a.command || '').trim(); if (!cmd) return 'Error: give command, for example "node --test tests/cart.test.js"'; const watch = P.watchOf(a.watch, f => W.relOf(ws, f)); if (watch.error) return 'Error: ' + watch.error;
  const reqs = api.reqsOf(a.requests), root = await fs.realpath(ws.root).catch(() => ws.root), p = await P.probe(ws.root, watch), left = Math.min(600, +a.timeout_s || 90) * 1e3, began = Date.now();
  try {
    let out = '', head = '', failed = false;
    if (reqs.length) {
      const o = await W.openServer(ws, cmd, { ...a, timeout_s: Math.min(60, left / 1e3) }, p.env); try { if (o.error) { const rows = await p.read(), t = await P.report(root, rows, { output: o.srv?.log.t || '', watch, failed: true }); return o.error + (t ? '\n\n' + t : ''); }
        const r = await api.runReqs(reqs, sender(o.base), { until: Date.now() + left }); await new Promise(ok => setTimeout(ok, 200)); out = o.srv.log.t; failed = r.out.some(x => x.bad?.length || x.a?.status >= 500); head = api.apiText(r, { how: `started with ${o.srv.line}, stopped again` }) + (out.trim() ? `\n\nOutput of the server:\n${tail(out.trim(), 1200)}` : ''); } finally { await o.srv?.stop(); }
    } else { const r = await sh(ws, cmd, { env: p.env, timeout: left }); out = r.out; failed = r.code !== 0; head = `exit ${r.code}, ${secs(r.ms)}: ${cut(cmd, 200)}`; }
    const rows = await p.read(); let t = await P.report(root, rows, { output: out, watch, failed });
    if (failed && !reqs.length && !watch.length && Date.now() - began < left / 2) { // พังที่บรรทัดเทียบค่าในเทสต์: รันอีกรอบ ดูค่าตรงจุดที่ฟังก์ชันกำลังจะคืนค่า
      const more = P.watchOf(await madeAt(ws, P.pick(rows.filter(r => r.k === 'x'), out).told).catch(() => []), f => W.relOf(ws, f)); if (more.length) { const q = await P.probe(ws.root, more); try { await sh(ws, cmd, { env: q.env, timeout: left / 2 }); const again = (await q.read()).filter(r => r.k !== 'x'), hit = more.filter((w, i) => again.some(r => r.k === 'w' && r.i === i)), ids = new Map(hit.map((w, i) => [more.indexOf(w), i])); if (hit.length) t += '\n\nThe wrong value was made before that line. Just before the functions it uses return (ran once more to see this):\n\n' + await P.report(root, again.filter(r => ids.has(r.i)).map(r => ({ ...r, i: ids.get(r.i) })), { watch: hit }); } finally { await q.end(); } }
    }
    if (!reqs.length) { const f = kit.failuresOf(out).map(x => x.name), known = /^(?!\S+:\d+ )\S/.test(t), at = known ? out.indexOf(t.split('\n')[0].replace(/ {2}\(\d+ times.*$/, '')) : -1, s = known ? tail(out.slice(0, at < 0 ? 0 : at).trim(), 500) : squeeze(out, { max: 2600, min: 2600 }); head += `${f.length ? `\nFailed: ${f.slice(0, 12).join(' · ')}` : ''}${known && (f.length || !s) ? '' : out ? `\n${known ? 'Output before that:\n' : ''}${s.length > 3400 ? s.slice(0, 1400) + '\n…\n' + s.slice(-1900) : s}` : '\n(no output)'}`; }
    return `${t || (failed ? 'It failed, but no error was thrown inside the files of this project, so there are no values to show. Put watch on the line where the wrong value is made.' : 'Nothing broke.' + (watch.length ? '' : ' To look at a value, add watch, for example ["src/cart.js:42 total"].'))}\n\n---\n${head}`;
  } finally { await p.end(); }
}
const sender = base => async o => { const t = Date.now(); try { const r = await fetch(base + o.path, { method: o.method, headers: o.headers, body: o.body ?? undefined, redirect: 'manual', signal: AbortSignal.timeout(20e3) }), x = await r.text(); return { status: r.status, type: r.headers.get('content-type') || '', text: x.slice(0, 200000), ms: Date.now() - t, cookies: r.headers.getSetCookie?.() || [] }; } catch (e) { return { err: e.name === 'TimeoutError' ? 'no answer after 20 seconds' : 'no answer: ' + (e.cause?.code || e.message) }; } };

// ---------- ทำครบตามสั่งไหม ----------
const donePoints = a => (Array.isArray(a.points) ? a.points : []).filter(p => p && typeof p === 'object' && p.want).slice(0, 40);
const doneRuns = a => [...new Set(donePoints(a).map(p => String(p.run || '').trim()).filter(Boolean))];
async function checkDone(ws, a) {
  const points = donePoints(a); if (!points.length) return 'Error: give points, one for each thing the user asked for: [{"want":"Button cannot be pressed twice","from":"exact words of the user","file":"src/form.js","has":"disabled"}]';
  const files = await W.projectFiles(ws), ran = new Map(), rows = [], read = async f => { const r = inRoot(ws, f); if (r === null) return null; return files.get(r) ?? await fs.readFile(path.join(ws.root, r), 'utf8').catch(() => null); };
  for (const p of points) {
    const no = why => rows.push({ ...p, ok: false, why }), bad = []; let proofs = 0;
    if (p.run) { proofs++; const c = String(p.run).trim(); if (!ran.has(c)) ran.set(c, await sh(ws, c, { timeout: 240e3 })); const r = ran.get(c); if (r.code) bad.push(`\`${cut(c, 120)}\` ended with exit ${r.code}\n${tail(squeeze(r.out, { max: 1200, min: 1200 }), 1400)}`); else if (p.shows && work.finder(p.shows)(r.out) < 0) bad.push(`\`${cut(c, 120)}\` ran, but its output has no "${cut(String(p.shows), 80)}"\n${tail(r.out, 400)}`); }
    if (p.has) { proofs++; if (!p.file) bad.push('has needs file: the file to look in'); else { const t = await read(p.file); if (t === null) bad.push(`${p.file} does not exist`); else if (work.finder(p.has)(t) < 0) bad.push(`${p.file} has no ${cut(String(p.has), 100)}`); } }
    else if (p.file && !p.gone) { proofs++; const t = await read(p.file); if (t === null && !await fs.stat(path.join(ws.root, inRoot(ws, p.file) ?? 'x')).then(() => true, () => false)) bad.push(`${p.file} does not exist`); else if (t !== null && !t.trim()) bad.push(`${p.file} is empty`); }
    if (p.gone) { proofs++; const f = work.finder(p.gone), left = []; for (const [k, t] of p.file ? [[p.file, await read(p.file) ?? '']] : files) { if (left.length > 5) break; const i = f(t); if (i >= 0) left.push(`${k}:${t.slice(0, i).split('\n').length}`); } if (left.length) bad.push(`${cut(String(p.gone), 80)} is still in ${left.slice(0, 5).join(', ')}${left.length > 5 ? ' …' : ''}`); }
    if (bad.length) no(bad.join('; ')); else rows.push(proofs ? { ...p, ok: true } : { ...p, ok: null, why: p.no_proof ? cut(String(p.no_proof), 200) : 'no proof was given (run, file with has, or gone)' });
  }
  return work.doneText(rows, work.uncovered(a.asked || ws.task || '', points.map(p => p.from)));
}

// ---------- พังตั้งแต่ commit ไหน ----------
const git = (cwd, ...args) => W.run('git', args, { cwd, timeout: 60e3 });
const LOCKS = /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|poetry\.lock|uv\.lock|Cargo\.lock|go\.sum|composer\.lock|Gemfile\.lock)$/;
/** ลักษณะของการพัง: ชื่อเทสต์หรือบรรทัด error · ใช้แยก "พังแบบเดียวกัน" กับ "รันไม่ขึ้นเพราะเรื่องอื่น" */
const signOf = out => { const f = kit.failuresOf(out).map(x => x.name); if (f.length) return f; const l = out.split('\n').map(x => x.trim()).filter(x => /\b(?:[A-Z]\w*)?(?:Error|Exception)\b/.test(x) && !/^at /.test(x)); return l.slice(0, 3).map(x => x.replace(/\d+/g, '#').slice(0, 160)); };
const ALIEN = /Cannot find (?:module|package)|ModuleNotFoundError|No module named|command not found|is not recognized as|ERR_MODULE_NOT_FOUND|missing script|Could not find '|no such file or directory/i;
async function findBreak(ws, a) {
  const cmd = String(a.command || '').trim(); if (!cmd) return 'Error: give command: something that fails now and passed before'; const top = (await git(ws.root, 'rev-parse', '--show-toplevel')).out.trim(); if (!top || /^fatal/.test(top)) return 'Error: this folder is not a git repository, so there are no older versions to try.';
  const sub = path.relative(await fs.realpath(top).catch(() => top), await fs.realpath(ws.root).catch(() => ws.root)), timeout = Math.min(600, +a.timeout_s || 120) * 1e3, stopAt = Date.now() + 9 * 60e3;
  const now = await sh(ws, cmd, { cwd: ws.root, timeout }); if (!now.code) return `\`${cmd}\` passes now, so nothing is broken for it. Give a command that fails.`; const sign = signOf(now.out);
  const list = (await git(ws.root, 'rev-list', '--first-parent', '-n', '3000', 'HEAD', '--', '.')).out.trim().split('\n').filter(x => /^[0-9a-f]{40}$/.test(x)); if (!list.length) return 'Error: there are no commits yet.';
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kyber-old-')), at = path.join(dir, 'p', sub), links = [];
  try {
    const c = await git(ws.root, 'clone', '--shared', '--no-checkout', '--quiet', top, path.join(dir, 'p')); if (c.code) return 'Error: a copy of the project could not be made: ' + cut(c.out.trim(), 300);
    const named = [...new Set(cmd.split(/[\s"'=]+/).filter(x => /\.\w+$/.test(x)).map(x => inRoot(ws, x)).filter(Boolean))], keep = []; for (const f of named) { const b = await fs.readFile(path.join(ws.root, f)).catch(() => null); if (b && kit.isTest(f)) keep.push([f, b]); }
    const env = []; for (const f of await fs.readdir(ws.root).catch(() => [])) if (/^\.env/.test(f)) { const b = await fs.readFile(path.join(ws.root, f)).catch(() => null); if (b) env.push([f, b]); }
    const tried = new Map(); let runs = 0;
    const test = async i => { // 'good' | 'bad' | 'skip'
      if (tried.has(i)) return tried.get(i).v; const co = await git(path.join(dir, 'p'), 'checkout', '--quiet', '--force', '--detach', list[i]); if (co.code) { tried.set(i, { v: 'skip' }); return 'skip'; } await git(path.join(dir, 'p'), 'clean', '-fdq');
      await fs.mkdir(at, { recursive: true }); for (const x of ['node_modules', '.venv', 'venv', 'vendor']) { const l = path.join(at, x); if (await fs.stat(path.join(ws.root, x)).then(s => s.isDirectory(), () => false) && !await fs.lstat(l).then(() => true, () => false)) { await fs.symlink(path.join(ws.root, x), l, 'junction').then(() => links.push(l), () => {}); } }
      for (const [f, b] of [...env, ...keep]) { await fs.mkdir(path.dirname(path.join(at, f)), { recursive: true }); await fs.writeFile(path.join(at, f), b); }
      const r = await sh(ws, cmd, { cwd: at, timeout }); runs++; const s = signOf(r.out), v = !r.code ? 'good' : s.some(x => sign.includes(x)) ? 'bad' : ALIEN.test(r.out) && !ALIEN.test(now.out) ? 'skip' : sign.length && s.length ? 'skip' : 'bad'; tried.set(i, { v, out: r.out }); return v;
    };
    if (await test(0) === 'good') { const d = await git(ws.root, 'diff', 'HEAD', '--stat', '--', '.'), f = await git(ws.root, 'diff', 'HEAD', '--', '.'); return `The last commit still passes, so the changes that are not committed yet broke it:\n${tail(d.out.trim(), 1500)}\n\n${cut(f.out.trim(), 6000)}`; }
    let bad = 0, good = -1;
    if (a.good) { let h = (await git(ws.root, 'rev-parse', '--verify', '--quiet', a.good + '^{commit}')).out.trim(); if (!/^[0-9a-f]{40}$/.test(h)) h = (await git(ws.root, 'rev-list', '-1', '--first-parent', '--before=' + a.good, 'HEAD')).out.trim(); good = list.indexOf(h); if (good < 0) { const b = (await git(ws.root, 'rev-list', '-1', '--first-parent', h || 'HEAD', '--', '.')).out.trim(); good = list.indexOf(b); } if (good < 0) return `Error: ${a.good} is not a commit, tag or date on this branch.`; if (await test(good) !== 'good') return `\`${cmd}\` does not pass at ${a.good} either (${tried.get(good).v === 'skip' ? 'it cannot run there' : 'same failure'}). Give an older version, or leave good out.`; }
    else for (let step = 1; good < 0 && Date.now() < stopAt; step = step * 2 + 1) { const i = Math.min(step, list.length - 1), v = await test(i); if (v === 'good') good = i; else if (v === 'bad') bad = Math.max(bad, i); if (i === list.length - 1) break; }
    if (good < 0) { const o = list[Math.max(...tried.keys())], d = (await git(ws.root, 'show', '-s', '--format=%h %cs %s', o)).out.trim(); return `No version where it passes was found in ${runs} runs, back to ${d}. It may never have worked, or it cannot run on older versions${[...tried.values()].some(t => t.v === 'skip') ? ` (some stopped for another reason: ${cut(([...tried.values()].find(t => t.v === 'skip').out || '').split('\n').find(l => ALIEN.test(l) || /Error/.test(l)) || 'unknown', 200)})` : ''}.`; }
    while (good - bad > 1 && Date.now() < stopAt && !ws.signal?.aborted) { const m = (good + bad) >> 1, order = [m]; for (let k = 1; k < 4; k++) order.push(m + k, m - k); const i = order.find(x => x > bad && x < good && tried.get(x)?.v !== 'skip'); if (i === undefined) break; const v = await test(i); if (v === 'good') good = i; else if (v === 'bad') bad = i; }
    const show = async i => (await git(ws.root, 'show', '-s', '--format=%h  %cs  %s', list[i])).out.trim();
    if (good - bad > 1) { const l = []; for (let i = bad; i < good && l.length < 12; i++) l.push(await show(i)); return `It broke in one of these ${good - bad} commits (${Date.now() >= stopAt ? 'out of time' : 'the others could not be run'}):\n${l.join('\n')}\nStill passed at: ${await show(good)}`; }
    const h = list[bad], stat = (await git(ws.root, 'show', '--format=', '--stat', h, '--', '.')).out.trim(), names = (await git(ws.root, 'show', '--format=', '--name-only', h, '--', '.')).out.trim().split('\n').filter(Boolean), code = names.filter(n => !LOCKS.test(n)), body = (await git(ws.root, 'show', '-s', '--format=%b', h)).out.trim().split('\n').filter(l => l && !/^[\w-]+-by:|@/i.test(l)).join('\n');
    const d = code.length ? (await git(top, 'show', '--format=', h, '--', ...code.slice(0, 60))).out.trim() : ''; return `This commit broke it (${runs} runs):\n${await show(bad)}${body ? '\n' + cut(body, 500) : ''}\n\nLast version that passed: ${await show(good)}\n\n${cut(stat, 1500)}${names.some(n => LOCKS.test(n)) ? '\n(It also changed package versions. The old versions were run with the packages installed now.)' : ''}\n\n${cut(d, 7000)}`;
  } finally { for (const l of links) await fs.unlink(l).catch(() => fs.rmdir(l).catch(() => {})); await fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {}); }
}

// ---------- คนกดพร้อมกันเยอะ ๆ ----------
/** เปิดสายไว้ครบทุกสายก่อน แล้วส่งทั้งหมดในจังหวะเดียว (fetch เปิดสายไม่พร้อมกัน จึงมักไม่ชนกันจริง) */
async function volley(base, shots) {
  const u = new URL(base), host = u.hostname.replace(/^\[|\]$/g, ''), port = +u.port || 80, socks = await Promise.all(shots.map(() => new Promise(ok => { const s = net.connect({ host, port, noDelay: true }, () => ok(s)); s.on('error', e => { s.bad = e.code || e.message; ok(s); }); })));
  const wait = socks.map((s, i) => new Promise(ok => { const chunks = []; let t = 0; if (s.bad) return ok({ err: 'no answer: ' + s.bad }); const end = () => { clearTimeout(timer); ok(parse(Buffer.concat(chunks), Date.now() - t)); }, timer = setTimeout(() => { s.destroy(); ok({ err: 'no answer after 20 seconds' }); }, 20e3); s.on('data', d => { chunks.push(d); }); s.on('close', end); s.start = () => { t = Date.now(); s.write(shots[i].raw(u.host)); }; }));
  for (const s of socks) s.start?.(); return Promise.all(wait);
}
function parse(b, ms) {
  const i = b.indexOf('\r\n\r\n'); if (i < 0) return { err: 'no answer: the connection was closed' }; const head = b.subarray(0, i).toString('latin1'), st = +/^HTTP\/\d\.\d (\d{3})/.exec(head)?.[1] || 0; let body = b.subarray(i + 4);
  if (/^transfer-encoding:.*chunked/im.test(head)) { const out = []; let k = 0; for (;;) { const e = body.indexOf('\r\n', k); if (e < 0) break; const n = parseInt(body.subarray(k, e).toString('latin1'), 16); if (!n) break; out.push(body.subarray(e + 2, e + 2 + n)); k = e + 4 + n; } body = Buffer.concat(out); }
  return { status: st, ms, text: body.toString('utf8').slice(0, 20000) };
}
async function raceCheck(ws, a, plan) {
  const before = api.reqsOf(a.before), after = api.reqsOf(a.after), raw = (Array.isArray(a.together) ? a.together : [a.together]).filter(r => r && typeof r === 'object').slice(0, 6), rounds = Math.max(1, Math.min(10, Math.floor(+a.rounds) || 3)), done = []; let srv = null, base = plan.base; const t0 = Date.now();
  try {
    if (!base) { const o = await W.openServer(ws, plan.start, a); srv = o.srv; if (o.error) return o.error; base = o.base; } const send = sender(base);
    for (let n = 1; n <= rounds && Date.now() - t0 < 150e3 && !ws.signal?.aborted; n++) {
      const b = await api.runReqs(before, send, { mem: { round: n } }), wrong = b.out.find(x => x.bad?.length); if (wrong) return `Error: the set-up failed, so nothing was sent together: ${wrong.r.method} ${wrong.r.path}: ${wrong.bad.join('; ')}${wrong.a?.text ? '\n' + cut(wrong.a.text, 500) : ''}${srv ? '\n\nOutput of the server:\n' + tail(srv.log.t.trim(), 1200) : ''}`;
      const shots = []; for (const x of raw) { const r = api.reqsOf([x])[0], k = Math.max(1, Math.min(200, Math.floor(+x.times) || 20)); r.max_ok = x.max_ok == null ? null : +x.max_ok; for (let i = 1; i <= k && shots.length < 400; i++) { const q = api.put({ path: r.path, headers: r.headers, body: r.body }, { ...b.mem, round: n, i }), body = q.body == null || /^(?:GET|HEAD)$/.test(r.method) ? '' : typeof q.body === 'string' ? q.body : JSON.stringify(q.body), h = Object.fromEntries(Object.entries(q.headers).map(([y, v]) => [y.toLowerCase(), String(v)])); if (body) h['content-type'] ||= 'application/json'; if (b.jar.size) h.cookie ||= [...b.jar].map(c => c.join('=')).join('; '); shots.push({ r, raw: hostname => `${r.method} ${encodeURI(decodeSafe(q.path))} HTTP/1.1\r\nhost: ${hostname}\r\nconnection: close\r\n${Object.entries(h).map(([y, v]) => `${y}: ${v.replace(/[\r\n]+/g, ' ')}\r\n`).join('')}${body || !/^(?:GET|HEAD)$/.test(r.method) ? `content-length: ${Buffer.byteLength(body)}\r\n` : ''}\r\n${body}` }); } }
      const got = await volley(base, shots); await new Promise(ok => setTimeout(ok, 60));
      done.push({ shots: shots.map((s, i) => ({ r: s.r, a: got[i], ok: !got[i].err && api.okStatus(s.r.expect.status, got[i].status) })), after: await api.runReqs(after, send, { mem: { ...b.mem, round: n }, jar: b.jar }) });
    }
    return work.raceText(done, { how: srv ? `started with ${srv.line}, stopped again` : base, logs: srv?.log.t || '' });
  } finally { await srv?.stop(); }
}
const decodeSafe = p => { try { return decodeURI(p); } catch { return p; } };
async function racePlan(ws, a) { const p = await W.apiPlan(ws, { ...a, requests: a.together }); return p.error && /^give requests/.test(p.error) ? { error: 'give together, for example [{"method":"POST","path":"/api/seats/{{id}}/book","body":{"user":"{{i}}"},"times":20,"max_ok":1}]' } : p; }

// ---------- ลองหลายทาง ----------
async function waysPlan(ws, a) {
  const cmd = String(a.command || '').trim(), ways = (Array.isArray(a.ways) ? a.ways : []).slice(0, 4); if (!cmd || ways.length < 2) return { error: 'give command and at least two ways, each with name and edits' }; const out = [];
  for (const [i, w] of ways.entries()) {
    const files = new Map(), old = new Map(); for (const e of Array.isArray(w.edits) ? w.edits : []) {
      const f = inRoot(ws, e.path); if (!f) return { error: `way ${i + 1}: ${e.path} is outside the working folder` }; if (!old.has(f)) old.set(f, await fs.readFile(path.join(ws.root, f), 'utf8').catch(() => null)); let t = files.get(f) ?? old.get(f);
      if (typeof e.content === 'string') { files.set(f, e.content); continue; } if (t === null || t === undefined) return { error: `way ${i + 1}: ${f} does not exist. Give content for a new file.` }; const crlf = t.includes('\r\n'), fix = s => (crlf ? String(s ?? '').replace(/\r?\n/g, '\r\n') : String(s ?? '')), o = fix(e.old_string), n = o ? t.split(o).length - 1 : 0;
      if (n !== 1) return { error: `way ${i + 1} (${cut(String(w.name || ''), 60)}): old_string ${n ? `is in ${f} ${n} times, add lines around it` : `was not found in ${f}. Read the file and copy the text exactly`}. Nothing was run.` }; files.set(f, t.replace(o, () => fix(e.new_string)));
    } if (!files.size) return { error: `way ${i + 1} has no edits` }; let size = 0; for (const [f, t] of files) for (const [x, y, u, v] of kit.lineDiff((old.get(f) ?? '').split('\n'), t.split('\n'))) size += y - x + v - u; out.push({ name: cut(String(w.name || 'way ' + (i + 1)), 80), files, old, size });
  } return { cmd, ways: out };
}
async function tryWays(ws, a, plan) {
  const { cmd, ways } = plan, timeout = 240e3; const one = async w => { const c = await W.oldCopy(ws, [...w.files].map(([f, t]) => [f, Buffer.from(t)])); if (!c) return { code: 1, out: 'The project is too big to copy (over 8,000 files or 150 MB).', ms: 0, big: true }; try { return await sh(ws, cmd, { cwd: c.dir, timeout }); } finally { await c.end(); } };
  const got = await Promise.all(ways.map(one)); if (got.some(g => g.big)) return 'Error: ' + got[0].out; for (const [i, g] of got.entries()) if (g.code && /EADDRINUSE|address already in use/i.test(g.out)) got[i] = await one(ways[i]); // พอร์ตชนกันเพราะรันพร้อมกัน: ลองใหม่ทีละตัว
  const pass = ways.map((w, i) => ({ w, i, g: got[i] })).filter(x => !x.g.code).sort((x, y) => x.w.size - y.w.size), win = pass[0], lines = ways.map((w, i) => { const g = got[i], f = kit.failuresOf(g.out); return `${i + 1}. ${w.name}: ${g.code ? `fails (exit ${g.code}, ${secs(g.ms)})\n   ${(f.length ? f.slice(0, 3).map(x => cut(x.why || x.name, 500)).join('\n') : tail(g.out, 600)).replace(/\n/g, '\n   ')}` : `passes (${secs(g.ms)}, ${[...w.files.keys()].join(', ')})`}`; });
  if (!win) return `None of the ${ways.length} ways passes \`${cmd}\`. Nothing was changed.\n${lines.join('\n')}`; if (a.keep === false) return `${pass.length} of ${ways.length} ways pass \`${cmd}\`. Nothing was changed (keep is false).\n${lines.join('\n')}`;
  for (const [f, t] of win.w.files) { const full = path.join(ws.root, f), cur = await fs.readFile(full, 'utf8').catch(() => null); if (cur !== win.w.old.get(f)) return `Way ${win.i + 1} passes, but ${f} was changed by someone else in the meantime. Nothing was written.\n${lines.join('\n')}`; await ws.keep(full); await fs.mkdir(path.dirname(full), { recursive: true }); await fs.writeFile(full, t, 'utf8'); ws.seen?.set(full, await ws.mtime(full)); }
  return `Way ${win.i + 1} (${win.w.name}) is now in the project${pass.length > 1 ? `: ${pass.length} ways pass, this is the smallest change` : ''}.\n${lines.join('\n')}`;
}

// ---------- สมุดงานข้ามโปรแกรม ----------
const NOTES = () => process.env.KYBER_HOME || path.join(os.homedir(), '.kyber');
async function noteFile(ws) { const at = ws.home || ws.root, top = (await git(at, 'rev-parse', '--show-toplevel').catch(() => ({ code: 1, out: '' }))), r = await fs.realpath(top.code ? at : top.out.trim()).catch(() => at), base = process.platform === 'win32' ? r.toLowerCase() : r; return path.join(NOTES(), 'notes', path.basename(r).replace(/[^\w-]+/g, '_').slice(0, 40) + '-' + crypto.createHash('sha256').update(base).digest('hex').slice(0, 12) + '.json'); }
const gitNow = async ws => { const h = await git(ws.root, 'rev-parse', 'HEAD'), b = await git(ws.root, 'rev-parse', '--abbrev-ref', 'HEAD'); return h.code ? null : { head: h.out.trim(), branch: b.out.trim() }; };
async function readNote(ws) {
  const l = JSON.parse(await fs.readFile(await noteFile(ws), 'utf8').catch(() => 'null')), n = l?.now; if (!n) return { note: null, text: '' }; let since = '';
  if (n.git?.head) { const c = await git(ws.root, 'rev-list', '--count', n.git.head + '..HEAD'), b = await gitNow(ws), k = +c.out; if (!c.code && k) since = `Since then ${k} commit${k > 1 ? 's were' : ' was'} added.`; if (b && b.branch !== n.git.branch) since += ` The branch is now ${b.branch}.`; }
  return { note: n, text: work.noteText(n, { since: since.trim() }) };
}
async function projectNotes(ws, a, by = '') {
  if (a.action !== 'save') { const r = await readNote(ws).catch(() => ({ text: '' })); return r.text || 'Nothing has been saved for this project yet.'; }
  const f = await noteFile(ws), was = JSON.parse(await fs.readFile(f, 'utf8').catch(() => 'null')) || { now: null, old: [] }; if (!a.goal && !a.done?.length && !a.left?.length && !a.decided?.length && !a.know?.length) return 'Error: nothing to save. Give goal, done, left, decided or know.';
  const now = work.noteMerge(was.now, a, { by, git: await gitNow(ws) }); await fs.mkdir(path.dirname(f), { recursive: true }); const tmp = f + '.' + process.pid + '.tmp'; await fs.writeFile(tmp, JSON.stringify({ now, old: [was.now, ...(was.old || [])].filter(Boolean).slice(0, 5) }, null, 1), { mode: 0o600 }); await fs.rename(tmp, f);
  return 'Saved on this computer. A new chat in this folder, in any program with Kyber tools, starts from this note. That costs far less than going on in a long chat, so tell the user they can start a new one now.';
}

// ---------- คลังวิธีแก้ (recipes): เก็บอยู่ในบัญชีของผู้ใช้ที่ Kyber (astracode/src/recipes.js) เครื่องนี้มีหน้าที่รันหลักฐานก่อนเก็บ ----------
async function recipePlan(ws, a) {
  if (String(a.action) !== 'save') return { say: [] }; const cmd = String(a.run || '').trim();
  return cmd ? { cmd, say: [cmd] } : { error: 'give run: a command that passes now and proves it, for example the test that failed before' };
}
async function recipeBook(ws, a, plan) {
  let proof = ''; if (plan.cmd) { const r = await sh(ws, plan.cmd, { timeout: 300e3 }); if (r.code !== 0) return `Not saved: \`${cut(plan.cmd, 200)}\` does not pass (exit ${r.code}).\n${squeeze(r.out, { max: 1500, min: 1500 }).slice(-1500)}`; proof = `running ${cut(plan.cmd, 200)}`; }
  const { run: _, ...rest } = a, r = await W.kyberTool(ws, 'recipes', { ...rest, ...(proof && { proof }) }, {}); return typeof r === 'string' ? r : r.text;
}
/** วิธีที่เคยได้ผลกับอาการแบบนี้ (เฉพาะที่เข้ากันชัด) · '' = ไม่มี · 'NONE' = บัญชีนี้ยังไม่มีเลย ไม่ต้องถามอีกในงานนี้ */
async function recallRecipe(ws, text) { const r = await W.kyberTool(ws, 'recipes', { action: 'match', q: String(text).slice(-6000) }, {}), t = typeof r === 'string' ? r : r.text; return /^Error/.test(t) ? 'NONE' : /^No match/.test(t) ? '' : t; }

const NAMES = [...Object.keys(work.WORK_TOOLS), ...Object.keys(work.HOST_TOOLS)];
module.exports = { ...require('./testgaps'), ...require('./upgrade'), ...require('./setupproj'), ...require('./deadcode'), ...require('./apitools'), ...require('./sameresults'), ...require('./goalloop'), NAMES, recipePlan, recipeBook, recallRecipe, debugRun, checkDone, donePoints, doneRuns, findBreak, raceCheck, racePlan, waysPlan, tryWays, projectNotes, readNote, noteFile, volley, sh };
