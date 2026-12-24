// สรุปปีของลูกค้าแต่ละคน (หน้า /recap): ตัวเลขจริงจากฐานข้อมูลของบัญชีนั้นเท่านั้น ไม่ประมาณ ไม่ปัดขึ้น
// แชร์ได้พร้อมลิงก์ชวนเพื่อน (ref_code) · จำผลไว้ 1 ชม. ต่อคน (คิวรีหนักกว่าหน้าอื่น)
import { BKK } from './core.js';

const memo = new Map();
export async function recap(env, u, year = new Date(Date.now() + BKK).getUTCFullYear(), now = Date.now()) {
  const key = u.id + ':' + year, c = memo.get(key);
  if (c && c.db === env.DB && now - c.t < 3600e3) return c.v;
  const a = Date.UTC(year, 0, 1) - BKK, b = Date.UTC(year + 1, 0, 1) - BKK, q = (sql, ...x) => env.DB.prepare(sql).bind(...x);
  const safe = p => p.then(r => r, () => null);
  const [tot, days, models, img, chats, agent, cowork, clips] = await Promise.all([
    q('SELECT COUNT(*) n, COALESCE(SUM(tokens_in+tokens_out+tokens_cache),0) tok, MIN(created_at) first FROM usage WHERE user_id=? AND created_at>=? AND created_at<?', u.id, a, b).first(),
    q("SELECT DISTINCT CAST((created_at+?3)/86400000 AS INTEGER) d FROM usage WHERE user_id=?1 AND created_at>=?2 AND created_at<?4 ORDER BY d", u.id, a, BKK, b).all(),
    q("SELECT m.name, COUNT(*) n FROM usage s JOIN models m ON m.id=s.model_id WHERE s.user_id=? AND s.created_at>=? AND s.created_at<? AND m.provider NOT IN ('image','embedding') GROUP BY s.model_id ORDER BY n DESC LIMIT 3", u.id, a, b).all(),
    q("SELECT COUNT(*) n FROM usage s JOIN models m ON m.id=s.model_id WHERE s.user_id=? AND s.created_at>=? AND s.created_at<? AND m.provider='image'", u.id, a, b).first(),
    q("SELECT COUNT(*) n FROM chats WHERE user_id=? AND created_at>=? AND created_at<? AND title NOT LIKE '◆ %'", u.id, a, b).first(),
    safe(q('SELECT COUNT(*) n FROM agent_runs WHERE user_id=? AND created_at>=? AND created_at<?', u.id, a, b).first()),
    safe(q("SELECT COUNT(*) n FROM cowork_tasks WHERE user_id=? AND created_at>=? AND created_at<?", u.id, a, b).first()),
    safe(q("SELECT COUNT(*) n FROM videos WHERE user_id=? AND created_at>=? AND created_at<? AND status='done'", u.id, a, b).first()),
  ]);
  const ds = days.results.map(r => r.d);
  let streak = 0, run = 0;
  ds.forEach((d, i) => { run = i && d === ds[i - 1] + 1 ? run + 1 : 1; streak = Math.max(streak, run); });
  const v = {
    year, requests: tot.n, tokens: tot.tok, first: tot.first, active_days: ds.length, streak,
    top_models: models.results.map(r => ({ name: r.name, n: r.n })), images: img.n, chats: chats.n,
    agent_tasks: (agent?.n || 0) + (cowork?.n || 0), videos: clips?.n || 0,
    ref: u.ref_code || null,
  };
  memo.set(key, { t: now, db: env.DB, v });
  return v;
}
