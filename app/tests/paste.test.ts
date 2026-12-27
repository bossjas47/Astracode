import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { blocks, bytesOf, clean, fileCut, fileIn, FILES_MAX, noRoom, pasteAsk, pasted, pasteName, pasteSaid, sizeOf } from '../src/core/paste.ts';

const app = readFileSync(new URL('../../astracode/public/app.js', import.meta.url), 'utf8'), cut = (a: string, b: string): string => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return app.slice(i, j); };
/** โค้ดของเว็บเอง กับช่องพิมพ์ปลอม · type(ก่อน, หลัง) = แป้นพิมพ์ใส่ข้อความเอง ไม่มีเหตุการณ์วาง */
const site = (lang: 'th' | 'en') => {
  const said: string[] = [], out: Record<string, any> = {};
  vm.runInNewContext(`const L4 = (th, en) => LANG === 'th' ? th : en, toast = t => said.push(t);
    ${cut('const FILE_MAX', '\n')}\n${cut('const PASTE_MAX', 'function fileSheet')}\n${cut('const tok = n', '\n')}\n${cut('const FILE_RE =', '\n')}
    out.name = pasteName; out.cut = fileCut; out.into = pasteInto; out.ask = pasteAsk; out.tok = tok; out.re = FILE_RE; out.limits = [FILES_MAX, IMG_MAX, FILE_MAX, ATT_MAX];
    out.said = n => { said.length = 0; pasteSaid(n); return said[0]; };
    out.type = (p, v) => { const on = {}, got = []; longPaste({ addEventListener: (k, f) => { on[k] = f; } }, t => { got.push(t); return true; });
      const ta = { value: p, matches: () => true, setSelectionRange() {}, dispatchEvent() {} }; on.beforeinput({ target: ta }); ta.value = v; on.input({ target: ta, inputType: 'insertText' }); return { got, value: ta.value }; };`,
  { out, said, LANG: lang, Blob, Event });
  return out;
};
const th = site('th'), en = site('en');

test('a long paste becomes a file by the same rules as the website', () => {
  const long = 'ก'.repeat(300) + '\r\n' + 'abc def\n'.repeat(3000), cases: [string, string][] = [['', long], ['hello ', 'hello ' + long], ['hello  world', 'hello ' + long + ' world'], ['', 'x'.repeat(20000)], ['', 'x'.repeat(20001)], ['y'.repeat(19500), 'y'.repeat(19500) + 'z'.repeat(999)], ['y'.repeat(19500), 'y'.repeat(19500) + 'z'.repeat(1000)], ['aaaa', 'aaaa' + 'a'.repeat(21000)], ['', ' '.repeat(21000)], [long, long.slice(0, 50)]];
  for (const [was, now] of cases) { const w = th.type(was, now), a = pasted(was, now); assert.deepEqual(a ? [a.text] : [], [...w.got], `${was.length} → ${now.length}`); assert.equal(a ? a.rest : now, w.value); }
  for (const [lang, w] of [['th', th], ['en', en]] as const) {
    const used: string[] = []; for (let i = 0; i < 4; i++) { const n = pasteName(used, lang); assert.equal(n, w.name([...used])); used.push(n); }
    for (const n of [20001, 700000, 700001, 2e6]) assert.equal(pasteSaid(n, lang), w.said(n));
    for (const l of [[], [{ paste: true }], [{ paste: true }, {}], [{}]]) assert.equal(pasteAsk(l, lang), w.ask(l));
  }
  for (const t of ['a', 'b'.repeat(700001)]) assert.equal(fileCut(t), th.cut(t)); for (const n of [0, 1, 999, 1000, 1001, 45678]) assert.equal(sizeOf(n), th.tok(n));
});
test('files: how many and how large, the same as the website', () => {
  assert.deepEqual([...th.limits], [FILES_MAX, 20, 700000, 1.8e6]); for (const t of ['abc', 'กขค', 'é', '😀 ok']) assert.equal(bytesOf(t), new TextEncoder().encode(t).length, t);
  for (const [have, more] of [[[], 'x'], [Array(19).fill('a'), 'x'], [Array(20).fill('a'), 'x'], [['ก'.repeat(500000)], 'a'.repeat(300000)], [['ก'.repeat(500000)], 'a'.repeat(300001)]] as [string[], string][]) assert.equal(noRoom(have, more) === null, th.into(have.map(text => ({ name: 'n', text })), more), `${have.length}`);
});
test('the text of an attached file can be read again, in pieces that a phone can draw', () => {
  const body = 'line one\n\n[[zipref:abc123]] two', content = `look\n\n[[file:a.txt]]\nfirst\n[[/file]]\n\n[[file:b.txt]]\n${body}\n[[/file]]`;
  assert.deepEqual([0, 1, 2].map(k => fileIn(content, k)), ['first', body, null]); assert.deepEqual([...content.matchAll(th.re)].map(m => m[2]), ['first', body]); assert.equal(clean(body), 'line one\n\n two');
  for (const t of ['', 'short', 'word '.repeat(2000), 'ก'.repeat(5000), 'a line\n'.repeat(900)]) { const b = blocks(t); assert.ok(b.every(x => x.length <= 1500)); assert.equal(b.join('').replace(/[\n ]/g, ''), t.replace(/[\n ]/g, '')); }
});
