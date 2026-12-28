// โค้ดบรรทัดไหนไม่เคยถูกเทสต์: รันเทสต์ของโปรเจกต์ตามปกติแล้วจดว่าอะไรถูกรันบ้าง ไม่ต้องติดตั้งแพ็กเกจ coverage และไม่แก้ไฟล์ของผู้ใช้
// JavaScript/TypeScript: ตัวจดถูกโหลดก่อนโปรแกรม (NODE_OPTIONS --require) ใช้ตัวนับของ V8 ในโปรเซสเดียวกัน จึงใช้ได้กับ node --test, vitest, jest, mocha, tsx · Python: ปลั๊กอินของ pytest · Go: -coverprofile ของมันเอง
const fs = require('fs/promises'), path = require('path'), os = require('os'), crypto = require('crypto');
const kit = require('./codekit'), fwd = p => String(p).split(path.sep).join('/');

const NODE_SIDE = `'use strict';
(() => { let cfg, s, T; const fs = require('fs'), path = require('path');
try { cfg = JSON.parse(process.env.KYBER_COVER || ''); T = require('worker_threads'); s = new (require('inspector').Session)(); s.connect(); } catch { return; }
const ask = (m, p) => { let r = null; s.post(m, p, (e, x) => { r = e ? null : x; }); return r; }, info = new Map(), told = new Set(), me = process.pid + '-' + T.threadId;
const fileOf = u => { try { return u.startsWith('file:') ? require('url').fileURLToPath(u.replace(/[?#].*$/, '')) : u.replace(/\\?.*$/, ''); } catch { return u; } };
const relOf = f => { if (!path.isAbsolute(f)) return ''; const r = path.relative(cfg.root, f); return !r || r.startsWith('..') || path.isAbsolute(r) || /(?:^|[\\\\/])node_modules[\\\\/]/.test(r) ? '' : r.split(path.sep).join('/'); };
const out = o => { try { fs.appendFileSync(path.join(cfg.dir, me + '.jsonl'), JSON.stringify(o) + '\\n'); } catch { /* ปลายทางหาย */ } };
s.on('Debugger.scriptParsed', ({ params: p }) => { if (p.url && p.sourceMapURL) info.set(p.scriptId, p.sourceMapURL); });
ask('Debugger.enable'); ask('Debugger.setPauseOnExceptions', { state: 'none' }); ask('Debugger.setSkipAllPauses', { skip: true }); ask('Profiler.enable'); ask('Profiler.startPreciseCoverage', { callCount: false, detailed: true });
let last = 0; const flush = () => { const r = ask('Profiler.takePreciseCoverage'); last = Date.now(); for (const x of r ? r.result : []) { const file = x.url && relOf(fileOf(x.url)); if (!file) continue; const f = x.functions.map(g => [g.functionName, ...g.ranges.flatMap(q => [q.startOffset, q.endOffset, q.count ? 1 : 0])]); if (!f.some(g => g.some((v, i) => i && i % 3 === 0 && v))) continue;
  if (!told.has(x.scriptId)) { told.add(x.scriptId); const src = (ask('Debugger.getScriptSource', { scriptId: x.scriptId }) || {}).scriptSource || ''; if (src.length > 3e6) continue; out({ s: x.scriptId, file, src, map: info.get(x.scriptId) || '' }); } out({ c: x.scriptId, f }); } };
process.on('exit', flush); const later = () => { if (Date.now() - last > 250) flush(); };
if (!T.isMainThread) { const P = T.MessagePort.prototype, post = P.postMessage; P.postMessage = function (...a) { try { flush(); } catch { /* จดไม่ได้: ปล่อยผ่าน */ } return post.apply(this, a); }; setInterval(later, 60).unref(); } // ตัวรันเทสต์ปิดเธรดทิ้งโดยไม่มีเหตุการณ์ exit
else if (process.send) { const send = process.send; process.send = function (...a) { try { later(); } catch { /* เหมือนกัน */ } return send.apply(this, a); }; process.on('SIGTERM', () => { flush(); if (process.listenerCount('SIGTERM') < 2) process.exit(143); }); }
})();
`;
const PY_SIDE = `'''Kyber cover. PYTEST_DONT_REWRITE'''
import atexit, json, os, sys, threading
CFG = json.loads(os.environ.get('KYBER_COVER') or 'null')
SEEN, KNOWN = {}, {}
def rel(f):
    if f in KNOWN: return KNOWN[f]
    r = ''
    if not f.startswith('<'):
        p, root = os.path.realpath(f), os.path.realpath(CFG['root'])
        if p.startswith(root + os.sep):
            r = p[len(root) + 1:].replace(os.sep, '/')
            if 'site-packages/' in r or r.startswith(('.', 'venv/')): r = ''
    KNOWN[f] = r
    return r
def save():
    try:
        with open(os.path.join(CFG['dir'], 'py-%d.json' % os.getpid()), 'w', encoding='utf-8') as h: json.dump({k: sorted(v) for k, v in SEEN.items()}, h)
    except OSError: pass
if CFG:
    M = getattr(sys, 'monitoring', None)
    free = [i for i in (3, 4, 1) if M and M.get_tool(i) is None]
    if free:
        def line(code, n):
            r = rel(code.co_filename)
            if r: SEEN.setdefault(r, set()).add(n)
            return M.DISABLE
        M.use_tool_id(free[0], 'kyber'); M.register_callback(free[0], M.events.LINE, line); M.set_events(free[0], M.events.LINE)
    else:
        def local(f, e, a):
            if e == 'line': SEEN[KNOWN[f.f_code.co_filename]].add(f.f_lineno)
            return local
        def tracer(f, e, a):
            r = rel(f.f_code.co_filename)
            if not r: return None
            SEEN.setdefault(r, set()).add(f.f_lineno)
            return local
        threading.settrace(tracer); sys.settrace(tracer)
    atexit.register(save)
`;
const PY_LINES = `import json, sys
out = {}
def walk(c, s):
    s.update(l for _, _, l in c.co_lines() if l) if hasattr(c, 'co_lines') else s.update(l for _, l in __import__('dis').findlinestarts(c) if l)
    for k in c.co_consts:
        if hasattr(k, 'co_code'): walk(k, s)
for f in json.load(open(sys.argv[1], encoding='utf-8')):
    try:
        with open(f, encoding='utf-8') as h: c = compile(h.read(), f, 'exec', dont_inherit=True)
        s = set(); walk(c, s); out[f] = sorted(s)
    except (OSError, SyntaxError, ValueError): pass
print(json.dumps(out))
`;

// ---------- จากโค้ดที่รันจริงกลับไปหาบรรทัดในไฟล์ ----------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** source map ที่ฝังมากับโค้ด → แถวละ [[คอลัมน์, บรรทัดเดิม], …] */
function rowsOf(url) {
  const d = /^data:application\/json[^,]*,([^]*)$/.exec(url || ''); if (!d) return null; let j; try { j = JSON.parse(/;base64/.test(url.slice(0, 80)) ? Buffer.from(d[1], 'base64').toString() : decodeURIComponent(d[1])); } catch { return null; }
  if (!j.mappings || (j.sources || []).length > 1) return null; const rows = []; let line = 0;
  for (const l of String(j.mappings).split(';')) { let col = 0; const row = []; for (const seg of l.split(',')) { if (!seg) continue; const v = []; let n = 0, sh = 0; for (const ch of seg) { const x = B64.indexOf(ch); n |= (x & 31) << sh; if (x & 32) sh += 5; else { v.push(n & 1 ? -(n >> 1) : n >> 1); n = 0; sh = 0; } } col += v[0]; if (v.length > 3) { line += v[2]; row.push([col, line]); } else row.push([col, -1]); } rows.push(row); } return rows;
}
const words = l => l.replace(/__vite_ssr_\w+__\.?/g, '').match(/[A-Za-z_$][\w$]*|\d+(?:\.\d+)?|[^\s\w;,(){}]+/g) || [];
/** ไม่มี source map และโค้ดที่รันไม่ตรงกับไฟล์: จับคู่ทีละบรรทัดจากคำที่เหมือนกัน ตามลำดับเดิม */
function pairLines(gen, orig) {
  const G = gen.map(words), O = orig.map(l => { const m = new Map(), w = words(l); for (const x of w) m.set(x, (m.get(x) || 0) + 1); return [m, w.length]; }); if (G.length * O.length > 6e6) return null; const back = []; let prev = new Float64Array(O.length + 1);
  for (const w of G) { const cur = new Float64Array(O.length + 1), b = new Int32Array(O.length + 1); let best = 0, at = 0; for (let k = 0; k < O.length; k++) { if (prev[k] > best) { best = prev[k]; at = k; } const [m, n] = O[k], left = new Map(); let same = 0; for (const x of w) { const u = left.get(x) || 0; if (u < (m.get(x) || 0)) { same++; left.set(x, u + 1); } } cur[k] = best + (w.length + n ? 2 * same / (w.length + n) : 0); b[k] = at; } back.push(b); prev = cur; }
  let k = 0; for (let x = 0; x < O.length; x++) if (prev[x] > prev[k]) k = x; const r = []; for (let i = G.length - 1; i >= 0; i--) { r[i] = k; k = back[i][k]; } return r;
}
const linesAt = t => { const l = [0]; for (let i = t.indexOf('\n'); i >= 0; i = t.indexOf('\n', i + 1)) l.push(i + 1); return l; };
/** สคริปต์หนึ่งตัวที่ถูกรัน → { lines: Map(บรรทัด → [คำที่ถูกรัน, คำที่ไม่ถูกรัน]), fns: Map('บรรทัด:ชื่อ' → เคยถูกเรียก), bits: Map(บรรทัด → ท่อนที่ไม่ถูกรัน) } */
function readScript(src, map, takes, orig) {
  const n = src.length, on = new Uint8Array(n), ran = new Map();
  for (const f of takes) { const t = new Uint8Array(n), all = []; for (const [name, ...r] of f) { for (let i = 0; i < r.length; i += 3) all.push([r[i], r[i + 1], r[i + 2]]); const k = r[0] + '\u0000' + name; ran.set(k, (ran.get(k) || 0) | r[2]); } all.sort((a, b) => b[1] - b[0] - (a[1] - a[0])); for (const [a, b, c] of all) t.fill(c, a, b); for (let i = 0; i < n; i++) on[i] |= t[i]; }
  const L = linesAt(src), rows = rowsOf(map), same = !rows && src.length === orig.length, pair = rows || same ? null : pairLines(src.split('\n'), orig.split('\n')), lines = new Map(), fns = new Map(), bits = new Map();
  const place = (li, col) => { if (!rows) return pair ? pair[li] ?? -1 : li; let b = null; for (const g of rows[li] || []) { if (g[0] > col) break; b = g; } return b ? b[1] : -1; };
  const code = kit.codeOnly(src, 'js'); let li = 0; for (const m of code.matchAll(/[\w$]+|[<>=!&|?+*/%-]+/g)) { while (li + 1 < L.length && L[li + 1] <= m.index) li++; if (/^(?:function|async|get|set|static|else|const|let|var|export|exports|import|from|void|undefined|use|strict|Object|defineProperty|value|__esModule|0)$/.test(m[0]) && rows) continue; const o = place(li, m.index - L[li]); if (o < 0) continue; const x = lines.get(o + 1) || [0, 0]; x[on[m.index] ? 0 : 1]++; lines.set(o + 1, x); if (!on[m.index]) { const b = bits.get(o + 1); if (!b) bits.set(o + 1, [m.index, m.index + m[0].length, li]); else if (b[2] === li) b[1] = m.index + m[0].length; } }
  for (const [k, v] of ran) { const [a, name] = k.split('\u0000'); if (!name) continue; let i = 0; for (let lo = 0, hi = L.length - 1; lo <= hi;) { const m = (lo + hi) >> 1; if (L[m] <= +a) { i = m; lo = m + 1; } else hi = m - 1; } const o = place(i, +a - L[i]); if (o < 0) continue; const id = `${o + 1}:${name.replace(/^.*\./, '')}`; fns.set(id, fns.get(id) || !!v); }
  return { lines, fns, bits: new Map([...bits].map(([l, [a, b]]) => [l, src.slice(a, b).replace(/__vite_ssr_\w+__\.?/g, '')])) };
}

/** ปิดตัววัด coverage ที่ตั้งไว้ในไฟล์ตั้งค่า: เกณฑ์ของทั้งโปรเจกต์ใช้กับบางไฟล์ไม่ได้ และใช้ตัวนับเดียวกับเรา */
const noCov = files => { const on = [...files].some(([f, t]) => /(?:^|\/)(?:package\.json|(?:jest|vitest|vite)\.config\.\w+)$/.test(f) && /coverage/i.test(t)); return s => (!on ? '' : /\bvitest\b/.test(s) ? '--coverage.enabled=false' : /\bjest\b/.test(s) ? '--coverage=false' : ''); };
const scriptOf = files => { try { return String(JSON.parse(files.get('package.json') || '{}').scripts?.test || ''); } catch { return ''; } };
/** รันคำสั่งเทสต์พร้อมจด · run(prog, args, { cwd, env }) → { code, out, ms } · cmds = [[โปรแกรม, อาร์กิวเมนต์, ป้าย], …] */
async function cover(root, files, cmds, run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kyber-cover-')), js = path.join(dir, 'cover.cjs'), pyp = process.env.PYTHONPATH, got = new Map(), runs = []; root = await fs.realpath(root).catch(() => root);
  const add = (file, line, y, n) => { let f = got.get(file); if (!f) got.set(file, f = { lines: new Map(), fns: new Map(), bits: new Map() }); const o = f.lines.get(line); f.lines.set(line, o ? [Math.max(o[0], y), Math.min(o[1], n)] : [y, n]); return f; };
  try {
    await fs.writeFile(js, NODE_SIDE); await fs.writeFile(path.join(dir, 'kyber_cover.py'), PY_SIDE);
    const env = { KYBER_COVER: JSON.stringify({ root, dir }), NODE_OPTIONS: `${process.env.NODE_OPTIONS ? process.env.NODE_OPTIONS + ' ' : ''}--require "${fwd(js)}"`, PYTHONPATH: dir + (pyp ? path.delimiter + pyp : ''), PYTEST_PLUGINS: 'kyber_cover' + (process.env.PYTEST_PLUGINS ? ',' + process.env.PYTEST_PLUGINS : ''), PYTHONDONTWRITEBYTECODE: '1' }, gof = path.join(dir, 'go.out');
    const own = scriptOf(files), off = noCov(files), NO = /NODE_OPTIONS=("[^"]*"|'[^']*'|\S+)/; // สคริปต์ที่ตั้ง NODE_OPTIONS เองจะทับของเรา: เติมของเราเข้าไปในค่านั้น
    const COV = /(?:\bnpx\s+)?\b(?:c8|nyc)\s+(?:--?[\w-]+(?:=\S+)?\s+)*|\s--(?:coverage|experimental-test-coverage|collectCoverage)(?:[.=]\S+)?(?=\s|$)/g, bin = path.join(root, 'node_modules', '.bin') + path.delimiter + (process.env.PATH || process.env.Path || ''); // ตัววัด coverage ของโปรเจกต์ใช้ตัวนับเดียวกัน วัดพร้อมกันแล้วเลขผิดทั้งคู่
    for (let [c, a, label] of cmds) { if (c === 'npm' && a[0] === 'test' && !a.includes('--') && !NO.test(own) && (own.search(COV) >= 0 || off(own))) { const t = (own.replace(COV, ' ').trim() + ' ' + off(own)).trim(); [c, a] = process.platform === 'win32' ? ['cmd', ['/d', '/s', '/c', t]] : ['sh', ['-c', t]]; env.PATH = bin; }
      if (c === 'npm' && NO.test(own) && process.platform !== 'win32') { a = ['-c', own.replace(COV, ' ').replace(NO, (_, v) => `NODE_OPTIONS="--require ${fwd(js)} ${v.replace(/["']/g, '')}"`) + ' ' + off(own) + a.slice(a.includes('--') ? a.indexOf('--') + 1 : a.length).map(x => ` '${x}'`).join('')]; c = 'sh'; env.PATH = bin; } runs.push({ label, ...await run(c, c === 'go' ? [a[0], '-coverpkg=./...', '-coverprofile=' + gof, ...a.slice(1)] : a, { cwd: root, env }) }); }
    const scripts = new Map(); for (const f of await fs.readdir(dir)) { if (f.endsWith('.jsonl')) { const own = new Map(); for (const l of (await fs.readFile(path.join(dir, f), 'utf8')).split('\n')) { let o; try { o = JSON.parse(l); } catch { continue; } if (o.s) { const k = o.file + '\u0000' + crypto.createHash('md5').update(o.src).digest('hex'); own.set(o.s, k); if (!scripts.has(k)) scripts.set(k, { file: o.file, src: o.src, map: o.map, takes: [] }); } else if (own.has(o.c)) scripts.get(own.get(o.c)).takes.push(o.f); } } }
    for (const x of scripts.values()) { const orig = files.get(x.file); if (orig == null) continue; const r = readScript(x.src, x.map, x.takes, orig); for (const [l, [y, n]] of r.lines) add(x.file, l, y, n); const f = got.get(x.file); if (f) { for (const [k, v] of r.fns) f.fns.set(k, f.fns.get(k) || v); for (const [k, v] of r.bits) f.bits.set(k, v); } }
    if (cmds.some(c => /pytest/.test(c[2]))) {
      const seen = {}; for (const f of await fs.readdir(dir)) if (/^py-\d+\.json$/.test(f)) for (const [k, v] of Object.entries(JSON.parse(await fs.readFile(path.join(dir, f), 'utf8').catch(() => '{}')))) (seen[k] ||= new Set()), v.forEach(n => seen[k].add(n));
      await fs.writeFile(path.join(dir, 'list.json'), JSON.stringify([...files.keys()].filter(f => f.endsWith('.py') && !kit.isTest(f)))); const r = await run(cmds.find(c => /pytest/.test(c[2]))[0], ['-c', PY_LINES, path.join(dir, 'list.json')], { cwd: root }); let all = {}; try { all = JSON.parse(r.out.split('\n')[0]); } catch { /* ไม่มี python */ }
      for (const [f, ls] of Object.entries(all)) if (seen[f]) for (const l of ls) add(f, l, seen[f].has(l) ? 1 : 0, seen[f].has(l) ? 0 : 1);
    }
    const g = await fs.readFile(gof, 'utf8').catch(() => ''); if (g) { const mod = /^module\s+(\S+)/m.exec(await fs.readFile(path.join(root, 'go.mod'), 'utf8').catch(() => ''))?.[1] || ''; for (const m of g.matchAll(/^(\S+?):(\d+)\.(\d+),(\d+)\.(\d+) \d+ (\d+)$/gm)) { const f = m[1].startsWith(mod + '/') ? m[1].slice(mod.length + 1) : m[1], L = (files.get(f) || '').split('\n'); for (let l = +m[2]; l <= +m[4]; l++) { const s = (L[l - 1] || '').slice(l === +m[2] ? +m[3] - 1 : 0, l === +m[4] ? +m[5] - 1 : undefined); if (/\w/.test(s)) add(f, l, +m[6] ? 1 : 0, +m[6] ? 0 : 1); } } }
  } finally { await fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {}); }
  return { files: got, runs };
}
module.exports = { cover, noCov, readScript, rowsOf, pairLines };
