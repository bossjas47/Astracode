// วิเคราะห์เสียง: ffmpeg ถอดเป็น PCM mono 8kHz แล้วคำนวณระดับเสียง (dB) ทุก 10ms
// ใช้ทั้งวาด waveform และหาช่วงพูด/ช่องเงียบ (แม่นระดับ 10ms) · ปรับค่าได้ทันทีโดยไม่ต้องอ่านไฟล์ใหม่
'use strict';
const { spawn, execFile } = require('child_process');

const last = a => a[a.length - 1];
const HOP = 0.01, SR = 8000, N = SR * HOP; // 80 sample ต่อช่อง 10ms

// preset ตามสไตล์งาน: เกณฑ์เสียง (null = อัตโนมัติ), ช่องเงียบสั้นสุดที่ตัด, เผื่อหัวท้าย, เสียงสั้นกว่านี้ถือว่าเงียบ
const PRESETS = {
  fast: { label: 'พูดเร็ว · TikTok/Reels', db: null, minSilence: 0.25, pad: 0.05, minSpeech: 0.12 },
  vlog: { label: 'Vlog สบาย ๆ', db: null, minSilence: 0.45, pad: 0.1, minSpeech: 0.15 },
  teach: { label: 'สอน · รีวิว', db: null, minSilence: 0.7, pad: 0.15, minSpeech: 0.2 },
  podcast: { label: 'Podcast · สัมภาษณ์', db: null, minSilence: 1.0, pad: 0.2, minSpeech: 0.25 },
};

// จำนวนแทร็กเสียงในไฟล์ (อ่านจากข้อความของ ffmpeg -i ไม่ต้องมี ffprobe)
const audioStreams = (ffmpeg, file) => new Promise(ok => execFile(ffmpeg, ['-hide_banner', '-i', file], { maxBuffer: 8e6, windowsHide: true }, (e, o, err) => ok((String(err || '').match(/Stream #\d+:\d+[^\n]*Audio:/g) || []).length)));

// ระดับเสียง dB ทุก 10ms ของช่วง [from, from+dur) วินาทีในไฟล์
function envelope(ffmpeg, file, { from = 0, dur = 0, stream = 0, signal, onProgress } = {}) {
  return new Promise((ok, no) => {
    const args = ['-hide_banner', '-nostdin', '-v', 'error', '-ss', String(Math.max(0, from)), ...(dur > 0 ? ['-t', String(dur)] : []), '-i', file, '-map', `0:a:${stream}`, '-ac', '1', '-ar', String(SR), '-f', 's16le', 'pipe:1'];
    const p = spawn(ffmpeg, args, { windowsHide: true });
    const frames = []; let acc = 0, cnt = 0, rest = null, err = '', got = 0;
    const total = dur > 0 ? dur * SR * 2 : 0;
    p.stdout.on('data', b => {
      if (rest) { b = Buffer.concat([rest, b]); rest = null; }
      const n = b.length - (b.length % 2); if (n < b.length) rest = b.subarray(n);
      for (let i = 0; i < n; i += 2) { const v = b.readInt16LE(i); acc += v * v; if (++cnt === N) { frames.push(acc / N); acc = 0; cnt = 0; } }
      got += n; if (onProgress && total) onProgress(Math.min(1, got / total));
    });
    p.stderr.on('data', d => { err += d; });
    const kill = () => p.kill(); if (signal && signal.addEventListener) signal.addEventListener('abort', kill);
    p.on('error', e => no(new Error('เปิด ffmpeg ไม่ได้: ' + e.message)));
    p.on('close', code => {
      if (signal && signal.removeEventListener) signal.removeEventListener('abort', kill);
      if (signal && signal.aborted) return no(new Error('ยกเลิกแล้ว'));
      if (code && !frames.length) return no(new Error('อ่านเสียงไม่ได้: ' + String(err).trim().split('\n').slice(-2).join(' ').slice(0, 300)));
      if (cnt) frames.push(acc / cnt);
      const db = new Float32Array(frames.length);
      for (let i = 0; i < frames.length; i++) db[i] = frames[i] > 0 ? 10 * Math.log10(frames[i] / (32768 * 32768)) : -100;
      ok(db);
    });
  });
}

// เกณฑ์อัตโนมัติ: อยู่ระหว่างเสียงพื้นหลัง (เปอร์เซ็นไทล์ 10) กับเสียงพูด (เปอร์เซ็นไทล์ 90) ค่อนไปทางพื้นหลัง
function autoThreshold(envs) {
  const all = []; for (const e of envs) for (let i = 0; i < e.length; i += 3) all.push(e[i]);
  if (!all.length) return -40;
  all.sort((a, b) => a - b);
  const q = p => all[Math.min(all.length - 1, Math.floor(p * all.length))], floor = Math.max(q(0.1), -80), speech = q(0.9);
  return Math.round(Math.max(-55, Math.min(-18, floor + (speech - floor) * 0.3)));
}

// ช่วงพูด (วินาทีจากต้นช่วงที่วิเคราะห์) จาก dB ทุก 10ms
function speech(db, { threshold = -40, minSilence = 0.4, pad = 0.1, minSpeech = 0.15 } = {}) {
  const runs = []; let st = -1;
  for (let i = 0; i <= db.length; i++) {
    const on = i < db.length && db[i] > threshold;
    if (on && st < 0) st = i; else if (!on && st >= 0) { runs.push([st * HOP, i * HOP]); st = -1; }
  }
  // ช่องเงียบสั้นกว่า minSilence = ยังพูดอยู่ (เว้นวรรคปกติ)
  const merged = [];
  for (const r of runs) { const l = last(merged); if (l && r[0] - l[1] < minSilence) l[1] = r[1]; else merged.push([...r]); }
  // เสียงสั้นมาก ๆ (เคาะโต๊ะ คลิก) ไม่นับเป็นเสียงพูด
  const keep = merged.filter(([a, b]) => b - a >= minSpeech);
  // เผื่อหัวท้าย แล้วรวมช่วงที่ชนกัน
  const end = db.length * HOP, out = [];
  for (const [a, b] of keep) { const x = Math.max(0, a - pad), y = Math.min(end, b + pad), l = last(out); if (l && x <= l[1]) l[1] = Math.max(l[1], y); else out.push([x, y]); }
  return out;
}

module.exports = { HOP, PRESETS, audioStreams, envelope, autoThreshold, speech };
