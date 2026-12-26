// ภาพจุดไฟของ Kyber (public/dots.js): หน้า Dex ที่เลือกได้ในหน้าเว็บต้องตรงกับที่เซิร์ฟเวอร์รับ และ Dex ที่สร้างไว้ก่อนต้องมีหน้าใหม่ครบทุกตัว
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { COLORS, GLYPHS } from '../src/dex.js';
import { TEMPLATES } from '../src/dextpl.js';

const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const box = { window: {}, navigator: {}, matchMedia: () => ({ matches: false }), MutationObserver: class { observe() {} }, ShadowRoot: class {}, document: { documentElement: { dataset: {}, hasAttribute: () => false }, getElementById: () => null } };
vm.runInNewContext(read('dots.js'), box); const { DOTS } = box.window;

test('every face and colour on the page is one the server saves, and every one the server knows has a drawing', () => {
  for (const id of Object.keys(DOTS.FACES)) assert.ok(GLYPHS.includes(id), id);
  for (const c of Object.keys(DOTS.COLORS)) assert.ok(COLORS.includes(c), c);
  for (const g of GLYPHS) assert.ok(DOTS.FACES[DOTS.faceOf(g)], g);
  for (const c of COLORS) assert.ok(DOTS.COLORS[DOTS.toneOf(c)], c);
  assert.ok(DOTS.FACES[DOTS.faceOf('no-such-face')] && DOTS.COLORS[DOTS.toneOf('red;}')], 'an unknown value never reaches the page');
  const old = GLYPHS.filter(g => !DOTS.FACES[g]), tones = COLORS.filter(c => !DOTS.COLORS[c]);
  assert.equal(new Set(old.map(DOTS.faceOf)).size, old.length, 'Dexes that looked different before still look different'); assert.equal(new Set(tones.map(DOTS.toneOf)).size, tones.length);
  for (const c of Object.keys(DOTS.COLORS)) assert.match(DOTS.inkOf(c), /^#[\da-f]{6}$/);
});

test('templates on the page and on the server use faces and colours that can be picked', () => {
  const src = read('dex.js'), looks = text => [...text.matchAll(/glyph: '([a-z]+)', color: '(#[\da-f]{6})'/g)].map(m => [m[1], m[2]]), from = src.indexOf('const TEMPLATES = ['), page = looks(src.slice(from, src.indexOf('];', from))); assert.equal(page.length, 12);
  for (const [g, c] of [...looks(src), ...TEMPLATES.map(t => [t.glyph, t.color])]) assert.ok(DOTS.FACES[g] && DOTS.COLORS[c], g + ' ' + c);
  assert.equal(new Set(page.map(String)).size, page.length, 'no two templates look the same');
});

test('a face can be drawn in every mood and as a still stamp', () => {
  const sprite = DOTS.sprite();
  for (const id of Object.keys(DOTS.FACES)) {
    assert.ok(sprite.includes(`id="df-${id}"`)); assert.ok(DOTS.stamp(id, '#58b7ff').includes(`#df-${id}"`));
    const shots = ['', 'idle', 'think', 'work', 'ask', 'done', 'sleep', 'fail'].map(s => DOTS.face(id, '#58b7ff', s));
    assert.equal(new Set(shots).size, 8, id + ' looks different in every mood'); for (const s of shots) assert.ok(!/undefined|NaN/.test(s), id);
  }
});

test('the logo is one drawing: the page, the tab icon and the older art file all show the same dots', () => {
  assert.equal(DOTS.LOGO.length, 16); for (const r of DOTS.LOGO) assert.match(r, /^[.bcdgGkry]{16}$/);
  const paths = DOTS.logoPaths(); assert.ok(!/undefined|NaN/.test(paths)); assert.ok(DOTS.logo(32).includes('width="24" height="32"') && DOTS.logo(32).includes(paths));
  assert.ok(read('icon.svg').includes(paths), 'run node tools/icons.mjs after changing the logo'); assert.ok(JSON.parse(read('k4art.js').match(/window\.K4ART = (\{.*\});?/)[1]).defs.includes(paths), 'k4art.js');
  const seen = (t, glow) => { const m = new Map(); DOTS.logoDots((x, y, c) => m.set(x + ',' + y, c), t, glow); return m; }, open = seen(1, false), shut = seen(4.1, false);
  assert.equal(open.size, DOTS.LOGO.join('').replaceAll('.', '').length); assert.equal(open.get('5,7'), '#ffffff'); assert.notEqual(shut.get('5,7'), '#ffffff', 'it blinks'); assert.notEqual(open.get('4,3'), seen(1, true).get('4,3'), 'brighter edge on a dark ground');
});
