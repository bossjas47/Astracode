import type { Pack, Right } from './limits.ts';
import type { Update } from './notices.ts';
import { mulOf, type Offer } from './offer.ts';
// โมเดลและระดับการคิดที่เลือกได้ · มาจาก /api/me ทั้งหมด ห้ามเขียนชื่อโมเดลในแอป · กติกาต้องตรงกับ modelEfforts/effortFor ใน public/app.js (มีเทสต์เทียบ)
export type Effort = '' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max' | 'on';
export type Model = {
  id: number; name: string; provider: string; effort: string; effort_levels: string | null; vision?: number; audio?: number; note?: string; cats?: string | null; multiplier?: number; /** โปรตอนนี้ (offer.ts) */ offer?: Offer | null; ctx_k?: number | null;
  wallet?: boolean; locked?: boolean; cap_pct?: number; new_until?: number | null; mcredit?: number; mtokens?: number; /** ลำดับในรายการ */ sort?: number; /** 0 = ปิดขายแล้ว ไม่ขึ้นในรายการ */ public?: number; fast_id?: number | null; lax_id?: number | null; fast_mult?: number | null; lax_mult?: number | null; /** ช่องนี้ใช้ลิมิตจริงกี่เท่าของช่องปกติ (คิดจากการใช้จริง ไม่ใช่ multiplier) ไม่มี = ยังไม่รู้ */ fast_x?: number | null; lax_x?: number | null;
};
export type Usage = { pct4h: number; pctWeek: number; reset4h: number | null; resetWeek: number | null; use4h?: boolean; /** รอบสัปดาห์ (เฉพาะแพลนที่มี) */ use7d?: boolean; pct7d?: number; reset7d?: number | null; /** แพลนที่นับเป็นจำนวนครั้ง: เหลือกี่ครั้งในเดือนนี้และในรอบ 4 ชั่วโมง */ req?: { left: number; left4?: number }; /** แพลนใบที่ถูกหัก (เมื่อมีหลายใบ) */ sub_id?: number };
/** ฉากหลังแชตที่ตั้งไว้บนเว็บ: ฉากของ Kyber (preset, 3d) หรือรูปของผู้ใช้ · dim = ความมืด %, blur = px */
export type Backdrop = { kind: 'preset' | '3d' | 'img'; id: string; dim?: number; blur?: number };
export type Me = {
  id: number; email: string; balance: number; plan: { id: number; name: string; paid: boolean; once?: boolean; /** เปิดขายรีเซ็ตลิมิตให้แพลนนี้ */ reset_buy?: boolean; cowork?: boolean; agent?: boolean; artifacts?: boolean | number; expires: number | null; free_models?: number[] };
  usage: Usage; models: Model[]; auto_memory?: number; wallet_overflow?: boolean; reset_credits?: number; reset_list?: Right[]; model_credits?: Pack[]; bg?: string | Backdrop | null; claude_credit?: { usd: number | string } | null; /** ย่อแชตยาวเอง · compact_at = จำนวน context ที่ผู้ใช้ตั้งเอง (0 = ค่าปกติ) */ auto_compact?: boolean; compact_at?: number;
  next_plan?: { id: number; name: string; price: number; x?: number } | null; /** บัญชีที่ยังใช้ AI ไม่ได้: แพลนเริ่มต้น */ starter?: { id: number; name: string; price: number } | null; /** สัปดาห์แรกหลังจ่ายเงิน: ยังไม่เริ่ม · งานแรกค้างอยู่ · ถึงเวลาดูสรุป · แพลนหมดแล้วยังไม่ได้บอกเหตุผล */ first?: { ask?: boolean; goal?: string; sum?: boolean; why?: { end: number } } | null; trial_offer?: { code: string; pct: number; pct_high?: number; high_from?: number; trial_end: number } | null; /** แพลนใกล้หมดหรือเพิ่งหมด */ renew?: { plan_id: number; name: string; exp: number; lapsed: boolean; code: string | null; pct: number | null } | null; instructions?: string;
  subs?: ({ id: number; name: string; primary?: boolean; expires: number } & Usage)[] | null;
  /** อัปเดตของ Kyber ที่ยังไม่เห็น ใหม่สุดก่อน */ updates?: Update[];
};
export const AUTO = 'auto' as const;
export type ModelId = typeof AUTO | number;
/** ตัวเลือก Auto: ระบบเลือกโมเดลให้ตามคำถาม */
export const autoModel: Model = { id: 0, name: 'Auto', provider: 'auto', effort: 'auto', effort_levels: null, vision: 1 };

/** พลังของแต่ละระดับ 0–1 ใช้วาดแถบไฟ */
export const POWER: Record<Effort, number> = { '': 0, minimal: 0.12, low: 0.24, medium: 0.46, on: 0.5, high: 0.68, xhigh: 0.86, max: 1 };
export const EFFORTS: Record<Effort, { name: string; th: string; en: string }> = {
  '': { name: 'Instant', th: 'ตอบทันที ไม่คิดก่อน เหมาะกับคำถามสั้น ๆ', en: 'Answers at once, without thinking first. Good for short questions' },
  minimal: { name: 'Minimal', th: 'คิดเล็กน้อย เร็วมาก ใช้ลิมิตเพิ่มนิดเดียว', en: 'Thinks a little. Very fast, uses slightly more of your limit' },
  low: { name: 'Low', th: 'คิดสั้น ๆ ก่อนตอบ เหมาะกับงานทั่วไป', en: 'Thinks briefly before answering. Good for everyday work' },
  medium: { name: 'Medium', th: 'คิดปานกลาง สมดุลระหว่างความเร็วกับความแม่น', en: 'Balances speed and accuracy' },
  high: { name: 'High', th: 'คิดละเอียด เหมาะกับโจทย์ยาก โค้ด และคณิต', en: 'Thinks in detail. Good for hard problems, code and maths' },
  xhigh: { name: 'Extra High', th: 'คิดลึกพิเศษ เหมาะกับงานซับซ้อนหลายขั้น', en: 'Thinks extra deeply. Good for complex work with many steps' },
  max: { name: 'Max', th: 'คิดเต็มที่ ช้าที่สุดและใช้ลิมิตมากที่สุด', en: 'Thinks as much as it can. Slowest, and uses the most of your limit' },
  on: { name: 'Thinking', th: 'เปิดโหมดคิดก่อนตอบ รุ่นนี้มีแค่เปิดกับปิด', en: 'Thinks before answering. This model only has on and off' },
};
const DEFAULTS: Record<string, Effort[]> = {
  openai: ['low', 'medium', 'high', 'xhigh'], anthropic: ['', 'low', 'medium', 'high', 'max'], deepseek: ['', 'low', 'medium', 'high', 'max'], kimi: ['', 'on'], qwen: ['', 'on'], gemini: ['', 'minimal', 'low', 'medium', 'high'], auto: ['', 'low', 'medium', 'high', 'max'],
};

/** ระดับที่เลือกได้ของโมเดลนี้ · ว่าง = ไม่มีให้เลือก */
export function effortsOf(m: Model | null | undefined): Effort[] {
  if (!m || m.effort === 'none') return [];
  if (m.effort_levels?.trim()) {
    const list = [...new Set(m.effort_levels.split(',').map(x => x.trim().toLowerCase()).map(x => x === 'none' || x === 'instant' ? '' : x).filter((x): x is Effort => Object.hasOwn(EFFORTS, x)))];
    if (list.length) return m.effort === 'openai' && list.includes('xhigh') ? list.filter(x => x !== 'max') : list; // เซิร์ฟเวอร์ส่ง Max ของรุ่นพวกนี้เป็น xhigh: แสดงตัวเดียว
  }
  return DEFAULTS[m.effort] ?? ['', 'low', 'medium', 'high', 'max'];
}
/** ระดับที่ใช้กับโมเดลนี้ · saved = ที่ผู้ใช้เคยเลือก (null = ยังไม่เคย) · ระดับที่โมเดลนี้ไม่มีให้ใช้ค่ากลาง ห้ามปัดขึ้นเพราะใช้ลิมิตเพิ่ม */
export function effortFor(m: Model, saved: Effort | null): Effort {
  const list = effortsOf(m);
  if (!list.length) return saved ?? '';
  const mid = list.includes('medium') ? 'medium' : list.includes('on') ? 'on' : list.find(x => x) ?? list[0]!;
  if (saved == null) return mid;
  if (list.includes(saved)) return saved;
  if (!saved || list.includes('')) return list[0]!;
  return saved === 'max' && /\bmax\b/i.test(m.effort_levels ?? '') ? 'xhigh' : mid;
}

const chats = (m: Model) => m.provider !== 'image' && m.provider !== 'embedding';
export const chatModels = (me: Me): Model[] => me.models.filter(chats);
export const imageModel = (me: Me): Model | undefined => me.models.find(m => m.provider === 'image' && !m.locked);
export const modelOf = (me: Me | null, id: ModelId): Model => id === AUTO ? autoModel : me?.models.find(m => m.id === id) ?? autoModel;
/** ลำดับในหน้าเลือกโมเดล = sort จากหลังบ้านอย่างเดียว · รุ่นที่ปิดขายแล้วไม่ขึ้น ยกเว้นตัวที่เลือกอยู่ (keep) หรือมีเครดิตของมันเหลือ (ตรงกับ pickOrder ของเว็บ) */
export const pickOrder = (ms: Model[], keep: ModelId = AUTO): Model[] => ms.filter(m => m.public !== 0 || (m.mcredit ?? 0) > 0 || m.id === keep).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
export const isUncen = (m: Pick<Model, 'name'>): boolean => /uncen/i.test(m.name);
/** ใช้ลิมิตเร็วแค่ไหน 1–5: เฉลี่ยของราคาโมเดลกับระดับการคิด · 0 = Auto ไม่แสดง (ตรงกับหน้าเลือกโมเดลของเว็บ) */
export function drain(m: Model, e: Effort): number {
  if (!m.id) return 0;
  const x = mulOf(m), own = x <= 0.15 ? 1 : x <= 0.6 ? 2 : x <= 1.6 ? 3 : x <= 4 ? 4 : 5, step = { '': 0, minimal: 1, on: 3, low: 2, medium: 3, high: 4, xhigh: 5, max: 5 }[e];
  return effortsOf(m).length ? Math.min(5, Math.max(1, Math.round((Math.max(1, step) + own) / 2))) : own;
}
/** ช่องพิเศษของโมเดล: เร็วขึ้น หรือปฏิเสธน้อยลง · มีเฉพาะบางรุ่น คิดลิมิตตามตัวคูณของช่องนั้น */
export type Lane = 'fast' | 'lax';
export const LANES: readonly [Lane, string][] = [['fast', 'Ultra fast'], ['lax', 'Fewer refusals']];
export const lanesOf = (m: Model): [Lane, string][] => LANES.filter(([k]) => !!m[`${k}_id`]) as [Lane, string][];
export const laneOf = (m: Model, saved: Lane | undefined): Lane | undefined => saved && m[`${saved}_id`] ? saved : undefined;
/** ช่องนี้ใช้ลิมิตเท่าไร ตามที่หักจริง (laneUse ใน astracode/public/chat.js) */
export function laneUse(m: Model, k: Lane, th: boolean): string {
  const x = m[`${k}_x`]; if (m.wallet) return th ? 'จ่ายตามราคาของช่องนี้' : 'billed at its own price';
  return !(x && x > 0) ? th ? 'ใช้ลิมิตมากกว่าปกติ' : 'uses more of your limit' : th ? `ใช้ลิมิตราว\u00a0${x}\u00a0เท่า` : `~${x}×\u00a0limit use`;
}
/** แถวที่เปิดได้จากสวิตช์ของอีกรุ่น ไม่ขึ้นซ้ำเป็นอีกรุ่น (ยกเว้นตัวที่เลือกอยู่) */
export const unlaned = (ms: Model[], now: ModelId): Model[] => { const at = new Set(ms.flatMap(m => [m.fast_id, m.lax_id].filter(x => x && x !== m.id))); return ms.filter(m => m.id === now || !at.has(m.id)); };
const tagged = (m: Model, tag: string): boolean => (m.cats ?? '').split(',').some(x => x.trim().toLowerCase() === tag);
export const pricey = (m: Model): boolean => tagged(m, 'pricey');
/** ตัวแนะนำของค่าย: แตะค่ายครั้งแรกแล้วได้ตัวนี้ */
export const isPick = (m: Model): boolean => tagged(m, 'pick');
/** ตระกูลโมเดล = คำแรกของชื่อ · เรียงตามที่เซิร์ฟเวอร์ส่งมา */
export function families(list: Model[]): { name: string; models: Model[] }[] {
  const by = new Map<string, Model[]>();
  for (const m of list) { const k = m.name.trim().split(/\s+/)[0]!; by.set(k, [...(by.get(k) ?? []), m]); }
  return [...by].map(([name, models]) => ({ name, models }));
}
/** รอบลิมิตที่แพลนนี้ใช้จริง สั้นไปยาว (limRounds ของเว็บ) */
export type Round = { k: 'h4' | 'w7' | 'mo'; pct: number; reset: number | null; left?: number };
export const roundsOf = (u: Usage | null | undefined): Round[] => !u ? [] : [...(u.use4h === false ? [] : [{ k: 'h4', pct: u.pct4h ?? 0, reset: u.reset4h ?? null, left: u.req?.left4 } as Round]), ...(u.use7d ? [{ k: 'w7', pct: u.pct7d ?? 0, reset: u.reset7d ?? null } as Round] : []), { k: 'mo', pct: u.pctWeek ?? 0, reset: u.resetWeek ?? null, left: u.req?.left }];
/** รอบที่ตัดสินว่าใช้ต่อได้ไหม: เต็มหลายรอบ = รอบที่จบช้าสุด ไม่งั้นรอบที่ใช้ไปมากสุด */
export function mostOf(u: Usage | null | undefined): Round {
  const r = roundsOf(u), full = r.filter(x => x.pct >= 100); if (!r.length) return { k: 'mo', pct: 0, reset: null };
  return full.length ? full.reduce((a, b) => (b.reset ?? 0) >= (a.reset ?? 0) ? b : a) : r.reduce((a, b) => b.pct >= a.pct ? b : a);
}
/** ลิมิตที่เหลือ 0–100 (รอบที่ใช้ไปมากที่สุด) */
export const leftOf = (u: Usage | null | undefined): number => Math.max(0, 100 - mostOf(u).pct);
