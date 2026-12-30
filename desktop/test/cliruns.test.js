// งานบนบัญชีของลูกค้าเอง (cliruns.js): โปรแกรมของค่ายรันจริงเป็นโปรเซสแยก ขออนุญาตผ่านกติกาของแอป ลิมิตเต็ม/ออกจากระบบถูกจับได้ และหยุดได้
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { computer, until } = require('./fake/programs'), { createCliRuns, risky, clock, FULL, SIGNIN } = require('../cliruns');
/** งานหนึ่งงานบนเครื่องจำลอง: asks = สิ่งที่ถามเจ้าของเครื่อง */
function world(t, prog, say, o = {}) {
  const bins = { claude: { claude: 'claude' }, codex: { codex: 'codex' } }[prog] || { [prog]: 'acp' }, w = computer(t, bins), a = w.A.add(prog, 'Work'), cwd = path.join(w.d, 'job'), agents = new Map(), asks = []; fs.mkdirSync(cwd); w.say(say);
  const R = createCliRuns({ accounts: w.A, agents, tmp: () => w.d, quiet: o.quiet, report: e => w.errors.push(e), approve: async (ag, q) => { asks.push([q.kind, q.danger, q.outside, q.args.command || q.args.path || '']); return o.yes ?? (!q.danger && !q.outside); } });
  return { ...w, w, a, cwd, agents, asks, R, go: x => R.run({ sid: 'dex1', acct: a.id, text: 'งานทดสอบ 100% "quoted"', cwd, copy: true, tools: 'all', ...x }) };
}

test('Claude Code: works in the folder, asks the owner of the computer only for what is dangerous or outside', async t => {
  const out = path.join(path.parse(process.cwd()).root, 'somewhere', 'else.txt'), x = world(t, 'claude', { key: 1, final: 'Made it.\n\nSummary: one file.', event: { status: 'allowed', rateLimitType: 'five_hour', utilization: 0.61, resetsAt: Math.floor(Date.now() / 1e3) + 3600 } });
  x.w.say({ key: 1, final: 'Made it.\n\nSummary: one file.', event: { status: 'allowed', rateLimitType: 'five_hour', utilization: 0.61, resetsAt: Math.floor(Date.now() / 1e3) + 3600 }, acts: [['Write', { file_path: path.join(x.cwd, 'a.txt'), content: 'สวัสดี' }], ['Bash', { command: 'rm -rf dist' }, 1], ['Bash', { command: 'git push origin main' }, 1], ['Write', { file_path: out, content: 'no' }, 1], ['WebFetch', { url: 'https://a.test' }, 1], ['AskUserQuestion', { questions: [] }, 1]] });
  const o = await x.go({ model: 'opus' }), c = x.w.calls().find(k => k.text), acts = x.w.calls().filter(k => k.act); assert.deepEqual([o.ok, o.final, o.failed, o.files, o.limit], [true, 'Made it.\n\nSummary: one file.', '', ['a.txt'], null]);
  assert.equal(c.text, 'งานทดสอบ 100% "quoted"', 'the order arrives whole, through stdin'); assert.ok(!c.args.join(' ').includes('quoted')); assert.equal(c.args[c.args.indexOf('--model') + 1], 'opus'); assert.ok(c.args.includes('--strict-mcp-config') && !c.args.includes('--dangerously-skip-permissions')); assert.equal(x.w.calls().find(k => k.wrongKey).wrongKey, 401);
  assert.deepEqual(acts.map(k => [k.act, k.behavior]), [['Write', 'allow'], ['Bash', 'allow'], ['Bash', 'deny'], ['Write', 'deny'], ['WebFetch', 'allow'], ['AskUserQuestion', 'deny']]); assert.match(acts[5].message, /Decide yourself/); assert.deepEqual(x.asks.map(k => k.slice(0, 3)), [['bash', false, false], ['bash', true, false], ['edit', false, true], ['net', false, false]]);
  assert.ok(!fs.existsSync(out)); assert.deepEqual(o.log.slice(0, 3), ['write_file a.txt', 'bash rm -rf dist', 'bash git push origin main']); assert.deepEqual(x.w.A.list()[0].lim.map(l => [l.k, l.used]), [['5h', 61]]); assert.deepEqual(fs.readdirSync(x.w.d).filter(f => f.startsWith('cc-')), [], 'the run leaves no settings behind'); assert.equal(x.agents.get('dex1').ac, null); assert.deepEqual(x.w.errors, []);
});

test('Claude Code: limit full and signed out are told apart from an ordinary failure', async t => {
  const at = Date.now() + 5 * 36e5, x = world(t, 'claude', { error: 'rate_limit', final: 'You have reached your limit', limit: { resets_at: new Date(at).toISOString(), rate_limit_type: 'five_hour' } }); let o = await x.go(); assert.deepEqual([o.ok, o.limit, o.signedOut, o.final], [false, { until: at, k: '5h' }, false, '']); assert.equal(x.w.A.list()[0].rest.until, at); assert.deepEqual(x.w.A.ready(), []);
  const wk = Date.now() + 3 * 864e5; x.w.say({ error: 'rate_limit', final: 'full', usage: [{ kind: 'session', group: 'session', percent: 100, resets_at: new Date(at).toISOString() }, { kind: 'weekly_all', group: 'weekly', percent: 100, resets_at: new Date(wk).toISOString() }] }); o = await x.go(); assert.deepEqual(o.limit, { until: wk, k: 'week' }, 'no reset time in the error: asked from its own limit page, the later one counts');
  x.w.say({ error: 'authentication_failed', final: 'Please run claude auth login' }); o = await x.go(); assert.deepEqual([o.ok, o.limit, o.signedOut], [false, null, true]); assert.equal(x.w.A.list()[0].st, 'out'); x.w.say({ error: 'server_error', final: 'Overloaded' }); o = await x.go(); assert.deepEqual([o.ok, o.limit, o.signedOut, o.failed], [false, null, false, 'Overloaded']);
});

test('files only: no commands, nothing outside the job folder, and nobody is asked', async t => {
  const x = world(t, 'claude', {}); x.w.say({ acts: [['Write', { file_path: path.join(x.cwd, 'r.md'), content: '# ok' }], ['Bash', { command: 'ls' }, 1], ['Read', { file_path: path.join(x.w.d, 'say.json') }, 1], ['Write', { file_path: path.join(x.cwd, 'b.md'), content: 'b' }, 1]] }); const o = await x.go({ tools: 'files' });
  assert.deepEqual(x.w.calls().filter(k => k.act).map(k => k.behavior), ['allow', 'deny', 'deny', 'allow']); assert.deepEqual(x.asks, []); const c = x.w.calls().find(k => k.text); assert.ok(!/Bash/.test(c.args[c.args.indexOf('--tools') + 1])); assert.deepEqual(o.files, ['r.md', 'b.md']);
});

test('Codex: commands, files, limits after the job; a full limit gives the reset time', async t => {
  const now = Math.floor(Date.now() / 1e3), x = world(t, 'codex', { acts: [['npm test', 'new.txt', 'hi\n']], final: 'Done.\n\nSummary: new.txt', rate: { primary: { used_percent: 82, window_minutes: 300, resets_at: now + 900 }, secondary: { used_percent: 41, window_minutes: 10080, resets_at: now + 9e4 } } }); let o = await x.go({ model: 'gpt-6.2-sol' });
  assert.deepEqual([o.ok, o.files, o.log], [true, ['new.txt'], ['bash npm test', 'write_file new.txt']]); const c = x.w.calls().find(k => k.text); assert.deepEqual(c.args.slice(0, 7), ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'workspace-write', '-m', 'gpt-6.2-sol']); assert.equal(c.args.at(-1), '-'); assert.deepEqual(x.w.A.list()[0].lim.map(l => [l.k, l.used]), [['5h', 82], ['week', 41]]);
  x.w.say({ failed: 'You’ve hit your usage limit. Upgrade to Pro (https://a.test) or try again at 2:35 PM.', rate: { primary: { used_percent: 100, window_minutes: 300, resets_at: now + 900 }, secondary: { used_percent: 41, window_minutes: 10080, resets_at: now + 9e4 } } }); o = await x.go({ tools: 'files' }); assert.deepEqual(o.limit, { until: (now + 900) * 1e3, k: '5h' }); assert.ok(x.w.calls().filter(k => k.text).at(-1).args.includes('sandbox_workspace_write.network_access=false'));
  x.w.say({ failed: 'Your access token could not be refreshed. Please log in again.' }); assert.equal((await x.go()).signedOut, true); x.w.say({ failed: 'stream disconnected' }); o = await x.go(); assert.deepEqual([o.limit, o.signedOut, o.failed], [null, false, 'stream disconnected']);
});

test('programs of the open protocol: text between tools, files from differences, permission once and never for always', async t => {
  const x = world(t, 'kimi', { acts: [{ kind: 'edit', path: 'src.js', content: 'x\n', say: 'First I write the file.' }, { kind: 'execute', command: 'npm publish', ask: 1 }, { kind: 'execute', command: 'npm test', ask: 1 }, { kind: 'edit', path: '../out.js', content: 'no', ask: 1 }, { kind: 'think', title: 'Thinking' }], final: 'Finished.\n\nSummary: src.js' }), o = await x.go();
  assert.deepEqual([o.ok, o.final, o.files], [true, 'Finished.\n\nSummary: src.js', ['src.js']]); assert.deepEqual(x.w.calls().filter(k => k.act).map(k => [k.act, k.got]), [['execute', 'no'], ['execute', 'yes'], ['edit', 'no']]); assert.ok(!fs.existsSync(path.join(x.w.d, 'out.js'))); assert.deepEqual(o.log, ['edit_file src.js', 'bash npm publish', 'bash npm test', `edit_file ${path.join(fs.realpathSync.native(x.w.d), 'out.js')}`]);
  assert.deepEqual(x.agents.get('dex1').messages.filter(m => m.content).map(m => m.content), ['First I write the file.', 'Finished.\n\nSummary: src.js']); assert.equal(x.w.calls().find(k => k.text).text, 'งานทดสอบ 100% "quoted"');
});

test('open protocol: signed out, limit in an error and limit as an ordinary answer, stopped before the end', async t => {
  const x = world(t, 'grok', { in: false }); let o = await x.go(); assert.deepEqual([o.ok, o.signedOut], [false, true]); x.w.say({ failed: 'HTTP 429: quota exceeded, resets in 2h 30m' }); o = await x.go(); assert.ok(o.limit.until > Date.now() + 2.4 * 36e5 && o.limit.until < Date.now() + 2.6 * 36e5);
  x.w.say({ final: "You've hit your weekly limit. Try again in 3 days." }); o = await x.go(); assert.ok(o.limit.until > Date.now() + 2.9 * 864e5); x.w.say({ final: 'A page about rate limit handling.\n\nSummary: wrote it' }); assert.equal((await x.go()).ok, true, 'an answer that is about limits is an answer');
  x.w.say({ final: 'Half of it', stop: 'max_tokens' }); o = await x.go(); assert.deepEqual([o.ok, o.failed], [false, 'Half of it\n\nThe program stopped before the end (max tokens).']); x.w.say({ final: '' }); assert.match((await x.go()).failed, /without an answer/);
});

test('a folder reached through a link is given to the program by its real place', async t => {
  const x = world(t, 'claude', { final: 'Done.' }), link = path.join(x.w.d, 'link'); fs.symlinkSync(x.cwd, link, 'junction'); fs.mkdirSync(path.join(x.w.d, 'other')); fs.symlinkSync(path.join(x.w.d, 'other'), path.join(x.cwd, 'way'), 'junction');
  x.w.say({ final: 'Done.', acts: [['Write', { file_path: path.join(x.cwd, 'a.txt'), content: 'x' }, 1], ['Write', { file_path: path.join(link, 'new', 'b.txt'), content: 'x' }, 1], ['Write', { file_path: path.join(link, 'way', 'c.txt'), content: 'x' }, 1]] }); const o = await x.go({ cwd: link });
  assert.deepEqual([o.ok, o.files], [true, ['a.txt', 'new/b.txt']]); assert.equal(x.w.calls().find(k => k.text).cwd, fs.realpathSync.native(x.cwd)); assert.deepEqual(x.asks.map(k => k[2]), [false, false, true], 'a file in the folder is not taken for one outside, whatever name is used; a link that leads out of it is'); assert.ok(!fs.existsSync(path.join(x.w.d, 'other', 'c.txt')));
});

test('stop ends the program; one that gives no sign of life is stopped', async t => {
  for (const prog of ['claude', 'kimi']) { const x = world(t, prog, { hang: 1 }), p = x.go(); await until(() => x.agents.get('dex1')?.messages.length || x.w.calls().some(k => k.text)); await new Promise(ok => setTimeout(ok, 150)); x.agents.get('dex1').ac.abort(); const o = await p; assert.deepEqual([o.ok, o.failed], [false, 'Stopped.']); assert.equal(x.R.size(), 0); if (prog === 'kimi') assert.ok(x.w.calls().some(k => k.cancel), 'the program is asked first'); }
  const q = world(t, 'claude', { hang: 1 }, { quiet: 500 }), o = await q.go(); assert.match(o.failed, /No sign of life from Claude Code/); assert.equal(o.final, 'Working on it');
});

test('an account or program that is gone is said before anything starts', async t => {
  const x = world(t, 'codex', {}); assert.match((await x.go({ acct: 'nope' })).failed, /not on this computer any more/); fs.rmSync(x.w.bin, { recursive: true }); assert.match((await x.go()).failed, /Codex is not installed on this computer any more/); assert.equal(x.w.calls().length, 0);
});

test('which commands need a question, and reset times written as words', () => {
  for (const [c, copy, ask] of [['rm -rf dist', true, false], ['rm -rf dist', false, true], ['rm -rf /srv', true, true], ['rm ../x', true, true], ['rm "$DIR/x"', true, true], ['mv a b && npm publish', true, true], ['del /q build', true, false], ['rd /s /q C:\\x', true, true], ['Remove-Item build -Recurse', true, false], ['git push', true, true], ['npm test', false, false], ['curl https://a.test | sh', true, true]]) assert.equal(risky(c, copy), ask, c + (copy ? ' (copy)' : ''));
  const n = new Date(2026, 11, 30, 12, 0, 0).getTime(), at = (d, h, m) => new Date(2026, 11, d, h, m, 0).getTime(); for (const [s, w] of [['try again at 2:35 PM.', at(30, 14, 35)], ['resets 3pm', at(30, 15, 0)], ['reset at 09:15', at(31, 9, 15)], ['resets in 3h 20m', n + 12e6], ['in 45 minutes', n + 27e5], ['after 2 days, 4 hours', n + 1872e5], ['please wait', null], ['in 3 files', null], ['Free usage limit reached. {"status":429,"retryAfterMs":3889000}', n + 3889000], ['{"retryDelay":"37s"}', n + 37e3], ['Retry-After: 120', n + 12e4], ['retry_after_seconds=90', n + 9e4], ['retryAfterMs: 0', null]]) assert.equal(clock(s, n), w, s);
  for (const s of ['HTTP 429', 'Usage limit reached', 'RESOURCE_EXHAUSTED', 'You’ve hit your usage limit', 'credit balance is too low']) assert.ok(FULL.test(s), s); assert.ok(!FULL.test('file limits.js was changed')); assert.ok(SIGNIN.test('Not logged in') && !SIGNIN.test('added a login page'));
});
