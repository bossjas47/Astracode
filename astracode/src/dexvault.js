// ตรวจข้อความก่อนตัดความยาว · ส่งกลับเฉพาะตำแหน่ง UTF-16 ให้ช่องพิมพ์ลบได้ตรงกัน
import { err, json, schemaOnce } from './core.js';
import { authOf, ensureApi } from './dexopenapi.js';

function randomLooking(s) {
  if (/^(?:[a-f0-9]{40}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}|(?:kyber|dex|chat|chatcmpl|req|call|resp|msg|task|evt|run|job|item)[_-][a-f0-9-]+)$/i.test(s)) return false;
  if ([/[a-z]/, /[A-Z]/, /\d/, /[_-]/].filter(r => r.test(s)).length < 2) return false;
  const counts = new Map();
  for (const c of s) counts.set(c, (counts.get(c) || 0) + 1);
  let bits = 0;
  for (const n of counts.values()) bits -= n / s.length * Math.log2(n / s.length);
  return bits >= 3.5;
}
export function looksSecret(text) {
  if (typeof text !== 'string') return [];
  // เว้น path และรูปฝัง แต่ยังตรวจ query string
  const s = text.replace(/https?:\/\/[^\s?#"'<>)]*|data:image\/[\w.+-]+;base64,[\w+/=-]+/gi, x => ' '.repeat(x.length));
  const found = [], spans = [];
  function scan(re, kind, accept) {
    for (const m of s.matchAll(re)) if (!accept || accept(m[0])) found.push({ start: m.index, end: m.index + m[0].length, kind });
  }
  scan(/\bapi[_-]?key["']?\s*[:=]\s*\S+/gi, 'api_key');
  // ป้ายบอกชัดว่าเป็นความลับ + ค่าหน้าตาเหมือนคีย์ (รวม UUID) เช่น token=..., client_secret: ...
  scan(/\b(?:api[ _-]?key|access[_-]?token|refresh[_-]?token|token|secret|client[_-]?secret|password|passwd|private[_-]?key)["']?\s*[:=]\s*["']?[\w.~+\/=-]{12,}/gi, 'labelled');
  scan(/\bBearer\s+[\w.~+\/=-]+/gi, 'bearer');
  scan(/(?<![a-zA-Z0-9])(?:sk-|sk_live_|sk_test_|pk_live_|rk_live_|ghp_|gho_|github_pat_|xox[abprs]-|AIza|ya29\.|glpat-|shpat_|EAAG)[\w.+\/=-]{6,}|(?:AKIA|ASIA)[A-Z0-9]{16}/g, 'key');
  scan(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*/g, 'jwt');
  scan(/[A-Za-z0-9+/]{98,}={0,2}/g, 'line', x => x.length >= 100 && /[+/=]/.test(x));
  scan(/[\w-]{32,}/g, 'entropy', randomLooking);
  for (const m of found.sort((a, b) => a.start - b.start)) {
    const last = spans.at(-1);
    if (last && last.end > m.start) last.end = Math.max(last.end, m.end);
    else spans.push(m);
  }
  return spans;
}
export function secretGate(...fields) {
  for (const f of fields) {
    const spans = looksSecret(String(f ?? ''));
    if (spans.length) return json({ secret: true, spans, message: 'This looks like a key. Use the secure key box instead so it is never stored in chat or sent to the AI.' }, 422);
  }
}

const SQL = 'CREATE TABLE IF NOT EXISTS dex_vault (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, header TEXT, credential_enc TEXT NOT NULL, credential_hint TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, last_used_at INTEGER)';
const fields = 'id,name,kind,header,credential_hint,created_at,updated_at,last_used_at';
export async function vaultApi(req, env, u, path, M) {
  const m = path.match(/^\/api\/dex\/vault(?:\/(\d+)(\/attach)?)?$/), missing = () => err('Key or API not found', 404);
  if (!m) return missing();
  const DB = env.DB, uid = u.id, now = Date.now(), id = +m[1];
  await schemaOnce(env, 'dexvault', SQL, async () => {
    await DB.prepare(SQL).run();
    await DB.prepare('CREATE INDEX IF NOT EXISTS dex_vault_owner ON dex_vault(user_id,id)').run();
  });
  if (!m[1] && M === 'GET') return json({ keys: (await DB.prepare('SELECT ' + fields + ' FROM dex_vault WHERE user_id=? ORDER BY id').bind(uid).all()).results });
  const b = await req.json().catch(() => null);
  if (m[2]) {
    if (M !== 'POST' || !Number.isSafeInteger(b?.spec_id)) return err('Choose an API');
    await ensureApi(env);
    // ย้ายในธุรกรรมเดียว ไม่ถอดรหัส และลบเมื่อปลายทางเป็นของเจ้าของจริงเท่านั้น
    const [r] = await DB.batch([
      DB.prepare('UPDATE dex_specs SET (auth_type,header,credential_enc,credential_hint)=(SELECT kind,header,credential_enc,credential_hint FROM dex_vault WHERE id=? AND user_id=?), last_used_at=NULL WHERE id=? AND user_id=? AND EXISTS (SELECT 1 FROM dex_vault WHERE id=? AND user_id=?)').bind(id, uid, b.spec_id, uid, id, uid),
      DB.prepare('DELETE FROM dex_vault WHERE id=? AND user_id=? AND EXISTS (SELECT 1 FROM dex_specs WHERE id=? AND user_id=?)').bind(id, uid, b.spec_id, uid)
    ]);
    return r.meta.changes ? json({ ok: true }) : missing();
  }
  if (m[1] && M === 'DELETE') return (await DB.prepare('DELETE FROM dex_vault WHERE id=? AND user_id=?').bind(id, uid).run()).meta.changes ? json({ ok: true }) : missing();
  if (M !== (m[1] ? 'PUT' : 'POST')) return missing();
  if (typeof b?.value !== 'string' || !b.value.trim() || b.value.length > 4000 || /[\r\n]/.test(b.value)) return err('Invalid key');
  const type = m[1] ? 'bearer' : b.kind ?? 'bearer'; // เปลี่ยนเฉพาะค่า ใช้ชนิดเดิมในแถว
  if (!['header','bearer'].includes(type) || (type === 'header' && looksSecret(b.header).length)) return err('Invalid key kind or header');
  let a;
  try { a = await authOf(env, { type, header: b.header, value: b.value }); } catch { return err('Invalid key or header'); }
  if (m[1]) {
    const row = await DB.prepare('UPDATE dex_vault SET credential_enc=?,credential_hint=?,updated_at=?,last_used_at=NULL WHERE id=? AND user_id=? RETURNING ' + fields).bind(a.credential_enc, a.credential_hint, now, id, uid).first();
    return row ? json(row) : missing();
  }
  const name = typeof b.name === 'string' && b.name.trim();
  if (!name || name.length > 60 || looksSecret(name).length || name === b.value || (b.value.length >= 6 && name.includes(b.value))) return err('Invalid key name');
  const row = await DB.prepare('INSERT INTO dex_vault(user_id,name,kind,header,credential_enc,credential_hint,created_at,updated_at) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM dex_vault WHERE user_id=?)<20 RETURNING ' + fields).bind(uid, name, type, a.header, a.credential_enc, a.credential_hint, now, now, uid).first();
  return row ? json(row, 201) : err('Up to 20 keys per account', 403);
}
