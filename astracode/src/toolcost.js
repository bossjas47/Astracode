// ต้นทุนเครื่องมือที่ไม่ใช่ค่าโมเดล (เราจ่ายเอง ไม่หักลิมิตลูกค้า): ค้นเว็บ/ดึงหน้าเว็บผ่าน Tavily, เวลาเปิดเครื่อง Containers
// เก็บเป็นตัวเลขไว้ดูกำไรจริงเท่านั้น · การจะคิดเงินลูกค้าจากส่วนนี้เป็นเรื่องราคา ต้องให้เจ้าของอนุมัติก่อน
import { schemaOnce } from './core.js';

const TABLES = [
  // kind: search / extract / container · qty: จำนวนครั้ง (ค้นเว็บ) หรือวินาที (เครื่อง) · cost: บาท · src: ที่มาของการเรียก (chat / api / dex / agent / cowork / harness ...)
  'CREATE TABLE IF NOT EXISTS tool_usage (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, kind TEXT NOT NULL, qty REAL NOT NULL DEFAULT 1, cost REAL NOT NULL DEFAULT 0, src TEXT, ref TEXT, created_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS tool_usage_user ON tool_usage(user_id, created_at)',
  'CREATE INDEX IF NOT EXISTS tool_usage_time ON tool_usage(created_at)',
];
export const ensureToolCost = env => schemaOnce(env, 'toolcost', JSON.stringify(TABLES), async () => { for (const s of TABLES) await env.DB.prepare(s).run(); });

// ราคาต้นทุนตั้งต้น (บาท) แก้ได้ที่ settings: tool_cost_search / tool_cost_extract / tool_cost_container_hour
// ค้นด้วยระบบของเราเองบันทึกเป็น 0 บาท (ref ขึ้นต้นด้วย own/) · ราคาด้านล่างใช้กับทางสำรองเท่านั้น
// Tavily: search_depth advanced = 2 เครดิต, extract basic = 1 เครดิต ต่อ 5 URL · เครดิตละ ~$0.008 · $1 ≈ ฿34
// Containers standard-1 (½ vCPU, 4 GiB, ดิสก์ 8 GB) ≈ $0.074/ชม. เมื่อเครื่องเปิด
export const TOOL_COST = { search: 0.55, extract: 0.28, container_hour: 2.6 };

const priceCache = new Map();
export async function toolPrice(env, kind) {
  const hit = priceCache.get(kind);
  if (hit && Date.now() - hit.at < 300e3) return hit.v;
  const raw = (await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind('tool_cost_' + kind).first().catch(() => null))?.value;
  const v = raw !== undefined && raw !== null && raw !== '' && Number.isFinite(+raw) && +raw >= 0 ? +raw : TOOL_COST[kind] ?? 0;
  priceCache.set(kind, { v, at: Date.now() });
  return v;
}

// บันทึกต้นทุนหนึ่งรายการ · ห้ามทำให้งานหลักพัง (ล้มเงียบ)
export async function logTool(env, uid, kind, { qty = 1, cost = null, src = null, ref = null } = {}) {
  try {
    await ensureToolCost(env);
    const c = cost ?? (kind === 'container' ? (await toolPrice(env, 'container_hour')) * qty / 3600 : (await toolPrice(env, kind)) * qty);
    await env.DB.prepare('INSERT INTO tool_usage (user_id,kind,qty,cost,src,ref,created_at) VALUES (?,?,?,?,?,?,?)')
      .bind(uid ?? null, kind, qty, Math.round(c * 1e6) / 1e6, src, ref == null ? null : String(ref).slice(0, 200), Date.now()).run();
  } catch (e) { console.log('logTool', kind, e.message); }
}

// ยอดรวมต่อชนิด ตั้งแต่เวลา from (ทั้งระบบ หรือเฉพาะผู้ใช้)
export async function toolTotals(env, from, uid = null) {
  await ensureToolCost(env).catch(() => {});
  const q = `SELECT kind, COUNT(*) n, COALESCE(SUM(qty),0) qty, COALESCE(SUM(cost),0) cost FROM tool_usage WHERE created_at>=?${uid == null ? '' : ' AND user_id=?'} GROUP BY kind`;
  const rows = (await env.DB.prepare(q).bind(...(uid == null ? [from] : [from, uid])).all().catch(() => ({ results: [] }))).results;
  const out = { search: { n: 0, qty: 0, cost: 0 }, extract: { n: 0, qty: 0, cost: 0 }, container: { n: 0, qty: 0, cost: 0 }, total: 0 };
  for (const r of rows) { out[r.kind] = { n: r.n, qty: Math.round(r.qty * 100) / 100, cost: Math.round(r.cost * 100) / 100 }; out.total += r.cost; }
  out.total = Math.round(out.total * 100) / 100;
  return out;
}
