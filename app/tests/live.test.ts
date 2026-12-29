import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { lookup, TABLES, THAI } from '../src/core/words.ts';
import type { Mood } from '../src/ui/art.ts';
import { crystal, PetArt } from '../src/ui/live/crystal.ts';
import { BLEED, Dial, places, track, wordWidth } from '../src/ui/live/dial.ts';
import { Frame } from '../src/ui/live/frame.ts';
import { isPick, pickOrder, type Model } from '../src/core/models.ts';
import { figure, groupKey, Holo, makerKey, makerName, placesOf, shortName, slotsOf } from '../src/ui/live/holo.ts';
import { LOGO } from '../src/ui/live/logos.ts';
import { StripArt } from '../src/ui/live/strip.ts';

// ภาพเคลื่อนไหวของแอปต้องตรงกับโค้ดของเว็บ (public/dots.js) ทีละจุด · ใช้ canvas ปลอมที่จดว่าเว็บวาดอะไร
const web = (f: string) => readFileSync(new URL('../../astracode/public/' + f, import.meta.url), 'utf8');
type Rect = { x: number; y: number; w: number; rgb: number; a: number };
const queue: (() => void)[] = [];
const parse = (s: string): [number, number] => { const m = /rgba\((\d+),(\d+),(\d+),([\d.e-]+)\)/.exec(s); return m ? [(+m[1]! << 16) | (+m[2]! << 8) | +m[3]!, +m[4]!] : [parseInt(s.slice(1), 16), 1]; };
function canvas(w: number, h: number) {
  const rects: Rect[] = [], g: Record<string, unknown> = { fillStyle: '#000000', globalAlpha: 1, fillRect(this: { fillStyle: string; globalAlpha: number }, x: number, y: number, W: number) { if (typeof this.fillStyle !== 'string') return; const [rgb, a] = parse(this.fillStyle); rects.push({ x: x + W / 2, y: y + W / 2, w: W, rgb, a: a * this.globalAlpha }); }, clearRect() { rects.length = 0; }, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) };
  for (const k of ['beginPath', 'roundRect', 'fill', 'stroke', 'arc', 'save', 'restore', 'setTransform']) g[k] = () => {};
  return { rects, getContext: () => g, clientWidth: w, clientHeight: h, width: 0, height: 0, isConnected: true, dataset: {} as Record<string, string>, getBoundingClientRect: () => ({ width: w, height: h, left: 0 }) };
}
function dots(theme: 'light' | 'dark') {
  const box: Record<string, unknown> = { document: { documentElement: { dataset: { theme }, hasAttribute: () => false }, querySelectorAll: () => [] }, matchMedia: () => ({ matches: true }), navigator: {}, console, Math, requestAnimationFrame: (f: (t: number) => void) => { queue.push(() => f(1000)); return 1; }, getComputedStyle: () => ({ getPropertyValue: () => '' }), addEventListener: () => {}, devicePixelRatio: 1 };
  for (const k of ['MutationObserver', 'IntersectionObserver']) box[k] = class { observe() {} };
  box.ResizeObserver = class { f: () => void; constructor(f: () => void) { this.f = f; } observe() { queue.push(() => this.f()); } }; box.window = box;
  vm.createContext(box); vm.runInContext(web('dots.js'), box); return (box as { DOTS: any }).DOTS;
}
const settle = () => { for (let i = 0; i < 40 && queue.length; i++) queue.shift()!(); queue.length = 0; };
const LOOK = { light: { stops: ['#ffd0b8', '#f2844f', '#c3441e', '#74210a'], off: '#dddcd5', knob: '#ffffff', line: '#d7d6d1' }, dark: { stops: ['#4f2617', '#c3441e', '#ff885d', '#ffe4d6'], off: '#40423e', knob: '#2b2c29', line: '#383937' } };
const list = (f: Frame) => Array.from({ length: f.n }, (_, i) => f.at(i));

test('pet: every dot, mood and moment the same as the website', () => {
  const D = dots('light');
  for (const m of ['idle', 'think', 'work', 'ask', 'done', 'sleep', 'fail'] as Mood[]) for (const t of [0, 0.37, 1, 1.9, 2.6, 4.1, 7.77]) for (const p of [0, 0.46, 1]) {
    const a: string[] = [], b: string[] = [];
    D.crystal((x: number, y: number, c: string, k = 1) => a.push([x, y, parseInt(c.slice(1), 16), k.toFixed(4)].join()), m, t, p, () => {});
    crystal((x, y, c, k = 1) => b.push([x, y, c, k.toFixed(4)].join()), m, t, p, () => {});
    assert.deepEqual(b, a, `${m} ${t} ${p}`);
  }
});
test('thinking dial: which dots are lit, their colours and the dots on the knob', () => {
  for (const mode of ['light', 'dark'] as const) {
    const D = dots(mode), levels = ['', 'low', 'medium', 'high', 'max'], ranks = [0, 0.24, 0.46, 0.68, 1];
    for (let near = 0; near < 5; near++) {
      const cv = canvas(352, BLEED.h), host = { querySelector: () => cv, parentElement: null, setAttribute() {}, addEventListener() {}, classList: { add() {}, remove() {} } };
      D.dial(host, { levels, value: levels[near], onInput() {} }); settle(); settle();
      const out = new Frame(900), d = new Dial(LOOK[mode], 352, ranks, near); assert.equal(d.step(out, 0.016, true), false, 'ลดการเคลื่อนไหวแล้วต้องหยุด');
      const key = (r: { x: number; y: number; rgb: number; a: number }) => `${r.x.toFixed(1)},${r.y.toFixed(1)},${r.rgb},${Math.round(r.a * 20)}`, mine = new Set(list(out).filter(r => r.size > 0).map(key)), theirs = cv.rects.filter(r => r.w === 3.5 || r.w === 3).map(key);
      assert.ok(theirs.length > 200, 'เว็บไม่ได้วาด'); assert.deepEqual(theirs.filter(k => !mine.has(k)), [], `${mode} ${levels[near]}`); assert.equal(mine.size, new Set(theirs).size);
    }
  }
});
test('working strip', () => {
  for (const mode of ['light', 'dark'] as const) { const D = dots(mode), cv = canvas(76, 15); cv.dataset = { v: 'high', dots: 'strip' }; D.strip(cv); settle(); const out = new Frame(80); new StripArt(76, LOOK[mode].stops, LOOK[mode].off, 0.68).step(out, 0.016, true); const key = (r: { x: number; y: number; rgb: number }) => `${r.x.toFixed(1)},${r.y.toFixed(1)},${r.rgb}`; assert.deepEqual(list(out).map(key).sort(), cv.rects.map(key).sort()); }
});
test('moving art: keeps moving, never draws outside its budget, stands still when the person asked for less movement', () => {
  const look = { stops: LOOK.dark.stops, mode: 'dark' as const, off: 0x40423e };
  for (const k of ['auto', ...Object.keys(LOGO), 'zz-unknown', '']) {
    const h = new Holo(look, 344), out = new Frame(2600); h.open(k, 22, 1); let top = 0;
    for (let i = 0; i < 90; i++) { if (i === 40) h.show('gemini', 1); out.clear(); assert.equal(h.step(out, 1 / 30, false), true); top = Math.max(top, out.n); for (const r of list(out)) assert.ok(Number.isFinite(r.x + r.y + r.size) && r.a > 0 && r.a <= 1, k); }
    assert.ok(top > 150 && top < 2600, k + ' ' + top); out.clear(); assert.equal(h.step(out, 0.03, true), false); const a = JSON.stringify(list(out)); out.clear(); h.step(out, 0.03, true); assert.equal(JSON.stringify(list(out)), a, 'ภาพนิ่งต้องเหมือนเดิมทุกเฟรม');
  }
  const pet = new PetArt(104, 2), out = new Frame(720); assert.equal(pet.step(out, 0.03, false), true); assert.ok(out.n > 250 && out.n < 720);
  let draws = 0; for (let t = 0; t < 120; t += 1 / pet.fps) { out.clear(); pet.step(out, 1 / pet.fps, false); draws++; } assert.ok(draws < 12 * 40 + 60, 'ทิ้งไว้สองนาทีต้องพัก: ' + draws); assert.equal(pet.step(out, 0.1, false), true);
  pet.set('work', 0.68); assert.equal(pet.fps, 20, 'มีงานแล้วตื่น');
});
test('makers: logos and names the same as the website', () => {
  const app = web('app.js'), svg = JSON.parse(/const VENDOR_SVG = (\{.*?\});/s.exec(app)![1]!) as Record<string, string>;
  assert.deepEqual(Object.keys(LOGO), Object.keys(svg), 'เว็บเพิ่มค่าย: รัน node tools/logos.mjs');
  for (const k in svg) { assert.equal(LOGO[k]![0], [...svg[k]!.matchAll(/ d="([^"]+)"/g)].map(m => m[1]).join('')); assert.ok(figure(k).cells.length > 60, k); }
  const v1 = web('v1.js'), cut = (n: string) => { const m = new RegExp(`const ${n} = (.*?);(?:[ \\t]*//[^\\n]*)?\\n`).exec(v1); assert.ok(m, n); return m[1]!; }, box: Record<string, any> = {};
  vm.runInNewContext(`${/const VENDOR_ALIAS = \{.*?\};/s.exec(app)![0]} const vendorOf = ${/const vendorOf = (.*?);\n/.exec(app)![1]}; const vendorKey = ${cut('vendorKey')}; const maker = ${cut('maker')}; const short = ${cut('short')}; out.k = vendorKey; out.m = maker; out.s = short;`, { out: box });
  for (const n of ['Auto', 'อัตโนมัติ', 'ChatGPT 6 Luna', 'Claude Small', 'Gemini 4 Flash', 'GLM 5', 'Grok 5', 'Grok 4.7', 'ASHBORN 1 LAW', 'Nova 5', 'Nova 5 Mini', 'Solo']) { assert.equal(makerKey(n), box.k(n)); assert.equal(makerName(n), box.m(n)); assert.equal(shortName(n), box.s(n)); }
});
test('model panel: groups, the places on the bar and the first model of a group the same as the website', () => {
  const app = web('app.js'), v1 = web('v1.js'), line = (s: string, a: string) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf('\n', i)); }, slots = /let seen; const slots = (\(\) => \{[\s\S]*?return a;\s*\});/.exec(v1)![1]!, box: Record<string, any> = {};
  vm.runInNewContext(`${line(app, 'const VENDOR_ALIAS')}\n${line(app, 'const vendorOf')}\n${line(app, 'const isUncen')}\n${line(app, 'const bySort')}\n${line(app, 'const isPick')}\n${line(v1, '  const vendorKey')}\n${line(v1, '  const groupKey')}
    out.g = groupKey; out.order = pickOrder; out.pick = isPick; out.slots = (all0, now, saved, width) => { const all = () => all0, cur = () => now, get = () => saved, A = null, q = () => ({ clientWidth: width }), clamp = (v, a, b) => Math.min(b, Math.max(a, v)); let seen; const slots = ${slots}; return slots(); };`, { out: box });
  const M = (id: number, name: string, o: object = {}): Model => ({ id, name, provider: 'openai', effort: 'openai', effort_levels: null, sort: id, ...o }), l = [M(9, 'Grok 4.7'), M(1, 'ChatGPT 6 A'), M(2, 'ChatGPT 6 B', { cats: 'code, pick' }), M(3, 'Claude A', { public: 0 }), M(4, 'Claude B', { sort: 3 }), M(5, 'Gemini A', { sort: 3 }), M(6, 'DeepSeek A'), M(7, 'ChatGPT 6 Uncen', { sort: 20 }), M(8, 'DeepSeek Uncen', { sort: 19, public: 0, mcredit: 5 }), M(10, 'ASHBORN 1 LAW', { sort: 30 }), M(11, 'Nova', { sort: undefined })];
  for (const m of l) { assert.equal(groupKey(m), box.g(m), m.name); assert.equal(isPick(m), box.pick(m), m.name); } assert.equal(groupKey({ id: 0, name: 'Auto' }), 'auto');
  for (const keep of ['auto', 3, 9] as const) assert.deepEqual(pickOrder(l, keep).map(m => m.id), [...box.order(l, keep)].map((m: Model) => m.id), String(keep));
  const names = ['Auto', 'ChatGPT 6 A', 'Claude B', 'Gemini A', 'DeepSeek A', 'Grok 4.7', 'ASHBORN 1 LAW', 'Nova 5', 'ChatGPT 6 Uncen', 'Kimi 3'].map((name, i) => M(i, name)), W = names.map((m, i) => i ? m : { ...m, id: 'auto' }), all = names.map(groupKey);
  for (const n of [10, 8, 6, 5, 3]) for (const width of [0, 200, 270, 312, 324, 380, 900]) for (const [i, m] of names.entries()) for (const saved of [null, 'uncen', 'ashborn', 'x', 'claude', 'gone']) assert.deepEqual(slotsOf([...new Set(all.slice(0, n))], groupKey(m), saved, placesOf(width)), [...box.slots(W.slice(0, n), W[i], saved, width)], `${n} ${width} ${m.name} ${saved}`);
});
test('native light uses the same noise table as the website', () => {
  const kt = readFileSync(new URL('../modules/kyber-dots/android/src/main/java/dev/hypatir/kyber/dots/Blue.kt', import.meta.url), 'utf8'); assert.equal(/decode\("([^"]+)"/.exec(kt)![1], /atob\('([^']+)'\)/.exec(web('v1.js'))![1]);
});
test('labels under the dial: under their own stop, inside the panel, never on top of each other', () => {
  const names = [['Low', 'Medium', 'High', 'Extra High'], ['Instant', 'Low', 'Medium', 'High', 'Max'], ['Instant', 'Low', 'Medium', 'High', 'Extra High', 'Max'], ['Instant', 'Thinking']];
  for (const width of [316, 344, 372, 280]) for (const zoom of [1, 1.2]) for (const l of names) for (let on = 0; on < l.length; on++) {
    const t = track(width + 36), spots = l.map((_, i) => t.k0 - 18 + (t.k1 - t.k0) * i / (l.length - 1)), w = l.map(x => wordWidth(x, 13 * zoom)), at = places(width, spots, w, on);
    assert.ok(at[on] != null, 'ระดับที่เลือกต้องเห็นชื่อเสมอ'); const seen = at.flatMap((x, i) => x == null ? [] : [[x, x + w[i]!] as const]).sort((a, b) => a[0] - b[0]);
    for (const [a, b] of seen) assert.ok(a >= 0 && b <= width + 0.01); for (let i = 1; i < seen.length; i++) assert.ok(seen[i]![0] >= seen[i - 1]![1], l.join() + ' ' + width);
    at.forEach((x, i) => { if (x != null && x > 0 && x + w[i]! < width - 0.01) assert.ok(Math.abs(x + w[i]! / 2 - spots[i]!) < 0.01); });
  }
  const t = track(372), at = places(336, names[1]!.map((_, i) => t.k0 - 18 + (t.k1 - t.k0) * i / 4), names[1]!.map(x => wordWidth(x)), 2); assert.ok(at.every(x => x != null), 'จอ 360 ห้าระดับต้องเห็นครบ');
});
test('model descriptions in English come from the website’s own table', () => {
  const files = TABLES.map(f => web(f.slice(1)));
  for (const th of ['เร็วและถูก · อ่านไฟล์/PDF ยาว สรุปเอกสาร', 'ตอบไว ประหยัดลิมิตที่สุดในกลุ่ม ChatGPT · ถามตอบทั่วไป แปล สรุป', 'ช่วงลดราคา']) { const en = files.map(f => lookup(f, th)).find(Boolean); assert.ok(en && !THAI.test(en), th); }
  assert.equal(lookup(files[0]!, 'ข้อความที่ไม่มีในตารางแน่นอน'), null); assert.equal(lookup('{"ก \\"ข\\"":"a \\"b\\""}', 'ก "ข"'), 'a "b"'); assert.equal(lookup('"ก": x, "ก":"y"', 'ก'), 'y');
});
