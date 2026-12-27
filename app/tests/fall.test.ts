import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fall, shadowsOf } from '../src/ui/fall.ts';

const read = (f: string) => readFileSync(new URL('../src/ui/' + f, import.meta.url), 'utf8'), css = [...read('theme.ts').matchAll(/shadow: '([^']+)'/g)].map(m => m[1]!);
test('shadow of the glass on Android: same numbers as the theme, drawn once per spot, nothing blurred by the GPU', () => {
  assert.equal(css.length, 2);
  assert.deepEqual(shadowsOf(css[0]!), [{ x: 0, y: 10, blur: 28, spread: -10, color: 'rgb(52,34,18)', a: 0.28 }, { x: 0, y: 2, blur: 6, spread: 0, color: 'rgb(52,34,18)', a: 0.08 }]);
  for (const c of css) for (const [w, h, r] of [[46, 46, 23], [344, 58, 29], [344, 168, 29], [300, 700, 26]] as const) {
    const { pad, clip, bands } = fall(w, h, r, c);
    assert.ok(bands.length > 6 && bands.length < 90, 'จำนวนแถบ ' + bands.length);
    assert.match(clip, /^M0 0H\d+V\d+H0zM[^z]*z$/); assert.doesNotMatch(clip + JSON.stringify(bands), /NaN|Infinity|null/);
    for (const b of bands) { const [x, y] = b.d.slice(1).split(/[ ha]/).map(Number); assert.ok(x! >= 0 && y! >= 0, 'แถบล้นภาพ เงาจะขาดเป็นขอบตรง'); assert.ok(b.a > 0 && b.a < 0.7); }
  }
  const dark = (w: number, h: number, r: number) => Math.max(...fall(w, h, r, css[0]!).bands.map(b => b.a));
  assert.ok(dark(46, 46, 23) < dark(344, 58, 29), 'กล่องเล็กกว่ารัศมีเบลอเงาต้องจางกว่า เหมือนการเบลอจริง');
  for (const [w, h] of [[0, 0], [10, 10], [2000, 900]] as const) fall(w, h, 12, css[1]!);
  assert.doesNotMatch(read('overlay.tsx') + read('chat/Screen.tsx') + read('chat/Composer.tsx') + read('chat/Menu.tsx'), /boxShadow/, 'ใช้ soft() หรือ Glass แทน boxShadow ตรง ๆ');
});
