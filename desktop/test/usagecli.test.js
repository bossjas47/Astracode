// /usage ใน CLI: แสดงหลอดลิมิต แพ็ก เครดิต โมเดล และสถานะ จากข้อมูลชุดเดียวกับเว็บ
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { formatUsage, bar } = require('../usagecli');

test('bar: 0/50/100% and partial blocks stay 20 wide', () => {
  assert.equal(bar(0), '░'.repeat(20)); assert.equal(bar(100), '█'.repeat(20)); assert.equal([...bar(50)].length, 20); assert.equal([...bar(33)].length, 20);
});

test('formatUsage: plan, pack runway, wallet, top models + others, status', () => {
  const now = Date.now();
  const d = { range: '7', overview: { sessions: 11, messages: 1149, tokens: 227.7e6, cache_pct: 92.5, active_days: 7, favorite: { name: 'Gemini 4 Neon' } },
    models: { list: [{ name: 'Gemini 4 Neon', pct: 93.7, tin: 210e6, tout: 3e6, cache_pct: 95 }, { name: 'Gemini 4 Hydrogen', pct: 6.2, tin: 13.9e6, tout: 351e3, cache_pct: 61 }, { name: 'DeepSeek 4.1 Flash', pct: 0.05, tin: 2e5, tout: 1e4, cache_pct: 0 }, { name: 'X', pct: 0.05, tin: 1, tout: 1, cache_pct: 0 }] },
    quotas: { plan: { name: 'Pro', use4h: true, pct4h: 18, reset4h: now + 2.5 * 36e5, pctMonth: 50, resetMonth: now + 17 * 864e5 },
      packs: [{ pack: 'Uncen M', tokens: 12e6, tokens_total: 150e6, amount: 199, left: 16, expires_at: now + 5 * 864e5, created_at: now - 3 * 864e5 }],
      wallet: { balance: 150, spent7: 38.2 }, status: [{ name: 'Claude', state: 'ok' }, { name: 'Uncen', state: 'partial' }] } };
  const s = formatUsage(d);
  assert.match(s, /การใช้งาน · 7 วัน/); assert.match(s, /แพลน Pro/); assert.match(s, /เหลือ 82%/); assert.match(s, /เหลือ 50%/);
  assert.match(s, /แพ็ก Uncen M.*12\.0M\/150\.0M.*พออีก ~1 วัน/); assert.match(s, /เครดิต +฿150\.00 · ใช้ไป 7 วัน ฿38\.20/);
  assert.match(s, /Gemini 4 Neon/); assert.match(s, /อื่นๆ \(1\)/); assert.match(s, /Claude ✓/); assert.match(s, /Uncen ! บางตัว/);
  assert.ok(!s.includes('สัปดาห์'), 'a plan without the weekly round does not show one');
  const wk = o => formatUsage({ ...d, quotas: { ...d.quotas, plan: { ...d.quotas.plan, use7d: true, pct7d: 100, reset7d: now + 3.2 * 864e5, ...o } } }).split('\n').filter(l => /เหลือ/.test(l));
  assert.deepEqual(wk().map(l => l.match(/4 ชม\.|สัปดาห์|เดือน/)[0]), ['4 ชม.', 'สัปดาห์', 'เดือน']); assert.match(wk()[1], /เหลือ 0% · อีก 3 วัน/);
  assert.match(wk({ use4h: false })[0], /แพลน Pro +สัปดาห์/, 'the first line carries the plan name');
  assert.match(formatUsage({ ...d, quotas: { ...d.quotas, plan: null, packs: [] } }), /ยังไม่มีแพลนที่เสียเงิน/);
});
