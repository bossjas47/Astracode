// เงินสด / Runway (หลังบ้าน): ถ้าไม่มีเงินเข้าเพิ่มเลย 30 วันข้างหน้าต้องเตรียมค่า AI เท่าไร
// 1) ลูกค้าแพลนที่ยังไม่หมด: จำลองรายวันต่อคน ใช้ต้นทุน/วันจาก 7 วันล่าสุด แต่ไม่เกินลิมิตที่เหลือของรอบ (ลิมิตเต็ม = หยุดใช้)
//    รอบใหม่เริ่มทุก 30 วันจนแพลนหมด · กรณีแย่สุด = ทุกคนใช้ลิมิตที่เหลือจนเต็มทุกรอบ
// 2) Wallet ค้าง: ยอดคงเหลือ × (ต้นทุน ÷ เงินที่ตัด) ของการใช้ Wallet 30 วัน (แย่สุด: ใช้อัตราที่แย่กว่าระหว่าง 7 และ 30 วัน)
// 3) การใช้ที่ไม่หักลิมิตและไม่ได้ตัด Wallet (แพ็ก/เครดิตโมเดล/ระบบ): ต้นทุนต่อวัน 7 วัน (แย่สุด: 3 วันถ้าสูงกว่า) × 30
// ไม่นับแอดมิน/ทีมงาน/บัญชีที่ติ๊ก "ไม่นับในรายงาน" และบัญชีที่โดนแบน
import { DAY, PERIOD, limitBoost } from './core.js';

const NRU = "COALESCE(u.no_report,0)=0 AND u.role='user' AND COALESCE(u.banned,0)=0";
const HORIZON = 30;

// จำลองต่อคน · คืน [ต้นทุนรายวัน 30 วัน] สำหรับกรณีน่าจะเป็น และยอดรวมกรณีแย่สุด
export function simulate(x, now, boost) {
  const daysLeft = Math.max(0, (x.plan_expires - now) / DAY), unitCost = x.units7 > 0 ? x.cost7 / x.units7 : x.count_req ? x.price / x.limit_week : 1; // ยังไม่มีข้อมูล: แพลนเหมา request แย่สุด = ต้นทุนเท่าราคาขายต่อครั้ง
  const limOf = t => x.limit_week * (boost && !x.once && t < boost.until ? boost.xweek : 1); // ลิมิตของรอบ (หน่วย) ช่วงโปรได้เพิ่ม
  const ws = x.week_start && now < x.week_start + PERIOD && x.week_start >= (x.r0 || 0) ? x.week_start : null;
  const left = ws ? Math.max(0, limOf(now) - x.uw) : limOf(now); // หน่วยลิมิตที่เหลือในรอบนี้ (ยังไม่เริ่มรอบ = เต็ม)
  const end = Math.min(x.plan_expires, now + HORIZON * DAY), firstNext = ws ? ws + PERIOD : now + PERIOD;
  // แย่สุด: ใช้ลิมิตที่เหลือของรอบนี้จนหมด + ลิมิตเต็มของทุกรอบใหม่ที่เริ่มก่อนแพลนหมด (ภายในช่วงที่ดู)
  let worst = x.plan_expires > now ? left * unitCost : 0;
  for (let c = firstNext; c < end; c += PERIOD) worst += limOf(c) * unitCost;
  // น่าจะเป็น: ใช้วันละเท่าที่ใช้จริงช่วง 7 วัน จนลิมิตของรอบหมดแล้วหยุด รอบใหม่เริ่มใช้ต่อ
  const usedDays = Math.min(7, x.first7 ? Math.max(1, (now - x.first7) / DAY) : 7), rate = x.cost7 / usedDays; // บาท/วัน
  const daily = new Array(HORIZON).fill(0); let cyc = firstNext, rem = left;
  for (let i = 0; i < HORIZON && i < daysLeft; i++) {
    const t = now + i * DAY;
    if (t >= cyc) { rem = limOf(t); cyc += PERIOD; }
    const spend = Math.min(rate * Math.min(1, daysLeft - i), rem * unitCost);
    daily[i] = spend; rem -= unitCost > 0 ? spend / unitCost : 0;
  }
  return { daily, worst, rate, daysLeft };
}

export async function runway(env, now = Date.now()) {
  const DB = env.DB, d7 = now - 7 * DAY, d3 = now - 3 * DAY, d30 = now - 30 * DAY;
  const [subsQ, walletQ, nonLimQ, boost] = await Promise.all([
    DB.prepare(`SELECT u.id, pl.id plan_id, pl.name plan, pl.price, pl.limit_week, pl.once, pl.count_req, u.plan_expires, u.week_start, COALESCE(u.usage_reset_at,0) r0,
      COALESCE((SELECT SUM(g.units) FROM usage g WHERE g.user_id=u.id AND g.created_at>=u.week_start),0) uw,
      COALESCE((SELECT SUM(g.cost) FROM usage g WHERE g.user_id=u.id AND g.units>0 AND g.created_at>=?2),0) cost7,
      COALESCE((SELECT SUM(g.units) FROM usage g WHERE g.user_id=u.id AND g.units>0 AND g.created_at>=?2),0) units7,
      (SELECT MIN(created_at) FROM usage g WHERE g.user_id=u.id AND g.units>0 AND g.created_at>=?2) first7
      FROM users u JOIN plans pl ON pl.id=u.plan_id WHERE ${NRU} AND pl.price>0 AND u.plan_expires>?1`).bind(now, d7).all(),
    DB.prepare(`SELECT
      COALESCE((SELECT SUM(balance) FROM users u WHERE ${NRU} AND balance>0),0) bal,
      COALESCE((SELECT COUNT(*) FROM users u WHERE ${NRU} AND balance>0),0) n,
      COALESCE((SELECT SUM(g.cost) FROM usage g JOIN users u ON u.id=g.user_id WHERE ${NRU} AND g.charge>0 AND g.created_at>=?1),0) cost30,
      COALESCE((SELECT SUM(g.charge) FROM usage g JOIN users u ON u.id=g.user_id WHERE ${NRU} AND g.charge>0 AND g.created_at>=?1),0) charge30,
      COALESCE((SELECT SUM(g.cost) FROM usage g JOIN users u ON u.id=g.user_id WHERE ${NRU} AND g.charge>0 AND g.created_at>=?2),0) cost7,
      COALESCE((SELECT SUM(g.charge) FROM usage g JOIN users u ON u.id=g.user_id WHERE ${NRU} AND g.charge>0 AND g.created_at>=?2),0) charge7`).bind(d30, d7).first(),
    DB.prepare(`SELECT
      COALESCE(SUM(CASE WHEN g.created_at>=?1 THEN g.cost END),0) c7, COALESCE(SUM(CASE WHEN g.created_at>=?2 THEN g.cost END),0) c3
      FROM usage g JOIN users u ON u.id=g.user_id WHERE ${NRU} AND g.created_at>=?1 AND g.units<=1e-9 AND COALESCE(g.charge,0)<=0`).bind(d7, d3).first(),
    limitBoost(env),
  ]);
  const subs = subsQ.results, curve = new Array(HORIZON).fill(0), buckets = [[0, 7], [7, 14], [14, 21], [21, 31]].map(([a, b]) => ({ from: a, to: b, n: 0, cost_day: 0 }));
  const plans = new Map(); let worstPlans = 0;
  for (const x of subs) {
    const s = simulate(x, now, boost);
    s.daily.forEach((v, i) => { curve[i] += v; }); worstPlans += s.worst;
    const b = buckets.find(k => s.daysLeft >= k.from && s.daysLeft < k.to) || buckets[buckets.length - 1];
    b.n++; b.cost_day += s.daily[0];
    // ลิมิตของรอบปัจจุบัน (เทียบลิมิตปกติของแพลน) และความเร็ว = % ที่ใช้ ÷ % ของรอบที่ผ่านไป
    const ws = x.week_start && now < x.week_start + PERIOD && x.week_start >= x.r0 ? x.week_start : null;
    const lim = x.limit_week * (boost && !x.once ? boost.xweek : 1), pct = ws && x.limit_week > 0 ? (x.uw / x.limit_week) * 100 : 0;
    const el = ws ? (now - ws) / PERIOD : 0, pace = el > 0.05 ? pct / (el * 100) : null;
    const p = plans.get(x.plan_id) || { plan: x.plan, price: x.price, n: 0, pct: 0, hi: 0, full: 0, paceSum: 0, paceN: 0, cost_day: 0 };
    p.n++; p.pct += pct; if (pct >= 80) p.hi++; if (ws && x.uw >= lim - 1e-6) p.full++; if (pace != null) { p.paceSum += pace; p.paceN++; } p.cost_day += s.daily[0];
    plans.set(x.plan_id, p);
  }
  const sum = a => a.reduce((s, v) => s + v, 0), likelyPlans = sum(curve);
  const r30 = walletQ.charge30 > 0 ? walletQ.cost30 / walletQ.charge30 : 0, r7 = walletQ.charge7 > 0 ? walletQ.cost7 / walletQ.charge7 : r30;
  const wallet = { balance: walletQ.bal, users: walletQ.n, ratio: r30, likely: walletQ.bal * r30, worst: walletQ.bal * Math.max(r30, r7, r30 ? 0 : 1) };
  const nlDay7 = nonLimQ.c7 / 7, nlDay3 = nonLimQ.c3 / 3;
  const nonLimit = { day: nlDay7, day3: nlDay3, likely: nlDay7 * HORIZON, worst: Math.max(nlDay7, nlDay3) * HORIZON };
  const r = v => Math.round(v * 100) / 100, conv = await conversion(env, now).catch(() => null);
  return {
    conv, horizon: HORIZON, boost: boost ? { until: boost.until, xweek: boost.xweek } : null,
    total: { likely: r(likelyPlans + wallet.likely + nonLimit.likely), worst: r(worstPlans + wallet.worst + nonLimit.worst) },
    parts: { plans: { likely: r(likelyPlans), worst: r(worstPlans), n: subs.length }, wallet: { ...wallet, likely: r(wallet.likely), worst: r(wallet.worst), ratio: r(r30) }, non_limit: { likely: r(nonLimit.likely), worst: r(nonLimit.worst), day: r(nlDay7), day3: r(nlDay3) } },
    curve: curve.map(r), // ต้นทุนแพลนต่อวัน (วัน 0 = วันนี้)
    weeks: [0, 7, 14, 21].map(a => r(sum(curve.slice(a, a + 7 + (a === 21 ? 2 : 0))))), // ต้นทุนแพลนรายสัปดาห์ (สัปดาห์สุดท้ายรวม 9 วัน)
    buckets: buckets.map(b => ({ ...b, cost_day: r(b.cost_day) })),
    plans: [...plans.values()].sort((a, b) => b.price - a.price).map(p => ({ plan: p.plan, price: p.price, n: p.n, avg_pct: r(p.pct / p.n), hi: p.hi, full: p.full, pace: p.paceN ? r(p.paceSum / p.paceN) : null, cost_day: r(p.cost_day) })),
  };
}

// Free → ลูกค้า: กี่ % ของคนสมัครใหม่ที่เติม Wallet หรือซื้อแพลน/แพ็กด้วยเงินจริง ภายใน 1 วันและ 7 วันหลังสมัคร
// นับเฉพาะคนที่สมัครมานานพอ (1 วัน = สมัครก่อน 24 ชม.ที่แล้ว · 7 วัน = สมัครก่อน 7 วันที่แล้ว) · ไม่นับแอดมิน/ทีมงาน/บัญชีที่ไม่นับในรายงาน
export async function conversion(env, now = Date.now(), weeks = 8) {
  const from = now - weeks * 7 * DAY;
  const rows = (await env.DB.prepare(`SELECT u.id, u.created_at c, (SELECT MIN(COALESCE(p.approved_at,p.created_at)) FROM payments p WHERE p.user_id=u.id AND p.status='approved' AND p.amount>0
      AND p.kind IN ('topup','plan','pack') AND COALESCE(p.slip_key,'') NOT IN ('wallet','coupon')) paid
    FROM users u WHERE u.created_at>=? AND ${NRU}`).bind(from).all()).results;
  const rate = (list, d) => { const el = list.filter(r => r.c <= now - d * DAY), n = el.filter(r => r.paid != null && r.paid - r.c <= d * DAY).length; return { n, of: el.length, pct: el.length ? Math.round(n / el.length * 1000) / 10 : null }; };
  const wk = Array.from({ length: weeks }, (_, i) => { const a = now - (i + 1) * 7 * DAY, b = now - i * 7 * DAY, list = rows.filter(r => r.c >= a && r.c < b); return { from: a, to: b, signups: list.length, d1: rate(list, 1), d7: rate(list, 7) }; });
  const last30 = rows.filter(r => r.c >= now - 30 * DAY);
  return { signups30: last30.length, d1: rate(last30, 1), d7: rate(last30, 7), weeks: wk };
}
