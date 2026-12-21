// สิทธิ์แยกต่อเว็บและ operation · อ่านสวิตช์จาก D1 ทุกครั้ง ไม่ใช้แคชหน้าเว็บ
import { err, ip, json, limited, planOf, schemaOnce } from './core.js';
import { ensureApi, invoke, validate } from './dexopenapi.js';
import { notify } from './dexnotify.js';
import { dexAllowed } from './dex.js';

const DAY = 864e5, SQL = [
  'CREATE TABLE IF NOT EXISTS site_api_ops (site_id INTEGER NOT NULL, spec_id INTEGER NOT NULL, op_id TEXT NOT NULL, enabled_at INTEGER NOT NULL, PRIMARY KEY(site_id,spec_id,op_id))',
  'CREATE TABLE IF NOT EXISTS site_api_cfg (site_id INTEGER PRIMARY KEY, "on" INTEGER NOT NULL DEFAULT 0, per_min INTEGER NOT NULL DEFAULT 30, per_day INTEGER NOT NULL DEFAULT 1000, origin_lock INTEGER NOT NULL DEFAULT 1)',
  'CREATE TABLE IF NOT EXISTS site_api_log (site_id INTEGER, spec_id INTEGER, op_id TEXT, status INTEGER, ms INTEGER, at INTEGER)',
  'CREATE INDEX IF NOT EXISTS site_api_usage ON site_api_log(site_id,at)',
  'CREATE INDEX IF NOT EXISTS site_api_age ON site_api_log(at)'
];
async function ensure(env) {
  await schemaOnce(env, 'siteapi', SQL.join(';'), async () => { for (const s of SQL) await env.DB.prepare(s).run(); });
  await ensureApi(env);
}
export async function pruneSiteApi(env, now) {
  await ensure(env);
  await env.DB.prepare('DELETE FROM site_api_log WHERE at<?').bind(now - 30 * DAY).run();
}
const noNulls = a => a && typeof a === 'object' && !Array.isArray(a) ? Object.fromEntries(Object.entries(a).filter(([, v]) => v != null)) : a;
const active = s => s && (s.status == null || s.status === 'active');
const operations = s => JSON.parse(s.manifest_json).operations;
const allowed = async (env, u) => u && !u.banned && await dexAllowed(env, u, await planOf(env, u));
const config = (db, id) => db.prepare('SELECT "on",per_min,per_day,origin_lock FROM site_api_cfg WHERE site_id=?').bind(id).first();
const opKey = (id, op) => id + ':' + op;
async function specsFor(db, uid, id, enabledOnly) {
  const rows = (await db.prepare('SELECT * FROM dex_specs WHERE user_id=? ORDER BY id').bind(uid).all()).results;
  const grants = new Set((await db.prepare('SELECT spec_id,op_id FROM site_api_ops WHERE site_id=?').bind(id).all()).results.map(g => opKey(g.spec_id, g.op_id)));
  return rows.filter(active).map(s => ({ id: s.id, name: s.name, operations: operations(s).flatMap(o => {
    const enabled = grants.has(opKey(s.id, o.id));
    if (enabledOnly && !enabled) return [];
    return [enabledOnly ? { id: o.id, params: paramNames(o.schema), ...(o.returns ? { returns: o.returns } : {}) } : { id: o.id, example: example(o.schema), method: o.method, path: o.path, enabled }];
  }) })).filter(s => s.operations.length);
}
function example(s) {
  if (s.properties) return Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, example(v)]));
  return s.items ? [example(s.items)] : s.type === 'string' ? '...' : s.type === 'boolean' ? false : s.minimum ?? 1;
}
// ส่งแค่ชื่อพารามิเตอร์ ไม่แนบตัวอย่าง ค่าเริ่มต้น หรือคำอธิบายจากสเปก
function paramNames(schema, prefix = '') {
  return Object.entries(schema.properties || {}).flatMap(([k, v]) => {
    const name = prefix + k;
    return v.properties ? paramNames(v, name + '.') : [name];
  });
}
export async function siteOps(env, uid, site, revision, project) {
  if (revision) site = await env.DB.prepare('SELECT id FROM sites WHERE user_id=? AND dex_task=?').bind(uid, revision).first();
  else if (!site && project) site = await env.DB.prepare("SELECT id FROM sites WHERE user_id=? AND src='project' AND src_id=? AND status='live' ORDER BY id LIMIT 1").bind(uid, project).first();
  if (!site) return '';
  await ensure(env);
  if (!(await config(env.DB, site.id))?.on) return '';
  return JSON.stringify(await specsFor(env.DB, uid, site.id, true));
}

// API ที่ Dex ตัวนี้เชื่อมไว้ (ยังไม่มีเว็บ): บอกโมเดลแค่เลข ชื่อ operation และชื่อพารามิเตอร์ ให้เขียน kyber.api ได้ถูกตั้งแต่ครั้งแรก
export async function dexApiOps(env, uid, ids) {
  ids = (Array.isArray(ids) ? ids : []).filter(Number.isSafeInteger).slice(0, 5);
  if (!ids.length) return '';
  await ensure(env);
  const rows = (await env.DB.prepare(`SELECT * FROM dex_specs WHERE user_id=? AND id IN (${ids.map(() => '?').join(',')}) ORDER BY id`).bind(uid, ...ids).all()).results.filter(active);
  return rows.length ? JSON.stringify(rows.map(s => ({ id: s.id, name: s.name, operations: operations(s).map(o => ({ id: o.id, method: o.method, params: paramNames(o.schema), ...(o.returns ? { returns: o.returns } : {}) })) }))) : '';
}

// sitesApi ตรวจเจ้าของเว็บก่อนเข้าเสมอ
export async function siteApiOwner(req, env, u, site, M, sub) {
  if (site.user_id !== u.id || !await allowed(env, u)) return err('Unavailable', 403);
  const db = env.DB, id = site.id;
  await ensure(env);
  if (sub === '/apis/log') {
    if (M !== 'GET') return err('Use GET', 405);
    return json((await db.prepare('SELECT at,spec_id,op_id,status,ms FROM site_api_log WHERE site_id=? ORDER BY at DESC,rowid DESC LIMIT 50').bind(id).all()).results);
  }
  if (M === 'GET') {
    const cfg = await config(db, id) || { on: 0, per_min: 30, per_day: 1000, origin_lock: 1 };
    const usage = (await db.prepare('SELECT spec_id,op_id,COUNT(*) calls,SUM(CASE WHEN status BETWEEN 200 AND 299 THEN 0 ELSE 1 END) errors FROM site_api_log WHERE site_id=? AND at>=? GROUP BY spec_id,op_id').bind(id, Date.now() - 7 * DAY).all()).results;
    return json({ cfg, specs: await specsFor(db, u.id, id, false), usage });
  }
  if (M !== 'POST') return err('Use GET or POST', 405);
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object' || Array.isArray(b)) return err('Invalid settings');
  if (b.stop_all === true) {
    await db.batch([
      db.prepare('INSERT INTO site_api_cfg(site_id,"on") VALUES (?,0) ON CONFLICT(site_id) DO UPDATE SET "on"=0').bind(id),
      db.prepare('DELETE FROM site_api_ops WHERE site_id=?').bind(id)
    ]);
  } else if ('enabled' in b) {
    if (!Number.isSafeInteger(b.spec_id) || typeof b.op_id !== 'string' || typeof b.enabled !== 'boolean') return err('Invalid operation');
    const s = await db.prepare('SELECT * FROM dex_specs WHERE id=? AND user_id=?').bind(b.spec_id, u.id).first();
    if (!active(s) || !operations(s).some(o => o.id === b.op_id)) return err('Operation unavailable', 403);
    if (b.enabled) await db.prepare('INSERT OR IGNORE INTO site_api_ops VALUES (?,?,?,?)').bind(id, s.id, b.op_id, Date.now()).run();
    else await db.prepare('DELETE FROM site_api_ops WHERE site_id=? AND spec_id=? AND op_id=?').bind(id, s.id, b.op_id).run();
  } else {
    const keys = ['on', 'origin_lock', 'per_min', 'per_day'].filter(k => Object.hasOwn(b, k));
    if (!keys.length || keys.some(k => k.startsWith('per_') ? !Number.isSafeInteger(b[k]) || b[k] < 1 || b[k] > (k === 'per_min' ? 600 : 100000) : ![0, 1, true, false].includes(b[k]))) return err('Invalid settings');
    const cols = keys.map(k => '"' + k + '"');
    await db.prepare(`INSERT INTO site_api_cfg(site_id,${cols}) VALUES (?${',?'.repeat(keys.length)}) ON CONFLICT(site_id) DO UPDATE SET ${cols.map(c => c + '=excluded.' + c)}`).bind(id, ...keys.map(k => +b[k])).run();
  }
  return json({ ok: true });
}

// เว็บ Kyber Site อยู่ใน sandbox: Origin เป็น null และเบราว์เซอร์ไม่ส่ง Referer มาเลย จึงแยกเว็บใน Kyber ออกจากกันในเบราว์เซอร์ไม่ได้
// สิ่งที่กันได้: เว็บภายนอก (Origin จริงที่ไม่ใช่ Kyber) และ Referer ที่ชี้เว็บอื่น · ที่เหลือคุมด้วยลิมิตต่อ IP/นาที/วัน
function ownOrigin(req, slug) {
  const origin = req.headers.get('origin'), ref = req.headers.get('referer'), host = new URL(req.url).origin;
  if (origin === null) return false;
  if (origin !== 'null' && origin !== host) return false;
  if (!ref) return true;
  try { const r = new URL(ref); return r.origin === host && (r.pathname === '/' || r.pathname.startsWith('/s/' + slug + '/')); } catch { return false; }
}
// จำกัดก่อนแปลง JSON แม้ไม่มี Content-Length
async function readArgs(req) {
  const reader = req.body?.getReader(), decoder = new TextDecoder();
  if (!reader) return null;
  let bytes = 0, text = '';
  for (;;) {
    const { value, done } = await reader.read(); if (done) break;
    bytes += value.length;
    if (bytes > 65536) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}
export async function siteProxy(req, env, id, slug, rest, cors, { ctx, send } = {}) {
  const start = Date.now(), db = env.DB, fail = status => json({ ok: false, status, data: null, error: 'API request failed' }, status, cors);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return fail(405);
  const m = rest.match(/^\/__api\/(\d+)\/([a-zA-Z0-9_]{1,48})$/);
  if (!m || !Number.isSafeInteger(+m[1])) return fail(404);
  const spec = +m[1], op = m[2];
  let status = 500;
  const deny = code => fail(status = code);
  try {
    await ensure(env);
    const cfg = await db.prepare('SELECT c.*,s.user_id,s.title FROM sites s JOIN site_api_cfg c ON c.site_id=s.id WHERE s.id=? AND s.slug=? AND s.status=\'live\' AND s.ver>0 AND c."on"=1').bind(id, slug).first();
    if (!cfg) return deny(403);
    const s = await db.prepare('SELECT d.* FROM site_api_ops g JOIN dex_specs d ON d.id=g.spec_id WHERE g.site_id=? AND g.spec_id=? AND g.op_id=? AND d.user_id=?').bind(id, spec, op, cfg.user_id).first();
    if (!active(s)) return deny(403);
    const operation = operations(s).find(o => o.id === op);
    if (!operation || (cfg.origin_lock && !ownOrigin(req, slug))) return deny(403);
    const owner = await db.prepare('SELECT * FROM users WHERE id=?').bind(cfg.user_id).first();
    if (!await allowed(env, owner)) return deny(403);
    if (await limited(env, `siteapi:${id}:ip:${ip(req, env)}`, Math.min(10, cfg.per_min), 6e4) ||
        await limited(env, `siteapi:${id}:min`, cfg.per_min, 6e4) ||
        await limited(env, `siteapi:${id}:day`, cfg.per_day, DAY)) return deny(429);
    const args = noNulls(await readArgs(req).catch(() => null)); // เว็บมักส่ง {category:null} แทนการไม่ใส่ ให้นับเป็นไม่ใส่
    if (validate(operation.schema, args)) return deny(400);
    const result = await invoke(env, s, operation, args, { site: true }).catch(() => null);
    if (!result?.http) return deny(502);
    status = result.http;
    if (result.ok && operation.method !== 'GET') {
      const push = notify(env, owner.id, 'site_write', { siteId: id, siteTitle: cfg.title, op }, send);
      if (ctx?.waitUntil) ctx.waitUntil(push); else await push; // ไม่ให้เวลาส่ง push รวมในเวลาเรียก API
    }
    return json({ ok: result.ok, status, data: result.data }, 200, cors);
  } catch { return deny(500); }
  finally {
    await db.prepare('INSERT INTO site_api_log VALUES (?,?,?,?,?,?)').bind(id, spec, op, status, Date.now() - start, start).run().catch(() => {});
  }
}
