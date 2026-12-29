import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan } from './helpers.mjs';

const DAY = 864e5;

test('free user with no wallet money sees the cheapest plan (Go first) to buy on /api/me; not once they top up or hold a pack', async () => {
  const t = await makeEnv();
  const m = addModel(t.DB, { name: 'M', base_url: 'http://x' });
  t.DB.raw.exec('UPDATE plans SET active=0 WHERE price>0'); // seeded plans off
  addPlan(t.DB, { name: 'Plus', price: 349, models: [m.id] }); const go = addPlan(t.DB, { name: 'Go', price: 69, models: [m.id] }); addPlan(t.DB, { name: 'Mini', price: 49, models: [m.id] });
  const u = await t.user({ balance: 0 });
  const me = (await t.json('/api/me', { cookie: u.cookie })).data;
  assert.deepEqual({ id: me.starter.id, name: me.starter.name, price: me.starter.price }, { id: go.id, name: 'Go', price: 69 }, 'the Go plan is offered even if a cheaper plan exists');
  t.DB.raw.prepare('UPDATE users SET balance=50 WHERE id=?').run(u.id);
  assert.equal((await t.json('/api/me', { cookie: u.cookie })).data.starter, null, 'has wallet money: no banner');
  const p = await t.user({ balance: 0 }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(go.id, Date.now() + 9 * DAY, p.id);
  assert.equal((await t.json('/api/me', { cookie: p.cookie })).data.starter, null, 'paid plan: no banner');
});

test('welcome email says how to start (top up credit or the Go plan) and never promises free use', async () => {
  const t = await makeEnv({ RESEND_KEY: 'k' });
  addPlan(t.DB, { name: 'Go', price: 69 });
  const real = globalThis.fetch, mails = [];
  globalThis.fetch = async (url, o) => { if (String(url).includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return new Response('{}'); } return real(url, o); };
  try {
    const { welcomeMail } = await import('../src/core.js');
    await welcomeMail(t.env, { email: 'new@example.com' });
  } finally { globalThis.fetch = real; }
  assert.equal(mails.length, 1); assert.match(mails[0].subject, /ยินดีต้อนรับ/);
  assert.match(mails[0].html, /เติมเครดิต/); assert.match(mails[0].html, /Go ฿69/); assert.doesNotMatch(mails[0].html, /ใช้ฟรี|ฟรีไม่จำกัด/);
});

test('Free → customer: share of sign-ups who paid real money within 1 and 7 days; coupons, wallet-paid and admins do not count', async () => {
  const t = await makeEnv(), now = Date.now(), adm = await t.user({ role: 'admin' });
  const mk = async (ago) => { const u = await t.user(); t.DB.raw.prepare('UPDATE users SET created_at=? WHERE id=?').run(now - ago, u.id); return u; };
  const pay = (u, after, kind = 'topup', slip = 'slip/x' + Math.random()) => t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,status,kind,slip_key,created_at,approved_at) VALUES (?,0,100,'approved',?,?,?,?)").run(u.id, kind, slip, now, (t.DB.raw.prepare('SELECT created_at c FROM users WHERE id=?').get(u.id).c) + after);
  const a = await mk(10 * DAY), b = await mk(10 * DAY), c = await mk(10 * DAY), d = await mk(10 * DAY), e = await mk(3600e3);
  pay(a, 3600e3); pay(b, 3 * DAY, 'plan'); pay(c, 2 * DAY, 'plan', 'coupon'); pay(e, 60e3);
  t.DB.raw.prepare('UPDATE users SET created_at=? WHERE id=?').run(now - 10 * DAY, adm.id);
  const { conversion } = await import('../src/runway.js');
  const r = await conversion(t.env, now);
  assert.equal(r.signups30, 5);
  assert.deepEqual([r.d1.n, r.d1.of], [1, 4], 'only people who signed up over a day ago are counted for 1 day');
  assert.deepEqual([r.d7.n, r.d7.of], [2, 4]); assert.equal(r.d7.pct, 50);
  assert.ok(d);
});
