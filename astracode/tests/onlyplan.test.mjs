// แพลนที่ลิมิตใช้ได้กับโมเดลค่ายเดียว (plan_models มีแค่ค่ายนั้น): หน้าแพลนต้องรู้ แชตกับ API หักลิมิตเฉพาะค่ายนั้น ค่ายอื่นหักเครดิต
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan } from './helpers.mjs';

async function setup() {
  const t = await makeEnv(); t.env.K = 'x'; await t.json('/api/version');
  const m = n => t.DB.raw.prepare("INSERT INTO models (name,provider,api_model,base_url,key_name,cost_in,cost_out,active,public) VALUES (?,'openai','m','x','K',1,1,1,1) RETURNING id").get(n).id;
  const sol = m('ChatGPT 6.2 Sol'), luna = m('ChatGPT 6 Luna'), opus = m('Claude Opus 5.6');
  const lite = addPlan(t.DB, { name: 'Lite', price: 169, limit_week: 84.51, sort: 1, models: [sol, luna, opus] });
  const plus = addPlan(t.DB, { name: 'Plus', price: 349, limit_week: 174.51, sort: 2, models: [sol, luna, opus] });
  const dev = addPlan(t.DB, { name: 'Dev', price: 399, limit_week: 239, sort: 3, models: [sol, luna] });
  const pro = addPlan(t.DB, { name: 'Dev Pro', price: 699, limit_week: 419, sort: 4, models: [sol, luna] });
  const big = addPlan(t.DB, { name: 'Pro', price: 749, limit_week: 374.5, sort: 5, models: [sol, luna, opus] });
  return { t, sol, luna, opus, lite, plus, dev, pro, big };
}

test('/api/plans marks a plan whose limit covers one brand, and no other plan', async () => {
  const { t } = await setup(), list = (await t.json('/api/plans')).data, only = n => list.find(p => p.name === n).only;
  assert.equal(only('Dev'), 'ChatGPT'); assert.equal(only('Dev Pro'), 'ChatGPT');
  assert.equal(only('Lite'), undefined); assert.equal(only('Plus'), undefined); assert.equal(only('Pro'), undefined);
  assert.ok(list.find(p => p.name === 'Dev').vs.x > 1);
});

test('a customer who has every brand is never pointed to a one-brand plan', async () => {
  const { t, plus, dev, big, pro } = await setup(), { nextPlan } = await import('../src/trial.js');
  assert.equal((await nextPlan(t.env, plus)).id, big.id);
  assert.equal((await nextPlan(t.env, dev)).id, pro.id);
});

test('fitPlan offers the one-brand plan only when every model in use is in it', async () => {
  const { t, sol, opus, dev, big } = await setup(), { fitPlan } = await import('../src/trial.js');
  assert.equal((await fitPlan(t.env, { need: 200, models: [sol] })).id, dev.id);
  assert.equal((await fitPlan(t.env, { need: 200, models: [sol, opus] })).id, big.id);
});

test('a one-brand company plan with many seats is still marked as one-brand', async () => {
  const { t, sol, luna } = await setup(); addPlan(t.DB, { name: 'Zenith', price: 17500, limit_week: 10500, seats: 20, shared_pool: 1, sort: 9, models: [sol, luna] });
  const z = (await t.json('/api/plans')).data.find(p => p.name === 'Zenith'); assert.equal(z.only, 'ChatGPT'); assert.equal(z.seats, 20);
});
