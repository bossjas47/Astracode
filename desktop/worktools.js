// เครื่องมือที่มองทั้งโปรเจกต์ ใช้ในแอปคอมและ Kyber Cloud (ตัวอ่านโค้ดอยู่ใน codekit.js ซึ่งเว็บใช้ตัวเดียวกัน)
// code_map: อะไรอยู่ที่ไหน ใครเรียก · change_all: เปลี่ยนชื่อ/ย้าย/แทนทั้งโปรเจกต์ · run_tests: เทสต์เฉพาะที่เกี่ยว บอกเฉพาะที่เพิ่งพัง · try_api: เปิดเซิร์ฟเวอร์แล้วยิง API จริง เก็บเป็นเทสต์
const fs = require('fs/promises'), path = require('path'), os = require('os'), net = require('net');
const { execFile, spawn } = require('child_process');
const kit = require('./codekit');
const TEXTY = /\.(?:json|jsonc|md|mdx|txt|ya?ml|toml|xml|svg|graphql|gql|sh|bat|ini|cfg|conf|env\.example|prisma|proto|gradle|properties)$|(?:^|\/)(?:Dockerfile|Makefile|Procfile|\.env\.example)$/i;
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
const relOf = (ws, p) => (p == null || p === '' ? '' : fwd(path.relative(ws.root, ws.abs(p))).replace(/^\.$/, ''));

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
const run = (cmd, args, { cwd, timeout = 3e5, env = {}, signal } = {}) => new Promise(ok => { const t0 = Date.now(), c = execFile(cmd, args, { cwd, timeout, maxBuffer: 3e7, windowsHide: true, signal, shell: process.platform === 'win32' && !/\.exe$|^node$/i.test(cmd), env: { ...clean(), ...env } }, (e, a, b) => ok({ code: e ? (typeof e.code === 'number' ? e.code : e.killed ? 124 : e.code === 'ENOENT' ? 127 : 1) : 0, out: String(a || '') + (b ? '\n' + b : ''), ms: Date.now() - t0, late: !!e?.killed })); c.stdin?.end(); });
/** ไฟล์ที่งานนี้แก้ → Map(พาธ → เนื้อหาก่อนแก้ | null = ไฟล์ใหม่) · ไม่ได้แก้ผ่านเครื่องมือ = ใช้ที่ยังไม่ commit ใน git */
async function changesOf(ws) {
  const m = new Map(); for (const h of ws.hist) { const rel = fwd(path.relative(ws.root, h.a)); if (!rel.startsWith('..') && !m.has(rel)) m.set(rel, h.buf); } if (m.size) return m;
  const g = await run('git', ['status', '--porcelain', '-uall', '--no-renames', '-z'], { cwd: ws.root, timeout: 15e3 }); if (g.code) return m; const top = (await run('git', ['rev-parse', '--show-prefix'], { cwd: ws.root, timeout: 5e3 })).out.trim();
  for (const l of g.out.split('\0').filter(Boolean).slice(0, 200)) { const p = l.slice(3); if (!p.startsWith(top)) continue; const b = l.startsWith('??') ? null : await new Promise(ok => execFile('git', ['show', 'HEAD:' + p], { cwd: ws.root, encoding: 'buffer', maxBuffer: 5e6 }, (e, o) => ok(e ? null : o))); m.set(p.slice(top.length), b); } return m;
}
/** คำสั่งรันเทสต์ของโปรเจกต์: [[โปรแกรม, อาร์กิวเมนต์, ป้าย], …] */
function commandsFor(files, list, all) {
  let pkg = {}; try { pkg = JSON.parse(files.get('package.json') || '{}'); } catch { /* package.json เสีย */ } const t = String(pkg.scripts?.test || ''), dep = { ...pkg.dependencies, ...pkg.devDependencies }, by = re => list.filter(p => re.test(p)), js = by(/\.[cm]?[jt]sx?$/), out = [], npx = (x, ...a) => out.push(['npx', ['--no-install', x, ...a], `${x} ${a.join(' ')}`]);
  if (js.length || (all && t && !/no test specified/.test(t))) {
    const play = js.filter(p => /@playwright\/test/.test(files.get(p) || '')), unit = js.filter(p => !play.includes(p)), nodeT = unit.every(p => /["']node:test["']/.test(files.get(p) || ''));
    if (all) out.push(['npm', ['test', '--silent'], 'npm test']); else if (!unit.length) { /* มีแต่ playwright */ } else if (/vitest/.test(t) || (dep.vitest && !nodeT)) npx('vitest', 'run', ...unit); else if (/react-scripts/.test(t)) npx('react-scripts', 'test', '--watchAll=false', ...unit); else if (/\bjest\b/.test(t) || (dep.jest && !nodeT)) npx('jest', ...unit); else if (/\bmocha\b/.test(t) || (dep.mocha && !nodeT)) npx('mocha', ...unit); else if (/\bava\b/.test(t)) npx('ava', ...unit);
    else { const fl = (/\bnode\s+(.*?--test\b[^&|;]*)/.exec(t)?.[1] || '').split(/\s+/).filter(x => /^--(?!test$|test-(?:force-exit|reporter|concurrency))/.test(x)); out.push(['node', [...fl, '--test', ...unit], `node ${[...fl, '--test', ...unit].join(' ')}`]); }
    if (!all && play.length) npx('playwright', 'test', ...play);
  }
  const py = by(/\.py$/); if (py.length || (all && !out.length && [...files.keys()].some(p => /(?:^|\/)test_\w+\.py$/.test(p)))) out.push(['python3', ['-m', 'pytest', '-q', '--no-header', '--tb=short', ...(all ? [] : py)], `pytest ${py.join(' ')}`.trim()]);
  const go = by(/_test\.go$/); if (go.length || (all && files.has('go.mod'))) { const d = all ? ['./...'] : [...new Set(go.map(p => './' + path.posix.dirname(p)))]; out.push(['go', ['test', ...d], `go test ${d.join(' ')}`]); }
  if (files.has('Cargo.toml') && (all || [...files.keys()].some(p => /\.rs$/.test(p) && list.includes(p)))) out.push(['cargo', ['test', '--quiet'], 'cargo test']); const php = by(/\.php$/), rb = by(/\.rb$/); if (php.length) out.push([path.join('vendor', 'bin', 'phpunit'), php, 'phpunit']); if (rb.length) out.push(['bundle', ['exec', 'rspec', ...rb], 'rspec']); return out;
}
/** โฟลเดอร์ชั่วคราวที่เป็นโปรเจกต์ก่อนแก้ (แพ็กเกจที่ติดตั้งไว้ใช้ตัวเดิมผ่านลิงก์) · ใหญ่เกิน = null */
async function oldCopy(ws, changed) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kyber-before-')), links = []; let n = 0, size = 0, big = false;
  await ws.walk(ws.root, async (f, isDir) => { if (isDir || big) return !big; const st = await fs.stat(f).catch(() => null); if (!st) return; if (++n > 8000 || (size += st.size) > 1.5e8) { big = true; return false; } const to = path.join(dir, path.relative(ws.root, f)); await fs.mkdir(path.dirname(to), { recursive: true }); await fs.copyFile(f, to).catch(() => {}); });
  const end = async () => { for (const l of links) await fs.unlink(l).catch(() => fs.rmdir(l).catch(() => {})); await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }; if (big) { await end(); return null; }
  for (const x of LINKED) if (await fs.stat(path.join(ws.root, x)).then(s => s.isDirectory(), () => false)) { const l = path.join(dir, x); await fs.symlink(path.join(ws.root, x), l, 'junction').then(() => links.push(l), () => {}); }
  for (const f of await fs.readdir(ws.root).catch(() => [])) if (/^\.(?!git$|kyber-tmp$)[\w.-]+$/.test(f)) { const st = await fs.stat(path.join(ws.root, f)).catch(() => null); if (st?.isFile() && st.size < 1e6) await fs.copyFile(path.join(ws.root, f), path.join(dir, f)).catch(() => {}); }
  for (const [p, b] of changed) { const to = path.join(dir, p); if (b === null) await fs.rm(to, { force: true }); else { await fs.mkdir(path.dirname(to), { recursive: true }); await fs.writeFile(to, b); } } return { dir, end };
}
async function runTests(ws, a) {
  const files = await projectFiles(ws), changed = await changesOf(ws), asked = (Array.isArray(a.files) ? a.files : a.files ? [a.files] : []).map(f => relOf(ws, f)).filter(Boolean), src = asked.filter(f => !kit.isTest(f)), own = asked.filter(f => kit.isTest(f) && files.has(f)), touched = asked.length ? src : [...changed.keys()], tests = a.all ? [] : [...new Set([...own, ...touched.filter(p => kit.isTest(p) && files.has(p)), ...kit.testsFor(files, touched)])].slice(0, 40), any = [...files.keys()].filter(kit.isTest).length;
  const ts = !a.all && files.has('tsconfig.json') && touched.some(p => /\.[cm]?tsx?$/.test(p)) && await fs.access(path.join(ws.root, 'node_modules', 'typescript')).then(() => true, () => false), cmds = [...commandsFor(files, tests, !!a.all), ...(ts ? [['npx', ['--no-install', 'tsc', '--noEmit', '--pretty', 'false'], 'tsc --noEmit']] : [])];
  if (!touched.length && !asked.length && !a.all) return `Nothing has been changed yet, so there is no test to pick. Name files, or pass all=true to run every test (${any} test files).`;
  if (!cmds.length) return `No test belongs to ${touched.slice(0, 8).join(', ') || asked.join(', ')}. ${any ? `The project has ${any} test files; all=true runs them all.` : 'The project has no tests.'}`;
  const once = async cwd => { const r = []; for (const [c, args, label] of cmds) r.push({ label, ...await run(c, args, { cwd, signal: ws.signal, timeout: Math.min(600, +a.timeout_s || 240) * 1e3 }) }); return r; }, fails = r => r.flatMap(x => kit.failuresOf(x.out)), secs = r => (r.reduce((s, x) => s + x.ms, 0) / 1000).toFixed(1);
  const now = await once(ws.root), bad = now.filter(x => x.code), head = `${a.all ? 'Every test' : `${tests.length} test file${tests.length === 1 ? '' : 's'}`} (${a.all ? any + ' files' : tests.slice(0, 12).join(', ') + (tests.length > 12 ? ' …' : '')}), ${secs(now)} s: ${now.map(x => `${x.label.slice(0, 80)} exit ${x.code}`).join(' · ')}`; if (!bad.length) return `${head}\nAll pass.`;
  const missing = bad.filter(x => x.code === 127 || /could not determine executable|No module named pytest|command not found|npm error canceled/i.test(x.out)); if (missing.length === bad.length) return `Error: the test program is not installed (${missing.map(x => x.label.split(' ')[0]).join(', ')}). Install the packages of the project first, then call this again.\n${missing[0].out.trim().slice(-600)}`;
  let list = fails(now), tail = bad.filter(x => !kit.failuresOf(x.out).length).map(x => `${x.label}: exit ${x.code}${x.late ? ' (stopped: took too long)' : ''}\n${x.out.trim().slice(-1800)}`).join('\n\n'), note = '';
  if (list.length && changed.size) { const c = await oldCopy(ws, changed); if (c) { try { const n = kit.newFailures(fails(await once(c.dir)), list); note = n.old.length ? `\n\nFailed before your change too (${n.old.length}, not from this work): ${n.old.slice(0, 15).map(x => x.name).join(' · ')}` : ''; if (n.fixed.length) note += `\nFixed by your change: ${n.fixed.slice(0, 10).join(' · ')}`; list = n.fresh; } finally { await c.end(); } } else note = '\n\n(The project is too big to run the version from before your change, so older failures may be in this list.)'; }
  return `${head}\n${list.length ? `${list.length} new failure${list.length > 1 ? 's' : ''}:\n\n${list.slice(0, 12).map(x => x.why || x.name).join('\n\n')}${list.length > 12 ? `\n\n…and ${list.length - 12} more: ${list.slice(12, 40).map(x => x.name).join(' · ')}` : ''}` : tail ? 'It stopped with an error:' : 'Nothing new is broken.'}${tail ? '\n\n' + tail : ''}${note}`;
}

module.exports = { projectFiles, codeMap, changePlan, changeAll, runTests, changesOf, commandsFor, oldCopy, run, relOf, spawn, net };
