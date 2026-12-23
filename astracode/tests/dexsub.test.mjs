import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel } from './helpers.mjs';
import { parseReply } from '../src/dex.js';
import { subLimit, SUB_PROMPT } from '../src/dexsub.js';

const last = body => JSON.stringify(body.messages?.at(-1)?.content ?? '');

async function setup(tt, answer) {
  const seen = [], fm = await fakeModel((q, res, body) => { seen.push(body); fm.sse(res, answer(body, seen)); }); tt.after(() => fm.close());
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url });
  const plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  const u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const j = (p, o) => t.json(p, { cookie: u.cookie, ...o });
  await j('/api/dex');
  const id = t.DB.raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,created_at) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id").get(u.id, 'Writer', 'Write shop content', 'apps', '', '[]', 20, String(m.id), 1).id;
  return { t, u, m, seen, j, id };
}

test('parseReply reads up to four sub-agent tasks and the limit comes from Studio', () => {
  const p = parseReply('Splitting.\n```dex\n{"subagents":[{"task":"A"},"B",{"task":""},{"task":"C"},{"task":"D"},{"task":"E"}]}\n```');
  assert.deepEqual(p.subagents.map(s => s.task), ['A', 'B', 'C', 'D']);
  const q = parseReply('```dex\n{"contract":"ids: cart","subagents":[{"task":"Hero","slot":" Slot:Hero Art "},{"task":"Cart","file":"cart.js"},{"task":"Bad","file":"../x.js"}]}\n```');
  assert.deepEqual(q.subagents, [{ task: 'Hero', slot: 'hero-art', file: null }, { task: 'Cart', slot: null, file: 'cart.js' }, { task: 'Bad', slot: null, file: null }]);
  assert.equal(q.contract, 'ids: cart');
  assert.deepEqual(parseReply('```dex\n{"cards":[]}\n```').subagents, []);
  assert.equal(subLimit({}), 4); assert.equal(subLimit({ extra_json: '{"subagents":2}' }), 2);
  assert.equal(subLimit({ extra_json: '{"subagents":0}' }), 0); assert.equal(subLimit({ extra_json: '{"subagents":9}' }), 4);
  assert.match(SUB_PROMPT({ name: 'W', goal: 'g' }, 'Write the blurb', { text: 'Shop' }), /Your part: Write the blurb/);
});

test('a Dex spawns parallel sub-agents with its own model, then merges their results into one report', async tt => {
  let inFlight = 0, peak = 0;
  const { t, u, seen, j, id } = await setup(tt, body => {
    const msg = last(body);
    if (msg.includes('[OpenDex sub-agent')) return 'Blurb for ' + (msg.match(/Your part: ([^\\]+?)\\n/)?.[1] || '?');
    if (msg.includes('Results from your sub-agents')) return 'Wrote three blurbs from my helpers.\n```dex\n{"cards":[]}\n```';
    return 'Splitting into parts.\n```dex\n{"subagents":[{"task":"Moby-Dick"},{"task":"The Great Gatsby"},{"task":"Huckleberry Finn"}]}\n```';
  });
  // วัดว่าทำพร้อมกันจริง: นับคำขอที่ค้างอยู่ที่โมเดลปลอม
  const real = globalThis.fetch;
  globalThis.fetch = async (...a) => { inFlight++; peak = Math.max(peak, inFlight); try { return await real(...a); } finally { inFlight--; } };
  tt.after(() => { globalThis.fetch = real; });
  const r = await j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Write blurbs for three classic novels' } });
  assert.ok(r.status < 300, JSON.stringify(r.data));
  await Promise.all(t.ctx.pending);
  const { drain } = await import('../src/dex.js'); await drain(t.env, u.id);
  const subs = seen.filter(b => last(b).includes('[OpenDex sub-agent'));
  assert.equal(subs.length, 3, 'three helpers');
  assert.equal(seen.length, 5, 'first pass, three helpers, one merge');
  assert.ok(peak >= 2, 'helpers ran at the same time');
  const merge = seen.find(b => last(b).includes('Results from your sub-agents'));
  assert.match(last(merge), /Blurb for Moby-Dick/); assert.match(last(merge), /do not ask for sub-agents again/);
  const rows = t.DB.raw.prepare("SELECT * FROM dex_items WHERE kind='sub' ORDER BY id").all();
  assert.equal(rows.length, 3); assert.ok(rows.every(x => x.status === 'done'));
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM chats WHERE user_id=?").get(u.id).n <= 1, true, 'helpers leave no chats behind');
  const task = t.DB.raw.prepare("SELECT * FROM dex_items WHERE kind='task'").get();
  assert.equal(task.status, 'done'); assert.match(task.report, /three blurbs/);
  const note = t.DB.raw.prepare("SELECT * FROM dex_msgs WHERE kind='note' AND body LIKE '%sub-agents%'").get();
  assert.ok(note); assert.equal(JSON.parse(note.data).subagents.length, 3);
});

test('no sub-agents when the Studio limit is zero or the daily budget is spent', async tt => {
  const { t, u, seen, j, id } = await setup(tt, body => last(body).includes('[OpenDex sub-agent') ? 'part' : 'Done alone.\n```dex\n{"subagents":[{"task":"A"},{"task":"B"}]}\n```');
  t.DB.raw.prepare(`UPDATE dexes SET extra_json='{"subagents":0}' WHERE id=?`).run(id);
  await j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Do it' } });
  const { drain } = await import('../src/dex.js'); await Promise.all(t.ctx.pending); await drain(t.env, u.id);
  assert.equal(seen.length, 1); assert.doesNotMatch(last(seen[0]), /workers can do them at the same time|Kyber can run up to/);
  t.DB.raw.prepare(`UPDATE dexes SET extra_json='{}', budget=1 WHERE id=?`).run(id);
  t.DB.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,status,cost,created_at) VALUES (?,?,'log','x','done',0.999,?)").run(id, u.id, Date.now());
  t.DB.raw.prepare("UPDATE usage SET units=0").run();
  await j(`/api/dex/${id}/run`, { method: 'POST', body: { text: 'Again' } });
  await Promise.all(t.ctx.pending); await drain(t.env, u.id);
  assert.equal(seen.filter(b => last(b).includes('[OpenDex sub-agent')).length, 0);
});

// ผู้ช่วยเขียนโค้ด: โค้ดยาวของแต่ละตัวต้องถึงรอบรวมครบ (เดิมตัดที่ 6,000 แล้วเหลือ 2,500 ตัว) ทั้ง Dex ธรรมดาและ Dex ที่ตั้งใน Studio
test('code from each sub-agent reaches the merge in full, also for a Studio-configured Dex', async tt => {
  const part = n => `/* part ${n} start */\n` + Array.from({ length: 1000 }, (_, i) => `.p${n}-${i} { color: #${String(i).padStart(3, '0')}; }`).join('\n') + `\n/* part ${n} end */`;
  const { t, u, seen, j, m } = await setup(tt, body => {
    const msg = last(body);
    if (msg.includes('[OpenDex sub-agent')) { const n = msg.includes('styles A') ? 'A' : msg.includes('styles B') ? 'B' : 'C'; return 'Here it is.\n```css\n' + part(n) + '\n```'; }
    if (msg.includes('Results from your sub-agents')) return 'Assembled the page.\n```dex\n{"cards":[]}\n```';
    return 'Splitting.\n```dex\n{"subagents":[{"task":"styles A"},{"task":"styles B"},{"task":"styles C"}]}\n```';
  });
  const studio = await j('/api/dex/studio', { method: 'POST', body: { config: { name: 'Coder', goal: 'Build pages', model: String(m.id), custom: 'Be exact.', subagents: 4, budget: 40 } } });
  assert.equal(studio.status, 201, JSON.stringify(studio.data));
  assert.ok(part('A').length > 20000);
  const r = await j(`/api/dex/${studio.data.id}/run`, { method: 'POST', body: { text: 'Build the stylesheet in three parts' } });
  assert.ok(r.status < 300, JSON.stringify(r.data));
  await Promise.all(t.ctx.pending);
  const { drain } = await import('../src/dex.js'); await drain(t.env, u.id);
  const merge = seen.map(last).find(x => x.includes('Results from your sub-agents'));
  assert.ok(merge, 'the merge ran');
  for (const n of ['A', 'B', 'C']) assert.ok(merge.includes(`/* part ${n} end */`), 'part ' + n + ' arrives whole');
  assert.match(merge, /Files from your sub-agents/);
  assert.match(merge, /assemble the parts/);
});

test('a task that asks for sub-agents is told to split now; other tasks keep the optional offer', async () => {
  const { PROMPT } = await import('../src/dex.js');
  const d = { name: 'Astra', goal: 'Build sites', role: 'custom', kind: 'apps', watch: '', custom: 'Use sub-agents for full sites.' };
  const asked = PROMPT(d, { text: 'Split the build across four sub-agents and assemble it', subOk: 4 });
  const plain0 = () => PROMPT(d, { text: 'Fix the paused animation rule', subOk: 4 });
  assert.match(asked, /Your instructions ask for sub-agents\. Kyber can run up to 4 workers/);
  assert.match(asked, /this reply is only the plan/); assert.doesNotMatch(asked, /finish with a short plain summary/i); // แบบฟอร์มรายงานเดิมขัดกับคำสั่งให้แตกงาน (โมเดลทำเองทั้งหมด)
  assert.doesNotMatch(asked, /Skip workers for small tasks/);
  assert.match(asked, /They are not a tool call/);
  assert.match(asked, /"subagents":\[\{"task":"part 1/);
  assert.doesNotMatch(plain0(), /this reply is only the plan/);
  const plain = PROMPT(d, { text: 'Fix the paused animation rule', subOk: 4 });
  assert.match(plain, /up to 4 workers can do them/); assert.match(plain, /Otherwise finish with a short plain summary/); assert.match(plain, /write it in full with headings and line breaks/);
  assert.match(plain, /Skip workers for small tasks/);
  assert.doesNotMatch(PROMPT(d, { text: 'Split across sub-agents', subOk: 0 }), /Kyber can run up to|workers can do them/);
});
