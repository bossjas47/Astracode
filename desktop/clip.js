// AI ตัดคลิปใน Kyber Harness (ffmpeg) · ใช้ทั้งเครื่องเสมือนบนคลาวด์และแอป Desktop (เรนเดอร์บนคอมลูกค้า ไม่ต้องอัปโหลด)
// analyze: ถอดเสียงพร้อมเวลา (ส่งเสียงทีละ 3 นาทีไป /v1/transcribe) → clips/transcript.json
// render: อ่าน clips/edit.json (ลูกค้าแก้เองได้ แล้วสั่งเรนเดอร์ใหม่) → คลิป 9:16 พร้อมซับไทย · ตัดช่วงเงียบ · ปก
const { execFile } = require('child_process');
const fs = require('fs/promises');
const path = require('path');

let BIN = process.env.KYBER_FFMPEG || 'ffmpeg';
const FONTS_DIR = process.platform === 'win32' ? "'C\\:/Windows/Fonts'" : '/usr/share/fonts'; // ฟอนต์ไทยของระบบ (Windows: Leelawadee UI/Tahoma) // แอป Desktop ตั้งเป็น ffmpeg ที่แนบมากับแอป
const setFfmpeg = p => { if (p) BIN = p; };
const run = (cmd, args, { signal, timeout = 30 * 60e3 } = {}) => new Promise((ok, no) => {
  execFile(cmd === 'ffmpeg' ? BIN : cmd, args, { maxBuffer: 64e6, timeout, signal }, (e, stdout, stderr) => e ? no(new Error(String(stderr || e.message).split('\n').filter(Boolean).slice(-4).join(' | ').slice(0, 600))) : ok({ stdout, stderr }));
});
const num = (v, d = 0) => Number.isFinite(+v) ? +v : d;
const r2 = x => Math.round(x * 100) / 100;

async function probe(abs) { // อ่านจาก ffmpeg -i (ไม่ต้องมี ffprobe: แอป Desktop แนบมาแค่ ffmpeg)
  const info = await new Promise(ok => execFile(BIN, ['-hide_banner', '-i', abs], { maxBuffer: 8e6 }, (e, o, err) => ok(String(err || ''))));
  const d = info.match(/Duration: (\d+):(\d+):([\d.]+)/), v = info.match(/Stream #[^\n]*Video:[^\n]*?(\d{2,5})x(\d{2,5})/);
  if (!d) throw new Error('อ่านไฟล์วิดีโอไม่ได้ (ไฟล์เสียหรือไม่ใช่วิดีโอ)');
  return { duration: +d[1] * 3600 + +d[2] * 60 + +d[3], width: v ? +v[1] : 0, height: v ? +v[2] : 0, audio: /Stream #[^\n]*Audio:/.test(info), size: await fs.stat(abs).then(s => s.size, () => 0) };
}

// ถอดเสียงทั้งไฟล์: แบ่งช่วงละ 180 วินาที (WAV 16kHz mono ~5.7MB) · ส่งพร้อมกันทีละ 3 ช่วง · เวลาเทียบจากต้นวิดีโอ
async function transcribe(abs, { api, tmp, signal, onProgress, context }) {
  const info = await probe(abs); if (!info.audio) throw new Error('วิดีโอนี้ไม่มีเสียง');
  const SEG = 180, n = Math.max(1, Math.ceil(info.duration / SEG)), lines = [];
  await fs.mkdir(tmp, { recursive: true });
  const one = async i => {
    const wav = path.join(tmp, `a${i}.wav`);
    await run('ffmpeg', ['-y', '-v', 'error', '-ss', String(i * SEG), '-t', String(SEG), '-i', abs, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav], { signal });
    const audio = (await fs.readFile(wav)).toString('base64'); await fs.rm(wav, { force: true });
    let last;
    for (let k = 0; k < 3; k++) {
      const r = await api('/v1/transcribe', { method: 'POST', body: JSON.stringify({ audio, context: `${context || 'Video'} · part ${i + 1}/${n}` }) }), d = await r.json().catch(() => ({}));
      if (r.ok) { for (const l of d.lines || []) lines.push({ t: r2(i * SEG + num(l.t)), e: r2(i * SEG + num(l.e, num(l.t) + 2)), x: String(l.x || '').trim() }); return; }
      last = d.error?.message_th || d.error?.message || 'HTTP ' + r.status; if (r.status === 429 || r.status === 503) break;
    }
    throw new Error(`ถอดเสียงช่วงที่ ${i + 1} ไม่สำเร็จ: ${last}`);
  };
  for (let i = 0; i < n; i += 3) { await Promise.all([i, i + 1, i + 2].filter(x => x < n).map(one)); onProgress?.(Math.min(n, i + 3), n); }
  lines.sort((a, b) => a.t - b.t);
  return { duration: r2(info.duration), width: info.width, height: info.height, lines: lines.filter(l => l.x && l.t < info.duration + 1) };
}

// ช่วงที่มีเสียงพูดในคลิป [start,end] (ตัดช่วงเงียบเกิน minSil วินาที) · คืน [{a,b}] เทียบเวลาต้นฉบับ
async function speechParts(abs, start, end, { signal, minSil = 0.6, noise = -35 } = {}) {
  const { stderr } = await run('ffmpeg', ['-v', 'info', '-ss', String(start), '-to', String(end), '-i', abs, '-vn', '-af', `silencedetect=noise=${noise}dB:d=${minSil}`, '-f', 'null', '-'], { signal });
  const sil = []; let s0 = null;
  for (const l of String(stderr).split('\n')) { const a = l.match(/silence_start: ([\d.]+)/), b = l.match(/silence_end: ([\d.]+)/); if (a) s0 = +a[1]; if (b && s0 != null) { sil.push([s0, +b[1]]); s0 = null; } }
  if (s0 != null) sil.push([s0, end - start]);
  const keep = []; let cur = 0; const pad = 0.12;
  for (const [a, b] of sil) { if (a - cur > 0.05) keep.push({ a: start + Math.max(0, cur - (cur ? pad : 0)), b: start + Math.min(end - start, a + pad) }); cur = b; }
  if (end - start - cur > 0.05) keep.push({ a: start + Math.max(0, cur - (cur ? pad : 0)), b: end });
  return keep.length ? keep : [{ a: start, b: end }];
}

// เวลาในต้นฉบับ → เวลาในคลิปที่ตัดช่วงเงียบแล้ว (null = อยู่ในช่วงที่ถูกตัด)
const mapper = parts => t => { let acc = 0; for (const p of parts) { if (t < p.a) return acc; if (t <= p.b) return acc + (t - p.a); acc += p.b - p.a; } return acc; };

const assTime = s => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };
const assColor = hex => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); const h = m ? m[1] : 'FFFFFF'; return `&H00${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`.toUpperCase(); };
// ซับแบบ ASS: ตัวใหญ่ ขอบดำหนา กึ่งกลางล่าง/กลาง/บน · ฟอนต์ไทยในเครื่อง (TLWG)
function assFile(subs, { W, H, style = {} }) {
  const size = Math.round(num(style.font_size, 88) * (W / 1080)), pos = style.position === 'top' ? 8 : style.position === 'middle' ? 5 : 2;
  const marginV = Math.round((style.position === 'middle' ? 0 : num(style.margin, 220)) * (H / 1920));
  const head = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 0\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: K,${String(style.font || (process.platform === 'win32' ? 'Leelawadee UI' : 'Loma')).replace(/,/g, '')},${size},${assColor(style.color || '#FFFFFF')},${assColor(style.color || '#FFFFFF')},${assColor(style.outline_color || '#000000')},&H80000000,-1,0,0,0,100,100,0,0,1,${num(style.outline, 5)},1,${pos},60,60,${marginV},1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
  const esc = t => String(t).replace(/\\/g, '').replace(/[{}]/g, '').replace(/\r?\n/g, '\\N');
  return head + subs.filter(s => s.e > s.t && String(s.x).trim()).map(s => `Dialogue: 0,${assTime(s.t)},${assTime(s.e)},K,,0,0,0,,${style.highlight ? `{\\c${assColor(style.highlight)}}` : ''}${esc(s.x)}`).join('\n') + '\n';
}

// เรนเดอร์คลิปเดียวจากแผนใน edit.json
async function renderClip(src, info, c, transcript, { root, signal, style }) {
  const start = Math.max(0, num(c.start)), end = Math.min(info.duration || 1e9, num(c.end, start + 30)); if (!(end > start + 0.5)) throw new Error(`คลิป ${c.id}: ช่วงเวลาไม่ถูกต้อง (${start}-${end})`);
  const vertical = c.vertical !== false, W = vertical ? 1080 : 1920, H = vertical ? 1920 : 1080;
  const parts = c.remove_silence ? await speechParts(src, start, end, { signal, minSil: num(c.silence_min, 0.6) }) : [{ a: start, b: end }];
  const toClip = mapper(parts), dur = parts.reduce((s, p) => s + p.b - p.a, 0);
  // ซับ: ใช้ที่ลูกค้าแก้ไว้ (c.subs เวลาเทียบต้นฉบับ) ไม่งั้นดึงจากบทถอดเสียงในช่วงคลิป
  const raw = Array.isArray(c.subs) && c.subs.length ? c.subs : (transcript?.lines || []).filter(l => l.e > start && l.t < end).map(l => ({ t: l.t, e: l.e, x: l.x }));
  const subs = c.subtitles === false ? [] : raw.map(s => ({ t: toClip(Math.max(start, num(s.t))), e: toClip(Math.min(end, num(s.e, num(s.t) + 2))), x: s.x })).filter(s => s.e - s.t > 0.15);
  const dir = path.join(root, 'clips'); await fs.mkdir(dir, { recursive: true });
  const id = String(c.id || 'clip').replace(/[^\w-]/g, '') || 'clip', out = path.join(dir, `${id}.mp4`), ass = path.join(dir, `.${id}.ass`);
  await fs.writeFile(ass, assFile(subs, { W, H, style: { ...style, ...(c.style || {}) } }));
  // ภาพ: แนวตั้ง = ครอปตามตำแหน่ง crop_x (0 ซ้าย · 0.5 กลาง · 1 ขวา) หรือ fit = พื้นหลังเบลอ + ภาพเต็มตรงกลาง
  const cx = Math.min(1, Math.max(0, num(c.crop_x, 0.5)));
  const frame = !vertical ? `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2`
    : c.fit === 'blur' ? `split[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=20:2[bg];[b]scale=${W}:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2`
      : `scale=-2:${H},crop=${W}:${H}:(in_w-${W})*${cx}:0`;
  const segs = parts.map((p, i) => `[0:v]trim=${p.a}:${p.b},setpts=PTS-STARTPTS[v${i}];` + (info.audio ? `[0:a]atrim=${p.a}:${p.b},asetpts=PTS-STARTPTS[a${i}];` : '')).join('');
  const cat = parts.map((_, i) => `[v${i}]` + (info.audio ? `[a${i}]` : '')).join('') + `concat=n=${parts.length}:v=1:a=${info.audio ? 1 : 0}[cv]` + (info.audio ? '[ca]' : '') + ';';
  const assEsc = ass.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
  const graph = `${segs}${cat}[cv]${frame},subtitles='${assEsc}':fontsdir=${FONTS_DIR}[outv]`;
  const args = ['-y', '-v', 'error', '-ss', String(Math.max(0, start - 1)), '-i', src, '-filter_complex', graph.replace(/trim=([\d.]+):([\d.]+)/g, (m, a, b) => `trim=${r2(+a - Math.max(0, start - 1))}:${r2(+b - Math.max(0, start - 1))}`), '-map', '[outv]'];
  if (info.audio) args.push('-map', '[ca]', '-c:a', 'aac', '-b:a', '128k');
  args.push('-c:v', 'libx264', '-preset', 'veryfast', '-b:v', vertical ? '2400k' : '3000k', '-maxrate', '3500k', '-bufsize', '6000k', '-r', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out);
  await run('ffmpeg', args, { signal });
  await fs.rm(ass, { force: true });
  // ปก: เฟรมที่ cover_at (เวลาต้นฉบับ) หรือกลางคลิป + ชื่อคลิปตัวใหญ่ด้านบน
  const coverAt = Math.min(dur - 0.1, Math.max(0, toClip(num(c.cover_at, start + (end - start) / 2)))), cover = path.join(dir, `${id}.jpg`);
  const title = String(c.cover_text ?? c.title ?? '').trim().slice(0, 60);
  const tf = path.join(dir, `.${id}.txt`); await fs.writeFile(tf, title);
  const font = await thaiFont();
  const fontEsc = font.replace(/\\/g, '/').replace(/:/g, '\\:');
  const draw = title && font ? `,drawbox=y=0:w=iw:h=ih*0.28:color=black@0.45:t=fill,drawtext=fontfile='${fontEsc}':textfile='${tf.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'")}':fontcolor=white:fontsize=w/11:x=(w-text_w)/2:y=h*0.1:borderw=6:bordercolor=black` : '';
  await run('ffmpeg', ['-y', '-v', 'error', '-ss', String(coverAt), '-i', out, '-frames:v', '1', '-vf', `scale=${W}:${H}${draw}`, '-q:v', '3', cover], { signal }).catch(() => {});
  await fs.rm(tf, { force: true });
  const st = await fs.stat(out);
  return { id, path: `clips/${id}.mp4`, cover: `clips/${id}.jpg`, seconds: r2(dur), cut_silence: r2(end - start - dur), subs: subs.length, mb: r2(st.size / 1e6) };
}

let fontPath; // ฟอนต์ไทยตัวหนาสำหรับปก (แพ็กเกจ tlwg มีทั้ง .otf และ .ttf แล้วแต่รุ่น)
async function thaiFont() {
  if (fontPath !== undefined) return fontPath;
  for (const f of ['C:/Windows/Fonts/LeelaUIb.ttf', 'C:/Windows/Fonts/tahomabd.ttf', '/System/Library/Fonts/Supplemental/Thonburi.ttc', '/usr/share/fonts/opentype/tlwg/Loma-Bold.otf', '/usr/share/fonts/truetype/tlwg/Loma-Bold.ttf', '/usr/share/fonts/opentype/tlwg/Kinnari-Bold.otf', '/usr/share/fonts/truetype/tlwg/Kinnari-Bold.ttf']) if (await fs.access(f).then(() => true, () => false)) return (fontPath = f);
  return (fontPath = '');
}

// เครื่องมือของ Agent
const CLIP_TOOL = {
  type: 'function', function: {
    name: 'video_clip',
    description: `AI video editor (CapCut-style output, rendered on the customer's own device). Workflow:
1) action "analyze" {path}: transcribes the speech with timestamps → clips/transcript.json, returns the time-stamped transcript and video info.
2) Pick the best moments (strong hook in the first 3 s, one complete idea, 15-60 s each unless asked otherwise) and write clips/edit.json with write_file:
{"source":"<video path>","music":"<uploaded music path or omit>","clips":[{"id":"clip1","title":"...","start":12.3,"end":48.0,
 "style":"pop|karaoke|sale|boxed|neon|minimal","hook":"short attention line shown 0-2.5 s","highlights":["words to colour"],"emphasis":["words to punch-zoom on (1 per 3-5 s)"],
 "emojis":{"word":"🔥"},"price":"฿299 (optional)","cta":"กดตะกร้าเลย (optional)","filter":"none|warm|cool|vivid|film|bw","crop_x":0.5,"cut_fillers":true,"cut_gaps":true,
 "caption":"post caption","hashtags":["#..."]}]}
 Choose the style for the content: live selling = sale, review/teaching = pop or karaoke, calm/premium = minimal. Highlights = prices, numbers, product names, key benefits.
3) action "project" {edit:"clips/edit.json"}: builds clips/<id>.kproj.json for each clip (timeline with fillers and long pauses cut, word-by-word captions, zooms, sound effects, music ducking). Tell the user to open the clip editor (button "แก้คลิป") to preview, adjust everything on the timeline and export the video on their device. Re-run after editing edit.json.
4) action "render" {edit, only?}: desktop app only (renders mp4 files with ffmpeg on the user's computer).
action "probe" {path}: duration/size only. Save captions and hashtags in edit.json and clips/captions.md.
When the user asks for changes from the clip editor ("[แก้คลิป <id>] ..."), edit clips/<id>.kproj.json directly (do not rebuild it, keep their manual edits). Format: video[] segments {src,in,out (source seconds),speed,fit:"crop"|"blur",crop:{x,y,zoom},transition:{type:"none|fade|zoom|slide|blur|flash",dur}} played in order; captions {on,style,words:[{t,e,w,hl?,emoji?}],words_per?,custom?:{size,pos}}; zooms [{t,zoom,dur,ramp}]; texts [{t,e,text,style:"hook|tag|cta|label|sticker",x?,y?}]; audio {voice,music:{src,gain,duck}|null,sfx:[{t,kind:"whoosh|pop|ding|swoosh|click|boom",gain}]}; filter; overlays (B-roll) [{src (an id in sources[] with kind "image" or "video", path = a workspace file),t,e,in (start second inside the B-roll file),mode:"full"|"pip",x,y,size}] to show product shots or screen recordings over the talking head; track [{t,x,y}] = face-follow crop path (made by the editor, keep it). t/e are seconds on the edited timeline (after cuts). When you remove or shorten a segment, shift later t/e values by the removed time.`,
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['analyze', 'project', 'render', 'probe'] }, path: { type: 'string' }, edit: { type: 'string' }, only: { type: 'array', items: { type: 'string' } } }, required: ['action'] },
  },
};

async function clipTool(a, { root, api, signal, events }) {
  const abs = p => { const x = path.resolve(root, String(p || '').replace(/^\/+/, '')); if (!x.startsWith(root + path.sep)) throw new Error('path must be inside the task folder'); return x; };
  if (a.action === 'probe') { const i = await probe(abs(a.path)); return JSON.stringify(i); }
  if (a.action === 'analyze') {
    const src = abs(a.path), info = await probe(src);
    if (info.duration > 3 * 3600) return 'Error: video longer than 3 hours; ask the user to upload a shorter part';
    events?.push({ type: 'info', text: `กำลังถอดเสียงวิดีโอ ${Math.round(info.duration / 60)} นาที`, t: Date.now() });
    const tr = await transcribe(src, { api, tmp: path.join(root, '.kyber-tmp', 'audio'), signal, context: path.basename(src), onProgress: (d, n) => events?.push({ type: 'info', text: `ถอดเสียงแล้ว ${d}/${n} ช่วง`, t: Date.now() }) });
    await fs.mkdir(path.join(root, 'clips'), { recursive: true });
    await fs.writeFile(path.join(root, 'clips', 'transcript.json'), JSON.stringify({ source: path.relative(root, src), ...tr }, null, 1));
    const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const text = tr.lines.map(l => `[${l.t}-${l.e}s ${fmt(l.t)}] ${l.x}`).join('\n');
    return `Video: ${tr.duration}s, ${tr.width}x${tr.height}. Transcript saved to clips/transcript.json (${tr.lines.length} lines).\n${text.length > 60000 ? text.slice(0, 60000) + '\n…(truncated; read clips/transcript.json for the rest)' : text}`;
  }
  if (a.action === 'project') { // ไทม์ไลน์ v2 ให้ลูกค้าแก้และเรนเดอร์ในเครื่องตัวเอง (ตัวตัดต่อ Kyber)
    let plan; try { plan = JSON.parse(await fs.readFile(abs(a.edit || 'clips/edit.json'), 'utf8')); } catch (e) { return 'Error: cannot read edit.json: ' + e.message; }
    const src = abs(plan.source), info = await probe(src), transcript = await fs.readFile(path.join(root, 'clips', 'transcript.json'), 'utf8').then(JSON.parse).catch(() => null);
    if (!transcript) return 'Error: run action "analyze" first (clips/transcript.json is missing)';
    const K = require('./clipkit'), out = [];
    for (const c of (plan.clips || []).slice(0, 20)) {
      if (!(c.end > c.start)) { out.push(`${c.id}: skipped (end must be after start)`); continue; }
      const proj = K.fromPlan({ source: path.relative(root, src), info, transcript: c.subs?.length ? { lines: c.subs } : transcript, clip: c, music: plan.music || null });
      proj.title = c.title || c.id; proj.caption = c.caption || ''; proj.hashtags = c.hashtags || [];
      await fs.writeFile(path.join(root, 'clips', `${c.id}.kproj.json`), JSON.stringify(proj, null, 1));
      out.push(`${c.id}: clips/${c.id}.kproj.json · ${K.duration(proj).toFixed(1)} s after cuts (from ${(c.end - c.start).toFixed(1)} s) · ${proj.video.length} cuts · ${proj.captions.words.length} caption words · ${proj.zooms.length} zooms`);
    }
    events?.push({ type: 'info', text: 'สร้างไทม์ไลน์คลิปแล้ว เปิดตัวตัดต่อเพื่อดูตัวอย่างและส่งออกในเครื่องคุณ', t: Date.now() });
    return out.join('\n') + '\nTell the user: open "แก้คลิป" to preview, adjust on the timeline and export on their own device.';
  }
  if (a.action === 'render' && process.env.KYBER_CLOUD === '1') return 'Error: videos are rendered on the customer\'s device now. Use action "project" and tell the user to open the clip editor (button "แก้คลิป") to preview and export.';
  if (a.action === 'render') {
    const editPath = abs(a.edit || 'clips/edit.json'); let plan;
    try { plan = JSON.parse(await fs.readFile(editPath, 'utf8')); } catch (e) { return 'Error: cannot read edit.json: ' + e.message; }
    const src = abs(plan.source), info = await probe(src);
    const transcript = await fs.readFile(path.join(root, 'clips', 'transcript.json'), 'utf8').then(JSON.parse).catch(() => null);
    const list = (plan.clips || []).filter(c => !a.only?.length || a.only.includes(c.id)).slice(0, 20); if (!list.length) return 'Error: no clips to render in edit.json';
    const done = [], errs = [];
    for (const c of list) {
      events?.push({ type: 'info', text: `กำลังเรนเดอร์ ${c.id}${c.title ? ' · ' + c.title : ''}`, t: Date.now() });
      try { const r = await renderClip(src, info, c, transcript, { root, signal, style: plan.style || {} }); done.push(r); events?.push({ type: 'video', path: r.path, t: Date.now() }); }
      catch (e) { errs.push(`${c.id}: ${e.message}`); }
    }
    return JSON.stringify({ rendered: done, errors: errs }) + (errs.length ? '\nFix edit.json and render again only the failed clips.' : '\nOpen a cover with look_at_image if you want to check it. Tell the user they can edit clips/edit.json (times, subtitle text, style, caption) and ask you to render again.');
  }
  return 'Error: unknown action';
}

module.exports = { CLIP_TOOL, clipTool, setFfmpeg, probe, transcribe, speechParts, mapper, assFile, renderClip };
