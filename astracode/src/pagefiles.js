/* global window, document, HTMLImageElement, HTMLMediaElement, HTMLSourceElement, HTMLVideoElement, XMLHttpRequest, MutationObserver, addEventListener, localStorage */
// ไฟล์ของโปรเจกต์ที่โค้ดในหน้าโหลดเอง (โมเดล .glb · .json · เสียง · วิดีโอ · รูปที่สคริปต์สร้าง): หน้าที่รวมเป็น HTML เดียวไม่มีที่อยู่ไฟล์จริงให้โหลด
// fileShim คืนสคริปต์ที่ตอบไฟล์พวกนั้นจากในหน้าเอง · public/code.js มีฟังก์ชันเดียวกันทุกตัวอักษร (tests/code.test.mjs เทียบให้)
/* pagefiles */
function fileShim(files, dir = '', base = '') {
  const bin = t => /^data:[\w.+/-]*;base64,/.test(t), all = [...files].map(([p, t]) => [p, String(t ?? '')]), js = all.map(([p, t]) => bin(t) ? '' : /\.(?:m?js|json|gltf)$/i.test(p) ? t : /\.html?$/i.test(p) ? (t.match(/<script\b[\s\S]*?<\/script>/gi) || []).join('\n') : '').join('\n'), code = js + all.map(([p, t]) => /\.html?$/i.test(p) ? t : '').join('\n');
  const named = (p, t) => { const n = p.split('/').pop(), ext = n.split('.').pop().replace(/\W/g, ''); return t.includes(n) || new RegExp(`(?:\\}|['"\`])\\.${ext}\\b`, 'i').test(t); }; // ชื่อไฟล์ตรง ๆ หรือชื่อที่ต่อขึ้นมาเอง เช่น `m/${name}.png`
  const MIME = { json: 'application/json', gltf: 'model/gltf+json', svg: 'image/svg+xml', csv: 'text/csv', xml: 'text/xml', html: 'text/html', htm: 'text/html' }, F = {}; let room = 14e6;
  for (const [p, t] of all) { const ext = p.split('.').pop().toLowerCase(); if (/(?:^|\/)\.|(?:^|\/)node_modules\//.test(p) || /^(?:m?js|css|scss|jsx|tsx?|vue|svelte|md|py|lock)$/.test(ext) || (t.startsWith('data:image/') ? !named(p, js) : !bin(t) && !named(p, code)) || (room -= t.length) < 0) continue; F[p] = bin(t) ? t : [MIME[ext] || 'text/plain', t]; }
  if (!Object.keys(F).length) return '';
  const run = (F, D) => {
    // b = โฟลเดอร์ของหน้า · หน้าอยู่ในโฟลเดอร์ย่อยจริง (/shop/) = นับจากรากของงาน ../data.json และ /data.json จึงถูกไฟล์ · /preview/ คือรากของหน้าตัวอย่างในเบราว์เซอร์ที่เปลี่ยนที่อยู่ไม่ได้
    const at = u => { try { const b = new URL('.', document.baseURI).href, e = D && '/' + encodeURI(D), in1 = e && b.endsWith(e), r = in1 ? b.slice(0, 1 - e.length) : b, h = new URL(u, document.baseURI).href.split(/[?#]/)[0], r0 = [r, r.replace(/\/preview\/$/, '/')].find(x => h.startsWith(x)); if (!r0) return 0; const p = decodeURIComponent(h.slice(r0.length)), k = (in1 ? [p] : [D + p, p]).find(x => Object.prototype.hasOwnProperty.call(F, x)); return k ? F[k] : 0; } catch { return 0; } };
    const url = v => typeof v === 'string' ? v : 'data:' + v[0] + ';charset=utf-8,' + encodeURIComponent(v[1]), sw = u => { const v = at(u); return v ? url(v) : u; };
    const res = v => { let b, m; if (typeof v === 'string') { const i = v.indexOf(','), s = atob(v.slice(i + 1)); m = v.slice(5, i).split(';')[0]; b = new Uint8Array(s.length); for (let n = 0; n < s.length; n++) b[n] = s.charCodeAt(n); } else { m = v[0]; b = new TextEncoder().encode(v[1]); } return new Response(b, { headers: { 'content-type': m, 'content-length': String(b.length) } }); };
    const f0 = window.fetch; window.fetch = function (q, i) { const v = /^get$/i.test((i && i.method) || (q && q.method) || 'get') && at(q instanceof Request ? q.url : String(q)); return v ? Promise.resolve(res(v)) : f0.apply(this, arguments); };
    const X = XMLHttpRequest.prototype, o0 = X.open; X.open = function (m, u, ...r) { return o0.call(this, m, /^get$/i.test(m) ? sw(u) : u, ...r); };
    for (const [C, a] of [[HTMLImageElement, 'src'], [HTMLMediaElement, 'src'], [HTMLSourceElement, 'src'], [HTMLVideoElement, 'poster']]) { const d = Object.getOwnPropertyDescriptor(C.prototype, a); if (d && d.set) Object.defineProperty(C.prototype, a, { ...d, set(u) { d.set.call(this, sw(u)); } }); }
    const A = window.Audio; window.Audio = function (u) { const a = new A(); if (u !== undefined) { a.preload = 'auto'; a.src = u; } return a; }; window.Audio.prototype = A.prototype;
    const T = /^(?:img|audio|video|source|track|embed)$/i, fix = e => { if (T.test(e.tagName)) for (const a of ['src', 'poster']) { const s = e.getAttribute(a), v = s && !/^(?:data|blob):/.test(s) && at(s); if (v) { e.setAttribute(a, url(v)); if (/^source$/i.test(e.tagName) && e.parentNode && e.parentNode.load) e.parentNode.load(); } } };
    new MutationObserver(L => { for (const m of L) if (m.type === 'attributes') fix(m.target); else for (const n of m.addedNodes) if (n.nodeType === 1) { fix(n); n.querySelectorAll('img,audio,video,source,track,embed').forEach(fix); } }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'poster'] });
  };
  return `${base && `<base href="${base}">`}<script>{const __name=f=>f;(${run})(${JSON.stringify(F).replace(/</g, '\\u003c')},${JSON.stringify(dir)});document.currentScript.remove()}<\/script>`;
}
// localStorage, sessionStorage และ document.cookie แทนของจริง: หน้าใน sandbox เรียกแล้วเกิดข้อผิดพลาด สคริปต์หยุดทั้งหน้า · ใช้ได้ครบแบบของจริง (localStorage.ชื่อ และ Object.keys(localStorage) ด้วย)
// keep = จำข้ามหน้าไว้ในชื่อกรอบ (window.name) เฉพาะหน้าที่อยู่ในกรอบของเรา (หน้าตัวอย่าง ลิงก์แชร์) · เว็บที่เผยแพร่ห้ามใช้: เว็บอื่นที่เปิดต่อในแท็บเดียวกันอ่านชื่อของแท็บได้
// เขียนทันทีที่ค่าเปลี่ยน: เบราว์เซอร์สลับโปรเซสตอนย้ายหน้าครั้งแรก เขียนตอนหน้าปิดไม่ทัน · พักระหว่างครั้ง 20 เท่าของเวลาที่เขียน ข้อมูลก้อนใหญ่จึงไม่ทำให้หน้าหน่วง · public/preview.html มีตัวเดียวกันทุกตัวอักษร
function pageStore(keep) {
  const M = {}; let K = {}, timer = 0, rest = 0; keep = keep && window.parent !== window;
  if (keep) try { if (window.name.startsWith('kyber:')) K = JSON.parse(window.name.slice(6)); } catch (e) { K = {}; }
  const save = () => { const o = {}; for (const n in M) if (M[n].size) o[n] = Object.fromEntries(M[n]); try { if (/^(?:kyber:|$)/.test(window.name)) window.name = Object.keys(o).length ? 'kyber:' + JSON.stringify(o) : ''; } catch (e) { rest = 1e4; } };
  const soon = () => { if (keep && !timer) timer = setTimeout(() => { const t = performance.now(); timer = 0; rest = 0; save(); rest = rest || (performance.now() - t) * 20; }, rest); };
  const map = n => { const m = M[n] = new Map(Object.entries(K[n] || {})); for (const f of ['set', 'delete', 'clear']) { const g = m[f]; m[f] = (...a) => { soon(); return g.apply(m, a); }; } return m; };
  const box = n => {
    const m = map(n), api = { getItem: k => m.has(String(k)) ? m.get(String(k)) : null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); }, clear: () => { m.clear(); }, key: i => [...m.keys()][i] ?? null };
    return new Proxy(api, { get: (t, k) => k === 'length' ? m.size : k in t ? t[k] : m.get(k), set: (t, k, v) => { m.set(String(k), String(v)); return true; }, has: (t, k) => k in t || m.has(k), deleteProperty: (t, k) => { m.delete(k); return true; }, ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (t, k) => m.has(k) ? { value: m.get(k), writable: true, enumerable: true, configurable: true } : undefined });
  };
  try { localStorage.getItem('_'); } catch (e) { for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, { configurable: true, value: box(n) }); }
  try { document.cookie.length; } catch (e) {
    const m = map('cookie'), gone = s => { const a = /;\s*max-age\s*=\s*(-?\d+)/i.exec(s), x = /;\s*expires\s*=\s*([^;]+)/i.exec(s); return a ? +a[1] <= 0 : !!x && Date.parse(x[1]) < Date.now(); };
    Object.defineProperty(document, 'cookie', { configurable: true, get: () => [...m].map(([k, v]) => k + '=' + v).join('; '), set: s => { const p = String(s).split(';')[0], i = p.indexOf('='), k = p.slice(0, i).trim(); if (i < 1) return; if (gone(String(s))) m.delete(k); else m.set(k, p.slice(i + 1).trim()); } });
  }
  if (keep && Object.keys(M).length) { addEventListener('beforeunload', save); addEventListener('pagehide', save); }
}
/** บรรทัดเดียวเสมอ: เลขบรรทัดของข้อผิดพลาดในหน้าลูกค้าจึงไม่เลื่อน */
function storeShim(keep) { return `<script>{const __name=f=>f;(${String(pageStore).replace(/\n\s*/g, ' ')})(${keep ? 1 : 0})}<\/script>`; }
/** ใส่สคริปต์ต้น <head> · หน้าที่ไม่มี <head> ใส่หลัง <html> หรือหลัง doctype: อะไรที่มาก่อน doctype ทำให้เบราว์เซอร์ใช้กติกาหน้าเว็บยุคเก่า เลย์เอาต์เพี้ยน */
function intoHead(html, add) { const re = [/<head(?:\s[^>]*)?>/i, /<html(?:\s[^>]*)?>/i, /<!doctype[^>]*>/i].find(x => x.test(html)); return re ? html.replace(re, m => m + add) : add + html; }
/* /pagefiles */
const STORAGE_SHIM = storeShim(false); // เว็บที่เผยแพร่ และหน้าที่เซิร์ฟเวอร์เปิดตรวจ: ของที่หน้าเก็บไว้อยู่แค่ในหน้านั้น
export { STORAGE_SHIM, fileShim, intoHead, pageStore, storeShim };
