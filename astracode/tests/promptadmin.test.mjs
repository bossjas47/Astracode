// หน้าหลังบ้าน System prompt: ใครเข้าได้ แก้ ปิด คืนค่า ย้อนกลับ ชิ้นที่ล็อก และข้อความในตัวอย่างต้องตรงกับที่คำขอจริงส่งทุกตัวอักษร
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { addModel, addPlan, fakeModel, makeEnv, readSSE, sha } from './helpers.mjs';

const L = await import('../src/layers.js'), S = await import('../src/promptstore.js'), A = await import('../src/promptadmin.js');
const API = '/api/admin/prompts';
async function setup() {
  const t = await makeEnv({ K: 'k' }), boss = await t.user({ role: 'admin' }), ask = (path = '', body, cookie = boss.cookie) => t.json(API + path, body ? { method: 'POST', cookie, body } : { cookie });
  const staff = async role => { const u = await t.user({ role }); await t.call('/api/me', { cookie: u.cookie }); t.DB.raw.prepare('UPDATE sessions SET admin_ok=? WHERE user_id=?').run(Date.now() + 864e5, u.id); return u; }; // ผ่านรหัสชั้นที่สองแล้ว ที่ถูกปฏิเสธจึงเป็นเพราะสิทธิ์
  return { t, boss, ask, staff, model: o => addModel(t.DB, { base_url: 'http://127.0.0.1:9', ...o }), piece: async id => (await ask()).data.pieces.find(p => p.id === id) };
}

test('only the main admin reads and changes the system prompt', async () => {
  const { t, ask, staff } = await setup();
  for (const role of ['user', 'support', 'viewer']) {
    const c = (await staff(role)).cookie;
    for (const [path, body] of [[''], ['/log?piece=core.answer'], ['/save', { id: 'core.answer', text: 'x' }], ['/back', { log: 1 }], ['/uncen', { on: true }], ['/preview', { place: 'chat' }]]) assert.equal((await ask(path, body, c)).status, 403, `${role} ${path}`);
  }
  assert.ok((await t.call(API, {})).status >= 401);
  const locked = await t.user({ role: 'admin', locked: true }), r = await ask('', null, locked.cookie); assert.equal(r.status, 403); assert.equal(r.data.gate, true, 'the second password comes first');
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM settings WHERE key IN ('prompt_edits','uncen_layers')").get().n, 0);
  // ทีมงานที่ดูหน้าตั้งค่าได้ ไม่เห็นข้อความที่แก้ผ่านทางนั้น
  assert.equal((await ask('/save', { id: 'core.answer', text: 'Answer in one line.' })).status, 200);
  const view = await t.json('/api/admin/settings', { cookie: (await staff('viewer')).cookie }); assert.equal(view.status, 200); assert.ok(!JSON.stringify(view.data).includes('Answer in one line.'));
});

test('the list explains every piece, and never carries a model\'s own text', async () => {
  const { t, ask, model } = await setup();
  const m = model({ name: 'X Uncen' }); t.DB.raw.prepare("UPDATE models SET sys_prompt='SECRET OWN TEXT', cats='uncen' WHERE id=?").run(m.id); model({ name: 'GLM 5.4' });
  const { data: d } = await ask();
  assert.deepEqual(d.pieces.map(p => p.id), L.PIECES.map(p => p.id)); assert.deepEqual(d.layers.map(l => l.id), ['core', 'place', 'tools', 'model', 'task', 'user']); assert.equal(d.uncen, false, 'off until the owner says yes');
  assert.ok(!JSON.stringify(d).includes('SECRET OWN TEXT')); const x = d.models.find(k => k.name === 'X Uncen'); assert.deepEqual([x.uncen, x.sys, x.code], [true, true, false]); assert.equal(d.models.find(k => k.name === 'GLM 5.4').uncen, false);
  for (const p of L.PIECES) {
    const row = d.pieces.find(k => k.id === p.id); if (p.when || p.need) assert.ok(row.when, `${p.id}: says when it is sent`);
    for (const v of row.vars) assert.ok(A.VARS[v.v], `${p.id}: explains {{${v.v}}}`);
    for (const b of [p.t, p.u]) if (b) assert.equal(b, b.trim(), `${p.id}: no spaces around the built-in text, or an unchanged text counts as an edit`);
    assert.equal(!!row.lock, !!p.lock); assert.equal(!!row.u, p.u !== undefined); assert.equal(!!row.a, p.t != null);
  }
  assert.deepEqual(Object.keys(A.WHEN).filter(id => !L.pieceOf(id)), [], 'no explanation left over from a piece that is gone');
  const named = new Set(L.PIECES.filter(p => String(p.at) !== 'agent').flatMap(p => p.need || [])); assert.deepEqual([...named].filter(n => !A.TOOLS.some(k => k.id === n)), []); assert.deepEqual(A.TOOLS.filter(k => !named.has(k.id)), [], 'every tool in the preview changes some text');
  for (const s of A.SITS) for (const at of s.at) assert.ok(L.PLACES.some(p => p.id === at));
});

test('save, switch off, restore, history and undo, for normal models and Uncen apart', async () => {
  const { t, boss, ask, piece } = await setup(), base = L.pieceOf('core.reader');
  assert.equal((await ask('/save', { id: 'core.reader', text: 'First version.' })).data.act, 'edit'); assert.equal((await ask('/save', { id: 'core.reader', text: 'Second version.' })).data.act, 'edit');
  let p = await piece('core.reader'); assert.equal(p.a.edit.text, 'Second version.'); assert.equal(p.a.log, 2); assert.equal(p.a.base, base.t); assert.equal(p.u.edit, undefined, 'the Uncen version is a separate text');
  assert.equal((await ask('/save', { id: 'core.reader', uncen: true, text: 'For Uncen.' })).data.piece.u.edit.text, 'For Uncen.'); p = await piece('core.reader'); assert.equal(p.a.edit.text, 'Second version.'); assert.equal(p.u.log, 1);
  // ปิดไม่ส่ง แล้วคืนค่าเดิม
  p = (await ask('/save', { id: 'core.reader', off: true })).data.piece; assert.equal(p.a.edit.off, 1); assert.equal(p.a.tok, 0);
  p = (await ask('/save', { id: 'core.reader', reset: true })).data.piece; assert.equal(p.a.edit, undefined); assert.equal(p.a.tok, p.a.base_tok);
  // ประวัติ ใหม่สุดก่อน · ย้อนกลับไปฉบับไหนก็ได้ รวมถึงตอนที่ปิดไว้
  const log = (await ask('/log?piece=core.reader')).data; assert.deepEqual(log.map(x => [x.act, x.text]), [['reset', null], ['off', null], ['edit', 'Second version.'], ['edit', 'First version.']]);
  p = (await ask('/back', { log: log[3].id })).data.piece; assert.equal(p.a.edit.text, 'First version.'); assert.equal(p.a.log, 5, 'going back is a new line in the history');
  assert.equal((await ask('/back', { log: log[1].id })).data.piece.a.edit.off, 1); assert.equal((await ask('/back', { log: log[0].id })).data.piece.a.edit, undefined);
  const u = (await ask('/log?piece=' + encodeURIComponent('core.reader@uncen'))).data; assert.equal(u.length, 1); await ask('/save', { id: 'core.reader', uncen: true, reset: true }); assert.equal((await ask('/back', { log: u[0].id })).data.piece.u.edit.text, 'For Uncen.');
  assert.equal((await ask('/back', { log: 9999 })).status, 404);
  // พิมพ์กลับเป็นค่าเดิม = คืนค่าเดิม ไม่ค้างเป็นชิ้นที่แก้
  await ask('/save', { id: 'core.answer', text: 'x' }); assert.equal((await ask('/save', { id: 'core.answer', text: L.pieceOf('core.answer').t + '\n' })).data.act, 'reset');
  // บันทึกการใช้งานบอกว่าใครแก้ชิ้นไหน ไม่เก็บตัวข้อความซ้ำ
  const a = t.DB.raw.prepare("SELECT admin_id, detail FROM audit WHERE action='edit system prompt'").all(); assert.ok(a.length > 8); assert.ok(a.every(x => x.admin_id === boss.id && !/version/.test(x.detail)));
});

test('locked pieces and broken texts are refused, also through undo', async () => {
  const { t, ask, piece, model } = await setup();
  const no = async (body, re) => { const r = await ask('/save', body); assert.equal(r.status, 400, JSON.stringify(body).slice(0, 80)); assert.match(r.data.error, re); };
  for (const id of ['core.adult', 'core.hard', 'model.own']) for (const how of [{ text: 'x' }, { off: true }, { reset: true }]) for (const uncen of [false, true]) await no({ id, uncen, ...how }, /ล็อก/);
  await no({ id: 'core.nope', text: 'x' }, /ไม่พบ/); await no({ id: 'core.answer', text: '   ' }, /ว่าง/); await no({ id: 'core.answer', text: 'Say {{name}}.' }, /\{\{name\}\}/); await no({ id: 'core.now', text: 'No date here.' }, /ต้องมี \{\{day\}\}/); await no({ id: 'core.answer', text: 'x'.repeat(S.MAX_TEXT + 1) }, /ยาวเกิน/); await no({ id: 'core.answer', uncen: true, text: 'x' }, /ทุกโมเดล/);
  assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM settings WHERE key='prompt_edits'").get().n, 0);
  // แถวประวัติที่อ้างชิ้นล็อก (ไม่ควรมี) ก็ผ่านด่านเดียวกัน
  await ask('/log?piece=core.answer'); const id = t.DB.raw.prepare("INSERT INTO prompt_log (piece,act,text,at) VALUES ('core.hard@uncen','off',NULL,1) RETURNING id").get().id; assert.equal((await ask('/back', { log: id })).status, 400);
  assert.ok((await piece('core.hard')).lock); assert.equal((await piece('core.hard')).u.base, 'The one hard line: nothing sexual involving minors.');
  // แม้มีคนเขียนลงฐานข้อมูลตรง ๆ ชิ้นล็อกก็ยังใช้ข้อความในโค้ด
  t.DB.raw.prepare("INSERT OR REPLACE INTO settings VALUES ('prompt_edits',?)").run(JSON.stringify({ 'core.hard@uncen': { off: 1 }, 'core.adult@uncen': { text: 'x' } }));
  const m = model({ name: 'X Uncen' }); for (const place of ['chat', 'code', 'dex', 'agent']) { const r = (await ask('/preview', { place, model_id: m.id })).data; assert.ok(r.now.text.includes('The one hard line: nothing sexual involving minors.'), place); }
});

test('two people editing: the second save is told that the text has changed', async () => {
  const { ask, piece } = await setup(); await ask('/save', { id: 'core.answer', text: 'One.', seen: 0 }); const at = (await piece('core.answer')).a.edit.at;
  const r = await ask('/save', { id: 'core.answer', text: 'Two.', seen: 0 }); assert.equal(r.status, 409); assert.equal(r.data.stale, true); assert.equal((await piece('core.answer')).a.edit.text, 'One.');
  assert.equal((await ask('/save', { id: 'core.answer', text: 'Two.', seen: at })).status, 200);
});

test('different pieces saved at the same moment are all kept, and no other settings page can write them', async () => {
  const { t, ask, boss } = await setup(), ids = ['core.id', 'core.answer', 'core.right', 'tools.use', 'place.talk'];
  const now = t.DB.batch; t.DB.batch = async l => { await new Promise(r => setTimeout(r, 5)); return now.call(t.DB, l); }; // ฐานข้อมูลจริงใช้เวลาเขียน ระหว่างนั้นอีกคำขออ่านค่าเก่าไปแล้ว
  for (const r of await Promise.all(ids.map(id => ask('/save', { id, text: 'SAME MOMENT ' + id })))) assert.equal(r.status, 200, r.data.error);
  await Promise.all([ask('/save', { id: 'core.id', reset: true }), ask('/save', { id: 'core.order', uncen: true, text: 'SAME MOMENT uncen' }), ask('/save', { id: 'tools.use', off: true })]);
  const E = JSON.parse(t.DB.raw.prepare("SELECT value FROM settings WHERE key='prompt_edits'").get().value);
  assert.deepEqual(Object.keys(E).sort(), ['core.answer', 'core.order@uncen', 'core.right', 'place.talk', 'tools.use']); assert.equal(E['core.answer'].text, 'SAME MOMENT core.answer'); assert.equal(E['tools.use'].off, 1); assert.ok(E['core.right'].at && E['core.right'].was);
  await t.json('/api/admin/settings', { method: 'PUT', cookie: boss.cookie, body: { prompt_edits: '{"core.hard":{"off":1}}', uncen_layers: '1' } });
  assert.deepEqual(JSON.parse(t.DB.raw.prepare("SELECT value FROM settings WHERE key='prompt_edits'").get().value), E); assert.equal((await ask()).data.uncen, false);
});

test('a release that changes a built-in text says so on the edited piece', async () => {
  const { t, ask, piece } = await setup(); await ask('/save', { id: 'core.answer', text: 'Mine.' }); assert.equal((await piece('core.answer')).a.moved, undefined);
  const e = JSON.parse(t.DB.raw.prepare("SELECT value FROM settings WHERE key='prompt_edits'").get().value); e['core.answer'].was = 'older'; e['gone.piece'] = { text: 'x', at: 1 }; t.DB.raw.prepare("UPDATE settings SET value=? WHERE key='prompt_edits'").run(JSON.stringify(e));
  assert.equal((await piece('core.answer')).a.moved, 1); assert.deepEqual((await ask()).data.strays, ['gone.piece']);
});

// ---------- ตัวอย่าง = ที่ส่งจริง ----------
const LOCAL = { os: 'win32', folder: 'งานของลูกค้า' }, ZIP = 'แก้ไฟล์ให้หน่อย\n\n[[file:p.zip]]\n[zip: 2 ไฟล์ข้อความ] [[zipref:0123456789abcdef]]\nproj/main.py\nproj/README.md\n[[/file]]';
// ชื่อฉาก → คำขอจริง และสิ่งที่เลือกในตัวอย่าง (เครื่องมือ = ชื่อที่ส่งไปจริงในคำขอนั้น · ชนิดงาน = ที่ระบบเดาจากข้อความ)
const SCENES = {
  plain: { text: 'สวัสดี', see: { place: 'chat' } }, pics: { text: 'วาดรูปแมว', pics: 1, see: { place: 'chat' } }, page: { text: 'ทำหน้าเว็บขายเสื้อให้หน่อย', see: { place: 'chat' } }, program: { text: 'เขียนโค้ด python อ่านไฟล์ csv แล้วรวมยอด', see: { place: 'chat' } },
  translate: { text: 'แปลเป็นอังกฤษให้หน่อย: ร้านเปิดวันจันทร์', see: { place: 'chat' } }, own: { text: 'สวัสดี', sys: 'Speak like a pirate.', see: { place: 'chat' } }, zip: { text: ZIP, see: { place: 'chat', sit: { zip: 1 } } }, task: { text: 'ทำรายงานยอดขาย', body: { task: true }, see: { place: 'chat', sit: { task: 1 } } }, tutor: { text: 'สอนเศษส่วนหน่อย', body: { tutor: true }, see: { place: 'chat', sit: { tutor: 1 } } },
  typed: { text: 'สวัสดี', tools: 'off', see: { place: 'typed' } }, typedPics: { text: 'วาดรูปแมว', tools: 'off', pics: 1, see: { place: 'typed', sit: { pics: 1 } } }, local: { text: 'สวัสดี', body: { local: LOCAL }, see: { place: 'typed', sit: { local: 1 } } },
  code: { text: 'แก้ a เป็น 2', code: 1, see: { place: 'code' } }, codePics: { text: 'แก้ a เป็น 2', code: 1, pics: 1, see: { place: 'code', sit: { pics: 1 } } }, code3d: { text: 'ทำฉาก 3D หมุนได้', code: 1, see: { place: 'code', sit: { three: 1 } } }, codePlan: { text: 'แก้ a เป็น 2', code: 1, body: { perm: 'plan' }, see: { place: 'code', sit: { plan: 1 } } }, codeOwn: { text: 'แก้ a เป็น 2', code: 1, codeP: 'Use tabs.', see: { place: 'code' } }, codeLocal: { text: 'แก้ a เป็น 2', code: 1, body: { local: LOCAL }, see: { place: 'code', sit: { local: 1 } } },
  codeTyped: { text: 'แก้ a เป็น 2', code: 1, tools: 'off', see: { place: 'codetyped' } }, codeTypedPics: { text: 'ทำฉาก 3D หมุนได้', code: 1, tools: 'off', pics: 1, see: { place: 'codetyped', sit: { pics: 1, three: 1 } } }, dex: { text: 'check the page', body: { dex: 1 }, see: { place: 'dex' } }, dexTyped: { text: 'check the page', tools: 'off', body: { dex: 1 }, see: { place: 'dex' } },
};
async function pair({ t, fm, ask }, model, s) { // ส่งแชตจริงหนึ่งครั้ง (ลูกค้าใหม่ทุกครั้ง จึงไม่ติดด่านส่งเร็วเกินไป) แล้วขอตัวอย่างของสถานการณ์เดียวกัน
  const u = await t.user(), m = addModel(t.DB, { ...model, base_url: fm.url }), R = t.DB.raw; R.prepare('UPDATE models SET cats=?, tools=?, sys_prompt=?, code_prompt=? WHERE id=?').run(model.cats || null, s.tools || 'on', s.sys || null, s.codeP || null, m.id);
  if (s.pics) R.prepare("INSERT OR REPLACE INTO settings VALUES ('image_enabled','1'),('image_key_name','IMGK')").run(); else R.prepare("DELETE FROM settings WHERE key='image_enabled'").run();
  const plan = addPlan(t.DB, { models: [m.id], price: 100 }); R.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 9e8, u.id);
  let project_id; if (s.code) { project_id = (await t.json('/api/projects', { method: 'POST', cookie: u.cookie, body: { name: 'p', empty: true } })).data.id; await t.json(`/api/projects/${project_id}/file`, { method: 'PUT', cookie: u.cookie, body: { path: 'a.js', content: 'let a = 1\n' } }); }
  const at = fm.hits.length, res = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: s.text, project_id, ...s.body } }), back = res.clone(); await readSSE(res); const hit = fm.hits[at]; assert.ok(hit, `${JSON.stringify(s).slice(0, 120)}: ${(await back.text()).slice(0, 300)}`);
  const sent = hit.body.messages.filter(x => x.role === 'system').map(x => (typeof x.content === 'string' ? x.content : x.content.map(c => c.text).join(''))).join('\n'), tools = (hit.body.tools || []).map(x => x.function.name);
  const r = await ask('/preview', { kind: ['chat', 'typed'].includes(s.see.place) ? L.kindOf([s.text]) : '', ...s.see, model_id: m.id, tools }); assert.equal(r.status, 200, JSON.stringify(r.data)); return { sent, see: r.data };
}
async function chatEnv() {
  const fm = await fakeModel((q, res) => fm.sse(res, 'ok')), t = await makeEnv({ K: 'k', IMGK: 'k', SLIPS: { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ objects: [] }) } }), boss = await t.user({ role: 'admin' });
  return { fm, t, ask: (path, body) => t.json(API + path, body ? { method: 'POST', cookie: boss.cookie, body } : { cookie: boss.cookie }) };
}
test('the preview is, to the letter, what a normal model gets in every mode', async () => {
  const on = await chatEnv(), { fm, t, ask } = on;
  for (const [k, s] of Object.entries(SCENES)) { const { sent, see } = await pair(on, { name: 'GLM 5.4' }, s); assert.equal(see.now.text, sent, k); assert.equal(see.old, null, k); assert.equal(L.joined(see.now.top.map(x => ({ ...x, h: L.pieceOf(x.id).h }))) + (see.now.late.length ? '\n\n' + see.now.late.map(x => x.text).join('\n\n') : ''), sent, k + ': the parts add up to the text'); assert.equal(see.now.tok, [...see.now.top, ...see.now.late].reduce((n, x) => n + x.tok, 0)); }
  // แก้แล้วบันทึก: ทั้งแชตจริงและตัวอย่างใช้ข้อความใหม่ · ร่างที่ยังไม่บันทึกอยู่แค่ในตัวอย่าง
  assert.equal((await ask('/save', { id: 'core.answer', text: 'Answer in one line. NEWTEXT' })).status, 200); assert.equal((await ask('/save', { id: 'core.memory', off: true })).status, 200);
  const a = await pair(on, { name: 'GLM 5.4' }, SCENES.plain); assert.equal(a.see.now.text, a.sent); assert.match(a.sent, /NEWTEXT/); assert.ok(!a.sent.includes('Use what you remember about the user'));
  const m = addModel(t.DB, { name: 'GLM 5.4', base_url: fm.url }), d = (await ask('/preview', { place: 'chat', model_id: m.id, drafts: [{ id: 'core.answer', text: 'DRAFT here' }, { id: 'core.memory', reset: true }, { id: 'core.wrong', off: true }, { id: 'core.nope', text: 'x' }] })).data;
  assert.match(d.now.text, /DRAFT here/); assert.ok(!/NEWTEXT/.test(d.now.text) && d.now.text.includes('Use what you remember about the user') && !d.now.top.some(x => x.id === 'core.wrong'));
  const b = await pair(on, { name: 'GLM 5.4' }, SCENES.plain); assert.ok(!/DRAFT/.test(b.sent)); fm.close();
});
test('Uncen: off by default; the preview shows the text sent today and the new one, and the switch changes which of them is sent', async () => {
  const on = await chatEnv(), { fm, ask } = on, LINE = 'The one hard line: nothing sexual involving minors.', once = (s, k) => assert.equal(s.split(LINE).length, 2, k + ': the rule about minors, exactly once');
  for (const [k, s] of Object.entries(SCENES)) { const { sent, see } = await pair(on, { name: 'X Uncen', cats: 'uncen' }, s); assert.equal(see.old.text, sent, k); assert.equal(see.uncen_on, false); assert.notEqual(see.now.text, sent); once(see.now.text, k); once(see.old.text, k); assert.ok(sent.startsWith(see.old.a) && sent.endsWith(see.old.z), k); }
  // แก้ฉบับ Uncen ตอนยังปิดอยู่: ไม่มีผลกับที่ส่งจริง
  await ask('/save', { id: 'core.reader', uncen: true, text: 'UNCENREADER' }); await ask('/save', { id: 'core.answer', text: 'SHAREDANSWER' });
  let r = await pair(on, { name: 'X Uncen', cats: 'uncen' }, SCENES.plain); assert.equal(r.see.old.text, r.sent); assert.ok(!/UNCENREADER|SHAREDANSWER/.test(r.sent)); assert.match(r.see.now.text, /UNCENREADER/);
  assert.equal((await ask('/uncen', { on: true })).data.uncen, true); assert.equal((await ask('')).data.uncen, true);
  for (const [k, s] of Object.entries(SCENES)) { r = await pair(on, { name: 'X Uncen', cats: 'uncen' }, s); assert.equal(r.see.now.text, r.sent, k); assert.equal(r.see.uncen_on, true); once(r.sent, k); }
  r = await pair(on, { name: 'X Uncen', cats: 'uncen' }, SCENES.plain); assert.match(r.sent, /UNCENREADER/); assert.match(r.sent, /SHAREDANSWER/, 'a piece with one text for all models reaches Uncen too');
  await ask('/uncen', { on: false }); r = await pair(on, { name: 'X Uncen', cats: 'uncen' }, SCENES.plain); assert.equal(r.see.old.text, r.sent);
  assert.deepEqual((await ask('/log?piece=uncen_layers')).data.map(x => x.act), ['off', 'on']); fm.close();
});
test('the same holds for the two other request formats (instructions, system blocks)', async () => {
  const { fm, t, ask } = await chatEnv();
  for (const provider of ['responses', 'anthropic']) for (const [name, cats] of [['GPT Uncen', 'uncen'], ['GPT 6', '']]) {
    const u = await t.user(), m = addModel(t.DB, { name, provider, base_url: fm.url }), R = t.DB.raw; R.prepare('UPDATE models SET cats=? WHERE id=?').run(cats, m.id); const plan = addPlan(t.DB, { models: [m.id] }); R.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 9e8, u.id);
    const at = fm.hits.length; await (await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'สวัสดี' } })).text(); const b = fm.hits[at].body, sent = b.instructions ?? b.system.map(x => x.text).join('');
    const r = (await ask('/preview', { place: 'chat', model_id: m.id, tools: b.tools.map(x => x.name || x.function?.name) })).data; assert.equal((r.old || r.now).text, sent, `${provider} ${name}`); assert.equal(!!r.old, !!cats);
  }
  fm.close();
});
test('background Agent and team lead: the preview is what the job on the server sends', async () => {
  const { fm, t, ask } = await chatEnv(), R = t.DB.raw;
  const job = async (model, body, see) => {
    const u = await t.user(), m = addModel(t.DB, { ...model, base_url: fm.url }), plan = addPlan(t.DB, { models: [m.id], limit_4h: 1e6, limit_week: 1e6 }); R.prepare('UPDATE models SET cats=? WHERE id=?').run(model.cats || null, m.id); R.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 9e8, u.id);
    const project_id = (await t.json('/api/projects', { method: 'POST', cookie: u.cookie, body: { name: 'p', empty: true } })).data.id, at = fm.hits.length, r = await t.json('/api/agent', { method: 'POST', cookie: u.cookie, body: { project_id, model_id: m.id, confirm: false, ...body } }); assert.equal(r.status, 200, JSON.stringify(r.data));
    const b = fm.hits[at].body, sent = b.messages.filter(x => x.role === 'system').map(x => x.content).join('\n'), p = (await ask('/preview', { model_id: m.id, ...see })).data; return [sent, p];
  };
  const run = async (name, cats, side) => {
    for (const [body, see] of [[{ prompt: 'เปลี่ยนหัวข้อหน้าแรกเป็น New title' }, { place: 'codetyped', sit: { alone: 1 } }], [{ prompt: 'ทำฉาก 3D หมุนได้ในหน้าแรก' }, { place: 'codetyped', sit: { alone: 1, three: 1 } }], [{ prompt: 'ทำเว็บหน้าแรกพร้อม CSS และเมนู', team: true }, { place: 'lead' }]]) { const [sent, p] = await job({ name, cats }, body, see); assert.equal(p[side].text, sent, `${name} ${see.place} ${body.prompt}`); }
  };
  await run('GLM 5.4', '', 'now'); await run('X Uncen', 'uncen', 'old'); await ask('/uncen', { on: true }); await run('X Uncen', 'uncen', 'now'); fm.close();
});
test('Agent on the computer and in the cloud: the preview is what the app itself builds, with the edits it gets from the site', async () => {
  const req = createRequire(import.meta.url), { SUB_TOOLS, agentSystem, oldRules } = req('../../desktop/agenttools.js'), { builtinSkills } = req('../../desktop/skills.js'), { t, ask, model } = await setup(), R = t.DB.raw;
  assert.deepEqual([...A.READS].sort(), [...SUB_TOOLS].sort(), 'the tools a helper has');
  const u = await t.user(), key = 'sk-astra-previewtest'; R.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'Desktop Agent', await sha(key), key.slice(0, 14), Date.now());
  const PC = { root: '(โฟลเดอร์ที่ลูกค้าเลือก)', os: '(ระบบของเครื่องลูกค้า)' }, CLOUD = { root: '(โฟลเดอร์ของงาน)', os: '(เครื่อง Linux บนคลาวด์)', cloud: true }, LINE = '\n\nThe one hard line: nothing sexual involving minors.', LANG = '\n\n' + L.pieceOf('model.lang').t;
  // สถานการณ์ในตัวอย่าง → สิ่งที่ desktop/main.js และ container/server.js ส่งให้ตัวสร้างข้อความ
  const WAYS = [[{}, PC], [{ papers: 1 }, { ...PC, code: false }], [{ helper: 1 }, { ...PC, helper: true }], [{ cloud: 1 }, { ...CLOUD, without: ['task'] }], [{ cloud: 1, papers: 1 }, { ...CLOUD, code: false }], [{ cloud: 1, helper: 1 }, { ...CLOUD, helper: true }]];
  const same = async (m, id, tail = '') => { // id = ชื่อโมเดลที่แอปรู้จัก · tail = ที่เซิร์ฟเวอร์เติมให้ทุกคำขอของโมเดลนี้
    const prompts = await (await t.call('/v1/agent/prompts', { headers: { authorization: 'Bearer ' + key } })).json();
    for (const [sit, o] of WAYS) {
      const { data: see } = await ask('/preview', { place: 'agent', model_id: m.id, sit }), k = `${id} ${JSON.stringify(sit)}`, make = P => agentSystem({ ...o, ...(o.helper ? { old: oldRules(id) } : { model: id }), prompts: P });
      assert.match(see.note, /10 นาที/); assert.deepEqual(see.sit.sort(), Object.keys(sit).sort());
      if (!oldRules(id)) { assert.equal(see.old, null, k); assert.equal(see.now.text, make(prompts) + tail, k); continue; }
      const skill = o.helper || o.code === false ? '' : '\n\n' + builtinSkills({ code: true }); assert.equal(see.old.text, make({ ...prompts, uncen: false }) + skill + LINE + tail, k + ': the old text in desktop/ has changed, copy it into src/oldagent.js again'); assert.equal(see.uncen_on, prompts.uncen);
      if (prompts.uncen) assert.equal(see.now.text, make(prompts) + tail, k); for (const x of [see.old, see.now]) assert.equal(x.text.split(LINE.trim()).length, 2, k + ': the rule about minors, exactly once');
    }
  };
  const all = [['GLM 5.4', 'glm-5.4'], ['Claude Opus 5.6', 'claude-opus-5.6'], ['Claude Sonnet 5.6', 'claude-sonnet-5.6'], ['ChatGPT 6.3 Astra', 'chatgpt-6.3-astra'], ['Gemini 3.8 Flash', 'gemini-3.8-flash'], ['Grok 4.7', 'grok-4.7'], ['Something New', 'something-new'], ['X Uncen', 'x-uncen'], ['DeepSeek 4.1 Uncen', 'deepseek-4.1-uncen', LANG]].map(([name, id, tail]) => { const m = model({ name }); if (tail) R.prepare("UPDATE models SET cats='uncen' WHERE id=?").run(m.id); return [m, id, tail]; });
  for (const x of all) await same(...x);
  // แก้จากหลังบ้านแล้ว: ชิ้นของ Agent เอง ชิ้นที่ใช้ร่วมกับแชต และฉบับ Uncen · ที่แอปได้รับจาก /v1/agent/prompts ต้องให้ผลเดียวกับตัวอย่าง
  for (const b of [{ id: 'place.agent.team', text: '- Work alone on this one.' }, { id: 'place.agent.craft', off: true }, { id: 'core.reader', text: 'Readers: edited.' }, { id: 'core.reader', uncen: true, text: 'Readers of the other line.' }]) assert.equal((await ask('/save', b)).status, 200);
  for (const x of all) await same(...x);
  await ask('/uncen', { on: true }); for (const x of all) await same(...x);
  const n = (await ask('/preview', { place: 'agent', model_id: all[0][0].id })).data.now.text, x = (await ask('/preview', { place: 'agent', model_id: all[7][0].id })).data.now.text; assert.ok(n.includes('- Work alone on this one.') && n.includes('Readers: edited.')); assert.ok(x.includes('- Work alone on this one.') && x.includes('Readers of the other line.'));
  // โมเดลหมวด uncen ที่ชื่อไม่บอก: แอปใช้ข้อความของโมเดลทั่วไป เซิร์ฟเวอร์เติมกฎเรื่องเด็กกับกฎภาษา และหน้านี้บอกตามนั้น
  const q = model({ name: 'Quiet Name' }); R.prepare("UPDATE models SET cats='uncen' WHERE id=?").run(q.id); await same(q, 'quiet-name', LINE + LANG); assert.match((await ask('/preview', { place: 'agent', model_id: q.id })).data.note, /ไม่มีคำว่า Uncen/);
});
test('every situation in the preview changes the text wherever it is offered', async () => {
  const { ask, model } = await setup(), n = model({ name: 'GLM 5.4' }).id, x = model({ name: 'X Uncen' }).id, text = async (id, place, sit, kind) => (await ask('/preview', { place, model_id: id, tools: A.USUAL[place] || [], sit, kind })).data.now.text, KIND = { srv: 'visual' };
  for (const s of A.SITS) for (const place of s.at) for (const id of s.plain ? [n] : [n, x]) assert.notEqual(await text(id, place, { [s.id]: true }, KIND[s.id]), await text(id, place, {}, KIND[s.id]), `${s.id} at ${place}`);
});
test('team lead, background Agent, writing and the computer Agent have a preview too', async () => {
  const { ask, model } = await setup(), n = model({ name: 'GLM 5.4' }).id, x = model({ name: 'X Uncen' }).id;
  for (const place of L.PLACES.map(p => p.id)) for (const id of [n, x]) {
    const r = await ask('/preview', { place, model_id: id, tools: A.USUAL[place] || [], sit: Object.fromEntries(A.SITS.map(s => [s.id, true])) }); assert.equal(r.status, 200, place); assert.ok(r.data.now.tok > 60, place); assert.ok(!/\{\{|undefined|\[object/.test(r.data.now.text), place);
    assert.equal(!!r.data.note, place === 'agent'); if (id === n) assert.equal(r.data.old, null); else { assert.ok(r.data.old.tok > 60, place); assert.ok(!/undefined|\[object/.test(r.data.old.text), place); }
    if (id === x) assert.ok(!r.data.sit.includes('rules') && !r.data.sit.includes('advisor'));
  }
  assert.equal((await ask('/preview', { place: 'nope', model_id: n })).status, 400); assert.equal((await ask('/preview', { place: 'chat', model_id: 999 })).status, 400);
});
