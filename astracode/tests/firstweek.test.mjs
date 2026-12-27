// สัปดาห์แรกหลังจ่ายเงิน (src/firstweek.js): ถาม พาทำ ดูการเชื่อมต่อ สรุป และถามเหตุผลเมื่อไม่ต่อ
import test from 'node:test'; import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, makeEnv, readSSE } from './helpers.mjs';
import { connState, firstWeek, fixOf, weekSum } from '../src/firstweek.js'; import { fitPlan } from '../src/trial.js';
const DAY = 864e5;
async function world(plan = {}) {
  const fm = await fakeModel((q, res) => fm.sse(res, 'ok')), t = await makeEnv({ K: 'k' }), db = t.DB.raw, m = addModel(t.DB, { name: 'Claude Sonnet 5.6', base_url: fm.url }); await t.json('/api/version');
  const p = addPlan(t.DB, { name: 'Go', price: 69, models: [m.id], limit_4h: 1e6, limit_week: 100, ...plan }), u = await t.user();
  const pay = (ago = 0, end = 7 * DAY) => { const at = Date.now() - ago; db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, at + end, u.id); db.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,approved_at,created_at,kind,period) VALUES (?,?,69,?,'approved',?,?,'plan','month')").run(u.id, p.id, 'slip/' + u.id + '/' + at, at, at); };
  const me = async () => (await t.json('/api/me', { cookie: u.cookie })).data.first, get = async () => (await t.json('/api/first-week', { cookie: u.cookie })).data, put = body => t.json('/api/first-week', { method: 'PUT', cookie: u.cookie, body });
  return { t, db, m, p, u, pay, me, get, put, fm };
}
const use = (w, n, ago, units, src = 'chat', model = w.m.id) => { for (let i = 0; i < n; i++) w.db.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,1,1,0,?,0,?,?)').run(w.u.id, model, units, Date.now() - ago - i * 1000, src); };

test('only people who have just paid are asked; choosing a job is remembered, and the first real answer ends it', async () => {
  const w = await world(); assert.equal(await w.me(), null, 'never paid: nothing'); w.pay(3600e3); assert.deepEqual(await w.me(), { ask: true });
  assert.equal((await w.put({ goal: 'nope' })).status, 400); assert.equal((await w.put({ goal: 'chat' })).status, 200); assert.deepEqual(await w.me(), { goal: 'chat' });
  let g = await w.get(); assert.equal(g.goal, 'chat'); assert.equal(g.done, null); assert.equal(g.plan.name, 'Go'); assert.equal(g.sum.n, 0);
  const ev = await readSSE(await w.t.call('/api/chat', { method: 'POST', cookie: w.u.cookie, body: { model_id: w.m.id, text: 'hello' } })); await Promise.all(w.t.ctx.pending);
  assert.equal(await w.me(), null, 'done: no more reminder'); g = await w.get(); assert.equal(g.done.url, '/chat?id=' + ev.find(e => e.chat_id).chat_id); assert.equal(g.sum.n, 1); assert.equal(g.sum.top[0].name, 'Claude Sonnet 5.6');
  await w.put({ goal: 'web' }); g = await w.get(); assert.equal(g.done, null, 'another job starts open'); w.fm.close();
});
test('somebody who starts on their own is left alone, the band can be closed for good, and older customers are not asked', async () => {
  const a = await world(); a.pay(3600e3); use(a, 1, 60e3, 1); assert.equal(await a.me(), null);
  const b = await world(); b.pay(3600e3); assert.ok((await b.me()).ask); await b.put({ off: 'ask' }); assert.equal(await b.me(), null);
  const c = await world(); c.pay(20 * DAY, 30 * DAY); assert.equal(await c.me(), null); for (const x of [a, b, c]) x.fm.close();
});
test('the connection is followed from the command to the first answer, and each failure gets its own fix', async () => {
  const w = await world({ api_limit: 1 }); w.pay(3600e3); const id = w.u.id, S = () => connState(w.t.env, id, 'Codex'); assert.equal((await S()).state, 'none');
  const r = (await w.t.json('/api/setup-cmd', { method: 'POST', cookie: w.u.cookie, body: { tool: 'Codex', model: 'claude-sonnet-5.6' } })).data; assert.ok(r.key); assert.equal((await S()).state, 'run');
  assert.equal((await connState(w.t.env, id, 'Codex', Date.now() + 16 * 60e3)).state, 'late'); await (await w.t.call(new URL(r.url).pathname + '.sh')).text(); assert.equal((await S()).state, 'hello'); assert.equal((await connState(w.t.env, id, 'Codex', Date.now() + 16 * 60e3)).state, 'hello');
  const ask = model => w.t.json('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + r.key }, body: { model, messages: [{ role: 'user', content: 'hi' }] } });
  assert.equal((await ask('no-such-model')).status, 404); await Promise.all(w.t.ctx.pending); let s = await S(); assert.equal(s.state, 'bad'); assert.equal(s.fix, 'model'); assert.equal(s.model, 'no-such-model');
  assert.equal((await ask('claude-sonnet-5.6')).status, 200); await Promise.all(w.t.ctx.pending); s = await S(); assert.equal(s.state, 'ok'); assert.match(s.model, /sonnet/i);
  await w.put({ goal: 'tool' }); const g = await w.get(); assert.equal(g.tool, 'Codex'); assert.equal(g.conn.state, 'ok'); assert.ok(g.done.at);
  assert.equal((await w.t.json('/api/first-week/conn?tool=Codex', { cookie: (await w.t.user()).cookie })).data.state, 'none', "another customer's program is not shown");
  const f = (status, err) => fixOf({ status, err }); assert.deepEqual([f(402, 'Wallet balance is too low'), f(429, 'Plan limit reached. Resets in 5d'), f(429, 'Rate limit reached: 60 requests per minute per key.'), f(404, 'The model "x" does not exist'), f(404, 'not found'), f(403, 'This IP address is not allowed for this API key.'), f(400, 'The model "x" does not accept images.'), f(400, 'The request was rejected by the upstream safety policy.'), f(503, 'paused'), f(400, 'x')], ['wallet', 'limit', 'busy', 'model', 'path', 'ip', 'image', 'refused', 'down', 'other']); w.fm.close();
});
test('the summary counts the first 7 days, and points at the cheapest monthly plan that is big enough and has the models in use', async () => {
  const w = await world(), other = addModel(w.t.DB, { name: 'Other', base_url: w.fm.url }), P = (name, price, limit_week, models, x = {}) => { const p = addPlan(w.t.DB, { name, price, limit_week, limit_4h: 1e6, models }); for (const [k, v] of Object.entries(x)) w.db.prepare(`UPDATE plans SET ${k}=? WHERE id=?`).run(v, p.id); return p; };
  w.db.prepare('UPDATE plans SET once=1, days=7 WHERE id=?').run(w.p.id); P('Short', 99, 5000, [w.m.id], { days: 7 }); P('Lite', 169, 150, [w.m.id]); P('NoModel', 200, 400, [other.id]); const plus = P('Plus', 349, 400, [w.m.id, other.id]); P('Max', 1490, 2000, [w.m.id, other.id]);
  w.pay(6 * DAY); use(w, 20, 2 * DAY, 2); use(w, 10, DAY, 2, 'api'); use(w, 5, DAY, 0, 'system'); // 60 หน่วยใน 6 วัน = 300 ต่อ 30 วัน
  assert.deepEqual(await w.me(), { sum: true }); const g = await w.get(); assert.equal(g.sum.n, 30); assert.equal(g.sum.api, 10); assert.equal(g.sum.pct, 60); assert.equal(g.sum.days_used, 2); assert.equal(g.sum.fit.name, 'Plus'); assert.equal(g.sum.fit.id, plus.id); assert.equal(g.sum.fit.use, 75);
  await w.put({ off: 'sum' }); assert.equal(await w.me(), null, 'seen once');
  assert.equal((await fitPlan(w.t.env, { need: 10, models: [w.m.id] })).name, 'Lite'); assert.equal((await fitPlan(w.t.env, { need: 10, models: [other.id] })).name, 'NoModel'); const big = await fitPlan(w.t.env, { need: 9999, models: [w.m.id] }); assert.equal(big.name, 'Max'); assert.equal(big.over, true);
  // ใช้จนเต็มในสองวันแล้วรอ: ความเร็วนับจากช่วงที่ใช้ได้จริง
  const x = await world(); x.pay(6 * DAY); use(x, 10, 4 * DAY, 10); const s = await weekSum(x.t.env, { id: x.u.id }, { limit_week: 100 }, Date.now() - 6 * DAY); assert.equal(s.pct, 100); w.fm.close(); x.fm.close();
});
test('when the plan has ended we ask why once per round; the owner sees grouped answers without names', async () => {
  const w = await world(); w.pay(9 * DAY); const f = await w.me(); assert.ok(f.why.end < Date.now()); assert.equal((await w.put({ why: 'nope' })).status, 400);
  assert.equal((await w.put({ why: 'setup' })).status, 200); assert.equal(await w.me(), null); await w.put({ why: 'setup', text: 'Codex would not start' }); assert.equal((await w.get()).lapsed, true);
  const admin = await w.t.user({ role: 'admin' }), a = (await w.t.json('/api/admin/first-week', { cookie: admin.cookie })).data; assert.deepEqual(a.why, [{ why: 'setup', n: 1 }]); assert.equal(a.texts[0].text, 'Codex would not start'); assert.equal(a.texts[0].plan, 'Go'); assert.doesNotMatch(JSON.stringify(a), /@/); assert.equal(a.goals.reduce((x, g) => x + g.n, 0), 1);
  assert.notEqual((await w.t.json('/api/admin/first-week', { cookie: w.u.cookie })).status, 200);
  // ซื้อรอบใหม่แล้วหมดอีก: ถามใหม่ได้ · ปิดหน้าต่างไม่ตอบ = ไม่ถามรอบนั้นอีก
  w.db.prepare('UPDATE users SET plan_expires=? WHERE id=?').run(Date.now() - 1000, w.u.id); assert.ok((await w.me()).why); await w.put({ why: 'skip' }); assert.equal(await w.me(), null);
  w.db.prepare('UPDATE users SET plan_expires=? WHERE id=?').run(Date.now() - 40 * DAY, w.u.id); assert.equal(await w.me(), null, 'long gone: not asked'); w.fm.close();
});
