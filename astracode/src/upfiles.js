// ไฟล์จากเครื่องลูกค้าสำหรับเครื่องมือใน /v1/mcp (use_page, match_picture, check_security, code_map, try_api, compare_pages …): โปรแกรมอย่าง Claude Code หรือ Codex รันคำสั่งเดียว ส่งโฟลเดอร์หรือรูปมาที่ /v1/up/<ลิงก์>
// ลิงก์ = เลข key + เวลาหมดอายุ + ลายเซ็น: ส่งของเข้าได้อย่างเดียว อ่านอะไรไม่ได้ จึงไม่ต้องใส่ API key ในคำสั่ง · เก็บชุดล่าสุดชุดเดียวต่อ key ใช้ได้ 2 ชั่วโมงแล้วลบ
import { limited } from './core.js';
import { siteUrl } from './billing.js';
import { sign } from './dexhook.js';
import { mimeOf } from './sites.js';

export const UP_BODY = 12e6, UP_OUT = 40e6, UP_KEEP = 2 * 3600e3, UP_HOUR = 90; const FILES = 800, TEXT = 7e6, HOUR = 3600e3;
const mac = async (env, s) => (await sign(env.SECRET_KEY, new TextEncoder().encode('up:' + s))).slice(0, 32);
/** ลิงก์ส่งไฟล์ของ key นี้ ใช้ได้ 1-2 ชั่วโมง (ลิงก์เดิมตลอดชั่วโมง) · ไม่มี SECRET_KEY = '' */
export async function upLink(env, kid, now = Date.now()) { if (!env.SECRET_KEY || !env.SLIPS) return ''; const s = `${kid}.${(Math.floor(now / HOUR) + 2) * HOUR / 1000}`; return `${siteUrl(env)}/v1/up/${s}.${await mac(env, s)}`; }
const kidOf = async (env, token) => { const m = /^(\d+)\.(\d+)\.([0-9a-f]{32})$/.exec(token); return m && env.SECRET_KEY && m[2] * 1000 > Date.now() && await mac(env, `${m[1]}.${m[2]}`) === m[3] ? +m[1] : 0; };

const text = (s, status = 200) => new Response(s + '\n', { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
const has = (b, ...x) => x.every((v, i) => b[i] === v);
export const picType = b => (has(b, 0x89, 0x50, 0x4e, 0x47) ? 'image/png' : has(b, 0xff, 0xd8, 0xff) ? 'image/jpeg' : has(b, 0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 ? 'image/webp' : '');
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
/** อ่านสตรีมจนครบ · เกิน max = null */
async function drain(stream, max) { const rd = stream.getReader(), l = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > max) { rd.cancel().catch(() => {}); return null; } l.push(value); } const out = new Uint8Array(n); let at = 0; for (const x of l) { out.set(x, at); at += x.length; } return out; }

/** ไฟล์ใน tar: [path, bytes] · รองรับชื่อยาวแบบ GNU และ pax (tar ของ Linux, macOS, Windows) */
export function* tarFiles(b) {
  const dec = new TextDecoder(), str = (o, n) => { const s = b.subarray(o, o + n), z = s.indexOf(0); return dec.decode(z < 0 ? s : s.subarray(0, z)); }; let name = '';
  for (let at = 0; at + 512 <= b.length;) {
    if (!b[at]) { at += 512; continue; }
    const size = parseInt(str(at + 124, 12).trim(), 8) || 0, type = String.fromCharCode(b[at + 156] || 48), from = at + 512; at = from + Math.ceil(size / 512) * 512; if (from + size > b.length) return;
    if (type === 'L') { name = str(from, size); continue; }
    if (type === 'x') { name = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(dec.decode(b.subarray(from, from + size)))?.[1] || name; continue; }
    if (type === 'g' || type === 'K') continue;
    const pre = str(from - 512 + 257, 5) === 'ustar' && b[from - 512 + 263] === 48 ? str(from - 512 + 345, 155) : '', p = name || (pre ? pre + '/' : '') + str(from - 512, 100); name = '';
    if (type === '0' || type === '7') yield [p, b.subarray(from, from + size)];
  }
}
const SKIP = /(?:^|\/)(?:node_modules|\.git|\.next\/cache|\.venv|venv|__pycache__|\.cache)\/|(?:^|\/)(?:\._[^/]*|\.DS_Store|\.env(?!\.example|\.sample)[^/]*)$/, SHOWN = /^(?:image|font|audio|video)\/|^application\/(?:pdf|wasm|font)/, GLB = p => /\.(?:glb|gltf|bin|stl|obj)$/i.test(p);
/** tar → ไฟล์ที่เก็บ: ข้อความก่อน แล้วรูปกับฟอนต์จากเล็กไปใหญ่ จนเต็มที่ · ไฟล์ .env ไม่เก็บแม้จะส่งมา */
export function pickFiles(bytes) {
  const all = [], dec = new TextDecoder('utf-8', { fatal: true }); let left = 0;
  for (const [p0, d] of tarFiles(bytes)) {
    const p = p0.replace(/\\/g, '/').replace(/^(?:\.?\/)+/, ''); if (!p || SKIP.test(p) || p.split('/').includes('..')) continue;
    if (d.length > (GLB(p) ? 5e6 : 3e6)) { left++; continue; }
    let t = null; if (d.subarray(0, 8000).indexOf(0) < 0) try { t = dec.decode(d); } catch { /* ไม่ใช่ UTF-8 */ }
    const m = mimeOf(p); if (t === null && !SHOWN.test(m) && !GLB(p)) { left++; continue; } all.push({ p, t: t ?? `data:${m};base64,${b64(d)}`, bin: t === null });
  }
  if (!all.some(f => /\.gltf$/i.test(f.p))) for (let i = all.length - 1; i >= 0; i--) if (all[i].bin && /\.bin$/i.test(all[i].p)) { all.splice(i, 1); left++; } // .bin เก็บเฉพาะที่มากับ .gltf
  all.sort((a, b) => a.bin - b.bin || a.t.length - b.t.length); const files = []; let n = 0; for (const f of all) { if (files.length >= FILES || n + f.t.length > TEXT) { left++; continue; } n += f.t.length; files.push([f.p, f.t]); }
  return { files, left };
}
const key = (kid, what) => `up/${kid}/${what}`;
/** POST /v1/up/<ลิงก์>: รับ .tar.gz ของโฟลเดอร์ รูปหนึ่งรูป โมเดล .glb หนึ่งไฟล์ หรือไฟล์ HTML ไฟล์เดียว · ตอบเป็นข้อความสั้นให้ AI อ่าน */
export async function takeUp(req, env, token) {
  if (req.method !== 'POST' && req.method !== 'PUT') return text('Send the file with POST.', 405);
  const kid = await kidOf(env, token), row = kid && await env.DB.prepare('SELECT 1 n FROM api_keys k JOIN users u ON u.id=k.user_id WHERE k.id=? AND k.revoked=0 AND COALESCE(u.banned,0)=0').bind(kid).first();
  if (!row) return text('This address has expired. Call the tool again: its result gives a new command.', 403);
  if (await limited(env, 'vup:' + kid, UP_HOUR, HOUR)) return text(`Limit reached: ${UP_HOUR} uploads an hour.`, 429);
  const b = +req.headers.get('content-length') > UP_BODY || !req.body ? null : await drain(req.body, UP_BODY); if (!b) return text(`Nothing was kept: the upload is empty or over ${UP_BODY / 1e6} MB. Leave out node_modules, videos and build caches.`, 413);
  const pic = picType(b), put = (what, v) => env.SLIPS.put(key(kid, what), JSON.stringify(v), { httpMetadata: { contentType: 'application/json' } });
  if (pic) { if (b.length > 8e6) return text('Nothing was kept: a picture can be up to 8 MB.', 413); await put('pic', { at: Date.now(), pic: `data:${pic};base64,${b64(b)}` }); return text('Picture received. Call match_picture now.'); }
  if (has(b, 0x67, 0x6c, 0x54, 0x46)) { await put('files', { at: Date.now(), files: [['model.glb', `data:model/gltf-binary;base64,${b64(b)}`]] }); return text('3D model received as model.glb. Call the tool again now with file "model.glb".'); }
  if (/^\s*<(?:!doctype|html|head|body|!--)/i.test(new TextDecoder().decode(b.subarray(0, 200)))) { await put('files', { at: Date.now(), files: [['index.html', new TextDecoder().decode(b)]] }); return text('Page received as index.html. Call the tool again now.'); }
  let raw = null; try { raw = has(b, 0x1f, 0x8b) ? await drain(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')), UP_OUT) : new TextDecoder().decode(b.subarray(257, 262)) === 'ustar' ? b : undefined; } catch { raw = undefined; }
  if (raw === undefined) return text('Nothing was kept: send a .tar.gz of the folder, one PNG, JPEG or WebP picture, one .glb model, or one HTML file. In PowerShell a pipe damages the archive: write it to a file first, then send the file.', 400);
  if (!raw) return text(`Nothing was kept: the folder is over ${UP_OUT / 1e6} MB unpacked. Leave out node_modules, videos and build caches.`, 413);
  const r = pickFiles(raw); if (!r.files.length) return text('Nothing was kept: no files that can be read were found in the archive.', 400);
  await put('files', { at: Date.now(), files: r.files }); const pages = r.files.map(f => f[0]).filter(p => /\.html?$/i.test(p));
  return text(`Received ${r.files.length} files${r.left ? ` (${r.left} left out: too large or not readable)` : ''}.${pages.length ? ` Pages: ${pages.slice(0, 8).join(', ')}${pages.length > 8 ? ', …' : ''}.` : ''} Call the tool again now.`);
}
const read = async (env, kid, what) => { const v = await env.SLIPS?.get(key(kid, what)).then(o => o && o.json()).catch(() => null); return v && v.at > Date.now() - UP_KEEP ? v : null; };
/** ของล่าสุดที่ key นี้ส่งมา: { files: Map | null, at, pictures } */
export const upBefore = (env, kid) => ({ get: async () => (await read(env, kid, 'before'))?.files || null, put: files => env.SLIPS.put(key(kid, 'before'), JSON.stringify({ at: Date.now(), files }), { httpMetadata: { contentType: 'application/json' } }) }); // ฉบับก่อนแก้ของ compare_pages
export async function upOf(env, kid) { const [f, p] = await Promise.all([read(env, kid, 'files'), read(env, kid, 'pic')]); return { files: f ? new Map(f.files) : null, at: f?.at || 0, pictures: p ? [p.pic] : [] }; }
/** คำสั่งที่โปรแกรมต้องรันเพื่อส่งโฟลเดอร์ · รูปใช้ลิงก์เดียวกัน */
export const upHow = (url, pic) => `cd into the folder (for a project with a build step, its build output such as dist), then run:\ntar czf - --exclude=node_modules --exclude=.git --exclude='.env*' . | curl -sS --data-binary @- '${url}'${pic ? `\nThe picture goes to the same address:\ncurl -sS --data-binary @picture.png '${url}'` : ''}\nPowerShell: tar -czf up.tgz --exclude=node_modules --exclude=.git . ; curl.exe -sS --data-binary '@up.tgz' '${url}' ; del up.tgz`;
/** ลบของที่หมดเวลา (งานตามเวลา) เฉพาะใต้ up/ */
export async function upClean(env, now = Date.now()) { let n = 0; for (const k of (await env.SLIPS?.list?.({ prefix: 'up/' }).catch(() => null))?.objects || []) if (k.uploaded && +new Date(k.uploaded) < now - UP_KEEP) { await env.SLIPS.delete(k.key).catch(() => {}); n++; } return n; }
