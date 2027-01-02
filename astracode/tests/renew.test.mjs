// ต่ออายุ: แถบเตือนในแอป (/api/me → renew) · อีเมลก่อนหมดและหลังหมดมีปุ่มไปหน้าจ่ายเงิน · อัตราต่ออายุในหลังบ้าน
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';

const DAY = 864e5;
const catchMail = () => { const mails = [], real = globalThis.fetch; globalThis.fetch = async (url, o) => { if (String(url).includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return new Response('{}'); } return real(url, o); }; return { mails, stop: () => { globalThis.fetch = real; } }; };
const setPlan = (t, u, plan, exp) => t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, reminded_at=NULL WHERE id=?').run(plan.id, exp, u.id);
const me = async (t, u) => (await t.json('/api/me', { cookie: u.cookie })).data;

test('renew offer: shown from 3 days before expiry to 14 days after, with the personal code once the reminder went out; the email button, the push and the in-app link all open the pay page of the same plan', async () => {
  const t = await makeEnv({ RESEND_KEY: 'r', PUBLIC_URL: 'https://k.test' }); await t.json('/api/version');
  const plus = addPlan(t.DB, { name: 'Plus', price: 349 }), go = addPlan(t.DB, { name: 'Go', price: 69 }); t.DB.raw.prepare('UPDATE plans SET once=1, days=7 WHERE id=?').run(go.id);
  const u = await t.user(), now = Date.now(), m = catchMail();
  try {
    setPlan(t, u, plus, now + 10 * DAY); assert.equal((await me(t, u)).renew, null, 'not yet: 10 days left');
    setPlan(t, u, plus, now + 2 * DAY);
    let r = (await me(t, u)).renew; assert.deepEqual([r.plan_id, r.name, r.lapsed, r.code], [plus.id, 'Plus', false, null]);
    const { cron } = await import('../src/jobs.js'); await cron(t.env);
    r = (await me(t, u)).renew; assert.match(r.code, /^RENEW/); assert.equal(r.pct, 10);
    const link = `/plans?plan=${plus.id}&coupon=${r.code}`;
    const first = m.mails.find(x => /ต่ออายุวันนี้/.test(x.subject)); assert.ok(first, 'reminder email sent'); assert.ok(first.html.includes(`href="https://k.test${link}"`), 'email button opens the pay page with the code');
    const chk = await t.json('/api/coupon/check', { method: 'POST', cookie: u.cookie, body: { code: r.code, plan_id: plus.id, period: 'month' } });
    assert.equal(chk.status, 200, JSON.stringify(chk.data)); assert.equal(chk.data.discount, 34.9, 'the code from the link is accepted for this plan');

    // หมดไปแล้ว 1 วัน ยังไม่ต่อ: แถบเปลี่ยนเป็น "หมดแล้ว" และมีอีเมลเตือนอีก 1 ครั้ง
    t.DB.raw.prepare('UPDATE users SET plan_expires=?, reminded_at=? WHERE id=?').run(now - DAY, now - DAY, u.id);
    t.DB.raw.prepare("UPDATE coupons SET expires=? WHERE code LIKE 'RENEW%'").run(now + 2 * DAY);
    r = (await me(t, u)).renew; assert.equal(r.lapsed, true); assert.match(r.code, /^RENEW/);
    await cron(t.env); await cron(t.env);
    const late = m.mails.filter(x => /หมดแล้ว/.test(x.subject)); assert.equal(late.length, 1, 'one follow-up only');
    assert.ok(late[0].html.includes(`href="https://k.test${link}"`)); assert.match(late[0].html, /ยังอยู่ครบ/);

    t.DB.raw.prepare("UPDATE coupons SET expires=? WHERE code LIKE 'RENEW%'").run(now - 1);
    r = (await me(t, u)).renew; assert.equal(r.code, null, 'expired code is not offered'); assert.equal(r.lapsed, true);
    setPlan(t, u, plus, now - 20 * DAY); assert.equal((await me(t, u)).renew, null, 'gone for 20 days: the strip stops');
    setPlan(t, u, go, now + DAY); assert.equal((await me(t, u)).renew, null, 'one-time plans use the upgrade offer instead');
    setPlan(t, u, plus, now + DAY); t.DB.raw.prepare('UPDATE users SET auto_renew=1, balance=500 WHERE id=?').run(u.id);
    assert.equal((await me(t, u)).renew, null, 'auto-renew with enough Wallet: nothing to do');
  } finally { m.stop(); }
});

test('win-back email: someone whose paid plan ran out gets a Renew button to that plan; a free user keeps the old message', async () => {
  const t = await makeEnv({ RESEND_KEY: 'r', PUBLIC_URL: 'https://k.test' }); await t.json('/api/version');
  const plus = addPlan(t.DB, { name: 'Plus', price: 349 }), paid = await t.user(), free = await t.user(), m = catchMail();
  const realNow = Date.now, at = new Date(new Date().toISOString().slice(0, 10) + 'T03:10:00Z').getTime(); Date.now = () => at; // 10:10 เวลาไทย
  try {
    setPlan(t, paid, plus, at - 10 * DAY);
    for (const u of [paid, free]) t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,1,1,1,0,0,0,?,'chat')").run(u.id, at - 14.5 * DAY);
    const { cron } = await import('../src/jobs.js'); await cron(t.env);
    const a = m.mails.find(x => x.to === paid.email), b = m.mails.find(x => x.to === free.email);
    assert.match(a.subject, /แพลน Plus หมดแล้ว/); assert.ok(a.html.includes(`href="https://k.test/plans?plan=${plus.id}"`)); assert.match(a.html, /Renew plan/);
    assert.match(b.subject, /คิดถึงนะ/); assert.ok(b.html.includes('href="https://k.test/chat"'));
    const held = () => t.DB.raw.prepare("SELECT COUNT(*) n FROM rate WHERE key LIKE 'winback:%'").get().n;
    assert.equal(held(), 2, 'delivered: not contacted again for 60 days');
    // อีเมลไม่ออกและไม่มี push: ไม่ใช้สิทธิ์ 60 วันของลูกค้าทิ้ง และแคมเปญในหลังบ้านไม่ออกโค้ดเปล่า
    t.DB.raw.prepare("DELETE FROM rate WHERE key LIKE 'winback:%'").run(); delete t.env.RESEND_KEY; await cron(t.env);
    assert.equal(held(), 0, 'nothing reached the user, so the 60-day slot is released');
    const adm = await t.user({ role: 'admin' }), run = await t.json('/api/admin/winback', { method: 'POST', cookie: adm.cookie, body: { segment: 'paid_lapsed', percent: 15, days: 14, dry_run: false, confirm: 'SEND' } });
    assert.equal(run.status, 400); assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM coupons WHERE code LIKE 'BACK%'").get().n, 0, 'no code issued for an email that cannot be sent');
  } finally { Date.now = realNow; m.stop(); }
});

test('admin KPI: renewal rate counts plan periods that ended 3+ days ago and were bought again within 7 days; one-time plans are counted apart; test accounts are left out', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  const plus = addPlan(t.DB, { name: 'Plus', price: 349 }), go = addPlan(t.DB, { name: 'Go', price: 69 }); t.DB.raw.prepare('UPDATE plans SET once=1, days=7 WHERE id=?').run(go.id);
  const now = Date.now(), pay = (u, plan, at) => t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,created_at,approved_at,kind,period) VALUES (?,?,?,'s','approved',?,?,'plan','month')").run(u.id, plan.id, plan.price, at, at);
  const [a, b, c, d, e, tester] = await Promise.all([t.user(), t.user(), t.user(), t.user(), t.user(), t.user()]);
  pay(a, plus, now - 40 * DAY); pay(a, plus, now - 11 * DAY); // ต่ออายุ: รอบแรกหมด 10 วันก่อน ซื้อใหม่ก่อนหมด 1 วัน
  pay(b, plus, now - 45 * DAY);                               // หมด 15 วันก่อน ไม่ต่อ
  pay(c, plus, now - 31 * DAY);                               // หมดเมื่อวาน: ยังไม่ครบ 3 วัน ไม่นับ
  pay(d, go, now - 20 * DAY); pay(d, plus, now - 12 * DAY);   // Go หมด 13 วันก่อน แล้วซื้อ Plus
  pay(e, go, now - 15 * DAY);                                 // Go หมดแล้วหาย
  pay(tester, plus, now - 45 * DAY); t.DB.raw.prepare('UPDATE users SET no_report=1 WHERE id=?').run(tester.id);
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plus.id, now + 2 * DAY, d.id);
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plus.id, now - 5 * DAY, b.id);
  const { renewStats } = await import('../src/renew.js'), s = await renewStats(t.env, 30);
  assert.deepEqual(s.monthly, { due: 2, renewed: 1, rate: 50 }); assert.deepEqual(s.trial, { due: 2, renewed: 1, rate: 50 });
  assert.equal(s.soon7, 1); assert.equal(s.lapsed14, 1);
  const adm = await t.user({ role: 'admin' }), st = (await t.json('/api/admin/stats?days=30', { cookie: adm.cookie })).data;
  assert.equal(st.renew.monthly.rate, 50, 'shown on the admin overview');
});

test('emails that fail to send are logged without the address (once an hour) and shown on the admin renewal card', async () => {
  const t = await makeEnv({ RESEND_KEY: 'r' }); await t.json('/api/version');
  const real = globalThis.fetch; globalThis.fetch = async (url, o) => String(url).includes('api.resend.com') ? new Response('{"message":"You can only send testing emails to your own email address (owner@x.dev)"}', { status: 403 }) : real(url, o);
  try {
    const { mail } = await import('../src/billing.js');
    assert.equal(await mail(t.env, 'cust@y.dev', 's', 'h'), false); await mail(t.env, 'cust2@y.dev', 's', 'h');
    const rows = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='mailfail'").all();
    assert.equal(rows.length, 1); assert.match(rows[0].detail, /^Resend 403: .*only send testing emails/); assert.doesNotMatch(rows[0].detail, /@/);
    const { renewStats } = await import('../src/renew.js'); assert.match((await renewStats(t.env, 30)).mail_fail.why, /Resend 403/);
  } finally { globalThis.fetch = real; }
});

// ลูกค้าแจ้ง 26 ธ.ค.: ลิมิตเดือนเต็ม จ่ายต่ออายุ แต่ได้แค่วันหมดอายุที่ไกลขึ้น ลิมิตยังเต็มจนรอบเดิมจบ
const spend = (t, u, units, at) => t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,1,1,1,0,?,0,?,'chat')").run(u.id, units, at);
const row = (t, u) => t.DB.raw.prepare('SELECT plan_id, plan_expires, week_start, usage_reset_at, balance FROM users WHERE id=?').get(u.id);
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 6e4, `${m}: ${new Date(a).toISOString()} vs ${new Date(b).toISOString()}`);
const buy = (t, u, plan, period = 'month') => { const fd = new FormData(); fd.append('plan_id', plan.id); fd.append('period', period); fd.append('wallet', '1'); return t.json('/api/pay', { method: 'POST', cookie: u.cookie, rawBody: fd }); };
const world = async () => {
  const t = await makeEnv({ PUBLIC_URL: 'https://k.test' }); await t.json('/api/version'); const pro = addPlan(t.DB, { name: 'Pro', price: 749 }), plus = addPlan(t.DB, { name: 'Plus', price: 349 }), max = addPlan(t.DB, { name: 'Max', price: 1490 });
  for (const [p, w] of [[pro, 300], [plus, 150], [max, 600]]) t.DB.raw.prepare('UPDATE plans SET limit_week=?, limit_4h=?, use_4h=0 WHERE id=?').run(w, w, p.id);
  const now = Date.now(), who = async (plan, left, started, used) => { const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, plan_period=?, week_start=?, sess_start=?, balance=5000 WHERE id=?').run(plan.id, now + left * DAY, 'month', now - started * DAY, now - started * DAY, u.id); spend(t, u, used, now - DAY); return u; };
  return { t, pro, plus, max, now, who, used: async u => (await me(t, u)).usage.pctWeek };
};

test('renewing while the monthly limit is used up starts a new limit at once: one payment, one round, and time paid beyond this round is kept', async () => {
  const { t, pro, now, who, used } = await world();
  const u = await who(pro, 4, 26, 300); assert.equal(await used(u), 100);
  assert.equal((await buy(t, u, pro)).status, 200); assert.equal(await used(u), 0, 'usable right after paying'); near(row(t, u).plan_expires, now + 30 * DAY, 'the used-up days are not added on top');
  assert.equal(row(t, u).balance, 5000 - 749);
  const far = await who(pro, 64, 26, 320); await buy(t, far, pro); assert.equal(await used(far), 0); near(row(t, far).plan_expires, now + 90 * DAY, 'two months paid ahead stay (64 - 4 + 30)');
  const y = await who(pro, 4, 26, 300); t.DB.raw.prepare('UPDATE plans SET price_year=1200 WHERE id=?').run(pro.id); assert.equal((await buy(t, y, pro, 'year')).status, 200); assert.equal(await used(y), 0); near(row(t, y).plan_expires, now + 365 * DAY, 'a year from today');
});

test('renewing with limit left keeps the round and adds the days, as before', async () => {
  const { t, pro, now, who, used } = await world(), u = await who(pro, 4, 26, 270); assert.equal(await used(u), 90);
  await buy(t, u, pro); assert.equal(await used(u), 90, 'nothing is thrown away'); near(row(t, u).plan_expires, now + 34 * DAY, 'days added after the old end');
});

test('other ways to pay with a used-up limit: a plan that already ended, a smaller plan, a bigger plan, and automatic renewal', async () => {
  const { t, pro, plus, max, now, who, used } = await world();
  const late = await who(pro, -1, 20, 300); await buy(t, late, pro); assert.equal(await used(late), 0, 'the old round would have gone on for 10 days'); near(row(t, late).plan_expires, now + 30 * DAY, 'full month');
  const down = await who(pro, 4, 26, 300); await buy(t, down, plus); assert.equal(await used(down), 0, 'what was used on Pro is more than all of Plus'); near(row(t, down).plan_expires, now + 30 * DAY, 'nothing left to carry');
  const up = await who(pro, 4, 26, 300); await buy(t, up, max); assert.equal(await used(up), 50, 'a bigger plan has room at once, the round goes on'); assert.ok(row(t, up).plan_expires > now + 31 * DAY, 'time left is carried by value');
  const auto = await who(pro, .5, 20, 300); t.DB.raw.prepare('UPDATE users SET auto_renew=1 WHERE id=?').run(auto.id); const { cron } = await import('../src/jobs.js'); await cron(t.env); await cron(t.env);
  assert.equal(row(t, auto).balance, 5000 - 749, 'charged once'); assert.equal(await used(auto), 0); near(row(t, auto).plan_expires, now + 30.5 * DAY, 'automatic renewal');
  const some = await who(pro, .5, 20, 100); t.DB.raw.prepare('UPDATE users SET auto_renew=1 WHERE id=?').run(some.id); await cron(t.env); assert.ok(await used(some) > 30, 'limit left: the round goes on');
});

test('a shared team plan and a plan given by the admin follow the same rule', async () => {
  const { t, pro, now, who, used } = await world(), team = addPlan(t.DB, { name: 'Team 3', price: 1090 }); t.DB.raw.prepare('UPDATE plans SET seats=3, shared_pool=1, limit_week=400, limit_4h=400, use_4h=0 WHERE id=?').run(team.id);
  const o = await t.user(), mate = await t.user(); t.DB.raw.prepare('UPDATE users SET balance=5000 WHERE id=?').run(o.id); assert.equal((await buy(t, o, team)).status, 200);
  const tm = t.DB.raw.prepare('SELECT * FROM teams WHERE owner_id=?').get(o.id); t.DB.raw.prepare("INSERT INTO team_members (team_id,user_id,role,joined_at) VALUES (?,?,'member',?)").run(tm.id, mate.id, now - 26 * DAY); t.DB.raw.prepare('UPDATE team_members SET joined_at=? WHERE user_id=?').run(now - 26 * DAY, o.id);
  t.DB.raw.prepare('UPDATE teams SET week_start=?, sess_start=?, expires=? WHERE id=?').run(now - 26 * DAY, now - 26 * DAY, now + 4 * DAY, tm.id); spend(t, mate, 390, now - DAY); spend(t, o, 10, now - DAY); assert.equal(await used(mate), 100);
  await buy(t, o, team); assert.equal(await used(mate), 0, 'everyone in the team can go on'); near(t.DB.raw.prepare('SELECT expires FROM teams WHERE id=?').get(tm.id).expires, now + 30 * DAY, 'team end');
  const adm = await t.user({ role: 'admin' }), u = await who(pro, 34, 26, 300), give = days => t.json('/api/admin/users/' + u.id, { method: 'PUT', cookie: adm.cookie, body: { plan_id: pro.id, days } });
  assert.equal((await give(30)).status, 200); assert.equal(await used(u), 0, 'a given plan can be used'); near(row(t, u).plan_expires, now + 34 * DAY, 'days already paid for are not cut');
});
