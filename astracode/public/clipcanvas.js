// Kyber ClipCanvas: วาดไทม์ไลน์ project v2 ลง <canvas> · ตัวเดียวใช้ทั้งพรีวิวและส่งออกไฟล์ (เรนเดอร์ในเครื่องลูกค้า ไม่ใช้เซิร์ฟเวอร์)
// ต้องโหลด clipkit.js ก่อน (window.ClipKit) · ส่งออก = เล่นแบบเรียลไทม์ลง canvas แล้วอัดด้วย MediaRecorder (mp4 ถ้าเบราว์เซอร์รองรับ ไม่งั้น webm)
(function () {
  const K = window.ClipKit;
  const FONTS = { Anuphan: 'Anuphan:wght@600;700;800', Kanit: 'Kanit:wght@600;700;800' };
  let fontsReady = null;
  function loadFonts() {
    if (fontsReady) return fontsReady;
    if (!document.querySelector('link[data-clipfonts]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.clipfonts = '1'; l.href = 'https://fonts.googleapis.com/css2?' + Object.values(FONTS).map(f => 'family=' + f).join('&') + '&display=swap'; document.head.appendChild(l); }
    fontsReady = Promise.all(['800 40px Anuphan', '700 40px Anuphan', '800 40px Kanit', '700 40px Kanit'].map(f => document.fonts.load(f, 'กขabc').catch(() => null))).then(() => true);
    return fontsReady;
  }
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3);
  const back = x => { x = Math.min(1, Math.max(0, x)); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  // ---------- เสียงเอฟเฟกต์: สังเคราะห์เอง (ไม่มีไฟล์ ไม่มีเรื่องลิขสิทธิ์) ----------
  function noiseBuf(ac, sec) { const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * sec), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function sfx(ac, out, kind, when, gain = 0.6) {
    const g = ac.createGain(); g.connect(out); const t = Math.max(ac.currentTime, when);
    const env = (a, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * gain, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
    if (kind === 'whoosh' || kind === 'swoosh') {
      const n = ac.createBufferSource(); n.buffer = noiseBuf(ac, 0.6); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
      const up = kind === 'whoosh'; f.frequency.setValueAtTime(up ? 300 : 4000, t); f.frequency.exponentialRampToValueAtTime(up ? 3500 : 400, t + 0.4);
      n.connect(f); f.connect(g); env(0.12, 0.35, 0.9); n.start(t); n.stop(t + 0.6);
    } else if (kind === 'pop' || kind === 'click') {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(kind === 'pop' ? 700 : 1800, t); o.frequency.exponentialRampToValueAtTime(kind === 'pop' ? 180 : 900, t + 0.08);
      o.connect(g); env(0.005, kind === 'pop' ? 0.09 : 0.03, 0.9); o.start(t); o.stop(t + 0.15);
    } else if (kind === 'ding') {
      for (const [fr, v] of [[1318.5, 0.6], [1975.5, 0.35]]) { const o = ac.createOscillator(), gg = ac.createGain(); o.frequency.value = fr; gg.gain.value = v; o.connect(gg); gg.connect(g); o.start(t); o.stop(t + 1); }
      env(0.005, 0.8, 0.7);
    } else if (kind === 'boom') {
      const o = ac.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.5); o.connect(g); env(0.01, 0.6, 1); o.start(t); o.stop(t + 0.7);
    }
  }

  class ClipPlayer {
    // resolve(path) → URL ของไฟล์ (คลาวด์: ลิงก์ไฟล์ของงาน · ในเครื่อง: blob: จากไฟล์ที่ลูกค้าเลือก)
    constructor(canvas, project, { resolve, onTime } = {}) {
      this.cv = canvas; this.ctx = canvas.getContext('2d'); this.resolve = resolve || (p => p); this.onTime = onTime || (() => {});
      this.media = new Map(); this.t = 0; this.playing = false; this.raf = 0; this.setProject(project);
    }
    setProject(p) { this.p = K.normalize(p); this.cv.width = this.p.w; this.cv.height = this.p.h; this.D = K.duration(this.p); this.ensureMedia(); this.draw(this.t); }
    ensureMedia() {
      const main = new Set(this.p.video.map(g => g.src));
      for (const s of this.p.sources) {
        if (this.media.has(s.id)) continue;
        if (s.kind !== 'image' && !main.has(s.id) && /\.(png|jpe?g|webp|gif|avif)$/i.test(s.path)) s.kind = 'image';
        if (s.kind === 'image') { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = this.resolve(s.path); im.onload = () => this.draw(this.t); this.media.set(s.id, { img: im }); continue; }
        // วิดีโอ 2 ตัวต่อไฟล์: ตัวหนึ่งเล่น อีกตัวรอที่ชิ้นถัดไป (สลับชิ้นไม่สะดุด)
        const mk = () => { const v = document.createElement('video'); v.src = this.resolve(s.path); v.preload = 'auto'; v.playsInline = true; v.crossOrigin = 'anonymous'; v.muted = false; v.addEventListener('loadeddata', () => this.draw(this.t)); return v; };
        if (!main.has(s.id)) { const v = mk(); v.muted = true; this.media.set(s.id, { ov: v }); continue; } // B-roll วิดีโอ: ไม่มีเสียง ตัวเดียวพอ
        this.media.set(s.id, { v: [mk(), mk()], cur: 0 });
      }
    }
    // ---------- วาด 1 เฟรมที่เวลา t ----------
    draw(t) {
      const { ctx, p } = this, W = p.w, H = p.h; ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const a = K.at(p, Math.min(t, Math.max(0, this.D - 1e-3)));
      if (a) {
        const m = this.media.get(a.s.src), src = m?.img || m?.v?.[m.cur];
        const sw = src?.videoWidth || src?.naturalWidth || 0, sh = src?.videoHeight || src?.naturalHeight || 0;
        if (sw && sh) {
          const z = { ...K.zoomAt(p, t) }, f = K.FILTERS[p.filter] || '';
          if (a.s.kb && m?.img) { const g = Math.min(1, (t - a.t0) / Math.max(0.1, a.t1 - a.t0)); // Ken Burns: ซูมเข้า/ออก หรือเลื่อนซ้าย/ขวาช้าๆ
            if (a.s.kb === 'in') z.z *= 1 + 0.12 * g; else if (a.s.kb === 'out') z.z *= 1.12 - 0.12 * g; else { z.z *= 1.14; z.x += (a.s.kb === 'left' ? 1 : -1) * (0.07 - 0.14 * g); } }
          const tr = a.s.transition?.type || 'none', td = a.s.transition?.dur || 0.3, inT = t - a.t0; let extra = 1, flash = 0;
          if (tr === 'zoom' && inT < td) extra = 1 + 0.25 * (1 - ease(inT / td)); if (tr === 'flash' && inT < td) flash = 1 - inT / td;
          if (tr === 'slide' && inT < td) { const k = 1 - ease(inT / td); ctx.translate(W * k, 0); ctx.filter = `blur(${Math.round(24 * k)}px)`; } // ปัดเข้าจากขวา + เบลอตามแรง
          if (tr === 'blur' && inT < td) ctx.filter = `blur(${Math.round(40 * (1 - ease(inT / td)))}px)`;
          const pre = ctx.filter !== 'none' ? ctx.filter + ' ' : '';
          if (a.s.fit === 'blur' || a.s.fit === 'contain') { // พื้นหลังเบลอ + ภาพเต็มตรงกลาง
            const sc = Math.max(W / sw, H / sh); ctx.filter = 'blur(40px) brightness(0.6) ' + f; ctx.drawImage(src, (W - sw * sc) / 2 - 40, (H - sh * sc) / 2 - 40, sw * sc + 80, sh * sc + 80);
            const c = Math.min(W / sw, H / sh) * z.z * extra; ctx.filter = (pre + f).trim() || 'none';
            ctx.drawImage(src, (W - sw * c) / 2, (H - sh * c) / 2, sw * c, sh * c);
          } else { // ครอปเต็มจอ: จุดกลาง (x,y) ของภาพต้นฉบับ
            const c = Math.max(W / sw, H / sh) * z.z * extra, vw = W / c, vh = H / c;
            const sx = Math.min(Math.max(0, z.x * sw - vw / 2), Math.max(0, sw - vw)), sy = Math.min(Math.max(0, z.y * sh - vh / 2), Math.max(0, sh - vh));
            ctx.filter = (pre + f).trim() || 'none'; ctx.drawImage(src, sx, sy, Math.min(vw, sw), Math.min(vh, sh), 0, 0, W, H);
          }
          ctx.filter = 'none'; ctx.setTransform(1, 0, 0, 1, 0, 0); if (tr === 'fade' && inT < td) { ctx.fillStyle = `rgba(0,0,0,${1 - ease(inT / td)})`; ctx.fillRect(0, 0, W, H); }
          if (flash) { ctx.fillStyle = `rgba(255,255,255,${flash * 0.85})`; ctx.fillRect(0, 0, W, H); }
        }
      }
      for (const o of K.overlaysAt(p, t)) this.drawOverlay(o, t);
      for (const x of K.textsAt(p, t)) this.drawText(x, t);
      const cap = K.captionAt(p, t); if (cap) this.drawCaption(cap);
      ctx.restore(); return this.cv;
    }
    // B-roll: เต็มจอ (ซูมช้าๆ แบบ Ken Burns + จางเข้าออก) หรือกรอบเล็กมุมจอ (เด้งเข้า มีขอบ+เงา)
    drawOverlay(o, t) {
      const { ctx, p } = this, W = p.w, H = p.h, m = this.media.get(o.src), src = m?.img || m?.ov; if (!src) return;
      const sw = src.videoWidth || src.naturalWidth || 0, sh = src.videoHeight || src.naturalHeight || 0; if (!sw || !sh) return;
      const age = t - o.t, left = o.e - t, life = Math.max(0.2, o.e - o.t), f = K.FILTERS[p.filter] || '';
      ctx.save(); ctx.filter = f || 'none';
      if (o.mode === 'full') {
        ctx.globalAlpha = Math.max(0, Math.min(1, age / 0.18, left / 0.18));
        const c = Math.max(W / sw, H / sh) * (m.img ? 1 + 0.08 * (age / life) : 1), dw = sw * c, dh = sh * c;
        ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else {
        const k = back(Math.min(1, age / 0.3)) * Math.min(1, left / 0.15), bw = o.size * W, bh = bw * sh / sw, r = W * 0.03;
        ctx.translate(o.x * W, o.y * H); ctx.scale(k, k); ctx.rotate(-0.02);
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = W * 0.03; ctx.fillStyle = '#fff'; rrect(ctx, -bw / 2 - W * 0.008, -bh / 2 - W * 0.008, bw + W * 0.016, bh + W * 0.016, r + W * 0.008); ctx.fill(); ctx.shadowBlur = 0;
        rrect(ctx, -bw / 2, -bh / 2, bw, bh, r); ctx.clip(); ctx.drawImage(src, -bw / 2, -bh / 2, bw, bh);
      }
      ctx.restore();
    }
    // วิดีโอ B-roll ให้ตรงเวลา t (เล่นตามเมื่อกำลังเล่น · หยุดเมื่อไม่อยู่ในช่วง)
    syncOverlays(t, playing) {
      const act = new Map(K.overlaysAt(this.p, t).map(o => [o.src, o]));
      for (const [id, m] of this.media) { if (!m.ov) continue; const o = act.get(id), v = m.ov;
        if (!o) { if (!v.paused) v.pause(); continue; }
        const want = o.in + (t - o.t); if (Math.abs(v.currentTime - want) > (playing ? 0.3 : 0.04)) v.currentTime = want;
        if (playing && v.paused) v.play().catch(() => {}); if (!playing && !v.paused) v.pause(); }
    }
    drawCaption({ style: st, words, activeAge }) {
      const { ctx, p } = this, W = p.w, H = p.h, fs = st.size * W, maxW = W * 0.86;
      ctx.font = `${st.weight} ${fs}px "${st.font}", "Noto Sans Thai", sans-serif`; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const txt = w => (st.caps ? w.w.toUpperCase() : w.w) + (w.emoji ? ' ' + w.emoji : ''), sp = fs * 0.28, tight = fs * 0.04;
      // จัดบรรทัด: ไทยติดไทยไม่เว้นวรรค (เว้นแค่นิดเดียวให้ขอบตัวอักษรไม่ชนกัน) · มีอังกฤษ/ตัวเลขเว้นวรรคปกติ
      const gapAfter = (a, b) => b ? (K.needSpace(txt(a), b.w) || a.emoji ? sp : tight) : 0;
      const lines = [[]]; let lw = 0;
      words.forEach((w, i) => { const ww = ctx.measureText(txt(w)).width, g = i ? gapAfter(words[i - 1], w) : 0; if (lines.at(-1).length && lw + g + ww > maxW) { lines.push([]); lw = 0; } lines.at(-1).push({ w, ww }); lw += (lines.at(-1).length > 1 ? g : 0) + ww; });
      const lh = fs * 1.32, y0 = st.pos * H - (lines.length - 1) * lh / 2;
      lines.forEach((ln, li) => {
        const gaps = ln.map((x, k) => k < ln.length - 1 ? gapAfter(x.w, ln[k + 1].w) : 0), tot = ln.reduce((a, x) => a + x.ww, 0) + gaps.reduce((a, g) => a + g, 0); let x = (W - tot) / 2; const y = y0 + li * lh;
        if (st.boxAll && st.box) { ctx.fillStyle = st.box; rrect(ctx, x - fs * 0.35, y - lh / 2, tot + fs * 0.7, lh, fs * 0.25); ctx.fill(); }
        ln.forEach(({ w, ww }, k) => {
          const on = w.active, col = on || w.hl ? st.active : st.color, s = on && st.anim === 'pop' ? 1 + 0.22 * (1 - back(activeAge / 0.16)) * (activeAge < 0.16 ? 1 : 0) + (on ? 0.06 : 0) : w.hl ? 1.05 : 1;
          ctx.save(); ctx.translate(x + ww / 2, y); ctx.scale(s, s);
          if (on && st.anim === 'box' && st.box) { ctx.fillStyle = st.box; rrect(ctx, -ww / 2 - fs * 0.18, -lh * 0.46, ww + fs * 0.36, lh * 0.92, fs * 0.22); ctx.fill(); }
          if (st.shadow) { ctx.shadowColor = col; ctx.shadowBlur = st.shadow * W; }
          if (st.stroke) { ctx.strokeStyle = st.stroke; ctx.lineWidth = st.strokeW * fs; ctx.strokeText(txt(w), -ww / 2, 0); }
          ctx.fillStyle = col; ctx.fillText(txt(w), -ww / 2, 0); ctx.restore();
          x += ww + gaps[k];
        });
      });
    }
    drawText(x, t) {
      const { ctx, p } = this, W = p.w, H = p.h, age = t - x.t, left = x.e - t, inA = back(age / 0.35), outA = Math.min(1, left / 0.2);
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, outA)); ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      if (x.style === 'hook') {
        const fs = W * 0.072; ctx.font = `800 ${fs}px "Kanit", "Anuphan", sans-serif`;
        const lines = wrap(ctx, x.text, W * 0.82), bh = lines.length * fs * 1.25 + fs * 0.7, bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + fs * 1.1, cy = (x.y ?? 0.17) * H;
        ctx.translate(W / 2, cy); ctx.scale(inA, inA); ctx.rotate(-0.025);
        const g = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0); g.addColorStop(0, '#6B6FF5'); g.addColorStop(1, '#E0509F');
        ctx.fillStyle = g; rrect(ctx, -bw / 2, -bh / 2, bw, bh, fs * 0.4); ctx.fill();
        ctx.fillStyle = '#fff'; lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * fs * 1.25));
      } else if (x.style === 'tag') {
        const fs = W * 0.085; ctx.font = `800 ${fs}px "Kanit", sans-serif`; const tw = ctx.measureText(x.text).width + fs * 0.9, th = fs * 1.4;
        ctx.translate((x.x ?? 0.74) * W, (x.y ?? 0.36) * H); ctx.rotate(-0.1); ctx.scale(inA, inA);
        ctx.fillStyle = '#FFE14D'; rrect(ctx, -tw / 2, -th / 2, tw, th, fs * 0.3); ctx.fill(); ctx.lineWidth = fs * 0.08; ctx.strokeStyle = '#E8111F'; ctx.stroke();
        ctx.fillStyle = '#E8111F'; ctx.fillText(x.text, 0, fs * 0.04);
      } else if (x.style === 'cta') {
        const fs = W * 0.055; ctx.font = `800 ${fs}px "Kanit", sans-serif`; const tw = ctx.measureText(x.text).width + fs * 1.6, th = fs * 1.7, bob = 1 + 0.04 * Math.sin(age * 8);
        ctx.translate(W / 2, (x.y ?? 0.86) * H); ctx.scale(inA * bob, inA * bob);
        ctx.fillStyle = '#FF2D55'; rrect(ctx, -tw / 2, -th / 2, tw, th, th / 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(x.text, 0, 0);
      } else if (x.style === 'sticker') {
        const fs = W * 0.16; ctx.font = `${fs}px sans-serif`; ctx.translate((x.x ?? 0.8) * W, (x.y ?? 0.25) * H); ctx.rotate(0.12 * Math.sin(age * 4)); ctx.scale(inA, inA); ctx.fillText(x.text, 0, 0);
      } else { // label
        const fs = W * 0.04; ctx.font = `700 ${fs}px "Anuphan", sans-serif`; ctx.textAlign = 'left'; const tw = ctx.measureText(x.text).width + fs, th = fs * 1.6;
        ctx.translate((x.x ?? 0.06) * W, (x.y ?? 0.08) * H); ctx.globalAlpha *= Math.min(1, age / 0.2);
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; rrect(ctx, 0, -th / 2, tw, th, th / 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(x.text, fs / 2, 0);
      }
      ctx.restore();
    }
    // ---------- เล่น / หยุด / เลื่อน ----------
    audioGraph(dest) { // dest = ลำโพง (พรีวิว) หรือ MediaStreamDestination (ส่งออก)
      if (!this.ac) { this.ac = new AudioContext(); this.voice = this.ac.createGain(); this.mus = this.ac.createGain(); this.fx = this.ac.createGain(); this.mix = this.ac.createGain(); for (const n of [this.voice, this.mus, this.fx]) n.connect(this.mix);
        for (const m of this.media.values()) for (const v of m.v || []) { try { this.ac.createMediaElementSource(v).connect(this.voice); } catch { /* ต่อแล้ว */ } } }
      this.mix.disconnect(); this.mix.connect(dest || this.ac.destination); this.voice.gain.value = this.p.audio.voice;
    }
    music() { const m = this.p.audio.music; if (!m) return null; if (!this.mEl || this.mEl.dataset.src !== m.src) { this.mEl?.pause(); this.mEl = new Audio(this.resolve(m.src)); this.mEl.crossOrigin = 'anonymous'; this.mEl.dataset.src = m.src; try { this.ac.createMediaElementSource(this.mEl).connect(this.mus); } catch { /* */ } } return this.mEl; }
    scheduleAudio(fromT) { // เพลงลดเสียงตอนมีคนพูด + เอฟเฟกต์ตามเวลา
      const ac = this.ac, now = ac.currentTime, m = this.p.audio.music, g = this.mus.gain; g.cancelScheduledValues(now);
      if (m) { g.setValueAtTime(m.gain, now); // ระดับปกติ = gain · ตอนมีคนพูด = duck
        for (const [a, b] of K.speechSpans(this.p)) { if (b < fromT) continue; g.setTargetAtTime(m.duck, now + Math.max(0, a - fromT), 0.08); g.setTargetAtTime(m.gain, now + Math.max(0, b - fromT), 0.25); } }
      for (const s of this.p.audio.sfx) if (s.t >= fromT - 0.01) sfx(ac, this.fx, s.kind, now + (s.t - fromT), s.gain);
    }
    async play(dest) {
      if (this.playing) return; await loadFonts(); this.audioGraph(dest); await this.ac.resume();
      if (this.t >= this.D - 0.05) this.t = 0; this.playing = true; this.seg = -1; this.base = performance.now() - this.t * 1000;
      const mu = this.music(); if (mu) { mu.currentTime = (this.p.audio.music.offset || 0) + this.t; mu.play().catch(() => {}); }
      this.scheduleAudio(this.t); this.loop();
    }
    pause() { this.playing = false; cancelAnimationFrame(this.raf); for (const m of this.media.values()) { for (const v of m.v || []) v.pause(); m.ov?.pause(); } this.mEl?.pause(); if (this.ac) { this.mus.gain.cancelScheduledValues(0); this.fx.disconnect(); this.fx = this.ac.createGain(); this.fx.connect(this.mix); } }
    async seek(t) { const was = this.playing; if (was) this.pause(); this.t = Math.max(0, Math.min(this.D, t)); const a = K.at(this.p, this.t); if (a) { const m = this.media.get(a.s.src); if (m?.v) { const v = m.v[m.cur]; await seekTo(v, a.srcT); } } for (const o of K.overlaysAt(this.p, this.t)) { const ov = this.media.get(o.src)?.ov; if (ov) await seekTo(ov, o.in + this.t - o.t); } this.draw(this.t); this.onTime(this.t); if (was) this.play(); }
    loop() {
      if (!this.playing) return;
      const t = (performance.now() - this.base) / 1000; this.t = t;
      if (t >= this.D) { this.t = this.D; this.pause(); this.draw(this.D - 1e-3); this.onTime(this.D); this.onEnd?.(); return; }
      const L = K.layout(this.p), a = K.at(this.p, t);
      if (a) {
        const m = this.media.get(a.s.src);
        if (m?.v) {
          if (this.seg !== a.i) { // ชิ้นใหม่: ใช้ตัวที่เตรียมไว้ (ถ้าเตรียมถูกชิ้น) ไม่งั้นเลื่อนตัวปัจจุบัน
            for (const mm of this.media.values()) for (const v of mm.v || []) if (mm !== m || v !== mm.v[mm.cur]) v.pause();
            const other = m.v[1 - m.cur]; if (other.dataset.seg === String(a.i)) m.cur = 1 - m.cur;
            const v = m.v[m.cur]; v.playbackRate = a.s.speed || 1; if (Math.abs(v.currentTime - a.srcT) > 0.08) v.currentTime = a.srcT; v.play().catch(() => {}); this.seg = a.i;
            const nx = L[a.i + 1]; if (nx && nx.s.src === a.s.src) { const o = m.v[1 - m.cur]; o.dataset.seg = String(nx.i); o.currentTime = nx.s.in; } // เตรียมชิ้นถัดไป
          } else { const v = m.v[m.cur]; if (Math.abs(v.currentTime - a.srcT) > 0.25) v.currentTime = a.srcT; }
        }
      }
      this.syncOverlays(t, true); this.draw(t); this.onTime(t); this.raf = requestAnimationFrame(() => this.loop());
    }
    // ---------- ส่งออก: เล่นทั้งคลิปแบบเรียลไทม์แล้วอัดจาก canvas + เสียงที่มิกซ์แล้ว ----------
    async export({ onProgress, mime } = {}) {
      await loadFonts(); this.pause(); await this.seek(0);
      if (!this.ac) this.audioGraph(); const dest = this.ac.createMediaStreamDestination();
      const stream = new MediaStream([...this.cv.captureStream(this.p.fps).getVideoTracks(), ...dest.stream.getAudioTracks()]);
      const types = mime ? [mime] : ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const type = types.find(x => window.MediaRecorder?.isTypeSupported?.(x)); if (!type) throw new Error('เบราว์เซอร์นี้ส่งออกวิดีโอไม่ได้ ลองใช้ Chrome หรือแอป Kyber บนคอม');
      const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6, audioBitsPerSecond: 160e3 }), chunks = [];
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      const done = new Promise(ok => { rec.onstop = ok; });
      const prog = setInterval(() => onProgress?.(Math.min(1, this.t / this.D)), 250);
      rec.start(1000); this.onEnd = () => { this.onEnd = null; setTimeout(() => rec.stop(), 300); };
      await this.play(dest); await done; clearInterval(prog); onProgress?.(1); this.audioGraph();
      return new Blob(chunks, { type: type.split(';')[0] });
    }
    destroy() { this.pause(); for (const m of this.media.values()) for (const v of [...(m.v || []), ...(m.ov ? [m.ov] : [])]) { v.removeAttribute('src'); v.load(); } this.mEl?.pause(); this.ac?.close(); }
  }
  function wrap(ctx, text, maxW) { // เก็บเว้นวรรคเดิมของข้อความ · ตัดบรรทัดได้ทั้งตรงเว้นวรรคและระหว่างคำไทย
    const toks = []; String(text).split(/(\s+)/).forEach(chunk => { if (/^\s+$/.test(chunk)) toks.push(' '); else if (chunk) toks.push(...K.splitWords(chunk)); });
    const lines = ['']; for (const w of toks) { if (w === ' ') { if (lines.at(-1)) lines[lines.length - 1] += ' '; continue; } const tryL = lines.at(-1) + w; if (lines.at(-1).trim() && ctx.measureText(tryL).width > maxW) lines.push(w); else lines[lines.length - 1] = tryL; } return lines.map(l => l.trim()); }
  const seekTo = (v, t) => new Promise(ok => { if (!v.src) return ok(); if (Math.abs(v.currentTime - t) < 0.02 && v.readyState >= 2) return ok(); const done = () => { v.removeEventListener('seeked', done); ok(); }; v.addEventListener('seeked', done); v.currentTime = t; setTimeout(done, 3000); });
  window.ClipPlayer = ClipPlayer; window.ClipFonts = loadFonts; window.ClipSfx = sfx;
})();
