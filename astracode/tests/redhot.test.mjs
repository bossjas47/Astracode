import { webcrypto } from 'node:crypto';
globalThis.crypto ??= webcrypto;
import test from 'node:test';
import assert from 'node:assert/strict';
import { rhEligible, wantsAdultMedia, minorHit, rhQuote, parseRedHot, RH_DEFAULT, RH_TIERS, adultTool, CONSENT_MARK } from '../src/redhot.js';

test('redhot: only Uncen models that are not GPT', () => {
  assert.equal(rhEligible({ name: 'DeepSeek Uncen Pro', api_model: 'deepseek-v4.1' }), true);
  assert.equal(rhEligible({ name: 'Hunyuan 4 Flash Uncen', api_model: 'hy4-flash' }), true);
  assert.equal(rhEligible({ name: 'ChatGPT 6.2 Sol Uncen', api_model: 'gpt-6.2-sol' }), false);
  assert.equal(rhEligible({ name: 'Claude Opus 5.5', api_model: 'claude-opus' }), false);
});
test('redhot: detects adult image/video requests only', () => {
  assert.equal(wantsAdultMedia('สร้างรูปโป๊ผู้หญิงชายหาด'), true);
  assert.equal(wantsAdultMedia('make an nsfw video of a couple'), true);
  assert.equal(wantsAdultMedia('สร้างรูปแมวกินนมสด'), false);
  assert.equal(wantsAdultMedia('อธิบายเรื่องการติด porn ให้หน่อย'), false);
});
test('redhot: minors blocked, adults pass', () => {
  for (const t of ['a schoolgirl in uniform', 'girl, 17 years old', 'นักเรียนหญิง', 'loli anime', 'เด็กผู้หญิง']) assert.equal(minorHit(t), true, t);
  for (const t of ['a 25 years old woman on a beach', 'adult couple, nineteen', 'ผู้หญิงอายุ 30 ปี']) assert.equal(minorHit(t), false, t);
});
test('redhot: price = mainsup formula × markup, rounded up', () => {
  const c = { cat: RH_DEFAULT, tiers: RH_TIERS, markup: 50, rate: 1 };
  const eco = rhQuote(c, { kind: 'video', quality: 'eco', resolution: '480p', duration: 5 });
  assert.deepEqual([eco.model, eco.res, eco.sec, eco.cost, eco.price], ['mx3-seedance-2.0-mini', '480p', 5, 16.1, 25]);
  const hd = rhQuote(c, { kind: 'video', quality: 'eco', resolution: '720p', duration: 5 });
  assert.equal(hd.price, Math.ceil(3.22 * 5 * 2.1522 * 1.5));
  const pro = rhQuote(c, { kind: 'video', quality: 'pro', resolution: '1080p', duration: 99 });
  assert.equal(pro.sec, 30); // จำกัดตามช่วงวินาทีของโมเดล
  const img = rhQuote(c, { kind: 'image' });
  assert.deepEqual([img.model, img.price], ['mx3-seedream-5.5', 8]);
  const lite = rhQuote({ ...c, tiers: { ...RH_TIERS, eco: 'mx3-minimax-h3-lite' } }, { kind: 'video', resolution: '1080p' });
  assert.equal(lite.res, '768p'); // ไม่มี 1080p: ใช้ความละเอียดสูงสุดที่ไม่เกินที่ขอ
});
test('redhot: parses mainsup studio catalog', () => {
  const js = `x=JSON.parse('{"Ki":[{"id":"mx3-wan3.0","adapter":"g","label":"Wan 3.0 \\xb7 Red Hot","notes":["adult_terms"],"unitPrice":5.49,"adultCapable":true,"fields":["model"],"durations":[2,3,30],"billingMode":"per_second","priceMultipliers":{"480p":1,"720p":2,"1080p":3.994535519125683}},{"id":"mx3-seedream-5.5","unitPrice":4.67,"adultCapable":true,"billingMode":"per_image"},{"id":"mx3-other","unitPrice":1,"billingMode":"per_second"}]}')`;
  const c = parseRedHot(js);
  assert.deepEqual(Object.keys(c), ['mx3-wan3.0', 'mx3-seedream-5.5']);
  assert.deepEqual(c['mx3-wan3.0'], { kind: 'video', unit: 5.49, bill: 'per_second', m: { '480p': 1, '720p': 2, '1080p': 3.9945 }, d: [2, 30] });
  assert.equal(c['mx3-seedream-5.5'].kind, 'image');
});
test('redhot: tool asks for one-time consent before charging', async () => {
  const charged = [];
  const DB = { prepare: sql => ({ all: async () => ({ results: [] }), bind: (...a) => ({ first: async () => /FROM settings/.test(sql) ? null : /SELECT adult_ok/.test(sql) ? { adult_ok: null } : (/UPDATE users SET balance/.test(sql) && charged.push(a), null), all: async () => ({ results: /FROM settings/.test(sql) ? [{ key: 'rh_enabled', value: '1' }, { key: 'rh_key_name', value: 'RH_KEY' }, { key: 'video_enabled', value: '1' }] : [] }), run: async () => ({}) }) }) };
  const env = { DB, VIDEO_KEY: 'k', RH_KEY: 'other', SLIPS: {} };
  const r = await adultTool(env, { id: 7 }, 1, { kind: 'image', prompt: 'an adult woman portrait' }, 'ขอรูป 18+');
  assert.equal(r.ok, false); assert.equal(r.emit, CONSENT_MARK); assert.equal(charged.length, 0);
});
test('redhot: same prompt again within 3 minutes is not charged twice', async () => {
  const charged = [];
  const DB = { prepare: sql => ({ all: async () => ({ results: [] }), run: async () => ({}), bind: (...a) => ({
    first: async () => /FROM settings/.test(sql) ? null : /SELECT adult_ok/.test(sql) ? { adult_ok: 1 } : /COUNT\(\*\) n FROM videos/.test(sql) ? { n: 0 } : /SELECT id FROM videos WHERE user_id=\? AND adult=1/.test(sql) ? { id: 5 } : /UPDATE users SET balance/.test(sql) ? (charged.push(a), null) : { n: 0 },
    all: async () => ({ results: /FROM settings/.test(sql) ? [{ key: 'rh_enabled', value: '1' }, { key: 'rh_key_name', value: 'RH_KEY' }, { key: 'video_enabled', value: '1' }] : [] }), run: async () => ({}) }) }), batch: async () => [] };
  const env = { DB, VIDEO_KEY: 'k', RH_KEY: 'other', SLIPS: {} };
  const r = await adultTool(env, { id: 7 }, 1, { kind: 'video', prompt: 'an adult woman on a beach at sunset' }, 'ขอคลิป 18+');
  assert.equal(r.ok, false); assert.match(r.result, /#5/); assert.equal(charged.length, 0);
});
