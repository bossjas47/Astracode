// คำขอที่มีรูปเยอะ (src/bigbody.js): อ่านและส่งต่อโดยไม่สร้างข้อความก้อนยักษ์ ผลต้องเหมือน JSON.parse / JSON.stringify ทุกตัว
import test from 'node:test';
import assert from 'node:assert/strict';
import { GONE_NOTE, readJson, wire } from '../src/bigbody.js';
const enc = new TextEncoder(), pic = (c, n = 50000) => 'data:image/png;base64,' + c.repeat(n);
// ส่งเป็นก้อนขนาด n ไบต์ เหมือนที่มาจากเครือข่าย (ตัดกลางตัวอักษรไทย กลางรูป กลางเครื่องหมายคำพูดได้หมด)
const req = (text, n = 65536, type = 'bytes', headers = {}) => { const b = enc.encode(text); let i = 0; return { headers: new Headers(headers), json: async () => JSON.parse(text), body: new ReadableStream({ ...(type ? { type } : {}), pull(c) { if (i >= b.length) { c.close(); c.byobRequest?.respond(0); return; } c.enqueue(b.slice(i, i += n)); } }) }; };
const codex = names => ({ model: 'm', instructions: 'ตอบสั้น "ๆ"', input: [{ role: 'user', content: [{ type: 'input_text', text: 'ทำเว็บให้เสร็จ \\ "จริง" 🙂' }] }, ...[...names].flatMap((c, i) => [{ type: 'function_call', call_id: 'c' + i, name: 'view_image', arguments: `{"path":"${c}.png"}` }, { type: 'function_call_output', call_id: 'c' + i, output: [{ type: 'input_text', text: 'รูปที่ ' + i }, { type: 'input_image', image_url: pic(c) }] }])] });
const seen = b => b.input.flatMap(x => Array.isArray(x.output) ? x.output : []).filter(p => p.type === 'input_image').map(p => p.image_url.at(-1)).join('');

test('readJson gives the same object as JSON.parse for any chunk size: pictures in all three shapes, escaped slashes, a picture inside a text inside a text', async () => {
  const inner = JSON.stringify({ image: pic('Q'), note: 'ภาพ' }), long = 'ข้อความยาว "มีเครื่องหมาย" '.repeat(3000);
  const body = { ...codex('ABC'), messages: [{ role: 'user', content: [{ type: 'text', text: long }, { type: 'image_url', image_url: { url: pic('D'), detail: 'high' } }, { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'E'.repeat(60000) } }] }, { role: 'assistant', content: null, tool_calls: [{ id: 'x', type: 'function', function: { name: 'edit', arguments: inner } }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', content: [{ type: 'image', source: { type: 'base64', data: 'F/+'.repeat(20000) } }] }] }] };
  const texts = [JSON.stringify(body), JSON.stringify(body, null, 2), JSON.stringify(body).replaceAll('/', '\\/')];
  for (const text of texts) for (const [n, type] of [[65536, 'bytes'], [997, null], [262144, 'bytes'], [4096, null]]) assert.deepEqual(await readJson(req(text, n, type)), body, `chunk ${n}`);
  assert.deepEqual(await readJson(req('{"a":"สั้น"}', 3)), { a: 'สั้น' }); assert.deepEqual(await readJson(req('[1,2]', 65536, 'bytes', { 'content-length': '5' })), [1, 2]);
  for (const bad of ['{"model":"m","input":"' + 'y'.repeat(70000), '', JSON.stringify(body).slice(0, -5)]) await assert.rejects(readJson(req(bad)), SyntaxError);
});

test('readJson keeps only the newest pictures above the limit, in big steps so that the start of the conversation stays the same, and never drops the newest one', async () => {
  const keep = 500220, read = (names, n) => readJson(req(JSON.stringify(codex(names)), n), keep); // รูปละ 50,022 ไบต์ → 10 รูปพอดี
  assert.equal(seen(await read('ABCDEFGHIJ')), 'ABCDEFGHIJ');
  let first = null; for (const [names, want] of [['ABCDEFGHIJK', 'FGHIJK'], ['ABCDEFGHIJKLMNO', 'FGHIJKLMNO'], ['ABCDEFGHIJKLMNOP', 'KLMNOP']]) for (const n of [1000, 65536, 400000]) {
    const b = await read(names, n), full = codex(names); assert.equal(seen(b), want, names + ' ' + n);
    assert.equal(b.input.length, full.input.length); assert.equal(b.input[0].content[0].text, full.input[0].content[0].text); assert.equal(b.instructions, full.instructions);
    const cut = b.input.filter(x => x.output?.[1]?.text === GONE_NOTE); assert.equal(cut.length, names.length - want.length); assert.ok(cut.every(x => x.output[1].type === 'input_text' && x.output[0].text.startsWith('รูปที่ ')));
    if (want === 'FGHIJK' && n === 1000) first = JSON.stringify(b.input); if (want === 'FGHIJKLMNO') assert.ok(JSON.stringify(b.input).startsWith(first.slice(0, -1)), 'same start');
  }
  const one = await readJson(req(JSON.stringify({ messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: pic('Z', 900000) } }] }] })), keep); assert.equal(one.messages[0].content[0].image_url.url.length, 900022);
  // Anthropic: ช่อง data เปลี่ยนเป็นข้อความทั้งชิ้น · รูปใน tool_result ก็ด้วย
  const src = c => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: c.repeat(200000) } }), c = await readJson(req(JSON.stringify({ messages: [{ role: 'user', content: [src('A'), { type: 'tool_result', tool_use_id: 'x', content: [src('B')] }, src('C')] }] })), keep);
  assert.deepEqual(c.messages[0].content[0], { type: 'text', text: GONE_NOTE }); assert.deepEqual(c.messages[0].content[1].content, [{ type: 'text', text: GONE_NOTE }].slice(0, c.messages[0].content[1].content[0].type === 'text' ? 1 : 0)); assert.equal(c.messages[0].content[2].source.data.at(-1), 'C');
});

test('wire sends exactly the bytes of JSON.stringify: pictures, long texts that need escaping, Thai, empty and missing values', () => {
  const same = b => { const w = wire(b), want = JSON.stringify(b); assert.deepEqual(Buffer.from(typeof w === 'string' ? enc.encode(w) : w).equals(Buffer.from(want)), true); return typeof w; };
  assert.equal(same({ model: 'm', messages: [{ role: 'user', content: 'สวัสดี' }], a: undefined, n: null }), 'string');
  const mixed = [{ type: 'text', text: 'ไทย "x" \n\u2028 🙂' }, { type: 'image_url', image_url: { url: pic('A') } }, { type: 'image_url', image_url: { url: 'data:image/svg+xml;utf8,<svg a="b">' + 'ก'.repeat(30000) } }, { type: 'text', text: 'plain'.repeat(9000) }];
  assert.equal(same({ model: 'm', messages: [{ role: 'system', content: 'a'.repeat(50000) }, { role: 'user', content: mixed }, { role: 'assistant', content: null, tool_calls: [{ id: '1', function: { name: 'f', arguments: '{"a":"' + 'b'.repeat(40000) + '"}' } }] }], stream: true, x: undefined }), 'object');
  assert.equal(same({ input: [{ role: 'user', content: [{ type: 'input_image', image_url: pic('B') }] }, { type: 'function_call_output', output: [{ type: 'input_image', image_url: pic('C') }] }] }), 'object');
  assert.equal(same({ system: [{ type: 'text', text: 'ก' }], messages: [{ role: 'user', content: [{ type: 'tool_result', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'Zz/+='.repeat(9000) } }] }] }] }), 'object');
});
