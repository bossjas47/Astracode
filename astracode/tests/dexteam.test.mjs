import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan } from './helpers.mjs';
import { DEX_MAX } from '../src/dex.js';

function ok(r, status = 200) {
  assert.equal(r.status, status, JSON.stringify(r.data));
  return r.data;
}
async function setup() {
  const app = await makeEnv({ K: 'mock' }), db = app.DB.raw;
  db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('opendex','all')").run();
  const model = name => addModel(app.DB, { name, effort: 'openai', base_url: 'https://model.example' }).id;
  const pro = model('Studio Pro'), basic = model('Standard');
  async function account(models) {
    const u = await app.user(), plan = addPlan(app.DB, { models });
    db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
    return { id: u.id, api: (path, method = 'GET', body) => app.json('/api/dex' + path, { method, body, cookie: u.cookie }) };
  }
  const owner = await account([pro, basic]), other = await account([basic]);
  const create = async (config = {}) => ok(await owner.api('/studio', 'POST', { config: { name: 'Scout', goal: 'Report changes', kind: 'apps', model: String(pro), ...config } }), 201).id;
  const share = async (ids, title) => ok(await owner.api('/teams', 'POST', { ids, title, snapshot: 'ignored' }));
  return { app, db, owner, other, create, share, basic: String(basic) };
}

test('snapshot strips bindings, credentials, targets and email from portable Studio settings', async () => {
  const { db, create, share, other } = await setup();
  const id = await create({ kind: 'watch', watch: 'private/repo', check: { type: 'release', mode: 'tag', prerelease: true },
    goal: 'Report private/repo to demo@example.invalid', custom: 'Be clear. API_KEY=mock-private', personality: 'Curious', tone: 'Friendly', language: 'en', format: 'markdown',
    effort: 'high', subEffort: 'medium', subagents: 2, every: 6, budget: 45, alone: ['Read code'] });
  const row = db.prepare('SELECT * FROM dexes WHERE id=?').get(id);
  const extra = { ...JSON.parse(row.extra_json), connectors: [{ token: 'private' }], api: [99], site_id: 123,
    rules: [{ effect: 'deny', tool: 'delete' }, { effect: 'allow', tool: 'post_message', server: 4, binding: 'private' }], memory: 'private' };
  db.prepare('UPDATE dexes SET extra_json=?,computer=?,chat_id=77,state=? WHERE id=?').run(JSON.stringify(extra), '{"place":"desktop"}', 'private', id);
  ok(await other.api('/teams', 'POST', { ids: [id] }), 404);
  const site = await create({ kind: 'url', watch: 'https://private.example/', goal: 'Watch private.example' });
  const app = await create({ watch: 'private inbox', goal: 'Check private inbox folder = "private"' });
  const { token } = await share([id, site, app], 'Team demo@example.invalid');
  const saved = db.prepare('SELECT title,snapshot FROM dex_teams WHERE token=?').get(token);
  assert.doesNotMatch(saved.title + saved.snapshot, /private|@|ignored|site_id|desktop|computer|binding|memory"|connectors|chat_id|"api"|post_message/);
  const [d, web, inbox] = JSON.parse(saved.snapshot);
  assert.deepEqual([web.kind,web.watch,inbox.kind,inbox.watch], ['url','','apps','']);
  assert.deepEqual([d.watch,d.kind,d.extra.check.type,d.extra.personality,d.extra.tone,d.extra.language,d.extra.format,d.extra.effort,d.extra.subEffort,d.extra.subagents,d.every,d.budget], ['', 'watch','release','Curious','Friendly','en','markdown','high','medium',2,6,45]);
  assert.match(d.extra.custom, /Be clear/);
  assert.deepEqual(d.extra.rules, [{ effect: 'deny', tool: 'delete' }]);
  const copy = ok(await other.api('/teams/' + token + '/copy', 'POST', {}));
  assert.equal(copy.fallbacks[0].model, 'Auto');
  const dst = db.prepare('SELECT * FROM dexes WHERE id=?').get(copy.ids[0]);
  assert.deepEqual([dst.watch,dst.active,dst.chat_id,dst.computer,dst.state], ['',0,null,null,null]);
  ok(await other.api('/' + dst.id, 'PUT', { watch: 'new/target', active: true }));
});

test('copy is atomic at the Dex limit, respects workspace fallback and counts only successful copies', async () => {
  const { owner, other, create, share, basic, db } = await setup();
  ok(await other.api('/workspace', 'PUT', { baseRev: 0, model: basic }));
  const ids = [await create(), await create({ name: 'Writer', model: basic })], { token } = await share(ids);
  db.prepare("UPDATE dexes SET name='Changed' WHERE user_id=?").run(owner.id);
  const copy = () => other.api('/teams/' + token + '/copy', 'POST', {});
  const r = ok(await copy());
  assert.deepEqual(r.fallbacks, [{ name: 'Scout', model: 'Standard' }]);
  assert.ok(r.ids.every(id => !ids.includes(id)));
  assert.deepEqual(db.prepare('SELECT name,model FROM dexes WHERE user_id=? ORDER BY id').all(other.id).map(d => [d.name,d.model]), [['Scout',basic],['Writer',basic]]);
  for (let i = 2; i < DEX_MAX - 1; i++) ok(await other.api('', 'POST', { name: 'Extra', kind: 'apps', goal: 'Test', budget: 40 }));
  ok(await copy(), 403);
  assert.equal(db.prepare('SELECT count(*) n FROM dexes WHERE user_id=?').get(other.id).n, DEX_MAX - 1);
  assert.equal(ok(await owner.api('/teams')).links[0].copies, 1);
  for (let i = 2; i < 10; i++) ok(await copy(), 403);
  ok(await copy(), 429);
});

test('public preview escapes text, requires login to copy and stops working on owner revocation', async () => {
  const { app, owner, other, create, share } = await setup();
  const { token, url } = await share([await create()], '<script>Demo</script>');
  const page = ok(await app.json(url));
  assert.match(page, /&lt;script&gt;Demo/);
  assert.match(page, /Copy this team/);
  assert.match(page, /Studio Pro/);
  assert.match(page, /Scout/);
  ok(await app.json('/api/dex/teams/' + token + '/copy', { method: 'POST', body: {} }), 401);
  assert.deepEqual(ok(await other.api('/teams')).links, []);
  ok(await other.api('/teams/' + token, 'DELETE'), 404);
  ok(await owner.api('/teams/' + token, 'DELETE'));
  ok(await other.api('/teams/' + token + '/copy', 'POST', {}), 404);
  for (const path of [url, '/dex/team/unknown', '/dex/team/' + '0'.repeat(48)]) assert.match(ok(await app.json(path), 404), /This team link is no longer shared/);
});

test('20 live links per owner, revoking frees a slot', async () => {
  const { owner, create, share } = await setup(), ids = [await create()];
  const tokens = new Set();
  for (let i = 0; i < 20; i++) tokens.add((await share(ids, 'Team ' + i)).token);
  assert.equal(tokens.size, 20);
  ok(await owner.api('/teams', 'POST', { ids, title: 'Extra' }), 403);
  ok(await owner.api('/teams/' + [...tokens][0], 'DELETE'));
  await share(ids, 'Extra');
});
