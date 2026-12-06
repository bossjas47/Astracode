// usage ต่อ agent: ทุกเหตุการณ์ usage มีป้าย { id, name, role } รูปเดียวกันทุกผู้ให้บริการ · การรวม/ตัดตอนเก็บต้องไม่ทำให้ยอดหาย
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path'), { pathToFileURL } = require('url');
const { runAgent, usageOf } = require('../agent');
const { runSwarm } = require('../swarm');

const enc = s => new TextEncoder().encode(s);
const sse = (text, usage) => { const ev = [{ choices: [{ delta: { content: text } }] }, { choices: [], usage }]; return { ok: true, status: 200, body: (async function* () { yield enc(ev.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('') + 'data: [DONE]'); })() }; };
const go = [{ role: 'system', content: 's' }, { role: 'user', content: 'go' }];

test('usage: normalised shape, main by default, explicit tag kept, astra passed through, stats unchanged', async () => {
  assert.deepEqual(usageOf({ prompt_tokens: 100, completion_tokens: 5, total_tokens: 105, prompt_tokens_details: { cached_tokens: 80 }, astra: { week_pct: 0.01, charge_thb: 0.2 } }), { prompt_tokens: 100, completion_tokens: 5, cached_tokens: 80, astra: { week_pct: 0.01, charge_thb: 0.2 } });
  assert.equal(usageOf({ prompt_tokens: 10, cache_read_input_tokens: 7 }).cached_tokens, 7);
  assert.deepEqual(usageOf({}), { prompt_tokens: 0, completion_tokens: 0, cached_tokens: 0 });
  const u = { prompt_tokens: 1000, completion_tokens: 20, prompt_tokens_details: { cached_tokens: 900 }, astra: { week_pct: 0.05, charge_thb: 1.5 } };
  for (const [agent, want] of [[undefined, { id: 'main', name: 'm1', role: 'main' }], [{ id: 'helper-1', name: 'find routes', role: 'helper' }, { id: 'helper-1', name: 'find routes', role: 'helper' }]]) {
    const ev = [];
    await runAgent({ base: 'http://x/v1', key: 'k', model: 'm1', agent, messages: go.map(m => ({ ...m })), fetchImpl: async () => sse('ok', u), onEvent: e => ev.push(e) });
    assert.deepEqual(ev.filter(e => e.type === 'usage'), [{ type: 'usage', agent: want, usage: { prompt_tokens: 1000, completion_tokens: 20, cached_tokens: 900, astra: { week_pct: 0.05, charge_thb: 1.5 } } }]);
    const st = ev.find(e => e.type === 'stats').stats; assert.equal(st.promptTokens, 1000); assert.equal(st.cachedTokens, 900); assert.equal(st.outTokens, 20); assert.equal(st.cacheHit, 90);
  }
});

test('usage: swarm tags lead and each worker, one usage event per model call', async () => {
  let calls = 0;
  const fetchImpl = async (url, init) => {
    calls++; const b = JSON.parse(init.body), sys = b.messages[0].content, user = b.messages.find(m => m.role === 'user').content;
    if (/You are the LEAD/.test(sys)) return sse(JSON.stringify({ shared: 'x', tasks: [{ id: 't1', title: 'API', goal: 'a', files: ['a.js'] }, { id: 't2', title: 'Page', goal: 'b', files: ['b.js'] }] }), { prompt_tokens: 50, completion_tokens: 9 });
    return sse('done: ok', { prompt_tokens: /worker t1/.test(user) ? 30 : 40, completion_tokens: 3, prompt_tokens_details: { cached_tokens: 10 }, astra: { week_pct: 0.01, charge_thb: 0.1 } });
  };
  const ev = [];
  const r = await runSwarm({ task: 'build', n: 2, runAgent, agent: { base: 'http://x/v1', key: 'k', model: 'm', fetchImpl }, system: 'SYS', tools: [], readTools: new Set(), callTool: async () => 'ok', onEvent: e => ev.push(e) });
  assert.ok(r);
  const us = ev.filter(e => e.type === 'usage');
  assert.equal(us.length, calls);
  const by = Object.fromEntries(us.map(e => [e.agent.id, e]));
  assert.deepEqual(by.lead.agent, { id: 'lead', name: 'หัวหน้าทีม', role: 'lead' });
  assert.deepEqual(by.t1.agent, { id: 't1', name: 'API', role: 'worker' });
  assert.deepEqual(by.t2.agent, { id: 't2', name: 'Page', role: 'worker' });
  assert.deepEqual(by.t2.usage, { prompt_tokens: 40, completion_tokens: 3, cached_tokens: 10, astra: { week_pct: 0.01, charge_thb: 0.1 } });
});

test('usage: storing events merges same-agent runs and folds trimmed usage, totals unchanged', async () => {
  const { mergeUsage, keepUsage, trimEvents } = await import(pathToFileURL(path.join(__dirname, '../../astracode/src/cowork.js')).href);
  const U = (id, p, c, k, pct, thb) => ({ type: 'usage', agent: { id, name: id, role: id === 'main' ? 'main' : 'helper' }, usage: { prompt_tokens: p, completion_tokens: c, cached_tokens: k, astra: { week_pct: pct, charge_thb: thb } }, t: p });
  const evs = [U('main', 100, 10, 50, 0.01, 0.5), U('main', 200, 20, 150, 0.02, 1), U('helper-1', 30, 3, 0, 0.003, 0.1), { type: 'tool', name: 'read_file' }, U('helper-1', 40, 4, 20, 0.004, 0.2), U('main', 300, 30, 250, 0.03, 1.5), { type: 'info', text: 'x' },
    { type: 'usage', usage: { prompt_tokens: 5, completion_tokens: 1, prompt_tokens_details: { cached_tokens: 2 } } }]; // เหตุการณ์เก่าก่อนมีป้าย
  const sum = list => { const s = {}; for (const e of list.filter(e => e.type === 'usage')) { const k = e.agent?.id ?? '', x = s[k] ||= { p: 0, c: 0, k: 0, pct: 0, thb: 0 }, u = e.usage; x.p += u.prompt_tokens; x.c += u.completion_tokens; x.k += u.cached_tokens ?? u.prompt_tokens_details?.cached_tokens ?? 0; x.pct += u.astra?.week_pct || 0; x.thb += u.astra?.charge_thb || 0; } for (const x of Object.values(s)) { x.pct = +x.pct.toFixed(6); x.thb = +x.thb.toFixed(6); } return s; };
  const want = sum(evs);
  const m = mergeUsage(evs);
  assert.equal(m.length, evs.length - 1); // main 2 ตัวแรกติดกัน = ก้อนเดียว
  assert.deepEqual(m[0].usage, { prompt_tokens: 300, completion_tokens: 30, cached_tokens: 200, astra: { week_pct: 0.03, charge_thb: 1.5 } });
  assert.deepEqual(sum(m), want);
  for (const max of [6, 3, 1, 0]) assert.deepEqual(sum(keepUsage(m, max)), want, 'cap ' + max);
  assert.ok(keepUsage(m, 3).length <= 3 + 3); // เกินเพดานได้ไม่เกินจำนวน agent
  let all = m; while (all.length > 1) { const n = all.length; all = trimEvents(all, 1); assert.ok(all.length < n); } // ตัดเพราะขนาดต้องเล็กลงทุกรอบ (ไม่วนไม่จบ)
  assert.deepEqual(keepUsage(m, 100), m);
});
