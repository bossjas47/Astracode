// /v1 ไม่ให้ลูกค้าสะดุด: ข้อความลิมิต/Wallet พร้อมเวลาและลิงก์ · เตือนก่อนเต็ม · ชื่อโมเดลเก่า · โมเดลใกล้เคียง · หน้าวัดผล
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';
import * as H from '../src/apihelp.js';

const DAY = 864e5;
async function setup(o = {}) {
  const fm = await fakeModel((q, res, body) => { if (o.dead?.includes(body.model)) { res.writeHead(404, { 'content-type': 'application/json' }); return res.end('{"error":{"message":"no such channel"}}'); } fm.sse(res, 'hello from ' + body.model); });
  const t = await makeEnv({ K: 'k', K2: 'k2', PUBLIC_URL: 'https://kyber.test', ...o.env });
  if (o.multi) t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('multi_plan','1')").run();
  const M = Object.fromEntries((o.models || [{ name: 'Chat One' }]).map((x, i) => { const m = addModel(t.DB, { base_url: fm.url, cost_in: 10, cost_out: 20, api_model: 'up-' + i, sort: i, ...x }); if (x.set) for (const [c, v] of Object.entries(x.set)) t.DB.raw.prepare(`UPDATE models SET ${c}=? WHERE id=?`).run(v, m.id); return [x.name, m]; }));
  const u = await t.user({ balance: o.balance ?? 0 }); let plan = null;
  if (o.plan) {
    plan = addPlan(t.DB, { name: 'Plus', price: 349, api_limit: 1, limit_4h: 1e6, limit_week: 100, models: (o.plan.models || Object.keys(M)).map(n => M[n].id), ...o.plan.set });
    t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=?,sess_start=?,week_start=? WHERE id=?').run(plan.id, Date.now() + 20 * DAY, Date.now() - 1000, Date.now() - 16 * DAY, u.id);
    if (o.plan.used) t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_cache,tokens_out,units,cost,created_at) VALUES (?,?,1,0,1,?,0,?)").run(u.id, Object.values(M)[0].id, o.plan.used, Date.now() - 500);
  }
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at,models,flex,budget,spent,spent_month) VALUES (?,?,?,?,?,?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now(), o.allow ?? null, o.flex ?? null, o.budget ?? null, o.budget ? o.budget : 0, new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 7));
  const go = async (path, body, headers = {}) => { const r = await t.call(path, { method: body ? 'POST' : 'GET', body, headers: { authorization: 'Bearer ' + key, ...headers } }), text = await r.text(); await new Promise(ok => setTimeout(ok, 5)); await Promise.all(t.ctx.pending); let d; try { d = JSON.parse(text); } catch { d = text; } return { status: r.status, d, h: r.headers }; };
  const say = (model = 'chat-one', extra = {}) => go('/v1/chat/completions', { model, messages: [{ role: 'user', content: 'hi' }], ...extra });
  return { t, fm, M, u, plan, go, say };
}
const CODEX = { 'user-agent': 'codex_cli_rs/0.179.0' };

test('reset time reads well in English and Thai, with the date when it is another day', () => {
  const now = Date.UTC(2026, 11, 22, 7, 26); // 14:26 เวลาไทย
  assert.deepEqual(H.whenText(now + 134 * 60e3, now), ['in 2h 14m (16:40 Bangkok time)', 'ใน 2 ชม. 14 นาที (16:40 น.)']);
  assert.deepEqual(H.whenText(now + 13 * DAY + 4 * 36e5, now), ['in 13d 4h (4 Jan 18:26 Bangkok time)', 'ใน 13 วัน 4 ชม. (4 ม.ค. 18:26 น.)']);
  assert.equal(H.whenText(now + 11 * 36e5, now)[0], 'in 11h (23 Dec 01:26 Bangkok time)');
  assert.equal(H.whenText(null, now), null); assert.equal(H.whenText(now - 1, now), null);
  assert.equal(H.bkkMidnight(now), Date.UTC(2026, 11, 22, 17)); assert.equal(H.nextMonth(now), Date.UTC(2026, 11, 31, 17));
});

test('plan limit full: every tool format says when it resets and where to pay, and Claude Code is told not to retry silently', async () => {
  const s = await setup({ plan: { used: 100 } }), r = await s.say();
  assert.equal(r.status, 429); assert.equal(r.d.error.type, 'insufficient_quota'); assert.equal(r.h.get('x-should-retry'), 'false');
  assert.match(r.d.error.message, /^Plan limit reached\. Resets in 1[34]d.* Bangkok time\)\. Top up with a QR code to keep going now: https:\/\/kyber\.test\/topup\?amt=100$/);
  assert.match(r.d.error.message_th, /^ลิมิตแพลนเต็มแล้ว · รีเซ็ตใน 1[34] วัน.*https:\/\/kyber\.test\/topup\?amt=100$/); assert.ok(r.d.error.resets_at > Date.now() / 1000);
  const a = await s.go('/v1/messages', { model: 'chat-one', max_tokens: 9, messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(a.status, 429); assert.equal(a.d.error.type, 'rate_limit_error'); assert.match(a.d.error.message, /topup\?amt=100/); assert.equal(a.h.get('x-should-retry'), 'false');
  const plain = await s.go('/v1/responses', { model: 'chat-one', input: 'hi' }); assert.equal(plain.d.error.type, 'insufficient_quota', 'other Responses clients keep the usual shape');
  const c = await s.go('/v1/responses', { model: 'chat-one', input: 'hi', stream: true }, CODEX);
  assert.equal(c.status, 429); assert.equal(c.d.error.type, 'usage_limit_reached'); assert.equal(c.d.error.resets_at, r.d.error.resets_at);
  assert.equal(c.h.get('x-codex-promo-message'), 'Top up with a QR code to keep going at https://kyber.test/topup?amt=100');
  assert.equal(s.fm.hits.length, 0); s.fm.close();
});

test('plan full with credit left: points to the switch, not to another payment', async () => {
  const s = await setup({ plan: { used: 100 }, balance: 42 }), r = await s.say();
  assert.match(r.d.error.message, /Turn on your credit \(THB 42\.00 left\) to keep going now: https:\/\/kyber\.test\/topup$/);
  s.t.DB.raw.prepare('UPDATE users SET wallet_overflow=1').run(); assert.equal((await s.say()).status, 200, 'with the switch on the same call goes through'); s.fm.close();
});

test('plan full: names a model that is still free on the plan', async () => {
  const s = await setup({ models: [{ name: 'Chat One' }, { name: 'Lite One' }], plan: { used: 100 } });
  s.t.DB.raw.prepare('UPDATE plans SET free_models=? WHERE id=?').run(JSON.stringify([s.M['Lite One'].id]), s.plan.id);
  assert.match((await s.say()).d.error.message, /Still free on your plan: lite-one\./); assert.equal((await s.say('lite-one')).status, 200); s.fm.close();
});

test('no credit left: calls explain and link to the QR page; balance checks and the model list still answer', async () => {
  const s = await setup(), r = await s.say();
  assert.equal(r.status, 402); assert.match(r.d.error.message, /^Not enough credit\. Top up with a QR code .*\/topup\?amt=100$/); assert.match(r.d.error.message_th, /^เครดิตไม่พอ · /);
  const c = await s.go('/v1/responses', { model: 'chat-one', input: 'hi' }, CODEX); assert.equal(c.status, 429); assert.equal(c.d.error.type, 'usage_limit_reached'); assert.equal(c.d.error.resets_at, undefined);
  assert.equal(s.t.DB.raw.prepare("SELECT status FROM api_log WHERE path='/v1/responses'").get().status, 402, 'the log keeps the real reason');
  assert.deepEqual((await s.go('/v1/models')).d.data.map(m => m.id), ['chat-one']);
  for (const p of ['/v1/usage', '/v1/me', '/v1/balance', '/v1/wallet', '/v1/plan', '/v1/limits', '/v1/account', '/v1/credits', '/v1/keys', '/v1/model/info', '/v1/dashboard/billing/subscription', '/v1/dashboard/billing/usage']) assert.equal((await s.go(p)).status, 200, p);
  assert.equal((await s.go('/v1/nothing')).status, 402); s.fm.close();
});

test('key budget and daily credit cap say when they reset and where to change them', async () => {
  const s = await setup({ balance: 100, budget: 5 }), r = await s.say();
  assert.equal(r.status, 429); assert.match(r.d.error.message, /monthly budget \(THB 5\)\. Resets in .* Raise the budget of this key: https:\/\/kyber\.test\/developers$/); s.fm.close();
});

test('a base URL set twice (/v1/v1/…) works', async () => {
  const s = await setup({ balance: 100 }), r = await s.go('/v1/v1/messages', { model: 'chat-one', max_tokens: 9, messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(r.status, 200); assert.match(r.d.content[0].text, /hello/); assert.equal((await s.go('/v1/v1/models')).status, 200); s.fm.close();
});

test('old and decorated model names: same family and not dearer = used; otherwise names to pick from', async () => {
  const s = await setup({ balance: 100, models: [{ name: 'DeepSeek 4.2 Uncen' }, { name: 'Claude Sonnet 5.5' }, { name: 'Claude Sonnet 5.6', cost_in: 50 }, { name: 'Secret Lab 9', set: { public: 0 } }] });
  const old = (name, to, x = {}) => { const m = addModel(s.t.DB, { name, base_url: s.fm.url, cost_in: 10, cost_out: 20, fallback_id: s.M[to]?.id, ...x }); s.t.DB.raw.prepare('UPDATE models SET active=0 WHERE id=?').run(m.id); };
  old('DeepSeek 4.1 Uncen X', 'DeepSeek 4.2 Uncen'); old('Claude Sonnet 5', 'Claude Sonnet 5.6'); old('DeepSeek 4.0', 'DeepSeek 4.2 Uncen'); H.forgetRetired();
  const used = await s.say('deepseek-4.1-uncen-x'); assert.equal(used.status, 200); assert.equal(used.d.model, 'deepseek-4.2-uncen', 'the reply names the model that answered');
  for (const n of ['anthropic/claude-sonnet-5.5', 'claude-sonnet-5.5-20261017', 'claude-sonnet-v5.5', 'claude-sonnet-5.5[1m]', 'Claude Sonnet 5.5-latest']) assert.equal((await s.say(n)).d.model, 'claude-sonnet-5.5', n);
  const dear = await s.say('claude-sonnet-5'); assert.equal(dear.status, 404); assert.match(dear.d.error.message, /^The model "claude-sonnet-5" has been retired\. Did you mean: claude-sonnet-5\.6, claude-sonnet-5\.5/); assert.match(dear.d.error.message_th, /เลิกให้บริการแล้ว/);
  assert.equal((await s.say('deepseek-4.0')).status, 404, 'a normal model never turns into an Uncen one by itself');
  const typo = await s.say('claude-sonet-5.5'); assert.equal(typo.status, 404); assert.match(typo.d.error.message, /Did you mean: claude-sonnet-5\.5/);
  const hid = await s.say('secret-lab-9'); assert.equal(hid.status, 404); assert.doesNotMatch(hid.d.error.message.replace('"secret-lab-9"', ''), /secret/i, 'a private model is never suggested'); assert.doesNotMatch((await s.say('secret-lab')).d.error.message.replace('"secret-lab"', ''), /secret/i);
  assert.match((await s.say('')).d.error.message, /^No model was set in the request\. Try: /); assert.doesNotMatch((await s.say('zzz')).d.error.message, /Did you mean/); s.fm.close();
});

test('a key limited to some models says which ones it can use, and is never widened to a replacement by itself', async () => {
  const s = await setup({ balance: 100, allow: 'claude-sonnet-5.5,deepseek-4.1', models: [{ name: 'Claude Sonnet 5.5' }, { name: 'Claude Opus 5.5' }, { name: 'DeepSeek 4.2' }] });
  const o = addModel(s.t.DB, { name: 'DeepSeek 4.1', base_url: s.fm.url, cost_in: 10, cost_out: 20, fallback_id: s.M['DeepSeek 4.2'].id }); s.t.DB.raw.prepare('UPDATE models SET active=0 WHERE id=?').run(o.id); H.forgetRetired();
  const r = await s.say('claude-opus-5.5'); assert.equal(r.status, 404); assert.match(r.d.error.message, /^This API key is not allowed to use "claude-opus-5\.5"\. It can use: claude-sonnet-5\.5\./);
  const g = await s.say('deepseek-4.1'); assert.equal(g.status, 404); assert.match(g.d.error.message, /has been retired\. This API key does not allow its replacement yet: deepseek-4\.2\. Allow it in the key settings: https:\/\/kyber\.test\/developers$/); s.fm.close();
});

const DOWN = [{ name: 'Claude Opus 5.5', cost_in: 50, cost_out: 90, key_name: 'K2' }, { name: 'Claude Sonnet 5.5', cost_in: 15, cost_out: 45 }, { name: 'Claude Max 9', cost_in: 500 }, { name: 'Claude Uncen 5' }, { name: 'GPT Big', cost_in: 49, cost_out: 90 }];
test('a model that is down: off by default; with the key switch on, a similar model answers, never a dearer or Uncen one', async () => {
  const off = await setup({ balance: 100, dead: ['up-0'], models: DOWN }); assert.equal((await off.say('claude-opus-5.5')).status, 502); off.fm.close();
  const s = await setup({ balance: 100, dead: ['up-0'], models: DOWN, flex: 1 }), r = await s.say('claude-opus-5.5');
  assert.equal(r.status, 200); assert.equal(r.d.model, 'claude-sonnet-5.5'); s.fm.close();
  const two = await setup({ balance: 100, dead: ['up-0', 'up-1'], models: DOWN, flex: 1 }), st = await two.say('claude-opus-5.5', { stream: true });
  assert.match(st.d, /"model":"gpt-big"/, 'same family first, then the closest price in another family'); two.fm.close();
  const none = await setup({ balance: 100, dead: ['up-0'], models: DOWN, flex: 1, allow: 'claude-opus-5.5,claude-max-9,claude-uncen-5' }); assert.equal((await none.say('claude-opus-5.5')).status, 502, 'stays inside the models this key may use'); none.fm.close();
  const inPlan = await setup({ dead: ['up-0'], models: DOWN, flex: 1, balance: 50, plan: { models: ['Claude Opus 5.5', 'GPT Big'] } }); assert.equal((await inPlan.say('claude-opus-5.5')).d.model, 'gpt-big', 'a plan call stays inside the plan'); inPlan.fm.close();
});

const down = (s, o, n) => { const m = addModel(s.t.DB, { base_url: s.fm.url, cost_in: 10, cost_out: 20, ...o }); s.t.DB.raw.prepare('UPDATE models SET active=0 WHERE id=?').run(m.id); H.forgetRetired(); return n; };
test('a replacement is used only at the same or a lower real price, and only with the same billing', async () => {
  const s = await setup({ balance: 100, plan: { models: ['Chat Two'] }, models: [{ name: 'Chat Two' }, { name: 'Chat Three' }, { name: 'Other' }] });
  down(s, { name: 'Chat One', fallback_id: s.M['Chat Two'].id }); down(s, { name: 'Chat Zero', fallback_id: s.M['Chat Three'].id }); down(s, { name: 'Chat Cheap', cost_in: 9, fallback_id: s.M['Chat Two'].id }); down(s, { name: 'Other Preview', cost_in: 1, fallback_id: s.M.Other.id });
  assert.equal((await s.say('chat-one')).d.model, 'chat-two'); const bal = () => s.t.DB.raw.prepare('SELECT balance FROM users').get().balance; assert.equal(bal(), 100);
  const z = await s.say('chat-zero'); assert.equal(z.status, 404, 'the replacement is outside the plan: the Wallet is not charged without asking'); assert.match(z.d.error.message, /Did you mean: chat-three/); assert.equal(bal(), 100);
  assert.equal((await s.say('chat-cheap')).status, 404); assert.equal((await s.say('other-preview')).status, 404, 'an exact old name is checked as the old model, not cut down to a dearer one');
  s.t.DB.raw.prepare("UPDATE models SET use_mult=8 WHERE name='Chat Two'").run(); assert.equal((await s.say('chat-one')).status, 404, 'a dearer replacement is refused from the very next call'); s.fm.close();
  for (const [set, why] of [[{ use_mult: 8 }, 'uses the plan 8 times faster'], [{ cost_cache: 5 }, 'cached input costs more'], [{ long_k: 100 }, 'long prompts cost more'], [{ price_in: 1, price_out: 1 }, null]]) {
    const v = await setup({ plan: {}, models: [{ name: 'Chat Two', set }] }); down(v, { name: 'Chat One', fallback_id: v.M['Chat Two'].id }); assert.equal((await v.say('chat-one')).status, why ? 404 : 200, why || 'a lower Wallet price is fine'); v.fm.close();
  }
});
test('a replacement never moves the payment: token packs, several plans and Agent packs stay as they were', async () => {
  const one = [{ name: 'Chat Two' }], old = s => { down(s, { name: 'Chat One', fallback_id: s.M['Chat Two'].id }); return s.t.DB.raw.prepare("SELECT id FROM models WHERE name='Chat One'").get().id; }, q = (s, sql, ...a) => s.t.DB.raw.prepare(sql).run(...a);
  const pack = async (s, ids) => { await s.say('zzz'); q(s, 'INSERT INTO model_credits (user_id,models,amount,used,expires_at,created_at) VALUES (?,?,50,0,?,?)', s.u.id, ids.join(','), Date.now() + DAY, Date.now()); };
  const p = await setup({ balance: 50, models: one }), id = old(p); await pack(p, [id]); assert.equal((await p.say('chat-one')).status, 404, 'the pack covers only the old model: the Wallet is not used instead'); assert.equal(p.t.DB.raw.prepare('SELECT balance FROM users').get().balance, 50); p.fm.close();
  const c = await setup({ balance: 50, models: [{ name: 'Chat Two', cost_in: 30, set: { price_in: 11, price_out: 22, price_cache: 0.1, price_cache_write: 1 } }] }); const cid = old(c); await pack(c, [cid, c.M['Chat Two'].id]); assert.equal((await c.say('chat-one')).status, 404, 'same Wallet price but uses the pack faster'); c.fm.close();
  for (const [mult, want] of [[8, 404], [1, 200]]) { // แพ็ก Agent จ่ายเป็นหน่วย: ตัวแทนที่กินหน่วยเร็วกว่าไม่ถูกสลับให้
    const g = await setup({ balance: 0, models: [{ name: 'Chat Two', set: { use_mult: mult } }] }); old(g); q(g, "UPDATE api_keys SET name='Desktop Agent'"); q(g, 'UPDATE users SET agent_pack_until=?, agent_pack_from=?, agent_pack_units=100 WHERE id=?', Date.now() + DAY, Date.now() - DAY, g.u.id);
    assert.equal((await g.say('chat-one')).status, want, 'Agent pack, use_mult ' + mult); g.fm.close();
  }
  const m = await setup({ multi: true, balance: 0, plan: { models: ['Chat Two'] }, models: [{ name: 'Chat Two' }, { name: 'Other' }] }); old(m); const p2 = addPlan(m.t.DB, { name: 'Pro', price: 749, api_limit: 1, limit_4h: 100, limit_week: 100, models: [m.M.Other.id] }), n = Date.now();
  assert.equal((await m.say('chat-one')).d.model, 'chat-two'); for (const [i, x] of [m.plan.id, p2.id].entries()) q(m, "INSERT INTO subscriptions (user_id,plan_id,starts_at,expires_at,status,created_at) VALUES (?,?,?,?,'active',?)", m.u.id, x, n - 1000, n + (20 - i) * DAY, n);
  assert.equal((await m.say('chat-one')).status, 404, 'only one of the two plans has the replacement'); m.fm.close();
});
test('"still free on your plan" names only models that the plan really pays for', async () => {
  const s = await setup({ models: [{ name: 'Chat One' }, { name: 'Lite One' }], balance: 50, plan: { models: ['Chat One'], used: 100 } }); s.t.DB.raw.prepare('UPDATE plans SET free_models=? WHERE id=?').run(JSON.stringify([s.M['Lite One'].id]), s.plan.id);
  assert.doesNotMatch((await s.say()).d.error.message, /Still free/); s.fm.close();
});
test('similar model: promo prices count at their worst, a small context is not blamed on the customer, and the price check reads settings once', async () => {
  const P = x => ({ price_in: x, price_out: 2 * x, price_cache: x / 10, price_cache_write: x }), promo = [{ name: 'Claude Big', cost_in: 100, cost_out: 200, cost_cache: 10, cost_cache_write: 100, set: P(130) }, { name: 'Claude Fable 5.1 Pure', cost_in: 100, cost_out: 200, cost_cache: 10, cost_cache_write: 100, set: P(200) }];
  const s = await setup({ balance: 1000, flex: 1, dead: ['up-0'], models: promo }); await s.t.call('/api/me'); s.t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('ref12_on','1')").run();
  const f = await s.t.user({}); s.t.DB.raw.prepare('UPDATE users SET referred_by=? WHERE id=?').run(s.u.id, f.id); for (const id of [s.u.id, f.id]) s.t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,created_at,kind) VALUES (?,0,200,?,'approved',?,'topup')").run(id, 's' + id, Date.now());
  assert.equal((await s.say('claude-big')).status, 502); s.fm.close();
  const big = [{ name: 'Claude Big', set: { ctx_k: 1000 } }, { name: 'Claude Small', set: { ctx_k: 128 } }], long = 'hi '.repeat(120000), l = await setup({ balance: 1000, flex: 1, dead: ['up-0'], models: big });
  assert.equal((await l.say('claude-big', { messages: [{ role: 'user', content: long }] })).status, 502, 'does not fit the smaller model'); assert.equal((await l.say('claude-big')).d.model, 'claude-small'); l.fm.close();
  const n = await setup({ balance: 1000, flex: 1, dead: ['up-0'], models: [{ name: 'Claude Big', cost_in: 50, cost_out: 90 }, ...Array.from({ length: 40 }, (_, i) => ({ name: 'Mod ' + i, cost_in: 40 - i / 10, cost_out: 80 }))] }); await n.say('mod-1');
  const db = n.t.env.DB, prep = db.prepare; let reads = 0; db.prepare = x => { reads++; return prep.call(db, x); }; assert.equal((await n.say('claude-big')).status, 200); assert.ok(reads < 50, reads + ' queries'); db.prepare = prep; n.fm.close();
});
test('decorations are only removed when tools really add them; an Uncen name never becomes a normal model', async () => {
  const s = await setup({ balance: 100, models: [{ name: 'Chat One' }] });
  for (const n of ['chat-one:uncen', 'uncen/chat-one', 'chat-one:pro', 'chat-one[fast]']) assert.equal((await s.say(n)).status, 404, n);
  for (const n of ['chat-one:free', 'chat-one:beta', 'chat-one[200k]', 'chat-one-2026-10-17']) assert.equal((await s.say(n)).status, 200, n);
  down(s, { name: 'Lab Test 7' }); s.t.DB.raw.prepare("UPDATE models SET public=0 WHERE name='Lab Test 7'").run(); H.forgetRetired(); assert.doesNotMatch((await s.say('lab-test-7')).d.error.message, /retired/); s.fm.close();
});
test('similar model: the backup of the backup is not followed, and a model hidden a moment ago is not used', async () => {
  const M = [{ name: 'Claude A', cost_in: 20, cost_out: 40 }, { name: 'Claude B' }, { name: 'Secret Uncen', cost_in: 900, set: { public: 0 } }, { name: 'GPT C' }], dead = ['up-0', 'up-1'];
  const s = await setup({ balance: 100, dead, models: M, flex: 1 }); s.t.DB.raw.prepare('UPDATE models SET fallback_id=? WHERE id=?').run(s.M['Secret Uncen'].id, s.M['Claude B'].id);
  assert.equal((await s.say('claude-a')).d.model, 'gpt-c'); assert.ok(!s.fm.hits.some(h => h.body.model === 'up-2')); s.fm.close();
  const h = await setup({ balance: 100, dead: ['up-0'], models: M, flex: 1 }); await h.say('gpt-c'); h.t.DB.raw.prepare("UPDATE models SET public=0 WHERE name='Claude B'").run();
  assert.equal((await h.say('claude-a')).d.model, 'gpt-c'); h.fm.close();
});
test('similar model: real price, model caps, free quota, credits and the paying subscription are all respected', async () => {
  const two = [{ name: 'Claude A' }, { name: 'Claude B' }], go = async (o, prep) => { const s = await setup({ balance: 100, dead: ['up-0'], models: two, flex: 1, ...o }); prep?.(s, (q, ...a) => s.t.DB.raw.prepare(q).run(...a)); const r = await s.say('claude-a'), b = o.multi && await s.say('claude-b'); s.fm.close(); return { ...r, b, s }; };
  assert.equal((await go({})).d.model, 'claude-b');
  assert.equal((await go({ models: [two[0], { ...two[1], cost_cache: 9 }] })).status, 502); assert.equal((await go({ plan: {}, models: [two[0], { ...two[1], set: { use_mult: 8 } }] })).status, 502); assert.equal((await go({ models: [two[0], { ...two[1], set: { use_mult: 8 } }] })).status, 200, 'the plan multiplier does not matter for a Wallet call');
  assert.equal((await go({ plan: {}, balance: 0 }, (s, q) => { q('UPDATE models SET req_cap=1 WHERE id=?', s.M['Claude B'].id); q('INSERT INTO usage (user_id,model_id,tokens_in,tokens_cache,tokens_out,units,cost,created_at) VALUES (?,?,1,0,1,0,0,?)', s.u.id, s.M['Claude B'].id, Date.now() - 1000); })).status, 502, 'request cap');
  assert.equal((await go({ plan: {}, balance: 0 }, (s, q) => { q('UPDATE models SET cap_pct=10 WHERE id=?', s.M['Claude B'].id); q('INSERT INTO usage (user_id,model_id,tokens_in,tokens_cache,tokens_out,units,cost,created_at) VALUES (?,?,1,0,1,11,0,?)', s.u.id, s.M['Claude B'].id, Date.now() - 1000); })).status, 502, 'monthly cap');
  const free = ids => (s, q) => q('UPDATE plans SET free_models=? WHERE id=?', JSON.stringify(ids.map(n => s.M[n].id)), s.plan.id);
  assert.equal((await go({ plan: { used: 100 }, balance: 0 }, free(['Claude A']))).status, 502, 'a free model is not replaced by one that uses the plan');
  const f = await go({ plan: { used: 100 }, balance: 0 }, free(['Claude A', 'Claude B'])); assert.equal(f.d.model, 'claude-b'); assert.equal(f.s.t.DB.raw.prepare('SELECT units FROM usage WHERE model_id=? ORDER BY id DESC').get(f.s.M['Claude B'].id).units, 0, 'still free');
  const subs = await go({ multi: true, balance: 0, plan: { models: ['Claude A'] } }, (s, q) => { const p2 = addPlan(s.t.DB, { name: 'Pro', price: 749, api_limit: 1, limit_4h: 100, limit_week: 100, models: [s.M['Claude B'].id] }), n = Date.now(); for (const [i, p] of [s.plan.id, p2.id].entries()) q("INSERT INTO subscriptions (user_id,plan_id,starts_at,expires_at,status,created_at) VALUES (?,?,?,?,'active',?)", s.u.id, p, n - 1000, n + (20 - i) * DAY, n); });
  assert.equal(subs.status, 502, 'the other subscription is not used for a call that this one pays'); assert.equal(subs.b.status, 200, 'and it does cover the other model by itself');
});

test('similar model: a far cheaper model of the same family does not win over one of a similar level; long-prompt prices are compared as charged', async () => {
  const L = (k, i, o) => ({ long_k: k, long_in: i, long_out: o }), of = async models => { const s = await setup({ balance: 100, dead: ['up-0'], flex: 1, models }); const r = await s.say('claude-mid'); s.fm.close(); return r.d.model || r.status; };
  const mid = { name: 'Claude Mid', set: L(272, 2, 1.5) };
  assert.equal(await of([mid, { name: 'Claude Mini', cost_in: 1, cost_out: 2 }, { name: 'GPT Mid', cost_in: 8 }]), 'gpt-mid'); assert.equal(await of([mid, { name: 'Claude Near', cost_in: 5, cost_out: 9 }, { name: 'GPT Mid', cost_in: 8 }]), 'claude-near'); assert.equal(await of([mid, { name: 'Claude Mini', cost_in: 1, cost_out: 2 }]), 502, 'an honest error is better than a much weaker model');
  assert.equal(await of([mid, { name: 'GPT Mid', cost_in: 8, cost_cache: 0.08, cost_cache_write: 0.8, set: L(272, 2.4, 1.5) }]), 'gpt-mid'); assert.equal(await of([mid, { name: 'GPT Mid', cost_in: 9, set: L(272, 2.4, 1.5) }]), 502); assert.equal(await of([mid, { name: 'GPT Mid', cost_in: 6, set: L(200, 2, 1) }]), 502, 'dearer between 200K and 272K');
});

test('the switch is saved per key without touching the other settings', async () => {
  const s = await setup({ balance: 5 }), id = s.t.DB.raw.prepare('SELECT id FROM api_keys').get().id;
  s.t.DB.raw.prepare('UPDATE api_keys SET budget=7, memory=1').run();
  assert.equal((await s.t.json('/api/keys/' + id, { method: 'PUT', cookie: s.u.cookie, body: { flex: true } })).status, 200);
  const k = (await s.t.json('/api/keys', { cookie: s.u.cookie })).data[0]; assert.deepEqual([k.flex, k.budget, k.memory], [1, 7, 1]); s.fm.close();
});

test('warning at 80%, when full and when credit runs low: once per window, by email and push', async () => {
  const sent = [], real = globalThis.fetch;
  globalThis.fetch = async (url, o) => String(url).includes('api.resend.com') ? (sent.push(JSON.parse(o.body)), new Response('{}')) : real(url, o);
  try {
    const s = await setup({ plan: { used: 79.99999 }, env: { RESEND_KEY: 'x' } }); s.t.DB.raw.prepare('UPDATE models SET cost_in=2000').run();
    assert.equal((await s.say()).status, 200); assert.equal((await s.say()).status, 200);
    assert.equal(sent.length, 1); assert.match(sent[0].subject, /ใช้ลิมิตแพลนไป 80% แล้ว/); assert.match(sent[0].html, /https:\/\/kyber\.test\/topup\?amt=100/);
    s.t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_cache,tokens_out,units,cost,created_at) VALUES (?,?,1,0,1,30,0,?)').run(s.u.id, s.M['Chat One'].id, Date.now());
    await s.say(); await s.say(); assert.equal(sent.length, 2); assert.match(sent[1].subject, /ลิมิตแพลนเต็มแล้ว/); s.fm.close();
    const n = await setup({ plan: { set: { limit_4h: 1e6, limit_week: 0.0001 } }, env: { RESEND_KEY: 'x' } }); sent.length = 0; n.t.DB.raw.prepare('UPDATE users SET week_start=NULL, sess_start=NULL').run(); await n.say(); assert.equal((await n.say()).status, 429); await n.say(); const mine = sent.filter(m => /ลิมิตแพลน/.test(m.subject)); // ตัดอีเมล "ใช้เร็วผิดปกติ" ออก
    assert.equal(mine.length, 1, 'the call that opens the window and the refused one after it are one alert'); assert.match(mine[0].html, /รีเซ็ตใน/); n.fm.close();
    const h = await setup({ plan: { used: 85, set: { limit_4h: 100, limit_week: 1000 } }, env: { RESEND_KEY: 'x' } }); sent.length = 0; await h.say(); await h.say(); const keys = () => h.t.DB.raw.prepare("SELECT key FROM rate WHERE key LIKE 'apilim:%'").all().map(r => r.key.split(':').slice(4, 6).join(':'));
    assert.deepEqual(keys(), ['h4:80']); assert.equal(sent.length, 0, 'the 4-hour window is a push only'); h.t.DB.raw.prepare('UPDATE usage SET units=100 WHERE units=85').run(); assert.equal((await h.say()).status, 429); await h.say(); assert.deepEqual(keys().sort(), ['h4:100', 'h4:80']); h.fm.close();
    const w = await setup({ balance: 20.0001, env: { RESEND_KEY: 'x' } }); sent.length = 0; await w.say(); await w.say(); assert.equal(sent.length, 1); assert.match(sent[0].subject, /เครดิตเหลือ ฿(19|20)/);
    w.t.DB.raw.prepare('UPDATE users SET balance=1.0001').run(); await w.say(); await w.say(); assert.equal(sent.length, 2); assert.match(sent[1].subject, /หมดแล้ว/);
    const z = await setup({ env: { RESEND_KEY: 'x' } }); sent.length = 0; await z.say(); assert.equal(sent.length, 0, 'someone who never topped up gets no "credit is used up" mail'); z.fm.close(); w.fm.close();
  } finally { globalThis.fetch = real; }
});

// ครึ่งทางของลิมิตเดือน: โมเดลที่แนะนำเป็นชนิดเดียวกันเสมอ (ลูกค้าโมเดลปกติไม่เจอคำแนะนำ Uncen และกลับกัน)
const LINEUP = [{ name: 'Claude Opus 5.6', cost_in: 10, cost_out: 50, cost_cache: 1 }, { name: 'ChatGPT 6.2 Sol', cost_in: 2, cost_out: 8, cost_cache: .2 }, { name: 'DeepSeek 4.1 Flash 1214', cost_in: 1, cost_out: 4, cost_cache: .03, set: { aka: 'deepseek-4.1-flash' } },
  { name: 'ChatGPT 6.2 Astra Uncen', cost_in: 16, cost_out: 80, cost_cache: .8 }, { name: 'DeepSeek Uncen Pro', cost_in: 6, cost_out: 20, cost_cache: .3 }, { name: 'DeepSeek Uncen 1214', cost_in: 7, cost_out: 21, cost_cache: .3, set: { bill: 'request', req_cost: .03 } }, { name: 'Picture', provider: 'image', cost_in: 1 }];
async function half(o = {}) { // used = [[ชื่อโมเดล, หน่วย, เมื่อกี่วันก่อน, src]]
  const s = await setup({ models: LINEUP, plan: { set: { limit_week: 100 } }, ...o }), now = Date.now(); s.t.DB.raw.prepare('UPDATE users SET week_start=?, plan_expires=?').run(now - (o.days ?? 10) * DAY, now + (o.left ?? 25) * DAY);
  for (const [n, units, ago, src] of o.used) s.t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_cache,tokens_out,units,cost,src,created_at) VALUES (?,?,20000,180000,2000,?,0,?,?)').run(s.u.id, s.M[n].id, units, src || 'api', now - ago * DAY - 1000);
  s.fm.close(); s.tip = async () => (await s.t.json('/api/usage/tip', { cookie: s.u.cookie })).data; return { ...s, now };
}
test('half of the plan limit: what it went to, when it runs out, and a model of the same kind that uses less', async () => {
  const s = await half({ used: [['Claude Opus 5.6', 44, 6], ['ChatGPT 6.2 Sol', 10, 5]] }), x = await s.tip(), dayOf = at => new Date(at + 7 * 36e5).getUTCDate();
  assert.deepEqual(x.models, [{ id: s.M['Claude Opus 5.6'].id, name: 'Claude Opus 5.6', pct: 44 }, { id: s.M['ChatGPT 6.2 Sol'].id, name: 'ChatGPT 6.2 Sol', pct: 10 }]);
  assert.ok(Math.abs(x.full - (s.now + 46 / 5.4 * DAY)) < 36e5, '54% in 10 days: the rest lasts 8.5 days more'); assert.ok(Math.abs(x.end - (s.now + 20 * DAY)) < 60e3, 'the round ends before the plan does');
  assert.deepEqual(x.alt, { id: s.M['ChatGPT 6.2 Sol'].id, name: 'ChatGPT 6.2 Sol', part: 5 }); // งานเดิม 20K ใหม่ 180K แคช 2K ออก: 0.48 เทียบ 0.092
  assert.equal(x.say.title[1], 'ใช้ลิมิตแพลนไป 54% แล้ว'); assert.match(x.say.pace[1], new RegExp(`^ถ้าใช้ต่อแบบนี้จะเต็มราว ${dayOf(x.full)} \\S+$`)); assert.match(x.say.pace[0], new RegExp(`^At this pace it runs out around ${dayOf(x.full)} [A-Z][a-z]{2}$`));
  assert.equal(x.say.advice[1], 'Claude Opus 5.6 ใช้ไปมากที่สุด งานทั่วไปลองใช้ ChatGPT 6.2 Sol แทน ใช้ลิมิตราว 1 ใน 5'); assert.equal(x.say.advice[0], 'Claude Opus 5.6 used the most. For everyday work, ChatGPT 6.2 Sol uses about 1/5 of the limit');
  const slow = await (await half({ used: [['Claude Opus 5.6', 55, 6]], days: 20, left: 25 })).tip(); assert.equal(slow.full, null, 'it lasts'); assert.match(slow.say.pace[1], /^ถ้าใช้ต่อแบบนี้ พอใช้ถึง \d+ /); assert.match(slow.say.pace[0], /lasts until/);
  const burst = await (await half({ used: [['Claude Opus 5.6', 5, 8], ['Claude Opus 5.6', 50, .2]], days: 10 })).tip(); assert.match(burst.say.pace[1], /^ถ้าใช้ต่อแบบนี้จะเต็มในราว (21|22) ชั่วโมง$/, 'the last 24 hours count when they are faster than the average'); assert.match(burst.say.pace[0], /in about (21|22) hours$/);
  const week = await half({ used: [['Claude Opus 5.6', 52, 1.5]], days: 3, left: 4 }), w = await week.tip(); assert.ok(Math.abs(w.end - (week.now + 4 * DAY)) < 60e3, 'a 7-day plan ends before the 30-day round'); assert.ok(w.full < w.end);
});
test('half of the plan limit: advice stays within the same kind of model, and only when it saves at least half', async () => {
  const alt = async used => (await (await half({ used })).tip()).alt?.name || null;
  assert.equal(await alt([['ChatGPT 6.2 Astra Uncen', 60, 3]]), 'DeepSeek Uncen Pro'); assert.equal(await alt([['DeepSeek Uncen Pro', 60, 3]]), 'DeepSeek Uncen 1214'); assert.equal(await alt([['DeepSeek Uncen 1214', 60, 3]]), null);
  assert.equal(await alt([['ChatGPT 6.2 Sol', 60, 3]]), 'DeepSeek 4.1 Flash 1214', 'found by its former name'); assert.equal(await alt([['DeepSeek 4.1 Flash 1214', 60, 3]]), null, 'already the light one'); assert.equal(await alt([['Picture', 60, 3]]), null);
  assert.equal(await alt([['Claude Opus 5.6', 40, 3]]), null, 'below half there is no advice');
  const s = await half({ used: [['Claude Opus 5.6', 60, 3]] }); s.t.DB.raw.prepare('DELETE FROM plan_models WHERE model_id=?').run(s.M['ChatGPT 6.2 Sol'].id); assert.equal((await s.tip()).alt.name, 'DeepSeek 4.1 Flash 1214', 'only models of the plan');
  const n = await setup({ balance: 5 }); assert.deepEqual((await n.t.json('/api/usage/tip', { cookie: n.u.cookie })).data, {}, 'no plan, nothing to say'); n.fm.close();
});
test('half of the plan limit is told once per round: mail, push and one line in the bell that keeps its time', async () => {
  const sent = [], real = globalThis.fetch;
  globalThis.fetch = async (url, o) => String(url).includes('api.resend.com') ? (sent.push(JSON.parse(o.body)), new Response('{}')) : real(url, o);
  try {
    const s = await setup({ models: LINEUP, plan: { set: { limit_week: 100 } }, env: { RESEND_KEY: 'x' } }), raw = s.t.DB.raw, add = (n, u) => raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_cache,tokens_out,units,cost,src,created_at) VALUES (?,?,20000,180000,2000,?,0,'api',?)").run(s.u.id, s.M[n].id, u, Date.now() - 2 * DAY);
    const bell = async () => (await s.t.json('/api/notifications', { cookie: s.u.cookie })).data.filter(x => /ลิมิต/.test(x.text)), limits = () => sent.filter(m => /ลิมิตแพลน/.test(m.subject)), say = () => s.say('chatgpt-6.2-sol');
    add('Claude Opus 5.6', 49); await say(); assert.equal(limits().length, 0); assert.deepEqual(await bell(), []);
    add('Claude Opus 5.6', 4); await say(); await say(); assert.equal(limits().length, 1); assert.equal(limits()[0].subject, 'Kyber: ใช้ลิมิตแพลนไป 53% แล้ว'); assert.match(limits()[0].html, /Claude Opus 5\.6 ใช้ไปมากที่สุด งานทั่วไปลองใช้ ChatGPT 6\.2 Sol แทน/); assert.match(limits()[0].html, /https:\/\/kyber\.test\/account/); assert.doesNotMatch(limits()[0].html, /topup/);
    const one = await bell(); assert.equal(one.length, 1); assert.match(one[0].text, /^ใช้ลิมิตแพลนไป 53% แล้ว · ถ้าใช้ต่อแบบนี้ .+ · Claude Opus 5\.6 ใช้ไปมากที่สุด/); assert.match(one[0].en, /^53% of your plan limit used · At this pace/); assert.equal(one[0].href, '/account'); assert.ok(Math.abs(one[0].t - Date.now()) < 60e3, 'the time it was told, not the start of the day');
    raw.prepare('UPDATE rate SET reset=reset-? WHERE key LIKE ?').run(3 * DAY, '%:wk:50:%'); assert.ok(Math.abs((await bell())[0].t - (Date.now() - 3 * DAY)) < 60e3, 'three days later it still has the old time, so it is not new again');
    add('Claude Opus 5.6', 30); await say(); assert.equal(limits().length, 2); assert.match(limits()[1].subject, /83%/); assert.match((await bell())[0].text, /ใช้ลิมิตเดือนไป 83% แล้ว/); s.fm.close();
    const j = await setup({ models: LINEUP, plan: { used: 85, set: { limit_week: 100 } }, env: { RESEND_KEY: 'x' } }); sent.length = 0; await j.say('chatgpt-6.2-sol'); await j.say('chatgpt-6.2-sol'); assert.deepEqual(limits().map(m => m.subject), ['Kyber: ใช้ลิมิตแพลนไป 85% แล้ว'], 'past 80% there is one notice, not two'); j.fm.close();
    const h = await setup({ models: LINEUP, plan: { used: 60, set: { limit_4h: 100, limit_week: 1000 } }, env: { RESEND_KEY: 'x' } }); sent.length = 0; await h.say('chatgpt-6.2-sol'); assert.equal(limits().length, 0); assert.equal(h.t.DB.raw.prepare("SELECT COUNT(*) n FROM rate WHERE key LIKE 'apilim:%'").get().n, 0, 'the 4-hour window has no half-way notice'); h.fm.close();
  } finally { globalThis.fetch = real; }
});

test('Codex gets the used percentage so it can warn by itself, but not from 90% on (it would offer models we do not have)', async () => {
  const s = await setup({ plan: { used: 82 } }), r = await s.go('/v1/responses', { model: 'chat-one', input: 'hi' }, CODEX);
  assert.equal(r.status, 200); assert.equal(r.h.get('x-codex-primary-used-percent'), '82'); assert.equal(r.h.get('x-codex-primary-window-minutes'), '43200');
  assert.equal((await s.go('/v1/responses', { model: 'chat-one', input: 'hi' })).h.get('x-codex-primary-used-percent'), null);
  s.t.DB.raw.prepare('UPDATE usage SET units=93 WHERE units=82').run(); assert.equal((await s.go('/v1/responses', { model: 'chat-one', input: 'hi' }, CODEX)).h.get('x-codex-primary-used-percent'), null); s.fm.close();
});

test('/topup is a short link to the payment page with the amount filled in', async () => {
  const t = await makeEnv(); const to = async p => (await t.call(p)).headers.get('location');
  assert.equal(await to('/topup?amt=100'), '/plans?topup=1&amt=100'); assert.equal(await to('/topup'), '/plans?topup=1'); assert.equal(await to('/topup?amt=9e9'), '/plans?topup=1'); assert.equal(await to('/topup?amt=%3Cx%3E'), '/plans?topup=1');
});

test('admin: share of blocked users who made a successful call within 24 hours, by reason and week', async () => {
  const t = await makeEnv(), now = Date.now(), log = (u, at, status, err = null) => t.DB.raw.prepare('INSERT INTO api_log (key_id,user_id,path,status,err,created_at) VALUES (1,?,?,?,?,?)').run(u, '/v1/responses', status, err, now - at);
  await t.call('/api/me'); const H1 = 36e5;
  const h0 = Math.floor((now - 60 * H1) / H1) * H1, at = (u, t, ...x) => log(u, now - t, ...x); at(8, h0 + 30 * 6e4, 500, 'x'); at(8, h0 + 24 * H1 + 29 * 6e4, 200); at(8, h0 + 24 * H1 + 31 * 6e4, 200); at(9, h0 + 5 * 6e4, 500, 'x'); at(9, h0 + 1 * 6e4, 200); at(9, h0 + 24 * H1 + 6 * 6e4, 200); // 8 = กลับมาทันในนาทีที่ 29 · 9 = ไม่ทัน
  log(1, 50 * H1, 402, 'Wallet balance is too low.'); log(1, 40 * H1, 200); log(2, 50 * H1, 402, 'Not enough credit.'); log(3, 50 * H1, 429, 'Plan limit reached.'); log(3, 20 * H1, 200); log(4, 2 * H1, 429, 'Plan limit reached.'); log(5, 50 * H1, 429, 'Rate limit reached: 60'); log(6, 50 * H1, 404, 'The model "x" does not exist'); log(6, 49 * H1, 200); log(7, 50 * H1, 404, 'not found');
  t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,created_at,kind) VALUES (1,0,100,'s','approved',?,'topup')").run(now - 45 * H1);
  const d = await H.comeBack(t.env, now), get = k => d.rows.find(r => r.k === k).w[3];
  assert.deepEqual(get('wallet'), { n: 2, back: 1, paid: 1, wait: 0 }); assert.deepEqual(get('plan'), { n: 1, back: 0, paid: 0, wait: 1 }, 'a block less than a day old waits for its result'); assert.deepEqual(get('model'), { n: 1, back: 1, paid: 0, wait: 0 }); assert.deepEqual([get('down').n, get('down').back], [2, 1]);
  const adm = await t.user({ role: 'admin' }); assert.equal((await t.json('/api/admin/apiback', { cookie: adm.cookie })).data.rows.length, 4); assert.equal((await t.json('/api/admin/apiback', { cookie: (await t.user()).cookie })).status, 403);
});
