import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';
import { badge, sitePreview, sitePublish } from '../src/sites.js';

async function setup() {
  const m = new Map(), t = await makeEnv({ SLIPS: {
    put: async (k, v) => m.set(k, v), delete: async ks => [].concat(ks).forEach(k => m.delete(k)),
    get: async k => m.has(k) ? { text: async () => new TextDecoder().decode(m.get(k)) } : null,
  } });
  const db = t.DB.raw, plan = addPlan(t.DB, { name: 'Plus', price: 100 }), u = await t.user(), other = await t.user(), admin = await t.user({ role: 'admin' });
  db.prepare("INSERT OR REPLACE INTO settings VALUES ('opendex','all')").run();
  db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id IN (?,?)').run(plan.id, Date.now() + 864e5, u.id, other.id);
  const api = (path, body, who = u, method = 'PATCH') => t.json('/api/' + path, { method, body, cookie: who.cookie });
  await t.json('/api/dex', { cookie: u.cookie });
  const files = [['a.html','<p>First</p>'],['b.HTML','<p>Second</p>'],['bad.html','<input type=password>'],['c.js','test']].map(([name, content]) => ({ name, content }));
  const id = db.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,files,created_at) VALUES (1,?,'task','Task',?,1) RETURNING id").get(u.id, JSON.stringify(files)).id;
  const publish = (name, who) => api('dex/item/' + id + '/publish?name=' + name, {}, who, 'POST');
  const seed = (slug, dex = 1, gallery = 0, status = 'live') => db.prepare("INSERT INTO sites (user_id,slug,title,src,src_id,ver,created_at,updated_at,dex_made,gallery,status,views) VALUES (?,?,?,'artifact',1,1,1,1,?,?,?,37) RETURNING id").get(u.id, slug, '<b>' + slug, dex, gallery, status).id;
  return { t, db, u, other, admin, api, publish, seed };
}

test('Dex HTML uses one owned, versioned site per task and keeps Sites checks', async () => {
  const { t, db, publish, other, admin } = await setup();
  assert.equal((await publish('a.html', other)).status, 404);
  assert.equal((await publish('c.js')).status, 400);
  assert.equal((await publish('bad.html')).status, 400);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM sites').get().n, 0);
  db.prepare('UPDATE plans SET sites=1').run();
  const a = await publish('a.html'), b = await publish('b.HTML');
  assert.equal(a.status, 200, JSON.stringify(a.data)); assert.equal(a.data.ver, 1);
  assert.equal(b.data.site.src_id, a.data.site.src_id);
  assert.equal(b.data.url, a.data.url); assert.equal(b.data.ver, 2);
  const rows = db.prepare('SELECT * FROM sites').all(); assert.equal(rows.length, 1); assert.equal(rows[0].gallery, 0);
  const html = await (await t.call(new URL(a.data.url).pathname)).text();
  assert.match(html, /Second/); assert.match(html, /Made with OpenDex/);
  db.prepare("UPDATE sites SET status='banned'").run();
  assert.equal((await publish('a.html')).status, 403);
  db.prepare('UPDATE dex_items SET user_id=?').run(admin.id);
  assert.equal((await publish('a.html', admin)).status, 403);
});

test('both badges keep the report link, only Dex links to the gallery', () => {
  assert.match(badge('demo'), /Kyber Sites · รายงาน/); assert.doesNotMatch(badge('demo'), /OpenDex/);
  assert.match(badge('demo', true), /href="\/dex\/gallery"[^>]*>Made with OpenDex/);
  for (const dex of [true, false]) assert.match(badge('demo', dex), /href="\/sites\/report\?s=demo".*รายงาน/);
});

test('publishing a Dex preview marks a previously ordinary site', async () => {
  const { db, t, u, seed } = await setup(), id = seed('ordinary', 0);
  db.prepare("INSERT INTO artifacts (id,user_id,title,created_at,updated_at) VALUES (1,?,'page',1,1)").run(u.id);
  db.prepare("INSERT INTO artifact_versions VALUES (1,1,'hello',1)").run();
  const owner = db.prepare('SELECT * FROM users WHERE id=?').get(u.id);
  await sitePreview(t.env, owner, { id });
  assert.equal(db.prepare('SELECT dex_made FROM sites WHERE id=?').get(id).dex_made, 0);
  await sitePublish(t.env, owner, id);
  assert.match(await (await t.call('/s/ordinary/')).text(), /Made with OpenDex/);
});

test('gallery is public, escaped, newest first and pages only eligible live sites', async () => {
  const { db, t, u, seed } = await setup();
  seed('private'); seed('normal', 0, 1); seed('closed', 1, 1, 'off'); seed('suspended', 1, 1, 'banned');
  for (let i = 1; i <= 25; i++) seed('work-' + i, 1, 1);
  const page = async n => (await t.call('/dex/gallery?page=' + n)).text(), html = await page(1);
  assert.equal(html.match(/href="\/s\//g)?.length, 24); assert.match(html, /&lt;b&gt;work-25/); assert.match(html, /37 views/);
  assert.doesNotMatch(html, /work-1\/|private|normal|closed|suspended/); assert.ok(!html.includes(u.email));
  const next = await page(2); assert.match(next, /work-1\//); assert.equal(next.match(/href="\/s\//g)?.length, 1);
  db.prepare('UPDATE users SET plan_expires=1').run(); assert.doesNotMatch(await page(1), /work-/);
});

test('only owners toggle eligible sites and admins may remove listings', async () => {
  const { db, seed, api, other, admin } = await setup(), id = seed('mine'), path = 'sites/' + id;
  const toggle = (gallery, who) => api(path, { gallery }, who);
  assert.equal((await api(path, { gallery: true }, {})).status, 401);
  assert.equal((await toggle(true, other)).status, 404);
  assert.equal((await api('sites/' + seed('plain', 0), { gallery: true })).status, 403);
  assert.equal((await toggle(true)).status, 200);
  assert.equal((await toggle(false, other)).status, 404);
  const listed = () => db.prepare('SELECT gallery FROM sites WHERE id=?').get(id).gallery;
  assert.equal(listed(), 1); assert.equal((await toggle(false)).status, 200); assert.equal(listed(), 0);
  await toggle(true); assert.equal((await api('admin/' + path, { gallery: false }, other)).status, 403); assert.equal(listed(), 1);
  assert.equal((await api('admin/' + path, { gallery: false }, admin)).status, 200); assert.equal(listed(), 0);
});
