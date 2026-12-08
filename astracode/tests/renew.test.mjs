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
