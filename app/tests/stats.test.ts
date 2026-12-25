import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stats } from '../src/core/stats.ts';

const HOUR = 3600e3;
function phone() { let kept: string | null = null, on = true, now = 1e12; const shelf = { get: () => kept, set: (v: string) => { kept = v; } }, sent: object[] = []; return { sent, app: () => new Stats(shelf, () => on, () => now), later: (h: number) => { now += h * HOUR; }, turn: (v: boolean) => { on = v; }, send: async (n: object) => { sent.push(n); }, kept: () => JSON.parse(kept ?? '{}') as { n: object } }; }

test('นับการเปิด การล้ม และส่งวันละครั้ง', async () => {
  const p = phone(); let a = p.app(); a.start(); a.add('send'); a.front(false); a.front(true); a.front(false); p.later(1); a.front(true); await a.flush(p.send); assert.deepEqual(p.sent, [{ open: 2, send: 1 }]); // สลับแอปแป๊บเดียวไม่นับเปิดใหม่ กลับมาหลังหนึ่งชั่วโมงนับ
  a = p.app(); a.start(); await a.flush(p.send); assert.equal(p.sent.length, 1, 'วันละครั้ง'); a.front(false); a = p.app(); p.later(21); a.start(); await a.flush(p.send); assert.deepEqual(p.sent[1], { crash: 1, open: 2 }, 'รอบก่อนหายไปทั้งที่อยู่หน้าจอ = ล้ม · ปิดจากเบื้องหลังไม่นับ');
});
test('ส่งไม่ได้ก็ไม่หายและไม่ส่งรัว · ปิดสวิตช์แล้วล้างและไม่นับต่อ', async () => {
  const p = phone(), a = p.app(); a.start(); await a.flush(async () => { throw new Error('offline'); }); assert.deepEqual(p.kept().n, { open: 1 }); await a.flush(p.send); assert.equal(p.sent.length, 0); p.later(21); await a.flush(p.send); assert.deepEqual(p.sent, [{ open: 1 }]);
  a.add('send'); p.turn(false); a.off(); a.add('send'); p.later(48); await a.flush(p.send); assert.deepEqual(p.kept().n, {}); assert.equal(p.sent.length, 1);
});
