// ปลุกตัวรันเบื้องหลัง (Durable Object): เคยมีวันที่ Cloudflare ไม่ตอบคำขอเริ่มงานเกือบ 5 นาที งานค้างโดยไม่มีใครรู้
// หลักที่เทสต์นี้เฝ้า: ไม่ตอบ = ลองใหม่ · ลองใหม่แล้วงานเดิมไม่เริ่มสองรอบ · ยังไม่ได้อีก = บอกผู้ใช้หรือทำในคำขอนี้ ไม่ปล่อยให้รอเปล่า
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addModel, addPlan, fakeModel, makeEnv, readSSE } from './helpers.mjs';
import { stopRun, wakeRun } from '../src/core.js';
import { ChatRun } from '../src/jobs.js';
import { launch, runAgent } from '../src/agent.js';

const hang = () => new Promise(() => {}), ok = () => new Response('ok');
const hub = (answer, extra = {}) => { const calls = []; return { calls, WAKE_MS: '30', CHATRUN: { idFromName: n => n, get: n => ({ fetch: async (u, o) => { calls.push({ n, sid: o.headers?.['x-sid'], until: +o.headers?.['x-until'], J: o.body && JSON.parse(o.body) }); return answer(calls.length, u); } }) }, ...extra }; };
const store = () => { const m = new Map(), s = { m, alarms: 0, get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async k => m.delete(k), setAlarm: async () => { s.alarms++; } }; return s; };
const rich = (t, u, models) => { const p = addPlan(t.DB, { models, limit_4h: 1000, limit_week: 1000 }); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id); };

test('a runner that does not answer is asked again with the same id; work any runner can do moves on to another one', async () => {
  let e = hub(n => n < 3 ? hang() : ok()); await wakeRun(e, 'dex:7', { dex_user: 7 }, { spare: true });
  assert.deepEqual(e.calls.map(c => c.n), ['dex:7', 'dex:7:2', 'dex:7:3']); assert.equal(new Set(e.calls.map(c => c.sid)).size, 1); assert.deepEqual(e.calls[2].J, { dex_user: 7 });
  assert.ok(e.calls.every(c => c.until > Date.now() - 1000 && c.until < Date.now() + 1000), 'each request says when it is too late');
  e = hub(n => n === 1 ? hang() : ok()); await wakeRun(e, 'run:7:1', { a: 1 }); assert.deepEqual(e.calls.map(c => c.n), ['run:7:1', 'run:7:1'], 'an answer is read from the runner it started in');
  e = hub(n => n === 1 ? new Response('x', { status: 500 }) : ok()); await wakeRun(e, 'a', {}); assert.equal(e.calls.length, 2);
  e = hub(hang); await assert.rejects(wakeRun(e, 'a', {}, { tries: 2 }), /no answer/); assert.equal(e.calls.length, 2);
});

test('the runner starts a job once however often the request comes, and drops one that arrives after the caller gave up', async () => {
  const s = store(), run = new ChatRun({ storage: s }, {}), start = (sid, late, J) => run.fetch(new Request('https://run/start', { method: 'POST', headers: { 'x-sid': sid, 'x-until': String(Date.now() + late) }, body: JSON.stringify(J) }));
  assert.equal((await start('one', 5000, { dex_user: 1 })).status, 200); assert.equal((await start('one', 5000, { dex_user: 1 })).status, 200); assert.equal(s.alarms, 1);
  assert.equal((await start('two', -1, { dex_user: 2 })).status, 409); assert.equal(s.alarms, 1); assert.equal(s.m.get('job').dex_user, 1, 'the waiting job is not replaced');
  assert.equal((await start('three', 5000, { dex_user: 3 })).status, 200); assert.equal(s.alarms, 2); assert.equal(s.m.get('job').dex_user, 3);
});

test('a runner that wakes up after the caller answered by itself does not answer again; one that somebody is reading does', async () => {
  const no = async () => { throw new Error('no database here'); }, s = store(), run = new ChatRun({ storage: s }, { DB: { prepare: () => ({ bind: () => ({ run: async () => {}, all: no, first: no }) }) } }), start = by => run.fetch(new Request('https://run/start', { method: 'POST', headers: { 'x-sid': String(by), 'x-by': String(Date.now() + by) }, body: '{"hist":[]}' }));
  await start(-1); await run.alarm(); assert.equal(run.ev.length, 0); assert.equal(s.m.has('job'), false); assert.equal(run.done, true);
  await start(-2); const r = await run.fetch(new Request('https://run/stream?from=0')); await run.alarm(); assert.ok(run.ev.at(-1).done, 'the reader gets an end'); await r.body.cancel();
  await start(5000); await run.alarm(); assert.ok(run.ev.at(-1).done, 'in time: it runs');
  const e = hub(ok); await wakeRun(e, 'a', {}); assert.equal(e.calls.length, 1); await stopRun(e, 'agent:5'); assert.deepEqual(e.calls.slice(1).map(c => c.n), ['agent:5', 'agent:5:2', 'agent:5:3'], 'Stop reaches the spare runners too');
});

test('chat: with a silent runner the answer still comes, and the next message is not locked out', async () => {
  const f = await fakeModel((q, res) => f.sse(res, 'สวัสดีครับ')), e = hub(hang), t = await makeEnv({ K: 'k', CHATRUN: e.CHATRUN, WAKE_MS: e.WAKE_MS });
  try {
    const m = addModel(t.DB, { name: 'M', base_url: f.url }), u = await t.user(); rich(t, u, [m.id]);
    for (const text of ['หนึ่ง', 'สอง']) { const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text } })); assert.equal(ev.map(x => x.t || '').join('').trim(), 'สวัสดีครับ'); assert.ok(ev.at(-1).done); }
    assert.equal(e.calls.filter(c => c.J?.text || c.J).length, 4, 'two tries for each message');
  } finally { f.close(); }
});

test('Code agent: a job that cannot be started closes at once with a clear reason; two runners never do the same job', async () => {
  const f = await fakeModel((q, res) => f.sse(res, 'เสร็จแล้ว')), e = hub(hang), t = await makeEnv({ K: 'k' });
  try {
    const m = addModel(t.DB, { name: 'M', base_url: f.url }), u = await t.user(), db = t.DB.raw; rich(t, u, [m.id]);
    const pid = (await t.json('/api/projects', { method: 'POST', cookie: u.cookie, body: { name: 'Site', empty: true } })).data.id; await t.json('/api/agent?project=' + pid, { cookie: u.cookie });
    const add = () => db.prepare("INSERT INTO agent_jobs (user_id,project_id,model_id,prompt,status,created_at) VALUES (?,?,?,'ทำเว็บ','queued',?) RETURNING id").get(u.id, pid, m.id, Date.now()).id, row = id => db.prepare('SELECT * FROM agent_jobs WHERE id=?').get(id);
    const one = add(); await launch({ ...t.env, CHATRUN: e.CHATRUN, WAKE_MS: e.WAKE_MS }, one); assert.equal(e.calls.length, 3); assert.equal(row(one).status, 'failed'); assert.match(row(one).summary, /สั่งใหม่ได้เลย/); assert.ok(row(one).finished_at);
    const two = add(); await Promise.all([runAgent(t.env, two), runAgent(t.env, two)]); assert.equal(row(two).status, 'done', row(two).summary); assert.equal(f.hits.length, 1);
  } finally { f.close(); }
});
