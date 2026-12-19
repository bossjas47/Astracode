// OpenDex: ตัวเฝ้าเว็บไม่เรียกโมเดล · การ์ดไม่ซ้ำ · สั่งจัดการการ์ดจึงเรียกโมเดล · งบต่อวัน · เปิดเฉพาะบัญชีที่อนุญาต
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, addModel, fakeModel, sha } from './helpers.mjs';
import { brief, checkSite, cronDex, parseReply, safeUrl } from '../src/dex.js';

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
  assert.equal(done.status, 'done'); assert.match(done.report, /drafted replacements/);
  assert.ok(t.DB.raw.prepare("SELECT cost FROM dex_items WHERE kind='task' ORDER BY id DESC").get().cost > 0, 'the run cost is on the task');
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

test('parseReply reads hand-offs and Lead plans', () => {
  const h = parseReply('The link is built in code.\n```dex\n{"cards":[],"handoff":{"to":"@Repo keeper","task":"Fix the footer template"}}\n```');
  assert.deepEqual(h.handoff, { to: 'Repo keeper', task: 'Fix the footer template' });
  const p = parseReply('Here is the plan.\n```dex\n{"title":"Portfolio","plan":[{"task":"Find projects","to":"Researcher","est":6},{"task":"","to":"x"},{"task":"Build it","to":"Repo keeper","est":"14"}]}\n```');
  assert.equal(p.title, 'Portfolio'); assert.deepEqual(p.plan.map(s => [s.to, s.est]), [['Researcher', 6], ['Repo keeper', 14]]);
});

test('Dexes hand work to each other, Lead plans wait for Start, jobs stop at their cap and hand-offs are limited', async tt => {
  let next = () => 'ok\n```dex\n[]\n```';
  const { t, u, seen } = await setup(tt, () => next());
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const mk = async b => (await j('/api/dex', { method: 'POST', body: { goal: 'g', kind: 'apps', budget: 40, ...b } })).data.id;
  const site = await mk({ name: 'Site keeper', role: 'site' }), repo = await mk({ name: 'Repo keeper', role: 'repo' }), lead = await mk({ name: 'Lead', role: 'lead', budget: 60 });
  const msgs = id => t.DB.raw.prepare('SELECT * FROM dex_msgs WHERE dex_id=? ORDER BY id').all(id);

  // Site keeper ส่งต่อให้ Repo keeper: Repo keeper ทำต่อในคิวเดียวกัน และตอบในเธรดของ Site keeper
  const replies = ['The broken link comes from the footer template.\n```dex\n{"cards":[],"handoff":{"to":"Repo keeper","task":"Fix the footer link to /contact"}}\n```', 'Changed the footer template. Tests pass.\n```dex\n{"cards":[]}\n```'];
  next = () => replies.shift();
  const r = await j('/api/dex/' + site + '/run', { method: 'POST', body: { text: 'Why is the contact link broken?' } });
  assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(seen.length, 2);
  assert.match(seen[0].messages.at(-1).content, /Repo keeper \(reads and changes code\)/, 'the team roster is in the prompt');
  assert.match(seen[1].messages.at(-1).content, /Fix the footer link[\s\S]*footer template/, 'the receiver sees the task and the earlier result');
  const th = msgs(site);
  assert.deepEqual(th.map(m => [m.kind, m.who]), [['note', site], ['text', 0], ['report', site], ['handoff', site], ['report', repo]]);
  const g = (await j('/api/dex')).data;
  assert.equal(g.jobs[0].hops, 1); assert.equal(g.jobs[0].status, 'done');

  // @ชื่อ ในข้อความ = ส่งงานให้ตัวนั้นตรงๆ
  next = () => 'Done.\n```dex\n[]\n```';
  await j('/api/dex/' + site + '/run', { method: 'POST', body: { text: '@Repo keeper bump the version' } });
  assert.equal(t.DB.raw.prepare("SELECT dex_id FROM dex_items WHERE kind='task' ORDER BY id DESC").get().dex_id, repo);

  // Lead วางแผน: ยังไม่ทำจนกด Start · แต่ละขั้นเห็นผลของขั้นก่อน · จบแล้ว Lead สรุป
  next = () => 'Two steps.\n```dex\n{"title":"Portfolio","plan":[{"task":"Check the site pages","to":"Site keeper","est":5},{"task":"Build the section","to":"Repo keeper","est":9}]}\n```';
  const n0 = seen.length;
  await j('/api/dex/' + lead + '/run', { method: 'POST', body: { text: 'Launch the portfolio section' } });
  assert.match(seen.at(-1).messages.at(-1).content, /Do NOT do the work yourself/);
  let job = (await j('/api/dex')).data.jobs[0];
  assert.equal(job.status, 'planned'); assert.equal(job.est, 14); assert.equal(job.cap, 60);
  assert.deepEqual(job.steps.map(s => [s.dex_id, s.status]), [[site, 'planned'], [repo, 'planned']]);
  assert.equal(seen.length, n0 + 1, 'nothing runs before Start');
  const steps = ['Pages look fine.\n```dex\n[]\n```', 'Section built.\n```dex\n[]\n```', 'The team checked the pages and built the section.\n```dex\n[]\n```'];
  next = () => steps.shift();
  const s = await j('/api/dex/job/' + job.id, { method: 'POST', body: { action: 'start' } });
  assert.equal(s.status, 200, JSON.stringify(s.data));
  assert.match(seen.at(-2).messages.at(-1).content, /Results from earlier steps[\s\S]*Pages look fine/);
  job = (await j('/api/dex')).data.jobs[0];
  assert.equal(job.status, 'done'); assert.equal(job.steps.length, 3); assert.ok(job.steps.at(-1).summary);
  assert.match(msgs(lead).at(-1).body, /checked the pages and built/);

  // เพดานของ job: ถึงแล้วหยุดทั้งทีม รอผู้ใช้เพิ่มเพดาน
  next = () => 'Plan.\n```dex\n{"plan":[{"task":"A","to":"Site keeper"},{"task":"B","to":"Repo keeper"}]}\n```';
  await j('/api/dex/' + lead + '/run', { method: 'POST', body: { text: 'Another job' } });
  job = (await j('/api/dex')).data.jobs[0];
  next = () => 'Did A.\n```dex\n[]\n```';
  await j('/api/dex/job/' + job.id, { method: 'POST', body: { action: 'start', cap: 1 } });
  t.DB.raw.prepare('UPDATE dex_items SET cost=5 WHERE job_id=? AND dex_id=?').run(job.id, site);
  t.DB.raw.prepare("UPDATE dex_jobs SET status='running' WHERE id=?").run(job.id);
  t.DB.raw.prepare("UPDATE dex_items SET status='queued' WHERE job_id=? AND dex_id=?").run(job.id, repo);
  const before = seen.length; await (await import('../src/dex.js')).drain(t.env, u.id);
  job = (await j('/api/dex')).data.jobs[0];
  assert.equal(job.status, 'stopped'); assert.equal(job.note, 'cap'); assert.equal(seen.length, before, 'no model call after the cap');
  assert.ok((await j('/api/dex')).data.dexes.find(d => d.id === lead).status === 'Waiting for you');

  // ส่งต่อกันได้ไม่เกิน 6 ทอดต่อ job
  t.DB.raw.prepare("UPDATE dex_jobs SET hops=6, status='running' WHERE id=?").run(job.id);
  t.DB.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,text,status,job_id,thread,created_at) VALUES (?,?,'task','x','x','queued',?,?,?)").run(site, u.id, job.id, site, Date.now());
  t.DB.raw.prepare('UPDATE dex_items SET cost=0 WHERE job_id=?').run(job.id);
  next = () => 'Pass it on.\n```dex\n{"handoff":{"to":"Repo keeper","task":"y"}}\n```';
  await (await import('../src/dex.js')).drain(t.env, u.id);
  assert.match(msgs(site).at(-1).body, /already passed between Dexes 6 times/);
});

test('a Dex asks to use a computer, runs only after approval, and the result comes back to its thread (cloud and desktop app)', async tt => {
  let next = () => 'ok\n```dex\n[]\n```';
  const { t, u, seen } = await setup(tt, () => next());
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  t.DB.raw.prepare('UPDATE users SET cloud_until=? WHERE id=?').run(Date.now() + 864e5, u.id);
  const starts = []; t.env.AGENTBOX = { idFromName: n => n, get: () => ({ fetch: async (url, init) => { starts.push(JSON.parse(init.body)); return new Response('{}'); } }) };
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const pid = t.DB.raw.prepare("INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,'shop',?,?) RETURNING id").get(u.id, Date.now(), Date.now()).id;
  const other = await t.user(), theirs = t.DB.raw.prepare("INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,'x',?,?) RETURNING id").get(other.id, Date.now(), Date.now()).id;
  const repo = (await j('/api/dex', { method: 'POST', body: { name: 'Repo keeper', role: 'repo', goal: 'g', kind: 'apps', budget: 40 } })).data.id;
  assert.equal((await j('/api/dex/' + repo, { method: 'PUT', body: { computer: { place: 'cloud', project_id: theirs } } })).status, 404, 'another user\'s project');
  assert.equal((await j('/api/dex/' + repo, { method: 'PUT', body: { computer: { place: 'cloud', project_id: pid } } })).status, 200);

  // Dex ขอใช้เครื่อง → การ์ดรออนุมัติ · ยังไม่เปิดเครื่อง
  next = () => 'The fix needs a test run.\n```dex\n{"cards":[],"computer":{"task":"Fix the footer link in footer.html and run the tests"}}\n```';
  await j('/api/dex/' + repo + '/run', { method: 'POST', body: { text: 'fix the footer' } });
  assert.match(seen.at(-1).messages.at(-1).content, /Kyber Cloud machine that holds the user's project "shop"/);
  let g = (await j('/api/dex')).data, ap = g.approvals.find(a => a.run_id);
  assert.ok(ap, 'approval card'); assert.equal(ap.tool, 'Kyber Cloud'); assert.equal(ap.args.project, 'shop'); assert.equal(starts.length, 0);
  // ขอซ้ำระหว่างรอ = ไม่เพิ่ม
  await j('/api/dex/' + repo + '/run', { method: 'POST', body: { text: 'again' } });
  assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM dex_runs').get().n, 1);

  assert.equal((await j('/api/dex/item/' + ap.id, { method: 'POST', body: { action: 'approve' } })).data.status, 'running');
  assert.equal(starts.length, 1); assert.match(starts[0].run.prompt, /Fix the footer link/);
  const run = t.DB.raw.prepare('SELECT * FROM dex_runs').get(); assert.equal(run.status, 'running');
  t.DB.raw.prepare("UPDATE cloud_jobs SET status='done', final='Fixed the link. 12 tests pass.', changed=? WHERE id=?").run(JSON.stringify([{ path: 'footer.html' }]), run.cloud_job);
  const th = (await j('/api/dex/thread/' + repo)).data;
  const rep = th.msgs.at(-1); assert.equal(rep.kind, 'report'); assert.match(rep.body, /Finished on Kyber Cloud · 1 file changed\. Fixed the link/);
  assert.deepEqual(th.runs.find(r => r.id === run.id).changed, ['footer.html']);
  assert.ok(th.msgs.some(m => m.kind === 'computer'));

  // แอปเดสก์ท็อป: รับเฉพาะงานที่อนุมัติแล้ว · key อื่นใช้ไม่ได้ · ผู้ใช้กดหยุดได้
  assert.equal((await j('/api/dex/' + repo, { method: 'PUT', body: { computer: { place: 'desktop' } } })).status, 200);
  next = () => 'Needs a local build.\n```dex\n{"computer":{"task":"Run npm test in the project"}}\n```';
  await j('/api/dex/' + repo + '/run', { method: 'POST', body: { text: 'run the tests on my machine' } });
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12), bad = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'Desktop Agent', await sha(key), key.slice(0, 14), Date.now());
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'my script', await sha(bad), bad.slice(0, 14), Date.now());
  const v1 = (p, b, k = key) => t.json('/v1/dex/' + p, { method: 'POST', headers: { authorization: 'Bearer ' + k }, body: b });
  assert.equal((await v1('next', { ready: 1 }, bad)).status, 403);
  assert.equal((await v1('next', { ready: 1, folder: 'shop' })).data.run, null, 'nothing before approval');
  g = (await j('/api/dex')).data; ap = g.approvals.find(a => a.run_id);
  assert.equal(ap.tool, 'My computer');
  assert.equal((await j('/api/dex/item/' + ap.id, { method: 'POST', body: { action: 'approve' } })).data.status, 'queued');
  const got = (await v1('next', { ready: 1, folder: 'shop' })).data.run; assert.match(got.task, /npm test/); assert.equal(got.dex, 'Repo keeper');
  assert.equal((await v1('next', { ready: 1 })).data.run, null, 'claimed once');
  assert.equal((await v1('next', { running: got.id })).data.stop, false);
  const c = (await j('/api/dex/computer')).data; assert.equal(c.desktop.online, true); assert.equal(c.desktop.folder, 'shop'); assert.equal(c.runs[0].status, 'running');
  await j('/api/dex/run/' + got.id, { method: 'POST', body: {} });
  assert.equal((await v1('next', { running: got.id })).data.stop, true);
  await v1('done', { id: got.id, stopped: true, final: 'stopped' });
  assert.equal(t.DB.raw.prepare('SELECT status FROM dex_runs WHERE id=?').get(got.id).status, 'stopped');
  assert.match(t.DB.raw.prepare("SELECT body FROM dex_msgs WHERE kind='report' ORDER BY id DESC").get().body, /^Stopped by you|Stopped on My computer/);
});

test('computer run reports use the Summary line or the first paragraph, and drop leading search dots', () => {
  assert.equal(brief('Ran checks.\n\n- **git** failed in /work\n\nSummary: Added a 3-question FAQ to index.html. Checks pass.'), 'Added a 3-question FAQ to index.html. Checks pass.');
  assert.equal(brief('Fixed the link.\n\n- detail one\n- detail two'), 'Fixed the link.');
  const long = brief('word '.repeat(200)); assert.ok(long.length <= 321 && long.endsWith('…') && !/wor…$/.test(long));
  assert.equal(parseReply('... ... Research done.\n```dex\n{"cards":[]}\n```').summary, 'Research done.');
});

test('a hand-off from a scheduled run starts the receiver right away instead of waiting for the hourly cron', async tt => {
  const replies = ['Found the cause.\n```dex\n{"cards":[],"handoff":{"to":"Repo keeper","task":"Fix the footer link"}}\n```', 'Fixed.\n```dex\n{"cards":[]}\n```'];
  const { t, u } = await setup(tt, () => replies.shift() || 'ok\n```dex\n[]\n```');
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const res = (await j('/api/dex', { method: 'POST', body: { name: 'Researcher', role: 'research', goal: 'g', kind: 'apps', budget: 40 } })).data.id;
  const repo = (await j('/api/dex', { method: 'POST', body: { name: 'Repo keeper', role: 'repo', goal: 'g', kind: 'apps', budget: 40 } })).data.id;
  t.DB.raw.prepare('UPDATE dexes SET last_run=NULL WHERE id=?').run(res); t.DB.raw.prepare('UPDATE dexes SET last_run=? WHERE id=?').run(Date.now(), repo);
  await cronDex(t.env);
  const task = t.DB.raw.prepare("SELECT status, report FROM dex_items WHERE kind='task' AND dex_id=?").get(repo);
  assert.equal(task.status, 'done'); assert.match(task.report, /Fixed/);
});

test('a team job waits for a step\'s computer run, then the Lead sums up with the real result', async tt => {
  let next = () => 'ok\n```dex\n[]\n```';
  const { t, u, seen } = await setup(tt, () => next());
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  t.DB.raw.prepare('UPDATE users SET cloud_until=? WHERE id=?').run(Date.now() + 864e5, u.id);
  t.env.AGENTBOX = { idFromName: n => n, get: () => ({ fetch: async () => new Response('{}') }) };
  const last = () => String(seen.at(-1)?.messages?.at(-1)?.content || '');
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const pid = t.DB.raw.prepare("INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,'shop',?,?) RETURNING id").get(u.id, Date.now(), Date.now()).id;
  const mk = async b => (await j('/api/dex', { method: 'POST', body: { goal: 'g', kind: 'apps', budget: 40, ...b } })).data.id;
  const repo = await mk({ name: 'Repo keeper', role: 'repo' }), lead = await mk({ name: 'Lead', role: 'lead', budget: 60 });
  await j('/api/dex/' + repo, { method: 'PUT', body: { computer: { place: 'cloud', project_id: pid } } });
  next = () => 'One step.\n```dex\n{"title":"FAQ","plan":[{"task":"Build faq.html","to":"Repo keeper","est":9}]}\n```';
  await j('/api/dex/' + lead + '/run', { method: 'POST', body: { text: 'Add an FAQ page' } });
  const replies = ['I need the project.\n```dex\n{"computer":{"task":"Create faq.html"}}\n```', 'The FAQ page is built.\n```dex\n[]\n```'];
  next = () => replies.shift() || 'ok\n```dex\n[]\n```';
  let job = (await j('/api/dex')).data.jobs[0];
  await j('/api/dex/job/' + job.id, { method: 'POST', body: { action: 'start' } });
  job = (await j('/api/dex')).data.jobs[0];
  assert.equal(job.status, 'running', 'the job waits'); assert.deepEqual(job.steps.map(s => s.status), ['waiting'], 'no summary before the run');
  const ap = (await j('/api/dex')).data.approvals.find(a => a.run_id);
  await j('/api/dex/item/' + ap.id, { method: 'POST', body: { action: 'approve' } });
  const run = t.DB.raw.prepare('SELECT * FROM dex_runs').get(); assert.equal(run.task_id, job.steps[0].id);
  t.DB.raw.prepare("UPDATE cloud_jobs SET status='done', final='Made faq.html.\n\nSummary: Added the FAQ page and it loads.', changed=? WHERE id=?").run(JSON.stringify([{ path: 'faq.html' }]), run.cloud_job);
  job = (await j('/api/dex')).data.jobs[0];
  assert.equal(job.status, 'done'); assert.equal(job.steps[0].status, 'done');
  assert.match(last(), /Finished on Kyber Cloud \(1 file changed\)\. Added the FAQ page and it loads/, 'the Lead sees the run result');

  // ไม่อนุมัติ = ขั้นนั้นหยุด แล้ว job ไปต่อ (Lead สรุปว่าไม่ได้ทำ)
  next = () => 'One step.\n```dex\n{"title":"FAQ 2","plan":[{"task":"Build it again","to":"Repo keeper","est":9}]}\n```';
  await j('/api/dex/' + lead + '/run', { method: 'POST', body: { text: 'Again' } });
  replies.push('I need the project.\n```dex\n{"computer":{"task":"Create faq2.html"}}\n```'); next = () => replies.shift() || 'Not done.\n```dex\n[]\n```';
  job = (await j('/api/dex')).data.jobs.find(x => x.status === 'planned');
  await j('/api/dex/job/' + job.id, { method: 'POST', body: { action: 'start' } });
  const ap2 = (await j('/api/dex')).data.approvals.find(a => a.run_id);
  await j('/api/dex/item/' + ap2.id, { method: 'POST', body: { action: 'discard' } });
  job = (await j('/api/dex')).data.jobs.find(x => x.id === job.id);
  assert.equal(job.status, 'done'); assert.equal(job.steps[0].status, 'stopped'); assert.match(last(), /discarded the computer run/);
});
