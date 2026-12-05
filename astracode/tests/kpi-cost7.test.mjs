// สรุปรายวันแจ้งต้นทุน 7 วันเทียบรายได้ และเตือนเมื่อเกินเกณฑ์
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';

const DAY = 864e5, BKK = 7 * 3600e3;
async function run({ revenue, cost, pct }) {
  const t = await makeEnv(); await t.json('/api/version');
  const u = await t.user(), now = Date.now(), y = (Math.floor((now + BKK) / DAY) - 1) * DAY - BKK + 3600e3; // เมื่อวาน (เวลาไทย)
  if (pct) t.DB.raw.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run('cost_alert_pct', String(pct));
  if (revenue) t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,created_at,approved_at) VALUES (?,0,?,'slip/x','approved','topup',?,?)").run(u.id, revenue, y - 2 * DAY, y - 2 * DAY);
  t.DB.raw.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at) VALUES (?,1,0,0,0,0,?,?)').run(u.id, cost, y - 3 * DAY);
  const { kpiYesterday } = await import('../src/jobs.js');
  return kpiYesterday(t.env, now);
}

test('7-day line shows cost as a share of revenue, no alert under 60%', async () => {
  const k = await run({ revenue: 1000, cost: 400 });
  assert.equal(k.pct7, 40); assert.ok(!k.alert); assert.match(k.text, /7 วัน: รายได้ ฿1000 · ต้นทุน ฿400 \(40% ของรายได้\)/);
});

test('over the threshold puts a warning on the first line; threshold is configurable', async () => {
  const k = await run({ revenue: 1000, cost: 700 });
  assert.ok(k.alert); assert.match(k.text.split('\n')[0], /⚠️ ต้นทุน 7 วันเกิน 60%/);
  assert.ok(!(await run({ revenue: 1000, cost: 700, pct: 80 })).alert);
});

test('cost with no revenue at all is an alert', async () => {
  const k = await run({ revenue: 0, cost: 50 });
  assert.equal(k.pct7, null); assert.ok(k.alert);
});
