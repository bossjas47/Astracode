import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

test('boxd: rejects missing/wrong token and bad box/user names before touching Docker', async () => {
  process.env.BOX_TOKEN = 'a'.repeat(64);
  delete require.cache[require.resolve('../vps/boxd.js')];
  const { server, BOX_RE } = require('../vps/boxd.js');
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${server.address().port}`, tok = { 'x-box-token': 'a'.repeat(64) };
  try {
    assert.equal((await fetch(base + '/health')).status, 401);
    assert.equal((await fetch(base + '/health', { headers: { 'x-box-token': 'b'.repeat(64) } })).status, 401);
    assert.equal((await fetch(base + '/b/..%2Fetc/run', { headers: { ...tok, 'x-box-user': '1' } })).status, 400);
    assert.equal((await fetch(base + '/b/cw-1/run', { headers: { ...tok, 'x-box-user': '../1' } })).status, 400);
    assert.equal((await fetch(base + '/nope', { headers: tok })).status, 404);
    assert.ok(BOX_RE.test('cw-123') && !BOX_RE.test('CW_1') && !BOX_RE.test('-x'));
  } finally { server.close(); }
});
