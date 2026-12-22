// API 2.0 เฟส 2: อ่านก่อนยิงโมเดลรอบเดียว · ลูกค้าได้คำตอบครบก่อนเราลงบัญชี · ลงบัญชีล้มต้องไม่หายและไม่คิดซ้ำ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';
import { book, runItems, sweepBills } from '../src/bill.js';

const DAY = 864e5, wait = ms => new Promise(r => setTimeout(r, ms)), one = (t, sql, ...a) => t.DB.raw.prepare(sql).get(...a), rows = (t, sql, ...a) => t.DB.raw.prepare(sql).all(...a).map(r => ({ ...r }));
const fakeR2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, v); return { key: k }; }, get: async k => m.has(k) ? { json: async () => JSON.parse(m.get(k)) } : null, delete: async k => { m.delete(k); }, list: async ({ prefix }) => ({ objects: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }) }; };
// ผู้ใช้หนึ่งคนกับโมเดลหนึ่งตัว · kind = จ่ายทางไหน
async function shop(kind = 'plan', o = {}) {
  const fm = await fakeModel((q, res, b) => (o.reply || ((q1, r1) => fm.sse(r1, 'hello there', { prompt_tokens: 1000, completion_tokens: 500 })))(q, res, b, fm)), t = await makeEnv({ K: 'k', SLIPS: fakeR2() });
  const m = addModel(t.DB, { name: kind === 'claude' ? 'Claude Test 5 Eco' : 'Chat One', base_url: fm.url, cost_in: 100, cost_out: 200 }), free = addPlan(t.DB, { name: 'Zero', price: 0, limit_4h: 1, limit_week: 1 });
  t.DB.raw.prepare('UPDATE plans SET active=0 WHERE price=0 AND id<>?').run(free.id);
  const plan = addPlan(t.DB, { name: 'Paid', price: 100, limit_4h: 50, limit_week: 100, api_limit: 1, models: [m.id], shared_pool: kind.startsWith('team') ? 1 : 0, seats: 3 });
  const u = await t.user({ balance: kind === 'wallet' || kind === 'thin' ? 50 : 0 }), mate = kind.startsWith('team') ? await t.user() : null, now = Date.now();
  if (['plan', 'free', 'claude', 'multi'].includes(kind)) t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, now + DAY, u.id);
  if (kind === 'free') t.DB.raw.prepare('UPDATE plans SET free_models=? WHERE id=?').run(JSON.stringify([m.id]), plan.id);
  if (kind === 'claude') { t.DB.raw.prepare("INSERT INTO claude_credits (user_id,amount,used,expires_at,created_at) VALUES (?,300,0,?,?)").run(u.id, now + DAY, now); t.DB.raw.prepare('UPDATE users SET week_start=?,sess_start=? WHERE id=?').run(now - 1000, now - 1000, u.id); t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,1,1,0,100,100,?)").run(u.id, m.id, now); } // ลิมิตเต็ม เหลือเครดิต Claude
  if (kind === 'desk') t.DB.raw.prepare('UPDATE users SET agent_pack_until=?,agent_pack_from=?,agent_pack_units=100 WHERE id=?').run(now + DAY, now - DAY, u.id);
  if (kind === 'multi') { // สองแพลนพร้อมกัน แพลนแรกหมดอายุก่อน
    t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('multi_plan','1')").run(); const p2 = addPlan(t.DB, { name: 'Second', price: 200, limit_4h: 80, limit_week: 160, api_limit: 1, models: [m.id] });
    for (const [i, x] of [plan.id, p2.id].entries()) t.DB.raw.prepare("INSERT INTO subscriptions (user_id,plan_id,starts_at,expires_at,status,created_at) VALUES (?,?,?,?,'active',?)").run(u.id, x, now - 1000, now + (i + 1) * DAY, now);
  }
  if (mate) { // ทีมที่ใช้งบรวม: เพื่อนใช้ไปแล้ว 20 หน่วย
    const tid = t.DB.raw.prepare("INSERT INTO teams (name,owner_id,plan_id,expires,invite_code,max_seats,shared_pool,sess_start,week_start,created_at) VALUES ('T',?,?,?,'x',3,1,?,?,?) RETURNING id").get(mate.id, plan.id, now + DAY, now - 1000, now - 1000, now).id;
    for (const [x, cap] of [[mate, null], [u, kind === 'teamcap' ? 1 : null]]) t.DB.raw.prepare('INSERT INTO team_members (team_id,user_id,role,joined_at,cap_pct) VALUES (?,?,?,?,?)').run(tid, x.id, 'member', now, cap);
    t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,1,1,0,20,20,?)").run(mate.id, m.id, now);
    if (kind === 'teamcap') t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,1,1,0,2,2,?)").run(u.id, m.id, now); // เพดานของคนนี้ = 1% ของงบ (1 หน่วย) ใช้เกินแล้ว
  }
  if (kind === 'pack' || kind === 'thin') {
    t.DB.raw.prepare("INSERT INTO token_packs (name,models,ref_model,tokens,price,created_at) VALUES ('Big',?,?,1000000,100,?)").run(String(m.id), m.id, now);
    t.DB.raw.prepare("INSERT INTO model_credits (user_id,models,amount,used,expires_at,note,created_at) VALUES (?,?,?,0,?,'แพ็ก Big',?)").run(u.id, String(m.id), kind === 'pack' ? 100 : 0.15, now + DAY, now);
  }
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, kind === 'desk' ? 'Desktop Agent' : 'k', await sha(key), key.slice(0, 14), now);
  if (o.off) t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('api2_fast','0')").run();
  await t.call('/api/me', { cookie: u.cookie }); // ตารางและคอลัมน์พร้อมก่อน แล้วค่อยนับรอบ
  const post = (extra = {}, path = '/v1/chat/completions') => t.call(path, { method: 'POST', body: { model: kind === 'claude' ? 'claude-test-5-eco' : 'chat-one', messages: [{ role: 'user', content: 'hi' }], ...extra }, headers: { authorization: 'Bearer ' + key } });
  const say = async (...a) => { const r = await post(...a), text = await r.text(); await settle(); return { status: r.status, text, h: r.headers, last: text.match(/"astra":(\{[^}]*\})/)?.[1] }; };
  const settle = async () => { while (t.ctx.pending.length) await Promise.all(t.ctx.pending.splice(0)); };
  return { t, fm, m, u, mate, plan, key, kind, post, say, settle };
}
// นับรอบไป-กลับฐานข้อมูล: คำสั่งที่ส่งพร้อมกันนับเป็นรอบเดียว
function countTrips(DB, ms = 5) {
  const c = { trips: 0, open: 0 }, go = async f => { if (!c.open++) c.trips++; await wait(ms); c.open--; return f(); }, prep = DB.prepare, batch = DB.batch;
  DB.prepare = sql => { const s = prep(sql); for (const k of ['first', 'all', 'run']) { const f = s[k].bind(s); s[k] = (...a) => go(() => f(...a)); } return s; };
  DB.batch = st => go(() => batch(st)); return c;
}
const isBill = st => st.some(s => /INSERT INTO usage/.test(s.sql));

for (const [kind, most] of [['plan', 1], ['team', 1], ['wallet', 2], ['pack', 2]]) test(`${kind}: at most ${most} database trip(s) before the model is called, on a fresh Worker too`, async () => {
  let c, before; const s = await shop(kind, { reply: (q, res, b, fm) => { before ??= c?.trips; fm.sse(res, 'hello', { prompt_tokens: 10, completion_tokens: 5 }); } });
  assert.equal((await s.say()).status, 200); before = undefined; c = countTrips(s.t.DB);
  for (const path of ['/v1/chat/completions', '/v1/messages']) { before = undefined; c.trips = 0; const r = await s.say({ stream: true, max_tokens: 50 }, path); assert.equal(r.status, 200, r.text); assert.ok(before <= most, `${path}: ${before} trips`); }
  s.fm.close();
});

for (const stream of [true, false]) test(`the customer has the whole answer before the bill is written (stream: ${stream})`, async () => {
  const s = await shop('wallet'), { DB } = s.t, batch = DB.batch; let open; const gate = new Promise(r => { open = r; });
  DB.batch = async st => { if (isBill(st)) await gate; return batch(st); };
  const r = await s.post({ stream }), text = await Promise.race([r.text(), wait(3000).then(() => 'STUCK')]);
  assert.match(text, /hello there/); if (stream) assert.match(text, /\[DONE\]/); assert.equal(JSON.parse(text.match(/"astra":(\{[^}]*\})/)[1]).charge_thb > 0, true, 'the price of this request is in the answer');
  assert.equal(one(s.t, 'SELECT COUNT(*) n FROM usage').n, 0, 'nothing written yet'); assert.equal(one(s.t, "SELECT COUNT(*) n FROM rate WHERE key LIKE 'walletlock:%'").n, 1, 'the wallet slot stays taken until the money is moved');
  open(); await s.settle();
  assert.equal(one(s.t, 'SELECT COUNT(*) n FROM usage').n, 1); assert.equal(one(s.t, "SELECT COUNT(*) n FROM rate WHERE key LIKE 'walletlock:%'").n, 0); s.fm.close();
});

// เปิด/ปิดระบบใหม่ ผลในฐานข้อมูลและสิ่งที่ลูกค้าเห็นต้องเหมือนกันทุกทางจ่ายเงิน
for (const kind of ['plan', 'multi', 'team', 'teamcap', 'free', 'claude', 'desk', 'wallet', 'pack', 'thin', 'none']) test(`${kind}: fast and old path give the same answer, the same price and the same rows`, async () => {
  const run = async off => {
    const s = await shop(kind, { off }), out = [];
    for (const body of [{}, { stream: true }, { model: 'nope' }, { messages: [] }]) { const r = await s.say(body); out.push([r.status, r.h.get('x-kyber-billing'), r.last, r.status >= 400 ? r.text : null]); }
    const db = { usage: rows(s.t, 'SELECT user_id,model_id,tokens_in,tokens_out,units,cost,src,charge,flag,pack,sub_id FROM usage ORDER BY id'), tx: rows(s.t, 'SELECT user_id,amount,balance_after,kind,ref FROM wallet_tx ORDER BY id'), bal: rows(s.t, 'SELECT id,balance,sess_start>0 s,week_start>0 w FROM users ORDER BY id'),
      credit: rows(s.t, 'SELECT ROUND(used,6) used FROM model_credits'), cc: rows(s.t, 'SELECT ROUND(used,6) used FROM claude_credits'), subs: s.kind === 'multi' ? rows(s.t, 'SELECT plan_id,sess_start>0 s,week_start>0 w FROM subscriptions ORDER BY id') : [], key: rows(s.t, 'SELECT ROUND(spent,6) spent, spent_month, last_used>0 l FROM api_keys'), log: rows(s.t, 'SELECT path,model,req_model,status,tin,tout,tcr,charge,units,err,pack_tok,stream,finish FROM api_log ORDER BY id'), slots: rows(s.t, "SELECT key FROM rate WHERE key LIKE '%lock:%'") };
    s.fm.close(); return { out, db };
  };
  const [fast, old] = await Promise.all([run(false), run(true)]);
  assert.deepEqual(fast.out, old.out); assert.deepEqual(fast.db, old.db);
  if (kind === 'wallet') { assert.equal(fast.db.tx.length, 2); assert.equal(fast.db.bal[0].balance, fast.db.tx[1].balance_after); }
  if (kind === 'pack') assert.ok(fast.db.credit[0].used > 0 && fast.db.log[0].pack_tok > 0 && !fast.db.tx.length);
  if (kind === 'thin') assert.ok(fast.db.credit[0].used === 0.15 && fast.db.tx.length && fast.db.usage[0].charge > 0, 'what the pack cannot cover comes from the wallet, and the usage row shows it');
  const how = { plan: 'plan', multi: 'plan', team: 'plan', free: 'free', claude: 'credit', desk: 'pack', wallet: 'wallet', pack: 'mcredit', thin: 'mcredit' }[kind]; if (how) assert.deepEqual(fast.out[0].slice(0, 2), [200, how]);
  if (kind === 'claude') assert.deepEqual(fast.db.cc, [{ used: 0.4 }]); if (kind === 'desk') assert.ok(fast.db.usage[0].pack > 0); if (kind === 'multi') assert.equal(fast.db.usage[0].sub_id, 1);
  if (kind === 'teamcap') assert.equal(fast.out[0][0], 429); if (kind === 'none') assert.equal(fast.out[0][0], 402);
});

test('two failed writes, then success: billed once', async () => {
  const s = await shop('wallet'), { DB } = s.t, batch = DB.batch; let n = 0;
  DB.batch = async st => { if (isBill(st) && ++n <= 2) throw new Error('D1_ERROR: Network connection lost.'); return batch(st); };
  const r = await s.say(), charge = JSON.parse(r.last).charge_thb;
  assert.equal(n, 3); assert.equal(one(s.t, 'SELECT COUNT(*) n FROM usage').n, 1); assert.equal(one(s.t, 'SELECT COUNT(*) n FROM wallet_tx').n, 1); assert.equal(one(s.t, 'SELECT balance FROM users WHERE id=?', s.u.id).balance, +(50 - charge).toFixed(4)); s.fm.close();
});
test('the write went through but its reply was lost: trying again does not charge twice', async () => {
  const s = await shop('wallet'), { DB } = s.t, batch = DB.batch; let n = 0;
  DB.batch = async st => { const r = await batch(st); if (isBill(st) && ++n === 1) throw new Error('D1_ERROR: Network connection lost.'); return r; };
  const r = await s.say(), charge = JSON.parse(r.last).charge_thb;
  assert.equal(n, 1, 'the second try is refused as a duplicate'); assert.equal(one(s.t, 'SELECT COUNT(*) n FROM usage').n, 1); assert.equal(one(s.t, 'SELECT COUNT(*) n FROM wallet_tx').n, 1); assert.equal(one(s.t, 'SELECT balance FROM users WHERE id=?', s.u.id).balance, +(50 - charge).toFixed(4)); assert.equal(s.t.env.SLIPS.m.size, 0); s.fm.close();
});
test('the database stays down: the bill waits in storage and the 5-minute job books it exactly once', async () => {
  const s = await shop('wallet'), { DB, env } = s.t, batch = DB.batch, now = Date.now(), items = [['usage', { user_id: s.u.id, model_id: s.m.id, tokens_in: 1, tokens_out: 1, tokens_cache: 0, units: 0, cost: 1, created_at: now }], ['pay', -3, s.u.id], ['paid', -3, s.u.id, 'api', 'Chat One', now], ['free', 'walletlock:9']];
  DB.batch = async () => { throw new Error('D1_ERROR: overloaded'); };
  assert.equal(await book(env, 'req_a', items, { waits: [1, 1] }), false); const file = env.SLIPS.m.get('pending/req_a.json');
  assert.ok(file); assert.doesNotMatch(file, /walletlock|INSERT|UPDATE/, 'no slot release and no SQL in the file'); assert.equal(await sweepBills(env), 0); assert.equal(env.SLIPS.m.size, 1, 'still down: the file stays');
  DB.batch = batch; assert.equal(await sweepBills(env), 1); assert.equal(env.SLIPS.m.size, 0); assert.equal(one(s.t, 'SELECT balance FROM users WHERE id=?', s.u.id).balance, 47); assert.equal(one(s.t, 'SELECT balance_after b FROM wallet_tx').b, 47);
  env.SLIPS.m.set('pending/req_a.json', file); assert.equal(await sweepBills(env), 1, 'a bill that is already in the books only loses its file'); assert.equal(one(s.t, 'SELECT balance FROM users WHERE id=?', s.u.id).balance, 47);
  env.SLIPS.m.set('pending/req_b.json', JSON.stringify({ at: now - 2.5 * DAY, items: [['once', 'bill:req_b', now + DAY], ...items] })); assert.equal(await sweepBills(env), 0, 'too old to be sure it was not booked before: left for the admin'); assert.equal(one(s.t, 'SELECT balance FROM users WHERE id=?', s.u.id).balance, 47);
  await assert.rejects(async () => runItems(env, [['DROP TABLE users']])); assert.ok(one(s.t, 'SELECT COUNT(*) n FROM users').n > 0); s.fm.close();
});
test('switched off (api2_fast = 0): the answer waits for the write, as before', async () => {
  const s = await shop('plan', { off: true }), { DB } = s.t, batch = DB.batch; let open; const gate = new Promise(r => { open = r; });
  await s.say(); DB.batch = async st => { if (isBill(st)) await gate; return batch(st); };
  const r = await s.post({ stream: true }), done = r.text(); assert.equal(await Promise.race([done.then(() => 'done'), wait(300).then(() => 'waiting')]), 'waiting');
  open(); assert.match(await done, /\[DONE\]/); await s.settle(); assert.equal(one(s.t, 'SELECT COUNT(*) n FROM usage').n, 2); s.fm.close();
});
test('the first read fails: the request still works, read piece by piece', async () => {
  const s = await shop('plan'), { DB } = s.t, batch = DB.batch;
  DB.batch = async st => { if (st.length > 10 && !isBill(st)) throw new Error('D1_ERROR: overloaded'); return batch(st); };
  const r = await s.say(); assert.equal(r.status, 200); assert.equal(one(s.t, 'SELECT COUNT(*) n FROM usage').n, 1); s.fm.close();
});
test('8 wallet requests at once, the 9th is told to wait; the slots are free again afterwards', async () => {
  let go; const gate = new Promise(r => { go = r; }), s = await shop('wallet', { reply: async (q, res, b, fm) => { await gate; fm.sse(res, 'ok', { prompt_tokens: 10, completion_tokens: 5 }); } });
  const all = Array.from({ length: 9 }, () => s.post()); await wait(400); go(); const st = (await Promise.all(all)).map(r => r.status).sort(); await s.settle();
  assert.deepEqual(st, [200, 200, 200, 200, 200, 200, 200, 200, 429]); assert.equal(one(s.t, "SELECT COUNT(*) n FROM rate WHERE key LIKE 'walletlock:%'").n, 0); assert.equal(one(s.t, 'SELECT COUNT(*) n FROM wallet_tx').n, 8);
  const sum = one(s.t, 'SELECT ROUND(50+SUM(amount),4) b FROM wallet_tx').b; assert.equal(one(s.t, 'SELECT balance FROM users WHERE id=?', s.u.id).balance, sum); s.fm.close();
});
test('60 requests a minute per key, counted in the same trip', async () => {
  const s = await shop('plan'), id = one(s.t, 'SELECT id FROM api_keys').id;
  s.t.DB.raw.prepare('INSERT INTO rate (key,n,reset) VALUES (?,59,?)').run('api:' + id, Date.now() + 30e3);
  const a = await s.say(), b = await s.say(); assert.equal(a.status, 200); assert.equal(a.h.get('x-ratelimit-remaining-requests'), '0'); assert.equal(b.status, 429); assert.ok(+b.h.get('retry-after') > 0);
  s.t.DB.raw.prepare('UPDATE rate SET reset=1 WHERE key=?').run('api:' + id); assert.equal((await s.say()).h.get('x-ratelimit-remaining-requests'), '59', 'a new minute starts from one'); s.fm.close();
});
test('the body is read early only when its size is declared: no key, no waiting for a huge upload', async () => {
  const s = await shop('plan'), send = async (key, headers) => { const r = new Request('https://t.test/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json', ...headers }, body: JSON.stringify({ model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] }) }), x = await s.t.worker.default.fetch(r, s.t.env, s.t.ctx); await x.text(); await s.settle(); return [x.status, r.bodyUsed]; };
  assert.deepEqual(await send('sk-astra-wrong', {}), [401, false]); assert.deepEqual(await send('sk-astra-wrong', { 'content-length': '9000000' }), [401, false]); assert.deepEqual(await send('sk-astra-wrong', { 'content-length': '90' }), [401, true]);
  assert.deepEqual(await send(s.key, { 'content-length': '90' }), [200, true]); assert.deepEqual(await send(s.key, {}), [200, true]); s.fm.close();
});
test('every read in the batch finds its rows through the right index (a wrong one reads the whole history on each request)', async () => {
  const s = await shop('plan'), { DB } = s.t, batch = DB.batch; let reads;
  DB.batch = st => { if (st.length > 10 && !isBill(st)) reads = st.filter(x => /^\s*SELECT/i.test(x.sql)); return batch(st); };
  await s.say(); assert.ok(reads.length >= 14); let events = 0;
  for (const x of reads) { const plan = s.t.DB.raw.prepare('EXPLAIN QUERY PLAN ' + x.sql).all(...x.args).map(r => r.detail).join(' | ');
    assert.doesNotMatch(plan, /SCAN (events|usage|rate|users|u|api_keys|k|api_log|e)\b/, x.sql + ' -> ' + plan); if (/FROM events/.test(x.sql)) { events++; assert.match(plan, /events_time|SEARCH e USING INDEX events_time/); assert.doesNotMatch(plan, /events_model/); }
    if (/SUM\(units\)/.test(x.sql) && /usage/.test(plan)) assert.match(plan, /COVERING INDEX usage_win/, plan); }
  assert.equal(events, 2); s.fm.close();
});
// ---------- จังหวะที่เงินหรือโควตาเคยรั่ว (ตรวจโค้ดก่อนขึ้นเว็บจริง 22 ธ.ค. 2569) ----------
test('a slow database: the bill is on file within 2 seconds, not after every try has failed, and the file goes once it is booked', async () => {
  const s = await shop('wallet'), { DB, env } = s.t, batch = DB.batch, now = Date.now(), items = [['pay', -3, s.u.id], ['paid', -3, s.u.id, 'api', 'Chat One', now]], bal = () => one(s.t, 'SELECT balance FROM users WHERE id=?', s.u.id).balance;
  let open; const gate = new Promise(r => { open = r; }); DB.batch = async st => { await gate; return batch(st); };
  const hang = book(env, 'req_s', items, { patience: 20 }); await wait(80); assert.equal(env.SLIPS.m.size, 1, 'on file while the first try hangs');
  DB.batch = batch; assert.equal(await sweepBills(env), 1, 'the 5-minute job gets there first'); open(); assert.equal(await hang, true); assert.equal(bal(), 47, 'charged once'); assert.equal(env.SLIPS.m.size, 0);
  DB.batch = async () => { throw new Error('D1_ERROR: overloaded'); }; const again = book(env, 'req_t', items, { waits: [100] }); await wait(30); assert.equal(env.SLIPS.m.size, 1, 'on file right after the first failure');
  DB.batch = batch; assert.equal(await again, true); assert.equal(bal(), 44); assert.equal(env.SLIPS.m.size, 0, 'booked: nothing left on file'); s.fm.close();
});
test('a key with an IP list: calls from other addresses do not use up its 60 a minute', async () => {
  const s = await shop('plan'), n = () => one(s.t, "SELECT SUM(n) n FROM rate WHERE key LIKE 'api:%'").n; s.t.DB.raw.prepare('UPDATE api_keys SET ip_allow=?').run('203.0.113.7');
  const from = async ip => { const r = await s.t.call('/v1/chat/completions', { method: 'POST', body: { model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + s.key, 'cf-connecting-ip': ip } }); await r.text(); await s.settle(); return r.status; };
  assert.equal(await from('198.51.100.9'), 403); assert.equal(n(), null); assert.equal(await from('203.0.113.7'), 200); assert.equal(n(), 1, 'the owner is counted, once');
  s.t.DB.raw.prepare("UPDATE rate SET n=60 WHERE key LIKE 'api:%'").run(); assert.equal(await from('203.0.113.7'), 429); s.fm.close();
});
test('a made-up or expired key stops at the first statement, and real keys are not affected', async () => {
  const s = await shop('plan'), { DB } = s.t, batch = DB.batch; let ran = 0;
  DB.batch = st => { ran = 0; for (const x of st) for (const k of ['_all', '_run']) { const f = x[k].bind(x); x[k] = () => { ran++; return f(); }; } return batch(st); };
  const ask = async key => { const r = await s.t.call('/v1/chat/completions', { method: 'POST', body: { model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } }), x = await r.text(); await s.settle(); return [r.status, ran, /Invalid API key/.test(x)]; };
  assert.deepEqual(await ask('sk-astra-made-up'), [401, 1, true]); assert.equal(one(s.t, "SELECT COUNT(*) n FROM rate WHERE key IS NULL OR key LIKE 'api:%'").n, 0);
  assert.equal((await ask(s.key))[0], 200); s.t.DB.raw.prepare('UPDATE api_keys SET expires_at=1').run(); assert.deepEqual(await ask(s.key), [401, 1, true]); s.fm.close();
});
test('Claude credit is taken in the bill itself: the row that expires first, then the next; expired rows and other people are left alone', async () => {
  const s = await shop('claude'), { DB } = s.t, batch = DB.batch, now = Date.now(), other = await s.t.user(); let inBill = 0; DB.raw.exec('DELETE FROM claude_credits');
  for (const [uid, amount, days] of [[s.u.id, 10, 2], [s.u.id, 0.15, 1], [s.u.id, 5, -1], [other.id, 7, 1]]) DB.raw.prepare('INSERT INTO claude_credits (user_id,amount,used,expires_at,created_at) VALUES (?,?,0,?,?)').run(uid, amount, now + days * DAY, now);
  DB.batch = st => { if (isBill(st) && st.some(x => /UPDATE claude_credits/.test(x.sql))) inBill++; return batch(st); };
  const r = await s.say(); assert.equal(r.h.get('x-astracode-billing'), 'credit'); assert.equal(inBill, 1); // ต้นทุนคำตอบนี้ ฿0.2
  assert.deepEqual(rows(s.t, 'SELECT ROUND(used,4) used FROM claude_credits ORDER BY id').map(x => x.used), [0.05, 0.15, 0, 0]);
  DB.raw.exec('UPDATE claude_credits SET used=amount-0.12 WHERE id=(SELECT MIN(id) FROM claude_credits)'); await s.say(); assert.deepEqual(rows(s.t, 'SELECT ROUND(amount-used,4) rem FROM claude_credits ORDER BY id').map(x => x.rem), [0, 0, 5, 7], 'the last answer may cost a little more than what is left'); s.fm.close();
});
test('a token pack that other requests emptied during a long answer: the rest is paid from the wallet', async () => {
  let open; const gate = new Promise(r => { open = r; }), s = await shop('pack', { reply: async (q, res, b, fm) => { await gate; fm.sse(res, 'hello there', { prompt_tokens: 10000, completion_tokens: 5000 }); } }), sum = sql => one(s.t, sql).x; // ต้นทุน ฿2
  s.t.DB.raw.prepare('UPDATE users SET balance=100 WHERE id=?').run(s.u.id); const long = s.post(); await wait(200); s.t.DB.raw.exec('UPDATE model_credits SET used=99.5'); open(); assert.equal((await long).status, 200); await s.settle();
  assert.equal(sum('SELECT used x FROM model_credits'), 100); assert.equal(one(s.t, 'SELECT balance FROM users WHERE id=?', s.u.id).balance, 97.75, 'THB 1.5 of cost at the usual price');
  for (const sql of ['SELECT charge x FROM usage', 'SELECT charge x FROM api_log', 'SELECT -SUM(amount) x FROM wallet_tx', 'SELECT spent x FROM api_keys']) assert.equal(sum(sql), 2.25, sql);
  assert.equal(sum("SELECT COUNT(*) x FROM rate WHERE key LIKE 'creditlock:%'"), 0); assert.equal(s.t.env.SLIPS.m.size, 0); s.fm.close();
});
test('a body that arrives late: plan usage is read again, so requests held open do not pass a plan that filled up meanwhile', async () => {
  const s = await shop('plan'), text = JSON.stringify({ model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] }); let ctl; await s.say(); // เริ่มรอบลิมิตก่อน
  const res = s.t.worker.default.fetch(new Request('https://t.test/v1/chat/completions', { method: 'POST', duplex: 'half', body: new ReadableStream({ start(c) { ctl = c; } }), headers: { authorization: 'Bearer ' + s.key, 'content-type': 'application/json', 'content-length': String(text.length) } }), s.t.env, s.t.ctx);
  await wait(2150); s.t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,1,1,0,500,500,?)').run(s.u.id, s.m.id, Date.now()); ctl.enqueue(new TextEncoder().encode(text)); ctl.close();
  const r = await res; await r.text(); await s.settle(); assert.equal(r.status, 429); s.fm.close();
});
