// ปรับจนถึงเป้า (goalloop.js): ตัวเลขเชื่อได้ ของที่แย่ลงถูกคืน และจำนวนรอบเป็นของผู้ใช้
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs/promises'), os = require('os'), path = require('path');
process.env.KYBER_HOME = require('fs').mkdtempSync(path.join(os.tmpdir(), 'gl-home-'));
const { Workspace, toolsFor, toolFit, orderOf } = require('../agenttools'), { runAgent } = require('../agent'), { _goal: G } = require('../goalloop'), kit = require('../workkit');
async function make(files, heard) {
  const dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'gl-'))), asked = []; let yes = true; const write = async (p, c) => { await fs.mkdir(path.dirname(path.join(dir, p)), { recursive: true }); await fs.writeFile(path.join(dir, p), c); }; for (const [p, c] of Object.entries(files)) await write(p, c);
  const ws = new Workspace(dir, { ask: async r => { asked.push(r); return yes; } }); if (heard) ws.hear(heard); return { dir, ws, asked, write, say: v => { yes = v; }, read: p => fs.readFile(path.join(dir, p), 'utf8'), go: a => ws.call('reach_goal', a), end: () => fs.rm(dir, { recursive: true, force: true }) };
}
// "คะแนน" อ่านจากไฟล์ จึงได้เลขเดิมทุกครั้งโดยไม่ขึ้นกับความเร็วเครื่อง
const FILES = { 'package.json': JSON.stringify({ name: 'p', scripts: { bench: 'node bench.js', test: 'node --test' } }), 'src/v.js': 'module.exports = 100;', 'bench.js': "console.log('cost ' + require('./src/v.js') + ' points')", 'v.test.js': "require('node:test').test('a number', () => { if (typeof require('./src/v.js') !== 'number') throw new Error('not a number'); });" };
const M = { command: 'npm run -s bench', find: 'cost (\\d+)' }, HEARD = 'ลดคะแนน cost ให้ต่ำกว่า 20 ไม่เกิน 4 รอบ', START = { action: 'start', goal: 'cost under 20', measure: M, below: 20, rounds: 4, said: 'ไม่เกิน 4 รอบ', keep: ['npm test'] };

test('reach_goal is offered when the talk is about a number to reach, and /goal turns into an instruction', async () => {
  const names = o => toolsFor(o).map(t => t.function.name); assert.ok(!names({}).includes('reach_goal')); assert.ok(names({ goal: true }).includes('reach_goal')); const x = await make({ 'a.txt': 'a' });
  try { for (const t of ['ทำให้หน้าแรกโหลดไม่เกิน 1 วินาที', 'make the build faster, under 10 s', '/goal bundle 200 KB']) assert.equal((await toolFit(x.dir, t)).goal, true, t); for (const t of ['แก้ปุ่มให้กดได้', 'ลดราคา 10% หน้าร้าน']) assert.ok(!(await toolFit(x.dir, t)).goal, t); } finally { await x.end(); }
  const o = orderOf('/goal build ต่ำกว่า 10 วินาที ไม่เกิน 6 รอบ'); assert.ok(o.text.startsWith('build ต่ำกว่า') && o.text.endsWith(kit.GOAL_NOTE)); assert.match(o.on, /\/goal/); assert.equal(orderOf('hello').text, 'hello'); assert.match(orderOf('/ways fix it').text, /fix it\n\n\[/);
  assert.ok(orderOf('ปรับให้โหลดต่ำกว่า 1 วินาที ลองได้ไม่เกิน 6 รอบ').text.endsWith(kit.GOAL_HINT), 'target and rounds in plain words'); assert.equal(orderOf('ปรับให้โหลดต่ำกว่า 1 วินาที').text, 'ปรับให้โหลดต่ำกว่า 1 วินาที', 'no rounds: nothing is started by itself');
  for (const t of ['ปรับ query นี้ให้เร็วกว่า 50ms แก้ไปเรื่อยๆ จนกว่าจะได้ เอาไม่เกิน 10 รอบ', 'ให้เทสต์ผ่านเกิน 95% ลองได้ 8 ครั้ง', 'ปรับให้เร็วขึ้น 2 เท่า ลอง 5 รอบ', 'get lighthouse score above 90, max 6 rounds']) assert.ok(orderOf(t).text.endsWith(kit.GOAL_HINT), t);
  assert.ok(kit.goalOf('ทำให้โมเดลแม่น 90% ขึ้นไป').on); for (const t of ['ลดราคาสินค้า 20% ทั้งร้าน', 'เพิ่มปุ่มขนาดใหญ่ขึ้น 2 เท่า', 'แก้ให้เทสต์ผ่าน', 'เทสต์ไม่ผ่าน 3 ตัว แก้ให้หน่อย']) assert.ok(!kit.goalOf(t).on, t);
  for (const t of ['ปรับ src/tour.js ให้ node score.js รายงานระยะเฉลี่ยต่ำกว่า 11600 ลองได้ไม่เกิน 6 รอบ', 'improve the solver until the score is above 9000, 8 rounds']) assert.ok(orderOf(t).text.endsWith(kit.GOAL_HINT), 'a target without a unit: ' + t);
  for (const t of ['ปรับระบบให้จองได้ไม่เกิน 3 ครั้งต่อวัน ลดไม่เกิน 500 บาท', 'ปรับหน้ารอบรถ วันละ 3 รอบต่อคัน ไม่เกิน 40 กล่อง', 'lock the account after 5 attempts within 10 minutes', 'ปรับโค้ดให้ดีขึ้น ลองได้ 3 รอบ']) assert.equal(orderOf(t).text, t, t);
  assert.ok(orderOf('ย้ายร้านจาก PHP เป็น Node ให้ผลเหมือนเดิม').text.endsWith(kit.PORT_NOTE)); assert.equal(orderOf('แก้ปุ่มให้กดได้').text, 'แก้ปุ่มให้กดได้');
});
test('the number of rounds must be the user\'s own words', () => {
  assert.ok(G.capSaid(6, 'ไม่เกิน 6 รอบ', 'ทำให้เร็วขึ้น ไม่เกิน 6 รอบ')); assert.ok(G.capSaid(6, 'หกรอบ', 'ขอหกรอบพอ')); assert.ok(G.capSaid(6, '6', 'งานแรก\n6')); assert.ok(G.capSaid(3, 'at most 3 tries', 'at most 3 tries please'));
  assert.ok(!G.capSaid(10, 'under 10 s', 'build under 10 s'), 'the target is not a number of rounds'); assert.ok(!G.capSaid(6, 'ไม่เกิน 6 รอบ', 'ทำให้เร็วขึ้น')); assert.ok(!G.capSaid(6, '', 'ไม่เกิน 6 รอบ')); assert.ok(!G.capSaid(1, '1', 'โหลดต่ำกว่า 1 วินาทีนะครับ ขอแบบที่ไม่ต้องเปลี่ยนโครงของเว็บเดิม'));
});
test('a round that is better stays, one that breaks a check or gains nothing is put back, and it ends at the target', async () => {
  const x = await make(FILES, HEARD); try {
    assert.match(await x.go({ ...START, rounds: 9 }), /^ASK THE USER first/); assert.equal(x.asked.length, 0, 'nothing runs before the user gave a number');
    x.say(false); assert.match(await x.go(START), /^Error: ผู้ใช้ไม่อนุญาต/); assert.match(x.asked[0].args.command, /npm test\nnpm run -s bench/); x.say(true);
    const s = await x.go(START); assert.match(s, /^STARTED\. Now: 100\. Target: 20 or less\. 4 rounds at most/); assert.match(s, /they are the measurement: [^\n]*bench\.js/);
    assert.match(await x.go({ action: 'measure', name: 'nothing' }), /^NOT COUNTED: no file differs/);
    await x.write('src/v.js', "module.exports = '1';"); const b = await x.go({ action: 'measure', name: 'text' }); assert.match(b, /^BROKEN: round 1/); assert.equal(await x.read('src/v.js'), FILES['src/v.js']); assert.match(b, /3 rounds left/);
    await x.write('src/v.js', 'module.exports = 40;'); assert.match(await x.go({ action: 'measure', name: 'less' }), /^BETTER: round 2 gives 40, it was 100/);
    await x.write('src/v.js', 'module.exports = 70;'); await x.write('src/extra.js', '1'); assert.match(await x.go({ action: 'measure', name: 'more' }), /^NOT BETTER: round 3 gives 70, the best is 40/); assert.equal(await x.read('src/v.js'), 'module.exports = 40;'); await assert.rejects(x.read('src/extra.js'));
    await x.write('bench.js', "console.log('cost 1 points')"); await x.write('src/v.js', 'module.exports = 15;'); const r = await x.go({ action: 'measure', name: 'least' }); assert.match(r, /^REACHED in round 4: 15, the target was 20 or less/); assert.match(r, /bench\.js belongs to the measurement and was changed/); assert.equal(await x.read('bench.js'), FILES['bench.js']); assert.match(r, /\| start \| before any change \| 100 \|/);
  } finally { await x.end(); }
});
test('the same words do not buy the rounds twice, new words do', async () => {
  const x = await make(FILES, 'ลดคะแนนให้ต่ำกว่า 20 ไม่เกิน 1 รอบ'), start = { ...START, rounds: 1, said: 'ไม่เกิน 1 รอบ', keep: [] }; try {
    await x.go(start); await x.write('src/v.js', 'module.exports = 60;'); const end = await x.go({ action: 'measure', name: 'a' }); assert.match(end, /^BETTER: round 1/); assert.match(end, /^STOP: the 1 round the user allowed/m);
    assert.match(await x.go({ action: 'measure', name: 'b' }), /^Error: this goal is finished/); assert.match(await x.go(start), /^ASK THE USER first, nothing was run: the rounds they allowed are used up/); assert.match(await x.go({ ...start, below: 10, fresh: true }), /used up/, 'nor with another target');
    x.ws.hear('ดีมาก'); assert.match(await x.go(start), /used up/); x.ws.hear('ขออีก 2 รอบ'); assert.match(await x.go({ ...start, rounds: 2, said: 'ขออีก 2 รอบ' }), /^GOES ON: 2 more rounds for the same goal\. Best so far: 60/);
    await x.write('src/v.js', 'module.exports = 5;'); assert.match(await x.go({ action: 'stop' }), /^STOPPED after 1 round\. Best: 60[^]*changes that were not measured were put back/); assert.equal(await x.read('src/v.js'), 'module.exports = 60;');
  } finally { await x.end(); }
});
test('size and time are measured, a measurement that does not work is told before anything starts', async () => {
  const x = await make({ ...FILES, 'web/a.js': 'x'.repeat(4096) }, 'ให้เหลือ 2 KB ไม่เกิน 3 รอบ'); try {
    assert.match(await x.go({ action: 'start', measure: { command: 'node -e "console.log(1)"', find: 'took (\\d+)' }, below: 2, rounds: 3, said: 'ไม่เกิน 3 รอบ' }), /^NOT STARTED: [^]*nothing that fits find/); assert.match(await x.go({ action: 'start', measure: { size: 'nope' }, below: 2, rounds: 3, said: 'ไม่เกิน 3 รอบ' }), /^NOT STARTED: [^]*nope does not exist/); assert.match(await x.go({ action: 'start', measure: { size: 'dist' }, below: 2, rounds: 3, said: 'ไม่เกิน 3 รอบ' }), /^Error: dist is made by a build\. Give measure\.before/);
    assert.match(await x.go({ action: 'start', measure: { size: 'web' }, below: 2, rounds: 3, said: 'ไม่เกิน 3 รอบ' }), /^STARTED\. Now: 4 KB/); await x.write('web/a.js', 'x'.repeat(1024)); assert.match(await x.go({ action: 'measure', name: 'half' }), /^REACHED in round 1: 1 KB/);
    assert.match(await x.go({ action: 'start', measure: { time: 'node -e "1"' }, below: 60, rounds: 3, said: 'ไม่เกิน 3 รอบ' }), /^ALREADY THERE/);
  } finally { await x.end(); }
});
test('the agent is reminded once when it wants to finish while rounds are left', async () => {
  const say = (calls, text = '') => ({ ok: true, status: 200, headers: new Map(), json: async () => ({}), body: (async function* () { yield Buffer.from(`data: ${JSON.stringify({ choices: [{ delta: { content: text, ...(calls && { tool_calls: calls.map((c, index) => ({ index, id: 'c' + Math.random(), function: { name: c[0], arguments: JSON.stringify(c[1]) } })) }) }, finish_reason: calls ? 'tool_calls' : 'stop' }] })}\n\ndata: [DONE]\n\n`); })() });
  const turns = [say([['reach_goal', { action: 'start' }]]), say(null, 'เสร็จแล้ว'), say([['reach_goal', { action: 'stop' }]]), say(null, 'สรุป')], messages = [{ role: 'user', content: 'go' }], outs = ['STARTED. Now: 5. Target: 1 or less. 3 rounds at most, set by the user.', 'STOPPED after 0 rounds. Best: 5']; let n = 0;
  await runAgent({ base: 'http://x/v1', key: 'k', model: 'm', messages, tools: toolsFor({ goal: true }), callTool: async () => outs[n++], fetchImpl: async () => turns.shift(), checks: [] }); const told = messages.filter(m => m.role === 'user' && /goal you set with reach_goal is still open and 3 rounds are left/.test(m.content)); assert.equal(told.length, 1); assert.equal(messages.at(-1).content, 'สรุป'); assert.equal(turns.length, 0);
});
