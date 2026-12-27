// หน้า /try (งานจริงที่บันทึกไว้): นับว่าแต่ละงานถูกเปิด ดูจนจบ และกดไปต่อกี่ครั้งต่อวัน
// เบราว์เซอร์ส่งครั้งเดียวต่อการเปิดเว็บหนึ่งรอบ · ไม่เก็บ IP บัญชี หรืออะไรที่ระบุตัวคน · งานและข้อความอยู่ใน public/try.js
import { BKK, DAY, ip, limited, schemaOnce } from './core.js';
const SQL = 'CREATE TABLE IF NOT EXISTS try_days (day INTEGER NOT NULL, job TEXT NOT NULL, what TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, job, what))';
const ensure = env => schemaOnce(env, 'try', SQL, () => env.DB.prepare(SQL).run()), day = t => Math.floor((t + BKK) / DAY);
export const TRY_JOBS = ['fair', 'wage', 'shop', 'bangkok'], TRY_WHAT = ['open', 'end', 'go']; // tests/try.test.mjs เทียบกับรายการในหน้าเว็บ
/** POST /api/try {job, what} · ตอบ 204 เสมอ */
export async function tryHit(req, env) {
  const no = new Response(null, { status: 204 }), ua = req.headers.get('user-agent') || '';
  if (!ua || /bot|crawl|spider|slurp|preview|lighthouse|headless|curl|wget|python/i.test(ua) || await limited(env, 'try:' + ip(req, env), 30, 3600e3)) return no;
  const b = await req.json().catch(() => null); if (!TRY_JOBS.includes(b?.job) || !TRY_WHAT.includes(b.what)) return no;
  await ensure(env); await env.DB.prepare('INSERT INTO try_days (day,job,what,n) VALUES (?,?,?,1) ON CONFLICT(day,job,what) DO UPDATE SET n=n+1').bind(day(Date.now()), b.job, b.what).run();
  return no;
}
/** หลังบ้าน: ยอดรวมต่องานในช่วง days วันล่าสุด */
export async function tryStats(env, days = 30) {
  await ensure(env); const rows = (await env.DB.prepare('SELECT job, what, SUM(n) n FROM try_days WHERE day>? GROUP BY job, what').bind(day(Date.now()) - days).all()).results;
  return { days, jobs: TRY_JOBS.map(job => ({ job, ...Object.fromEntries(TRY_WHAT.map(w => [w, rows.find(r => r.job === job && r.what === w)?.n || 0])) })) };
}
