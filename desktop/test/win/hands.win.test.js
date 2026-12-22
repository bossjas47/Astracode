// เทสต์บน Windows จริง (GitHub Actions: .github/workflows/desktop-win-test.yml): เมาส์ คีย์บอร์ด ภาพจอ และด่านถามก่อน กับหน้าต่างจริง
const { test, before, after } = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFile } = require('child_process');
const { makeHost } = require('../../screenhost'), { makeHands } = require('../../hands');
const skip = process.platform !== 'win32' && 'ต้องเป็น Windows', wait = ms => new Promise(r => setTimeout(r, ms));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kyber-')), LOG = path.join(dir, 'log.txt'), out = process.env.KYBER_SHOTS || dir; fs.mkdirSync(out, { recursive: true });
let form, host, hands, asked = [], answer = 'no', stop = false; const said = [];
const lines = () => fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean), saw = async (re, ms = 3000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(40)) { const l = lines().find(x => re.test(x)); if (l) return l; } return null; };
const at = async n => { const r = await hands.run([{ action: 'screenshot' }], { uia: true, hold: true }); return r.uia.items.find(i => i.name === n); };
const keep = (n, r) => fs.writeFileSync(path.join(out, n + '.jpg'), Buffer.from(r.image.split(',')[1], 'base64'));
before(async () => {
  if (skip) return; fs.writeFileSync(LOG, '');
  const f = path.join(dir, 'form.ps1'); fs.writeFileSync(f, '\ufeff' + fs.readFileSync(path.join(__dirname, 'form.ps1.txt'), 'utf8'));
  form = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', f], { env: { ...process.env, KYBER_TEST_LOG: LOG }, stdio: ['ignore', 'ignore', 'inherit'] });
  assert.ok(await saw(/^shown/, 30000), 'หน้าต่างทดสอบต้องเปิดได้');
  host = makeHost({ spawn, log: m => console.log('host:', m) });
  const t = Date.now(); await host.start(); console.log('TIME host start', Date.now() - t, 'ms');
  hands = makeHands({ host, stopped: () => stop, confirm: async q => { asked.push(q); return answer; }, tell: x => said.push(x) });
});
after(() => { form?.kill(); host?.close(); });
test('เห็นหน้าจอและรายชื่อปุ่ม', { skip }, async () => {
  const r = await hands.run([{ action: 'screenshot' }], { uia: true, hold: true }); keep('01-start', r); console.log('TIME screenshot + elements', r.ms, 'ms', r.w + 'x' + r.h, r.uia);
  for (const n of ['Save', 'Delete', 'Send', 'ส่งข้อความ', 'Load']) assert.ok(r.uia.items.some(i => i.name === n), n);
  assert.ok(r.image.length > 5000);
});
test('คลิกด้วยพิกัด และด้วยชื่อปุ่ม', { skip }, async () => {
  const s = await at('Save'), r = await hands.run([{ action: 'click', x: s.x, y: s.y }], { hold: true }); console.log('TIME one click (new)', r.ms, 'ms', r.log);
  assert.ok(await saw(/^click Save/)); assert.equal(asked.length, 0);
  fs.writeFileSync(LOG, ''); const q = await hands.run([{ action: 'click', name: 'save' }], { hold: true }); console.log('TIME click by name', q.ms, 'ms', q.log); assert.ok(await saw(/^click Save/));
});
test('พิมพ์ไทย อังกฤษ และอีโมจิ', { skip }, async () => {
  const m = await at('Memo'); assert.ok(m, 'ต้องเห็นช่องพิมพ์'); const r = await hands.run([{ action: 'click', x: m.x, y: m.y }, { action: 'type', text: 'สวัสดีครับ Hello +^%~(){} 100%\nบรรทัดสอง 🙂' }], { hold: true }); keep('02-typed', r); console.log('TIME click+type', r.ms, 'ms', r.log);
  assert.equal(await saw(/^text .*🙂$/), 'text สวัสดีครับ Hello +^%~(){} 100%\\nบรรทัดสอง 🙂');
  fs.writeFileSync(LOG, ''); await hands.run([{ action: 'key', keys: 'ctrl+end' }, { action: 'key', keys: 'ctrl+shift+home' }, { action: 'key', keys: 'backspace' }], { hold: true }); assert.equal((await saw(/^text ?$/))?.trim(), 'text'); assert.ok(lines().some(l => /^key Home, Shift, Control/.test(l)), lines().join());
});
test('ลบและส่ง: ถามก่อน ไม่อนุญาต = ไม่กด', { skip }, async () => {
  fs.writeFileSync(LOG, ''); asked = []; answer = 'no'; const d = await at('Delete');
  const r = await hands.run([{ action: 'click', x: d.x, y: d.y }, { action: 'click', name: 'Save' }], { hold: true }); await wait(300);
  assert.equal(asked[0]?.kind, 'delete'); assert.ok(!lines().some(l => /^click/.test(l)), 'ต้องไม่มีการคลิกใด ๆ: ' + lines()); assert.match(r.log[0], /ไม่อนุญาต/);
  asked = []; await hands.run([{ action: 'click', name: 'ส่งข้อความ' }], { hold: true }); assert.equal(asked[0]?.kind, 'send'); assert.ok(!lines().some(l => /^click/.test(l)));
  asked = []; answer = 'yes'; await hands.run([{ action: 'click', name: 'Delete' }], { hold: true }); assert.ok(await saw(/^click Delete/)); assert.equal(asked.length, 1);
  asked = []; answer = 'all'; const allowed = new Set(); await hands.run([{ action: 'click', name: 'Send' }, { action: 'click', name: 'Send' }], { hold: true, allowed }); assert.equal(asked.length, 1); answer = 'no';
});
test('ช่องรหัสผ่าน: ถามก่อนพิมพ์', { skip }, async () => {
  asked = []; answer = 'no'; fs.writeFileSync(LOG, ''); const p = await at('Password'); assert.ok(p); await hands.run([{ action: 'click', x: p.x, y: p.y }, { action: 'type', text: 'secret' }], { hold: true });
  assert.equal(asked[0]?.kind, 'login'); assert.equal(asked[0].text, ''); assert.ok(!lines().some(l => /^pw/.test(l)));
});
test('ลาก เลื่อน ดับเบิลคลิก คลิกขวา', { skip }, async () => {
  fs.writeFileSync(LOG, ''); const s = await at('Save'), box = { x: s.x + 470, y: s.y + 125 };
  const r = await hands.run([{ action: 'drag', x: box.x - 60, y: box.y, x2: box.x + 60, y2: box.y + 10 }, { action: 'scroll', x: box.x, y: box.y, amount: 3 }, { action: 'double_click', x: box.x, y: box.y }, { action: 'right_click', x: s.x, y: s.y }], { hold: true }); console.log('TIME drag+scroll+double+right', r.ms, 'ms', r.log);
  await wait(200); const l = lines(); console.log(l); assert.ok(l.some(x => /^down/.test(x)) && l.some(x => /^up/.test(x))); assert.ok(l.includes('double')); assert.ok(l.includes('right Save')); assert.ok(l.some(x => /^wheel -/.test(x)));
});
test('รอจนของที่โหลดช้าขึ้นมา แล้วกดตามชื่อได้ในชุดเดียว', { skip }, async () => {
  fs.writeFileSync(LOG, ''); const r = await hands.run([{ action: 'click', name: 'Load' }, { action: 'click', name: 'Ready' }], { hold: true }); keep('03-ready', r); console.log('TIME load+ready', r.ms, 'ms', r.log); assert.ok(await saw(/^click Ready/));
});
test('กดหยุดกลางชุด: ข้อที่เหลือไม่ทำ', { skip }, async () => {
  fs.writeFileSync(LOG, ''); const p = hands.run([{ action: 'wait', ms: 1500 }, { action: 'click', name: 'Save' }], { hold: true }); await wait(300); stop = true; const r = await p; stop = false; assert.ok(!lines().some(l => /^click/.test(l))); assert.match(r.log.join(), /หยุดแล้ว/);
});
test('เปิดโปรแกรม', { skip }, async () => {
  const r = await hands.run([{ action: 'open', target: 'notepad' }], { hold: true, uia: true }); keep('04-notepad', r); console.log('TIME open notepad', r.ms, 'ms', r.log, r.uia.window, r.uia.items.slice(0, 8)); assert.match(r.log[0], /✓/); execFile('taskkill', ['/im', 'notepad.exe', '/f'], () => {});
});
test('เวลาเทียบกับวิธีเดิม', { skip }, async () => {
  const U32 = `Add-Type -TypeDefinition 'using System;using System.Runtime.InteropServices;public class U{[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();[DllImport("user32.dll")]public static extern bool SetCursorPos(int x,int y);[DllImport("user32.dll")]public static extern void mouse_event(uint f,uint x,uint y,int d,UIntPtr e);}';[U]::SetProcessDPIAware()|Out-Null;`;
  const ps = script => new Promise((ok, no) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true, timeout: 20e3 }, (e, so) => e ? no(e) : ok(so)));
  await wait(500); const s = await at('Save'), sizes = await host.size(), k = sizes.W / Math.min(1280, sizes.W), X = Math.round(s.x * k), Y = Math.round(s.y * k), o = [], n = [];
  for (let i = 0; i < 5; i++) { const t = Date.now(); await wait(400); await ps(U32 + `[U]::SetCursorPos(${X},${Y})|Out-Null;[U]::mouse_event(2,0,0,0,[UIntPtr]::Zero);[U]::mouse_event(4,0,0,0,[UIntPtr]::Zero)`); await wait(250); await wait(600); o.push(Date.now() - t); }
  for (let i = 0; i < 5; i++) n.push((await hands.run([{ action: 'click', x: s.x, y: s.y }], { hold: true })).ms);
  const four = (await hands.run([1, 2, 3, 4].map(() => ({ action: 'click', x: s.x, y: s.y })), { hold: true })).ms, med = a => a.sort((x, y) => x - y)[2];
  console.log('TIME old click (without its screenshot)', o, 'median', med(o)); console.log('TIME new click (with screenshot)', n, 'median', med(n)); console.log('TIME new 4 clicks', four);
  assert.ok(med(n) < med(o), 'ต้องเร็วกว่าเดิม');
});
