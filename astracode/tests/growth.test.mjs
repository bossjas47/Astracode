// ระบบดึงลูกค้า: เทมเพลต Workspace, งานตามเวลา, ส่วนลดต่ออายุ, โปรเติม Wallet แถม %
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel } from './helpers.mjs';

async function paidUser(t, price = 299, models = []) {
  const p = addPlan(t.DB, { models, limit_4h: 1e6, limit_week: 1e6, price }), u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id); return { u, p };
}

test('workspace template: folder is created with starter instructions and the list says so', async () => {
  const t = await makeEnv(), u = await t.user();
  const f = await t.json('/api/folders', { method: 'POST', cookie: u.cookie, body: { name: 'ครู', instructions: 'คุณคือผู้ช่วยครู' } });
  assert.equal(f.status, 200);
  const list = (await t.json('/api/folders', { cookie: u.cookie })).data;
  assert.equal(list[0].has_ins, 1); assert.equal(list[0].has_files, 0);
});

test('scheduled tasks: paid only, max 3, due() by Thai hour/day, run now saves a chat', async () => {
  let fm; fm = await fakeModel((req, res) => fm.sse(res, 'ข่าววันนี้ 5 ข้อ'));
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url });
  await t.json('/api/version');
  const free = await t.user();
  assert.equal((await t.json('/api/schedules', { method: 'POST', cookie: free.cookie, body: { title: 'x', prompt: 'y', hour: 8, model_id: m.id } })).status, 403);
  const { u } = await paidUser(t, 299, [m.id]);
  const body = { title: 'สรุปข่าว', prompt: 'สรุปข่าว', hour: 8, days: 'daily', model_id: m.id, search: false };
  const s = (await t.json('/api/schedules', { method: 'POST', cookie: u.cookie, body })).data;
  for (let i = 0; i < 2; i++) await t.json('/api/schedules', { method: 'POST', cookie: u.cookie, body });
  assert.equal((await t.json('/api/schedules', { method: 'POST', cookie: u.cookie, body })).status, 403, 'max 3');
  assert.equal((await t.json('/api/schedules', { method: 'POST', cookie: u.cookie, body: { ...body, hour: 30 } })).status, 400);

  const { due } = await import('../src/schedules.js');
  const at = (h, wd) => { const d = new Date(Date.UTC(2026, 10, 22 + ((wd - 0 + 7) % 7), h - 7)); return d.getTime(); }; // 22 พ.ย. 2026 = อาทิตย์
  assert.ok(due({ active: 1, hour: 8, days: 'daily' }, at(8, 0)));
  assert.ok(!due({ active: 1, hour: 8, days: 'daily' }, at(9, 0)));
  assert.ok(!due({ active: 1, hour: 8, days: 'weekdays' }, at(8, 0)), 'Sunday is not a weekday');
  assert.ok(due({ active: 1, hour: 8, days: 'mon' }, at(8, 1)));
  assert.ok(!due({ active: 1, hour: 8, days: 'daily', last_run: at(8, 0) - 3600e3 }, at(8, 0)), 'already ran within 20h');

  const r = (await t.json(`/api/schedules/${s.id}/run`, { method: 'POST', cookie: u.cookie })).data;
  assert.equal(r.status, 'ok'); assert.ok(r.chat_id);
  const msgs = t.DB.raw.prepare('SELECT role,content FROM messages WHERE chat_id=? ORDER BY id').all(r.chat_id);
  assert.match(msgs[0].content, /งานตามเวลา: สรุปข่าว/); assert.match(msgs.at(-1).content, /ข่าววันนี้/);
  assert.match(t.DB.raw.prepare('SELECT title FROM chats WHERE id=?').get(r.chat_id).title, /⏰ สรุปข่าว/);
  assert.equal((await t.json(`/api/schedules/${s.id}/run`, { method: 'POST', cookie: u.cookie })).status, 429, 'no rapid re-runs');
  const { u: other } = await paidUser(t, 299, [m.id]); assert.equal((await t.json(`/api/schedules/${s.id}`, { method: 'DELETE', cookie: other.cookie })).status, 404, 'cannot touch others\' tasks');
});

test('renew reminder: paid plan without auto-renew gets a one-use 10% code; topup promo adds 10% once', async () => {
  const { cron } = await import('../src/jobs.js'), { applyPayment, TOPUP_PROMO } = await import('../src/billing.js');
  const t = await makeEnv(), { u } = await paidUser(t, 749);
  t.DB.raw.prepare('UPDATE users SET plan_expires=? WHERE id=?').run(Date.now() + 2 * 864e5, u.id);
  await cron(t.env);
  const c = t.DB.raw.prepare("SELECT * FROM coupons WHERE code LIKE 'RENEW%'").get();
  assert.ok(c); assert.equal(c.kind, 'percent'); assert.equal(c.value, 10); assert.equal(c.max_uses, 1);
  await cron(t.env); assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM coupons WHERE code LIKE 'RENEW%'").get().n, 1, 'one reminder per expiry');

  const bal = () => t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance;
  const p = { id: 77, user_id: u.id, kind: 'topup', amount: 500, slip_key: 'slip/x', created_at: TOPUP_PROMO.start + 1000 };
  await applyPayment(t.env, p); assert.equal(bal(), 550, '500 + 10%');
  await applyPayment(t.env, p); assert.equal(bal(), 1050, 'same payment does not get a second bonus');
  await applyPayment(t.env, { ...p, id: 78, amount: 200 }); assert.equal(bal(), 1250, 'under ฿300: no bonus');
  await applyPayment(t.env, { ...p, id: 79, created_at: TOPUP_PROMO.end + 1 }); assert.equal(bal(), 1750, 'after the promo: no bonus');
});

test('skills from GitHub: finds SKILL.md files, reads name/description from frontmatter, skips duplicates', async () => {
  const t = await makeEnv(), u = await t.user(), f0 = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s === 'https://api.github.com/repos/acme/skills') return Response.json({ default_branch: 'main' });
    if (s.startsWith('https://api.github.com/repos/acme/skills/git/trees/main')) return Response.json({ tree: [{ type: 'blob', path: 'pdf/SKILL.md' }, { type: 'blob', path: 'seo/SKILL.md' }, { type: 'blob', path: 'README.md' }] });
    if (s.endsWith('pdf/SKILL.md')) return new Response('---\nname: pdf-helper\ndescription: "Work with PDFs"\n---\n# PDF\nDo PDF things');
    if (s.endsWith('seo/SKILL.md')) return new Response('Write SEO titles');
    if (s.startsWith('https://t.test')) return f0(url, init);
    return new Response('nope', { status: 404 });
  };
  try {
    const r = await t.json('/api/skills/github', { method: 'POST', cookie: u.cookie, body: { url: 'https://github.com/acme/skills' } });
    assert.equal(r.status, 200); assert.deepEqual(r.data.added, ['pdf-helper', 'seo']);
    const sk = t.DB.raw.prepare('SELECT name,description,content FROM skills WHERE user_id=? ORDER BY id').all(u.id);
    assert.equal(sk[0].description, 'Work with PDFs'); assert.match(sk[0].content, /^# PDF/); assert.doesNotMatch(sk[0].content, /---/);
    assert.deepEqual((await t.json('/api/skills/github', { method: 'POST', cookie: u.cookie, body: { url: 'https://github.com/acme/skills' } })).data.added, [], 'no duplicates');
    assert.equal((await t.json('/api/skills/github', { method: 'POST', cookie: u.cookie, body: { url: 'https://example.com/x' } })).status, 400);
  } finally { globalThis.fetch = f0; }
});

test('7-day plan bought fresh starts its weekly limit window at purchase (one window per pass)', async () => {
  const { applyPayment } = await import('../src/billing.js');
  const t = await makeEnv(), u = await t.user(), p = addPlan(t.DB, { price: 499 });
  t.DB.raw.prepare('UPDATE plans SET days=7 WHERE id=?').run(p.id);
  t.DB.raw.prepare('UPDATE users SET week_start=?, sess_start=? WHERE id=?').run(Date.now() - 6 * 864e5, Date.now() - 3600e3, u.id);
  await applyPayment(t.env, { id: 5, user_id: u.id, kind: 'plan', plan_id: p.id, amount: 499, slip_key: 'slip/a', period: 'month' });
  const r = t.DB.raw.prepare('SELECT week_start, usage_reset_at, plan_id FROM users WHERE id=?').get(u.id);
  assert.equal(r.plan_id, p.id); assert.equal(r.week_start, null); assert.ok(r.usage_reset_at > Date.now() - 5000);
});

test('plan free models: no limit units, still usable when the limit is full, other models blocked, daily quota = price x 0.15', async () => {
  let fm; fm = await fakeModel((req, res) => fm.sse(res, 'ok'));
  const t = await makeEnv({ K: 'k' }), free = addModel(t.DB, { name: 'Haiku', base_url: fm.url }), paid = addModel(t.DB, { name: 'Opus', base_url: fm.url });
  await t.json('/api/version');
  const { u, p } = await paidUser(t, 749, [free.id, paid.id]);
  t.DB.raw.prepare('UPDATE plans SET free_models=?, limit_week=1, limit_4h=1 WHERE id=?').run(JSON.stringify([free.id]), p.id);
  const send = async mid => { t.DB.raw.exec('DELETE FROM rate'); const r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: mid } }); const body = await r.text(); return { status: r.status, body }; };
  assert.equal((await send(free.id)).status, 200);
  const units = t.DB.raw.prepare('SELECT units FROM usage WHERE user_id=? AND model_id=?').get(u.id, free.id).units;
  assert.equal(units, 0, 'free model does not use the plan limit');
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,5,5,?)').run(u.id, paid.id, Date.now());
  t.DB.raw.prepare('UPDATE users SET week_start=?, sess_start=? WHERE id=?').run(Date.now() - 1000, Date.now() - 1000, u.id);
  assert.equal((await send(paid.id)).status, 429, 'limit full blocks normal models');
  assert.equal((await send(free.id)).status, 200, 'free model still works with a full limit');
  const me = (await t.json('/api/me', { cookie: u.cookie })).data; assert.deepEqual(me.plan.free_models, [free.id]);
  const plans = (await t.json('/api/plans')).data, pp = plans.find(x => x.id === p.id);
  assert.equal(pp.models[0].free, true); assert.equal(pp.models[0].name, 'Haiku');
  const ins = t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,0,0,?)');
  const { FREE_CTX, freeCap } = await import('../src/core.js'); assert.equal(FREE_CTX, 100e3);
  assert.equal(freeCap({ price: 749 }), 112); assert.equal(freeCap({ price: 69 }), 10); assert.equal(freeCap({ price: 1490 }), 224);
  for (let i = 0; i < 112; i++) ins.run(u.id, free.id, Date.now());
  const capped = await send(free.id); assert.equal(capped.status, 429, 'daily free quota used up: counts against the (full) limit again'); assert.match(capped.body, /ลิมิตเต็มแล้ว/);
});

test('plan free models: a reply whose context is 100K+ tokens counts against the limit', async () => {
  let fm; fm = await fakeModel((req, res) => fm.sse(res, 'ok', { prompt_tokens: 150000, completion_tokens: 10 }));
  const t = await makeEnv({ K: 'k' }), free = addModel(t.DB, { name: 'Haiku', base_url: fm.url });
  await t.json('/api/version');
  const { u, p } = await paidUser(t, 749, [free.id]);
  t.DB.raw.prepare('UPDATE plans SET free_models=? WHERE id=?').run(JSON.stringify([free.id]), p.id);
  const r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: free.id } }); await r.text();
  assert.ok(t.DB.raw.prepare('SELECT units FROM usage WHERE user_id=? AND model_id=?').get(u.id, free.id).units > 0);
});

test('Claude credit: new Pro X2+ buyers get ฿100 for Claude Eco (25 days), used before the limit; 7-day plans and old customers get none', async () => {
  const { applyPayment } = await import('../src/billing.js'), { CC } = await import('../src/credits.js');
  let fm; fm = await fakeModel((req, res) => fm.sse(res, 'ok', { prompt_tokens: 1000000, completion_tokens: 0 }));
  const t = await makeEnv({ K: 'k' }), eco = addModel(t.DB, { name: 'Claude Sonnet 5.5 Eco', base_url: fm.url, cost_in: 1.67 }), other = addModel(t.DB, { name: 'GPT', base_url: fm.url });
  await t.json('/api/version');
  const px2 = addPlan(t.DB, { price: 1490, models: [eco.id, other.id], limit_4h: 1, limit_week: 1 }), wk = addPlan(t.DB, { price: 499, models: [eco.id] });
  t.DB.raw.prepare('UPDATE plans SET days=7 WHERE id=?').run(wk.id);
  const u = await t.user(), old = await t.user(), w = await t.user();
  const pay = (uid, plan, id, at = Date.now()) => ({ id, user_id: uid, kind: 'plan', plan_id: plan, amount: 1, slip_key: 'slip/a', period: 'month', created_at: at });
  await applyPayment(t.env, pay(u.id, px2.id, 1));
  const c = t.DB.raw.prepare('SELECT * FROM claude_credits WHERE user_id=?').get(u.id);
  assert.equal(c.amount, 100); assert.ok(Math.abs(c.expires_at - Date.now() - 25 * 864e5) < 60e3);
  await applyPayment(t.env, pay(u.id, px2.id, 1)); assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM claude_credits WHERE user_id=?').get(u.id).n, 1, 'same payment once');
  await applyPayment(t.env, pay(u.id, px2.id, 2)); assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM claude_credits WHERE user_id=?').get(u.id).n, 2, 'each renewal');
  await applyPayment(t.env, pay(w.id, wk.id, 3)); assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM claude_credits WHERE user_id=?').get(w.id).n, 0, '7-day plan gets none');
  t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,created_at,approved_at) VALUES (?,?,1490,'slip/o','approved','plan','month',?,?)").run(old.id, px2.id, CC.start - 864e5, CC.start - 864e5);
  await applyPayment(t.env, pay(old.id, px2.id, 4)); assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM claude_credits WHERE user_id=?').get(old.id).n, 0, 'old customer gets none');

  t.DB.raw.prepare('UPDATE users SET week_start=?, sess_start=? WHERE id=?').run(Date.now() - 1000, Date.now() - 1000, u.id);
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,5,5,?)').run(u.id, other.id, Date.now());
  const send = async mid => { t.DB.raw.exec('DELETE FROM rate'); const r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: mid } }); await r.text(); return r.status; };
  assert.equal(await send(other.id), 429, 'limit full');
  assert.equal(await send(eco.id), 200, 'Claude Eco still works on the credit');
  const used = t.DB.raw.prepare('SELECT SUM(used) s FROM claude_credits WHERE user_id=?').get(u.id).s;
  assert.ok(used > 1.6 && used < 1.8, 'cost taken from the credit: ' + used);
  assert.equal(t.DB.raw.prepare('SELECT units FROM usage WHERE user_id=? AND model_id=?').get(u.id, eco.id).units, 0);
  const me = (await t.json('/api/me', { cookie: u.cookie })).data; assert.ok(me.claude_credit.left > 198 && me.claude_credit.usd > 290);
});

test('Claude credit order: limit first by default, credit first when switched on; API uses the credit too', async () => {
  const { applyPayment } = await import('../src/billing.js'), { sha } = await import('./helpers.mjs');
  let fm; fm = await fakeModel((req, res) => fm.sse(res, 'ok', { prompt_tokens: 1000000, completion_tokens: 0 }));
  const t = await makeEnv({ K: 'k' }), eco = addModel(t.DB, { name: 'Claude Opus 5.5 Eco', base_url: fm.url, cost_in: 3.33 });
  await t.json('/api/version');
  const px2 = addPlan(t.DB, { price: 1490, models: [eco.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user();
  t.DB.raw.prepare('UPDATE plans SET api_limit=1 WHERE id=?').run(px2.id);
  await applyPayment(t.env, { id: 9, user_id: u.id, kind: 'plan', plan_id: px2.id, amount: 1490, slip_key: 'slip/a', period: 'month', created_at: Date.now() });
  const used = () => t.DB.raw.prepare('SELECT SUM(used) s FROM claude_credits WHERE user_id=?').get(u.id).s;
  const chat = async () => { t.DB.raw.exec('DELETE FROM rate'); const r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: eco.id } }); await r.text(); return r.status; };
  assert.equal(await chat(), 200); assert.equal(used(), 0, 'default: limit first, credit untouched');
  assert.equal((await t.json('/api/me', { method: 'PUT', cookie: u.cookie, body: { cc_first: true } })).status, 200);
  assert.equal(await chat(), 200); assert.ok(used() > 3.3, 'credit first after switching: ' + used());
  const before = used(), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'claude-opus-5.5-eco', messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } });
  const body = await r.text(); await Promise.all(t.ctx.pending);
  assert.equal(r.status, 200, body); assert.equal(r.headers.get('x-astracode-billing'), 'credit'); assert.ok(used() > before + 3.3, 'API took from the credit');
});

test('Claude credit reminder: 5 days before expiry, once, only when ≥ ฿5 is left', async () => {
  const { remindClaudeCredits, claudeCreditLeft } = await import('../src/credits.js');
  const t = await makeEnv(), u = await t.user(), u2 = await t.user();
  await claudeCreditLeft(t.env, u.id); // สร้างตาราง
  const ins = t.DB.raw.prepare('INSERT INTO claude_credits (user_id,payment_id,amount,used,expires_at,created_at) VALUES (?,?,?,?,?,?)');
  ins.run(u.id, 1, 100, 20, Date.now() + 3 * 864e5, Date.now()); ins.run(u2.id, 2, 100, 98, Date.now() + 3 * 864e5, Date.now()); ins.run(u.id, 3, 100, 0, Date.now() + 20 * 864e5, Date.now());
  assert.equal(await remindClaudeCredits(t.env), 1);
  assert.equal(await remindClaudeCredits(t.env), 0, 'only once');
});

test('trial offers: 2 days before the trial ends a one-use 20% code is sent once; after expiry one reminder; /api/me shows it', async () => {
  const { trialOffers } = await import('../src/trial.js');
  const t = await makeEnv(), trial = addPlan(t.DB, { price: 69 }), u = await t.user();
  t.DB.raw.prepare('UPDATE plans SET once=1, days=7 WHERE id=?').run(trial.id);
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(trial.id, Date.now() + 864e5, u.id);
  assert.equal(await trialOffers(t.env), 1);
  assert.equal(await trialOffers(t.env), 0, 'once');
  const c = t.DB.raw.prepare("SELECT * FROM coupons WHERE code LIKE 'UP%'").get();
  assert.equal(c.value, 15); assert.equal(c.max_uses, 1);
  const me = (await t.json('/api/me', { cookie: u.cookie })).data; assert.equal(me.trial_offer.code, c.code);
  assert.equal(await trialOffers(t.env, Date.now() + 2 * 864e5), 1, 'reminder after the trial ended');
  assert.equal(await trialOffers(t.env, Date.now() + 2 * 864e5 + 3600e3), 0, 'reminder once');
});

test('admin profit: accounts marked no_report (and staff) are left out; model table has users and speed', async () => {
  const t = await makeEnv(), adm = await t.user({ role: 'admin' }), a = await t.user(), b = await t.user(), m = addModel(t.DB, { name: 'M', base_url: 'http://x' });
  const ins = t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,ms,ttft) VALUES (?,?,10,100,0,1,?,?,2000,1000)');
  ins.run(a.id, m.id, 3, Date.now()); ins.run(b.id, m.id, 5, Date.now());
  const p1 = (await t.json('/api/admin/profit?days=7', { cookie: adm.cookie })).data;
  assert.equal(p1.total.cost, 8); const row = p1.models.find(x => x.id === m.id); assert.equal(row.users, 2); assert.equal(row.ttft, 1000); assert.equal(Math.round(row.tps), 100);
  assert.equal((await t.json('/api/admin/users/' + b.id, { method: 'PUT', cookie: adm.cookie, body: { no_report: true } })).status, 200);
  const p2 = (await t.json('/api/admin/profit?days=7', { cookie: adm.cookie })).data;
  assert.equal(p2.total.cost, 3, 'marked account left out'); assert.equal(p2.models.find(x => x.id === m.id).users, 1);
});

test('buy limit reset from the Wallet: 25/50/75/100%, priced on what was really used, restores the limit right away', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Opus', base_url: 'http://127.0.0.1:9' });
  const { u, p } = await paidUser(t, 749, [m.id]);
  t.DB.raw.prepare('UPDATE plans SET limit_week=100, limit_4h=100, use_4h=0 WHERE id=?').run(p.id);
  t.DB.raw.prepare('UPDATE users SET balance=500, week_start=? WHERE id=?').run(Date.now() - 1000, u.id);
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,60,60,?)').run(u.id, m.id, Date.now() - 500);
  assert.equal((await t.json('/api/limits/buy', { cookie: u.cookie })).status, 404, 'off until the admin turns it on');
  assert.equal((await t.json('/api/me', { cookie: u.cookie })).data.plan.reset_buy, false);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('reset_buy_on','1')").run();
  assert.equal((await t.json('/api/me', { cookie: u.cookie })).data.plan.reset_buy, true);
  const q = (await t.json('/api/limits/buy', { cookie: u.cookie })).data;
  assert.equal(q.used_pct, 60);
  assert.deepEqual(q.options.map(x => [x.pct, x.units, x.price]), [[25, 25, 33], [50, 50, 65], [75, 60, 78], [100, 60, 78]], 'price = restored units x 1.3, capped at what was used');
  assert.equal((await t.json('/api/limits/buy', { method: 'POST', cookie: u.cookie, body: { pct: 30 } })).status, 400);
  assert.equal((await t.json('/api/limits/buy', { method: 'POST', cookie: u.cookie, body: { pct: 50, price: 1 } })).status, 409, 'stale price is refused');
  const r = await t.json('/api/limits/buy', { method: 'POST', cookie: u.cookie, body: { pct: 50, price: 65 } });
  assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.usage.pctWeek, 10); assert.equal(r.data.balance, 435);
  assert.equal(t.DB.raw.prepare("SELECT amount FROM wallet_tx WHERE user_id=? AND kind='reset'").get(u.id).amount, -65);
  t.DB.raw.prepare('UPDATE users SET balance=5 WHERE id=?').run(u.id);
  assert.equal((await t.json('/api/limits/buy', { method: 'POST', cookie: u.cookie, body: { pct: 100 } })).status, 402, 'not enough in the Wallet');
  const free = await t.user(); assert.equal((await t.json('/api/limits/buy', { cookie: free.cookie })).status, 400, 'free plan cannot buy');
});

test('monthly limit: one 30-day cycle (usage from 10 days ago still counts), API free model skips the limit even when full', async () => {
  let fm; fm = await fakeModel((req, res) => fm.sse(res, 'ok'));
  const t = await makeEnv({ K: 'k' }), free = addModel(t.DB, { name: 'DeepSeek Free', base_url: fm.url }), paid = addModel(t.DB, { name: 'Opus', base_url: fm.url });
  await t.json('/api/version');
  const { u, p } = await paidUser(t, 749, [free.id, paid.id]);
  t.DB.raw.prepare('UPDATE plans SET free_models=?, limit_week=10, limit_4h=10, use_4h=0, api_limit=1 WHERE id=?').run(JSON.stringify([free.id]), p.id);
  const start = Date.now() - 10 * 864e5;
  t.DB.raw.prepare('UPDATE users SET week_start=? WHERE id=?').run(start, u.id);
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,10,10,?)').run(u.id, paid.id, start + 1000);
  const me = (await t.json('/api/me', { cookie: u.cookie })).data;
  assert.equal(me.usage.pctWeek, 100, 'usage 10 days ago is in the same monthly cycle');
  assert.ok(Math.abs(me.usage.resetWeek - (start + 30 * 864e5)) < 5000, 'cycle resets 30 days after it started');
  assert.equal(me.plan.free_cap, 112);
  const { sha } = await import('../src/core.js'); const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const call = model => t.call('/v1/chat/completions', { method: 'POST', body: { model, messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } });
  const blocked = await call('opus'); await blocked.text(); assert.equal(blocked.status, 429, 'limit full blocks normal models on the API');
  const ok = await call('deepseek-free'); const body = await ok.text(); await Promise.all(t.ctx.pending);
  assert.equal(ok.status, 200, body);
  assert.equal(t.DB.raw.prepare('SELECT units FROM usage WHERE user_id=? AND model_id=? ORDER BY id DESC').get(u.id, free.id).units, 0, 'free model on the API takes no limit');
});

test('win-back campaign: picks lapsed payers and gone free users, dry run sends nothing, live run needs SEND and gives one personal code each once per 60 days', async () => {
  const t = await makeEnv({ RESEND_KEY: 're_test' }), adm = await t.user({ role: 'admin' });
  const m = addModel(t.DB, { name: 'Wb', base_url: 'http://x' }), now = Date.now(), D = 864e5;
  const use = (u, ago) => t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,1,1,0,0,0,?,'chat')").run(u.id, m.id, now - ago * D);
  const payer = await t.user(), free = await t.user(), active = await t.user(), old = await t.user();
  t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,created_at) VALUES (?,1,349,'slip/x','approved',?)").run(payer.id, now - 50 * D);
  t.DB.raw.prepare('UPDATE users SET plan_expires=? WHERE id=?').run(now - 20 * D, payer.id);
  use(payer, 20); use(free, 30); use(active, 1); use(old, 200); use(adm, 30);
  const real = globalThis.fetch, mails = [];
  globalThis.fetch = async (url, o) => { if (String(url).includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return new Response('{}'); } return real(url, o); };
  try {
    const g = (await t.json('/api/admin/winback', { cookie: adm.cookie })).data;
    assert.equal(g.segments.paid_lapsed.count, 1); assert.equal(g.segments.free_gone.count, 1, 'active, very old and admin users are left out');
    assert.equal(g.segments.paid_lapsed.paid, 349); assert.ok(!JSON.stringify(g).includes(payer.email), 'emails are masked in the preview');
    const dry = (await t.json('/api/admin/winback', { method: 'POST', cookie: adm.cookie, body: { segment: 'paid_lapsed', percent: 15, days: 14 } })).data;
    assert.equal(dry.dry_run, true); assert.equal(dry.would_send, 1);
    const noConfirm = (await t.json('/api/admin/winback', { method: 'POST', cookie: adm.cookie, body: { segment: 'paid_lapsed', percent: 15, days: 14, dry_run: false } })).data;
    assert.equal(noConfirm.dry_run, true, 'without confirm SEND it stays a dry run');
    assert.equal(mails.length, 0); assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM coupons").get().n, 0, 'dry run writes nothing');
    assert.equal((await t.json('/api/admin/winback', { method: 'POST', cookie: adm.cookie, body: { segment: 'paid_lapsed', percent: 90, days: 14 } })).status, 400, 'discount capped at 50%');
    const live = (await t.json('/api/admin/winback', { method: 'POST', cookie: adm.cookie, body: { segment: 'paid_lapsed', percent: 15, days: 14, dry_run: false, confirm: 'SEND' } })).data;
    assert.equal(live.sent, 1); assert.equal(mails.length, 1); assert.equal(mails[0].to, payer.email);
    const c = t.DB.raw.prepare('SELECT * FROM coupons').get(); assert.equal(c.kind, 'percent'); assert.equal(c.value, 15); assert.equal(c.max_uses, 1); assert.ok(mails[0].html.includes(c.code), 'personal code in the email');
    const again = (await t.json('/api/admin/winback', { method: 'POST', cookie: adm.cookie, body: { segment: 'paid_lapsed', percent: 15, days: 14, dry_run: false, confirm: 'SEND' } })).data;
    assert.equal(again.sent, 0); assert.equal(again.skipped, 1, 'same person not mailed twice within 60 days');
    assert.equal((await t.json('/api/admin/winback', { cookie: payer.cookie })).status, 403);
  } finally { globalThis.fetch = real; }
});

test('partial reset grant: admin gives 10% resets, user restores 10% per use, full-reset key does not spend them', async () => {
  const t = await makeEnv(); await t.json('/api/version'); const m = addModel(t.DB, { name: 'Opus', base_url: 'http://127.0.0.1:9' }), adm = await t.user({ role: 'admin' });
  const { u, p } = await paidUser(t, 299, [m.id]);
  t.DB.raw.prepare('UPDATE plans SET limit_week=100, limit_4h=100, use_4h=0 WHERE id=?').run(p.id);
  t.DB.raw.prepare('UPDATE users SET week_start=? WHERE id=?').run(Date.now() - 1000, u.id);
  const g = b => t.json('/api/admin/reset-credits', { method: 'POST', cookie: adm.cookie, body: { target: 'email', email: u.email, n: 2, days: 30, ...b } });
  assert.equal((await g({ pct: 10, scope: { model_id: m.id } })).status, 400, 'partial grants are all-models only');
  assert.equal((await g({ pct: 10 })).data.count, 1);
  const list = (await t.json('/api/me', { cookie: u.cookie })).data.reset_list;
  assert.deepEqual(list.map(x => [x.k, x.n]), [['p:10', 2]]);
  assert.equal((await t.json('/api/limits/reset', { method: 'POST', cookie: u.cookie, body: { k: 'all' } })).status, 403, 'a 10% grant is not a full reset');
  assert.equal((await t.json('/api/limits/reset', { method: 'POST', cookie: u.cookie, body: { k: 'p:10' } })).status, 400, 'nothing used yet: the grant is kept');
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,60,60,?)').run(u.id, m.id, Date.now() - 500);
  const r = await t.json('/api/limits/reset', { method: 'POST', cookie: u.cookie, body: { k: 'p:10' } });
  assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.usage.pctWeek, 50); assert.equal(r.data.left, 1);
});

test('reset stacking: partial restore then a vendor reset never leaves the limit below zero, and later usage counts again', async () => {
  const t = await makeEnv(); await t.json('/api/version'); const m = addModel(t.DB, { name: 'DeepSeek V3', base_url: 'http://127.0.0.1:9' }), adm = await t.user({ role: 'admin' });
  const { u, p } = await paidUser(t, 299, [m.id]);
  t.DB.raw.prepare('UPDATE plans SET limit_week=100, limit_4h=100, use_4h=1 WHERE id=?').run(p.id);
  t.DB.raw.prepare('UPDATE users SET week_start=?, sess_start=? WHERE id=?').run(Date.now() - 5000, Date.now() - 1000, u.id);
  const use = (n, ago) => t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,?,?,?)').run(u.id, m.id, n, n, Date.now() - ago);
  use(75, 4000); use(5, 500); // 5 หน่วยอยู่ในรอบ 4 ชม.
  const g = b => t.json('/api/admin/reset-credits', { method: 'POST', cookie: adm.cookie, body: { target: 'email', email: u.email, n: 1, ...b } });
  await g({ pct: 50 }); await g({ scope: { vendor: 'DeepSeek' } });
  const r1 = (await t.json('/api/limits/reset', { method: 'POST', cookie: u.cookie, body: { k: 'p:50' } })).data.usage;
  assert.equal(r1.pctWeek, 30); assert.equal(r1.pct4h, 0, '4h window is floored at 0, not negative');
  const r2 = (await t.json('/api/limits/reset', { method: 'POST', cookie: u.cookie, body: { k: 'v:DeepSeek' } })).data.usage;
  assert.equal(r2.pctWeek, 0);
  use(10, 0);
  assert.equal((await t.json('/api/me', { cookie: u.cookie })).data.usage.pctWeek, 10, 'no hidden negative balance left over');
});

test('buy limit reset: two requests at once charge the Wallet once', async () => {
  const t = await makeEnv(); await t.json('/api/version'); const m = addModel(t.DB, { name: 'Opus', base_url: 'http://127.0.0.1:9' });
  const { u, p } = await paidUser(t, 299, [m.id]);
  t.DB.raw.prepare('UPDATE plans SET limit_week=100, limit_4h=100, use_4h=0 WHERE id=?').run(p.id);
  t.DB.raw.prepare('UPDATE users SET balance=500, week_start=? WHERE id=?').run(Date.now() - 1000, u.id);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('reset_buy_on','1')").run();
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,60,60,?)').run(u.id, m.id, Date.now() - 500);
  const buy = () => t.json('/api/limits/buy', { method: 'POST', cookie: u.cookie, body: { pct: 100, price: 78 } });
  // จำลองคำขออีกอันที่แทรกเข้ามาหลังคำนวณราคา: แถวคืนลิมิตของมันถูกเขียนก่อน batch ของคำขอนี้
  const batch = t.env.DB.batch.bind(t.env.DB); let raced = false;
  t.env.DB.batch = async st => { if (!raced) { raced = true; t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,0,0,0,0,-60,0,?,'reset')").run(u.id, Date.now()); } return batch(st); };
  const stale = await buy();
  assert.equal(stale.status, 409, JSON.stringify(stale.data));
  assert.equal(t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance, 500, 'the late request is not charged');
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM wallet_tx WHERE user_id=? AND kind='reset'").get(u.id).n, 0);
  t.DB.raw.prepare("DELETE FROM usage WHERE user_id=? AND src='reset'").run(u.id);
  const rs = await Promise.all([buy(), buy(), buy()]);
  assert.equal(rs.filter(r => r.status === 200).length, 1, JSON.stringify(rs.map(r => r.data)));
  assert.equal(t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance, 422, 'charged once');
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM wallet_tx WHERE user_id=? AND kind='reset'").get(u.id).n, 1);
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM usage WHERE user_id=? AND src='reset'").get(u.id).n, 1);
});
