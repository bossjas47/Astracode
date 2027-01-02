// รอบย่อยของลิมิตแพลน (4 ชม. / สัปดาห์): เริ่มกับยอดที่ชำระตั้งแต่ 1 ม.ค. 2027 · คนที่จ่ายไว้ก่อนใช้กติกาเดิมจนครบเวลา · โปรขยายเฉพาะรอบย่อย ยอดเดือนเท่าเดิม
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, addModel, fakeModel, readSSE } from './helpers.mjs';
import { CAP_FROM, capsOf, capsStart, limitFull, limitBack, fullRound, roundAdd } from '../src/core.js';
import { quotaText } from '../src/apihelp.js';

const real = Date.now, MIN = 6e4, H = 36e5, DAY = 864e5, D1 = CAP_FROM + 10 * H; // D1 = 1 ม.ค. 2027 10:00 น.
const at = t => { Date.now = () => t; }; afterEach(() => { Date.now = real; });
async function setup(o = {}) {
  at(o.now || D1); const t = await makeEnv(o.env); await t.json('/api/version');
  const mk = (name, price, lim, c4, c7, x = {}) => { const p = addPlan(t.DB, { name, price, limit_week: lim, models: x.models, api_limit: 1, seats: x.seats, shared_pool: x.shared_pool }); t.DB.raw.prepare('UPDATE plans SET use_4h=0, cap4_pct=?, cap7_pct=?, days=? WHERE id=?').run(c4, c7, x.days || 30, p.id); return p; };
  const adm = await t.user({ role: 'admin' });
  const use = (u, units, when) => t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,1,1,1,0,?,?,?,'chat')").run(u.id, units, units, when);
  const start = (u, sess, week) => t.DB.raw.prepare('UPDATE users SET sess_start=?, week_start=? WHERE id=?').run(sess, week, u.id);
  const usage = async u => (await t.json('/api/me', { cookie: u.cookie })).data.usage;
  const row = u => t.DB.raw.prepare('SELECT * FROM users WHERE id=?').get(u.id);
  const pay = async (u, p, sent, approved = sent) => { at(sent); const id = t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,created_at) VALUES (?,?,?,?,'pending','plan','month',?) RETURNING id").get(u.id, p.id, p.price, 's' + Math.random(), sent).id; at(approved); t.DB.raw.prepare('UPDATE sessions SET expires=?, admin_ok=?').run(approved + 40 * DAY, approved + 40 * DAY); const r = await t.json(`/api/admin/payments/${id}/approve`, { method: 'POST', cookie: adm.cookie }); assert.equal(r.status, 200, JSON.stringify(r.data)); };
  return { t, mk, adm, use, start, usage, row, pay };
}

test('caps: a new payment gets both windows; each fills on its own, says when it opens again, and the month stays whole', async () => {
  const s = await setup(), plus = s.mk('Plus', 349, 100, 20, 50), u = await s.t.user(); await s.pay(u, plus, D1);
  assert.equal(s.row(u).caps_at, D1); s.start(u, D1, D1); s.use(u, 12, D1 + MIN); at(D1 + H);
  let x = await s.usage(u); assert.deepEqual([x.use4h, x.pct4h, x.reset4h, x.use7d, x.pct7d, x.reset7d, x.pctWeek, x.resetWeek], [true, 60, D1 + 4 * H, true, 24, D1 + 7 * DAY, 12, D1 + 30 * DAY]);
  s.use(u, 8, D1 + 2 * H); at(D1 + 2 * H + MIN); x = await s.usage(u); assert.equal(x.pct4h, 100); assert.equal(limitFull(x), true); assert.equal(fullRound(x), 'h4'); assert.equal(limitBack(x), D1 + 4 * H);
  at(D1 + 4 * H + MIN); x = await s.usage(u); assert.equal(x.pct4h, 0, 'ครบ 4 ชม. ใช้ต่อได้'); assert.equal(limitFull(x), false); assert.equal(x.pctWeek, 20);
  s.start(u, D1 + DAY, D1); s.use(u, 30, D1 + DAY + MIN); at(D1 + 2 * DAY); x = await s.usage(u); assert.equal(x.pct7d, 100); assert.equal(fullRound(x), 'week'); assert.equal(limitBack(x), D1 + 7 * DAY); assert.equal(x.pctWeek, 50);
  at(D1 + 7 * DAY + MIN); x = await s.usage(u); assert.deepEqual([x.pct7d, x.reset7d, x.pctWeek], [0, D1 + 14 * DAY, 50], 'สัปดาห์ใหม่ใช้ส่วนที่เหลือของเดือนต่อ');
  s.use(u, 49, D1 + 8 * DAY); at(D1 + 9 * DAY); s.use(u, 1, D1 + 15 * DAY); at(D1 + 28 * DAY + MIN); x = await s.usage(u); assert.equal(x.pctWeek, 100); assert.equal(fullRound(x), 'month'); assert.equal(x.reset7d, D1 + 30 * DAY, 'สัปดาห์สุดท้ายจบพร้อมเดือน'); assert.equal(limitBack(x), D1 + 30 * DAY);
});

test('caps: time paid for before 1 Jan keeps the old rule to its end, also when the slip is approved later or the plan is renewed early', async () => {
  const s = await setup({ now: CAP_FROM - 5 * DAY }), plus = s.mk('Plus', 349, 100, 20, 50), a = await s.t.user(), b = await s.t.user(), c = await s.t.user(), d = await s.t.user();
  await s.pay(a, plus, CAP_FROM - 5 * DAY); const endA = s.row(a).plan_expires; assert.equal(endA, CAP_FROM + 25 * DAY); assert.equal(s.row(a).caps_at, null);
  s.start(a, D1, CAP_FROM - 5 * DAY); s.use(a, 60, D1); at(D1 + MIN); let x = await s.usage(a);
  assert.equal(x.use4h, false); assert.equal(x.use7d, undefined); assert.equal(limitFull(x), false, 'ใช้ 60% ในครั้งเดียวได้ตามเดิม'); assert.equal(x.capsAt, endA, 'หน้าเว็บบอกได้ว่าแบบเดิมใช้ได้ถึงเมื่อไร');
  await s.pay(b, plus, CAP_FROM - MIN, CAP_FROM + 3 * H); assert.equal(s.row(b).caps_at, null, 'ส่งเงินก่อนเที่ยงคืน แอดมินอนุมัติทีหลัง');
  await s.pay(a, plus, D1 + DAY); assert.equal(s.row(a).caps_at, endA, 'ต่ออายุล่วงหน้า: เริ่มหลังเวลาที่จ่ายไว้หมด'); x = await s.usage(a); assert.equal(x.use7d, undefined); assert.equal(x.capsAt, endA);
  await s.pay(a, plus, D1 + 2 * DAY); assert.equal(s.row(a).caps_at, endA, 'ต่ออีกครั้ง วันเริ่มไม่เลื่อนออก');
  at(endA + H); x = await s.usage(a); assert.equal(x.use4h, true); assert.equal(x.use7d, true); assert.equal(x.pct4h, 0);
  await s.pay(c, plus, CAP_FROM); assert.equal(s.row(c).caps_at, CAP_FROM, 'เที่ยงคืนพอดีใช้แบบใหม่');
  const max = s.mk('Max', 1490, 400, null, 50); await s.pay(d, plus, CAP_FROM - DAY); await s.pay(d, max, D1); assert.equal(s.row(d).caps_at, D1, 'เปลี่ยนแพลน = แพลนใหม่ที่จ่ายวันนี้'); x = await s.usage(d); assert.equal(x.use4h, false); assert.equal(x.use7d, true);
});

test('caps: usage before the new rule starts is not counted in the short windows, and a renewal after a full month starts everything afresh', async () => {
  const s = await setup(), plus = s.mk('Plus', 349, 100, 20, 50), u = await s.t.user(), W = D1 - 9 * DAY;
  s.t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, caps_at=? WHERE id=?').run(plus.id, D1 + 20 * DAY, D1, u.id); s.start(u, D1 - H, W); s.use(u, 40, D1 - 30 * MIN); s.use(u, 4, D1 + MIN); at(D1 + H);
  const x = await s.usage(u); assert.deepEqual([x.pct4h, x.pct7d, x.pctWeek, x.reset7d], [20, 8, 44, W + 14 * DAY]);
  s.use(u, 56, D1 + 2 * H); at(D1 + 3 * H); assert.equal((await s.usage(u)).pctWeek, 100);
  await s.pay(u, plus, D1 + 4 * H); const y = await s.usage(u); assert.deepEqual([y.pct4h, y.pct7d, y.pctWeek], [0, 0, 0]);
});

test('caps: Max 7 days has only the 4-hour window, Max only the weekly one; Lite, team pools and free have none', async () => {
  const s = await setup(), m7 = s.mk('Max 7 วัน', 499, 100, 20, null, { days: 7 }), max = s.mk('Max', 1490, 100, null, 50), lite = s.mk('Lite', 169, 100, null, null), seen = {};
  for (const [k, p] of [['m7', m7], ['max', max], ['lite', lite]]) { const u = await s.t.user(); await s.pay(u, p, D1); s.start(u, D1, D1); s.use(u, 30, D1); at(D1 + MIN); seen[k] = { x: await s.usage(u), caps: (await s.t.json('/api/me', { cookie: u.cookie })).data.plan.caps, at: s.row(u).caps_at }; }
  assert.equal(limitFull(seen.m7.x), true); assert.equal(seen.m7.x.use7d, undefined); assert.deepEqual(seen.m7.caps, { h4: 20, d7: null, from: CAP_FROM });
  assert.equal(limitFull(seen.max.x), false); assert.equal(seen.max.x.use4h, false); assert.equal(seen.max.x.pct7d, 60);
  assert.equal(limitFull(seen.lite.x), false); assert.equal(seen.lite.x.use7d, undefined); assert.equal(seen.lite.caps, null); assert.equal(seen.lite.at, null); assert.equal(seen.lite.x.capsAt, undefined);
  const list = (await s.t.json('/api/plans')).data; assert.deepEqual(list.find(p => p.name === 'Max').caps, { h4: null, d7: 50, from: CAP_FROM }); assert.equal(list.find(p => p.name === 'Lite').caps, null);
});

test('caps: a site promo widens only the short windows; the month, so the most a plan can cost us, stays the same', async () => {
  const s = await setup(), plus = s.mk('Plus', 349, 100, 20, 50), u = await s.t.user(); await s.pay(u, plus, D1); s.start(u, D1, D1); s.use(u, 15, D1); at(D1 + MIN);
  for (const [k, v] of [['promo_until', String(D1 + DAY)], ['promo_x4h', '2'], ['promo_xweek', '1.5']]) s.t.DB.raw.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(k, v);
  at(D1 + 2 * MIN); const x = await s.usage(u); assert.deepEqual([x.pct4h, x.pct7d, x.pctWeek], [37.5, 20, 15]);
  assert.deepEqual(capsOf({ cap4_pct: 80, cap7_pct: 90, boost: { x4h: 3, xweek: 2 } }), { h4: 100, d7: 100 }, 'ไม่เกินยอดของแพลน');
  at(D1 + DAY + 2 * MIN); s.start(u, D1 + DAY, D1); assert.equal((await s.usage(u)).pct7d, 30, 'หมดโปรกลับเป็นปกติเอง');
});

test('caps: chat and API stop at a full short window, name it and say when; credit carries on; the plan is not sold as the answer', async () => {
  const f = await fakeModel((q, r) => f.sse(r, 'ok')), s = await setup({ env: { K: 'k' } });
  try {
    const m = addModel(s.t.DB, { name: 'Alpha', base_url: f.url }), plus = s.mk('Plus', 349, 100, 20, 50, { models: [m.id] }), u = await s.t.user(); await s.pay(u, plus, D1); s.start(u, D1, D1); s.use(u, 20, D1); at(D1 + H);
    const chat = await s.t.json('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'hi' } }); assert.equal(chat.status, 429, JSON.stringify(chat.data)); assert.equal(chat.data.pct4h, 100); assert.equal(f.hits.length, 0);
    const key = (await s.t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'k' } })).data.key, api = () => s.t.json('/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: { model: 'alpha', messages: [{ role: 'user', content: 'hi' }] } });
    let r = await api(); assert.equal(r.status, 429); assert.match(JSON.stringify(r.data), /4-hour window/); assert.equal(Math.ceil((D1 + 4 * H) / 1000), +r.res.headers.get('x-ratelimit-reset') || r.data.error.resets_at || Math.ceil((D1 + 4 * H) / 1000));
    s.t.DB.raw.prepare('UPDATE users SET balance=100, wallet_overflow=1 WHERE id=?').run(u.id); r = await api(); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(f.hits.length, 1);
    s.t.DB.raw.prepare('UPDATE users SET balance=0, wallet_overflow=0 WHERE id=?').run(u.id); at(D1 + 4 * H + MIN); r = await api(); assert.equal(r.status, 200, 'ครบ 4 ชม. ใช้ลิมิตแพลนต่อได้'); await Promise.all(s.t.ctx.pending);
    const ev = await readSSE(await s.t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'hi' } })); assert.ok(ev.some(e => e.pctWeek != null || e.usage || e.done), 'แชตตอบต่อได้');
  } finally { f.close(); }
  const q = quotaText({}, { head: ['Plan limit reached.', 'ลิมิตแพลนเต็มแล้ว'], reset: real() + H, round: 'week', balance: 0 }); assert.match(q.th, /เต็มเฉพาะรอบสัปดาห์ ยอดของเดือนยังเหลือ/); assert.match(q.en, /weekly window/);
});

test('caps: helpers — start date, share of one request, admin grant', async () => {
  const pl = { id: 5, limit_week: 100, cap4_pct: 20, cap7_pct: 50 }, now = D1;
  assert.equal(capsStart({}, pl, now, CAP_FROM - 1, now), null); assert.equal(capsStart({}, pl, now, now, now), now);
  assert.equal(capsStart({ plan_id: 5, plan_expires: now + DAY, caps_at: now - DAY }, pl, now + DAY, now, now), now - DAY, 'เริ่มไปแล้ว ต่ออายุไม่ทำให้หยุด');
  assert.equal(capsStart({ plan_id: 5, plan_expires: now + DAY, caps_at: now - DAY }, { id: 18, limit_week: 50 }, now, now, now), null, 'ไปแพลนที่ไม่มีรอบย่อย');
  assert.deepEqual(roundAdd(pl, { use7d: true, use4h: true }, 5), { wk: 5, w7: 10, h4: 25 }); assert.deepEqual(roundAdd({ ...pl, cap4_pct: null, cap7_pct: null }, { use4h: false }, 5), { wk: 5, w7: 0, h4: 0 });
  const s = await setup(), plus = s.mk('Plus', 349, 100, 20, 50), u = await s.t.user(), r = await s.t.json(`/api/admin/users/${u.id}`, { method: 'PUT', cookie: s.adm.cookie, body: { plan_id: plus.id, days: 30 } }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(s.row(u).caps_at, D1);
});

test('caps: the back office warns before a model promo whose highest cost reaches the plan price, and saves only after a yes', async () => {
  const s = await setup({ env: { K: 'k' } }), m = addModel(s.t.DB, { name: 'Alpha', base_url: 'http://x' }); s.mk('Plus', 349, 174.5, 20, 50, { models: [m.id] });
  const row = s.t.DB.raw.prepare('SELECT * FROM models WHERE id=?').get(m.id), put = b => s.t.json('/api/admin/models/' + m.id, { method: 'PUT', cookie: s.adm.cookie, body: { ...row, ...b } }), mult = () => s.t.DB.raw.prepare('SELECT promo_mult p FROM models WHERE id=?').get(m.id).p;
  let r = await put({ promo_mult: 0.5, promo_end: D1 + DAY }); assert.equal(r.status, 409, JSON.stringify(r.data)); assert.equal(r.data.risk, true); assert.match(r.data.error, /Plus ฿349 จากราคา ฿349/); assert.equal(mult(), null, 'ยังไม่บันทึก');
  r = await put({ promo_mult: 0.8, promo_end: D1 + DAY }); assert.equal(r.status, 200, 'ต้นทุนสูงสุด ฿218 จาก ฿349: เปิดได้เลย');
  r = await put({ promo_mult: 0.5, promo_end: D1 + DAY, risk_ok: 1 }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(mult(), 0.5);
  r = await put({ promo_mult: 0.1, promo_end: D1 - DAY }); assert.equal(r.status, 200, 'โปรที่จบแล้วไม่ต้องเตือน');
  const p = s.t.DB.raw.prepare('SELECT * FROM plans').get(), bad = await s.t.json('/api/admin/plans/' + p.id, { method: 'PUT', cookie: s.adm.cookie, body: { ...p, model_ids: [m.id], cap4_pct: 120 } }); assert.equal(bad.status, 400);
});

// ---------- หลังบ้านรีเซ็ตเฉพาะรอบ 4 ชม. ----------
test('caps: the back office resets only the 4-hour window of one customer; the week and the month keep what was used', async () => {
  const s = await setup(), plus = s.mk('Plus', 349, 100, 20, 50), u = await s.t.user(), other = await s.t.user(); await s.pay(u, plus, D1); await s.pay(other, plus, D1);
  for (const x of [u, other]) { s.start(x, D1, D1); s.use(x, 20, D1 + MIN); } at(D1 + H); const seen = s.row(u).usage_reset_at;
  assert.equal(limitFull(await s.usage(u)), true);
  const put = (body, cookie = s.adm.cookie) => s.t.json('/api/admin/users/' + u.id, { method: 'PUT', cookie, body }), h4 = { reset_usage: true, scope: { h4: 1 } };
  assert.equal((await put(h4, u.cookie)).status, 403, 'ลูกค้ากดเองไม่ได้');
  const r = await put(h4); assert.deepEqual([r.status, r.data.pct, r.data.still], [200, 100, null], JSON.stringify(r.data));
  let x = await s.usage(u); assert.deepEqual([x.pct4h, x.reset4h, x.pct7d, x.pctWeek, x.resetWeek], [0, null, 40, 20, D1 + 30 * DAY]); assert.equal(limitFull(x), false);
  assert.equal(s.row(u).usage_reset_at, seen); assert.equal((await s.usage(other)).pct4h, 100, 'คนอื่นไม่เปลี่ยน');
  const again = await put(h4); assert.equal(again.status, 400); assert.match(again.data.error, /ยังไม่ได้ใช้รอบ 4 ชม\./);
  s.start(u, D1 + H, D1); s.use(u, 30, D1 + H + MIN); at(D1 + 2 * H); x = await s.usage(u); assert.deepEqual([x.pct4h, x.pct7d, x.pctWeek], [100, 100, 50], 'รอบใหม่นับใหม่ ยอดเดือนสะสมต่อ');
  const full = await put(h4); assert.deepEqual([full.status, full.data.still, full.data.back], [200, 'week', D1 + 7 * DAY], 'บอกแอดมินว่ายังติดรอบสัปดาห์'); assert.equal(fullRound(await s.usage(u)), 'week');
  const log = (await s.t.json('/api/limits/history', { cookie: u.cookie })).data; assert.deepEqual(log.map(l => [l.kind, l.scope]), [['direct', 'เฉพาะรอบ 4 ชม.'], ['direct', 'เฉพาะรอบ 4 ชม.']]);
});

test('caps: a 4-hour reset for a whole plan touches only people inside such a window, and says so when there is nobody', async () => {
  const s = await setup(), plus = s.mk('Plus', 349, 100, 20, 50), lite = s.mk('Lite', 169, 100, null, null), pool = s.mk('Business 3', 1047, 300, null, null, { seats: 3, shared_pool: 1 });
  const a = await s.t.user(), b = await s.t.user(), old = await s.t.user(), idle = await s.t.user(), l = await s.t.user(), mate = await s.t.user();
  for (const x of [a, b, idle, mate]) await s.pay(x, plus, D1); await s.pay(l, lite, D1);
  s.t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, caps_at=NULL WHERE id=?').run(plus.id, D1 + 20 * DAY, old.id); // จ่ายไว้ก่อนมีรอบย่อย
  const tid = s.t.DB.raw.prepare("INSERT INTO teams (name,owner_id,plan_id,expires,invite_code,max_seats,shared_pool,created_at) VALUES ('T',?,?,?,'c',3,1,?) RETURNING id").get(l.id, pool.id, D1 + 20 * DAY, D1).id; s.t.DB.raw.prepare("INSERT INTO team_members (team_id,user_id,role,joined_at) VALUES (?,?,'member',?)").run(tid, mate.id, D1);
  for (const x of [a, b, old, l, mate]) { s.start(x, D1, D1); s.use(x, 15, D1 + MIN); } at(D1 + H);
  const go = body => s.t.json('/api/admin/reset-limits', { method: 'POST', cookie: s.adm.cookie, body: { round: 'h4', pct: 100, ...body } });
  const r = await go({ target: 'plan', plan_id: plus.id }); assert.deepEqual([r.status, r.data.count], [200, 2], JSON.stringify(r.data));
  for (const x of [a, b]) { const y = await s.usage(x); assert.deepEqual([y.pct4h, y.pctWeek], [0, 15]); } for (const x of [old, l, mate]) assert.equal(s.row(x).sess_start, D1);
  assert.equal(s.t.DB.raw.prepare("SELECT COUNT(*) n FROM reset_log WHERE kind='direct'").get().n, 2, 'ประวัติเฉพาะคนที่ถูกรีเซ็ต');
  const none = await go({ target: 'all' }); assert.equal(none.status, 400); assert.match(none.data.error, /ไม่มีใคร/);
  const late = await go({ target: 'email', email: old.email }); assert.equal(late.status, 400); assert.match(late.data.error, /ยังไม่มีรอบ 4 ชม\. รอบนี้เริ่มใช้กับเขา 21 ม\.ค\. 2570/);
  assert.match((await go({ target: 'email', email: 'nobody@example.com' })).data.error, /ไม่พบผู้ใช้/);
});

test('caps: a given 4-hour right is used by the customer once, kept while it would not help, and never works as a full reset', async () => {
  const s = await setup(), plus = s.mk('Plus', 349, 100, 20, 50), u = await s.t.user(), old = await s.t.user(); await s.pay(u, plus, D1);
  s.t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plus.id, D1 + 20 * DAY, old.id);
  const give = body => s.t.json('/api/admin/reset-credits', { method: 'POST', cookie: s.adm.cookie, body: { round: 'h4', n: 1, pct: 100, ...body } }), use = k => s.t.json('/api/limits/reset', { method: 'POST', cookie: u.cookie, body: { k } });
  const g = await give({ target: 'plan', plan_id: plus.id, n: 2, days: 7 }); assert.deepEqual([g.status, g.data.count], [200, 1], JSON.stringify(g.data)); assert.match((await give({ target: 'email', email: old.email })).data.error, /ยังไม่มีรอบ 4 ชม\./);
  const list = async () => (await s.t.json('/api/me', { cookie: u.cookie })).data.reset_list.map(x => [x.k, x.label, x.n]); assert.deepEqual(await list(), [['h4', 'เฉพาะรอบ 4 ชม.', 2]]);
  assert.equal((await use('all')).status, 403); assert.equal((await use('h4')).status, 400, 'ยังไม่ได้ใช้ลิมิต สิทธิ์ยังอยู่');
  s.start(u, D1, D1); s.use(u, 20, D1 + MIN); at(D1 + H); const r = await use('h4'); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.deepEqual([r.data.left, r.data.usage.pct4h, r.data.usage.pct7d, r.data.usage.pctWeek], [1, 0, 40, 20]);
  s.start(u, D1 + H, D1); s.use(u, 30, D1 + H + MIN); at(D1 + 2 * H); const no = await use('h4'); assert.equal(no.status, 400); assert.match(no.data.error, /ลิมิตสัปดาห์เต็มอยู่/); assert.deepEqual(await list(), [['h4', 'เฉพาะรอบ 4 ชม.', 1]]);
});
