// แอปคอมตัวจริง (desktop/dexjobs.js accounts.js cliruns.js กับโปรแกรมของค่ายแบบจำลอง) คุยกับเซิร์ฟเวอร์ตัวจริง (src/dexaccts.js) ตั้งแต่บอกบัญชีจนส่งผลกลับ
// สองฝั่งมีเทสต์ของตัวเองที่เล่นเป็นอีกฝั่ง ไฟล์นี้จับชื่อช่องและความหมายที่สองฝั่งเข้าใจไม่ตรงกัน
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';
const require = createRequire(import.meta.url), { computer, until } = require('../../desktop/test/fake/programs'), { createCliRuns } = require('../../desktop/cliruns'), { createDexJobs } = require('../../desktop/dexjobs');
const DAY = 864e5, read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;

async function world(t, { on = true, bins = { claude: 'claude', codex: 'codex' } } = {}) {
  // เซิร์ฟเวอร์
  const asked = [], fm = await fakeModel((q, res, body) => { asked.push(JSON.stringify(body)); fm.sse(res, 'The Kyber model finished it.'); }), s = await makeEnv({ K: 'k' }), raw = s.DB.raw, r2 = new Map();
  const m = addModel(s.DB, { name: 'Astra', base_url: fm.url }), plan = addPlan(s.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  s.env.SLIPS = { put: async (k, v) => { r2.set(k, v); }, get: async k => r2.has(k) ? { body: r2.get(k), arrayBuffer: async () => { const v = r2.get(k); return v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength); } } : null, delete: async k => { for (const x of [k].flat()) r2.delete(x); }, list: async () => ({ objects: [] }) };
  raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run(); const u = await s.user(); raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, balance=50 WHERE id=?').run(plan.id, Date.now() + 30 * DAY, u.id);
  raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,1)').run(u.id, 'Desktop Agent (PC)', await sha('sk-desk1'), 'sk-desk'); const auth = { authorization: 'Bearer sk-desk1' };
  const web = async (p, body, method = body ? 'POST' : 'GET') => { const r = await s.json('/api/dex' + p, { method, cookie: u.cookie, body }); return { status: r.status, ...r.data }; }; await web(''); await web('/board');
  // แอป
  const w = computer(t, bins), root = path.join(w.d, 'project'), agents = new Map(), sent = [], said = []; fs.mkdirSync(path.join(root, 'src'), { recursive: true }); fs.writeFileSync(path.join(root, 'a.txt'), 'a\n'); fs.writeFileSync(path.join(root, 'src', 'b.js'), 'b\n');
  const S = { on }, R = createCliRuns({ accounts: w.A, agents, tmp: () => w.d, report: e => w.errors.push(e), approve: async (a, q) => !q.danger && !q.outside }), kyber = [];
  const jobs = createDexJobs({ agents, folder: () => S.on ? root : '', on: () => S.on, want: () => 0, ram: 16 * 2 ** 30, lanes: path.join(w.d, 'copies'), work: path.join(w.d, 'work'), version: '0.27.0', desk: 'pc1', retry: 5, run: async () => ({ code: 0, out: '' }), said: (j, ok, f, why) => said.push([j.id, ok, why]), report: e => w.errors.push(e), shot: async () => null,
    upload: async (id, name, buf) => { const r = await s.json(`/v1/dex/file?id=${id}&name=${encodeURIComponent(name)}`, { method: 'POST', headers: { ...auth, 'content-type': 'application/octet-stream' }, rawBody: buf }); sent.push(['file', { id, name, status: r.status }]); return r.data; },
    api: async (p, b) => { const r = await s.json('/v1/dex/' + p, { method: 'POST', headers: auth, body: JSON.parse(JSON.stringify(b)) }); sent.push([p, b, r.data]); return r.data; },
    accts: { run: R.run, any: () => w.A.any(), list: () => w.A.list(), programs: w.A.programs, ready: w.A.ready, check: id => w.A.check(id), claim: who => { w.who = who; w.A.claim(who); }, pc: 'My PC' },
    runTask: async (o, lane) => { kyber.push(o); const a = { messages: [{ role: 'assistant', content: 'Kyber did it.\n\nSummary: done' }], ws: { stopAll() {}, changed: () => ['a.txt'], hist: [], step: 1 }, ac: null }; agents.set(o.sid, a); } });
  const item = id => raw.prepare('SELECT * FROM dex_items WHERE id=?').get(id), run = id => raw.prepare('SELECT * FROM dex_runs WHERE id=?').get(id), last = () => raw.prepare('SELECT * FROM dex_runs ORDER BY id DESC LIMIT 1').get(), poll = () => jobs.poll();
  const idle = async (f, n = 200) => { for (let i = 0; i < n; i++) { if (await f()) return; await poll(); await new Promise(ok => setTimeout(ok, 25)); } throw new Error('waited too long: ' + f); };
  const type = async (id, text) => { const r = await web(`/${id}/run`, { text }); assert.equal(r.status, 'waiting', JSON.stringify(r)); return r.task_id; }, dex = async (b = {}) => { const r = await web('', { name: 'Coder', goal: 'Builds pages', role: 'custom', kind: 'apps', budget: 20, model: String(m.id), ...b }); assert.ok(r.id, JSON.stringify(r)); return r.id; };
  const link = async (...by) => { await poll(); await poll(); for (const x of by) assert.equal((await web('/accounts/agree', { by: x })).ok, true); }, cards = async () => (await web('')).approvals, thread = async id => (await web('/thread/' + id));
  return { s, raw, r2, u, web, w, S, root, agents, sent, said, jobs, kyber, asked, item, run, last, poll, idle, type, dex, link, cards, thread, m };
}

test('files job: from the order on the web to files and pictures in the thread', async t => {
  const x = await world(t, { on: false }), a = x.w.A.add('claude', 'Work'); await x.w.A.check(a.id); await x.link('Anthropic'); const L = (await x.web('/accounts')); assert.deepEqual([L.list.map(v => [v.id, v.label, v.st, v.online, v.pc, v.agreed]), L.desktop.machine, L.progs.find(p => p.id === 'claude').has], [[[a.id, 'Work', 'in', true, 'My PC', true]], false, true]);
  const id = await x.dex({ acct: { id: a.id } }); x.w.say({ acts: [['Write', { file_path: 'index.html', content: '<!DOCTYPE html><title>ร้าน</title>' }], ['Write', { file_path: path.join('img', 'note.md'), content: '# hi' }]], final: 'The page is built.\n\nSummary: A shop page.' });
  const task = await x.type(id, 'Build a shop page'); await x.idle(() => x.item(task).status === 'done'); const i = x.item(task); assert.deepEqual(JSON.parse(i.files).map(f => f.name), ['img/note.md', 'index.html']); assert.equal(i.cost || 0, 0); assert.match(i.report, /The page is built\./); assert.equal(x.asked.length, 0, 'no Kyber model'); const c = x.w.calls().find(k => k.text); assert.match(c.text, /You are "Coder"[\s\S]*Build a shop page[\s\S]*Summary:/); assert.deepEqual(x.w.errors, []); assert.deepEqual(x.said, [[x.last().id, true, '']]); assert.equal(x.w.who.length, 12);
});

test('limit in the middle, then another account of the same company by hand: the files made so far go on', async t => {
  const x = await world(t, { on: false }), a = x.w.A.add('claude', 'One'), b = x.w.A.add('claude', 'Two'); await x.w.A.check(a.id); await x.w.A.check(b.id); await x.link('Anthropic'); const id = await x.dex({ acct: { id: a.id } });
  x.w.say({ acts: [['Write', { file_path: 'part1.md', content: 'one' }]], error: 'rate_limit', final: 'You have hit your limit', limit: { resets_at: Math.floor(Date.now() / 1e3) + 3600, rate_limit_type: 'five_hour' } }); const task = await x.type(id, 'Write two parts'); await x.idle(() => x.last().status === 'paused');
  const [card] = await x.cards(); assert.deepEqual([card.full.k, card.full.known, card.full.acct.label, card.full.others.map(o => [o.label, o.same, o.online])], ['5h', true, 'One', [['Two', true, true]]]); assert.equal(x.item(task).status, 'waiting');
  x.w.say({ acts: [['Write', { file_path: 'part2.md', content: 'two' }]], final: 'Both parts are there.\n\nSummary: Two parts.' }); const g = await x.web(`/run/${card.full.run}/go`, { how: 'acct', acct: b.id }); assert.deepEqual([g.ok, g.status], [true, 'queued']); await x.idle(() => x.item(task).status === 'done'); assert.deepEqual(JSON.parse(x.item(task).files).map(f => [f.name, f.content]), [['part1.md', 'one'], ['part2.md', 'two']]);
  const text = x.w.calls().filter(k => k.text).at(-1).text; assert.match(text, /Go on with this job[\s\S]*The files made so far are already here/); assert.equal((await x.cards()).length, 0); assert.deepEqual(x.w.errors, []);
});

test('limit in a files job, then a Kyber model: the server goes on', async t => {
  const x = await world(t, { on: false }), a = x.w.A.add('claude', 'One'); await x.w.A.check(a.id); await x.link('Anthropic'); const id = await x.dex({ acct: { id: a.id } });
  x.w.say({ acts: [['Write', { file_path: 'part1.md', content: 'UNIQUE-HALF-TEXT' }]], error: 'rate_limit', final: 'full' }); const task = await x.type(id, 'Write two parts'); await x.idle(() => x.last().status === 'paused'); const [card] = await x.cards(); assert.equal(card.full.known, false);
  assert.equal((await x.web(`/run/${card.full.run}/go`, { how: 'kyber' })).ok, true); await x.idle(() => x.item(task).status === 'done'); assert.equal(x.asked.length, 1); assert.match(x.asked[0], /UNIQUE-HALF-TEXT/, 'the half file'); assert.match(x.asked[0], /The files made so far are below/); assert.ok(x.item(task).cost > 0);
});

test('job in the folder: own copy, changes come back; limit then Kyber model in the same folder', async t => {
  const x = await world(t), a = x.w.A.add('claude', 'Work'); await x.w.A.check(a.id); await x.link('Anthropic'); const id = await x.dex({ acct: { id: a.id }, computer: { place: 'desktop' } });
  x.w.say({ acts: [['Write', { file_path: 'a.txt', content: 'a2\n' }], ['Bash', { command: 'node gen.js', makes: 'gen.txt' }, 1]], final: 'Changed.\n\nSummary: Two files.' }); const task = await x.type(id, 'Change a'); await x.idle(() => x.item(task).status === 'done'); assert.match(x.item(task).report, /2 files changed: (a\.txt, gen\.txt|gen\.txt, a\.txt)\./); assert.deepEqual([read(path.join(x.root, 'a.txt')), read(path.join(x.root, 'gen.txt'))], ['a2\n', 'made by a command\n']);
  x.w.say({ acts: [['Write', { file_path: path.join('src', 'new.js'), content: 'n\n' }]], error: 'rate_limit', final: 'full', limit: { resets_at: Math.floor(Date.now() / 1e3) + 600, rate_limit_type: 'five_hour' } }); const t2 = await x.type(id, 'Add new.js'); await x.idle(() => x.last().status === 'paused'); const p = x.last(); assert.equal(read(path.join(x.root, '.kyber', 'dex-' + p.id, 'src', 'new.js')), 'n\n');
  assert.equal((await x.web(`/run/${p.id}/go`, { how: 'kyber' })).ok, true); await x.idle(() => x.item(t2).status === 'done'); assert.equal(x.kyber.length, 1); assert.match(x.kyber[0].text, new RegExp(`Add new\\.js[\\s\\S]*\\.kyber/dex-${p.id}/`)); assert.equal(x.last().acct, null); assert.deepEqual(x.w.errors, []);
});

test('signed out, then signed in again; stop from the web; an account removed in the app', async t => {
  const x = await world(t, { on: false }), a = x.w.A.add('claude', 'Work'); await x.w.A.check(a.id); await x.link('Anthropic'); const id = await x.dex({ acct: { id: a.id } });
  x.w.say({ error: 'authentication_failed', final: 'Please run claude auth login', in: false }); const task = await x.type(id, 'Write'); await x.idle(() => x.last().status === 'paused'); let [card] = await x.cards(); assert.equal(card.signin.acct.label, 'Work'); let g = await x.web(`/run/${card.signin.run}/go`, { how: 'again' }); assert.deepEqual([g.status, g.error], [409, 'Work is still signed out. Sign in on your computer first.']);
  x.w.say({ final: 'Fine.\n\nSummary: Fine.' }); for (let i = 0; i < 40 && x.w.A.list()[0].st !== 'in'; i++) { await x.w.A.check(a.id); await new Promise(ok => setTimeout(ok, 50)); } assert.equal(x.w.A.list()[0].st, 'in'); x.raw.prepare("UPDATE ai_accounts SET state=json_set(state,'$.mark',json_extract(state,'$.mark')-30000) WHERE json_extract(state,'$.mark')>0").run(); await x.poll(); await x.poll(); g = await x.web(`/run/${card.signin.run}/go`, { how: 'again' }); assert.equal(g.ok, true, JSON.stringify(g)); await x.idle(() => x.item(task).status === 'done');
  x.w.say({ hang: 1 }); const t2 = await x.type(id, 'Long one'); await x.idle(() => x.last().progress); const r = x.last(); assert.equal((await x.web('/item/' + t2, { action: 'stop' })).stopped, true); await x.idle(() => x.jobs.size() === 0); assert.deepEqual([x.item(t2).status, x.run(r.id).status], ['stopped', 'stopped']);
  await x.w.A.remove(a.id); await x.poll(); const v = (await x.web('')).dexes.find(d => d.id === id).acct; assert.deepEqual([v.gone, v.st, v.label], [true, 'missing', 'Work']); x.w.say({}); const t3 = await x.type(id, 'After'); [card] = await x.cards(); assert.equal(card.signin.st, 'gone'); assert.equal(x.item(t3).status, 'waiting'); assert.deepEqual(x.w.errors.map(e => e.message), []);
});

test('try again before the time: the app looks at the real limit first', async t => {
  const x = await world(t, { on: false }), a = x.w.A.add('claude', 'Work'), c = x.w.A.add('codex', 'Side'); await x.w.A.check(a.id); await x.w.A.check(c.id); await x.link('Anthropic', 'OpenAI');
  for (const [acct, stop] of [[a, { error: 'rate_limit', final: 'full' }], [c, { failed: 'You’ve hit your usage limit.' }]]) {
    const id = await x.dex({ name: acct.label, acct: { id: acct.id } }); x.w.say(stop); const task = await x.type(id, 'Write'); await x.idle(() => x.last().status === 'paused' && x.last().task_id === task); const p = x.last(); x.w.say({ usage: [], final: 'Fine now.\n\nSummary: Fine.' }); const g = await x.web(`/run/${p.id}/go`, { how: 'again' }); assert.equal(g.ok, true, JSON.stringify(g)); const ok = await x.idle(() => x.item(task).status === 'done', 60).then(() => true, () => false); assert.ok(ok, `${acct.label}: run ${x.last().status}, ready in the app: ${x.w.A.ready().includes(acct.id)}`);
  }
});

test('pictures and documents travel apart and keep their folders', async t => {
  const x = await world(t, { on: false }), a = x.w.A.add('codex', 'Side'); await x.w.A.check(a.id); await x.link('OpenAI'); const id = await x.dex({ acct: { id: a.id } }); const task = await x.type(id, 'Make files'); x.w.say({ acts: [['', 'report.md', '# รายงาน\n'], ['', 'a.bin', 'a\0b']], final: 'Written.\n\nSummary: Files.' }); await x.idle(() => x.item(task).status === 'done');
  assert.deepEqual((await x.thread(id)).msgs.at(-1).data.made.map(f => f.name), ['files.zip']); assert.equal(x.sent.filter(s => s[0] === 'file').every(s => s[1].status === 200), true); assert.deepEqual(x.w.errors, []);
});

test('the next job gets the files of the last one, with names the program can open', async t => {
  const x = await world(t, { on: false }), a = x.w.A.add('claude', 'Work'); await x.w.A.check(a.id); await x.link('Anthropic'); const id = await x.dex({ acct: { id: a.id } });
  x.w.say({ acts: [['Write', { file_path: 'index.html', content: '<h1>One</h1>' }]], final: 'Built.\n\nSummary: One page.' }); const t1 = await x.type(id, 'Build a page'); await x.idle(() => x.item(t1).status === 'done');
  x.w.say({ acts: [['Write', { file_path: 'index.html', content: '<h1>Two</h1>' }]], final: 'Changed.\n\nSummary: Two.' }); const t2 = await x.type(id, 'Change the heading to Two'); await x.idle(() => x.item(t2).status === 'done'); const text = x.w.calls().filter(k => k.text).at(-1).text; assert.match(text, /Files that belong to this job[^\n]*index\.html/); assert.equal(JSON.parse(x.item(t2).files)[0].content, '<h1>Two</h1>'); assert.deepEqual(x.w.errors, []);
});

test('two computers: the job goes on at the other one when the customer picks an account there', async t => {
  const x = await world(t, { on: false }), a = x.w.A.add('claude', 'One'); await x.w.A.check(a.id); await x.link('Anthropic', 'OpenAI'); const auth = { authorization: 'Bearer sk-desk1' }, two = b => x.s.json('/v1/dex/next', { method: 'POST', headers: auth, body: { jobs: [], free: 1, slots: 2, desk: 'pc2', folder: '', version: '0.27.0', acctv: 1, machine: false, pc: 'LAPTOP', acct_ids: ['c0dec0dec0de'], accts: [{ id: 'c0dec0dec0de', prog: 'codex', name: 'Codex', by: 'OpenAI', label: 'Lap', st: 'in', lim: [], at: Date.now(), tells: true, rest: null }], progs: [{ id: 'codex', has: true }], ...b } }).then(r => r.data);
  await two({ free: 0 }); const id = await x.dex({ acct: { id: a.id, full: 'other' } }); x.w.say({ acts: [['Write', { file_path: 'part1.md', content: 'one' }]], error: 'rate_limit', final: 'full', limit: { resets_at: Math.floor(Date.now() / 1e3) + 3600, rate_limit_type: 'five_hour' } }); await x.type(id, 'Write two parts'); await x.idle(() => x.last().from_run); assert.equal(x.last().acct, 'c0dec0dec0de', 'another company, by the setting');
  await x.poll(); assert.equal(x.last().status, 'queued', 'the first computer does not take it'); const r = await two({}); assert.equal(r.runs.length, 1); assert.match(r.runs[0].prompt, /The files made so far are among the files of this job\./); assert.deepEqual(r.runs[0].inp, [{ name: 'part1.md', content: 'one' }]);
});

test('a full Codex: the time comes from its own record, the card has both kinds of other accounts, and nothing goes on by itself', async t => {
  const x = await world(t, { on: false }), a = x.w.A.add('codex', 'One'), b = x.w.A.add('codex', 'Two'), c = x.w.A.add('claude', 'Three'); for (const v of [a, b, c]) await x.w.A.check(v.id); await x.link('OpenAI', 'Anthropic'); const id = await x.dex({ acct: { id: a.id } }), at = Math.floor(Date.now() / 1e3) + 900;
  x.w.say({ acts: [['', 'part1.md', 'one']], failed: 'You’ve hit your usage limit. try again at 2:35 PM.', rate: { primary: { used_percent: 100, window_minutes: 300, resets_at: at } } }); await x.type(id, 'Write two parts'); await x.idle(() => x.last().status === 'paused'); const [card] = await x.cards(), f = card.full;
  assert.deepEqual([card.title, f.until, f.known, f.k, f.started, f.others.map(o => [o.label, o.same, o.agreed, o.online]).sort(), f.kyber], ['The limit of One is full', at * 1e3, true, '5h', true, [['Three', false, true, true], ['Two', true, true, true]], 'Astra']); assert.equal((await x.web('/accounts')).list.find(v => v.id === a.id).rest.until, at * 1e3);
  await x.poll(); await x.poll(); assert.equal(x.jobs.size(), 0); const old = await x.s.json('/v1/dex/next', { method: 'POST', headers: { authorization: 'Bearer sk-desk1' }, body: { ready: 1, folder: 'shop', version: '0.23.0' } }); assert.equal(old.data.run, null, 'an older app never hears of accounts'); assert.deepEqual(x.w.errors, []);
});
