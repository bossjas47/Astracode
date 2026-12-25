// /v1 ของเสริม: Self-Heal (ลองโมเดลเดิมซ้ำเมื่อคำตอบพัง ไม่คิดเงินรอบที่พัง), Kyber Memory (จำโปรเจกต์ต่อ key), Live Dashboard + เตือนลิมิตพุ่ง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';
import { healReason } from '../src/apiplus.js';

async function setup(handler, { memory = false } = {}) {
  const fm = await fakeModel((q, res, body) => handler(q, res, body, fm));
  const t = await makeEnv({ K: 'k' });
  const m = addModel(t.DB, { name: 'Chat One', base_url: fm.url, cost_in: 1, cost_out: 2 });
  const u = await t.user(), plan = addPlan(t.DB, { name: 'Paid', price: 100, limit_4h: 1000, limit_week: 1000, api_limit: 1, models: [m.id] });
  t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  const kid = t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at,memory) VALUES (?,?,?,?,?,?) RETURNING id').get(u.id, 'k', await sha(key), key.slice(0, 14), Date.now(), memory ? 1 : null).id;
  const v1 = async body => { const r = await t.call('/v1/chat/completions', { method: 'POST', body, headers: { authorization: 'Bearer ' + key } }); const txt = await r.text(); await Promise.all(t.ctx.pending); let d; try { d = JSON.parse(txt); } catch { d = txt; } return { status: r.status, d, h: r.headers, txt }; };
  return { t, fm, m, u, key, kid, v1 };
}
const sysOf = b => JSON.stringify(b.messages?.filter(x => x.role === 'system') || b.system || '');

test('healReason spots empty answers, broken tool JSON and drift into Chinese', () => {
  assert.equal(healReason({ content: '' }), 'empty');
  assert.equal(healReason({ content: '', reasoning: 'hmm' }), 'empty_after_thinking');
  assert.equal(healReason({ content: '', finish: 'length' }), null);
  assert.equal(healReason({ content: '', finish: 'content_filter' }), null);
  assert.equal(healReason({ toolCalls: [{ function: { name: 'x', arguments: '{"a":' } }] }), 'tool_bad_json');
  assert.equal(healReason({ content: '好的，我来帮你修复这个问题。首先我们需要检查配置文件，然后再看看日志输出的内容是否正常，最后确认一下依赖的版本是否正确以及环境变量有没有设置好的问题。', hist: [{ role: 'user', content: 'ช่วยแก้บั๊กนี้หน่อย' }] }), 'wrong_language');
  assert.equal(healReason({ content: '好的，我来帮你修复这个问题。首先我们需要检查配置文件，然后再看看日志输出的内容是否正常，最后确认一下依赖的版本是否正确以及环境变量有没有设置好的问题。', hist: [{ role: 'user', content: '帮我修复' }] }), null, 'user wrote Chinese');
  assert.equal(healReason({ content: 'ok fine' }), null);
});

test('Self-Heal (non-stream): an empty answer is retried on the same model, the broken try is not billed', async () => {
  let n = 0;
  const { t, v1, m } = await setup((q, res, b, fm) => { n++; fm.sse(res, n === 1 ? '' : 'fixed answer'); });
  const r = await v1({ model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(r.status, 200); assert.equal(r.d.choices[0].message.content, 'fixed answer');
  assert.equal(r.d.kyber_heal.retries, 1); assert.equal(r.h.get('x-kyber-heal'), '1'); assert.equal(n, 2);
  assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM usage WHERE model_id=? AND units>0').get(m.id).n, 1, 'only the good answer counts');
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM events WHERE kind='heal'").get().n, 1);
});

test('Self-Heal (stream): an upstream error before any output is retried on the same model', async () => {
  let n = 0;
  const { v1 } = await setup((q, res, b, fm) => { n++; if (n === 1) { res.writeHead(500); return res.end('boom'); } fm.sse(res, 'stream ok'); });
  const r = await v1({ model: 'chat-one', stream: true, messages: [{ role: 'user', content: 'hi' }] });
  assert.match(r.txt, /stream ok/); assert.equal(n, 2);
});

test('Kyber Memory: off by default; on a key it learns the project and adds notes to later requests', async () => {
  const sys = 'You are Claude Code.\nWorking directory: /home/me/shop-app\n';
  const off = await setup((q, res, b, fm) => fm.sse(res, 'ok'));
  for (let i = 0; i < 4; i++) await off.v1({ model: 'chat-one', messages: [{ role: 'system', content: sys }, { role: 'user', content: 'q' + i }] });
  assert.ok(off.fm.hits.every(h => !sysOf(h.body).includes('kyber_memory')), 'off by default');
  const on = await setup((q, res, b, fm) => fm.sse(res, /maintain short project notes/.test(sysOf(b)) ? '- Shop app in Next.js, cart bug fixed in cart.ts' : 'ok'), { memory: true });
  for (let i = 0; i < 3; i++) await on.v1({ model: 'chat-one', messages: [{ role: 'system', content: sys }, { role: 'user', content: 'q' + i }] });
  const row = on.t.DB.raw.prepare('SELECT name,summary,reqs FROM key_memory WHERE key_id=?').get(on.kid);
  assert.equal(row.name, 'shop-app'); assert.match(row.summary, /cart bug/); assert.equal(row.reqs, 3);
  await on.v1({ model: 'chat-one', messages: [{ role: 'system', content: sys }, { role: 'user', content: 'next' }] });
  assert.match(sysOf(on.fm.hits.at(-1).body), /kyber_memory[\s\S]*cart bug/);
  // ดู/ล้างผ่านหน้าเว็บ
  const view = await on.t.json(`/api/keys/${on.kid}/memory`, { cookie: on.u.cookie }); assert.equal(view.data.length, 1);
  await on.t.json(`/api/keys/${on.kid}/memory`, { method: 'DELETE', cookie: on.u.cookie });
  assert.equal(on.t.DB.raw.prepare('SELECT COUNT(*) n FROM key_memory').get().n, 0);
  // เปิด/ปิดต่อ key โดยไม่ล้างค่าอื่น
  on.t.DB.raw.prepare('UPDATE api_keys SET budget=5 WHERE id=?').run(on.kid);
  await on.t.json(`/api/keys/${on.kid}`, { method: 'PUT', cookie: on.u.cookie, body: { memory: false } });
  const k = on.t.DB.raw.prepare('SELECT memory,budget FROM api_keys WHERE id=?').get(on.kid); assert.equal(k.memory, null); assert.equal(k.budget, 5);
});

test('Live Dashboard: per-key stats, % of the weekly limit and a hot flag when one hour burns over 20%', async () => {
  const { t, u, kid, v1 } = await setup((q, res, b, fm) => fm.sse(res, 'ok'));
  await v1({ model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] });
  let d = (await t.json('/api/keys/live', { cookie: u.cookie })).data;
  assert.equal(d.keys[0].n1, 1); assert.equal(d.hourly.length, 24); assert.equal(d.keys[0].hot, false);
  t.DB.raw.prepare("INSERT INTO api_log (key_id,user_id,path,model,status,tin,tout,charge,units,ms,created_at) VALUES (?,?,?,?,200,150000,100,0,?,1000,?)").run(kid, u.id, '/v1/chat/completions', 'chat-one', 250, Date.now());
  d = (await t.json('/api/keys/live', { cookie: u.cookie })).data;
  assert.equal(d.keys[0].hot, true); assert.ok(d.keys[0].pct1 >= 25); assert.equal(d.keys[0].models[0].model, 'chat-one');
});

test('bug report: text + screenshot + device info become a support ticket with the image visible to staff', async () => {
  const t = await makeEnv({ K: 'k', SLIPS: { m: new Map(), async put(k, v) { this.m.set(k, v); }, async get(k) { const v = this.m.get(k); return v ? { body: v } : null; } } });
  const u = await t.user(), adm = await t.user({ role: 'admin' });
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  assert.equal((await t.json('/api/bugreport', { method: 'POST', cookie: u.cookie, body: { text: '' } })).status, 400);
  const r = await t.json('/api/bugreport', { method: 'POST', cookie: u.cookie, body: { text: 'ตัวหนังสือดำบนดำ\nหน้า Code', images: [png], meta: { url: '/code?p=1', app: 'เว็บ', theme: 'light', errors: ['API GET /me → 500'] } } });
  assert.equal(r.status, 200);
  const tk = t.DB.raw.prepare('SELECT subject FROM tickets WHERE id=?').get(r.data.id); assert.match(tk.subject, /^🐞 ตัวหนังสือดำบนดำ/);
  const body = t.DB.raw.prepare('SELECT body FROM ticket_msgs WHERE ticket_id=?').get(r.data.id).body;
  assert.match(body, /หน้า: \/code\?p=1/); assert.match(body, /API GET \/me → 500/);
  const img = body.match(/\/api\/img\/\d+\/bug-[\w-]+\.png/)[0];
  assert.equal((await t.call(img, { cookie: adm.cookie })).status, 200, 'staff can open the screenshot');
  const other = await t.user(); assert.equal((await t.call(img, { cookie: other.cookie })).status, 404, 'other users cannot');
});

test('stripZW: ลบลายน้ำอักษรล่องหน แต่อีโมจิครอบครัวยังอยู่', async () => {
  const { stripZW } = await import('../src/ai.js');
  assert.equal(stripZW('ok‍‍‌⁠‌‌‍‌​​‌‌'), 'ok');
  assert.equal(stripZW('def a():​\n  return 1⁠'), 'def a():\n  return 1');
  assert.equal(stripZW('👨‍👩‍👧'), '👨‍👩‍👧');
  assert.equal(stripZW('ไม่มีอะไร'), 'ไม่มีอะไร');
});

test('ต้นทางตอบข้อความปฏิเสธภาษาจีน → สลับไปโมเดลสำรอง ลูกค้าไม่เห็นข้อความจีน', async () => {
  const { t, fm, m, v1 } = await setup((q, res, body, fm) => fm.sse(res, '这条内容上游没有收下。请换一种说法，或新开一个对话后再试。'));
  const good = await fakeModel((q, res) => good.sse(res, 'สวัสดีครับ ตอบจากตัวสำรอง'));
  const fb = addModel(t.DB, { name: 'Backup', base_url: good.url, cost_in: 1, cost_out: 2 });
  t.DB.raw.prepare('UPDATE models SET fallback_id=? WHERE id=?').run(fb.id, m.id);
  t.DB.raw.prepare('INSERT INTO plan_models (plan_id, model_id) SELECT plan_id, ? FROM plan_models WHERE model_id=?').run(fb.id, m.id);
  const r = await v1({ model: 'chat-one', messages: [{ role: 'user', content: 'ทำเว็บให้หน่อย' }] });
  assert.equal(r.status, 200, r.txt);
  assert.match(r.d.choices[0].message.content, /ตัวสำรอง/);
  assert.ok(!/上游/.test(r.txt));
  assert.equal(fm.hits.length, 1, 'ไม่ลองซ้ำโมเดลเดิม (422)');
  fm.close(); good.close();
});

test('callModel: ข้อความปกติไม่โดนกั้น และข้อความปฏิเสธโยน error', async () => {
  const { UPSTREAM_REFUSAL } = await import('../src/ai.js');
  assert.ok(UPSTREAM_REFUSAL.test('这条内容上游没有收下。请换一种说法'));
  assert.ok(!UPSTREAM_REFUSAL.test('สวัสดีครับ วันนี้ช่วยอะไรได้บ้าง'));
  assert.ok(!UPSTREAM_REFUSAL.test('你好，我可以帮你写代码'));
});

test('channel ถูกปิด (503 disabled by the administrator): ไม่ลองซ้ำ สลับตัวสำรองทันที', async () => {
  const { t, fm, m, v1 } = await setup((q, res) => { res.writeHead(503, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { type: 'service_unavailable', message: 'This Channel is currently disabled by the administrator.' } })); });
  const good = await fakeModel((q, res) => good.sse(res, 'ตอบจากตัวสำรอง'));
  const fb = addModel(t.DB, { name: 'Backup2', base_url: good.url, cost_in: 1, cost_out: 2 });
  t.DB.raw.prepare('UPDATE models SET fallback_id=? WHERE id=?').run(fb.id, m.id);
  t.DB.raw.prepare('INSERT INTO plan_models (plan_id, model_id) SELECT plan_id, ? FROM plan_models WHERE model_id=?').run(fb.id, m.id);
  const t0 = Date.now(), r = await v1({ model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(r.status, 200, r.txt); assert.match(r.d.choices[0].message.content, /ตัวสำรอง/);
  assert.equal(fm.hits.length, 1, 'ยิงโมเดลที่ปิดแค่ครั้งเดียว'); assert.ok(Date.now() - t0 < 5000, 'สลับภายในไม่กี่วินาที');
  fm.close(); good.close();
});

test('maxplus ทั้งช่องล่ม (503 "MaxPlus AI is temporarily unavailable"): ไม่ลองซ้ำ สลับตัวสำรองทันที', async () => {
  const { t, fm, m, v1 } = await setup((q, res) => { res.writeHead(503, { 'content-type': 'application/json' }); res.end(JSON.stringify({ type: 'error', error: { type: 'service_unavailable', message: 'MaxPlus AI is temporarily unavailable. Please try again shortly.', code: 'service_error' } })); });
  const good = await fakeModel((q, res) => good.sse(res, 'ตอบจากตัวสำรอง'));
  const fb = addModel(t.DB, { name: 'Backup3', base_url: good.url, cost_in: 1, cost_out: 2 });
  t.DB.raw.prepare('UPDATE models SET fallback_id=? WHERE id=?').run(fb.id, m.id);
  t.DB.raw.prepare('INSERT INTO plan_models (plan_id, model_id) SELECT plan_id, ? FROM plan_models WHERE model_id=?').run(fb.id, m.id);
  const r = await v1({ model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(r.status, 200, r.txt); assert.match(r.d.choices[0].message.content, /ตัวสำรอง/);
  assert.equal(fm.hits.length, 1, 'ยิงช่องที่ล่มแค่ครั้งเดียว');
  fm.close(); good.close();
});

test('ตัวตัดวงจร /v1: เจอ error "channel ถูกปิด" ครั้งเดียว คำขอถัดไปไปตัวสำรองตั้งแต่แรก', async () => {
  const { t, fm, m, v1 } = await setup((q, res) => { res.writeHead(503, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'This Channel is currently disabled by the administrator.' } })); });
  const good = await fakeModel((q, res) => good.sse(res, 'ตอบจากตัวสำรอง'));
  const fb = addModel(t.DB, { name: 'Backup3', base_url: good.url, cost_in: 1, cost_out: 2 });
  t.DB.raw.prepare('UPDATE models SET fallback_id=? WHERE id=?').run(fb.id, m.id);
  t.DB.raw.prepare('INSERT INTO plan_models (plan_id, model_id) SELECT plan_id, ? FROM plan_models WHERE model_id=?').run(fb.id, m.id);
  await v1({ model: 'chat-one', messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(fm.hits.length, 1);
  await new Promise(r => setTimeout(r, 5200)); // หมดอายุ cache สถานะ 'ปกติ' 5 วินาที
  const r = await v1({ model: 'chat-one', messages: [{ role: 'user', content: 'hi again' }] });
  assert.match(r.d.choices[0].message.content, /ตัวสำรอง/);
  assert.equal(fm.hits.length, 1, 'ไม่ยิงตัวที่ล่มซ้ำ');
  fm.close(); good.close();
});

test('Claude channel ที่ไม่รับ temperature: ตัดออกแล้วลองใหม่ ลูกค้าได้คำตอบ', async () => {
  const t = await makeEnv({ K: 'k' }); let n = 0;
  const fm = await fakeModel((q, res, body) => { n++; if ('temperature' in body) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'One or more request parameters are not supported on this endpoint.' } })); }
    res.writeHead(200, { 'content-type': 'text/event-stream' }); const ev = (ty, d) => res.write(`event: ${ty}\ndata: ${JSON.stringify({ type: ty, ...d })}\n\n`);
    ev('message_start', { message: { usage: { input_tokens: 5 } } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'สวัสดี' } }); ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 2 } }); res.end(); });
  const m = addModel(t.DB, { name: 'Claude Test Eco', base_url: fm.url, provider: 'anthropic', cost_in: 1, cost_out: 2 });
  const u = await t.user(), plan = addPlan(t.DB, { name: 'P', price: 100, limit_4h: 1000, limit_week: 1000, api_limit: 1, models: [m.id] });
  t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'claude-test-eco', temperature: 0.2, messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } });
  const d = await r.json(); await Promise.all(t.ctx.pending);
  assert.equal(r.status, 200, JSON.stringify(d)); assert.equal(d.choices[0].message.content, 'สวัสดี'); assert.equal(n, 2);
  fm.close();
});

test('big-context requests (200K+) get a /compact tip in usage.astra; small ones do not', async () => {
  const { ctxTip, BIG_CTX } = await import('../src/api.js');
  assert.equal(ctxTip({ fresh: 1000, read: 5000, write: 0 }), null);
  assert.match(ctxTip({ fresh: 150000, read: 60000, write: 0 }), /210K input tokens[\s\S]*\/compact/);
  assert.equal(BIG_CTX, 200000);
});

test('Renamed models: the old API name (models.aka) still answers, lists, and passes a key limited to the old name', async () => {
  const { t, m, kid, v1, key } = await setup((q, res, body, fm) => fm.sse(res, 'hi'));
  t.DB.raw.prepare("UPDATE models SET name='Chat Two', aka='chat-one, chat-1' WHERE id=?").run(m.id);
  for (const name of ['chat-two', 'chat-one', 'chat-1']) { const r = await v1({ model: name, messages: [{ role: 'user', content: 'x' }] }); assert.equal(r.status, 200, name); assert.equal(r.d.model, 'chat-two'); }
  assert.equal((await v1({ model: 'chat-three', messages: [{ role: 'user', content: 'x' }] })).status === 200, false);
  const one = await t.call('/v1/models/chat-one', { headers: { authorization: 'Bearer ' + key } }); assert.equal((await one.json()).id, 'chat-two');
  t.DB.raw.prepare('UPDATE api_keys SET models=? WHERE id=?').run('chat-one', kid);
  assert.equal((await v1({ model: 'chat-two', messages: [{ role: 'user', content: 'x' }] })).status, 200, 'key limited to the old name still reaches the renamed model');
});

test('Renamed models: the key settings form gets current names, so saving it does not drop the model from the key', async () => {
  const { t, m, u, kid, v1 } = await setup((q, res, body, fm) => fm.sse(res, 'hi'));
  const limit = s => t.DB.raw.prepare('UPDATE api_keys SET models=? WHERE id=?').run(s, kid), shown = async () => (await t.json('/api/keys', { cookie: u.cookie })).data[0].models;
  limit('chat-one'); assert.equal(await shown(), 'chat-one', 'nothing renamed yet');
  t.DB.raw.prepare("UPDATE models SET name='Chat Two', aka='chat-one, chat-1' WHERE id=?").run(m.id);
  assert.equal(await shown(), 'chat-two');
  limit('chat-1,gone-model,chat-two'); assert.equal(await shown(), 'chat-two,gone-model', 'listed once; a name no model has stays as it is');
  limit('chat-one'); // แบบเดียวกับหน้าเว็บ: ติ๊กเฉพาะชื่อที่ตรงกับโมเดลปัจจุบัน แล้วส่งช่องที่ติ๊กกลับไป
  const ticked = (await shown()).split(',').filter(x => x === 'chat-two');
  assert.equal((await t.json('/api/keys/' + kid, { method: 'PUT', cookie: u.cookie, body: { budget: '5', models: ticked, use_plan: 1, ip_allow: '' } })).status, 200);
  assert.equal(t.DB.raw.prepare('SELECT models FROM api_keys WHERE id=?').get(kid).models, 'chat-two', 'still limited to the same model');
  for (const name of ['chat-two', 'chat-one']) assert.equal((await v1({ model: name, messages: [{ role: 'user', content: 'x' }] })).status, 200, name);
  limit(null); assert.equal(await shown(), null, 'a key with no limit stays that way');
});

test('413 guard counts text, not screenshot base64: a request with big images passes; really huge text is still refused', async () => {
  const { t, m, v1 } = await setup((q, res, body, fm) => fm.sse(res, 'ok'));
  t.DB.raw.prepare('UPDATE models SET vision=1 WHERE id=?').run(m.id);
  const img = 'data:image/png;base64,' + 'iVBORw0KGgo'.repeat(250000); // ~2.7MB ต่อรูป
  const r = await v1({ model: 'chat-one', messages: [{ role: 'user', content: [{ type: 'text', text: 'ดูรูปนี้' }, { type: 'image_url', image_url: { url: img } }, { type: 'image_url', image_url: { url: img } }] }] });
  assert.equal(r.status, 200, 'two screenshots (5MB of base64) are not "too long"');
  const big = await v1({ model: 'chat-one', messages: [{ role: 'user', content: 'ก '.repeat(2.1e6) }] });
  assert.equal(big.status, 413);
});
test('413 guard: Anthropic-style base64 image blocks are counted small too', async () => {
  const { histChars } = await import('../src/api.js');
  const b64 = 'iVBORw0KGgo'.repeat(300000);
  assert.ok(histChars([{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: b64 } }] }]) < 10000);
  assert.ok(histChars([{ role: 'tool', content: 'L'.repeat(60000) }]) > 60000, 'long text is still counted in full');
});

test('Kyber Boost: off by default; turned on per key it adds the quality rules after the caller system prompt, plus the design skill for visual requests', async () => {
  let last; const { t, u, kid, v1 } = await setup((q, res, body, fm) => { last = body; fm.sse(res, 'ok'); });
  await v1({ model: 'chat-one', messages: [{ role: 'system', content: 'You are Claude Code.' }, { role: 'user', content: 'fix the bug' }] });
  assert.doesNotMatch(sysOf(last), /Kyber Boost/);
  const r = await t.call('/api/keys/' + kid, { method: 'PUT', cookie: u.cookie, body: { boost: true } }); assert.equal(r.status, 200);
  await v1({ model: 'chat-one', messages: [{ role: 'system', content: 'You are Claude Code.' }, { role: 'user', content: 'fix the bug' }] });
  const s = sysOf(last); assert.match(s, /Kyber Boost/); assert.ok(s.indexOf('You are Claude Code') < s.indexOf('Kyber Boost'), 'caller prompt first'); assert.doesNotMatch(s, /Skill: visual work/);
  await v1({ model: 'chat-one', messages: [{ role: 'user', content: 'Create an SVG animation of a pelican riding a bicycle' }] });
  assert.match(sysOf(last), /Skill: visual work/);
  const list = await t.json('/api/keys', { cookie: u.cookie }); assert.equal(list.data.find(x => x.id === kid).boost, 1);
});
