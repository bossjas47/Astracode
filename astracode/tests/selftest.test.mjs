// AI ทดสอบโปรแกรมที่ตัวเองเพิ่งเขียนในแชตก่อนส่ง (src/selftest.js + chatCheck ใน src/ai.js)
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawnSync } from 'node:child_process'; import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { dirname, join } from 'node:path';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';
const S = await import('../src/selftest.js'), { syntaxWarning } = await import('../src/edits.js');
const PY = (body = 'return round(total * (1 - percent / 100), 2)') => `import math\n\nRATE = 1\n\n\ndef price(total, percent):\n    """ราคาหลังหักส่วนลด"""\n    if total < 0:\n        raise ValueError("total")\n    ${body}\n\n\ndef many(items, percent):\n    out = []\n    for x in items:\n        out.append(price(x, percent))\n    return out\n\n\nif __name__ == "__main__":\n    print(price(100, 10))`;
const ANS = (code, info = 'python file=promo.py') => `โปรแกรมคิดส่วนลด รันด้วย python promo.py\n\n\`\`\`${info}\n${code}\n\`\`\`\nใช้ได้เลยครับ`;
/** เครื่องคลาวด์จำลอง: เขียนไฟล์ลงโฟลเดอร์ชั่วคราวแล้วรันจริง */
const realBox = (seen = []) => ({ idFromName: x => x, get: () => ({ fetch: async (url, o) => { const b = JSON.parse(o.body), d = mkdtempSync(join(tmpdir(), 'st-')); seen.push(b); try { for (const f of b.files) { mkdirSync(dirname(join(d, f.path)), { recursive: true }); writeFileSync(join(d, f.path), f.content); } const r = spawnSync('python3', ['-u', b.main], { cwd: d, encoding: 'utf8', timeout: 20e3, env: { PATH: process.env.PATH, HOME: d, PYTHONIOENCODING: 'utf-8' } }); return new Response(JSON.stringify({ out: r.stdout + r.stderr, code: r.status, ms: 5 })); } finally { rmSync(d, { recursive: true, force: true }); } } }) });

test('which answers are tried: a program with logic, under the name the user gave; not pages, bots, scraps or edits', () => {
  const P = S.programOf(ANS(PY())); assert.equal(P.main, 'promo.py'); assert.equal(P.js, false); assert.equal(P.files.get('promo.py'), PY());
  assert.equal(S.programOf(ANS(PY(), 'python'), 'เขียน promo_calc.py คิดส่วนลด').main, 'promo_calc.py'); assert.equal(S.programOf(ANS(PY(), 'python')).main, 'program.py');
  assert.equal(S.programOf(ANS('print("hi")')), null, 'too short'); assert.equal(S.programOf(ANS('import tkinter as tk\n' + PY())), null, 'needs a screen'); assert.equal(S.programOf('ไม่มีโค้ด'), null);
  assert.equal(S.programOf(ANS(PY().replace('import math', 'import discord'))), null); assert.equal(S.programOf(ANS(`<<<<<<< SEARCH\n${PY()}\n=======\n${PY()}\n>>>>>>> REPLACE`)), null);
  const js = 'export function add(a, b) {\n  if (typeof a !== "number") throw new TypeError("a");\n  return a + b;\n}\nexport function sum(list) {\n  let s = 0;\n  for (const x of list) s = add(s, x);\n  return s;\n}\nexport const twice = x => add(x, x);\nexport const LIMIT = 5;\nexport default sum;\n';
  const J = S.programOf(ANS(js, 'js file=sum.js') + '\n```js\nimport { sum } from "./sum.js";\nconsole.log(sum([1]));\n```'); assert.deepEqual([J.main, J.js, J.own], ['sum.js', true, ['sum.js']]); assert.match(S.askTest(J), /from '\.\/sum\.js'/);
  const x = S.boxFiles(J, 'console.log("ok a")'); assert.equal(x.main, 'run_selftest.py'); assert.match(x.files.find(f => f.path === 'package.json').content, /"module"/); assert.match(x.files.find(f => f.path === 'run_selftest.py').content, /need = \[\]/);
  assert.match(S.boxFiles(S.programOf(ANS(`const express = require('express');\nconst fs = require('node:fs');\n${js.replace(/export (default )?/g, (m, d) => d ? 'module.exports = ' : '')}`, 'js file=a.js')), 'x').files.at(-1).content, /need = \["express"\]/);
});
test('a whole file without a name gets the name the answer already uses for it; nothing is guessed', () => {
  const code = Array.from({ length: 12 }, (_, i) => `x${i} = ${i}`).join('\n'), f = '```', py = `${f}python\n${code}\n${f}`;
  assert.match(S.nameBlocks(`รันด้วย \`python rename_photos.py รูป\`\n\n${py}\n\nจบ`), /```python file=rename_photos\.py\nx0 = 0/);
  assert.match(S.nameBlocks(`${py}\n\n${f}bash\npip install pillow\npython rename_photos.py\n${f}`), /```python file=rename_photos\.py\n[\s\S]*```bash\npip/);
  assert.match(S.nameBlocks(py, 'เขียน shop.py ให้หน่อย'), /```python file=shop\.py/);
  for (const same of [`ใช้ a.py หรือ b.py ก็ได้\n${py}`, `รัน main.py\n${py}\n${py.replace('x0', 'y0')}`, `รันได้เลย\n${py}`, `รัน app.py\n${f}python file=app.py\n${code}\n${f}`, `รัน a.py\n${f}python\nprint(1)\n${f}`, `ใช้ Node.js\n${f}js\n${code}\n${f}`, `รัน a.py\n${f}python\n<<<<<<< SEARCH\n${code}\n=======\n${code}\n>>>>>>> REPLACE\n${f}`]) assert.equal(S.nameBlocks(same), same);
});

test('reading a run: passed, failed, stopped with an error, and nothing at all', () => {
  const v = S.readRun({ out: 'ok one\nok two\nFAIL three: got 1, expected 2\nnote', code: 1 }); assert.deepEqual([v.ok, v.fails.length, v.crash], [2, 1, '']); assert.match(v.show, /^FAIL three[\s\S]*note$/);
  assert.equal(S.readRun({ out: 'ok a', code: 0 }).crash, ''); assert.equal(S.readRun({ out: 'ok a\nTraceback …\nKeyError', code: 1 }).crash, 'error'); assert.equal(S.readRun({ out: '', code: 0 }).crash, 'none'); assert.equal(S.readRun({ out: 'ok a\n[stopped after 25 seconds]', code: 1 }).crash, '', 'a server left open is not a fault');
});
test('a fix is taken as an edit or a whole file, never a scrap; the answer shows only the corrected code', () => {
  const P = S.programOf(ANS(PY('return total'))), old = 'return total', edit = '```python file=promo.py\n<<<<<<< SEARCH\n    return total\n=======\n    return round(total * (1 - percent / 100), 2)\n>>>>>>> REPLACE\n```';
  const x = S.useFix(P, 't', edit); assert.equal(x.n, 1); assert.match(x.P.files.get('promo.py'), /percent \/ 100/); const part = S.putBack(ANS(PY(old)), P, x.P); assert.equal(part, ANS(PY())); assert.equal(S.useFix(P, 't', '✓'), null);
  assert.equal(S.useFix(P, 't', '```python file=promo.py\ndef price(t, p):\n    return 1\n```'), null, 'a scrap does not replace the file'); assert.equal(S.useFix(P, 't', '```python file=selftest.py\nprint("ok")\n```').test, 'print("ok")');
});

const T1 = '```python\nfrom promo import price, many\ndef check(name, got, want):\n    print("ok " + name if got == want else "FAIL %s: got %r, expected %r" % (name, got, want))\ncheck("10% of 100", price(100, 10), 90)\ncheck("list", many([200, 50], 50), [100, 25])\n```';
async function chat(answers, { price = 199, box = true, seen = [], off = false, text = 'เขียนฟังก์ชันคิดส่วนลด ชื่อไฟล์ promo.py' } = {}) {
  const t = await makeEnv({ K: 'k', ...(box && { AGENTBOX: realBox(seen) }) }), asks = [], fm = await fakeModel((req, res, b) => { asks.push(b); fm.sse(res, answers[Math.min(asks.length, answers.length) - 1], { prompt_tokens: 100, completion_tokens: 50 }); });
  const m = addModel(t.DB, { name: 'GPT Test', base_url: fm.url, api_model: 'gpt-test' }), plan = addPlan(t.DB, { models: [m.id], price }), u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 9e8, u.id); if (off) t.DB.raw.prepare("INSERT INTO settings (key,value) VALUES ('code_try','0')").run();
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text } })); for (const p of t.ctx.pending) await p; if (process.env.DBG) console.log(JSON.stringify(ev).slice(0, 700)); let out = ''; for (const e of ev) { if (e.cut) out = out.slice(0, -e.cut); if (e.t) out += e.t; } await fm.close?.();
  return { out: out.replace(/\u2063/g, '').trim(), asks, seen, ev, saved: t.DB.raw.prepare("SELECT content FROM messages WHERE role='assistant'").get().content.replace(/\u2063/g, '').trim(), use: t.DB.raw.prepare('SELECT tokens_in i, tokens_out o FROM usage').get() };
}
test('chat: the program is really run, a failing case is corrected in the same answer, and the test talk is never shown', async () => {
  const fix = '```python file=promo.py\n<<<<<<< SEARCH\n    return total\n=======\n    return round(total * (1 - percent / 100), 2)\n>>>>>>> REPLACE\n```', r = await chat([ANS(PY('return total')), T1, fix]);
  assert.equal(r.asks.length, 3); assert.equal(r.seen.length, 2, 'run again after the fix'); assert.equal(r.out, ANS(PY())); assert.equal(r.saved, r.out); assert.equal(r.use.o, 150, 'the extra rounds are counted in the answer');
  assert.match(JSON.stringify(r.asks[2]), /FAIL 10% of 100: got 100, expected 90/); assert.deepEqual(r.asks[1].tools, r.asks[0].tools, 'same tools, so the cache still fits'); const head = b => JSON.stringify((b.messages || b.input)[0]) + (b.instructions || ''); assert.equal(head(r.asks[1]), head(r.asks[0]));
  const st = r.ev.map(e => e.step).filter(x => x?.k === 'try').at(-1); assert.deepEqual([st.st, st.n, st.of, st.fixed], ['ok', 0, 2, 1]); assert.doesNotMatch(r.saved, /Automatic check|FAIL/);
});
test('chat: everything passes = no more rounds; the free plan and a machine that is away use the re-read as before', async () => {
  const a = await chat([ANS(PY()), T1]); assert.equal(a.asks.length, 2); assert.equal(a.out, ANS(PY()));
  const f = await chat([ANS(PY())], { price: 0 }); assert.equal(f.asks.length, 1); assert.equal(f.seen.length, 0); const n = await chat([ANS(PY())], { box: false }); assert.equal(n.asks.length, 1); assert.equal(n.out, ANS(PY())); const o = await chat([ANS(PY())], { off: true }); assert.equal(o.asks.length, 1, 'switched off in the back office'); assert.equal(o.seen.length, 0);
});
test('chat: a file the model forgot to name is saved under the name the answer uses, without another round', async () => {
  const f = await chat([ANS(PY(), 'python')], { price: 0 }); assert.equal(f.asks.length, 1); assert.equal(f.out, ANS(PY()));
});
// เซิร์ฟเวอร์ที่ส่งหน้าเว็บของตัวเอง: HTML อยู่ในข้อความของโปรแกรม
const SRV = (n = 'waiting.length') => `const http = require('http');
const waiting = [];
const page = () => \`<!doctype html>
<html lang="th">
<head><meta charset="utf-8"><title>คิว</title></head>
<body>
<h1>คิวตอนนี้ <b id="n">\${${n}}</b></h1>
<script>document.getElementById('n').title = 'คิว';</script>
</body>
</html>\`;
function add(name) {
  if (!String(name || '').trim()) throw new Error('ต้องบอกชื่อ');
  waiting.push(String(name).trim());
  return waiting.length;
}
function call() {
  return waiting.shift() || null;
}
const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/call') {
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify({ name: call() }));
  }
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(page());
});
if (require.main === module) {
  server.listen(3000, () => {
    console.log('พร้อม');
  });
}
module.exports = { add, call, page, server };`;
test('a server that sends its own page is a program, not a page: it is run, also when a page comes with it', async () => {
  const js = c => 'รันด้วย node server.js\n```js file=server.js\n' + c + '\n```', T = "```js\nimport S from './server.js';\nconst t = (n, got, want) => console.log(got === want ? 'ok ' + n : `FAIL ${n}: got ${got}, expected ${want}`);\nt('first', S.add('นิด'), 1);\nt('second', S.add('ตาล'), 2);\nt('page', /<b id=\"n\">2</.test(S.page()), true);\nt('call', S.call(), 'นิด');\nprocess.exit(0);\n```";
  assert.ok(S.programOf(js(SRV())).sure); assert.equal(S.programOf('```js file=app.js\n' + Array.from({ length: 30 }, (_, i) => `function f${i}() { document.title = 'a${i}'; }`).join('\n') + '\n```'), null, 'a script of a page needs a browser');
  const text = 'เขียนเซิร์ฟเวอร์ node ชื่อ server.js เปิดหน้าแรกแล้วเห็นจำนวนคิว', r = await chat([js(SRV('0')), T, '```js file=server.js\n<<<<<<< SEARCH\n<h1>คิวตอนนี้ <b id="n">${0}</b></h1>\n=======\n<h1>คิวตอนนี้ <b id="n">${waiting.length}</b></h1>\n>>>>>>> REPLACE\n```'], { text });
  assert.equal(r.asks.length, 3); assert.equal(r.seen.length, 2); assert.equal(r.out, js(SRV())); assert.match(JSON.stringify(r.asks[2]), /FAIL page/);
  const both = js(SRV()) + '\n\nหน้าแยก\n```html file=about.html\n' + PAGE('<p>เปิดทุกวัน</p>') + '\n```', b = await chat([both, T], { text }); assert.equal(b.asks.length, 2, 'the page is opened, then the program is tried'); assert.equal(b.seen.length, 1); assert.equal(b.out, both);
});
test('chat: no test script the first time (time ran out or nothing came) = asked once more', async () => {
  const r = await chat([ANS(PY()), '', T1]); assert.equal(r.asks.length, 3); assert.equal(r.seen.length, 1); assert.equal(r.out, ANS(PY())); const no = await chat([ANS(PY()), '', '', '✓ ตรวจโค้ดซ้ำแล้ว ไม่พบปัญหา']); assert.equal(no.seen.length, 0); assert.match(no.out, /promo\.py/);
});
test('chat: a "fix" that makes more cases fail is thrown away', async () => {
  const worse = '```python file=promo.py\n<<<<<<< SEARCH\n    out = []\n=======\n    out = [0]\n>>>>>>> REPLACE\n```', bad = PY('return round(total * (1 - percent / 100), 2) if total != 100 else 91'), r = await chat([ANS(bad), T1, worse]);
  assert.equal(r.out, ANS(bad)); assert.equal(r.seen.length, 3, 'one more try, then the version before it stays'); assert.match(JSON.stringify(r.asks[3]), /checks? fail instead of 1, so it was taken back/);
});
test('chat: a correction that does not fit the file is asked for once more as a whole file', async () => {
  const r = await chat([ANS(PY('return total')), T1, '```python file=promo.py\n<<<<<<< SEARCH\n    return the total\n=======\n    return round(total * (1 - percent / 100), 2)\n>>>>>>> REPLACE\n```', '```python file=promo.py\n' + PY() + '\n```']);
  assert.equal(r.out, ANS(PY())); assert.equal(r.asks.length, 4); assert.match(JSON.stringify(r.asks[3].messages.at(-1)), /Nothing in that reply could be used[\s\S]*COMPLETE corrected promo\.py/);
});
test('the script is told what such a program usually gets wrong, from what the code really does, and to try the real thing', () => {
  const ask = (code, js) => S.askTest(S.programOf('```' + (js ? 'js file=a.js' : 'python file=a.py') + '\n' + code + '\n' + Array.from({ length: 26 }, (_, i) => (js ? `const v${i} = () => ${i};` : `def f${i}(): return ${i}`)).join('\n') + '\n```'));
  const net = ask('import urllib.request\ndef load(u): return urllib.request.urlopen(u).read()'), re = ask('import re\nMAIL = re.compile(r"[a-z]+@[a-z.]+")'), plain = ask('def add(a, b): return a + b'), web = ask("import http from 'node:http';\nhttp.createServer((q, s) => s.end(new Date().toISOString()));", true);
  assert.match(net, /real server on 127\.0\.0\.1/); assert.doesNotMatch(net, /patterns in text/); assert.match(re, /Thai letters touching it on both sides/); assert.doesNotMatch(plain, /It (?:loads|answers|keeps|works|looks|reads)/); assert.match(web, /same request twice at the same moment[\s\S]*TZ=UTC as with TZ=Asia\/Bangkok/);
  for (const t of [net, re, plain, web]) { assert.match(t, /never a stand-in you made up/); assert.ok(t.length < 5200, 'length ' + t.length); }
});
const OLDPY = 'RATE = 1\nSHOP = "ร้านของฉัน"\n\ndef price(total, percent):\n    return total\n\ndef title():\n    return SHOP\n\ndef change(total, cash):\n    return cash - total\n\ndef names(items):\n    out = []\n    for i in items:\n        out.append(i["name"])\n    return out';
test('chat: code the user already had is kept beside the new one, so the script can check that the rest still behaves the same', async () => {
  const fixed = OLDPY.replace('    return total\n', '    return round(total * (1 - percent / 100), 2)\n').replace('    return cash - total', '    if cash < total:\n        raise ValueError("เงินไม่พอ")\n    return cash - total'), T = '```python\nimport before_promo as old, promo as new\ndef check(name, got, want):\n    print("ok " + name if got == want else "FAIL %s: got %r, expected %r" % (name, got, want))\ndef run(f, *a):\n    try: return f(*a)\n    except Exception as e: return repr(e)\ncheck("10%", new.price(100, 10), 90)\ncheck("change", run(new.change, 100, 150), run(old.change, 100, 150))\ncheck("not enough", run(new.change, 100, 50), run(old.change, 100, 50))\n```';
  const text = 'ไฟล์นี้ลดราคาไม่ถูก ช่วยแก้ให้หน่อย ขอทั้งไฟล์\n```python file=promo.py\n' + OLDPY + '\n```', fix = '```python file=promo.py\n<<<<<<< SEARCH\n    if cash < total:\n        raise ValueError("เงินไม่พอ")\n    return cash - total\n=======\n    return cash - total\n>>>>>>> REPLACE\n```';
  const r = await chat([ANS(fixed), T, fix], { text }); assert.equal(r.out, ANS(OLDPY.replace('    return total\n', '    return round(total * (1 - percent / 100), 2)\n'))); assert.match(JSON.stringify(r.asks[1]), /saved as before_promo\.py/); assert.match(JSON.stringify(r.asks[2]), /FAIL not enough/); assert.ok(r.seen[0].files.some(f => f.path === 'before_promo.py' && f.content.trim() === OLDPY));
  const P = S.programOf(ANS(PY())); assert.equal(S.withBefore(P, ['ช่วยเขียนโปรแกรม', '```python\n' + PY() + '\n```']).before, undefined, 'the same code is nothing to compare'); assert.equal(S.withBefore(P, ['[[file:promo.py]]\n' + PY('return total') + '\n[[/file]]\nแก้ให้หน่อย']).before, 'before_promo.py', 'an attached file counts too'); assert.equal(S.withBefore(P, ['```python file=promo.py\n' + PY('return total') + '\n```', 'แก้แล้ว\n```python file=promo.py\n' + PY('return 1').slice(0, 90) + '\n…(ตัด)']).before, undefined, 'the newest version is cut off: an older one is no measure'); assert.equal(S.withBefore(P, ['```python file=other.py\ndef a():\n    return 1\ndef b():\n    return 2\ndef c():\n    return 3\ndef d():\n    return 4\n```']).before, undefined);
});
const VIEW = (bal = 'ROUND(SUM(amount), 2)') => `-- ยอดค้างของลูกค้า (SQLite)\nCREATE VIEW v_total AS\nSELECT customer_id,\n       ${bal} AS balance\nFROM moves\nGROUP BY customer_id;\n\nCREATE VIEW v_debt AS\nSELECT customer_id,\n       balance\nFROM v_total\nWHERE balance > 0\nORDER BY balance DESC;`;
test('chat: SQL for SQLite is run on a real database; other databases are left alone', async () => {
  const say = c => 'ไฟล์ views.sql\n```sql file=views.sql\n' + c + '\n```', T = '```python\nimport sqlite3\nc = sqlite3.connect(":memory:")\nc.execute("CREATE TABLE moves(customer_id, amount)")\nc.executemany("INSERT INTO moves VALUES(?,?)", [(1, 0.1), (1, 0.2), (1, -0.3), (2, 5)])\nc.executescript(open("views.sql", encoding="utf8").read())\ngot = c.execute("SELECT * FROM v_debt").fetchall()\nprint("ok view" if got else "FAIL view: got nothing, expected rows")\nprint("ok settled" if got == [(2, 5)] else "FAIL settled: got %r, expected [(2, 5)]" % (got,))\nprint("ok done")\n```';
  const P = S.programOf(say(VIEW()), 'เขียน views.sql ใช้ SQLite'); assert.deepEqual([P.main, P.sql, P.sure, P.js], ['views.sql', true, true, false]); assert.match(S.askTest(P), /sqlite3 module[\s\S]*settled/); assert.equal(S.programOf(say(VIEW()), 'ใช้ PostgreSQL ไม่ใช่ SQLite'), null); assert.equal(S.programOf(say(VIEW().replace('SQLite', 'db')), 'เขียน view'), null, 'not said which database');
  const r = await chat([say(VIEW('SUM(amount)')), T, '```sql file=views.sql\n<<<<<<< SEARCH\n       SUM(amount) AS balance\n=======\n       ROUND(SUM(amount), 2) AS balance\n>>>>>>> REPLACE\n```'], { text: 'เขียน views.sql ใช้ SQLite ดูลูกค้าที่ค้างเงิน' }); assert.equal(r.seen.length, 2); assert.equal(r.out, say(VIEW()).trim());
});

// ---------- แก้โค้ดในคำตอบเดิมโดยไม่ขึ้นจอ + หน้าเว็บใช้ไอคอน ไม่ใช้อิโมจิ ----------
const PAGE = (b, js = '') => `<!doctype html>\n<html lang="th">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width">\n<title>ร้านซัก</title>\n</head>\n<body>\n<h1>ร้านซัก</h1>\n${b}\n<script>${js}</script>\n</body>\n</html>`;
test('chat: a page with a broken script is corrected inside the answer; the user sees one version of the code', async () => {
  const bad = PAGE('<button id="b">จอง</button>', "\nb.onclick = () => { alert('จองแล้ว')\n"), good = bad.replace("alert('จองแล้ว')\n", "alert('จองแล้ว') }\n"), fix = "``` file=index.html\n<<<<<<< SEARCH\nb.onclick = () => { alert('จองแล้ว')\n=======\nb.onclick = () => { alert('จองแล้ว') }\n>>>>>>> REPLACE\n```";
  const r = await chat(['นี่ครับ\n```html\n' + bad + '\n```\nเปิดได้เลย', fix], { text: 'ทำหน้าเว็บร้านซัก', price: 0 }); assert.equal(r.asks.length, 2); assert.equal(r.out, 'นี่ครับ\n```html\n' + good + '\n```\nเปิดได้เลย'); assert.equal(r.saved, r.out); assert.match(JSON.stringify(r.asks[1]), /syntax error/);
});
test('chat: a correction that cannot be put back falls to the old way, shown in the answer', async () => {
  const bad = PAGE('<p>x</p>', '\nfoo(\n'), r = await chat(['```html\n' + bad + '\n```', 'ไม่แน่ใจ', 'แก้แล้ว\n```html\n' + PAGE('<p>x</p>') + '\n```'], { text: 'ทำหน้าเว็บร้านซัก', price: 0 }); assert.equal(r.asks.length, 3); assert.match(JSON.stringify(r.asks[2]), /COMPLETE corrected file/); assert.match(r.out, /แก้แล้ว/);
});
test('chat: emoji used as icons become drawn icons, unless the user asked for emoji', async () => {
  const page = PAGE('<p>🧺 ซัก 40 บาท</p>'), icon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9"/></svg>', fix = '``` file=index.html\n<<<<<<< SEARCH\n<p>🧺 ซัก 40 บาท</p>\n=======\n<p>' + icon + ' ซัก 40 บาท</p>\n>>>>>>> REPLACE\n```';
  const r = await chat(['```html\n' + page + '\n```', fix], { text: 'ทำหน้าเว็บร้านซัก', price: 0 }); assert.equal(r.asks.length, 2); assert.ok(r.out.includes(icon) && !r.out.includes('🧺')); const k = await chat(['```html\n' + page + '\n```'], { text: 'ทำหน้าเว็บร้านซัก ใส่อิโมจิน่ารัก ๆ ด้วย', price: 0 }); assert.equal(k.asks.length, 1); assert.ok(k.out.includes('🧺'));
});
test('the artifact tool: emoji and unsafe code are named at once, what was there before is left alone, the head is completed', async () => {
  const { artifactTool } = await import('../src/artifacts.js'), { finishPage, emojiIn } = await import('../src/edits.js'), t = await makeEnv(), u = await t.user(), U = { id: u.id };
  const a = await artifactTool(t.env, U, null, { title: 'ร้าน', html: PAGE('<p>🧺 ซัก</p>').replace('<html lang="th">', '<html>').replace('content="width=device-width"', 'content="width=device-width, initial-scale=1, maximum-scale=1.0, user-scalable=no"') }, { look: true }); assert.match(a.result, /uses emoji \(🧺, 1 in all, from line 10\)/);
  const html = t.DB.raw.prepare('SELECT html FROM artifact_versions WHERE artifact_id=?').get(a.id).html; assert.match(html, /<html lang="th">/); assert.match(html, /content="width=device-width, initial-scale=1"/);
  const b = await artifactTool(t.env, U, null, { id: a.id, edits: [{ old_string: '<h1>ร้านซัก</h1>', new_string: '<h1>ร้านซักผ้า</h1>' }] }, { look: true }); assert.doesNotMatch(b.result, /emoji/, 'the page already had it'); assert.doesNotMatch((await artifactTool(t.env, U, null, { title: 'x', html: PAGE('<p>🧺</p>') }, { look: true, emoji: true })).result, /emoji/);
  const c = await artifactTool(t.env, U, null, { title: 'x', html: PAGE('<input id="password">', 'go.onclick = () => { if (password.value === "shop2026") open("/admin") };') }, { look: true }); assert.match(c.result, /Security: index\.html line/);
  assert.equal(finishPage('<div>x</div>', 'a'), '<div>x</div>'); assert.match(finishPage('<!doctype html><html><head></head><body>สวัสดีครับ ยินดีต้อนรับสู่ร้านของเรา</body></html>', 'ร้าน'), /<html lang="th"><head>\n<meta charset="utf-8">\n<meta name="viewport"[^>]*>\n<title>ร้าน<\/title>/); assert.equal(emojiIn('<p>✓ ☰ ★ → © 1️⃣</p>'), null);
});

test('security in the Code page and the Agent: only what this work added is told, old lines are left alone', async () => {
  const { newHoles } = await import('../src/seccheck.js'), old = "app.get('/a', (q, r) => db.query(`SELECT * FROM t WHERE id = ${q.query.id}`));\n", add = "app.get('/b', (q, r) => db.query(`SELECT * FROM u WHERE name = '${q.query.name}'`));\n", head = "const express = require('express'); const app = express();\n";
  const files = new Map([['server.js', head + old + add], ['other.js', head + add]]), orig = new Map([['server.js', head + old], ['other.js', '']]);
  const a = newHoles(files, orig, new Set(['server.js'])); assert.equal(a.length, 1); assert.match(a[0], /^server\.js line 3: Text goes straight into a database query/);
  assert.deepEqual(newHoles(new Map([['server.js', '// moved\n' + head + old]]), orig, new Set(['server.js'])), [], 'an old line that only moved'); assert.deepEqual(newHoles(files, null, new Set(['none.js'])), []);
});
test('a test script that was cut off by the clock is kept as far as it is whole', () => {
  const F = '\`\`\`', js = (head, step, tail) => F + 'js\n' + head + '\n' + Array.from({ length: 14 }, (_, i) => `${step}await check('n${i}', async () => {\n${step}  const a = [${i}, { b: ${i} }];\n${step}  eq(a[1].b, ${i});\n${step}});`).join('\n') + '\n' + tail + '\n' + F;
  const cut = (t, k) => t.slice(0, Math.floor(t.length * k)), HEAD = "import { x } from './shop.js';\nlet n = 0;\nconst eq = (a, b) => { if (a !== b) throw new Error('got ' + a + ', expected ' + b); };\nasync function check(w, f) {\n  try { await f(); console.log('ok ' + w); } catch (e) { console.log('FAIL ' + w + ': ' + e.message); }\n}";
  for (const [name, t, end] of [['one after another', js(HEAD, '', 'process.exit(0);'), /\}\);\nprocess\.exit\(0\);\n```$/], ['inside try', js(HEAD + '\ntry {', '  ', '} finally { n = 1; }'), /\} catch \(e\) \{ console\.log\('FAIL the test script: got /], ['inside main()', js(HEAD + '\nasync function main() {', '  ', '}\nawait main();'), /\}\nawait main\(\);\nprocess\.exit\(0\);/]]) {
    assert.equal(S.closeCut(t, true), t, name + ': a whole answer stays as it is'); const r = S.closeCut(cut(t, .7), true); assert.match(r, end, name); assert.ok((r.match(/await check\(/g) || []).length >= 6, name); assert.equal(syntaxWarning('t.mjs', r.slice(6, -4)), '', name);
  }
  const py = F + 'python\nimport shop\n\ndef check(w, got, want):\n    print("ok" if got == want else "FAIL", w)\n\ndef main():\n' + Array.from({ length: 12 }, (_, i) => `    check("n${i}", shop.add(${i}, 1), ${i + 1})\n`).join('') + '\nmain()\n' + F, r = S.closeCut(cut(py, .7), false);
  assert.equal(S.closeCut(py, false), py); assert.match(r, /check\("n\d+", shop\.add\(\d+, 1\), \d+\)\nmain\(\)\n```$/); assert.equal(S.closeCut('no code here', true), 'no code here'); assert.equal(S.closeCut(F + 'js\nimport a', true), F + 'js\nimport a', 'nothing whole yet: left alone');
});
test('why a program could not be tried is told, and code that hides private data gets its own hints', async () => {
  const P = S.programOf(ANS(PY()), ''), why = async a => { let w = ''; const r = await S.selfTest(ANS(PY()), P, { ask: async () => a, run: async () => null, note: x => { w = x; } }); return [r, w]; };
  assert.deepEqual(await why(''), [null, 'no answer']); assert.match((await why('sorry, no script'))[1], /^no script: 0 blocks, 16 letters, 0 fences$/); assert.deepEqual(await why('```python\nimport os\nprint("ok a")\nprint("ok b")\n```'), [null, 'no run']);
  const hide = { own: ['log.py'], files: new Map([['log.py', 'import re\ndef mask(text):\n    return re.sub(r"0\\d{9}", "x", text)']]) }; assert.ok(S.trapsOf(hide)[0].includes('+66')); assert.ok(S.trapsOf(hide).length >= 2);
});
