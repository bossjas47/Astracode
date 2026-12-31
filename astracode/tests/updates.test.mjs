// อัปเดตที่ประกาศให้ลูกค้า (src/updates.js): ขึ้นครั้งเดียวต่อบัญชี อยู่ในกระดิ่งและหน้า "มีอะไรใหม่" และเขียนครบสองภาษา
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';
import { hiddenIn } from './names.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { UPDATES, outUpdates, unseenUpdates, updateNotices } from '../src/updates.js';
import { fitOffice, OFFICE_NAMES } from '../src/officetools.js';
import { kindOf } from '../src/layers.js';
const pub = f => new URL('../public/' + f, import.meta.url);

const DAY = 864e5, TH = /[\u0e00-\u0e7f]/;

test('every update has a version, a date that is not in the future, and its details in Thai and English', () => {
  const vs = UPDATES.map(x => x.v); assert.equal(new Set(vs).size, vs.length, 'a version is used twice');
  UPDATES.forEach((x, i) => {
    assert.match(x.v, /^\d+(\.\d+){1,2}$/); assert.ok(x.at > 0 && x.at <= Date.now() + 3 * DAY, x.v + ': date');
    if (i) { const [a, b] = [vs[i - 1], x.v].map(v => v.split('.').map(Number)); assert.ok(a[0] > b[0] || a[0] === b[0] && (a[1] > b[1] || a[1] === b[1] && (a[2] || 0) > (b[2] || 0)), 'newest first'); assert.ok(UPDATES[i - 1].at > x.at); }
    assert.ok(x.d.length >= 1 && x.d.length <= 6, x.v + ': 1 to 6 points');
    for (const s of [x.t, ...x.d]) { assert.match(s.th, TH); assert.ok(s.en && !TH.test(s.en), s.en); assert.ok(s.th.length <= 180 && s.en.length <= 200, s.th); assert.ok(hiddenIn(s.th + ' ' + s.en).length === 0 && !/router|provider|\p{Extended_Pictographic}|—/iu.test(s.th + s.en), s.th); }
  });
});

test('the window: a picture made of known cards, three highlights with icons, and tasks whose ready message really brings up the tool', () => {
  const ui = readFileSync(pub('updates-ui.js'), 'utf8'), icons = JSON.parse(readFileSync(pub('app.js'), 'utf8').match(/^const ICONS = (\{.*\});?$/m)[1]), xi = readFileSync(pub('v1.js'), 'utf8').match(/const XI = \{([\s\S]*?)\n {2}\};/)[1];
  const tiles = new Set([...ui.slice(ui.indexOf('const TILE = {'), ui.indexOf('const art = ')).matchAll(/^ {4}([a-z]+): /gm)].map(m => m[1])), icon = i => assert.ok(icons[i] || new RegExp(`\\b${i}: '`).test(xi), 'no icon ' + i), both = (s, n) => { assert.match(s.th, TH); assert.ok(s.en && !TH.test(s.en), s.en); assert.ok(s.th.length <= n && s.en.length <= n, `${s.th} / ${s.en} is longer than ${n}`); };
  for (const x of UPDATES) {
    both(x.h, 34); both(x.s, 110); assert.equal(x.art.length, 3, x.v + ': three columns of cards'); for (const k of x.art.flat()) assert.ok(tiles.has(k), 'no card ' + k); assert.equal(x.hi.length, 3); for (const h of x.hi) { both(h, 40); icon(h.i); }
    for (const l of ['th', 'en']) assert.ok(existsSync(pub(`img/up/${x.v}-${l}.webp`)), `run node tools/updateart.mjs (${x.v}-${l})`);
    for (const g of x.go) { both(g.t, 30); for (const r of g.l) { both(r, 40); icon(r.i); assert.ok(!!r.href !== !!r.say, r.en); if (!r.say) continue; if (r.kind) { for (const lang of ['th', 'en']) assert.equal(kindOf([r.say[lang]]), r.kind, r.say[lang]); continue; } if (r.tool === 'web_search') { assert.match(r.say.th, /^ค้นเว็บ/); assert.match(r.say.en, /^Search the web/); continue; } assert.ok(OFFICE_NAMES.includes(r.tool), r.tool);
      for (const lang of ['th', 'en']) { const ext = (r.file || '').split(',')[0].trim(), files = !r.file ? '' : ['compare_docs', 'join_sheets'].includes(r.tool) ? `[[file:a${ext}]]\nx\n[[/file]]\n[[file:b${ext}]]\nx\n[[/file]]\n` : `[[file:a${ext}]]\nx\n[[/file]]\n`, all = files + r.say[lang]; assert.ok(fitOffice({ asked: all, all, pics: /jpg|png/.test(ext) }).includes(r.tool), `"${r.say[lang]}" does not offer ${r.tool}`); } } }
  }
});

test('only updates newer than the account, at most three, and none that were seen', () => {
  const now = Date.now(), L = ['1.10', '1.9', '1.3', '1.2'].map((v, i) => ({ v, at: now - (i + 1) * DAY, t: { th: 'ก', en: 'a' }, d: [] })), u = (o = {}) => ({ created_at: 1, ...o });
  assert.deepEqual(unseenUpdates(u(), now, L).map(x => x.v), ['1.10', '1.9', '1.3']);
  assert.deepEqual(unseenUpdates(u({ prefs: '{"upd":"1.9"}' }), now, L).map(x => x.v), ['1.10'], '1.10 is newer than 1.9');
  assert.deepEqual(unseenUpdates(u({ created_at: now - 1.5 * DAY }), now, L).map(x => x.v), ['1.10'], 'a new customer does not get old news');
  assert.deepEqual(unseenUpdates(u({ prefs: 'broken' }), now + 40 * DAY, L), [], 'nothing older than 30 days');
  assert.equal(updateNotices(u({ prefs: '{"upd":"1.10"}' }), now, L).length, 4, 'the bell keeps what was already shown');
  const early = [{ ...L[0], v: '1.11', at: now + 60e3 }, ...L]; assert.equal(unseenUpdates(u(), now, early)[0].v, '1.10', 'released early: nothing is announced before its time'); assert.equal(updateNotices(u(), now, early)[0].v, '1.10'); assert.equal(outUpdates(now, early).length, 4); assert.equal(unseenUpdates(u(), now + 61e3, early)[0].v, '1.11');
});

test('the window comes once per account, survives a change of answer style, and stays in the bell and the list', async () => {
  const t = await makeEnv(), u = await t.user(), U = outUpdates()[0], v = U.v, me = async () => (await t.json('/api/me', { cookie: u.cookie })).data, put = body => t.json('/api/me', { method: 'PUT', cookie: u.cookie, body });
  const at = U.at; t.DB.raw.prepare('UPDATE users SET created_at=? WHERE id=?').run(at - DAY, u.id);
  assert.deepEqual((await me()).updates[0], { v, at, t: U.t, d: U.d }, 'short form, the first phone app reads this'); { const r = await t.json('/api/updates'); assert.equal(r.status, 200); assert.equal(r.data[0].h.th, U.h.th, 'the window reads the full form without a login'); }
  assert.equal((await put({ upd: '99.9' })).status, 400, 'an unknown version is refused'); assert.equal((await me()).updates[0].v, v);
  await put({ prefs: { tone: 'warm', name: 'มะลิ' } }); assert.equal((await put({ upd: v })).status, 200);
  let m = await me(); assert.deepEqual(m.updates, []); assert.equal(m.prefs.name, 'มะลิ', 'the answer style is kept'); assert.ok(!('upd' in m.prefs));
  await put({ prefs: { name: 'ฟ้า' } }); m = await me(); assert.deepEqual(m.updates, [], 'saving the style does not bring the window back'); assert.equal(m.prefs.name, 'ฟ้า');
  await put({ prefs: {} }); assert.deepEqual((await me()).updates, []);
  const bell = (await t.json('/api/notifications', { cookie: u.cookie })).data.find(n => n.kind === 'update'); assert.ok(bell.text.includes('Kyber ' + v) && bell.en.includes('Kyber ' + v)); assert.equal(bell.href, '/blog?c=1'); assert.equal(bell.v, v);
  assert.equal((await t.json('/api/changelog')).data[0].v, v); assert.ok((await t.json('/api/settings/public')).data.cl_latest >= at);
});
