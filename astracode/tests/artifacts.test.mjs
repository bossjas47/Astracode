// Artifact: AI สร้าง/แก้หน้าเว็บในแชต · เฉพาะแพลนจ่ายเงิน · แชร์ลิงก์เปิด/ปิด · หน้าแชร์อยู่ใน sandbox
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, readSSE } from './helpers.mjs';

const toolSSE = (res, name, args) => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.write('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c' + Math.random(), type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] }) + '\n\n');
  res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); res.write('data: [DONE]\n\n'); res.end();
};
async function setup(price, plan) {
  let fm; fm = await fakeModel((req, res, body) => plan(fm, res, body));
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'M', base_url: fm.url });
  await t.json('/api/version'); t.DB.raw.prepare("UPDATE models SET tools='on' WHERE id=?").run(m.id);
  const p = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6, price });
  const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  return { t, m, u, fm };
}

test('artifact: paid plan creates v1, update makes v2, share link is sandboxed + noindex, unshare kills the link', async () => {
  let n = 0;
  const { t, m, u, fm } = await setup(299, (fm, res, body) => {
    n++; const tools = body.messages.filter(x => x.role === 'tool').length;
    if (n === 1) return toolSSE(res, 'artifact', { title: 'เครื่องคิดเลข', html: '<html><body><h1>v1</h1></body></html>' });
    if (n === 3 && !tools) return toolSSE(res, 'artifact', { id: 1, title: 'เครื่องคิดเลข', html: '<html><body><h1>v2</h1></body></html>' });
    return fm.sse(res, 'เสร็จ');
  });
  assert.ok(fm.hits.length === 0);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ทำเครื่องคิดเลข', model_id: m.id } }));
  assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /\[\[art:1\|1\|เครื่องคิดเลข\]\]/);
  assert.ok(fm.hits[0].body.tools.some(x => x.function.name === 'artifact'));
  const cid = ev.find(e => e.chat_id).chat_id; t.DB.raw.exec('DELETE FROM rate');
  const ev2 = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'แก้หัวข้อ', model_id: m.id, chat_id: cid } }));
  assert.match(ev2.filter(e => e.t).map(e => e.t).join(''), /\[\[art:1\|2\|/);
  assert.match(JSON.stringify(fm.hits[2].body.messages), /\[artifact id=1 v1: เครื่องคิดเลข \| saved page, open it and change it with the artifact tool\]/, 'model sees the id, not the marker');

  assert.equal((await t.json('/api/me', { cookie: u.cookie })).data.plan.artifacts, true);
  const a = await t.json('/api/artifacts/1', { cookie: u.cookie });
  assert.equal(a.data.ver, 2); assert.equal(a.data.versions.length, 2); assert.match(a.data.html, /v2/);
  const raw = await t.call('/api/artifacts/1/raw?v=1', { cookie: u.cookie });
  assert.match(await raw.text(), /v1/); assert.match(raw.headers.get('content-security-policy'), /sandbox allow-scripts/); assert.doesNotMatch(raw.headers.get('content-security-policy'), /allow-same-origin/);
  const other = await t.user(); assert.equal((await t.json('/api/artifacts/1', { cookie: other.cookie })).status, 404, 'other users cannot read it');

  const sh = await t.json('/api/artifacts/1/share', { method: 'POST', cookie: u.cookie, body: { on: true, ver: 1 } });
  assert.ok(sh.data.share_token);
  const shell = await t.call('/a/' + sh.data.share_token), sh0 = await shell.text();
  assert.match(sh0, /iframe src="\/a\/[A-Za-z0-9]+\/raw"/); assert.match(sh0, /รายงาน/); assert.match(sh0, /ทำแบบนี้ให้ฉัน/); assert.match(shell.headers.get('x-robots-tag'), /noindex/);
  const pub = await t.call('/a/' + sh.data.share_token + '/raw');
  const body = await pub.text();
  assert.match(body, /v1/, 'locked to v1'); assert.match(body, /สร้างด้วย Kyber/); // รีแบรนด์ AstraCode → Kyber
  assert.match(pub.headers.get('x-robots-tag'), /noindex/); assert.match(pub.headers.get('content-security-policy'), /sandbox/);
  assert.equal((await t.json('/api/gallery')).data.length, 0, 'not in the gallery unless chosen');
  await t.json('/api/artifacts/1/share', { method: 'POST', cookie: u.cookie, body: { on: true, gallery: true } });
  assert.equal((await t.json('/api/gallery')).data[0].title, 'เครื่องคิดเลข');
  for (let i = 0; i < 2; i++) await t.json('/api/a/' + sh.data.share_token + '/report', { method: 'POST' });
  assert.equal((await t.json('/api/gallery')).data.length, 0, '2 reports hide it from the gallery');
  const adm = await t.user({ role: 'admin' }), al = (await t.json('/api/admin/artifacts', { cookie: adm.cookie })).data;
  assert.equal(al[0].reports, 2);
  await t.json('/api/admin/artifacts/1', { method: 'PUT', cookie: adm.cookie, body: { unshare: true } });
  assert.equal((await t.call('/a/' + sh.data.share_token)).status, 404, 'admin closed the link');
  await t.json('/api/artifacts/1/share', { method: 'POST', cookie: u.cookie, body: { on: false } });
  assert.equal((await t.call('/a/' + sh.data.share_token)).status, 404);
  assert.equal((await t.json('/api/artifacts', { cookie: u.cookie })).data.length, 1);
  assert.equal((await t.json('/api/artifacts/1', { method: 'DELETE', cookie: u.cookie })).status, 200);
  assert.equal((await t.json('/api/artifacts', { cookie: u.cookie })).data.length, 0);
});

test('artifact: free plan has no artifact tool and cannot share', async () => {
  const { t, m, u, fm } = await setup(0, (fm, res) => fm.sse(res, 'ok'));
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ทำเกม', model_id: m.id } }));
  assert.ok(!(fm.hits[0].body.tools || []).some(x => x.function.name === 'artifact'));
  assert.equal((await t.json('/api/me', { cookie: u.cookie })).data.plan.artifacts, false, 'client shows the upgrade button');
  t.DB.raw.prepare("INSERT INTO artifacts (id,user_id,title,created_at,updated_at) VALUES (5,?,'x',0,0)").run(u.id);
  assert.equal((await t.json('/api/artifacts/5/share', { method: 'POST', cookie: u.cookie, body: { on: true } })).status, 403);
});

test('account files: attached Excel is saved, AI edits it in place, owner sees versions and can restore; other users cannot read it', async () => {
  let n = 0;
  const { t, m, u } = await setup(0, (fm, res, body) => {
    n++; const tools = body.messages.filter(x => x.role === 'tool').length;
    if (n === 1 && !tools) return toolSSE(res, 'edit_account_file', { file_id: 1, ops: [{ op: 'add_column', header: 'กำไร', formula: '=C{r}-B{r}' }], note: 'เพิ่มคอลัมน์กำไร' });
    return fm.sse(res, 'เพิ่มแล้ว');
  });
  const up = await t.json('/api/files', { method: 'POST', cookie: u.cookie, body: { name: 'ยอดขาย.xlsx', kind: 'sheet', data: { sheets: [{ name: 'S', rows: [['สินค้า', 'ทุน', 'ขาย'], ['A', 6, 10]] }] } } });
  assert.equal(up.data.id, 1);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: '[ไฟล์นี้บันทึกในบัญชีแล้ว file_id=1] เพิ่มคอลัมน์กำไร', model_id: m.id } }));
  assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /\[\[uf:1\|2\|ยอดขาย\.xlsx\]\]/);
  const f = (await t.json('/api/files/1', { cookie: u.cookie })).data;
  assert.equal(f.ver, 2); assert.deepEqual(f.data.sheets[0].rows[1], ['A', 6, 10, '=C2-B2']); assert.equal(f.versions[0].note, 'เพิ่มคอลัมน์กำไร');
  const r = await t.json('/api/files/1/restore', { method: 'POST', cookie: u.cookie, body: { ver: 1 } });
  assert.equal(r.data.ver, 3); assert.equal((await t.json('/api/files/1', { cookie: u.cookie })).data.data.sheets[0].rows[1].length, 3);
  const other = await t.user();
  assert.equal((await t.call('/api/files/1', { cookie: other.cookie })).status, 404);
});

test('task mode: chat is stored as a task, todo_write + file tools are offered, the plan streams, slides are saved to the task folder', async () => {
  let n = 0, firstBody;
  const { t, m, u } = await setup(0, (fm, res, body) => {
    n++; if (n === 1) firstBody = body; const tools = body.messages.filter(x => x.role === 'tool').length;
    if (tools === 0) return toolSSE(res, 'todo_write', { todos: [{ content: 'ทำสไลด์', status: 'in_progress' }] });
    if (tools === 1) return toolSSE(res, 'create_file', { filename: 'สรุป.pptx', content: '# ยอดขาย\n- โต 20%\n> พูดช้า ๆ' });
    return fm.sse(res, 'เสร็จแล้ว');
  });
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ทำสไลด์สรุปยอดขาย', model_id: m.id, task: true } }));
  assert.ok(ev.some(e => e.todo?.[0]?.content === 'ทำสไลด์'), 'plan streamed');
  assert.ok(firstBody.tools.some(x => x.function.name === 'todo_write') && firstBody.tools.some(x => x.function.name === 'edit_account_file'));
  assert.match(firstBody.messages[0].content, /TASK MODE/);
  const cid = ev.find(e => e.chat_id).chat_id;
  assert.equal(t.DB.raw.prepare('SELECT task FROM chats WHERE id=?').get(cid).task, 1);
  const folder = (await t.json('/api/files?chat_id=' + cid, { cookie: u.cookie })).data;
  assert.equal(folder.length, 1); assert.equal(folder[0].name, 'สรุป.pptx');
  assert.equal((await t.json('/api/chats', { cookie: u.cookie })).data.find(c => c.id === cid).task, 1);
});

test('stop: releases the answer lock at once (even for a new chat with no id) so the next message is not blocked', async () => {
  const { t, m, u } = await setup(0, (fm, res) => fm.sse(res, 'สวัสดี'));
  const slots = ['chatlock:' + u.id, 'chatlock:' + u.id + ':s1', 'chatlock:' + u.id + ':s2'];
  for (const k of slots) t.DB.raw.prepare('INSERT INTO rate (key,n,reset) VALUES (?,1,?)').run(k, Date.now() + 45e3); // ตอบอยู่ครบ 3 ช่อง
  const blocked = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: m.id } });
  assert.equal(blocked.status, 429);
  await t.json('/api/chat', { method: 'POST', cookie: u.cookie, body: { stop: true, chat_id: null } });
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM rate WHERE key LIKE 'chatlock:' || ? || '%'").get(String(u.id)).n, 0);
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: m.id } }));
  assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /สวัสดี/);
});

test('chat: up to 3 answers can run at once per account, the 4th waits', async () => {
  const { t, m, u } = await setup(0, (fm, res) => fm.sse(res, 'สวัสดี'));
  t.DB.raw.prepare('INSERT INTO rate (key,n,reset) VALUES (?,1,?)').run('chatlock:' + u.id, Date.now() + 45e3);
  t.DB.raw.prepare('INSERT INTO rate (key,n,reset) VALUES (?,1,?)').run('chatlock:' + u.id + ':s1', Date.now() + 45e3); // 2 คำตอบกำลังรันอยู่
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: m.id } }));
  assert.match(ev.filter(e => e.t).map(e => e.t).join(''), /สวัสดี/, 'the 3rd slot is free');
  t.DB.raw.prepare('INSERT INTO rate (key,n,reset) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET reset=excluded.reset').run('chatlock:' + u.id + ':s2', Date.now() + 45e3);
  t.DB.raw.exec("DELETE FROM rate WHERE key LIKE 'chatmin:%'");
  assert.equal((await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'hi', model_id: m.id } })).status, 429, 'all 3 busy');
});

test('artifact: the AI can read the current HTML and change only parts of it (no rebuild from memory)', async () => {
  let n = 0;
  const { t, m, u, fm } = await setup(299, (fm, res, body) => {
    n++;
    if (n === 1) return toolSSE(res, 'artifact', { title: 'Wiki', html: '<html><body><div class="npc"><img src="data:x"><b>Goblin</b><span>HP 30</span></div><p>skills</p></body></html>' });
    if (n === 3) return toolSSE(res, 'artifact', { id: 1, read: true });
    if (n === 4) return toolSSE(res, 'artifact', { id: 1, edits: [{ old_string: '<span>HP 30</span>', new_string: '<span>HP 45</span>' }] });
    if (n === 5) return toolSSE(res, 'artifact', { id: 1, edits: [{ old_string: 'not there', new_string: 'x' }] });
    return fm.sse(res, 'เสร็จ');
  });
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ทำเว็บ wiki', model_id: m.id } }));
  const cid = ev.find(e => e.chat_id).chat_id; t.DB.raw.exec('DELETE FROM rate');
  await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'แก้ HP เป็น 45', model_id: m.id, chat_id: cid } }));
  const toolOut = i => JSON.stringify(fm.hits[i].body.messages.filter(x => x.role === 'tool').at(-1)?.content || '');
  assert.match(toolOut(3), /Goblin/, 'read returns the real HTML');
  const a = await t.json('/api/artifacts/1', { cookie: u.cookie });
  assert.equal(a.data.ver, 2, 'edit saved one new version; the failed edit saved nothing');
  assert.match(a.data.html, /HP 45/); assert.match(a.data.html, /Goblin/); assert.match(a.data.html, /skills/, 'rest of the page kept');
  assert.match(toolOut(5), /not found/);
});

test('artifact: a page read bit by bit still gets changed: a normal page comes whole, a very long one leaves rounds for the change', async () => {
  for (const [name, html, whole] of [['short', '<html><body>\n<h1>Tea</h1>\n<p>one</p>\n<p>last line</p>\n</body></html>', true], ['long', '<html><body>\n<h1>Tea</h1>\n' + '<p>a line of the page that is long enough</p>\n'.repeat(2000) + '<p>last line</p>\n</body></html>', false]]) {
    let turn = 0, reads = 0;
    const { t, m, u, fm } = await setup(299, (fm, res, body) => {
      const got = body.messages.filter(x => x.role === 'tool').length;
      if (!turn) return got ? fm.sse(res, 'Done.') : toolSSE(res, 'artifact', { title: 'Tea', html });
      if (got < 5) { reads++; return toolSSE(res, 'artifact', { id: 1, read: true, offset: 1 + got * 2, limit: 2 }); }
      return got === 5 ? toolSSE(res, 'artifact', { id: 1, edits: [{ old_string: '<h1>Tea</h1>', new_string: '<h1>Tea time</h1>' }] }) : fm.sse(res, 'Changed.');
    });
    const ask = async (text, chat_id) => { t.DB.raw.exec('DELETE FROM rate'); return readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: m.id, chat_id } })); }, cid = (await ask('make a tea page')).find(e => e.chat_id).chat_id;
    turn = 1; const at = fm.hits.length; await ask('friendlier heading', cid); assert.equal(reads, 5, name);
    const first = fm.hits[at + 1].body.messages.filter(x => x.role === 'tool')[0].content; assert.equal(/last line/.test(first), whole, name + ': the first read'); if (!whole) assert.match(first, /lines 1-300 of [\s\S]*read on with offset=301/);
    const a = await t.json('/api/artifacts/1', { cookie: u.cookie }); assert.equal(a.data.ver, 2, name + ': changed after five reads'); assert.match(a.data.html, /Tea time/); assert.match(a.data.html, /last line/);
    fm.close();
  }
});

// โมเดลที่วางหน้าเว็บเป็นโค้ดทั้งที่มีเครื่องมือ Artifact
const WEB = (t = 'Tea house | home') => `<!DOCTYPE html>\n<html lang="en">\n<head><title>${t}</title><style>${'.a{color:#222}\n'.repeat(130)}</style></head>\n<body><h1>Tea</h1></body>\n</html>`;
test('a whole web page pasted as code becomes an Artifact by itself, and only when the user did not ask for code', async () => {
  const { pageIn } = await import('../src/artifacts.js'), said = h => 'Plan first.\n\n```html file=index.html\n' + h + '\n```\n\nPrices are examples.';
  const r = pageIn(said(WEB()), 'make a tea shop page'); assert.equal(r.title, 'Tea house'); assert.equal(said(WEB()).slice(r.at, r.at + r.len).startsWith('```html'), true); assert.equal(said(WEB()).slice(r.at + r.len), '\n\nPrices are examples.');
  for (const [text, ask, before] of [[said(WEB()), 'ขอโค้ดหน้าเว็บร้านชา'], [said(WEB()), 'give me the HTML file'], [said(WEB()), 'make it green', [{ role: 'assistant', content: '```html\n<p>x</p>\n```' }]], [said('<p>short</p>'), 'make a page'], [said(WEB()) + '\n```css\na{}\n```', 'make a page'],
    [said(WEB().replace('<style>', '<link rel="stylesheet" href="style.css"><style>')), 'make a page'], ['no page here', 'make a page'], [said(WEB()).replace('\n```\n\nPrices', '\nPrices'), 'make a page']]) assert.equal(pageIn(text, ask, before), null, ask + ' ' + text.slice(-60));
});
test('the pasted page is swapped for the card in the stream and in the saved chat, and a later change can use edits', async () => {
  const said = 'Plan: green and calm.\n\n```html file=index.html\n' + WEB() + '\n```\n\nPrices are examples.', { t, m, u } = await setup(299, (fm, res) => fm.sse(res, said));
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'make a tea shop page', model_id: m.id } })); let seen = ''; for (const e of ev) { if (e.cut) seen = seen.slice(0, -e.cut); if (e.t) seen += e.t; }
  const clean = s => s.replace(/\u2063/g, ''), row = t.DB.raw.prepare("SELECT content FROM messages WHERE role='assistant'").get().content; assert.equal(clean(seen), clean(row)); assert.equal(clean(row), 'Plan: green and calm.\n\n\n\n[[art:1|1|Tea house]]\n\n\nPrices are examples.');
  assert.equal(t.DB.raw.prepare('SELECT html FROM artifact_versions').get().html, WEB()); assert.ok(ev.some(e => e.step?.k === 'page' && e.step.st === 'ok'), 'the step is shown'); assert.ok(ev.at(-1).done);
  const asked = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ขอโค้ด html หน้าเว็บร้านชา', model_id: m.id } })); assert.ok(!asked.some(e => e.cut), 'asked for code: the code stays'); assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM artifacts').get().n, 1);
});

test('a web page made with create_file opens in the chat as an Artifact; a page that needs other files, or a plan without Artifacts, still gets the file', async () => {
  const page = extra => `<!doctype html><html lang="th"><head><title>ร้านซักผ้า | สาขา 2</title>${extra}</head><body><h1>ร้านซักผ้า 🧺</h1></body></html>`; let html = page(''), last = null;
  const plan = (fm, res, body) => { const tool = body.messages.at(-1).role === 'tool'; if (tool) last = body.messages.at(-1).content; tool ? fm.sse(res, 'เสร็จแล้ว') : toolSSE(res, 'create_file', { filename: '/out/laundry.html', content: html }); };
  const { t, m, u } = await setup(299, plan), ask = async (t2, m2, u2, text) => { const ev = await readSSE(await t2.call('/api/chat', { method: 'POST', cookie: u2.cookie, body: { text, model_id: m2.id } })); return ev.filter(e => e.t).map(e => e.t).join(''); };
  const said = await ask(t, m, u, 'ทำหน้าเว็บร้านซักผ้า'); assert.match(said, /\[\[art:1\|1\|ร้านซักผ้า\]\]/); assert.ok(!said.includes('[[dl:')); assert.match(last, /opens in the chat[\s\S]*Artifact 1 saved[\s\S]*emoji/i); assert.match(t.DB.raw.prepare('SELECT html FROM artifact_versions').get().html, /name="viewport"/);
  await ask(t, m, u, 'ทำหน้าเว็บร้านซักผ้า ใส่อิโมจิน่ารัก ๆ'); assert.match(last, /Artifact 2 saved/); assert.doesNotMatch(last, /emoji/i, 'the user asked for emoji');
  html = page('<link rel="stylesheet" href="style.css">'); assert.match(await ask(t, m, u, 'ทำหน้าเว็บร้านซักผ้า'), /\[\[dl:/); assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM artifacts').get().n, 2);
  html = page(''); const f = await setup(0, plan); assert.match(await ask(f.t, f.m, f.u, 'ทำหน้าเว็บร้านซักผ้า'), /\[\[dl:/); assert.equal(f.t.DB.raw.prepare('SELECT COUNT(*) n FROM artifacts').get().n, 0);
});

test('the file tools used on a web page of this chat change that page; a wrong number names the page; a page of another chat or person is never touched', async () => {
  const html = '<!doctype html><html lang="th"><head><title>ร้านซักผ้า</title></head><body><h1>เปิดทุกวัน</h1></body></html>', said = [];
  const steps = [['create_file', { filename: 'laundry.html', content: html }], ['edit_account_file', { file_id: 1, ops: [{ op: 'replace', find: 'เปิดทุกวัน', with: 'ปิดวันจันทร์' }] }], ['read_account_file', { file_id: 1 }], ['edit_account_file', { file_id: 55, ops: [{ op: 'append', text: 'x' }] }], ['edit_account_file', { file_id: 1, ops: [{ op: 'append', text: 'x' }] }]];
  const { t, m, u } = await setup(299, (fm, res, body) => { const done = body.messages.filter(x => x.role === 'tool'); if (done.length) said[done.length - 1] = done.at(-1).content; const n = steps[done.length]; n ? toolSSE(res, ...n) : fm.sse(res, 'เสร็จแล้ว'); });
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ทำหน้าเว็บร้านซักผ้า', model_id: m.id } })); assert.ok(ev.at(-1).done);
  assert.match(said[1], /Artifact 1 saved as version 2/); assert.match(said[2], /ปิดวันจันทร์/); assert.match(said[3], /no file with that file_id[^]*artifact id=1[^]*do not write the page again/); assert.match(said[4], /1 is a web page, not a saved file/);
  const v = t.DB.raw.prepare('SELECT ver, html FROM artifact_versions ORDER BY ver').all(); assert.equal(v.length, 2); assert.match(v[1].html, /<h1>ปิดวันจันทร์<\/h1>/); assert.match(ev.map(e => e.t || '').join(''), /\[\[art:1\|2\|/);
  const { pageAsFile } = await import('../src/artifacts.js'), cid = t.DB.raw.prepare('SELECT chat_id FROM artifacts').get().chat_id, ask = (who, c) => pageAsFile(t.env, { id: who }, c, 'read_account_file', { file_id: 1 }, {}); assert.ok((await ask(u.id, cid)).ok); assert.equal(await ask(u.id, cid + 1), null); assert.equal(await ask(999, cid), null);
});

test('a page or program the word list did not recognise: the answer starts again with the rules of that work, once, and the customer sees only the second one', async () => {
  const PAGE = '<!doctype html><html lang="th"><head><title>แฟลชการ์ด</title></head><body><h1>แฟลชการ์ด</h1></body></html>', sysOf = h => h.body.messages.filter(x => x.role === 'system').map(x => typeof x.content === 'string' ? x.content : x.content.map(p => p.text).join('')).join('\n'), seen = ev => { let s = ''; for (const e of ev) { if (e.cut) s = s.slice(0, -e.cut); if (e.t) s += e.t; } return s.replace(/\u2063/g, ''); };
  let how = 'tool'; const { t, m, u, fm } = await setup(299, (fm, res, body) => {
    const made = body.messages.at(-1).role === 'tool', first = !fm.hits.some(h => h.body !== body && h.turn === fm.turn); fm.hits.at(-1).turn = fm.turn; if (made) return fm.sse(res, 'เสร็จแล้วครับ');
    if (how === 'program') { res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const s of [first ? 'ฉบับแรก' : 'ฉบับที่มีกติกา', '\n\n```python fi', 'le=merge.py\n', 'import csv\n', 'print(1)\n', '```\n']) res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: s } }] }) + '\n\n'); res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + '\n\n'); res.write('data: [DONE]\n\n'); return res.end(); }
    if (how === 'short') return fm.sse(res, 'แบบนี้ครับ\n\n```python\nprint(1)\n```\n');
    if (first) { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'ฉบับแรก กำลังทำให้ครับ\n' } }] }) + '\n\n'); res.write('data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'artifact', arguments: '{"title":"x"' } }] } }] }) + '\n\n'); res.write('data: [DONE]\n\n'); return res.end(); }
    toolSSE(res, 'artifact', { title: 'แฟลชการ์ด', html: PAGE });
  });
  const ask = async (text, chat_id) => { fm.turn = (fm.turn || 0) + 1; t.DB.raw.exec('DELETE FROM rate'); return readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: m.id, chat_id } })); }, VIS = /HTML page|web page, game/i;
  const rules = (await import('../src/layers.js')).PIECES, has = (h, id) => sysOf(h).includes(rules.find(p => p.id === id).t.slice(0, 60));
  const want = 'ช่วยให้ลูกจำแม่สูตรคูณได้หน่อย ให้เล่นเองบนโทรศัพท์แม่'; assert.equal((await import('../src/layers.js')).kindOf([want]), '', 'the word list does not know this one');
  const ev = await ask(want), cid = ev.find(e => e.chat_id).chat_id; assert.equal(fm.hits.length, 3); assert.ok(!has(fm.hits[0], 'task.visual')); assert.ok(has(fm.hits[1], 'task.visual')); assert.ok(has(fm.hits[2], 'task.visual')); assert.equal(fm.hits[1].body.messages.filter(x => x.role !== 'system').length, fm.hits[0].body.messages.filter(x => x.role !== 'system').length, 'nothing of the first try is sent on');
  assert.doesNotMatch(seen(ev), /ฉบับแรก/); assert.match(seen(ev), /\[\[art:1\|1\|แฟลชการ์ด\]\][\s\S]*เสร็จแล้วครับ/); assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM artifacts').get().n, 1); assert.match(t.DB.raw.prepare("SELECT detail FROM events WHERE kind='rulesin'").get().detail, /^visual · tool/); assert.equal(ev.filter(e => e.step?.st === 'run' && e.step.k === 'page').length, 1, 'one step for one page');
  how = 'short'; let at = fm.hits.length; await ask('เปลี่ยนสีให้หน่อย', cid); assert.equal(fm.hits.length - at, 1); assert.ok(has(fm.hits[at], 'task.visual'), 'the chat has a page now: the rules are there from the start');
  how = 'program'; at = fm.hits.length; const ev2 = await ask('ครูมีไฟล์คะแนนแยกห้อง ช่วยรวมเป็นไฟล์เดียวที'); assert.equal(fm.hits.length - at >= 2, true); assert.ok(!has(fm.hits[at], 'task.program')); assert.ok(has(fm.hits[at + 1], 'task.program')); assert.doesNotMatch(seen(ev2), /ฉบับแรก/); assert.match(seen(ev2), /^ฉบับที่มีกติกา/);
  how = 'short'; at = fm.hits.length; await ask('ครูอยากรู้วิธีพิมพ์เลขหนึ่ง'); assert.equal(fm.hits.length - at, 1, 'a short example is no program'); fm.close();
});

test('a model that says it cannot change the page it made, without trying, is told once to do it, and the customer never sees that answer', async () => {
  const { artSkipped } = await import('../src/artifacts.js'), hist = [{ role: 'user', content: 'x' }, { role: 'assistant', content: '[artifact id=4 v1: A]\nDone' }, { role: 'assistant', content: '[artifact id=7 v2: B | saved page]' }];
  for (const said of ['I couldn’t update the page directly. If you paste or upload the HTML, I can rewrite every heading.', 'I haven’t changed the site yet. Please paste the page’s HTML.', 'ยังไม่ได้แก้หน้าเว็บเดิมครับ ถ้าส่งไฟล์ HTML มา ผมจะเปลี่ยนเฉพาะปุ่ม', 'ผมยังแก้หน้าเว็บเดิมให้ไม่ได้ครับ']) { assert.equal(artSkipped(said, hist), 7, said); assert.equal(artSkipped(said, [{ role: 'user', content: '[artifact id=7 v2: B]' }]), 0, 'no page in the chat: ' + said); }
  for (const said of ['The form checks the input, but it does not send anything yet.', 'I changed the button to green.', 'เปลี่ยนปุ่มเป็นสีเขียวแล้วครับ', 'ราคา 350 บาทต่อคนครับ', 'Bangkok is the capital of Thailand.', '']) assert.equal(artSkipped(said, hist), 0, said);
  let turn = 0, stubborn = false; const PAGE = '<html><body><h1>Tea</h1></body></html>', { t, m, u, fm } = await setup(299, (fm, res, body) => {
    const last = body.messages.at(-1), made = body.messages.filter(x => x.role === 'tool').length;
    if (!turn) return made ? fm.sse(res, 'Done.') : toolSSE(res, 'artifact', { title: 'Tea', html: PAGE });
    if (stubborn || (!made && !/^\[System\] That is not right/.test(last.content))) return fm.sse(res, 'I couldn’t update the page directly. Please paste the HTML.');
    return made ? fm.sse(res, 'The heading is new.') : toolSSE(res, 'artifact', { id: 1, edits: [{ old_string: 'Tea', new_string: 'Tea time' }] });
  });
  const ask = async (text, chat_id) => { t.DB.raw.exec('DELETE FROM rate'); return readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: m.id, chat_id } })); }, cid = (await ask('make a tea page')).find(e => e.chat_id).chat_id, seen = ev => { let s = ''; for (const e of ev) { if (e.cut) s = s.slice(0, -e.cut); if (e.t) s += e.t; } return s; };
  t.DB.raw.prepare("UPDATE models SET api_model='gpt-x' WHERE id=?").run(m.id); turn = 1; let at = fm.hits.length; const ev = await ask('make the heading friendlier', cid);
  assert.equal(fm.hits.length - at, 3); assert.match(fm.hits[at + 1].body.messages.at(-1).content, /artifact id=1 and you can change it/); assert.deepEqual([0, 1, 2].map(i => fm.hits[at + i].body.tool_choice?.function?.name), [undefined, 'artifact', undefined], 'only the round after it must call the tool'); assert.match(seen(ev), /\[\[art:1\|2\|Tea\]\][\s\S]*The heading is new\./); assert.doesNotMatch(seen(ev), /couldn/);
  const kept = t.DB.raw.prepare('SELECT content FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 1').get(cid).content; assert.doesNotMatch(kept, /couldn/); assert.match(t.DB.raw.prepare('SELECT html FROM artifact_versions WHERE artifact_id=1 AND ver=2').get().html, /Tea time/);
  stubborn = true; at = fm.hits.length; const ev2 = await ask('make the heading bigger', cid); assert.equal(fm.hits.length - at, 2, 'told once, then its answer stands'); assert.match(seen(ev2), /^I couldn’t update the page directly\. Please paste the HTML\.$/);
  fm.close();
});
test('no rounds left: what the AI wrote stays, it is not taken away for a change that can no longer be made', async () => {
  const SAY = 'ยังไม่ได้แก้หน้าเว็บครับ กล่องตารางกว้างเกินจอ จึงเลื่อนไปทางขวาได้', PAGE = '<html><body><h1>Tea</h1></body></html>'; let how = 'make', n = 0;
  const { t, m, u, fm } = await setup(299, (fm, res, body) => {
    const last = body.messages.at(-1), txt = String(last.content || ''); if (/title|ชื่อแชต/i.test(String(body.messages[0]?.content || '').slice(0, 200)) && !body.tools) return fm.sse(res, 'x');
    if (how === 'make') return last.role === 'tool' ? fm.sse(res, 'Done.') : toolSSE(res, 'artifact', { title: 'Tea', html: PAGE });
    if (/^\[System\] That is not right/.test(txt)) return how === 'mute' ? fm.sse(res, '') : toolSSE(res, 'artifact', { id: 1, read: true });
    if (how === 'mute') return fm.sse(res, SAY);
    return last.role === 'tool' && /^Not run: tool round limit/.test(txt) ? fm.sse(res, SAY) : toolSSE(res, 'search_chats', { query: 'tea ' + ++n });
  });
  const ask = async (text, chat_id) => { t.DB.raw.exec('DELETE FROM rate'); return readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text, model_id: m.id, chat_id } })); }, seen = ev => { let s = ''; for (const e of ev) { if (e.cut) s = s.slice(0, -e.cut); if (e.t) s += e.t; } return s.replace(/\u2063/g, '').trim(); };
  const cid = (await ask('make a tea page')).find(e => e.chat_id).chat_id, kept = () => t.DB.raw.prepare("SELECT role, content FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 1").get(cid);
  how = 'limit'; const ev = await ask('ทำไมเลื่อนหน้าไปทางขวาได้', cid); assert.equal(seen(ev), SAY); assert.ok(ev.at(-1).done && ev.at(-1).mid); assert.equal(kept().role, 'assistant'); assert.match(kept().content, /กล่องตารางกว้างเกินจอ/); assert.ok(!fm.hits.some(h => /That is not right/.test(JSON.stringify(h.body.messages))), 'not asked for a change when no round is left');
  how = 'mute'; const ev2 = await ask('แก้ให้เลื่อนไม่ได้', cid); assert.ok(fm.hits.some(h => /That is not right/.test(JSON.stringify(h.body.messages)))); assert.equal(seen(ev2), SAY, 'the round after it gave nothing: the first text is back'); assert.match(kept().content, /กล่องตารางกว้างเกินจอ/);
  fm.close();
});
test('a call that reaches the wrong tool: a search is searched, a command is not run and the model is told where the page is, and the customer sees no failed step', async () => {
  const { wrongTool } = await import('../src/toolargs.js'), T = (name, ...p) => ({ function: { name, parameters: { type: 'object', properties: Object.fromEntries(p.map(k => [k, {}])) } } });
  const L = [T('artifact', 'id', 'title', 'html', 'edits', 'read'), T('edit_account_file', 'file_id', 'ops', 'note'), T('web_search', 'query'), T('web_fetch', 'url'), T('search_chats', 'query'), T('run_python', 'code'), T('see_page', 'url'), T('run_steps', 'steps', 'command')];
  assert.deepEqual(wrongTool('artifact', { query: 'chart.js gap' }, L), { run: 'web_search', args: { query: 'chart.js gap' } }); assert.deepEqual(wrongTool('edit_account_file', { url: 'https://a.co/x', prompt: 'read' }, L), { run: 'web_fetch', args: { url: 'https://a.co/x' } });
  for (const [n, a] of [['artifact', { id: 1, edits: [] }], ['artifact', { id: 1, query: 'x' }], ['artifact', {}], ['web_search', { query: 'x' }], ['search_chats', { query: 'x' }], ['run_steps', { command: 'x' }], ['artifact', { query: 'select:Bash' }], ['artifact', { url: 'file:///etc/x' }], ['artifact', { query: 'x', danger: 1 }], ['artifact', { nope: 1 }], ['gone', { query: 'x' }], ['web_fetch', { url: 'https://example.com/invalid' }], ['web_fetch', { url: 'https://invalid.co/' }]]) assert.equal(wrongTool(n, a, L), null, n + JSON.stringify(a));
  assert.equal(wrongTool('artifact', { query: 'x' }, L.slice(0, 2)), null, 'no search tool here'); assert.match(wrongTool('edit_account_file', { command: 'echo ok', description: 'd' }, L).say, /^Not run: there is no command line here[^]*run_python/); assert.doesNotMatch(wrongTool('edit_account_file', { command: 'ls' }, L, false).say, /no command line/); assert.match(wrongTool('web_fetch', { url: 'https://example.invalid/' }, L).say, /^Not opened/); assert.match(wrongTool('see_page', { url: 'http://test.invalid' }, L).say, /^Not opened/);
  const steps = [['artifact', { title: 'Orbit', html: '<html><body><h1>Gate</h1></body></html>' }], ['web_fetch', { url: 'https://example.invalid' }], ['edit_account_file', { command: 'echo ok', description: 'Check tool availability' }], ['artifact', { id: 1, edits: [{ old_string: 'Gate', new_string: 'Open gate' }] }]], said = [];
  const { t, m, u, fm } = await setup(299, (fm, res, body) => { const done = body.messages.filter(x => x.role === 'tool'); if (done.length) said[done.length - 1] = done.at(-1).content; const n = steps[done.length]; n && body.tools ? toolSSE(res, ...n) : fm.sse(res, 'เสร็จแล้ว'); });
  const ev = await readSSE(await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { text: 'ทำหน้าเว็บ', model_id: m.id } })); assert.ok(ev.at(-1).done);
  assert.match(said[1], /^Not opened/); assert.match(said[2], /^Not run[^]*saved as artifact id=1 "Orbit"[^]*Do not write the whole page again/); assert.match(said[3], /version 2/); assert.ok(!ev.some(e => e.step?.st === 'bad'), 'no red step'); assert.ok(!JSON.parse(t.DB.raw.prepare("SELECT work FROM messages WHERE role='assistant'").get().work).some(s => s.st === 'bad' || s.k === 'edit'));
  assert.deepEqual(t.DB.raw.prepare("SELECT detail FROM events WHERE kind='wrongtool' ORDER BY id").all().map(x => x.detail), ['web_fetch url', 'edit_account_file command,description']); fm.close();
});
test('changes to a page: the ones that match are kept, the others are named, and small slips of the model are understood', async () => {
  const { artEdit, artifactTool } = await import('../src/artifacts.js'), P = '<h1>Tea</h1>\n<p class="a">Open  every\n day</p>\n<b>x</b><b>x</b>';
  assert.deepEqual(artEdit(P, [{ old_string: '<h1>Tea</h1>', new_string: '<h1>$& Tea</h1>' }]).html, P.replace('<h1>Tea</h1>', () => '<h1>$& Tea</h1>'));
  assert.match(artEdit(P, [{ old_string: '<p class="a">Open every day</p>', new_string: '<p>Closed</p>' }]).html, /<p>Closed<\/p>/, 'other spaces and line breaks');
  assert.match(artEdit(P, [{ old_string: 'nope', new_string: '' }]).error, /not found[^]*nothing was changed/); assert.match(artEdit(P, [{ old_string: '<b>x</b>', new_string: '' }]).error, /appears 2 times/); assert.ok(artEdit(P, [{ old_string: 'no1' }, { old_string: 'no2' }, { old_string: 'Tea', new_string: 'T' }]).error, 'mostly wrong: nothing is saved');
  const t = await makeEnv(), u = await t.user(), who = { id: u.id }, made = await artifactTool(t.env, who, 7, { title: 'Tea', html: P }); assert.ok(made.ok, made.result);
  const r = await artifactTool(t.env, who, 7, { edits: JSON.stringify([{ old_string: 'Tea', new_string: 'Tea time' }, { old_string: 'not there', new_string: 'x' }]) }); assert.ok(r.ok, r.result); assert.match(r.result, /version 2[^]*1 of 2 edits were applied\. Not applied: edit 2: old_string was not found/); assert.match(t.DB.raw.prepare('SELECT html FROM artifact_versions WHERE ver=2').get().html, /<h1>Tea time<\/h1>/);
  assert.match((await artifactTool(t.env, who, 7, { id: made.id })).result, /nothing to save: send edits/); assert.match((await artifactTool(t.env, who, 7, {})).result, /html is empty/); assert.equal((await artifactTool(t.env, { id: 999 }, 7, { edits: [{ old_string: 'Tea', new_string: 'x' }] })).ok, false, 'never the page of someone else');
});
