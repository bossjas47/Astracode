// Kyber V1 · โครงหน้าของทั้งเว็บ: เกาะแก้วลอย (Liquid Glass) แสงช่องไฟ และโลโก้โฮโลแกรม
// ใช้เมื่อ <html> มีคลาส v1 (theme.js ใส่ให้) · กลับหน้าตาเดิมได้ด้วย ?ui=4 หรือค่าตั้ง ui_v1 = 0 ในหลังบ้าน
// กติกา: แก้วอยู่บนตัวควบคุมเท่านั้น · ห้ามแก้วซ้อนแก้ว · สีส้มเป็นของแสงเท่านั้น ปุ่มหลักจึงเป็นหมึก · CSS อยู่ท้าย style.css หัวข้อ "Kyber V1"
// ครึ่งแรกคือตัววาด (แสง แก้ว โฮโลแกรม) ไม่รู้จักหน้าเว็บ · ครึ่งหลังคือโครง (แผง แถบซ้าย แคปซูล) ใช้ของใน app.js ตอนถูกเรียกเท่านั้น
/* global DOTS, me, site, api, app, ic, esc, go, toast, sheet, baht, num, when, L4, VENDOR_SVG, VENDOR_ALIAS, vendorOf, vendorLogo, customIcons, modelEfforts, EFFORT_INFO, effName, isPricey, offerNow, offerTag, offerLine, mulOf, mulHTML, isUncen, noAgent, pickOrder, isPick, chat, curModel, curMode, laneOf, LANES, _mst:writable */
const V1 = (() => {
  'use strict';
  const root = document.documentElement; if (!root.classList.contains('v1')) return { on: false };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'), clearless = matchMedia('(prefers-reduced-transparency: reduce)'), finger = matchMedia('(pointer: coarse)');
  let low = false; // ผู้ใช้ปิดเอฟเฟกต์ หรือเครื่องหน่วยความจำน้อยมาก: พื้นทึบและภาพนิ่ง
  const calm = { get matches() { return reduce.matches || low; } };
  const RANK = { '': 0, minimal: .12, low: .24, medium: .46, on: .5, high: .68, xhigh: .86, max: 1 };
  const mark = k => typeof VENDOR_SVG === 'undefined' ? '' : VENDOR_SVG[k] || '';
  const hash = (c, r) => { const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453; return n - Math.floor(n); };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const ramp = (stops, t) => { const n = stops.length - 1, x = clamp(t) * n, i = Math.min(n - 1, x | 0); return stops[i].map((v, k) => Math.round(lerp(v, stops[i + 1][k], x - i))); };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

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
      if (!N) return false; // หน้ายังซ่อนอยู่จึงไม่มีขนาด: ResizeObserver เรียก lay ให้เองเมื่อแสดง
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
      const w0 = performance.now(); draw(dt); cost += (performance.now() - w0 - cost) * .25; if (ptr) { ptr.a += ((ptr.on ? 1 : 0) - ptr.a) * Math.min(1, dt * 5); if (!ptr.on && ptr.a < .02) ptr = null; }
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

  const Glass = (() => {
    const NS = 'http://www.w3.org/2000/svg', root = document.documentElement, svg = document.createElementNS(NS, 'svg'), made = new Map(), N = 1.5, blurOf = { clear: [2.6, .55], calm: [13, 6] }, // [กลางแผ่น, ขอบที่หักแสง] · ตอนอ่านมีตัวหนังสืออยู่ข้างหลัง จึงเบลอทั้งคู่จนอ่านไม่ออก
      soft1 = (x, p) => { const [a, b] = p.hasAttribute('data-tall') ? blurOf.calm : mood === 'clear' && p.parentNode.classList.contains('v-big') ? [3.6, .55] : blurOf[mood]; x.bl.setAttribute('stdDeviation', a); x.b1.setAttribute('stdDeviation', b); };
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
    el('feColorMatrix', { values: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1' }, el('filter', { id: 'v-full', x: 0, y: 0, width: 1, height: 1, 'color-interpolation-filters': 'sRGB' }, svg));
    const can = () => /Chrome\/\d/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#a)');
    function fit(p) { // ขนาดแผ่นเปลี่ยน: ทำแผนที่ใหม่ครั้งเดียว (ระหว่างแผ่นกำลังพอง ใช้แก้วฝ้าไปก่อน)
      const w = p.offsetWidth, h = p.offsetHeight; if (tier !== 'lens' || w < 20 || h < 20 || p.getRootNode() !== document || p.parentNode.classList.contains('v-open')) { p.style.removeProperty('backdrop-filter'); return; } // แผงที่กางแล้วใช้แก้วฝ้า: มีไว้อ่าน และเป็นชิ้นที่ใหญ่สุด
      let m = made.get(p); if (!m) { const id = 'v-lens' + ++n, f = el('filter', { id, x: 0, y: 0, width: 1, height: 1, filterUnits: 'objectBoundingBox', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, svg); m = { id, f, im: el('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'm' }, f), bl: el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 2, result: 's' }, f), b1: el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: .55, result: 'q' }, f), dp: el('feDisplacementMap', { in: 'q', in2: 'm', xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' }, f), km: el('feColorMatrix', { in: 'm', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', result: 'k' }, f), co: el('feComposite', { in: 'd', in2: 'k', operator: 'in', result: 'e' }, f), key: '' }; const mg = el('feMerge', {}, f); el('feMergeNode', { in: 's' }, mg); el('feMergeNode', { in: 'e' }, mg); made.set(p, m); }
      const r = Math.min(parseFloat(getComputedStyle(p).borderTopLeftRadius) || 0, w / 2, h / 2), b = Math.min(+p.dataset.bezel || 26, h / 2 - 1), key = [w, h, r, b].join();
      if (m.key !== key) { m.key = key; m.im.setAttribute('width', w); m.im.setAttribute('height', h); m.im.setAttribute('href', map(w, h, r, b)); m.dp.setAttribute('scale', (2 * TOP * b * 1.45).toFixed(1)); }
      soft1(m, p); p.style.backdropFilter = `url(#${m.id}) var(--v-tune)`;
    }
    const all = f => { for (const r of [document, document.getElementById('dx')?.shadowRoot]) r?.querySelectorAll('.v-plate').forEach(f); }; // หน้า Dex อยู่ใน Shadow DOM
    const ro = new ResizeObserver(es => es.forEach(({ target: p }) => { tall(p); if (p.dataset.busy == null) fit(p); })), tall = p => p.toggleAttribute('data-tall', !!p.over || (p.offsetHeight > 130 && p.parentNode?.tagName === 'FORM')); // ช่องพิมพ์ที่มีข้อความยาว = แผ่นที่มีไว้อ่าน จึงขุ่นขึ้น
    return {
      start() { if (!svg.isConnected) { document.body.append(svg); if (can()) root.style.setProperty('--v-full', 'url(#v-full)'); } this.scan(); }, fit, can, over(p, on) { p.over = on; tall(p); fit(p); }, // แถบที่ลอยทับเนื้อหาตอนเลื่อนลงไปอ่าน: ขุ่นขึ้นเหมือนกัน
      scan() { made.forEach((m, p) => { if (!p.isConnected) { m.f.remove(); made.delete(p); ro.unobserve(p); } }); all(p => { if (!p.v1) { p.v1 = 1; ro.observe(p); } }); }, // หน้าใหม่วาดทับ: ทิ้งแผนที่ของแผ่นที่หายไป แล้วเริ่มดูแผ่นใหม่
      get tier() { return tier; },
      set(t) { tier = t === 'lens' && !can() ? 'frost' : t; root.dataset.vglass = tier; all(fit); },
      mood(m) { mood = m; root.dataset.vmood = m; if (tier === 'lens') made.forEach(soft1); }, // clear = มีไฟอยู่ข้างหลัง เห็นการหักแสงชัด · calm = ตอนอ่าน ฝ้ากว่า
    };
  })();

  // ใบหน้า Dex เป็นโฮโลแกรม 32×32: หนึ่งช่องของหน้า = จุด 2×2 · b = โทน · c = ขนาดจุด · e = ขอบหันไปทางไหน
  const face32 = {}, FACE32 = g => face32[g] ||= (() => {
    const [id, rows] = DOTS.rows(g), n = 32, on = (i, j) => { const c = rows[j >> 1]?.[i >> 1]; return c && c !== '.' ? 1 : 0; }, cells = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const ch = rows[j >> 1]?.[i >> 1]; if (!ch || ch === '.') continue; cells.push({ u: (i + .5) / n, v: (j + .5) / n, c: { o: .7, '+': .96, '#': 1 }[ch], b: { o: -.27, '+': .05, '#': .3 }[ch], e: clamp((on(i + 1, j) - on(i - 1, j) + on(i, j + 1) - on(i, j - 1)) * .7, -1, 1), h: hash(i, j) }); }
    return { n, id, cells };
  })();
  const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), TINTS = {}; // ไล่สีจุดไฟจากสีของ Dex · ธีมสว่างใช้คู่สีเข้ม จึงอ่านออกบนพื้นสว่าง
  const tint = (c, m) => TINTS[c + m] ||= (([a, b]) => ({ stops: m === 'light' ? [mixc(a, [255, 255, 255], .58), a, mixc(b, a, .12), mixc(b, [12, 8, 8], .52)] : [mixc(b, [0, 0, 0], .56), b, a, mixc(a, [255, 255, 255], .72)] }))([hex(c), hex(DOTS.inkOf(c))]);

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
      cloud: [[13, 5, 6, 1], [11, 6, 10, 1], [10, 7, 12, 1], [9, 8, 14, 1], [9, 9, 15, 1], [8, 10, 16, 2], [8, 12, 3, 1], [13, 12, 14, 1], [6, 13, 6, 1], [14, 13, 15, 1], [4, 14, 9, 1], [15, 14, 14, 1], [4, 15, 8, 1], [14, 15, 16, 1], [3, 16, 8, 1], [13, 16, 3, 1], [21, 16, 9, 2], [3, 17, 13, 1], [3, 18, 27, 2], [3, 20, 26, 1], [4, 21, 24, 1], [5, 22, 22, 1], [6, 23, 20, 1]],
      key: [[5, 9, 9, 3], [5, 20, 9, 3], [3, 11, 3, 10], [13, 11, 3, 10], [16, 14, 13, 4], [22, 18, 3, 4], [26, 18, 3, 5]],
      note: [[6, 2, 14, 2], [6, 4, 2, 24], [6, 28, 20, 2], [24, 9, 2, 19], [18, 4, 2, 6], [20, 8, 6, 2], [20, 4, 2, 2], [22, 6, 2, 2], [10, 9, 5, 2], [10, 14, 12, 2], [10, 18, 12, 2], [10, 22, 8, 2]],
      book: [[8, 2, 2, 4], [22, 2, 2, 4], [3, 5, 26, 5], [2, 6, 1, 22], [29, 6, 1, 22], [3, 28, 26, 1], [5, 13, 4, 3], [11, 13, 4, 3], [17, 13, 4, 3], [23, 13, 4, 3], [5, 18, 4, 3], [16, 17, 6, 5], [23, 18, 4, 3], [5, 23, 4, 3], [11, 23, 4, 3], [17, 23, 4, 3], [11, 18, 4, 3]],
    };
  })();
  function hologram(cv, o) { // o: look() · mode() · power() · y = กลางโลโก้จากขอบบน · size = ความกว้างโลโก้ · eyes() = ท่าตา เมื่อเป็นใบหน้า Dex
    const g = cv.getContext('2d'), made = {}, sp = [], TINT = [[20, 184, 217], [217, 64, 154]].map(c => rgba(c, 1));
    let W = 0, H = 0, d = 1, fig = null, old = null, wave = 1, dir = 1, rise = 1, from = null, pow = o.power(), raf = 0, last = 0, was = 0, seen = true, lut = [], key = '', hue = null, off = '', t = 0, px = 0, py = 0, touch = 0, tug = 0, tugTo = 0, oy = 0, os = 0;
    // อ่านว่าโลโก้โดนแต่ละช่องไฟกี่ส่วน: c = ขนาดจุด · e = ขอบหันไปทางไหน (บวก = ซ้ายบน)
    const trace = (n, paint) => {
      const S = 6, c = document.createElement('canvas'); c.width = c.height = n * S; const x = c.getContext('2d', { willReadFrequently: true }), k = n * S; x.scale(k / 24, k / 24); paint(x);
      const a = x.getImageData(0, 0, k, k).data, sum = new Float32Array(n * n), cells = []; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) sum[(j / S | 0) * n + (i / S | 0)] += a[(j * k + i) * 4 + 3];
      const at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : Math.min(1, sum[j * n + i] / (255 * S * S));
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = at(i, j); if (v > .13) cells.push({ u: (i + .5) / n, v: (j + .5) / n, c: Math.sqrt(Math.min(1, v * 1.12)), e: clamp((at(i + 1, j) - at(i - 1, j) + at(i, j + 1) - at(i, j - 1)) * .7, -1, 1), h: hash(i, j) }); }
      return { n, cells };
    };
    const LUT = new Map(), lutOf = l => { let v = LUT.get(l); if (!v) LUT.set(l, v = Array.from({ length: 64 }, (_, i) => rgba(ramp(l.stops, i / 63), 1))); return v; };
    const figure = k => k.startsWith('face:') ? made[k] ||= { ...FACE32(k.split(':')[1]), tint: DOTS.toneOf(k.split(':')[2]) } : made[k] ||= k === 'auto' ? { n: 25, pet: true, cells: [] } : k === 'kyber' ? { n: 16, pet: true, logo: true, cells: [] } : trace(32, x => {
      if (FIG[k]) { x.scale(.75, .75); for (const r of FIG[k]) x.fillRect(...r); return; } const s = mark(k); if (!s) { x.font = '700 24px Inter, sans-serif'; x.textAlign = 'center'; x.fillText((k[0] || 'K').toUpperCase(), 12, 20.6); return; }
      for (const m of s.matchAll(/ d="([^"]+)"/g)) x.fill(new Path2D(m[1]), /evenodd/.test(s) ? 'evenodd' : 'nonzero');
    });
    const pet = f => { f.cells.length = 0; if (f.logo) { DOTS.logoDots((x, y, col) => f.cells.push({ u: (x + .5) / 16, v: (y + .5) / 16, col, a: 1 }), calm.matches ? 1 : t, key !== 'light'); return f; } DOTS.crystal((x, y, col, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x > 24 || y > 24) return; f.cells[y * 25 + x] = { u: (x + 1) / 25, v: (y + .5) / 25, col, a }; }, 'idle', calm.matches ? 1 : t, pow, () => {}); return f; };
    const size = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; d = Math.min(3, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; oy = o.y; os = o.size; cv.width = Math.round(W * d); cv.height = Math.round(H * d); wake(); };
    const paint = (f, side) => { // side 1 = ตัวใหม่ (หลังคลื่น) · -1 = ตัวเก่า (หน้าคลื่น)
      const k = HOLO[key], lt = f.tint ? lutOf(tint(f.tint, key)) : lut, S = os * (f.pet ? 1.06 : 1) * rise, p = S / f.n, cx = W / 2 + tug * 16, cy = (from != null && rise < 1 ? lerp(from, oy, clamp((rise - .16) / .84)) : oy) + (calm.matches ? 0 : Math.sin(t * 1.15) * 1.8), front = wave * 1.6 - .3, spin = t * 1.7, sweep = (t * .34) % 2.6 - .3, full = wave >= 1;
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
      if (f.id) for (const [x, y] of DOTS.eyeCells(f.id, o.eyes?.() || 'open', /^[LRUD]$/.test(o.eyes?.() || '') && f.id !== 'cyclops')) for (let a = 0; a < 4; a++) { /* ตา: จุดเต็มช่อง โทนจัดสุดของสีตัวเอง */
        const u = (x * 2 + (a & 1) + .5) / 32, v = (y * 2 + (a >> 1) + .5) / 32; let see = 1; if (!full) { const z = clamp((front - (dir > 0 ? u : 1 - u)) / .24); see = side > 0 ? z : 1 - z; } if (see < .03) continue; const s = p * 1.02; g.globalAlpha = see; g.fillStyle = key === 'light' ? lt[63] : '#fff'; g.fillRect(cx + (u - .5) * S - s / 2, cy + (v - .5) * S - s / 2, s, s);
      }
    };
    function draw(dt) {
      const L = o.look(), m = o.mode(), k = HOLO[m]; if (key !== m || hue !== L) { key = m; hue = L; lut = Array.from({ length: 64 }, (_, i) => rgba(ramp(L.stops, i / 63), 1)); off = rgba(k.cold, 1); }
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); const cx = W / 2 + tug * 16, cy = oy, R = os * .78 * rise;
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
        if (sp.length < 40 && pow > .3 && rise === 1 && Math.random() < dt * 26 * pow * pow) { const a = Math.random() * 6.3, r = os * (.3 + Math.random() * .22); sp.push({ x: W / 2 + Math.cos(a) * r, y: oy - Math.abs(Math.sin(a)) * r * .8, vx: (Math.random() - .5) * 12, vy: 12 + Math.random() * 34, t: 0, life: .7 + Math.random() }); }
      }
      if (W && os > 0) draw(dt); raf = seen && !still && cv.isConnected ? requestAnimationFrame(tick) : 0; if (!raf) last = 0;
    }
    const wake = () => { if (!raf && cv.isConnected) raf = requestAnimationFrame(tick); };
    const host = cv.parentElement; host.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = cv.getBoundingClientRect(); px = e.clientX - r.x; py = e.clientY - r.y; }, { passive: true }); host.addEventListener('pointerleave', () => { px = 0; });
    new ResizeObserver(size).observe(cv); new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); }).observe(cv);
    return {
      show(k, way = 1) { const f = figure(k); if (f === fig) { wave = calm.matches ? 1 : 0; old = f; dir = way; } else { old = fig; fig = f; dir = way; wave = old && !calm.matches ? 0 : 1; } wake(); },
      open(y) { if (!calm.matches) { rise = .16; from = y; } wake(); }, pull(v) { tugTo = clamp(v, -1, 1); wake(); }, wake,
    };
  }

  // ── ตัวช่วย ──
  const q = (s, r = document) => r.querySelector(s), qa = (s, r = document) => [...r.querySelectorAll(s)], th = () => window.LANG !== 'en', T = (a, b) => th() ? a : b;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* ไม่มีที่เก็บ */ } };
  const mode = () => root.dataset.theme === 'dark' ? 'dark' : 'light', wide = () => innerWidth >= 900;
  const LOOK = () => { const l = DOTS.look(root); return l.edge ? l : Object.assign(l, { edge: { track: l.track, line: l.line, shade: l.shade } }); };
  const FIELDS = { light: { off: [200, 197, 187], offA: .34, t0: .02, t1: 1, hazeA: .2, glow: .62 }, dark: { off: [66, 68, 63], offA: .5, t0: .06, t1: .98, hazeA: .2, glow: .5 } }, fields = new WeakMap();
  const FIELD = () => { const l = DOTS.look(root); let f = fields.get(l); if (!f) { const d = mode() === 'dark'; fields.set(l, f = { ...FIELDS[mode()], stops: l.stops, haze: root.dataset.accent ? l.stops[2] : hex(d ? '#ff6a35' : '#d95f2e') }); } return f; }; // สีแสงตามสีหลักที่ผู้ใช้เลือก
  const SPRING = 'linear(0, .078, .247, .439, .615, .759, .867, .94, .986, 1.011, 1.023, 1.025, 1.023, 1.019, 1.014, 1.009, 1.006, 1.003, 1.001, 1)', EASE = (() => { try { new Animation(new KeyframeEffect(null, null, { easing: SPRING })); return SPRING; } catch { return 'cubic-bezier(.22, .8, .3, 1)'; } })(); // เบราว์เซอร์เก่าไม่รู้จัก linear(): ใช้โค้งธรรมดา

  // ── ความแรงของแก้ว: lens (คอมที่ใช้ Chrome) → frost → solid ──
  let pinned = '';
  function tier() {
    const fx = get('fx') || 'auto'; low = fx === 'off' || (fx === 'auto' && navigator.deviceMemory <= 2);
    const solid = low || clearless.matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    Glass.set(solid ? 'solid' : pinned || (fine && Glass.can() && !calm.matches ? 'lens' : 'frost')); root.toggleAttribute('data-vstill', calm.matches);
  }
  // วัดความลื่นจริงตอนแสงแผ่เต็มจอและตอนเปิดแผงครั้งแรก: ช้ากว่า 38 ภาพต่อวินาที = ลดเลนส์เป็นแก้วฝ้า (จำไว้ในแท็บนี้)
  const asked = new Set(); try { pinned = sessionStorage.getItem('vglass') || ''; } catch { /* ไม่มีที่เก็บ */ }
  function probe(when) {
    if (asked.has(when) || pinned || Glass.tier !== 'lens' || calm.matches || document.hidden) return; asked.add(when);
    const d = []; let a = 0; const f = ms => { if (a) d.push(ms - a); a = ms; if (d.length < 26) return requestAnimationFrame(f); d.sort((x, y) => x - y); if (d[13] > 26 && !pinned) { pinned = 'frost'; try { sessionStorage.setItem('vglass', 'frost'); } catch { /* ไม่มีที่เก็บ */ } tier(); } }; requestAnimationFrame(f);
  }

  // ── ชิ้นเล็กที่ใช้ซ้ำ ──
  const XI = { // ไอคอนที่ชุดหลักของเว็บไม่มี
    side: '<rect x="3.5" y="4.5" width="17" height="15" rx="4"/><path d="M9.5 4.5v15"/>', dots: '<circle cx="5.6" cy="12" r="1.55" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.55" fill="currentColor" stroke="none"/><circle cx="18.4" cy="12" r="1.55" fill="currentColor" stroke="none"/>',
    minus: '<path d="M5.5 12h13"/>', left: '<path d="m14.5 6.5-5.5 5.5 5.5 5.5"/>', bolt: '<path d="M13 3 5 13.5h6L10 21l8.5-11H12z"/>', open: '<rect x="4.5" y="10.5" width="15" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 7.6-1.7"/>', plug: '<path d="M9 3.5V8M15 3.5V8M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v3.5"/>',
    brush: '<path d="M19.6 4.4c-3.6 1.2-7.6 4.8-9.6 8.1l1.9 1.9c3.3-2 6.6-6.3 7.700-10z"/><path d="M8.400 14.200c-2 0-3.100 1.300-3.300 3-.1 1.100-.600 1.900-1.600 2.400 2.600.8 6.900.4 6.900-3.300"/>', deep: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.300 15.300 5 5M7.800 10.500h5.400M10.500 7.800v5.400"/>',
    tray: '<rect x="3.500" y="4" width="17" height="5" rx="2"/><path d="M5 9v8.500a2.500 2.500 0 0 0 2.500 2.500h9a2.500 2.500 0 0 0 2.500-2.500V9M10 13h4"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>', moon: '<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>', mark: '<path d="M6 4h12v17l-6-4-6 4z"/>', grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
  };
  const vi = (n, s = 20) => XI[n] ? `<svg class="ic v-ic" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${XI[n]}</svg>` : ic(n, 'v-ic').replace('<svg ', `<svg width="${s}" height="${s}" `);
  const logo = h => DOTS.logo(h, 'v-logo');
  const chip9 = (p, s = 15) => { const n = Math.round(p * 9), o = [6, 7, 3, 8, 4, 0, 5, 1, 2].slice(0, n); return `<svg class="v-chip9" width="${s}" height="${s}" viewBox="0 0 15 15" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<rect x="${i % 3 * 5 + .75}" y="${(i / 3 | 0) * 5 + .75}" width="3.5" height="3.5"${o.includes(i) ? ' class="on"' : ''}/>`).join('')}</svg>`; };
  const pips = (n, of = 5) => `<span class="v-pips" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`;
  const gauge = p => { const n = Math.max(1, Math.round(clamp(p) * 24)); return `<svg class="v-gauge${p <= .2 ? ' low' : ''}" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<rect x="20.6" y="3.6" width="2.8" height="2.8" transform="rotate(${i * 15 + 7.5} 22 22)"${i < n ? ' class="on"' : ''}/>`).join('')}</svg>`; };
  const bar = (p, of = 40) => { const n = Math.round(clamp(p) * of); return `<div class="v-dots" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</div>`; };
  const it = (v, icon, label, sub = '', end = '', cls = '') => `<button type="button" class="v-it ${cls}" data-v="${v}">${icon ? vi(icon) : ''}<span class="tx">${label}${sub ? `<span class="sub">${sub}</span>` : ''}</span>${end ? `<span class="end">${end}</span>` : ''}</button>`;
  const lk = (href, icon, label, cur, sub = '', end = '') => `<a class="v-it" href="${href}"${cur ? ' aria-current="page"' : ''}>${icon ? vi(icon) : ''}<span class="tx">${label}${sub ? `<span class="sub">${sub}</span>` : ''}</span>${end ? `<span class="end">${end}</span>` : ''}</a>`;
  const PLATE = z => `<i class="v-plate" aria-hidden="true"${z ? ` data-bezel="${z}"` : ''}></i>`;
  const plate = (e, z) => { if (e && !q(':scope > .v-plate', e)) e.insertAdjacentHTML('afterbegin', PLATE(z)); };
  const vendorKey = name => { const raw = vendorOf(name).toLowerCase(); return raw === 'auto' || raw === 'อัตโนมัติ' ? 'auto' : VENDOR_ALIAS[raw] || raw; };
  const maker = name => { const k = vendorKey(name); return { auto: 'Auto', openai: 'OpenAI', claude: 'Claude', gemini: 'Gemini', deepseek: 'DeepSeek', x: 'xAI', meta: 'Meta', kimi: 'Kimi', zhipu: 'GLM' }[k] || vendorOf(name) || 'Kyber'; };
  const groupKey = m => { const v = vendorKey(m?.name); return m?.id !== 'auto' && v !== 'deepseek' && isUncen(m) ? 'uncen' : v; }; // กลุ่มในหน้าเลือกโมเดล: DeepSeek Uncen อยู่กับ DeepSeek (เจ้าของสั่ง) · Uncen ของค่ายอื่นอยู่ด้วยกันในช่อง Uncen
  const short = name => { const s = String(name || ''), w = s.trim().split(/\s+/); return w.length > 1 && !/^(auto|อัตโนมัติ)$/i.test(w[0]) && w.slice(1).join(' ').length > 1 && /\p{L}/u.test(w.slice(1).join(' ')) ? w.slice(1).join(' ') : s; }; // เหลือแต่ตัวเลข ("Orbit 4.7") = ใช้ชื่อเต็ม
  const vlogo = (name, cls = '') => vendorKey(name) === 'auto' ? `<span class="vlogo ${cls}">${vi('sparkles', 18)}</span>` : vendorLogo(name, cls);
  const left = () => { const u = (typeof curSub === 'function' && curSub()) || me?.usage || {}, p = limMost(u).pct; return clamp(1 - (+p || 0) / 100); }; // ส่วนของลิมิตที่เหลือ 0–1 (ลูกค้าเห็นเฉพาะรอบที่แพลนใช้จริง)
  const pct = p => { const v = clamp(p) * 100; return (v > 0 && v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)) + '%'; };

  // ── แผงที่งอกจากปุ่ม: แก้วพองจากกรอบของปุ่มไปเป็นแผง เนื้อหาไม่ถูกยืด · เปิดได้ทีละหนึ่ง ──
  let P = null;
  const R44 = e => getComputedStyle(e).borderTopLeftRadius || '22px';
  function seat(a, o) { // ตำแหน่งแผงจากกรอบของปุ่ม
    const vw = root.clientWidth, vh = innerHeight, w = Math.min(o.w || 344, vw - 16), up = o.place === 'up' || (o.place !== 'down' && a.y + a.height / 2 > vh * .55), al = o.align || (a.x + a.width / 2 > vw * .66 ? 'right' : a.x + a.width / 2 < vw * .34 ? 'left' : 'center');
    const x = clamp(al === 'center' ? a.x + a.width / 2 - w / 2 : al === 'right' ? a.right - w : a.x, 8, Math.max(8, vw - w - 8)), gap = o.cover ? 0 : 8;
    return up ? { left: x, width: w, bottom: Math.max(8, vh - (o.cover ? a.bottom : a.y) + gap) } : { left: x, width: w, top: Math.max(8, (o.cover ? a.y : a.bottom) + gap) };
  }
  function open(btn, o) { // o = { html, bind(panel, api), w, place, align, cover, cls, label, role, from, done }
    if (P) { const same = P.btn === btn; shut(!same); if (same) return null; }
    const src = o.from || btn, a = src.getBoundingClientRect(), s = seat(a, o), e = document.createElement('div'), veil = document.createElement('div');
    veil.className = 'v-catch'; e.className = 'v-isle v-open ' + (o.cls || ''); e.innerHTML = `${PLATE()}<div class="v-panel" tabindex="-1" role="${o.role || 'dialog'}" aria-label="${esc(o.label || '')}">${o.html}</div>`;
    e.style.cssText = `left:${s.left}px;width:${s.width}px;${s.top != null ? `top:${s.top}px;--room:${s.top + 8}px` : `bottom:${s.bottom}px;--room:${s.bottom + 8}px`}`;
    document.body.append(veil, e); const panel = q('.v-panel', e), p = q('.v-plate', e); P = { btn, src, e, veil, o, panel, cover: !!o.cover, back: document.activeElement };
    btn.setAttribute('aria-expanded', 'true'); if (o.cover) src.classList.add('v-away');
    const api1 = { el: e, panel, close: () => shut(), redo };
    o.bind?.(panel, api1); grow(p, e, a, R44(src), panel); Glass.fit(p); setTimeout(probe, 80, 'panel');
    veil.onclick = ev => { ev.stopPropagation(); shut(); }; e.onkeydown = keys; const f = q('[data-first]', panel); (o.byKey && (f || q('button,a,input,[tabindex="0"]', panel)) || panel).focus({ preventScroll: true });
    return api1;
  }
  function grow(p, e, a, ra, panel) { // แผ่นแก้วจากกรอบ a → กรอบปัจจุบันของแผง
    if (calm.matches || !p.animate) return; const b = e.getBoundingClientRect(), rb = R44(e); if (!a.width || !b.width) return; p.dataset.busy = '';
    p.animate([{ top: a.y - b.y + 'px', height: a.height + 'px' }, { top: '0px', height: b.height + 'px' }], { duration: 420, easing: EASE });
    p.animate([{ left: a.x - b.x + 'px', width: a.width + 'px', borderRadius: ra }, { left: '0px', width: b.width + 'px', borderRadius: rb }], { duration: 480, easing: EASE }).onfinish = () => { delete p.dataset.busy; if (p.isConnected) Glass.fit(p); };
    const cut = `${Math.max(0, a.y - b.y)}px ${Math.max(0, b.right - a.right)}px ${Math.max(0, b.bottom - a.bottom)}px ${Math.max(0, a.x - b.x)}px`;
    panel.animate([{ clipPath: `inset(${cut} round 24px)`, opacity: 0 }, { opacity: 1, offset: .3 }, { clipPath: `inset(0px round ${rb})`, opacity: 1 }], { duration: 440, easing: EASE });
  }
  function redo(html, way = 1, bind) { // เปลี่ยนเนื้อในแผงเดิม (เช่น หน้าแรก → ทุกรุ่น): ชุดเก่าจางออกข้าง ชุดใหม่เลื่อนเข้า
    if (!P) return; const { e, panel } = P, p = q('.v-plate', e), a = e.getBoundingClientRect(), ghost = calm.matches ? null : panel.cloneNode(true);
    if (ghost) { const from = qa('canvas', panel); qa('canvas', ghost).forEach((c, i) => { c.width = from[i].width; c.height = from[i].height; if (from[i].width) c.getContext('2d').drawImage(from[i], 0, 0); }); qa('[id]', ghost).forEach(x => x.removeAttribute('id')); ghost.className = 'v-panel v-ghost'; ghost.inert = true; ghost.setAttribute('aria-hidden', 'true'); ghost.style.height = a.height + 'px'; }
    panel.innerHTML = html; (bind || P.o.bind)?.(panel, { el: e, panel, close: () => shut(), redo }); if (!ghost) return Glass.fit(p); e.append(ghost);
    const b = e.getBoundingClientRect(); p.dataset.busy = ''; p.animate([{ top: a.y - b.y + 'px', height: a.height + 'px' }, { top: '0px', height: b.height + 'px' }], { duration: 420, easing: EASE }).onfinish = () => { delete p.dataset.busy; if (p.isConnected) Glass.fit(p); };
    ghost.animate([{ opacity: 1 }, { opacity: 0, transform: `translateX(${way * -26}px)` }], { duration: 170, easing: 'ease-out', fill: 'forwards' }).onfinish = () => ghost.remove();
    panel.animate([{ opacity: 0, transform: `translateX(${way * 28}px)` }, { opacity: 1, transform: 'none' }], { duration: 360, easing: EASE });
  }
  function shut(back = true) {
    const w = P; if (!w) return; P = null; const { btn, src, e, veil, o, panel } = w, p = q('.v-plate', e); veil.remove(); btn.setAttribute('aria-expanded', 'false'); o.done?.();
    if (back && btn.isConnected && (e.contains(document.activeElement) || document.activeElement === document.body)) btn.focus({ preventScroll: true });
    const show = () => { src.classList.remove('v-away'); if (o.cover && src.isConnected && !calm.matches) src.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' }); };
    if (calm.matches || !p.animate || !src.isConnected) { e.remove(); return show(); }
    const a = src.getBoundingClientRect(), b = e.getBoundingClientRect(); if (!a.width) { e.remove(); return show(); } e.inert = true; p.dataset.busy = ''; p.style.removeProperty('backdrop-filter'); p.getAnimations().forEach(x => x.cancel());
    panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease-out', fill: 'forwards' });
    p.animate([{ top: '0px', left: '0px', width: b.width + 'px', height: b.height + 'px', borderRadius: R44(e), opacity: 1 }, { opacity: o.cover ? 1 : .9, offset: .7 }, { top: a.y - b.y + 'px', left: a.x - b.x + 'px', width: a.width + 'px', height: a.height + 'px', borderRadius: R44(src), opacity: o.cover ? 1 : 0 }], { duration: 250, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }).onfinish = () => { e.remove(); show(); };
  }
  function keys(ev) { // Escape = ปิด · Tab วนในแผง · ลูกศรขึ้นลงไล่รายการ
    if (ev.key === 'Escape') { ev.stopPropagation(); return shut(); } if (!P || ev.defaultPrevented) return; const l = qa('button:not([disabled]),a[href],input,select,textarea,[tabindex="0"]', P.panel).filter(x => x.offsetParent && x.tabIndex >= 0), i = l.indexOf(document.activeElement); if (!l.length) return;
    if (ev.key === 'Tab') { if (ev.shiftKey ? i <= 0 : i === l.length - 1) { ev.preventDefault(); l[ev.shiftKey ? l.length - 1 : 0].focus(); } }
    else if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && !/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) && !ev.target.closest('[role=slider],[role=radiogroup]')) { ev.preventDefault(); l[(i + (ev.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); }
  }
  addEventListener('resize', () => { if (P && Math.abs(innerWidth - (P.vw ||= innerWidth)) > 4) shut(false); });
  addEventListener('popstate', () => shut(false));

  // ── เลือกโมเดลและระดับความคิด: หน้าแรกโลโก้โฮโลแกรม ปัดเลือกรุ่น แถบความคิด แถวค่าย · หน้าสองทุกรุ่นพร้อมค้นหา ──
  const EFF = { '#model': '#effort', '#nmodel': '#neffort', '#cmodel': '#ceffort' };
  let grab = null, coast = 0; // grab = {h, id, x, at, moved}: แถวที่นิ้วหรือเมาส์จับอยู่
  const LANE_AT = ['#model', '#cmodel', '#nmodel']; // หน้าที่ส่งช่องไปกับคำขอได้
  function picker(which, btn, o = {}) {
    const sel = q(which); if (!sel || !me) return; const eff = q(o.effort || EFF[which] || '#none'), auto = !!q('option[value="auto"]', sel), laneRow = m => LANE_AT.includes(which) && String(m.id) !== sel.value && me.models.some(x => x.id !== m.id && (x.fast_id === m.id || x.lax_id === m.id)), /* รุ่นที่เปิดได้จากสวิตช์: ไม่ขึ้นซ้ำเป็นอีกรุ่น */ ms = () => pickOrder(me.models, sel.value).filter(m => !laneRow(m) && !(which === '#model' && typeof agentOn === 'function' && agentOn() && noAgent(m)));
    const AUTO = { id: 'auto', name: T('อัตโนมัติ', 'Auto'), note: T('เลือกโมเดลให้ตามความยากของคำถาม', 'Picks a model to match each question'), effort: 'auto', multiplier: 0 }, all = () => [...(auto ? [AUTO] : []), ...ms()], cur = () => all().find(m => String(m.id) === sel.value) || ms()[0] || AUTO;
    const levels = () => { const m = cur(); return eff && m.id !== 'auto' ? modelEfforts(m) : eff && m.id === 'auto' && typeof curModel === 'function' && which === '#model' ? modelEfforts(curModel()) : []; }, lv = () => eff?.value || '', kin = k => all().filter(m => groupKey(m) === k && (!m.locked || String(m.id) === sel.value));
    // แถบกลุ่ม: แสดงเท่าที่กว้างพอ (ช่องละ 44px) · Uncen มีที่เสมอ · กลุ่มที่เกินมา ถ้าผู้ใช้เลือกล่าสุดจะได้ช่องสุดท้ายที่ไม่ใช่ Uncen จะได้กลับไปหาได้ทันทีหลังสลับไปค่ายอื่น
    let seen; const slots = () => {
      seen ||= [...new Set(all().filter(m => !m.locked).map(groupKey))]; const n = clamp(Math.floor((q('.v-makers', A?.panel)?.clientWidth || 328) / 44), 5, 8), a = seen.slice(0, n), k = groupKey(cur()), end = () => a.findLastIndex(x => x !== 'uncen'); if (seen.includes('uncen') && !a.includes('uncen')) a[n - 1] = 'uncen';
      const x = a.includes(k) ? get('pickG') : k; if (x && !a.includes(x) && (x === k || seen.includes(x))) { if (a.length < n) a.push(x); else if (a[end()] !== k) a[end()] = x; } return a;
    };
    const cost = m => { const x = mulOf(m); return x <= .15 ? 1 : x <= .6 ? 2 : x <= 1.6 ? 3 : x <= 4 ? 4 : 5; };
    const about = (m = cur()) => _mst?.[m.id]?.ok != null && _mst[m.id].ok < 90 ? T(`ไม่เสถียรชั่วคราว: 7 วันล่าสุดตอบสำเร็จ ${_mst[m.id].ok}%`, `Unstable right now: ${_mst[m.id].ok}% success over 7 days`) : isUncen(m) && site?.uncen_notice === '1' ? T('กำลังปรับคุณภาพ อาจตอบช้าหรือสะดุดบ้าง', 'Being tuned: may be slow or pause at times') : m.note || [m.wallet && T('จ่ายจากเครดิต', 'Paid from credit'), m.vision && T('อ่านรูปได้', 'Reads images'), m.provider === 'image' && T('สร้างรูป', 'Makes images')].filter(Boolean).join(' · ') || maker(m.name);
    const free = m => m.mcredit > 0 ? (m.mtokens ? T('แพ็ก ', 'Pack ') + '~' + (m.mtokens >= 1e6 ? Math.round(m.mtokens / 1e5) / 10 + 'M' : Math.round(m.mtokens / 1e3) + 'K') + ' token' : T(`เหลือ ฿${m.mcredit}`, `฿${m.mcredit} left`)) : me.plan?.free_models?.includes(m.id) ? T('ฟรีไม่จำกัด', 'Free') : me.claude_credit && /^claude\b.*\beco$/i.test(m.name.trim()) ? `${T('แถม', 'Bonus')} ≈$${me.claude_credit.usd}` : '';
    let D = null, HG = null, A = null, noteT = 0, last = {}, sort = get('pickSort') === 'price' ? 'price' : 'maker';
    const power = () => levels().length ? RANK[lv()] ?? .3 : .62, E = s => q(s, A.panel);
    const home = () => `<div class="v-ptop"><button type="button" class="v-rb" data-all aria-label="${T('ทุกโมเดล', 'All models')}">${vi('search', 21)}</button><span class="v-use"></span><span class="end"><button type="button" class="v-rb" data-x aria-label="${T('ปิด', 'Close')}">${vi('x')}</button></span></div>
<div class="v-hero"><canvas aria-hidden="true"></canvas><div class="v-names" role="radiogroup" aria-label="${T('รุ่นของโมเดล', 'Model versions')}"></div></div><p class="v-mnote" aria-live="polite"></p>
<p class="v-offer" hidden></p>
<div class="v-lanes"><div></div></div>
<div class="v-effort"><div class="dial" role="slider" tabindex="0" aria-label="${T('ระดับความคิด', 'Effort')}" aria-valuemin="0"><canvas></canvas></div><div class="v-marks"></div></div>
<div class="v-pfoot"><div class="v-makers" role="radiogroup" aria-label="${T('ค่ายโมเดล', 'Model makers')}"><i class="v-lens"></i></div></div>`;
    const list = () => `<div class="v-phead mall"><button type="button" class="v-rb" data-back aria-label="${T('กลับ', 'Back')}">${vi('left', 22)}</button><span>${which.endsWith('2') ? T('โมเดลที่ 2 (เทียบ)', 'Second model') : T('ทุกโมเดล', 'All models')}</span><button type="button" class="v-rb" data-x aria-label="${T('ปิด', 'Close')}">${vi('x')}</button></div>
<div class="v-seg v-sort" role="group" aria-label="${T('เรียงตาม', 'Sort by')}">${[['maker', T('ตามค่าย', 'By maker')], ['price', T('ถูกไปแพง', 'Lowest cost first')]].map(([k, l]) => `<button type="button" data-sort="${k}" aria-pressed="${sort === k}">${l}</button>`).join('')}</div>
<div class="v-scroll v-mlist"></div><label class="v-find low">${vi('search', 19)}<input type="search" placeholder="${T('ค้นหาโมเดล', 'Search models')}" aria-label="${T('ค้นหาโมเดล', 'Search models')}" autocomplete="off" enterkeyhint="search"></label>`;
    // หน้าแรก
    const say = s => { const e = E('.v-mnote'); if (!e || e.textContent === s) return; e.textContent = s; if (!calm.matches) e.animate?.([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); };
    const center = soft => { const h = E('.v-names'), b = q('[aria-checked=true]', h); if (!b) return; h.style.setProperty('--v-w', b.offsetWidth / 2 - 6 + 'px'); coast = soft ? performance.now() + 420 : 0; h.scrollTo({ left: b.offsetLeft + b.offsetWidth / 2 - h.clientWidth / 2, behavior: soft && !calm.matches ? 'smooth' : 'instant' }); };
    const names = way => { const h = E('.v-names'), m = cur(), l = kin(groupKey(m)); h.innerHTML = l.map(k => `<button type="button" role="radio" class="v-nmb" data-id="${esc(k.id)}" aria-checked="${k.id === m.id}" tabindex="${k.id === m.id ? 0 : -1}" aria-label="${esc(k.name)}"><span>${esc(k.id === 'auto' ? k.name : short(k.name))}</span></button>`).join(''); const b = qa('.v-nmb', h); if (!b.length) return; h.style.setProperty('--a', `calc(50% - ${b[0].offsetWidth / 2}px)`); h.style.setProperty('--b', `calc(50% - ${b.at(-1).offsetWidth / 2}px)`); center(false); if (way && !calm.matches) h.animate?.([{ opacity: 0, transform: `translateX(${way * 34}px)` }, { opacity: 1, transform: 'none' }], { duration: 360, easing: EASE }); };
    const lens = (i, way) => { const e = E('.v-makers > .v-lens'); e.dataset.way = way; e.style.setProperty('--a', i); e.style.setProperty('--b', i); };
    const makers = () => { const h = E('.v-makers'), l = slots(), k = groupKey(cur()); qa('button', h).forEach(b => b.remove()); h.style.setProperty('--n', l.length); h.insertAdjacentHTML('beforeend', l.map(v => { const m = all().find(x => groupKey(x) === v), n = v === 'auto' ? T('อัตโนมัติ', 'Auto') : v === 'uncen' ? 'Uncen' : maker(m?.name || v); return `<button type="button" role="radio" data-mk="${esc(v)}" aria-checked="${v === k}" tabindex="${v === k ? 0 : -1}" aria-label="${esc(n)}" title="${esc(n)}">${v === 'uncen' ? '<b>Uncen</b>' : vlogo(m?.name || v)}</button>`; }).join('')); lens(l.indexOf(k), 0); };
    const effort = () => {
      const l = levels(), m = cur(), el = E('.dial'), v = lv(), i = Math.max(0, l.indexOf(v)); if (!el) return; const has = l.length > 0, n = m.id === 'auto' ? 0 : has ? clamp(Math.round((DOTS.cost(v) + cost(m)) / 2), 1, 5) : cost(m);
      E('.v-use').innerHTML = n ? `<span class="what">${m.wallet ? T('ใช้เครดิต', 'Credit use') : T('ใช้ลิมิต', 'Limit use')}</span> ${pips(n)}<span class="sr-only">${n}/5</span>${offerNow(m) ? `<b class="off">−${m.wallet ? offerNow(m).off : offerNow(m).less}%</b>` : ''}` : ''; el.parentElement.classList.toggle('none', l.length < 2); el.tabIndex = l.length > 1 ? 0 : -1;
      if (l.length < 2) { E('.v-marks').innerHTML = `<p>${m.id === 'auto' ? T('ระบบเลือกระดับความคิดให้ตามคำถาม', 'Kyber sets the effort for each question') : has ? T(`โมเดลนี้คิดที่ระดับ ${effName(l[0])} เสมอ`, `This model always thinks at ${effName(l[0])}`) : T('โมเดลนี้ไม่มีระดับความคิดให้ปรับ', 'This model has no effort levels')}</p>`; return; }
      el.setAttribute('aria-valuemax', l.length - 1); el.setAttribute('aria-valuenow', i); el.setAttribute('aria-valuetext', effName(v)); E('.v-marks').innerHTML = l.map(x => `<button type="button" tabindex="-1" data-lv="${x}" aria-pressed="${x === v}">${effName(x)}</button>`).join('');
      const key = l.join(); if (!D || D.key !== key) { if (D) { const c = el.cloneNode(true); el.replaceWith(c); return D = null, effort(); } D = DOTS.dial(el, { levels: l, value: l.includes(v) ? v : l[0], onInput: x => { if (eff.value !== x) { eff.value = x; eff.dispatchEvent(new Event('change')); } effort(); say(T(EFFORT_INFO[x][1], EFFORT_INFO[x][2])); HG?.wake(); F?.wake(.7); } }); D.key = key; }
    };
    const offer = () => { const e = E('.v-offer'), t = offerLine(cur()); if (!e) return; e.hidden = !t; e.innerHTML = t ? `${vi('tag', 17)}<span>${esc(t)}</span>` : ''; };
    const lanes = ask => { // Ultra fast / Fewer refusals: มีเฉพาะบางรุ่น ใช้ได้ในหน้าแชตและหน้า Code · บอกก่อนกดเสมอว่าหักลิมิตกี่เท่าของปกติ
      const m = cur(), have = LANE_AT.includes(which) && typeof LANES !== 'undefined' && m.id !== 'auto' ? LANES.filter(([k]) => m[k + '_id']) : [], on = have.length ? laneOf(m) : '', box = E('.v-lanes'); q('.v-ask', A.panel)?.remove(); A.panel.toggleAttribute('data-ask', !!ask);
      const x = k => laneUse(m, k), what = { fast: T('ตอบเร็วขึ้น', 'Faster'), lax: T('ปฏิเสธน้อยลง', 'Declines less often') }, two = have.length > 1;
      const sub = k => two ? x(k) : `${what[k]} · ${x(k)}`;
      if (box.contains(document.activeElement)) A.panel.focus({ preventScroll: true }); box.classList.toggle('on', have.length > 0); box.inert = !have.length; if (have.length) { box.firstElementChild.classList.toggle('two', two); box.firstElementChild.innerHTML = have.map(([k, n]) => `<button type="button" class="v-lanb" data-ln="${k}" role="switch" aria-checked="${on === k}" title="${esc(`${n} · ${what[k]} · ${x(k)}`)}"><span class="lb">${vi(k === 'fast' ? 'bolt' : 'open', 20)}</span><span class="tx"><b>${n}</b><small>${esc(sub(k))}</small></span>${two ? '' : '<i class="sw"></i>'}</button>`).join(''); }
      if (ask) { A.panel.insertAdjacentHTML('beforeend', `<div class="v-ask"><p>${esc(T('ช่องนี้ปฏิเสธคำขอน้อยลง ข้อกำหนดการใช้งานของ Kyber ยังใช้กับสิ่งที่คุณสร้าง', 'This lane declines fewer requests. Kyber\'s terms still apply to what you make with it.'))}</p><div class="v-duo"><button type="button" class="v-btn" data-ln="">${T('ยกเลิก', 'Cancel')}</button><button type="button" class="v-btn ink" data-ln="lax!">${T('เปิดใช้', 'Turn on')}</button></div></div>`); q('.v-ask .v-btn', A.panel).focus({ preventScroll: true }); }
    };
    const lane = k => { // กดสวิตช์: เปลี่ยนที่ปุ่มเดิมเพื่อให้เห็นมันเลื่อน แล้วให้หน้านั้นวาดแคปซูลใหม่
      if (k === 'lax' && laneOf(cur()) !== 'lax' && !sessionStorage.getItem('laxOk')) return lanes(true); if (k === 'lax!') { sessionStorage.setItem('laxOk', '1'); k = 'lax'; } if (E('.v-ask')) lanes();
      if (!k) return; laneSet(k, cur()); const on = laneOf(cur()); qa('.v-lanb', A.panel).forEach(b => b.setAttribute('aria-checked', b.dataset.ln === on)); if (on) { HG?.pull(1); HG?.wake(); } E(`[data-ln="${k}"]`)?.focus({ preventScroll: true }); sel.dispatchEvent(new Event('change')); F?.wake(.7); face();
    };
    const locked = () => { shut(false); toast(T('โมเดลนี้ต้องเติมเครดิต (ขั้นต่ำ ฿1) แล้วจ่ายตามที่ใช้จริง', 'This model needs credit (from ฿1), then you pay for what you use')); go('/plans?topup=1'); };
    function pick(id, stay = true) { // เปลี่ยนโมเดล: ค่าจริงอยู่ใน <select> เดิม ทุกอย่างที่ฟัง change ยังทำงาน
      const was = cur(), m = all().find(x => String(x.id) === String(id)); if (!m) return; if (m.locked) return locked(); if (String(m.id) === sel.value && m === was) return; const o0 = slots(), a = groupKey(was), b = groupKey(m), l = kin(b); last[b] = m.id; if (!o0.includes(b)) put('pickG', b); sel.value = m.id; sel.dispatchEvent(new Event('change')); F?.wake(.7); face(); if (!stay || !E('.v-hero')) return;
      const way = a !== b ? Math.sign(o0.indexOf(b) - o0.indexOf(a)) || 1 : Math.sign(l.indexOf(m) - l.indexOf(was)) || 1; if (a !== b) { names(way); const s = slots(); if (s.join() !== o0.join()) makers(); else { qa('.v-makers button', A.panel).forEach(x => { const on = x.dataset.mk === b; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; }); lens(s.indexOf(b), way); } } else qa('.v-nmb', A.panel).forEach(x => { const on = x.dataset.id === String(m.id); x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; if (on) E('.v-names').style.setProperty('--v-w', x.offsetWidth / 2 - 6 + 'px'); });
      HG?.show(vendorKey(m.name), way); HG?.pull(way); effort(); offer(); lanes(); say(about());
    }
    const toMaker = k => { if (k === groupKey(cur())) return; const l = kin(k); if (l.length) pick((l.find(m => m.id === last[k]) || l.find(isPick) || l[0]).id); };
    // หน้าสอง
    const rows = () => {
      const t = (E('.v-find input')?.value || '').trim().toLowerCase(), hit = m => !t || t.split(/\s+/).every(w => `${m.name} ${m.fast_id ? 'ultra fast' : ''} ${m.note || ''} ${maker(m.name)}`.toLowerCase().includes(w)), l = all().filter(hit), g = new Map(), full = m => sort === 'price' || m.id === 'auto' || groupKey(m) === 'uncen';
      const row = m => `<button type="button" class="v-mrow" data-m="${esc(m.id)}" aria-pressed="${String(m.id) === sel.value}">${full(m) ? vlogo(m.name) : ''}<span class="tx">${esc(full(m) ? m.name : short(m.name))}${t || m.id === 'auto' ? `<span class="sub">${esc(m.note || '')}</span>` : ''}</span>${m.fast_id && LANE_AT.includes(which) ? `<span class="fst" title="Ultra fast">${vi('bolt', 16)}<span class="sr-only">Ultra fast</span></span>` : ''}${offerNow(m) ? `<span class="v-tag off">${esc(offerTag(m))}</span>` : ''}${m.new_until > Date.now() ? `<span class="v-tag hot">${T('ใหม่', 'New')}</span>` : ''}${isPricey(m) ? `<span class="v-tag">${T('แพงพิเศษ', 'High cost')}</span>` : ''}${_mst?.[m.id]?.ok != null && _mst[m.id].ok < 90 ? `<span class="v-tag">${T('ไม่เสถียร', 'Unstable')}</span>` : isUncen(m) && site?.uncen_notice === '1' ? `<span class="v-tag">${T('กำลังอัปเดต', 'Updating')}</span>` : ''}${m.locked ? `<span class="v-lock" title="${T('ต้องเติมเครดิต', 'Needs credit')}">${vi('lock', 17)}</span>` : ''}${String(m.id) === sel.value ? `<span class="ok">${vi('check', 19)}</span>` : ''}${m.id === 'auto' ? '' : free(m) ? `<span class="x">${esc(free(m))}</span>` : site.picker_mult === '0' ? '' : `<span class="x">${mulHTML(m)}</span>`}</button>`;
      l.forEach(m => { const k = sort === 'price' ? '' : groupKey(m); g.set(k, [...(g.get(k) || []), m]); }); if (sort === 'price' && g.has('')) g.get('').sort((x, y) => (free(x) ? 0 : mulOf(x)) - (free(y) ? 0 : mulOf(y)));
      E('.v-mlist').innerHTML = ([...g].map(([k, a]) => `<section>${k && k !== 'auto' ? `<h3>${k === 'uncen' ? `<span class="vlogo">${vi('open', 18)}</span><span>Uncen</span>` : `${vlogo(a[0].name)}<span>${esc(maker(a[0].name))}</span>`}</h3>` : ''}${a.map(row).join('')}</section>`).join('') || `<p class="v-empty">${T('ไม่พบโมเดลที่ตรงกับคำค้น', 'No model matches')}</p>`) + `<div class="v-sep"></div><a class="v-it" href="/pricing">${vi('tag')}<span class="tx">${T('ราคาและรายละเอียดทุกโมเดล', 'Prices and details')}</span></a>`;
    };
    const face = () => o.face?.();
    function show(page, way, typed) {
      D = HG = null; clearTimeout(noteT); const html = page ? list() : home(); A.redo(html, way, wire); if (page) { const i = E('.v-find input'); if (typed) { i.value = typed; rows(); } q('.v-mlist [aria-pressed=true]', A.panel)?.scrollIntoView({ block: 'center' }); (finger.matches && typed == null ? A.panel : i).focus({ preventScroll: true }); } else A.panel.focus({ preventScroll: true });
    }
    function wire(p, a) {
      A = a; if (q('.v-mlist', p)) { rows(); q('.v-find input', p).oninput = rows; return; }
      names(0); makers(); effort(); offer(); lanes(); say(about()); HG = hologram(q('.v-hero canvas', p), { look: LOOK, mode, power, y: 126, size: 146 }); HG.show(vendorKey(cur().name)); HG.open(22);
      q('.v-names', p).addEventListener('scroll', () => { const h = E('.v-names'), c = h.scrollLeft + h.clientWidth / 2; let n = null, d = 1e9; for (const b of qa('.v-nmb', h)) { const x = Math.abs(b.offsetLeft + b.offsetWidth / 2 - c); if (x < d) { d = x; n = b; } } if (!n || performance.now() < coast) return; HG?.pull((n.offsetLeft + n.offsetWidth / 2 - c) / Math.max(60, n.offsetWidth) * .9); if (n.dataset.id !== String(cur().id)) { navigator.vibrate?.(6); pick(n.dataset.id); } });
    }
    const api1 = open(btn, { w: wide() ? 412 : 400, cover: o.cover, from: o.from, place: o.place, align: o.align, cls: 'v-pick', label: which.endsWith('2') ? T('โมเดลที่ 2 (เทียบ)', 'Second model') : T('เลือกโมเดลและระดับความคิด', 'Model and effort'), byKey: o.byKey, html: home(), bind: (p, a) => { A = a; }, done: () => { D = HG = null; o.done?.(); } }); if (!api1) return; A = api1; wire(api1.panel, api1);
    if (!_mst) api('/model-stats').then(r => { _mst = r || {}; if (A.el.isConnected) q('.v-mlist', A.panel) ? rows() : say(about()); }).catch(() => {});
    A.el.addEventListener('click', ev => {
      const b = ev.target.closest('button,a'); if (!b) return; const d = b.dataset;
      if ('x' in d) shut(); else if ('all' in d) show('all', 1); else if ('back' in d) show('', -1); else if (d.id) { pick(d.id); center(true); } else if (d.mk) toMaker(d.mk); else if (d.lv) D?.set(d.lv); else if ('ln' in d) lane(d.ln); else if (d.sort) { sort = d.sort; put('pickSort', sort); qa('[data-sort]', A.panel).forEach(x => x.setAttribute('aria-pressed', x === b)); rows(); } else if (d.m) { const m = all().find(x => String(x.id) === d.m); if (m?.locked) return locked(); pick(d.m, false); show('', -1); }
    });
    A.el.addEventListener('keydown', ev => {
      const g = ev.target.closest?.('.v-names,.v-makers'), d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (g && d) { ev.preventDefault(); ev.stopPropagation(); const l = qa('button', g), i = l.indexOf(ev.target.closest('button')), b = l[clamp(i + d, 0, l.length - 1)]; b.click(); (q('[aria-checked=true]', g) || b).focus({ preventScroll: true }); return; }
      if (ev.target.matches('.v-find input') && ['ArrowDown', 'Enter'].includes(ev.key)) { const b = q('.v-mrow', A.panel); ev.preventDefault(); ev.stopPropagation(); ev.key === 'Enter' ? b?.click() : b?.focus(); return; }
      if (E('.v-hero') && ev.key.length === 1 && ev.key !== ' ' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); show('all', 1, ev.key); } // พิมพ์เลย = ค้นหาโมเดล
    }, true);
    // ลากแถวรุ่นด้วยเมาส์ และลากเลนส์ในแถวค่าย
    A.el.addEventListener('pointerdown', ev => { const h = ev.target.closest?.('.v-names,.v-makers'); if (!h || ev.button || (h.matches('.v-names') && ev.pointerType !== 'mouse')) return; grab = { h, id: ev.pointerId, x: ev.clientX, at: h.scrollLeft, moved: false }; });
    A.el.addEventListener('pointermove', ev => {
      if (!grab || ev.pointerId !== grab.id) return; const { h } = grab, dx = ev.clientX - grab.x; if (!grab.moved) { if (Math.abs(dx) < 6) return; grab.moved = true; h.setPointerCapture(ev.pointerId); h.classList.add('drag'); } if (h.matches('.v-names')) { h.scrollLeft = grab.at - dx; return; }
      const r = h.getBoundingClientRect(), s = slots(), f = clamp((ev.clientX - r.x) / r.width * s.length - .5, 0, s.length - 1), k = s[Math.round(f)]; if (k !== groupKey(cur())) { navigator.vibrate?.(6); toMaker(k); } const e = E('.v-makers > .v-lens'); e.style.setProperty('--a', f); e.style.setProperty('--b', f);
    });
    for (const k of ['pointerup', 'pointercancel']) A.el.addEventListener(k, ev => { if (!grab || ev.pointerId !== grab.id) return; const { h, moved } = grab; grab = null; if (!moved) return; h.classList.remove('drag'); if (h.matches('.v-makers')) lens(slots().indexOf(groupKey(cur())), 0); else center(true); const eat = x => { x.stopPropagation(); x.preventDefault(); }; h.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => h.removeEventListener('click', eat, true), 60); });
    return A;
  }

  // ── เมนูเล็ก: รายการสั้น ๆ จากปุ่มใดก็ได้ ──
  // items = [ [ค่า, ไอคอน, ชื่อ, คำอธิบาย, ท้ายแถว, คลาส] | '-' | html ]
  const menuHTML = items => items.filter(Boolean).map(x => x === '-' ? '<div class="v-sep" role="separator"></div>' : typeof x === 'string' ? x : it(...x)).join('');
  function menu(btn, items, act, o = {}) {
    return open(btn, { w: 264, role: 'menu', cls: 'v-menu', ...o, html: `<div class="v-scroll">${menuHTML(items)}</div>`, bind: (p, a) => { qa('.v-it', p).forEach(b => { if (!b.hasAttribute('role')) b.setAttribute('role', 'menuitem'); }); p.onclick = ev => { const b = ev.target.closest('[data-v]'); if (b) act(b.dataset.v, a, b); }; o.bind?.(p, a); } });
  }

  // ── ปุ่มกลมขวาบน: ลิมิตที่เหลือ และเรื่องของแชตนี้ ──
  // แพลนที่มีรอบ 4 ชม./รอบสัปดาห์: แสดงทุกรอบ จะได้รู้ว่าติดที่รอบไหนและใช้ต่อได้เมื่อไร
  const meterHTML = () => {
    const u = (typeof curSub === 'function' && curSub()) || me.usage || {}, rs = limRounds(u), many = rs.length > 1, foot = `<span>${esc(me.plan?.name || '')} · ${T('เครดิต', 'Credit')} ฿${baht(me.balance)}</span>`;
    return rs.map((r, i) => { const l = clamp(1 - r.pct / 100); return `<div class="v-meter${l <= .2 ? ' low' : ''}"><div><span>${many ? `${limName(r.k)} ${T('เหลือ', 'left')}` : T('ลิมิตเดือนนี้เหลือ', 'Left this month')}</span><b>${pct(l)}</b></div>${bar(l)}<small><span>${r.reset ? (r.pct >= 100 && many ? T('ใช้ต่อได้ ', 'Usable again ') : T('รีเซ็ต ', 'Resets ')) + when(r.reset) : T('เริ่มนับเมื่อส่งข้อความแรก', 'Starts with your first message')}</span>${i === rs.length - 1 ? foot : ''}</small></div>`; }).join('');
  };
  function ring(btn, extra) { // extra(ปิด) = { html, bind }: เรื่องของหน้านั้น เช่น แชตที่เปิดอยู่
    const x = extra?.() || {};
    return open(btn, { w: wide() ? 344 : 400, cover: true, align: 'right', cls: 'v-ringp', label: T('ลิมิตการใช้งาน', 'Usage limit'), html: `<div class="v-phead"><span>${T('ลิมิตการใช้งาน', 'Usage limit')}</span><button type="button" class="v-rb" data-x aria-label="${T('ปิด', 'Close')}">${vi('x')}</button></div><div class="v-scroll">${meterHTML()}<div class="v-duo"><a class="v-btn" href="/plans?topup=1">${vi('wallet', 18)}${T('เติมเงิน', 'Top up')}</a>${me.plan?.paid && !me.plan.once && !me.subs?.length && me.usage?.pctWeek >= 100 ? `<a class="v-btn" href="/plans?plan=${me.plan.id}">${T('ต่ออายุ เริ่มรอบใหม่', 'Renew, new limit')}</a>` : `<a class="v-btn" href="/plans">${T('ดูแพลน', 'Plans')}</a>`}</div>${it('limit', 'clock', T('รายละเอียดและรีเซ็ตลิมิต', 'Details and resets'))}${x.html || ''}</div>`,
      bind: (p, a) => { p.addEventListener('click', ev => { const b = ev.target.closest('[data-x],[data-v],a'); if (!b) return; if ('x' in b.dataset) return a.close(); if (b.tagName === 'A') return shut(false); if (b.dataset.v === 'limit') { shut(false); return limitSheet(); } x.act?.(b.dataset.v, a, b); }); x.bind?.(p, a); } });
  }
  const ringHTML = () => { const l = left(); return gauge(l) + (l <= .2 ? `<span class="pc">${pct(l)}</span>` : vi('dots')); };
  function drawRing() { qa('.v-ring').forEach(b => { const l = left(); b.classList.toggle('low', l <= .2); b.innerHTML = PLATE() + ringHTML(); const s = T(`ลิมิตเหลือ ${pct(l)}`, `Limit left ${pct(l)}`); b.setAttribute('aria-label', s); b.title = s; }); after(); }

  // ── เมนูบัญชี (ทุกหน้า): ธีม ภาษา และทางไปหน้าต่าง ๆ ──
  const segHTML = (k, items, cur, label) => `<div class="v-seg" role="group" aria-label="${label}">${items.map(([v, l]) => `<button type="button" data-${k}="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
  function account(btn, host) {
    const nm = esc(me.email.split('@')[0]);
    return open(btn, { w: 296, place: 'up', align: 'left', cls: 'v-acct', role: 'menu', label: T('เมนูบัญชี', 'Account menu'), html: `<div class="v-scroll"><div class="v-who"><span class="v-av">${esc((me.email || 'A')[0].toUpperCase())}</span><span class="tx"><b>${nm}</b><small>${esc(me.email)}</small></span></div>
${segHTML('thm', [['light', T('สว่าง', 'Light')], ['dark', T('มืด', 'Dark')], ['auto', T('ตามเครื่อง', 'Auto')]], get('theme') || 'light', T('ธีม', 'Theme'))}${segHTML('lang', [['th', 'ไทย'], ['en', 'English']], th() ? 'th' : 'en', T('ภาษา', 'Language'))}<div class="v-sep"></div>
${it('settings', 'gear', T('ตั้งค่า', 'Settings'))}${it('memory', 'bulb', T('ความจำ', 'Memory'))}${lk('/account', 'user', T('บัญชีและการใช้งาน', 'Account and usage'))}${lk('/plans?topup=1', 'wallet', T('เติมเงิน', 'Top up'), false, '', `฿${baht(me.balance)}`)}${lk('/plans', 'layers', T('แพลน', 'Plans'))}${lk('/pricing', 'tag', T('ราคาโมเดล', 'Model prices'))}${lk('/developers', 'terminal', 'API')}${window.astraDesktop ? '' : lk('/#download', 'monitor', T('แอปบนคอม', 'Desktop app'))}<div class="v-sep"></div>
<a class="v-it" href="${FB_PAGE}" target="_blank" rel="noopener">${vi('msg')}<span class="tx">${T('แชตกับแอดมิน', 'Chat with the team')}</span></a>${it('bug', 'alert', T('แจ้งปัญหา', 'Report a problem'))}${lk('/support', 'book', T('ช่วยเหลือ', 'Help'))}${['admin', 'support', 'viewer'].includes(me.role) ? lk('/admin', 'dash', T('หลังบ้าน', 'Admin')) : ''}${it('out', 'logout', T('ออกจากระบบ', 'Log out'))}</div>`,
      bind: p => { qa('.v-it', p).forEach(b => b.setAttribute('role', 'menuitem')); p.addEventListener('click', async ev => { const b = ev.target.closest('button,a'); if (!b) return; const t = b.dataset.thm; if (t) { put('theme', t); window.applyTheme?.(); qa('[data-thm]', p).forEach(x => x.setAttribute('aria-pressed', x === b)); return; } if (b.tagName === 'A') { shut(false); closeNav(); return; } const v = b.dataset.v; if (!v) return; shut(false); closeNav(); if (v === 'settings') settingsSheet(); else if (v === 'memory') memorySheet(); else if (v === 'bug') bugSheet(); else if (v === 'out') await signOut(); }); } });
  }

  // ── แถบซ้ายของหน้าที่ไม่ใช่แชต และแถวบนของหน้าสาธารณะ ──
  const closeNav = () => { q('.v-nav.open')?.classList.remove('open'); if (typeof closeSide === 'function' && !wide()) closeSide(); };
  const meRow = id => `<button type="button" class="v-me side-user"${id ? ` id="${id}"` : ' data-acct'} aria-haspopup="menu" aria-expanded="false" title="${esc(me.email)}"><span class="v-av">${esc((me.email || 'A')[0].toUpperCase())}</span><span class="tx"><b>${esc(me.email.split('@')[0])}</b><small>${esc(me.plan?.name || '')} · ${T('เครดิต', 'Credit')} ฿${baht(me.balance)}</small></span></button>`;
  const NAV = () => [
    [T('บัญชีของฉัน', 'My account'), [['/account', 'user', T('บัญชีและการใช้งาน', 'Account and usage')], ['/plans', 'layers', T('แพลน', 'Plans')], ['/plans?topup=1', 'wallet', T('เติมเงิน', 'Top up')]]],
    [T('ของที่ทำไว้', 'My work'), [['/chat?open=spaces', 'folder', 'Workspace'], ...(me.plan?.artifacts ? [['/chat?open=arts', 'grid', 'Artifacts']] : []), ['/chat?open=saved', 'mark', T('ที่บันทึกไว้', 'Saved')], ['/chat?open=files', 'file', T('ไฟล์ของฉัน', 'My files')], ...(site?.studio_on === '1' || me.role === 'admin' ? [['/studio', 'image', T('วิดีโอและรูป', 'Videos and pictures')]] : []), ...(site?.sites === '0' ? [] : [['/sites', 'globe', T('เว็บของฉัน', 'My sites')]]), ['/arena', 'compare', 'Arena']]],
    [T('สำหรับนักพัฒนา', 'Developers'), [['/coding', 'code', T('ต่อเครื่องมือเขียนโค้ด', 'Coding tools')], ['/developers', 'terminal', 'API'], ['/pricing', 'tag', T('ราคาโมเดล', 'Model prices')]]],
  ];
  function nav(here) { // หน้าที่ล็อกอินแล้วและไม่ใช่แชต: เกาะซ้าย + แถวบนมือถือ + ปุ่มลิมิต
    const p = here || location.pathname, full = p + location.search, on = h => h === full || (h === p && !location.search.includes('topup'));
    return `<nav class="nav v-nav" aria-label="${T('เมนูหลัก', 'Main menu')}"><button type="button" class="nav-btn v-isle v-rnd v-menub" aria-label="${T('เปิดเมนู', 'Open menu')}" aria-expanded="false">${PLATE()}${vi('side')}</button><button type="button" class="nav-lim v-isle v-rnd v-ring"></button><div class="nav-scrim v-veil"></div>
<div class="nav-panel v-isle v-big v-side">${PLATE(24)}<div class="v-sidein"><div class="v-shead"><a class="v-brand" href="/chat">${logo(32)}Kyber</a><button type="button" class="nav-bell v-rb" aria-label="${T('การแจ้งเตือน', 'Notifications')}">${vi('bell')}<i hidden></i></button><button type="button" class="nav-btn nav-x v-rb" aria-label="${T('ปิดเมนู', 'Close menu')}">${vi('x')}</button></div>
<div class="v-secs">${lk('/chat', 'msg', 'Chat', p === '/chat')}${lk('/code', 'code', 'Code', p.startsWith('/code'))}${lk('/dex', 'users', 'Dex', p === '/dex').replace('<a ', '<a data-dex-mode ')}</div><div class="v-sep"></div>
<div class="v-list v-scroll"><section class="yw" data-work data-notr hidden></section>${NAV().map(([h, l]) => `<div class="v-lbl">${h}</div>${l.map(([u, i, t]) => lk(u, i, t, on(u))).join('')}`).join('')}</div><div class="v-sfoot">${meRow()}</div></div></div></nav>`;
  }
  function head({ here = location.pathname, home = false } = {}) { // ยังไม่ล็อกอิน (หรือหน้าสาธารณะ): แคปซูลลอยบนสุด
    const a = (h, t) => `<a href="${h}"${here === h ? ' aria-current="page"' : ''}>${t}</a>`, dl = window.astraDesktop || window.Capacitor?.isNativePlatform?.() ? '' : a('/#download', T('แอปบนคอม', 'Desktop app')), links = a('/try', T('ดูงานจริง', 'Real jobs')) + a('/plans', T('แพลน', 'Plans')) + a('/pricing', T('ราคาโมเดล', 'Model prices')) + a('/coding', T('ใช้เขียนโค้ด', 'For coding')) + a('/developers', 'API') + dl, lang = `<button type="button" class="v-lang" data-lang="${th() ? 'en' : 'th'}" data-notr>${th() ? 'English' : 'ไทย'}</button>`;
    return `<header class="v-head"><div class="v-isle v-headin">${PLATE()}<a class="v-brand" href="/" aria-label="Kyber">${logo(32)}<span>Kyber</span></a><nav class="v-links" aria-label="${T('เมนูหลัก', 'Main menu')}">${links}</nav><span class="v-tools">${lang}<button type="button" class="v-rb v-theme" aria-label="${T('สลับธีม', 'Switch theme')}" title="${T('สลับธีม', 'Switch theme')}">${vi(mode() === 'dark' ? 'sun' : 'moon')}</button></span>${me ? `<a class="v-btn ink" href="/chat">${T('เปิด Chat', 'Open Chat')}</a>` : here === '/login' ? `<a class="v-btn" href="/">${T('หน้าแรก', 'Home')}</a>` : `<a class="v-login" href="/login">${T('เข้าสู่ระบบ', 'Log in')}</a><a class="v-btn ink" href="${home ? '#homeAuth" data-go' : '/login"'}>${T('สมัคร', 'Sign up')}</a>`}<button type="button" class="v-rb v-burger" aria-label="${T('เมนู', 'Menu')}" aria-expanded="false">${vi('menu')}</button></div></header>`;
  }
  document.addEventListener('click', ev => {
    const t = ev.target.closest?.('.v-theme'); if (t) { const d = root.dataset.theme !== 'dark'; put('theme', d ? 'dark' : 'light'); window.applyTheme?.(); qa('.v-theme').forEach(b => { b.innerHTML = vi(d ? 'sun' : 'moon'); }); return; }
    const m = ev.target.closest?.('.v-burger'); if (m) { const d = root.dataset.theme === 'dark'; menu(m, [...[['/', 'sparkles', T('หน้าแรก', 'Home')], ['/try', 'play', T('ดูงานจริง', 'Real jobs')], ['/plans', 'layers', T('แพลน', 'Plans')], ['/pricing', 'tag', T('ราคาโมเดล', 'Model prices')], ['/coding', 'code', T('ใช้เขียนโค้ด', 'For coding')], ['/developers', 'terminal', 'API'], ...(window.astraDesktop ? [] : [['/#download', 'monitor', T('แอปบนคอม', 'Desktop app')]]), ['/blog', 'news', T('บล็อก', 'Blog')], ['/status', 'activity', T('สถานะระบบ', 'Status')], ['/support', 'book', T('ช่วยเหลือ', 'Help')]].map(([h, i, l]) => lk(h, i, l, location.pathname === h)), '-', ['theme', d ? 'sun' : 'moon', d ? T('ธีมสว่าง', 'Light theme') : T('ธีมมืด', 'Dark theme')], ['lang', 'globe', th() ? 'English' : 'ไทย'], ...(me ? [] : ['-', lk('/login', 'user', T('เข้าสู่ระบบ', 'Log in'))])], (v, a) => { if (v === 'theme') { put('theme', d ? 'light' : 'dark'); window.applyTheme?.(); a.close(); qa('.v-theme').forEach(b => { b.innerHTML = vi(d ? 'moon' : 'sun'); }); } if (v === 'lang') { put('lang', th() ? 'en' : 'th'); location.reload(); } }, { from: m.closest('.v-headin'), cover: true, align: 'right', w: 320, label: T('เมนู', 'Menu'), bind: p => p.addEventListener('click', e => { if (e.target.closest('a')) shut(false); }) }); }
  });

  // ── หน้าแชต ──
  let F = null, R = null, G = null, R2 = null, scn = '';
  const dockBox = () => { const f = q('#f'), r = f.getBoundingClientRect(), t = q('#vTop')?.offsetHeight || 0; return { x: r.x, y: r.y + t, width: r.width, height: Math.max(30, r.height - t) }; };
  const power = () => { const v = q('#effort')?.value, m = typeof curModel === 'function' && q('#model') ? curModel() : null; return m && modelEfforts(m).length ? RANK[v] ?? .3 : .2; };
  function chatUI() { // เรียกจาก chatView หลังวาดโครงเดิมเสร็จ: ย้ายปุ่มเดิมเข้าที่ใหม่ ตัวจัดการเดิมยังติดอยู่กับปุ่ม
    const c = app.querySelector('.chat.view'), side = q('#side'), f = q('#f'), bar = q('.chat .main > .bar'), main = bar?.parentElement; if (!c || !f || !bar || q('#vPick')) return; shut(false); scn = '';
    side.classList.add('v-isle', 'v-big', 'v-side'); side.tabIndex = -1; plate(side, 24);
    const lg = q('.side-top .logo', side); if (lg) { lg.className = 'logo v-brand'; lg.innerHTML = logo(32) + '<span>Kyber</span>'; lg.setAttribute('href', '/'); } const so = q('#sideoff'); if (so) { so.innerHTML = vi('side'); q('.side-top', side).prepend(so); }
    const on = q('#sideon'); on.innerHTML = PLATE() + vi('side'); on.classList.add('v-isle', 'v-rnd'); const mn = q('#menu'); mn.innerHTML = PLATE() + vi('side'); mn.classList.add('v-isle', 'v-rnd');
    const dx = q('[data-dex-mode]', side); if (dx) dx.innerHTML = `${ic('users', 'sm')}<span>Dex</span>`; const nc = q('.side-new25', side); if (nc) nc.innerHTML = `${ic('newchat', 'sm')}<span>${T('แชตใหม่', 'New chat')}</span>`;
    const bm = q('#bms span', side); if (bm) bm.textContent = T('ที่บันทึกไว้', 'Saved'); const ac = q('#acct'); ac.innerHTML = meRow().replace(/^<button[^>]*>|<\/button>$/g, ''); ac.classList.add('v-me');
    // แคปซูลบน: โมเดล + ระดับความคิด · วงลิมิต
    const pk = Object.assign(document.createElement('div'), { id: 'vPick', className: 'v-isle v-pickc' }); pk.innerHTML = PLATE(); pk.append(q('#mdl'), q('#eff')); mn.after(pk);
    const lim = q('#lim'), wp = window.WP?.btn(); lim.className = 'lim v-isle v-rnd v-ring'; if (wp) bar.append(wp); bar.append(lim); const tools = Object.assign(document.createElement('div'), { id: 'vInfo', className: 'v-info' }); tools.append(q('#envb'), q('#mpill')); pk.after(tools);
    // ช่องพิมพ์: ทุกอย่างที่เกี่ยวกับข้อความนี้อยู่ในแคปซูลเดียว
    f.classList.add('v-isle'); f.insertAdjacentHTML('afterbegin', `${PLATE()}<canvas id="vRim" class="v-rim" aria-hidden="true"></canvas><div id="vTop" class="v-top"></div>`); const top = q('#vTop'); for (const s of ['#notice', '#mwarn', '#queue', '#thumbs', '#e', '#est']) { const x = q(s); if (x) top.append(x); } f.after(q('#lanes'));
    f.addEventListener('submit', ev => { if (ev.submitter && top.contains(ev.submitter)) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true); // ปุ่มในกล่องบนไม่ใช่ปุ่มส่ง
    c.insertAdjacentHTML('afterbegin', '<div class="v-field off" id="vField" aria-hidden="true"><canvas></canvas><canvas></canvas></div>'); main.insertAdjacentHTML('beforeend', '<i class="v-edge t" aria-hidden="true"></i><i class="v-edge b" aria-hidden="true"></i>');
    const field = q('#vField'), box = (r, rad, m) => { const s = field.getBoundingClientRect(); return { x: r.x - s.x, y: r.y - s.y, w: r.width, h: r.height, r: rad, ...m }; };
    F = lightField(field, { src: () => box(dockBox(), 29), look: FIELD, power, settled: v => { if (!v) { field.classList.add('off'); R?.flash(); } },
      quiet: () => { const h = q('.empty .stat span'), w = q('.empty .v-where'), p = q('.empty .empty-pet'); if (!h) return []; const a = h.getBoundingClientRect(), b = (w || h).getBoundingClientRect(), z = p?.getBoundingClientRect(); if (!a.width) return []; const x = Math.min(a.x, b.x + 10), r = Math.max(a.right, b.right - 10); return [box({ x, y: a.y, width: r - x, height: Math.max(20, b.bottom - a.y - 6) }, 30, { pad: 4, soft: 104 }), ...(z?.width ? [box({ x: z.x + 16, y: z.y + 18, width: z.width - 32, height: z.height - 24 }, 40, { pad: 4, soft: 70 })] : [])]; } });
    R = rimLight(q('#vRim'), f, { look: FIELD, power, left, on: () => scn === 'talk' });
    new ResizeObserver(() => requestAnimationFrame(() => { const h = q('.compose')?.offsetHeight; if (h) c.style.setProperty('--v-dock', h + 'px'); })).observe(q('.compose')); q('#msgs').addEventListener('scroll', under, { passive: true });
    let mx = 0, my = 0, raf = 0; main.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse' || calm.matches || scn !== 'new') return; mx = ev.clientX; my = ev.clientY; raf ||= requestAnimationFrame(() => { raf = 0; const s = field.getBoundingClientRect(); F?.point(mx - s.x, my - s.y, !document.elementFromPoint(mx, my)?.closest('.v-isle')); }); }, { passive: true }); main.addEventListener('pointerleave', () => F?.point(0, 0, false)); // แสงตามปลายเมาส์ในแชตใหม่
    q('#mdl').onclick = q('#eff').onclick = ev => picker('#model', ev.currentTarget, { from: q('#vPick'), cover: true, align: 'center', byKey: ev.detail === 0 }); lim.onclick = () => ring(lim, chatRing); q('#plus').onclick = ev => tray(ev.currentTarget, ev.detail === 0); q('#acct').onclick = ev => { ev.stopPropagation(); account(q('#acct')); };
    drawRing(); hold(); after();
  }
  const under = () => { const m = q('#msgs'); q('.chat.view')?.classList.toggle('v-under', !!m && m.scrollTop > 8); };
  // แตะค้างที่ปุ่มบวก ลากไปที่รายการ แล้วปล่อย = เลือกในจังหวะเดียว
  function hold() {
    const b = q('#plus'); let t = 0, slid = false, hot = null; const heat = x => { if (x === hot) return; hot?.classList.remove('on'); hot = x; if (x) { x.classList.add('on'); navigator.vibrate?.(6); } };
    b.addEventListener('pointerdown', ev => { clearTimeout(t); slid = false; if (ev.button || P) return; t = setTimeout(() => { slid = true; tray(b); navigator.vibrate?.(10); }, 240); b.setPointerCapture?.(ev.pointerId); }); b.addEventListener('contextmenu', ev => ev.preventDefault());
    b.addEventListener('pointermove', ev => { if (slid) heat(document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.v-tray .v-it') || null); }, { passive: true });
    for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, ev => { clearTimeout(t); if (!slid) return; const x = k === 'pointerup' && hot; heat(null); if (x) x.click(); const eat = e => { e.stopImmediatePropagation(); e.preventDefault(); }; b.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => { b.removeEventListener('click', eat, true); slid = false; }, 60); });
  }
  // ปุ่มบวก: ไอคอนกับชื่อเท่านั้น เลือกแล้วเมนูปิด · ลึกได้ชั้นเดียว
  function tray(btn, byKey) {
    const t = window.chatTools?.(); if (!t) return; const row = ([v, i, l, on]) => `<button type="button" class="v-it" role="${on == null ? 'menuitem' : 'menuitemcheckbox'}"${on == null ? '' : ` aria-checked="${!!on}"`} data-v="${v}">${vi(i, 22)}<span class="tx">${l}</span>${on ? vi('check', 19) : ''}</button>`, sep = '<div class="v-sep" role="separator"></div>';
    const main = () => `${(finger.matches ? t.files : t.files.slice(-1)).map(row).join('')}${sep}${t.tools.map(row).join('')}<button type="button" class="v-it" role="menuitem" data-more>${vi('dots', 22)}<span class="tx">${T('เพิ่มเติม', 'More')}</span>${vi('right', 17)}</button>`, more = () => `<button type="button" class="v-it v-headr" role="menuitem" data-back>${vi('left', 19)}<span class="tx">${T('เพิ่มเติม', 'More')}</span></button>${sep}${t.more.map(row).join('')}`;
    const stir = p => qa('.v-it', p).forEach((e, i, l) => e.style.setProperty('--i', l.length - i)), f = q('#f');
    return open(btn, { w: wide() ? 236 : 248, role: 'menu', cls: 'v-tray', place: 'up', align: 'left', byKey, label: T('แนบไฟล์และเครื่องมือ', 'Attach and tools'), above: f, html: main(), bind: (p, a) => { stir(p); if (!p.v1) { p.v1 = 1; const r = f.getBoundingClientRect(); a.el.style.left = r.x + 'px'; a.el.style.bottom = innerHeight - r.y + 8 + 'px'; p.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; if ('more' in b.dataset) return a.redo(more(), 1, stir); if ('back' in b.dataset) return a.redo(main(), -1, stir); shut(); t.act(b.dataset.v); }); } } });
  }
  // เรื่องของแชตที่เปิดอยู่ ในแผงลิมิต
  function chatRing() {
    const c = chat.chats?.find(x => x.id === chat.id), A = window.chatActs; if (!c || !A) return { html: `<p class="v-fine">${T('ลิมิตคิดตามต้นทุนจริงของแต่ละข้อความ โมเดลที่เก่งกว่าใช้ลิมิตเร็วกว่า', 'Each message uses the limit by its real cost. Stronger models use it faster.')}</p>` };
    const cx = chat.ctx?.id === chat.id ? chat.ctx : null, sh = chat.folders?.find(f => f.id === c.folder_id)?.shared;
    return { html: `<div class="v-sep"></div><div class="v-lbl">${esc(c.title)}</div><div class="v-quad">${[['shr', 'share', T('แชร์', 'Share')], ['pin', 'star', c.pinned ? T('เอาดาวออก', 'Unpin') : T('ติดดาว', 'Pin')], ['ren', 'pen', T('เปลี่ยนชื่อ', 'Rename')], ['mv', 'folder', T('ย้าย', 'Move')]].map(([k, i, l]) => `<button type="button" data-v="${k}">${vi(i)}${l}</button>`).join('')}</div>${cx ? it('cmp', 'activity', T('ความจำของแชตนี้', 'Chat memory'), `${kTok(cx.used)} / ${kTok(cx.max).replace('.0k', 'k')}`, `<b>${T('ย่อแชต', 'Compact')}</b>`) : ''}${it('ins', 'filetext', T('คำสั่งเฉพาะแชตนี้', 'Chat instructions'))}${it('con', 'plug', 'Connectors')}${sh ? it('tsh', 'users', c.team_shared ? T('ซ่อนจากทีม', 'Hide from team') : T('ให้ทีมเห็น', 'Show to team')) : ''}${it('cst', 'dash', T('แชตนี้ใช้ไปเท่าไร', 'Cost of this chat'))}${it('exp', 'download', T('ส่งออกแชต', 'Export chat'))}<div class="v-sep"></div>${it('arc', 'tray', T('เก็บเข้าคลัง', 'Archive'))}${it('del', 'trash', T('ลบ', 'Delete'), '', '', 'danger')}`, act: (v, a) => { shut(false); A[v]?.(c); } };
  }
  const trim = f => (...a) => { try { return f(...a); } catch (e) { setTimeout(() => { throw e; }); } }; // แสงเป็นของตกแต่ง: วาดพลาดต้องไม่ทำให้หน้าแชตหยุด แต่ยังรายงาน error ตามปกติ
  function scene() { // แชตว่าง = แสงแผ่เต็มจอ · มีข้อความ = แสงหดกลับเข้าช่องพิมพ์
    const c = app.querySelector('.chat.view'); if (!c || !F) return; const field = q('#vField'), now = chat.msgs.length || (window.kbg && root.classList.contains('has-kbg')) ? 'talk' : 'new', was = scn, shown = !q('.main', c)?.hidden; scn = now; c.dataset.scene = now;
    if (now === 'new') { if (!shown) return; field.classList.remove('off'); Glass.mood('clear'); requestAnimationFrame(() => { if (!F || !field.isConnected) return; F.lay(); F.to(1, was === 'new' ? .01 : 1.15); }); document.fonts?.ready?.then(() => { if (scn === 'new') F?.lay(); }); setTimeout(probe, 1500, 'start'); }
    else { if (was === 'new' && !calm.matches) { F.to(0, 1); setTimeout(() => { if (scn === 'talk') Glass.mood('calm'); }, 640); } else { F.to(0, .01); field.classList.add('off'); Glass.mood('calm'); } }
    R?.size(); under();
  }
  const work = b => R?.work(b), theme = () => { F?.theme(); G?.theme(); R?.wake(); R2?.wake(); };
  const dim = () => { G = null; Glass.mood('calm'); }; // ออกจากหน้าเริ่มของ Code หรือ Cloud ไปหน้าทำงาน: แก้วกลับเป็นแบบอ่านง่าย
  function pane(m) { // สลับ Chat / Code / Cloud ในหน้าเดียว: แสงของแชตดับเมื่อหน้าแชตซ่อนอยู่
    const c = q('.chat.view'); if (!c) return; c.dataset.mode = m; if (m === 'chat') { G = null; if (F && scn) { scn = ''; scene(); } return; }
    if (F) { F.to(0, .01); q('#vField')?.classList.add('off'); } if (!G) Glass.mood('calm');
  }
  // แสงที่ขอบช่องพิมพ์ของหน้าอื่น (Code, Cloud): เรียกครั้งเดียวหลังวาดฟอร์ม แล้วสั่ง .work(กำลังทำงาน)
  function rim(form, pw = () => .5) { form.insertAdjacentHTML('afterbegin', '<canvas class="v-rim" aria-hidden="true"></canvas>'); return R2 = rimLight(q('.v-rim', form), form, { look: FIELD, power: pw, left, on: () => form.isConnected }); }
  // ภาพย่อของงานที่ยังไม่มีภาพ: โครงเดียวกับโฮโลแกรม วาดนิ่งด้วยจุดไฟ
  function thumb(cv, k = 'web') {
    const W = cv.clientWidth || 140, H = cv.clientHeight || 88, d = Math.min(3, devicePixelRatio || 1), g = cv.getContext('2d'), l = LOOK(), u = H * .74 / 32, x0 = (W - 32 * u) / 2, y0 = H * .13; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    for (const [x, y, w, h] of FIG[k] || FIG.web) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const t = clamp(1 - (i + j) / 64 + (hash(i, j) - .5) * .3); g.fillStyle = rgba(ramp(l.stops, .16 + t * .78), 1); g.fillRect(x0 + i * u, y0 + j * u, u * .8, u * .8); }
  }
  const since = t => { const m = Math.max(0, (Date.now() - t) / 6e4), n = Math.floor(m / 1440); return m < 2 ? T('เมื่อกี้', 'Just now') : m < 60 ? T(`${Math.round(m)} นาทีก่อน`, `${Math.round(m)} min ago`) : m < 1440 ? T(`${Math.round(m / 60)} ชม. ก่อน`, `${Math.round(m / 60)} h ago`) : n < 2 ? T('เมื่อวาน', 'Yesterday') : n < 7 ? T(`${n} วันก่อน`, `${n} days ago`) : new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short', ...(n > 300 ? { year: 'numeric' } : {}) }); };
  const pickRow = (icon, label, value, attr = '') => `<button type="button" class="v-pickl" ${attr} aria-haspopup="menu">${vi(icon, 18)}<span>${label ? label + ' ' : ''}<b>${value}</b></span>${vi('down', 16)}</button>`;
  // โลโก้และข้อความในแคปซูลบน
  const pickFace = (m, lvl) => { const on = typeof laneOf === 'function' && m?.id !== 'auto' ? laneOf(m) : ''; return { mdl: `${vlogo(m?.id === 'auto' ? 'auto' : m?.name)}<span class="nm">${esc(m?.id === 'auto' ? T('อัตโนมัติ', 'Auto') : wide() ? m?.name || '' : short(m?.name || ''))}</span>${on ? `<i class="v-lnon" role="img" aria-label="${LANES.find(l => l[0] === on)[1]}">${vi(on === 'fast' ? 'bolt' : 'open', 14)}</i>` : ''}`, eff: `${chip9(RANK[lvl] ?? 0)}<span class="effn">${effName(lvl)}</span>` }; };

  // ── ทุกหน้า ──
  function after() { // หน้าวาดใหม่: เริ่มดูแผ่นแก้วใหม่ และบอกโครงว่ามีแถบซ้ายหรือแคปซูลบนไหม
    if (!document.body) return; const n = q('.v-nav'), h = q('.v-head'); app?.classList.toggle('v-in', !!n); app?.classList.toggle('v-out', !n && !!h); me && qa('.v-ring:empty, .v-ring:not([aria-label*="%"])').forEach(b => { b.innerHTML = PLATE() + ringHTML(); b.classList.toggle('low', left() <= .2); b.setAttribute('aria-label', T(`ลิมิตเหลือ ${pct(left())}`, `Limit left ${pct(left())}`)); }); Glass.start(); if (!q('.chat.view')) { F = R = G = R2 = null; scn = ''; Glass.mood('calm'); }
    if (me && q('.v-nav [data-work]')) (typeof Work === 'object' ? Promise.resolve() : loadOnce('/work.js')).then(() => Work.start()).catch(() => {}); // งานของคุณ (work.js)
  }
  // แสงของหน้าอื่น (หน้าแรก เข้าสู่ระบบ): host = กล่องที่มี canvas 2 ใบ · src = ชิ้นที่แสงออกมา · quiet = ข้อความที่ต้องเว้นไฟ
  function glow(host, src, quiet = [], pow = .5) {
    host.innerHTML = '<canvas></canvas><canvas></canvas>'; const box = (r, rad, m) => { const s = host.getBoundingClientRect(); return { x: r.x - s.x, y: r.y - s.y, w: r.width, h: r.height, r: rad, ...m }; };
    const f = lightField(host, { src: () => box(src.getBoundingClientRect(), parseFloat(getComputedStyle(src).borderTopLeftRadius) || 29), look: FIELD, power: () => typeof pow === 'function' ? pow() : pow, settled: () => {}, quiet: () => quiet.filter(x => x?.isConnected).map(x => box(x.getBoundingClientRect(), 30, { pad: 4, soft: 84 })) }); G = f; Glass.mood('clear'); f.lay(); f.to(1, 1.2); document.fonts?.ready?.then(() => { if (host.isConnected) f.lay(); }); const to = f.to, p = q(':scope > .v-plate', src); f.to = (v, s) => { to(v, s); Glass.mood(v ? 'clear' : 'calm'); if (p?.isConnected) Glass.over(p, !v); }; return f; // ไฟดับ = กำลังอ่าน: แก้วทุกแผ่นฝ้าขึ้น แถบที่ไฟออกมาทึบขึ้นด้วย
  }
  // โลโก้โฮโลแกรมในหน้าอื่น
  const holo = (cv, k, o = {}) => { const h = hologram(cv, { look: LOOK, mode, power: () => o.power ?? .62, get y() { return o.y ?? 90; }, get size() { return o.size ?? 120; }, eyes: o.eyes }); h.show(k); h.open(o.from ?? o.y ?? 90); return h; };
  new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
  for (const m of [reduce, clearless]) m.addEventListener?.('change', tier);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) R?.wake(); });
  addEventListener('DOMContentLoaded', () => { Glass.start(); tier(); }); tier();
  let rw = innerWidth; addEventListener('resize', () => { if ((rw >= 900) !== wide() && q('#mdl') && typeof modelUI === 'function') modelUI(); rw = innerWidth; });
  return { on: true, vendor: vendorKey, open, close: shut, menu, menuHTML, picker, ring, drawRing, ringHTML: () => { queueMicrotask(after); return PLATE() + ringHTML(); }, redo, account, nav, head, chat: chatUI, scene: trim(scene), work: trim(work), pane: trim(pane), rim, scan: () => Glass.scan(), thumb, since, pickRow, after, glow, dim, holo, tier, pickFace, logo, icon: vi, chip9, pips, gauge, bar, item: it, link: lk, seg: segHTML, vlogo, short, maker, meter: meterHTML, plate: PLATE, wake: v => { F?.wake(v); G?.wake(v); }, get wide() { return wide(); }, RANK };
})();
