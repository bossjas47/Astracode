// ขั้นตอนที่ AI ทำระหว่างตอบ (src/steps.js, public/steps.js): ส่งสดตอนเริ่มและจบทุกขั้น เก็บไว้กับคำตอบ และเปิดดูคำสั่งกับผลได้
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';
import { SEG, askedOf, hostsOf, logOut, stepper, toolStep, topicOf, writing } from '../src/steps.js';

test('a step is told when it starts and when it ends, updates in between are paced, details go out once', async () => {
  let now = 1000; const out = [], s = stepper(o => { out.push(structuredClone(o.step)); }, true, () => now), a = await s.start('search', '  Zub\n AI ', { a: { query: 'Zub AI' } });
  assert.deepEqual(out[0], { id: 1, k: 'search', q: 'Zub AI', g: 0, st: 'run', at: 0, a: { query: 'Zub AI' } });
  now += 100; await s.grow(a, { hosts: ['x.dev'] }); assert.equal(out.length, 1, 'too soon: kept, not sent'); now += 900; await s.grow(a, { hosts: ['x.dev', 'y.dev'] }); assert.deepEqual(out[1].hosts, ['x.dev', 'y.dev']); assert.equal(out[1].a, undefined, 'the request is not sent again');
  now += 500; await s.end(a, true, { n: 2, l: [['X', 'https://x.dev']], r: 'z'.repeat(5000) }); assert.equal(out[2].st, 'ok'); assert.equal(out[2].ms, 1500); assert.equal(out[2].r.length, 4000); assert.equal(out[2].rn, 5000); await s.end(a, false); assert.equal(out.length, 3, 'ended once');
  await s.start('open', 'x.dev'); now += 2000; const saved = JSON.parse(s.save()); assert.deepEqual(saved.map(x => [x.k, x.st, x.ms]), [['search', 'ok', 1500], ['open', 'off', 2000]], 'a step cut short is marked, not left running'); assert.ok(!/zzzz|"r"|"a"/.test(s.save()), 'what is loaded with the chat stays small');
  assert.deepEqual(JSON.parse(s.log())[1].l, [['X', 'https://x.dev']]);
  const quiet = stepper(() => { throw new Error('sent'); }, false); await quiet.end(await quiet.start('read', 'a')); assert.equal(quiet.save(), null); assert.equal(quiet.log(), null);
});
test('the kept details have a ceiling: results of the first steps go first, the requests stay', async () => {
  const s = stepper(() => {}); for (let i = 0; i < 60; i++) await s.end(await s.start('read', 'f' + i, { a: { path: 'f' + i } }), true, { r: 'x'.repeat(4000) });
  const log = s.log(); assert.ok(log.length <= 160000, String(log.length)); const d = JSON.parse(log); assert.equal(d[1].r, undefined); assert.equal(d[1].gone, 1); assert.equal(d[1].a.path, 'f0'); assert.equal(d[60].r.length, 4000);
});
test('old answers kept texts written for the AI as results: they are taken out when the details are opened, real results stay', () => {
  const kept = { 1: { a: { code: 'print(1)' }, r: 'Sent to run in the browser. The output comes back in the next message; stop here.' }, 2: { a: { prompt: 'a cup' }, r: 'The image is being created and will appear under your answer. Do not paste a link or describe it as already visible.' }, 3: { a: { title: 'Plan' }, r: "Not done yet: this action needs the user's approval and they now see Allow / Deny buttons.", rn: 9000 }, 4: { r: 'Not run yet: Python ends this turn, so it runs alone.' }, 5: { a: { query: 'x' }, r: 'Sent to run: a page about queues\nThe image is being created and more' }, 6: { r: '{"r":"Sent to run in the browser."}' }, 7: { l: [['A', 'https://a.test']] } };
  assert.deepEqual(JSON.parse(logOut(JSON.stringify(kept))), { 1: { a: { code: 'print(1)' }, ans: 1 }, 2: { a: { prompt: 'a cup' }, ans: 1 }, 3: { a: { title: 'Plan' } }, 4: {}, 5: kept[5], 6: kept[6], 7: kept[7] });
  const plain = JSON.stringify({ 1: { r: '42' } }); assert.equal(logOut(plain), plain); assert.equal(logOut(null), '{}'); assert.equal(logOut(''), '{}'); assert.equal(logOut('{"1":{"r":"Not done yet: cut'), '{}');
});
test('what a tool call is called on the page, and what is read from arguments still being written', () => {
  assert.deepEqual(toolStep('web_fetch', { url: 'https://www.x.dev/a/' }), { k: 'open', q: 'x.dev/a' }); assert.deepEqual(toolStep('list_dir', {}), { k: 'list', q: '/' }); assert.equal(toolStep('todo_write', { todos: [] }), null); assert.deepEqual(toolStep('srv_do', {}), { k: 'app', q: 'srv_do' });
  assert.equal(writing('read_file', '{"path":"' + 'a'.repeat(300)), null, 'short tools wait until they run'); assert.equal(writing('write_file', '{"path":"a.js"'), null);
  assert.deepEqual(writing('write_file', '{"path":"src/\\u0e01.js","content":"' + 'line\\n'.repeat(60)), { k: 'write', q: 'src/ก.js', n: 61 });
  assert.equal(topicOf('**หนึ่ง**\nx\n**ดูราคา**\nรายละเอียด'), 'ดูราคา'); assert.equal(topicOf('บรรทัดแรก\nบรรทัดท้าย'), 'บรรทัดท้าย'); assert.deepEqual(hostsOf([{ url: 'https://www.a.dev/1' }, { url: 'https://a.dev/2' }, { url: 'bad' }]), ['a.dev']);
  const a = askedOf({ path: 'a', content: 'x'.repeat(9000), edits: [{ a: 1 }], none: '' }); assert.equal(a.content.length, 2001); assert.match(a.edits, /"a": 1/); assert.ok(!('none' in a)); assert.equal(askedOf({}), undefined);
});

const put = (res, o) => res.write('data: ' + JSON.stringify(o) + '\n\n'), end = (res, why) => { put(res, { choices: [{ delta: {}, finish_reason: why }], usage: { prompt_tokens: 10, completion_tokens: 5 } }); res.end('data: [DONE]\n\n'); };
const tool = (res, name, args, cut = 1) => { const s = JSON.stringify(args), n = Math.ceil(s.length / cut); for (let i = 0; i < cut; i++) put(res, { choices: [{ delta: { tool_calls: [{ index: 0, ...(i ? {} : { id: 'c' + name, type: 'function' }), function: { ...(i ? {} : { name }), arguments: s.slice(i * n, (i + 1) * n) } }] } }] }); };
test('Code: the answer shows thinking, reading and writing as they happen, in the right place, and keeps them', async () => {
  const body2 = Array.from({ length: 30 }, (_, i) => `const v${i} = ${i};`).join('\n'); let n = 0;
  const fm = await fakeModel((q, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' }); n++;
    if (n === 1) { put(res, { choices: [{ delta: { reasoning_content: '**อ่านโค้ดเดิมก่อน**\nยังไม่รู้ว่ามีอะไร' } }] }); tool(res, 'read_file', { path: 'a.js' }); return end(res, 'tool_calls'); }
    if (n === 2) { put(res, { choices: [{ delta: { content: 'เห็นแล้ว จะเขียนไฟล์ใหม่ให้' } }] }); tool(res, 'write_file', { path: 'b.js', content: body2 }, 4); tool; return end(res, 'tool_calls'); }
    put(res, { choices: [{ delta: { content: 'เสร็จแล้วครับ' } }] }); end(res, 'stop');
  });
  const t = await makeEnv({ K: 'k' }), u = await t.user(), m = addModel(t.DB, { name: 'C', base_url: fm.url }), plan = addPlan(t.DB, { models: [m.id], price: 100 }), db = t.DB.raw; await t.json('/api/version');
  db.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id); db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const p = db.prepare('INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,?,?,?) RETURNING id').get(u.id, 'P', 1, 1); db.prepare('INSERT INTO project_files (project_id,path,content,updated_at) VALUES (?,?,?,?)').run(p.id, 'a.js', 'let secretOfA = 1;\n', 1);
  try {
    const r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, project_id: p.id, text: 'เขียน b.js' } }), ev = await readSSE(r); await Promise.all(t.ctx.pending);
    const st = ev.filter(e => e.step).map(e => e.step), of = k => st.filter(s => s.k === k);
    assert.deepEqual(of('think').map(s => s.st), ['run', 'ok']); assert.equal(of('think')[1].q, 'อ่านโค้ดเดิมก่อน'); assert.deepEqual([of('read')[0].st, of('read')[0].q, of('read').at(-1).st], ['run', 'a.js', 'ok']); assert.match(of('read').at(-1).r, /secretOfA/); assert.deepEqual(of('read')[0].a, { path: 'a.js' });
    const w = of('write'); assert.equal(w[0].st, 'run'); assert.equal(w[0].q, 'b.js'); assert.ok(w[0].n >= 1, 'shown while the model is still writing the file'); assert.equal(w.at(-1).st, 'ok'); assert.equal(new Set(w.map(s => s.id)).size, 1, 'one step from the first letter to the result'); assert.match(w.at(-1).a?.content || w.find(s => s.a).a.content, /const v0 = 0/);
    assert.equal(of('read')[0].g, 0); assert.equal(w[0].g, 1, 'after the text that came before it'); const marks = ev.findIndex(e => e.t === SEG), firstW = ev.findIndex(e => e.step?.k === 'write'); assert.ok(marks > 0 && marks < firstW, 'the page hears of the new part before the step');
    const cid = ev.find(e => e.chat_id).chat_id, mid = ev.find(e => e.mid).mid, back = (await t.json('/api/chats/' + cid, { cookie: u.cookie })), ans = (back.d ?? back.data ?? back).find(x => x.role === 'assistant');
    const kept = JSON.parse(ans.work); assert.deepEqual(kept.map(s => s.k).slice(0, 3), ['think', 'read', 'write']); assert.ok(kept.every(s => s.st !== 'run' && !s.r && !s.a)); assert.ok(!('work_log' in ans)); assert.equal(ans.content.split(SEG).length, ans.thinking.split('\u0001').length, 'thoughts and texts stay in step');
    const d = await t.call(`/api/messages/${mid}/steps`, { cookie: u.cookie }), log = await d.json(); assert.equal(d.status, 200); assert.match(d.headers.get('cache-control'), /no-store/); assert.match(log[2].r, /secretOfA/); assert.equal(log[2].a.path, 'a.js');
    const other = await t.user(); assert.equal((await t.call(`/api/messages/${mid}/steps`, { cookie: other.cookie })).status, 404, 'nobody else can open them'); assert.equal((await t.call(`/api/messages/${mid}/steps`)).status, 401);
  } finally { fm.close(); }
});

// ฝั่งหน้าเว็บ: เรียงขั้นกับข้อความ บรรทัดสรุป และแยกแหล่งที่มาที่ใช้จริง
const page = (lang = 'th') => {
  const src = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), app = src('app.js'), chat = src('chat.js'), grab = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf(b, i)); };
  const box = vm.createContext({ URL, window: { LANG: lang }, console }); vm.runInContext(`const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), ic = n => '<svg data-i="' + n + '"></svg>', md = t => '<p>' + inline(esc(t)) + '</p>', num = String, me = { models: [] }, hideMarks = t => t;
${grab(app, 'const L4 = ', '\n')}\n${grab(app, 'let CITE = null', 'const cells = ')}\n${grab(app, 'const LOGOS = ', 'logoWatch(document)')}\n${grab(app, 'const thinkTopic = ', '\n')}\n${grab(app, 'const thinkText = ', '\nconst thinkHTML')}\n${grab(app, 'const SEG_MARK', '\n')}\n${grab(app, 'function onStreamEvent', '\n}')}\n}\n${src('steps.js')}\n${grab(chat, 'const srcHost', 'function renderAll')}
globalThis.X = { LOGOS, siteOf, siteLogo, citesOf, wkBody, wkOn, wkOf, wkNow, wkSum, wkAll, onStreamEvent, sourcesUsed, sourcesHTML };`, box); return box.X;
};
test('page: the steps sit between the texts, a finished part is one line, the part under way is open', () => {
  const X = page(), m = { role: 'assistant', content: '', model: 'M <1>', streaming: true }, body = () => X.wkBody(m, m.content);
  assert.ok(X.wkOn(m)); assert.match(body(), /M &lt;1&gt; กำลังอ่านคำถาม/); const s = (id, k, st, more) => X.onStreamEvent(m, { step: { id, k, st, g: 0, at: id * 1000, ...more } });
  s(1, 'search', 'run', { q: '<b>Zub</b>', hosts: ['zub.dev'] }); assert.match(body(), /กำลังค้นเว็บ <q data-notr>&lt;b&gt;Zub/); assert.match(body(), /กำลังเปิด&ensp;<span class="s-h"><i class="s-lg" data-l="Z" aria-hidden="true"><img src="\/logo\/zub\.dev\?only"[^>]*><\/i>zub\.dev/); assert.equal(X.wkNow(m), 'กำลังค้นเว็บ <b>Zub</b>');
  s(1, 'search', 'ok', { q: 'Zub', n: 3, ms: 2000, hosts: ['zub.dev'] }); assert.match(body(), /เจอ 3 หน้า&ensp;<span class="s-h">.*zub\.dev/); assert.match(body(), /กำลังอ่านผลที่ได้มา/); assert.equal(X.wkNow(m), '');
  X.onStreamEvent(m, { t: 'ขอดูเพิ่ม' }); assert.match(body(), /wk-sum[\s\S]*ขอดูเพิ่ม/); assert.ok(!/wk-live/.test(body()), 'typing: nothing else moves');
  X.onStreamEvent(m, { t: SEG }); s(3, 'open', 'run', { g: 1, q: 'zub.dev/a' }); assert.match(body(), /wk-sum[\s\S]*ขอดูเพิ่ม[\s\S]*wk-live[\s\S]*zub\.dev\/a/); for (let i = 4; i < 9; i++) s(i, 'open', 'ok', { g: 1, ms: 100 }); assert.match(body(), /ทำไปแล้วอีก 2 ขั้น/);
  s(3, 'open', 'bad', { g: 1, ms: 900 }); X.onStreamEvent(m, { t: 'จบ' }); m.streaming = false; assert.match(body(), /อ่านเว็บ 6 หน้า · ไม่สำเร็จ 1/); assert.equal(X.wkAll(m).filter(x => x.k === 'say').length, 1, 'what the AI said on the way is in the list, the answer itself is not');
  const old = { role: 'assistant', content: 'x', thinking: 'y' }; assert.ok(!X.wkOn(old), 'old answers keep their old look'); assert.ok(!X.wkOn({ streaming: true, content: '', agent: true, model: 'M' }));
  assert.equal(page('en').wkSum([{ k: 'search' }, { k: 'search' }, { k: 'think' }, { k: 'open' }]), '2 web searches · thought · read a page');
  assert.equal(page('en').wkSum([{ k: 'swap', q: 'Gemini Mini' }, { k: 'page' }, { k: 'open' }]), 'The model failed, changed to Gemini Mini · made the piece · read a page');
  assert.equal(page('th').wkSum([{ k: 'pass', q: 'Gemini Mini' }]), 'ตัวกรองของโมเดลไม่รับคำขอนี้ เปลี่ยนไปใช้ Gemini Mini');
});
test('page: sources the answer used come first, the rest are said to be unused', () => {
  const X = page(), sources = ['https://www.zub.dev/', 'https://b.dev/x', 'https://c.dev/'].map((url, i) => ({ url, title: 'S' + i }));
  const used = c => X.sourcesUsed({ content: c, sources }).filter(x => x.used).map(x => x.host).join(); assert.equal(used('ดูที่ [Zub](https://www.zub.dev/)'), 'zub.dev'); assert.equal(used('ตาม [2] ครับ'), 'b.dev'); assert.equal(used('```\na[1]\n```'), ''); assert.equal(used('[1](https://c.dev/)'), 'c.dev');
  const h = X.sourcesHTML({ content: 'จาก b.dev', sources }); assert.match(h, /อ้างอิง 1 หน้า/); assert.match(h, /ไม่ได้ใช้ในคำตอบ 2 หน้า/); assert.ok(h.indexOf('S1') < h.indexOf('S0')); assert.match(X.sourcesHTML({ content: 'ไม่รู้', sources }), /เปิดดู 3 หน้า/); assert.equal(X.sourcesHTML({ content: '', sources, streaming: true }), '');
  assert.ok(!/javascript:/.test(X.sourcesHTML({ content: '', sources: [{ url: 'javascript:alert(1)', title: 'x' }] })));
});
test('page: the logo of a site comes from our own server, falls back to its first letter, and a file name is not a site', () => {
  const X = page(); assert.deepEqual(['https://www.Zub.dev/a?b', 'docs.zub.dev/x', 'zub.co.th', 'http://localhost:3000/', '127.0.0.1/a', 'index.html', 'src/app.js', 'worker.ts', 'หน้าแรก', '', null, 'a b.dev'].map(X.siteOf), ['zub.dev', 'docs.zub.dev', 'zub.co.th', '', '', '', '', '', '', '', '', '']);
  assert.match(X.siteLogo('docs.zub.dev'), /data-l="Z"/); assert.match(X.siteLogo('m.co'), /data-l="M"/); assert.equal(X.siteLogo('app.js'), ''); assert.match(X.siteLogo('ธนาคาร.ไทย'), /\/logo\/%E0/);
  X.LOGOS.set('zub.dev', true); assert.match(X.siteLogo('zub.dev'), /data-ok=""/); X.LOGOS.set('zub.dev', false); assert.ok(!/<img/.test(X.siteLogo('zub.dev')), 'a site without a logo is not asked again');
  const m = { role: 'assistant', content: 'ok', model: 'M', work: [{ id: 1, k: 'open', g: 0, st: 'ok', q: 'a.dev/x' }, { id: 2, k: 'see', g: 0, st: 'ok', q: 'index.html' }, { id: 3, k: 'search', g: 0, st: 'ok', q: 'x', n: 2, hosts: ['b.dev', 'a.dev'] }] };
  assert.match(X.wkBody(m, 'ok'), /class="wk-sum"[^>]*><span class="s-st"[^>]*><i class="s-lg" data-l="A".*data-l="B"/); assert.equal(X.wkBody(m, 'ok').match(/s-lg/g).length, 2, 'each site once');
});
test('page: a citation opens the page it stands for, and stays plain text when that cannot be known', () => {
  const X = page(), sources = ['https://a.dev/1', 'https://b.dev/2', 'https://c.dev/3?x=1&y=2'].map((url, i) => ({ url, title: 'T"' + i })), search = (id, more) => ({ id, k: 'search', g: 0, st: 'ok', q: 'q' + id, n: 2, hosts: ['a.dev'], ...more });
  const say = (content, work, src = sources) => X.wkBody({ role: 'assistant', content, model: 'M', sources: src, work }, content).split('wk-t')[1], hrefs = h => [...h.matchAll(/class="s-c" href="([^"]+)"/g)].map(x => x[1]);
  const one = say('ก [2] ข [3][1] ค [9] `a[1]` x[2](y)', [search(1)]); assert.deepEqual(hrefs(one), ['https://b.dev/2', 'https://c.dev/3?x=1&amp;y=2', 'https://a.dev/1']); assert.match(one, /title="T&quot;1"[^>]*><i class="s-lg".*?<\/i><i>\[<\/i>2<i>\]<\/i><\/a>/); assert.match(one, /ค \[9\]/); assert.match(one, /<code>a\[1\]<\/code>/);
  assert.deepEqual(hrefs(say('ก [2]', [search(1), search(2)])), [], 'an old answer with two searches: [2] can be two pages'); assert.deepEqual(hrefs(say('ก [2]', [search(1, { no: 1 }), search(2, { no: 1 })])), ['https://b.dev/2']);
  assert.deepEqual(hrefs(say('ก [1]\n\nSources\n[1] [Own](https://own.dev/z)\n[2] https://b.dev/2', [search(1)])), ['https://own.dev/z'], 'the list the answer wrote itself wins, and the list is not turned into chips');
  assert.deepEqual(hrefs(say('ก [[4]](https://d.dev/4) ข [5](https://e.dev/5)', [])), ['https://d.dev/4', 'https://e.dev/5']); assert.deepEqual(hrefs(say('ก [1]', [search(1)], [{ url: 'javascript:alert(1)', title: 'x' }])), []);
  const link = say('[A](https://a.dev/1) [Z](https://z.dev/)', [search(1)]); assert.match(link, /href="https:\/\/a\.dev\/1"[^>]*><i class="s-lg"/); assert.match(link, /href="https:\/\/z\.dev\/"[^>]*>Z<\/a>/, 'a site that was never opened gets no logo');
});
test('page: only sites the search really found make our server fetch a logo; an address the AI wrote itself may only show one we already keep', () => {
  const X = page(), src = [{ url: 'https://a.dev/1', title: 'A' }], work = [{ id: 1, k: 'search', g: 0, st: 'ok', q: 'q', n: 1, hosts: ['a.dev'] }], say = t => X.wkBody({ role: 'assistant', content: t, model: 'M', sources: src, work }, t), asks = h => [...h.matchAll(/src="(\/logo\/[^"]+)"/g)].map(x => x[1]);
  assert.deepEqual([...new Set(asks(say('ก [1] ![A](https://kyber.hypatir.dev/logo/a.dev)')))], ['/logo/a.dev?only'], 'found by the search, also in the summary line');
  const own = say('![x](https://kyber.hypatir.dev/logo/my-secret.evil.dev) ![y](/logo/other.evil.dev) ข [[4]](https://key.evil.dev/4)\n\nSources\n[2] https://list.evil.dev/z\n\nค [2]'); assert.deepEqual(asks(own).filter(x => /evil/.test(x)).map(x => x.split('?')[1]), ['only&kept', 'only&kept', 'only&kept', 'only&kept']);
  X.LOGOS.set('my-secret.evil.dev', 0); assert.ok(!asks(say('![x](/logo/my-secret.evil.dev)')).some(x => /evil/.test(x)), 'not kept: not asked again'); X.LOGOS.set('b.dev', 0); assert.match(X.siteLogo('b.dev'), /b\.dev\?only"/, 'a site found later is asked for properly');
});
