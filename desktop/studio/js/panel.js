// Kyber Studio panel: ตัดช่องเงียบ
// ใน Premiere: ใช้ Node (fs, ffmpeg) + engine/studio.js · หน้าตัวอย่าง: window.KS_MOCK ให้ข้อมูลจำลอง
// ต้องรันบน Chromium 61 / Node 8 (Premiere 2020): ไวยากรณ์ไม่เกิน ES2017
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var M = window.KS_MOCK || null;
  var NODE = !M && KCEP.inHost && typeof require === 'function';
  var SITE = 'https://kyber.hypatir.dev';
  var MARK = 'Kyber · ตัดเงียบ';
  var S = null, cfg = null, fs = null, path = null, os = null, dir = '';

  var st = { info: null, sel: {}, parsed: null, an: null, plan: null, wave: null, seqId: '', preset: 'vlog', dbAuto: true, busy: false, sig: null };

  // ── ที่เก็บค่าในเครื่อง (อาจใช้ไม่ได้ในบางเครื่อง: ห้ามพังเพราะมัน)
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('ks.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('ks.' + k, JSON.stringify(v)); } catch (e) { /* ไม่เป็นไร */ } },
  };

  var toastT = 0;
  function toast(msg, bad) {
    var t = $('toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toastT); toastT = setTimeout(function () { t.className = 'toast' + (bad ? ' bad' : ''); }, bad ? 6000 : 3500);
  }
  function host(fn, args) { return M ? Promise.resolve(M.host(fn, args || [])) : KCEP.call(fn, args); }
  var HOST_ERR = { noproject: 'ยังไม่ได้เปิดโปรเจกต์ใน Premiere', noseq: 'ยังไม่ได้เปิด Sequence ใน Timeline', host: 'Premiere ไม่ตอบ ลองปิดแล้วเปิด panel ใหม่' };
  var hostErr = function (r) { return HOST_ERR[r && r.err] || ('Premiere แจ้งว่า: ' + (r && r.err)); };

  // ── สัญญาณยกเลิก (Chromium 61 ไม่มี AbortController)
  function signal() {
    var fns = [], s = { aborted: false };
    s.addEventListener = function (n, f) { fns.push(f); };
    s.removeEventListener = function (n, f) { fns = fns.filter(function (x) { return x !== f; }); };
    s.abort = function () { if (s.aborted) return; s.aborted = true; fns.slice().forEach(function (f) { f(); }); };
    return s;
  }

  // ── เริ่มต้น: หา engine และค่าที่แอปคอมเขียนไว้ (studio.json ข้าง panel)
  function boot() {
    if (M) { S = M.S; cfg = M.cfg; return; }
    if (!NODE) return;
    try {
      fs = require('fs'); path = require('path'); os = require('os'); dir = KCEP.extDir();
      S = require(path.join(dir, 'engine', 'studio.js'));
      cfg = JSON.parse(fs.readFileSync(path.join(dir, 'studio.json'), 'utf8'));
    } catch (e) { cfg = cfg || null; }
  }

  // ── สิทธิ์ใช้งาน: ถามเซิร์ฟเวอร์ ถ้าออฟไลน์ใช้ผลล่าสุดที่ยังไม่เก่ากว่า 3 วัน
  function base() { return (cfg && cfg.base) || SITE; }
  function api(p, method) {
    if (M) return Promise.resolve(M.api(p, method));
    return fetch(base() + p, { method: method || 'GET', headers: { authorization: 'Bearer ' + cfg.key } }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { d.httpOk = r.ok; d.status = r.status; return d; });
    });
  }
  function gate(title, text, btn, act) {
    $('work').hidden = true; $('gate').hidden = false;
    $('gateTitle').textContent = title; $('gateText').textContent = text;
    $('gateBtn').textContent = btn; $('gateBtn').onclick = act;
  }
  function showPlan(s) {
    var p = $('plan'); p.hidden = false;
    if (s.plan === 'trial') { var d = Math.max(0, Math.ceil((s.until - Date.now()) / 864e5)); p.textContent = 'ทดลองใช้ · เหลือ ' + d + ' วัน'; p.className = 'pill trial'; }
    else { p.textContent = s.plan === 'year' ? 'รายปี' : 'รายเดือน'; p.className = 'pill on'; }
    p.onclick = function () { open('/studio'); };
  }
  function open(p) { if (M) toast('เปิด ' + base() + p); else KCEP.open(base() + p); }

  function access() {
    if (!S) return gate('โหลด Kyber Studio ไม่สำเร็จ', 'ไฟล์ของ panel ไม่ครบ ลองติดตั้งใหม่จากแอป Kyber บนคอม', 'ดาวน์โหลดแอป Kyber', function () { open('/download'); });
    if (!cfg || !cfg.key) return gate('เชื่อมกับแอป Kyber ก่อน', 'เปิดแอป Kyber บนคอม คลิกขวาไอคอน Kyber ที่ถาดมุมจอ แล้วเลือก "ติดตั้ง Kyber Studio ใน Premiere Pro" จากนั้นกดตรวจอีกครั้ง', 'ดาวน์โหลดแอป Kyber', function () { open('/download'); });
    return api('/v1/studio/status').then(function (s) {
      if (!s.httpOk) throw new Error(s.status === 401 ? 'key' : 'http');
      store.set('status', { s: s, at: Date.now() });
      decide(s);
    }).catch(function (e) {
      if (e.message === 'key') return gate('ต้องเชื่อมบัญชีใหม่', 'คีย์ในแอป Kyber ใช้ไม่ได้แล้ว เปิดแอปบนคอมแล้วติดตั้ง Kyber Studio อีกครั้ง', 'เปิดหน้าบัญชี', function () { open('/account'); });
      var c = store.get('status', null);
      if (c && Date.now() - c.at < 3 * 864e5 && c.s.active) { decide(c.s); return toast('ออฟไลน์อยู่ ใช้สิทธิ์ที่ตรวจล่าสุด'); }
      gate('เชื่อมต่อ Kyber ไม่ได้', 'ตรวจอินเทอร์เน็ต แล้วกดตรวจอีกครั้ง (ตัดเงียบทำงานในเครื่อง แต่ต้องตรวจสิทธิ์อย่างน้อยทุก 3 วัน)', 'ตรวจอีกครั้ง', access);
    });
  }
  function decide(s) {
    if (s.active) { $('gate').hidden = true; $('work').hidden = false; showPlan(s); return loadSeq(); }
    $('plan').hidden = true;
    if (!s.trialUsed) {
      return gate('ทดลองใช้ฟรี 7 วัน', 'ตัดช่องเงียบได้ไม่จำกัด และถอดเสียงไทยได้ 3 ชั่วโมงระหว่างทดลอง ใช้ได้ครั้งเดียวต่อบัญชี ไม่ต้องใส่บัตร', 'เริ่มทดลองฟรี 7 วัน', function () {
        $('gateBtn').disabled = true;
        api('/v1/studio/trial', 'POST').then(function (r) {
          $('gateBtn').disabled = false;
          if (!r.httpOk) return toast((r.error && (r.error.message_th || r.error.message)) || 'เริ่มทดลองไม่ได้', true);
          access();
        }).catch(function () { $('gateBtn').disabled = false; toast('เชื่อมต่อไม่ได้ ลองอีกครั้ง', true); });
      });
    }
    gate(s.plan === 'trial' ? 'หมดช่วงทดลองแล้ว' : 'สิทธิ์ใช้ Kyber Studio หมดแล้ว', 'ใช้ต่อได้ที่ ฿399/เดือน หรือ ฿3,990/ปี รวม AI 60 ชั่วโมงต่อเดือน ตัดเงียบไม่จำกัด', 'ดูแพ็กเกจ', function () { open('/studio'); });
  }

  // ── sequence ที่เปิดอยู่
  function loadSeq() {
    return host('ks_info').then(function (r) {
      var hint = $('seqHint');
      if (!r.ok) { st.info = null; $('seqName').textContent = '—'; $('tracks').innerHTML = ''; hint.hidden = false; hint.textContent = hostErr(r); $('analyze').disabled = true; return; }
      if (st.info && st.info.id !== r.id) resetResult();
      st.info = r; $('seqName').textContent = r.name; $('seqName').title = r.name;
      var withClips = r.audio.filter(function (a) { return a.clips > 0; });
      var kept = Object.keys(st.sel).filter(function (k) { return st.sel[k] && r.audio.some(function (a) { return a.index === +k && a.clips > 0; }); });
      st.sel = {}; if (kept.length) kept.forEach(function (k) { st.sel[k] = true; }); else if (withClips.length) st.sel[withClips[0].index] = true;
      renderTracks();
      hint.hidden = !!withClips.length; hint.textContent = 'Sequence นี้ไม่มีคลิปเสียง';
      $('analyze').disabled = !withClips.length;
    });
  }
  function renderTracks() {
    var box = $('tracks'); box.innerHTML = '';
    st.info.audio.forEach(function (a) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
      b.innerHTML = 'A' + a.index + '<small>' + a.clips + ' คลิป</small>';
      b.title = a.name; b.disabled = !a.clips; b.setAttribute('aria-pressed', st.sel[a.index] ? 'true' : 'false');
      b.onclick = function () {
        st.sel[a.index] = !st.sel[a.index];
        if (!selTracks().length) st.sel[a.index] = true; // ต้องเลือกอย่างน้อย 1
        renderTracks(); if (st.an) { resetResult(); toast('เปลี่ยนแทร็กแล้ว กดวิเคราะห์ใหม่'); }
      };
      box.appendChild(b);
    });
  }
  var selTracks = function () { return Object.keys(st.sel).filter(function (k) { return st.sel[k]; }).map(Number); };
  function resetResult() { st.parsed = st.an = st.plan = st.wave = null; $('result').hidden = true; $('analyze').textContent = 'วิเคราะห์เสียง'; $('analyze').className = 'btn primary wide'; }

  // ── วิเคราะห์: ส่งออก XML → อ่าน → ฟังเสียงทีละคลิป
  function tmpFile(name) {
    var d = path.join(os.tmpdir(), 'kyber-studio'); try { fs.mkdirSync(d); } catch (e) { /* มีแล้ว */ }
    return path.join(d, name);
  }
  function exportSeq() {
    if (M) return Promise.resolve(M.xml());
    var f = tmpFile('seq-' + Date.now().toString(36) + '.xml');
    return host('ks_export', [f]).then(function (r) {
      if (!r.ok) throw new Error(hostErr(r));
      var txt = fs.readFileSync(f, 'utf8'); try { fs.unlinkSync(f); } catch (e) { /* ไม่เป็นไร */ }
      return txt;
    });
  }
  function busy(on) {
    st.busy = on; $('prog').hidden = !on; $('analyze').hidden = on;
    ['build', 'mark', 'refresh'].forEach(function (id) { $(id).disabled = on; });
  }
  function analyze() {
    if (st.busy || !st.info) return;
    busy(true); setProg(0, 'กำลังอ่าน Sequence…');
    var sig = st.sig = signal(), seqId = st.info.id;
    return host('ks_info').then(function (r) {
      if (!r.ok) throw new Error(hostErr(r));
      if (r.id !== seqId) { st.info = null; throw new Error('Sequence ที่เปิดอยู่เปลี่ยนไป กดวิเคราะห์อีกครั้ง'); }
      return exportSeq();
    }).then(function (xml) {
      var parsed = S.read(xml);
      return S.analyze(parsed, { ffmpeg: cfg.ffmpeg, tracks: selTracks(), signal: sig, onProgress: function (p, name) { setProg(p, 'กำลังฟัง ' + name); } })
        .then(function (an) { return { parsed: parsed, an: an }; });
    }).then(function (x) {
      busy(false);
      if (!x.an.items.length) throw new Error('อ่านเสียงไม่ได้สักคลิป' + skippedText(x.an.skipped));
      st.parsed = x.parsed; st.an = x.an; st.seqId = seqId; st.wave = S.waveform(x.parsed, x.an, 600);
      $('result').hidden = false; $('analyze').textContent = 'วิเคราะห์ใหม่'; $('analyze').className = 'btn ghost wide';
      applyPreset(st.preset, true);
    }).catch(function (e) {
      busy(false);
      if (sig.aborted) return toast('ยกเลิกแล้ว');
      toast(e.message || String(e), true);
      if (!st.info) loadSeq();
    });
  }
  function setProg(p, text) { $('progBar').style.width = Math.round(p * 100) + '%'; $('progText').textContent = text; }
  function skippedText(sk) { return sk && sk.length ? ' · ข้าม ' + sk.map(function (s) { return s.name + ' (' + s.why + ')'; }).slice(0, 3).join(', ') : ''; }

  // ── ค่าตั้ง
  var F = { db: $('fDb'), sil: $('fSil'), pad: $('fPad'), min: $('fMin'), gaps: $('fGaps') };
  function renderPresets() {
    var box = $('presets'); box.innerHTML = '';
    Object.keys(S.PRESETS).forEach(function (k) {
      var p = S.PRESETS[k], lab = p.label.split(' · ');
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.k = k;
      b.innerHTML = '<b></b><small></small>'; b.firstChild.textContent = lab[0]; b.lastChild.textContent = lab[1] || ('เงียบเกิน ' + p.minSilence + ' วิ');
      b.onclick = function () { applyPreset(k); };
      box.appendChild(b);
    });
  }
  function markPreset() { [].forEach.call($('presets').children, function (b) { b.setAttribute('aria-checked', b.dataset.k === st.preset ? 'true' : 'false'); }); }
  function applyPreset(k, keepDb) {
    var p = S.PRESETS[k]; if (!p) return;
    st.preset = k; store.set('preset', k);
    F.sil.value = p.minSilence; F.pad.value = p.pad; F.min.value = p.minSpeech;
    if (!keepDb) st.dbAuto = true;
    markPreset(); replan();
  }
  function opts() {
    return { db: st.dbAuto ? null : +F.db.value, minSilence: +F.sil.value, pad: +F.pad.value, minSpeech: +F.min.value, cutGaps: F.gaps.checked };
  }
  var sec = function (v) { return (+v).toFixed(2).replace(/0$/, '') + ' วิ'; };
  function replan() {
    if (!st.an) return;
    st.plan = S.plan(st.parsed, st.an, opts());
    if (st.dbAuto) F.db.value = st.plan.threshold;
    $('vDb').textContent = st.plan.threshold + ' dB' + (st.dbAuto ? ' · อัตโนมัติ' : '');
    $('autoDb').hidden = st.dbAuto;
    $('vSil').textContent = sec(F.sil.value); $('vPad').textContent = sec(F.pad.value); $('vMin').textContent = sec(F.min.value);
    var s = st.plan.stats;
    $('sCuts').textContent = s.cuts; $('sLen').textContent = S.fmt(s.before) + ' → ' + S.fmt(s.after); $('sSaved').textContent = S.fmt(s.saved);
    var notes = [];
    if (st.parsed.transitions) notes.push('Sequence นี้มีทรานสิชัน ' + st.parsed.transitions + ' จุด Sequence ใหม่จะไม่มีทรานสิชัน (ของเดิมยังอยู่ครบ)');
    if (st.an.skipped.length) notes.push('ไม่ได้ฟัง' + skippedText(st.an.skipped).replace(' · ข้าม', '') + ' ช่วงนั้นจะถูกเก็บไว้');
    $('note').hidden = !notes.length; $('note').textContent = notes.join(' · ');
    $('build').disabled = $('mark').disabled = !s.cuts;
    draw();
  }

  // ── กราฟเสียง: แท่งสีฟ้า = เก็บ · พื้นแดงเข้ม = ตัดออก · เส้นประ = เกณฑ์เสียง
  var LO = -70, HI = -6;
  function draw() {
    var c = $('wave'), dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    if (!w || !st.plan) return;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    var end = Math.ceil(st.parsed.end) || 1, x = function (f) { return f / end * w; };
    g.fillStyle = '#4a2329';
    st.plan.removed.forEach(function (r) { g.fillRect(x(r[0]), 0, Math.max(1, x(r[1]) - x(r[0])), h); });
    var wv = st.wave, n = wv.length, bw = w / n, cut = st.plan.removed, ri = 0;
    for (var i = 0; i < n; i++) {
      var f = (i + 0.5) / n * end; while (ri < cut.length && cut[ri][1] <= f) ri++;
      var off = ri < cut.length && cut[ri][0] <= f, v = Math.max(0, Math.min(1, (wv[i] - LO) / (HI - LO))), bh = Math.max(1, v * (h - 8));
      g.fillStyle = off ? 'rgba(255,255,255,.22)' : '#3fd0e0';
      g.fillRect(i * bw, (h - bh) / 2, Math.max(1, bw - 0.4), bh);
    }
    var ty = (1 - (st.plan.threshold - LO) / (HI - LO)) * (h - 8) / 2;
    g.strokeStyle = 'rgba(240,184,90,.85)'; g.setLineDash([3, 3]); g.lineWidth = 1;
    [ty, h - ty].forEach(function (y) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke(); });
  }
  $('wave').addEventListener('click', function (e) {
    if (!st.plan) return;
    var r = this.getBoundingClientRect(), h = r.height, y = Math.abs(e.clientY - r.top - h / 2);
    var db = Math.round(HI - y / ((h - 8) / 2) * (HI - LO));
    st.dbAuto = false; F.db.value = Math.max(+F.db.min, Math.min(+F.db.max, db)); replan();
  });

  // ── ผลลัพธ์
  function stale() {
    return host('ks_info').then(function (r) {
      if (!r.ok) throw new Error(hostErr(r));
      if (r.id !== st.seqId) throw new Error('ตอนนี้เปิด Sequence อื่นอยู่ เปิด "' + (st.parsed.name || 'Sequence เดิม') + '" ก่อน หรือกดวิเคราะห์ใหม่');
    });
  }
  function build() {
    if (!st.plan || st.busy) return;
    var btn = $('build'); btn.disabled = true;
    stale().then(function () {
      var res = S.build(st.parsed, st.plan, {});
      if (M) return M.host('ks_import', [res.xml]);
      var f = tmpFile('kyber-' + Date.now().toString(36) + '.xml');
      fs.writeFileSync(f, res.xml, 'utf8');
      return host('ks_import', [f]);
    }).then(function (r) {
      btn.disabled = false;
      if (!r.ok) throw new Error(hostErr(r));
      toast('สร้าง "' + r.name + '" แล้ว สั้นลง ' + S.fmt(st.plan.stats.saved));
      st.info = null; resetResult(); return loadSeq();
    }).catch(function (e) { btn.disabled = false; toast(e.message, true); });
  }
  function mark() {
    if (!st.plan || st.busy) return;
    var list = S.markers(st.parsed, st.plan).map(function (m) { return [Math.round(m.s * 1000) / 1000, Math.round(m.e * 1000) / 1000]; });
    $('mark').disabled = true;
    stale().then(function () { return host('ks_markers', [JSON.stringify(list), MARK]); }).then(function (r) {
      $('mark').disabled = false;
      if (!r.ok) throw new Error(hostErr(r));
      toast('ใส่ Marker ' + r.count + ' จุดแล้ว (สีแดง ชื่อ "' + MARK + '")');
    }).catch(function (e) { $('mark').disabled = false; toast(e.message, true); });
  }

  // ── ผูกปุ่ม
  $('analyze').onclick = analyze;
  $('cancel').onclick = function () { if (st.sig) st.sig.abort(); };
  $('refresh').onclick = function () { loadSeq().then(function () { toast('อ่าน Sequence แล้ว'); }); };
  $('build').onclick = build;
  $('mark').onclick = mark;
  $('gateRetry').onclick = function () { boot(); access(); };
  $('autoDb').onclick = function () { st.dbAuto = true; replan(); };
  F.db.oninput = function () { st.dbAuto = false; replan(); };
  [F.sil, F.pad, F.min].forEach(function (el) { el.oninput = function () { st.preset = ''; markPreset(); replan(); }; });
  F.gaps.onchange = replan;
  window.addEventListener('resize', draw);
  // กลับมาที่ panel หลังสลับ sequence ใน Premiere: อ่านชื่อใหม่ (ไม่ล้างผล เว้นแต่ sequence เปลี่ยน)
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !$('work').hidden && !st.busy) loadSeq(); });

  boot();
  st.preset = store.get('preset', 'vlog');
  if (S) { if (!S.PRESETS[st.preset]) st.preset = 'vlog'; renderPresets(); markPreset(); }
  access();
})();
