// ตัวค้นเว็บของเราเอง: อ่าน robots/sitemap/หน้าเว็บ, คลัง, ตัวเก็บ, การตอบคำค้น และการต่อเข้ากับแชต/API · ไม่แตะเว็บจริงและไม่เรียกโมเดล
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeWeb, makeEnv, makeIndex, sha } from './helpers.mjs';
import * as W from '../src/webtext.js';
import { crawlCron, crawlTick, decodeBody, docRow, indexCall, junk, mergeMaps, nextMap, otherLang, outHosts, startPaths, toDoc } from '../src/searchbot.js';
import { domainOf, siteTag } from '../src/searchindex.js';
import { SEED_VER, seedHosts } from '../src/searchseeds.js';
import { KNOWN, TOP } from '../src/searchbrands.js';
import { partsOf, rareName, saysName, spell, splitName } from '../src/searchname.js';
import { anchors, isTop, namedSites, officialOf, searchBox, topSite, without } from '../src/searchsite.js';
import { ownSearch, owner, rank, spanOf } from '../src/search.js';
import { FIXED, LIVE, checkTicket, dateIn, goldRows, keepFacts, liveAsked, liveFacts, placeIn, thDay } from '../src/searchlive.js';
import { ensureToolCost } from '../src/toolcost.js';

const DAY = 864e5, long = s => (s + ' ').repeat(12), page = (title, body, head = '') => `<!doctype html><html lang="th"><head><title>${title}</title>${head}</head><body><nav><a href="/">หน้าแรก</a></nav><article><h1>${title}</h1>${body}</article></body></html>`;
const ask = (call, q, o = {}) => { const Q = W.parseQuery(q); return call('find', { terms: Q.hard.map(({ w, alt }) => ({ w, alt })), ...o }); }; // ถามคลังแบบเดียวกับที่ ownSearch ถาม
const quiet = async f => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };

test('robots.txt: longest rule wins, crawl delay, sitemaps, and sites that say no to AI search', () => {
  const R = W.parseRobots('User-agent: *\nDisallow: /private\nAllow: /private/open\nDisallow: /*.pdf$\nCrawl-delay: 3\nSitemap: https://a.th/s.xml');
  assert.equal(R.delay, 3000); assert.deepEqual(R.maps, ['https://a.th/s.xml']); assert.equal(R.no, false);
  for (const [p, ok] of [['/', 1], ['/private/x', 0], ['/private/open/1', 1], ['/a.pdf', 0], ['/a.pdf?x=1', 1]]) assert.equal(W.robotsAllow(R.rules, p), !!ok, p);
  assert.equal(W.robotsAllow(W.parseRobots('User-agent: KyberBot\nDisallow: /\n\nUser-agent: *\nAllow: /').rules, '/x'), false, 'our own name comes before *');
  assert.equal(W.robotsAllow(W.parseRobots('User-agent: Googlebot\nDisallow: /').rules, '/x'), true, 'rules for others are not ours');
  assert.equal(W.parseRobots('User-agent: *\nContent-Signal: search=yes, ai-train=no\nAllow: /').no, false); assert.equal(W.parseRobots('User-agent: *\nContent-Signal: ai-input=no\nAllow: /').no, true);
  assert.equal(W.parseRobots('User-agent: OAI-SearchBot\nUser-agent: PerplexityBot\nDisallow: /').no, true, 'a site that shuts out AI search robots means us too');
  assert.equal(W.parseRobots('Crawl-delay: 5\n\nUser-agent: *\nDisallow: /css/').delay, 5000, 'a delay written before any name is meant for everyone');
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
  assert.equal(domainOf('www.a.co.th'), 'a.co.th'); assert.equal(domainOf('docs.a.com'), 'a.com'); assert.equal(domainOf('www.ais.th'), 'ais.th'); assert.equal(domainOf('news.bbc.co.uk'), 'bbc.co.uk'); assert.equal(siteTag('www.a.co.th'), 'sa_co_th');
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

test('collector: when our own index is busy the pages already read are saved on a second try, and the site is not blamed', async () => {
  const x = await makeIndex(), w = fakeWeb({ 'https://a.th/robots.txt': [200, 'text/plain', 'User-agent: *\nAllow: /'], 'https://a.th/': page('หน้าแรก', `<p>${long('เนื้อหาหน้าแรกของเว็บนี้ยาวพอให้เก็บ')}</p><a href="/one">หน้าที่หนึ่ง</a>`), 'https://a.th/one': page('หน้าที่หนึ่ง', `<p>${long('เนื้อหาหน้าที่หนึ่งยาวพอให้เก็บไว้ในคลัง')}</p>`) });
  const busy = () => Object.assign(new Error('Durable Object is overloaded. Requests queued for too long.'), { overloaded: true }), run = call => quiet(() => crawlTick(x.env, { ms: 9000, lanes: 1, gap: 5, seed: false, call })), row = () => x.db.prepare("SELECT n,fail,why,due FROM host WHERE name='a.th'").get();
  try {
    await x.call('seed', { hosts: [{ name: 'a.th', kind: 'th', cap: 50 }] }); await run(async (p, b) => { if (p === 'plan') throw busy(); return x.call(p, b); });
    assert.deepEqual([row().fail, row().why], [0, '']); assert.ok(row().due < Date.now() + 6e5, 'back within minutes');
    x.db.exec('UPDATE host SET due=0, lease=0'); let no = 0; await run(async (p, b) => { if (p === 'save' && no++ % 2 === 0) throw busy(); return x.call(p, b); }); assert.ok(no >= 2); assert.ok((await x.call('stats', {})).docs >= 1, 'saved on the second try');
  } finally { w.end(); }
});

test('index under load: a lookup nobody waits for is skipped, one collector sends the new site list, rare words decide the order', async () => {
  const x = await makeIndex(), call = indexCall(x.env), row = (host, i, title, text, at = 0) => { const url = `https://${host}/${i}`; return { host, ...docRow(url, { title, text, at, th: true, kind: 'th', host, now: Date.now() }) }; };
  assert.equal((await call('stats', {}, 1000)).hosts, 0); assert.equal(await call('stats', {}, -5), null, 'the asker has given up: nothing is done');
  const first = await call('lease', { n: 5, ver: 'v2' }), second = await call('lease', { n: 5, ver: 'v2' }); assert.deepEqual([first.seed, first.hosts.length, second.seed], [false, 0, true], 'only the first one is asked to send the list');
  await call('seed', { hosts: [{ name: 'a.th', cap: 5000 }, { name: 'b.th', cap: 5000 }], ver: 'v2' }); assert.deepEqual([(await call('lease', { n: 5, ver: 'v2' })).seed, (await call('lease', { n: 5, ver: 'v3' })).seed], [true, true]);
  const docs = []; for (let i = 0; i < 2300; i++) docs.push(row(i % 6 ? 'a.th' : 'b.th', i, `ราคามือถือ รุ่นที่ ${i}`, i % 460 ? 'มือถือราคาดี router submit cache' : 'มือถือราคาดี zephyrium zephyrium'));
  for (let i = 0; i < docs.length; i += 600) await call('bulk', { docs: docs.slice(i, i + 600) });
  const r = (await ask(call, 'ราคา มือถือ zephyrium')).hits; assert.deepEqual(r.slice(0, 5).map(h => /zephyrium/.test(h.lead)), [true, true, true, true, true]); assert.ok(r.slice(0, 5).every(h => h.cov === 1 && h.s > 0));
  const far = (await ask(call, 'ราคา มือถือ รุ่น router submit cache zephyrium', { k: 5 })).hits; assert.ok(far.some(h => /zephyrium/.test(h.lead)), 'the one rare word at the end of a long question still finds its pages');
  const only = (await ask(call, 'ราคา มือถือ', { sites: ['b.th'] })).hits; assert.equal(only.length, 40); assert.ok(only.every(h => h.host === 'b.th'), 'more than 300 pages match: the site filter still holds');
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

test('collector: a code manual whose sitemap leaves pages out is followed through its links, once per page', async () => {
  const x = await makeIndex(), art = (t, links) => page(t, `<p>${long(t + ' explained with an example for people who write code')}</p>${links.map(l => `<a href="${l}">${l}</a>`).join('')}`); await x.call('seed', { hosts: [{ name: 'lib.dev', kind: 'code', w: .9, cap: 50 }], ver: SEED_VER });
  const web = fakeWeb({ 'https://lib.dev/robots.txt': 'User-agent: *\nSitemap: https://lib.dev/map.xml', 'https://lib.dev/map.xml': [200, 'application/xml', '<urlset><url><loc>https://lib.dev/docs/start</loc></url></urlset>'], 'https://lib.dev/': art('Lib', []), 'https://lib.dev/docs/start': art('Getting started', ['/docs/start', '/docs/routing', 'https://other.dev/x']), 'https://lib.dev/docs/routing': art('Routing', ['/docs/start', '/docs/routing']) });
  try { for (let i = 0; i < 2; i++) { x.db.exec('UPDATE host SET due=0'); await quiet(() => crawlTick({}, { ms: 9000, lanes: 2, gap: 5, call: x.call })); } assert.deepEqual(web.urls().filter(u => /docs/.test(u)), ['https://lib.dev/docs/start', 'https://lib.dev/docs/routing']); assert.equal((await ask(x.call, 'lib routing')).hits[0].url, 'https://lib.dev/docs/routing'); } finally { web.end(); }
});

test('collector: a manual whose home page only forwards is read from the part we want, and a moved site is followed to its new address', async () => {
  assert.deepEqual(startPaths('^/(docs|book/en)'), ['/docs', '/book/en']); assert.deepEqual(startPaths(String.raw`^/en/(6|5)\.\d/`), ['/en/']); assert.deepEqual(startPaths(String.raw`^/doc/(refman/(8\.4|9\.\d)/en|relnotes)`), ['/doc/refman/8.4/en', '/doc/refman/', '/doc/relnotes']);
  assert.deepEqual(startPaths(String.raw`^/(?:(?:php|go)/)?docs(?:/1[1-9]\.x|/?$)|^/blog`).sort(), ['/blog', '/docs', '/go/docs', '/php/docs']); assert.deepEqual(startPaths(String.raw`^/(?!\d+\.x)`), []); for (const h of seedHosts()) assert.ok(startPaths(h.js?.only || '').length <= 12);
  assert.equal(W.jumpOf('<meta content="0; URL=\'/en/\'" http-equiv="Refresh">', 'https://a.dev/'), 'https://a.dev/en/'); assert.equal(W.jumpOf('<p>refresh</p>', 'https://a.dev/'), ''); assert.equal(W.jumpOf("<!DOCTYPE html>  <script>s = 'https://a.dev/th/index/';location=s;</script>", 'https://a.dev/'), 'https://a.dev/th/index/'); assert.equal(W.jumpOf(`<script>location.reload()</script><p>${'x'.repeat(4000)}'/a'</p>`, 'https://a.dev/'), '');
  const maps = mergeMaps([], [['https://m.dev/s/games_en-us_1.xml', 9], ['https://m.dev/s/dotnet_en-us_1.xml', 1]], '^/en-us/(dotnet|azure)'); assert.match(maps[0][0], /dotnet/, 'site maps named after the part we want come first');
  const x = await makeIndex(), art = (t, links = []) => page(t, `<p>${long(t + ' explained with an example for people who write code')}</p>${links.map(l => `<a href="${l}">${l}</a>`).join('')}`), stub = to => `<html><head><meta http-equiv="refresh" content="0; url=${to}"></head></html>`;
  const at = (url, body) => () => { const r = new Response(body, { headers: { 'content-type': 'text/html' } }); Object.defineProperty(r, 'url', { value: url }); return r; };
  await x.call('seed', { hosts: [{ name: 'kit.dev', kind: 'code', w: .9, cap: 50, js: { only: '^/stable' } }, { name: 'docs.old.dev', kind: 'code', w: .9, cap: 70 }, { name: 'tiny.old.dev', kind: 'code', w: .3, cap: 70 }], ver: SEED_VER });
  const web = fakeWeb({ 'https://kit.dev/': stub('/elsewhere/'), 'https://kit.dev/stable': stub('/stable/index.html'), 'https://kit.dev/stable/index.html': art('Kit manual', ['/stable/trees.html', '/dev/new.html']), 'https://kit.dev/stable/trees.html': art('Decision trees'), 'https://docs.old.dev/': at('https://new.dev/docs/intro', art('New home', ['/docs/a'])), 'https://tiny.old.dev/': at('https://shop.example/', art('Shop')), 'https://new.dev/': art('New'), 'https://new.dev/docs': art('New docs', ['/docs/a', '/shop/b']), 'https://new.dev/docs/a': art('Page A') });
  const visit = async () => { x.db.exec("UPDATE host SET due=0 WHERE st=''"); await quiet(() => crawlTick({}, { ms: 9000, lanes: 4, gap: 1, call: x.call })); }, st = n => x.db.prepare('SELECT st,why,js FROM host WHERE name=?').get(n);
  try {
    for (let i = 0; i < 4; i++) await visit(); const have = x.db.prepare('SELECT url FROM doc ORDER BY url').all().map(d => d.url);
    for (const u of ['https://kit.dev/stable/index.html', 'https://kit.dev/stable/trees.html', 'https://new.dev/docs', 'https://new.dev/docs/a']) assert.ok(have.includes(u), u); assert.ok(!web.urls().some(u => /dev\/new|elsewhere\/x|\/shop\/b/.test(u)), 'only the part we want');
    assert.equal(st('docs.old.dev').st, 'moved'); assert.equal(st('docs.old.dev').why, 'new.dev'); assert.equal(JSON.parse(st('new.dev').js).only, '^/docs($|/)'); assert.equal(st('tiny.old.dev').st, 'moved'); assert.equal(st('shop.example'), undefined, 'small sites do not bring new ones in');
  } finally { web.end(); }
});

test('page text: code examples come once, without line numbers and hidden copies; markdown pages become the same kind of text', () => {
  const line = `<div class='line'><span class="line-number">1</span><span>Rule::unique</span>(&#39;users&#39;, &#39;email_address&#39;)</div><div aria-hidden='true' hidden tabindex='-1' class='copy'>\nRule::unique(&#39;users&#39;, &#39;email_address&#39;)</div>`, t = W.htmlText(`<p>Before</p><pre><code data-theme="dark">${line}</code><code data-theme="light">${line}</code></pre><pre>a  b\n  c</pre><pre>a  b\n  c</pre><p>After</p>`);
  assert.equal(t, "Before\n```\nRule::unique('users', 'email_address')\n```\n```\na  b\n  c\n```\nAfter"); assert.equal(W.htmlText('<pre><code>one line</code>\n<code>two line</code></pre>'), '```\none line\ntwo line\n```');
  const md = '> ## AI Agent Context\n> - index: https://a.dev/llms.txt\n\n# Text *generation*\n\nSee [models](/docs/models) and **bold** `x`.\n\n## Streaming\n* first\n\n```python\n# not a heading\nprint(1)\n```\n| Name | Price |\n|---|---|\n| A | 5 |\n', f = W.mdFacts(md, 'https://a.dev/docs/text');
  assert.equal(f.title, 'Text generation'); assert.equal(f.text, 'See models and bold x.\n## Streaming\n- first\n```\n# not a heading\nprint(1)\n```\nName | Price\nA | 5'); assert.equal(f.lang, 'en'); assert.equal(W.mdFacts('---\ntitle: "Set up"\ndescription: How\n---\nText here', 'https://a.dev/x').title, 'Set up');
  assert.equal(W.isMd('text/markdown; charset=utf-8', 'https://a.dev/x', '# A'), true); assert.equal(W.isMd('text/plain', 'https://a.dev/x.md', '# A'), true); assert.equal(W.isMd('text/plain', 'https://a.dev/log', 'x'), false); assert.equal(W.isMd('text/markdown', 'https://a.dev/x.md', '<!doctype html>'), false); assert.equal(W.mdOf('https://a.dev/docs/x/?a=1'), 'https://a.dev/docs/x.md'); assert.equal(W.mdOf('https://a.dev/x.html'), ''); assert.equal(W.mdOf('https://a.dev/'), '');
});

test('collector: a manual built as a JS app is read from its markdown copy, a bot check means stop, and a site whose pages all moved is left', async () => {
  const x = await makeIndex(), app = '<!doctype html><html lang="en"><head><title>AI Studio</title></head><body><div id="root"></div></body></html>', text = long('Call the text generation endpoint with your key and read the answer'), md = t => [200, 'text/markdown; charset=utf-8', `# ${t}\n\n${text}`];
  await x.call('seed', { hosts: [{ name: 'studio.dev', kind: 'code', w: .9, cap: 50, js: { only: '^/docs' } }, { name: 'wall.dev', kind: 'code', w: .9, cap: 50 }, { name: 'docs.gone.dev', kind: 'code', w: .9, cap: 900 }], ver: SEED_VER });
  const to = p => () => { const r = new Response(page('New ' + p, `<p>${text}</p>`), { headers: { 'content-type': 'text/html' } }); Object.defineProperty(r, 'url', { value: 'https://docs.new.dev/kit/' + p }); return r; }, gone = Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['https://docs.gone.dev/p' + i, to('p' + i)]));
  const web = fakeWeb({ 'https://studio.dev/': app, 'https://studio.dev/docs': app, 'https://studio.dev/docs.md': md('Overview'), 'https://studio.dev/llms.txt': [200, 'text/plain', '# Docs\n- [Text](https://studio.dev/docs/text.md): text\n- [Images](https://studio.dev/docs/images.md.txt): images\n'], 'https://studio.dev/docs/text': app, 'https://studio.dev/docs/text.md': md('Text generation'), 'https://studio.dev/docs/images': app, 'https://wall.dev/': '<html><head><title>One moment, please</title></head><body>checking</body></html>', 'https://docs.gone.dev/': page('Old home', Array.from({ length: 20 }, (_, i) => `<a href="/p${i}">p${i}</a>`).join('')), ...gone });
  try {
    await quiet(() => crawlTick({}, { ms: 9000, lanes: 3, gap: 1, call: x.call })); const docs = x.db.prepare("SELECT url,title FROM doc WHERE url LIKE '%studio%' ORDER BY url").all().map(d => d.url + ' ' + d.title);
    assert.deepEqual(docs, ['https://studio.dev/docs Overview', 'https://studio.dev/docs/text Text generation'], 'the address people can open, with the text of the markdown copy');
    const h = Object.fromEntries(x.db.prepare('SELECT name,st,why FROM host').all().map(r => [r.name, r.st + ' ' + r.why])); assert.equal(h['wall.dev'], 'blocked challenge'); assert.equal(h['docs.gone.dev'], 'moved docs.new.dev'); assert.ok(web.urls().filter(u => /gone\.dev\/p/.test(u)).length <= 6, 'does not ask for all of them');
    const only = JSON.parse(x.db.prepare("SELECT js FROM host WHERE name='docs.new.dev'").get().js).only; assert.ok(new RegExp(only).test('/kit/p1')); assert.ok(!new RegExp(only).test('/shop/1'));
  } finally { web.end(); }
});

test('collector: very large pages are read to the real text, and script code never becomes text', async () => {
  const data = `<script type="application/json">${'{"a":"unique hidden"},'.repeat(60000)}</script>`, html = `<html lang="en"><head><title>Validation</title></head><body>${data}<main><h1>Validation</h1><p>${long('The unique rule checks that the value is not in the table yet')}</p></main></body></html>`;
  assert.match(W.pageFacts(html, 'https://a.dev/v').text, /unique rule/); assert.ok(!/hidden/.test(W.pageFacts(html, 'https://a.dev/v').text)); assert.equal(W.pageFacts(html.slice(0, 900000), 'https://a.dev/v').text.trim(), '', 'a page cut inside a script has no text');
  assert.match(W.noBulk('<SCRIPT>a</script ><p>ok</p>'), /ok/); assert.equal(W.noBulk('<p>1</p><style>' + 'x'.repeat(30000) + '</STYLE><p>2</p>'), '<p>1</p> <p>2</p>');
  const x = await makeIndex(); await x.call('seed', { hosts: [{ name: 'a.dev', kind: 'code', w: .9, cap: 50, js: { only: '^/v' } }], ver: SEED_VER }); const web = fakeWeb({ 'https://a.dev/': '<html></html>', 'https://a.dev/v': html });
  try { await quiet(() => crawlTick({}, { ms: 9000, lanes: 1, gap: 1, call: x.call })); assert.equal((await ask(x.call, 'unique rule validation')).hits[0]?.url, 'https://a.dev/v'); assert.equal(web.urls().filter(u => u.endsWith('/v')).length, 2, 'asked again for the whole page'); } finally { web.end(); }
});

test('collector: old pages of a manual are read again, bring new links, and leave when they are gone', async () => {
  const x = await makeIndex(), art = (t, links = []) => page(t, `<p>${long(t + ' explained with an example for people who write code')}</p>${links.map(l => `<a href="${l}">${l}</a>`).join('')}`), row = p => ({ host: 'lib.dev', ...docRow('https://lib.dev/' + p, { title: 'Old ' + p, text: 'old words', kind: 'code' }) });
  await x.call('seed', { hosts: [{ name: 'lib.dev', kind: 'code', w: .9, cap: 50 }, { name: 'news.th', kind: 'news', w: .9, cap: 50 }], ver: SEED_VER }); await x.call('bulk', { docs: [{ ...row('start'), seen: Date.now() - 40 * DAY }, { ...row('gone'), seen: Date.now() - 39 * DAY }, row('fresh'), { host: 'news.th', ...docRow('https://news.th/1', { title: 'ข่าวเก่า', text: 'ข่าว', th: true }), seen: Date.now() - 90 * DAY }] });
  const web = fakeWeb({ 'https://lib.dev/': art('Lib'), 'https://lib.dev/start': art('Getting started', ['/added']), 'https://lib.dev/added': art('Added later'), 'https://news.th/': art('ข่าว') });
  try {
    for (let i = 0; i < 2; i++) { x.db.exec('UPDATE host SET due=0'); await quiet(() => crawlTick({}, { ms: 9000, lanes: 2, gap: 1, call: x.call })); }
    const t = x.db.prepare('SELECT url,title FROM doc ORDER BY url').all().map(d => d.url + ' ' + d.title); assert.ok(t.includes('https://lib.dev/start Getting started'), t.join('\n')); assert.ok(t.some(d => /added/.test(d))); assert.ok(!t.some(d => /gone/.test(d))); assert.ok(t.includes('https://lib.dev/fresh Old fresh')); assert.ok(!web.urls().some(u => /fresh|news\.th\/1/.test(u)));
  } finally { web.end(); }
});

test('index: at the page limit only new pages come in, the oldest dated page of the same site goes out, and pages without a date stay', async () => {
  const x = await makeIndex(), now = Date.now(), row = (host, p, at) => ({ host, ...docRow(`https://${host}/${p}`, { title: 'Page ' + p, text: 'words', at }) });
  await x.call('seed', { hosts: [{ name: 'a.th', kind: 'th', cap: 500 }, { name: 'b.th', kind: 'th', cap: 500 }], ver: 'v' }); await x.call('bulk', { docs: [row('a.th', 'contact', 0), row('a.th', 'old', now - 900 * DAY), row('a.th', 'mid', now - 90 * DAY), row('b.th', 'x', now - 400 * DAY)] });
  assert.equal((await x.call('stats')).max, 1200000); assert.equal((await x.call('limit', { max: 4 })).max, 4); const h = x.db.prepare("SELECT id,name FROM host WHERE name='a.th'").get(), P = (p, at) => [W.pageId('https://a.th/' + p), 'https://a.th/' + p, at, 3];
  assert.equal((await x.call('plan', { h: h.id, urls: [P('ancient', now - 700 * DAY)] })).added, 1, 'a site with few pages still gets in, up to 15% over the limit'); x.db.exec('DELETE FROM q'); await x.call('limit', { max: 3 });
  const r = await x.call('plan', { h: h.id, urls: [P('ancient', now - 700 * DAY), P('undated', 0), P('today', now - DAY)] }); assert.equal(r.added, 1, 'only the page from yesterday');
  await x.call('save', { docs: [{ ...docRow('https://a.th/today', { title: 'Today', text: 'words', at: now - DAY }), h: h.id, p: 3 }], done: [{ id: h.id, js: {}, due: now + DAY }] });
  assert.deepEqual(x.db.prepare('SELECT url FROM doc WHERE h=? ORDER BY url').all(h.id).map(d => d.url.slice(13)), ['contact', 'mid', 'today']); assert.equal((await x.call('stats')).docs, 4);
});

test('index: one site under two names (with and without www) is read once, keeps its pages and stays closed when it was closed', async () => {
  const doc = (h, u, t) => ({ ...docRow(u, { title: t, text: long(t) }), h, p: -1 }), x = await makeIndex(), id = n => x.db.prepare('SELECT id FROM host WHERE name=?').get(n)?.id, now = Date.now(); await x.call('seed', { hosts: [], ver: 'v' });
  for (const [i, h] of [['a.th', .3, 30], ['www.a.th', .8, 500], ['b.th', .3, 30], ['www.b.th', .3, 30], ['c.th', .3, 30], ['www.c.th', .3, 30]].entries()) x.db.prepare('INSERT INTO host(name,kind,w,cap,js) VALUES(?,?,?,?,?)').run(h[0], i === 1 ? 'news' : 'th', h[1], h[2], i === 1 ? '{"only":"^/x"}' : '{"found":1}');
  await x.call('save', { docs: [doc(id('a.th'), 'https://a.th/1', 'ข่าวหนึ่ง'), doc(id('a.th'), 'https://a.th/2', 'ข่าวสอง'), doc(id('www.a.th'), 'https://www.a.th/3', 'ข่าวสาม'), doc(id('www.b.th'), 'https://www.b.th/1', 'เรื่องของบี')], done: ['a.th', 'www.a.th', 'www.b.th'].map(n => ({ id: id(n), due: 0, js: JSON.parse(x.db.prepare('SELECT js FROM host WHERE name=?').get(n).js) })) });
  await x.call('plan', { h: id('www.a.th'), urls: [[901, 'https://www.a.th/9', 0, 3]] }); x.db.prepare("UPDATE host SET st='off', due=9e15 WHERE name='b.th'").run(); x.db.prepare('UPDATE host SET lease=? WHERE name=?').run(now + 1e6, 'www.c.th'); x.db.prepare("UPDATE host SET n=1 WHERE name='c.th'").run();
  await x.call('lease', { n: 5 }); const l = x.db.prepare('SELECT name,kind,w,cap,n,st,js FROM host ORDER BY name').all().map(r => ({ ...r })); assert.deepEqual(l.map(r => r.name), ['a.th', 'c.th', 'www.b.th', 'www.c.th'], 'a site in the hands of a collector waits');
  assert.deepEqual([l[0].kind, l[0].w, l[0].cap, l[0].n], ['news', .8, 500, 3]); assert.equal(JSON.parse(l[0].js).only, '^/x'); assert.equal(JSON.parse(l[0].js).found, undefined); assert.equal(l[2].st, 'off', 'switched off stays off'); assert.equal(x.db.prepare('SELECT count(*) n FROM q WHERE h=?').get(id('a.th')).n, 1);
  assert.equal((await ask(x.call, 'ข่าวสาม')).hits[0].host, 'a.th'); assert.equal((await x.call('who', { hosts: ['www.a.th'] })).hosts[0].name, 'www.a.th', 'asked by the other name: the same site');
  await x.call('seed', { hosts: [{ name: 'www.a.th', kind: 'news', w: .9, cap: 600, js: {} }] }); assert.equal(id('www.a.th'), undefined, 'the list does not bring the second name back'); assert.equal(x.db.prepare("SELECT w FROM host WHERE name='a.th'").get().w, .9); assert.deepEqual(await x.call('sethost', { name: 'www.a.th', st: 'off' }), { ok: true });
});

test('index: a new version of the site list restarts sites whose rule changed or that never gave a page, and leaves the others alone', async () => {
  const x = await makeIndex(), js = n => JSON.parse(x.db.prepare('SELECT js FROM host WHERE name=?').get(n).js); await x.call('seed', { hosts: [{ name: 'rule.dev', kind: 'code', js: { only: '^/docs' } }, { name: 'empty.dev', kind: 'code' }, { name: 'fine.dev', kind: 'code' }], ver: 'a' });
  x.db.exec(`UPDATE host SET js='{"only":"^/docs","home":5}', due=9e15 WHERE name='rule.dev'; UPDATE host SET js='{"home":5}', due=9e15 WHERE name<>'rule.dev'; UPDATE host SET n=20 WHERE name='fine.dev'`);
  await x.call('seed', { hosts: [{ name: 'rule.dev', kind: 'code', js: { only: '^/php/docs' } }, { name: 'empty.dev', kind: 'code' }, { name: 'fine.dev', kind: 'code', w: .8 }], ver: 'b' });
  assert.deepEqual(js('rule.dev'), { only: '^/php/docs' }); assert.deepEqual(js('empty.dev'), {}); assert.deepEqual(js('fine.dev'), { home: 5 }); assert.deepEqual(x.db.prepare('SELECT name FROM host WHERE due=0 ORDER BY 1').all().map(h => h.name), ['empty.dev', 'rule.dev']);
  await x.call('seed', { soft: true, hosts: [{ name: 'fine.dev', kind: 'th', w: .1 }] }); assert.equal(x.db.prepare("SELECT kind FROM host WHERE name='fine.dev'").get().kind, 'code');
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

test('collector: an English site is read whole when the list says so, any other foreign site only where it is Thai', async () => {
  const en = (t, b) => page(t, `<p>${long(b)}</p>`).replace('lang="th"', 'lang="en"'), home = h => en('Home of ' + h, 'Stories from all over the world').replace('</article>', '<a href="/a1">Story one of today</a><a href="/th/b1">หน้าไทย</a></article>'), web = {};
  for (const h of ['know.example.com', 'bkk.example.net', 'shop.example.org']) Object.assign(web, { [`https://${h}/robots.txt`]: [200, 'text/plain', 'User-agent: *\nAllow: /'], [`https://${h}/`]: home(h), [`https://${h}/a1`]: en('Story one', 'The story of the day in English'), [`https://${h}/th/b1`]: page('หน้าไทย', `<p>${long('เนื้อหาภาษาไทยของเว็บนี้')}</p>`) });
  const w = fakeWeb(web), x = await makeIndex(), of = h => x.db.prepare('SELECT url FROM doc JOIN host ON host.id=doc.h WHERE name=? ORDER BY url').all(h).map(d => d.url.replace(`https://${h}`, ''));
  try {
    await x.call('seed', { hosts: [{ name: 'know.example.com', kind: 'en' }, { name: 'bkk.example.net', kind: 'news', js: { en: 1 } }, { name: 'shop.example.org', kind: 'th' }] }); for (let i = 0; i < 3; i++) { x.db.exec('UPDATE host SET due=0, lease=0'); await quiet(() => crawlTick(x.env, { ms: 9000, lanes: 3, gap: 5, seed: false })); }
    assert.ok(of('know.example.com').includes('/a1') && of('bkk.example.net').includes('/a1'), 'English pages are kept'); assert.ok(!of('shop.example.org').includes('/a1') && of('shop.example.org').includes('/th/b1'), of('shop.example.org').join());
  } finally { w.end(); }
  const y = await makeIndex(); await y.call('seed', { hosts: [{ name: 'bkk.example.net', kind: 'news' }] }); y.db.exec(`UPDATE host SET js='{"home":5,"only":"^/th/"}', due=9e15, n=40`); await y.call('seed', { hosts: [{ name: 'bkk.example.net', kind: 'news', js: { en: 1 } }] });
  assert.deepEqual({ ...y.db.prepare('SELECT js,due FROM host').get() }, { js: '{"en":1}', due: 0 }, 'a site first read as Thai only starts again');
});

test('collector: a front page that robots.txt closes is not opened, only the open part is; and my.… is a name, not Burmese', async () => {
  const web = { 'https://closed.example.com/robots.txt': [200, 'text/plain', 'User-agent: *\nAllow: /ads.txt\nDisallow: /'], 'https://part.example.net/robots.txt': [200, 'text/plain', 'User-agent: *\nAllow: /open/\nDisallow: /'], 'https://part.example.net/open': page('ส่วนที่เปิด', `<p>${long('หน้าในส่วนที่เปิดให้อ่าน')}</p>`), 'https://part.example.net/open/a': page('หน้าแรกของส่วนที่เปิด', `<p>${long('หน้าในส่วนที่เปิดให้อ่าน')}</p>`),
    'https://part.example.net/sitemap.xml': [200, 'text/xml', '<urlset><url><loc>https://part.example.net/open/a</loc></url><url><loc>https://part.example.net/shut/b</loc></url></urlset>'], 'https://my.example.org/robots.txt': [200, 'text/plain', 'User-agent: *\nAllow: /'], 'https://my.example.org/': page('หน้าแรก', `<p>${long('หน้าแรกของเว็บ')}</p><a href="/a">ก</a>`), 'https://my.example.org/a': page('หน้า ก', `<p>${long('หน้า ก ของเว็บนี้')}</p>`) };
  const x = await makeIndex(), w = fakeWeb(web); await x.call('seed', { hosts: ['closed.example.com', 'part.example.net', 'my.example.org'].map(name => ({ name, kind: 'th' })) });
  try { await quiet(() => crawlTick(x.env, { ms: 9000, lanes: 3, gap: 5, seed: false })); } finally { w.end(); }
  const of = h => w.urls().filter(u => u.includes(h)).map(u => u.replace(`https://${h}`, '')); assert.deepEqual(of('closed.example.com'), ['/robots.txt']); assert.equal(x.db.prepare("SELECT st FROM host WHERE name='closed.example.com'").get().st, 'asked');
  assert.ok(of('part.example.net').includes('/open/a') && !of('part.example.net').some(p => p === '/' || /shut/.test(p)), of('part.example.net').join()); assert.ok(of('my.example.org').includes('/a'));
});

test('collector: a brand with one site map per country is read from the Thai one, and a map without our pages does not stop us from following links', async () => {
  const land = 'ae ar at au be bg br ca ch cl cn co cz de dk ee eg es fi fr gb gr hk hr hu id ie il in is it jo jp kr kw kz lb lt lu lv ma mx my nl no nz om pe ph pk pl pt qa ro rs sa se sg si sk tn tr tw ua'.split(' '), all = [...land, 'th'], map = c => [200, 'text/xml', `<urlset><url><loc>https://brand.example.com/${c}/cats</loc></url></urlset>`], body = t => page(t, `<p>${long('อาหารแมวและการดูแล')}</p>`);
  const web = { 'https://brand.example.com/robots.txt': [200, 'text/plain', 'User-agent: *\nAllow: /\n' + all.map(c => `Sitemap: https://brand.example.com/${c}/sitemap.xml`).join('\n')], 'https://brand.example.com/': body('Brand'), 'https://brand.example.com/th': body('แบรนด์ ประเทศไทย'), 'https://brand.example.com/th/cats': body('อาหารแมว') }; for (const c of all) web[`https://brand.example.com/${c}/sitemap.xml`] = map(c);
  Object.assign(web, { 'https://guide.example.net/robots.txt': [200, 'text/plain', 'User-agent: *\nAllow: /\nSitemap: https://guide.example.net/s.xml'], 'https://guide.example.net/s.xml': [200, 'text/xml', '<urlset><url><loc>https://guide.example.net/fr/a</loc></url></urlset>'], 'https://guide.example.net/': page('คู่มือ', `<p>${long('หน้าแรกของคู่มือ')}</p><a href="/th/one">หนึ่ง</a>`), 'https://guide.example.net/th': page('คู่มือไทย', `<p>${long('คู่มือภาษาไทย')}</p><a href="/th/one">หนึ่ง</a>`), 'https://guide.example.net/th/one': page('บทที่หนึ่ง', `<p>${long('บทที่หนึ่งของคู่มือ')}</p><a href="/th/two">สอง</a>`), 'https://guide.example.net/th/two': page('บทที่สอง', `<p>${long('บทที่สองของคู่มือ')}</p>`) });
  const x = await makeIndex(), w = fakeWeb(web); await x.call('seed', { hosts: ['brand.example.com', 'guide.example.net'].map(name => ({ name, kind: 'th', js: { only: '^/th(/|$)' } })) });
  try { for (let i = 0; i < 2; i++) { x.db.exec('UPDATE host SET due=0, lease=0'); await quiet(() => crawlTick(x.env, { ms: 9000, lanes: 2, gap: 5, seed: false })); } } finally { w.end(); }
  const maps = w.urls().filter(u => /brand.*sitemap/.test(u)); assert.match(maps[0], /\/th\/sitemap\.xml$/); const urls = x.db.prepare('SELECT url FROM doc').all().map(d => d.url); assert.ok(urls.includes('https://brand.example.com/th/cats') && urls.includes('https://guide.example.net/th/two'), urls.join(' '));
});

test('collector parts: junk names, pages not worth keeping, sitemap order, site list', () => {
  assert.equal(junk('สล็อตเว็บตรง แตกง่าย'), true); assert.equal(junk('ประวัติศาสตร์สโลวาเกีย'), false); for (const [t, no] of [['ดูหนังออนไลน์ฟรี ไม่มีโฆษณา 2026', true], ['เว็บดูซีรี่ย์ออนไลน์ฟรี HD', true], ['ดูหนัง ซีรีส์ และรายการทีวีออนไลน์', false], ['10 เว็บดูหนังออนไลน์ฟรี ถูกลิขสิทธิ์', false], ['โปรแกรมดูหนัง ตัวไหนดี', false]]) assert.equal(junk(t), no, t);
  assert.equal(toDoc('https://a.th/x', page('404 Not Found', long('x'))).no, 'title'); assert.equal(toDoc('https://a.th/x', page('Página', `<p>${long('hola mundo del texto')}</p>`).replace('lang="th"', 'lang="es"')).no, 'lang');
  const m = mergeMaps([], [['https://a.com/old.xml', 1], ['https://a.com/new.xml', 9], ['https://a.com/th/s.xml', 0]], 'th'); assert.equal(m[0][0], 'https://a.com/th/s.xml'); assert.equal(m[1][0], 'https://a.com/new.xml'); assert.equal(nextMap({ maps: [['u', 5, 9, 0, 0]] }, 'th', 10), undefined);
  const list = seedHosts(); assert.ok(list.length > 5000); assert.equal(new Set(list.map(h => h.name)).size, list.length); assert.ok(list.every(h => /^[a-z0-9.-]+$/.test(h.name) && ['code', 'news', 'gov', 'th', 'en'].includes(h.kind) && h.cap > 0 && h.w > 0 && h.w <= 1)); assert.ok(!list.some(h => /^(www\.)?(stackoverflow|google|bing|facebook)\.com$|^news\.google/.test(h.name)), 'never the search engines, and never a site that forbids robots');
});

test('minute job: starts as many collectors as the setting says, none when it is 0', async () => {
  const x = await makeIndex(), t = await makeEnv({ SEARCHIDX: x.ns }), web = fakeWeb({}), run = async v => { x.asked.length = 0; t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('search_bots',?)").run(v); await quiet(() => crawlCron(t.env)); return x.asked.filter(a => /crawl/.test(a)); };
  await x.call('seed', { hosts: [], ver: SEED_VER }); assert.deepEqual(await run('2'), ['bot1/crawl', 'bot2/crawl']); assert.deepEqual(await run('0'), []); assert.deepEqual(await run(''), ['bot1/crawl']); assert.equal(await crawlCron({ DB: t.env.DB }), null); web.end();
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

test('index: sites are handed out so that every kind gets its turn and the important ones come first', async () => {
  const { call, db } = await makeIndex(), hosts = []; for (const kind of ['news', 'code', 'gov', 'th', 'en']) for (let i = 0; i < 40; i++) hosts.push({ name: `${kind}${i}.${kind}-${i}.com`, kind, w: i < 20 ? .3 : .9 });
  await call('seed', { hosts }); db.exec("UPDATE host SET due=1000 WHERE w>.7"); // เว็บเล็กรอมานานกว่า
  const L = (await call('lease', { n: 40, now: 5000 })).hosts, first = L.slice(0, 20).map(h => h.kind), n = k => first.filter(x => x === k).length;
  assert.equal(L.length, 40); assert.deepEqual([n('news'), n('code'), n('gov'), n('th'), n('en')], [3, 7, 2, 5, 3], first.join(' '));
  assert.ok(L.filter(h => h.w > .7).length >= 27, 'seven of ten seats go to important sites'); assert.ok(L.some(h => h.w < .7), 'small sites still get their turn');
  const y = await makeIndex(), now = 1e12; await y.call('seed', { hosts: Array.from({ length: 30 }, (_, i) => ({ name: `c${i}.com`, kind: 'code', w: .9, cap: i === 29 ? 14000 : 100 })) }); y.db.prepare('UPDATE host SET due=?-60000').run(now); y.db.prepare("UPDATE host SET due=? WHERE name='c29.com'").run(now);
  const big = (await y.call('lease', { n: 5, now })).hosts[0]; assert.equal(big.name, 'c29.com', 'a manual that still misses thousands of pages does not wait behind the small ones');
  const due = async (name, o) => { const id = y.db.prepare('SELECT id FROM host WHERE name=?').get(name).id; await y.call('plan', { h: id, urls: [[1e6 + id, `https://${name}/x`, 0, 5]] }); await y.call('save', { done: [{ id, js: {}, due: now + 36e5, ...o }], now }); return y.db.prepare('SELECT due FROM host WHERE id=?').get(id).due - now; };
  assert.deepEqual([await due('c29.com'), await due('c1.com'), await due('c29.com', { fail: 1 })], [0, 90e3, 36e5], 'the big manual goes on at once, the small one after 90 seconds, a site with trouble is left alone');
  const z = await makeIndex(); await z.call('seed', { hosts: [{ name: 'manual.dev', kind: 'code', w: .9, cap: 9000 }, { name: 'shop.com', kind: 'en', w: .9, cap: 9000 }] }); z.db.exec('UPDATE host SET n=4500'); await z.call('limit', { max: 8500 });
  const add = async name => { const { id } = z.db.prepare('SELECT id FROM host WHERE name=?').get(name); return (await z.call('plan', { h: id, urls: [[5e6 + id, `https://${name}/p`, 0, 5]] })).added; }; assert.deepEqual([await add('manual.dev'), await add('shop.com')], [1, 0], 'a full index still takes the main coding manuals');
});
test('collector: a robots.txt that file storage cannot find (403 with a storage id) means there is none, any other 403 stays closed', async () => {
  const x = await makeIndex(), gone = h => () => new Response('<html>Not found</html>', { status: 403, headers: { 'content-type': 'text/html', ...h } }), web = fakeWeb({ 'https://store.dev/robots.txt': gone({ 'x-amz-request-id': 'tx1' }), 'https://store.dev/': page('Messaging API', `<p>${long('send a push message with the API')}</p><a href="/docs/push">push</a>`), 'https://shut.dev/robots.txt': gone({}), 'https://shut.dev/': page('Shut', `<p>${long('closed')}</p>`) });
  await x.call('seed', { hosts: ['store.dev', 'shut.dev'].map(name => ({ name, kind: 'code', w: .9, cap: 50 })) });
  try { await quiet(() => crawlTick(x.env, { ms: 9000, lanes: 2, gap: 1 })); } finally { web.end(); }
  assert.ok(web.urls().includes('https://store.dev/')); assert.ok(!web.urls().includes('https://shut.dev/')); const st = n => x.db.prepare('SELECT st, why FROM host WHERE name=?').get(n); assert.equal(st('store.dev').st, ''); assert.equal(st('shut.dev').why, 'robots 403');
});
// คำค้นที่ AI เขียนยาว 10-15 คำ: หน้าที่ดีไม่ได้มีครบทุกคำ
test('own search: a long query written by an AI finds the page about its subject and scores it fairly', async () => {
  const q = 'Orchid watering schedule indoor humidity fertilizer repotting pests sunlight Phalaenopsis beginners complete care 2026', body = long('Water an orchid once a week in the morning and keep the watering schedule the same indoor all year.');
  const x = await filled([['https://plants.dev/orchid', 'Orchid watering schedule', 'Water an orchid once a week indoor'], ['https://news.dev/a', 'Fertilizer prices 2026', 'fertilizer prices for beginners 2026'], ['https://news.dev/b', 'Pests in the city', 'pests and sunlight in the city 2026']], [{ name: 'plants.dev', kind: 'en', w: .6, cap: 99 }, { name: 'news.dev', kind: 'en', w: .6, cap: 99 }]);
  const web = fakeWeb({ 'https://plants.dev/orchid': page('Orchid watering schedule', `<p>${body}</p>`), 'https://news.dev/a': page('Fertilizer prices 2026', `<p>${long('fertilizer prices went up')}</p>`), 'https://news.dev/b': page('Pests in the city', `<p>${long('pests in the city')}</p>`) });
  try { const r = await quiet(() => ownSearch(x.env, q, { fresh: true })); assert.equal(r.results[0]?.url, 'https://plants.dev/orchid'); assert.ok(!r.results.some(z => /news\.dev/.test(z.url)), 'pages with only the details stay out'); } finally { web.end(); }
  const m = W.matcher(W.parseQuery(q)), rel = t => m(W.words(t)).rel, on = t => m(W.words(t)).on; assert.ok(rel('Orchid watering schedule: water an indoor orchid once a week, humidity') >= .5); assert.ok(rel('pests and sunlight in the city 2026') < .35); assert.ok(on('Orchid watering schedule: water an indoor orchid once a week, humidity') > .6); assert.ok(on('fertilizer prices for beginners 2026') < .15, 'the first words are the subject');
});
test('live sources: a version that does not exist yet and a company name are no sure answers', async () => {
  const web = fakeWeb({ 'https://endoflife.date/api/windows.json': [200, 'application/json', '[{"cycle":"11-26h2-e","releaseLabel":"11 26H2 (E)","latest":"10.0.26300","releaseDate":"2026-09-29"}]'], 'https://registry.npmjs.org/-/package/openai/dist-tags': [200, 'application/json', '{"latest":"7.82.1"}'] }), hard = async q => (await quiet(() => liveFacts(W.parseQuery(q)))).filter(f => !f.soft && /versions/.test(f.title)).length;
  try {
    assert.equal(await hard('Windows 12 release date'), 0); assert.equal(await hard('Windows 11 latest version'), 1); assert.equal(await hard('GPT-6 release date OpenAI official announcement 2026'), 0); assert.equal(await hard('OpenAI latest release December 2026'), 0); assert.equal(await hard('openai npm package latest version'), 1);
  } finally { web.end(); }
});
test('words: K-pop is one word, units are no model numbers, and general words are not the subject', () => {
  const subj = q => W.parseQuery(q).subj, k = subj('new K-pop comebacks January 2027')[0]; assert.equal(k, W.parseQuery('เพลงเคป๊อปใหม่').terms.find(t => t.w[0] === '=')?.w); assert.ok(W.parseQuery('kpop').terms.some(t => t.w === k));
  assert.deepEqual(W.parseQuery('Tokyo 5 day itinerary').model, []); assert.deepEqual(W.parseQuery('RTX 5090 price').model, [['rtx', '5090']]);
  assert.equal(subj('highest rated anime of 2026').length, 1); assert.ok(subj('pad thai recipe authentic').every(w => w[0] !== '='), 'authentic is not authentication'); assert.ok(W.parseQuery('nextjs authentication').terms.some(t => t.w === '=ยืนยันตัวตน'));
});
test('passages: a question about a day, a price or a phone number gets the part that has one', () => {
  const pad = i => `การสอบ TGAT TPAT ของสนามสอบกลุ่มที่ ${i} ผู้สมัครสอบต้องอ่านระเบียบการสอบ TGAT TPAT ให้ครบทุกข้อก่อนเข้าห้องสอบ`, text = [pad(1), pad(2), 'สอบ TGAT TPAT วันที่ 30 ม.ค. - 1 ก.พ. 2570 ที่สนามสอบทั่วประเทศ', pad(3), pad(4)].map(t => `## ${t.slice(0, 20)}\n${t}`).join('\n');
  assert.match(W.passages(text, W.parseQuery('สอบ TGAT TPAT วันไหน'), { max: 60, size: 200 }).text, /30 ม\.ค\./);
  const has = (q, t) => !!W.parseQuery(q).answer?.test(t); assert.ok(has('ค่าส่ง EMS ราคา', '1 กิโลกรัม 67 บาท')); assert.ok(!has('ค่าส่ง EMS ราคา', '1 กิโลกรัม')); assert.ok(has('เบอร์โทรประกันสังคม', 'โทร. 1506')); assert.ok(!has('เบอร์โทรประกันสังคม', 'ปี 2569')); assert.ok(has('when does it air', 'premieres January 12, 2027')); assert.equal(W.parseQuery('วิธีปลูกมะนาว').answer, null);
});
test('own search: a question about a year puts a page of an earlier round lower', async () => {
  const day = d => Date.parse(d), t = 'กำหนดการสอบความถนัดทั่วไป', x = await filled([['https://old.th/a', t, `${t} จัดสอบวันที่ 7 ธ.ค.`, day('2024-12-01')], ['https://new.th/b', t + ' รอบนี้', `${t} จัดสอบวันที่ 30 ม.ค. 2570`, day('2026-11-01')]]);
  const Q = W.parseQuery('กำหนดการสอบความถนัดทั่วไป 2570'), f = await x.call('find', { terms: Q.hard.map(t => ({ w: t.w, alt: t.alt })), k: 10 }), r = rank(f.hits, Q, f.idf, day('2026-12-25')), at = h => r.find(o => o.url.includes(h)); assert.equal(r.length, 2); assert.match(r[0].url, /new\.th/); assert.ok(at('old.th').pre < at('new.th').pre * .8);
});
test('own search: the index restarting during a release costs one more try, not the answer', async () => {
  const x = await filled([['https://a.th/orchid', 'วิธีปลูกกล้วยไม้', 'รดน้ำกล้วยไม้ทุกเช้า']]); let n = 0; const get = x.ns.get, web = fakeWeb({ 'https://a.th/orchid': page('วิธีปลูกกล้วยไม้', `<p>${long('รดน้ำกล้วยไม้ทุกเช้า')}</p>`) }); x.ns.get = id => (n++ ? get(id) : { fetch: async () => { throw new Error('Durable Object reset because its code was updated.'); } });
  try { const r = await quiet(() => ownSearch(x.env, 'วิธีปลูกกล้วยไม้')); assert.equal(n, 3, 'the question about the site name, the broken try and the new one'); assert.equal(r.results[0].url, 'https://a.th/orchid'); } finally { web.end(); }
});

test('own search: an index that is down is an outage, not an empty answer', async () => {
  const web = fakeWeb({}); try { const r = await quiet(() => ownSearch({}, 'ร้านกาแฟน่าน', { call: async () => { throw new Error('index find: no such table "ลับ"'); } })); assert.match(r.down, /^index index find: no such table "…"$/); assert.equal(r.results.length, 0); } finally { web.end(); }
});

test('ranking: a fresh page wins when the question is about today, a code site wins for code', () => {
  const now = Date.now(), h = (url, title, o) => ({ url, title, lead: '', at: 0, th: 1, kind: 'th', w: .5, s: 5, cov: 1, ...o }), Q = W.parseQuery('ข่าวน้ำท่วมวันนี้');
  assert.match(rank([h('https://a.th/old', 'ข่าวน้ำท่วม ปี 2554', { at: now - 5000 * DAY }), h('https://b.th/new', 'ข่าวน้ำท่วมล่าสุด', { at: now - 36e5 })], Q, {}, now)[0].url, /new/);
  assert.match(rank([h('https://a.th/x', 'docker compose healthcheck'), h('https://d.dev/x', 'Docker Compose healthcheck reference', { kind: 'code' })], W.parseQuery('docker compose healthcheck'), {}, now)[0].url, /d\.dev/);
});

test('words that mean the same: everyday and official Thai, Thai and English, and the forms of an English word', async () => {
  const c = x => W.canon(W.words(x)); assert.ok(c('ทำพาสปอร์ต').includes('=พาสปอร์ต') && c('หนังสือเดินทางเล่มใหม่').includes('=พาสปอร์ต')); assert.equal(c('ค่าจ้างขั้นต่ำ')[0], c('ค่าแรงขั้นต่ำ')[0]);
  for (const [x, y] of [['limits', 'limit'], ['validation', 'validate'], ['installing', 'install'], ['policies', 'policy'], ['running', 'run'], ['deployment', 'deploys']]) assert.equal(W.stem(x), W.stem(y), x); for (const [x, y] of [['worker', 'working'], ['class', 'clas'], ['route', 'router'], ['react', 'redis']]) assert.notEqual(W.stem(x), W.stem(y), x);
  const x = await filled([['https://a.go.th/fee', 'ค่าธรรมเนียมหนังสือเดินทาง', 'เล่ม 5 ปี 1,000 บาท'], ['https://b.th/news', 'ข่าวพาณิชย์ประจำวัน', 'ค่าธรรมเนียมธนาคาร'], ['https://c.dev/limits', 'Limits', 'Rate limits of the API and how requests are counted'], ['https://d.dev/news', 'News', 'What happened this week with our API requests']]);
  assert.equal((await ask(x.call, 'ทำพาสปอร์ต ค่าธรรมเนียมเท่าไหร่')).hits[0].url, 'https://a.go.th/fee'); assert.equal((await ask(x.call, 'API request limit')).hits[0].url, 'https://c.dev/limits');
  assert.ok((await ask(x.call, 'API rate limit v4')).hits.some(h => h.url === 'https://c.dev/limits'), 'a page that does not state the version still comes up');
  const Q = W.parseQuery('เงินชดเชยเลิกจ้าง ทำงาน 3 ปี ได้กี่วัน'), t = `${long('ค่าชดเชยเลิกจ้างคิดตามอายุงานของลูกจ้าง')}\n## อัตรา\nทำงานครบ 1 ปี ได้ค่าชดเชย 90 วัน\n## อัตราต่อมา\nทำงานครบ 3 ปี แต่ไม่ครบ 6 ปี ได้ค่าชดเชย 180 วัน\n## อื่น ๆ\n${long('เลิกจ้างเพราะเกษียณ')}`; assert.match(W.passages(t, Q, { max: 60 }).text, /180 วัน/, 'the number goes with its unit');
  assert.deepEqual(W.parseQuery('วิธีแก้ CORS error ใน Cloudflare Workers').hard.map(x => x.w), ['cor', 'error', 'cloudflar', 'worker']); assert.ok(W.parseQuery('วิธีแก้บ้านร้อน').hard.some(x => x.w === 'แก้'));
});

test('Thai words: borrowed words are cut the same way everywhere, compounds count once, and the second = number 2', () => {
  const one = W.words('แคปชั่น'); for (const t of ['แคปชั่นวันพ่อ', 'รวมแคปชั่นเด็ด', '50 แคปชั่นวันปีใหม่']) { const w = W.words(t), i = w.indexOf(one[0]); assert.ok(i >= 0, t); assert.deepEqual(w.slice(i, i + one.length), one, t); }
  const units = q => W.parseQuery(q).hard.map(t => t.w); assert.deepEqual(units('เบอร์โทรประกันสังคม').slice(-1), ['=ประกันสังคม']); assert.ok(units('เรียนต่อออสเตรเลีย ค่าใช้จ่าย').includes('=ค่าใช้จ่าย')); assert.equal(units('ค่าใช้จ่าย').length, 1);
  const c = x => W.canon(W.words(x)).join(' '); assert.equal(c('สงครามโลกครั้งที่สอง'), c('สงครามโลกครั้งที่ 2')); assert.notEqual(c('เงินสองบาท'), c('เงิน 2 บาท'), 'only after the word for "number"');
});

test('ranking: a page has to be about the subject, sharing what is asked about it is not enough', async () => {
  const subj = q => W.parseQuery(q).subj; assert.deepEqual(subj('วิธีปลูกมะนาวในกระถาง'), ['ปลูก', 'มะนาว', 'กระถาง']); assert.deepEqual(subj('เบอร์โทรประกันสังคม'), ['=ประกันสังคม']); assert.deepEqual(W.parseQuery('Windows 12 ออกเมื่อไหร่').model, [['=วินโดวส์', '12']]); assert.ok(subj('ราคา').length, 'a question made only of such words still has a subject');
  const now = Date.now(), h = (url, title, lead = '') => ({ url, title, lead, at: now - 20 * DAY, th: 1, kind: 'news', w: .6, s: 5, cov: 1 }), on = (q, t, lead) => rank([h('https://a.th/1', t, lead)], W.parseQuery(q), {}, now)[0].on;
  assert.ok(on('เรียนต่อออสเตรเลีย ค่าใช้จ่าย', 'เรียนต่อออสเตรเลียต้องเตรียมเงินเท่าไหร่') > .9); assert.ok(on('เรียนต่อออสเตรเลีย ค่าใช้จ่าย', 'ค่าใช้จ่ายคลอดบุตร โรงพยาบาลรัฐ') < .1);
  assert.ok(on('Windows 12 ออกเมื่อไหร่', 'ข่าวลือ Windows 12 ล่าสุด') > .9); assert.ok(on('Windows 12 ออกเมื่อไหร่', 'รวม 12 เกมใหม่บน Windows Phone') < .6, 'the number has to belong to the name');
  const urls = ['https://a.th/au', 'https://b.th/birth', 'https://c.th/car'], docs = [[urls[0], 'เรียนต่อออสเตรเลีย เตรียมตัวอย่างไร', 'ค่าใช้จ่ายเรียนต่อออสเตรเลีย ปีละ 900,000 บาท'], [urls[1], 'ค่าใช้จ่ายคลอดบุตร', 'ค่าใช้จ่ายคลอดบุตร 40,000 บาท'], [urls[2], 'ค่าใช้จ่ายรถยนต์ต่อปี', 'ค่าใช้จ่ายรถยนต์ 60,000 บาท']], x = await filled(docs), web = fakeWeb(Object.fromEntries(docs.map(([u, t, b]) => [u, page(t, `<p>${long(b)}</p>`)])));
  try { const r = await quiet(() => ownSearch(x.env, 'เรียนต่อออสเตรเลีย ค่าใช้จ่าย')); assert.deepEqual(r.results.map(z => z.url), [urls[0]], 'pages about other costs stay out'); assert.equal(r.weak, false); } finally { web.end(); }
  const y = await filled(docs.slice(1)), w2 = fakeWeb(Object.fromEntries(docs.slice(1).map(([u, t, b]) => [u, page(t, `<p>${long(b)}</p>`)]))); try { assert.equal((await quiet(() => ownSearch(y.env, 'เรียนต่อออสเตรเลีย ค่าใช้จ่าย'))).weak, true, 'nothing about the subject is said to be weak'); } finally { w2.end(); }
});

test('Wikipedia: the article about the subject is read whole, so the answer in the middle is found', async () => {
  const long2 = s => (s + ' ').repeat(40), full = `${long2('การสังเคราะห์ด้วยแสงเป็นกระบวนการของพืช')}\n== ปฏิกิริยาแสง ==\nปฏิกิริยาแสงของการสังเคราะห์ด้วยแสงเกิดที่ไทลาคอยด์ ได้ ATP กับ NADPH\n== อ้างอิง ==\nหนังสือ`, P = (index, title, extract) => ({ index, title, extract, fullurl: 'https://th.wikipedia.org/wiki/' + title });
  const web = fakeWeb({ 'https://th.wikipedia.org/w/api.php?': u => Response.json({ query: { pages: /[?&]titles=/.test(u) ? [P(1, 'การสังเคราะห์ด้วยแสง', full)] : [P(1, 'แสงอาทิตย์', long2('แสงอาทิตย์เป็นแสงจากดวงอาทิตย์')), P(2, 'การสังเคราะห์ด้วยแสง', long2('การสังเคราะห์ด้วยแสงเป็นกระบวนการของพืช'))] } }) });
  try { const Q = W.parseQuery('ปฏิกิริยาแสงของการสังเคราะห์ด้วยแสงเกิดที่ไหน'), f = await quiet(() => liveFacts(Q)); assert.equal(f[0].title, 'การสังเคราะห์ด้วยแสง (Wikipedia)'); assert.match(f[0].content, /## ปฏิกิริยาแสง/); assert.match(W.passages(f[0].content, Q, { max: 400 }).text, /ไทลาคอยด์/); } finally { web.end(); }
  const cal = JSON.stringify({ holidayCalendarLists: [{ holidayDescription: 'วันขึ้นปีใหม่', date: 'วันศุกร์ 1', month: 'มกราคม', year: '2570' }] }), slow = fakeWeb({ 'https://th.wikipedia.org/w/api.php?': async () => { await new Promise(f => setTimeout(f, 900)); return Response.json({ query: { pages: [] } }); }, 'https://www.bot.or.th/content/bot/th/financial-institutions-holiday/jcr:content/root/container/holidaycalendar_copy.model.2570.json': [200, 'application/json', cal] });
  try { const t = Date.now(), f = await quiet(() => liveFacts(W.parseQuery('วันหยุดธนาคาร 2570 มีวันไหนบ้าง'), { timeout: 300 })); assert.match(f[0]?.content || '', /วันขึ้นปีใหม่/, 'one slow source does not cost the others'); assert.ok(Date.now() - t < 800); } finally { slow.end(); }
});

test('research papers: arXiv is asked only for papers, with the subject words, at most once in three seconds', async () => {
  const feed = '<feed><title>q</title><entry><id>http://arxiv.org/abs/2603.11114v1</id><title>Routing Signatures in\n Mixture-of-Experts</title><published>2026-03-11T12:45:53Z</published><summary>We introduce routing signatures &amp; test them.</summary><author><name>A. Author</name></author></entry></feed>', web = fakeWeb({ 'https://export.arxiv.org/api/query?': [200, 'application/atom+xml', feed], 'https://en.wikipedia.org/w/api.php?': [200, 'application/json', '{"query":{"pages":[]}}'] }), asked = () => web.urls().filter(u => /^https:..export.arxiv/.test(u));
  try {
    const f = await quiet(() => liveFacts(W.parseQuery('arxiv paper mixture of experts routing'))); assert.equal(f[0].title, 'Routing Signatures in Mixture-of-Experts (arXiv)'); assert.equal(f[0].url, 'https://arxiv.org/abs/2603.11114v1'); assert.match(f[0].content, /^2026-03-11 · A\. Author\nWe introduce routing signatures & test them/); assert.match(asked()[0], /search_query=all:mixture\+AND\+all:experts\+AND\+all:routing&/);
    await quiet(() => liveFacts(W.parseQuery('research paper about diffusion models'))); assert.equal(asked().length, 1); await quiet(() => liveFacts(W.parseQuery('paper mario walkthrough'))); assert.equal(asked().length, 1);
  } finally { web.end(); }
});

test('coding questions in Thai: asked a second time in English, because the manuals are in English', async () => {
  const e = q => W.inEnglish(q)?.text || null;
  assert.equal(e('อ่านไฟล์ทีละบรรทัดด้วย Python'), 'read file line by line Python'); assert.equal(e('docker ลบ container ทั้งหมด'), 'docker remove container all'); assert.equal(e('React useEffect ทำงานสองครั้ง'), 'React useEffect run twice'); assert.equal(e('CSS ทำเมนูติดด้านบนเวลาเลื่อน'), 'CSS menu sticky top scroll');
  assert.equal(e('Unity ทำตัวละครกระโดด'), 'Unity character jump', 'a word the segmenter cut in the wrong place is still found'); assert.equal(e('port 3000 ถูกใช้งานอยู่ ปิดยังไง node'), 'port 3000 already in use disable node');
  assert.ok(W.parseQuery('mysql find duplicates').pairs.some(p => p.join(' ') === 'mysql duplic'), 'a plain verb in between does not part a pair');
  assert.deepEqual(['ร้านกาแฟในน่าน', 'python read file', 'ราคา iPhone 18', 'react คืออะไร', 'ลาพักร้อนได้กี่วัน'].map(e), [null, null, null, null, null], 'other questions, English ones and a single name stay as they are');
  assert.ok(W.inEnglish('PHP สร้างใบกำกับภาษี PDF').sure < .7, 'words that are not known lower the trust'); assert.ok(W.inEnglish('git ลบ branch').terms.find(t => t.w === 'remov').alt.includes('delet'), 'remove also finds delete');
  const code = "with open('a.txt') as f:\n    for line in f:\n        print(line)", x = await filled([['https://docs.example.dev/files', 'Reading files line by line', 'Read a file line by line in Python with a loop'], ['https://a.th/python', 'Python คืออะไร', 'สอน Python เบื้องต้น ' + long('ภาษา Python')]], [{ name: 'docs.example.dev', kind: 'code', w: .9 }, { name: 'a.th', kind: 'th', w: .8 }]);
  const web = fakeWeb({ 'https://docs.example.dev/files': page('Reading files line by line', `<h2>Read a file line by line</h2><p>Open the file and loop over it. Python reads one line of the file at a time.</p><pre>${code}</pre><h2>Other things</h2><p>${long('other matter')}</p>`), 'https://a.th/python': page('Python คืออะไร', `<p>${long('ภาษา Python')}</p>`) });
  try { const r = await quiet(() => ownSearch(x.env, 'อ่านไฟล์ทีละบรรทัดด้วย Python')); assert.equal(r.results[0].url, 'https://docs.example.dev/files'); assert.match(r.results[0].content, /for line in f:/, 'the example under the paragraph comes along'); assert.equal(r.weak, false); } finally { web.end(); }
});
test('page text: a part of a section belongs to the section, menus above the title are dropped, a shorter answer keeps the best parts', () => {
  const Q = W.parseQuery('mysql find duplicates'), big = `## Find duplicates in MySQL\nIntro.\n### Option 1: GROUP BY\n${'Group the rows and count each group of them. '.repeat(8)}\n## Install the client\n${'Other things about the client. '.repeat(20)}`;
  const b = W.blocksOf(big, 520), of = h => b.find(x => x.head.startsWith(h)); assert.deepEqual([of('Option 1').up, of('Install').up], ['Find duplicates in MySQL', '']);
  const p = W.passages(big, Q, { max: 480 }); assert.match(p.text, /## Find duplicates in MySQL[^]*### Option 1: GROUP BY/); assert.ok(!/Install the client/.test(p.text)); assert.ok(p.cut(200).length < p.text.length);
  const menu = ['Skip to Main Content', 'Documentation Home', 'Download this Manual', 'PDF (US Ltr) - 40.2Mb', 'Man Pages (TGZ) - 261.9Kb'].map(x => `<div>${x}</div>`).join(''), f = W.pageFacts(`<html><head><title>Manual :: CREATE TABLE Statement</title></head><body>${menu}<h4>CREATE TABLE Statement</h4><p>${long('CREATE TABLE makes a table')}</p></body></html>`, 'https://m.dev/create');
  assert.ok(f.text.startsWith('### CREATE TABLE Statement'), f.text.slice(0, 80)); assert.match(W.pageFacts(`<html><head><title>Shop</title></head><body><div>เปิดทุกวัน 8.00-17.00 น.</div><h1>Shop</h1><p>${long('ร้านกาแฟ')}</p></body></html>`, 'https://s.th/').text, /8\.00-17\.00/, 'one line above the title is kept');
});
test('answers: a page that is gone but says 200, the same text on several addresses and course adverts do not take the seats', async () => {
  assert.deepEqual([W.lost({ title: 'Web scraping | Site', text: '## Sorry, we did not find the page you are requesting\n\nMore things' }), W.lost({ title: 'Docs', text: '## Not found handler\n' + long('how to show your own 404 page') }), W.lost({ title: 'ร้าน', text: 'เปิดทุกวัน' })], [true, false, false]);
  const same = `<h2>Everything on Jest</h2><p>${long('JavaScript unit testing with Jest course')}</p>`, real = `<h2>Write a unit test with Jest</h2><p>Install Jest, then write the first JavaScript test:</p><pre>test('adds', () => { expect(sum(1, 2)).toBe(3); });</pre><p>${long('run it with npm test')}</p>`;
  const x = await filled([['https://a.dev/courses/jest', 'JavaScript unit testing with Jest', 'course'], ['https://b.dev/labs/jest-unit-test', 'Unit test JavaScript with Jest lab', 'course'], ['https://c.dev/docs/unit-test', 'Unit test in JavaScript with Jest', 'Write a unit test'], ['https://d.dev/blog/lost-post', 'Jest unit test in JavaScript', 'unit test']]);
  const web = fakeWeb({ 'https://a.dev/courses/jest': page('JavaScript unit testing with Jest', same), 'https://b.dev/labs/jest-unit-test': page('Unit test JavaScript with Jest lab', same), 'https://c.dev/docs/unit-test': page('Unit test in JavaScript with Jest', real), 'https://d.dev/blog/lost-post': page('Jest unit test in JavaScript', '<h2>Sorry, we did not find the page you are requesting</h2><p>Our other posts about Jest and unit tests in JavaScript are below, have a look at them.</p>') });
  try { const r = await quiet(() => ownSearch(x.env, 'เขียน unit test ใน JavaScript ด้วย Jest')); assert.equal(r.results[0].url, 'https://c.dev/docs/unit-test'); assert.match(r.results[0].content, /toBe\(3\)/); assert.equal(r.results.filter(y => /\/(?:courses|labs)\//.test(y.url)).length, 1, 'one advert at most, and below'); assert.ok(!r.results.some(y => /lost-post/.test(y.url))); } finally { web.end(); }
});
test('page text: the part with the rare word of the question is chosen, not the introduction that repeats the common one', () => {
  const Q = W.parseQuery('TypeScript type useState'), t = `## Using TypeScript\nTypeScript is a popular way to add type definitions. ${'Every type in TypeScript has a name. '.repeat(9)}\n## Props\n${'You can describe the type of a component with TypeScript. '.repeat(8)}\n## Example Hooks\n### useState\nThe Hook uses the first value to find the type.\n\`\`\`\nconst [on, setOn] = useState<boolean>(false);\n\`\`\`\n### useContext\n${'Context passes a type down the tree in TypeScript. '.repeat(8)}`;
  assert.match(W.passages(t, Q, { max: 700 }).text, /useState<boolean>/);
});
test('ranking: the subject\'s own site comes first, and short page names are not taken for copies', () => {
  const h = (url, title, o) => ({ url, title, lead: '', at: 0, th: 0, kind: 'code', w: .6, s: 5, cov: 1, ...o }), top = (q, hits) => rank(hits, W.parseQuery(q), {}, Date.now()).map(x => x.url);
  assert.deepEqual(top('laravel validation unique', [h('https://blog.example.dev/a', 'Laravel validation unique tips'), h('https://laravel.com/docs/validation', 'Validation: unique'), h('https://example.dev/z', 'Unique cars')])[0], 'https://laravel.com/docs/validation');
  assert.equal(top('tailwind dark mode', [h('https://ui.example.com/docs/dark-mode', 'Dark mode'), h('https://tailwindcss.com/docs/dark-mode', 'Dark mode')])[0], 'https://tailwindcss.com/docs/dark-mode'); assert.equal(top('tailwind dark mode', [h('https://a.dev/1', 'Dark mode'), h('https://b.dev/1', 'Dark mode')]).length, 2);
  assert.deepEqual(top('bun fetch', [h('https://bun.com/docs/runtime/fetch', 'Fetch | Bun Docs'), h('https://bun.sh/docs/runtime/fetch', 'Fetch | Bun Docs'), h('https://bun.sh/docs/runtime/fetch.md', 'Fetch')]), ['https://bun.com/docs/runtime/fetch'], 'one manual under two addresses is one result');
  const long1 = 'ธนาคารแห่งประเทศไทยประกาศวันหยุดประจำปีครบทุกวัน'; assert.equal(top('วันหยุดธนาคาร', [h('https://a.th/1', long1, { kind: 'news' }), h('https://b.th/1', long1, { kind: 'news' })]).length, 1, 'the same news on two sites is one result');
  assert.equal(owner(W.parseQuery('api docs for the app'), 'https://api.example.com/x').by, 0, 'plain words do not own a site'); assert.equal(owner(W.parseQuery('postgres index'), 'https://www.postgresql.org/docs/x').by, 1);
});

test('live sources: gold, exchange rate and software versions come from their owners', async () => {
  assert.equal(thDay(Date.parse('2026-12-24T17:30:00Z')), '25 ธันวาคม 2569'); assert.deepEqual(dateIn('หวยงวด 16 ธ.ค. 69'), { d: 16, m: 12, y: 2026 }); for (const q of ['Thai lottery December 17, 2026', 'lottery 17th of Dec 2026 thailand', 'Thai lottery results 17 December 2026']) assert.deepEqual(dateIn(q), { d: 17, m: 12, y: 2026 }, q); assert.deepEqual(dateIn('Thai lottery 1 Dec'), { d: 1, m: 12, y: 0 }); assert.equal(dateIn('Thai lottery latest 2026'), null); assert.equal(placeIn('พรุ่งนี้เชียงใหม่ฝนตกไหม')[0], 'เชียงใหม่');
  assert.equal(goldRows('25/12/2569 09:05 | 1 | 58,300.00 | 58,500.00 | 57,128.00 | 59,300.00 | 4,480.00 | 31.10 | +50')[0][4], '58,500.00');
  const web = fakeWeb({ 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml': [200, 'text/xml', "<Cube time='2026-12-24'><Cube currency='USD' rate='1.25'/><Cube currency='THB' rate='40'/></Cube>"], 'https://endoflife.date/api/nodejs.json': [200, 'application/json', JSON.stringify([{ cycle: '26', latest: '26.3.0', releaseDate: '2026-04-21', eol: '2029-04-30' }])], 'https://endoflife.date/api/kubernetes.json': [200, 'application/json', JSON.stringify([{ cycle: '1.37', latest: '1.37.1' }])], 'https://en.wikipedia.org/w/api.php?': [200, 'application/json', '{"query":{"pages":[]}}'] });
  try { assert.match((await liveFacts(W.parseQuery('Kubernetes latest version')))[0].content, /1\.37\.1/, 'names ending in s are looked up as they are'); await liveFacts(W.parseQuery('what is kubernetes networking')); assert.ok(web.urls().some(u => /gsrsearch=kubernetes\+networking&/.test(u)), 'Wikipedia is asked with the words as typed');
    const [f] = await liveFacts(W.parseQuery('1 ดอลลาร์ กี่บาท')); assert.match(f.content, /1 USD \(ดอลลาร์สหรัฐ\) = 32\.00 บาท/); const [v] = await liveFacts(W.parseQuery('Node.js latest version')); assert.match(v.content, /26: latest 26\.3\.0/); assert.equal((await quiet(() => liveFacts(W.parseQuery('ราคาทองวันนี้')))).length, 0, 'a source that fails is skipped'); } finally { web.end(); }
});

test('live sources: dust for the place that was asked, and the latest earthquakes near Thailand and in the world', async () => {
  const day = t => new Date(t + 7 * 36e5).toISOString(), now = Date.now(), st = (id, nameTH, areaTH, lat, long, value, back = 1) => ({ stationID: id, nameTH, areaTH, lat, long, forecast: [], AQILast: { date: day(now - back * 36e5).slice(0, 10), time: day(now - back * 36e5).slice(11, 13) + ':00', PM25: { color_id: '3', aqi: '83', value }, AQI: { color_id: '3', aqi: value === '-1' ? '-999' : '83', param: 'PM25' } } });
  const aq = { stations: [st('02t', 'ราชภัฏบ้านสมเด็จ ', 'แขวงหิรัญรูจี เขตธนบุรี, กรุงเทพฯ', '13.73', '100.48', '20'), st('05t', 'กรมอุตุนิยมวิทยาบางนา', 'แขวงบางนา เขตบางนา, กรุงเทพฯ', '13.66', '100.60', '40.1'), st('35t', 'ศาลากลางจังหวัด', 'ต.ช้างเผือก อ.เมือง, เชียงใหม่', '18.84', '98.96', '80.4'), st('77t', 'เสีย', 'ต.ในเมือง อ.เมือง, ขอนแก่น', '16.4', '102.8', '-1'), st('21t', 'เก่า', 'ต.ในเมือง อ.เมือง, พิษณุโลก', '16.8', '100.2', '90', 60)] };
  const eq = `<html lang="th"><head><title>แผ่นดินไหว</title></head><body><h2>แผ่นดินไหวภายในประเทศและใกล้เคียง</h2><table><tr><th>วัน-เวลา</th><th>ขนาด</th><th>Lat.</th><th>Long.</th><th>ลึก</th><th>บริเวณ</th></tr><tr><td>2026-12-24 03:30:29<br /><font>2026-12-23 20:30:29 UTC</font></td><td>2.4</td><td>14.48°N</td><td>98.878°E</td><td>1</td><td>ต.ไทรโยค อ.ไทรโยค จ.กาญจนบุรี<br />Sai Yok</td></tr></table><p>${long('แผ่นดินไหวเป็นภัยธรรมชาติ')}</p></body></html>`;
  const web = fakeWeb({ 'https://air4thai.pcd.go.th/services/getNewAQI_JSON.php': [200, 'application/json', JSON.stringify(aq)], 'https://earthquake.tmd.go.th/': eq, 'https://earthquake.usgs.gov/fdsnws/event/1/query?': [200, 'application/json', JSON.stringify({ features: [{ properties: { mag: 6.1, place: '10 km N of Somewhere, Chile', time: Date.parse('2026-12-25T01:00:00Z') }, geometry: { coordinates: [-70, -20, 35.2] } }] })] }), get = q => quiet(() => liveFacts(W.parseQuery(q)));
  try {
    const bkk = await get('ฝุ่น PM2.5 กรุงเทพวันนี้'); assert.equal(bkk.length, 1, 'the weather is not asked for a dust question'); assert.match(bkk[0].content, /กรุงเทพ 2 สถานี: เฉลี่ย 30\.1 ต่ำสุด 20 สูงสุด 40\.1 ระดับปานกลาง/); assert.match(bkk[0].content, /กรมอุตุนิยมวิทยาบางนา .*40\.1 เริ่มมีผลต่อสุขภาพ AQI 83/);
    const area = await get('ค่าฝุ่นบางนาตอนนี้เท่าไหร่'); assert.match(area[0].content, /1 สถานี: เฉลี่ย 40\.1/); const all = await get('ค่าฝุ่นวันนี้'); assert.match(all[0].content, /สูงสุด: เชียงใหม่ 80\.4, กรุงเทพฯ 30\.1/); assert.ok(!/พิษณุโลก|ขอนแก่น/.test(all[0].content), 'old readings and stations without a value stay out');
    assert.match((await get('ฝุ่นหัวหินวันนี้'))[0]?.title || '', /ทั่วประเทศ|หัวหิน/); web.hits.length = 0; await get('เครื่องฟอกอากาศกันฝุ่น PM2.5 รุ่นไหนดีวันนี้'); assert.ok(!web.urls().some(u => /air4thai/.test(u)));
    const q = await get('แผ่นดินไหวล่าสุดที่ไหน'), us = q.find(x => /USGS/.test(x.title)), th = q.find(x => /ใกล้เคียง/.test(x.title)); assert.match(th.content, /24 ธันวาคม 2569 03:30 น\. ขนาด 2\.4 ลึก 1 กม\. ต\.ไทรโยค/); assert.match(us.content, /25 ธันวาคม 2569 08:00 น\. ขนาด 6\.1 ลึก 35 กม\. 10 km N of Somewhere, Chile/);
  } finally { web.end(); }
});

test('live sources: the minute job keeps the latest values ready, a question uses them at once, an old value only fills in for a silent source', async () => {
  const x = await makeIndex(), gp = b => `<html lang="th"><body><table><tr><td>25/12/2569 09:26</td><td>1</td><td>58,300.00</td><td>${b}</td><td>57,138.00</td><td>59,300.00</td><td>4,120.50</td><td>31.20</td><td>-150</td></tr></table></body></html>`, G = 'https://classic.goldtraders.or.th/UpdatePriceList.aspx', L = 'https://www.glo.or.th/api/lottery/getLatestLottery', pages = { [G]: gp('58,500.00'), [L]: [200, 'application/json', JSON.stringify({ response: { date: '2026-12-16', data: { first: { number: [{ value: '605203' }] }, last2: { number: [{ value: '41' }] } } } })] };
  const web = fakeWeb(pages), T0 = Date.now(), age = (id, h) => x.db.prepare("UPDATE kv SET v=json_set(v,'$.at',?,'$.tried',0) WHERE k=?").run(T0 - h * 36e5, 'fact:' + id), ask = q => quiet(() => liveFacts(W.parseQuery(q), { call: x.call, timeout: 600 })), gold = () => web.urls().filter(u => u === G).length;
  try {
    const first = await quiet(() => keepFacts(x.env, { call: x.call })); assert.deepEqual([first.gold, first.lotto, first.oil], [true, true, false]); assert.deepEqual(Object.keys(first).sort(), Object.keys(FIXED).sort()); const kf = (await x.call('stats')).facts; assert.ok(kf.gold >= T0 - 1000); assert.equal(kf.oil, 0, 'the admin page can tell that this source was never read');
    assert.deepEqual(await quiet(() => keepFacts(x.env, { call: x.call })), {}, 'nothing is due a moment later, a source that failed waits three minutes');
    let n = gold(); const [a] = await ask('ราคาทองวันนี้'); assert.match(a.content, /ขายออก 58,500\.00 บาท/); assert.ok(a.at >= T0 - 1000 && a.at <= Date.now()); assert.match((await ask('ผลหวยงวดล่าสุด'))[0].content, /งวดวันที่ 16 ธันวาคม 2569\nรางวัลที่ 1: 605203\nเลขท้าย 2 ตัว: 41/); assert.equal(gold(), n, 'the source is not asked again');
    age('gold', 2); pages[G] = gp('58,650.00'); assert.match((await ask('ราคาทองวันนี้'))[0].content, /58,650\.00/, 'two hours old: ask the source'); assert.equal(gold(), n + 1);
    pages[G] = [500, 'text/html', 'x']; age('gold', 2); const [old] = await ask('ราคาทองวันนี้'); assert.match(old.content, /58,650\.00/); assert.ok(Math.abs(T0 - 2 * 36e5 - old.at) < 1000, 'and it says when it was read');
    pages[G] = () => new Promise(r => setTimeout(r, 1500, new Response(gp('1.00')))); const t = Date.now(); assert.match((await ask('ราคาทองวันนี้'))[0].content, /58,650\.00/); assert.ok(Date.now() - t < 900, 'a slow source does not hold the answer');
    age('gold', 40); assert.deepEqual(await ask('ราคาทองวันนี้'), [], 'a price from the day before yesterday is not handed out as today');
    pages[G] = gp('58,700.00'); const r = await quiet(() => ownSearch({}, 'ราคาทองวันนี้', { call: x.call, fresh: true })); assert.match(r.results[0].content, /^\(live \d{4}-\d\d-\d\d \d\d:\d\d Thai time\) ทองคำ 96\.5%/); assert.equal(r.weak, false);
  } finally { web.end(); }
});

test('live sources: everyday wording in Thai and English finds the right source, work that only mentions it does not', () => {
  const FIRST = ['gold', 'oil', 'fx', 'lotto', 'holidays', 'coin', 'weather', 'dust', 'quake'], which = q => LIVE.filter(([id, when]) => FIRST.includes(id) && when(W.parseQuery(q))).map(x => x[0]).join();
  for (const [want, ...l] of [['gold', 'ทองบาทละเท่าไหร่', 'ทองขึ้นหรือลง', 'Thai gold price today'], ['oil', 'น้ำมันขึ้นไหม', 'gasohol 95 price', 'Thailand diesel price today'], ['fx', '100 ดอลลาร์กี่บาท', 'baht to yen', 'USD to THB'], ['lotto', 'ตรวจหวย 605203', 'Thai lottery results 17 December 2026', 'lottery results Thailand'],
    ['holidays', 'สงกรานต์ปีหน้าหยุดกี่วัน', 'Thailand bank holidays 2027'], ['coin', 'บิตคอยน์เท่าไหร่', 'bitcoin price'], ['weather', 'ฝนจะตกไหม', 'อากาศเชียงใหม่', 'will it rain in Bangkok tonight'], ['dust', 'ค่าฝุ่นเชียงใหม่', 'PM2.5 Bangkok'], ['quake', 'แผ่นดินไหวที่ไหน', 'latest earthquake Myanmar']]) for (const q of l) { assert.equal(which(q), want, q); assert.equal(liveAsked(q), true, q); }
  for (const q of ['คอนโดทองหล่อกี่บาท', 'น้ำท่วมอ่างทองขึ้นไหม', 'ทองม้วนกิโลละเท่าไหร่', 'สายไฟทองแดงเท่าไหร่', 'iPhone สีทองเท่าไหร่', 'ราคาทองปี 2560', 'ขอสูตรผัดผักน้ำมันมะกอก', 'น้ำมันเกียร์ราคาเท่าไหร่', 'รถดีเซลมือสองราคาเท่าไหร่', 'ไอดอลเกาหลีวงนี้มีกี่คน', 'เที่ยวสิงคโปร์กี่วันดี', 'บอลยูโร 2028 เตะกี่นัด', '10 ปอนด์เท่ากับกี่กิโล', 'ค่าเงินบาทปี 2540', 'ท่าอากาศยานเชียงใหม่ไปนิมมานยังไง', 'พยากรณ์ดวงวันนี้', 'sales forecast this week', 'แผ่นดินไหวที่พม่าเมื่อปี 2568', 'bitcoin price 2017', 'lottery algorithm', 'หวยออนไลน์ผิดกฎหมายไหม']) assert.equal(which(q), '', q);
  for (const q of ['เขียนฟังก์ชันแปลงดอลลาร์เป็นบาทใน Python', 'write a function that converts USD to THB', 'ช่วยแปลประโยคนี้: วันนี้อากาศดีมาก', 'แคปชันขายทองคำ', 'gold price api python', 'สวัสดี', 'Next.js เวอร์ชันล่าสุด', 'ทองคำ '.repeat(60)]) assert.equal(liveAsked(q), false, q);
});

test('live sources: a plain English word is not taken for a program of that name', async () => {
  const web = fakeWeb({ 'https://endoflife.date/api/go.json': [200, 'application/json', '[{"cycle":"1.27","latest":"1.27.1","releaseDate":"2026-08-11"}]'] }), go = q => quiet(() => liveFacts(W.parseQuery(q)));
  try {
    for (const q of ['latest news on what comes next for Thailand', 'where to go for the newest night markets', 'earthquake near Java sea latest report news']) { await go(q); assert.equal(web.urls().filter(u => /endoflife|npmjs/.test(u)).length, 0, q); }
    assert.match((await go('go latest'))[0].content, /1\.27: latest 1\.27\.1/); assert.match((await go('what is the latest version of go for servers'))[0].content, /1\.27/);
  } finally { web.end(); }
});

test('live sources: a lottery number is checked against every prize by code, a draw by its date', async () => {
  const pr = (price, ...l) => ({ price: price + '.00', number: l.map(value => ({ value })) }), draw = (date, first) => ({ date, data: { first: pr(6000000, first), near1: pr(100000, '605202', '605204'), last3f: pr(4000, '062', '766'), last3b: pr(4000, '703', '747'), last2: pr(2000, '01'), second: pr(200000, '355871'), third: pr(80000, '002578'), fourth: pr(40000, '015286', '020574'), fifth: pr(20000, '005728') }, n3: { straight3: pr(5525, '203'), straight2: pr(655, '01') } });
  const x = await makeIndex(), L = 'https://www.glo.or.th/api/', web = fakeWeb({ [L + 'lottery/getLatestLottery']: [200, 'application/json', JSON.stringify({ response: draw('2026-12-17', '605203') })], [L + 'checking/getLotteryResult']: (u, i) => { const b = JSON.parse(i.body); return new Response(JSON.stringify({ response: { result: draw(`${b.year}-${b.month}-${b.date}`, '111111') } }), { status: 200 }); } });
  const get = async q => (await quiet(() => liveFacts(W.parseQuery(q), { call: x.call })))[0].content, asked = () => web.urls().filter(u => /checking/.test(u)).length;
  try {
    assert.match(await get('ตรวจหวย 605203'), /^งวดวันที่ 17 ธันวาคม 2569\nตรวจเลข 605203: ถูก รางวัลที่ 1 \(6,000,000 บาท\)\nรางวัลที่ 1: 605203\n/); assert.match(await get('ตรวจหวย 020574 กับ 123456 ให้หน่อย'), /ตรวจเลข 020574: ถูก รางวัลที่ 4 \(40,000 บาท\)\nตรวจเลข 123456: ไม่ถูกรางวัลใดในงวดนี้ \(ตรวจครบทุกรางวัลแล้ว\)/);
    assert.match(await get('เลข 766701 ถูกหวยไหม'), /ถูก เลขหน้า 3 ตัว \(4,000 บาท\) และ เลขท้าย 2 ตัว \(2,000 บาท\)/); assert.match(await get('ผลหวยงวดล่าสุด'), /สลาก N3: สามตรง 203 \(5,525 บาท\) สองตรง 01 \(655 บาท\)$/); assert.equal(checkTicket('999999', { first: '1' }).includes('ยังประกาศไม่ครบ'), true);
    assert.match(await get('ผลหวย 17 ธันวาคม 2569'), /605203/); assert.equal(asked(), 0, 'the latest draw is already here'); assert.match(await get('ผลสลากกินแบ่ง 1 ธ.ค. 69'), /งวดวันที่ 1 ธันวาคม 2569\nรางวัลที่ 1: 111111/); assert.equal(asked(), 1);
    const far = new Date(Date.now() + 40 * DAY), q = `ผลหวย ${far.getUTCDate()} ${['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'][far.getUTCMonth()]}`; assert.match(await get(q), /รางวัลที่ 1: 111111/); assert.ok(Date.UTC(+JSON.parse(web.hits.at(-1).body).year, far.getUTCMonth(), far.getUTCDate()) < Date.now(), 'a day that has not come yet means last year');
  } finally { web.end(); }
});

test('live sources: bank holidays of the year that was asked, and coins in baht', async () => {
  const cal = y => [200, 'application/json', JSON.stringify({ holidayCalendarLists: [{ holidayDescription: 'วันขึ้นปีใหม่', date: 'วันศุกร์ 1', month: 'มกราคม', year: String(y) }] })], base = 'https://www.bot.or.th/content/bot/th/financial-institutions-holiday/jcr:content/root/container/holidaycalendar_copy.model.';
  const web = fakeWeb({ [base + '2570.json']: cal(2570), [base + '2571.json']: cal(2571), 'https://api.bitkub.com/api/v3/market/ticker?': u => Response.json([{ symbol: 'BTC_THB', last: '1684505.58', percent_change: '4.25', high_24_hr: '1688395.49', low_24_hr: '1612452.57', u }]) }), get = q => quiet(() => liveFacts(W.parseQuery(q)));
  try {
    const [h] = await get('วันหยุดธนาคาร 2570 มีวันไหนบ้าง'); assert.match(h.content, /ปี 2570 รวม 1 วัน\nวันศุกร์ 1 มกราคม 2570: วันขึ้นปีใหม่/); assert.doesNotMatch(h.content, /2571/); assert.match(h.content, /ราชการไม่หยุดวันแรงงาน/); assert.deepEqual(web.urls().filter(u => /bot\.or\.th/.test(u)).map(u => /(\d+)\.json/.exec(u)[1]), ['2570'], 'only the year that was asked is read');
    assert.match((await get('thailand bank holidays 2028'))[0].content, /ปี 2571/, 'a Western year is the same calendar');
    const [c] = await get('ราคาบิตคอยน์วันนี้'); assert.match(c.content, /1 BTC \(Bitcoin\) = 1,684,505\.58 บาท เปลี่ยน \+4\.25%/); assert.ok(web.urls().some(u => /sym=btc_thb/.test(u)));
    web.hits.length = 0; for (const q of ['ที่พักหัวหินวันหยุดปีใหม่', 'ค่าแรงวันหยุดนักขัตฤกษ์คิดยังไง', 'วิธีเขียน bitcoin wallet ด้วย python']) await get(q); assert.ok(!web.urls().some(u => /bot\.or\.th|bitkub/.test(u)), 'a hotel, wage or code question does not ask them');
  } finally { web.end(); }
});

test('own search: pages that do not fit stay out when others do, and Deep Research opens more pages and gets longer passages', async () => {
  const urls = Array.from({ length: 14 }, (_, i) => `https://s${i}.th/ev`), docs = urls.map((u, i) => [u, `สถานีชาร์จรถไฟฟ้า จังหวัดที่ ${i}`, 'สถานีชาร์จรถไฟฟ้า']), x = await filled(docs);
  const web = fakeWeb(Object.fromEntries(urls.map((u, i) => [u, page(docs[i][1], Array.from({ length: 60 }, (_, k) => `<p>สถานีชาร์จรถไฟฟ้าแห่งที่ ${k} ของจังหวัดที่ ${i} เปิดให้บริการทุกวัน</p>`).join(''))]))), opened = () => web.urls().filter(u => /\/ev$/.test(u)).length;
  try {
    const a = await quiet(() => ownSearch(x.env, 'สถานีชาร์จรถไฟฟ้า')), n = opened(); assert.equal(n, 9); assert.equal(a.results.length, 8); assert.ok(a.results[7].content.length < 800, 'the last pages are short in a chat'); web.hits.length = 0;
    const b = await quiet(() => ownSearch(x.env, 'สถานีชาร์จรถไฟฟ้า', { deep: true })); assert.equal(opened(), 12); assert.ok(b.results.every(r => r.content.length > 1900 && r.content.length < 2600), b.results.map(r => r.content.length).join());
  } finally { web.end(); }
});

// ---------- เว็บที่ไม่มีในรายชื่อ ----------
test('site names in a question: real addresses count, file names and code words do not', () => {
  const names = q => namedSites(q).sites.map(s => s.host).join();
  for (const [q, want] of [['jib.co.th ราคา RTX 5090', 'jib.co.th'], ['ดู https://shop.example-zz.com/pan ให้หน่อย', 'shop.example-zz.com'], ['site:notion.com pricing', 'notion.com'], ['linear.app vs height.app pricing', 'linear.app,height.app'], ['www.abc.company คืออะไร', 'www.abc.company'], ['Obsidian.md sync price', 'obsidian.md']]) assert.equal(names(q), want, q);
  for (const q of ['next.js 16 middleware', 'main.py อ่านไฟล์ data.csv', 'res.body is undefined', 'socket.io reconnect', 'os.path join', 'app.run debug', 'me@example.com ส่งเมลไม่ได้', 'kyber.hypatir.dev คืออะไร', 'Node 26.1.0', 'console.log ไม่ขึ้น', 'http://localhost:3000 เปิดไม่ได้', '192.168.1.1 เข้าไม่ได้']) assert.equal(names(q), '', q);
  assert.equal(namedSites('jib.co.th ราคา RTX 5090').rest, 'ราคา RTX 5090'); assert.equal(namedSites('site:notion.com/help pricing').sites[0].only, true); assert.equal(namedSites('a.com b.com c.com').sites.length, 2);
});

test('brand names: the official site from our own table, whole words only, the longest name first', () => {
  const at = q => officialOf(q).map(x => x.host).join(); for (const [q, want] of [['ออมสิน เบอร์โทร', 'www.gsb.or.th'], ['ธนาคารกรุงเทพ ค่าธรรมเนียม', 'www.bangkokbank.com'], ['jib ราคา RTX 5090', 'www.jib.co.th'], ['ปลูกมะนาวในกระถาง', ''], ['pea protein powder', ''], ['jibjab video maker', '']]) assert.equal(at(q), want, q);
  assert.equal(without('jib ราคา RTX 5090', 'jib'), 'ราคา rtx 5090'); assert.equal(without('Siam Paragon opening hours', 'siamparagon'), 'opening hours'); assert.equal(without('jibjab', 'jib'), 'jibjab');
  assert.equal(topSite('linear'), 'linear.app'); assert.equal(topSite('airtable'), 'airtable.com'); assert.equal(topSite('zzqqxx'), ''); assert.equal(isTop('www.airtable.com'), true); assert.equal(isTop('my-test-shop-zz.com'), false); assert.equal(isTop('www.jib.co.th'), true);
  for (const l of KNOWN.split('\n')) assert.match(l, /^[a-z0-9-]+(\.[a-z0-9-]+)+ \S/, l); assert.ok(TOP.split('\n').length > 10000);
});

test('chat: a question about a website or a known brand is searched before answering, work and pasted links are not', async () => {
  const { autoSearch } = await import('../src/ai.js'), env = { SEARCHIDX: {}, DB: { prepare: () => ({ bind: () => ({ first: async () => null, all: async () => ({ results: [] }) }), first: async () => null, all: async () => ({ results: [] }) }) } };
  for (const q of ['jib.co.th มี RTX 5090 ไหม', 'linear.app คืออะไร', 'ออมสิน เบอร์โทร', 'โฮมโปรเปิดกี่โมง']) assert.equal(await autoSearch(env, q), true, q);
  for (const q of ['เขียนโค้ดเรียก api.example.com ให้หน่อย', 'อ่าน https://example.com/a ให้หน่อย', 'ออมสินคือใคร', 'next.js middleware ทำงานยังไง', 'แปลข้อความนี้ให้หน่อย shop.example.com', 'สวัสดีครับ']) assert.equal(await autoSearch(env, q), false, q);
});

test('site list: every address once, no refused or foreign gambling names, the official sites are in it', () => {
  const l = seedHosts(), names = l.map(h => h.name), noW = n => n.replace(/^www\./, ''), bare = new Set(names.map(noW)); assert.equal(bare.size, names.length, 'www.a.th and a.th are one site'); assert.ok(l.length > 11000); for (const h of l) assert.match(h.name, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, h.name);
  for (const k of KNOWN.split('\n')) assert.ok(bare.has(noW(k.split(' ')[0])), k); for (const bad of ['puechkaset.com', 'x.ai', 'www.puechkaset.com']) assert.ok(!names.includes(bad), bad); assert.deepEqual(names.filter(n => junk(n)), []);
});

const shopHome = (host, find = true) => page('ร้านกระทะเหล็ก', `<p>${long('ร้านขายกระทะและเครื่องครัว')}</p><a href="/pan"><img alt="กระทะเหล็ก 28 ซม."></a><a href="/secret/pan">กระทะเหล็ก ราคาส่ง</a><a href="/about">เกี่ยวกับเรา</a>`, find ? `<script type="application/ld+json">{"@type":"WebSite","potentialAction":{"@type":"SearchAction","target":"https://${host}/find?q={search_term_string}"}}</script>` : '');
test('own search: a site named in the question is opened on the spot, by its own rules, and nothing about it is kept', async () => {
  const x = await filled([['https://a.th/pan', 'กระทะเหล็กหล่อ รีวิว', 'กระทะเหล็กหล่อรุ่นไหนดี']]), H = 'https://pan-shop-zz.com', web = fakeWeb({ [H + '/robots.txt']: 'User-agent: *\nDisallow: /secret', [H + '/']: shopHome('pan-shop-zz.com'), [H + '/pan']: page('กระทะเหล็ก 28 ซม.', `<p>${long('กระทะเหล็กเคลือบน้ำมัน')}</p><p>ราคา 590 บาท</p>`), [H + '/find?']: page('ผลการค้นหา', `<p>${long('ผลการค้นหา')}</p><a href="/pan">กระทะเหล็ก 28 ซม.</a>`), 'https://a.th/pan': page('กระทะเหล็กหล่อ รีวิว', `<p>${long('กระทะเหล็กหล่อรุ่นไหนดี')}</p>`) });
  try {
    const r = await quiet(() => ownSearch(x.env, 'pan-shop-zz.com ราคากระทะเหล็ก')), urls = web.urls().filter(u => u.startsWith(H)); assert.equal(r.results[0].url, H + '/pan'); assert.match(r.results[0].content, /590 บาท/); assert.equal(r.weak, false);
    assert.equal(urls[0], H + '/robots.txt', 'the rules are read first'); assert.ok(!urls.some(u => u.includes('/secret')), 'a closed part stays closed'); const s = urls.find(u => u.includes('/find?q=')); assert.match(decodeURIComponent(s), /q=กระทะเหล็ก/); assert.ok(!/zz\.com.*q=.*pan-shop/.test(s)); assert.ok(web.hits.filter(h => h.url.startsWith(H)).every(h => /KyberBot\/1\.0; \+https/.test(h.ua)));
    await new Promise(f => setTimeout(f, 20)); assert.equal(x.db.prepare("SELECT count(*) n FROM host WHERE name LIKE '%pan-shop%'").get().n + x.db.prepare("SELECT count(*) n FROM lk WHERE dom LIKE '%pan-shop%'").get().n, 0, 'a site only one customer mentioned is stored nowhere');
  } finally { web.end(); }
});

test('own search: a named site that says no is left alone and the AI is told why; the same for one that is down', async () => {
  const x = await filled([['https://a.th/pan', 'กระทะเหล็กหล่อ รีวิว', 'กระทะเหล็กหล่อรุ่นไหนดี']]), web = fakeWeb({ 'https://no-zz.com/robots.txt': 'User-agent: *\nDisallow: /', 'https://ai-zz.com/robots.txt': 'User-agent: *\nContent-Signal: ai-input=no\nAllow: /', 'https://wall-zz.com/robots.txt': [403, 'text/html', '<html>denied</html>'], 'https://down-zz.com/robots.txt': [500, 'text/html', 'x'], 'https://www.down-zz.com/robots.txt': [500, 'text/html', 'x'], 'https://js-zz.com/': '<html><head><title>แอป</title></head><body><div id="root"></div><script src="/a.js"></script></body></html>' });
  try {
    for (const [h, say] of [['no-zz.com', /asks AI tools in its robots\.txt/], ['ai-zz.com', /asks AI tools in its robots\.txt/], ['wall-zz.com', /does not let automated readers in/], ['down-zz.com', /could not be opened/], ['js-zz.com', /with scripts/]]) {
      const r = await quiet(() => ownSearch(x.env, h + ' ราคากระทะเหล็ก')); assert.match(r.note, say, h); assert.ok(r.note.startsWith(h), h); assert.ok(!r.results.some(z => z.url.includes(h)), h);
    }
    for (const h of ['no-zz.com', 'ai-zz.com', 'wall-zz.com']) assert.deepEqual(web.urls().filter(u => u.startsWith('https://' + h)), [`https://${h}/robots.txt`], 'nothing else is opened there');
  } finally { web.end(); }
});

test('own search: a brand without an address leads to its official site; words of the question go only to a site the customer means', async () => {
  const G = 'https://www.gsb.or.th', S = 'https://krathaone.co.th', x = await filled([['https://a.th/pan', 'กระทะเหล็กหล่อ รีวิว', 'กระทะเหล็กหล่อรุ่นไหนดี'], [S + '/', 'กระทะวัน ร้านเครื่องครัว', 'กระทะวันขายเครื่องครัว'], ['https://ball.th/9', 'ออมสิน เบอร์ 9 โทรหาแฟนบอล', 'นักเตะชื่อออมสิน เบอร์ 9 โทรหาแฟนบอล']]);
  const web = fakeWeb({ 'https://ball.th/9': page('ออมสิน เบอร์ 9 โทรหาแฟนบอล', `<p>${long('นักเตะชื่อออมสิน เบอร์ 9 โทรหาแฟนบอล')}</p>`), [G + '/']: page('ธนาคารออมสิน', `<p>${long('ธนาคารออมสินเพื่อสังคม')}</p><a href="/contact">ติดต่อเรา</a><a href="/loan">สินเชื่อ</a>`), [G + '/contact']: page('ติดต่อเรา', `<p>${long('ช่องทางติดต่อ')}</p><p>โทรศัพท์ 0-2299-8000</p>`), [S + '/']: shopHome('krathaone.co.th'), [S + '/pan']: page('กระทะเหล็ก 28 ซม.', `<p>${long('กระทะวันรุ่นใหม่')}</p><p>ราคา 640 บาท</p>`), 'https://www.lotuss.com/': '<html><head><title>Lotus\'s</title></head><body><div id="app"></div><script src="/a.js"></script></body></html>' });
  try {
    const r = await quiet(() => ownSearch(x.env, 'ออมสิน เบอร์โทร')); assert.equal(r.results[0].url, G + '/contact'); assert.match(r.results[0].content, /0-2299-8000/); assert.ok(!web.urls().includes(G + '/loan'));
    const g = await quiet(() => ownSearch(x.env, 'krathaone ราคากระทะเหล็ก')); assert.ok(g.results.some(z => z.url === S + '/pan' && /640 บาท/.test(z.content)), 'found by its name'); assert.ok(!web.urls().some(u => u.includes('/find?')), 'a site we guessed gets no words of the question');
    assert.match((await quiet(() => ownSearch(x.env, 'โลตัส เบอร์ call center'))).note, /^www\.lotuss\.com, the official site, draws its pages with scripts/);
  } finally { web.end(); }
});

test('names: which word is a name we do not know, how it may be spelled as an address, and when a page is about it', () => {
  const idf = { zub: 13, ai: 3, api: 3.4, react: 4, velnix: 14, zubai: 14, slip2go: 11 }, N = q => { const n = rareName(W.words(q), idf, w => w === 'react'); return n && n.parts.join('+'); };
  for (const [q, want] of [['Zub AI ราคา', 'zub+ai'], ['zubai คืออะไร', 'zub+ai'], ['Velnixe คืออะไร', 'velnixe'], ['react api', null], ['ปลูกมะนาวในกระถาง', null]]) assert.equal(N(q), want, q);
  const long0 = 'orchid watering schedule indoor humidity phalaenopsis', few = { orchid: 3, water: 3, schedule: 3, phalaenopsi: 14, repott: 14, repot: 14 }; assert.equal(rareName(W.words(long0), few, undefined, undefined, long0), null, 'a rare word late in a long query is a detail');
  const clear = (q, w) => rareName(W.words(q), { [W.stem(w)]: 14 }, undefined, undefined, q)?.clear; assert.equal(clear('repotting orchids at home', 'repotting'), false); assert.equal(clear('Repotting orchids at home', 'repotting'), false); for (const q of ['velnixe คืออะไร', 'pricing of Velnixe', 'velnixe ai pricing', 'Velnixe Pricing']) assert.equal(clear(q, 'velnixe'), true, q);
  const [one, two] = spell(['zub', 'ai']); for (const h of ['zub.ai', 'zubai.com', 'zub-ai.dev', 'zub-ai.co.th']) assert.ok(one.includes(h), h); assert.ok(!one.includes('zub.com'), 'a short first word alone means something else'); assert.ok(two.includes('zubai.shop')); assert.ok(one.length + two.length < 110); assert.ok(spell(['velnixe', 'ai'])[0].includes('velnixe.com')); assert.equal(spell(['zub', 'ai'], 'vip')[0][0], 'zubai.vip', 'the ending the customer typed comes first');
  const zub = saysName(['zub', 'ai']); for (const s of ['Zub AI | หน้าแรก', 'ใช้ ZubAI', 'zub-ai.dev', 'ราคาของ zub ai']) assert.ok(zub(s), s); for (const s of ['zub ละมั่ง', 'kazub ai', 'zub is a word. ai is not']) assert.ok(!zub(s), s); assert.ok(saysName(['velnixe', 'ai'])('Velnixe (VX Code)'));
  const at = (q, h) => { const n = splitName(q, h); return n && `${n.parts.join('+')}.${n.end}`; }; assert.equal(at('Zub Ai.dev ไงที่ให้บริการ Ai ค่ายดังๆ', 'ai.dev'), 'zub+ai.dev'); for (const [q, h] of [['ดู ai.dev', 'ai.dev'], ['open ai.dev', 'ai.dev'], ['compare linear.app', 'linear.app'], ['https://ai.dev', 'ai.dev']]) assert.equal(at(q, h), null, q);
  assert.deepEqual(partsOf('zubai.dev').parts, ['zub', 'ai']); assert.deepEqual(partsOf('zub.ai.dev').parts, ['zub', 'ai']); assert.equal(partsOf('zub-ai.co.th').end, 'co.th'); assert.equal(partsOf('a.b.c.dev'), null); assert.equal(partsOf('ai.dev'), null);
});

const dns = (...live) => ({ 'https://cloudflare-dns.com/dns-query?': u => { const h = new URL(u).searchParams.get('name'); return new Response(JSON.stringify(live.includes(h) ? { Status: 0, Answer: [{ type: 1, data: '203.0.113.9' }] } : { Status: 3 }), { headers: { 'content-type': 'application/dns-json' } }); } });
test('own search: a brand nobody wrote about is found by trying its name as an address; pages about something else are not passed on', async () => {
  const x = await filled([['https://a.th/ai', 'AI ค่ายดังมีอะไรบ้าง', 'รวม AI ค่ายดังที่ให้บริการในไทย ราคา แพ็กเกจ'], ['https://b.th/ai', 'รีวิว AI ให้บริการฟรี', 'AI ให้บริการฟรีค่ายดัง'], ['https://ai.dev/x', 'Build with AI', 'AI for developers']]), K = 'https://zub-ai.dev';
  const web = fakeWeb({ ...dns('zub-ai.dev', 'zubai.com', 'zubai.io', 'zub-ai.com', 'ai.dev'), [K + '/robots.txt']: 'User-agent: *\nAllow: /', [K + '/']: page('Zub AI — AI Models API', `<p>${long('Zub AI ให้บริการ AI หลายค่ายผ่าน API เดียว')}</p><a href="/pricing">Pricing</a>`), [K + '/pricing']: page('Pricing | Zub AI', `<p>${long('แพ็กเกจของ Zub AI ราคา 99 บาท')}</p>`),
    'https://zubai.com/': page('zubai.com', '<p>This domain is for sale. Buy this domain today and start your business with a great name for your company.</p>'), 'https://zubai.io/robots.txt': 'User-agent: *\nDisallow: /', 'https://zub-ai.com/': page('Hosting default', `<p>${long('Something else entirely without the name')}</p>`), 'https://ai.dev/': page('Google tools', `<p>${long('Build with models')}</p>`),
    'https://a.th/ai': page('AI ค่ายดังมีอะไรบ้าง', `<p>${long('รวม AI ค่ายดังที่ให้บริการในไทย')}</p>`), 'https://b.th/ai': page('รีวิว AI ให้บริการฟรี', `<p>${long('AI ให้บริการฟรีค่ายดัง')}</p>`) });
  try {
    let told = [];
    for (const q of ['Zub AI', 'Zub Ai.dev ไงที่ให้บริการ Ai ค่ายดังๆ', 'zubai.dev', 'Zub AI ราคา แพ็กเกจ']) {
      const r = await quiet(() => ownSearch(x.env, q, { see: h => { told = h; } })); assert.ok(told.includes('zub-ai.dev'), 'the page can say which sites are being opened'); assert.ok(r.results.length && r.results.every(z => z.url.startsWith(K)), q + ' ' + r.results.map(z => z.url).join(' ')); assert.match(r.note, /zub-ai\.dev was found by trying the name as an address/, q); assert.equal(r.weak, false, q);
    }
    assert.match((await quiet(() => ownSearch(x.env, 'Zub AI ราคา แพ็กเกจ'))).results[0].content + '', /99 บาท|หลายค่าย/); assert.deepEqual(web.urls().filter(u => u.startsWith('https://zubai.io')).filter(u => !u.endsWith('/robots.txt')), [], 'a closed site is asked for its rules and nothing more'); assert.ok(!web.urls().some(u => /^https:\/\/ai\.dev\/(?:robots\.txt)?$/.test(u)), 'the other company is not opened');
    const none = await quiet(() => ownSearch(x.env, 'Zorviqtal ให้บริการ AI ราคา')); assert.deepEqual(none.results, []); assert.equal(none.stop, true); assert.match(none.note, /No page we could read mentions "zorviqtal".*Do not search for it again/);
    const code = await quiet(() => ownSearch(x.env, 'zorviqtalError: AI is undefined()')); assert.equal(code.stop, undefined, 'a name in an error message is not a brand');
  } finally { web.end(); }
});
test('chat: for a name nobody knows the model gets the plain note and an empty list, not the closest pages', async () => {
  const { webSearch, resultText } = await import('../src/ai.js'), t = await makeEnv(), x = await filled([['https://a.th/ai', 'AI ให้บริการค่ายดัง ราคา', 'รวม AI ค่ายดังที่ให้บริการในไทย']]), web = fakeWeb({ ...dns(), 'https://a.th/ai': page('AI ให้บริการค่ายดัง ราคา', `<p>${long('รวม AI ค่ายดังที่ให้บริการในไทย')}</p>`) });
  try {
    await t.DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('web_search','1')").run().catch(() => {}); const r = await quiet(() => webSearch({ ...t.env, ...x.env }, 'Zorviqtal ให้บริการ AI ราคา'));
    assert.equal(r.length, 0); assert.equal(r.stop, true); assert.match(r.note, /^No page we could read mentions/); assert.ok(!r.down); const ok = await quiet(() => webSearch({ ...t.env, ...x.env }, 'AI ให้บริการค่ายดัง ราคา')); assert.ok(ok.length); assert.ok(!ok.stop); assert.match(resultText(ok), /a\.th/);
  } finally { web.end(); }
});

test('chat: results are numbered through the whole answer, so [n] always means the nth source', async () => {
  const { LOGO_NOTE, resultText } = await import('../src/ai.js'), one = [{ title: 'A', url: 'https://a.dev/', content: 'aa' }, { title: 'B', url: 'https://b.dev/', content: 'bb' }], two = [{ title: 'C', url: 'https://c.dev/', content: 'cc' }, { title: 'A', url: 'https://a.dev/', content: 'more' }];
  assert.equal(resultText(one), `[1] A\nhttps://a.dev/\naa\n\n[2] B\nhttps://b.dev/\nbb\n\n${LOGO_NOTE}`); assert.equal(resultText(two, [...one, two[0]]), `[3] C\nhttps://c.dev/\ncc\n\n[1] A\nhttps://a.dev/\nmore\n\n${LOGO_NOTE}`);
  assert.equal(resultText([]), ''); assert.ok(LOGO_NOTE.length < 150 && /only|for a page/.test(LOGO_NOTE), 'one short line: it is sent with every search');
});

test('own search: a question our index answers well opens no extra site', async () => {
  const docs = ['a', 'b', 'c'].map(h => [`https://${h}.th/lime`, 'วิธีปลูกมะนาวในกระถาง ' + h, 'ปลูกมะนาวในกระถางให้ออกลูก']), x = await filled([...docs, ['https://limeman.co.th/', 'มะนาวแมน สวนมะนาว', 'สวนมะนาว']]), web = fakeWeb(Object.fromEntries(docs.map(([u, t, b]) => [u, page(t, `<p>${long(b)}</p>`)])));
  try { const r = await quiet(() => ownSearch(x.env, 'วิธีปลูกมะนาวในกระถาง')); assert.equal(r.weak, false); assert.ok(!web.urls().some(u => /robots|limeman/.test(u))); } finally { web.end(); }
});

test('structured data: phone, address, hours and prices written for programs reach the text once', () => {
  const ld = o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`, org = { '@graph': [{ '@type': 'Organization', name: 'ร้านดี', telephone: '02-111-2222', address: { streetAddress: '1 ถนนสุขุมวิท', postalCode: '10110' }, openingHoursSpecification: { dayOfWeek: ['http://schema.org/Monday', 'http://schema.org/Tuesday', 'http://schema.org/Friday'], opens: '09:00', closes: '18:00' }, contactPoint: { '@type': 'ContactPoint', telephone: '1130', contactType: 'customer service' } }] }, prod = { '@type': 'Product', name: 'กระทะ 28 ซม.', offers: { '@type': 'Offer', price: 590, priceCurrency: 'THB', availability: 'https://schema.org/InStock' }, review: { author: { '@type': 'Person', name: 'นาง ก', telephone: '081-000-0000' } } };
  const L = W.ldFacts(ld(org) + ld(prod) + '<script type="application/ld+json">{broken</script>'); assert.match(L.who.join('\n'), /ร้านดี: โทร \/ Tel: 02-111-2222 · ที่อยู่ \/ Address: 1 ถนนสุขุมวิท 10110 · เวลาเปิด \/ Hours: Monday - Friday 09:00 - 18:00/); assert.match(L.who.join('\n'), /customer service: โทร \/ Tel: 1130/); assert.ok(!/081-000/.test(JSON.stringify(L)), 'people who wrote reviews are not contact data'); assert.deepEqual(L.sells, ['ราคา / Price: กระทะ 28 ซม. 590 THB (InStock)']);
  const body = `<p>${long('ร้านขายเครื่องครัวคุณภาพ')}</p>`; assert.match(W.pageFacts(page('ร้านดี', body, ld(org)), 'https://dee.th/').text, /1130/); assert.ok(!/1130/.test(W.pageFacts(page('บทความ', body, ld(org)), 'https://dee.th/blog/1').text), 'only front and contact pages'); assert.match(W.pageFacts(page('กระทะ', body, ld(prod)), 'https://dee.th/p/1').text, /กระทะ 28 ซม\. 590 THB/);
});

test('links on a page: menu and footer both kept, the search address a site publishes is understood', () => {
  const many = Array.from({ length: 1500 }, (_, i) => `<a href="/p/${i}">สินค้า ${i}</a>`).join(''), l = anchors(`<body>${many}<a href="/return-policy">การคืนสินค้า</a></body>`, 'https://big.th/'); assert.equal(l.length, 1000); assert.equal(l[0][0], 'https://big.th/p/0'); assert.equal(l.at(-1)[1], 'การคืนสินค้า');
  assert.equal(searchBox('<script type="application/ld+json">{"potentialAction":{"@type":"SearchAction","target":{"urlTemplate":"https:\\/\\/a.th\\/?s={search_term_string}"}}}</script>', 'https://a.th/'), 'https://a.th/?s=QQQ'); assert.equal(searchBox('<script type="application/ld+json">{"@type":"SearchAction","target":"https://other.th/?s={q}"}</script>', 'https://a.th/'), '');
});

test('collector: finds new sites by links, three different owners have to link to it, and it stays careful', async () => {
  const to = '<a href="https://good-zz.com/x">ดี</a><a rel="nofollow" href="https://ad-zz.com/">โฆษณา</a><a href="https://www.facebook.com/a">fb</a><a href="https://ufabet-zz.com/">เว็บ</a><a href="https://shop.ru/">ru</a>'; assert.deepEqual(outHosts(to + '<a href="https://b.a.th/">ย่อย</a>', 'https://a.th/'), ['good-zz.com']);
  const x = await makeIndex(), front = (t, l = '') => page(t, `<p>${long('ข้อความแนะนำตัวของเว็บนี้ ' + t)}</p>${l}`), web = fakeWeb({ 'https://a.th/': front('เว็บหนึ่ง', to), 'https://b.th/': front('เว็บสอง', to), 'https://sub.b.th/': front('เว็บสองย่อย', to), 'https://c.th/': front('เว็บสาม', to), 'https://good-zz.com/': front('เว็บใหม่', '<a href="https://next-zz.com/">ต่อ</a>'), 'https://jp-zz.com/': '<html lang="ja"><head><title>こんにちは世界のニュース</title></head><body><p>' + 'こんにちは世界。'.repeat(60) + '</p></body></html>' });
  const go = async (...names) => { x.db.exec('UPDATE host SET due=9e15'); for (const n of names) x.db.prepare('UPDATE host SET due=0, lease=0 WHERE name=?').run(n); await quiet(() => crawlTick({}, { ms: 9000, lanes: 4, gap: 1, call: x.call })); }, heard = () => x.db.prepare('SELECT dom,n FROM lk').all().map(r => ({ ...r })), row = n => x.db.prepare('SELECT * FROM host WHERE name=?').get(n);
  await x.call('seed', { hosts: ['a.th', 'b.th', 'sub.b.th', 'c.th'].map(name => ({ name, kind: 'th', w: .5, cap: 20 })), ver: 'v' });
  try {
    await go('a.th', 'b.th', 'sub.b.th'); assert.deepEqual(heard(), [{ dom: 'good-zz.com', n: 2 }], 'two addresses of one owner count once'); assert.equal((await x.call('grow')).add, 0);
    await go('c.th'); await x.call('grow'); assert.equal(JSON.parse(row('good-zz.com').js).found, 1); assert.equal(heard().length, 0); assert.equal((await x.call('stats')).found, 1);
    await go('good-zz.com'); assert.equal(row('good-zz.com').kind, 'th', 'its language is read from its front page'); assert.equal(heard().length, 0, 'a site found this way cannot recommend others');
    await x.call('links', { asked: ['private-test-zz.com'] }); assert.equal(heard().length, 0); assert.equal(row('private-test-zz.com'), undefined, 'an address only a customer named is not written down'); await x.call('links', { asked: ['jp-zz.com'], sure: ['jp-zz.com'] }); assert.equal(row('jp-zz.com').cap, 120, 'a well-known one joins');
    await go('jp-zz.com'); assert.equal(row('jp-zz.com').st, 'lang');
  } finally { web.end(); }
});

test('shortened HTML without quotes around values: links, noindex, dates and phone numbers are read all the same', () => {
  const h = `<!doctype html><html lang=en><head><title>Manual</title><meta name=robots content=noindex><link rel=canonical href=https://a.dev/docs/></head><body><a href=intro/>Intro</a><a class=x href=/docs/api/ title="API page">API</a><a href=/docs/ads/ rel=nofollow>Ads</a><a href=https://b.dev/>Other</a><a href="/docs/two words">Two</a><main class=markdown-body><p>${long('How to install the program on your own computer')}</p><time datetime=2026-12-20T10:00:00Z>20 Dec</time></main><footer><a href=tel:+6621234567>Call</a></footer></body></html>`;
  assert.deepEqual(W.pageLinks(h, 'https://a.dev/docs/'), ['https://a.dev/docs/intro/', 'https://a.dev/docs/api/', 'https://a.dev/docs/two%20words']); assert.deepEqual(anchors(h, 'https://a.dev/docs/').slice(0, 2), [['https://a.dev/docs/intro/', 'Intro'], ['https://a.dev/docs/api/', 'API']]);
  const f = W.pageFacts(h, 'https://a.dev/docs/'); assert.equal(f.noindex, true, 'the owner does not want it in an index'); assert.equal(f.canon, 'https://a.dev/docs/'); assert.equal(new Date(f.pub).toISOString().slice(0, 10), '2026-12-20'); assert.match(W.pageFacts(h, 'https://a.dev/contact').text, /\+6621234567/);
});

test('collector: links without quotes are followed, and only the sites whose front page seemed to have none are looked at again for it', async () => {
  const x = await makeIndex(), body = `<p>${long('Everything about the settings of this program')}</p>`, home = (t, l) => `<!doctype html><html lang=en><head><title>${t}</title><link rel=alternate type=application/rss+xml href=/feed.xml></head><body>${l}<main><h1>${t}</h1>${body}</main></body></html>`;
  const web = fakeWeb({ 'https://a.dev/robots.txt': '', 'https://a.dev/': home('Manual A', '<a href=setup/>Setup</a>'), 'https://a.dev/setup/': page('Setup of A', body), 'https://a.dev/feed.xml': '<rss><channel><item><title>News of A</title><link>https://a.dev/news-of-a</link></item></channel></rss>', 'https://a.dev/news-of-a': page('News of A', body), 'https://b.dev/robots.txt': '', 'https://b.dev/': home('Manual B', '') });
  await x.call('seed', { hosts: ['a.dev', 'b.dev'].map(name => ({ name, kind: 'code', w: .8, cap: 50 })), ver: 'v' }); for (const [name, links0] of [['a.dev', 0], ['b.dev', 40]]) x.db.prepare('UPDATE host SET js=? WHERE name=?').run(JSON.stringify({ v: 5, rt: Date.now(), r: [], home: Date.now(), maps: [], links0 }), name);
  try {
    for (let i = 0; i < 2; i++) { x.db.exec('UPDATE host SET due=0, lease=0'); await quiet(() => crawlTick({}, { ms: 9000, lanes: 2, gap: 1, seed: false, call: x.call })); }
    const got = x.db.prepare('SELECT url FROM doc ORDER BY url').all().map(r => r.url); assert.ok(got.includes('https://a.dev/setup/') || got.includes('https://a.dev/setup'), got.join(' ')); assert.ok(got.some(u => u.includes('news-of-a')), got.join(' '));
    assert.ok(!web.urls().includes('https://b.dev/'), 'its front page had links before: nothing to look for'); assert.ok(x.db.prepare('SELECT js FROM host').all().every(r => JSON.parse(r.js).v === 6));
  } finally { web.end(); }
});

test('collector: a newer version looks at every site again once, and tries the usual site map when robots.txt lists only news', async () => {
  const x = await makeIndex(), body = `<p>${long('เนื้อหาของหน้านี้ยาวพอสมควร')}</p>`, web = fakeWeb({ 'https://a.th/robots.txt': 'Sitemap: https://a.th/news-sitemap.xml', 'https://a.th/news-sitemap.xml': '<urlset></urlset>', 'https://a.th/sitemap.xml': '<urlset><url><loc>https://a.th/old-story</loc></url></urlset>', 'https://a.th/': page('หน้าแรก', body), 'https://a.th/old-story': page('เรื่องเก่าที่ยังมีคนถาม', body) });
  await x.call('seed', { hosts: [{ name: 'a.th', kind: 'news', w: .8, cap: 50 }], ver: 'v' }); x.db.prepare('UPDATE host SET js=?').run(JSON.stringify({ v: 4, rt: Date.now(), home: Date.now(), maps: [], en: 1 }));
  try { for (let i = 0; i < 2; i++) { x.db.exec('UPDATE host SET due=0, lease=0'); await quiet(() => crawlTick({}, { ms: 9000, lanes: 1, gap: 1, call: x.call })); } const js = JSON.parse(x.db.prepare('SELECT js FROM host').get().js); assert.equal(js.v, 6); assert.equal(js.en, 1, 'its own settings stay'); assert.ok(web.urls().includes('https://a.th/sitemap.xml')); assert.equal(x.db.prepare("SELECT count(*) n FROM doc WHERE url='https://a.th/old-story'").get().n, 1); assert.equal(web.urls().filter(u => u === 'https://a.th/').length, 1, 'only once'); } finally { web.end(); }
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

test('API search: programs that only read the results still hear why the site that was asked for could not be read', async () => {
  const x = await filled([['https://a.th/pan', 'กระทะเหล็กหล่อ รีวิว', 'กระทะเหล็กหล่อรุ่นไหนดี']]), t = await makeEnv({ SEARCHIDX: x.ns }), { data: k } = await t.json('/api/keys', { method: 'POST', cookie: (await t.user({ balance: 10 })).cookie, body: { name: 'Desktop' } });
  const web = fakeWeb({ 'https://wall-zz.com/robots.txt': [403, 'text/html', '<html>denied</html>'], 'https://a.th/pan': page('กระทะเหล็กหล่อ รีวิว', `<p>${long('กระทะเหล็กหล่อรุ่นไหนดี')}</p>`) }), ask = query => quiet(() => t.json('/v1/web_search', { method: 'POST', headers: { authorization: 'Bearer ' + k.key }, body: { query } }));
  try {
    const { data: r } = await ask('wall-zz.com ราคากระทะเหล็กหล่อ'); assert.equal(r.results[0].url, 'https://wall-zz.com/'); assert.match(r.results[0].content, /does not let automated readers in/); assert.match(r.note, /^wall-zz\.com/); assert.ok(r.results.slice(1).every(z => z.url === 'https://a.th/pan'));
    const { data: s } = await ask('กระทะเหล็กหล่อ รีวิว'); assert.equal(s.results[0].url, 'https://a.th/pan'); assert.equal(s.note, undefined);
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

test('admin page: numbers, a try-it search, and sites that can be switched off or added by an admin only', async () => {
  const x = await filled([['https://a.go.th/wage', 'ค่าแรงขั้นต่ำ 2570', 'ค่าแรงขั้นต่ำเชียงใหม่ 380 บาท'], ['https://b.th/cafe', 'ร้านกาแฟน่าน', 'กาแฟ']]), t = await makeEnv({ SEARCHIDX: x.ns }), adm = await t.user({ role: 'admin' }), view = await t.user({ role: 'viewer' }), u = await t.user();
  const get = who => t.json('/api/admin/search', { cookie: who.cookie }), post = (who, body) => t.json('/api/admin/search', { method: 'POST', cookie: who.cookie, body }), web = fakeWeb({ 'https://a.go.th/wage': page('ค่าแรงขั้นต่ำ 2570', `<p>${long('ค่าแรงขั้นต่ำเชียงใหม่ 380 บาทต่อวัน')}</p>`) });
  try {
    await ensureToolCost(t.env); const add = t.DB.raw.prepare("INSERT INTO tool_usage (user_id,kind,qty,cost,src,ref,created_at) VALUES (1,'search',1,0,'chat',?,?)"), now = Date.now(); for (const [ref, at] of [['own/ok/900', now], ['own/ok/1500', now - 2 * DAY], ['own/weak/2100', now], ['own/none/700', now - 9 * DAY], ['', now]]) add.run(ref, at);
    const d = (await get(adm)).data; assert.equal(d.stats.docs, 2); assert.deepEqual([d.d1.n, d.d1.weak, d.d1.reserve, d.d7.n, d.d7.ok, d.d7.ms, d.bots, d.on], [2, 1, 1, 3, 2, 1500, 1, true]); assert.ok([401, 403].includes((await get(u)).status));
    const r = (await quiet(() => post(adm, { op: 'try', q: 'ค่าแรงขั้นต่ำ 2570 เชียงใหม่' }))).data; assert.equal(r.results[0].url, 'https://a.go.th/wage'); assert.match(r.results[0].content, /380/); assert.equal(r.weak, false); assert.equal((await post(adm, { op: 'try', q: ' ' })).status, 400);
    assert.deepEqual((await post(adm, { op: 'sites', q: 'https://A.go.th/x', st: '*' })).data.hosts.map(h => [h.name, h.n]), [['a.go.th', 1]]);
    assert.ok((await post(view, { op: 'site', name: 'a.go.th' })).status === 403, 'someone who only looks cannot switch a site off'); assert.equal((await post(adm, { op: 'site', name: 'a.go.th' })).data.ok, true); assert.equal((await ask(x.call, 'ค่าแรงขั้นต่ำ 2570')).hits.length, 0, 'its pages leave the results');
    assert.deepEqual((await post(adm, { op: 'sites', st: 'off' })).data.hosts.map(h => h.name), ['a.go.th']); await post(adm, { op: 'site', name: 'a.go.th', on: true }); assert.equal((await ask(x.call, 'ค่าแรงขั้นต่ำ 2570')).hits.length, 1);
    assert.equal((await post(adm, { op: 'site', name: 'https://www.new-site.co.th/x', on: true, kind: 'news' })).data.added, true); assert.equal((await post(adm, { op: 'site', name: 'not a site', on: true })).status, 400); assert.equal((await post(adm, { op: 'site', name: 'unknown.th' })).status, 404);
    assert.deepEqual((await post(adm, { op: 'sites', q: 'new-site' })).data.hosts.map(h => [h.name, h.kind, h.st]), [['www.new-site.co.th', 'news', '']]);
    assert.equal((await t.json('/api/admin/settings', { method: 'PUT', cookie: adm.cookie, body: { search_bots: '4' } })).status, 200); assert.equal((await get(adm)).data.bots, 4);
  } finally { web.end(); }
});
