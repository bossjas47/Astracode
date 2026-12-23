// แก้วของ V1 · บันได 3 ขั้น เครื่องไหนไหวแค่ไหนได้แค่นั้น
//   lens  = ขอบแก้วหักแสงของที่อยู่ข้างหลัง (SVG feDisplacementMap) · Chromium บนเครื่องที่ใช้เมาส์เท่านั้น
//   frost = แก้วฝ้า (backdrop-filter: blur) · มือถือ Safari Firefox
//   solid = พื้นทึบ · data-lite, ลดความโปร่งใส, เบราว์เซอร์เก่า
// Firefox บอกว่ารองรับ backdrop-filter: url() แต่วาดออกมาเป็นรูโหว่ จึงห้ามเช็กด้วย @supports อย่างเดียว ต้องเช็กเอนจินก่อน
'use strict';
const Glass = (() => {
  const NS = 'http://www.w3.org/2000/svg', root = document.documentElement, svg = document.createElementNS(NS, 'svg'), made = new Map(), N = 1.5, blurOf = { clear: [2.6, .55], calm: [13, 6] }, // [กลางแผ่น, ขอบที่หักแสง] · ตอนอ่านมีตัวหนังสืออยู่ข้างหลัง จึงเบลอทั้งคู่จนอ่านไม่ออก
    soft1 = (x, p) => { const [a, b] = mood === 'clear' && p.parentNode.classList.contains('big') ? [3.6, .55] : blurOf[mood]; x.bl.setAttribute('stdDeviation', a); x.b1.setAttribute('stdDeviation', b); };
  svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
  // แสงหักตามกฎของสเนลล์ผ่านขอบนูน (squircle): u = ระยะจากขอบ 0–1 → ต้องเลื่อนไปหยิบภาพจากด้านในกี่ส่วนของความกว้างขอบ
  const BEND = Array.from({ length: 65 }, (_, i) => { const u = Math.max(.004, i / 64), h = x => (1 - (1 - x) ** 4) ** .25, s = (h(Math.min(1, u + .002)) - h(Math.max(0, u - .002))) / .004, th = Math.atan(s * .9), dv = th - Math.asin(Math.sin(th) / N); return Math.tan(dv) * (h(u) * .9 + .55); }), TOP = Math.max(...BEND);
  function map(w, h, r, b) { // ภาพบอกทิศ: R = แกน x · G = แกน y · 128 = ไม่ขยับ
    const c = document.createElement('canvas'), k = Math.min(1, Math.sqrt(26e4 / (w * h))), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = (i + .5) / k, y = (j + .5) / k, sx = x < w / 2 ? -1 : 1, sy = y < h / 2 ? -1 : 1, qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r), o = (j * W + i) * 4; let nx = 0, ny = 0, dep;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; dep = r - l; nx = sx * qx / l; ny = sy * qy / l; } else if (qx > qy) { dep = r - qx; nx = sx; } else { dep = r - qy; ny = sy; }
      const u = dep / b, m = u >= 1 || u < 0 ? (u < 0 ? BEND[0] / TOP : 0) : BEND[u * 64 | 0] / TOP; d[o] = 128 - nx * m * 127; d[o + 1] = 128 - ny * m * 127; d[o + 2] = 255 * Math.min(1, Math.max(0, (.66 - Math.max(0, u)) / .34)); d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c.toDataURL();
  }
  let tier = 'frost', mood = 'calm', n = 0;
  // Chromium เบลอแล้วขอบขวากับขอบล่างจะโปร่ง ตัวหนังสือข้างหลังจึงโผล่มาคม ๆ · ตัวกรองนี้เติมให้ทึบเต็มแผ่น (Safari กับ Firefox ไม่มีอาการนี้ และไม่รับ url())
  el('feColorMatrix', { values: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1' }, el('filter', { id: 'glassfull', x: 0, y: 0, width: 1, height: 1, 'color-interpolation-filters': 'sRGB' }, svg));
  const can = () => /Chrome\/\d/.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#a)');
  function fit(p) { // ขนาดแผ่นเปลี่ยน: ทำแผนที่ใหม่ครั้งเดียว (ระหว่างแผ่นกำลังพอง ใช้แก้วฝ้าไปก่อน)
    const w = p.offsetWidth, h = p.offsetHeight; if (tier !== 'lens' || w < 20 || h < 20 || p.parentNode.classList.contains('open')) { p.style.removeProperty('backdrop-filter'); return; } // แผงที่กางแล้วใช้แก้วฝ้า: มีไว้อ่าน และเป็นชิ้นที่ใหญ่สุด
    let m = made.get(p); if (!m) { const id = 'lens' + ++n, f = el('filter', { id, x: 0, y: 0, width: 1, height: 1, filterUnits: 'objectBoundingBox', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, svg); m = { id, f, im: el('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'm' }, f), bl: el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 2, result: 's' }, f), b1: el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: .55, result: 'q' }, f), dp: el('feDisplacementMap', { in: 'q', in2: 'm', xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' }, f), km: el('feColorMatrix', { in: 'm', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'k' }, f), co: el('feComposite', { in: 'd', in2: 'k', operator: 'in', result: 'e' }, f), key: '' }; const mg = el('feMerge', {}, f); el('feMergeNode', { in: 's' }, mg); el('feMergeNode', { in: 'e' }, mg); made.set(p, m); }
    const r = Math.min(parseFloat(getComputedStyle(p).borderTopLeftRadius) || 0, w / 2, h / 2), b = Math.min(+p.dataset.bezel || 26, h / 2 - 1), key = [w, h, r, b].join();
    if (m.key !== key) { m.key = key; m.im.setAttribute('width', w); m.im.setAttribute('height', h); m.im.setAttribute('href', map(w, h, r, b)); m.dp.setAttribute('scale', (2 * TOP * b * 1.45).toFixed(1)); }
    soft1(m, p); p.style.backdropFilter = `url(#${m.id}) var(--tune)`;
  }
  const all = f => document.querySelectorAll('.plate').forEach(f);
  const ro = new ResizeObserver(es => es.forEach(e => e.target.dataset.busy == null && fit(e.target)));
  return {
    start() { document.body.append(svg); if (can()) root.style.setProperty('--full', 'url(#glassfull)'); all(p => ro.observe(p)); }, fit, can, get tier() { return tier; },
    set(t) { tier = t === 'lens' && !can() ? 'frost' : t; root.dataset.glass = tier; all(fit); },
    mood(m) { mood = m; root.dataset.mood = m; if (tier === 'lens') made.forEach(soft1); }, // clear = มีไฟอยู่ข้างหลัง เห็นการหักแสงชัด · calm = ตอนอ่าน ฝ้ากว่า
  };
})();
