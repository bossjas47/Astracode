// ส่วนลดเดือนแรกของแพลน Business (เจ้าของเลือก 2 ม.ค. 2570): คูปองที่ scope='team' · จำนวนทีมที่ใช้ได้ = max_uses
// หน้าแพลนโชว์ราคาที่ลดแล้ว หน้าจ่ายเงินใส่โค้ดให้เอง · ใช้ได้เฉพาะแพลน Business ที่ขายอยู่ จ่ายรายเดือน และเดือนแรกของเจ้าของทีมคนนั้น
export const TEAM = 'team', FEW = 10; // FEW = เหลือสิทธิ์ไม่เกินนี้จึงบอกจำนวนที่เหลือ
/** แพลน Business: ทีมใช้ลิมิตก้อนเดียว ขายหน้าเว็บ ไม่ใช่แพลนที่ต้องคุยก่อน และไม่ใช่แพลนทีมเดิมที่ปิดขายแล้ว */
export const bizPlan = p => !!p && p.active !== 0 && p.price > 0 && p.seats > 1 && !!p.shared_pool && !p.contact && !p.per_seat;
/** เงื่อนไขเดียวกับ bizPlan ในคำสั่ง SQL (l = plans) */
export const BIZ_SQL = 'l.active=1 AND l.seats>1 AND l.shared_pool=1 AND COALESCE(l.contact,0)=0 AND COALESCE(l.per_seat,0)=0';
/** ส่วนลดเป็นบาท: ปัดราคาที่จ่ายลงเป็นบาทเต็ม ลูกค้าไม่ต้องโอนเศษสตางค์ */
export const teamCut = (pct, price) => Math.round((price - Math.floor(price * (100 - pct) / 100 + 1e-6)) * 100) / 100;
/** ยังไม่เคยซื้อแพลน Business และยังไม่เคยใช้ส่วนลดนี้ */
export const firstTeam = async (env, uid) => !await env.DB.prepare(`SELECT 1 x FROM payments y JOIN plans l ON l.id=y.plan_id WHERE y.user_id=?1 AND y.kind='plan' AND y.status='approved' AND ${BIZ_SQL}
  UNION ALL SELECT 1 FROM coupon_uses q JOIN coupons c ON c.code=q.code WHERE q.user_id=?1 AND c.scope='team' LIMIT 1`).bind(uid).first();
/** เหตุผลที่โค้ดนี้ใช้กับรายการนี้ไม่ได้ ('' = ใช้ได้) */
export async function teamNo(env, uid, { plan, period } = {}) {
  if (!bizPlan(plan)) return 'โค้ดนี้ใช้ได้เฉพาะแพลน Business และ Business Pro';
  if (period === 'year') return 'โค้ดนี้ใช้กับการจ่ายรายเดือนเท่านั้น';
  return await firstTeam(env, uid) ? '' : 'โค้ดนี้ใช้ได้เฉพาะเดือนแรกของแพลน Business';
}
/** ส่วนลดที่เปิดอยู่และยังเหลือสิทธิ์ (null = ไม่มี) */
export const teamOffer = (env, now = Date.now()) => env.DB.prepare("SELECT code,value,max_uses,used FROM coupons WHERE scope='team' AND kind='percent' AND active=1 AND (COALESCE(expires,0)=0 OR expires>?) AND (COALESCE(max_uses,0)=0 OR used<max_uses) ORDER BY value DESC, created_at LIMIT 1").bind(now).first().catch(() => null);
/** ข้อมูลที่หน้าแพลนใช้: { code, pct, price: ราคาเดือนแรก, of: กี่ทีมแรก, left: เหลือกี่ทีม (เฉพาะตอนใกล้หมด) } */
export function offerView(p, c) {
  if (!c || !bizPlan(p)) return undefined;
  const left = c.max_uses ? c.max_uses - c.used : 0;
  return { code: c.code, pct: +c.value, price: Math.round((p.price - teamCut(c.value, p.price)) * 100) / 100, of: c.max_uses || undefined, left: left > 0 && left <= FEW ? left : undefined };
}
