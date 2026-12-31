// อ่านทุกอย่างที่คำขอ /v1 ต้องรู้ก่อนยิงโมเดลในรอบเดียว (API 2.0 เฟส 2) · ฐานข้อมูลอยู่ไกลจาก Worker ไป-กลับหนึ่งรอบราว 0.1 วินาที เดิมรอ 3-4 รอบต่อกัน
// อ่านสดทุกคำขอ ไม่จำข้ามคำขอ (ลิมิต ยอดเงิน และโมเดลที่ล่มเปลี่ยนได้ทุกวินาที) · กติกายังอยู่ที่เดิม (core.js, credits.js, supply.js, ai.js) ไฟล์นี้แค่ยืมคำสั่งมาส่งพร้อมกัน
// คืน null = api.js อ่านทีละเรื่องแบบเดิม: ไม่ใช่คำขอเรียกโมเดล · อ่านไม่สำเร็จ · ปิดสวิตช์ settings.api2_fast = '0'
import { BOOST_KEYS, FREE_PLAN_SQL, primePlans, sha, teamPlanSql, teamWinSql, winSql } from './core.js';
import { ccSql, mcSql } from './credits.js';
import { PRICE_KEYS } from './billing.js';
import { downSet, downStmt } from './ai.js';
import { supplySet, supplyStmts } from './supply.js';

export const RPM = 60, RPM_MS = 60e3; // คำขอต่อนาทีต่อ key
export const apiKey = req => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || req.headers.get('x-api-key') || '';
export const v1Path = p => { // …/v1/v1/… (Base URL ลงท้าย /v1 แล้วโปรแกรมเติมอีก) และ / ท้าย: ใช้ได้เหมือนกัน
  while (p.startsWith('/v1/v1/')) p = p.slice(3);
  return p.length > 4 ? p.replace(/\/+$/, '') : p;
};
export const KEY_SQL = 'SELECT k.id kid, k.memory kmem, k.boost kboost, k.flex kflex, k.full_log kfull, k.budget, k.models kmodels, k.use_plan, k.spent, k.spent_month, k.ip_allow, k.name kname, u.* FROM api_keys k JOIN users u ON u.id=k.user_id WHERE k.key_hash=?1 AND k.revoked=0 AND (k.expires_at IS NULL OR k.expires_at>?2)';
const CALL = /^\/v1\/(chat\/completions|messages|responses|embeddings|images\/(generations|edits))$/;
const WHO = '(SELECT user_id FROM api_keys WHERE key_hash=?1 AND revoked=0)'; // เจ้าของ key: ทุกคำสั่งหาเองได้ จึงไม่ต้องรออ่าน key ก่อน
const off = new WeakMap(); // สวิตช์ปิดอยู่: จำ 30 วินาที ไม่ต้องอ่านทิ้งทุกคำขอ

export async function preload(req, env, path) { // ไม่ throw
  const key = req.method === 'POST' && CALL.test(v1Path(path)) ? apiKey(req) : '';
  if (!/^sk-/.test(key) || off.get(env.DB) > Date.now()) return null;
  try {
    const h = await sha(key), now = Date.now(), q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
    const keys = [...BOOST_KEYS, ...PRICE_KEYS, 'multi_plan', 'block_words', 'api2_fast', 'api2_guard', 'key_funds', 'key_wallets', 'providers'];
    const [rate, who, settings, models, planModels, personal, team, free, win, teamWin, credits, cc, big, down, ...supply] = (await env.DB.batch([
      // นับคำขอต่อนาที (แบบเดียวกับ limitedInfo) และเป็นด่านแรก: ไม่มี key นี้ = n ว่าง คำสั่งล้มและทั้งชุดหยุดตรงนี้ คนยิง key มั่วรัวๆ จึงไม่ทำให้ฐานข้อมูลอ่านที่เหลือ
      // key ที่จำกัด IP ไม่นับที่นี่: คนนอกที่มี key ยิงจนครบแล้วเจ้าของใช้ไม่ได้ · api.js นับหลังตรวจ IP
      q(`INSERT INTO rate (key,n,reset) SELECT 'api:'||k.id, CASE WHEN k.id>0 THEN 1 END, ?2+${RPM_MS}
          FROM (SELECT 1) LEFT JOIN api_keys k ON k.key_hash=?1 AND k.revoked=0 AND (k.expires_at IS NULL OR k.expires_at>?2) WHERE k.id IS NULL OR COALESCE(k.ip_allow,'')=''
        ON CONFLICT(key) DO UPDATE SET n=CASE WHEN reset<?2 THEN 1 ELSE n+1 END, reset=CASE WHEN reset<?2 THEN excluded.reset ELSE reset END RETURNING n, reset`, h, now),
      q(KEY_SQL, h, now),
      q(`SELECT key, value FROM settings WHERE key IN (${keys.map(() => '?')})`, ...keys),
      env.DB.prepare('SELECT * FROM models WHERE active=1 ORDER BY sort'),
      q(`SELECT plan_id, model_id FROM plan_models WHERE plan_id IN (SELECT plan_id FROM users WHERE id=${WHO} UNION SELECT t.plan_id FROM team_members tm JOIN teams t ON t.id=tm.team_id WHERE tm.user_id=${WHO} UNION SELECT id FROM (${FREE_PLAN_SQL}))`, h),
      q(`SELECT p.* FROM users u JOIN plans p ON p.id=u.plan_id WHERE u.id=${WHO} AND u.plan_expires>?2`, h, now),
      q(teamPlanSql(WHO), h, now),
      env.DB.prepare(FREE_PLAN_SQL),
      q(winSql(WHO), h, now),
      q(teamWinSql(WHO), h, now),
      q(mcSql(WHO), h, now),
      q(ccSql(WHO), h, now),
      q(`SELECT key, n FROM rate WHERE key>'bigfail:'||${WHO}||':' AND key<'bigfail:'||${WHO}||';' AND reset>?2`, h, now), // prompt ใหญ่ที่เพิ่งล้มของคนนี้ (api.js: bigFp)
      downStmt(env, now),
      ...supplyStmts(env, now).slice(1),
    ])).map(r => r.results);
    const set = Object.fromEntries(keys.map(k => [k, settings.find(r => r.key === k)?.value || '']));
    supplySet(env, [settings, ...supply], now);
    if (set.api2_fast === '0') { off.set(env.DB, Date.now() + 30e3); return null; }
    primePlans(env, set); downSet(env, down, now);
    const sets = new Map(); for (const r of planModels) sets.set(r.plan_id, (sets.get(r.plan_id) || new Set()).add(r.model_id));
    return { at: Date.now(), key: who[0] || null, rate: rate[0] && { over: rate[0].n > RPM, ...rate[0] }, set, models, planModels: sets, personal: personal[0], team: team[0], free: free[0], win: win[0], teamWin, credits, cc: Math.max(0, cc[0]?.rem || 0), big: new Map(big.map(r => [r.key, r.n])) };
  } catch (e) { if (/NOT NULL constraint failed: rate\.n\b/i.test(e.message)) return { key: null }; console.log('preload', e.message); return null; }
}
