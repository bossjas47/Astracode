// ต้นทุน prompt cache (Kyber 3.0 งาน 1): ไม่ส่ง prompt ใหญ่ที่ล้มซ้ำเกิน 1 ครั้ง, system ของ Kyber Boost คงที่ทุกรอบ, งานตามเวลาไม่ส่งทั้งแชตซ้ำ, ผูกเซสชันกับต้นทาง Claude
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';
import { kyberBoost } from '../src/skills.js';
import { runSchedule, SCHED_HIST } from '../src/schedules.js';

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
