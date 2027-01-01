// ---------- ตัวอย่างผลงานของหน้าวิดีโอและรูป (แอดมินเพิ่ม แก้ และลบเองในหลังบ้าน แท็บ "วิดีโอและรูป") ----------
// ตาราง media_shows = ข้อมูลของแต่ละชิ้น · ไฟล์อยู่ใน R2: show/<token>/full ไฟล์เต็ม, /p<เลข> ภาพปก (JPEG), /light คลิปเบาไม่มีเสียงไว้เล่นเองบนหน้า
// ไฟล์มาได้สองทาง: ส่งจากเครื่อง หรือเลือกจากงานที่แอดมินคนนั้นสร้างเอง · ห้ามหยิบงานของลูกค้า
// ยังไม่เปิดขาย (settings.studio_on) = เห็นเฉพาะแอดมิน ทั้งข้อมูลและตัวไฟล์ · token สุ่มต่อชิ้น ไฟล์ใต้ token จึงไม่เปลี่ยน (เปลี่ยนภาพปก = เลขใหม่)
import { err, getUser, json, rand, schemaOnce } from './core.js';
import { getSetting } from './billing.js';
import { ensureVideos, fileKey } from './video.js';
import { cleanMedia, providers } from './provider.js';

const TABLE = 'CREATE TABLE IF NOT EXISTS media_shows (id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL UNIQUE, kind TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL, secs REAL, poster INTEGER NOT NULL DEFAULT 1, light INTEGER NOT NULL DEFAULT 0, title TEXT, title_en TEXT, model TEXT, prompt TEXT, home INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)';
export const ensureShows = env => schemaOnce(env, 'shows', TABLE, () => env.DB.prepare(TABLE).run());

export const SHOW_MAX = 60, CLIP_MB = 38, PIC_MB = 12, LIGHT_S = 8; // คำขอทั้งก้อนรับได้ 40 MB (src/worker.js)
const SIZE = 1e6, POSTER_MAX = 2e6;
const at = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n));
/** ชนิดไฟล์จากเนื้อไฟล์จริง ไม่เชื่อชื่อหรือชนิดที่ส่งมา · HEIC/AVIF ใช้กล่องแบบ MP4 เหมือนกัน เบราว์เซอร์ส่วนหนึ่งเปิดไม่ได้ จึงไม่รับ */
export function sniff(b) {
  if (b.length < 16) return '';
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (at(b, 0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (at(b, 0, 4) === 'RIFF' && at(b, 8, 4) === 'WEBP') return 'image/webp';
  return at(b, 4, 4) === 'ftyp' && !/^(hei|hev|mif|msf|avi)/.test(at(b, 8, 4)) ? 'video/mp4' : '';
}
const key = (token, part) => `show/${token}/${part}`, url = (token, part) => `/show/${token}/${part}`;
const text = (v, n) => String(v ?? '').replace(/\r/g, '').trim().slice(0, n) || null;
const fields = b => ({ title: text(b.title, 80), title_en: text(b.title_en, 80), model: text(b.model, 60), prompt: text(b.prompt, 4000) });
const size = v => { const n = Math.round(+v); return n >= 16 && n <= 16384 ? n : 0; };

/** สิ่งที่หน้าเว็บใช้ (ทุกคนเห็นได้) */
const view = s => ({ id: s.id, kind: s.kind, w: s.w, h: s.h, secs: s.secs, title: s.title, title_en: s.title_en, model: s.model, prompt: s.prompt, url: url(s.token, 'full'), poster: url(s.token, 'p' + s.poster), light: s.light ? url(s.token, 'light') : null });
export const isOpen = async env => (await getSetting(env, 'studio_on')) === '1';
export async function showList(env, home = false) {
  await ensureShows(env); return (await env.DB.prepare(`SELECT * FROM media_shows WHERE active=1${home ? ' AND home=1' : ''} ORDER BY sort,id LIMIT ${home ? 6 : SHOW_MAX}`).all()).results.map(view);
}
/** ชุดที่เลือกให้ขึ้นหน้าแรก · ยังไม่เปิดขาย = ไม่มี (แนบไปกับ /api/pricing หน้าแรกจึงไม่ต้องขอเพิ่ม) */
export const homeShows = async env => (await isOpen(env) ? showList(env, true) : []);

// ── ไฟล์: /show/<token>/<full|p1|light> · รับ Range (Safari เล่นคลิปไม่ได้ถ้าไม่มี) ──
export async function showFile(req, env, path) {
  const m = /^\/show\/([0-9a-f]{24})\/(full|light|p\d{1,4})$/.exec(path), no = () => new Response('not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  if (!m || !env.SLIPS || !['GET', 'HEAD'].includes(req.method)) return no();
  await ensureShows(env); const s = await env.DB.prepare('SELECT * FROM media_shows WHERE token=?').bind(m[1]).first(); if (!s) return no();
  const open = !!s.active && await isOpen(env); if (!open && (await getUser(req, env))?.role !== 'admin') return no();
  const o = await env.SLIPS.get(key(m[1], m[2]), { range: req.headers }).catch(() => null); if (!o) return no();
  const h = { 'content-type': m[2] === 'full' ? s.mime : m[2] === 'light' ? 'video/mp4' : 'image/jpeg', 'accept-ranges': 'bytes', 'cache-control': open ? 'public, max-age=86400' : 'private, no-store', 'x-content-type-options': 'nosniff' };
  if (o.httpEtag) h.etag = o.httpEtag;
  const part = req.headers.get('range') && o.range && o.size && o.range.length !== o.size;
  if (part) { const off = o.range.offset ?? o.size - o.range.suffix, len = o.range.length ?? o.range.suffix ?? o.size - off; h['content-range'] = `bytes ${off}-${off + len - 1}/${o.size}`; h['content-length'] = String(len); } else if (o.size) h['content-length'] = String(o.size);
  return new Response(req.method === 'HEAD' ? null : o.body, { status: part ? 206 : 200, headers: h });
}

/** หัวของหน้า /studio สำหรับ Google และรูปตอนแชร์ลิงก์ · ?show=เลข = รูปกับชื่อของชิ้นนั้น */
export async function showHead(env, u, res) {
  if (typeof HTMLRewriter === 'undefined' || !res.ok || !await isOpen(env)) return res;
  const list = await showList(env).catch(() => []), want = +u.searchParams.get('show'), one = list.find(s => s.id === want), s = one || list[0], set = v => ({ element(e) { e.setAttribute('content', v); } });
  let r = new HTMLRewriter().on('meta[name="robots"]', { element(e) { e.remove(); } });
  if (s) r = r.on('meta[property="og:image"]', set(u.origin + s.poster)).on('meta[name="twitter:image"]', set(u.origin + s.poster));
  if (one) { const t = `${one.title || (one.kind === 'video' ? 'คลิปที่สร้างด้วย Kyber' : 'รูปที่สร้างด้วย Kyber')} · Kyber`; r = r.on('title', { element(e) { e.setInnerContent(t); } }).on('meta[property="og:title"]', set(t)).on('meta[name="twitter:title"]', set(t)).on('meta[property="og:url"]', set(`${u.origin}/studio?show=${one.id}`)); }
  return r.transform(res);
}

// ── หลังบ้าน: /api/admin/media/shows ──
const buf = async f => (f && typeof f !== 'string' && f.size ? new Uint8Array(await f.arrayBuffer()) : null);
const jpg = b => (b && b.length <= POSTER_MAX && sniff(b) === 'image/jpeg' ? b : null), posterOf = async f => jpg(await buf(f));
export async function showsAdmin(req, env, path, M, me, audit) {
  await ensureShows(env); const DB = env.DB, all = async () => (await DB.prepare('SELECT * FROM media_shows ORDER BY sort,id').all()).results;
  const m = /^\/api\/admin\/media\/shows(?:\/(\d+|order)(?:\/(light|poster))?)?$/.exec(path); if (!m) return err('not found', 404);
  if (!m[1] && M === 'GET') return json({ items: (await all()).map(s => ({ ...view(s), bytes: s.bytes, home: !!s.home, active: !!s.active })), max: SHOW_MAX, clip_mb: CLIP_MB, pic_mb: PIC_MB, can_light: !!env.MEDIA, on: await isOpen(env) });
  if (!env.SLIPS) return err('ยังไม่มีที่เก็บไฟล์');
  if (!m[1] && M === 'POST') { // เพิ่มหนึ่งชิ้น: จากเครื่อง = เนื้อคำขอเป็นภาพปกต่อด้วยไฟล์ (?poster=ความยาวภาพปก) ก้อนเดียวไม่ผ่าน multipart เพราะคลิปใหญ่จะถูกคัดลอกหลายชุดจนเกินหน่วยความจำของ Worker · จากคลัง = ฟอร์ม from + poster
    const raw = /^application\/octet-stream/.test(req.headers.get('content-type') || ''), q = new URL(req.url).searchParams, f = raw ? q : await req.formData().catch(() => null), body = raw ? new Uint8Array(await req.arrayBuffer()) : null, cut = raw ? Math.max(0, Math.floor(+q.get('poster')) || 0) : 0; if (!f) return err('อ่านไฟล์ไม่ได้');
    const n = await DB.prepare('SELECT COUNT(*) n, COALESCE(MAX(sort),0) s FROM media_shows').first(); if (n.n >= SHOW_MAX) return err(`มีครบ ${SHOW_MAX} ชิ้นแล้ว ลบของเก่าก่อน`);
    const v = Object.fromEntries([...f.entries()].filter(([, x]) => typeof x === 'string')), from = Math.floor(+v.from) || 0; let b = null, row = fields(v), secs = +v.secs || null;
    if (from) {
      await ensureVideos(env); const w = await DB.prepare("SELECT * FROM videos WHERE id=? AND user_id=? AND status='done' AND COALESCE(adult,0)=0 AND COALESCE(kind,'video')<>'model'").bind(from, me.id).first(); if (!w) return err('ไม่พบงานนี้ในคลังของคุณ', 404);
      const o = await env.SLIPS.get(fileKey(w)); if (!o) return err('ไม่พบไฟล์ของงานนี้', 404); b = new Uint8Array(await new Response(o.body).arrayBuffer());
      row = { ...row, prompt: row.prompt || text(w.prompt, 4000) }; if (w.kind !== 'image') secs ||= w.duration;
    } else b = body?.subarray(cut) || null;
    const mime = b ? sniff(b) : ''; if (!mime) return err('ใช้ได้เฉพาะคลิป MP4 และรูป JPG PNG WebP');
    const clip = mime === 'video/mp4', cap = clip ? CLIP_MB : PIC_MB; if (b.length > cap * SIZE) return err(`ไฟล์ใหญ่เกิน ${cap} MB`, 413);
    const w = size(v.w), h = size(v.h), poster = raw ? jpg(body.subarray(0, cut)) : await posterOf(f.get('poster')); if (!w || !h) return err('อ่านขนาดภาพไม่ได้'); if (!poster) return err('ทำภาพปกไม่สำเร็จ ลองไฟล์อื่น');
    await providers(env); const c = cleanMedia(b); if (c.left) return err('ไฟล์นี้มีข้อมูลของผู้ให้บริการฝังอยู่และล้างออกไม่ได้ ใช้ไฟล์อื่นแทน', 422); // ชื่อผู้ให้บริการต้องไม่ถึงลูกค้า
    const token = rand(12); await Promise.all([env.SLIPS.put(key(token, 'full'), c.bytes, { httpMetadata: { contentType: mime } }), env.SLIPS.put(key(token, 'p1'), poster, { httpMetadata: { contentType: 'image/jpeg' } })]);
    const r = await DB.prepare('INSERT INTO media_shows (token,kind,mime,bytes,w,h,secs,title,title_en,model,prompt,sort,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *')
      .bind(token, clip ? 'video' : 'image', mime, c.bytes.length, w, h, clip ? Math.round(Math.min(600, secs || 0) * 10) / 10 || null : null, row.title, row.title_en, row.model, row.prompt, n.s + 1, Date.now()).first();
    await audit('add media sample', { id: r.id, kind: r.kind, from: from || null }); return json({ ok: true, id: r.id, kind: r.kind });
  }
  if (m[1] === 'order' && M === 'POST') {
    const ids = (await req.json().catch(() => ({}))).ids, have = await all(); if (!Array.isArray(ids) || ids.length !== have.length || new Set(ids).size !== ids.length || !ids.every(i => have.some(s => s.id === i))) return err('รายการเปลี่ยนไปแล้ว โหลดหน้าใหม่ก่อน', 409);
    if (ids.length) await DB.batch(ids.map((id, i) => DB.prepare('UPDATE media_shows SET sort=? WHERE id=?').bind(i + 1, id))); return json({ ok: true });
  }
  const s = await DB.prepare('SELECT * FROM media_shows WHERE id=?').bind(+m[1] || 0).first(); if (!s) return err('ไม่พบตัวอย่างนี้', 404);
  if (m[2] === 'poster' && M === 'POST') {
    const f = await req.formData().catch(() => null), b = await posterOf(f?.get('poster')); if (!b) return err('ทำภาพปกไม่สำเร็จ ลองใหม่');
    await env.SLIPS.put(key(s.token, 'p' + (s.poster + 1)), b, { httpMetadata: { contentType: 'image/jpeg' } }); await DB.prepare('UPDATE media_shows SET poster=poster+1 WHERE id=?').bind(s.id).run();
    await env.SLIPS.delete(key(s.token, 'p' + s.poster)).catch(() => {}); return json({ ok: true, poster: url(s.token, 'p' + (s.poster + 1)) });
  }
  if (m[2] === 'light' && M === 'POST') { // คลิปเบาที่เล่นเองบนหน้า: ไม่มีเสียง ด้านยาว 640 ไม่เกิน 8 วินาที · ทำไม่ได้ = หน้าเว็บโชว์ภาพปกแทน ไม่โหลดไฟล์เต็มเอง
    if (s.kind !== 'video') return json({ ok: true, light: false }); if (!env.MEDIA) return json({ ok: true, light: false });
    try {
      const o = await env.SLIPS.get(key(s.token, 'full')), r = await env.MEDIA.input(o.body).transform({ width: 640, height: 640, fit: 'scale-down' }).output({ mode: 'video', time: '0s', duration: Math.max(1, Math.min(LIGHT_S, Math.floor(s.secs || LIGHT_S))) + 's', audio: false }).response(), b = new Uint8Array(await r.arrayBuffer());
      if (!r.ok || sniff(b) !== 'video/mp4') throw new Error('bad output'); await env.SLIPS.put(key(s.token, 'light'), b, { httpMetadata: { contentType: 'video/mp4' } });
      await DB.prepare('UPDATE media_shows SET light=1 WHERE id=?').bind(s.id).run(); return json({ ok: true, light: true });
    } catch (e) { console.log('show light', e.message); return json({ ok: true, light: false }); }
  }
  if (!m[2] && M === 'PUT') {
    const b = await req.json().catch(() => ({})), f = fields({ ...s, ...b }), flag = (k, d) => (k in b ? (b[k] ? 1 : 0) : d); // ส่งมาเฉพาะช่องที่แก้
    await DB.prepare('UPDATE media_shows SET title=?,title_en=?,model=?,prompt=?,home=?,active=? WHERE id=?').bind(f.title, f.title_en, f.model, f.prompt, flag('home', s.home), flag('active', s.active), s.id).run();
    await audit('update media sample', { id: s.id }); return json({ ok: true });
  }
  if (!m[2] && M === 'DELETE') {
    await DB.prepare('DELETE FROM media_shows WHERE id=?').bind(s.id).run(); await env.SLIPS.delete(['full', 'light', 'p' + s.poster].map(p => key(s.token, p))).catch(() => {});
    await audit('delete media sample', { id: s.id, title: s.title }); return json({ ok: true });
  }
  return err('method', 405);
}
