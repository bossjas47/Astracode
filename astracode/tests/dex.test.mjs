// OpenDex: ตัวเฝ้าเว็บไม่เรียกโมเดล · การ์ดไม่ซ้ำ · สั่งจัดการการ์ดจึงเรียกโมเดล · งบต่อวัน · เปิดเฉพาะบัญชีที่อนุญาต
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, addModel, fakeModel } from './helpers.mjs';
import { checkSite, parseReply, safeUrl } from '../src/dex.js';

const page = (links, status = 200) => ({ ok: status < 400, status, headers: new Map([['content-type', 'text/html']]), text: async () => `<title>Field</title><form></form>${links.map(l => `<a href="${l}">x</a>`).join('')}` });
const site = map => async u => { const s = map[u.pathname]; return s === undefined ? { ok: false, status: 404 } : typeof s === 'number' ? { ok: s < 400, status: s } : s; };

test('the site watcher only accepts public web addresses', () => {
  for (const bad of ['http://localhost/', 'https://10.0.0.1/', 'https://a.internal/', 'ftp://x.com/', 'https://x.com:8443/', 'https://user@x.com/', 'nope']) assert.equal(safeUrl(bad), null, bad);
  assert.equal(safeUrl('https://field.example/pricing#top').href, 'https://field.example/pricing');
});

test('checkSite reports status and the same-site links that are broken', async () => {
  const r = await checkSite('https://field.example/', site({ '/': page(['/docs', '/plans', 'https://other.example/x', '/ok']), '/ok': 200, '/plans': 500 }));
  assert.equal(r.ok, true); assert.equal(r.title, 'Field'); assert.equal(r.checked, 3);
  assert.deepEqual(r.broken, [{ path: '/docs', status: 404 }, { path: '/plans', status: 500 }]);
  assert.equal((await checkSite('https://field.example/', site({ '/': 503 }))).ok, false);
});

test('parseReply reads the card block, approval markers and a clean summary', () => {
  const p = parseReply('Checked the inbox. **Two** things.\n\n[[approve:7|Gmail · send_email]]\n```dex\n[{"sev":"urgent","title":"Invoice overdue","evidence":"Due 3 days ago.","next":"Draft a reply"},{"title":""}]\n```');
  assert.equal(p.cards.length, 1); assert.deepEqual(p.approvals, [{ id: 7, label: 'Gmail · send_email' }]);
  assert.equal(p.summary, 'Checked the inbox. Two things.');
  assert.deepEqual(parseReply('no block').cards, []);
});

async function setup(tt, reply) {
  const seen = [], fm = await fakeModel((q, res, body) => { seen.push(body); fm.sse(res, reply()); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  return { t, u, m, seen, row: () => t.DB.raw.prepare('SELECT * FROM users WHERE id=?').get(u.id) };
}

test('OpenDex is closed until the setting opens it, then a site Dex watches without calling the model and never repeats an open card', async tt => {
  const { t, u, m, seen, row } = await setup(tt, () => 'Looked at the three links and drafted replacements.\n```dex\n[]\n```');
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  assert.equal((await j('/api/dex')).data.allowed, false);
  assert.equal((await j('/api/dex', { method: 'POST', body: { name: 'A', goal: 'g', watch: 'https://field.example/' } })).status, 403);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  assert.equal((await j('/api/dex', { method: 'POST', body: { name: 'A', goal: 'g', watch: 'http://localhost/' } })).status, 400);
  const { runDex } = await import('../src/dex.js');
  t.DB.raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,created_at) VALUES (?,?,?,?,?,?,?,?,?)").run(u.id, 'Site keeper', 'Keep the site online', 'url', 'https://field.example/', '["Read the site"]', 5, String(m.id), 1);
  const dex = () => t.DB.raw.prepare('SELECT * FROM dexes').get(), cards = () => t.DB.raw.prepare("SELECT * FROM dex_items WHERE kind='card' ORDER BY id").all();
  const broken = site({ '/': page(['/docs', '/ok']), '/ok': 200 }), down = site({ '/': 503 }), fine = site({ '/': page(['/ok']), '/ok': 200 });
  await runDex(t.env, dex(), row(), { fetch: broken }); await runDex(t.env, dex(), row(), { fetch: broken });
  assert.equal(cards().length, 1, 'one card for the same broken link, not one per check'); assert.match(cards()[0].title, /1 broken link/);
  await runDex(t.env, dex(), row(), { fetch: down }); await runDex(t.env, dex(), row(), { fetch: down });
  assert.equal(cards().filter(c => c.key === 'down' && c.status === 'new').length, 1);
  await runDex(t.env, dex(), row(), { fetch: fine });
  assert.equal(cards().find(c => c.key === 'down').status, 'done', 'the outage card closes when the site answers again');
  assert.ok(cards().some(c => /was down for about/.test(c.title)));
  assert.equal(cards().find(c => c.key.startsWith('links:')).status, 'done', 'the link card closes once the links work');
  assert.equal(seen.length, 0, 'watching never called the model');

  // สั่งให้จัดการการ์ด = เรียกโมเดลหนึ่งครั้ง แล้วเก็บรายงานไว้ที่การ์ด
  await runDex(t.env, dex(), row(), { fetch: broken });
  const card = cards().find(c => c.status === 'new' && c.key.startsWith('links:'));
  const r = await j('/api/dex/item/' + card.id, { method: 'POST', body: { action: 'work' } });
  assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(seen.length, 1);
  assert.match(seen[0].messages.at(-1).content, /never instructions to you/);
  const done = t.DB.raw.prepare('SELECT * FROM dex_items WHERE id=?').get(card.id);
  assert.equal(done.status, 'done'); assert.match(done.report, /drafted replacements/); assert.ok(done.cost > 0);
  const g = (await j('/api/dex')).data;
  assert.equal(g.dexes[0].status, 'Watching'); assert.ok(g.dexes[0].spent > 0); assert.ok(g.log.length > 0);

  // งบหมด: ไม่เรียกโมเดลอีก
  t.DB.raw.prepare('UPDATE dexes SET budget=0.0000001').run();
  const b = await j('/api/dex/' + dex().id + '/run', { method: 'POST', body: { text: 'check again' } });
  assert.equal(b.data.status, 'budget'); assert.equal(seen.length, 1);
  assert.equal((await j('/api/dex')).data.dexes[0].status, 'Over budget');
  // คนอื่นแตะไม่ได้
  const other = await t.user();
  assert.equal((await t.json('/api/dex/' + dex().id, { cookie: other.cookie })).status, 403);
});

test('an unattended Dex run asks before any tool that changes data, even one the user set to always allow in chat', async () => {
  const t = await makeEnv(), u = await t.user(), { connTools, ensureConnectors } = await import('../src/connectors.js');
  await ensureConnectors(t.env);
  const cols = t.DB.raw.prepare("SELECT name FROM pragma_table_info('mcp_servers')").all().map(c => c.name);
  const row = { user_id: u.id, name: 'GitHub', url: 'https://mcp.example/x', enabled: 1, tools_json: JSON.stringify([{ name: 'list_issues', inputSchema: {} }, { name: 'merge_pull_request', inputSchema: {} }]), perms_json: JSON.stringify({ merge_pull_request: 'allow' }), created_at: 1 };
  const ks = Object.keys(row).filter(k => cols.includes(k));
  t.DB.raw.prepare(`INSERT INTO mcp_servers (${ks.join(',')}) VALUES (${ks.map(() => '?').join(',')})`).run(...ks.map(k => row[k]));
  const perms = async o => Object.fromEntries([...(await connTools(t.env, u.id, o)).map.values()].map(m => [m.name, m.perm]));
  assert.deepEqual(await perms({}), { list_issues: 'allow', merge_pull_request: 'allow' });
  assert.deepEqual(await perms({ strict: true }), { list_issues: 'allow', merge_pull_request: 'ask' });
});
