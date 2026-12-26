// OpenDex: Dex ที่ตั้งโมเดลรูปต้องคิดด้วยโมเดลข้อความ · บันทึกใน Studio ครั้งแรกเครื่องมือไม่หาย · ขั้นที่ล้มของงานทีมทำใหม่ได้ (24 ธ.ค. 2569)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, addModel, fakeModel } from './helpers.mjs';
import { enErr, recoverTasks } from '../src/dex.js';

const OK = 'ok\n```dex\n{"cards":[]}\n```', PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
async function setup(tt, first = () => OK) {
  let next = first; const seen = [], drawn = [];
  const fm = await fakeModel((q, res, body) => {
    if (q.url.endsWith('/images/generations')) { drawn.push(body); res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ data: [{ b64_json: PNG }] })); }
    if (String(body.messages.at(-1).content).startsWith('User: ')) return fm.sse(res, 'no'); // ตัวตัดสินว่าต้องค้นเว็บไหม ไม่ใช่งานของ Dex
    seen.push(body); const r = next(body); if (typeof r === 'number') { res.writeHead(r, { 'content-type': 'application/json' }); return res.end('{}'); } fm.sse(res, r);
  }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k', TAVILY_KEY: 'k' }), raw = t.DB.raw;
  const m = addModel(t.DB, { name: 'Writer 1', provider: 'openai', api_model: 'gpt-5.6', base_url: fm.url, effort: 'openai' }), pic = addModel(t.DB, { name: 'Picture 1', provider: 'image', api_model: 'img-x', base_url: fm.url });
  const plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id, pic.id], limit_4h: 500, limit_week: 5000 }), u = await t.user();
  for (const [k, v] of Object.entries({ opendex: 'all', search_enabled: '1', image_enabled: '1', image_model: 'img-x', image_key_name: 'K', image_base_url: fm.url, image_cost: '0.5' })) raw.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(k, v);
  raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  const j = (p, method = 'GET', body) => t.json('/api/dex' + p, { cookie: u.cookie, ...(method === 'GET' ? {} : { method, body }) });
  const mk = async b => (await j('', 'POST', { goal: 'g', kind: 'apps', budget: 40, ...b })).data.id, row = id => raw.prepare('SELECT * FROM dexes WHERE id=?').get(id);
  return { t, u, m, pic, raw, j, mk, row, seen, drawn, set: f => { next = f; } };
}
// Dex ที่บันทึกใน Studio แล้วสั่งทำรูปด้วยบล็อก ```image (มีวิธีใช้อยู่ในคำสั่งระบบ) แทนเครื่องมือ generate_image
const tools = b => [...new Set([...(b.tools || []).map(x => x.function?.name), /```image/.test(JSON.stringify(b.messages[0])) ? 'generate_image' : ''])].filter(n => ['web_search', 'web_fetch', 'generate_image'].includes(n)).sort();

test('a Dex set to a picture model thinks with a text model and still makes its picture', async tt => {
  const x = await setup(tt), id = await x.mk({ name: 'Designer', role: 'design', model: String(x.pic.id) });
  assert.equal(x.row(id).model, 'auto', 'a new Designer is stored on Auto');
  x.raw.prepare('UPDATE dexes SET model=? WHERE id=?').run(String(x.pic.id), id); // แถวที่สร้างก่อนแก้
  assert.equal((await x.j('')).data.dexes[0].model, 'auto', 'the page shows what is really used');
  assert.equal((await x.j('/' + id)).data.dex.model, 'auto');
  assert.equal((await x.j(`/${id}/studio`)).data.config.model, 'auto');
  x.set(() => 'The page is ready.\n```html\n<!DOCTYPE html><h1>Cafe</h1>' + '<p>Fresh coffee every day.</p>'.repeat(60) + '\n```\n```image sq\nA coffee cup on wood\n```\n```dex\n{"cards":[]}\n```');
  assert.equal((await x.j(`/${id}/run`, 'POST', { text: 'Write the landing page of a cafe and make its hero image' })).data.status, 'done');
  assert.equal(x.seen.length, 1); assert.match(JSON.stringify(x.seen[0].messages), /landing page of a cafe/);
  assert.equal(x.drawn.length, 1, 'one picture'); assert.match(x.drawn[0].prompt, /^A coffee cup on wood/); assert.doesNotMatch(x.drawn[0].prompt, /landing page/, 'the task itself is never sent as a picture');
  assert.match(x.raw.prepare("SELECT files FROM dex_items WHERE kind='task'").get().files, /index\.html/);
  assert.equal((await x.j(`/${id}/studio`, 'PUT', { baseRev: 0, config: { tone: 'warm' } })).status, 200, 'Studio can be saved');
  assert.equal(x.row(id).model, 'auto');
});

test('the first save in Studio keeps the tools and connected apps the Dex already used', async tt => {
  const x = await setup(tt), id = await x.mk({ name: 'Rae', role: 'research', model: String(x.m.id) }), run = () => x.j(`/${id}/run`, 'POST', { text: 'Compare three shops' });
  x.raw.prepare("INSERT INTO mcp_servers (user_id,name,url,enabled,tools_json,created_at) VALUES (?,'Mail','https://mail.example/mcp',1,?,1)").run(x.u.id, JSON.stringify([{ name: 'read_mail', description: 'Read mail', inputSchema: { type: 'object', properties: {} } }]));
  await run(); const before = tools(x.seen.at(-1)); assert.deepEqual(before, ['generate_image', 'web_fetch', 'web_search']);
  const s = (await x.j(`/${id}/studio`)).data; assert.deepEqual(s.config.tools.filter(n => before.includes(n)).sort(), before, 'Studio ticks what is in use');
  assert.equal((await x.j(`/${id}/studio`, 'PUT', { baseRev: s.rev, config: { tone: 'warm' } })).status, 200);
  const mail = b => (b.tools || []).some(t => /read_mail/.test(t.function?.name)); assert.ok(mail(x.seen.at(-1)));
  await run(); assert.deepEqual(tools(x.seen.at(-1)), before); assert.ok(mail(x.seen.at(-1)), 'and can still be used');
  assert.equal((await x.j(`/${id}/studio`)).data.config.connectors.length, 1, 'the connected app stays on');
  const now = (await x.j(`/${id}/studio`)).data; assert.equal((await x.j(`/${id}/studio`, 'PUT', { baseRev: now.rev, config: { tools: [] } })).status, 200); // ผู้ใช้เอาออกเอง = ไม่มีจริง
  await run(); assert.deepEqual(tools(x.seen.at(-1)), []);
});

async function team(tt, steps = ['Write the page', 'Write the captions']) {
  const x = await setup(tt), a = await x.mk({ name: 'Fin', role: 'design' }), lead = await x.mk({ name: 'Lead', role: 'lead', budget: 60 });
  x.set(() => 'Plan.\n```dex\n' + JSON.stringify({ title: 'Cafe', plan: steps.map(s => ({ task: s, to: 'Fin', est: 2 })) }) + '\n```');
  await x.j(`/${lead}/run`, 'POST', { text: 'Open a cafe site and post about it' });
  const id = x.raw.prepare('SELECT id FROM dex_jobs').get().id, all = () => x.raw.prepare("SELECT * FROM dex_items WHERE kind='task' AND job_id=? ORDER BY id").all(id);
  return { ...x, fin: a, lead, id, all, job: () => x.raw.prepare('SELECT * FROM dex_jobs WHERE id=?').get(id), st: () => all().map(s => s.status), act: (action, more) => x.j('/job/' + id, 'POST', { action, ...more }), said: () => x.raw.prepare('SELECT body FROM dex_msgs WHERE who=0 ORDER BY id DESC LIMIT 1').get().body };
}
const page = b => /Write the page/.test(b.messages.at(-1).content) && !/Every step of the job is finished/.test(b.messages.at(-1).content);

test('failed steps of a team job run again, finished ones do not, and the Lead sums up again', async tt => {
  const x = await team(tt); x.set(b => page(b) ? 400 : OK);
  await x.act('start'); assert.deepEqual(x.st(), ['failed', 'done', 'done']); assert.equal(x.job().status, 'done');
  const note = x.raw.prepare("SELECT body FROM dex_msgs WHERE kind='note' ORDER BY id DESC LIMIT 1").get().body; assert.match(note, /^This run failed: The model could not answer right now/);
  const bad = x.all()[0], live = (await x.j('/live/' + bad.id)).data.task; assert.equal(live.job_id, x.id); assert.match(live.why, /could not answer/);
  const n = x.seen.length, was = x.job().done_at; x.set(() => OK);
  const r = await x.act('retry'); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.deepEqual(x.st(), ['done', 'done', 'done']);
  assert.equal(x.seen.length - n, 2, 'the failed step and a new summary, nothing else'); assert.match(x.seen.at(-1).messages.at(-1).content, /Every step of the job is finished/);
  assert.equal(x.said(), 'Try the failed steps again.'); assert.equal(x.job().status, 'done'); assert.ok(x.job().done_at >= was);
  assert.equal((await x.j('/live/' + bad.id)).data.task.why, null);
  assert.equal((await x.act('retry')).status, 409, 'nothing left to run again');
});

test('one failed step can be run again from its own button, and another failure costs no new summary', async tt => {
  const x = await team(tt); x.set(b => page(b) ? 400 : OK); await x.act('start');
  const id = x.all()[0].id, sum = x.all()[2]; let n = x.seen.filter(b => !page(b)).length;
  assert.equal((await x.j('/item/' + id, 'POST', { action: 'retry' })).data.status, 'failed'); assert.equal(x.seen.filter(b => !page(b)).length, n, 'still failing: the Lead is not asked again');
  assert.equal(x.job().status, 'done'); assert.equal(x.all()[2].done_at, sum.done_at);
  x.set(() => OK); assert.equal((await x.j('/item/' + id, 'POST', { action: 'retry' })).data.status, 'done'); assert.equal(x.said(), 'Try this step again: Write the page');
  assert.deepEqual(x.st(), ['done', 'done', 'done']); assert.equal((await x.j('/item/' + id, 'POST', { action: 'retry' })).status, 409);
});

test('a job the user stopped can go on, and other states say why not', async tt => {
  const x = await team(tt); assert.equal((await x.act('retry')).status, 409, 'not started yet');
  x.set(b => { if (page(b)) x.raw.prepare("UPDATE dex_jobs SET status='stopped', note='user' WHERE id=?").run(x.id), x.raw.prepare("UPDATE dex_items SET status='stopped' WHERE job_id=?").run(x.id); return OK; });
  await x.act('start'); assert.deepEqual(x.st(), ['done', 'stopped'], 'the step that was being written is kept'); x.set(() => OK);
  assert.equal((await x.j('/item/' + x.all()[1].id, 'POST', { action: 'retry' })).status, 409, 'a stopped job goes on as a whole');
  assert.equal((await x.act('retry')).status, 200); assert.equal(x.said(), 'Continue this job.'); assert.deepEqual(x.st(), ['done', 'done', 'done']);
  x.raw.prepare("UPDATE dex_jobs SET status='stopped', note='cap' WHERE id=?").run(x.id); x.raw.prepare("UPDATE dex_items SET status='failed' WHERE id=?").run(x.all()[0].id);
  const r = await x.act('retry'); assert.equal(r.status, 409); assert.match(r.data.error, /เพดาน/);
  x.raw.prepare("UPDATE dex_jobs SET status='done', note=NULL WHERE id=?").run(x.id); x.raw.prepare('UPDATE dexes SET active=0 WHERE id=?').run(x.fin);
  assert.match((await x.act('retry')).data.error, /Resume/); assert.equal(x.all()[0].status, 'failed');
});

test('a job whose last step could not run still ends, also when the runner was lost before closing it', async tt => {
  const x = await team(tt, ['Write the page']); x.raw.prepare('UPDATE dexes SET active=0 WHERE id=?').run(x.fin); x.set(() => OK);
  await x.act('start'); assert.deepEqual(x.st(), ['stopped', 'done']); assert.equal(x.job().status, 'done');
  const old = Date.now() - 30 * 60e3; x.raw.prepare("UPDATE dex_jobs SET status='running', created_at=? WHERE id=?").run(old, x.id); x.raw.prepare("UPDATE dex_items SET done_at=? WHERE job_id=?").run(old, x.id);
  await recoverTasks(x.t.env); assert.equal(x.job().status, 'done');
  x.raw.prepare("UPDATE dex_jobs SET status='running' WHERE id=?").run(x.id); x.raw.prepare('UPDATE dex_items SET done_at=? WHERE job_id=?').run(old - 864e5, x.id);
  await recoverTasks(x.t.env); assert.equal(x.job().status, 'running', 'an old job is left alone: no surprise summary');
});

test('provider errors are told in a sentence, with the code kept', () => {
  assert.equal(enErr('แอดมิน: upstream 524: {}'), 'The provider took too long to answer (524). Try again.');
  assert.equal(enErr('แอดมิน: โมเดลไม่ตอบภายใน 90 วินาที'), 'The model did not answer within 90 seconds. Try again.');
  assert.match(enErr('ผู้ให้บริการคนเยอะ ลองใหม่ให้ 3 ครั้งแล้วยังไม่ได้ · แอดมิน: upstream 429: {"error":"slow down"}'), /busy right now \(429\)/);
  assert.equal(enErr('แอดมิน: upstream 400: bad size'), 'The provider refused the request (400): bad size'); assert.equal(enErr('แอดมิน: upstream 502: <html>'), 'The provider had a problem (502). Try again.');
  assert.equal(enErr('HTTP 500'), 'HTTP 500'); assert.equal(enErr('แอดมิน: socket closed'), 'socket closed');
});
