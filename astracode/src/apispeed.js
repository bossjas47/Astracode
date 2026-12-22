// ---------- หลังบ้าน › API › "ช้าที่ใคร": เวลารอคำแรกต่อโมเดล แยกส่วนของเรากับต้นทาง ----------
// อ่านจาก api_log: ttft = ลูกค้ารอคำแรกทั้งหมด · wait_ms = รอต้นทาง · prep_ms = งานของเราก่อนเรียก · end_ms = ต้นทางจบแล้วลูกค้ายังรอเรา
// ค่าที่ p% = คำขอที่ช้าที่สุดในกลุ่มเร็ว p% แรก · คำสั่งเดียว จำผลไว้ 10 นาที (D1 ทำทีละคำสั่ง อ่านทั้งช่วงทุกครั้งที่เปิดหน้าจะหน่วงลูกค้า)
const PARTS = [['first', 'ttft', 'ttft>0'], ['wait', 'wait_ms', 'wait_ms IS NOT NULL'], ['prep', 'prep_ms', 'prep_ms IS NOT NULL'], ['end', 'end_ms', 'end_ms IS NOT NULL']];
const PCT = `SELECT model, k, MAX(n) n, MIN(CASE WHEN r>=n*0.5 THEN v END) p50, MIN(CASE WHEN r>=n*0.9 THEN v END) p90, MIN(CASE WHEN r>=n*0.99 THEN v END) p99
  FROM (SELECT model, k, v, ROW_NUMBER() OVER (PARTITION BY model,k ORDER BY v) r, COUNT(*) OVER (PARTITION BY model,k) n
    FROM (${PARTS.map(([k, col, ok]) => `SELECT model, '${k}' k, ${col} v FROM api_log WHERE created_at>=?1 AND status<400 AND model IS NOT NULL AND ${ok}`).join(' UNION ALL ')})) GROUP BY model, k`;
export async function apiSpeed(env, hours = 24, now = Date.now()) {
  const from = now - hours * 3600e3;
  const [pct, cnt] = await Promise.all([
    env.DB.prepare(PCT).bind(from).all().then(r => r.results),
    env.DB.prepare("SELECT model, COUNT(*) n, SUM(status>=500) down, SUM(COALESCE(retries,0)>0) again, SUM(stream=1 AND tool_bad IS NOT NULL) tools, SUM(stream=1 AND tool_bad>0) tools_bad FROM api_log WHERE created_at>=? AND model IS NOT NULL AND (status<400 OR status>=500) GROUP BY model").bind(from).all().then(r => r.results)]);
  const at = (m, k) => { const r = pct.find(x => x.model === m && x.k === k); return r ? { n: r.n, p50: r.p50, p90: r.p90, p99: r.p99 } : null; };
  const rows = cnt.sort((a, b) => b.n - a.n).map(c => {
    const first = at(c.model, 'first'), wait = at(c.model, 'wait'), prep = at(c.model, 'prep'), end = at(c.model, 'end');
    const ours = (prep?.p50 || 0) + (end?.p50 || 0);
    return { ...c, first, wait, prep, end, ours: wait ? ours : null, up_pct: wait && wait.p50 + ours > 0 ? Math.round(wait.p50 / (wait.p50 + ours) * 100) : null };
  });
  // ภาพรวม = ค่ากลางของแต่ละโมเดล ถ่วงด้วยจำนวนคำขอ (เฉพาะโมเดลที่มีเวลาแยกส่วนแล้ว)
  const M = rows.filter(r => r.wait), w = M.reduce((a, r) => a + r.wait.n, 0), avg = f => (w ? Math.round(M.reduce((a, r) => a + f(r) * r.wait.n, 0) / w) : null);
  const sum = k => rows.reduce((a, r) => a + (r[k] || 0), 0);
  return { hours, from, rows: rows.slice(0, 40), total: { n: sum('n'), down: sum('down'), tools: sum('tools'), tools_bad: sum('tools_bad'), timed: w, wait: avg(r => r.wait.p50), ours: avg(r => r.ours) } };
}
const memo = new WeakMap();
export async function apiSpeedCached(env, hours) {
  hours = +hours === 168 ? 168 : 24;
  const m = memo.get(env.DB) || new Map(), c = m.get(hours); memo.set(env.DB, m);
  if (c && c.exp > Date.now()) return c.v;
  const v = await apiSpeed(env, hours); m.set(hours, { v, exp: Date.now() + 600e3 }); return v;
}
