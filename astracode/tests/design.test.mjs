// Kyber Design (public/designkit.js) และแผงรันของโหมด Code (public/console.js): ส่วนที่คำนวณล้วน ไม่ต้องเปิดเบราว์เซอร์
// + บันทึก Artifact ที่ผู้ใช้ปรับเอง (PUT/POST /api/artifacts) และกรอบแสดงหน้า
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeEnv, addPlan } from './helpers.mjs';

const file = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const K = new Function('window', file('designkit.js') + ';return window.KDK')({});
const HTML = `<!DOCTYPE html><html><head><title>Shop</title><style>:root{--accent:#e2571c;--ink:#24251f;--paper:#fff}
.btn{background:var(--accent);color:var(--paper);border-radius:12px;padding:14px 22px}
body{background:#fdfbf7;color:var(--ink);font-family:'Inter',sans-serif}.card{background:var(--paper);padding:24px;border-radius:999px}</style></head><body><!-- <p>x</p> --><h1>Hello &amp; <b>all</b> friends</h1><ul><li>one<li>two</ul><a class="btn" href="#x">Order</a><script>const t = '<div>no</div>';</script></body></html>`;
const LOOK = { accent: '#e2571c', on: '#ffffff', fonts: { body: 'Inter', head: 'Inter' }, boxes: ['.card', '.btn'], bodyBg: true };
const restyle = st => K.restyle(new Map([['index.html', HTML]]), LOOK, st, 'index.html').get('index.html') || HTML;

test('Kyber Design: after a change, the page to look at is the one that was changed', () => {
  const base = { 'index.html': '<a class="btn">x</a><script src="nav.js"></script>', 'menu.html': '<ul class="menu"><a class="btn">y</a></ul><script src="js/cart.js"></script>', 'about.html': '<h1 id="us">z</h1>', 'style.css': '.btn { color: red; }\n#us { margin: 0; }\n', 'js/cart.js': 'let a = 1;', 'nav.js': '1' };
  const go = (change, cur = 'index.html') => K.pageFor(new Map(Object.entries(base)), new Map(Object.entries({ ...base, ...change })), cur);
  assert.equal(go({}), 'index.html'); assert.equal(go({ 'about.html': '<h1>new</h1>' }), 'about.html'); assert.equal(go({ 'about.html': '1', 'index.html': '2' }), 'index.html');
  assert.equal(go({ 'style.css': base['style.css'] + '.menu .btn { background: #1f6b4a; }\n' }), 'menu.html'); assert.equal(go({ 'style.css': base['style.css'].replace('red', 'blue') }), 'index.html'); assert.equal(go({ 'style.css': base['style.css'].replace('red', 'blue') }, 'menu.html'), 'menu.html');
  assert.equal(go({ 'style.css': base['style.css'].replace('margin: 0', 'margin: 4px') }), 'about.html'); assert.equal(go({ 'js/cart.js': 'let a = 2;' }), 'menu.html'); assert.equal(go({ 'style.css': 'body { color: #222; }' }), 'index.html');
  assert.equal(go({ 'shop.html': '<p>new page</p>' }), 'shop.html'); assert.equal(K.pageFor(new Map(), new Map([['index.html', 'x']]), 'index.html'), 'index.html');
});

test('Kyber Design: every tag of the page gets a number, scripts and comments are left alone', () => {
  const marked = K.mark(HTML), nums = [...marked.matchAll(/data-kd="(\d+)"/g)].map(m => +m[1]);
  assert.equal(new Set(nums).size, nums.length); assert.ok(nums.length >= 6); assert.match(marked, /<h1 data-kd="\d+">Hello/);
  assert.match(marked, /const t = '<div>no<\/div>';/); assert.match(marked, /<!-- <p>x<\/p> -->/);
  assert.equal(marked.replace(/ data-kdf?="[^"]*"/g, ''), HTML);
});

test('Kyber Design: text typed on the page goes into the file escaped, and nothing is written when the text is no longer there', () => {
  const h1 = K.tags(HTML).find(t => t.n === 'h1').k;
  assert.deepEqual(K.texts(HTML, h1).map(t => t.text.trim()), ['Hello &', 'friends']);
  assert.match(K.setText(HTML, h1, 1, 'friends', '<you>'), /<\/b> &lt;you&gt;<\/h1>/); assert.ok(!K.setText(HTML, h1, 0, 'nope', 'x'));
  const js = () => new Map([['a.js', "const t = 'Add to cart';"], ['b.css', '.x{}']]); assert.deepEqual(K.setLoose(js(), 'Add to cart', 'Buy now'), { path: 'a.js', content: "const t = 'Buy now';" }); assert.ok(!K.setLoose(js(), 'not here', 'x'));
});

test('Kyber Design: one circled part is swapped without touching the rest', () => {
  const li = K.tags(HTML).filter(t => t.n === 'li')[0].k, out = K.setParts(HTML, [li], '<li>new</li>');
  assert.match(out, /<ul><li>new<\/li><li>two<\/ul>/); assert.equal(out.replace('<li>new</li>', '<li>one'), HTML);
});

test('Kyber Design: colour, roundness, spacing, dark tone and font change the page style only', () => {
  assert.match(restyle({ accent: '#1668dc' }), /--accent:#1668dc/); assert.match(restyle({ round: 0 }), /\.btn\{[^}]*border-radius:0px/); assert.match(restyle({ space: 4 }), /\.btn\{[^}]*padding:19\.5px 31px/);
  const dark = restyle({ tone: 'dark' }), bg = /body\{background:(#[0-9a-f]{6})/.exec(dark)[1], ink = /--ink:(#[0-9a-f]{6})/.exec(dark)[1];
  assert.ok(K.contrast(K.parse(ink), K.parse(bg)) >= 4.5, `ink ${ink} on ${bg}`); assert.match(dark, /color-scheme: dark/);
  const font = restyle({ font: 1 }); assert.match(font, /fonts\.googleapis\.com\/css2\?family=/); assert.match(font, /h1, h2, h3 \{ font-family:/);
  for (const st of [{ accent: '#1668dc' }, { round: 0 }, { tone: 'dark' }]) assert.equal(restyle(st).split('<body>')[1], HTML.split('<body>')[1]);
});

test('Kyber Design: every ready-made accent keeps button text readable', () => {
for (const c of ['#ffd23f', '#1668dc', '#e2571c', '#5de0b0']) { const v = K.readable(c, '#fff'); assert.ok(K.contrast(K.parse(v), K.parse('#fff')) >= 4.5, `${c} → ${v}`); }
});

test('Kyber Design: three versions are read from the answer, scripts inside them are dropped', () => {
  const v = K.versions('x\n```html version=1\n<!-- Wide -->\n<style>.a{b:c}</style>\n<section>1</section>\n```\n```html version=2\n<section>2</section><script>bad()</script>\n```');
  assert.deepEqual(v.map(x => [x.n, x.name, x.html.trim(), x.css.trim()]), [[1, 'Wide', '<section>1</section>', '.a{b:c}'], [2, '', '<section>2</section>', '']]);
});

test('Kyber Design: pale text is made readable without the AI, and only what has to change changes', () => {
  const css = `:root{--muted:#8a9a90;--accent:#c0702f;--line:#dddddd}p{color:var(--muted)}small{color:#aaa}.btn{background:var(--accent);color:#fff}hr{border-color:var(--line)}@media (prefers-color-scheme: dark){p{color:#aaa}}`, page = `<html><head><style>${css}</style></head><body><p>a</p><small>b</small><a class="btn">c</a><script>const x = '#aaa';</script></body></html>`;
  const f = (fg, bg, v, need = 4.5) => ({ t: 'contrast', fg, bg, v, need, sel: fg }), list = [f('#8a9a90', '#ffffff', 2.9), f('#aaaaaa', '#ffffff', 2.3), f('#ffffff', '#c0702f', 3.7)], m = K.mend(page, list);
  const muted = /--muted:(#\w{6})/.exec(m.html)[1], small = /small\{color:(#\w{6})/.exec(m.html)[1]; for (const c of [muted, small]) assert.ok(K.contrast(K.parse(c), K.parse('#ffffff')) >= 4.5, c); assert.ok(Math.abs(K.lch(K.parse(muted)).H - K.lch(K.parse('#8a9a90')).H) < 12);
  assert.match(m.html, /dark\)\{p\{color:#aaa\}/); assert.match(m.html, /const x = '#aaa'/); assert.match(m.html, /--accent:#c0702f/); // โทนมืด สคริปต์ และสีปุ่ม คงเดิม
  const g = K.mend(page, list, { ground: true }), ac = /--accent:(#\w{6})/.exec(g.html)[1]; assert.notEqual(ac, '#c0702f'); assert.ok(K.contrast(K.parse(ac), K.parse('#ffffff')) >= 4.5);
  assert.match(K.mend(page, list, { ground: true, keep: 'use #C0702F for the buttons' }).html, /--accent:#c0702f/); // สีที่ผู้ใช้ระบุมาเอง
  assert.equal(K.mend(page.replace('hr{border-color:var(--line)}', 'hr{border-color:var(--muted)}'), [list[0]]), null); // สีจางมากที่ใช้เป็นเส้นด้วย: ให้ AI ตัดสิน
  const grad = ['#efe2d2', '#e2b996', '#c97f4f'], w = { ...f('#ffffff', '#e2b996', 3.2), grad }, gp = page.replace('hr{', '.hero{background:linear-gradient(135deg,#efe2d2,#e2b996 55%,#c97f4f)}hr{'); assert.equal(K.mend(gp, [w], { ground: true }), null, 'one colour of a gradient is never changed on its own');
  const hg = K.hint([w, { ...f('#7a6a60', '#efe2d2', 4.1), grad: ['#efe2d2', '#fffaf4'] }]); assert.equal(hg[0].use, undefined); assert.equal(hg[0].swap, 'dark'); assert.equal(hg[0].grads.length, 3); for (const c of hg[0].grads) assert.ok(K.contrast(K.parse(c), K.parse('#ffffff')) >= 4.4, c); assert.ok(K.contrast(K.parse(hg[1].use), K.parse('#efe2d2')) >= 4.5);
  const h = K.hint(list); assert.equal(h[0].use, muted); assert.equal(h[2].use, undefined); assert.ok(K.contrast(K.parse(h[2].ground), K.parse('#ffffff')) >= 4.5);
});

test('run panel: the line the browser reports becomes the real file and line of the project', () => {
  const files = { 'app.js': 'const a = 1;\nboom();\n', 'index.html': '<h1>x</h1>\n<script>\nlate();\n</script>', 'src/ผู้ใช้.js': 'x\ny' }, IDE = { logs: [], built: '' };
  const srcAt = /\nfunction srcAt\([\s\S]*?\n}\n/.exec(file('code.js'))[0], run = new Function('window', 'IDE', 'has', 'content', 'L4', 'esc', 'ic', '$', srcAt + file('console.js') + ';return window.KRUN')({}, IDE, p => p in files, p => files[p], a => a, String, () => '', () => null);
  assert.deepEqual(run.locate({ f: 'app.js', b: 0, n: 3, rel: true }), { path: 'app.js', line: 2 }); // ไฟล์ที่ฝังในหน้ามีบรรทัดว่างนำหน้า
  assert.deepEqual(run.locate({ f: 'app.js', b: 1, n: 2, rel: false }), { path: 'app.js', line: 2 }); // โมดูล: บรรทัดตรงกับไฟล์
  assert.deepEqual(run.locate({ f: 'index.html', b: 2, n: 2, rel: true }), { path: 'index.html', line: 3 }); // สคริปต์ในไฟล์ HTML
  IDE.built = `<html>\n<head>\n</head><script>\nconst a = 1;\nboom();\n\n//# sourceURL=kp:/app.js\n</script>`; assert.deepEqual(run.locate({ f: 'app.js', b: 0, n: 5, rel: false }), { path: 'app.js', line: 2 }); // เบราว์เซอร์ที่นับจากต้นหน้า
  assert.equal(run.locate({ f: 'app.js', b: 0, n: 90, rel: true }), null); assert.equal(run.locate({ f: 'gone.js', b: 0, n: 2, rel: true }), null); assert.equal(run.locate(null), null);
  assert.equal(run.locate({ f: encodeURI('src/ผู้ใช้.js'), b: 0, n: 3, rel: true }).line, 2);
  assert.equal(run.said({ msg: 'boom', n: 3, at: { path: 'app.js', line: 2 } }), 'boom (app.js:2) ×3');
});

test('Artifact edited by the user: saved as a new version, the same sitting overwrites it, only the owner can, and it needs a paid plan', async () => {
  const t = await makeEnv(), p = addPlan(t.DB, { models: [], limit_4h: 1e6, limit_week: 1e6, price: 299 }), u = await t.user(), other = await t.user(), free = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id IN (?,?)').run(p.id, Date.now() + 864e5, u.id, other.id);
  const send = (m, path, body, who = u) => t.call(path, { method: m, cookie: who.cookie, body }), vers = () => t.DB.raw.prepare('SELECT ver, html FROM artifact_versions WHERE artifact_id=1 ORDER BY ver').all().map(x => [x.ver, x.html]);
  assert.equal((await send('POST', '/api/artifacts', { html: '<h1>1</h1>', title: 'Shop' }, free)).status, 403);
  const made = await (await send('POST', '/api/artifacts', { html: '<h1>1</h1>', title: '  My   shop ', chat_id: 999 })).json(); assert.equal(made.id, 1); assert.equal(t.DB.raw.prepare('SELECT title, chat_id FROM artifacts WHERE id=1').get().title, 'My shop'); assert.equal(t.DB.raw.prepare('SELECT chat_id FROM artifacts WHERE id=1').get().chat_id, null);
  assert.equal((await (await send('PUT', '/api/artifacts/1', { html: '<h1>2</h1>' })).json()).ver, 2); assert.equal((await (await send('PUT', '/api/artifacts/1', { html: '<h1>2b</h1>', into: 2 })).json()).ver, 2); assert.equal((await (await send('PUT', '/api/artifacts/1', { html: '<h1>3</h1>', into: 1 })).json()).ver, 3);
  assert.deepEqual(vers(), [[1, '<h1>1</h1>'], [2, '<h1>2b</h1>'], [3, '<h1>3</h1>']]);
  // ระบบปรับสีที่อ่านยาก: ทับเวอร์ชันล่าสุดที่เพิ่งทำ (รวมเวอร์ชัน 1) ไม่เพิ่มเวอร์ชัน · เวอร์ชันเก่าหรือทำไว้นานแล้วไม่แตะ
  assert.equal((await send('POST', '/api/artifacts', { html: '<p>a</p>' })).status, 200); const m = await send('PUT', '/api/artifacts/2', { html: '<p>b</p>', into: 1, mend: 1 }); assert.equal((await m.json()).ver, 1); assert.deepEqual(t.DB.raw.prepare('SELECT ver, html FROM artifact_versions WHERE artifact_id=2').all().map(x => [x.ver, x.html]), [[1, '<p>b</p>']]);
  assert.equal((await send('PUT', '/api/artifacts/1', { html: '<p>x</p>', into: 2, mend: 1 })).status, 409); t.DB.raw.prepare('UPDATE artifact_versions SET created_at=? WHERE artifact_id=2').run(Date.now() - 3600e3); assert.equal((await send('PUT', '/api/artifacts/2', { html: '<p>c</p>', into: 1, mend: 1 })).status, 409); assert.equal((await send('PUT', '/api/artifacts/2', { html: '<p>c</p>', into: 1, mend: 1 }, other)).status, 404);
  t.DB.raw.prepare('UPDATE artifact_versions SET created_at=? WHERE ver=3').run(Date.now() - 2 * 3600e3); assert.equal((await (await send('PUT', '/api/artifacts/1', { html: '<h1>4</h1>', into: 3 })).json()).ver, 4);
  assert.equal((await send('PUT', '/api/artifacts/1', { html: '<h1>x</h1>' }, other)).status, 404); assert.equal((await send('PUT', '/api/artifacts/1', { html: '  ' })).status, 400); assert.equal((await send('PUT', '/api/artifacts/1', { html: 'x'.repeat(2_000_001) })).status, 413); assert.equal(vers().length, 4);
  const f = await t.call('/api/artifacts/frame', { cookie: u.cookie }), csp = f.headers.get('content-security-policy'); assert.equal(f.status, 200); assert.match(csp, /sandbox/); assert.match(csp, /connect-src https:\/\/fonts\.googleapis\.com https:\/\/fonts\.gstatic\.com https:\/\/kyber\.hypatir\.dev\/lib3d\/ https:\/\/kyber\.hypatir\.dev\/made3d\/ blob: data:(;|$)/); assert.doesNotMatch(csp, /allow-same-origin/);
});

test('page check: sizes and Thai text are fixed by CSS at the end of the page, with the page\'s own selectors; emoji are found, plain signs are not', () => {
  const page = '<!doctype html><html><head><style>\n.btn{height:30px}\n</style></head><body><a class="btn">x</a></body></html>', list = [{ k: 'tap', sel: '.btn', css: { 'min-height': '44px' }, n: 3 }, { k: 'track', sel: 'h1', css: { 'letter-spacing': '0' }, n: 1 }, { k: 'zoom', sel: '.field input', css: { 'font-size': '16px' }, n: 2 }];
  const a = K.floor(page, list); assert.equal(a.n, 6); assert.match(a.html, /\/\* kyber:floor \*\/\nh1 \{ letter-spacing: 0; \}\n@media \(max-width: 720px\) \{\n {2}\.btn \{ min-height: 44px; \}\n {2}\.field input \{ font-size: 16px; \}\n\}\n\/\* \/kyber:floor \*\/\n<\/style>/);
  const b = K.floor(a.html, [{ k: 'lead', sel: 'h2', css: { 'line-height': '1.35' }, n: 1 }]); assert.equal(b.html.match(/kyber:floor \*\//g).length, 2, 'one block, not two'); assert.match(b.html, /\}\nh2 \{ line-height: 1\.35; \}\n\/\* \/kyber:floor/); assert.equal(K.floor(page, list, ['ring']), null); assert.equal(K.floor(page, []), null);
  assert.deepEqual(K.emoji('<p>ok</p>\n<b>🧺 ⭐⭐</b><!-- 😀 -->'), { v: '🧺 ⭐', times: 3, line: 2 }); assert.equal(K.emoji('✓ ☰ ★ → © ™ 1️⃣ /* 🧺 */'), null); assert.equal(K.emoji('<i>&#128512;</i>').times, 1);
});
test('emoji in pages: used only when the user asks; "no emoji" is not a request for emoji (page and server agree)', async () => {
  const { wantsEmoji, emojiIn } = await import('../src/edits.js');
  const yes = ['ใส่อิโมจิน่ารัก ๆ ด้วย', 'use emojis please', 'ทำเว็บ 🧺', 'อยากเอาอิโมจิมาใส่ในปุ่ม', 'อย่าลืมใส่อิโมจินะ', 'ไม่ต้องเยอะ แต่ใส่อิโมจิด้วย'], no = ['ทำเว็บร้านซัก', 'ทำเว็บร้านซัก ไม่ใช้อิโมจิ', 'ห้ามใส่ emoji', 'no emojis please', 'เอาอิโมจิออก', 'เปลี่ยนอิโมจิเป็นไอคอน', 'without emoji', "don't use any emoji", 'ไม่อยากให้มีอิโมจิ'];
  for (const f of [wantsEmoji, K.wantsEmoji]) { for (const t of yes) assert.equal(f([t]), true, t); for (const t of no) assert.equal(f([t]), false, t); }
  for (const t of ['<b>🧺 ⭐⭐</b>', '&#128512;', '✓ ☰ 1️⃣', "x='❤️'"]) assert.deepEqual(emojiIn(t), K.emoji(t), t);
});
test('page check: a field without a label gets the words next to it, a label that hides the words on a button goes; only where the place is certain', () => {
  const h = '<p>วันที่</p><input type="date" id="date" name="d"><a class="brand" href="#" aria-label="หน้าแรก">สะอาดดี</a>', list = [{ k: 'name', sel: '#date', id: 'date', tag: 'input', say: 'วันที่', css: {}, n: 1 }, { k: 'label', sel: 'หน้าแรก', css: {}, n: 1 }];
  assert.deepEqual(K.floor(h, list), { html: '<p>วันที่</p><input type="date" id="date" aria-label="วันที่" name="d"><a class="brand" href="#">สะอาดดี</a>', n: 2 });
  assert.equal(K.floor(h + h, list), null, 'found twice = left alone'); assert.equal(K.floor(h, list, ['tap']), null); assert.equal(K.floor('<input id=date>', list), null, 'no quotes to follow');
});
