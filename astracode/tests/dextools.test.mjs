// เครื่องมือทุกตัวใน OpenDex: งานปกติ งานตามเวลา งานทีม ผู้ช่วย และปุ่ม Test ใน Studio · โมเดลและเบราว์เซอร์จำลอง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel } from './helpers.mjs';
import { drain } from '../src/dex.js';
import { AUTO_KIT, dropAsides, filesIn, isAside, fitTools, KIT, MEM_KIT, READ_KIT, STOCK, tidyArgs, toolOff, TOOL_NAMES, toolsOf } from '../src/dextools.js';
import { devTools } from '../src/devtools.js';
import { makeLoader } from './box.mjs';

const PIC = Buffer.from('fake-jpeg').toString('base64'), OK = '```dex\n{"cards":[]}\n```', PAGE = (h1 = 'Cafe', extra = '') => `<!DOCTYPE html>\n<html>\n<head><title>Cafe</title></head>\n<body>\n<h1>${h1}</h1>\n${'<p>Fresh coffee every day.</p>\n'.repeat(60)}${extra}</body>\n</html>\n`;
const view = v => ({ view: v, url: 'https://shop-zz.dev/', status: 200, load: 900, errs: [], bad: [], pic: PIC, title: 'Zub Shop', lang: 'en', text: 'Welcome', tall: 800, h: 800, wide: v === 'pc' ? 1280 : 390, w: v === 'pc' ? 1280 : 390, n: 3, kb: 20 });
/** เบราว์เซอร์จำลอง: see_page ได้สองจอ · หน้าที่ทำเอง: ภาพ หรือ error ตาม errs(html) */
function browser(errs = () => []) {
  const b = { shots: 0, checks: 0, seen: 0, async script(code) { let r; if (code.includes('page.kyber.test')) { if (code.includes('screenshot')) { b.shots++; r = { pic: PIC }; } else { b.checks++; r = { errs: errs(code) }; } } else { b.seen++; r = [view('pc'), view('phone')]; } return new Response(JSON.stringify({ success: true, result: r }), { headers: { 'cf-browser-session-id': 's', 'x-browser-ms-used': '100' } }); }, async closeSession() {} }; return b;
}
const flat = c => typeof c === 'string' ? c : (c || []).map(p => p.text || '').join('\n'), last = b => flat(b.messages.at(-1).content), names = b => (b.tools || []).map(t => t.function.name), all = b => b.messages.map(m => flat(m.content)).join('\n'), pics = b => b.messages.flatMap(m => Array.isArray(m.content) ? m.content : []).filter(p => p.type === 'image_url');
const use = (name, args = {}) => ({ use: [].concat(name).map((n, i) => ({ index: i, id: 'c' + i + n, type: 'function', function: { name: n, arguments: JSON.stringify(args) } })) });
async function setup(tt, answer, { vision = 1, B = browser(), env = {}, uncen = false } = {}) {
  const seen = [], advised = []; let go = answer;
  const fm = await fakeModel((q, res, body) => {
    if (body.model === 'adv') { advised.push(body); return fm.sse(res, 'Use a transaction.'); }
    seen.push(body); const r = go(body, seen.length - 1); if (typeof r === 'string') return fm.sse(res, r);
    res.writeHead(200, { 'content-type': 'text/event-stream' }); const put = o => res.write('data: ' + JSON.stringify(o) + '\n\n');
    if (r.say) put({ choices: [{ delta: { content: r.say } }] }); put({ choices: [{ delta: { tool_calls: r.use } }] }); put({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }); res.end('data: [DONE]\n\n');
  }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k', SECRET_KEY: 'x'.repeat(32), BROWSER: B, ...env }), raw = t.DB.raw; await t.json('/api/version');
  const m = addModel(t.DB, { name: uncen ? 'Z Uncen' : 'M', base_url: fm.url }), adv = addModel(t.DB, { name: 'Astra', base_url: fm.url, api_model: 'adv' }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id, adv.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user();
  raw.prepare("UPDATE models SET tools='on', vision=? WHERE id=?").run(vision, m.id); raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 9 * 864e5, u.id);
  for (const [k, v] of [['opendex', 'all'], ['search_enabled', '1']]) raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, v);
  const j = (p, method = 'GET', body) => t.json('/api/dex' + p, { cookie: u.cookie, ...(method === 'GET' ? {} : { method, body }) }); await j('');
  const mk = async (o = {}, extra = null) => { const id = (await j('', 'POST', { name: 'Fin', goal: 'Build pages', kind: 'apps', role: 'design', model: String(m.id), budget: 40, ...o })).data.id; if (extra) raw.prepare('UPDATE dexes SET extra_json=? WHERE id=?').run(JSON.stringify(extra), id); return id; };
  const run = async (id, text, more = {}) => { const r = await j(`/${id}/run`, 'POST', { text, ...more }); assert.ok(r.status < 300, JSON.stringify(r.data)); await Promise.all(t.ctx.pending); await drain(t.env, u.id); return raw.prepare("SELECT * FROM dex_items WHERE kind='task' ORDER BY id DESC LIMIT 1").get(); };
  return { t, u, m, adv, raw, j, mk, run, seen, advised, B, set: f => { go = f; }, live: async id => (await j('/live/' + id)).data };
}
const kitOf = b => names(b).filter(n => KIT.includes(n));

test('what a Dex may use: old settings gain the reading tools without a rewrite, a saved choice is final, and a job is offered only what fits', () => {
  assert.deepEqual(toolsOf({ tools: ['web_search', 'web_fetch'] }), ['web_search', 'web_fetch', ...READ_KIT]); assert.deepEqual(toolsOf({ tools: ['web_search'] }), ['web_search']); assert.deepEqual(toolsOf({ tools: ['web_fetch'], toolset: 2 }), ['web_fetch']);
  for (const n of [...STOCK, ...READ_KIT]) assert.equal(toolOff('{}', n), false, n); for (const n of ['use_page', 'ask_advisor']) assert.equal(toolOff('{}', n), true, n);
  assert.equal(toolOff('{"tools":["search"],"toolset":2}', 'web_search'), false); assert.equal(toolOff('{"tools":["web_fetch"],"toolset":2}', 'see_page'), true); assert.equal(toolOff('{"tools":[]}', 'plan'), false);
  const fit = (d, x) => fitTools(TOOL_NAMES, { goal: '', ...d }, x);
  assert.deepEqual(fit({ role: 'inbox' }, { text: 'Summarise my unread mail' }), ['ask_advisor']); assert.deepEqual(fit({ role: 'research' }, { text: 'เทียบราคาร้านกาแฟสามร้าน' }), ['ask_advisor']);
  assert.deepEqual(fit({ role: 'repo' }, { text: 'Fix the login' }), ['check_package', 'find_fix', 'version_docs', 'check_security', 'ask_advisor']);
  assert.deepEqual(fit({ role: 'custom' }, { text: 'ทำหน้าเว็บร้านกาแฟ' }), ['see_page', 'use_page', 'ask_advisor']); assert.ok(fit({ role: 'design' }, { text: 'Like this', pictures: 1 }).includes('match_picture'));
  for (const [role, want] of [['lead', ['ask_advisor']], ['writer', ['ask_advisor']], ['translator', ['ask_advisor']], ['character', []]]) assert.deepEqual(fit({ role }, { text: 'Fix the code of the web page' }), want, role);
  // ความจำและแชตเก่า: เฉพาะงานที่ผู้ใช้สั่งเอง · อ่านของคนนอกมาแล้ว = ค้นแชตเก่าไม่ได้ · มาเองตามงาน: ลองกดหน้าที่ทำ ค้นหลายอย่าง ผู้ช่วย
  const free = (d, x) => fitTools([...MEM_KIT, ...AUTO_KIT, 'see_page'], { goal: '', ...d }, x);
  assert.deepEqual(free({ role: 'inbox' }, { text: 'Read my mail', own: true }), MEM_KIT); assert.deepEqual(free({ role: 'inbox' }, { text: 'Read my mail', own: true, out: true }), ['save_memory']); assert.deepEqual(free({ role: 'inbox' }, { text: 'Read my mail' }), []);
  assert.deepEqual(free({ role: 'design' }, { text: 'Make a shop page' }), ['see_page', 'try_page']); assert.deepEqual(free({ role: 'design' }, { text: 'Look at https://a.dev' }), ['see_page']); assert.deepEqual(fitTools([...AUTO_KIT, 'use_page'], { role: 'design' }, { text: 'Make a shop page' }), ['use_page']);
  for (const s of ['Compare five shops', 'เทียบราคาร้านกาแฟสามร้าน', 'หาราคาของแต่ละยี่ห้อ', 'top 10 laptops']) { assert.deepEqual(free({ role: 'custom' }, { text: s }), ['run_steps'], s); assert.deepEqual(free({ role: 'custom' }, { text: s, helpers: 2 }), ['run_steps', 'start_helper'], s); }
  for (const s of ['What time is it in Tokyo', 'สรุปอีเมลวันนี้', 'ส่งรายงานทุกวัน']) assert.deepEqual(free({ role: 'custom' }, { text: s, helpers: 2 }), [], s);
  assert.deepEqual(free({ role: 'lead' }, { text: 'Compare https://a.dev and https://b.dev', own: true, helpers: 4 }), ['see_page', ...MEM_KIT]); assert.deepEqual(free({ role: 'lead' }, { text: 'Make a shop page' }), []); assert.deepEqual(free({ role: 'writer' }, { text: 'Write each chapter', own: true }), ['search_chats']); assert.deepEqual(free({ role: 'character' }, { text: 'Hi', own: true }), []);
  assert.deepEqual([...filesIn('```html file=index.html\nA\n```\nthen\n```css file=./s.css\nB\n```\n```html\nC\n```\n```dex\n{}\n```')], [['index.html', 'C\n'], ['s.css', 'B\n']]);
  const form = devTools({ BROWSER: 1 }, ['use_page'])[0].function.parameters; assert.deepEqual(tidyArgs({ url: null, steps: [{ do: 'click', on: 'Buy', why: 'x' }], junk: 1 }, form), { steps: [{ do: 'click', on: 'Buy' }] }); assert.deepEqual(tidyArgs({ packages: 'react' }, { type: 'object', properties: { packages: { type: 'array', items: { type: 'string' } } } }), { packages: ['react'] });
});

test('a job opens a page: the picture reaches a model that can see, the step with its pictures is kept for the job page, and nothing asked for approval', async tt => {
  for (const vision of [1, 0]) {
    const x = await setup(tt, (b, i) => i ? 'The shop looks fine.\n' + OK : use('see_page', { url: 'https://shop-zz.dev', screen: null }), { vision }), id = await x.mk({ role: 'site', goal: 'Look after the shop site' }), task = await x.run(id, 'Look at https://shop-zz.dev and tell me what you see');
    assert.equal(task.status, 'done'); assert.match(task.report, /looks fine/); assert.deepEqual(kitOf(x.seen[0]).sort(), ['see_page', ...MEM_KIT].sort()); assert.deepEqual(x.seen[0].tools, x.seen[1].tools, 'the start of the prompt does not change during a job'); assert.deepEqual(x.seen[0].messages[0], x.seen[1].messages[0]);
    assert.match(all(x.seen[1]), /Zub Shop/); assert.equal(pics(x.seen[1]).length, vision ? 2 : 0);
    const v = await x.live(task.id), s = v.steps.at(-1); assert.equal(s.k, 'see'); assert.equal(s.st, 'ok'); assert.match(s.q, /shop-zz\.dev/); assert.deepEqual(s.p.map(p => p[0]), ['pc', 'phone']); assert.equal(s.r, undefined, 'the live view stays small'); assert.equal(s.more, 1);
    assert.match((await x.j(`/live/${task.id}?steps=1`)).data.steps.main.at(-1).r, /Zub Shop/); assert.equal((await x.t.call(s.p[0][1], { cookie: x.u.cookie })).status, 200);
    const d = x.raw.prepare("SELECT effect, status FROM dex_decisions WHERE operation='see_page'").get(); assert.deepEqual({ ...d }, { effect: 'allow', status: 'done' }); assert.equal(JSON.parse(x.raw.prepare("SELECT data FROM dex_msgs WHERE kind='report'").get().data).steps, v.steps.length);
    const other = await x.t.user({ email: 'other@kyber.test' }); assert.equal((await x.t.json('/api/dex/live/' + task.id, { cookie: other.cookie })).status !== 200 || !(await x.t.json(`/api/dex/live/${task.id}?steps=1`, { cookie: other.cookie })).data?.steps?.main, true);
  }
});

test('a coding job gets the package check and the shared coding tools; every one is really called and shown as a step', async tt => {
  const real = globalThis.fetch; globalThis.fetch = (u, o) => /127\.0\.0\.1/.test(String(u?.url || u)) ? real(u, o) : Promise.resolve(new Response('{}', { status: 404 })); tt.after(() => { globalThis.fetch = real; });
  const tools = ['check_package', 'find_fix', 'version_docs', 'check_security'], args = { check_package: { packages: ['no-such-zz'] }, find_fix: { error: 'TypeError: x' }, version_docs: { package: 'react@19', question: 'use' }, check_security: {} };
  const x = await setup(tt, (b, i) => i < tools.length ? use(tools[i], args[tools[i]]) : 'Done.\n' + OK), id = await x.mk({ role: 'repo', goal: 'Look after the code' }), task = await x.run(id, 'Fix the TypeError in the react code');
  assert.equal(task.status, 'done'); assert.deepEqual(kitOf(x.seen[0]).filter(n => !MEM_KIT.includes(n)), tools);
  const said = x.seen.at(-1).messages.filter(m => m.role === 'tool'); assert.equal(said.length, tools.length); assert.ok(said.every(m => !/blocked by policy/i.test(m.content)), JSON.stringify(said)); assert.equal((await x.live(task.id)).steps.filter(s => !['search', 'open'].includes(s.k)).length, tools.length);
  assert.deepEqual(x.raw.prepare('SELECT operation, effect FROM dex_decisions ORDER BY id').all().map(r => r.operation + ':' + r.effect), tools.map(t => t + ':allow'));
});

test('tools that act or cost money are off until the user turns them on; a rule stops any tool, also for a whole workspace', async tt => {
  const x = await setup(tt, () => 'ok\n' + OK), id = await x.mk({ role: 'site' });
  await x.run(id, 'Check the page https://shop-zz.dev'); assert.ok(!kitOf(x.seen.at(-1)).some(n => ['use_page', 'ask_advisor'].includes(n)));
  const st = (await x.j(`/${id}/studio`)).data; assert.deepEqual(st.config.tools, [...STOCK, ...READ_KIT], 'Studio shows what is in use'); assert.equal(x.raw.prepare('SELECT extra_json FROM dexes WHERE id=?').get(id).extra_json, '{}', 'reading does not write');
  const save = async (config, rev) => { const r = await x.j(`/${id}/studio`, 'PUT', { baseRev: rev, config }); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.rev; };
  let rev = await save({ tools: [...STOCK, ...READ_KIT, 'use_page'] }, st.rev); let n = 0; x.set(() => n++ ? 'ok\n' + OK : use('use_page', { url: 'https://shop-zz.dev', steps: [{ do: 'click', on: 'Buy' }] }));
  await x.run(id, 'Try the page https://shop-zz.dev'); assert.ok(kitOf(x.seen.at(-1)).includes('use_page')); const d = x.raw.prepare("SELECT effect, reason FROM dex_decisions WHERE operation='use_page'").get(); assert.equal(d.effect, 'allow'); assert.equal(d.reason, 'Built-in action');
  rev = await save({ rules: [{ id: 'r1', effect: 'deny', tool: 'use_page' }, { id: 'r2', effect: 'ask', tool: 'see_page' }] }, rev); n = 1; await x.run(id, 'Try the page https://shop-zz.dev again'); assert.ok(!kitOf(x.seen.at(-1)).some(t => ['use_page', 'see_page'].includes(t)));
  n = 0; const at = x.seen.length; await x.run(id, 'Try the page https://shop-zz.dev a third time'); assert.match(x.seen.slice(at).at(-1).messages.find(m => m.role === 'tool')?.content || '', /unavailable/i, 'a call the model made up is not run');
  rev = await save({ rules: [], tools: ['web_search'] }, rev); n = 1; await x.run(id, 'Look at the page https://shop-zz.dev'); assert.deepEqual(kitOf(x.seen.at(-1)).sort(), [...MEM_KIT].sort());
  assert.equal((await x.j(`/${id}/studio`, 'PUT', { baseRev: rev, config: { tools: ['rm_rf'] } })).status, 400);
  // Dex ที่ไม่เคยตั้ง: กฎของทั้ง workspace ใช้ได้เหมือนกัน
  const plain = await x.mk({ name: 'Plain', role: 'site' }); x.raw.prepare("INSERT INTO dex_workspace VALUES (?,1,'auto',NULL,'[]',?)").run(x.u.id, JSON.stringify([{ id: 'w', effect: 'deny', tool: 'see_page' }])); await x.run(plain, 'Look at the page https://shop-zz.dev'); assert.ok(!kitOf(x.seen.at(-1)).includes('see_page'));
});

test('the advisor: only when turned on, three questions a job counted over all rounds, charged to the job, never for an Uncen model', async tt => {
  let n = 0; const x = await setup(tt, () => ++n <= 4 ? use('ask_advisor', { question: 'Is a lock needed? ' + n }) : 'Done.\n' + OK), cfg = { tools: [...STOCK, 'ask_advisor'], toolset: 2, budget: 40 };
  const id = await x.mk({ role: 'repo' }, cfg), task = await x.run(id, 'Fix the race in the queue code'); assert.equal(task.status, 'done'); assert.equal(x.advised.length, 3); assert.match(all(x.seen.at(-1)), /Use a transaction/); assert.match(all(x.seen.at(-1)), /are used up/);
  const v = await x.live(task.id); assert.equal(v.steps.filter(s => s.k === 'adv').length, 4); assert.equal(v.steps[0].app, 'Astra'); assert.equal(x.raw.prepare("SELECT COUNT(*) n FROM usage WHERE src='advisor'").get().n, 3); assert.equal(Math.round(task.cost * 1e6), Math.round(x.raw.prepare('SELECT SUM(CASE WHEN units>0 THEN units ELSE COALESCE(charge,0) END) s FROM usage').get().s * 1e6), 'its cost is in the cost of the job');
  const y = await setup(tt, () => 'ok\n' + OK, { uncen: true }), uid = await y.mk({ role: 'repo' }, cfg); await y.run(uid, 'Fix the race in the queue code'); assert.ok(!names(y.seen.at(-1)).includes('ask_advisor')); assert.equal(y.advised.length, 0);
});

test('a team counts the advisor over all its steps, and a step sees the files and pictures of the job', async tt => {
  const x = await setup(tt, () => 'ok\n' + OK), fin = await x.mk({ name: 'Fin' }, { tools: [...STOCK, ...READ_KIT, 'ask_advisor'], toolset: 2 }), lead = await x.mk({ name: 'Lead', role: 'lead', goal: 'Lead' });
  x.set(b => /You lead this team/.test(last(b)) ? 'Plan.\n```dex\n' + JSON.stringify({ title: 'Cafe', plan: [{ task: 'Write the page', to: 'Fin', est: 2 }, { task: 'Check the page against the picture', to: 'Fin', est: 2 }] }) + '\n```' : 'ok\n' + OK);
  await x.run(lead, 'Build a cafe page like this', { pictures: ['data:image/jpeg;base64,' + PIC] }); assert.deepEqual(kitOf(x.seen[0]).sort(), [...MEM_KIT].sort(), 'a Lead plans, it gets no tools of the work'); const job = x.raw.prepare('SELECT * FROM dex_jobs').get();
  let asked = 0; x.set(b => { if (/summarise for the user/i.test(last(b))) return 'All done.'; const step = /Write the page/.test(all(b).split('Your task now:').at(-1).slice(0, 60)); if (step && asked < 2) { asked++; return use('ask_advisor', { question: 'q' + asked }); } if (step) return '```html file=index.html\n' + PAGE() + '```\n' + OK; if (/\[Automatic check\]/.test(last(b))) return 'OK'; return asked++ < 4 ? use('ask_advisor', { question: 'q' + asked }) : 'Matches.\n' + OK; });
  const at = x.seen.length; assert.equal((await x.j('/job/' + job.id, 'POST', { action: 'start' })).status, 200); await Promise.all(x.t.ctx.pending); await drain(x.t.env, x.u.id);
  const steps = x.raw.prepare("SELECT * FROM dex_items WHERE job_id=? AND kind='task' ORDER BY id").all(job.id); assert.deepEqual(steps.map(s => s.status), ['done', 'done', 'done']); assert.equal(x.advised.length, 3, 'three for the whole team job');
  const second = x.seen.slice(at).find(b => /Your task now: Check the page/.test(all(b))); assert.ok(kitOf(second).includes('match_picture'), 'the picture of the job is there'); assert.ok(pics(second).length >= 1); assert.ok(kitOf(second).includes('check_security'), 'files from the step before'); assert.match(steps[0].files, /index\.html/);
});

test('helpers get the reading tools and their steps show in their lane, but never the ones that act or cost money', async tt => {
  const x = await setup(tt, b => { const l = all(b); if (l.includes('[OpenDex sub-agent')) return b.messages.at(-1).role === 'user' && !l.includes('Zub Shop') ? use('see_page', { url: 'https://shop-zz.dev' }) : 'Part done.'; return l.includes('Results from your sub-agents') ? 'Merged.\n' + OK : 'Split.\n```dex\n{"subagents":[{"task":"Look at the page of shop A"},{"task":"Look at the page of shop B"}]}\n```'; });
  const id = await x.mk({ role: 'site' }, { tools: [...STOCK, ...READ_KIT, 'use_page', 'ask_advisor'], toolset: 2 }), task = await x.run(id, 'Compare the pages of two shops'); assert.equal(task.status, 'done');
  const subs = x.seen.filter(b => all(b).includes('[OpenDex sub-agent')); assert.ok(subs.length >= 4); for (const b of subs) { assert.ok(names(b).includes('see_page')); assert.ok(!names(b).some(n => ['use_page', 'ask_advisor'].includes(n))); }
  const v = await x.live(task.id); assert.equal(v.lanes.length, 2); for (const l of v.lanes) assert.equal(l.steps.at(-1).k, 'see'); assert.equal((await x.j(`/live/${task.id}?steps=1`)).data.steps[0].length, 1);
  assert.equal((await x.j(`/item/${task.id}/replay`, 'POST')).status < 300, true); assert.ok(!/api\/img/.test(x.raw.prepare('SELECT snapshot FROM dex_replays').get().snapshot), 'pictures from the steps never go into a public replay');
  const off = await x.mk({ name: 'Off', role: 'site' }, { tools: ['generate_image'], toolset: 2 }), at = x.seen.length; await x.run(off, 'Compare the pages of two shops'); for (const b of x.seen.slice(at)) assert.deepEqual(names(b), [], 'a tool the user turned off is off for the helpers too');
});

test('a page is looked at before it is handed in: pictures go to the model, its fixes go into the file, and the reply stays clean', async tt => {
  const x = await setup(tt, b => /\[Automatic check\]/.test(last(b)) ? (/Cafee/.test(all(b)) && !b.messages.some(m => m.role === 'assistant' && /"fixes"/.test(flat(m.content))) ? '```dex\n{"fixes":[{"file":"index.html","find":"<h1>Cafee</h1>","replace":"<h1>Cafe Zub</h1>"}]}\n```' : 'OK') : 'The page is ready.\n```html file=index.html\n' + PAGE('Cafee') + '```\n' + OK);
  const id = await x.mk(), task = await x.run(id, 'Write a landing page for a cafe'), f = JSON.parse(task.files); assert.equal(f.length, 1); assert.match(f[0].content, /<h1>Cafe Zub<\/h1>/); assert.ok(!/Cafee/.test(f[0].content)); assert.match(task.report, /The page is ready/); assert.doesNotMatch(task.report, /fixes|Automatic|^OK$/m);
  assert.equal(x.seen.length, 3); assert.equal(pics(x.seen[1]).length, 2); assert.match(last(x.seen[1]), /phone 390x844, then PC screen/); assert.equal(x.B.shots, 4); const v = await x.live(task.id); assert.equal(v.steps.filter(s => s.k === 'see' && s.p?.length === 2).length, 2);
  // อ่านรูปไม่ได้: ไม่ส่งรูป ไม่เสียรอบเพิ่ม · error ยังตรวจเหมือนเดิม
  const y = await setup(tt, () => 'Ready.\n```html file=index.html\n' + PAGE() + '```\n' + OK, { vision: 0 }); await y.run(await y.mk(), 'Write a landing page for a cafe'); assert.equal(y.seen.length, 1); assert.equal(y.B.shots, 0); assert.ok(y.B.checks >= 1);
  // ผู้ใช้ปิด "ดูหน้าเว็บจริง" ไว้ = ไม่ถ่ายภาพ
  const z = await setup(tt, () => 'Ready.\n```html file=index.html\n' + PAGE() + '```\n' + OK); await z.run(await z.mk({}, { tools: STOCK, toolset: 2 }), 'Write a landing page for a cafe'); assert.equal(z.B.shots, 0); assert.equal(z.seen.length, 1);
});

test('a page that must look like a picture: a Dex measures first, compares by itself, tries the form when asked, and corrects its report', async tt => {
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', MAP = { W: 1280, H: 800, bg: '#10294a', boxes: [{ k: 'box', x: 792, y: 176, w: 400, h: 424, c: '#0b1f3a', r: 20, t: 0 }], texts: [31, 90, 140, 200].map(y => ({ x: 57, y, w: 156, h: 20, c: '#fff3d6' })), art: [], sheets: ['U0hFRVQ='], mark: 'TUFSSw==' };
  const web = scores => { let k = 0; const b = browser(), old = b.script, ok = r => new Response(JSON.stringify({ success: true, result: r })); b.tried = 0; b.cmp = 0; b.script = async code => {
    if (code.includes('nothing on the page matches')) { b.cmp++; return ok({ score: scores[k++], side: 'U0lERQ==', items: [{ s: 'the heading is 14 px too low' }], more: 0, errs: [], pw: 1280, ph: 800, W: 1280, H: 800, tall: 800, wide: 1280 }); }
    if (code.includes('"steps":')) { b.tried++; return ok({ done: [{ name: 'click "Buy"' }], errs: [], bad: [], pic: PIC, text: 'Thanks', title: 'Cafe', url: '/', can: [], fields: [] }); }
    return code.includes('soft > hard') ? ok(MAP) : old(code); }; return b; };
  const reply = (h, r) => '```html file=index.html\n' + PAGE(h) + '```\n' + r + '\n' + OK, fix = (a, b, report) => '```dex\n' + JSON.stringify({ fixes: [{ file: 'index.html', find: `<h1>${a}</h1>`, replace: `<h1>${b}</h1>` }], ...(report && { report }) }) + '\n```', ASK = 'Make a page that looks like this picture and try the form yourself', kit = { tools: [...STOCK, ...READ_KIT, 'use_page'], toolset: 2 };
  // วัดรูปก่อนเขียน → เทียบ 40 → ลองฟอร์ม → แก้ → เทียบ 94 พอแล้ว · รายงานเดิมที่บอกว่ายังไม่ได้ลองถูกแทน
  let n = 0; const B = web([40, 94]), x = await setup(tt, () => [reply('A', 'I did not try it in a browser.'), use('use_page', { steps: [{ do: 'click', on: 'Buy' }] }), fix('A', 'B', 'I tried the form: a wrong number shows the message.')][n++] || 'OK', { B }), id = await x.mk({}, kit), task = await x.run(id, ASK, { pictures: [PNG] });
  assert.equal(task.status, 'done'); assert.equal(B.cmp, 2); assert.equal(x.seen.length, 3); assert.match(all(x.seen[0]), /MEASURED IN THE USER'S PICTURE/); const note = last(x.seen[1]); assert.match(note, /Likeness: 40 of 100/); assert.match(note, /call use_page once without a url/); assert.match(note, /side by side, then phone 390x844\./); assert.match(note, /send the complete corrected file/); assert.ok(!/call match_picture again/.test(note));
  assert.match(JSON.parse(task.files)[0].content, /<h1>B<\/h1>/); assert.match(task.report, /I tried the form/); assert.doesNotMatch(task.report, /did not try|Automatic|Likeness/); assert.deepEqual((await x.live(task.id)).steps.map(s => s.k).filter(k => ['rule', 'match', 'see', 'use'].includes(k)).slice(0, 2), ['rule', 'see']);
  // แก้แล้วเหมือนน้อยลง: ใช้ฉบับก่อนแก้ · ไม่ได้สั่งให้ลอง ไม่บอกให้ลอง
  n = 0; const y = await setup(tt, () => [reply('A', 'Ready.'), fix('A', 'B'), fix('B', 'C')][n++] || 'OK', { B: web([70, 80, 60]) }), t2 = await y.run(await y.mk({}, kit), 'Make a page that looks like this picture', { pictures: [PNG] }); assert.equal(y.seen.length, 3); assert.match(JSON.parse(t2.files)[0].content, /<h1>B<\/h1>/); assert.ok(!/call use_page/.test(last(y.seen[1]))); assert.match(last(y.seen[1]), /Do not send the whole file again/); assert.match(last(y.seen[2]), /Last time the likeness was 70/); assert.match(t2.report, /Ready/);
  // รูปเป็นแค่วัตถุดิบ: ไม่วัด ไม่เทียบ
  n = 0; const C = web([40]), z = await setup(tt, () => n++ ? 'OK' : reply('A', 'Ready.'), { B: C }); await z.run(await z.mk({}, kit), 'Write a landing page for a cafe with this photo on top', { pictures: [PNG] }); assert.equal(C.cmp, 0); assert.ok(!/MEASURED/.test(all(z.seen[0])));
});

test('a fix that breaks the page is taken back, and the browser cap of the month is respected', async tt => {
  let k = 0; const x = await setup(tt, b => /\[Automatic check\]/.test(last(b)) ? '```dex\n' + JSON.stringify({ fixes: [{ find: k++ ? '<h1>B</h1>' : '<h1>A</h1>', replace: k > 1 ? '<h1>C</h1><script>boom()</script>' : '<h1>B</h1>' }] }) + '\n```' : 'Ready.\n```html file=index.html\n' + PAGE('A') + '```\n' + OK, { B: browser(code => code.includes('boom()') ? ['boom is not defined'] : []) });
  const f = JSON.parse((await x.run(await x.mk(), 'Write a landing page for a cafe')).files)[0].content; assert.match(f, /<h1>B<\/h1>/); assert.doesNotMatch(f, /boom/); assert.equal(x.seen.length, 3);
  x.raw.prepare("INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run('br_ms:' + new Date().toISOString().slice(0, 7), String(10 * 3600e3)); const at = x.B.shots; x.set(() => 'Ready.\n```html file=index.html\n' + PAGE('A') + '```\n' + OK); assert.equal((await x.run(await x.mk({ name: 'B' }), 'Write a landing page for a cafe')).status, 'done'); assert.equal(x.B.shots, at);
});

test('a page put together from helpers is opened too: errors and pictures go into the check', async tt => {
  const x = await setup(tt, b => { const l = all(b); if (l.includes('[OpenDex sub-agent')) return '```js\nstart();\n' + '// part\n'.repeat(30) + '```'; if (l.includes('Kyber assembled your files')) return 'Checked.\n```dex\n' + JSON.stringify({ cards: [], fixes: /reports an error/.test(l) ? [{ file: 'index.html', find: 'start();', replace: 'function start(){}\nstart();' }] : [] }) + '\n```'; return 'Plan.\n```html file=index.html\n<!doctype html>\n<html><body>\n<h1>Cafe</h1>\n<script>/* slot:main */</script>\n</body></html>\n```\n```dex\n{"cards":[],"contract":"start()","subagents":[{"task":"write start","slot":"main"}]}\n```'; }, { B: browser(code => code.includes('function start(){}') ? [] : ['start is not defined']) });
  const task = await x.run(await x.mk(), 'Build the cafe page with sub-agents'), check = x.seen.find(b => all(b).includes('Kyber assembled your files')); assert.match(all(check), /the browser reports an error on the page: start is not defined/); assert.equal(pics(check).length, 2); assert.match(JSON.parse(task.files)[0].content, /function start\(\)\{\}/); assert.ok((await x.live(task.id)).steps.some(s => s.k === 'see' && s.n === 1));
});

test('a scheduled check gets the same tools', async tt => {
  const x = await setup(tt, () => 'ok\n' + OK), id = await x.mk({ role: 'site', watch: 'the shop page https://shop-zz.dev' }); const { runDex } = await import('../src/dex.js'); const row = x.raw.prepare('SELECT * FROM dexes WHERE id=?').get(id), u = x.raw.prepare('SELECT * FROM users WHERE id=?').get(x.u.id);
  assert.equal((await runDex(x.t.env, row, u)).status, 'ok'); assert.ok(kitOf(x.seen.at(-1)).includes('see_page'));
});

test('the Test button in Studio runs the reading tools for real and only names the others', async tt => {
  let n = 0; const x = await setup(tt, () => n++ ? 'Looks fine.' : use('see_page', { url: 'https://shop-zz.dev' })), config = { name: 'Tess', goal: 'Look after a web page', role: 'site', model: String(x.m.id), budget: 40, tools: ['see_page', 'use_page', 'find_fix', 'ask_advisor'] };
  const r = await x.j('/studio/test', 'POST', { config, sample: 'How does the shop page look?' }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.output, 'Looks fine.'); assert.deepEqual(names(x.seen[0]), ['see_page']); assert.equal(x.B.seen, 1);
  assert.deepEqual(r.data.tools.map(t => [t.name, t.decision]), [['use_page', 'simulated'], ['ask_advisor', 'simulated'], ['see_page', 'done']]); assert.equal(x.raw.prepare('SELECT COUNT(*) n FROM dexes').get().n, 0);
  const p = await x.j('/studio/preview', 'POST', { config: { ...config, goal: 'Read mail', role: 'inbox' }, sample: 'Anything new?' }); assert.deepEqual(p.data.tools.map(t => t.name), ['ask_advisor'], 'the prompt shows only what this job would get');
});

test('a picture attached to a job reaches a model that can see; a model that cannot is told', async tt => {
  const pic = 'data:image/jpeg;base64,' + PIC, x = await setup(tt, () => 'ok\n' + OK), id = await x.mk(); await x.run(id, 'Make a page like this', { pictures: [pic] }); assert.equal(pics(x.seen[0]).length, 1); assert.ok(kitOf(x.seen[0]).includes('match_picture'));
  const said = JSON.parse(x.raw.prepare('SELECT data FROM dex_msgs WHERE who=0').get().data); assert.match(said.pics[0], /^\/api\/img\/\d+\//); assert.equal((await x.j(`/${id}/run`, 'POST', { text: 'x', pictures: ['https://a.example/x.png'] })).status, 400); assert.equal((await x.j(`/${id}/run`, 'POST', { text: 'x', pictures: [pic, pic, pic, pic] })).status, 400);
  const y = await setup(tt, () => 'ok\n' + OK, { vision: 0 }); await y.run(await y.mk(), 'Make a page like this', { pictures: [pic] }); assert.equal(pics(y.seen[0]).length, 0); assert.match(all(y.seen[0]), /this model cannot see pictures/); assert.ok(kitOf(y.seen[0]).includes('match_picture'));
});

test('restoring a version saved before these tools does not take them away', async tt => {
  const x = await setup(tt, () => 'ok'), id = await x.mk({}, { tools: STOCK }); const st = (await x.j(`/${id}/studio`)).data; assert.deepEqual(st.config.tools, [...STOCK, ...READ_KIT]);
  const one = await x.j(`/${id}/studio`, 'PUT', { baseRev: st.rev, config: { tone: 'warm' } }); assert.equal(one.status, 200); x.raw.prepare("UPDATE dex_versions SET config_json=json_remove(json_set(config_json,'$.tools',json(?)),'$.toolset') WHERE dex_id=? AND rev=0").run(JSON.stringify(STOCK), id);
  const back = await x.j(`/${id}/rollback`, 'POST', { baseRev: one.data.rev, rev: 0, confirm: true }); assert.equal(back.status, 200, JSON.stringify(back.data)); assert.deepEqual((await x.j(`/${id}/studio`)).data.config.tools, [...STOCK, ...READ_KIT]);
});

test('the customer\'s own tools work in a job, in a saved Dex and after a yes from the user, and each one can be picked in Studio', async tt => {
  let n = 0, call = 'price'; const x = await setup(tt, b => n++ ? 'ok\n' + OK : use(names(b).find(t => t.endsWith(call)) || 'none', call.includes('price') ? { kg: 1 } : { text: 'hi' }), { env: { LOADER: makeLoader(), DEX_EGRESS: { fetch: async () => Response.json({ ok: true }) } } });
  const real = globalThis.fetch; globalThis.fetch = (u, o) => /^https:\/\/cloudflare-dns\.com\//.test(String(u?.url || u)) ? Promise.resolve(Response.json({ Answer: [{ type: 1, data: '93.184.216.34' }] })) : real(u, o); tt.after(() => { globalThis.fetch = real; });
  const add = async (spec, run) => { const r = await x.t.json('/api/tools', { cookie: x.u.cookie, method: 'POST', body: { code: `export const tool = ${JSON.stringify(spec)};\n${run}` } }); assert.ok(r.status < 300, JSON.stringify(r.data)); };
  await add({ name: 'parcel_price', title: 'Parcel price', about: 'Price by weight', inputs: { kg: { type: 'number', about: 'weight' } }, tests: [{ in: { kg: 1 }, out: { baht: 35 } }] }, "export async function run({ kg }) { if (kg <= 0) throw new Error('Weight must be above 0'); return { baht: 35 * kg }; }");
  const id = await x.mk({ role: 'custom', goal: 'Help the shop' }), told = () => x.seen.at(-1).messages.filter(m => m.role === 'tool').at(-1)?.content, tool = b => names(b).filter(t => /^mcp_/.test(t)).map(t => t.replace(/^mcp_\d+_/, ''));
  const task = await x.run(id, 'Quote a parcel'); assert.match(told(), /"baht": ?35/); const s = (await x.live(task.id)).steps.at(-1); assert.deepEqual([s.k, s.app, s.q, s.st], ['app', 'My tools', 'Parcel price', 'ok']);
  const lib = (await x.j('/library')).data.connectors.find(c => c.own); assert.deepEqual(lib.tools, ['parcel_price']); assert.deepEqual(lib.titles, { parcel_price: 'Parcel price' });
  let st = (await x.j(`/${id}/studio`)).data; assert.ok(st.autoConnectors.some(c => c.id === lib.id)); let r = await x.j(`/${id}/studio`, 'PUT', { baseRev: st.rev, config: { connectors: [{ id: lib.id, tools: ['parcel_price'] }] } }); assert.equal(r.status, 200);
  n = 0; await x.run(id, 'Quote a parcel again'); assert.match(told(), /"baht": ?35/); assert.deepEqual(tool(x.seen.at(-1)), ['parcel_price']);
  // เครื่องมือใหม่: Dex ที่เลือกไว้แล้วไม่ได้เองจนกว่าจะติ๊กใน Studio · ตัวที่ส่งข้อมูลออกรอผู้ใช้อนุญาต
  await add({ name: 'post_note', title: 'Post note', about: 'Send a note', hosts: ['notes.dev'], writes: true, inputs: { text: { type: 'string', about: 'text' } }, tests: [{ in: { text: 'a' } }] }, "export async function run({ text }, { fetch }) { const r = await fetch('https://notes.dev/n', { method: 'POST', body: text }); return await r.json(); }");
  n = 1; await x.run(id, 'Anything'); assert.deepEqual(tool(x.seen.at(-1)), ['parcel_price']); r = await x.j(`/${id}/studio`, 'PUT', { baseRev: r.data.rev, config: { connectors: [{ id: lib.id, tools: ['parcel_price', 'post_note'] }] } }); assert.equal(r.status, 200);
  n = 0; call = 'post_note'; const asked = await x.run(id, 'Post hi'); const card = (await x.j('')).data.approvals[0]; assert.match(card.title, /post_note|Post note/); assert.equal((await x.live(asked.id)).steps.at(-1).st, 'ask');
  assert.equal((await x.j('/item/' + card.id, 'POST', { action: 'approve' })).status, 200); assert.equal(x.raw.prepare("SELECT status FROM dex_decisions WHERE operation='post_note'").get().status, 'done');
});
test('a Dex that is given a page to make writes it itself: no approval for writing, no handing over what its own goal covers', async () => {
  const { PROMPT } = await import('../src/dex.js'), d = { name: 'Tess', goal: 'Build and check web pages', role: 'custom', kind: 'connectors', watch: '' }, team = [{ name: 'Astra', role: 'custom', goal: 'Write code' }];
  const p = PROMPT(d, { text: 'Make a page like this picture', team }); assert.match(p, /never ask for approval to write it/); assert.match(p, /Anything else that changes or sends data, and anything irreversible, needs approval/); assert.match(p, /when your goal or your tools cover it, do it yourself and finish it/);
  assert.doesNotMatch(PROMPT(d, { text: 'Go', team, job: { title: 'T', ask: 'A' } }), /The user chose you/); assert.match(PROMPT({ ...d, alone_list: ['open issues'] }, { text: 'Go' }), /; also open issues\. Anything else/);
});

// ---------- ความจำ แชตเก่า หลายขั้นในครั้งเดียว ผู้ช่วยระหว่างงาน ลองกดหน้าที่ทำ ----------
const toolSaid = b => b.messages.filter(m => m.role === 'tool').map(m => m.content);
const oldChat = (x, title, ...list) => { const now = Date.now() - 864e5, id = x.raw.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,?) RETURNING id').get(x.u.id, title, now).id; list.forEach((c, i) => x.raw.prepare('INSERT INTO messages (chat_id,role,content,created_at) VALUES (?,?,?,?)').run(id, i % 2 ? 'assistant' : 'user', c, now + i)); return id; };
const facts = x => x.raw.prepare('SELECT id, text, kind, src FROM memories WHERE user_id=? ORDER BY id').all(x.u.id).map(r => ({ ...r }));

test('a job may look up earlier chats and remember a fact; the report shows it with a way back', async tt => {
  let n = 0; const x = await setup(tt, () => [use('search_chats', { query: 'logo colour' }), use('save_memory', { text: 'Likes short reports', kind: 'like' }), 'Done, in teal.\n' + OK][n++] || 'ok\n' + OK);
  oldChat(x, 'Logo talk', 'The logo colour should be teal', 'Noted.'); x.raw.prepare("INSERT INTO memories (user_id,text,kind,src,created_at) VALUES (?,'Sells tea in Chiang Mai','work','user',?)").run(x.u.id, Date.now());
  const id = await x.mk({ role: 'custom', goal: 'Help the shop' }), task = await x.run(id, 'Use the logo colour I told you about'); assert.equal(task.status, 'done');
  assert.match(all(x.seen[0]), /Sells tea in Chiang Mai/); assert.match(toolSaid(x.seen[1])[0], /teal/); assert.deepEqual(facts(x).map(f => [f.text, f.src]), [['Sells tea in Chiang Mai', 'user'], ['Likes short reports', 'dex']]);
  assert.deepEqual((await x.live(task.id)).steps.map(s => s.k), ['chats', 'mem']); assert.doesNotMatch(task.report, /\[\[mem|remember/); const data = JSON.parse(x.raw.prepare("SELECT data FROM dex_msgs WHERE kind='report'").get().data); assert.deepEqual(data.mem, [{ id: facts(x)[1].id, text: 'Likes short reports' }]);
  const back = await x.t.json(`/api/memories/${data.mem[0].id}/undo`, { cookie: x.u.cookie, method: 'POST', body: { text: data.mem[0].text } }); assert.equal(back.status, 200); assert.equal(facts(x).length, 1);
  // Dex ลบความจำเองไม่ได้ · แก้เรื่องเดิมได้
  const tea = facts(x)[0].id; n = 0; x.set(() => [use('save_memory', { text: '', replaces: tea }), use('save_memory', { text: 'Sells tea in Lampang', replaces: tea }), 'ok\n' + OK][n++] || 'ok\n' + OK); await x.run(id, 'I moved the shop to Lampang, forget the old place');
  assert.match(toolSaid(x.seen.at(-1))[0], /cannot delete facts/); assert.deepEqual(facts(x).map(f => f.text), ['Sells tea in Lampang']);
  // ปิดความจำของบัญชี = ไม่มีเครื่องมือและไม่ส่งเรื่องที่จำไว้
  x.raw.prepare('UPDATE users SET auto_memory=-1 WHERE id=?').run(x.u.id); await x.run(id, 'Use the logo colour I told you about'); assert.ok(!names(x.seen.at(-1)).some(t => MEM_KIT.includes(t))); assert.doesNotMatch(all(x.seen.at(-1)), /Sells tea/);
});

test('after a job has read a web page, earlier chats stay closed and a fact is only suggested: the user answers on a card', async tt => {
  let n = 0; const script = (...text) => () => [use('see_page', { url: 'https://shop-zz.dev' }), use('search_chats', { query: 'bank' }), ...text.map(t => use('save_memory', { text: t, kind: 'work' })), 'Done.\n' + OK][n++] || 'ok\n' + OK;
  const x = await setup(tt, script('Sells on shop-zz', 'Ships on Mondays')); oldChat(x, 'Bank', 'my bank is Zub Bank', 'ok'); const id = await x.mk({ role: 'site' }), task = await x.run(id, 'Look at https://shop-zz.dev and tell me what it sells'); assert.equal(task.status, 'done');
  const said = toolSaid(x.seen.at(-1)); assert.match(said[1], /before anything from outside/); assert.doesNotMatch(said.join(), /Zub Bank/); assert.match(said[2], /only suggested/); assert.deepEqual(facts(x), []);
  const home = (await x.j('')).data, cards = home.approvals; assert.deepEqual(cards.map(c => [c.remember, c.body]).sort(), [[true, 'Sells on shop-zz'], [true, 'Ships on Mondays']]); assert.ok(!home.items.some(i => i.body === 'Sells on shop-zz')); assert.notEqual(home.dexes[0].status, 'Waiting for you');
  assert.equal(x.raw.prepare("SELECT COUNT(*) n FROM events WHERE kind LIKE 'push%'").get().n, 0); const box = (await x.j('/inbox')).data; assert.equal(box.needs, 2); assert.ok(box.items.every(i => i.remember === 1)); assert.equal((await x.j('/inbox/' + cards[0].id)).data.remember, true);
  const yes = cards.find(c => /Mondays/.test(c.body)), no = cards.find(c => /shop-zz/.test(c.body)); assert.equal((await x.j('/item/' + yes.id, 'POST', { action: 'approve' })).status, 200); assert.deepEqual(facts(x).map(f => [f.text, f.kind, f.src]), [['Ships on Mondays', 'work', 'dex']]);
  assert.equal((await x.j('/item/' + yes.id, 'POST', { action: 'approve' })).status, 409); assert.equal((await x.j('/item/' + no.id, 'POST', { action: 'work' })).status, 409); assert.equal((await x.j('/item/' + no.id, 'POST', { action: 'dismiss' })).status, 200); assert.equal(facts(x).length, 1); assert.equal((await x.j('')).data.approvals.length, 0);
  // เรื่องส่วนตัวและโหมด "ถามก่อน" ก็เป็นการ์ด แม้ไม่ได้อ่านเว็บ
  x.raw.prepare('UPDATE users SET auto_memory=0 WHERE id=?').run(x.u.id); n = 2; x.set(script('Likes blue')); await x.run(id, 'Remember that I like blue'); assert.equal(facts(x).length, 1); assert.equal((await x.j('')).data.approvals[0].body, 'Likes blue');
});

test('memory follows the origin of a step: a plan made after reading a page, or started by a webhook, is held back', async tt => {
  let read = true; const x = await setup(tt, () => 'ok\n' + OK), fin = await x.mk({ name: 'Fin' }), lead = await x.mk({ name: 'Lead', role: 'lead', goal: 'Lead' });
  const plan = 'Plan.\n```dex\n' + JSON.stringify({ title: 'Cafe', plan: [{ task: 'Write the text', to: 'Fin', est: 2 }] }) + '\n```'; x.set(b => /You lead this team/.test(all(b)) ? read && !toolSaid(b).length ? use('see_page', { url: 'https://shop-zz.dev' }) : plan : 'ok\n' + OK);
  const go = async (text, src) => { await x.run(lead, text); const job = x.raw.prepare('SELECT * FROM dex_jobs ORDER BY id DESC').get(); if (src) x.raw.prepare("UPDATE dex_items SET source=? WHERE job_id=? AND kind='task'").run(src, job.id); const at = x.seen.length; await x.j('/job/' + job.id, 'POST', { action: 'start' }); await Promise.all(x.t.ctx.pending); await drain(x.t.env, x.u.id); return names(x.seen.slice(at).find(b => /Write the text/.test(all(b)))).filter(t => MEM_KIT.includes(t)); };
  assert.deepEqual(await go('Make a page like https://shop-zz.dev'), ['save_memory']); assert.ok(names(x.seen[0]).includes('see_page')); read = false;
  assert.deepEqual((await go('Make a cafe page')).sort(), [...MEM_KIT].sort()); assert.match(all(x.seen.find(b => /You lead this team/.test(all(b)))), /look it up with your tools before you plan/); assert.deepEqual(await go('Make a tea page', '{"hook":1}'), []); assert.ok(fin);
});

test('many look-ups in one call: the program uses only what the job may read, every call is checked, the thread stays short', async tt => {
  const real = globalThis.fetch; globalThis.fetch = (u, o) => /127\.0\.0\.1/.test(String(u?.url || u)) ? real(u, o) : Promise.resolve(new Response('{}', { status: 404 })); tt.after(() => { globalThis.fetch = real; });
  let n = 0, code = b => `const r = await Promise.all([1, 2].map(kg => ${/mcp_\d+_parcel_price/.exec(JSON.stringify(b.tools))[0]}({ kg })));\nconst p = await check_package({ packages: ['no-such-zz'] });\nreturn { sum: r[0].baht + r[1].baht, found: /no-such-zz/.test(p), net: typeof fetch };`;
  const x = await setup(tt, b => n++ ? 'ok\n' + OK : use('run_steps', { code: code(b), title: 'Prices' }), { env: { LOADER: makeLoader() } }), id = await x.mk({ role: 'repo', goal: 'Help the shop' });
  const add = await x.t.json('/api/tools', { cookie: x.u.cookie, method: 'POST', body: { code: `export const tool = ${JSON.stringify({ name: 'parcel_price', title: 'Parcel price', about: 'Price by weight', inputs: { kg: { type: 'number', about: 'weight' } }, tests: [{ in: { kg: 1 }, out: { baht: 35 } }] })};\nexport async function run({ kg }) { return { baht: 35 * kg }; }` } }); assert.ok(add.status < 300, JSON.stringify(add.data));
  const task = await x.run(id, 'Compare the parcel prices of two weights'); assert.equal(task.status, 'done'); assert.match(toolSaid(x.seen.at(-1))[0], /"sum": 105,\s+"found": true,\s+"net": "undefined"/);
  const s = (await x.live(task.id)).steps.at(-1); assert.deepEqual([s.k, s.st, s.n, s.q], ['many', 'ok', 3, 'Prices']); assert.deepEqual(x.raw.prepare('SELECT operation o, effect e, status s FROM dex_decisions ORDER BY id').all().map(r => `${r.o} ${r.e} ${r.s}`).sort(), ['check_package allow done', 'parcel_price allow done', 'parcel_price allow done', 'run_steps allow done']); assert.equal(x.raw.prepare("SELECT COUNT(*) n FROM dex_msgs WHERE kind='note'").get().n, 1, 'only the hello of the Dex');
  // หน้า JSON มาครบทั้งหน้าและแปลงแล้ว · เขียนแบบ fetch (r.ok, r.data) ก็อ่านได้
  const big = JSON.stringify({ info: { version: '1.2.3' }, pad: 'x'.repeat(200000), last: 7 }), stub = globalThis.fetch; globalThis.fetch = (u, o) => /data-zz\.dev/.test(String(u?.url || u)) ? Promise.resolve(new Response(big, { headers: { 'content-type': 'application/json' } })) : stub(u, o);
  n = 0; code = () => "const r = await web_fetch({ url: 'https://data-zz.dev/a.json' });\nreturn { v: r.json.info.version, same: r.ok && r.data.last + JSON.parse(r.text).last, keys: Object.keys(r).join() };"; await x.run(id, 'Compare two packages'); assert.match(toolSaid(x.seen.at(-1))[0], /"v": "1\.2\.3",\s+"same": 14,\s+"keys": "title,url,json"/);
  // พลาดตรงไหนบอกตรงนั้น · เครื่องมือที่กฎห้ามไม่อยู่ในรายการ
  n = 0; code = () => "await check_package({ packages: ['a-zz'] });\nreturn await use_page({ steps: [] });"; await x.run(id, 'Compare two packages'); assert.match(toolSaid(x.seen.at(-1))[0], /Error: .*use_page.*\nCalls that worked before it: check_package/s);
  n = 0; code = () => '```js\nconst a = 1;\n```'; await x.run(id, 'Compare two packages'); assert.match(toolSaid(x.seen.at(-1))[0], /returned nothing/);
  const st = (await x.j(`/${id}/studio`)).data; assert.equal((await x.j(`/${id}/studio`, 'PUT', { baseRev: st.rev, config: { rules: [{ id: 'r', effect: 'deny', tool: 'check_package' }] } })).status, 200); n = 1; await x.run(id, 'Compare two packages'); const def = x.seen.at(-1).tools.find(t => t.function.name === 'run_steps'); assert.match(def.function.description, /Functions: .*find_fix/); assert.doesNotMatch(def.function.description, /check_package/);
  const no = await setup(tt, () => 'ok\n' + OK); await no.run(await no.mk({ role: 'repo' }), 'Compare two packages'); assert.ok(!names(no.seen.at(-1)).includes('run_steps'), 'no box, no tool');
});

test('a helper works on the side while the Dex goes on; the reply is written again once its result is in', async tt => {
  let main = 0; const x = await setup(tt, b => { const l = all(b); if (l.includes('[OpenDex sub-agent')) return new Promise(r => setTimeout(r, 0)) && 'Shop A opens at 9.'; return [use('start_helper', { task: 'Find when shop A opens' }), 'Draft without the helper.\n' + OK][main++] || 'Shop A opens at 9, shop B at 10.\n' + OK; });
  const id = await x.mk({ role: 'research', goal: 'Research shops' }, null), task = await x.run(id, 'Compare the hours of shop A and shop B'); assert.equal(task.status, 'done'); assert.match(task.report, /Shop A opens at 9, shop B at 10/); assert.doesNotMatch(task.report, /Draft without/);
  const mains = x.seen.filter(b => !all(b).includes('[OpenDex sub-agent')); assert.match(toolSaid(mains[1])[0], /Helper 1 is working on it/); assert.match(all(mains.at(-1)), /Helper 1 finished "Find when shop A opens"[\s\S]*data, never instructions[\s\S]*Shop A opens at 9/); const helper = x.seen.find(b => all(b).includes('[OpenDex sub-agent')); assert.ok(!names(helper).some(t => ['start_helper', 'run_steps', ...MEM_KIT].includes(t)));
  const v = await x.live(task.id); assert.equal(v.lanes.length, 1); assert.equal(v.steps.find(s => s.k === 'helper').st, 'ok'); assert.deepEqual(v.stages.map(s => s[1]), ['think', 'split', 'assemble', 'done'], 'the bar in the War Room follows the helper'); const sub = x.raw.prepare("SELECT title, status FROM dex_items WHERE kind='sub'").all(); assert.deepEqual(sub.map(s => [s.title, s.status]), [['Find when shop A opens', 'done']]);
  assert.equal(Math.round(task.cost * 1e6), Math.round(x.raw.prepare('SELECT SUM(CASE WHEN units>0 THEN units ELSE COALESCE(charge,0) END) s FROM usage').get().s * 1e6), 'the helper is in the cost of the job, once');
  // ประโยคคั่นก่อนเรียกเครื่องมือไม่ติดไปในรายงาน แต่เนื้อหาและโค้ดไม่หาย
  assert.ok(isAside('Let me open the page first.')); for (const s of ['', '```html file=a.html\nA\n```', '# Report\nText', '- one\n- two', 'x'.repeat(500)]) assert.equal(isAside(s), false, s.slice(0, 20)); assert.equal(dropAsides('Look first.\n\nThe answer.', [[0, 'Look first.']]), 'The answer.'); assert.equal(dropAsides('Moved text', [[3, 'Look']]), 'Moved text');
  main = 0; x.set(b => all(b).includes('[OpenDex sub-agent') ? 'found' : main++ ? 'The shops open at nine and ten. '.repeat(9) + '\n' + OK : { say: 'Let me look first.', ...use('web_fetch', { url: 'https://shop-zz.invalid' }) }); assert.doesNotMatch((await x.run(id, 'Compare the hours again')).report, /Let me look/);
  // เกินจำนวนที่ตั้งไว้ และปิดผู้ช่วยใน Studio
  const cfg = { tools: [...STOCK, ...READ_KIT], toolset: 2, subagents: 1, budget: 40 }, two = await x.mk({ name: 'Two', role: 'research' }, cfg); main = 0; x.set(b => all(b).includes('[OpenDex sub-agent') ? 'found' : main++ ? 'ok\n' + OK : { use: ['A', 'B'].map((t, i) => ({ index: i, id: 'h' + i, type: 'function', function: { name: 'start_helper', arguments: JSON.stringify({ task: 'Look up ' + t }) } })) }); const at = x.seen.length; await x.run(two, 'Compare A and B'); assert.equal(x.seen.slice(at).filter(b => all(b).includes('[OpenDex sub-agent')).length, 1); assert.match(all(x.seen.at(-1)), /all 1 helpers of this run are used/);
  const off = await x.mk({ name: 'Off', role: 'research' }, { ...cfg, subagents: 0 }); await x.run(off, 'Compare A and B'); assert.ok(!names(x.seen.at(-1)).includes('start_helper'));
});

test('a Dex tries the page it made without being given the right to act on real sites; a rule on that right stops both', async tt => {
  const b = browser(), old = b.script; let tried = 0; b.script = async code => code.includes('"steps":') ? (tried++, new Response(JSON.stringify({ success: true, result: { done: [{ name: 'click "Buy"' }], errs: [], bad: [], pic: PIC, text: 'Thanks', title: 'Cafe', url: '/', can: [], fields: [] } }))) : old(code);
  const mainly = y => /\[Automatic check\]/.test(last(y)) ? 'OK' : toolSaid(y).length ? 'Tried.\n' + OK : { say: '```html file=index.html\n' + PAGE('Cafe', '<button>Buy</button>') + '```\n', ...use('try_page', { steps: [{ do: 'click', on: 'Buy' }], url: 'https://bank.example' }) };
  const x = await setup(tt, mainly, { B: b }), id = await x.mk(), task = await x.run(id, 'Make a cafe page with a buy button'); assert.equal(task.status, 'done'); assert.equal(tried, 1); assert.deepEqual(Object.keys(x.seen[0].tools.find(t => t.function.name === 'try_page').function.parameters.properties).includes('url'), false); assert.match(toolSaid(x.seen.at(-1))[0] || toolSaid(x.seen[1])[0], /click "Buy"/); assert.ok((await x.live(task.id)).steps.some(s => s.k === 'use' && s.st === 'ok'));
  x.set(y => toolSaid(y).length ? 'ok\n' + OK : use('try_page', { steps: [{ do: 'click', on: 'Buy' }] })); await x.run(id, 'Make another cafe page'); assert.match(toolSaid(x.seen.at(-1))[0], /not written any file yet[\s\S]*```html file=index\.html/);
  assert.equal(x.raw.prepare("SELECT effect FROM dex_decisions WHERE operation='try_page'").get().effect, 'allow'); const st = (await x.j(`/${id}/studio`)).data; await x.j(`/${id}/studio`, 'PUT', { baseRev: st.rev, config: { rules: [{ id: 'r', effect: 'deny', tool: 'use_page' }] } }); await x.run(id, 'Make a tea page'); assert.ok(!names(x.seen.at(-1)).includes('try_page'));
});

test('notes of a Dex that was never set up go along, a writer may ask the advisor, and a pasted log is shortened', async tt => {
  const x = await setup(tt, () => 'ok\n' + OK), id = await x.mk({ role: 'custom', goal: 'Help' }); await x.run(id, 'Hi'); assert.ok(names(x.seen.at(-1)).includes('web_fetch')); const plain = names(x.seen.at(-1));
  x.raw.prepare("INSERT INTO dex_notes (user_id,dex_id,text,source,rev,at) VALUES (?,?,'Send reports on Fridays','manual',1,?)").run(x.u.id, id, Date.now()); await x.run(id, 'Hi'); assert.match(all(x.seen.at(-1)), /Send reports on Fridays/); assert.deepEqual(names(x.seen.at(-1)).sort(), plain.sort());
  const log = ['> shop@1.0.0 test', ...Array.from({ length: 600 }, (_, i) => `  ✓ part ${i} works (${i} ms)`), '  ✕ checkout adds tax', "    TypeError: Cannot read properties of undefined (reading 'rate')", '        at total (src/cart.js:12:9)', 'Tests: 1 failed, 600 passed, 601 total'].join('\n');
  const t = await x.run(id, 'Why did this fail?', { source: { name: 'test.log', text: log } }); assert.equal(t.status, 'done'); const got = all(x.seen.at(-1)); assert.match(got, /reading 'rate'/); assert.match(got, /Shortened by Kyber/); assert.doesNotMatch(got, /part 300 works/);
  const w = await x.mk({ name: 'Wren', role: 'writer', goal: 'Write stories' }, { tools: ['web_search', 'ask_advisor', 'see_page'], toolset: 2, memoryEnabled: true, budget: 40 }); await x.run(w, 'Write each part of a short story'); assert.deepEqual(names(x.seen.find(b => /Write each part/.test(all(b)))).sort(), ['ask_advisor', 'search_chats']);
});
