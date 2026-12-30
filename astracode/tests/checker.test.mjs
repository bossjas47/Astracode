// ผู้ตรวจงานก่อนจบ (/check, src/checker.js) กับกฎที่ผู้ใช้เก็บไว้ (src/workrules.js): โมเดลอีกค่ายอ่านงานที่เสร็จ จุดที่ผิดกลับไปแก้ แล้วตรวจซ้ำ · ปิดไว้เป็นค่าเริ่มต้น
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makeEnv, addModel, addPlan, fakeModel, loadWorker, readSSE } from './helpers.mjs';
await loadWorker(); await import('../src/worker.js');
const { CHECK_SYS, FIX_SYS, canCheck, changedPart, checkBrief, familyOf, pickChecker, putEdits, mendWith, openBrackets, readCheck, worthCheck } = await import('../src/checker.js'), { alike, cleanRule } = await import('../src/workrules.js');

const put = (res, o) => res.write('data: ' + JSON.stringify(o) + '\n\n'), end = (res, why = 'stop', out = 5) => { put(res, { choices: [{ delta: {}, finish_reason: why }], usage: { prompt_tokens: 1000, completion_tokens: out } }); res.end('data: [DONE]\n\n'); };
const say = (res, t) => put(res, { choices: [{ delta: { content: t } }] }), call = (res, name, args, id = 'c1') => put(res, { choices: [{ delta: { tool_calls: [{ index: 0, id, type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] });
const sysOf = b => String(b.messages[0]?.content || ''), starts = (b, s) => sysOf(b).startsWith(s.slice(0, 60)), asked = b => String(b.messages[1].content);
const LONG = ['First the two values are written down as they were given in the request.', 'Then each one is looked at alone so that no unit is mixed up with another.', 'After that they are put together in one line and read from left to right.', 'The result is compared with a rough guess made before the work started.', 'Nothing was rounded, because the values are small and exact already.', 'If one of them changes later, only the last step has to be done again.', 'The explanation is kept short on purpose, since the task is simple.', 'You can use the same steps for any other pair of values you have.'].join(' ');
/** ร้านจำลอง: ตัวหลักค่ายหนึ่ง ผู้ตรวจอีกค่าย · main(n, body, res) = คำตอบรอบที่ n · mend = ตัวหลักแก้คำตอบตัวเอง */
async function world(main, { check = res => { say(res, 'OK'); end(res, 'stop', 40); }, mend = res => { say(res, 'NONE'); end(res); }, mainName = 'DeepSeek 9', checkName = 'ChatGPT 6.2 Sol', plan = true, limit = 50 } = {}) {
  let n = 0; const seen = { main: [], check: [], mend: [] };
  const fm = await fakeModel((q, res, b) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); if (starts(b, CHECK_SYS)) { seen.check.push(b); return check(res, b, seen.check.length); } if (starts(b, FIX_SYS)) { seen.mend.push(b); return mend(res, b); } seen.main.push(b); return main(++n, b, res); });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: mainName, base_url: fm.url }), a = addModel(t.DB, { name: checkName, base_url: fm.url }); await t.json('/api/version'); const db = t.DB.raw;
  db.prepare("UPDATE models SET tools='on'").run(); db.prepare('UPDATE models SET cost_in=20, cost_out=90 WHERE id=?').run(a.id);
  const u = await t.user({ balance: 0 }), p = plan ? addPlan(t.DB, { models: [m.id, a.id], limit_4h: limit, limit_week: limit, price: 100 }) : null; if (p) db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async (body = {}) => { const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'Add up 40 and 2 and explain it', ...body } })); await Promise.all(t.ctx.pending || []); let text = ''; for (const e of ev) { if (e.cut) text = text.slice(0, -e.cut); if (e.t) text += e.t; } const by = new Map(); for (const e of ev) if (e.step) by.set(e.step.id, { ...by.get(e.step.id), ...e.step }); return { ev, text, steps: [...by.values()], done: ev.some(e => e.done), saved: db.prepare("SELECT content FROM messages WHERE role='assistant' ORDER BY id DESC LIMIT 1").get()?.content }; };
  const project = () => db.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(u.id, 'P', 1, 1).id;
  return { t, db, m, a, u, fm, seen, ask, project, rules: (method = 'GET', body, id = '') => t.json('/api/rules' + (id && '/' + id), { method, cookie: u.cookie, body }) };
}
const chkOf = r => r.steps.filter(s => s.k === 'chk');

test('who may check: a normal model of another house, or the big one for a small one of its own house, never Uncen, and the one the user chose when it fits', () => {
  const x = (name, id = name.length) => ({ id, name, provider: 'openai' }), ds = x('DeepSeek 4.1 Flash 1214', 6), sol = x('ChatGPT 6.2 Sol', 94), son = x('Sonnet 5.6', 138), un = x('ChatGPT 6.2 Sol Uncen', 38), haiku = x('Haiku 5.5', 12);
  assert.deepEqual([ds, sol, son, haiku, x('Grok 4.7'), x('Gemini 4 Neon')].map(familyOf), ['deepseek', 'gpt', 'claude', 'claude', 'grok', 'gemini']);
  assert.ok(canCheck(sol) && canCheck(sol, ds) && !canCheck(sol, x('ChatGPT 6.3 Astra')) && !canCheck(un, ds) && canCheck(haiku, ds) && canCheck(sol, x('ChatGPT 6 Luna')) && !canCheck(haiku, son) && !canCheck(x('ChatGPT 6 Luna'), ds) && !canCheck({ ...sol, provider: 'image' }, ds));
  const l = [un, haiku, ds, son, sol]; assert.equal(pickChecker(l, 0, ds).id, 94); assert.equal(pickChecker(l, 0, sol).id, 12, 'cheap and as good as the big one in our tests'); assert.equal(pickChecker(l, 0, son).id, 94); assert.equal(pickChecker(l, 138, ds).id, 138); assert.equal(pickChecker(l, 138, son).id, 94, 'the chosen one is of the same house'); assert.equal(pickChecker([un, haiku], 0, son), null); assert.equal(pickChecker(l, 0, x('ChatGPT 6 Luna')).id, 94);
});
test('reading the reply: OK, faults with a rule, and anything else is no check', () => {
  assert.deepEqual(readCheck('OK'), { ok: true, faults: '', n: 0, rule: '' }); assert.equal(readCheck('**OK**\nAll fine').ok, true);
  const r = readCheck('FIX\n1. Total: 41 -> 42.\n2. Date: 5 May -> 6 May.\nRULE: Add up totals again before answering.'); assert.deepEqual([r.ok, r.n, r.rule], [false, 2, 'Add up totals again before answering.']); assert.doesNotMatch(r.faults, /RULE/);
  assert.equal(readCheck('FIX\n1. x: 1 -> 2\n**RULE:** none').rule, ''); assert.equal(readCheck('FIX\n1. a -> b\nRULE: none needed').rule, ''); assert.equal(readCheck('The work looks good to me.'), null); assert.equal(readCheck('FIX'), null); assert.equal(readCheck(''), null);
});
test('edits are put into the answer only where they fit once, and never break the block OpenDex reads', () => {
  const ed = (a, b) => `<<<<<<< FIND\n${a}\n=======\n${b}\n>>>>>>> END`, A = 'The total is 41 baht.\n\n\u2063\u2063Paid on 5 May.\nTotal again: 41.';
  assert.deepEqual(putEdits(A, ed('total is 41 baht', 'total is 42 baht')), { text: A.replace('is 41', 'is 42'), n: 1, miss: '' }); assert.equal(putEdits(A, ed('41', '42')).n, 0, 'found twice'); assert.equal(putEdits(A, ed('not there', 'x')).n, 0); assert.equal(putEdits(A, 'NONE').text, A);
  assert.equal(putEdits(A, ed('41 baht. Paid on 5 May.', '42 baht.\n\nPaid on 6 May.')).text, 'The total is 42 baht.\n\nPaid on 6 May.\nTotal again: 41.', 'different spaces still match'); assert.equal(putEdits(A, ed('Total again: 41.', '')).n, 1, 'a part can be removed');
  const D = 'Done.\n```dex\n{"report":"Total 41"}\n```'; assert.equal(putEdits(D, ed('Total 41', 'Total 42')).text, D.replace('41', '42')); assert.equal(putEdits(D, ed('"Total 41"}', '"Total "42""}')).n, 0, 'no longer readable: nothing is changed');
  const J = 'Here:\n```js\nfunction a() {\n  if (x) {\n    b();\n  }\n}\n```'; { const r = putEdits(J, ed('    b();\n  }', '    c();')); assert.equal(r.n, 0); assert.equal(r.text, J); assert.match(r.miss, /brackets do not match:\ncode block 1: 1 opened and never closed, the outermost is "\{" on line 1: function a\(\) \{/); } assert.equal(putEdits(J, ed('b();', 'c();')).n, 1);
  assert.match(putEdits(A, ed('total is 40 baht', 'x')).miss, /not in the answer exactly once:\ntotal is 40 baht/); assert.equal(putEdits(A, 'NONE').miss, ''); { const r = putEdits(A, ed('total is 41 baht', 'total is 41 baht')); assert.equal(r.n, 0); assert.match(r.miss, /put back the same text/); }
  { const r = putEdits(A, '<<<<<<< FIND\nTotal again: 41.\n=======\n>>>>>>> END\n' + ed('total is 41 baht', 'total is 42 baht')); assert.equal(r.text, 'The total is 42 baht.\n\n\u2063\u2063Paid on 5 May.\n', 'a removal does not swallow the edit after it'); assert.equal(r.n, 2); }
});
test('brackets are counted by a program, and only where that can be trusted', () => {
  assert.equal(openBrackets('const a = "{"; // }\nconst r = /[(]/; f(`${x ? `{` : 1}`);', 'js'), ''); assert.match(openBrackets('class A {\n  b() {\n    return 1;\n  }\n', 'javascript'), /^1 opened and never closed.*line 1: class A \{/); assert.match(openBrackets('f(1));', 'ts'), /^"\)" on line 1/); assert.match(openBrackets('a = [1, 2)', 'py'), /"\[" opened on line 1: .* meets "\)"/);
  assert.equal(openBrackets('if [ -f x ]; then echo ")"; fi (', 'bash'), ''); assert.equal(openBrackets('text (', ''), ''); assert.equal(openBrackets('<p>:)</p><script>a();</script>', 'html'), '');
  const q = checkBrief({ request: 'R', result: '```js\nif (a) {\n```', files: [['x.js', 'g({']] }); assert.match(q, /A program counted the brackets[^\n]*\ncode block 1: 1 opened/); assert.match(q, /\nx\.js: 2 opened/); assert.ok(!/counted the brackets/.test(checkBrief({ request: 'R', result: '```js\na();\n```' })));
});
test('an edit that does not fit is written once more, with the reason', async () => {
  const ed = (a, b) => `<<<<<<< FIND\n${a}\n=======\n${b}\n>>>>>>> END`, A = 'if (n > 100000) stop\nx = 1', seen = [], say = [ed('if (n > 10000) stop', 'go') + '\n' + ed('x = 1', 'x = 2'), ed('if (n > 100000) stop', 'go')];
  const r = await mendWith(A, t => 'Q:' + t, q => { seen.push(q); return say.shift() ?? 'NONE'; }); assert.deepEqual(r, { text: 'go\nx = 2', n: 2, miss: '' }); assert.equal(seen.length, 2); assert.match(seen[1], /^Q:if \(n > 100000\) stop\nx = 2/); assert.match(seen[1], /could not all be used[\s\S]*if \(n > 10000\) stop/);
  let n = 0; assert.equal((await mendWith(A, t => t, () => (n++, 'NONE'))).n, 0); assert.equal(n, 1, 'points judged wrong are not asked again'); n = 0; await mendWith(A, t => t, () => (n++, ed('nothing like it', 'x'))); assert.equal(n, 2, 'only once more');
});
test('what is worth a check: long text, code, numbers, files; not greetings, questions back or a plan', () => {
  assert.ok(!worthCheck('Hello! How can I help?')); assert.ok(worthCheck(LONG)); assert.ok(worthCheck('Here:\n```js\n' + 'a();\n'.repeat(9) + '```')); assert.ok(!worthCheck('```js\na();\n```')); assert.ok(worthCheck('1 2 3 4 5 6 7 8.5 baht')); assert.ok(worthCheck('Done [[art:3|1|Page]]')); assert.ok(!worthCheck(LONG + '\n[[ask:Which one?|A|B]]'));
  assert.ok(worthCheck('จ่ายคนละ 696.31 บาท', 'อาหาร 3,480 บาท ลด 15% หาร 5 คน')); assert.ok(!worthCheck('จ่ายคนละ 696.31 บาท', 'คนละเท่าไร')); assert.ok(!worthCheck('ได้ครับ', 'อาหาร 3,480 บาท ลด 15% หาร 5 คน'));
  assert.ok(worthCheck('```dex\n{"report":"' + LONG + '"}\n```')); assert.ok(!worthCheck('```dex\n{"subagents":[{"task":"a"}],"report":"' + LONG + '"}\n```'));
});
test('a long file that was there before is shown as its changed parts only', () => {
  const a = Array.from({ length: 900 }, (_, i) => `const value${i} = ${i};`), b = a.slice(); b[400] = 'const value400 = 1;'; b.splice(700, 2); const t = changedPart(a.join('\n'), b.join('\n'));
  assert.match(t, /^\(898 lines in the file/); assert.match(t, /\+401\tconst value400 = 1;/); assert.match(t, /-\tconst value400 = 400;/); assert.match(t, /-\tconst value701 = 701;/); assert.ok(t.length < b.join('\n').length / 3); assert.equal(changedPart('', b.join('\n')), b.join('\n')); assert.equal(changedPart('x', 'short'), 'short');
  const q = checkBrief({ request: 'R', files: Array.from({ length: 8 }, (_, i) => [`f${i}.js`, 'c' + i]), rules: ['Use metric units'], result: 'x'.repeat(50000) }); assert.match(q, /Also changed but not shown[^\n]*f0\.js, f1\.js/); assert.match(q, /<file path="f7\.js">\nc7/); assert.match(q, /<rules>\n- Use metric units/); assert.match(q, /10000 characters left out here/);
});

test('off by default: no check, no step, no cost', async () => {
  const w = await world((n, b, res) => { say(res, LONG); end(res); }), r = await w.ask(); assert.ok(r.done); assert.equal(w.seen.check.length, 0); assert.equal(chkOf(r).length, 0);
});
test('on: a clean answer is read once, the step shows who read it and what it cost, and it is booked by itself', async () => {
  const w = await world((n, b, res) => { say(res, 'The total is 42. ' + LONG); end(res); }), r = await w.ask({ check: {} }); assert.equal(w.seen.check.length, 1); assert.equal(w.seen.main.length, 1); const q = asked(w.seen.check[0]);
  assert.match(q, /<request>\nAdd up 40 and 2/); assert.match(q, /<result>\nThe total is 42\./); assert.ok(!w.seen.check[0].tools?.length); const s = chkOf(r)[0]; assert.deepEqual([s.st, s.app, s.n], ['ok', 'ChatGPT 6.2 Sol', 0]); assert.ok(s.pct > 0);
  const row = w.db.prepare('SELECT src, units FROM usage WHERE model_id=?').get(w.a.id); assert.equal(row.src, 'advisor'); assert.ok(row.units > 0); assert.match(w.db.prepare("SELECT work FROM messages WHERE role='assistant'").get().work, /"k":"chk"/);
  await w.ask({ check: {}, text: 'hi' }); w.fm.close?.();
});
test('a short answer is not checked', async () => { const w = await world((n, b, res) => { say(res, '42'); end(res); }), r = await w.ask({ check: {} }); assert.ok(r.done); assert.equal(w.seen.check.length, 0); });
test('a fault in a text answer: the working model corrects that place in the same answer, the checker looks again, and a rule is offered', async () => {
  const w = await world((n, b, res) => { say(res, 'The total is 41. ' + LONG); end(res); }, { check: (res, b, k) => { say(res, k === 1 ? 'FIX\n1. Total: 40 + 2 is given as 41 -> 42.\nRULE: Add up every total again before answering.' : 'OK'); end(res, 'stop', 60); }, mend: res => { say(res, '<<<<<<< FIND\nThe total is 41.\n=======\nThe total is 42.\n>>>>>>> END'); end(res, 'stop', 30); } });
  const r = await w.ask({ check: {} }); assert.equal(w.seen.main.length, 1, 'the whole answer is not written again'); assert.equal(w.seen.mend.length, 1); assert.match(asked(w.seen.mend[0]), /<faults reported_by="ChatGPT 6\.2 Sol">\n1\. Total/); assert.equal(w.seen.mend[0].model, w.seen.main[0].model);
  assert.equal(w.seen.check.length, 2); assert.match(asked(w.seen.check[1]), /The total is 42\.[\s\S]*This is the second look[\s\S]*1\. Total/); assert.match(r.text, /^The total is 42\./); assert.equal(r.saved.replace(/\u2063/g, ''), r.text.replace(/\u2063/g, ''));
  assert.deepEqual(chkOf(r).map(s => [s.n, s.again || 0, s.rule || '']), [[1, 0, 'Add up every total again before answering.'], [0, 1, '']]); assert.equal(r.steps.find(s => s.k === 'mend').n, 1);
});
test('still wrong after the correction: it stops, says how many are left, and never runs in circles', async () => {
  let v = 41; const w = await world((n, b, res) => { say(res, 'The total is 41. ' + LONG); end(res); }, { check: res => { say(res, 'FIX\n1. Total is wrong -> 42.'); end(res); }, mend: res => { say(res, `<<<<<<< FIND\nThe total is ${v}.\n=======\nThe total is ${--v}.\n>>>>>>> END`); end(res); } });
  const r = await w.ask({ check: {} }); assert.ok(r.done); assert.equal(w.seen.check.length, 3); assert.equal(w.seen.mend.length, 2); assert.deepEqual(chkOf(r).map(s => s.n), [1, 1, 1]);
  assert.deepEqual(w.seen.mend.map(b => b.model), [w.m.api_model, w.a.api_model], 'the second correction is written by the checker itself'); const mends = r.steps.filter(s => s.k === 'mend'); assert.equal(mends[0].app, undefined); assert.equal(mends[1].app, 'ChatGPT 6.2 Sol'); assert.ok(mends[1].pct > 0);
  assert.equal(w.db.prepare("SELECT COUNT(*) n FROM usage WHERE src='advisor'").get().n, 4, 'three looks and one correction');
});
test('the working model finds the points wrong: nothing changes and there is no second look', async () => {
  const w = await world((n, b, res) => { say(res, 'The total is 42. ' + LONG); end(res); }, { check: res => { say(res, 'FIX\n1. Total -> 43.'); end(res); } }), r = await w.ask({ check: {} }); assert.equal(w.seen.check.length, 1); assert.match(r.text, /^The total is 42\./); assert.equal(r.steps.find(s => s.k === 'mend').n, 0);
});
test('a checker that says nothing useful, refuses or breaks: the answer goes out as it is and nothing useless is charged', async () => {
  for (const [check, paid] of [[res => { say(res, 'I am not sure.'); end(res); }, true], [res => end(res, 'content_filter', 0), false], [res => res.destroy(), false]]) {
    const w = await world((n, b, res) => { say(res, LONG); end(res); }, { check }), r = await w.ask({ check: {} }); assert.ok(r.done); assert.equal(r.text.replace(/\u2063/g, '').trim(), LONG.trim()); assert.equal(chkOf(r)[0].st, 'bad'); assert.equal(w.db.prepare("SELECT COUNT(*) n FROM usage WHERE src='advisor'").get().n, paid ? 1 : 0);
  }
});
test('Code: the checker reads the files, the faults go back, the corrected files are read again; any size counts', async () => {
  const code = v => `export const total = () => ${v};\n`;
  const w = await world((n, b, res) => { if (n === 1 || /\[Check by ChatGPT 6\.2 Sol\]/.test(JSON.stringify(b.messages.at(-1)))) { call(res, 'write_file', { path: 'total.js', content: code(n === 1 ? 41 : 42) }, 'w' + n); return end(res, 'tool_calls'); } say(res, 'The total function is written and works as you asked, nothing else was changed in the project.'); end(res); },
    { check: (res, b) => { say(res, /=> 41/.test(asked(b)) ? 'FIX\n1. total.js returns 41 -> 42.' : 'OK'); end(res); } });
  const r = await w.ask({ check: {}, project_id: w.project() }); assert.ok(r.done); assert.equal(w.seen.check.length, 2); assert.match(asked(w.seen.check[0]), /<file path="total\.js">\nexport const total = \(\) => 41/); assert.match(asked(w.seen.check[1]), /=> 42/); assert.deepEqual(chkOf(r).map(s => s.n), [1, 0]); assert.match(r.text, /=> 42/); assert.equal(w.seen.mend.length, 0);
  const before = w.seen.check.length; await w.ask({ check: { used: 4 }, project_id: w.project() }); assert.equal(w.seen.check.length, before, 'four checks were made earlier in this job');
});
test('a page made in chat: the checker reads the page itself and the model corrects it with the same tool', async () => {
  const page = v => `<!doctype html><html><body><h1>Total ${v}</h1></body></html>`; let id = 0;
  const w = await world((n, b, res) => { if (n === 1) { call(res, 'artifact', { title: 'Total', html: page(41) }); return end(res, 'tool_calls'); } if (/\[Check by/.test(JSON.stringify(b.messages.at(-1)))) { id = w.db.prepare('SELECT id FROM artifacts').get().id; call(res, 'artifact', { id, edits: [{ old_string: 'Total 41', new_string: 'Total 42' }] }, 'e'); return end(res, 'tool_calls'); } say(res, 'The page is ready.'); end(res); },
    { check: (res, b) => { say(res, /Total 41/.test(asked(b)) ? 'FIX\n1. Page: total is 41 -> 42.' : 'OK'); end(res); } });
  const r = await w.ask({ text: 'Make a web page that shows the total of 40 and 2', check: {} }); assert.ok(r.done); assert.match(asked(w.seen.check[0]), /<file path="Total">\n<!doctype html>/); assert.deepEqual(chkOf(r).map(s => s.n), [1, 0]); assert.match(w.db.prepare('SELECT html FROM artifact_versions ORDER BY ver DESC LIMIT 1').get().html, /Total 42/);
});
test('Uncen models are left alone: no check and no rules, also when the switch is on', async () => {
  const w = await world((n, b, res) => { say(res, LONG); end(res); }, { mainName: 'DeepSeek 9 Uncen' }); await w.rules('POST', { text: 'Always use metric units' }); const r = await w.ask({ check: {} }); assert.ok(r.done); assert.equal(w.seen.check.length, 0); assert.doesNotMatch(JSON.stringify(w.seen.main[0].messages), /metric units/);
});
test('the plan limit is used up: no check, the answer still goes out', async () => {
  const w = await world((n, b, res) => { say(res, LONG); end(res); }, { limit: 0.001 }); w.db.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,1,1,0,0.0005,1,?)').run(w.u.id, w.m.id, Date.now()); const r = await w.ask({ check: {} }); assert.ok(r.ev.length); assert.ok(w.seen.check.length <= 1);
});

test('rules: kept by the user, used in every job of a normal model and by the checker, never offered twice', async () => {
  const w = await world((n, b, res) => { say(res, LONG); end(res); }, { check: (res, b, k) => { say(res, 'FIX\n1. Units: miles -> km.\nRULE: ' + (k === 1 ? 'Give every distance in kilometres.' : 'Give every distance in kilometres!')); end(res); } });
  const a = await w.ask({ check: {} }); assert.equal(chkOf(a)[0].rule, 'Give every distance in kilometres.'); const k = await w.rules('POST', { text: chkOf(a)[0].rule }); assert.equal(k.status, 200); assert.deepEqual(k.data.rules.map(r => [r.text, r.project]), [['Give every distance in kilometres.', null]]);
  const b = await w.ask({ check: {} }), sys = JSON.stringify(w.seen.main.at(-1).messages); assert.match(sys, /Rules this user keeps from earlier mistakes[^"]*- Give every distance in kilometres\./); assert.match(asked(w.seen.check.at(-1)), /<rules>\n- Give every distance in kilometres\./); assert.equal(chkOf(b)[0].rule, undefined, 'already kept');
  const id = k.data.rules[0].id; assert.equal((await w.rules('PUT', { text: 'Give distances in km and miles.' }, id)).data.rules[0].text, 'Give distances in km and miles.'); assert.equal((await w.rules('DELETE', undefined, id)).data.rules.length, 0);
  await w.rules('POST', { text: 'Give every distance in kilometres.', st: 'no' }); const c = await w.ask({ check: {} }); assert.equal(chkOf(c)[0].rule, undefined, 'the user said no to it'); assert.doesNotMatch(JSON.stringify(w.seen.main.at(-1).messages), /Rules this user keeps/);
});
test('rules of one project stay there; secrets, other people and empty text are refused; the account can be deleted', async () => {
  const w = await world((n, b, res) => { say(res, LONG); end(res); }), pid = w.project(); assert.equal((await w.rules('POST', { text: 'Use tabs in this project', project: pid })).status, 200); assert.equal((await w.rules()).data.rules[0].project, 'P');
  await w.ask(); assert.doesNotMatch(JSON.stringify(w.seen.main.at(-1).messages), /Use tabs/); await w.ask({ project_id: pid }); assert.match(JSON.stringify(w.seen.main.at(-1).messages), /Use tabs in this project/);
  assert.equal((await w.rules('POST', { text: 'short' })).status, 400); assert.equal((await w.rules('POST', { text: 'The key is sk-abcdefghijklmnop1234' })).status, 400); const o = await w.t.user({ balance: 0 }); assert.equal((await w.t.json('/api/rules', { method: 'POST', cookie: o.cookie, body: { text: 'Use tabs in this project', project: pid } })).status, 404); assert.equal((await w.t.json('/api/rules', { cookie: o.cookie })).data.rules.length, 0);
  const id = (await w.rules()).data.rules[0].id; await w.t.json('/api/rules/' + id, { method: 'DELETE', cookie: o.cookie }); assert.equal((await w.rules()).data.rules.length, 1);
});
test('two rules that say the same are recognised in Thai and English', () => {
  assert.ok(alike('บวกยอดรวมซ้ำก่อนตอบทุกครั้ง', 'บวกยอดรวมซ้ำก่อนตอบ ทุกครั้ง!')); assert.ok(!alike('บวกยอดรวมซ้ำก่อนตอบทุกครั้ง', 'ใช้หน่วยกิโลเมตรเสมอ')); assert.ok(alike('Give every distance in km.', 'Give every distance in km')); assert.equal(cleanRule('  a `b`\n<c> [d] '), 'a b c d');
});
test('the list of checkers: only fitting models, with the price of one check', async () => {
  const w = await world((n, b, res) => end(res)), r = await w.t.json('/api/checkers', { cookie: w.u.cookie }); assert.deepEqual(r.data.map(x => x.name), ['ChatGPT 6.2 Sol']); assert.ok(r.data[0].est.pct > 0);
});

// ---------- หน้าเว็บ ----------
const pageSrc = readFileSync(new URL('../public/checker.js', import.meta.url), 'utf8');
function page({ ls = {}, models = [] } = {}) {
  const store = { ...ls }, c = { console, document: { querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, body: {} }, SLASH_BUILTIN: [], L4: (th, en) => en, esc: s => String(s), ic: n => `<i ${n}>`, me: { models }, isUncen: m => /uncen/i.test(m?.name || ''), advGet: (k, d = '') => store[k] ?? d, advSet: (k, v) => { store[k] = String(v); }, advPaint() {}, toast() {}, vendorLogo: () => '', advMoney: o => o?.b > 0 ? `฿${o.b.toFixed(2)}` : '', wkOf: m => m.work, wkNo: () => 5, WK_REG: new Map() };
  c.window = c; vm.createContext(c); vm.runInContext(pageSrc + '\n;Object.assign(globalThis, { CHK, CHK_RANK, chkBody, chkBar, chkCan, chkPick, chkCard, chkEvent, chkTake, chkFam });', c); return { c, store };
}
const NAMES = ['ChatGPT 6.2 Sol', 'ChatGPT 6.1 Sol', 'ChatGPT 6.2 Astra', 'ChatGPT Luna', 'Claude Sonnet 5.6', 'Claude Opus 5.6', 'Claude Haiku 5.5', 'DeepSeek 4.1 Flash 1214', 'DeepSeek 4.1 Flash Fast', 'Gemini 4 Neon', 'Grok 4.7', 'DeepSeek Uncen 1214', 'Qwen 4 Lite'];
// ---------- งานนอกแชต: Agent บนเซิร์ฟเวอร์ · Kyber Cloud · แอปคอม ใช้ผู้ตรวจและกฎชุดเดียวกัน ----------
test('the Agent on the server: the checker reads what the job changed, the faults go back, the new files are read again, and it takes the place of the ordinary reviewer', async () => {
  let n = 0, ordinary = 0; const looks = []; const seen = [], fm = await fakeModel((q, res, b) => {
    const all = JSON.stringify(b); if (all.includes('strict second reviewer')) { ordinary++; return fm.sse(res, 'LGTM'); }
    if (starts(b, CHECK_SYS)) { looks.push(b); return fm.sse(res, looks.length === 1 ? 'FIX\n1. price.js: 41 -> 42\nRULE: Work out every total again' : 'OK'); }
    seen.push(b); n++; fm.sse(res, n === 1 ? 'READ path=price.js' : n === 2 ? '```js path=price.js\nexport const total = 41;\n```' : n === 3 ? 'Done: the total is in price.js' : n === 4 ? '```js path=price.js\nexport const total = 42;\n```' : 'Done: corrected to 42');
  });
  const w = await world(() => {}), db = w.db; db.prepare('UPDATE models SET base_url=?').run(fm.url); const pid = w.project(); db.prepare('INSERT INTO project_files (project_id,path,content,updated_at) VALUES (?,?,?,1)').run(pid, 'price.js', 'export const total = 0;'); await w.rules('POST', { text: 'Every price includes VAT' });
  const go = async body => { const r = await w.t.json('/api/agent', { method: 'POST', cookie: w.u.cookie, body: { project_id: pid, model_id: w.m.id, prompt: 'Set the total of 40 and 2 in price.js please', ...body } }); assert.equal(r.status, 200, JSON.stringify(r.data)); await Promise.all(w.t.ctx.pending || []); return db.prepare('SELECT * FROM agent_jobs WHERE id=?').get(r.data.id); };
  const J = await go({ check: {} }); assert.equal(J.status, 'done', J.log); assert.equal(looks.length, 2); assert.equal(ordinary, 0);
  assert.equal(db.prepare('SELECT content FROM project_files WHERE project_id=? AND path=?').get(pid, 'price.js').content.trim(), 'export const total = 42;'); assert.match(J.log, /ChatGPT 6\.2 Sol ตรวจพบ 1 จุด[\s\S]*price\.js: 41 -> 42[\s\S]*ChatGPT 6\.2 Sol ตรวจซ้ำแล้ว ไม่พบจุดผิด/);
  assert.match(asked(looks[0]), /Set the total of 40 and 2[\s\S]*total = 41[\s\S]*Every price includes VAT/); assert.match(asked(looks[1]), /second look[\s\S]*41 -> 42/); assert.match(JSON.stringify(seen[3].messages), /\[Check by ChatGPT 6\.2 Sol\]/); assert.match(JSON.stringify(seen[0].messages), /Every price includes VAT/, 'the rules are used while working');
  n = 0; looks.length = 0; const K = await go({}); assert.equal(K.status, 'done'); assert.equal(looks.length, 0, 'off unless the user turned it on'); assert.equal(ordinary, 1);
});
test('Kyber Cloud: the machine is told who checks and which rules to follow, also for a job that waited in line; Uncen gets neither', async () => {
  const { checkRun } = await import('../src/checker.js'), w = await world(() => {}), pid = w.project(); await w.rules('POST', { text: 'Every price includes VAT' }); await w.rules('POST', { text: 'Use tabs here', project: pid });
  const plan = { id: w.db.prepare('SELECT plan_id FROM users WHERE id=?').get(w.u.id).plan_id }, u = w.db.prepare('SELECT * FROM users WHERE id=?').get(w.u.id), full = w.db.prepare('SELECT * FROM plans WHERE id=?').get(plan.id);
  const on = await checkRun(w.t.env, u, full, w.m, {}); assert.deepEqual([on.checker.id, on.checker.name], [w.a.id, 'ChatGPT 6.2 Sol']); assert.match(on.checker.model, /^chatgpt-6\.2-sol$/); assert.deepEqual(on.rules, ['Every price includes VAT']);
  assert.deepEqual((await checkRun(w.t.env, u, full, w.m, null, pid)).rules.sort(), ['Every price includes VAT', 'Use tabs here']); assert.equal((await checkRun(w.t.env, u, full, w.m, null)).checker, null);
  assert.deepEqual(await checkRun(w.t.env, u, full, { ...w.m, name: 'DeepSeek Uncen 1214' }, {}), { checker: null, rules: [] });
  const src = readFileSync(new URL('../src/cowork.js', import.meta.url), 'utf8'); for (const re of [/enqueue\([^\n]*b0?\.check/, /startTurn\([^\n]*p\.check/]) assert.match(src, re);
});
test('the page picks the same checker as the server, for every main model', () => {
  const l = NAMES.map((name, i) => ({ id: i + 1, name, provider: 'openai' })), { c } = page({ models: l });
  for (const main of l) { assert.equal(c.chkFam(main), familyOf(main)); for (const m of l) assert.equal(c.chkCan(m, main), canCheck(m, main), `${m.name} for ${main.name}`); if (!/uncen/i.test(main.name)) assert.equal(c.chkPick(main)?.name, pickChecker([...l], 0, main)?.name, main.name); }
});
test('the page: off until asked for, the request carries it only when on, and Code counts the checks of one job together', () => {
  const { c, store } = page(); assert.ok(c.SLASH_BUILTIN.some(x => x.name === 'check')); assert.equal(c.chkBody(), undefined); assert.equal(c.chkBar({ id: 1, name: 'x' }), '');
  store.chk = '1'; store.chkM = '4'; assert.equal(JSON.stringify(c.chkBody()), '{"id":4}'); c.chkEvent({ step: { id: 1, k: 'chk', st: 'run' } }); c.chkEvent({ step: { id: 1, k: 'chk', st: 'ok', n: 1 } }); c.chkEvent({ step: { id: 3, k: 'chk', st: 'bad' } });
  assert.equal(JSON.stringify(c.chkBody(true)), '{"id":4,"used":2}'); assert.equal(JSON.stringify(c.chkBody()), '{"id":4}'); assert.equal(c.chkTake('check this'), false); assert.equal(c.chkTake('/check off'), true); assert.equal(store.chk, '0');
});
test('the page: the card under the answer says only what happened', () => {
  const { c } = page(), say = (...w) => { const h = c.chkCard({ work: w.map((s, i) => ({ id: i, st: 'ok', app: 'Test Sol', ...s })) }); return [/data-st="(\w+)" *>/.exec(h)?.[1] ?? '', /<b>(.*?)<\/b>/.exec(h)?.[1] ?? '', /data-chk="fix"/.test(h)]; }, chk = (n, o) => ({ k: 'chk', n, ...o });
  assert.equal(c.chkCard({ work: [{ id: 0, k: 'edit', st: 'ok' }] }), '');
  assert.deepEqual(say(chk(0)), ['ok', 'Checked, no faults found', false]);
  assert.deepEqual(say(chk(2), { k: 'mend', n: 2 }, chk(0, { again: 1 })), ['ok', 'Found 2 faults, all fixed', false]);
  assert.deepEqual(say(chk(2), { k: 'mend', n: 1 }, chk(1, { again: 1 })), ['left', 'Fixed, 1 fault left', true]);
  assert.deepEqual(say(chk(1), { k: 'mend', n: 0 }), ['left', 'Found 1 fault, not fixed yet', true]);
  assert.deepEqual(say(chk(1), { k: 'edit' }), ['none', 'Found 1 fault and fixed, not checked again yet', false]);
  assert.deepEqual(say(chk(1), { k: 'mend', n: 1 }, chk(undefined, { st: 'bad' })), ['none', 'Found 1 fault and fixed, not checked again yet', false]);
  assert.deepEqual(say(chk(undefined, { st: 'bad' })), ['none', 'The check did not work, so this was not checked', false]);
  assert.match(c.chkCard({ work: [{ id: 0, k: 'chk', st: 'ok', n: 0, b: .1, app: 'Test Sol' }, { id: 1, k: 'chk', st: 'ok', n: 0, b: .15, app: 'Test Sol' }] }), /By Test Sol · ฿0\.25/);
});
test('the page: a suggested rule is asked once, never again after yes or no', () => {
  const { c } = page(), m = { work: [{ id: 0, k: 'chk', st: 'ok', n: 1, app: 'Test Sol', rule: 'Every price includes VAT' }] }; c.CHK.rules = []; assert.match(c.chkCard(m), /data-chk="keep"/);
  c.CHK.no = ['every price includes VAT.']; assert.doesNotMatch(c.chkCard(m), /data-chk="keep"/); c.CHK.no = []; c.CHK.rules = [{ id: 1, text: 'Every price includes VAT' }]; assert.doesNotMatch(c.chkCard(m), /data-chk="keep"/);
});
