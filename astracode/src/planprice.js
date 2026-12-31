// ราคาแพลนที่เปลี่ยนเองตามเวลา (โปรเปิดตัว): plans.price = ราคาที่คิดตอนนี้เสมอ · price_next = ราคาถัดไป เริ่มใช้เมื่อถึง price_next_at
// ถึงเวลาแล้วย้าย price_next เข้า price ทีเดียว ทุกที่ที่อ่าน plans.price (ต่ออายุอัตโนมัติ เตือนต่ออายุ หลังบ้าน) จึงได้ราคาใหม่โดยไม่ต้องรู้เรื่องโปร
export const PRICE_GRACE = 30 * 60e3; // เปิดหน้าจ่ายเงินค้างไว้ตอนราคาเปลี่ยน: ใช้ราคาที่เห็นได้อีก 30 นาที
const OLD_SLIP = 48 * 3600e3; // สลิปยอดราคาเดิมที่ส่งช้า: ให้แอดมินดูแทนการปฏิเสธ ไม่เกิน 2 วันหลังเปลี่ยนราคา
const same = (a, b) => Math.abs(+a - +b) < 0.005;
export const priceDue = (p, now = Date.now()) => p.price_next > 0 && p.price_next_at <= now;
export const priceTick = async (env, now = Date.now()) => (await env.DB.prepare('UPDATE plans SET price_prev=price, price=price_next, price_next=NULL WHERE price_next>0 AND price_next_at<=?').bind(now).run()).meta?.changes || 0;
/** โปรที่ยังไม่หมด สำหรับหน้าแพลน: { price: ราคาหลังโปร, at: เวลาที่เริ่มใช้ } */
export const priceSoon = (p, now = Date.now()) => p.price_next > 0 && p.price_next_at > now ? { price: +p.price_next, at: +p.price_next_at } : undefined;

/** ราคาที่ต้องคิด เทียบกับราคาที่หน้าจอลูกค้าแสดงอยู่ (shown) · slip = โอนเงินเอง (โอนไปแล้วเรียกคืนไม่ได้ จึงรับราคาเดิมไว้ก่อน แล้วดูเวลาโอนในสลิป) */
export function priceShown(plan, shown, slip, now = Date.now()) {
  const price = +plan.price, s = +shown;
  if (!(s > 0) || same(s, price)) return { price };
  if (plan.price_prev > 0 && same(s, plan.price_prev) && (slip || now - plan.price_next_at < PRICE_GRACE)) return { price: +plan.price_prev, old: true };
  return slip ? { price } : { price, error: `ราคาแพลนนี้เปลี่ยนเป็น ฿${price.toLocaleString('en-US')} แล้ว ยังไม่ได้หักเครดิต โหลดหน้านี้ใหม่แล้วลองอีกครั้ง` };
}
/** สลิปยอดไม่ตรงราคาใหม่ แต่ตรงราคาเดิมที่เพิ่งเปลี่ยน: คืนส่วนลดที่ใช้กับราคาเดิม (null = ไม่ใช่กรณีนี้) · off(ราคา) = ส่วนลดคูปอง */
export function oldPriceSlip(plan, got, off, now = Date.now()) {
  if (!(plan?.price_prev > 0) || got == null || !(now - plan.price_next_at < OLD_SLIP)) return null;
  const d = off(+plan.price_prev); return same(got, plan.price_prev - d) ? { price: +plan.price_prev, discount: d } : null;
}
/** รายการที่จ่ายด้วยราคาเดิม: โอนได้ถึงเวลานี้ (null = ไม่ใช่ราคาเดิม) · ใช้ตอนตรวจสลิปซ้ำที่ธนาคารส่งข้อมูลช้า */
export async function oldPriceUntil(env, p) {
  if (p.kind !== 'plan' || p.period === 'year') return null;
  const pl = await env.DB.prepare('SELECT price,price_prev,price_next_at FROM plans WHERE id=?').bind(p.plan_id).first();
  return pl?.price_prev > 0 && !same(pl.price, pl.price_prev) && same(p.amount + (+p.discount || 0), pl.price_prev) ? pl.price_next_at + PRICE_GRACE : null;
}
/** แพลนในราคาที่รายการนี้จ่ายจริง: ทบเวลาที่เหลือตอนเปลี่ยนแพลนต้องคิดจากเงินที่จ่าย ไม่ใช่ราคาป้ายหลังโปรหมด */
export const paidBy = (pl, p) => pl && p && p.period !== 'year' && pl.price_prev > 0 && same((+p.amount || 0) + (+p.discount || 0), pl.price_prev) ? { ...pl, price: +pl.price_prev } : pl;
export async function paidPlan(env, uid, planId) {
  const pl = await env.DB.prepare('SELECT price,price_year,price_prev FROM plans WHERE id=?').bind(planId).first();
  if (!(pl?.price_prev > 0)) return pl;
  return paidBy(pl, await env.DB.prepare("SELECT amount,discount,period FROM payments WHERE user_id=? AND plan_id=? AND kind='plan' AND status='approved' ORDER BY COALESCE(approved_at,created_at) DESC, id DESC LIMIT 1").bind(uid, planId).first());
}
