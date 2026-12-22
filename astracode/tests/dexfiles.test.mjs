// ไฟล์โค้ดยาวในคำตอบของขั้นหนึ่ง ต้องถึงขั้นถัดไปครบ (เดิมถูกตัดที่รายงาน 6,000 ตัวและยุบช่องว่าง)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeFiles, PROMPT } from '../src/dex.js';

const page = '<!doctype html>\n<html>\n  <body>\n' + Array.from({ length: 600 }, (_, i) => `    <p data-book="${i}">Book ${i}</p>`).join('\n') + '\n  <a href="https://www.gutenberg.org/ebooks/215">Read</a>\n  </body>\n</html>';

test('codeFiles keeps long fenced blocks whole and skips short ones and the dex block', () => {
  const text = 'Here is the site.\n```html\n' + page + '\n```\nShort: ```js\nx()\n```\n```dex\n{"cards":[]}\n```';
  const f = codeFiles(text);
  assert.equal(f.length, 1);
  assert.equal(f[0].name, 'index.html');
  assert.equal(f[0].content, page + '\n');
  assert.equal(f[0].cut, false);
  assert.deepEqual(codeFiles('no code here'), []);
  // ฉบับแก้ในคำตอบเดียวกันแทนฉบับแรก · หน้าอื่นที่ใช้ CSS ร่วมกันยังเป็นไฟล์แยก · ชื่อไฟล์ที่โมเดลบอกใช้ตามนั้น
  const web = (title, script) => `<!doctype html>\n<html><head><title>${title}</title>\n${Array.from({ length: 60 }, (_, i) => `<style>.c${i}{color:#00${10 + i}}</style>`).join('\n')}\n</head><body>\n<script>\n${script}\n</script>\n</body></html>`, fence = (h, info = '') => '```html' + info + '\n' + h + '\n```\n';
  const fixed = codeFiles(fence(web('Shop', 'let a = ;')) + 'Fixed the missing value.\n' + fence(web('Shop', 'let a = 1;'))); assert.equal(fixed.length, 1); assert.equal(fixed[0].name, 'index.html'); assert.match(fixed[0].content, /let a = 1;/);
  const two = codeFiles(fence(web('Shop', 'x')) + fence(web('About us', 'y'))); assert.deepEqual(two.map(f => f.name), ['index.html', 'file2.html']);
  const named = codeFiles(fence(web('Shop', 'x'), ' file=index.html') + fence(web('Shop', 'y'), ' file=about.html') + fence(web('Shop', 'z'), ' file=about.html')); assert.deepEqual(named.map(f => [f.name, /\n([xyz])\n/.exec(f.content)[1]]), [['index.html', 'x'], ['about.html', 'z']]);
});

test('the next step sees the full file, with its line breaks, after the clipped report', () => {
  const report = 'Built the store.\n```html\n' + page + '\n```';
  const prior = [{ who: 'Astra', report, list: codeFiles(report) }];
  const p = PROMPT({ name: 'Helium', goal: 'Check the store', role: 'content', kind: 'connectors', watch: '' }, { job: { title: 'Shop', ask: 'Build a shop' }, prior, text: 'Check every link' });
  assert.match(p, /Astra: Built the store\. \[file attached below\]/);
  assert.match(p, /--- Astra: index\.html ---\n<!doctype html>\n<html>/);
  assert.ok(p.includes('<p data-book="599">Book 599</p>'), 'end of the file reaches the prompt');
  assert.ok(p.includes('gutenberg.org/ebooks/215'));
});

test('files over the per-step budget are named but left out', () => {
  const big = 'x'.repeat(119000);
  const mk = n => ({ who: 'A' + n, report: 'r', list: [{ name: 'index.html', content: big, cut: false }] });
  const p = PROMPT({ name: 'Q', goal: 'g', kind: 'connectors', watch: '' }, { job: { title: 't', ask: 'a' }, prior: [mk(1), mk(2)], text: 'go' });
  assert.match(p, /--- A1: index\.html ---/);
  assert.match(p, /--- A2: index\.html \(cut short\) ---/);
});

// Dex ที่ตั้งค่าใน Studio: ผลของขั้นก่อนหน้าที่ยาวเกิน 20,000 ตัว ต้องไม่ทำให้ขั้นถัดไปล้ม ("Studio prompt unavailable")
test('a Studio-configured Dex gets the full earlier file instead of failing on size', async t => {
  const { makeEnv } = await import('./helpers.mjs');
  const { compileSaved } = await import('../src/dexcreative.js');
  const app = await makeEnv(), db = app.DB.raw;
  db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('opendex','all')").run();
  const owner = await app.user({ role: 'admin' });
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected fetch'); });
  const r = await app.json('/api/dex/studio', { method: 'POST', body: { config: { name: 'Checker', goal: 'Check the store', custom: 'Be exact.' } }, cookie: owner.cookie });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const row = db.prepare('SELECT * FROM dexes WHERE id=?').get(r.data.id);
  const big = page + '\n' + Array.from({ length: 900 }, (_, i) => `<!-- line ${i} -->`).join('\n');
  const report = 'Built the store.\n```html\n' + big + '\n```';
  assert.ok(report.length > 20000);
  const c = await compileSaved(app.env, owner.id, row, { text: 'Check every link', job: { title: 'Shop', ask: 'Build a shop' }, prior: [{ who: 'Astra', report, list: codeFiles(report) }] });
  assert.match(c.userText, /--- Astra: index\.html ---/);
  assert.ok(c.userText.includes('<!-- line 899 -->'), 'end of the file reaches the prompt');
  assert.ok(c.userText.includes('Check every link'));
});

// ทางจริงทั้งงาน: ขั้นแรกส่งไฟล์ HTML ยาวกว่า 20,000 ตัว ขั้นถัดไป (ทั้ง Dex ธรรมดาและ Dex ที่ตั้งใน Studio) ต้องได้รับครบและไม่ล้ม
test('a team job hands a long HTML file to the next steps through the real chat path', async tt => {
  const { makeEnv, addPlan, addModel, fakeModel } = await import('./helpers.mjs');
  const seen = []; let next = () => 'ok\n```dex\n[]\n```';
  const fm = await fakeModel((q, res, body) => { seen.push(body); fm.sse(res, next()); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const builder = (await j('/api/dex', { method: 'POST', body: { name: 'Builder', goal: 'g', kind: 'apps', budget: 40 } })).data.id;
  const studio = await j('/api/dex/studio', { method: 'POST', body: { config: { name: 'Checker', goal: 'Check the page', model: String(m.id), custom: 'Be exact.', budget: 40 } } });
  assert.equal(studio.status, 201, JSON.stringify(studio.data));
  const lead = (await j('/api/dex', { method: 'POST', body: { name: 'Lead', role: 'lead', goal: 'g', kind: 'apps', budget: 60 } })).data.id;
  next = () => 'Plan.\n```dex\n{"title":"Shop","plan":[{"task":"Build the page","to":"Builder","est":5},{"task":"Check the page","to":"Checker","est":5}]}\n```';
  await j('/api/dex/' + lead + '/run', { method: 'POST', body: { text: 'Build a shop' } });
  const job = (await j('/api/dex')).data.jobs[0];
  const big = page + '\n' + Array.from({ length: 1500 }, (_, i) => `<!-- line ${i} -->`).join('\n');
  const steps = ['Built it.\n```html\n' + big + '\n```\n```dex\n[]\n```', 'All six links work.\n```dex\n[]\n```', 'The team built and checked the page.\n```dex\n[]\n```'];
  next = () => steps.shift();
  const s = await j('/api/dex/job/' + job.id, { method: 'POST', body: { action: 'start' } });
  assert.equal(s.status, 200, JSON.stringify(s.data));
  const done = (await j('/api/dex')).data.jobs[0];
  assert.deepEqual(done.steps.map(x => x.status), ['done', 'done', 'done'], JSON.stringify(t.DB.raw.prepare("SELECT status, report FROM dex_items WHERE kind='task' ORDER BY id").all()));
  const checker = seen.map(b => JSON.stringify(b.messages)).find(x => x.includes('Check the page') && x.includes('line 1499'));
  assert.ok(checker, 'the Studio-configured checker saw the end of the long file');
});

// ตัวรันหายกลางงาน: งานค้าง 'working' เกิน 15 นาที ต้องกลับเข้าคิวและทำต่อได้จาก cron 5 นาที
test('a task left working by a lost runner is queued again and finished', async tt => {
  const { makeEnv, addPlan, addModel, fakeModel } = await import('./helpers.mjs');
  const { recoverTasks } = await import('../src/dex.js');
  let calls = 0;
  const fm = await fakeModel((q, res) => { calls++; fm.sse(res, 'Done.\n```dex\n[]\n```'); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  const id = (await j('/api/dex', { method: 'POST', body: { name: 'Builder', goal: 'g', kind: 'apps', budget: 40 } })).data.id;
  await j('/api/dex/' + id + '/run', { method: 'POST', body: { text: 'Build the page' } });
  const task = t.DB.raw.prepare("SELECT id FROM dex_items WHERE kind='task' ORDER BY id DESC").get();
  assert.ok(task); const before = calls;
  const old = Date.now() - 20 * 60e3;
  t.DB.raw.prepare("UPDATE dex_items SET status='working', started_at=?, created_at=?, report=NULL WHERE id=?").run(old, old, task.id);
  t.DB.raw.prepare('UPDATE dexes SET busy=NULL WHERE id=?').run(id);
  await recoverTasks(t.env);
  assert.equal(t.DB.raw.prepare('SELECT status FROM dex_items WHERE id=?').get(task.id).status, 'done');
  assert.equal(calls, before + 1);
});
