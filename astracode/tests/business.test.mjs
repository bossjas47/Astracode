// แพลนทีม (Business): ลิมิตก้อนเดียวของทีม · ซื้อลิมิตเพิ่ม · เพิ่มคนกลางเดือน · คนเข้าออก · แพลนเดิมที่ปิดขาย · เตือนหัวหน้า
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';
import { buyPool, growQuote, poolLast } from '../src/teams.js';

const DAY = 864e5, near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m}: ${a} vs ${b}`);
const biz = (t, name, seats, price, o = {}) => { const p = addPlan(t.DB, { name, seats, shared_pool: 1, price, limit_week: price / 2, limit_4h: price / 2, sort: price }); t.DB.raw.prepare('UPDATE plans SET use_4h=0, price_year=?, active=?, contact=? WHERE id=?').run(price * 10, o.active ?? 1, o.contact ? 1 : null, p.id); return p; };
const pay = (t, u, plan, o = {}) => { const fd = new FormData(); for (const [k, v] of Object.entries({ plan_id: plan.id, period: 'month', wallet: '1', ...o })) fd.append(k, v); return t.json('/api/pay', { method: 'POST', cookie: u.cookie, rawBody: fd }); };
const row = (t, q, ...a) => t.DB.raw.prepare(q).get(...a), run = (t, q, ...a) => t.DB.raw.prepare(q).run(...a);
const spend = (t, u, units, at) => run(t, 'INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,1,0,0,0,?,?,?)', u.id, units, units, at);
const used = async (t, u) => (await t.json('/api/me', { cookie: u.cookie })).data.usage.pctWeek;
// ทีม 3 คน ซื้อเมื่อ ago วันก่อน รอบเริ่มวันเดียวกัน
async function team(ago = 15, o = {}) {
  const t = await makeEnv({ PUBLIC_URL: 'https://k.test' }); await t.json('/api/version');
  const p3 = biz(t, 'Business 3', 3, 1050), p5 = biz(t, 'Business 5', 5, 1750), pro5 = biz(t, 'Business Pro 5', 5, 3750), big = biz(t, 'Zenith', 20, 17500, { contact: 1 });
  const own = await t.user({ balance: 20000 }), a = await t.user(), b = await t.user(), now = Date.now();
  assert.equal((await pay(t, own, p3, o)).status, 200);
  const tm = row(t, 'SELECT * FROM teams WHERE owner_id=?', own.id), from = now - ago * DAY;
  run(t, 'UPDATE teams SET week_start=?, sess_start=?, expires=? WHERE id=?', from, from, tm.expires - ago * DAY, tm.id);
  run(t, 'UPDATE team_members SET joined_at=? WHERE user_id=?', from, own.id);
  for (const m of [a, b]) run(t, "INSERT INTO team_members (team_id,user_id,role,joined_at) VALUES (?,?,'member',?)", tm.id, m.id, from);
  run(t, "INSERT OR REPLACE INTO settings (key,value) VALUES ('reset_buy_on','1')");
  return { t, p3, p5, pro5, big, own, a, b, now, tm, from };
}

test('the pool counts people from the day they join, and keeps what a person used when they leave', async () => {
  const { t, own, a, b, now, tm } = await team();
  spend(t, a, 105, now - DAY); assert.equal(await used(t, own), 20);
  const c = await t.user(); spend(t, c, 400, now - 2 * DAY); // ใช้แพลนของตัวเองมาก่อน
  assert.equal((await t.json('/api/team/members/' + b.id, { method: 'DELETE', cookie: own.cookie })).status, 200);
  assert.equal((await t.json('/api/team/join', { method: 'POST', cookie: c.cookie, body: { code: tm.invite_code } })).status, 200);
  assert.equal(await used(t, own), 20, 'use before joining is not the team’s');
  assert.equal((await t.json('/api/team/members/' + a.id, { method: 'DELETE', cookie: own.cookie })).status, 200);
  assert.equal(await used(t, own), 20, 'removing a person does not refill the pool');
  assert.equal((await t.json('/api/team/join', { method: 'POST', cookie: a.cookie, body: { code: tm.invite_code } })).status, 200);
  assert.equal(await used(t, own), 20, 'coming back is not counted twice');
});

test('a full pool: only the leader can buy more, everyone can go on, and two taps at the same moment are charged once', async () => {
  const { t, own, a, now, tm } = await team(); spend(t, a, 525, now - DAY); assert.equal(await used(t, a), 100);
  assert.equal((await t.json('/api/limits/buy', { cookie: a.cookie })).status, 403);
  assert.equal((await t.json('/api/me', { cookie: a.cookie })).data.plan.reset_buy, false); assert.equal((await t.json('/api/me', { cookie: own.cookie })).data.plan.reset_buy, true);
  const q = (await t.json('/api/limits/buy', { cookie: own.cookie })).data.options.find(x => x.pct === 50); assert.deepEqual([q.units, q.price], [262.5, Math.ceil(262.5 * 1.3)]);
  const before = row(t, 'SELECT balance FROM users WHERE id=?', own.id).balance, u = row(t, 'SELECT * FROM users WHERE id=?', own.id), last = await poolLast(t.env, tm.id);
  const r1 = await t.json('/api/limits/buy', { method: 'POST', cookie: own.cookie, body: { pct: 50, price: q.price } }); assert.equal(r1.status, 200, JSON.stringify(r1.data)); assert.equal(r1.data.usage.pctWeek, 50);
  assert.equal((await buyPool(t.env, u, { id: tm.id }, q, last)).error.status, 409, 'the second tap worked out its price before the first one went through');
  assert.equal(row(t, 'SELECT balance FROM users WHERE id=?', own.id).balance, before - q.price); assert.equal(await used(t, a), 50);
  assert.equal(row(t, "SELECT COUNT(*) n FROM team_pool WHERE team_id=? AND kind='buy'", tm.id).n, 1); assert.ok(row(t, "SELECT 1 x FROM team_log WHERE team_id=? AND action='buy limit'", tm.id));
  run(t, 'UPDATE users SET balance=10 WHERE id=?', own.id); assert.equal((await t.json('/api/limits/buy', { method: 'POST', cookie: own.cookie, body: { pct: 50 } })).status, 402); assert.equal(await used(t, a), 50, 'nothing given without money');
});

test('growing mid-month: pays the difference for the days left, same end date, and the limit of this round grows by the same share', async () => {
  const { t, p3, p5, pro5, big, own, a, now, tm } = await team(15); spend(t, a, 262.5, now - DAY);
  const o = (await t.json('/api/team/plans', { cookie: own.cookie })).data; assert.equal(o.plan.id, p3.id); assert.equal(o.members, 3); assert.equal(o.own, undefined);
  assert.deepEqual(o.grow.map(x => x.id), [p5.id, pro5.id], 'bigger plans only, no plan that is sold by contact'); const g = o.grow[0]; near(g.now, 350, 1, 'half a month of the 700 difference');
  const grow = body => t.json('/api/team/grow', { method: 'POST', cookie: own.cookie, body }), bal = () => row(t, 'SELECT balance FROM users WHERE id=?', own.id).balance, b0 = bal();
  assert.equal((await grow({ plan_id: p5.id, price: 100 })).status, 409, 'the price on the page was lower'); assert.equal((await grow({ plan_id: big.id, price: 99999 })).status, 404); assert.equal((await t.json('/api/team/grow', { method: 'POST', cookie: a.cookie, body: { plan_id: p5.id, price: 999 } })).status, 403);
  const rs = await Promise.all([grow({ plan_id: p5.id, price: g.now }), grow({ plan_id: p5.id, price: g.now })]); assert.deepEqual(rs.map(r => r.status).sort(), [200, 409], JSON.stringify(rs.map(r => r.data)));
  near(b0 - bal(), 350, 1, 'charged once'); const x = row(t, 'SELECT * FROM teams WHERE id=?', tm.id); assert.deepEqual([x.plan_id, x.max_seats], [p5.id, 5]); near(x.expires, now + 15 * DAY, 60e3, 'end date');
  near(await used(t, a), 50, .2, 'half used before, half of the new limit left'); // เหลือ 262.5 เดิม + ครึ่งเดือนของส่วนที่เพิ่ม 175 = 437.5 จาก 875
  assert.equal(row(t, "SELECT COUNT(*) n FROM payments WHERE user_id=? AND plan_id=? AND status='approved'", own.id, p5.id).n, 1);
  run(t, 'UPDATE users SET balance=5 WHERE id=?', own.id); const o2 = (await t.json('/api/team/plans', { cookie: own.cookie })).data.grow[0]; assert.equal(o2.id, pro5.id); assert.equal((await grow({ plan_id: pro5.id, price: o2.now })).status, 402); assert.equal(row(t, 'SELECT plan_id FROM teams WHERE id=?', tm.id).plan_id, p5.id);
});

test('growing before the first use starts the round now, and a yearly team pays by the year', async () => {
  const now = Date.now(), cur = { price: 1050, price_year: 10500, limit_week: 525, expires: now + 10 * DAY, week_start: null }, next = { price: 1750, price_year: 17500, limit_week: 875 };
  const q = growQuote(cur, next, 'month', now); assert.equal(q.price, Math.ceil(700 / 3)); assert.equal(q.start, true); near(q.less, 350 * 2 / 3, .01, 'only a third of the extra limit');
  const y = growQuote({ ...cur, expires: now + 200 * DAY }, next, 'year', now); assert.equal(y.price, Math.ceil(7000 / 365 * 200)); assert.deepEqual([y.less, y.start], [0, false]);
  const { t, p5, own, tm } = await team(20); run(t, 'UPDATE teams SET week_start=NULL, sess_start=NULL WHERE id=?', tm.id);
  const g = (await t.json('/api/team/plans', { cookie: own.cookie })).data.grow[0]; assert.equal((await t.json('/api/team/grow', { method: 'POST', cookie: own.cookie, body: { plan_id: p5.id, price: g.now } })).status, 200);
  near(await used(t, own), 350 * 2 / 3 / 875 * 100, .3, 'the part that was not paid for is not given');
});

test('a plan too small for the people in the team is refused before any money moves; the yearly price is carried over at its own rate', async () => {
  const { t, p3, p5, own, now, tm } = await team(0, { period: 'year' }); run(t, 'UPDATE users SET balance=99999 WHERE id=?', own.id);
  const p2 = biz(t, 'Business 2', 2, 700), b0 = 99999, r = await pay(t, own, p2); assert.equal(r.status, 409); assert.match(r.data.error, /3 คน/); assert.equal(row(t, 'SELECT balance FROM users WHERE id=?', own.id).balance, b0);
  assert.equal((await pay(t, own, p5)).status, 200); const left = 365 * (10500 / 365) / (1750 / 30); // มูลค่าที่เหลือของรายปี คิดเป็นวันของแพลนใหม่
  near((row(t, 'SELECT expires FROM teams WHERE id=?', tm.id).expires - now) / DAY, 30 + left, .1, 'days'); assert.ok(p3);
});

test('a team plan that is no longer sold: its leader can renew at the old price, nobody else can buy it', async () => {
  const { t, p3, own, a, tm, now } = await team(28); run(t, 'UPDATE plans SET active=0 WHERE id=?', p3.id); const e0 = row(t, 'SELECT expires FROM teams WHERE id=?', tm.id).expires;
  const o = (await t.json('/api/team/plans', { cookie: own.cookie })).data; assert.deepEqual([o.plan.old, o.plan.renew, o.own?.name, o.own?.price], [true, true, 'Business 3', 1050]); assert.equal(o.own.limit_week, undefined, 'the limit in baht never leaves the server');
  assert.ok(!(await t.json('/api/plans')).data.some(p => p.id === p3.id)); run(t, 'UPDATE users SET balance=5000 WHERE id=?', a.id);
  assert.equal((await pay(t, a, p3)).status, 400); assert.equal((await pay(t, own, p3)).status, 200); near(row(t, 'SELECT expires FROM teams WHERE id=?', tm.id).expires, e0 + 30 * DAY, 60e3, 'one more month');
  run(t, 'UPDATE teams SET expires=? WHERE id=?', now - 31 * DAY, tm.id); assert.equal((await pay(t, own, p3)).status, 400, 'gone for more than a month');
});

test('the leader sees who used more than one person’s share and is told once; the renewal offer goes to the leader only', async () => {
  const { t, own, a, b, now, tm } = await team(5); spend(t, a, 220, now - DAY); spend(t, b, 50, now - DAY);
  const d = (await t.json('/api/team', { cookie: own.cookie })).data, m = d.members.find(x => x.id === a.id); assert.deepEqual([m.pct, m.over, d.team.round.share], [41.9, true, 33.3]); assert.equal(d.members.find(x => x.id === b.id).over, false);
  assert.ok((await t.json('/api/team', { cookie: a.cookie })).data.members.every(x => x.pct === undefined), 'other people do not see it');
  const { limitAlert } = await import('../src/apihelp.js'), { planOf, usageStatus } = await import('../src/core.js'), ua = row(t, 'SELECT * FROM users WHERE id=?', a.id), plan = await planOf(t.env, ua);
  const bell = async u => (await t.json('/api/notifications', { cookie: u.cookie })).data; const text = x => JSON.stringify(x);
  await limitAlert(t.env, ua, plan, await usageStatus(t.env, ua, plan)); await limitAlert(t.env, ua, plan, await usageStatus(t.env, ua, plan));
  assert.equal(row(t, "SELECT COUNT(*) n FROM rate WHERE key LIKE 'teamover:%'").n, 1); assert.match(text(await bell(own)), /เกินส่วนของหนึ่งคน/); assert.doesNotMatch(text(await bell(a)), /เกินส่วนของหนึ่งคน/);
  const me = async u => (await t.json('/api/me', { cookie: u.cookie })).data.renew; assert.equal(await me(own), null); run(t, 'UPDATE teams SET expires=? WHERE id=?', now + 2 * DAY, tm.id);
  assert.deepEqual([(await me(own)).name, (await me(own)).lapsed, await me(a)], ['Business 3', false, null]); run(t, 'UPDATE teams SET expires=? WHERE id=?', now - DAY, tm.id); assert.equal((await me(own)).lapsed, true); assert.equal(await me(a), null);
});
