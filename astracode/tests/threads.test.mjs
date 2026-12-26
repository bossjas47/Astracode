// อ่านกระทู้ทั้งกระทู้จาก API สาธารณะ และค้นหาคนที่เคยคุยเรื่องเดียวกัน (ไม่ออกเน็ตจริง)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseQuery } from '../src/webtext.js';
import { TALK, plain, readThread, shutSite, talkWords, talks, threadNote, threadOf, threadShut } from '../src/threads.js';
import { noPage, readLinks } from '../src/ai.js';

const net = map => { const seen = [], old = globalThis.fetch; globalThis.fetch = async u => { u = String(u); seen.push(u); const k = Object.keys(map).find(x => u.includes(x)); return k ? new Response(JSON.stringify(typeof map[k] === 'function' ? map[k](u) : map[k]), { status: 200 }) : new Response('{}', { status: 404 }); }; return { seen, off: () => { globalThis.fetch = old; } }; };
const kind = u => { const t = threadOf(u); return t ? [t.site, t.id || t.answer].join(':') : null; };

test('a link to a discussion is recognised, an ordinary page is not', () => {
  assert.equal(kind('https://news.ycombinator.com/item?id=12'), 'hn:12'); assert.equal(kind('https://news.ycombinator.com/newest'), null);
  assert.equal(kind('https://stackoverflow.com/questions/77/how-to'), 'se:77'); assert.equal(kind('https://stackoverflow.com/a/99/5'), 'se:99'); assert.equal(threadOf('https://dba.stackexchange.com/q/5').at, 'dba'); assert.equal(kind('https://stackoverflow.com/tags'), null);
  assert.equal(kind('https://github.com/a/b/issues/3'), 'gh:3'); assert.equal(kind('https://github.com/a/b/pull/3/files'), null); assert.equal(kind('https://github.com/a/b'), null);
  assert.equal(kind('https://bsky.app/profile/x.example/post/3kab'), 'bsky:3kab'); assert.equal(kind('https://dev.to/ann/my-post-1a2b'), 'devto:my-post-1a2b');
  assert.equal(kind('https://community.example.com/t/how-to-do-it/123/7'), 'disc:123'); assert.equal(kind('https://forum.example.com/t/123'), 'disc:123'); assert.equal(kind('https://www.v2ex.com/t/9'), 'v2ex:9');
  assert.equal(kind('https://social.example/@ann/112233445566778899'), 'masto:112233445566778899'); assert.equal(kind('https://youtu.be/abcdefghijk'), 'yt:abcdefghijk'); assert.equal(kind('https://example.com/post/5'), null); assert.equal(kind('ftp://x/t/5'), null);
});
test('Hacker News: the whole tree of comments, in the order the site ranks them', async () => {
  const n = net({ 'algolia.com/api/v1/items/12': { title: 'A new database', author: 'ann', points: 90, created_at_i: 1700000000, url: 'https://db.example', children: [{ id: 1, author: 'bo', created_at_i: 1700000100, text: '<p>Slow for us.<p>See <a href="https://b.example/x">https://b.example/x</a>', children: [{ id: 3, author: 'cy', created_at_i: 1700000200, text: 'Which version?', children: [] }] }, { id: 2, author: 'di', created_at_i: 1700000300, text: 'We moved back after a <i>month</i>.', children: [] }] }, 'firebaseio.com': { kids: [2, 1], descendants: 3 } });
  try { const t = await readThread('https://news.ycombinator.com/item?id=12'); assert.equal(t.title, 'A new database'); assert.equal(t.n, 3); assert.match(t.text, /Links to: https:\/\/db\.example/); assert.ok(t.text.indexOf('We moved back after a month.') < t.text.indexOf('Slow for us.')); assert.match(t.text, /\n {2}\[cy · 2023-11-14\] Which version\?/); assert.match(t.text, /See https:\/\/b\.example\/x/); } finally { n.off(); }
});
test('Stack Exchange: accepted answer first, code kept, one call', async () => {
  const n = net({ '/questions/77': { items: [{ title: 'Why &quot;x&quot; fails', body: '<p>I ran</p><pre><code>a &lt; b\n  c</code></pre>', score: 5, creation_date: 1700000000, last_activity_date: 1700000000, tags: ['js'], owner: { display_name: 'Ann' }, answers: [{ score: 50, creation_date: 1700000000, body: '<p>Popular</p>', owner: { display_name: 'Bo' } }, { score: 9, is_accepted: true, creation_date: 1700000000, body: '<p>Use <code>y</code></p>', owner: { display_name: 'Cy' }, comments: [{ score: 4, creation_date: 1700000000, body: 'Works in v3', owner: { display_name: 'Di' } }] }] }] } });
  try { const t = await readThread('https://stackoverflow.com/questions/77/x'); assert.equal(t.title, 'Why "x" fails'); assert.match(t.text, /```\na < b\n {2}c\n```/); assert.ok(t.text.indexOf('Use `y`') < t.text.indexOf('Popular')); assert.match(t.text, /accepted answer\] Use/); assert.match(t.text, /\n {2}\[Di · \+4/); assert.equal(n.seen.length, 1); } finally { n.off(); }
});
test('forum built on Discourse: posts beyond the first page are fetched too', async () => {
  const post = i => ({ id: i, post_number: i, post_type: 1, username: 'u' + i, created_at: '2026-01-02T00:00:00Z', cooked: `<p>Post number ${i}</p>`, actions_summary: i === 30 ? [{ id: 2, count: 12 }] : [], accepted_answer: i === 25 }), ids = Array.from({ length: 45 }, (_, i) => i + 1);
  const n = net({ '/t/123/posts.json': u => ({ post_stream: { posts: [...u.matchAll(/post_ids\[\]=(\d+)/g)].map(m => post(+m[1])) } }), '/t/123.json': { title: 'Help', views: 7, posts_count: 45, created_at: '2026-01-01', last_posted_at: '2026-01-03', post_stream: { posts: ids.slice(0, 20).map(post), stream: ids } } });
  try { const t = await readThread('https://community.example.com/t/help/123'); assert.equal(t.n, 44); assert.match(t.text, /Post number 45/); assert.match(t.text, /\+12/); assert.ok(t.text.indexOf('Post number 25') < t.text.indexOf('Post number 2\n')); } finally { n.off(); }
});
test('a site that does not answer gives nothing, so the ordinary page is tried; sites that shut readers out are named', async () => {
  const n = net({}); try { assert.equal(await readThread('https://github.com/a/b/issues/3'), null); } finally { n.off(); }
  assert.match(shutSite('https://www.reddit.com/r/x/comments/1/y'), /^reddit\.com does not let/); assert.match(shutSite('https://x.com/a/status/1'), /paste/); assert.equal(shutSite('https://netflix.com/x'), ''); assert.equal(shutSite('https://example.com'), '');
});
test('a video link gives its title and says plainly that the content is unknown', async () => {
  const n = net({ 'youtube.com/oembed': { title: 'A talk', author_name: 'Ann', author_url: 'https://www.youtube.com/@ann' } });
  try { const t = await readThread('https://youtu.be/abcdefghijk'); assert.equal(t.title, 'A talk'); assert.match(t.text, /Do not describe what is said/); } finally { n.off(); }
});
test('questions about experience look for people who talked about it; other questions do not', async () => {
  for (const q of ['Zeta DB ดีไหม ใครเคยใช้', 'zeta vs yota', 'is zeta worth it', 'zeta รีวิว']) assert.ok(TALK.test(q), q); for (const q of ['how to install zeta', 'ราคาทองวันนี้', 'zeta pricing']) assert.ok(!TALK.test(q), q);
  assert.deepEqual(talkWords(parseQuery('Zeta DB 17 ดีไหม vs Yota reviews')), ['zeta', 'db', '17', 'yota']); assert.deepEqual(talkWords(parseQuery('ร้านกาแฟไหนดี 2026')), []);
  const n = net({ 'tags=story': { hits: [{ objectID: '5', title: 'Moving off Zeta DB', num_comments: 40, points: 9, created_at_i: 1780000000 }, { objectID: '6', title: 'Something else', num_comments: 400, created_at_i: 1780000000 }] }, 'story_5': { hits: [{ author: 'ann', created_at_i: 1780000000, comment_text: '<p>We ran Zeta DB for two years and the backups were the hard thing about it.</p>', parent_id: 5, story_id: 5 }] } });
  try { const r = await talks(parseQuery('Zeta DB ดีไหม'), { timeout: 2000 }); assert.equal(r.length, 1); assert.equal(r[0].url, 'https://news.ycombinator.com/item?id=5'); assert.match(r[0].content, /backups were the hard thing/); assert.equal(r[0].soft, 1); } finally { n.off(); }
});
test('plain text of a comment keeps lists, links and code', () => { assert.equal(plain('<p>Do <b>this</b>:</p><ul><li>one</li><li>two</li></ul><p><a href="https://a.example/b">the guide</a></p>'), 'Do this:\n\n- one\n- two\n\nthe guide (https://a.example/b)'); });
test('a discussion site that turns us away, or a discussion that is gone, is said plainly, and the busy site is left alone', async () => {
  const old = globalThis.fetch, seen = []; globalThis.fetch = async u => { seen.push(String(u)); return new Response('{}', { status: /busy\.example/.test(u) ? 429 : 404, headers: { 'retry-after': '120' } }); };
  try {
    const b = 'https://forum.busy.example/t/help/5', g = 'https://forum.gone.example/t/help/6'; assert.equal(threadNote(b), ''); assert.deepEqual(await readLinks(b), []); assert.ok(threadShut(b)); assert.match(noPage(b), /^forum\.busy\.example is turning our server away[^]*nothing from this discussion was read/); assert.equal(seen.length, 1, 'the ordinary page of a busy site is not tried');
    assert.deepEqual(await readLinks('https://forum.busy.example/t/other/7'), []); assert.equal(seen.length, 1, 'a busy site is not asked again at once'); assert.match(noPage('https://forum.busy.example/t/other/7'), /turning our server away/);
    assert.deepEqual(await readLinks(g), []); assert.match(noPage(g), /does not exist/); assert.match(noPage('https://example.com/page'), /could/);
  } finally { globalThis.fetch = old; }
});
