// ไฟล์แนบต้องใช้ได้ทั้งแชต: หลุดจากหน้าต่างประวัติแล้ว AI ยังรู้ว่ามีและเปิดได้ · ไฟล์ยาวในข้อความเก่าไม่เปลี่ยนตามคำถาม (cache ไม่หลุด) · Python ได้ไฟล์จริง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, makeEnv, readSSE } from './helpers.mjs';
import { attTool, filesOf, olderFiles, olderNote, shortenFiles } from '../src/attach.js';
import { leakFilter } from '../src/ai.js';

const sse = (res, d, end = 'stop') => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end('data: ' + JSON.stringify({ choices: [{ delta: d, finish_reason: end }], usage: { prompt_tokens: 10, completion_tokens: 2 } }) + '\n\ndata: [DONE]\n\n'); };
const call = (name, args) => ({ tool_calls: [{ index: 0, id: 'c' + name, type: 'function', function: { name, arguments: JSON.stringify(args) } }] });
const r2 = () => { const store = new Map(); return { store, put: async (k, v) => { store.set(k, typeof v === 'string' ? v : new Uint8Array(v)); }, get: async k => { const v = store.get(k); return v === undefined ? null : { body: v, json: async () => JSON.parse(v), arrayBuffer: async () => v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) }; }, delete: async () => {}, list: async () => ({ objects: [] }) }; };
async function setup(reply, model = {}) {
  const seen = [], fm = await fakeModel((q, res, body) => { seen.push(body); reply(res, body, seen.length); }), SLIPS = r2(), t = await makeEnv({ K: 'k', SLIPS });
  const m = addModel(t.DB, { name: 'M', base_url: fm.url, ...model }); t.DB.raw.prepare('UPDATE models SET tools=?, cats=? WHERE id=?').run(model.tools || 'on', model.cats || null, m.id);
  const plan = addPlan(t.DB, { price: 0, models: [m.id] }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const chat = async contents => { const id = Number(t.DB.raw.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,?)').run(u.id, 'x', Date.now()).lastInsertRowid); for (const [i, c] of contents.entries()) t.DB.raw.prepare('INSERT INTO messages (chat_id,role,content,created_at) VALUES (?,?,?,?)').run(id, i % 2 ? 'assistant' : 'user', c, Date.now()); return id; };
  const send = async (chat_id, text, body = {}) => readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, chat_id, text, ...body } }));
  return { t, m, u, fm, seen, SLIPS, chat, send };
}
const talk = n => Array.from({ length: n }, (_, i) => i % 2 ? 'ตอบ ' + i : 'ถาม ' + i), text = x => typeof x.content === 'string' ? x.content : x.content.map(c => c.text || '').join(''), sys = b => b.messages.filter(x => x.role === 'system').map(text).join('\n');
const ZID = '0123456789abcdef', ZIP = `[[file:proj.zip]]\n[zip: 2 ไฟล์ข้อความ] [[zipref:${ZID}]]\nรายชื่อไฟล์ (AI เปิดอ่านเองได้):\nproj/main.py · 24 ตัวอักษร\nproj/README.md · 3 ตัวอักษร\n[[/file]]`;

test('files attached long ago: the AI is told they exist and can open every one of them', async () => {
  const steps = [['read_file', { path: 'main.py' }], ['read_file', { path: 'สัญญา.txt' }], ['read_file', { path: 'b.csv' }], ['grep_files', { pattern: 'ค่าปรับ|hello-from' }], ['read_file', { path: 'gone.txt' }]];
  const s = await setup((res, body, n) => steps[n - 1] ? sse(res, call(...steps[n - 1]), 'tool_calls') : sse(res, { content: 'เสร็จ' }));
  s.SLIPS.store.set(`zip/${s.u.id}/${ZID}.json`, JSON.stringify({ 'proj/main.py': 'print("hello-from-zip")', 'proj/README.md': '# x' }));
  const inside = 'ข้อ 1 ค่าปรับวันละ 500 บาท\nตัวอย่างข้อความ [[file:ไม่ใช่ไฟล์]] ในเอกสาร\nจบ'; // เนื้อหาไฟล์ที่มีเครื่องหมายของเราเอง ต้องไม่ถูกนับเป็นไฟล์
  const id = await s.chat([`แก้โปรเจกต์นี้\n\n${ZIP}`, 'ได้ครับ', `สองไฟล์\n\n[[file:สัญญา.txt]]\n${inside}\n[[/file]]\n\n[[file:b.csv]]\na,b\n1,2\n[[/file]]`, 'ครับ', `ผล\n\n[[file:out.pdf]]\n[ไฟล์ที่ Python สร้าง · 12 KB] [[pyfile:${ZID}]]\n[[/file]]`, 'ครับ', ...talk(90)]);
  const ev = await s.send(id, 'แก้ main.py ต่อ'); assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /เสร็จ/);
  const first = s.seen[0], msgs = first.messages.filter(x => x.role !== 'system'), note = text(msgs[0]);
  assert.match(note, /^\[Note from Kyber/); assert.match(note, /- proj\.zip \(archive with 2 text files\): proj\/main\.py, proj\/README\.md\n/); assert.match(note, /- สัญญา\.txt \(\d+ characters\)/); assert.match(note, /- b\.csv \(7 characters\)/); assert.match(note, /- out\.pdf \(made earlier with Python/); assert.doesNotMatch(note, /ไม่ใช่ไฟล์/);
  assert.match(note, /\]\n\nถาม \d+$/, 'the note sits in front of the first message the model still sees'); assert.equal(text(msgs.at(-1)), 'แก้ main.py ต่อ', 'the newest message stays as the user wrote it');
  assert.ok(first.tools.some(x => x.function.name === 'read_file') && first.tools.some(x => x.function.name === 'grep_files'));
  const out = s.seen[steps.length].messages.filter(x => x.role === 'tool').map(text);
  assert.match(out[0], /hello-from-zip/); assert.match(out[1], /ค่าปรับวันละ 500/); assert.match(out[1], /จบ/); assert.match(out[2], /a,b\n1,2/); assert.match(out[3], /main\.py:1: .*hello-from-zip/); assert.match(out[3], /สัญญา\.txt:1: .*ค่าปรับ/); assert.match(out[4], /^Error: no file gone\.txt\. Files you can open: .*สัญญา\.txt/);
  // แชตถูกย่อแล้ว: หน้าต่างเลื่อน แต่รายชื่อไฟล์ยังอยู่ครบเหมือนเดิม
  await s.send(id, 'อีกข้อ'); const next = s.seen.find(b => /อีกข้อ/.test(text(b.messages.at(-1)))).messages.filter(x => x.role !== 'system'); assert.equal(text(next[0]).split(']\n\nถาม')[0], note.split(']\n\nถาม')[0]); assert.ok(next.length < msgs.length);
  s.fm.close();
});

test('files attached long ago: a short chat, another user\'s archive and models without tools', async () => {
  const s = await setup((res, body, n) => n === 1 ? sse(res, call('read_file', { path: 'main.py' }), 'tool_calls') : sse(res, { content: 'ok' })), other = await s.t.user();
  s.SLIPS.store.set(`zip/${other.id}/${ZID}.json`, JSON.stringify({ 'proj/main.py': 'secret of another user' }));
  const id = await s.chat([`x\n\n${ZIP}`, 'ok', ...talk(90)]); await s.send(id, 'อ่าน main.py'); assert.doesNotMatch(JSON.stringify(s.seen.at(-1).messages), /secret of another user/, 'the archive id of another user opens nothing');
  const short = await s.chat(['สวัสดี', 'ครับ']); await s.send(short, 'ทำอะไรได้บ้าง'); const b = s.seen.at(-1); assert.doesNotMatch(JSON.stringify(b.messages), /Note from Kyber/); assert.ok(!(b.tools || []).some(x => x.function.name === 'read_file'), 'no file tools without files');
  s.fm.close();
  const n = await setup(res => sse(res, { content: 'ok' }), { tools: 'off' }), c = await n.chat(['x\n\n[[file:a.txt]]\nhello\n[[/file]]', 'ok', ...talk(90)]); await n.send(c, 'ไฟล์เขียนว่าอะไร');
  assert.match(text(n.seen[0].messages.find(x => x.role === 'user')), /attached earlier in this chat and you can no longer see their content: a\.txt\. If you need one, say so/); assert.equal(n.seen[0].tools, undefined); n.fm.close();
});

test('an archive that left the window: the system prompt is still the one from when it was visible (the cache holds), for Uncen too', async () => {
  for (const model of [{ name: 'X Uncen', cats: 'uncen' }, { name: 'GLM 5.4' }]) {
    const run = async n => { const s = await setup(res => sse(res, { content: 'ok' }), model), id = await s.chat([`x\n\n${ZIP}`, 'ok', ...talk(n)]); await s.send(id, 'ต่อ'); s.fm.close(); return s.seen[0]; };
    const [near, gone] = await Promise.all([run(2), run(90)]); assert.equal(sys(gone), sys(near), model.name); assert.match(sys(gone), /read_file/);
    const first = b => text(b.messages.find(x => x.role === 'user')); assert.doesNotMatch(first(near), /Note from Kyber/); assert.match(first(gone), /Note from Kyber/); for (const b of [near, gone]) assert.ok(b.tools.some(x => x.function.name === 'read_file'), model.name);
  }
});

test('long file: the old message stays the same for every new question, the matching part goes to the newest message', async () => {
  const body = Array.from({ length: 4000 }, (_, i) => `บรรทัด ${i + 1} ข้อมูลทั่วไปของบริษัท รายการที่ ${i}`), mark = (i, s) => { body[i] = s; }; mark(2999, 'นโยบายคืนเงิน: ลูกค้าขอเงินคืนได้ภายใน 14 วัน'); mark(1500, 'warranty period is 36 months');
  const long = `สรุปไฟล์\n\n[[file:policy.txt]]\n${body.join('\n')}\n[[/file]]`, ask = (q, tools = true) => { const hist = [{ role: 'user', content: long }, { role: 'assistant', content: 'สรุป' }, { role: 'user', content: q }], r = shortenFiles(hist, q, tools); return { ...r, old: hist[0].content, last: hist[2].content }; };
  const a = ask('นโยบายคืนเงินกี่วัน'), b = ask('what is the warranty period'), c = ask('ขอบคุณครับ'), d = ask('นโยบายคืนเงินกี่วัน', false);
  assert.ok(a.cut && a.old.length < 40000); assert.equal(a.old, b.old); assert.equal(a.old, c.old); assert.match(a.old, /read_file/); assert.equal(a.last, 'นโยบายคืนเงินกี่วัน');
  assert.match(a.near, /ภายใน 14 วัน/); assert.match(b.near, /36 months/); assert.equal(c.near, '', 'small talk adds nothing'); assert.ok(a.near.length < 11000);
  const [, from, to] = a.near.match(/--- policy\.txt, lines (\d+)-(\d+) ---/).map(Number); assert.ok(from <= 3000 && to >= 3000, `${from}-${to}`); assert.match(attTool('read_file', { path: 'policy.txt', from_line: 3000, to_line: 3000 }, { 'policy.txt': body.join('\n') }), /14 วัน/);
  assert.match(d.old, /ภายใน 14 วัน/, 'models without tools still get the matching part in place'); assert.equal(d.near, '');
  // ข้อความปัจจุบันที่ไฟล์พอดี: ส่งเต็ม
  const now = [{ role: 'user', content: long }]; assert.deepEqual(shortenFiles(now, 'x', true), { cut: false, near: '' }); assert.equal(now[0].content, long);
});

test('long file in a real chat: tools are offered and the first part of the request is the same for two questions', async () => {
  const s = await setup(res => sse(res, { content: 'ok' })), body = Array.from({ length: 3000 }, (_, i) => `แถว ${i} ค่าใช้จ่ายทั่วไป`); body[2500] = 'รหัสลับโครงการ ZX-900 งบ 5 ล้าน';
  const id = await s.chat([`ดูไฟล์\n\n[[file:big.txt]]\n${body.join('\n')}\n[[/file]]`, 'ครับ']); await s.send(id, 'รหัสลับโครงการคืออะไร'); await s.send(id, 'ขอบคุณ');
  const [one, two] = s.seen.map(b => b.messages.filter(x => x.role !== 'system').map(text)); assert.equal(one[0], two[0]); assert.match(one.at(-1), /^รหัสลับโครงการคืออะไร\n\n\[Added by Kyber[\s\S]*ZX-900/); assert.equal(two.at(-1), 'ขอบคุณ'); assert.ok(s.seen.every(b => b.tools.some(x => x.function.name === 'read_file')));
  assert.equal(s.t.DB.raw.prepare("SELECT COUNT(*) n FROM messages WHERE content LIKE '%Added by Kyber%'").get().n, 0, 'the added part is not stored'); s.fm.close();
});

test('read_file and grep_files: a very long line can be read to the end, patterns may be regular expressions', () => {
  const one = 'x'.repeat(100000) + 'NEEDLE-7' + 'y'.repeat(50000), files = { 'data.json': one, 'src/a.js': 'let total = 1\nconst sum = total + 2', 'b/a.js': 'other' };
  const p1 = attTool('read_file', { path: 'data.json' }, files); assert.match(p1, /read on with from_char=60000/); const p2 = attTool('read_file', { path: 'data.json', from_char: 60000 }, files); assert.match(p2, /NEEDLE-7/); assert.match(p2, /from_char=120000/); assert.doesNotMatch(attTool('read_file', { path: 'data.json', from_char: 120000 }, files), /read on/);
  assert.match(attTool('grep_files', { pattern: 'needle' }, files), /data\.json:1: \(character 100000 of this long line\) x+NEEDLE-7y+$/); assert.equal(attTool('grep_files', { pattern: 'const|let' }, files).split('\n').length, 2); assert.match(attTool('grep_files', { pattern: 'total +' }, files), /a\.js:2/);
  assert.equal(attTool('grep_files', { pattern: '(a+)+$' }, { 'x.txt': 'a'.repeat(4000) + 'b' }).split(' The')[0], 'No matches.', 'a pattern that could hang is searched as plain text');
  assert.match(attTool('grep_files', { pattern: '(a|a)*$' }, { 'x.txt': 'a'.repeat(4000) + 'b' }), /too complex/, 'and the AI is told why it found nothing');
  // บรรทัดเดียวยาวมาก (JSON ที่ย่อแล้ว): regex หาเจอทุกที่ รวมรอยต่อระหว่างช่วง และรูปแบบที่ไม่เจอเลยไม่ค้าง
  const min = { 'min.json': '{"a":1,'.repeat(300000) + '"price": 1290}' }, t0 = Date.now();
  assert.match(attTool('grep_files', { pattern: '"price":\\s*\\d+' }, min), /character 2100000 of this long line/); assert.equal(attTool('grep_files', { pattern: '.*sku.*price.*' }, min), 'No matches.'); assert.equal(attTool('grep_files', { pattern: 'a.*b.*c.*zzz' }, min), 'No matches.');
  for (const at of [1790, 1799, 1800, 1999]) assert.match(attTool('grep_files', { pattern: 'id_\\d{3}' }, { 'l.txt': 'x'.repeat(at) + 'id_123' + 'x'.repeat(4000) }), new RegExp(`character ${at} of`));
  assert.ok(Date.now() - t0 < 5000, `slow search: ${Date.now() - t0} ms`);
  assert.match(attTool('read_file', { path: '/data/data.json' }, files), /^data\.json/); assert.match(attTool('read_file', { path: 'zzz/a.js' }, files), /look close: src\/a\.js, b\/a\.js/);
  assert.deepEqual(filesOf('x\n\n[[file:a]]\n1\n[[/file]]').map(f => [f.name, f.body, f.zip]), [['a', '1', null]]); assert.equal(olderNote([], true), ''); assert.deepEqual(olderFiles(undefined), []);
});

test('a stray closing tag inside tool arguments is removed, also when it is split over chunks', () => {
  const run = parts => { const f = leakFilter(), out = []; for (const p of parts) out.push(...f.push([{ index: 0, function: { arguments: p } }])); out.push(...f.rest()); return out.map(d => d.function.arguments).join(''); };
  const code = '{"code":"print(l[:260])\\nif a < b: pass"}', bad = code.replace('260])', '260</tool_calls>])');
  assert.equal(run([bad]), code); for (let i = 1; i < bad.length; i++) assert.equal(run([bad.slice(0, i), bad.slice(i)]), code, 'cut at ' + i); assert.equal(run([...bad]), code); assert.equal(run([code]), code);
  const f = leakFilter(); assert.deepEqual(f.push([{ index: 0, id: 'a', function: { name: 'x' } }]), [{ index: 0, id: 'a', function: { name: 'x' } }]);
});

test('Hunyuan: Python code reaches the page without the stray tag', async () => {
  const code = 'l = "x" * 300\nprint(l[:260])', s = await setup(res => { const a = JSON.stringify({ code }).replace('260])', '260</tool_calls>])'); res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const [i, part] of [a.slice(0, 50), a.slice(50, 55), a.slice(55)].entries()) res.write('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, ...(i ? {} : { id: 'c1', type: 'function' }), function: { ...(i ? {} : { name: 'run_python' }), arguments: part } }] } }] }) + '\n\n'); res.end('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 1, completion_tokens: 1 } }) + '\n\ndata: [DONE]\n\n'); });
  s.t.DB.raw.prepare("UPDATE models SET api_model='hy4-flash' WHERE id=?").run(s.m.id); const ev = await s.send(undefined, 'รันโค้ด'), py = ev.filter(e => e.t).map(e => e.t).join('').match(/\[\[py:([A-Za-z0-9+/=]+)\]\]/); assert.equal(Buffer.from(py[1], 'base64').toString(), code); s.fm.close();
});

test('Python called together with a tool whose answer must be read: Python waits, the other result is read first', async () => {
  let n = 0, seen = ''; const s = await setup((res, body) => { n++; res.writeHead(200, { 'content-type': 'text/event-stream' }); const w = d => res.write('data: ' + JSON.stringify({ choices: [{ delta: d }] }) + '\n\n'); if (n === 1) w({ tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'run_python', arguments: '{"code":"print(1)"}' } }, { index: 1, id: 'c2', type: 'function', function: { name: 'check_package', arguments: '{"packages":[]}' } }] }); else { seen = JSON.stringify(body?.messages || ''); w({ content: 'อ่านผลแล้ว' }); } res.end('data: [DONE]\n\n'); });
  const ev = await s.send(undefined, 'เช็กแพ็กเกจให้หน่อย'), out = ev.filter(e => e.t).map(e => e.t).join(''); assert.equal(n, 2); assert.ok(!/\[\[py:/.test(out), out); assert.match(out, /อ่านผลแล้ว/); assert.match(seen, /Not run yet: Python ends this answer/); s.fm.close();
});
