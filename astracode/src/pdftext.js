// อ่านข้อความจากไฟล์ PDF โดยไม่พึ่งไลบรารี (Worker ไม่มี dependency) · ใช้กับเครื่องมือเปิดลิงก์: เฉลยข้อสอบ, เอกสารราชการ, งานวิจัย มักเป็น PDF
// รองรับ: stream แบบ FlateDecode, object stream (PDF 1.5+), ตาราง ToUnicode, /Differences · ไม่รองรับ: ไฟล์เข้ารหัส, ไฟล์สแกนเป็นรูป (คืนข้อความว่าง ให้ผู้เรียกไปทางสำรอง)
const L1 = new TextDecoder('latin1');
async function inflate(bytes) {
  const out = []; let n = 0;
  try {
    const rd = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; out.push(value); n += value.length; if (n > 40e6) break; }
  } catch { /* ท้าย stream มีไบต์เกิน: ใช้เท่าที่แตกได้ */ }
  const u = new Uint8Array(n); let o = 0; for (const c of out) { u.set(c, o); o += c.length; } return u;
}
function a85(bytes) {
  const s = L1.decode(bytes).replace(/\s+/g, ''), e = s.indexOf('~>'), t = (e < 0 ? s : s.slice(0, e)).replace(/^<~/, ''), out = [];
  for (let i = 0; i < t.length;) {
    if (t[i] === 'z') { out.push(0, 0, 0, 0); i++; continue; }
    const g = t.slice(i, i + 5); i += 5; let v = 0;
    for (let j = 0; j < 5; j++) v = v * 85 + (j < g.length ? g.charCodeAt(j) - 33 : 84);
    for (let j = 0; j < g.length - 1; j++) out.push(Math.floor(v / 2 ** (24 - 8 * j)) & 255);
  }
  return new Uint8Array(out);
}
// ตัดค่าที่สมดุลวงเล็บ เริ่มที่ตำแหน่ง i ของ s (<<…>> หรือ […])
function balanced(s, i) {
  const dict = s.startsWith('<<', i); let d = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === '(') { for (let p = 1; p && ++j < s.length;) { if (s[j] === '\\') j++; else if (s[j] === '(') p++; else if (s[j] === ')') p--; } continue; }
    if (dict) { if (s.startsWith('<<', j)) { d++; j++; } else if (s.startsWith('>>', j)) { d--; j++; if (!d) return s.slice(i, j + 1); } }
    else if (c === '[') d++; else if (c === ']' && !--d) return s.slice(i, j + 1);
  }
  return s.slice(i);
}
const hex16 = h => { let o = ''; for (let i = 0; i + 4 <= h.length; i += 4) o += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return o; };
const GLYPH = { space: ' ', period: '.', comma: ',', hyphen: '-', minus: '−', plus: '+', equal: '=', colon: ':', semicolon: ';', slash: '/', backslash: '\\', parenleft: '(', parenright: ')', bracketleft: '[', bracketright: ']', braceleft: '{', braceright: '}', question: '?', exclam: '!', quotesingle: "'", quotedbl: '"', quoteright: '’', quoteleft: '‘', quotedblleft: '“', quotedblright: '”', endash: '–', emdash: '—', percent: '%', ampersand: '&', asterisk: '*', asteriskmath: '∗', numbersign: '#', dollar: '$', at: '@', underscore: '_', less: '<', greater: '>', bar: '|', asciitilde: '~', asciicircum: '^', degree: '°', multiply: '×', divide: '÷', plusminus: '±', periodcentered: '·', bullet: '•', mu: 'μ', pi: 'π', ff: 'ff', fi: 'fi', fl: 'fl', ffi: 'ffi', ffl: 'ffl', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', epsilon1: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', theta1: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', nu: 'ν', xi: 'ξ', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', phi1: 'ϕ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', partialdiff: '∂', infinity: '∞', radical: '√', integral: '∫', summation: '∑', product: '∏', approxequal: '≈', notequal: '≠', lessequal: '≤', greaterequal: '≥', arrowright: '→', arrowleft: '←', proportional: '∝', similar: '∼', nabla: '∇', gradient: '∇', element: '∈', prime: '′', circlemultiply: '⊗', circleplus: '⊕', angbracketleft: '⟨', angbracketright: '⟩', equivalence: '≡', negationslash: '/', dotaccent: '˙', acute: '´', grave: '`', circumflex: 'ˆ', tilde: '˜', dieresis: '¨', macron: '¯', vector: '⃗' };
const glyph = n => n.length === 1 ? n : GLYPH[n] ?? (/^uni[0-9A-F]{4}/.test(n) ? hex16(n.slice(3, 7)) : /^u[0-9A-F]{4,6}$/.test(n) ? String.fromCodePoint(parseInt(n.slice(1), 16)) : '');

export async function pdfText(bytes, { max = 200000, pages = 80 } = {}) {
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  const txt = L1.decode(bytes);
  if (!txt.startsWith('%PDF', txt.indexOf('%PDF') < 1024 ? txt.indexOf('%PDF') : 0) || /\/Encrypt\s*(\d+\s+\d+\s+R|<<)/.test(txt)) return '';
  const objs = new Map(); // เลข object → { d: ข้อความของ object, s: ไบต์ดิบของ stream }
  const re = /(\d+)\s+\d+\s+obj\b/g; let m;
  while ((m = re.exec(txt))) {
    const start = re.lastIndex, mk = /stream\r?\n|endobj/g; mk.lastIndex = start; const k = mk.exec(txt);
    if (!k) break;
    if (k[0] === 'endobj') { objs.set(+m[1], { d: txt.slice(start, k.index) }); re.lastIndex = mk.lastIndex; continue; }
    const d = txt.slice(start, k.index), ds = mk.lastIndex, lm = /\/Length\s+(\d+)(\s+\d+\s+R)?/.exec(d);
    let len = lm ? +lm[1] : -1;
    if (lm?.[2]) { const r = new RegExp('(?:^|[\\s>])' + lm[1] + '\\s+0\\s+obj\\s+(\\d+)').exec(txt); len = r ? +r[1] : -1; }
    let end = len >= 0 && /^\s*endstream/.test(txt.slice(ds + len, ds + len + 12)) ? ds + len : txt.indexOf('endstream', ds);
    if (end < 0) end = txt.length;
    objs.set(+m[1], { d, s: bytes.subarray(ds, end) }); re.lastIndex = end;
  }
  const data = async o => {
    if (!o?.s) return new Uint8Array(0);
    const f = /\/Filter\s*(\[[^\]]*\]|\/\w+)/.exec(o.d)?.[1].match(/\/\w+/g) || []; let b = o.s;
    for (const x of f) { if (x === '/FlateDecode' || x === '/Fl') b = await inflate(b); else if (x === '/ASCII85Decode' || x === '/A85') b = a85(b); else return new Uint8Array(0); }
    return b;
  };
  for (const o of [...objs.values()]) if (o.s && /\/Type\s*\/ObjStm/.test(o.d)) {
    const t = L1.decode(await data(o)), first = +(/\/First\s+(\d+)/.exec(o.d)?.[1] || 0), head = t.slice(0, first).trim().split(/\s+/).map(Number);
    for (let i = 0; i + 1 < head.length; i += 2) if (!objs.has(head[i])) objs.set(head[i], { d: t.slice(first + head[i + 1], i + 3 < head.length ? first + head[i + 3] : undefined) });
  }
  // ค่าของ key ใน dict: ตามการอ้างอิง (N G R) ให้เอง · raw = คืนข้อความดิบโดยไม่ตาม
  const val = (d, key, raw) => {
    const k = new RegExp('/' + key + '(?![A-Za-z0-9_.#-])\\s*').exec(d || ''); if (!k) return '';
    const i = k.index + k[0].length, r = /^(\d+)\s+\d+\s+R/.exec(d.slice(i, i + 30));
    if (r) return raw ? r[0] : objs.get(+r[1])?.d.trim() || '';
    return d[i] === '[' || d.startsWith('<<', i) ? balanced(d, i) : /^\/?[^\s/<>[\]()]*/.exec(d.slice(i))[0];
  };
  const refs = s => [...String(s).matchAll(/(\d+)\s+\d+\s+R/g)].map(x => +x[1]);
  // เรียงหน้าตามต้นไม้ /Pages (Resources สืบทอดจากโหนดแม่ได้)
  const list = [], seen = new Set();
  const walk = (n, res, depth) => {
    const o = objs.get(n); if (!o || seen.has(n) || depth > 40 || list.length >= pages) return; seen.add(n);
    const r = val(o.d, 'Resources') || res;
    if (/\/Kids\b/.test(o.d)) for (const k of refs(val(o.d, 'Kids', true) || '')) walk(k, r, depth + 1);
    else list.push({ d: o.d, res: r });
  };
  const cat = [...objs.values()].find(o => /\/Type\s*\/Catalog\b/.test(o.d)), root = cat && refs(val(cat.d, 'Pages', true))[0];
  if (root != null) walk(root, '', 0);
  if (!list.length) for (const o of objs.values()) if (/\/Type\s*\/Page(?![A-Za-z])/.test(o.d) && list.length < pages) list.push({ d: o.d, res: val(o.d, 'Resources') });
  const fontCache = new Map();
  const font = async n => {
    if (fontCache.has(n)) return fontCache.get(n);
    const fd = objs.get(n)?.d || ''; let dec;
    const wa = (val(fd, 'Widths') || '').match(/[\d.]+/g)?.map(Number), fc = +(/\/FirstChar\s+(\d+)/.exec(fd)?.[1] || 0);
    const wid = s => { let t = 0; for (let i = 0; i < s.length; i++) t += wa?.[s.charCodeAt(i) - fc] ?? 500; return t / 1000; }; // ความกว้างข้อความ หน่วย = เท่าของขนาดอักษร
    const tu = refs(val(fd, 'ToUnicode', true))[0];
    if (tu != null) {
      const cm = L1.decode(await data(objs.get(tu))), map = new Map();
      const w = (/begincodespacerange\s*<([0-9a-f]+)>/i.exec(cm)?.[1].length || 2) / 2;
      for (const b of cm.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const p of b[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]*)>/gi)) map.set(parseInt(p[1], 16), hex16(p[2]));
      for (const b of cm.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) for (const p of b[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*(?:<([0-9a-f]*)>|\[([^\]]*)\])/gi)) {
        const a = parseInt(p[1], 16), z = Math.min(parseInt(p[2], 16), a + 65535);
        if (p[4] != null) { const arr = [...p[4].matchAll(/<([0-9a-f]*)>/gi)]; for (let c = a; c <= z && c - a < arr.length; c++) map.set(c, hex16(arr[c - a][1])); }
        else { const base = hex16(p[3]); for (let c = a; c <= z; c++) map.set(c, base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + c - a)); }
      }
      dec = s => { let o = ''; for (let i = 0; i + w <= s.length; i += w) { let c = 0; for (let j = 0; j < w; j++) c = c * 256 + s.charCodeAt(i + j); o += map.get(c) ?? (w === 1 && c >= 32 && c < 127 ? s[i] : ''); } return o; };
    } else if (/\/Subtype\s*\/Type0\b/.test(fd)) dec = () => ''; // ฟอนต์ 2 ไบต์ที่ไม่มีตารางแปลง: ถอดไม่ได้
    else {
      const map = new Map([[11, 'ff'], [12, 'fi'], [13, 'fl'], [14, 'ffi'], [15, 'ffl']]), df = /\/Differences\s*\[([^\]]*)\]/.exec(val(fd, 'Encoding'));
      if (df) { let c = 0; for (const t of df[1].matchAll(/\/([^\s/[\]]+)|(\d+)/g)) { if (t[2]) c = +t[2]; else map.set(c++, glyph(t[1])); } }
      dec = s => { let o = ''; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); o += map.get(c) ?? (c >= 32 && c !== 127 ? s[i] : ''); } return o; };
    }
    dec.wid = wid; dec.sure = !!wa;
    fontCache.set(n, dec); return dec;
  };
  const out = []; let total = 0;
  for (let p = 0; p < list.length && total < max; p++) {
    const pg = list[p], fonts = {};
    for (const f of (val(pg.res, 'Font') || '').matchAll(/\/([^\s/<>[\]()]+)\s+(\d+)\s+\d+\s+R/g)) fonts[f[1]] = await font(+f[2]);
    let cr = refs(val(pg.d, 'Contents', true));
    if (cr.length === 1 && !objs.get(cr[0])?.s) cr = refs(objs.get(cr[0])?.d || '');
    let s = ''; for (const c of cr.slice(0, 50)) s += L1.decode(await data(objs.get(c))) + '\n';
    const t = pageText(s, fonts);
    if (t) { out.push(`[page ${p + 1}]\n${t}`); total += t.length; }
  }
  return out.join('\n\n').slice(0, max);
}

// แปลคำสั่งวาดข้อความของหน้า (Tj, TJ, ', ") เป็นข้อความ · ขึ้นบรรทัดใหม่เมื่อเลื่อนแนวตั้งเกินราว 0.7 ของขนาดอักษร (ตัวยก/ตัวห้อยไม่นับ)
function pageText(s, fonts) {
  const out = [], st = []; let dec = null, size = 10, y = null, i = 0, run = 0; const n = s.length; // run = ความกว้างข้อความที่วาดไปแล้วนับจากจุดตั้งต้นของบรรทัด
  const show = v => { if (typeof v === 'string') { out.push(dec ? dec(v) : v.replace(/[^\x20-\x7e]/g, '')); run += (dec?.wid ? dec.wid(v) : v.length * 0.5) * size; } };
  const brk = dy => out.push(Math.abs(dy) > 0.7 * size ? '\n' : ' ');
  while (i < n) {
    const c = s[i];
    if (c <= ' ') { i++; continue; }
    if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    if (c === '(') {
      let o = '', d = 1; i++;
      for (; i < n && d; i++) {
        const ch = s[i];
        if (ch === '\\') {
          const e = s[++i];
          if (e >= '0' && e <= '7') { let oc = e; while (oc.length < 3 && s[i + 1] >= '0' && s[i + 1] <= '7') oc += s[++i]; o += String.fromCharCode(parseInt(oc, 8) & 255); }
          else if (e === '\r') { if (s[i + 1] === '\n') i++; } else if (e !== '\n') o += { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[e] ?? e;
        } else if (ch === '(') { d++; o += ch; } else if (ch === ')') { if (--d) o += ch; } else o += ch;
      }
      st.push(o); continue;
    }
    if (c === '<') {
      if (s[i + 1] === '<') { const b = balanced(s, i); i += b.length; st.push(null); continue; }
      const e = s.indexOf('>', i), h = s.slice(i + 1, e < 0 ? n : e).replace(/\s+/g, ''); let o = '';
      for (let j = 0; j < h.length; j += 2) o += String.fromCharCode(parseInt((h.slice(j, j + 2) + '0').slice(0, 2), 16));
      st.push(o); i = e < 0 ? n : e + 1; continue;
    }
    if (c === '[') { st.push(st); i++; continue; }
    if (c === ']') { const a = []; let v; while (st.length && (v = st.pop()) !== st) a.unshift(v); st.push(a); i++; continue; }
    if (c === '>' || c === ')' || c === '{' || c === '}') { i++; continue; }
    let j = i + 1; while (j < n && !/[\s()<>[\]/%]/.test(s[j])) j++;
    const w = s.slice(i, j); i = j;
    if (c === '/') { st.push({ name: w.slice(1) }); continue; }
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) { st.push(+w); continue; }
    const a = st.splice(0);
    if (w === 'Tf') { dec = fonts[a.at(-2)?.name] || null; size = Math.abs(+a.at(-1)) || size; }
    else if (w === 'Td' || w === 'TD') { if (a[1]) brk(a[1]); else if (a[0] - run > (dec?.sure ? 0.15 : 0.35) * size) out.push(' '); run = 0; } // เลื่อนแนวนอน: เว้นวรรคเฉพาะเมื่อมีช่องว่างจริงหลังข้อความก่อนหน้า (บางโปรแกรมวางทีละท่อนของคำ)
    else if (w === 'Tm') { const ny = +a[5], sc = Math.abs(+a[3]) || 1; if (y != null) out.push(Math.abs(ny - y) > 0.7 * size * sc ? '\n' : ' '); y = ny; run = 0; }
    else if (w === 'T*') { out.push('\n'); run = 0; }
    else if (w === 'Tj') show(a.at(-1));
    else if (w === "'" || w === '"') { out.push('\n'); show(a.at(-1)); }
    else if (w === 'TJ') { for (const el of Array.isArray(a.at(-1)) ? a.at(-1) : []) { if (typeof el === 'number') { if (el < -180) out.push(' '); } else show(el); } }
    else if (w === 'ET') out.push(' ');
    else if (w === 'ID') { const e = /\sEI(?=\s)/g; e.lastIndex = i; i = e.exec(s) ? e.lastIndex : n; }
  }
  return out.join('').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
