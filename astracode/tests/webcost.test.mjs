import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, readSSE } from './helpers.mjs';
import { readLinks, smartSearch, webSearch } from '../src/ai.js';
import { stepper } from '../src/steps.js';
import { logTool, ensureToolCost } from '../src/toolcost.js';

test('only OK Tavily responses count, including empty searches and fallback extraction', async tt => {
  const { DB, env } = await makeEnv({ TAVILY_KEY: 'fake' });
  await ensureToolCost(env);
  let calls = 0;
  tt.mock.method(globalThis, 'fetch', async url => {
    if (!String(url).includes('api.tavily.com')) return new Response('blocked', { status: 403 });
    if (++calls > 2) return new Response('', { status: 429 });
    return Response.json({ results: url.endsWith('/extract') ? [{ raw_content: 'x'.repeat(100) }] : [] });
  });
  await smartSearch(env, { id: 12 }, [{ content: 'query' }]);
  const opts = { env, uid: 13, src: 'dex' };
  assert.equal((await readLinks('https://example.test', opts)).length, 1);
  await webSearch(env, 'failed', true, { uid: 14, src: 'studio' });
  await readLinks('https://example.test', opts);
  DB.raw.exec("INSERT OR REPLACE INTO settings VALUES ('search_enabled','0')");
  await webSearch(env, 'disabled');
  await readLinks('https://example.test', opts);
  assert.equal(calls, 4);
  assert.deepEqual(DB.raw.prepare('SELECT user_id,kind,src,cost FROM tool_usage ORDER BY id').all().map(Object.values), [[12, 'search', 'chat', 0.55], [13, 'extract', 'dex', 0.28]]);
});

test('helper search cap spans tool rounds, resets per run and leaves chat and parent Dex uncapped', async tt => {
  let calls = 0, replies;
  tt.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).includes('api.tavily.com')) { calls++; return Response.json({ results: [] }); }
    replies = JSON.parse(init.body).messages.filter(x => x.role === 'tool');
    const n = replies.length;
    const tool_calls = Array.from({ length: n ? 3 : 2 }, (_, i) => ({ index: i, id: 'call' + (n + i), type: 'function', function: { name: 'web_search', arguments: JSON.stringify({ query: 'q' + (n + i) }) } }));
    const frame = choice => 'data: ' + JSON.stringify({ choices: [choice] }) + '\n\n';
    return new Response(frame({ delta: n >= 5 ? { content: 'done' } : { tool_calls } }) + frame({ delta: {}, finish_reason: n >= 5 ? 'stop' : 'tool_calls' }) + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  });
  const t = await makeEnv({ K: 'fake', TAVILY_KEY: 'fake' }), m = addModel(t.DB, { name: 'M', base_url: 'https://model.test' });
  await t.json('/api/version');
  t.DB.raw.exec("UPDATE models SET tools='on'");
  const plan = addPlan(t.DB, { price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 }), u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  for (const [sub, dex, limit, expected] of [[true, true, '', 4], [true, true, '1', 1], [true, true, '0', 0], [false, true, '1', 5], [false, false, '1', 5]]) {
    t.DB.raw.exec('DELETE FROM rate');
    t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('dex_sub_search_max',?)").run(limit);
    t.ctx.sub = sub;
    t.ctx.studio = dex ? { tools: ['web_search'], connectors: [], append: '' } : undefined;
    calls = 0;
    await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'research', model_id: m.id, ephemeral: true, dex } }));
    assert.equal(calls, expected);
    assert.equal(replies.filter(x => /search limit.*helper.*what you have/i.test(x.content)).length, 5 - expected);
  }
  assert.deepEqual(t.DB.raw.prepare('SELECT src,count(*) FROM tool_usage WHERE user_id=? GROUP BY src ORDER BY src').all(u.id).map(Object.values), [['chat', 5], ['dex', 10]]);
});

test('admin saves tool rates and helper cap, and sees period costs separate from models', async () => {
  const t = await makeEnv(), { cookie } = await t.user({ role: 'admin' });
  const body = { tool_cost_search: '0.1', tool_cost_extract: '0.2', tool_cost_container_hour: '3', dex_sub_search_max: '2' };
  const saved = await t.json('/api/admin/settings', { method: 'PUT', cookie, body });
  for (const k in body) assert.equal(saved.data[k], body[k]);
  await logTool(t.env, 2, 'search', { cost: 0.1 });
  await logTool(t.env, 2, 'extract', { cost: 0.2 });
  await logTool(t.env, 2, 'container', { qty: 5400, cost: 4.5 });
  t.DB.raw.exec("INSERT INTO tool_usage(kind,cost,created_at) VALUES ('search',100,1)");
  const { data } = await t.json('/api/admin/model-pnl?days=7', { cookie });
  assert.deepEqual(data.models, []);
  assert.deepEqual(data.tools, { search: { n: 1, qty: 1, cost: 0.1 }, extract: { n: 1, qty: 1, cost: 0.2 }, container: { n: 1, qty: 5400, cost: 4.5 }, total: 4.8 });
});
test('choosing search words: when the helper model fails, the step ends and the question itself is searched', async tt => {
  const { DB, env } = await makeEnv({ TAVILY_KEY: 'fake', K: 'k' }); addModel(DB, { name: 'Cheap', base_url: 'https://model.example/v1' }); tt.mock.method(globalThis, 'fetch', async url => String(url).includes('api.tavily.com') ? Response.json({ results: [] }) : new Response('no', { status: 400 }));
  const steps = stepper(() => {}); await smartSearch(env, { id: 12 }, [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'and the price? https://shop.example/x' }], { uid: 12, src: 'chat' }, steps);
  assert.deepEqual(steps.all.map(s => [s.k, s.st === 'run']), [['words', false], ['search', false]]); assert.equal(steps.all[0].q, 'and the price?');
});
