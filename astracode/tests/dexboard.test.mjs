// กระดานงานของ OpenDex: /api/dex/board ให้จอเล็กของงานที่กำลังทำเท่านั้น คนอื่นไม่เห็น และรูปกับชื่อผู้ตรวจของงานที่เสร็จมาเมื่อขอ
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan } from './helpers.mjs';

async function setup() {
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Astra', base_url: 'http://127.0.0.1:9' }), plan = addPlan(t.DB, { name: 'Plus', price: 100, models: [m.id], limit_4h: 500, limit_week: 5000 });
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run();
  const user = async () => { const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 30 * 864e5, u.id); await t.json('/api/dex', { cookie: u.cookie }); return u; };
  const u = await user(), id = t.DB.raw.prepare("INSERT INTO dexes (user_id,name,goal,kind,watch,alone,budget,model,created_at) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id").get(u.id, 'Coder', 'Build pages', 'apps', '', '[]', 20, String(m.id), 1).id;
  const board = async (who = u, q = '') => (await t.json('/api/dex/board' + q, { cookie: who.cookie })).data;
  await board(); // ตารางของ War Room สร้างตอนเรียกครั้งแรก
  const task = (status, o = {}) => t.DB.raw.prepare("INSERT INTO dex_items (dex_id,user_id,kind,sev,title,body,status,created_at,started_at,done_at) VALUES (?,?,'task','info',?,'',?,?,?,?) RETURNING id").get(id, u.id, o.title || 'Job', status, Date.now() - 9e4, o.start || Date.now() - 6e4, o.done || null).id;
  const lane = (tid, idx, o = {}) => t.DB.raw.prepare('INSERT INTO dex_lanes (task_id,idx,user_id,dex_id,task,status,chars,tail,text,started_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(tid, idx, u.id, id, o.task || null, o.status || 'working', o.chars || 0, o.tail || '', o.text ? JSON.stringify(o.text) : null, 1, o.at || 1);
  return { t, u, id, user, board, task, lane };
}

test('a working task has its stage, last step, last picture and the end of the text; other states are not asked for', async () => {
  const { t, u, id, board, task, lane } = await setup(), a = task('working'); task('queued'); const c = task('done', { done: Date.now() });
  lane(a, -1, { status: 'check', chars: 900, tail: 'x'.repeat(500) + 'the end\n```dex\n{"cards":[]}' });
  lane(a, -2, { text: [{ id: 1, k: 'see', q: 'Home', st: 'ok', p: [['phone', '/api/img/one.png'], ['pc', '/api/img/two.png']] }, { id: 2, k: 'chk', app: 'Other model', st: 'run', r: 'secret long result' }] });
  lane(c, -2, { text: [{ id: 1, k: 'see', st: 'ok', p: [['phone', '/api/img/three.png']] }, { id: 2, k: 'chk', app: 'Other model', st: 'ok' }] });
  t.DB.raw.prepare("INSERT INTO dex_runs (user_id,dex_id,thread,place,task,task_id,status,progress,created_at,started_at) VALUES (?,?,?,'desktop','run tests',?,'running','npm test',1,2)").run(u.id, id, id, a);
  const b = await board(), l = b.live[a];
  assert.deepEqual(Object.keys(b.live), [String(a)]); assert.equal(l.stage, 'check'); assert.deepEqual(l.pic, { v: 'phone', u: '/api/img/one.png' }); assert.equal(l.fresh, false, 'the picture belongs to an earlier step');
  assert.match(l.tail, /the end$/); assert.ok(l.tail.length <= 420); assert.equal(l.step.app, 'Other model'); assert.equal(l.step.r, undefined, 'the long result stays on the server'); assert.equal(l.step.more, 1);
  assert.deepEqual([b.runs.length, b.runs[0].progress, b.runs[0].task_id], [1, 'npm test', a]); assert.equal(b.done, undefined);
  assert.deepEqual((await board(u, '?done=1')).done, { [c]: { pic: { v: 'phone', u: '/api/img/three.png' }, chk: 'Other model' } });
});

test('with helpers at work the screen follows the one that moved last, and says how many are done', async () => {
  const { board, task, lane } = await setup(), a = task('working');
  lane(a, -1, { status: 'split', tail: 'plan' }); lane(a, -2, { text: [{ id: 1, k: 'think', st: 'ok' }] });
  lane(a, 0, { status: 'done', tail: 'first', at: 90 }); lane(a, 1, { tail: 'second', at: 50 }); lane(a, 2, { tail: '```html\n<h1>Third</h1>', at: 70 });
  lane(a, -5, { text: [{ id: 1, k: 'search', q: 'prices', st: 'run' }] });
  const l = (await board()).live[a]; assert.deepEqual(l.help, [1, 3]); assert.equal(l.tail, '<h1>Third</h1>'); assert.equal(l.code, true); assert.equal(l.step.q, 'prices'); assert.equal(l.pic, null);
});

test('the board is private, and a broken step list or a picture from another place does no harm', async () => {
  const { t, board, user, task, lane } = await setup(), a = task('working'); lane(a, -1, { status: 'think' }); lane(a, -2, { text: [{ id: 1, k: 'see', st: 'ok', p: [['phone', 'https://evil.example/x.png']] }] });
  assert.equal((await board()).live[a].pic, null); t.DB.raw.prepare('UPDATE dex_lanes SET text=? WHERE idx=-2').run('[{"k":'); assert.equal((await board()).live[a].step, null);
  const o = await board(await user(), '?done=1'); assert.deepEqual([o.live, o.runs, o.done], [{}, [], {}]);
});
