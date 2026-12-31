// เงินในบัญชีผู้ให้บริการหมด (402): ตัวสำรองต้องไม่ไปลง key เดียวกัน และกู้ด้วยโมเดลตระกูลเดียวกันบน key อื่น
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel } from './helpers.mjs';

async function setup() {
  const t = await makeEnv({ UNCEN_KEY: 'a', THIRD_KEY: 'b' }); await t.json('/api/version');
  const pro = addModel(t.DB, { name: 'DeepSeek Uncen Pro', api_model: 'ds-pro', key_name: 'UNCEN_KEY', base_url: 'http://x', cost_in: 6.8, cost_out: 10 });
  const lite = addModel(t.DB, { name: 'DeepSeek Uncen Lite', api_model: 'ds-lite', key_name: 'UNCEN_KEY', base_url: 'http://x', cost_in: 2, cost_out: 4 });
  const thirdsup = addModel(t.DB, { name: 'DeepSeek Uncen', api_model: 'ds-c', key_name: 'THIRD_KEY', base_url: 'http://y', cost_in: 3, cost_out: 5 });
  const gpt = addModel(t.DB, { name: 'ChatGPT Uncen', api_model: 'g', key_name: 'THIRD_KEY', base_url: 'http://y', cost_in: 1, cost_out: 1 });
  t.DB.raw.prepare('UPDATE models SET fallback_id=? WHERE id=?').run(lite.id, pro.id);
  const A = await import('../src/ai.js'), row = id => t.DB.raw.prepare('SELECT * FROM models WHERE id=?').get(id);
  return { t, pro: row(pro.id), lite, thirdsup, gpt, A };
}
const brokeEvent = (t, id) => t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('error',?,?,?)").run(id, 'upstream 402: {"type":"insufficient_credit","message":"Your credit balance is $0"}', Date.now());

test('healthy key: the admin fallback (same key) is used as before', async () => {
  const { pro, lite, A, t } = await setup();
  assert.equal((await A.fallbackFor(t.env, pro)).id, lite.id);
});

test('key out of credit: skip the same-key fallback, rescue with the same family on another key, never another family', async () => {
  const { pro, thirdsup, A, t } = await setup();
  brokeEvent(t, pro.id);
  const fb = await A.fallbackFor(t.env, pro);
  assert.equal(fb.id, thirdsup.id, 'DeepSeek on THIRD_KEY, not Lite on the empty key, not ChatGPT');
  assert.ok(await A.modelDown(t.env, pro.id), 'models on the empty key count as down so the pre-flight breaker reroutes at once');
});

test('credit error older than 2 minutes no longer blocks the key (self-heals after top-up)', async () => {
  const { pro, lite, A, t } = await setup();
  t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('error',?,?,?)").run(pro.id, 'upstream 402: insufficient_credit', Date.now() - 5 * 60e3);
  assert.equal((await A.fallbackFor(t.env, pro)).id, lite.id);
});
