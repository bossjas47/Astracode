import test from 'node:test';
import assert from 'node:assert/strict';
import { dlFile } from '../src/worker.js';

const body = 'x'.repeat(1000), obj = range => ({ size: 1000, httpEtag: '"e"', range, body: body.slice(0, range?.length ?? 1000) });
const env = (has, seen = {}) => ({ SLIPS: { get: async (k, o) => { seen.key = k; const r = o.range.get('range'); if (!has) return null; const m = r && r.match(/bytes=(\d+)-(\d+)/); return obj(m ? { offset: +m[1], length: +m[2] - +m[1] + 1 } : undefined); } } });
const req = range => new Request('https://x.test/download/desktop/a', { headers: range ? { range } : {} });

test('installers come from R2, with single-range support for app updates', async () => {
  const seen = {}, full = await dlFile(env(true, seen), req(), 'AstraCode-Desktop-Setup.exe', 'desktop-latest');
  assert.equal(seen.key, 'dl/AstraCode-Desktop-Setup.exe'); assert.equal(full.status, 200); assert.equal(full.headers.get('content-length'), '1000');
  assert.match(full.headers.get('content-disposition'), /Kyber-Desktop-Setup\.exe/);
  const part = await dlFile(env(true), req('bytes=100-299'), 'AstraCode-Desktop-Setup.exe', 'desktop-latest');
  assert.equal(part.status, 206); assert.equal(part.headers.get('content-range'), 'bytes 100-299/1000'); assert.equal(part.headers.get('content-length'), '200');
  const yml = await dlFile(env(true), req(), 'latest.yml', 'desktop-latest', 'text/yaml'); assert.equal(yml.headers.get('cache-control'), 'no-cache');
});
test('a file not yet in R2 falls back to the GitHub release', async () => {
  const r = await dlFile(env(false), req(), 'Kyber.apk', 'mobile-latest');
  assert.equal(r.status, 302); assert.equal(r.headers.get('location'), 'https://github.com/bossjas47/Astracode/releases/download/mobile-latest/Kyber.apk');
});
