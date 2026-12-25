import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Kept } from '../src/core/kept.ts';

test('ของแนบที่ค้างอยู่ไม่ข้ามบัญชี: ออกจากระบบระหว่างส่ง แล้วอีกคนล็อกอินในเครื่องเดียวกัน', () => {
  let who: number | null = 1; const kept = new Kept<string[]>(() => who);
  assert.equal(kept.put('draft:new', ['รูปของ A']), true); assert.deepEqual(kept.get('draft:new'), ['รูปของ A']);
  const sender = who; who = null; kept.clear(); // เซิร์ฟเวอร์ตอบ 401: ออกจากระบบ แล้วคำขอส่งข้อความเพิ่งคืนของกลับมา
  assert.equal(kept.put('draft:new', ['รูปของ A'], sender), false); assert.equal(kept.get('draft:new'), undefined);
  who = 2; assert.equal(kept.put('draft:new', ['รูปของ A'], sender), false, 'B เข้าแล้ว คำขอของ A เพิ่งกลับมา'); assert.equal(kept.get('draft:new'), undefined);
  kept.put('draft:new', ['รูปของ B']); who = 1; assert.equal(kept.get('draft:new'), undefined, 'แยกตามบัญชีแม้ไม่ได้ล้าง');
  who = 2; kept.put('draft:new', undefined); assert.equal(kept.get('draft:new'), undefined);
});
test('ช่องพิมพ์ใช้ที่เก็บที่แยกบัญชี และเลิกทำต่อเมื่อบัญชีเปลี่ยนระหว่างส่ง', () => {
  const s = readFileSync(new URL('../src/ui/chat/Composer.tsx', import.meta.url), 'utf8'), send = s.slice(s.indexOf('const send = async'), s.indexOf('return (', s.indexOf('const send = async')));
  assert.match(send, /who = owner\(\), back = await conv\.send\([^\n]*\n\s*if \(who !== owner\(\)\) return;/); assert.doesNotMatch(s, /new Map<string, Attachment/);
});
