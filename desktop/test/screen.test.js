// ตัวคุมจอ: ด่านถามก่อน (guard.js) และลำดับการทำงาน (hands.js) กับเครื่องจำลอง · ของจริงบน Windows: test/win
const { test } = require('node:test'), assert = require('node:assert'), { EventEmitter } = require('events');
const { riskOf, ofName, cardIn, canAllowAll } = require('../guard'), { makeHands, keyCodes, readAct, findNamed, badOpen, badApp, pickApp, reserved } = require('../hands'), { makeHost, HOST_PS } = require('../screenhost');
const btn = (name, x = {}) => ({ type: 'Button', name, app: 'app', title: 'App', password: false, ...x });
test('ชื่อปุ่ม: ส่ง ลบ จ่าย ถามก่อน · คำที่แค่คล้ายไม่ถาม', () => {
  for (const [n, k] of [['Send', 'send'], ['Send message', 'send'], ['ส่งข้อความ', 'send'], ['โพสต์', 'send'], ['Publish', 'send'], ['Delete', 'delete'], ['ลบ', 'delete'], ['ลบถาวร', 'delete'], ["Don't Save", 'delete'], ['Don’t Save', 'delete'], ['ไม่บันทึก', 'delete'], ['Empty Recycle Bin', 'delete'], ['Move to trash', 'delete'], ['Buy now', 'pay'], ['ชำระเงิน', 'pay'], ['ยืนยันการโอน', 'pay'], ['Place order', 'pay'], ['Shut down', 'system'], ['ติดตั้ง', 'system'], ['🗑 Delete', 'delete']]) assert.equal(ofName(n, 'Button'), k, n);
  for (const n of ['Save', 'Sender list', 'ส่งออกเป็น PDF', 'Format Painter', 'Reset zoom', 'Remove formatting', 'Postpone', 'Calls', 'Payments', 'ล้างจาน', 'Open', 'บันทึก', 'Next', 'Transfer files', '']) assert.equal(ofName(n, 'Button'), null, n);
  assert.equal(ofName('Delete old photos and free up space on this PC', 'Text'), null); assert.equal(ofName('Delete', 'Edit'), null);
});
test('riskOf: ปุ่มยืนยันดูจากชื่อหน้าต่าง · Enter ในโปรแกรมแชต · ช่องรหัสผ่าน · เลขบัตร', () => {
  assert.equal(riskOf(['CLICK', 1, 1], { el: btn('OK') }), null); assert.equal(riskOf(['CLICK', 1, 1], { el: btn('Yes', { title: 'Delete File' }) }).kind, 'delete'); assert.equal(riskOf(['CLICK', 1, 1], { el: btn('ใช่', { title: 'ลบไฟล์' }) }).kind, 'delete');
  const line = { type: 'Edit', name: '', app: 'LINE', title: 'LINE', password: false }, gmail = { type: 'Edit', name: 'Message Body', app: 'chrome', title: 'Compose - Gmail - Google Chrome', password: false };
  assert.equal(riskOf(['KEY', 'enter'], { focus: line }).kind, 'send'); assert.equal(riskOf(['TYPE', 'สวัสดี\n'], { focus: line }).kind, 'send'); assert.equal(riskOf(['TYPE', 'สวัสดี'], { focus: line }), null); assert.equal(riskOf(['KEY', 'ctrl+enter'], { focus: gmail }).kind, 'send');
  assert.equal(riskOf(['KEY', 'enter'], { focus: { ...line, name: 'Search' } }), null); assert.equal(riskOf(['KEY', 'enter'], { focus: { type: 'Edit', app: 'EXCEL', title: 'Book1 - Excel', name: 'A1' } }), null); assert.equal(riskOf(['KEY', 'enter'], { focus: { type: 'Edit', app: 'chrome', title: 'online shopping - Google Search', name: '' } }), null);
  assert.equal(riskOf(['TYPE', 'x'], { focus: { ...line, password: true } }).kind, 'login'); assert.equal(riskOf(['TYPE', '4111 1111 1111 1111'], {}).kind, 'pay'); assert.equal(cardIn('โทร 0812345678 เลขที่ 1234567890123'), false);
  assert.equal(riskOf(['KEY', 'delete'], { focus: { type: 'ListItem', app: 'explorer', title: 'Pictures', name: 'a.jpg' } }).kind, 'delete'); assert.equal(riskOf(['KEY', 'delete'], { focus: { type: 'Edit', app: 'notepad', title: 'a', name: '' } }), null);
  assert.equal(riskOf(['KEY', 'delete'], { focus: { type: 'Pane', app: 'soffice.bin', title: 'Untitled 1 — LibreOffice Writer', name: '' } }), null); assert.equal(riskOf(['KEY', 'shift+delete'], { focus: { type: 'ListItem', app: 'explorer', title: 'Pictures', name: 'a.jpg' } }).kind, 'delete');
  assert.equal(riskOf(['CLICK', 1, 1], { el: null, said: 'pay' }).kind, 'pay'); assert.equal(riskOf(['CLICK', 1, 1], { el: null, said: 'constructor' }), null); assert.equal(riskOf(['KEY', 'win+r'], {}).kind, 'system');
  assert.ok(canAllowAll('send')); for (const k of ['delete', 'pay', 'login', 'system']) assert.ok(!canAllowAll(k)); const r = riskOf(['CLICK', 1, 1], { el: btn('Send') }); assert.match(r.what, /กด "Send" ใน App/); assert.match(r.en, /Press "Send" in App/);
});
test('ปุ่ม คำสั่ง และการเปิดโปรแกรม', () => {
  assert.deepEqual(keyCodes('ctrl+shift+s'), [17, 16, 83]); assert.deepEqual(keyCodes('ctrl++'), [17, 187]); assert.deepEqual(keyCodes('F5'), [116]); assert.throws(() => keyCodes('ctrl+foo')); assert.throws(() => keyCodes('a+b')); assert.throws(() => keyCodes(''));
  assert.ok(reserved(keyCodes('alt+ctrl+space'))); assert.ok(reserved(keyCodes('ctrl+alt+esc'))); assert.ok(!reserved(keyCodes('ctrl+space')));
  assert.deepEqual(readAct(['CLICK', 5, 6]), { k: 'CLICK', x: 5, y: 6 }); assert.equal(readAct({ action: 'click', name: ' Save ' }).name, 'Save'); assert.equal(readAct(['TYPE', 'a', 'b']).text, 'a b');
  for (const t of ['C:\\a\\b.ps1', '\\\\srv\\x', '//srv/x', 'powershell', 'C:\\Windows\\System32\\cmd.exe', 'a.lnk', 'file:///c:/a', 'ms-msdt:x']) assert.ok(badOpen(t), t); for (const t of ['notepad', 'excel.exe', 'https://a.co/app.js', 'C:\\Users\\me\\งาน.xlsx']) assert.ok(!badOpen(t), t);
});
test('findNamed: ตรงคำก่อน · ซ้ำหลายจุดไม่เดา', () => {
  const it = [{ type: 'Button', name: 'Save', x: 10, y: 10 }, { type: 'MenuItem', name: 'Save As…', x: 50, y: 50 }, { type: 'ListItem', name: 'Row', x: 1, y: 100 }, { type: 'ListItem', name: 'Row', x: 1, y: 200 }];
  assert.equal(findNamed(it, 'save').item.x, 10); assert.equal(findNamed(it, 'Save as').item.x, 50); assert.match(findNamed(it, 'Row').err, /2 จุด/); assert.match(findNamed(it, 'Nope').err, /ไม่เจอ/);
});
// เครื่องจำลอง: จอ 2560x1440 (ภาพที่ AI เห็น 1280x720)
function rig(o = {}) {
  const did = [], asked = [], app = [], s = { stop: false, answer: 'no', user: [], under: {}, focus: null, ...o };
  const host = { call: async (op, ...a) => { did.push([op, ...a]); return ['']; }, size: async () => ({ W: 2560, H: 1440 }), settle: async () => { did.push(['settle']); return {}; }, shot: async () => ({ w: 1280, h: 720, W: 2560, H: 1440, bright: s.bright ?? 90, image: 'data:x' }), user: async () => s.user.shift() || { quiet: -1, far: 0, diff: 0 }, at: async (x, y) => (s.at ? s.at(x, y) : null), focus: async () => (typeof s.focus === 'function' ? s.focus() : s.focus), text: async t => { did.push(['text', t]); }, elements: async () => s.els || '', fg: async () => s.fg ? s.fg() : ({ id: s.win ? s.win() : String(did.filter(d => d[0] === 'open').length), title: '' }), apps: async () => s.apps || [], open: async t => { if (s.noOpen?.(t)) throw new Error('not found'); did.push(['open', t]); } };
  const h = makeHands({ host, stopped: () => s.stop, confirm: async (q, x) => { asked.push(q); s.task = x.task; return typeof s.answer === 'function' ? s.answer(q) : s.answer; }, app: { away: () => { app.push('away'); return app.length === 1; }, back: v => { app.push('back ' + v); } }, bar: { through: v => did.push(['through', v]), dodge: v => { if (s.dodge) did.push(['dodge', v]); }, letGo: async () => did.push(['letGo']) }, capture: async () => 'data:other', wait: async () => {}, now: (() => { let t = 0; return () => t += 20; })() });
  return { h, did, asked, app, s, ops: () => did.filter(d => !['settle', 'base', 'begin'].includes(d[0])) };
}
test('hands: พิกัดคูณสเกลจอ · แถบปล่อยคลิกทะลุระหว่างกด · คืนหน้าต่างเมื่อไม่ hold', async () => {
  const r = rig(), x = await r.h.run([{ action: 'click', x: 100, y: 50 }, { action: 'type', text: 'hi' }, { action: 'key', keys: 'ctrl+s' }]);
  assert.deepEqual(r.ops(), [['through', true], ['click', 200, 100, 'l', 1], ['through', false], ['letGo'], ['text', 'hi'], ['letGo'], ['keys', '17,83']]); assert.equal(x.log.length, 3); assert.deepEqual(r.app, ['away', 'back true']);
  const q = rig(); await q.h.run([['CLICK', 1, 1]], { hold: true }); assert.deepEqual(q.app, ['away']); await q.h.done(false); assert.deepEqual(q.app, ['away', 'back false']);
});
test('hands: แถบหลบก่อนตรวจว่าใต้เมาส์คืออะไร และหลบอีกครั้งหลังอนุญาต', async () => {
  const r = rig({ answer: 'yes', at: () => { r.did.push(['at']); return { type: 'Button', name: 'Delete', app: 'x', title: 'X' }; } }); r.s.dodge = 1; await r.h.run([{ action: 'click', x: 100, y: 50 }]);
  assert.deepEqual(r.did.filter(d => ['dodge', 'at', 'click'].includes(d[0])).map(d => d[0] + (d[0] === 'dodge' ? (d[1] ? '+' : '-') : '')), ['dodge+', 'at', 'dodge+', 'at', 'click', 'dodge-']);
});
test('hands: หน้าต่างย่อยที่ไม่มีช่องพิมพ์บังอยู่: เคล็ดลับปิดให้ อย่างอื่นหยุดให้ AI ดูครั้งเดียว', async () => {
  const r = rig({ fg: () => r.did.some(d => d[0] === 'keys') ? { id: '1', title: 'Writer' } : { id: '2', title: 'Tip of the Day: 1/224', dialog: true } }), x = await r.h.run([{ action: 'type', text: 'hi' }]); assert.deepEqual(r.ops().filter(d => ['keys', 'text'].includes(d[0])), [['keys', '27'], ['text', 'hi']]); assert.match(x.log[0], /✓/);
  const q = rig({ fg: () => ({ id: '9', title: 'Update available', dialog: true }) }), y = await q.h.run([{ action: 'type', text: 'hi' }, { action: 'key', keys: 'enter' }]); assert.match(y.log.join(), /Update available/); assert.ok(!q.ops().some(d => ['text', 'keys'].includes(d[0])));
  await q.h.run([{ action: 'type', text: 'hi' }]); assert.ok(q.ops().some(d => d[0] === 'text'));
  const f = rig({ fg: () => ({ id: '9', title: 'Save As', dialog: true }), focus: { type: 'Edit', name: 'File name:' } }); await f.h.run([{ action: 'type', text: 'a.docx' }]); assert.ok(f.ops().some(d => d[0] === 'text'));
});
test('hands: ไม่อนุญาต = ไม่กด และข้อที่เหลือไม่ทำ · อนุญาตทั้งงานใช้ได้เฉพาะส่ง', async () => {
  const r = rig({ at: () => btn('Delete') }), x = await r.h.run([{ action: 'click', x: 1, y: 1 }, { action: 'type', text: 'after' }], { task: 'T' }); assert.equal(r.ops().length, 0); assert.match(x.log[0], /ไม่อนุญาต/); assert.equal(r.s.task, 'T');
  const allowed = new Set(), y = rig({ at: () => btn('Send'), answer: 'all' }); await y.h.run([{ action: 'click', x: 1, y: 1 }, { action: 'click', x: 1, y: 1 }], { allowed }); assert.equal(y.asked.length, 1); assert.ok(allowed.has('send'));
  const z = rig({ at: () => btn('Delete'), answer: 'all' }), al = new Set(); await z.h.run([{ action: 'click', x: 1, y: 1 }, { action: 'click', x: 1, y: 1 }], { allowed: al }); assert.equal(z.asked.length, 2); assert.equal(al.size, 0);
});
test('hands: ของใต้เมาส์เปลี่ยนระหว่างรออนุญาต = ไม่กด', async () => {
  let n = 0; const r = rig({ at: () => btn(n++ ? 'Pay' : 'Send'), answer: 'yes' }), x = await r.h.run([{ action: 'click', x: 1, y: 1 }]); assert.equal(r.ops().filter(o => o[0] === 'click').length, 0); assert.match(x.log[0], /เปลี่ยน/);
  let m = 0; const v = rig({ at: () => (m++ ? null : btn('Send')), answer: 'yes' }); await v.h.run([{ action: 'click', x: 1, y: 1 }]); assert.equal(v.ops().filter(o => o[0] === 'click').length, 0);
});
test('hands: รหัสผ่านไม่ถูกส่งไปโชว์ในคำถาม', async () => {
  const r = rig({ focus: { type: 'Edit', name: '', app: 'chrome', title: 'Login', password: true } }); await r.h.run([{ action: 'type', text: 'hunter2' }]); assert.equal(r.asked[0].kind, 'login'); assert.ok(!JSON.stringify(r.asked[0]).includes('hunter2')); assert.ok(!r.did.some(d => d[0] === 'text'));
});
test('hands: หยุดทั้งแอป หยุดงานนี้ และผู้ใช้กำลังใช้เมาส์', async () => {
  const r = rig({ stop: true }); await assert.rejects(r.h.run([['CLICK', 1, 1]]), /หยุด/);
  const ac = new AbortController(), q = rig({ at: () => { ac.abort(); return null; } }), x = await q.h.run([{ action: 'click', x: 1, y: 1 }, { action: 'click', x: 1, y: 1 }], { signal: ac.signal }); assert.equal(q.ops().filter(o => o[0] === 'click').length, 1); assert.match(x.log.at(-1), /หยุดแล้ว/);
  const u = rig({ user: [{ quiet: 100, far: 40, diff: 0 }, { quiet: 500, far: 40, diff: 0 }, { quiet: 1500, far: 40, diff: 5000 }] }), y = await u.h.run([{ action: 'click', x: 1, y: 1 }]); assert.equal(u.ops().length, 0); assert.match(y.log[0], /ผู้ใช้เพิ่งใช้เครื่องเอง/);
  const w = rig({ user: [{ quiet: 100, far: 40, diff: 0 }, { quiet: 1500, far: 40, diff: 10 }] }); await w.h.run([{ action: 'click', x: 1, y: 1 }]); assert.equal(w.ops().filter(o => o[0] === 'click').length, 1);
});
test('hands: กดตามชื่อ · จอดำใช้ภาพทางอื่น · เกิน 10 ข้อตัด', async () => {
  const r = rig({ els: 'WINDOW|App\nButton|Save|400|300' }); await r.h.run([{ action: 'click', name: 'Save' }]); assert.deepEqual(r.ops()[1], ['click', 400, 300, 'l', 1]);
  assert.equal((await rig({ bright: 0 }).h.run([['SCREEN']])).image, 'data:other'); const m = rig(); await m.h.run(Array.from({ length: 14 }, () => ({ action: 'move', x: 1, y: 1 }))); assert.equal(m.ops().filter(o => o[0] === 'move').length, 10);
  const n = rig({ els: 'WINDOW|App' }), x = await n.h.run([{ action: 'click', name: 'Gone' }, { action: 'type', text: 'no' }]); assert.equal(n.ops().length, 0); assert.match(x.log[0], /ไม่เจอ/);
});
const APPS = [['Google Chrome', 'Chrome'], ['LibreOffice', 'x\\soffice.exe'], ['LibreOffice Writer', 'x\\swriter.exe'], ['Word', 'Microsoft.Office.WINWORD.EXE.15'], ['Command Prompt', '{1AC}\\cmd.exe'], ['Terminal', 'Microsoft.WindowsTerminal_8wekyb3d8bbwe!App'], ['Calculator', 'Microsoft.WindowsCalculator_8wekyb3d8bbwe!App']].map(([name, id]) => ({ name, id }));
test('เปิดโปรแกรมจากชื่อในเมนู Start · หน้าต่างคำสั่งเปิดไม่ได้ · ไม่เจอ = หยุด ไม่พิมพ์ลงหน้าต่างอื่น', async () => {
  for (const [q, n] of [['google chrome', 'Google Chrome'], ['chrome', 'Google Chrome'], ['LibreOffice Writer', 'LibreOffice Writer'], ['libreoffice', 'LibreOffice'], ['Microsoft Word', 'Word'], ['calc', 'Calculator']]) assert.equal(pickApp(APPS, q)?.name, n, q); assert.equal(pickApp(APPS, 'chrome', true), null); assert.equal(pickApp(APPS, 'photoshop'), null);
  assert.deepEqual(APPS.filter(badApp).map(a => a.name), ['Command Prompt', 'Terminal']);
  const r = rig({ apps: APPS }), x = await r.h.run([{ action: 'open', target: 'Google Chrome' }]); assert.deepEqual(r.did.find(d => d[0] === 'open'), ['open', 'shell:AppsFolder\\Chrome']); assert.match(x.log[0], /OPEN Google Chrome ✓/);
  const b = rig({ apps: APPS, noOpen: () => true }), y = await b.h.run([{ action: 'open', target: 'terminal' }, { action: 'type', text: 'x' }]); assert.match(y.log[0], /ไม่อนุญาต/); assert.equal(b.ops().length, 0);
  const n = rig({ apps: APPS, noOpen: () => true }), z = await n.h.run([{ action: 'open', target: 'photoshop' }, { action: 'type', text: 'x' }]); assert.match(z.log[0], /ไม่เจอโปรแกรม/); assert.ok(!/Command Prompt/.test(z.log[0])); assert.equal(n.ops().length, 0);
});
test('พิมพ์หลังเปิดโปรแกรม: รอจนมีช่องพิมพ์ · หน้าต่างเดิมที่มีช่องพิมพ์อยู่แล้วไม่รอ', async () => {
  let n = 0; const r = rig({ apps: APPS, focus: () => (++n < 5 ? { type: 'Pane', name: '' } : { type: 'Document', name: '' }) }); await r.h.run([{ action: 'open', target: 'Word' }, { action: 'type', text: 'บรรทัดแรก' }]); assert.ok(n >= 5); assert.ok(r.did.some(d => d[0] === 'text'));
  const q = rig({ win: () => '9', focus: { type: 'Edit', name: '' } }); await q.h.run([['SCREEN']], { hold: true }); q.did.length = 0; await q.h.run([{ action: 'type', text: 'a' }], { hold: true }); assert.ok(!q.did.slice(0, q.did.findIndex(d => d[0] === 'text')).some(d => d[0] === 'settle'));
});
test('screenhost: จับคู่คำตอบ · error · ตายแล้วเปิดใหม่ · ขนาดคำสั่งไม่เกินที่ Windows รับ', async () => {
  let made = 0, last; const spawn = () => { made++; const q = last = new EventEmitter(); q.stdout = new EventEmitter(); q.stderr = new EventEmitter(); q.stdout.setEncoding = q.stderr.setEncoding = () => {}; q.kill = () => {}; q.stdin = Object.assign(new EventEmitter(), { write: l => { const [id, op] = l.trim().split('\t'); if (op === 'die') return q.emit('exit', 1); setImmediate(() => q.stdout.emit('data', op === 'bad' ? `${id}\terr\t${Buffer.from('พัง').toString('base64')}\n` : `${id}\tok\t${op}\r\n`)); } }); setImmediate(() => q.stdout.emit('data', '0\tready\r\n')); return q; };
  const h = makeHost({ spawn }); assert.deepEqual(await Promise.all([h.call('a'), h.call('b')]), [['a'], ['b']]); await assert.rejects(h.call('bad'), /พัง/); await assert.rejects(h.call('die'), /ปิดตัว/); assert.equal(h.alive(), false); assert.deepEqual(await h.call('c'), ['c']); assert.equal(made, 2); h.close();
  assert.ok(HOST_PS.length + (HOST_PS.match(/"/g) || []).length < 32000); assert.equal(HOST_PS.split("\n'@").length, 2); // บรรทัดที่ขึ้นต้นด้วย '@ ปิดข้อความของ PowerShell ก่อนเวลา assert.ok(last);
});
