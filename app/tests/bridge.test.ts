import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heard, install, outside } from '../src/core/bridge.ts';
import { BASE } from '../src/core/api.ts';
import { enters, inside, leaves, ours } from '../src/core/links.ts';
import { isShare } from '../src/core/shared.ts';
import { asMarkdown } from '../src/core/export.ts';
import { hideMarks, paintable, parseImage } from '../src/core/marks.ts';
import type { Message } from '../src/core/chat.ts';

const say = (o: object) => JSON.stringify({ key: 'k1', ...o });
test('หน้าเว็บบอกแอปได้สองเรื่อง และต้องมีรหัสของรอบนั้น', () => {
  assert.deepEqual(heard(say({ do: 'end' }), 'k1'), { do: 'end' });
  assert.deepEqual(heard(say({ do: 'file', name: 'a.md', mime: 'text/markdown;charset=utf-8', data: 'aGk=' }), 'k1'), { do: 'file', name: 'a.md', mime: 'text/markdown', data: 'aGk=' });
  for (const bad of ['', 'null', '[]', '"x"', JSON.stringify({ do: 'end' }), JSON.stringify({ key: 'k2', do: 'end' }), say({ do: 'open', url: 'https://x' }), say({ do: 'file', name: 'a', data: '<script>' }), say({ do: 'file', name: 'a' })]) assert.equal(heard(bad, 'k1'), null, bad);
  assert.equal(heard(JSON.stringify({ key: '', do: 'end' }), ''), null);
});
test('ชื่อไฟล์จากหน้าเว็บออกจากโฟลเดอร์ไม่ได้ และหลอกนามสกุลไม่ได้', () => {
  const name = (n: unknown) => (heard(say({ do: 'file', name: n, mime: 'x', data: '' }), 'k1') as { name: string }).name;
  assert.equal(name('../../databases/x.db'), '_.._databases_x.db'); assert.equal(name('..'), 'kyber-file'); assert.equal(name('รายงาน/ก.ค.docx'), 'รายงาน_ก.ค.docx'); assert.equal(name('a\u202efdp.exe'), 'a_fdp.exe'); assert.equal(name(null), 'kyber-file'); assert.ok(name('ก'.repeat(500)).length <= 100);
});
test('สคริปต์ที่ใส่ในหน้าเว็บอ่านได้ และรหัสไม่หลุดออกจากข้อความ', () => { new Function(install('a"b</script>')); assert.ok(install('a"b').includes('"a\\"b"')); });
test('เปิดจากแอปแล้วแผ่นแนะนำของเว็บไม่ขึ้นมาบัง: ชื่อค่าที่ตั้งตรงกับที่เว็บอ่าน', () => {
  const kept: Record<string, string> = {}, web = (f: string) => readFileSync(new URL('../../astracode/public/' + f, import.meta.url), 'utf8');
  new Function('localStorage', 'window', install('k', { theme: 'dark', lang: 'th' }))({ setItem: (k: string, v: string) => { kept[k] = v; } }, { __kyberApp: 1 });
  assert.deepEqual(kept, { theme: 'dark', lang: 'th', onb: '1', kyberWhatsNew: 'v1' }); assert.match(web('app.js'), /getItem\('kyberWhatsNew'\)[\s\S]{0,400}seen === 'v1'/); assert.match(web('chat.js'), /getItem\('onb'\)/);
});
test('เชื่อมบัญชีบริการอื่นเปิดในเบราว์เซอร์ของเครื่อง', () => {
  for (const u of ['/api/connectors/go?slug=notion', '/api/google/connect?popup=1', '/api/oauth/google', '/api/oauth/line?x=1']) assert.ok(outside('https://kyber.hypatir.dev' + u), u);
  for (const u of ['/api/connectors', '/api/connectors/callback?code=x', '/chat?open=connectors', '/x?u=https://a/api/oauth/google']) assert.ok(!outside('https://kyber.hypatir.dev' + u), u);
});
test('คำสั่งสร้างรูปจาก AI: ขนาดที่รู้จักเท่านั้น คำเดียวไม่นับ', () => {
  assert.deepEqual(parseImage('ได้เลย\n```image port\nแมวส้ม ใส่แว่น\n```'), { text: 'ได้เลย', prompt: 'แมวส้ม ใส่แว่น', size: 'port' });
  assert.deepEqual(parseImage('```image constructor\na big red house\n```'), { text: '', prompt: 'a big red house' });
  assert.ok(paintable('a big red house')); assert.ok(!paintable('test')); assert.ok(!paintable('testtesttesttest'));
});
test('ส่งออก Markdown: ไม่มีเครื่องหมายภายใน ไม่มีเนื้อไฟล์แนบ', () => {
  const m = (o: Partial<Message>) => ({ key: 'x', id: 1, thinking: '', work: [], sources: [], model: '', vote: 0, starred: false, at: 0, content: '', role: 'user', ...o }) as Message;
  const out = asMarkdown('เรื่องหนึ่ง', [m({ content: 'ดูไฟล์นี้\n\n[[file:a.txt]]\nความลับ\n[[/file]]' }), m({ role: 'assistant', model: 'Nova 5', content: 'ก่อน\u2063\u2063หลัง\n\n```ask\nเอาแบบไหน\n- หนึ่ง\n- สอง\n```' })]);
  assert.equal(out, '# เรื่องหนึ่ง\n\n## You\n\nดูไฟล์นี้\n\n[a.txt]\n\n## AI (Nova 5)\n\nก่อน\n\nหลัง\n\nเอาแบบไหน\n- หนึ่ง\n- สอง\n');
});
test('หน้าเว็บในแอปเดินไปแชตหรือหน้าล็อกอินเอง: กลับมาที่แอป', () => {
  assert.deepEqual(leaves('/code', BASE + '/chat?id=12'), { to: 'chat', id: 12 }); assert.deepEqual(leaves('/plans', BASE + '/chat'), { to: 'chat', id: null }); assert.deepEqual(leaves('/account', BASE + '/login?x=1'), { to: 'login' }); assert.deepEqual(leaves('/chat?open=arts', BASE + '/chat?id=7'), { to: 'chat', id: 7 });
  for (const [from, url] of [['/chat?id=3', '/chat?id=3'], ['/chat?open=arts', '/chat'], ['/chat?open=art:4', '/chat?id=9'], ['/plans', '/chat?open=spaces'], ['/code', '/code/12'], ['/dex', '/dex?id=4'], ['/sites?e=12', '/code?p=3'], ['/sites?e=12', '/chat?open=art:5'], ['/plans', '/chatter']]) assert.equal(leaves(from!, BASE + url), null, url);
  assert.deepEqual(leaves('/start', BASE + '/chat?text=' + encodeURIComponent('สรุป + ไฟล์\nนี้')), { to: 'chat', id: null, text: 'สรุป + ไฟล์\nนี้' }); assert.deepEqual(leaves('/start', BASE + '/chat?text=%20'), { to: 'chat', id: null }); assert.deepEqual(leaves('/start', BASE + '/chat?id=4&text=x'), { to: 'chat', id: 4 });
  assert.equal(leaves('/code', 'https://evil.example/chat?id=1'), null); assert.equal(leaves('/code', BASE + '.evil.example/chat'), null);
});
test('การ์ดชนิดที่แอปรุ่นนี้ยังไม่รู้จักไม่ขึ้นเป็นตัวหนังสือดิบ · ข้อความปกติที่คล้ายกันไม่หาย', () => {
  assert.equal(hideMarks('ก่อน [[design:12|หน้าแรก]] หลัง').replace(/\s+/g, ' '), 'ก่อน หลัง');
  for (const t of ['[[note:abc]]', 'if [[ $a == 1 ]]; then', '[[wiki link]]', '[[12:30|x]]']) assert.equal(hideMarks(t), t);
});
test('ลิงก์จากข้างนอกเปิดได้แค่ตั๋วล็อกอินทาง https กับของที่แชร์ · สั่งเปิดหน้าอื่นของแอปไม่ได้', () => {
  assert.ok(enters(BASE + '/app/return?t=x&s=y')); assert.ok(isShare('dev.hypatir.kyber://expo-sharing'));
  for (const p of ['dev.hypatir.kyber://web?path=/s/cool-game/&title=Kyber', 'dev.hypatir.kyber://app/return?t=x&s=y', 'dev.hypatir.kyber://app/./return?t=x', 'dev.hypatir.kyber://me', 'dev.hypatir.kyber:///?id=1', '/web?path=/x', BASE + '.evil.example/app/return?t=x', BASE + '/app/return/../web?x', 'dev.hypatir.kyber://lab?auto=1']) assert.ok(!enters(p), p);
  assert.ok(enters('dev.hypatir.kyber://lab?auto=1', true)); assert.ok(!enters('dev.hypatir.kyber://laboratory', true));
});
test('หน้าที่ลูกค้าคนอื่นเขียนไม่เปิดใต้ชื่อ Kyber แม้อยู่บนโดเมนเรา', () => {
  for (const p of ['/s/shop/', '/s', '/S/shop', '//s/shop', '/%73/shop/', '/x/../s/shop/', '/h/abc', '/%E0%A4%A']) assert.ok(!inside(BASE + p), p);
  for (const p of ['', '/', '/sites', '/chat?open=art:4', '/share?t=x', '/status', '/handoff?next=%2Fcode', '/help']) assert.ok(inside(BASE + p), p);
  assert.ok(ours(BASE)); assert.ok(ours(BASE + '/chat')); for (const u of [BASE + '.evil.example', BASE + '.evil.example/', 'null', '']) assert.ok(!ours(u), u); // Android ส่งต้นทางมาไม่มีทับท้าย
});
