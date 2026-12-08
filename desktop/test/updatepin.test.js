const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { pinOk, sha512 } = require('../updatepin');

test('an update installs only when the server pin matches its version and hash', async () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pin-')), 'Setup.exe'); fs.writeFileSync(f, 'real build');
  const pin = { win: { version: '1.2.3', sha512: await sha512(f) } }, site = 'https://x.test';
  const srv = (body, ok = true) => async u => { assert.equal(u, site + '/api/desktop/pin'); return { ok, json: async () => body }; };
  const info = { version: '1.2.3', downloadedFile: f }, o = b => ({ site, platform: 'win32', fetchFn: srv(b) });
  assert.equal(await pinOk(info, o(pin)), true);
  assert.equal(await pinOk({ ...info, version: '1.2.4' }, o(pin)), false); // ไฟล์เก่าที่อ้างรุ่นใหม่
  assert.equal(await pinOk(info, o({})), false);
  assert.equal(await pinOk(info, { ...o(pin), platform: 'linux' }), false);
  assert.equal(await pinOk(info, { site, platform: 'win32', fetchFn: srv(pin, false) }), false);
  assert.equal(await pinOk(info, { site, platform: 'win32', fetchFn: async () => { throw new Error('offline'); } }), false);
  fs.writeFileSync(f, 'swapped file');
  assert.equal(await pinOk(info, o(pin)), false);
});
