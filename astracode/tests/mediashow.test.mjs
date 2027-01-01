// ตัวอย่างผลงานของหน้าวิดีโอและรูป: แอดมินเพิ่ม แก้ เรียง ลบเองได้ · ยังไม่เปิดขาย = คนนอกไม่เห็นทั้งข้อมูลและไฟล์
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';

const enc = new TextEncoder(), cat = (...a) => { const l = a.map(x => (typeof x === 'string' ? enc.encode(x) : new Uint8Array(x))), o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };
const MP4 = cat([0, 0, 0, 24], 'ftypisom', [0, 0, 2, 0], 'isommp42', [0, 0, 0, 40], 'mdat', new Array(32).fill(7)), JPG = cat([0xff, 0xd8, 0xff, 0xe0], new Array(60).fill(1)), HEIC = cat([0, 0, 0, 24], 'ftypheic', new Array(40).fill(0));
const r2 = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, new Uint8Array(v)); }, delete: async k => { for (const x of [k].flat()) m.delete(x); }, list: async () => ({ objects: [], truncated: false }),
  get: async (k, o) => { const b = m.get(k); if (!b) return null; const r = /^bytes=(\d+)-(\d*)$/.exec(o?.range?.get?.('range') || ''), off = r ? +r[1] : 0, len = r ? (r[2] ? +r[2] - off + 1 : b.length - off) : b.length; return { body: b.slice(off, off + len), size: b.length, httpEtag: '"e"', range: { offset: off, length: len } }; } }; };

async function setup(on = '1', media = true) {
  const SLIPS = r2(), did = [], MEDIA = { input: () => ({ transform: s => ({ output: o => { did.push({ ...s, ...o }); return { response: async () => new Response(media === 'bad' ? 'oops' : MP4) }; } }) }) };
  const t = await makeEnv({ K: 'k', SLIPS, ...(media ? { MEDIA } : {}) }); await t.json('/api/version'); const raw = t.DB.raw, open = v => raw.prepare("INSERT OR REPLACE INTO settings VALUES ('studio_on',?)").run(v); open(on);
  const adm = await t.user({ role: 'admin' }), P = '/api/admin/media/shows';
  const form = (o, who = adm) => { const d = { w: 1280, h: 720, poster: JPG, ...o }; if (d.file) { const { file, poster, ...rest } = d; return t.json(P + '?' + new URLSearchParams({ ...rest, poster: poster?.length || 0 }), { method: 'POST', cookie: who.cookie, headers: { 'content-type': 'application/octet-stream' }, rawBody: cat(poster || [], file) }); } const f = new FormData(); for (const [k, v] of Object.entries({ w: 1280, h: 720, poster: JPG, ...o })) if (v != null) f.append(k, v instanceof Uint8Array ? new Blob([v]) : String(v), ...(v instanceof Uint8Array ? [k + '.bin'] : [])); return t.json(P, { method: 'POST', cookie: who.cookie, rawBody: f }); };
  const call = (path, method, body, who = adm) => t.json(P + path, { method, cookie: who.cookie, body }), get = (path, who, headers = {}) => t.call(path, { headers: { ...(who ? { cookie: who.cookie } : {}), ...headers } }), list = () => t.json(P, { cookie: adm.cookie }).then(r => r.data.items), pub = () => t.json('/api/studio/plans').then(r => r.data.shows);
  return { t, raw, SLIPS, did, adm, open, form, call, get, list, pub, P };
}

test('samples: the admin adds a clip and a picture, visitors see them without signing in, and the files answer in parts', async () => {
  const x = await setup(); const a = await x.form({ file: MP4, secs: 12.34, title: ' ฝนบนดาดฟ้า ', title_en: 'Rain on the roof', model: 'Breeze 2', prompt: 'a swordsman in the rain' }), b = await x.form({ file: JPG, w: 900, h: 1600 });
  assert.equal(a.status, 200, JSON.stringify(a.data)); assert.deepEqual([a.data.kind, b.data.kind], ['video', 'image']);
  const L = await x.pub(); assert.equal(L.length, 2); const [c, p] = L; assert.deepEqual([c.title, c.title_en, c.model, c.prompt, c.secs, c.w, c.h], ['ฝนบนดาดฟ้า', 'Rain on the roof', 'Breeze 2', 'a swordsman in the rain', 12.3, 1280, 720]); assert.deepEqual([p.kind, p.secs, p.title, p.light], ['image', null, null, null]);
  assert.deepEqual(Object.keys(c).sort(), ['h', 'id', 'kind', 'light', 'model', 'poster', 'prompt', 'secs', 'title', 'title_en', 'url', 'w'], 'nothing about size, order or who added it');
  const f = await x.get(c.url); assert.equal(f.status, 200); assert.equal(f.headers.get('content-type'), 'video/mp4'); assert.equal(f.headers.get('accept-ranges'), 'bytes'); assert.match(f.headers.get('cache-control'), /public/); assert.equal(f.headers.get('x-content-type-options'), 'nosniff'); assert.equal((await f.arrayBuffer()).byteLength, MP4.length);
  const r = await x.get(c.url, null, { range: 'bytes=4-7' }); assert.equal(r.status, 206); assert.equal(r.headers.get('content-range'), `bytes 4-7/${MP4.length}`); assert.equal(await r.text(), 'ftyp');
  assert.equal((await x.get(p.poster)).headers.get('content-type'), 'image/jpeg');
  for (const bad of ['/show/abc/full', c.url.replace('full', 'secret'), c.url.replace(/[0-9a-f]{24}/, '0'.repeat(24))]) assert.equal((await x.get(bad)).status === 200, false, bad);
  const u = await x.t.user(); assert.equal((await x.t.json('/api/studio', { cookie: u.cookie })).data.shows.length, 2, 'members get the same list');
});

test('samples: while the studio is closed, and while one is hidden, only an admin sees the list and the files', async () => {
  const x = await setup('0'); await x.form({ file: MP4, secs: 5 }); const [s] = await x.list(), u = await x.t.user(); assert.deepEqual(await x.pub(), []);
  for (const who of [null, u]) assert.equal((await x.get(s.url, who)).status, 404); const mine = await x.get(s.url, x.adm); assert.equal(mine.status, 200); assert.match(mine.headers.get('cache-control'), /no-store/);
  assert.equal((await x.t.json('/api/studio', { cookie: x.adm.cookie })).data.shows.length, 1, 'the admin can look at the page before it opens');
  x.open('1'); assert.equal((await x.get(s.url)).status, 200); await x.call('/' + s.id, 'PUT', { active: false }); assert.deepEqual(await x.pub(), []); assert.equal((await x.get(s.url)).status, 404); assert.equal((await x.list())[0].active, false);
});

test('samples: only the main admin changes them, and only work the admin made can be picked from the library', async () => {
  const x = await setup(), u = await x.t.user(), sup = await x.t.user({ role: 'support' }), see = await x.t.user({ role: 'viewer' }); await x.form({ file: JPG }); const [s] = await x.list();
  for (const who of [u, sup, see]) { for (const [path, m, body] of [['/' + s.id, 'PUT', { title: 'x' }], ['/' + s.id, 'DELETE'], ['/order', 'POST', { ids: [s.id] }], ['/' + s.id + '/light', 'POST']]) assert.equal((await x.call(path, m, body, who)).status, 403, who.id + m + path); assert.equal((await x.form({ file: JPG }, who)).status, 403); }
  const { ensureVideos } = await import('../src/video.js'); await ensureVideos(x.t.env); const job = (uid, kind, adult, status = 'done') => x.raw.prepare("INSERT INTO videos (user_id,prompt,aspect,status,kind,adult,duration,created_at,updated_at) VALUES (?,'a quiet harbour at dawn','16:9',?,?,?,8,1,1) RETURNING id").get(uid, status, kind, adult).id;
  const own = job(x.adm.id, 'video', 0), theirs = job(u.id, 'video', 0), red = job(x.adm.id, 'image', 1), wait = job(x.adm.id, 'video', 0, 'processing'); for (const [id, uid] of [[own, x.adm.id], [theirs, u.id], [wait, x.adm.id]]) await x.SLIPS.put(`video/${uid}/${id}.mp4`, MP4); await x.SLIPS.put(`video/${x.adm.id}/${red}.img`, JPG);
  for (const id of [theirs, red, wait, 99999]) assert.equal((await x.form({ from: id })).status, 404, 'job ' + id);
  const r = await x.form({ from: own, model: 'Gale 5' }); assert.equal(r.status, 200); const made = (await x.list()).find(z => z.id === r.data.id); assert.deepEqual([made.prompt, made.secs, made.model], ['a quiet harbour at dawn', 8, 'Gale 5']); assert.ok(x.SLIPS.m.has(`video/${x.adm.id}/${own}.mp4`), 'the original stays in the library');
});

test('samples: files that are not a clip or a picture are refused, and a file that still names the provider never goes up', async () => {
  const x = await setup(); for (const [o, want] of [[{ file: cat('<html><script>1</script></html>') }, /MP4/], [{ file: HEIC }, /MP4/], [{}, /MP4/], [{ file: JPG, poster: null }, /ภาพปก/], [{ file: JPG, poster: cat('<svg/>', new Array(30).fill(0)) }, /ภาพปก/], [{ file: JPG, w: 0 }, /ขนาดภาพ/], [{ file: cat([0xff, 0xd8], new Array(12.1e6).fill(0)) }, /ใหญ่เกิน/]]) { const r = await x.form(o); assert.ok(r.status >= 400, JSON.stringify(Object.keys(o))); assert.match(r.data.error, want); }
  assert.equal(x.SLIPS.m.size, 0, 'nothing is left behind'); assert.equal((await x.list()).length, 0);
  x.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('providers',?)").run(JSON.stringify({ hosts: { mainsup: 'api.mainsup.test' }, names: ['mainsup'] })); const { providers } = await import('../src/provider.js'); await providers(x.t.env, true);
  const r = await x.form({ file: cat(MP4, [0, 0, 0, 60], 'uuid', 'made by mainsup', new Array(37).fill(32)), secs: 4 }); if (r.status === 200) for (const [k, b] of x.SLIPS.m) assert.equal(/mainsup/i.test(Buffer.from(b).toString('latin1')), false, k); else assert.equal(r.status, 422);
});

test('samples: a light silent clip is made for the page; when it cannot be made the cover is used', async () => {
  const x = await setup(); const { data } = await x.form({ file: MP4, secs: 30 }); assert.equal((await x.call(`/${data.id}/light`, 'POST')).data.light, true); assert.deepEqual(x.did, [{ width: 640, height: 640, fit: 'scale-down', mode: 'video', time: '0s', duration: '8s', audio: false }]); const [s] = await x.pub(); assert.match(s.light, /\/light$/); assert.equal((await x.get(s.light)).headers.get('content-type'), 'video/mp4');
  for (const m of ['bad', false]) { const y = await setup('1', m), r = await y.form({ file: MP4, secs: 3 }); assert.equal((await y.call(`/${r.data.id}/light`, 'POST')).data.light, false); assert.equal((await y.pub())[0].light, null); }
});

test('samples: names, order, home page, a new cover and deleting', async () => {
  const x = await setup(); for (const title of ['A', 'B', 'C']) await x.form({ file: JPG, title }); let [a, b, c] = await x.list(); const names = async () => (await x.pub()).map(s => s.title).join('');
  assert.equal((await x.call('/order', 'POST', { ids: [c.id, a.id, b.id] })).status, 200); assert.equal(await names(), 'CAB'); for (const ids of [[a.id, b.id], [a.id, a.id, b.id], [a.id, b.id, 999], 'x']) assert.equal((await x.call('/order', 'POST', { ids })).status, 409);
  await x.call('/' + a.id, 'PUT', { title: 'Z', home: true }); [a] = (await x.list()).filter(s => s.id === a.id); assert.deepEqual([a.title, a.home, a.active], ['Z', true, true], 'fields that were not sent stay');
  const { homeShows } = await import('../src/mediashow.js'); assert.deepEqual((await homeShows(x.t.env)).map(s => s.title), ['Z']); assert.deepEqual((await x.t.json('/api/pricing')).data.shows.map(s => s.title), ['Z']); x.open('0'); assert.deepEqual(await homeShows(x.t.env), []); x.open('1');
  const f = new FormData(); f.append('poster', new Blob([cat(JPG, [9])]), 'p.jpg'); const r = await x.t.json(`${x.P}/${a.id}/poster`, { method: 'POST', cookie: x.adm.cookie, rawBody: f }); assert.notEqual(r.data.poster, a.poster); assert.equal((await x.get(r.data.poster)).status, 200); assert.equal((await x.get(a.poster)).status, 404);
  assert.equal((await x.call('/' + a.id, 'DELETE')).status, 200); assert.equal(await names(), 'CB'); const tok = a.url.split('/')[2]; assert.equal([...x.SLIPS.m.keys()].some(k => k.includes(tok)), false, 'its files are gone too');
});

test('samples: a shared link shows the sample’s own picture and name, and the page is open to search engines only when it is on sale', async () => {
  const x = await setup(); await x.form({ file: JPG, title: 'One' }); await x.form({ file: MP4, secs: 4, title: 'Two' }); const { showHead } = await import('../src/mediashow.js'), [one, two] = await x.pub(); const real = globalThis.HTMLRewriter; let hit = {};
  globalThis.HTMLRewriter = class { on(k, h) { h.element({ remove: () => { hit[k] = 'gone'; }, setAttribute: (n, v) => { hit[k] = v; }, setInnerContent: v => { hit[k] = v; } }); return this; } transform(r) { return r; } };
  try {
    const go = async q => { hit = {}; await showHead(x.t.env, new URL('https://t.test/studio' + q), new Response('x')); return hit; }, og = 'meta[property="og:image"]';
    let h = await go(''); assert.equal(h[og], 'https://t.test' + one.poster); assert.equal(h['meta[name="robots"]'], 'gone'); assert.equal(h.title, undefined); h = await go('?show=' + two.id); assert.equal(h[og], 'https://t.test' + two.poster); assert.equal(h.title, 'Two · Kyber'); x.open('0'); assert.deepEqual(await go('?show=' + two.id), {});
  } finally { if (real) globalThis.HTMLRewriter = real; else delete globalThis.HTMLRewriter; }
});
