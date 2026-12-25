// งานเบื้องหลังของแชตและ Code (src/bg.js): AI ปล่อยงานไปทำพร้อมกัน ผู้ใช้คุยต่อได้ ผลกลับเข้าแชตเดิมแล้ว AI ทำต่อเอง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, makeEnv, readSSE } from './helpers.mjs';

const DAY = 864e5, SSE = { 'content-type': 'text/event-stream' };
/** Durable Object จำลองจากคลาส ChatRun ตัวจริง: หนึ่งตัวต่อชื่อ · alarm ของตัวเดียวกันไม่ซ้อนกัน (ตั้งใหม่ระหว่างทำ = ทำต่อหลังจบ) แบบ Cloudflare */
function runner(t) {
  const live = new Map(), all = [];
  const get = id => {
    if (!live.has(id)) { const m = new Map(), rec = { run: Promise.resolve() }; live.set(id, rec); rec.o = new t.worker.ChatRun({ storage: { get: async k => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async k => m.delete(k), setAlarm: async () => { all.push(rec.run = rec.run.then(() => new Promise(r => setTimeout(r, 1))).then(() => rec.o.alarm())); } } }, t.env); }
    return live.get(id).o;
  };
  t.env.CHATRUN = { idFromName: x => x, get: id => ({ fetch: (url, init) => get(id).fetch(new Request(url, init)) }) };
  return { names: () => [...live.keys()], evict: () => live.clear(), all };
}
/** รอจนไม่มีงานค้าง: งานหนึ่งจบแล้วอาจปล่อยงานต่อไปอีก */
async function settle(t, DO) { for (let n = -1; n !== t.ctx.pending.length + (DO?.all.length || 0);) { n = t.ctx.pending.length + (DO?.all.length || 0); await Promise.all([...t.ctx.pending, ...(DO?.all || [])]); } }
const until = async (ok, what = 'condition') => { for (let i = 0; i < 400; i++) { const v = await ok(); if (v) return v; await new Promise(r => setTimeout(r, 5)); } throw new Error('timeout: ' + what); };
const chunk = (s, delta, extra = {}) => s.write('data: ' + JSON.stringify({ choices: [{ delta, ...extra }] }) + '\n\n');
const end = (s, why = 'stop') => s.end('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: why }], usage: { prompt_tokens: 100, completion_tokens: 20 } }) + '\n\ndata: [DONE]\n\n');
const say = (s, text) => { s.writeHead(200, SSE); chunk(s, { content: text }); end(s); };
const use = (s, ...calls) => { s.writeHead(200, SSE); chunk(s, { tool_calls: calls.map(([name, args], index) => ({ index, id: 'c' + index + Math.random().toString(36).slice(2, 7), type: 'function', function: { name, arguments: JSON.stringify(args) } })) }); end(s, 'tool_calls'); };
const start = (title, instructions) => ['background', { action: 'start', title, instructions: instructions || `Research ${title} and report the full result.` }];
const lastOf = b => b.messages.at(-1), lastUser = b => String(b.messages.findLast(m => m.role === 'user').content), names = b => (b.tools || []).map(x => x.function.name), isWorker = b => b.messages.some(m => m.role === 'user' && /\[Background task/.test(String(m.content)));
/** โลกหนึ่งใบ: ผู้ใช้หนึ่งคน แพลนหนึ่งใบ โมเดลปลอมที่ตอบตาม answer(req, res, body) */
async function world(answer, { run = true, env = {}, balance = 0, limit = 1000 } = {}) {
  const f = await fakeModel((q, s, b) => answer(s, b, q)), t = await makeEnv({ K: 'k', NOTICE_MS: '1', BG_TICK: '5', ...env }), DO = run ? runner(t) : null;
  const m = addModel(t.DB, { name: 'GPT Test', base_url: f.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: limit, limit_week: limit }), u = await t.user({ balance }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + DAY, u.id);
  const all = (sql, ...a) => t.DB.raw.prepare(sql).all(...a), one = (sql, ...a) => t.DB.raw.prepare(sql).get(...a);
  const post = body => t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, ...body } }), get = path => t.json(path, { cookie: u.cookie }).then(r => r.data);
  const send = async body => { const r = await post(body); assert.equal(r.status, 200, r.status === 200 ? '' : await r.clone().text()); const ev = await readSSE(r); return { ev, cid: ev.find(e => e.chat_id)?.chat_id, text: ev.map(e => e.t || '').join('') }; };
  return { f, t, DO, m, p, u, all, one, post, get, send, settle: () => settle(t, DO), close: async () => { await Promise.race([settle(t, DO).catch(() => {}), new Promise(r => setTimeout(r, 1500))]); f.close(); }, project(files = {}) {
    const now = Date.now(), pid = Number(t.DB.raw.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?)').run(u.id, 'Shop', now, now).lastInsertRowid);
    for (const [k, v] of Object.entries(files)) t.DB.raw.prepare('INSERT INTO project_files (project_id,path,content,updated_at) VALUES (?,?,?,?)').run(pid, k, v, now - 60e3); return pid; } };
}

for (const run of [true, false]) test(`two tasks run side by side, their results come back in one message and the AI goes on by itself (${run ? 'Durable Object' : 'no Durable Object'})`, async () => {
  const w = await world((s, b) => {
    if (isWorker(b)) return say(s, /Prices/.test(lastUser(b)) ? 'Price list: shirts 199 baht, trousers 349 baht. Source: https://a.test' : 'Three shops found: Alpha, Beta and Gamma.');
    if (lastUser(b).startsWith('[ผลงานเบื้องหลัง]')) return say(s, 'สรุปให้แล้ว: เสื้อ 199 บาท มีสามร้าน');
    if (lastOf(b).role === 'tool') return say(s, 'เริ่มให้แล้วสองงาน คุยเรื่องอื่นต่อได้เลย');
    use(s, start('Prices'), start('Shops'));
  }, { run });
  try {
    const a = await w.send({ text: 'หาราคาและร้าน ทำเบื้องหลังนะ' }); assert.match(a.text, /\[\[bg:1\|Prices\]\][\s\S]*\[\[bg:2\|Shops\]\][\s\S]*เริ่มให้แล้วสองงาน/); assert.equal(a.ev.filter(e => e.done).length, 1);
    await w.settle();
    const msgs = w.all('SELECT role, content FROM messages WHERE chat_id=? ORDER BY id', a.cid); assert.deepEqual(msgs.map(x => x.role), ['user', 'assistant', 'user', 'assistant']);
    assert.match(msgs[2].content, /^\[ผลงานเบื้องหลัง\]\nWritten by Kyber/); assert.match(msgs[2].content, /\[\[bgres:1\|done\|\d+\|Prices\]\]\nPrice list: shirts 199[\s\S]*\[\[bgres:2\|done\|\d+\|Shops\]\]\nThree shops/); assert.match(msgs[3].content, /สรุปให้แล้ว/);
    const d = await w.get('/api/tasks?chat=' + a.cid); assert.deepEqual(d.tasks.map(x => [x.title, x.status, x.told]), [['Prices', 'done', 1], ['Shops', 'done', 1]]); assert.equal(d.turn, false); assert.equal(d.last, w.one('SELECT MAX(id) id FROM messages WHERE chat_id=?', a.cid).id); assert.ok(d.tasks[0].cost > 0 || d.tasks[0].cost === 0);
    const full = await w.get('/api/tasks/1'); assert.match(full.result, /shirts 199/); assert.match(full.prompt, /Research Prices/);
    // แชตที่งานรันอยู่ไม่โผล่ที่ไหน
    assert.deepEqual((await w.get('/api/chats')).map(c => c.id), [a.cid]); assert.equal(w.all("SELECT 1 FROM chats WHERE title LIKE '◆ %'").length, 2); assert.deepEqual(await w.get('/api/chats/search?q=shirts%20199').then(r => r.map(x => x.chat_id)), [a.cid]);
    // เครื่องมือ: คำตอบหลักมี background · งานเบื้องหลังไม่มี และไม่มีอะไรที่ต้องใช้หน้าเว็บ
    const main = w.f.hits.find(h => !isWorker(h.body)).body, sub = w.f.hits.find(h => isWorker(h.body)).body; assert.ok(names(main).includes('background')); assert.ok(names(main).includes('run_python')); for (const n of ['background', 'run_python', 'generate_image', 'save_memory']) assert.ok(!names(sub).includes(n), n); for (const n of ['todo_write', 'create_file', 'web_fetch']) assert.ok(names(sub).includes(n), n);
    const cont = w.f.hits.find(h => lastUser(h.body).startsWith('[ผลงานเบื้องหลัง]')).body; assert.match(lastUser(cont), /## Background task 1: Prices \(done, \d+ s\)/); assert.ok(!JSON.stringify(cont).includes('[[bg')); assert.ok(names(cont).includes('background')); assert.match(JSON.stringify(cont.messages), /background task 1 started: Prices/);
    assert.equal(w.all("SELECT 1 FROM rate WHERE key LIKE 'bgturn:%' OR key LIKE 'chatlock:%'").length, 0, 'every lock is given back'); assert.equal(w.all('SELECT 1 FROM usage').length, 4, 'each answer is billed once');
  } finally { await w.close(); }
});

test('three tasks run at a time, the next one starts when a place is free, and the user can keep talking meanwhile', async () => {
  const gates = [], open = () => gates.splice(0).forEach(g => g()); let top = 0, now = 0;
  const w = await world(async (s, b) => {
    if (isWorker(b)) { top = Math.max(top, ++now); await new Promise(r => gates.push(r)); now--; return say(s, 'Result of ' + lastUser(b).match(/Research (\w+)/)[1] + ', all of it.'); }
    if (lastUser(b).startsWith('[ผลงานเบื้องหลัง]')) return say(s, 'ครบสี่งานแล้ว'); if (/เรื่องอื่น/.test(lastUser(b))) return say(s, 'ได้เลย');
    if (lastOf(b).role === 'tool') return say(s, 'ปล่อยไปแล้ว'); use(s, start('A'), start('B'), start('C'), start('D'), start('E'));
  });
  try {
    const a = await w.send({ text: 'ทำสี่เรื่อง' }); const tools = w.f.hits[1]?.body.messages || w.f.hits.find(h => lastOf(h.body).role === 'tool').body.messages;
    const results = (w.f.hits.find(h => !isWorker(h.body) && lastOf(h.body).role === 'tool').body.messages || tools).filter(x => x.role === 'tool').map(x => x.content); assert.match(results[0], /Task 1 is running/); assert.match(results[3], /Task 4 is waiting in line/); assert.match(results[4], /at most 4 background tasks/);
    await until(() => gates.length === 3, 'three running'); assert.deepEqual((await w.get('/api/tasks?chat=' + a.cid)).tasks.map(x => x.status), ['running', 'running', 'running', 'queued']);
    const c = await w.send({ text: 'คุยเรื่องอื่นก่อน', chat_id: a.cid }); assert.equal(c.text.trim(), 'ได้เลย'); // คุยต่อในแชตเดิมระหว่างที่งานยังทำอยู่
    const q = w.f.hits.find(h => /เรื่องอื่น/.test(lastUser(h.body))).body; assert.match(lastUser(q), /\[Kyber: background tasks of this chat still at work: 1 "A" \(running, \d+ s\); 2 "B"[\s\S]*4 "D" \(queued/); assert.ok(!w.one("SELECT content FROM messages WHERE content LIKE 'คุยเรื่องอื่น%'").content.includes('still at work'), 'the note is not saved');
    open(); await until(() => gates.length === 1, 'the fourth'); assert.equal(w.one("SELECT COUNT(*) n FROM messages WHERE content LIKE '[ผลงาน%'").n, 0, 'nothing is handed over before the last one is done'); open(); await w.settle();
    assert.equal(top, 3); const rep = w.all("SELECT content FROM messages WHERE chat_id=? AND content LIKE '[ผลงาน%'", a.cid); assert.equal(rep.length, 1); for (const x of 'ABCD') assert.ok(rep[0].content.includes(`Result of ${x}`), x);
  } finally { open(); await w.close(); }
});

test('while the AI goes on from the results, a new message waits: 409 with busy, then it goes through', async () => {
  let go; const gate = new Promise(r => { go = r; });
  const w = await world(async (s, b) => {
    if (isWorker(b)) return say(s, 'Everything found: one, two, three.'); if (lastUser(b).startsWith('[ผลงานเบื้องหลัง]') ) { await gate; return say(s, 'ผลคือหนึ่งสองสาม'); }
    if (/^ถามต่อ/.test(lastUser(b))) return say(s, 'ตอบต่อ'); if (lastOf(b).role === 'tool') return say(s, 'เริ่มแล้ว'); use(s, start('Count'));
  });
  try {
    const a = await w.send({ text: 'นับเบื้องหลัง' }); await until(() => w.f.hits.some(h => lastUser(h.body).startsWith('[ผลงานเบื้องหลัง]')), 'continuation');
    const st = await w.get('/api/tasks?chat=' + a.cid); assert.equal(st.turn, true); assert.equal(st.tasks[0].told, 1);
    const r = await w.post({ text: 'ถามต่อ', chat_id: a.cid }); assert.equal(r.status, 409); assert.equal((await r.json()).busy, true);
    const live = await w.post({ resume: true, chat_id: a.cid }); go(); assert.match((await readSSE(live)).map(e => e.t || '').join(''), /ผลคือหนึ่งสองสาม/); await w.settle();
    assert.equal((await w.send({ text: 'ถามต่อ', chat_id: a.cid })).text.trim(), 'ตอบต่อ'); assert.equal(w.all("SELECT 1 FROM messages WHERE content='ถามต่อ'").length, 1, 'the refused message was not saved');
  } finally { go(); await w.close(); }
});

test('a finished task that could not be handed over goes along with the next message of the user', async () => {
  let full; const gate = new Promise(r => { full = r; });
  const w = await world(async (s, b) => { if (isWorker(b)) { await gate; return say(s, 'The answer is forty-two, checked twice.'); } if (lastOf(b).role === 'tool') return say(s, 'เริ่มแล้ว'); if (/ได้หรือยัง/.test(lastUser(b))) return say(s, 'ได้แล้ว 42'); use(s, start('Answer')); }, { limit: 1000 });
  try {
    const a = await w.send({ text: 'หาคำตอบเบื้องหลัง' }); // คำตอบแรกจบแล้ว งานจบแล้ว แต่ลิมิตเต็มพอดีตอนจะส่งผล
    w.t.DB.raw.prepare('UPDATE plans SET limit_4h=0.000001, limit_week=0.000001').run(); full(); await w.settle(); const row = () => w.one('SELECT status, told, wait FROM bg_tasks');
    assert.equal(row().status, 'done'); assert.ok(row().wait > 0); assert.equal(w.all("SELECT 1 FROM rate WHERE key LIKE 'bgturn:%'").length, 0);
    const pend = []; w.t.worker.default.scheduled({ cron: '*/5 * * * *' }, w.t.env, { waitUntil: p => pend.push(p) }); await Promise.all(pend); await w.settle();
    assert.equal(row().told, 0, 'not tried again at once'); w.t.DB.raw.prepare('UPDATE plans SET limit_4h=1000, limit_week=1000').run();
    const b = await w.send({ text: 'ได้หรือยัง', chat_id: a.cid }); assert.equal(b.text.trim(), 'ได้แล้ว 42'); await w.settle();
    assert.deepEqual(w.all('SELECT role, substr(content,1,17) c FROM messages WHERE chat_id=? ORDER BY id', a.cid).map(x => x.role + ':' + x.c.split('\n')[0]).slice(2), ['user:[ผลงานเบื้องหลัง]', 'user:ได้หรือยัง', 'assistant:ได้แล้ว 42']); assert.equal(row().told, 1);
    const hit = w.f.hits.at(-1).body; assert.match(JSON.stringify(hit.messages), /forty-two/); assert.equal(w.all("SELECT 1 FROM messages WHERE content LIKE '[ผลงาน%'").length, 1);
  } finally { full(); await w.close(); }
});

test('after the limit has room again, the sweep hands the waiting results over by itself', async () => {
  const w = await world((s, b) => { if (isWorker(b)) return say(s, 'Report: all numbers are fine.'); if (lastUser(b).startsWith('[ผลงานเบื้องหลัง]')) return say(s, 'ตัวเลขเรียบร้อย'); if (lastOf(b).role === 'tool') return say(s, 'เริ่มแล้ว'); use(s, start('Numbers')); });
  try {
    const a = await w.send({ text: 'ตรวจตัวเลข' }); await w.settle(); w.t.DB.raw.prepare("DELETE FROM messages WHERE chat_id=? AND content LIKE '[ผลงาน%'").run(a.cid); w.t.DB.raw.prepare('UPDATE bg_tasks SET told=0, wait=?').run(Date.now() - 31 * 60e3);
    const sweep = async () => { const pend = []; w.t.worker.default.scheduled({ cron: '*/5 * * * *' }, w.t.env, { waitUntil: p => pend.push(p) }); await Promise.all(pend); await w.settle(); };
    await sweep(); assert.equal(w.one('SELECT told FROM bg_tasks').told, 1); assert.equal(w.all("SELECT 1 FROM messages WHERE chat_id=? AND content LIKE '[ผลงาน%'", a.cid).length, 1); assert.equal(w.one('SELECT content FROM messages ORDER BY id DESC LIMIT 1').content.trim(), 'ตัวเลขเรียบร้อย');
    const n = w.f.hits.length; await sweep(); assert.equal(w.f.hits.length, n, 'handed over once');
  } finally { await w.close(); }
});

test('two devices write in the same chat: the second waits its turn, and a new message right after Stop gets only its own answer', async () => {
  const held = []; const w = await world((s, b) => { const q = lastUser(b); if (/ช้า/.test(q)) { s.writeHead(200, SSE); chunk(s, { content: 'หนึ่ง ' }); held.push(() => { chunk(s, { content: 'จบ' }); end(s); }); return; } return say(s, 'ตอบ: ' + q.slice(-9)); }, { env: { CHAT_SLOTS: '4' } });
  try {
    const { cid } = await w.send({ text: 'เริ่ม' }); await w.settle();
    const first = w.send({ text: 'ช้า 1', chat_id: cid }); await until(() => held.length === 1, 'first answer'); await until(async () => /หนึ่ง/.test(w.DO.names().length ? JSON.stringify(w.f.hits.at(-1).body.messages.at(-1)) + 'หนึ่ง' : ''), 'started');
    const no = await w.post({ text: 'เครื่องที่สอง', chat_id: cid }); assert.equal(no.status, 409); const d = await no.json(); assert.ok(d.busy && d.live); assert.equal(w.all('SELECT 1 FROM messages WHERE chat_id=? AND content=?', cid, 'เครื่องที่สอง').length, 0);
    held[0](); assert.equal((await first).text, 'หนึ่ง จบ'); const after = await w.send({ text: 'ส่งได้', chat_id: cid }); assert.match(after.text, /ส่งได้/); await w.settle();
    const cut = w.send({ text: 'ช้า 2', chat_id: cid }); await until(() => held.length === 2, 'second answer'); await w.post({ stop: true, chat_id: cid }); const next = await w.send({ text: 'ใหม่เลย', chat_id: cid }); assert.match(next.text, /ใหม่เลย/); assert.doesNotMatch(next.text, /หนึ่ง/); held[1](); await cut.catch(() => {});
    assert.equal(w.all("SELECT 1 FROM rate WHERE key LIKE 'chatlock:%' AND reset>?", Date.now()).length, 0, 'locks are given back');
  } finally { held.forEach(f => { try { f(); } catch { /* จบแล้ว */ } }); await w.close(); }
});

test('the user stops a task: the connection to the model is cut, and stopping the only task does not make the AI answer again', async () => {
  let cut = 0;
  const w = await world((s, b, q) => { if (isWorker(b)) { q.socket.on('close', () => cut++); s.writeHead(200, SSE); chunk(s, { content: 'Working on it, part one is ready. ' + 'Alpha sells shirts from the river market at a fair price, Beta only opens on weekends, and Gamma moved to a larger street last spring. Trousers cost more everywhere, except in the small store behind the station where an old tailor still makes them by hand. Delivery takes two days in the city and a week in the mountains. ' }); return; } if (lastOf(b).role === 'tool') return say(s, 'เริ่มแล้ว'); use(s, start('Endless')); });
  try {
    const a = await w.send({ text: 'งานยาว' }); await until(() => w.one("SELECT step FROM bg_tasks WHERE step LIKE '%\"w\"%'"), 'progress'); const other = await w.t.user(); assert.equal((await w.t.call('/api/tasks/1/stop', { method: 'POST', cookie: other.cookie })).status, 409); assert.equal((await w.t.json('/api/tasks/1', { cookie: other.cookie })).status, 404); assert.deepEqual((await w.t.json('/api/tasks?chat=' + a.cid, { cookie: other.cookie })).data.tasks, []);
    assert.equal((await w.t.call('/api/tasks/1/stop', { method: 'POST', cookie: w.u.cookie })).status, 200); await until(() => cut, 'cut'); await w.settle();
    const t = await w.get('/api/tasks/1'); assert.equal(t.status, 'stopped'); assert.match(t.result, /part one is ready/); assert.deepEqual(w.all('SELECT role FROM messages WHERE chat_id=? ORDER BY id', a.cid).map(x => x.role), ['user', 'assistant']); assert.equal((await w.t.call('/api/tasks/1/stop', { method: 'POST', cookie: w.u.cookie })).status, 409); assert.equal(w.all("SELECT 1 FROM rate WHERE key LIKE 'chatlock:%' OR key LIKE 'bgturn:%'").length, 0);
  } finally { await w.close(); }
});

test('Code: files are saved in the project round by round, changes made by others are pulled in, and there is always a written result', async () => {
  let n = 0;
  const w = await world((s, b) => {
    if (!isWorker(b)) { if (lastUser(b).startsWith('[ผลงานเบื้องหลัง]')) return say(s, 'หน้าร้านเสร็จแล้ว'); if (lastOf(b).role === 'tool') return say(s, 'เริ่มแล้ว'); return use(s, start('Shop page', 'Create shop.html with a heading and change style.css so the heading is blue.')); }
    n++;
    if (n === 1) return use(s, ['read_file', { path: 'style.css' }], ['write_file', { path: 'shop.html', content: '<!doctype html><title>Shop</title><link rel="stylesheet" href="style.css"><h1>Shop</h1>' }]);
    if (n === 2) { assert.equal(w.one("SELECT content FROM project_files WHERE path='shop.html'").content.trim().slice(0, 15), '<!doctype html>', 'saved after the first round'); w.t.DB.raw.prepare("UPDATE project_files SET content='h1{color:red;margin:0}', updated_at=? WHERE path='style.css'").run(Date.now()); return use(s, ['list_dir', {}]); }
    if (n === 3) { assert.match(String(lastOf(b).content), /Changed by someone else[\s\S]*style\.css/); return use(s, ['write_file', { path: 'style.css', content: 'h1{color:blue}' }]); }
    if (n === 4) { assert.match(String(lastOf(b).content), /NOT overwritten/); return use(s, ['read_file', { path: 'style.css' }]); }
    if (n === 5) return use(s, ['edit_file', { path: 'style.css', old_string: 'color:red', new_string: 'color:blue' }]);
    say(s, 'Created shop.html and made the heading blue in style.css. The margin someone else added is kept as it was.');
  });
  try {
    const pid = w.project({ 'index.html': '<!doctype html><title>Home</title><h1>Home</h1>', 'style.css': 'h1{color:red}' }), a = await w.send({ text: 'ทำหน้าร้านเบื้องหลัง', project_id: pid }); await w.settle();
    assert.equal(n, 6, 'a round for the written result'); assert.equal(w.one("SELECT content FROM project_files WHERE path='style.css'").content, 'h1{color:blue;margin:0}');
    const t = await w.get('/api/tasks/1'); assert.deepEqual([t.status, t.files.sort()], ['done', ['shop.html', 'style.css']]); assert.match(t.result, /^Created shop\.html/); assert.ok(!t.result.includes('```'));
    const rep = w.one("SELECT content FROM messages WHERE chat_id=? AND content LIKE '[ผลงาน%'", a.cid).content; assert.match(rep, /Changed files: shop\.html, style\.css/);
    const hidden = w.one("SELECT m.applied FROM messages m JOIN chats c ON c.id=m.chat_id WHERE c.title='◆ Shop page' AND m.role='assistant'"); assert.deepEqual(JSON.parse(hidden.applied).sort(), ['shop.html', 'style.css']); assert.deepEqual((await w.get('/api/chats?project=' + pid)).map(c => c.id), [a.cid]);
    const first = w.f.hits.find(h => isWorker(h.body)).body; assert.match(lastUser(first), /index\.html \(\d+\)/); assert.ok(!names(first).includes('background')); assert.ok(w.all("SELECT 1 FROM file_versions WHERE path='style.css'").length > 0, 'the old version can be restored');
  } finally { await w.close(); }
});

test('Code: when the AI goes on from the results it writes the files itself (the page may be closed), and an open page fetches only what changed', async () => {
  const w = await world((s, b) => {
    if (isWorker(b)) return lastOf(b).role === 'tool' ? say(s, 'Wrote menu.js with the three coffees and their prices, ready to be linked from index.html.') : use(s, ['write_file', { path: 'menu.js', content: 'const MENU = [1, 2, 3];' }]);
    if (!lastUser(b).startsWith('[ผลงานเบื้องหลัง]')) return lastOf(b).role === 'tool' ? say(s, 'เริ่มแล้ว') : use(s, start('Menu', 'Write menu.js with the three coffees and their prices.'));
    lastOf(b).role === 'tool' ? say(s, 'ใส่เมนูลงหน้าแรกให้แล้ว') : use(s, ['read_file', { path: 'index.html' }], ['edit_file', { path: 'index.html', old_string: '</body>', new_string: '<script src="menu.js"></script></body>' }], ['delete_file', { path: 'old.txt' }]);
  });
  try {
    const pid = w.project({ 'index.html': '<!doctype html><title>Home</title><body><h1>Home</h1></body>', 'style.css': 'h1{color:red}', 'old.txt': 'x' }), a = await w.send({ text: 'ทำเมนูเบื้องหลังแล้วใส่หน้าแรก', project_id: pid }); await w.settle();
    assert.match(w.one("SELECT content FROM project_files WHERE path='index.html'").content, /<script src="menu\.js">/); assert.ok(!w.one("SELECT 1 x FROM project_files WHERE path='old.txt'"));
    const last = w.one("SELECT id, content, applied FROM messages WHERE chat_id=? AND role='assistant' ORDER BY id DESC LIMIT 1", a.cid); assert.match(last.content, /ใส่เมนูลงหน้าแรกให้แล้ว/); assert.deepEqual(JSON.parse(last.applied).sort(), ['index.html', 'old.txt'], 'the page does not apply them a second time');
    assert.equal(w.one("SELECT applied FROM messages WHERE chat_id=? AND role='assistant' ORDER BY id LIMIT 1", a.cid).applied, null);
    const d = await w.get(`/api/tasks?chat=${a.cid}&ago=5000&n=3`); assert.deepEqual(d.files.map(f => f.path), ['index.html', 'menu.js']); assert.equal(d.paths, undefined, 'same number of files: no list');
    assert.deepEqual((await w.get(`/api/tasks?chat=${a.cid}&ago=5000&n=4`)).paths.sort(), ['index.html', 'menu.js', 'style.css']); assert.equal((await w.get(`/api/tasks?chat=${a.cid}`)).files, undefined);
  } finally { await w.close(); }
});

test('Code in ask mode: the background task may read but not change files', async () => {
  const w = await world((s, b) => { if (!isWorker(b)) return lastOf(b).role === 'tool' || lastUser(b).startsWith('[ผลงาน') ? say(s, 'ok') : use(s, start('Review', 'Read index.html and say what is wrong with it.')); say(s, 'In index.html the title is missing. Add <title>Home</title> in the head.'); });
  try { const pid = w.project({ 'index.html': '<h1>x</h1>' }); await w.send({ text: 'ตรวจให้หน่อย', project_id: pid, perm: 'ask' }); await w.settle(); const b = w.f.hits.find(h => isWorker(h.body)).body; assert.ok(names(b).includes('read_file')); for (const n of ['write_file', 'edit_file', 'delete_file']) assert.ok(!names(b).includes(n)); assert.match(lastUser(b), /read the project but not change it/); const c = w.f.hits.find(h => lastUser(h.body).startsWith('[ผลงาน')).body; assert.ok(names(c).includes('edit_file')); assert.equal(w.one("SELECT COUNT(*) n FROM messages WHERE applied IS NOT NULL AND applied<>'[]'").n, 0); } finally { await w.close(); }
});

test('a task that runs out of time writes down what it has and goes on by itself in the same hidden chat', async () => {
  let n = 0;
  const w = await world(async (s, b) => {
    if (!isWorker(b)) return lastUser(b).startsWith('[ผลงาน') ? say(s, 'ครบแล้ว') : lastOf(b).role === 'tool' ? say(s, 'เริ่มแล้ว') : use(s, start('Long search'));
    n++; if (n === 1) { await new Promise(r => setTimeout(r, 60)); return use(s, ['todo_write', { todos: [{ content: 'first half', status: 'completed' }, { content: 'second half', status: 'in_progress' }] }]); }
    if (n === 2) { assert.match(String(lastOf(b).content), /time or round limit of this background run/); w.t.env.BG_MS = '60000'; return say(s, 'First half: ten shops checked. Still missing: the second half.'); }
    assert.match(lastUser(b), /\[Background task, run 2 of 3\]/); assert.match(JSON.stringify(b.messages), /ten shops checked/); say(s, 'All twenty shops checked. The ten from the first half and ten new ones are listed here.');
  }, { env: { BG_MS: '30' } });
  try { const a = await w.send({ text: 'ค้นยาว ๆ' }); await w.settle(); const t = await w.get('/api/tasks/1'); assert.deepEqual([t.status, t.runs, n], ['done', 2, 3]); assert.match(t.result, /All twenty shops/); assert.equal(w.all("SELECT 1 FROM chats WHERE title LIKE '◆ %'").length, 1); assert.equal(w.all("SELECT 1 FROM messages WHERE chat_id=? AND content LIKE '[ผลงาน%'", a.cid).length, 1); } finally { await w.close(); }
});

test('the runner disappears half way (new version of the site): the sweep starts the task again and it finishes', async () => {
  let dead = true;
  const w = await world((s, b) => { if (!isWorker(b)) return lastUser(b).startsWith('[ผลงาน') ? say(s, 'เสร็จแล้ว') : lastOf(b).role === 'tool' ? say(s, 'เริ่มแล้ว') : use(s, start('Job')); if (dead) { s.writeHead(200, SSE); chunk(s, { content: 'half ' }); return; } say(s, 'The job is finished, nothing is missing.'); });
  try {
    const a = await w.send({ text: 'ทำงาน' }); await until(() => w.one("SELECT run_chat FROM bg_tasks WHERE step IS NOT NULL"), 'running');
    // ตัวรันเดิมหาย: ไม่มีใครเขียนสัญญาณอีก
    w.t.DB.raw.prepare("UPDATE bg_tasks SET runs=9").run(); await w.t.env.CHATRUN.get(w.DO.names().at(-1)).fetch('https://run/stop', { method: 'POST' }); await until(() => !w.all("SELECT 1 FROM rate WHERE key LIKE 'chatlock:%:b%'").length, 'old run gone'); w.t.DB.raw.prepare("UPDATE bg_tasks SET runs=1, status='running', beat=?").run(Date.now() - 6 * 60e3); dead = false;
    const pend = []; w.t.worker.default.scheduled({ cron: '*/5 * * * *' }, w.t.env, { waitUntil: p => pend.push(p) }); await Promise.all(pend); await w.settle();
    const t = await w.get('/api/tasks/1'); assert.deepEqual([t.status, t.runs, t.result], ['done', 2, 'The job is finished, nothing is missing.']); assert.equal(w.all('SELECT 1 FROM messages WHERE chat_id=?', a.cid).length, 4);
    w.t.DB.raw.prepare("UPDATE bg_tasks SET runs=3, status='running', told=0, beat=1").run(); const p2 = []; w.t.worker.default.scheduled({ cron: '*/5 * * * *' }, w.t.env, { waitUntil: p => p2.push(p) }); await Promise.all(p2); await w.settle(); assert.equal((await w.get('/api/tasks/1')).status, 'failed', 'not for ever');
  } finally { await w.close(); }
});

test('a task that cannot start is told to the AI at once, and one that fails half way is reported with the reason', async () => {
  const w = await world((s, b) => { if (isWorker(b)) { s.writeHead(400, { 'content-type': 'application/json' }); return s.end('{"error":{"message":"bad request"}}'); } if (lastUser(b).startsWith('[ผลงาน')) return say(s, 'งานไม่สำเร็จ'); if (lastOf(b).role === 'tool') return say(s, 'รับทราบ'); use(s, start('Broken')); });
  try { const a = await w.send({ text: 'ลองทำ' }); await w.settle(); const t = await w.get('/api/tasks/1'); assert.equal(t.status, 'failed'); assert.ok(t.error); assert.match(w.one("SELECT content FROM messages WHERE chat_id=? AND content LIKE '[ผลงาน%'", a.cid).content, /\[\[bgres:1\|failed\|\d+\|Broken\]\]\nProblem: /); } finally { await w.close(); }
});

test('deleting: the trash stops the tasks, deleting for good removes the hidden chats, and a new answer to an old message stops what the old answer started', async () => {
  const hold = (s, b) => { if (isWorker(b)) { s.writeHead(200, SSE); chunk(s, { content: 'busy ' }); return; } if (lastOf(b).role === 'tool' || /แก้แล้ว/.test(lastUser(b))) return say(s, 'ok'); use(s, start('Slow')); };
  const w = await world(hold); const running = () => until(() => w.one("SELECT id FROM bg_tasks WHERE status='running' AND step IS NOT NULL"), 'running');
  try {
    const a = await w.send({ text: 'หนึ่ง' }); await running(); const first = w.one('SELECT id FROM messages WHERE chat_id=? ORDER BY id LIMIT 1', a.cid).id;
    await w.send({ text: 'แก้แล้ว', chat_id: a.cid, edit_id: first }); await w.settle(); assert.deepEqual({ ...w.one('SELECT status, told FROM bg_tasks WHERE id=1') }, { status: 'stopped', told: 1 }); assert.equal(w.all('SELECT 1 FROM messages WHERE chat_id=?', a.cid).length, 2);
    const b = await w.send({ text: 'สอง' }); await running(); assert.equal((await w.t.call('/api/chats/' + b.cid, { method: 'DELETE', cookie: w.u.cookie })).status, 200); await w.settle(); assert.deepEqual({ ...w.one('SELECT status, told FROM bg_tasks WHERE id=2') }, { status: 'stopped', told: 1 }); assert.deepEqual((await w.get('/api/chats/trash')).map(c => c.id), [b.cid]);
    const hid = w.one('SELECT run_chat FROM bg_tasks WHERE id=2').run_chat; await w.t.call('/api/chats/' + b.cid + '?permanent=1', { method: 'DELETE', cookie: w.u.cookie }); assert.equal(w.all('SELECT 1 FROM chats WHERE id IN (?,?)', b.cid, hid).length, 0); assert.equal(w.all('SELECT 1 FROM messages WHERE chat_id=?', hid).length, 0); assert.equal(w.all('SELECT 1 FROM bg_tasks WHERE id=2').length, 0);
    const pid = w.project({ 'a.txt': 'x' }); await w.send({ text: 'สาม', project_id: pid }); await running(); await w.t.call('/api/projects/' + pid, { method: 'DELETE', cookie: w.u.cookie }); await w.settle(); assert.equal(w.all('SELECT 1 FROM bg_tasks WHERE project_id=?', pid).length, 0); assert.equal(w.all('SELECT 1 FROM chats WHERE project_id=?', pid).length, 0);
  } finally { await w.close(); }
});

test('files a task makes are offered in the parent chat, and the worker can open what the user attached there', async () => {
  const w = await world((s, b) => {
    if (!isWorker(b)) { if (lastUser(b).startsWith('[ผลงาน')) return say(s, 'ไฟล์พร้อมแล้ว'); if (lastOf(b).role === 'tool') return say(s, 'เริ่มแล้ว'); return use(s, start('Table', 'Read sales.csv the user attached and make a table file of it.')); }
    if (lastOf(b).role !== 'tool') return use(s, ['read_file', { path: 'sales.csv' }]); const got = String(lastOf(b).content);
    if (/north,12/.test(got)) return use(s, ['create_file', { filename: 'summary.csv', content: 'region,total\nnorth,12' }]); say(s, 'The table summary.csv is ready: north sold 12.');
  });
  try {
    const a = await w.send({ text: 'ทำตารางเบื้องหลัง', files: [{ name: 'sales.csv', text: 'region,total\nnorth,12' }] }); await w.settle();
    const rep = w.one("SELECT content FROM messages WHERE chat_id=? AND content LIKE '[ผลงาน%'", a.cid).content; assert.match(rep, /\[\[dl:summary\.csv\|[A-Za-z0-9+/=]+\]\]/); assert.match((await w.get('/api/tasks/1')).made, /summary\.csv/); assert.match(lastUser(w.f.hits.at(-1).body), /\[file created: summary\.csv\]/);
  } finally { await w.close(); }
});

test('where the tool is not offered: a task inside a task, the phone app, plan mode, task mode, and after five rounds without the user', async () => {
  const w = await world((s, b) => { if (isWorker(b)) return say(s, 'Done with this part, here is all of it.'); if (names(b).includes('background') && lastOf(b).role !== 'tool') return use(s, start('Again')); say(s, 'พอแล้ว'); });
  try {
    await w.send({ text: 'วนไปเรื่อย ๆ' }); await w.settle(); assert.equal(w.all('SELECT 1 FROM bg_tasks').length, 5, 'stops by itself'); assert.deepEqual(w.all('SELECT depth FROM bg_tasks ORDER BY id').map(x => x.depth), [0, 1, 2, 3, 4]);
    const last = () => names(w.f.hits.at(-1).body), pid = w.project({ 'a.txt': 'x' }); await w.send({ text: 'x', task: true }); assert.ok(!last().includes('background')); await w.send({ text: 'x', project_id: pid, perm: 'plan' }); assert.ok(!last().includes('background'));
  } finally { await w.close(); }
});
