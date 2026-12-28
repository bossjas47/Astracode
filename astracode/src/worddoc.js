// แก้ไฟล์ Word ของผู้ใช้แบบ "ติดตามการแก้ไข" (Track Changes) พร้อมความเห็น ลงในไฟล์เดิมตัวจริง
// ผู้ใช้เปิดใน Word แล้วกดยอมรับหรือปฏิเสธทีละจุดได้ · รูปแบบเดิม รูป เชิงอรรถ และสารบัญไม่ถูกแตะ
// ทุกครั้งเปิดไฟล์ที่ทำเสร็จมาตรวจ: ปฏิเสธทั้งหมดต้องได้ข้อความเดิมทุกย่อหน้า ยอมรับทั้งหมดต้องได้ข้อความตามที่สั่ง ไม่ตรง = ไม่ส่งไฟล์
import { partText, readZip, setPart, writeZip } from './zipkit.js';

export const AUTHOR = 'Kyber';
const DOC = 'word/document.xml', MAX_CHANGES = 400;

// ---------- XML: อ่านเป็นต้นไม้แล้วเขียนกลับได้ตัวเดิมทุกตัว ----------
const TOK = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\/?[^\s/>]+(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/g;
export function parseXml(s) {
  const root = { n: '', a: '', k: [] }, up = [root];
  for (const [t] of s.matchAll(TOK)) {
    if (t[0] !== '<' || t[1] === '!' || t[1] === '?') { up[up.length - 1].k.push({ x: t }); continue; }
    if (t[1] === '/') { if (up.length > 1) up.pop(); continue; }
    const m = /^<([^\s/>]+)([\s\S]*?)(\/?)>$/.exec(t), node = { n: m[1], a: m[2], k: [], ...(m[3] ? { e: 1 } : {}) }; up[up.length - 1].k.push(node); if (!m[3]) up.push(node);
  }
  return root;
}
export const xml = x => x.x != null ? x.x : !x.n ? x.k.map(xml).join('') : x.k.length || !x.e ? `<${x.n}${x.a}>${x.k.map(xml).join('')}</${x.n}>` : `<${x.n}${x.a}/>`;
const el = (n, a = '', k = []) => ({ n, a, k, ...(k.length ? {} : { e: 1 }) }), copy = x => x.x != null ? { x: x.x } : { ...x, k: x.k.map(copy) }, kid = (x, n) => x?.k.find(c => c.n === n), attr = (x, n) => new RegExp(`(?:^|\\s)${n}\\s*=\\s*["']([^"']*)["']`).exec(x?.a || '')?.[1];
const un = s => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|amp|quot|apos));/gi, (_, h, d, n) => n ? { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[n.toLowerCase()] : String.fromCodePoint(h ? parseInt(h, 16) : +d));
// eslint-disable-next-line no-control-regex
const esc = s => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- ข้อความในย่อหน้า ----------
const WRAP = new Set(['w:ins', 'w:hyperlink', 'w:smartTag', 'w:fldSimple', 'w:sdt', 'w:sdtContent', 'w:moveTo', 'w:customXml', 'w:dir', 'w:bdo']), GONE = new Set(['w:del', 'w:moveFrom']), SOFT = new Set(['w:rPr', 'w:lastRenderedPageBreak', 'w:softHyphen']);
/** ข้อความของชิ้นหนึ่งใน run · null = ของที่ไม่ใช่ข้อความ (รูป เชิงอรรถ ช่องคำนวณ) ห้ามลบ */
const bit = c => c.x != null ? '' : c.n === 'w:t' || c.n === 'w:delText' ? un(c.k.map(t => t.x || '').join('')) : c.n === 'w:tab' ? '\t' : c.n === 'w:cr' || c.n === 'w:br' && !/page|column/.test(attr(c, 'w:type') || '') ? '\n' : c.n === 'w:noBreakHyphen' ? '-' : SOFT.has(c.n) ? '' : null;
const runText = r => r.k.map(c => bit(c) || '').join('');
const ours = (x, at) => attr(x, 'w:author') === AUTHOR && (!at || attr(x, 'w:date') === at);
/** run ของย่อหน้าตามลำดับที่ตาเห็น · view: now = ตามไฟล์ · old = เหมือนปฏิเสธของเรา · new = เหมือนยอมรับของเรา */
function runsOf(p, view = 'now', at = '') {
  const out = []; let i = 0;
  const go = (node, up) => { for (const c of node.k) { if (c.n === 'w:r') { const t = runText(c); out.push({ r: c, in: node, up, s: i, e: i += t.length, t }); } else if (GONE.has(c.n)) { if (view === 'old' && ours(c, at)) go(c, [...up, node]); } else if (WRAP.has(c.n) && !(c.n === 'w:ins' && view === 'old' && ours(c, at))) go(c, [...up, node]); } };
  go(p, []); return out;
}
const textOf = (p, view, at) => runsOf(p, view, at).map(r => r.t).join('');
const mark = (p, n, at) => { const m = kid(kid(kid(p, 'w:pPr'), 'w:rPr'), n); return !!m && ours(m, at); };

/** ย่อหน้าทั้งเอกสารตามลำดับ (ในตารางด้วย · ไม่เข้าไปในกล่องข้อความ) */
export function paras(doc) {
  const body = kid(doc.k.find(c => c.n === 'w:document'), 'w:body'), out = []; let tables = 0; if (!body) throw new Error('this is not a Word document');
  const go = (node, place) => { for (const c of node.k) { if (c.n === 'w:p') out.push({ p: c, in: node, place }); else if (c.n === 'w:tbl') { const t = ++tables; let r = 0; for (const tr of rows(c)) { r++; let q = 0; for (const tc of cells(tr)) go(tc, `table ${t} row ${r} column ${++q}`); } } else if (['w:sdt', 'w:sdtContent', 'w:customXml', 'w:ins', 'w:moveTo'].includes(c.n)) go(c, place); } };
  const under = (x, n) => x.k.flatMap(c => c.n === n ? [c] : ['w:sdt', 'w:sdtContent', 'w:customXml'].includes(c.n) ? under(c, n) : []), rows = t => under(t, 'w:tr'), cells = r => under(r, 'w:tc');
  go(body, ''); return out;
}

// ---------- หาข้อความที่สั่ง ----------
/** ตัวอักษรที่ตาเห็นเหมือนกันถือว่าตรงกัน (ช่องว่างหลายแบบ อัญประกาศโค้ง สระอำแยกตัว) · คืนตำแหน่งในข้อความจริง */
function loose(s) {
  let t = ''; const at = []; for (let i = 0; i < s.length; i++) { let c = s[i]; if (/[\u200b-\u200d\u2060\ufeff\u00ad]/.test(c)) continue; if (c === '\u0e4d' && s[i + 1] === '\u0e32') { t += '\u0e33'; at.push(i++); continue; } c = /\s/.test(c) ? ' ' : /[\u201c\u201d\u201e]/.test(c) ? '"' : /[\u2018\u2019]/.test(c) ? "'" : /[\u2010-\u2014]/.test(c) ? '-' : c; if (c === ' ' && t.endsWith(' ')) continue; t += c; at.push(i); }
  return { t, at };
}
export function places(text, find) {
  const a = loose(text), b = loose(find).t.trim(), out = []; if (!b) return out; for (let i = a.t.indexOf(b); i >= 0; i = a.t.indexOf(b, i + b.length)) { const last = a.at[i + b.length - 1]; out.push([a.at[i], last + (text[last] === '\u0e4d' ? 2 : 1)]); } return out;
}

// ---------- ต่างกันตรงไหนบ้าง ----------
let seg; const words = s => { seg ||= new Intl.Segmenter('th', { granularity: 'word' }); return Array.from(seg.segment(s), x => x.segment); };
/** [{ s, e, t }] = ช่วงในข้อความเดิมที่ถูกแทนด้วย t · ระดับคำ ช่วงที่ติดกันแทบทั้งประโยครวมเป็นก้อนเดียวให้อ่านออก */
export function hunks(a, b) {
  const x = words(a), y = words(b); let n = 0, m = 0; while (n < x.length && n < y.length && x[n] === y[n]) n++; while (m < x.length - n && m < y.length - n && x[x.length - 1 - m] === y[y.length - 1 - m]) m++;
  const X = x.slice(n, x.length - m), Y = y.slice(n, y.length - m), base = x.slice(0, n).join('').length; if (!X.length && !Y.length) return []; if (X.length * Y.length > 4e6) return [{ s: base, e: base + X.join('').length, t: Y.join('') }];
  const L = Array.from({ length: X.length + 1 }, () => new Uint16Array(Y.length + 1)); for (let i = X.length - 1; i >= 0; i--) for (let j = Y.length - 1; j >= 0; j--) L[i][j] = X[i] === Y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let out = [], i = 0, j = 0, at = base, d = null; while (i < X.length || j < Y.length) { if (i < X.length && j < Y.length && X[i] === Y[j]) { d = null; at += X[i++].length; j++; continue; } if (!d) out.push(d = { s: at, e: at, t: '' }); if (j >= Y.length || i < X.length && L[i + 1][j] >= L[i][j + 1]) { at += X[i++].length; d.e = at; } else d.t += Y[j++]; }
  for (let again = true; again;) { again = false; out = out.reduce((l, h) => { const p = l[l.length - 1], gap = p ? a.slice(p.e, h.s) : ''; if (p && (!gap.trim() || gap.length <= Math.max(p.e - p.s, p.t.length) && gap.length <= Math.max(h.e - h.s, h.t.length))) { p.t += gap + h.t; p.e = h.e; again = true; } else l.push({ ...h }); return l; }, []); }
  return out;
}

// ---------- แก้ ----------
const T = (n, s) => el(n, /^\s|\s$|\s{2}/.test(s) || n === 'w:delText' ? ' xml:space="preserve"' : '', [{ x: esc(s) }]);
const bits = s => s.split(/([\t\n])/).filter(Boolean).map(t => t === '\t' ? el('w:tab') : t === '\n' ? el('w:br') : T('w:t', t));
const rprOf = r => { const x = r && kid(r, 'w:rPr'); if (!x) return []; const c = copy(x); c.k = c.k.filter(k => !['w:rPrChange', 'w:ins', 'w:del'].includes(k.n)); return c.k.length ? [c] : []; };
const swap = (list, node, by) => list.splice(list.indexOf(node), 1, ...by);

class Editor {
  constructor(at, id) { this.at = at; this.id = id; this.stamp = () => ` w:id="${++this.id}" w:author="${AUTHOR}" w:date="${at}"`; }
  /** แยกของที่ไม่ใช่ข้อความ (รูป เชิงอรรถ) ออกเป็น run ของตัวเอง จะได้ไม่ถูกลบไปกับข้อความ */
  tidy(p) {
    for (const { r, in: node } of runsOf(p)) { const own = r.k.filter(c => c.n !== 'w:rPr'); if (!own.some(c => c.n && bit(c) === null) || !own.some(c => bit(c))) continue; const groups = []; for (const c of own) { const hard = c.n ? bit(c) === null : null, g = groups[groups.length - 1]; if (g && (hard === null || g.hard === hard)) g.k.push(c); else groups.push({ hard: !!hard, k: [c] }); } swap(node.k, r, groups.map(g => el('w:r', r.a, [...rprOf(r), ...g.k]))); }
  }
  /** ตัด run ที่คร่อมตำแหน่ง i ให้ขาดตรงนั้น */
  cut(p, i) {
    const x = runsOf(p).find(q => q.s < i && q.e > i); if (!x) return; const a = [], b = []; let at = x.s; for (const c of x.r.k) { if (c.n === 'w:rPr') continue; const t = bit(c) || ''; if (at + t.length <= i && (t || at < i)) a.push(c); else if (at >= i) b.push(c); else { a.push(T(c.n, t.slice(0, i - at))); b.push(T(c.n, t.slice(i - at))); } at += t.length; }
    swap(x.in.k, x.r, [el('w:r', x.r.a, [...rprOf(x.r), ...a]), el('w:r', x.r.a, [...rprOf(x.r), ...b])]);
  }
  run(text, rpr) { return el('w:r', '', [...rpr.map(copy), ...bits(text)]); }
  /** วาง node ถัดจาก run นี้ · อยู่ในข้อความที่คนอื่นเพิ่มไว้ (w:ins) = ผ่ากล่องนั้นออกเป็นสอง · ท้ายลิงก์ = วางนอกลิงก์ */
  after(x, node, end) {
    let box = x.in, up = x.up, c = x.r; const last = () => box.k.slice(box.k.indexOf(c) + 1).every(q => q.n !== 'w:r');
    while (up.length && (box.n === 'w:ins' || box.n === 'w:moveTo' || end && box.n === 'w:hyperlink' && last())) { const parent = up[up.length - 1], i = box.k.indexOf(c), rest = box.k.splice(i + 1); if (rest.length) parent.k.splice(parent.k.indexOf(box) + 1, 0, { n: box.n, a: box.n === 'w:hyperlink' ? box.a : box.a.replace(/w:id="[^"]*"/, () => `w:id="${++this.id}"`), k: rest }); c = box; box = parent; up = up.slice(0, -1); }
    box.k.splice(box.k.indexOf(c) + 1, 0, node);
  }
  /** แทนช่วง [s,e) ด้วย text · คืน node ที่เกิดใหม่ (ไว้ผูกความเห็น) */
  replace(p, s, e, text) {
    this.cut(p, e); this.cut(p, s); const all = runsOf(p), hit = all.filter(q => q.t && q.s >= s && q.e <= e), made = [];
    const before = all.filter(q => q.t && q.e <= s).pop(), next = all.find(q => q.t && q.s >= s), src = hit[0] || (before && !(before.in.n === 'w:hyperlink' && next && next.in !== before.in) ? before : next || before);
    let last = null; for (const q of hit) { const d = copy(q.r); d.k = d.k.map(c => c.n === 'w:t' ? T('w:delText', bit(c)) : c); const i = q.in.k.indexOf(q.r), prev = q.in.k[i - 1]; if (prev && made.includes(prev)) { prev.k.push(d); q.in.k.splice(i, 1); } else { const w = el('w:del', this.stamp(), [d]); q.in.k[i] = w; made.push(w); } last = { ...q, r: made[made.length - 1] }; }
    if (text) {
      const ins = el('w:ins', this.stamp(), [this.run(text, rprOf(src?.r))]); made.push(ins);
      if (last) this.after(last, ins, false); else if (before) this.after(before, ins, true); else if (next) { let c = next.r, box = next.in, up = next.up; while (up.length) { c = box; box = up[up.length - 1]; up = up.slice(0, -1); } box.k.splice(box.k.indexOf(c), 0, ins); } else p.k.push(ins), delete p.e;
    }
    return made;
  }
  markPara(p, n) { let pp = kid(p, 'w:pPr'); if (!pp) { pp = el('w:pPr', '', []); p.k.unshift(pp); delete p.e; } let rp = kid(pp, 'w:rPr'); if (!rp) { rp = el('w:rPr'); const i = pp.k.findIndex(c => c.n === 'w:sectPr' || c.n === 'w:pPrChange'); pp.k.splice(i < 0 ? pp.k.length : i, 0, rp); } delete pp.e; delete rp.e; rp.k.unshift(el(n, this.stamp())); }
  newPara(text, like) {
    const pp = like && kid(like, 'w:pPr') ? copy(kid(like, 'w:pPr')) : null, src = like && runsOf(like).find(q => q.t.trim())?.r; if (pp) { pp.k = pp.k.filter(c => !['w:sectPr', 'w:pPrChange'].includes(c.n)); const rp = kid(pp, 'w:rPr'); if (rp) rp.k = rp.k.filter(c => !['w:ins', 'w:del', 'w:rPrChange', 'w:moveFrom', 'w:moveTo'].includes(c.n)); }
    const p = el('w:p', '', pp ? [pp] : []); this.markPara(p, 'w:ins'); if (text) p.k.push(el('w:ins', this.stamp(), [this.run(text, rprOf(src))])); return p;
  }
}

const isHead = (p, styles) => { const s = attr(kid(kid(p, 'w:pPr'), 'w:pStyle'), 'w:val') || ''; const n = styles.get(s) || s; return /^(heading|title|subtitle|toc)\b|^(Heading|Title|TOC)/i.test(n) ? n : ''; };
const styleNames = text => new Map([...text.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>[\s\S]*?<w:name w:val="([^"]+)"/g)].map(m => [m[1], un(m[2])]));
const cut = (s, n) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
const grams = s => { const t = loose(s).t.toLowerCase(), g = new Set(); for (let i = 0; i < t.length - 2; i++) g.add(t.slice(i, i + 3)); return g; };
const nearest = (texts, find) => { const f = grams(find); let best = -1, top = 0; if (f.size) texts.forEach((t, i) => { if (!t) return; let n = 0; const g = grams(t); for (const x of f) if (g.has(x)) n++; const v = n / f.size; if (v > top) { top = v; best = i; } }); return top > 0.35 ? best : -1; };

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments', NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
async function putComments(zip, list, at) {
  const rels = 'word/_rels/document.xml.rels', R = await partText(zip.get(rels)), target = new RegExp(`Type="${REL}"[^>]*Target="([^"]+)"|Target="([^"]+)"[^>]*Type="${REL}"`).exec(R), name = target ? 'word/' + (target[1] || target[2]).replace(/^\/?word\//, '') : 'word/comments.xml';
  const C = zip.has(name) ? await partText(zip.get(name)) : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:comments xmlns:w="${NS}"></w:comments>`, body = list.map(c => `<w:comment w:id="${c.id}" w:author="${AUTHOR}" w:date="${at}" w:initials="K">${c.text.split(/\n+/).map(t => `<w:p><w:r><w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p>`).join('')}</w:comment>`).join('');
  await setPart(zip, name, /<w:comments\b[^>]*\/>/.test(C) ? C.replace(/<w:comments\b([^>]*)\/>/, (_, a) => `<w:comments${a}>${body}</w:comments>`) : C.replace(/<\/w:comments>\s*$/, () => body + '</w:comments>'));
  if (!target) { await setPart(zip, rels, R ? R.replace(/<\/Relationships>\s*$/, `<Relationship Id="rIdKyberC" Type="${REL}" Target="comments.xml"/></Relationships>`) : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdKyberC" Type="${REL}" Target="comments.xml"/></Relationships>`); }
  const types = await partText(zip.get('[Content_Types].xml')); if (!types.includes(`PartName="/${name}"`)) await setPart(zip, '[Content_Types].xml', types.replace(/<\/Types>\s*$/, `<Override PartName="/${name}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/></Types>`));
}

/** เปิดไฟล์ → รายการย่อหน้า */
export async function openWord(u8) {
  const zip = readZip(u8), doc = parseXml(await partText(zip.get(DOC))), P = paras(doc), styles = styleNames(await partText(zip.get('word/styles.xml'))), set = await partText(zip.get('word/settings.xml'));
  const list = P.map((x, i) => ({ ...x, i, text: textOf(x.p), head: isHead(x.p, styles), item: !!kid(kid(x.p, 'w:pPr'), 'w:numPr') }));
  return { zip, doc, list, locked: /<w:documentProtection\b[^>]*w:enforcement="(?:1|true|on)"/.test(set), signed: [...zip.keys()].some(n => n.startsWith('_xmlsignatures/')), boxes: (xml(doc).match(/<w:txbxContent\b/g) || []).length > 0, theirs: runsOfOthers(doc) };
}
const runsOfOthers = doc => (xml(doc).match(/<w:(?:ins|del)\b[^>]*w:author=/g) || []).length;

/** ลงมือแก้ · changes = [{ find|p, replace, comment, all, delete, insert }] · คืนไฟล์ใหม่กับผลทีละข้อ */
export async function editWord(u8, changes, now = Date.now()) {
  const W = await openWord(u8), { doc, list } = W, raw = await partText(W.zip.get(DOC)), stamp = t => { const s = new Date(t).toISOString().slice(0, 19) + 'Z'; return raw.includes(`w:date="${s}"`) ? stamp(+t + 1000) : s; }, at = stamp(+now), /* เวลาของรอบนี้ต้องไม่ซ้ำกับรอบก่อนในไฟล์ (ใช้แยกว่าจุดไหนแก้รอบนี้) */ top = Math.max(0, ...[...raw.matchAll(/\bw:id="(\d{1,9})"/g)].map(m => +m[1]), ...[...(await partText(W.zip.get('word/comments.xml'))).matchAll(/\bw:id="(\d{1,9})"/g)].map(m => +m[1])), E = new Editor(at, top);
  const want = list.map(x => x.text), jobs = new Map(), add = [], notes = [], res = changes.slice(0, MAX_CHANGES).map((c, i) => ({ n: i + 1, c, ok: false, why: '', where: '', did: [] })), dead = new Set();
  const job = i => { if (!jobs.has(i)) jobs.set(i, []); return jobs.get(i); }, name = i => `[${i + 1}]${list[i].place ? ' ' + list[i].place : ''}`, free = (i, s, e) => !dead.has(i) && !job(i).some(h => s < h.e && e > h.s || s === h.s && e === h.e || s === e && s > h.s && s < h.e || h.s === h.e && h.s > s && h.s < e);
  for (const r of res) {
    const c = r.c || {}, no = +c.p > 0 ? Math.round(+c.p) - 1 : null, find = typeof c.find === 'string' ? c.find : '', say = String(c.comment || '').trim().slice(0, 2000), text = typeof c.replace === 'string' ? c.replace.replace(/\r/g, '') : null, more = typeof c.insert === 'string' ? c.insert.replace(/\r/g, '') : null;
    if (no != null && !list[no]) { r.why = `there is no paragraph ${no + 1} (the document has ${list.length})`; continue; } if (!find.trim() && no == null) { r.why = 'give "find" (the exact words in the document) or "p" (paragraph number)'; continue; } if (text == null && more == null && !c.delete && !say) { r.why = 'nothing to do: give replace, insert, delete or comment'; continue; }
    let spots = []; if (find.trim()) { (no != null ? [no] : list.keys()).forEach(i => { for (const [s, e] of places(list[i].text, find)) spots.push({ i, s, e }); }); } else spots = [{ i: no, s: 0, e: list[no].text.length, whole: true }];
    if (!spots.length) { const k = no ?? nearest(want, find); r.why = `these words are not in ${no != null ? `paragraph ${no + 1}` : 'one paragraph of the document'}: "${cut(find, 90)}"${k >= 0 ? `. Closest is ${name(k)}: "${cut(list[k].text, 260)}"` : ''}`; continue; }
    if (more == null && !c.delete && spots.length > 1 && !c.all) { const inP = [...new Set(spots.map(s => s.i))]; r.why = `these words occur ${spots.length} times: ${inP.slice(0, 8).map(i => `${name(i)} "${cut(list[i].text, 90)}"`).join(' · ')}. Give more of the words around it, or p, or all: true`; continue; }
    if ((more != null || c.delete) && new Set(spots.map(s => s.i)).size > 1) { r.why = `these words are in ${new Set(spots.map(s => s.i)).size} paragraphs (${[...new Set(spots.map(s => s.i))].slice(0, 8).map(name).join(', ')}). Give p`; continue; }
    if (more != null) { const i = spots[0].i, L = more.split(/\n+/).map(s => s.trimEnd()).filter(s => s.trim()); if (!L.length) { r.why = 'insert is empty'; continue; } add.push({ r, i, lines: L, say, like: +c.like > 0 && list[Math.round(+c.like) - 1] ? Math.round(+c.like) - 1 : null }); r.ok = true; r.where = 'after ' + name(i); r.did.push({ a: '', b: L.join(' / ') }); continue; }
    if (c.delete) { const i = spots[0].i; if (job(i).length || dead.has(i)) { r.why = `${name(i)} is already changed by another point of this call`; jobs.get(i)?.length || jobs.delete(i); continue; } jobs.delete(i); dead.add(i); r.ok = true; r.where = name(i); r.did.push({ a: list[i].text, b: '' }); r.del = i; r.say = say; continue; }
    const put = [], clash = []; for (const s of spots) { const old = list[s.i].text.slice(s.s, s.e); if (text == null) { if (s.whole) { notes.push({ i: s.i, say, whole: true }); put.push(s); r.did.push({ a: '', b: '' }); } else if (free(s.i, s.s, s.e)) { job(s.i).push({ s: s.s, e: s.e, note: say }); put.push(s); r.did.push({ a: '', b: '', on: old }); } else clash.push(s); continue; }
      if (!free(s.i, s.s, s.e)) { clash.push(s); continue; } const lead = s.whole ? '' : old.slice(0, old.length - old.trimStart().length), H = hunks(old, lead + (s.whole ? text : text.trim() || '')); if (!H.length) { r.same = true; continue; } job(s.i).push({ s: s.s, e: s.e, H, note: say && !r.noted ? say : '', key: r }); r.noted = !!say; put.push(s); r.did.push({ a: old, b: text.trim() }); }
    r.where = [...new Set(put.map(s => name(s.i)))].slice(0, 12).join(', ') + (new Set(put.map(s => s.i)).size > 12 ? ' …' : ''); r.ok = put.length > 0 && !clash.length; r.times = put.length; if (clash.length) r.why = `${clash.length} place(s) overlap another point of this call (${[...new Set(clash.map(s => name(s.i)))].slice(0, 5).join(', ')}): put both into one change`; else if (!put.length) r.why = r.same ? 'the new words are the same as the old ones' : 'nothing changed';
  }
  const ids = [], pin = (p, nodes, say) => { const has = (x, n) => x === n || x.k?.some(c => has(c, n)), at2 = nodes.map(n => p.k.findIndex(c => has(c, n))).filter(i => i >= 0); if (!at2.length) return; const id = ++E.id; ids.push({ id, text: say }); p.k.splice(Math.max(...at2) + 1, 0, el('w:commentRangeEnd', ` w:id="${id}"`), el('w:r', '', [el('w:commentReference', ` w:id="${id}"`)])); p.k.splice(Math.min(...at2), 0, el('w:commentRangeStart', ` w:id="${id}"`)); };
  for (const [i, L] of jobs) {
    if (!L.length) continue; const p = list[i].p; E.tidy(p); let t = list[i].text; const pins = [];
    for (const h of L.sort((a, b) => b.s - a.s || b.e - a.e)) { const nodes = []; if (h.H) for (const q of [...h.H].reverse()) { nodes.unshift(...E.replace(p, h.s + q.s, h.s + q.e, q.t)); t = t.slice(0, h.s + q.s) + q.t + t.slice(h.s + q.e); } else { E.cut(p, h.e); E.cut(p, h.s); nodes.push(...runsOf(p).filter(q => q.t && q.s >= h.s && q.e <= h.e).map(q => q.r)); } if (h.note) pins.push([nodes, h.note]); }
    for (const [nodes, say] of pins) pin(p, nodes, say); want[i] = t;
  }
  for (const n of notes) { const p = list[n.i].p, body = p.k.filter(c => c.n && c.n !== 'w:pPr'); if (body.length) pin(p, body, n.say); }
  const gone = new Set(); for (const r of res) if (r.del != null) { const x = list[r.del], p = x.p; E.tidy(p); const made = x.text ? E.replace(p, 0, x.text.length, '') : []; want[r.del] = ''; const only = x.in.n === 'w:tc' && x.in.k.filter(c => c.n === 'w:p').length < 2, kept = runsOf(p).some(q => q.r.k.some(c => c.n && bit(c) === null)); if (!only && !kept && !kid(kid(p, 'w:pPr'), 'w:sectPr')) { E.markPara(p, 'w:del'); gone.add(r.del); } if (kept) r.note = 'the picture, footnote or field in it stays'; if (r.say && made.length) pin(p, made, r.say); }
  const born = new Map(); for (const a of add) { const base = list[a.i], next = list[a.i + 1], like = a.like != null ? list[a.like] : base.head && next && !next.head && next.in === base.in ? next : base, new2 = a.lines.map(t => E.newPara(t, like.p)), after = born.get(a.i)?.nodes.at(-1) || base.p; base.in.k.splice(base.in.k.indexOf(after) + 1, 0, ...new2); born.set(a.i, { nodes: [...(born.get(a.i)?.nodes || []), ...new2], lines: [...(born.get(a.i)?.lines || []), ...a.lines] }); if (a.say) pin(new2[0], new2[0].k.filter(c => c.n === 'w:ins'), a.say); }
  if (!res.some(r => r.ok)) return { W, res, file: null };
  await setPart(W.zip, DOC, xml(doc)); if (ids.length) await putComments(W.zip, ids, at); const file = writeZip(W.zip);
  // ---------- ตรวจจากไฟล์ที่ทำเสร็จ ----------
  const back = parseXml(await partText(readZip(file).get(DOC))), B = paras(back), oldT = B.filter(x => !mark(x.p, 'w:ins', at)).map(x => textOf(x.p, 'old', at)), newT = B.filter(x => !mark(x.p, 'w:del', at)).map(x => textOf(x.p, 'new', at)), wish = list.flatMap((x, i) => [...(gone.has(i) ? [] : [want[i]]), ...(born.get(i)?.lines || [])]);
  const same = (a, b) => a.length === b.length && a.every((t, i) => t === b[i]); if (!same(oldT, list.map(x => x.text))) throw new Error('check failed: rejecting every change would not give back the original text'); if (!same(newT, wish)) throw new Error('check failed: accepting every change would not give the text that was asked for');
  return { W, res, file, comments: ids.length, count: (xml(back).match(new RegExp(`<w:(?:ins|del)\\b[^>]*w:date="${at}"`, 'g')) || []).length };
}

// ---------- เครื่องมือ ----------
const b64in = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), b64out = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
export async function editWordTool(a, ctx) {
  const bad = m => ({ ok: false, label: String(a.file || 'Word').slice(0, 80), result: 'Error: ' + m }), f = await ctx.origFile?.(a.file, ['docx']); if (f?.big) return bad(`"${f.name}" is larger than 6 MB, too large to edit here. Ask the user to compress its pictures in Word first (Picture Format, Compress Pictures).`); if (!f || f.gone) { const have = await ctx.docNames?.() || []; return bad(f?.gone ? 'the original of this file was kept for 30 days and is gone. Ask the user to attach the Word file again.' : `the original Word file is not here${have.length ? ` (files in this chat: ${have.slice(0, 12).join(', ')})` : ''}. Only a .docx attached in this chat can be edited in place. Ask the user to attach the .docx again in the message that asks for the edit.`); }
  let L = a.changes; if (typeof L === 'string') { try { L = JSON.parse(L); } catch { return bad('"changes" is not a list. Send [{"find":"…","replace":"…"}].'); } } const base = f.name.replace(/\.docx?$/i, '');
  try {
    if (!Array.isArray(L) || !L.length) {
      const W = await openWord(b64in(f.b64)); let n = 0; const rows = W.list.filter(x => x.text.trim()).map(x => `[${x.i + 1}]${x.head ? ` (${x.head})` : x.item ? ' (list)' : ''}${x.place ? ` (${x.place})` : ''} ${x.text.replace(/\n/g, ' ⏎ ')}`), shown = rows.filter(r => (n += r.length) < 140000);
      return { ok: true, label: f.name.slice(0, 90), n: W.list.length, result: `"${f.name}": ${W.list.length} paragraphs, numbered. Nothing was changed yet; call again with changes.${W.theirs ? ` It already holds ${W.theirs} tracked changes by others; they stay.` : ''}${W.boxes ? ' Words inside text boxes are not listed and cannot be edited here.' : ''}\n\n${shown.join('\n')}${shown.length < rows.length ? `\n…${rows.length - shown.length} more paragraphs not listed; use find for those` : ''}` };
    }
    const R = await editWord(b64in(f.b64), L), done = R.res.filter(r => r.ok), fail = R.res.filter(r => !r.ok), line = r => `${r.n}. ${r.where}: ${r.did.slice(0, 1).map(d => d.on != null ? `comment on "${cut(d.on, 80)}"` : !d.a && !d.b ? 'comment on the paragraph' : !d.a ? `added "${cut(d.b, 160)}"` : !d.b ? `deleted "${cut(d.a, 160)}"` : `"${cut(d.a, 160)}" → "${cut(d.b, 160)}"`).join('')}${r.times > 1 ? ` (${r.times} places)` : ''}${r.c.comment ? ' + comment' : ''}${r.note ? ` (${r.note})` : ''}`, failed = fail.map(r => `${r.n}. ${r.why}`).join('\n'), over = L.length > MAX_CHANGES ? `\nOnly the first ${MAX_CHANGES} of ${L.length} points were read; send the rest in another call on the new file.` : '';
    if (!R.file) return { ok: false, label: f.name.slice(0, 90), result: `No change was made, and no file. Every point has a problem:\n${failed}\n\nFix them and call again.` };
    const b64 = b64out(R.file), name = `${base.replace(/ \(ติดตามการแก้ไข\)$/, '').slice(0, 90)} (ติดตามการแก้ไข).docx`, card = await ctx.keepFile?.(name, b64);
    return { ok: true, label: `${f.name} · ${done.length}`.slice(0, 90), n: done.length, emit: card?.emit || '', result: `Saved "${name}" with ${done.length} of ${R.res.length} points as tracked changes by "${AUTHOR}"${R.comments ? ` and ${R.comments} comments` : ''}. Checked in the finished file: rejecting everything gives the original text back, accepting everything gives the new text.\n${done.slice(0, 120).map(line).join('\n')}${fail.length ? `\n\nNOT done (${fail.length}), fix and call again with ALL points on the same file, or tell the user:\n${failed}` : ''}${over}${R.W.locked ? '\nThe document is protected: Word asks for its password before changes can be accepted.' : ''}${R.W.signed ? '\nThe document carries a digital signature, which is no longer valid after any edit. Tell the user.' : ''}\n\nTo add more changes on top later, use file="${name}". The card with the file is already in the answer. Tell the user what was changed and why (a table: where, old, new, reason), and that in Word they go to Review and accept or reject each one.` };
  } catch (e) { return bad(`${String(e.message || e).slice(0, 200)}. No file was made.`); }
}
