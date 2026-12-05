// Kyber ClipKit: แกนระบบตัดต่อ v2 (ไม่ผูกกับหน้าจอ) · ใช้ร่วมกัน: หน้าเว็บ (public/clipkit.js สำเนาเดียวกัน), แอปคอม, Harness
// project.json v2 = ไทม์ไลน์ที่ทั้ง AI และลูกค้าแก้ไฟล์เดียวกัน · เวลาทั้งหมดเป็นวินาทีบนไทม์ไลน์ผลลัพธ์ (ยกเว้น in/out ของชิ้นวิดีโอ = เวลาในไฟล์ต้นฉบับ)
// เรนเดอร์ทำในเครื่องลูกค้า (clipcanvas.js วาดด้วย Canvas ตัวเดียวทั้งพรีวิวและไฟล์จริง)
(function (root, factory) { const m = factory(); if (typeof module === 'object' && module.exports) module.exports = m; else root.ClipKit = m; })(typeof self !== 'undefined' ? self : this, function () {
  const r3 = x => Math.round(x * 1000) / 1000, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), num = (v, d) => Number.isFinite(+v) ? +v : d;

  // ---------- สไตล์ซับ (6 แบบ) ----------
  // anim: pop = คำที่กำลังพูดเด้งขยาย · box = กล่องสีหลังคำที่พูด · fill = เปลี่ยนสีทีละคำ · none = ไม่มี
  const CAPTION_STYLES = {
    pop:     { label: 'เด้งทีละคำ', font: 'Anuphan', weight: 800, size: 0.088, color: '#FFFFFF', active: '#FFE14D', stroke: '#000000', strokeW: 0.16, shadow: 0, box: null, anim: 'pop', words: 3, pos: 0.70, caps: false },
    karaoke: { label: 'คาราโอเกะ', font: 'Anuphan', weight: 800, size: 0.076, color: '#FFFFFF', active: '#FFFFFF', stroke: '#000000', strokeW: 0.12, shadow: 0, box: '#6B6FF5', anim: 'box', words: 4, pos: 0.70, caps: false },
    sale:    { label: 'ไลฟ์ขายของ', font: 'Kanit', weight: 800, size: 0.092, color: '#FFE14D', active: '#FF3B5C', stroke: '#7A0019', strokeW: 0.16, shadow: 0, box: null, anim: 'pop', words: 3, pos: 0.66, caps: true },
    boxed:   { label: 'กล่องดำ', font: 'Anuphan', weight: 700, size: 0.064, color: '#FFFFFF', active: '#3CCF8E', stroke: null, strokeW: 0, shadow: 0, box: 'rgba(0,0,0,0.72)', boxAll: true, anim: 'fill', words: 5, pos: 0.74, caps: false },
    neon:    { label: 'นีออน', font: 'Kanit', weight: 700, size: 0.08, color: '#7DF9FF', active: '#FF5CE1', stroke: null, strokeW: 0, shadow: 0.05, box: null, anim: 'fill', words: 3, pos: 0.70, caps: false },
    minimal: { label: 'มินิมอล', font: 'Anuphan', weight: 600, size: 0.054, color: '#FFFFFF', active: '#FFFFFF', stroke: null, strokeW: 0, shadow: 0.02, box: null, anim: 'none', words: 7, pos: 0.80, caps: false },
  };
  const FILTERS = { none: '', warm: 'sepia(0.18) saturate(1.15) brightness(1.03)', cool: 'hue-rotate(-8deg) saturate(1.05) brightness(1.02)', vivid: 'saturate(1.35) contrast(1.08)', bw: 'grayscale(1) contrast(1.1)', film: 'contrast(1.1) saturate(0.85) sepia(0.12)' };
  const SFX = ['whoosh', 'pop', 'ding', 'swoosh', 'click', 'boom'];
  const TRANSITIONS = ['none', 'fade', 'zoom', 'slide', 'blur', 'flash'];
  // ---------- เทมเพลต: ชุดสไตล์ทั้งคลิปในคลิกเดียว (ซับ + สี + ทรานซิชัน + เสียงตอนตัด + ซูมสลับ) ----------
  const TEMPLATES = {
    sale:    { label: 'ไลฟ์ขายของ', style: 'sale', filter: 'warm', transition: 'flash', cutSfx: 'swoosh', altZoom: true },
    review:  { label: 'รีวิวสินค้า', style: 'pop', filter: 'vivid', transition: 'slide', cutSfx: 'whoosh', altZoom: true },
    teach:   { label: 'สอน / ความรู้', style: 'karaoke', filter: 'none', transition: 'none', cutSfx: null, altZoom: true },
    game:    { label: 'เกมมันส์', style: 'neon', filter: 'vivid', transition: 'zoom', cutSfx: 'boom', altZoom: false },
    premium: { label: 'มินิมอลพรีเมียม', style: 'minimal', filter: 'film', transition: 'fade', cutSfx: null, altZoom: false },
    story:   { label: 'รูปเล่าเรื่อง', style: 'minimal', filter: 'warm', transition: 'blur', cutSfx: null, altZoom: false },
  };
  const FILLERS = new Set(['เอ่อ', 'อ่า', 'อืม', 'เออ', 'อ่ะ', 'แบบว่า', 'คือว่า', 'อ้า', 'uh', 'um', 'erm', 'uhm', 'ah']);

  // ---------- คำ: ตัดคำไทยด้วย Intl.Segmenter แล้วแบ่งเวลาของบรรทัดตามความยาวคำ ----------
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  function splitWords(text) {
    const s = String(text || '').trim(); if (!s) return [];
    if (!seg) return s.split(/\s+/);
    const out = []; for (const x of seg.segment(s)) { const w = x.segment.trim(); if (!w) continue; if (/^[\p{P}\p{S}]+$/u.test(w) && out.length) out[out.length - 1] += w; else out.push(w); }
    // คำไทยสั้นมาก (1 ตัวอักษร เช่น ๆ, ก็) ต่อเข้ากับคำก่อนหน้า ซับจะได้ไม่กระพริบทีละตัว
    const merged = []; for (const w of out) { if (merged.length && w.length <= 1 && /[฀-๿]/.test(w)) merged[merged.length - 1] += w; else merged.push(w); }
    return merged;
  }
  function wordsFromLines(lines) {
    const words = [];
    for (const l of lines || []) {
      const ws = splitWords(l.x), t = num(l.t, 0), e = Math.max(t + 0.2, num(l.e, t + 2)), total = ws.reduce((a, w) => a + w.length, 0) || 1;
      let cur = t; for (const w of ws) { const d = (e - t) * w.length / total; words.push({ t: r3(cur), e: r3(cur + d), w }); cur += d; }
    }
    return words;
  }
  const isFiller = w => FILLERS.has(String(w).replace(/[\s.,!?…]+/g, '').toLowerCase());

  // ---------- ช่วงที่เก็บไว้: ตัดคำเติม + ช่องว่างระหว่างคำที่ยาวเกิน gap ----------
  function keepRanges(words, start, end, { cutFillers = true, gap = 0.6, pad = 0.12 } = {}) {
    const ws = words.filter(x => x.e > start && x.t < end && !(cutFillers && isFiller(x.w)));
    if (!ws.length) return [{ a: start, b: end }];
    const out = []; let a = Math.max(start, ws[0].t - pad), b = Math.min(end, ws[0].e + pad);
    for (const x of ws.slice(1)) { if (x.t - b > gap) { out.push({ a, b }); a = Math.max(start, x.t - pad); } b = Math.min(end, Math.max(b, x.e + pad)); }
    out.push({ a, b }); return out.filter(r => r.b - r.a > 0.08).map(r => ({ a: r3(r.a), b: r3(r.b) }));
  }

  // ---------- ไทม์ไลน์ ----------
  const segDur = s => Math.max(0, (num(s.out, 0) - num(s.in, 0)) / (num(s.speed, 1) || 1));
  function layout(p) { let t = 0; return (p.video || []).map((s, i) => { const d = segDur(s), r = { i, s, t0: r3(t), t1: r3(t + d) }; t += d; return r; }); }
  const duration = p => { const l = layout(p); return l.length ? l[l.length - 1].t1 : 0; };
  // เวลาในไทม์ไลน์ → ชิ้นวิดีโอ + เวลาในไฟล์ต้นฉบับ
  function at(p, t) { const l = layout(p); for (const x of l) if (t < x.t1 || x === l[l.length - 1]) return { ...x, local: r3(t - x.t0), srcT: r3(num(x.s.in, 0) + (t - x.t0) * (num(x.s.speed, 1) || 1)) }; return null; }
  // เวลาในไฟล์ต้นฉบับ (ของ src) → เวลาในไทม์ไลน์ (null = ถูกตัดออก)
  function toOut(p, src, srcT) { for (const x of layout(p)) if (x.s.src === src && srcT >= x.s.in - 1e-6 && srcT <= x.s.out + 1e-6) return r3(x.t0 + (srcT - x.s.in) / (num(x.s.speed, 1) || 1)); return null; }

  // ---------- ซับที่แสดงตอนเวลา t: กลุ่มละ style.words คำ + คำที่กำลังพูด ----------
  function captionAt(p, t) {
    const c = p.captions; if (!c || !c.words?.length || c.on === false) return null;
    const st = { ...CAPTION_STYLES[c.style] || CAPTION_STYLES.pop, ...(c.custom || {}) }, n = Math.max(1, num(c.words_per, st.words));
    const ws = c.words, act = ws.findIndex(w => t >= w.t && t < w.e); let i = act >= 0 ? act : ws.findLastIndex(w => t >= w.t && t < w.e + 0.35); // คำที่พูดอยู่ก่อน ไม่งั้นคำล่าสุดที่เพิ่งจบ (ค้างไว้ 0.35 วิ)
    if (i < 0) return null;
    // กลุ่มคำ: ตัดทุก n คำ หรือเมื่อเว้นช่วงพูด > 0.5 วิ
    let g0 = 0; const groups = [];
    for (let k = 0; k < ws.length; k++) if (k === 0 || k - g0 >= n || ws[k].t - ws[k - 1].e > 0.5) { if (k) groups.push([g0, k]); g0 = k; }
    groups.push([g0, ws.length]);
    const g = groups.find(([a, b]) => i >= a && i < b), active = act;
    return { style: st, words: ws.slice(g[0], g[1]).map((w, k) => ({ ...w, active: g[0] + k === active, past: t >= w.e })), activeAge: active >= 0 ? t - ws[active].t : 1 };
  }

  // ---------- ซูม (คีย์เฟรม): ค่าซูม/ตำแหน่งกลางภาพที่เวลา t ----------
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3);
  // เส้นทางกรอบตามหน้าคน (project.track) ที่เวลา t: เลื่อนแบบนุ่มระหว่างจุด
  function trackAt(p, t) { const tr = p.track; if (!tr?.length) return null; if (t <= tr[0].t) return tr[0]; for (let i = 1; i < tr.length; i++) if (t < tr[i].t) { const a = tr[i - 1], b = tr[i], f = ease((t - a.t) / Math.max(0.01, b.t - a.t)); return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; } return tr[tr.length - 1]; }
  function zoomAt(p, t) {
    let z = 1, x = 0.5, y = 0.42;
    const seg0 = at(p, t); if (seg0?.s.crop) { x = num(seg0.s.crop.x, x); y = num(seg0.s.crop.y, y); z = num(seg0.s.crop.zoom, 1); }
    const ft = seg0?.s.crop?.track === false ? null : trackAt(p, t); if (ft) { x = ft.x; y = ft.y; }
    for (const k of p.zooms || []) { if (t < k.t) continue; const d = num(k.ramp, 0.25), hold = num(k.dur, 1.2); if (t > k.t + d + hold + d) continue;
      const f = t < k.t + d ? ease((t - k.t) / d) : t < k.t + d + hold ? 1 : 1 - ease((t - k.t - d - hold) / d);
      z = z + (num(k.zoom, 1.2) - z) * f; x = x + (num(k.x, x) - x) * f; y = y + (num(k.y, y) - y) * f; }
    return { z: r3(z), x: r3(x), y: r3(y) };
  }
  const textsAt = (p, t) => (p.texts || []).filter(x => t >= x.t && t < x.e);
  // B-roll: ภาพ/วิดีโอแทรกทับ (full = เต็มจอ, pip = กรอบเล็ก) · src = id ใน sources · in = เริ่มที่วินาทีไหนของไฟล์ B-roll
  const overlaysAt = (p, t) => (p.overlays || []).filter(x => t >= x.t && t < x.e);

  // ---------- ตรวจและเติมค่าเริ่มต้น ----------
  function normalize(p) {
    p = JSON.parse(JSON.stringify(p || {}));
    p.v = 2; p.w = clamp(num(p.w, 1080), 240, 3840); p.h = clamp(num(p.h, 1920), 240, 3840); p.fps = clamp(num(p.fps, 30), 15, 60);
    p.sources = (p.sources || []).filter(s => s && s.id && s.path);
    const ids = new Set(p.sources.map(s => s.id));
    p.video = (p.video || []).filter(s => ids.has(s.src) && num(s.out, 0) > num(s.in, 0)).map(s => ({ ...s, in: r3(Math.max(0, num(s.in, 0))), out: r3(num(s.out, 0)), speed: clamp(num(s.speed, 1), 0.25, 4), fit: s.fit === 'blur' || s.fit === 'contain' ? s.fit : 'crop', transition: TRANSITIONS.includes(s.transition?.type) ? { type: s.transition.type, dur: clamp(num(s.transition.dur, 0.3), 0.1, 1.5) } : { type: 'none', dur: 0 } }));
    p.captions = p.captions ? { on: p.captions.on !== false, style: CAPTION_STYLES[p.captions.style] ? p.captions.style : 'pop', words: (p.captions.words || []).filter(w => w && String(w.w || '').trim()).map(w => ({ t: r3(num(w.t, 0)), e: r3(Math.max(num(w.t, 0) + 0.05, num(w.e, 0))), w: String(w.w), ...(w.hl ? { hl: true } : {}), ...(w.emoji ? { emoji: String(w.emoji).slice(0, 4) } : {}) })), ...(p.captions.words_per ? { words_per: clamp(num(p.captions.words_per, 3), 1, 10) } : {}), ...(p.captions.custom ? { custom: p.captions.custom } : {}) } : { on: false, style: 'pop', words: [] };
    p.zooms = (p.zooms || []).map(z => ({ t: r3(num(z.t, 0)), zoom: clamp(num(z.zoom, 1.2), 1, 3), dur: clamp(num(z.dur, 1.2), 0.1, 30), ramp: clamp(num(z.ramp, 0.25), 0, 2), ...(z.x != null ? { x: clamp(num(z.x, 0.5), 0, 1) } : {}), ...(z.y != null ? { y: clamp(num(z.y, 0.42), 0, 1) } : {}) }));
    p.texts = (p.texts || []).filter(x => String(x.text || '').trim()).map(x => ({ ...x, t: r3(num(x.t, 0)), e: r3(Math.max(num(x.t, 0) + 0.2, num(x.e, 2))), text: String(x.text).slice(0, 120), style: ['hook', 'tag', 'cta', 'label', 'sticker'].includes(x.style) ? x.style : 'label' }));
    const a = p.audio || {}; p.audio = { voice: clamp(num(a.voice, 1), 0, 2), music: a.music?.src ? { src: a.music.src, gain: clamp(num(a.music.gain, 0.35), 0, 1), duck: clamp(num(a.music.duck, 0.12), 0, 1), offset: Math.max(0, num(a.music.offset, 0)) } : null, sfx: (a.sfx || []).filter(s => SFX.includes(s.kind)).map(s => ({ t: r3(num(s.t, 0)), kind: s.kind, gain: clamp(num(s.gain, 0.6), 0, 1), ...(s.cut ? { cut: true } : {}) })) };
    p.filter = FILTERS[p.filter] !== undefined ? p.filter : 'none';
    p.template = TEMPLATES[p.template] ? p.template : undefined; if (!p.template) delete p.template;
    p.video.forEach(g => { if (g.kb && !['in', 'out', 'left', 'right'].includes(g.kb)) delete g.kb; });
    p.overlays = (p.overlays || []).filter(o => o && ids.has(o.src)).map(o => ({ src: o.src, t: r3(Math.max(0, num(o.t, 0))), e: r3(Math.max(num(o.t, 0) + 0.2, num(o.e, num(o.t, 0) + 2))), in: r3(Math.max(0, num(o.in, 0))), mode: o.mode === 'pip' ? 'pip' : 'full', x: clamp(num(o.x, 0.7), 0, 1), y: clamp(num(o.y, 0.3), 0, 1), size: clamp(num(o.size, 0.45), 0.15, 1) }));
    p.track = (p.track || []).filter(q => Number.isFinite(+q.t) && Number.isFinite(+q.x)).map(q => ({ t: r3(+q.t), x: clamp(+q.x, 0, 1), y: clamp(num(q.y, 0.42), 0, 1) })).sort((a, b) => a.t - b.t);
    return p;
  }

  // ---------- AI → project: แผนคลิปจาก AI (หรือค่าเริ่มต้น) + บทถอดเสียง → ไทม์ไลน์พร้อมตัดต่อ ----------
  // clip: { start, end, title, hook, style, highlights:[คำ], emphasis:[คำ], emojis:{คำ:'🔥'}, cut_fillers, cut_gaps, auto_zoom, sfx, filter, cta, price }
  function fromPlan({ source, info = {}, transcript, clip, music = null }) {
    const start = num(clip.start, 0), end = Math.min(num(clip.end, info.duration || start + 60), num(info.duration, Infinity));
    const words = transcript?.words?.length ? transcript.words : wordsFromLines(transcript?.lines || []);
    const T = TEMPLATES[clip.template], noGaps = clip.cut_gaps === false || (clip.cut_gaps == null && clip.template === 'game');
    // ranges = หลายช่วงต่อกันเป็นคลิปเดียว (เช่นไฮไลต์เกม) · ไม่มี = ช่วง start-end
    const ranges = Array.isArray(clip.ranges) && clip.ranges.length ? clip.ranges.map(r => [num(r[0] ?? r.start, 0), num(r[1] ?? r.end, 0)]).filter(r => r[1] > r[0]) : [[start, end]];
    let keep = ranges.flatMap(([a, b]) => keepRanges(words, a, Math.min(b, num(info.duration, Infinity)), { cutFillers: clip.cut_fillers !== false, gap: noGaps ? 99 : num(clip.gap, 0.6) }));
    // สโลว์โมชันตรงจังหวะเด็ด: แยกชิ้นแล้วเล่นช้าลง
    for (const sm of clip.slowmo || []) { const a = num(sm.t ?? sm, NaN), d = clamp(num(sm.dur, 1.5), 0.3, 5), sp = clamp(num(sm.speed, 0.5), 0.25, 1); if (!Number.isFinite(a)) continue;
      keep = keep.flatMap(k => { if (a >= k.b || a + d <= k.a || k.sp) return [k]; const x = Math.max(k.a, a), y = Math.min(k.b, a + d); return [{ a: k.a, b: x }, { a: x, b: y, sp }, { a: y, b: k.b }].filter(q => q.b - q.a > 0.08); }); }
    const vertical = (info.height || 1920) >= (info.width || 1080) ? false : true;
    const p = { v: 2, w: 1080, h: 1920, fps: 30, title: clip.title || '', sources: [{ id: 's1', path: source, kind: 'video', duration: info.duration, width: info.width, height: info.height }],
      video: keep.map((k, i) => ({ src: 's1', in: k.a, out: k.b, speed: k.sp || 1, fit: clip.fit || (vertical ? 'crop' : 'crop'), crop: { x: num(clip.crop_x, 0.5), y: 0.42, zoom: i % 2 && clip.auto_zoom !== false ? 1.12 : 1 }, transition: { type: 'none', dur: 0 } })),
      filter: clip.filter || 'none' };
    // คำบนไทม์ไลน์ใหม่ (คำที่ถูกตัดหายไป) · ไฮไลต์/อิโมจิตามที่ AI เลือก
    const match = (set, w) => [...set].some(h => h && (w.includes(h) || (w.length >= 2 && h.includes(w)))), hl = new Set((clip.highlights || []).map(String)), emo = clip.emojis || {};
    const outWords = [];
    for (const w of words) { if (w.e <= start || w.t >= end || (clip.cut_fillers !== false && isFiller(w.w))) continue; const t = toOut(p, 's1', clamp(w.t, start, end)), e = toOut(p, 's1', clamp(w.e, start, end)); if (t == null) continue; outWords.push({ t, e: e ?? t + (w.e - w.t), w: w.w, ...(match(hl, w.w) ? { hl: true } : {}), ...(emo[w.w] ? { emoji: emo[w.w] } : {}) }); }
    p.captions = { on: clip.subtitles !== false, style: clip.style || T?.style || 'pop', words: outWords };
    const D = duration(p);
    // ซูมเน้น: คำที่ AI ให้เน้น (เว้นห่างอย่างน้อย 2.5 วิ) · ไม่มีรายการ = ซูมทุกประโยคที่ 2
    const emph = new Set((clip.emphasis || []).map(String)); let lastZ = -9; p.zooms = [];
    for (const w of outWords) if (match(emph, w.w) && w.t - lastZ > 2.5) { p.zooms.push({ t: r3(Math.max(0, w.t - 0.1)), zoom: 1.25, dur: 1.0, ramp: 0.18 }); lastZ = w.t; }
    // กราฟิก: หัวข้อเปิด 2.5 วิแรก · ป้ายราคา · CTA ท้ายคลิป
    p.texts = [];
    if (clip.hook || clip.cover_text) p.texts.push({ t: 0, e: Math.min(2.6, D), text: clip.hook || clip.cover_text, style: 'hook' });
    if (clip.price) p.texts.push({ t: Math.min(3, D * 0.3), e: Math.min(D, Math.min(3, D * 0.3) + 4), text: String(clip.price), style: 'tag' });
    if (clip.cta) p.texts.push({ t: Math.max(0, D - 2.5), e: D, text: clip.cta, style: 'cta' });
    // เสียง: whoosh ตอนเปิด · pop ตอนซูมเน้น · เพลงของลูกค้า (เบาลงเองตอนมีคนพูด)
    const sfx = clip.sfx === false ? [] : [{ t: 0, kind: 'whoosh' }, ...p.zooms.map(z => ({ t: z.t, kind: 'pop', gain: 0.45 })), ...(clip.cta ? [{ t: Math.max(0, D - 2.5), kind: 'ding' }] : [])];
    p.audio = { voice: 1, music: music ? { src: music, gain: 0.35, duck: 0.12 } : null, sfx };
    if (T) { const st = p.captions.style, f = clip.filter; const q = applyTemplate(normalize(p), clip.template); if (clip.style) q.captions.style = st; if (f) q.filter = f; return normalize(q); }
    return normalize(p);
  }
  // ใช้เทมเพลตกับคลิปที่มีอยู่: เปลี่ยนสไตล์ซับ สี ทรานซิชันทุกจุดตัด เสียงตอนตัด ซูมสลับ (ไม่แตะเวลา/คำ/ข้อความ)
  function applyTemplate(p0, name) {
    const T = TEMPLATES[name]; if (!T) return p0; const p = normalize(p0); p.template = name; p.captions.style = T.style; p.filter = T.filter;
    const joined = i => i > 0 && p.video[i - 1].src === p.video[i].src && Math.abs(p.video[i - 1].out - p.video[i].in) < 0.02 && p.sources.find(x => x.id === p.video[i].src)?.kind !== 'image'; // ต่อเนื่องกัน (เช่นแยกทำสโลว์) = ไม่ใช่จุดตัดจริง
    p.video.forEach((g, i) => { g.transition = i && !joined(i) && T.transition !== 'none' ? { type: T.transition, dur: T.transition === 'fade' ? 0.4 : 0.3 } : { type: 'none', dur: 0 }; if (!g.kb) g.crop = { ...(g.crop || { x: 0.5, y: 0.42 }), zoom: T.altZoom && i % 2 ? 1.12 : 1 }; });
    p.audio.sfx = p.audio.sfx.filter(x => !x.cut); if (T.cutSfx) for (const l of layout(p).slice(1)) if (!joined(l.i)) p.audio.sfx.push({ t: r3(Math.max(0, l.t0 - 0.12)), kind: T.cutSfx, gain: 0.45, cut: true });
    return normalize(p);
  }
  // ---------- รูป → วิดีโอ: ทีละรูป ซูม/เลื่อนช้าๆ (Ken Burns) เปลี่ยนรูปตรงจังหวะเพลง ----------
  // images: [{path, width?, height?, text?}] · beats: เวลาจังหวะเพลง (วินาที) · per: ยาวต่อรูปโดยประมาณ
  function fromPhotos({ images = [], music = null, beats = [], per = 2.5, title = '', template = 'story', hook = '', cta = '', maxDur = 90 }) {
    images = images.filter(x => x && x.path).slice(0, 80); if (!images.length) throw new Error('no images');
    per = clamp(num(per, 2.5), 0.4, 10); const bs = (beats || []).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    const iv = bs.length > 3 ? bs.slice(1).map((b, i) => b - bs[i]).sort((a, b) => a - b)[Math.floor((bs.length - 1) / 2)] : 0, k = iv ? Math.max(1, Math.round(per / iv)) : 0;
    const cuts = [0]; // จุดเปลี่ยนรูป: ทุก k จังหวะ (ไม่มีจังหวะ = ทุก per วินาที)
    for (let i = 1; i <= images.length; i++) { const last = cuts.at(-1), onBeat = k ? bs.filter(b => b > last + iv * 0.5)[k - 1] : null; cuts.push(r3(onBeat ?? last + per)); if (cuts.at(-1) >= maxDur) break; }
    const kbs = ['in', 'right', 'out', 'left'], sources = [], video = [];
    images.slice(0, cuts.length - 1).forEach((im, i) => { const id = 'p' + (i + 1), portrait = !(im.width && im.height) || im.height >= im.width * 1.1;
      sources.push({ id, path: im.path, kind: 'image', ...(im.width ? { width: im.width, height: im.height } : {}) });
      video.push({ src: id, in: 0, out: r3(cuts[i + 1] - cuts[i]), speed: 1, fit: portrait ? 'crop' : 'blur', kb: kbs[i % 4], crop: { x: 0.5, y: 0.45, zoom: 1 }, transition: { type: 'none', dur: 0 } }); });
    const p = { v: 2, w: 1080, h: 1920, fps: 30, title, sources, video, captions: { on: false, style: 'minimal', words: [] }, zooms: [], texts: [], filter: 'none',
      audio: { voice: 0, music: music ? { src: music, gain: 0.9, duck: 0.9 } : null, sfx: [] } };
    let t = 0; images.slice(0, video.length).forEach((im, i) => { const d = video[i].out; if (im.text) p.texts.push({ t: r3(t + 0.15), e: r3(t + d - 0.1), text: String(im.text), style: 'label', x: 0.06, y: 0.84 }); t += d; });
    const D = r3(t); if (hook) p.texts.unshift({ t: 0, e: Math.min(2.6, D), text: hook, style: 'hook' }); if (cta) p.texts.push({ t: Math.max(0, D - 2.5), e: D, text: cta, style: 'cta' });
    return applyTemplate(normalize(p), template);
  }
  // คำในซับตรงกับวลีที่ AI เลือกไหม (ตัดคำไทยอาจแยกวลีเป็นหลายคำ: นับคำที่เป็นส่วนของวลีด้วย)
  // ช่วงที่มีคนพูด (ใช้ลดเสียงเพลงอัตโนมัติ)
  function speechSpans(p, pad = 0.15) { const out = []; for (const w of p.captions?.words || []) { const a = w.t - pad, b = w.e + pad; if (out.length && a <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], b); else out.push([a, b]); } return out; }

  // แก้ชิ้นวิดีโอแล้ว (ตัด/ลาก/ลบ/เปลี่ยนความเร็ว): ซับ ซูม เอฟเฟกต์ ข้อความ ย้ายตามเนื้อหาเดิม (ผูกกับเวลาในต้นฉบับ) · อันที่อยู่ในช่วงที่ถูกตัดหายไป
  function reanchor(oldP, newP) {
    const src = t => { const a = at(oldP, t); return a ? [a.s.src, a.srcT] : null; }, map = t => { const x = src(t); return x ? toOut(newP, x[0], x[1]) : null; };
    const out = JSON.parse(JSON.stringify(newP));
    if (out.captions?.words) out.captions.words = out.captions.words.map(w => { const t = map(w.t), e = map(Math.max(w.t, w.e - 1e-3)); return t == null ? null : { ...w, t, e: Math.max(t + 0.05, e ?? t + (w.e - w.t)) }; }).filter(Boolean);
    out.zooms = (out.zooms || []).map(z => { const t = map(z.t); return t == null ? null : { ...z, t }; }).filter(Boolean);
    if (out.track?.length) out.track = out.track.map(q => { const t = map(q.t); return t == null ? null : { ...q, t }; }).filter(Boolean);
    if (out.audio?.sfx) out.audio.sfx = out.audio.sfx.map(x => { const t = map(x.t); return t == null ? null : { ...x, t }; }).filter(Boolean);
    const D = duration(out);
    out.texts = (out.texts || []).map(x => { const t = map(x.t) ?? (x.t <= 0.01 ? 0 : null); if (t == null) return null; return { ...x, t, e: Math.min(D, t + (x.e - x.t)) }; }).filter(x => x && x.e > x.t);
    out.overlays = (out.overlays || []).map(x => { const t = map(x.t) ?? (x.t <= 0.01 ? 0 : null); if (t == null) return null; return { ...x, t, e: Math.min(D, t + (x.e - x.t)) }; }).filter(x => x && x.e - x.t > 0.19);
    return out;
  }
  // แยกชิ้นวิดีโอที่เวลา t (บนไทม์ไลน์) เป็น 2 ชิ้น
  function splitAt(p, t) { const a = at(p, t); if (!a || a.local < 0.05 || a.t1 - t < 0.05) return p; const out = JSON.parse(JSON.stringify(p)), s = out.video[a.i]; out.video.splice(a.i, 1, { ...s, out: a.srcT }, { ...s, in: a.srcT, transition: { type: 'none', dur: 0 } }); return out; }
  // ช่องว่างระหว่างคำเวลาแสดงผล: ไทยติดไทย = ชิด (ภาษาไทยไม่เว้นวรรคระหว่างคำ) · มีอังกฤษ/ตัวเลข/อิโมจิ = เว้นวรรค
  const thaiEnd = w => /[\u0E00-\u0E7F]$/.test(w), thaiStart = w => /^[\u0E00-\u0E7F]/.test(w);
  const needSpace = (a, b) => !(thaiEnd(a) && thaiStart(b));
  return { reanchor, splitAt, needSpace, CAPTION_STYLES, FILTERS, SFX, TRANSITIONS, FILLERS, splitWords, wordsFromLines, isFiller, keepRanges, layout, duration, at, toOut, captionAt, zoomAt, trackAt, textsAt, overlaysAt, TEMPLATES, applyTemplate, fromPhotos, normalize, fromPlan, speechSpans, segDur };
});
