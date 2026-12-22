// หน้าของแถบสั่งงานลอย: วาดตามสถานะที่ main ส่งมา · อัดเสียงตอนกดค้าง แล้วส่งไปถอดเป็นข้อความ
const T = {
  en: { ph: 'Tell Kyber what to do on this computer', ph2: 'Add an instruction', send: 'Start', mic: 'Hold to talk', close: 'Close', stop: 'Stop', yes: 'Allow', no: 'Don’t allow', all: 'Allow sending in this task', allrun: 'Allow all in this task', halt: 'Stop task', reply: 'Type your answer', asks: 'Kyber needs an answer', fresh: 'New task', app: 'Open Kyber', listen: 'Listening… release to finish', hear: 'Turning speech into text…', count: 'Starting. Click the text to edit it', none: 'No speech heard. Hold the button while you talk', nomic: 'The microphone is not available. Check Windows Settings → Privacy → Microphone',
    kind: { send: 'This sends or posts something', delete: 'This deletes something', pay: 'This pays or places an order', login: 'This fills in a password', system: 'This changes your computer', run: 'Kyber needs permission' },
    do: { think: 'Thinking', look: 'Looking at the screen', click: 'Clicking', double: 'Opening', right: 'Right-clicking', move: 'Moving the pointer', scroll: 'Scrolling', drag: 'Dragging', type: 'Typing', key: 'Pressing', open: 'Opening', wait: 'Waiting', paused: 'Paused while you use the mouse or keyboard', ask: 'Waiting for your answer', file: 'Working with files', run: 'Running a command', web: 'Searching the web', tool: 'Using', start: 'Starting', stopped: 'Stopped' } },
  th: { ph: 'บอก Kyber ว่าให้ทำอะไรบนเครื่องนี้', ph2: 'สั่งเพิ่มระหว่างทำ', send: 'เริ่ม', mic: 'กดค้างเพื่อพูด', close: 'ปิด', stop: 'หยุด', yes: 'อนุญาต', no: 'ไม่อนุญาต', all: 'อนุญาตให้ส่งได้ทั้งงานนี้', allrun: 'อนุญาตทั้งงานนี้', halt: 'หยุดงาน', reply: 'พิมพ์คำตอบ', asks: 'Kyber มีคำถาม', fresh: 'งานใหม่', app: 'เปิด Kyber', listen: 'กำลังฟัง… ปล่อยเมื่อพูดจบ', hear: 'กำลังแปลงเสียงเป็นข้อความ…', count: 'กำลังจะเริ่ม คลิกที่ข้อความเพื่อแก้', none: 'ไม่ได้ยินเสียงพูด กดปุ่มค้างไว้ระหว่างพูด', nomic: 'ใช้ไมโครโฟนไม่ได้ ดูที่ Windows Settings → Privacy → Microphone',
    kind: { send: 'ขั้นนี้จะส่งหรือโพสต์', delete: 'ขั้นนี้จะลบข้อมูล', pay: 'ขั้นนี้จะจ่ายเงินหรือสั่งซื้อ', login: 'ขั้นนี้จะกรอกรหัสผ่าน', system: 'ขั้นนี้จะเปลี่ยนระบบของเครื่อง', run: 'Kyber ขออนุญาต' },
    do: { think: 'กำลังคิด', look: 'กำลังดูหน้าจอ', click: 'กำลังกด', double: 'กำลังเปิด', right: 'กำลังคลิกขวา', move: 'กำลังเลื่อนเมาส์', scroll: 'กำลังเลื่อนหน้า', drag: 'กำลังลาก', type: 'กำลังพิมพ์', key: 'กำลังกดปุ่ม', open: 'กำลังเปิด', wait: 'กำลังรอ', paused: 'พักไว้ก่อน คุณกำลังใช้เมาส์หรือคีย์บอร์ด', ask: 'รอคำตอบของคุณ', file: 'กำลังทำงานกับไฟล์', run: 'กำลังรันคำสั่ง', web: 'กำลังค้นเว็บ', tool: 'กำลังใช้', start: 'กำลังเริ่ม', stopped: 'หยุดแล้ว' } },
};
const $ = id => document.getElementById(id), B = window.bar, root = $('bar'), t = $('t');
let L = T.en, th = false, S = { phase: 'idle', line: ['', ''] }, tip = '', count = null, rec = null, held = false;
const fit = () => { t.style.height = '36px'; t.style.height = Math.min(112, Math.max(36, t.scrollHeight)) + 'px'; };
const words = () => {
  t.placeholder = S.question ? L.reply : S.phase === 'work' || S.phase === 'ask' ? L.ph2 : L.ph; t.setAttribute('aria-label', t.placeholder);
  for (const [id, k] of [['go', 'send'], ['mic', 'mic'], ['x', 'close']]) { $(id).title = L[k]; $(id).setAttribute('aria-label', L[k]); }
  for (const k of ['stop', 'yes', 'no', 'halt', 'fresh', 'app']) $(k).textContent = L[k]; $('all').textContent = S.ask?.kind === 'run' ? L.allrun : L.all;
};
function draw() {
  const busy = S.phase === 'work' || S.phase === 'ask', q = S.ask; words(); root.dataset.phase = S.phase;
  $('now').hidden = !busy || !!q || !!S.question; $('f').hidden = !!q; $('line').textContent = ''; if (busy) { const [k, o] = S.line, b = document.createElement('b'); $('line').append((L.do[k] || k) + (o && !['ask', 'paused'].includes(k) ? ' ' : '')); if (o && !['ask', 'paused'].includes(k)) { b.textContent = o; $('line').append(b); } }
  const qu = !q && busy && S.question; $('ask').hidden = !q && !qu; $('opts').hidden = !qu; $('acts').hidden = !!qu;
  if (qu) { $('askk').textContent = L.asks; $('askq').textContent = qu.text; $('askt').hidden = true; $('opts').replaceChildren(...[...qu.options, null].map(o => { const b = document.createElement('button'); b.type = 'button'; b.textContent = o ?? L.halt; if (o === null) b.className = 'halt'; b.onclick = () => o === null ? B.stop() : B.send(o); return b; })); }
  if (q) { $('askk').textContent = L.kind[q.kind] || ''; $('askq').textContent = (th ? q.what : q.en) || q.what; $('askt').hidden = !q.text; $('askt').textContent = q.text || ''; $('all').hidden = !q.all; }
  const out = busy ? '' : S.answer || ''; $('out').hidden = !out; $('out').textContent = out; $('out').classList.toggle('bad', S.phase === 'error');
  $('x').hidden = busy; $('foot').hidden = !tip && !(out && !busy); $('tip').textContent = tip; $('fresh').hidden = $('app').hidden = !!tip || busy || !out;
  $('go').disabled = !t.value.trim(); fit();
}
const say = m => { tip = m || ''; draw(); };
const uncount = () => { if (count) { clearTimeout(count); count = null; delete root.dataset.count; say(''); } };
async function send() { uncount(); const v = t.value.trim(); if (!v || rec) return; t.value = ''; draw(); await B.send(v); }
$('f').onsubmit = e => { e.preventDefault(); send(); };
t.onpointerdown = () => { uncount(); B.type(); };
t.oninput = () => { uncount(); if (tip) tip = ''; draw(); };
t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); if (count) uncount(); else if (S.phase === 'work' || S.phase === 'ask') t.blur(); else B.close(); } });
$('stop').onclick = $('halt').onclick = () => B.stop(); $('x').onclick = () => B.close(); $('fresh').onclick = () => { B.fresh(); B.type(); }; $('app').onclick = () => B.app();
for (const [id, v] of [['yes', 'yes'], ['no', 'no'], ['all', 'all']]) $(id).onclick = () => S.ask && B.answer(v, S.ask.at);

// ---------- พูดสั่ง ----------
const wav16 = async blob => { // เสียงที่อัด → WAV 16 kHz ช่องเดียว (รูปแบบที่ตัวถอดเสียงรับ)
  const ac = new AudioContext(), src = await ac.decodeAudioData(await blob.arrayBuffer()); ac.close(); const n = Math.ceil(src.duration * 16000), oc = new OfflineAudioContext(1, Math.max(1, n), 16000), s = oc.createBufferSource(); s.buffer = src; s.connect(oc.destination); s.start();
  const f = (await oc.startRendering()).getChannelData(0), b = new DataView(new ArrayBuffer(44 + f.length * 2)), w = (o, x) => [...x].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + f.length * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, f.length * 2, true);
  let peak = 0; for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); if (Math.abs(v) > peak) peak = Math.abs(v); b.setInt16(44 + i * 2, v * 32767, true); }
  const u = new Uint8Array(b.buffer); let bin = ''; for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
  return { data: btoa(bin), sec: src.duration, peak };
};
async function talk() {
  if (rec) return; uncount(); held = true; const me = rec = {}; root.dataset.rec = '1'; say(L.listen);
  try { me.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { rec = null; delete root.dataset.rec; return say(L.nomic); }
  if (!held) { me.stream.getTracks().forEach(x => x.stop()); rec = null; delete root.dataset.rec; return say(L.none); }
  const ac = me.ac = new AudioContext(), an = ac.createAnalyser(), buf = new Uint8Array(an.fftSize = 512); ac.createMediaStreamSource(me.stream).connect(an);
  const meter = () => { if (rec !== me) return; an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); $('mic').style.setProperty('--lv', (0.72 + Math.min(1, m / 60) * 0.28).toFixed(2)); requestAnimationFrame(meter); }; meter();
  const parts = [], mr = me.mr = new MediaRecorder(me.stream); mr.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  mr.onstop = async () => {
    me.stream.getTracks().forEach(x => x.stop()); ac.close(); clearTimeout(me.max); delete root.dataset.rec;
    try {
      const w = await wav16(new Blob(parts, { type: mr.mimeType })); if (w.sec < 0.35 || w.peak < 0.01) { rec = null; return say(L.none); }
      say(L.hear); const r = await B.voice(w.data); rec = null; if (r?.error) return say(r.error); if (!r?.text) return say(L.none);
      t.value = (t.value.trim() ? t.value.trim() + ' ' : '') + r.text; say(L.count); void root.offsetWidth; root.dataset.count = '1'; count = setTimeout(() => { count = null; delete root.dataset.count; tip = ''; send(); }, 2200);
    } catch { rec = null; say(L.none); }
  };
  mr.start(); me.max = setTimeout(quiet, 60000); // สั่งงานครั้งหนึ่งไม่เกิน 1 นาที
}
function quiet() { held = false; if (rec?.mr?.state === 'recording') rec.mr.stop(); }
$('mic').onpointerdown = e => { if (e.button) return; e.preventDefault(); $('mic').setPointerCapture(e.pointerId); talk(); };
$('mic').onpointerup = $('mic').onpointercancel = quiet;
$('mic').onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); talk(); } }; $('mic').onkeyup = e => { if (e.key === ' ' || e.key === 'Enter') quiet(); };

B.onState(d => { if (d.phase !== S.phase && ['work', 'done', 'error'].includes(d.phase)) tip = rec || count ? tip : ''; S = d; draw(); });
B.onPrefs(p => { th = p?.lang === 'th'; L = th ? T.th : T.en; document.documentElement.lang = th ? 'th' : 'en'; document.documentElement.dataset.theme = p?.dark ? 'dark' : 'light'; draw(); });
B.onFocus(() => { t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
B.onTalk(on => on ? talk() : quiet());
new ResizeObserver(() => B.size(root.offsetHeight + 16)).observe(root); draw();
