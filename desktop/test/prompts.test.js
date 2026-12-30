// ข้อความระบบของ Agent: ประกอบจากตาราง layers.js (ไฟล์เดียวกับเว็บ) · โมเดล Uncen คงเดิมทุกตัวอักษร · ชิ้นที่แก้จากหลังบ้านโหลดโดยไม่ทำให้งานล้มหรือค้าง (promptsync.js)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { AGENT_TOOLS, SUB_TOOLS, SUB_ROLE, agentSystem, layered } = require('../agenttools');
const { builtinSkills, skillIndex } = require('../skills');
const { PIECES, HARD_LINE, pieceOf } = require('../layers');
const { promptSync, clean } = require('../promptsync');

const sys = (o = {}) => agentSystem({ root: '/p', os: 'linux', rules: '', model: 'claude-opus-5.6', ...o });
const sha = s => require('crypto').createHash('sha256').update(s).digest('hex').slice(0, 16);
const NAMES = new Set(AGENT_TOOLS.map(t => t.function.name)), named = s => [...new Set(s.match(/\b[a-z]+(?:_[a-z]+)+\b/g))]; // คำที่มีขีดล่างในข้อความ = ชื่อเครื่องมือ
const MODELS = ['claude-opus-5.6', 'claude-sonnet-5.6', 'chatgpt-6.3-astra', 'gemini-3.8-flash', 'deepseek-4.1-flash-1214', 'grok-4.7'];

test('normal models: the text comes from the table, says where the agent runs, and names only tools it has', () => {
  for (const model of MODELS) for (const o of [{}, { cloud: true, without: ['screenshot_url', 'browser', 'task'] }, { without: ['screenshot_url', 'task'] }, { code: false }]) {
    const s = sys({ model, ...o }); assert.match(s, /^You are Kyber Agent/); assert.match(s, /Working folder: \/p\nOS: linux/); assert.doesNotMatch(s, /\{\{|undefined|\[object/, model);
    for (const n of named(s)) assert.ok(NAMES.has(n) && !o.without?.includes(n), n + ' is a tool of this place');
    for (const h of ['Which instruction counts', 'Who you write for', 'Being right', 'How to work', 'What to deliver', 'Before you finish', 'This model']) assert.equal(s.split('# ' + h + '\n').length, 2, h + ' once: ' + model);
  }
  assert.match(sys(), /user's own computer/); assert.doesNotMatch(sys(), /cloud machine/); assert.match(sys({ cloud: true }), /cloud machine of Kyber/); assert.doesNotMatch(sys({ cloud: true }), /Desktop app/);
  assert.match(sys(), /helpers \(task\)/); assert.doesNotMatch(sys({ without: ['task'] }), /\(task\)/);
});

test('helpers get only what they can use, with their role on top', () => {
  const s = agentSystem({ root: '/p', os: 'linux', rules: '', old: false, helper: true }) + '\n\n' + SUB_ROLE.explore;
  for (const n of named(s)) assert.ok(SUB_TOOLS.has(n), n); assert.match(s, /Being right[\s\S]*You are an Explore helper/); assert.doesNotMatch(s, /This model|Before you finish|Who you write for/);
  assert.ok(s.length < sys().length * 0.8);
});

test('the coding discipline is in the table now: normal models do not get it twice, Uncen models keep the skill', () => {
  assert.equal(layered('claude-opus-5.6', null), true); assert.equal(layered('deepseek-uncen-1214', null), false); assert.equal(layered('deepseek-uncen-1214', { edits: {}, uncen: true }), true);
  assert.equal(builtinSkills({ text: 'แก้บั๊ก', table: true }), ''); assert.match(builtinSkills({ text: 'แก้บั๊ก' }), /coding discipline/); assert.match(builtinSkills({ text: 'ทำแอนิเมชัน 3D ด้วย three.js', table: true }), /^## Skill: Three\.js/);
  assert.match(skillIndex(), / · coding \(/); assert.doesNotMatch(skillIndex(true), /coding \(coding/); assert.match(skillIndex(true), /threejs \(/);
  assert.match(sys(), /narrowest check that can fail/); assert.doesNotMatch(sys({ code: false }), /narrowest check that can fail/);
});

test('Uncen models: the whole text is the one they had before the table, in every place it is used', () => {
  const full = { root: 'C:\\งาน\\shop', os: 'win32 10.0', rules: '(KYBER.md)\nuse tabs', map: 'src/\n  a.js', extra: '## Skill: x\n1. y' }, short = { root: '/p', os: 'x', rules: '' };
  for (const [model, a, b] of [['deepseek-uncen-1214', '22bfaa9be64f091d', 'f1d1ee53e2861e55'], ['chatgpt-6.2-sol-uncen', '0960043915601592', '648f21e2c84359a2'], ['qwen-uncen-lite', '22bfaa9be64f091d', 'f1d1ee53e2861e55'], ['x-abliterated', 'dc0b15a16221d6c8', 'e8c93b16e1b8eb97']]) {
    assert.equal(sha(agentSystem({ ...short, model })), a, model); assert.equal(sha(agentSystem({ ...full, model })), b, model);
    assert.equal(sha(agentSystem({ ...full, model, cloud: true, code: false, without: ['task'], prompts: { uncen: false, edits: { 'place.agent.scope': { text: 'changed' } } } })), b, 'nothing from the table or the back office reaches it while the switch is off');
  }
  assert.equal(sha(agentSystem({ ...full, old: true })), 'e8c93b16e1b8eb97', 'terminal program'); assert.equal(sha(agentSystem({ root: '/p', os: 'linux', rules: '', old: true, helper: true }) + '\n\n' + SUB_ROLE.explore), '2c05e579f37cd8e1', 'helper');
});

test('Uncen models with the switch on use their side of the table, and the hard line cannot be edited away', () => {
  const s = sys({ model: 'deepseek-uncen-1214', prompts: { uncen: true, edits: { 'core.hard': { off: 1 }, 'core.hard@uncen': { text: 'x' } } } });
  const both = sys({ model: 'deepseek-uncen-1214', prompts: { uncen: true, edits: { 'place.agent.team': { text: '- Shared, edited.' }, 'core.reader': { text: 'normal' }, 'core.reader@uncen': { text: 'own' } } } }); assert.match(both, /- Shared, edited\./); assert.match(both, /# Who you write for\nown\n/); // ชิ้นที่ใช้คำเดียวกันทุกโมเดลแก้ที่เดียว ชิ้นที่มีฉบับแยกแก้แยก
  assert.ok(s.includes(HARD_LINE)); assert.match(s, /^You are Kyber Agent/); assert.ok(!sys().includes(HARD_LINE), 'normal models never had this line');
});

test('one job, one text: the same input gives the same letters, and the project parts stay at the end in today\'s order', () => {
  const o = { map: 'src/a.js', rules: 'use tabs', extra: '## Skill: x', prompts: { uncen: false, edits: { 'place.agent.team': { off: 1 } } } }, s = sys(o); assert.equal(sys(o), s);
  assert.ok(s.endsWith('\n\nProject map (generated when the task started; may be incomplete, verify with tools before relying on it):\nsrc/a.js\n\nProject rules from the folder (follow them):\nuse tabs\n\n## Skill: x'));
  assert.ok(s.startsWith(sys({ prompts: o.prompts })), 'the part before the project is the same for every project in the same folder');
  assert.ok(!PIECES.some(p => p.at.includes('agent') && (p.v || []).includes('day')), 'no date: it would change the text at midnight');
});

test('pieces edited in the back office: text, off, and locked pieces that ignore edits', () => {
  const E = edits => sys({ prompts: { uncen: false, edits } });
  assert.match(E({ 'place.agent.scope': { text: '- Changed by the owner.' } }), /# What to deliver\n- Changed by the owner\./); assert.doesNotMatch(E({ 'place.agent.team': { off: 1 } }), /\(task\)/);
  assert.match(E({ 'place.agent.where': { text: 'Folder {{root}} on {{os}}.' } }), /Folder \/p on linux\./);
  const lock = PIECES.find(p => p.lock && p.at.includes('agent') && p.t); if (lock) assert.equal(E({ [lock.id]: { off: 1 } }), E({}));
});

const answer = (d, o = {}) => ({ ok: true, status: 200, headers: new Headers(o.etag ? { etag: o.etag } : {}), json: async () => d, ...o });
const EDIT = { v: 1, uncen: false, edits: { 'place.agent.team': { text: '- Work alone.' } } };

test('prompt loader: asks once in 10 minutes, sends the etag, keeps the copy on 304', async () => {
  let at = 1e6; const seen = [], q = [answer(EDIT, { etag: 'W/"a1"' }), { ok: false, status: 304, headers: new Headers() }, answer({ v: 1, uncen: false, edits: {} }, { etag: '"b2"' })];
  const get = promptSync({ site: 'https://s', key: () => 'k1', now: () => at, fetchImpl: async (u, o) => { seen.push([u, o.headers]); return q.shift(); } });
  const [a, b] = await Promise.all([get(), get()]); assert.equal(seen.length, 1, 'two jobs starting together ask once'); assert.deepEqual(a, { edits: EDIT.edits, uncen: false }); assert.equal(a, b);
  assert.equal(seen[0][0], 'https://s/v1/agent/prompts'); assert.equal(seen[0][1].authorization, 'Bearer k1'); assert.equal(seen[0][1]['if-none-match'], undefined);
  at += 9.9 * 60e3; assert.equal(await get(), a); assert.equal(seen.length, 1);
  at += 60e3; assert.equal(await get(), a); assert.equal(seen.length, 2); assert.equal(seen[1][1]['if-none-match'], 'W/"a1"');
  at += 11 * 60e3; assert.deepEqual((await get()).edits, {}, 'an edit taken back in the back office is taken back here');
});

test('prompt loader: offline, refused, broken or slow answers never fail or hold up a job', async () => {
  let at = 1e6, n = 0, act = async () => { throw new Error('offline'); };
  const get = promptSync({ site: 'https://s', key: 'k', now: () => at, wait: 60, fetchImpl: (...a) => { n++; return act(...a); } }), none = { edits: {}, uncen: false };
  assert.deepEqual(await get(), none); await get(); assert.equal(n, 1, 'after a failure it waits a minute'); assert.match(sys({ prompts: await get() }), /helpers \(task\)/, 'built-in text');
  for (const bad of [async () => answer('<html>'), async () => answer({ v: 2, edits: {} }), async () => answer({ v: 1, edits: [] }), async () => answer(null), async () => answer({}, { ok: false, status: 500 }), async () => ({ ...answer(EDIT), json: async () => { throw new Error('not JSON'); } })]) { at += 61e3; act = bad; assert.deepEqual(await get(), none); }
  at += 61e3; act = async () => answer(EDIT); assert.deepEqual((await get()).edits, EDIT.edits);
  at += 11 * 60e3; act = () => new Promise(() => {}); const t = Date.now(), still = await get(); assert.ok(Date.now() - t < 1500); assert.deepEqual(still.edits, EDIT.edits, 'the last good copy stays');
  let asked = 0; const noKey = promptSync({ site: 'https://s', key: () => '', fetchImpl: async () => { asked++; return answer(EDIT); } }); assert.deepEqual(await noKey(), none); assert.equal(asked, 0, 'not signed in yet: no request');
});

test('prompt loader: the last good copy survives a restart, a broken file is ignored', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kyp-')), file = path.join(dir, 'sub', 'agent-prompts.json'), off = async () => { throw new Error('offline'); };
  try {
    await promptSync({ site: 'https://s', key: 'k', file, fetchImpl: async () => answer(EDIT, { etag: '"a1"' }) })();
    for (let i = 0; i < 100 && !(fs.existsSync(file) && fs.statSync(file).size); i++) await new Promise(r => setTimeout(r, 10));
    let tag; const again = promptSync({ site: 'https://s', key: 'k', file, fetchImpl: async (u, o) => { tag = o.headers['if-none-match']; throw new Error('offline'); } }); assert.deepEqual((await again()).edits, EDIT.edits); assert.equal(tag, '"a1"');
    fs.writeFileSync(file, '{"v":1,'); assert.deepEqual(await promptSync({ site: 'https://s', key: 'k', file, fetchImpl: off })(), { edits: {}, uncen: false });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('prompt loader: pieces this version cannot use are dropped one by one, the rest is used', () => {
  const own = PIECES.find(p => p.at.includes('agent') && !p.lock && p.u), good = { 'place.agent.team': { text: 'ok' }, 'place.agent.plan': { off: 1, at: 5 } };
  const d = { v: 1, uncen: false, edits: { ...good, 'gone.piece': { text: 'x' }, 'core.hard': { off: 1 }, 'place.agent.where': { text: 'no folder' }, 'place.agent.look': { text: '  ' }, 'place.agent.edit': { text: 'x'.repeat(12001) }, 'place.agent.run': { text: 5 }, 'place.agent.done': null, [PIECES.find(p => !p.at.includes('agent') && !p.lock).id]: { text: 'x' }, ...(own ? { [own.id + '@uncen']: { text: 'y' } } : {}) } };
  assert.deepEqual(clean(d), { edits: { 'place.agent.team': { text: 'ok' }, 'place.agent.plan': { off: 1 } }, uncen: false }); assert.equal(pieceOf('core.hard').lock, 1);
  if (own) assert.deepEqual(clean({ v: 1, uncen: true, edits: { [own.id + '@uncen']: { text: 'y' } } }), { edits: { [own.id + '@uncen']: { text: 'y' } }, uncen: true });
});

test('terminal program: a normal model gets the table with the owner\'s edits, an Uncen model its old text', { timeout: 60e3 }, async () => {
  const seen = [], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kycli-')), site = require('http').createServer((q, res) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => {
    if (q.url === '/v1/agent/prompts') { res.setHeader('etag', '"a1"'); if (q.headers['if-none-match'] === '"a1"') { res.statusCode = 304; return res.end(); } return res.end(JSON.stringify({ v: 1, uncen: false, edits: { 'place.agent.craft': { text: '- Craft: edited.' } } })); }
    if (q.url === '/v1/chat/completions') { seen.push(JSON.parse(b).messages[0].content); res.writeHead(200, { 'content-type': 'text/event-stream' }); return res.end('data: {"choices":[{"delta":{"content":"เสร็จแล้ว"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'); }
    res.writeHead(404); res.end('{}');
  }); }); await new Promise(ok => site.listen(0, '127.0.0.1', ok));
  const run = async model => { const n = seen.length, p = require('child_process').spawn(process.execPath, [path.join(__dirname, '..', 'cli.js'), 'สวัสดี', '--mode', 'yolo', '--model', model, '--dir', dir, '--key', 'sk-astra-x'], { env: { ...process.env, KYBER_SITE: 'http://127.0.0.1:' + site.address().port, HOME: dir, USERPROFILE: dir, ASTRA_KEY: '', NODE_OPTIONS: '', NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1' }, stdio: ['pipe', 'ignore', 'inherit'] }); await new Promise(ok => p.on('exit', ok)); return seen[n]; };
  try {
    const s = await run('claude-sonnet-5.6'); assert.match(s, /terminal program/); assert.match(s, /- Craft: edited\./); assert.match(s, /# This model\nWork fast and direct/); assert.doesNotMatch(s, /\(task\)|\{\{/);
    assert.ok(fs.existsSync(path.join(dir, '.astra', 'agent-prompts.json')), 'kept for the next start');
    const o = await run('deepseek-uncen-1214'); assert.ok(o.startsWith(agentSystem({ root: dir, os: `${process.platform} ${os.release()}`, rules: '', old: true })), 'the same words as before, without a model note'); assert.doesNotMatch(o, /edited|Model note/);
  } finally { site.closeAllConnections(); site.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
