// อัปเดตที่ประกาศให้ลูกค้า (src/updates.js): ขึ้นครั้งเดียวต่อบัญชี อยู่ในกระดิ่งและหน้า "มีอะไรใหม่" และเขียนครบสองภาษา
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';
import { UPDATES, unseenUpdates, updateNotices } from '../src/updates.js';

const DAY = 864e5, TH = /[\u0e00-\u0e7f]/;

test('every update has a version, a date that is not in the future, and its details in Thai and English', () => {
  const vs = UPDATES.map(x => x.v); assert.equal(new Set(vs).size, vs.length, 'a version is used twice');
  UPDATES.forEach((x, i) => {
    assert.match(x.v, /^\d+(\.\d+){1,2}$/); assert.ok(x.at > 0 && x.at <= Date.now() + DAY, x.v + ': date');
    if (i) { const [a, b] = [vs[i - 1], x.v].map(v => v.split('.').map(Number)); assert.ok(a[0] > b[0] || a[0] === b[0] && (a[1] > b[1] || a[1] === b[1] && (a[2] || 0) > (b[2] || 0)), 'newest first'); assert.ok(UPDATES[i - 1].at > x.at); }
    assert.ok(x.d.length >= 1 && x.d.length <= 6, x.v + ': 1 to 6 points');
    for (const s of [x.t, ...x.d]) { assert.match(s.th, TH); assert.ok(s.en && !TH.test(s.en), s.en); assert.ok(s.th.length <= 180 && s.en.length <= 200, s.th); assert.ok(!/maxplus|aihub|router|provider|\p{Extended_Pictographic}|—/iu.test(s.th + s.en), s.th); }
  });
});

test('only updates newer than the account, at most three, and none that were seen', () => {
  const now = Date.now(), L = ['1.10', '1.9', '1.3', '1.2'].map((v, i) => ({ v, at: now - (i + 1) * DAY, t: { th: 'ก', en: 'a' }, d: [] })), u = (o = {}) => ({ created_at: 1, ...o });
  assert.deepEqual(unseenUpdates(u(), now, L).map(x => x.v), ['1.10', '1.9', '1.3']);
  assert.deepEqual(unseenUpdates(u({ prefs: '{"upd":"1.9"}' }), now, L).map(x => x.v), ['1.10'], '1.10 is newer than 1.9');
  assert.deepEqual(unseenUpdates(u({ created_at: now - 1.5 * DAY }), now, L).map(x => x.v), ['1.10'], 'a new customer does not get old news');
  assert.deepEqual(unseenUpdates(u({ prefs: 'broken' }), now + 40 * DAY, L), [], 'nothing older than 30 days');
  assert.equal(updateNotices(u({ prefs: '{"upd":"1.10"}' }), now, L).length, 4, 'the bell keeps what was already shown');
});

test('the window comes once per account, survives a change of answer style, and stays in the bell and the list', async () => {
  const t = await makeEnv(), u = await t.user(), v = UPDATES[0].v, me = async () => (await t.json('/api/me', { cookie: u.cookie })).data, put = body => t.json('/api/me', { method: 'PUT', cookie: u.cookie, body });
  const at = UPDATES[0].at; t.DB.raw.prepare('UPDATE users SET created_at=? WHERE id=?').run(at - DAY, u.id);
  assert.equal((await me()).updates[0].v, v);
  assert.equal((await put({ upd: '99.9' })).status, 400, 'an unknown version is refused'); assert.equal((await me()).updates[0].v, v);
  await put({ prefs: { tone: 'warm', name: 'มะลิ' } }); assert.equal((await put({ upd: v })).status, 200);
  let m = await me(); assert.deepEqual(m.updates, []); assert.equal(m.prefs.name, 'มะลิ', 'the answer style is kept'); assert.ok(!('upd' in m.prefs));
  await put({ prefs: { name: 'ฟ้า' } }); m = await me(); assert.deepEqual(m.updates, [], 'saving the style does not bring the window back'); assert.equal(m.prefs.name, 'ฟ้า');
  await put({ prefs: {} }); assert.deepEqual((await me()).updates, []);
  const bell = (await t.json('/api/notifications', { cookie: u.cookie })).data.find(n => n.kind === 'update'); assert.ok(bell.text.includes('Kyber ' + v) && bell.en.includes('Kyber ' + v)); assert.equal(bell.href, '/blog?c=1');
  assert.equal((await t.json('/api/changelog')).data[0].v, v); assert.ok((await t.json('/api/settings/public')).data.cl_latest >= at);
});
