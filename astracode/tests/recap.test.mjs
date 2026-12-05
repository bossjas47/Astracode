// สรุปปี: ตัวเลขจริงของบัญชีตัวเองเท่านั้น
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel } from './helpers.mjs';

test('recap counts this year only, own account only, with streak and top models', async () => {
  const t = await makeEnv(); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'DeepSeek', base_url: 'http://x' }), g = addModel(t.DB, { name: 'GPT', base_url: 'http://x' });
  const u = await t.user(), other = await t.user(), y = new Date(Date.now() + 7 * 3600e3).getUTCFullYear(), jan = Date.UTC(y, 0, 10) - 7 * 3600e3, D = 864e5;
  const add = (uid, mid, at, tok = 100) => t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,?,?,0,0,0,0,?)').run(uid, mid, tok, at);
  add(u.id, m.id, jan); add(u.id, m.id, jan + D); add(u.id, m.id, jan + 2 * D); add(u.id, g.id, jan + 10 * D);
  add(u.id, m.id, Date.UTC(y - 1, 5, 1)); // ปีที่แล้ว: ไม่นับ
  add(other.id, m.id, jan); // คนอื่น: ไม่นับ
  const r = (await t.json('/api/recap', { cookie: u.cookie })).data;
  assert.equal(r.requests, 4); assert.equal(r.tokens, 400); assert.equal(r.active_days, 4); assert.equal(r.streak, 3);
  assert.deepEqual(r.top_models.map(x => x.name), ['DeepSeek', 'GPT']);
  assert.equal(r.ref, u.ref_code);
  assert.equal((await t.json('/api/recap?year=2001', { cookie: u.cookie })).data.year, y, 'only this year or last year');
  assert.equal((await t.json('/api/recap')).status, 401);
});
