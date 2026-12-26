// ตัวเลขบนปุ่ม Ultra fast (และช่องปฏิเสธน้อยลง): เปิดแล้วหักลิมิตกี่เท่าของช่องปกติ
// ลิมิตหักตามต้นทุนจริงของแต่ละคำขอ ไม่ได้หักตาม multiplier (นั่นคือป้ายเทียบราคาคร่าว ๆ) โมเดลที่คิดเหมาต่อคำขอจึงต่างจากป้ายมาก
// จึงเอางานจริง 7 วันของช่องปกติมาคิดด้วยราคาของทั้งสองช่อง แล้วเก็บเฉพาะจำนวนเท่าใน settings.lane_x = {"<id>":{"fast":5.3}}
import { DAY, flat, limMult } from './core.js';
import { getSetting } from './billing.js';

const MIX = { n: 1, i: 7700, c: 66000, o: 1650 }, ENOUGH = 20; // ขนาดคำขอเขียนโค้ดทั่วไป ใช้เมื่อโมเดลนั้นยังมีงานจริงไม่พอ

export function laneTimes(m, lane, s) {
  const use = s?.n >= ENOUGH ? s : MIX, reqs = use === s && flat(m) ? Math.max(use.n, use.cost / (m.cost_x > 0 ? m.cost_x : 1) / m.req_cost) : use.n; // คำตอบที่เรียกเครื่องมือหลายรอบ = หลายคำขอที่ต้นทาง
  const units = x => (flat(x) ? x.req_cost * reqs : (use.i * x.cost_in + use.c * (x.cost_cache ?? x.cost_in) + use.o * x.cost_out) / 1e6) * limMult(x), a = units(m), b = units(lane);
  return a > 0 && b > 0 ? Math.round(b / a * 10) / 10 : null;
}

export async function laneCron(env, now = Date.now()) {
  const ms = (await env.DB.prepare('SELECT id,bill,req_cost,cost_in,cost_out,cost_cache,cost_x,use_mult,promo_mult,promo_pct,promo_start,promo_end,fast_id,lax_id FROM models WHERE active=1').all()).results, by = new Map(ms.map(m => [m.id, m])), main = ms.filter(m => by.has(m.fast_id) || by.has(m.lax_id)), out = {};
  if (main.length) {
    const sum = new Map((await env.DB.prepare(`SELECT model_id id, COUNT(*) n, SUM(tokens_in) i, SUM(COALESCE(tokens_cache,0)) c, SUM(tokens_out) o, SUM(cost) cost FROM usage WHERE created_at>? AND cost>0 AND model_id IN (${main.map(() => '?').join(',')}) GROUP BY model_id`).bind(now - 7 * DAY, ...main.map(m => m.id)).all()).results.map(r => [r.id, r]));
    for (const m of main) for (const k of ['fast', 'lax']) { const l = by.get(m[k + '_id']), x = l && laneTimes(m, l, sum.get(m.id)); if (x) (out[m.id] ||= {})[k] = x; }
  }
  await env.DB.prepare("INSERT INTO settings (key,value) VALUES ('lane_x',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(out)).run(); return out;
}

export async function withTimes(env, list) { // ใส่จำนวนเท่าให้โมเดลที่มีช่องพิเศษ ก่อนส่งให้หน้าเว็บ
  if (!list.some(m => m.fast_id || m.lax_id)) return list; let X = {}; try { X = JSON.parse(await getSetting(env, 'lane_x') || '{}') || {}; } catch { /* ยังไม่มีค่า: ปุ่มไม่บอกตัวเลข */ }
  return list.map(m => { const r = { ...m }; for (const k of ['fast', 'lax']) if (m[k + '_id'] && X[m.id]?.[k] > 0) r[k + '_x'] = X[m.id][k]; return r; });
}
