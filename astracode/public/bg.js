// พื้นหลังแชต: ฉากเคลื่อนไหว 10 แบบ · รูปของผู้ใช้
// ตั้งในหน้าบัญชี → เก็บในบัญชี (me.bg) ใช้ได้ทั้งเว็บและแอปบนคอม · แคชใน localStorage ให้ขึ้นทันทีก่อนโหลดข้อมูลบัญชี
// ฉากวาดด้วย canvas 2D (ไม่มีไลบรารี): ≤30fps, หยุดเมื่อแท็บซ่อน, ผู้ใช้ตั้ง "ลดการเคลื่อนไหว" = ภาพนิ่งเฟรมเดียว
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

  function clear() { cancelAnimationFrame(raf); raf = 0; draw = null; if (onSize) removeEventListener('resize', onSize); onSize = null; layer?.remove(); layer = cv = null; document.documentElement.classList.remove('has-kbg'); }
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

  // ---------- ฉาก (canvas 2D ไม่มีไลบรารี) · S = { W, H, d } ขนาดผืนผ้าใบและตัวคูณความคมชัด อ่านใหม่ทุกเฟรมเพราะหน้าต่างย่อขยายได้ ----------
  function scene(id, c, S) {
    const rnd = (a, b) => a + Math.random() * (b - a), TAU = 6.283, sin = Math.sin, cos = Math.cos;
    const lin = (y1, cols) => { const g = c.createLinearGradient(0, 0, 0, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; };
    const ground = cols => { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = lin(S.H, cols); c.fillRect(0, 0, S.W, S.H); };
    const glow = (x, y, r, hex, a = '55') => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hex + a); g.addColorStop(1, hex + '00'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    let t = 0;

    if (id === 'aurora') { // ม่านแสงเหนือ: แถบแสงแนวตั้งไหวช้า ๆ เหนือฟ้ามีดาว
      const cur = [{ h: '#3cf0a0', y: .56, a: 1.1, s: .7 }, { h: '#22d3ee', y: .47, a: 1.7, s: -.5 }, { h: '#8b7bff', y: .40, a: 2.3, s: .4 }];
      const st = many(90, () => ({ x: rnd(0, 1), y: rnd(0, .8), r: rnd(.4, 1.2), p: rnd(0, TAU) }));
      return dt => {
        const { W, H, d } = S; t += dt * .0003; ground(['#02040c', '#061022', '#03060e']);
        c.fillStyle = '#fff'; for (const s of st) { c.globalAlpha = .25 + .35 * sin(t * 6 + s.p); c.beginPath(); c.arc(s.x * W, s.y * H, s.r * d, 0, TAU); c.fill(); }
        c.globalCompositeOperation = 'lighter'; const w = Math.max(4 * d, W / 120);
        for (const k of cur) {
          const g = c.createLinearGradient(0, 0, 0, -1); g.addColorStop(0, k.h + '00'); g.addColorStop(.1, k.h + 'ff'); g.addColorStop(.45, k.h + '55'); g.addColorStop(1, k.h + '00'); c.fillStyle = g;
          for (let x = 0; x < W; x += w) {
            const u = x / W, yb = H * (k.y + .07 * sin(u * 3 * k.a + t * k.s * 2) + .04 * sin(u * 7.3 - t * k.s * 3 + k.a)), hh = H * (.26 + .12 * sin(u * 5 * k.a + t * 1.3 + k.a * 2));
            c.globalAlpha = .16 + .34 * (.5 + .5 * sin(u * 40 * k.a + t * 4 * k.s)) * (.6 + .4 * sin(u * 2.1 + t + k.a));
            c.setTransform(1, 0, 0, hh, x, yb); c.fillRect(0, -1, w, 1); // ไล่สีหน่วยเดียว ยืดตามความสูงของแถบ
          }
        }
        c.setTransform(1, 0, 0, 1, 0, 0);
      };
    }
    if (id === 'dusk') { // พระอาทิตย์ตก: เมฆลอย ทิวเขาสามชั้นเลื่อนคนละความเร็ว
      const cl = many(6, i => ({ x: rnd(0, 1), y: .16 + i * .07, w: rnd(.25, .5), v: rnd(.006, .016) }));
      const hills = [['#4a1f4d', .70, 1], ['#27123a', .79, 1.8], ['#0d0716', .88, 3]];
      return dt => {
        const { W, H, d } = S, m = Math.min(W, H); t += dt * .0002; ground(['#140b2e', '#3a1b52', '#8a3358', '#e0704a', '#f4b860']);
        const sy = H * (.66 + .012 * sin(t * 1.5)); glow(W * .5, sy, m * .75, '#ffcf8a', '88'); c.fillStyle = '#ffe6b8'; c.globalAlpha = .92; c.beginPath(); c.arc(W * .5, sy, m * .11, 0, TAU); c.fill();
        c.fillStyle = '#ffb99a';
        for (const k of cl) { k.x = (k.x + k.v * dt * .0002 * 5 + 1.6) % 1.6; c.globalAlpha = .13; c.beginPath(); c.ellipse((k.x - .3) * W, k.y * H, k.w * W * .5, 5 * d + k.w * 10 * d, 0, 0, TAU); c.fill(); }
        c.globalAlpha = 1;
        for (const [col, by, sp] of hills) {
          c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
          for (let i = 0; i <= 60; i++) { const u = i / 60, q = u * 6 + t * sp * .35 + by * 20; c.lineTo(u * W, H * (by + .035 * sin(q) + .02 * sin(q * 2.3 + 1) + .008 * sin(q * 5.1))); }
          c.lineTo(W, H); c.fill();
        }
      };
    }
    if (id === 'ocean') { // ใต้น้ำ: ลำแสงส่องจากผิวน้ำ ฟองอากาศลอยขึ้น
      const rays = many(7, i => ({ a: -.5 + i * .17 + rnd(-.04, .04), w: rnd(.03, .07), s: rnd(.5, 1.3), p: rnd(0, TAU) }));
      const bub = many(42, () => ({ x: rnd(0, 1), y: rnd(0, 1), r: rnd(1.2, 4.5), v: rnd(.015, .05), p: rnd(0, TAU) }));
      return dt => {
        const { W, H, d } = S; t += dt * .0004; ground(['#0a5c86', '#04315a', '#020d22']);
        c.globalCompositeOperation = 'lighter'; c.fillStyle = lin(H, ['#8fe0ff3a', '#8fe0ff10', '#8fe0ff00']);
        for (const r of rays) { const a = r.a + .06 * sin(t * r.s + r.p), ax = W * .5, ay = -H * .25, L = H * 1.5; c.globalAlpha = .45 + .4 * sin(t * r.s * 1.7 + r.p); c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + Math.tan(a - r.w) * L, ay + L); c.lineTo(ax + Math.tan(a + r.w) * L, ay + L); c.fill(); }
        c.globalAlpha = 1; glow(W * .5, -H * .1, Math.max(W, H) * .6, '#7fd8ff', '40');
        c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#d6f4ff'; c.fillStyle = '#ffffff'; c.lineWidth = d;
        for (const b of bub) {
          b.y -= b.v * dt * .001; if (b.y < -.05) { b.y = 1.05; b.x = rnd(0, 1); }
          const x = (b.x + .012 * sin(t * 3 + b.p)) * W, y = b.y * H, r = b.r * d;
          c.globalAlpha = .32; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.globalAlpha = .5; c.beginPath(); c.arc(x - r * .35, y - r * .35, r * .22, 0, TAU); c.fill();
        }
      };
    }
    if (id === 'forest') { // ป่ากลางคืน: ลำต้นเป็นเงา หมอกลอย หิ่งห้อยกะพริบ
      const tr = many(7, i => ({ x: (i + rnd(.15, .85)) / 7, w: i % 2 ? rnd(.05, .09) : rnd(.018, .035), a: i % 2 ? .9 : .4, l: rnd(-.03, .03) }));
      const ff = many(46, () => ({ x: rnd(0, 1), y: rnd(.15, 1), a: rnd(0, TAU), s: rnd(.6, 1.6), p: rnd(0, TAU), r: rnd(1, 2.2) }));
      return dt => {
        const { W, H, d } = S, M = Math.max(W, H); t += dt * .0004; ground(['#041a10', '#0a2a1a', '#020c07']);
        glow(W * (.3 + .1 * sin(t * .5)), H * .75, M * .55, '#3ccf8e', '2e'); glow(W * (.75 + .08 * cos(t * .4)), H * .5, M * .45, '#7ad6a0', '1c');
        c.fillStyle = '#010604'; for (const k of tr) { const x = k.x * W, w = k.w * W; c.globalAlpha = k.a; c.beginPath(); c.moveTo(x + k.l * W, 0); c.lineTo(x + k.l * W + w * .7, 0); c.lineTo(x + w * 1.15, H); c.lineTo(x - w * .15, H); c.fill(); }
        c.globalAlpha = 1; c.fillStyle = lin(H * .3, ['#010604ee', '#01060400']); c.fillRect(0, 0, W, H * .3); glow(W * .5, H * 1.05, M * .6, '#8fe6b0', '26'); // เงาเรือนยอด + หมอกติดพื้น
        c.globalCompositeOperation = 'lighter';
        for (const f of ff) {
          f.a += rnd(-.25, .25); f.x += cos(f.a) * dt * .000012 * f.s; f.y += sin(f.a) * dt * .000012 * f.s; if (f.x < 0 || f.x > 1 || f.y < .1 || f.y > 1) { f.x = rnd(0, 1); f.y = rnd(.15, 1); }
          const k = Math.max(0, sin(t * 2.2 * f.s + f.p)) ** 3; if (k < .03) continue;
          c.globalAlpha = k; glow(f.x * W, f.y * H, f.r * 9 * d, '#e4ff7a', 'aa'); c.fillStyle = '#f8ffd0'; c.beginPath(); c.arc(f.x * W, f.y * H, f.r * d, 0, TAU); c.fill();
        }
      };
    }
    if (id === 'ember') { // ถ่านไฟ: ประกายไฟลอยขึ้นจากแสงร้อนด้านล่าง
      const sp = many(90, () => ({ x: rnd(0, 1), y: rnd(0, 1.1), v: rnd(.03, .1), p: rnd(0, TAU), r: rnd(1, 2.6) }));
      return dt => {
        const { W, H, d } = S, M = Math.max(W, H); t += dt * .0005; ground(['#070304', '#170706', '#3a1006']);
        c.globalCompositeOperation = 'lighter'; glow(W * .5, H * 1.08, M * .8, '#ff5a1f', '70'); glow(W * (.3 + .1 * sin(t)), H * 1.02, M * .4, '#ffb347', '38');
        c.lineCap = 'round';
        for (const s of sp) {
          s.y -= s.v * dt * .001; if (s.y < -.05) { s.y = 1.05; s.x = rnd(0, 1); }
          const dx = .02 * sin(t * 2.4 + s.p + s.y * 6), x = (s.x + dx) * W, y = s.y * H, up = s.v * H * .22;
          c.globalAlpha = Math.min(1, s.y * 1.3) * (.55 + .45 * sin(t * 9 + s.p)); c.strokeStyle = s.y > .66 ? '#ffd27a' : s.y > .33 ? '#ff9a3c' : '#ff5a2a'; c.lineWidth = s.r * d;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x - .02 * cos(t * 2.4 + s.p + s.y * 6) * W * .15, y + up); c.stroke();
        }
      };
    }
    if (id === 'paper') { // กระดาษสว่าง: สีพาสเทลลอยช้า ๆ ใต้เส้นชั้นความสูง
      const bl = [['#ffc9a8', .25, .3, 1], ['#a8d4ff', .75, .45, -.8], ['#b9ecd0', .5, .8, .6]];
      return dt => {
        const { W, H, d } = S, M = Math.max(W, H); t += dt * .0002; ground(['#f8f7f3', '#eceae4']);
        for (const [h, x, y, s] of bl) glow(W * (x + .12 * sin(t * s)), H * (y + .1 * cos(t * s * 1.3)), M * .5, h, '99');
        const n = 20; c.lineWidth = d;
        for (let j = 0; j < n; j++) {
          c.strokeStyle = j % 5 === 2 ? '#c96f4a' : '#5b6b8c'; c.globalAlpha = j % 5 === 2 ? .4 : .24; c.beginPath();
          for (let i = 0; i <= 64; i++) { const u = i / 64, y = H * (j + .5) / n + (sin(u * 4 + t * 2 + j * .5) * 16 + sin(u * 1.7 - t * 1.2 + j * .9) * 28) * d; i ? c.lineTo(u * W, y) : c.moveTo(0, y); }
          c.stroke();
        }
      };
    }
    if (id === 'stars') { // อวกาศ: ดาวพุ่งเข้าหาเป็นเส้น ผ่านกลุ่มหมอกสี
      const st = many(380, () => ({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(.05, 1), c: ['#9fe8ff', '#b9b5ff', '#ffb3dd'][Math.random() * 3 | 0], px: null, py: 0 }));
      return dt => {
        const { W, H, d } = S, M = Math.max(W, H); t += dt * .0002; ground(['#02030a', '#05061a', '#02030a']);
        c.globalCompositeOperation = 'lighter'; glow(W * (.3 + .08 * sin(t)), H * (.35 + .06 * cos(t * .8)), M * .6, '#6b6ff5', '30'); glow(W * (.72 + .06 * cos(t * .7)), H * (.68 + .08 * sin(t * .6)), M * .5, '#e0509f', '22');
        c.lineCap = 'round';
        for (const s of st) {
          s.z -= dt * .00007; if (s.z <= .02) { s.z = 1; s.x = rnd(-1, 1); s.y = rnd(-1, 1); s.px = null; }
          const k = .5 / s.z, x = W / 2 + s.x * W * k * .5, y = H / 2 + s.y * H * k * .5;
          if (x < 0 || x > W || y < 0 || y > H) { s.z = 1; s.px = null; continue; }
          c.globalAlpha = Math.min(1, (1 - s.z) * 1.4); c.strokeStyle = s.z < .35 ? s.c : '#fff'; c.lineWidth = Math.max(.6, (1 - s.z) * 2.2) * d;
          c.beginPath(); c.moveTo(s.px ?? x, s.px == null ? y : s.py); c.lineTo(x + .01, y); c.stroke(); s.px = x; s.py = y;
        }
      };
    }
    if (id === 'waves') { // คลื่นแสง: ริบบิ้นเส้นขนานสามผืนบิดตัวช้า ๆ
      const rb = [['#14b8d9', '#6b6ff5', .34, 1, 0], ['#6b6ff5', '#e0509f', .55, -.8, 2], ['#e0509f', '#f3b45a', .74, .6, 4]];
      return dt => {
        const { W, H, d } = S; t += dt * .0003; ground(['#05060f', '#0b0a20', '#05060f']); c.globalCompositeOperation = 'lighter'; c.lineWidth = 1.3 * d;
        for (const [a, b, by, sp, ph] of rb) {
          const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, a); g.addColorStop(1, b); c.strokeStyle = g; c.globalAlpha = .5;
          for (let j = -10; j <= 10; j++) {
            c.beginPath();
            for (let i = 0; i <= 72; i++) { const u = i / 72, y = H * (by + .15 * sin(u * 2.4 + t * sp + ph) * cos(u * 1.3 - t * .4 * sp)) + j * H * .014 * (.25 + .75 * Math.abs(sin(u * 3.1 + t * .7 * sp + ph))); i ? c.lineTo(u * W, y) : c.moveTo(0, y); }
            c.stroke();
          }
        }
      };
    }
    if (id === 'shapes') { // รูปทรงลอย: โครงลวดหลายเหลี่ยมหมุนและลอยขึ้นลง
      const phi = (1 + Math.sqrt(5)) / 2;
      const ico = [[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]];
      const edges = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) { const q = Math.hypot(...ico[i].map((v, k) => v - ico[j][k])); if (Math.abs(q - 2) < .01) edges.push([i, j]); }
      const oct = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], oe = [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5]];
      const cube = many(8, i => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]), ce = []; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) ce.push([i, i | b]);
      const bodies = [{ v: ico, e: edges, x: .26, y: .34, s: .15, c: '#8b8fff', sp: 1 }, { v: oct, e: oe, x: .76, y: .6, s: .2, c: '#22d3ee', sp: -.7 }, { v: ico, e: edges, x: .64, y: .18, s: .065, c: '#f06bb5', sp: 1.4 }, { v: cube, e: ce, x: .2, y: .78, s: .09, c: '#f3b45a', sp: -1.1 }, { v: oct, e: oe, x: .9, y: .2, s: .05, c: '#8b8fff', sp: 1.8 }];
      return dt => {
        const { W, H, d } = S, M = Math.max(W, H); t += dt * .00025; ground(['#04040c', '#0a0a1c', '#04040c']); glow(W * .3, H * .35, M * .5, '#6b6ff5', '22'); glow(W * .75, H * .65, M * .45, '#14b8d9', '1a');
        c.lineWidth = 1.2 * d;
        for (const b of bodies) {
          const a = t * b.sp, ca = cos(a), sa = sin(a), cb = cos(a * .7), sb = sin(a * .7), R = Math.min(W, H) * b.s, cx = W * (b.x + .03 * sin(t * .9 + b.y * 7)), cy = H * (b.y + .03 * sin(t * 1.6 + b.x * 9));
          const P = b.v.map(([x, y, z]) => { const x1 = x * ca - z * sa, z1 = x * sa + z * ca, y1 = y * cb - z1 * sb, z2 = y * sb + z1 * cb, p = 3 / (3 + z2 * .5); return [cx + x1 * R * p, cy + y1 * R * p, z2]; });
          c.strokeStyle = c.fillStyle = b.c;
          for (const [i, j] of b.e) { c.globalAlpha = .3 + .3 * ((P[i][2] + P[j][2]) / 4 + .5); c.beginPath(); c.moveTo(P[i][0], P[i][1]); c.lineTo(P[j][0], P[j][1]); c.stroke(); }
          for (const p of P) { c.globalAlpha = .5 + .25 * p[2] / 2; c.beginPath(); c.arc(p[0], p[1], 2 * d, 0, TAU); c.fill(); }
        }
      };
    }
    // mesh · ไล่สีนุ่ม: ก้อนสีลอยทับกัน
    const B = ['#14b8d9', '#6b6ff5', '#e0509f', '#3c1d6b', '#f3b45a'].map((k, i) => ({ c: k, a: rnd(0, 6), r: rnd(.35, .6), sp: rnd(.6, 1.2) * (i % 2 ? 1 : -1) }));
    return dt => {
      const { W, H } = S; t += dt * .0001; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = '#05050a'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
      for (const b of B) glow(W * (.5 + cos(t * b.sp + b.a) * .32), H * (.5 + sin(t * b.sp * 1.3 + b.a) * .3), Math.max(W, H) * b.r, b.c, '55');
    };
  }

  function start(id) {
    const ctx = cv.getContext('2d'), S = { W: 0, H: 0, d: 1 };
    onSize = () => { S.d = Math.min(1.5, devicePixelRatio || 1); S.W = cv.width = Math.round(innerWidth * S.d); S.H = cv.height = Math.round(innerHeight * S.d); cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; };
    onSize(); addEventListener('resize', onSize); draw = scene(id, ctx, S);
    const loop = ts => { raf = requestAnimationFrame(loop); if (document.hidden || ts - last < 33) return; const dt = Math.min(100, ts - (last || ts)); last = ts; draw?.(dt); };
    if (still) { for (let i = 0; i < 60; i++) draw(33); } else raf = requestAnimationFrame(loop);
  }
  // ภาพนิ่งของฉาก (ตัวอย่างในหน้าบัญชี): วาดล่วงหน้า 90 เฟรมให้อนุภาคกระจายตัวก่อน
  function thumb(id, w = 220, h = 140) { const k = document.createElement('canvas'); k.width = w; k.height = h; const f = scene(id, k.getContext('2d'), { W: w, H: h, d: Math.max(.5, w / 900) }); for (let i = 0; i < 90; i++) f(33); return k.toDataURL('image/jpeg', .8); }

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
