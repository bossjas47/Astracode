import { safeUrl } from './dexwatch.js';
import { json, limited } from './core.js';

export function fail(field, status = 400, detail = {}) {
  throw Object.assign(new Error(field), { studio: { error: field, field, ...detail }, status });
}

export async function bounded(req, limit = 131072) {
  if (+req.headers.get('content-length') > limit) fail('body', 413);
  const reader = req.body?.getReader(), chunks = [];
  let size = 0;
  if (!reader) fail('body');
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); fail('body', 413); }
    chunks.push(value);
  }
  return new Blob(chunks, { type: req.headers.get('content-type') || '' });
}

export async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join('');
}

function avatar(buf) {
  const d = new DataView(buf), b = new Uint8Array(buf);
  const tag = (i, n = 4) => String.fromCharCode(...b.slice(i, i + n));
  const check = (type, w, h) => {
    if (!w || !h || w > 1024 || h > 1024) fail('dimensions');
    return 'image/' + type;
  };
  if (b.length >= 33 && tag(0, 8) === '\x89PNG\r\n\x1a\n' && d.getUint32(8) === 13 && tag(12) === 'IHDR')
    return check('png', d.getUint32(16), d.getUint32(20));
  if (b[0] === 255 && b[1] === 216) {
    for (let i = 2; i + 9 < b.length && b[i] === 255;) {
      const marker = b[i + 1], len = d.getUint16(i + 2);
      if (len < 2 || i + 2 + len > b.length || marker === 218) break;
      if ([192, 193, 194].includes(marker) && len >= 8) return check('jpeg', d.getUint16(i + 7), d.getUint16(i + 5));
      i += 2 + len;
    }
  }
  if (b.length >= 30 && tag(0) === 'RIFF' && tag(8) === 'WEBP' && d.getUint32(4, true) + 8 === b.length) {
    if (tag(12) === 'VP8X') return check('webp', 1 + (d.getUint32(24, true) & 0xffffff), 1 + (d.getUint32(26, true) >>> 8));
    if (tag(12) === 'VP8L' && b[20] === 47) return check('webp', 1 + (d.getUint16(21, true) & 16383), 1 + ((d.getUint32(21, true) >>> 14) & 16383));
    if (tag(12) === 'VP8 ' && tag(23, 3) === '\x9d\x01\x2a') return check('webp', d.getUint16(26, true) & 16383, d.getUint16(28, true) & 16383);
  }
  fail('avatar');
}

export async function asset(env, uid, id, purpose, dexId) {
  if (typeof id !== 'string') fail('file');
  const f = await env.DB.prepare('SELECT * FROM dex_files WHERE user_id=? AND id=? AND at>0').bind(uid, id).first();
  if (!f || (purpose && (purpose !== f.purpose || (f.dex_id != null && f.dex_id !== dexId)))) fail('file', 404, { missing: id });
  return f;
}

export async function purge(env, f) {
  await env.SLIPS.delete(f.r2_key);
  await env.DB.prepare('DELETE FROM dex_files WHERE user_id=? AND id=? AND at=0').bind(f.user_id, f.id).run();
}

export async function cleanup(env, now) {
  await env.DB.prepare('DELETE FROM dex_drafts WHERE expires<=?').bind(now).run();
  if (!env.SLIPS) return;
  const stale = await env.DB.prepare('UPDATE dex_files SET at=0 WHERE id IN (SELECT id FROM dex_files WHERE dex_id IS NULL AND at<? ORDER BY at LIMIT 30) RETURNING *').bind(now - 864e5).all();
  for (const f of stale.results) await purge(env, f).catch(() => {});
}

export async function files(req, env, u, id, detach) {
  if (!env.SLIPS) fail('storage', 503);
  if (id) {
    const f = await asset(env, u.id, id);
    if (req.method === 'DELETE') {
      await detach(f);
      await purge(env, f);
      return json({ ok: true });
    }
    if (req.method !== 'GET') fail('method', 405);
    const blob = await env.SLIPS.get(f.r2_key);
    if (!blob) fail('file', 404);
    return new Response(blob.body ?? await blob.arrayBuffer(), { headers: {
      'content-type': f.mime, 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store',
      'content-disposition': f.purpose === 'avatar' ? 'inline' : "attachment; filename*=UTF-8''" + encodeURIComponent(f.name)
    } });
  }
  if (req.method !== 'POST') fail('method', 405);
  if (await limited(env, 'dexfile:' + u.id, 20, 60000)) fail('uploads', 429);
  const data = await new Response(await bounded(req, 1048576 + 8192), { headers: req.headers }).formData().catch(() => fail('file'));
  const purpose = data.get('purpose'), file = data.get('file');
  if ([...data.keys()].length !== 2 || !['knowledge', 'avatar'].includes(purpose) || !file?.size) fail('file');
  const bytes = file.size, name = file.name.replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(-120);
  if (bytes > (purpose === 'avatar' ? 1048576 : 262144)) fail('file', 413);
  const buf = await file.arrayBuffer();
  let mime = 'text/plain; charset=utf-8';
  if (purpose === 'avatar') mime = avatar(buf);
  else {
    if (!/\.(txt|md|csv)$/i.test(name) || new Uint8Array(buf).includes(0)) fail('knowledge');
    try { new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { fail('knowledge'); }
  }
  id = crypto.randomUUID();
  const key = 'dex/' + u.id + '/' + id;
  await env.SLIPS.put(key, buf);
  const row = await env.DB.prepare(`INSERT INTO dex_files(id,user_id,purpose,r2_key,mime,bytes,sha256,name,at)
    SELECT ?,?,?,?,?,?,?,?,? WHERE ?='avatar' OR (SELECT COUNT(*) FROM dex_files WHERE user_id=? AND purpose='knowledge' AND at>0)<10 RETURNING id`)
    .bind(id, u.id, purpose, key, mime, bytes, await digest(buf), name, Date.now(), purpose, u.id).first()
    .catch(async e => { await env.SLIPS.delete(key); throw e; });
  if (!row) { await env.SLIPS.delete(key); fail('files'); }
  return json({ id, name, bytes }, 201);
}

// Studio never follows redirects or opens URLs embedded in other context.
export async function readDexPage(value) {
  const url = safeUrl(value);
  if (!url || url.protocol !== 'https:') return null;
  try {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
    if (!response.ok || !/^(text\/|application\/json)/i.test(response.headers.get('content-type'))) return null;
    const body = await bounded(response, 400 * 1024);
    const text = (await body.text()).replace(/<[^>]{1,1024}>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 3000);
    return { url: url.href, title: url.hostname, text };
  } catch { return null; }
}
