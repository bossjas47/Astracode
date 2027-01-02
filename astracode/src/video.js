// ---------- สร้างวิดีโอ (Seedance · ที่อยู่ผู้ให้บริการอยู่ใน settings.providers) ----------
// ลูกค้าจ่ายจากเครดิตต่อคลิป (ตั้งราคาในหลังบ้าน) · สร้างไม่สำเร็จ = คืนเงินอัตโนมัติ · ไฟล์ mp4 เก็บใน R2 (SLIPS) video/<user>/<id>.mp4
// ต้นทุน ~฿37.5 ต่อคลิป 5 วินาที 1080p · key = Secret ตามชื่อในตั้งค่า video_key_name (ค่าเริ่มต้น VIDEO_KEY)
import { err, json, limited, once, plainErr } from './core.js';
import { dayCapHit, getSettings, sideErr } from './billing.js';
import { V1_CORS, monthKey } from './api.js';
import { cleanMedia, providers } from './provider.js';
import { WALL_TOLD, adultRefusal, mediaPost, wallCheck, wallOut, wallSide, withFiles } from './mediawall.js';

export const VIDEO_COST = 37.5;
const TABLE = 'CREATE TABLE IF NOT EXISTS videos (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, prompt TEXT NOT NULL, aspect TEXT NOT NULL, status TEXT NOT NULL, upstream_id TEXT, error TEXT, charged REAL NOT NULL DEFAULT 0, cost REAL NOT NULL DEFAULT 0, checked_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)';
export const ensureVideos = env => once(env, 'videos', async () => {
  await env.DB.batch([env.DB.prepare(TABLE), env.DB.prepare('CREATE INDEX IF NOT EXISTS videos_user ON videos(user_id, id)')]);
  await Promise.all(['chat_id INTEGER', 'duration INTEGER', 'model TEXT', 'kind TEXT', 'adult INTEGER', 'res TEXT', 'mime TEXT', 'src TEXT', 'round INTEGER', 'spec TEXT'].map(c => env.DB.prepare('ALTER TABLE videos ADD COLUMN ' + c).run().catch(() => {})));
});
export const VIDEO_MAX_S = 30, VIDEO_IMGS = 9, VIDEO_AUDIOS = 3;
// เครื่องมือของ AI (แชต / Code / Kyber Harness): สร้างวิดีโอในเซสชันนั้นเลย · ราคาเหมาต่อคลิป (ไม่ขึ้นกับความยาว)
const VIDEO_KIND = '1080p, 4-30 seconds, Seedance', videoCost = price => `Costs ฿${price} per clip from the user's credit, given back automatically if it fails,`;
export const videoToolDef = (price, kind = VIDEO_KIND, cost = videoCost(price)) => ({ type: 'function', function: { name: 'generate_video', description: `Create a video clip (${kind}) when the user asks for a video/clip/animation. ${cost} so only call it when the user clearly wants a video, and at most 2 clips per answer. It takes 1-5 minutes; the clip appears under your answer by itself. Write the prompt in English: subject, action, camera movement, lighting, mood, style.`, parameters: { type: 'object', properties: {
  prompt: { type: 'string', description: 'Detailed English scene description' }, duration: { type: 'integer', description: 'Seconds, 4-30 (default 5)' }, aspect: { type: 'string', enum: ['16:9', '9:16'] },
  use_attached_images: { type: 'boolean', description: 'Use the images the user attached in this message as references (up to 9)' } }, required: ['prompt'] } } });
/** เครื่องมือสร้างสื่อของแชตและ Code · video = นิยามของ generate_video · image = โมเดลรูปที่ generate_image เลือกเพิ่มได้ (codetools.js) */
export async function mediaDefs(env, u) {
  if (!env.SLIPS) return { video: [], image: null }; const S = await import('./studio.js'), T = await S.mediaTools(env, u);
  if (!T) { const v = await videoConf(env); return { video: v.enabled ? [videoToolDef(v.price)] : [], image: null }; }
  return { video: T.video.length ? [{ type: 'function', function: { name: 'generate_video', description: `Create a video clip when the user asks for a video, clip or animation. It takes minutes and appears under your answer by itself. At most 2 clips per answer. ${PAID_BY}\nModels (id: name, length, credit price by size):\n${T.text('video')}\nUse the first model unless the user names one or needs what only another one has (longer, sharper, cheaper, sound). For a character or product that must look the same in the clip, make its picture first and pass that picture in pictures once it is finished. Write the prompt in English: subject, action, camera movement, lighting, mood, style.`,
    parameters: { type: 'object', properties: { prompt: { type: 'string', description: 'Detailed English scene description' }, duration: { type: 'integer', description: 'Seconds' }, ...T.pick('video') }, required: ['prompt'] } } }] : [],
  image: T.image.length ? { text: `${PAID_BY}\nModels (id: name, credit price by size):\n${T.text('image')}`, props: T.pick('image') } : null };
}
const PAID_BY = 'It spends real money: the limit of the user\'s video and picture plan if they have one, otherwise their credit at the prices below; given back by itself if it fails. When the answer says the price must be confirmed, tell the user that price in one sentence, stop there, and call again with confirmed: true only after they say yes.';
export const vidMarker = id => `\n\n[[vid:${id}]]\n`;
// สร้างคลิป: หัก Wallet → ส่งงานให้ผู้ให้บริการ → ไม่สำเร็จคืนเงิน · images/audios = data URL หรือ URL
export async function createVideo(env, u, { prompt, aspect, duration, images = [], audios = [], chat_id = null, said = [], door = 'video' }) {
  const S = await import('./studio.js'); if (S.inUse(await S.studioConf(env), u)) { const r = await S.makeMedia(env, u, { kind: 'video', prompt, aspect, seconds: duration, images, audios, chat_id, said, door }); return { id: r.id, price: r.price, pct: r.pct, name: r.name, balance: r.balance, duration: r.seconds }; } // เปิดขายหน้าสร้างวิดีโอแล้ว: แชต, Code และ API ใช้โมเดล ราคา และแพลนชุดเดียวกัน
  await ensureVideos(env); const c = await videoConf(env), DB = env.DB;
  if (!c.enabled || !env.SLIPS) throw Object.assign(new Error('ยังไม่เปิดระบบสร้างวิดีโอ'), { status: 503 });
  if (await limited(env, 'video:' + u.id, 10, 3600e3)) throw Object.assign(new Error('สร้างวิดีโอถี่เกินไป ลองใหม่ภายหลัง'), { status: 429 });
  if ((await DB.prepare("SELECT COUNT(*) n FROM videos WHERE user_id=? AND status IN ('queued','processing')").bind(u.id).first()).n >= 2) throw Object.assign(new Error('กำลังสร้างอยู่ 2 คลิปแล้ว รอให้เสร็จก่อน'), { status: 429 });
  prompt = String(prompt || '').trim().slice(0, 2000); if (prompt.length < 5) throw Object.assign(new Error('อธิบายฉากที่ต้องการก่อน (มุมกล้อง แสง การเคลื่อนไหว อารมณ์ภาพ)'), { status: 400 });
  aspect = aspect === '9:16' ? '9:16' : '16:9'; duration = Math.min(VIDEO_MAX_S, Math.max(4, Math.round(+duration || 5)));
  images = (Array.isArray(images) ? images : []).filter(x => typeof x === 'string' && /^(data:image\/|https:\/\/)/.test(x)).slice(0, VIDEO_IMGS);
  audios = (Array.isArray(audios) ? audios : []).filter(x => typeof x === 'string' && /^(data:audio\/|https:\/\/)/.test(x)).slice(0, VIDEO_AUDIOS);
  const pass = await wallCheck(env, u, { prompt, refs: images, sounds: audios, said, door, kind: 'video' }); images = [...pass.refs]; audios = [...pass.sounds]; // กำแพงกันสื่อ 18+: ไม่ผ่าน = หยุดตรงนี้ก่อนหักเงิน
  const now = Date.now(), took = await DB.prepare('UPDATE users SET balance=balance-?1 WHERE id=?2 AND balance>=?1 RETURNING balance').bind(c.price, u.id).first();
  if (!took) throw Object.assign(new Error(`เครดิตไม่พอ (คลิปละ ฿${c.price}) เติมเงินก่อน`), { status: 402 });
  const v = await DB.prepare("INSERT INTO videos (user_id,prompt,aspect,status,charged,cost,created_at,updated_at,chat_id,duration) VALUES (?,?,?,'queued',?,?,?,?,?,?) RETURNING *").bind(u.id, prompt, aspect, c.price, VIDEO_COST, now, now, chat_id || null, duration).first();
  await DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, -c.price, took.balance, 'video', 'สร้างวิดีโอ #' + v.id, now).run();
  try {
    const r = await mediaPost(env, pass, c.base + '/v1/videos', { headers: { authorization: 'Bearer ' + c.key }, timeout: 30e3, ...withFiles('/v1/videos', { channel_slug: 'unified-video', model: c.model, prompt, duration, aspect_ratio: aspect, resolution: '1080p', ...(images.length ? { images } : {}), ...(audios.length ? { audios } : {}) }) });
    if (!r.ok) throw new Error(await upErr(r));
    const d = await r.json(); if (!d.id) throw new Error('ไม่ได้รับรหัสงาน');
    await DB.prepare("UPDATE videos SET upstream_id=?, status='processing', updated_at=? WHERE id=?").bind(String(d.id), Date.now(), v.id).run();
  } catch (e) { await sideErr(env, null, 'video', e); await refundVideo(env, v, 'เริ่มสร้างไม่สำเร็จ: ' + plainErr(e)); throw Object.assign(new Error('เริ่มสร้างวิดีโอไม่สำเร็จ (คืนเงินแล้ว): ' + plainErr(e)), { status: 502 }); }
  return { id: v.id, price: c.price, balance: took.balance, duration };
}
// เรียกจากลูปเครื่องมือของแชต/Code · kind = 'image' เมื่อ generate_image เลือกโมเดลของหน้าวิดีโอและรูป
// turn = สถานะของคำตอบนี้: asked = เพิ่งบอกราคาในคำตอบนี้ · outside = อ่านของจากข้างนอกมา · told = คำตอบก่อนหน้าของ AI ต้องมีราคาของงานนี้อยู่จริง confirmed ของ AI ถึงจะนับ
export async function videoTool(env, u, cid, a, { images = [], said = [], kind = 'video', turn = {} } = {}) {
  const label = kind === 'image' ? 'สร้างรูป' : 'สร้างวิดีโอ';
  try {
    const S = await import('./studio.js'); if (S.inUse(await S.studioConf(env), u)) return await studioTool(S, env, u, cid, a, { images, said, kind, turn, label });
    const r = await createVideo(env, u, { prompt: a.prompt, aspect: a.aspect, duration: a.duration, images: a.use_attached_images ? images : [], chat_id: cid, said, door: 'chat' }); return { result: `Video #${r.id} (${r.duration}s) is being created; ฿${r.price} was taken from the user's credit (given back if it fails). It appears under your answer in 1-5 minutes. Do not paste a link.`, emit: vidMarker(r.id), ok: true, label };
  } catch (e) { return { result: 'Error: ' + e.message + (e.wall ? WALL_TOLD : ''), ok: false, label }; }
}
async function studioTool(S, env, u, cid, a, { images, said, kind, turn, label }) {
  const ask = { model: a.model, kind, prompt: a.prompt, seconds: a.duration, res: a.resolution, aspect: a.aspect }, q = await S.quoteMedia(env, u, ask);
  if (q.kind !== kind) throw new Error(`${q.name} makes ${q.kind === 'image' ? 'pictures: use generate_image' : 'clips: use generate_video'}`);
  const what = `${q.name}, ${q.seconds ? q.seconds + ' s, ' : ''}${q.res}, ${q.aspect}`, cost = q.gift ? `one of the ${q.clips.left} free clips the user's team has` : q.plan ? `${q.pct}% of the user's monthly video and picture limit` : `฿${q.price} from the user's credit`;
  if (q.clips && !q.gift && kind === 'video' && !turn.free) { turn.free = true; return { result: `Not started: this one costs ${cost} (${what}), but the user's team still has ${q.clips.left} free clips. They cover ${q.clips.name} (model "${q.clips.model}"), ${q.clips.res}, up to ${q.clips.secs} s. If the user did not ask for another model, size or length, call again with those settings. If they did, call again with the same arguments.`, ok: true, label: 'ดูคลิปแถมของทีมก่อน' }; }
  if (S.bigJob(q) && (!a.confirmed || turn.asked || turn.outside || !S.saidPrice(turn.told, q))) { turn.asked = true; return { result: `Not started: this one costs ${cost} (${what}). Tell the user the price in one sentence and ask whether to go on. Do not call it again in this answer. After they say yes, call it again with the same arguments and confirmed: true.`, ok: true, label: 'บอกราคาก่อนสร้าง' }; }
  const r = await S.makeMedia(env, u, { ...ask, price: q.plan || q.gift ? undefined : q.price, ...(q.gift ? { pay: 'gift' } : {}), images: [...(a.use_attached_images ? images : []), ...(await S.ownPictures(env, u.id, a.pictures))], chat_id: cid, said, door: 'chat' });
  return { result: `${kind === 'image' ? 'Picture' : 'Clip'} #${r.id} is being made (${what}); ${cost} was used (given back if it fails). It appears under your answer by itself${r.mins ? `, usually after about ${r.mins} minutes` : kind === 'image' ? ', usually within 2 minutes' : ', usually in 1-5 minutes'}. Do not paste a link and do not describe it as finished. To use it later as a reference, pass "${r.id}" in pictures.`, emit: vidMarker(r.id), ok: true, label };
}
export async function videoConf(env) {
  const s = await getSettings(env, ['video_enabled', 'video_price', 'video_key_name', 'video_model']), base = (await providers(env)).api;
  const keyName = s.video_key_name || 'VIDEO_KEY';
  const why = s.video_enabled !== '1' ? 'ยังไม่ได้ติ๊ก "เปิดให้สร้างวิดีโอ" ในหลังบ้าน → ตั้งค่า' : !env[keyName] ? `ยังไม่มี Secret ชื่อ ${keyName} ใน Cloudflare (Workers → astracode → Settings → Variables and Secrets)` : !base ? 'ยังไม่ได้ตั้งที่อยู่ผู้ให้บริการ (settings.providers.api)' : !env.SLIPS ? 'ยังไม่ได้ผูก R2 (SLIPS)' : null;
  return { enabled: s.video_enabled === '1' && !!env[keyName] && !!base, base, why, price: Math.max(1, +s.video_price || 59), key: env[keyName], model: s.video_model || 'sd26-seedance-2.5-2' };
}
const up = (c, p, init = {}) => fetch(c.base + p, { ...init, headers: { authorization: 'Bearer ' + c.key, ...(init.body ? { 'content-type': 'application/json' } : {}) }, signal: AbortSignal.timeout(30e3) });
const upErr = async r => { const d = await r.json().catch(() => ({})); return `${r.status}: ${String(d.error?.message || d.error || d.message || d.code || 'request failed').slice(0, 200)}`; };

export async function refundVideo(env, v, why) {
  const now = Date.now();
  const done = await env.DB.prepare("UPDATE videos SET status='failed', error=?, updated_at=? WHERE id=? AND status IN ('queued','processing') RETURNING charged, cost, src, round, user_id, spec").bind(String(why).slice(0, 300), now, v.id).first();
  if (['plan', 'gift'].includes(done?.src)) return (await import('./studio.js')).refundLimit(env, done);
  if (!done?.charged) return;
  const b = await env.DB.prepare('UPDATE users SET balance=balance+? WHERE id=? RETURNING balance').bind(done.charged, v.user_id).first();
  await env.DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(v.user_id, done.charged, b?.balance ?? 0, 'refund', ({ image: 'คืนเงินรูปที่สร้างไม่สำเร็จ #', model: 'คืนเงินโมเดล 3 มิติที่สร้างไม่สำเร็จ #' }[v.kind] || 'คืนเงินวิดีโอที่สร้างไม่สำเร็จ #') + v.id, now).run();
}
// ถามสถานะจากผู้ให้บริการ · เสร็จ = ดาวน์โหลด mp4 เก็บ R2 · ล้มเหลว = คืนเงิน
export async function checkVideo(env, v, c) {
  if (v.kind === 'model') return (await import('./makemodel.js')).checkModel(env, v);
  if (v.status === 'queued' && !v.upstream_id && v.src) return (await import('./studio.js')).resumeMedia(env, v); // รอส่ง: โควตาต่อนาทีเต็มหรือผู้ให้บริการแน่น
  if (!['queued', 'processing'].includes(v.status) || !v.upstream_id) return v;
  if (v.checked_at && Date.now() - v.checked_at < 8000) return v;
  if (specOf(v).k) c = { ...c, key: env[specOf(v).k] || c.key }; // งานของโมเดลที่ใช้คีย์แยก (ชื่อคีย์ ไม่ใช่ค่า)
  if (v.adult) c = { ...c, key: (await (await import('./redhot.js')).rhKey(env)) || c.key };
  await env.DB.prepare('UPDATE videos SET checked_at=? WHERE id=?').bind(Date.now(), v.id).run();
  if (Date.now() - v.created_at > 60 * 60e3) { await refundVideo(env, v, 'ใช้เวลานานเกิน 1 ชั่วโมง'); return { ...v, status: 'failed' }; }
  const r = await up(c, (v.kind === 'image' ? '/v1/images/' : '/v1/videos/') + encodeURIComponent(v.upstream_id)).catch(() => null); if (!r?.ok) return v;
  const d = await r.json().catch(() => ({})), oUrl = d.output?.url || d.data?.[0]?.url || d.video?.url || d.url; // รูป (Red Hot) ส่งผลใน data[0].url
  if (d.status === 'failed') { const why = d.error?.message; if (why) await sideErr(env, null, 'video', why); if (!v.adult && adultRefusal(why)) await wallSide(env, { uid: v.user_id, door: 'result', kind: v.kind || 'video', text: v.prompt, ref: v.id, score: { said: String(why).slice(0, 160) } }); await refundVideo(env, v, plainErr(why || 'ผู้ให้บริการสร้างไม่สำเร็จ')); return { ...v, status: 'failed' }; }
  if (['completed', 'succeeded'].includes(d.status) && !oUrl) return v; // เสร็จแต่ยังไม่มีลิงก์: รอรอบหน้า
  if (d.status === 'completed' || d.status === 'succeeded' || (oUrl && !['queued', 'processing', 'pending', 'running', 'in_progress'].includes(d.status))) {
    const outUrl = oUrl.startsWith('/') ? c.base + oUrl : oUrl;
    const sameHost = outUrl.startsWith(c.base + '/') || outUrl === c.base;
    const f = await fetch(outUrl, sameHost ? { headers: { authorization: 'Bearer ' + c.key } } : undefined).catch(() => null);
    if (!f?.ok) return v; // ลองใหม่รอบหน้า
    const mime = v.kind === 'image' ? (/^image\/(png|jpeg|webp|gif)/.exec(f.headers.get('content-type') || '')?.[0] || 'image/png') : 'video/mp4';
    const file = cleanMedia(await f.arrayBuffer()); if (file.left) await sideErr(env, null, 'video', `ไฟล์ #${v.id} มีชื่อผู้ให้บริการในใบรับรอง AI ที่เราไม่ได้แก้`);
    const seen = await wallOut(env, { bytes: file.bytes, mime, uid: v.user_id, door: 'result', kind: v.kind === 'image' ? 'image' : 'video', prompt: v.prompt, ref: v.id, adult: !!v.adult });
    if (!seen.ok) { // ผลงานไม่ผ่านการตรวจ = ไม่เก็บ ไม่ส่งให้ คืนเงิน · ตัวตรวจไม่ตอบ = ลองใหม่ทุกนาที ครบ 40 นาทีคืนเงิน
      if (seen.why === 'dead' && Date.now() - v.created_at < 40 * 60e3) { await env.DB.prepare('UPDATE videos SET checked_at=? WHERE id=?').bind(Date.now() + 52e3, v.id).run(); return v; }
      const say = seen.why === 'dead' ? 'ตรวจเนื้อหาของผลงานไม่ได้ จึงคืนเงินให้' : seen.say; await refundVideo(env, v, say); return { ...v, status: 'failed', error: say };
    }
    await env.SLIPS.put(fileKey(v), file.bytes, { httpMetadata: { contentType: mime } });
    await env.DB.prepare("UPDATE videos SET status='done', mime=?, updated_at=? WHERE id=? AND status IN ('queued','processing')").bind(mime, Date.now(), v.id).run();
    return { ...v, status: 'done', mime };
  }
  if (d.status && d.status !== v.status) await env.DB.prepare("UPDATE videos SET status=?, updated_at=? WHERE id=? AND status IN ('queued','processing')").bind(d.status === 'queued' ? 'queued' : 'processing', Date.now(), v.id).run();
  return v;
}
export const fileKey = v => `video/${v.user_id}/${v.id}.${v.kind === 'image' ? 'img' : 'mp4'}`;
const specOf = v => { try { return JSON.parse(v.spec) || {}; } catch { return {}; } };
const resOf = v => { try { return JSON.parse(v.res) || {}; } catch { return {}; } };
const pub = v => v.kind === 'model' ? { kind: 'model', id: v.id, prompt: v.prompt, status: v.status, error: v.error, charged: v.charged, created_at: v.created_at, url: v.status === 'done' ? resOf(v).url : null, kb: resOf(v).kb, tris: resOf(v).tris } : ({ kind: v.kind || 'video', adult: !!v.adult, res: v.res || null, id: v.id, prompt: v.prompt, aspect: v.aspect, duration: v.duration || 5, status: v.status === 'new' ? 'queued' : v.status, error: v.error, charged: v.charged, created_at: v.created_at, url: v.status === 'done' ? `/api/videos/${v.id}/file` : null, ...(v.src ? { name: specOf(v).n, model: v.model, src: v.src, pct: specOf(v).pct, refs: specOf(v).refs || 0, mins: specOf(v).w || 0 } : {}) });

export async function videoApi(req, env, u, path, M) {
  if (!path.startsWith('/api/videos')) return null;
  await ensureVideos(env); const c = await videoConf(env), DB = env.DB;
  if (path === '/api/videos' && M === 'GET') {
    // ?studio=1 หน้าสร้างวิดีโอและรูป: ไม่รวมสื่อ 18+ และโมเดล 3 มิติ · ?before=id เลื่อนดูของเก่า
    const q = new URL(req.url).searchParams, own = q.get('studio') === '1', before = +q.get('before') || Number.MAX_SAFE_INTEGER;
    const L = (await DB.prepare(`SELECT * FROM videos WHERE user_id=? AND id<?${own ? " AND COALESCE(adult,0)=0 AND COALESCE(kind,'video')<>'model'" : ''} ORDER BY id DESC LIMIT 30`).bind(u.id, before).all()).results;
    const out = await Promise.all(L.map(v => ((c.key || v.kind === 'model') && env.SLIPS ? checkVideo(env, v, c).catch(() => v) : v)));
    if (own) return json({ items: out.map(pub), more: L.length === 30 });
    return json({ enabled: c.enabled && !!env.SLIPS, why: ['admin', 'support'].includes(u.role) ? c.why : undefined, price: c.price, max_s: VIDEO_MAX_S, max_images: VIDEO_IMGS, max_audios: VIDEO_AUDIOS, items: out.map(pub) });
  }
  if (path === '/api/videos' && M === 'POST') {
    const b = await req.json().catch(() => ({}));
    try { return json(await createVideo(env, u, { prompt: b.prompt, aspect: b.aspect, duration: b.duration, images: b.images, audios: b.audios, chat_id: +b.chat_id || null, door: 'page' })); } catch (x) { return err(x.message, x.status || 500); }
  }
  const m = path.match(/^\/api\/videos\/(\d+)(\/file)?$/); if (!m) return err('not found', 404);
  let v = await DB.prepare('SELECT * FROM videos WHERE id=? AND user_id=?').bind(+m[1], u.id).first(); if (!v) return err('ไม่พบวิดีโอ', 404);
  if (!m[2] && M === 'GET') { if ((c.key || v.kind === 'model') && env.SLIPS) v = await checkVideo(env, v, c); return json(pub(v)); }
  if (m[2] && v.kind === 'model') return err('not found', 404);
  if (m[2] && M === 'GET') {
    const o = v.status === 'done' && env.SLIPS && await env.SLIPS.get(fileKey(v)); if (!o) return err('ไม่พบไฟล์', 404);
    const img = v.kind === 'image', mime = img ? v.mime || 'image/png' : 'video/mp4', ext = img ? (mime.split('/')[1] || 'png').replace('jpeg', 'jpg') : 'mp4';
    return new Response(o.body, { headers: { 'content-type': mime, 'content-disposition': `inline; filename="kyber-${img ? 'image' : 'video'}-${v.id}.${ext}"`, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' } });
  }
  if (!m[2] && M === 'DELETE') { if (['new', 'queued', 'processing'].includes(v.status)) return err('รอให้สร้างเสร็จก่อนจึงลบได้', 409); await env.SLIPS?.delete(v.kind === 'model' ? `made3d/${resOf(v).id}.glb` : fileKey(v)).catch(() => {}); await DB.prepare('DELETE FROM videos WHERE id=?').bind(v.id).run(); return json({ ok: true }); }
  return err('not found', 404);
}
// ลบบัญชี: คลิป รูป ไฟล์ 3 มิติ และข้อความที่สั่ง ต้องหายไปด้วย (ประวัติการเงินอยู่ใน wallet_tx)
export async function dropVideos(env, uid) {
  await ensureVideos(env); const made = (await env.DB.prepare("SELECT * FROM videos WHERE user_id=? AND kind='model'").bind(uid).all()).results.map(v => resOf(v).id).filter(Boolean).map(id => `made3d/${id}.glb`);
  if (env.SLIPS) { if (made.length) await env.SLIPS.delete(made); for (let n = 0; n < 50; n++) { const l = await env.SLIPS.list({ prefix: `video/${uid}/` }); if (!l.objects.length) break; await env.SLIPS.delete(l.objects.map(o => o.key)); if (!l.truncated) break; } }
  await env.DB.prepare('DELETE FROM videos WHERE user_id=?').bind(uid).run();
}
// cron: งานที่ลูกค้าปิดหน้าไปแล้ว ยังเก็บไฟล์/คืนเงินให้ครบ
// ทุก 5 นาที: งานที่รอคิวส่ง และงานที่ใกล้เสร็จของคนที่ปิดหน้าไปแล้ว (เฉพาะงานจากหน้าสร้างวิดีโอและรูป)
export async function cronWaiting(env) {
  if (!env.SLIPS || !await env.DB.prepare("SELECT 1 FROM settings WHERE key='studio_models'").first()) return; await ensureVideos(env); const c = await videoConf(env);
  for (const v of (await env.DB.prepare("SELECT * FROM videos WHERE status IN ('queued','processing') AND src IS NOT NULL ORDER BY COALESCE(checked_at,0) LIMIT 40").all()).results) await checkVideo(env, v, c).catch(() => {});
}
export async function cronVideos(env) {
  await ensureVideos(env); const c = await videoConf(env); if (!env.SLIPS) return;
  for (const v of (await env.DB.prepare("SELECT * FROM videos WHERE status IN ('queued','processing') LIMIT 30").all()).results) if (c.key || v.kind === 'model') await checkVideo(env, v, c).catch(() => {});
}

// /v1/videos สำหรับ API key (Kyber Harness บนคลาวด์ และลูกค้า API): POST สร้าง · GET /v1/videos/:id สถานะ · GET /v1/videos/:id/content ไฟล์ mp4
export async function videoV1(req, env, k, path) {
  const u = { id: k.id }, out = (d, st = 200) => json(d, st, V1_CORS);
  if (path === '/v1/videos' && req.method === 'POST') {
    if (await limited(env, 'api:' + k.kid, 60, 60e3)) return out({ error: { message: 'Rate limit reached: 60 requests per minute per key.', type: 'rate_limit_error' } }, 429);
    if (await dayCapHit(env, k.id)) return out({ error: { message: 'Daily credit limit reached (set on the account page).', type: 'insufficient_quota' } }, 429);
    const month = monthKey(), spent = k.spent_month === month ? (+k.spent || 0) : 0;
    const conf = await videoConf(env);
    if (k.budget != null && spent + conf.price > k.budget) return out({ error: { message: `This key has used its monthly budget (THB ${k.budget}).`, type: 'insufficient_quota' } }, 429);
    const b = await req.json().catch(() => ({}));
    try {
      const r = await createVideo(env, u, { prompt: b.prompt, aspect: b.aspect_ratio || b.aspect, duration: b.duration, images: b.images, audios: b.audios, door: 'api' });
      await env.DB.prepare('UPDATE api_keys SET spent=CASE WHEN spent_month=?1 THEN spent ELSE 0 END + ?2, spent_month=?1, last_used=?3 WHERE id=?4').bind(month, r.price, Date.now(), k.kid).run();
      return out({ id: String(r.id), object: 'video', status: 'processing', duration: r.duration, charged_thb: r.price });
    }
    catch (x) { return out({ error: { message: x.message, type: 'video_error' } }, x.status || 500); }
  }
  const m = path.match(/^\/v1\/videos\/(\d+)(\/content)?$/); if (!m || req.method !== 'GET') return null;
  await ensureVideos(env); const c = await videoConf(env);
  let v = await env.DB.prepare('SELECT * FROM videos WHERE id=? AND user_id=? AND COALESCE(kind,\'\')<>\'model\'').bind(+m[1], k.id).first(); if (!v) return out({ error: { message: 'video not found' } }, 404);
  if (c.key && env.SLIPS) v = await checkVideo(env, v, c);
  if (m[2]) { const o = v.status === 'done' && await env.SLIPS.get(fileKey(v)); return o ? new Response(o.body, { headers: { 'content-type': v.kind === 'image' ? v.mime || 'image/png' : 'video/mp4', ...V1_CORS } }) : out({ error: { message: 'not ready' } }, 409); }
  return out({ id: String(v.id), object: 'video', status: v.status === 'done' ? 'completed' : v.status, error: v.error ? { message: v.error } : null, output: v.status === 'done' ? { url: `/v1/videos/${v.id}/content` } : null });
}
