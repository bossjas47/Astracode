import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';
import { notify, flushHeld } from '../src/dexnotify.js';

async function setup() {
  const t = await makeEnv(), u = await t.user({ role: 'admin' }), sent = [];
  const get = (path, user = u) => t.json('/api/dex/' + path, { cookie: user.cookie });
  const save = body => t.json('/api/dex/prefs', { method: 'POST', cookie: u.cookie, body });
  const send = (_, uid, msg) => sent.push({ uid, ...msg });
  const push = (kind, data, now) => notify(t.env, u.id, kind, { title: 'Update', ...data }, send, now);
  return { ...t, u, get, save, sent, send, push };
}

test('Dex links go to the card, task, thread or combined tasks', async () => {
  const { push, sent } = await setup();
  await push('approval', { itemId: 3 });
  await push('finding', { itemId: 4, sev: 'urgent' });
  await push('finished', { dexId: 5, taskId: 7 });
  await push('failed', { dexId: 6, taskId: 8 });
  await push('plan', { dexId: 2 });
  await push('digest');
  assert.deepEqual(sent.map(x => x.url), ['/dex?item=3','/dex?item=4','/dex?id=5&task=7','/dex?id=6&task=8','/dex?id=2','/dex?tab=Tasks']);
});

test('Preferences are private, validated and suppress pushes before spending quota', async () => {
  const { get, save, push, sent, user } = await setup();
  assert.deepEqual((await get('prefs')).data, { approvals: 1, finished: 1, failed: 1, site_write: 1, quiet_from: null, quiet_to: null });
  assert.equal((await save({ quiet_from: 24, quiet_to: 0 })).status, 400);
  assert.equal((await save({ quiet_from: 1 })).status, 400);
  assert.equal((await save({ approvals: false, finished: 0, failed: 0 })).status, 200);
  for (const kind of ['approval','finding','digest','finished','failed']) await push(kind, { sev: 'security' });
  assert.equal(sent.length, 0);
  assert.equal((await get('prefs', await user({ role: 'admin' }))).data.finished, 1);
  await save({ finished: true });
  for (let i = 0; i < 8; i++) await push('finished');
  assert.equal(sent.length, 8);
});

test('Bangkok quiet hours cross midnight, only urgent/security approvals bypass, one summary at end', async () => {
  const { save, push, env, send, sent } = await setup();
  const start = Date.UTC(2026, 0, 1, 15), end = start + 9 * 3600e3;
  await save({ quiet_from: 22, quiet_to: 7 });
  await push('approval', { itemId: 1, sev: 'urgent' }, start);
  await push('approval', { itemId: 2, sev: 'security' }, end - 1);
  await push('approval', { itemId: 3 }, start);
  await push('finding', { itemId: 4, sev: 'urgent' }, start);
  await push('finished', {}, end - 1);
  await push('failed', {}, end - 1);
  const flush = now => flushHeld(env, now, () => true, send);
  await flush(end - 1);
  assert.deepEqual(sent.map(x => x.url), ['/dex?item=1','/dex?item=2']);
  await flush(end); await flush(end);
  assert.equal(sent.length, 3);
  assert.match(sent[2].body, /^4 updates/);
  await push('failed', {}, end);
  assert.equal(sent.length, 4);
});

test('All kinds share eight pushes per hour per user', async () => {
  const { push, env, u, sent, send } = await setup();
  for (let i = 0; i < 3; i++) for (const k of ['finished','approval','failed','digest']) await push(k);
  assert.equal(sent.length, 8);
  await notify(env, u.id + 1, 'finished', {}, send);
  assert.equal(sent.length, 9);
});

test('Inbox counts all owner decisions, returns newest 30 and checks access for single cards', async () => {
  const { get, DB, u, user } = await setup(), other = await user({ role: 'admin' }), free = await user();
  for (const path of ['inbox','prefs','inbox/1']) assert.equal((await get(path, free)).status, 403);
  const db = DB.raw;
  db.prepare("INSERT INTO dexes(id,user_id,name,goal,created_at) VALUES (1,?,'Site','Watch',1)").run(u.id);
  const add = db.prepare('INSERT INTO dex_items(user_id,dex_id,kind,title,key,approval_id,status,created_at,thread) VALUES (?,1,?,?,?,?,?,?,2)');
  for (let i = 1; i <= 30; i++) add.run(u.id,'card','Tool ' + i,null,i,'new',i);
  add.run(u.id,'card','Publish','publish:7',null,'new',31);
  add.run(u.id,'card','Request','act:xyz',null,'new',32);
  add.run(u.id,'card','Finished',null,1,'done',33);
  add.run(u.id,'task','Task',null,2,'new',34);
  const id = add.run(u.id,'card','Finding',null,null,'new',35).lastInsertRowid;
  const { needs, items } = (await get('inbox')).data;
  assert.equal(needs, 32); assert.equal(items.length, 30);
  assert.equal(items[0].title, 'Request'); assert.equal(items[1].dex_name, 'Site');
  assert.deepEqual((await get('inbox', other)).data, { needs: 0, items: [] });
  assert.equal((await get('inbox/' + id, other)).status, 404);
  assert.equal((await get('inbox/' + id)).data.thread, 2);
});

test('An older tool approval opens with its saved details and disappears after discard', async () => {
  const { get, DB, env, u, json } = await setup();
  await get('inbox');
  const { ensureApprovals } = await import('../src/connectors.js');
  await ensureApprovals(env);
  const db = DB.raw, now = Date.now();
  db.prepare("INSERT INTO dexes(id,user_id,name,goal,created_at) VALUES (1,?,'Writer','Draft',?)").run(u.id,now);
  db.prepare("INSERT INTO tool_approvals(user_id,server_id,server,tool,args_json,created_at) VALUES (?,1,'Demo','post','{}',?)").run(u.id,now);
  for (let i = 1; i <= 21; i++) db.prepare("INSERT INTO dex_items(user_id,dex_id,title,approval_id,created_at) VALUES (?,1,'Send',?,?)").run(u.id,i,now);
  const card = (await get('inbox/1')).data;
  assert.equal(card.ask, true); assert.equal(card.tool, 'post');
  const result = await json('/api/dex/item/1', { cookie: u.cookie, method: 'POST', body: { action: 'discard' } });
  assert.equal(result.status, 200);
  assert.equal((await get('inbox/1')).status, 404);
  assert.equal((await get('inbox')).data.needs, 20);
});
