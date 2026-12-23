// โมเดลคิดเงินต่อ request (แบบเดียวกับ Claude Sonnet 5 Request / Kimi K3 Request / GLM 5.3 Flash Request บน production)
// ครอบ 2 ทาง: แชตบนเว็บที่มีรอบเรียกเครื่องมือ และ /v1/chat/completions ที่ Kyber Harness ใช้
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, readSSE, sha } from './helpers.mjs';

const ART = { title: 'หน้าเว็บ', html: '<html><body><h1>ok</h1></body></html>' };
// ต้นทางแบบ OpenAI: เรียกเครื่องมือ 1 ครั้ง
const oaTool = (res, name, args) => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.write('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] }) + '\n\n');
  res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); res.write('data: [DONE]\n\n'); res.end();
};
// ต้นทางแบบ Anthropic: ข้อความ หรือเรียกเครื่องมือ 1 ครั้ง
const anth = (res, { text, tool }) => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  const ev = (n, d) => res.write(`event: ${n}\ndata: ${JSON.stringify({ type: n, ...d })}\n\n`);
  ev('message_start', { message: { usage: { input_tokens: 10 } } });
  if (tool) {
    ev('content_block_start', { index: 0, content_block: { type: 'tool_use', id: 'toolu_1', name: tool.name, input: {} } });
    ev('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(tool.args) } });
    ev('content_block_stop', { index: 0 });
  } else {
    ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
    ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } });
  }
  ev('message_delta', { delta: { stop_reason: tool ? 'tool_use' : 'end_turn' }, usage: { output_tokens: 5 } }); ev('message_stop', {}); res.end();
};
// โมเดล 2 แบบตามที่ตั้งไว้บน production
const SHAPES = {
  kimi: { provider: 'openai', api_model: 'kimi-k3', effort: 'kimi', tools: 'on', req_cost: 0.1309, tool: res => oaTool(res, 'artifact', ART), text: (fm, res) => fm.sse(res, 'เสร็จ') },
  sonnet: { provider: 'anthropic', api_model: 'claude-sonnet-5', effort: 'anthropic', tools: null, req_cost: 0.1309, tool: res => anth(res, { tool: { name: 'artifact', args: ART } }), text: (fm, res) => anth(res, { text: 'เสร็จ' }) },
};
// แพลนเหมา request (฿349 · 1,300 request · ไม่มีหน้าต่าง 4 ชม.) + โมเดลคิดต่อ request
async function setup(shape, plan) {
  const s = SHAPES[shape]; let fm; fm = await fakeModel((req, res, body) => plan(fm, res, body, s));
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Req ' + shape, provider: s.provider, api_model: s.api_model, base_url: fm.url, effort: s.effort });
  t.DB.raw.prepare("UPDATE models SET bill='request', req_cost=?, req_price=?, tools=? WHERE id=?").run(s.req_cost, s.req_cost * 3, s.tools, m.id);
  const p = addPlan(t.DB, { models: [m.id], limit_4h: 1300, limit_week: 1300, price: 349, api_limit: 1 });
  t.DB.raw.prepare('UPDATE plans SET count_req=1, use_4h=0 WHERE id=?').run(p.id);
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const used = () => t.DB.raw.prepare('SELECT COALESCE(SUM(units),0) units, ROUND(COALESCE(SUM(cost),0),4) cost, COUNT(*) n FROM usage WHERE user_id=? AND model_id=?').get(u.id, m.id);
  return { t, m, u, fm, s, used, p };
}

for (const shape of Object.keys(SHAPES)) {
  test(`web chat on a per-request model (${shape}): a tool round and the final answer are two upstream calls = 2 requests off the plan, cost = 2 flat fees`, async () => {
    let n = 0;
    const { t, m, u, fm, s, used } = await setup(shape, (fm, res, body, s) => (++n === 1 ? s.tool(res) : s.text(fm, res)));
    const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ทำหน้าเว็บ', model_id: m.id } }));
    await Promise.all(t.ctx.pending);
    assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /\[\[art:1\|1\|หน้าเว็บ\]\][\s\S]*เสร็จ/, 'tool ran and the answer followed');
    assert.equal(fm.hits.length, 2);
    const tools = fm.hits[0].body.tools, names = tools.map(x => x.function?.name || x.name);
    assert.ok(names.includes('artifact'), 'the model got real tool definitions');
    if (shape === 'kimi') assert.ok(['enabled', 'disabled'].includes(fm.hits[0].body.thinking?.type), 'Kimi-style thinking switch is always sent');
    else { assert.equal(fm.hits[0].url, '/messages'); assert.ok(fm.hits[1].body.messages.some(x => Array.isArray(x.content) && x.content.some(p => p.type === 'tool_result')), 'tool result went back in Anthropic format'); }
    const us = used(); assert.equal(us.units, 2); assert.equal(us.cost, +(s.req_cost * 2).toFixed(4));
    const me = (await t.json('/api/me', { cookie: u.cookie })).data;
    assert.equal(me.usage.req.left, 1298); assert.equal(me.usage.req.lim, 1300);
    fm.close();
  });

  test(`Kyber Harness path (/v1/chat/completions, ${shape}): tool calls come back in OpenAI format, each call is 1 request, the plan stops at 0 left`, async () => {
    let n = 0;
    const { t, m, u, fm, used, p } = await setup(shape, (fm, res, body, s) => (++n === 1 ? s.tool(res) : s.text(fm, res)));
    const key = 'sk-kyber-' + Math.random().toString(36).slice(2, 12);
    t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
    const slug = (await t.json('/v1/models', { headers: { authorization: 'Bearer ' + key } })).data.data.find(x => x.name === m.name || x.id)?.id;
    const v1 = async body => { const r = await t.call('/v1/chat/completions', { method: 'POST', body, headers: { authorization: 'Bearer ' + key } }); const text = await r.text(); await Promise.all(t.ctx.pending); return { status: r.status, text }; };
    const tools = [{ type: 'function', function: { name: 'write_file', description: 'write', parameters: { type: 'object', properties: { path: { type: 'string' } } } } }];
    const msgs = [{ role: 'user', content: 'สร้างไฟล์' }];
    const r1 = await v1({ model: slug, stream: true, messages: msgs, tools }); assert.equal(r1.status, 200, r1.text);
    const ch = r1.text.split('\n').filter(l => l.startsWith('data: ') && !l.includes('[DONE]')).map(l => JSON.parse(l.slice(6)));
    const tc = ch.flatMap(c => c.choices?.[0]?.delta?.tool_calls || []);
    assert.equal(tc.find(x => x.function?.name)?.function.name, 'artifact'); assert.deepEqual(JSON.parse(tc.map(x => x.function?.arguments || '').join('')), ART);
    assert.equal(ch.map(c => c.choices?.[0]?.finish_reason).filter(Boolean).at(-1), 'tool_calls');
    const r2 = await v1({ model: slug, stream: false, messages: [...msgs, { role: 'assistant', content: null, tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'artifact', arguments: JSON.stringify(ART) } }] }, { role: 'tool', tool_call_id: 'call_1', content: 'ok' }], tools });
    assert.equal(r2.status, 200, r2.text); assert.equal(JSON.parse(r2.text).choices[0].message.content, 'เสร็จ');
    assert.equal(used().units, 2, 'two calls = two requests'); assert.equal(used().n, 2);
    t.DB.raw.prepare('UPDATE plans SET limit_week=2, limit_4h=2 WHERE id=?').run(p.id);
    const r3 = await v1({ model: slug, messages: msgs }); assert.equal(r3.status, 429, 'out of requests: refused before reaching the upstream'); assert.equal(fm.hits.length, 2);
    fm.close();
  });
}

test('a per-request model answering 502 (like Opus 5.5 Pure on 8 Dec): the fallback answers, the error is logged for the admin, the customer pays for one answer only', async () => {
  const bad = await fakeModel((req, res) => { res.writeHead(502, { 'content-type': 'text/plain' }); res.end('error code: 502\n'); });
  const good = await fakeModel((req, res) => good.sse(res, 'จากตัวสำรอง'));
  const t = await makeEnv({ K: 'k' }); await t.json('/api/version');
  const fb = addModel(t.DB, { name: 'Backup', base_url: good.url }), m = addModel(t.DB, { name: 'Pure', base_url: bad.url, fallback_id: fb.id });
  t.DB.raw.prepare("UPDATE models SET bill='request', req_cost=0.0262 WHERE id=?").run(m.id);
  const p = addPlan(t.DB, { models: [m.id, fb.id], limit_4h: 1e6, limit_week: 1e6, price: 299 });
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: m.id } }));
  await Promise.all(t.ctx.pending);
  assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /จากตัวสำรอง/);
  const err = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='error' AND model_id=?").all(m.id);
  assert.equal(err.length, 1); assert.match(err[0].detail, /upstream 502/);
  assert.equal(bad.hits.length, 2, 'a bad gateway is retried once, then the fallback takes over (was 4 tries, ~14 s of waiting)');
  assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM usage WHERE user_id=? AND tokens_out>0').get(u.id).n, 1, 'one paid answer');
  bad.close(); good.close();
});

test('admin alerts: with no Discord, LINE or push device the alert is emailed to the admins (max 6 an hour) and logged; with a working Discord webhook no email is sent', async () => {
  const t = await makeEnv({ RESEND_KEY: 'r' }); await t.json('/api/version');
  t.DB.raw.exec("INSERT OR REPLACE INTO settings (key,value) VALUES ('api2_guard','0')"); // แบบเดิม: เตือนทุกครั้งที่โมเดลเริ่ม error (แบบใหม่อยู่ใน supply.test.mjs)
  const adm = await t.user({ role: 'admin', email: 'boss@kyber.dev' }); await t.user({ email: 'cust@x.dev' });
  const mails = [], hooks = [], real = globalThis.fetch;
  globalThis.fetch = async (url, o) => { if (String(url).includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return new Response('{}'); } if (String(url).includes('discord.test')) { hooks.push(JSON.parse(o.body)); return new Response(null, { status: 204 }); } return real(url, o); };
  try {
    const { notify, event } = await import('../src/billing.js');
    const got = await notify(t.env, '⚠️ ทดสอบ <b>เตือน</b> จาก someone@customer.dev');
    assert.equal(got.mail, 1); assert.equal(mails.length, 1); assert.equal(mails[0].to, adm.email, 'admins only, never customers');
    assert.match(mails[0].html, /&lt;b&gt;เตือน/, 'alert text is escaped in the email'); assert.match(mails[0].html, /\/admin"/);
    const log = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='notify' ORDER BY id DESC").get().detail;
    assert.match(log, /^mail:1 · /); assert.doesNotMatch(log, /customer\.dev/, 'email domains are cut from the log');
    // โมเดล error ครั้งแรก = เตือนเอง (ทางเดียวกับที่ Opus 5.5 Pure ล่มแล้วไม่มีใครรู้)
    const m = addModel(t.DB, { name: 'Pure', base_url: 'http://x' });
    await event(t.env, 'error', m.id, 'upstream 502: error code: 502');
    assert.equal(mails.length, 2); assert.match(mails[1].html, /Pure \(#\d+\) ตอบไม่ได้/);
    for (let i = 0; i < 6; i++) await notify(t.env, 'ซ้ำ ' + i);
    assert.equal(mails.length, 6, 'hourly cap on alert emails');
    assert.match(t.DB.raw.prepare("SELECT detail FROM events WHERE kind='notify' ORDER BY id DESC").get().detail, /^ไม่ถึงใคร · /, 'an alert nobody received is visible in the log');
    t.DB.raw.exec('DELETE FROM rate'); t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('alert_discord','https://discord.test/hook')").run();
    const g2 = await notify(t.env, 'ผ่าน Discord'); assert.equal(g2.discord, 1); assert.equal(g2.mail, 0); assert.equal(hooks.length, 1); assert.equal(mails.length, 6);
  } finally { globalThis.fetch = real; }
});

test('hourly job: a model with 10+ errors and no successful answer in the last hour raises a "model down" alert, once per 6 hours; 3 to 9 errors wait for the morning summary; a model that still answers is not reported', async () => {
  const t = await makeEnv({ RESEND_KEY: 'r' }); await t.json('/api/version');
  await t.user({ role: 'admin' }); const u = await t.user();
  const fb = addModel(t.DB, { name: 'Backup', base_url: 'http://x' }), dead = addModel(t.DB, { name: 'Dead Pure', base_url: 'http://x', fallback_id: fb.id }), quiet = addModel(t.DB, { name: 'Quiet', base_url: 'http://x' }), flaky = addModel(t.DB, { name: 'Flaky', base_url: 'http://x' });
  const now = Date.now(), ins = t.DB.raw.prepare("INSERT INTO events (kind,model_id,detail,created_at) VALUES ('error',?,?,?)");
  for (let i = 0; i < 10; i++) { ins.run(dead.id, 'upstream 502: error code: 502', now - 60e3 * (i + 1)); if (i < 3) ins.run(quiet.id, 'upstream 502: error code: 502', now - 60e3 * (i + 1)); ins.run(flaky.id, 'upstream 429', now - 60e3 * (i + 1)); }
  t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,10,5,0,0,0.01,?,'chat')").run(u.id, flaky.id, now - 30e3);
  const mails = [], real = globalThis.fetch;
  globalThis.fetch = async (url, o) => { if (String(url).includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return new Response('{}'); } throw new TypeError('offline'); }; // ช่วงตี 5 งานรายชั่วโมงไปอ่านราคาจริงของผู้ให้บริการด้วย จึงกันไม่ให้ออกเน็ต และนับเฉพาะแจ้งเตือนโมเดลล่ม
  try {
    const { cron } = await import('../src/jobs.js');
    await cron(t.env); const down = () => mails.filter(x => /โมเดลล่ม/.test(x.html));
    assert.equal(down().length, 1, JSON.stringify(mails.map(x => x.subject)));
    assert.match(down()[0].html, /Dead Pure \(#\d+\) error 10 ครั้ง[\s\S]*ลูกค้าถูกสลับไป Backup/); assert.doesNotMatch(down()[0].html, /Flaky/);
    const later = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='later'").all().map(x => x.detail).filter(x => /โมเดลล่ม/.test(x)); assert.equal(later.length, 1); assert.match(later[0], /โมเดลล่ม: Quiet \(#\d+\) error 3 ครั้ง/);
    assert.equal(mails.filter(x => /error พุ่ง/.test(x.html)).length, 0, 'the hourly error spike is part of the morning summary now');
    await cron(t.env); assert.equal(down().length, 1, 'not repeated within 6 hours');
  } finally { globalThis.fetch = real; }
});
