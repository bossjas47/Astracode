// มาสคอตของ Kyber ตัวที่อนุมัติ (ผลึก) คัดจาก neon/mock/mascots.js · วาดจากช่องไฟ 24×24 ช่องบน canvas เดียว · m = อารมณ์ · p = พลัง 0–1 · t = วินาที
const PAL = {
  crystal: { a: '#d8f5fe', b: '#b9ecf8', c: '#5fc3ea', d: '#8f9bff', e: '#4b4fe0', f: '#2a2a94', g: '#d9409a', h: '#7c1f7d', k: '#120f33', w: '#ffffff', r: '#ff9cc4', o: '#ff885d', y: '#ffe59a' },
};
const mx = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * Math.min(1, Math.max(0, t))).toString(16).padStart(2, '0')).join(''); };
const wobble = (n, s) => { const v = Math.sin(n * 91.7 + s * 47.3) * 9301.77; return v - Math.floor(v); };
// ตาแบบเดียวกันทุกตัว: [x,y] มุมซ้ายบน · w กว้าง · สูง 3
function eyes(put, m, t, L, R, y, w, ink, shine) {
  const shut = m === 'sleep' || (['idle', 'think', 'ask'].includes(m) && t % 4.2 > 4.05), lx = m === 'think' ? (Math.floor(t / .9) % 3) - 1 : 0;
  for (const x of [L, R]) {
    if (m === 'fail') { for (const [i, j] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) put(x + i - (w === 2 && x === R ? 0 : w === 2 ? 1 : 0), y + j, ink); continue; }
    if (m === 'done') { const o = w === 2 && x === L ? -1 : 0; put(x + o, y + 1, ink); put(x + o + 1, y, ink); put(x + o + 2, y + 1, ink); continue; }
    if (shut) { for (let i = 0; i < w; i++) put(x + i, y + 1.5 | 0, ink); if (w === 2) put(x + (x === L ? -1 : 2), y + 1, ink); continue; }
    const top = m === 'work' ? 1 : 0, up = m === 'think' ? -1 : 0;
    for (let j = top; j < 3; j++) for (let i = 0; i < w; i++) put(x + i + lx, y + j + up, ink);
    put(x + lx, y + top + up, shine);
  }
}
const extras = (put, m, t, P) => {
  if (m === 'think') for (let i = 0; i < 3; i++) if (Math.floor(t * 2.4) % 4 > i) put(16 + i * 2, 1 - (i & 1), P);
  if (m === 'ask' && t % 1 < .65) for (const y of [0, 1, 2, 4]) { put(21, y, P); put(22, y, P); }
  if (m === 'sleep') { const s = t * .5 % 1, y = 3 - Math.round(s * 3), a = s < .85 ? 1 - s * .5 : 0; for (const [i, j] of [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]) put(19 + i, y + j, P, a); }
  if (m === 'done') for (let i = 0; i < 6; i++) { const s = (t * .8 + i / 6) % 1, ang = i * 1.05 + .4; put(Math.round(11.5 + Math.cos(ang) * (8 + s * 5)), Math.round(9 + Math.sin(ang) * (6 + s * 5)), P, 1 - s); }
};
const DRAW = {
  crystal(put, m, t, p, halo) {
    const c = PAL.crystal, slow = m === 'sleep', bob = slow ? 0 : m === 'done' ? -Math.round(Math.abs(Math.sin(t * 5)) * 2) : Math.round(Math.sin(t * (m === 'work' ? 7 : 2.4)) * .5 - .5), y0 = 2 + bob, dim = x => slow ? mx(x, '#777486', .45) : x, fire = slow ? .1 : m === 'think' ? .45 + .55 * (.5 + .5 * Math.sin(t * (3 + 4 * p))) : .4 + .6 * p;
    const st = m === 'work' ? Math.floor(t * 5) % 2 : -1;
    for (const [x, k] of [[7, 0], [14, 1]]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (!(j && i === (k ? 2 : 0))) put(x + i, 20 + j - (k === st ? 1 : 0), dim(k ? c.h : c.e));
    for (let r = 0; r < 19; r++) {
      const h = r <= 7 ? r + 1 : r <= 15 ? 8 : r === 16 ? 7 : r === 17 ? 6 : 5, f = r < 3 ? 0 : Math.min(r - 2, 5, h - 1);
      for (let x = 12 - h; x < 12 + h; x++) {
        let col = x < 12 - f ? mx(c.b, c.c, r / 15) : x >= 12 + f ? mx(c.g, c.h, (r - 2) / 17) : mx(c.d, c.e, (r - 3) / 13);
        if (x === 12 - f - 1 && r <= 8) col = c.a; if (x === 12 + f && r >= 1 && r <= 7) col = mx(c.g, c.a, .45); if (r >= 16) col = mx(col, c.f, .4);
        put(x, y0 + r, dim(col));
      }
    }
    // ไฟข้างใน: ใหญ่และสว่างตามระดับความคิด
    halo(11.5, y0 + 14, 3 + 6 * fire, '#ffa45c', .55 * fire);
    for (let r = -3; r <= 3; r++) for (let x = 8; x < 16; x++) { const q = Math.abs(r) + Math.abs(x - 11.5) - .5, R = 1 + Math.round(fire * 2); if (q <= R && y0 + 15 + r < y0 + 18) put(x, y0 + 15 + r, q < 1 ? mx(c.y, '#ffffff', fire * .5) : q < 2 ? mx(c.o, c.y, .35 + fire * .4) : c.o); }
    if (m === 'fail') for (const [x, y] of [[13, 2], [14, 3], [13, 4], [14, 5], [15, 6], [14, 7]]) put(x, y0 + y, c.k);
    eyes(put, m, t, 8, 14, y0 + 7, 2, c.k, c.w); if (m !== 'sleep' && m !== 'fail') { put(7, y0 + 11, c.r, .9); put(16, y0 + 11, c.r, .9); } if (m === 'done') { for (const x of [10, 11, 12, 13]) put(x, y0 + 10, c.k); put(11, y0 + 11, c.r); put(12, y0 + 11, c.r); } else if (m === 'ask') { for (const y of [10, 11]) { put(11, y0 + y, c.k); put(12, y0 + y, c.k); } } else if (m !== 'fail') { put(11, y0 + 11, c.k); put(12, y0 + 11, c.k); }
    const wv = m === 'work' ? Math.floor(t * 5) % 2 : 0, hy = m === 'done' ? 6 : 11; for (const k of [0, 1]) { const X = x => k ? 23 - x : x, y = y0 + hy + (m === 'work' && k === wv ? -1 : 0) + (slow ? 2 : Math.round(Math.sin(t * 2.4 + k * 1.5 + 1) * .5)); for (const [i, j] of [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [1, 3]]) put(X(i), y + j, dim(k ? mx(c.g, c.h, j / 4) : mx(c.b, c.c, j / 3))); }
    extras(put, m, t, c.o);
  },
};
function mascot(cv, get) {
  const g = cv.getContext('2d'); let raf = 0, seen = true, was = 0;
  const frame = ms => {
    if (ms - was < 30) { raf = requestAnimationFrame(frame); return; } was = ms;
    const d = Math.min(3, devicePixelRatio || 1), W = cv.clientWidth, n = Math.round(W * d); if (!n) { raf = 0; return; } if (cv.width !== n || cv.height !== n) cv.width = cv.height = n; const { id, m, p } = get(), t = calm.matches ? 1 : ms / 1000, u = n / 26, z = W > 60 ? .84 : 1; g.clearRect(0, 0, n, n);
    const halo = (x, y, r, col, a) => { const k = g.createRadialGradient((x + 1.5) * u, (y + 1.5) * u, 0, (x + 1.5) * u, (y + 1.5) * u, r * u), h = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)).join(); k.addColorStop(0, `rgba(${h},${a})`); k.addColorStop(1, `rgba(${h},0)`); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-over'; g.fillStyle = k; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over'; };
    DRAW[id]((x, y, col, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < -1 || y < -1 || x > 24 || y > 24) return; g.globalAlpha = a; g.fillStyle = col; if (z === 1) { const X = Math.floor((x + 1) * u), Y = Math.floor((y + 1) * u); g.fillRect(X, Y, Math.floor((x + 2) * u) - X, Math.floor((y + 2) * u) - Y); return; } const X = (x + 1 + (1 - z) / 2) * u, Y = (y + 1 + (1 - z) / 2) * u; if (a === 1) g.clearRect((x + 1) * u - .5, (y + 1) * u - .5, u + 1, u + 1); g.fillRect(X, Y, u * z, u * z); }, m, t, p, halo);
    raf = seen && !calm.matches ? requestAnimationFrame(frame) : 0;
  };
  const go = () => { cancelAnimationFrame(raf); was = 0; raf = requestAnimationFrame(frame); };
  new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) go(); }).observe(cv); go(); return go;
}
