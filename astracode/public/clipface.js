// Kyber ClipFace: หาหน้าคนในวิดีโอ (MediaPipe Face Detector, รันในเครื่องลูกค้า) → เส้นทางกรอบ 9:16 ที่เลื่อนตามหน้าแบบนุ่ม
// ผล: project.track = [{t, x, y}] (เวลาบนไทม์ไลน์, จุดกลางหน้าในภาพต้นฉบับ 0-1) · ตัววาดใช้แทนตำแหน่งครอปคงที่
(function () {
  const K = window.ClipKit, MP = window.KYBER_MP || 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  let detector = null;
  async function load(base = MP, model = '/models/face.tflite') {
    if (detector) return detector;
    const { FilesetResolver, FaceDetector } = await import(base + '/vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks(base + '/wasm');
    detector = await FaceDetector.createFromOptions(files, { baseOptions: { modelAssetPath: model, delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: 0.45 });
    return detector;
  }
  // เลื่อนไปเวลา t แล้วรอให้เฟรมนั้นถูกถอดรหัสจริง (seeked อย่างเดียวบางเบราว์เซอร์ยังได้เฟรมเก่า)
  const seek = (v, t) => new Promise(ok => { let n = 0; const fin = () => { if (!n++) ok(); };
    const done = () => { v.removeEventListener('seeked', done); if (v.requestVideoFrameCallback) { v.requestVideoFrameCallback(() => fin()); setTimeout(fin, 300); } else setTimeout(fin, 60); };
    v.addEventListener('seeked', done); v.currentTime = t; setTimeout(fin, 4000); });
  // โมเดลย่อภาพเหลือ 128px → หน้าเล็กในภาพแนวนอนหาไม่เจอ: สแกนทั้งภาพ + ช่องจัตุรัสซ้อนกัน แล้วเลือกหน้าใหญ่สุด
  const tile = document.createElement('canvas'), tctx = tile.getContext('2d');
  function find(det, cv) {
    const W = cv.width, H = cv.height, S = Math.min(W, H), boxes = [], n = Math.max(1, Math.ceil((Math.max(W, H) / S - 1) * 2) + 1);
    const scan = (sx, sy, sw, sh) => { tile.width = sw; tile.height = sh; tctx.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh);
      for (const d of det.detect(tile).detections || []) { const b = d.boundingBox, sc = d.categories?.[0]?.score ?? 1; boxes.push({ x: sx + b.originX + b.width / 2, y: sy + b.originY + b.height / 2, w: b.width, sc }); } };
    scan(0, 0, W, H);
    if (n > 1) for (let k = 0; k < n; k++) { const o = Math.round(k * (Math.max(W, H) - S) / (n - 1)); W >= H ? scan(o, 0, S, S) : scan(0, o, S, S); }
    return boxes.sort((p, q) => q.w * q.sc - p.w * p.sc)[0] || null;
  }
  // url = ไฟล์ต้นฉบับ · project = ไทม์ไลน์ (ใช้ชิ้นที่มาจาก src นี้) · step = ทุกกี่วินาที
  async function track(url, project, { src = 's1', step = 0.5, onProgress, base, model } = {}) {
    const det = await load(base, model), v = document.createElement('video'); v.src = url; v.muted = true; v.playsInline = true; v.crossOrigin = 'anonymous'; v.preload = 'auto';
    v.style.cssText = 'position:fixed;left:-10px;top:-10px;width:2px;height:2px;opacity:0;pointer-events:none'; document.body.appendChild(v); // อยู่ในหน้า = เบราว์เซอร์ถอดรหัสเฟรมให้
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('เปิดวิดีโอไม่ได้')); });
    const W = v.videoWidth, H = v.videoHeight, sc = Math.min(1, 640 / W), cv = document.createElement('canvas'); cv.width = Math.round(W * sc); cv.height = Math.round(H * sc); const ctx = cv.getContext('2d');
    const L = K.layout(project).filter(x => x.s.src === src), times = [];
    for (const x of L) for (let t = x.t0; t < x.t1; t += step) times.push(t); if (L.length) times.push(L.at(-1).t1 - 0.05);
    const raw = [];
    for (let i = 0; i < times.length; i++) {
      const a = K.at(project, times[i]); if (!a || a.s.src !== src) continue;
      await seek(v, a.srcT); ctx.drawImage(v, 0, 0, cv.width, cv.height);
      const big = find(det, cv);
      raw.push(big ? { t: times[i], x: big.x / cv.width, y: big.y / cv.height, s: big.w / cv.width } : { t: times[i] });
      onProgress?.((i + 1) / times.length);
    }
    v.removeAttribute('src'); v.load(); v.remove();
    return smooth(raw);
  }
  // ช่วงไม่เจอหน้า = ใช้ตำแหน่งล่าสุด (หรือถัดไป) · ค่าเฉลี่ยเคลื่อนที่ 5 จุด · เปลี่ยนน้อยกว่า 3% = คงที่ (กันกรอบสั่น)
  function smooth(raw) {
    const has = raw.filter(r => r.x != null); if (!has.length) return [];
    let last = has[0]; const filled = raw.map(r => (r.x != null ? (last = r) : { t: r.t, x: last.x, y: last.y }));
    const avg = filled.map((r, i) => { const w = filled.slice(Math.max(0, i - 2), i + 3); return { t: Math.round(r.t * 1000) / 1000, x: w.reduce((a, q) => a + q.x, 0) / w.length, y: w.reduce((a, q) => a + q.y, 0) / w.length }; });
    const out = []; for (const p of avg) { const q = out.at(-1); if (!q || Math.abs(p.x - q.x) > 0.03 || Math.abs(p.y - q.y) > 0.03) out.push({ t: p.t, x: +p.x.toFixed(3), y: +Math.min(0.75, Math.max(0.2, p.y - 0.06)).toFixed(3) }); }
    return out; // y ขยับขึ้นเล็กน้อย: เผื่อพื้นที่เหนือศีรษะตามหลักการจัดภาพ
  }
  window.ClipFace = { track, load, smooth };
})();
