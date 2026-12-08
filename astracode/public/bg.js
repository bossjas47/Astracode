// พื้นหลังแชต: ฉากเคลื่อนไหว 10 แบบ · รูปของผู้ใช้
// ตั้งในหน้าบัญชี → เก็บในบัญชี (me.bg) ใช้ได้ทั้งเว็บและแอปบนคอม · แคชใน localStorage ให้ขึ้นทันทีก่อนโหลดข้อมูลบัญชี
// ฉากวาดด้วย canvas 2D (ไม่มีไลบรารี): ≤30fps, หยุดเมื่อแท็บซ่อน, ผู้ใช้ตั้ง "ลดการเคลื่อนไหว" = ภาพนิ่งเฟรมเดียว
// เครื่องอ่อน: ลดความละเอียด → ลดเฟรมเรต → ภาพนิ่ง เองตามเวลาวาดที่วัดได้ (ดู start) · วัดด้วย node tests/bench/bg-fps.mjs
// วิธีวาด: ส่วนที่ไม่ขยับวาดครั้งเดียวเก็บไว้ · สนามสี/แสงคำนวณทีละพิกเซลบนบัฟเฟอร์เล็กแล้วขยาย · ปิดท้ายทุกฉากด้วยแสงฟุ้ง (bloom) + เกรนฟิล์ม + ขอบมืด
(() => {
  // ทุกแบบวาดสด · kind เดิม (preset / 3d) คงไว้เพราะค่าที่ลูกค้าเลือกเก็บอยู่ในบัญชีแล้ว
  const SCENES = {
    aurora: ['preset', 'Aurora'], dusk: ['preset', 'Dusk'], ocean: ['preset', 'Ocean'], forest: ['preset', 'Forest'], ember: ['preset', 'Ember'], paper: ['preset', 'Paper'],
    stars: ['3d', 'อวกาศ'], waves: ['3d', 'คลื่นแสง'], shapes: ['3d', 'รูปทรงลอย'], mesh: ['3d', 'ไล่สีนุ่ม'],
  };
  const read = () => { try { return JSON.parse(localStorage.getItem('kbg') || 'null'); } catch { return null; } };
  const write = g => { try { g ? localStorage.setItem('kbg', JSON.stringify(g)) : localStorage.removeItem('kbg'); } catch { /* โหมดส่วนตัว */ } };
  let layer = null, cv = null, raf = 0, cur = null, draw = null, last = 0, onSize = null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function clear() { cancelAnimationFrame(raf); raf = 0; draw = null; if (onSize) removeEventListener('resize', onSize); onSize = null; layer?.remove(); layer = cv = null; document.documentElement.classList.remove('has-kbg', 'kbg-lite'); }
  const onChat = () => /^\/chat(\/|$)/.test(location.pathname); // ใช้เฉพาะหน้าแชต (แอปบนคอมเปิดหน้าแชตเหมือนกัน)
  function mount(g) {
    clear(); if (!g || !g.kind || !onChat()) return;
    layer = document.createElement('div'); layer.id = 'kbg'; layer.setAttribute('aria-hidden', 'true');
    const img = document.createElement('div'); img.className = 'kbg-img';
    if (g.kind === 'img') { img.style.backgroundImage = `url("${String(g.id).replace(/"/g, '')}")`; img.style.backgroundSize = 'cover'; img.style.backgroundPosition = 'center'; }
    else if (SCENES[g.id]?.[0] === g.kind) { cv = document.createElement('canvas'); img.appendChild(cv); img.style.background = '#000'; }
    else return;
    if (g.blur && g.kind !== '3d') { img.style.filter = `blur(${+g.blur}px)`; img.style.transform = 'scale(1.06)'; }
    const dim = document.createElement('div'); dim.className = 'kbg-dim'; dim.style.background = `rgba(0,0,0,${Math.min(.85, Math.max(0, (+g.dim || 0) / 100))})`;
    layer.append(img, dim); document.body.prepend(layer); document.documentElement.classList.add('has-kbg');
    if (cv) start(g.id);
  }

  // ---------- เครื่องมือวาดที่ทุกฉากใช้ ----------
  const TAU = Math.PI * 2, { sin, cos, abs, min, max, sqrt, exp, atan2, round } = Math;
  const rnd = (a = 0, b = 1) => a + Math.random() * (b - a), gss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const mk = (w, h) => { const k = document.createElement('canvas'); k.width = max(1, round(w)); k.height = max(1, round(h)); return k; };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
  const sstep = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  // gradient noise 2 มิติ (Perlin) ค่าราว -1..1 · ตารางสุ่มใหม่ทุกครั้งที่โหลดหน้า
  const PM = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
  { const p = many(256, i => i); for (let i = 255; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PM[i] = p[i & 255]; for (let i = 0; i < 256; i++) { GX[i] = cos(i / 256 * TAU); GY[i] = sin(i / 256 * TAU); } }
  function noise(x, y) {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, i = X & 255, j = Y & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = PM[PM[i] + j], b = PM[PM[i + 1] + j], c = PM[PM[i] + j + 1], d = PM[PM[i + 1] + j + 1];
    const n00 = GX[a] * fx + GY[a] * fy, n10 = GX[b] * (fx - 1) + GY[b] * fy, n01 = GX[c] * fx + GY[c] * (fy - 1), n11 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
    const x0 = n00 + u * (n10 - n00), x1 = n01 + u * (n11 - n01);
    return (x0 + v * (x1 - x0)) * 1.41;
  }
  // สันเขาสุ่ม (midpoint displacement) ค่า 0..1 · wrap = ต่อหัวท้ายได้ ใช้เลื่อนวนไม่มีรอยต่อ
  const ridge = (n, rough, wrap) => {
    const h = new Float32Array(n + 1); h[0] = rnd(); h[n] = wrap ? h[0] : rnd();
    for (let s = n, a = 1; s > 1; s /= 2, a *= rough) for (let i = s / 2; i < n; i += s) h[i] = (h[i - s / 2] + h[i + s / 2]) / 2 + rnd(-a, a) * .5;
    let lo = 9, hi = -9; for (const v of h) { lo = min(lo, v); hi = max(hi, v); } return h.map(v => (v - lo) / (hi - lo || 1));
  };
  const at = (h, u) => { const q = min(.9999, max(0, u)) * (h.length - 1), i = q | 0; return h[i] + (h[i + 1] - h[i]) * (q - i); };
  // ต้นสน: ความกว้างกิ่งแต่ละชั้นสุ่มไว้ครั้งเดียว · fl = -1 วาดกลับหัว (เงาสะท้อนน้ำ)
  const pineT = () => { const n = 6 + (Math.random() * 4 | 0); return many(n, k => (k + 1) / n * rnd(.82, 1.12)); };
  const pine = (c, x, y, h, w, tr, fl = 1) => {
    const Y = f => y - fl * h * (1 - f), n = tr.length;
    c.moveTo(x, Y(0));
    for (let k = 0; k < n; k++) { const f = (k + 1) / n * .88; c.lineTo(x - w * tr[k], Y(f)); if (k < n - 1) c.lineTo(x - w * tr[k] * .38, Y(f - .05)); }
    c.lineTo(x - w * .06, Y(.88)); c.lineTo(x - w * .06, Y(1)); c.lineTo(x + w * .06, Y(1)); c.lineTo(x + w * .06, Y(.88));
    for (let k = n - 1; k >= 0; k--) { const f = (k + 1) / n * .88; if (k < n - 1) c.lineTo(x + w * tr[k] * .38, Y(f - .05)); c.lineTo(x + w * tr[k], Y(f)); }
    c.closePath();
  };
  // sprite วาดครั้งเดียวแล้วใช้ซ้ำ (เร็วกว่าสร้าง gradient ทุกจุดทุกเฟรม)
  const SPR = {};
  const sprite = (key, size, paint) => SPR[key] || (SPR[key] = (() => { const k = mk(size, size); paint(k.getContext('2d'), size / 2); return k; })());
  const radial = (x, r, h, st) => { const g = x.createRadialGradient(r, r, 0, r, r, r); for (const [s, a] of st) g.addColorStop(s, rgba(h, a)); x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2); };
  const dotS = h => sprite('d' + h, 64, (x, r) => radial(x, r, h, [[0, 1], [.1, .8], [.25, .42], [.45, .16], [.7, .04], [1, 0]])); // แสงจุดฟุ้ง
  const discS = h => sprite('b' + h, 96, (x, r) => radial(x, r, h, [[0, .42], [.7, .5], [.88, .78], [.95, .35], [1, 0]])); // โบเก้ (วงกลมหลุดโฟกัส ขอบสว่าง)
  const starS = h => sprite('s' + h, 96, (x, r) => { // ดาวสว่างมีแฉกแสง
    radial(x, r, h, [[0, 1], [.07, .75], [.2, .22], [.45, .05], [1, 0]]);
    for (const v of [0, 1]) { const g = v ? x.createLinearGradient(r, 0, r, r * 2) : x.createLinearGradient(0, r, r * 2, r); g.addColorStop(0, rgba(h, 0)); g.addColorStop(.5, rgba(h, .85)); g.addColorStop(1, rgba(h, 0)); x.fillStyle = g; v ? x.fillRect(r - .8, 0, 1.6, r * 2) : x.fillRect(0, r - .8, r * 2, 1.6); }
  });
  let GRAIN = null;
  const grainT = () => GRAIN || (GRAIN = (() => { const k = mk(160, 160), x = k.getContext('2d'), im = x.createImageData(160, 160); for (let i = 0; i < im.data.length; i += 4) { const v = gss(); im.data[i] = im.data[i + 1] = im.data[i + 2] = v > 0 ? 255 : 0; im.data[i + 3] = min(255, abs(v) * 300); } x.putImageData(im, 0, 0); return k; })()); // เกรน: จุดขาว/ดำโปร่งใส วาดแบบ source-over ได้ เร็วกว่า overlay

  // ---------- ฉาก · S = { W, H, d } ขนาดผืนผ้าใบและตัวคูณความคมชัด อ่านใหม่ทุกเฟรมเพราะหน้าต่างย่อขยายได้ ----------
  function scene(id, c, S) {
    let T = rnd(0, 60), gpat = null; // T = วินาที (สุ่มจุดเริ่มให้ไม่ซ้ำกันทุกครั้งที่เปิด)
    const fx = {}, lo = {};
    const reset = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.imageSmoothingEnabled = true; };
    const vg = (y0, y1, st, k = c) => { const g = k.createLinearGradient(0, y0, 0, y1); for (const [s, h, a = 1] of st) g.addColorStop(s, rgba(h, a)); return g; };
    const FALL = [[0, 1], [.15, .78], [.32, .45], [.5, .2], [.7, .06], [1, 0]]; // ไล่แสงแบบเกาส์ ขอบนุ่มกว่าไล่ตรง
    const glow = (x, y, r, h, a = 1, sx = 1, k = c) => { if (r <= 0 || a <= 0) return; const g = k.createRadialGradient(0, 0, 0, 0, 0, r); for (const [s, q] of FALL) g.addColorStop(s, rgba(h, a * q)); k.save(); k.globalAlpha = 1; k.translate(x, y); k.scale(sx, 1); k.fillStyle = g; k.fillRect(-r, -r, r * 2, r * 2); k.restore(); };
    const spot = (img, x, y, r, a = 1) => { if (a <= .004 || r <= 0) return; c.globalAlpha = min(1, a); c.drawImage(img, x - r, y - r, r * 2, r * 2); };
    const sized = (f, key = () => S.W + 'x' + S.H) => { let k = '', v = null; return () => { const kk = key(); if (kk !== k) { k = kk; v = f(); } return v; }; };
    // ฉากหลังที่ไม่ขยับ (ฟ้า + แสงฟุ้งนิ่ง) วาดครั้งเดียวต่อขนาดจอ
    const backdrop = (st, paint) => sized(() => { const { W, H } = S, k = mk(W, H), x = k.getContext('2d'); x.fillStyle = vg(0, H, st, x); x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; paint?.(x, W, H, max(W, H), min(W, H)); return k; });
    // แสงฟุ้งก้อนใหญ่ที่ขยับ: วาดบนบัฟเฟอร์ 1/6 แล้วขยายทีเดียว ลดงานเติมพิกเซลหลายสิบเท่า · y0/y1 = ประกอบกลับเฉพาะแถบนั้น
    const soft = (op, paint, y0 = 0, y1 = S.H) => {
      const { W, H } = S, w = max(8, W / 6 | 0), h = max(8, H / 6 | 0);
      if (!lo.k || lo.k.width !== w || lo.k.height !== h) { lo.k = mk(w, h); lo.x = lo.k.getContext('2d'); }
      const x = lo.x, a = max(0, Math.floor(y0 / H * h)), b = min(h, Math.ceil(y1 / H * h)); if (b <= a) return;
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, w, h); x.setTransform(w / W, 0, 0, h / H, 0, 0); x.globalCompositeOperation = op;
      paint(x);
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = op; c.globalAlpha = 1; c.drawImage(lo.k, 0, a, w, b - a, 0, a * H / h, W, (b - a) * H / h); c.restore();
    };
    // ปิดท้าย: bloom (ย่อภาพ 1/8 และ 1/32 ยกกำลังสองให้เหลือแต่ส่วนสว่าง แล้วขยายบวกกลับ) · ขอบมืด · เกรนฟิล์ม
    function finish({ bloom = 0, vig = .45, vc = '#000000', grain = .06 } = {}) {
      const { W, H } = S; reset();
      if (bloom) {
        if (fx.w !== W || fx.h !== H) { fx.w = W; fx.h = H; fx.l = [2, 4, 8, 16].map(q => { const k = mk(max(4, W / q), max(4, H / q)); k.x = k.getContext('2d'); return k; }); }
        let src = c.canvas; fx.l.forEach((k, i) => { k.x.globalCompositeOperation = 'copy'; k.x.drawImage(src, 0, 0, k.width, k.height); if (i === 2) { k.x.globalCompositeOperation = 'multiply'; k.x.drawImage(k, 0, 0); } src = k; });
        const a = fx.l[2]; a.x.globalCompositeOperation = 'lighter'; a.x.drawImage(fx.l[3], 0, 0, a.width, a.height);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = bloom * .8; c.drawImage(a, 0, 0, W, H);
      }
      if (vig) { const M = max(W, H), g = c.createRadialGradient(W / 2, H / 2, M * .22, W / 2, H / 2, M * .78); g.addColorStop(0, rgba(vc, 0)); g.addColorStop(1, rgba(vc, vig)); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, W, H); }
      if (grain) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = grain; c.fillStyle = gpat || (gpat = c.createPattern(grainT(), 'repeat')); c.fillRect(0, 0, W, H); }
      reset();
    }

    if (id === 'aurora') { // แสงเหนือเหนือทะเลสาบ: ม่านแสงพลิ้วสามชั้น ทางช้างเผือก ดาวกะพริบ ภูเขา ต้นสนริมฝั่ง เงาสะท้อนบนน้ำกระเพื่อม
      const HZ = .73, far = ridge(256, .58), near = ridge(256, .5);
      const trees = many(38, i => { const e = rnd() ** 1.5; return { u: i % 2 ? .25 - e * .32 : .75 + e * .32, h: .03 + e * .19 * rnd(.75, 1.15), w: rnd(.2, .27), tr: pineT() }; }).sort((a, b) => a.h - b.h);
      const tw = many(34, () => ({ x: rnd(), y: rnd() ** 1.3 * .8, p: rnd(TAU), s: rnd(.5, 1.6), m: rnd(.35, 1) }));
      const rip = many(70, () => ({ u: rnd(-.1, 1.1), v: rnd() ** 1.7, l: rnd(.04, .2), p: rnd(TAU) }));
      const CUR = [ // ม่านแสง: ล่างคมเขียวขาว ไล่ขึ้นเป็นฟ้า-ม่วง เหมือนแสงเหนือจริง
        { y: .47, amp: .08, hh: .3, f: 1.2, s: .045, a: 1, st: [[0, '#d8fff0', 0], [.025, '#c8ffe8', 1], [.1, '#5cf7b2', .9], [.32, '#1fd39a', .42], [.6, '#3c7bff', .14], [.85, '#b45cff', .07], [1, '#b45cff', 0]] },
        { y: .37, amp: .1, hh: .36, f: .85, s: -.03, a: .75, st: [[0, '#b8fff6', 0], [.14, '#7ff5e0', .5], [.3, '#38e8c8', .42], [.55, '#2f8cff', .18], [.8, '#c060ff', .08], [1, '#c060ff', 0]] },
        { y: .27, amp: .06, hh: .25, f: 1.7, s: .02, a: .5, st: [[0, '#ffc2f0', 0], [.22, '#ff9fe2', .3], [.45, '#b56dff', .24], [.75, '#6b4bff', .08], [1, '#6b4bff', 0]] },
      ];
      let ab = null;
      const base = sized(() => { // ฟ้า + ทางช้างเผือก + ดาว + ผิวน้ำ: วาดครั้งเดียวต่อขนาดจอ
        const { W, H, d } = S, M = max(W, H), hz = H * HZ, k = mk(W, H), x = k.getContext('2d');
        let g = x.createLinearGradient(0, 0, 0, hz); [[0, '#010209'], [.42, '#020c1f'], [.78, '#062033'], [1, '#0d3a46']].forEach(([s, h]) => g.addColorStop(s, h)); x.fillStyle = g; x.fillRect(0, 0, W, hz + 1);
        g = x.createLinearGradient(0, hz, 0, H); [[0, '#082a36'], [.35, '#041621'], [1, '#01050a']].forEach(([s, h]) => g.addColorStop(s, h)); x.fillStyle = g; x.fillRect(0, hz, W, H - hz);
        x.save(); x.beginPath(); x.rect(0, 0, W, hz); x.clip(); x.translate(W * .62, hz * .38); x.rotate(-.55); x.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 40; i++) { const px = gss() * M * .7, py = gss() * M * .05, r = M * rnd(.04, .1), gg = x.createRadialGradient(px, py, 0, px, py, r); gg.addColorStop(0, `rgba(150,170,255,${rnd(.025, .06)})`); gg.addColorStop(1, 'rgba(150,170,255,0)'); x.fillStyle = gg; x.fillRect(px - r, py - r, r * 2, r * 2); }
        x.fillStyle = '#dfe6ff'; for (let i = 0; i < M / d * 1.4; i++) { x.globalAlpha = rnd(.08, .45); const r = rnd(.3, .9) * d; x.fillRect(gss() * M * .75, gss() * M * .045, r, r); }
        x.restore();
        const n = W / d * (hz / d) / 1100, COL = ['#ffffff', '#d6e4ff', '#fff0d8', '#cfe9ff'];
        for (let i = 0; i < n; i++) {
          const px = rnd(0, W), py = hz * rnd() ** 1.25, r = (rnd() ** 5 * 1.5 + .35) * d, a = rnd(.25, 1) * (1 - py / hz * .7);
          x.fillStyle = COL[i % 4]; x.globalAlpha = a; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
          if (py > hz * .55) { x.globalAlpha = a * .22; x.beginPath(); x.ellipse(px, 2 * hz - py, r * 1.6, r * .7, 0, 0, TAU); x.fill(); } // ดาวสะท้อนน้ำ
        }
        x.globalAlpha = 1; x.globalCompositeOperation = 'lighter'; glow(W * .5, hz, M * .55, '#20e0a8', .08, 1.8, x); // ฟ้าเรืองเขียวเหนือขอบฟ้า
        return k;
      });
      const ridgeL = (h, b, a, fl) => { const { W, H } = S, hz = H * HZ; for (let i = 0; i <= 128; i++) { const u = i / 128, y = hz - fl * H * (b + a * at(h, u)); i ? c.lineTo(u * W, y) : c.moveTo(0, y); } };
      return dt => {
        const { W, H, d } = S, M = max(W, H), hz = H * HZ; T += dt / 1000;
        reset(); c.drawImage(base(), 0, 0);
        c.globalCompositeOperation = 'lighter';
        for (const s of tw) spot(starS('#e8f0ff'), s.x * W, s.y * hz, (5 + 9 * s.m) * d, s.m * (.3 + .7 * (.5 + .5 * sin(T * s.s * 2 + s.p)) ** 3));
        // ม่านแสงวาดบนบัฟเฟอร์ 1/4 แล้วขยาย: ฟุ้งเองโดยไม่ต้องเบลอ
        const bw = max(48, W / 4 | 0), bh = max(24, hz / 4 | 0);
        if (!ab || ab.width !== bw || ab.height !== bh) { ab = mk(bw, bh); ab.x = ab.getContext('2d'); ab.g = CUR.map(k => { const g = ab.x.createLinearGradient(0, 0, 0, -1); k.st.forEach(([s, h, a]) => g.addColorStop(s, rgba(h, a))); return g; }); }
        const x = ab.x; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, bw, bh); x.globalCompositeOperation = 'lighter';
        CUR.forEach((k, ci) => {
          x.fillStyle = ab.g[ci];
          for (let i = 0; i < bw; i++) {
            const u = i / bw, env = sstep(-.25, .35, noise(u * 1.5 * k.f - T * k.s * .8, ci * 3.7 + T * .02));
            if (env < .02) continue;
            const yb = (k.y + k.amp * noise(u * 2 * k.f + T * k.s, ci * 7.1) + .02 * sin(u * 11 * k.f + T * .5 + ci)) / HZ * bh;
            const hh = k.hh * (.65 + .45 * noise(u * 3.2 + ci, T * .06)) / HZ * bh;
            const ray = .45 + .55 * (.5 + .5 * noise(u * 90 * k.f + T * .7 * (ci % 2 ? -1 : 1), T * .5 + ci * 9));
            x.globalAlpha = min(1, k.a * env * ray); x.setTransform(1, 0, 0, hh, i, yb); x.fillRect(0, -1, 1.2, 1); // ไล่สีหน่วยเดียว ยืดตามความสูงม่าน
          }
        });
        x.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = 1; c.drawImage(ab, 0, 0, W, hz);
        // ภูเขาสองชั้น · ขอบสันโดนแสงเหนือ
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        c.beginPath(); ridgeL(far, .015, .17, 1); c.lineTo(W, hz); c.lineTo(0, hz); c.fillStyle = '#0a1826'; c.fill();
        c.beginPath(); ridgeL(far, .015, .17, 1); c.strokeStyle = 'rgba(110,255,200,.16)'; c.lineWidth = 1.2 * d; c.stroke();
        c.beginPath(); ridgeL(near, 0, .07, 1); c.lineTo(W, hz); c.lineTo(0, hz); c.fillStyle = '#050c15'; c.fill();
        // เงาสะท้อน: ตัดม่านแสงเป็นแถบบาง เลื่อนซ้ายขวาตามคลื่น (ยิ่งใกล้ยิ่งกระเพื่อมแรง)
        const lh = H - hz, sh = max(2, 3 * d | 0), kb = bh / hz;
        c.globalCompositeOperation = 'lighter';
        for (let y = 0; y < lh; y += sh) { const k = y / lh, off = sin(y / d * .11 + T * 1.3) * (1 + k * 7) * d + sin(y / d * .037 - T * .7) * 3 * d; c.globalAlpha = .34 * (1 - k * .55); c.drawImage(ab, 0, max(0, (hz - y - sh) * kb), bw, max(.5, sh * kb), off, hz + y, W, sh); }
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        c.beginPath(); ridgeL(far, .015, .17, -1); c.lineTo(W, hz); c.lineTo(0, hz); c.fillStyle = '#06121c'; c.fill();
        c.beginPath(); ridgeL(near, 0, .07, -1); c.lineTo(W, hz); c.lineTo(0, hz); c.fillStyle = '#03080f'; c.fill();
        c.globalCompositeOperation = 'lighter'; c.fillStyle = '#9ff5da';
        for (const r of rip) { c.globalAlpha = .05 + .05 * sin(T * 1.6 + r.p); c.fillRect(((r.u + T * .004 * (1 + r.v)) % 1.2 - .1) * W, hz + r.v * lh, r.l * W * (.4 + r.v), max(1, d * (.6 + r.v))); }
        c.globalCompositeOperation = 'source-over'; c.fillStyle = '#010307'; c.globalAlpha = 1;
        c.beginPath(); for (const t of trees) pine(c, t.u * W, hz + 2 * d, t.h * H, t.h * H * t.w, t.tr); c.fill();
        c.globalAlpha = .55; c.beginPath(); for (const t of trees) pine(c, t.u * W, hz + 2 * d, t.h * H * .9, t.h * H * t.w, t.tr, -1); c.fill();
        finish({ bloom: .32, vig: .5 });
      };
    }

    if (id === 'dusk') { // พระอาทิตย์ตกหลังทิวเขาห้าชั้น: แสงฟุ้ง ลำแสง เมฆเรืองสี หมอกในหุบ ฝูงนกบินผ่าน
      const LY = [
        { b: .70, a: .17, c: ['#c9667d', '#a9506f'], s: .0016, m: '#f2a27e' },
        { b: .765, a: .15, c: ['#97436b', '#74335f'], s: .003, m: '#d27585' },
        { b: .83, a: .13, c: ['#62295a', '#4a1f50'], s: .005, m: '#a04f78' },
        { b: .9, a: .11, c: ['#34173f', '#271233'], s: .008, m: '#6e3466' },
        { b: .985, a: .1, c: ['#170b20', '#0d0714'], s: .013, m: null },
      ].map((l, i) => ({ ...l, h: ridge(256, .52 + i * .03, true) }));
      const pines = many(80, () => ({ p: rnd(), h: rnd(.015, .045), w: rnd(.25, .35), tr: pineT() }));
      const CL = many(8, i => ({ x: rnd(-.3, 1), y: i < 4 ? rnd(.1, .26) : rnd(.36, .55), w: rnd(.25, .55), h: rnd(.035, .07), v: rnd(.004, .011) }));
      const mist = many(12, i => ({ l: i % 4, x: rnd(), r: rnd(.18, .32), v: rnd(.004, .01) * (i % 2 ? 1 : -1) }));
      const clouds = sized(() => CL.map(k => { // เมฆ: ก้อนฟุ้งหลายสิบก้อนยืดแนวนอน แล้วย้อมสีให้ขอบล่างสว่างรับแดด
        const { W, H } = S, w = k.w * W, h = k.h * H * 2.2, cv = mk(w, h), x = cv.getContext('2d'), lo = k.y > .3;
        const puff = (n, a, op) => { x.globalCompositeOperation = op; for (let i = 0; i < n; i++) { const u = min(.95, max(.05, .5 + gss() * .42)), env = sin(u * Math.PI), px = u * w, py = h * (.55 + gss() * .22 * env), r = h * rnd(.07, .3) * (.35 + env * .65), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.setTransform(1.9, 0, 0, 1, px * -.9, 0); x.fillRect(px - r, py - r, r * 2, r * 2); } };
        puff(80, .45, 'source-over'); puff(22, .5, 'destination-out'); // ก้อนฟู แล้วเจาะรูให้ขอบไม่เรียบ
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-in';
        const g = x.createLinearGradient(0, 0, 0, h); (lo ? [[0, '#c0607a'], [.55, '#ff9f7a'], [1, '#ffd6a0']] : [[0, '#6b2f6e'], [.6, '#d4708f'], [1, '#ffb0a0']]).forEach(([s, cc]) => g.addColorStop(s, cc)); x.fillStyle = g; x.fillRect(0, 0, w, h);
        return cv;
      }));
      const SX = .6, SY = .665, bg = backdrop([[0, '#120a2c'], [.26, '#36195a'], [.46, '#83305f'], [.6, '#d0584f'], [.7, '#f4924f'], [.77, '#ffc77e'], [1, '#ffd79a']], (x, W, H, M, m) => {
        const sx = W * SX, sy = H * SY, R = m * .07;
        glow(sx, sy, M * .85, '#ff7040', .32, 1, x); glow(sx, sy, M * .32, '#ffa860', .45, 1.4, x); glow(sx, sy, R * 3.2, '#ffe0a8', .85, 1, x);
        x.globalCompositeOperation = 'source-over'; const sg = x.createRadialGradient(sx, sy - R * .2, 0, sx, sy, R); sg.addColorStop(0, '#fffdf2'); sg.addColorStop(.7, '#ffefc4'); sg.addColorStop(1, '#ffd890'); x.fillStyle = sg; x.beginPath(); x.arc(sx, sy, R, 0, TAU); x.fill();
      });
      return dt => {
        const { W, H, d } = S, M = max(W, H), m = min(W, H), sec = dt / 1000; T += sec;
        reset(); c.drawImage(bg(), 0, 0);
        const sx = W * SX, sy = H * SY, R = m * .07;
        soft('lighter', x => { // ลำแสงหมุนช้า
          const rg = x.createRadialGradient(sx, sy, R, sx, sy, M * .9); rg.addColorStop(0, 'rgba(255,214,160,.08)'); rg.addColorStop(.6, 'rgba(255,214,160,.02)'); rg.addColorStop(1, 'rgba(255,214,160,0)'); x.fillStyle = rg;
          for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + T * .012, w = .012 + .012 * (.5 + .5 * sin(i * 7.7)); x.globalAlpha = .5 + .5 * sin(T * .35 + i * 2.1); x.beginPath(); x.moveTo(sx, sy); x.arc(sx, sy, M, a - w, a + w); x.fill(); }
        });
        c.globalAlpha = 1;
        const cs = clouds(); CL.forEach((k, i) => { k.x += k.v * sec; if (k.x > 1.05) k.x = -k.w - .05; c.globalAlpha = .7; c.drawImage(cs[i], k.x * W, k.y * H - cs[i].height / 2); });
        const ph = (T % 46) / 46; // ฝูงนกรูปตัววี บินผ่านทุก ~46 วินาที
        if (ph < .62) {
          const bx = (-.12 + ph / .62 * 1.3) * W, by = H * (.34 + .05 * sin(ph * 5)); c.strokeStyle = '#2a0f2e'; c.lineWidth = 1.3 * d; c.lineCap = 'round'; c.globalAlpha = .75; c.beginPath();
          for (let i = 0; i < 9; i++) { const k = Math.ceil(i / 2), sd = i % 2 ? 1 : -1, x = bx - k * .02 * W, y = by + sd * k * .014 * H, f = sin(T * 7 + i * 1.7), s = 6 * d * (1 - k * .04); c.moveTo(x - s, y - f * s * .55); c.quadraticCurveTo(x - s * .45, y - s * .15, x, y + s * .1); c.quadraticCurveTo(x + s * .45, y - s * .15, x + s, y - f * s * .55); }
          c.stroke();
        }
        LY.forEach((l, li) => {
          const off = T * l.s, top = H * (l.b - l.a), g = c.createLinearGradient(0, top, 0, H * l.b); g.addColorStop(0, l.c[0]); g.addColorStop(1, l.c[1]);
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.moveTo(0, H);
          for (let i = 0; i <= 160; i++) { const u = i / 160; c.lineTo(u * W, H * (l.b - l.a * at(l.h, (u * .7 + off) % 1))); }
          c.lineTo(W, H); c.fill();
          if (li === 4) { c.beginPath(); for (const p of pines) { const u = (((p.p - off) % 1) + 1) % 1 / .7; if (u > 1.03) continue; pine(c, u * W, H * (l.b - l.a * at(l.h, p.p)) + 2 * d, p.h * H, p.h * H * p.w, p.tr); } c.fill(); }
          if (l.m) { // หมอกในหุบ: ฐานชั้นจางเป็นสีฟ้า + ก้อนหมอกลอย
            c.fillStyle = vg(H * (l.b - l.a * .5), H * (l.b + l.a * .4), [[0, l.m, 0], [.58, l.m, .35], [1, l.m, 0]]); c.fillRect(0, H * (l.b - l.a * .5), W, H * l.a * .9);
            const my = H * (l.b - l.a * .1); soft('source-over', x => { for (const s of mist) if (s.l === li) { s.x = (s.x + s.v * sec + 1.4) % 1.4; glow((s.x - .2) * W, my, s.r * m * .6, l.m, .22, 5, x); } }, my - m * .2, my + m * .2);
          }
        });
        finish({ bloom: .28, vig: .38 });
      };
    }

    if (id === 'ocean') { // ใต้ทะเล: ลายแสงระยิบใต้ผิวน้ำ ลำแสงส่อง ฝูงปลาว่ายวน ฟองอากาศ ฝุ่นทะเล สาหร่ายไหว
      const rays = many(11, () => ({ x: rnd(-.1, 1), w: rnd(.015, .05), s: rnd(.1, .3), p: rnd(TAU), a: rnd(.4, 1) }));
      const snow = many(150, () => ({ x: rnd(), y: rnd(), z: rnd() ** 1.5, p: rnd(TAU) }));
      const STR = [.16, .58, .84], nb = init => ({ x: Math.random() < .7 ? STR[rnd(0, 3) | 0] + gss() * .01 : rnd(), y: init ? rnd(.1, 1.05) : rnd(1, 1.08), r: rnd(1.2, 4.6), v: init ? .1 : 0, p: rnd(TAU) });
      const bub = many(40, () => nb(true));
      const kelp = many(14, i => ({ x: (i + rnd(.1, .9)) / 14, h: rnd(.16, .4), w: rnd(5, 10), p: rnd(TAU), s: rnd(.5, .9), back: i % 3 !== 0 }));
      const fish = many(80, () => ({ a: rnd(TAU), r: .35 + .65 * rnd() ** .7, dy: gss(), s: rnd(.8, 1.25), p: rnd(TAU) }));
      const rock = ridge(128, .6);
      let cb = null, fr = 0;
      const kelpD = back => {
        const { H, d } = S; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.lineCap = 'round';
        c.strokeStyle = c.fillStyle = back ? 'rgba(14,70,80,.5)' : '#04181c';
        for (const k of kelp) {
          if (k.back !== back) continue;
          const N = 16, L = k.h * H / N; let x = k.x * S.W, y = H * 1.01;
          for (let n = 0; n < N; n++) {
            const a = -Math.PI / 2 + sin(T * k.s - n * .32 + k.p) * .16 * (n / N + .2), nx = x + cos(a) * L, ny = y + sin(a) * L;
            c.lineWidth = k.w * d * (1 - n / N * .6) * (back ? .7 : 1); c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke();
            if (n > 1) { const sd = n % 2 ? 1 : -1, la = a + sd * (1.05 + .2 * sin(T * k.s * 1.3 + n)); c.beginPath(); c.ellipse(nx + cos(la) * L * .55, ny + sin(la) * L * .55, L * .62, L * .2, la, 0, TAU); c.fill(); } // ใบเรียงสลับข้าง ไหวตามน้ำ
            x = nx; y = ny;
          }
        }
      };
      const bg = backdrop([[0, '#1d9fc6'], [.16, '#0f73a3'], [.45, '#07406e'], [.75, '#041f42'], [1, '#020a1b']], (x, W, H, M) => glow(W * .5, -H * .05, M * .5, '#c8f6ff', .35, 2.2, x));
      return dt => {
        const { W, H, d } = S, m = min(W, H), sec = dt / 1000; T += sec;
        reset(); c.drawImage(bg(), 0, 0);
        // ลายแสงระยิบ (caustics) คำนวณทีละพิกเซลบนบัฟเฟอร์เล็ก เฟรมเว้นเฟรม
        const bw = min(128, max(24, W / 3 | 0)), bh = max(8, round(bw * H * .42 / W));
        if (!cb || cb.width !== bw || cb.height !== bh) { cb = mk(bw, bh); cb.x = cb.getContext('2d'); cb.im = cb.x.createImageData(bw, bh); fr = 0; }
        if (fr++ % 2 === 0) {
          const D = cb.im.data, k = 9.5 / bw, tt = T * .3 + 23;
          for (let j = 0, o = 0; j < bh; j++) {
            const fade = (1 - j / bh) ** 1.6;
            for (let i = 0; i < bw; i++, o += 4) {
              const p0 = i * k - 250, p1 = j * k - 250; let i0 = p0, i1 = p1, cc = 1;
              for (let n = 0; n < 4; n++) { const t2 = tt * (1 - 3.5 / (n + 1)), a0 = p0 + cos(t2 - i0) + sin(t2 + i1), a1 = p1 + sin(t2 - i1) + cos(t2 + i0); i0 = a0; i1 = a1; const q0 = p0 / (sin(i0 + t2) / .005), q1 = p1 / (cos(i1 + t2) / .005); cc += 1 / sqrt(q0 * q0 + q1 * q1); }
              const v = abs(1.17 - (cc / 4) ** 1.4) ** 7 * fade;
              D[o] = 150 * v; D[o + 1] = 235 * v; D[o + 2] = 255 * v; D[o + 3] = 255;
            }
          }
          cb.x.putImageData(cb.im, 0, 0);
        }
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = .85; c.drawImage(cb, 0, 0, W, H * .42);
        soft('lighter', q => { // ลำแสงส่องจากผิวน้ำ
          const rg = q.createLinearGradient(0, 0, 0, H * .95); rg.addColorStop(0, 'rgba(170,235,255,.2)'); rg.addColorStop(.5, 'rgba(170,235,255,.06)'); rg.addColorStop(1, 'rgba(170,235,255,0)'); q.fillStyle = rg;
          for (const r of rays) { const x = (r.x + .025 * sin(T * r.s + r.p)) * W, w = r.w * W, sl = H * .28; q.globalAlpha = r.a * (.45 + .55 * (.5 + .5 * sin(T * r.s * 1.9 + r.p))); q.beginPath(); q.moveTo(x - w * .5, 0); q.lineTo(x + w * .5, 0); q.lineTo(x + w * 1.8 + sl, H * .95); q.lineTo(x - w * 1.2 + sl, H * .95); q.fill(); }
        });
        kelpD(true);
        c.fillStyle = vg(H * .82, H, [[0, '#062033'], [1, '#01070f']]); c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 96; i++) { const u = i / 96; c.lineTo(u * W, H * (.94 - .1 * at(rock, u) ** 1.5)); } c.lineTo(W, H); c.fill();
        // ฝูงปลาว่ายวนเป็นวง (bait ball) จุดศูนย์กลางลอยช้า ๆ · ปลาตัวที่หันข้างจะวาวแสง
        const cx = W * (.5 + .3 * sin(T * .05)), cy = H * (.42 + .1 * sin(T * .083 + 1)), Rs = m * .17; c.fillStyle = '#d9f4ff';
        for (const f of fish) {
          const ang = f.a + T * .32 * f.s, dep = sin(ang), x = cx + cos(ang) * Rs * f.r * 1.5, y = cy + dep * Rs * f.r * .42 + f.dy * Rs * .16, hd = atan2(cos(ang) * .42, -dep * 1.5), sz = (4.2 + 1.6 * dep) * d * f.s, co = cos(hd), si = sin(hd);
          c.setTransform(co, si, -si, co, x, y); c.globalAlpha = .28 + .22 * dep + .3 * abs(sin(ang * 2 + f.p)) ** 4;
          c.beginPath(); c.ellipse(0, 0, sz * 1.25, sz * .38, 0, 0, TAU); c.moveTo(-sz * 1.05, 0); c.lineTo(-sz * 1.75, -sz * .42); c.lineTo(-sz * 1.75, sz * .42); c.fill();
        }
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.lineWidth = .9 * d;
        for (let i = 0; i < bub.length; i++) {
          const b = bub[i]; b.v = min(.16, b.v + sec * .05); b.y -= (b.v + b.r * .006) * sec; if (b.y < -.03) { bub[i] = nb(false); continue; }
          const x = (b.x + .006 * sin(T * 3.2 + b.p + b.y * 9)) * W, y = b.y * H, r = b.r * d * (1.25 - b.y * .4);
          c.globalAlpha = .55; c.strokeStyle = 'rgba(215,248,255,.7)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.fillStyle = 'rgba(190,240,255,.08)'; c.fill();
          c.globalAlpha = .9; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - r * .38, y - r * .38, r * .22, 0, TAU); c.fill();
        }
        c.globalCompositeOperation = 'lighter'; c.fillStyle = '#cfefff';
        for (const s of snow) {
          s.y += sec * (.004 + .01 * s.z); s.x += sec * .003 * sin(T * .4 + s.p); if (s.y > 1.02) { s.y = -.02; s.x = rnd(); }
          const x = s.x * W, y = s.y * H; if (s.z > .82) spot(dotS('#bfeaff'), x, y, (3 + 6 * s.z) * d, .25); else { c.globalAlpha = .18 + .4 * s.z; const r = (.5 + 1.3 * s.z) * d; c.fillRect(x, y, r, r); }
        }
        kelpD(false);
        finish({ bloom: .3, vig: .55 });
      };
    }

    if (id === 'forest') { // ป่าสนคืนเดือนหงาย: ดวงจันทร์ ลำแสงจันทร์ หมอกลอยระหว่างแนวไม้ หิ่งห้อยกะพริบเป็นจังหวะ หญ้าไหว
      const LY = [
        { b: .63, n: 80, h: [.04, .085], c: '#18383f', f: '#6d9a96' },
        { b: .71, n: 52, h: [.08, .15], c: '#0e262d', f: '#4a7774' },
        { b: .82, n: 30, h: [.15, .28], c: '#071519', f: '#2d5251' },
        { b: 1.02, n: 10, h: [.6, 1.05], c: '#010506', f: null, edge: true },
      ].map(l => ({ ...l, g: ridge(64, .5), t: many(l.n, () => ({ u: l.edge ? (Math.random() < .5 ? rnd(-.06, .16) : rnd(.84, 1.06)) : rnd(-.03, 1.03), h: rnd(...l.h), w: rnd(.17, .24), tr: pineT() })) }));
      const stars = many(110, () => ({ x: rnd(), y: rnd() ** 1.2 * .55, r: rnd(.3, 1.1), p: rnd(TAU), s: rnd(.5, 2) }));
      const fog = many(15, i => ({ l: i % 3, x: rnd(-.2, 1.2), r: rnd(.15, .3), v: rnd(.003, .009) * (i % 2 ? 1 : -1) }));
      const ff = many(56, i => ({ g: i < 26 ? 1 : 2, x: rnd(), y: rnd(.45, .98), sd: rnd(100), per: rnd(2.6, 6), o: rnd(10), s: rnd(.6, 1.3) }));
      const grass = many(260, () => ({ x: rnd(), h: rnd(.015, .055), b: rnd(-1, 1) }));
      const fly = (g, sec) => { // หิ่งห้อย: ลอยตามกระแสลม (noise) กะพริบสองจังหวะแล้วดับ
        const { W, H, d } = S; c.globalCompositeOperation = 'lighter';
        for (const f of ff) {
          if (f.g !== g) continue;
          const a = noise(f.x * 3 + f.sd, f.y * 3 + T * .07) * TAU * 1.5; f.x += cos(a) * sec * .012 * f.s; f.y = min(1, max(.42, f.y + sin(a) * sec * .012 * f.s));
          if (f.x < -.02) f.x = 1.02; if (f.x > 1.02) f.x = -.02;
          const k = ((T + f.o) % f.per) / f.per, b = exp(-(((k - .1) / .04) ** 2)) + .55 * exp(-(((k - .2) / .03) ** 2)), z = g === 2 ? 1.5 : 1;
          spot(dotS('#c6ff4d'), f.x * W, f.y * H, 18 * d * z, (.07 + b) * .8); spot(dotS('#f6ffd0'), f.x * W, f.y * H, 3 * d * z, .14 + b);
        }
      };
      const bg = backdrop([[0, '#020610'], [.35, '#06141f'], [.62, '#10303a'], [1, '#0b2228']], (x, W, H, M, m) => { // ฟ้า + ดวงจันทร์
        const mx = W * .76, my = H * .2, mr = m * .055;
        glow(mx, my, M * .6, '#9fd3c8', .14, 1, x); glow(mx, my, mr * 4.5, '#e4f3ea', .35, 1, x);
        x.globalCompositeOperation = 'source-over'; const mg = x.createRadialGradient(mx - mr * .3, my - mr * .3, 0, mx, my, mr); mg.addColorStop(0, '#fdfef6'); mg.addColorStop(1, '#dfe9dc'); x.fillStyle = mg; x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fill();
        x.fillStyle = 'rgba(120,140,130,.12)'; for (const [a, b, r] of [[-.3, -.2, .28], [.25, .1, .2], [-.05, .35, .16], [.35, -.35, .12]]) { x.beginPath(); x.arc(mx + a * mr, my + b * mr, r * mr, 0, TAU); x.fill(); }
      });
      return dt => {
        const { W, H, d } = S, M = max(W, H), m = min(W, H), sec = dt / 1000; T += sec;
        const mx = W * .76, my = H * .2, mr = m * .055;
        reset(); c.drawImage(bg(), 0, 0);
        c.fillStyle = '#e8f4ff'; for (const s of stars) { const x = s.x * W, y = s.y * H; if (Math.hypot(x - mx, y - my) < mr * 1.4) continue; c.globalAlpha = .25 + .5 * (.5 + .5 * sin(T * s.s + s.p)); c.beginPath(); c.arc(x, y, s.r * d, 0, TAU); c.fill(); }
        LY.forEach((l, li) => {
          const gy = u => H * (l.b - .025 * at(l.g, u));
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = l.c;
          c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 64; i++) c.lineTo(i / 64 * W, gy(i / 64)); c.lineTo(W, H); c.fill();
          c.beginPath(); for (const t of l.t) pine(c, t.u * W, gy(t.u) + 2 * d, t.h * H, t.h * H * t.w, t.tr); c.fill();
          if (l.f) {
            c.fillStyle = vg(H * (l.b - .08), H * (l.b + .07), [[0, l.f, 0], [.55, l.f, .22], [1, l.f, 0]]); c.fillRect(0, H * (l.b - .08), W, H * .15);
            const fy = H * (l.b - .02); soft('source-over', x => { for (const f of fog) if (f.l === li) { f.x += f.v * sec; if (f.x > 1.3) f.x = -.3; if (f.x < -.3) f.x = 1.3; glow(f.x * W, fy, f.r * M * .5, l.f, .2, 5, x); } }, fy - M * .16, fy + M * .16);
          }
          if (li === 1) {
            soft('lighter', x => { // ลำแสงจันทร์ลอดแนวไม้
              const rg = x.createLinearGradient(mx, my, mx - W * .5, H); rg.addColorStop(0, 'rgba(200,235,225,.055)'); rg.addColorStop(1, 'rgba(200,235,225,0)'); x.fillStyle = rg;
              for (let i = 0; i < 6; i++) { const a = 2.05 + i * .09 + .02 * sin(T * .15 + i), w = .02 + .012 * sin(i * 3.3); x.globalAlpha = .6 + .4 * sin(T * .3 + i * 1.7); x.beginPath(); x.moveTo(mx, my); x.lineTo(mx + cos(a - w) * M * 1.4, my + sin(a - w) * M * 1.4); x.lineTo(mx + cos(a + w) * M * 1.4, my + sin(a + w) * M * 1.4); x.fill(); }
            });
            fly(1, sec);
          }
          if (li === 2) fly(2, sec);
        });
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.strokeStyle = '#010405'; c.lineWidth = 1.5 * d; c.beginPath();
        for (const g of grass) { const x = g.x * W, h = g.h * H, sw = (sin(T * 1.1 + g.x * 9) * .6 + g.b) * h * .25; c.moveTo(x, H); c.quadraticCurveTo(x + sw * .3, H - h * .6, x + sw, H - h); }
        c.stroke();
        finish({ bloom: .4, vig: .55 });
      };
    }

    if (id === 'ember') { // กองไฟยามค่ำ: ถ่านแดงระยิบ ประกายไฟลอยตามกระแสร้อน ควันจาง ๆ แสงโบเก้หน้ากล้อง
      const mkS = init => ({ x: .5 + gss() * .32, y: init ? rnd(.05, 1) : rnd(.9, 1.02), vx: gss() * .05, vy: -rnd(.06, .18), life: init ? rnd(.2, 1) : 1, dec: rnd(.1, .26), r: rnd(.6, 1.7), p: rnd(TAU) });
      const sp = many(160, () => mkS(true));
      const bok = many(15, () => ({ x: rnd(), y: rnd(), r: rnd(18, 64), v: rnd(.006, .02), p: rnd(TAU), a: rnd(.05, .16), h: ['#ff6a1f', '#ff9a3c', '#ffbe6a', '#ff4a1a'][rnd(0, 4) | 0] }));
      const smoke = many(8, () => ({ x: .5 + gss() * .25, y: rnd(.1, 1), r: rnd(.12, .26), v: rnd(.015, .03), p: rnd(TAU) }));
      let cb = null, fr = 0;
      const bg = backdrop([[0, '#060203'], [.5, '#120505'], [.85, '#2a0a05'], [1, '#3a1006']]);
      return dt => {
        const { W, H, d } = S, M = max(W, H), sec = dt / 1000; T += sec;
        reset(); c.drawImage(bg(), 0, 0);
        const f1 = .82 + .18 * noise(T * 1.7, 3.3), f2 = .8 + .2 * noise(T * 2.3, 9.1); // ไฟวูบวาบ
        soft('lighter', x => {
          glow(W * .5, H * 1.12, M * .85, '#ff4410', .5 * f1, 1, x); glow(W * (.5 + .08 * noise(T * .4, 1)), H * 1.02, M * .42, '#ff9a3a', .32 * f2, 1.6, x);
          for (const s of smoke) { s.y -= s.v * sec; if (s.y < -.3) { s.y = 1.1; s.x = .5 + gss() * .25; } glow((s.x + .05 * sin(T * .2 + s.p + s.y * 3)) * W, s.y * H, s.r * M * (1.4 - s.y * .5), '#6a3a2a', .07 * sstep(-.3, .4, s.y), 1.3, x); }
        });
        c.globalCompositeOperation = 'lighter';
        // ถ่านไฟ: noise แบบสันคม = รอยแตกเรืองแสง คำนวณบนบัฟเฟอร์เล็กเฟรมเว้นเฟรม
        const bw = min(360, max(48, W / 3 | 0)), bh = max(8, round(bw * H * .17 / W));
        if (!cb || cb.width !== bw || cb.height !== bh) { cb = mk(bw, bh); cb.x = cb.getContext('2d'); cb.im = cb.x.createImageData(bw, bh); fr = 0; }
        if (fr++ % 2 === 0) {
          const D = cb.im.data, k = 12 / bw;
          for (let j = 0, o = 0; j < bh; j++) {
            const fy = sstep(0, .75, j / bh);
            for (let i = 0; i < bw; i++, o += 4) {
              const x = i * k, y = j * k * 1.8, r1 = 1 - abs(noise(x + T * .04, y - T * .1)), r2 = 1 - abs(noise(x * 2.1 - T * .06 + 9, y * 2.1 + T * .05)), pulse = .6 + .4 * noise(x * .6 + 4, T * .35);
              const ux = i / bw - .5, h = ((r1 ** 6 * .9 + r2 ** 8 * .5) * pulse + .05) * (1 - ux * ux * 1.6); // ถ่านดำแดง + รอยแตกร้อน กลางกองร้อนกว่าขอบ
              D[o] = max(46, 255 * min(1, h * 2.2)); D[o + 1] = max(9, 255 * min(1, max(0, h * 1.05 - .4))); D[o + 2] = max(5, 160 * min(1, max(0, h - 1))); D[o + 3] = 255 * fy;
            }
          }
          cb.x.putImageData(cb.im, 0, 0);
        }
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.drawImage(cb, 0, H * .835, W, H * .17); c.globalCompositeOperation = 'lighter';
        c.lineCap = 'round';
        for (let i = 0; i < sp.length; i++) {
          const s = sp[i], a = noise(s.x * 3.5, s.y * 3.5 - T * .25) * TAU;
          s.vx += cos(a) * .16 * sec; s.vy += (sin(a) * .08 - .03) * sec; s.vx *= 1 - .6 * sec; s.x += s.vx * sec * H / W; s.y += s.vy * sec; s.life -= s.dec * sec;
          if (s.life <= 0 || s.y < -.05 || s.x < -.05 || s.x > 1.05) { sp[i] = mkS(false); continue; }
          const L = s.life, col = L > .72 ? '#fff0c4' : L > .48 ? '#ffc15a' : L > .25 ? '#ff7a2c' : '#e2381a', al = min(1, L * 1.6) * (.65 + .35 * sin(T * 17 + s.p)), x = s.x * W, y = s.y * H;
          c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = s.r * d * (.6 + L * .6); c.beginPath(); c.moveTo(x - s.vx * .09 * H, y - s.vy * .09 * H); c.lineTo(x, y); c.stroke();
          spot(dotS(col), x, y, s.r * 7 * d, al * .4);
        }
        for (const b of bok) { b.y -= b.v * sec; if (b.y < -.1) { b.y = 1.1; b.x = rnd(); } spot(discS(b.h), (b.x + .02 * sin(T * .3 + b.p)) * W, b.y * H, b.r * d, b.a * (.6 + .4 * sin(T * .8 + b.p)) * sstep(-.1, .4, b.y)); }
        finish({ bloom: .45, vig: .6 });
      };
    }

    if (id === 'paper') { // แผนที่ภูมิประเทศบนกระดาษ: สีน้ำพาสเทลตามระดับความสูง เส้นชั้นความสูงไหลช้า ๆ (marching squares)
      const PAL = [[0, '#cfe3ef'], [.3, '#dcebdc'], [.55, '#f3ead2'], [.78, '#f6d9c6'], [1, '#ecc9d6']].map(([s, h]) => [s, hex(h)]), PA = hex('#f7f3ea');
      let fb = null, F = null, gw = 0, gh = 0, pc = null, fr = 0;
      return dt => {
        const { W, H, d } = S; T += dt / 1000;
        if (!pc || pc.width !== W || pc.height !== H) { pc = mk(W, H); pc.x = pc.getContext('2d'); fr = 0; }
        if (fr++ % 3 === 0) {
          const c = pc.x; // วาดลงแคช ไม่ใช่จอ
          const nw = max(12, round(W / d / 9)), nh = max(8, round(nw * H / W));
          if (nw !== gw || nh !== gh || !fb) { gw = nw; gh = nh; F = new Float32Array(gw * gh); fb = mk(gw, gh); fb.x = fb.getContext('2d'); fb.im = fb.x.createImageData(gw, gh); }
          const D = fb.im.data, sk = 4.2 / max(gw, gh), tt = T * .025;
          for (let j = 0, n = 0, o = 0; j < gh; j++) for (let i = 0; i < gw; i++, n++, o += 4) {
            const x = i * sk, y = j * sk, v = noise(x + tt, y - tt * .6) * .6 + noise(x * 2.1 - tt * .5 + 7, y * 2.1 + 3) * .28 + noise(x * 4.3 + 11, y * 4.3 - tt * .8) * .12; F[n] = v;
            const e = sstep(-.55, .55, v); let q = 1; while (q < PAL.length - 1 && e > PAL[q][0]) q++;
            const [s0, c0] = PAL[q - 1], [s1, c1] = PAL[q], k = min(1, max(0, (e - s0) / (s1 - s0)));
            for (let ch = 0; ch < 3; ch++) D[o + ch] = (c0[ch] + (c1[ch] - c0[ch]) * k) * .78 + PA[ch] * .22;
            D[o + 3] = 255;
          }
          fb.x.putImageData(fb.im, 0, 0); c.globalAlpha = 1; c.drawImage(fb, .5, .5, gw - 1, gh - 1, 0, 0, W, H); // จุดกลางพิกเซลตรงกับจุดกริดของเส้น
          const sx = W / (gw - 1), sy = H / (gh - 1), NL = 16, lo = -.62, st = 1.24 / NL;
          c.lineCap = 'round';
          for (let l = 1; l < NL; l++) {
            const iso = lo + l * st, idx = l % 4 === 0; c.beginPath();
            for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
              const n = j * gw + i, a = F[n], b = F[n + 1], e = F[n + gw + 1], f = F[n + gw], k = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (e > iso ? 2 : 0) | (f > iso ? 1 : 0);
              if (k === 0 || k === 15) continue;
              const x0 = i * sx, y0 = j * sy, x1 = x0 + sx, y1 = y0 + sy, tx = x0 + sx * (iso - a) / (b - a), ry = y0 + sy * (iso - b) / (e - b), bx = x0 + sx * (iso - f) / (e - f), ly = y0 + sy * (iso - a) / (f - a);
              switch (k) { // มุม: บนซ้าย 8 บนขวา 4 ล่างขวา 2 ล่างซ้าย 1
                case 1: case 14: c.moveTo(x0, ly); c.lineTo(bx, y1); break;
                case 2: case 13: c.moveTo(bx, y1); c.lineTo(x1, ry); break;
                case 3: case 12: c.moveTo(x0, ly); c.lineTo(x1, ry); break;
                case 4: case 11: c.moveTo(tx, y0); c.lineTo(x1, ry); break;
                case 5: c.moveTo(x0, ly); c.lineTo(tx, y0); c.moveTo(bx, y1); c.lineTo(x1, ry); break;
                case 6: case 9: c.moveTo(tx, y0); c.lineTo(bx, y1); break;
                case 7: case 8: c.moveTo(x0, ly); c.lineTo(tx, y0); break;
                case 10: c.moveTo(tx, y0); c.lineTo(x1, ry); c.moveTo(x0, ly); c.lineTo(bx, y1); break;
              }
            }
            c.strokeStyle = idx ? 'rgba(168,84,56,.5)' : 'rgba(52,64,98,.26)'; c.lineWidth = (idx ? 1.3 : .8) * d; c.stroke();
          }
        }
        reset(); c.drawImage(pc, 0, 0);
        finish({ vig: .16, vc: '#5a4630', grain: .08 });
      };
    }

    if (id === 'stars') { // ห้วงอวกาศ: เนบิวลา ดาวลอยเข้าหาช้า ๆ ดาวเด่นมีแฉกแสง ดาวเคราะห์มีวงแหวน ดาวตกนาน ๆ ครั้ง
      const mkSt = init => ({ x: rnd(-1, 1), y: rnd(-1, 1), z: init ? rnd(.05, 1) : 1, c: ['#ffffff', '#cfdcff', '#ffe6cc', '#bfe6ff', '#ffd0e6'][rnd(0, 5) | 0], m: rnd() ** 3 });
      const st = many(650, () => mkSt(true));
      let sh = null, nextSh = rnd(3, 8);
      const neb = sized(() => { // เนบิวลา: domain-warped fbm คำนวณครั้งเดียว แล้วหมุน/ขยายช้า ๆ ตอนวาด
        const { W, H } = S, bw = min(320, max(40, W / 3 | 0)), bh = max(20, round(bw * H / W)), k = mk(bw, bh), x = k.getContext('2d'), im = x.createImageData(bw, bh), D = im.data, sk = 2.3 / bw;
        const fbm = (a, b) => noise(a, b) * .55 + noise(a * 2.03 + 3.1, b * 2.03 - 1.7) * .3 + noise(a * 4.1 - 7, b * 4.1 + 2) * .15;
        const A = hex('#3a1a8a'), B = hex('#e0409a'), C = hex('#20b8d8'), E = hex('#ffd2a6');
        for (let j = 0, o = 0; j < bh; j++) for (let i = 0; i < bw; i++, o += 4) {
          const u = i / bw, v = j / bh, px = i * sk, py = j * sk;
          const qx = fbm(px, py), qy = fbm(px + 5.2, py + 1.3), rx = fbm(px + 1.2 * qx + 1.7, py + 1.2 * qy + 9.2), ry = fbm(px + 1.2 * qx + 8.3, py + 1.2 * qy + 2.8), n = fbm(px + rx, py + ry);
          const band = exp(-((((v - .5) - (u - .5) * .55) / .34) ** 2)), den = sstep(-.25, .7, n) * (.15 + .85 * band), dust = sstep(-.45, .2, noise(px * 3.4 + 20, py * 3.4));
          const k1 = sstep(-.4, .5, qx), k2 = sstep(0, .7, ry) * .85, k3 = sstep(.4, .85, n) * .7, a = min(1, den ** 1.8 * dust * .8);
          for (let ch = 0; ch < 3; ch++) { let q = A[ch]; q += (B[ch] - q) * k1; q += (C[ch] - q) * k2; q += (E[ch] - q) * k3; D[o + ch] = q * a; }
          D[o + 3] = 255;
        }
        x.putImageData(im, 0, 0); return k;
      }, () => round(S.W / S.H * 8) + ':' + (S.W < 400)); // ขึ้นกับสัดส่วนจอเท่านั้น: ลากย่อขยายหน้าต่างไม่ต้องคำนวณใหม่ทุกเฟรม
      const planet = sized(() => { // ดาวเคราะห์แก๊สมีวงแหวน มุมล่างซ้าย: วาดครั้งเดียว
        const { W, H } = S, R = min(W, H) * .3, s = R * 3.4, k = mk(s, s), x = k.getContext('2d'), o = s / 2, tilt = -.32;
        const ring = front => {
          x.save(); x.translate(o, o); x.rotate(tilt); x.scale(1, .22); x.beginPath();
          x.arc(0, 0, R * 1.62, front ? 0 : Math.PI, front ? Math.PI : TAU); x.arc(0, 0, R * 1.28, front ? Math.PI : TAU, front ? 0 : Math.PI, true); x.closePath();
          const g = x.createRadialGradient(0, 0, R * 1.28, 0, 0, R * 1.62); [[0, 'rgba(180,200,255,.05)'], [.25, 'rgba(200,215,255,.35)'], [.45, 'rgba(160,180,240,.12)'], [.6, 'rgba(220,230,255,.4)'], [.85, 'rgba(170,190,250,.18)'], [1, 'rgba(170,190,250,0)']].forEach(([a, b]) => g.addColorStop(a, b));
          x.fillStyle = g; x.globalAlpha = front ? 1 : .7; x.fill(); x.restore();
        };
        ring(false);
        x.save(); x.beginPath(); x.arc(o, o, R, 0, TAU); x.clip(); x.translate(o, o); x.rotate(tilt);
        const P = [[0, hex('#141c4a')], [.4, hex('#2f3f9a')], [.65, hex('#6d7fe0')], [.85, hex('#b89ad8')], [1, hex('#e9c3d6')]];
        for (let yy = -R; yy < R; yy += 1) {
          const v = yy / R, e = min(1, max(0, .5 + .5 * (noise(v * 4, 1.3) * .7 + noise(v * 9, 4.2) * .3))); let q = 1; while (q < P.length - 1 && e > P[q][0]) q++;
          const [s0, c0] = P[q - 1], [s1, c1] = P[q], t = (e - s0) / (s1 - s0); x.fillStyle = `rgb(${c0.map((cc, i) => cc + (c1[i] - cc) * t | 0).join(',')})`; x.fillRect(-R * 1.2, yy, R * 2.4, 1.3);
        }
        x.fillStyle = 'rgba(255,214,232,.45)'; x.beginPath(); x.ellipse(R * .25, R * .3, R * .13, R * .05, 0, 0, TAU); x.fill(); // พายุ
        x.rotate(-tilt);
        const g = x.createRadialGradient(R * .5, -R * .55, 0, R * .15, -R * .17, R * 1.9); [[0, 'rgba(255,255,255,.2)'], [.3, 'rgba(0,0,0,0)'], [.62, 'rgba(2,3,12,.72)'], [1, 'rgba(2,3,12,.97)']].forEach(([a, b]) => g.addColorStop(a, b));
        x.fillStyle = g; x.fillRect(-R, -R, R * 2, R * 2); x.restore();
        const t2 = mk(s, s), y2 = t2.getContext('2d'), ag = y2.createRadialGradient(o, o, R * .9, o, o, R * 1.12); // บรรยากาศเรืองเฉพาะขอบฝั่งรับแสง
        [[0, 'rgba(110,170,255,0)'], [.42, 'rgba(130,190,255,.32)'], [.55, 'rgba(110,170,255,.14)'], [1, 'rgba(110,170,255,0)']].forEach(([a, b]) => ag.addColorStop(a, b)); y2.fillStyle = ag; y2.fillRect(0, 0, s, s);
        y2.globalCompositeOperation = 'destination-in'; const mg = y2.createLinearGradient(o + R * .7, o - R * .8, o - R * .6, o + R * .7); mg.addColorStop(0, 'rgba(0,0,0,1)'); mg.addColorStop(.6, 'rgba(0,0,0,.15)'); mg.addColorStop(1, 'rgba(0,0,0,0)'); y2.fillStyle = mg; y2.fillRect(0, 0, s, s);
        x.globalCompositeOperation = 'lighter'; x.drawImage(t2, 0, 0); x.globalCompositeOperation = 'source-over';
        ring(true);
        return { k, o };
      });
      const bg = backdrop([[0, '#020309'], [.5, '#04051a'], [1, '#020309']], (x, W, H, M) => { glow(W * .3, H * .35, M * .45, '#5b4bff', .1, 1, x); glow(W * .75, H * .6, M * .4, '#e0509f', .07, 1, x); });
      return dt => {
        const { W, H, d } = S, M = max(W, H), sec = dt / 1000; T += sec;
        reset(); c.drawImage(bg(), 0, 0);
        const nb = neb(), sc = 1.18 + .05 * sin(T * .021), rt = .03 * sin(T * .013);
        c.globalCompositeOperation = 'lighter'; c.setTransform(sc * cos(rt), sc * sin(rt), -sc * sin(rt), sc * cos(rt), W / 2, H / 2); c.drawImage(nb, -W / 2, -H / 2, W, H); c.setTransform(1, 0, 0, 1, 0, 0);
        for (let i = 0; i < st.length; i++) {
          const s = st[i]; s.z -= sec * .012; if (s.z < .04) { st[i] = mkSt(false); continue; }
          const x = W / 2 + s.x / s.z * W * .5, y = H / 2 + s.y / s.z * H * .5; if (x < -20 || x > W + 20 || y < -20 || y > H + 20) { st[i] = mkSt(false); continue; }
          const near = 1 - s.z, a = min(1, near * 1.5 + .15) * (.5 + .5 * s.m) * (.75 + .25 * sin(T * 3 + i));
          if (s.m > .7) spot(starS(s.c), x, y, (6 + 22 * s.m * (.4 + near)) * d, a); else { c.globalAlpha = a; c.fillStyle = s.c; const r = (.5 + 1.4 * near * (.5 + s.m)) * d; c.fillRect(x - r / 2, y - r / 2, r, r); }
        }
        nextSh -= sec; if (nextSh <= 0 && !sh) { sh = { x: rnd(.2, .95), y: rnd(0, .35), a: rnd(2.3, 2.8), l: 0 }; nextSh = rnd(7, 16); }
        if (sh) {
          sh.l += sec / 1.1; const x = sh.x * W + cos(sh.a) * sh.l * M * .35, y = sh.y * H + sin(sh.a) * sh.l * M * .35, L = M * .12 * sin(min(1, sh.l) * Math.PI), g = c.createLinearGradient(x, y, x - cos(sh.a) * L, y - sin(sh.a) * L);
          g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(180,200,255,0)'); c.globalAlpha = 1; c.strokeStyle = g; c.lineWidth = 1.6 * d; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - cos(sh.a) * L, y - sin(sh.a) * L); c.stroke();
          if (sh.l >= 1) sh = null;
        }
        const P = planet(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.drawImage(P.k, W * .1 - P.o, H * .97 - P.o);
        finish({ bloom: .35, vig: .5 });
      };
    }

    if (id === 'waves') { // ริบบิ้นแสงเหมือนผ้าไหม: เส้นนับร้อยบิดเกลียว ตรงที่บิดเส้นเบียดกันจึงสว่างเหมือนเงาผ้า + ฝุ่นประกาย
      const RB = [
        { y: .34, a: .15, f: 1.1, s: .2, ph: 0, w: .085, cols: ['#22d3ee', '#6b6ff5', '#b46bff'] },
        { y: .53, a: .19, f: .8, s: -.15, ph: 2.1, w: .12, cols: ['#7b6dff', '#e0509f', '#ff8a5c'] },
        { y: .72, a: .13, f: 1.35, s: .12, ph: 4.2, w: .07, cols: ['#ff5fa8', '#f3b45a', '#3fe0d0'] },
      ];
      const dust = many(110, () => ({ x: rnd(), y: rnd(), v: rnd(.004, .015), r: rnd(.4, 1.3), p: rnd(TAU), s: rnd(.5, 2) }));
      const NU = 84, NL = 30, CY = new Float32Array(NU + 1), HW = new Float32Array(NU + 1), CP = new Float32Array(NU + 1);
      const bg = backdrop([[0, '#03030a'], [.5, '#08071a'], [1, '#03030a']], (x, W, H, M) => { for (const r of RB) glow(W * .5, H * r.y, M * .45, r.cols[1], .09, 2.2, x); });
      return dt => {
        const { W, H, d } = S, sec = dt / 1000; T += sec;
        reset(); c.drawImage(bg(), 0, 0);
        c.globalCompositeOperation = 'lighter';
        for (const r of RB) {
          const g = c.createLinearGradient(0, 0, W, 0); r.cols.forEach((h, i) => g.addColorStop(i / (r.cols.length - 1), h)); c.strokeStyle = g;
          for (let i = 0; i <= NU; i++) { const u = i / NU; CY[i] = H * (r.y + r.a * sin(u * 3.1 * r.f + T * r.s + r.ph) * cos(u * 1.7 - T * r.s * .55 + r.ph * .5)); HW[i] = H * r.w * (.55 + .45 * sin(u * 3.3 + T * r.s * 1.3 + r.ph)); CP[i] = cos(u * 4.4 * r.f + T * r.s * 1.6 + r.ph); }
          for (let j = 0; j <= NL; j++) {
            const s = j / NL * 2 - 1, edge = j === 0 || j === NL; c.globalAlpha = edge ? .75 : .16 + .1 * (1 - abs(s)); c.lineWidth = (edge ? 1.1 : .75) * d; c.beginPath();
            for (let i = 0; i <= NU; i++) { const y = CY[i] + s * HW[i] * CP[i]; i ? c.lineTo(i / NU * W, y) : c.moveTo(0, y); }
            c.stroke();
          }
        }
        for (const p of dust) { p.x += p.v * sec; if (p.x > 1.02) p.x = -.02; const a = .25 + .55 * (.5 + .5 * sin(T * p.s + p.p)) ** 2; if (p.r > 1.1) spot(starS('#e6e0ff'), p.x * W, p.y * H, 9 * d * p.r, a * .8); else { c.globalAlpha = a * .7; c.fillStyle = '#d8d4ff'; c.fillRect(p.x * W, p.y * H, p.r * d * 1.4, p.r * d * 1.4); } }
        finish({ bloom: .55, vig: .55 });
      };
    }

    if (id === 'shapes') { // วัตถุสามมิติผิวรุ้งแบบแก้ว: แรเงาตามมุมแสง ไฮไลต์สะท้อน ขอบเรือง หมุนลอยช้า ๆ หน้าแสงโบเก้
      const phi = (1 + sqrt(5)) / 2, nr = sqrt(1 + phi * phi);
      const ICO = [[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]].map(v => v.map(q => q / nr));
      const OCT = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], CUBE = many(8, i => [i & 1 ? .58 : -.58, i & 2 ? .58 : -.58, i & 4 ? .58 : -.58]);
      const tri = (vs, el) => { const f = [], ds = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) for (let k = j + 1; k < vs.length; k++) if ([ds(vs[i], vs[j]), ds(vs[j], vs[k]), ds(vs[i], vs[k])].every(q => abs(q - el) < .01)) f.push([i, j, k]); return f; };
      const TV = [], TF = [], TN = [], U = 28, VN = 12; // ห่วงโดนัท
      for (let i = 0; i < U; i++) for (let j = 0; j < VN; j++) { const a = i / U * TAU, b = j / VN * TAU; TV.push([(.72 + .3 * cos(b)) * cos(a), (.72 + .3 * cos(b)) * sin(a), .3 * sin(b)]); }
      for (let i = 0; i < U; i++) for (let j = 0; j < VN; j++) { const i2 = (i + 1) % U, j2 = (j + 1) % VN, a = (i + .5) / U * TAU, b = (j + .5) / VN * TAU; TF.push([i * VN + j, i2 * VN + j, i2 * VN + j2, i * VN + j2]); TN.push([cos(b) * cos(a), cos(b) * sin(a), sin(b)]); }
      const mesh = (v, f, n) => ({ v, f, convex: !n, n: n || f.map(ix => { const s = [0, 0, 0]; for (const i of ix) for (let q = 0; q < 3; q++) s[q] += v[i][q]; const l = Math.hypot(...s); return s.map(q => q / l); }) });
      const MI = mesh(ICO, tri(ICO, 2 / nr)), MO = mesh(OCT, tri(OCT, sqrt(2))), MC = mesh(CUBE, [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]), MT = mesh(TV, TF, TN);
      const BD = [ // z = ระยะห่าง (มาก = ไกล หรี่ลง วาดก่อน)
        { m: MI, x: .23, y: .3, s: .15, h: 252, c: '#7c6cff', sp: .5, z: .2 },
        { m: MT, x: .77, y: .6, s: .19, h: 188, c: '#22c3e6', sp: -.35, z: .1 },
        { m: MO, x: .66, y: .2, s: .085, h: 318, c: '#f06bb5', sp: .75, z: .5 },
        { m: MC, x: .17, y: .76, s: .1, h: 36, c: '#f3b45a', sp: -.6, z: .4 },
        { m: MI, x: .91, y: .88, s: .06, h: 280, c: '#a46bff', sp: .9, z: .7 },
        { m: MO, x: .45, y: .88, s: .045, h: 192, c: '#2ee6d6', sp: -1.1, z: .8 },
      ].sort((a, b) => b.z - a.z);
      const bok = many(20, () => ({ x: rnd(), y: rnd(), r: rnd(10, 50), v: rnd(.004, .012), p: rnd(TAU), a: rnd(.04, .12), h: ['#7c6cff', '#22c3e6', '#f06bb5', '#f3b45a'][rnd(0, 4) | 0] }));
      const nz = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, L = nz([-.45, .62, .64]), HV = nz([L[0], L[1], L[2] + 1]);
      const bg = backdrop([[0, '#06050f'], [.55, '#0c0a22'], [1, '#05040c']], (x, W, H, M) => { glow(W * .28, H * .32, M * .45, '#5b4bff', .14, 1, x); glow(W * .78, H * .62, M * .4, '#14b8d9', .1, 1, x); glow(W * .5, H * 1.05, M * .5, '#e0509f', .07, 2, x); });
      const pos = b => [S.W * (b.x + .012 * sin(T * .31 + b.y * 5)), S.H * (b.y + .02 * sin(T * .5 + b.x * 7))];
      return dt => {
        const { W, H, d } = S, m = min(W, H), sec = dt / 1000; T += sec;
        reset(); c.drawImage(bg(), 0, 0);
        soft('lighter', x => { for (const b of BD) { const [cx, cy] = pos(b), R = m * b.s; glow(cx, cy + R * .2, R * 2.4, b.c, .16 * (1 - b.z * .35), 1, x); } }); // แสงเรืองรอบวัตถุ
        c.globalCompositeOperation = 'lighter';
        for (const k of bok) { k.y -= k.v * sec; if (k.y < -.1) { k.y = 1.1; k.x = rnd(); } spot(discS(k.h), (k.x + .015 * sin(T * .2 + k.p)) * W, k.y * H, k.r * d, k.a); }
        for (const b of BD) {
          const ax = T * b.sp * .5 + b.h, ay = T * b.sp * .32 + b.x * 5, ca = cos(ax), sa = sin(ax), cb = cos(ay), sb = sin(ay), fog = 1 - b.z * .35;
          const R = m * b.s, [cx, cy] = pos(b);
          const rot = ([x, y, z]) => { const x1 = x * ca + z * sa, z1 = -x * sa + z * ca; return [x1, y * cb - z1 * sb, y * sb + z1 * cb]; };
          const PV = b.m.v.map(v => { const [x, y, z] = rot(v), p = 4 / (4 - z); return [cx + x * R * p, cy - y * R * p, z]; });
          const fs = []; b.m.f.forEach((ix, fi) => { const n = rot(b.m.n[fi]); if (n[2] <= .02) return; let zz = 0; for (const i of ix) zz += PV[i][2]; fs.push([zz / ix.length, ix, n]); });
          if (!b.m.convex) fs.sort((p, q) => p[0] - q[0]); // โดนัทบังตัวเองได้: วาดหน้าไกลก่อน
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = .95; c.lineWidth = .7 * d; c.lineJoin = 'round';
          for (const [, ix, n] of fs) {
            const lam = max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]), spc = max(0, n[0] * HV[0] + n[1] * HV[1] + n[2] * HV[2]) ** 36, rim = (1 - n[2]) ** 2;
            c.fillStyle = c.strokeStyle = `hsl(${(b.h + n[0] * 38 - n[1] * 22) | 0},${(78 - 30 * spc) | 0}%,${(min(94, 10 + 44 * lam + 26 * rim + 48 * spc) * fog) | 0}%)`;
            c.beginPath(); ix.forEach((i, k) => k ? c.lineTo(PV[i][0], PV[i][1]) : c.moveTo(PV[i][0], PV[i][1])); c.closePath(); c.fill(); c.stroke(); // stroke สีเดียวกัน ปิดรอยต่อระหว่างหน้า
          }
          if (b.m.convex) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .4 * fog; c.strokeStyle = `hsl(${b.h},90%,78%)`; c.lineWidth = .9 * d; c.beginPath(); for (const [, ix] of fs) { ix.forEach((i, k) => k ? c.lineTo(PV[i][0], PV[i][1]) : c.moveTo(PV[i][0], PV[i][1])); c.closePath(); } c.stroke(); }
        }
        finish({ bloom: .38, vig: .5 });
      };
    }

    // mesh · ไล่สีนุ่ม: สนามสีไหลแบบ domain warp คำนวณทีละพิกเซลบนบัฟเฟอร์เล็ก (เฟรมเว้นเฟรม) แล้วขยายเต็มจอ
    const CA = hex('#06050d'), CI = hex('#4f46e5'), CK = hex('#ec4899'), CC = hex('#06b6d4'), CD = hex('#f59e0b');
    let mb = null, fr = 0;
    return dt => {
      const { W, H } = S; T += dt / 1000;
      const bw = min(112, max(24, W / 6 | 0)), bh = max(12, round(bw * H / W));
      if (!mb || mb.width !== bw || mb.height !== bh) { mb = mk(bw, bh); mb.x = mb.getContext('2d'); mb.im = mb.x.createImageData(bw, bh); fr = 0; }
      if (fr++ % 2 === 0) {
        const D = mb.im.data, k = 1.9 / max(bw, bh), tt = T * .06;
        for (let j = 0, o = 0; j < bh; j++) for (let i = 0; i < bw; i++, o += 4) {
          const x = i * k, y = j * k;
          const qx = noise(x + tt, y - tt * .7), qy = noise(x - tt * .8 + 5.2, y + tt * .5 + 1.3);
          const rx = noise(x + 1.2 * qx + 1.7 + tt * .6, y + 1.2 * qy + 9.2), ry = noise(x + 1.2 * qx + 8.3, y + 1.2 * qy + 2.8 - tt * .4);
          const v = noise(x + 1.2 * rx, y + 1.2 * ry) * .8 + noise((x + rx) * 1.7, (y + ry) * 1.7) * .2;
          const e1 = sstep(-.5, .6, v) * .9, e2 = sstep(-.2, .9, qx), e3 = sstep(0, .9, ry), e4 = sstep(.35, 1, v * .6 + qy * .6) * .7, lum = .66 + .34 * sstep(-.6, .6, v);
          for (let ch = 0; ch < 3; ch++) { let q = CA[ch]; q += (CI[ch] - q) * e1; q += (CK[ch] - q) * e2 * e1 * .85; q += (CC[ch] - q) * e3 * (1 - e2 * .5) * .8; q += (CD[ch] - q) * e4; D[o + ch] = q * lum; }
          D[o + 3] = 255;
        }
        mb.x.putImageData(mb.im, 0, 0);
      }
      reset(); c.drawImage(mb, 0, 0, W, H);
      finish({ bloom: .2, vig: .35 });
    };
  }

  // ลดระดับเองบนเครื่องอ่อน: จับเวลาวาดจริงทุกเฟรม ถ้างานวาดกินเธรดหลักเกินราว 1 ใน 4 (แชตเริ่มหน่วง)
  // → ลดความละเอียด canvas (CSS ขยายให้เต็มจอ) → ลดเฟรมเรต → หยุดเป็นภาพนิ่ง · ระดับที่ได้จำไว้ต่อฉากและความกว้างจอ เปิดครั้งหน้าไม่ต้องวัดใหม่
  const LV = [[1, 33], [.7, 33], [.5, 33], [.35, 33], [.35, 50], [.25, 66]], STILL = LV.length; // [ตัวคูณความละเอียด, ms ต่อเฟรม]
  function start(id) {
    const ctx = cv.getContext('2d'), S = { W: 0, H: 0, d: 1 }, root = document.documentElement, key = id + '@' + innerWidth;
    let lv = root.hasAttribute('data-lite') ? 2 : 0, n = 0, sum = 0, upOk = true; // data-lite = theme.js เห็นว่าเครื่องสเปกต่ำ
    try { const m = JSON.parse(localStorage.getItem('kbgq') || 'null'); if (m?.k === key) lv = m.l === STILL && Date.now() - m.t > 7 * 864e5 ? 3 : Math.max(0, Math.min(STILL, m.l | 0)); } catch { /* โหมดส่วนตัว */ } // ภาพนิ่งเกิน 7 วัน: ลองขยับใหม่ เผื่อครั้งก่อนเครื่องแค่ยุ่งชั่วคราว
    const size = () => { S.d = Math.min(1.5, devicePixelRatio || 1) * (lv >= STILL ? .35 : LV[lv][0]); S.W = cv.width = Math.round(innerWidth * S.d); S.H = cv.height = Math.round(innerHeight * S.d); cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; };
    // ภาพนิ่ง: วาดต่ออีก k เฟรมให้อนุภาคกระจายตัว ครั้งละไม่เกินราว 8 ms แล้วหยุด (เดิมวาด 24 เฟรมรวดเดียว หน้าค้างบนเครื่องอ่อน)
    const settle = (k, hide) => {
      cancelAnimationFrame(raf); if (hide) cv.style.visibility = 'hidden';
      const step = () => { const t0 = performance.now(); do draw(66); while (--k > 0 && performance.now() - t0 < 8); if (k > 0) raf = requestAnimationFrame(step); else { raf = 0; cv.style.visibility = ''; } };
      step();
    };
    const setLv = l => { lv = l; n = sum = 0; try { localStorage.setItem('kbgq', JSON.stringify({ k: key, l: lv, t: Date.now() })); } catch { /* โหมดส่วนตัว */ } root.classList.toggle('kbg-lite', lv >= 2); size(); if (lv >= STILL) settle(12); };
    const loop = ts => {
      raf = requestAnimationFrame(loop); const gap = LV[lv][1];
      if (document.hidden || ts - last < gap - 4) return;
      const dt = Math.min(100, ts - (last || ts)); last = ts;
      const t0 = performance.now(); draw?.(dt); const ms = performance.now() - t0;
      if (++n <= 3) return; // 3 เฟรมแรกหลังเปลี่ยนขนาดต้องสร้างภาพส่วนที่ไม่ขยับใหม่ ไม่นับ
      sum += ms; const m = n - 3, avg = sum / m, budget = gap / 4;
      if (avg > budget && (m >= 12 || (m >= 4 && avg > budget * 3))) setLv(Math.min(STILL, lv + (avg > budget * 3 && lv < 2 ? 2 : 1)));
      else if (m >= 150 && avg < budget / 4 && lv > 0 && upOk) { upOk = false; setLv(lv - 1); } // เครื่องเหลือแรงมาก: ขยับคุณภาพขึ้นได้ครั้งเดียวต่อการเปิดหน้า (กันสลับไปมา)
      else if (m >= 300) { n = 3; sum = 0; }
    };
    onSize = () => { size(); if (!raf) settle(2); }; // ภาพนิ่ง: เปลี่ยนขนาดจอแล้ววาดใหม่ (canvas ถูกล้างเมื่อเปลี่ยนขนาด)
    root.classList.toggle('kbg-lite', lv >= 2); size(); addEventListener('resize', onSize); draw = scene(id, ctx, S);
    if (still || lv >= STILL) settle(12, still); else raf = requestAnimationFrame(loop);
  }
  // ภาพนิ่งของฉาก (ตัวอย่างในหน้าบัญชี): วาดล่วงหน้าหลายเฟรมให้อนุภาคกระจายตัวก่อน
  function thumb(id, w = 220, h = 140) { const k = document.createElement('canvas'); k.width = w; k.height = h; const f = scene(id, k.getContext('2d'), { W: w, H: h, d: Math.max(.5, w / 900) }); for (let i = 0; i < 30; i++) f(33); return k.toDataURL('image/jpeg', .85); }

  window.kbg = {
    SCENES, thumb,
    apply(g) { cur = g || null; write(cur); mount(cur); },
    sync(server) { let g = null; try { g = typeof server === 'string' ? JSON.parse(server) : server || null; } catch { g = null; } if (JSON.stringify(g) !== JSON.stringify(cur)) this.apply(g); },
    get: () => cur,
  };
  cur = read();
  const boot = () => mount(cur);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
