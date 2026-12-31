// Kyber Design ส่วนเครื่องมือ (design.js = หน้าจอ): อ่าน HTML/CSS ของโปรเจกต์ แก้ข้อความ สี ฟอนต์ ความโค้ง ระยะห่างในไฟล์จริงโดยไม่เรียก AI
// และสคริปต์ kdIn ที่ฝังไปกับหน้าตัวอย่าง (วงเลือก แก้ข้อความ วัดหน้า ลองกดปุ่ม) · หน้าตัวอย่างอยู่คนละ origin คุยกันด้วย postMessage เท่านั้น
window.KDK = (() => {
  // ---------- HTML ----------
  const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/, RAW = /^(?:script|style|textarea|title)$/, NOMARK = /^(?:html|head|meta|link|title|script|base|noscript|template|br|wbr|source|track|param|style)$/;
  const LOOSE = { li: /^li$/, dt: /^d[td]$/, dd: /^d[td]$/, option: /^opt(?:ion|group)$/, td: /^t[dhr]$/, th: /^t[dhr]$/, tr: /^(?:tr|tbody|tfoot)$/, p: /^(?:address|article|aside|blockquote|details|div|dl|fieldset|figure|footer|form|h[1-6]|header|hr|main|nav|ol|p|pre|section|table|ul)$/ };
  const TAG = /<!--[\s\S]*?(?:-->|$)|<!doctype[^>]*>|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  /** แท็กเปิดทุกตัวตามลำดับในไฟล์: n ชื่อ · a..b แท็กเปิด · c เริ่มแท็กปิด · e จบแท็กปิด · p ลำดับของแท็กแม่
   *  k = เลขที่ใช้อ้างกับหน้าตัวอย่าง นับเฉพาะแท็กที่มองเห็นได้ (เพิ่ม <link> / <style> ทีหลังเลขไม่เลื่อน) · f = เลขของ <style> */
  function tags(html) {
    const out = [], stack = []; let m, k = 0, f = 0; TAG.lastIndex = 0;
    while ((m = TAG.exec(html))) {
      if (m[1]) { // ปิดแท็กที่ชื่อตรงกันตัวใกล้สุด · ตัวที่ค้างอยู่ข้างใน (เช่น <li> ที่ไม่ได้ปิด) จบตรงนี้ด้วย
        const n = m[1].toLowerCase(); let k = stack.length - 1; while (k >= 0 && out[stack[k]].n !== n) k--; if (k < 0) continue;
        while (stack.length > k + 1) { const t = out[stack.pop()]; t.c = t.e = m.index; }
        const t = out[stack.pop()]; t.c = m.index; t.e = TAG.lastIndex; continue;
      }
      if (!m[2]) continue;
      const n = m[2].toLowerCase(), b = TAG.lastIndex, top = stack.length ? out[stack.at(-1)] : null; if (top && LOOSE[top.n]?.test(n)) { top.c = top.e = m.index; stack.pop(); } // <li> ตัวใหม่ปิดตัวก่อนให้เอง
      const t = { n, a: m.index, b, c: b, e: b, p: stack.at(-1) ?? -1 }; if (n === 'style') t.f = f++; else if (!NOMARK.test(n)) t.k = k++; out.push(t);
      if (VOID.test(n) || /\/\s*$/.test(m[3])) continue;
      if (RAW.test(n)) { const x = new RegExp(`</${n}\\s*>`, 'gi'); x.lastIndex = b; const y = x.exec(html); t.c = y ? y.index : html.length; t.e = y ? x.lastIndex : html.length; TAG.lastIndex = t.e; continue; }
      stack.push(out.length - 1);
    }
    for (const i of stack) out[i].c = out[i].e = html.length;
    return out;
  }
  /** ใส่เลขลำดับแท็กไว้ในหน้าตัวอย่าง (data-kd) จุดที่ผู้ใช้วงจึงย้อนกลับมาหาบรรทัดในไฟล์ได้ · ไฟล์จริงไม่เปลี่ยน */
  function mark(html) {
    if (html.length > 1.5e6) return html;
    let out = '', at = 0; for (const t of tags(html)) { const k = t.f != null ? ` data-kdf="#${t.f}"` : t.k != null ? ` data-kd="${t.k}"` : ''; if (!k) continue; const p = t.a + 1 + t.n.length; out += html.slice(at, p) + k; at = p; }
    return out + html.slice(at);
  }
  const lineOf = (s, i) => { let n = 1; for (let k = s.indexOf('\n'); k >= 0 && k < i; k = s.indexOf('\n', k + 1)) n++; return n; };
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', trade: '™', middot: '·', bull: '•', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', larr: '←', rarr: '→', uarr: '↑', darr: '↓', times: '×', deg: '°', baht: '฿', star: '☆', starf: '★', check: '✓', hearts: '♥' };
  const decode = s => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, x, n) => { try { return d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : ENT[n] ?? ENT[n.toLowerCase()] ?? m; } catch { return m; } });
  const enc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;'), flat = s => String(s ?? '').replace(/\s+/g, ' ').trim();
  /** ข้อความที่อยู่ในแท็กเลข k โดยตรง (ไม่นับข้อความในแท็กลูก) ตามลำดับ */
  function texts(html, no, T = tags(html)) {
    const i = T.findIndex(x => x.k === no), t = T[i]; if (!t) return []; const kids = T.filter(x => x.p === i), out = []; let at = t.b;
    for (const k of [...kids, null]) { const raw = html.slice(at, k ? k.a : t.c).replace(/<!--[\s\S]*?-->/g, x => ' '.repeat(x.length)); if (raw.trim()) { const s = at + raw.search(/\S/); out.push({ a: s, b: s + raw.trim().length, text: decode(raw.trim()) }); } if (k) at = k.e; }
    return out;
  }
  /** แก้ข้อความในไฟล์: ตรงกับที่เห็นบนหน้าเท่านั้น ไม่ตรง = null (ข้อความมาจากสคริปต์) */
  function setText(html, k, n, before, after) {
    const list = texts(html, k), t = list[n] && flat(list[n].text) === flat(before) ? list[n] : list.find(x => flat(x.text) === flat(before)); if (!t) return null;
    return html.slice(0, t.a) + enc(after.trim()) + html.slice(t.b);
  }
  /** แทนแท็กเลข ks ทั้งชุดด้วย HTML ใหม่ (วางที่ตัวแรก ตัวอื่นเอาออก) */
  function setParts(html, ks, neu) {
    const T = tags(html), list = ks.map(k => T.find(t => t.k === k)).filter(Boolean).sort((a, b) => b.a - a.a); if (!list.length || list.length !== ks.length) return null;
    let s = html; list.forEach((t, i) => { s = s.slice(0, t.a) + (i === list.length - 1 ? neu : '') + s.slice(t.e); }); return s;
  }
  /** ข้อความที่สคริปต์สร้าง: แก้ได้เมื่อเจอที่เดียวในทั้งโปรเจกต์ และแก้แล้วไม่ทำให้โค้ดพัง */
  function setLoose(files, before, after) {
    const key = before.trim(); if (key.length < 2 || /[\r\n]/.test(key)) return null; let hit = null;
    for (const [path, s] of files) {
      if (typeof s !== 'string' || !/\.(?:html?|m?js|jsx|tsx?|json|vue|svelte)$/i.test(path)) continue;
      for (const k of new Set([key, enc(key)])) { const i = s.indexOf(k); if (i < 0) continue; if (hit || s.indexOf(k, i + 1) >= 0) return null; hit = { path, s, i, k }; }
    }
    if (!hit) return null; const js = !/\.html?$/i.test(hit.path) || /<script\b[^>]*>(?:(?!<\/script)[\s\S])*$/i.test(hit.s.slice(0, hit.i)), v = after.trim();
    if (js && /['"`\\<>$]/.test(v)) return null;
    return { path: hit.path, content: hit.s.slice(0, hit.i) + (js ? v : enc(v)) + hit.s.slice(hit.i + hit.k.length) };
  }
  const DECL = /([\w-]+)(\s*:\s*)([^;{}]+)/g, VARS = /--[\w-]+/g;
  // ---------- สี ----------
  const NAMED = { white: '#ffffff', black: '#000000', red: '#ff0000', blue: '#0000ff', green: '#008000', orange: '#ffa500', gray: '#808080', grey: '#808080', yellow: '#ffff00', purple: '#800080', pink: '#ffc0cb', teal: '#008080', navy: '#000080', tomato: '#ff6347', gold: '#ffd700', crimson: '#dc143c', coral: '#ff7f50', beige: '#f5f5dc', ivory: '#fffff0', whitesmoke: '#f5f5f5', lightgray: '#d3d3d3', darkgray: '#a9a9a9' };
  const COLOR = new RegExp(`#[\\da-f]{3,8}\\b|\\b(?:rgb|hsl)a?\\([^()]*\\)|\\boklch\\([^()]*\\)|(^|[^\\w-])(${Object.keys(NAMED).join('|')})(?![\\w-])`, 'gi');
  /** ทุกสีในค่า CSS หนึ่งค่า: fn(สีที่อ่านแล้ว) คืนสีใหม่ หรือ null = คงเดิม */
  const colors = (v, fn) => v.replace(COLOR, (m, pre, name) => { const p = parse(name || m), n = p && fn(p); return n ? (name ? pre : '') + n : m; }), firstColor = v => { let c = null; colors(v, p => { c ||= p; return null; }); return c; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = (x, full = 1) => /%$/.test(x) ? parseFloat(x) / 100 * full : parseFloat(x);
  function parse(s) {
    s = String(s).trim().toLowerCase(); if (NAMED[s]) s = NAMED[s]; let m;
    if ((m = /^#([\da-f]{3,8})$/.exec(s))) { let h = m[1]; if (h.length < 5) h = [...h].map(c => c + c).join(''); if (h.length !== 6 && h.length !== 8) return null; return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 }; }
    if (!(m = /^(rgb|hsl|oklch)a?\(([^()]*)\)$/.exec(s))) return null;
    const p = m[2].split(/[\s,/]+/).filter(Boolean); if (p.length < 3 || p.some(x => !/^-?[\d.]+(?:%|deg|turn)?$/.test(x))) return null; const a = p[3] == null ? 1 : num(p[3]);
    if (m[1] === 'rgb') return { r: num(p[0], 255), g: num(p[1], 255), b: num(p[2], 255), a };
    if (m[1] === 'oklch') return { ...rgb({ L: num(p[0]), C: num(p[1], .4), H: parseFloat(p[2]) }), a };
    const h = (parseFloat(p[0]) * (/turn$/.test(p[0]) ? 360 : 1) % 360 + 360) % 360, S = num(p[1]) / (/%$/.test(p[1]) ? 1 : 100), l = num(p[2]) / (/%$/.test(p[2]) ? 1 : 100), k = n => (n + h / 30) % 12, f = n => l - S * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255, a };
  }
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, unlin = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055);
  function lch({ r, g, b }) {
    const R = lin(r), G = lin(g), B = lin(b), l = Math.cbrt(.4122214708 * R + .5363325363 * G + .0514459929 * B), m = Math.cbrt(.2119034982 * R + .6806995451 * G + .1073969566 * B), s = Math.cbrt(.0883024619 * R + .2817188376 * G + .6299787005 * B);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B2 = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return { L, C: Math.hypot(A, B2), H: (Math.atan2(B2, A) * 180 / Math.PI + 360) % 360 };
  }
  function raw({ L, C, H }) {
    const A = C * Math.cos(H * Math.PI / 180), B = C * Math.sin(H * Math.PI / 180), l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  }
  function rgb(c) { // สีที่จอแสดงไม่ได้: ลดความสดลงจนอยู่ในขอบเขต สีไม่เพี้ยน
    let C = Math.max(0, c.C), v = raw({ ...c, C }); for (let i = 0; i < 24 && v.some(x => x < -.0005 || x > 1.0005); i++) { C *= .92; v = raw({ ...c, C }); }
    const [r, g, b] = v.map(x => clamp(unlin(clamp(x, 0, 1)), 0, 255)); return { r, g, b, a: 1 };
  }
  const hex2 = v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0'), hex = c => '#' + hex2(c.r) + hex2(c.g) + hex2(c.b), show = (c, a = 1) => a >= .999 ? hex(c) : `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${+a.toFixed(3)})`;
  const lum = c => .2126 * lin(c.r) + .7152 * lin(c.g) + .0722 * lin(c.b), contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const near = (a, b) => Math.abs((a - b + 540) % 360 - 180);
  /** สีหลักใหม่ที่ตัวหนังสือบนปุ่มยังอ่านออก (4.5:1) : เลื่อนความสว่างให้ ไม่เปลี่ยนสีตัวหนังสือ */
  function readable(pick, on) {
    const o = parse(on || '#fff') || parse('#fff'), c = lch(parse(pick)); let best = { ...c }; const dir = lum(o) > .4 ? -1 : 1;
    for (let i = 0; i < 60 && contrast(rgb(best), o) < 4.5; i++) best = { ...best, L: clamp(best.L + dir * .012, .12, .97) };
    return hex(rgb(best));
  }
  /** เปลี่ยนสีตระกูลเดียวกับสีหลักทั้งหมด (ปุ่ม ตอนชี้ พื้นอ่อน เงา) ไปเป็นสีใหม่ โดยเก็บความต่างของเฉดเดิมไว้ */
  function recolor(css, from, to) {
    const A = parse(from), F = lch(A), B = parse(to), T = lch(B);
    return css.replace(DECL, (m, prop, mid, v) => prop + mid + colors(v, p => {
      if (hex(p) === hex(A)) return show(B, p.a); const c = lch(p); if (F.C < .02 || c.C < (c.L < .4 ? .045 : .012) || near(c.H, F.H) > 26) return null;
      const k = clamp(c.C / F.C, 0, 1); return show(rgb({ L: clamp(c.L + (T.L - F.L) * k, 0, 1), C: c.C * (T.C / F.C), H: T.H + ((c.H - F.H + 540) % 360 - 180) * .6 }), p.a);
    }));
  }
  // โทนสว่าง ↔ มืด: พื้น ตัวหนังสือ และเส้นเปลี่ยนคนละแบบ จึงต้องรู้ว่าสีนั้นถูกใช้ทำอะไร
  const isBg = p => /^background/.test(p), isInk = p => /^(?:color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color)$/.test(p), isEdge = p => /^(?:border|outline)/.test(p) && !/radius|width|style/.test(p);
  function turn(p, dark, role) { // dark = ปลายทางเป็นโทนมืด
    const c = lch(p); let { L, C } = c;
    if (role === 'bg') { if (dark ? L < .5 || (C > .11 && L < .86) : L > .55 || C > .11) return null; if (dark) { C *= C > .03 ? .9 : 1; L = L >= .9 ? .17 + (L - .9) * .62 : .28 + (L - .5) * .1; } else L = L <= .3 ? .985 - (.3 - L) * .12 : .9; }
    else if (role === 'ink') { if (dark ? L > .64 : L < .5) return null; if (dark) { L = C > .07 ? Math.max(.76, L + .2) : .955 - L * .34; C *= .9; } else L = C > .07 ? Math.min(.48, L - .2) : .2 + (1 - L) * .75; }
    else { if (dark ? L < .5 : L > .5) return null; L = dark ? .34 : .87; C *= .7; }
    return show(rgb({ L, C, H: c.H }), p.a);
  }
  function usage(all) { // ตัวแปรสีแต่ละตัวถูกใช้เป็นพื้น ตัวหนังสือ หรือเส้น
    const u = new Map(), add = (v, r) => { if (!u.has(v)) u.set(v, new Set()); u.get(v).add(r); };
    for (const css of all) for (const [, p, , v] of css.matchAll(DECL)) for (const x of v.match(VARS) || []) add(x, isBg(p) ? 'bg' : isInk(p) ? 'ink' : isEdge(p) ? 'edge' : p.startsWith('--') ? '>' + p : '');
    for (let i = 0; i < 3; i++) for (const s of u.values()) for (const r of [...s]) if (r.startsWith('>')) for (const y of u.get(r.slice(1)) || []) if (!y.startsWith('>')) s.add(y); // ตัวแปรที่อ้างต่อกัน
    return u;
  }
  function flip(css, dark, use) {
    const old = new Map(); for (const [, p, , v] of css.matchAll(DECL)) if (p.startsWith('--') && parse(v)) old.set(p, v.trim());
    const block = body => { // ตัวหนังสือบนพื้นสีสด (ปุ่ม) คงเดิม
      const bg = [...body.matchAll(DECL)].filter(d => isBg(d[1])).map(d => parse((/var\((--[\w-]+)/.exec(d[3]) && old.get(/var\((--[\w-]+)/.exec(d[3])[1])) || '') || firstColor(d[3])).find(Boolean), keep = bg && !turn(bg, dark, 'bg') && (dark ? lch(bg).L < .86 : lch(bg).C > .11);
      return body.replace(DECL, (m, p, c, v) => {
        const role = isBg(p) ? 'bg' : isInk(p) ? 'ink' : isEdge(p) ? 'edge' : '';
        if (p.startsWith('--')) { const s = use.get(p) || new Set(), r = s.has('bg') ? 'bg' : s.has('ink') ? 'ink' : s.has('edge') ? 'edge' : /text|ink|fg|foreground/i.test(p) ? 'ink' : /line|border|rule/i.test(p) ? 'edge' : /bg|back|surface|paper|card|ground|base/i.test(p) ? 'bg' : ''; return !r || /shadow/i.test(p) ? m : p + c + colors(v, q => turn(q, dark, r)); }
        if (!role) return m;
        if (role === 'ink') { const x = /^\s*var\((--[\w-]+)\)\s*$/.exec(v); if (x && old.has(x[1]) && (use.get(x[1]) || new Set()).has('bg')) { const q = parse(old.get(x[1])); return p + c + (keep ? old.get(x[1]) : turn(q, dark, 'ink') || old.get(x[1])); } if (keep) return m; }
        return p + c + colors(v, q => turn(q, dark, role));
      });
    };
    return /\{/.test(css) ? css.replace(/\{([^{}]*)\}/g, (m, b) => '{' + block(b) + '}') : block(css);
  }
  // ---------- ฟอนต์ ความโค้ง ระยะห่าง ----------
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), GEN = /^(?:-apple-system|blinkmacsystemfont|system-ui|sans-serif|serif|monospace|ui-[\w-]+|segoe ui|arial|helvetica(?: neue)?|times(?: new roman)?|georgia)$/i;
  function font(css, old, neu) { // เปลี่ยนชื่อฟอนต์ตัวแรกในทุกที่ที่ประกาศ (รวมตัวแปร) ฟอนต์สำรองเดิมยังอยู่
    if (!old || old.toLowerCase() === neu.toLowerCase()) return css; const name = new RegExp(`(['"]?)\\b${reEsc(old)}\\1(?=\\s*(?:,|;|$|!))`, 'i'), sys = GEN.test(old);
    return css.replace(DECL, (m, p, c, v) => !/^(?:font|font-family|--[\w-]+)$/.test(p) || (p.startsWith('--') && !/,|sans|serif|font|mono/i.test(p + v)) || !name.test(v) ? m : p + c + (sys ? v.replace(name, x => `'${neu}', ${x}`) : v.replace(name, `'${neu}'`)));
  }
  const LEN = /(-?\d*\.?\d+)(px|rem|em|vw|vh|vmin|vmax)\b/g, trim0 = n => String(+n.toFixed(3));
  const scale = (v, k, min = 0) => v.replace(LEN, (m, n, u) => { const px = +n * (/rem|em/.test(u) ? 16 : 1); return /v/.test(u) || Math.abs(px) >= min ? trim0(u === 'px' ? Math.round(+n * k * 2) / 2 : +n * k) + u : m; });
  function round(css, k) { // 0 = เหลี่ยม · ปุ่มทรงแคปซูล (999px) เป็นเหลี่ยมด้วยเมื่อเลือกเหลี่ยม นอกนั้นคงเดิม · วงกลม (50%) ไม่แตะ
    return css.replace(DECL, (m, p, c, v) => !/^border-(?:[\w]+-)*radius$/.test(p) && !(/^--/.test(p) && /radius|round|corner|(?:^|-)r(?:-|\d|$)/i.test(p)) ? m : p + c + v.replace(LEN, (x, n, u) => { const px = +n * (/rem|em/.test(u) ? 16 : 1); return px >= 100 ? k === 0 ? '0' + u : x : trim0(u === 'px' ? Math.round(+n * k) : +n * k) + u; }));
  }
  const space = (css, k) => css.replace(DECL, (m, p, c, v) => (/^(?:padding|margin|(?:row-|column-)?gap)/.test(p) || (/^--/.test(p) && /space|gap|pad|gutter|section/i.test(p))) && !/calc\(/.test(v) ? p + c + scale(v, k, 7) : m);
  // ---------- ใช้กับไฟล์จริง ----------
  /** แก้เฉพาะส่วนที่เป็น CSS ของไฟล์: ไฟล์ .css ทั้งไฟล์ · ใน HTML เฉพาะ <style> และ style="" */
  function onCss(path, s, fn) {
    if (/\.css$/i.test(path)) return fn(s, false); if (!/\.html?$/i.test(path)) return s; let out = '', at = 0;
    for (const t of tags(s)) {
      if (t.n === 'style') { out += s.slice(at, t.b) + fn(s.slice(t.b, t.c), false); at = t.c; continue; }
      if (t.n === 'script' || t.a < at) continue;
      const head = s.slice(t.a, t.b), h2 = head.replace(/(\sstyle\s*=\s*)("([^"]*)"|'([^']*)')/i, (m, a, q, d1, d2) => { const v = d1 ?? d2, w = fn(v, true), c = q[0]; return w === v || w.includes(c) ? m : a + c + w + c; });
      if (h2 !== head) { out += s.slice(at, t.a) + h2; at = t.b; }
    }
    return out + s.slice(at);
  }
  const cssOf = (path, s) => { const out = []; onCss(path, s, x => { out.push(x); return x; }); return out; };
  // ---------- ตัวหนังสือสีจาง: ระบบแก้เอง ไม่ต้องเรียก AI ----------
  /** สีตัวหนังสือที่อ่านออกบนทุกพื้นที่วัดมา (bgs = [[สีพื้น, อัตราที่ต้องได้]]): เลื่อนความสว่างเท่าที่จำเป็น · '' = เลื่อนอย่างเดียวไม่พอ */
  function inkFor(fg, bgs) {
    const f = parse(fg), B = bgs.map(([b, n]) => [parse(b), n || 4.5]); if (!f || !B.length || B.some(x => !x[0])) return ''; const c = lch(f), up = lum(f) > lum(B[0][0]); if (B.some(([b]) => lum(f) > lum(b) !== up)) return '';
    for (let L = c.L; L >= 0 && L <= 1.004; L += up ? .008 : -.008) { const k = hex(rgb({ ...c, L: Math.min(1, L) })); if (B.every(([b, n]) => contrast(parse(k), b) >= n + .08)) return k; } return '';
  }
  const pale = list => { const G = new Map(); for (const x of list) { const f = x.t === 'contrast' && parse(x.fg); if (!f || !parse(x.bg)) continue; const k = hex(f), g = G.get(k) || { bgs: [], v: 1, n: 0 }; g.bgs.push([x.bg, x.need]); g.v = Math.min(g.v, x.v / x.need); g.n += x.times || 1; G.set(k, g); } return G; };
  /** บอกสีที่ใช้แทนได้ในทุกจุดที่จาง: AI ไม่ต้องคำนวณเอง */
  function hint(list) {
    const G = pale(list); return list.map(x => { if (x.grad && x.t === 'contrast') { const f = parse(x.fg), up = lum(f) > lum(parse(x.bg)), use = inkFor(x.fg, [[x.bg, x.need], ...x.grad.filter(k => lum(f) > lum(parse(k)) === up).map(k => [k, x.need])]) || inkFor(x.fg, [[x.bg, x.need]]); return use ? { ...x, use } : { ...x, swap: up ? 'dark' : 'light', grads: x.grad.map(k => contrast(parse(k), f) >= x.need ? k : readable(k, x.fg)) }; } const g = x.t === 'contrast' && parse(x.fg) && G.get(hex(parse(x.fg))); if (!g) return x; const use = inkFor(x.fg, g.bgs) || inkFor(x.fg, [[x.bg, x.need]]); if (use) return { ...x, use }; const ground = readable(x.bg, x.fg); return contrast(parse(ground), parse(x.fg)) >= x.need ? { ...x, ground } : x; });
  }
  /** นอกบล็อกของโทนมืด (ที่วัดมาคือโทนที่เห็นอยู่) */
  function daylight(css, fn) {
    let out = '', at = 0, m; const re = /[^{};]*dark[^{};]*\{/gi; while ((m = re.exec(css))) { let d = 1, j = re.lastIndex; for (; j < css.length && d; j++) d += css[j] === '{' ? 1 : css[j] === '}' ? -1 : 0; out += fn(css.slice(at, m.index)) + css.slice(m.index, j); at = re.lastIndex = j; }
    return out + fn(css.slice(at));
  }
  /** ปรับสีที่ทำให้อ่านยาก · ตัวหนังสือจาง: เปลี่ยนเฉพาะสีตัวหนังสือ (ตัวแปรที่ใช้กับพื้นหรือเส้นด้วย เปลี่ยนเมื่อขาดอีกนิดเดียวจนตาแทบไม่เห็นความต่าง) · ground = ตัวขาวบนปุ่มสีอ่อนไปหน่อย ให้พื้นเข้มขึ้นด้วย
      พื้นไล่สี: ไม่แตะพื้น (เปลี่ยนสีเดียวในแถบแล้วทั้งแถบเพี้ยน) ปล่อยให้ AI ตัดสิน
      keep = ข้อความของผู้ใช้: สีที่เขาระบุมาเองไม่แตะ · คืน { html, done: [[เดิม, ใหม่]] } หรือ null */
  function mend(html, list, { ground = false, keep = '' } = {}) {
    const G = pale(list), css = cssOf('x.html', html), use = usage(css), rest = css.reduce((s, c) => s.replace(c, ''), html), done = [], said = new Set((String(keep).match(/#[\da-f]{3,8}\b/gi) || []).map(x => parse(x)).filter(Boolean).map(hex)); let out = html;
    const swap = (from, to, prop, free) => {
      if (!to || said.has(from)) return; const same = v => { const p = parse(v.replace(/!important/i, '')); return !!p && p.a > .99 && hex(p) === from; }, first = new Set();
      const now = onCss('x.html', out, c => daylight(c, s => s.replace(DECL, (m, p, mid, v) => { if (p.startsWith('--')) { if (first.has(p)) return m; first.add(p); return same(v) && free(p) ? p + mid + v.replace(/^[^!]*?(?=\s*(?:!|$))/, to) : m; } return prop(p) ? p + mid + colors(v, x => x.a > .99 && hex(x) === from ? to : null) : m; })));
      if (now !== out) { out = now; done.push([from, to]); }
    }, roles = k => [...use.get(k) || []].filter(x => !x.startsWith('>')), B = new Map();
    for (const [fg, g] of G) {
      const to = inkFor(fg, g.bgs); if (to) swap(fg, to, p => /^(?:color|-webkit-text-fill-color)$/.test(p), k => g.v >= .84 || (roles(k).length > 0 && roles(k).every(x => x === 'ink') && !rest.includes(k)));
      else for (const x of list) if (x.t === 'contrast' && !x.grad && x.v >= x.need * .7 && parse(x.fg) && hex(parse(x.fg)) === fg) { const k = hex(parse(x.bg)); B.set(k, [...B.get(k) || [], [fg, x.need]]); }
    }
    if (ground) for (const [bg, on] of B) swap(bg, inkFor(bg, on), isBg, () => true);
    return done.length ? { html: out, done } : null;
  }
  const OWN = /\n?\/\* kyber:style \*\/[\s\S]*?\/\* \/kyber:style \*\/\n?/g, LINK = /\n?[ \t]*<link\b[^>]*data-kyber-font[^>]*>/gi;
  const FONTS = [ // หัวข้อ · เนื้อหา: ทุกตัวมีอักษรไทยและละติน
    ['Anuphan', 'Anuphan'], ['Prompt', 'Sarabun'], ['Kanit', 'Sarabun'], ['IBM Plex Sans Thai', 'IBM Plex Sans Thai'], ['Noto Serif Thai', 'Noto Sans Thai'], ['Mitr', 'Mitr'], ['Trirong', 'Sarabun'], ['Chakra Petch', 'Chakra Petch'],
  ];
  const fontUrl = (names, text) => 'https://fonts.googleapis.com/css2?' + [...new Set(names)].map(n => `family=${n.replace(/ /g, '+')}:wght@400;500;600;700`).join('&') + '&display=swap' + (text ? '&text=' + encodeURIComponent(text) : '');
  const ROUND = [0, .5, 1, 1.6, 2.4], SPACE = [.7, .85, 1, 1.2, 1.4];
  /** ต่อ CSS ท้ายไฟล์หลักของหน้า: ไฟล์ .css ตัวสุดท้ายที่หน้าลิงก์ไว้ · ไม่มีก็ <style> ตัวสุดท้าย · ไม่มีเลยสร้างใหม่ใน <head> */
  function addCss(files, page, css) {
    const h = files.get(page) ?? '', refs = [...h.matchAll(/<link\b[^>]*\bhref=["']([^"']+\.css)[^>]*>/gi)].map(m => m[1].replace(/^\.?\//, '').split('?')[0]).filter(x => files.has(x)); if (refs.length) return { path: refs.at(-1), content: files.get(refs.at(-1)).replace(/\n*$/, '\n') + css.replace(/^\n+|\n*$/g, '') + '\n' };
    const T = tags(h), t = T.filter(x => x.n === 'style').at(-1), hd = T.find(x => x.n === 'head'), body = `\n${css.trim()}\n`; return { path: page, content: t ? h.slice(0, t.c).replace(/\n*$/, '') + body + h.slice(t.c) : hd ? h.slice(0, hd.c) + `<style>${body}</style>\n` + h.slice(hd.c) : `<style>${body}</style>\n` + h };
  }
  /** อิโมจิในโค้ดของหน้า (ข้อความ แอตทริบิวต์ CSS content ข้อความในสคริปต์) ยกเว้นคอมเมนต์ · หน้าเว็บของลูกค้าใช้ไอคอนเท่านั้น · คืน { v: ตัวที่เจอ, times, k: บรรทัดแรก } หรือ null */
  const EMO = /(?:\p{Extended_Pictographic}\uFE0F|\p{Emoji_Presentation})(?:\p{Emoji_Modifier}|\uFE0F|\u200D\p{Extended_Pictographic})*/gu;
  function emoji(text) {
    const s = String(text || '').replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/&#(?:x([\da-f]{4,6})|(\d{4,7}));/gi, (m, h, d) => { const n = h ? parseInt(h, 16) : +d; return n > 0x2000 && n < 0x110000 ? String.fromCodePoint(n) : m; }), all = [...s.matchAll(EMO)]; if (!all.length) return null;
    return { v: [...new Set(all.map(m => m[0]))].slice(0, 8).join(' '), times: all.length, line: s.slice(0, all[0].index).split('\n').length };
  }
  /** ผู้ใช้ขออิโมจิเอง (คู่กับ wantsEmoji ใน src/edits.js) */
  const EMO_ASK = /อิโมจิ|อีโมจิ|อิโมติคอน|สติกเกอร์|emoji|emoticon|sticker/i, EMO_NOT = /(?:(?:ไม่|ห้าม|งด|เลี่ยง|เลิก|อย่า(?!ลืม))(?:\s|ต้อง|ให้|ควร|เอา|ใช้|ใส่|มี|อยาก|ได้|การ|แบบ|พวก|ตัว|เป็น|สัก)*|(?:\bno|\bnot|n't|\bnever|\bwithout|\bavoid|\bremove|\breplace|\binstead of)\b[^.\n]{0,24})(?:อิโมจิ|อีโมจิ|อิโมติคอน|สติกเกอร์|emoji|emoticon|sticker)|(?:อิโมจิ|อีโมจิ|อิโมติคอน|สติกเกอร์|emojis?|emoticons?|stickers?)[^.\n]{0,16}(?:ออก|ทิ้ง|เป็น\s*(?:ไอคอน|icon))/i;
  const wantsEmoji = texts => !texts.some(t => EMO_NOT.test(String(t || ''))) && texts.some(t => EMO_ASK.test(String(t || '')) || emoji(t));
  /** ขนาดที่แตะได้และตัวหนังสือไทยที่อ่านได้: ต่อ CSS สั้น ๆ ท้ายหน้าจากที่ measure วัดมา (look.floor) · only = เฉพาะบางเรื่อง · คืน { html, n } หรือ null */
  function floor(html, list, only) {
    const all = new Map(), phone = new Map(); let n = 0, named = 0; for (const x of list || []) { if (only && !only.includes(x.k)) continue;
      if (x.k === 'label' || x.k === 'name') { // ป้ายสำหรับโปรแกรมอ่านจอ แก้ที่แท็กในโค้ด และเฉพาะเมื่อเจอที่เดียวจริง ๆ
        const lit = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = x.k === 'label' ? new RegExp(`\\s+aria-label\\s*=\\s*(["'])${lit(x.sel)}\\1`, 'g') : new RegExp(`(<${x.tag}\\b[^>]*\\bid\\s*=\\s*(["'])${lit(x.id)}\\2)([^>]*>)`, 'gi'), hit = [...html.matchAll(re)]; if (hit.length !== (x.same || 1) || (x.k === 'name' && /aria-label/i.test(hit[0][0]))) continue;
        html = x.k === 'label' ? html.replace(re, '') : html.replace(re, (m, a, q, b) => `${a} aria-label=${q}${x.say}${q}${b}`); named++; continue;
      } const css = Object.entries(x.css).map(([k, v]) => `${k}: ${v}`).join('; '), M = /^(?:tap|zoom|read)$/.test(x.k) ? phone : all; M.set(css, [...M.get(css) || [], x.sel]); n += x.n || 1; } if (!n) return named ? { html, n: named } : null;
    const rows = (M, pad) => [...M].map(([css, s]) => `${pad}${[...new Set(s)].join(', ')} { ${css}; }`).join('\n'), css = [all.size && rows(all, ''), phone.size && `@media (max-width: 720px) {\n${rows(phone, '  ')}\n}`].filter(Boolean).join('\n'), at = html.lastIndexOf('/* /kyber:floor */');
    const out = at >= 0 ? html.slice(0, at) + css + '\n' + html.slice(at) : addCss(new Map([['x.html', html]]), 'x.html', `/* kyber:floor */\n${css}\n/* /kyber:floor */`).content; return { html: out, n: n + named };
  }
  /** ตัวหนังสือจางที่เปลี่ยนสีในโค้ดเดิมไม่ได้ (สีนั้นใช้ที่อื่นด้วย): ตั้งสีให้เฉพาะจุด ท้ายหน้าในบล็อกเดียวกับ floor · หน้าที่มีโทนมืดไม่ทำ เพราะวัดมาจากโทนเดียว · keep = ข้อความของผู้ใช้ สีที่เขาระบุเองไม่แตะ */
  function ink(html, list, keep = '') {
    if (/prefers-color-scheme:\s*dark|\[data-[\w-]*(?:theme|mode)[^\]]*dark|\.dark\b/i.test(html)) return null; const said = new Set((String(keep).match(/#[\da-f]{3,8}\b/gi) || []).map(x => parse(x)).filter(Boolean).map(hex));
    const L = list.filter(x => x.t === 'contrast' && x.use && x.at?.length && parse(x.fg) && !said.has(hex(parse(x.fg)))); return L.length ? floor(html, L.flatMap(x => x.at.map(sel => ({ k: 'ink', sel, css: { color: x.use }, n: 1 })))) : null;
  }
  /** files = Map path → เนื้อหาก่อนเริ่มปรับ · look = สิ่งที่หน้าตัวอย่างวัดได้ · st = ค่าที่ผู้ใช้เลือก · คืนเฉพาะไฟล์ที่เปลี่ยน */
  function restyle(files, look, st, page) {
    const list = [...files].filter(([p, s]) => typeof s === 'string' && /\.(?:css|html?)$/i.test(p)), all = list.flatMap(([p, s]) => cssOf(p, s)), use = usage(all), out = new Map();
    const pair = st.font != null ? FONTS[st.font] : null, k = ROUND[st.round ?? 2], g = SPACE[st.space ?? 2], extra = [], bodyF = look.fonts?.body || '', headF = look.fonts?.head || bodyF, apart = headF.toLowerCase() !== bodyF.toLowerCase();
    const declares = re => all.some(c => re.test(c));
    if (pair) { if (!declares(/font(?:-family)?\s*:/i) || !bodyF) extra.push(`body, button, input, textarea, select { font-family: '${pair[1]}', sans-serif; }`); if (!apart && pair[0] !== pair[1]) extra.push(`h1, h2, h3 { font-family: '${pair[0]}', '${pair[1]}', sans-serif; }`); }
    if (k !== 1 && !declares(/border-(?:[\w]+-)*radius\s*:\s*[^;}]*[1-9]/i) && k > 1 && look.boxes?.length) extra.push(`${look.boxes.join(', ')} { border-radius: ${k > 2 ? 20 : 12}px; }`);
    if (st.tone && !look.bodyBg) extra.push(st.tone === 'dark' ? 'body { background: #161714; color: #eeece5; }' : 'body { background: #fdfdfb; color: #24251f; }');
    if (st.tone && !declares(/color-scheme\s*:/i)) extra.push(`:root { color-scheme: ${st.tone}; }`);
    const work = css => { let s = css; if (st.tone) s = flip(s, st.tone === 'dark', use).replace(/color-scheme\s*:\s*[\w ]+/gi, `color-scheme: ${st.tone}`); if (st.accent && look.accent) s = recolor(s, look.accent, st.accent); if (pair) { s = font(s, bodyF, pair[1]); if (apart) s = font(s, headF, pair[0]); } if (k !== 1) s = round(s, k); if (g !== 1) s = space(s, g); return s; };
    for (const [p, s] of list) { const n = onCss(p, s.replace(OWN, ''), work); if (n !== s) out.set(p, n); }
    const at = p => out.get(p) ?? files.get(p) ?? '';
    if (extra.length) { // กฎที่หน้าเดิมไม่มี: ต่อท้ายไว้ในกรอบของเรา ปรับรอบหน้าจะถูกแทนทั้งก้อน
      const now = new Map(files); for (const [p, x] of out) now.set(p, x); for (const [p, x] of now) if (typeof x === 'string' && OWN.test(x)) now.set(p, x.replace(OWN, '\n')); OWN.lastIndex = 0; const r = addCss(now, page, `/* kyber:style */\n${extra.join('\n')}\n/* /kyber:style */`); out.set(r.path, r.content);
    }
    if (pair && files.has(page)) { const h = at(page).replace(LINK, ''), link = `<link rel="stylesheet" href="${fontUrl(pair).replace(/&/g, '&amp;')}" data-kyber-font>`; out.set(page, /<\/head>/i.test(h) ? h.replace(/<\/head>/i, m => link + '\n' + m) : link + '\n' + h); }
    for (const [p, s] of out) if (s === files.get(p)) out.delete(p);
    return out;
  }
  // ---------- คำตอบของ AI ที่เป็นหลายแบบให้เลือก ----------
  const VER = /```[^\n`]*\bversion=(\d)[^\n]*\n([\s\S]*?)(?:\n?```|$)/g;
  /** ```html version=1 … ``` → [{ n, name, html, css }] · ตัดสคริปต์ออก (แบบให้เลือกเป็นหน้าตาเท่านั้น) */
  const versions = text => [...String(text || '').matchAll(VER)].slice(0, 3).map(m => { let css = '', body = m[2].replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (x, c) => { css += c.trim() + '\n'; return ''; }).replace(/<script\b[\s\S]*?(?:<\/script>|$)/gi, ''); const name = (/<!--\s*(.*?)\s*-->/.exec(body) || [])[1] || ''; body = body.replace(/<!--[\s\S]*?-->/g, '').trim(); return { n: +m[1], name: name.slice(0, 60), html: body, css: css.trim() }; }).filter(v => /^<[a-z]/i.test(v.html));

  // ---------- ในหน้าตัวอย่าง (ฟังก์ชันนี้ถูกแปลงเป็นข้อความแล้วฝังใน iframe ห้ามอ้างอะไรนอกตัวมัน) ----------
  function kdIn() {
    const up = d => parent.postMessage({ kd: d }, '*'), doc = document, S = { mode: 'off', marks: [], locks: [], vars: new Map(), n: 0 }, flat = s => String(s ?? '').replace(/\s+/g, ' ').trim();
    doc.currentScript?.remove();
    const mine = e => !!e && (e.tagName === 'KD-UI' || e.hasAttribute?.('data-kd-ed')), vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const own = e => { let s = ''; for (const n of e.childNodes) if (n.nodeType === 3) s += n.data; return flat(s); };
    const all = () => doc.body ? [...doc.body.querySelectorAll('*')].filter(e => !mine(e) && !/^(?:SCRIPT|STYLE|TEMPLATE|NOSCRIPT|BR|WBR)$/.test(e.tagName)) : [];
    const cls = e => typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(Boolean) : [], q = s => { try { return CSS.escape(s); } catch { return s; } };
    const sel = e => { const out = []; for (let x = e; x && x.nodeType === 1 && x !== doc.documentElement; x = x.parentElement) { const t = x.tagName.toLowerCase(); if (x.id) { out.unshift('#' + q(x.id)); break; } if (x === doc.body) { out.unshift('body'); break; } let s = t + cls(x).slice(0, 2).map(c => '.' + q(c)).join(''); const same = x.parentElement ? [...x.parentElement.children].filter(y => y.matches(s)) : []; if (same.length > 1) s += `:nth-child(${[...x.parentElement.children].indexOf(x) + 1})`; out.unshift(s); try { if (out.length > 1 && doc.querySelectorAll(out.join(' > ')).length === 1) break; } catch { /* ชื่อคลาสแปลก */ } } return out.join(' > '); };
    const src = e => { for (let x = e; x && x.getAttribute; x = x.parentElement) { const k = x.getAttribute('data-kd'); if (k != null) return { k: +k, exact: x === e }; } return { k: null, exact: false }; };
    const rgbOf = s => { const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+%?))?\)/.exec(s); return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : /%/.test(m[4]) ? parseFloat(m[4]) / 100 : +m[4] } : null; };
    const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), over = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
    const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, lum = c => .2126 * lin(c.r) + .7152 * lin(c.g) + .0722 * lin(c.b), con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const chroma = c => (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)) / 255, nap = ms => new Promise(r => setTimeout(r, ms)), lineage = e => { const l = []; for (let k = e; k && k.nodeType === 1; k = k.parentElement) l.push(k); return l; };
    const what = e => ({ tag: e.tagName.toLowerCase(), role: e.getAttribute('role') || '', type: e.getAttribute('type') || '', cls: cls(e)[0] || '', text: flat(e.innerText || e.getAttribute('aria-label') || e.getAttribute('alt') || e.getAttribute('placeholder') || e.value || '').slice(0, 60) });

    // ชั้นวาดของเรา อยู่นอก body (ไม่ติดไปในภาพ ไม่โดน CSS ของหน้า)
    let host, root, pad, svg, line, boxes, hot, pts = null, raf = 0, fingers = new Map();
    const mount = () => {
      if (host?.isConnected) return; host = doc.createElement('kd-ui'); root = host.attachShadow({ mode: 'closed' });
      root.innerHTML = `<style>:host{all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;display:block!important;pointer-events:none!important}
        .pad{position:absolute;inset:0;pointer-events:auto;touch-action:none;cursor:crosshair}.pad[hidden]{display:none}svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
        .b,.h{position:absolute;left:0;top:0;box-sizing:border-box;border-radius:7px;pointer-events:none}.h{border:1.5px solid #d9481c;background:rgba(217,72,28,.08);box-shadow:0 0 0 1px rgba(255,255,255,.75)}.b{border:2.5px solid #d9481c;border-radius:10px;box-shadow:0 0 0 1.5px #fff,0 10px 26px -10px rgba(0,0,0,.45)}.b.new::after{content:'';position:absolute;inset:-3px;border-radius:12px;border:3px solid #d9409a;animation:pop .5s cubic-bezier(.2,.8,.3,1) both}@keyframes pop{from{opacity:.9;transform:scale(1.07)}to{opacity:0;transform:none}}@media (prefers-reduced-motion:reduce){.b.new::after{display:none}}.b.lock{border-color:#363731;border-style:dashed}
        .b i{position:absolute;left:-10px;top:-13px;min-width:26px;height:26px;box-sizing:border-box;padding:0 6px;border-radius:13px;background:#d9481c;color:#fff;font:600 14px/26px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff}.b.lock i{background:#363731}.b i.in{left:3px;top:3px}
        .tap{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(217,72,28,.28);box-shadow:inset 0 0 0 2px #d9481c;opacity:0;transition:opacity .12s}.tap.on{opacity:1}</style><svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="360" y2="260" spreadMethod="reflect"><stop offset="0" stop-color="#e2521f"/><stop offset=".4" stop-color="#d9409a"/><stop offset=".72" stop-color="#5b5ff0"/><stop offset="1" stop-color="#14b8d9"/></linearGradient></defs><path fill="rgba(91,95,240,.1)" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path fill="none" stroke="url(#g)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><div class="h" hidden></div><div class="bs"></div><div class="tap"></div><div class="pad" hidden></div>`;
      pad = root.querySelector('.pad'); svg = root.querySelector('svg'); line = [...svg.querySelectorAll('path')]; hot = root.querySelector('.h'); boxes = root.querySelector('.bs'); doc.documentElement.append(host);
      pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel']) pad.addEventListener(k, end); pad.addEventListener('pointerleave', () => { hot.hidden = true; });
    };
    const put = (el, r) => { el.style.cssText = `transform:translate(${r.x}px,${r.y}px);width:${r.w}px;height:${r.h}px`; };
    const rectOf = m => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const e of m.els) { if (!e.isConnected) continue; const r = e.getBoundingClientRect(); a = Math.min(a, r.left); b = Math.min(b, r.top); c = Math.max(c, r.right); d = Math.max(d, r.bottom); } return c < a ? null : { x: a - 4, y: b - 4, w: c - a + 8, h: d - b + 8 }; };
    const paint = () => { raf = 0; if (!host) return; const list = [...S.locks.map(m => [m, 'b lock', '']), ...(S.mode === 'mark' ? S.marks.map(m => [m, 'b', m.no]) : [])].slice(S.mode === 'mark' ? 0 : 1e3); while (boxes.children.length < list.length) boxes.append(Object.assign(doc.createElement('div'), { innerHTML: '<i></i>' })); while (boxes.children.length > list.length) boxes.lastChild.remove();
      list.forEach(([m, c, t], i) => { const el = boxes.children[i], r = rectOf(m); el.hidden = !r; if (!r) return; el.className = c + (performance.now() - m.at < 600 ? ' new' : ''); put(el, r); const n = el.firstChild; n.textContent = t || '\u2022'; n.className = r.x < 10 || r.y < 13 ? 'in' : ''; }); if (list.length) raf = requestAnimationFrame(paint); };
    const draw = () => { mount(); if (!raf) raf = requestAnimationFrame(paint); };

    const inline = e => /^(?:SPAN|B|STRONG|I|EM|SMALL|CODE|MARK|U|SUP|SUB|TSPAN|FONT|ABBR)$/.test(e.tagName) && getComputedStyle(e).display.startsWith('inline');
    const unit = e => { if (!e || mine(e) || e === doc.documentElement) return doc.body; const g = e.closest('svg'); if (g) e = g; const btn = e.closest('button,a,label,summary,[role=button]'); if (btn && btn.getBoundingClientRect().height < 140) return btn; while (e.parentElement && e !== doc.body && inline(e)) e = e.parentElement; return e; };
    const under = (x, y) => doc.elementsFromPoint(x, y).find(e => !mine(e) && e !== doc.documentElement) || doc.body;
    /** ฉาก 3 มิติ (scene3d.js): แตะแล้วได้ชิ้นส่วนในฉาก ไม่ใช่ทั้งผืน canvas · ชิ้นส่วนใช้แทนกล่องบนหน้าได้ (กรอบ + ยังอยู่ไหม) */
    const T3 = e => (e?.tagName === 'CANVAS' && window.__ky3?.tap) || null, spot = (x, y) => { const e = under(x, y); try { return T3(e)?.hit(e, x, y) || unit(e); } catch { return unit(e); } };
    /** วงแล้วได้อะไร: ชิ้นที่อยู่ในวงเกือบทั้งชิ้น เอาตัวนอกสุด · วงอยู่กลางชิ้นใหญ่ = ชิ้นนั้น */
    const inside = b => {
      const A = b.w * b.h, hit = all().filter(e => { if (!vis(e)) return false; const r = e.getBoundingClientRect(), w = Math.min(r.right, b.x + b.w) - Math.max(r.left, b.x), h = Math.min(r.bottom, b.y + b.h) - Math.max(r.top, b.y); return w > 0 && h > 0 && w * h >= .72 * r.width * r.height; });
      const set = new Set(hit), top = [...new Set(hit.filter(e => !set.has(e.parentElement)).map(unit))].filter((e, i, l) => !l.some(x => x !== e && x.contains(e)));
      if (!top.length) { const e = under(b.x + b.w / 2, b.y + b.h / 2); let l = []; try { l = T3(e)?.ring(e, b) || []; } catch { /* ใช้ทั้งผืน */ } return l.length ? l : [unit(e)]; } if (top.length === 1) return top;
      let p = top[0].parentElement; while (p && !top.every(e => p.contains(e))) p = p.parentElement; if (p && p !== doc.body) { const r = p.getBoundingClientRect(); if (r.width * r.height <= A * 1.9) return [p]; }
      return top.slice(0, 8);
    };
    const RULEP = ['color', 'background-color', 'font-size', 'font-weight', 'font-family', 'padding', 'margin', 'border-radius', 'display', 'text-align'];
    const rules = e => { const out = []; const walk = (list, f, m) => { for (const r of list) { if (r.selectorText) { try { if (e.matches(r.selectorText)) out.push({ f, s: r.selectorText.slice(0, 90), m }); } catch { /* ตัวเลือกที่เบราว์เซอร์นี้ไม่รู้จัก */ } } else if (r.cssRules && (!r.media || matchMedia(r.media.mediaText).matches)) walk(r.cssRules, f, r.media?.mediaText || m); } }; for (const s of doc.styleSheets) { const f = s.ownerNode?.getAttribute?.('data-kdf'); if (!f) continue; try { walk(s.cssRules, f, ''); } catch { /* อ่านไม่ได้ */ } } return out.slice(-10); };
    /** บรรทัดของโค้ดที่สร้างชิ้นส่วน ในรูปที่หน้าหลักแปลงเป็นไฟล์และบรรทัดได้ (srcAt ใน code.js) */
    const pack3 = p => { const a = p.about(), k = /^kp:\/([^?]+)(?:\?(\d+))?$/.exec(a.line?.f || ''); return { tag: 'part', role: '', type: '', cls: '', text: a.name || '', k: null, exact: false, sel: ['canvas', ...a.path, a.name || a.kind].join(' > '), html: '', p3: { ...a, line: k ? { f: k[1], b: +k[2] || 0, n: a.line.n, rel: window.kRel, fn: a.line.fn, same: a.line.same } : null } }; };
    const pack = m => { if (m.els[0].ky3) { const r = rectOf(m) || { x: 0, y: 0, w: 0, h: 0 }; return { id: m.id, no: m.no, els: m.els.map(pack3), box: { x: r.x + scrollX, y: r.y + scrollY, w: r.w, h: r.h }, vw: innerWidth, vh: innerHeight, chain: [], css: {}, rules: [], up: true }; }
      const e = m.els[0], r = rectOf(m) || { x: 0, y: 0, w: 0, h: 0 }, cs = getComputedStyle(e), chain = []; for (let x = e.parentElement; x && x !== doc.documentElement && chain.length < 4; x = x.parentElement) chain.push(what(x)); return { id: m.id, no: m.no, els: m.els.map(x => ({ ...what(x), ...src(x), sel: sel(x), html: x.outerHTML.replace(/ data-kd="\d+"/g, '').slice(0, 700) })), box: { x: r.x + scrollX, y: r.y + scrollY, w: r.w, h: r.h }, vw: innerWidth, vh: innerHeight, chain, css: Object.fromEntries(RULEP.map(p => [p, cs.getPropertyValue(p).slice(0, 80)])), rules: rules(e), up: !!e.parentElement && e !== doc.body }; };
    const add = els => { const same = S.marks.find(m => m.els.length === els.length && m.els.every((e, i) => e === els[i])); if (same) return up({ op: 'again', id: same.id }); if (S.marks.length >= 8) return up({ op: 'full' }); const m = { id: ++S.n, no: S.marks.length + 1, els, at: performance.now() }; S.marks.push(m); draw(); up({ op: 'pick', mark: pack(m) }); };
    const path = () => { const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' '); line.forEach(l => l.setAttribute('d', d)); };
    function down(e) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 1) { pts = null; line.forEach(l => l.removeAttribute('d')); return; } if (e.button) return; try { pad.setPointerCapture(e.pointerId); } catch { /* นิ้วยกไปแล้ว */ } hot.hidden = true; pts = [[e.clientX, e.clientY]]; e.preventDefault(); }
    function move(e) {
      const was = fingers.get(e.pointerId);
      if (fingers.size > 1 && was) { fingers.set(e.pointerId, [e.clientX, e.clientY]); scrollBy({ left: (was[0] - e.clientX) / fingers.size, top: (was[1] - e.clientY) / fingers.size, behavior: 'instant' }); return; } // สองนิ้ว = เลื่อนหน้า
      if (pts) { const l = pts.at(-1); if (Math.hypot(e.clientX - l[0], e.clientY - l[1]) > 3) { pts.push([Math.round(e.clientX), Math.round(e.clientY)]); path(); } return; }
      if (e.pointerType === 'mouse' && performance.now() > (S.calm || 0)) { const t = performance.now(), r = spot(e.clientX, e.clientY).getBoundingClientRect(); S.calm = performance.now() + (performance.now() - t) * 6; /* ฉากใหญ่: หาชิ้นใต้เมาส์ถี่เท่าที่หน้าไม่กระตุก */ hot.hidden = false; put(hot, { x: r.left - 2, y: r.top - 2, w: r.width + 4, h: r.height + 4 }); }
    }
    function end(e) {
      fingers.delete(e.pointerId); if (!pts) return; const p = pts; pts = null; line.forEach(l => l.removeAttribute('d')); if (e.type === 'pointercancel') return;
      const xs = p.map(a => a[0]), ys = p.map(a => a[1]), b = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      add(b.w < 12 && b.h < 12 ? [spot(p[0][0], p[0][1])] : inside(b));
    }
    addEventListener('keydown', e => { if (S.mode !== 'off' && e.key === 'Escape' && !doc.querySelector('[data-kd-ed]')) up({ op: 'esc' }); }, true);

    // แก้ข้อความบนหน้า: แตะแล้วพิมพ์ เฉพาะช่วงข้อความที่แตะ
    let ed = null;
    const leaf = (x, y, e) => { let n = doc.caretPositionFromPoint?.(x, y)?.offsetNode ?? doc.caretRangeFromPoint?.(x, y)?.startContainer; const ok = t => t?.nodeType === 3 && t.data.trim() && !mine(t.parentElement); if (ok(n) && (e.contains(n) || n.parentElement.contains(e))) return n; const w = doc.createTreeWalker(e, NodeFilter.SHOW_TEXT), list = []; while ((n = w.nextNode())) if (ok(n)) list.push(n); return list.find(t => { const g = doc.createRange(); g.selectNodeContents(t); return [...g.getClientRects()].some(r => x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4); }) || (list.length === 1 ? list[0] : null); };
    const finish = keep => {
      if (!ed) return; const { span, before, info } = ed, after = span.textContent.replace(/\s*\n\s*/g, ' '); ed = null; const t = doc.createTextNode(keep && after.trim() ? before.replace(before.trim(), () => after.trim()) : before); span.replaceWith(t);
      if (keep && after.trim() && flat(after) !== flat(before)) { S.lastText = { t, before }; up({ op: 'text', ...info, before: before.trim(), after: after.trim() }); }
    };
    addEventListener('click', e => {
      if (S.mode !== 'text' || ed?.span.contains(e.target)) return; e.preventDefault(); e.stopImmediatePropagation(); finish(true); const el = under(e.clientX, e.clientY), t = leaf(e.clientX, e.clientY, el); if (!t) return up({ op: 'notext' });
      const p = t.parentElement, sibs = [...p.childNodes].filter(n => n.nodeType === 3 && n.data.trim()), span = doc.createElement('span'), info = { k: p.getAttribute('data-kd') == null ? null : +p.getAttribute('data-kd'), n: sibs.indexOf(t), sel: sel(p) };
      span.setAttribute('data-kd-ed', ''); span.contentEditable = 'plaintext-only'; if (span.contentEditable !== 'plaintext-only') span.contentEditable = 'true'; span.spellcheck = false; span.style.cssText = 'outline:2px solid #d9481c;outline-offset:3px;border-radius:3px;cursor:text;user-select:text;-webkit-user-select:text;min-width:1ch'; t.replaceWith(span); span.textContent = t.data.trim(); ed = { span, before: t.data, info }; span.focus({ preventScroll: true }); const r = doc.createRange(); r.selectNodeContents(span); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      span.addEventListener('keydown', k => { k.stopPropagation(); if (k.key === 'Enter') { k.preventDefault(); finish(true); } else if (k.key === 'Escape') finish(false); }); span.addEventListener('blur', () => finish(true));
    }, true);
    for (const k of ['pointerdown', 'mousedown', 'touchstart', 'submit', 'pointerup', 'mouseup']) addEventListener(k, e => { if (S.mode === 'text' && !ed?.span.contains(e.target)) { if (k === 'submit') e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: k === 'touchstart' });

    // สิ่งที่ตัวปรับสไตล์ต้องรู้: สีหลัก ฟอนต์ พื้น ความโค้ง
    const look = () => {
      const w = new Map(), pt = (c, n, on) => { if (!c || c.a < .5 || chroma(c) < .16) return; const h = hex(c), o = w.get(h) || { n: 0, on: {} }; o.n += n; if (on) o.on[on] = (o.on[on] || 0) + n; w.set(h, o); }, R = [], box = new Map(), body = getComputedStyle(doc.body), F = new Map(), H = new Map();
      for (const e of all().slice(0, 2500)) {
        const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (!r.width || !r.height) continue; const bg = rgbOf(s.backgroundColor), t = own(e), btn = /^(?:BUTTON|A)$/.test(e.tagName) || e.getAttribute('role') === 'button' || /btn|button|cta/i.test(cls(e).join(' '));
        if (bg?.a > .5) pt(bg, btn ? 6000 : Math.min(r.width * r.height, 60000) / 40, btn ? hex(rgbOf(s.color) || { r: 255, g: 255, b: 255 }) : ''); if (/gradient/.test(s.backgroundImage)) for (const x of s.backgroundImage.match(/rgba?\([^)]*\)/g) || []) pt(rgbOf(x), btn ? 3000 : 300, btn ? hex(rgbOf(s.color)) : ''); if (t) { pt(rgbOf(s.color), Math.min(t.length, 40) * 12); const f = s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), M = /^H[1-3]$/.test(e.tagName) || parseFloat(s.fontSize) >= 26 ? H : F; M.set(f, (M.get(f) || 0) + t.length); }
        if ((bg?.a > .5 || parseFloat(s.borderTopWidth) > 0) && r.height > 24 && r.width < innerWidth * .94) { R.push(parseFloat(s.borderTopLeftRadius) || 0); const k = cls(e)[0] ? '.' + q(cls(e)[0]) : e.tagName === 'BUTTON' || e.tagName === 'INPUT' ? e.tagName.toLowerCase() : ''; if (k) box.set(k, (box.get(k) || 0) + 1); }
      }
      const top = m => [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || '', A = [...w].sort((a, b) => b[1].n - a[1].n), a = A[0]; R.sort((x, y) => x - y);
      const ground = [rgbOf(body.backgroundColor), rgbOf(getComputedStyle(doc.documentElement).backgroundColor)].find(c => c?.a > .5), big = all().slice(0, 60).map(e => [e, e.getBoundingClientRect(), rgbOf(getComputedStyle(e).backgroundColor)]).find(([, r, c]) => c?.a > .5 && r.width > innerWidth * .9 && r.height > innerHeight * .7);
      return { accent: a?.[0] || '', on: a ? Object.entries(a[1].on).sort((x, y) => y[1] - x[1])[0]?.[0] || '#ffffff' : '#ffffff', palette: A.slice(0, 5).map(x => x[0]), fonts: { body: top(F) || body.fontFamily.split(',')[0].replace(/["']/g, '').trim(), head: top(H) }, radius: R[R.length >> 1] || 0, boxes: [...box].sort((x, y) => y[1] - x[1]).slice(0, 12).map(x => x[0]), bodyBg: !!ground || !!body.backgroundImage.match(/gradient|url/), dark: lum(big?.[2] || ground || { r: 255, g: 255, b: 255 }) < .2, css: [...doc.querySelectorAll('[data-kdf]')].length };
    };

    // วัดหน้าจริงที่ขนาดนี้: เลื่อนดูทั้งหน้าแล้วจดสิ่งที่คนใช้จะเจอ
    /* สีของพื้นไล่ระดับ (linear-gradient ชั้นเดียวเต็มกล่อง) ตรงจุด x,y · คิดตำแหน่งไม่ได้ = null */
    const slope = (n, s, x, y) => {
      const m = /^linear-gradient\((.*)\)$/.exec(s.backgroundImage), P = m && m[1].split(/,\s*(?![^(]*\))/), size = s.backgroundSize; if (!P || /gradient/.test(m[1]) || !/^(?:auto(?: auto)?|100%(?: 100%)?|cover)$/.test(size) || s.backgroundAttachment === 'fixed') return null;
      const r = (n === doc.body ? doc.documentElement : n).getBoundingClientRect(), W = r.width, H = r.height; if (!W || !H) return null; let dx = 0, dy = 1;
      if (!/^rgb/.test(P[0])) { const h = P.shift(), a = /^(-?[\d.]+)deg$/.exec(h), t = /^to (.+)$/.exec(h); if (a) { const k = +a[1] * Math.PI / 180; dx = Math.sin(k); dy = -Math.cos(k); } else if (t) { const X = /left/.test(t[1]) ? -1 : /right/.test(t[1]) ? 1 : 0, Y = /top/.test(t[1]) ? -1 : /bottom/.test(t[1]) ? 1 : 0; [dx, dy] = X && Y ? [X * H, Y * W] : [X, Y]; const k = Math.hypot(dx, dy); dx /= k; dy /= k; } else return null; }
      const L = Math.abs(W * dx) + Math.abs(H * dy), S = []; for (const q of P) { const k = /^(rgba?\([^)]*\))((?:\s+-?[\d.]+(?:%|px))*)$/.exec(q.trim()); if (!k) return null; const at = k[2].trim().split(/\s+/).filter(Boolean).map(v => /%$/.test(v) ? parseFloat(v) / 100 : parseFloat(v) / L), c = rgbOf(k[1]); for (const v of at.length ? at : [null]) S.push({ c, p: v }); }
      if (S.length < 2) return null; S[0].p ??= 0; S.at(-1).p ??= 1; for (let i = 1; i < S.length; i++) { if (S[i].p == null) { let j = i; while (S[j].p == null) j++; const a = S[i - 1].p, d = (S[j].p - a) / (j - i + 1); for (let k = i; k < j; k++) S[k].p = a + d * (k - i + 1); } S[i].p = Math.max(S[i].p, S[i - 1].p); }
      const t = .5 + ((x - r.left - W / 2) * dx + (y - r.top - H / 2) * dy) / L; if (t <= S[0].p) return S[0].c; for (let i = 1; i < S.length; i++) if (t <= S[i].p) { const a = S[i - 1], b = S[i], k = b.p > a.p ? (t - a.p) / (b.p - a.p) : 1; return { r: a.c.r + (b.c.r - a.c.r) * k, g: a.c.g + (b.c.g - a.c.g) * k, b: a.c.b + (b.c.b - a.c.b) * k, a: 1 }; } return S.at(-1).c;
    };
    const backOf = (e, x, y) => { let c = null, seen = false; for (const n of doc.elementsFromPoint(x, y)) { if (mine(n)) continue; if (n === e || e.contains(n)) seen = true; else if (!seen) return null; const s = getComputedStyle(n); if (n !== e && /^(?:IMG|VIDEO|CANVAS|SVG|PICTURE)$/i.test(n.tagName)) return null; if (/url\(/.test(s.backgroundImage)) return null; if (/gradient/.test(s.backgroundImage)) { const g = (s.backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(rgbOf); if (!g.length || g.some(k => k.a < .9)) return null; const at = slope(n, s, x, y), lay = k => c ? over(c, k) : k, out = at ? [lay(at)] : g.map(lay); if (g.length > 1) out.grad = [...new Set(g.map(k => hex(lay(k))))]; return out; } const b = rgbOf(s.backgroundColor); if (b?.a) { c = c ? over(c, b) : b; if (b.a > .98) return [c]; } } const w = { r: 255, g: 255, b: 255, a: 1 }; return [c ? over(c, w) : w]; };
    const fade = e => { let o = 1; for (let x = e; x && x !== doc.documentElement; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o; };
    const bag = who => { const out = [], from = (e, v) => { const k = [e, v.by?.sel && doc.querySelector(v.by.sel)].filter(Boolean), w = who.flatMap((s, i) => { try { return k.some(x => x.closest(s) || x.querySelector(s)) ? [i] : []; } catch { return []; } }); return w.length ? { who: w } : {}; }; /* who = selector ของกฎที่เพิ่งต่อท้าย: จุดผิดนี้มาจากข้อไหน */ return { hit: (t, e, v = {}) => { out.push({ t, ...(e ? { ...what(e), ...src(e), sel: sel(e), ...(who && from(e, v)) } : {}), ...v }); }, list: () => { // จุดผิดแบบเดียวกันซ้ำ ๆ รวมเป็นข้อเดียว
      const n = {}, at = {}, list = out.filter(x => { x.key = x.t + '|' + (x.t === 'contrast' ? x.fg + (x.grad ? x.grad + '/' + x.need : x.bg) + x.cls : /^(?:small|tap|edge|clash)$/.test(x.t) ? x.cls || x.tag : x.sel || ''); n[x.key] = (n[x.key] || 0) + 1; if (x.t === 'contrast' && x.sel) (at[x.key] ||= []).push(x.sel); return n[x.key] === 1; }); return list.slice(0, 24).map(({ key, ...x }) => ({ ...x, ...(n[key] > 1 && { times: n[key] }), ...(at[key] && { at: at[key].slice(0, 12) }) })); } }; };
    // ข้อความซ้อนกัน และข้อความชิดขอบจอมือถือ: วัดจากกรอบตัวหนังสือจริงทีละบรรทัด (ตัดช่องว่างบนล่างของฟอนต์ออก)
    const slim = k => { const h = k.b - k.t; return { ...k, t: k.t + h * .25, b: k.b - h * .2 }; };
    const lines = e => { const n = [...e.childNodes].find(k => k.nodeType === 3 && k.data.trim()), g = doc.createRange(); if (!n) return []; g.selectNodeContents(n); return [...g.getClientRects()].filter(k => k.width > 2 && k.height > 2).slice(0, 8).map(k => ({ l: k.left + scrollX, r: k.right + scrollX, t: k.top + scrollY, b: k.bottom + scrollY })); };
    const drawn = (e, at) => { // ข้อความที่ CSS วาดเอง (::before/::after) วางตำแหน่งแบบ absolute
      const s = getComputedStyle(e, at), t = (/^"(.*)"$/.exec(s.content || '') || [])[1] || ''; if (!/\p{L}{2}/u.test(t) || s.position !== 'absolute' || s.transform !== 'none' || +s.opacity < .5) return null;
      let p = e; while (p && p !== doc.body && getComputedStyle(p).position === 'static') p = p.parentElement; const r = p.getBoundingClientRect(), b = getComputedStyle(p), l = r.left + parseFloat(b.borderLeftWidth) + parseFloat(s.left), y = r.top + parseFloat(b.borderTopWidth) + parseFloat(s.top), w = parseFloat(s.width), h = parseFloat(s.height);
      return [l, y, w, h].every(Number.isFinite) && w > 2 && h > 2 ? { text: t, px: parseFloat(s.fontSize), box: [{ l: l + scrollX, r: l + w + scrollX, t: y + scrollY, b: y + h + scrollY }] } : null; };
    const layer = e => lineage(e).some(k => /^(?:fixed|sticky)$/.test(getComputedStyle(k).position)), slides = e => lineage(e).some(k => k !== doc.body && k !== doc.documentElement && getComputedStyle(k).overflowX !== 'visible' && k.scrollWidth > k.clientWidth + 4);
    const boxesOf = x => (x.at ? drawn(x.e, x.at)?.box || [] : lines(x.e)).map(slim), meet = (a, b) => boxesOf(a).some(m => boxesOf(b).some(n => Math.min(m.r, n.r) - Math.max(m.l, n.l) > Math.max(6, .3 * Math.min(m.r - m.l, n.r - n.l)) && Math.min(m.b, n.b) - Math.max(m.t, n.t) > .35 * Math.min(m.b - m.t, n.b - n.t)));
    const crowd = (L, W, hit) => {
      const T = L.map(x => ({ ...x, k: boxesOf(x) })).filter(x => x.k.length && !layer(x.e)); let n = 0;
      for (let i = 0; i < T.length && n < 12; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (Math.max(a.px, b.px) > 2.4 * Math.min(a.px, b.px)) continue; if (!a.k.some(m => b.k.some(q => m.l < q.r && q.l < m.r && m.t < q.b && q.t < m.b)) || !meet(a, b)) continue; const x = b.at ? a : b, y = b.at ? b : a; hit('clash', x.e, { ...(x.text ? { text: x.text } : {}), by: { ...what(y.e), ...(y.text ? { text: y.text } : {}) } }); n++; break; }
      if (W < 600) for (const x of T) { if (x.at) continue; const l = Math.min(...x.k.map(k => k.l)), r = Math.max(...x.k.map(k => k.r)); if (l > -2 && r < W + 2 && (l < 4 || r > W - 4) && !slides(x.e)) hit('edge', x.e, { v: Math.max(0, Math.round(Math.min(l, W - r))) }); }
      if (W < 600) for (const e of doc.querySelectorAll('button, a, [role=button]')) { const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!vis(e) || r.width > W * .9 || r.left < -2 || r.right > W + 2 || (r.left > 2 && r.right < W - 2) || !((rgbOf(c.backgroundColor)?.a || 0) > .5 || parseFloat(c.borderLeftWidth) > 0) || !(parseFloat(c.borderTopLeftRadius) > 3) || slides(e)) continue; hit('edge', e, { v: Math.max(0, Math.round(Math.min(r.left, W - r.right))) }); }
    };
    /** กล่องที่ส่วนข้างบนทับขอบบนไว้ (มักเกิดจากระยะขอบติดลบแล้วส่วนบนมีพื้นหลังทับ) */
    const tucked = (e, W, H) => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e), rad = parseFloat(s.borderTopLeftRadius) || 0; if (rad < 8 || r.width < 160 || r.height < 90 || r.top < 8 || r.top > H - 60 || r.left < 0 || r.right > W + 1 || !((rgbOf(s.backgroundColor)?.a || 0) > .5) || !vis(e) || fade(e) < .5 || layer(e)) return null; let c = null;
      for (const x of [r.left + Math.min(rad + 4, r.width / 3), r.left + r.width / 2, r.right - Math.min(rad + 4, r.width / 3)]) {
        const top = doc.elementsFromPoint(x, r.top + 2).find(k => !mine(k)); if (!top || top === e || e.contains(top) || top.contains(e)) return null; let k = top, solid = false;
        for (;;) { const q = getComputedStyle(k); solid ||= /^(?:img|svg|canvas|video)$/i.test(k.tagName) || (rgbOf(q.backgroundColor)?.a || 0) > .5 || q.backgroundImage !== 'none'; if (k.parentElement.contains(e)) break; k = k.parentElement; } if (!solid || (c && c !== k)) return null; c = k;
      }
      const q = getComputedStyle(c), v = Math.round(c.getBoundingClientRect().bottom - r.top); return /^(?:absolute|fixed|sticky)$/.test(q.position) || layer(c) || (c.parentElement === e.parentElement && c.className && c.className === e.className) || v < 4 || v > r.height * .6 ? null : { v, by: { ...what(c), sel: sel(c), text: flat(c.innerText || '').slice(0, 60) }, text: flat(e.innerText || '').slice(0, 60) };
    };
    /** อะไรอยู่ตรงจุดนี้ เรียงจากบนลงล่าง · ข้อความที่ปล่อยให้แตะทะลุ (pointer-events: none เช่นป้ายบนฉาก 3 มิติ) เบราว์เซอร์ไม่นับให้ ถ้าไม่เปิดชั่วคราวจะดูเหมือนถูกบังทั้งที่มองเห็น */
    const through = (e, x, y) => { const s = e.style, P = 'pointer-events', none = s && getComputedStyle(e).pointerEvents === 'none', bare = !e.hasAttribute('style'), v = none && s.getPropertyValue(P), i = none && s.getPropertyPriority(P); if (none) s.setProperty(P, 'auto', 'important'); const l = doc.elementsFromPoint(x, y).filter(k => !mine(k)); if (none) { if (v) s.setProperty(P, v, i); else s.removeProperty(P); if (bare && !e.getAttribute('style')) e.removeAttribute('style'); /* ต้องอ่านค่าก่อนลบ ไม่อย่างนั้น Chrome เหลือ style="" ไว้ */ } return l; };
    /** เรื่องขนาดที่แก้ได้โดยไม่ต้องคิด: ปุ่มเล็กกว่า 44 px · ช่องกรอกเล็กกว่า 16 px (iPhone ซูมเอง) · ตัวหนังสือเล็กกว่า 13 px · ช่องไฟและบรรทัดของภาษาไทย · เส้นโฟกัสที่ถูกเอาออก
        คืน [{ k, sel, css, n }] sel = selector ในหน้านั้นที่ตั้งค่านี้ไว้ (ต่อท้ายแล้วชนะของเดิม) ให้ KDK.floor ต่อท้ายหน้า */
    const floorOf = () => {
      const R = [], out = new Map(), TH = /[\u0E00-\u0E7F]{2}/, walk = l => { for (const r of l) { if (r.selectorText) R.push(r); else if (r.cssRules && (!r.media || matchMedia(r.media.mediaText).matches)) walk(r.cssRules); } }; for (const x of doc.styleSheets) try { if (!mine(x.ownerNode)) walk(x.cssRules); } catch { /* ไฟล์จากเว็บอื่นอ่านไม่ได้ */ }
      const parts = t => { const o = []; let d = 0, a = 0; for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (c === ',' && !d) { o.push(t.slice(a, i).trim()); a = i + 1; } } return [...o, t.slice(a).trim()]; };
      const rank = t => (t.match(/#[\w-]+/g) || []).length * 1e4 + (t.match(/\.[\w-]+|\[[^\]]*\]|:(?!where|is|not|has)[a-z-]+/g) || []).length * 100 + (t.match(/(?:^|[\s>+~(])[a-z][\w-]*/gi) || []).length;
      const ruleOf = (e, props) => { let best = null; for (const r of R) { if (props && !props.some(p => r.style.getPropertyValue(p))) continue; for (const t of parts(r.selectorText)) { if (/::|:(?:hover|focus|active|visited|checked|disabled)|&/.test(t)) continue; let on = false; try { on = e.matches(t); } catch { /* selector ที่เบราว์เซอร์นี้ไม่รู้จัก */ } const v = on ? rank(t) : -1; if (on && (!best || v >= best.v)) best = { t, v }; } } return best?.t || ''; };
      const nick1 = e => { const c = [...e.classList].find(k => !/^(?:is-|has-|js-)|^(?:active|open|on|show|selected|current|visible|in|reveal\w*)$/.test(k)); return c ? '.' + CSS.escape(c) : e.id ? '#' + CSS.escape(e.id) : ''; };
      const nick = e => { const c = nick1(e); if (c) return e.localName + c; for (let q = e.parentElement; q && q !== doc.body; q = q.parentElement) { const k = nick1(q) || (/^(?:nav|header|footer|main|form|aside|section|ul|ol)$/.test(q.localName) ? q.localName : ''); if (k) return k + ' ' + e.localName; } return e.localName; };
      const own1 = (e, props) => { for (let q = e; q && q !== doc.documentElement; q = q.parentElement) { const t = ruleOf(q, props); if (t) return t; } return nick(e); };
      const add = (k, sel, css) => { const id = k + '\n' + sel + '\n' + JSON.stringify(css), o = out.get(id); if (o) o.n++; else out.set(id, { k, sel, css, n: 1 }); };
      const flat1 = t => String(t || '').replace(/\s+/g, ' ').trim(), low = t => flat1(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), near = e => { for (let q = e, i = 0; q && q !== doc.body && i < 3; q = q.parentElement, i++) for (let b = q.previousElementSibling; b; b = b.previousElementSibling) { if (b.matches('input,select,textarea,button,script,style')) continue; const t = flat1(b.textContent); if (t && t.length <= 40 && !b.querySelector('input,select,textarea,button')) return t; break; } return ''; };
      for (const e of doc.querySelectorAll('input:not([type=hidden]),select,textarea,button[aria-label],a[aria-label],[role=button][aria-label]')) { // ชื่อสำหรับโปรแกรมอ่านจอ: ช่องที่ไม่มีป้าย และป้ายที่ไม่ตรงกับคำบนปุ่ม
        if (mine(e) || !vis(e) || e.closest('[aria-hidden=true]')) continue; const lab = e.getAttribute('aria-label'), field = e.matches('input,select,textarea');
        if (!field) { const seen1 = low(e.innerText); if (lab && seen1.length > 1 && !low(lab).includes(seen1)) out.set('label' + lab, { k: 'label', sel: lab, css: {}, n: 1, same: (out.get('label' + lab)?.same || 0) + 1 }); continue; } // same = ปุ่มกี่ปุ่มที่ใช้ป้ายนี้แล้วไม่ตรง (โลโก้หัวหน้ากับท้ายหน้า): ลบให้เมื่อในโค้ดมีเท่ากันพอดี
        if (!e.id || flat1(lab) || e.title || e.placeholder || e.getAttribute('aria-labelledby') || /^(?:submit|reset|button|image)$/.test(e.type) || [...e.labels || []].some(l => flat1(l.textContent))) continue; const t = near(e); if (t) out.set('name' + e.id, { k: 'name', sel: '#' + e.id, id: e.id, tag: e.localName, say: t.replace(/[<>&"'`\\$]/g, '').slice(0, 40), css: {}, n: 1 });
      }
      for (const e of doc.querySelectorAll('button,select,textarea,summary,a[href],[role=button],[role=tab],input:not([type=hidden])')) {
        if (mine(e) || !vis(e) || e.closest('svg,[aria-hidden=true]') || /^(?:range|color|file|image)$/.test(e.type)) continue; const pick = /^(?:checkbox|radio)$/.test(e.type), field = /^(?:INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !pick && !/^(?:button|submit|reset)$/.test(e.type), s0 = getComputedStyle(e);
        if (field && parseFloat(s0.fontSize) < 15.9) add('zoom', own1(e, ['font-size']).replace(/^(?:body|html|\*|:root)$/, 'input, select, textarea'), { 'font-size': '16px' });
        const b = pick ? e.closest('label') || (e.id && doc.querySelector(`label[for="${CSS.escape(e.id)}"]`)) : e; if (!b || !vis(b)) continue; const s = getComputedStyle(b), r = b.getBoundingClientRect(), link = b.localName === 'a';
        if (link && /^inline$/.test(s.display) && own(b.parentElement)) continue; // ลิงก์กลางประโยค
        if (!field && !pick) { const T = [...b.childNodes].filter(n => n.nodeType === 3 && n.data.trim()), t = T.length === 1 ? T[0].data.trim() : ''; if (TH.test(t) && t.length < 15 && !/\s/.test(t) && s.whiteSpace === 'normal') { const g = doc.createRange(); g.selectNodeContents(T[0]); if (new Set([...g.getClientRects()].map(k => Math.round(k.top))).size > 1) add('snap', own1(b, ['padding', 'border-radius', 'font-size']), { 'white-space': 'nowrap' }); } } // ออเดอ|ร์
        const h = r.height < 43.5, w = r.width < 43.5 && !pick; if (!h && !w) continue; const css = { ...(h && { 'min-height': '44px' }), ...(w && { 'min-width': '44px' }) }, box = /^(?:button|input|select|textarea)$/.test(b.localName);
        if (b.localName === 'summary') { const k = Math.ceil((44 - r.height) / 2), c = getComputedStyle(b); delete css['min-height']; css['padding-top'] = Math.round(parseFloat(c.paddingTop) + k) + 'px'; css['padding-bottom'] = Math.round(parseFloat(c.paddingBottom) + k) + 'px'; }
        else if (!box && /^(?:inline|inline-block|block|list-item)$/.test(s.display)) { css.display = /^(?:block|list-item)$/.test(s.display) ? 'flex' : 'inline-flex'; css['align-items'] = 'center'; if (w || s.textAlign === 'center') css['justify-content'] = 'center'; } else if (/flex/.test(s.display) && s.alignItems === 'normal' && !/column/.test(s.flexDirection)) css['align-items'] = 'center';
        let t = ruleOf(b, null); if (!t || /^(?:\*|a|li|label|span|div|p)(?::[\w-]+(?:\([^)]*\))?)*$/.test(t)) t = nick(b); if (/^(?:input|\w+ input)$/.test(t)) t += ':not([type=checkbox]):not([type=radio])'; add('tap', t, css);
      }
      const w = doc.createTreeWalker(doc.body, 4), done = new Set(); for (let n; (n = w.nextNode());) {
        const e = n.parentElement, t = n.data.trim(); if (t.length < 2 || done.has(e) || mine(e) || e.closest('svg,script,style,noscript,template,option,title,pre,code,sup,sub') || !vis(e)) continue; done.add(e); const s = getComputedStyle(e), px = parseFloat(s.fontSize), ls = parseFloat(s.letterSpacing) || 0;
        if (px < 12.9 && px > 5) add('small', own1(e, ['font-size']), { 'font-size': '13px' }); if (!TH.test(t)) continue;
        if (px >= 12.9 && px < 14.9 && !e.closest('button,label,table,figcaption,small,nav,footer,[role=tab]') && t.length > 28) add('read', own1(e, ['font-size']), { 'font-size': '15px' });
        if (Math.abs(ls) > .05) add('track', own1(e, ['letter-spacing']), { 'letter-spacing': '0' });
        const g = doc.createRange(); g.selectNodeContents(n); const rows = new Set([...g.getClientRects()].map(k => Math.round(k.top))).size, lh = (parseFloat(s.lineHeight) || px * 1.4) / px, big = px >= 20 || /^H[1-4]$/.test(e.tagName); if ((big || rows > 1) && lh < (big ? 1.29 : 1.49) && !e.closest('button')) add('lead', own1(e, ['line-height']), { 'line-height': big ? '1.35' : '1.6' });
        if (rows > 1 && rows < 5 && (px >= 24 || /^H[1-3]$/.test(e.tagName)) && !/balance|pretty/.test(s.textWrapStyle || s.textWrap || '')) add('wrap', /^H[1-3]$/.test(e.tagName) ? e.localName : own1(e, ['font-size']), { 'text-wrap': 'balance' });
      }
      const cut = R.find(r => /none|^0/.test(r.style.outlineStyle || r.style.outlineWidth || '') && !/:not\(:focus-visible\)/.test(r.selectorText)), kept = R.some(r => /:focus/.test(r.selectorText) && ((r.style.outlineStyle && r.style.outlineStyle !== 'none') || r.style.boxShadow || r.style.borderColor || r.style.background || r.style.backgroundColor)); if (cut && !kept) add('ring', 'a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, summary:focus-visible, [tabindex]:focus-visible', { outline: '2px solid currentColor', 'outline-offset': '2px' });
      return [...out.values()].slice(0, 80);
    };
    // สิ่งที่วาดทับตัวหนังสือจริง: กล่องใส ช่องติ๊กที่ซ่อนไว้บนป้ายของมัน หรือแถบที่ลอยอยู่กับจอ ไม่นับ
    const paints = k => { const c = getComputedStyle(k); if (fade(k) < .6) return false; if (k.ownerSVGElement) return c.fill !== 'none' && +c.fillOpacity > .4 && (rgbOf(c.fill)?.a ?? 1) > .4; return /^(?:IMG|VIDEO|CANVAS)$/.test(k.tagName) || (rgbOf(c.backgroundColor)?.a || 0) > .5 || /url\(/.test(c.backgroundImage) || /gradient/.test(c.backgroundImage) && (c.backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(rgbOf).every(q => q?.a > .5); };
    const above = (e, pile, touch) => { const i = pile.findIndex(q => q === e || e.contains(q)); return i < 1 ? null : pile.slice(0, i).find(q => !q.contains(e) && !(touch && getComputedStyle(q).pointerEvents === 'none') && paints(q) && !/^(?:fixed|sticky)$/.test(getComputedStyle(q).position) && !lineage(q).some(p => /^(?:fixed|sticky)$/.test(getComputedStyle(p).position))); };
    const measure = async o => {
      const W = innerWidth, H = innerHeight, de = doc.scrollingElement || doc.documentElement, { hit, list } = bag(o.who), seen = new Set(), made = new Set(), boxed = new Set(), words = [], Y = scrollY; try { await Promise.race([doc.fonts?.ready, nap(1500)]); } catch { /* ไม่มีฟอนต์ */ }
      const tall = Math.min(de.scrollHeight, H * 9);
      for (let y = 0; y < tall; y += H * .85) { // เลื่อนทีละจอ: ภาพที่โหลดช้าและลูกเล่นตอนเลื่อนได้ทำงานก่อนวัด
        scrollTo({ top: y, behavior: 'instant' }); await nap(o.quick ? 40 : 130); const fresh = [];
        for (const e of all()) {
          if (!boxed.has(e)) { const r = e.getBoundingClientRect(); if (r.top >= 8 && r.top < H - 60 && r.height >= 90) { boxed.add(e); const k = tucked(e, W, H); if (k) hit('tuck', e, k); } }
          if (!made.has(e)) { const r = e.getBoundingClientRect(); if (r.bottom > 0 && r.top < H && r.width && vis(e)) { made.add(e); for (const at of ['::before', '::after']) { const d = drawn(e, at); if (d && fade(e) > .5) words.push({ e, at, px: d.px, text: d.text }); } } }
          if (seen.has(e)) continue; const t = own(e); if (!t) continue; const g = doc.createRange(); const n = [...e.childNodes].find(k => k.nodeType === 3 && k.data.trim()); g.selectNodeContents(n); const r = [...g.getClientRects()].find(k => k.width > 2 && k.height > 2); if (!r || r.top < 0 || r.bottom > H || r.left > W - 6 || r.right < 6 /* แผงที่ปิดเก็บไว้นอกจอ */ || !vis(e)) continue; seen.add(e);
          const cx = Math.min(Math.max(r.left + r.width / 2, 1), W - 1), cy = r.top + r.height / 2, s = getComputedStyle(e), pile = through(e, cx, cy), top = pile[0], px = parseFloat(s.fontSize), op = fade(e);
          if (px < 12 && t.length > 2) hit('small', e, { v: Math.round(px * 10) / 10 });
          if (op < .1) continue; const on1 = top && !e.contains(top) && !top.contains(e) && above(e, pile, true); if (on1) { hit('under', e, { by: what(on1) }); continue; }
          if (op > .5 && pile.includes(e) && !e.closest('[aria-hidden=true]')) { words.push({ e, px }); fresh.push([e, [...g.getClientRects()].filter(k => k.width > 24 && k.height > 6).slice(0, 4)]); }
          if (e.closest(':disabled, [aria-disabled="true"]')) continue; /* ปุ่มที่ยังกดไม่ได้ตั้งใจให้จาง */ if (s.webkitTextFillColor === 'rgba(0, 0, 0, 0)' || /text/.test(s.webkitBackgroundClip || '')) continue; const f = rgbOf(s.color), b = f && backOf(e, cx, cy); if (!b) continue; const F = { ...f, a: f.a * op }, V = b.map(k => con(over(F, k), k)), best = Math.max(...V), on = b[V.indexOf(best)], need = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5; if (best < need - .05) hit('contrast', e, { v: Math.round(best * 10) / 10, need, fg: hex(over(F, on)), bg: hex(on), ...(b.grad?.length > 1 ? { grad: b.grad } : {}) });
        }
        // รูปหรือของตกแต่งที่ทับแค่หัวหรือท้ายบรรทัด (จุดกึ่งกลางยังโล่ง): มองทะลุ pointer-events เฉพาะตอนวัด
        const PE = doc.createElement('style'); PE.setAttribute('data-kd-ed', ''); PE.textContent = '*{pointer-events:auto!important}'; doc.head.append(PE);
        for (const [e, rows] of fresh) { let by = null, n = 0; for (const k of rows) for (const at of [.04, .3, .7, .96]) { const x = k.left + k.width * at, y1 = k.top + k.height / 2; if (x < 1 || x > W - 1 || y1 < 1 || y1 > H - 1) continue; const c = above(e, doc.elementsFromPoint(x, y1).filter(q => !mine(q))); if (c) { n++; by ||= c; } } if (by && n >= (by.tagName === 'IMG' ? 2 : 1)) hit('under', e, { by: what(by.closest('svg,[class]') || by) }); }
        PE.remove();
      }
      await nap(o.quick ? 60 : 350);
      crowd(words, W, hit);
      if (de.scrollWidth > W + 2 && getComputedStyle(de).overflowX !== 'hidden' && getComputedStyle(doc.body).overflowX !== 'hidden') { const wide = all().filter(e => vis(e) && e.getBoundingClientRect().right + scrollX > W + 2).filter(e => { for (let p = e.parentElement; p && p !== doc.body; p = p.parentElement) if (/hidden|auto|scroll|clip/.test(getComputedStyle(p).overflowX)) return false; return true; }), deep = wide.filter(e => !wide.some(x => x !== e && e.contains(x))); hit('wide', deep[0] || null, { v: de.scrollWidth, w: W }); }
      for (const e of all()) {
        if (/^(?:DIV|P|OUTPUT|ASIDE|SPAN)$/.test(e.tagName) && getComputedStyle(e).position === 'fixed' && !e.textContent.trim() && !e.querySelector('svg,img,canvas,video,input,button,i') && fade(e) > .3) { const b = e.getBoundingClientRect(), s = getComputedStyle(e), w1 = Math.min(b.right, W) - Math.max(b.left, 0), h1 = Math.min(b.bottom, H) - Math.max(b.top, 0); if (w1 > 8 && h1 > 12 && w1 * h1 < W * H * .12 && (rgbOf(s.backgroundColor)?.a || 0) > .5 && (parseFloat(s.paddingLeft) > 3 || /status|alert/.test(e.getAttribute('role') || '') || e.hasAttribute('aria-live'))) hit('ghost', e); }
        if (e.tagName === 'IMG' && e.complete && !e.naturalWidth && e.getAttribute('src') && vis(e)) hit('image', e, { v: String(e.getAttribute('src')).slice(0, 80) });
        const t = own(e); if (t && e.getClientRects().length) { if (/\b(?:undefined|NaN|\[object Object\])\b|\[object Object\]/.test(t)) hit('junk', e, { v: t.slice(0, 60) }); if (/lorem ipsum/i.test(t)) hit('lorem', e); if (fade(e) < .06 && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().height > 1 && !e.closest('[aria-hidden=true],[hidden],dialog,[role=dialog]') && getComputedStyle(e).position !== 'absolute' && !lineage(e).some(k => /^(?:fixed|absolute)$/.test(getComputedStyle(k).position))) hit('hidden', e); }
        if (t && e.scrollWidth > e.clientWidth + 3 && e.clientWidth > 0 && /hidden|clip/.test(getComputedStyle(e).overflowX) && getComputedStyle(e).textOverflow !== 'ellipsis' && getComputedStyle(e).whiteSpace !== 'normal') hit('cut', e);
        if (W < 600 && /^(?:BUTTON|SELECT|INPUT)$|^A$/.test(e.tagName) && e.type !== 'hidden' && vis(e)) { const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (s.display !== 'inline' && Math.min(r.width, r.height) < 43.5 && !/^(?:checkbox|radio|range)$/.test(e.type)) hit('tap', e, { v: Math.round(r.width) + '×' + Math.round(r.height) }); }
      }
      const links = [...doc.querySelectorAll('a[href]')].filter(vis).map(a => [a, a.getAttribute('href')]); for (const [a, h] of links) if (/^#./.test(h) && !doc.getElementById(decodeURIComponent(h.slice(1))) && !doc.getElementsByName(decodeURIComponent(h.slice(1))).length) hit('anchor', a, { v: h.slice(0, 60) });
      const files = [...new Set(links.map(x => x[1]).filter(h => !/^(?:[a-z]+:|\/\/|#|\?)/i.test(h)))].slice(0, 30); scrollTo({ top: o.keep ? Y : 0, behavior: 'instant' });
      let floor = []; if (W < 600) try { floor = floorOf(); } catch { /* วัดไม่ได้: ไม่ต้องปรับ */ }
      return { w: W, h: H, tall: de.scrollHeight, issues: [...list(), ...(W < 600 && seen.size > 3 && !doc.querySelector('h1,[role=heading][aria-level="1"]') ? [{ t: 'noh1' }] : [])], floor, files, canvas: !!doc.querySelector('canvas'), texts: seen.size };
    };
    // ลองกดทุกปุ่มที่เห็นแบบคนใช้: ปุ่มที่กดแล้วไม่มีอะไรเกิดขึ้น ฟอร์มที่ส่งแล้วหน้าโหลดใหม่ ข้อผิดพลาดหลังกด
    const tryAll = async hit => {
      mount(); const tap = root.querySelector('.tap'), was = { a: window.alert, c: window.confirm, p: window.prompt, o: window.open, pr: window.print }; let acts = 0, err = ''; window.alert = () => { acts++; }; window.confirm = () => { acts++; return true; }; window.prompt = () => { acts++; return ''; }; window.open = () => { acts++; return null; }; window.print = () => { acts++; }; window.kTry = 1; /* preview.html ไม่ดักลิงก์และฟอร์มระหว่างนี้ */ let out = 0; const onOut = () => { acts++; out = 1; setTimeout(() => window.stop()); }; addEventListener('beforeunload', onOut); // ปุ่มที่พาไปหน้าอื่นหรือโหลดหน้าใหม่ = ทำงาน แต่ยังอยู่หน้านี้ให้ลองปุ่มที่เหลือต่อ
      const mo = new MutationObserver(l => { for (const x of l) if (!mine(x.target) && x.target !== host) { acts++; return; } }), onErr = e => { err ||= String(e.message || e.reason || 'error').slice(0, 160); }, stopNav = e => { const a = e.target.closest?.('a[href]'); if (a && !/^#/.test(a.getAttribute('href'))) { if (!e.defaultPrevented) acts++; e.preventDefault(); } }, onSub = e => { if (!e.defaultPrevented && !e.target.getAttribute('action')) { e.preventDefault(); hit('form', e.target); } else e.preventDefault(); acts++; }, act = () => { acts++; };
      mo.observe(doc, { subtree: true, childList: true, attributes: true, characterData: true }); addEventListener('error', onErr); addEventListener('unhandledrejection', onErr); addEventListener('click', stopNav); addEventListener('submit', onSub); for (const k of ['invalid', 'scroll', 'hashchange', 'popstate', 'play', 'toggle']) addEventListener(k, act, true);
      // ผลที่ไม่ทำให้ DOM เปลี่ยน: ค่าในช่องกรอก โฟกัส ภาพเคลื่อนไหวจากสคริปต์ เสียง คัดลอก แชร์
      const mine2 = e => e && e !== doc.body && !mine(e) ? e : null, state = () => [...doc.querySelectorAll('input,select,textarea')].map(e => e.value + (e.checked ? '+' : '')).join('\u0001') + '|' + doc.getAnimations().filter(a => a.playState === 'running' && !(a.effect?.target && mine(a.effect.target))).length, back = [];
      const stub = (o, k, f) => { if (!o || typeof o[k] !== 'function') return; const own = Object.getOwnPropertyDescriptor(o, k), old = o[k]; try { Object.defineProperty(o, k, { configurable: true, writable: true, value: function (...a) { acts++; return f ? f(...a) : old.apply(this, a); } }); back.push(() => { if (own) Object.defineProperty(o, k, own); else delete o[k]; }); } catch { /* บางเบราว์เซอร์ไม่ให้แทน */ } };
      if (!navigator.clipboard) try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { acts++; }, write: async () => { acts++; } } }); back.push(() => { delete navigator.clipboard; }); } catch { /* ไม่ให้เพิ่ม */ }
      stub(navigator.clipboard, 'writeText', async () => {}); stub(navigator.clipboard, 'write', async () => {}); stub(navigator, 'share', async () => {}); stub(navigator, 'vibrate', () => true); stub(window.HTMLMediaElement?.prototype, 'play'); stub(HTMLFormElement.prototype, 'submit', () => {}); for (const k of ['createOscillator', 'createBufferSource']) stub(window.BaseAudioContext?.prototype, k); stub(window.speechSynthesis && Object.getPrototypeOf(window.speechSynthesis), 'speak');
      const game = !!doc.querySelector('canvas'), list = [...doc.querySelectorAll('button,[role=button],input[type=submit],input[type=button],summary,a[href^="#"]')].filter(e => !e.disabled && e.getAttribute('aria-disabled') !== 'true' && !mine(e)), done = new Set(); let n = 0, dead = 0; const keyOf = e => cls(e).join('.') + '|' + own(e).slice(0, 12) + e.tagName;
      // กดส่งทั้งที่ยังไม่กรอกอะไร: ต้องบอกว่าขาดอะไร ไม่ใช่ขึ้นว่าสำเร็จ
      const boxes = F => [...F.querySelectorAll('input:not([type=hidden],[type=checkbox],[type=radio],[type=button],[type=submit],[type=reset],[type=range],[type=color]),textarea')].filter(e => vis(e) && !e.disabled && !e.readOnly), F1 = [...doc.forms].find(f => !mine(f) && vis(f) && boxes(f).length && boxes(f).every(e => !e.value) && !/search|filter|ค้นหา/i.test([f.id, f.className, f.getAttribute('role'), f.innerText.slice(0, 80)].join(' '))), go = F1 && [...F1.elements].find(e => e.type === 'submit' && vis(e) && !e.disabled);
      if (go) { const t0 = doc.body.innerText; let told = 0; const inv = () => { told++; }; addEventListener('invalid', inv, true); acts = 0; try { go.click(); } catch { /* ปุ่มพัง: รอบกดทุกปุ่มจะเจอเอง */ } if (out) { out = 0; window.stop(); } await nap(380); removeEventListener('invalid', inv, true); if (acts) { done.add(keyOf(go)); n++; } err = '';
        const added = doc.body.innerText.split('\n').filter(l => l.trim() && !t0.includes(l)).join(' '); if (!told && /สำเร็จ|เรียบร้อย|ขอบคุณ|(?:จอง|บันทึก|ส่ง|เพิ่ม|ลงทะเบียน|สมัคร|สั่งซื้อ)[^ ]{0,12}แล้ว|ยินดีต้อนรับ|\b(?:success|thank|booked|saved|submitted|welcome)/i.test(added) && !/กรุณา|โปรด|ต้อง|กรอก|ใส่|ไม่ถูกต้อง|ยังไม่|ให้ครบ|จำเป็น|\b(?:required|please|invalid|missing|enter)\b/i.test(added)) hit('blank', null, { ...what(go), ...src(go), sel: sel(go) }); }
      for (const e of list) {
        if (n >= 14) break; if (!e.isConnected || !vis(e) || fade(e) < .1) continue; const key = keyOf(e); if (done.has(key)) continue; done.add(key);
        e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = doc.elementsFromPoint(x, y).find(k => !mine(k)); if (!top || (top !== e && !e.contains(top) && !top.contains(e))) continue; // มีอะไรบังอยู่ (เช่นเมนูที่เพิ่งเปิด)
        const on = /true/.test(e.getAttribute('aria-selected') || e.getAttribute('aria-pressed') || '') || e.hasAttribute('aria-current') || cls(e).some(c => /^(?:is-)?(?:active|selected|current|on)$/.test(c)); tap.style.left = x + 'px'; tap.style.top = y + 'px'; tap.classList.add('on'); await nap(60); acts = 0; err = ''; const y0 = scrollY, u0 = location.href, v0 = state(), f0 = mine2(doc.activeElement), name = what(e), at = src(e), s = sel(e); n++;
        try { e.click(); } catch (x2) { err = String(x2.message || x2).slice(0, 160); } if (out) { out = 0; window.stop(); } await nap(170); tap.classList.remove('on');
        if (err) hit('clickerr', null, { ...name, ...at, sel: s, v: err }); else if (!acts && scrollY === y0 && location.href === u0 && state() === v0 && mine2(doc.activeElement) === f0 && !on && !game) { dead++; hit('dead', null, { ...name, ...at, sel: s }); }
      }
      back.forEach(f => f()); mo.disconnect(); delete window.kTry; removeEventListener('beforeunload', onOut); removeEventListener('error', onErr); removeEventListener('unhandledrejection', onErr); removeEventListener('click', stopNav); removeEventListener('submit', onSub); for (const k of ['invalid', 'scroll', 'hashchange', 'popstate', 'play', 'toggle']) removeEventListener(k, act, true); window.alert = was.a; window.confirm = was.c; window.prompt = was.p; window.open = was.o; window.print = was.pr;
      return { n, dead };
    };
    /** ลายเซ็นของทุกชิ้นในหน้า (ข้อความ + หน้าตา ไม่นับตำแหน่ง) ใช้เทียบว่า AI แตะส่วนที่ไม่ได้วงหรือไม่ */
    const sig = () => [...all().slice(0, 3000).filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e), m = S.marks.find(x => x.els.some(k => !k.ky3 && k.contains(e))), l = S.locks.find(x => x.els.some(k => k.contains(e))); return [e.tagName.toLowerCase() + '.' + cls(e).join('.') + '|' + own(e).slice(0, 80), [s.color, s.backgroundColor, s.backgroundImage.slice(0, 80), s.fontSize, s.fontWeight, s.fontFamily.slice(0, 40), s.borderRadius, s.padding, s.borderTopWidth, s.borderTopColor, s.textAlign, s.display].join(';'), m ? m.id : 0, l ? l.id : 0]; }), ...(window.__ky3?.tap?.sig(S.marks) || [])];
    const find = s => { try { return doc.querySelector(s); } catch { return null; } };
    const swap = (id, v) => { const m = S.marks.find(x => x.id === id); if (!m) return; const st = S.vars.get(id) || { home: m.els }; for (const e of (st.cur || [])) if (e !== st.cur[0]) e.remove(); const at = st.cur?.[0] || m.els[0]; for (const e of m.els.slice(1)) if (e !== at) e.remove(); let css = doc.querySelector('style[data-kd-var]'); if (!css) { css = doc.createElement('style'); css.setAttribute('data-kd-var', ''); doc.head.append(css); } css.textContent = v?.css || '';
      let list = st.home; if (v) { const t = doc.createElement('template'); t.innerHTML = v.html; list = [...t.content.children]; } at.replaceWith(...list); st.cur = list; S.vars.set(id, st); m.els = list; draw(); up({ op: 'swapped', id }); };

    const hi = () => up({ op: 'hi', three: !!window.__ky3 }); if (doc.readyState === 'loading') addEventListener('DOMContentLoaded', hi, { once: true }); else hi();
    let sc = 0; addEventListener('scroll', () => { if (sc) return; sc = setTimeout(() => { sc = 0; up({ op: 'scroll', y: scrollY, x: scrollX }); }, 60); }, { passive: true });
    addEventListener('message', async e => {
      const d = e.source === parent && e.data?.kd; if (!d) return; const back = v => up({ op: 'reply', re: d.re, v });
      try {
        if (d.op === 'mode') { S.mode = d.mode; finish(true); if (d.mode !== 'off') mount(); if (pad) pad.hidden = d.mode !== 'mark'; if (hot) hot.hidden = true; if (d.mode === 'text') doc.documentElement.style.setProperty('cursor', 'text'); else doc.documentElement.style.removeProperty('cursor'); if (host) draw(); }
        else if (d.op === 'css') { for (const [k, v] of d.list) { const s = doc.querySelector(`style[data-kdf="${q(k)}"]`); if (s && s.textContent !== v) s.textContent = v; } if (d.font) { let l = doc.querySelector('link[data-kyber-font]'); if (!l) { l = doc.createElement('link'); l.rel = 'stylesheet'; l.setAttribute('data-kyber-font', ''); doc.head.append(l); } if (l.getAttribute('href') !== d.font) l.href = d.font; } back(1); }
        else if (d.op === 'inline') { for (const [k, v] of d.list) { const x = doc.querySelector(`[data-kd="${+k}"]`); if (x) x.setAttribute('style', v); } }
        else if (d.op === 'wider') { const m = S.marks.find(x => x.id === d.id), e = m?.els[0], p = e?.ky3 ? window.__ky3.tap.wider(e) || e.cv : e?.parentElement; if (p && p !== doc.documentElement) { m.els = [p]; draw(); up({ op: 'pick', mark: pack(m), again: 1 }); } }
        else if (d.op === 'drop') { S.marks = S.marks.filter(x => x.id !== d.id); S.marks.forEach((x, i) => { x.no = i + 1; }); draw(); }
        else if (d.op === 'clear') { S.marks = []; if (host) draw(); }
        else if (d.op === 'focus') { const m = S.marks.find(x => x.id === d.id); (m?.els[0].cv || m?.els[0])?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
        else if (d.op === 'locks') { S.locks = d.list.map((l, i) => ({ id: i + 1, els: [find(l.sel)].filter(Boolean) })).filter(l => l.els.length); if (S.locks.length || host) draw(); back(S.locks.length); }
        else if (d.op === 'swap') swap(d.id, d.v);
        else if (d.op === 'untext') { if (S.lastText?.t.isConnected) S.lastText.t.data = S.lastText.before; }
        else if (d.op === 'scroll') scrollTo({ top: d.y, left: d.x || 0, behavior: 'instant' });
        else if (d.op === 'look') back(look()); else if (d.op === 'sig') back(sig()); else if (d.op === 'measure') back(await measure(d));
        else if (d.op === 'try') { const B = bag(), r = await tryAll(B.hit); scrollTo({ top: 0, behavior: 'instant' }); back({ ...r, issues: B.list() }); }
        else if (d.op === 'remark') { const els = d.ks.map((k, i) => (k != null && doc.querySelector(`[data-kd="${+k}"]`)) || find(d.sels[i])).filter(Boolean); S.marks = els.length ? [{ id: d.id, no: 1, els }] : []; back(els.length); }
        else if (d.op === 'marks') back(S.marks.map(pack));
      } catch (x) { if (d.re) back({ error: String(x && x.message || x) }); }
    });
  }
  /** หน้าที่ควรเปิดดูหลังแก้งาน: หน้าที่เปิดอยู่ถ้างานนี้แก้มัน · ไม่อย่างนั้นหน้าที่ถูกแก้ · แก้แต่ CSS หรือสคริปต์: หน้าที่ใช้ของที่เพิ่งแก้ */
  function pageFor(old, now, cur) {
    const html = [...now.keys()].filter(p => /\.html?$/i.test(p)), diff = p => old.get(p) !== now.get(p), hit = html.filter(diff); if (html.length < 2 || !html.includes(cur) || hit.includes(cur)) return cur; if (hit.length) return hit[0];
    const names = new Set(), files = []; for (const [p, s] of now) { if (!diff(p) || !/\.(?:css|m?js)$/i.test(p)) continue; if (/js$/i.test(p)) { files.push(p.split('/').pop()); continue; } const had = new Set(String(old.get(p) || '').split('\n')); for (const l of s.split('\n')) if (!had.has(l)) for (const m of l.replace(/\{[^}]*\}?/g, ' ').matchAll(/[.#]([a-z_][\w-]*)/gi)) names.add(m[1]); }
    const score = p => { const h = now.get(p), has = new Set([...h.matchAll(/\b(?:class|id)\s*=\s*["']([^"']*)/gi)].flatMap(m => m[1].split(/\s+/))); return [...names].filter(n => has.has(n)).length + files.filter(f => h.includes(f)).length; };
    return html.reduce((a, p) => score(p) > score(a) ? p : a, cur);
  }
  const script = () => `<script>(${kdIn})()<\/script>`;
  return { tags, mark, addCss, texts, setText, setParts, setLoose, lineOf, parse, lch, rgb, hex, contrast, readable, recolor, flip, usage, font, round, space, onCss, cssOf, restyle, hint, pageFor, mend, floor, ink, emoji, wantsEmoji, versions, FONTS, ROUND, SPACE, fontUrl, script, flat };
})();
