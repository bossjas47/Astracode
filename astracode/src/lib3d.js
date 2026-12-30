// คลังโมเดล พื้นผิว และท้องฟ้า 3 มิติแบบ CC0 (ใช้ฟรี ขายงานได้ ไม่ต้องขออนุญาต): AI ค้นด้วย find_model แล้วใช้ที่อยู่ของเราได้ทันที
// รายการอยู่ใน public/lib3d.json (สร้างด้วย tools/lib3d.mjs) · ไฟล์จริงดึงจากต้นทางครั้งแรกครั้งเดียว ย่อให้เหมาะกับเว็บ แล้วเก็บสำเนาใน R2 (lib3d/) ลิงก์จึงไม่ตายตามต้นทาง
// เปิดได้เฉพาะ id ที่อยู่ในรายการ: ที่อยู่นี้ใช้เป็นทางผ่านไปเว็บอื่นไม่ได้
import { limited, rand } from './core.js';
import { glbKit } from './glb.js';
import { squeeze } from './glbtool.js';

export const G3 = glbKit(), LIB_VER = 1, MADE_DAYS = 30;
const UA = 'KyberBot/1.0 (+https://kyber.hypatir.dev/bot)', MIME = { glb: 'model/gltf-binary', webp: 'image/webp', jpg: 'image/jpeg', hdr: 'image/vnd.radiance', stl: 'model/stl', '3mf': 'model/3mf' };
const REAL = { tris: 20000, tex: 1024 }; // ของสแกนจริงมาละเอียดมาก: เท่านี้พอสำหรับหน้าเว็บ
const TEX = [['color', /^(?:diffuse|diff|col|color|albedo)/i], ['normal', /^nor_gl$/i], ['arm', /^(?:\w+_)?arm$/i]];

let idx = null;
/** รายการทั้งคลัง · { by, m: [แถวโมเดล], t: [พื้นผิว], s: [ท้องฟ้า], at: Map id → [ชนิด, แถว] } */
export async function lib3d(env) {
  if (idx) return idx; const r = await env.ASSETS?.fetch(new Request('https://assets.local/lib3d.json')).catch(() => null); if (!r?.ok) return null; const j = await r.json(), at = new Map(); for (const k of ['m', 't', 's']) for (const row of j[k]) at.set(row[0], [k, row]); return idx = { ...j, at };
}
export const setLib = v => { idx = v; }; // ใช้ในเทสต์
const words = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map(w => (w.length > 3 ? w.replace(/(?:ies)$/, 'y').replace(/(?<!s|u)s$/, '') : w));
const SAME = [['sofa', 'couch', 'settee'], ['car', 'automobile', 'sedan', 'hatchback', 'vehicle'], ['cup', 'mug'], ['plant', 'houseplant', 'flower'], ['rock', 'stone', 'boulder'], ['tree', 'sapling'], ['lamp', 'light', 'lantern'], ['chest', 'trunk'], ['carpet', 'rug'], ['cupboard', 'cabinet'], ['tv', 'television'], ['fridge', 'refrigerator'], ['bin', 'trash', 'dumpster'], ['picture', 'painting', 'frame'], ['person', 'human', 'character', 'man', 'hero', 'people'], ['stove', 'cooker', 'oven'], ['lorry', 'truck'], ['bookcase', 'bookshelf', 'shelf', 'shelve'], ['ground', 'floor', 'soil'], ['planet', 'moon', 'mars'], ['hydrant', 'firehydrant'], ['streetlight', 'lamppost'], ['sky', 'skies'], ['evening', 'dusk', 'sunset'], ['morning', 'dawn', 'sunrise'], ['house', 'building', 'home'], ['burger', 'hamburger'], ['rat', 'mouse'], ['grass', 'lawn', 'meadow'], ['asphalt', 'tarmac', 'road'], ['timber', 'wood', 'wooden', 'plank']].reduce((m, l) => { for (const w of l) m.set(w, l); return m; }, new Map());
const DULL = new Set('a an the of for with and in on to 3d model models low poly lowpoly realistic real free cc0 glb gltf object asset texture textures hdri hdr some small big large simple cute cartoon style'.split(' '));
/** คะแนนของแถวเทียบคำค้น: คำในชื่อนับมากกว่าคำอธิบาย · ต้องโดนคำหลัก (คำนามท้ายวลี) */
function rank(rows, q, n) {
  const w = words(q).filter(x => !DULL.has(x)); if (!w.length) return []; const last = w.at(-1), out = [];
  for (const r of rows) { const nm = r.nm ||= words(r[0] + ' ' + r[1]), tg = r.tg ||= new Set(words(r[2])); let s = 0, got = 0, main = false; for (const x of w) { const a = nm.includes(x), al = !a && (SAME.get(x) || []).some(y => nm.includes(y)), t = !a && !al && (tg.has(x) || (SAME.get(x) || []).some(y => tg.has(y))), pre = !a && !al && !t && x.length > 3 && nm.some(y => y.startsWith(x) || y.length > 4 && x.startsWith(y)); const v = a ? 10 : al ? 7 : pre ? 5 : t ? 3 : 0; if (v) got++; s += v * (x === last ? 1.6 : 1); if (x === last && v) main = true; } if (!got || !main && got < Math.ceil(w.length / 2)) continue; out.push([s * got / w.length - nm.length * .15, r]); }
  out.sort((a, b) => b[0] - a[0]); return out.filter(x => x[0] >= out[0][0] * .45).slice(0, n).map(x => x[1]);
}
const siteOf = env => String(env.PUBLIC_URL || 'https://kyber.hypatir.dev').replace(/\/+$/, ''), num = x => Number(x).toLocaleString('en');
export const FIND_HOUR = 60;
/** เครื่องมือ find_model */
export async function findModel(a, { env, who }) {
  const L = await lib3d(env), label = 'free 3D library', no = r => ({ ok: false, result: r, label }); if (!L) return no('Error: the library cannot be read just now. Build the shape in code instead.');
  if (who && await limited(env, 'lib3d:' + who, FIND_HOUR, 3600e3)) return no(`Limit reached: ${FIND_HOUR} searches an hour.`);
  const kind = ['texture', 'sky'].includes(a.kind) ? a.kind : 'model', list = String(a.find || a.q || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).slice(0, 8); if (!list.length) return no('Error: say in find what is needed, in English, e.g. "wooden chair, desk lamp".');
  const base = siteOf(env) + '/lib3d/', pool = kind === 'texture' ? L.t : kind === 'sky' ? L.s : a.style === 'real' ? L.m.filter(r => r[8] === 'ph') : a.style === 'lowpoly' ? L.m.filter(r => r[8] !== 'ph') : L.m, n = list.length > 3 ? 3 : list.length > 1 ? 4 : 8, by = new Set(), out = []; let hits = 0, told = null; const none = [], moves = r => { const l = L.moves[r[0]]; if (!l) return ''; if (told && l.filter(x => told.includes(x)).length > 8) { const more = l.filter(x => !told.includes(x)); return ` · same moves${more.length ? ' and ' + more.join(', ') : ''}`; } told = l; return ` · moves: ${l.join(', ')}`; };
  for (const q of list) {
    let l = rank(pool, q, a.style || kind !== 'model' ? n : n * 3); if (kind === 'model' && !a.style) { const lo = l.filter(r => r[8] !== 'ph'), re = l.filter(r => r[8] === 'ph'), h = Math.ceil(n / 2); l = l[0]?.[8] === 'ph' ? [...re.slice(0, h), ...lo.slice(0, n - Math.min(h, re.length))] : [...lo.slice(0, h), ...re.slice(0, n - Math.min(h, lo.length))]; }
    if (!l.length) { none.push(q); continue; } hits += l.length; if (list.length > 1) out.push(`${q}:`); for (const r of l) by.add(kind === 'model' ? L.by[r[8]] : L.by.ph);
    for (const r of l) out.push(kind === 'model' ? `${r[0]} · ${r[3]}×${r[4]}×${r[5]} m · ${num(r[6])} triangles${r[7] ? ` · ${r[7]} KB` : ''} · ${r[8] === 'ph' ? 'realistic' : 'low-poly'}${moves(r)}` : kind === 'texture' ? `${r[0]} · ${r[1]} · covers ${r[3]} m` : `${r[0]} · ${r[1]}`);
  }
  if (!hits) return { ok: true, n: 0, label, q: list.join(', '), result: `Nothing in the library fits ${none.join(', ')}. Build it from shapes in code, or try a plainer English word (sofa, tree, lamp).` };
  const how = kind === 'model' ? `Load: new GLTFLoader().load('${base}ID.glb', g => scene.add(g.scene)) with GLTFLoader from three/addons/loaders/GLTFLoader.js of the same three version. Size is width×height×depth; models stand on y = 0 at the origin, so set g.scene.position and scale for the scene. ${L.moves && out.some(x => /moves:/.test(x)) ? 'Moves: new THREE.AnimationMixer(g.scene).clipAction(THREE.AnimationClip.findByName(g.animations, NAME)).play(). ' : ''}Use one style in a scene, do not mix realistic and low-poly. For many copies use InstancedMesh or SkeletonUtils.clone.`
    : kind === 'texture' ? `Files: ${base}ID/color.webp (map, colorSpace = THREE.SRGBColorSpace), ${base}ID/normal.webp (normalMap), ${base}ID/arm.webp (aoMap, roughnessMap and metalnessMap in one; metalness = 1). Load with TextureLoader, wrapS = wrapT = THREE.RepeatWrapping, repeat = size of the surface ÷ metres covered.`
    : `File: ${base}ID.hdr. RGBELoader (HDRLoader from r180) from three/addons/loaders/, texture.mapping = THREE.EquirectangularReflectionMapping, then scene.environment = texture, and scene.background = texture with scene.backgroundBlurriness about 0.3.`;
  return { ok: true, n: hits, label, q: list.join(', '), sources: [], result: `${out.join('\n')}${none.length ? `\nNothing fits: ${none.join(', ')} (build those in code)` : ''}\n\n${how}\nFree for any use (CC0). Tell the user in one line that they come from ${[...by].join(' and ')}.` };
}

// ---------- ส่งไฟล์ ----------
const H = (ext, more = {}) => ({ 'content-type': MIME[ext] || 'application/octet-stream', 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'public, max-age=31536000, immutable', ...more });
const get = async (u, max = 40e6) => { const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25000) }); if (!r.ok) throw Error(`${r.status} ${new URL(u).pathname.split('/').pop()}`); const b = new Uint8Array(await r.arrayBuffer()); if (b.length > max) throw Error('too large'); return b; };
const ph = async id => (await fetch('https://api.polyhaven.com/files/' + encodeURIComponent(id), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) })).json();
/** ดึงของหนึ่งชิ้นจากต้นทาง ย่อ แล้วคืนไบต์ · raw = ย่อรูปไม่ได้ในรอบนี้ (ไม่มีเบราว์เซอร์) */
async function fetchOne(env, L, kind, row, part) {
  if (kind === 's') return { b: await get((await ph(row[0])).hdri['1k'].hdr.url) };
  if (kind === 't') { const f = await ph(row[0]), k = Object.keys(f).find(k => TEX.find(t => t[0] === part)[1].test(k)), u = k && (f[k]['1k']?.jpg || f[k]['1k']?.png)?.url; if (!u) throw Error('no ' + part); const b = await get(u), r = await import('./glbtool.js').then(x => x.webpOf(env, [{ b, mime: G3.picInfo(b).mime, max: 1024, normal: part === 'normal' }])).catch(() => null); return r?.[0] ? { b: r[0].bytes } : { b, raw: true }; }
  const p = L.packs[row[8]]; let D, o = {}, src;
  if (p) { const u = p.base + row[9]; src = u; D = G3.read(await get(u)); D = await G3.pack(D, x => get(new URL(x, u).href)); o = { clips: L.moves[row[0]], drop: L.drop[row[0]], ground: true, centre: !/^(?:road|wall|floor|tunnel|terrain|stairs|pillar|kitchen(?:counter|cabinet))/.test(row[9].split('/').pop()) }; }
  else { const f = (await ph(row[0])).gltf['1k'].gltf; D = G3.read(await get(f.url)); D = await G3.pack(D, x => get(f.include[decodeURIComponent(x)]?.url || new URL(x, f.url).href)); o = { ...REAL, ground: true, centre: true }; }
  const r = await squeeze(env, D, o); r.json.asset = { ...r.json.asset, copyright: `CC0, ${L.by[row[8]]}` }; return { b: G3.write(r.json, r.bin), raw: r.raw, src };
}
const busy = new Map(), wait = ms => new Promise(r => setTimeout(r, ms)); // busy = ไฟล์ที่กำลังทำ → เวลาที่เริ่ม · คนที่มาทีหลังรอด้วยนาฬิกาของตัวเองแล้วอ่านไฟล์ที่เก็บเสร็จ (ห้ามรอ promise ของคำขออื่น: เขาปิดหน้าไปก่อนแล้วเราค้าง)
/** /lib3d/<id>.glb · /lib3d/<id>/color.webp|normal.webp|arm.webp · /lib3d/<id>.hdr และ /made3d/<รหัส>/<ชื่อไฟล์> */
export async function serve3d(req, env, ctx, path) {
  const plain = (s, m) => new Response(m, { status: s, headers: { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-max-age': '86400' } }); if (req.method !== 'GET' && req.method !== 'HEAD') return plain(405, 'GET only');
  const out = (o, ext, more) => new Response(req.method === 'HEAD' ? null : o.body ?? o, { headers: H(ext, { ...(o.size != null && { 'content-length': String(o.size) }), ...more }) });
  let m = /^\/made3d\/([0-9a-f]{32})\/([\w.-]{1,90})\.(glb|stl|3mf)$/.exec(path); if (m) { const o = await env.SLIPS?.get(`made3d/${m[1]}.${m[3]}`); return o ? out(o, m[3], { 'cache-control': 'public, max-age=86400', ...(m[3] !== 'glb' && { 'content-disposition': `attachment; filename="${m[2]}.${m[3]}"` }) }) : plain(404, 'This file is not here: it is still being made, or its time is over.'); }
  m = /^\/lib3d\/([\w-]{1,80})(?:\.(glb|hdr)|\/(color|normal|arm)\.webp)$/.exec(path); const L = m && await lib3d(env), hit = L?.at.get(m[1]), kind = m && (m[2] === 'glb' ? 'm' : m[2] === 'hdr' ? 's' : 't'); if (!hit || hit[0] !== kind) return plain(404, 'Not in the library. Search it with find_model.');
  const ext = m[2] || 'webp', key = `lib3d/${LIB_VER}/${m[1]}${m[3] ? '-' + m[3] : ''}.${ext}`, making = () => Date.now() - (busy.get(key) || 0) < 60e3;
  const make = () => { busy.set(key, Date.now()); const job = fetchOne(env, L, kind, hit[1], m[3]).then(async r => { await env.SLIPS?.put(key, r.b, { httpMetadata: { contentType: MIME[ext] }, ...(r.raw && { customMetadata: { raw: '1' } }) }); return r; }).finally(() => busy.delete(key)); ctx?.waitUntil?.(job.catch(() => {})); return job; }; // waitUntil: คนขอไปแล้วก็ยังเก็บให้เสร็จ
  let o = await env.SLIPS?.get(key); if (!o && making()) { for (let i = 0; i < 200 && making(); i++) await wait(150); o = await env.SLIPS?.get(key); }
  if (o) { if (o.customMetadata?.raw && env.BROWSER && +new Date(o.uploaded) < Date.now() - 3600e3 && !making()) make().catch(() => {}); return out(o, ext, o.customMetadata?.raw ? { 'cache-control': 'public, max-age=600' } : {}); }
  try { const r = await make(); return out(r.b, ext, { 'content-length': String(r.b.length), ...(r.raw && { 'cache-control': 'public, max-age=600' }) }); } catch (e) { console.log('lib3d', m[1], String(e.message).slice(0, 160)); return plain(502, 'The source did not answer. Try again in a minute.'); }
}
/** เก็บไฟล์ที่ทำให้ผู้ใช้ → ลิงก์ที่เดาไม่ได้ · โปรเจกต์ในหน้า Code = อยู่เท่าที่โปรเจกต์อยู่ · แชต = 1 ปี · โปรแกรมที่ต่อด้วย API key = 30 วัน */
export async function putMade(env, b, name, { pid = 0, uid = 0, who = '', days = 0, id = '' } = {}) {
  if (!env.SLIPS) return ''; const at = madeAt(env, name, id), keep = days || (uid && !/^k/.test(who || '') ? 365 : MADE_DAYS);
  await env.SLIPS.put(at.key, b, { httpMetadata: { contentType: MIME[at.ext] }, customMetadata: { days: String(keep), ...(pid && !days && { pid: String(pid) }) } }); return at.url;
}
/** ที่อยู่ของไฟล์ที่ทำให้ · จองไว้ก่อนมีไฟล์ได้ */
export function madeAt(env, name, id = rand(16)) { const m = /^(.*?)\.(glb|stl|3mf)$/i.exec(name) || [0, name, 'glb'], nm = m[1].split('/').pop().replace(/[^\w.-]+/g, '_').slice(0, 60) || 'model', ext = m[2].toLowerCase(); id ||= rand(16); return { id, ext, key: `made3d/${id}.${ext}`, url: `${siteOf(env)}/made3d/${id}/${nm}.${ext}` }; }
/** งานรายวัน: ลบไฟล์ที่หมดเวลา · ของโปรเจกต์ที่ยังอยู่ไม่ลบ */
export async function cleanMade(env, now = Date.now()) {
  let cursor, n = 0; for (let i = 0; i < 5 && env.SLIPS?.list; i++) {
    const l = await env.SLIPS.list({ prefix: 'made3d/', limit: 500, cursor, include: ['customMetadata'] }), old = l.objects.filter(o => +new Date(o.uploaded) < now - (+o.customMetadata?.days || MADE_DAYS) * 864e5 || (o.customMetadata?.pid && +new Date(o.uploaded) < now - MADE_DAYS * 864e5)), pids = [...new Set(old.map(o => +o.customMetadata?.pid).filter(Boolean))], live = new Set();
    for (let k = 0; k < pids.length; k += 80) { const x = pids.slice(k, k + 80); for (const q of (await env.DB.prepare(`SELECT id FROM projects WHERE id IN (${x.map(() => '?').join()})`).bind(...x).all()).results) live.add(q.id); }
    const gone = old.filter(o => !live.has(+o.customMetadata?.pid)).map(o => o.key); if (gone.length) { await env.SLIPS.delete(gone); n += gone.length; } if (!l.truncated) break; cursor = l.cursor;
  } return n;
}
