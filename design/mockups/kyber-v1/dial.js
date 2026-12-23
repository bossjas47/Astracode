// แถบพลังความคิด: ช่องไฟ 4 แถวบน canvas เดียว · จุดยิ่งแน่นและเข้มเมื่อระดับสูงขึ้น · ระดับบนสุดของรุ่นมีประกายหลุดจากแถบ
const RANK = { '': 0, minimal: .12, low: .24, medium: .46, on: .5, high: .68, xhigh: .86, max: 1 };
const calm = { mq: matchMedia('(prefers-reduced-motion: reduce)'), get matches() { return this.mq.matches || document.documentElement.hasAttribute('data-lite') || document.documentElement.dataset.motion === 'still'; } }; // V1: โหมดประหยัด (data-lite) = ภาพนิ่งด้วย
const hash = (c, r) => { const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453; return n - Math.floor(n); };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const ramp = (stops, t) => { const n = stops.length - 1, x = clamp(t) * n, i = Math.min(n - 1, x | 0); return stops[i].map((v, k) => Math.round(lerp(v, stops[i + 1][k], x - i))); };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const PITCH = 5, CELL = 3.5, ROWS = 4;
function dial(host, opt) {
  const cv = host.querySelector('canvas'), g = cv.getContext('2d'), sp = [], lit = [];
  let { levels, value } = opt, W = 0, H = 0, C = 0, ox = 0, oy = 0, k0 = 0, k1 = 0, pos = 0, vel = 0, pow = 0, drag = false, raf = 0, last = 0, seen = true, near = levels.indexOf(value);
  const at = i => levels.length < 2 ? .5 : i / (levels.length - 1), look = () => opt.look(), rank = i => RANK[levels[i]] ?? 0;
  const size = () => {
    const r = cv.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); if (!r.width) return; W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    C = Math.floor((W - 48) / PITCH); ox = (W - C * PITCH) / 2; oy = H / 2 - ROWS * PITCH / 2; k0 = ox + 12; k1 = ox + C * PITCH - 12; wake();
  };
  const cell = (c, r, col, a) => { g.fillStyle = rgba(col, a); g.fillRect(ox + c * PITCH + (PITCH - CELL) / 2, oy + r * PITCH + (PITCH - CELL) / 2, CELL, CELL); };
  const burst = n => { if (!calm.matches) for (let i = 0; i < n; i++) spark(lerp(k0, k1, pos) + (Math.random() - .5) * 46); };
  const spark = x => { const up = Math.random() < .5 ? -1 : 1; if (sp.length < 90) sp.push({ x, y: oy + (up < 0 ? -2 : ROWS * PITCH + 2), vx: (Math.random() - .5) * 26, vy: up * (14 + Math.random() * 44), t: 0, life: .55 + Math.random() * .95 }); };
  function draw(dt, now) {
    const still = calm.matches; // ถามครั้งเดียวต่อเฟรม
    const { stops, off, knob, edge } = look(), top = near === levels.length - 1 && levels.length > 2, kx = lerp(k0, k1, pos), hot = clamp(pow);
    g.clearRect(0, 0, W, H);
    if (hot > .05) { const R = 24 + 48 * hot, gl = g.createRadialGradient(kx, H / 2, 6, kx, H / 2, R), c = ramp(stops, .55); gl.addColorStop(0, rgba(c, .5 * hot)); gl.addColorStop(.45, rgba(c, .2 * hot)); gl.addColorStop(1, rgba(c, 0)); g.fillStyle = gl; g.fillRect(kx - R, H / 2 - R, R * 2, R * 2); }
    g.beginPath(); g.roundRect(ox - 5, oy - 5, C * PITCH + 10, ROWS * PITCH + 10, 15); g.fillStyle = edge.track; g.fill(); g.lineWidth = 1; g.strokeStyle = edge.line; g.stroke();
    let busy = false; const floor = clamp((hot - .3) / .5), knobC = (kx - ox) / PITCH;
    for (let c = 0; c < C; c++) for (let r = 0; r < ROWS; r++) {
      if ((c === 0 || c === C - 1) && (r === 0 || r === ROWS - 1)) continue;
      const i = c * ROWS + r, h = hash(c, r), f = clamp((c + .5) / Math.max(1, knobC)), on = hot > .04 && c + .5 < knobC && h < lerp(floor, 1, f ** 1.7) * clamp(hot * 3.2) ? 1 : 0;
      let a = lit[i] ?? 0; if (still) a = on; else { a += (on - a) * Math.min(1, dt * (on ? 9 : 14)); if (Math.abs(on - a) > .01) busy = true; if (on && hot > .4 && Math.random() < .0016 * hot) a = .15; } lit[i] = a;
      if (a < .99) cell(c, r, off, .9 * (1 - a));
      if (a > .01) { const wave = still ? 0 : Math.sin(c * .33 - now * (2 + 4 * hot)) * .1 * hot; cell(c, r, ramp(stops, .14 + .72 * f * (.45 + .55 * hot) + (hash(r + 9, c) - .5) * .22 + wave), a); }
    }
    for (let i = sp.length - 1; i >= 0; i--) { const s = sp[i]; s.t += dt; if (s.t > s.life) { sp.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.vy *= 1 - 1.1 * dt; const p = s.t / s.life; cell(Math.round((s.x - ox) / PITCH), Math.round((s.y - oy) / PITCH), ramp(stops, .8 - .5 * p), (1 - p) ** 1.2); }
    g.save(); g.shadowColor = edge.shade; g.shadowBlur = 10; g.shadowOffsetY = 2; g.beginPath(); g.arc(kx, H / 2, 17, 0, 7); g.fillStyle = knob; g.fill(); g.restore();
    g.lineWidth = 1.4; g.strokeStyle = hot > .04 ? rgba(ramp(stops, .62), .35 + .6 * hot) : edge.line; g.beginPath(); g.arc(kx, H / 2, 16.4, 0, 7); g.stroke();
    // แกนกลางปุ่ม: จำนวนจุด = ระดับ (1 → 21)
    const n = Math.round(lerp(1, 21, hot)), beat = top && !still ? .82 + .18 * Math.sin(now * 5) : 1;
    CORE.forEach(([x, y], i) => { const live = i < n; g.fillStyle = live && hot > .04 ? rgba(ramp(stops, .45 + .4 * hot * (1 - i / 30)), beat) : rgba(off, live ? 1 : .55); g.fillRect(kx + x * 4.1 - 1.5, H / 2 + y * 4.1 - 1.5, 3, 3); });
    return busy || sp.length || (hot > .4 && !still);
  }
  function tick(ms) {
    const now = ms / 1000, dt = Math.min(.05, now - (last || now)) || .016; last = now; let move = drag;
    const goal = drag ? pos : at(near), want = rank(near);
    if (calm.matches) { pos = goal; pow = want; } else { if (!drag) { vel += ((goal - pos) * 260 - vel * 24) * dt; pos += vel * dt; if (Math.abs(goal - pos) > .0005 || Math.abs(vel) > .002) move = true; else { pos = goal; vel = 0; } } pow += (want - pow) * Math.min(1, dt * 7); if (Math.abs(want - pow) > .004) move = true; }
    if (!calm.matches && near === levels.length - 1 && levels.length > 2 && Math.random() < dt * 46) spark(lerp(ox, k1 + 14, Math.random() ** .6));
    const more = draw(dt, now); raf = seen && (more || move) ? requestAnimationFrame(tick) : 0; if (!raf) last = 0;
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const set = (i, user) => { i = clamp(i, 0, levels.length - 1); if (i !== near) { near = i; burst(6 + 16 * rank(i)); if (user) { try { navigator.vibrate?.(i === levels.length - 1 ? [10, 30, 16] : 8); } catch { /* ไม่มีตัวสั่น */ } } opt.onInput(levels[i], user); } wake(); };
  const move = e => { const r = cv.getBoundingClientRect(); pos = clamp((e.clientX - r.left - k0) / (k1 - k0)); vel = 0; set(Math.round(pos * (levels.length - 1)), true); };
  host.addEventListener('pointerdown', e => { if (e.button) return; drag = true; host.setPointerCapture(e.pointerId); host.classList.add('drag'); move(e); });
  host.addEventListener('pointermove', e => drag && move(e));
  for (const k of ['pointerup', 'pointercancel']) host.addEventListener(k, () => { drag = false; host.classList.remove('drag'); wake(); });
  host.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], j = e.key === 'Home' ? 0 : e.key === 'End' ? levels.length - 1 : d ? near + d : null; if (j == null) return; e.preventDefault(); set(j, true); });
  new ResizeObserver(size).observe(cv); new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); }).observe(cv);
  return { set: v => set(levels.indexOf(v)), load(l, v) { levels = l; near = Math.max(0, l.indexOf(v)); burst(8); wake(); }, wake };
}
const CORE = [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1], [0, -2], [2, 0], [0, 2], [-2, 0], [1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]];
// แถบเล็กตอน AI กำลังคิด: ไฟชุดเดียวกันไหลผ่าน ยิ่งระดับสูงยิ่งแน่น
function strip(cv, opt) {
  const g = cv.getContext('2d'); let raf = 0, on = false, seen = true, was = 0;
  const draw = ms => {
    if (ms - was < 30) { raf = requestAnimationFrame(draw); return; } was = ms; // 30 ภาพต่อวินาทีพอสำหรับจุดไฟ
    const d = Math.min(3, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, now = ms / 1000, { stops, off } = opt.look(), p = opt.power(), C = W / PITCH | 0; if (cv.width !== W * d) { cv.width = W * d; cv.height = H * d; } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    for (let c = 0; c < C; c++) for (let r = 0; r < 3; r++) { const h = hash(c, r), w = .5 + .5 * Math.sin(c * .42 - now * (3 + 3 * p) + Math.sin(now * .9 + r) * .8), v = on ? clamp(w * w * (.35 + .9 * p) - h * (1 - p) * .55) : h < p ? .5 : 0; g.fillStyle = v > .06 ? rgba(ramp(stops, .15 + .75 * v), .35 + .65 * v) : rgba(off, .9); g.fillRect(c * PITCH + .75, r * PITCH + .75 + (H - 15) / 2, CELL, CELL); }
    raf = on && seen && !calm.matches ? requestAnimationFrame(draw) : 0;
  };
  const go = () => { cancelAnimationFrame(raf); was = 0; raf = requestAnimationFrame(draw); };
  new IntersectionObserver(([x]) => { const v = x.isIntersecting; if (v && !seen && on) { seen = v; go(); } seen = v; }).observe(cv); // อยู่ในลิ้นชักที่ปิด หรือถูกวาดรายการใหม่ทับ = หยุด
  return { run(v) { on = v; go(); } };
}
