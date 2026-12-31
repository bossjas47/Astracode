// โค้ดเทียบเท่าที่ same_results ยื่นให้โมเดล: เทียบกับ PHP และ Python ของจริงทีละค่า
const { test } = require('node:test'), assert = require('node:assert/strict'), { spawnSync } = require('child_process');
const { waysFor, _ways } = require('../sameways');
const has = (c, a) => spawnSync(c, a).status === 0, PHP = has('php', ['-r', 'exit(PHP_VERSION_ID >= 80000 ? 0 : 1);']), PYTHON = ['python3', 'python'].find(c => has(c, ['-c', 'import sys; sys.exit(sys.version_info < (3, 6))']));
const NUMS = [0, 0.5, 1.5, 2.5, -0.5, -1.5, -2.5, 0.125, 0.375, 1.005, 2.675, 1.115, 10.075, 1234.565, -1234.565, 5.055, 1.45, 8.345, 33.335, 0.285, 1e6, 1234567.891, 99999.995, 0.005, 0.004, -0.004, 100, 19.99, 59.97, 4.1979, 64.1679, 1e-7, 123456789.125, 0.1 + 0.2, 1.1 * 3, -7.555]; for (let i = 1; i < 400; i++) NUMS.push(+(i * 1.07 / 8).toFixed(6), i * 0.07, i * 0.005);
const TEXT = ['', '0', 'Hello World', 'ภาษาไทย ABC', ' \t x \n', '\u00a0nbsp\u00a0', '<a href="x">\'&\'</a>', 'a/b?c=d e~f*(g)!', 'éÀz', '12abc', '-3.9', 'emoji 😀 x', 'price-', '--x--'];
const js = (set, k) => { const need = [...set[k].needs, k]; return need.map(n => (typeof set[n].js === 'function' ? set[n].js('') : set[n].js)).join('\n'); };
const ours = (set, k, name) => new Function(`${js(set, k)}\nreturn ${name};`)();
function php(expr, rows) { const r = spawnSync('php', ['-d', 'precision=17', '-d', 'serialize_precision=-1', '-r', `$o = []; foreach (json_decode(stream_get_contents(STDIN), true) as $a) $o[] = ${expr}; echo json_encode($o, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);`], { input: JSON.stringify(rows), encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr + r.stdout); return JSON.parse(r.stdout); }
function py(expr, rows) { const r = spawnSync(PYTHON, ['-I', '-c', `import json, sys\nprint(json.dumps([${expr} for a in json.loads(sys.stdin.buffer.read())]))`], { input: JSON.stringify(rows), encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); }
const same = (rows, old, fn) => rows.forEach((a, i) => assert.ok(Object.is(fn(...a), old[i]) || (fn(...a) === 0 && old[i] === 0) || JSON.stringify(fn(...a)) === JSON.stringify(old[i]), `${JSON.stringify(a)}: ${JSON.stringify(old[i])} in the old language, ${JSON.stringify(fn(...a))} here`));

test('PHP: every equivalent gives what PHP gives', { skip: !PHP && 'no php here' }, () => {
  const S = _ways.PHP, both = NUMS.flatMap(v => [0, 1, 2, 3].map(d => [v, d]));
  same(both, php('round($a[0], $a[1])', both), ours(S, 'round', 'phpRound')); const neg = NUMS.map(v => [v * 100, -2]); same(neg, php('round($a[0], $a[1])', neg), ours(S, 'round', 'phpRound'));
  same(both, php('number_format($a[0], $a[1])', both), ours(S, 'number_format', 'numberFormat')); const eu = NUMS.map(v => [v, 2, ',', '.']); same(eu, php("number_format($a[0], 2, ',', '.')", eu), ours(S, 'number_format', 'numberFormat'));
  const t = TEXT.map(x => [x]), any = [...t, [0], [1], [null], [true], [false], [[]], [[0]], [1.9], [-1.9]];
  same(any, php('empty($a[0])', any), ours(S, 'empty', 'empty')); const flat = any.filter(([x]) => !Array.isArray(x)); same(flat, php('(int) $a[0]', flat), ours(S, 'int', 'toInt')); same(flat, php('(float) $a[0]', flat), ours(S, 'float', 'toFloat'));
  for (const [k, f] of [['strlen', 'strlen'], ['strtolower', 'strtolower'], ['strtoupper', 'strtoupper'], ['ucfirst', 'ucfirst'], ['trim', 'trim'], ['htmlspecialchars', 'htmlspecialchars'], ['urlencode', 'urlencode']]) same(t, php(`${f}($a[0])`, t), ours(S, k, f));
  const dash = t.map(([x]) => [x, '-']); same(dash, php('trim($a[0], $a[1])', dash), ours(S, 'trim', 'trim')); const cut = [['Hello World', 0, 5], ['Hello World', -5, 3], ['Hello World', 6], ['Hello World', 1, -2], ['abc', 5, 2], ['ภาษา', 0, 6], ['abc', -9, 2]]; same(cut, php('substr($a[0], $a[1], $a[2] ?? null)', cut), ours(S, 'substr', 'substr'));
  for (const flags of ['0', 'JSON_UNESCAPED_SLASHES', 'JSON_UNESCAPED_UNICODE']) { const code = waysFor('a.php', `<?php echo json_encode($x, ${flags});`).match(/```js\n([^]*?)\n```/)[1], fn = new Function(code + '\nreturn jsonEncode;')(), rows = [[{ a: 'ก/ข', b: [1, 2.5, null, true], c: '"x" <é😀>' }], [['/']], ['ไทย']]; same(rows, php(`json_encode($a[0], ${flags})`, rows), fn); }
});
test('Python: every equivalent gives what Python gives', { skip: !PYTHON && 'no python here' }, () => {
  const S = _ways.PY, both = NUMS.flatMap(v => [0, 1, 2, 3].map(d => [v, d])); same(both, py('float(round(a[0], a[1]))', both), ours(S, 'round', 'pyRound')); same(both, py("f'{a[0]:.{a[1]}f}'", both), ours(S, 'format', 'fixed'));
  const comma = NUMS.map(v => [v, 2, true]); same(comma, py("f'{a[0]:,.2f}'", comma), ours(S, 'format', 'fixed')); const pairs = [[7, 3], [-7, 3], [7, -3], [-7, -3], [0, 5], [7.5, 2], [-7.5, 2]]; same(pairs, py('a[0] // a[1]', pairs), ours(S, 'floordiv', 'floorDiv')); same(pairs, py('a[0] % a[1]', pairs), ours(S, 'mod', 'mod'));
  const t = [...TEXT.map(x => [x]), [[1, 2]], [{ a: 1 }]]; same(t, py('len(a[0])', t), ours(S, 'len', 'len')); const lists = [[[10, 9, 1]], [['b', 'a', 'Z', 'ข', 'ก']]], cmp = ours(S, 'sorted', 'byValue'); same(lists, py('sorted(a[0])', lists), l => [...l].sort(cmp));
  for (const [src, arg] of [['json.dumps(x)', ''], ['json.dumps(x, ensure_ascii=False)', ', ensure_ascii=False']]) { const fn = new Function(waysFor('a.py', src).match(/```js\n([^]*?)\n```/)[1] + '\nreturn dumps;')(), rows = [[{ a: 'ก/ข', b: [1, 2.5, null, true], c: '"x" <é😀>' }], [['/']], [[]], [{}]]; same(rows, py(`json.dumps(a[0]${arg})`, rows), fn); }
});
test('only what the old file calls is given, comments do not count, other languages get nothing', () => {
  const w = waysFor('old/price.php', "<?php\n// number_format() is not used\nfunction a($x) { return round($x * 1.07, 2); }\nfunction s($t) { return trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($t)), '-'); }");
  for (const n of ['phpRound', 'const trim', 'strtolower']) assert.ok(w.includes(n), n); for (const n of ['numberFormat', 'jsonEncode', 'strlen']) assert.ok(!w.includes(n), n); assert.match(w, /without the u flag works on bytes/);
  assert.equal(waysFor('a.php', '<?php function f($a) { return $a . "x"; }'), ''); assert.equal(waysFor('a.rb', 'x.round(2)'), ''); assert.equal(waysFor('a.php', '<?php $o->round(3); Money::round(2);'), '');
});
