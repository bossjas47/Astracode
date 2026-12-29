// Kyber Canvas: AI แก้เฉพาะส่วนที่เลือก (หักลิมิต) · แบ่งย่อหน้า · diff ระดับคำ · แทนที่เฉพาะจุดที่เลือก
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeEnv, addModel, addPlan, fakeModel } from './helpers.mjs';
import { cleanRewrite } from '../src/canvas.js';

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/canvas.js'), 'utf8');
const C = new Function(src.slice(src.indexOf('function cvBlocks'), src.indexOf('const CV_ACTS')) + '\nreturn { cvBlocks, cvDiff, cvTarget };')();

test('canvas: blocks split at blank lines but never inside a code fence', () => {
  assert.deepEqual(C.cvBlocks('# T\n\np1\nstill p1\n\n\n```js\na\n\nb\n```\n\n- x\n- y\n'), ['# T', 'p1\nstill p1', '```js\na\n\nb\n```', '- x\n- y']);
});
test('canvas: word diff rebuilds both sides, Thai included', () => {
  for (const [a, b] of [['ยอดขายเติบโตขึ้นอย่างมาก', 'ยอดขายโตขึ้นมาก'], ['the quick brown fox', 'the slow brown fox jumps'], ['', 'new'], ['same', 'same']]) {
    const d = C.cvDiff(a, b);
    assert.equal(d.filter(x => x[0] <= 0).map(x => x[1]).join(''), a); assert.equal(d.filter(x => x[0] >= 0).map(x => x[1]).join(''), b);
  }
  assert.deepEqual(C.cvDiff('the quick fox', 'the slow fox'), [[0, 'the '], [-1, 'quick'], [1, 'slow'], [0, ' fox']]);
});
test('canvas: a selection found once in one block is replaced in place; otherwise whole blocks are', () => {
  const B = ['# T', 'ยอดขาย **รวม** ดีมาก และกำไรดี', 'ท้าย'];
  const one = C.cvTarget(B, 1, 1, ' และกำไรดี '); assert.equal(one.one, true); assert.equal(one.text, 'และกำไรดี');
  assert.equal(one.apply('แต่กำไรลด'), '# T\n\nยอดขาย **รวม** ดีมาก แต่กำไรลด\n\nท้าย'); assert.match(one.before, /ดีมาก $/);
  const rendered = C.cvTarget(B, 1, 1, 'ยอดขาย รวม ดีมาก'); assert.equal(rendered.one, false); assert.equal(rendered.text, B[1]); // ตัวหนาทำให้ข้อความบนจอไม่ตรงต้นฉบับ
  const many = C.cvTarget(B, 0, 1, 'T ยอด'); assert.equal(many.text, '# T\n\n' + B[1]); assert.equal(many.apply('ใหม่'), 'ใหม่\n\nท้าย'); assert.equal(many.after, 'ท้าย');
  assert.equal(C.cvTarget(['a a'], 0, 0, 'a').one, false); // เจอสองจุด: ไม่เดา
});
test('canvas: strips a code fence or quotes the model wrapped around its answer', () => {
  assert.equal(cleanRewrite('```markdown\nสวัสดี\n```', 'หวัดดี'), 'สวัสดี'); assert.equal(cleanRewrite('"สวัสดี"', 'หวัดดี'), 'สวัสดี');
  assert.equal(cleanRewrite('```js\na\n```', '```js\nb\n```'), '```js\na\n```');
});
test('canvas: rewrite sends only the passage as the thing to change, charges the plan, saves a note on the version', async () => {
  const fm = await fakeModel((q, res) => fm.sse(res, 'สั้นแล้ว'));
  try {
    const t = await makeEnv({ K: 'k' }); const m = addModel(t.DB, { name: 'M', base_url: fm.url }); const plan = addPlan(t.DB, { price: 100, models: [m.id], limit_4h: 1000, limit_week: 1000 });
    const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e6, u.id);
    const P = body => t.json('/api/canvas/rewrite', { method: 'POST', cookie: u.cookie, body });
    const r = await P({ text: 'ข้อความยาวมาก', action: 'shorter', before: 'ก่อน', after: 'หลัง', title: 'รายงาน.docx' });
    assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.text, 'สั้นแล้ว');
    const sent = fm.hits[0].body.messages; assert.match(sent[0].content, /shorter/); assert.match(sent.at(-1).content, /<passage>\nข้อความยาวมาก\n<\/passage>/);
    assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM usage WHERE src='canvas'").get().n, 1);
    assert.equal((await P({ text: 'x', action: 'nope' })).status, 400); assert.equal((await P({ text: '  ', action: 'fix' })).status, 400);
    assert.equal((await P({ text: 'x'.repeat(12001), action: 'fix' })).status, 413);
    assert.equal((await P({ text: 'x', action: 'custom', custom: 'ทำให้สุภาพ' })).status, 200); assert.match(fm.hits.at(-1).body.messages[0].content, /ทำให้สุภาพ/);
    const f = (await t.json('/api/files', { method: 'POST', cookie: u.cookie, body: { name: 'a.docx', kind: 'doc', data: { md: 'เก่า' } } })).data;
    await t.json('/api/files/' + f.id, { method: 'PUT', cookie: u.cookie, body: { data: { md: 'ใหม่' }, note: 'AI: สั้นลง' } });
    assert.equal((await t.json('/api/files/' + f.id, { cookie: u.cookie })).data.versions[0].note, 'AI: สั้นลง');
    assert.equal((await t.json('/api/canvas/rewrite', { method: 'POST', body: { text: 'x', action: 'fix' } })).status, 401);
  } finally { fm.close(); }
});

test('canvas: a model whose provider fails hands the rewrite to its fallback model', async () => {
  const bad = await fakeModel((q, res) => { res.writeHead(403, { 'content-type': 'application/json' }); res.end('{"code":"INSUFFICIENT_BALANCE"}'); }), good = await fakeModel((q, res) => good.sse(res, 'จากตัวสำรอง'));
  try {
    const t = await makeEnv({ K: 'k', K2: 'k2' }); const b = addModel(t.DB, { name: 'Backup', base_url: good.url, key_name: 'K2' }), m = addModel(t.DB, { name: 'Main', base_url: bad.url, fallback_id: b.id });
    const plan = addPlan(t.DB, { price: 100, models: [m.id, b.id], limit_4h: 1000, limit_week: 1000 });
    const u = await t.user(); t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e6, u.id);
    const r = await t.json('/api/canvas/rewrite', { method: 'POST', cookie: u.cookie, body: { text: 'ข้อความ', action: 'fix', model_id: m.id } });
    assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.text, 'จากตัวสำรอง'); assert.equal(r.data.model, 'Backup');
    assert.equal(t.DB.raw.prepare("SELECT model_id FROM usage WHERE src='canvas'").get().model_id, b.id);
  } finally { bad.close(); good.close(); }
});

test('command bar: every typed word must match; title-prefix hits rank first', () => {
  const k = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/cmdk.js'), 'utf8');
  const { cmdkRank } = new Function(k.slice(k.indexOf('const cmdkNorm'), k.indexOf('let cmdkData')) + '\nreturn { cmdkRank };')();
  const items = [{ t: 'Top up', s: 'เติมเครดิต', k: 'เติมเงิน wallet' }, { t: 'แชตร้านกาแฟ' }, { t: 'กาแฟดริป', s: 'สูตร' }, { t: 'Plans', k: 'แพลน ราคา' }];
  assert.deepEqual(cmdkRank(items, 'เติมเงิน').map(x => x.t), ['Top up']);
  assert.deepEqual(cmdkRank(items, 'กาแฟ').map(x => x.t), ['กาแฟดริป', 'แชตร้านกาแฟ']);
  assert.deepEqual(cmdkRank(items, 'กาแฟ สูตร').map(x => x.t), ['กาแฟดริป']);
  assert.equal(cmdkRank(items, '  ').length, 4); assert.equal(cmdkRank(items, 'ไม่มี').length, 0);
});

test('quick ask (desktop): selected text is quoted under the question; no question = explain it', () => {
  const q = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/quick.js'), 'utf8');
  const quickPrompt = new Function(q.slice(q.indexOf('const quickPrompt'), q.indexOf("if (typeof document")) + '\nreturn quickPrompt;')();
  assert.equal(quickPrompt(' แปลอันนี้ ', ' hello '), 'แปลอันนี้\n\n"""\nhello\n"""'); assert.equal(quickPrompt('ถามเฉย ๆ', ''), 'ถามเฉย ๆ');
  assert.match(quickPrompt('', 'hello'), /^อธิบายข้อความนี้/); assert.equal(quickPrompt(' ', ''), '');
  // ยาวเกิน 20,000 ตัวอักษร: ส่วนที่ยาวไปเป็นไฟล์แนบ คำถามสั้นยังเป็นข้อความ
  const parts = new Function(q.slice(q.indexOf('const quickPrompt'), q.indexOf("if (typeof document")) + '\nreturn quickParts;')(), big = 'ก'.repeat(21000);
  assert.deepEqual(parts('แปล', 'hello'), { text: quickPrompt('แปล', 'hello'), files: [] }); assert.deepEqual(parts('แปล', big), { text: 'แปล', files: [{ name: 'ข้อความที่เลือก.txt', text: big }] });
  assert.match(parts('', big).text, /^อธิบาย/); const own = parts(big, ''); assert.equal(own.files[0].name, 'ข้อความที่วาง.txt'); assert.ok(own.text.length < 60); assert.equal(parts(big, big).files.length, 2);
});
