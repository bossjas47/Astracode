// Kyber Studio: ตัดช่องเงียบของ sequence ใน Premiere
// 1) analyze: อ่านเสียงของคลิปในแทร็กที่เลือกครั้งเดียว (ช้าสุดของงาน)
// 2) plan: คำนวณจุดตัดจากค่าที่ตั้ง (เร็ว เรียกซ้ำทุกครั้งที่เลื่อนแถบปรับค่าได้)
// 3) build: ได้ไฟล์ XML ของ sequence ใหม่ที่ตัดแล้ว (Premiere นำเข้า ต้นฉบับไม่ถูกแตะ)
'use strict';
const fcp = require('./fcp');
const A = require('./audio');
const last = a => a[a.length - 1];
const flat = a => [].concat.apply([], a);
const call = (f, ...x) => { if (typeof f === 'function') f(...x); };
const aborted = s => !!(s && s.aborted);

async function analyze(parsed, { ffmpeg, tracks, signal, onProgress } = {}) {
  const want = new Set(tracks && tracks.length ? tracks : parsed.audio.filter(t => t.clips.length).slice(0, 1).map(t => t.index));
  const clips = flat(parsed.audio.filter(t => want.has(t.index)).map(t => t.clips.map(c => Object.assign({}, c, { track: t.index }))));
  const skipped = clips.filter(c => !c.path).map(c => ({ name: c.name, why: c.nested ? 'เป็น nested sequence' : 'ไม่มีไฟล์ต้นฉบับ' }));
  const todo = clips.filter(c => c.path), items = [], streams = new Map();
  const totalSec = todo.reduce((n, c) => n + (c.out - c.in) / c.fps, 0) || 1; let doneSec = 0;
  for (const c of todo) {
    if (aborted(signal)) throw new Error('ยกเลิกแล้ว');
    if (!streams.has(c.path)) streams.set(c.path, await A.audioStreams(ffmpeg, c.path));
    const ns = streams.get(c.path); if (!ns) { skipped.push({ name: c.name, why: 'ไฟล์ไม่มีเสียง หรือหาไฟล์ไม่เจอ' }); continue; }
    const from = c.in / c.fps, dur = (c.out - c.in) / c.fps;
    try {
      const db = await A.envelope(ffmpeg, c.path, { from, dur, stream: Math.min(ns, c.stream) - 1, signal, onProgress: p => call(onProgress, (doneSec + p * dur) / totalSec, c.name) });
      items.push({ clip: c, db });
    } catch (e) { if (aborted(signal)) throw e; skipped.push({ name: c.name, why: e.message }); }
    doneSec += dur; call(onProgress, doneSec / totalSec, c.name);
  }
  return { items, skipped, auto: A.autoThreshold(items.map(i => i.db)), tracks: [...want] };
}

// วินาทีในช่วงที่วิเคราะห์ของคลิป → เฟรมบน timeline
const toTimeline = (c, sec) => { const sp = c.end > c.start ? (c.out - c.in) / (c.end - c.start) : 1; return c.start + (sec * c.fps) / sp; };

function mergeRanges(rs) {
  const s = rs.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]), out = [];
  for (const [a, b] of s) { const l = last(out); if (l && a <= l[1]) l[1] = Math.max(l[1], b); else out.push([a, b]); }
  return out;
}

function plan(parsed, an, opts = {}) {
  const fps = parsed.rate.fps, end = parsed.end, threshold = opts.db == null ? an.auto : +opts.db;
  const o = { threshold, minSilence: +opts.minSilence || 0.4, pad: opts.pad == null ? 0.1 : +opts.pad, minSpeech: opts.minSpeech == null ? 0.15 : +opts.minSpeech };
  const speech = [], covered = [];
  for (const { clip: c, db } of an.items) {
    covered.push([c.start, c.end]);
    for (const [a, b] of A.speech(db, o)) speech.push([Math.max(c.start, toTimeline(c, a)), Math.min(c.end, toTimeline(c, b))]);
  }
  // ช่วงที่ไม่มีคลิปเสียงในแทร็กที่วิเคราะห์ (เช่น B-roll) เก็บไว้ เว้นแต่เลือกให้ตัดด้วย
  const cov = mergeRanges(covered), gaps = []; let t = 0;
  for (const [a, b] of cov) { if (a > t) gaps.push([t, a]); t = Math.max(t, b); } if (t < end) gaps.push([t, end]);
  let keep = mergeRanges([...speech, ...(opts.cutGaps ? [] : gaps)]).map(([a, b]) => [Math.max(0, Math.floor(a)), Math.min(Math.ceil(end), Math.ceil(b))]);
  keep = mergeRanges(keep).filter(([a, b]) => b - a >= 2); // ชิ้นสั้นกว่า 2 เฟรมไม่เก็บ
  const removed = []; t = 0; for (const [a, b] of keep) { if (a > t) removed.push([t, a]); t = b; } if (t < Math.ceil(end)) removed.push([t, Math.ceil(end)]);
  const kept = keep.reduce((n, [a, b]) => n + b - a, 0);
  return {
    threshold, keep, removed,
    stats: { cuts: removed.length, before: end / fps, after: kept / fps, saved: (Math.ceil(end) - kept) / fps },
  };
}

// waveform ของทั้ง sequence (ค่ามากสุดต่อช่อง) ไว้วาดใน panel
function waveform(parsed, an, bins = 1200) {
  const w = new Float32Array(bins).fill(-100), end = parsed.end || 1;
  for (const { clip: c, db } of an.items) for (let i = 0; i < db.length; i++) { const b = Math.floor(toTimeline(c, i * A.HOP) / end * bins); if (b >= 0 && b < bins && db[i] > w[b]) w[b] = db[i]; }
  return Array.from(w, v => Math.round(v * 10) / 10);
}

function build(parsed, p, { name } = {}) {
  if (!p.keep.length) throw new Error('ไม่มีช่วงที่มีเสียงพูดเลย ลองลดเกณฑ์ dB');
  return fcp.cut(parsed, p.keep, { name: name || `${parsed.name || 'Sequence'} · ตัดเงียบ` });
}

// ช่วงที่ตัดเป็นวินาที (ไว้ทำ Marker บน sequence เดิมแทนการสร้างใหม่)
const markers = (parsed, p) => p.removed.map(([a, b]) => ({ s: a / parsed.rate.fps, e: b / parsed.rate.fps }));

const fmt = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

module.exports = { analyze, plan, waveform, build, markers, mergeRanges, toTimeline, fmt, PRESETS: A.PRESETS, read: fcp.read };
