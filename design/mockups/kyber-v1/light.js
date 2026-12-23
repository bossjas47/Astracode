// แสงของ V1 · ใช้ชุดคณิตเดียวกับแถบ effort (dial.js: hash, clamp, lerp, ramp, rgba, calm)
// 1) field = ไฟทั้งจอ: หนึ่งช่องไฟ = จุด 2×2 + ร่อง 1 พิกเซลบน canvas เล็ก แล้วให้ CSS ขยาย จึงถูกมาก · แสงฟุ้งเป็น canvas จิ๋วอีกใบอยู่ข้างใต้
// 2) rim   = จุดไฟวิ่งรอบขอบช่องพิมพ์ (AI กำลังทำงาน)
// 3) gauge = วงจุดรอบปุ่มกลม (ลิมิตที่เหลือ)
'use strict';
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const sdBox = (x, y, b) => { const qx = Math.abs(x - b.x - b.w / 2) - (b.w / 2 - b.r), qy = Math.abs(y - b.y - b.h / 2) - (b.h / 2 - b.r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - b.r; };

// เกณฑ์ติดดับของแต่ละช่องไฟ (blue noise 32×32): จุดกระจายสม่ำเสมอ ไล่ความสว่างได้เนียน ไม่ซ่าเหมือนสุ่มธรรมดา
const BLUE = Uint8Array.from(atob('d7TxkUajLXnsn73mV/gHoMcZstGk7MUvswGZQrZhBDwpZwo50hfEkzxlA3EsuId0VPaCBk8hgGDfh+8meqeU/9VR5LFshOZcIPqMx9oaQ+UomWDmj7n1oBtPa8IT3Um+EaB/HvdLCLXWpzNIm2uovg3WP8MxWglAzrAz+leFIW6NMspfqTCadVIQfO0KWfM4i22vEnjVlnDnjwibzzmr8LZE3wKL0+w/yOJhtNGCJM1V+SPrpkf9FSt8TLhm4wZbJ/t2VsAjYxWIK5wcPZO5A6KARJFlJr6rYsTrFimVeMaaE6c89Hy6pf/ATfJw3ktm1xS70ALihFPeOKFy9j/TTWmE2SyWC1AzaQB4rQ0q/Hk36V0ud547CpAdzUmKsg3pIcFcs2zl0oPfQJHVXcObsSCQp/dLyO9urvpdAN1iM6r5QwTtHEGsEZrHI+s1gxJE3FN+GbJhItgxebydJsR6kFfLonuNymEt9lZspUu38W/KBb07ig+Xv1YWQoTzTuESdifaNlTzoHm8GYgGzB9fkjL0ZODN/0WBqPHOZQ6mPrjnY5QStCYISuk5sPxymeIPrHWfJ1hzLecFjiiw2W8imApJ9cNx4YrUaJfbWS7WPFXFHUaNCa7GYj1v41M0i/2/MK2GO1qmMsIOJUODE7mL+YDotNfwmB3borsalckDWn/dbB7QAv5OgrN0xeqqTCRiBDplFk42flUM+0d27qFCzFKc77V6lBXaW/idAWfRnr7bpYbOcbz0k8yFLq0XZ+YaihFFL2bpQaQvHFE6feUVdDBR/CWeAWRCH2ngUMGGKrnzw17eoSK/cOSMz/KWKUb1lAuzPuvILeS1ntEI+D2oczejfQnKU4UFrGi2DFnGh61d1GuBV4yodw5YN3uWXtwGatQf94811/tIGDZ2o+ERNuwjwhDZG0z+y4nuIroUyVCNLLpIbbAbX5jS8L8gak3NcpJI6Jw3u2opRa9w5Ead/q9b6JsN7n3HK4lRgT7/t4MDqTGyel7gF5/ZApFjKH4Y3wB8ONpWoT/oDqvdB5Ur21n5Zh3yBZKCwlrxOtK96j5PxapoJbsTdbdkJ2/JW6waQbyHyE/QQPgwch6qUAukc9UeiPzLkDL2StOc9UeJ7XWZ4w8uo2uuEE64lX/7Z48sXppBEE1g14EBjjkYui8J1lQ4eO+OH+p70+cHzjQXwO4HtuV3ru0ZpsRY4aR7z2mxIaXMRWDBNZ1jKEdtsdxEf/dtNMkqmEBoJP1uC1LwQ479XAC1GOJUFIjBovJSlyWpFkrchgRx3reJNK/YkyTAFH7Yl/R9ktSr/jochQ90xljPnyBfvfpVDNBMG4A7qWTgNUpuKj1qDElz2FzL6jHjjA=='), c => c.charCodeAt(0));
const soft = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);

function lightField(host, o) { // o: src() กรอบช่องพิมพ์ · quiet() กรอบข้อความที่ต้องเว้นไฟ · look() · power() 0–1 · settled(ext)
  // หลักเดียวกับแถบ effort: ชิดแหล่งไฟ = แน่นและเข้มสุด → ส้ม → พีช → ดับ · คลื่นมีขอบคม มีประกายหลุดออกไปไม่กี่จุด · ไกลกว่านั้นว่างเปล่า
  const [haze, dots] = host.querySelectorAll('canvas'), g = dots.getContext('2d'), hz = haze.getContext('2d'), lut = new Uint32Array(256), HZ = 5, SP = 24;
  let P = 6, C = 0, R = 0, N = 0, W3 = 0, hC = 0, D, A, S, Q, V, X, Y, E, IN, Z, B = null, hv, hd, img, px, him, hpx, up1 = 1, L = null, off = 0, ext = 0, from = 0, goal = 0, p0 = 0, dur = 1, raf = 0, last = 0, t = 0, busyTill = 0, sleepAt = 0, cost = 0, pw = .5, rip = [], ptr = null, sp = [];
  const pack = (c, a) => (a << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0;
  function paint() { const l = o.look(); if (l === L) return; L = l; for (let i = 0; i < 256; i++) lut[i] = pack(ramp(l.stops, i / 255), 255); off = pack(l.off, 0); }
  function lay() { // ขนาดจอหรือกรอบเปลี่ยน: คิดระยะของทุกช่องใหม่ครั้งเดียว ระหว่างเล่นไม่ต้องคิดซ้ำ
    const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; paint();
    P = parseFloat(getComputedStyle(host).getPropertyValue('--pitch')) || 6; while (W * H / (P * P) > 13e4) P += 3; const c = Math.ceil(W / P), r = Math.ceil(H / P);
    if (c !== C || r !== R) {
      C = c; R = r; N = C * R; [D, A, S, Q, V, X, Y, E, IN] = Array.from({ length: 9 }, () => new Float32Array(N)); W3 = C * 3; dots.width = W3; dots.height = R * 3; hC = Math.ceil(C / HZ); haze.width = hC; haze.height = Math.ceil(R / HZ); hv = new Float32Array(hC * haze.height); hd = new Float32Array(hC * haze.height); sp = [];
      dots.style.width = C * P + 'px'; dots.style.height = R * P + 'px'; haze.style.width = hC * HZ * P + 'px'; haze.style.height = haze.height * HZ * P + 'px';
      img = g.createImageData(W3, R * 3); px = new Uint32Array(img.data.buffer); Z = new Uint8Array(N); him = hz.createImageData(hC, haze.height); hpx = new Uint32Array(him.data.buffer);
      for (let i = 0; i < N; i++) A[i] = (BLUE[(i / C & 31) << 5 | i % C & 31] + .5) / 256;
    }
    const b = B = o.src(), q = o.quiet(); up1 = Math.max(120, b.y); const w1 = Math.max(.0066, 5.2 / W); // จอแคบก็ยังเห็นคลื่นเป็นลูก // up1 = ระยะจากช่องพิมพ์ถึงขอบบนจอ ใช้เป็นไม้บรรทัดของแสง
    for (let i = 0; i < N; i++) {
      const x = (i % C + .5) * P, y = ((i / C | 0) + .5) * P, d = sdBox(x, y, b); X[i] = x; Y[i] = y; E[i] = clamp((x - b.x) / (b.w - b.h * .5)); D[i] = Math.max(0, d) * (1.14 - .24 * E[i]); IN[i] = soft((-d - 1) / 11); // E: 0 = ปลายซ้ายของช่องพิมพ์ → 1 = ปุ่มส่ง (แหล่งไฟ เหมือนปุ่มเลื่อนของแถบ effort)
      S[i] = .56 * Math.sin(x * w1 + 1.1) + .3 * Math.sin(x * w1 * 2.3 - y * .006 + .4) + .14 * Math.sin((x + y) * .013 + 2); // เส้นขอบคลื่นโค้งไม่เท่ากัน
      let k = 1; for (const z of q) k *= soft((sdBox(x, y, z) - z.pad) / z.soft); Q[i] = k;
    }
    for (let i = 0; i < hd.length; i++) hd[i] = sdBox((i % hC + .5) * HZ * P, ((i / hC | 0) + .5) * HZ * P, b);
    wake(1);
  }
  const put = (i, col) => { const j = (i / C | 0) * 3 * W3 + (i % C) * 3; px[j] = px[j + 1] = px[j + W3] = px[j + W3 + 1] = col; };
  function draw(dt) {
    const still = calm.matches, wantP = o.power(), moving = goal !== ext; pw += still ? wantP - pw : (wantP - pw) * Math.min(1, dt * 4.5);
    const reach = up1 * lerp(.24, .76, pw) * ext, inv = 1 / Math.max(1, reach), sharp = moving ? 1 : 0, up = still ? 1 : Math.min(1, dt * 11), dn = still ? 1 : Math.min(1, dt * 9), now = t, turn = now * .075, deep = lerp(.72, 1, pw); let live = false;
    rip = rip.filter(r => now - r.t < 1.5); hv.fill(0);
    for (let i = 0; i < N; i++) {
      const d = D[i], u = d * inv * (1 - .11 * S[i]); if (u >= 1.12 && V[i] === 0) { if (!Z[i]) { put(i, 0); Z[i] = 1; } continue; } Z[i] = 0; let on = 0, tone = 0;
      if (u < 1) {
        const c = u < 0 ? 1 : 1 - u, q = (u * 2.7 - turn + S[i] * .36) % 1, w = q < 0 ? q + 1 : q, crest = w * w * w; // w: 0 หลังคลื่น → 1 ที่ขอบหน้า แล้วตกทันที
        let v = c * c * (1.5 - .5 * c) * (.36 + .64 * w) + .66 * Math.sqrt(c) * crest * soft(c * 7); if (u < .34) v = lerp(1.1, v, soft((u - .06) / .28)); // ติดช่องพิมพ์ = ไฟเต็มทุกช่อง
        tone = c ** 1.35 * (.74 + .26 * E[i]) + .1 * crest * c; const m = IN[i]; if (m) { const e = E[i], wv = .5 + .5 * Math.sin(e * 15 - now * 1.5 + S[i]); v = lerp(v, .22 + .8 * e ** 1.4 + .26 * wv * (1 - .5 * e), m); tone = lerp(tone, .1 + .32 * e ** 1.6 + .08 * wv, m); } /* ในช่องพิมพ์: ซีดทางซ้าย ส้มไปหาปุ่มส่ง แต่ไม่ถึงโทนเข้มสุดเลย เพราะมีตัวหนังสือกับไอคอนอยู่ข้างบน */ if (sharp && u > .86) { const z = (u - .86) / .14; v += .8 * z; tone += .3 * z; }
        for (const r of rip) { const z = (d - (now - r.t) * 560) / 36; if (z > -2.4 && z < 2.4) { const e = r.a * Math.exp(-z * z) * (1 - (now - r.t) / 1.5); v += e; tone += .25 * e * (1 - m); } }
        if (ptr) { const dx = X[i] - ptr.x, dy = Y[i] - ptr.y, z = dx * dx + dy * dy; if (z < 14400) v += .4 * ptr.a * (1 - z / 14400) * c; }
        v *= Q[i]; on = v < .02 ? 0 : soft((v - A[i]) / .14 + .5) * Math.min(1, Q[i] * 3);
      }
      let a = V[i]; a += (on - a) * (on > a ? up : dn); if (Math.abs(on - a) > .02) live = true; else a = on; V[i] = a;
      let col = 0; if (a > .015) { const k = clamp(L.t0 + (L.t1 - L.t0) * tone * deep + (A[(i * 7 + 13) % N] - .5) * .13); col = (lut[k * 255 | 0] & 0xffffff | Math.round(255 * a) << 24) >>> 0; } else if (u < 1.12) col = (off | Math.round(255 * L.offA * soft((1.12 - u) / .85) * Q[i]) << 24) >>> 0; put(i, col); // ช่องที่ดับจางหายไปเมื่อไกลแสง
      hv[((i / C | 0) / HZ | 0) * hC + (i % C / HZ | 0)] += a * (.3 + .7 * tone);
    }
    // ประกายที่หลุดพ้นขอบคลื่น: ไม่กี่จุด ลอยออกจากช่องพิมพ์แล้วดับ
    if (!moving && ext > .9) {
      const most = Math.round(lerp(3, SP, pw)); if (!still) { sp = sp.filter(s => (s.t += dt) < s.life); if (sp.length < most && Math.random() < dt * 14) spark(inv); } else if (!sp.length) for (let k = 0; k < most * 4 && sp.length < most * .6; k++) spark(inv, .3);
      for (const s of sp) { const m = s.t / s.life, x = s.x + s.nx * s.v * s.t, y = s.y + s.ny * s.v * s.t, i = (y / P | 0) * C + (x / P | 0); if (x < 0 || y < 0 || x >= C * P || i >= N) continue; const a = Math.min(1, m * 8) * (1 - m) ** .8 * Q[i]; if (a > V[i]) Z[i] = 0, put(i, (lut[clamp(s.k) * 255 | 0] & 0xffffff | Math.round(255 * a) << 24) >>> 0); }
      if (sp.length && !still) live = true;
    }
    g.putImageData(img, 0, 0);
    const h = L.haze[2] << 16 | L.haze[1] << 8 | L.haze[0], gl = L.glow * lerp(.45, 1, pw) * Math.min(1, ext * 2.4); for (let i = 0; i < hv.length; i++) { const d = Math.max(0, hd[i]) / 80, e = .55 + .45 * clamp((((i % hC) + .5) * HZ * P - B.x) / B.w); hpx[i] = (h | Math.round(255 * Math.min(.95, hv[i] / (HZ * HZ) * L.hazeA + gl * e * Math.exp(-d * d))) << 24) >>> 0; } hz.putImageData(him, 0, 0); return live;
  }
  function spark(inv, m0 = 0) { for (let k = 0; k < 24; k++) { const i = Math.random() * N | 0, u = D[i] * inv * (1 - .11 * S[i]); if (u < .5 || u > 1.05 || V[i] > .1 || Q[i] < .7) continue; const j = i + (X[i] > B.x + B.w / 2 ? -3 : 3), near = V[clamp(i + C * 4, 0, N - 1)] > .3 || V[clamp(j, 0, N - 1)] > .3 || V[clamp(i + C * 7, 0, N - 1)] > .3; if (!near) continue; const b = B, nx = X[i] - clamp(X[i], b.x, b.x + b.w), ny = Y[i] - clamp(Y[i], b.y, b.y + b.h), l = Math.hypot(nx, ny) || 1, life = 1.1 + Math.random() * 1.5; sp.push({ x: X[i], y: Y[i], nx: nx / l + (Math.random() - .5) * .5, ny: ny / l, v: 14 + Math.random() * 30, t: life * m0, life, k: L.t0 + .16 + Math.random() * .42 }); return; } }
  function tick(ms) {
    raf = 0; const s = ms / 1000, moving = goal !== ext || s < busyTill, gap = moving ? cost > 7 ? 1 / 30 : 0 : 1 / 15; // เปลี่ยนฉากหรือพิมพ์ = เต็มเฟรม (วาดหนึ่งครั้งเกิน 7 ms = ครึ่งเฟรม) · ที่เหลือ 15 ภาพต่อวินาที (จอจุดไฟดูเป็นธรรมชาติที่ความเร็วนี้)
    if (s - last < gap - .004) { raf = requestAnimationFrame(tick); return; }
    const dt = Math.min(.08, s - last || .016); last = s; if (!calm.matches) t += dt;
    if (goal !== ext) { p0 += dt / dur; ext = p0 >= 1 || calm.matches ? goal : lerp(from, goal, ease(p0)); if (ext === goal) o.settled?.(goal); }
    const w0 = performance.now(), live = draw(dt); cost += (performance.now() - w0 - cost) * .25; if (ptr) { ptr.a += ((ptr.on ? 1 : 0) - ptr.a) * Math.min(1, dt * 5); if (!ptr.on && ptr.a < .02) ptr = null; }
    if (goal !== ext || !calm.matches && ext > 0 && (s < sleepAt || ptr)) raf = requestAnimationFrame(tick); // ไม่มีใครแตะ 20 วินาที: แสงนิ่ง ประหยัดแบต
  }
  function wake(sec = .4) { const s = performance.now() / 1000; busyTill = Math.max(busyTill, s + sec); sleepAt = s + 20; if (!raf && N) { last = Math.max(last, s - .05); raf = requestAnimationFrame(tick); } }
  new ResizeObserver(lay).observe(host);
  return { lay, wake, get ext() { return ext; }, get cells() { return N; }, theme() { paint(); wake(.1); },
    to(v, sec = .95) { if (!N) lay(); goal = v; from = ext; p0 = 0; dur = sec; sp = []; if (calm.matches) { ext = v; draw(.016); o.settled?.(v); } wake(sec + .2); }, // แผ่ออก (1) หรือดูดกลับเข้าช่องพิมพ์ (0)
    ripple(a = .5) { if (calm.matches || ext < .5) return; if (rip.length > 3) rip.shift(); rip.push({ t, a }); wake(1.5); },
    seek(v, d = 0) { t = (v ?? t) + d; cancelAnimationFrame(raf); raf = 0; draw(1); draw(1); }, // หยุดแสงไว้ที่จังหวะหนึ่ง (ใช้วัดความต่างสี)
    point(x, y, on) { if (calm.matches || ext < .5) return; if (!ptr) { if (!on) return; ptr = { x, y, a: 0 }; } ptr.x = x; ptr.y = y; ptr.on = on; wake(.3); } };
}

// ไฟรอบขอบช่องพิมพ์: ที่อยู่ของแสงหลังหรี่ลงจากทั้งจอ · จุดอยู่ใต้แผ่นแก้ว ยื่นพ้นขอบออกมาไม่กี่พิกเซล
//   ember = ถ่านนิ่ง ๆ ข้างปุ่มส่ง (วาดครั้งเดียว ไม่กินแรงเครื่อง) · run = AI กำลังทำงาน วิ่งรอบขอบ · flash = วินาทีที่แสงทั้งจอกลับเข้ามา
function rimLight(cv, host, o) { // o: look() · power() 0–1 · left() ลิมิตที่เหลือ 0–1 · on() แสดงหรือไม่
  const g = cv.getContext('2d'), M = 12, P = 6, Z = 4; let W = 0, H = 0, cells = [], per = 1, raf = 0, last = 0, run = 0, want = 0, fl = 0, t = 0;
  function size() {
    const w = host.offsetWidth, h = host.offsetHeight, d = Math.min(2, devicePixelRatio || 1), r = Math.min(29, h / 2), a = w - 2 * r, b = h - 2 * r, q = Math.PI * r / 2, B = { x: 0, y: 0, w, h, r }; if (!w || !h) return;
    W = w + 2 * M; H = h + 2 * M; cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; g.setTransform(d, 0, 0, d, 0, 0); per = 2 * (a + b) + 4 * q; cells = [];
    for (let j = 0; j < H / P - .5; j++) for (let i = 0; i < W / P - .5; i++) {
      const X = (i + .5) * P - M, Y = (j + .5) * P - M, sd = sdBox(X, Y, B); if (sd < -11 || sd > 9) continue;
      const dx = X - clamp(X, r, w - r), dy = Y - clamp(Y, r, h - r), th = Math.atan2(dy, dx); let s; // s = ระยะตามเส้นรอบ เริ่มมุมซ้ายบน ตามเข็ม
      if (X > r && X < w - r) s = Y < h / 2 ? X - r : a + 2 * q + b + (w - r - X); else if (X >= w - r) s = Y < r ? a + (th + Math.PI / 2) * r : Y > h - r ? a + q + b + th * r : a + q + Y - r; else s = Y > h - r ? 2 * a + 2 * q + b + (th - Math.PI / 2) * r : Y < r ? 2 * a + 3 * q + 2 * b + (th + Math.PI) * r : 2 * a + 3 * q + b + (h - r - Y);
      cells.push({ x: i * P + (P - Z) / 2, y: j * P + (P - Z) / 2, s: s / per, f: sd > 0 ? 1 - sd / 11 : 1 + sd / 16, e: Math.exp(-Math.hypot(X - (w - 29), Y - (h - 29)) / 62), A: (BLUE[(j & 31) << 5 | i & 31] + .5) / 256 });
    }
    draw();
  }
  function draw() {
    g.clearRect(0, 0, W, H); if (!o.on()) return; const L = o.look(), p = o.power(), left = o.left();
    for (const c of cells) {
      const u = (c.s * 2 - t * (.3 + .34 * p) + 4) % 1, comet = calm.matches ? .55 : (u < 0 ? u + 1 : u) ** (3.2 - 1.4 * p) * (.75 + .5 * p), v = Math.max(c.e * (.35 + .75 * left) * (1 - run * .6), run * comet, fl * (.45 + .75 * c.e + .3 * Math.sin(c.s * 40))) * c.f, k = soft((v - c.A * .92) / .2 + .5);
      if (k < .03) continue; const col = ramp(L.stops, L.t0 + (L.t1 - L.t0) * clamp(.35 + .6 * v)); g.fillStyle = rgba(col, k); g.fillRect(c.x, c.y, Z, Z);
    }
  }
  function tick(ms) { raf = 0; const s = ms / 1000; if (s - last < 1 / 31) { raf = requestAnimationFrame(tick); return; } const dt = Math.min(.08, s - last || .03); last = s; t += dt; run += (want - run) * Math.min(1, dt * 5); fl *= Math.exp(-dt * 3.4); if (calm.matches) { run = want; fl = 0; } if (fl < .02) fl = 0; if (want === 0 && run < .02) run = 0; draw(); if (!calm.matches && !document.hidden && (run || fl)) raf = requestAnimationFrame(tick); }
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  new ResizeObserver(size).observe(host); document.addEventListener('visibilitychange', wake);
  return { work(v) { want = v ? 1 : 0; wake(); }, flash() { fl = calm.matches ? 0 : 1.15; wake(); }, wake, size };
}
