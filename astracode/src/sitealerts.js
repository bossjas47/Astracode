import { schemaOnce } from './core.js';
import { looksSecret } from './dexvault.js';

const schema = 'CREATE TABLE IF NOT EXISTS site_api_alerts(site_id INTEGER PRIMARY KEY, sent_at INTEGER NOT NULL, pending INTEGER NOT NULL DEFAULT 0, extra INTEGER NOT NULL DEFAULT 0)';

// จองรอบและย้ายยอดที่พักไว้ในคำสั่งเดียว กันหลาย Worker ส่งพร้อมกัน
export async function siteAlert(env, siteId, name, op, now, capped) {
  await schemaOnce(env, 'sitealerts', schema, () => env.DB.prepare(schema).run());
  const r = await env.DB.prepare(`INSERT INTO site_api_alerts(site_id,sent_at) VALUES (?,?)
    ON CONFLICT(site_id) DO UPDATE SET
      extra=CASE WHEN excluded.sent_at-sent_at>=60000 THEN pending ELSE 0 END,
      pending=CASE WHEN excluded.sent_at-sent_at>=60000 THEN 0 ELSE pending+1 END,
      sent_at=CASE WHEN excluded.sent_at-sent_at>=60000 THEN excluded.sent_at ELSE sent_at END
    RETURNING pending,extra`).bind(siteId, now).first();
  if (r.pending) return;
  // โควตารวมเต็ม เก็บยอดไว้แจ้งรอบถัดไป
  if (await capped()) {
    await env.DB.prepare('UPDATE site_api_alerts SET pending=pending+? WHERE site_id=?').bind(r.extra + 1, siteId).run();
    return;
  }
  return { title: `New ${looksSecret(op).length ? 'write' : op} on ${looksSecret(name).length ? 'your site' : name}`.slice(0, 80),
    body: new Date(now).toISOString() + (r.extra ? ' and ' + r.extra + ' more' : ''), url: '/sites#apis-' + siteId };
}
