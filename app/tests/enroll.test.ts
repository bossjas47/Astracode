import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Enroll } from '../src/core/enroll.ts';
import { busiest } from '../tools/device.mjs';

const tick = (ms = 1) => new Promise(r => setTimeout(r, ms));
test('ลงทะเบียนแจ้งเตือน: ระบบบอก "ได้โทเคน" ทุกครั้งที่ถาม ก็ส่งครั้งเดียว · เปลี่ยนภาษาหรือชนิดที่ปิดจึงส่งใหม่', async () => {
  let posts = 0, heard = (_: string) => {}; const e = new Enroll(), tell = (token: string, mute = '') => e.send(token + mute, async () => { posts++; await tick(); });
  const ask = async () => { heard('tok'); return 'tok'; }; // เหมือน expo-notifications: ถามแล้วส่งเหตุการณ์ด้วยเสมอ
  heard = t => { void tell(t); };
  await tell(await ask()); await tick(20); assert.equal(posts, 1); for (let i = 0; i < 5; i++) await tell(await ask()); await tick(20); assert.equal(posts, 1, 'กลับเข้าแอปห้าครั้ง ไม่ส่งซ้ำ');
  await tell('tok', 'chat_done'); assert.equal(posts, 2); await tell('tok2'); assert.equal(posts, 3); e.reset(); await tell('tok2'); assert.equal(posts, 4, 'ล็อกอินใหม่ลงทะเบียนใหม่');
});
test('ลงทะเบียนไม่สำเร็จ: ลองใหม่ได้ ไม่จำว่าสำเร็จ', async () => {
  const e = new Enroll(); let n = 0; await assert.rejects(e.send('a', async () => { n++; throw new Error('offline'); })); await e.send('a', async () => { n++; }); assert.equal(n, 2);
});
test('ตัวรับโทเคนใหม่ไม่ถามโทเคนซ้ำ (วนไม่จบ)', () => {
  const s = readFileSync(new URL('../src/ui/notify.ts', import.meta.url), 'utf8'), line = s.split('\n').find(l => l.includes('addPushTokenListener('))!, cb = line.slice(line.indexOf('addPushTokenListener('), line.indexOf('c = session.subscribe')), fn = s.slice(s.indexOf('function tell('), s.indexOf('}\n', s.indexOf('function tell(')));
  assert.doesNotMatch(cb, /register\(|getDevicePushTokenAsync/); assert.doesNotMatch(fn, /register\(|getDevicePushTokenAsync\(/); assert.equal(s.match(/getDevicePushTokenAsync\(\)/g)?.length, 1);
});
test('ตัวตรวจของ emulator เห็นคำขอที่ยิงรัว', () => {
  const row = (at: number, path: string, from = 'app') => ({ at, path, from, method: 'POST' });
  assert.deepEqual(busiest([...Array.from({ length: 40 }, (_, i) => row(i * 100, '/api/push/fcm')), row(5, '/api/me')]), { n: 40, path: 'POST /api/push/fcm' });
  assert.equal(busiest(Array.from({ length: 40 }, (_, i) => row(i * 5000, '/api/app/chats/' + i))).n, 3, 'ห่างกันพอ'); assert.equal(busiest(Array.from({ length: 40 }, () => row(1, '/x', 'webview'))).n, 0);
});
