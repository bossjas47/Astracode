// กำไร/ขาดทุนต่อโมเดล (หลังบ้าน → กำไร): ต้นทุนจริง เทียบเงินที่ได้จากแต่ละโมเดล
// รายได้ต่อโมเดล = เงินที่หักจากเครดิตตรง ๆ + ส่วนแบ่งค่าแพลน (ค่าแพลนที่ใช้ไปในช่วงนี้ แบ่งตามหน่วยลิมิตที่โมเดลนั้นกิน)
//                 + ส่วนแบ่งค่าแพ็ก Token (ยอดขายแพ็กในช่วงนี้ แบ่งตามต้นทุนที่หักจากเครดิตแพ็กของโมเดลในแพ็ก) + ส่วนแบ่งแพ็ก Agent
// ไม่นับแอดมิน/ทีมงาน/บัญชีที่ติ๊ก "ไม่นับในรายงาน" · ข้อเสนอราคา/ตัวคูณเป็นแค่รายการให้แอดมินอนุมัติ ระบบไม่แก้ราคาเอง
import { toolTotals } from './toolcost.js';
import { realProfit, rangeFrom } from './admin.js';

const NR = "user_id NOT IN (SELECT id FROM users WHERE COALESCE(no_report,0)=1 OR role<>'user')";
export const TARGET = 1.3; // รายได้ที่ควรได้ต่อต้นทุน 1 บาท (กำไรขั้นต้น ~23%)

export async function modelPnl(env, days = 30, now = Date.now()) {
  const DB = env.DB, from = rangeFrom(days, now);
  const packModels = new Set((await DB.prepare('SELECT models FROM token_packs').all().catch(() => ({ results: [] }))).results.flatMap(r => String(r.models).split(',').map(Number).filter(Boolean)));
  const [rows, sales, rp, tools] = await Promise.all([
    DB.prepare(`SELECT g.model_id id, m.name, m.multiplier mult, m.price_in, m.cost_in, m.price_out, m.cost_out, m.bill, COUNT(*) n,
      COALESCE(SUM(g.cost),0) cost, COALESCE(SUM(CASE WHEN g.units>0 THEN g.cost END),0) cost_plan, COALESCE(SUM(CASE WHEN g.units>0 THEN g.units END),0) units,
      COALESCE(SUM(g.charge),0) charge, COALESCE(SUM(CASE WHEN COALESCE(g.charge,0)>0 OR g.flag='bill-out' THEN g.cost END),0) cost_wallet,
      COALESCE(SUM(CASE WHEN g.pack IS NOT NULL THEN g.cost END),0) cost_apack,
      COALESCE(SUM(CASE WHEN g.units<=1e-9 AND COALESCE(g.charge,0)<=0 AND g.pack IS NULL AND COALESCE(g.flag,'') NOT LIKE '%refund%' AND COALESCE(g.src,'') NOT IN ('system','image','render') THEN g.cost END),0) cost_free,
      COALESCE(SUM(CASE WHEN COALESCE(g.flag,'') LIKE '%refund%' THEN g.cost END),0) cost_refund, COALESCE(SUM(CASE WHEN g.src='system' THEN g.cost END),0) cost_system
      FROM usage g LEFT JOIN models m ON m.id=g.model_id WHERE g.created_at>=? AND g.${NR} AND g.model_id>0 GROUP BY g.model_id`).bind(from).all(),
    DB.prepare(`SELECT COALESCE(SUM(CASE WHEN kind='tokenpack' THEN -amount END),0) tpack, COALESCE(SUM(CASE WHEN kind='agentpack' THEN -amount END),0) apack FROM wallet_tx WHERE created_at>=? AND ${NR}`).bind(from).first(),
    realProfit(DB, from, now, 0, 0),
    toolTotals(env, from),
  ]);
  const R = rows.results, sum = f => R.reduce((a, r) => a + f(r), 0);
  const units = sum(r => r.units), credCost = sum(r => (packModels.has(r.id) ? r.cost_free : 0)), apCost = sum(r => r.cost_apack);
  const planRev = rp.plan_used, r2 = v => Math.round(v * 100) / 100;
  const out = R.map(r => {
    const plan = units > 0 ? planRev * r.units / units : 0, tpack = credCost > 0 && packModels.has(r.id) ? sales.tpack * r.cost_free / credCost : 0, apack = apCost > 0 ? sales.apack * r.cost_apack / apCost : 0;
    const rev = r.charge + plan + tpack + apack, ratio = r.cost > 0 ? rev / r.cost : null;
    return { id: r.id, name: r.name, mult: r.mult, bill: r.bill, n: r.n, cost: r2(r.cost), rev: r2(rev), profit: r2(rev - r.cost), ratio: ratio == null ? null : r2(ratio),
      parts: { wallet: r2(r.charge), plan: r2(plan), tpack: r2(tpack), apack: r2(apack) },
      costs: { plan: r2(r.cost_plan), wallet: r2(r.cost_wallet), pack: r2((packModels.has(r.id) ? r.cost_free : 0) + r.cost_apack), free: r2(packModels.has(r.id) ? 0 : r.cost_free), refund: r2(r.cost_refund), system: r2(r.cost_system) },
      price: { in: r.price_in, out: r.price_out, cost_in: r.cost_in, cost_out: r.cost_out } };
  }).sort((a, b) => a.profit - b.profit);
  return { days, from, plan_rev: r2(planRev), tpack_rev: r2(sales.tpack), apack_rev: r2(sales.apack), models: out, tools, proposals: proposals(out) };
}

// ข้อเสนอต่อโมเดลที่ขาดทุนหรือกำไรบาง (ต้นทุนในช่วงนี้ตั้งแต่ ฿20): ดูว่าเงินหายจากช่องไหนมากสุดแล้วเสนอปรับตรงนั้น
export function proposals(models, target = TARGET) {
  const out = [];
  for (const m of models) {
    if (!(m.cost >= 20) || m.ratio == null || m.ratio >= 1.15) continue;
    const c = m.costs, big = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
    const r1 = v => Math.round(v * 10) / 10;
    if (big === 'plan' && m.mult > 0) {
      const planRatio = c.plan > 0 ? m.parts.plan / c.plan : 0, next = planRatio > 0 ? r1(m.mult * target / planRatio) : null;
      if (next && next > m.mult) out.push({ id: m.id, name: m.name, kind: 'multiplier', now: m.mult, next, why: `ลูกค้าแพลนใช้ ต้นทุน ฿${c.plan} ได้ค่าแพลน ฿${m.parts.plan} (${Math.round(planRatio * 100)}%) · ตัวคูณ ×${m.mult} → ×${next} ให้ได้ ~${Math.round(target * 100)}% ของต้นทุน` });
    } else if (big === 'wallet' && m.price.in > 0) {
      const wRatio = c.wallet > 0 ? m.parts.wallet / c.wallet : 0, k = wRatio > 0 ? target / wRatio : null;
      if (k && k > 1) out.push({ id: m.id, name: m.name, kind: 'price', now: { in: m.price.in, out: m.price.out }, next: { in: r1(m.price.in * k), out: r1(m.price.out * k) }, why: `ใช้จากเครดิตลูกค้า ต้นทุน ฿${c.wallet} เก็บได้ ฿${m.parts.wallet} · ราคาขายต่อ 1M token ขึ้น ×${k.toFixed(2)}` });
    } else if (big === 'pack') {
      out.push({ id: m.id, name: m.name, kind: 'pack', why: `ใช้จากแพ็ก ต้นทุน ฿${c.pack} ได้ส่วนแบ่งค่าแพ็ก ฿${r1(m.parts.tpack + m.parts.apack)} · พิจารณาลด token ต่อแพ็ก หรือขึ้นราคาแพ็กที่มีโมเดลนี้` });
    } else if (big === 'refund' || big === 'system') {
      out.push({ id: m.id, name: m.name, kind: 'check', why: big === 'refund' ? `ต้นทุน ฿${c.refund} มาจากคำตอบที่พังแล้วไม่คิดเงินลูกค้า · ควรดูความเสถียร/ตั้งตัวสำรองที่ถูกกว่า` : `ต้นทุน ฿${c.system} เป็นงานของระบบ (สรุป/ตั้งชื่อ) · ควรเปลี่ยนไปใช้โมเดลที่ถูกกว่า` });
    } else if (big === 'free') {
      out.push({ id: m.id, name: m.name, kind: 'check', why: `ต้นทุน ฿${c.free} ไม่มีรายได้ (เครดิตที่แจก/โมเดลฟรี) · ตรวจว่าตั้งใจให้ฟรีหรือไม่` });
    }
  }
  return out;
}
export const pnlDays = v => ([7, 30, 90].includes(+v) ? +v : 30);
