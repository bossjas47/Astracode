// ---------- สร้างโมเดล 3 มิติจากข้อความหรือรูป (เครื่องมือ make_model) ----------
// ปิดอยู่จนกว่าเจ้าของจะเลือกผู้ให้บริการ ตั้งราคาขาย และใส่ key ในหลังบ้าน (ตั้งค่า › สร้างโมเดล 3 มิติ) · ปิด = AI ไม่เห็นเครื่องมือนี้เลย
// จ่ายจากเครดิตต่อโมเดล ไม่สำเร็จคืนเงิน เหมือนวิดีโอ (ใช้ตาราง videos ร่วมกัน kind='model') · ไฟล์ที่ได้ย่อด้วย glbtool แล้วเก็บเป็นลิงก์ /made3d/
import { limited, plainErr } from './core.js';
import { getSettings, sideErr } from './billing.js';
import { glbKit } from './glb.js';
import { ensureVideos, refundVideo, vidMarker } from './video.js';
import { WALL_TOLD, wallCheck } from './mediawall.js';

const G = glbKit(), MAX = 60e6, WAIT = 150e3, EVERY = 6000, OLD = 30 * 60e3;
const bad = (m, status) => Object.assign(new Error(m), { status });
const picOf = s => { const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/s.exec(s || ''); return m && { mime: m[1], b: Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)) }; };
/* global atob */
// ผู้ให้บริการสองแบบ: start = ส่งงาน คืนรหัสงาน · look = { state: 'run'|'done'|'fail', url, why }
const SIDES = {
  tripo: {
    base: 'https://openapi.tripo3d.ai/v3', model: 'v3.5-20261108',
    async start(call, c, { prompt, image, faces }) {
      let input = ''; if (image) { const p = picOf(image), f = new FormData(); f.append('file', new Blob([p.b], { type: p.mime }), 'picture.' + p.mime.split('/')[1]); input = (await call('/files', { body: f })).data?.file_token; if (!input) throw Error('the picture was not accepted'); }
      return (await call(image ? '/generation/image-to-model' : '/generation/text-to-model', { json: { model: c.model, ...(image ? { input } : { prompt: prompt.slice(0, 1024) }), texture: true, pbr: true, face_limit: faces } })).data?.task_id;
    },
    async look(call, id) { const d = (await call('/tasks/' + encodeURIComponent(id))).data || {}, s = d.status; return s === 'success' ? { state: d.output?.model_url ? 'done' : 'fail', url: d.output?.model_url, why: 'no file came back' } : ['failed', 'cancelled', 'banned', 'expired'].includes(s) ? { state: 'fail', why: d.error_message || s } : { state: 'run' }; },
  },
  meshy: {
    base: 'https://api.meshy.ai/openapi/v2', model: 'latest',
    async start(call, c, { prompt, image, faces }) { const r = await call(image ? '/image-to-3d' : '/text-to-3d', { json: { ai_model: c.model, ...(image ? { image_url: image } : { prompt: prompt.slice(0, 800) }), should_texture: true, texture_model: 'meshy-n1', enable_pbr: true, target_formats: ['glb'], should_remesh: true, topology: 'triangle', target_polycount: faces } }); return r.id || r.result; },
    async look(call, id) { const d = await call('/tasks/' + encodeURIComponent(id)), s = d.status; return s === 'SUCCEEDED' ? { state: d.output?.model_urls?.glb ? 'done' : 'fail', url: d.output?.model_urls?.glb, why: 'no file came back' } : ['FAILED', 'CANCELED', 'EXPIRED'].includes(s) ? { state: 'fail', why: d.task_error?.message || s.toLowerCase() } : { state: 'run' }; },
  },
};
const caller = c => async (path, { json, body } = {}) => {
  const r = await fetch(SIDES[c.kind].base + path, { method: json || body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + c.key, ...(json && { 'content-type': 'application/json' }) }, ...(json ? { body: JSON.stringify(json) } : body && { body }), signal: AbortSignal.timeout(45e3) }), d = await r.json().catch(() => ({}));
  if (!r.ok || d.code > 0) throw Object.assign(Error(String(d.message || d.error?.message || 'request failed').slice(0, 160)), { http: r.status }); return d;
};
export async function modelConf(env) {
  const s = await getSettings(env, ['m3d_kind', 'm3d_key_name', 'm3d_price', 'm3d_cost', 'm3d_model']), side = SIDES[s.m3d_kind], price = +s.m3d_price, keyName = s.m3d_key_name;
  const why = !side ? 'ยังไม่ได้เลือกผู้ให้บริการ' : !(price > 0) ? 'ยังไม่ได้ตั้งราคาขาย' : !keyName || !env[keyName] ? `ยังไม่มี Secret ชื่อ ${keyName || '(ยังไม่ตั้งชื่อ)'} ใน Cloudflare` : !env.SLIPS ? 'ยังไม่ได้ผูก R2 (SLIPS)' : null;
  return { enabled: !why, why, kind: s.m3d_kind, price, cost: Math.max(0, +s.m3d_cost || 0), key: keyName ? env[keyName] : '', model: s.m3d_model || side?.model };
}
export const makeModelDef = price => ({ type: 'function', function: { name: 'make_model', description: `Make a new 3D model (.glb with textures) from a description or from a picture the user attached. Costs ฿${price} per model from the user's credit, given back automatically if it fails. Look with find_model first (free). Call this only when the user asked for a made model or agreed to the price, once per answer. It takes 1-3 minutes and gives an address for GLTFLoader. One object per model, not a whole scene.`, parameters: { type: 'object', properties: {
  prompt: { type: 'string', description: 'One object in English: what it is, shape, parts, materials, colours, style' }, from_picture: { type: 'boolean', description: "Make it from the user's attached picture" }, name: { type: 'string', description: 'Short file name, e.g. red-fox' },
  height: { type: 'number', description: 'Height in scene units (default 1)' }, triangles: { type: 'integer', description: 'Most triangles (default 30000)' } }, required: ['prompt', 'name'] } } });

/** หัก Wallet → จองที่อยู่ไฟล์ → ส่งงาน · เริ่มไม่ได้ = คืนเงิน */
export async function createModel(env, u, a, { images = [], chat_id = null, pid = 0, said = [] } = {}) {
  await ensureVideos(env); const c = await modelConf(env), DB = env.DB, prompt = String(a.prompt || '').trim().slice(0, 1024), image = a.from_picture ? images.find(x => picOf(x)) : ''; if (!c.enabled) throw bad('making models is not switched on', 503);
  if (a.from_picture && !image) throw bad('there is no picture (png, jpeg or webp) attached to this message', 400); if (prompt.length < 3) throw bad('describe the object first', 400);
  if (await limited(env, 'm3d:' + u.id, 10, 3600e3)) throw bad('too many models this hour, try again later', 429); if ((await DB.prepare("SELECT COUNT(*) n FROM videos WHERE user_id=? AND status IN ('queued','processing')").bind(u.id).first()).n >= 2) throw bad('two pieces of work are being made already, wait for them', 429);
  const pass = await wallCheck(env, u, { prompt, refs: image ? [image] : [], said, door: 'model', kind: 'model' }).catch(e => { throw e.wall ? bad(e.message + WALL_TOLD, e.status) : e; });
  const now = Date.now(), took = await DB.prepare('UPDATE users SET balance=balance-?1 WHERE id=?2 AND balance>=?1 RETURNING balance').bind(c.price, u.id).first(); if (!took) throw bad(`the user does not have enough credit (฿${c.price} per model). They can top up first`, 402);
  const L = await import('./lib3d.js'), at = L.madeAt(env, `${String(a.name || 'model').replace(/\.glb$/i, '')}.glb`), faces = Math.min(100000, Math.max(1000, Math.round(+a.triangles || 30000))), opt = { id: at.id, url: at.url, height: +a.height > 0 ? Math.min(1000, +a.height) : 1, pid: +pid || 0, side: c.kind };
  const v = await DB.prepare("INSERT INTO videos (user_id,prompt,aspect,status,charged,cost,created_at,updated_at,chat_id,model,kind,res) VALUES (?,?,'','queued',?,?,?,?,?,?,'model',?) RETURNING *").bind(u.id, prompt, c.price, c.cost, now, now, chat_id || null, c.model, JSON.stringify(opt)).first();
  await DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, -c.price, took.balance, 'video', 'สร้างโมเดล 3 มิติ #' + v.id, now).run();
  try { const id = await SIDES[c.kind].start(caller(c), c, { prompt: pass.prompt, image: pass.refs[0], faces }); if (!id) throw Error('no task id'); await DB.prepare("UPDATE videos SET upstream_id=?, status='processing', updated_at=? WHERE id=?").bind(String(id), Date.now(), v.id).run(); return { id: v.id, price: c.price, url: at.url, row: { ...v, upstream_id: String(id), status: 'processing' } }; }
  catch (e) { await sideErr(env, null, 'make_model', e); await refundVideo(env, v, 'เริ่มสร้างไม่สำเร็จ: ' + plainErr(e)); throw bad(`it could not be started, the money was given back: ${plainErr(e)}`, 502); }
}
/** ถามผู้ให้บริการ · เสร็จ = ย่อ วางบนพื้น เก็บไฟล์ตามที่อยู่ที่จองไว้ · ล้มเหลว = คืนเงิน */
export async function checkModel(env, v, { gap = 5000 } = {}) {
  if (!['queued', 'processing'].includes(v.status) || !v.upstream_id) return v; const now = Date.now(), DB = env.DB;
  const mine = await DB.prepare("UPDATE videos SET checked_at=?1 WHERE id=?2 AND status IN ('queued','processing') AND (checked_at IS NULL OR checked_at<?3) RETURNING id").bind(now, v.id, now - gap).first(); if (!mine) return await DB.prepare('SELECT * FROM videos WHERE id=?').bind(v.id).first() || v; // หน้าเว็บ cron และ AI ถามพร้อมกันได้: คนเดียวทำ
  const fail = async why => { await refundVideo(env, v, why); return { ...v, status: 'failed', error: why }; }; if (now - v.created_at > OLD) return fail('ใช้เวลานานเกิน 30 นาที');
  const opt = JSON.parse(v.res || '{}'), c = await modelConf(env); if (!c.key || !SIDES[opt.side]) return v; let s; try { s = await SIDES[opt.side].look(caller({ ...c, kind: opt.side }), v.upstream_id); } catch (e) { return e.http === 404 ? fail('ผู้ให้บริการไม่พบงานนี้') : v; }
  if (s.state === 'run') return v; if (s.state === 'fail') return fail(String(s.why || 'ผู้ให้บริการสร้างไม่สำเร็จ')); // เหตุผลเรื่องรูปหรือคำบรรยายของลูกค้าเอง (เช่น รูปไม่ชัด): บอกตามจริง AI จะได้แก้ถูก
  await DB.prepare('UPDATE videos SET checked_at=? WHERE id=?').bind(now + 60e3, v.id).run(); // กำลังดาวน์โหลดและย่อ: รอบอื่นยังไม่ต้องทำซ้ำ
  try {
    const r = await fetch(s.url, { signal: AbortSignal.timeout(60e3) }); if (!r.ok) return v; const raw = new Uint8Array(await r.arrayBuffer()); if (raw.length > MAX) return fail('ไฟล์ที่ได้ใหญ่เกินไป'); const T = await import('./glbtool.js'), L = await import('./lib3d.js'); let out = raw, f = null;
    try { const q = await T.squeeze(env, await G.pack(G.read(raw), () => { throw Error('missing'); }), { tex: 1024, ground: true, centre: true, height: opt.height || 1 }); out = G.write(q.json, q.bin); f = G.facts({ json: q.json, bin: q.bin }); } catch (e) { console.log('make_model squeeze', String(e.message).slice(0, 120)); }
    await L.putMade(env, out, opt.url.split('/').pop(), { id: opt.id, pid: opt.pid, uid: v.user_id }); const res = JSON.stringify({ ...opt, kb: Math.round(out.length / 1024), ...(f && { tris: f.tris, box: f.box?.d.map(x => +x.toFixed(2)) }) });
    await DB.prepare("UPDATE videos SET status='done', mime='model/gltf-binary', res=?, updated_at=? WHERE id=? AND status IN ('queued','processing')").bind(res, Date.now(), v.id).run(); return { ...v, status: 'done', res };
  } catch (e) { console.log('make_model', String(e.message).slice(0, 160)); return v; }
}
/** เรียกจากลูปเครื่องมือของแชตและหน้า Code: รอผลสูงสุด 2 นาทีครึ่ง ถ้ายังไม่เสร็จให้ที่อยู่ไปก่อน */
export async function modelTool(env, u, cid, a, { images = [], pid = 0, wait = WAIT, every = EVERY, said = [] } = {}) {
  const label = 'make a 3D model', q = String(a.name || a.prompt || '').slice(0, 80); let r; try { r = await createModel(env, u, a, { images, chat_id: cid, pid, said }); } catch (e) { return { ok: false, label, q, result: `Error: ${e.message}.` }; }
  let v = r.row; const end = Date.now() + wait; while (['queued', 'processing'].includes(v.status) && Date.now() < end) { await new Promise(y => setTimeout(y, every)); v = await checkModel(env, v, { gap: Math.min(4000, every - 1) }).catch(() => v); }
  if (v.status === 'failed') return { ok: false, label, q, result: `Error: the model could not be made (${v.error || 'no reason given'}). ฿${r.price} went back to the user's credit. Build the object from simple shapes, or look for one with find_model.` };
  const o = JSON.parse(v.res || '{}'), done = v.status === 'done'; return { ok: true, label, q, emit: vidMarker(r.id), result: `${done ? 'The model is ready' : 'The model is still being made; the address starts to work in 1-3 minutes'}. ฿${r.price} was taken from the user's credit${done ? '' : ' (given back if it fails)'}.\nFile: ${r.url}\n${done && o.tris ? `${o.tris.toLocaleString('en')} triangles, ${o.kb} KB, ${o.box?.join('×')} units (width×height×depth), standing on y = 0, centred.\n` : ''}Load it with GLTFLoader from that address${done ? '' : ', and show a simple stand-in shape until it loads'}. The user sees a card with the model under your answer: do not call make_model again for this object.` };
}
