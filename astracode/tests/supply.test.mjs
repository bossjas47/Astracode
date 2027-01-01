// API 2.0 เฟส 1 "ไม่ล้ม": เงินที่ผู้ให้บริการหมด → ข้ามทั้งก้อน ตอบชัดภายใน 1 วินาที ไม่คิดเงิน · อ่านยอดจริง เตือนก่อนหมด · เรื่องไม่ด่วนวันละข้อความ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeEnv, addModel, addPlan, fakeModel, readSSE, sha } from './helpers.mjs';
import { groupMap, outOfCredit, RESERVED_RE } from '../src/supply.js';
import { busyRetry } from '../src/ai.js';

const HOUR = 3600e3, NO_MONEY = '{"type":"error","error":{"type":"insufficient_credit","message":"Your credit balance is $0. Please top up"}}';
const HELD = '{"error":{"message":"insufficient credit: need ~$0.5, ~$0.2 free while other requests of this account are running"}}';
const refuse = (res, status, body, h = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...h }); res.end(body); };

// ร้านปลอม: key ของลูกค้า 1 คน + ผู้ให้บริการปลอมตามจำนวนที่ขอ
async function shop({ wallet = 0, settings = {}, env = {} } = {}) {
  const t = await makeEnv({ K1: 'a', K2: 'b', K3: 'c', ...env }); await t.json('/api/version');
  for (const [k, v] of Object.entries(settings)) t.DB.raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, typeof v === 'string' ? v : JSON.stringify(v));
  const u = await t.user({ balance: wallet }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const plan = models => { const p = addPlan(t.DB, { name: 'Paid', limit_4h: 1000, limit_week: 1000, api_limit: 1, agent: 1, models: models.map(m => m.id) }); t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id); };
  const ask = async (body = {}, path = '/v1/chat/completions') => { const t0 = Date.now(), r = await t.call(path, { method: 'POST', body: { model: 'deepseek-a', messages: [{ role: 'user', content: 'hi' }], ...body }, headers: { authorization: 'Bearer ' + key } }), text = await r.text(), ms = Date.now() - t0; await Promise.all(t.ctx.pending); return { status: r.status, text, ms, h: r.headers, d: (() => { try { return JSON.parse(text); } catch { return null; } })() }; };
  const all = (sql, ...a) => t.DB.raw.prepare(sql).all(...a), notes = kind => all('SELECT detail FROM events WHERE kind=? ORDER BY id', kind).map(x => x.detail);
  return { t, u, plan, ask, all, notes };
}

test('which refusals mean our money at the provider ran out', () => {
  for (const m of ['upstream 402: ' + NO_MONEY, 'upstream 403: {"error":{"message":"Insufficient account balance"}}', 'upstream 403: insufficient_user_quota', 'upstream 429: You exceeded your current quota', 'upstream 403: no active subscription', 'upstream 429: The spending limit of this key is reached', 'api: upstream 402: x', 'agent: upstream 403: insufficient_quota']) assert.ok(outOfCredit(m), m);
  for (const m of ['upstream 402: ' + HELD, 'upstream 429: Too many requests', 'upstream 403: Insufficient permissions', 'upstream 503: temporarily unavailable', 'upstream 400: max_tokens 402 is too low', 'api: [m9 402k] upstream 400: tool "insufficient credit" is not valid', '', null]) assert.ok(!outOfCredit(m), String(m));
  assert.ok(RESERVED_RE.test(HELD));
});

test('keys that spend the same money are one group: real account id first, then the account typed by the admin, then the provider', () => {
  const rows = [{ k: 'A', u: 'https://api.mainsup.test/v1' }, { k: 'B', u: 'https://api.mainsup.test/v1' }, { k: 'C', u: 'https://x.test/v1' }, { k: 'D', u: 'https://x.test:81/v1' }, { k: 'E', u: 'https://y.test/v1' }, { k: 'F', u: 'https://z.test/v1' }];
  const g = groupMap(rows, { mine: { keys: ['E', 'F'], credits: 1 } }, {});
  assert.equal(g.get('A'), g.get('B')); assert.notEqual(g.get('C'), g.get('D'), 'another port is another server'); assert.equal(g.get('E'), g.get('F')); assert.notEqual(g.get('A'), g.get('C'));
  const w = groupMap(rows, {}, { w: { 'w:1': { keys: ['A'] }, 'w:2': { keys: ['B'] } } }); assert.notEqual(w.get('A'), w.get('B'), 'two accounts at one provider are two wallets');
});

for (const stream of [false, true]) test(`one key out of credit: the whole wallet is skipped, another wallet answers, the next request does not even try it (stream: ${stream})`, async () => {
  const s = await shop({ settings: { key_funds: { mine: { keys: ['K1', 'K2'], credits: 100, rate: 1, at: Date.now() } } } });
  const a = await fakeModel((q, res) => refuse(res, 402, NO_MONEY)), b = await fakeModel((q, res) => refuse(res, 402, NO_MONEY)), c = await fakeModel((q, res) => c.sse(res, 'from another wallet'));
  const B = addModel(s.t.DB, { name: 'DeepSeek B', base_url: b.url, key_name: 'K2', cost_in: 1, cost_out: 1 }), A = addModel(s.t.DB, { name: 'DeepSeek A', base_url: a.url, key_name: 'K1', cost_in: 3, cost_out: 3, fallback_id: B.id }), C = addModel(s.t.DB, { name: 'DeepSeek C', base_url: c.url, key_name: 'K3', cost_in: 2, cost_out: 2 });
  s.plan([A, B, C]);
  const r1 = await s.ask({ stream }); assert.equal(r1.status, 200); assert.match(r1.text, /from another wallet/); assert.ok(r1.ms < 1000, r1.ms + ' ms');
  assert.deepEqual([a.hits.length, b.hits.length, c.hits.length], [1, 0, 1], 'the fallback on the same money is not tried');
  const r2 = await s.ask({ stream }); assert.match(r2.text, /from another wallet/); assert.ok(r2.ms < 1000, r2.ms + ' ms');
  assert.deepEqual([a.hits.length, b.hits.length, c.hits.length], [1, 0, 2], 'the second request goes straight to the healthy wallet');
  a.close(); b.close(); c.close();
});

for (const stream of [false, true]) test(`every wallet is empty: a clear answer within a second, nothing charged, the wallet slot is free, and it works again as soon as the provider answers (stream: ${stream})`, async () => {
  const s = await shop({ wallet: 100 }); let empty = true;
  const a = await fakeModel((q, res) => (empty ? refuse(res, 402, NO_MONEY) : a.sse(res, 'back again')));
  const B = addModel(s.t.DB, { name: 'DeepSeek B', base_url: a.url, key_name: 'K2', cost_in: 1, cost_out: 1 }); addModel(s.t.DB, { name: 'DeepSeek A', base_url: a.url, key_name: 'K1', cost_in: 3, cost_out: 3, fallback_id: B.id });
  for (let i = 1; i <= 2; i++) {
    const r = await s.ask({ stream }), log = s.all('SELECT * FROM api_log ORDER BY id DESC LIMIT 1')[0]; assert.ok(r.ms < 1000, r.ms + ' ms'); assert.equal(a.hits.length, i, 'one try, no walk through the other models');
    if (stream) { assert.equal(r.status, 200); assert.match(r.text, /paused for a short time[\s\S]*not charged[\s\S]*"message_th":"โมเดลนี้หยุดพักชั่วคราว[\s\S]*\[DONE\]/); } else { assert.equal(r.status, 503); assert.match(r.d.error.message, /problem on our side/); assert.doesNotMatch(r.d.error.message, /another model/, 'every model is on the empty wallet: do not send the customer to another one'); assert.equal(r.h.get('retry-after'), '120'); assert.equal(r.h.get('x-should-retry'), 'false'); }
    assert.equal(log.status, 503); assert.match(log.err, /paused for a short time/);
    assert.equal(s.all('SELECT balance b FROM users WHERE id=?', s.u.id)[0].b, 100); assert.equal(s.all('SELECT COUNT(*) n FROM usage')[0].n, 0); assert.equal(s.all("SELECT COUNT(*) n FROM rate WHERE key LIKE 'walletlock:%' AND reset>?", Date.now())[0].n, 0);
  }
  for (const path of ['/v1/messages', '/v1/responses']) { const r = await s.ask({ stream, max_tokens: 50, input: 'hi' }, path); assert.match(r.text, /paused for a short time/, path); }
  empty = false; const ok = await s.ask({ stream }); assert.equal(ok.status, 200); assert.match(ok.text, /back again/); a.close();
});

test('Codex stream: a failed answer ends with response.failed, says why and how long to wait; a bad request is not tried again', async () => {
  // เคสจริง: เครดิตหมดกลางงานยาว · Codex ไม่อ่าน event "error" จึงขึ้นแค่ "stream closed before response.completed" แล้วใช้การลองใหม่ครบ 5 ครั้งใน 7 วินาที
  const s = await shop({ wallet: 100 }); let mode = 'empty';
  const a = await fakeModel((q, res) => {
    if (mode === 'empty') return refuse(res, 402, NO_MONEY);
    if (mode === 'bad') return refuse(res, 400, '{"error":{"message":"image could not be decoded"}}');
    res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: {"choices":[{"index":0,"delta":{"content":"half an answer"}}]}\n\n'); setTimeout(() => res.destroy(), 30);
  });
  addModel(s.t.DB, { name: 'DeepSeek A', base_url: a.url, key_name: 'K1', cost_in: 3, cost_out: 3 });
  const events = async () => { const r = await s.ask({ stream: true, input: 'hi' }, '/v1/responses'); assert.equal(r.status, 200); return r.text.split('\n\n').map(x => /^data: (.*)$/m.exec(x)?.[1]).filter(Boolean).map(x => JSON.parse(x)); };
  const last = async () => { const e = await events(), f = e.at(-1), err = e.at(-2); assert.equal(f.type, 'response.failed'); assert.equal(f.response.status, 'failed'); assert.equal(f.response.object, 'response'); assert.equal(e[0].response.id, f.response.id); assert.deepEqual([err.type, err.code, err.message], ['error', f.response.error.code, f.response.error.message], 'other programs read the error event'); assert.ok(!e.some(x => x.type === 'response.completed')); assert.deepEqual(e.map(x => x.sequence_number), e.map((_, i) => i)); return f.response.error; };
  let f = await last(); assert.equal(f.code, 'rate_limit_exceeded'); assert.match(f.message, /paused for a short time.*not charged\. Please try again in 30s/); assert.doesNotMatch(f.message, /few minutes/);
  mode = 'cut'; s.t.DB.raw.prepare('DELETE FROM events').run(); await new Promise(r => setTimeout(r, 5)); f = await last(); assert.equal(f.code, 'rate_limit_exceeded'); assert.equal(f.message, 'The model could not answer right now. Please try again in 10s.');
  mode = 'bad'; f = await last(); assert.deepEqual(f, { code: 'invalid_prompt', message: 'image could not be decoded' });
  const c = await s.ask({ stream: true }); assert.match(c.text, /image could not be decoded/); assert.doesNotMatch(c.text, /retry_after/); mode = 'cut'; assert.match((await s.ask({ stream: true })).text, /"retry_after":10/); a.close();
});

test('money held by other running requests: wait and ask the same model once more, nobody is alerted, the wallet is not blocked', async () => {
  for (const stream of [false, true]) {
    const s = await shop(); let n = 0; const a = await fakeModel((q, res) => (++n === 1 ? refuse(res, 402, HELD) : a.sse(res, 'after a short wait'))), b = await fakeModel((q, res) => b.sse(res, 'from the fallback'));
    const B = addModel(s.t.DB, { name: 'DeepSeek B', base_url: b.url, key_name: 'K2', cost_in: 1, cost_out: 1 }), A = addModel(s.t.DB, { name: 'DeepSeek A', base_url: a.url, key_name: 'K1', cost_in: 3, cost_out: 3, fallback_id: B.id }); s.plan([A, B]);
    const r = await s.ask({ stream }); assert.match(r.text, /after a short wait/); assert.ok(r.ms >= 2900 && r.ms < 5000, r.ms + ' ms'); assert.equal(b.hits.length, 0);
    assert.deepEqual([s.notes('error').length, s.notes('notify').length, s.notes('heal').length], [0, 0, 1]); assert.match(s.notes('heal')[0], /"why":"held"/); a.close(); b.close();
  }
});

test('a busy channel (429): one wait, then the same model on a cheaper channel; without such a channel it waits as before', async () => {
  let hits = 0; const post = async () => { hits++; return new Response('{}', { status: 429 }); };
  await busyRetry(post, [1, 1, 1], true); assert.equal(hits, 2); hits = 0; await busyRetry(post, [1, 1, 1]); assert.equal(hits, 4);
  hits = 0; await busyRetry(async () => { hits++; return new Response('{}', { status: hits < 4 ? 500 : 200 }); }, [1, 1, 1], true); assert.equal(hits, 4, 'other errors keep all their tries');
  const gate = async () => { hits++; return new Response('{"type":"error","error":{"type":"service_unavailable","message":"The gateway received an invalid response from its backend. Please try again shortly.","code":"bad_gateway"}}', { status: 503 }); }; // ตัวกลางต่อเครื่องหลังบ้านไม่ได้: มีตัวสำรอง = ลองซ้ำครั้งเดียว (เดิมลูกค้ารอราว 14 วินาทีก่อนสลับ)
  hits = 0; await busyRetry(gate, [1, 1, 1], false, true); assert.equal(hits, 2); hits = 0; await busyRetry(gate, [1, 1, 1]); assert.equal(hits, 4, 'nothing to move to: keep trying');
  const s = await shop(), a = await fakeModel((q, res) => refuse(res, 429, '{"error":{"message":"Service capacity was reached"}}')), b = await fakeModel((q, res) => b.sse(res, 'same model, other channel'));
  const B = addModel(s.t.DB, { name: 'DeepSeek B', api_model: 'ds', base_url: b.url, key_name: 'K2', cost_in: 1, cost_out: 1 }), A = addModel(s.t.DB, { name: 'DeepSeek A', api_model: 'ds', base_url: a.url, key_name: 'K1', cost_in: 3, cost_out: 3, fallback_id: B.id }); s.plan([A, B]);
  const r = await s.ask(); assert.match(r.text, /same model, other channel/); assert.equal(a.hits.length, 2); assert.ok(r.ms < 3000, r.ms + ' ms'); a.close(); b.close();
});

test('the breaker counts a model the provider took away, not requests that only had to wait for money', async () => {
  const s = await shop(), A = await import('../src/ai.js'), m = addModel(s.t.DB, { name: 'Gone', base_url: 'http://x' }), h = addModel(s.t.DB, { name: 'Held', base_url: 'http://y' }), c = addModel(s.t.DB, { name: 'Client', base_url: 'http://z' }), w = addModel(s.t.DB, { name: 'Works For Others', base_url: 'http://z' });
  const ev = (id, d) => s.t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('error',?,?,?)").run(id, d, Date.now());
  for (const id of [m.id, m.id, w.id, w.id, w.id]) ev(id, 'api: [m1 u1 a0 tc0 t0 0k] upstream 400: {"error":{"message":"Requested resource or model is not available"}}'); s.t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,10,5,0,0,0.01,?,'api')").run(s.u.id, w.id, Date.now() - 60e3); for (let i = 0; i < 4; i++) { ev(h.id, 'api: upstream 402: ' + HELD); ev(c.id, 'api: upstream 400: {"error":{"message":"bad image"}}'); }
  assert.equal(await A.modelDown(s.t.env, m.id), true); assert.equal(await A.modelDown(s.t.env, h.id), false); assert.equal(await A.modelDown(s.t.env, c.id), false); assert.equal(await A.modelDown(s.t.env, w.id), false, 'it still answers other customers: the request asked for something missing, the model is not gone');
});

test('a model that has answered nobody for a while rests longer after each failed retry; a short fault is over after five minutes; one success ends it', async () => {
  const s = await shop(), A = await import('../src/ai.js'), min = 60e3, now = Date.now(), M = n => addModel(s.t.DB, { name: n, base_url: 'http://x' }), [dead, back, two, old, pic, blip, again, due, bad] = ['Long Dead', 'Came Back', 'Two Errors', 'Old Errors', 'Pictures', 'Three Seconds', 'Failed Again', 'Retry Due', 'Bad Requests'].map(M);
  const ev = (m, ago) => s.t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('error',?,'api: The upstream service could not complete this stream.',?)").run(m.id, now - ago * min), ok = (m, ago, out, cost) => s.t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,10,?,0,0,?,?,'api')").run(s.u.id, m.id, out, cost, now - ago * min);
  for (const a of [40, 39, 38]) { ev(back, a); ev(pic, a); ev(old, a + 40); } for (const a of [40, 39.98, 39.95, 34, 23]) ev(dead, a); for (const a of [6, 5.97, 5.95]) { ev(blip, a); ev(bad, a); } for (const a of [14, 13.98, 13.95, 8.5]) ev(again, a); for (const a of [21, 20.98, 20.95, 15.5]) ev(due, a);
  s.t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('error',?,'api: upstream 400: {\"error\":{\"message\":\"bad image\"}}',?)").run(bad.id, now - 50 * min); ev(two, 20); ev(two, 19); ok(dead, 50, 5, .01); ok(back, 10, 5, .01); ok(pic, 10, 0, .5);
  assert.deepEqual(await Promise.all([dead, back, two, old, pic].map(m => A.modelDown(s.t.env, m.id))), [true, false, false, false, false]);
  assert.deepEqual(await Promise.all([blip, again, due, bad].map(m => A.modelDown(s.t.env, m.id))), [false, true, false, false], 'a fault of three seconds is tried again after five minutes; a failed retry waits twice as long as the outage so far; a customer request that was wrong long ago does not make the outage look longer');
});

test('one alert per empty wallet, one per model for a bad key, none for an ordinary error', async () => {
  const s = await shop(), { event } = await import('../src/billing.js'), ids = ['A', 'B', 'C'].map(n => addModel(s.t.DB, { name: 'M ' + n, base_url: 'http://x', key_name: 'K1' }).id);
  for (const id of ids) await event(s.t.env, 'error', id, 'api: upstream 402: ' + NO_MONEY);
  assert.equal(s.notes('notify').length, 1); assert.match(s.notes('notify')[0], /เครดิต x หมด.*โมเดล 3 ตัว/);
  await event(s.t.env, 'error', ids[0], 'api: upstream 502: bad gateway'); await event(s.t.env, 'error', ids[0], 'api: upstream 402: ' + HELD); assert.equal(s.notes('notify').length, 1);
  await event(s.t.env, 'error', ids[1], 'missing key K1'); await event(s.t.env, 'error', ids[1], 'missing key K1'); assert.equal(s.notes('notify').length, 2); assert.match(s.notes('notify')[1], /M B \(#\d+\) ตอบไม่ได้/);
});

const withFetch = async (fn, body) => { const real = globalThis.fetch; globalThis.fetch = async (url, o) => (await fn(String(url), o)) ?? real(url, o); try { return await body(); } finally { globalThis.fetch = real; } };

test('the real balance is read every 5 minutes: no account name or email is kept, one alert at 24 h, one at 3 h, one when empty, and again after a top-up', async () => {
  const s = await shop({ env: { K1: 'msk-one', K2: 'msk-two', K3: 'msk-other', K4: 'plain' } }), U = await import('../src/supply.js'), { fundAccounts } = await import('../src/funds.js'), env = s.t.env;
  const mp = 'https://api.mainsup.test/v1', m1 = addModel(s.t.DB, { name: 'One', base_url: mp, key_name: 'K1' }), m2 = addModel(s.t.DB, { name: 'Two', base_url: mp, key_name: 'K2' }); addModel(s.t.DB, { name: 'Three', base_url: mp, key_name: 'K3' }); addModel(s.t.DB, { name: 'Four', base_url: 'https://other.test/v1', key_name: 'K4' });
  s.t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,10,5,0,0,60,?,'api')").run(s.u.id, m1.id, Date.now() - HOUR); // ฿60 ใน 6 ชม. = ฿10/ชม. = 30 เครดิต/ชม.
  const acct = { a: 3000, b: 5000 }, asked = []; let capped = false, down = false;
  const me = (url, o) => { if (!url.startsWith('https://api.mainsup.test/v1/me')) return null; if (down) return new Response('no', { status: 503 }); const k = o.headers.authorization.slice(7), w = k === 'msk-other' ? 'b' : 'a'; asked.push(k); return Response.json({ user: { email: `owner-${w}@shop.example`, display_name: 'Somchai Shop' }, credit_usd: acct[w] - 1, daily_free_credit: { enabled: true, remaining_usd: 1 }, key: { active: true, limit_usd: 10, limit_used_usd: capped && k === 'msk-two' ? 10 : 1 } }); };
  const poll = (at = 0) => withFetch(me, () => U.pollWallets(env, Date.now() + at)), alerts = () => s.notes('notify');
  await poll(); assert.deepEqual(asked.sort(), ['msk-one', 'msk-other', 'msk-two'], 'only keys that work there are asked');
  const raw = s.all("SELECT value v FROM settings WHERE key='key_wallets'")[0].v, st = JSON.parse(raw); assert.doesNotMatch(raw, /shop\.example|Somchai|msk-/); assert.equal(Object.keys(st.w).length, 2); const id = Object.keys(st.w).find(k => st.w[k].keys.includes('K1')); assert.deepEqual(st.w[id].keys, ['K1', 'K2']); assert.equal(st.w[id].credits, 3000); assert.equal(st.w[id].hours, 100); assert.equal(alerts().length, 0);
  acct.a = 600; await poll(); await poll(); assert.equal(alerts().length, 1, '20 h left'); assert.match(alerts()[0], /เหลือใช้ได้อีกราว 20 ชั่วโมง.*600 เครดิต.*฿200/); assert.ok(alerts()[0].replace(/^[^·]*· /, '').length < 280, 'fits in one phone notification');
  const accts = await fundAccounts(env); assert.equal(accts.length, 2); assert.equal(accts[0].left, 600); assert.ok(accts[0].real_at); assert.equal(accts[0].at, null); assert.equal(Math.round(accts[0].days * 24), 20);
  acct.a = 60; await poll(); await poll(); assert.equal(alerts().length, 2, '2 h left'); assert.match(alerts()[1], /^[^·]*· 🔴.*2\.0 ชั่วโมง/);
  acct.a = 0; await poll(); await poll(); assert.equal(alerts().length, 3); assert.match(alerts()[2], /เครดิต mainsup หมด/); const bk = await U.brokeKeys(env); assert.deepEqual([...bk].sort(), ['K1', 'K2'], 'the empty wallet is skipped before any customer hits it, the other account is not');
  down = true; await poll(); assert.ok(JSON.parse(s.all("SELECT value v FROM settings WHERE key='key_wallets'")[0].v).w[id], 'an unreadable balance keeps the last known state'); down = false;
  acct.a = 3000; await poll(); assert.equal((await U.brokeKeys(env)).size, 0, 'topped up: usable at the next reading'); acct.a = 600; await poll(); assert.equal(alerts().length, 4, 'a new round of alerts after a top-up');
  acct.a = 3000; capped = true; await poll(); await poll(); assert.deepEqual([...await U.brokeKeys(env)], ['K2'], 'a key at its own cap blocks only itself'); assert.equal(alerts().length, 5); assert.match(alerts()[4], /คีย์ K2 ใช้ครบเพดาน/); assert.ok(m2.id);
});

test('the provider holds part of the balance back: learned from its refusal, used for the hours left, the alerts and the admin page, forgotten when it stops being true', async () => {
  // บัญชีโชว์ 150.42 เครดิต แต่ทุกคำขอถูกปฏิเสธว่าใช้ได้แค่ 0.42 เพราะผู้ให้บริการกันไว้ 150
  const s = await shop({ env: { K1: 'msk-one' } }), U = await import('../src/supply.js'), { fundAccounts } = await import('../src/funds.js'), { event } = await import('../src/billing.js'), env = s.t.env;
  const m = addModel(s.t.DB, { name: 'One', base_url: 'https://api.mainsup.test/v1', key_name: 'K1' }); s.t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,10,5,0,0,60,?,'api')").run(s.u.id, m.id, Date.now() - HOUR); // 30 เครดิต/ชม.
  let credits = 3300; const me = url => (url.startsWith('https://api.mainsup.test/v1/me') ? Response.json({ user: { id: 7 }, credit_usd: credits }) : null), poll = () => withFetch(me, () => U.pollWallets(env)), alerts = () => s.notes('notify');
  const no = free => event(env, 'error', m.id, `api: upstream 402: {"type":"error","error":{"type":"insufficient_credit","message":"Insufficient credit (need ~$2.5000 for this request, ~$${free} available). The prompt is about 50,000 tokens"}}`);
  const wallet = () => Object.values(JSON.parse(s.all("SELECT value v FROM settings WHERE key='key_wallets'")[0].v).w)[0], look = async () => { await poll(); await poll(); return alerts().length; };
  assert.equal(await look(), 0); credits = 150.42; assert.equal(await look(), 1); assert.match(alerts()[0], /ราว 5\.0 ชั่วโมง \(150 เครดิต ≈/, 'nothing is known yet');
  await no('0.0001'); assert.equal(wallet().floor, 150.42); await no('0.4200'); assert.equal(wallet().floor, 150, 'the lowest value seen: running requests hold money too'); await no('0.0500'); assert.equal(wallet().floor, 150);
  assert.equal(alerts().length, 2); assert.match(alerts()[1], /หมดหรือไม่พอแล้ว[^]*บัญชีโชว์ 150 เครดิต แต่ใช้ได้แค่ 0 \(ผู้ให้บริการกันไว้ 150\)/); assert.equal(await look(), 2, 'already told');
  const [a] = await fundAccounts(env); assert.equal(+a.left.toFixed(2), .42); assert.equal(a.held, 150); assert.ok(a.days < .01);
  credits = 750; assert.equal(await look(), 2); credits = 240; assert.equal(await look(), 3); assert.match(alerts()[2], /ราว 3\.0 ชั่วโมง \(90 เครดิต ไม่นับ 150 ที่ผู้ให้บริการกันไว้ ≈ ฿30/); assert.ok(alerts()[2].replace(/^[^·]*· /, '').length < 280, 'fits in one phone notification');
  s.t.DB.raw.prepare("DELETE FROM events WHERE kind='error'").run(); credits = 150.02; await look(); assert.deepEqual([...await U.brokeKeys(env)], ['K1'], 'only the part that cannot be used is left');
  credits = 100; await look(); assert.equal(wallet().floor, undefined, 'it went below: nothing is held back any more'); assert.equal((await U.brokeKeys(env)).size, 0); assert.match(alerts().at(-1), /ราว 3\.3 ชั่วโมง \(100 เครดิต ≈/);
  const plain = await shop({ env: { K1: 'msk-one' } }); addModel(plain.t.DB, { name: 'One', base_url: 'https://api.mainsup.test/v1', key_name: 'K1' }); credits = 0.4; await withFetch(me, () => U.pollWallets(plain.t.env)); await event(plain.t.env, 'error', 1, 'api: upstream 402: Insufficient credit (need ~$1 for this request, ~$0.4 available)');
  assert.ok(!Object.values(JSON.parse(plain.all("SELECT value v FROM settings WHERE key='key_wallets'")[0].v).w)[0].floor, 'an account that is really empty has nothing held back');
});

test('the provider says the balance is 0 while its account page still shows money: believed at once, forgotten when a request gets through', async tt => {
  // บัญชีโชว์มากกว่าส่วนที่เคยกันไว้ แต่ทุกคำขอได้ "balance is $0" แต่หน้าสถานะขึ้นว่าทุกโมเดลปกติทันทีที่ไม่มีข้อผิดพลาดใหม่ 2 นาที
  const s = await shop({ env: { K1: 'msk-one' } }), U = await import('../src/supply.js'), { event } = await import('../src/billing.js'), env = s.t.env, mp = 'https://api.mainsup.test/v1'; s.t.DB.raw.prepare('DELETE FROM models').run(); const m = addModel(s.t.DB, { name: 'One', base_url: mp, key_name: 'K1' });
  let credits = 150.08; tt.mock.timers.enable({ apis: ['Date'], now: Date.now() }); const poll = () => withFetch(url => (url.startsWith(mp + '/me') ? Response.json({ user: { id: 7 }, credit_usd: credits }) : null), () => U.pollWallets(env)), wallet = () => Object.values(JSON.parse(s.all("SELECT value v FROM settings WHERE key='key_wallets'")[0].v).w)[0], state = async () => (tt.mock.timers.tick(16e3), (await U.dryModels(env)).get(m.id) || 'ok'); // เซิร์ฟเวอร์จำสถานะเงินไว้ 15 วินาที
  const no = text => event(env, 'error', m.id, `upstream 402: {"type":"error","error":{"type":"insufficient_credit","message":"${text}"}}`), ok = () => s.t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,10,5,0,0,.01,?,'api')").run(s.u.id, m.id, Date.now());
  await poll(); await no('Insufficient credit (need ~$2.5 for this request, ~$0.0800 available)'); assert.equal(wallet().floor, 150); credits = 175.5; tt.mock.timers.tick(300e3); await poll(); assert.equal(await state(), 'ok', 'only the account page to go by');
  await no('Your credit balance is $0. Please top up.'); assert.deepEqual([wallet().floor, wallet().dry.was], [175.5, 150]); await no('Your credit balance is $0. Please top up.'); assert.equal(wallet().dry.was, 150, 'a second refusal keeps what was known before');
  tt.mock.timers.tick(300e3); await poll(); assert.equal(await state(), 'paused', 'no new errors for five minutes changes nothing'); assert.deepEqual([...await U.brokeKeys(env)], ['K1']);
  credits = 275.5; await poll(); assert.equal(await state(), 'ok', 'a top-up counts from what was shown'); credits = 175.5; await poll(); assert.equal(await state(), 'paused'); assert.equal((await s.t.json('/api/status')).data.models[0].state, 'down');
  ok(); tt.mock.timers.tick(60e3); await poll(); assert.equal(wallet().floor, 150); assert.equal(wallet().dry, undefined); assert.equal(await state(), 'ok', 'a request got through: the account page was right');
  await no('Your credit balance is $0.50. Please top up.'); assert.equal(wallet().floor, 150, 'not zero');
});

test('the status page tells the truth when the money runs out: some requests only while a crumb is left, paused when nothing is, normal again right after a top-up', async tt => {
  // เคสจริง: ยอดเหลือเศษ 0.13 เครดิต งานใหญ่ถูกปฏิเสธทุกคำขอ ไม่มีใครลองต่อจึงไม่มีข้อผิดพลาดใหม่ ท้ายเว็บขึ้นว่า "ทุกโมเดลทำงานปกติ" · แต่โมเดลเล็กยังตอบข้อความสั้นได้ จึงบอกว่าหยุดทั้งหมดไม่ได้เหมือนกัน
  const s = await shop({ env: { K1: 'msk-one', K2: 'b', K3: undefined } }), U = await import('../src/supply.js'), env = s.t.env, mp = 'https://api.mainsup.test/v1';
  s.t.DB.raw.prepare('DELETE FROM models').run(); const one = addModel(s.t.DB, { name: 'DeepSeek One', base_url: mp, key_name: 'K1' }), pic = addModel(s.t.DB, { name: 'Picture', provider: 'image', base_url: mp, key_name: 'K1' }), own = addModel(s.t.DB, { name: 'Picture Two', provider: 'image', base_url: 'https://two.test/v1', key_name: 'K2' }), spare = addModel(s.t.DB, { name: 'Spare', base_url: 'https://three.test/v1', key_name: 'K3' });
  s.t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,10,5,0,0,60,?,'api')").run(s.u.id, one.id, Date.now() - HOUR);
  let credits = 3000; const poll = () => withFetch(url => (url.startsWith(mp + '/me') ? Response.json({ user: { id: 7 }, credit_usd: credits }) : null), () => U.pollWallets(env));
  tt.mock.timers.enable({ apis: ['Date'], now: Date.now() }); // เซิร์ฟเวอร์จำสถานะเงินไว้ 15 วินาที: เดินเวลาก่อนดูทุกครั้ง
  const page = async () => Object.fromEntries((tt.mock.timers.tick(16e3), await s.t.json('/api/status')).data.models.map(m => [m.name, m])), mine = async () => (await s.t.json('/api/usage/summary?range=7', { cookie: s.u.cookie })).data.quotas.status.find(x => x.name === 'DeepSeek').state;
  await poll(); let p = await page(); assert.deepEqual(Object.values(p).map(m => [m.name, m.state, !!m.paused]), [['DeepSeek One', 'ok', false], ['Picture', 'ok', false], ['Picture Two', 'ok', false]]); assert.equal(await mine(), 'ok');
  const see = n => [p[n].state, p[n].down, p[n].part, p[n].paused, p[n].routed];
  credits = .13; await poll(); assert.equal((await U.brokeKeys(env)).size, 0, 'requests still try: a top-up works at once'); assert.equal(s.notes('error').length, 0);
  p = await page(); for (const n of ['DeepSeek One', 'Picture']) assert.deepEqual(see(n), ['degraded', true, true, false, false], n + ': small requests still pass'); assert.equal(p['Picture Two'].state, 'ok', 'paid from other money'); assert.equal(await mine(), 'some', 'the account page says so too');
  credits = .04; await poll(); p = await page(); for (const n of ['DeepSeek One', 'Picture']) assert.deepEqual(see(n), ['down', true, false, true, false], n + ': nothing passes'); assert.equal(await mine(), 'down'); assert.equal(p['DeepSeek One'].uptime, 100, 'the 30-day number is not touched');
  env.K3 = 'c'; assert.deepEqual([...await U.dryModels(env)], [[one.id, 'backup'], [pic.id, 'paused']], 'another wallet can answer texts, not draw pictures'); env.K3 = undefined;
  credits = 3000; await poll(); p = await page(); assert.ok(Object.values(p).every(m => m.state === 'ok' && !m.paused), 'the slow part is cached for 5 minutes, this is not'); assert.equal((await U.dryModels(env)).size, 0); assert.ok(own.id && spare.id);
  U.noteBroke(env, 'K1', true); assert.deepEqual([...await U.dryModels(env)], [[one.id, 'paused'], [pic.id, 'paused']], 'a key at its own cap passes nothing, however much money is left'); tt.mock.timers.tick(150e3);
  credits = .13; await poll(); assert.equal((await U.dryModels(env, Date.now() + 16 * 60e3)).size, 0, 'a balance read long ago says nothing'); s.t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('api2_guard','0')").run(); tt.mock.timers.tick(16e3); assert.equal((await U.dryModels(env)).size, 0, 'switched off');
});

for (const crumb of [false, true]) test(`chat with ${crumb ? 'only a crumb of money left: says what still works' : 'no money left at any provider: says the AI is paused and does not send people to other models that are paused too'}; costs nothing`, async () => {
  const w = { at: Date.now(), w: { 'w:1': { keys: ['K1', 'K2'], credits: 300.13, floor: crumb ? 300 : 300.1, at: Date.now(), told: 0 } }, lim: {} };
  const s = await shop({ wallet: 50, settings: { key_wallets: w } }), a = await fakeModel((q, res) => refuse(res, 402, crumb ? NO_MONEY.replace(/Your credit.*?up/, 'Insufficient credit (need ~$2.5000 for this request, ~$0.1300 available)') : NO_MONEY)), A = addModel(s.t.DB, { name: 'DeepSeek A', base_url: a.url, key_name: 'K1' }), B = addModel(s.t.DB, { name: 'DeepSeek B', base_url: a.url, key_name: 'K2' });
  s.t.DB.raw.prepare('DELETE FROM models WHERE id NOT IN (?,?)').run(A.id, B.id); s.plan([A, B]);
  const text = (await readSSE(await s.t.call('/api/chat', { method: 'POST', cookie: s.u.cookie, body: { model_id: A.id, text: 'hi' } }))).find(e => e.error)?.error || '';
  assert.match(text, crumb ? /^DeepSeek A ตอบคำขอนี้ไม่ได้ชั่วคราว เป็นปัญหาฝั่งเรา ไม่คิดเงินและไม่เสียลิมิต · ลองข้อความสั้นลง/ : /^AI หยุดพักชั่วคราว เป็นปัญหาฝั่งเรา ไม่คิดเงินและไม่เสียลิมิต · ลองใหม่/);
  const offers = /โมเดล|model|ขัดข้อง|เพดาน|ตอบไม่ได้|timeout|ช้ากว่าปกติ/i; assert.ok(readFileSync(new URL('../public/chat.js', import.meta.url), 'utf8').includes(offers.source + '/i.test(msg)'), 'the page still decides with these words');
  assert.equal(offers.test(text), crumb, 'the "switch to Auto" button: only while a small model may still answer');
  assert.equal(s.all('SELECT balance FROM users WHERE id=?', s.u.id)[0].balance, 50); assert.equal(s.all('SELECT COALESCE(SUM(units),0) AS n FROM usage WHERE user_id=?', s.u.id)[0].n, 0);
  a.close();
});

test('AI down for most customers: one alert in two hours; out-of-credit errors and bad requests do not count', async () => {
  const s = await shop(), U = await import('../src/supply.js'), m = addModel(s.t.DB, { name: 'M', base_url: 'http://x' }), now = Date.now();
  const ev = (d, n) => { for (let i = 0; i < n; i++) s.t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('error',?,?,?)").run(m.id, d, now - 60e3); }, ok = n => { for (let i = 0; i < n; i++) s.t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,10,5,0,0,0.01,?,'api')").run(s.u.id, m.id, now - 60e3); };
  ev('api: upstream 402: ' + NO_MONEY, 20); ev('api: upstream 400: {"error":{"message":"bad"}}', 20); ev('api: upstream 503: x', 9); ok(4); assert.equal(await U.outageCheck(s.t.env, now), false);
  ev('api: upstream 503: x', 1); assert.equal(await U.outageCheck(s.t.env, now), true); assert.match(s.notes('notify')[0], /ล้ม 10 ครั้ง สำเร็จ 4 ครั้ง/); assert.equal(await U.outageCheck(s.t.env, now), false);
  s.t.DB.raw.exec('DELETE FROM rate'); ok(6); assert.equal(await U.outageCheck(s.t.env, now), false, 'as many answers as errors: customers are being served');
});

test('things that can wait are kept for the 8 o’clock message and listed in the admin page', async () => {
  const s = await shop({ env: { RESEND_KEY: 'r' } }), adm = await s.t.user({ role: 'admin' }), mails = [], m = addModel(s.t.DB, { name: 'Often Broken', base_url: 'http://x' });
  const eight = Math.floor((Date.now() + 7 * HOUR) / 864e5) * 864e5 - 7 * HOUR + 8 * HOUR + 5 * 60e3, realNow = Date.now; Date.now = () => eight;
  try {
    const { notifyLater } = await import('../src/supply.js'), { cron } = await import('../src/jobs.js');
    await notifyLater(s.t.env, '📉 ขาดทุน: someone@customer.dev ต้นทุน'); await notifyLater(s.t.env, '📉 ขาดทุน: someone@customer.dev ต้นทุน'); s.t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('error',?,'upstream 503: x',?)").run(m.id, eight - HOUR);
    for (const ago of [1, 2, 30]) s.t.DB.raw.prepare("INSERT INTO events (kind,detail,created_at) VALUES ('crash','/s · Error: x',?)").run(eight - ago * HOUR); // ครั้งที่สามเกิน 24 ชม. แล้ว
    assert.equal(s.notes('notify').length, 0, 'nothing is sent at once');
    await withFetch((url, o) => (url.includes('api.resend.com') ? (mails.push(JSON.parse(o.body)), new Response('{}')) : null), async () => { await cron(s.t.env); await cron(s.t.env); });
    const day = mails.filter(x => /สรุปเมื่อวาน/.test(x.html)); assert.equal(day.length, 1); assert.match(day[0].html, /เรื่องไม่ด่วน 3 เรื่อง[\s\S]*เซิร์ฟเวอร์สะดุด 2 ครั้ง[\s\S]*Often Broken 1 ครั้ง[\s\S]*ขาดทุน: someone/); assert.doesNotMatch(day[0].html, /customer\.dev/);
    s.t.DB.raw.prepare('UPDATE sessions SET expires=?, admin_ok=?').run(eight + 864e5, eight + 864e5);
    const list = (await s.t.json('/api/admin/alerts', { cookie: adm.cookie })).data; assert.equal(list.find(x => x.kind === 'later').n, 2); assert.ok(list.some(x => x.kind === 'notify')); assert.equal((await s.t.json('/api/admin/alerts', { cookie: s.u.cookie })).status, 403);
  } finally { Date.now = realNow; }
});

test('switched off (api2_guard = 0): the old behaviour, model by model', async () => {
  const s = await shop({ settings: { api2_guard: '0', key_funds: { mine: { keys: ['K1', 'K2'], credits: 100, rate: 1, at: Date.now() } } } });
  const a = await fakeModel((q, res) => refuse(res, 402, NO_MONEY)), b = await fakeModel((q, res) => refuse(res, 402, HELD));
  const B = addModel(s.t.DB, { name: 'DeepSeek B', base_url: b.url, key_name: 'K2', cost_in: 1, cost_out: 1 }), A = addModel(s.t.DB, { name: 'DeepSeek A', base_url: a.url, key_name: 'K1', cost_in: 3, cost_out: 3, fallback_id: B.id }); s.plan([A, B]);
  const r = await s.ask(); assert.equal(r.status, 502); assert.match(r.d.error.message, /could not answer right now/); assert.deepEqual([a.hits.length, b.hits.length], [1, 1], 'the fallback in the same wallet is tried'); assert.ok(r.ms < 1500, 'and there is no wait for held money');
  assert.equal(s.notes('notify').length, 2, 'one alert per model'); const U = await import('../src/supply.js'); assert.equal(await U.pollWallets(s.t.env), null); await U.notifyLater(s.t.env, 'x'); assert.equal(s.notes('later').length, 0); a.close(); b.close();
});

test('search credit: read once an hour, a warning before it runs out, once per level, and again the next month', async () => {
  const s = await shop({ env: { TAVILY_KEY: 'tvly-x' } }), U = await import('../src/supply.js'); let seen = 0, reply = () => ({ key: { usage: 10, limit: null }, account: { current_plan: 'Researcher', plan_usage: 700, plan_limit: 1000, paygo_usage: 0, paygo_limit: 0 } });
  const look = () => withFetch(url => (url === 'https://api.tavily.com/usage' ? (seen++, reply() ? Response.json(reply()) : new Response('{}', { status: 432 })) : null), async () => { s.t.DB.raw.exec("DELETE FROM rate WHERE key='supply:search'"); return U.pollSearch(s.t.env); }), alerts = () => s.notes('notify');
  const plan = (used, max = 1000, key = null, pay = 0) => { reply = () => ({ key: { usage: used, limit: key }, account: { plan_usage: Math.min(used, max), plan_limit: max, paygo_usage: Math.max(0, used - max), paygo_limit: pay } }); };
  assert.deepEqual((({ left, max, by, told }) => ({ left, max, by, told }))(await look()), { left: 300, max: 1000, by: 'plan', told: 3 }); assert.equal(alerts().length, 0);
  assert.equal(await withFetch(() => { seen++; return null; }, () => U.pollSearch(s.t.env)), null); assert.equal(seen, 1, 'not asked again within the hour');
  plan(810); await look(); await look(); assert.equal(alerts().length, 1); assert.match(alerts()[0], /เหลือ 190 จาก 1,000 ของเดือนนี้/);
  plan(960); await look(); await look(); assert.equal(alerts().length, 2); assert.match(alerts()[1], /เหลือ 40 จาก 1,000/);
  plan(960, 4000); await look(); assert.equal(alerts().length, 2, 'a bigger plan: quiet again'); plan(3300, 4000); await look(); assert.equal(alerts().length, 3);
  plan(5); await look(); plan(1100, 1000, null, 500); assert.equal((await look()).left, 400, 'pay as you go counts'); plan(300, 4000, 310); assert.deepEqual((({ left, by }) => ({ left, by }))(await look()), { left: 10, by: 'key' }); assert.match(alerts().at(-1), /เพดานที่ตั้งไว้ที่คีย์/);
  const kept = s.all("SELECT value v FROM settings WHERE key='search_credit'")[0].v; reply = () => null; assert.equal(await look(), null); assert.equal(s.all("SELECT value v FROM settings WHERE key='search_credit'")[0].v, kept, 'an unreadable answer keeps the last reading');
  s.t.env.SEARCHIDX = {}; plan(5); await look(); plan(960); await look(); assert.match(alerts().at(-1), /ทางสำรอง.*การค้นยังใช้คลังของเราได้ตามปกติ/, 'with our own index an empty reserve stops nobody');
  assert.doesNotMatch(kept, /tvly/); const none = await shop(); assert.equal(await U.pollSearch(none.t.env), null);
});

test('the hours left also count the clips and pictures of the video plans, which have no row in usage', async () => {
  const s = await shop({ env: { K1: 'msk-one' } }), U = await import('../src/supply.js'), env = s.t.env, { ensureVideos } = await import('../src/video.js'), { ensureStudio } = await import('../src/studio.js'); await ensureVideos(env); await ensureStudio(env);
  addModel(s.t.DB, { name: 'One', base_url: 'https://api.mainsup.test/v1', key_name: 'K1' }); const put = s.t.DB.raw.prepare("INSERT INTO videos (user_id,prompt,aspect,status,charged,cost,created_at,updated_at,src) VALUES (?,'x','16:9',?,0,?,?,0,?)");
  for (const [st, cost, src] of [['done', 60, 'plan'], ['failed', 500, 'plan'], ['done', 500, null]]) put.run(s.u.id, st, cost, Date.now() - HOUR, src); // นับเฉพาะงานที่สำเร็จของระบบแพลน: ฿60 ใน 6 ชม.
  await withFetch(url => (url.startsWith('https://api.mainsup.test/v1/me') ? Response.json({ user: { id: 7 }, credit_usd: 3000 }) : null), () => U.pollWallets(env));
  const w = Object.values(JSON.parse(s.all("SELECT value v FROM settings WHERE key='key_wallets'")[0].v).w)[0]; assert.equal(w.burn, 10); assert.equal(w.hours, 100);
});
