import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel } from './helpers.mjs';
import { fundAccounts, fundAlert, hostMatch } from '../src/funds.js';

const DAY = 864e5;

test('provider funds: every model on the provider domain counts, no key list needed; days left and the 7-day top-up', async () => {
  const t = await makeEnv(), u = await t.user(), now = Date.now();
  const a = addModel(t.DB, { name: 'A', base_url: 'https://api.maxplus-ai.cc/v1' }), b = addModel(t.DB, { name: 'B', base_url: 'https://api.maxplus-ai.cc/openai' });
  const c = addModel(t.DB, { name: 'C', base_url: 'https://aihub.top/v1' });
  t.DB.raw.prepare("UPDATE models SET key_name='K1' WHERE id=?").run(a.id); t.DB.raw.prepare("UPDATE models SET key_name='K2' WHERE id=?").run(b.id); t.DB.raw.prepare("UPDATE models SET key_name='K1' WHERE id=?").run(c.id);
  const use = (m, cost, at) => t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,0,?,?)').run(u.id, m.id, cost, at);
  // old entry with a stale key list: the domain wins, so the new key K2 is counted too
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('key_funds',?)").run(JSON.stringify({ maxplus: { credits: 150, rate: 3, at: now - 2 * DAY, keys: ['K1'] }, aihub: { credits: 1000, rate: 1, at: now - DAY } }));
  use(a, 20, now - DAY); use(b, 10, now - DAY / 2); use(a, 100, now - 5 * DAY); // before "at": only lowers the 7-day rate check
  use(c, 1, now - 3600e3);
  const acc = await fundAccounts(t.env, now), mp = acc.find(x => x.name === 'maxplus'), ah = acc.find(x => x.name === 'aihub');
  assert.equal(mp.host, 'maxplus-ai.cc'); assert.equal(mp.models, 2); assert.deepEqual(mp.keys.sort(), ['K1', 'K2']);
  assert.equal(mp.left, 150 - 30 * 3, 'cost after the recorded balance, from both keys');
  assert.equal(mp.perDay, Math.max(30 / 3, 130 / 7), 'the higher of the 3- and 7-day rate');
  assert.ok(Math.abs(mp.days - (20 / mp.perDay)) < 1e-9);
  assert.ok(Math.abs(mp.topup - (mp.perDay * 7 - 20)) < 1e-9, 'top-up so the balance lasts 7 days'); assert.ok(Math.abs(mp.topup_credits - mp.topup * 3) < 1e-9);
  assert.equal(ah.left, 999, 'the aihub model is not mixed into maxplus even though it shares a key name');
  assert.ok(hostMatch('api.maxplus-ai.cc', 'maxplus-ai.cc') && !hostMatch('evilmaxplus-ai.cc', 'maxplus-ai.cc'));
  // alert: ~3 days left → Discord message with the 7-day top-up
  const msg = fundAlert(mp); assert.match(msg, /maxplus/); assert.match(msg, /ควรเติม ฿\d/); assert.match(msg, /ให้พอ 7 วัน/);
  assert.equal(fundAlert({ ...mp, days: 5, left: 100, low: null }), null, 'no alert while more than 3 days are left');
  assert.ok(fundAlert({ ...mp, days: 2.9 }));
});

test('provider funds: hourly job sends the Discord alert once a day; admin can add an account by domain', async () => {
  const t = await makeEnv(), adm = await t.user({ role: 'admin' }), u = await t.user(), now = Date.now();
  const m = addModel(t.DB, { name: 'X', base_url: 'https://codelypixverse.com/v1' });
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,0,30,?)').run(u.id, m.id, now - DAY);
  const r = await t.json('/api/admin/key-funds', { method: 'PUT', cookie: adm.cookie, body: { key: 'codely', host: 'https://codelypixverse.com/', credits: 25, rate: 1 } });
  assert.equal(r.status, 200);
  const kf = JSON.parse(t.DB.raw.prepare("SELECT value FROM settings WHERE key='key_funds'").get().value);
  assert.equal(kf.codely.host, 'codelypixverse.com'); assert.equal(kf.codely.keys, undefined);
  const live = (await t.json('/api/admin/live', { cookie: adm.cookie })).data;
  assert.ok(live.hosts.some(h => h.host === 'codelypixverse.com' && h.name === 'codely'));
  assert.equal(live.accounts.find(a => a.name === 'codely').models, 1);
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('alert_discord','https://discord.test/hook')").run();
  const real = globalThis.fetch, sent = [];
  globalThis.fetch = async (url, o) => { if (String(url).includes('discord.test')) { sent.push(JSON.parse(o.body).content); return new Response('{}'); } return real(url, o); };
  try {
    t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,0,0,0,0,10,?)').run(u.id, m.id, Date.now() + 5);
    const { cron } = await import('../src/jobs.js');
    await cron(t.env).catch(() => {}); await cron(t.env).catch(() => {});
    const hits = sent.filter(s => s.includes('🪫 codely'));
    assert.equal(hits.length, 1, 'once a day'); assert.match(hits[0], /ควรเติม ฿/);
  } finally { globalThis.fetch = real; }
  assert.equal((await t.json('/api/admin/key-funds', { method: 'PUT', cookie: adm.cookie, body: { key: 'x', host: 'bad host!', credits: 1 } })).status, 400);
});
