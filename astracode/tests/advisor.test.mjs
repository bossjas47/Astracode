// /advisor (src/advisor.js, public/advisor.js): โมเดลที่ผู้ใช้เลือกทำงานเอง ส่งเฉพาะจุดยากไปถามโมเดลที่เก่งกว่า · เปิดเองเท่านั้น จำกัดครั้ง คิดเงินแยก และบอกค่าใช้จ่ายทุกครั้ง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';
import { runNeeds } from '../src/ai.js';
import { ADVISOR_SYS, adviceText, advisorBrief, advSkip, canAdvise, pickAdvisor } from '../src/advisor.js';

const put = (res, o) => res.write('data: ' + JSON.stringify(o) + '\n\n'), end = (res, why = 'stop', out = 5) => { put(res, { choices: [{ delta: {}, finish_reason: why }], usage: { prompt_tokens: 1000, completion_tokens: out } }); res.end('data: [DONE]\n\n'); };
const say = (res, t) => put(res, { choices: [{ delta: { content: t } }] }), call = (res, name, args, id = 'c1') => put(res, { choices: [{ delta: { tool_calls: [{ index: 0, id, type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] });
const names = b => (b.tools || []).map(t => t.function.name), sysOf = b => String(b.messages[0]?.content || ''), isAdv = b => sysOf(b).startsWith(ADVISOR_SYS.slice(0, 60));
/** ร้านจำลอง: โมเดลถูกตัวหลัก กับโมเดลเก่งที่เป็นที่ปรึกษา · main(n, body, res) = คำตอบของตัวหลักรอบที่ n */
async function world(main, { adv = res => { say(res, 'Use a unique index on (room, slot).'); end(res, 'stop', 200); }, plan = true, balance = 0, limit = 50, mainName = 'Small One', extra = {} } = {}) {
  let n = 0; const seen = { main: [], adv: [] };
  const fm = await fakeModel((q, res, b) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); if (isAdv(b)) { seen.adv.push(b); return adv(res, b); } seen.main.push(b); return main(++n, b, res); });
  const t = await makeEnv({ K: 'k', ...extra }), m = addModel(t.DB, { name: mainName, base_url: fm.url }), a = addModel(t.DB, { name: 'Test Opus', base_url: fm.url }); await t.json('/api/version'); const db = t.DB.raw;
  db.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id); db.prepare("UPDATE models SET tools='on', cost_in=50, cost_out=250 WHERE id=?").run(a.id);
  const u = await t.user({ balance }), p = plan ? addPlan(t.DB, { models: [m.id, a.id], limit_4h: limit, limit_week: limit, price: 100 }) : null; if (p) db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const ask = async (body = {}) => { const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'Build a booking system that cannot double book', ...body } })); return { ev, info: ev.find(e => e.advisor)?.advisor, done: ev.find(e => e.done), steps: [...ev.filter(e => e.step).reduce((x, { step }) => x.set(step.id, { ...x.get(step.id), ...step }), new Map()).values()] }; };
  return { t, db, m, a, u, fm, seen, ask };
}
const once = (n, b, res) => { if (n === 1) { call(res, 'ask_advisor', { question: 'Is SELECT then INSERT enough?' }); return end(res, 'tool_calls'); } say(res, 'Done.'); end(res); };

test('who can advise and who can ask: only normal strong models advise, Uncen and strong models never ask', () => {
  const x = name => ({ id: name.length, name, provider: 'openai' });
  assert.ok(canAdvise(x('Test Opus')) && canAdvise(x('Chat 9 Astra'))); for (const n of ['Small One', 'Test Opus Fast', 'Test Opus Uncen']) assert.ok(!canAdvise(x(n)), n); assert.ok(!canAdvise({ ...x('Opus Paint'), provider: 'image' }));
  assert.deepEqual([advSkip(x('Small One')), advSkip(x('Small Uncen')), advSkip(x('Test Opus')), advSkip({ name: 'Paint', provider: 'image' })], ['', 'uncen', 'strong', 'kind']);
  const l = [{ id: 1, name: 'Chat 9 Astra' }, { id: 2, name: 'Test Opus' }, { id: 3, name: 'Small One' }]; assert.equal(pickAdvisor(l).id, 1); assert.equal(pickAdvisor(l, 2).id, 2); assert.equal(pickAdvisor(l, 3).id, 1, 'a weak model is never taken'); assert.equal(pickAdvisor([l[2]]), null);
});
test('the brief: the request, the latest conversation and only the named files, all of it bounded', () => {
  const big = 'x'.repeat(90000), b = advisorBrief({ request: 'Fix it', msgs: [{ role: 'user', content: 'Fix it' }, { role: 'assistant', content: '', tool_calls: [{ function: { name: 'read_file', arguments: '{"path":"a.js"}' } }] }, { role: 'tool', content: big }, { role: 'assistant', content: 'The lock is wrong' }], files: ['a.js', 'no.js', 'b.js', 'pic.png'], read: p => ({ 'a.js': 'let a = 1', 'b.js': big, 'pic.png': 'data:image/png;base64,AA' })[p], question: 'Why?' });
  assert.match(b, /^<request>\nFix it\n<\/request>/); assert.match(b, /\[called read_file \{"path":"a\.js"\}\]/); assert.match(b, /Working AI: The lock is wrong/); assert.match(b, /<file path="a\.js">\nlet a = 1\n<\/file>/); assert.match(b, /<file path="no\.js">not found/); assert.ok(!b.includes('base64')); assert.match(b, /characters left out/); assert.match(b, /<question>\nWhy\?\n<\/question>$/); assert.ok(b.length < 60000, String(b.length));
  assert.equal(adviceText('Test Opus', '', 2), ''); assert.equal(adviceText('Test Opus', "I'm sorry, I can't help with that.", 2), '', 'a refusal is no advice'); assert.match(adviceText('Test Opus', 'Do x', 1), /1 more question allowed/); assert.match(adviceText('Test Opus', 'Do x', 0), /No more questions/);
});
test('off by default: no tool, no event, nothing asked', async () => {
  const w = await world((n, b, res) => { say(res, 'ok'); end(res); }), r = await w.ask(); assert.ok(!names(w.seen.main[0]).includes('ask_advisor')); assert.doesNotMatch(sysOf(w.seen.main[0]), /ask_advisor/); assert.equal(r.info, undefined); assert.equal(w.seen.adv.length, 0);
});
test('on: the model asks, the advice comes back to it, the step shows name and cost, and it is booked by itself', async () => {
  const w = await world(once), r = await w.ask({ advisor: { max: 3 } }); assert.deepEqual(r.info, { id: w.a.id, name: 'Test Opus', max: 3 });
  assert.ok(names(w.seen.main[0]).includes('ask_advisor')); assert.equal(w.seen.adv.length, 1); const q = w.seen.adv[0]; assert.ok(!q.tools?.length, 'the advisor gets no tools'); assert.match(q.messages[1].content, /cannot double book[\s\S]*Is SELECT then INSERT enough\?/);
  assert.match(sysOf(w.seen.main[0]), /Advisor: the user turned on ask_advisor, which reaches Test Opus/); assert.equal(sysOf(w.seen.main[1]), sysOf(w.seen.main[0]), 'the instructions do not change between rounds, so the prompt cache survives');
  const back = w.seen.main[1].messages.at(-1); assert.equal(back.role, 'tool'); assert.match(back.content, /Advice from Test Opus:\nUse a unique index[\s\S]*2 more questions allowed/);
  const s = r.steps.find(x => x.k === 'adv'); assert.deepEqual([s.st, s.app, s.q], ['ok', 'Test Opus', 'Is SELECT then INSERT enough?']); assert.ok(s.pct > 0 || s.b > 0, 'the cost is on the step'); assert.match(s.r, /unique index/);
  const rows = w.db.prepare('SELECT model_id, src, units FROM usage ORDER BY id').all(); assert.deepEqual(rows.map(x => [x.model_id, x.src === 'advisor']).sort(), [[w.m.id, false], [w.a.id, true]].sort()); assert.ok(rows.find(x => x.src === 'advisor').units > 0);
  assert.match(w.db.prepare("SELECT work FROM messages WHERE role='assistant'").get().work, /"k":"adv"/, 'kept with the answer');
});
test('the number of questions is capped, and a repeated ask past the cap costs nothing', async () => {
  const w = await world((n, b, res) => { if (n <= 3) { call(res, 'ask_advisor', { question: 'Q' + n }, 'c' + n); return end(res, 'tool_calls'); } say(res, 'Done.'); end(res); }), r = await w.ask({ advisor: { max: 1 } });
  assert.equal(r.info.max, 1); assert.equal(w.seen.adv.length, 1); assert.match(w.seen.main[2].messages.at(-1).content, /used up/); assert.deepEqual(r.steps.filter(s => s.k === 'adv').map(s => [s.st, s.full || 0]), [['ok', 0], ['bad', 1], ['bad', 1]]);
  const v = await world(once), big = await v.ask({ advisor: { max: 99 } }); assert.equal(big.info.max, 5, 'never more than five');
});
test('/advisor with a task: asked before the work, and the advice is in the instructions of the first round', async () => {
  const w = await world((n, b, res) => { say(res, 'Built.'); end(res); }), r = await w.ask({ advisor: { max: 3, first: true } }); assert.equal(w.seen.adv.length, 1); assert.match(w.seen.adv[0].messages[1].content, /has not started yet/);
  assert.match(JSON.stringify(w.seen.main[0].messages), /<advice>[\s\S]*unique index/); assert.equal(r.steps.find(x => x.k === 'adv').st, 'ok');
});
test('the advisor refuses, fails or says nothing: the work goes on without it', async () => {
  for (const adv of [res => { say(res, "I'm sorry, I can't help with that."); end(res); }, res => end(res), res => res.destroy()]) {
    const w = await world(once, { adv }), r = await w.ask({ advisor: { max: 3 } }); assert.match(w.seen.main[1].messages.at(-1).content, /decide yourself and finish the work/); assert.ok(r.done, 'answered'); assert.equal(r.steps.find(x => x.k === 'adv').st, 'bad');
  }
});
test('a silent advisor is replaced once by a strong model of another provider; the silence costs the user nothing', async () => {
  const w = await world((n, b, res) => { if (n < 3) { call(res, 'ask_advisor', { question: 'Which lock?' }, 'c' + n); return end(res, 'tool_calls'); } say(res, 'Done.'); end(res); }, { adv: (res, b) => { if (b.model === 'silent') return end(res, 'content_filter', 0); say(res, 'Use a row lock.'); end(res, 'stop', 90); }, extra: { K2: 'k2' } });
  w.db.prepare("UPDATE models SET api_model='silent' WHERE id=?").run(w.a.id); const same = addModel(w.t.DB, { name: 'Same House Opus', base_url: w.fm.url, api_model: 'silent' }), o = addModel(w.t.DB, { name: 'Other Opus', base_url: w.fm.url, api_model: 'other', cost_in: 50, cost_out: 250 }); w.db.prepare("UPDATE models SET key_name='K2' WHERE id=?").run(o.id); for (const x of [same, o]) w.db.prepare('INSERT INTO plan_models (plan_id,model_id) SELECT plan_id,? FROM users WHERE id=?').run(x.id, w.u.id);
  const r = await w.ask({ advisor: { max: 3 } }), adv = r.steps.filter(x => x.k === 'adv'); assert.deepEqual(w.seen.adv.map(b => b.model), ['silent', 'other', 'other'], 'the replacement stays for the rest of the answer'); assert.deepEqual(adv.map(x => [x.app, x.st]), [['Other Opus', 'ok'], ['Other Opus', 'ok']]);
  assert.match(w.seen.main[1].messages.at(-1).content, /Advice from Other Opus:\nUse a row lock\./); assert.deepEqual(names(w.seen.main[0]), names(w.seen.main[2])); assert.deepEqual(w.db.prepare("SELECT src, units>0 paid FROM usage WHERE model_id IN (?,?) ORDER BY id").all(w.a.id, o.id).map(x => [x.src, x.paid]), [['system', 0], ['advisor', 1], ['advisor', 1]]);
  w.db.prepare("INSERT INTO events (kind,model_id,created_at) VALUES ('advmute',?,?),('advmute',?,?)").run(w.a.id, Date.now(), w.a.id, Date.now()); const n = w.seen.adv.length, again = await w.ask({ advisor: { max: 3 } }); assert.equal(again.info.name, 'Other Opus', 'silent three times within an hour: the next answer starts with the other one'); assert.ok(w.seen.adv.slice(n).every(b => b.model === 'other'));
  w.db.prepare("UPDATE events SET created_at=created_at-3700000 WHERE kind='advmute'").run(); assert.equal((await w.ask({ advisor: { max: 3 } })).info.name, 'Test Opus', 'tried again after an hour');
});
test('a hard job is read once more by the advisor before it ends: found defects go back to the model, an OK ends it, and the limit holds', async () => {
  const code = v => `export const lock = () => '${v}';\n`, isReview = b => /The work is finished\. Review it/.test(b.messages[1].content), adv = (res, b) => { say(res, !isReview(b) ? 'Use a unique index.' : /<file path="lock\.js">[^<]*'bad'/.test(b.messages[1].content) ? 'FIX\n1. lock.js returns bad.' : 'OK'); end(res, 'stop', 90); };
  const main = asks => (n, b, res) => { const step = n - (asks ? 1 : 0); if (asks && n === 1) { call(res, 'ask_advisor', { question: 'Which lock?' }, 'q'); return end(res, 'tool_calls'); } if (step === 1 || /\[Check by Test Opus\]/.test(JSON.stringify(b.messages.at(-1)))) { call(res, 'write_file', { path: 'lock.js', content: code(step === 1 ? 'bad' : 'good') }, 'w' + n); return end(res, 'tool_calls'); } say(res, 'The lock is written and nobody can book the same slot twice, tested by hand with two sessions at once.'); end(res); };
  const go = async (asks, max) => { const w = await world(main(asks), { adv }), pid = w.db.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(w.u.id, 'P', 1, 1).id, r = await w.ask({ advisor: { max }, project_id: pid }); return { w, r, steps: r.steps.filter(x => x.k === 'adv').map(x => [x.q, x.st]), files: r.ev.map(e => e.t || '').join('') }; };
  const x = await go(true, 3); assert.equal(x.w.seen.adv.length, 3); assert.match(x.w.seen.adv[1].messages[1].content, /<file path="lock\.js">\nexport const lock = \(\) => 'bad'/, 'it reads the finished file'); assert.match(x.w.seen.adv[2].messages[1].content, /'good'/, 'and the corrected one');
  const note = x.w.seen.main.map(b => JSON.stringify(b.messages.at(-1))).find(t => t.includes('[Check by Test Opus]')); assert.match(note, /1\. lock\.js returns bad\./); assert.doesNotMatch(note, /FIX/); assert.ok(x.r.done); assert.deepEqual(x.steps, [['Which lock?', 'ok'], ['Read the work: found something to fix', 'ok'], ['Read the work: no defect found', 'ok']]); assert.match(x.files, /'good'/);
  assert.equal((await go(true, 1)).w.seen.adv.length, 1, 'one question allowed: no second look'); assert.equal((await go(false, 3)).w.seen.adv.length, 0, 'a job it did not ask about costs nothing');
});
test('fixes made one at a time are all made before the second look, also with an open list of steps', async () => {
  const body = Array.from({ length: 90 }, (_, i) => `export const a${i} = ${i};`).join('\n') + '\n', edit = i => ['edit_file', { path: 's.js', old_string: `a${i} = ${i};`, new_string: `a${i} = ${i}00;` }], todo = st => ['todo_write', { todos: [{ content: 'Fix', status: st }] }];
  const seq = [['write_file', { path: 's.js', content: body }], todo('in_progress'), edit(1), edit(2), ['read_file', { path: 's.js' }], edit(3), edit(4), edit(5), todo('completed')]; let looks = 0;
  const w = await world((n, b, res) => { const s = seq[n - 1]; if (!s) { say(res, 'Every point from the check is corrected now and the file is complete, nothing else was changed.'); return end(res); } if (n === 1) say(res, 'The file is written now with all ninety constants, and nothing else in the project was changed.'); call(res, s[0], s[1], 'c' + n); end(res, 'tool_calls'); }, { adv: (res, b) => { say(res, ++looks < 2 ? 'FIX\n1. a1 to a5 are wrong.' : 'OK'); end(res, 'stop', 9); } });
  const pid = w.db.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(w.u.id, 'P', 1, 1).id, r = await w.ask({ advisor: { max: 3 }, project_id: pid }); assert.ok(r.done); assert.equal(w.seen.adv.length, 2); const file = w.seen.adv[1].messages[1].content; for (const i of [1, 2, 3, 4, 5]) assert.match(file, new RegExp(`a${i} = ${i}00;`)); assert.ok(w.seen.main.length >= seq.length);
});
test('work that ends with a RUN line is read by the advisor before the page runs it, and the limit counts the whole job', async () => {
  const body = Array.from({ length: 90 }, (_, i) => `export const a${i} = ${i};`).join('\n') + '\n', check = { path: 'check.mjs', content: "import { a1 } from './s.js';\nconsole.log(a1);\n" };
  const go = async (advisor, more) => { // เขียนโค้ด + ไฟล์ตรวจ + บรรทัด RUN ในรอบเดียว → ที่ปรึกษาเจอจุดผิด → แก้ → จบ
    const w = await world((n, b, res) => { if (n === 1) { say(res, 'Checking it.\nRUN node check.mjs\nSTOP'); put(res, { choices: [{ delta: { tool_calls: [['write_file', { path: 's.js', content: body }], ['write_file', check], ...(more ? [['delete_file', { path: 'check.mjs' }]] : [])].map(([name, a], index) => ({ index, id: 'w' + index, type: 'function', function: { name, arguments: JSON.stringify(a) } })) } }] }); return end(res, 'tool_calls'); } if (n === 2) { call(res, 'edit_file', { path: 's.js', old_string: 'a1 = 1;', new_string: 'a1 = 100;' }, 'e'); return end(res, 'tool_calls'); } say(res, 'The value is corrected now, and the same check runs again.'); end(res); }, { adv: (res, b) => { say(res, /a1 = 100;/.test(b.messages[1].content) ? 'OK' : 'FIX\n1. a1 is wrong.'); end(res, 'stop', 9); } });
    const pid = w.db.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(w.u.id, 'P', 1, 1).id, r = await w.ask({ advisor, project_id: pid }); assert.ok(r.done); return { n: w.seen.adv.length, main: w.seen.main, last: w.seen.adv.at(-1)?.messages[1].content, text: r.ev.map(e => e.t || '').join('') };
  };
  const a = await go({ max: 3 }); assert.equal(a.n, 2); assert.match(a.last, /a1 = 100;/); assert.match(a.text, /RUN node check\.mjs/);
  assert.equal((await go({ max: 3, used: 3 })).n, 0, 'three questions were asked earlier in this job'); assert.equal((await go({ max: 3, used: 2 })).n, 1);
  const c = await go({ max: 3 }, true); assert.equal(c.n, 2); assert.doesNotMatch(c.text, /DELETE path=/, 'the page still has the file when it runs the line'); assert.match(JSON.stringify(c.main[1].messages), /Kept for now/);
});
test('a file is kept while a RUN line anywhere in the answer still needs it', () => {
  const M = '\u2063\u2063'; assert.ok(runNeeds(`Written.${M}RUN node test/check.mjs\nSTOP${M}Now cleaning up.`, 'test/check.mjs')); assert.ok(!runNeeds(`Written.${M}RUN npm test`, 'check.mjs')); assert.ok(!runNeeds('```\nRUN node check.mjs\n```\nWe RUN node check.mjs later', 'check.mjs'));
});
test('a helper that is never called does not keep the advisor from reading the work', async () => {
  const body = Array.from({ length: 90 }, (_, i) => `export const a${i} = ${i};`).join('\n') + '\nfunction neverUsed(x) {\n  return x + 1;\n}\n';
  const w = await world((n, b, res) => { if (n === 1) { say(res, 'The file is written now with all ninety constants, and nothing else in the project was changed.'); call(res, 'write_file', { path: 's.js', content: body }, 'w'); return end(res, 'tool_calls'); } say(res, 'The helper is there on purpose, nothing else needs to change in this file.'); end(res); }, { adv: res => { say(res, 'OK'); end(res, 'stop', 9); } });
  const pid = w.db.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(w.u.id, 'P', 1, 1).id; assert.ok((await w.ask({ advisor: { max: 3 }, project_id: pid })).done); assert.match(JSON.stringify(w.seen.main[1].messages.at(-1)), /neverUsed/); assert.equal(w.seen.adv.length, 1);
});
test('long code is read by the advisor even when the model never asked; a long page and short code are not', async () => {
  const body = (n, page) => Array.from({ length: n }, (_, i) => page ? `<p>${i}</p>` : `export const a${i} = ${i};`).join('\n') + '\n', adv = (res, b) => { say(res, 'OK'); end(res, 'stop', 9); };
  const go = async (path, n) => { const w = await world((k, b, res) => { if (k === 1) { call(res, 'write_file', { path, content: body(n, /html/.test(path)) }, 'w1'); return end(res, 'tool_calls'); } say(res, 'Everything you asked for is written in this file now, and nothing else in the project was changed.'); end(res); }, { adv }), pid = w.db.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(w.u.id, 'P', 1, 1).id, r = await w.ask({ advisor: { max: 3 }, project_id: pid }); assert.ok(r.done); return [w.seen.adv.length, r.steps.filter(x => x.k === 'adv').map(x => x.q)]; };
  assert.deepEqual(await go('big.js', 90), [1, ['Read the work: no defect found']]); assert.deepEqual(await go('small.js', 20), [0, []]); assert.deepEqual(await go('page.html', 90), [0, []]);
  const w = await world((k, b, res) => { say(res, 'Here:\n```js\n' + body(90) + '```'); end(res); }, { adv }); assert.ok((await w.ask({ advisor: { max: 3 } })).done); assert.equal(w.seen.adv.length, 1); assert.equal(w.seen.main.length, 1, 'the advisor read it, so the model does not re-read its own code');
});
test('normal chat: code the model asked about is read by the advisor too, and the corrected code follows', async () => {
  const long = v => '```js\n' + Array.from({ length: 40 }, (_, i) => `const a${i} = ${i};`).join('\n') + `\nconst last = '${v}';\n\`\`\``, adv = (res, b) => { say(res, !/The work is finished/.test(b.messages[1].content) ? 'Use a lock.' : /'bad'/.test(b.messages[1].content) ? 'FIX\n1. last is bad.' : 'OK'); end(res, 'stop', 90); };
  const w = await world((n, b, res) => { if (n === 1) { call(res, 'ask_advisor', { question: 'Which lock?' }); return end(res, 'tool_calls'); } say(res, n === 2 ? 'Here:\n' + long('bad') : 'last was wrong:\n' + long('good')); end(res); }, { adv }), r = await w.ask({ advisor: { max: 3 } });
  assert.equal(w.seen.adv.length, 2); assert.match(w.seen.adv[1].messages[1].content, /<file path="answer">[\s\S]*'bad'/); assert.equal(w.seen.main.length, 3); assert.match(w.seen.main[2].messages.at(-1).content, /give the COMPLETE corrected code/); assert.ok(r.done); assert.match(r.ev.map(e => e.t || '').join(''), /'bad'[\s\S]*'good'/);
});
test('Uncen and strong main models: the advisor stays off and the page is told why', async () => {
  for (const [mainName, off] of [['Small Uncen', 'uncen'], ['Main Opus', 'strong']]) { const w = await world((n, b, res) => { say(res, 'ok'); end(res); }, { mainName }), r = await w.ask({ advisor: { max: 3, first: true } }); assert.deepEqual(r.info, { off }); assert.ok(!names(w.seen.main[0]).includes('ask_advisor')); assert.doesNotMatch(sysOf(w.seen.main[0]), /ask_advisor/); assert.equal(w.seen.adv.length, 0); }
});
test('who pays: Wallet when there is no plan (in baht), nobody without money, and the list shows an estimate', async () => {
  const w = await world(once, { plan: false, balance: 50 }), r = await w.ask({ advisor: { max: 3 } }); assert.equal(r.info.name, 'Test Opus'); const s = r.steps.find(x => x.k === 'adv'); assert.ok(s.b > 0 && s.pct === undefined);
  const row = w.db.prepare("SELECT charge FROM usage WHERE src='advisor'").get(); assert.ok(Math.abs(row.charge - s.b) < .011); assert.ok(r.done.cost >= row.charge, 'the total has it'); assert.ok(w.db.prepare('SELECT balance FROM users WHERE id=?').get(w.u.id).balance < 50);
  const { data: l } = await w.t.json('/api/advisors', { cookie: w.u.cookie }); assert.deepEqual(l.map(x => x.name), ['Test Opus']); assert.ok(l[0].est.b > 0);
  const p = await world(once), { data: lp } = await p.t.json('/api/advisors', { cookie: p.u.cookie }); assert.ok(lp[0].est.pct > 0); assert.equal((await p.t.call('/api/advisors')).status, 401);
});
test('stopped by the user while the advisor thinks: the answer ends, no further question', async () => {
  let cut = false; const w = await world(once, { adv: res => { res.on('close', () => { cut = true; }); res.write(': thinking\n\n'); }, extra: { SSE_PING_MS: '100' } }), ac = new AbortController(), res = await w.t.call('/api/chat', { method: 'POST', cookie: w.u.cookie, signal: ac.signal, body: { model_id: w.m.id, text: 'x', advisor: { max: 3 } } });
  const rd = res.body.getReader(), dec = new TextDecoder(); let s = ''; while (!/"k":"adv"/.test(s)) { const { value, done } = await rd.read(); if (done) break; s += dec.decode(value); } assert.match(s, /"k":"adv"/); await rd.cancel(); ac.abort(); for (let i = 0; i < 60 && !cut; i++) await new Promise(r => setTimeout(r, 50)); assert.ok(cut, 'the question is cut, not left running'); await Promise.all(w.t.ctx.pending); assert.equal(w.seen.adv.length, 1); assert.equal(w.seen.main.length, 1);
});

// ---------- หน้าเว็บ ----------
const src = readFileSync(new URL('../public/advisor.js', import.meta.url), 'utf8');
function page({ ls = {}, cur = { id: 1, name: 'Small One', provider: 'openai' } } = {}) {
  const store = { ...ls }, toasts = [], c = { console, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }, document: { querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, body: { append() {} } }, SLASH_BUILTIN: [], L4: (th, en) => en, T: (th, en) => en, esc: s => String(s), $: () => null, $$: () => [], toast: m => toasts.push(m), ic: () => '', vendorLogo: () => '', baht: n => Number(n).toFixed(2), me: { models: [cur, { id: 2, name: 'Test Opus', provider: 'openai' }] }, isUncen: m => /uncen/i.test(m?.name || '') };
  c.window = c; vm.createContext(c); vm.runInContext(src + '\n;Object.assign(globalThis, { ADV, advBody, advMoney });', c); return { c, store, toasts };
}
test('the page: the command is in the / menu, off until asked for, and the request carries it only when on', () => {
  const { c, store } = page(); assert.ok(c.SLASH_BUILTIN.some(x => (x.name || x[0]) === 'advisor' || /advisor/.test(JSON.stringify(x)))); assert.equal(c.advBody(false), undefined);
  store.adv = '1'; store.advN = '5'; store.advM = '2'; const b = c.advBody(false); assert.equal(b.max, 5); assert.equal(b.id, 2); assert.ok(!b.first);
  assert.deepEqual([c.advMoney({ b: .384 }), c.advMoney({ pct: .54 }), c.advMoney({})].map(x => /0\.38|0\.5|^$/.test(x || '')), [true, true, true]);
});
test('the page: live count and cost of the answer add up, and a new answer starts from zero unless Code continues it', () => {
  const { c } = page({ ls: { adv: '1' } }); c.advEvent({ advisor: { id: 2, name: 'Test Opus', max: 3 } }); c.advEvent({ step: { id: 4, k: 'adv', st: 'run' } }); c.advEvent({ step: { id: 4, k: 'adv', st: 'ok', b: .4 } }); assert.deepEqual([c.ADV.live.n, c.ADV.live.b], [1, .4]);
  c.advEvent({ step: { id: 5, k: 'adv', st: 'run' } }); c.advEvent({ step: { id: 5, k: 'adv', st: 'bad', full: 1 } }); assert.equal(c.ADV.live.n, 1, 'a question past the limit was not asked'); assert.equal(c.ADV.live.ask, 0);
  c.advEvent({ advisor: { id: 2, name: 'Test Opus', max: 3 } }, true); assert.equal(c.ADV.live.n, 1); c.advEvent({ advisor: { id: 2, name: 'Test Opus', max: 3 } }); assert.equal(c.ADV.live.n, 0);
});
