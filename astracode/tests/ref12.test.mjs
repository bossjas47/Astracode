// โปรชวนเพื่อน ref12: คนไม่มีแพลน เติม ≥100 + เพื่อนที่ชวนเติม ≥100 → Fable 5.1 Pure จาก Wallet ราคาทุน×1.2 ถึงเพดาน/30 วัน
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';

const r4 = v => Math.round(v * 1e4) / 1e4;
async function setup(settings = {}) {
  const t = await makeEnv(); await t.json('/api/version');
  const { logUsage } = await import('../src/ai.js');
  const set = (k, v) => t.DB.raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, String(v));
  for (const [k, v] of Object.entries({ ref12_on: 1, ref12_cap: 500, referral_bonus: 25, aff_pct: 10, ...settings })) set(k, v);
  // ทุน 10/20 ต่อ 1M · ราคาขาย 50/100 (≈×5 เหมือนของจริง)
  t.DB.raw.prepare("INSERT INTO models (name,provider,api_model,base_url,key_name,cost_in,cost_out,cost_cache,cost_cache_write,price_in,price_out,price_cache,price_cache_write,active) VALUES ('Claude Fable 5.1 Pure','openai','f','http://x','K',10,20,1,10,50,100,5,50,1)").run();
  t.DB.raw.prepare("INSERT INTO models (name,provider,api_model,base_url,key_name,cost_in,cost_out,cost_cache,cost_cache_write,price_in,price_out,price_cache,price_cache_write,active) VALUES ('Other','openai','o','http://x','K',10,20,1,10,50,100,5,50,1)").run();
  const m = t.DB.raw.prepare("SELECT * FROM models WHERE name='Claude Fable 5.1 Pure'").get(), other = t.DB.raw.prepare("SELECT * FROM models WHERE name='Other'").get();
  const inviter = await t.user({ balance: 1000 }), friend = await t.user({ balance: 0 });
  t.DB.raw.prepare('UPDATE users SET referred_by=? WHERE id=?').run(inviter.id, friend.id);
  const topup = (uid, amount) => t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,created_at,approved_at) VALUES (?,0,?,?,'approved','topup','month',?,?)").run(uid, amount, 'slip/' + Math.random(), Date.now(), Date.now());
  const use = (who, model = m, plan = null) => logUsage(t.env, who.id, model, { fresh: 1e6, read: 0, write: 0, out: 1e6 }, { units: false, wallet: 'wallet', plan }); // ทุน 30 · ×1.2 = 36 · ราคาขาย 150
  return { t, m, other, inviter, friend, topup, use, set };
}

test('ref12: locked until both the inviter and one invited friend top up ≥ ฿100; then Fable 5.1 Pure costs cost × 1.2 from the wallet', async () => {
  const { inviter, friend, topup, use } = await setup();
  assert.equal(await use(inviter), 150, 'nobody topped up: normal price');
  topup(inviter.id, 100);
  assert.equal(await use(inviter), 150, 'only the inviter topped up: still normal');
  topup(friend.id, 99);
  assert.equal(await use(inviter), 150, 'friend topped up less than ฿100: still normal');
  topup(friend.id, 100);
  assert.equal(await use(inviter), 36, 'both ≥ ฿100: cost 30 × 1.2');
});

test('ref12: only the promo model, only non-members, only the inviter (not the friend)', async () => {
  const { t, other, inviter, friend, topup, use } = await setup();
  topup(inviter.id, 100); topup(friend.id, 100);
  assert.equal(await use(inviter, other), 150, 'other models keep the normal price');
  assert.equal(await use(friend), 150, 'the friend does not get the promo');
  const plan = addPlan(t.DB, { name: 'Pro', price: 749, limit_4h: 1, limit_week: 1, models: [] });
  assert.equal(await use(inviter, undefined, plan), 33, 'paid-plan members keep cost × 1.1 (cheaper)');
});

test('ref12: the cap per 30 days; the part above the cap is charged at the normal price; wallet history is tagged', async () => {
  const { t, inviter, friend, topup, use } = await setup({ ref12_cap: 50 });
  topup(inviter.id, 100); topup(friend.id, 100);
  assert.equal(await use(inviter), 36, 'first request within the cap');
  // เหลือ 14 ของเพดาน: 14 บาทแรกราคาโปร (14/36 ของคำขอ) ส่วนที่เหลือ 22/36 ราคาปกติ 150 → 14 + 150×22/36
  assert.equal(await use(inviter), r4(14 + 150 * 22 / 36), 'crossing the cap: split');
  assert.equal(await use(inviter), 150, 'cap used up: normal price');
  const tags = t.DB.raw.prepare("SELECT COUNT(*) n FROM wallet_tx WHERE user_id=? AND ref LIKE '% · ref12'").get(inviter.id).n;
  assert.equal(tags, 2, 'only promo-priced charges are tagged');
  const w = (await t.json('/api/wallet', { cookie: inviter.cookie })).data;
  assert.equal(w.ref12.unlocked, true); assert.equal(w.ref12.left, 0); assert.equal(w.bonus, 0, 'old referral bonus hidden while ref12 is on');
});

async function approveFriendTopup(x, amount = 200) {
  const admin = await x.t.user({ role: 'admin' });
  const pid = x.t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,created_at) VALUES (?,0,?,?,'pending','topup','month',?)").run(x.friend.id, amount, 'slip/p' + Math.random(), Date.now()).lastInsertRowid;
  const r = await x.t.json(`/api/admin/payments/${pid}/approve`, { method: 'POST', cookie: admin.cookie });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return x.t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(x.inviter.id).balance;
}

test('ref12 off: normal price and the old referral bonus still pays', async () => {
  const off = await setup({ ref12_on: 0 });
  off.topup(off.inviter.id, 100); off.topup(off.friend.id, 100);
  assert.equal(await off.use(off.inviter), 150, 'promo off: normal price');
  const w = (await off.t.json('/api/wallet', { cookie: off.inviter.cookie })).data;
  assert.equal(w.ref12, null); assert.equal(w.bonus, 25);
  const before = off.t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(off.inviter.id).balance;
  assert.ok(await approveFriendTopup(off) > before, 'old bonus/affiliate paid to the inviter');
});

test('ref12 on: approving the friend top-up pays no old referral bonus or affiliate commission', async () => {
  const on = await setup();
  const before = on.t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(on.inviter.id).balance;
  assert.equal(await approveFriendTopup(on), before, 'inviter balance unchanged');
  const st = (await on.t.json('/api/wallet', { cookie: on.inviter.cookie })).data.ref12;
  assert.equal(st.friend, true, 'the approved friend top-up counts toward unlocking');
});

test('ref12: default cap is ฿100 per 30 days and the promo is off by default', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  const { ref12Conf } = await import('../src/billing.js');
  const c = await ref12Conf(t.env);
  assert.equal(c.cap, 100); assert.equal(c.on, false); assert.equal(c.x, 1.2); assert.equal(c.min, 100);
});
