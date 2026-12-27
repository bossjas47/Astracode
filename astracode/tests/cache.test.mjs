// ต้นทุน prompt cache (Kyber 3.0 งาน 1): ไม่ส่ง prompt ใหญ่ที่ล้มซ้ำเกิน 1 ครั้ง, system ของ Kyber Boost คงที่ทุกรอบ, งานตามเวลาไม่ส่งทั้งแชตซ้ำ, ผูกเซสชันกับต้นทาง Claude
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';
import { kyberBoost } from '../src/skills.js';
import { runSchedule, SCHED_HIST } from '../src/schedules.js';
import { slimSteps } from '../src/ai.js';

async function keyFor(t, opt = {}) {
  const u = await t.user({ balance: 100 }), plan = addPlan(t.DB, { name: 'Paid', price: 100 });
  t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at,boost) VALUES (?,?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now(), opt.boost ? 1 : 0);
  return { u, key };
}

test('a ~100K-token prompt that keeps failing goes upstream at most twice in 10 minutes, Self-Heal included (the provider bills every attempt in full); a different request still goes through', async tt => {
  const fm = await fakeModel((q, res) => { // ต้นทางรับ prompt แล้วตอบว่าง (เหมือนเคส 913K token ที่ได้ 0-1 token)
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 120000, completion_tokens: 0 } }) + '\n\n'); res.write('data: [DONE]\n\n'); res.end();
  });
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Big One', base_url: fm.url, cost_in: 1, cost_out: 2 }); tt.after(() => fm.close());
  const { key } = await keyFor(t);
  const big = 'x'.repeat(320000);
  const send = async content => { const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'big-one', messages: [{ role: 'user', content }] }, headers: { authorization: 'Bearer ' + key } }); const d = await r.json(); await Promise.all(t.ctx.pending); return { status: r.status, d }; };
  const first = await send(big); // ส่งครั้งแรก + Self-Heal ลองซ้ำได้ครั้งเดียว (เดิม 2 ครั้ง = prompt เต็ม 3 รอบ)
  assert.equal(fm.hits.length, 2, 'the full prompt went upstream at most twice');
  assert.notEqual(first.status, 400);
  const again = await send(big); // โปรแกรมลูกค้า retry: ไม่ส่งต่อแล้ว
  assert.equal(again.status, 400); assert.match(again.d.error.message, /already failed 2 times/);
  assert.equal(fm.hits.length, 2, 'the client retry never reached the provider');
  await send(big + 'y'); // คำขอที่ต่างออกไป (เช่นหลัง /compact หรือเพิ่มข้อความ) ไม่โดนกัน
  assert.equal(fm.hits.length, 4);
  const small = await send('hi'); await send('hi'); await send('hi'); // คำขอเล็กไม่นับ
  assert.notEqual(small.status, 400); assert.equal(fm.hits.length, 4 + 9, 'small requests keep the normal 2 Self-Heal retries');
  fm.close();
});

test('a big request that succeeds is never blocked, however often it is repeated', async tt => {
  const fm = await fakeModel((q, res) => fm.sse(res, 'fine', { prompt_tokens: 110000, completion_tokens: 20 }));
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Big Ok', base_url: fm.url, cost_in: 1, cost_out: 2 }); tt.after(() => fm.close());
  const { key } = await keyFor(t);
  const big = 'z'.repeat(320000);
  for (let i = 0; i < 4; i++) { const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'big-ok', messages: [{ role: 'user', content: big }] }, headers: { authorization: 'Bearer ' + key } }); assert.equal(r.status, 200); await r.text(); await Promise.all(t.ctx.pending); }
  assert.equal(fm.hits.length, 4);
  fm.close();
});

test('Kyber Boost system text stays identical turn after turn once a design request appears (it used to flip with the latest message and drop the whole prompt cache)', () => {
  const now = Date.UTC(2026, 11, 3, 5);
  const turns = [{ role: 'user', content: 'ทำหน้า landing page มี animation ให้หน่อย' }, { role: 'assistant', content: 'ok' }];
  const a = kyberBoost([...turns, { role: 'user', content: 'แก้คำผิดบรรทัด 3' }], now);
  const b = kyberBoost([...turns, { role: 'user', content: 'แก้คำผิดบรรทัด 3' }, { role: 'assistant', content: 'done' }, { role: 'user', content: 'เพิ่ม test ให้ฟังก์ชัน sum' }], now);
  assert.equal(a, b, 'same system text on later turns that are not about design');
  assert.ok(a.length > kyberBoost([{ role: 'user', content: 'เพิ่ม test ให้ฟังก์ชัน sum' }], now).length, 'the design skill is in');
  const plain1 = kyberBoost([{ role: 'user', content: 'สรุปไฟล์นี้' }], now), plain2 = kyberBoost([{ role: 'user', content: 'สรุปไฟล์นี้' }, { role: 'assistant', content: 'x' }, { role: 'user', content: 'แปลเป็นอังกฤษ' }], now);
  assert.equal(plain1, plain2);
});

test('a scheduled task sends only the previous result and the new prompt, not the whole chat (runs are a day apart so the cache is always cold)', async tt => {
  const seen = [];
  const fm = await fakeModel((q, res, body) => { seen.push(body.messages); fm.sse(res, 'รายงานวันนี้ ' + Array.from({ length: 700 }, (_, i) => `ข่าวที่ ${i} `).join('')); }); // ยาวเกิน 9,000 ตัวอักษรแบบข้อความจริง (ตัวเดียวซ้ำยาว ๆ จะถูกตัดเป็นคำตอบที่วน)
  const t = await makeEnv({ K: 'k' });
  const m = addModel(t.DB, { name: 'Daily', base_url: fm.url, cost_in: 1, cost_out: 2 }); tt.after(() => fm.close());
  const { u } = await keyFor(t);
  const row = () => t.DB.raw.prepare('SELECT * FROM users WHERE id=?').get(u.id);
  t.env.DB.raw = t.DB.raw;
  const s = { id: 1, user_id: u.id, title: 'ข่าว', prompt: 'สรุปข่าววันนี้', model_id: m.id, hour: 8, days: 'daily', email: 0, search: 0, active: 1, chat_id: null };
  await t.env.DB.prepare(`CREATE TABLE IF NOT EXISTS schedules (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL, prompt TEXT NOT NULL, model_id INTEGER NOT NULL, hour INTEGER NOT NULL, days TEXT NOT NULL DEFAULT 'daily', email INTEGER NOT NULL DEFAULT 0, search INTEGER NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1, chat_id INTEGER, last_run INTEGER, last_status TEXT, cowork INTEGER, created_at INTEGER)`).run();
  t.DB.raw.prepare('INSERT INTO schedules (id,user_id,title,prompt,model_id,hour) VALUES (1,?,?,?,?,8)').run(u.id, s.title, s.prompt, m.id);
  for (let day = 0; day < 4; day++) { const r = await runSchedule(t.env, s, row()); assert.equal(r.status, 'ok', JSON.stringify(r)); s.chat_id = r.chat_id; }
  const last = seen.at(-1).filter(x => x.role !== 'system');
  assert.equal(last.length, SCHED_HIST, 'previous prompt + previous result + this prompt only');
  assert.match(last.at(-1).content, /สรุปข่าววันนี้/);
  assert.ok(last[1].content.length < 6100, 'the previous result is cut to about 6,000 characters');
  assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM messages WHERE chat_id=?').get(s.chat_id).n, 8, 'the chat itself still keeps every run');
  fm.close();
});

test('Claude upstream gets a stable session id: the client metadata.user_id (Claude Code) or one per customer; a gateway that refuses metadata still answers', async () => {
  const seen = []; let refuse = false;
  const fm = await fakeModel((q, res, body) => {
    seen.push(body);
    if (refuse && body.metadata) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ error: { message: 'metadata: Extra inputs are not permitted' } })); }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const ev = (n, d) => res.write(`event: ${n}\ndata: ${JSON.stringify({ type: n, ...d })}\n\n`);
    ev('message_start', { message: { usage: { input_tokens: 10 } } }); ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
    ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'ok' } }); ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 2 } }); ev('message_stop', {}); res.end();
  });
  const t = await makeEnv({ K: 'k' });
  addModel(t.DB, { name: 'Claude Sticky', provider: 'anthropic', base_url: fm.url, cost_in: 1000, cost_out: 2000 });
  const { u, key } = await keyFor(t);
  const call = async (path, body, h) => { const r = await t.call(path, { method: 'POST', body, headers: h }); const x = await r.text(); await Promise.all(t.ctx.pending); return { status: r.status, x }; };
  await call('/v1/messages', { model: 'claude-sticky', max_tokens: 20, metadata: { user_id: 'user_abc_session_123' }, messages: [{ role: 'user', content: 'hi' }] }, { 'x-api-key': key });
  assert.deepEqual(seen.at(-1).metadata, { user_id: 'user_abc_session_123' });
  await call('/v1/chat/completions', { model: 'claude-sticky', messages: [{ role: 'user', content: 'hi' }] }, { authorization: 'Bearer ' + key });
  assert.deepEqual(seen.at(-1).metadata, { user_id: 'kyber-' + u.id });
  refuse = true; const n0 = seen.length;
  const r = await call('/v1/chat/completions', { model: 'claude-sticky', messages: [{ role: 'user', content: 'hi' }] }, { authorization: 'Bearer ' + key });
  assert.equal(r.status, 200, r.x); assert.equal(seen.length - n0, 2); assert.equal(seen.at(-1).metadata, undefined);
  fm.close();
});

test('a long chat: what was sent before is sent again unchanged until the chat is summed up, and then it changes once (it used to change three times in every five questions)', async tt => {
  const seen = [], sums = [], fm = await fakeModel((q, res, b) => { (b.tools ? seen : sums).push(b); fm.sse(res, 'answer ' + (seen.length + sums.length)); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'GPT 5 Long', base_url: fm.url, cost_in: 10, cost_out: 20, cost_cache: 1 }), { u } = await keyFor(t); t.DB.raw.prepare('INSERT INTO plan_models SELECT plan_id,? FROM users WHERE id=?').run(m.id, u.id);
  let cid; for (let i = 0; i < 40; i++) { t.DB.raw.exec('DELETE FROM rate'); const x = await (await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'question ' + i, chat_id: cid } })).text(); cid ||= +x.match(/"chat_id":(\d+)/)[1]; await Promise.all(t.ctx.pending.splice(0)); }
  assert.equal(seen.length, 40); const parts = b => [JSON.stringify(b.tools), ...b.messages.map(x => JSON.stringify(x))], broke = [];
  for (let i = 1; i < seen.length; i++) { const a = parts(seen[i - 1]), c = parts(seen[i]); if (a.some((x, k) => x !== c[k])) broke.push(i); }
  assert.deepEqual(broke, [21, 36], 'only where the summary comes in'); assert.equal(sums.length, 2); assert.match(JSON.stringify(seen[21].messages), /Summary of the earlier part/); assert.match(JSON.stringify(seen.at(-1).messages), /question 39/);
});

test('when to sum up depends on how much cheaper the cache is; a chat that is long only because of its newest messages is not summed up again with every message', async () => {
  const { sumRows, HISTORY, HISTORY_CODE } = await import('../src/core.js'), { compact } = await import('../src/ai.js');
  assert.deepEqual([[10, 0.5], [10, 2], [10, 3], [10, null], [10, 10]].map(([cost_in, cost_cache]) => sumRows({ cost_in, cost_cache })), [40, 30, 24, 24, 24]); assert.equal(sumRows({ cost_in: 10, cost_cache: 1 }, true), 20); assert.ok(Math.min(HISTORY, HISTORY_CODE) > 42, 'the window never moves before the summary');
  const fm = await fakeModel((q, res) => fm.sse(res, 'sum')), t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'S', base_url: fm.url }), u = await t.user();
  const chat = lens => { const id = t.DB.raw.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,?) RETURNING id').get(u.id, 'x', 1).id; lens.forEach((n, i) => t.DB.raw.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at) VALUES (?,?,?,?,?)').run(id, i % 2 ? 'assistant' : 'user', 'x'.repeat(n), m.id, i)); return id; }, run = id => compact(t.env, u, id, false, false, 0, false, 40);
  assert.equal(await run(chat([...Array(4).fill(100), ...Array(12).fill(20000)])), false, 'the old part is tiny: nothing to win'); assert.equal(await run(chat([...Array(12).fill(20000), ...Array(12).fill(5000)])), true, 'the old part is most of it');
  assert.equal(await run(chat(Array(40).fill(50))), false); assert.equal(await run(chat(Array(42).fill(50))), true); fm.close();
});

// ลำดับบล็อกตามที่ Claude แคช: tools → system → messages · จุดที่ทำเครื่องหมายไว้เท่านั้นที่ถูกเก็บ และค้นย้อนได้ 20 บล็อกจากแต่ละจุด
const claudeCache = () => { const store = new Set(); return b => {
  const all = []; const add = (tag, { cache_control: c, ...y }) => all.push({ s: tag + JSON.stringify(y), c: !!c });
  (b.tools || []).forEach(x => add('T', x)); (b.system || []).forEach(x => add('S', x)); b.messages.forEach(m => (Array.isArray(m.content) ? m.content : [{ type: 'text', text: m.content }]).forEach(p => add(m.role, p)));
  let k = '', n = 0; const pre = all.map(x => ({ k: k += '\n' + x.s, n: n += x.s.length, c: x.c })); let got = 0;
  pre.forEach((x, j) => { if (x.c) for (let q = j; q >= 0 && q > j - 20; q--) if (store.has(pre[q].k)) { got = Math.max(got, pre[q].n); break; } }); pre.forEach(x => x.c && store.add(x.k));
  return { total: n, got, marks: pre.filter(x => x.c).length };
}; };
const claudeSSE = (res, blocks = [{ type: 'text', text: 'ok' }]) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); const w = e => res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`); w({ type: 'message_start', message: { usage: { input_tokens: 10, output_tokens: 1 } } });
  blocks.forEach((b, index) => { w({ type: 'content_block_start', index, content_block: b.type === 'text' ? { type: 'text', text: '' } : { type: 'tool_use', id: b.id, name: b.name, input: {} } }); w({ type: 'content_block_delta', index, delta: b.type === 'text' ? { type: 'text_delta', text: b.text } : { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } }); w({ type: 'content_block_stop', index }); });
  w({ type: 'message_delta', delta: { stop_reason: blocks.some(b => b.type !== 'text') ? 'tool_use' : 'end_turn' }, usage: { output_tokens: 3 } }); w({ type: 'message_stop' }); res.end(); };

test('a long coding session over the API keeps the Claude cache: old tool results are shortened in steps, not a little on every request', async tt => {
  const fm = await fakeModel((q, res) => claudeSSE(res)), t = await makeEnv({ K: 'k' }); tt.after(() => fm.close()); addModel(t.DB, { name: 'Claude Long', provider: 'anthropic', base_url: fm.url, cost_in: 1, cost_out: 2 });
  const { key } = await keyFor(t), look = claudeCache(), tools = [0, 1, 2, 3].map(i => ({ type: 'function', function: { name: 'tool_' + i, description: 'd'.repeat(900), parameters: { type: 'object', properties: {} } } }));
  const msgs = [{ role: 'system', content: 'rules '.repeat(3000) }, { role: 'user', content: 'fix the project' }], seen = []; let big = 0;
  for (let i = 0; i < 44; i++) {
    t.DB.raw.exec('DELETE FROM rate'); const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'claude-long', messages: msgs, tools }, headers: { authorization: 'Bearer ' + key } }); assert.equal(r.status, 200); await r.text(); await Promise.all(t.ctx.pending.splice(0));
    const b = fm.hits.at(-1).body, s = look(b); assert.ok(s.marks <= 4, 'at most 4 markers, got ' + s.marks); seen.push(s); if (JSON.stringify(b).includes('"[old] ')) big++;
    if (seen.length > 1) assert.ok(s.got >= 18000, 'never less than the system text, turn ' + i);
    const calls = [0, 1, 2, 3].map(j => ({ id: `c${i}_${j}`, type: 'function', function: { name: 'tool_' + j, arguments: `{"n":${i}}` } })); msgs.push({ role: 'assistant', content: 'step ' + i, tool_calls: calls }, ...calls.map((c, j) => ({ role: 'tool', tool_call_id: c.id, content: `${i}.${j} ` + 'line of a file '.repeat(j % 2 ? 40 : 500) })));
  }
  const late = seen.slice(-big), share = late.reduce((n, x) => n + x.got, 0) / late.reduce((n, x) => n + x.total, 0), moved = late.filter(x => x.got < x.total * .7).length;
  assert.ok(big > 8, 'the session was long enough to shorten old results: ' + big); assert.ok(share > .85, 'share from cache once shortening has begun: ' + share.toFixed(2)); assert.ok(moved <= Math.ceil(big / 6), `${moved} of ${big} requests read much again`);
});

test('slimSteps: the trim point depends only on what is already there, the last 6 rounds stay whole, and short sessions are left alone', () => {
  const make = n => [{ role: 'user', content: 'q' }, ...Array.from({ length: n }, (_, i) => [{ role: 'assistant', content: '', tool_calls: [{ id: 't' + i }] }, { role: 'tool', tool_call_id: 't' + i, content: i + 'x'.repeat(20000) }]).flat()];
  let last = null, moves = 0; for (let n = 8; n < 60; n++) { const m = make(n), a = slimSteps(m), cut = m.filter(x => x.content.startsWith?.('[old]')).length; assert.ok(m.slice(-12).every(x => !x.content.startsWith('[old]'))); assert.ok(n - 6 - cut <= 9, 'not left long for ever'); if (last !== null && cut !== last) moves++; last = cut; if (cut) assert.equal(a.at(-1), 't' + (cut - 1)); assert.ok(a.length <= 2); }
  assert.ok(moves >= 5 && moves <= 8, 'moves in steps: ' + moves); assert.deepEqual(slimSteps(make(5)), []);
});

test('one chat answer with many tool steps on Claude: every step reads the question and what came before it from the cache, and old results are shortened in one go', async tt => {
  let n = 0; const fm = await fakeModel((q, res) => claudeSSE(res, ++n <= 9 ? [{ type: 'text', text: `step ${n} ` }, { type: 'tool_use', id: 'tu' + n, name: 'read_account_file', input: { file_id: 1, sheet: 'part ' + n } }] : [{ type: 'text', text: 'done' }]));
  const t = await makeEnv({ K: 'k' }); tt.after(() => fm.close()); const m = addModel(t.DB, { name: 'Claude Chat', provider: 'anthropic', api_model: 'claude-test', base_url: fm.url, cost_in: 1, cost_out: 2 }), u = await t.user({ balance: 500 });
  assert.equal((await t.json('/api/files', { method: 'POST', cookie: u.cookie, body: { name: 'notes.md', kind: 'doc', data: { md: 'a line of the notes\n'.repeat(800) } } })).status, 200);
  const r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'read the notes again and again '.repeat(200), model_id: m.id } }); assert.equal(r.status, 200); await r.text(); await Promise.all(t.ctx.pending.splice(0));
  const look = claudeCache(), seen = fm.hits.filter(h => h.body.tools?.length).map(h => ({ ...look(h.body), cut: (JSON.stringify(h.body).match(/\[old\] /g) || []).length })), loop = seen.slice(1);
  assert.ok(seen.length >= 6, 'tool steps: ' + seen.length); assert.ok(seen.every(s => s.marks <= 4)); assert.ok(loop.at(-1).cut >= 3, 'old results were shortened');
  const share = loop.reduce((a, x) => a + x.got, 0) / loop.reduce((a, x) => a + x.total, 0), least = Math.min(...loop.map(x => x.got)); assert.ok(least >= seen[0].total, 'the question is always read from cache: ' + least);
  assert.ok(share > .7, 'share from cache: ' + share.toFixed(2)); assert.ok(new Set(loop.map(x => x.cut)).size <= 2, 'shortened in one go, not a little at every step');
});

test('a cache write is counted as the provider reports it: not more tokens on the bill, and no long-context price for a request that is not long', async tt => {
  const fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const e of [{ type: 'message_start', message: { usage: { input_tokens: 3, cache_creation_input_tokens: 200000, cache_read_input_tokens: 15000, output_tokens: 1 } } }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'ok' } }, { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { input_tokens: 3, cache_creation_input_tokens: 200000, cache_read_input_tokens: 15000, output_tokens: 1000 } }, { type: 'message_stop' }]) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`); res.end(); });
  const t = await makeEnv({ K: 'k' }); tt.after(() => fm.close()); const m = addModel(t.DB, { name: 'Claude Count', provider: 'anthropic', base_url: fm.url, cost_in: 10, cost_out: 50 }), { u, key } = await keyFor(t);
  t.DB.raw.prepare('UPDATE models SET cost_cache=1, cost_cache_write=12.5, long_k=272, long_in=2, long_out=1.5 WHERE id=?').run(m.id);
  const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'claude-count', messages: [{ role: 'user', content: 'x'.repeat(320000) }] }, headers: { authorization: 'Bearer ' + key } }), d = await r.json(); await Promise.all(t.ctx.pending.splice(0));
  assert.ok(JSON.stringify(fm.hits[0].body).includes('"ttl":"1h"'), 'the one-hour cache is in use'); assert.equal(d.usage.prompt_tokens, 215003); assert.equal(d.usage.prompt_tokens_details.cached_tokens, 15000);
  const row = t.DB.raw.prepare('SELECT tokens_in,tokens_cache,tokens_out,cost FROM usage WHERE user_id=? ORDER BY id DESC').get(u.id);
  assert.deepEqual([row.tokens_in, row.tokens_cache, row.tokens_out], [200003, 15000, 1000]); assert.ok(Math.abs(row.cost - (3 * 10 + 200000 * 12.5 + 15000 * 1 + 1000 * 50) / 1e6) < 1e-6, 'cost ' + row.cost);
});
