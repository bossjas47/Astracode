// แถบสั่งงานลอย: หน้าต่างไม่ติดในภาพจอ AI กดอนุญาตเองไม่ได้ และหน้าอื่นเรียกช่องของแถบไม่ได้
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { makeBar, barBounds, pickBar, barModels } = require('../bar'), wait = ms => new Promise(r => setTimeout(r, ms));
function rig(extra = {}) {
  const calls = [], sent = [], ipc = {}, wins = [], on = { send: t => calls.push(['send', t]), stop: () => calls.push(['stop']), voice: async w => 'ได้ยิน ' + w.length };
  class BW { constructor(o) { this.o = o; this.dead = false; this.ev = {}; this.vis = false; const frame = {}; this.webContents = { mainFrame: frame, focus() {}, on() {}, setWindowOpenHandler() {}, send: (c, d) => sent.push([c, d]), session: { setPermissionRequestHandler: f => { this.perm = f; } } }; wins.push(this); } on(e, f) { this.ev[e] = f; } setAlwaysOnTop(...a) { calls.push(['top', ...a]); } setContentProtection(v) { this.prot = v; } setIgnoreMouseEvents(v) { this.thru = v; } setFocusable(v) { this.foc = v; calls.push(['focusable', v]); } setSkipTaskbar() {} setBounds(b) { this.b = b; } getBounds() { return this.b || this.o; } show() { this.vis = true; } showInactive() { this.vis = true; this.quiet = true; } focus() {} blur() {} isVisible() { return this.vis; } hide() { this.vis = false; } isDestroyed() { return this.dead; } destroy() { this.dead = true; } loadFile(f) { this.f = f; return Promise.resolve(); } }
  const host = { fg: async () => ({ id: '77', title: 'Excel' }), front: async id => { calls.push(['front', id]); return true; } };
  const bar = makeBar({ BrowserWindow: BW, screen: { getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }) }, ipcMain: { handle: (c, f) => { ipc[c] = f; } }, host: () => host, prefs: async () => ({ lang: 'th', dark: true }), on, ...extra });
  const page = (c, ...a) => ipc[c]({ sender: wins.at(-1).webContents, senderFrame: wins.at(-1).webContents.mainFrame }, ...a);
  return { bar, calls, sent, ipc, wins, page };
}
test('หน้าต่าง: ไม่ติดภาพจอ ไม่แย่งโฟกัส อยู่บนสุด · ไมค์ได้เฉพาะเสียงของหน้านี้', async () => {
  const r = rig(); await r.bar.show(); const w = r.wins[0]; assert.equal(w.prot, true); assert.equal(w.o.focusable, false); assert.equal(w.quiet, true); assert.ok(w.o.webPreferences.sandbox && w.o.webPreferences.contextIsolation && !w.o.webPreferences.nodeIntegration); assert.match(w.f, /bar\.html$/); assert.equal(r.bar.lang(), 'th');
  const ask = (wc, p, d) => { let v; w.perm(wc, p, x => { v = x; }, d); return v; }; assert.equal(ask(w.webContents, 'media', { mediaTypes: ['audio'] }), true); assert.equal(ask(w.webContents, 'media', { mediaTypes: ['video'] }), false); assert.equal(ask({}, 'media', {}), false); assert.equal(ask(w.webContents, 'geolocation', {}), false);
});
test('ช่องของแถบรับเฉพาะหน้าต่างแถบ', async () => {
  const r = rig(); await r.bar.show(); for (const c of Object.keys(r.ipc)) await assert.rejects(async () => r.ipc[c]({ sender: {}, senderFrame: {} }, 'yes'), /ไม่อนุญาต/, c);
});
test('AI กดอนุญาตเองไม่ได้: คลิกทะลุระหว่าง AI ขยับเมาส์ · กดเร็วเกินไปหรือเลขคำถามเก่าไม่นับ', async () => {
  const r = rig(), p = r.bar.ask({ kind: 'delete', what: 'กด "ลบ"', en: 'Press', all: false }); await wait(5); const w = r.wins[0], at = r.bar.state().ask.at;
  assert.equal(await r.page('bar:answer', 'yes', at), false); await wait(420); assert.equal(await r.page('bar:answer', 'yes', at - 1), false);
  r.bar.through(true); assert.equal(w.thru, true); assert.equal(await r.page('bar:answer', 'yes', at), false); r.bar.through(false); assert.equal(w.thru, false);
  assert.equal(await r.page('bar:answer', 'all', at), false); assert.equal(await r.page('bar:answer', 'yes', at), true); assert.equal(await p, 'yes'); assert.equal(r.bar.state().ask, null);
});
test('จุดที่ AI จะกดอยู่ใต้แถบ: แถบหลบแล้วกลับมาเอง · จุดอื่นไม่กะพริบ · ถามเมื่อไหร่ต้องเห็นแถบ', async () => {
  const r = rig(); await r.bar.show(); const w = r.wins[0], b = w.o, mid = [b.x + b.width / 2, b.y + 20]; r.bar.set({ phase: 'work' });
  r.bar.dodge([[10, 10]]); assert.equal(w.isVisible(), true); r.bar.dodge([[10, 10], mid]); assert.equal(w.isVisible(), false); r.bar.dodge(null); assert.equal(w.isVisible(), true);
  r.bar.dodge([mid]); const p = r.bar.ask({ kind: 'delete', what: 'A' }); await wait(5); assert.equal(w.isVisible(), true); await wait(420); await r.page('bar:answer', 'no', r.bar.state().ask.at); assert.equal(await p, 'no');
});
test('ถามพร้อมกันหลายข้อ: เข้าคิว ไม่ทับกัน · ยกเลิกงาน = ไม่อนุญาต · หน้าต่างถูกปิด = ไม่อนุญาต', async () => {
  const r = rig(), a = r.bar.ask({ kind: 'send', what: 'A', all: true }), b = r.bar.ask({ kind: 'delete', what: 'B' }); await wait(420); assert.equal(r.bar.state().ask.what, 'A'); await r.page('bar:answer', 'all', r.bar.state().ask.at); assert.equal(await a, 'all'); await wait(420); assert.equal(r.bar.state().ask.what, 'B'); await r.page('bar:answer', 'no', r.bar.state().ask.at); assert.equal(await b, 'no');
  const ac = new AbortController(), c = r.bar.ask({ kind: 'pay', what: 'C' }, ac.signal); await wait(5); ac.abort(); assert.equal(await c, 'no'); const d = r.bar.ask({ kind: 'pay', what: 'D' }); await wait(5); r.wins.at(-1).ev.closed(); assert.equal(await d, 'no');
});
test('Windows ไม่ยอมให้แถบขึ้นหน้าสุด: แถบถามว่าใครอยู่หน้าสุดจริง แล้วให้ตัวช่วยดันขึ้นก่อนรับตัวหนังสือ', async () => {
  let front = '77'; const asked = [], host = { fg: async () => ({ id: front, title: '' }), front: async id => { asked.push(id); if (asked.length > 1) front = id; return front === id; } };
  const r = rig({ host: () => host, idOf: () => '900' }); await r.bar.typing(); assert.deepEqual(asked, ['900', '900'], 'ครั้งแรกไม่สำเร็จ ลองอีกครั้ง'); assert.equal(front, '900'); assert.ok(r.bar.busyTyping());
  await r.bar.typing(); assert.equal(asked.length, 2, 'อยู่หน้าสุดแล้ว: ไม่ดันซ้ำ'); front = '77'; await r.bar.typing(); assert.equal(asked.length, 3, 'กดปุ่มลัดอีกครั้งตอนโปรแกรมอื่นแย่งไป');
  const p = r.page('bar:send', 'รวมยอด'); assert.equal(await p, true); assert.equal(front, '77', 'ส่งแล้วคืนโปรแกรมเดิม');
});
test('พิมพ์สั่ง: คืนโฟกัสให้โปรแกรมเดิมก่อนเริ่ม · เสียงผิดพลาดคืนข้อความ', async () => {
  const r = rig(); await r.bar.typing(); assert.equal(r.wins[0].foc, true); assert.ok(r.bar.busyTyping()); assert.equal(await r.page('bar:send', '  รวมยอด  '), true); assert.deepEqual(r.calls.filter(c => ['front', 'send', 'focusable'].includes(c[0])), [['focusable', true], ['focusable', false], ['front', '77'], ['send', 'รวมยอด']]); assert.equal(r.wins[0].foc, false); assert.equal(await r.page('bar:send', '   '), false);
  assert.deepEqual(await r.page('bar:voice', 'abc'), { text: 'ได้ยิน 3' }); const e = rig(); await e.bar.show(); e.bar.set({ phase: 'work' }); assert.equal(await e.page('bar:close'), false);
});
test('ตำแหน่งอยู่ในจอเสมอ และขอบล่างไม่ขยับเมื่อกล่องสูงขึ้น', () => {
  const s = { x: 0, y: 0, width: 1920, height: 1040 }, a = barBounds(s, 60), b = barBounds(s, 260); assert.equal(a.y + a.height, b.y + b.height); assert.equal(a.x, 730);
  const o = barBounds(s, 200, { x: 5000, b: 5000 }); assert.ok(o.x + o.width <= 1920 && o.y + o.height <= 1040); assert.equal(barBounds(s, 9999).height, 460); assert.equal(barBounds(s, 200, { x: -50, b: 10 }).y, 0);
});
test('โมเดลของแถบ: อ่านภาพได้เท่านั้น · ไม่มีตัวแนะนำ = ตัวที่หักน้อยสุด', () => {
  const m = [{ id: 'cheap-text', multiplier: 0.1 }, { id: 'big-vision', vision: true, multiplier: 3 }, { id: 'small-vision', vision: true, multiplier: 0.2 }, { id: 'image-maker', vision: true, multiplier: 0.1 }]; assert.equal(pickBar(m), 'small-vision'); assert.deepEqual(barModels(m).map(x => x.id), ['small-vision', 'big-vision']); assert.equal(pickBar([]), null);
});
test('หน้าแถบ: ไม่มีสคริปต์หรือสไตล์ในบรรทัด · ข้อความครบสองภาษา', () => {
  const D = path.join(__dirname, '..'), html = fs.readFileSync(path.join(D, 'bar.html'), 'utf8'), js = fs.readFileSync(path.join(D, 'bar-page.js'), 'utf8'); assert.ok(!/<script>|style=|onclick=/.test(html)); assert.match(html, /default-src 'none'/); assert.ok(!/innerHTML/.test(js));
  const T = new Function('return ' + js.match(/const T = (\{[^]*?\n\});/)[1])(), keys = o => Object.entries(o).flatMap(([k, v]) => typeof v === 'object' ? keys(v).map(x => k + '.' + x) : [k]).sort(); assert.deepEqual(keys(T.en), keys(T.th));
});
