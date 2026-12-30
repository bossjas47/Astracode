// ทดสอบการย่อบทสนทนายาวของ Kyber Harness (agent.js): นับ token จริง · รูปไม่นับเป็นตัวอักษร · ไม่ย่อซ้ำรอบติดกัน · สรุปไม่ได้ก็ไม่ทิ้งงาน
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runAgent, compact, capImages } = require('../agent');

const PNG = 'data:image/png;base64,', pic = n => ({ type: 'image_url', image_url: { url: PNG + 'A'.repeat(n) } });
const enc = s => new TextEncoder().encode(s), tools = [{ type: 'function', function: { name: 'read_file', parameters: { type: 'object', properties: { path: { type: 'string' } } } } }];
const text = m => typeof m.content === 'string' ? m.content : (m.content || []).map(p => p.text || '').join(' ');
// ผู้ให้บริการปลอม: คิด token ตามขนาดจริง (rate ต่อตัวอักษร · รูปละ 1,500) · out(n) = ผลเครื่องมือรอบที่ n · sum(model) = คำตอบของผู้สรุป (null = ล้ม)
function world({ rate = 1, rounds = 6, sum = () => 'สรุปงานเก่า', models = ['chatgpt-6.2-sol', 'claude-sonnet-5.6'], sig = false } = {}) {
  const w = { asked: [], sizes: [], seen: [], list: 0 }; let n = 0;
  w.fetch = async (url, init) => {
    if (url.endsWith('/models')) { w.list++; return { ok: true, json: async () => ({ data: models.map(m => typeof m === 'string' ? { id: m, ok: 100 } : m) }) }; }
    const b = JSON.parse(init.body);
    if (b.stream === false) { w.asked.push(b); const s = sum(b.model); return s == null ? { ok: false, status: 500, json: async () => ({}) } : { ok: true, json: async () => ({ choices: [{ message: { content: s }, finish_reason: 'stop' }] }) }; }
    let pics = 0; const chars = JSON.stringify(b.messages, (k, v) => typeof v === 'string' && v.startsWith(PNG) ? (pics++, '') : v).length, tok = Math.round(chars * rate + pics * 1500);
    w.sizes.push(tok); w.seen.push(b); n++;
    const ev = [...(sig ? [{ choices: [{ delta: { reasoning_content: 'คิด ' + n } }] }, { choices: [{ delta: { reasoning_signature: 'sig' + n } }] }] : []),
      n < rounds ? { choices: [{ delta: { tool_calls: [{ index: 0, id: 'c' + n, type: 'function', function: { name: 'read_file', arguments: `{"path":"f${n}.txt"}` } }] } }] } : { choices: [{ delta: { content: 'เสร็จแล้ว' } }] }, { choices: [], usage: { prompt_tokens: tok, completion_tokens: 5 } }];
    return { ok: true, status: 200, body: (async function* () { yield enc(ev.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('') + 'data: [DONE]'); })() };
  };
  return w;
}
const go = async (w, o = {}) => { const ev = [], messages = o.messages || [{ role: 'system', content: 's' }, { role: 'user', content: 'ทำงานนี้ให้หน่อย' }]; await runAgent({ base: 'http://x/v1', key: 'k', model: 'claude-opus-5.6', tools, verifyGate: false, fetchImpl: w.fetch, onEvent: e => ev.push(e), retryWaits: [1], callTool: async () => 'ok', ...o, messages }); return { ev, messages, info: ev.filter(e => e.type === 'info').map(e => e.text) }; };
const thai = n => 'ก'.repeat(n);

test('pictures do not count as text: a short conversation with large screenshots is never shortened', async () => {
  const w = world({ rounds: 9 }); let k = 0;
  const { info } = await go(w, { callTool: async () => ({ text: 'หน้าเว็บ ' + ++k, images: [PNG + 'A'.repeat(400000)] }) });
  assert.equal(w.asked.length, 0, 'no summary was asked for'); assert.equal(w.sizes.length, 9); assert.ok(!info.some(t => /ย่อ/.test(t)));
});

test('real tokens decide: Claude is shortened after 200K, a model with cheap old text goes on to 300K', async () => {
  const run = async model => { const w = world({ rounds: 7 }), r = await go(w, { model, callTool: async () => thai(55000) }); return { ...r, w }; };
  const c = await run('claude-opus-5.6'); assert.equal(c.w.asked.length, 1); assert.ok(Math.max(...c.w.sizes) < 270e3, 'at most one round over the point'); assert.ok(c.w.sizes.at(-1) < 200e3);
  assert.ok(c.info.some(t => /บทสนทนายาว 2\d\dK token/.test(t)) && c.info.some(t => /^ย่อแล้ว เหลือ \d+K token$/.test(t)), 'the customer is told');
  const d = await run('deepseek-4.1-flash'); assert.ok(d.w.sizes.some(x => x > 260e3) && Math.max(...d.w.sizes) < 360e3 && d.w.asked.length === 1, d.w.sizes.join());
});

test('English code takes about 4 characters per token: 700K characters are not shortened for Claude', async () => {
  const w = world({ rounds: 14, rate: 0.25 }); await go(w, { callTool: async () => 'const a = 1;\n'.repeat(4200) });
  assert.equal(w.asked.length, 0); assert.ok(w.sizes.at(-1) > 170e3 && w.sizes.at(-1) < 200e3);
});

test('large files read in the last rounds do not survive whole: one shortening is enough', async () => {
  const w = world({ rounds: 12 }), { messages } = await go(w, { callTool: async () => thai(48000) });
  const after = w.sizes.findIndex((x, i) => i && x < w.sizes[i - 1]); assert.ok(after > 0 && w.sizes[after] < 110e3, 'really shorter: ' + w.sizes[after]);
  assert.ok(w.asked.length <= 3 && !w.sizes.some((x, i) => i && w.sizes[i - 1] < x * 0.6 && x > 200e3)); assert.equal(messages.at(-1).content, 'เสร็จแล้ว');
  assert.equal(messages.filter(m => m.role === 'tool' && m.content.length === 48000).at(-1).tool_call_id, 'c11', 'the newest result is whole');
});

test('the summary comes from a quick strong model; when it fails the next one is asked, Claude with light thinking', async () => {
  const w = world({ rounds: 6, sum: m => m === 'claude-sonnet-5.6' ? 'สรุปจากตัวที่สอง' : null }), { messages } = await go(w, { callTool: async () => thai(55000) });
  assert.deepEqual(w.asked.map(b => b.model), ['chatgpt-6.2-sol', 'claude-sonnet-5.6']); assert.equal(w.asked[0].reasoning_effort, undefined); assert.equal(w.asked[1].reasoning_effort, 'low');
  assert.match(text(messages[1]), /สรุปจากตัวที่สอง/);
  const x = world({ rounds: 6, models: [{ id: 'chatgpt-6.2-sol', ok: 80 }, 'claude-sonnet-5.5'] }); await go(x, { callTool: async () => thai(55000) });
  assert.deepEqual(x.asked.map(b => b.model), ['claude-sonnet-5.5'], 'an unstable model is passed over');
});

test('nobody can summarise: old outputs are trimmed instead, and it is not tried again every round', async () => {
  const w = world({ rounds: 10, sum: () => null }), { messages, info } = await go(w, { callTool: async () => thai(30000) });
  assert.ok(w.asked.length <= 3 * 2, 'asked ' + w.asked.length); assert.ok(messages.some(m => String(m.content).startsWith('[old]'))); assert.ok(info.some(t => /^ย่อแล้ว/.test(t)));
  assert.equal(messages[1].content, 'ทำงานนี้ให้หน่อย', 'nothing else is lost'); assert.equal(messages.at(-1).content, 'เสร็จแล้ว');
});

test('a refusal is not a summary, and an Uncen model summarises its own work', async () => {
  const w = world({ rounds: 6, sum: m => m === 'chatgpt-6.2-sol' ? "I'm sorry, but I can't help with that." : 'สรุปจริง' }), { messages } = await go(w, { callTool: async () => thai(55000) });
  assert.match(text(messages[1]), /สรุปจริง/); assert.ok(!/sorry/.test(text(messages[1])));
  const u = world({ rounds: 8 }); await go(u, { model: 'deepseek-uncen-pro', callTool: async () => thai(55000) }); assert.deepEqual([...new Set(u.asked.map(b => b.model))], ['deepseek-uncen-pro']); assert.equal(u.list, 0);
});

test('trimming old outputs is enough: no model is asked', async () => {
  const w = world({ rounds: 9 }); let k = 0;
  const { messages, info } = await go(w, { callTool: async () => ++k <= 4 ? thai(48000) : 'สั้น' });
  const old = [{ role: 'system', content: 's' }, { role: 'user', content: 'งาน' }]; for (let i = 0; i < 12; i++) old.push({ role: 'assistant', content: 'ขั้นที่ ' + i, tool_calls: [{ id: 'o' + i, type: 'function', function: { name: 'read_file', arguments: '{"path":"a"}' } }] }, { role: 'tool', tool_call_id: 'o' + i, content: i < 8 ? thai(50000) : 'สั้น' });
  const v = world({ rounds: 2 }), r = await go(v, { messages: old }); assert.equal(v.asked.length, 0); assert.ok(v.sizes[0] < 100e3); assert.ok(r.info.some(t => /^ย่อแล้ว/.test(t)));
  assert.equal(r.messages.filter(m => /^ขั้นที่/.test(m.content || '')).length, 12, 'every word of the AI is still there'); assert.ok(messages.length && info);
});

test('a second shortening keeps the first request and hands over the first summary; later requests go to the summary too', async () => {
  const post = got => async b => { got.push(b); return { ok: true, json: async () => ({ choices: [{ message: { content: 'สรุปครั้งที่ ' + got.length } }] }) }; }, got = [], step = i => [{ role: 'assistant', content: 'ทำข้อ ' + i, tool_calls: [{ id: 's' + i, type: 'function', function: { name: 'bash', arguments: `{"command":"npm test ${i}"}` } }] }, { role: 'tool', tool_call_id: 's' + i, content: 'ผลข้อ ' + i }];
  const m = [{ role: 'system', content: 'sys' }, { role: 'user', content: [{ type: 'text', text: 'ทำหน้าเว็บให้เหมือนรูปนี้' }, pic(9000)] }]; for (let i = 0; i < 9; i++) m.push(...step(i));
  assert.equal(await compact({ post: post(got), model: 'm', messages: m }), true);
  assert.match(text(m[1]), /ทำหน้าเว็บให้เหมือนรูปนี้[\s\S]*สรุปครั้งที่ 1/); assert.equal(m[1].content.filter(p => p.type === 'image_url').length, 1, 'the picture of the request stays');
  assert.match(got[0].messages[1].content, /→ bash \{"command":"npm test 0"\}/, 'the log says what was run');
  m.push({ role: 'user', content: 'เปลี่ยนปุ่มเป็นสีเขียวด้วย' }); for (let i = 9; i < 18; i++) m.push(...step(i));
  assert.equal(await compact({ post: post(got), model: 'm', messages: m }), true);
  assert.match(got[1].messages[1].content, /ทำหน้าเว็บให้เหมือนรูปนี้[\s\S]*สรุปครั้งที่ 1[\s\S]*Log since then[\s\S]*สีเขียว/);
  assert.match(text(m[1]), /ทำหน้าเว็บให้เหมือนรูปนี้[\s\S]*สรุปครั้งที่ 2/); assert.equal((text(m[1]).match(/คำสั่งแรกของผู้ใช้/g) || []).length, 1); assert.equal(m[1].content.filter(p => p.type === 'image_url').length, 1);
  assert.match(text(m[1]), /คำสั่งต่อมาของผู้ใช้ \(ตัวจริง\)\]\nเปลี่ยนปุ่มเป็นสีเขียวด้วย/, 'the later request is there word for word');
  for (const t of ['เพิ่มเมนู', 'แก้ฟอนต์', 'ใส่โลโก้']) { m.push({ role: 'user', content: t }); for (let i = 0; i < 7; i++) m.push(...step(t + i)); }
  assert.equal(await compact({ post: post(got), model: 'm', messages: m }), true);
  assert.match(text(m[1]).trim(), /คำสั่งแรกของผู้ใช้ \(ตัวจริง\)\]\nทำหน้าเว็บให้เหมือนรูปนี้\n\n\[สรุปงานก่อนหน้า\]\nสรุปครั้งที่ 3\n\n\[คำสั่งต่อมาของผู้ใช้ \(ตัวจริง\)\]\nเพิ่มเมนู\n\n\[ถัดมา\]\nแก้ฟอนต์\n\n\[ถัดมา\]\nใส่โลโก้$/, 'the last three, in order');
});

test('what the model has not read yet is never summarised away', async () => {
  const big = thai(260000), w = world({ rounds: 1 }), { messages } = await go(w, { messages: [{ role: 'user', content: big }] }); assert.equal(w.asked.length, 0); assert.equal(messages[0].content, big);
  const m = [{ role: 'user', content: 'อ่านสิบไฟล์' }, { role: 'assistant', content: null, tool_calls: Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, type: 'function', function: { name: 'read_file', arguments: '{}' } })) }, ...Array.from({ length: 12 }, (_, i) => ({ role: 'tool', tool_call_id: 'p' + i, content: 'ไฟล์ ' + i }))];
  await compact({ post: async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'ส' } }] }) }), model: 'm', messages: m }); assert.equal(m.filter(x => x.role === 'tool').length, 12, 'all results of the last round are kept');
});

test('signed thinking leaves with the old text, because it only fits the text it was written after; unsigned thinking stays', async () => {
  const w = world({ rounds: 7, sig: true }); await go(w, { callTool: async () => thai(55000) });
  const cut = w.sizes.findIndex((x, i) => i && x < w.sizes[i - 1]); assert.ok(w.seen[cut - 1].messages.some(m => m.reasoning_signature)); assert.ok(!w.seen[cut].messages.some(m => m.reasoning_signature || m.reasoning_content), 'none right after shortening');
  const m = [{ role: 'user', content: 'x' }]; for (let i = 0; i < 9; i++) m.push({ role: 'assistant', content: null, reasoning_content: 'r' + i, tool_calls: [{ id: 'q' + i, type: 'function', function: { name: 'read_file', arguments: '{}' } }] }, { role: 'tool', tool_call_id: 'q' + i, content: 'y' });
  await compact({ post: async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'ส' } }] }) }), model: 'm', messages: m }); assert.equal(m.filter(x => x.reasoning_content).length, 6);
});

test('too many pictures: tool screenshots go first and several at once, the picture the user gave stays', () => {
  const shot = () => ({ role: 'user', content: [{ type: 'text', text: 'ภาพจากเครื่องมือด้านบน' }, pic(10)] }), m = [{ role: 'user', content: [{ type: 'text', text: 'ให้เหมือนรูปนี้' }, pic(10)] }, ...Array.from({ length: 5 }, shot)];
  assert.equal(capImages(m, 0), 0); assert.equal(capImages(m, 1), 4); assert.equal(m[0].content.length, 2, 'the example stays'); assert.equal(m.filter(x => Array.isArray(x.content)).length, 2); assert.ok(Array.isArray(m.at(-1).content), 'the newest screenshot stays');
});

test('the full text of the old part is kept in a file, and the model is told where; a second one is added to the first', async () => {
  const kept = [], w = world({ rounds: 12 }), { messages } = await go(w, { callTool: async (n, a) => 'เนื้อไฟล์ ' + a.path + ' ' + thai(50000), spill: async (t, i) => { kept.push(t); return `.kyber-tmp/out-${i.id}-${kept.length}.txt`; } });
  const files = [...text(messages[1]).matchAll(/\.kyber-tmp\/out-history-[\w-]+\.txt/g)].map(x => x[0]); assert.equal(files.length, w.asked.length); assert.ok(files.length >= 2 && new Set(files).size === files.length);
  assert.match(text(messages[1]), /word for word: \.kyber-tmp\/out-history-/); assert.match(kept[0], /→ read_file \{"path":"f1\.txt"\}[\s\S]*เนื้อไฟล์ f1\.txt/); assert.ok(kept[0].length > 100000, 'nothing is cut in the file');
});

test('many pictures from the user: only as many go as must', () => {
  const m = [{ role: 'user', content: [{ type: 'text', text: 'แบบ 8 รูป' }, ...Array.from({ length: 8 }, () => pic(10))] }]; assert.equal(capImages(m, 1), 3); assert.equal(m[0].content.length, 1 + 5);
});
