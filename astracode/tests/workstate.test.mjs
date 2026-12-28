// งานของคุณ (src/workstate.js): แชต Code Cloud และ OpenDex บอกว่ากำลังทำ รอคุณ หรือเสร็จแล้วยังไม่ได้เปิดดู ในรายการเดียว
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, makeEnv, readSSE } from './helpers.mjs';

const DAY = 864e5, SSE = { 'content-type': 'text/event-stream' };
const chunk = (s, delta, extra = {}) => s.write('data: ' + JSON.stringify({ choices: [{ delta, ...extra }] }) + '\n\n');
const say = (s, text) => { s.writeHead(200, SSE); chunk(s, { content: text }); s.end('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\ndata: [DONE]\n\n'); };
async function world(answer = s => say(s, 'Hello.'), { run = false } = {}) {
  const f = await fakeModel((q, s, b) => answer(s, b, q)), t = await makeEnv({ K: 'k', NOTICE_MS: '1' });
  if (run) { // Durable Object จำลองจากคลาสจริง
    const live = new Map(), jobs = []; t.jobs = jobs;
    const get = id => { if (!live.has(id)) { const m = new Map(), rec = {}; live.set(id, rec); rec.o = new t.worker.ChatRun({ storage: { get: async k => m.get(k), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async k => m.delete(k), setAlarm: async () => { jobs.push(new Promise(r => setTimeout(r, 0)).then(() => rec.o.alarm())); } } }, t.env); } return live.get(id).o; };
    t.env.CHATRUN = { idFromName: x => x, get: id => ({ fetch: (url, init) => get(id).fetch(new Request(url, init)) }) };
  }
  const m = addModel(t.DB, { name: 'GPT Test', base_url: f.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1000, limit_week: 1000 }), u = await t.user({ balance: 0 }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + DAY, u.id);
  const q = (sql, ...a) => { try { return t.DB.raw.prepare(sql).all(...a); } catch (e) { if (/no such table: work_state/.test(e.message)) return []; throw e; } }, x = (sql, ...a) => t.DB.raw.prepare(sql).run(...a);
  const send = body => t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, ...body } }), work = async (c = u.cookie) => (await t.json('/api/work', { cookie: c })).data.items, post = (path, body) => t.json(path, { method: 'POST', cookie: u.cookie, body });
  const settle = async () => { await Promise.all(t.ctx.pending); await Promise.all(t.jobs || []); };
  const chat = (title, pid = null) => Number(x('INSERT INTO chats (user_id,title,created_at,project_id) VALUES (?,?,?,?)', u.id, title, Date.now(), pid).lastInsertRowid);
  return { f, t, m, p, u, q, x, send, work, post, settle, chat, close: async () => { await settle().catch(() => {}); f.close(); } };
}
const until = async (ok, what) => { for (let i = 0; i < 400; i++) { const v = await ok(); if (v) return v; await new Promise(r => setTimeout(r, 5)); } throw new Error('timeout: ' + what); };

for (const run of [true, false]) test(`a chat says it is working while the AI answers, and nothing is left once somebody has read it (${run ? 'Durable Object' : 'no Durable Object'})`, async () => {
  let go; const w = await world(async s => { await new Promise(r => { go = r; }); say(s, 'Done.'); }, { run });
  const r = await w.send({ text: 'Fix the login bug' }), reading = readSSE(r); await until(() => go, 'model asked: ' + r.status);
  const [it] = await until(async () => { const l = await w.work(); return l.length && l; }, 'row'); assert.equal(it.st, 'run'); assert.equal(it.src, 'chat'); assert.match(it.url, /^\/chat\?id=\d+$/);
  go(); await reading; await w.settle(); assert.deepEqual(await w.work(), []); await w.close();
});
test('an answer nobody was reading stays as finished until the chat is opened', async () => {
  const w = await world(undefined, { run: true }); const r = await w.send({ text: 'Long job' }); await r.body.cancel(); await until(() => w.q("SELECT 1 FROM work_state WHERE st='done'").length, 'finished');
  const [it] = await w.work(); assert.equal(it.st, 'done'); assert.match(it.k, /^c\d+$/);
  assert.equal((await w.post('/api/work/seen', { keys: [it.k] })).status, 200); assert.deepEqual(await w.work(), []); await w.close();
});
test('an answer that failed says so', async () => {
  const w = await world(s => { s.writeHead(400, { 'content-type': 'application/json' }); s.end('{"error":{"message":"bad"}}'); }, { run: true });
  const r = await w.send({ text: 'x' }); await r.body.cancel(); await until(() => w.q("SELECT 1 FROM work_state WHERE st='fail'").length, 'failed'); assert.equal((await w.work())[0].st, 'fail'); await w.close();
});
test('an old round that closes late never touches the new round of the same chat', async () => {
  const w = await world(), { begin, finish } = await import(w.t.src + '/workstate.js').catch(() => ({})); if (!begin) return w.close();
  const J = () => ({ u: { id: w.u.id }, cid: 5 }), a = J(), b = J(); await begin(w.t.env, a); await new Promise(r => setTimeout(r, 3)); await begin(w.t.env, b); await finish(w.t.env, a, { seen: false });
  assert.equal(w.q("SELECT st FROM work_state WHERE k='c5'")[0].st, 'run'); await finish(w.t.env, b, { seen: false }); assert.equal(w.q("SELECT st FROM work_state WHERE k='c5'")[0].st, 'done'); await w.close();
});
test('hidden chats, temporary chats and helpers never show', async () => {
  const w = await world(); await readSSE(await w.send({ text: 'secret', temp: true })); await w.settle(); assert.deepEqual(w.q("SELECT name FROM sqlite_master WHERE name='work_state'").length ? w.q('SELECT * FROM work_state') : [], []); await w.close();
});
test('one list for every mode: what needs you first, then finished, then working', async () => {
  const w = await world(), now = Date.now(), pid = Number(w.x('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?)', w.u.id, 'Coffee shop', now, now).lastInsertRowid); await w.work();
  const a = w.chat('🤖 Plan the trip'), b = w.chat('Add CSV export', pid), c = w.chat('Send the report'), d = w.chat('Old one'), gone = w.chat('Deleted'); w.x('UPDATE chats SET deleted_at=? WHERE id=?', now, gone);
  const put = (id, st, at) => w.x('INSERT INTO work_state (user_id,k,st,at) VALUES (?,?,?,?)', w.u.id, 'c' + id, st, at); put(a, 'run', now - 60e3); put(b, 'done', now - 5e3); put(d, 'done', now - 4 * DAY); put(gone, 'done', now);
  w.x("CREATE TABLE IF NOT EXISTS tool_approvals (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, chat_id INTEGER, server_id INTEGER, server TEXT, tool TEXT, args_json TEXT, status TEXT, created_at INTEGER)");
  w.x("INSERT INTO tool_approvals (user_id,chat_id,server_id,server,tool,args_json,status,created_at) VALUES (?,?,1,'Gmail','send_mail','{}','pending',?)", w.u.id, c, now - 1000);
  const l = await w.work(); assert.deepEqual(l.map(x => [x.title, x.st, x.src]), [['Send the report', 'ask', 'chat'], ['Add CSV export', 'done', 'code'], ['Plan the trip', 'run', 'chat']]);
  assert.equal(l[0].note, 'ok:Gmail'); assert.equal(l[1].project, 'Coffee shop'); assert.equal(l[1].url, `/code?p=${pid}&s=${b}`);
  await w.post('/api/work/seen', { keys: ['c' + a, 'c' + b, 'c' + c] }); assert.deepEqual((await w.work()).map(x => x.st), ['ask', 'run'], 'work in progress and questions stay'); await w.close();
});
test('a run that vanished is shown as failed, not as working for ever', async () => {
  const w = await world(); await w.work(); const a = w.chat('Lost'); w.x('INSERT INTO work_state (user_id,k,st,at) VALUES (?,?,?,?)', w.u.id, 'c' + a, 'run', Date.now() - 40 * 60e3); assert.equal((await w.work())[0].st, 'fail'); await w.close();
});
test('work on Kyber Cloud and on the computer; a finished one goes away when ticked and comes back when it runs again', async () => {
  const w = await world(), now = Date.now(); await w.work(); await w.t.json('/api/cowork', { cookie: w.u.cookie });
  w.x('CREATE TABLE IF NOT EXISTS cowork_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER, updated_at INTEGER)');
  w.x("INSERT INTO cowork_tasks (id,user_id,title,status,created_at,updated_at) VALUES (3,?,'Clean the data','running',?,?),(4,?,'Make slides','idle',?,?)", w.u.id, now, now, w.u.id, now, now - 5000);
  assert.deepEqual((await w.work()).map(x => [x.k, x.st, x.src]), [['w4', 'done', 'cloud'], ['w3', 'run', 'cloud']]);
  await w.post('/api/work/seen', { keys: ['w4', 'w3'] }); assert.deepEqual((await w.work()).map(x => x.k), ['w3']);
  await new Promise(r => setTimeout(r, 5)); w.x("UPDATE cowork_tasks SET updated_at=? WHERE id=4", Date.now() + 50); assert.deepEqual((await w.work()).map(x => x.k), ['w4', 'w3']); await w.close();
});
test('nobody sees or clears the work of somebody else, and bad keys are refused', async () => {
  const w = await world(), other = await w.t.user({ balance: 0 }); await w.work(); const a = w.chat('Mine'); w.x('INSERT INTO work_state (user_id,k,st,at) VALUES (?,?,?,?)', w.u.id, 'c' + a, 'done', Date.now());
  assert.deepEqual(await w.work(other.cookie), []); await w.t.json('/api/work/seen', { method: 'POST', cookie: other.cookie, body: { keys: ['c' + a] } }); assert.equal((await w.work()).length, 1);
  assert.equal((await w.post('/api/work/seen', { keys: ["c1' OR 1=1", 'zz'] })).status, 400); assert.equal((await w.t.json('/api/work/mark', { method: 'POST', cookie: other.cookie, body: { chat_id: a, st: 'done' } })).status, 404); await w.close();
});
