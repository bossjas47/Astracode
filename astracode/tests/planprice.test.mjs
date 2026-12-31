// ราคาโปรเปิดตัวที่เปลี่ยนเองตามเวลา (plans.price_next / price_next_at): หน้าแพลน จ่ายด้วยเครดิต จ่ายด้วยสลิป ต่ออายุ และทบเวลา
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, addModel, fakeModel } from './helpers.mjs';
const DAY = 864e5, MIN = 60e3, PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
// ends = โปรหมดในอีกกี่ ms (ติดลบ = หมดไปแล้ว ยังไม่ถูกเปลี่ยน)
async function world(ends, extra = {}) {
  const t = await makeEnv(extra); await t.json('/api/version');
  const sol = addModel(t.DB, { name: 'ChatGPT 6.2 Sol', base_url: 'https://m.test' }), opus = addModel(t.DB, { name: 'Claude Opus 5.6', base_url: 'https://m.test' });
  const glow = addPlan(t.DB, { name: 'Glow', price: 259, limit_week: 155, sort: 1, models: [sol.id] }), plus = addPlan(t.DB, { name: 'Plus', price: 349, limit_week: 174.5, sort: 2, models: [sol.id, opus.id] });
  const at = Date.now() + ends; t.DB.raw.prepare('UPDATE plans SET price_next=349, price_next_at=? WHERE id=?').run(at, glow.id);
  const one = (q, ...a) => t.DB.raw.prepare(q).get(...a), plan = () => one('SELECT price,price_next,price_prev,price_next_at FROM plans WHERE id=?', glow.id), me = u => one('SELECT plan_id,plan_expires,balance FROM users WHERE id=?', u.id), last = u => one('SELECT amount,discount,status,slip_check FROM payments WHERE user_id=? ORDER BY id DESC', u.id);
  const send = (u, p, o) => { const fd = new FormData(); fd.append('kind', 'plan'); fd.append('plan_id', String(p.id)); for (const [k, v] of Object.entries(o)) if (v != null) fd.append(k, v); return t.json('/api/pay', { method: 'POST', cookie: u.cookie, rawBody: fd }); };
  return { t, glow, plus, sol, opus, at, plan, me, last, wallet: (u, p, shown) => send(u, p, { wallet: '1', shown }), send };
}

test('the plans page gets the launch price with the later price and its date, and the later price alone once the date has passed', async () => {
  const w = await world(6 * DAY), list = (await w.t.json('/api/plans')).data, g = list.find(p => p.name === 'Glow');
  assert.equal(g.price, 259); assert.deepEqual(g.next, { price: 349, at: w.at }); assert.ok(!('price_next' in g) && !('price_next_at' in g) && !('price_prev' in g)); assert.equal(list.find(p => p.name === 'Plus').next, undefined);
  const after = await world(-1000), h = (await after.t.json('/api/plans')).data.find(p => p.name === 'Glow');
  assert.equal(h.price, 349); assert.equal(h.next, undefined); assert.deepEqual({ ...after.plan() }, { price: 349, price_next: null, price_prev: 259, price_next_at: after.at }, 'changed in the table by the page itself, without waiting for cron');
});

test('paying from credit: launch price before the date, later price after it, and never more than the page shows', async () => {
  const a = await world(DAY), u = await a.t.user({ balance: 1000 }); assert.equal((await a.wallet(u, a.glow, 259)).status, 200); assert.equal(a.me(u).balance, 741);
  const b = await world(-5 * MIN), [x, y] = [await b.t.user({ balance: 1000 }), await b.t.user({ balance: 1000 })];
  assert.equal((await b.wallet(x, b.glow, 259)).status, 200, 'the page was opened before the change'); assert.equal(b.me(x).balance, 741);
  assert.equal((await b.wallet(y, b.glow)).status, 200); assert.equal(b.me(y).balance, 651, 'no price sent: today’s price');
  const c = await world(-31 * MIN), z = await c.t.user({ balance: 1000 }), r = await c.wallet(z, c.glow, 259);
  assert.equal(r.status, 409); assert.match(r.data.error, /฿349/); assert.equal(c.me(z).balance, 1000, 'nothing is taken'); assert.equal(c.me(z).plan_id, null);
  assert.equal((await c.wallet(z, c.glow, 349)).status, 200); assert.equal(c.me(z).balance, 651);
  assert.equal((await c.wallet(await c.t.user({ balance: 1000 }), c.plus, 100)).status, 409, 'a made-up price is refused');
});

async function slips(ends, sent, amount) { // sent = โอนเมื่อกี่ ms ก่อนตอนนี้
  let n = 0; const reply = { v: null }, fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(reply.v || { status: 200, data: { transRef: 'R' + ++n + Math.random(), date: new Date(Date.now() - sent).toISOString(), amount: { amount }, receiver: { account: { name: { th: 'ร้าน' }, proxy: { type: 'MSISDN', account: '088-xxx-4567' } } } } })); });
  const w = await world(ends, { EASYSLIP_KEY: 'k' }); for (const [k, v] of Object.entries({ slip_provider: 'easyslip', easyslip_url: fm.url + '/v', promptpay_id: '0881234567' })) w.t.DB.raw.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(k, v);
  const u = await w.t.user(), pay = shown => w.send(u, w.glow, { shown: String(shown), slip: new File([new Uint8Array([...PNG, ++n, Math.floor(Math.random() * 256)])], 's.png', { type: 'image/png' }) });
  return { ...w, u, pay, fm, reply };
}
test('paying by transfer around the change: money sent before the end is accepted, late transfers wait for a person, wrong amounts are still refused', async () => {
  const before = await slips(DAY, MIN, 259); assert.equal((await before.pay(259)).data.approved, true); before.fm.close();
  const crossed = await slips(-5 * MIN, 6 * MIN, 259); assert.equal((await crossed.pay(259)).data.approved, true, 'page opened before, slip sent after'); assert.equal(crossed.me(crossed.u).plan_id, crossed.glow.id); crossed.fm.close();
  const late = await slips(-3 * 3600e3, MIN, 259), l = await late.pay(259); assert.equal(l.status, 200); assert.notEqual(l.data.approved, true); assert.equal(late.last(late.u).status, 'pending'); assert.match(late.last(late.u).slip_check, /price_old/); late.fm.close();
  const back = await slips(-10 * MIN, 12 * MIN, 259), r = await back.pay(349); // โอนก่อนเที่ยงคืน แล้วเปิดหน้าใหม่ที่แสดง ฿349
  assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(back.last(back.u).status, 'pending'); assert.equal(back.last(back.u).amount, 259); back.fm.close();
  const wrong = await slips(-10 * MIN, MIN, 200), x = await wrong.pay(349); assert.equal(x.status, 400); assert.equal(wrong.last(wrong.u).status, 'rejected'); wrong.fm.close();
  const old = await slips(-3 * DAY, MIN, 259); assert.equal((await old.pay(349)).status, 400, 'two days after the change the old amount is a wrong amount'); old.fm.close();
  const now = await slips(-DAY, MIN, 349); assert.equal((await now.pay(349)).data.approved, true); now.fm.close();
});

test('a slip the bank reports late is judged by the time of the transfer', async () => {
  const { recheckSlips } = await import('../src/billing.js');
  for (const [sent, want] of [[6 * MIN, 'approved'], [-1, 'pending']]) { // โอนก่อนโปรหมด / โอนหลังโปรหมดไปนานแล้ว
    const w = await slips(sent > 0 ? -5 * MIN : -2 * 3600e3, sent > 0 ? sent : MIN, 259); w.reply.v = { status: 400, message: 'slip is pending. Please wait a few minutes and try again' };
    assert.equal((await w.pay(259)).data.wait_bank, true); w.reply.v = null; await recheckSlips(w.t.env); assert.equal(w.last(w.u).status, want); w.fm.close();
  }
});

test('automatic renewal pays the price of the day', async () => {
  const { cron } = await import('../src/jobs.js');
  for (const [ends, left] of [[DAY, 741], [-1000, 651]]) {
    const w = await world(ends), u = await w.t.user({ balance: 1000 }); w.t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, plan_period=?, auto_renew=1 WHERE id=?').run(w.glow.id, Date.now() + DAY / 2, 'month', u.id);
    await cron(w.t.env); assert.equal(w.me(u).balance, left); assert.ok(w.me(u).plan_expires > Date.now() + 30 * DAY);
  }
});

test('changing plan carries over what the customer paid, not the price after the launch offer', async () => {
  const days = async (paid, ends) => { const w = await world(ends), u = await w.t.user({ balance: 5000 }), now = Date.now(); await w.t.json('/api/plans');
    w.t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, plan_period=? WHERE id=?').run(w.glow.id, now + 20 * DAY, 'month', u.id); w.t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,created_at,approved_at) VALUES (?,?,?,'slip/z','approved','plan','month',?,?)").run(u.id, w.glow.id, paid, now - 10 * DAY, now - 10 * DAY);
    assert.equal((await w.wallet(u, w.plus, 349)).status, 200); return (w.me(u).plan_expires - now) / DAY - 30; };
  const kept = 20 * 259 / 349, near = (a, b) => assert.ok(Math.abs(a - b) < 0.05, a + ' vs ' + b);
  near(await days(259, DAY), kept); near(await days(259, -DAY), kept); near(await days(349, -DAY), 20);
});

test('the coupon preview counts from the price the customer sees', async () => {
  const w = await world(-MIN), u = await w.t.user(); w.t.DB.raw.prepare("INSERT INTO coupons (code,kind,value,max_uses,active,created_at) VALUES ('TEN','percent',10,5,1,1)").run();
  const ask = shown => w.t.json('/api/coupon/check', { method: 'POST', cookie: u.cookie, body: { plan_id: w.glow.id, code: 'TEN', shown } });
  const amount = r => r.data.amount ?? r.data.pay ?? r.data.total; assert.equal(amount(await ask(259)), 233.1); assert.equal(amount(await ask(349)), 314.1); assert.equal(amount(await ask()), 314.1);
});

test('a plan without any Claude model gets no Claude gift', async () => {
  const { applyPayment } = await import('../src/billing.js'), w = await world(DAY), flare = addPlan(w.t.DB, { name: 'Flare', price: 1490, limit_week: 894, models: [w.sol.id] }), max = addPlan(w.t.DB, { name: 'Max', price: 1490, limit_week: 745, models: [w.sol.id, w.opus.id] });
  for (const [p, n] of [[flare, 0], [max, 1]]) { const u = await w.t.user(); await applyPayment(w.t.env, { id: p.id, user_id: u.id, kind: 'plan', plan_id: p.id, amount: 1490, slip_key: 'slip/a', period: 'month', created_at: Date.now() }); assert.equal(w.t.DB.raw.prepare('SELECT COUNT(*) n FROM claude_credits WHERE user_id=?').get(u.id).n, n, p.name); }
});

test('back office: a later price needs a date, and a new offer forgets the old one; a plan can be sold by contact only', async () => {
  const w = await world(-1000), a = await w.t.user({ role: 'admin' }); await w.t.json('/api/plans'); assert.equal(w.plan().price_prev, 259);
  const row = (await w.t.json('/api/admin/plans', { cookie: a.cookie })).data.find(p => p.id === w.glow.id), put = b => w.t.json('/api/admin/plans/' + w.glow.id, { method: 'PUT', cookie: a.cookie, body: { ...row, ...b } });
  assert.equal((await put({ price_next: 399, price_next_at: null })).status, 400);
  const at = Date.now() + 3 * DAY; assert.equal((await put({ price: 299, price_next: 399, price_next_at: at, contact: 1 })).status, 200); assert.deepEqual({ ...w.plan() }, { price: 299, price_next: 399, price_prev: null, price_next_at: at });
  const c = await world(DAY); c.t.DB.raw.prepare('UPDATE plans SET contact=1 WHERE id=?').run(c.glow.id); const l = (await c.t.json('/api/plans')).data; assert.equal(l.find(x => x.id === c.glow.id).contact, true); assert.ok(!('contact' in l.find(x => x.id === c.plus.id)));
});
