// แอป Android: เลขรุ่นล่าสุด และลิงก์รุ่นทดลองที่ต้องพาไปตัวจริงเมื่อตัวจริงใหม่กว่า
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';

const r2 = files => ({ get: async k => files[k] === undefined ? null : { text: async () => files[k], size: 3, httpEtag: '"e"', body: files[k] } });
test('the trial link gives the trial only while it is newer than the real app', async () => {
  const files = { 'dl/version.txt': '14\n', 'dl/beta.txt': '10129\n', 'dl/Kyber-beta.apk': 'new', 'dl/Kyber.apk': 'old' }, t = await makeEnv({ SLIPS: r2(files) }), get = () => t.call('/download/android-beta');
  const trial = await get(); assert.equal(trial.status, 200); assert.equal(await trial.text(), 'new'); assert.match(trial.headers.get('content-disposition'), /Kyber-beta\.apk/);
  for (const real of ['10129', '10140']) { files['dl/version.txt'] = real; const r = await get(); assert.equal(r.status, 302, real); assert.equal(new URL(r.headers.get('location')).pathname, '/download/android'); }
  assert.equal((await t.json('/api/app/android')).data.build, 10140); assert.equal(await (await t.call('/download/android')).text(), 'old');
});
