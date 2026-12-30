// OpenDex: ตัวเฝ้าเว็บไม่เรียกโมเดล · การ์ดไม่ซ้ำ · สั่งจัดการการ์ดจึงเรียกโมเดล · งบต่อวัน · เปิดเฉพาะบัญชีที่อนุญาต
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, addModel, fakeModel, sha } from './helpers.mjs';
import { brief, checkSite, cronDex, ownFetch, parseReply, safeUrl } from '../src/dex.js';

const page = (links, status = 200) => ({ ok: status < 400, status, headers: new Map([['content-type', 'text/html']]), text: async () => `<title>Field</title><form></form>${links.map(l => `<a href="${l}">x</a>`).join('')}` });
const site = map => async u => { const s = map[u.pathname]; return s === undefined ? { ok: false, status: 404 } : typeof s === 'number' ? { ok: s < 400, status: s } : s; };

test('the site watcher only accepts public web addresses', () => {
  for (const bad of ['http://localhost/', 'https://10.0.0.1/', 'https://a.internal/', 'ftp://x.com/', 'https://x.com:8443/', 'https://user@x.com/', 'nope']) assert.equal(safeUrl(bad), null, bad);
  assert.equal(safeUrl('https://field.example/pricing#top').href, 'https://field.example/pricing');
});

test('checkSite reports status and the same-site links that are broken', async () => {
  const r = await checkSite('https://field.example/', site({ '/': page(['/docs', '/plans', 'https://other.example/x', '/ok']), '/ok': 200, '/plans': 500 }));
  assert.equal(r.ok, true); assert.equal(r.title, 'Field'); assert.equal(r.checked, 4, 'the start page and its three same-site links');
  assert.deepEqual(r.broken, [{ path: '/docs', status: 404, from: '/' }, { path: '/plans', status: 500, from: '/' }]);
  assert.equal((await checkSite('https://field.example/', site({ '/': 503 }))).ok, false);
});

test('parseReply reads the card block, approval markers and a clean summary', () => {
  const p = parseReply('Checked the inbox. **Two** things.\n\n[[approve:7|Gmail · send_email]]\n```dex\n[{"sev":"urgent","title":"Invoice overdue","evidence":"Due 3 days ago.","next":"Draft a reply"},{"title":""}]\n```');
  assert.equal(p.cards.length, 1); assert.deepEqual(p.approvals, [{ id: 7, label: 'Gmail · send_email' }]);
  assert.equal(p.summary, 'Checked the inbox. Two things.');
  assert.deepEqual(parseReply('no block').cards, []);
});

async function setup(tt, reply) {
  const seen = [], fm = await fakeModel((q, res, body) => {
    seen.push(body);
    const response = reply();
    if (typeof response === 'string') return fm.sse(res, response, { prompt_tokens: 1500, completion_tokens: 200 });
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.end('data: ' + JSON.stringify({ choices: [{ delta: response, finish_reason: 'tool_calls' }] }) + '\n\ndata: [DONE]\n\n');
  }); tt.after(() => fm.close());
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
  // งานเดี่ยวยังไม่เสร็จจนเครื่องทำเสร็จ: กระดานกับรายการข้างต้องไม่บอกว่าเสร็จตั้งแต่ตอนขอ
  const one = () => t.DB.raw.prepare("SELECT id, status, report FROM dex_items WHERE kind='task' AND title='fix the footer'").get(), side = async () => (await j('/api/work')).data.items.map(i => [i.k, i.st]);
  assert.equal(one().status, 'waiting'); assert.equal(ap.task_id, one().id); assert.deepEqual(await side(), [['q' + ap.id, 'ask']]);
  // ขอซ้ำระหว่างรอ = ไม่เพิ่ม
  await j('/api/dex/' + repo + '/run', { method: 'POST', body: { text: 'again' } });
  assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM dex_runs').get().n, 1);

  assert.equal((await j('/api/dex/item/' + ap.id, { method: 'POST', body: { action: 'approve' } })).data.status, 'running');
  assert.equal(starts.length, 1); assert.match(starts[0].run.prompt, /Fix the footer link/);
  const run = t.DB.raw.prepare('SELECT * FROM dex_runs').get(); assert.equal(run.status, 'running');
  const b0 = (await j('/api/dex/board')).data; assert.deepEqual(b0.runs.map(r => [r.task_id, r.status, r.title]), [[one().id, 'running', null]]); assert.ok((await side()).some(x => x[0] === 'd' + one().id && x[1] === 'run'), JSON.stringify(await side()));
  t.DB.raw.prepare("UPDATE cloud_jobs SET status='done', final='Fixed the link. 12 tests pass.', changed=? WHERE id=?").run(JSON.stringify([{ path: 'footer.html' }]), run.cloud_job);
  const th = (await j('/api/dex/thread/' + repo)).data;
  const rep = th.msgs.at(-1); assert.equal(rep.kind, 'report'); assert.match(rep.body, /Finished on Kyber Cloud · 1 file changed\. Fixed the link/);
  assert.deepEqual(th.runs.find(r => r.id === run.id).changed, ['footer.html']);
  assert.ok(th.msgs.some(m => m.kind === 'computer'));
  assert.equal(one().status, 'done'); assert.match(one().report, /^Finished on Kyber Cloud \(1 file changed\)\. Fixed the link/); assert.doesNotMatch(one().report, /needs a test run/, 'the text from before the approval is gone from the result'); assert.ok((await side()).some(x => x[0] === 'd' + one().id && x[1] === 'done'));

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
  const last = title => t.DB.raw.prepare("SELECT status FROM dex_items WHERE kind='task' AND title=? ORDER BY id DESC").get(title).status; assert.equal(last('run the tests on my machine'), 'stopped');
  // เครื่องทำไม่สำเร็จ = งานไม่สำเร็จ (กดลองใหม่ได้) · ไม่อนุมัติ = หยุด
  const again = async (text, action) => { await j('/api/dex/' + repo + '/run', { method: 'POST', body: { text } }); const c = (await j('/api/dex')).data.approvals.find(a => a.run_id); await j('/api/dex/item/' + c.id, { method: 'POST', body: { action } }); return c; };
  await again('build it', 'approve'); const g2 = (await v1('next', { ready: 1, folder: 'shop' })).data.run; await v1('done', { id: g2.id, ok: false, final: 'The build broke.' }); assert.equal(last('build it'), 'failed');
  await again('ship it', 'discard'); assert.equal(last('ship it'), 'stopped');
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
  t.DB.raw.prepare(`UPDATE dexes SET last_run=NULL, extra_json='{"scheduled":true}' WHERE id=?`).run(res); t.DB.raw.prepare('UPDATE dexes SET last_run=? WHERE id=?').run(Date.now(), repo);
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

// ---------- ขั้นใน job ที่ขออนุมัติแอป · แก้แผน · คิว Kyber Cloud · พรีวิว Kyber Site · ตัวเฝ้า GitHub ----------
const r2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, v instanceof Uint8Array ? v : new TextEncoder().encode(String(v))); }, get: async k => m.has(k) ? { body: m.get(k), text: async () => new TextDecoder().decode(m.get(k)) } : null, delete: async k => { for (const x of [].concat(k)) m.delete(x); } }; };

test('a job step that asks to approve an app action waits for the decision, then the team goes on', async tt => {
  let next = () => 'ok\n```dex\n[]\n```';
  const { t, u, seen } = await setup(tt, () => next());
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  t.DB.raw.prepare("INSERT INTO mcp_servers(user_id,name,url,tools_json,created_at) VALUES (?,'Gmail','https://mcp.example',?,1)").run(u.id, JSON.stringify([{ name: 'send_email', inputSchema: {} }]));
  const last = () => String(seen.at(-1)?.messages?.at(-1)?.content || ''), j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const mk = async b => (await j('/api/dex', { method: 'POST', body: { goal: 'g', kind: 'apps', budget: 40, ...b } })).data.id;
  const inbox = await mk({ name: 'Inbox keeper', role: 'inbox' }), lead = await mk({ name: 'Lead', role: 'lead', budget: 60 });
  const run = async title => {
    next = () => `Plan.\n\`\`\`dex\n{"title":"${title}","plan":[{"task":"Reply to the supplier","to":"Inbox keeper","est":3}]}\n\`\`\``;
    await j('/api/dex/' + lead + '/run', { method: 'POST', body: { text: title } });
    const job = (await j('/api/dex')).data.jobs.find(x => x.title === title);
    next = () => ({ content: 'Drafted the reply.', tool_calls: [{ index: 0, id: 'send', type: 'function', function: { name: 'mcp_1_send_email', arguments: '{}' } }] });
    await j('/api/dex/job/' + job.id, { method: 'POST', body: { action: 'start' } });
    next = () => 'Summary.\n```dex\n[]\n```';
    return [job.id, t.DB.raw.prepare('SELECT max(id) id FROM tool_approvals').get().id];
  };
  const [j1, a1] = await run('Supplier');
  let d = (await j('/api/dex')).data, job = d.jobs.find(x => x.id === j1);
  assert.deepEqual(job.steps.map(s => s.status), ['waiting'], 'the step waits for the approval'); assert.equal(job.status, 'running');
  assert.ok(d.approvals.some(a => a.approval_id === a1), 'the approval card is out');
  t.DB.raw.prepare("UPDATE tool_approvals SET status='done', result='sent' WHERE id=?").run(a1); // ผู้ใช้กดอนุมัติในแชต
  job = (await j('/api/dex')).data.jobs.find(x => x.id === j1);
  assert.equal(job.status, 'done'); assert.equal(job.steps.find(s => !s.summary).status, 'done');
  assert.match(last(), /Drafted the reply\..*Decided in chat: done/, 'the Lead sees the step and the decision');

  const [j2, a2] = await run('Supplier 2');
  const card = (await j('/api/dex')).data.approvals.find(a => a.approval_id === a2);
  await j('/api/dex/item/' + card.id, { method: 'POST', body: { action: 'discard' } });
  job = (await j('/api/dex')).data.jobs.find(x => x.id === j2);
  assert.equal(job.status, 'done'); assert.equal(job.steps.find(s => !s.summary).status, 'stopped'); assert.match(last(), /did not approve "Gmail · send_email"/);
});

test('a Lead plan can be edited before it starts: reorder, remove, add and reassign steps', async tt => {
  let next = () => 'ok\n```dex\n[]\n```';
  const { t, u } = await setup(tt, () => next());
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const mk = async b => (await j('/api/dex', { method: 'POST', body: { goal: 'g', kind: 'apps', budget: 40, ...b } })).data.id;
  const res = await mk({ name: 'Researcher', role: 'research' }), wri = await mk({ name: 'Writer', role: 'release' }), lead = await mk({ name: 'Lead', role: 'lead' });
  next = () => 'Plan.\n```dex\n{"title":"Launch","plan":[{"task":"Research","to":"Researcher","est":4},{"task":"Write","to":"Writer","est":6},{"task":"Check","to":"Researcher","est":2}]}\n```';
  await j('/api/dex/' + lead + '/run', { method: 'POST', body: { text: 'Launch post' } });
  let job = (await j('/api/dex')).data.jobs[0];
  const edit = steps => j('/api/dex/job/' + job.id, { method: 'POST', body: { action: 'edit', cap: 30, steps } });
  assert.equal((await edit([])).status, 400, 'a plan needs a step');
  assert.equal((await edit([{ dex_id: lead, task: 'x' }])).status, 400, 'the Lead does not take steps');
  assert.equal((await edit([{ dex_id: res, task: '' }])).status, 400);
  const r = await edit([{ dex_id: wri, task: 'Write first', est: 5 }, { dex_id: res, task: 'Fact check', est: 3 }, { dex_id: wri, task: 'Polish', est: 2 }]);
  assert.equal(r.status, 200);
  job = r.data.job;
  assert.deepEqual(job.steps.map(s => [s.dex_id, s.text, s.status]), [[wri, 'Write first', 'planned'], [res, 'Fact check', 'planned'], [wri, 'Polish', 'planned']]);
  assert.equal(job.cap, 30); assert.equal(job.est, 10);
  next = () => 'Done.\n```dex\n[]\n```';
  await j('/api/dex/job/' + job.id, { method: 'POST', body: { action: 'start' } });
  assert.equal((await edit([{ dex_id: res, task: 'x' }])).status, 409, 'a running plan cannot be edited');
  job = (await j('/api/dex')).data.jobs[0];
  assert.equal(job.status, 'done'); assert.deepEqual(job.steps.filter(s => !s.summary).map(s => s.status), ['done', 'done', 'done']);
});

test('a second cloud run waits for Kyber Cloud, then starts by itself; a site fix goes to a preview before it is published', async tt => {
  let next = () => 'ok\n```dex\n[]\n```';
  const { t, u } = await setup(tt, () => next());
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  t.DB.raw.prepare('UPDATE users SET cloud_until=? WHERE id=?').run(Date.now() + 864e5, u.id);
  const starts = []; t.env.AGENTBOX = { idFromName: n => n, get: () => ({ fetch: async (url, init) => { starts.push(JSON.parse(init.body)); return new Response('{}'); } }) };
  t.env.SLIPS = r2();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const pid = t.DB.raw.prepare("INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,'shop',?,?) RETURNING id").get(u.id, Date.now(), Date.now()).id;
  t.DB.raw.prepare("INSERT INTO project_files (project_id,path,content,updated_at) VALUES (?, 'index.html', '<html><head></head><body><a href=\"/faq\">FAQ</a></body></html>', 1)").run(pid);
  const site = (await j('/api/sites', { method: 'POST', body: { slug: 'shop-site', src: 'project', src_id: pid, title: 'Shop' } })).data.site;
  const { siteUrl } = await import('../src/billing.js'), url = siteUrl(t.env) + '/s/shop-site/';
  // Dex ที่ดูแล Kyber Site: ไม่ต้องตั้งเครื่อง ใช้โปรเจกต์ต้นทางบน Kyber Cloud ได้เลย
  const keeper = (await j('/api/dex', { method: 'POST', body: { name: 'Site keeper', role: 'site', goal: 'g', kind: 'url', watch: url, budget: 40 } })).data.id;
  next = () => 'Two fixes.\n```dex\n{"cards":[],"computer":{"task":"Fix the FAQ link"}}\n```';
  await j('/api/dex/' + keeper + '/run', { method: 'POST', body: { text: 'Fix the FAQ link' } });
  next = () => 'Also.\n```dex\n{"cards":[],"computer":{"task":"Compress the images"}}\n```';
  await j('/api/dex/' + keeper + '/run', { method: 'POST', body: { text: 'And the images' } });
  let aps = (await j('/api/dex')).data.approvals.filter(a => a.run_id);
  assert.equal(aps.length, 2, 'a Dex can have more than one run waiting');
  assert.equal((await j('/api/dex/item/' + aps[1].id, { method: 'POST', body: { action: 'approve' } })).data.status, 'running');
  assert.equal((await j('/api/dex/item/' + aps[0].id, { method: 'POST', body: { action: 'approve' } })).data.status, 'queued', 'Kyber Cloud is busy');
  assert.equal(starts.length, 1);
  const first = t.DB.raw.prepare("SELECT * FROM dex_runs WHERE status='running'").get(), second = t.DB.raw.prepare("SELECT * FROM dex_runs WHERE status='queued'").get();
  t.DB.raw.prepare("UPDATE cloud_jobs SET events=? WHERE id=?").run(JSON.stringify([{ type: 'tool', id: 'a', name: 'edit_file', args: { path: 'index.html' } }]), first.cloud_job);
  const runs = (await j('/api/dex/computer')).data.runs;
  assert.match(runs.find(r => r.id === first.id).progress, /Step 1 · edit_file index\.html/, 'a running cloud run shows its latest step');
  t.DB.raw.prepare("UPDATE project_files SET content='<html><head></head><body><a href=\"/faq.html\">FAQ</a></body></html>' WHERE project_id=?").run(pid);
  t.DB.raw.prepare("UPDATE cloud_jobs SET status='done', final='Summary: Fixed the link.', changed=? WHERE id=?").run(JSON.stringify([{ path: 'index.html' }]), first.cloud_job);
  await j('/api/dex');
  assert.equal(t.DB.raw.prepare('SELECT status FROM dex_runs WHERE id=?').get(second.id).status, 'running', 'the waiting run starts once the machine is free');
  assert.equal(starts.length, 2);

  // งานเสร็จและแก้ไฟล์ = พรีวิว + การ์ดขอเผยแพร่ · เว็บจริงยังไม่เปลี่ยน
  const pub = (await j('/api/dex')).data.approvals.find(a => a.publish);
  assert.ok(pub, 'a publish card is out'); assert.match(pub.preview, /\/s\/shop-site~[a-f0-9]{10}\/$/);
  const path = new URL(pub.preview).pathname, live = () => t.DB.raw.prepare('SELECT ver, live_ver FROM sites WHERE id=?').get(site.id);
  const pv = await t.call(path);
  assert.equal(pv.status, 200); const html = await pv.text(); assert.match(html, /faq\.html/); assert.match(html, /Preview · not live yet/);
  assert.match(html, new RegExp(path.replace(/[~.]/g, '\\$&') + 'faq\\.html'), 'absolute links stay inside the preview');
  assert.equal(live().ver, 1, 'the live site has not changed');
  assert.equal((await t.call(path.replace(/~[a-f0-9]+/, '~0000000000'))).status, 404, 'a wrong preview token shows nothing');
  assert.equal((await j('/api/dex/item/' + pub.id, { method: 'POST', body: { action: 'approve' } })).status, 200);
  assert.equal(live().ver, 2, 'publishing makes a new live version');
  assert.equal((await t.call(path)).status, 404, 'the preview is gone after publishing');
  assert.ok(!(await j('/api/dex')).data.approvals.some(a => a.publish));
});

test('a GitHub Dex watches a repo without calling the model', async tt => {
  const { t, u, seen } = await setup(tt, () => 'ok\n```dex\n[]\n```');
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  assert.equal((await j('/api/dex', { method: 'POST', body: { name: 'Repo', role: 'repo', goal: 'g', kind: 'github', watch: 'not a repo', budget: 5 } })).status, 400);
  const id = (await j('/api/dex', { method: 'POST', body: { name: 'Repo', role: 'repo', goal: 'g', kind: 'github', watch: 'https://github.com/acme/shop.git', budget: 5 } })).data.id;
  const dex = () => t.DB.raw.prepare('SELECT * FROM dexes WHERE id=?').get(id), cards = () => t.DB.raw.prepare("SELECT * FROM dex_items WHERE kind='card' AND dex_id=? ORDER BY id").all(id);
  assert.equal(dex().watch, 'acme/shop');
  assert.ok(cards().some(c => c.key === 'gh-token'), 'asks to connect GitHub first');
  t.env.SECRET_KEY = 's'; const { seal } = await import('../src/projects.js');
  t.DB.raw.prepare('UPDATE users SET gh_token=? WHERE id=?').run(await seal(t.env, 'ghp_test'), u.id);
  const now = new Date().toISOString(), old = new Date(Date.now() - 10 * 864e5).toISOString();
  const api = { '': { default_branch: 'main' }, '/commits/main/status': { sha: 'abc1234567890', statuses: [] }, '/pulls?state=open&per_page=50': [{ number: 4, title: 'Old PR', updated_at: old }],
    '/issues?state=open&sort=created&direction=desc&per_page=20': [{ number: 9, title: 'Crash on login', created_at: now, html_url: 'x' }], '/dependabot/alerts?state=open&per_page=100': null,
    '/releases/latest': null, '/commits/abc1234567890/check-runs?per_page=50': { check_runs: [{ name: 'test', conclusion: 'failure' }] } };
  const fetch = async u0 => { const p = String(u0).replace('https://api.github.com/repos/acme/shop', ''), v = api[p]; return v ? { ok: true, status: 200, text: async () => JSON.stringify(v) } : { ok: false, status: 403 }; };
  const { runDex } = await import('../src/dex.js'), row = () => t.DB.raw.prepare('SELECT * FROM users WHERE id=?').get(u.id);
  await runDex(t.env, dex(), row(), { fetch }); await runDex(t.env, dex(), row(), { fetch });
  const open = cards().filter(c => c.status === 'new');
  assert.deepEqual(open.map(c => c.key.split(':')[0]).sort(), ['gh-fail', 'gh-issues', 'gh-stale'], 'one card each, not repeated');
  assert.equal(open.find(c => c.key.startsWith('gh-fail')).sev, 'urgent');
  api['/commits/abc1234567890/check-runs?per_page=50'] = { check_runs: [{ name: 'test', conclusion: 'success' }] };
  await runDex(t.env, dex(), row(), { fetch });
  assert.equal(cards().find(c => c.key.startsWith('gh-fail')).status, 'done', 'the failing card closes when checks pass');
  assert.equal(seen.length, 0, 'no model calls');
});

test('a site watcher on Kyber’s own domain goes through the Worker, not the network (which returns 522)', async () => {
  const t = await makeEnv(); t.env.PUBLIC_URL = 'https://kyber.example';
  const f = ownFetch(t.env), r = await f('https://kyber.example/robots.txt', 5000);
  assert.equal(r.status, 200); assert.match(await r.text(), /User-agent/i);
  const s = await checkSite('https://kyber.example/robots.txt', f); assert.equal(s.ok, true);
});

test('a Designer makes the image itself on the server and the report shows it', async tt => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64').toString('base64'), seen = [];
  const fm = await fakeModel((q, res, body) => {
    if (q.url.endsWith('/images/generations')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ data: [{ b64_json: PNG }] })); }
    seen.push(body); fm.sse(res, 'Made the hero image.\n\n```image sq\nA pour-over coffee on a wooden counter, warm light\n```\n```dex\n{"cards":[]}\n```');
  }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k', IMGK: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  for (const [k, v] of Object.entries({ image_enabled: '1', image_base_url: fm.url, image_model: 'img-x', image_key_name: 'IMGK', image_cost: '0.5', opendex: 'all' })) t.DB.raw.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(k, v);
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const id = (await j('/api/dex', { method: 'POST', body: { name: 'Designer', role: 'design', goal: 'Make images', kind: 'apps', budget: 40, model: String(m.id) } })).data.id;
  assert.equal((await j('/api/dex/' + id + '/run', { method: 'POST', body: { text: 'Make a hero image for the coffee shop' } })).status, 200);
  assert.match(seen[0].messages.at(-1).content, /Making images is your job/);
  const rep = t.DB.raw.prepare("SELECT * FROM dex_msgs WHERE dex_id=? AND kind='report'").get(id), data = JSON.parse(rep.data);
  assert.match(data.image, /^\/api\/img\//); assert.doesNotMatch(rep.body, /```|pour-over/, 'the image prompt is not left in the report');
  assert.match(t.DB.raw.prepare("SELECT report FROM dex_items WHERE kind='task' AND dex_id=?").get(id).report, /Image: .*\/api\/img\//, 'later steps get the link');
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM usage WHERE src='image' AND user_id=?").get(u.id).n, 1);
});
