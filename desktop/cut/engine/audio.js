// วิเคราะห์เสียง: ffmpeg ถอดเป็น PCM mono 8kHz แล้วคำนวณระดับเสียง (dB) ทุก 10ms
// ใช้ทั้งวาด waveform และหาช่วงพูด/ช่องเงียบ (แม่นระดับ 10ms) · ปรับค่าได้ทันทีโดยไม่ต้องอ่านไฟล์ใหม่
'use strict';
const { spawn, execFile } = require('child_process');

const HOP = 0.01, SR = 8000, N = SR * HOP; // 80 sample ต่อช่อง 10ms

const C = require('./cutcore'); // preset · เกณฑ์อัตโนมัติ · หาช่วงพูด ใช้ร่วมกับหน้าเว็บ /cut
const PRESETS = C.PRESETS;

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

const autoThreshold = C.autoThreshold, speech = C.speech;

module.exports = { HOP, PRESETS, audioStreams, envelope, autoThreshold, speech };
