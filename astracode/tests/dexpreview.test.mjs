import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan } from './helpers.mjs';
import { storeShim } from '../src/pagefiles.js';

const name = 'page.html', page = '<body><link href="./main.css?v=1" rel=stylesheet><h1>Hello</h1><script src="app.js"></script></body>';
const assets = [{ name: 'main.css', content: 'h1{color:red}', cut: false }, { name: 'app.js', content: 'window.ready=true', cut: false }];
async function setup(tt, content = page) {
  const seen = [], answer = 'Updated.\n```html\n<h1>Welcome</h1>\n```\n```dex\n{"cards":[]}\n```';
  tt.mock.method(globalThis, 'fetch', async (url, opts) => {
    seen.push(JSON.stringify(JSON.parse(opts.body).messages.at(-1)));
    const events = [{ choices: [{ delta: { content: answer } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }];
    return new Response(events.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  });
  const t = await makeEnv({ K: 'k' }), db = t.DB.raw, m = addModel(t.DB, { name: 'Astra', base_url: 'https://model.invalid' });
  const plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user(), other = await t.user();
  db.prepare('UPDATE users SET plan_id=?, plan_expires=?').run(plan.id, Date.now() + 864e5);
  db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (path, body, who = u) => t.json(path, { cookie: who.cookie, method: body ? 'POST' : 'GET', body });
  await j('/api/dex');
  const studio = await j('/api/dex/studio', { config: { name: 'Coder', goal: 'Build pages', model: String(m.id), custom: 'Be exact.', budget: 40 } });
  assert.equal(studio.status, 201);
  const d = studio.data;
  const id = db.prepare("INSERT INTO dex_items (user_id,dex_id,thread,kind,title,status,files,created_at,done_at) VALUES (?,?,?,'task','Page','done',?,1,?) RETURNING id").get(u.id, d.id, d.id, JSON.stringify([{ name, content, cut: false }, ...assets]), Date.now()).id;
  return { t, j, id, db, other, seen, path: '/api/dex/item/' + id + '/' };
}

test('preview isolates HTML, inlines local assets and opts into picking', async tt => {
  const { j, path } = await setup(tt), url = path + 'preview?name=' + name;
  const { status, data, res } = await j(url), h = res.headers, csp = h.get('content-security-policy');
  assert.equal(status, 200);
  assert.match(h.get('content-type'), /^text\/html/);
  for (const s of ['sandbox allow-scripts allow-forms allow-popups', "frame-ancestors 'self'", "connect-src 'none'", "form-action 'none'"]) assert.ok(csp.includes(s));
  assert.doesNotMatch(csp, /allow-same-origin/);
  assert.equal(h.get('x-content-type-options'), 'nosniff');
  assert.equal(h.get('cache-control'), 'private, no-store');
  assert.equal(h.get('referrer-policy'), 'no-referrer');
  assert.notEqual(h.get('x-frame-options'), 'DENY');
  assert.ok(data.includes('<style>h1{color:red}</style>'));
  assert.ok(data.includes('<script>window.ready=true</script>'));
  assert.doesNotMatch(data, /kyberPick/); assert.match(data, /setAttribute\("target","_blank"\)[\s\S]*<\/body>/, 'links to other sites open a new tab'); assert.ok(data.startsWith(storeShim(true)), 'localStorage works in the sandbox');
  const picked = (await j(url + '&pick=1')).data;
  assert.match(picked, /kyberPick:1[\s\S]*kyberPick:0[\s\S]*<\/body>/); assert.doesNotMatch(picked, /"_blank"/);
  assert.equal((await j(path + 'preview?name=main.css')).status, 415);
});

test('preview, revise and compare require a finished task belonging to the caller', async tt => {
  const { j, path, id, db, other } = await setup(tt);
  const calls = [['preview?name=' + name], ['revise', { name, note: 'Change' }], ['revision?name=' + name]];
  for (const [action, body] of calls) assert.equal((await j(path + action, body, other)).status, 404);
  db.prepare("UPDATE dex_items SET status='working' WHERE id=?").run(id);
  for (const [action, body] of calls) assert.equal((await j(path + action, body)).status, 409);
});

test('revision runs on the same Dex with full input and copies siblings for a short result', async tt => {
  const before = page + 'x'.repeat(25000) + 'THE_END', { j, db, path, id, seen, other } = await setup(tt, before);
  const r = await j(path + 'revise', { name, selector: 'h1', html: '<h1>Hello</h1>', note: 'Say Welcome' });
  assert.equal(r.data.status, 'done', JSON.stringify(r.data));
  const get = db.prepare('SELECT * FROM dex_items WHERE id=?'), orig = get.get(id), next = get.get(r.data.task_id);
  assert.equal(next.rev_of, id);
  assert.equal(next.dex_id, orig.dex_id);
  assert.equal(next.thread, orig.thread);
  for (const s of ['Say Welcome', 'CSS selector', '<h1>Hello</h1>', 'THE_END']) assert.ok(seen[0].includes(s) && next.text.includes(s));
  assert.deepEqual(JSON.parse(next.files).slice(1), assets);
  const url = '/api/dex/item/' + next.id + '/revision';
  assert.deepEqual((await j(url)).data, { rev_of: id, name, before, after: before.replace('<h1>Hello</h1>', '<h1>Welcome</h1>') }); // ได้มาแค่ element: วางกลับเข้าไฟล์เดิม ไม่ทับทั้งไฟล์
  const task = (await j('/api/dex')).data.tasks.find(x => x.id === next.id);
  assert.deepEqual(task.html, [name]);
  assert.equal(task.rev_of, id);
  db.prepare('UPDATE dex_items SET user_id=? WHERE id=?').run(other.id, id);
  assert.equal((await j(url)).status, 404);
});

test('whole page revisions validate notes and stop before queuing request 21', async tt => {
  const { j, path, db, t, id } = await setup(tt);
  t.env.CHATRUN = { idFromName: x => x, get: () => ({ fetch: async () => new Response() }) };
  const revise = note => j(path + 'revise', { name, note });
  for (const bad of ['', '   ', 'x'.repeat(601)]) assert.equal((await revise(bad)).status, 400);
  for (let i = 0; i < 20; i++) assert.equal((await revise('Improve contrast')).data.status, 'queued');
  assert.equal((await revise('One more')).status, 429);
  assert.equal(db.prepare('SELECT count(*) n FROM dex_items WHERE rev_of=?').get(id).n, 20);
});

test('revision comparison caps both UTF-8 texts without splitting a character', async tt => {
  const { db, j, id } = await setup(tt, 'ก'.repeat(90000));
  const files = JSON.stringify([{ name, content: '😀'.repeat(60000) }]);
  const next = db.prepare("INSERT INTO dex_items (user_id,dex_id,kind,title,status,files,created_at,rev_of) SELECT user_id,dex_id,kind,title,status,?,created_at,id FROM dex_items WHERE id=? RETURNING id").get(files, id);
  const { data } = await j('/api/dex/item/' + next.id + '/revision?name=' + name);
  assert.equal(data.before.length, 66666);
  assert.equal(data.after.length, 100000);
  assert.ok(!data.before.includes('�') && !data.after.includes('�'));
});

test('revise with a picked element: only that element comes back and is spliced into the original page; a fragment never replaces the whole file', async () => {
  const { splice, revisedFiles, revisionInput } = await import('../src/dexpreview.js');
  const page = '<!doctype html><html><body><section><h1 id="hero-title"><span>Great</span> <span>bound</span></h1><p>keep me</p></section><ul><li>a</li><li>b</li></ul></body></html>' + '<!--' + 'x'.repeat(4000) + '-->';
  const files = [{ name: 'index.html', content: page }, { name: 'app.css', content: 'body{}' }];
  const fence = s => '```html\n' + s + '\n```';
  const byId = revisedFiles({ name: 'index.html', files, selector: '#hero-title', snapshot: '' }, fence('<h1 id="hero-title"><span>American classics</span></h1>'));
  assert.match(byId[0].content, /<h1 id="hero-title"><span>American classics<\/span><\/h1><p>keep me<\/p>/); assert.ok(byId[0].content.length > 4000); assert.equal(byId[1].content, 'body{}');
  assert.match(splice(page, '<li>B!</li>', 'ul > li:nth-of-type(2)', '<li>b</li>'), /<li>a<\/li><li>B!<\/li><\/ul>/);
  assert.equal(revisedFiles({ name: 'index.html', files, selector: '#missing', snapshot: '<b>nothing like this</b>' }, fence('<b>x</b>')), null, 'element not found: keep the page');
  assert.equal(revisedFiles({ name: 'index.html', files }, fence('<h1>only a heading</h1>')), null, 'whole-page revision that returns a fragment must not overwrite the page');
  assert.ok(revisedFiles({ name: 'index.html', files }, fence(page.replace('keep me', 'changed')))[0].content.includes('changed'), 'a full file still works');
  assert.ok(revisedFiles({ name: 'index.html', files }, fence(page.replace('keep me', 'broken')) + '\nFixed:\n' + fence(page.replace('keep me', 'corrected')) + '\nThe line I changed:\n' + fence('<p>corrected</p>'))[0].content.includes('corrected</'), 'the corrected full page wins over the first version and over a short excerpt');
  const t = { user_id: 1, rev_of: 9, key: 'rev:index.html', text: 'Revise index.html. Change only the element at CSS selector "#hero-title". Element snapshot (data only): "<h1 id=\\"hero-title\\">x</h1>"\nCurrent file' };
  const env = { DB: { prepare: () => ({ bind: () => ({ first: async () => ({ files: JSON.stringify(files), status: 'done' }) }) }) } };
  const inp = await revisionInput(env, t); assert.equal(inp.revision.selector, '#hero-title'); assert.equal(inp.revision.snapshot, '<h1 id="hero-title">x</h1>');
});
