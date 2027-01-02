import { webcrypto } from 'node:crypto';
globalThis.crypto ??= webcrypto;
import test from 'node:test';
import assert from 'node:assert/strict';

test('derToRaw: rejects non-DER and oversized (>32 byte) integers safely', async () => {
  const { derToRaw } = await import('../src/passkey.js');
  assert.equal(derToRaw(new Uint8Array([0x00, 0x01])), null);
  assert.equal(derToRaw(new Uint8Array([0x30, 0x24, 0x02, 0x22, ...Array(34).fill(1)])), null);
  const r = new Uint8Array(32).fill(7), s = new Uint8Array(32).fill(9);
  const valid = new Uint8Array([0x30, 68, 0x02, 32, ...r, 0x02, 32, ...s]);
  const raw = derToRaw(valid);
  assert.equal(raw?.length, 64);
  assert.equal(raw[0], 7);
  assert.equal(raw[32], 9);
});

test('anthropicToChat + callModel: preserves system blocks and places up to 4 cache_control breakpoints', async () => {
  const { anthropicToChat } = await import('../src/api.js');
  const { callModel } = await import('../src/ai.js');
  const chat = anthropicToChat({
    model: 'claude-opus-5.5-eco',
    system: [
      { type: 'text', text: 'Static rules', cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Dynamic clock: 15:46' },
    ],
    messages: [{ role: 'user', content: 'hello' }],
  });
  assert.equal(chat._sys_blocks?.length, 2);
  assert.ok(chat._sys_blocks[0].cache_control);
  assert.equal(chat._sys_blocks[1].cache_control, undefined);

  const origFetch = globalThis.fetch;
  let sent = null;
  globalThis.fetch = async (_u, init) => {
    sent = JSON.parse(init.body);
    return new Response('data: {"type":"message_start","message":{"usage":{"input_tokens":5,"cache_read_input_tokens":500,"cache_creation_input_tokens":0}}}\n\ndata: {"type":"message_stop"}\n\n', { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  try {
    const m = { provider: 'anthropic', api_model: 'claude-opus-5.5-eco', base_url: 'https://mock.local', key_name: 'K' };
    const msgs = [
      { role: 'user', content: 'm1' },
      { role: 'assistant', content: 'a1' },
      { role: 'user', content: 'm2' },
      { role: 'assistant', content: 'a2' },
      { role: 'user', content: [{ type: 'text', text: 'm3' }, { type: 'text', text: '   ' }] },
    ];
    const tools = [{ type: 'function', function: { name: 'read_file', description: 'read', parameters: { type: 'object' } } }];
    for await (const _ of callModel({ K: 'k' }, m, msgs, { system: 'Static\nDynamic', systemBlocks: chat._sys_blocks, tools, cacheTtl: '1h' })) {}
  } finally { globalThis.fetch = origFetch; }

  const countCc = o => !o || typeof o !== 'object' ? 0 : (o.cache_control ? 1 : 0) + Object.values(o).reduce((a, v) => a + countCc(v), 0);
  assert.equal(countCc(sent), 4);
  assert.equal(sent.tools[0].cache_control?.ttl, '1h');
  assert.ok(sent.system[0].cache_control);
  assert.equal(sent.system[1].cache_control, undefined);
  assert.ok(sent.messages[2].content[0].cache_control);
  assert.ok(sent.messages[4].content[0].cache_control, 'skips trailing whitespace-only text block');
  assert.equal(sent.messages[4].content.length, 1, 'whitespace-only text block is dropped (upstream rejects it)');
});

test('chat: a stream that breaks in the middle of thinking never ends in "cannot answer": the model writes from its notes, another model takes over when it breaks again, and a model that shows no notes goes to its backup', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let plan = [], got = []; // 31 ธ.ค.: รอมา 9 นาทีแล้วได้ "โมเดลตอบไม่ได้ตอนนี้"
  const fm = await fakeModel(async (req, res, body) => {
    got.push(body); const how = plan.shift() || 'text', w = d => res.write('data: ' + JSON.stringify(d) + '\n\n'); res.writeHead(200, { 'content-type': 'text/event-stream' });
    if (how !== 'text') { w({ choices: [{ delta: { reasoning_content: how === 'short' ? 'Let me see.' : Array.from({ length: 160 }, (_, k) => `note ${got.length}.${k} keeps the unique key; `).join('') } }] }); w({ error: { message: 'stream interrupted' } }); return res.end(); }
    w({ choices: [{ delta: { content: 'answer of ' + body.model } }] }); w({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }); res.write('data: [DONE]\n\n'); res.end();
  });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const b = addModel(t.DB, { name: 'Spare', api_model: 'gpt-y', effort: 'openai', base_url: fm.url, cost_in: 9, cost_out: 9 }), m = addModel(t.DB, { name: 'Deep', api_model: 'deepseek-x', effort: 'deepseek', base_url: fm.url, cost_in: 9, cost_out: 9 }), g = addModel(t.DB, { name: 'Gpt', api_model: 'gpt-x', effort: 'openai', base_url: fm.url, fallback_id: b.id }), p = addPlan(t.DB, { models: [m.id, g.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user();
  t.DB.raw.prepare("UPDATE models SET effort_levels='low,medium,high'").run(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async (list, id) => { plan = list; got = []; const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'เขียนโปรแกรมจองคิว', model_id: id, effort: 'high' } })); for (const x of t.ctx.pending) await x; assert.ok(!ev.some(e => e.error), JSON.stringify(ev.find(e => e.error))); return ev.filter(e => e.t).map(e => e.t).join('').replace(/\u2063/g, ''); };
  assert.equal(await ask(['cut'], m.id), 'answer of deepseek-x'); assert.equal(got.length, 2); assert.match(JSON.stringify(got[1].messages.at(-1)), /Your notes so far[\s\S]*note 1\.0 keeps/); assert.match(t.DB.raw.prepare("SELECT detail FROM events WHERE kind='overthink' ORDER BY id DESC").get().detail, /^cut · /);
  assert.equal(await ask(['cut', 'cut'], m.id), 'answer of gpt-x'); assert.deepEqual(got.map(x => x.model), ['deepseek-x', 'deepseek-x', 'gpt-x']);
  assert.equal(await ask(['short'], g.id), 'answer of gpt-y', 'a few words of thinking do not keep the backup away'); assert.deepEqual(got.map(x => x.model), ['gpt-x', 'gpt-y']);
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM usage WHERE src='chat'").get().n, 3, 'the broken rounds are not charged'); fm.close();
});

test('chat: a model that ends its turn with thinking only gets one nudge and the user sees a real answer (Uncen Abliterated empty replies)', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs');
  let n = 0;
  const fm = await fakeModel((req, res, body) => {
    n++; res.writeHead(200, { 'content-type': 'text/event-stream' });
    if (n === 1) res.write('data: ' + JSON.stringify({ choices: [{ delta: { reasoning_content: 'I should read the files first. Let me list them.' } }] }) + '\n\n');
    else { assert.match(JSON.stringify(body.messages.at(-1)), /ended after thinking/); res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'คำตอบจริง' } }] }) + '\n\n'); }
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); res.write('data: [DONE]\n\n'); res.end();
  });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Abl', base_url: fm.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6 });
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ตรวจแล้วผลเป็นยังไง', model_id: m.id } }));
  assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /คำตอบจริง/); assert.equal(n, 2);
  fm.close();
});

test('chat and Code: a round after tools that ends with thinking only, or with nothing, does not end the job: the model goes on, and says so when it stays silent', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let plan = [], got = []; // 2 ม.ค. 2570: สั่งสร้างหน้าเว็บ ได้แค่ประโยคเปิดเรื่อง ไม่มีไฟล์
  const fm = await fakeModel(async (req, res, body) => {
    if (!body.tools) { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end('data: ' + JSON.stringify({ choices: [{ delta: { content: 'ชื่อ' }, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n'); return; }
    got.push(body); const how = plan.shift() || 'say', w = (delta, finish_reason = null, usage) => res.write('data: ' + JSON.stringify({ choices: [{ delta, finish_reason }], ...(usage && { usage }) }) + '\n\n'), call = (name, a) => w({ tool_calls: [{ index: 0, id: 'c' + got.length, function: { name, arguments: JSON.stringify(a) } }] }); res.writeHead(200, { 'content-type': 'text/event-stream' });
    if (how === 'look') { w({ content: 'ผมจะดูไฟล์ก่อน' }); call('glob', { pattern: '**/*' }); }
    if (how === 'think') w({ reasoning_content: 'I will write index.html and load' });
    if (how === 'write') { w({ content: 'เขียนหน้าเว็บ' }); call('write_file', { path: 'index.html', content: '<!doctype html><title>x</title><p>hi</p>' }); }
    if (how === 'say') w({ content: 'เสร็จแล้ว' });
    w({}, ['look', 'write'].includes(how) ? 'tool_calls' : 'stop', { prompt_tokens: 10, completion_tokens: 5 }); res.end('data: [DONE]\n\n');
  });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const m = addModel(t.DB, { name: 'Opus', api_model: 'big-x', base_url: fm.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6, price: 100 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  t.DB.raw.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id); const run = async list => { plan = list; got = []; const pid = t.DB.raw.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(u.id, 'P', 1, 1).id, ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'สร้างหน้าเว็บให้หน่อย', model_id: m.id, project_id: pid } })); for (const x of t.ctx.pending) await x; return { text: ev.filter(e => e.t).map(e => e.t).join('').replace(/\u2063/g, ''), files: ev.filter(e => e.step?.k === 'write' && e.step.st === 'ok').map(e => e.step.q), err: ev.find(e => e.error)?.error }; };
  for (const quiet of ['think', 'nothing']) { const r = await run(['look', quiet, 'write', 'say']); assert.equal(r.err, undefined); assert.deepEqual(r.files, ['index.html'], quiet); assert.match(JSON.stringify(got[2].messages.at(-1)), /without calling a tool/); }
  const two = await run(['look', 'think', 'think', 'write', 'say']); assert.deepEqual(two.files, ['index.html'], 'twice in a row');
  const mute = await run(['look', 'think', 'think', 'think']); assert.equal(got.length, 4, 'two more tries, not more'); assert.match(mute.text, /AI หยุดก่อนเขียนคำตอบ/);
  const fine = await run(['look', 'say']); assert.equal(got.length, 2, 'an answer after the tools ends the job as before'); assert.doesNotMatch(fine.text, /หยุดก่อน/);
  assert.match(t.DB.raw.prepare("SELECT detail FROM events WHERE kind='halfstop' ORDER BY id").get().detail, /^code round 2 · 1 · \d+ · stop$/); fm.close();
});

test('chat: a model that thinks until the length or the time is used up writes its answer from its own notes, at a low level, and the user never sees "ran out of room"', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let plan = [], got = [];
  const fm = await fakeModel(async (req, res, body) => {
    got.push(body); const how = plan.shift() || 'text', w = d => res.write('data: ' + JSON.stringify(d) + '\n\n'), th = t => w({ choices: [{ delta: { reasoning_content: t } }] }); res.writeHead(200, { 'content-type': 'text/event-stream' });
    if (how === 'length') th('The table needs a unique key on phone. ');
    if (how === 'slow') { for (let i = 0; i < 40 && !res.destroyed; i++) { th(Array.from({ length: 60 }, (_, k) => `step ${i}.${k} weighs option ${i * 60 + k}; `).join('')); await new Promise(r => setTimeout(r, 20)); } if (!res.destroyed) w({ choices: [{ delta: { content: 'late answer' } }] }); }
    if (how === 'text') w({ choices: [{ delta: { content: 'คำตอบจากบันทึก' } }] });
    if (!res.destroyed) { w({ choices: [{ delta: {}, finish_reason: how === 'length' || how === 'hidden' ? 'length' : 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }); res.write('data: [DONE]\n\n'); } res.end();
  });
  const t = await makeEnv({ K: 'k', THINK_MS: '150' }); await t.json('/api/version'); const m = addModel(t.DB, { name: 'Deep', api_model: 'deepseek-x', effort: 'deepseek', base_url: fm.url }), g = addModel(t.DB, { name: 'Gpt', api_model: 'gpt-x', effort: 'openai', base_url: fm.url }), p = addPlan(t.DB, { models: [m.id, g.id], limit_4h: 1e6, limit_week: 1e6 });
  const cost = (a, b) => { t.DB.raw.prepare('UPDATE models SET cost_in=?, cost_out=? WHERE id=?').run(a, a, m.id); t.DB.raw.prepare('UPDATE models SET cost_in=?, cost_out=? WHERE id=?').run(b, b, g.id); }; cost(1, 9);
  t.DB.raw.prepare("UPDATE models SET effort_levels='low,medium,high'").run(); const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  let evs = []; const ask = async (list, id = m.id, text = 'เขียนโปรแกรมจองคิว') => { plan = list; got = []; const ev = evs = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: id, effort: 'high' } })); for (const x of t.ctx.pending) await x; return ev.filter(e => e.t).map(e => e.t).join('').replace(/\u2063/g, ''); };
  assert.equal(await ask(['length', 'text']), 'คำตอบจากบันทึก'); assert.equal(got.length, 2); assert.deepEqual(got.map(b => b.reasoning_effort), ['high', 'low']); assert.match(JSON.stringify(got[1].messages.at(-1)), /Your notes so far[\s\S]*unique key on phone/);
  assert.equal(await ask(['slow', 'text']), 'คำตอบจากบันทึก', 'thinking only for too long is stopped'); assert.equal(got.length, 2); assert.match(JSON.stringify(got[1].messages.at(-1)), /step 0\.0 weighs/);
  assert.equal(await ask(['slow', 'text'], g.id), 'late answer', 'a model that only shows a summary of its thinking is never cut'); assert.equal(got.length, 1);
  assert.equal(await ask(['hidden', 'text'], g.id), 'คำตอบจากบันทึก', 'thinking nobody can see filled the whole length: written again with short thinking'); assert.deepEqual(got.map(b => b.reasoning_effort), ['high', 'low']); assert.match(JSON.stringify(got[1].messages.at(-1)), /Think briefly this time/); assert.doesNotMatch(JSON.stringify(got[1].messages.at(-1)), /<notes>/);
  assert.deepEqual(t.DB.raw.prepare('SELECT src, units > 0 paid FROM usage ORDER BY id DESC LIMIT 2').all().map(x => [x.src, x.paid]), [['chat', 1], ['system', 0]], 'the empty round is ours to pay'); t.DB.raw.prepare("DELETE FROM events WHERE kind='overthink' AND detail LIKE 'hidden%'").run();
  assert.match(await ask(['length', 'length', 'length', 'length']), /คิดจนเต็มความยาวสูงสุด/, 'twice without a word: say so'); assert.ok(got.every(b => b.model === 'deepseek-x'), 'the other model costs more, so nobody takes over'); assert.deepEqual(t.DB.raw.prepare("SELECT substr(detail,1,6) d FROM events WHERE kind='overthink' ORDER BY id").all().map(x => x.d), ['length', 'time ·', 'length']);
  assert.ok(t.DB.raw.prepare('SELECT COUNT(*) n FROM usage WHERE tokens_out > 500').get().n >= 1, 'the thinking that was cut is counted');
  // สั่งให้เขียนแล้วยังคิดต่อ: รุ่นที่เขียนไวกว่าและไม่แพงกว่ารับช่วงจากบันทึกทั้งสองรอบ บอกลูกค้าตรง ๆ และคิดเงินแยกตามรุ่น
  cost(9, 1); t.DB.raw.prepare('DELETE FROM usage').run();
  assert.equal(await ask(['slow', 'slow', 'text']), 'คำตอบจากบันทึก'); assert.deepEqual(got.map(b => [b.model, b.reasoning_effort]), [['deepseek-x', 'high'], ['deepseek-x', 'low'], ['gpt-x', 'medium']]); const last = JSON.stringify(got[2].messages); assert.equal(last.split('step 0.0 weighs').length, 3, 'the notes of both rounds'); assert.equal(last.split('thinking only, no reply').length, 2);
  assert.deepEqual(evs.filter(e => e.fallback).map(e => [e.fallback, e.slow]), [['Gpt', true]]); assert.deepEqual(t.DB.raw.prepare('SELECT model_id FROM usage WHERE units > 0 ORDER BY id').all().map(x => x.model_id), [m.id, g.id]); assert.ok(evs.some(e => e.wk?.k === 'pen' || e.step?.k === 'pen' || JSON.stringify(e).includes('"pen"')));
  // รุ่นที่มีความคิดระดับเดียว: สั่งให้เขียนก็คิดต่อเหมือนเดิม จึงส่งให้รุ่นที่เขียนไวตั้งแต่ครั้งแรก
  t.DB.raw.prepare("UPDATE models SET effort_levels='high' WHERE id=?").run(m.id); t.DB.raw.prepare('DELETE FROM usage').run();
  assert.equal(await ask(['slow', 'text']), 'คำตอบจากบันทึก'); assert.deepEqual(got.map(b => [b.model, b.reasoning_effort]), [['deepseek-x', 'high'], ['gpt-x', 'medium']]); const one = JSON.stringify(got[1].messages); assert.equal(one.split('step 0.0 weighs').length, 2); assert.equal(one.split('thinking only, no reply').length, 2); assert.equal(one.split('เขียนโปรแกรมจองคิว').length, 2, 'the question itself stays');
  assert.deepEqual(evs.filter(e => e.fallback).map(e => [e.fallback, e.slow]), [['Gpt', true]]); assert.deepEqual(t.DB.raw.prepare('SELECT model_id FROM usage WHERE units > 0 ORDER BY id').all().map(x => x.model_id), [m.id, g.id]);
  assert.equal(await ask(['slow', 'text'], m.id, 'ทำหน้าเว็บร้านกาแฟให้หน่อย'), 'คำตอบจากบันทึก'); assert.deepEqual(got.map(b => [b.model, b.reasoning_effort]), [['deepseek-x', 'high'], ['gpt-x', 'low']], 'a page is written with short thinking: there is little time left');
  t.DB.raw.prepare("UPDATE models SET name='Deep Uncen' WHERE id=?").run(m.id); await ask(['slow', 'text']); assert.ok(got.every(b => b.model === 'deepseek-x'), 'an Uncen model never hands over to a normal one'); fm.close();
});

test('chat: a provider that refuses one thinking level without saying so gets the level beside it, the same model answers and the next question goes straight there', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let got = [], bad = ['medium'], text = 'The request is invalid for this endpoint. Check your model name, messages, tools, and parameters.';
  const fm = await fakeModel((req, res, body) => { got.push([body.model, body.reasoning_effort]); if (body.model === 'deep-u' && bad.includes(body.reasoning_effort)) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ error: { type: 'invalid_request_error', message: text } })); } fm.sse(res, 'answer of ' + body.model); });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const b = addModel(t.DB, { name: 'Spare', api_model: 'spare', effort: 'deepseek', base_url: fm.url }), mk = n => { const m = addModel(t.DB, { name: n, api_model: 'deep-u', effort: 'deepseek', base_url: fm.url, fallback_id: b.id }); t.DB.raw.prepare("UPDATE models SET effort_levels='low,medium,high,max' WHERE id=?").run(m.id); return m; };
  const one = mk('Deep One'), two = mk('Deep Two'), three = mk('Deep Three'), p = addPlan(t.DB, { models: [one.id, two.id, three.id, b.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async (id, effort = 'medium') => { got = []; const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'three ways to keep coriander', model_id: id, effort } })); for (const x of t.ctx.pending) await x; return ev.filter(e => e.t).map(e => e.t).join('').replace(/\u2063/g, ''); };
  assert.equal(await ask(one.id), 'answer of deep-u'); assert.deepEqual(got, [['deep-u', 'medium'], ['deep-u', 'high']]);
  assert.equal(await ask(one.id), 'answer of deep-u'); assert.deepEqual(got, [['deep-u', 'high']], 'remembered for a while'); await ask(one.id, 'low'); assert.deepEqual(got, [['deep-u', 'low']], 'a level that works stays as it is');
  bad = ['medium', 'high']; assert.equal(await ask(two.id), 'answer of spare', 'tried once, then the backup model'); assert.deepEqual(got, [['deep-u', 'medium'], ['deep-u', 'high'], ['spare', 'medium']]);
  text = 'messages: roles must alternate'; bad = ['medium']; assert.equal(await ask(three.id), 'answer of spare'); assert.deepEqual(got, [['deep-u', 'medium'], ['spare', 'medium']], 'a refusal with another reason is not sent again'); fm.close();
});

test('chat: an empty answer is asked again once on the same model before the backup model, and what the provider sent is noted', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let plan = [], hits = [];
  const fm = await fakeModel((req, res, body) => {
    const w = d => res.write(`event: ${d.type}\ndata: ${JSON.stringify(d)}\n\n`), how = plan.shift() || 'text'; hits.push(body.model); res.writeHead(200, { 'content-type': 'text/event-stream' });
    w({ type: 'message_start', message: { usage: { input_tokens: 10 } } }); if (how === 'art') { w({ type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 't1', name: 'run_python' } }); w({ type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{}' } }); }
    if (how === 'text') { w({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }); w({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'from ' + body.model } }); }
    w({ type: 'message_delta', delta: { stop_reason: how === 'refusal' ? 'refusal' : how === 'art' ? 'tool_use' : 'end_turn', ...(how === 'refusal' ? { stop_details: { type: 'refusal', category: 'general_harms' } } : {}) }, usage: { output_tokens: 2 } }); w({ type: 'message_stop' }); res.end();
  });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const b = addModel(t.DB, { name: 'Backup', provider: 'anthropic', api_model: 'backup', base_url: fm.url }), m = addModel(t.DB, { name: 'Main', provider: 'anthropic', api_model: 'main', base_url: fm.url, fallback_id: b.id }), p = addPlan(t.DB, { models: [m.id, b.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async list => { plan = list; hits = []; const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hello there', model_id: m.id } })); return ev.filter(e => e.t).map(e => e.t).join(''); }, evs = k => t.DB.raw.prepare('SELECT detail FROM events WHERE kind=? ORDER BY id').all(k).map(x => x.detail);
  assert.match(await ask(['empty', 'text']), /from main/); assert.deepEqual(hits, ['main', 'main']); assert.match(evs('empty')[0], /^chat round 1 · end_turn · out 2 · message_start message_delta:?\S* message_stop$/); assert.equal(evs('error').length, 0); // ไม่นับเป็นโมเดลล่ม
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM usage WHERE src='system' AND units=0 AND model_id=?").get(m.id).n, 1); // ครั้งที่ว่างเราออกเอง ลูกค้าไม่เสีย
  assert.match(await ask(['empty', 'empty', 'text']), /from backup/); assert.deepEqual(hits, ['main', 'main', 'backup']); assert.equal(evs('error').length, 1); assert.match(evs('empty').at(-1), /^chat gave up after 2 · 0s · end_turn/);
  assert.match(await ask(['refusal', 'text']), /from backup/); assert.deepEqual(hits, ['main', 'backup']); assert.match(evs('empty').at(-1), /^chat gave up after 1 · 0s · refusal\(general_harms\) · out 2/); // ถูกปฏิเสธ: ไม่ถามซ้ำที่เดิม แต่จดไว้
  assert.equal(evs('error').length, 1, 'a declined request is no sign of a broken model'); assert.equal(evs('refused').length, 1);
  for (let i = 0; i < 3; i++) await ask(['refusal', 'text']); await new Promise(r => setTimeout(r, 5100)); // จำสถานะล่ม 5 วินาที
  assert.match(await ask(['text']), /from main/); assert.deepEqual(hits, ['main'], 'four declined requests do not send everyone to the backup');
  { plan = ['refusal', 'text']; const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hello there', model_id: m.id } })); assert.deepEqual(ev.find(e => e.fallback), { fallback: 'Backup', declined: true }); assert.ok(ev.some(e => e.step?.k === 'pass' || e.w?.k === 'pass' || JSON.stringify(e).includes('"k":"pass"'))); }
  assert.match(await ask(['art', 'empty', 'text']), /from main/); assert.deepEqual(hits, ['main', 'main', 'main']); // ว่างหลังใช้เครื่องมือ: ผู้ใช้ยังไม่เห็นข้อความใด
  // ตัวสำรองใช้ผู้ให้บริการเดียวกันแล้วโดนตัวกรองซ้ำ (26 ธ.ค. "สวัสดี" ขึ้น error เพราะตัวสำรองไม่มีตัวต่อไป): ต้องไล่ถึงตัวที่สาม
  { const c = addModel(t.DB, { name: 'Third', provider: 'anthropic', api_model: 'third', base_url: fm.url }); t.DB.raw.prepare('UPDATE models SET fallback_id=? WHERE id=?').run(c.id, b.id); plan = ['refusal', 'refusal', 'text']; hits = []; const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hello there', model_id: m.id } }));
    assert.deepEqual(hits, ['main', 'backup', 'third']); assert.ok(!ev.some(e => e.error)); assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /from third/); assert.deepEqual(ev.filter(e => e.fallback).map(e => e.fallback), ['Backup', 'Third']); }
  fm.close();
});

test('a provider outage that takes three models down at once still leaves the customer a fourth one, in Chat and on the API', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let hits = []; // 31 ธ.ค.: รุ่น Uncen สองตัวล่มพร้อมกัน ตัวรองลำดับสามต้องมีตัวรับต่อ
  const fm = await fakeModel((req, res, body) => { hits.push(body.model); if (body.model !== 'four') { res.writeHead(503, { 'content-type': 'application/json' }); return res.end('{"type":"error","error":{"type":"service_unavailable","message":"This Channel is currently disabled by the administrator."}}'); } if (body.stream) return fm.sse(res, 'from four'); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'from four' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 2 } })); });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); let next = null; const L = ['four', 'three', 'two', 'one'].map(n => (next = addModel(t.DB, { name: 'Row ' + n, api_model: n, base_url: fm.url, fallback_id: next?.id ?? null }))), main = L.at(-1), p = addPlan(t.DB, { price: 100, models: L.map(m => m.id), limit_4h: 1e6, limit_week: 1e6 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hello there', model_id: main.id } })); assert.ok(!ev.some(e => e.error)); assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /from four/); assert.deepEqual([...new Set(hits)], ['one', 'two', 'three', 'four']); assert.deepEqual(ev.filter(e => e.fallback).map(e => e.fallback), ['Row two', 'Row three', 'Row four']);
  fm.close();
});

test('the marker some unfiltered models put in front of every answer never reaches the customer; an answer that really begins with a bracket stays whole', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let parts = [];
  const fm = await fakeModel((req, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const c of parts) res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: c } }] })}\n\n`); res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 5 } })}\n\n`); res.end('data: [DONE]\n\n'); });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const m = addModel(t.DB, { name: 'Story Uncen', base_url: fm.url }), n = addModel(t.DB, { name: 'Plain', base_url: fm.url }), p = addPlan(t.DB, { models: [m.id, n.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  t.DB.raw.prepare("UPDATE models SET cats='uncen' WHERE id=?").run(m.id); const ask = async (id, ...x) => { parts = x; return (await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hello there', model_id: id } }))).filter(e => typeof e.t === 'string').map(e => e.t).join(''); };
  assert.equal(await ask(m.id, '[', 'L]', '\n\nOnce upon a time.'), 'Once upon a time.'); assert.equal(await ask(m.id, '[L]\nOnce upon a time.'), 'Once upon a time.'); assert.equal(await ask(m.id, '[', '1, 2, 3] is the list.'), '[1, 2, 3] is the list.'); assert.equal(await ask(m.id, '**', '[L]', '**\n\n**4,000 baht** a month.'), '**4,000 baht** a month.'); assert.equal(await ask(m.id, '**', 'Bold** first.'), '**Bold** first.'); assert.equal(await ask(m.id, 'The key [L] turns the light on.'), 'The key [L] turns the light on.'); assert.equal(await ask(n.id, '[L] is the key for light.'), '[L] is the key for light.');
  fm.close();
});

test('chat: a model that declines in the middle of a job hands the job to the backup, and each model is billed for its own rounds', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let plan = [], hits = [];
  const am = await fakeModel((req, res, body) => {
    const w = d => res.write(`event: ${d.type}\ndata: ${JSON.stringify(d)}\n\n`), how = plan.shift(); hits.push(structuredClone(body)); if (how === 'down') { res.writeHead(500); return res.end('{"error":{"message":"boom"}}'); } res.writeHead(200, { 'content-type': 'text/event-stream' });
    w({ type: 'message_start', message: { usage: { input_tokens: 9000 } } });
    if (how === 'tool') { w({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } }); w({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'read it first' } }); w({ type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'SIG1' } }); w({ type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 't1', name: 'run_python' } }); w({ type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{}' } }); }
    if (how === 'half') { w({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }); w({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'The first half' } }); }
    w({ type: 'message_delta', delta: { stop_reason: how === 'tool' ? 'tool_use' : how === 'end' ? 'end_turn' : 'refusal' }, usage: { output_tokens: how === 'refusal' ? 0 : 7 } }); w({ type: 'message_stop' }); res.end();
  });
  const om = await fakeModel((req, res, body) => {
    const how = plan.shift(), w = (delta, x = {}) => res.write('data: ' + JSON.stringify({ choices: [{ delta, ...x }], ...(x.finish_reason ? { usage: { prompt_tokens: 9500, completion_tokens: 5 } } : {}) }) + '\n\n'); hits.push(structuredClone(body)); res.writeHead(200, { 'content-type': 'text/event-stream' });
    if (how === 'stray') { for (const c of ['\n</th', 'ink>', '\n\n']) w({ content: c }); w({ tool_calls: [{ index: 0, id: 'c1', function: { name: 'run_python', arguments: '{}' } }] }); w({}, { finish_reason: 'tool_calls' }); }
    else if (how === 'dots') { w({ content: '\n...\n\n' }); w({ tool_calls: [{ index: 0, id: 'c2', function: { name: 'run_python', arguments: '{}' } }] }); w({}, { finish_reason: 'tool_calls' }); }
    else { w({ content: 'Finished by the backup. The tag </think> ' }); w({ content: 'ends a thought.' }); w({}, { finish_reason: 'stop' }); }
    res.end('data: [DONE]\n\n');
  });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const b = addModel(t.DB, { name: 'Backup', provider: 'openai', api_model: 'backup', base_url: om.url }), m = addModel(t.DB, { name: 'Main', provider: 'anthropic', api_model: 'main', effort: 'anthropic', base_url: am.url, fallback_id: b.id }), p = addPlan(t.DB, { models: [m.id, b.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async list => { plan = list; hits = []; t.DB.raw.prepare('DELETE FROM usage').run(); const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hello there', model_id: m.id, effort: 'low' } })); let text = ''; for (const e of ev) { if (e.cut) text = text.slice(0, -e.cut); if (e.t) text += e.t; } return { ev, text: text.replace(/\u2063/g, '').trim() }; };
  const rows = () => t.DB.raw.prepare('SELECT model_id id, src, tokens_in i, tokens_out o FROM usage ORDER BY rowid').all().map(x => [x.id === m.id ? 'main' : 'backup', x.src, x.i, x.o].join(' ')), last = () => t.DB.raw.prepare("SELECT * FROM messages WHERE role='assistant' ORDER BY id DESC LIMIT 1").get();
  { const { ev, text } = await ask(['tool', 'refusal', 'stray', 'dots', 'text']); assert.equal(text, 'Finished by the backup. The tag </think> ends a thought.');
    assert.deepEqual(hits.map(x => x.model), ['main', 'main', 'backup', 'backup', 'backup'], 'the same model is not asked again'); assert.deepEqual(ev.filter(e => e.fallback), [{ fallback: 'Backup', declined: true }]); assert.ok(!ev.some(e => e.error));
    assert.deepEqual(hits[2].messages.slice(-2).map(x => x.role), ['assistant', 'tool'], 'the backup goes on from the tool result'); assert.ok(!JSON.stringify(hits[2]).includes('SIG1'));
    assert.deepEqual(rows(), ['main system 9000 0', 'main chat 9000 7', 'backup chat 28500 15']); const r = last(); assert.equal(r.model_id, b.id); assert.equal(r.tin, 37500); assert.equal(r.tout, 22); assert.ok(!/think>|\.\.\./.test(r.content.replace('The tag </think>', ''))); }
  { const { ev, text } = await ask(['tool', ...Array(8).fill('down')]); void text; void ev; } // ต้นทางล่มกลางงาน: ตัวสำรองรับต่อเหมือนกัน
  assert.equal(last().model_id, b.id); assert.ok(rows().includes('main chat 9000 7'));
  { const { text } = await ask(['half']); assert.match(text, /^The first half\n\nThe model's filter stopped this answer half way/); assert.equal(hits.length, 1); }
  t.DB.raw.prepare('UPDATE models SET fallback_id=NULL WHERE id=?').run(m.id); { const { ev, text } = await ask(['tool', 'refusal', 'end']); assert.equal(hits.length, 2, 'no backup: one clear error, no second try'); assert.match(ev.find(e => e.error).error, /ตัวกรองเนื้อหา/); assert.match(text, /^The AI stopped before writing an answer/); assert.deepEqual(rows(), ['main system 9000 0', 'main chat 9000 7']); }
  am.close(); om.close();
});

test('/v1: a request the model declines is asked once and reported as declined, on all three kinds of address', async () => {
  const { makeEnv, addModel, fakeModel, readSSE } = await import('./helpers.mjs'); let hits = 0;
  const fm = await fakeModel((req, res) => {
    hits++; const w = d => res.write(`event: ${d.type}\ndata: ${JSON.stringify(d)}\n\n`); res.writeHead(200, { 'content-type': 'text/event-stream' });
    w({ type: 'message_start', message: { usage: { input_tokens: 10 } } }); w({ type: 'message_delta', delta: { stop_reason: 'refusal', stop_details: { category: 'cyber' } }, usage: { output_tokens: 0 } }); w({ type: 'message_stop' }); res.end();
  });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); addModel(t.DB, { name: 'Claude Main', provider: 'anthropic', api_model: 'main', base_url: fm.url }); const u = await t.user({ balance: 100 });
  const key = (await t.json('/api/keys', { method: 'POST', cookie: u.cookie, body: { name: 'k' } })).data.key, h = { authorization: 'Bearer ' + key }, q = [{ role: 'user', content: 'hello' }];
  const post = async (path, body) => { hits = 0; return t.call(path, { method: 'POST', headers: h, body: { model: 'claude-main', max_tokens: 50, ...body } }); };
  for (const stream of [false, true]) {
    const c = await (await post('/v1/chat/completions', { messages: q, stream })).text(); assert.match(c, /"finish_reason":"content_filter"/); assert.equal(hits, 1, 'chat ' + stream);
    const m = await (await post('/v1/messages', { messages: q, stream })).text(); assert.match(m, /"stop_reason":"refusal"/); assert.equal(hits, 1, 'messages ' + stream);
  }
  const r = await readSSE(await post('/v1/responses', { input: 'hello', stream: true })); assert.match(r.find(e => e.type === 'response.failed').response.error.message, /declined the request/); assert.equal(hits, 1);
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM events WHERE kind='error'").get().n, 0); assert.equal(t.DB.raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance, 100);
  fm.close();
});

test('chat: after a tool the model still has its own signed thinking and the pictures of the question; a provider that refuses the signature gets the round without it', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let hits = [], refuse = false;
  const fm = await fakeModel((req, res, body) => {
    hits.push(structuredClone(body)); const again = JSON.stringify(body.messages).includes('tool_result');
    if (refuse && JSON.stringify(body.messages).includes('"signature"')) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end('{"type":"error","error":{"type":"invalid_request_error","message":"messages.1.content.0: Invalid `signature` in `thinking` block."}}'); }
    const w = d => res.write(`event: ${d.type}\ndata: ${JSON.stringify(d)}\n\n`); res.writeHead(200, { 'content-type': 'text/event-stream' }); w({ type: 'message_start', message: { usage: { input_tokens: 10 } } });
    if (again) { w({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }); w({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'all done' } }); } else {
      w({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } }); for (const x of ['look at ', 'the picture']) w({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: x } }); w({ type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'SIG1' } });
      w({ type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 't1', name: 'run_python' } }); w({ type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{}' } });
    }
    w({ type: 'message_delta', delta: { stop_reason: again ? 'end_turn' : 'tool_use' }, usage: { output_tokens: 2 } }); w({ type: 'message_stop' }); res.end();
  });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const m = addModel(t.DB, { name: 'Main', provider: 'anthropic', api_model: 'main', base_url: fm.url, effort: 'anthropic' }); t.DB.raw.prepare('UPDATE models SET vision=1').run(); const p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', ask = async () => { hits = []; const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'what is wrong here', model_id: m.id, effort: 'low', images: [PIC] } })); return ev.filter(e => e.t).map(e => e.t).join(''); };
  const kinds = b => b.messages.map(x => x.role[0] + ':' + (Array.isArray(x.content) ? x.content.map(y => y.type).join('+') : 'text')), bare = x => JSON.stringify(x, (k, v) => k === 'cache_control' ? undefined : v);
  assert.match(await ask(), /all done/); assert.equal(hits.length, 2); assert.deepEqual(kinds(hits[0]), ['u:image+text']);
  assert.deepEqual(kinds(hits[1]), ['u:image+text', 'a:thinking+tool_use', 'u:tool_result']); assert.equal(bare(hits[1].messages[0]), bare(hits[0].messages[0]), 'the start of the conversation does not change, so the cache stays usable');
  assert.deepEqual(hits[1].messages[1].content[0], { type: 'thinking', thinking: 'look at the picture', signature: 'SIG1' });
  refuse = true; assert.match(await ask(), /all done/); assert.equal(hits.length, 3); assert.deepEqual(kinds(hits[2]), ['u:image+text', 'a:tool_use', 'u:tool_result']); assert.deepEqual(hits[2].thinking, hits[1].thinking); // ถอดเฉพาะความคิดเก่า ระดับความคิดคงเดิม
  hits = []; const om = await fakeModel((req, res, body) => { hits.push(structuredClone(body)); const again = body.messages.some(x => x.role === 'tool'); if (again) return om.sse(res, 'seen it'); res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', function: { name: 'run_python', arguments: '{}' } }] } }] }) + '\n\ndata: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 9, completion_tokens: 2 } }) + '\n\ndata: [DONE]\n\n'); });
  t.DB.raw.prepare("UPDATE models SET provider='openai', effort='', base_url=? WHERE id=?").run(om.url, m.id); { const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'what is wrong here', model_id: m.id, images: [PIC] } })); assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /seen it/); }
  const mine = b => b.messages.findLast(x => x.role === 'user').content; assert.deepEqual(mine(hits[0]).map(x => x.type), ['text', 'image_url']); assert.deepEqual(mine(hits[1]), mine(hits[0]));
  om.close();
  fm.close();
});

test('bell: automatic model switches in the last 24h are shown, grouped per pair, only to that user', async () => {
  const { makeEnv } = await import('./helpers.mjs');
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const u = await t.user(), other = await t.user(), now = Date.now();
  const ev = (uid, ago) => t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('fallback',1,?,?)").run(JSON.stringify({ from: 'DeepSeek 4.1 Uncen Abliterated', to: 'DeepSeek 4.1 Flash Uncen Ultra', to_id: 2, why: 'x', src: 'api', user: uid }), now - ago);
  ev(u.id, 60e3); ev(u.id, 120e3); ev(other.id, 60e3); ev(u.id, 2 * 864e5);
  const n = (await t.json('/api/notifications', { cookie: u.cookie })).data.filter(x => /สลับไปใช้/.test(x.text));
  assert.equal(n.length, 1); assert.match(n[0].text, /Abliterated ไม่พร้อมใช้งานชั่วคราว ระบบสลับไปใช้ DeepSeek 4.1 Flash Uncen Ultra ให้อัตโนมัติ 2 ครั้งใน 24 ชม\. \(ผ่าน API\)/);
});

test('chat system prompt: tools/date/Kyber facts for normal models; Uncen models get the original prompt plus quality rules and no new restrictions', async () => {
  const { chatSystem, SYSTEM } = await import('../src/core.js');
  const now = Date.UTC(2026, 10, 30, 18, 0); // 1 ธ.ค. 01:00 เวลาไทย
  const n = chatSystem({ name: 'Claude Opus 5.5 Pure', cats: 'code' }, { tools: true, now });
  assert.doesNotMatch(n, /You have no tools/); assert.match(n, /Use the tools you are given/); assert.match(n, /Today is Tuesday 2026-12-01 \(Thailand time\)/); assert.match(n, /Token packs/);
  assert.match(chatSystem({ name: 'GLM 5.4' }, { tools: false, now }), /You have no tools/);
  const un = chatSystem({ name: 'DeepSeek 4 Uncen X', cats: 'uncen' }, { tools: false, now });
  assert.ok(un.startsWith(SYSTEM), 'original Uncen prompt kept word for word at the start');
  assert.match(un, /Today is Tuesday 2026-12-01/); assert.match(un, /work step by step/); assert.match(un, /Do not lecture, moralise/);
  assert.doesNotMatch(un, /song lyrics|paywalled|If a request is not clearly harmful/, 'no restrictions from the normal chat prompt');
  assert.match(chatSystem({ name: 'X', cats: 'general,uncen' }, { tools: true, now }), /Use the tools you are given/);
});

test('Gemini writing "**Web Search**(query)" as text becomes a real web_search call', async () => {
  const { SEARCH_TEXT_RE } = await import('../src/ai.js');
  assert.equal('**Web Search**(ราคาทองวันนี้ สมาคมค้าทองคำ)\n\n'.match(SEARCH_TEXT_RE)[1], 'ราคาทองวันนี้ สมาคมค้าทองคำ');
  assert.equal('ราคาทองวันนี้ 40,000 บาท'.match(SEARCH_TEXT_RE), null);
});

test('DeepSeek thinking + tools: client dropped reasoning → thinking off for that round (no upstream 400); a 400 "must be passed back" retries with thinking off', async () => {
  const { callModel } = await import('../src/ai.js');
  const origFetch = globalThis.fetch, sent = [];
  const ok = 'data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n';
  const m = { id: 9001, provider: 'openai', effort: 'deepseek', api_model: 'deepseek-v4-pro', base_url: 'https://mock.local', key_name: 'K' };
  const tc = [{ id: 'c1', type: 'function', function: { name: 'read_file', arguments: '{}' } }];
  const tools = [{ type: 'function', function: { name: 'read_file', parameters: { type: 'object' } } }];
  try {
    globalThis.fetch = async (_u, init) => { sent.push(JSON.parse(init.body)); return new Response(ok, { status: 200 }); };
    const lost = [{ role: 'user', content: 'go' }, { role: 'assistant', content: null, tool_calls: tc }, { role: 'tool', tool_call_id: 'c1', content: 'x' }];
    for await (const _ of callModel({ K: 'k' }, m, lost, { tools, effort: 'high' })) {}
    assert.equal(sent[0].thinking.type, 'disabled'); assert.equal(sent[0].reasoning_effort, undefined);
    const kept = [{ role: 'user', content: 'go' }, { role: 'assistant', content: null, tool_calls: tc, reasoning_content: 'plan' }, { role: 'tool', tool_call_id: 'c1', content: 'x' }];
    for await (const _ of callModel({ K: 'k' }, m, kept, { tools, effort: 'high' })) {}
    assert.equal(sent[1].thinking.type, 'enabled'); assert.equal(sent[1].messages[2].reasoning_content, 'plan');
    sent.length = 0; let n = 0;
    globalThis.fetch = async (_u, init) => { sent.push(JSON.parse(init.body)); return n++ ? new Response(ok, { status: 200 }) : new Response('{"error":{"message":"The `reasoning_text` in the thinking mode must be passed back to the API."}}', { status: 400 }); };
    let txt = ''; for await (const e of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], { tools, effort: 'high' })) if (e.t) txt += e.t;
    assert.equal(txt, 'ok'); assert.equal(sent[0].thinking.type, 'enabled'); assert.equal(sent.at(-1).thinking.type, 'disabled');
  } finally { globalThis.fetch = origFetch; }
});

test('DeepSeek: user text after tool results (Claude Code reminder) stays in the same turn; upstream that still demands reasoning after thinking off gets placeholder reasoning', async () => {
  const { callModel, dsTurnStart, rcFill } = await import('../src/ai.js');
  const tc = [{ id: 'c1', type: 'function', function: { name: 'read_file', arguments: '{}' } }];
  const cc = [{ role: 'user', content: 'go' }, { role: 'assistant', content: null, tool_calls: tc }, { role: 'tool', tool_call_id: 'c1', content: 'x' }, { role: 'user', content: '<system-reminder>r</system-reminder>' }];
  assert.equal(dsTurnStart(cc), 0); assert.equal(dsTurnStart([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }]), 2);
  const ms = [{ role: 'assistant', content: null, tool_calls: tc }, { role: 'assistant', content: 'x' }, { role: 'assistant', content: null, tool_calls: tc, reasoning_content: 'keep' }];
  assert.equal(rcFill(ms), 1); assert.ok(ms[0].reasoning_content); assert.equal(ms[1].reasoning_content, undefined); assert.equal(ms[2].reasoning_content, 'keep'); assert.equal(rcFill(ms), 0);
  const origFetch = globalThis.fetch, sent = [];
  const ok = 'data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n', bad = '{"error":{"message":"The `reasoning_content` in the thinking mode must be passed back to the API."}}';
  const m = { id: 9002, provider: 'openai', effort: 'deepseek', api_model: 'deepseek-v4.1-flash', base_url: 'https://mock.local', key_name: 'K' };
  const tools = [{ type: 'function', function: { name: 'read_file', parameters: { type: 'object' } } }];
  try {
    globalThis.fetch = async (_u, init) => { const b = JSON.parse(init.body); sent.push(b); return b.messages.some(x => x.tool_calls && !x.reasoning_content) ? new Response(bad, { status: 400 }) : new Response(ok, { status: 200 }); };
    let txt = ''; for await (const e of callModel({ K: 'k' }, m, cc, { tools, effort: 'high' })) if (e.t) txt += e.t;
    assert.equal(sent[0].thinking.type, 'disabled', 'reminder after tool result must not hide the dropped reasoning');
    assert.equal(txt, 'ok'); assert.ok(sent.at(-1).messages.find(x => x.tool_calls).reasoning_content);
  } finally { globalThis.fetch = origFetch; }
});

test('413 request too large: old images and long old tool results are trimmed, then the same model is retried', async () => {
  const { callModel, shrinkBody } = await import('../src/ai.js');
  const img = { type: 'image_url', image_url: { url: 'data:image/png;base64,' + 'A'.repeat(100) } };
  const ms = [{ role: 'user', content: [{ type: 'text', text: 'a' }, img] }, { role: 'tool', tool_call_id: 'c', content: 'x'.repeat(50000) }, { role: 'user', content: [{ type: 'text', text: 'b' }, img] }];
  assert.equal(shrinkBody(ms), true); assert.equal(ms[0].content[1].type, 'text'); assert.equal(ms[2].content[1].type, 'image_url'); assert.ok(ms[1].content.length < 21000);
  assert.equal(shrinkBody(ms), false);
  const origFetch = globalThis.fetch, sent = [];
  const ok = 'data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n';
  const m = { id: 9003, provider: 'openai', effort: 'deepseek', api_model: 'x', base_url: 'https://mock.local', key_name: 'K' };
  try {
    globalThis.fetch = async (_u, init) => { const b = JSON.parse(init.body); sent.push(b); return init.body.length > 30000 ? new Response('{"error":{"message":"Request body is too large."}}', { status: 413 }) : new Response(ok, { status: 200 }); };
    const hist = [{ role: 'user', content: 'go' }, { role: 'assistant', content: null, tool_calls: [{ id: 'c', type: 'function', function: { name: 'r', arguments: '{}' } }], reasoning_content: 'p' }, { role: 'tool', tool_call_id: 'c', content: 'y'.repeat(60000) }, { role: 'user', content: 'next' }];
    let txt = ''; for await (const e of callModel({ K: 'k' }, m, hist, {})) if (e.t) txt += e.t;
    assert.equal(txt, 'ok'); assert.equal(sent.length, 2);
  } finally { globalThis.fetch = origFetch; }
});

test('a model that takes only 8 images per request: older ones are swapped for a note, the newest stay, and the limit is remembered', async () => {
  const { callModel, keepPics } = await import('../src/ai.js');
  const img = i => ({ type: 'image_url', image_url: { url: 'data:image/png;base64,P' + i } }), shots = n => Array.from({ length: n }, (_, i) => ({ role: 'user', content: [{ type: 'text', text: 's' + i }, img(i)] })), left = ms => ms.flatMap(x => x.content.filter(p => p.type === 'image_url').map(p => p.image_url.url.split(',P')[1])).join();
  const nine = shots(9), twelve = shots(12); assert.equal(keepPics(nine, 8), true); assert.equal(left(nine), '4,5,6,7,8');
  assert.equal(keepPics(twelve, 8), true); assert.equal(left(twelve), '4,5,6,7,8,9,10,11'); assert.equal(JSON.stringify(twelve.slice(0, 9)), JSON.stringify(nine), 'the start stays the same while pictures are added'); // prompt cache
  assert.equal(keepPics(shots(8), 8), false); assert.equal(keepPics([{ role: 'user', content: Array.from({ length: 9 }, (_, i) => img(i)) }], 8), false, 'nine pictures in one message: the customer sees the reason');
  const origFetch = globalThis.fetch, sent = [], m = { id: 9013, provider: 'openai', effort: 'none', api_model: 'x', base_url: 'https://mock.local', key_name: 'K' }, count = b => b.messages.flatMap(x => Array.isArray(x.content) ? x.content : []).filter(p => p.type === 'image_url').length;
  try {
    globalThis.fetch = async (_u, init) => { const b = JSON.parse(init.body); sent.push(count(b)); return count(b) > 8 ? new Response('{"type":"error","error":{"message":"This model accepts at most 8 images in one request, counting images earlier in the conversation."}}', { status: 400 }) : new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n', { status: 200 }); };
    const hist = shots(10); let txt = ''; for await (const e of callModel({ K: 'k' }, m, hist, {})) if (e.t) txt += e.t;
    assert.equal(txt, 'ok'); assert.deepEqual(sent, [10, 6]); assert.equal(left(hist).split(',').length, 10, 'the conversation itself is untouched');
    for await (const _ of callModel({ K: 'k' }, m, hist, {})) {}
    assert.deepEqual(sent, [10, 6, 6]);
  } finally { globalThis.fetch = origFetch; }
});

test('MiniMax always thinks: Instant (no effort) still sends reasoning_effort low so it answers', async () => {
  const { callModel } = await import('../src/ai.js');
  const origFetch = globalThis.fetch, sent = [];
  globalThis.fetch = async (_u, init) => { sent.push(JSON.parse(init.body)); return new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n', { status: 200 }); };
  try {
    const m = { id: 9004, provider: 'openai', effort: 'openai', api_model: 'minimax-m4', base_url: 'https://mock.local', key_name: 'K' };
    for await (const _ of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], {})) {}
    for await (const _ of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], { effort: 'high' })) {}
    for await (const _ of callModel({ K: 'k' }, { ...m, api_model: 'gpt-x' }, [{ role: 'user', content: 'hi' }], {})) {}
    assert.equal(sent[0].reasoning_effort, 'low'); assert.equal(sent[1].reasoning_effort, 'high'); assert.equal(sent[2].reasoning_effort, undefined);
  } finally { globalThis.fetch = origFetch; }
});

test('Qwen thinks without showing it: no level given means low, and the API caller keeps temperature, stop and penalties', async () => {
  const { callModel } = await import('../src/ai.js');
  const origFetch = globalThis.fetch, sent = [];
  globalThis.fetch = async (_u, init) => { sent.push(JSON.parse(init.body)); return new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n', { status: 200 }); };
  try {
    const m = { id: 9005, provider: 'openai', effort: 'openai', effort_levels: 'medium,high', api_model: 'qwen-x', cats: 'uncen', base_url: 'https://mock.local', key_name: 'K' }, extra = { temperature: 0.2, stop: ['END'], presence_penalty: 0.5 };
    for (const o of [{ extra }, { effort: 'medium', extra }, { effort: 'high' }]) for await (const _ of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], o)) {}
    for await (const _ of callModel({ K: 'k' }, { ...m, id: 9006, api_model: 'gpt-x', cats: '' }, [{ role: 'user', content: 'hi' }], { effort: 'medium', extra })) {}
    assert.deepEqual(sent.map(b => b.reasoning_effort), ['low', 'medium', 'high', 'medium']);
    for (const b of sent.slice(0, 2)) { assert.equal(b.temperature, 0.2); assert.deepEqual(b.stop, ['END']); assert.equal(b.presence_penalty, 0.5); }
    assert.equal(sent[2].temperature, 0.6); // ไม่ส่งค่ามา: ใช้ค่าของโมเดล Uncen
    assert.equal(sent[3].temperature, undefined); assert.equal(sent[3].stop, undefined); // GPT โหมดคิดยังตัดออกเหมือนเดิม
  } finally { globalThis.fetch = origFetch; }
});

test('callModel: upstream rejects forced tool_choice → retry with auto + system instruction, remembered per model', async () => {
  const { callModel } = await import('../src/ai.js');
  const origFetch = globalThis.fetch, sent = [];
  globalThis.fetch = async (_u, init) => {
    const b = JSON.parse(init.body); sent.push(b);
    if (b.tool_choice?.type === 'tool') return new Response('{"type":"error","error":{"type":"invalid_request_error","message":"The tool or function schema in this request is invalid or unsupported."}}', { status: 400 });
    return new Response('data: {"type":"message_start","message":{"usage":{"input_tokens":5}}}\n\ndata: {"type":"message_stop"}\n\n', { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  try {
    const m = { id: 99901, provider: 'anthropic', api_model: 'x', base_url: 'https://mock.local', key_name: 'K', effort: 'anthropic' };
    const tools = [{ type: 'function', function: { name: 'get_weather', parameters: { type: 'object' } } }];
    const run = () => (async () => { for await (const _ of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], { tools, toolChoice: { type: 'function', function: { name: 'get_weather' } }, effort: 'high' })) {} })();
    await run();
    assert.equal(sent.length, 2);
    assert.equal(sent[0].tool_choice.type, 'tool');
    assert.equal(sent[0].thinking, undefined, 'forced tool cannot be combined with thinking');
    assert.equal(sent[1].tool_choice.type, 'auto');
    assert.match(sent[1].system.at(-1).text, /get_weather/);
    sent.length = 0; await run();
    assert.equal(sent.length, 1, 'second request goes straight to auto');
    assert.equal(sent[0].tool_choice.type, 'auto');
  } finally { globalThis.fetch = origFetch; }
});

test('upstreamBadRequest: upstream 400 → client message without provider name; others → null', async () => {
  const { upstreamBadRequest } = await import('../src/api.js'), { providers } = await import('../src/provider.js'), { makeEnv } = await import('./helpers.mjs'); await providers((await makeEnv()).env);
  assert.equal(upstreamBadRequest('upstream 400: {"type":"error","error":{"type":"invalid_request_error","message":"Mainsup AI: image could not be decoded"}}'), 'upstream: image could not be decoded');
  assert.equal(upstreamBadRequest('upstream 400: {"error":{"message":"The request is invalid for this endpoint. Check your model name, messages, tools, and parameters.","code":"invalid_requ'), 'The request is invalid for this endpoint. Check your model name, messages, tools, and parameters.');
  assert.equal(upstreamBadRequest('upstream 400: <html>'), 'The request was rejected by the model.');
  assert.equal(upstreamBadRequest('upstream 503: x'), null);
  assert.equal(upstreamBadRequest(undefined), null);
});

test('packTokensOf: converts pack credit taken (baht) into pack tokens via the pack reference model', async () => {
  const { packTokensOf } = await import('../src/credits.js');
  assert.equal(packTokensOf([]), 0);
  assert.equal(packTokensOf([{ ref: 1.33, take: 1.33 }]), 1e6);
  assert.equal(packTokensOf([{ ref: 1.33, take: 0.665 }, { ref: null, take: 5 }]), 5e5, 'credits without a pack reference are not counted');
});

test('schema guard: adding a column to NEW_COLS without bumping SCHEMA_VER fails here (the new column would never be created in production and every query using it would crash)', async () => {
  const { NEW_COLS, SCHEMA_FINGERPRINT } = await import('../src/core.js');
  assert.equal(SCHEMA_FINGERPRINT, 'cols:' + NEW_COLS.length, 'NEW_COLS changed: bump SCHEMA_VER in core.js, then update SCHEMA_FINGERPRINT to cols:' + NEW_COLS.length);
});

test('input usage floor: a channel that reports 12 input tokens for a 10K-token request is billed by our estimate; honest or small reports stay as they are', async () => {
  const { floorIn, estInTokens } = await import('../src/ai.js');
  const body = { system: 'sys', messages: [{ role: 'user', content: 'word '.repeat(10000) }] }, est = estInTokens(body);
  assert.ok(est > 5000);
  const low = floorIn({ fresh: 12, read: 0, write: 0, out: 50 }, body); assert.equal(low.fresh, est); assert.equal(low.est, true);
  const cached = floorIn({ fresh: 10, read: 300, write: 0, out: 5 }, body); assert.equal(cached.fresh, est - 300);
  const honest = floorIn({ fresh: Math.round(est * 0.6), read: 0, write: 0, out: 5 }, body); assert.equal(honest.fresh, Math.round(est * 0.6)); assert.ok(!honest.est);
  const small = floorIn({ fresh: 3, read: 0, write: 0, out: 5 }, { messages: [{ role: 'user', content: 'hi' }] }); assert.equal(small.fresh, 3);
});

test('status bar under the composer: totals, cache share and context ceiling of the model that answered', async () => {
  const fs = await import('node:fs'), src = fs.readFileSync(new URL('../public/chat.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('function sbData()'), src.indexOf('function sbDraw()'));
  const chat = { id: 5, ctx: null, msgs: [{ role: 'user' }, { role: 'assistant', model: 'Opus', tin: 1000, tout: 50, tcr: 800, tctx: 250000 }, { role: 'assistant', model: 'Opus', tin: 3000, tout: 150, tcr: 2900, tctx: 500000, tps: 90 }] };
  const me = { models: [{ name: 'Opus', ctx_k: 1000 }, { name: 'Auto', ctx_k: 128 }] }, curModel = () => me.models[1];
  const sbData = new Function('chat', 'me', 'curModel', body + '; return sbData;')(chat, me, curModel);
  const d = sbData();
  assert.equal(d.tin, 4000); assert.equal(d.tout, 200); assert.equal(d.tcr, 3700); assert.equal(d.tps, 90);
  assert.deepEqual(d.cx, { used: 500000, max: 1000000 }); assert.equal(d.live, false);
  chat.msgs.push({ role: 'assistant', agent: true, streaming: true, tin: 10, tout: 1 }); assert.equal(sbData().live, true);
  assert.match(src, /<div class="sbrow"><button class="lim" id="lim"[^>]*><\/button><div class="sbar" id="sbar" hidden><\/div><\/div>/);
  const worker = fs.readFileSync(new URL('../src/worker.js', import.meta.url), 'utf8'), ai = fs.readFileSync(new URL('../src/ai.js', import.meta.url), 'utf8');
  assert.match(worker, /m\.tin,m\.tout,m\.tcr,m\.tctx/); assert.match(ai, /cr: early\.read \+ \(usage\?\.read \|\| 0\)/);
});

test('Kyber Box: vpsEligible + pickVps route only eligible Harness users to a healthy VPS', async () => {
  const { vpsEligible, pickVps } = await import('../src/cloud.js');
  assert.equal(vpsEligible('all', 5), true);
  assert.equal(vpsEligible('1, 603', 603), true);
  assert.equal(vpsEligible('1,6030', 603), false);
  assert.equal(vpsEligible('', 1), false);
  const settings = { box_vps_url: 'https://box.example.com/', box_vps_users: '7', box_vps_token: 't'.repeat(64) };
  const env = { DB: { prepare: () => ({ bind: (...ks) => ({ all: async () => ({ results: ks.map(key => ({ key, value: settings[key] })) }) }) }) } };
  const real = globalThis.fetch; let seen = null;
  globalThis.fetch = async (u, init) => { seen = { u, tok: init.headers['x-box-token'] }; return new Response(JSON.stringify({ ok: true, free: 2 }), { status: 200 }); };
  try {
    assert.deepEqual(await pickVps(env, 7, 'cowork'), { url: 'https://box.example.com' });
    assert.equal(seen.u, 'https://box.example.com/health');
    assert.equal(seen.tok, settings.box_vps_token);
    assert.equal(await pickVps(env, 8, 'cowork'), null, 'user not in list');
    assert.equal(await pickVps(env, 7, 'project'), null, 'only Harness tasks');
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: true, free: 0 }), { status: 200 });
    assert.equal(await pickVps(env, 7, 'cowork'), null, 'full VPS falls back to cloud');
    globalThis.fetch = async () => { throw new Error('down'); };
    assert.equal(await pickVps(env, 7, 'cowork'), null, 'VPS down falls back to cloud');
    settings.box_vps_url = 'http://insecure';
    globalThis.fetch = async () => new Response('{"free":1}');
    assert.equal(await pickVps(env, 7, 'cowork'), null, 'https only');
  } finally { globalThis.fetch = real; }
});

test('Kyber Box: AgentBox sends box calls to the VPS with token + user, and kill() destroys there', async () => {
  const { AgentBox } = await import('../src/cloud.js');
  const store = new Map([['vps', { url: 'https://box.example.com', box: 'cw-42', uid: 7 }]]);
  const state = { storage: { get: async k => store.get(k), put: async (k, v) => store.set(k, v), delete: async k => store.delete(k) }, container: { destroy: () => { throw new Error('must not touch Cloudflare container'); } } };
  const env = { BOX_VPS_TOKEN: 'z'.repeat(64), DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) } };
  const calls = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => { calls.push({ u, m: init.method || 'GET', h: init.headers }); return new Response('{"status":"running","events":[]}', { status: 200 }); };
  try {
    const b = new AgentBox(state, env);
    assert.equal((await (await b.box('/events?from=3')).json()).status, 'running');
    await b.kill();
    assert.equal(calls[0].u, 'https://box.example.com/b/cw-42/events?from=3');
    assert.equal(calls[0].h['x-box-token'], env.BOX_VPS_TOKEN);
    assert.equal(calls[0].h['x-box-user'], '7');
    assert.deepEqual([calls[1].u, calls[1].m], ['https://box.example.com/b/cw-42/_destroy', 'POST']);
    globalThis.fetch = async () => new Response('เครื่องเต็ม', { status: 503 });
    await assert.rejects(() => b.box('/run', { method: 'POST' }), /Kyber Box/);
  } finally { globalThis.fetch = real; }
});

test('ultra fast: fast:true sends the request to the fast lane row and bills by its multiplier; without the lane in the plan it is refused, and the model list only offers a lane the user can call', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs');
  const hits = [];
  const fm = await fakeModel((req, res, body) => {
    hits.push(body.model); res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'ok' } }] }) + '\n\n');
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); res.write('data: [DONE]\n\n'); res.end();
  });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const fast = addModel(t.DB, { name: 'G Fast', base_url: fm.url, api_model: 'g-fast', multiplier: 12 }), slow = addModel(t.DB, { name: 'G', base_url: fm.url, api_model: 'g-slow', multiplier: 4 });
  t.DB.raw.prepare('UPDATE models SET fast_id=? WHERE id=?').run(fast.id, slow.id); t.DB.raw.prepare('UPDATE models SET multiplier=12 WHERE id=?').run(fast.id);
  const both = addPlan(t.DB, { models: [slow.id, fast.id], limit_4h: 1e6, limit_week: 1e6 }), only = addPlan(t.DB, { models: [slow.id], limit_4h: 1e6, limit_week: 1e6 });
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(both.id, Date.now() + 864e5, u.id);
  const { allowedModels } = await import('../src/core.js');
  const list = await allowedModels(t.env, both.id), row = list.find(m => m.id === slow.id);
  assert.equal(row.fast_id, fast.id); assert.equal(row.fast_mult, 12);
  assert.equal((await allowedModels(t.env, only.id)).find(m => m.id === slow.id).fast_id, undefined);
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: slow.id } }));
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi again', model_id: slow.id, fast: true } }));
  assert.deepEqual(hits.filter(h => /^g-/.test(h)).slice(0, 2), ['g-slow', 'g-fast']);
  assert.deepEqual(t.DB.raw.prepare('SELECT model_id FROM usage WHERE user_id=? ORDER BY id').all(u.id).map(r => r.model_id).slice(0, 2), [slow.id, fast.id]);
  const lax = addModel(t.DB, { name: 'G Lax', base_url: fm.url, api_model: 'g-lax' }); t.DB.raw.prepare('UPDATE models SET lax_id=? WHERE id=?').run(lax.id, slow.id); t.DB.raw.prepare('INSERT INTO plan_models (plan_id,model_id) VALUES (?,?)').run(both.id, lax.id);
  assert.equal((await allowedModels(t.env, both.id)).find(m => m.id === slow.id).lax_id, lax.id);
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'third', model_id: slow.id, lane: 'lax' } }));
  assert.equal(hits.filter(h => /^g-/.test(h)).at(-1), 'g-lax');
  assert.equal((await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'no lane', model_id: fast.id, lane: 'lax' } })).status, 403, 'a model without that lane says so instead of answering on the normal lane');
  t.DB.raw.prepare('UPDATE users SET plan_id=? WHERE id=?').run(only.id, u.id);
  const r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: slow.id, fast: true } });
  assert.equal(r.status, 403);
  // จ่ายจากเครดิต ทั้งสองแถว (ไม่มีในแพลน): หน้าเว็บมีสวิตช์ให้ กดแล้วต้องใช้ได้ และตัด Wallet ตามราคาของช่องเร็ว
  const w = await t.user({ balance: 50 }); const pays = async body => { await readSSE(await t.call('/api/chat', { method: 'POST', cookie: w.cookie, body: { model_id: slow.id, ...body } })); return t.DB.raw.prepare('SELECT model_id, charge FROM usage WHERE user_id=? ORDER BY id DESC LIMIT 1').get(w.id); };
  const paid = await pays({ text: 'fast please', lane: 'fast' }); assert.equal(paid.model_id, fast.id); assert.ok(paid.charge >= 0);
  // หน้า Code ใช้ช่องเดียวกันได้
  t.DB.raw.prepare('UPDATE users SET plan_id=? WHERE id=?').run(both.id, u.id); const pid = (await t.json('/api/projects', { method: 'POST', cookie: u.cookie, body: { name: 'p', empty: true } })).data.id;
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: slow.id, lane: 'fast', project_id: pid } })); assert.equal(hits.filter(h => /^g-/.test(h)).at(-1), 'g-fast');
  t.DB.raw.prepare('UPDATE models SET public=0 WHERE id=?').run(fast.id); assert.equal((await t.call('/api/chat', { method: 'POST', cookie: w.cookie, body: { text: 'hidden', model_id: slow.id, lane: 'fast' } })).status, 403, 'a lane that is not public stays closed for people who pay from credit');
  fm.close();
});

test('thinking that a model writes into its answer goes back to the thinking panel when the closing tag turns up', async () => {
  const { makeEnv, addModel, addPlan, fakeModel, readSSE } = await import('./helpers.mjs'); let parts = [], think = '';
  const fm = await fakeModel((req, res) => { const w = (delta, x = {}) => res.write('data: ' + JSON.stringify({ choices: [{ delta, ...x }], ...(x.finish_reason ? { usage: { prompt_tokens: 900, completion_tokens: 50 } } : {}) }) + '\n\n'); res.writeHead(200, { 'content-type': 'text/event-stream' }); if (think) w({ reasoning_content: think }); for (const c of parts) w({ content: c }); w({}, { finish_reason: 'stop' }); res.end('data: [DONE]\n\n'); });
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version'); const m = addModel(t.DB, { name: 'DS', provider: 'openai', api_model: 'ds', base_url: fm.url }), p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async (list, th = '') => { parts = list; think = th; const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'three ways to keep coriander', model_id: m.id } })); let text = ''; for (const e of ev) { if (e.cut) text = text.slice(0, -e.cut); if (e.t) text += e.t; } for (const x of t.ctx.pending) await x; const row = t.DB.raw.prepare("SELECT content, thinking FROM messages WHERE role='assistant' ORDER BY id DESC LIMIT 1").get(); const tidy = x => String(x || '').replace(/\u2063/g, '').trim(); assert.equal(tidy(row.content), tidy(text), 'the page and the saved answer are the same'); return { text: tidy(text), think: String(row.thinking || '') }; };
  // แท็กปิดมาทีละครึ่ง คำตอบจริงตามมาทันที · ความคิดจริงที่มาก่อนยังอยู่
  let r = await ask(['- cut the stems and put them in a glass\n', 'Let me rewrite it cleanly: ', '- cut the stems</th', 'ink>- cut ', 'the stems\n- wrap in paper\n- freeze'], 'The user wants three lines.');
  assert.equal(r.text, '- cut the stems\n- wrap in paper\n- freeze'); assert.match(r.think, /The user wants three lines\.[\s\S]*Let me rewrite it cleanly/); assert.ok(!/think>/.test(r.text + r.think));
  // หลุดสองรอบในคำตอบเดียว (หนึ่งในสามของที่เจอจริง) · ไม่มีช่องความคิดมาก่อน
  r = await ask(['first draft of the list</think>', 'second draft of the list\n</think>\n', '\nThe final list is here.']); assert.equal(r.text, 'The final list is here.'); assert.match(r.think, /first draft[\s\S]*second draft/);
  // แท็กอยู่ท้ายสุด: ไม่มีคำตอบอื่นให้ใช้ จึงเก็บข้อความไว้ ตัดแค่แท็ก
  r = await ask(['This is the whole answer.', '</think>', '\n']); assert.equal(r.text, 'This is the whole answer.');
  // คำตอบที่พูดถึงแท็กเอง ในประโยคและในโค้ด ต้องไม่หาย
  r = await ask(['Close the block with `</think>` before the answer.']); assert.equal(r.text, 'Close the block with `</think>` before the answer.');
  r = await ask(['```js\nconst end = "x\n</think>\n";\n', '```\nThat is all.']); assert.match(r.text, /^```js[\s\S]*<\/think>[\s\S]*That is all\.$/);
});
