// เครื่องมือ script: AI เขียนโปรแกรมสั้น ๆ ที่เรียกเครื่องมือหลายขั้นในคำขอเดียว แล้วรับกลับแค่ผลที่ต้องใช้
// เดิมทำทีละขั้น ทุกขั้นคือหนึ่งรอบที่ต้องส่งบทสนทนาทั้งก้อนให้โมเดลอ่านใหม่
// สิทธิ์: ตัวสคริปต์ทำอะไรกับเครื่องไม่ได้เลย ทุกขั้นวิ่งกลับมาที่ callTool ตัวเดิมของงาน (โหมดอนุญาต, อ่านก่อนแก้, คำสั่งอันตราย, ย้อนไฟล์ จึงเหมือนเรียกเครื่องมือตรง ๆ)
// ที่รัน: โปรเซสแยกที่ปิดไฟล์ คำสั่ง และ worker ด้วย --permission ของ Node + vm ที่ไม่มี require/process/fetch และไม่มีตัวแปรแวดล้อมของผู้ใช้
const { spawn } = require('child_process');

const S = d => ({ type: 'string', description: d });
const SCRIPT_TOOL = { type: 'function', function: { name: 'script', description: `Do many steps in ONE call: write a short JavaScript program that calls the tools as functions and returns only what you need to see. One script replaces many rounds, and only its result enters the conversation. Use it when the next steps need no decision from you in between: search then read the matches, several edits then the tests.
Functions (await them): read(path, {offset, limit}) → text; grep(regex, {path, glob, ignore_case}) → [{path, line, text}]; glob(pattern, folder) → [path]; ls(folder) → [name]; map(name, {path}) → text: where a function, class or route is defined and which function uses it on which line (better than grep for callers); rename(from, to, {path}) → text: a function, class or variable renamed in the whole project, imports and calls followed; other things that only share the name are left alone and listed, so no search is needed before or after; tests({files, all}) → text: only the tests that belong to the changes, with the new failures named; edit(path, old, new, {all}) replaces exact text and throws if it is not there; write(path, text); sh(command, {timeout_s}) → {code, out}; tool(name, args) → text of any other tool; print(value).
No require, fs or fetch. It stops at the first error and reports the line and the steps already done.
Example: await rename('getTax', 'taxFor', {path: 'src/tax.js'}); await edit('src/bill.js', 'rate = 7', 'rate = 10'); return await tests();`,
parameters: { type: 'object', properties: { title: S('What the script does, 3-6 words in the user\'s language'), code: S('The program. Top-level await and return work') }, required: ['code'] } } };

// ---------- ฝั่งในกล่อง (ข้อความล้วน ส่งให้โปรเซสลูกด้วย -e) ----------
// ในบริบท vm ไม่มีวัตถุจากข้างนอกเลย: __send เป็นฟังก์ชันไร้ prototype รับ-ส่งข้อความ JSON อย่างเดียว จึงไต่กลับไปหา process ไม่ได้
const PRELUDE = `(() => { 'use strict';
  const send = __send; delete globalThis.__send;
  const wait = new Map(); let n = 0, size = 0; const printed = [];
  const show = v => { if (typeof v === 'string') return v; if (v === undefined) return 'undefined'; try { return JSON.stringify(v, (k, x) => x instanceof Map ? Object.fromEntries(x) : x instanceof Set ? [...x] : typeof x === 'bigint' ? String(x) : x, 1) ?? String(v); } catch { return String(v); } };
  const lineOf = s => { const m = /script\\.js:(\\d+)/.exec(String(s || '')); return m ? +m[1] : null; };
  const call = (f, a) => { const at = lineOf(new Error().stack); return new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no, at }); send(JSON.stringify({ id, f, a })); }); };
  const str = (v, what) => { if (typeof v !== 'string' || !v) throw new TypeError(what + ' must be a non-empty string'); return v; };
  const api = {
    read: (path, o) => call('read', { path: str(path, 'path'), offset: o?.offset, limit: o?.limit }),
    grep: (pattern, o) => call('grep', { pattern: pattern instanceof RegExp ? pattern.source : str(pattern, 'pattern'), path: o?.path, glob: o?.glob, ignore_case: o?.ignore_case ?? (pattern instanceof RegExp && pattern.ignoreCase) }),
    glob: (pattern, path) => call('glob', { pattern: str(pattern, 'pattern'), path: typeof path === 'string' ? path : path?.path }),
    ls: path => call('ls', { path: path || '.' }),
    map: (name, o) => call('map', name && typeof name === 'object' ? { find: name.find || name.name, path: name.path } : { find: name, path: typeof o === 'string' ? o : o?.path }),
    rename: (from, to, o) => call('rename', { from: str(from, 'from'), to: str(to, 'to'), path: typeof o === 'string' ? o : o?.path }),
    tests: o => call('tests', Array.isArray(o) ? { files: o } : { files: o?.files, all: o?.all }),
    edit: (path, old, neu, o) => { if (typeof neu !== 'string') throw new TypeError('edit(path, old, new): new must be a string'); return call('edit', { path: str(path, 'path'), old: str(old, 'old'), neu, all: !!o?.all }); },
    write: (path, text) => { if (typeof text !== 'string') throw new TypeError('write(path, text): text must be a string'); return call('write', { path: str(path, 'path'), text }); },
    sh: (command, o) => call('sh', { command: str(command, 'command'), timeout_s: o?.timeout_s, background: o?.background }),
    tool: (name, args) => call('tool', { name: str(name, 'name'), args: args || {} }),
    sleep: ms => call('sleep', { ms: +ms || 0 }),
    print: (...v) => { const t = v.map(show).join(' '); if ((size += t.length) < 200000) printed.push(t); },
  };
  for (const [k, f] of Object.entries(api)) Object.defineProperty(globalThis, k, { value: f, writable: true, configurable: true });
  const no = () => { throw new Error('there are no modules here: use read, write, edit, grep, glob, ls, sh and tool'); };
  Object.assign(globalThis, { console: { log: api.print, info: api.print, warn: api.print, error: api.print }, require: no });
  const end = o => send(JSON.stringify({ ...o, printed: printed.join('\\n') }));
  return JSON.stringify === undefined ? null : [
    text => { const m = JSON.parse(text), w = wait.get(m.id); if (!w) return; wait.delete(m.id); if (m.err === undefined) return w.ok(m.out); const e = new Error(m.err); e.line = w.at; w.no(e); },
    run => { let p; try { p = run(); } catch (e) { return end({ done: 1, err: String(e?.message || e), line: lineOf(e?.stack) }); } p.then(v => end({ done: 1, value: v === undefined ? null : show(v), none: v === undefined }), e => end({ done: 1, err: String(e?.message ?? e), name: String(e?.name || ''), line: e?.line ?? lineOf(e?.stack) })); },
  ];
})()`;
const RUNNER = `'use strict'; const vm = require('vm'); let buf = '', deliver = null;
const out = t => { process.stdout.write(t + '\\n'); };
const send = t => { out(String(t)); }; Object.setPrototypeOf(send, null);
const begin = code => {
  const ctx = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } }); ctx.__send = send;
  const [d, start] = vm.runInContext(${JSON.stringify(PRELUDE)}, ctx, { filename: 'kit.js' }); deliver = d;
  let run; try { run = vm.runInContext('(async () => {\\n' + code + '\\n})', ctx, { filename: 'script.js', lineOffset: -1 }); } catch (e) { const m = /script\\.js:(\\d+)/.exec(String(e && e.stack)); return out(JSON.stringify({ done: 1, err: String(e && e.message), name: 'SyntaxError', line: m ? +m[1] : null, printed: '' })); }
  start(run);
};
process.stdin.setEncoding('utf8'); process.stdin.on('data', s => { buf += s; for (let i; (i = buf.indexOf('\\n')) >= 0;) { const t = buf.slice(0, i); buf = buf.slice(i + 1); if (!deliver) begin(JSON.parse(t).code); else deliver(t); } }); process.stdin.on('end', () => process.exit(0));`;
const NODE_FLAG = (() => { const [a, b] = process.versions.node.split('.').map(Number); return a > 23 || (a === 23 && b >= 5) || (a === 22 && b >= 13) ? '--permission' : '--experimental-permission'; })();

// ---------- ฝั่งนอกกล่อง ----------
const isErr = o => typeof o === 'string' && o.startsWith('Error');
const textOf = o => typeof o === 'string' ? o : String(o?.text ?? '');
const SYN = /\[syntax error[\s\S]*/;
const only = (a, l) => Object.fromEntries(l.filter(k => a[k] != null).map(k => [k, a[k]]));
const DENY = new Set(['script', 'propose_plan', 'todo_write']); // ซ้อนกันไม่ได้ · แผนกับรายการงานเป็นเรื่องที่ผู้ใช้ต้องเห็นตรง ๆ
// call(name, args) = เครื่องมือจริงของงาน (คืนข้อความ หรือ { raw } เมื่อขอ raw) · onStep({ name, args }) = ให้หน้าจอเห็นแต่ละขั้น
// คืน { ok, text, steps, images } โดย text คือสิ่งที่โมเดลเห็น
async function runScript(code, { call, signal, onStep = () => {}, isRead = () => false, idleMs = 20000, maxMs = 15 * 60e3, maxSteps = 400 }) {
  const steps = [], changed = new Set(), notes = [], images = []; let queue = Promise.resolve();
  const one = async (name, args) => {
    if (signal?.aborted) throw new Error('หยุดแล้ว'); if (steps.length >= maxSteps) throw new Error(`more than ${maxSteps} steps in one script: split the work`);
    const st = { name, on: String(args.path || args.command || args.pattern || args.url || args.query || args.find || args.from || '').split('\n')[0].slice(0, 100), ok: false }; steps.push(st); onStep({ name, args });
    const o = await call(name, args); if (isErr(o)) throw new Error(o.replace(/^Error:?\s*/, '')); st.ok = true; if (o?.images?.length) images.push(...o.images);
    const syn = SYN.exec(textOf(o)); if (syn) notes.push(syn[0].slice(0, 600)); return o;
  };
  const F = {
    read: async a => { const o = await one('read_file', { path: a.path, raw: true }), t = String(o?.raw ?? ''); if (a.offset == null && a.limit == null) return t; const l = t.split('\n'), i = Math.max(1, +a.offset || 1) - 1; return l.slice(i, a.limit == null ? undefined : i + Math.max(0, +a.limit || 0)).join('\n'); },
    grep: async a => (await one('grep', { pattern: a.pattern, ...(a.path ? { path: a.path } : {}), ...(a.glob ? { glob: a.glob } : {}), ignore_case: !!a.ignore_case, raw: true }))?.raw ?? [],
    glob: async a => (await one('glob', { pattern: a.pattern, ...(a.path ? { path: a.path } : {}), raw: true }))?.raw ?? [],
    ls: async a => textOf(await one('list_dir', { path: a.path })).split('\n').filter(x => x && x !== '(ว่าง)').map(x => x.startsWith('[dir] ') ? x.slice(6) + '/' : x),
    map: async a => textOf(await one('code_map', only(a, ['find', 'path']))),
    rename: async a => textOf(await one('change_all', { action: 'rename', ...only(a, ['from', 'to', 'path']) })),
    tests: async a => textOf(await one('run_tests', only(a, ['files', 'all']))),
    // แก้ด้วยข้อความเดิมที่ต้องตรงทุกตัว จึงไม่ใช่การเดา: อ่านให้เองก่อน ไม่ต้องให้สคริปต์เรียก read ซ้ำ
    edit: async a => { await call('read_file', { path: a.path, raw: true }); const o = await one('edit_file', { path: a.path, old_string: a.old, new_string: a.neu, ...(a.all ? { replace_all: true } : {}) }); changed.add(a.path); return textOf(o).split('\n')[0]; },
    write: async a => { const o = await one('write_file', { path: a.path, content: a.text }); changed.add(a.path); return textOf(o).split('\n')[0]; },
    sh: async a => {
      const o = textOf(await one('bash', { command: a.command, ...(a.timeout_s ? { timeout_s: +a.timeout_s } : {}), ...(a.background ? { background: true } : {}) })), m = /^exit (-?\d+)[^\n]*\n?/.exec(o), code = m ? +m[1] : a.background ? 0 : null;
      const body = (m ? o.slice(m[0].length) : o).replace(/^stdout:\n/, '');
      if (code) notes.push(`sh exit ${code}: ${a.command.split('\n')[0].slice(0, 120)}\n${body.slice(-1200)}`); else if (code === null) notes.push(o.slice(0, 400)); // คำสั่งที่พังต้องไม่หายไปเงียบ ๆ แม้สคริปต์ลืมรายงาน
      return { code, out: body };
    },
    tool: async a => { if (DENY.has(a.name)) throw new Error(`${a.name} cannot be used inside a script: call it directly`); const o = textOf(await one(a.name, a.args && typeof a.args === 'object' ? a.args : {})); if (a.args?.path && /^(write_file|edit_file|multi_edit|make_document)$/.test(a.name)) changed.add(a.args.path); return o; },
    sleep: ({ ms }) => new Promise(ok => setTimeout(() => ok(null), Math.min(60000, Math.max(0, ms)))),
  };
  const serial = (f, a) => !(['read', 'grep', 'glob', 'ls', 'map', 'sleep'].includes(f) || (f === 'tool' && isRead(a.name)));
  const end = await new Promise(done => {
    const ch = spawn(process.execPath, [NODE_FLAG, '--no-warnings', '--max-old-space-size=256', '-e', RUNNER], { env: { ELECTRON_RUN_AS_NODE: '1', ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}) }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let buf = '', err = '', busy = 0, idle, over = false;
    const finish = o => { if (over) return; over = true; clearTimeout(idle); clearTimeout(cap); signal?.removeEventListener?.('abort', stop); ch.stdin.end(); ch.kill('SIGKILL'); done(o); };
    const arm = () => { clearTimeout(idle); if (!busy) idle = setTimeout(() => finish({ err: `the script ran ${idleMs / 1000} s without calling a tool (endless loop?)` }), idleMs); };
    const cap = setTimeout(() => finish({ err: `the script took longer than ${maxMs / 60e3} minutes` }), maxMs), stop = () => finish({ err: 'หยุดแล้ว' });
    signal?.addEventListener?.('abort', stop, { once: true }); if (signal?.aborted) return stop();
    const reply = o => { busy--; if (!over) { ch.stdin.write(JSON.stringify(o) + '\n'); arm(); } };
    const handle = m => {
      if (m.done) return finish(m); busy++; clearTimeout(idle);
      const go = async () => { try { const o = await F[m.f](m.a); reply({ id: m.id, out: o ?? null }); } catch (e) { reply({ id: m.id, err: String(e?.message || e).slice(0, 4000) }); } };
      if (serial(m.f, m.a)) queue = queue.then(go); else go();
    };
    ch.stdout.setEncoding('utf8'); ch.stdout.on('data', s => { buf += s; for (let i; (i = buf.indexOf('\n')) >= 0;) { const t = buf.slice(0, i); buf = buf.slice(i + 1); let m; try { m = JSON.parse(t); } catch { continue; } if (m.done || typeof F[m.f] === 'function') handle(m); } });
    ch.stderr.on('data', s => { err = (err + s).slice(-2000); }); ch.stdin.on('error', () => {});
    ch.on('error', e => finish({ err: 'the script could not start: ' + e.message })); ch.on('exit', () => finish({ err: /heap out of memory/i.test(err) ? 'the script used too much memory (256 MB)' : 'the script stopped unexpectedly' + (err.trim() ? ': ' + err.trim().split('\n')[0].slice(0, 300) : '') }));
    ch.stdin.write(JSON.stringify({ code: String(code) }) + '\n'); arm();
  });
  await queue.catch(() => {}); // ขั้นที่ค้างอยู่ตอนสคริปต์จบต้องเสร็จก่อนรายงาน ไม่งั้นรายการไฟล์ที่แก้ไม่ครบ
  const n = {}; for (const s of steps) if (s.ok) n[s.name] = (n[s.name] || 0) + 1;
  const did = Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', '), files = [...changed];
  const list = files.length ? `\nChanged files: ${files.slice(0, 40).join(', ')}${files.length > 40 ? ` and ${files.length - 40} more` : ''}` : '';
  const seen = notes.length ? '\nProblems seen:\n' + [...new Set(notes)].slice(0, 6).join('\n---\n') : '';
  const said = end.printed ? '\nPrinted:\n' + end.printed : '';
  if (end.err !== undefined) return { ok: false, steps, images, text: `Error: the script stopped${end.line ? ` at line ${end.line}` : ''}: ${end.name && !/^Error$/.test(end.name) ? end.name + ': ' : ''}${end.err}\nDone before that: ${did || 'nothing'}${list}${files.length ? ' (these changes are saved: do not repeat them)' : ''}${seen}${said}` };
  return { ok: true, steps, images, text: `Script done: ${did || 'no tools used'}${list}${seen}${said}${end.none ? (said ? '' : '\n(nothing was returned or printed: return what you need to see)') : '\nResult:\n' + end.value}` };
}

module.exports = { SCRIPT_TOOL, runScript };
