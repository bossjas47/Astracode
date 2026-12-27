// อ่านโค้ดทั้งโปรเจกต์: แผนที่ เปลี่ยนชื่อ ย้ายไฟล์ อ่านซ้ำเฉพาะที่เปลี่ยน เลือกเทสต์
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { codeOnly, readCode, codeMap, changeAll, reread, testsFor, testsNear, failuresOf, newFailures, lineDiff, resolveImport, isTest } from '../src/codekit.js';
const M = o => new Map(Object.entries(o));
const shop = () => M({
  'src/cart.js': 'import { price, tax as vat } from "./price.js";\n\n// total of a cart, uses price\nexport function total(items) {\n  return items.reduce((s, x) => s + price(x), 0) + vat(items);\n}\nexport const empty = () => ({ total: 0, items: [] });\nexport default total;\n',
  'src/price.js': 'export const price = x => x.p * x.n;\nexport function tax(list) {\n  const price = 3; // another one\n  return list.length * 0.07 * price;\n}\n',
  'src/page/view.jsx': "import total, { empty } from '../cart';\nimport * as P from '../price.js';\nexport default function View({ cart = empty() }) {\n  const text = `total: ${total(cart.items)} and ${P.price({ p: 1, n: 2 })}`;\n  return <b title=\"total\">{text}</b>;\n}\n",
  'tests/cart.test.js': "import { total } from '../src/cart.js';\ntest('total', () => total([]));\n",
  'tests/other.test.js': "import { x } from './helpers.js';\n",
  'index.html': '<link rel="stylesheet" href="css/site.css">\n<div id="app" class="box card"></div>\n<script type="module" src="./src/page/view.jsx"></script>\n<script>document.querySelector(".box").onclick = () => go();\nfunction go() { return 1; }</script>\n',
  'css/site.css': '.box { color: red }\n.box:hover, .boxes { color: blue }\n@media (max-width: 600px) { .box { color: green } }\n',
  'README.md': 'Call total() in src/cart.js.\n',
});

test('strings, comments and regular expressions do not count as code', () => {
  const t = "const a = 'price'; // price\nconst r = /price\\/x/g, t = `price ${price(1)} price`; /* price */\n", c = codeOnly(t, 'js'); assert.equal(c.length, t.length); assert.equal(c.match(/price/g).length, 1); assert.equal(c.indexOf('price'), t.indexOf('price(1)'));
  assert.equal(codeOnly('x = "price"  # price\n"""price"""\nprice()\n', 'py').match(/price/g).length, 1); assert.match(codeOnly('a / b / c; d', 'js'), /a \/ b \/ c; d/); assert.equal(codeOnly('<b>go</b><script>go()</script>', 'html').match(/go/g).length, 1);
});
test('what is defined where, with the lines it covers', () => {
  const r = readCode('a.ts', 'export class Cart<T> {\n  private n = 0;\n  constructor(a: number) { this.n = a; }\n  async add(x: T): Promise<void> {\n    if (x) { this.n++; }\n  }\n  static of() { return new Cart(1); }\n}\nexport interface Item { id: number }\nexport type Id = string | number;\nconst api = {\n  list: async (q) => q,\n  get(id) { return id; },\n};\napp.get("/users/:id", (req, res) => {\n  res.json({});\n});\n');
  const by = n => r.defs.find(d => d.name === n); assert.deepEqual([by('Cart').line, by('Cart').end, by('Cart').out], [1, 8, true]); assert.deepEqual([by('add').line, by('add').end, by('add').in], [4, 6, 'Cart']); assert.equal(by('of').kind, 'method'); assert.ok(by('Item') && by('Id') && by('list') && by('get')); assert.equal(by('if'), undefined); assert.deepEqual([by('GET /users/:id').line, by('GET /users/:id').end], [15, 17]);
  const p = readCode('a.py', '@app.get("/x")\nasync def show(id):\n    if id:\n        return 1\n    return 2\n\nclass Box:\n    def open(self):\n        pass\n\nLIMIT = 3\n'), py = n => p.defs.find(d => d.name === n); assert.deepEqual([py('show').line, py('show').end], [2, 5]); assert.deepEqual([py('open').in, py('open').kind], ['Box', 'method']); assert.ok(py('LIMIT') && py('GET /x'));
  assert.deepEqual(readCode('a.go', 'package a\nfunc (s *Shop) Total(x int) int {\n\treturn x\n}\ntype Shop struct {\n\tn int\n}\n').defs.map(d => [d.name, d.line, d.end]), [['Total', 2, 4], ['Shop', 5, 7]]);
  assert.ok(readCode('a.php', '<?php\nclass A { public function run($x) { return 1; } }\nfunction b() {}\n').defs.length === 3); assert.deepEqual(readCode('a.sql', 'create table if not exists users (id int);\nCREATE INDEX u ON users(id);').defs.map(d => d.name), ['users', 'u']);
});
test('map of a symbol: definition, callers with the function they are in, imports, mentions', () => {
  const r = codeMap(shop(), { find: 'total' }); assert.ok(r.ok); assert.match(r.text, /src\/cart\.js:4-6 function total\n\s+4\texport function total/); assert.match(r.text, /src\/page\/view\.jsx\n\s+4\t\[View\]/); assert.match(r.text, /Imported by: src\/page\/view\.jsx, tests\/cart\.test\.js/); assert.match(r.text, /README\.md:1/);
  assert.match(codeMap(shop(), { find: 'totals' }).text, /Similar names:\nsrc\/cart\.js:4-6 function total/); assert.match(codeMap(shop(), { find: '.box' }).text, /css\/site\.css:1/); assert.equal(codeMap(shop(), { find: 'zzz' }).ok, false);
  const f = codeMap(shop(), { path: 'src/price.js' }).text; assert.match(f, /Used by: src\/cart\.js, src\/page\/view\.jsx/); assert.match(f, /export function tax/); const all = codeMap(shop()).text; assert.match(all, /7 code files/); assert.match(all, /src\/price\.js \(5 lines, used by 2\): price, tax/);
});
test('rename follows the imports and leaves other things with the same name alone', () => {
  const r = changeAll(shop(), { action: 'rename', from: 'price', to: 'cost', path: 'src/price.js' }), f = p => r.writes.get(p); assert.match(f('src/price.js'), /^export const cost = x => x\.p/); assert.match(f('src/cart.js'), /import \{ cost, tax as vat \} from "\.\/price\.js"/); assert.match(f('src/cart.js'), /s \+ cost\(x\)/); assert.match(f('src/cart.js'), /uses price\n/, 'comments stay'); assert.match(f('src/page/view.jsx'), /P\.cost\(\{ p: 1/); assert.match(r.text, /line 3: another "price"/); assert.match(f('src/price.js'), /const price = 3;[^]*0\.07 \* price;/, 'a local variable with the same name is something else');
  const q = changeAll(M({ 'a.js': 'export const n = 1;\nconst f = (n, k = 2) => n + k;\nlist.map(n => n * 2, n);\nfunction g({ n }) { return n; }\nfunction h() { if (n) { return n; } }\n' }), { action: 'rename', from: 'n', to: 'size' }); assert.equal(q.writes.get('a.js'), 'export const size = 1;\nconst f = (n, k = 2) => n + k;\nlist.map(n => n * 2, size);\nfunction g({ n }) { return n; }\nfunction h() { if (size) { return size; } }\n');
  const s = changeAll(shop(), { action: 'rename', from: 'total', to: 'sum' }); assert.equal(s.writes.has('src/page/view.jsx'), false, 'the default import keeps its own name'); assert.match(s.writes.get('src/cart.js'), /export function sum/); assert.match(s.writes.get('src/cart.js'), /\{ total: 0/, 'a key with the same name stays'); assert.match(s.writes.get('tests/cart.test.js'), /import \{ sum \}[^]*=> sum\(/); assert.match(s.writes.get('tests/cart.test.js'), /test\('total'/); assert.match(s.text, /README\.md:1/);
  const v = changeAll(M({ 'a.js': 'export const id = 1;\nconst user = 2;\nmodule.exports = { user };\nf({ user, id: 3 });\n' }), { action: 'rename', from: 'user', to: 'person' }); assert.equal(v.writes.get('a.js'), 'export const id = 1;\nconst person = 2;\nmodule.exports = { person };\nf({ user: person, id: 3 });\n');
  assert.match(changeAll(shop(), { action: 'rename', from: 'nope', to: 'x' }).error, /not defined/); assert.match(changeAll(shop(), { action: 'rename', from: 'total', to: 'empty' }).text, /already exists/); assert.match(changeAll(shop(), { action: 'rename', from: 'a b', to: 'c' }).error, /plain names/);
  const c = changeAll(shop(), { action: 'rename', from: '.box', to: '.panel' }); assert.equal(c.writes.get('css/site.css'), '.panel { color: red }\n.panel:hover, .boxes { color: blue }\n@media (max-width: 600px) { .panel { color: green } }\n'); assert.match(c.writes.get('index.html'), /class="panel card"/); assert.match(c.writes.get('index.html'), /querySelector\("\.panel"\)/);
  const m = changeAll(M({ 'a.js': 'export class A { save() { this.save(); } }\n', 'b.js': 'import { A } from "./a.js";\nnew A().save();\nconst save = 1;\n' }), { action: 'rename', from: 'save', to: 'keep', path: 'a.js' }); assert.equal(m.writes.get('b.js'), 'import { A } from "./a.js";\nnew A().keep();\nconst save = 1;\n');
});
test('classic scripts share their globals: a rename reaches every page script', () => {
  const r = changeAll(M({ 'public/app.js': 'function toast(t) { return t; }\n', 'public/shop.js': 'toast("hi");\nx.toast();\n', 'src/w.js': 'export const a = 1; const toast = 2;\n' }), { action: 'rename', from: 'toast', to: 'note', path: 'public/app.js' }); assert.deepEqual([...r.writes.keys()], ['public/app.js', 'public/shop.js']); assert.equal(r.writes.get('public/shop.js'), 'note("hi");\nx.toast();\n');
});
test('move fixes every import, in the moved file too, and says what still names the old path', () => {
  const r = changeAll(shop(), { action: 'move', from: 'src/price.js', to: 'src/lib/money.js' }); assert.equal(r.writes.get('src/price.js'), null); assert.match(r.writes.get('src/cart.js'), /from "\.\/lib\/money\.js"/); assert.match(r.writes.get('src/page/view.jsx'), /from '\.\.\/lib\/money\.js'/);
  const c = changeAll(shop(), { action: 'move', from: 'src/cart.js', to: 'src/shop/cart.js' }); assert.match(c.writes.get('src/shop/cart.js'), /from "\.\.\/price\.js"/); assert.match(c.writes.get('src/page/view.jsx'), /from '\.\.\/shop\/cart'/, 'no extension stays no extension'); assert.match(c.text, /README\.md:1/);
  const d = changeAll(shop(), { action: 'move', from: 'src', to: 'app' }); assert.match(d.writes.get('index.html'), /src="\.\/app\/page\/view\.jsx"/); assert.equal(d.writes.has('app/page/view.jsx'), true); assert.match(d.writes.get('app/page/view.jsx'), /'\.\.\/cart'/); assert.match(changeAll(shop(), { action: 'move', from: 'src/price.js', to: 'src/cart.js' }).error, /already exists/); assert.match(changeAll(shop(), { action: 'move', from: 'zz.js', to: 'y.js' }).error, /no file or folder/);
  const p = changeAll(M({ 'pkg/__init__.py': '', 'pkg/a.py': 'from .b import x\nfrom pkg.b import y\n', 'pkg/b.py': 'x = y = 1\n' }), { action: 'move', from: 'pkg/b.py', to: 'pkg/core/b.py' }); assert.equal(p.writes.get('pkg/a.py'), 'from .core.b import x\nfrom pkg.core.b import y\n');
});
test('replace: every file that fits, counts, places outside the pattern', () => {
  const r = changeAll(shop(), { action: 'replace', from: 'color: red', to: 'color: $& tan' }); assert.match(r.writes.get('css/site.css'), /color: \$& tan/, 'plain text stays plain'); const x = changeAll(shop(), { action: 'replace', from: 'color: (\\w+)', to: 'c: $1', regex: true, glob: '*.css' }); assert.match(x.text, /Replaced 3 places in 1 file/); assert.match(x.writes.get('css/site.css'), /c: blue/); assert.match(changeAll(shop(), { action: 'replace', from: '(a+)+b', to: '', regex: true }).error, /forever/); assert.match(changeAll(shop(), { action: 'replace', from: 'COLOR: RED', to: '' }).error, /upper or lower case/); assert.match(changeAll(shop(), { action: 'other' }).error, /action/);
});
test('reading again: only the changed lines, or word that nothing changed', () => {
  const a = Array.from({ length: 200 }, (_, i) => `line number ${i + 1} of the file`), b = [...a]; b[49] = 'NEW'; b.splice(120, 2); b.splice(180, 0, 'ADDED'); const t = reread('a.js', a.join('\n'), b.join('\n')); assert.match(t, /50\tNEW/); assert.match(t, /180\t|181\tADDED/); assert.match(t, /2 lines removed here/); assert.doesNotMatch(t, /line number 90 /); assert.ok(t.length < 1200); for (const m of t.matchAll(/^\s+(\d+)\t(.*)$/gm)) assert.equal(b[m[1] - 1], m[2]);
  assert.match(reread('a.js', a.join('\n'), a.join('\n')), /has not changed/); assert.equal(reread('a.js', 'x', 'y'), '', 'a small file is simply sent again'); assert.equal(reread('a.js', a.join('\n'), a.map(x => x + '!').join('\n')), ''); assert.deepEqual(lineDiff(['a', 'b', 'c'], ['a', 'x', 'c']), [[1, 2, 1, 2]]);
});
test('tests that belong to a change, and only the failures that are new', () => {
  assert.deepEqual(testsFor(shop(), ['src/price.js']), ['tests/cart.test.js']); assert.deepEqual(testsFor(shop(), ['css/site.css']), []); assert.ok(isTest('src/a.spec.ts') && isTest('test_a.py') && isTest('a_test.go') && !isTest('tests/helpers.mjs') && !isTest('src/latest.js'));
  const A = 'TAP version 13\n# Subtest: adds\nok 1 - adds\nnot ok 2 - takes away\n  ---\n  error: Expected 1\n  ...\n', B = A + 'not ok 3 - total\n  ---\n  error: |-\n    Expected values to be strictly equal: 1 !== 2\n  code: ERR_ASSERTION\n  stack: |-\n    file:///x/cart.test.js:9:3\n'; assert.deepEqual(failuresOf(A).map(x => x.name), ['takes away']); const n = newFailures(failuresOf(A), failuresOf(B)); assert.deepEqual([n.fresh.map(x => x.name), n.old.length, n.fixed], [['total'], 1, []]); assert.match(n.fresh[0].why, /1 !== 2/);
  assert.deepEqual(failuresOf('✖ adds (3.2ms)\n FAIL  tests/a.test.ts > cart > adds\nFAILED tests/test_a.py::test_x - assert 1 == 2\n--- FAIL: TestTotal (0.00s)\nsrc/a.ts(4,2): error TS2322: Type string\n').map(x => x.name), ['adds', 'tests/a.test.ts > cart > adds', 'tests/test_a.py::test_x', 'TestTotal', 'src/a.ts: error TS2322: Type string']);
  assert.equal(resolveImport(M({ 'src/a.ts': '', 'src/ui/b/index.tsx': '' }), 'src/a.ts', './ui/b'), 'src/ui/b/index.tsx'); assert.equal(resolveImport(M({ 'src/x/a.ts': '' }), 'src/c.ts', '@/x/a.js'), 'src/x/a.ts');
});

test('tests that belong: a browser script in the tests folder is not one, unless that is how the project names its tests', () => {
  const f = shop(); f.set('tests/e2e.mjs', "import { total } from '../src/cart.js';\n"); assert.deepEqual(testsFor(f, ['src/price.js']), ['tests/cart.test.js']);
  assert.deepEqual(testsFor(M({ 'src/a.js': 'export const a = 1;\n', 'tests/a.js': "import { a } from '../src/a.js';\n" }), ['src/a.js']), ['tests/a.js']);
});
test('a file that everything imports does not drag in every test: the ones that touch it come first, and the rest are counted', () => {
  const o = { 'src/core.js': 'export const c = 1;\n', 'src/hub.js': "import { c } from './core.js';\nexport const h = c;\n", 'tests/core.test.js': "import { c } from '../src/core.js';\n", 'tests/near.test.js': "import { c } from '../src/core.js';\n" }; for (let i = 0; i < 20; i++) o[`tests/far${i}.test.js`] = "import { h } from '../src/hub.js';\n"; const f = M(o);
  assert.deepEqual(testsNear(f, ['src/core.js']), { run: ['tests/core.test.js', 'tests/near.test.js'], more: 20 }); const hub = testsNear(f, ['src/hub.js']); assert.equal(hub.run.length, 12); assert.equal(hub.more, 8);
  assert.deepEqual(testsNear(shop(), ['src/price.js']), { run: ['tests/cart.test.js'], more: 0 }); assert.equal(testsFor(f, ['src/core.js']).length, 22);
});
test('replace: a word edge written as "\\b" in a JavaScript string still works', () => {
  assert.match(changeAll(shop(), { action: 'replace', from: '\bred\b', to: 'tan', regex: true, glob: '*.css' }).text, /Replaced \d+ places? in 1 file/);
});

test('codeMap: a name used in many places is listed whole, one line for each file, with calls told apart from mentions', () => {
  const files = new Map([['src/core.js', 'export function limited(k) {\n  return k;\n}\n']]);
  for (let i = 0; i < 40; i++) files.set(`src/f${i}.js`, `import { limited } from './core.js';\nexport function one${i}() {\n  limited(1);\n  limited(2);\n}\n${i ? '' : 'export const keep = [limited];\n'}`);
  files.set('tests/a.test.js', "import { limited } from '../src/core.js';\nlimited(3);\n");
  const all = codeMap(files, { find: 'limited' }).text; assert.match(all, /Used on 82 lines \(81 of them call it\):/); for (let i = 0; i < 40; i++) assert.ok(all.includes(`src/f${i}.js: one${i} 3,4`), 'f' + i); assert.match(all, /src\/f0\.js: one0 3,4 · keep 6≠/); assert.ok(!/and more in/.test(all));
  const t = codeMap(files, { find: 'limited', path: 'tests' }).text; assert.match(t, /src\/core\.js:1-3 function limited/); assert.match(t, /Used on 1 line in tests\/, and on 81 outside tests\/:/); assert.match(t, /tests\/a\.test\.js\n\s+2\t/);
  assert.match(codeMap(files, { find: 'one3', path: 'tests' }).text, /Not used anywhere else|Not used in tests/);
});
