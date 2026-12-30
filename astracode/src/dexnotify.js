// รวมโควตา push ทุกชนิดไว้ต่อคน · นับแยกชนิดเพื่อทิ้งยอดที่ผู้ใช้ปิดระหว่างพัก
import { BKK, err, json, limited, schemaOnce } from './core.js';
import { siteAlert } from './sitealerts.js';
import { sendPush } from './push.js';

const schema = 'CREATE TABLE IF NOT EXISTS dex_prefs(user_id INTEGER PRIMARY KEY, approvals INTEGER DEFAULT 1, finished INTEGER DEFAULT 1, failed INTEGER DEFAULT 1, quiet_from INTEGER, quiet_to INTEGER, updated_at INTEGER, held_approvals INTEGER DEFAULT 0, held_finished INTEGER DEFAULT 0, held_failed INTEGER DEFAULT 0, site_write INTEGER DEFAULT 1, held_site_write INTEGER DEFAULT 0)';
const ensure = env => schemaOnce(env, 'dexnotify', schema, () => env.DB.prepare(schema).run());
const defaults = { approvals: 1, finished: 1, failed: 1, site_write: 1, quiet_from: null, quiet_to: null };
const kinds = ['approvals','finished','failed','site_write'];
async function prefs(env, uid) {
  await ensure(env);
  return await env.DB.prepare('SELECT approvals,finished,failed,site_write,quiet_from,quiet_to FROM dex_prefs WHERE user_id=?').bind(uid).first() || defaults;
}
function quiet({ quiet_from: a, quiet_to: b }, now) {
  const h = new Date(now + BKK).getUTCHours();
  return a != null && b != null && (a <= b ? h >= a && h < b : h >= a || h < b);
}
const capped = (env, uid) => limited(env, 'dexpush:' + uid, 8, 3600e3);

export async function notify(env, uid, kind, { title, body, itemId, dexId, taskId, sev, siteId, siteTitle, op }, send = sendPush, now = Date.now()) {
  try {
    const p = await prefs(env, uid), key = kinds.includes(kind) ? kind : 'approvals';
    if (!p[key]) return;
    if (quiet(p, now) && !(kind === 'approval' && ['urgent','security'].includes(sev))) {
      await env.DB.prepare(`UPDATE dex_prefs SET held_${key}=held_${key}+1 WHERE user_id=?`).bind(uid).run();
      return;
    }
    if (kind === 'site_write') {
      const msg = await siteAlert(env, siteId, siteTitle, op, now, () => capped(env, uid));
      if (msg) await send(env, uid, msg);
      return;
    }
    if (await capped(env, uid)) return;
    const url = itemId ? '/dex?item=' + itemId : dexId ? '/dex?id=' + dexId + (taskId ? '&task=' + taskId : '') : '/dex?tab=Tasks';
    await send(env, uid, { title: String(title).slice(0, 80), body: String(body || '').slice(0, 140), url, kind: ['finished', 'failed'].includes(kind) ? 'job_done' : 'needs_you' });
  } catch { console.log('dex push failed'); } // push ล้มเหลวต้องไม่ทำให้งานล้มตาม
}

export async function flushHeld(env, now, userOk, send = sendPush) {
  await ensure(env);
  const total = 'held_approvals+held_finished+held_failed+held_site_write';
  for (const p of (await env.DB.prepare(`SELECT * FROM dex_prefs WHERE ${total}>0`).all()).results) {
    const uid = p.user_id;
    if (quiet(p, now) || !await userOk(uid) || await capped(env, uid)) continue;
    // กัน cron ซ้ำ และไม่ล้างยอดใหม่ที่เพิ่งเข้ามา
    const n = p.held_approvals + p.held_finished + p.held_failed + p.held_site_write;
    if (!await env.DB.prepare(`UPDATE dex_prefs SET held_approvals=0,held_finished=0,held_failed=0,held_site_write=0 WHERE user_id=? AND ${total}=? AND updated_at=? RETURNING user_id`).bind(uid,n,p.updated_at).first()) continue;
    await send(env, uid, { title: 'OpenDex · While you were away', body: `${n} update${n === 1 ? '' : 's'} during quiet hours. ${p.held_site_write ? 'Includes ' + p.held_site_write + ' site API write' + (p.held_site_write === 1 ? '.' : 's.') : 'Review your tasks.'}`, url: p.held_site_write ? '/sites' : '/dex?tab=Tasks', kind: p.held_approvals ? 'needs_you' : 'job_done' });
  }
}

export async function prefsApi(req, env, uid) {
  const p = await prefs(env, uid);
  if (req.method === 'GET') return json(p);
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object' || Array.isArray(b)) return err('Invalid settings', 400);
  const v = { ...p, ...b };
  if (kinds.some(k => ![0,1,true,false].includes(v[k]))) return err('Invalid notification switch', 400);
  const { quiet_from: a, quiet_to: z } = v;
  if (!(a === null && z === null) && ![a,z].every(h => Number.isInteger(h) && h >= 0 && h < 24)) return err('Choose both Bangkok hours or turn both off.', 400);
  await env.DB.prepare(`INSERT INTO dex_prefs(user_id,approvals,finished,failed,site_write,quiet_from,quiet_to,updated_at) VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET approvals=excluded.approvals,finished=excluded.finished,failed=excluded.failed,site_write=excluded.site_write,quiet_from=excluded.quiet_from,quiet_to=excluded.quiet_to,updated_at=excluded.updated_at,
    held_approvals=held_approvals*excluded.approvals,held_finished=held_finished*excluded.finished,held_failed=held_failed*excluded.failed,held_site_write=held_site_write*excluded.site_write`).bind(uid,+v.approvals,+v.finished,+v.failed,+v.site_write,a,z,Date.now()).run();
  return json(await prefs(env, uid));
}

export async function inbox(env, uid) {
  const rows = (await env.DB.prepare(`SELECT i.id,i.dex_id,d.name dex_name,i.title,i.body,i.sev,i.created_at,COALESCE(i.key LIKE 'mem:%',0) remember,COUNT(*) OVER() needs
    FROM dex_items i JOIN dexes d ON d.id=i.dex_id AND d.user_id=i.user_id
    WHERE i.user_id=? AND i.kind='card' AND i.status='new' AND (i.approval_id IS NOT NULL OR i.key LIKE 'publish:%' OR i.key LIKE 'act:%' OR i.key LIKE 'mem:%' OR i.key LIKE 'full:%' OR i.key LIKE 'signin:%')
    ORDER BY i.created_at DESC,i.id DESC LIMIT 30`).bind(uid).all()).results;
  return json({ needs: rows[0]?.needs || 0, items: rows.map(r => { delete r.needs; return r; }) });
}
