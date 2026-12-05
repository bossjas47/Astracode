// Kyber Cut: แกนตัดช่องเงียบที่ใช้ร่วมกัน (panel Premiere · หน้า /cut บนเว็บ · แอปคอม)
// รับระดับเสียง dB ทุก 10ms แล้วหาช่วงพูด · ไม่พึ่ง Node/DOM · ไวยากรณ์ไม่เกิน ES2017 (Premiere 2020)
// สำเนาบนเว็บ: astracode/public/cutcore.js ต้องเหมือนไฟล์นี้ทุกตัวอักษร (มีเทสต์ตรวจ)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CutCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var HOP = 0.01;
  var last = function (a) { return a[a.length - 1]; };

  // preset ตามสไตล์งาน: เกณฑ์เสียง (null = อัตโนมัติ), ช่องเงียบสั้นสุดที่ตัด, เผื่อหัวท้าย, เสียงสั้นกว่านี้ถือว่าเงียบ
  var PRESETS = {
    fast: { label: 'พูดเร็ว · TikTok/Reels', db: null, minSilence: 0.25, pad: 0.05, minSpeech: 0.12 },
    vlog: { label: 'Vlog สบาย ๆ', db: null, minSilence: 0.45, pad: 0.1, minSpeech: 0.15 },
    teach: { label: 'สอน · รีวิว', db: null, minSilence: 0.7, pad: 0.15, minSpeech: 0.2 },
    podcast: { label: 'Podcast · สัมภาษณ์', db: null, minSilence: 1.0, pad: 0.2, minSpeech: 0.25 },
  };

  // PCM (Float32 -1..1 หรือ Int16) ที่ sample rate sr → dB ทุก 10ms
  function envelope(pcm, sr, scale) {
    var n = Math.max(1, Math.round(sr * HOP)), k = scale || (pcm instanceof Int16Array ? 32768 : 1);
    var out = new Float32Array(Math.ceil(pcm.length / n));
    for (var f = 0, i = 0; i < pcm.length; f++) {
      var acc = 0, end = Math.min(pcm.length, i + n), cnt = end - i;
      for (; i < end; i++) { var v = pcm[i] / k; acc += v * v; }
      var ms = acc / cnt; out[f] = ms > 0 ? 10 * Math.log10(ms) : -100;
    }
    return out;
  }

  // เกณฑ์อัตโนมัติ: อยู่ระหว่างเสียงพื้นหลัง (เปอร์เซ็นไทล์ 10) กับเสียงพูด (เปอร์เซ็นไทล์ 90) ค่อนไปทางพื้นหลัง
  function autoThreshold(envs) {
    var all = [];
    envs.forEach(function (e) { for (var i = 0; i < e.length; i += 3) all.push(e[i]); });
    if (!all.length) return -40;
    all.sort(function (a, b) { return a - b; });
    var q = function (p) { return all[Math.min(all.length - 1, Math.floor(p * all.length))]; };
    var floor = Math.max(q(0.1), -80), sp = q(0.9);
    return Math.round(Math.max(-55, Math.min(-18, floor + (sp - floor) * 0.3)));
  }

  // ช่วงพูด [[วินาทีเริ่ม, วินาทีจบ]] จาก dB ทุก 10ms
  function speech(db, o) {
    o = o || {};
    var threshold = o.threshold == null ? -40 : o.threshold, minSilence = o.minSilence == null ? 0.4 : o.minSilence;
    var pad = o.pad == null ? 0.1 : o.pad, minSpeech = o.minSpeech == null ? 0.15 : o.minSpeech;
    var runs = [], st = -1, i;
    for (i = 0; i <= db.length; i++) {
      var on = i < db.length && db[i] > threshold;
      if (on && st < 0) st = i; else if (!on && st >= 0) { runs.push([st * HOP, i * HOP]); st = -1; }
    }
    // ช่องเงียบสั้นกว่า minSilence = ยังพูดอยู่ (เว้นวรรคปกติ)
    var merged = [];
    runs.forEach(function (r) { var l = last(merged); if (l && r[0] - l[1] < minSilence) l[1] = r[1]; else merged.push([r[0], r[1]]); });
    // เสียงสั้นมาก ๆ (เคาะโต๊ะ คลิก) ไม่นับเป็นเสียงพูด · แล้วเผื่อหัวท้ายและรวมช่วงที่ชนกัน
    var end = db.length * HOP, out = [];
    merged.filter(function (r) { return r[1] - r[0] >= minSpeech; }).forEach(function (r) {
      var x = Math.max(0, r[0] - pad), y = Math.min(end, r[1] + pad), l = last(out);
      if (l && x <= l[1]) l[1] = Math.max(l[1], y); else out.push([x, y]);
    });
    return out;
  }

  function mergeRanges(rs) {
    var s = rs.filter(function (r) { return r[1] > r[0]; }).sort(function (x, y) { return x[0] - y[0]; }), out = [];
    s.forEach(function (r) { var l = last(out); if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else out.push([r[0], r[1]]); });
    return out;
  }

  // ช่วงที่เก็บ → ช่วงที่ตัดทิ้ง และตัวเลขสรุป (หน่วยเดียวกับที่ส่งมา)
  function summary(keep, total) {
    var removed = [], t = 0, kept = 0;
    keep.forEach(function (r) { if (r[0] > t) removed.push([t, r[0]]); t = r[1]; kept += r[1] - r[0]; });
    if (t < total) removed.push([t, total]);
    return { removed: removed, cuts: removed.length, before: total, after: kept, saved: total - kept };
  }

  // waveform สำหรับวาด (ค่ามากสุดต่อช่อง)
  function bins(db, n) {
    var w = new Array(n), per = db.length / n;
    for (var b = 0; b < n; b++) { var m = -100, a = Math.floor(b * per), e = Math.max(a + 1, Math.floor((b + 1) * per)); for (var i = a; i < e && i < db.length; i++) if (db[i] > m) m = db[i]; w[b] = Math.round(m * 10) / 10; }
    return w;
  }

  var fmt = function (s) { s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

  return { HOP: HOP, PRESETS: PRESETS, envelope: envelope, autoThreshold: autoThreshold, speech: speech, mergeRanges: mergeRanges, summary: summary, bins: bins, fmt: fmt };
});
