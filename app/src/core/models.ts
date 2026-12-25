// โมเดลและระดับการคิดที่เลือกได้ · มาจาก /api/me ทั้งหมด ห้ามเขียนชื่อโมเดลในแอป · กติกาต้องตรงกับ modelEfforts/effortFor ใน public/app.js (มีเทสต์เทียบ)
export type Effort = '' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max' | 'on';
export type Model = {
  id: number; name: string; provider: string; effort: string; effort_levels: string | null; vision?: number; audio?: number; note?: string; cats?: string | null; multiplier?: number; ctx_k?: number | null;
  wallet?: boolean; locked?: boolean; cap_pct?: number; new_until?: number | null; mcredit?: number; fast_id?: number | null; lax_id?: number | null;
};
export type Usage = { pct4h: number; pctWeek: number; reset4h: number | null; resetWeek: number | null; use4h?: boolean };
export type Me = {
  id: number; email: string; balance: number; plan: { id: number; name: string; paid: boolean; once?: boolean; cowork?: boolean; agent?: boolean; artifacts?: boolean | number; expires: number | null };
  usage: Usage; models: Model[]; auto_memory?: number; wallet_overflow?: boolean; reset_credits?: number; next_plan?: { id: number; name: string; price: number } | null; instructions?: string;
  subs?: ({ id: number; name: string; primary?: boolean; expires: number } & Usage)[] | null;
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
/** ตระกูลโมเดล = คำแรกของชื่อ · เรียงตามที่เซิร์ฟเวอร์ส่งมา */
export function families(list: Model[]): { name: string; models: Model[] }[] {
  const by = new Map<string, Model[]>();
  for (const m of list) { const k = m.name.trim().split(/\s+/)[0]!; by.set(k, [...(by.get(k) ?? []), m]); }
  return [...by].map(([name, models]) => ({ name, models }));
}
/** ลิมิตที่เหลือ 0–100 (รอบที่ใช้ไปมากกว่า) */
export const leftOf = (u: Usage | null | undefined): number => Math.max(0, 100 - Math.max(u?.use4h === false ? 0 : u?.pct4h ?? 0, u?.pctWeek ?? 0));
