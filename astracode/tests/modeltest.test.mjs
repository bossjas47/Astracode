// ปุ่ม "ทดสอบ" ในหลังบ้าน → โมเดล: ทดสอบได้แม้โมเดลยังปิด · ตรวจคำตอบจริง · ต้นทุนเป็นงานระบบ · คิวจาก cron
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, fakeModel } from './helpers.mjs';
import { probeQueued } from '../src/modeltest.js';

const upstream = good => fakeModel((q, res, body) => {
  if (body.tools) {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'get_weather', arguments: good ? '{"city":"Bangkok"}' : '{}' } }] } }] }) + '\n\n');
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 50, completion_tokens: 10 } }) + '\n\n');
    return res.end('data: [DONE]\n\n');
  }
  const q0 = body.messages.at(-1).content, a = /17 \+ 25/.test(q0) ? '42' : /bat/.test(q0) ? '0.05' : 'OK';
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: good ? a : 'hmm' } }] }) + '\n\n');
  res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 20, completion_tokens: 5 } }) + '\n\n');
  res.end('data: [DONE]\n\n');
});

test('admin model test runs on an inactive model, reports each check, and logs the cost as system usage', async () => {
  const fm = await upstream(true), t = await makeEnv({ K: 'k' });
  const m = addModel(t.DB, { name: 'Kimi Try', base_url: fm.url, effort: 'kimi', cost_in: 1000, cost_out: 1000 });
  t.DB.raw.prepare('UPDATE models SET active=0 WHERE id=?').run(m.id);
  const adm = await t.user({ role: 'admin' }), u = await t.user();
  try {
    const r = await t.json('/api/admin/model-test/' + m.id, { method: 'POST', cookie: adm.cookie });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.ok, true); assert.equal(r.data.checks.length, 4, 'thinking check runs for a model with an effort setting');
    assert.ok(r.data.cost > 0);
    const rows = t.DB.raw.prepare('SELECT src,units FROM usage WHERE model_id=?').all(m.id);
    assert.equal(rows.length, 4); assert.ok(rows.every(x => x.src === 'system' && !(x.units > 0)), 'no one\'s limit is used');
    assert.equal(t.DB.raw.prepare('SELECT active FROM models WHERE id=?').get(m.id).active, 0, 'testing does not switch the model on');
    assert.equal((await t.json('/api/admin/model-test/' + m.id, { method: 'POST', cookie: u.cookie })).status, 403);
  } finally { fm.close(); }
});

test('model test fails a model that answers wrong or calls the tool without the city', async () => {
  const fm = await upstream(false), t = await makeEnv({ K: 'k' });
  const m = addModel(t.DB, { name: 'Bad Try', base_url: fm.url });
  const adm = await t.user({ role: 'admin' });
  try {
    const r = await t.json('/api/admin/model-test/' + m.id, { method: 'POST', cookie: adm.cookie });
    assert.equal(r.data.ok, false); assert.equal(r.data.checks.length, 3, 'no thinking check without an effort setting');
    assert.ok(r.data.checks.every(c => !c.ok));
  } finally { fm.close(); }
});

test('queued probe from settings runs once and stores the result', async () => {
  const fm = await upstream(true), t = await makeEnv({ K: 'k' });
  const m = addModel(t.DB, { name: 'Queue Try', base_url: fm.url });
  await t.user({ role: 'admin' });
  try {
    t.DB.raw.prepare("INSERT INTO settings VALUES ('model_probe', ?)").run(String(m.id));
    const r = await probeQueued(t.env);
    assert.equal(r.length, 1); assert.equal(r[0].ok, true);
    assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM settings WHERE key='model_probe'").get().n, 0);
    assert.equal(JSON.parse(t.DB.raw.prepare("SELECT value FROM settings WHERE key='model_probe_result'").get().value)[0].id, m.id);
    assert.equal(await probeQueued(t.env), null, 'nothing queued = nothing runs');
  } finally { fm.close(); }
});
