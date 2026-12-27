// ลูกค้าหนึ่งคนที่ล็อกอินในแอป ต่อกับ Worker ตัวจริงและฐานข้อมูลจำลอง
import { addModel, addPlan, makeEnv, sha } from '../../astracode/tests/helpers.mjs';
import type { Me } from '../src/core/models.ts';

export const DAY = 864e5;
export async function customer(o: { balance?: number; plan?: object } = {}) {
  const t = await makeEnv({ K: 'k' }), db = t.DB.raw, token = 'kya_' + 'cd'.repeat(32); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Claude A', base_url: 'http://127.0.0.1:9' }), p = addPlan(t.DB, { name: 'Pro', price: 399, limit_4h: 100, limit_week: 100, models: [m.id], ...o.plan }), u = await t.user({ balance: o.balance ?? 100 }) as unknown as { id: number; email: string };
  db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 20 * DAY, u.id);
  db.prepare("INSERT INTO sessions (token,user_id,expires,created_at,ua,app) VALUES (?,?,?,?,'Kyber app',1)").run(await sha(token), u.id, Date.now() + DAY, Date.now());
  const api = async <T>(path: string, body?: object, method = body ? 'POST' : 'GET') => { const r = await t.json(path, { method, body, headers: { authorization: 'Bearer ' + token } }); return { status: r.status as number, data: r.data as T }; };
  const spend = (units: number, sub?: number) => { const now = Date.now(); db.prepare('UPDATE users SET sess_start=?, week_start=? WHERE id=?').run(now - 5000, now - 5000, u.id); if (sub) db.prepare('UPDATE subscriptions SET sess_start=?, week_start=? WHERE id=?').run(now - 5000, now - 5000, sub); db.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src' + (sub ? ',sub_id' : '') + ") VALUES (?,?,1,1,0,?,0,?,'chat'" + (sub ? ',?' : '') + ')').run(u.id, m.id, units, now - 1000, ...(sub ? [sub] : [])); };
  return { t, db, u, m, p, api, spend, me: async () => (await api<Me>('/api/me')).data };
}
