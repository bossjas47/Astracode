// งานของ OpenDex บนบัญชีของลูกค้าเอง (dexjobs.js + accounts.js + cliruns.js): ไฟล์เดินทางถูกที่ ทำต่อจากงานที่หยุดเพราะลิมิตได้ และเครื่องที่ไม่ได้เปิดให้ใช้โฟลเดอร์รับเฉพาะงานแบบไฟล์
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { computer, until } = require('./fake/programs'), { createCliRuns } = require('../cliruns'), { createDexJobs, collect } = require('../dexjobs'), { zipOf } = require('../zipfile');
const read = (d, f) => fs.existsSync(path.join(d, f)) ? fs.readFileSync(path.join(d, f), 'utf8') : null, put = (d, files) => { for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); } };

function world(t, { on = true, acctv = 1, queue = [] } = {}) {
  const w = computer(t, { claude: 'claude', codex: 'codex' }), root = path.join(w.d, 'project'), agents = new Map(), sent = [], up = [], said = [], checked = []; put(root, { 'a.txt': 'a\n', 'src/b.js': 'b\n' }); const S = { on, acctv, queue, check: [], who: 'aaa' };
  const R = createCliRuns({ accounts: w.A, agents, tmp: () => w.d, report: e => w.errors.push(e), approve: async (a, q) => !q.danger && !q.outside });
  const jobs = createDexJobs({ agents, folder: () => S.on ? root : '', on: () => S.on, want: () => 0, ram: 16 * 2 ** 30, lanes: path.join(w.d, 'copies'), work: path.join(w.d, 'work'), version: '1', desk: 'pc1', retry: 5, run: async () => ({ code: 0, out: '' }), said: (j, ok, f, why) => said.push([j.id, ok, why]), report: e => w.errors.push(e), shot: async () => null,
    upload: async (id, name, buf) => { up.push([id, name, buf]); return { ok: 1 }; }, api: async (p, b) => { sent.push([p, JSON.parse(JSON.stringify(b))]); if (p === 'next') return { stop: [], runs: S.queue.splice(0, b.free), check: S.check.splice(0), ...(S.acctv ? { acctv: 1, who: S.who } : {}) }; return { ok: true }; },
    accts: { run: R.run, any: () => w.A.any(), list: () => w.A.list(), programs: w.A.programs, ready: w.A.ready, check: id => { checked.push(id); return w.A.check(id); }, claim: who => { w.who = who; w.A.claim(who); }, pc: 'My PC' }, runTask: async () => { throw new Error('must not be used'); } });
  const done = id => sent.find(([p, b]) => p === 'done' && b.id === id)?.[1], next = () => sent.filter(([p]) => p === 'next').at(-1)[1]; return { w, root, agents, sent, up, said, checked, jobs, S, done, next, work: id => path.join(w.d, 'work', String(id)) };
}

test('what the app tells the site: accounts only when they changed, and only to a site that knows them', async t => {
  const x = world(t, { on: false, acctv: 0 }); await x.jobs.poll(); assert.equal(x.sent.length, 0, 'no account and switched off: silent'); const a = x.w.A.add('claude', 'Work'); await x.w.A.check(a.id); x.S.queue = [{ id: 1, task: 'x' }];
  await x.jobs.poll(); assert.deepEqual([x.next().acctv, x.next().free, x.next().machine, x.next().folder, 'accts' in x.next(), x.jobs.size()], [1, 0, false, '', false, 0], 'an older site cannot hand a job to a computer that is switched off'); x.S.acctv = 1; x.S.queue = [];
  await x.jobs.poll(); assert.ok(!('accts' in x.next())); assert.equal(x.jobs.tick(Date.now()) instanceof Promise, true, 'asks again at once'); await until(() => 'accts' in x.next()); const n = x.next(); assert.deepEqual([n.pc, n.free, n.acct_ids, n.accts.map(v => [v.id, v.label, v.st]), n.progs.length, 'install' in n.progs[0]], ['My PC', 3, [a.id], [[a.id, 'Work', 'in']], 9, false]); assert.ok(!JSON.stringify(n).includes(x.w.d), 'no path of the computer is sent');
  await x.jobs.poll(); assert.ok(!('accts' in x.next())); x.w.A.full(a.id, Date.now() + 6e4); await x.jobs.poll(); assert.deepEqual([x.next().accts[0].rest.known, x.next().acct_ids], [true, []]); x.S.check = [a.id]; await x.jobs.poll(); assert.deepEqual(x.checked, [a.id]); assert.equal(x.w.list[0].who, 'aaa');
});

test('a files job: own folder, input files, texts in the report, pictures sent apart; the project is not touched', async t => {
  const x = world(t, { on: false }), a = x.w.A.add('codex'); x.w.say({ acts: [['cat in', 'report.md', '# รายงาน\n'], ['', 'chart.png', 'PNG'], ['', 'data.bin', 'a\0b']], final: 'Written in ' + 'report.md.\n\nSummary: a report' }); await x.jobs.poll(); x.S.queue = [{ id: 5, dex: 'Ann', acct: a.id, tools: 'files', prompt: 'Write the report', task: 'short title', inp: [{ name: '../../notes.txt', content: 'เนื้อหา' }, { name: 'pic.png', b64: Buffer.from('xyz').toString('base64') }, { name: 'notes.txt', content: '2' }] }];
  await x.jobs.poll(); await until(() => x.done(5)); const d = x.done(5), c = x.w.calls().find(k => k.text); assert.match(c.text, /^Write the report\n\n\[Kyber\] Files that belong to this job[^:]*: \.kyber\/dex-in-5\/notes\.txt, \.kyber\/dex-in-5\/pic\.png, \.kyber\/dex-in-5\/3-notes\.txt$/);
  assert.deepEqual([d.ok, d.acct, d.files, d.changed, d.log.length, 'limit' in d], [true, a.id, [{ name: 'report.md', content: '# รายงาน\n' }], ['report.md', 'chart.png', 'files.zip'], 4, false]); assert.deepEqual(x.up.map(u => u.slice(0, 2)), [[5, 'chart.png'], [5, 'files.zip']]); assert.equal(x.up[1][2].readUInt32LE(0), 0x04034b50);
  assert.equal(fs.existsSync(x.work(5)), false); assert.deepEqual(fs.readdirSync(x.root).sort(), ['a.txt', 'src']); assert.deepEqual(x.said, [[5, true, '']]); assert.deepEqual(x.w.errors, []); await until(() => x.checked.includes(a.id));
});

test('limit in the middle of a files job: the files wait on the computer and the next account goes on with them', async t => {
  const x = world(t, { on: false }), a = x.w.A.add('codex', 'One'), b = x.w.A.add('codex', 'Two'), at = Math.floor(Date.now() / 1e3) + 900; await x.jobs.poll();
  x.w.say({ acts: [['', 'part1.md', 'one']], failed: 'You’ve hit your usage limit. try again at 2:35 PM.', rate: { primary: { used_percent: 100, window_minutes: 300, resets_at: at } } }); x.S.queue = [{ id: 7, dex: 'Ann', acct: a.id, tools: 'files', prompt: 'Go' }]; await x.jobs.poll(); await until(() => x.done(7)); const d = x.done(7);
  assert.deepEqual([d.ok, d.limit, d.files, d.changed], [false, { until: at * 1e3, k: '5h' }, [{ name: 'part1.md', content: 'one' }], []]); assert.match(d.final, /usage limit/); assert.equal(read(x.work(7), 'part1.md'), 'one'); assert.deepEqual(x.said, [[7, false, 'limit']]); await x.jobs.poll(); assert.ok(!x.next().acct_ids.includes(a.id));
  x.w.say({ acts: [['', 'part2.md', 'two']] }); x.S.queue = [{ id: 8, dex: 'Ann', acct: b.id, tools: 'files', prompt: 'Go on', from: 7 }]; await x.jobs.poll(); await until(() => x.done(8)); assert.deepEqual(x.done(8).files, [{ name: 'part1.md', content: 'one' }, { name: 'part2.md', content: 'two' }]); assert.equal(fs.existsSync(x.work(7)), false);
});

test('a job on the project: always in its own copy, also edits made by commands come back; unfinished work is picked up again', async t => {
  const x = world(t), a = x.w.A.add('claude'); await x.jobs.poll(); x.w.say({ acts: [['Write', { file_path: path.join('src', 'new.js'), content: 'n\n' }]], error: 'rate_limit', final: 'full', limit: { resets_at: Math.floor(Date.now() / 1e3) + 60, rate_limit_type: 'five_hour' } });
  x.S.queue = [{ id: 11, dex: 'Bo', acct: a.id, tools: 'all', prompt: 'Fix it', task: 'Fix it' }]; await x.jobs.poll(); await until(() => x.done(11)); let d = x.done(11); assert.deepEqual([d.ok, d.unfinished, d.kept, d.where, d.limit.k], [false, true, ['src/new.js'], '.kyber/dex-11', '5h']); assert.equal(read(x.root, 'src/new.js'), null); assert.equal(read(x.root, '.kyber/dex-11/src/new.js'), 'n\n'); assert.match(x.w.calls().find(k => k.text).text, /^Fix it[\s\S]*its own copy of the folder/);
  x.w.A.ok(a.id); x.w.say({ acts: [['Write', { file_path: 'a.txt', content: 'a2\n' }], ['Bash', { command: 'node gen.js', makes: 'gen.txt' }, 1]], final: 'Done.\n\nSummary: ok' }); x.S.queue = [{ id: 12, dex: 'Bo', acct: a.id, tools: 'all', prompt: 'Go on', task: 'Fix it', from: 11 }]; await x.jobs.poll(); await until(() => x.done(12)); d = x.done(12);
  assert.deepEqual([d.ok, d.changed.sort()], [true, ['a.txt', 'gen.txt', 'src/new.js']]); assert.deepEqual([read(x.root, 'a.txt'), read(x.root, 'src/new.js'), read(x.root, 'gen.txt')], ['a2\n', 'n\n', 'made by a command\n']); assert.equal(fs.existsSync(path.join(x.root, '.kyber', 'dex-11')), false); assert.deepEqual(fs.readdirSync(path.join(x.w.d, 'copies')), []); assert.deepEqual(x.w.errors, []);
});

test('signed out, an account that is gone, and stop', async t => {
  const x = world(t), a = x.w.A.add('claude'); await x.jobs.poll(); x.w.say({ error: 'authentication_failed', final: 'Please run claude auth login' }); x.S.queue = [{ id: 21, acct: a.id, tools: 'files', prompt: 'x' }]; await x.jobs.poll(); await until(() => x.done(21)); assert.deepEqual([x.done(21).signedOut, x.said[0][2]], [true, 'signin']);
  x.S.queue = [{ id: 22, acct: 'ffffffffffff', tools: 'files', prompt: 'x' }]; await x.jobs.poll(); await until(() => x.done(22)); assert.match(x.done(22).final, /not on this computer any more/); x.w.say({ hang: 1 }); x.S.queue = [{ id: 23, acct: a.id, tools: 'files', prompt: 'x' }]; await x.jobs.poll(); await until(() => x.agents.get('dex23')?.messages.length);
  x.jobs.jobs.get(23) && x.agents.get('dex23').ac.abort(); await until(() => x.done(23)); assert.equal(x.done(23).ok, false); assert.equal(x.jobs.size(), 0);
});

test('many or big files travel as one zip; what does not fit is named, never dropped in silence', async t => {
  const x = world(t), d = path.join(x.w.d, 'box'); put(d, Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`p${String(i).padStart(2, '0')}/ไฟล์.md`, 'x' + i]))); put(d, { '.kyber/dex-in-1/in.txt': 'no', 'node_modules/a/i.js': 'no' }); let o = await collect(d); assert.deepEqual([o.files, o.bins.map(b => b[0]), o.left], [[], ['files.zip'], []]); assert.equal(o.bins[0][1].readUInt16LE(o.bins[0][1].length - 12), 14);
  fs.writeFileSync(path.join(d, 'big.dat'), require('crypto').randomBytes(11e6)); o = await collect(d); assert.equal(o.left.length, 15); assert.deepEqual(o.bins, []); const z = zipOf([['ก.txt', Buffer.from('สวัสดี')]]); assert.ok(z.includes(Buffer.from('ก.txt')));
});
