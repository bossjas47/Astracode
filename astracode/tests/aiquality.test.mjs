// ส่วนที่ทำให้ AI ทำงานได้เต็มความสามารถ: Auto เลือกตัวเก่งเมื่อควร, จำรูปที่แนบ, แจ้งปัญหาต้นทาง, /v1 ไม่โชว์โมเดลที่ไม่มีคีย์
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, readSSE, sha } from './helpers.mjs';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('Auto picks the strong model for Code mode and build/creative requests, the cheap one for small talk', async () => {
  const t = await makeEnv({ K: 'k' });
  const cheap = addModel(t.DB, { name: 'Cheap', base_url: 'http://x' }), strong = addModel(t.DB, { name: 'Strong', base_url: 'http://x' });
  t.DB.raw.prepare('UPDATE models SET multiplier=? WHERE id=?').run(1, cheap.id); t.DB.raw.prepare('UPDATE models SET multiplier=? WHERE id=?').run(5, strong.id);
  const plan = addPlan(t.DB, { models: [cheap.id, strong.id] }), u = await t.user();
  const { autoModel } = await import('../src/ai.js');
  const pick = (text, o = {}) => autoModel(t.env, plan, u, { text, images: [], files: [], effort: null, regenerate: false, ...o });
  assert.equal(await pick('สวัสดี วันนี้อากาศดีไหม'), cheap.id);
  assert.equal(await pick('สวัสดี', { code: true }), strong.id, 'Code mode');
  assert.equal(await pick('ทำเกม 3D เมืองยามค่ำคืนให้หน่อย'), strong.id, 'build request');
  assert.equal(await pick('make a landing page'), strong.id);
});

test('images attached in an earlier message are sent to the model again in the next message (vision models)', async () => {
  const fm = await fakeModel((q, res) => fm.sse(res, 'ok'));
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Vision', base_url: fm.url });
  t.DB.raw.prepare('UPDATE models SET vision=1 WHERE id=?').run(m.id);
  addPlan(t.DB, { models: [m.id], price: 0 }); const u = await t.user({ balance: 100 });
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'รูปนี้คืออะไร', images: [PNG] } }));
  const cid = ev.find(e => e.chat_id)?.chat_id; assert.ok(cid, JSON.stringify(ev).slice(0, 200));
  const saved = t.DB.raw.prepare("SELECT content FROM messages WHERE chat_id=? AND role='user'").get(cid).content;
  assert.match(saved, /!\[รูปที่แนบ\]\(\/api\/img\/\d+\/[\w-]+\.png\)/, 'image stored and referenced');
  t.DB.raw.exec('DELETE FROM rate');
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { chat_id: cid, model_id: m.id, text: 'แล้วสีอะไร' } }));
  const body = JSON.stringify(fm.hits.at(-1).body);
  assert.ok(body.includes('data:image/png;base64,iVBORw0KGgo'), 'earlier image re-sent');
  assert.ok(!body.includes('/api/img/'), 'no raw image path leaked to the model');
  const own = (await t.call(saved.match(/\/api\/img\/[^)]+/)[0], { cookie: u.cookie })); assert.equal(own.status, 200);
  fm.close();
});

test('upstream problems are classified and re-alerted every 6h; /v1/models hides models without a Worker key', async () => {
  const { supplyIssue } = await import('../src/billing.js');
  assert.equal(supplyIssue('api: missing key OPENAI_KEY').type, 'nokey');
  assert.equal(supplyIssue('upstream 403: {"code":"INSUFFICIENT_BALANCE"}').type, 'credit');
  assert.equal(supplyIssue('upstream 402: insufficient_credit').type, 'credit');
  assert.equal(supplyIssue('api: upstream 403: {"error":{"message":"You have no active subscription and your wallet balance is zero. Please purchase a plan or top up"}}').type, 'credit', 'the wording that kept a channel down for a week unnoticed');
  assert.equal(supplyIssue('upstream 403: {"code":"GROUP_DISABLED"}').type, 'channel');
  assert.equal(supplyIssue('This Channel is currently disabled').type, 'channel');
  assert.equal(supplyIssue('โมเดลไม่ตอบภายใน 90 วินาที'), null);
  const t = await makeEnv({ K: 'k' }), u = await t.user({ balance: 10 });
  addModel(t.DB, { name: 'Has Key', base_url: 'http://x', key_name: 'K' }); addModel(t.DB, { name: 'No Key', base_url: 'http://x', key_name: 'MISSING_KEY' });
  const key = 'sk-astra-' + 'ef'.repeat(24);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const r = await t.worker.default.fetch(new Request('https://t.test/v1/models', { headers: { authorization: 'Bearer ' + key } }), t.env, t.ctx);
  const ids = (await r.json()).data.map(x => x.id);
  assert.ok(ids.includes('has-key')); assert.ok(!ids.includes('no-key'), ids.join());
  const { event } = await import('../src/billing.js'), sent = [], real = globalThis.fetch; // นับข้อความแจ้งเตือนที่ส่งออก (Discord)
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('alert_discord','https://discord.test/hook')").run();
  globalThis.fetch = async (url, o) => { if (String(url).includes('discord.test')) { sent.push(JSON.parse(o.body).content); return new Response('{}'); } return real(url, o); };
  try {
    for (let i = 0; i < 3; i++) await event(t.env, 'error', 7, 'upstream 403: {"code":"INSUFFICIENT_BALANCE"}');
    assert.equal(sent.length, 1, 'alerted once, not on every error'); assert.match(sent[0], /💳 เครดิต .*หมด/);
    t.DB.raw.prepare("UPDATE rate SET reset=1 WHERE key LIKE 'supply:%'").run(); // ผ่านไป 6 ชม.
    t.DB.raw.prepare("UPDATE events SET created_at=created_at-3600e3").run();
    await event(t.env, 'error', 7, 'upstream 403: {"code":"INSUFFICIENT_BALANCE"}');
    assert.equal(sent.length, 2, 'still broken after 6h: alerted again');
  } finally { globalThis.fetch = real; }
});

test('plain chat code: a build request gets the plan-first prompt, and a long code answer gets one automatic bug re-read', async () => {
  const seen = []; const longCode = '```python\n' + Array.from({ length: 90 }, (_, i) => `x${i} = ${i}`).join('\n') + '\n```';
  const fm = await fakeModel((q, res, body) => { seen.push(body); fm.sse(res, seen.length === 1 ? 'แผน: ...\n' + longCode : '✓ ตรวจโค้ดซ้ำแล้ว ไม่พบปัญหา'); });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Coder', base_url: fm.url });
  addPlan(t.DB, { models: [m.id], price: 0 }); const u = await t.user({ balance: 100 });
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'ช่วยเขียนโปรแกรม python คำนวณภาษี' } }));
  assert.equal(seen.length, 2, 'one extra round for the re-read'); assert.match(JSON.stringify(seen[0].messages), /Settle the parts, how they fit and the tricky details in your thinking first/);
  assert.match(JSON.stringify(seen[1].messages), /Automatic check/);
  assert.match(ev.map(e => e.t || '').join(''), /ตรวจโค้ดซ้ำแล้ว/);
  fm.close();
});

test('plain chat: an answer cut by the output limit is continued automatically and joined into one reply', async () => {
  const seen = [];
  const fm = await fakeModel((q, res, body) => {
    seen.push(body);
    if (seen.length === 1) { // คำตอบแรกถูกตัด (finish_reason length) กลางบล็อกโค้ด
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'นี่คือโค้ด\n```html\n<div>วัว' } }] }) + '\n\n');
      res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'length' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); res.write('data: [DONE]\n\n'); return res.end();
    }
    fm.sse(res, seen.length === 2 ? 'ปั่นจักรยาน</div>\n```\nเสร็จแล้ว' : 'ok');
  });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Long', base_url: fm.url });
  addPlan(t.DB, { models: [m.id], price: 0 }); const u = await t.user({ balance: 100 });
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'สวัสดี' } }));
  assert.ok(seen.length >= 2, 'a second request continues the cut answer');
  assert.match(JSON.stringify(seen[1].messages), /cut off mid-way/);
  assert.match(ev.map(e => e.t || '').join(''), /<div>วัวปั่นจักรยาน<\/div>/, 'continuation joined with no gap');
  fm.close();
});

test('plain chat: a normal finish is not continued', async () => {
  const seen = []; const fm = await fakeModel((q, res, body) => { seen.push(body); fm.sse(res, 'จบแล้ว'); });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Short', base_url: fm.url });
  addPlan(t.DB, { models: [m.id], price: 0 }); const u = await t.user({ balance: 100 });
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'สวัสดี' } }));
  assert.equal(seen.length, 1);
  fm.close();
});

test('plain chat: a short non-code answer is not re-checked and has no plan prompt', async () => {
  const seen = []; const fm = await fakeModel((q, res, body) => { seen.push(body); fm.sse(res, "สวัสดีครับ"); });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Talk', base_url: fm.url });
  addPlan(t.DB, { models: [m.id], price: 0 }); const u = await t.user({ balance: 100 });
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'สวัสดี' } }));
  assert.equal(seen.length, 1); assert.doesNotMatch(JSON.stringify(seen[0].messages), /short plan/);
  fm.close();
});

test('a pool with a lower output cap ("no greater than 128000") is retried at that cap, and the cap is remembered', async () => {
  let fm; fm = await fakeModel((req, res, body) => { if (body.max_tokens > 128000) { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'max output tokens must be positive integers no greater than 128000 for this model.' } })); return; } fm.sse(res, 'ok'); });
  const { callModel } = await import('../src/ai.js');
  const m = { id: 9901, provider: 'openai', api_model: 'deepseek-v4.1-flash-1017-uncensored-cheap', base_url: fm.url, key_name: 'K' };
  const run = async () => { let t = ''; for await (const e of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], {})) if (e.t) t += e.t; return t; };
  assert.equal(await run(), 'ok'); assert.deepEqual(fm.hits.map(h => h.body.max_tokens), [356000, 128000]);
  assert.equal(await run(), 'ok'); assert.equal(fm.hits.at(-1).body.max_tokens, 128000); assert.equal(fm.hits.length, 3, 'second call goes straight to the cap');
  fm.close();
});

test('Claude effort tags: per-model <reasoning_effort>/<thinking_mode> go into the system prompt only when an effort is set; client tags are kept', async () => {
  const { effortTag, callModel } = await import('../src/ai.js');
  assert.equal(effortTag({ api_model: 'claude-opus-5-5' }, 'low'), '<reasoning_effort>5</reasoning_effort>\n<thinking_mode>auto</thinking_mode>');
  assert.equal(effortTag({ api_model: 'claude-sonnet-5-5' }, 'xhigh'), '<reasoning_effort>30</reasoning_effort>');
  assert.equal(effortTag({ api_model: 'claude-opus-5-5' }, 'max'), '<thinking_mode>auto</thinking_mode>');
  assert.equal(effortTag({ api_model: 'claude-sonnet-5-5' }, null), ''); assert.equal(effortTag({ api_model: 'gpt-6.2' }, 'high'), '');
  let fm; fm = await fakeModel((req, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":5,"output_tokens":0}}}\n\n'); res.write('event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":1}}\n\n'); res.end(); });
  const m = { id: 9902, provider: 'anthropic', api_model: 'claude-sonnet-5-5', base_url: fm.url, key_name: 'K', effort: 'anthropic' };
  for await (const _ of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], { system: 'sys', effort: 'high' })) { /* drain */ }
  assert.ok(fm.hits.at(-1).body.system.some(b => b.text === '<reasoning_effort>10</reasoning_effort>'));
  for await (const _ of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], { systemBlocks: [{ type: 'text', text: 'client <reasoning_effort>99</reasoning_effort>' }], effort: 'high' })) { /* drain */ }
  assert.equal(fm.hits.at(-1).body.system.filter(b => /reasoning_effort/.test(b.text)).length, 1, 'client tag kept, ours not added');
  fm.close();
});

test('API Boost: visual requests get the design rules, other requests do not', async () => {
  const { kyberBoost, DESIGN_RE } = await import('../src/skills.js'), boost = t => kyberBoost([{ role: 'user', content: t }]);
  assert.match(boost('Create an SVG-based 2D animation of a pelican riding a bicycle'), /Skill: visual work/);
  assert.match(boost('ทำหน้าเว็บขายเสื้อให้หน่อย'), /generated-page tells/);
  assert.doesNotMatch(boost('สรุปข่าววันนี้ให้หน่อย'), /Skill: visual work/);
  assert.ok(!DESIGN_RE.test('แปลประโยคนี้เป็นอังกฤษ'));
});

test('Claude usage: input tokens sent late (message_delta) are counted; if never sent, they are estimated from the request so the limit is not charged on output only', async () => {
  const { callModel } = await import('../src/ai.js');
  let mode = 'late';
  const fm = await fakeModel((req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":0,"output_tokens":0}}}\n\n');
    res.write('event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"hi"}}\n\n');
    res.write('event: message_delta\ndata: ' + JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: mode === 'late' ? { input_tokens: 1234, cache_read_input_tokens: 50, output_tokens: 7 } : { output_tokens: 7 } }) + '\n\n'); res.end();
  });
  const m = { id: 9903, provider: 'anthropic', api_model: 'claude-opus-5-5', base_url: fm.url, key_name: 'K' };
  const run = async () => { let u; for await (const x of callModel({ K: 'k' }, m, [{ role: 'user', content: 'x'.repeat(7000) }], { system: 'sys' })) if (x.usage) u = x.usage; return u; };
  const a = await run(); assert.equal(a.fresh, 1234); assert.equal(a.read, 50); assert.equal(a.out, 7); assert.ok(!a.est);
  mode = 'none'; const b = await run(); assert.ok(b.est && b.fresh >= 2000 && b.fresh <= 2600, 'about 7000 chars / 3.5'); assert.equal(b.out, 7);
  fm.close();
});

test('watchdog: keep-alive comments and empty deltas while a model thinks silently count as activity (no "no response within 180 s" cut)', async () => {
  const { callModel } = await import('../src/ai.js');
  const fm = await fakeModel((req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write(': keep-alive\n\n'); res.write('data: {"choices":[{"delta":{"role":"assistant"}}]}\n\n');
    res.write('data: {"choices":[{"delta":{"content":"hi"}}]}\n\n'); res.write('data: [DONE]\n\n'); res.end();
  });
  const m = { id: 9904, provider: 'openai', api_model: 'deepseek-v4.1-flash', base_url: fm.url, key_name: 'K' };
  const ev = []; for await (const e of callModel({ K: 'k' }, m, [{ role: 'user', content: 'x' }], {})) ev.push(e);
  assert.ok(ev.filter(e => e.ka).length >= 3, 'every upstream line (comment, role-only delta, content) is a heartbeat');
  assert.equal(ev.filter(e => e.t).map(e => e.t).join(''), 'hi');
  fm.close();
});
