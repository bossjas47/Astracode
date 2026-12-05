// อีเมลเตือนต่ออายุเสนอรายปีพร้อมยอดประหยัดจริง
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('monthly Plus gets the yearly line with real savings and a link that opens the yearly tab', async () => {
  const { yearLine } = await import('../src/jobs.js');
  const l = yearLine({}, { once: 0, price: 349, price_year: 3490, plan_period: 'month', plan_id: 3 });
  assert.match(l, /รายปี ฿3,490 ประหยัด ฿698/); assert.match(l, /plans\?plan=3&period=year/);
});

test('no yearly line for once plans, yearly subscribers, or plans without a cheaper yearly price', async () => {
  const { yearLine } = await import('../src/jobs.js');
  assert.equal(yearLine({}, { once: 1, price: 69, price_year: 0 }), '');
  assert.equal(yearLine({}, { once: 0, price: 349, price_year: 3490, plan_period: 'year' }), '');
  assert.equal(yearLine({}, { once: 0, price: 349, price_year: 4188, plan_period: 'month' }), '');
});
