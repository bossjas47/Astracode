import test from 'node:test';
import assert from 'node:assert/strict';
import { runDex } from '../src/dex.js';
import { makeEnv, addModel } from './helpers.mjs';
import { checkWatch, checkSite, safeUrl, checkGithub, GH } from '../src/dexwatch.js';

const site = 'https://example.org', repo = 'team/project', base = GH + '/repos/' + repo;
function fake(routes, origin = site) {
  const map = new Map(Object.entries(routes).map(([path, data]) => [origin + path, data]));
  const calls = [], cancelled = [];
  let active = 0, peak = 0;
  async function f(url, timeout, init = {}) {
    const key = String(url);
    calls.push({ key, timeout, init });
    const { status = 200, body = '', type = 'text/html', location, delay } = map.get(key) || { status: 404 };
    peak = Math.max(peak, ++active);
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    else await Promise.resolve();
    active--;
    if (!status) throw Error('offline');
    return { status, ok: status >= 200 && status < 300,
      headers: { get: name => name === 'location' ? location : type },
      text: async () => typeof body === 'string' ? body : JSON.stringify(body),
      body: { cancel: () => cancelled.push(key) } };
  }
  return { f, calls, cancelled, peak: () => peak, urls: () => calls.map(c => c.key) };
}

test('unsafe URLs never reach fetch', async () => {
  const mock = fake({});
  for (const host of ['localhost', 'a.localhost.', '127.0.0.1', '8.8.8.8', '[::1]', 'example.org:8443', 'user@example.org']) {
    const url = 'https://' + host;
    assert.equal(safeUrl(url), null);
    assert.equal((await checkSite(url, mock.f)).ok, false);
  }
  assert.equal(mock.calls.length, 0);
});

test('breadth first, depth two, same origin, assets and slow pages', async () => {
  const mock = fake({
    '/': { body: `<title> Start </title><a href="/a"><a href="/a#x"><a href="/b"><a href="/x.pdf">
      <a href="https://outside.org"><img src="/a.png"><link href="/style" rel="stylesheet">` },
    '/a': { delay: 25, body: '<a href="/z"><a href="/deep"><script src="/js"></script>' },
    '/b': { body: '<a href="/z"><a href="/dead"><a href="/gone">' },
    '/deep': { body: '<a href="/third">' }, '/dead': { status: 0 }, '/gone': { status: 410 },
    '/style': {}, '/js': { status: 503 }
  });
  const r = await checkSite(site, mock.f, { slowMs: 10 });
  assert.equal(r.title, 'Start');
  assert.equal(r.checked, 7);
  assert.deepEqual(mock.urls().slice(0, 7), ['/', '/a', '/b', '/z', '/deep', '/dead', '/gone'].map(p => site + p));
  assert.equal(mock.calls.length, 10);
  assert.ok(r.slow.some(x => x.path === '/a' && x.ms > 10));
  assert.deepEqual(r.broken, [{ path: '/dead', status: 0, from: '/b' }, { path: '/gone', status: 410, from: '/b' }, { path: '/z', status: 404, from: '/a' }]);
  assert.deepEqual(r.assets_broken, [{ path: '/a.png', status: 404, from: '/' }, { path: '/js', status: 503, from: '/a' }]);
  assert.ok(mock.cancelled.includes(site + '/style'));
  assert.ok(mock.calls.every(({ timeout }, i) => timeout <= (i ? 8000 : 12000)));
});

test('page, asset, concurrency and global budgets', async () => {
  const body = Array.from({ length: 80 }, (_, i) => `<a href="/p${i}"><img src="/i${i}">`).join('');
  for (const [pages, checked, total] of [[undefined, 25, 55], [3, 3, 33], [45, 45, 60], [100, 60, 60]]) {
    const mock = fake({ '/': { body } });
    const r = await checkSite(site, mock.f, { pages });
    assert.equal(r.checked, checked);
    assert.equal(mock.calls.length, total);
    assert.equal(mock.peak(), 6);
  }
});

test('manual redirects and HTML byte limit', async () => {
  const mock = fake({ '/': { body: '<a href="/go">' + 'ก'.repeat(140000) + '<a href="/late">' },
    '/go': { status: 302, location: 'https://outside.org/' } });
  await checkSite(site, mock.f);
  assert.deepEqual(mock.urls(), [site + '/', site + '/go']);
  assert.ok(mock.calls.every(c => c.init.redirect === 'manual'));
});

test('forms use GET only, retain defaults and skip external actions', async () => {
  const mock = fake({
    '/': { body: `<form method=POST action="/missing"></form>
      <form action="/q"><input name=q><input type=hidden name=id value=8><select name=s><option selected value=a>A</option></select></form>
      <form action="http://other.org"><textarea name=a></textarea></form>
      <form action="https://other.org"><input name=x></form><a href="/more">` },
    '/more': { body: '<form action="/save" method="post"><input name=t></form>' },
    '/save': { status: 405 }, '/q': {}, '/q?q=test&id=8&s=a': { status: 500 }
  });
  const r = await checkSite(site, mock.f);
  assert.equal(r.forms, 5);
  assert.deepEqual(r.form_issues.map(x => x.issue).sort(), ['action-broken', 'get-form-fails', 'insecure-action', 'no-named-fields']);
  assert.deepEqual(mock.urls(), ['/', '/more', '/missing', '/q', '/q?q=test&id=8&s=a', '/save'].map(p => site + p));
  assert.ok(mock.calls.every(c => c.init.method === undefined || c.init.method === 'GET'));
  assert.equal(r.sig, (await checkSite(site, mock.f)).sig);
});

test('identical action and GET submission share a single request', async () => {
  const mock = fake({ '/': { body: '<form action="/empty"></form>' } });
  const r = await checkSite(site, mock.f);
  assert.deepEqual(mock.urls(), [site + '/', site + '/empty']);
  assert.equal(r.form_issues.length, 3);
});

const routes = {
  '': { body: { default_branch: 'main' } },
  '/commits/main/status': { body: { sha: 'abc', statuses: [{ context: 'deploy', state: 'error', target_url: 'd' }] } },
  '/commits/abc/check-runs?per_page=50': { body: { check_runs: [{ conclusion: 'failure', name: 'lint', html_url: 'l' }, { conclusion: 'success' }] } },
  '/pulls?state=open&per_page=50': { body: [8, 1].map(number => ({ number, title: 'PR', updated_at: new Date(Date.now() - number * 864e5).toISOString() })) },
  '/issues?state=open&sort=created&direction=desc&per_page=20': { body: [
    { created_at: '2025-01-03', pull_request: {} }, { created_at: '2025-01-02', number: 4, title: 'bug', html_url: 'b' }, { created_at: '2025-01-01' }
  ] },
  '/dependabot/alerts?state=open&per_page=100': { status: 403 },
  '/releases/latest': { status: 404 }
};
test('GitHub resolves head and reports checks, PRs and recent issues in seven GETs', async () => {
  const mock = fake(routes, base);
  const r = await checkGithub(repo, 'token', mock.f, Date.parse('2025-01-01'));
  assert.equal(mock.calls.length, 7);
  assert.ok(mock.calls.every(c => !c.init.method || c.init.method === 'GET'));
  assert.ok(mock.calls.every(c => c.init.headers.authorization === 'Bearer token'));
  assert.ok(r.ok && r.sig);
  assert.equal(r.head, 'abc');
  assert.deepEqual(r.failing, [{ name: 'lint', url: 'l' }, { name: 'deploy', url: 'd' }]);
  assert.deepEqual(r.prs, { open: 2, stale: [{ number: 8, title: 'PR', days: 8 }] });
  assert.deepEqual(r.issues_new, [{ number: 4, title: 'bug', url: 'b' }]);
  assert.equal(r.alerts, null);
  assert.equal(r.release, null);
});
test('GitHub alert count and release timestamp', async () => {
  const mock = fake({ ...routes, '/dependabot/alerts?state=open&per_page=100': { body: [{}] },
    '/releases/latest': { body: { tag_name: 'v1', published_at: '2025-02-01' } } }, base);
  const r = await checkGithub(repo, '', mock.f);
  assert.equal(r.alerts, 1);
  assert.deepEqual(r.release, { tag: 'v1', at: Date.parse('2025-02-01') });
});
test('repository failures stop early', async () => {
  for (const status of [404, 401, 0]) {
    const mock = fake({ '': { status } }, base);
    const r = await checkGithub(repo, '', mock.f);
    assert.ok(!r.ok && r.err);
    assert.equal(mock.calls.length, 1);
    assert.equal((await checkGithub('bad', '', mock.f)).ok, false);
    assert.equal(mock.calls.length, 1);
  }
});

const url = 'https://shop.example/page', host = 'shop.example', now = Date.UTC(2026,0,1);
const probe = { DEX_TLS_PROBE_URL:'https://probe.example/' };

// Drive the Worker callbacks with split text and nested hidden content.
class FixtureRewriter {
  handlers = [];
  on(selector, handler) { this.handlers.push([selector,handler]); return this; }
  transform(r) {
    return { text: async () => {
      const [[,hidden],[selector,match]] = this.handlers;
      const stack = [];
      for (const part of (await r.text()).match(/<[^>]+>|[^<]+/g) || []) {
        if (part.startsWith('</')) stack.pop()?.();
        else if (part.startsWith('<')) {
          const tagName = part.match(/\w+/)[0];
          let end;
          const e = { tagName, onEndTag(fn) { end = fn; } };
          if (['script','style'].includes(tagName)) hidden.element(e);
          if (selector === tagName || part.includes((selector[0] === '#' ? 'id' : 'class') + '="' + selector.slice(1) + '"')) match.element(e);
          stack.push(end);
        } else for (const text of part) match.text({ text });
      }
    } };
  }
}

function watcher(check, watch = url, env = {}) {
  let state;
  return async (body, count = 0, failure = false) => {
    const prev = structuredClone(state);
    const r = await checkWatch(check, watch, state, {
      env, HTMLRewriter: FixtureRewriter, now,
      fetch: async () => body instanceof Response ? body : new Response(typeof body === 'string' ? body : JSON.stringify(body))
    });
    state = JSON.parse(JSON.stringify(r.state));
    assert.equal(Boolean(state.errors), failure, r.log);
    assert.equal(r.cards.length, count, r.log);
    if (failure) assert.deepEqual(state.baseline, prev?.baseline ?? null);
    if (count) assert.match(r.cards[0].key, /^w:\w+:[0-9a-f]+:\d+:[0-9a-f]+$/);
    return r;
  };
}
const fail = () => new Response('', { status:503 });
async function cycle(run, first, repeat, change) {
  await run(first);
  await run(repeat);
  await run(fail(),0,true);
  const r = await run(change,1);
  await run(change);
  return r.cards[0];
}

test('price uses seeded minor units across small moves and invalid pages', async () => {
  const run = watcher({ type:'price', selector:'.price', currency:'USD', direction:'down', percent:5 });
  const page = x => '<p class="price">' + x + '</p>';
  await run(page('USD 1,000.00'));
  await run(page('970'));
  for (const x of ['EUR 920','1.000,00','90-95','0','']) await run(page(x),x === '90-95' ? 1 : 0,true);
  await run('<p>900</p>',0,true);
  assert.match((await run(page('$920'),1)).cards[0].title,/down 8%/);
  await run(page('920'));
});

test('text ignores hidden chunks, normalizes NFC, loses a phrase, returns and changes again', async () => {
  const run = watcher({ type:'text', selector:'#terms', contains:'Returns' });
  const page = x => '<div id="terms">' + x + '</div>';
  const a = page('Returns café. Other.');
  const b = page('Gone.');
  const card = await cycle(run,a,page('Ret<script>bad</script>urns   cafe\u0301. Changed.'),b);
  await run(a,1);
  assert.notEqual((await run(b,1)).cards[0].key,card.key);
  await run(a+a,0,true);
  await run('<p>missing</p>',0,true);
});

test('RSS and Atom deduplicate, resolve links and escape CDATA', async () => {
  const run = watcher({ type:'feed' });
  const rss = ids => '<rss><channel>' + ids.map(id => '<item><guid>' + id + '</guid><title><![CDATA[<post>]]></title></item>').join('') + '</channel></rss>';
  const card = await cycle(run,rss([1,2]),rss([2,1]),rss([3,3,2]));
  assert.match(card.title,/1 new/);
  assert.match(card.body,/&lt;post&gt;/);
  const atom = link => '<a:feed><a:entry><link href="' + link + '"/></a:entry></a:feed>';
  await cycle(watcher({type:'feed'}),atom('/one'),atom('https://shop.example/one'),atom('/two'));
});

test('release identity survives edits and excludes prereleases and drafts', async () => {
  const run = watcher({type:'release',mode:'release',prerelease:false},'owner/project');
  await cycle(run,[{id:1}],[{id:1,name:'edited'},{id:2,prerelease:true},{id:3,draft:true}],[{id:2}]);
  await run(new Response('',{status:401}),0,true);
  await cycle(watcher({type:'release',mode:'tag'},'owner/project'),[],[],[{name:'v1'}]);
});

test('DNS compares MX priority, ignores order and TTL, distinguishes NXDOMAIN', async () => {
  const run = watcher({type:'dns',rr:'MX'},host);
  const mx = (data, TTL) => ({name:'Shop.example.',type:15,data,TTL});
  const answer = (...Answer) => ({ Status:0, Answer });
  await cycle(run,answer(mx('10 MAIL.',5)),answer(mx('10 mail',10),mx('10 mail',20)),answer(mx('20 mail',10)));
  await run({Status:2},0,true);
  await run(answer(),1);
  await run({Status:3},1);
});

test('sitemap requires a complete bounded same-origin urlset', async () => {
  const run = watcher({type:'sitemap',limit:2});
  const map = (...paths) => '<urlset>' + paths.map(p => '<url><loc>' + p + '</loc></url>').join('') + '</urlset>';
  await cycle(run,map('/a','/b'),map('/b#x','/a'),map('/a','/c?a=1&amp;b=2'));
  for (const bad of [map(),map('/a').slice(0,-1),map('https://other.example'),map('a','b','c'),'<sitemapindex/>',
    '<!DOCTYPE urlset>'+map('a'),map('&evil;'),map('a').replace('<url>','<url x=y>'),map('<a>'.repeat(32) + '</a>'.repeat(32))]) await run(bad,bad === map('https://other.example') ? 1 : 0,true);
});

test('TLS is opt-in, uses fresh matching observations and resets on renewal', async () => {
  const check = {type:'tls',days:[30,14,7,1,0]};
  assert.match((await watcher(check,host)('')).log,/unavailable/);
  const run = watcher(check,host,probe);
  const cert = (days, fingerprint = 'first') => ({ host,fingerprint,notAfter:new Date(now+days*864e5).toISOString(),observedAt:new Date(now).toISOString() });
  await cycle(run,cert(31),cert(31),cert(30));
  await run({...cert(7),observedAt:new Date(now-3600001).toISOString()},0,true);
  await run({...cert(7),host:'other.example'},0,true);
  await run(cert(7),1);
  await run(cert(-1),1);
  await run(cert(-2));
  await run(cert(90,'second'));
  await run(cert(7,'second'),1);
  await watcher(check,host,probe)(cert(1),1);
});

test('latency cancels bodies, filters a spike and latches through two healthy windows', async () => {
  let state, time = now, canceled = 0;
  async function sample(ms, count = 0) {
    const r = await checkWatch({type:'latency',ratio:1.5,minMs:500},url,state,{
      now:()=>time, fetch:async (_,init) => {
        assert.equal(init.cache,'no-store');
        time += ms;
        return new Response(new ReadableStream({cancel(){ canceled++; }}),{status:ms ? 200 : 503});
      }
    });
    assert.equal(r.cards.length,count,r.log);
    state = r.state;
  }
  for (const ms of [100,100,100,100,100,100,100,900,100,100,0,900,900]) await sample(ms);
  await sample(900,1);
  for (const ms of [900,900,100,100]) await sample(ms);
  await sample(100,1);
  assert.equal(canceled,19);
});

test('public checks fail closed, reject redirects, cap reads and open one fix card', async () => {
  const check = {type:'feed'};
  let calls = 0;
  for (const bad of ['http://shop.example','https://127.1','https://host.local','https://[::1]','https://shop.example:444','https://shop.example/#fragment','https://astracode.panderx.xyz']) {
    await checkWatch(check,bad,{}, {fetch:()=>calls++});
  }
  assert.equal(calls,0);
  { // ไม่มี DEX_EGRESS: ใช้ fetch ของ Worker (ไม่ใช่ปิดตาย)
    const real = globalThis.fetch; let hit = null;
    globalThis.fetch = async (u, i) => { hit = { u, i }; return new Response('<rss><channel><item><guid>a</guid><title>A</title></item></channel></rss>', { headers: { 'content-type': 'application/rss+xml' } }); };
    try { await checkWatch(check,url,{}); } finally { globalThis.fetch = real; }
    assert.equal(hit?.u, new URL(url).href); assert.equal(hit.i.redirect, 'manual');
  }
  const run = watcher(check);
  await run(new Response('',{status:302}),0,true);
  await run('x'.repeat(409601),0,true);
  assert.equal((await run(fail(),1,true)).cards[0].sev,'fix');
  await run(fail(),0,true);
  await run('<feed/>');
});

test('runDex batches state, thread, dismissal and recovery without model calls', async t => {
  let hits = 0;
  t.mock.method(globalThis, 'fetch', async () => { hits++; throw new Error('unexpected model call'); });
  const {env,DB,user} = await makeEnv(), u = await user();
  addModel(DB,{name:'M',base_url:'https://model.example'});
  await runDex(env,{id:-1},u);
  try { DB.raw.exec('ALTER TABLE dexes ADD COLUMN extra_json TEXT'); } catch { /* Studio already added it */ }
  const id = DB.raw.prepare("INSERT INTO dexes(user_id,name,goal,kind,watch,extra_json,created_at) VALUES (?,'News','Read','watch',?,?,?)").run(u.id,url,JSON.stringify({check:{type:'feed'}}),now).lastInsertRowid;
  const row = () => DB.raw.prepare('SELECT * FROM dexes WHERE id=?').get(id);
  const run = (value, d = row()) => runDex(env,d,u,{fetch:async () => new Response(value)});
  const feed = '<feed><entry><id>1</id></entry></feed>';
  await run('<feed/>');
  const stale = row();
  assert.equal((await run(feed)).cards,1);
  assert.equal((await run(feed,stale)).status,'stale');
  DB.raw.exec("UPDATE dex_items SET status='done'");
  assert.equal((await run(feed)).cards,0);
  for (let i=0;i<4;i++) await run('broken');
  await run(feed);
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM dex_items WHERE status='done'").get().n,2);
  assert.equal(DB.raw.prepare('SELECT count(*) n FROM dex_msgs').get().n,2);
  assert.equal(row().busy,null);
  assert.equal(hits,0);
});

test('deadline covers stalled reads and incomplete responses never replace a baseline', async t => {
  const check = {type:'feed'}, body = '<feed/>';
  const {state} = await watcher(check)(body);
  const short = await checkWatch(check,url,state,{fetch:async () => new Response(body,{headers:{'Content-Length':'100'}})});
  assert.equal(short.state.errors,1);
  assert.equal(short.state.baseline,true);

  t.mock.timers.enable({apis:['setTimeout']});
  let started, canceled = false, signal;
  const reading = new Promise(resolve => { started = resolve; });
  const pending = checkWatch(check,url,state,{fetch:async (_, init) => {
    signal = init.signal;
    return new Response(new ReadableStream({pull(){ started(); },cancel(){ canceled = true; }}));
  }});
  await reading;
  t.mock.timers.tick(8000);
  const result = await pending;
  assert.match(result.log,/timed out/);
  assert.ok(signal.aborted && canceled);
  assert.equal(result.state.baseline,true);
});

test('bindings and fixed destinations use a single credential-free manual GET', async () => {
  const calls = [];
  const fetch = async (address, init) => {
    calls.push({address,init});
    return new Response('<feed/>');
  };
  const env = {DEX_EGRESS:{fetch},DEX_TLS_PROBE:{fetch}};
  await checkWatch({type:'feed'},url,{}, {env});
  await checkWatch({type:'tls'},host,{}, {env});
  await checkWatch({type:'dns',rr:'TXT'},host,{}, {fetch});
  await checkWatch({type:'release',mode:'tag'},repo,{}, {fetch});
  await checkWatch({type:'release',mode:'tag'},'owner/..',{}, {fetch});
  assert.deepEqual(calls.map(x => x.address),[
    url, 'https://probe.invalid/certificate?host=shop.example',
    'https://cloudflare-dns.com/dns-query?name=shop.example&type=TXT',
    'https://api.github.com/repos/team/project/tags?per_page=50'
  ]);
  for (const {init} of calls) {
    assert.equal(init.method,'GET');
    assert.equal(init.redirect,'manual');
    assert.equal(init.credentials,undefined); // Workers ไม่มีคุกกี้ และ credentials ทำให้ fetch บางรุ่น throw
    assert.equal(init.headers.Authorization,undefined);
  }
});
