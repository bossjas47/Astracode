// จุดไฟของ Kyber: ภาพชุดเดียวที่ใช้ทั้งเว็บ · โหลดก่อน app.js ทุกหน้า · ทุกอย่างอยู่ใน DOTS ไม่มีตัวแปรอื่นหลุดออกไป
//   dial(host, opt)    แถบลากเลือกระดับความคิด (role=slider ลาก แตะ ปุ่มลูกศร)
//   strip(canvas)      แถบไฟไหลตอน AI ทำงาน     pet(canvas)   มาสคอตผลึก 7 อารมณ์
//   mount(el)          เริ่ม <canvas data-dots="pet|strip"> ที่เพิ่งวางลงหน้า · mood(canvas, อารมณ์, ระดับ) เปลี่ยนท่า
//   face(id, สี, สถานะ) หน้า Dex เป็น SVG ที่ขยับตามสถานะ · css = สไตล์ของหน้า Dex (ใส่ใน shadow root หรือ <style> ของหน้าที่ใช้)
//   logo(สูง)          โลโก้ Kyber เป็น SVG คมทุกขนาด     logoDots(put, t) โลโก้ขนาดใหญ่ที่กะพริบตาได้
//   sprite() + stamp(id, สี) หน้านิ่งแบบอ้างถึงภาพชุดเดียว (แถวข้อความมีได้หลายสิบแถว) · วาง sprite() ไว้ใน root เดียวกันก่อน
// ลดการเคลื่อนไหวหรือเครื่องช้ามาก = ภาพนิ่ง · เครื่องสเปกต่ำ (data-lite) = ขยับช้าลงและไม่มีประกาย · อยู่นอกจอหรือถูกลบ = หยุดวาด
window.DOTS = (() => {
  const root = document.documentElement, calmQ = matchMedia('(prefers-reduced-motion: reduce)'), tiny = navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
  const still = () => calmQ.matches || tiny, lite = () => root.hasAttribute('data-lite');
  const RANK = { '': 0, minimal: .12, low: .24, medium: .46, on: .5, high: .68, xhigh: .86, max: 1 }; // พลังของแต่ละระดับ 0–1
  const STEP = { '': 0, minimal: 1, on: 3, low: 2, medium: 3, high: 4, xhigh: 5, max: 5 }; // ช่องบอกความเร็วและลิมิต 0–5
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const blend = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], clamp(t)))), mix = (a, b, t) => '#' + blend(hex(a), hex(b), t).map(v => v.toString(16).padStart(2, '0')).join('');
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`, hash = (c, r) => { const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453; return n - Math.floor(n); };
  const ramp = (stops, t) => { const n = stops.length - 1, x = clamp(t) * n, i = Math.min(n - 1, x | 0); return blend(stops[i], stops[i + 1], x - i); };

  // ---------- สีของไฟ: ส้มของ Kyber · ผู้ใช้ที่เลือก Accent เองใน Settings ได้ไฟสีนั้น ----------
  const EMBER = { light: ['#ffd0b8', '#f2844f', '#c3441e', '#74210a'], dark: ['#4f2617', '#c3441e', '#ff885d', '#ffe4d6'] }, looks = {};
  function look(el) {
    const d = root.dataset.theme === 'dark', own = root.dataset.accent || '', key = d + own;
    if (looks[key]) return looks[key];
    let s = d ? EMBER.dark : EMBER.light; const ac = own && getComputedStyle(el).getPropertyValue('--accent').trim().toLowerCase();
    if (/^#[\da-f]{6}$/.test(ac) && ac !== s[2] && ac !== s[1]) s = d ? [mix(ac, '#000000', .66), mix(ac, '#000000', .28), ac, mix(ac, '#ffffff', .78)] : [mix(ac, '#ffffff', .74), mix(ac, '#ffffff', .34), ac, mix(ac, '#000000', .46)];
    return looks[key] = { stops: s.map(hex), off: d ? [64, 66, 62] : [221, 220, 213], knob: d ? '#2b2c29' : '#ffffff', track: d ? '#1a1b19' : '#f3f2ec', line: d ? 'rgba(255,255,255,.13)' : 'rgba(25,26,24,.13)', shade: d ? 'rgba(0,0,0,.6)' : 'rgba(40,30,20,.28)' };
  }
  // วาดซ้ำไม่เกิน fps · หยุดเองเมื่ออยู่นอกจอหรือ canvas ถูกถอดออก · คืนฟังก์ชันสั่งวาดใหม่
  function player(cv, paint, fps, slow) {
    let raf = 0, last = -Infinity, seen = true; // -Infinity = วาดทันทีเสมอ (เดิมหน้าที่เปิดเร็วกว่า 0.1 วิ ในโหมดลดการเคลื่อนไหวไม่ได้วาดเลย)
    const tick = ms => { raf = 0; if (!cv.isConnected) return; if (ms - last >= 1000 / (lite() ? slow : fps) - 3) { last = ms; paint(still() ? 1000 : ms); } if (seen && !still()) raf = requestAnimationFrame(tick); };
    const go = () => { last = -Infinity; if (!raf) raf = requestAnimationFrame(tick); };
    new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) go(); }).observe(cv); new ResizeObserver(go).observe(cv); go(); return go;
  }

  // ---------- แถบเลือกระดับ: ช่องไฟ 4 แถว ยิ่งระดับสูงยิ่งแน่นและเข้ม · ระดับบนสุดมีประกาย ----------
  const PITCH = 5, CELL = 3.5, ROWS = 4;
  const CORE = [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1], [0, -2], [2, 0], [0, 2], [-2, 0], [1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]];
  function dial(host, { levels, value, onInput, power }) { // onInput(ระดับ, ผู้ใช้เป็นคนเลื่อน)
    const cv = host.querySelector('canvas'), g = cv.getContext('2d'), sp = [], lit = [], n = levels.length;
    let W = 0, H = 0, C = 0, ox = 0, oy = 0, k0 = 0, k1 = 0, vel = 0, drag = false, held = null, raf = 0, last = 0, seen = true, near = Math.max(0, levels.indexOf(value));
    const at = i => n < 2 ? .5 : i / (n - 1), rank = i => power ? power(i) : RANK[levels[i]] ?? 0, top = () => n > 2 && near === n - 1; let pos = at(near), pow = 0;
    const cell = (c, r, col, a) => { g.fillStyle = rgba(col, a); g.fillRect(ox + c * PITCH + (PITCH - CELL) / 2, oy + r * PITCH + (PITCH - CELL) / 2, CELL, CELL); };
    const spark = x => { const up = Math.random() < .5 ? -1 : 1; if (sp.length < 90) sp.push({ x, y: oy + (up < 0 ? -2 : ROWS * PITCH + 2), vx: (Math.random() - .5) * 26, vy: up * (14 + Math.random() * 44), t: 0, life: .55 + Math.random() * .95 }); };
    const burst = k => { if (!still() && !lite()) for (let i = 0; i < k; i++) spark(lerp(k0, k1, pos) + (Math.random() - .5) * 46); };
    function size() {
      const r = cv.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); if (!r.width) return;
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
      C = Math.floor((W - 48) / PITCH); ox = (W - C * PITCH) / 2; oy = H / 2 - ROWS * PITCH / 2; k0 = ox + 12; k1 = ox + C * PITCH - 12; wake();
    }
    function draw(dt, now) {
      const { stops, off, knob, track, line, shade } = look(cv), kx = lerp(k0, k1, pos), hot = clamp(pow), calm = still(); let busy = false;
      g.clearRect(0, 0, W, H);
      if (hot > .05) { const R = 24 + 48 * hot, gl = g.createRadialGradient(kx, H / 2, 6, kx, H / 2, R), c = ramp(stops, .55); gl.addColorStop(0, rgba(c, .5 * hot)); gl.addColorStop(.45, rgba(c, .2 * hot)); gl.addColorStop(1, rgba(c, 0)); g.fillStyle = gl; g.fillRect(kx - R, H / 2 - R, R * 2, R * 2);
        g.globalCompositeOperation = 'destination-out'; [[0, 40], [W, W - 40]].forEach(([a, b]) => { const m = g.createLinearGradient(a, 0, b, 0); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(Math.min(a, b), 0, 40, H); }); g.globalCompositeOperation = 'source-over'; } // แสงกว้างกว่าที่ว่างข้างราง: ให้จางหมดก่อนถึงขอบ canvas ไม่งั้นปุ่มที่สุดรางมีเส้นตัดตั้งฉาก
      g.beginPath(); g.roundRect(ox - 5, oy - 5, C * PITCH + 10, ROWS * PITCH + 10, 15); g.fillStyle = track; g.fill(); g.lineWidth = 1; g.strokeStyle = line; g.stroke();
      const floor = clamp((hot - .3) / .5), knobC = (kx - ox) / PITCH;
      for (let c = 0; c < C; c++) for (let r = 0; r < ROWS; r++) {
        if ((c === 0 || c === C - 1) && (r === 0 || r === ROWS - 1)) continue; // มุมมน
        const i = c * ROWS + r, f = clamp((c + .5) / Math.max(1, knobC)), on = hot > .04 && c + .5 < knobC && hash(c, r) < lerp(floor, 1, f ** 1.7) * clamp(hot * 3.2) ? 1 : 0;
        let a = lit[i] ?? 0; if (calm) a = on; else { a += (on - a) * Math.min(1, dt * (on ? 9 : 14)); if (Math.abs(on - a) > .01) busy = true; if (on && hot > .4 && Math.random() < .0016 * hot) a = .15; } lit[i] = a;
        if (a < .99) cell(c, r, off, .9 * (1 - a));
        if (a > .01) cell(c, r, ramp(stops, .14 + .72 * f * (.45 + .55 * hot) + (hash(r + 9, c) - .5) * .22 + (calm ? 0 : Math.sin(c * .33 - now * (2 + 4 * hot)) * .1 * hot)), a);
      }
      for (let i = sp.length - 1; i >= 0; i--) { const s = sp[i]; s.t += dt; if (s.t > s.life) { sp.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.vy *= 1 - 1.1 * dt; const p = s.t / s.life; cell(Math.round((s.x - ox) / PITCH), Math.round((s.y - oy) / PITCH), ramp(stops, .8 - .5 * p), (1 - p) ** 1.2); }
      const R = held ? 18.5 : 17; g.save(); g.shadowColor = shade; g.shadowBlur = 10; g.shadowOffsetY = 2; g.beginPath(); g.arc(kx, H / 2, R, 0, 7); g.fillStyle = knob; g.fill(); g.restore();
      g.lineWidth = 1.4; g.strokeStyle = hot > .04 ? rgba(ramp(stops, .62), .35 + .6 * hot) : line; g.beginPath(); g.arc(kx, H / 2, R - .6, 0, 7); g.stroke();
      const dots = Math.round(lerp(1, 21, hot)), beat = top() && !calm ? .82 + .18 * Math.sin(now * 5) : 1; // จุดกลางปุ่ม 1 → 21 จุดตามระดับ
      CORE.forEach(([x, y], i) => { g.fillStyle = i < dots && hot > .04 ? rgba(ramp(stops, .45 + .4 * hot * (1 - i / 30)), beat) : rgba(off, i < dots ? 1 : .55); g.fillRect(kx + x * 4.1 - 1.5, H / 2 + y * 4.1 - 1.5, 3, 3); });
      return busy || sp.length || (hot > .4 && !calm);
    }
    function tick(ms) {
      raf = 0; if (!cv.isConnected) return; const now = ms / 1000, dt = Math.min(.05, now - (last || now)) || .016, goal = drag ? pos : at(near), want = rank(near); let move = drag; last = now;
      if (still()) { pos = goal; pow = want; } else {
        if (!drag) { vel += ((goal - pos) * 260 - vel * 24) * dt; pos += vel * dt; if (Math.abs(goal - pos) > .0005 || Math.abs(vel) > .002) move = true; else { pos = goal; vel = 0; } }
        pow += (want - pow) * Math.min(1, dt * 7); if (Math.abs(want - pow) > .004) move = true;
        if (top() && !lite() && Math.random() < dt * 46) spark(lerp(ox, k1 + 14, Math.random() ** .6));
      }
      const more = draw(dt, now); if (seen && (more || move)) raf = requestAnimationFrame(tick); else last = 0;
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const say = () => { const b = host.parentElement?.querySelectorAll('.v-marks button')[near]; host.setAttribute('aria-valuenow', near); if (b) host.setAttribute('aria-valuetext', b.getAttribute('aria-label') || b.textContent.trim()); }; // โปรแกรมอ่านหน้าจออ่านค่าที่เลือก
    function set(i, user) {
      i = clamp(i, 0, n - 1);
      if (i !== near) { near = i; say(); burst(6 + 16 * rank(i)); if (user) try { navigator.vibrate?.(top() ? [10, 30, 16] : 8); } catch { /* ไม่มีตัวสั่น */ } onInput(levels[i], user); }
      wake();
    }
    const move = e => { const r = cv.getBoundingClientRect(); pos = clamp((e.clientX - r.left - k0) / (k1 - k0)); vel = 0; set(Math.round(pos * (n - 1)), true); };
    // นิ้ว: รอให้ลากตามแนวนอนหรือยกนิ้วก่อนค่อยเปลี่ยน (ปัดแผ่นเลือกขึ้นลงผ่านแถบนี้ต้องไม่เปลี่ยนระดับ) · เมาส์: เปลี่ยนทันที
    host.addEventListener('pointerdown', e => { if (e.button || held) return; held = { x: e.clientX, id: e.pointerId }; host.setPointerCapture(e.pointerId); host.classList.add('drag'); if (e.pointerType !== 'touch') { drag = true; move(e); } else wake(); });
    host.addEventListener('pointermove', e => { if (!held || held.id !== e.pointerId) return; if (!drag && Math.abs(e.clientX - held.x) > 3) drag = true; if (drag) move(e); });
    const end = e => { if (!held || held.id !== e.pointerId) return; if (!drag && e.type === 'pointerup') { move(e); } drag = false; held = null; host.classList.remove('drag'); wake(); };
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
    host.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : d ? near + d : null; if (j == null) return; e.preventDefault(); set(j, true); });
    new ResizeObserver(size).observe(cv); new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); }).observe(cv); say();
    return { set: v => set(levels.indexOf(v), true), wake };
  }
  // ไอคอนบนปุ่มเลือกระดับ: 9 จุด ติดตามระดับ · pips = 5 ช่องบอกความเร็วหรือลิมิตที่ใช้
  const FILL = [6, 7, 3, 8, 4, 0, 5, 1, 2], dotsOf = (n, on) => Array.from({ length: n }, (_, i) => `<i${on(i) ? ' class="on"' : ''}></i>`).join('');
  const mini = v => { const n = Math.round((RANK[v] ?? 0) * 9); return `<span class="d9" aria-hidden="true">${dotsOf(9, i => FILL.indexOf(i) < n)}</span>`; };
  const pips = (n, label) => `<span class="pips" role="img" aria-label="${label} ${n}/5">${dotsOf(5, i => i < n)}</span>`;
  const speed = v => Math.max(1, 5 - (STEP[v] ?? 0)), cost = v => Math.max(1, STEP[v] ?? 0);

  // ---------- แถบไฟตอนกำลังทำงาน: data-v = ระดับความคิด ยิ่งสูงยิ่งแน่น ----------
  function strip(cv) {
    const g = cv.getContext('2d');
    return player(cv, ms => {
      const d = Math.min(3, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, now = ms / 1000, { stops, off } = look(cv), p = Math.max(.12, RANK[cv.dataset.v] ?? .46), C = W / PITCH | 0; if (!W) return;
      if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      for (let c = 0; c < C; c++) for (let r = 0; r < 3; r++) { const w = .5 + .5 * Math.sin(c * .42 - now * (3 + 3 * p) + Math.sin(now * .9 + r) * .8), v = clamp(w * w * (.35 + .9 * p) - hash(c, r) * (1 - p) * .55); g.fillStyle = v > .06 ? rgba(ramp(stops, .15 + .75 * v), .35 + .65 * v) : rgba(off, .9); g.fillRect(c * PITCH + .75, r * PITCH + .75 + (H - 15) / 2, CELL, CELL); }
    }, 30, 12);
  }

  // ---------- มาสคอตผลึก: 24×24 ช่องไฟ · data-m = อารมณ์ (idle think work ask done sleep fail) · data-v = ระดับความคิด (ไฟในอกแรงตาม) ----------
  const P = { a: '#d8f5fe', b: '#b9ecf8', c: '#5fc3ea', d: '#8f9bff', e: '#4b4fe0', f: '#2a2a94', g: '#d9409a', h: '#7c1f7d', k: '#120f33', w: '#ffffff', r: '#ff9cc4', o: '#ff885d', y: '#ffe59a' };
  // ---------- โลโก้: หน้าผลึก 16×16 ช่องไฟ · แก้รูปหรือสีที่นี่ที่เดียว แล้วรัน node tools/icons.mjs (ไอคอนทุกไฟล์วาดจากชุดนี้) ----------
  // b c = ขอบซ้าย · G g = ขอบขวา · d = ตัว · k = ตาและปาก · r = แก้ม · y = แสงที่ฐาน
  const LOGO = '.......bG.......|......bbGG......|.....bcddGg.....|....bcddddGg....|...bcddddddGg...|..bcddddddddGg..|..bcddddddddgg..|..bcdkkddkkdgg..|..ccdkkddkkdgg..|..ccdkkddkkdgg..|..ccrddkkddrgg..|..ccddddddddgg..|..ccddddddddgg..|...cddyyyyddg...|...cdyyyyyydg...|....yyyyyyyy....'.split('|');
  const logoInk = (ch, x, y, glow) => ch === 'k' ? y === 7 && (x === 5 || x === 9) ? '#ffffff' : P.k : ch === 'r' ? '#ffa9cf' : ch === 'c' ? mix(glow ? '#6fd3f1' : '#4fc3e8', '#128fbd', (y - 2) / 12) : ch === 'g' ? mix('#e8559f', P.h, (y - 3) / 11) : ch === 'b' ? glow ? mix('#e2f8ff', '#a9e6f8', y / 7) : mix('#a6e6f7', '#6fd0ee', y / 7)
    : ch === 'G' ? glow ? mix('#ffc0e2', '#f07abf', y / 6) : mix('#ff9fce', '#ec62b1', y / 6) : ch === 'd' ? y > 10 ? mix('#bcc4ff', P.e, .55 + (y - 11) * .15) : mix('#bcc4ff', '#7f88fa', (y - 2) / 9) : mix(mix(glow ? '#fff0b8' : '#ffdf8a', '#ffb765', Math.abs(x - 7.5) / 4), '#ff7d5a', (15 - y) / 2); // glow = บนพื้นมืด ขอบบนสว่างกว่า
  let logoArt = ''; // จุดชิดกัน คมที่สูง 16 32 48 พิกเซล · กรอบ 12×16
  const logoPaths = () => logoArt ||= LOGO.map((row, y) => { let o = ''; for (let x = 2; x < 14; x++) { const c = row[x] === '.' ? '' : logoInk(row[x], x, y); if (!c) continue; let n = 1; while (x + n < 14 && row[x + n] !== '.' && logoInk(row[x + n], x + n, y) === c) n++; o += `<path fill="${c}" d="M${x} ${y}h${n}v1H${x}z"/>`; x += n - 1; } return o; }).join('');
  const logo = (h, cls = '') => `<svg class="klogo ${cls}" width="${h * .75}" height="${h}" viewBox="2 0 12 16" shape-rendering="crispEdges" aria-hidden="true">${logoPaths()}</svg>`;
  /** โลโก้ขนาดใหญ่ที่มีชีวิต: กะพริบตา และแสงที่ฐานวูบเบา ๆ */
  function logoDots(put, t, glow) {
    const shut = t % 4.2 > 4.05; LOGO.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; const lid = shut && ch === 'k' && y < 10; put(x, y, lid ? y === 8 ? P.k : logoInk('d', x, y) : ch === 'y' ? mix(logoInk(ch, x, y, glow), '#ffffff', .16 + .16 * Math.sin(t * 2.2 + x * .7)) : logoInk(ch, x, y, glow)); }));
  }
  function eyes(put, m, t, y) {
    const shut = m === 'sleep' || (['idle', 'think', 'ask'].includes(m) && t % 4.2 > 4.05), lx = m === 'think' ? Math.floor(t / .9) % 3 - 1 : 0;
    for (const x of [8, 14]) {
      const L = x === 8;
      if (m === 'fail') { for (const [i, j] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) put(x + i - (L ? 1 : 0), y + j, P.k); continue; }
      if (m === 'done') { const o = L ? -1 : 0; put(x + o, y + 1, P.k); put(x + o + 1, y, P.k); put(x + o + 2, y + 1, P.k); continue; }
      if (shut) { put(x, y + 1, P.k); put(x + 1, y + 1, P.k); put(x + (L ? -1 : 2), y + 1, P.k); continue; }
      const top = m === 'work' ? 1 : 0, up = m === 'think' ? -1 : 0;
      for (let j = top; j < 3; j++) for (let i = 0; i < 2; i++) put(x + i + lx, y + j + up, P.k);
      put(x + lx, y + top + up, P.w);
    }
  }
  function extras(put, m, t) {
    if (m === 'think') for (let i = 0; i < 3; i++) if (Math.floor(t * 2.4) % 4 > i) put(16 + i * 2, 1 - (i & 1), P.o);
    if (m === 'ask' && t % 1 < .65) for (const y of [0, 1, 2, 4]) { put(21, y, P.o); put(22, y, P.o); }
    if (m === 'sleep') { const s = t * .5 % 1, y = 3 - Math.round(s * 3), a = s < .85 ? 1 - s * .5 : 0; for (const [i, j] of [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]) put(19 + i, y + j, P.o, a); }
    if (m === 'done') for (let i = 0; i < 6; i++) { const s = (t * .8 + i / 6) % 1, ang = i * 1.05 + .4; put(Math.round(11.5 + Math.cos(ang) * (8 + s * 5)), Math.round(9 + Math.sin(ang) * (6 + s * 5)), P.o, 1 - s); }
  }
  function crystal(put, m, t, p, halo) {
    const slow = m === 'sleep', bob = slow ? 0 : m === 'done' ? -Math.round(Math.abs(Math.sin(t * 5)) * 2) : Math.round(Math.sin(t * (m === 'work' ? 7 : 2.4)) * .5 - .5), y0 = 2 + bob, dim = x => slow ? mix(x, '#777486', .45) : x;
    const fire = slow ? .1 : m === 'think' ? .45 + .55 * (.5 + .5 * Math.sin(t * (3 + 4 * p))) : .4 + .6 * p, step = m === 'work' ? Math.floor(t * 5) % 2 : -1;
    for (const [x, k] of [[7, 0], [14, 1]]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (!(j && i === (k ? 2 : 0))) put(x + i, 20 + j - (k === step ? 1 : 0), dim(k ? P.h : P.e)); // เท้า
    for (let r = 0; r < 19; r++) { // ตัวผลึก 3 หน้า: ฟ้า ม่วงน้ำเงิน ชมพู (สีเดียวกับโลโก้)
      const h = r <= 7 ? r + 1 : r <= 15 ? 8 : r === 16 ? 7 : r === 17 ? 6 : 5, f = r < 3 ? 0 : Math.min(r - 2, 5, h - 1);
      for (let x = 12 - h; x < 12 + h; x++) {
        let col = x < 12 - f ? mix(P.b, P.c, r / 15) : x >= 12 + f ? mix(P.g, P.h, (r - 2) / 17) : mix(P.d, P.e, (r - 3) / 13);
        if (x === 12 - f - 1 && r <= 8) col = P.a; if (x === 12 + f && r >= 1 && r <= 7) col = mix(P.g, P.a, .45); if (r >= 16) col = mix(col, P.f, .4);
        put(x, y0 + r, dim(col));
      }
    }
    halo(11.5, y0 + 14, 3 + 6 * fire, .55 * fire); // ไฟในอก
    for (let r = -3; r <= 3; r++) for (let x = 8; x < 16; x++) { const q = Math.abs(r) + Math.abs(x - 11.5) - .5; if (q <= 1 + Math.round(fire * 2) && r < 3) put(x, y0 + 15 + r, q < 1 ? mix(P.y, '#ffffff', fire * .5) : q < 2 ? mix(P.o, P.y, .35 + fire * .4) : P.o); }
    if (m === 'fail') for (const [x, y] of [[13, 2], [14, 3], [13, 4], [14, 5], [15, 6], [14, 7]]) put(x, y0 + y, P.k); // รอยร้าว
    eyes(put, m, t, y0 + 7); if (m !== 'sleep' && m !== 'fail') { put(7, y0 + 11, P.r, .9); put(16, y0 + 11, P.r, .9); }
    if (m === 'done') { for (const x of [10, 11, 12, 13]) put(x, y0 + 10, P.k); put(11, y0 + 11, P.r); put(12, y0 + 11, P.r); } else if (m === 'ask') { for (const y of [10, 11]) { put(11, y0 + y, P.k); put(12, y0 + y, P.k); } } else if (m !== 'fail') { put(11, y0 + 11, P.k); put(12, y0 + 11, P.k); }
    for (const k of [0, 1]) { const y = y0 + (m === 'done' ? 6 : 11) + (m === 'work' && k === step ? -1 : 0) + (slow ? 2 : Math.round(Math.sin(t * 2.4 + k * 1.5 + 1) * .5)); for (const [i, j] of [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [1, 3]]) put(k ? 23 - i : i, y + j, dim(k ? mix(P.g, P.h, j / 4) : mix(P.b, P.c, j / 3))); } // มือ
    extras(put, m, t);
  }
  function pet(cv) {
    const g = cv.getContext('2d');
    return player(cv, ms => {
      const W = cv.clientWidth, n = Math.round(W * Math.min(3, devicePixelRatio || 1)), u = n / 26, z = u >= 4 ? .84 : 1; if (!n) return; if (cv.width !== n || cv.height !== n) cv.width = cv.height = n; g.clearRect(0, 0, n, n);
      const halo = (x, y, r, a) => { const k = g.createRadialGradient((x + 1.5) * u, (y + 1.5) * u, 0, (x + 1.5) * u, (y + 1.5) * u, r * u); k.addColorStop(0, `rgba(255,164,92,${a})`); k.addColorStop(1, 'rgba(255,164,92,0)'); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-over'; g.fillStyle = k; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over'; };
      const put = (x, y, col, a = 1) => {
        x = Math.round(x); y = Math.round(y); if (x < -1 || y < -1 || x > 24 || y > 24) return; g.globalAlpha = a; g.fillStyle = col;
        if (z === 1) { const X = Math.floor((x + 1) * u), Y = Math.floor((y + 1) * u); g.fillRect(X, Y, Math.floor((x + 2) * u) - X, Math.floor((y + 2) * u) - Y); return; } // ช่องเล็กกว่า 4 พิกเซล: วางชิดกันเต็มพิกเซล ภาพจึงคม
        if (a === 1) g.clearRect((x + 1) * u - .5, (y + 1) * u - .5, u + 1, u + 1); g.fillRect((x + 1 + (1 - z) / 2) * u, (y + 1 + (1 - z) / 2) * u, u * z, u * z);
      };
      crystal(put, cv.dataset.m || 'idle', ms / 1000, RANK[cv.dataset.v] ?? .46, halo);
    }, 24, 10);
  }
  const petHTML = (cls = '', m = 'idle', v = 'medium') => `<canvas class="pet ${cls}" data-dots="pet" data-m="${m}" data-v="${v}" aria-hidden="true"></canvas>`; // ปิดได้ใน Settings → Appearance (theme.js ใส่ data-nopet แล้ว CSS ซ่อน)
  const stripHTML = (v = 'medium') => `<canvas class="dstrip" data-dots="strip" data-v="${v}" aria-hidden="true"></canvas>`;
  const mount = el => { for (const c of el?.querySelectorAll?.('canvas[data-dots]') || []) if (!c.dots) c.dots = c.dataset.dots === 'pet' ? pet(c) : strip(c); };
  const mood = (c, m, v) => { if (!c) return; if (m) c.dataset.m = m; if (v != null) c.dataset.v = v; c.dots?.(); };

  // ---------- หน้า Dex: วาดครึ่งซ้าย 8 ช่อง แล้วสะท้อนเป็นขวา · o = ตัว (หรี่) + = กลาง # = สว่าง · [ชื่อ, มุมบนซ้ายของตาข้างซ้าย 3×3, ภาพ] ----------
  const FACES = {
    crystal: ['Crystal', [4, 6], '.......+|......+o|.....+oo|....+ooo|...+oooo|..+ooooo|.+oooooo|+ooooooo|.+oooooo|..+ooooo|...+oooo|....+ooo|.....+oo|......+o|.......+|........'],
    cat: ['Cat', [3, 6], '........|.+......|.++.....|.+o+..++|.+oo++oo|.+oooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+oooooo#|.+ooooo+|.+oooooo|..++oooo|....++++|........'],
    fox: ['Fox', [3, 6], '+.......|++......|+o+.....|+oo+..++|+ooo++oo|+ooooooo|+ooooooo|+ooooooo|.+oooooo|.+++oooo|..+++ooo|...+++oo|....+++o|.....++#|......+#|........'],
    rabbit: ['Rabbit', [3, 7], '..++....|.+oo+...|.+oo+...|.+oo+...|.+oo+...|.+oo+...|..+oo+++|.+oooooo|.+oooooo|+ooooooo|+ooooooo|+oooooo#|.+ooooo+|.+oooooo|..++++++|........'],
    owl: ['Owl', [3, 5], '.+......|.++.....|.+o+++++|.+oooooo|+o++++oo|+o+...+o|+o+...+o|+o+...+o|+o++++oo|+oooooo#|+oooooo#|+oo+oo+o|.+oooooo|.+oo+oo+|..+ooooo|...+++++'],
    bear: ['Bear', [3, 6], '..++....|.+oo+...|.+ooo+++|.+oooooo|..+ooooo|.+oooooo|.+oooooo|+ooooooo|+ooooooo|+ooooo++|+oooo++#|+oooo+++|.+oooo++|.+oooooo|..++oooo|....++++'],
    panda: ['Panda', [2, 6], '.##.....|####....|####.+++|.##+++++|..++++++|.+++++++|.+ooo+++|+oooo+++|+oooo+++|+ooo++++|++++++##|+++++++#|.+++++++|..++++++|....++++|........'],
    frog: ['Frog', [2, 2], '........|..+++...|.+ooo+..|.+ooo+..|.+ooo+++|.+oooooo|+ooooooo|+ooooooo|+ooooooo|+o#ooooo|+oo#####|.+oooooo|..+ooooo|...+++++|........|........'],
    penguin: ['Penguin', [3, 5], '....++++|..++oooo|.+oooooo|.+oo++oo|.+o++++o|.+o+++++|.+o+++++|.+o+++++|.+o+++##|.+o++++#|+oo+++++|+oo+++++|+oo+++++|.+oo++++|..++++++|...##...'],
    octopus: ['Octopus', [3, 5], '....++++|..++oooo|.+oooooo|.+oooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|.+oooooo|.+oooooo|..+ooooo|.+oo+oo+|+o++.+o.|+o+.+oo.|.++.+o+.|....++..'],
    ghost: ['Ghost', [3, 5], '....++++|..++oooo|.+oooooo|.+oooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+oo+oo+o|++..++.+|+....+..'],
    dragon: ['Dragon', [3, 6], '#.......|##......|.##...++|.+o+++oo|..+ooooo|.+oooooo|+ooooooo|+ooooooo|+ooooooo|.+oooooo|..+ooooo|..+ooooo|..+oo#oo|...+oooo|...#+#+#|........'],
    robot: ['Robot', [3, 6], '.......#|.......+|..++++++|.+oooooo|.+o+++++|#+o+....|#+o+....|#+o+....|#+o+....|.+o+....|.+o+++++|.+oooooo|.+oo#o#o|.+oooooo|..++++++|........'],
    cyclops: ['Cyclops', [6, 5], '........|..#.....|..++++++|.+oooooo|+oooo+++|+ooo+...|+ooo+...|+ooo+...|+oooo+++|+ooooooo|+ooooooo|+oo#####|.+oooooo|..++++++|...++...|...++...'],
    screen: ['Screen', [3, 4], '........|++++++++|+ooooooo|+o......|+o......|+o......|+o......|+o......|+o......|+ooooooo|++++++#+|.....+oo|.....+oo|..++++++|........|........'],
    astronaut: ['Astronaut', [4, 5], '....++++|..++oooo|.+oo++++|.+o+....|+oo+....|+o+.....|+o+.....|+o+.....|+oo+....|.+o+....|.+oo++++|..++oooo|.+oo++++|+oooooo#|+ooo##o#|+ooooooo'],
    knight: ['Knight', [3, 6], '......##|.....###|...++oo#|..+ooooo|.+oooooo|.+++++++|.+......|.+......|.+......|.+++++++|.+o+o+oo|.+o+o+oo|.+o+o+oo|..+ooooo|...+++++|........'],
    wizard: ['Wizard', [4, 8], '......++|.....+oo|.....+oo|....+o#o|....+ooo|...+oooo|.+++++++|+ooooooo|..+.....|..+.....|..+.....|..++++++|..+++++#|...+++++|....++++|......++'],
  };
  const EYES = { open: '.##.##.##', wide: '######.##', shut: '....##...', low: '...###...', happy: '.#.#.#...', x: '#.#.#.#.#', half: '....##.##', L: '##.##....', R: '.##.##...', U: '.##......' };
  const COLORS = { '#ff7a45': 'Ember', '#f5b73b': 'Amber', '#a6e14c': 'Lime', '#3fd6a0': 'Mint', '#58b7ff': 'Sky', '#8f8bff': 'Iris', '#d98cff': 'Orchid', '#ff7aa2': 'Rose' };
  // Dex ที่สร้างก่อนมีหน้าชุดนี้: แปลงตอนแสดงผลเท่านั้น (ไม่แก้ข้อมูลของผู้ใช้) · หน้าใหม่ตามงานเดิม สีเดิมในเฉดที่สว่างขึ้น
  const OLD_FACE = { web: 'screen', code: 'robot', spark: 'crystal', book: 'owl', feather: 'penguin', bolt: 'dragon', photo: 'fox' };
  const OLD_TONE = { '#347469': '#3fd6a0', '#526697': '#8f8bff', '#855890': '#d98cff', '#926731': '#f5b73b', '#b55031': '#ff7a45', '#386f87': '#58b7ff', '#a54e6b': '#ff7aa2' };
  const faceOf = g => FACES[g] ? g : OLD_FACE[g] || 'robot', toneOf = c => COLORS[c] ? c : OLD_TONE[c] || '#ff7a45';
  // สีเดียวกันแบบเข้ม สำหรับเส้นและแท่งกราฟบนพื้นสว่าง
  const inkOf = c => Object.keys(OLD_TONE).find(k => OLD_TONE[k] === c) || (c === '#a6e14c' ? '#5c7a1e' : c);
  const run = (x, y, n) => `M${x} ${y}h${n}v1h-${n}z`, cut = {};
  const cells = (rows, ch) => rows.map((r, y) => [...r.matchAll(new RegExp(`\\${ch}+`, 'g'))].map(m => run(m.index, y, m[0].length)).join('')).join('');
  const body = id => cut[id] ||= (rows => ['o', '+', '#'].map((ch, i) => { const d = cells(rows, ch); return d ? `<path class="${['bd', 'md', 'hi'][i]}" d="${d}"/>` : ''; }).join(''))(FACES[id][2].split('|').map(r => r + [...r].reverse().join('')));
  function eyeCells(id, k, same) { // ช่องของตา: ตาขวาสะท้อนตาซ้าย เว้นแต่ชุดที่มองไปทางเดียวกัน (same) · ไซคลอปส์มีตาเดียวกว้างสองเท่า
    const [x, y] = FACES[id][1], out = [];
    for (let i = 0; i < 9; i++) if (EYES[k][i] === '#') { const cx = i % 3, cy = i / 3 | 0; out.push([x + cx, y + cy]); if (id === 'cyclops') { if (cx) out.push([15 - x - cx, y + cy]); } else out.push([same ? 13 - x + cx : 15 - x - cx, y + cy]); }
    return out;
  }
  const eyePath = (id, k, same) => eyeCells(id, k, same).map(([x, y]) => run(x, y, 1)).join('');
  const rows = g => { const id = faceOf(g); return [id, FACES[id][2].split('|').map(r => r + [...r].reverse().join(''))]; }; // หน้าเต็ม 16 ช่อง (โฮโลแกรมของ V1)
  // state: idle ว่าง · think กำลังคิด · work กำลังทำ · ask รอผู้ใช้ · done เพิ่งเสร็จ · sleep พักอยู่ · fail ติดปัญหา · '' = นิ่ง (ในข้อความ รายการ)
  function face(glyph, color, state = '') {
    const id = faceOf(glyph), one = id === 'cyclops', ey = (c, k, same) => `<path class="ey${c}" d="${eyePath(id, k, same)}"/>`;
    const e = { idle: () => ey(' a', 'open') + ey(' b', 'shut'), think: () => ey(' l', 'L', !one) + ey(' u', 'U') + ey(' r', 'R', !one), work: () => ey('', 'half') + '<rect class="scan" width="16" height="2"/>', ask: () => ey('', 'wide') + '<path class="bang" d="M15 -1h2v3h-2zM15 3h2v2h-2z"/>', done: () => ey('', 'happy'), sleep: () => ey('', 'low') + '<path class="zz" d="M13 -1h4v1h-1v1h-1v1h2v1h-4v-1h1v-1h1v-1h-2z"/>', fail: () => ey('', 'x') }[state] || (() => ey('', 'open'));
    return `<svg class="dface s-${state || 'still'}" viewBox="-2 -2 20 20" style="--c:${toneOf(color)}" aria-hidden="true"><rect class="plate" x="-2" y="-2" width="20" height="20"/>${body(id)}${e()}</svg>`;
  }
  const stamp = (glyph, color) => `<svg class="dface" viewBox="-2 -2 20 20" style="--c:${toneOf(color)}" aria-hidden="true"><use href="#df-${faceOf(glyph)}"/></svg>`;
  // <use> ไม่เห็นกฎ CSS ที่อิงตัวครอบ (.dface .bd) จึงใส่สีเป็นแอตทริบิวต์ตรงนี้ · ค่าเดียวกับ css ด้านล่าง
  const INK = { bd: 'fill="var(--c)" opacity=".34"', md: 'fill="var(--c)" opacity=".78"', hi: 'fill="color-mix(in srgb,var(--c) 32%,#fff)"' };
  const sprite = () => `<svg style="position:absolute;width:0;height:0" aria-hidden="true"><defs>${Object.keys(FACES).map(id => `<g id="df-${id}"><rect fill="#141311" x="-2" y="-2" width="20" height="20"/>${body(id).replace(/class="(\w+)"/g, (_, k) => INK[k])}<path ${INK.hi} d="${eyePath(id, 'open')}"/></g>`).join('')}</defs></svg>`;
  const css = `.dface{display:block;width:100%;height:100%;stroke:none;fill:none;overflow:hidden}
.dface .plate{fill:#141311}.dface .bd{fill:var(--c);opacity:.34}.dface .md{fill:var(--c);opacity:.78}.dface :is(.hi,.ey){fill:color-mix(in srgb,var(--c) 32%,#fff)}.dface .bang{fill:#fff}.dface .zz{fill:var(--c)}.dface .scan{fill:#fff;opacity:.26}
.dface.s-sleep :is(.bd,.md){opacity:.24}.dface.s-sleep .ey{opacity:.6}.dface.s-fail .ey{fill:#ff6a5c}.dface :is(.b,.u,.r){opacity:0}
@media (prefers-reduced-motion:no-preference){.dface.s-idle .a{animation:dfA 4.6s steps(1) infinite}.dface.s-idle .b{animation:dfB 4.6s steps(1) infinite}.dface.s-think .l{animation:dfL 2.4s steps(1) infinite}.dface.s-think .u{animation:dfU 2.4s steps(1) infinite}.dface.s-think .r{animation:dfR 2.4s steps(1) infinite}.dface.s-work .scan{animation:dfScan 1.5s steps(18) infinite}.dface.s-ask .bang{animation:dfBang 1s steps(1) infinite}.dface.s-sleep .zz{animation:dfZ 3s ease-in-out infinite}}
@keyframes dfA{0%,94%{opacity:1}95%,100%{opacity:0}}@keyframes dfB{0%,94%{opacity:0}95%,100%{opacity:1}}@keyframes dfL{0%,33%{opacity:1}34%,100%{opacity:0}}@keyframes dfU{0%,33%{opacity:0}34%,66%{opacity:1}67%,100%{opacity:0}}@keyframes dfR{0%,66%{opacity:0}67%,100%{opacity:1}}
@keyframes dfScan{from{transform:translateY(-2px)}to{transform:translateY(16px)}}@keyframes dfBang{0%,60%{opacity:1}61%,100%{opacity:.15}}@keyframes dfZ{0%{opacity:0}40%,70%{opacity:1}100%{opacity:0}}`;

  // เปลี่ยนธีมหรือสีหลัก: วาดภาพนิ่งใหม่ (ภาพที่ขยับอยู่เปลี่ยนเองในเฟรมถัดไป)
  new MutationObserver(() => { for (const r of [document, document.getElementById('dx')?.shadowRoot]) r?.querySelectorAll('canvas[data-dots]').forEach(c => c.dots?.()); }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
  return { dial, strip, pet, petHTML, stripHTML, mount, mood, mini, pips, speed, cost, face, faceOf, toneOf, inkOf, stamp, sprite, css, look, crystal, logo, logoDots, logoPaths, LOGO, logoInk, rows, eyeCells, RANK, FACES: Object.fromEntries(Object.entries(FACES).map(([k, v]) => [k, v[0]])), COLORS };
})();
