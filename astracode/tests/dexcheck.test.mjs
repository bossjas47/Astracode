// OpenDex: โมเดลอีกตัวตรวจงานก่อนส่ง (src/dexcheck.js) ปิดไว้ก่อน เปิดใน Studio · จุดที่น่าจะพลาดซ้ำเสนอเป็นคำสั่งประจำ กดรับแล้วใช้ตั้งแต่งานถัดไป
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, loadWorker } from './helpers.mjs';
await loadWorker(); await import('../src/worker.js');
const { drain } = await import('../src/dex.js'), { CHECK_SYS, FIX_SYS } = await import('../src/checker.js'), { checkAsk, checkedOf, wantsCheck } = await import('../src/dexcheck.js'), { KIT, OPT_IN, TOOL_NAMES, toolOff } = await import('../src/dextools.js');

const OK = '\n```dex\n{"cards":[]}\n```', flat = c => typeof c === 'string' ? c : (c || []).map(p => p.text || '').join('\n'), all = b => b.messages.map(m => flat(m.content)).join('\n'), CFG = { tools: ['web_search', 'second_check'], toolset: 2 };
const TEXT = ['The shop sold 40 cups on Monday and 2 cups on Tuesday, so the total for both days is 41 cups.', 'Monday was busy because the market next door was open from the early morning.', 'Tuesday was quiet, it rained for most of the day and two people came in before noon.', 'The price per cup did not change between the two days, it stayed at fifty baht.', 'Nothing was thrown away, and the milk that was left went into the staff drinks.', 'The next delivery of beans comes on Friday, which is enough for a normal weekend.', 'If the market opens again on Saturday, one more person at the counter would help.'].join(' ');
/** main(b, n) = คำตอบของ Dex · check(b, n) = ผู้ตรวจ · mend = Dex แก้คำตอบตัวเอง */
async function setup(tt, main, { check = () => 'OK', mend = () => 'NONE', name = 'DeepSeek 9', checker = 'ChatGPT 6.2 Sol' } = {}) {
  const seen = { main: [], check: [], mend: [] };
  const fm = await fakeModel((q, res, b) => { const t = all(b), k = t.includes(CHECK_SYS.slice(0, 60)) ? 'check' : t.includes(FIX_SYS.slice(0, 60)) ? 'mend' : 'main'; seen[k].push(b); return fm.sse(res, { main, check, mend }[k](b, seen[k].length)); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k', SECRET_KEY: 'x'.repeat(32) }), raw = t.DB.raw; await t.json('/api/version');
  const m = addModel(t.DB, { name, base_url: fm.url }), c = addModel(t.DB, { name: checker, base_url: fm.url }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id, c.id], limit_4h: 1e6, limit_week: 1e6 }), u = await t.user();
  raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 9 * 864e5, u.id); for (const [k, v] of [['opendex', 'all'], ['search_enabled', '1']]) raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, v);
  const j = (p, method = 'GET', body) => t.json('/api/dex' + p, { cookie: u.cookie, ...(method === 'GET' ? {} : { method, body }) }); await j('');
  const mk = async (o = {}, extra = CFG) => { const id = (await j('', 'POST', { name: 'Fin', goal: 'Write the shop reports', kind: 'apps', role: 'custom', model: String(m.id), budget: 40, ...o })).data.id; if (extra) raw.prepare('UPDATE dexes SET extra_json=? WHERE id=?').run(JSON.stringify(extra), id); return id; };
  const run = async (id, text, more = {}) => { const r = await j(`/${id}/run`, 'POST', { text, ...more }); assert.ok(r.status < 300, JSON.stringify(r.data)); await Promise.all(t.ctx.pending); await drain(t.env, u.id); return raw.prepare("SELECT * FROM dex_items WHERE kind='task' ORDER BY id DESC LIMIT 1").get(); };
  const said = () => JSON.parse(raw.prepare("SELECT data FROM dex_msgs WHERE kind='report' ORDER BY id DESC LIMIT 1").get().data || '{}'), stages = id => JSON.parse(raw.prepare('SELECT trace FROM dex_lanes WHERE task_id=? AND idx=-1').get(id).trace).map(x => x[1]);
  return { t, u, m, c, raw, j, mk, run, seen, said, stages, live: async id => (await j('/live/' + id)).data };
}
const FIXED = '<<<<<<< FIND\ntotal for both days is 41 cups\n=======\ntotal for both days is 42 cups\n>>>>>>> END', FAULT = 'FIX\n1. Total: 41 cups -> 42 cups (40 + 2).\nRULE: Add up every total again before the report is sent.';

test('the switch is off unless the user turns it on, is no tool the model can call, and never applies to a Lead or a character', () => {
  assert.ok(OPT_IN.includes('second_check') && TOOL_NAMES.includes('second_check') && !KIT.includes('second_check')); assert.equal(toolOff('{}', 'second_check'), true);
  const on = JSON.stringify(CFG); assert.ok(!wantsCheck({ role: 'custom' }) && !wantsCheck({ role: 'custom', extra_json: '{"tools":["web_search"],"toolset":2}' })); for (const [role, want] of [['custom', true], ['writer', true], ['translator', true], ['lead', false], ['character', false]]) assert.equal(wantsCheck({ role, extra_json: on }), want, role);
  const a = checkAsk({ name: 'Fin', goal: 'Reports', extra_json: '{"custom":"- Prices in baht\\n2) Short sentences"}' }, { text: 'Sum the week', job: { ask: 'Close the week' }, prior: [{ who: 'Ann', report: 'Monday 40' }] }); assert.deepEqual(a.rules, ['Prices in baht', 'Short sentences']); for (const s of [/^Sum the week/, /Close the week/, /Ann: Monday 40/, /Reports/]) assert.match(a.request, s);
  const part = checkAsk({ name: 'T', goal: 'Translate' }, { text: 'Into Thai', source: { text: 'WHOLE' }, write: { part: { i: 1, of: 3, text: 'Second part', ask: 'Into Thai' } } }).request; assert.match(part, /part 2 of 3/); assert.match(part, /Second part/); assert.doesNotMatch(part, /WHOLE/);
  const s = (n, more = {}) => ({ k: 'chk', st: 'ok', app: 'Sol', n, ...more }); assert.equal(checkedOf([{ k: 'web', st: 'ok' }]), null); assert.deepEqual(checkedOf([s(2, { rule: 'Add up again.' }), s(1, { again: 1 }), s(1), s(0, { again: 1 }), s(0)]), { app: 'Sol', n: 3, left: 1, rule: 'Add up again.' }); assert.deepEqual(checkedOf([s(0, { st: 'bad' })]), { app: 'Sol', bad: 1 });
});

test('off: nothing is checked · on: a fault is fixed before the report, the job shows the checking stage, and the cost is in the job', async tt => {
  const x = await setup(tt, () => TEXT + OK, { check: (b, n) => n === 1 ? FAULT : 'OK', mend: () => FIXED });
  const plain = await x.mk({}, { tools: ['web_search'], toolset: 2 }); assert.match((await x.run(plain, 'Sum up both days')).report, /41 cups/); assert.equal(x.seen.check.length, 0); assert.equal(x.said().chk, undefined);
  const id = await x.mk({ name: 'Ada' }), task = await x.run(id, 'Sum up both days'); assert.equal(task.status, 'done'); assert.match(task.report, /is 42 cups/); assert.doesNotMatch(task.report, /41 cups/); assert.equal(x.seen.check.length, 2); assert.equal(x.seen.mend.length, 1);
  assert.match(all(x.seen.check[0]), /Sum up both days/); assert.match(all(x.seen.check[0]), /The standing job of "Ada"/); assert.ok(!x.seen.main.some(b => /second_check/.test(JSON.stringify(b))), 'the working model is told nothing about it');
  assert.deepEqual(x.said().chk, { app: 'ChatGPT 6.2 Sol', n: 1, left: 0, rule: 'Add up every total again before the report is sent.' }); assert.deepEqual(x.stages(task.id), ['think', 'check', 'done']);
  const v = await x.live(task.id); assert.deepEqual(v.steps.filter(s => ['chk', 'mend'].includes(s.k)).map(s => [s.k, s.st, s.n]), [['chk', 'ok', 1], ['mend', 'ok', 1], ['chk', 'ok', 0]]);
  assert.equal(Math.round(task.cost * 1e6), Math.round(x.raw.prepare('SELECT SUM(CASE WHEN units>0 THEN units ELSE COALESCE(charge,0) END) s FROM usage WHERE created_at>=?').get(task.created_at).s * 1e6), 'the check is in the cost of the job');
});

test('the offered rule: one place with the run reviews, asked once, followed from the next job on, and not offered again', async tt => {
  const x = await setup(tt, () => TEXT + OK, { check: (b, n) => n % 2 ? FAULT : 'OK', mend: () => FIXED }), id = await x.mk(), task = await x.run(id, 'Sum up both days');
  const { retro } = (await x.j(`/item/${task.id}/retro`)).data; assert.equal(retro.status, 'check'); assert.deepEqual(retro.rules, [{ rule: 'Add up every total again before the report is sent.', why: '', by: 'ChatGPT 6.2 Sol', state: 'new' }]); assert.equal((await x.j('/retros?dex=' + id)).data.retros.length, 1);
  assert.equal((await x.j('/retro/' + retro.id, 'POST', { idx: 0, action: 'add' })).status, 200); assert.equal(x.said().chk.rs, 'added', 'the line under the report does not ask again'); assert.match(JSON.parse(x.raw.prepare('SELECT extra_json FROM dexes WHERE id=?').get(id).extra_json).custom, /- Add up every total again/);
  const n = x.seen.main.length; await x.run(id, 'Sum up both days once more'); assert.match(all(x.seen.main[n]), /Add up every total again/); assert.match(all(x.seen.check.at(-1)), /<rules>\n- Add up every total again/); assert.equal(x.said().chk.rule, undefined, 'already a rule: not offered again'); assert.equal((await x.j('/retros?dex=' + id)).data.retros.length, 1);
  // ข้ามแล้วไม่ถามซ้ำ · กดทบทวนงานเองภายหลังยังทำได้ และกฎของผู้ตรวจอยู่ต่อ
  const two = await x.mk({ name: 'Bo' }), t2 = await x.run(two, 'Sum up'), r2 = (await x.j(`/item/${t2.id}/retro`)).data.retro, full = (await x.j(`/item/${t2.id}/retro`, 'POST')).data.retro; assert.ok(['ready', 'failed'].includes(full.status)); assert.equal(full.rules[0].by, 'ChatGPT 6.2 Sol'); await x.j('/retro/' + r2.id, 'POST', { idx: 0, action: 'skip' }); assert.equal(x.said().chk.rs, 'skipped'); await x.run(two, 'Sum up again'); assert.equal(x.said().chk.rule, undefined);
});

test('a checker that fails does not stop the job, a short answer is not checked, and an Uncen Dex is never checked', async tt => {
  const x = await setup(tt, () => TEXT + OK, { check: () => 'Looks good to me' }), id = await x.mk(), task = await x.run(id, 'Sum up both days'); assert.equal(task.status, 'done'); assert.match(task.report, /41 cups/); assert.deepEqual(x.said().chk, { app: 'ChatGPT 6.2 Sol', bad: 1 });
  const y = await setup(tt, () => 'All quiet today.' + OK), quiet = await y.mk(); assert.equal((await y.run(quiet, 'Anything new?')).status, 'done'); assert.equal(y.seen.check.length, 0);
  const z = await setup(tt, () => TEXT + OK, { name: 'Z Uncen' }), un = await z.mk(); assert.equal((await z.run(un, 'Sum up both days')).status, 'done'); assert.equal(z.seen.check.length, 0);
});

test('a page put together from helpers is read as a whole, and the Dex fixes the assembled file', async tt => {
  const SKEL = '```html file=index.html\n<!DOCTYPE html>\n<html><head><title>Shop</title><style>\n/* slot:styles */\n</style></head>\n<body>\n<!-- slot:hero -->\n<p id="price">50 baht</p>\n</body></html>\n```', BLOCK = '```dex\n{"cards":[],"contract":"id hero","subagents":[{"task":"Write the styles","slot":"styles"},{"task":"Write the hero","slot":"hero"}]}\n```';
  const x = await setup(tt, b => { const t = all(b); if (t.includes('[OpenDex sub-agent')) return t.includes('marker "slot:styles"') ? '```css\n#hero{color:#222}\n```' : '```html\n<section id="hero">Two cups for 90 baht</section>\n```';
    if (/read the assembled files next to the request/.test(t)) return 'Corrected the price.\n```dex\n{"cards":[],"fixes":[{"file":"index.html","find":"Two cups for 90 baht","replace":"Two cups for 100 baht"}]}\n```'; if (t.includes('Kyber assembled your files')) return 'The page is complete.\n```dex\n{"cards":[]}\n```'; return 'The plan.\n' + SKEL + '\n' + BLOCK; }, { check: (b, n) => n === 1 ? 'FIX\n1. Price: two cups 90 baht -> 100 baht (2 x 50).' : 'OK' });
  const id = await x.mk({ role: 'design', goal: 'Build pages' }, { ...CFG, subagents: 3 }), task = await x.run(id, 'Build the shop page with 2 sub-agents. One cup is 50 baht.'); assert.equal(task.status, 'done', task.report); const [f] = JSON.parse(task.files); assert.match(f.content, /Two cups for 100 baht/); assert.match(f.content, /#hero\{color:#222\}/);
  assert.equal(x.seen.check.length, 2); assert.match(all(x.seen.check[0]), /<file path="index\.html">/); assert.match(all(x.seen.check[1]), /100 baht/); assert.deepEqual(x.said().chk, { app: 'ChatGPT 6.2 Sol', n: 1, left: 0 }); assert.equal(x.stages(task.id).at(-1), 'done');
  assert.equal(Math.round(task.cost * 1e6), Math.round(x.raw.prepare('SELECT SUM(CASE WHEN units>0 THEN units ELSE COALESCE(charge,0) END) s FROM usage').get().s * 1e6));
});

test('a story writer: the chapter is read, the wrong place is changed, and the block for the system stays whole', async tt => {
  const CH = 'Mara counted the 40 lamps on the pier and the 2 on the boat, which made 41 cups of light in her head.\n\n' + TEXT.replace('the total for both days is 41 cups', 'she wrote 41 in the book') + '\n\n```dex\n{"chapter":1,"title":"The pier","summary":"Mara counts lamps."}\n```\n```notes\nMara: keeper of the lamps\n```';
  const x = await setup(tt, () => CH, { check: (b, n) => n === 1 ? 'FIX\n1. Lamps: 41 -> 42.' : 'OK', mend: () => '<<<<<<< FIND\nmade 41 cups of light\n=======\nmade 42 cups of light\n>>>>>>> END' }), id = await x.mk({ name: 'Wren', role: 'writer', goal: 'Write sea stories' }), task = await x.run(id, 'Write the first chapter'); assert.equal(task.status, 'done', task.report);
  assert.match(JSON.parse(task.files)[0].content, /made 42 cups of light/); assert.equal(JSON.parse(task.work).title, 'The pier'); assert.equal(x.said().chk.n, 1); assert.ok(x.stages(task.id).includes('check'));
});
