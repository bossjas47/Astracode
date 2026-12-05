// โมเดล abliterated ตอน context ยาวหลุดเป็นภาษารัสเซียมั่ว ๆ (เคสลูกค้า 5 ธ.ค. ผ่าน Claude Code): ลดค่าสุ่ม + ย้ำภาษาใน system
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';

async function keyFor(t) {
  const u = await t.user({ balance: 100 }), plan = addPlan(t.DB, { name: 'Paid', price: 100 });
  t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  return key;
}
const ok = (res, text = 'สวัสดี') => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: text } }] }) + '\n\n');
  res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); res.write('data: [DONE]\n\n'); res.end();
};

test('abliterated model: Claude Code-style temperature 1 is lowered, top_p capped, and the language rule is appended to the client system prompt; a normal model is untouched', async tt => {
  const fm = await fakeModel((q, res) => ok(res)); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Uncen X', api_model: 'deepseek-v4-flash-0731-abliterated', base_url: fm.url });
  addModel(t.DB, { name: 'Plain One', api_model: 'plain', base_url: fm.url });
  const key = await keyFor(t);
  const send = model => t.call('/v1/messages', { method: 'POST', body: { model, max_tokens: 50, temperature: 1, system: 'You are Claude Code.', messages: [{ role: 'user', content: 'ช่วยแก้บั๊ก' }] }, headers: { 'x-api-key': key } });
  const a = await send('uncen-x');
  assert.equal(a.status, 200);
  const b1 = fm.hits.at(-1).body, sys = b1.messages[0];
  assert.equal(b1.temperature, 0.6); assert.equal(b1.top_p, 0.9);
  assert.equal(sys.role, 'system'); assert.match(sys.content, /^You are Claude Code\./); assert.match(sys.content, /Language rule: .*same language as the user's most recent message/);
  const c = await send('plain-one');
  assert.equal(c.status, 200);
  const b2 = fm.hits.at(-1).body;
  assert.equal(b2.temperature, 1); assert.equal(b2.top_p, undefined); assert.doesNotMatch(b2.messages[0].content, /Language rule/);
});

test('abliterated model: a lower temperature from the client is kept; an upstream that rejects sampling params gets the request again without them', async tt => {
  let reject = false;
  const fm = await fakeModel((q, res, body) => {
    if (reject && 'temperature' in body) { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'temperature is not supported for this model' } })); return; }
    ok(res);
  }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Uncen Y', api_model: 'some-model', base_url: fm.url });
  t.DB.raw.prepare("UPDATE models SET cats='uncen,pricey' WHERE name='Uncen Y'").run();
  const key = await keyFor(t);
  const send = temperature => t.call('/v1/chat/completions', { method: 'POST', body: { model: 'uncen-y', temperature, messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } });
  assert.equal((await send(0.2)).status, 200);
  assert.equal(fm.hits.at(-1).body.temperature, 0.2);
  reject = true; const n = fm.hits.length;
  const r = await send(0.2);
  assert.equal(r.status, 200);
  assert.equal(fm.hits.length, n + 2, 'one rejected try, one retry without sampling params');
  assert.equal('temperature' in fm.hits.at(-1).body, false); assert.equal('top_p' in fm.hits.at(-1).body, false);
});
