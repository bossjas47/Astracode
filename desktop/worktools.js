// เครื่องมือที่มองทั้งโปรเจกต์ ใช้ในแอปคอมและ Kyber Cloud (ตัวอ่านโค้ดอยู่ใน codekit.js ซึ่งเว็บใช้ตัวเดียวกัน)
// code_map: อะไรอยู่ที่ไหน ใครเรียก · change_all: เปลี่ยนชื่อ/ย้าย/แทนทั้งโปรเจกต์ · run_tests: เทสต์เฉพาะที่เกี่ยว บอกเฉพาะที่เพิ่งพัง · try_api: เปิดเซิร์ฟเวอร์แล้วยิง API จริง เก็บเป็นเทสต์
const fs = require('fs/promises'), path = require('path'), os = require('os'), net = require('net');
const { execFile, spawn } = require('child_process');
const kit = require('./codekit'), api = require('./apikit');
const TEXTY = /\.(?:json|jsonc|md|mdx|txt|ya?ml|toml|xml|svg|graphql|gql|sh|bat|ini|cfg|conf|env\.example|prisma|proto|gradle|properties)$|(?:^|\/)(?:go\.mod|requirements\.in|Dockerfile|Makefile|Procfile|\.env\.example)$/i;
const LINKED = ['node_modules', '.venv', 'venv', 'vendor'], fwd = p => p.split(path.sep).join('/');

/** ไฟล์ข้อความทั้งโปรเจกต์ Map(พาธ → เนื้อหา) · อ่านซ้ำเฉพาะไฟล์ที่เปลี่ยน · bin = ใส่ไฟล์อื่น (รูป ฟอนต์) เป็นตัวแทน 'data:' ด้วย ใช้ตอนย้ายโฟลเดอร์ */
async function projectFiles(ws, { bin = false } = {}) {
  const old = ws.kitFiles || new Map(), now = new Map(), out = new Map(), todo = []; let n = 0, size = 0;
  await ws.walk(ws.root, async (f, dir) => { if (dir) return; const rel = fwd(path.relative(ws.root, f)); if (!kit.kindOf(rel) && !TEXTY.test(rel)) { if (bin) out.set(rel, 'data:'); return; } if (++n > 6000) return false; todo.push([rel, f]); });
  for (let i = 0; i < todo.length; i += 60) await Promise.all(todo.slice(i, i + 60).map(async ([rel, f]) => {
    const st = await fs.stat(f).catch(() => null); if (!st || st.size > 1.5e6 || (size += st.size) > 9e7) return; const was = old.get(rel); if (was && was.m === st.mtimeMs && was.s === st.size) return now.set(rel, was);
    const b = await fs.readFile(f).catch(() => null); if (b && !b.includes(0)) now.set(rel, { m: st.mtimeMs, s: st.size, t: b.toString('utf8') });
  }));
  ws.kitFiles = now; for (const [rel] of todo) if (now.has(rel)) out.set(rel, now.get(rel).t); return out;
}
const PY = process.platform === 'win32' ? 'python' : 'python3'; // ตัวติดตั้งบน Windows ไม่มีชื่อ python3
// คำสั่ง cd ในเทอร์มินัลพาออกนอกโปรเจกต์ได้ (เช่นไปลองของใน /tmp): พาธสั้นกับคำสั่งของเครื่องมือยังนับจากโฟลเดอร์งาน
const homeOf = ws => (ws.cwd && ws.inside?.(ws.cwd) !== false ? ws.cwd : ws.root);
const relOf = (ws, p) => (p == null || p === '' ? '' : fwd(path.relative(ws.root, path.resolve(homeOf(ws), String(p)))).replace(/^\.$/, ''));

async function codeMap(ws, a) { if (relOf(ws, a.path).startsWith('..')) return 'Error: path must be inside the working folder'; const r = kit.codeMap(await projectFiles(ws), { find: a.find, path: relOf(ws, a.path) }); return r.ok ? r.text : 'Error: ' + r.text; }

/** วางแผนการเปลี่ยนก่อนขออนุญาต → { error } | { writes, text } */
async function changePlan(ws, a) {
  const files = await projectFiles(ws, { bin: a.action === 'move' }), b = { ...a }; if (a.path) b.path = relOf(ws, a.path); if (a.action === 'move') { b.from = relOf(ws, a.from); b.to = relOf(ws, a.to) + (/[\\/]$/.test(String(a.to)) ? '/' : ''); if (b.from.startsWith('..') || b.to.startsWith('..') || !b.from) return { error: 'both paths must be inside the working folder' }; }
  const r = kit.changeAll(files, b); return r.error ? r : { ...r, files };
}
async function changeAll(ws, plan) {
  const gone = [...plan.writes].filter(([, c]) => c === null).map(([p]) => p), put = [...plan.writes].filter(([, c]) => c !== null), bad = [], full = p => path.join(ws.root, p);
  for (const [p] of plan.writes) await ws.keep(full(p));
  for (const [p, c] of put) { await fs.mkdir(path.dirname(full(p)), { recursive: true }); if (c === 'data:') { const from = gone.find(g => path.basename(g) === path.basename(p) && plan.files.get(g) === 'data:' && !put.done?.has(g)); (put.done ||= new Set()).add(from); await fs.copyFile(full(from), full(p)); } else { const was = ws.kitFiles?.get(p)?.t ?? '', crlf = was.includes('\r\n') && !c.includes('\r\n'); await fs.writeFile(full(p), crlf ? c.replace(/\n/g, '\r\n') : c, 'utf8'); } }
  for (const p of gone) await fs.rm(full(p), { force: true }); for (const d of [...new Set(gone.map(p => path.dirname(full(p))))].sort((x, y) => y.length - x.length)) for (let k = d; k.length > ws.root.length; k = path.dirname(k)) if (!await fs.rmdir(k).then(() => true, () => false)) break; // โฟลเดอร์ที่ว่างแล้ว
  for (const [p] of put) { const f = full(p); if (ws.seen.has(f) || gone.length) ws.seen.set(f, await ws.mtime(f)); const s = /\.[cm]?js$|\.py$|\.json$/.test(p) && bad.length < 5 ? await ws.syntax(f, { auto: true }).catch(() => '') : ''; if (s) bad.push(s); }
  return plan.text + (bad.length ? '\n' + bad.join('\n') : '');
}

// ---------- เทสต์เฉพาะที่เกี่ยว ----------
const clean = () => { const e = { ...process.env, CI: '1', NO_COLOR: '1' }; delete e.NODE_TEST_CONTEXT; delete e.FORCE_COLOR; return e; }; // NODE_TEST_CONTEXT ติดมา = node --test ข้ามทุกไฟล์แล้วบอกว่าผ่าน
const run = (cmd, args, { cwd, timeout = 3e5, env = {}, signal } = {}) => new Promise(ok => { const t0 = Date.now(), c = execFile(cmd, args, { cwd, timeout, maxBuffer: 3e7, windowsHide: true, signal, shell: process.platform === 'win32' && !/\.exe$|^(?:node|git)$/i.test(cmd), env: { ...clean(), ...env } }, (e, a, b) => ok({ code: e ? (typeof e.code === 'number' ? e.code : e.killed ? 124 : e.code === 'ENOENT' ? 127 : 1) : 0, out: String(a || '') + (b ? '\n' + b : ''), std: String(a || ''), ms: Date.now() - t0, late: !!e?.killed })); c.stdin?.end(); });
/** ไฟล์ที่งานนี้แก้ → Map(พาธ → เนื้อหาก่อนแก้ | null = ไฟล์ใหม่) · ไม่ได้แก้ผ่านเครื่องมือ = ใช้ที่ยังไม่ commit ใน git */
async function changesOf(ws) {
  const m = new Map(); for (const h of ws.hist) { const rel = fwd(path.relative(ws.root, h.a)); if (!rel.startsWith('..') && !m.has(rel)) m.set(rel, h.buf); } if (m.size) return m;
  const g = await run('git', ['status', '--porcelain', '-uall', '--no-renames', '-z'], { cwd: ws.root, timeout: 15e3 }); if (g.code) return m; const top = (await run('git', ['rev-parse', '--show-prefix'], { cwd: ws.root, timeout: 5e3 })).out.trim();
  for (const l of g.out.split('\0').filter(Boolean).slice(0, 200)) { const p = l.slice(3); if (!p.startsWith(top)) continue; const b = l.startsWith('??') ? null : await new Promise(ok => execFile('git', ['show', 'HEAD:' + p], { cwd: ws.root, encoding: 'buffer', maxBuffer: 5e6 }, (e, o) => ok(e ? null : o))); m.set(p.slice(top.length), b); } return m;
}
/** ตัวเลือกที่โปรเจกต์ใส่ให้ตัวรันเทสต์ในสคริปต์ test (mocha --import=tsx, jest --config x): รันเฉพาะไฟล์ก็ต้องใช้ชุดเดียวกัน */
function flagsIn(t, name) {
  const m = new RegExp(`(?:^|[\\s/])${name}\\s+([^&|;]*)`).exec(t), out = [], w = (m?.[1] || '').match(/"[^"]*"|'[^']*'|\S+/g) || []; for (let i = 0; i < w.length; i++) { if (!w[i].startsWith('-') || /^--(?:watch\w*|coverage\S*|bail\S*|passWithNoTests|run|ui|silent|update\S*)$|^-(?:w|u|b)$/.test(w[i])) continue; out.push(w[i].replace(/["']/g, '')); if (/^(?:-r|-c|-R|--(?:require|import|config|loader|project|env|environment|extension|spec|selectProjects|preset|ui|timeout|root|dir|pool|reporter|experimental-loader))$/.test(w[i]) && w[i + 1] && !w[i + 1].startsWith('-')) out.push(w[++i].replace(/["']/g, '')); } return out;
}
/** คำสั่งรันเทสต์ของโปรเจกต์: [[โปรแกรม, อาร์กิวเมนต์, ป้าย], …] */
function commandsFor(files, list, all) {
  let pkg = {}; try { pkg = JSON.parse(files.get('package.json') || '{}'); } catch { /* package.json เสีย */ } const t = String(pkg.scripts?.test || ''), dep = { ...pkg.dependencies, ...pkg.devDependencies }, by = re => list.filter(p => re.test(p)), js = by(/\.[cm]?[jt]sx?$/), out = [], npx = (x, ...a) => out.push(['npx', ['--no-install', x, ...a], `${x} ${a.join(' ')}`]);
  if (js.length || (all && t && !/no test specified/.test(t))) {
    const play = js.filter(p => /@playwright\/test/.test(files.get(p) || '')), unit = js.filter(p => !play.includes(p)), nodeT = unit.every(p => /["']node:test["']/.test(files.get(p) || ''));
    if (all) out.push(['npm', ['test', '--silent'], 'npm test']); else if (!unit.length) { /* มีแต่ playwright */ } else if (/vitest/.test(t) || (dep.vitest && !nodeT)) npx('vitest', 'run', ...flagsIn(t, 'vitest(?:\\s+run)?'), ...unit); else if (/react-scripts/.test(t)) npx('react-scripts', 'test', '--watchAll=false', ...unit); else if (/\bjest\b/.test(t) || (dep.jest && !nodeT)) { if (/NODE_OPTIONS=/.test(t) && !/&&|\||;/.test(t)) out.push(['npm', ['test', '--silent', '--', ...unit], `npm test -- ${unit.join(' ')}`]); else npx('jest', ...flagsIn(t, 'jest'), ...unit); } else if (/\bmocha\b/.test(t) || (dep.mocha && !nodeT)) npx('mocha', ...flagsIn(t, 'mocha'), ...unit); else if (/\bava\b/.test(t)) npx('ava', ...unit);
    else { const fl = (/\bnode\s+(.*?--test\b[^&|;]*)/.exec(t)?.[1] || '').split(/\s+/).filter(x => /^--(?!test$|test-(?:force-exit|reporter|concurrency))/.test(x) && !/coverage/.test(x)); out.push(['node', [...fl, '--test', ...unit], `node ${[...fl, '--test', ...unit].join(' ')}`]); }
    if (!all && play.length) npx('playwright', 'test', ...play);
  }
  const py = by(/\.py$/); if (py.length || (all && !out.length && [...files.keys()].some(p => /(?:^|\/)test_\w+\.py$/.test(p)))) out.push([PY, ['-m', 'pytest', '-q', '--no-header', '--tb=short', ...(all ? [] : py)], `pytest ${py.join(' ')}`.trim()]);
  const go = by(/_test\.go$/); if (go.length || (all && files.has('go.mod'))) { const d = all ? ['./...'] : [...new Set(go.map(p => './' + path.posix.dirname(p)))]; out.push(['go', ['test', ...d], `go test ${d.join(' ')}`]); }
  if (files.has('Cargo.toml') && (all || [...files.keys()].some(p => /\.rs$/.test(p) && list.includes(p)))) out.push(['cargo', ['test', '--quiet'], 'cargo test']); const php = by(/\.php$/), rb = by(/\.rb$/); if (php.length) out.push([path.join('vendor', 'bin', 'phpunit'), php, 'phpunit']); if (rb.length) out.push(['bundle', ['exec', 'rspec', ...rb], 'rspec']); return out;
}
/** โฟลเดอร์ชั่วคราวที่เป็นโปรเจกต์ก่อนแก้ (แพ็กเกจที่ติดตั้งไว้ใช้ตัวเดิมผ่านลิงก์) · ใหญ่เกิน = null */
async function oldCopy(ws, changed) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kyber-before-')), links = []; let n = 0, size = 0, big = false;
  await ws.walk(ws.root, async (f, isDir) => { if (isDir || big) return !big; const st = await fs.stat(f).catch(() => null); if (!st) return; if (++n > 8000 || (size += st.size) > 1.5e8) { big = true; return false; } const to = path.join(dir, path.relative(ws.root, f)); await fs.mkdir(path.dirname(to), { recursive: true }); await fs.copyFile(f, to).catch(() => {}); });
  const end = async () => { for (const l of links) await fs.unlink(l).catch(() => fs.rmdir(l).catch(() => {})); await fs.rm(dir, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 }).catch(() => {}); /* Windows: โปรแกรมที่เพิ่งจบยังจับไฟล์อยู่ครู่หนึ่ง */ }; if (big) { await end(); return null; }
  for (const x of LINKED) if (await fs.stat(path.join(ws.root, x)).then(s => s.isDirectory(), () => false)) { const l = path.join(dir, x); await fs.symlink(path.join(ws.root, x), l, 'junction').then(() => links.push(l), () => {}); }
  for (const f of await fs.readdir(ws.root).catch(() => [])) if (/^\.(?!git$|kyber-tmp$)[\w.-]+$/.test(f)) { const st = await fs.stat(path.join(ws.root, f)).catch(() => null); if (st?.isFile() && st.size < 1e6) await fs.copyFile(path.join(ws.root, f), path.join(dir, f)).catch(() => {}); }
  for (const [p, b] of changed) { const to = path.join(dir, p); if (b === null) await fs.rm(to, { force: true }); else { await fs.mkdir(path.dirname(to), { recursive: true }); await fs.writeFile(to, b); } } return { dir, end };
}
async function runTests(ws, a) {
  const files = await projectFiles(ws), changed = await changesOf(ws), asked = (Array.isArray(a.files) ? a.files : a.files ? [a.files] : []).map(f => relOf(ws, f)).filter(Boolean), src = asked.filter(f => !kit.isTest(f)), own = asked.filter(f => kit.isTest(f) && files.has(f)), touched = asked.length ? src : [...changed.keys()], near = a.all ? { run: [], more: 0 } : kit.testsNear(files, touched), tests = a.all ? [] : [...new Set([...own, ...touched.filter(p => kit.isTest(p) && files.has(p)), ...near.run])].slice(0, 40), any = [...files.keys()].filter(kit.isTest).length;
  const ts = !a.all && files.has('tsconfig.json') && touched.some(p => /\.[cm]?tsx?$/.test(p)) && await fs.access(path.join(ws.root, 'node_modules', 'typescript')).then(() => true, () => false), cmds = [...commandsFor(files, tests, !!a.all), ...(ts ? [['npx', ['--no-install', 'tsc', '--noEmit', '--pretty', 'false'], 'tsc --noEmit']] : [])];
  if (!touched.length && !asked.length && !a.all) return `Nothing has been changed yet, so there is no test to pick. Name files, or pass all=true to run every test (${any} test files).`;
  if (!cmds.length) return `No test belongs to ${touched.slice(0, 8).join(', ') || asked.join(', ')}. ${any ? `The project has ${any} test files; all=true runs them all.` : 'The project has no tests.'}`;
  const once = async cwd => { const r = []; for (const [c, args, label] of cmds) r.push({ label, ...await run(c, args, { cwd, signal: ws.signal, timeout: Math.min(600, +a.timeout_s || 240) * 1e3 }) }); return r; }, fails = r => r.flatMap(x => kit.failuresOf(x.out)), secs = r => (r.reduce((s, x) => s + x.ms, 0) / 1000).toFixed(1);
  const now = await once(ws.root), bad = now.filter(x => x.code), head = `${a.all ? 'Every test' : `${tests.length} test file${tests.length === 1 ? '' : 's'}`} (${a.all ? any + ' files' : tests.slice(0, 12).join(', ') + (tests.length > 12 ? ' …' : '')}), ${secs(now)} s: ${now.map(x => `${x.label.slice(0, 80)} exit ${x.code}`).join(' · ')}${near.more ? `\n${near.more} more test files reach this code only through other files and did not run; all=true runs every test.` : ''}`; if (!bad.length) return `${head}\nAll pass.`;
  const missing = bad.filter(x => x.code === 127 || /could not determine executable|No module named pytest|command not found|npm error canceled/i.test(x.out)); if (missing.length === bad.length) return `Error: the test program is not installed (${missing.map(x => x.label.split(' ')[0]).join(', ')}). ${await needPackages(ws, missing[0].out) || 'Install the packages of the project first, then call this again.'}\n${missing[0].out.trim().slice(-600)}`;
  const need = await needPackages(ws, bad[0].out); if (need) return `Error: the tests could not run (${bad[0].label}). ${need}`;
  let list = fails(now), tail = bad.filter(x => !kit.failuresOf(x.out).length).map(x => `${x.label}: exit ${x.code}${x.late ? ' (stopped: took too long)' : ''}\n${x.out.trim().slice(-1800)}`).join('\n\n'), note = '';
  if (list.length && changed.size) { const c = await oldCopy(ws, changed); if (c) { try { const n = kit.newFailures(fails(await once(c.dir)), list); note = n.old.length ? `\n\nFailed before your change too (${n.old.length}, not from this work): ${n.old.slice(0, 15).map(x => x.name).join(' · ')}` : ''; if (n.fixed.length) note += `\nFixed by your change: ${n.fixed.slice(0, 10).join(' · ')}`; list = n.fresh; } finally { await c.end(); } } else note = '\n\n(The project is too big to run the version from before your change, so older failures may be in this list.)'; }
  return `${head}\n${list.length ? `${list.length} new failure${list.length > 1 ? 's' : ''}:\n\n${list.slice(0, 12).map(x => x.why || x.name).join('\n\n')}${list.length > 12 ? `\n\n…and ${list.length - 12} more: ${list.slice(12, 40).map(x => x.name).join(' · ')}` : ''}` : tail ? 'It stopped with an error:' : 'Nothing new is broken.'}${tail ? '\n\n' + tail : ''}${note}`;
}

// ---------- ยิง API ที่เพิ่งเขียน: เปิดเซิร์ฟเวอร์จริงในเครื่อง เรียกเฉพาะ 127.0.0.1 แล้วปิดให้ ----------
const freePort = () => new Promise((ok, no) => { const s = net.createServer(); s.once('error', no); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const opens = port => Promise.any(['127.0.0.1', '::1'].map(host => new Promise((ok, no) => { const s = net.connect({ port, host }, () => { s.destroy(); ok(host); }); s.on('error', no); s.setTimeout(1500, () => { s.destroy(); no(new Error('slow')); }); }))).catch(() => '');
/** คำสั่งเปิดเซิร์ฟเวอร์ของโปรเจกต์ · เดาไม่ได้ = '' */
function startOf(files) {
  let pkg = {}; try { pkg = JSON.parse(files.get('package.json') || '{}'); } catch { /* package.json เสีย */ } const s = pkg.scripts || {}; for (const k of ['start', 'dev', 'serve', 'server']) if (s[k] && !/^\s*(?:vite|webpack|parcel|react-scripts)\b/.test(s[k])) { if (k === 'start' && /\bnext start\b|\bnode\s+(?:dist|build)\//.test(s[k]) && s.dev) continue; return 'npm run ' + k; }
  if (files.has('manage.py')) return PY + ' manage.py runserver 127.0.0.1:$PORT --noreload'; const py = [...files].filter(([p]) => /\.py$/.test(p) && !kit.isTest(p)); for (const [p, t] of py) { const m = /^(\w+)\s*=\s*FastAPI\(/m.exec(t); if (m) return `${PY} -m uvicorn ${p.replace(/\.py$/, '').split('/').join('.')}:${m[1]} --host 127.0.0.1 --port $PORT`; } for (const [p, t] of py) if (/=\s*Flask\(/.test(t)) return `${PY} -m flask --app ${p} run --host 127.0.0.1 --port $PORT`;
  const js = [...files].find(([p, t]) => /\.[cm]?js$/.test(p) && !kit.isTest(p) && /\.listen\(\s*(?:process\.env|\d|port)/i.test(t)); if (js) return 'node ' + js[0]; if (files.has('go.mod') && files.has('main.go')) return 'go run .'; if (files.has('artisan')) return 'php artisan serve --port=$PORT'; return '';
}
function startServer(ws, cmd, port, env = {}) {
  const win = process.platform === 'win32', line = cmd.replace(/\$PORT\b|%PORT%/g, String(port)), log = { t: '' }, p = spawn(line, { cwd: homeOf(ws), shell: true, detached: !win, windowsHide: true, env: { ...clean(), CI: '', PORT: String(port), BROWSER: 'none', PYTHONUNBUFFERED: '1', ...env } }); p.stdin?.end(); for (const s of [p.stdout, p.stderr]) s.on('data', d => { log.t = (log.t + d).slice(-60000); }); p.on('error', e => { log.t += '\n' + e.message; log.code = 127; }); p.on('exit', c => { log.code = c ?? 1; });
  return { log, line, stop: () => new Promise(ok => { if (log.code != null && win) return ok(); p.once('close', ok); setTimeout(ok, 3000).unref?.(); try { if (win) execFile('taskkill', ['/pid', String(p.pid), '/T', '/F'], () => {}); else process.kill(-p.pid, 'SIGTERM'); } catch { return ok(); } if (!win) setTimeout(() => { try { process.kill(-p.pid, 'SIGKILL'); } catch { /* จบแล้ว */ } }, 1500).unref?.(); }) };
}
/** เปิดเซิร์ฟเวอร์ของโปรเจกต์แล้วรอจนเรียกได้ → { srv, base, port } | { srv, error } · คนเรียกต้องสั่ง srv.stop() */
/** เปิดไม่ขึ้นเพราะยังไม่ได้ติดตั้งแพ็กเกจ = บอกคำสั่งติดตั้งของโปรเจกต์นี้ แล้วให้เรียกซ้ำ (เดิมโมเดลเห็นแต่ข้อความผิดพลาดยาว ๆ แล้วเลิกใช้เครื่องมือ) */
async function needPackages(ws, text) {
  const t = String(text).replace(/\u001b\[[\d;]*m/g, ''), py = /No module named '?([\w.]+)'?/.exec(t), m = py || /Cannot find (?:package|module) '([^'.\/\\][^'\\:]*)'/.exec(t) || /(?:^|\n)(?:\/bin\/)?(?:ba)?sh: (?:line )?(?:\d+: )?([\w@./-]+): (?:command )?not found/.exec(t) || /'([\w.-]+)' is not recognized as an internal/.exec(t); if (!m) return '';
  const has = f => fs.access(path.join(ws.root, f)).then(() => true, () => false); let cmd = '';
  if (py) cmd = await has('requirements.txt') ? PY + ' -m pip install -r requirements.txt' : await has('uv.lock') ? 'uv sync' : await has('poetry.lock') ? 'poetry install' : ''; else if (await has('package.json')) cmd = await has('pnpm-lock.yaml') ? 'pnpm install' : await has('yarn.lock') ? 'yarn install' : await has('bun.lock') || await has('bun.lockb') ? 'bun install' : await has('package-lock.json') ? 'npm ci' : 'npm install';
  if (!cmd || (!py && await has(path.join('node_modules', ...m[1].split('/').slice(0, m[1][0] === '@' ? 2 : 1))))) return ''; return `${m[1]} is missing: the packages of this project are not installed here. Run \`${cmd}\` once, then make this same call again; it does the whole job, do not do it by hand.`;
}
async function openServer(ws, start, a, env) {
  let port = Math.floor(+a.port) || await freePort(), host = ''; if (+a.port && await opens(port)) return { srv: null, error: `Error: port ${port} is already in use. Pass url to call the server that runs there, or leave port out.` }; const srv = startServer(ws, start, port, env);
  for (const end = Date.now() + 1000 * Math.min(180, +a.timeout_s || 60); !host && Date.now() < end && srv.log.code == null && !ws.signal?.aborted;) { await new Promise(r => setTimeout(r, 150)); host = await opens(port); if (!host) for (const m of srv.log.t.replace(/\u001b\[[\d;]*m/g, '').matchAll(/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]|\bport)\D{0,3}(\d{2,5})\b/gi)) { const h = +m[1] !== port && await opens(+m[1]); if (h) { host = h; port = +m[1]; } } }
  if (host) return { srv, port, base: `http://${host === '::1' ? '[::1]' : host}:${port}` }; const need = srv.log.code != null && await needPackages(ws, srv.log.t); return need ? { srv, error: `Error: the server did not start (${srv.line}). ${need}` } : { srv, error: `Error: the server did not start (${srv.line})${srv.log.code != null ? `, it stopped with code ${srv.log.code}` : ': nothing listens after a minute'}.\n${srv.log.t.trim().slice(-2500)}` };
}
/** ให้มาทั้ง url และ start: มีเซิร์ฟเวอร์ตอบที่ url อยู่แล้วก็ใช้ตัวนั้น ไม่มีก็เปิดเองด้วย start */
const alive = async base => { const u = new URL(base), p = +u.port || 80; return !!await opens(p); };
async function apiPlan(ws, a) {
  const list = api.reqsOf(a.requests); if (!list.length) return { error: 'give requests, for example [{"method":"POST","path":"/api/todos","body":{"title":"milk"},"expect":{"status":201},"keep":{"id":"id"}},{"path":"/api/todos/{{id}}"}]' };
  if (a.url) { let u; try { u = new URL(a.url); } catch { /* ไม่ใช่ URL */ } if (!u || !/^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) || u.protocol !== 'http:') return { error: 'url must be a server on this computer, e.g. http://localhost:3000' }; if (!a.start || await alive(u.origin)) return { list, base: u.origin }; }
  const start = String(a.start || '').trim() || startOf(await projectFiles(ws)); return start ? { list, start } : { error: 'no command that starts the server was found. Pass start, e.g. "node server.js" (it gets the port in PORT).' };
}
async function tryApi(ws, a, plan) {
  let srv = null, base = plan.base, port = 0; const t0 = Date.now();
  try {
    if (!base) { const o = await openServer(ws, plan.start, a); srv = o.srv; if (o.error) return o.error; ({ base, port } = o); }
    const send = async o => { const t = Date.now(); try { const r = await fetch(base + o.path, { method: o.method, headers: o.headers, body: o.body ?? undefined, redirect: 'manual', signal: AbortSignal.timeout(20e3) }), x = await r.text(); return { status: r.status, type: r.headers.get('content-type') || '', text: x.slice(0, 200000), ms: Date.now() - t, cookies: r.headers.getSetCookie?.() || [] }; } catch (e) { return { err: e.name === 'TimeoutError' ? 'no answer after 20 seconds' : 'no answer: ' + (e.cause?.code || e.message) }; } };
    const r = await api.runReqs(plan.list, send, { probe: a.probe !== false, until: t0 + 170e3 }), bad = r.out.filter(x => x.bad?.length).length, good = r.out.filter(x => !x.skip && !x.bad.length).map(x => plan.list[r.out.indexOf(x)]); let kept = '';
    if (a.save && good.length) { const p = api.testPath(a.save), w = await ws.call('write_file', { path: p, content: api.apiTest(good, { start: plan.start || '', port: +new URL(base).port || port }) }); kept = /^Error/.test(typeof w === 'string' ? w : '') ? `\n\nThe test was not saved: ${w}` : `\n\nSaved ${good.length} request${good.length > 1 ? 's' : ''} as a test: ${p}. Run it with: node --test ${p}`; }
    if (srv && (bad || r.odd.length)) await new Promise(ok => setTimeout(ok, 200)); // บันทึกของเซิร์ฟเวอร์อาจมาช้ากว่าคำตอบ
    return api.apiText(r, { how: srv ? `started with ${srv.line}, stopped again` : base, logs: srv && (bad || r.odd.length) ? srv.log.t.slice(-2500) : '' }) + kept;
  } finally { await srv?.stop(); }
}

// ---------- เครื่องมือที่ทำงานบน Kyber: ส่งเฉพาะไฟล์ที่ต้องใช้ เก็บ 2 ชั่วโมงแล้วลบ (upfiles.js ของเว็บ) ----------
const PAGES = /\.(?:html?|css|m?js|json|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|webmanifest|glb|gltf|bin)$/i, SECRET = /(?:^|\/)\.env(?!\.example|\.sample)/;
/** Map(พาธ → Buffer) → .tar.gz */
function tarGz(files) {
  const out = [], head = (name, size, type) => { const b = Buffer.alloc(512), n = Buffer.from(name); n.copy(b, 0, 0, 100); b.write('0000644\0', 100); b.write('0000000\0', 108); b.write('0000000\0', 116); b.write(size.toString(8).padStart(11, '0') + ' ', 124); b.write('00000000000 ', 136); b.write('        ', 148); b.write(type, 156); b.write('ustar\u000000', 257); let s = 0; for (const x of b) s += x; b.write(s.toString(8).padStart(6, '0') + '\0 ', 148); return b; }, body = d => { out.push(d, Buffer.alloc((512 - d.length % 512) % 512)); };
  for (const [p, d] of files) { const n = Buffer.from(p); if (n.length > 99) { const l = Buffer.concat([n, Buffer.from([0])]); out.push(head('././@LongLink', l.length, 'L')); body(l); } out.push(head(p, d.length, '0')); body(d); } out.push(Buffer.alloc(1024)); return require('zlib').gzipSync(Buffer.concat(out));
}
async function pack(ws, dir, want) { const m = new Map(); let n = 0; await ws.walk(dir, async (f, isDir) => { if (isDir) return; const rel = fwd(path.relative(dir, f)); if (SECRET.test(rel) || !want(rel)) return; const st = await fs.stat(f).catch(() => null); if (!st || st.size > 3e6) return; if (m.size >= 800 || (n += st.size) > 35e6) return false; const b = await fs.readFile(f).catch(() => null); if (b) m.set(rel, b); }); return m; }
function kyber(ws) {
  const k = ws.kyber, key = typeof k?.key === 'function' ? k.key() : k?.key; if (!k?.site || !key) return null; const f = k.fetch || fetch;
  const rpc = async (method, params) => { const r = await f(k.site + '/v1/mcp', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: ws.signal }), d = await r.json().catch(() => ({})); if (!r.ok || d.error) throw new Error(d.error?.message || 'status ' + r.status); return d.result; };
  const sendRaw = async body => { const { url } = await rpc('kyber/upload'); if (!url) throw new Error('sending files is not available now'); const r = await f(url, { method: 'POST', body, signal: ws.signal }); if (!r.ok) throw new Error((await r.text()).trim()); };
  return { sendRaw, send: files => sendRaw(tarGz(files)), tool: async (name, args) => { const r = await rpc('tools/call', { name, arguments: args }), l = r.content || [], t = l.filter(x => x.type === 'text').map(x => x.text).join('\n').replace(/\n\nThis was done on the \d+ files sent[\s\S]*$/, ''); return { text: r.isError && !/^Error/.test(t) ? 'Error: ' + t : t, images: l.filter(x => x.type === 'image').map(x => x.data) }; } };
}
/** ของที่จะส่ง: { files, was, say } · say = บรรทัดที่ผู้ใช้เห็นตอนขออนุญาต ('' = ไม่ส่งไฟล์) */
async function kyberPlan(ws, name, a, { needs = '', picture = false } = {}) {
  if (picture) { // รูปที่หน้าควรเหมือน: ส่งรูปก่อน แล้วค่อยดูว่าต้องส่งหน้าเว็บด้วยไหม
    if (!a.picture && !a.picture_url) return { error: 'give picture: the image file in this project the page should look like (or picture_url)' }; let pic = null; if (a.picture) { const f = ws.abs(a.picture); pic = await fs.readFile(f).catch(() => null); if (!pic) return { error: `no picture at ${a.picture}` }; if (!/\.(?:png|jpe?g|webp)$/i.test(f) || pic.length > 9e6) return { error: 'picture must be a PNG, JPEG or WebP file under 9 MB' }; }
    const p = a.measure === true ? { say: '' } : await kyberPlan(ws, name, a); return p.error ? p : { ...p, pic, say: p.say || 'ส่งรูปไปเทียบที่ Kyber (เก็บ 2 ชั่วโมงแล้วลบ)' };
  }
  if (name === 'find_model') return { say: '' };
  if (name === 'shrink_model' || name === 'print_file' && /\.(?:glb|gltf)$/i.test(String(a.file || ''))) { // โมเดลหนึ่งไฟล์: .glb ส่งตรง · .gltf ไปพร้อมไฟล์ที่มันอ้าง
    if (/^https?:\/\//i.test(String(a.url || a.file || ''))) return { say: '' }; if (!a.file) return { error: 'give file: the .glb or .gltf in this project (or url)' }; const f = ws.abs(a.file), b = ws.inside(f) ? await fs.readFile(f).catch(() => null) : null; if (!b) return { error: `no file at ${a.file} in this folder` }; if (b.length > 12e6) return { error: 'the model is over 12 MB. Put it on the web and give url (up to 25 MB).' };
    const say = `ส่งโมเดล ${path.basename(f)} ไปที่ Kyber (เก็บ 2 ชั่วโมงแล้วลบ)`; if (/\.glb$/i.test(f)) return { raw: b, args: { file: 'model.glb' }, say }; return { files: await pack(ws, path.dirname(f), p => /\.(?:gltf|bin|png|jpe?g|webp)$/i.test(p)), args: { file: path.basename(f) }, say };
  }
  if (name === 'print_file' && /^https?:\/\//i.test(String(a.file || ''))) return { say: '' };
  if (needs === 'code') { const dir = ws.abs(a.folder || '.'); if (!ws.inside(dir)) return { error: 'folder must be inside the working folder' }; const files = await pack(ws, dir, p => !!kit.kindOf(p) || TEXTY.test(p) || /\.(?:html?|css)$/i.test(p)); return files.size ? { files, say: `ส่งโค้ด ${files.size} ไฟล์ไปตรวจที่ Kyber (ไม่รวม .env · เก็บ 2 ชั่วโมงแล้วลบ)` } : { error: 'no code was found in that folder' }; }
  if (name === 'site_errors' || name === 'site_style' || /^https?:\/\//i.test(String(a.url || ''))) { if (/^(?:https?:\/\/)?(?:localhost|127\.|\[::1\]|0\.0\.0\.0)/i.test(String(a.url || ''))) return { error: 'this measures from the internet, where localhost cannot be opened. Leave url out and give folder: the folder with index.html (for a project with a build step, build it first and give dist).' }; return { say: '' }; }
  if (name === 'try_sql') { if (a.schema || /\bcreate\s+table\b/i.test(String(a.sql || ''))) return { say: '' }; const all = await projectFiles(ws), files = new Map([...all].filter(([p, t]) => /\.sql$/i.test(p) || (/\.(?:[cm]?[jt]sx?|py|php|prisma)$/i.test(p) && !kit.isTest(p) && /\bcreate\s+table\b/i.test(t))).map(([p, t]) => [p, Buffer.from(t)])); return files.size ? { files, say: `ส่งไฟล์โครงตาราง ${files.size} ไฟล์ไปลองบนฐานข้อมูลจำลองของ Kyber (เก็บ 2 ชั่วโมงแล้วลบ)` } : { error: 'no CREATE TABLE statements were found in this project. Pass them in schema.' }; }
  if (name === 'try_migration') { // โครงตารางกับไฟล์เปลี่ยนโครงสร้าง และเฉพาะโค้ดที่เอ่ยชื่อที่กำลังจะเปลี่ยน (ใช้บอกว่าโค้ดไหนยังใช้ชื่อเดิม)
    const all = await projectFiles(ws), DB = /\.(?:sql|prisma)$|(?:^|\/)(?:migrations?|migrate|drizzle|alembic)\//i, sql = [...all].filter(([p, t]) => DB.test(p) || (kit.kindOf(p) && !kit.isTest(p) && /\bcreate\s+table\b/i.test(t))); if (!sql.length && !(a.up && (a.schema || a.data))) return { error: 'no migration or CREATE TABLE statements were found in this project. Pass them in schema, and the change in up.' };
    const said = [a.up, a.down, ...(a.up ? [] : sql.map(([, t]) => t))].join('\n'), names = new Set([...said.matchAll(/\b(?:drop|rename|alter|modify|change)\b[^;]*/gi)].flatMap(m => m[0].match(/[A-Za-z_]\w{2,}/g) || []).filter(x => !/^(?:drop|rename|alter|modify|change|table|column|add|set|not|null|default|type|using|cascade|exists|constraint|index|integer|text|varchar|boolean|timestamp|with|time|zone|the|and)$/i.test(x))), uses = names.size ? [...all].filter(([p, t]) => kit.kindOf(p) && !sql.some(([q]) => q === p) && (t.match(/[A-Za-z_]\w{2,}/g) || []).some(x => names.has(x))) : [];
    const files = new Map([...sql, ...uses.slice(0, 300)].map(([p, t]) => [p, Buffer.from(t)])); return files.size ? { files, say: `ส่งไฟล์โครงตาราง ${sql.length} ไฟล์ กับโค้ดที่ใช้ชื่อเหล่านั้น ${Math.min(300, uses.length)} ไฟล์ ไปซ้อมบนฐานข้อมูลจำลองของ Kyber (เก็บ 2 ชั่วโมงแล้วลบ)` } : { say: '' };
  }
  const dir = ws.abs(a.folder || '.'); if (!ws.inside(dir)) return { error: 'folder must be inside the working folder' }; const files = await pack(ws, dir, p => PAGES.test(p)); if (![...files.keys()].some(p => /\.html?$/i.test(p))) return { error: 'no HTML page was found there. For a project with a build step, build it first and give folder (dist, build or out).' };
  let was = null; if (name === 'compare_pages') { const ch = new Map(), base = fwd(path.relative(ws.root, dir)); for (const [p, b] of await changesOf(ws)) { const rel = base ? (p.startsWith(base + '/') ? p.slice(base.length + 1) : null) : p; if (rel && PAGES.test(rel)) ch.set(rel, b); } if (!ch.size) return { error: 'no page file, CSS or script has been changed yet in this folder, so there is nothing to compare.' }; was = new Map(files); for (const [p, b] of ch) if (b === null) was.delete(p); else was.set(p, Buffer.from(b)); }
  return { files, was, say: `ส่งไฟล์หน้าเว็บ ${files.size} ไฟล์ไปเปิดในเบราว์เซอร์ของ Kyber (เก็บ 2 ชั่วโมงแล้วลบ)` };
}
async function kyberTool(ws, name, a, plan) {
  const k = kyber(ws); if (!k) return 'Error: this tool needs a Kyber key. Sign in first.'; const { folder: _, picture: _p, ...rest } = a, args = { ...rest, ...plan?.args };
  try { if (plan.was) { await k.send(plan.was); await k.tool(name, { reset: true }); } if (plan.files) await k.send(plan.files); if (plan.raw) await k.sendRaw(plan.raw); if (plan.pic) await k.sendRaw(plan.pic); return await k.tool(name, args); } catch (e) { return 'Error: ' + String(e.message).slice(0, 300); }
}

module.exports = { openServer, alive, clean, startOf, apiPlan, tryApi, tarGz, kyberPlan, kyberTool, projectFiles, codeMap, changePlan, changeAll, runTests, changesOf, commandsFor, oldCopy, run, relOf, homeOf, PY, spawn, net };
