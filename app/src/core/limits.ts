import type { Me, Usage } from './models.ts';
import type { Lang } from './steps.ts';

// ลิมิต สิทธิ์รีเซ็ต การซื้อรีเซ็ต แพ็ก และหลายแพลน · กติกาตาม limitSheet() กับ packMeter() ใน astracode/public/app.js
/** สิทธิ์รีเซ็ตที่ได้มา · k บอกขอบเขต: all · p:<%> · v:<ค่าย> · m:<เลขโมเดล> */
export type Right = { k: string; label: string; n: number; exp: number | null };
export type Pack = { pack: string | null; left: number; amount: number; tokens: number | null; tokens_total: number | null; expires_at: number; created_at: number };
export type Sub = NonNullable<Me['subs']>[number];
export type Past = { kind: string; scope: string | null; n: number | null; created_at: number };

/** แพลนที่ใช้อยู่เมื่อมีหลายใบ: ใบที่เลือกเอง ไม่งั้นใบหลัก · null = มีใบเดียว */
export const subNow = (me: Me | null, chosen = 0): Sub | null => !me?.subs || me.subs.length < 2 ? null : me.subs.find(x => x.id === chosen) ?? me.subs.find(x => x.primary) ?? me.subs[0]!;
export const usageNow = (me: Me | null, chosen = 0): Usage | undefined => subNow(me, chosen) ?? me?.usage;
/** ใบที่ส่งไปกับข้อความ: เฉพาะที่ผู้ใช้เลือกเองและยังไม่หมดอายุ */
export const subToSend = (me: Me | null, chosen = 0): number | undefined => (me?.subs?.length ?? 0) > 1 && me!.subs!.some(x => x.id === chosen) ? chosen : undefined;
/** ลิมิตใหม่หลังส่งข้อความ: ของบัญชี และของแพลนใบที่ถูกหัก */
export function withUsage(me: Me, u: Usage): Me {
  const usage: Usage = { ...me.usage, ...u };
  return { ...me, usage, ...(u.sub_id && me.subs ? { subs: me.subs.map(x => x.id === u.sub_id ? { ...x, pct4h: usage.pct4h, pctWeek: usage.pctWeek, pct7d: usage.pct7d, reset4h: usage.reset4h, resetWeek: usage.resetWeek, reset7d: usage.reset7d, use7d: usage.use7d, req: u.req } : x) } : {}) };
}

const THAI = /[\u0E01-\u0E3E\u0E40-\u0E7F]/; // ไม่นับ ฿
/** ขอบเขตของสิทธิ์: เซิร์ฟเวอร์ส่งมาเป็นไทย */
export function scope(text: string, lang: Lang): string {
  if (lang === 'th') return text;
  if (/^เฉพาะรอบ 4 ชม/.test(text)) return 'the 4-hour window';
  const back = /คืน (\d+)%/.exec(text)?.[1], all = /^(?:ทั้งหมด|ทุกโมเดล)/.test(text);
  if (all || back) return [all ? 'all models' : '', back ? `${back}% back` : ''].filter(Boolean).join(', ');
  const maker = /^ค่าย (.+)$/.exec(text)?.[1]; if (maker) return `${maker} models`;
  const t = text.replace(/^โมเดล /, ''); return THAI.test(t) ? '' : t;
}
export function pastWord(r: Past, lang: Lang): string {
  const s = scope(r.scope ?? '', lang), th = lang === 'th', put = (a: string) => s ? `${a} ${s}` : a;
  return r.kind === 'grant' ? `${put(th ? 'ได้รับสิทธิ์' : 'Got a reset:')} ×${r.n || 1}` : r.kind === 'use' ? put(th ? 'ใช้สิทธิ์' : 'Used a reset:') : r.kind === 'buy' ? put(th ? 'ซื้อรีเซ็ต' : 'Bought a reset:') : th ? 'แอดมินรีเซ็ตให้' : 'Reset by Kyber';
}

/** ราคาซื้อรีเซ็ตจากเซิร์ฟเวอร์ · แอปไม่คิดราคาเอง */
export type Quote = { balance: number; options: { pct: number; units: number; restore_pct: number; price: number }[] };
/** ตัวเลือกที่ซื้อได้: ยังไม่ได้ใช้ลิมิต = ไม่มี · หลายตัวที่คืนได้เท่ากัน (เพราะใช้ไปแค่นั้น) เหลือตัวเดียว */
export function offers(q: Quote): { pct: number; back: number; price: number }[] {
  const seen = new Set<number>();
  return q.options.filter(x => x.units > 0 && !seen.has(x.units) && !!seen.add(x.units)).map(x => ({ pct: x.pct, back: Math.min(x.restore_pct, x.pct), price: x.price }));
}

const DAY = 864e5;
/** แพ็ก: เหลือเท่าไร และถ้าใช้แบบนี้พออีกกี่วัน · days = null คือพอจนหมดอายุ, 0 = ยังไม่ได้ใช้ */
export function packOf(c: Pack, now = Date.now()) {
  const tok = (c.tokens_total ?? 0) > 0, total = tok ? c.tokens_total! : c.amount, left = tok ? c.tokens ?? 0 : c.left, used = Math.max(0, total - left), ends = Math.max(0, Math.ceil((c.expires_at - now) / DAY));
  const daily = used / Math.max(1, (now - (c.created_at || now)) / DAY), lasts = daily > 0 ? left / daily : Infinity;
  return { tok, total, left, used, daily, ends, pct: total > 0 ? Math.max(0, Math.min(100, left / total * 100)) : 0, days: !(used > 0) ? 0 : lasts >= ends ? null : Math.max(1, Math.floor(lasts)) };
}
export const tokens = (n: number): string => n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString('en-US') + 'M' : n >= 1e3 ? Math.round(n / 1e3).toLocaleString('en-US') + 'K' : String(Math.round(n || 0));

/** ฿1,234.50 */
export const baht = (n: number): string => '฿' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
/** อีกนานเท่าไร: "3 h", "2 วัน" */
export function until(t: number, lang: Lang, now = Date.now()): string { const m = Math.max(1, Math.round((t - now) / 60e3)), h = Math.round(m / 60), th = lang === 'th'; return m < 60 ? th ? `${m} นาที` : `${m} min` : h < 48 ? th ? `${h} ชม.` : `${h} h` : th ? `${Math.round(h / 24)} วัน` : `${Math.round(h / 24)} days`; }
