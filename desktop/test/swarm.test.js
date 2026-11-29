const test = require('node:test'), assert = require('node:assert');
const { parseSwarm, parsePlan, runSwarm, Board, normPath } = require('../swarm');

const T = (name, extra = {}) => ({ type: 'function', function: { name, parameters: { type: 'object', properties: {} }, ...extra } });
const TOOLS = ['read_file', 'grep', 'write_file', 'edit_file', 'bash', 'task', 'ask_user', 'propose_plan'].map(n => T(n));
const READ = new Set(['read_file', 'grep']);
const say = (msgs, text) => msgs.push({ role: 'assistant', content: text });

test('parseSwarm: count is clamped to 2..5, default 3', () => {
  assert.deepStrictEqual(parseSwarm('/swarm ทำเว็บ'), { n: 3, task: 'ทำเว็บ' });
  assert.strictEqual(parseSwarm('/swarm 9 x').n, 5);
  assert.strictEqual(parseSwarm('/SWARM 2\nx').n, 2);
  assert.strictEqual(parseSwarm('please /swarm'), null);
});

test('parsePlan repairs duplicate files, bad deps and cycles', () => {
  const p = parsePlan('ok ```json\n{"shared":"s","tasks":[{"id":"a","files":["x.js","./y.js"],"after":["b"]},{"id":"b","files":["y.js"],"after":["a","nope"]},{"id":"c","after":["a"]}]}\n```', 3);
  assert.deepStrictEqual(p.tasks.map(t => [t.id, t.files, t.after]), [['a', ['x.js', 'y.js'], []], ['b', [], []], ['c', [], ['a']]]);
  assert.strictEqual(parsePlan('no json', 3), null);
  assert.strictEqual(normPath('../etc/passwd'), '');
});

test('Board routes messages and rejects unknown teammates', () => {
  const b = new Board([{ id: 't1', title: 'a', files: ['a.js'] }, { id: 't2', title: 'b', files: [] }]);
  assert.match(b.post('t1', 't2', 'hi'), /Sent to t2/);
  assert.deepStrictEqual(b.drain('t2'), ['Team message from t1: hi']);
  assert.match(b.post('t1', 'zz', 'x'), /^Error/);
  assert.strictEqual(b.claim('t2', 'a.js'), 't1'); assert.strictEqual(b.claim('t2', 'new.js'), null); assert.strictEqual(b.claim('t1', 'new.js'), 't2');
});

test('runSwarm: lead plans, workers run in parallel with ownership + messages, dependent task waits', async () => {
  const order = [], edits = [], events = [];
  let live = 0, peak = 0;
  const runAgent = async ({ messages, tools, callTool, notices, maxRounds }) => {
    const sys = messages[0].content;
    if (/You are the LEAD/.test(sys)) { assert.ok(tools.every(t => READ.has(t.function.name))); await callTool('read_file', { path: 'README' }); return say(messages, '{"shared":"api: add(a,b)","tasks":[{"id":"t1","title":"lib","goal":"write lib","files":["lib.js"]},{"id":"t2","title":"ui","goal":"write ui","files":["ui.js"]},{"id":"t3","title":"docs","goal":"docs","files":["README.md"],"after":["t1"]}]}'); }
    const me = /You are worker (\w+)/.exec(messages[1].content)[1]; order.push(me);
    assert.ok(!tools.some(t => ['task', 'ask_user', 'propose_plan'].includes(t.function.name)));
    assert.ok(tools.some(t => t.function.name === 'team_send'));
    live++; peak = Math.max(peak, live);
    if (me === 't1') {
      assert.match(await callTool('write_file', { path: 'ui.js' }), /belongs to t2/);
      await callTool('team_send', { to: 't2', text: 'export add from lib.js' });
      await callTool('write_file', { path: 'lib.js' });
      await callTool('team_send', { to: 'lead', text: 'lib done' });
    }
    if (me === 't2') { await new Promise(r => setTimeout(r, 20)); assert.deepStrictEqual(notices(), ['Team message from t1: export add from lib.js']); await callTool('write_file', { path: '/w/ui.js' }); }
    if (me === 't3') { assert.match(messages[1].content, /lib done|t1 \(done\)/); await callTool('write_file', { path: 'README.md' }); }
    assert.strictEqual(await callTool('ask_user', {}), 'Error: not available to a team worker. Make a sensible choice and note it in your report.');
    live--; return say(messages, `${me} report ok`);
  };
  const r = await runSwarm({ task: 'build app', n: 2, root: '/w', runAgent, agent: { model: 'm' }, system: 'SYS', tools: TOOLS, readTools: READ, callTool: async (n, a) => { if (n === 'write_file') edits.push(a.path); return 'ok'; }, onEvent: e => events.push(e) });
  assert.ok(r); assert.strictEqual(peak, 2);
  assert.deepStrictEqual(order.slice(0, 2).sort(), ['t1', 't2']); assert.strictEqual(order[2], 't3');
  assert.deepStrictEqual(edits.sort(), ['/w/ui.js', 'README.md', 'lib.js'].sort());
  assert.match(r.report, /t1 report ok/); assert.match(r.report, /Messages to the lead:\nt1: lib done/); assert.match(r.report, /You are the lead now/);
  assert.ok(events.some(e => e.type === 'swarm_plan'));
});

test('runSwarm: bad plan twice → null (caller works alone); one task → null', async () => {
  let calls = 0;
  const bad = async ({ messages }) => { calls++; say(messages, 'I think we should...'); };
  assert.strictEqual(await runSwarm({ task: 'x', runAgent: bad, agent: {}, system: '', tools: TOOLS, readTools: READ, callTool: async () => '' }), null);
  assert.strictEqual(calls, 2);
  const one = async ({ messages }) => say(messages, '{"tasks":[{"id":"t1","goal":"all"}]}');
  assert.strictEqual(await runSwarm({ task: 'x', runAgent: one, agent: {}, system: '', tools: TOOLS, readTools: READ, callTool: async () => '' }), null);
});

test('runSwarm: a worker that crashes is retried once; a dead worker does not block the rest', async () => {
  const tries = {};
  const runAgent = async ({ messages }) => {
    if (/You are the LEAD/.test(messages[0].content)) return say(messages, '{"tasks":[{"id":"a","goal":"a"},{"id":"b","goal":"b"},{"id":"c","goal":"c","after":["b"]}]}');
    const me = /You are worker (\w+)/.exec(messages[1].content)[1]; tries[me] = (tries[me] || 0) + 1;
    if (me === 'a' && tries.a === 1) throw new Error('socket hang up');
    if (me === 'b') throw new Error('HTTP 500');
    return say(messages, me + ' fine');
  };
  const r = await runSwarm({ task: 'x', runAgent, agent: {}, system: '', tools: TOOLS, readTools: READ, callTool: async () => '' });
  assert.deepStrictEqual(tries, { a: 2, b: 2, c: 1 });
  assert.match(r.report, /"a" \(done\)/); assert.match(r.report, /"b" \(failed\)/); assert.match(r.report, /c fine/);
});

test('runSwarm: stop aborts everything', async () => {
  const ac = new AbortController();
  const runAgent = async ({ messages, signal }) => {
    if (/You are the LEAD/.test(messages[0].content)) return say(messages, '{"tasks":[{"id":"a","goal":"a"},{"id":"b","goal":"b"}]}');
    ac.abort(); throw new Error('หยุดแล้ว');
  };
  await assert.rejects(runSwarm({ task: 'x', runAgent, agent: {}, system: '', tools: TOOLS, readTools: READ, callTool: async () => '', signal: ac.signal }), /หยุดแล้ว/);
});
