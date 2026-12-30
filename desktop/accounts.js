// บัญชี AI ของลูกค้าเอง (Claude Code, Codex, Antigravity …) กี่บัญชีก็ได้ต่อค่าย: แต่ละบัญชีมีโฟลเดอร์ตั้งค่าของตัวเองในเครื่องนี้
// · ล็อกอินด้วยคำสั่งของโปรแกรมค่ายนั้นเองในหน้าต่างเทอร์มินัลที่ลูกค้าเห็น · แอปนี้ไม่อ่าน ไม่คัดลอก ไม่ส่งไฟล์ล็อกอิน เก็บแค่ชื่อที่ลูกค้าตั้งกับลิมิตที่โปรแกรมรายงาน
// · ใช้โปรแกรมตัวจริงที่ลูกค้าติดตั้ง ไม่แก้ไฟล์ของมัน ไม่ปลอมตัวเป็นโปรแกรมอื่น
'use strict';
const fs = require('fs'), fsp = require('fs/promises'), os = require('os'), path = require('path'), crypto = require('crypto');
const { connect, open, lines, hello } = require('./acp');

const WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const npm = pkg => ({ win: `npm install -g ${pkg}`, unix: `npm install -g ${pkg}` });
/** home(dir) = ตัวแปรที่ชี้โฟลเดอร์ของบัญชี · via = วิธีสั่งงาน · one = โปรแกรมเก็บล็อกอินไว้ที่เครื่องชุดเดียว แยกหลายบัญชีไม่ได้ · login ว่าง = ล็อกอินในหน้าของโปรแกรมเอง */
const PROGRAMS = {
  claude: { name: 'Claude Code', by: 'Anthropic', bin: ['claude'], home: d => ({ CLAUDE_CONFIG_DIR: d }), via: 'claude', login: ['auth', 'login'], install: { win: 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex"', unix: 'curl -fsSL https://claude.ai/install.sh | bash' } },
  codex: { name: 'Codex', by: 'OpenAI', bin: ['codex'], home: d => ({ CODEX_HOME: d }), via: 'codex', login: ['login'], install: npm('@openai/codex') },
  antigravity: { name: 'Antigravity CLI', by: 'Google', bin: ['agy', 'antigravity'], home: () => ({}), one: true, via: 'acp', acp: ['acp', '--process-per-session'], login: ['login'], install: { win: 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://antigravity.google/cli/install.ps1 | iex"', unix: 'curl -fsSL https://antigravity.google/cli/install.sh | bash' } },
  gemini: { name: 'Gemini CLI', by: 'Google', bin: ['gemini'], home: d => ({ GEMINI_CLI_HOME: d }), via: 'acp', acp: ['--acp'], login: [], install: npm('@google/gemini-cli') },
  grok: { name: 'Grok Build', by: 'xAI', bin: ['grok'], home: d => ({ GROK_HOME: d }), via: 'acp', acp: ['agent', 'stdio'], login: ['login'], install: npm('@xai-official/grok') },
  copilot: { name: 'Copilot CLI', by: 'GitHub', bin: ['copilot'], home: d => ({ COPILOT_HOME: d }), via: 'acp', acp: ['--acp'], login: ['login'], install: npm('@github/copilot') },
  qwen: { name: 'Qwen Code', by: 'Alibaba', bin: ['qwen'], home: d => ({ QWEN_HOME: d }), via: 'acp', acp: ['--acp'], login: [], install: npm('@qwen-code/qwen-code') },
  kimi: { name: 'Kimi Code', by: 'Moonshot AI', bin: ['kimi'], home: d => ({ KIMI_CODE_HOME: d }), via: 'acp', acp: ['acp'], login: ['login'], install: npm('@moonshot-ai/kimi-code') },
  opencode: { name: 'OpenCode', by: 'OpenCode', bin: ['opencode'], home: d => ({ XDG_DATA_HOME: path.join(d, 'data'), XDG_CONFIG_HOME: path.join(d, 'config'), XDG_STATE_HOME: path.join(d, 'state') }), via: 'acp', acp: ['acp'], login: ['auth', 'login'], install: npm('opencode-ai') },
};
// คีย์หรือที่อยู่เซิร์ฟเวอร์ที่ตั้งไว้ในเครื่องมาก่อนการล็อกอินเสมอ: ปล่อยไว้ = งานไปออกที่บัญชีอื่น (รวมถึงของ Kyber เองที่ลูกค้าตั้งไว้ใช้กับโปรแกรมเดียวกัน)
const STRIP = /^(?:ANTHROPIC_\w+|CLAUDE_CODE_\w+|CLAUDE_CONFIG_DIR|CLAUDECODE|OPENAI_\w+|CODEX_\w+|GEMINI_\w+|GOOGLE_(?:API_KEY|GENAI_\w+|CLOUD_PROJECT)|XAI_\w+|GROK_\w+|COPILOT_\w+|QWEN_\w+|DASHSCOPE_\w+|KIMI_\w+|MOONSHOT_\w+|OPENCODE\w*|KYBER_\w+|ELECTRON_RUN_AS_NODE|NODE_OPTIONS|NODE_TEST_CONTEXT)$/i, GH = /^(?:GH|GITHUB)_TOKEN$/i;

/** ที่ที่ตัวติดตั้งของแต่ละค่ายวางโปรแกรมไว้: แอปที่เปิดจากไอคอนไม่ได้ PATH ของเทอร์มินัลมาด้วย (โดยเฉพาะ Mac) */
function places(env = process.env, home = os.homedir()) {
  const l = (env.PATH || env.Path || '').split(path.delimiter), j = (...x) => l.push(path.join(...x));
  if (WIN) { for (const b of [env.APPDATA && path.join(env.APPDATA, 'npm'), env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs', 'Antigravity', 'bin'), env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'agy', 'bin'), env.ProgramFiles && path.join(env.ProgramFiles, 'nodejs')]) if (b) l.push(b); } else l.push('/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin');
  for (const d of [['.local', 'bin'], ['.npm-global', 'bin'], ['.bun', 'bin'], ['.volta', 'bin'], ['.grok', 'bin'], ['.opencode', 'bin'], ['.antigravity', 'bin'], ['.kimi-code', 'bin']]) j(home, ...d);
  for (const base of [path.join(home, '.nvm', 'versions', 'node'), path.join(home, '.local', 'share', 'fnm', 'node-versions')]) try { for (const v of fs.readdirSync(base).sort().reverse().slice(0, 4)) l.push(path.join(base, v, 'bin'), path.join(base, v, 'installation', 'bin')); } catch { /* ไม่มีตัวจัดการรุ่น */ }
  return [...new Set(l.filter(Boolean))];
}
function find(names, dirs = places()) { for (const d of dirs) for (const n of names) for (const x of WIN ? ['.exe', '.cmd', '.bat'] : ['']) { const f = path.join(d, n + x); try { if (fs.statSync(f).isFile()) return f; } catch { /* ไม่มี */ } } return null; }

/** ชื่อช่วงลิมิตจากความยาว: 5 ชั่วโมง / สัปดาห์ / เดือน */
const spanName = min => !min ? 'other' : min <= 60 * 12 ? '5h' : min <= 60 * 24 * 2 ? 'day' : min <= 60 * 24 * 10 ? 'week' : 'month';
const pct = n => Number.isFinite(+n) ? Math.max(0, Math.min(100, Math.round(+n * 10) / 10)) : null, when = t => { if (t == null || t === '') return null; const n = typeof t === 'number' ? (t < 1e12 ? t * 1000 : t) : Date.parse(t); return Number.isFinite(n) ? n : null; };
/** ลิมิตที่ Claude Code รายงานใน /usage · รูปแบบนี้ค่ายบอกว่าอาจเปลี่ยน จึงรับเฉพาะที่อ่านออก */
function claudeLimits(rep) { const l = rep?.rate_limits?.limits; if (!Array.isArray(l)) return null; return l.map(x => ({ k: x.group === 'session' || x.kind === 'session' ? '5h' : 'week', ...(x.scope?.model?.display_name || x.scope?.surface?.display_name ? { name: String(x.scope.model?.display_name || x.scope.surface.display_name).slice(0, 40) } : {}), used: pct(x.percent), reset: when(x.resets_at) })).filter(x => x.used !== null); }
/** บรรทัด token_count ล่าสุดในประวัติงานของ Codex: ลิมิตที่เซิร์ฟเวอร์ของค่ายส่งมากับคำตอบ */
function codexLimits(rl) { if (!rl) return null; const l = [rl.primary, rl.secondary].filter(Boolean).map(x => ({ k: spanName(x.window_minutes), used: pct(x.used_percent), reset: when(x.resets_at) })).filter(x => x.used !== null); return l.length ? l : null; }
function grokLimits(j) { if (j?.status !== 'ok' || j.usedPercent == null) return null; return [{ k: j.period === 'monthly' ? 'month' : 'week', used: pct(j.usedPercent), reset: when(j.resetsAt) }]; }
/** agy usage --json: หนึ่งแถวต่อลิมิต · คู่มือไม่บอกชื่อช่อง จึงอ่านจากความหมายของชื่อช่อง ถ้าไม่แน่ใจ = ไม่แสดง */
function agyLimits(j) {
  const rows = []; (function dig(x, d) { if (!x || d > 5) return; if (Array.isArray(x)) return x.forEach(y => dig(y, d + 1)); if (typeof x !== 'object') return; const keys = Object.keys(x), g = re => keys.find(k => re.test(k)), left = g(/remaining.*(percent|fraction)|percent.*(left|remaining)/i), used = g(/used.*(percent|fraction)|percent.*used/i), reset = g(/reset/i);
    if ((left || used) && reset) { const v = +x[left || used], frac = /fraction/i.test(left || used) ? v * 100 : v, name = x[g(/model|group|name|label/i)], kind = String(x[g(/limit|window|period|kind|type/i)] ?? ''); if (Number.isFinite(frac)) rows.push({ k: /week/i.test(kind) ? 'week' : /month/i.test(kind) ? 'month' : /day|daily/i.test(kind) ? 'day' : /hour|5h|session/i.test(kind) ? '5h' : 'other', ...(typeof name === 'string' && name ? { name: name.slice(0, 40) } : {}), used: pct(left ? 100 - frac : frac), reset: when(x[reset]) }); return; }
    for (const k of keys) dig(x[k], d + 1); })(j, 0);
  return rows.length ? rows.slice(0, 8) : null;
}

/** x: { dir, load() → [บัญชี], save(list), openPath(file), report(e), changed(), home?, env? } */
function createAccounts(x) {
  const mem = new Map(), busy = new Map(), envNow = () => x.env || process.env, home = x.home || os.homedir();
  const all = () => x.load() || [], get = id => all().find(a => a.id === id), P = a => PROGRAMS[a?.prog], binOf = prog => find(PROGRAMS[prog]?.bin || [], places(envNow(), home));
  const put = (id, o) => { const l = all().map(a => a.id === id ? { ...a, ...o } : a); x.save(l); x.changed?.(); return l.find(a => a.id === id); }, dirOf = a => path.join(x.dir, a.id), homeOf = a => path.join(dirOf(a), 'home');
  function envOf(a) {
    const p = P(a), e = {}; for (const [k, v] of Object.entries(envNow())) if (!STRIP.test(k) && !(a.prog === 'copilot' && GH.test(k))) e[k] = v;
    const bin = binOf(a.prog), key = Object.keys(e).find(k => /^path$/i.test(k)) || 'PATH'; e[key] = [...new Set([...(bin ? [path.dirname(bin)] : []), ...places(envNow(), home)])].filter(d => fs.existsSync(d)).join(path.delimiter);
    if (a.prog === 'claude') e.CLAUDE_CODE_ENTRYPOINT = undefined; Object.assign(e, p.home(homeOf(a))); for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k]; return e;
  }
  /** รันคำสั่งสั้น ๆ ของโปรแกรมนั้นด้วยบัญชีนี้ */
  const ask = (a, args, { input = '', ms = 25e3, cwd } = {}) => new Promise(ok => {
    const bin = binOf(a.prog); if (!bin) return ok({ code: -1, out: '', err: 'not installed' }); let out = '', err = '', done = false; const p = open(bin, args, { cwd: cwd || desk(a), env: envOf(a) }), end = code => { if (done) return; done = true; clearTimeout(t); ok({ code, out, err }); }, t = setTimeout(() => { p.stop(); end(-2); }, ms);
    p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8'); p.stdout.on('data', d => { out = (out + d).slice(-4e5); }); p.stderr.on('data', d => { err = (err + d).slice(-2e4); }); p.once('error', () => end(-1)); p.once('close', c => end(c ?? -3)); p.stdin.end(input);
  });
  /** โฟลเดอร์ว่างของบัญชี: ที่ให้คำสั่งตรวจสถานะรันโดยไม่ไปแตะโปรเจกต์ใด */
  const desk = a => { const d = path.join(dirOf(a), 'desk'); fs.mkdirSync(d, { recursive: true }); return d; };

  async function signedIn(a) { // true / false / null = ถามไม่ได้
    const say = r => (r.code === -1 || r.code === -2 ? null : r.code === 0);
    if (a.prog === 'claude') { const r = await ask(a, ['auth', 'status']); try { return !!JSON.parse(r.out).loggedIn; } catch { return say(r); } }
    if (a.prog === 'codex') { const r = await ask(a, ['login', 'status']); return /not logged in/i.test(r.out + r.err) ? false : say(r); }
    if (a.prog === 'antigravity') return say(await ask(a, ['login', '--status']));
    const c = connect({ file: binOf(a.prog), args: P(a).acp, env: envOf(a), cwd: desk(a) }); // โปรแกรมที่คุยผ่านมาตรฐานกลาง: เปิดแชตเปล่าได้ = ล็อกอินแล้ว (ยังไม่เรียกโมเดล)
    try { await c.call('initialize', hello, 25e3); await c.call('session/new', { cwd: desk(a), mcpServers: [] }, 25e3); return true; } catch (e) { return e.auth ? false : null; } finally { c.stop(); }
  }
  /** ลิมิตคงเหลือที่โปรแกรมรายงานเอง · null = ค่ายนี้ไม่บอก */
  async function limitsOf(a) {
    if (a.prog === 'claude') { const r = await ask(a, ['-p', '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--no-session-persistence'], { input: '/usage', ms: 4e4 }); for (const l of r.out.split('\n')) { if (!l.includes('usage_report')) continue; try { return claudeLimits(JSON.parse(l).usage_report); } catch { /* บรรทัดไม่ครบ */ } } return null; }
    if (a.prog === 'codex') return codexLimits(await lastCodex(path.join(homeOf(a), 'sessions')));
    if (a.prog === 'antigravity' || a.prog === 'grok') { const r = await ask(a, ['usage', '--json']); try { const j = JSON.parse(r.out); return a.prog === 'grok' ? grokLimits(j) : agyLimits(j); } catch { return null; } }
    return null;
  }
  const lookNow = async (id, o = {}) => {
    const a = get(id); if (!a) return null; if (!binOf(a.prog)) { mem.set(id, { ...mem.get(id), st: 'missing' }); x.changed?.(); return view(a); }
    const st = await signedIn(a).catch(() => null), was = mem.get(id) || {}; mem.set(id, { ...was, st: st === true ? 'in' : st === false ? 'out' : was.st || 'unknown' });
    if (st === true && o.limits !== false) { const l = await limitsOf(a).catch(() => null), now = Date.now(); if (l) put(id, { lim: l, limAt: now, ...(a.rest && !l.some(w => w.used >= 100 && (!w.reset || w.reset > now)) && (a.prog !== 'codex') ? { rest: null } : {}) }); else mem.set(id, { ...mem.get(id), quiet: true }); }
    x.changed?.(); return view(get(id));
  };
  /** ถามสถานะบัญชีเดียวกันซ้อนกันไม่ได้: คำขอที่มาระหว่างนั้นรอคำตอบเดียวกัน */
  const check = (id, o) => { if (!busy.has(id)) busy.set(id, lookNow(id, o).catch(e => { x.report?.(e); return null; }).finally(() => busy.delete(id))); return busy.get(id); };
  function view(a) {
    const m = mem.get(a.id) || {}, now = Date.now(), rest = a.rest && (!a.rest.until || a.rest.until > now) ? a.rest : null;
    return { id: a.id, prog: a.prog, name: P(a).name, by: P(a).by, label: a.label, st: !binOf(a.prog) ? 'missing' : m.st || (a.in ? 'in' : 'unknown'), busy: busy.has(a.id), lim: (a.lim || []).map(w => w.reset && w.reset < now ? { ...w, used: 0, reset: null } : w), at: a.limAt || null, tells: !!(a.lim?.length) || !m.quiet, rest, one: !!P(a).one };
  }

  /** เปิดหน้าต่างเทอร์มินัลจริงให้ลูกค้าเห็น: ชื่อคำสั่งมาจากตารางในไฟล์นี้เท่านั้น */
  function terminal(name, { title, note, env = {}, unset = [], run }) {
    const dir = path.join(x.dir, 'windows'); fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, name + (WIN ? '.cmd' : MAC ? '.command' : '.sh'));
    if (WIN) { const q = s => String(s).replace(/%/g, '%%'); fs.writeFileSync(f, ['@echo off', 'chcp 65001 >nul', `title ${q(title)}`, ...unset.map(k => `set "${k}="`), ...Object.entries(env).map(([k, v]) => `set "${k}=${q(v)}"`), ...note.map(l => l ? `echo ${q(l).replace(/[&|<>^]/g, '^$&')}` : 'echo.'), 'echo.', `call ${run.map(s => /^[\w.:\\/=@-]+$/.test(s) ? s : `"${q(s)}"`).join(' ')}`, 'echo.', 'pause'].join('\r\n') + '\r\n'); return x.openPath(f); }
    const q = s => `'${String(s).replace(/'/g, `'\\''`)}'`; fs.writeFileSync(f, ['#!/bin/bash', `printf '\\033]0;%s\\007' ${q(title)}`, ...unset.map(k => `unset ${k}`), ...Object.entries(env).map(([k, v]) => `export ${k}=${q(v)}`), ...note.map(l => `echo ${q(l)}`), 'echo', run.map(q).join(' '), 'echo', `read -n 1 -s -r -p ${q('Press any key to close')}`].join('\n') + '\n', { mode: 0o700 }); fs.chmodSync(f, 0o700); if (MAC) return x.openPath(f);
    const term = [['x-terminal-emulator', ['-e']], ['gnome-terminal', ['--']], ['konsole', ['-e']], ['xfce4-terminal', ['-x']], ['kitty', []], ['alacritty', ['-e']], ['xterm', ['-e']]].map(([b, o]) => [find([b], places(envNow(), home)), o]).find(([b]) => b); if (!term) throw new Error('No terminal program was found on this computer'); const c = require('child_process').spawn(term[0], [...term[1], f], { detached: true, stdio: 'ignore' }); c.on('error', e => x.report?.(e)); c.unref(); return undefined;
  }
  const gone = () => Object.keys(envNow()).filter(k => STRIP.test(k) && /^\w+$/.test(k));
  const inTerm = (a, args, note, tag) => { const bin = binOf(a.prog); if (!bin) throw new Error(`${P(a).name} is not installed on this computer yet`); const e = envOf(a), own = P(a).home(homeOf(a)); fs.mkdirSync(homeOf(a), { recursive: true }); for (const d of Object.values(own)) fs.mkdirSync(d, { recursive: true }); return terminal(`${tag}-${a.id}`, { title: `${P(a).name} - ${a.label.replace(/["<>|&^%]/g, '')}`, note, unset: [...gone(), ...(a.prog === 'copilot' ? ['GH_TOKEN', 'GITHUB_TOKEN'] : [])], env: { ...own, PATH: e.PATH || e.Path }, run: [bin, ...args] }); };
  const waits = new Map();
  /** หน้าต่างล็อกอินของโปรแกรมเปิดแล้ว: ถามสถานะทุก 4 วินาที ไม่เกิน 10 นาที */
  function login(id) {
    const a = get(id); if (!a) throw new Error('This account is not here any more'); const p = P(a);
    inTerm(a, p.login, p.login.length ? [`This window belongs to ${p.name}. Sign in with your own account.`, 'Kyber does not see your password and does not read the sign-in file.'] : [`This window belongs to ${p.name}. Choose how to sign in, then close it.`, 'Kyber does not see your password and does not read the sign-in file.'], 'signin');
    clearInterval(waits.get(id)); const end = Date.now() + 10 * 60e3, t = setInterval(async () => { if (Date.now() > end || !get(id)) { clearInterval(t); waits.delete(id); return; } if (busy.has(id)) return; const v = await check(id, { limits: false }); if (v?.st === 'in') { clearInterval(t); waits.delete(id); put(id, { in: true }); check(id); } }, x.every || 4e3); t.unref?.(); waits.set(id, t); return view(a);
  }
  return {
    PROGRAMS, get, envOf, homeOf, dirOf, desk, binOf, check, view, limitsOf, signedIn,
    /** โปรแกรมทั้งหมดที่รองรับ + ติดตั้งแล้วหรือยัง */
    programs: () => Object.entries(PROGRAMS).map(([id, p]) => ({ id, name: p.name, by: p.by, one: !!p.one, has: !!binOf(id), install: p.install[WIN ? 'win' : 'unix'] })),
    list: () => all().filter(a => PROGRAMS[a.prog]).map(view),
    add(prog, label) {
      const p = PROGRAMS[prog]; if (!p) throw new Error('This program is not supported'); if (!binOf(prog)) throw new Error(`${p.name} is not installed on this computer yet`); if (p.one && all().some(a => a.prog === prog)) throw new Error(`${p.name} keeps one sign-in per computer user, so it can hold one account here`);
      const n = all().filter(a => a.prog === prog).length, a = { id: crypto.randomBytes(6).toString('hex'), prog, label: String(label || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 40) || (n ? `${p.name} ${n + 1}` : p.name), at: Date.now() }; fs.mkdirSync(homeOf(a), { recursive: true, mode: 0o700 });
      if (prog === 'codex') fs.writeFileSync(path.join(homeOf(a), 'config.toml'), '# Written by Kyber Desktop when this account was added. You can change it.\napproval_policy = "never"\nsandbox_mode = "workspace-write"\n\n[sandbox_workspace_write]\nnetwork_access = true\n', { mode: 0o600 });
      x.save([...all(), a]); x.changed?.(); return view(a);
    },
    rename: (id, label) => { const t = String(label || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 40); return t && get(id) ? view(put(id, { label: t })) : null; },
    login,
    /** เปิดโปรแกรมนั้นด้วยบัญชีนี้ ให้ลูกค้าดูหรือตั้งค่าเอง เช่น เลือกโมเดล */
    openProgram: id => { const a = get(id); if (!a) return; inTerm(a, [], [`${P(a).name} with the account "${a.label.replace(/["<>|&^%]/g, '')}". What you set here is used by your Dex too.`], 'open'); },
    install: prog => { const p = PROGRAMS[prog]; if (!p) throw new Error('This program is not supported'); const c = p.install[WIN ? 'win' : 'unix'], file = WIN ? ['cmd', '/c', c] : ['bash', '-lc', c]; if (!WIN) return terminal('install-' + prog, { title: `Install ${p.name}`, note: [`Installing ${p.name} from ${p.by}:`, c], run: file }); return installWin(prog, p, c); },
    /** ลบบัญชีออกจากเครื่องนี้: ให้โปรแกรมออกจากระบบเองก่อน แล้วลบโฟลเดอร์ของบัญชี */
    async remove(id) { const a = get(id); if (!a) return; clearInterval(waits.get(id)); waits.delete(id); const out = { claude: ['auth', 'logout'], codex: ['logout'], grok: ['logout'], antigravity: ['logout'] }[a.prog]; if (out && binOf(a.prog)) await ask(a, out, { ms: 15e3 }).catch(() => {}); await fsp.rm(dirOf(a), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(e => x.report?.(e)); for (const t of ['signin', 'open']) for (const e of ['.cmd', '.command', '.sh']) await fsp.rm(path.join(x.dir, 'windows', `${t}-${id}${e}`), { force: true }).catch(() => {}); mem.delete(id); x.save(all().filter(q => q.id !== id)); x.changed?.(); },
    /** งานชนลิมิต: พักบัญชีนี้ถึงเวลาที่ค่ายบอก (ไม่บอก = ถามใหม่ใน 1 ชั่วโมง) */
    full: (id, until) => { const a = get(id); if (!a) return null; const t = until && until > Date.now() ? until : null; put(id, { rest: { until: t || Date.now() + 36e5, known: !!t, at: Date.now() } }); return view(get(id)); },
    /** ลิมิตที่เห็นระหว่างรันงาน: อัปเดตการ์ดโดยไม่ต้องถามซ้ำ */
    seen: (id, lim) => { if (get(id) && lim?.length) put(id, { lim, limAt: Date.now() }); },
    ok: id => { const a = get(id); if (a?.rest || !a?.in) put(id, { rest: null, in: true }); mem.set(id, { ...mem.get(id), st: 'in' }); },
    out: id => { mem.set(id, { ...mem.get(id), st: 'out' }); if (get(id)?.in) put(id, { in: false }); },
    stop: () => { for (const t of waits.values()) clearInterval(t); waits.clear(); },
  };
  /** Windows: คำสั่งติดตั้งมีเครื่องหมายคำพูดกับ | จึงเขียนเป็นบรรทัดของไฟล์ .cmd ตรง ๆ (ข้อความมาจากตารางในไฟล์นี้) */
  function installWin(prog, p, c) { const dir = path.join(x.dir, 'windows'), f = path.join(dir, `install-${prog}.cmd`); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, ['@echo off', 'chcp 65001 >nul', `title Install ${p.name}`, `echo Installing ${p.name} from ${p.by}`, 'echo.', /^npm /.test(c) ? 'call ' + c : c, 'echo.', 'pause'].join('\r\n') + '\r\n'); return x.openPath(f); }
}
/** ไฟล์ประวัติงานล่าสุดของ Codex → rate_limits บรรทัดสุดท้ายที่มี (อ่านเฉพาะท้ายไฟล์) */
async function lastCodex(root) {
  const files = []; await (async function walk(d, deep) { for (const it of (await fsp.readdir(d, { withFileTypes: true }).catch(() => [])).sort((a, b) => a.name < b.name ? 1 : -1)) { const p = path.join(d, it.name); if (it.isDirectory() && deep < 4) await walk(p, deep + 1); else if (it.name.endsWith('.jsonl')) files.push(p); if (files.length >= 6) return; } })(root, 0);
  for (const f of files) { const h = await fsp.open(f).catch(() => null); if (!h) continue; try { const { size } = await h.stat(), n = Math.min(size, 6e5), b = Buffer.alloc(n); await h.read(b, 0, n, size - n); const l = b.toString('utf8').split('\n').filter(s => s.includes('"rate_limits"')); for (let i = l.length - 1; i >= 0; i--) try { const r = JSON.parse(l[i]).payload?.rate_limits; if (r?.primary || r?.secondary) return r; } catch { /* บรรทัดแรกขาดหัว */ } } finally { await h.close(); } }
  return null;
}
module.exports = { PROGRAMS, STRIP, createAccounts, find, places, claudeLimits, codexLimits, grokLimits, agyLimits, lastCodex, lines };
