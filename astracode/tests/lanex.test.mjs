// ตัวเลขบนปุ่ม Ultra fast ต้องเท่ากับที่หักลิมิตจริง ไม่ใช่ป้าย multiplier
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';
import { laneCron, laneTimes } from '../src/lanex.js';

test('lane times: per-request main row, many calls in one answer, cached input, the limit multiplier, and too little use to go by', () => {
  const day = { n: 100, i: 1e6, c: 6e6, o: 2e5, cost: 6 }, flat = { bill: 'request', req_cost: 0.03, cost_in: 7, cost_out: 21, cost_cache: 0.3 }, lane = { cost_in: 5, cost_out: 20, cost_cache: 2 };
  assert.equal(laneTimes(flat, lane, day), 3.5, '(5 + 12 + 4) / 6'); // 200 คำขอจริงใน 100 คำตอบ คิดจากยอดที่หักไป
  assert.equal(laneTimes({ cost_in: 2, cost_out: 10, cost_cache: 0.2 }, { cost_in: 4, cost_out: 20, cost_cache: 0.4 }, day), 2);
  assert.equal(laneTimes(flat, { ...lane, use_mult: 2 }, day), 7); assert.equal(laneTimes(flat, { bill: 'request', req_cost: 0.06 }, day), 2, 'both per request');
  assert.equal(laneTimes({ ...flat, cost_x: 2 }, lane, { ...day, cost: 12 }), 3.5, 'a provider surcharge we carry ourselves is not in the limit');
  assert.ok(laneTimes(flat, lane, { n: 3, i: 9, c: 0, o: 1, cost: .09 }) > 5, 'falls back to an ordinary coding request'); assert.equal(laneTimes({ cost_in: 0, cost_out: 0 }, lane, day), null);
});

test('lane times: the number the customer sees is what two real answers take from the limit', async () => {
  const fm = await fakeModel((req, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const x of [{ choices: [{ delta: { content: 'ok' } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 9000, completion_tokens: 1000, prompt_tokens_details: { cached_tokens: 6000 } } }]) res.write('data: ' + JSON.stringify(x) + '\n\n'); res.end('data: [DONE]\n\n'); });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const q = (s, ...a) => t.DB.raw.prepare(s).run(...a);
  const fast = addModel(t.DB, { name: 'G Fast', base_url: fm.url, api_model: 'g-fast', cost_in: 5, cost_out: 20, cost_cache: 2 }), slow = addModel(t.DB, { name: 'G', base_url: fm.url, api_model: 'g-slow', cost_in: 7, cost_out: 21, cost_cache: 0.3 }), plain = addModel(t.DB, { name: 'P', base_url: fm.url, api_model: 'p' });
  q('UPDATE models SET fast_id=?, bill=?, req_cost=0.01, multiplier=6.7 WHERE id=?', fast.id, 'request', slow.id); q('UPDATE models SET multiplier=15 WHERE id=?', fast.id); const plan = addPlan(t.DB, { models: [slow.id, fast.id, plain.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user(); q('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?', plan.id, Date.now() + 864e5, u.id);
  const row = async () => (await t.json('/api/me', { cookie: u.cookie })).data.models.find(m => m.id === slow.id);
  for (const lane of [undefined, 'fast']) await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: slow.id, lane } }));
  const units = id => t.DB.raw.prepare('SELECT units FROM usage WHERE model_id=? AND user_id=?').get(id, u.id).units, real = units(fast.id) / units(slow.id); assert.ok(real > 2, 'the lane takes more: ' + real);
  for (let i = 0; i < 25; i++) q('INSERT INTO usage (user_id,model_id,tokens_in,tokens_cache,tokens_out,units,cost,created_at) SELECT user_id,model_id,tokens_in,tokens_cache,tokens_out,units,cost,created_at FROM usage WHERE model_id=? LIMIT 1', slow.id);
  const out = await laneCron(t.env); assert.deepEqual(Object.keys(out), [String(slow.id)], 'only models with a lane'); assert.ok(Math.abs(out[slow.id].fast - real) < .06, `${out[slow.id].fast} against ${real}`);
  const m = await row(); assert.equal(m.fast_x, out[slow.id].fast); assert.equal(m.fast_mult, 15); assert.ok(!('cost_in' in m) && !('req_cost' in m), 'no costs reach the customer');
  fm.close();
});
test('an offer on a model reaches the page as its effect only, and is gone when it ends', async () => {
  const { offerOf } = await import('../src/core.js'), now = Date.now(), m = { use_mult: 1, promo_mult: .5, promo_pct: 20, promo_start: now - 1000, promo_end: now + 9e6 }; assert.deepEqual(offerOf(m), { less: 50, off: 20, until: now + 9e6 }); assert.equal(offerOf({ ...m, promo_end: now - 1 }), null); assert.equal(offerOf({ ...m, promo_start: now + 1e6 }), null); assert.equal(offerOf({ use_mult: 1 }), null); assert.deepEqual(offerOf({ ...m, use_mult: 2, promo_mult: 2, promo_end: null }), { off: 20, until: null });
  const t = await makeEnv({ K: 'k' }), u = await t.user({ balance: 10 }), id = addModel(t.DB, { name: 'Offer 9', base_url: 'https://up.test/v1', api_model: 'o9', cost_in: 5, cost_out: 20, cost_cache: 2 }).id; t.DB.raw.prepare('UPDATE models SET promo_mult=.5, promo_pct=20, promo_start=?, promo_end=? WHERE id=?').run(now - 1000, now + 9e6, id);
  const { data: me } = await t.json('/api/me', { cookie: u.cookie }), x = me.models.find(y => y.id === id); assert.deepEqual(x.offer, { less: 50, off: 20, until: now + 9e6 }); assert.ok(me.models.every(y => !Object.keys(y).some(k => /^promo_|^use_mult|^cost_|key_name/.test(k)))); assert.ok(me.models.filter(y => y.id !== id).every(y => !y.offer));
  const { data: pr } = await t.json('/api/pricing'), y = pr.models.find(z => z.id === id); assert.equal(y.offer.less, 50); assert.equal(y.promo.pct, 20);
});
