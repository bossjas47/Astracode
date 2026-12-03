// Kyber Clip Editor: ตัวแก้ไขไทม์ไลน์แบบ CapCut (เว็บ + แอปคอม) · พรีวิวและส่งออกในเครื่องลูกค้า (ClipCanvas)
// เปิดด้วย ClipEditor.open({ projects:[{id,title,proj}], resolve, pickLocal, save, say, exportTo })
(function () {
  const K = window.ClipKit, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = t => { t = Math.max(0, +t || 0); return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`; };
  const CSS = `
.ce2{position:fixed;inset:0;z-index:9000;background:var(--obsidian,#0e1116);color:var(--porcelain,#eef0f6);display:grid;grid-template-rows:auto 1fr auto auto;font:14px var(--font,system-ui)}
.ce2 header{display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--hair,rgba(255,255,255,.1))}
.ce2 header .sp{flex:1}.ce2 .st{font-size:12px;color:var(--ash,#a3abbd)}
.ce2 button{font:inherit;cursor:pointer;border-radius:10px;border:1px solid var(--hair,rgba(255,255,255,.14));background:var(--carbon,#1b202b);color:inherit;padding:6px 11px;min-height:34px}
.ce2 button.pri{background:#6b6ff5;border-color:#6b6ff5;color:#fff;font-weight:700}.ce2 button.on{background:rgba(107,111,245,.22);border-color:#6b6ff5}
.ce2 button:disabled{opacity:.45;cursor:default}.ce2 select,.ce2 input[type=text],.ce2 input[type=number],.ce2 textarea{font:inherit;background:var(--carbon,#1b202b);color:inherit;border:1px solid var(--hair,rgba(255,255,255,.14));border-radius:9px;padding:6px 8px;min-height:34px;width:100%}
.ce2 main{display:grid;grid-template-columns:1fr 340px;min-height:0}
.ce2 main>*{min-height:0;min-width:0}.ce2 .stage{position:relative;min-height:0;padding:10px;background:#000;overflow:hidden}
.ce2 .stage canvas{position:absolute;inset:10px;margin:auto;max-width:calc(100% - 20px);max-height:calc(100% - 20px);width:auto;height:auto;border-radius:8px;background:#111}
.ce2 aside{border-left:1px solid var(--hair,rgba(255,255,255,.1));display:flex;flex-direction:column;min-height:0}
.ce2 .tabs{display:flex;gap:4px;padding:8px;flex-wrap:wrap;border-bottom:1px solid var(--hair,rgba(255,255,255,.1))}.ce2 .tabs button{padding:5px 10px;min-height:30px;font-size:13px}
.ce2 .panel{overflow:auto;padding:12px;display:grid;gap:10px;align-content:start}
.ce2 .panel label{display:grid;gap:4px;font-size:12.5px;color:var(--ash,#a3abbd)}.ce2 .row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ce2 .styles{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ce2 .styles button{min-height:54px;font-weight:800;font-size:17px;background:#3a3f4b;paint-order:stroke fill}
.ce2 .ctl{display:flex;gap:6px;align-items:center;padding:6px 12px;border-top:1px solid var(--hair,rgba(255,255,255,.1));flex-wrap:wrap}.ce2 .ctl .time{font-variant-numeric:tabular-nums;min-width:110px;text-align:center}
.ce2 .tl{position:relative;overflow-x:auto;overflow-y:auto;height:276px;border-top:1px solid var(--hair,rgba(255,255,255,.1));background:var(--graphite,#151922);user-select:none;touch-action:pan-x}
.ce2 .tl-in{position:relative;height:100%}.ce2 .ruler{position:absolute;left:0;right:0;top:0;height:22px;border-bottom:1px solid var(--hair,rgba(255,255,255,.1));cursor:pointer}
.ce2 .ruler i{position:absolute;top:0;height:22px;border-left:1px solid rgba(255,255,255,.18);font-size:10.5px;color:var(--ash,#a3abbd);padding-left:3px;font-style:normal}
.ce2 .trk{position:absolute;left:0;right:0;height:38px}.ce2 .trk .lab{position:sticky;left:0;z-index:3;font-size:10.5px;color:var(--ash);background:var(--graphite,#151922);padding:2px 5px;border-radius:0 6px 6px 0;display:inline-block}
.ce2 .blk{position:absolute;top:4px;height:30px;border-radius:7px;overflow:hidden;white-space:nowrap;font-size:11.5px;padding:0 8px;display:flex;align-items:center;cursor:pointer;box-sizing:border-box}
.ce2 .blk.sel{outline:2px solid #fff;z-index:2}.ce2 .seg{background:#2e5bd8}.ce2 .txt{background:#b0459c}.ce2 .wd{background:#3a4152;padding:0 4px;font-size:11px}.ce2 .wd.hl{background:#a88b12}
.ce2 .h{position:absolute;top:0;bottom:0;width:10px;background:rgba(255,255,255,.35);cursor:ew-resize}.ce2 .h.l{left:0}.ce2 .h.r{right:0}
.ce2 .mk{position:absolute;top:9px;width:20px;height:20px;margin-left:-10px;display:grid;place-items:center;font-size:13px;cursor:grab;border-radius:5px;background:#1f8a5c}.ce2 .mk.z{background:#d9822b;transform:rotate(45deg)}.ce2 .mk.z span{transform:rotate(-45deg)}.ce2 .mk.sel{outline:2px solid #fff}
.ce2 .mus{position:absolute;top:30px;height:6px;border-radius:3px;background:#1f8a5c;opacity:.6}
.ce2 .ph{position:absolute;top:0;bottom:0;width:2px;background:#ff3b5c;z-index:5;pointer-events:none}.ce2 .ph::before{content:'';position:absolute;top:0;left:-5px;border:6px solid transparent;border-top-color:#ff3b5c}
.ce2 .ov{position:fixed;inset:0;background:rgba(0,0,0,.6);display:grid;place-items:center;z-index:9100}.ce2 .ov .box{background:var(--carbon,#1b202b);border-radius:16px;padding:22px;width:min(420px,92vw);display:grid;gap:12px}
.ce2 .bar{height:8px;border-radius:4px;background:#333;overflow:hidden}.ce2 .bar i{display:block;height:100%;background:#6b6ff5;width:0}
.ce2 .hint{font-size:12px;color:var(--ash,#a3abbd);line-height:1.5}
@media (max-width:760px){.ce2{grid-template-rows:auto minmax(0,1fr) auto auto}.ce2 main{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) minmax(0,34%)}.ce2 aside{border-left:0;border-top:1px solid var(--hair)}.ce2 .tl{height:210px}.ce2 header .st,.ce2 header>b{display:none}.ce2 header{flex-wrap:nowrap;padding:6px 8px;gap:6px}.ce2 header select{max-width:34vw}.ce2 .ctl{padding:5px 8px;gap:4px}.ce2 .ctl button{padding:5px 8px;font-size:12.5px;min-height:32px}.ce2 .ctl .time{min-width:auto;font-size:12px}.ce2 .tabs{flex-wrap:nowrap;overflow-x:auto}}`;
  let S = null;
  function open(o) {
    if (!document.getElementById('ce2-css')) { const st = document.createElement('style'); st.id = 'ce2-css'; st.textContent = CSS; document.head.appendChild(st); }
    close(); const el = document.createElement('div'); el.className = 'ce2'; document.body.appendChild(el);
    S = { o, el, i: 0, hist: [], fut: [], sel: null, pps: 60, tab: 'cap', saveT: 0 };
    el.innerHTML = `<header><b>ตัดต่อคลิป</b><select class="clipsel" style="width:auto;max-width:40vw">${o.projects.map((x, i) => `<option value="${i}">${esc(x.title || x.id)}</option>`).join('')}</select><button data-a="undo" title="ย้อนกลับ (Ctrl+Z)">↶</button><button data-a="redo" title="ทำซ้ำ">↷</button><span class="st"></span><span class="sp"></span><button class="pri" data-a="export">ส่งออก</button><button data-a="close" aria-label="ปิด">✕</button></header>
      <main><div class="stage"><canvas></canvas></div><aside><div class="tabs">${[['sel', 'ที่เลือก'], ['cap', 'ซับ'], ['txt', 'ข้อความ'], ['aud', 'เสียง'], ['vis', 'ภาพ'], ['ai', 'สั่ง AI']].map(([k, l]) => `<button data-tab="${k}">${l}</button>`).join('')}</div><div class="panel"></div></aside></main>
      <div class="ctl"><button data-a="play" style="min-width:64px">▶ เล่น</button><span class="time">0:00.0 / 0:00.0</span><button data-a="split" title="แยกชิ้นที่หัวอ่าน (S)">✂ แยก</button><button data-a="del" title="ลบที่เลือก (Delete)">🗑 ลบ</button><button data-a="addzoom">+ ซูม</button><button data-a="addtxt">+ ข้อความ</button><button data-a="addbroll" title="แทรกภาพหรือวิดีโอทับ">+ B-roll</button><button data-a="addsfx">+ เอฟเฟกต์</button><span style="flex:1"></span><button data-a="zout" title="ย่อไทม์ไลน์">−</button><button data-a="zin" title="ขยายไทม์ไลน์">+</button></div>
      <div class="tl"><div class="tl-in"></div></div>`;
    el.querySelector('.clipsel').onchange = e => load(+e.target.value);
    el.addEventListener('click', onClick); document.addEventListener('keydown', onKey);
    load(0);
  }
  function close() { if (!S) return; flushSave(); S.player?.destroy(); S.el.remove(); document.removeEventListener('keydown', onKey); const cb = S.o.onClose; S = null; cb?.(); }
  async function load(i) {
    flushSave(); S.i = i; S.hist = []; S.fut = []; S.sel = null;
    const it = S.o.projects[i]; S.p = K.normalize(it.proj);
    // ไฟล์ต้นฉบับ: คลาวด์ = ลิงก์ไฟล์ของงาน · ในเครื่อง = ให้ลูกค้าเลือกไฟล์ (เก็บ blob: ไว้ทั้งรอบ)
    S.urls ||= {};
    for (const s of S.p.sources) if (!S.urls[s.path]) { const r = S.o.resolve?.(s.path) || await S.o.pickLocal?.(s.path, S.p.video.some(g => g.src === s.id) ? 'video' : 'media'); S.urls[s.path] = r?.url || r; }
    if (S.p.audio.music && !S.urls[S.p.audio.music.src]) S.urls[S.p.audio.music.src] = S.o.resolve?.(S.p.audio.music.src) || null;
    S.player?.destroy();
    S.player = new ClipPlayer(S.el.querySelector('canvas'), S.p, { resolve: p => S.urls[p] || '', onTime: t => onTime(t) });
    S.player.onEnd = () => playBtn(false);
    S.pps = Math.max(20, Math.min(160, (S.el.querySelector('.tl').clientWidth - 60) / Math.max(1, S.player.D)));
    renderAll();
  }
  // ---------- เปลี่ยนแปลง: บันทึกประวัติ (ย้อนกลับได้) · ชิ้นวิดีโอเปลี่ยน = ย้ายซับ/ซูม/เอฟเฟกต์ตามเนื้อหา ----------
  function commit(fn, { anchor = false, keepHist = false, light = false } = {}) {
    const old = S.p; if (!keepHist) { S.hist.push(JSON.stringify(old)); if (S.hist.length > 80) S.hist.shift(); S.fut = []; }
    let next = JSON.parse(JSON.stringify(old)); next = fn(next) || next; next = K.normalize(next);
    if (anchor) next = K.normalize(K.reanchor(old, next));
    S.p = next; S.player.setProject(next); if (light) { renderTL(); onTime(S.player.t); } else renderAll(); scheduleSave();
  }
  const undo = () => { if (!S.hist.length) return; S.fut.push(JSON.stringify(S.p)); S.p = JSON.parse(S.hist.pop()); S.player.setProject(S.p); S.sel = null; renderAll(); scheduleSave(); };
  const redo = () => { if (!S.fut.length) return; S.hist.push(JSON.stringify(S.p)); S.p = JSON.parse(S.fut.pop()); S.player.setProject(S.p); S.sel = null; renderAll(); scheduleSave(); };
  function scheduleSave() { clearTimeout(S.saveT); status('ยังไม่บันทึก'); S.saveT = setTimeout(flushSave, 1200); }
  // หาหน้าคนทุกครึ่งวินาที (MediaPipe ในเครื่อง) → p.track · หลายไฟล์ต้นฉบับ = รวมเส้นทางตามเวลา
  async function faceTrack() {
    const btn = S.el.querySelector('[data-a=face]'); if (btn) btn.disabled = true;
    try {
      if (!window.ClipFace) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = '/clipface.js'; sc.onload = ok; sc.onerror = () => no(new Error('โหลดตัวหาหน้าไม่ได้')); document.head.appendChild(sc); });
      status('กำลังโหลดตัวหาหน้า…'); const p = S.p, srcs = [...new Set(p.video.map(g => g.src))], all = [];
      for (let k = 0; k < srcs.length; k++) { const src = p.sources.find(x => x.id === srcs[k]); const url = src && S.urls[src.path]; if (!url) continue;
        const tr = await ClipFace.track(url, p, { src: srcs[k], onProgress: f => status(`หาหน้าคน ${Math.round(((k + f) / srcs.length) * 100)}%`) }); all.push(...tr); }
      if (!S || S.p !== p) return;
      if (!all.length) { status("ไม่เจอหน้าคนในคลิปนี้"); return renderPanel(); }
      commit(q => { q.track = all.sort((a, b) => a.t - b.t); }); status(`ครอปตามหน้าแล้ว (${all.length} จุด)`);
    } catch (e) { status('หาหน้าไม่สำเร็จ: ' + e.message); if (btn) btn.disabled = false; }
  }
  async function flushSave() { if (!S || !S.saveT) return; clearTimeout(S.saveT); S.saveT = 0; const it = S.o.projects[S.i]; it.proj = S.p; try { await S.o.save?.(it.id, S.p); status('บันทึกแล้ว'); } catch (e) { status('บันทึกไม่สำเร็จ: ' + e.message); } }
  const status = t => { const s = S?.el.querySelector('.st'); if (s) s.textContent = t; };
  // ---------- ไทม์ไลน์ ----------
  function renderAll() { renderTL(); renderPanel(); onTime(S.player.t); S.el.querySelector('[data-a=undo]').disabled = !S.hist.length; S.el.querySelector('[data-a=redo]').disabled = !S.fut.length; }
  function renderTL() {
    const p = S.p, D = K.duration(p), pps = S.pps, x = t => (t * pps + 30) + 'px', w = d => Math.max(4, d * pps) + 'px', sel = (k, i) => S.sel?.k === k && S.sel.i === i ? ' sel' : '';
    const step = pps > 90 ? 1 : pps > 35 ? 2 : pps > 15 ? 5 : 10; let ruler = ''; for (let t = 0; t <= D + 0.01; t += step) ruler += `<i style="left:${x(t)}">${fmt(t).replace(/\.\d$/, '')}</i>`;
    const segs = K.layout(p).map(({ i, t0, t1, s }) => `<div class="blk seg${sel('seg', i)}" data-k="seg" data-i="${i}" style="left:${x(t0)};width:${w(t1 - t0)}"><span class="h l" data-h="l"></span>${s.speed !== 1 ? s.speed + '× ' : ''}${s.transition?.type !== 'none' ? '◆ ' : ''}ชิ้น ${i + 1}<span class="h r" data-h="r"></span></div>`).join('');
    const words = (p.captions.words || []).map((wd, i) => `<div class="blk wd${wd.hl ? ' hl' : ''}${sel('word', i)}" data-k="word" data-i="${i}" style="left:${x(wd.t)};width:${w(wd.e - wd.t)}">${esc(wd.w)}${wd.emoji || ''}</div>`).join('');
    const texts = (p.texts || []).map((tx, i) => `<div class="blk txt${sel('text', i)}" data-k="text" data-i="${i}" style="left:${x(tx.t)};width:${w(tx.e - tx.t)}"><span class="h l" data-h="l"></span>${esc(tx.text)}<span class="h r" data-h="r"></span></div>`).join('');
    const zooms = (p.zooms || []).map((z, i) => `<div class="mk z${sel('zoom', i)}" data-k="zoom" data-i="${i}" style="left:${x(z.t)}" title="ซูม ${z.zoom}×"><span>🔍</span></div>`).join('');
    const ic = { whoosh: '💨', pop: '💥', ding: '🔔', swoosh: '〰', click: '•', boom: '💣' };
    const sfx = (p.audio.sfx || []).map((s, i) => `<div class="mk${sel('sfx', i)}" data-k="sfx" data-i="${i}" style="left:${x(s.t)}" title="${s.kind}">${ic[s.kind] || '♪'}</div>`).join('');
    const ovs = (p.overlays || []).map((o, i) => `<div class="blk txt br${sel('ov', i)}" data-k="ov" data-i="${i}" style="left:${x(o.t)};width:${w(o.e - o.t)}"><span class="h l" data-h="l"></span>${o.mode === 'pip' ? '▣ ' : '■ '}${esc((p.sources.find(q => q.id === o.src)?.path || '').split('/').pop())}<span class="h r" data-h="r"></span></div>`).join('');
    const mus = p.audio.music ? `<div class="mus" style="left:${x(0)};width:${w(D)}"></div>` : '';
    const row = (top, lab, html) => `<div class="trk" style="top:${top}px"><span class="lab">${lab}</span>${html}</div>`;
    S.el.querySelector('.tl-in').style.width = (D * pps + 80) + 'px';
    S.el.querySelector('.tl-in').innerHTML = `<div class="ruler"><span style="position:absolute;inset:0" data-ruler="1"></span>${ruler}</div>` + row(26, 'วิดีโอ', segs) + row(66, 'B-roll', ovs) + row(106, 'ซับ', words) + row(146, 'ข้อความ', texts) + row(186, 'ซูม', zooms) + row(226, 'เสียง', sfx + mus) + `<div class="ph"></div>`;
    bindTL();
  }
  function onTime(t) {
    if (!S) return; const D = S.player.D, ph = S.el.querySelector('.ph'); if (ph) ph.style.left = (t * S.pps + 30) + 'px';
    S.el.querySelector('.time').textContent = `${fmt(t)} / ${fmt(D)}`;
    const tl = S.el.querySelector('.tl'); if (S.player.playing) { const px = t * S.pps + 30; if (px > tl.scrollLeft + tl.clientWidth - 60 || px < tl.scrollLeft) tl.scrollLeft = px - 80; }
  }
  const tOf = (ev, tl) => { const r = tl.querySelector('.tl-in').getBoundingClientRect(); return Math.max(0, (ev.clientX - r.left - 30) / S.pps); };
  function bindTL() {
    const tl = S.el.querySelector('.tl');
    tl.onpointerdown = ev => {
      const blk = ev.target.closest('[data-k]'), h = ev.target.dataset.h;
      if (!blk) { S.player.seek(tOf(ev, tl)); const mv = e => S.player.seek(tOf(e, tl)), up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); return; }
      const k = blk.dataset.k, i = +blk.dataset.i; S.sel = { k, i }; S.tab = 'sel';
      const x0 = ev.clientX, start = JSON.parse(JSON.stringify(S.p)); let moved = false;
      const mv = e => {
        const dt = (e.clientX - x0) / S.pps; if (!moved && Math.abs(e.clientX - x0) < 4) return; if (!moved) { moved = true; S.hist.push(JSON.stringify(start)); S.fut = []; }
        const p = JSON.parse(JSON.stringify(start));
        if (k === 'seg' && h) { const s = p.video[i], d = dt * (s.speed || 1); if (h === 'l') s.in = Math.min(s.out - 0.1, Math.max(0, s.in + d)); else s.out = Math.max(s.in + 0.1, s.out + d); }
        else if (k === 'text') { const tx = p.texts[i]; if (h === 'l') tx.t = Math.min(tx.e - 0.2, Math.max(0, tx.t + dt)); else if (h === 'r') tx.e = Math.max(tx.t + 0.2, tx.e + dt); else { const d = tx.e - tx.t; tx.t = Math.max(0, tx.t + dt); tx.e = tx.t + d; } }
        else if (k === 'ov') { const o = p.overlays[i]; if (h === 'l') { const n = Math.min(o.e - 0.2, Math.max(0, o.t + dt)); o.in = Math.max(0, o.in + (n - o.t)); o.t = n; } else if (h === 'r') o.e = Math.max(o.t + 0.2, o.e + dt); else { const d = o.e - o.t; o.t = Math.max(0, o.t + dt); o.e = o.t + d; } }
        else if (k === 'zoom') p.zooms[i].t = Math.max(0, p.zooms[i].t + dt);
        else if (k === 'sfx') p.audio.sfx[i].t = Math.max(0, p.audio.sfx[i].t + dt);
        else if (k === 'word') { const wd = p.captions.words[i], d = wd.e - wd.t; wd.t = Math.max(0, wd.t + dt); wd.e = wd.t + d; }
        S.p = K.normalize(p); S.player.setProject(S.p); renderTL();
      };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
        if (moved && k === 'seg') { S.p = K.normalize(K.reanchor(start, S.p)); S.player.setProject(S.p); }
        if (moved) scheduleSave(); renderAll();
        if (!moved) { const t = k === 'seg' ? K.layout(S.p)[i]?.t0 : k === 'word' ? S.p.captions.words[i]?.t : k === 'text' ? S.p.texts[i]?.t : k === 'ov' ? S.p.overlays[i]?.t : k === 'zoom' ? S.p.zooms[i]?.t : S.p.audio.sfx[i]?.t; if (t != null && k !== 'seg') S.player.seek(t); } };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    };
  }
  // ---------- แผงตั้งค่า ----------
  function renderPanel() {
    S.el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab));
    const P = S.el.querySelector('.panel'), p = S.p, cap = p.captions, cs = K.CAPTION_STYLES[cap.style] || K.CAPTION_STYLES.pop;
    const opt = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${l}</option>`).join('');
    const rng = (id, v, a, b, st) => `<input type="range" id="${id}" min="${a}" max="${b}" step="${st}" value="${v}">`;
    let h = '';
    if (S.tab === 'sel') {
      const s = S.sel;
      if (!s) h = '<p class="hint">แตะชิ้นบนไทม์ไลน์เพื่อแก้ · ลากขอบชิ้นวิดีโอเพื่อตัดหัวท้าย · ลากข้อความ/ซูม/เอฟเฟกต์เพื่อย้ายเวลา · แตะไม้บรรทัดเพื่อเลื่อนหัวอ่าน<br>ปุ่มลัด: Space เล่น/หยุด · S แยกชิ้น · Delete ลบ · Ctrl+Z ย้อนกลับ</p>';
      else if (s.k === 'seg') { const g = p.video[s.i]; if (g) h = `<b>ชิ้นวิดีโอ ${s.i + 1}</b><div class="row2"><label>ความเร็ว<select data-f="speed">${opt([[0.5, '0.5×'], [0.75, '0.75×'], [1, '1×'], [1.25, '1.25×'], [1.5, '1.5×'], [2, '2×']].map(([a, b]) => [String(a), b]), String(g.speed))}</select></label><label>ภาพ<select data-f="fit">${opt([['crop', 'ครอปเต็มจอ'], ['blur', 'ทั้งภาพ + พื้นเบลอ']], g.fit)}</select></label></div>
        <label>ตำแหน่งครอป (ซ้าย-ขวา) ${rng('cx', g.crop?.x ?? 0.5, 0, 1, 0.01)}</label><label>ตำแหน่งครอป (บน-ล่าง) ${rng('cy', g.crop?.y ?? 0.42, 0, 1, 0.01)}</label><label>ซูมทั้งชิ้น ${rng('cz', g.crop?.zoom ?? 1, 1, 2, 0.01)}</label>${p.track?.length ? `<label><span><input type="checkbox" data-f="ctr"${g.crop?.track === false ? '' : ' checked'}> กรอบเลื่อนตามหน้าคน</span></label>` : ''}
        <div class="row2"><label>ทรานซิชันเข้าชิ้นนี้<select data-f="tr">${opt([['none', 'ไม่มี'], ['fade', 'จางเข้า'], ['zoom', 'ซูมพุ่ง'], ['slide', 'ปัดเข้า'], ['blur', 'เบลอเข้า'], ['flash', 'แฟลช']], g.transition?.type)}</select></label><label>ช่วงเวลา (วิ)<input type="number" data-f="trd" min="0.1" max="1.5" step="0.1" value="${g.transition?.dur || 0.3}"></label></div>
        <div class="row2"><button data-a="segl">◀ ย้ายไปก่อน</button><button data-a="segr">ย้ายไปหลัง ▶</button></div><div class="row2"><button data-a="split">✂ แยกที่หัวอ่าน</button><button data-a="del">🗑 ลบชิ้นนี้</button></div>`; }
      else if (s.k === 'word') { const wd = cap.words[s.i]; if (wd) h = `<b>คำในซับ</b><label>ข้อความ<input type="text" data-f="ww" value="${esc(wd.w)}"></label><label><span><input type="checkbox" data-f="whl"${wd.hl ? ' checked' : ''}> ไฮไลต์คำนี้ (สีเน้น)</span></label><label>อิโมจิต่อท้าย<input type="text" data-f="wem" value="${esc(wd.emoji || '')}" placeholder="🔥"></label><div class="row2"><button data-a="wzoom">+ ซูมที่คำนี้</button><button data-a="del">🗑 ลบคำนี้</button></div>`; }
      else if (s.k === 'text') { const tx = p.texts[s.i]; if (tx) h = `<b>ข้อความบนจอ</b><label>ข้อความ<input type="text" data-f="tt" value="${esc(tx.text)}"></label><label>แบบ<select data-f="ts">${opt([['hook', 'หัวข้อเปิด'], ['tag', 'ป้ายราคา'], ['cta', 'ปุ่มชวนกด'], ['label', 'ป้ายเล็ก'], ['sticker', 'สติกเกอร์อิโมจิ']], tx.style)}</select></label><label>ตำแหน่งแนวนอน ${rng('tx', tx.x ?? 0.5, 0, 1, 0.01)}</label><label>ตำแหน่งแนวตั้ง ${rng('ty', tx.y ?? ({ hook: 0.17, tag: 0.36, cta: 0.86, label: 0.08, sticker: 0.25 }[tx.style] ?? 0.5), 0, 1, 0.01)}</label><button data-a="del">🗑 ลบข้อความ</button>`; }
      else if (s.k === 'ov') { const o = p.overlays[s.i]; if (o) h = `<b>B-roll</b><div class="hint">${esc((p.sources.find(q => q.id === o.src)?.path || '').split('/').pop())}</div><label>แบบ<select data-f="om">${opt([['full', 'เต็มจอ (ทับภาพหลัก)'], ['pip', 'กรอบเล็ก (ภาพซ้อน)']], o.mode)}</select></label>${o.mode === 'pip' ? `<label>ขนาด ${rng('os', o.size, 0.15, 0.9, 0.01)}</label><label>ตำแหน่งแนวนอน ${rng('ox', o.x, 0, 1, 0.01)}</label><label>ตำแหน่งแนวตั้ง ${rng('oy', o.y, 0, 1, 0.01)}</label>` : ''}<label>ยาว (วิ)<input type="number" data-f="od" min="0.2" max="60" step="0.1" value="${(o.e - o.t).toFixed(1)}"></label><button data-a="del">🗑 ลบ B-roll</button>`; }
      else if (s.k === 'zoom') { const z = p.zooms[s.i]; if (z) h = `<b>ซูมเน้น</b><label>ระดับซูม ${rng('zz', z.zoom, 1, 2, 0.01)}</label><label>ค้างไว้ (วิ)<input type="number" data-f="zd" min="0.2" max="10" step="0.1" value="${z.dur}"></label><button data-a="del">🗑 ลบซูม</button>`; }
      else if (s.k === 'sfx') { const x = p.audio.sfx[s.i]; if (x) h = `<b>เสียงเอฟเฟกต์</b><label>เสียง<select data-f="sk">${opt(K.SFX.map(k => [k, { whoosh: 'วูบ (whoosh)', pop: 'ป๊อป', ding: 'ติ๊ง', swoosh: 'ฟิ้ว', click: 'คลิก', boom: 'ตูม' }[k]]), x.kind)}</select></label><label>ความดัง ${rng('sg', x.gain, 0, 1, 0.05)}</label><div class="row2"><button data-a="sfxtest">▶ ฟัง</button><button data-a="del">🗑 ลบ</button></div>`; }
      if (!h) h = '<p class="hint">ไม่ได้เลือกอะไร</p>';
    } else if (S.tab === 'cap') {
      h = `<label><span><input type="checkbox" data-f="con"${cap.on !== false ? ' checked' : ''}> แสดงซับ</span></label><div class="styles">${Object.entries(K.CAPTION_STYLES).map(([k, st]) => `<button data-style="${k}" class="${k === cap.style ? 'on' : ''}" style="font-family:${st.font};color:${st.color};${st.stroke ? `-webkit-text-stroke:4px ${st.stroke};` : ''}${st.shadow ? `text-shadow:0 0 10px ${st.color};` : ''}${st.box && st.boxAll ? `background:${st.box};` : ''}">${st.label}</button>`).join('')}</div>
        <label>คำต่อบรรทัด ${rng('cw', cap.words_per || cs.words, 1, 8, 1)}</label><label>ขนาดตัวอักษร ${rng('csz', (cap.custom?.size || cs.size) / cs.size, 0.6, 1.6, 0.05)}</label><label>ตำแหน่งแนวตั้ง ${rng('cpos', cap.custom?.pos ?? cs.pos, 0.15, 0.92, 0.01)}</label>
        <p class="hint">แตะคำบนแทร็ก "ซับ" เพื่อแก้คำผิด ไฮไลต์ หรือใส่อิโมจิ</p>`;
    } else if (S.tab === 'txt') {
      h = `<p class="hint">ใส่ที่หัวอ่าน (เส้นสีแดง) แล้วลากบนแทร็กเพื่อย้ายเวลา</p><div class="row2"><button data-add="hook">+ หัวข้อเปิด</button><button data-add="tag">+ ป้ายราคา</button><button data-add="cta">+ ปุ่มชวนกด</button><button data-add="label">+ ป้ายเล็ก</button><button data-add="sticker">+ สติกเกอร์</button></div>`;
    } else if (S.tab === 'aud') {
      const m = p.audio.music;
      h = `<label>เสียงพูด ${rng('av', p.audio.voice, 0, 2, 0.05)}</label><b>เพลงประกอบ</b>${m ? `<div class="hint">ใช้: ${esc(m.src.split('/').pop())}</div><label>ความดังเพลง ${rng('mg', m.gain, 0, 1, 0.05)}</label><label>ตอนมีคนพูด เพลงเบาลงเหลือ ${rng('md', m.duck, 0, 1, 0.05)}</label><div class="row2"><button data-a="music">เปลี่ยนเพลง</button><button data-a="nomusic">เอาเพลงออก</button></div>` : `<button data-a="music">+ เลือกเพลงจากเครื่อง</button><p class="hint">ใช้เพลงที่คุณมีสิทธิ์ใช้ (เพลงติดลิขสิทธิ์อาจถูก TikTok ปิดเสียง) · เพลงจะเบาลงเองตอนมีคนพูด</p>`}
        <b>เสียงเอฟเฟกต์ (ใส่ที่หัวอ่าน)</b><div class="row2">${K.SFX.map(k => `<button data-sfx="${k}">+ ${{ whoosh: 'วูบ', pop: 'ป๊อป', ding: 'ติ๊ง', swoosh: 'ฟิ้ว', click: 'คลิก', boom: 'ตูม' }[k]}</button>`).join('')}</div>`;
    } else if (S.tab === 'vis') {
      h = `<label>เทมเพลต (เปลี่ยนทั้งคลิปในคลิกเดียว)<select data-f="tpl">${opt([['', '— เลือกเทมเพลต —'], ...Object.entries(K.TEMPLATES).map(([k, v]) => [k, v.label])], p.template || '')}</select></label>
        <label>ฟิลเตอร์สี<select data-f="flt">${opt([['none', 'ไม่มี'], ['warm', 'อบอุ่น'], ['cool', 'เย็น'], ['vivid', 'สีสด'], ['film', 'ฟิล์ม'], ['bw', 'ขาวดำ']], p.filter)}</select></label>
        <label>ทรานซิชันทุกจุดตัด<select data-f="trall">${opt([['keep', '— ไม่เปลี่ยน —'], ['none', 'ไม่มี'], ['fade', 'จางเข้า'], ['zoom', 'ซูมพุ่ง'], ['slide', 'ปัดเข้า'], ['blur', 'เบลอเข้า'], ['flash', 'แฟลช']], 'keep')}</select></label>
        <button data-a="altzoom">ซูมสลับทุกชิ้น (กันคนดูเบื่อ)</button><button data-a="nozoom">ล้างซูมทั้งหมด</button>
        <b style="margin-top:6px">ครอปตามหน้าคน</b><button class="pri" data-a="face">${p.track?.length ? 'หาหน้าใหม่อีกครั้ง' : 'ครอปตามหน้าคนอัตโนมัติ'}</button>${p.track?.length ? `<button data-a="noface">เลิกตามหน้า (กลับเป็นครอปคงที่)</button><p class="hint">กรอบเลื่อนตามหน้าแล้ว ${p.track.length} จุด · ปิดเฉพาะชิ้นได้ที่แท็บ "ที่เลือก"</p>` : '<p class="hint">เหมาะกับคลิปแนวนอนที่คนพูดขยับไปมา · ประมวลผลในเครื่องคุณ ไม่อัปโหลดวิดีโอ</p>'}`;
    } else if (S.tab === 'ai') {
      h = S.o.say ? `<label>บอก AI ว่าอยากแก้อะไร<textarea id="aitx" rows="4" placeholder="เช่น ตัดช่วงที่พูดซ้ำออก, ซับใหญ่ขึ้น, ใส่ป้ายราคา 299 ตอนพูดถึงราคา, เพิ่มซูมให้มันส์ขึ้น"></textarea></label><button class="pri" data-a="ai">ส่งให้ AI แก้</button><p class="hint">AI จะแก้ไทม์ไลน์ของคลิปนี้ให้ เสร็จแล้วกด "โหลดใหม่" เพื่อดูผล</p><button data-a="reload">โหลดใหม่</button>` : '<p class="hint">สั่ง AI ได้เมื่อเปิดจากงาน Harness</p>';
    }
    P.innerHTML = h; bindPanel(P);
  }
  function bindPanel(P) {
    const on = (sel, ev, fn) => P.querySelectorAll(sel).forEach(e => e.addEventListener(ev, fn));
    const s = S.sel, num = v => +v;
    const live = (fn, anchor) => e => commit(p => { fn(p, e.target); }, { anchor });
    // ที่เลือก
    on('[data-f=speed]', 'change', live((p, t) => { p.video[s.i].speed = num(t.value); }, true));
    on('[data-f=fit]', 'change', live((p, t) => { p.video[s.i].fit = t.value; }));
    on('[data-f=ctr]', 'change', live((p, t) => { const c = p.video[s.i].crop ||= { x: 0.5, y: 0.42, zoom: 1 }; if (t.checked) delete c.track; else c.track = false; }));
    on('#cx,#cy,#cz', 'input', e => commit(p => { const g = p.video[s.i]; g.crop ||= {}; g.crop[{ cx: 'x', cy: 'y', cz: 'zoom' }[e.target.id]] = num(e.target.value); }, { keepHist: true, light: true }));
    on('[data-f=tr],[data-f=trd]', 'change', () => commit(p => { p.video[s.i].transition = { type: P.querySelector('[data-f=tr]').value, dur: num(P.querySelector('[data-f=trd]').value) }; }));
    on('[data-f=ww]', 'change', live((p, t) => { p.captions.words[s.i].w = t.value; }));
    on('[data-f=whl]', 'change', live((p, t) => { p.captions.words[s.i].hl = t.checked; }));
    on('[data-f=wem]', 'change', live((p, t) => { p.captions.words[s.i].emoji = t.value.trim(); }));
    on('[data-f=tt]', 'change', live((p, t) => { p.texts[s.i].text = t.value; }));
    on('[data-f=ts]', 'change', live((p, t) => { p.texts[s.i].style = t.value; }));
    on('#tx,#ty', 'input', e => commit(p => { p.texts[s.i][e.target.id === 'tx' ? 'x' : 'y'] = num(e.target.value); }, { keepHist: true, light: true }));
    on('#zz', 'input', e => commit(p => { p.zooms[s.i].zoom = num(e.target.value); }, { keepHist: true, light: true }));
    on('[data-f=zd]', 'change', live((p, t) => { p.zooms[s.i].dur = num(t.value); }));
    // B-roll
    on('[data-f=om]', 'change', live((p, t) => { p.overlays[s.i].mode = t.value; }));
    on('#os,#ox,#oy', 'input', e => commit(p => { p.overlays[s.i][{ os: 'size', ox: 'x', oy: 'y' }[e.target.id]] = num(e.target.value); }, { keepHist: true, light: true }));
    on('[data-f=od]', 'change', live((p, t) => { const o = p.overlays[s.i]; o.e = Math.min(K.duration(p), o.t + Math.max(0.2, num(t.value))); }));
    on('[data-f=sk]', 'change', live((p, t) => { p.audio.sfx[s.i].kind = t.value; }));
    on('#sg', 'input', e => commit(p => { p.audio.sfx[s.i].gain = num(e.target.value); }, { keepHist: true, light: true }));
    // ซับ
    on('[data-f=con]', 'change', live((p, t) => { p.captions.on = t.checked; }));
    on('[data-style]', 'click', e => commit(p => { p.captions.style = e.currentTarget.dataset.style; delete p.captions.custom; delete p.captions.words_per; }));
    on('#cw', 'input', e => commit(p => { p.captions.words_per = num(e.target.value); }, { keepHist: true, light: true }));
    on('#csz,#cpos', 'input', e => commit(p => { const base = K.CAPTION_STYLES[p.captions.style] || K.CAPTION_STYLES.pop; p.captions.custom ||= {}; if (e.target.id === 'csz') p.captions.custom.size = base.size * num(e.target.value); else p.captions.custom.pos = num(e.target.value); }, { keepHist: true, light: true }));
    // เสียง
    on('#av', 'input', e => commit(p => { p.audio.voice = num(e.target.value); }, { keepHist: true, light: true }));
    on('#mg,#md', 'input', e => commit(p => { p.audio.music[e.target.id === 'mg' ? 'gain' : 'duck'] = num(e.target.value); }, { keepHist: true, light: true }));
    on('[data-sfx]', 'click', e => commit(p => { p.audio.sfx.push({ t: S.player.t, kind: e.currentTarget.dataset.sfx, gain: 0.6 }); }));
    // ภาพ
    on('[data-f=flt]', 'change', live((p, t) => { p.filter = t.value; }));
    on('[data-f=tpl]', 'change', e => { if (!e.target.value) return; const v = e.target.value; commit(p => Object.assign(p, K.applyTemplate(p, v))); status('ใช้เทมเพลต ' + K.TEMPLATES[v].label); });
    on('[data-f=trall]', 'change', e => { if (e.target.value === 'keep') return; commit(p => { p.video.forEach((g, i) => { g.transition = i ? { type: e.target.value, dur: 0.3 } : { type: 'none', dur: 0 }; }); }); });
    // ข้อความ
    on('[data-add]', 'click', e => { const st = e.currentTarget.dataset.add, txt = { hook: 'หัวข้อเปิด', tag: '฿299', cta: 'กดตะกร้าเลย', label: 'ป้าย', sticker: '🔥' }[st]; commit(p => { p.texts.push({ t: S.player.t, e: Math.min(K.duration(p), S.player.t + (st === 'hook' ? 2.5 : 3)), text: txt, style: st }); S.sel = { k: 'text', i: p.texts.length - 1 }; S.tab = 'sel'; }); });
    // เลื่อน slider = เก็บประวัติครั้งเดียวต่อการลาก
    P.querySelectorAll('input[type=range]').forEach(r => { r.addEventListener('pointerdown', () => { S.hist.push(JSON.stringify(S.p)); S.fut = []; }); r.addEventListener('change', () => { S.el.querySelector('[data-a=undo]').disabled = !S.hist.length; }); });
  }
  // ---------- ปุ่ม ----------
  async function onClick(ev) {
    const b = ev.target.closest('button'); if (!b || !S) return;
    const a = b.dataset.a, tab = b.dataset.tab; if (tab) { S.tab = tab; return renderPanel(); }
    if (!a) return;
    const s = S.sel, t = S.player.t;
    if (a === 'close') return close();
    if (a === 'undo') return undo(); if (a === 'redo') return redo();
    if (a === 'play') return S.player.playing ? (S.player.pause(), playBtn(false)) : (await S.player.play(), playBtn(true));
    if (a === 'split') return commit(p => K.splitAt(p, t));
    if (a === 'del') return delSel();
    if (a === 'zin' || a === 'zout') { S.pps = Math.max(8, Math.min(240, S.pps * (a === 'zin' ? 1.4 : 1 / 1.4))); return renderTL(), onTime(S.player.t); }
    if (a === 'addzoom' || a === 'wzoom') return commit(p => { p.zooms.push({ t: a === 'wzoom' ? p.captions.words[s.i].t : t, zoom: 1.25, dur: 1, ramp: 0.18 }); S.sel = { k: 'zoom', i: p.zooms.length - 1 }; S.tab = 'sel'; });
    if (a === 'addtxt') { S.tab = 'txt'; return renderPanel(); }
    if (a === 'addsfx') { S.tab = 'aud'; return renderPanel(); }
    if (a === 'segl' || a === 'segr') return commit(p => { const j = s.i + (a === 'segl' ? -1 : 1); if (j < 0 || j >= p.video.length) return; [p.video[s.i], p.video[j]] = [p.video[j], p.video[s.i]]; S.sel = { k: 'seg', i: j }; }, { anchor: true });
    if (a === 'sfxtest') { const x = S.p.audio.sfx[s.i]; const ac = new AudioContext(); window.ClipSfx(ac, ac.destination, x.kind, ac.currentTime + 0.05, x.gain); return; }
    if (a === 'altzoom') return commit(p => { p.video.forEach((g, i) => { g.crop = { ...(g.crop || {}), zoom: i % 2 ? 1.12 : 1 }; }); });
    if (a === 'nozoom') return commit(p => { p.zooms = []; p.video.forEach(g => { if (g.crop) g.crop.zoom = 1; }); });
    if (a === 'music') { const url = await S.o.pickLocal?.('', 'audio'); if (!url) return; const name = url.name || 'music'; S.urls[name] = url.url || url; return commit(p => { p.audio.music = { src: name, gain: 0.35, duck: 0.12 }; }); }
    if (a === 'nomusic') return commit(p => { p.audio.music = null; });
    if (a === 'ai') { const tx = S.el.querySelector('#aitx').value.trim(); if (!tx) return; await flushSave(); const it = S.o.projects[S.i]; try { await S.o.say(tx, it.id); status('ส่งให้ AI แล้ว'); S.el.querySelector('#aitx').value = ''; } catch (e) { status('ส่งไม่สำเร็จ: ' + e.message); } return; }
    if (a === 'face') return faceTrack();
    if (a === 'addbroll') { const r = await S.o.pickLocal?.('', 'media'); if (!r) return; const url = r.url || r, name = r.name || 'broll', img = /^image\//.test(r.type || '') || /\.(png|jpe?g|webp|gif|avif)$/i.test(name);
      let path = 'broll/' + name, n = 1; while (S.p.sources.some(q => q.path === path)) path = `broll/${n++}-${name}`; S.urls[path] = url;
      const id = 'b' + Date.now().toString(36), t = S.player.t, D = K.duration(S.p);
      return commit(p => { p.sources.push({ id, path, kind: img ? 'image' : 'video' }); p.overlays ||= []; p.overlays.push({ src: id, t: Math.min(t, Math.max(0, D - 0.5)), e: Math.min(D, t + 2.5), in: 0, mode: 'full', x: 0.7, y: 0.3, size: 0.45 }); S.sel = { k: 'ov', i: p.overlays.length - 1 }; S.tab = 'sel'; }); }
    if (a === 'noface') return commit(p => { p.track = []; });
    if (a === 'reload') { const it = S.o.projects[S.i]; const fresh = await S.o.reload?.(it.id).catch(() => null); if (fresh) { it.proj = fresh; load(S.i); status('โหลดใหม่แล้ว'); } return; }
    if (a === 'export') return exportNow();
  }
  const playBtn = on => { const b = S?.el.querySelector('[data-a=play]'); if (b) b.textContent = on ? '❚❚ หยุด' : '▶ เล่น'; };
  function delSel() {
    const s = S.sel; if (!s) return;
    commit(p => {
      if (s.k === 'seg') { if (p.video.length > 1) p.video.splice(s.i, 1); }
      else if (s.k === 'word') p.captions.words.splice(s.i, 1); else if (s.k === 'text') p.texts.splice(s.i, 1);
      else if (s.k === 'ov') { const o = p.overlays.splice(s.i, 1)[0]; if (o && !p.overlays.some(q => q.src === o.src) && !p.video.some(g => g.src === o.src)) p.sources = p.sources.filter(q => q.id !== o.src); }
      else if (s.k === 'zoom') p.zooms.splice(s.i, 1); else if (s.k === 'sfx') p.audio.sfx.splice(s.i, 1);
      S.sel = null;
    }, { anchor: s.k === 'seg' });
  }
  function onKey(e) {
    if (!S || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); S.el.querySelector('[data-a=play]').click(); }
    else if (e.key === 's' || e.key === 'S') commit(p => K.splitAt(p, S.player.t));
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delSel(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); S.player.seek(S.player.t + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1)); }
    else if (e.key === 'Escape') { S.sel = null; renderAll(); }
  }
  // ---------- ส่งออก (ในเครื่องลูกค้า) ----------
  async function exportNow() {
    await flushSave(); S.player.pause(); playBtn(false);
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="box"><b>กำลังส่งออกวิดีโอ</b><div class="bar"><i></i></div><div class="hint">ใช้เวลาเท่าความยาวคลิป (${fmt(S.player.D)}) · เปิดหน้านี้ค้างไว้ อย่าสลับแท็บ</div><button data-x="cancel">ยกเลิก</button></div>`;
    S.el.appendChild(ov); let cancelled = false; ov.querySelector('[data-x=cancel]').onclick = () => { cancelled = true; S.player.pause(); S.player.onEnd?.(); };
    try {
      const blob = await S.player.export({ onProgress: f => { ov.querySelector('.bar i').style.width = (f * 100).toFixed(0) + '%'; } });
      if (cancelled) { ov.remove(); return; }
      const it = S.o.projects[S.i], ext = blob.type.includes('mp4') ? 'mp4' : 'webm', name = `${(S.p.title || it.title || it.id).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'clip'}.${ext}`, url = URL.createObjectURL(blob);
      ov.querySelector('.box').innerHTML = `<b>ส่งออกเสร็จแล้ว</b><div class="hint">${name} · ${(blob.size / 1048576).toFixed(1)} MB</div><a class="btn" href="${url}" download="${esc(name)}" style="text-align:center;padding:10px;border-radius:10px;background:#6b6ff5;color:#fff;font-weight:700;text-decoration:none">ดาวน์โหลดวิดีโอ</a>${S.o.exportTo ? '<button data-x="tt">ส่งไป TikTok Auto</button>' : ''}<button data-x="ok">ปิด</button>`;
      ov.querySelector('[data-x=ok]').onclick = () => ov.remove();
      ov.querySelector('[data-x=tt]')?.addEventListener('click', async e => { e.target.disabled = true; try { await S.o.exportTo(blob, name, S.p, it.id); e.target.textContent = 'ส่งแล้ว'; } catch (x) { e.target.textContent = 'ส่งไม่สำเร็จ: ' + x.message; e.target.disabled = false; } });
    } catch (e) { ov.querySelector('.box').innerHTML = `<b>ส่งออกไม่สำเร็จ</b><div class="hint">${esc(e.message)}</div><button data-x="ok">ปิด</button>`; ov.querySelector('[data-x=ok]').onclick = () => ov.remove(); }
  }
  window.ClipEditor = { open, close, get state() { return S; } };
})();
