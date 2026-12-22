// ต้นทางล่มกลางทาง (Kyber 3.0 งาน 2): สลับตัวสำรองได้หลายชั้น, ไปรุ่นเดียวกันช่องอื่นเมื่อไม่มีตัวสำรอง, ตัดสายกลางคำตอบ/เงียบกลางคำตอบแล้วไม่ค้าง คิดเงินเฉพาะที่ได้
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';

async function keyFor(t) {
  const u = await t.user({ balance: 100 }), plan = addPlan(t.DB, { name: 'Paid', price: 100 });
  t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  return { u, key };
}
const stream = async (t, key, model) => { const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model, stream: true, messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } }); const txt = await r.text(); await Promise.all(t.ctx.pending); return { status: r.status, txt, text: txt.split('\n').filter(l => l.startsWith('data: {')).map(l => JSON.parse(l.slice(6))).map(d => d.choices?.[0]?.delta?.content || '').join('') }; };
const set = (t, id, o) => { for (const [k, v] of Object.entries(o)) t.DB.raw.prepare(`UPDATE models SET ${k}=? WHERE id=?`).run(v, id); };

test('upstream dies mid-stream before any text, its fallback is down too: the answer comes from the second fallback (was one hop only = error)', async tt => {
  const dying = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write(': ok\n\n'); setTimeout(() => { res.write('data: ' + JSON.stringify({ error: { message: 'The upstream service could not complete this stream.' } }) + '\n\n'); res.end(); }, 30); });
  const down = await fakeModel((q, res) => { res.writeHead(503, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { type: 'service_unavailable', message: 'MaxPlus AI is temporarily unavailable' } })); });
  const good = await fakeModel((q, res) => good.sse(res, 'from the second fallback'));
  tt.after(() => { dying.close(); down.close(); good.close(); });
  const t = await makeEnv({ K: 'k' });
  const c = addModel(t.DB, { name: 'Third', base_url: good.url, api_model: 'c-model' });
  const b = addModel(t.DB, { name: 'Second', base_url: down.url, api_model: 'b-model', fallback_id: c.id });
  addModel(t.DB, { name: 'First', base_url: dying.url, api_model: 'a-model', fallback_id: b.id });
  const { key } = await keyFor(t);
  const r = await stream(t, key, 'first');
  assert.equal(r.text, 'from the second fallback', r.txt);
  assert.match(r.txt, /"answered_by":"third"/, 'the customer is told which model answered');
  assert.equal(t.DB.raw.prepare("SELECT model_id FROM usage WHERE src='api' ORDER BY id DESC").get().model_id, c.id, 'billed on the model that answered');
});

test('two models that point at each other (35 ↔ 70) do not loop: both down = one clean error, each tried once', async tt => {
  let hits = 0;
  const down = await fakeModel((q, res) => { hits++; res.writeHead(503, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'MaxPlus AI is temporarily unavailable' } })); });
  tt.after(() => down.close());
  const t = await makeEnv({ K: 'k' });
  const a = addModel(t.DB, { name: 'Loop A', base_url: down.url, api_model: 'la' }), b = addModel(t.DB, { name: 'Loop B', base_url: down.url, api_model: 'lb', fallback_id: a.id });
  set(t, a.id, { fallback_id: b.id });
  const { key } = await keyFor(t);
  const r = await stream(t, key, 'loop-a');
  assert.match(r.txt, /could not answer/);
  assert.equal(hits, 2, 'A once, B once, never back to A');
});

test('no fallback set and the channel is out of credit: the same model on a cheaper-or-equal channel answers; a pricier channel is never used silently', async tt => {
  const broke = await fakeModel((q, res) => { res.writeHead(402, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { type: 'insufficient_credit', message: 'Insufficient credit' } })); });
  const cheap = await fakeModel((q, res) => cheap.sse(res, 'same model, other channel'));
  const pricey = await fakeModel((q, res) => pricey.sse(res, 'should not be used'));
  tt.after(() => { broke.close(); cheap.close(); pricey.close(); });
  const t = await makeEnv({ K: 'k', K2: 'k2' }); // K2 = เงินอีกก้อน (คีย์เดียวกัน = หมดพร้อมกัน)
  const main = addModel(t.DB, { name: 'Sol Main', base_url: broke.url, api_model: 'gpt-x' });
  const exp = addModel(t.DB, { name: 'Sol Ultra', base_url: pricey.url, api_model: 'gpt-x', key_name: 'K2' });
  const chp = addModel(t.DB, { name: 'Sol Fast', base_url: cheap.url, api_model: 'gpt-x', key_name: 'K2' });
  const unc = addModel(t.DB, { name: 'Sol Uncen', base_url: cheap.url, api_model: 'gpt-x', key_name: 'K2' });
  set(t, main.id, { price_in: 20, price_out: 100 }); set(t, exp.id, { price_in: 90, price_out: 400 }); set(t, chp.id, { price_in: 10, price_out: 50 }); set(t, unc.id, { price_in: 15, price_out: 60 });
  const { key } = await keyFor(t);
  const r = await stream(t, key, 'sol-main');
  assert.equal(r.text, 'same model, other channel', r.txt);
  assert.equal(pricey.hits.length, 0, 'never the pricier channel');
  assert.equal(t.DB.raw.prepare("SELECT model_id FROM usage WHERE src='api' ORDER BY id DESC").get().model_id, chp.id, 'not the Uncen variant (different behaviour)');
  set(t, chp.id, { active: 0 }); // เหลือแต่ช่องที่แพงกว่า: ไม่สลับ = error ตรงไปตรงมา
  const r2 = await stream(t, key, 'sol-main');
  assert.match(r2.txt, /paused for a short time/); assert.equal(pricey.hits.length, 0);
});

test('connection cut mid-answer (socket destroyed after some text): the stream ends cleanly, only the received output is billed, the next request works', async tt => {
  let n = 0;
  const fm = await fakeModel((q, res) => {
    n++;
    if (n > 1) return fm.sse(res, 'second ok');
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'partial answer '.repeat(20) } }] }) + '\n\n');
    setTimeout(() => res.socket.destroy(), 50);
  });
  tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Cut Mid', base_url: fm.url, cost_in: 1, cost_out: 2 });
  const { u, key } = await keyFor(t);
  const r = await stream(t, key, 'cut-mid');
  assert.match(r.text, /^partial answer/); assert.match(r.txt, /\[DONE\]/, 'the stream is closed, the client does not hang');
  const bill = t.DB.raw.prepare("SELECT tokens_in, charge FROM usage WHERE user_id=? AND flag='bill-out'").get(u.id);
  assert.ok(bill && bill.tokens_in === 0, 'input not billed for a cut answer');
  const r2 = await stream(t, key, 'cut-mid');
  assert.equal(r2.text, 'second ok', 'no stuck wallet/credit slot after the cut');
});

test('upstream goes silent mid-answer: cut at the model idle limit, partial text kept, the customer is not left waiting', async tt => {
  const fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'thinking out loud ' } }] }) + '\n\n'); /* แล้วเงียบ */ });
  tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' });
  const m = addModel(t.DB, { name: 'Goes Quiet', base_url: fm.url, cost_in: 1, cost_out: 2 });
  set(t, m.id, { first_token_s: 5, idle_s: 1 });
  const { key } = await keyFor(t);
  const t0 = Date.now(), r = await stream(t, key, 'goes-quiet');
  assert.ok(Date.now() - t0 < 8000, 'cut within the idle limit, took ' + (Date.now() - t0));
  assert.match(r.text, /^thinking out loud/); assert.match(r.txt, /\[DONE\]/);
});

test('web chat: model and its fallback both fail before any text, the second fallback answers (same chain as /v1)', async tt => {
  const down = await fakeModel((q, res) => { res.writeHead(503, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'MaxPlus AI is temporarily unavailable' } })); });
  const good = await fakeModel((q, res) => good.sse(res, 'web chat rescued'));
  tt.after(() => { down.close(); good.close(); });
  const t = await makeEnv({ K: 'k' });
  const c = addModel(t.DB, { name: 'Web C', base_url: good.url, api_model: 'wc' });
  const b = addModel(t.DB, { name: 'Web B', base_url: down.url, api_model: 'wb', fallback_id: c.id });
  const a = addModel(t.DB, { name: 'Web A', base_url: down.url, api_model: 'wa', fallback_id: b.id });
  const plan = addPlan(t.DB, { name: 'Pro', price: 100, limit_4h: 1000, limit_week: 5000, models: [a.id] });
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const r = await t.call('/api/chat', { method: 'POST', body: { text: 'hello', model_id: a.id }, headers: { cookie: u.cookie } });
  const txt = await r.text(); await Promise.all(t.ctx.pending);
  const ev = txt.split('\n\n').filter(Boolean).map(x => { try { return JSON.parse(x.replace(/^data: /, '')); } catch { return {}; } });
  assert.equal(ev.filter(e => e.t).map(e => e.t).join(''), 'web chat rescued', txt.slice(0, 600));
  assert.deepEqual(ev.filter(e => e.fallback).map(e => e.fallback), ['Web B', 'Web C']);
});
