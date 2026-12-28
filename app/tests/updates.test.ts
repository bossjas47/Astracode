// อัปเดตของ Kyber ในแอป: ข้อมูลชุดเดียวกับเว็บ ขึ้นครั้งเดียวต่อบัญชี และกระดิ่งพูดภาษาที่เลือก
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { customer, DAY } from './customer.ts';
import type { Notice, Update } from '../src/core/notices.ts';

test('อัปเดตใหม่มาถึงแอปครบสองภาษา ปิดแล้วไม่ขึ้นอีก และยังอยู่ในกระดิ่ง · ลูกค้าใหม่ไม่เจอของเก่า', async () => {
  const c = await customer(), { UPDATES } = await import('../../astracode/src/updates.js') as { UPDATES: Update[] }, now = UPDATES[0]!;
  c.db.prepare('UPDATE users SET created_at=? WHERE id=?').run(now.at + 1, c.u.id); assert.deepEqual((await c.me()).updates, []);
  c.db.prepare('UPDATE users SET created_at=? WHERE id=?').run(now.at - DAY, c.u.id); const got = (await c.me()).updates!;
  assert.deepEqual(got[0], now); for (const s of [now.t, ...now.d]) { assert.ok(s.en && s.th); assert.doesNotMatch(s.en, /[\u0E01-\u0E3E\u0E40-\u0E7F]/); }
  assert.equal((await c.api('/api/me', { upd: now.v }, 'PUT')).status, 200); assert.deepEqual((await c.me()).updates, []);
  const bell = (await c.api<Notice[]>('/api/notifications')).data.find(n => n.kind === 'update')!; assert.match(bell.en!, new RegExp('Kyber ' + now.v.replace('.', '\\.'))); assert.equal(bell.href, '/blog?c=1');
});
test('แผ่นอัปเดตไม่ขึ้นทับแผ่นอื่นหรือตอนกำลังพิมพ์', () => {
  const s = readFileSync(new URL('../src/ui/chat/Banner.tsx', import.meta.url), 'utf8'); assert.match(s, /free = \(\) => !covered\(\) && !typing\(\) && !Keyboard\.isVisible\(\)/); assert.match(s, /if \(free\(\)\) openUpdates\(\)/);
});
