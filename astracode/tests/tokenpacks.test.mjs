// แพ็กเหมา Token: แอดมินสร้างแพ็ก (หลายโมเดล) → ลูกค้าไม่มีแพลนซื้อด้วย Wallet → ได้เครดิตเฉพาะโมเดล ใช้แชทได้ · Wallet ไม่พอ/แพ็กปิดขายซื้อไม่ได้ · ยอดขายนับเป็นรายได้ Wallet
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';

test('token packs: admin creates, user buys with wallet, credit covers chosen models, closed packs cannot be bought', async () => {
  const fm = await fakeModel((req, res) => fm.sse(res, 'สวัสดี')); after(() => fm.close());
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const opus = addModel(t.DB, { name: 'Opus', base_url: fm.url, cost_in: 16, cost_out: 82, price_in: 77, price_out: 385 });
  const son = addModel(t.DB, { name: 'Sonnet', base_url: fm.url, cost_in: 8, cost_out: 41, price_in: 38.5, price_out: 192 });
  const other = addModel(t.DB, { name: 'Other', base_url: fm.url });
  t.DB.raw.prepare('UPDATE models SET price_in=? WHERE id=?').run(77, opus.id); t.DB.raw.prepare('UPDATE models SET price_in=? WHERE id=?').run(38.5, son.id);
  const free = addPlan(t.DB, { models: [other.id], limit_4h: 1e6, limit_week: 1e6, price: 0 });
  const admin = await t.user({ role: 'admin' }), u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, balance=100 WHERE id=?').run(free.id, u.id);

  const bad = await t.json('/api/admin/token-packs', { method: 'POST', cookie: admin.cookie, body: { name: 'x', models: [], tokens: 1e6, price: 10, days: 30 } });
  assert.equal(bad.status, 400);
  const ok = await t.json('/api/admin/token-packs', { method: 'POST', cookie: admin.cookie, body: { name: 'Claude 5M', models: [opus.id, son.id], ref_model: opus.id, tokens: 5e6, price: 300, days: 14, compare: 1 } });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  const cheap = await t.json('/api/admin/token-packs', { method: 'POST', cookie: admin.cookie, body: { name: 'Sonnet 1M', models: [son.id], tokens: 1e6, price: 30, days: 7 } });
  assert.equal(cheap.status, 200);
  const ad = (await t.json('/api/admin/token-packs', { cookie: admin.cookie })).data;
  const big = ad.packs.find(p => p.name === 'Claude 5M');
  assert.equal(big.credit, 80); assert.equal(big.normal, 385); assert.equal(big.margin, 3.75); assert.ok(big.discount > 22 && big.discount < 23);
  assert.equal(big.per_model.find(m => m.id === son.id).tokens, 10e6, 'cheaper model gets proportionally more tokens');

  const list = (await t.json('/api/token-packs', { cookie: u.cookie })).data;
  assert.equal(list.packs.length, 2); assert.equal(list.packs[0].margin, undefined, 'customers do not see margin/cost'); assert.equal(list.packs.find(p => p.name === 'Sonnet 1M').normal, null, 'compare price hidden unless the pack turns it on'); assert.equal(list.packs.find(p => p.name === 'Claude 5M').normal, 385);
  const poor = await t.json(`/api/token-packs/${big.id}/buy`, { method: 'POST', cookie: u.cookie });
  assert.equal(poor.status, 402);
  const small = list.packs.find(p => p.name === 'Sonnet 1M');
  assert.equal((await t.json(`/api/token-packs/${small.id}/buy`, { method: 'POST', cookie: u.cookie })).status, 200);
  assert.equal(t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance, 70);
  assert.equal(t.DB.raw.prepare("SELECT kind FROM wallet_tx WHERE user_id=? ORDER BY id DESC").get(u.id).kind, 'tokenpack');

  const me = (await t.json('/api/me', { cookie: u.cookie })).data;
  const so = me.models.find(m => m.id === son.id); assert.equal(so.locked, false); assert.equal(so.mtokens, 1e6); assert.equal(me.model_credits[0].pack, 'Sonnet 1M'); assert.equal(me.model_credits[0].tokens, 1e6, 'pack tokens for the usage popup');
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: son.id } }));
  assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /สวัสดี/);
  assert.equal(t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance, 70, 'chat used the pack, not the wallet');
  const mine = (await t.json('/api/token-packs', { cookie: u.cookie })).data.mine;
  assert.equal(mine.length, 1); assert.ok(mine[0].per_model[0].tokens <= 1e6); assert.ok(t.DB.raw.prepare('SELECT used FROM model_credits WHERE user_id=?').get(u.id).used > 0, 'pack credit was used');

  await t.json('/api/admin/token-packs', { method: 'DELETE', cookie: admin.cookie, body: { id: small.id } });
  t.DB.raw.exec('DELETE FROM rate');
  assert.equal((await t.json(`/api/token-packs/${small.id}/buy`, { method: 'POST', cookie: u.cookie })).status, 404);
  assert.equal((await t.json('/api/token-packs', { cookie: u.cookie })).data.packs.length, 1);
  fm.close();
});

test('token packs: paying by bank slip (like a plan) opens the pack on approval, not just a wallet top-up', async () => {
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Lite', base_url: 'http://x', cost_in: 1 }); t.DB.raw.prepare('UPDATE models SET price_in=2 WHERE id=?').run(m.id);
  const admin = await t.user({ role: 'admin' }), u = await t.user();
  assert.equal((await t.json('/api/admin/token-packs', { method: 'POST', cookie: admin.cookie, body: { name: 'Lite 5M', models: [m.id], tokens: 5e6, price: 9, days: 7 } })).status, 200);
  const packId = t.DB.raw.prepare("SELECT id FROM token_packs WHERE name='Lite 5M'").get().id;
  // สลิปรอแอดมินตรวจ (ระบบตรวจสลิปอัตโนมัติไม่ได้ตั้งในเทสต์)
  const pay = t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,created_at) VALUES (?,?,?,?,'pending','pack',?) RETURNING id").get(u.id, packId, 9, 'slip/test', Date.now()).id;
  const r = await t.json(`/api/admin/payments/${pay}/approve`, { method: 'POST', cookie: admin.cookie, body: {} });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance, 0, 'money went into the pack, not left in the wallet');
  const me = (await t.json('/api/me', { cookie: u.cookie })).data;
  assert.equal(me.model_credits[0].pack, 'Lite 5M'); assert.equal(me.model_credits[0].tokens, 5e6);
  const hist = (await t.json('/api/pay', { cookie: u.cookie })).data;
  assert.equal(hist[0].plan_name, 'แพ็ก Lite 5M');
  const ad = (await t.json('/api/admin/payments', { cookie: admin.cookie })).data;
  assert.equal(ad.find(x => x.id === pay).plan_name, 'แพ็ก Lite 5M');
});

test('admin gifts a token pack: no wallet charge, credit = tokens at the reference model price, shows as that pack with tokens', async () => {
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const a = addModel(t.DB, { name: 'Uncen Lite', base_url: 'http://127.0.0.1:9', cost_in: 0.5 }), b = addModel(t.DB, { name: 'Uncen Abl', base_url: 'http://127.0.0.1:9', cost_in: 1.33 });
  const admin = await t.user({ role: 'admin' }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET balance=5 WHERE id=?').run(u.id);
  const pk = await t.json('/api/admin/token-packs', { method: 'POST', cookie: admin.cookie, body: { name: 'Uncen S', models: [a.id, b.id], ref_model: b.id, tokens: 50e6, price: 109, days: 7 } });
  assert.equal(pk.status, 200);
  const pid = t.DB.raw.prepare("SELECT id FROM token_packs WHERE name='Uncen S'").get().id;
  assert.equal((await t.json(`/api/admin/users/${u.id}/gift-pack`, { method: 'POST', cookie: u.cookie, body: { pack_id: pid, tokens: 10e6 } })).status, 403);
  const g = await t.json(`/api/admin/users/${u.id}/gift-pack`, { method: 'POST', cookie: admin.cookie, body: { pack_id: pid, tokens: 10e6, days: 7 } });
  assert.equal(g.status, 200, JSON.stringify(g.data));
  const c = t.DB.raw.prepare('SELECT * FROM model_credits WHERE user_id=?').get(u.id);
  assert.equal(c.amount, 13.3); assert.equal(c.note, 'แพ็ก Uncen S (แถม)'); assert.equal(c.models, `${a.id},${b.id}`);
  assert.equal(t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance, 5, 'no wallet charge');
  const me = await t.json('/api/me', { cookie: u.cookie }), mc = me.data.model_credits.find(x => x.pack === 'Uncen S (แถม)');
  assert.equal(mc.tokens, 10e6); assert.equal(mc.tokens_total, 10e6);
  assert.equal((await t.json(`/api/admin/users/${u.id}/gift-pack`, { method: 'POST', cookie: admin.cookie, body: { pack_id: 999 } })).status, 400);
});

test('token packs: per-model "worth x times" badge uses the real 30-day token mix (cache lowers it), only on packs that show the comparison', async () => {
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  // ทุน in 10 / out 50 / cache 5 · ราคาปกติ 50 / 250 / 7.5 (cache ถูก: 1.5 เท่าของทุน)
  const a = addModel(t.DB, { name: 'A Pure', base_url: 'http://x', cost_in: 10, cost_out: 50 }), b = addModel(t.DB, { name: 'B Pure', base_url: 'http://x', cost_in: 10, cost_out: 50 });
  t.DB.raw.prepare('UPDATE models SET price_in=50, price_out=250, cost_cache=5, price_cache=7.5 WHERE id IN (?,?)').run(a.id, b.id);
  const u0 = await t.user(), now = Date.now();
  // A: ใช้ token ขาเข้าล้วน · B: cache หนัก (1M in, 0 out, 9M cache)
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,?,?,?,0,0,?)').run(u0.id, a.id, 1e6, 0, 0, now);
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,?,?,?,0,0,?)').run(u0.id, b.id, 1e6, 0, 9e6, now);
  const admin = await t.user({ role: 'admin' }), u = await t.user();
  // แพ็ก 10M token ของ A = เครดิตทุน ฿100 · ขาย ฿170 = 1.7 เท่าของทุน
  await t.json('/api/admin/token-packs', { method: 'POST', cookie: admin.cookie, body: { name: 'Claude S', models: [a.id, b.id], ref_model: a.id, tokens: 10e6, price: 170, days: 7, compare: 1 } });
  await t.json('/api/admin/token-packs', { method: 'POST', cookie: admin.cookie, body: { name: 'Quiet', models: [a.id], tokens: 10e6, price: 170, days: 7 } });
  const packs = (await t.json('/api/token-packs', { cookie: u.cookie })).data.packs, p = packs.find(x => x.name === 'Claude S');
  const xa = p.per_model.find(m => m.id === a.id).x, xb = p.per_model.find(m => m.id === b.id).x;
  assert.equal(xa, 2.9, 'input only: 5x price/cost ÷ 1.7 ≈ 2.9');
  // B: ปกติ 50 + 9×7.5 = 117.5 · ทุน 10 + 9×5 = 55 → 2.136 ÷ 1.7 = 1.26
  assert.equal(xb, 1.3, 'cache-heavy usage gets an honest, lower multiple');
  assert.equal(p.normal, Math.round(170 * 5 / 1.7 * 100) / 100, 'strike-through price follows the reference model mix');
  assert.ok(packs.find(x => x.name === 'Quiet').per_model.every(m => m.x === undefined), 'no badge unless the pack shows the comparison');
});
