// OpenDex หลายงานพร้อมกันบนเครื่องเดียว: สำเนาของโฟลเดอร์ การเอาไฟล์กลับโดยไม่ทับของคนอื่น และตัวจัดคิว
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const L = require('../lanes'), { createDexJobs, stepNote } = require('../dexjobs');
const tmp = t => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kyber-lane-'))); t.after(() => fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })); return d; };
const put = (d, files) => { for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); } };
const read = (d, f) => fs.existsSync(path.join(d, f)) ? fs.readFileSync(path.join(d, f), 'utf8') : null;
const git = (d, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.test', '-c', 'core.autocrlf=false', ...a], { cwd: d, encoding: 'utf8' });
const lines = n => Array.from({ length: n }, (_, i) => 'line ' + (i + 1)).join('\n') + '\n';

test('how many jobs fit: by memory, or what the user picked', () => {
  const g = n => n * 2 ** 30;
  assert.deepEqual([3.9, 7.8, 15.4, 31].map(n => L.howMany(g(n))), [1, 2, 3, 3]); assert.equal(L.howMany(g(31), 1), 1); assert.equal(L.howMany(g(3.9), 3), 3); assert.equal(L.howMany(g(8), 9), 3);
  for (const t of ['commit and push it', 'Create a pull request', 'git log สรุปให้หน่อย', 'แก้แล้วคอมมิตให้ด้วย']) assert.ok(L.needsFolder(t), t); for (const t of ['Fix the digit parser', 'Add a committee page', 'Write a pushy headline']) assert.ok(!L.needsFolder(t), t);
});

test('merge3: changes on other lines are joined, the same lines are not guessed', () => {
  const o = lines(20), a = o.replace('line 2\n', 'line 2 A\n'), b = o.replace('line 15\n', 'line 15 B\nextra\n');
  assert.equal(L.merge3(o, a, b), o.replace('line 2\n', 'line 2 A\n').replace('line 15\n', 'line 15 B\nextra\n')); assert.equal(L.merge3(o, a, o.replace('line 2\n', 'other\n')), null); assert.equal(L.merge3(o, a, a), a); assert.equal(L.merge3(o, o, b), b);
  assert.equal(L.merge3('a\nb\nc', 'a\nb\nc\nmine', 'a\nb\nc\ntheirs'), null, 'both add at the end: order unknown'); assert.equal(L.merge3(o, o.replace('line 7\n', ''), b), o.replace('line 7\n', '').replace('line 15\n', 'line 15 B\nextra\n'));
});

test('a copy has the uncommitted files, git history and packages; only what the job changed comes back', async t => {
  const d = tmp(t), root = path.join(d, 'project'), dir = path.join(d, 'copies', '7');
  put(root, { 'src/a.js': lines(30), 'src/b.js': 'b\n', 'old.txt': 'old\n', '.env': 'KEY=1\n', '.github/x.yml': 'x\n', 'dist/app.js': 'built\n', '.gitignore': 'node_modules\n.env\n', 'node_modules/left/index.js': 'module.exports = 1\n', 'apps/web/node_modules/deep/i.js': '1\n' });
  git(root, 'init', '-q', '-b', 'main'); git(root, 'add', '-A'); git(root, 'commit', '-qm', 'first'); put(root, { 'src/b.js': 'b not committed\n', 'new.txt': 'untracked\n' });
  const lane = await L.openLane(root, dir); assert.ok(lane.git);
  assert.equal(read(dir, 'src/b.js'), 'b not committed\n'); assert.equal(read(dir, 'new.txt'), 'untracked\n'); assert.equal(read(dir, '.env'), 'KEY=1\n'); assert.equal(read(dir, '.github/x.yml'), 'x\n'); assert.equal(read(dir, 'node_modules/left/index.js'), 'module.exports = 1\n'); assert.equal(read(dir, 'apps/web/node_modules/deep/i.js'), '1\n');
  assert.match(git(dir, 'log', '--oneline'), /first/); assert.deepEqual(git(dir, 'status', '--porcelain').split('\n').filter(Boolean).map(l => l.slice(3)).filter(f => !/node_modules/.test(f)).sort(), git(root, 'status', '--porcelain').split('\n').filter(Boolean).map(l => l.slice(3)).sort(), 'the same uncommitted files');
  // งานในสำเนาแก้: a.js บรรทัด 3 · ไฟล์ใหม่ · ลบ old.txt · b.js
  const hist = [{ a: path.join(dir, 'src/a.js'), buf: fs.readFileSync(path.join(dir, 'src/a.js')) }, { a: path.join(dir, 'src/b.js'), buf: fs.readFileSync(path.join(dir, 'src/b.js')) }];
  put(dir, { 'src/a.js': lines(30).replace('line 3\n', 'line 3 job\n'), 'src/b.js': 'b by the job\n', 'src/deep/new.js': 'made\n', 'both.txt': 'job\n' }); fs.rmSync(path.join(dir, 'old.txt'));
  // ระหว่างนั้นลูกค้าแก้ a.js บรรทัด 25 (คนละที่) · b.js (ที่เดียวกัน) · สร้าง both.txt ชื่อเดียวกัน
  put(root, { 'src/a.js': lines(30).replace('line 25\n', 'line 25 me\n'), 'src/b.js': 'b by me\n', 'both.txt': 'me\n' });
  const r = await L.bring(lane, 7, hist); assert.deepEqual([r.wrote.sort(), r.merged, r.kept.sort(), r.packs], [['old.txt', 'src/a.js', 'src/deep/new.js'], ['src/a.js'], ['both.txt', 'src/b.js'], false]);
  assert.equal(read(root, 'src/a.js'), lines(30).replace('line 3\n', 'line 3 job\n').replace('line 25\n', 'line 25 me\n')); assert.equal(read(root, 'old.txt'), null); assert.equal(read(root, 'src/deep/new.js'), 'made\n');
  assert.equal(read(root, 'src/b.js'), 'b by me\n', "the customer's version stays"); assert.equal(read(root, '.kyber/dex-7/src/b.js'), 'b by the job\n'); assert.equal(read(root, '.kyber/dex-7/both.txt'), 'job\n'); assert.equal(read(root, 'new.txt'), 'untracked\n');
  await L.drop(lane); assert.ok(!fs.existsSync(dir)); assert.equal(read(root, 'node_modules/left/index.js'), 'module.exports = 1\n', 'packages survive'); assert.equal(read(root, 'apps/web/node_modules/deep/i.js'), '1\n'); assert.match(git(root, 'log', '--oneline'), /first/); assert.ok(!fs.existsSync(path.join(root, '.git', 'worktrees')));
});

test('a copy starts from before the unfinished edits of the job in the real folder; stopped work stays aside; a broken copy deletes nothing', async t => {
  const d = tmp(t), root = path.join(d, 'p'), dir = path.join(d, 'c'); put(root, { 'a.js': 'half done', 'b.js': 'b', 'made.js': 'new by the other job', ...Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`f/${i}.txt`, 'x' + i])) });
  const lane = await L.openLane(root, dir, { before: () => new Map([['a.js', Buffer.from('whole')], ['made.js', null], ['gone.js', Buffer.from('was here')]]) }); assert.equal(lane.git, false);
  assert.deepEqual([read(dir, 'a.js'), read(dir, 'made.js'), read(dir, 'gone.js')], ['whole', null, 'was here']); assert.deepEqual((await L.changed(lane)).list, [], 'nothing changed yet');
  put(dir, { 'b.js': 'half' }); assert.deepEqual(await L.aside(lane, 9), ['b.js']); assert.equal(read(root, 'b.js'), 'b'); assert.equal(read(root, '.kyber/dex-9/b.js'), 'half');
  fs.rmSync(path.join(dir, 'f'), { recursive: true }); const r = await L.bring(lane, 9); assert.equal(r.gone, 40); assert.equal(read(root, 'f/1.txt'), 'x1'); assert.equal(read(root, 'b.js'), 'half');
  assert.equal(await L.openLane(root, dir, { maxFiles: 5 }), null, 'too big to copy'); fs.mkdirSync(path.join(d, 'left', '3'), { recursive: true }); fs.symlinkSync(path.join(root, 'f'), path.join(d, 'left', '3', 'node_modules'), 'junction'); await L.sweepLanes(path.join(d, 'left')); assert.deepEqual(fs.readdirSync(path.join(d, 'left')), []); assert.equal(read(root, 'f/2.txt'), 'x2');
});

/** เครื่องจำลอง: เว็บ (api) + Agent ปลอมที่ทำตามคำสั่งในงาน */
function world(t, { ram = 16, work, queue }) {
  const d = tmp(t), root = path.join(d, 'project'), agents = new Map(), sent = [], stops = [], said = []; put(root, { 'a.txt': 'a\n', 'b.txt': 'b\n', 'c.txt': 'c\n' }); let look = false; const gates = new Map();
  const jobs = createDexJobs({ agents, folder: () => root, on: () => true, want: () => 0, ram: ram * 2 ** 30, lanes: path.join(d, 'copies'), version: '1', desk: 'pc1', retry: 5, run: async () => ({ code: 0, out: '' }), said: (j, ok) => said.push([j.id, ok]), report: e => { if (e.message !== 'gone') throw e; }, shot: async sid => 'data:image/jpeg;base64,' + sid,
    api: async (p, b) => { sent.push([p, b]); if (p === 'next') return { stop: stops.splice(0), runs: queue.splice(0, b.free), look }; return { ok: true }; },
    runTask: async (o, lane) => { const cwd = lane ? lane.dir : root, id = +o.sid.slice(3), a = { messages: [], ac: { abort: () => gates.get(id)?.() }, ws: { root: cwd, hist: [], step: 2, stopAll() {}, changed() { return this.hist.map(h => path.relative(cwd, h.a)); } }, lane, text: o.text }; agents.set(o.sid, a);
      const write = (f, s) => { a.ws.hist.push({ a: path.join(cwd, f), buf: fs.existsSync(path.join(cwd, f)) ? fs.readFileSync(path.join(cwd, f)) : null }); fs.writeFileSync(path.join(cwd, f), s); };
      await work(id, { write, cwd, a, gate: () => new Promise(ok => gates.set(id, ok)) }); a.messages.push({ role: 'assistant', content: `Did ${id} in ${cwd}\nSummary: done ${id}` }); } });
  const done = id => sent.find(([p, b]) => p === 'done' && b.id === id)?.[1], until = async f => { for (let i = 0; i < 400 && !f(); i++) await new Promise(ok => setTimeout(ok, 10)); assert.ok(f(), 'waited too long: ' + f); };
  return { root, jobs, sent, stops, said, agents, gates, done, until, setLook: v => { look = v; } };
}
const run = (id, task = 'job ' + id) => ({ id, task, dex: 'Dex' + id, model: 'm' });

test('three jobs at once: the first works in the real folder, the others in copies, and every change ends up in the folder', async t => {
  const w = world(t, { queue: [run(1), run(2), run(3), run(4)], work: async (id, x) => { x.write({ 1: 'a.txt', 2: 'b.txt', 3: 'c.txt', 4: 'd.txt' }[id], 'by ' + id + '\n'); await x.gate(); } });
  await w.jobs.poll(); await w.until(() => w.gates.size === 3); assert.equal(w.sent[0][1].boot, 1); assert.equal(w.sent[0][1].free, 3); assert.equal(w.sent[0][1].ready, 1, 'an older site gets the old question too');
  assert.deepEqual(w.jobs.state().jobs.map(j => j.place), ['folder', 'copy', 'copy']); assert.equal(read(w.root, 'a.txt'), 'by 1\n'); assert.equal(read(w.root, 'b.txt'), 'b\n', 'a copy does not touch the folder while it works');
  assert.match(w.agents.get('dex2').text, /its own copy of the folder/); assert.ok(!/its own copy/.test(w.agents.get('dex1').text)); assert.equal(read(w.agents.get('dex3').ws.root, 'a.txt'), 'a\n', 'the half-done edit of job 1 is not in the copy');
  await w.jobs.poll(); const n = w.sent.filter(s => s[0] === 'next').at(-1)[1]; assert.deepEqual([n.jobs.map(j => j.id), n.free, n.running, 'boot' in n], [[1, 2, 3], 0, 1, false]);
  w.gates.get(2)(); await w.until(() => w.done(2)); assert.deepEqual([w.done(2).ok, w.done(2).changed], [true, ['b.txt']]); assert.equal(read(w.root, 'b.txt'), 'by 2\n'); assert.ok(w.done(2).final.includes(w.root) && !w.done(2).final.includes('copies'), 'paths in the report are the real ones');
  await w.until(() => w.jobs.size() === 2); await w.jobs.poll(); await w.until(() => w.gates.has(4)); w.gates.get(4)(); w.gates.get(3)(); w.gates.get(1)(); await w.until(() => w.jobs.size() === 0);
  assert.deepEqual(['a.txt', 'b.txt', 'c.txt', 'd.txt'].map(f => read(w.root, f)), ['by 1\n', 'by 2\n', 'by 3\n', 'by 4\n']); assert.deepEqual(w.said.map(x => x[0]).sort(), [1, 2, 3, 4]); assert.deepEqual(fs.readdirSync(path.join(w.root, '..', 'copies')), []);
});

test('jobs that need git wait for the real folder, stop works for running and waiting ones, an unfinished copy changes nothing', async t => {
  const w = world(t, { queue: [run(1), run(2, 'commit and push the fix'), run(3)], work: async (id, x) => { x.write(id === 3 ? 'c.txt' : 'a.txt', 'by ' + id + '\n'); await x.gate(); if (id === 3) x.a.failed = 'HTTP 402 no money'; } });
  await w.jobs.poll(); await w.until(() => w.gates.size === 2); assert.deepEqual(w.jobs.state().jobs.map(j => j.place), ['folder', 'wait', 'copy']); await w.jobs.poll(); assert.equal(w.sent.filter(s => s[0] === 'next').at(-1)[1].jobs[1].note, 'Waiting for its turn in the folder');
  w.gates.get(3)(); await w.until(() => w.done(3)); assert.equal(read(w.root, 'c.txt'), 'c\n'); assert.deepEqual([w.done(3).ok, w.done(3).unfinished, w.done(3).kept, w.done(3).where], [false, true, ['c.txt'], '.kyber/dex-3']); assert.match(w.done(3).final, /HTTP 402/); assert.equal(read(w.root, '.kyber/dex-3/c.txt'), 'by 3\n');
  w.gates.get(1)(); await w.until(() => w.gates.has(2)); assert.equal(w.jobs.state().jobs[0].place, 'folder'); w.stops.push(2); await w.jobs.poll(); await w.until(() => w.jobs.size() === 0); assert.equal(w.done(2).stopped, true);
  const v = world(t, { ram: 4, queue: [run(1), run(2)], work: async () => {} }); await v.jobs.poll(); await v.until(() => v.done(1)); assert.equal(v.sent[0][1].free, 1, 'a small computer takes one at a time'); assert.equal(v.done(2), undefined);
});

test('two jobs change the same line: the later one puts its change into the latest file itself; what it does not put in is kept and told', async t => {
  const two = async second => {
    const turns = []; const w = world(t, { queue: [run(1), run(2)], work: async (id, x) => {
      if (id === 1) { x.write('a.txt', 'by 1\n'); return x.gate(); }
      turns.push(x.a.text); if (turns.length === 1) { x.write('a.txt', 'by 2\n'); x.write('b.txt', 'b2\n'); return x.gate(); } return second(x, w);
    } });
    await w.jobs.poll(); await w.until(() => w.gates.size === 2); w.gates.get(1)(); await w.until(() => w.done(1)); w.gates.get(2)(); await w.until(() => w.done(2)); await w.until(() => w.jobs.size() === 0); return { w, turns, d: w.done(2) };
  };
  let r = await two(async x => { assert.equal(read(x.cwd, 'a.txt'), 'by 1\n', 'starts from the latest file'); assert.equal(read(x.cwd, '.kyber/dex-2/a.txt'), 'by 2\n'); x.write('a.txt', 'by 1 and 2\n'); });
  assert.equal(r.turns.length, 2); assert.match(r.turns[1], /another job changed the same lines of these files in the real folder: a\.txt\./); assert.equal(read(r.w.root, 'a.txt'), 'by 1 and 2\n'); assert.equal(read(r.w.root, 'b.txt'), 'b2\n');
  assert.deepEqual([r.d.ok, r.d.joined, r.d.kept, r.d.changed.sort()], [true, ['a.txt'], undefined, ['a.txt', 'b.txt']]); assert.ok(!fs.existsSync(path.join(r.w.root, '.kyber/dex-2'))); assert.match(r.d.final, /Summary: done 2/);
  for (const second of [async () => {}, async x => { x.a.failed = 'HTTP 402'; }, async () => { throw new Error('gone'); }]) {
    r = await two(second);
    assert.equal(read(r.w.root, 'a.txt'), 'by 1\n'); assert.equal(read(r.w.root, '.kyber/dex-2/a.txt'), 'by 2\n'); assert.deepEqual([r.d.ok, r.d.joined, r.d.kept, r.d.where], [true, undefined, ['a.txt'], '.kyber/dex-2']);
  }
});

test('refresh: the copy takes over what changed in the folder and drops what was deleted there, its own other files stay', async t => {
  const d = tmp(t), root = path.join(d, 'p'); put(root, { 'a.txt': 'a\n', 'gone.txt': 'x\n', 'same.txt': 's\n' }); const lane = await L.openLane(root, path.join(d, 'c')); put(lane.dir, { 'mine.txt': 'm\n', 'same.txt': 'my edit\n' });
  put(root, { 'a.txt': 'new\n', 'more.txt': '+\n' }); fs.rmSync(path.join(root, 'gone.txt')); await L.refresh(lane, 1); assert.deepEqual(fs.readdirSync(lane.dir).sort(), ['a.txt', 'mine.txt', 'more.txt', 'same.txt']); assert.equal(read(lane.dir, 'a.txt'), 'new\n'); assert.equal(read(lane.dir, 'same.txt'), 'my edit\n');
  const r = await L.bring(lane, 1); assert.deepEqual([r.wrote.sort(), r.kept], [['mine.txt', 'same.txt'], []]); await L.drop(lane);
});

test('small pictures are sent only while the board is open, and only when they change', async t => {
  const w = world(t, { queue: [run(1)], work: async (id, x) => { await x.gate(); } }); await w.jobs.poll(); await w.until(() => w.gates.size); await w.jobs.poll(); assert.ok(!w.sent.some(s => s[0] === 'shot'));
  w.setLook(true); await w.jobs.poll(); await w.jobs.poll(); assert.deepEqual(w.sent.filter(s => s[0] === 'shot').map(s => s[1].id), [1]); w.gates.get(1)(); await w.until(() => w.jobs.size() === 0);
  assert.equal(stepNote({ messages: [{ role: 'assistant', tool_calls: [{ function: { name: 'edit_file', arguments: '{"path":"src/a.js"}' } }] }], ws: { step: 3 } }), 'Step 3 · edit_file src/a.js');
});
