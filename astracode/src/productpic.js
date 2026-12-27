// เครื่องมือ product_photo: รูปสินค้าสำหรับร้านค้าออนไลน์ · ลบพื้นหลัง จัดกลาง วางพื้นขาว (หรือใส / สีอื่น) ออกเป็นขนาดของแต่ละที่ ทีละหลายรูป
// 1) ตัดพื้นหลังด้วย Cloudflare Images (binding IMAGES, segment) ฟรี 5,000 รูปต่อเดือน มีเพดานของเราเองต่ำกว่านั้น
// 2) จัดภาพบน canvas ในเบราว์เซอร์ของเซิร์ฟเวอร์ แล้ววัดผลด้วยโค้ด: ตัดไม่ขาด สินค้าชนขอบ รูปเล็กไป บอกตรง ๆ · ตัวสินค้าไม่ถูกวาดใหม่หรือแต่งเติม
import { limited } from './core.js';
import { getSetting } from './billing.js';
import { CAP_SEE, browserMs, runBrowser } from './browser.js';
import { remote } from './usepage.js';

export const PHOTO_MAX = 12, PHOTO_DAY = 60, SEG_CAP = 4500, BATCH = 7e6; // รูปต่อครั้ง · ต่อคนต่อวัน · รวมทั้งเว็บต่อเดือน · base64 ต่อการเปิดเบราว์เซอร์หนึ่งครั้ง
/** ขนาดที่ใช้กันทั่วไปของแต่ละที่ (กว้าง สูง ไฟล์ไม่เกินกี่ไบต์) */
export const SHOPS = { shopee: ['Shopee', 1024, 1024, 1.9e6], lazada: ['Lazada', 1200, 1200, 2.8e6], tiktok: ['TikTok Shop', 1200, 1200, 4.5e6], facebook: ['Facebook', 1080, 1080, 4e6], instagram: ['Instagram', 1080, 1350, 4e6], square: ['สี่เหลี่ยมจัตุรัส', 1200, 1200, 4e6] };
const key = () => 'img_seg:' + new Date().toISOString().slice(0, 7), bytesOf = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
const b64of = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };

/** zip แบบไม่บีบอัด (รูปบีบมาแล้ว) */
export function zipStore(files) {
  const T = zipStore.t ||= new Uint32Array(256).map((_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const out = [], dir = []; let at = 0; const le = (n, k) => Uint8Array.from({ length: k }, (_, i) => n >>> (8 * i) & 255), add = (l, ...b) => { let n = 0; for (const x of b) { l.push(x); n += x.length; } return n; };
  for (const [name, b] of files) { const nm = new TextEncoder().encode(name), head = [le(20, 2), le(0x800, 2), le(0, 2), le(0, 2), le(33, 2), le(crc(b), 4), le(b.length, 4), le(b.length, 4), le(nm.length, 2), le(0, 2)], was = at; at += add(out, le(0x04034b50, 4), ...head, nm, b); add(dir, le(0x02014b50, 4), le(20, 2), ...head, le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(was, 4), nm); }
  const n = dir.reduce((s, x) => s + x.length, 0), all = [...out, ...dir, le(0x06054b50, 4), le(0, 4), le(files.length, 2), le(files.length, 2), le(n, 4), le(at, 4), le(0, 2)], u = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of all) { u.set(x, i); i += x.length; } return u;
}

/* global document, Image, OffscreenCanvas */
/** ในเบราว์เซอร์: รูปที่ตัดพื้นหลังแล้ว → ภาพสำเร็จทุกขนาด + แผ่นรวมให้ดู + สิ่งที่วัดได้ */
export async function compose(x, O) {
  const c = await x.browser.newContext({ viewport: { width: 400, height: 300 } }), p = await c.newPage(); await p.setContent('<!doctype html><body></body>');
  const r = await p.evaluate(async o => {
    globalThis.__name ||= f => f; const load = b => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('picture')); i.src = 'data:image/png;base64,' + b; }), canvas = (w, h) => { const k = document.createElement('canvas'); k.width = w; k.height = h; return k; }, out = [], info = [], done = [];
    for (const [n, q] of o.pics.entries()) {
      const im = await load(q.b64).catch(() => null); if (!im) { info.push({ n, dead: true }); continue; }
      const W = im.width, H = im.height, k = canvas(W, H), g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, W, H), A = D.data;
      // เศษเล็ก ๆ ที่ติดมาจากพื้นหลัง: หากลุ่มบนภาพย่อ กลุ่มที่เล็กกว่า 0.6% ของทั้งหมดเอาออก
      const s = Math.max(1, Math.ceil(Math.max(W, H) / 220)), w = Math.ceil(W / s), h = Math.ceil(H / s), M = new Uint8Array(w * h); for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (A[(y * W + i) * 4 + 3] > 40) M[(y / s | 0) * w + (i / s | 0)] = 1;
      const id = new Int32Array(w * h), size = [0]; for (let a = 0; a < w * h; a++) if (M[a] && !id[a]) { const t = size.length, st = [a]; id[a] = t; let m = 0; while (st.length) { const b = st.pop(); m++; const X = b % w, Y = b / w | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = X + dx, v = Y + dy; if (u < 0 || v < 0 || u >= w || v >= h) continue; const e = v * w + u; if (M[e] && !id[e]) { id[e] = t; st.push(e); } } } size.push(m); }
      const all = size.reduce((a, b) => a + b, 0), keep = size.map(m => m >= all * .006); let x0 = W, y0 = H, x1 = -1, y1 = -1, on = 0; for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const a = (y * W + i) * 4 + 3, t = id[(y / s | 0) * w + (i / s | 0)]; if (A[a] < 10 || !keep[t]) { if (A[a]) A[a] = 0; continue; } if (A[a] > 40) { on++; if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      const cover = on / (W * H); if (x1 < 0 || cover < .004) { info.push({ n, none: true }); continue; } g.putImageData(D, 0, 0);
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, cut = [x0 <= 1 && 'left', y0 <= 1 && 'top', x1 >= W - 2 && 'right', y1 >= H - 2 && 'bottom'].filter(Boolean), I = { n, w: W, h: H, cover, bw, bh, cut, up: 0 };
      for (const z of o.sizes) {
        const f = Math.min(z.w * o.fill / bw, z.h * o.fill / bh), dw = bw * f, dh = bh * f, dx = (z.w - dw) / 2, dy = (z.h - dh) / 2; I.up = Math.max(I.up, f); const K = canvas(z.w, z.h), G = K.getContext('2d'); G.imageSmoothingQuality = 'high';
        if (o.ground !== 'transparent') { G.fillStyle = o.ground; G.fillRect(0, 0, z.w, z.h); } if (o.shadow && o.ground !== 'transparent') { G.save(); G.filter = `blur(${Math.round(z.w * .012)}px)`; G.fillStyle = 'rgba(0,0,0,.26)'; G.beginPath(); G.ellipse(z.w / 2, dy + dh - dh * .004, dw * .4, Math.max(5, z.h * .011), 0, 0, 7); G.fill(); G.restore(); }
        // ย่อทีละครึ่ง ขอบจะคมและไม่เป็นหยัก
        let src = k, sx = x0, sy = y0, sw = bw, sh = bh; while (sw / 2 > dw && sh / 2 > dh) { const t = canvas(Math.round(sw / 2), Math.round(sh / 2)), T = t.getContext('2d'); T.imageSmoothingQuality = 'high'; T.drawImage(src, sx, sy, sw, sh, 0, 0, t.width, t.height); src = t; sx = sy = 0; sw = t.width; sh = t.height; } G.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
        let url = '', type = 'png'; if (o.ground === 'transparent') url = K.toDataURL('image/png'); else { type = 'jpg'; for (const Q of [.93, .88, .8, .7]) { url = K.toDataURL('image/jpeg', Q); if (url.length * .75 < z.max) break; } } out.push({ n, z: z.id, type, b64: url.slice(url.indexOf(',') + 1) }); if (z === o.sizes[0]) done.push([K, n]);
      }
      info.push(I);
    }
    // แผ่นรวม: ให้ AI ดูผล และเป็นภาพตัวอย่างของการ์ด
    const cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(done.length)))), cell = done.length === 1 ? 560 : 300, S = canvas(cols * (cell + 12) + 12, Math.ceil(done.length / cols) * (cell + 12) + 12), T = S.getContext('2d'); T.fillStyle = '#d9dce1'; T.fillRect(0, 0, S.width, S.height); done.forEach(([K, n], i) => { const x = 12 + i % cols * (cell + 12), y = 12 + (i / cols | 0) * (cell + 12), f = Math.min(cell / K.width, cell / K.height), w = K.width * f, h = K.height * f; if (o.ground === 'transparent') { T.fillStyle = '#eef0f3'; T.fillRect(x, y, cell, cell); } T.imageSmoothingQuality = 'high'; T.drawImage(K, x + (cell - w) / 2, y + (cell - h) / 2, w, h); if (o.total > 1) { T.fillStyle = '#111'; T.fillRect(x, y, 34, 26); T.fillStyle = '#fff'; T.font = '600 16px sans-serif'; T.fillText(String(o.from + n + 1), x + 9, y + 19); } });
    return { out, info, sheet: done.length ? S.toDataURL('image/jpeg', .86).split(',')[1] : '' };
  }, O).catch(e => ({ dead: String(e && e.message || e).slice(0, 160) })); await c.close().catch(() => {}); return r;
}

/** ตัดพื้นหลังหนึ่งรูป → PNG base64 */
async function cutOut(env, url) {
  const m = /^data:image\/[\w+.-]+;base64,(.+)$/s.exec(url); if (!m) return null; const res = (await env.IMAGES.input(new Blob([bytesOf(m[1])]).stream()).transform({ segment: 'foreground' }).output({ format: 'image/png' })).response(); return res.ok ? b64of(await res.arrayBuffer()) : null;
}
const clean = s => String(s || '').replace(/[\\/:*?"<>|[\]\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50);

export async function productPhoto(a, ctx) {
  const { env } = ctx, bad = m => ({ ok: false, label: 'product photo', result: 'Error: ' + m }); if (!env.IMAGES || !env.BROWSER || !ctx.keepFile) return bad('removing the background is not available here now. Tell the user plainly.');
  const P = ctx.pictures || [], fresh = Math.min(P.length, ctx.fresh || P.length), want = (Array.isArray(a.pictures) ? a.pictures : []).map(n => Math.floor(+n) - 1).filter(n => n >= 0 && n < fresh), at = P.length - fresh, list = (want.length ? [...new Set(want)] : Array.from({ length: fresh }, (_, i) => i)).slice(0, PHOTO_MAX); if (!list.length) return bad('there is no picture in this chat. Ask the user to attach the photos of the product (up to 12 at a time).');
  const sizes = [...new Set((Array.isArray(a.sizes) && a.sizes.length ? a.sizes : ['square']).map(s => String(s).toLowerCase()).filter(s => SHOPS[s]))].map(id => ({ id, w: SHOPS[id][1], h: SHOPS[id][2], max: SHOPS[id][3] })); if (!sizes.length) return bad(`"sizes" can be: ${Object.keys(SHOPS).join(', ')}.`);
  // ของที่ขอแล้วไม่ได้ทำต้องบอกทุกอย่าง: ขนาดที่ไม่มี รูปที่ไม่มี รูปเกินจำนวนต่อครั้ง สีพื้นที่อ่านไม่ออก
  const asked = Array.isArray(a.pictures) ? a.pictures : [], odd = [...new Set((Array.isArray(a.sizes) ? a.sizes : []).map(s => String(s).toLowerCase()).filter(s => !SHOPS[s]))], gone = asked.filter(n => !(Math.floor(+n) >= 1 && Math.floor(+n) <= fresh)), over = (want.length ? new Set(want).size : fresh) - list.length, early = [];
  if (odd.length) early.push(`No size is called ${odd.slice(0, 6).map(s => `"${s.slice(0, 30)}"`).join(', ')}, so nothing was made for it. The sizes are: ${Object.keys(SHOPS).join(', ')}.`); if (gone.length) early.push(`There is no picture ${gone.slice(0, 12).join(', ')}: the chat has ${fresh}.${want.length ? '' : ' All of them were made instead.'}`);
  if (over > 0) early.push(`${over} more picture(s) were not made: one call takes ${PHOTO_MAX}. Call again with "pictures" for the rest.`); if (a.ground && !/^(?:transparent|white)$/i.test(a.ground) && !/^#[0-9a-f]{6}$/i.test(a.ground)) early.push(`The ground "${String(a.ground).slice(0, 30)}" is not a colour code like #f5f0e8, so white was used.`);
  const ground = a.ground === 'transparent' ? 'transparent' : /^#[0-9a-f]{6}$/i.test(a.ground || '') ? a.ground : '#ffffff', fill = Math.min(0.98, Math.max(0.4, (+a.fill || 86) / 100));
  const used = +(await getSetting(env, key()).catch(() => 0)) || 0; if (used + list.length > SEG_CAP || await browserMs(env) > CAP_SEE) return bad('the background remover has reached its limit for this month. Say so, and that it starts again on the first day of next month.');
  for (let i = 0; i < list.length; i++) if (await limited(env, 'photo:' + ctx.who, PHOTO_DAY, 864e5)) return bad(`up to ${PHOTO_DAY} pictures a day per person. Tell the user to go on tomorrow.`);
  const cuts = []; let fail = 0; for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map(async (n, k) => { cuts[i + k] = await cutOut(env, P[at + n]).catch(e => { console.log('photo', e.message); return null; }); if (!cuts[i + k]) fail++; }));
  await env.DB.prepare('INSERT INTO settings (key,value) VALUES (?1,?2) ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+?2').bind(key(), list.length).run().catch(() => {}); if (fail === list.length) return bad('the background could not be removed just now. Try once more in a minute.');
  const groups = [[]]; let sum = 0; cuts.forEach((b64, i) => { if (!b64) return; if (sum && sum + b64.length > BATCH) { groups.push([]); sum = 0; } groups.at(-1).push({ i, b64 }); sum += b64.length; });
  const files = [], notes = early, sheets = [], names = Array.isArray(a.names) ? a.names : []; for (const G of groups) {
    const R = (await runBrowser(env, remote(compose, { pics: G.map(g => ({ b64: g.b64 })), sizes, ground, fill, shadow: a.shadow === true, from: G[0].i, total: list.length }), { timeout: 50e3 })).result; if (!R || R.dead) { notes.push(`Pictures ${G.map(g => g.i + 1).join(', ')}: could not be finished just now.`); continue; }
    if (R.sheet) sheets.push(R.sheet); for (const f of R.out) { const i = G[f.n].i, z = SHOPS[f.z]; files.push([`${String(i + 1).padStart(2, '0')}-${clean(names[i]) || 'สินค้า'}-${f.z}-${z[1]}x${z[2]}.${f.type}`, bytesOf(f.b64)]); }
    for (const x of R.info) { const n = G[x.n].i + 1; if (x.dead || x.none) notes.push(`Picture ${n}: no product could be told apart from the background. A photo on a plain ground with more light works better.`); else { if (x.cover > 0.93) notes.push(`Picture ${n}: almost everything was kept, so the background is probably still there. Look at it.`); if (x.cut.length) notes.push(`Picture ${n}: the product touches the ${x.cut.join(' and ')} edge of the original photo, so that side is cut off in the photo itself.`); if (x.up > 1.35) notes.push(`Picture ${n}: the product is only ${x.bw}×${x.bh} px in the photo and was enlarged ${x.up.toFixed(1)} times, so it looks soft. A closer photo is better.`); } }
  }
  if (fail) notes.push(`${fail} picture(s) could not be read by the background remover.`); if (!files.length) return bad(notes.join(' ') || 'nothing could be made from these pictures.');
  const one = files.length === 1, name = one ? files[0][0].replace(/^\d\d-/, '') : `${clean(a.title) || 'รูปสินค้า'}-${files.length}-ไฟล์.zip`, f = await ctx.keepFile(name, b64of(one ? files[0][1] : zipStore(files)), { thumb: sheets[0] });
  return { ok: true, label: name, q: name, n: list.length, step: { sizes: sizes.length, ...(notes.length && { bad: notes.length }) }, pics: sheets.slice(0, 3).map(b64 => ({ view: 'result', b64 })), emit: f.emit, result: `Made ${files.length} file(s) from ${list.length} photo(s): ${sizes.map(z => `${SHOPS[z.id][0]} ${z.w}×${z.h}`).join(', ')}, ${ground === 'transparent' ? 'transparent PNG' : ground === '#ffffff' ? 'white ground, JPG' : `ground ${ground}, JPG`}. They are on the user's screen as "${name}" with a download button.${notes.length ? `\nMeasured by code, tell the user:\n- ${notes.join('\n- ')}` : ''}\nLook at the picture of the results: parts of the product missing, background left between parts, soft edges. Say what you see; the product itself was not redrawn. The sizes are the ones commonly used; each shop shows its own limits when uploading. Reply in one or two short lines.` };
}
