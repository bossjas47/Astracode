// บัญชี AI ของลูกค้าเอง (accounts.js): หลายบัญชีต่อค่าย แยกโฟลเดอร์ ไม่ปล่อยคีย์ที่ตั้งไว้ในเครื่องเข้าโปรแกรม อ่านลิมิตที่โปรแกรมรายงาน
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const { computer, until, WIN } = require('./fake/programs'), P = require('../accounts');
const soon = (h = 1) => Math.floor(Date.now() / 1e3) + h * 3600;

test('every account has its own folder; keys set on the computer never reach the program', async t => {
  const w = computer(t, { claude: 'claude', codex: 'codex' }), a = w.A.add('codex', 'Work'), b = w.A.add('codex'), c = w.A.add('claude'), c2 = w.A.add('claude');
  assert.deepEqual([a, b, c, c2].map(x => x.label), ['Work', 'Codex 2', 'Claude Code', 'Claude Code 2']); assert.equal(new Set([a, b, c, c2].map(x => w.A.homeOf(x))).size, 4); assert.match(a.id, /^[0-9a-f]{12}$/);
  for (const x of [a, b]) assert.match(fs.readFileSync(path.join(w.A.homeOf(x), 'config.toml'), 'utf8'), /approval_policy = "never"[\s\S]*sandbox_mode = "workspace-write"/);
  const e = w.A.envOf(w.A.get(c.id)); assert.deepEqual(Object.keys(e).filter(k => /^(ANTHROPIC|OPENAI|CODEX|CLAUDE)_/.test(k)), ['CLAUDE_CONFIG_DIR']); assert.equal(e.CLAUDE_CONFIG_DIR, w.A.homeOf(c)); assert.equal(e.GH_TOKEN, 'gh-owner', 'other settings of the computer stay'); const g = computer(t, { copilot: 'acp' }), ge = g.A.envOf(g.A.get(g.A.add('copilot').id)); assert.ok(!('GH_TOKEN' in ge) && ge.COPILOT_HOME);
  await Promise.all([a, b, c, c2].map(x => w.A.check(x.id))); const calls = w.calls(); assert.ok(calls.length >= 4); for (const k of calls) { assert.deepEqual(k.keys, [], 'no key reached the program'); assert.ok(k.home.startsWith(path.join(w.d, 'accounts'))); }
  assert.equal(new Set(calls.map(k => k.home)).size, 4); assert.deepEqual(w.A.list().map(x => x.st), ['in', 'in', 'in', 'in']); assert.deepEqual(w.errors, []);
});

test('what cannot be added says why: not installed, or one sign-in per computer', t => {
  const w = computer(t, { agy: 'acp' }); assert.throws(() => w.A.add('kimi'), /Kimi Code is not installed on this computer yet/); assert.throws(() => w.A.add('nope'), /not supported/);
  w.A.add('antigravity'); assert.throws(() => w.A.add('antigravity'), /one sign-in per computer user/); const p = w.A.programs(); assert.equal(p.length, 9); assert.deepEqual(p.filter(x => x.has).map(x => x.id), ['antigravity']); for (const x of p) assert.match(x.install, /^(powershell|npm install -g|curl -fsSL https:|winget install)/);
});

test('Claude Code: signed in or out, and the limits it reports itself', async t => {
  const w = computer(t, { claude: 'claude' }), a = w.A.add('claude'), r5 = soon(2) * 1e3, rw = soon(90) * 1e3;
  w.say({ usage: [{ kind: 'session', group: 'session', percent: 42.4, resets_at: new Date(r5).toISOString() }, { kind: 'weekly_all', group: 'weekly', percent: 11, resets_at: new Date(rw).toISOString() }, { kind: 'weekly_scoped', group: 'weekly', percent: 100, resets_at: new Date(rw).toISOString(), scope: { model: { display_name: 'Opus' } } }, { kind: 'x', group: 'y', percent: null }] });
  const v = await w.A.check(a.id); assert.equal(v.st, 'in'); assert.deepEqual(v.lim, [{ k: '5h', used: 42.4, reset: r5 }, { k: 'week', used: 11, reset: rw }, { k: 'week', name: 'Opus', used: 100, reset: rw }]); assert.deepEqual(w.A.ready(), [a.id], 'one model being full does not stop the account');
  const u = w.calls().find(c => c.usage); assert.ok(!u.args.includes('/usage') && u.args.includes('--no-session-persistence')); w.say({ in: false }); assert.equal((await w.A.check(a.id)).st, 'out'); assert.deepEqual(w.A.ready(), []);
  w.say({}); const again = await w.A.check(a.id); assert.equal(again.st, 'in'); assert.equal(again.lim.length, 3, 'limits stay when the program does not report them this time');
});

test('Codex: limits come from the last job on this computer; a window whose reset has passed counts as empty', async t => {
  const w = computer(t, { codex: 'codex' }), a = w.A.add('codex'); assert.deepEqual((await w.A.check(a.id)).lim, []); assert.equal(w.A.list()[0].tells, false);
  const put = (d, o) => { const f = path.join(w.A.homeOf(a), 'sessions', '2026', '12', d); fs.mkdirSync(f, { recursive: true }); fs.writeFileSync(path.join(f, `rollout-${d}.jsonl`), 'broken line {"rate_limits"\n' + JSON.stringify({ type: 'event_msg', payload: { rate_limits: null } }) + '\n' + (o ? JSON.stringify({ type: 'event_msg', payload: { type: 'token_count', rate_limits: o } }) + '\n' : '')); };
  const reset = soon(-1); put('28', { primary: { used_percent: 96, window_minutes: 300, resets_at: reset }, secondary: { used_percent: 41, window_minutes: 10080, resets_at: soon(50) } }); put('29', null);
  const v = await w.A.check(a.id); assert.deepEqual(v.lim.map(x => [x.k, x.used, !!x.reset]), [['5h', 0, false], ['week', 41, true]]); assert.equal(v.tells, true);
});

test('Grok and Antigravity: limits from their usage command; others say nothing about limits', async t => {
  const w = computer(t, { grok: 'acp', kimi: 'acp' }), g = w.A.add('grok'), k = w.A.add('kimi'), at = soon(30); w.say({ usage: { status: 'ok', period: 'weekly', usedPercent: 64, resetsAt: new Date(at * 1e3).toISOString() } });
  assert.deepEqual((await w.A.check(g.id)).lim, [{ k: 'week', used: 64, reset: at * 1e3 }]); const v = await w.A.check(k.id); assert.deepEqual([v.st, v.lim, v.tells], ['in', [], false]); w.say({ in: false }); assert.equal((await w.A.check(k.id)).st, 'out');
  assert.deepEqual(P.agyLimits({ groups: [{ modelGroup: 'Gemini', limitType: 'weekly', remainingFraction: 0.25, resetTime: at * 1e3 }, { modelGroup: 'Others', limitType: '5h', usedPercent: 12, resetTime: at }] }), [{ k: 'week', name: 'Gemini', used: 75, reset: at * 1e3 }, { k: '5h', name: 'Others', used: 12, reset: at * 1e3 }]); assert.equal(P.agyLimits({ hello: 1 }), null);
});

test('a full account rests until the time the company said, then takes jobs again', async t => {
  const w = computer(t, { claude: 'claude' }), a = w.A.add('claude'); await w.A.check(a.id); assert.deepEqual(w.A.ready(), [a.id]); const v = w.A.full(a.id, Date.now() + 120); assert.equal(v.rest.known, true); assert.equal(v.st, 'in'); assert.deepEqual(w.A.ready(), []);
  await new Promise(ok => setTimeout(ok, 140)); assert.deepEqual(w.A.ready(), [a.id]); assert.equal(w.A.list()[0].rest, null); const u = w.A.full(a.id, null); assert.equal(u.rest.known, false); assert.ok(u.rest.until > Date.now() + 3e6); w.A.ok(a.id); assert.deepEqual(w.A.ready(), [a.id]);
  w.A.seen(a.id, [{ k: '5h', used: 100, reset: Date.now() + 6e4 }]); assert.deepEqual(w.A.ready(), [], 'a full window is known before a job is sent'); w.A.out(a.id); assert.equal(w.A.list()[0].st, 'out');
});

test('a second person who signs in to Kyber on this computer does not see the accounts of the first', t => {
  const w = computer(t, { claude: 'claude', agy: 'acp' }); w.A.add('claude', 'Mine'); w.A.claim('aaa'); w.who = 'aaa'; w.A.add('antigravity'); assert.deepEqual(w.A.list().map(x => x.prog), ['claude', 'antigravity']); w.who = 'bbb'; assert.deepEqual(w.A.list(), []); assert.deepEqual(w.A.ready(), []); assert.equal(w.A.any(), true);
  w.A.claim('bbb'); assert.deepEqual(w.A.list(), []); assert.equal(w.A.add('claude').label, 'Claude Code'); w.who = 'aaa'; assert.equal(w.A.list().length, 2);
});

test('sign-in opens the real program in a window; the card turns to signed in by itself', { skip: WIN }, async t => {
  const w = computer(t, { claude: 'claude', 'x-terminal-emulator': 'said' }); w.say({ in: false }); const a = w.A.add('claude', "It's mine"); w.A.login(a.id); const f = path.join(w.d, 'accounts', 'windows', `signin-${a.id}.sh`), s = fs.readFileSync(f, 'utf8');
  for (const k of ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'XAI_API_KEY']) assert.match(s, new RegExp(`^unset ${k}$`, 'm'), 'also a key this app cannot see: the shell of the window may set it'); assert.match(s, /export CLAUDE_CONFIG_DIR='/); assert.match(s, /'auth' 'login'/); assert.match(s, /does not see your password/);
  const run = await new Promise(ok => execFile('bash', [f], { env: { PATH: '/usr/bin:/bin', ANTHROPIC_API_KEY: 'x', ANTHROPIC_AUTH_TOKEN: 'x', OPENAI_API_KEY: 'x', KY_SAY: path.join(w.d, 'say.json'), KY_LOG: path.join(w.d, 'calls.txt') } }, (e, o) => ok(o)).stdin.end('q')); assert.match(run, /Sign in with your own account/); const c = w.calls().find(x => x.args.join(' ') === 'auth login'); assert.deepEqual(c.keys, []); assert.equal(c.home, w.A.homeOf(a));
  await until(() => w.A.list()[0].st === 'out'); w.say({}); await until(() => w.A.list()[0].st === 'in'); await until(() => w.list[0].in === true);
});

test('Windows and Unix window scripts: names with spaces, Thai letters, quotes and percent signs', () => {
  const win = P.winScript({ title: 'Codex - a & b', note: ['50% | done', ''], env: { CODEX_HOME: 'C:\\ผู้ ใช้\\100%' }, unset: ['OPENAI_API_KEY'], run: ['C:\\Program Files\\codex.cmd', 'login'] });
  assert.ok(win.includes('chcp 65001 >nul\r\n') && win.includes('title Codex - a   b\r\n') && win.includes('echo 50%% ^| done\r\necho.\r\n') && win.includes('set "CODEX_HOME=C:\\ผู้ ใช้\\100%%"') && win.includes('set "OPENAI_API_KEY="') && win.includes('call "C:\\Program Files\\codex.cmd" login\r\n')); assert.ok(win.endsWith('pause\r\n'));
  assert.ok(P.winScript({ title: 'x', note: [], line: 'npm install -g a' }).includes('\r\ncall npm install -g a\r\n')); assert.ok(P.unixScript({ title: "it's", note: ['a $b'], env: { X: "it's" }, run: ['/a b/c'] }).includes("export X='it'\\''s'\necho 'a $b'\necho\n'/a b/c'\n"));
});

test('an API key goes to Codex only, and never into an error message', async t => {
  const w = computer(t, { codex: 'codex', claude: 'claude' }), a = w.A.add('codex'), v = await w.A.withKey(a.id, ' sk-good-1234567890 '); assert.equal(v.st, 'in'); assert.equal(w.calls().find(c => c.got).got, 'sk-good-1234567890'.length); assert.ok(!JSON.stringify(w.list).includes('sk-good'));
  await assert.rejects(w.A.withKey(a.id, 'sk-bad-1234567890'), e => /refused/.test(e.message) && !/bad/.test(e.message)); await assert.rejects(w.A.withKey(w.A.add('claude').id, 'sk-x'), /Only Codex/);
});

test('removing an account signs it out and deletes its folder only', async t => {
  const w = computer(t, { codex: 'codex' }), a = w.A.add('codex', 'A'), b = w.A.add('codex', 'B'), ha = w.A.dirOf(a), hb = w.A.dirOf(b); await w.A.remove(a.id); assert.ok(!fs.existsSync(ha)); assert.ok(fs.existsSync(hb)); assert.deepEqual(w.A.list().map(x => x.label), ['B']); assert.ok(w.calls().some(c => c.args[0] === 'logout' && c.home.startsWith(ha)));
  assert.equal(w.A.rename(b.id, '  Home\nPC ').label, 'Home PC'); assert.equal(w.A.rename(b.id, '  '), null); fs.rmSync(w.bin, { recursive: true }); await until(() => w.A.binOf('codex') === null, 2000); assert.equal(w.A.list()[0].st, 'missing');
});
