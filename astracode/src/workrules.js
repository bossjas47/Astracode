// กฎของคุณ: จุดที่ผู้ตรวจ (checker.js) เจอและน่าจะเกิดซ้ำ เสนอเป็นกฎหนึ่งประโยค ผู้ใช้กดเก็บเองเท่านั้น แล้ว AI ทำตามทุกงานต่อจากนั้น
// scope '' = ทุกงาน · 'p<id>' = เฉพาะโปรเจกต์ใน Code · Dex เก็บกฎในคำสั่งประจำตัวของมันเอง (dexlive.js retro) · st 'no' = ผู้ใช้บอกไม่เอา จำไว้เพื่อไม่ถามซ้ำ
// ไม่ใส่ให้โมเดล Uncen (ข้อความของโมเดลกลุ่มนั้นคงเดิม)
import { err, json, limited, schemaOnce } from './core.js';
import { secretIn } from './memory.js';

export const RULES_MAX = 40, RULE_LEN = 200;
const SQL = "CREATE TABLE IF NOT EXISTS work_rules (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, scope TEXT NOT NULL DEFAULT '', text TEXT NOT NULL, st TEXT NOT NULL DEFAULT 'on', created_at INTEGER NOT NULL)";
export const ensureRulesTable = env => schemaOnce(env, 'workrules', SQL, () => env.DB.batch([env.DB.prepare(SQL), env.DB.prepare('CREATE INDEX IF NOT EXISTS work_rules_user ON work_rules(user_id, st)')]));
export const cleanRule = t => String(t || '').replace(/[`<>[\]|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, RULE_LEN);
// ใกล้เคียงกับกฎที่มีหรือที่เคยปฏิเสธ: เทียบเป็นคู่ตัวอักษร ใช้ได้ทั้งไทยและอังกฤษ
const pairs = t => { const s = t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
export const alike = (a, b) => { const x = pairs(a), y = pairs(b); if (!x.size || !y.size) return false; let n = 0; for (const p of x) if (y.has(p)) n++; return 2 * n / (x.size + y.size) >= 0.72; };

const rows = async (env, uid) => { await ensureRulesTable(env); return (await env.DB.prepare('SELECT id,scope,text,st,created_at FROM work_rules WHERE user_id=? ORDER BY id LIMIT 200').bind(uid).all()).results; };
const near = (r, pid) => !r.scope || !!pid && r.scope === 'p' + pid;
/** กฎของงานนี้ + ตัวเช็กว่ากฎใหม่ควรเสนอไหม · อ่านไม่ได้ = ไม่มีกฎ งานเดินต่อ */
export async function rulesFor(env, uid, pid = null) {
  const l = await rows(env, uid).catch(() => []), on = l.filter(r => r.st === 'on' && near(r, pid));
  return { list: on.map(r => r.text), offer: t => { const c = cleanRule(t); return c.length >= 8 && !secretIn(c) && !l.some(r => near(r, pid) && alike(r.text, c)) && l.filter(r => r.st === 'on').length < RULES_MAX ? c : ''; } };
}
export const rulesText = list => list.length ? `\n\nRules this user keeps from earlier mistakes. Follow them in every job they fit, without mentioning them:\n${list.map(t => '- ' + t).join('\n')}` : '';

export async function rulesApi(req, env, u, path, M) {
  const DB = env.DB, one = /^\/api\/rules\/(\d+)$/.exec(path);
  const out = async () => { const l = (await rows(env, u.id)).filter(r => r.st === 'on'), ids = [...new Set(l.map(r => +r.scope.slice(1)).filter(Boolean))], names = new Map(ids.length ? (await DB.prepare(`SELECT id,name FROM projects WHERE user_id=? AND id IN (${ids.map(() => '?').join()})`).bind(u.id, ...ids).all()).results.map(p => [p.id, p.name]) : []);
    return json({ rules: l.map(r => ({ id: r.id, text: r.text, project: r.scope ? names.get(+r.scope.slice(1)) || '' : null, pid: r.scope ? +r.scope.slice(1) : null, at: r.created_at })), no: (await rows(env, u.id)).filter(r => r.st === 'no').map(r => r.text).slice(-60), max: RULES_MAX }); };
  if (path === '/api/rules' && M === 'GET') return out();
  if (M !== 'GET' && await limited(env, 'rules:' + u.id, 60, 600e3)) return err('ทำบ่อยเกินไป รอสักครู่', 429);
  if (path === '/api/rules' && M === 'POST') {
    const b = await req.json().catch(() => ({})), text = cleanRule(b.text), pid = Math.floor(+b.project) || 0, no = b.st === 'no'; if (text.length < 8) return err('กฎสั้นเกินไป');
    if (secretIn(text)) return err('ไม่เก็บรหัสผ่าน คีย์ หรือเลขบัตรไว้ในกฎ');
    if (pid && !await DB.prepare('SELECT 1 FROM projects WHERE id=? AND user_id=?').bind(pid, u.id).first()) return err('ไม่พบโปรเจกต์', 404);
    const scope = pid ? 'p' + pid : '', l = await rows(env, u.id), same = l.find(r => r.scope === scope && r.text === text);
    if (same) await DB.prepare('UPDATE work_rules SET st=? WHERE id=? AND user_id=?').bind(no ? 'no' : 'on', same.id, u.id).run();
    else {
      if (!no && l.filter(r => r.st === 'on').length >= RULES_MAX) return err(`เก็บกฎได้ไม่เกิน ${RULES_MAX} ข้อ ลบข้อที่ไม่ใช้ก่อน`, 409);
      if (no && l.filter(r => r.st === 'no').length >= 60) await DB.prepare("DELETE FROM work_rules WHERE id=(SELECT MIN(id) FROM work_rules WHERE user_id=? AND st='no')").bind(u.id).run();
      await DB.prepare('INSERT INTO work_rules (user_id,scope,text,st,created_at) VALUES (?,?,?,?,?)').bind(u.id, scope, text, no ? 'no' : 'on', Date.now()).run();
    }
    return out();
  }
  if (one && M === 'PUT') { const text = cleanRule((await req.json().catch(() => ({}))).text); if (text.length < 8) return err('กฎสั้นเกินไป'); if (secretIn(text)) return err('ไม่เก็บรหัสผ่าน คีย์ หรือเลขบัตรไว้ในกฎ'); await ensureRulesTable(env); await DB.prepare('UPDATE work_rules SET text=? WHERE id=? AND user_id=?').bind(text, +one[1], u.id).run(); return out(); }
  if (one && M === 'DELETE') { await ensureRulesTable(env); await DB.prepare('DELETE FROM work_rules WHERE id=? AND user_id=?').bind(+one[1], u.id).run(); return out(); }
  return null;
}
