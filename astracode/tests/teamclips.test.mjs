// คลิปที่แถมให้ทีมที่ซื้อแพลน Business ครั้งแรก (src/teamclips.js): ใครได้ ได้กี่คลิป ใช้กับงานแบบไหน คืนเมื่อล้มเหลว และคืนเงินแล้วใช้ต่อไม่ได้
// โมเดลและราคาในไฟล์นี้สมมุติทั้งหมด
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, fakeJudge } from './helpers.mjs';

const DAY = 864e5, API = 'https://api.mainsup.test';
const MODELS = [
  { id: 'breeze', name: 'Breeze 2', up: 'up-breeze', res: { '720p': 1 }, min: 4, max: 30, def: 5 },
  { id: 'gale', name: 'Gale 5', up: 'up-gale', res: { '480p': 2, '720p': 3 }, base: '720p', min: 5, max: 10, def: 5 },
];
const RULES = { on: 1, of: 20, each: 3, pro: 6, pro_from: 500, model: 'breeze', res: '720p', secs: 5, days: 30 };
async function world(rules = {}) {
  const m = new Map(), SLIPS = { put: async (k, v) => { m.set(k, v); }, get: async k => m.has(k) ? { body: m.get(k) } : null, delete: async k => { m.delete(k); }, list: async () => ({ objects: [], truncated: false }) }, real = globalThis.fetch, S = { mode: 'ok', sent: 0 }; let n = 0;
  globalThis.fetch = async (url, init = {}) => { const u = String(url); if (!u.includes('mainsup.test')) return real(url, init); if (init.method === 'POST') { S.sent++; return S.mode === 'reject' ? Response.json({ error: { message: 'no' } }, { status: 400 }) : Response.json({ id: 'up' + S.sent, status: 'queued' }); } return Response.json(S.mode === 'fail' ? { status: 'failed', error: { message: 'boom' } } : { status: 'processing' }); };
  const t = await makeEnv({ K: 'k', SLIPS, VIDEO_KEY: 'vk', AI: fakeJudge(() => ({})) }); await t.json('/api/version');
  const run = (q, ...a) => t.DB.raw.prepare(q).run(...a), one = (q, ...a) => { const r = t.DB.raw.prepare(q).get(...a); return r && { ...r }; }, set = (k, v) => run('INSERT OR REPLACE INTO settings VALUES (?,?)', k, v);
  for (const [k, v] of [['studio_on', '1'], ['studio_models', JSON.stringify(MODELS)], ['studio_markup', '2'], ['studio_rpm', '100'], ['team_clips', JSON.stringify({ ...RULES, ...rules })]]) set(k, v);
  const mk = (name, seats, price, active = 1) => { const p = addPlan(t.DB, { name, seats, shared_pool: seats > 1 ? 1 : 0, price, limit_week: price / 2, limit_4h: price / 2, sort: price }); run('UPDATE plans SET price_year=?, active=? WHERE id=?', price * 10, active, p.id); return p; };
  const plus = mk('Plus', 1, 349), b3 = mk('Business 3', 3, 1047), b15 = mk('Business 15', 15, 4990), pro3 = mk('Business Pro 3', 3, 2247), old = mk('Team 5', 5, 1290, 0), admin = await t.user({ role: 'admin' });
  const buy = (u, p, o = {}) => { const fd = new FormData(); for (const [k, v] of Object.entries({ kind: 'plan', plan_id: p.id, period: 'month', shown: p.price, wallet: '1', ...o })) if (v != null) fd.append(k, v); return t.json('/api/pay', { method: 'POST', cookie: u.cookie, rawBody: fd }); };
  const clips = u => one('SELECT total,used,expires_at FROM team_clips WHERE user_id=?', u.id), rich = () => t.user({ balance: 90000 }), get = u => t.json('/api/studio', { cookie: u.cookie }).then(r => r.data);
  const make = (u, b = {}) => t.json('/api/studio', { method: 'POST', cookie: u.cookie, body: { prompt: 'a paper boat on a calm lake', model: 'breeze', seconds: 5, res: '720p', ...b } });
  const join = (u, own) => run("INSERT INTO team_members (team_id,user_id,role,joined_at) SELECT id,?,'member',1 FROM teams WHERE owner_id=?", u.id, own.id), idle = () => run("UPDATE videos SET status='done' WHERE status IN ('queued','processing')");
  return { t, S, run, one, set, plus, b3, b15, pro3, old, admin, buy, clips, rich, get, make, join, idle, bal: u => one('SELECT balance FROM users WHERE id=?', u.id).balance, plans: async () => { const now = Date.now, skip = 31e3 * ++n; Date.now = () => now() + skip; try { return (await t.json('/api/plans')).data; } finally { Date.now = now; } }, // หน้าแพลนเก็บคำตอบไว้ 30 วินาที
    end: () => { globalThis.fetch = real; } };
}
const inWorld = (rules, f) => async () => { const w = await world(rules); try { await f(w); } finally { w.end(); } };

test('the plans page says how many clips each Business plan gets, and stops when it is off, used up, or the model is gone', inWorld({}, async w => {
  const by = Object.fromEntries((await w.plans()).map(p => [p.name, p.clips]));
  assert.deepEqual(by['Business 3'], { n: 9, each: 3, model: 'Breeze 2', res: '720p', secs: 5, days: 30, of: 20 }); assert.equal(by['Business 15'].n, 45); assert.equal(by['Business Pro 3'].n, 18); assert.equal(by.Plus, undefined);
  assert.doesNotMatch(JSON.stringify(by), /up-breeze|mainsup/);
  for (const i of Array.from({ length: 14 }, (_, i) => i + 9000)) w.run('INSERT INTO team_clips (user_id,team_id,payment_id,total,used,created_at,expires_at) VALUES (?,1,1,9,0,1,2)', i);
  assert.equal((await w.plans()).find(p => p.name === 'Business 3').clips.left, 6);
  const none = async why => assert.ok((await w.plans()).every(p => !p.clips), why);
  w.set('team_clips', JSON.stringify({ ...RULES, of: 14 })); await none('every place is taken');
  w.set('team_clips', JSON.stringify({ ...RULES, on: 0 })); await none('switched off');
  w.set('team_clips', JSON.stringify(RULES)); w.set('studio_models', JSON.stringify(MODELS.slice(1))); await none('the model is gone'); w.set('studio_models', JSON.stringify(MODELS)); w.set('studio_on', '0'); await none('the studio is closed');
}));

test('the first Business purchase gets the clips once: by the month or by the year, never for another plan, a renewal or a second purchase after a refund', inWorld({}, async w => {
  const a = await w.rich(), y = await w.rich(), p = await w.rich(); assert.equal((await w.t.json('/api/team/plans', { cookie: a.cookie })).data.clips, true);
  assert.equal((await w.buy(p, w.plus)).status, 200); assert.equal(w.clips(p), undefined, 'a personal plan gets none');
  const at = Date.now(); assert.equal((await w.buy(a, w.b3)).status, 200); let c = w.clips(a); assert.deepEqual([c.total, c.used], [9, 0]); assert.ok(Math.abs(c.expires_at - at - 30 * DAY) < 60e3);
  assert.equal((await w.t.json('/api/team/plans', { cookie: a.cookie })).data.clips, false);
  await w.buy(a, w.b3); await w.buy(a, w.pro3); assert.equal(w.clips(a).total, 9, 'renewing or moving up gives no more');
  await w.buy(y, w.pro3, { period: 'year' }); assert.equal(w.clips(y).total, 18);
  const pay = w.one('SELECT id FROM payments WHERE user_id=?', y.id).id; assert.equal((await w.make(y)).status, 200); w.idle(); assert.equal((await w.t.json(`/api/admin/payments/${pay}/refund`, { method: 'POST', cookie: w.admin.cookie, body: {} })).status, 200);
  c = w.clips(y); assert.deepEqual([c.total, c.used], [1, 1]); assert.equal((await w.get(y)).clips, null); await w.buy(y, w.pro3); assert.equal(w.clips(y).total, 1, 'buying again after a refund gives nothing'); assert.equal((await w.get(y)).clips, null);
  w.set('team_clips', JSON.stringify({ ...RULES, on: 0 })); const z = await w.rich(); await w.buy(z, w.b3); assert.equal(w.clips(z), undefined);
}));

test('only the first teams get them; a payment page that was open when the last place went, and a slip sent before that, still get what the page promised', inWorld({ of: 1 }, async w => {
  const late = await w.t.user(); w.run("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,created_at) VALUES (?,?,1047,'s1','pending','plan','month',?)", late.id, w.b3.id, Date.now() - 20 * 60e3);
  const [a, b, c] = [await w.rich(), await w.rich(), await w.rich()]; await Promise.all([w.buy(a, w.b3), w.buy(b, w.b3)]); assert.equal([a, b].filter(u => w.clips(u)).length, 2, 'both had the page open');
  w.run('UPDATE team_clips SET created_at=created_at-660000'); assert.equal((await w.buy(c, w.b3)).status, 200); assert.equal(w.clips(c), undefined, 'the places were gone before');
  const id = w.one("SELECT id FROM payments WHERE slip_key='s1'").id; assert.equal((await w.t.json(`/api/admin/payments/${id}/approve`, { method: 'POST', cookie: w.admin.cookie, body: {} })).status, 200); assert.equal(w.clips(late).total, 9);
}));

test('a team on the old plan that pays only for the days left to move to Business gets them too', inWorld({}, async w => {
  const u = await w.rich(); w.run("INSERT INTO teams (name,owner_id,plan_id,expires,invite_code,max_seats,shared_pool,created_at) VALUES ('t',?,?,?,'AAAA',5,1,1)", u.id, w.old.id, Date.now() + 15 * DAY); w.run("INSERT INTO team_members (team_id,user_id,role,joined_at) SELECT id,owner_id,'owner',1 FROM teams");
  const g = (await w.t.json('/api/team/plans', { cookie: u.cookie })).data.grow.find(x => x.id === w.b15.id); assert.equal((await w.t.json('/api/team/grow', { method: 'POST', cookie: u.cookie, body: { plan_id: g.id, price: g.now } })).status, 200);
  assert.equal(w.clips(u).total, 45);
}));

test('the whole team shares the clips: they go before credit, only for the right model, size and length, and come back when a job fails', inWorld({}, async w => {
  const a = await w.rich(), m = await w.t.user({ balance: 100 }), out = await w.t.user({ balance: 100 }); await w.buy(a, w.b3); w.join(m, a); const was = w.bal(a);
  let d = await w.get(m); assert.deepEqual((({ until, ...x }) => x)(d.clips), { left: 9, total: 9, model: 'breeze', name: 'Breeze 2', res: '720p', secs: 5 }); assert.equal((await w.get(out)).clips, null);
  let r = await w.make(m, { pay: 'gift' }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.deepEqual([r.data.clips_left, r.data.price, r.data.plan], [8, 0, false]); assert.equal(w.bal(m), 100);
  r = await w.make(a); assert.equal(r.data.clips_left, 7, 'used without being asked for'); assert.equal(w.bal(a), was); w.idle();
  assert.equal((await w.make(m, { seconds: 8 })).data.price, 16, 'longer than the gift covers: credit'); assert.equal((await w.make(m, { model: 'gale' })).data.price, 30); w.idle(); assert.equal((await w.make(m, { pay: 'credit', price: 10 })).data.price, 10); assert.equal(w.bal(m), 44); assert.equal(w.clips(a).used, 2); w.idle();
  w.S.mode = 'reject'; r = await w.make(m); assert.equal(r.status, 502); assert.match(r.data.error, /คืนคลิปแถมแล้ว/); assert.equal(w.clips(a).used, 2); w.S.mode = 'ok';
  const v = (await w.make(m)).data.id; assert.equal(w.clips(a).used, 3); w.S.mode = 'fail'; w.run('UPDATE videos SET checked_at=1 WHERE id=?', v); const f = (await w.t.json('/api/videos/' + v, { cookie: m.cookie })).data; assert.deepEqual([f.status, f.src], ['failed', 'gift']); assert.equal(w.clips(a).used, 2); assert.equal(w.bal(m), 44); w.S.mode = 'ok';
  assert.equal((await w.make(out, { pay: 'gift' })).status, 402); assert.equal(w.bal(out), 100);
}));

test('the last clip is used once, nobody is charged credit instead, and an ended gift or team plan stops it', inWorld({}, async w => {
  const a = await w.rich(), m = await w.t.user({ balance: 100 }); await w.buy(a, w.b3); w.join(m, a); w.run('UPDATE team_clips SET used=8'); const sent = w.S.sent, was = w.bal(a);
  const r = await Promise.all([w.make(a, { pay: 'gift' }), w.make(m, { pay: 'gift' })]); assert.deepEqual(r.map(x => x.status).sort(), [200, 402]); assert.match(r.find(x => x.status === 402).data.error, /คลิปแถมของทีมหมดแล้ว/); assert.equal(w.S.sent - sent, 1); assert.equal(w.clips(a).used, 9); assert.equal(w.bal(a) + w.bal(m), was + 100);
  assert.equal(w.one("SELECT COUNT(*) n FROM videos WHERE status='new'").n, 0); w.idle(); w.run('UPDATE team_clips SET used=0'); assert.equal((await w.get(m)).clips.left, 9);
  w.run('UPDATE teams SET expires=1'); assert.equal((await w.get(m)).clips, null); w.run('UPDATE teams SET expires=?', Date.now() + DAY); w.run('UPDATE team_clips SET expires_at=1'); assert.equal((await w.get(m)).clips, null); assert.equal((await w.make(m, { pay: 'gift' })).status, 402);
}));

test('the bell tells everybody in the team, the account page shows what is left, the back office can stop the gift, and deleting the account removes it', inWorld({}, async w => {
  const a = await w.rich(), m = await w.t.user(); await w.buy(a, w.b3); w.join(m, a); const bell = async () => (await w.t.json('/api/notifications', { cookie: m.cookie })).data.find(x => x.href === '/studio');
  assert.match((await bell()).text, /ได้คลิป AI ฟรี 9 คลิป/); w.run('UPDATE team_clips SET used=4, expires_at=?', Date.now() + 3 * DAY); assert.match((await bell()).text, /เหลือ 5 คลิป/); assert.match((await bell()).en, /5 free clips left/);
  assert.deepEqual((({ left, total }) => [left, total])((await w.t.json('/api/team', { cookie: m.cookie })).data.clips), [5, 9]);
  const adm = async on => w.t.json('/api/admin/media', { method: 'PUT', cookie: w.admin.cookie, body: { clips_on: on } }); let d = (await w.t.json('/api/admin/media', { cookie: w.admin.cookie })).data.clips; assert.deepEqual([d.on, d.teams, d.clips, d.used, d.model], [true, 1, 9, 4, 'Breeze 2']);
  assert.equal((await adm(false)).status, 200); assert.ok((await w.plans()).every(p => !p.clips)); assert.equal((await w.get(m)).clips.left, 5, 'clips already given stay'); assert.equal((await adm(true)).status, 200); assert.equal((await w.plans()).find(p => p.name === 'Business 3').clips.n, 9);
  w.set('team_clips', JSON.stringify({ ...RULES, on: 0, model: 'nothing' })); assert.equal((await adm(true)).status, 400);
  assert.match(JSON.stringify((await w.t.json('/api/me/export', { cookie: a.cookie })).data.team_clips), /"total":9/);
  assert.equal((await w.t.json('/api/me/delete', { method: 'POST', cookie: a.cookie, body: { confirm: a.email } })).status, 200); assert.equal(w.clips(a), undefined);
}));

test('chat: the AI uses a free clip when it fits, is told about the free clips once before it spends credit, and then does what the user asked', inWorld({}, async w => {
  const { videoTool } = await import('../src/video.js'), a = await w.rich(); await w.buy(a, w.b3); const u = { ...w.one('SELECT * FROM users WHERE id=?', a.id) }, was = w.bal(a), call = (b, turn) => videoTool(w.t.env, u, null, { prompt: 'a paper boat on a calm lake', ...b }, { turn });
  let r = await call({ duration: 5 }, {}); assert.ok(r.ok, r.result); assert.match(r.result, /free clips/); assert.ok(r.emit); assert.equal(w.clips(a).used, 1); assert.equal(w.bal(a), was); w.idle();
  const turn = {}; r = await call({ duration: 8 }, turn); assert.match(r.result, /Not started[\s\S]*8 free clips[\s\S]*Breeze 2[\s\S]*up to 5 s/); assert.ok(!r.emit); assert.equal(w.bal(a), was);
  r = await call({ duration: 8 }, turn); assert.ok(r.emit, r.result); assert.equal(w.bal(a), was - 16); assert.equal(w.clips(a).used, 1);
}));
