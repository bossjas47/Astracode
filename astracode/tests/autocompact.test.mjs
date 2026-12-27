// /autocompact: ผู้ใช้ตั้งจำนวน context ที่ให้ย่อแชตเอง
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import vm from 'node:vm';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';

async function world(ctxK = 1050) {
  const seen = [], sums = [], fm = await fakeModel((q, res, b) => {
    const sys = JSON.stringify(b.messages[0]), sum = sys.includes('Summarize this conversation'); (sum ? sums : seen).push(b); res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: sum ? '- summary of the start' : 'ok' } }] }) + '\n\n'); const tok = Math.round(JSON.stringify(b.messages).length / 4);
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: tok, completion_tokens: 2 } }) + '\n\n'); res.end('data: [DONE]\n\n');
  });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url }); await t.json('/api/version'); const db = t.DB.raw; db.prepare('UPDATE models SET ctx_k=?').run(ctxK);
  const u = await t.user(), p = addPlan(t.DB, { models: [m.id], limit_4h: 9999, limit_week: 9999, price: 100 }); db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const put = body => t.json('/api/me', { method: 'PUT', cookie: u.cookie, body }), me = async () => (await t.json('/api/me', { cookie: u.cookie })).data;
  const say = async (text, chat_id, more) => { db.exec('DELETE FROM rate'); const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text, chat_id, ...more } })); await Promise.all(t.ctx.pending); return { ev, cid: chat_id || ev.find(e => e.chat_id)?.chat_id, done: ev.find(e => e.done) }; };
  const old = (cid, n, len) => { const q = db.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at) VALUES (?,?,?,?,?)'); for (let i = 0; i < n; i++) q.run(cid, i % 2 ? 'assistant' : 'user', `m${i} ` + 'x'.repeat(len), m.id, i); };
  return { t, db, m, u, put, me, say, old, seen, sums, sum: cid => db.prepare('SELECT summary,summary_upto FROM chats WHERE id=?').get(cid) };
}

test('the number is saved, checked, kept by the on switch and cleared on request', async () => {
  const w = await world(); let me = await w.me(); assert.deepEqual([me.auto_compact, me.compact_at], [true, 0]);
  assert.equal((await w.put({ compact_at: 400e3 })).status, 200); me = await w.me(); assert.deepEqual([me.auto_compact, me.compact_at], [true, 400e3]);
  for (const bad of [10, 49999, 2e6, 'abc', -5]) assert.equal((await w.put({ compact_at: bad })).status, 400, String(bad)); assert.equal((await w.me()).compact_at, 400e3);
  await w.put({ auto_compact: true }); assert.equal((await w.me()).compact_at, 400e3, 'turning the switch on again keeps the number');
  await w.put({ auto_compact: false }); me = await w.me(); assert.deepEqual([me.auto_compact, me.compact_at], [false, 0]);
  await w.put({ compact_at: 200e3 }); assert.equal((await w.me()).auto_compact, true, 'choosing a number turns it on'); await w.put({ compact_at: null }); me = await w.me(); assert.deepEqual([me.auto_compact, me.compact_at], [true, 0]);
});
test('a chosen size keeps the whole chat until it is reached; the standard setting sends at most 60 messages and sums up long before', async () => {
  const w = await world(), a = await w.say('first'); w.old(a.cid, 60, 900); await w.say('next', a.cid); assert.ok(w.seen.at(-1).messages.filter(x => x.role !== 'system').length <= 60); assert.ok(w.sum(a.cid).summary, 'standard: summed up');
  await w.put({ compact_at: 400e3 }); const b = await w.say('first'); w.old(b.cid, 60, 900); const r = await w.say('next', b.cid); assert.ok(w.seen.at(-1).messages.filter(x => x.role !== 'system').length >= 60, 'every message goes along'); assert.equal(w.sum(b.cid).summary, null); assert.ok(!r.done.squeeze);
  assert.equal((await w.t.json(`/api/context?chat_id=${b.cid}&model_id=${w.m.id}`, { cookie: w.u.cookie })).data.compact_at, 400e3);
  await w.say('job', b.cid, { hist_last: 4 }); assert.ok(w.seen.at(-1).messages.filter(x => x.role !== 'system').length <= 5, 'scheduled work keeps its own short history');
});
test('at the chosen size the older part is summed up whole, from its first message, and the page can tell', async () => {
  const w = await world(); await w.put({ compact_at: 100e3 }); const a = await w.say('first'); w.old(a.cid, 60, 7500); const r = await w.say('next', a.cid);
  assert.ok(r.done.squeeze, 'the answer says that the chat is being shortened'); const s = w.sum(a.cid); assert.match(s.summary, /summary of the start/); const body = JSON.stringify(w.sums.at(-1).messages);
  for (const i of [0, 1, 30, 50]) assert.ok(body.includes(`m${i} x`), `message ${i} is in what gets summed up`);
  const list = (await w.t.json('/api/chats/' + a.cid, { cookie: w.u.cookie })).data, marked = list.filter(x => x.sum); assert.equal(marked.length, 1); assert.equal(marked[0].id, s.summary_upto); assert.equal((await w.t.json(`/api/context?chat_id=${a.cid}&model_id=${w.m.id}`, { cookie: w.u.cookie })).data.sum, s.summary_upto);
  const n = w.sums.length; await w.say('after', a.cid); assert.ok(JSON.stringify(w.seen.at(-1).messages).includes('summary of the start')); assert.equal(w.sums.length, n, 'not again right away');
});
test('a model with a small window still shortens before it is full, and files read in one answer are no reason to sum up', async () => {
  const w = await world(64); await w.put({ compact_at: 400e3 }); const a = await w.say('first'); w.old(a.cid, 40, 6000); await w.say('next', a.cid); assert.ok(w.sum(a.cid).summary, '75% of a 64k window');
  const { compact } = await import('../src/ai.js'), v = await world(), c = await v.say('hi'); v.old(c.cid, 14, 200); const u = { id: v.u.id }; assert.equal(await compact(v.t.env, u, c.cid, false, true, 400e3, true), false); assert.equal(await compact(v.t.env, u, c.cid, false, true, 0, true), true);
});
test('off means off', async () => { const w = await world(); await w.put({ compact_at: 50e3 }); await w.put({ auto_compact: false }); const a = await w.say('first'); w.old(a.cid, 60, 6000); const r = await w.say('next', a.cid); assert.equal(w.sum(a.cid).summary, null); assert.ok(!r.done.squeeze); });
test('the command understands sizes the way people type them', () => {
  const win = {}, g = { window: win, document: {}, me: {}, L4: a => a }; vm.runInNewContext(readFileSync(new URL('../public/autocompact.js', import.meta.url), 'utf8'), g); const p = win.ACOMP.parse;
  for (const [s, n] of [['400k', 400e3], ['400', 400e3], ['400 K', 400e3], ['200,000', 200e3], ['0.5m', 500e3], ['1M', 1e6], ['4 แสน', 400e3], ['4แสน', 400e3], ['400k tokens', 400e3], ['250000', 250e3]]) assert.equal(p(s), n, s); for (const s of ['', 'abc', 'k', '4x', '400k please']) assert.ok(Number.isNaN(p(s)), s);
});
test('what one message costs at that size is estimated for the plan', async () => { const w = await world(), r = (await w.t.json(`/api/estimate?model_id=${w.m.id}&at=400000`, { cookie: w.u.cookie })).data; assert.equal(typeof r.pct, 'number'); assert.equal(r.name, 'M'); });
