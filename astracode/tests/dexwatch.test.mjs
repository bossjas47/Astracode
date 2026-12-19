import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSite, safeUrl, checkGithub, GH } from '../src/dexwatch.js';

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
