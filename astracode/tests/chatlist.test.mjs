import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';

test('chat list hides the background chats of Dexes (◆ titles)', async () => {
  const t = await makeEnv(), u = await t.user();
  for (const title of ['Plan a trip', '◆ Baker']) t.DB.raw.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,?)').run(u.id, title, Date.now());
  const r = await t.json('/api/chats', { cookie: u.cookie });
  assert.deepEqual(r.data.map(c => c.title), ['Plan a trip']);
});
