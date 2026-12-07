// เมาส์ของ AI บนจอจริง: หนึ่งตัวต่อ agent · หน้าต่างต้องคลิกทะลุ ไม่รับโฟกัส และไม่ติดในภาพหน้าจอ
const test = require('node:test'), assert = require('node:assert');
const { makeOverlay, colorOf } = require('../overlay');

const fake = () => {
  const wins = [];
  function BrowserWindow(o) { Object.assign(this, { o, js: [], dead: false, calls: {} }); wins.push(this);
    this.webContents = { executeJavaScript: async s => { this.js.push(s); } }; }
  Object.assign(BrowserWindow.prototype, {
    setIgnoreMouseEvents(v) { this.calls.ignore = v; }, setAlwaysOnTop(v, l) { this.calls.top = [v, l]; }, setContentProtection(v) { this.calls.protect = v; },
    on() {}, loadURL: async () => {}, showInactive() { this.calls.shown = true; }, isDestroyed() { return this.dead; }, destroy() { this.dead = true; } });
  return { BrowserWindow, wins, screen: { getPrimaryDisplay: () => ({ bounds: { x: 0, y: 0, width: 1920, height: 1080 } }) } };
};
const drawn = w => JSON.parse(w.js.at(-1).slice(5, -1));

test('overlay: one cursor per agent, click-through window that screenshots skip', async () => {
  const f = fake(), ov = makeOverlay(f);
  await ov.point(null, 100.4, 200.6, true);
  await ov.point({ id: 't1', name: 'Research' }, 500, 300);
  await ov.point({ id: 't2', name: 'Write' }, 700, 400, true);
  await ov.point({ id: 't1', name: 'Research' }, 900, 100, true);
  assert.equal(f.wins.length, 1, 'one window for every agent');
  const w = f.wins[0];
  assert.deepEqual([w.o.transparent, w.o.focusable, w.o.frame, w.o.width, w.o.height], [true, false, false, 1920, 1080]);
  assert.deepEqual([w.calls.ignore, w.calls.protect, w.calls.shown, w.calls.top[1]], [true, true, true, 'screen-saver']);
  const d = drawn(w);
  assert.deepEqual(d.map(c => [c.id, c.name, c.x, c.y, c.hit]), [['main', 'Kyber', 100, 201, false], ['t1', 'Research', 900, 100, true], ['t2', 'Write', 700, 400, false]]);
  assert.equal(new Set(d.map(c => c.color)).size, 3); assert.equal(d[1].color, colorOf('t1'));
  await ov.point({ id: 't3' }, NaN, 5); assert.equal(ov.list().length, 3, 'bad coordinates are ignored');
  ov.close(); assert.equal(w.dead, true); assert.equal(ov.list().length, 0);
  await ov.point(null, 1, 1); assert.equal(f.wins.length, 2, 'opens again after close'); ov.close();
});
