// TikTok Auto (Beta): ขั้นตอนโพสต์กับหน้า TikTok Studio จำลอง (Playwright) + คิว/ตั้งเวลา + AI แคปชัน
const test = require('node:test'), assert = require('node:assert'), path = require('path'), fs = require('fs'), os = require('os');
const { FLOW, makeFlowRunner, makeScreenAssist, aiCaption, dueAccount, nextGap, pendingVideos, makeStore } = require('../tiktok');
let pw = null; try { pw = require('playwright'); } catch { try { pw = require('module').createRequire('/home/user/Astracode/astracode/package.json')('playwright'); } catch { /* ไม่มี playwright */ } }
const fixture = 'file://' + path.join(__dirname, 'fixtures', 'tt-studio.html');

const pwDriver = page => ({
  goto: u => page.goto(u), url: () => page.url(),
  eval: (fn, ...args) => page.evaluate(([src, a]) => (0, eval)('(' + src + ')')(...a), [fn, args]),
  click: (x, y) => page.mouse.click(x, y), insertText: t => page.keyboard.insertText(t), press: k => page.keyboard.press(k), selectAll: () => page.keyboard.press('Control+A'),
  setFiles: (sel, files) => page.setInputFiles(sel, files), screenshot: () => page.screenshot(),
});

test('flow: upload → caption → product basket → post on the mock TikTok Studio', { skip: !pw && 'no playwright' }, async () => {
  const b = await pw.chromium.launch(), page = await b.newPage(), vid = path.join(os.tmpdir(), 'clip-a.mp4'); fs.writeFileSync(vid, 'x');
  const run = makeFlowRunner(pwDriver(page), { ...FLOW, uploadUrl: fixture }, { jitter: () => 0 });
  const r = await run.post({ file: vid, caption: 'กันแดดเนื้อบางเบา ไม่เหนอะ\n\n#กันแดด', product: 'ครีมกันแดด SPF50 สูตรน้ำ' });
  assert.ok(r.ok); assert.deepStrictEqual(r.steps, ['open', 'upload', 'caption', 'product', 'post', 'done']);
  const out = await page.evaluate(() => window.__r);
  assert.strictEqual(out.file, 'clip-a.mp4'); assert.strictEqual(out.product, 'ครีมกันแดด SPF50 สูตรน้ำ'); assert.match(out.caption, /กันแดดเนื้อบางเบา/);
  await b.close();
});

test('flow: a CAPTCHA stops the run with captcha=true (no bypass)', { skip: !pw && 'no playwright' }, async () => {
  const b = await pw.chromium.launch(), page = await b.newPage(), vid = path.join(os.tmpdir(), 'clip-b.mp4'); fs.writeFileSync(vid, 'x');
  const run = makeFlowRunner(pwDriver(page), { ...FLOW, uploadUrl: fixture + '?captcha=1' }, { jitter: () => 0 });
  await assert.rejects(run.post({ file: vid, caption: 'x' }), e => e.captcha === true);
  await b.close();
});

test('flow: an unknown product fails at the product step with a clear message', { skip: !pw && 'no playwright' }, async () => {
  const b = await pw.chromium.launch(), page = await b.newPage(), vid = path.join(os.tmpdir(), 'clip-c.mp4'); fs.writeFileSync(vid, 'x');
  const run = makeFlowRunner(pwDriver(page), { ...FLOW, uploadUrl: fixture }, { jitter: () => 0 });
  await assert.rejects(run.post({ file: vid, caption: 'x', product: 'รองเท้าแตะ' }), e => e.step === 'product' && e.productMissing);
  await b.close();
});

test('scheduler: respects window, per-day cap, gap and pause; videos already posted are skipped', () => {
  const at = h => new Date(2026, 10, 30, h, 0).getTime();
  const st = { accounts: [{ id: 'a', folder: '/v', settings: { perDay: 2, gapMin: 30, from: '09:00', to: '21:00' }, history: [] }], posted: { a: ['1.mp4'] } };
  assert.strictEqual(dueAccount(st, at(8)), null, 'before the window');
  assert.strictEqual(dueAccount(st, at(10)).id, 'a');
  st.accounts[0].history = [{ ok: true, at: at(9) }, { ok: true, at: at(10) }];
  assert.strictEqual(dueAccount(st, at(11)), null, 'daily cap reached');
  st.accounts[0].history = []; st.accounts[0].nextAt = at(12);
  assert.strictEqual(dueAccount(st, at(11)), null, 'waiting for the gap');
  st.accounts[0].nextAt = 0; st.accounts[0].paused = 'captcha';
  assert.strictEqual(dueAccount(st, at(11)), null, 'paused');
  const g = nextGap({ gapMin: 30 }, () => 0.5); assert.ok(g >= 30 * 0.8 * 60000 && g <= 30 * 1.3 * 60000);
  assert.deepStrictEqual(pendingVideos({ id: 'a', folder: '/v' }, st.posted, () => ['2.mp4', '1.mp4', 'note.txt', '3.MOV']).map(p => path.basename(p)), ['2.mp4', '3.MOV']);
});

test('AI caption: product must come from the shop list; hashtags appended', async () => {
  const post = async body => { assert.ok(body.messages[1].content.some(c => c.type === 'image_url')); return new Response(JSON.stringify({ choices: [{ message: { content: 'ok {"product":"เซรั่มวิตามินซี","confidence":0.8,"caption":"ผิวใสใน 7 วัน","hashtags":["เซรั่ม","#ผิวใส"]}' } }] })); };
  const r = await aiCaption({ post, model: 'm', frames: ['data:image/jpeg;base64,AA'], products: ['ครีมกันแดด SPF50 สูตรน้ำ', 'เซรั่มวิตามินซี 30ml'] });
  assert.strictEqual(r.product, 'เซรั่มวิตามินซี 30ml'); assert.match(r.caption, /ผิวใสใน 7 วัน\n\n#เซรั่ม #ผิวใส/);
  const bad = async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"product":"ไม่มีในร้าน","caption":"x","hashtags":[]}' } }] }));
  assert.strictEqual((await aiCaption({ post: bad, model: 'm', products: ['ก'] })).product, '');
});

test('store: state survives a restart', () => {
  const f = path.join(os.tmpdir(), 'tt-' + Date.now() + '.json'), s = makeStore(f);
  s.set(x => { x.accounts.push({ id: 'a' }); x.consent = true; });
  assert.deepStrictEqual(makeStore(f).get().accounts, [{ id: 'a' }]);
});

test('AI assist: buttons renamed by TikTok are found by the AI, learned for next time; dangerous buttons are never offered', { skip: !pw && 'no playwright' }, async () => {
  const b = await pw.chromium.launch(), page = await b.newPage(), vid = path.join(os.tmpdir(), 'clip-d.mp4'); fs.writeFileSync(vid, 'x');
  const asked = [], learned = {};
  const assist = async ({ goal, elements, shot }) => {
    asked.push(goal); assert.ok(shot, 'screenshot sent'); assert.ok(!elements.some(e => /ลบวิดีโอ/.test(e.text)), 'danger filtered');
    const pick = re => elements.find(e => re.test(e.text));
    if (/add a link/.test(goal)) return { action: 'click', id: pick(/แนบสินค้า/).id, final: true };
    if (/Publish/.test(goal)) return { action: 'click', id: pick(/^เผยแพร่$/).id, final: true };
    return { action: 'fail', why: 'unexpected ' + goal };
  };
  const run = makeFlowRunner(pwDriver(page), { ...FLOW, uploadUrl: fixture + '?rename=1' }, { jitter: () => 0, assist, learned, onLearn: () => {} });
  const r = await run.post({ file: vid, caption: 'ทดสอบ', product: 'เซรั่มวิตามินซี 30ml' });
  assert.ok(r.ok); assert.strictEqual(asked.length, 2);
  assert.strictEqual((await page.evaluate(() => window.__r)).product, 'เซรั่มวิตามินซี 30ml');
  assert.deepStrictEqual(Object.keys(learned).sort(), ['addLink', 'post']);
  // ครั้งต่อไป: ใช้ปุ่มที่จำไว้ ไม่ต้องถาม AI
  const run2 = makeFlowRunner(pwDriver(page), { ...FLOW, uploadUrl: fixture + '?rename=1' }, { jitter: () => 0, assist, learned });
  await run2.post({ file: vid, caption: 'รอบสอง', product: 'กระเป๋าผ้าแคนวาส สีครีม' });
  assert.strictEqual(asked.length, 2, 'no new AI calls');
  await b.close();
});

test('AI assist: a model that picks a dangerous button or gives up stops the step (no blind clicking)', { skip: !pw && 'no playwright' }, async () => {
  const b = await pw.chromium.launch(), page = await b.newPage(), vid = path.join(os.tmpdir(), 'clip-e.mp4'); fs.writeFileSync(vid, 'x');
  const run = makeFlowRunner(pwDriver(page), { ...FLOW, uploadUrl: fixture + '?rename=1' }, { jitter: () => 0, assist: async () => ({ action: 'fail', why: 'ไม่เห็นปุ่ม' }) });
  await assert.rejects(run.post({ file: vid, caption: 'x', product: 'เซรั่มวิตามินซี 30ml' }), e => e.step === 'product' && e.assisted && /ไม่เห็นปุ่ม/.test(e.message));
  await b.close();
});

test('screen assist: builds a vision request with the element list and parses JSON', async () => {
  let body; const post = async b => { body = b; return new Response(JSON.stringify({ choices: [{ message: { content: 'sure {"action":"click","id":3,"final":true}' } }] })); };
  const a = makeScreenAssist({ post, model: 'gemini-4-hydrogen' });
  assert.deepStrictEqual(await a({ goal: 'g', shot: 'AAAA', elements: [{ id: 3, tag: 'button', type: '', text: 'Post' }] }), { action: 'click', id: 3, final: true });
  assert.strictEqual(body.model, 'gemini-4-hydrogen'); assert.match(body.messages[1].content[0].text, /3\. <button> "Post"/); assert.strictEqual(body.messages[1].content[1].type, 'image_url');
});
