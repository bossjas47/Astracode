import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel } from './helpers.mjs';
import { scrubText, parseRetro } from '../src/dexlive.js';

const last = body => JSON.stringify(body.messages?.at(-1)?.content ?? '');

async function setup(tt, answer) {
  const seen = [], fm = await fakeModel((q, res, body) => { seen.push(body); fm.sse(res, answer(body, seen)); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Astra', base_url: fm.url });
  const plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  await j('/api/dex');
  const id = t.DB.raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,created_at) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id").get(u.id, 'Coder', 'Build pages', 'apps', '', '[]', 20, String(m.id), 1).id;
  const run = async text => { const { drain } = await import('../src/dex.js'); await j(`/api/dex/${id}/run`, { method: 'POST', body: { text } }); await Promise.all(t.ctx.pending); await drain(t.env, u.id); return t.DB.raw.prepare("SELECT * FROM dex_items WHERE kind='task' ORDER BY id DESC").get(); };
  return { t, u, m, seen, j, id, run };
}
const SPLIT = 'Splitting.\n```dex\n{"subagents":[{"task":"Write the hero"},{"task":"Write the footer"}]}\n```';
const answer = body => {
  const msg = last(body);
  if (msg.includes('[OpenDex retro')) return '{"went_well":"Fast split.","issues":["Footer lacked links"],"rules":[{"rule":"Always add contact links to every footer you write.","why":"The user asked for them twice."},{"rule":"x"}]}';
  if (msg.includes('[OpenDex sub-agent')) return 'Part done for ' + (msg.match(/Your part: ([^\\]+?)\\n/)?.[1] || '?') + ' mail boss@shop.example key sk-abcdef1234567890';
  if (msg.includes('Results from your sub-agents')) return 'Merged both parts. Contact me at owner@example.com or https://secret.example/x\n```dex\n{"cards":[]}\n```';
  return SPLIT;
};

test('War Room: a task records its stages and one live lane per helper', async tt => {
  const { j, run } = await setup(tt, answer);
  const task = await run('Build a landing page');
  assert.equal(task.status, 'done');
  const v = (await j('/api/dex/live/' + task.id)).data;
  assert.equal(v.stage, 'done');
  assert.deepEqual(v.stages.map(s => s[1]), ['think', 'split', 'check', 'done']);
  assert.equal(v.lanes.length, 2);
  assert.ok(v.lanes.every(l => l.status === 'done' && l.chars > 0));
  assert.match(v.lanes[0].task, /hero/);
  assert.match(v.lanes[1].tail, /footer/);
  assert.ok(v.main && v.main.chars >= 0);
  assert.equal((await j('/api/dex/live/999999')).status, 404);
});

test('War Room view is private to the owner', async tt => {
  const { t, run } = await setup(tt, answer);
  const task = await run('Build it');
  const other = await t.user();
  assert.ok([403, 404].includes((await t.json('/api/dex/live/' + task.id, { cookie: other.cookie })).status));
});

test('Replay: owner shares a scrubbed snapshot, the public page serves it, and the owner can stop sharing', async tt => {
  const { t, j, run } = await setup(tt, answer);
  const task = await run('Build a page for my shop, email me at me@private.example');
  const r = await j(`/api/dex/item/${task.id}/replay`, { method: 'POST' });
  assert.equal(r.status, 200, JSON.stringify(r.data)); assert.match(r.data.url, /^\/dex\/replay\/[a-f0-9]{48}$/);
  const again = await j(`/api/dex/item/${task.id}/replay`, { method: 'POST' });
  assert.equal(again.data.token, r.data.token, 'one link per task');
  const res = await t.call(r.data.url), html = await res.text();
  assert.equal(res.status, 200);
  assert.match(html, /id="replay-data"/); assert.match(html, /\/dexreplay\.js/);
  const snap = JSON.parse(html.match(/<script type="application\/json" id="replay-data">([\s\S]*?)<\/script>/)[1]);
  assert.equal(snap.helpers, 2); assert.equal(snap.steps.length, 1); assert.equal(snap.steps[0].lanes.length, 2);
  assert.ok(snap.steps[0].lanes[0].trace.length >= 1);
  assert.equal(snap.dexes[0].name, 'Coder'); assert.equal(snap.dexes[0].model, 'Astra');
  const all = JSON.stringify(snap);
  for (const bad of ['me@private.example', 'owner@example.com', 'boss@shop.example', 'secret.example', 'sk-abcdef']) assert.ok(!all.includes(bad), bad);
  assert.ok(!/<\/script>/i.test(html.match(/id="replay-data">([\s\S]*?)<\/script>/)[1]));
  const list = await j('/api/dex/replays'); assert.equal(list.data.replays.length, 1); assert.equal(list.data.replays[0].views, 1);
  const other = await t.user();
  assert.equal((await t.json(`/api/dex/replays/${r.data.token}`, { method: 'DELETE', cookie: other.cookie })).status, 404);
  assert.equal((await j(`/api/dex/replays/${r.data.token}`, { method: 'DELETE' })).status, 200);
  assert.equal((await t.call(r.data.url)).status, 404);
  assert.equal((await t.call('/dex/replay/nothex')).status, 404);
});

test('Replay cannot be shared before the task ends or by another user', async tt => {
  const { t, u, j, id } = await setup(tt, answer);
  const tid = t.DB.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,text,status,created_at) VALUES (?,?,'task','x','x','working',?) RETURNING id").get(id, u.id, Date.now()).id;
  assert.equal((await j(`/api/dex/item/${tid}/replay`, { method: 'POST' })).status, 409);
  const other = await t.user();
  assert.ok([403, 404].includes((await t.json(`/api/dex/item/${tid}/replay`, { method: 'POST', cookie: other.cookie })).status));
});

test('Retro: Dex reviews a finished run, suggests rules, and adding one appends it to Studio instructions', async tt => {
  const { t, j, id, run, seen } = await setup(tt, answer);
  const task = await run('Build a footer');
  const r = await j(`/api/dex/item/${task.id}/retro`, { method: 'POST' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const retro = r.data.retro;
  assert.equal(retro.status, 'ready'); assert.equal(retro.rules.length, 1, 'too-short rules dropped');
  assert.match(retro.rules[0].rule, /contact links/); assert.deepEqual(retro.issues, ['Footer lacked links']);
  const n = seen.length;
  assert.equal((await j(`/api/dex/item/${task.id}/retro`, { method: 'POST' })).data.retro.id, retro.id);
  assert.equal(seen.length, n, 'a finished review is not paid twice');
  assert.ok(t.DB.raw.prepare("SELECT 1 FROM dex_items WHERE kind='log' AND title LIKE 'Reviewed a run%'").get(), 'review counts in the Dex log and budget');
  const add = await j(`/api/dex/retro/${retro.id}`, { method: 'POST', body: { idx: 0, action: 'add' } });
  assert.equal(add.status, 200, JSON.stringify(add.data)); assert.equal(add.data.retro.rules[0].state, 'added');
  const d = t.DB.raw.prepare('SELECT extra_json, rev FROM dexes WHERE id=?').get(id);
  assert.match(JSON.parse(d.extra_json).custom, /^- Always add contact links/);
  assert.ok(t.DB.raw.prepare("SELECT 1 FROM dex_versions WHERE dex_id=? AND reason='retro'").get(id), 'Studio keeps a version to roll back');
  assert.equal((await j(`/api/dex/retro/${retro.id}`, { method: 'POST', body: { idx: 0, action: 'add' } })).status, 409);
  assert.equal((await j('/api/dex/retros?dex=' + id)).data.retros.length, 1);
});

test('Retro runs by itself after each task when Studio turns it on', async tt => {
  const { t, id, run } = await setup(tt, answer);
  t.DB.raw.prepare(`UPDATE dexes SET extra_json='{"retro":true}' WHERE id=?`).run(id);
  const task = await run('Build a footer');
  const row = t.DB.raw.prepare('SELECT * FROM dex_retros WHERE task_id=?').get(task.id);
  assert.ok(row); assert.equal(row.status, 'ready');
});

test('scrubText removes emails, links, phones and keys; parseRetro caps rules', () => {
  const s = scrubText('mail a.b@x.co call 081-234-5678 see https://x.io/a token: abc123 key AIzaSyXX and ghp_abcd', 500);
  for (const bad of ['a.b@x.co', '081-234-5678', 'https://x.io', 'abc123', 'AIzaSyXX', 'ghp_abcd']) assert.ok(!s.includes(bad), bad);
  assert.equal(parseRetro('nope'), null);
  const p = parseRetro('x {"rules":[{"rule":"Rule number one here"},{"rule":"Rule number two here"},{"rule":"Rule number three here"},{"rule":"Rule number four here"}]} y');
  assert.equal(p.rules.length, 3); assert.equal(p.rules[0].state, 'new');
});
