// สำรองข้อมูล: อ่านทีละหน้า บีบอัดขึ้น R2 เป็นชิ้น อ่านกลับมานับ ลองใหม่เอง
import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { makeEnv } from './helpers.mjs';
import { backup, backupCron, verifyBackup } from '../src/backup.js';

const MB = 1024 * 1024, DAY = 864e5;
// R2 จำลอง บังคับกติกาชิ้นแบบของจริง: ทุกชิ้นยกเว้นชิ้นสุดท้ายเท่ากันและไม่ต่ำกว่า 5 MiB
function fakeR2({ failPart } = {}) {
  const m = new Map(), r = {
    m, aborted: 0, parts: 0, failPart,
    async put(k, v, o = {}) { m.set(k, { buf: Buffer.from(v), uploaded: o.uploaded || new Date() }); },
    async get(k) { const x = m.get(k); return x ? { size: x.buf.length, body: new Response(x.buf).body, json: async () => JSON.parse(x.buf.toString()) } : null; },
    async delete(ks) { for (const k of [].concat(ks)) m.delete(k); },
    async list({ prefix = '' } = {}) { return { truncated: false, objects: [...m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => a < b ? -1 : 1).map(([key, x]) => ({ key, size: x.buf.length, uploaded: x.uploaded })) }; },
    async createMultipartUpload(key) {
      const got = new Map();
      return {
        async uploadPart(n, v) { await new Promise(ok => setTimeout(ok, 5)); if (n === r.failPart) throw new Error('R2 ล่ม'); got.set(n, Buffer.from(v)); r.parts++; return { partNumber: n, etag: 'e' + n }; },
        async complete(ps) {
          const bufs = ps.map(p => got.get(p.partNumber));
          bufs.slice(0, -1).forEach(b => { assert.ok(b.length >= 5 * MB, 'part too small'); assert.equal(b.length, bufs[0].length, 'parts must be equal'); });
          await r.put(key, Buffer.concat(bufs));
        },
        async abort() { r.aborted++; },
      };
    },
  };
  return r;
}
const seed = async (rows = 24) => {
  const t = await makeEnv(), SLIPS = t.env.SLIPS = fakeR2(), u = await t.user({ balance: 12.3456 });
  const c = t.DB.raw.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,?) RETURNING id').get(u.id, 'ยาว', 1).id;
  const add = t.DB.raw.prepare('INSERT INTO messages (chat_id,role,content,created_at) VALUES (?,?,?,?)');
  add.run(c, 'user', 'บรรทัดแรก\nบรรทัดสอง "คำพูด" \\ 😀\u2028],\n}', 1);
  for (let i = 0; i < rows; i++) add.run(c, 'assistant', randomBytes(675000).toString('base64'), i); // 900 KB ต่อแถว บีบแทบไม่ลง
  return { t, SLIPS, u };
};
// D1 จริงตอบได้ไม่เกิน 50 MB ต่อคำสั่ง · ย่อเพดานลงให้ข้อมูลทดสอบไม่ต้องใหญ่
const capD1 = (DB, max) => {
  const orig = DB.prepare; let top = 0, n = 0;
  DB.prepare = sql => { const s = orig(sql), all = s.all.bind(s); s.all = async () => { const r = await all(), z = JSON.stringify(r.results).length; n++; top = Math.max(top, z); if (z > max) throw new Error('D1 query result exceeded the maximum response size limit'); return r; }; return s; };
  return { get top() { return top; }, get n() { return n; }, reset() { top = n = 0; } };
};
const read = (SLIPS, key) => JSON.parse(gunzipSync(SLIPS.m.get(key).buf).toString());

test('a table far over the result limit is read in pages and comes back byte for byte', async () => {
  const { t, SLIPS } = await seed(), cap = capD1(t.DB, 5 * MB);
  await assert.rejects(t.DB.prepare('SELECT * FROM messages').all(), /maximum response size/, 'the old way: one query for the whole table'); cap.reset();
  const key = await backup(t.env); assert.match(key, /^backup\/[\w.-]+\.json\.gz$/);
  assert.ok(SLIPS.parts >= 3, 'uploaded in parts: ' + SLIPS.parts); assert.ok(cap.top <= 5 * MB);
  const d = read(SLIPS, key), raw = sql => t.DB.raw.prepare(sql).all().map(r => ({ ...r }));
  assert.equal(d.messages.length, 25); assert.deepEqual(d.messages, raw('SELECT * FROM messages ORDER BY id'));
  assert.deepEqual(d.users, raw('SELECT * FROM users')); assert.equal(d.users[0].balance, 12.3456);
  const skip = ['sessions', 'rate', 'tokens', 'chat_images', 'slip_blobs', 'file_versions', 'api_log', 'events'];
  assert.deepEqual(Object.keys(d), raw("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").map(x => x.name).filter(x => !skip.includes(x)), 'every other table is in the file');
  assert.match(t.DB.raw.prepare("SELECT detail FROM events WHERE kind='backup'").get().detail, /สำรองครบ .* อ่านกลับได้ครบ/);
  const v = await verifyBackup(t.env); assert.equal(v.ok, true, JSON.stringify(v)); assert.equal(v.tables.find(x => x.table === 'messages').backup, 25);
});

test('many small rows: page by row count, few queries, nothing skipped or doubled', async () => {
  const t = await makeEnv(), SLIPS = t.env.SLIPS = fakeR2(); await t.user();
  t.DB.raw.exec("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<25003) INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) SELECT 1,1,i,2,0,1,0.5,i FROM n; DELETE FROM usage WHERE id%7=0");
  const cap = capD1(t.DB, 5 * MB), d = read(SLIPS, await backup(t.env)), ids = d.usage.map(x => x.id);
  assert.equal(ids.length, t.DB.raw.prepare('SELECT COUNT(*) n FROM usage').get().n); assert.equal(new Set(ids).size, ids.length);
  assert.ok(cap.n < 200, 'queries: ' + cap.n);
});

test('a failed upload or a failed read leaves no file behind and says what broke', { timeout: 20000 }, async () => {
  const { t, SLIPS } = await seed();
  SLIPS.failPart = 2; await assert.rejects(backup(t.env), /R2 ล่ม/); assert.equal(SLIPS.m.size, 0); assert.equal(SLIPS.aborted, 1);
  SLIPS.failPart = 0; capD1(t.DB, 1 * MB); await assert.rejects(backup(t.env), /^Error: messages: .*maximum response size/); assert.equal(SLIPS.m.size, 0); assert.equal(SLIPS.aborted, 2);
});

test('keeps the 14 newest; a file that cannot be read back is dropped and the old ones stay', async () => {
  const t = await makeEnv(), SLIPS = t.env.SLIPS = fakeR2(), adm = await t.user({ role: 'admin' });
  for (let i = 1; i <= 15; i++) await SLIPS.put(`backup/2026-11-${String(i).padStart(2, '0')}T20-00-00-000Z.json`, JSON.stringify({ users: [{ id: 1 }], gone: [] }), { uploaded: new Date(Date.now() - 40 * DAY) });
  const old = await verifyBackup(t.env); assert.deepEqual(old.missing, ['gone'], 'files in the old format still open'); assert.equal(old.tables[0].backup, 1);
  const get = SLIPS.get; SLIPS.get = async k => { const o = await get(k); return k.endsWith('.gz') ? { ...o, body: new Response(SLIPS.m.get(k).buf.subarray(0, -40)).body } : o; };
  await assert.rejects(backup(t.env), /อ่านไฟล์กลับมาไม่ครบ/); assert.equal(SLIPS.m.size, 15);
  SLIPS.get = get; const key = await backup(t.env); assert.equal(SLIPS.m.size, 14); assert.ok(SLIPS.m.has(key)); assert.ok(!SLIPS.m.has('backup/2026-11-02T20-00-00-000Z.json'));
  const r = await t.call('/api/admin/backups/' + key, { cookie: adm.cookie }); assert.equal(r.headers.get('content-type'), 'application/gzip'); assert.equal(JSON.parse(gunzipSync(Buffer.from(await r.arrayBuffer())).toString()).users.length, 1);
  assert.equal((await t.json('/api/admin/backups/verify', { method: 'POST', cookie: adm.cookie })).data.ok, true);
  assert.equal((await t.json('/api/admin/backups', { cookie: adm.cookie })).data[0].key, key);
});

test('a missed backup is retried every 6 hours; the admin hears once a day only while it keeps failing', async () => {
  const t = await makeEnv(), SLIPS = t.env.SLIPS = fakeR2(), sent = [];
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('alert_discord','https://discord.test/hook')").run();
  const realNow = Date.now, orig = globalThis.fetch, noon = Date.UTC(2026, 11, 22, 5); let now = noon; Date.now = () => now;
  globalThis.fetch = async (u, o) => { if (String(u).includes('discord.test')) { sent.push(JSON.parse(o.body).content); return new Response('{}'); } return orig(u, o); };
  const hour = async () => { let e; await backupCron(t.env, now).catch(x => { e = x; }); now += 3600e3; return e; };
  try {
    await SLIPS.put('backup/2026-12-19T05-00-00-000Z.json', '{}', { uploaded: new Date(noon - 3 * DAY) });
    const up = SLIPS.createMultipartUpload; let tries = 0; SLIPS.createMultipartUpload = async () => { tries++; throw new Error('bucket หาย'); };
    for (let i = 0; i < 24; i++) await hour(); // เที่ยงวันถึงเที่ยงวันถัดไป: รอบประจำตี 3 + ลองใหม่ทุก 6 ชม.
    assert.ok(tries >= 4 && tries <= 5, 'tries ' + tries); assert.equal(sent.length, 1, 'one alert in 24 hours'); assert.match(sent[0], /3 วัน.*bucket หาย/);
    assert.ok(t.DB.raw.prepare("SELECT COUNT(*) n FROM events WHERE detail LIKE 'สำรองไม่สำเร็จ%'").get().n >= 4);
    SLIPS.createMultipartUpload = async k => { const x = await up(k), done = x.complete; x.complete = async p => { await done(p); SLIPS.m.get(k).uploaded = new Date(now); }; return x; };
    for (let i = 0; i < 24; i++) await hour();
    assert.equal(SLIPS.m.size, 3, 'back by itself, then the 03:00 run: ' + [...SLIPS.m.keys()]); assert.ok(sent.length <= 2);
  } finally { globalThis.fetch = orig; Date.now = realNow; }
});

test('the hourly cron runs the backup last, so nothing else waits for it', async () => {
  const t = await makeEnv(), SLIPS = t.env.SLIPS = fakeR2(); await t.user();
  t.DB.raw.prepare('INSERT INTO rate (key,n,reset) VALUES (?,1,1)').run('old');
  let cleaned; const up = SLIPS.createMultipartUpload; SLIPS.createMultipartUpload = async k => { cleaned = !t.DB.raw.prepare("SELECT 1 FROM rate WHERE key='old'").get(); return up(k); };
  t.worker.default.scheduled({}, t.env, t.ctx); await Promise.all(t.ctx.pending);
  assert.equal(SLIPS.m.size, 1); assert.equal(cleaned, true, 'old data was cleaned before the backup started');
});
