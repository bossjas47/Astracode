import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filesOf, foreign, isShare, textOf } from '../src/core/shared.ts';

test('ของที่แชร์มา: ข้อความกับลิงก์รวมกันไม่ซ้ำ ไฟล์แยกออกไป', () => {
  const list = [{ value: ' ดูอันนี้ ', shareType: 'text' }, { value: 'https://loom-house.example/a', shareType: 'url' }, { value: 'https://loom-house.example/a', shareType: 'text' }, { value: 'content://media/1', shareType: 'image' }];
  assert.equal(textOf(list), 'ดูอันนี้\n\nhttps://loom-house.example/a');
  assert.deepEqual(filesOf(list).map(f => f.value), ['content://media/1']);
});
test('รับแชร์: แอปอื่นชี้มาที่ไฟล์ส่วนตัวของเราไม่ได้', () => {
  const ok = (value: string) => foreign({ value, shareType: 'file' }, 'dev.hypatir.kyber');
  assert.ok(ok('content://com.android.providers.media.documents/document/image%3A12'));
  for (const v of ['file:///data/data/dev.hypatir.kyber/databases/kyber.db', '/data/data/dev.hypatir.kyber/x', 'content://dev.hypatir.kyber.SharingFileProvider/x', 'content://0@dev.hypatir.kyber.provider/x', 'CONTENT://DEV.hypatir.kyber.provider/x', '']) assert.ok(!ok(v), v);
});
test('ลิงก์รับแชร์เป็นที่อยู่เดียวเท่านั้น หน้ารับตั๋วล็อกอินไม่ผ่านทางนี้', () => {
  assert.ok(isShare('dev.hypatir.kyber://expo-sharing'));
  for (const v of ['dev.hypatir.kyber://app/return?t=x&s=y', 'https://kyber.hypatir.dev/expo-sharing', 'dev.hypatir.kyber://expo-sharing/app/return?t=x']) assert.ok(!isShare(v), v);
});
