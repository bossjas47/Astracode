// check_package (src/pkgcheck.js): ถาม npm กับ PyPI ก่อนเขียนโค้ด และตรวจไฟล์ที่ AI เพิ่งแก้ · registry จำลอง ไม่ออกอินเทอร์เน็ต
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';
import { askedPkg, checkPackages, cmp, deadLinks, depsOf, forget, pySatisfies, satisfies, wrongDeps } from '../src/pkgcheck.js';

const NPM = 'https://registry.npmjs.org/', now = new Date().toISOString(), js = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } });
const npm = { zubkit: { '3.2.1': { peerDependencies: { zubcore: '^3.0.0' }, types: 'x.d.ts' }, '2.0.0': {}, '1.0.0': {} }, zubcore: { '2.5.0': { types: 'x' } }, oldthing: { '1.0.0': { deprecated: 'use zubkit instead' } }, holey: { '4.0.0': {} } };
const py = { zubapi: { v: '0.120.0', all: ['0.120.0', '0.110.1', '0.99.0'] } };
/** registry จำลอง · down = ไม่ตอบ */
function registry({ down = false } = {}) {
  const f0 = globalThis.fetch, hits = [];
  globalThis.fetch = async (u, o = {}) => {
    u = decodeURIComponent(String(u?.url || u)); if (/^http:\/\/(localhost|127)/.test(u)) return f0(u, o); hits.push(u); if (down) throw new TypeError('no network');
    if (u.startsWith(NPM + '-/v1/search')) return js({ objects: [{ package: { name: 'zubkit', description: 'The kit' }, downloads: { weekly: 2e6 } }] });
    if (u.startsWith(NPM + '-/npm/v1/security')) return js(JSON.parse(o.body).holey ? { holey: [{ title: 'Code runs from input', severity: 'high', vulnerable_versions: '<4.0.2' }] } : {});
    let m = /^https:\/\/registry\.npmjs\.org\/([\w-]+)\/([\w.-]+)$/.exec(u); if (m) { const p = npm[m[1]], v = m[2] === 'latest' ? p && Object.keys(p)[0] : m[2]; return p?.[v] ? js({ name: m[1], version: v, ...p[v] }) : js({ error: 'not found' }, 404); }
    m = /^https:\/\/api\.npmjs\.org\/versions\/([\w-]+)\//.exec(u); if (m) return js({ downloads: Object.fromEntries(Object.keys(npm[m[1]] || {}).map(v => [v, 5])) }); if (/^https:\/\/api\.npmjs\.org\/downloads/.test(u)) return js({ downloads: 12000 });
    m = /^https:\/\/pypi\.org\/pypi\/([\w-]+)\/(?:([\w.]+)\/)?json$/.exec(u); if (m) { const p = py[m[1]], v = m[2] || p?.v; return p?.all.includes(v) ? js({ info: { name: m[1], version: v, requires_python: '>=3.10', classifiers: [] }, urls: [{ upload_time_iso_8601: now }], releases: Object.fromEntries(p.all.map(x => [x, [{}]])), vulnerabilities: [] }) : js({}, 404); }
    if (/^https:\/\/cdn\.jsdelivr\.net\//.test(u)) return new Response(null, { status: /gone/.test(u) ? 404 : 200 }); return js({}, 404);
  };
  forget(); return { hits, end: () => { globalThis.fetch = f0; forget(); } };
}

test('versions: order, ranges as package.json writes them, and Python ranges', () => {
  assert.ok(cmp('10.0.0', '9.9.9') > 0 && cmp('1.0.0-beta.2', '1.0.0') < 0);
  for (const [v, r, ok] of [['18.3.1', '^18', true], ['19.0.0', '^18.2.0', false], ['0.2.5', '^0.2.3', true], ['0.3.0', '^0.2.3', false], ['1.4.9', '~1.4', true], ['1.5.0', '~1.4.2', false], ['5.0.0', '>=4 <6', true], ['3.1.0', '1.x || >=3', true], ['2.0.0', '1 - 2', true], ['1.0.0', '*', true], ['1.0.0', 'github:a/b', null], ['1.0.0', '1.0.0', true]]) assert.equal(satisfies(v, r), ok, `${v} in ${r}`);
  for (const [v, r, ok] of [['4.2.1', '>=4,<5', true], ['5.0', '>=4,<5', false], ['1.4.5', '~=1.4.2', true], ['1.5.0', '~=1.4.2', false], ['2.3.1', '==2.3.*', true], ['2.4.0', '==2.3.*', false]]) assert.equal(pySatisfies(v, r), ok, `${v} in ${r}`);
});
test('names as a model writes them', () => {
  assert.deepEqual(askedPkg('@zub/kit-x@^5'), { reg: 'npm', name: '@zub/kit-x', want: '^5' }); assert.deepEqual(askedPkg('pypi:zubapi==0.110'), { reg: 'pypi', name: 'zubapi', want: '==0.110' }); assert.deepEqual(askedPkg('zubapi[standard]>=0.1', 'pypi'), { reg: 'pypi', name: 'zubapi', want: '>=0.1' }); assert.equal(askedPkg('zubapi', 'pypi').reg, 'pypi');
  for (const x of ['', 'a b', '../x', 'https://x.dev']) assert.equal(askedPkg(x), null, x);
  assert.deepEqual(depsOf('web/package.json', '{"dependencies":{"a":"^1","b":"workspace:*","c":"file:../c"},"devDependencies":{"d":"2"}}').map(d => d.name), ['a', 'd']); assert.deepEqual(depsOf('requirements.txt', '# x\nzubapi==0.1  # y\n-r other.txt\ngit+https://x/y\n').map(d => d.name), ['zubapi']); assert.deepEqual(depsOf('package.json', '{bad'), []);
});
test('one call says what exists, what is latest, what is dead, what has holes and what does not fit together', async () => {
  const w = registry(); try {
    const r = await checkPackages({ packages: ['zubkit', 'zubcore', 'zubkitt', 'oldthing', 'holey', 'fs', 'pypi:zubapi>=0.100,<0.115', 'pypi:cv2', 'pypi:json'] }), l = n => r.text.split('\n- ').find(x => x.includes(' ' + n + ':'));
    assert.match(l('zubkit'), /latest 3\.2\.1.*12K downloads a week.*needs zubcore \^3\.0\.0/); assert.match(l('zubkitt'), /NOT USABLE, it does not exist on npm.*Closest: zubkit \(2M downloads a week\): The kit/); assert.match(l('oldthing'), /DEPRECATED: use zubkit instead/); assert.match(l('holey'), /KNOWN SECURITY HOLE[\s\S]*Code runs from input \(high\)/);
    assert.match(l('fs'), /built into Node\.js: import it as node:fs/); assert.match(l('zubapi'), /latest 0\.120\.0.*installs 0\.110\.1.*Python >=3\.10/); assert.match(l('cv2'), /package to install is opencv-python/); assert.match(l('json'), /standard library/); assert.match(r.text, /DO NOT FIT TOGETHER: zubkit@3\.2\.1 needs zubcore \^3\.0\.0, but zubcore here is 2\.5\.0/); assert.equal(r.bad, 5);
    assert.match((await checkPackages({ packages: ['zubkit@^9'] })).text, /has no version that matches \^9; latest is 3\.2\.1/); assert.match((await checkPackages({ packages: ['zubkit@^2'] })).text, /\^2 installs 2\.0\.0/);
    assert.match((await checkPackages({})).text, /^Error: give at least one/); assert.equal((await checkPackages({ packages: Array.from({ length: 14 }, (_, i) => 'p' + i) })).list.length, 10);
  } finally { w.end(); }
});
test('a registry that does not answer is said as such: never "fine", never "does not exist"', async () => {
  const w = registry({ down: true }); try { const r = await checkPackages({ packages: ['zubkit', 'pypi:zubapi'] }); assert.equal(r.list.filter(p => p.err).length, 2); assert.equal((r.text.match(/could not be checked now/g) || []).length, 2); assert.deepEqual(await wrongDeps(new Map([['package.json', '{"dependencies":{"nope-zz":"1"}}'], ['a.html', '<script src="https://cdn.jsdelivr.net/npm/gone@1/x.js">']]), new Set(['package.json', 'a.html'])), []); } finally { w.end(); }
});
test('after the AI edits: only what it added and only what is surely wrong', async () => {
  const w = registry(); try {
    const files = new Map([['package.json', '{"dependencies":{"legacy-zz":"1","zubkit":"^3","madeup-zz":"^1","zubcore":"^7"}}'], ['requirements.txt', 'zubapi==9.9\nzubapi>=0.1\n'], ['index.html', '<script src="https://cdn.jsdelivr.net/npm/gone@1/x.js"></script><script src="https://cdn.jsdelivr.net/npm/zubkit@3/x.js"></script>']]);
    const l = await wrongDeps(files, new Set(files.keys()), new Map([['package.json', '{"dependencies":{"legacy-zz":"1"}}']])), t = l.join('\n'); assert.equal(l.length, 4, t);
    assert.match(t, /package\.json: the package "madeup-zz" does not exist on npm/); assert.match(t, /"zubcore" has no version that matches "\^7" \(latest is 2\.5\.0\)/); assert.match(t, /requirements\.txt: "zubapi" has no version that matches ==9\.9/); assert.match(t, /index\.html: this link answers 404.*gone@1/); assert.ok(!t.includes('legacy-zz'));
    assert.deepEqual(await deadLinks('https://cdn.jsdelivr.net/npm/${name}@1/x.js https://example.com/gone.js'), []);
  } finally { w.end(); }
});

const put = (res, o) => res.write('data: ' + JSON.stringify(o) + '\n\n'), end = (res, why) => { put(res, { choices: [{ delta: {}, finish_reason: why }], usage: { prompt_tokens: 10, completion_tokens: 5 } }); res.end('data: [DONE]\n\n'); }, call = (res, name, a) => { put(res, { choices: [{ delta: { tool_calls: [{ index: 0, id: 'c' + name, type: 'function', function: { name, arguments: JSON.stringify(a) } }] } }] }); end(res, 'tool_calls'); };
test('Code: the model checks packages itself, and a made-up dependency it writes is sent back to be fixed once', async () => {
  let n = 0; const fm = await fakeModel((q, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); n++;
    if (n === 1) return call(res, 'check_package', { packages: ['zubkit', 'zubkitt'] });
    if (n === 2 || n === 3) { put(res, { choices: [{ delta: { content: 'I wrote the package file with the kit you asked for, and it is ready to install and run on your machine now.' } }] }); return call(res, 'write_file', { path: 'package.json', content: JSON.stringify({ name: 'x', dependencies: n === 2 ? { 'madeup-zz': '^1' } : { zubkit: '^3' } }) }); }
    put(res, { choices: [{ delta: { content: 'Done.' } }] }); end(res, 'stop'); });
  const t = await makeEnv({ K: 'k' }), u = await t.user(), m = addModel(t.DB, { name: 'C', base_url: fm.url }), plan = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6 }), db = t.DB.raw; await t.json('/api/version'); db.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id); db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const { data: p } = await t.json('/api/projects', { method: 'POST', cookie: u.cookie, body: { name: 'P', empty: true } }); await t.json(`/api/projects/${p.id}/file`, { method: 'PUT', cookie: u.cookie, body: { path: 'a.js', content: '1' } }); const w = registry();
  try {
    const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, project_id: p.id, text: 'make a package file' } })); await Promise.all(t.ctx.pending);
    const s = ev.filter(e => e.step?.k === 'pkg').at(-1).step; assert.deepEqual([s.st, s.n, s.bad, s.err, s.q], ['ok', 2, 1, 0, 'zubkit, zubkitt']); assert.match(fm.hits[1].body.messages.find(x => x.role === 'tool').content, /zubkitt: NOT USABLE/);
    const back = JSON.stringify(fm.hits[2].body.messages); assert.match(back, /madeup-zz\\?\\?" does not exist on npm|madeup-zz.{0,8} does not exist on npm/); assert.ok(fm.hits.length <= 5, String(fm.hits.length));
  } finally { w.end(); }
});
