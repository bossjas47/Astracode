// ฟังก์ชันล้วนของหน้า Code ดึงจากไฟล์จริงมารันใน Node (ไม่ต้องมีเบราว์เซอร์)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/code.js'), 'utf8');
const pick = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const ctx = new Function('L4', `${pick('const bareText', 'function nodeFrame')}\n${pick('const NOT_FILE_LANG', 'function lineDiff')}\n${pick('function stepsOf', 'function stepsBar')}\nreturn { changesOf, stepsOf, stripTools, applyEdits, problemOf, isEditBody, looseCode, runsOf, cmdHead };`)((th, en) => en);

test('changesOf: path= blocks, heading-named blocks, ignores shell and plain examples', () => {
  const t = '# `index.html`\n```html\n<h1>x</h1>\n```\n\n```js path=a.js\nlet a\n```\n\nรัน:\n```bash\nnpm i\n```\n\nตัวอย่าง:\n```js\nconsole.log(1)\n```\nDELETE path=old.txt';
  const c = ctx.changesOf(t);
  assert.deepEqual(c.map(x => x.path), ['index.html', 'a.js', 'old.txt']);
  assert.equal(c[0].content, '<h1>x</h1>\n'); assert.ok(c[2].del);
});

test('tool lines glued to prose are parsed and stripped without eating the prose', () => {
  const t = 'ตรวจก่อนครับREAD path=index.html\nREAD path=main.pyกำลังอ่านไฟล์\nGREP btn';
  assert.deepEqual(ctx.stepsOf(t).map(s => s.op + ':' + s.arg), ['READ:index.html', 'READ:main.py', 'GREP:btn']);
  const out = ctx.stripTools(t);
  assert.ok(out.includes('ตรวจก่อนครับ') && out.includes('กำลังอ่านไฟล์') && !out.includes('READ') && !out.includes('GREP'), out);
});

// \u2063\u2063 = ตัวคั่นที่มองไม่เห็น หน้าขั้นตอน/ความคิดรอบใหม่ ในข้อความจริง
test('a RUN line is found after a step mark, over several lines, and never inside a code block', () => {
  const M = '\u2063\u2063';
  assert.deepEqual(ctx.runsOf(`แก้แล้วครับ${M}RUN node check.mjs\nSTOP${M}`), ['node check.mjs']);
  assert.deepEqual(ctx.runsOf('RUN npm test\n  RUN node a.js  \nRUN node b.js\nRUN node c.js'), ['npm test', 'node a.js', 'node b.js']); // สูงสุด 3 คำสั่ง
  assert.deepEqual(ctx.runsOf(`RUN npm test${M}แก้อีกจุด${M}RUN npm test`), ['npm test']); // สั่งซ้ำในคำตอบเดียว = รันครั้งเดียว
  assert.deepEqual(ctx.runsOf('```bash\nRUN npm test\n```\nWe RUN it later.\nRUNNING'), []);
  const here = "node --input-type=module - <<'EOF'\nimport { f } from './s.js';\nREAD path=x\nRUN not a command\n  EOF2\nconsole.log(`${f(1)}`);\nEOF";
  assert.deepEqual(ctx.runsOf(`ตรวจ${M}RUN ${here}\nRUN node b.js\nสรุป`), [here, 'node b.js']);
  assert.deepEqual(ctx.runsOf("RUN node <<EOF\nconsole.log(1)"), ["node <<EOF\nconsole.log(1)"]); // ยังพิมพ์ไม่จบ
  assert.deepEqual(ctx.runsOf('RUN node -e "console.log(1 << 2)"\nafter'), ['node -e "console.log(1 << 2)"']);
  assert.deepEqual(ctx.stepsOf(`x${M}RUN ${here}\nREAD path=a.js`).map(s => s.op + ':' + s.arg), ["RUN:node --input-type=module - <<'EOF' …", 'READ:a.js']);
  assert.equal(ctx.cmdHead('npm test'), 'npm test');
});
test('what the customer reads: no command lines, no script body, no stray STOP, and the words around them stay', () => {
  const M = '\u2063\u2063', vis = t => ctx.stripTools(t).replace(/\u2063/g, '|');
  assert.equal(vis(`แก้แล้วครับ${M}RUN node check.mjs\nSTOP${M}ผ่านทุกข้อครับ`).replace(/\s+/g, ' '), 'แก้แล้วครับ || ||ผ่านทุกข้อครับ');
  assert.equal(vis("Checking.\nRUN node <<'EOF'\nconsole.log('hidden');\nEOF\nSTOP\nDone."), 'Checking.\n\nDone.');
  assert.equal(vis("Checking.\nRUN node <<'EOF'\nconsole.log('hid"), 'Checking.');
  assert.equal(vis('Press the button marked\nSTOP\nto end it.'), 'Press the button marked\nSTOP\nto end it.'); // คำว่า STOP ในคำตอบทั่วไปไม่หาย
  assert.equal(vis('IMAGE a red boat -> images/b.jpg\nSTOP'), '');
});

test('biLang picks the Thai or English half of "ไทย || English" text, deep in objects', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/app.js'), 'utf8');
  const code = app.slice(app.indexOf('const biLang'), app.indexOf('async function api('));
  const run = lang => new Function('window', code + '\nreturn biLang;')({ LANG: lang });
  const d = { note: 'ปิดปรับปรุง || Maintenance', plans: [{ name: 'Pro', desc: 'คุ้มสุด || Best value' }], n: 3 };
  assert.deepEqual(run('th')(d), { note: 'ปิดปรับปรุง', plans: [{ name: 'Pro', desc: 'คุ้มสุด' }], n: 3 });
  assert.deepEqual(run('en')(d), { note: 'Maintenance', plans: [{ name: 'Pro', desc: 'Best value' }], n: 3 });
});

const edit = (path, ...pairs) => '```js path=' + path + '\n' + pairs.map(([a, b]) => `<<<<<<< SEARCH\n${a}\n=======\n${b}\n>>>>>>> REPLACE`).join('\n') + '\n```';
const SRC = 'function a() {\n  return 1;\n}\n\nfunction b() {\n  return 2;\n}\n';

test('SEARCH/REPLACE: exact edit, several pairs, whitespace-tolerant match, idempotent re-run', () => {
  const get = p => p === 'x.js' ? SRC : null;
  const one = ctx.changesOf(edit('x.js', ['  return 1;', '  return 10;']), get)[0];
  assert.equal(one.content, SRC.replace('return 1;', 'return 10;')); assert.ok(one.edit);
  const two = ctx.changesOf(edit('x.js', ['  return 1;', '  return 10;'], ['  return 2;', '  return 20;']), get)[0];
  assert.equal(two.content, SRC.replace('return 1;', 'return 10;').replace('return 2;', 'return 20;'));
  const loose = ctx.changesOf(edit('x.js', ['return 2;   ', '  return 22;']), get)[0]; // ต่างแค่ช่องว่างท้าย/การเยื้อง
  assert.equal(loose.content, SRC.replace('  return 2;', '  return 22;'));
  const done = ctx.changesOf(edit('x.js', ['  return 1;', '  return 10;']), p => SRC.replace('return 1;', 'return 10;'))[0];
  assert.equal(done.content, SRC.replace('return 1;', 'return 10;'), 'applying again changes nothing');
});

test('SEARCH/REPLACE: missing, ambiguous and unknown-file edits report an error instead of writing', () => {
  const get = p => p === 'x.js' ? SRC : null;
  assert.match(ctx.changesOf(edit('x.js', ['  return 99;', 'x']), get)[0].error, /ไม่พบ/);
  assert.match(ctx.changesOf(edit('x.js', ['}', 'x']), get)[0].error, /ซ้ำหลายที่/);
  assert.match(ctx.changesOf(edit('new.js', ['a', 'b']), get)[0].error, /ยังไม่มี/);
  const create = ctx.changesOf(edit('new.js', ['', 'const a = 1;']), get)[0];
  assert.equal(create.content, 'const a = 1;\n', 'empty SEARCH creates a new file');
  // ไฟล์ที่มี ``` ข้างใน: ทั้งแบบที่เครื่องมือส่ง (คั่นไว้) และแบบที่โมเดลพิมพ์เอง
  const hid = '`\u2064`\u2064`'.replace(/\u2064`$/, '`'), inner = ctx.changesOf('```md path=R.md\n# a\n```bash\nnpm i\n```\nend\n```\n\n```js path=z.js\nconst f = "```";\nlet z;\n```\n```js path=q.js\nconst g = "' + hid + '";\n```', get); assert.deepEqual(inner.map(c => c.content), ['# a\n```bash\nnpm i\n```\nend\n', 'const f = "```";\nlet z;\n', 'const g = "```";\n']);
  const plain = ctx.changesOf('```js path=y.js\nlet y = 1;\n```', get)[0];
  assert.equal(plain.content, 'let y = 1;\n', 'whole-file blocks still work');
});

test('problemOf: bad JSON, JS syntax errors and suspicious shrinking are caught; valid files pass', () => {
  assert.match(ctx.problemOf('a.json', '{"a": }', ''), /JSON/);
  assert.equal(ctx.problemOf('a.json', '{"a": 1}', ''), '');
  assert.match(ctx.problemOf('a.js', 'function (', ''), /syntax error/);
  assert.equal(ctx.problemOf('a.js', 'const x = await Promise.resolve(1);', ''), '', 'top-level await is fine');
  assert.equal(ctx.problemOf('a.js', "import x from './x.js';\nexport default x;", ''), '', 'modules are not judged');
  assert.equal(ctx.problemOf('a.js', 'const el = <div>{x</div>;', ''), '', 'JSX-looking files are not judged');
  assert.match(ctx.problemOf('big.js', 'x', 'y'.repeat(3000)), /หดลง/);
  assert.equal(ctx.problemOf('notes.md', 'x', 'y'.repeat(3000)), '', 'docs may shrink');
});

test('unpathed code: a same-language, nearly whole-file block becomes a "guess" card for the open file; fragments are not guessed', () => {
  const html = '<!DOCTYPE html>\n<html>\n<body>\n  <h1>A</h1>\n  <button>x</button>\n</body>\n</html>\n', get = p => p === 'index.html' ? html : null, act = { path: 'index.html' };
  const whole = '```html\n<!DOCTYPE html>\n<html>\n<body>\n  <h1>B</h1>\n  <button>x</button>\n</body>\n</html>\n```';
  const g = ctx.changesOf('เสร็จแล้ว\n' + whole, get, act);
  assert.equal(g.length, 1); assert.equal(g[0].path, 'index.html'); assert.ok(g[0].guess); assert.match(g[0].content, /<h1>B<\/h1>/);
  assert.deepEqual(ctx.changesOf('```html\n<h1>B</h1>\n```', get, act), [], 'a fragment is too short to guess');
  assert.deepEqual(ctx.changesOf(whole, get, { path: 'style.css' }), [], 'language must match the open file');
  assert.deepEqual(ctx.changesOf(whole, get, null), [], 'no open file, no guess');
  assert.equal(ctx.looseCode('```html\n<h1>x</h1>\n```').length, 1); assert.equal(ctx.looseCode('```bash\nls\n```\n```js path=a.js\nx\n```').length, 0);
  assert.equal(ctx.looseCode('```remember\nแพ้ถั่ว\n```\n```remember 12\nใช้ Bun\n```').length, 0, 'an offered memory is not code to put into a file');
});

test('safeNext only accepts in-site paths (no open redirect)', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/app.js'), 'utf8');
  const safeNext = new Function(app.slice(app.indexOf('const safeNext'), app.indexOf('async function api(')) + '\nreturn safeNext;')();
  for (const ok of ['/chat', '/code?p=3', '/plans?topup=1']) assert.equal(safeNext(ok), ok);
  for (const bad of ['https://evil.com', '//evil.com', '/\\evil.com', 'javascript:alert(1)', '', null, undefined, 'evil.com']) assert.equal(safeNext(bad), '/chat', String(bad));
});

test('every page loads only scripts that exist, every script parses, the manifest is valid JSON', async () => {
  const { existsSync } = await import('node:fs'); const { execFileSync } = await import('node:child_process');
  const pub = join(dirname(fileURLToPath(import.meta.url)), '../public');
  for (const h of readdirSync(pub).filter(f => f.endsWith('.html'))) for (const m of readFileSync(join(pub, h), 'utf8').matchAll(/<script[^>]*\ssrc="\/([^"]+)"/g)) assert.ok(existsSync(join(pub, m[1])), `${h} loads missing /${m[1]}`);
  for (const f of readdirSync(pub).filter(f => f.endsWith('.js') && !['node-runner.js', 'cm.js', 'fb.js'].includes(f))) execFileSync(process.execPath, ['--check', join(pub, f)]);
  const man = JSON.parse(readFileSync(join(pub, 'manifest.json'), 'utf8')); assert.equal(man.share_target.action, '/share-in'); assert.equal(man.share_target.method, 'POST'); // ไฟล์ต้องส่งแบบ POST multipart
  const app = readFileSync(join(pub, 'app.js'), 'utf8'), shop = readFileSync(join(pub, 'shop.js'), 'utf8');
  assert.ok(shop.includes('PAGES.plans = plansPage') && shop.includes('PAGES.pricing = pricing') && !/^async function plansPage/m.test(app), 'plans and pricing pages live in shop.js');
});

test('Code: messages the app sends for the user ask for an English reply only when the user works in English', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/app.js'), 'utf8'), f = new Function(`${app.slice(app.indexOf('const EN_NOTE'), app.indexOf('\n', app.indexOf('const askedInEnglish')))}\nreturn { askedInEnglish, EN_NOTE };`)(), user = (content, auto) => ({ role: 'user', content, auto }), ai = { role: 'assistant', content: 'done' };
  const tree = '\n\n[ไฟล์ทั้งหมดในโปรเจกต์]\nindex.html\n\n[เนื้อหาไฟล์ที่เปิดอยู่]\nindex.html:\n<h1>ร้านกาแฟ</h1>';
  assert.equal(f.askedInEnglish([user('Make the order button green' + tree), ai]), true);
  assert.equal(f.askedInEnglish([user('Make the order button green' + tree), ai, user('ตรวจผลลัพธ์อัตโนมัติ รอบ 1', true), ai, user('ตรวจผลลัพธ์อัตโนมัติ รอบ 2')]), true); // หลังโหลดหน้าใหม่ไม่มีป้าย auto
  assert.equal(f.askedInEnglish([user('Make the order button green'), ai, user('ทำปุ่ม order เป็นสีเขียว' + tree), ai]), false);
  assert.equal(f.askedInEnglish([user('ok, เอาแบบนี้')]), false); assert.equal(f.askedInEnglish([]), false); assert.equal(f.askedInEnglish(undefined), false); assert.equal(f.askedInEnglish([user('你好')]), false);
  assert.equal(f.askedInEnglish([user('Make a tea page\n\n[Kyber Design]\nผู้ใช้ล็อกส่วนเหล่านี้'), ai, user('[ผลรัน Python]\n3')]), true);
  assert.match(src, /auto\.text \+ \(askedInEnglish\(IDE\.msgs\) \? EN_NOTE : ''\)/); assert.match(src, /\.replace\(CHECK_RE, ''\)\.replace\(KD_RE, ''\)\.replace\(EN_NOTE, ''\)/); // ส่งไปกับข้อความ แต่ไม่โชว์ในบับเบิล
});

test('Code mode: every path that ends a send puts the send button back (no stuck stop button)', () => {
  const code = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/code.js'), 'utf8');
  const fn = code.slice(code.indexOf('async function codeSend'), code.indexOf('// ---------- AI ดูผลลัพธ์เอง'));
  const resumeReturn = fn.slice(fn.indexOf('if ((reload || resume'), fn.indexOf('IDE.busy = false; $(\'#cgo\').innerHTML = ic(\'up\'); $(\'#cgo\').classList.remove(\'stop\'); drawAI();\n  // โหมดอัตโนมัติ'));
  assert.ok(fn.includes('if ((reload || resume') && /IDE\.busy = false/.test(resumeReturn) && /classList\.remove\('stop'\)/.test(resumeReturn), 'the resume early-return must reset busy and the button');
  const sent = fn.slice(fn.indexOf('if (sent) {'), fn.indexOf('if ((reload || resume')); assert.ok(/IDE\.busy = false/.test(sent) && /classList\.remove\('stop'\)/.test(sent), 'a message that arrived although the line broke must do the same');
});

test('fenceBare wraps unfenced code runs for display and leaves prose and fenced replies alone', () => {
  const code = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/code.js'), 'utf8');
  const fb = new Function(`${code.slice(code.indexOf('const CODE_LINE'), code.indexOf('const stripTools'))}\nreturn fenceBare;`)();
  const bare = 'function chunkify(str, size) {\nconst out = [];\nconst s = String(str || \'\');\nfor (let i = 0; i < s.length; i += size) out.push(s.slice(i, i + size));\nreturn out;\n}\n\n/* ── live ── */\nasync function liveStream(a, b) {\nconst mt = a.metrics;\nconst url = settings.baseUrl;\n}';
  const r = fb(bare); assert.ok(r.startsWith('```js\nfunction chunkify') && r.trim().endsWith('```'), r);
  assert.equal(fb('```js\nlet a = 1;\n```\nเสร็จแล้ว'), '```js\nlet a = 1;\n```\nเสร็จแล้ว', 'already fenced');
  const prose = 'ผมแก้ไฟล์ให้แล้ว: ปรับสีปุ่มเป็นสีน้ำเงิน และเพิ่มคำอธิบายให้ชัดขึ้น ลองเปิดดูผลได้เลยครับ ถ้ายังไม่ถูกใจบอกได้';
  assert.equal(fb(prose), prose);
  const mixed = 'แก้ฟังก์ชันนี้:\nconst a = 1;\nconst b = 2;\nlet c = a + b;\nreturn c;\nแล้วลองรันดู ถ้ามีปัญหาบอกได้ครับ ขอบคุณ';
  const m = fb(mixed); assert.ok(m.includes('```js\nconst a = 1;') && m.includes('return c;\n```\nแล้วลองรันดู'), m);
  const short = 'const a = 1;\nconst b = 2;'; assert.equal(fb(short), short, 'two lines are not wrapped');
});

test('the chat page uses icons instead of emoji on its buttons', () => {
  const chat = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/chat.js'), 'utf8');
  assert.ok(!/[\u{1F44D}\u{1F44E}\u{1F50A}\u{1F4A1}\u{1F4C4}]/u.test(chat));
});

test('per-hunk diff: separate changes become separate hunks; applying only some keeps the rest as before', () => {
  const f = new Function(`${pick('function hunksOf', 'function showDiff')}\nreturn { hunksOf, pickHunks };`)();
  const a = ['a', 'b', 'c', 'd', 'e', 'f', 'g'], b = ['a', 'B', 'c', 'd', 'e', 'f', 'g', 'h'];
  const d = f.hunksOf(a, b); assert.equal(d.hunks.length, 2);
  assert.equal(f.pickHunks(d, new Set([0, 1])), b.join('\n'));
  assert.equal(f.pickHunks(d, new Set([1])), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].join('\n'));
  assert.equal(f.pickHunks(d, new Set()), a.join('\n'));
});

test('applyEdits: an insert-only edit (REPLACE contains SEARCH) applies once, not again on re-render', () => {
  const body = '<<<<<<< SEARCH\nlet a = 1;\n=======\nlet a = 1;\nlet b = 2;\n>>>>>>> REPLACE';
  const once = ctx.applyEdits('let a = 1;\nrun();\n', body).content;
  assert.equal(once, 'let a = 1;\nlet b = 2;\nrun();\n');
  assert.equal(ctx.applyEdits(once, body).content, once, 'second pass is a no-op');
});

test('APK attach: binary AndroidManifest/layout decode to XML, dex lists the app classes (real apktool-built APK)', async () => {
  const chat = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/chat.js'), 'utf8');
  const fns = new Function(chat.slice(chat.indexOf('function axmlToText'), chat.indexOf('async function apkFiles')) + '\nreturn { axmlToText, dexClasses };')();
  const { execFileSync } = await import('node:child_process');
  const apk = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/demo.apk');
  const get = n => new Uint8Array(execFileSync('unzip', ['-p', apk, n]));
  const man = fns.axmlToText(get('AndroidManifest.xml'));
  assert.match(man, /<manifest xmlns:android="http:\/\/schemas.android.com\/apk\/res\/android"/);
  assert.match(man, /package="com.demo.app"/); assert.match(man, /android:name="android.permission.INTERNET"/); assert.match(man, /android:exported="true"/);
  assert.match(man, /<\/application>/);
  const lay = fns.axmlToText(get('res/layout/main.xml')); assert.match(lay, /android:layout_height="16dp"/); assert.match(lay, /<TextView .* \/>/);
  assert.deepEqual(fns.dexClasses(get('classes.dex')), ['com.demo.app.MainActivity']);
  assert.equal(fns.axmlToText(new TextEncoder().encode('<a/>')), null);
});

test('effortFor: a user who never picked a level starts at Medium on thinking models; a saved choice (even Instant) is kept', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/app.js'), 'utf8');
  const a = app.indexOf('const EFFORT_INFO'), b = app.indexOf('\n}\n', app.indexOf('function modelEfforts')) + 3;
  const code = app.slice(a, b) + '\nreturn effortFor;'; // EFFORT_INFO, DEFAULT_EFFORTS, effortFor, modelEfforts อยู่ติดกัน
  const run = saved => new Function('localStorage', code)({ getItem: () => saved });
  const claude = { effort: 'anthropic' }, flat = { effort: 'none' };
  assert.equal(run(null)(claude, ''), 'medium', 'never chose: Medium');
  assert.equal(run('')(claude, ''), '', 'chose Instant before: stays Instant');
  assert.equal(run('high')(claude, 'high'), 'high');
  assert.equal(run(null)(flat, ''), '', 'model without thinking: unchanged');
});

test('levels: only what a model really does is offered, and a saved level it does not have never costs more than it should', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/app.js'), 'utf8');
  const a = app.indexOf('const EFFORT_INFO'), b = app.indexOf('\n}\n', app.indexOf('function modelEfforts')) + 3;
  const run = saved => new Function('localStorage', app.slice(a, b) + '\nreturn { effortFor, modelEfforts, EFFORT_INFO };')({ getItem: () => saved });
  const { modelEfforts, EFFORT_INFO } = run(null), openai = effort_levels => ({ effort: 'openai', effort_levels });
  assert.deepEqual(modelEfforts(openai(null)), ['low', 'medium', 'high', 'xhigh'], 'these models always think first: no Instant');
  assert.deepEqual(modelEfforts(openai('low,medium,high,xhigh,max')), ['low', 'medium', 'high', 'xhigh'], 'Max is sent as Extra High: one of them is shown');
  assert.deepEqual(modelEfforts(openai('none,low,high')), ['', 'low', 'high']); assert.deepEqual(modelEfforts({ effort: 'anthropic', effort_levels: 'low,medium,high' }), ['low', 'medium', 'high']); assert.deepEqual(modelEfforts({ effort: 'none' }), []);
  for (const v of ['', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'on']) assert.equal(EFFORT_INFO[v].length, 3, v);
  const pick = (saved, m) => run(saved).effortFor(m, saved);
  assert.equal(pick('', openai(null)), 'low', 'Instant → the lightest'); assert.equal(pick('max', openai('low,medium,high,xhigh,max')), 'xhigh', 'Max → what it always sent'); assert.equal(pick('max', openai(null)), 'medium'); assert.equal(pick('xhigh', openai('low,medium,high')), 'medium');
  assert.equal(pick('', { effort: 'deepseek' }), ''); assert.equal(pick('xhigh', { effort: 'anthropic' }), ''); assert.equal(pick('on', openai(null)), 'medium');
  for (const saved of [null, '', 'low', 'medium', 'high', 'max', 'on']) assert.equal(pick(saved, { effort: 'deepseek', effort_levels: 'high' }), 'high', 'a model with one level always uses it, whatever is saved: ' + saved);
});

test('a file the AI names with spaces or in quotes keeps its whole name, on the box, when downloaded and in the zip', () => {
  const at = join(dirname(fileURLToPath(import.meta.url)), '../public'), app = readFileSync(at + '/app.js', 'utf8'), line = (s, k) => s.slice(s.indexOf(k), s.indexOf('\n', s.indexOf(k)));
  const { blockFile, fileBlocks } = new Function(`${line(app, 'const blockFile')}\n${line(readFileSync(at + '/chat.js', 'utf8'), 'const fileBlocks')}\nreturn { blockFile, fileBlocks };`)();
  for (const [info, want] of [['csv file=data.csv', 'data.csv'], ['html file="index.html"', 'index.html'], ["css file='css/site.css' v2", 'css/site.css'], ['csv file="ยอดขาย ธ.ค. 2569.csv"', 'ยอดขาย ธ.ค. 2569.csv'], ['csv file=ยอดขาย ธันวาคม.csv', 'ยอดขาย ธันวาคม.csv'], ['md file=report v1.2 final.md', 'report v1.2 final.md'], ['python file=app.py # entry of main.txt', 'app.py'],
    ['file=Dockerfile', 'Dockerfile'], ['make file=Makefile path=src/a.c', 'Makefile'], ['text file=.env', '.env'], ['html {file=index.html}', 'index.html'], ['json', ''], ['html file=', ''], ['html profile=x.html', '']]) assert.equal(blockFile(info), want, info);
  const F = '`'.repeat(3), said = `${F}csv file="ยอดขาย ธันวาคม.csv"\nก,ข\n${F}\n${F}js file=../../src/a.js\nx\n${F}\n${F}js\ny\n${F}`; assert.deepEqual(fileBlocks(said), [{ path: 'ยอดขาย ธันวาคม.csv', text: 'ก,ข\n' }, { path: 'src/a.js', text: 'x\n' }]);
});

test('chat display: callouts, charts, follow-up buttons and summary fold', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/app.js'), 'utf8');
  const code = app.slice(app.indexOf('const esc'), app.indexOf('\n', app.indexOf('const esc'))) + '\n' + app.slice(app.indexOf('const ICONS'), app.indexOf('// แยกบล็อกคำถามของ AI'));
  const { md, parseFollow, followHTML, splitSummary, chartData } = new Function('pageName', 'L4', `${code}\nreturn { md, parseFollow, followHTML, splitSummary, chartData };`)(() => 'chat', th => th);
  // รูปที่ AI สร้าง: มีปุ่มดาวน์โหลดเป็นไอคอน · รูปจากที่อื่นไม่ได้กรอบนี้
  assert.match(md('![แมว](/api/img/1/a.png)'), /<img class="gen" src="\/api\/img\/1\/a\.png"[^>]*><button type="button" class="img-dl"[^>]*><svg/); assert.ok(!md('![x](https://example.com/a.png)').includes('genfig'));
  // ตารางระหว่างที่ AI ยังพิมพ์ไม่จบ: เป็นตารางตั้งแต่หัวแถว ไม่มี | ดิบโผล่ให้เห็น
  const T = '| เมนู | ทุน |\n| --- | --- |\n| ชาไทย | 21 |', plain = h => h.replace(/<[^>]+>/g, ' ');
  assert.match(md(T), /<th>เมนู<\/th><th>ทุน<\/th><\/tr><tr><td>ชาไทย<\/td><td>21<\/td><\/tr><\/table>/);
  for (const cut of ['| เมนู | ทุ', '| เมนู | ทุน |', '| เมนู | ทุน |\n', '| เมนู | ทุน |\n|', '| เมนู | ทุน |\n| -', '| เมนู | ทุน |\n| --- | -', T + '\n|', T + '\n| กาแฟ', T + '\n| กาแฟ | 2']) { const h = md('ลองดู\n' + cut); assert.match(h, /^<p>ลองดู<\/p><div class="tw"><table><tr><th>เมนู/, cut); assert.ok(!plain(h).includes('|'), cut + ' → ' + plain(h)); }
  assert.match(md(T + '\n| กาแฟ'), /<td>กาแฟ<\/td><td><\/td><\/tr>/, 'a row being typed keeps every column'); assert.ok(!md(T + '\n|').includes('<td></td>'), 'a lone | is not a row yet');
  // ตัวหนา โค้ด ลิงก์ที่ยังพิมพ์ไม่จบ: ไม่มีเครื่องหมายดิบแวบขึ้นมาระหว่างที่คำตอบไหล
  for (const full of ['1. **นั่งใต้ต้นมะม่วง ดื่มมะม่วง** เปิดทุกวัน', 'ลองสั่ง `npm run dev` แล้วดู **ผล `ok`** ได้เลย', 'อ่านต่อที่ [ข่าววันนี้](https://example.com/a) ครับ']) for (let n = 4; n <= full.length; n++) { const h = md(full.slice(0, n)); assert.ok(!/\*\*|`|\]\(/.test(h.replace(/<[^>]*>/g, '')) , `raw marks at ${n}: ${h}`); }
  assert.match(md('1. ก\n\n2. ข\n\n3. ค'), /<ol><li[^>]*>ก<\/li><\/ol><ol start="2"><li[^>]*>ข<\/li><\/ol><ol start="3">/);
  const hideMarks = new Function(app.slice(app.indexOf('const MEM_ASK'), app.indexOf('\n', app.indexOf('const hideMarks'))) + '\nreturn hideMarks;')();
  assert.equal(hideMarks('ดาวน์โหลด [บิล.docx](sandbox:/mnt/data/บิล.docx) และ [a.pdf](/mnt/data/a.pdf) ดู [เว็บ](https://e.com/mnt/data/x)'), 'ดาวน์โหลด บิล.docx และ a.pdf ดู [เว็บ](https://e.com/mnt/data/x)'); // ลิงก์ในเครื่องของโมเดลกดไม่ได้
  assert.match(md('1. **นั่งใต้'), /<li[^>]*><b>นั่งใต้<\/b><\/li>/); assert.match(md('ผล 2 ** 3'), /2 \*\* 3/); assert.match(md('ผล 2**3'), /2\*\*3/); assert.match(md('**ก** และ **ข**'), /<b>ก<\/b> และ <b>ข<\/b>/); assert.match(md('ราคา 90 บาท*'), /บาท\*/);
  assert.match(md('_ลองใหม่อีกครั้ง_'), /<i>ลองใหม่อีกครั้ง<\/i>/); assert.match(md('ใช้ my_big_name และ __init__ กับ a_b'), /my_big_name และ __init__ กับ a_b/); assert.equal(md('เสร็จแล้ว\n\n```artifact\n```').includes('class="code'), false, 'a closed block with nothing in it draws no box'); assert.ok(md('```js\n').includes('class="code'), 'a block being written keeps its box');
  const bare = t => md(t).replace(/<[^>]*>/g, ''); assert.match(bare('```js\nconst a = `x\n```'), /const a = `x/); assert.match(bare('```js\nx = 2 **'), /x = 2 \*\*/, 'inside a code box nothing is changed');
  assert.match(md(T + '\nต่อด้วยข้อความ'), /<\/table><\/div><p>ต่อด้วยข้อความ<\/p>/); assert.match(md('ให้\n|x| = 5'), /\|x\| = 5/, 'absolute values are not a table'); assert.match(md('ต่อท้าย\n| grep ab'), /\| grep ab/);
  // กล่องเน้น
  assert.match(md('> [!NOTE] ' + 'ข้อความยาวที่อยู่บรรทัดเดียวกับป้าย '.repeat(4)), /<b>หมายเหตุ<\/b><\/div><div class="co-b">.*ข้อความยาว/s, 'a whole paragraph is not a heading');
  const co = md('> [!WARNING] สำรองข้อมูลก่อน\n> ลบแล้ว**กู้ไม่ได้**\n\nต่อ');
  assert.match(co, /class="callout co-warning"/); assert.match(co, /สำรองข้อมูลก่อน/); assert.match(co, /<b>กู้ไม่ได้<\/b>/); assert.match(co, /<p>ต่อ<\/p>/);
  assert.match(md('> [!TIP]\n> ใช้ทางลัด'), /co-tip[\s\S]*เคล็ดลับ/);
  assert.match(md('> ข้อความอ้างอิงธรรมดา'), /<blockquote>/);
  assert.ok(!md('> [!WARNING] <img src=x onerror=alert(1)>').includes('<img'), 'callout title is escaped');
  // กราฟ
  const bar = md('```chart\n{"type":"bar","title":"ยอดขาย","unit":"฿","labels":["ม.ค.","ก.พ.","มี.ค."],"series":[{"name":"2569","data":[1200,1500,900]}]}\n```');
  assert.match(bar, /<figure class="chart ch-bar">/); assert.equal((bar.match(/class="ch-b[" ]/g) || []).length, 3); assert.match(bar, /฿1,500/); assert.match(bar, /ดูเป็นตาราง/);
  const line = md('```chart\n{"type":"line","labels":["1","2","3"],"series":[{"name":"A","data":[1,3,2]},{"name":"B","data":[2,2,4]}]}\n```');
  assert.match(line, /<svg class="ch-svg"/); assert.equal((line.match(/class="ch-line"/g) || []).length, 2); assert.match(line, /class="ch-lg"/);
  assert.match(md('```chart\n{"type":"pie","labels":["ก","ข"],"series":[{"data":[3,1]}]}\n```'), /ch-donut[\s\S]*75%/);
  assert.equal(chartData('{"type":"pie","labels":["a","b","c","d","e","f","g"],"series":[{"data":[1,1,1,1,1,1,1]}]}').type, 'bar', 'too many slices → bar');
  assert.equal(chartData('not json'), null);
  assert.ok(!md('```chart\n{"labels":["<script>x</script>"],"series":[{"data":[1]}]}\n```').includes('<script>'), 'chart labels are escaped');
  assert.match(md('```json\n{}\n```\n```chart\n{"labels":["a"],'), /กำลังวาดกราฟ/, 'unfinished chart while streaming');
  assert.match(md('```chart\nbroken\n```'), /class="code/, 'bad chart JSON falls back to a code block');
  // ปุ่มถามต่อ
  const f = parseFollow('คำตอบ\n\n```followups\n- ราคาเท่าไร\n- มีแบบอื่นไหม\n```', false);
  assert.equal(f.text, 'คำตอบ'); assert.deepEqual(f.follows, ['ราคาเท่าไร', 'มีแบบอื่นไหม']);
  assert.deepEqual(parseFollow('คำตอบ\n```followups\n- ราคา', true), { text: 'คำตอบ', follows: [] }, 'half-typed block is hidden while streaming');
  assert.match(followHTML(f.follows), /data-ask="ราคาเท่าไร"/);
  assert.equal(md('ก\n```followups\n- x\n```'), '<p>ก</p>', 'other pages hide the block');
  // สรุปบนคำตอบยาว
  const long = '> [!SUMMARY]\n> สั้นๆ คือทำได้\n\n' + 'รายละเอียด '.repeat(200);
  const s = splitSummary(long); assert.ok(s && /SUMMARY/.test(s.head) && s.rest.startsWith('รายละเอียด'));
  assert.equal(splitSummary('> [!SUMMARY]\n> สั้น\n\nสั้นมาก'), null, 'short answers are not folded');
  assert.equal(splitSummary('ไม่มีสรุป ' + 'x'.repeat(3000)), null);
});

test('chat prompt teaches the display extras to every chat model', async () => {
  const { chatSystem, CHAT_DISPLAY } = await import('../src/core.js');
  for (const m of [{ name: 'GLM 5.4' }, { name: 'Claude Opus 5.5' }, { name: 'X Uncen', cats: 'uncen' }]) assert.ok(chatSystem(m).includes(CHAT_DISPLAY), m.name);
  assert.match(CHAT_DISPLAY, /\[!SUMMARY\]/); assert.match(CHAT_DISPLAY, /```followups/); assert.match(CHAT_DISPLAY, /never invented/);
});

test('the "กำลังอัปเดต" badge on Uncen models in the picker follows the admin switch, as the note in the composer does', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/app.js'), 'utf8'), at = app.indexOf('  const tags = m => ');
  const tags = site => new Function('site', '_mst', 'isPricey', 'isUncen', 'ic', 'offerNow', app.slice(at, app.indexOf('\n', at)) + '\nreturn tags;')(site, null, () => false, m => /uncen/i.test(m.name), () => '', () => null);
  assert.match(tags({ uncen_notice: '1' })({ name: 'X Uncen' }), /กำลังอัปเดต/); assert.equal(tags({ uncen_notice: '1' })({ name: 'X' }), '');
  assert.equal(tags({ uncen_notice: '0' })({ name: 'X Uncen' }), ''); assert.equal(tags({})({ name: 'X Uncen' }), '');
});

test('models tagged pricey get the "แพงพิเศษ" badge in the picker, the chat warning and the pricing page', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/app.js'), 'utf8'), shop = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/shop.js'), 'utf8');
  const isPricey = new Function(app.slice(app.indexOf('const isPricey'), app.indexOf('\n', app.indexOf('const isPricey'))) + '\nreturn isPricey;')();
  assert.equal(isPricey({ cats: 'uncen,pricey' }), true); assert.equal(isPricey({ cats: 'uncen' }), false); assert.equal(isPricey({ cats: 'priceyish' }), false); assert.equal(isPricey(null), false);
  assert.match(app, /isPricey\(m\) \? '<span class="np-hot">แพงพิเศษ<\/span>'/); assert.match(app, /k = 'pricey'/); assert.match(shop, /m\.pricey \? '<span class="k4-pill hot">แพงพิเศษ<\/span>'/);
});

test('usage panel: rows per agent, legacy events stay unknown (null, not 0), cache % only from known input', () => {
  const chat = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/chat.js'), 'utf8');
  const u = new Function('me', chat.slice(chat.indexOf('const USE_ROLE'), chat.indexOf('const useCache')) + chat.slice(chat.indexOf('const vslug'), chat.indexOf('\n', chat.indexOf('const vslug'))) + '\nreturn { useAgg, useFromEvents, chatUseItems };')({ models: [{ name: 'Claude Sonnet 5.5 Eco' }] });
  const ev = [{ type: 'usage', usage: { astra: { week_pct: 0.5 } } }, { type: 'text', text: 'x' },
    { type: 'usage', agent: { id: 'm', name: 'Kyber', role: 'main' }, usage: { prompt_tokens: 1000, completion_tokens: 100, cached_tokens: 600, astra: { week_pct: 1 } } },
    { type: 'usage', agent: { id: 'lead', name: 'หัวหน้าทีม', role: 'lead' }, usage: { prompt_tokens: 200, completion_tokens: 20, cached_tokens: 0, astra: null } },
    { type: 'usage', agent: { id: 'w1', name: 'A', role: 'worker' }, usage: { prompt_tokens: 300, completion_tokens: 30, astra: { week_pct: 0.25 } } },
    { type: 'usage', agent: { id: 'h1', name: 'B', role: 'helper' }, usage: { prompt_tokens: 100, completion_tokens: 10, cached_tokens: 50 } }];
  const a = u.useAgg(u.useFromEvents(ev, { name: 'Kyber Cloud', model: 'M' }));
  assert.deepEqual(a.rows.map(r => [r.key, r.role, r.name]), [['m', 'main', 'Kyber'], ['lead', 'lead', 'หัวหน้าทีม'], ['w1', 'worker', 'A'], ['h1', 'helper', 'B']]);
  const m = a.rows[0]; assert.equal(m.tin, 1000); assert.equal(m.pct, 1.5, 'legacy event merges into the main agent');
  assert.equal(a.rows[1].pct, null, 'astra null = unknown'); assert.equal(a.rows[2].tcr, null, 'no cached_tokens = unknown');
  assert.equal(a.tot.tin, 1600); assert.equal(a.tot.tout, 160); assert.equal(a.tot.tcr, 650); assert.equal(a.tot.tinc, 1300); assert.equal(a.tot.calls, 0, 'merged usage events are not counted as calls');
  assert.equal(u.useFromEvents([{ type: 'usage', agent: { id: 'x', name: 'claude-sonnet-5.5-eco', role: 'main' }, usage: {} }])[0].name, 'Claude Sonnet 5.5 Eco', 'main slug maps to the display name');
  const old = u.useAgg(u.useFromEvents([{ type: 'usage', usage: { astra: { week_pct: 2 } } }]));
  assert.deepEqual([old.tot.tin, old.tot.tout, old.tot.tcr, old.tot.pct], [null, null, null, 2]);
  const c = u.useAgg(u.chatUseItems([{ role: 'user' }, { role: 'assistant', model: 'X', tin: 100, tout: 5, tcr: null }, { role: 'assistant', model: 'X', tin: 50, tout: 5, tcr: 40, pct: 0.2 }, { role: 'assistant', model: 'Y · Agent', tin: null, tout: null }]));
  assert.deepEqual(c.rows.map(r => [r.name, r.calls, r.tin, r.tcr, r.tinc, r.pct]), [['X', 2, 150, 40, 50, 0.2]]);
});

test('local chat cache keeps the 20 newest answered chats and is wiped on logout or account change', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/app.js'), 'utf8');
  const store = new Map(), ls = new Proxy({ getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }, { ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
  const src = app.slice(app.indexOf("const KC = 'kc:'"), app.indexOf('const loadMe'));
  const k = new Function('localStorage', 'me', src + '\nreturn { kcClear, kcRaw, kcPut, kcOwner, setMe: v => { me = v; } };')(ls, { email: 'a@x.test' });
  const done = [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a' }];
  k.kcOwner(); for (let i = 1; i <= 22; i++) k.kcPut(i, done);
  assert.equal(k.kcRaw(1), null); assert.equal(k.kcRaw(2), null); assert.equal(k.kcRaw(22), JSON.stringify(done));
  k.kcPut(22, [{ role: 'user', content: 'still waiting' }]); assert.equal(k.kcRaw(22), null, 'an unanswered chat is not cached');
  k.kcPut(21, [{ role: 'assistant', content: 'x'.repeat(4e5) }]); assert.equal(k.kcRaw(21), null, 'a very large chat is not cached');
  k.setMe({ email: 'b@x.test' }); k.kcOwner(); assert.equal(k.kcRaw(20), null, 'another account never sees the previous cache');
  k.kcPut(5, done); k.kcClear(); assert.equal([...store.keys()].filter(x => x.startsWith('kc:')).length, 0);
  assert.match(app, /'\/logout', \{ method: 'POST' \}\)\.catch\(\(\) => \{\}\);\n  me = null; kcClear\(\);/); assert.match(app, /disablePush\(\)\.catch[\s\S]{0,120}clearKey\?\.\(\)/); // ออกจากระบบ: ปิดแจ้งเตือน + ล้าง key แอปคอม ก่อนล้างแคช
  assert.match(app, /r\.status === 401\) \{ me = null; kcClear\(\); \}/);
});

test('chat background: bg.js loads only for users who set one, and steps its quality down on slow devices', () => {
  const pub = join(dirname(fileURLToPath(import.meta.url)), '../public'), rd = f => readFileSync(join(pub, f), 'utf8');
  assert.ok(!rd('chat.html').includes('bg.js'), 'the chat page no longer ships bg.js to everyone');
  assert.ok(rd('account.html').includes('/bg.js'), 'the account page still needs it for the picker thumbnails');
  const chat = rd('chat.js'), bg = rd('bg.js');
  assert.match(chat, /if \(localStorage\.getItem\('kbg'\)\) loadBg\(\)/, 'a device that has a background starts loading at once');
  assert.match(chat, /if \(bgJs \|\| window\.kbg \|\| \(me\.bg && me\.bg !== 'null'\)\) loadBg\(\)\.then\(\(\) => window\.kbg\?\.sync\(me\.bg\)\)/, 'account setting wins, including "no background"');
  // ladder: each step must not raise the pixel count or the frame rate
  const lv = JSON.parse(bg.match(/const LV = (\[\[.*?\]\]),/)[1].replace(/(\D)\./g, '$10.'));
  for (let i = 1; i < lv.length; i++) assert.ok(lv[i][0] <= lv[i - 1][0] && lv[i][1] >= lv[i - 1][1] && (lv[i][0] < lv[i - 1][0] || lv[i][1] > lv[i - 1][1]), 'level ' + i + ' is cheaper than level ' + (i - 1));
  assert.match(bg, /classList\.remove\('has-kbg', 'kbg-lite'\)/, 'turning the background off also drops the lite flag');
  assert.match(rd('style.css'), /html\.kbg-lite \.main \.bar \{[^}]*backdrop-filter: none/, 'no blur over a moving canvas once quality stepped down');
});

test('Kyber V1: OpenDex wears the same glass as the site, and a shared class name is styled in one place', () => {
  const pub = join(dirname(fileURLToPath(import.meta.url)), '../public'), rd = f => readFileSync(join(pub, f), 'utf8'), css = rd('style.css'), v1 = css.slice(css.indexOf('/* ═══ Kyber V1 ═══'));
  const from = v1.indexOf('/* ── แก้ว ── */'), to = v1.indexOf('/* ── แผงที่งอกจากปุ่ม'); assert.ok(from > 0 && to > from, 'the glass part keeps its two headings');
  // the Dex page lives in a shadow root, so dex.js carries a copy of the glass rules: change both together
  const flat = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' '), glass = flat(v1.slice(from, to)).replace(/html\.v1((?:\[[^\]]+\])+)/g, (_, a) => `:host(.v1${a})`).replaceAll('html.v1', ':host(.v1)');
  const dex = flat(rd('dex.js').match(/const DEX_V1 = `([\s\S]*?)`/)[1]), rules = glass.split(/(?<=\})\s+/).map(r => r.trim()).filter(r => r.startsWith(':host'));
  assert.ok(rules.length > 15); for (const r of rules) assert.ok(dex.includes(r), 'missing in DEX_V1: ' + r.slice(0, 120));
  // the logos of the sites the search found: the steps in Chat and in OpenDex are drawn by the same code (steps.js)
  const cut = (t, x, y) => { const i = t.indexOf(x), j = t.indexOf(y, i); assert.ok(i > 0 && j > i, x); return flat(t.slice(i, j)).trim(); }; assert.equal(cut(rd('dex.js'), '\n.s-lg {', '\n.did '), cut(css, '\n.s-lg {', '\n/* ขั้นตอนที่ AI ทำ'), 'logo rules in style.css and DEX_CSS (dex.js) must stay the same');
  // `.v-hero` of the home page once broke the model panel on every page: a class without a page in front sets each property once
  let s = v1.replace(/\/\*[\s\S]*?\*\//g, ''), top = ''; for (let i = 0; i < s.length; i++) { if (s[i] !== '@') { top += s[i]; continue; } let k = 0; for (; i < s.length; i++) { if (s[i] === '{') k++; if (s[i] === '}' && --k === 0) break; } }
  const seen = new Set(), twice = []; for (const [, sel, body] of top.matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const one of sel.split(/,(?![^(]*\))/)) { const c = one.trim().match(/^html\.v1 (?:#app )?(\.v-[\w-]+)$/)?.[1]; if (!c) continue;
    for (const p of body.split(';').map(x => x.split(':')[0].trim()).filter(Boolean)) { const k = c + ' ' + p; if (seen.has(k)) twice.push(k); seen.add(k); } }
  assert.deepEqual(twice, [], 'styled twice without a page in front');
  // `.v-pick` of the coding page squeezed the model panel to 44px on every page: the names of panels that grow from a button belong to the panels alone
  const files = readdirSync(pub).filter(f => f.endsWith('.js')).map(f => [f, rd(f)]), panels = new Set(files.flatMap(([, t]) => [...t.matchAll(/\bcls: '([^']+)'/g)].flatMap(m => m[1].split(' '))).filter(c => c.startsWith('v-'))); assert.ok(panels.has('v-pick') && panels.has('v-menu'));
  const part = v1.slice(to, v1.indexOf('/* ── เกาะซ้าย')), rest = (v1.slice(0, to) + v1.slice(v1.indexOf('/* ── เกาะซ้าย'))).replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(part.includes('.v-pick .v-hero'));
  for (const c of panels) { assert.doesNotMatch(rest, new RegExp(`(^|[,}\\s])html\\.v1(\\[[^\\]]+\\])* (#app )?\\.${c}\\s*[,{]`), c + ' is a panel: another part of the style sheet must not style it'); for (const [f, t] of files) assert.doesNotMatch(t, new RegExp(`class="([^"]* )?${c}[ "]`), `${f}: ${c} is the name of a panel`); }
});

test('model picker: the big name drops the maker, but never leaves only a number', () => {
  const line = readFileSync(new URL('../public/v1.js', import.meta.url), 'utf8').match(/^ {2}const short = name => .*$/m)[0], short = new Function(line + '\nreturn short;')();
  for (const [a, b] of [['Orbit 4.7', 'Orbit 4.7'], ['Orbit 4.7 Fast', '4.7 Fast'], ['Nova Large 5.6', 'Large 5.6'], ['Solo', 'Solo'], ['Auto', 'Auto']]) assert.equal(short(a), b);
});

// ---------- ลำดับโมเดล: เรียงตามช่อง sort อย่างเดียว · ค่าเริ่มต้นไม่ใช่รุ่นแพงสุด · รายการสั้นมีครบทุกค่าย ----------
{
  const src = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'), line = n => src.match(new RegExp('^const ' + n + ' = .*$', 'm'))[0];
  const F = new Function('me', 'esc', ['bySort', 'isPick', 'vendorOf', 'isUncen', 'startModel', 'modelOpts', 'leadModels'].map(line).join('\n') + '\nreturn { bySort, pickOrder, isPick, startModel, modelOpts, leadModels };');
  const M = [ // แพลนก่อน แล้วโมเดลที่จ่ายจากเครดิต ต่อท้าย (แบบที่ /api/me ส่งมา)
    { id: 1, name: 'Nova 9 Large', sort: 100, multiplier: 12, provider: 'openai' }, { id: 2, name: 'Nova 9 Mini', sort: 150, multiplier: .7, provider: 'openai', cats: 'general,pick' }, { id: 3, name: 'Orbit Big 9', sort: 200, multiplier: 5, provider: 'anthropic', new_until: Date.now() + 9e6 },
    { id: 4, name: 'Orbit Mid 9', sort: 220, multiplier: 2, provider: 'anthropic', cats: 'code, pick' }, { id: 5, name: 'Nova 9 Uncen', sort: 700, multiplier: 1, provider: 'openai', cats: 'uncen,pick' }, { id: 6, name: 'Lumen Old', sort: 350, multiplier: 5, provider: 'openai', public: 0 },
    { id: 7, name: 'Quill 9', sort: 300, multiplier: 4, provider: 'openai', cats: 'pick', wallet: true }, { id: 8, name: 'Nova Image 9', sort: 160, multiplier: 1, provider: 'image', wallet: true },
  ];
  test('model order: the admin\'s sort alone decides, a new model does not jump the queue, and a retired one only shows while it is in use', () => {
    const f = F({ models: M }, x => x), ids = (...a) => f.pickOrder(...a).map(m => m.id);
    assert.deepEqual(ids(M), [1, 2, 8, 3, 4, 7, 5]); assert.deepEqual(ids(M, '6'), [1, 2, 8, 3, 4, 7, 6, 5]); assert.deepEqual(ids(M.map(m => m.id === 6 ? { ...m, mcredit: 5 } : m)), [1, 2, 8, 3, 4, 7, 6, 5]); assert.deepEqual(M.map(m => m.id), [1, 2, 3, 4, 5, 6, 7, 8]);
  });
  test('first model of a new visitor: the recommended one in the plan, never the most expensive one, a picture model or an uncensored one', () => {
    const start = models => F({ models }, x => x).startModel()?.id;
    assert.equal(start(M), 2); assert.equal(start(M.filter(m => m.id !== 2)), 4); assert.equal(start(M.filter(m => [1, 3, 5].includes(m.id))), 3); assert.equal(start(M.filter(m => [5, 7].includes(m.id))), 5); assert.equal(start(M.filter(m => [7, 8].includes(m.id))), 7); assert.equal(start([]), undefined);
    const opts = saved => F({ models: M }, x => x).modelOpts(saved).match(/value="(\d+)" selected/g).join(); assert.equal(opts(null), 'value="2" selected'); assert.equal(opts('auto'), 'value="2" selected'); assert.equal(opts('6'), 'value="6" selected'); assert.equal(opts('99'), 'value="2" selected');
  });
  test('short lists show the strongest and the recommended model of every maker, in the same order', () => {
    const f = F({ models: M }, x => x), l = f.pickOrder(M); assert.deepEqual(f.leadModels(l, 5).map(m => m.id), [1, 2, 3, 4, 7]); assert.deepEqual(f.leadModels(l, 6).map(m => m.id), [1, 2, 8, 3, 4, 7]); assert.deepEqual(f.leadModels(l.map(({ sort: _, cats, ...m }) => ({ ...m, pick: /pick/.test(cats || '') })), 5).map(m => m.id), [1, 2, 3, 4, 7]);
  });
}
