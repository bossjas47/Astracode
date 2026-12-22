// แอปตัวจริงบน Windows: กดปุ่มลัด → พิมพ์สั่งในแถบ → AI (จำลอง) คุมหน้าต่างจริง → ถามก่อนลบ → ผู้ใช้กดอนุญาต → จบงาน
const { test, before, after } = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFileSync } = require('child_process');
const { makeHost } = require('../../screenhost');
const skip = process.platform !== 'win32' && 'ต้องเป็น Windows', wait = ms => new Promise(r => setTimeout(r, ms));
const out = process.env.KYBER_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'kyber-shots-')), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kyber-app-')), LOG = path.join(dir, 'log.txt'); let form, el, host;
const lines = () => fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean), bar = () => { try { return JSON.parse(fs.readFileSync(path.join(out, 'bar.json'), 'utf8')); } catch { return {}; } };
const until = async (f, ms, what) => { for (const t = Date.now(); Date.now() - t < ms; await wait(60)) { const v = f(); if (v) return v; } assert.fail('รอไม่สำเร็จ: ' + what + ' · แถบ ' + JSON.stringify(bar()) + ' · ' + lines().slice(-5)); };
const keep = async n => { const s = await host.shot(1280, 85); fs.writeFileSync(path.join(out, n + '.jpg'), Buffer.from(s.image.split(',')[1], 'base64')); return s; };
const press = async p => { const b = bar(), x = Math.round((b.b.x + b[p][0]) * b.k), y = Math.round((b.b.y + b[p][1]) * b.k); const at = await host.at(x, y); await host.call('click', x, y, 'l', 1); await wait(300); console.log('press', p, x, y, 'under pointer:', JSON.stringify(at), '· page events', JSON.stringify(bar().evs), '· ipc', fs.existsSync(path.join(out, 'ipc.jsonl')) ? fs.readFileSync(path.join(out, 'ipc.jsonl'), 'utf8').trim().split('\n').slice(-2).join(' ') : ''); };
before(async () => {
  if (skip) return; fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(LOG, '');
  const ud = path.join(dir, 'ud'), work = path.join(dir, 'work'); fs.mkdirSync(ud); fs.mkdirSync(work); fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ key: 'sk-kyber-' + '0'.repeat(40), screenAlways: true, siteMoved: true, links: { chat: work } }));
  const f = path.join(dir, 'form.ps1'); fs.writeFileSync(f, '\ufeff' + fs.readFileSync(path.join(__dirname, 'form.ps1.txt'), 'utf8'));
  form = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', f], { env: { ...process.env, KYBER_TEST_LOG: LOG }, stdio: 'ignore' }); await until(() => lines().includes('shown'), 30000, 'หน้าต่างทดสอบ');
  host = makeHost({ spawn }); await host.start();
  const root = path.join(__dirname, '..', '..'); el = spawn(require(path.join(root, 'node_modules', 'electron')), ['--user-data-dir=' + ud, '-r', path.join(__dirname, 'hook.js'), root, '--no-sandbox'], { env: { ...process.env, KYBER_FAKE: '1', KYBER_SHOTS: out }, stdio: ['ignore', 'inherit', 'inherit'] });
});
after(() => { try { if (el) execFileSync('taskkill', ['/pid', String(el.pid), '/t', '/f']); } catch { /* ปิดไปแล้ว */ } form?.kill(); host?.close(); });
test('สั่งงานจากแถบจนจบ', { skip }, async () => {
  await wait(9000); await keep('10-app-open'); await host.call('click', 500, 420, 'l', 1); await wait(300); // ผู้ใช้กำลังใช้หน้าต่างทดสอบอยู่
  // กดปุ่มลัดซ้ำได้จนกว่าแอปจะพร้อม
  await until(() => bar().vis || (void host.call('keys', '17,18,32').catch(() => {}), false), 25000, 'แถบขึ้นหลังกด Ctrl+Alt+Space'); await wait(1200);
  await host.text('พิมพ์คำทักทาย บันทึก แล้วลบรายการ'); await until(() => /ลบรายการ/.test(bar().val || ''), 5000, 'พิมพ์ลงแถบได้'); const typed = await keep('11-bar-typed');
  const t0 = Date.now(); await host.call('keys', '13'); await until(() => ['work', 'ask'].includes(bar().phase), 15000, 'เริ่มทำงาน');
  await until(() => lines().includes('click Save'), 25000, 'AI กด Save'); assert.ok(lines().includes('text สวัสดีจาก Kyber')); console.log('TIME order → typed + saved', Date.now() - t0, 'ms');
  await until(() => lines().includes('click Under'), 15000, 'คลิกทะลุแถบไปถึงปุ่มข้างล่าง');
  const q = await until(() => bar().phase === 'ask' && bar().yes && bar(), 15000, 'ถามก่อนลบ'); assert.match(q.q, /Delete/); await keep('12-ask'); await wait(900); assert.ok(!lines().includes('click Delete'), 'ยังไม่อนุญาตต้องยังไม่กด');
  await press('yes'); await until(() => lines().includes('click Delete'), 15000, 'กดหลังอนุญาต'); const d = await until(() => bar().phase === 'done' && bar(), 15000, 'จบงาน'); assert.match(d.out, /พิมพ์ข้อความ/); await keep('13-done'); assert.match(JSON.parse(fs.readFileSync(path.join(out, 'hook.jsonl'), 'utf8').split('\n')[1]).last, /หน้าต่างหน้าสุด: Kyber Test/, 'ส่งคำสั่งแล้วโปรแกรมเดิมกลับมาหน้าสุด'); console.log('TIME whole task incl. approval', Date.now() - t0, 'ms');
  console.log(fs.readFileSync(path.join(out, 'hook.jsonl'), 'utf8')); void typed;
});
