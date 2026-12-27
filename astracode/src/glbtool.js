// เครื่องมือ shrink_model: ตรวจ ย่อ และจัดวางไฟล์ .glb / .gltf ให้พร้อมใช้บนหน้าเว็บ · squeeze() ใช้กับคลังโมเดล (lib3d.js) ด้วย
// ผิวและท่าทางย่อในตัวเอง (glb.js) · รูปย่อในเบราว์เซอร์บนเซิร์ฟเวอร์ เพราะต้องแปลงเป็น WebP
import { limited } from './core.js';
import { CAP_SEE, browserMs, runBrowser } from './browser.js';
import { safeUrl } from './dexwatch.js';
import { glbKit } from './glb.js';
import { remote } from './usepage.js';

const G = glbKit(); export const GLB_HOUR = 20, GLB_FREE = 6, GLB_MAX = 25e6, KEEP_TRIS = 50000; export const FIT_CODE = 365e3; // ไฟล์ในโปรเจกต์หน้า Code ใหญ่สุด 370 KB
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }, unb = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
/* global atob */
async function picsPage({ page }, O) {
  await page.goto('about:blank'); return page.evaluate(async ({ kit, list }) => {
    globalThis.__name ||= f => f; const W = (0, eval)(`(${kit})`)().web(), out = []; for (const p of list) try { const q = await W.image(Uint8Array.from(atob(p.b), c => c.charCodeAt(0)), p); let s = ''; if (q) for (let i = 0; i < q.bytes.length; i += 32768) s += String.fromCharCode(...q.bytes.subarray(i, i + 32768)); out.push(q && { b: btoa(s), mime: q.mime, w: q.w, h: q.h }); } catch { out.push(null); } return out;
  }, O);
}
/** รูปหลายใบ → WebP ไม่เกิน max พิกเซล · ลำดับเดิม ใบที่แปลงไม่ได้ = null · ไม่มีเบราว์เซอร์หรือเต็มเพดาน = โยน */
export async function webpOf(env, list) {
  if (!env.BROWSER) throw Error('no browser'); if (await browserMs(env) > CAP_SEE) throw Error('browser time is used up');
  const groups = []; let g = null, n = 0; for (const [i, p] of list.entries()) { if (!g || n + p.b.length > 3e6) { groups.push(g = []); n = 0; } g.push(i); n += p.b.length; } const out = new Array(list.length).fill(null);
  for (const ids of groups) { const r = await runBrowser(env, remote(picsPage, { kit: glbKit.toString(), list: ids.map(i => ({ ...list[i], b: b64(list[i].b) })) }), { timeout: 45e3 }); if (!Array.isArray(r.result)) throw Error(r.error || 'no answer'); ids.forEach((i, k) => { const q = r.result[k]; if (q) out[i] = { bytes: unb(q.b), mime: q.mime, w: q.w, h: q.h }; }); }
  return out;
}
/** ย่อทั้งไฟล์: รูปแปลงรวดเดียวก่อน แล้วค่อยประกอบ · raw = รูปยังไม่ได้ย่อ */
export async function squeeze(env, D, o = {}) {
  const used = new Map(), max = o.tex || 1024, J = D.json; for (const m of J.materials || []) { const s = JSON.stringify(m); for (const [i, t] of (J.textures || []).entries()) { const at = t.extensions?.EXT_texture_webp?.source ?? t.source; if (at == null || !s.includes(`"index":${i}`)) continue; const nor = new RegExp(`"\\w*[nN]ormalTexture":\\{[^}]*"index":${i}\\b`).test(s); used.set(at, (used.get(at) || false) || nor); } }
  const want = []; for (const [i, normal] of used) { const im = J.images[i]; if (im?.bufferView == null) continue; const b = G.view(D, im.bufferView), f = G.picInfo(b), mime = im.mimeType || f.mime; if (!/png|jpeg|webp/.test(mime) || b.length < 24e3 && Math.max(f.w, f.h) <= max || mime === 'image/webp' && Math.max(f.w, f.h) <= max) continue; want.push({ i, b, mime, max, normal }); }
  let raw = false, got = new Map(); if (want.length) try { const r = await webpOf(env, want); got = new Map(want.map((w, k) => [w.i, r[k]])); } catch (e) { raw = true; console.log('glb pictures', String(e.message).slice(0, 120)); }
  return { ...await G.shrink(D, o, { image: async (b, { i }) => got.get(i) || null }), raw };
}
const kb = n => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)).toLocaleString('en') + ' KB'), num = x => Number(x).toLocaleString('en'), dim = d => d.map(x => (x >= 10 ? x.toFixed(1) : x.toFixed(2))).join('×');
async function load(u, max) { // ตามลิงก์ที่ย้ายได้ไม่เกิน 4 ทอด ทุกทอดต้องเป็นที่อยู่สาธารณะ
  for (let i = 0; i < 5; i++) { const s = safeUrl(u); if (!s) throw Error('this is not a public web address'); const r = await fetch(s, { redirect: 'manual', headers: { 'user-agent': 'KyberBot/1.0 (+https://kyber.hypatir.dev/bot)' }, signal: AbortSignal.timeout(20000) }); if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), s).href; continue; } if (!r.ok) throw Error(`the address answered ${r.status}`); if (+r.headers.get('content-length') > max) throw Error(`the file is over ${max / 1e6} MB`); const b = new Uint8Array(await r.arrayBuffer()); if (b.length > max) throw Error(`the file is over ${max / 1e6} MB`); return b; } throw Error('too many redirects');
}
const isGl = p => /\.(?:glb|gltf)$/i.test(p), bytesOf = t => { const m = /^data:[^,]*;base64,/.exec(t); return m ? unb(t.slice(m[0].length)) : new TextEncoder().encode(t); };
/** ไฟล์โมเดลที่ผู้ใช้หรือ AI ชี้ → { D, name, bytes, path } หรือ { why } */
export async function openModel(a, { env, files }) {
  const want = String(a.file || '').replace(/^\.?\//, ''), url = String(a.url || (/^https?:\/\//i.test(want) ? want : '')); let b, get, name, path = '';
  try {
    if (url) { const own = /\/(?:lib3d|made3d)\/[\w./-]+$/.exec(url.split(/[?#]/)[0]); const L = own && await import('./lib3d.js'); const r = own && await L.serve3d(new Request(url), env, null, own[0]); b = r?.ok ? new Uint8Array(await r.arrayBuffer()) : await load(url, GLB_MAX); get = u => load(new URL(u, url).href, GLB_MAX); name = decodeURIComponent(new URL(url).pathname.split('/').pop()) || 'model.glb'; }
    else {
      const all = files ? [...files.keys()].filter(isGl) : []; path = want ? all.find(p => p === want) || all.find(p => p.endsWith('/' + want)) || all.find(p => p.split('/').pop() === want.split('/').pop()) : all.length === 1 ? all[0] : ''; if (!path) return { why: all.length ? `Error: say which model in file: ${all.slice(0, 12).join(', ')}` : 'Error: there is no .glb or .gltf file here. Give the url of the model.' };
      b = bytesOf(files.get(path)); name = path.split('/').pop(); const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : ''; get = async u => { const p = new URL(decodeURIComponent(u), 'http://x/' + dir).pathname.slice(1), t = files.get(decodeURIComponent(p)); if (t == null) throw Error('missing'); return bytesOf(t); };
    }
    const D = G.read(b), bytes = b.length; return { D: await G.pack(D, get), name, bytes, path };
  } catch (e) { return { why: `Error: ${name || url || 'the model'}: ${String(e.message || e).slice(0, 220)}.` }; }
}
export async function shrinkModel(a, ctx) {
  const { env, who, paid, pid } = ctx, no = result => ({ ok: false, result, label: 'check the 3D model', q: String(a.file || a.url || '').slice(0, 80) }); if (who && await limited(env, 'glb:' + who, paid ? GLB_HOUR : GLB_FREE, 3600e3)) return no(`Error: limit reached (${paid ? GLB_HOUR : GLB_FREE} models an hour).`);
  const f = await openModel(a, ctx); if (f.why) return no(f.why); const was = G.facts(f.D), goal = +a.max_kb > 0 ? a.max_kb * 1024 : pid ? FIT_CODE : 0, keep = String(Array.isArray(a.keep) ? a.keep.join(',') : a.keep || '').split(',').map(s => s.trim()).filter(Boolean); if (was.bad.some(b => /no visible shapes|needs other files/.test(b))) return no(`Error: ${f.name}: ${was.bad.join('; ')}.`);
  const o = { tex: Math.min(4096, Math.max(64, +a.texture || 1024)), tris: +a.triangles > 0 ? +a.triangles : was.tris > KEEP_TRIS ? KEEP_TRIS : 0, clips: keep, ...(a.place !== false && { ground: true, centre: true }), ...(+a.height > 0 && { height: +a.height }) }; let r, out, tight = false;
  try { for (let i = 0; i < 4; i++) { r = await squeeze(env, f.D, o); out = G.write(r.json, r.bin); if (!goal || out.length <= goal) break; const pics = (r.json.images || []).reduce((n, im) => n + (r.json.bufferViews[im.bufferView]?.byteLength || 0), 0), rest = out.length - pics, t = G.facts({ json: r.json, bin: r.bin }).tris; if (i === 3) { tight = true; break; } if (pics > goal * .45 && !r.raw) o.tex = Math.max(128, 2 ** Math.floor(Math.log2(o.tex * Math.sqrt(goal * .42 / pics)))); if (rest > goal * .55) o.tris = Math.max(200, Math.floor(t * Math.min(.8, goal * .52 / rest))); } }
  catch (e) { return no(`Error: ${f.name}: ${String(e.message || e).slice(0, 200)}.`); }
  const now = G.facts({ json: r.json, bin: r.bin }), better = out.length < f.bytes * .97 || r.did.length, name = f.name.replace(/\.(?:glb|gltf)$/i, '') + '.glb', path = f.path ? f.path.replace(/\.gltf$/i, '.glb') : `models/${name}`; const saved = pid && out.length <= FIT_CODE + 5e3; let link = '';
  if (!saved) link = await import('./lib3d.js').then(L => L.putMade(env, out, name)).catch(() => ''); const placed = r.did.some(d => /^placed/.test(d)), tell = was.tell.filter(t => !placed || !/centre is|lowest point/.test(t));
  const t = [`${f.name}: ${kb(f.bytes)} → ${kb(out.length)}${f.bytes > out.length ? ` (${Math.round(100 - out.length / f.bytes * 100)}% smaller)` : ''}.`, r.did.length && r.did.map(d => '- ' + d).join('\n'), `Now: ${num(now.tris)} triangles, ${now.calls} draw calls, ${now.mats} materials${now.box ? `, ${dim(now.box.d)} units (width×height×depth)` : ''}.${now.clips.length ? ` Moves: ${now.clips.slice(0, 30).join(', ')}.` : ''}`,
    was.bad.length && `Wrong in the file:\n${was.bad.map(x => '- ' + x).join('\n')}`, tell.length && `Worth knowing:\n${tell.map(x => '- It ' + x.replace(/^(geometry|pictures|its) /, m => (m === 'its ' ? 'has a problem: its ' : 'says: ' + m))).join('\n').replace(/It has a problem: its/g, 'Its').replace(/It says: (geometry|pictures)/g, (_, w) => w[0].toUpperCase() + w.slice(1))}`, r.notes.join('\n'), now.calls > 60 && `${now.calls} draw calls are many for a phone: join parts that share a material when the model is exported.`,
    r.raw && 'The pictures were left as they are: the browser that converts them is not available now.', goal && tight && `It could not go under ${kb(goal)} without losing its shape. Use a simpler model.`, saved ? `Saved as ${path}. Load it with GLTFLoader from './${path}'.` : link ? `File: ${link} (kept for 30 days; also loads straight from a page while you build). For a site that stays, download it into the project.` : ''];
  return { ok: true, n: better ? 1 : 0, q: f.name, label: `${kb(f.bytes)} → ${kb(out.length)}`, result: t.filter(Boolean).join('\n\n'), ...(saved && { save: { path, text: 'data:model/gltf-binary;base64,' + b64(out), bin: true } }), ...(link && { file: { url: link, name, kind: 'glb', bytes: out.length } }) };
}
