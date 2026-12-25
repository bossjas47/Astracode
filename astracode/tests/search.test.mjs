// ตัวค้นเว็บของเราเอง: อ่าน robots/sitemap/หน้าเว็บ, คลัง, ตัวเก็บ, การตอบคำค้น และการต่อเข้ากับแชต/API · ไม่แตะเว็บจริงและไม่เรียกโมเดล
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeWeb, makeEnv, makeIndex, sha } from './helpers.mjs';
import * as W from '../src/webtext.js';
import { crawlCron, crawlTick, decodeBody, docRow, junk, mergeMaps, nextMap, otherLang, toDoc } from '../src/searchbot.js';
import { domainOf, siteTag } from '../src/searchindex.js';
import { SEED_VER, seedHosts } from '../src/searchseeds.js';
import { ownSearch, rank, spanOf } from '../src/search.js';
import { dateIn, goldRows, liveFacts, placeIn, thDay } from '../src/searchlive.js';

const DAY = 864e5, long = s => (s + ' ').repeat(12), page = (title, body, head = '') => `<!doctype html><html lang="th"><head><title>${title}</title>${head}</head><body><nav><a href="/">หน้าแรก</a></nav><article><h1>${title}</h1>${body}</article></body></html>`;
const ask = (call, q, o = {}) => { const Q = W.parseQuery(q); return call('find', { terms: Q.hard.map(({ w, alt }) => ({ w, alt })), pairs: Q.pairs, ...o }); }; // ถามคลังแบบเดียวกับที่ ownSearch ถาม
const quiet = async f => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };

test('robots.txt: longest rule wins, crawl delay, sitemaps, and sites that say no to AI search', () => {
  const R = W.parseRobots('User-agent: *\nDisallow: /private\nAllow: /private/open\nDisallow: /*.pdf$\nCrawl-delay: 3\nSitemap: https://a.th/s.xml');
  assert.equal(R.delay, 3000); assert.deepEqual(R.maps, ['https://a.th/s.xml']); assert.equal(R.no, false);
  for (const [p, ok] of [['/', 1], ['/private/x', 0], ['/private/open/1', 1], ['/a.pdf', 0], ['/a.pdf?x=1', 1]]) assert.equal(W.robotsAllow(R.rules, p), !!ok, p);
  assert.equal(W.robotsAllow(W.parseRobots('User-agent: KyberBot\nDisallow: /\n\nUser-agent: *\nAllow: /').rules, '/x'), false, 'our own name comes before *');
  assert.equal(W.robotsAllow(W.parseRobots('User-agent: Googlebot\nDisallow: /').rules, '/x'), true, 'rules for others are not ours');
  assert.equal(W.parseRobots('User-agent: *\nContent-Signal: search=yes, ai-train=no\nAllow: /').no, false); assert.equal(W.parseRobots('User-agent: *\nContent-Signal: ai-input=no\nAllow: /').no, true);
  assert.equal(W.parseRobots('User-agent: OAI-SearchBot\nUser-agent: PerplexityBot\nDisallow: /').no, true, 'a site that shuts out AI search robots means us too');
});

test('sitemaps, feeds, llms.txt and dates, Thai years included', () => {
  const s = W.parseSitemap('<urlset><url><loc>https://a.th/1?a=1&amp;b=2</loc><lastmod>2026-12-01</lastmod></url><url><loc>https://a.th/2</loc></url></urlset>');
  assert.deepEqual(s.urls.map(x => x.url), ['https://a.th/1?a=1&b=2', 'https://a.th/2']); assert.equal(s.urls[0].at, Date.parse('2026-12-01'));
  assert.equal(W.parseSitemap('<sitemapindex><sitemap><loc>https://a.th/x.xml</loc></sitemap></sitemapindex>').maps[0].url, 'https://a.th/x.xml');
  const f = W.parseFeed('<rss><channel><item><title><![CDATA[ข่าว &amp; เรื่องใหม่]]></title><link>https://a.th/n1</link><pubDate>Thu, 24 Dec 2026 08:00:00 +0700</pubDate></item></channel></rss>');
  assert.equal(f[0].title, 'ข่าว & เรื่องใหม่'); assert.equal(f[0].at, Date.parse('2026-12-24T01:00:00Z'));
  assert.deepEqual(W.parseLlms('- [Routing](/docs/routing.md): how pages map\n- not a link', 'https://d.dev').map(x => [x.url, x.lead]), [['https://d.dev/docs/routing.md', 'how pages map']]);
  assert.equal(new Date(W.parseDate('2569-12-24T00:00:00Z')).getUTCFullYear(), 2026);
});

test('addresses: tracking dropped, one page has one number, nothing points inside a private network', () => {
  assert.equal(W.cleanUrl('/a?utm_source=x&id=3#top', 'https://www.a.th/b'), 'https://www.a.th/a?id=3');
  for (const u of ['http://127.0.0.1/', 'http://localhost/', 'https://a.th:8443/', 'https://u:p@a.th/', 'ftp://a.th/', 'http://db.internal/']) assert.equal(W.cleanUrl(u), '', u);
  assert.equal(W.pageId('https://www.a.th/x/'), W.pageId('http://a.th/x')); assert.notEqual(W.pageId('https://a.th/x?id=1'), W.pageId('https://a.th/x?id=2'));
  for (const u of ['https://a.th/tag/x', 'https://a.th/a.jpg', 'https://a.th/?s=x', 'https://a.th/login']) assert.equal(W.pageLike(u), false, u); assert.equal(W.pageLike('https://a.th/article/5'), true);
  assert.equal(otherLang('https://d.dev/ja/docs'), true); assert.equal(otherLang('https://d.dev/th/docs'), false); assert.equal(otherLang('https://d.dev/docs/id'), true); assert.equal(otherLang('https://www.a.th/x'), false);
  assert.equal(domainOf('www.a.co.th'), 'a.co.th'); assert.equal(domainOf('docs.a.com'), 'a.com'); assert.equal(siteTag('www.a.co.th'), 'sa_co_th');
});

test('a page becomes its title, date and main text: menus and scripts out, code and tables kept, old Thai encodings read', () => {
  const html = page('วิธีต่อใบขับขี่ - เว็บขนส่ง', `<script>var a=1</script><ul>${'<li><a href="/m">เมนู</a></li>'.repeat(8)}</ul><p>${long('เตรียมบัตรประชาชนและใบรับรองแพทย์')}</p><table><tr><td>ค่าธรรมเนียม</td><td>505 บาท</td></tr></table><pre><code>npm i\nnpm start</code></pre>`, '<meta property="og:site_name" content="เว็บขนส่ง"><meta property="article:published_time" content="2026-12-01T00:00:00Z"><link rel="canonical" href="/license">');
  const f = W.pageFacts(html, 'https://a.go.th/license?x=1'); assert.equal(f.title, 'วิธีต่อใบขับขี่'); assert.equal(f.lang, 'th'); assert.equal(f.canon, 'https://a.go.th/license'); assert.equal(f.pub, Date.parse('2026-12-01'));
  assert.match(f.text, /ค่าธรรมเนียม \| 505 บาท/); assert.match(f.text, /```\nnpm i\nnpm start\n```/); assert.doesNotMatch(f.text, /var a|เมนู/);
  assert.equal(W.pageFacts(page('x', 'y', '<meta name="robots" content="noindex,follow">')).noindex, true); assert.equal(W.pageFacts(page('x', 'y', '<meta name="kyberbot" content="noindex">')).noindex, true);
  const tis = Uint8Array.from([0xCA, 0xC7, 0xD1, 0xCA, 0xB4, 0xD5]); assert.equal(decodeBody(tis, 'text/html; charset=tis-620'), 'สวัสดี'); assert.equal(decodeBody(new TextEncoder().encode('สวัสดี'), 'text/html; charset=windows-874'), 'สวัสดี', 'a page that names the wrong encoding');
});

test('words: Thai is split the same way when stored and when asked, numbers and versions stay whole', () => {
  assert.deepEqual(W.words('ราคาทอง 58,500 บาท'), ['ราคา', 'ทอง', '58500', 'บาท']); assert.match(W.normText('25 ธ.ค. 69'), /25 ธันวาคม 2569/); assert.match(W.indexText('Next.js 16.5.3'), /nextjs next 16_5_3 16_5 16/);
  const Q = W.parseQuery('ต่อใบขับขี่ 2570 ใช้เอกสารอะไรบ้าง'); assert.ok(Q.hard.some(t => t.w === '2570' && t.alt.includes('2027'))); assert.ok(!Q.hard.some(t => /^(อะไร|บ้าง|ต่อ)$/.test(t.w))); assert.ok(Q.pairs.length >= 1, 'words written together are kept as pairs');
  assert.deepEqual(W.parseQuery('site:www.a.th ราคา').site, ['a.th']); assert.equal(spanOf(W.parseQuery('ข่าววันนี้')), 3); assert.equal(spanOf(W.parseQuery('สูตรผัดกะเพรา')), 0);
});

test('passages: the part that answers comes out, not the top of the page', () => {
  const text = `${long('บทนำทั่วไปเกี่ยวกับเว็บไซต์')}\n## เวลาทำการ\n${long('เปิดจันทร์ถึงศุกร์')}\n## ค่าธรรมเนียมหนังสือเดินทาง\nหนังสือเดินทางเล่ม 5 ปี ค่าธรรมเนียม 1,000 บาท และเล่ม 10 ปี 1,500 บาท\n## ติดต่อ\n${long('โทรศัพท์')}`, Q = W.parseQuery('ค่าธรรมเนียมหนังสือเดินทาง เท่าไหร่');
  const x = W.passages(text, Q, { max: 300 }); assert.match(x.text, /1,000 บาท/); assert.ok(x.best > .8); assert.ok(W.passages(long('เรื่องอื่น'), Q).best < .2);
});

test('index: pages in, found by words, by day and by site; the same page replaces itself; a vanished page leaves', async () => {
  const { call } = await makeIndex(), now = Date.now(); await call('seed', { hosts: [{ name: 'www.a.go.th', kind: 'gov', w: .9, cap: 50 }, { name: 'b.dev', kind: 'code', w: .8, cap: 50 }], ver: 'v1' });
  const row = (host, url, title, text, at = 0) => ({ host, ...docRow(url, { title, text, at, th: /[ก-๙]/.test(title), kind: host === 'b.dev' ? 'code' : 'gov', host, now }) });
  const docs = [row('www.a.go.th', 'https://www.a.go.th/1', 'ต่อใบขับขี่ ใช้เอกสารอะไร', 'บัตรประชาชน ใบรับรองแพทย์'), row('www.a.go.th', 'https://www.a.go.th/2', 'ประกาศวันหยุด', 'ธนาคารหยุด', now - DAY), row('b.dev', 'https://b.dev/cors', 'Fix CORS errors', 'Access-Control-Allow-Origin header'), row('none.th', 'https://none.th/x', 'ไม่มีเว็บนี้ในรายชื่อ', 'x')];
  assert.equal((await call('bulk', { docs })).put, 3, 'only pages of known sites'); assert.equal((await call('bulk', { docs })).put, 0, 'a second import adds nothing');
  const find = (q, o) => ask(call, q, o);
  assert.equal((await find('เอกสารต่อใบขับขี่')).hits[0].url, 'https://www.a.go.th/1'); assert.equal((await find('CORS')).hits[0].kind, 'code'); assert.equal((await find('CORS', { sites: ['a.go.th'] })).hits.length, 0);
  assert.equal((await find('วันหยุด', { days: 3 })).hits[0].step, 'new'); assert.equal((await find('คำที่ไม่มีเลยแน่ๆ zzzz')).hits.filter(h => h.cov > .9).length, 0);
  assert.equal((await call('gone', { uids: [W.pageId('https://b.dev/cors')] })).n, 1); assert.equal((await find('CORS')).hits.length, 0);
  assert.deepEqual((s => [s.hosts, s.docs, s.seed])(await call('stats')), [2, 3, 'v1']); await call('sethost', { name: 'www.a.go.th', st: 'off' }); assert.equal((await find('เอกสารต่อใบขับขี่')).hits.length, 0, 'a site that is turned off leaves the results at once');
  await call('lease', {}); assert.equal((await call('hosts', { q: 'a.go.th' })).hosts[0].n, 0, 'and its pages are cleared');
});

test('index: one site is in one pair of hands, one owner has two sites at most, and a site with pages waiting comes back soon', async () => {
  const { call } = await makeIndex(), now = Date.now(); await call('seed', { hosts: ['a.com', 's1.b.com', 's2.b.com', 's3.b.com'].map(name => ({ name, kind: 'th' })) });
  const L = await call('lease', { n: 10, now }); assert.deepEqual(L.hosts.map(h => h.name).sort(), ['a.com', 's1.b.com', 's2.b.com']); assert.equal((await call('lease', { n: 10, now })).hosts.length, 0, 'leased sites are not given out again');
  const a = L.hosts.find(h => h.name === 'a.com'), urls = [1, 2, 3].map(i => [W.pageId('https://a.com/' + i), 'https://a.com/' + i, 0, i]); assert.equal((await call('plan', { h: a.id, urls })).added, 3); assert.equal((await call('plan', { h: a.id, urls })).added, 0);
  await call('save', { done: [{ id: a.id, js: {}, due: now + 3 * DAY }], drop: [[a.id, 1, urls[0][0], 60]], now }); const b = await call('lease', { n: 10, now: now + 100e3 }); assert.equal(b.hosts.find(h => h.name === 'a.com')?.urls.length, 2, 'back after 90 seconds because two pages wait');
  assert.equal((await call('plan', { h: a.id, urls })).known, 1, 'a dropped page is not queued again');
  await call('save', { done: [{ id: a.id, js: {}, st: 'blocked', why: 'robots 403', due: now + 30 * DAY }], now }); assert.ok(!(await call('lease', { n: 10, now: now + 20 * DAY })).hosts.some(h => h.id === a.id)); assert.ok((await call('lease', { n: 10, now: now + 31 * DAY })).hosts.some(h => h.id === a.id), 'asked again after its rest');
});

test('collector: reads what robots.txt allows, says who it is, keeps the good pages and leaves the rest', async () => {
  const x = await makeIndex(), now = new Date().toISOString(), art = (t, extra = '') => page(t, `<p>${long(t + ' รายละเอียดของเรื่องนี้')}</p>`, extra);
  await x.call('seed', { hosts: [{ name: 'news.th', kind: 'news', w: .6, cap: 100 }, { name: 'shut.th', kind: 'th' }, { name: 'no.th', kind: 'th' }], ver: SEED_VER });
  const web = fakeWeb({
    'https://news.th/robots.txt': 'User-agent: *\nDisallow: /secret\nSitemap: https://news.th/map.xml', 'https://news.th/': page('ข่าวไทย', `<p>${long('หน้าแรกของเว็บข่าว')}</p>`, '<link rel="alternate" type="application/rss+xml" href="/feed">'),
    'https://news.th/feed': [200, 'application/rss+xml', `<rss><channel><item><title>น้ำท่วมภาคใต้</title><link>https://news.th/flood</link><pubDate>${now}</pubDate></item></channel></rss>`],
    'https://news.th/map.xml': [200, 'application/xml', '<urlset>' + ['flood', 'secret/plan', 'hidden', 'bet', 'thin', 'lost'].map(p => `<url><loc>https://news.th/${p}</loc></url>`).join('') + '</urlset>'],
    'https://news.th/flood': art('น้ำท่วมภาคใต้วันนี้'), 'https://news.th/secret/plan': art('ห้ามอ่าน'), 'https://news.th/hidden': art('หน้าซ่อน', '<meta name="robots" content="noindex">'), 'https://news.th/bet': art('บาคาร่าออนไลน์ เว็บตรง'), 'https://news.th/thin': page('สั้น', 'x'),
    'https://shut.th/robots.txt': [403, 'text/html', 'no'], 'https://no.th/robots.txt': 'User-agent: *\nContent-Signal: ai-input=no\nAllow: /',
  });
  try {
    const r = await crawlTick(x.env, { ms: 9000, lanes: 3, n: 5, gap: 1 }); assert.equal(r.hosts, 3); const urls = web.urls();
    assert.ok(!urls.includes('https://news.th/secret/plan')); assert.deepEqual(urls.filter(u => /shut|no\.th/.test(u)).sort(), ['https://no.th/robots.txt', 'https://shut.th/robots.txt'], 'a closed door is not tried again'); assert.equal(new Set(urls).size, urls.length, 'nothing is asked twice');
    assert.ok(web.hits.every(h => /KyberBot\/1\.0; \+https:\/\/kyber\.hypatir\.dev\/bot/.test(h.ua)));
    assert.deepEqual(x.db.prepare('SELECT url FROM doc ORDER BY url').all().map(d => d.url), ['https://news.th/', 'https://news.th/flood']); assert.deepEqual(x.db.prepare("SELECT name,st FROM host WHERE st<>'' ORDER BY name").all().map(Object.values), [['no.th', 'asked'], ['shut.th', 'blocked']]);
    const f = await ask(x.call, 'น้ำท่วม', { days: 3 }); assert.equal(f.hits[0].title, 'น้ำท่วมภาคใต้วันนี้');
  } finally { web.end(); }
});

test('collector: when robots.txt changes, pages it now forbids leave the index, and a site that shuts the door leaves the results', async () => {
  const x = await makeIndex(), art = t => page(t, `<p>${long(t + ' รายละเอียดของเรื่องนี้')}</p>`), docs = ['open', 'closed/a', 'closed/b'].map(p => ({ host: 'a.th', ...docRow('https://a.th/' + p, { title: 'กล้วยไม้ ' + p, text: 'กล้วยไม้', th: true }) }));
  await x.call('seed', { hosts: [{ name: 'a.th', kind: 'th' }], ver: SEED_VER }); await x.call('bulk', { docs }); let robots = 'User-agent: *\nDisallow: /closed/';
  const web = fakeWeb({ 'https://a.th/robots.txt': () => (robots ? new Response(robots, { headers: { 'content-type': 'text/plain' } }) : new Response('', { status: 403 })), 'https://a.th/': art('หน้าแรก') }), find = async () => (await ask(x.call, 'กล้วยไม้')).hits.map(h => h.url).sort();
  try {
    assert.equal((await find()).length, 3); await crawlTick(x.env, { ms: 7000, lanes: 1, n: 3, gap: 1 }); assert.deepEqual(await find(), ['https://a.th/open']);
    const h = x.db.prepare('SELECT * FROM host').get(); assert.ok(h.due <= Date.now() + DAY, 'every site is looked at again within a day'); robots = ''; x.db.prepare("UPDATE host SET due=0, js=json_set(js,'$.rt',1)").run();
    await crawlTick(x.env, { ms: 7000, lanes: 1, n: 3, gap: 1 }); assert.equal(x.db.prepare('SELECT st FROM host').get().st, 'blocked'); assert.deepEqual(await find(), []); assert.equal(x.db.prepare('SELECT count(*) n FROM doc').get().n, 2, 'kept, in case the site opens again');
  } finally { web.end(); }
});

test('collector: a site that is down waits longer each time, and one that says slow down is left alone', async () => {
  const x = await makeIndex(); await x.call('seed', { hosts: [{ name: 'down.th', kind: 'th' }, { name: 'busy.th', kind: 'th' }], ver: SEED_VER }); let busy = 0;
  const web = fakeWeb({ 'https://down.th/robots.txt': () => { throw new TypeError('connect ECONNREFUSED'); }, 'https://busy.th/robots.txt': 'User-agent: *\nAllow: /', 'https://busy.th/': page('งานยุ่ง', `<p>${long('หน้าแรก')}</p><a href="/a">ก</a><a href="/b">ข</a>`), 'https://busy.th/a': () => { busy++; return new Response('', { status: 429, headers: { 'retry-after': '7200' } }); }, 'https://busy.th/b': () => { busy++; return new Response('', { status: 429, headers: { 'retry-after': '7200' } }); } });
  try { await crawlTick(x.env, { ms: 8000, lanes: 2, n: 5, gap: 1 }); } finally { web.end(); }
  const h = Object.fromEntries(x.db.prepare('SELECT * FROM host').all().map(r => [r.name, r])); assert.equal(h['down.th'].fail, 1); assert.ok(h['down.th'].due > Date.now() + 2 * 36e5); assert.equal(busy, 1); assert.ok(h['busy.th'].due > Date.now() + 1.9 * 36e5, 'waits as long as the site asked');
});

test('collector parts: junk names, pages not worth keeping, sitemap order, site list', () => {
  assert.equal(junk('สล็อตเว็บตรง แตกง่าย'), true); assert.equal(junk('ประวัติศาสตร์สโลวาเกีย'), false);
  assert.equal(toDoc('https://a.th/x', page('404 Not Found', long('x'))).no, 'title'); assert.equal(toDoc('https://a.th/x', page('Página', `<p>${long('hola mundo del texto')}</p>`).replace('lang="th"', 'lang="es"')).no, 'lang');
  const m = mergeMaps([], [['https://a.com/old.xml', 1], ['https://a.com/new.xml', 9], ['https://a.com/th/s.xml', 0]], 'th'); assert.equal(m[0][0], 'https://a.com/th/s.xml'); assert.equal(m[1][0], 'https://a.com/new.xml'); assert.equal(nextMap({ maps: [['u', 5, 9, 0, 0]] }, 'th', 10), undefined);
  const list = seedHosts(); assert.ok(list.length > 5000); assert.equal(new Set(list.map(h => h.name)).size, list.length); assert.ok(list.every(h => /^[a-z0-9.-]+$/.test(h.name) && ['code', 'news', 'gov', 'th'].includes(h.kind) && h.cap > 0 && h.w > 0 && h.w <= 1)); assert.ok(!list.some(h => /^(www\.)?(stackoverflow|google|bing|facebook)\.com$|^news\.google/.test(h.name)), 'never the search engines, and never a site that forbids robots');
});

test('minute job: starts as many collectors as the setting says, none when it is 0', async () => {
  const x = await makeIndex(), t = await makeEnv({ SEARCHIDX: x.ns }), run = async v => { x.asked.length = 0; t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('search_bots',?)").run(v); await crawlCron(t.env); return x.asked.filter(a => /crawl/.test(a)); };
  await x.call('seed', { hosts: [], ver: SEED_VER }); assert.deepEqual(await run('2'), ['bot1/crawl', 'bot2/crawl']); assert.deepEqual(await run('0'), []); assert.deepEqual(await run(''), ['bot1/crawl']); assert.equal(await crawlCron({ DB: t.env.DB }), null);
  const cfg = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8') + readFileSync(new URL('../wrangler.cloud.extra.toml', import.meta.url), 'utf8'), w = readFileSync(new URL('../src/worker.js', import.meta.url), 'utf8');
  for (const c of [...cfg.matchAll(/new_sqlite_classes = \["(\w+)"\]/g)].map(m => m[1])) assert.match(w, new RegExp(`export \\{ ${c} \\}`)); const crons = /crons = (\[.*?\])/.exec(cfg)[1]; assert.match(crons, /"\* \* \* \* \*"/); assert.match(w, /ev\.cron === '\* \* \* \* \*' \?/, 'the minute job must not fall through to the hourly one');
});

const filled = async (docs, hosts) => { const x = await makeIndex(); await x.call('seed', { hosts: hosts || [...new Set(docs.map(d => new URL(d[0]).hostname))].map(name => ({ name, kind: /dev$/.test(name) ? 'code' : 'th', w: .6, cap: 99 })) }); await x.call('bulk', { docs: docs.map(([url, title, text, at]) => ({ host: new URL(url).hostname, ...docRow(url, { title, text, at, th: /[ก-๙]/.test(title), kind: /dev/.test(url) ? 'code' : 'th' }) })) }); return x; };

test('own search: opens the pages now, returns the passage with the answer, drops a page that is gone', async () => {
  const body = `${long('เกริ่นนำ')}</p><h2>ค่าธรรมเนียมหนังสือเดินทาง</h2><p>เล่ม 5 ปี 1,000 บาท เล่ม 10 ปี 1,500 บาท</p><p>${long('ข้อมูลอื่น')}`;
  const x = await filled([['https://a.go.th/passport', 'ค่าธรรมเนียมหนังสือเดินทาง', 'อัตราค่าธรรมเนียมหนังสือเดินทาง'], ['https://b.th/gone', 'ค่าธรรมเนียมหนังสือเดินทาง ปีเก่า', 'หนังสือเดินทาง 500 บาท'], ['https://c.th/cafe', 'ร้านกาแฟในน่าน', 'กาแฟ']]);
  const web = fakeWeb({ 'https://a.go.th/passport': page('ค่าธรรมเนียมหนังสือเดินทาง', `<p>${body}</p>`) });
  try {
    const r = await quiet(() => ownSearch(x.env, 'ค่าธรรมเนียมหนังสือเดินทาง เท่าไหร่')); assert.equal(r.weak, false); assert.equal(r.results[0].url, 'https://a.go.th/passport'); assert.match(r.results[0].content, /1,000 บาท/); assert.ok(!r.results.some(z => /gone/.test(z.url)));
    await new Promise(f => setTimeout(f, 20)); assert.equal(x.db.prepare("SELECT count(*) n FROM doc WHERE url LIKE '%gone'").get().n, 0, 'the index forgets the page too');
    assert.equal((await quiet(() => ownSearch(x.env, 'เครื่องยนต์จรวดเชื้อเพลิงเหลว'))).weak, true);
  } finally { web.end(); }
});

test('own search: the index restarting during a release costs one more try, not the answer', async () => {
  const x = await filled([['https://a.th/orchid', 'วิธีปลูกกล้วยไม้', 'รดน้ำกล้วยไม้ทุกเช้า']]); let n = 0; const get = x.ns.get, web = fakeWeb({ 'https://a.th/orchid': page('วิธีปลูกกล้วยไม้', `<p>${long('รดน้ำกล้วยไม้ทุกเช้า')}</p>`) }); x.ns.get = id => (n++ ? get(id) : { fetch: async () => { throw new Error('Durable Object reset because its code was updated.'); } });
  try { const r = await quiet(() => ownSearch(x.env, 'วิธีปลูกกล้วยไม้')); assert.equal(n, 2); assert.equal(r.results[0].url, 'https://a.th/orchid'); } finally { web.end(); }
});

test('own search: an index that is down is an outage, not an empty answer', async () => {
  const web = fakeWeb({}); try { const r = await quiet(() => ownSearch({}, 'ร้านกาแฟน่าน', { call: async () => { throw new Error('index find: no such table "ลับ"'); } })); assert.match(r.down, /^index index find: no such table "…"$/); assert.equal(r.results.length, 0); } finally { web.end(); }
});

test('ranking: a fresh page wins when the question is about today, a code site wins for code', () => {
  const now = Date.now(), h = (url, title, o) => ({ url, title, lead: '', at: 0, th: 1, kind: 'th', w: .5, s: 5, cov: 1, ...o }), Q = W.parseQuery('ข่าวน้ำท่วมวันนี้');
  assert.match(rank([h('https://a.th/old', 'ข่าวน้ำท่วม ปี 2554', { at: now - 5000 * DAY }), h('https://b.th/new', 'ข่าวน้ำท่วมล่าสุด', { at: now - 36e5 })], Q, {}, now)[0].url, /new/);
  assert.match(rank([h('https://a.th/x', 'docker compose healthcheck'), h('https://d.dev/x', 'Docker Compose healthcheck reference', { kind: 'code' })], W.parseQuery('docker compose healthcheck'), {}, now)[0].url, /d\.dev/);
});

test('live sources: gold, exchange rate and software versions come from their owners', async () => {
  assert.equal(thDay(Date.parse('2026-12-24T17:30:00Z')), '25 ธันวาคม 2569'); assert.deepEqual(dateIn('หวยงวด 16 ธ.ค. 69'), { d: 16, m: 12, y: 2026 }); assert.equal(placeIn('พรุ่งนี้เชียงใหม่ฝนตกไหม')[0], 'เชียงใหม่');
  assert.equal(goldRows('25/12/2569 09:05 | 1 | 58,300.00 | 58,500.00 | 57,128.00 | 59,300.00 | 4,480.00 | 31.10 | +50')[0][4], '58,500.00');
  const web = fakeWeb({ 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml': [200, 'text/xml', "<Cube time='2026-12-24'><Cube currency='USD' rate='1.25'/><Cube currency='THB' rate='40'/></Cube>"], 'https://endoflife.date/api/nodejs.json': [200, 'application/json', JSON.stringify([{ cycle: '26', latest: '26.3.0', releaseDate: '2026-04-21', eol: '2029-04-30' }])] });
  try { const [f] = await liveFacts(W.parseQuery('1 ดอลลาร์ กี่บาท')); assert.match(f.content, /1 USD \(ดอลลาร์สหรัฐ\) = 32\.00 บาท/); const [v] = await liveFacts(W.parseQuery('Node.js latest version')); assert.match(v.content, /26: latest 26\.3\.0/); assert.equal((await quiet(() => liveFacts(W.parseQuery('ราคาทองวันนี้')))).length, 0, 'a source that fails is skipped'); } finally { web.end(); }
});

test('chat and API search: ours first and free, the outside reserve only when ours is weak and it still has credit', async () => {
  const x = await filled([['https://a.go.th/wage', 'ค่าแรงขั้นต่ำ 2570', 'ค่าแรงขั้นต่ำเชียงใหม่ 380 บาท']]), t = await makeEnv({ SEARCHIDX: x.ns, TAVILY_KEY: 'k' }); let paid = 0, credit = true;
  const web = fakeWeb({ 'https://a.go.th/wage': page('ค่าแรงขั้นต่ำ 2570', `<p>${long('ค่าแรงขั้นต่ำเชียงใหม่ 380 บาทต่อวัน')}</p>`), 'https://api.tavily.com/search': () => { paid++; return credit ? Response.json({ results: [{ title: 'สำรอง', url: 'https://out.example/1', content: 'จากทางสำรอง' }] }) : new Response('{}', { status: 432 }); } }), { webSearch, resultText, canSearch } = await import('../src/ai.js');
  try {
    const a = await quiet(() => webSearch(t.env, 'ค่าแรงขั้นต่ำ 2570 เชียงใหม่', false, { uid: 7, src: 'chat' })); assert.match(a[0].content, /380 บาท/); assert.equal(paid, 0); assert.ok(!a.weak);
    assert.deepEqual(t.DB.raw.prepare("SELECT user_id,kind,cost,substr(ref,1,6) r FROM tool_usage").all().map(Object.values), [[7, 'search', 0, 'own/ok']]);
    const b = await quiet(() => webSearch(t.env, 'เครื่องยนต์จรวดเชื้อเพลิงเหลว')); assert.equal(paid, 1); assert.equal(b[0].url, 'https://out.example/1');
    credit = false; const c = await quiet(() => webSearch(t.env, 'ค่าแรงดึงดูดดาวพุธ')); assert.equal(paid, 2); assert.ok(!c.down, 'our own system answered, so this is not an outage'); if (c.length) { assert.equal(c.weak, true); assert.match(resultText(c), /^\(None of these pages clearly matches/); }
    await quiet(() => webSearch(t.env, 'ค่าแรงดึงดูดดาวอังคาร')); assert.equal(paid, 2, 'the empty reserve rests for an hour'); assert.equal(t.DB.raw.prepare("SELECT count(*) n FROM events WHERE kind='notify'").get().n, 0, 'an empty reserve is not worth waking the admin');
    t.DB.raw.exec("INSERT OR REPLACE INTO settings VALUES ('search_enabled','0')"); assert.equal(await canSearch(t.env), false); assert.deepEqual([...await webSearch(t.env, 'ค่าแรงขั้นต่ำ')], []); assert.equal(await canSearch({ DB: t.env.DB }), false);
  } finally { web.end(); }
});

test('chat and API search: when the index is down and there is no reserve, everyone hears it is an outage', async () => {
  const t = await makeEnv({ SEARCHIDX: { idFromName: n => n, get: () => ({ fetch: async () => { throw new Error('object reset'); } }) } }), web = fakeWeb({}), { webSearch } = await import('../src/ai.js');
  try { const r = await quiet(() => webSearch(t.env, 'ร้านกาแฟน่าน')); assert.equal(r.down, true); assert.match(t.DB.raw.prepare("SELECT detail FROM events WHERE kind='search_fail'").get().detail, /^own index object reset/); } finally { web.end(); }
});

test('probe route: does not exist without a token that is still valid', async () => {
  const x = await filled([['https://a.go.th/wage', 'ค่าแรงขั้นต่ำ 2570', 'ค่าแรงขั้นต่ำ']]), t = await makeEnv({ SEARCHIDX: x.ns }), ask = (tok, body) => t.json('/api/search-probe', { method: 'POST', headers: tok ? { 'x-search-token': tok } : {}, body });
  assert.equal((await ask('abc', { op: 'stats' })).status, 404); const set = async (tok, exp) => t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('search_token',?)").run(await sha(tok) + ':' + exp);
  await set('abc', Date.now() - 1); assert.equal((await ask('abc', { op: 'stats' })).status, 404); await set('abc', Date.now() + 6e4); assert.equal((await ask('', { op: 'stats' })).status, 404); assert.equal((await ask('abd', { op: 'stats' })).status, 404);
  assert.equal((await ask('abc', { op: 'stats' })).data.docs, 1); assert.equal((await ask('abc', { op: 'drop table' })).status, 400); assert.equal((await t.json('/api/search-probe')).status, 401, 'opened as a page it is like any unknown address');
});
