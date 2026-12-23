// โลโก้โฮโลแกรมของหน้าเลือกโมเดล · จุดไฟชุดเดียวกับแถบความคิด (dial.js) เรียงเป็นโลโก้ของค่าย · โหมดอัตโนมัติ = มาสคอตของเรา (mascot.js)
// ไฟเติมจากล่างขึ้นบนตามระดับความคิด · ขอบซ้ายบนติดฟ้า ขวาล่างติดชมพู · เปลี่ยนค่าย = คลื่นกวาดผ่านทีละช่องไปทางเดียวกับที่เลื่อน
'use strict';
const HOLO = { light: { cold: [170, 167, 157], tone: .6, slope: .36, glint: -.34, halo: .2, off: .5 }, dark: { cold: [96, 98, 92], tone: .66, slope: .3, glint: .3, halo: .3, off: .55 } };
// ภาพร่างบนตาราง 32×32 ของหน้าเริ่มงาน Code: [x, y, กว้าง, สูง] · e = เจาะออก
const FIG = (() => {
  const win = [[3, 3, 26, 1], [3, 28, 26, 1], [2, 4, 1, 24], [29, 4, 1, 24], [3, 8, 26, 1], [5, 5, 2, 2], [8, 5, 2, 2], [11, 5, 2, 2]];
  return {
    web: [...win, [5, 11, 9, 2], [5, 14, 7, 2], [5, 17, 6, 2], [17, 11, 10, 8], [5, 22, 6, 4], [13, 22, 6, 4], [21, 22, 6, 4]],
    dash: [...win, [5, 11, 8, 2], [5, 14, 5, 1], [18, 11, 9, 1], [18, 13, 6, 1], [5, 22, 3, 4], [9, 19, 3, 7], [13, 21, 3, 5], [17, 17, 3, 9], [21, 19, 3, 7], [25, 15, 2, 11]],
    game: [[4, 5, 12, 3], [13, 8, 3, 4], [13, 12, 11, 3], [21, 15, 3, 5], [10, 20, 14, 3], [10, 23, 3, 4], [10, 26, 9, 3], [4, 4, 3, 1], [25, 24, 4, 4], [26, 23, 2, 1], [27, 21, 1, 2], [2, 2, 2, 2], [28, 2, 2, 2], [2, 28, 2, 2], [28, 28, 2, 2]],
    baht: [[15, 2, 2, 4], [15, 26, 2, 4], [8, 5, 3, 22], [11, 5, 9, 3], [11, 14, 10, 3], [11, 24, 10, 3], [19, 7, 3, 8], [21, 16, 3, 9], [15, 8, 2, 6], [15, 17, 2, 7]],
    braces: [[9, 3, 4, 3], [7, 5, 3, 9], [4, 14, 4, 4], [7, 18, 3, 9], [9, 26, 4, 3], [19, 3, 4, 3], [22, 5, 3, 9], [24, 14, 4, 4], [22, 18, 3, 9], [19, 26, 4, 3]],
    ask: [[8, 4, 16, 3], [5, 7, 4, 6], [23, 7, 4, 7], [18, 14, 6, 3], [14, 17, 4, 5], [14, 25, 4, 4]],
    key: [[5, 9, 9, 3], [5, 20, 9, 3], [3, 11, 3, 10], [13, 11, 3, 10], [16, 14, 13, 4], [22, 18, 3, 4], [26, 18, 3, 5]],
    book: [[8, 2, 2, 4], [22, 2, 2, 4], [3, 5, 26, 5], [2, 6, 1, 22], [29, 6, 1, 22], [3, 28, 26, 1], [5, 13, 4, 3], [11, 13, 4, 3], [17, 13, 4, 3], [23, 13, 4, 3], [5, 18, 4, 3], [16, 17, 6, 5], [23, 18, 4, 3], [5, 23, 4, 3], [11, 23, 4, 3], [17, 23, 4, 3], [11, 18, 4, 3]],
  };
})();
function hologram(cv, o) { // o: look() · mode() · power() · y = กลางโลโก้จากขอบบน · size = ความกว้างโลโก้ · eyes() = ท่าตา เมื่อเป็นใบหน้า Dex
  const g = cv.getContext('2d'), made = {}, sp = [], TINT = [[20, 184, 217], [217, 64, 154]].map(c => rgba(c, 1));
  let W = 0, H = 0, d = 1, fig = null, old = null, wave = 1, dir = 1, rise = 1, from = null, pow = o.power(), raf = 0, last = 0, was = 0, seen = true, lut = [], key = '', off = '', t = 0, px = 0, py = 0, touch = 0, tug = 0, tugTo = 0;
  // อ่านว่าโลโก้โดนแต่ละช่องไฟกี่ส่วน: c = ขนาดจุด · e = ขอบหันไปทางไหน (บวก = ซ้ายบน)
  const trace = (n, paint) => {
    const S = 6, c = document.createElement('canvas'); c.width = c.height = n * S; const x = c.getContext('2d', { willReadFrequently: true }), k = n * S; x.scale(k / 24, k / 24); paint(x);
    const a = x.getImageData(0, 0, k, k).data, sum = new Float32Array(n * n), cells = []; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) sum[(j / S | 0) * n + (i / S | 0)] += a[(j * k + i) * 4 + 3];
    const at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : Math.min(1, sum[j * n + i] / (255 * S * S));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = at(i, j); if (v > .13) cells.push({ u: (i + .5) / n, v: (j + .5) / n, c: Math.sqrt(Math.min(1, v * 1.12)), e: clamp((at(i + 1, j) - at(i - 1, j) + at(i, j + 1) - at(i, j - 1)) * .7, -1, 1), h: hash(i, j) }); }
    return { n, cells };
  };
  const LUT = new Map(), lutOf = l => { let v = LUT.get(l); if (!v) LUT.set(l, v = Array.from({ length: 64 }, (_, i) => rgba(ramp(l.stops, i / 63), 1))); return v; };
  const figure = (k, c) => c ? made[k + c] ||= { ...FACE32(k), tint: c } : made[k] ||= k === 'auto' ? { n: 25, pet: true, cells: [] } : trace(32, x => {
    if (FIG[k]) { x.scale(.75, .75); for (const r of FIG[k]) x.fillRect(...r); return; } const s = VENDOR[k]; if (!s) { x.font = '700 24px Inter, sans-serif'; x.textAlign = 'center'; x.fillText(k[0].toUpperCase(), 12, 20.6); return; }
    for (const m of s.matchAll(/ d="([^"]+)"/g)) x.fill(new Path2D(m[1]), /evenodd/.test(s) ? 'evenodd' : 'nonzero');
  });
  const pet = f => { f.cells.length = 0; DRAW.crystal((x, y, col, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x > 24 || y > 24) return; f.cells[y * 25 + x] = { u: (x + 1) / 25, v: (y + .5) / 25, col, a }; }, 'idle', calm.matches ? 1 : t, pow, () => {}); return f; };
  const size = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; d = Math.min(3, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); wake(); };
  const paint = (f, side) => { // side 1 = ตัวใหม่ (หลังคลื่น) · -1 = ตัวเก่า (หน้าคลื่น)
    const k = HOLO[key], lt = f.tint ? lutOf(tint(f.tint, key)) : lut, S = o.size * (f.pet ? 1.06 : 1) * rise, p = S / f.n, cx = W / 2 + tug * 16, cy = (from != null && rise < 1 ? lerp(from, o.y, clamp((rise - .16) / .84)) : o.y) + (calm.matches ? 0 : Math.sin(t * 1.15) * 1.8), front = wave * 1.6 - .3, spin = t * 1.7, sweep = (t * .34) % 2.6 - .3, full = wave >= 1;
    // ชั้นล่าง (0) = เงาสีเหลื่อมที่ขอบ ฟ้าซ้ายบน ชมพูขวาล่าง · ชั้นบน (1) = ตัวโลโก้
    for (let layer = f.pet ? 1 : 0; layer < 2; layer++) for (const q of f.pet ? pet(f).cells : f.cells) {
      if (!q || !layer && Math.abs(q.e) < .16) continue; let see = 1, hot = 0; if (!full) { const x = dir > 0 ? q.u : 1 - q.u, z = clamp((front - x) / .24); see = side > 0 ? z : 1 - z; hot = 1 - Math.abs(z * 2 - 1); if (see < .03) continue; }
      let X = cx + (q.u - .5) * S - dir * hot * 5, Y = cy + (q.v - .5) * S + (hot ? ((q.h ?? hash(q.u * 25, q.v * 25)) - .5) * 26 * hot : 0);
      if (touch > .01) { const dx = X - px, dy = Y - py, r = Math.hypot(dx, dy); if (r < 46 && r > .1) { const m = (1 - r / 46) ** 2 * 7 * touch; X += dx / r * m; Y += dy / r * m; } }
      if (f.pet) { const s = p * .84 * (.5 + .5 * see); g.globalAlpha = q.a * see; g.fillStyle = q.col; g.fillRect(X - s / 2, Y - s / 2, s, s); continue; }
      const lit = clamp((pow * 1.3 - (1 - q.v) + (q.h - .5) * .36) / .16), s = p * .84 * q.c * (.55 + .45 * see) * (1 + hot * .25);
      if (!layer) { const w = p * .56 * Math.sign(q.e); g.globalAlpha = see * Math.min(1, Math.abs(q.e) * 1.2) * (.2 + .38 * lit); g.fillStyle = TINT[q.e > 0 ? 0 : 1]; g.fillRect(X - w - s / 2, Y - w - s / 2, s, s); continue; }
      if (lit < .99) { g.globalAlpha = see * (1 - lit) * .82; g.fillStyle = off; g.fillRect(X - s / 2, Y - s / 2, s, s); }
      if (lit > .01) { const z = q.u + q.v - sweep, gl = calm.matches ? 0 : Math.exp(-z * z * 34), n = clamp(k.tone + (q.v - .5) * k.slope + (calm.matches ? 0 : Math.sin(q.u * 6 - q.v * 4 - spin) * .07) + (q.h - .5) * .2 + gl * k.glint * pow + hot * .2 + (q.b || 0) * (key === 'light' ? 1 : .9)); g.globalAlpha = see * lit; g.fillStyle = lt[n * 63 | 0]; g.fillRect(X - s / 2, Y - s / 2, s, s); }
    }
    if (f.id) for (const [x, y] of eyeCells(f.id, o.eyes?.() || 'open', /^[LRUD]$/.test(o.eyes?.() || '') && f.id !== 'cyclops')) for (let a = 0; a < 4; a++) { /* ตา: จุดเต็มช่อง โทนจัดสุดของสีตัวเอง */
      const u = (x * 2 + (a & 1) + .5) / 32, v = (y * 2 + (a >> 1) + .5) / 32; let see = 1; if (!full) { const z = clamp((front - (dir > 0 ? u : 1 - u)) / .24); see = side > 0 ? z : 1 - z; } if (see < .03) continue; const s = p * 1.02; g.globalAlpha = see; g.fillStyle = key === 'light' ? lt[63] : '#fff'; g.fillRect(cx + (u - .5) * S - s / 2, cy + (v - .5) * S - s / 2, s, s);
    }
  };
  function draw(dt) {
    const L = o.look(), m = o.mode(), k = HOLO[m]; if (key !== m) { key = m; lut = Array.from({ length: 64 }, (_, i) => rgba(ramp(L.stops, i / 63), 1)); off = rgba(k.cold, 1); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); const cx = W / 2 + tug * 16, cy = o.y, R = o.size * .78 * rise;
    // ช่องไฟที่ดับรอบโลโก้ + แสงฟุ้ง: จางหายเป็นวงกลม
    const P = 6, C = Math.ceil(R * 1.34 / P); g.fillStyle = rgba(L.off, 1); for (let i = -C; i <= C; i++) for (let j = -C; j <= C; j++) { const r = Math.hypot(i, j) * P / (R * 1.34); if (r >= 1) continue; g.globalAlpha = (1 - r) ** 1.5 * k.off * rise; g.fillRect(cx + i * P - 1.5, cy + j * P - 1.5, 3, 3); }
    g.globalAlpha = 1; const c = ramp((fig.tint ? tint(fig.tint, key) : L).stops, fig.tint && key === 'light' ? .33 : .5), h = g.createRadialGradient(cx, cy + 12, 0, cx, cy + 12, R * 1.3), A = k.halo * (.25 + .75 * pow) * rise; h.addColorStop(0, rgba(c, A)); h.addColorStop(.5, rgba(c, A * .42)); h.addColorStop(1, rgba(c, 0)); g.fillStyle = h; g.fillRect(0, 0, W, H);
    if (old && wave < 1) paint(old, -1); paint(fig, 1);
    for (let i = sp.length - 1; i >= 0; i--) { const s = sp[i]; s.t += dt; if (s.t > s.life) { sp.splice(i, 1); continue; } s.x += s.vx * dt; s.y -= s.vy * dt; const q = s.t / s.life; g.globalAlpha = (1 - q) ** 1.3 * .9; g.fillStyle = (fig.tint ? lutOf(tint(fig.tint, key)) : lut)[(key === 'light' ? .3 + .35 * q : .85 - .45 * q) * 63 | 0]; g.fillRect(Math.round(s.x / 5) * 5 - 1.5, Math.round(s.y / 5) * 5 - 1.5, 3, 3); }
    g.globalAlpha = 1;
  }
  function tick(ms) {
    const busy = wave < 1 || rise < 1 || Math.abs(o.power() - pow) > .004 || touch > .02 || Math.abs(tugTo - tug) > .004; if (!busy && ms - was < 30) { raf = requestAnimationFrame(tick); return; } was = ms;
    const now = ms / 1000, dt = Math.min(.05, now - (last || now)) || .016, want = o.power(), still = calm.matches; last = now; t += dt;
    if (still) { pow = want; wave = rise = 1; } else {
      pow += (want - pow) * Math.min(1, dt * 7); if (wave < 1) { wave = Math.min(1, wave + dt / .52); if (wave === 1) old = null; } if (rise < 1) { rise = Math.min(1, rise + (1.02 - rise) * Math.min(1, dt * 9)); if (rise > .995) { rise = 1; from = null; } }
      touch += ((px ? 1 : 0) - touch) * Math.min(1, dt * 8); tug += (tugTo - tug) * Math.min(1, dt * 14); tugTo *= 1 - Math.min(1, dt * 6);
      if (sp.length < 40 && pow > .3 && rise === 1 && Math.random() < dt * 26 * pow * pow) { const a = Math.random() * 6.3, r = o.size * (.3 + Math.random() * .22); sp.push({ x: W / 2 + Math.cos(a) * r, y: o.y - Math.abs(Math.sin(a)) * r * .8, vx: (Math.random() - .5) * 12, vy: 12 + Math.random() * 34, t: 0, life: .7 + Math.random() }); }
    }
    if (W) draw(dt); raf = seen && !still && cv.isConnected ? requestAnimationFrame(tick) : 0; if (!raf) last = 0;
  }
  const wake = () => { if (!raf && cv.isConnected) raf = requestAnimationFrame(tick); };
  const host = cv.parentElement; host.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = cv.getBoundingClientRect(); px = e.clientX - r.x; py = e.clientY - r.y; }, { passive: true }); host.addEventListener('pointerleave', () => { px = 0; });
  new ResizeObserver(size).observe(cv); new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); }).observe(cv);
  return {
    show(k, way = 1, c = '') { const f = figure(k, c); if (f === fig) { wave = calm.matches ? 1 : 0; old = f; dir = way; } else { old = fig; fig = f; dir = way; wave = old && !calm.matches ? 0 : 1; } wake(); },
    open(y) { if (!calm.matches) { rise = .16; from = y; } wake(); }, pull(v) { tugTo = clamp(v, -1, 1); wake(); }, wake,
  };
}
