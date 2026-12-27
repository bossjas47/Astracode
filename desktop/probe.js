// debug_run: รันคำสั่งของโปรเจกต์แล้วบอกค่าตัวแปรจริงตรงจุดที่พัง และค่าที่บรรทัดที่อยากดู โดยไม่แก้ไฟล์ของผู้ใช้
// JavaScript/TypeScript: ตัวช่วยถูกโหลดก่อนโปรแกรม (NODE_OPTIONS --require) แล้วใช้ inspector ในโปรเซสเดียวกัน หยุดชั่วขณะตอนมี exception อ่านค่า แล้ววิ่งต่อเอง จึงใช้ได้กับโปรเซสลูกของ npm, node --test, jest, vitest
// Python: sitecustomize ใน PYTHONPATH ดัก excepthook, unittest, pytest, logging.exception · จุดที่อยากดูใช้ sys.settrace เฉพาะไฟล์นั้น
// ค่าที่ชื่อเหมือนความลับ (รหัสผ่าน โทเคน คีย์) ถูกปิดก่อนออกจากโปรเซสนั้น
const fs = require('fs/promises'), path = require('path'), os = require('os');
const HIDE = 'pass(?:word|wd|phrase)?$|secret|token|api_?key|private_?key|authorization|cookie|credential|session_?id';

// ---------- ฝั่งที่อยู่ในโปรแกรมของผู้ใช้: Node ----------
const NODE_SIDE = `'use strict';
(() => { let cfg, s; const fs = require('fs'), path = require('path');
try { cfg = JSON.parse(process.env.KYBER_PROBE || ''); const inspector = require('inspector'); s = new inspector.Session(); s.connect(); } catch { return; } // ตัวแม่ของ node --test ไม่มี inspector: โปรเซสลูกมีเอง
const ask = (m, p) => { let r = null; s.post(m, p, (e, x) => { r = e ? null : x; }); return r; };
const urls = new Map(), src = new Map(), maps = new Map(); let busy = false, seen = 0, wrote = 0, hits = Object.create(null);
const fileOf = u => { try { return u.startsWith('file:') ? require('url').fileURLToPath(u.replace(/[?#].*$/, '')) : u; } catch { return u; } };
const root = cfg.root, relTo = f => path.relative(root, f).split(path.sep).join('/'), inside = f => { if (!f || !path.isAbsolute(f)) return false; const r = path.relative(root, f); return !!r && !r.startsWith('..') && !path.isAbsolute(r) && !/(?:^|[\\\\/])node_modules[\\\\/]/.test(r); };
const fileLines = f => { let l = src.get(f); if (!l) { try { l = fs.readFileSync(f, 'utf8').split(/\\r?\\n/); } catch { l = []; } src.set(f, l); } return l; };
const out = o => { if (wrote > 4e6) return; const t = JSON.stringify(o) + '\\n'; wrote += t.length; try { fs.appendFileSync(cfg.out, t); } catch { /* ปลายทางหาย */ } };
// แผนที่บรรทัดของโค้ดที่ถูกแปลง (tsx, ts-node, vitest, babel): อ่านเฉพาะที่ฝังมากับโค้ด
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const mapOf = id => { if (maps.has(id)) return maps.get(id); let m = null; try { const u = urls.get(id)?.map || '', d = /^data:application\\/json[^,]*,(.*)$/s.exec(u); if (d) { const j = JSON.parse(/;base64/.test(u.slice(0, 80)) ? Buffer.from(d[1], 'base64').toString() : decodeURIComponent(d[1])), rows = []; let a = 0, b = 0, c = 0;
  for (const [i, l] of String(j.mappings).split(';').entries()) { let col = 0; const row = []; for (const seg of l.split(',')) { if (!seg) continue; const v = []; let n = 0, sh = 0; for (const ch of seg) { const x = B64.indexOf(ch); n |= (x & 31) << sh; if (x & 32) sh += 5; else { v.push(n & 1 ? -(n >> 1) : n >> 1); n = 0; sh = 0; } } col += v[0]; if (v.length > 3) { a += v[1]; b += v[2]; c += v[3]; row.push([col, a, b, c]); } } rows[i] = row; } m = { rows, one: (j.sources || []).length === 1 }; } } catch { m = null; } maps.set(id, m); return m; };
// ไม่มีแผนที่ฝังมา (vitest) และโค้ดที่รันไม่ตรงกับไฟล์: จับคู่ทีละบรรทัดจากคำที่เหมือนกัน ตามลำดับเดิม
const words = l => l.replace(/__vite_ssr_\\w+__\\.?/g, '').match(/[A-Za-z_$][\\w$]*|\\d+(?:\\.\\d+)?|[^\\s\\w;,(){}]+/g) || [];
const text0 = id => { const l = ask('Debugger.getScriptSource', { scriptId: id })?.scriptSource; return l ? l.split(/\\r?\\n/) : null; };
const pairs = new Map(), pairOf = id => { if (pairs.has(id)) return pairs.get(id); let r = null; try { const u = urls.get(id), g = text0(id), o = fileLines(fileOf(u.url)); if (g && o.length && g.length * o.length < 3e6) { let same = 0, all = 0; for (let i = 1; i < g.length && i < o.length; i++) { const x = g[i].trim(); if (x.length > 3) { all++; if (x === o[i].trim()) same++; } }
  if (all && same < all * .9) { const G = g.map(words), O = o.map(l => { const m = new Map(); const w = words(l); for (const x of w) m.set(x, (m.get(x) || 0) + 1); return [m, w.length]; }), back = []; let prev = new Float64Array(O.length); for (let i = 0; i < G.length; i++) { const cur = new Float64Array(O.length), b = new Int32Array(O.length); let best = 0, at = 0; for (let k = 0; k < O.length; k++) { if (prev[k] > best) { best = prev[k]; at = k; } let hit = 0; if (G[i].length && O[k][1]) { const n = new Map(); for (const x of G[i]) { const c = n.get(x) || 0; if (c < (O[k][0].get(x) || 0)) { hit++; n.set(x, c + 1); } } hit = hit / G[i].length * (.4 + .6 * hit / O[k][1]); } cur[k] = best + hit; b[k] = at; } back.push(b); prev = cur; }
    let k = 0; for (let x = 0; x < prev.length; x++) if (prev[x] > prev[k]) k = x; r = new Int32Array(G.length); for (let i = G.length - 1; i >= 0; i--) { r[i] = k; k = back[i][k]; } } } } catch { r = null; } pairs.set(id, r); return r; };
const lineOf = (id, line, col) => { const m = mapOf(id); if (m) { for (let i = line; i >= 0 && i > line - 5; i--) { let best = null; for (const g of m.rows[i] || []) if (i < line || g[0] <= col) best = g; else break; if (best) return best[2] + 1; } return line + 1; } const q = pairOf(id), z = line - (urls.get(id)?.top || 0); return q && z in q ? q[z] + 1 : line + 1; };
const near = (f, n) => fileLines(f).slice(Math.max(0, n - 4), n + 2).join('\\n');
const SHOW = 'function(){ const HIDE = /${HIDE}/i, seen = new Set(); const show = (v, d, k) => { if (k && HIDE.test(k) && v != null && typeof v !== "function" && typeof v !== "boolean") return "(hidden)"; if (v === null) return "null"; const t = typeof v; if (t === "string") return JSON.stringify(v.length > 160 ? v.slice(0, 160) + "…" : v) + (v.length > 160 ? " (" + v.length + " characters)" : ""); if (t === "function") return "function " + (v.name || ""); if (t !== "object") return t === "bigint" ? v + "n" : String(v); if (seen.has(v)) return "(same object)"; seen.add(v); try { if (v instanceof Error) return v.name + ": " + String(v.message).slice(0, 160); if (v instanceof Date) return isNaN(v) ? "Invalid Date" : v.toISOString(); if (v instanceof RegExp) return String(v); if (typeof Buffer !== "undefined" && Buffer.isBuffer(v)) return "Buffer(" + v.length + ")"; if (ArrayBuffer.isView(v)) return v.constructor.name + "(" + (v.length ?? v.byteLength) + ") [" + Array.from(v.length ? v.slice(0, 8) : []).join(", ") + "]"; if (v instanceof Promise) return "Promise"; const n = d < 1 ? 0 : d < 2 ? 5 : 8; if (Array.isArray(v)) return (v.length > n ? "(" + v.length + ") " : "") + "[" + v.slice(0, n).map(x => show(x, d - 1)).join(", ") + (v.length > n ? ", …" : "") + "]"; if (v instanceof Map) return "Map(" + v.size + ") {" + [...v].slice(0, n).map(([a, b]) => show(a, 0) + " => " + show(b, d - 1, typeof a === "string" ? a : "")).join(", ") + (v.size > n ? ", …" : "") + "}"; if (v instanceof Set) return "Set(" + v.size + ") {" + [...v].slice(0, n).map(x => show(x, d - 1)).join(", ") + (v.size > n ? ", …" : "") + "}"; const c = v.constructor && v.constructor.name, ks = Object.keys(v), m = d < 1 ? 0 : 12; return (c && c !== "Object" ? c + " " : "") + "{" + ks.slice(0, m).map(x => { const p = Object.getOwnPropertyDescriptor(v, x); return x + ": " + (p && p.get ? "(getter)" : show(v[x], d - 1, x)); }).join(", ") + (ks.length > m ? (m ? ", " : "") + "… " + ks.length + " keys" : "") + "}"; } catch (e) { return "(unreadable)"; } }; let r = show(this, 3); if (r.length > 420) { seen.clear(); r = show(this, 2); } return r.slice(0, 420); }';
const text = (v, name) => { if (!v) return '?'; if (new RegExp('${HIDE}', 'i').test(name || '') && v.type !== 'undefined' && v.type !== 'boolean' && v.type !== 'function' && v.subtype !== 'null') return '(hidden)'; if (v.objectId && v.type !== 'function') return ask('Runtime.callFunctionOn', { objectId: v.objectId, functionDeclaration: SHOW, returnByValue: true, silent: true })?.result?.value ?? v.description ?? '?'; if (v.type === 'string') return JSON.stringify(v.value.length > 300 ? v.value.slice(0, 300) + '…' : v.value) + (v.value.length > 300 ? ' (' + v.value.length + ' characters)' : ''); if (v.type === 'undefined') return 'undefined'; if (v.type === 'function') return 'function'; return v.unserializableValue ?? String(v.value ?? v.description); };
const varsOf = (c, at) => { const got = Object.create(null), code = near(at.file, at.line); let n = 0; for (const sc of c.scopeChain) { if (sc.type === 'global' || sc.type === 'with' || n > 16) continue; const own = ['local', 'block', 'catch', 'eval'].includes(sc.type); for (const p of ask('Runtime.getProperties', { objectId: sc.object.objectId, ownProperties: true })?.result || []) { if (n > 16) break; if (p.name in got || !p.value || p.value.type === 'function' || /^(?:arguments|__\\w+|exports|require|module|_?jsx\\w*)$/.test(p.name) || p.value.className === 'Module') continue; if (!own && !new RegExp('(?:^|[^\\\\w$.])' + p.name.replace(/\\$/g, '\\\\$&') + '(?![\\\\w$])').test(code)) continue; got[p.name] = text(p.value, p.name); n++; } }
  if (c.this && c.this.type === 'object' && c.this.subtype !== 'null' && /\\bthis\\b/.test(code) && !/^(?:global|Object \\[global\\])$/.test(c.this.description || '')) got.this = text(c.this); return got; };
const framesOf = (p, max) => { const l = []; for (const c of p.callFrames) { const u = urls.get(c.location.scriptId), f = fileOf(u?.url || ''); if (!inside(f)) continue; const at = { file: f, line: lineOf(c.location.scriptId, c.location.lineNumber, c.location.columnNumber || 0) }; l.push({ fn: c.functionName, file: relTo(f), line: at.line, vars: varsOf(c, at) }); if (l.length >= max) break; } return l; };
const points = new Map();
s.on('Debugger.scriptParsed', ({ params: p }) => { if (!p.url) return; urls.set(p.scriptId, { url: p.url, map: p.sourceMapURL, top: p.startLine || 0 }); if (!cfg.watch.length) return; const f = fileOf(p.url); if (!inside(f)) return; // วางจุดเองทีละไฟล์: โค้ดที่ถูกแปลงใช้แผนที่หรือการจับคู่บรรทัด
  cfg.watch.forEach((w, i) => { if (relTo(f) !== w.file) return; const m = mapOf(p.scriptId), q = m ? null : pairOf(p.scriptId), top = p.startLine || 0; let at = { lineNumber: w.line - 1 };
    if (m) { at = null; for (const [y, row] of m.rows.entries()) { const g = (row || []).find(g => g[2] === w.line - 1); if (g) { at = { lineNumber: y, columnNumber: g[0] }; break; } } } else if (q) { const y = q.indexOf(w.line - 1); at = y < 0 ? null : { lineNumber: y + top }; }
    const r = at && ask('Debugger.setBreakpoint', { location: { scriptId: p.scriptId, ...at } }); if (r) points.set(r.breakpointId, i); }); });
s.on('Debugger.paused', ({ params: p }) => { if (busy) return; busy = true; try {
  const hit = [...new Set((p.hitBreakpoints || []).map(id => points.get(id)).filter(i => i !== undefined))];
  for (const i of hit) { const w = cfg.watch[i], n = hits[i] = (hits[i] || 0) + 1, c = p.callFrames[0]; if (n > 5000) continue; const run = e => { const r = ask('Debugger.evaluateOnCallFrame', { callFrameId: c.callFrameId, expression: e, silent: true }); return !r ? '?' : r.exceptionDetails ? '(' + String(r.result?.description || 'error').split('\\n')[0].slice(0, 100) + ')' : text(r.result, e); }; if (w.when && run('!!(' + w.when + ')') !== 'true') { hits[i]--; continue; } const u = urls.get(c.location.scriptId), at = { file: fileOf(u?.url || ''), line: w.line }, v = w.show.length ? Object.fromEntries(w.show.map(e => [e, run(e)])) : varsOf(c, at), l = Object.values(v); if (w.show.length && l.every(x => /^\\(ReferenceError: /.test(x))) { hits[i]--; out({ k: 'o', i, v: l[0] }); continue; } out({ k: 'w', i, n, v }); }
  if ((p.reason === 'exception' || p.reason === 'promiseRejection') && p.data) { if (++seen > 3000) { ask('Debugger.setPauseOnExceptions', { state: 'uncaught' }); return; } const d = p.data, msg = d.type === 'object' ? String(d.description || '') : text(d), own = p.callFrames.findIndex(c => inside(fileOf(urls.get(c.location.scriptId)?.url || ''))); if (own < 0 || own > 25) return; out({ k: 'x', t: Date.now(), msg: msg.split('\\n    at ')[0].slice(0, 1500), id: d.objectId ? undefined : 0, un: !!d.uncaught, f: framesOf(p, 4) }); }
} catch { /* อ่านค่าไม่ได้: ปล่อยโปรแกรมวิ่งต่อ */ } finally { busy = false; } });
ask('Debugger.enable'); ask('Debugger.setPauseOnExceptions', { state: cfg.watch.length && cfg.only ? 'none' : 'all' });
process.on('exit', () => { for (const i in hits) out({ k: 'n', i: +i, n: hits[i], pid: process.pid }); });
})();
`;

// ---------- ฝั่ง Python ----------
const PY_SIDE = `'''Kyber debug_run. PYTEST_DONT_REWRITE'''
import json, os, re, sys, threading, time
try: CFG = json.loads(os.environ.get('KYBER_PROBE') or 'null')
except ValueError: CFG = None
HIDE = re.compile(r'${HIDE.replace(/\?:/g, '?:')}', re.I)
SEEN = set()
def inside(f):
    if f.startswith('<'): return False
    r = os.path.realpath(CFG['root']); p = os.path.realpath(f)
    return p.startswith(r + os.sep) and not re.search(r'(?:^|[\\\\/])(?:site-packages|\\.?venv|node_modules)[\\\\/]', p[len(r):])
def show(v, d=2, k=''):
    try:
        if k and HIDE.search(k) and v is not None and not isinstance(v, bool): return '(hidden)'
        if isinstance(v, str): return (repr(v[:160]) + '… (%d characters)' % len(v)) if len(v) > 160 else repr(v)
        if v is None or isinstance(v, (bool, int, float, complex)): return repr(v)[:200]
        n = 0 if d < 1 else 5 if d < 2 else 8
        if isinstance(v, dict): return '{' + ', '.join([show(a, 0) + ': ' + show(b, d - 1, a if isinstance(a, str) else '') for a, b in list(v.items())[:12 if n else 0]] + (['… %d keys' % len(v)] if len(v) > (12 if n else 0) else [])) + '}'
        if isinstance(v, (list, tuple, set, frozenset)):
            o, c = ('[', ']') if isinstance(v, list) else ('(', ')') if isinstance(v, tuple) else ('{', '}')
            return ('(%d) ' % len(v) if len(v) > n else '') + o + ', '.join([show(x, d - 1) for x in list(v)[:n]] + (['…'] if len(v) > n else [])) + c
        t = type(v)
        if hasattr(v, 'shape') and hasattr(v, 'dtype'): return '%s shape=%s dtype=%s %s' % (t.__name__, tuple(v.shape), v.dtype, ' '.join(repr(v).split())[:160])
        if hasattr(v, 'columns') and hasattr(v, 'head'): return '%s %s columns=%s' % (t.__name__, getattr(v, 'shape', ''), [str(x) for x in list(v.columns)[:12]])
        if isinstance(v, BaseException): return '%s: %s' % (t.__name__, str(v)[:160])
        h = getattr(v, '__dict__', None)
        if h and d > 0 and t.__repr__ is object.__repr__: return t.__name__ + ' ' + show({a: b for a, b in h.items() if not a.startswith('_')}, d)
        return ' '.join(repr(v).split())[:240]
    except Exception: return '(unreadable)'
def full(v, k=''):
    r = show(v, 3, k)
    return r if len(r) <= 420 else show(v, 2, k)[:420]
def lines(f, n):
    try:
        with open(f, encoding='utf-8', errors='replace') as h: l = h.read().split('\\n')
        return '\\n'.join(l[max(0, n - 4):n + 2])
    except OSError: return ''
def var(frame, line):
    code, got = lines(frame.f_code.co_filename, line), {}
    top = frame.f_code.co_name == '<module>'
    for k, v in list(frame.f_locals.items()):
        if len(got) > 16: break
        if k.startswith('__') or k.startswith('@py') or type(v).__name__ in ('module', 'function', 'type', 'builtin_function_or_method'): continue
        if top and not re.search(r'(?<![\\w.])' + re.escape(k) + r'(?!\\w)', code): continue
        got[k] = full(v, k)
    if not top:
        for k in frame.f_code.co_names:
            v = frame.f_globals.get(k)
            if k in got or len(got) > 16 or v is None or callable(v) or type(v).__name__ == 'module': continue
            if re.search(r'(?<![\\w.])' + re.escape(k) + r'(?!\\w)', code): got[k] = full(v, k)
    return got
def out(o):
    try:
        with open(CFG['out'], 'a', encoding='utf-8') as h: h.write(json.dumps(o, ensure_ascii=False) + '\\n')
    except (OSError, ValueError): pass
def snap(t, e, tb, un):
    try:
        if e is None or id(e) in SEEN: return
        SEEN.add(id(e)); f = []; x = tb
        while x is not None:
            c = x.tb_frame
            if inside(c.f_code.co_filename): f.append({'fn': '' if c.f_code.co_name == '<module>' else c.f_code.co_name, 'file': os.path.relpath(os.path.realpath(c.f_code.co_filename), os.path.realpath(CFG['root'])).replace(os.sep, '/'), 'line': x.tb_lineno, 'vars': var(c, x.tb_lineno)})
            x = x.tb_next
        if f: out({'k': 'x', 't': int(time.time() * 1000), 'msg': ('%s: %s' % (t.__name__, e))[:1500], 'un': un, 'f': f[::-1][:4]})
    except Exception: pass
def pytest_exception_interact(node, call, report):
    if CFG and call.excinfo: snap(call.excinfo.type, call.excinfo.value, call.excinfo.tb, True)
if CFG and __name__ == 'sitecustomize':
    sys.modules['kyber_probe'] = sys.modules[__name__]
    # the machine's own sitecustomize goes first: on Ubuntu it puts its own excepthook in place
    here = os.path.dirname(os.path.abspath(__file__)); rest = [p for p in sys.path if os.path.abspath(p or '.') != here]
    keep, sys.path = sys.path, rest; mine = sys.modules.pop('sitecustomize')
    try: import sitecustomize
    except Exception: pass
    sys.modules.setdefault('sitecustomize', mine)
    sys.path = keep
    was = sys.excepthook
    def hook(t, e, tb): snap(t, e, tb, True); was(t, e, tb)
    sys.excepthook = hook
    if hasattr(threading, 'excepthook'):
        wast = threading.excepthook
        def hookt(a): snap(a.exc_type, a.exc_value, a.exc_traceback, True); wast(a)
        threading.excepthook = hookt
    import logging
    fe = logging.Formatter.formatException
    def formatException(self, ei): snap(ei[0], ei[1], ei[2], False); return fe(self, ei)
    logging.Formatter.formatException = formatException
    class Late:
        def find_spec(self, name, path=None, target=None):
            if name != 'unittest.result': return None
            sys.meta_path.remove(self)
            import importlib.util
            sp = importlib.util.find_spec(name); ex = sp.loader.exec_module
            def exec_module(m):
                ex(m); o = m.TestResult._exc_info_to_string
                def _exc_info_to_string(s, err, test): snap(err[0], err[1], err[2], True); return o(s, err, test)
                m.TestResult._exc_info_to_string = _exc_info_to_string
            sp.loader.exec_module = exec_module
            return sp
    sys.meta_path.insert(0, Late())
    W = {}
    for i, w in enumerate(CFG['watch']):
        if w['file'].endswith('.py'): W.setdefault(os.path.realpath(os.path.join(CFG['root'], w['file'])), {}).setdefault(w['line'], []).append((i, w))
    if W:
        N, REAL = {}, {}
        def step(fr, ev, arg):
            if ev == 'line':
                for i, w in REAL[fr.f_code.co_filename].get(fr.f_lineno, ()):
                    def run(x):
                        try: return eval(x, fr.f_globals, fr.f_locals)
                        except Exception as er: return er
                    if w.get('when') and run(w['when']) is not True and not (not isinstance(run(w['when']), Exception) and run(w['when'])): continue
                    N[i] = N.get(i, 0) + 1
                    if N[i] <= 5000: out({'k': 'w', 'i': i, 'n': N[i], 'v': {x: full(run(x), x) for x in w['show']} if w['show'] else var(fr, fr.f_lineno)})
            return step
        def enter(fr, ev, arg):
            f = fr.f_code.co_filename
            if f not in REAL: REAL[f] = W.get(os.path.realpath(f))
            return step if REAL[f] else None
        sys.settrace(enter); threading.settrace(enter)
`;

// ---------- ฝั่งแอป ----------
const fwd = p => String(p || '').replace(/\\/g, '/');
/** จุดที่อยากดูค่า: "src/cart.js:42 total, item.price if total < 0" หรือ { at, show, when } → [{ file, line, show, when }] | { error } */
function watchOf(list, relOf) {
  const out = []; for (const w of (Array.isArray(list) ? list : list ? [list] : []).slice(0, 8)) {
    let at = w?.at, show = w?.show, when = w?.when; if (typeof w === 'string') { const m = /^\s*(\S.*?:\d+)(?::\d+)?\s*(.*?)(?:\s+(?:if|when)\s+(.+))?$/.exec(w); if (!m) return { error: `watch must look like "src/cart.js:42 total, item.price", not "${w.slice(0, 80)}"` }; [, at, show, when] = m; }
    const m = /^(.*?):(\d+)$/.exec(String(at || '').trim()); if (!m) return { error: 'every watch needs a file and a line, for example "src/cart.js:42 total"' };
    let parts = Array.isArray(show) ? show.map(String) : splitTop(String(show || '')); parts = parts.map(x => x.trim()).filter(Boolean).slice(0, 8); out.push({ file: path.normalize(relOf(m[1])).split(path.sep).join('/'), line: +m[2], show: parts, when: String(when || '').trim() });
  } return out;
}
/** แยกด้วยลูกน้ำนอกวงเล็บและคำพูด */
function splitTop(t) { const out = []; let d = 0, q = '', b = ''; for (const c of t) { if (q) { if (c === q) q = ''; } else if (/["'`]/.test(c)) q = c; else if (/[([{]/.test(c)) d++; else if (/[)\]}]/.test(c)) d--; if (c === ',' && !d && !q) { out.push(b); b = ''; } else b += c; } out.push(b); return out; }

/** ตัวแปรแวดล้อมที่ทำให้โปรแกรมลูกทุกตัวโหลดตัวช่วย · จบแล้วเรียก read() เอาผล แล้ว end() */
async function probe(root, watch = [], { only = false } = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kyber-probe-')), js = path.join(dir, 'probe.cjs'), out = path.join(dir, 'out.jsonl'); root = await fs.realpath(root).catch(() => root);
  await Promise.all([fs.writeFile(js, NODE_SIDE), fs.writeFile(path.join(dir, 'sitecustomize.py'), PY_SIDE), fs.writeFile(out, '')]);
  const pyp = process.env.PYTHONPATH, plug = process.env.PYTEST_PLUGINS;
  return { env: { KYBER_PROBE: JSON.stringify({ root, out, watch, only }), NODE_OPTIONS: `${process.env.NODE_OPTIONS ? process.env.NODE_OPTIONS + ' ' : ''}--require "${fwd(js)}"`, PYTHONPATH: dir + (pyp ? path.delimiter + pyp : ''), PYTEST_PLUGINS: 'kyber_probe' + (plug ? ',' + plug : ''), PYTHONDONTWRITEBYTECODE: '1' },
    read: async () => (await fs.readFile(out, 'utf8').catch(() => '')).split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean),
    end: () => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {}) };
}

const first = s => String(s || '').split('\n')[0].trim();
/** เลือก exception ที่ทำให้พังจริง: ข้อความไปโผล่ในผลลัพธ์ หรือไม่มีใครรับ · นอกนั้นโปรแกรมรับไว้เองแล้ว */
function pick(list, output) {
  const flat = String(output).replace(/\s+/g, ' '), by = new Map();
  for (const x of list) { if (!x.f?.length) continue; const head = first(x.msg).replace(/\s+/g, ' '), body = head.replace(/^[\w$.]+(?: \[\w+\])?:\s*/, ''), k = String(x.msg).replace(/\s+/g, ' ').slice(0, 300), old = by.get(k), told = x.un || (body.length > 3 && flat.includes(body)) || (!body && flat.includes(head)); if (!old) by.set(k, { ...x, n: 1, told }); else { old.n++; old.told ||= told; if (x.f.length > old.f.length && x.f[0].line === old.f[0].line) old.f = x.f; } }
  const all = [...by.values()], told = all.filter(x => x.told); return { told, quiet: all.filter(x => !x.told) };
}
const cut = (s, n) => s.length > n ? s.slice(0, n) + '…' : s;
/** ข้อความที่ AI อ่าน */
async function report(root, rows, { output = '', watch = [], failed = false } = {}) {
  const src = new Map(), lineAt = async (f, n) => { if (!src.has(f)) src.set(f, (await fs.readFile(path.join(root, f), 'utf8').catch(() => '')).split(/\r?\n/)); return cut((src.get(f)[n - 1] || '').trim(), 160); };
  const shown = new Map(), vars = v => Object.entries(v || {}).map(([k, x]) => `${k} = ${x}`), once = v => Object.entries(v || {}).map(([k, x]) => { const was = x.length > 60 && shown.get(x); if (x.length > 60 && !was) shown.set(x, k); return `${k} = ${was ? (was === k ? '(as above)' : `(same as ${was} above)`) : x}`; }), out = [];
  const { told, quiet } = pick(rows.filter(r => r.k === 'x'), output), main = told.length ? told : failed ? quiet.slice(-3) : [];
  for (const x of main.slice(0, 5)) {
    const l = [cut(x.msg.trim(), 900) + (x.n > 1 ? `  (${x.n} times; values of the first)` : '')]; let room = 2600;
    for (const f of x.f) { const v = once(f.vars), one = `  ${fwd(f.file)}:${f.line}${f.fn ? ' in ' + f.fn : ''}    ${await lineAt(f.file, f.line)}`; let t = v.join(' · '); if (t.length > 700 || room < t.length) t = v.map(y => cut(y, 180)).join('\n    '); t = cut(t, Math.max(200, room)); room -= t.length; l.push(one + (t ? '\n    ' + t : '')); if (room < 100) break; }
    out.push(l.join('\n'));
  }
  if (main.length > 5) out.push(`…and ${main.length - 5} more: ${main.slice(5, 15).map(x => first(x.msg)).join(' · ')}`);
  if (main.length && !told.length) out.push('(These were caught by the program itself, so they may be normal.)');
  for (const [i, w] of watch.entries()) {
    const h = rows.filter(r => r.k === 'w' && r.i === i), n = Math.max(h.length, rows.filter(r => r.k === 'n' && r.i === i).reduce((s, r) => s + r.n, 0)), code = await lineAt(w.file, w.line), head = `${fwd(w.file)}:${w.line}    ${code}`;
    if (!h.length && rows.some(r => r.k === 'o' && r.i === i)) { out.push(`${head}\n  reached, but none of these names exist at the start of this line ${rows.find(r => r.k === 'o' && r.i === i).v}. For a function written on one line, watch the line that calls it.`); continue; }
    if (!h.length) { out.push(`${head}\n  never reached${w.when ? ` with ${w.when}` : ''}${code ? '' : ' (this line is empty or does not exist)'}`); continue; }
    const same = new Map(), list = []; for (const r of h) { const t = vars(r.v).join(' · ') || '(no variables)', o = list.at(-1); if (o?.t === t) o.to = r.n; else list.push({ t, n: r.n, to: r.n }); same.set(t, 1); }
    const part = list.length > 24 ? [...list.slice(0, 16), null, ...list.slice(-6)] : list; out.push(`${head}\n  reached ${n} time${n > 1 ? 's' : ''}, values just before the line runs:\n${part.map(x => x ? `  ${x.n === x.to ? x.n : x.n + '-' + x.to}. ${cut(x.t, 420)}` : '  …').join('\n')}`);
  }
  return out.join('\n\n');
}

module.exports = { probe, watchOf, splitTop, pick, report, HIDE };
