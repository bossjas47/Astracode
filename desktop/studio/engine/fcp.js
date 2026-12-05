// อ่าน/แก้ Sequence ในไฟล์ FCP7 XML (xmeml) ที่ Premiere ส่งออกด้วย exportAsFinalCutProXML
// · read(): ข้อมูล sequence + คลิปเสียงแต่ละแทร็ก (ไฟล์ต้นฉบับ, ช่วงบน timeline, in/out) ไว้วิเคราะห์ช่องเงียบ
// · cut(): สร้าง sequence ใหม่จาก "ช่วงที่เก็บไว้" (เฟรมบน timeline) ทุกแทร็ก: แบ่งคลิป เลื่อนชิด (ripple) แก้ link และ file
// ต้นฉบับไม่ถูกแตะ: Premiere นำเข้าไฟล์ที่ได้เป็น sequence ใหม่
'use strict';
const X = require('./xml');

// fps จริงของ <rate>: timebase 30 + ntsc TRUE = 29.97
function rateOf(n, fallback) {
  const r = X.kid(n, 'rate'); if (!r) return fallback;
  const tb = X.num(X.kid(r, 'timebase'), 0); if (!tb) return fallback;
  const ntsc = /^true$/i.test(X.text(X.kid(r, 'ntsc')));
  return { tb, ntsc, fps: ntsc ? tb * 1000 / 1001 : tb };
}

// file://localhost/C%3a/Users/a.mp4 → C:/Users/a.mp4 · file://localhost/Users/a.mov → /Users/a.mov
function filePath(url) {
  let p = String(url || '').replace(/^file:\/\/(localhost)?/i, '');
  try { p = decodeURIComponent(p); } catch (e) { /* ใช้ตามเดิม */ }
  if (/^\/[a-z]:/i.test(p)) p = p.slice(1);
  return p;
}

const ITEM = new Set(['clipitem', 'generatoritem']);
const sequenceOf = doc => X.path(doc, 'xmeml', 'sequence') || X.kids(X.kid(doc, 'xmeml')).find(k => k.name === 'sequence') || null;
const tracksOf = (seq, kind) => X.kids(X.path(seq, 'media', kind), 'track');

// เวลาเริ่ม/จบจริงของคลิปที่ติดทรานสิชัน (Premiere เขียน -1 แล้วให้ไปดูทรานสิชันข้าง ๆ)
function resolveEdges(track) {
  const items = X.kids(track).filter(k => ITEM.has(k.name) || k.name === 'transitionitem');
  const edge = t => { const s = X.num(X.kid(t, 'start')), e = X.num(X.kid(t, 'end')), al = X.text(X.kid(t, 'alignment')); return al === 'start' || al === 'start-black' ? s : al === 'end' || al === 'end-black' ? e : (s + e) / 2; };
  const out = new Map();
  items.forEach((it, i) => {
    if (!ITEM.has(it.name)) return;
    let s = X.num(X.kid(it, 'start'), 0), e = X.num(X.kid(it, 'end'), 0);
    if (s < 0) { const p = items[i - 1]; s = p && p.name === 'transitionitem' ? edge(p) : 0; }
    if (e < 0) { const n = items[i + 1]; e = n && n.name === 'transitionitem' ? edge(n) : s; }
    out.set(it, { s, e });
  });
  return out;
}

// ไฟล์ต้นฉบับทั้งหมดในเอกสาร (Premiere เขียนรายละเอียดเต็มครั้งแรก ครั้งต่อไปเป็น <file id="..."/>)
function fileDefs(seq) {
  const defs = new Map();
  const walk = n => { for (const k of X.kids(n)) { if (k.name === 'file' && k.attrs.id && k.kids.length && !defs.has(k.attrs.id)) defs.set(k.attrs.id, k); walk(k); } };
  walk(seq);
  return defs;
}

function read(xmlText) {
  const doc = X.parse(xmlText), seq = sequenceOf(doc);
  if (!seq) throw new Error('ไม่พบ sequence ในไฟล์ XML');
  const rate = rateOf(seq, { tb: 25, ntsc: false, fps: 25 }), defs = fileDefs(seq);
  const tracks = { video: tracksOf(seq, 'video'), audio: tracksOf(seq, 'audio') };
  const flat = a => [].concat.apply([], a);
  const audio = tracks.audio.map((t, ti) => {
    const edges = resolveEdges(t);
    const clips = X.kids(t, 'clipitem').filter(c => !/^false$/i.test(X.text(X.kid(c, 'enabled')))).map(c => {
      const f = X.kid(c, 'file'), def = f && defs.get(f.attrs.id), url = X.text(X.kid(def || f, 'pathurl'));
      const { s, e } = edges.get(c), cr = rateOf(c, rate), inF = X.num(X.kid(c, 'in'), 0), outF = X.num(X.kid(c, 'out'), inF + (e - s));
      return { id: c.attrs.id, name: X.text(X.kid(c, 'name')), path: url ? filePath(url) : '', nested: !!X.kid(c, 'sequence'), stream: Math.max(1, X.num(X.path(c, 'sourcetrack', 'trackindex'), 1)), start: s, end: e, in: inF, out: outF, fps: cr.fps };
    }).filter(c => c.end > c.start);
    return { index: ti + 1, clips };
  });
  const transitions = [...tracks.video, ...tracks.audio].reduce((n, t) => n + X.kids(t, 'transitionitem').length, 0);
  const end = flat([...tracks.video, ...tracks.audio].map(t => [...resolveEdges(t).values()].map(v => v.e))).reduce((m, v) => Math.max(m, v), 0);
  return { doc, seq, name: X.text(X.kid(seq, 'name')), rate, duration: X.num(X.kid(seq, 'duration'), end) || end, end, tracks: { video: tracks.video.length, audio: tracks.audio.length }, audio, transitions };
}

// ช่วงที่เก็บ (เฟรม timeline, เรียงแล้ว ไม่ทับกัน) → เอกสาร XML ใหม่
function cut(parsed, keep, { name } = {}) {
  const doc = X.clone(parsed.doc), seq = sequenceOf(doc), defs = fileDefs(seq);
  const K = keep.map(([a, b]) => [Math.round(a), Math.round(b)]).filter(([a, b]) => b > a);
  const off = []; K.reduce((acc, [a, b], i) => { off[i] = acc; return acc + (b - a); }, 0);
  const total = K.reduce((n, [a, b]) => n + (b - a), 0);
  const where = new Map(); // id ใหม่ → ตำแหน่ง (ไว้แก้ link)
  const pieces = [];       // [el ใหม่, id เดิม, ช่วงที่ r]
  for (const kind of ['video', 'audio']) {
    tracksOf(seq, kind).forEach((t, ti) => {
      const edges = resolveEdges(t), keepKids = [];
      let ci = 0;
      for (const k of t.kids) {
        if (typeof k === 'string') continue;
        if (k.name === 'transitionitem') continue; // ทรานสิชันเอาออก (คลิปถูกแบ่งใหม่ทั้งหมด)
        if (!ITEM.has(k.name)) { keepKids.push(k); continue; }
        const { s, e } = edges.get(k), inF = X.num(X.kid(k, 'in'), 0), outF = X.num(X.kid(k, 'out'), inF + (e - s)), sp = e > s ? (outF - inF) / (e - s) : 1;
        K.forEach(([a, b], r) => {
          const x = Math.max(a, s), y = Math.min(b, e); if (y <= x) return;
          const p = X.clone(k), id = `${k.attrs.id || k.name}-k${r + 1}`; p.attrs.id = id;
          const st = off[r] + (x - a);
          X.setText(p, 'start', st); X.setText(p, 'end', st + (y - x));
          X.setText(p, 'in', Math.round(inF + (x - s) * sp)); X.setText(p, 'out', Math.round(inF + (y - s) * sp));
          keepKids.push(p); ci++; where.set(id, { kind, track: ti + 1, clip: ci }); pieces.push([p, k.attrs.id, r]);
        });
      }
      t.kids = keepKids;
    });
  }
  // link: ชิ้นที่ r ของคลิป A ผูกกับชิ้นที่ r ของคลิปที่ A เคยผูกไว้ (ไม่มีชิ้นนั้น = ตัด link)
  for (const [p, , r] of pieces) {
    p.kids = p.kids.filter(l => {
      if (typeof l === 'string' || l.name !== 'link') return true;
      const ref = X.text(X.kid(l, 'linkclipref')), nid = `${ref}-k${r + 1}`, w = where.get(nid);
      if (!w) return false;
      X.setText(l, 'linkclipref', nid); X.setText(l, 'mediatype', w.kind); X.setText(l, 'trackindex', w.track); X.setText(l, 'clipindex', w.clip);
      return true;
    });
  }
  // file: ครั้งแรกที่เจอในเอกสาร = รายละเอียดเต็ม ที่เหลือ = อ้างถึง id
  const seen = new Set();
  for (const [p] of pieces) {
    p.kids = p.kids.map(f => {
      if (typeof f === 'string' || f.name !== 'file' || !f.attrs.id) return f;
      if (seen.has(f.attrs.id)) return X.el('file', [], { id: f.attrs.id });
      seen.add(f.attrs.id); const d = defs.get(f.attrs.id); return d ? X.clone(d) : f;
    });
  }
  // marker ของ sequence: เลื่อนตามช่วงที่เก็บ (อยู่ในช่วงที่ตัดทิ้ง = เอาออก)
  const map = f => { const r = K.findIndex(([a, b]) => f >= a && f < b); return r < 0 ? null : off[r] + (f - K[r][0]); };
  const or = (v, d) => v == null ? d : v;
  seq.kids = seq.kids.filter(m => {
    if (typeof m === 'string' || m.name !== 'marker') return true;
    const i = map(X.num(X.kid(m, 'in'), 0)); if (i == null) return false;
    const o = X.num(X.kid(m, 'out'), -1); X.setText(m, 'in', i); X.setText(m, 'out', o < 0 ? -1 : or(map(o), i)); return true;
  });
  seq.kids = seq.kids.filter(k => typeof k === 'string' || k.name !== 'uuid'); // ให้ Premiere สร้าง sequence ใหม่ ไม่ทับของเดิม
  seq.attrs.id = 'sequence-kyber-' + Date.now().toString(36);
  if (name) X.setText(seq, 'name', name);
  X.setText(seq, 'duration', total);
  return { xml: X.write(doc), duration: total };
}

module.exports = { read, cut, rateOf, filePath, resolveEdges };
