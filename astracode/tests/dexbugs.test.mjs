// บัค OpenDex ที่เคยเกิดจริงหรือทำซ้ำได้ (22 ธ.ค. 2569): รันเองโดยไม่มีใครสั่ง · ข้ามขั้นที่รออนุมัติ · งานค้างเมื่อเต็มงบ · ค่าใช้จ่ายปนแชตอื่น
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, addModel, fakeModel } from './helpers.mjs';
import { cronDex, expireActions, lastThreadFiles, recoverTasks } from '../src/dex.js';
import { replaySnapshot } from '../src/dexlive.js';

const OK = 'ok\n```dex\n[]\n```';
async function setup(tt, first = () => OK) {
  let next = first; const seen = [], fm = await fakeModel((q, res, body) => { seen.push(body); fm.sse(res, next()); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user(), raw = t.DB.raw;
  raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, cloud_until=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, Date.now() + 864e5, u.id);
  raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  t.env.AGENTBOX = { idFromName: n => n, get: () => ({ fetch: async () => new Response('{}') }) };
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const mk = async b => (await j('/api/dex', { method: 'POST', body: { goal: 'g', kind: 'apps', budget: 40, ...b } })).data.id;
  return { t, u, m, raw, j, mk, seen, set: f => { next = f; } };
}
async function planned(tt, steps) {
  const x = await setup(tt), pid = x.raw.prepare("INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,'shop',1,1) RETURNING id").get(x.u.id).id;
  const repo = await x.mk({ name: 'Repo keeper', role: 'repo' }), lead = await x.mk({ name: 'Lead', role: 'lead', budget: 60 });
  await x.j('/api/dex/' + repo, { method: 'PUT', body: { computer: { place: 'cloud', project_id: pid } } });
  x.set(() => 'Plan.\n```dex\n' + JSON.stringify({ title: 'P', plan: steps.map(s => ({ task: s, to: 'Repo keeper', est: 2 })) }) + '\n```');
  await x.j('/api/dex/' + lead + '/run', { method: 'POST', body: { text: 'Do it all please' } });
  const job = x.raw.prepare('SELECT * FROM dex_jobs').get();
  return { ...x, repo, lead, job, start: () => x.j('/api/dex/job/' + job.id, { method: 'POST', body: { action: 'start' } }), steps: () => x.raw.prepare("SELECT * FROM dex_items WHERE kind='task' AND job_id=? AND key IS NULL ORDER BY id").all(job.id) };
}

test('while the first run of a Dex is still going, its background chat is not in the chat list', async tt => {
  let during = null; const x = await setup(tt), id = await x.mk({ name: 'Rae', role: 'research' });
  x.set(() => { during = x.raw.prepare('SELECT title FROM chats').all().map(c => c.title); return OK; });
  await x.j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Compare five shops' } });
  assert.ok(during?.length, 'the run made a chat before the model answered'); assert.ok(during.every(c => c.startsWith('◆ ')), 'hidden from the start: ' + during);
  assert.deepEqual((await x.j('/api/chats')).data, []); assert.equal(x.raw.prepare('SELECT title FROM chats').get().title, '◆ Rae');
});

test('an apps Dex never runs by itself unless the owner asked for it', async tt => {
  const { t, u, raw, j, mk, seen } = await setup(tt);
  const designer = await mk({ name: 'Designer', role: 'design' }), inbox = await mk({ name: 'Inbox keeper', role: 'inbox' });
  await cronDex(t.env); assert.equal(seen.length, 0, 'nothing connected: no model call');
  const cfg = async id => (await j(`/api/dex/${id}/studio`)).data;
  assert.equal((await cfg(designer)).config.scheduled, false); assert.equal((await cfg(inbox)).config.scheduled, true);
  raw.prepare("INSERT INTO mcp_servers (user_id,name,url,enabled,created_at) VALUES (?,'Mail','https://mail.example/mcp',1,1)").run(u.id);
  await cronDex(t.env);
  assert.ok(raw.prepare('SELECT last_run FROM dexes WHERE id=?').get(inbox).last_run, 'an inbox Dex with a connected app still checks');
  assert.equal(raw.prepare('SELECT last_run FROM dexes WHERE id=?').get(designer).last_run, null);
  const before = await cfg(designer); // เปิดเองใน Studio = ทำตามรอบ
  assert.equal((await j(`/api/dex/${designer}/studio`, { method: 'PUT', body: { baseRev: before.rev, config: { scheduled: true } } })).status, 200);
  await cronDex(t.env); assert.ok(raw.prepare('SELECT last_run FROM dexes WHERE id=?').get(designer).last_run);
});

test('the next step waits until the step before it is approved and finished', async tt => {
  const x = await planned(tt, ['Step one uses the computer', 'Step two depends on one']);
  const r = ['Need it.\n```dex\n{"computer":{"task":"Create faq.html"}}\n```', 'Two done.\n```dex\n[]\n```']; x.set(() => r.shift() || OK);
  await x.start(); assert.deepEqual(x.steps().map(s => s.status), ['waiting', 'queued']);
  const card = x.raw.prepare("SELECT id FROM dex_items WHERE kind='card' AND status='new'").get();
  await x.j('/api/dex/item/' + card.id, { method: 'POST', body: { action: 'discard' } });
  assert.deepEqual(x.steps().map(s => s.status), ['stopped', 'done']);
});

test('a task over the daily cap waits in the queue and resumes at midnight or when the cap goes up', async tt => {
  const x = await planned(tt, ['Only step']);
  x.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,cost,created_at) VALUES (?,?,'log','x',999,?)").run(x.repo, x.u.id, Date.now()); x.set(() => OK);
  await x.start(); let s = x.steps()[0];
  assert.equal(s.status, 'queued'); assert.ok(s.hold_until > Date.now() && s.hold_until <= Date.now() + 864e5);
  assert.equal((await x.j('/api/dex/thread/' + x.lead)).data.busy, false, 'a held task is not shown as working');
  await recoverTasks(x.t.env, Date.now() + 3600e3 * 0.2); assert.equal(x.steps()[0].status, 'queued');
  await x.j('/api/dex/' + x.repo, { method: 'PUT', body: { budget: 2000 } });
  assert.equal(x.steps()[0].status, 'done'); assert.equal(x.raw.prepare('SELECT status FROM dex_jobs').get().status, 'done');
});

test('raising the job cap reruns only what the cap stopped, not a step the user rejected', async tt => {
  const x = await planned(tt, ['One', 'Two']), [a, b] = x.steps(); x.set(() => OK);
  x.raw.prepare("UPDATE dex_jobs SET status='stopped', note='cap'").run();
  x.raw.prepare("UPDATE dex_items SET status='stopped', report='The user discarded the computer run.' WHERE id=?").run(a.id);
  x.raw.prepare("UPDATE dex_items SET status='stopped', report='Job cap reached.' WHERE id=?").run(b.id);
  await x.j('/api/dex/job/' + x.job.id, { method: 'POST', body: { action: 'raise', cap: 500 } });
  assert.deepEqual(x.steps().map(s => s.status), ['stopped', 'done']);
});

test('an API request nobody approves within a day closes its card and lets the team go on', async tt => {
  const x = await planned(tt, ['Call the API']), step = x.steps()[0], now = Date.now(); x.set(() => OK);
  await x.j('/api/dex/apis'); x.raw.prepare("UPDATE dex_jobs SET status='running'").run(); x.raw.prepare("UPDATE dex_items SET status='waiting', report='Asked.' WHERE id=?").run(step.id);
  const card = x.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,key,title,status,step_id,created_at) VALUES (?,?,'card','act:a1','POST /orders','new',?,?) RETURNING id").get(x.repo, x.u.id, step.id, now).id;
  x.raw.prepare("INSERT INTO dex_actions (id,user_id,dex_id,card_id,spec_id,rev,operation,args_hash,status,at) VALUES ('a1',?,?,?,1,1,'create','h','pending',?)").run(x.u.id, x.repo, card, now);
  await expireActions(x.t.env, now + 3600e3); assert.equal(x.steps()[0].status, 'waiting');
  await expireActions(x.t.env, now + 864e5 + 1);
  assert.equal(x.steps()[0].status, 'stopped'); assert.equal(x.raw.prepare('SELECT status FROM dex_items WHERE id=?').get(card).status, 'done');
  assert.equal(x.raw.prepare('SELECT status FROM dex_jobs').get().status, 'done');
});

test('a Dex is charged only for its own calls, not for a chat the user runs at the same time', async tt => {
  const x = await setup(tt), id = await x.mk({ name: 'Coder' });
  x.set(() => { x.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,1,1,0,500,1,?,'chat')").run(x.u.id, x.m.id, Date.now() + 5); return OK; });
  await x.j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Write a note' } });
  const cost = x.raw.prepare("SELECT cost FROM dex_items WHERE kind='task'").get().cost;
  assert.ok(cost > 0 && cost < 500, String(cost));
});

test('a public replay leaves out messages from other tasks in the same thread', async tt => {
  const x = await setup(tt), id = await x.mk({ name: 'Coder' });
  x.set(() => 'First secret result.\n```dex\n[]\n```'); await x.j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Private question' } });
  x.set(() => 'Second result.\n```dex\n[]\n```'); const b = (await x.j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Shared question' } })).data.task_id;
  const s = JSON.stringify(await replaySnapshot(x.t.env, x.u.id, b));
  assert.match(s, /Second result/); assert.match(s, /Shared question/); assert.doesNotMatch(s, /First secret|Private question/);
});

test('a team job can see the files a direct task made earlier in the same thread', async tt => {
  const x = await planned(tt, ['Use the page']);
  x.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,status,thread,files,created_at) VALUES (?,?,'task','Page','done',?,?,?)").run(x.repo, x.u.id, x.job.thread, JSON.stringify([{ name: 'index.html', key: 'k' }]), x.job.created_at - 1000);
  assert.equal((await lastThreadFiles(x.t.env, x.u.id, x.job.thread, x.job.id))?.list[0].name, 'index.html');
});

test('work that waited overnight is charged to the day it runs', async tt => {
  const x = await setup(tt), id = await x.mk({ name: 'Coder' }), { spentToday } = await import('../src/dexcost.js');
  x.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,cost,status,created_at,done_at) VALUES (?,?,'task','old',7,'done',?,?)").run(id, x.u.id, Date.now() - 2 * 864e5, Date.now());
  x.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,cost,status,created_at,done_at) VALUES (?,?,'task','older',9,'done',?,?)").run(id, x.u.id, Date.now() - 3 * 864e5, Date.now() - 2 * 864e5);
  assert.equal(await spentToday(x.t.env, id, x.u.id), 7);
  const c = (await x.j('/api/dex/costs?period=7')).data; assert.equal(c.dexes.find(d => d.id === id).spent_today, 7);
});

test('a queue left by someone who lost access does not run', async tt => {
  const x = await setup(tt), id = await x.mk({ name: 'Coder' }), { drain } = await import('../src/dex.js');
  x.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,text,status,thread,created_at) VALUES (?,?,'task','t','t','queued',?,1)").run(id, x.u.id, id);
  x.raw.prepare("UPDATE settings SET value='0' WHERE key='opendex'").run(); const n = x.seen.length;
  const { clearCache } = await import('../src/core.js').catch(() => ({})); clearCache?.();
  assert.equal(await drain(x.t.env, x.u.id), 0); assert.equal(x.seen.length, n);
});

test('approving the same API call from two tabs does not close the step while the call is being sent', async tt => {
  const x = await planned(tt, ['Call the API']), step = x.steps()[0]; await x.j('/api/dex/apis');
  x.raw.prepare("UPDATE dex_jobs SET status='running'").run(); x.raw.prepare("UPDATE dex_items SET status='waiting' WHERE id=?").run(step.id);
  const card = x.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,key,title,status,step_id,created_at) VALUES (?,?,'card','act:a2','POST /orders','new',?,?) RETURNING id").get(x.repo, x.u.id, step.id, Date.now()).id;
  x.raw.prepare("INSERT INTO dex_actions (id,user_id,dex_id,card_id,spec_id,rev,operation,args_hash,status,at) VALUES ('a2',?,?,?,1,1,'create','h','running',?)").run(x.u.id, x.repo, card, Date.now());
  assert.equal((await x.j('/api/dex/item/' + card, { method: 'POST', body: { action: 'approve' } })).status, 409);
  assert.equal(x.steps()[0].status, 'waiting');
});
