import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeEnv, addPlan, addModel } from './helpers.mjs';
import { ensureToolCost, logTool } from '../src/toolcost.js';

async function machine(ctx) {
  const t = await makeEnv(), store = new Map(), exits = [];
  await ensureToolCost(t.env);
  let now = Date.now(), alarm;
  ctx.mock.method(Date, 'now', () => now);
  const container = { running: false, start() { this.running = true; }, destroy() { this.running = false; },
    monitor: () => new Promise((resolve, reject) => exits.push({ resolve, reject })),
    getTcpPort: () => ({ fetch: async () => Response.json({ status: 'running' }) }) };
  const state = { container, storage: { get: async k => store.get(k), put: async (k, v) => store.set(k, structuredClone(v)), delete: async k => store.delete(k), setAlarm: async at => { alarm = at; } } };
  const open = () => new t.worker.AgentBox(state, t.env), box = open();
  t.env.AGENTBOX = { idFromName: n => n, get: () => ({ fetch: (url, init) => box.fetch(new Request(url, init)) }) };
  return { ...t, box, open, container, exits, advance: ms => { now += ms; }, delay: () => alarm - now,
    start: body => box.fetch(new Request('https://box/start', { method: 'POST', body: JSON.stringify(body) })),
    rows: () => t.DB.raw.prepare("SELECT user_id,src,ref,qty,cost FROM tool_usage WHERE kind='container' ORDER BY id").all().map(r => ({ ...r })) };
}

test('terminal survives eviction, checkpoints idle time and closes once at 20 minutes', async ctx => {
  const m = await machine(ctx), u = await m.user({ role: 'admin' });
  const pid = m.DB.raw.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,1,1) RETURNING id').get(u.id, 'P').id;
  const r = await m.json('/api/cloud-term', { method: 'POST', cookie: u.cookie, body: { project_id: pid, cmd: 'ls', uid: 999 } });
  assert.equal(r.status, 200); assert.equal(m.delay(), 300000);
  for (let i = 1; i <= 4; i++) {
    m.advance(300000); await m.open().alarm();
    assert.equal(m.rows().length, i); assert.equal(m.container.running, i < 4);
  }
  await m.open().kill();
  assert.deepEqual(m.rows(), Array(4).fill({ user_id: u.id, src: 'cloud', ref: 'term:' + u.id, qty: 300, cost: 0.216667 }));
});

test('Python reuse keeps elapsed time, crash and late monitor cannot double count a restart', async ctx => {
  const m = await machine(ctx), u = await m.user(), plan = addPlan(m.DB, { price: 100 });
  m.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const run = async () => assert.equal((await m.json('/api/py/run', { method: 'POST', cookie: u.cookie, body: { files: [{ path: 'main.py', content: '' }] } })).status, 200);
  await run(); m.advance(10000); await run(); m.advance(5000);
  m.container.running = false; m.exits[0].reject(new Error('exit')); await new Promise(resolve => setImmediate(resolve));
  assert.equal(m.rows()[0].qty, 15);
  m.advance(20000); await run(); m.advance(3000); await m.box.kill(); await run();
  m.exits[1].resolve(); m.advance(300000); await m.box.alarm();
  assert.deepEqual(m.rows().map(r => [r.user_id, r.src, r.qty]), [15, 3, 300].map(n => [u.id, 'python', n]));
});

test('Cowork polling checkpoints, clips a missing stop and ignores stale controls', async ctx => {
  const m = await machine(ctx);
  await m.start({ id: 8, uid: 7, kind: 'cowork', run: {} });
  m.advance(300000); await m.box.alarm();
  assert.deepEqual(m.rows()[0], { user_id: 7, src: 'cowork', ref: 'cw:8', qty: 300, cost: 0.216667 });
  m.advance(3600000); m.container.running = false;
  const b = m.open(); await Promise.all([b.kill(), b.kill()]);
  await b.fetch(new Request('https://box/stop', { method: 'POST' }));
  assert.equal(m.container.running, false); assert.deepEqual(m.rows().map(r => r.qty), [300, 900]);
});

test('agent job ignores clock rollback and concurrent shutdown', async ctx => {
  const m = await machine(ctx), u = await m.user(); addModel(m.DB, { name: 'Sonnet', base_url: 'https://model.invalid' });
  m.DB.raw.prepare('UPDATE users SET cloud_until=? WHERE id=?').run(Date.now() + 864e5, u.id);
  const pid = m.DB.raw.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,1,1) RETURNING id').get(u.id, 'P').id;
  const r = await m.json('/api/cloud-agent', { method: 'POST', cookie: u.cookie, body: { project_id: pid, prompt: 'go', uid: 999 } });
  assert.equal(r.status, 200);
  m.advance(-10000); await m.box.alarm(); m.advance(70000);
  await Promise.all([m.box.kill(), m.box.kill()]);
  assert.deepEqual(m.rows(), [{ user_id: u.id, src: 'agent', ref: 'job:' + r.data.id, qty: 60, cost: 0.043333 }]);
});

test('admin machine totals group only the last seven days of container costs', async ctx => {
  const m = await machine(ctx), u = await m.user({ role: 'admin' });
  await logTool(m.env, u.id, 'container', { src: 'cloud', qty: 3600 });
  m.advance(7 * 864e5 + 1);
  await logTool(m.env, u.id, 'search', { src: 'agent' });
  for (const src of ['agent', 'python', 'python']) await logTool(m.env, u.id, 'container', { src, qty: 1800 });
  const admin = await m.user({ role: 'admin' });
  const r = await m.json('/api/admin/settings', { cookie: admin.cookie });
  assert.deepEqual(r.data.machines, [{ src: 'agent', hours: 0.5, cost: 1.3 }, { src: 'python', hours: 1, cost: 2.6 }]);
});

test('packages installed later keep the numpy that pandas, matplotlib and scipy of the image were built with', () => {
  const at = f => readFileSync(new URL('../container/' + f, import.meta.url), 'utf8'), d = at('Dockerfile'), light = d.slice(d.indexOf('\nCOPY app/'));
  assert.match(light, /^COPY [^\n]*\bpip-keep\.txt\b/m, 'copied in the part that is rebuilt on every deploy'); assert.match(light, /PIP_CONSTRAINT=\/srv\/pip-keep\.txt/);
  assert.deepEqual(at('pip-keep.txt').split('\n').filter(l => l && !l.startsWith('#')), ['numpy<1.27']);
});
