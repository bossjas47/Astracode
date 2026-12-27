// หน้า /try: งานจริงที่บันทึกไว้ (public/try.js + public/tryjobs) และการนับครั้งที่เปิดดู (src/try.js)
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs'; import vm from 'node:vm';
import { makeEnv } from './helpers.mjs'; import { TRY_JOBS, TRY_WHAT } from '../src/try.js';
const pub = f => new URL('../public' + f, import.meta.url), read = f => readFileSync(pub(f), 'utf8'), UA = 'Mozilla/5.0 (Linux; Android 15) Chrome/140';
const TRY = vm.runInNewContext(read('/try.js').replace(/PAGES\.try = [\s\S]*$/, '') + ';TRY', {});

test('every recorded job is complete: files are there, steps are in order, and each scene has its data in both languages', () => {
  for (const L of [(a) => a, (a, b) => b]) {
    const jobs = TRY.jobs(L); assert.deepEqual([...jobs.map(j => j.id)], TRY_JOBS, 'the server counts the same jobs');
    for (const j of jobs) {
      for (const k of ['name', 'ask', 'model', 'day', 'took', 'sub', 'to']) assert.ok(j[k], j.id + ' ' + k); assert.ok(j.baht > 0);
      const d = j.data ? JSON.parse(read(j.data)) : null; if (j.pic) assert.ok(existsSync(pub(j.pic)), j.pic);
      j.steps.forEach((s, i) => { assert.ok(s.h && s.p && s.v, j.id + ' ' + i); if (i && s.at !== undefined) assert.ok(s.at >= j.steps[i - 1].at, 'time goes forward');
        const [kind, a] = s.v; if (kind === 'page') assert.match(d.pages[a], /^<!doctype html>/i); if (kind === 'web') assert.ok(d.found[a].length && d.found[a].every(([t, u]) => t && /^https:/.test(u)));
        if (kind === 'boxes') assert.ok(d.boxes.length > 50); if (kind === 'answer') assert.match(d.answer, /mol\.go\.th/); if (kind === 'say') { assert.ok(a || s.v[2].length, 'something to see'); if (a) assert.ok(existsSync(pub(a)), a); }
        if (kind === 'ask' && a) assert.ok(existsSync(pub(a))); });
    }
  }
  const en = JSON.stringify(TRY.jobs((a, b) => b).map(({ ask: _a, steps, ...j }) => ({ ...j, steps: steps.map(s => [s.h, s.t, s.diff, s.score]) })));
  assert.deepEqual([...new Set(en.match(/[ก-ฮเ-ไ][ก-๛]*/g) || [])].filter(w => !['ไม่มีใคร', 'วิธีมา', 'ปิด'].includes(w)), [], 'English texts, except words that are in the picture');
});

test('visits are counted per job without saying who: people only, known names only, and only staff can read them', async () => {
  const t = await makeEnv(), hit = (body, ua = UA) => t.call('/api/try', { method: 'POST', body, headers: { 'user-agent': ua } }), a = await t.user({ role: 'admin' }), u = await t.user();
  for (const w of TRY_WHAT) assert.equal((await hit({ job: 'fair', what: w })).status, 204); await hit({ job: 'fair', what: 'open' });
  for (const [b, ua] of [[{ job: 'nope', what: 'open' }], [{ job: 'fair', what: 'x' }], [{ job: 'wage', what: 'open' }, 'Googlebot/2.1'], [{ job: 'wage', what: 'open' }, 'curl/8']]) assert.equal((await hit(b, ua)).status, 204);
  assert.equal((await t.json('/api/admin/try', { cookie: u.cookie })).status, 403);
  const r = (await t.json('/api/admin/try', { cookie: a.cookie })).data; assert.equal(r.days, 30); assert.deepEqual(r.jobs.find(j => j.job === 'fair'), { job: 'fair', open: 2, end: 1, go: 1 }); assert.deepEqual(r.jobs.find(j => j.job === 'wage'), { job: 'wage', open: 0, end: 0, go: 0 });
  assert.deepEqual(t.DB.raw.prepare('PRAGMA table_info(try_days)').all().map(c => c.name), ['day', 'job', 'what', 'n'], 'nothing about the person');
  assert.match(await (await t.call('/sitemap.xml')).text(), /\/try</);
});
