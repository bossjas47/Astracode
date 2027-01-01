// แพลนวิดีโอและรูป: ลิมิตหักตามต้นทุนจริง คืนเมื่อล้มเหลว ถือคู่กับแพลนแชตได้ ต่ออายุ/เปลี่ยนแพลนไม่ทำลิมิตหาย
// โมเดล ต้นทุน และแพลนในไฟล์นี้สมมุติทั้งหมด (ของจริงอยู่ใน settings ของ production)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addPlan, loadWorker, fakeJudge } from './helpers.mjs';

const DAY = 864e5, API = 'https://api.mainsup.test';
const MODELS = [
  { id: 'breeze', name: 'Breeze 2', by: 'Acme', up: 'up-breeze', res: { '720p': 1 }, min: 4, max: 30, def: 8, refs: 2, audios: 1, like: 'gale', send: { images: 'reference_image_urls' } },
  { id: 'gale', name: 'Gale 5', by: 'Acme', up: 'up-gale', res: { '480p': 2, '720p': 3, '1080p': 8 }, base: '720p', min: 5, max: 10, def: 5 },
  { id: 'sketch', name: 'Sketch 3', by: 'Inkwell', kind: 'image', ups: { '1K': 'sk-1k', '4K': 'sk-4k' }, res: { '1K': 1.5, '4K': 2 }, ar: ['1:1', '16:9'], refs: 1 },
  { id: 'nocost', name: 'No cost', up: 'x', res: {} },
];
const r2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v)); }, get: async k => m.has(k) ? { body: m.get(k) } : null, delete: async k => { for (const x of [k].flat()) m.delete(x); }, list: async ({ prefix = '' } = {}) => ({ objects: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })), truncated: false }) }; };

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
async function setup({ on = '1', plans = true } = {}) {
  const SLIPS = r2(), calls = [], real = globalThis.fetch, S = { mode: 'ok', calls, health: null }; let n = 0;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url); if (!u.includes('mainsup.test')) return real(url, init);
    if (u.includes('/api/gen-preview')) return S.health ? Response.json({ pairs: S.health.filter(p => u.includes('kind=' + p.kind)) }) : new Response('x', { status: 500 });
    calls.push({ u, m: init.method || 'GET', body: init.body instanceof FormData ? Object.fromEntries([...init.body.keys()].map(k => [k, init.body.getAll(k).length > 1 || typeof init.body.get(k) !== 'string' ? init.body.getAll(k).map(f => f.type) : init.body.get(k)])) : init.body ? JSON.parse(init.body) : null });
    if (init.method === 'POST') {
      if (S.mode === 'reject') return Response.json({ error: { message: 'prompt refused by mainsup' } }, { status: 400 });
      if (S.mode === 'busy') return Response.json({ error: { message: 'too many' } }, { status: 429 });
      return Response.json({ id: 'up' + ++n, status: 'queued' });
    }
    if (/\/v1\/(videos|images)\/up\d+$/.test(u)) return Response.json(S.mode === 'fail' ? { status: 'failed', error: { message: 'boom' } } : S.mode === 'wait' ? { status: 'processing' } : { status: 'completed', output: { url: API + '/files/out' } });
    if (u.endsWith('/files/out')) return new Response(new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]), { headers: { 'content-type': 'image/png' } });
    return new Response('nf', { status: 404 });
  };
  const AI = fakeJudge(q => /nsfw|เปลือย|ถอดเสื้อผ้า/.test(JSON.stringify(q.state)) ? { adult: 0.95 } : {}), t = await makeEnv({ K: 'k', SLIPS, VIDEO_KEY: 'vk', AI }); await t.json('/api/version'); const raw = t.DB.raw;
  for (const [k, v] of [['studio_on', on], ['studio_models', JSON.stringify(MODELS)], ['studio_markup', '2'], ['studio_rpm', '100']]) raw.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(k, v);
  const adm = await t.user({ role: 'admin' }); await t.json('/api/studio', { cookie: adm.cookie }); // สร้างตาราง
  if (plans) for (const [name, price, cap, jobs, active] of [['Small', 100, 60, 2, 1], ['Large', 300, 180, 4, 1], ['Closed', 900, 500, 6, 0]]) raw.prepare('INSERT INTO media_plans (name,price,cap,jobs,active,sort,created_at) VALUES (?,?,?,?,?,?,1)').run(name, price, cap, jobs, active, price);
  const id = name => raw.prepare('SELECT id FROM media_plans WHERE name=?').get(name).id;
  const make = (u, body) => t.json('/api/studio', { method: 'POST', cookie: u.cookie, body: { prompt: 'a paper boat on a calm lake', ...body } });
  const buy = (u, name) => t.json(`/api/studio/plans/${id(name)}/buy`, { method: 'POST', cookie: u.cookie });
  const sub = u => raw.prepare('SELECT * FROM media_subs WHERE user_id=?').get(u.id), bal = u => raw.prepare('SELECT balance FROM users WHERE id=?').get(u.id).balance;
  const money = (u, v) => raw.prepare('UPDATE users SET balance=? WHERE id=?').run(v, u.id);
  const get = u => t.json('/api/studio', { cookie: u.cookie }).then(r => r.data);
  return { t, raw, S, SLIPS, adm, id, make, buy, sub, bal, money, get, end: () => { globalThis.fetch = real; } };
}

test('studio: closed until the owner opens it (admins can try), and nobody ever sees our cost or the names we send upstream', async () => {
  const x = await setup({ on: '0' });
  try {
    const u = await x.t.user(); x.money(u, 100);
    assert.equal((await x.t.json('/api/studio', { cookie: u.cookie })).status, 404); assert.equal((await x.make(u, { model: 'breeze' })).status, 404);
    const d = await x.get(x.adm); assert.equal(d.on, false); assert.deepEqual(d.models.map(m => m.id), ['breeze', 'gale', 'sketch'], 'a model without a cost is never offered');
    const s = JSON.stringify(d); assert.doesNotMatch(s, /up-breeze|sk-4k|mainsup|"cap"|"cost"/); assert.equal(d.models[0].res[0].thb, 2);
    assert.deepEqual(d.plans.map(p => p.name), ['Small', 'Large', 'Closed'], 'admins see plans that are not on sale yet');
    const small = d.plans[0]; assert.equal(small.video.find(v => v.id === 'breeze').n, 60); const { planView } = await import('../src/studio.js'); assert.deepEqual(planView({ cap: 60 }, [{ id: 'clip', name: 'Clip', kind: 'video', unit: 'clip', base: '1080p', res: { '1080p': 8 } }, { id: 'sec', name: 'Sec', kind: 'video', unit: 's', base: '720p', res: { '720p': 2 } }]).video.map(v => [v.id, v.n]), [['sec', 30], ['clip', 7]], 'models priced per clip are listed after those priced per second'); assert.equal(small.image.find(v => v.res === '4K').n, 30);
  } finally { x.end(); }
});

test('studio: pay from credit per second or picture; a failed job gives the money back; the price must be the one shown', async () => {
  const x = await setup();
  try {
    const u = await x.t.user(); x.money(u, 50);
    const r = await x.make(u, { model: 'breeze', seconds: 10, aspect: '9:16', price: 20, images: [PNG] }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.price, 20); assert.equal(x.bal(u), 30);
    assert.deepEqual(x.S.calls[0].body, { model: 'up-breeze', prompt: 'a paper boat on a calm lake', duration: '10', aspect_ratio: '9:16', resolution: '720p', reference_images: ['image/png'] });
    const li = (await x.t.json('/api/videos?studio=1', { cookie: u.cookie })).data.items; assert.equal(li[0].status, 'done'); assert.equal(li[0].name, 'Breeze 2'); assert.equal(li[0].charged, 20);
    assert.equal((await x.make(u, { model: 'breeze', seconds: 10, price: 15 })).status, 409, 'price changed since the page was opened'); assert.equal(x.bal(u), 30);
    x.S.mode = 'reject'; const bad = await x.make(u, { model: 'gale', seconds: 5, res: '480p' }); assert.equal(bad.status, 502); assert.doesNotMatch(bad.data.error, /mainsup/i); assert.equal(x.bal(u), 30);
    x.S.mode = 'fail'; assert.equal((await x.make(u, { model: 'sketch', res: '4K', aspect: '16:9' })).status, 200); assert.equal(x.bal(u), 26);
    const im = x.S.calls.filter(c => c.m === 'POST').at(-1); assert.match(im.u, /images\/generations$/); assert.equal(im.body.model, 'sk-4k'); assert.equal(im.body.size, '16:9'); assert.equal(im.body.async, true);
    const f = (await x.t.json('/api/videos?studio=1', { cookie: u.cookie })).data.items[0]; assert.equal(f.status, 'failed'); assert.equal(x.bal(u), 30);
    x.S.mode = 'ok'; x.money(u, 3); const poor = await x.make(u, { model: 'gale', seconds: 5 }); assert.equal(poor.status, 402); assert.equal(x.bal(u), 3); assert.equal(x.raw.prepare("SELECT COUNT(*) n FROM videos WHERE status='new'").get().n, 0, 'nothing left behind');
    assert.equal((await x.make(u, { model: 'sketch', images: ['https://a.test/1.png', 'https://a.test/2.png'] })).status, 400, 'more pictures than the model takes');
  } finally { x.end(); }
});

test('studio: a job waiting in the queue is checked again before it is sent; a checker that does not answer keeps it waiting', async () => {
  const x = await setup();
  try {
    const u = await x.t.user(); x.money(u, 50); x.S.mode = 'busy'; const r = await x.make(u, { model: 'breeze', seconds: 10, images: [PNG] }); assert.equal(r.status, 200, JSON.stringify(r.data)); const sent = () => x.S.calls.filter(c => c.m === 'POST').length, n = sent(), left = x.bal(u);
    const go = async () => { x.raw.prepare('UPDATE videos SET checked_at=0').run(); return (await x.t.json('/api/videos/' + r.data.id, { cookie: u.cookie })).data; };
    x.S.mode = 'ok'; x.t.env.AI = { run: async () => { throw new Error('capacity'); } }; assert.equal((await go()).status, 'queued'); assert.equal(sent(), n); assert.equal(x.bal(u), left);
    x.t.env.AI = fakeJudge(q => q.images ? { adult: 0.9 } : {}); assert.equal((await go()).status, 'failed'); assert.equal(sent(), n); assert.equal(x.bal(u), 50);
  } finally { x.end(); }
});

test('studio: a plan is bought next to the chat plan, its limit pays for the job, a failed job gives the limit back', async () => {
  const x = await setup();
  try {
    const chat = addPlan(x.t.DB, { price: 349, limit_4h: 1e6, limit_week: 1e6 }), u = await x.t.user(); x.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, balance=100 WHERE id=?').run(chat.id, Date.now() + 9 * DAY, u.id);
    assert.equal((await x.buy(u, 'Closed')).status, 404); assert.equal((await x.buy(u, 'Large')).status, 402);
    assert.equal((await x.buy(u, 'Small')).status, 200); assert.equal(x.bal(u), 0); assert.equal(x.raw.prepare('SELECT plan_id FROM users WHERE id=?').get(u.id).plan_id, chat.id, 'the chat plan stays');
    const r = await x.make(u, { model: 'gale', seconds: 10, res: '720p' }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.pct, 50); assert.equal(r.data.left_pct, 50); assert.equal(x.sub(u).used, 30);
    assert.equal((await x.get(u)).plan.left_pct, 50); await x.t.json('/api/videos?studio=1', { cookie: u.cookie });
    x.S.mode = 'fail'; assert.equal((await x.make(u, { model: 'breeze', seconds: 20 })).status, 200); assert.equal(x.sub(u).used, 50);
    await x.t.json('/api/videos?studio=1', { cookie: u.cookie }); assert.equal(x.sub(u).used, 30, 'limit given back');
    x.S.mode = 'ok'; const full = await x.make(u, { model: 'gale', seconds: 5, res: '1080p' }); assert.equal(full.status, 402); assert.equal(full.data.limit, true); assert.equal(x.sub(u).used, 30);
    x.money(u, 90); const c = await x.make(u, { model: 'gale', seconds: 5, res: '1080p', pay: 'credit' }); assert.equal(c.status, 200); assert.equal(x.bal(u), 10, 'the customer may pay this one from credit'); assert.equal(x.sub(u).used, 30);
  } finally { x.end(); }
});

test('studio: pressing many times at once never goes past the plan limit or the number of jobs', async () => {
  const x = await setup();
  try {
    const u = await x.t.user(); x.money(u, 100); await x.buy(u, 'Small'); x.S.mode = 'wait';
    const rs = await Promise.all(Array.from({ length: 6 }, () => x.make(u, { model: 'breeze', seconds: 25 })));
    assert.equal(rs.filter(r => r.status === 200).length, 2); assert.equal(x.sub(u).used, 50); assert.ok(rs.every(r => [200, 402, 429].includes(r.status)));
    x.raw.prepare("UPDATE videos SET status='done'").run(); assert.equal((await Promise.all([1, 2].map(() => x.make(u, { model: 'breeze', seconds: 10 })))).filter(r => r.status === 200).length, 1, 'only 10 left in the limit'); assert.equal(x.sub(u).used, 60);
    const v = await x.t.user(); x.money(v, 1000); const c = await Promise.all(Array.from({ length: 6 }, () => x.make(v, { model: 'breeze', seconds: 10 }))); assert.deepEqual(c.map(r => r.status).sort(), [200, 200, 429, 429, 429, 429], 'two at a time without a plan'); assert.equal(x.bal(v), 960);
  } finally { x.end(); }
});

test('studio: renewing adds 30 days, a used-up limit starts a new round at once, changing plan keeps what is left, a new month starts at zero', async () => {
  const x = await setup();
  try {
    const u = await x.t.user(); x.money(u, 5000); await x.buy(u, 'Small'); const s0 = x.sub(u); x.raw.prepare('UPDATE media_subs SET used=20 WHERE user_id=?').run(u.id);
    await x.buy(u, 'Small'); let s = x.sub(u); assert.equal(s.expires_at, s0.expires_at + 30 * DAY); assert.equal(s.used, 20);
    x.raw.prepare('UPDATE media_subs SET used=59.5 WHERE user_id=?').run(u.id); await x.buy(u, 'Small'); s = x.sub(u); assert.equal(s.used, 0); assert.equal(s.extra, 0.5); assert.ok(Math.abs(s.expires_at - Date.now() - 60 * DAY) < 5000, 'the month paid ahead is kept');
    x.raw.prepare('UPDATE media_subs SET used=10.5 WHERE user_id=?').run(u.id); await x.buy(u, 'Large'); s = x.sub(u); assert.equal(s.cap, 180); assert.equal(s.extra, 110, '50 left of this round + 60 of the month paid ahead'); assert.ok(Math.abs(s.expires_at - Date.now() - 30 * DAY) < 5000);
    // เดือนใหม่ของคนที่จ่ายล่วงหน้า
    x.raw.prepare('UPDATE media_subs SET used=150, starts_at=?, expires_at=? WHERE user_id=?').run(Date.now() - 31 * DAY, Date.now() + 29 * DAY, u.id); const d = await x.get(u); assert.equal(d.plan.left_pct, 100); s = x.sub(u); assert.equal(s.used, 0); assert.equal(s.extra, 0);
    x.raw.prepare('UPDATE media_subs SET expires_at=? WHERE user_id=?').run(Date.now() - 1, u.id); assert.equal((await x.get(u)).plan, null);
  } finally { x.end(); }
});

test('studio: a bank slip for a plan opens it on approval, shows its own name, and a refund closes it', async () => {
  const x = await setup();
  try {
    const u = await x.t.user(), pid = x.id('Small'), pay = () => x.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,created_at) VALUES (?,?,100,?,'pending','media',?) RETURNING id").get(u.id, pid, 'slip/' + Math.random(), Date.now()).id;
    const a = pay(); assert.equal((await x.t.json(`/api/admin/payments/${a}/approve`, { method: 'POST', cookie: x.adm.cookie, body: {} })).status, 200);
    assert.equal(x.sub(u).plan_id, pid); assert.equal(x.bal(u), 0);
    assert.equal((await x.t.json('/api/pay', { cookie: u.cookie })).data[0].plan_name, 'Small'); assert.match((await x.t.json('/api/receipt/' + a, { cookie: u.cookie })).data.item, /แพลนวิดีโอและรูป Small/); assert.match((await x.t.json('/api/admin/payments', { cookie: x.adm.cookie })).data[0].plan_name, /Small/);
    assert.equal((await x.t.json(`/api/admin/payments/${a}/refund`, { method: 'POST', cookie: x.adm.cookie, body: {} })).status, 200); assert.equal((await x.get(u)).plan, null); assert.equal(x.bal(u), 0, 'the slip money had already been spent on the plan');
    const b = pay(); x.raw.prepare('UPDATE media_plans SET active=0 WHERE id=?').run(pid); await x.t.json(`/api/admin/payments/${b}/approve`, { method: 'POST', cookie: x.adm.cookie, body: {} }); assert.equal(x.bal(u), 100, 'plan closed while waiting: the money stays as credit');
    await x.t.json(`/api/admin/payments/${b}/refund`, { method: 'POST', cookie: x.adm.cookie, body: {} }); assert.equal(x.bal(u), 0, 'sent back to the bank: taken out of the credit');
  } finally { x.end(); }
});

test('studio: supplier busy or our per-minute quota used up: the job waits in line and is sent later, never charged twice', async () => {
  const x = await setup();
  try {
    const W = await loadWorker(); assert.ok(W.default); const u = await x.t.user(); x.money(u, 100); x.S.mode = 'busy';
    const r = await x.make(u, { model: 'breeze', seconds: 10 }); assert.equal(r.status, 200); assert.equal(x.bal(u), 80); const row = () => x.raw.prepare('SELECT * FROM videos WHERE id=?').get(r.data.id);
    assert.equal(row().status, 'queued'); assert.equal(row().upstream_id, null); assert.ok([...x.SLIPS.m.keys()].some(k => k.endsWith('.req')));
    x.S.mode = 'ok'; await x.t.json('/api/videos?studio=1', { cookie: u.cookie }); assert.equal(row().status, 'processing'); assert.equal(x.bal(u), 80); assert.ok(![...x.SLIPS.m.keys()].some(k => k.endsWith('.req')), 'the waiting order is removed once sent');
    x.raw.prepare("UPDATE settings SET value='1' WHERE key='studio_rpm'").run(); x.raw.prepare("DELETE FROM rate WHERE key LIKE 'studio-rpm%'").run();
    // Worker ดับระหว่างส่ง: ไม่มีคำสั่งเก็บไว้ คืนเงินหลัง 3 นาที
    x.raw.prepare("INSERT INTO videos (user_id,prompt,aspect,status,charged,cost,src,kind,model,created_at,updated_at) VALUES (?,'lost','16:9','queued',12,6,'credit','video','breeze',?,1)").run(u.id, Date.now() - 5 * 60e3);
    await x.t.json('/api/videos?studio=1', { cookie: u.cookie }); assert.equal(x.bal(u), 92);
  } finally { x.end(); }
});

test('studio: a model that is down says so and names a similar one; sexual prompts are refused before any charge', async () => {
  const x = await setup();
  try {
    const u = await x.t.user(); x.money(u, 100);
    x.S.health = [{ kind: 'video', model: 'up-breeze', status: 'closed' }, { kind: 'video', model: 'up-gale', status: 'degraded' }, { kind: 'image', model: 'sk-1k', status: 'operational' }, { kind: 'image', model: 'sk-4k', status: 'operational' }];
    const { cronStudio } = await import('../src/studio.js'); await cronStudio(x.t.env);
    x.raw.prepare("SELECT value FROM settings WHERE key='studio_health'").get(); await new Promise(r => setTimeout(r, 5));
    const d = await x.get(u); assert.deepEqual(d.models.map(m => m.state), ['down', 'slow', 'ok']);
    const r = await x.make(u, { model: 'breeze' }); assert.equal(r.status, 503); assert.equal(r.data.alt, 'gale'); assert.equal(x.bal(u), 100);
    for (const p of ['nude woman on a beach', 'คลิปโป๊เปลือย']) assert.equal((await x.make(u, { model: 'gale', prompt: p })).status, 400); assert.equal(x.bal(u), 100);
    x.t.env.AI = fakeJudge(); assert.equal((await x.make(u, { model: 'gale', prompt: 'ห้องผนังปูนเปลือย แสงเช้า', seconds: 5 })).status, 200, 'bare concrete is fine');
  } finally { x.end(); }
});

test('studio: once open, the chat tool and the old video address use the same models, price and plan', async () => {
  const x = await setup();
  try {
    const u = await x.t.user(); x.money(u, 100); x.S.mode = 'wait';
    const r = await x.t.json('/api/videos', { method: 'POST', cookie: u.cookie, body: { prompt: 'a paper boat on a lake', aspect: '16:9', duration: 6 } }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(x.bal(u), 88);
    assert.equal(x.S.calls.at(-1).body.model, 'up-breeze');
  } finally { x.end(); }
});

test('back office: plans and models can be set, a plan that would lose money or a model without a cost is refused, staff cannot see supplier names', async () => {
  const x = await setup({ on: '0' }), A = (method, body, who = x.adm) => x.t.json('/api/admin/media', { method, cookie: who.cookie, body });
  try {
    const d = (await A('GET')).data; assert.equal(d.on, false); assert.deepEqual(d.plans.map(p => p.name), ['Small', 'Large', 'Closed']); assert.equal(d.models[0].res[0].sell, 2); assert.match(d.raw, /up-breeze/);
    assert.equal((await A('POST', { name: 'Loss', price: 100, cap: 120, jobs: 2 })).status, 400); assert.equal((await A('POST', { name: 'Small', price: 100, cap: 50, jobs: 2 })).status, 400, 'ชื่อซ้ำ');
    assert.equal((await A('POST', { name: 'Extra', price: 500, cap: 300, jobs: 3, lead: 'gale', active: true })).status, 200);
    const e = x.raw.prepare("SELECT * FROM media_plans WHERE name='Extra'").get(); assert.equal(e.cap, 300); assert.equal(e.lead, 'gale'); assert.equal(e.active, 1);
    assert.equal((await A('POST', { id: e.id, name: 'Extra', price: 600, cap: 300, jobs: 3 })).status, 200); assert.equal(x.raw.prepare('SELECT price,active FROM media_plans WHERE id=?').get(e.id).active, 0);
    assert.equal((await A('PUT', { studio_models: '[{"id":"a","name":"A","up":"u"}]' })).status, 400, 'ไม่มีต้นทุน'); assert.equal((await A('PUT', { studio_models: '{oops' })).status, 400); assert.equal((await A('PUT', { studio_markup: 0.5 })).status, 400);
    assert.equal((await A('PUT', { studio_on: true, studio_markup: '1.7' })).status, 200); assert.equal((await A('GET')).data.on, true);
    const v = await x.t.user({ role: 'viewer' }); x.raw.prepare('UPDATE sessions SET admin_ok=? WHERE user_id=?').run(Date.now() + DAY, v.id); const seen = await A('GET', null, v); assert.equal(seen.status, 200); assert.doesNotMatch(JSON.stringify(seen.data), /up-breeze|sk-1k/); assert.equal((await A('PUT', { studio_on: false }, v)).status, 403);
    assert.doesNotMatch(JSON.stringify((await x.t.json('/api/admin/settings', { cookie: v.cookie })).data), /up-breeze/);
    const pub = await x.t.json('/api/studio/plans'); assert.equal(pub.data.on, true); assert.doesNotMatch(JSON.stringify(pub.data), /up-breeze|"cap"|"cost"/);
  } finally { x.end(); }
});

test('deleting the account removes clips, pictures, prompts and the media plan; the own-data file lists them first', async () => {
  const x = await setup();
  try {
    const u = await x.t.user({ balance: 100 }), other = await x.t.user({ balance: 100 }), ids = [];
    for (const who of [u, other]) for (const kind of ['video', 'image']) { const id = x.raw.prepare("INSERT INTO videos (user_id,prompt,aspect,status,kind,created_at,updated_at) VALUES (?,?,'1:1','done',?,1,1) RETURNING id").get(who.id, 'private words', kind).id; ids.push(id); await x.SLIPS.put(`video/${who.id}/${id}.${kind === 'image' ? 'img' : 'mp4'}`, 'bytes'); }
    x.raw.prepare('INSERT INTO media_subs (user_id,plan_id,cap,extra,used,starts_at,expires_at,created_at) VALUES (?,1,60,0,0,1,?,1)').run(u.id, Date.now() + DAY);
    const file = await (await x.t.call('/api/me/export', { cookie: u.cookie })).json(); assert.deepEqual(file.videos.map(v => [v.id, v.kind, v.prompt]), [[ids[0], 'video', 'private words'], [ids[1], 'image', 'private words']]);
    assert.equal((await x.t.json('/api/me/delete', { method: 'POST', cookie: u.cookie, body: { confirm: u.email } })).status, 200);
    assert.deepEqual(x.raw.prepare('SELECT user_id FROM videos').all().map(r => r.user_id), [other.id, other.id]); assert.equal(x.raw.prepare('SELECT COUNT(*) n FROM media_subs WHERE user_id=?').get(u.id).n, 0);
    assert.equal((await x.SLIPS.list({ prefix: `video/${u.id}/` })).objects.length, 0); assert.equal((await x.SLIPS.list({ prefix: `video/${other.id}/` })).objects.length, 2);
  } finally { x.end(); }
});

test('adult requests stop before anything is charged or sent; ordinary ones pass', async () => {
  const x = await setup();
  try {
    let u; const ask = async prompt => { u = await x.t.user({ balance: 100 }); return x.t.json('/api/studio', { method: 'POST', cookie: u.cookie, body: { model: 'sketch', prompt } }); };
    for (const p of ['ขอภาพ 18+ สวย ๆ', 'ผู้หญิงไม่ใส่เสื้อผ้า', 'ถอดเสื้อผ้าออก', 'nsfw picture please', 'a couple without clothes']) { const r = await ask(p); assert.equal(r.status, 400, p); assert.match(r.data.error, /18\+/); assert.equal(x.bal(u), 100); }
    assert.equal(x.S.calls.length, 0);
    for (const p of ['ตู้เสื้อผ้าไม้สีขาวในห้องนอน', 'แมวส้มเล่นว่าวริมทะเล']) assert.equal((await ask(p)).status, 200, p);
  } finally { x.end(); }
});

test('studio: a model sold under one name for every size gets the field that asks for that size, only at that size', async () => {
  const x = await setup();
  try {
    const dab = { id: 'dab', name: 'Dab', by: 'Inkwell', kind: 'image', up: 'dab-1', res: { '1K': 1, '4K': 1.2 }, ar: ['1:1'], send: { res: { '4K': { quality: '4k' } } } };
    x.raw.prepare("UPDATE settings SET value=? WHERE key='studio_models'").run(JSON.stringify([dab])); const u = await x.t.user(); x.money(u, 50); for (const res of ['1K', '4K']) assert.equal((await x.make(u, { model: 'dab', res, aspect: '1:1' })).status, 200);
    const b = x.S.calls.filter(c => c.m === 'POST').map(c => c.body); assert.deepEqual(b.map(q => [q.model, q.quality]), [['dab-1', undefined], ['dab-1', '4k']]);
  } finally { x.end(); }
});

test('studio: the usual waiting time of a model reaches the page; a model without one says nothing', async () => {
  const { parseModels } = await import('../src/studio.js');
  const [a, b, c] = parseModels(JSON.stringify([{ id: 'a', name: 'A', up: 'a-1', mins: 10.6, res: { '720p': 1 } }, { id: 'b', name: 'B', up: 'b-1', res: { '720p': 1 } }, { id: 'c', name: 'C', up: 'c-1', mins: 'soon', res: { '720p': 1 } }]));
  assert.deepEqual([a.mins, b.mins, c.mins], [11, 0, 0]);
});

test('studio: a field set to null is left out for a model that does not take it; the others still get their size', async () => {
  const { bodyOf, parseModels } = await import('../src/studio.js');
  const [a, b] = parseModels(JSON.stringify([{ id: 'a', name: 'A', up: 'a-1', res: { '720p': 1 }, send: { res: { '720p': { resolution: null } } } }, { id: 'b', name: 'B', up: 'b-1', res: { '720p': 1 } }])), ask = m => bodyOf(m, { prompt: 'kite', aspect: '16:9', seconds: 4, res: '720p' }).body;
  assert.deepEqual(ask(a), { model: 'a-1', prompt: 'kite', duration: 4, aspect_ratio: '16:9' }); assert.equal(ask(b).resolution, '720p');
});

// ── แพลนทีม ──
async function team(x, { seats = 3, cap = 20, price = 50, min = 2, max = 5 } = {}) {
  x.raw.prepare('INSERT INTO media_plans (name,price,cap,jobs,active,sort,created_at,seat_min,seat_max) VALUES (?,?,?,2,1,9,1,?,?)').run('Pair', price, cap, min, max);
  const own = await x.t.user(), P = (u, what, body = {}) => x.t.json('/api/studio/team/' + what, { method: 'POST', cookie: u.cookie, body }), buy = (u, n, more) => x.t.json(`/api/studio/plans/${x.id('Pair')}/buy`, { method: 'POST', cookie: u.cookie, body: { seats: n, ...more } });
  x.money(own, 2000); if (seats) assert.equal((await buy(own, seats)).status, 200);
  return { own, P, buy, code: () => x.sub(own)?.code };
}

test('studio team: price and limit are per seat, everyone uses one pool, a failed job goes back to the owner', async () => {
  const x = await setup();
  try {
    const { own, P, code } = await team(x), a = await x.t.user(), b = await x.t.user(), c = await x.t.user();
    assert.equal(x.bal(own), 1850, '3 seats x 50'); assert.equal(x.sub(own).cap, 60); let d = await x.get(own); assert.deepEqual([d.team.role, d.team.seats, d.team.members.length, d.plan.seats], ['owner', 3, 1, 3]); assert.deepEqual(d.plans.find(p => p.name === 'Pair').seats, [2, 5]); assert.equal(d.plans.find(p => p.name === 'Small').seats, null);
    const look = await P(a, 'join', { code: code().toLowerCase(), look: true }); assert.equal(look.data.name, 'Pair'); assert.equal(look.data.members, 1); assert.doesNotMatch(JSON.stringify(look.data), new RegExp(own.email)); assert.equal((await x.get(a)).plan, null, 'looking does not join');
    assert.equal((await P(a, 'join', { code: code() })).status, 200); assert.equal((await P(a, 'join', { code: code() })).data.already, true); assert.equal((await P(b, 'join', { code: code() })).status, 200);
    const full = await P(c, 'join', { code: code() }); assert.equal(full.status, 409); assert.match(full.data.error, /เต็ม/); assert.equal((await P(c, 'join', { code: 'NOPE' })).status, 404); assert.equal((await P(own, 'join', { code: code() })).status, 409);
    const m = await x.make(a, { model: 'breeze', seconds: 30 }); assert.equal(m.status, 200); assert.equal(m.data.plan, true); assert.equal(m.data.left_pct, 50); assert.equal(x.sub(own).used, 30); assert.equal(x.sub(a), undefined, 'a member has no row of their own');
    d = await x.get(a); assert.equal(d.plan.left_pct, 50); assert.equal(d.team.role, 'mate'); assert.equal(d.team.owner, own.email); assert.equal(d.team.code, undefined, 'only the owner sees the invite code'); assert.equal(d.team.members, undefined);
    d = await x.get(own); assert.deepEqual(d.team.members.map(z => [z.email, z.you, z.pct]), [[own.email, true, 0], [a.email, false, 50], [b.email, false, 0]]); assert.doesNotMatch(JSON.stringify(d.team), /paper boat/, 'the owner never sees what members asked for');
    x.S.mode = 'reject'; assert.equal((await x.make(b, { model: 'breeze', seconds: 10 })).status, 502); assert.equal(x.sub(own).used, 30, 'given back to the pool'); x.S.mode = 'ok';
    assert.equal((await x.make(b, { model: 'breeze', seconds: 30 })).status, 200); const none = await x.make(own, { model: 'breeze', seconds: 4 }); assert.equal(none.status, 402); assert.equal(none.data.limit, true);
  } finally { x.end(); }
});

test('studio team: jobs at a time are counted per person, and many people joining at once never pass the seats', async () => {
  const x = await setup();
  try {
    const { own, P, code } = await team(x, { seats: 4, cap: 500, price: 400 }), many = []; for (let i = 0; i < 6; i++) many.push(await x.t.user());
    const r = await Promise.all(many.map(u => P(u, 'join', { code: code() }))); assert.equal(r.filter(z => z.status === 200).length, 3); assert.equal(x.raw.prepare('SELECT COUNT(*) n FROM media_mates').get().n, 3);
    const a = many[r.findIndex(z => z.status === 200)]; x.S.mode = 'wait';
    for (const u of [own, a]) { assert.equal((await x.make(u, { model: 'breeze' })).status, 200); assert.equal((await x.make(u, { model: 'breeze' })).status, 200); assert.equal((await x.make(u, { model: 'breeze' })).status, 429); }
  } finally { x.end(); }
});

test('studio team: remove, leave, new code, own plan first, another team only after leaving', async () => {
  const x = await setup();
  try {
    const { own, P, code } = await team(x), a = await x.t.user(), b = await x.t.user(), old = code();
    await P(a, 'join', { code: old }); await P(b, 'join', { code: old });
    assert.equal((await P(a, 'remove', { id: b.id })).status, 404, 'a member cannot remove anyone'); assert.equal((await P(a, 'code')).status, 404);
    assert.equal((await P(own, 'remove', { id: b.id })).status, 200); assert.equal((await x.get(b)).plan, null);
    const n = await P(own, 'code'); assert.notEqual(n.data.code, old); assert.equal((await P(b, 'join', { code: old })).status, 404);
    x.money(a, 500); await x.buy(a, 'Small'); let d = await x.get(a); assert.equal(d.plan.name, 'Small'); assert.equal(d.team.later, true); await x.make(a, { model: 'breeze', seconds: 10 }); assert.equal(x.sub(a).used, 10); assert.equal(x.sub(own).used, 0);
    x.raw.prepare('UPDATE media_subs SET expires_at=1 WHERE user_id=?').run(a.id); assert.equal((await x.get(a)).plan.name, 'Pair', 'back on the team when the own plan ends');
    x.money(b, 2000); await x.t.json(`/api/studio/plans/${x.id('Pair')}/buy`, { method: 'POST', cookie: b.cookie, body: { seats: 2 } }); const other = x.sub(b).code; assert.match((await P(a, 'join', { code: other })).data.error, /ทีมอื่น/);
    await P(a, 'leave'); assert.equal((await P(a, 'join', { code: other })).status, 200); assert.equal((await x.get(a)).team.owner, b.email);
    x.raw.prepare('UPDATE media_subs SET expires_at=1 WHERE user_id=?').run(b.id); d = await x.get(a); assert.equal(d.plan, null); assert.equal(d.team.live, false); assert.equal((await P(a, 'join', { code: n.data.code })).status, 200, 'a team without a plan does not hold anyone back');
  } finally { x.end(); }
});

test('studio team: seats are clamped, never fewer than the people in it, and changing them carries what is left', async () => {
  const x = await setup();
  try {
    const { own, P, buy, code } = await team(x), a = await x.t.user(), b = await x.t.user(), old = code(); await P(a, 'join', { code: old }); await P(b, 'join', { code: old });
    const few = await buy(own, 2); assert.equal(few.status, 409); assert.match(few.data.error, /3 คน/); assert.equal(x.bal(own), 1850, 'nothing taken');
    const seen = await buy(own, 4, { shown: 150 }); assert.equal(seen.status, 409); assert.equal(x.bal(own), 1850);
    x.raw.prepare('UPDATE media_subs SET used=10 WHERE user_id=?').run(own.id); assert.equal((await buy(own, 4, { shown: 200 })).status, 200); let s = x.sub(own); assert.deepEqual([s.seats, s.cap, s.extra, s.used, s.code], [4, 80, 50, 0, old]);
    assert.equal((await buy(own, 4)).status, 200); s = x.sub(own); assert.deepEqual([s.seats, s.cap, s.extra], [4, 80, 50], 'same plan and seats: only the days grow'); assert.ok(s.expires_at - Date.now() > 59 * DAY);
    x.raw.prepare('UPDATE media_subs SET expires_at=1 WHERE user_id=?').run(own.id); assert.equal((await buy(own, 99)).data.seats, 5); assert.equal(x.sub(own).code, old, 'the invite link survives a gap between plans'); assert.equal((await x.get(a)).plan.name, 'Pair');
    const solo = await x.t.user(); x.money(solo, 500); const one = await x.t.json(`/api/studio/plans/${x.id('Small')}/buy`, { method: 'POST', cookie: solo.cookie, body: { seats: 9 } }); assert.equal(one.data.seats, 1); assert.equal(x.bal(solo), 400, 'a single plan has one seat whatever is sent'); assert.equal(x.sub(solo).code, null);
  } finally { x.end(); }
});

test('studio team: paying by slip keeps the seats; refund, back office and account deletion know about them', async () => {
  const x = await setup();
  try {
    const { own, P } = await team(x, { seats: 0 }), pid = x.id('Pair'), a = await x.t.user(); x.money(own, 0);
    const fd = new FormData(); for (const [k, v] of [['kind', 'media'], ['media_id', String(pid)], ['seats', '3']]) fd.append(k, v); fd.append('slip', new File([Uint8Array.from(atob(PNG.split(',')[1]), c => c.charCodeAt(0))], 's.png', { type: 'image/png' }));
    const r = await x.t.json('/api/pay', { method: 'POST', cookie: own.cookie, rawBody: fd }); assert.equal(r.status, 200, JSON.stringify(r.data)); const row = x.raw.prepare('SELECT * FROM payments WHERE user_id=?').get(own.id); assert.deepEqual([row.amount, row.seats, row.kind, row.status], [150, 3, 'media', 'pending']);
    assert.equal((await x.t.json(`/api/admin/payments/${row.id}/approve`, { method: 'POST', cookie: x.adm.cookie, body: {} })).status, 200); assert.deepEqual([x.sub(own).seats, x.sub(own).cap, x.bal(own)], [3, 60, 0]);
    assert.match((await x.t.json('/api/receipt/' + row.id, { cookie: own.cookie })).data.item, /Pair \(3 ที่นั่ง/); assert.match((await x.t.json('/api/admin/payments', { cookie: x.adm.cookie })).data.find(p => p.id === row.id).plan_name, /3 ที่นั่ง/); assert.match((await x.t.json('/api/pay', { cookie: own.cookie })).data[0].plan_name, /×3/);
    await P(a, 'join', { code: x.sub(own).code }); const A = (await x.t.json('/api/admin/media', { cookie: x.adm.cookie })).data; assert.deepEqual([A.holders[0].seats, A.holders[0].people], [3, 2]);
    const bad = await x.t.json('/api/admin/media', { method: 'POST', cookie: x.adm.cookie, body: { name: 'Odd', price: 10, cap: 5, jobs: 1, seat_min: 1, seat_max: 4 } }); assert.match(bad.data.error, /ที่นั่ง/); assert.equal((await x.t.json('/api/admin/media', { method: 'POST', cookie: x.adm.cookie, body: { name: 'Crowd', price: 10, cap: 5, jobs: 1, seat_min: 5, seat_max: 15 } })).status, 200); assert.equal(x.raw.prepare("SELECT seat_min||'-'||seat_max s FROM media_plans WHERE name='Crowd'").get().s, '5-15');
    await x.t.json(`/api/admin/payments/${row.id}/refund`, { method: 'POST', cookie: x.adm.cookie, body: {} }); assert.ok(x.sub(own).expires_at <= Date.now()); assert.equal((await x.get(a)).plan, null);
    assert.match(JSON.stringify((await x.t.json('/api/me/export', { cookie: own.cookie })).data.video_plan), /"seats":3/);
    await x.t.json('/api/me/delete', { method: 'POST', cookie: own.cookie, body: { confirm: own.email } }); assert.equal(x.raw.prepare('SELECT COUNT(*) n FROM media_mates').get().n, 0); assert.equal(x.sub(own), undefined);
  } finally { x.end(); }
});

test('studio: a reminder once before the plan ends, the chat tools tell the real models and prices, and the page is in the sitemap only when on sale', async () => {
  const x = await setup();
  try {
    const S = await import('../src/studio.js'), V = await import('../src/video.js'), { own } = await team(x), a = await x.t.user(); x.money(a, 500); await x.buy(a, 'Small');
    assert.equal(await S.remindStudio(x.t.env), 0); x.raw.prepare('UPDATE media_subs SET expires_at=? WHERE user_id=?').run(Date.now() + 2 * DAY, own.id); assert.equal(await S.remindStudio(x.t.env), 1); assert.equal(await S.remindStudio(x.t.env), 0, 'once a round');
    x.raw.prepare('UPDATE media_subs SET expires_at=? WHERE user_id=?').run(Date.now() + 2 * DAY + 5, own.id); assert.equal(await S.remindStudio(x.t.env), 1, 'again for the next round');
    const defs = who => V.mediaDefs(x.t.env, who), D = await defs(a), d = D.video[0].function, P = d.parameters.properties; assert.match(d.description, /breeze: Breeze 2, 4-30 s, 720p ฿2 per second, up to 2 reference pictures/); assert.match(d.description, /gale: Gale 5, 5-10 s, 480p ฿4 720p ฿6 1080p ฿16 per second, no reference/); assert.deepEqual([P.model.enum, P.resolution.enum], [['breeze', 'gale'], ['720p', '480p', '1080p']]);
    assert.match(D.image.text, /sketch: Sketch 3, 1K ฿3 4K ฿4 per picture/); assert.deepEqual(D.image.props.model.enum, ['sketch']); assert.doesNotMatch(JSON.stringify(D), /up-|sk-1k|mainsup|Sketch 3[^"]*per second/); assert.deepEqual(await defs(own), D, 'the same words for everybody: the provider keeps them in its cache');
    const map = async () => (await x.t.call('/sitemap.xml')).text(); assert.match(await map(), /\/studio<\/loc>/); await x.t.env.DB.prepare("UPDATE settings SET value='0' WHERE key='studio_on'").run(); assert.deepEqual(await defs(a), { video: [], image: null }, 'closed: customers get nothing new'); assert.equal((await defs(x.adm)).image.props.model.enum.length, 1, 'an admin can try it in Chat before it opens');
  } finally { x.end(); }
});

// ── ทำในแชต ──
test('studio in chat: ordering from the message box saves the prompt, the reference and the result card in that chat; nobody can write into another chat', async () => {
  const x = await setup();
  try {
    const a = await x.t.user(), b = await x.t.user(); x.money(a, 100); x.money(b, 100); const say = (u, body) => x.make(u, { model: 'breeze', seconds: 4, chat: true, ...body });
    const r = await say(a, { images: [PNG] }); assert.equal(r.status, 200, JSON.stringify(r.data)); const cid = r.data.chat_id, rows = () => x.raw.prepare('SELECT id,role,content FROM messages WHERE chat_id=? ORDER BY id').all(cid); assert.equal(x.raw.prepare('SELECT title FROM chats WHERE id=?').get(cid).title, 'a paper boat on a calm lake');
    const [m, z] = rows(); assert.deepEqual([m.id, m.role, z.id, z.role, z.content], [r.data.said, 'user', r.data.mid, 'assistant', `[[vid:${r.data.id}]]`]); assert.match(m.content, new RegExp(`^🎬 a paper boat on a calm lake\\n\\n!\\[รูปที่แนบ\\]\\(/api/img/${a.id}/[\\w-]+\\.png\\)$`)); assert.equal(x.raw.prepare('SELECT chat_id FROM videos WHERE id=?').get(r.data.id).chat_id, cid);
    assert.equal((await say(a, { chat_id: cid, prompt: 'the same boat at night' })).data.chat_id, cid); assert.equal(rows().length, 4); assert.equal(x.raw.prepare('SELECT COUNT(*) n FROM usage').get().n, 0, 'no chat model, no chat limit');
    const n = x.S.calls.length; assert.equal((await say(b, { chat_id: cid })).status, 404); assert.equal(x.bal(b), 100); assert.equal(x.S.calls.length, n); assert.equal(rows().length, 4);
    x.raw.prepare('UPDATE chats SET deleted_at=1 WHERE id=?').run(cid); assert.equal((await say(a, { chat_id: cid })).status, 404);
    await (await import('../src/video.js')).cronVideos(x.t.env); const left = x.raw.prepare('SELECT COUNT(*) n FROM chats').get().n; x.money(a, 1); assert.equal((await say(a, {})).status, 402); assert.equal(x.raw.prepare('SELECT COUNT(*) n FROM chats').get().n, left, 'a refused order leaves no empty chat'); x.money(a, 100);
    const plain = await x.make(a, { model: 'breeze', seconds: 4, chat_id: cid, price: undefined }); assert.ok(!plain.data.chat_id); const { stripMarkers } = await import('../src/codetools.js'); assert.equal(stripMarkers('[[vid:12]]'), '[clip or picture #12 made here]');
  } finally { x.end(); }
});

test('studio in chat: the AI makes a picture, then a clip from it; an expensive job is quoted first and starts only after the user has seen the price', async () => {
  const x = await setup(), { addModel, fakeModel, readSSE } = await import('./helpers.mjs'); let plan = [], seen = [], tools = null;
  const fm = await fakeModel((req, res, body) => { const done = body.messages.slice(body.messages.findLastIndex(m => m.role === 'user')).filter(m => m.role === 'tool'); if (body.tools) tools = body.tools; seen = done.map(m => m.content); const next = plan[done.length]; if (!next || typeof next === 'string') return fm.sse(res, next || 'เรียบร้อยครับ');
    res.writeHead(200, { 'content-type': 'text/event-stream' }); res.end('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c' + done.length, type: 'function', function: { name: next[0], arguments: JSON.stringify(next[1]) } }] } }] }) + '\n\ndata: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] }) + '\n\ndata: [DONE]\n\n'); });
  try {
    const m = addModel(x.t.DB, { name: 'M', base_url: fm.url }); x.raw.prepare("UPDATE models SET tools='on', vision=1 WHERE id=?").run(m.id); const p = addPlan(x.t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6, price: 349 }), users = [];
    for (let i = 0; i < 2; i++) { const u = await x.t.user(); x.raw.prepare('UPDATE users SET plan_id=?, plan_expires=?, balance=500 WHERE id=?').run(p.id, Date.now() + DAY, u.id); users.push(u); } const [u, other] = users; let cid = null;
    const ask = async (text, steps, extra = {}) => { plan = steps; seen = []; const ev = await readSSE(await x.t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: m.id, chat_id: cid, ...extra } })); cid ||= ev.find(e => e.chat_id)?.chat_id; return ev.filter(e => e.t).map(e => e.t).join(''); }, jobs = () => x.raw.prepare('SELECT * FROM videos ORDER BY id').all(), sent = () => x.S.calls.filter(c => c.m === 'POST');
    const t1 = await ask('วาดเรือกระดาษให้หน่อย', [['generate_image', { prompt: 'a paper boat, studio light', model: 'sketch', resolution: '4K' }], 'กำลังวาดให้ครับ']); const pic = jobs()[0]; assert.match(t1, new RegExp(`\\[\\[vid:${pic.id}\\]\\]`)); assert.deepEqual([pic.kind, pic.res, pic.chat_id, x.bal(u)], ['image', '4K', cid, 496]); assert.match(seen[0], new RegExp(`Picture #${pic.id} is being made .*฿4 from the user's credit`));
    const def = n => tools.find(f => f.function.name === n).function; assert.match(def('generate_image').description, /Sketch 3/); assert.match(def('generate_video').description, /Breeze 2/); assert.ok(def('generate_image').parameters.properties.pictures);
    await ask('ทำเป็นคลิป', [['generate_video', { prompt: 'the boat drifts slowly', model: 'breeze', duration: 4, pictures: [String(pic.id)] }], 'รูปยังไม่เสร็จครับ']); assert.match(seen[0], /^Error: .*ยังทำไม่เสร็จ/); assert.equal(jobs().length, 1);
    const V = await import('../src/video.js'); await V.cronVideos(x.t.env); assert.equal(jobs()[0].status, 'done');
    await ask('ลองใหม่', [['generate_video', { prompt: 'the boat drifts slowly', model: 'breeze', duration: 4, pictures: ['#' + pic.id] }], 'ได้ครับ']); assert.equal(jobs().length, 2); assert.equal(x.bal(u), 488); assert.match(JSON.stringify(sent().at(-1).body), /image\/png/, 'the picture itself goes along');
    // เกิน ฿20: บอกราคาก่อน · ยืนยันเองในคำตอบเดียวกัน หรือยืนยันทั้งที่ไม่เคยบอกราคา ไม่นับ
    const big = { prompt: 'a storm over the sea, wide shot', model: 'gale', resolution: '1080p', duration: 5 }; await ask('ขอคลิปพายุ 1080p', [['generate_video', { ...big, confirmed: true }], ['generate_video', { ...big, confirmed: true }], 'คลิปนี้ ฿80 ทำเลยไหมครับ']); assert.match(seen[0], /^Not started: this one costs ฿80 from the user's credit/); assert.match(seen[1], /^Not started/); assert.deepEqual([jobs().length, x.bal(u)], [2, 488]);
    await ask('ทำเลย', [['generate_video', { ...big, confirmed: true }], 'เริ่มแล้วครับ']); assert.deepEqual([jobs().length, x.bal(u)], [3, 408]);
    // ใช้ได้เฉพาะรูปของตัวเอง · โมเดลผิดชนิดบอกทางที่ถูก · คลิปไม่เกิน 2 ต่อคำตอบ
    const theirs = x.raw.prepare("INSERT INTO videos (user_id,prompt,aspect,status,kind,created_at,updated_at) VALUES (?,'private','1:1','done','image',1,1) RETURNING id").get(other.id).id; await x.SLIPS.put(`video/${other.id}/${theirs}.img`, [1, 2]);
    await ask('ใช้รูปนั้น', [['generate_video', { prompt: 'the boat drifts slowly', pictures: [String(theirs)] }], ['generate_video', { prompt: 'the boat drifts slowly', model: 'sketch' }], ['generate_video', { prompt: 'the boat drifts slowly' }], 'ทำไม่ได้ครับ']); assert.match(seen[0], /ไม่พบรูป/); assert.match(seen[1], /use generate_image/); assert.match(seen[2], /at most 2 videos/); assert.equal(jobs().filter(v => v.user_id === u.id).length, 3);
    // รูปที่แนบในข้อความก่อนหน้า
    await V.cronVideos(x.t.env); await ask('ดูรูปนี้', ['เห็นแล้วครับ'], { images: [PNG] }); const before = sent().length; await ask('เอารูปเมื่อกี้ไปทำคลิป', [['generate_video', { prompt: 'slow push in', model: 'breeze', duration: 4, use_attached_images: true }], 'ได้ครับ']); assert.equal(sent().length, before + 1); assert.match(JSON.stringify(sent().at(-1).body), /image\/png/);
  } finally { fm.close(); x.end(); }
});

test('studio: when our credit at the supplier is nearly gone, jobs and plan sales pause before anything is charged, and open again by themselves', async () => {
  const x = await setup(), put = (k, v) => x.raw.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(k, v), purse = (thb, at = Date.now()) => put('key_wallets', JSON.stringify({ at, w: { 'w:1': { keys: ['K1'], credits: thb * 3 + 30, floor: 30, at } } }));
  try {
    const u = await x.t.user(); x.money(u, 500); const sent = () => x.S.calls.filter(c => c.m === 'POST').length;
    purse(40); const d = await x.get(u); assert.equal(d.paused, true); assert.deepEqual(d.models.map(m => m.state), ['down', 'down', 'down']); assert.doesNotMatch(JSON.stringify(d), /"left"|mainsup/);
    assert.equal((await x.t.json('/api/studio/plans')).data.paused, true);
    for (const r of [await x.make(u, { model: 'breeze' }), await x.make(u, {}), await x.buy(u, 'Small')]) { assert.equal(r.status, 503); assert.match(r.data.error, /พัก/); } assert.equal(x.bal(u), 500); assert.equal(sent(), 0);
    const { cronStudio } = await import('../src/studio.js'); await cronStudio(x.t.env); assert.equal(x.raw.prepare("SELECT COUNT(*) n FROM videos").get().n, 0);
    purse(40, Date.now() - 3600e3); assert.equal((await x.get(u)).paused, false, 'an old reading says nothing about now');
    purse(70); assert.equal((await x.buy(u, 'Large')).status, 200); x.S.mode = 'wait'; // ฿70 ที่ผู้ให้บริการ กัน 50 เหลือ 20
    assert.equal((await x.make(u, { model: 'gale', res: '1080p', seconds: 5 })).status, 503, '40 baht of cost does not fit'); assert.equal(x.sub(u).used, 0);
    assert.equal((await x.make(u, { model: 'breeze', seconds: 15 })).status, 200); const full = await x.make(u, { model: 'breeze', seconds: 10 }); assert.equal(full.status, 503, 'jobs still running count too'); assert.match(full.data.error, /สั้นลง/); assert.equal(x.sub(u).used, 15);
    purse(500); assert.equal((await x.make(u, { model: 'breeze', seconds: 10 })).status, 200, 'topped up: open again without touching anything');
  } finally { x.end(); }
});
