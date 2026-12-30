// แอปคอมตัวจริง (desktop/dexjobs.js accounts.js cliruns.js + โปรแกรมของค่ายแบบจำลอง) คุยกับเซิร์ฟเวอร์ตัวจริง (src/dexaccts.js) ตั้งแต่บอกบัญชีจนส่งผลกลับ
// สองฝั่งมีเทสต์ของตัวเองที่เล่นเป็นอีกฝั่ง ไฟล์นี้จับชื่อช่องและความหมายที่สองฝั่งเข้าใจไม่ตรงกัน
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';

const need = createRequire(import.meta.url), D = '../../desktop/';
const { computer, until } = need(D + 'test/fake/programs'), { createCliRuns } = need(D + 'cliruns'), { createDexJobs } = need(D + 'dexjobs');
const HOUR = 3600e3, PAGE = '<!DOCTYPE html><title>Shop</title><h1>Shop</h1>';

async function world(tc, { on = true } = {}) {
  const fm = await fakeModel((q, res) => fm.sse(res, 'Finished.\n```html file=index.html\n' + PAGE + '<p>text</p>'.repeat(200) + '\n```')), t = await makeEnv({ K: 'k' }), raw = t.DB.raw, r2 = new Map();
  t.env.SLIPS = { put: async (k, v) => { r2.set(k, new Uint8Array(await new Response(v).arrayBuffer())); }, get: async k => r2.has(k) ? { body: r2.get(k), arrayBuffer: async () => r2.get(k).buffer } : null, delete: async k => { for (const x of [k].flat()) r2.delete(x); }, list: async () => ({ objects: [] }) };
  const m = addModel(t.DB, { name: 'Astra', base_url: fm.url }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 }), u = await t.user();
  raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run(); raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 720 * HOUR, u.id);
  raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,1)').run(u.id, 'Desktop Agent (PC)', await sha('sk-desk1'), 'sk-desk');
  const auth = { authorization: 'Bearer sk-desk1' }, api = async (p, body, method = body ? 'POST' : 'GET') => { const r = await t.json('/api/dex' + p, { method, cookie: u.cookie, body }); return { status: r.status, ...r.data }; };
  // ฝั่งแอป
  const w = computer(tc, { claude: 'claude', codex: 'codex' }), root = path.join(w.d, 'shop'), agents = new Map(), said = []; for (const [f, s] of Object.entries({ 'a.txt': 'a\n', 'src/b.js': 'b\n' })) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); }
  const R = createCliRuns({ accounts: w.A, agents, tmp: () => w.d, report: e => w.errors.push(e), approve: async (a, q) => !q.danger && !q.outside }), wire = [];
  const jobs = createDexJobs({ agents, folder: () => on ? root : '', on: () => on, want: () => 0, ram: 16 * 2 ** 30, lanes: path.join(w.d, 'copies'), work: path.join(w.d, 'work'), version: '0.26.0', desk: 'pc1', retry: 5, run: async () => ({ code: 0, out: '' }), said: (j, ok, f, why) => said.push([ok, why]), report: e => w.errors.push(e), shot: async () => null,
    upload: async (id, name, buf) => { const r = await t.call(`/v1/dex/file?id=${id}&name=${encodeURIComponent(name)}`, { method: 'POST', headers: { ...auth, 'content-type': 'application/octet-stream' }, rawBody: buf }); const j = await r.json(); wire.push(['file', name, r.status]); return j; },
    api: async (p, b) => { const r = await t.json('/v1/dex/' + p, { method: 'POST', headers: auth, body: b }); wire.push([p, JSON.parse(JSON.stringify(b)), r.data]); return r.data; },
    accts: { run: R.run, any: () => w.A.any(), list: () => w.A.list(), programs: w.A.programs, ready: w.A.ready, check: id => w.A.check(id), claim: who => { w.who = who; w.A.claim(who); }, pc: 'My PC' }, runTask: async () => ({ ok: true, final: 'done by Kyber on the computer', changed: [] }) });
  await api(''); await api('/board'); await jobs.poll(); // รอบแรก: เซิร์ฟเวอร์ตอบว่ารู้จักบัญชี
  const poll = async (n = 1) => { for (let i = 0; i < n; i++) await jobs.poll(); }, idle = async () => { await until(() => jobs.size() === 0); await poll(); };
  return { t, u, raw, api, w, root, jobs, wire, said, fm, poll, idle, model: m, run: id => raw.prepare('SELECT * FROM dex_runs WHERE id=?').get(id), item: id => raw.prepare('SELECT * FROM dex_items WHERE id=?').get(id), cards: async () => (await api('')).approvals,
    dex: async (acct, o = {}) => { const r = await api('', { name: 'Coder', goal: 'Builds pages', role: 'custom', kind: 'apps', budget: 20, model: String(m.id), acct: { id: acct }, ...o }); assert.ok(r.id, JSON.stringify(r)); return r.id; }, type: async (id, text) => { const r = await api(`/${id}/run`, { text }); assert.equal(r.status, 'waiting', JSON.stringify(r)); return r.task_id; } };
}

test('accounts travel from the app to the page, and a job comes back as a real result', async tc => {
  const x = await world(tc, { on: false }), a = x.w.A.add('codex', 'งานหลัก'), b = x.w.A.add('claude', 'ส่วนตัว'); await x.w.A.check(a.id); await x.w.A.check(b.id); await x.poll(2);
  const l = await x.api('/accounts'); assert.deepEqual(l.list.map(v => [v.id, v.name, v.by, v.label, v.st, v.online, v.agreed, v.pc]).sort((p, q) => p[1].localeCompare(q[1])), [[b.id, 'Claude Code', 'Anthropic', 'ส่วนตัว', 'in', true, false, 'My PC'], [a.id, 'Codex', 'OpenAI', 'งานหลัก', 'in', true, false, 'My PC']]);
  assert.deepEqual([l.desktop.online, l.desktop.ok, l.desktop.machine, l.progs.filter(p => p.has).map(p => p.id).sort()], [true, true, false, ['claude', 'codex']]); assert.match(x.w.who, /^[0-9a-f]{12}$/, 'the app knows whose accounts these are');
  assert.equal((await x.api('', { name: 'No', goal: 'g', role: 'custom', kind: 'apps', budget: 20, acct: { id: a.id } })).need_agree, 'OpenAI'); await x.api('/accounts/agree', { by: 'OpenAI' });
  const id = await x.dex(a.id), task = await x.type(id, 'Write the report and draw a chart'); x.w.say({ acts: [['cat a', 'report.md', '# รายงาน\n\nเนื้อหา\n'], ['', 'index.html', PAGE], ['', 'data.bin', 'a\0b']], final: 'The report and the page are ready.\n\nSummary: One report and one page.' });
  await x.poll(); await x.idle(); const it = x.item(task); assert.deepEqual([it.status, JSON.parse(it.files).map(f => f.name).sort()], ['done', ['index.html', 'report.md']], x.w.errors.join()); assert.match(it.report, /The report and the page are ready\./); assert.match(it.report, /Files: files\.zip\./);
  const text = x.w.calls().find(c => c.text).text; assert.match(text, /You are "Coder"/); assert.match(text, /Your task now:\nWrite the report and draw a chart/); const run = (await x.api('/computer')).runs[0]; assert.deepEqual([run.status, run.acct.label, run.made.map(f => f.name)], ['done', 'งานหลัก', ['files.zip']]);
  const z = await x.t.call(run.made[0].url, { cookie: x.u.cookie }); assert.equal(new Uint8Array(await z.arrayBuffer())[0], 0x50); assert.equal(x.fm.hits.length, 0, 'no Kyber model'); assert.deepEqual(x.w.errors, []);
  // งานต่อในเธรดเดิม: ไฟล์ชุดก่อนเดินทางกลับไปที่โปรแกรม
  const two = await x.type(id, 'Make the heading blue'); x.w.say({ acts: [], final: 'Blue now.\n\nSummary: ok' }); await x.poll(); await x.idle(); const again = x.w.calls().filter(c => c.text).at(-1).text; assert.match(again, /Files that belong to this job[^\n]*index\.html/); assert.equal(x.item(two).status, 'done');
});

test('limit full in the middle: paused at once, the page offers the ways on, and the next account finds the half finished file', async tc => {
  const x = await world(tc, { on: false }), a = x.w.A.add('codex', 'One'), b = x.w.A.add('codex', 'Two'), c = x.w.A.add('claude', 'Three'); for (const v of [a, b, c]) await x.w.A.check(v.id); await x.poll(2); for (const by of ['OpenAI', 'Anthropic']) await x.api('/accounts/agree', { by });
  const id = await x.dex(a.id), task = await x.type(id, 'Write two parts'), at = Math.floor(Date.now() / 1e3) + 900; x.w.say({ acts: [['', 'part1.md', 'one']], failed: 'You’ve hit your usage limit. try again at 2:35 PM.', rate: { primary: { used_percent: 100, window_minutes: 300, resets_at: at } } });
  await x.poll(); await x.idle(); const [card] = await x.cards(), f = card.full; assert.deepEqual([card.title, f.until, f.known, f.k, f.started, f.others.map(o => [o.label, o.same, o.agreed, o.online]).sort(), f.kyber], ['The limit of One is full', at * 1e3, true, '5h', true, [['Three', false, true, true], ['Two', true, true, true]], 'Astra']); assert.equal(x.run(f.run).status, 'paused');
  assert.equal((await x.api('/accounts')).list.find(v => v.id === a.id).rest.until, at * 1e3); await x.poll(2); assert.equal(x.jobs.size(), 0, 'nothing goes on by itself');
  x.w.say({ acts: [['', 'part2.md', 'two']], final: 'Both parts are there.\n\nSummary: done' }); const g = await x.api(`/run/${f.run}/go`, { how: 'acct', acct: b.id }); assert.equal(g.ok, true); await x.poll(); await x.idle();
  assert.deepEqual([x.item(task).status, JSON.parse(x.item(task).files).map(v => [v.name, v.content])], ['done', [['part1.md', 'one'], ['part2.md', 'two']]]); assert.match(x.w.calls().filter(v => v.text).at(-1).text, /Go on with this job\. It was started before \(Codex\)/); assert.deepEqual(x.w.errors, []);
});

test('a job in the customer\'s folder: changed files land there, and a signed out account asks to sign in', async tc => {
  const x = await world(tc), a = x.w.A.add('claude', 'Work'); await x.w.A.check(a.id); await x.poll(2); await x.api('/accounts/agree', { by: 'Anthropic' }); const id = await x.dex(a.id, { computer: { place: 'desktop' } });
  x.w.say({ acts: [['Write', { file_path: 'a.txt', content: 'a2\n' }]], final: 'Changed.\n\nSummary: a.txt has a new line.' }); let task = await x.type(id, 'Change a.txt'); await x.poll(); await x.idle(); assert.equal(fs.readFileSync(path.join(x.root, 'a.txt'), 'utf8'), 'a2\n'); assert.equal(x.item(task).status, 'done'); assert.match(x.item(task).report, /1 file changed: a\.txt\./);
  x.w.say({ error: 'authentication_failed', final: 'Please run claude auth login', in: false }); task = await x.type(id, 'Change it again'); await x.poll(); await x.idle(); const [card] = await x.cards(); assert.equal(card.title, 'Work is signed out'); assert.equal(card.signin.st, 'out'); await x.w.A.check(a.id); await x.poll(2); assert.equal((await x.api('/accounts')).list[0].st, 'out');
  assert.match((await x.api(`/run/${card.signin.run}/go`, { how: 'again' })).error, /still signed out/); x.w.say({ final: 'Fine.\n\nSummary: ok', in: true }); await x.w.A.check(a.id); await x.poll(2); assert.equal((await x.api(`/run/${card.signin.run}/go`, { how: 'again' })).ok, true); await x.poll(); await x.idle(); assert.equal(x.item(task).status, 'done'); assert.deepEqual(x.w.errors, []);
});

test('Stop on the page stops the program on the computer; an older app never hears of accounts', async tc => {
  const x = await world(tc, { on: false }), a = x.w.A.add('claude', 'Work'); await x.w.A.check(a.id); await x.poll(2); await x.api('/accounts/agree', { by: 'Anthropic' }); const id = await x.dex(a.id), task = await x.type(id, 'Take long'); x.w.say({ hang: 1 }); await x.poll(); await until(() => x.jobs.size() === 1);
  const run = (await x.api('/board')).runs.find(r => r.task_id === task); assert.equal(run.status, 'running'); assert.equal((await x.api('/run/' + run.id, {})).ok, true); await x.poll(); await until(() => x.jobs.size() === 0); assert.equal(x.item(task).status, 'stopped');
  const old = await x.t.json('/v1/dex/next', { method: 'POST', headers: { authorization: 'Bearer sk-desk1' }, body: { ready: 1, folder: 'shop', version: '0.23.0' } }); assert.equal(old.data.run, null);
});
