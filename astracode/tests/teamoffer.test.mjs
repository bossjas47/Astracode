// ส่วนลดเดือนแรกของแพลน Business (src/teamoffer.js): ใช้กับแพลนไหน ใครใช้ได้ จำนวนทีม ยอดที่จ่าย และสลิปที่มาถึงหลังสิทธิ์หมด
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, fakeModel } from './helpers.mjs';
import { teamCut } from '../src/teamoffer.js';
import { recheckSlips } from '../src/billing.js';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
async function world(uses = 20, extra = {}) {
  const t = await makeEnv(extra); await t.json('/api/version');
  const run = (q, ...a) => t.DB.raw.prepare(q).run(...a), one = (q, ...a) => { const r = t.DB.raw.prepare(q).get(...a); return r && { ...r }; };
  const mk = (name, seats, price, o = {}) => { const p = addPlan(t.DB, { name, seats, shared_pool: seats > 1 ? 1 : 0, price, limit_week: price / 2, limit_4h: price / 2, sort: price }); run('UPDATE plans SET price_year=?, active=?, contact=? WHERE id=?', price * 10, o.active ?? 1, o.contact ? 1 : null, p.id); return p; };
  const plus = mk('Plus', 1, 349), b5 = mk('Business 5', 5, 1745), b15 = mk('Business 15', 15, 4990), zen = mk('Zenith', 20, 17500, { contact: 1 }), old = mk('Team 5', 5, 1290, { active: 0 }), admin = await t.user({ role: 'admin' });
  const save = b => t.json('/api/admin/coupons', { method: 'POST', cookie: admin.cookie, body: { code: 'TEAM15', kind: 'percent', value: 15, max_uses: uses, scope: 'team', active: 1, ...b } });
  assert.equal((await save()).status, 200);
  const send = (u, p, o = {}) => { const fd = new FormData(); for (const [k, v] of Object.entries({ kind: 'plan', plan_id: p.id, period: 'month', coupon: 'TEAM15', shown: p.price, ...o })) if (v != null) fd.append(k, v); return t.json('/api/pay', { method: 'POST', cookie: u.cookie, rawBody: fd }); };
  const check = (u, p, o = {}) => t.json('/api/coupon/check', { method: 'POST', cookie: u.cookie, body: { code: 'TEAM15', plan_id: p.id, period: 'month', shown: p.price, ...o } });
  return { t, run, one, plus, b5, b15, zen, old, admin, save, send, check, wallet: (u, p, o) => send(u, p, { wallet: '1', ...o }), used: () => one("SELECT used FROM coupons WHERE code='TEAM15'").used, last: u => one('SELECT amount,discount,status,coupon,slip_check FROM payments WHERE user_id=? ORDER BY id DESC', u.id), plans: async () => (await t.json('/api/plans')).data };
}

test('the first month is rounded down to whole baht', () => {
  for (const [price, pay] of [[1047, 889], [1745, 1483], [2443, 2076], [3490, 2966], [4990, 4241], [6980, 5933], [2247, 1909], [3745, 3183], [5243, 4456], [7490, 6366], [14980, 12733]]) assert.equal(price - teamCut(15, price), pay);
});

test('the plans page shows the offer on Business plans only, with the places left once few remain, and nothing once it is used up', async () => {
  const w = await world(), by = Object.fromEntries((await w.plans()).map(p => [p.name, p.offer]));
  assert.deepEqual(by['Business 5'], { code: 'TEAM15', pct: 15, price: 1483, of: 20 }); assert.equal(by['Business 15'].price, 4241); assert.equal(by.Plus, undefined); assert.equal(by.Zenith, undefined);
  const few = await world(); few.run("UPDATE coupons SET used=13"); assert.equal((await few.plans()).find(p => p.name === 'Business 5').offer.left, 7);
  for (const q of ['UPDATE coupons SET used=20', 'UPDATE coupons SET active=0', 'UPDATE coupons SET expires=1']) { const x = await world(); x.run(q); assert.ok((await x.plans()).every(p => !p.offer), q); }
});

test('the code works for the first month of a Business plan only: no other plan, no yearly payment, no second time', async () => {
  const w = await world(), u = await w.t.user({ balance: 20000 }), no = async (r, re) => { assert.equal(r.status, 400, JSON.stringify(r.data)); assert.match(r.data.error, re); };
  assert.deepEqual((({ discount, total, value }) => ({ discount, total, value }))((await w.check(u, w.b5)).data), { discount: 262, total: 1483, value: 15 });
  for (const p of [w.plus, w.zen]) { await no(await w.check(u, p), /เฉพาะแพลน Business/); await no(await w.wallet(u, p), /เฉพาะแพลน Business/); }
  await no(await w.check(u, w.b5, { period: 'year' }), /รายเดือน/); await no(await w.wallet(u, w.b5, { period: 'year' }), /รายเดือน/);
  assert.equal(w.one('SELECT balance FROM users WHERE id=?', u.id).balance, 20000); assert.equal(w.used(), 0);
  assert.equal((await w.t.json('/api/team/plans', { cookie: u.cookie })).data.first, true);
  assert.equal((await w.wallet(u, w.b5)).status, 200); assert.equal(w.one('SELECT balance FROM users WHERE id=?', u.id).balance, 20000 - 1483); assert.equal(w.used(), 1);
  const { slip_check, ...p } = w.last(u); assert.deepEqual(p, { amount: 1483, discount: 262, status: 'approved', coupon: 'TEAM15' }); assert.equal(w.one('SELECT plan_id FROM teams WHERE owner_id=?', u.id).plan_id, w.b5.id);
  assert.equal((await w.t.json('/api/team/plans', { cookie: u.cookie })).data.first, false); await no(await w.wallet(u, w.b15), /ไปแล้ว/);
  const full = await w.t.user({ balance: 5000 }); assert.equal((await w.wallet(full, w.b5, { coupon: null })).status, 200); await no(await w.wallet(full, w.b5), /เดือนแรก/); // เคยซื้อเต็มราคาแล้ว
  const was = await w.t.user({ balance: 5000 }); w.run("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,created_at,approved_at) VALUES (?,?,1290,'old1','approved','plan','month',1,1)", was.id, w.old.id);
  assert.equal((await w.wallet(was, w.b5)).status, 200, 'a team on the old plan may use it when it moves to Business');
});

test('twenty places stay twenty: two teams on the last one at the same moment, and the money of the other is not touched', async () => {
  const w = await world(1), [a, b] = [await w.t.user({ balance: 3000 }), await w.t.user({ balance: 3000 })], r = await Promise.all([w.wallet(a, w.b5), w.wallet(b, w.b5)]);
  assert.deepEqual(r.map(x => x.status).sort(), [200, 400]); assert.match(r.find(x => x.status === 400).data.error, /ครบจำนวนแล้ว/); assert.equal(w.used(), 1);
  assert.deepEqual([a, b].map(u => w.one('SELECT balance FROM users WHERE id=?', u.id).balance).sort(), [1517, 3000]);
  const c = await w.t.user({ balance: 3000 }); assert.match((await w.check(c, w.b5)).data.error, /ครบจำนวนแล้ว/);
});

async function slips(uses) {
  let n = 0; const s = { amount: 1483, reply: null }, fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(s.reply || { status: 200, data: { transRef: 'R' + ++n + Math.random(), date: new Date(Date.now() - 60e3).toISOString(), amount: { amount: s.amount }, receiver: { account: { name: { th: 'ร้าน' }, proxy: { type: 'MSISDN', account: '088-xxx-4567' } } } } })); });
  const w = await world(uses, { EASYSLIP_KEY: 'k' }); for (const [k, v] of Object.entries({ slip_provider: 'easyslip', easyslip_url: fm.url + '/v', promptpay_id: '0881234567' })) w.run('INSERT OR REPLACE INTO settings VALUES (?,?)', k, v);
  return { ...w, s, fm, pay: (u, p) => w.send(u, p, { slip: new File([new Uint8Array([...PNG, ++n, Math.floor(Math.random() * 256)])], 's.png', { type: 'image/png' }) }) };
}
test('paying by transfer: the reduced amount is accepted, and money that arrives after the last place is gone waits for a person instead of being refused', async () => {
  const w = await slips(1), [a, b, c] = [await w.t.user(), await w.t.user(), await w.t.user()];
  const r = await w.pay(a, w.b5); assert.equal(r.data.approved, true, JSON.stringify(r.data)); assert.equal(w.used(), 1);
  const late = await w.pay(b, w.b5); assert.equal(late.status, 200); assert.notEqual(late.data.approved, true); assert.equal(w.last(b).status, 'pending'); assert.match(w.last(b).slip_check, /offer_full/); assert.equal(w.used(), 1);
  const id = w.one('SELECT id FROM payments WHERE user_id=?', b.id).id, ok = await w.t.json(`/api/admin/payments/${id}/approve`, { method: 'POST', cookie: w.admin.cookie });
  assert.equal(ok.status, 200, JSON.stringify(ok.data)); assert.equal(w.one('SELECT plan_id FROM teams WHERE owner_id=?', b.id)?.plan_id, w.b5.id, 'a person can still let it through');
  w.s.amount = 100; assert.equal((await w.pay(c, w.b5)).status, 400, 'a wrong amount is refused as before'); assert.equal(w.last(c).status, 'rejected'); w.fm.close();
});
test('a slip the bank is late with, taken after the last place is gone, is not approved by the recheck', async () => {
  const w = await slips(1), [a, b] = [await w.t.user({ balance: 3000 }), await w.t.user()]; assert.equal((await w.wallet(a, w.b5)).status, 200);
  w.s.reply = { status: 404, message: 'pending, try again' }; assert.equal((await w.pay(b, w.b5)).status, 200); assert.equal(w.last(b).status, 'pending');
  w.s.reply = null; await recheckSlips(w.t.env); assert.equal(w.last(b).status, 'pending'); assert.match(w.last(b).slip_check, /offer_full/); w.fm.close();
});

test('back office: the offer must be a percentage, closing it takes it off the page, ordinary codes work as before', async () => {
  const w = await world(), u = await w.t.user({ balance: 5000 }); assert.equal((await w.save({ code: 'BAD', kind: 'fixed', value: 100 })).status, 400);
  const list = (await w.t.json('/api/admin/coupons', { cookie: w.admin.cookie })).data; assert.equal(list.find(c => c.code === 'TEAM15').scope, 'team');
  assert.equal((await w.save({ active: 0 })).status, 200); assert.match((await w.wallet(u, w.b5)).data.error, /ครบจำนวนแล้ว/);
  assert.equal((await w.save({ code: 'ALL10', value: 10, scope: '' })).status, 200); assert.equal((await w.wallet(u, w.plus, { coupon: 'ALL10' })).status, 200); assert.equal(w.last(u).amount, 314.1);
});
