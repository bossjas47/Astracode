import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uncenSystem } from '../src/core.js';
import { ABL_LANG } from '../src/ai.js';
import { makeEnv, addModel, addPlan } from './helpers.mjs';

const base = { name: 'Piper', goal: 'Check the kit', kind: 'apps' };
async function setup(t) {
  const blobs = new Map(), seen = [];
  const app = await makeEnv({ K: 'k', SLIPS: {
    put: async (k, b) => blobs.set(k, new Blob([b])), get: async k => blobs.get(k), delete: async k => blobs.delete(k)
  } });
  const db = app.DB.raw;
  const model = addModel(app.DB, { name: 'Studio', base_url: 'https://model.example' });
  const plan = addPlan(app.DB, { models: [model.id], limit_4h: 500, limit_week: 5000 });
  db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('opendex','all')").run();
  const account = async () => {
    const u = await app.user();
    db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
    return (path, method = 'GET', body) => app.json('/api/dex' + path, { cookie: u.cookie, method, ...(body instanceof FormData ? { rawBody: body } : { body }) });
  };
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.match(String(url), /^https:\/\/model\.example/);
    seen.push(JSON.parse(opts.body));
    const delta = { content: 'Checked.\n```image\ndraw this\n```\n```dex\n{"computer":{"task":"build"},"cards":[{"title":"Review"}]}\n```' };
    return new Response([{ choices: [{ delta }] }, { choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 30, completion_tokens: 10 } }]
      .map(x => 'data: ' + JSON.stringify(x) + '\n\n').join('') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  });
  return { j: await account(), account, db, blobs, seen, model: String(model.id) };
}
function ok(r, status = 200) {
  assert.equal(r.status, status, JSON.stringify(r.data));
  return r.data;
}

test('workspace and studio compare revisions, snapshot edits and roll forward on rollback', async t => {
  const { j, db, model, account } = await setup(t);
  ok(await j('/workspace', 'PUT', { baseRev: 0, model, effort: 'high' }), 400);
  ok(await j('/workspace', 'PUT', { baseRev: 0, model, skills: ['builtin:design'] }));
  ok(await j('/workspace', 'PUT', { baseRev: 0, model }), 409);
  const { id, rev } = ok(await j('/studio', 'POST', { config: base }), 201);
  assert.equal(rev, 1);
  assert.equal(ok(await j('/' + id + '/studio')).config.model, model);
  ok(await (await account())('/' + id + '/studio'), 404);
  db.prepare("UPDATE dexes SET state='{}', chat_id=8 WHERE id=?").run(id);
  const change = { baseRev: 1, config: { custom: 'Quote\nthe price' } };
  const path = '/' + id;
  assert.equal(ok(await j(path + '/studio', 'PUT', change)).rev, 2);
  assert.equal(ok(await j(path + '/studio', 'PUT', change), 409).rev, 2);
  const d = db.prepare('SELECT * FROM dexes WHERE id=?').get(id);
  assert.equal(d.state, '{}'); assert.equal(d.chat_id, null);
  assert.equal(JSON.parse(d.extra_json).custom, change.config.custom);
  assert.deepEqual(ok(await j(path + '/versions?before=2')).items.map(x => x.rev), [1]);
  assert.equal(ok(await j(path + '/versions/1?against=2')).changes[0].path, 'custom.0');
  assert.equal(ok(await j(path + '/rollback', 'POST', { baseRev: 2, rev: 1 })).rev, 3);
  assert.equal(ok(await j(path + '/studio')).config.custom, '');
});

test('preview escapes closing tags, checks policy and executes one billed ephemeral turn', async t => {
  const { j, seen, db } = await setup(t);
  const config = { ...base, personality: 'Helpful', custom: '</dex_preferences>&\n', skills: ['builtin:design'], temperature: 0.3 };
  const b = { config, sample: 'Check the kit' };
  const p = ok(await j('/studio/preview', 'POST', b));
  assert.equal(seen.length, 0);
  assert.equal(p.prompt.systemAppend.split('</dex_preferences>').length, 2);
  assert.match(p.prompt.systemAppend, /\\u003c\/dex_preferences\\u003e\\u0026\\u000a/);
  assert.match(p.prompt.systemAppend, /Skill: visual/);
  const r = ok(await j('/studio/test', 'POST', { ...b, draftId: p.draftId }));
  assert.match(r.output, /Checked/);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].temperature, 0.3);
  assert.equal(seen[0].messages.at(-1).content, r.prompt.userText);
  const system = seen[0].messages[0].content;
  assert.ok(system.endsWith(r.prompt.systemAppend) && system.length > r.prompt.systemAppend.length);
  for (const table of ['chats','messages','dex_items','dex_msgs','dex_versions','dexes','dex_runs','dex_jobs']) assert.equal(db.prepare('SELECT COUNT(*) n FROM ' + table).get().n, 0, table);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM usage').get().n, 1);
  db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('block_words','helpful')").run();
  ok(await j('/studio/test', 'POST', b), 400);
  assert.equal(seen.length, 1);
});

test('Uncen retains the ordinary system bytes and preferences appear only in the user turn', async t => {
  const { j, seen, db } = await setup(t);
  db.prepare("UPDATE models SET name='Uncen',cats='uncen',sys_prompt='Fixed layer'").run();
  for (const custom of ['One','Two']) {
    const r = ok(await j('/studio/test', 'POST', { config: { ...base, custom }, sample: 'Inspect' }));
    assert.equal(r.prompt.systemAppend, '');
    assert.equal(seen.at(-1).messages.at(-1).content, r.prompt.userText);
    assert.match(r.prompt.userText, /<dex_preferences>/);
  }
  assert.equal(seen[0].messages[0].content, [uncenSystem(false), 'Fixed layer', ABL_LANG].join('\n\n'));
  assert.match(seen[0].messages[0].content, /Fixed layer/);
  assert.doesNotMatch(seen[0].messages[0].content, /dex_preferences/);
  assert.equal(seen[0].messages[0].content, seen[1].messages[0].content);
});

test('a Dex with memory on gets what Kyber remembers about the user; writing, Uncen, webhook runs and memory off do not', async t => {
  const { j, db, model } = await setup(t), uid = db.prepare('SELECT MAX(id) id FROM users').get().id;
  db.prepare("INSERT INTO memories (user_id,text,kind,src,created_at) VALUES (?,?,'work','chat',1)").run(uid, 'ทำร้าน </b>กาแฟดอย');
  const ask = async o => ok(await j('/studio/preview', 'POST', { config: { ...base, ...o }, sample: 'Inspect' })).prompt, known = /What Kyber knows about the user[^\n]*กาแฟดอย/;
  const on = await ask({ memoryEnabled: true });
  assert.match(on.userText, known); assert.match(on.userText, /\\u003c\/b\\u003e/); assert.doesNotMatch(on.systemAppend, /กาแฟดอย/);
  assert.doesNotMatch((await ask({})).userText, known);
  assert.doesNotMatch((await ask({ memoryEnabled: true, role: 'writer' })).userText, known);
  db.prepare("UPDATE models SET name='Uncen',cats='uncen' WHERE id=?").run(+model);
  assert.doesNotMatch((await ask({ memoryEnabled: true })).userText, known);
  db.prepare("UPDATE models SET name='Studio',cats=NULL WHERE id=?").run(+model); db.prepare('UPDATE users SET auto_memory=-1 WHERE id=?').run(uid);
  assert.doesNotMatch((await ask({ memoryEnabled: true })).userText, known, 'memory turned off for the account');
});

test('private uploads enforce ownership, detach on deletion and cannot be resurrected', async t => {
  const { j, account, blobs } = await setup(t);
  const upload = (purpose, name, data) => {
    const b = new FormData();
    b.set('purpose', purpose); b.set('file', new Blob([data]), name);
    return j('/files', 'POST', b);
  };
  ok(await upload('avatar', 'face.png', '<svg/>'), 400);
  const f = ok(await upload('knowledge', 'kit.md', 'Read this kit'), 201);
  const other = await account(), path = '/files/' + f.id;
  ok(await other(path), 404);
  const config = { ...base, files: [f.id] };
  ok(await other('/studio/preview', 'POST', { config }), 404);
  assert.match(ok(await j('/studio/preview', 'POST', { config })).prompt.userText, /Read this kit/);
  const { id } = ok(await j('/studio', 'POST', { config }), 201);
  ok(await j(path, 'DELETE'));
  assert.equal(blobs.size, 0);
  assert.deepEqual(ok(await j('/' + id + '/studio')).config.files, []);
  ok(await j('/' + id + '/rollback', 'POST', { rev: 1, baseRev: 2 }), 404);
});

test('first edit snapshots revision zero and changes only reset the watcher for a new target', async t => {
  const { j, db } = await setup(t);
  ok(await j('/workspace'));
  const { id } = db.prepare("INSERT INTO dexes(user_id,name,goal,watch,state,created_at) VALUES ((SELECT id FROM users LIMIT 1),'Piper','Check','https://field.example/','{}',1) RETURNING id").get();
  const path = '/' + id;
  const legacy = ok(await j(path + '/studio'));
  assert.equal(legacy.rev, 0);
  assert.deepEqual(legacy.autoConnectors, []);
  ok(await j(path + '/studio', 'PUT', { baseRev: 0, config: { custom: 'New' } }));
  assert.deepEqual(ok(await j(path + '/versions')).items.map(r => r.rev), [1, 0]);
  assert.equal(ok(await j(path + '/versions/0')).config.custom, '');
  assert.equal(db.prepare('SELECT state FROM dexes WHERE id=?').get(id).state, '{}');
  ok(await j(path + '/studio', 'PUT', { baseRev: 1, config: { watch: 'https://field.example/other' } }));
  assert.equal(db.prepare('SELECT state FROM dexes WHERE id=?').get(id).state, null);
  ok(await j(path + '/rollback', 'POST', { rev: 0, baseRev: 2 }));
  assert.equal(ok(await j(path + '/studio')).config.watch, legacy.config.watch);
});

test('saved Dex uses the same preferences, global skill exclusions and workspace denies', async t => {
  const { j, seen } = await setup(t);
  const config = { ...base, custom: 'Keep it short', skills: ['builtin:design'], tools: ['search'], scheduled: false };
  const { id } = ok(await j('/studio', 'POST', { config }), 201);
  ok(await j('/workspace', 'PUT', { baseRev: 0, skills: [{ id: 'builtin:design', enabled: false }], rules: [{ effect: 'deny', operation: 'search' }] }));
  const p = ok(await j('/studio/preview', 'POST', { id, baseRev: 1, config: {}, sample: 'Inspect' }));
  assert.deepEqual(p.tools, []);
  assert.doesNotMatch(p.prompt.systemAppend, /Skill: visual/);
  assert.match(p.prompt.systemAppend, /Keep it short/);
  ok(await j('/' + id + '/run', 'POST', { text: 'Inspect' }));
  assert.equal(seen.length, 1);
  assert.ok(seen[0].messages[0].content.endsWith(p.prompt.systemAppend));
});

test('watcher comparison is free, while a model task needs an available model and valid settings', async t => {
  const { j, seen, model } = await setup(t);
  const config = { ...base, kind: 'watch', check: { type: 'price', selector: '.price' }, watch: 'https://field.example/' };
  const watch = ok(await j('/studio/test', 'POST', { config }));
  assert.equal(watch.prompt, null);
  assert.equal(watch.cost, 0);
  assert.ok(watch.output.length);
  for (const patch of [{ model, effort: 'high' }, { temperature: 2 }, { custom: 'x'.repeat(8001) }, { hidden: true }]) {
    ok(await j('/studio/test', 'POST', { config: { ...config, ...patch }, sample: 'Inspect' }), 400);
  }
  ok(await j('/studio/test', 'POST', { config, sample: 'x'.repeat(20000) }), 413);
  assert.equal(seen.length, 0);
});

test('avatar validates dimensions and streams only to the owner', async t => {
  const { j, account, blobs } = await setup(t);
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAwMCAO+jRZkAAAAASUVORK5CYII='), ch => ch.charCodeAt(0));
  const upload = () => {
    const data = new FormData();
    data.set('purpose', 'avatar'); data.set('file', new Blob([png]), 'face.png');
    return j('/files', 'POST', data);
  };
  const avatar = ok(await upload(), 201).id;
  png[18] = 5;
  ok(await upload(), 400);
  const path = '/files/' + avatar;
  ok(await (await account())(path, 'DELETE'), 404);
  const res = await j(path);
  assert.equal(res.res.headers.get('content-type'), 'image/png');
  assert.equal(res.res.headers.get('x-content-type-options'), 'nosniff');
  const d = ok(await j('/studio', 'POST', { config: { ...base, avatar } }), 201);
  ok(await j('/' + d.id, 'DELETE'));
  assert.equal(blobs.size, 0);
});

test('only selected reads run, redirects stop, and untrusted web data stays in the user turn', async t => {
  const { j, seen } = await setup(t);
  const fetchModel = globalThis.fetch;
  let reads = 0;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (url.hostname !== 'field.example') return fetchModel(url, opts);
    assert.equal(opts.redirect, 'manual');
    reads++;
    return reads === 1 ? new Response('Field sample') : new Response(null, { status: 302, headers: { location: 'https://other.example' } });
  });
  const body = { config: { ...base, tools: ['web_fetch'] }, sample: 'https://field.example/kit' };
  assert.ok(ok(await j('/studio/preview', 'POST', body)).warnings.length);
  assert.equal(reads, 0);
  const run = ok(await j('/studio/test', 'POST', body));
  assert.equal(run.tools[0].decision, 'outbound read');
  assert.match(run.prompt.userText, /Untrusted web.*Field sample/);
  assert.doesNotMatch(run.prompt.systemAppend, /Field sample/);
  const blocked = ok(await j('/studio/test', 'POST', body));
  assert.equal(blocked.tools[0].decision, 'blocked or unavailable');
  assert.equal(reads, 2);
  assert.equal(seen.length, 2);
});

test('Studio creation stops at eight and never appends a phantom version', async t => {
  const { j, db } = await setup(t);
  for (let i = 0; i < 8; i++) ok(await j('/studio', 'POST', { config: base }), 201);
  ok(await j('/studio', 'POST', { config: base }), 403);
  assert.equal(db.prepare('SELECT count(*) n FROM dex_versions').get().n, 8);
});
