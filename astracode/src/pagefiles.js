/* global window, document, HTMLImageElement, HTMLMediaElement, HTMLSourceElement, HTMLVideoElement, XMLHttpRequest, MutationObserver */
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
    const at = u => { try { const b = new URL('.', document.baseURI).href, h = new URL(u, document.baseURI).href.split(/[?#]/)[0]; if (!h.startsWith(b)) return 0; const p = decodeURIComponent(h.slice(b.length)), k = [D + p, p].find(x => Object.prototype.hasOwnProperty.call(F, x)); return k ? F[k] : 0; } catch { return 0; } };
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
/* /pagefiles */
export { fileShim };
