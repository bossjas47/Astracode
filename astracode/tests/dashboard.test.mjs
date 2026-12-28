// make_dashboard: ไฟล์ Excel → หน้าที่แตะแล้วกรองทุกกราฟ และจุดที่ควรตรวจดู · ตัวเลขทุกตัวในเทสต์คิดแยกอีกทางหนึ่ง
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWorker, makeEnv, addPlan, addModel, fakeModel } from './helpers.mjs';
import { book, survey, wide } from './dashbooks.mjs';

await loadWorker(); await import('../src/worker.js');
const { runDevTool } = await import('../src/devtools.js'), { officeCtx, fitOffice, sameCard } = await import('../src/office.js'), { createAccountFile } = await import('../src/files.js'), { artifactTool, artSpec, artHint } = await import('../src/artifacts.js'), { readTable, dayOf } = await import('../src/dashread.js'), { core } = await import('../src/dashcore.js'), { bookOfText, planDash } = await import('../src/dash.js'), { dashSpec } = await import('../src/dashpage.js');

const setup = async (o = {}) => { const t = await makeEnv({}), u = await t.user(), put = (name, b) => createAccountFile(t.env, u, null, name, JSON.stringify(b)), made = new Map(), page = a => a.spec ? artSpec(t.env, u, a.spec) : artifactTool(t.env, u, null, a), kit = officeCtx(t.env, u, null, { made, page: o.free ? null : page, temp: !!o.temp, files: async () => o.files || {} }); return { t, u, put, run: a => runDevTool('make_dashboard', a, { env: t.env, uid: u.id, ...kit }), html: id => t.DB.raw.prepare('SELECT html FROM artifact_versions WHERE artifact_id=? ORDER BY ver DESC LIMIT 1').get(id).html }; };
const idOf = r => +/\[\[art:(\d+)\|/.exec(r.emit)[1], sum = (rows, f) => rows.reduce((s, r) => s + f(r), 0), dataOf = h => JSON.parse(/id="kd-data">([\s\S]*?)<\/script>/.exec(h)[1]), fmt = x => x.toLocaleString('en-US');

test('a sales sheet with only its file id: exact totals, the total row left out, planted faults found with their rows, names of customers kept out of the page', async () => {
  const { put, run, html } = await setup(), B = book(), f = await put('ขาย.xlsx', B.book), r = await run({ file_id: String(f.id) }); assert.ok(r.ok, r.result);
  assert.ok(r.result.includes(`ยอดขาย ${fmt(sum(B.rows, x => x.qty * x.price))} บาท`), r.result); assert.match(r.result, new RegExp(`${fmt(B.rows.length)} rows`)); assert.match(r.result, /ไม่นับแถวยอดรวม 1 แถว/);
  assert.match(r.result, new RegExp(`แถว ${B.big}: ยอดขาย`)); assert.match(r.result, /ถ้าพิมพ์ศูนย์เกิน/); assert.match(r.result, new RegExp(`1 แถวเหมือนแถวก่อนหน้าทุกช่อง \\(แถว ${B.twin}\\)`)); assert.match(r.result, /บางนา ใน มิ\.ย\. 2569: ยอดขาย [\d,]+ บาท ลด/); assert.match(r.result, /ไม่มีข้อมูล 3 วันที่ปกติมี: 13 เม\.ย\. 2569 ถึง 15 เม\.ย\. 2569/);
  const h = html(idOf(r)); assert.match(r.result, /Left out because they may name people: ชื่อลูกค้า, เบอร์โทร/); assert.ok(!h.includes('ลูกค้า 1') && !/08\d{8}/.test(h)); assert.equal(r.n, dataOf(h).odd.length); assert.ok(!/<script[^>]+src=/.test(h));
});
test('the calculator of the page gives the same figures as a count by hand, for every filter', async () => {
  const B = book(), { D } = planDash(B.book, { metrics: [{ col: 'ยอดขาย' }, { col: 'เลขที่บิล', how: 'distinct' }, { col: '[ยอดขาย (บาท)]-[ต้นทุน (บาท)]', how: 'ratio', of: 'ยอดขาย', label: 'อัตรากำไร' }], charts: ['month', 'สาขา', 'สินค้า', 'weekday'] }, { name: 'a', ver: 1 }), K = core(D), dim = n => D.dims.findIndex(d => d.name === n), at = (n, v) => D.dims[dim(n)].d.indexOf(v);
  const S = B.rows.filter(r => r.shop === 'สยาม'), R = K.pick({ t: [], d: { [dim('สาขา')]: [at('สาขา', 'สยาม')] }, w: [], off: [] }); assert.equal(K.total(D.met[0], R), sum(S, x => x.qty * x.price)); assert.equal(K.total(D.met[1], R), new Set(S.map(x => x.bill)).size); const rev = sum(S, x => x.qty * x.price); assert.ok(Math.abs(K.total(D.met[2], R) - (rev - sum(S, x => x.cost)) / rev * 100) < 1e-6);
  const g = K.group(D.met[0], dim('สินค้า'), { t: [], d: { [dim('สาขา')]: [at('สาขา', 'สยาม')] }, w: [], off: [] }); for (const x of g) assert.equal(x.v, sum(S.filter(r => r.item === K.name(dim('สินค้า'), x.k)), r => r.qty * r.price)); assert.ok(g.every((x, i) => !i || g[i - 1].v >= x.v));
  const months = K.group(D.met[0], 't', {}, 'month'); assert.equal(months.length, 6); assert.equal(sum(months, x => x.v), sum(B.rows, x => x.qty * x.price)); assert.equal(sum(K.group(D.met[0], 'w', {}), x => x.v), sum(B.rows, x => x.qty * x.price));
});
test('dates: serial numbers, Thai years, month names, month first or day first decided by the column', () => {
  const ser = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5 + 25569; for (const v of ['5/6/2569', '5/6/2026', '5 มิ.ย. 2569', '5 มิถุนายน 2569', '2026-06-05', '5 Jun 2026', ser(2026, 6, 5)]) assert.equal(dayOf(v).d, ser(2026, 6, 5) - 25569, String(v)); assert.equal(dayOf('ไม่ทราบ'), null);
  const T = readTable({ sheets: [{ name: 'S', rows: [['Date', 'Sales'], ...Array.from({ length: 20 }, (_, i) => [`6/${i + 1}/2026`, i + 1])] }] }), d = T.cols[0]; assert.equal(d.kind, 'date'); assert.equal(d.v[19] - d.v[0], 19); // เดือนขึ้นก่อน เพราะมีวันที่ 13 ขึ้นไปอยู่ในช่องที่สอง
});
test('a sheet with one month in each column is counted per month, and its own totals are not counted twice', async () => {
  const { put, run, html } = await setup(), W = wide(), f = await put('งบ.xlsx', W.book), r = await run({ file_id: String(f.id) }); assert.ok(r.ok, r.result); assert.ok(r.result.includes(fmt(W.total)), r.result); assert.match(r.result, /by เดือน: ม\.ค\. /); assert.match(r.result, /1,310 ต่ำกว่าค่ากลางของ ค่าน้ำ/); assert.match(r.result, /พิมพ์ตัวเลขตกไปหนึ่งหลัก/); const D = dataOf(html(idOf(r))); assert.equal(D.dims.length, 3);
});
test('a survey: scores are averaged, not added up, in the language of the sheet, and nothing is called odd without reason', async () => {
  const { put, run } = await setup(), f = await put('survey.xlsx', survey()), r = await run({ file_id: String(f.id) }); assert.ok(r.ok, r.result); assert.match(r.result, /Average satisfaction 3/); assert.match(r.result, /UNUSUAL \(0\)/); assert.doesNotMatch(r.result, /[ก-ฮ]/);
});
test('changing a dashboard: only the id and the change; the rest stays; the artifact tool gives the settings instead of the whole page', async () => {
  const { t, u, put, run, html } = await setup(), B = book(), f = await put('ขาย.xlsx', B.book), a = await run({ file_id: String(f.id), title: 'ยอดขายครึ่งปี', charts: ['สาขา'] }), id = idOf(a); const b = await run({ id, charts: ['สาขา', 'สินค้า'] }); assert.ok(b.ok, b.result); assert.equal(idOf(b), id);
  const D = dataOf(html(id)); assert.equal(D.title, 'ยอดขายครึ่งปี'); assert.equal(D.charts.length, 2); assert.deepEqual(dashSpec(html(id)).charts, ['สาขา', 'สินค้า']); const x = await artifactTool(t.env, u, null, { id, read: true }); assert.ok(x.result.length < 1500); assert.match(x.result, new RegExp(`make_dashboard with id=${id}`));
  const again = await run({ file_id: String(f.id), title: 'ยอดขาย' }); assert.equal(idOf(again), id, 'made again in the same answer: a new version, not a second page'); const two = sameCard('ก่อน' + a.emit + 'หลัง', b.emit); assert.equal((two.out.match(/\[\[art:/g) || []).length, 1); assert.equal((await run({ id: id + 50, charts: ['สาขา'] })).ok, false);
  assert.match(artHint(`[artifact id=${id} v2: ยอดขาย]`), /saved page/);
});
test('without saved pages (trial plan, temporary chat) the figures still come, and a wrong column name is answered with the real ones', async () => {
  const s = await setup({ free: true }), B = book(), f = await s.put('ขาย.xlsx', B.book), r = await s.run({ file_id: String(f.id) }); assert.ok(r.ok, r.result); assert.equal(r.emit, ''); assert.match(r.result, /No page was saved \(pages need a monthly plan\)/); assert.ok(r.result.includes(fmt(sum(B.rows, x => x.qty * x.price)))); assert.doesNotMatch(r.result, /undefined|null|NaN/);
  const w = await setup({ temp: true }), g = await w.put('ขาย.xlsx', B.book); assert.match((await w.run({ file_id: String(g.id) })).result, /this chat is temporary/);
  const e = await s.run({ file_id: String(f.id), metrics: [{ col: 'กำไรสุทธิ' }] }); assert.ok(!e.ok || /NOT DONE/.test(e.result), e.result); assert.match(e.result, /ยอดขาย \(บาท\)/); assert.equal((await s.run({ file_id: '99999' })).ok, false); assert.equal((await s.run({})).ok, false);
});
test('an attached CSV is read by its name, with commas, semicolons or tabs, and a file cut short says so on the page', async () => {
  const csv = sep => ['วันที่', 'สาขา', 'ยอดขาย'].join(sep) + '\n' + Array.from({ length: 30 }, (_, i) => [`${1 + i % 28}/3/2569`, ['อารีย์', 'สยาม'][i % 2], 100 + i].join(sep)).join('\n'); for (const sep of [',', ';', '\t']) assert.equal(bookOfText(csv(sep)).sheets[0].rows[5][2], 104, JSON.stringify(sep)); assert.equal(bookOfText('ข้อความธรรมดา\nไม่มีตาราง'), null);
  const s = await setup({ files: { 'ขาย.csv': csv(','), 'ยาว.csv': csv(',') + '\n…(ไฟล์ยาวเกิน ตัดเหลือ 100,000 ตัวอักษรแรก)' } }), r = await s.run({ file_id: 'ขาย.csv' }); assert.ok(r.ok, r.result); assert.ok(r.result.includes(fmt(30 * 100 + 435))); assert.match((await s.run({ file_id: 'ยาว.csv' })).result, /นับเฉพาะส่วนต้นของไฟล์/);
});
test('text of the file cannot become code in the page', async () => {
  const bad = '</script><img src=x onerror=alert(1)>', { put, run, html } = await setup(), f = await put('x.xlsx', { sheets: [{ name: bad, rows: [['สาขา' + bad, 'ยอดขาย'], ...Array.from({ length: 12 }, (_, i) => [i % 2 ? bad : 'ก', i + 1])] }] }), r = await run({ file_id: String(f.id), title: bad }); assert.ok(r.ok, r.result); assert.ok(!html(idOf(r)).includes('<img src=x'));
});
test('offered for a table and words about charts or trends, not for a table alone or charts alone', () => {
  const f = (asked, all = asked) => fitOffice({ asked, all }).includes('make_dashboard'), X = '\n[[file:ขาย.xlsx]]\nก,ข\n[[/file]]'; for (const s of ['ทำแดชบอร์ดให้หน่อย', 'ช่วยวิเคราะห์ยอดขาย', 'ขอกราฟรายเดือน', 'ดูแนวโน้มให้ที', 'make a dashboard', 'show me the trends']) { assert.ok(f(s + X), s); assert.ok(!f(s), s + ' (no file)'); } assert.ok(!f('แปลหัวตารางเป็นอังกฤษ' + X)); assert.ok(!f('สวัสดี' + X));
});
test('in a chat: the page is saved, its card stands in the answer, and the step says how many things to check', async () => {
  const B = book(), seen = [], say = (res, delta, finish) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end([{ choices: [{ delta }] }, { choices: [{ delta: {}, finish_reason: finish }], usage: { prompt_tokens: 10, completion_tokens: 5 } }].map(x => 'data: ' + JSON.stringify(x) + '\n\n').join('') + 'data: [DONE]\n\n'); }; let fid = 0;
  const srv = await fakeModel((q, res, body) => { if (!body.tools?.length && seen.length) return say(res, { content: 'ชื่อเรื่อง' }, 'stop'); seen.push(body); if (seen.length > 1) return say(res, { content: 'ยอดขายรวมดูในหน้านี้ครับ' }, 'stop'); say(res, { tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'make_dashboard', arguments: JSON.stringify({ file_id: String(fid) }) } }] }, 'tool_calls'); });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: srv.url }), plan = addPlan(t.DB, { price: 749, models: [m.id] }), u = await t.user(); t.DB.raw.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 9 * 864e5, u.id); fid = (await createAccountFile(t.env, u, null, 'ขาย.xlsx', JSON.stringify(B.book))).id;
  const c = Number(t.DB.raw.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,?)').run(u.id, 'x', Date.now()).lastInsertRowid), r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { chat_id: c, model_id: m.id, text: `ทำแดชบอร์ดยอดขายจากไฟล์นี้\n[[file:ขาย.xlsx]]\n[ไฟล์นี้บันทึกในบัญชีแล้ว file_id=${fid}]\nวันที่,ยอดขาย\n[[/file]]` } }), out = await r.text(); await Promise.all(t.ctx.pending); srv.close();
  assert.equal(r.status, 200, out.slice(0, 300)); assert.ok(seen[0].tools.some(x => x.function.name === 'make_dashboard'), 'offered'); const msg = t.DB.raw.prepare("SELECT content, work FROM messages WHERE chat_id=? AND role='assistant'").get(c); assert.match(msg.content, /\[\[art:\d+\|1\|/); const step = JSON.parse(msg.work); const s = (step.s || step.steps || step).find(x => x.k === 'dash'); assert.equal(s.st, 'ok', JSON.stringify(s)); assert.ok(s.n >= 4); assert.ok(s.charts >= 3);
});
