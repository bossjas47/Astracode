// ทดสอบแกนระบบตัดต่อ v2 (clipkit.js): ตัดคำไทย, เวลาทีละคำ, ตัดคำเติม/ช่วงเงียบ, ไทม์ไลน์, ซับ, ซูม, แผน AI → project
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const K = require('../clipkit');

test('Thai words: split with Intl.Segmenter, one-letter Thai pieces join the previous word, punctuation sticks to the word', () => {
  const w = K.splitWords('สวัสดีครับทุกคน วันนี้ขายของกัน!');
  assert.ok(w.length >= 5, w.join('|'));
  assert.ok(w.includes('สวัสดี') && w.some(x => x.endsWith('!')));
  assert.ok(!w.some(x => /^[฀-๿]$/.test(x)), 'no single Thai letters');
});

test('word timing: a line is split over its time by word length; fillers are detected in Thai and English', () => {
  const ws = K.wordsFromLines([{ t: 1, e: 3, x: 'ราคา 299 บาท' }]);
  assert.equal(ws[0].t, 1); assert.ok(Math.abs(ws.at(-1).e - 3) < 0.01);
  assert.ok(ws.every((w, i) => !i || w.t >= ws[i - 1].e - 1e-6));
  assert.ok(K.isFiller('เอ่อ') && K.isFiller('Um,') && !K.isFiller('ราคา'));
});

test('keep ranges: fillers and long gaps are cut, short pauses stay, padding is added', () => {
  const words = [{ t: 0, e: 0.5, w: 'สวัสดี' }, { t: 0.6, e: 0.9, w: 'เอ่อ' }, { t: 1.0, e: 1.5, w: 'วันนี้' }, { t: 3.0, e: 3.5, w: 'ราคา' }];
  const r = K.keepRanges(words, 0, 4);
  assert.equal(r.length, 2, JSON.stringify(r)); // ช่องว่าง 1.5 → 3.0 ยาวเกิน 0.6 วิ = ตัด
  assert.ok(r[0].a === 0 && r[0].b >= 1.5 && r[1].a < 3.0 && r[1].b > 3.5);
  assert.deepEqual(K.keepRanges(words, 0, 4, { cutFillers: false, gap: 99 }).length, 1);
});

test('timeline: segments play back to back; time maps both ways; speed shortens a segment', () => {
  const p = K.normalize({ sources: [{ id: 's1', path: 'a.mp4' }], video: [{ src: 's1', in: 10, out: 14 }, { src: 's1', in: 20, out: 24, speed: 2 }] });
  assert.equal(K.duration(p), 6);
  assert.equal(K.at(p, 1).srcT, 11); assert.equal(K.at(p, 5).srcT, 22); assert.equal(K.at(p, 5).i, 1);
  assert.equal(K.toOut(p, 's1', 22), 5); assert.equal(K.toOut(p, 's1', 17), null);
});

test('captions: groups of N words, the spoken word is active, gaps start a new group, nothing between groups', () => {
  const words = [0, 1, 2, 3, 4].map(i => ({ t: i * 0.5, e: i * 0.5 + 0.4, w: 'ค' + i })).concat([{ t: 5, e: 5.4, w: 'ท้าย' }]);
  const p = K.normalize({ captions: { style: 'pop', words } });
  const c = K.captionAt(p, 0.6);
  assert.equal(c.words.length, 3); assert.equal(c.words.find(w => w.active).w, 'ค1');
  assert.equal(K.captionAt(p, 1.6).words[0].w, 'ค3', 'second group');
  assert.equal(K.captionAt(p, 5.1).words.map(w => w.w).join(), 'ท้าย', 'gap > 0.5 s = new group');
  assert.equal(K.captionAt(p, 4.5), null);
});

test('zoom keyframes ease in, hold and ease out; segment crop zoom is the base', () => {
  const p = K.normalize({ sources: [{ id: 's1', path: 'a' }], video: [{ src: 's1', in: 0, out: 10, crop: { zoom: 1.1 } }], zooms: [{ t: 2, zoom: 1.3, dur: 1, ramp: 0.2 }] });
  assert.equal(K.zoomAt(p, 1).z, 1.1); assert.equal(K.zoomAt(p, 2.5).z, 1.3); assert.equal(K.zoomAt(p, 5).z, 1.1);
  assert.ok(K.zoomAt(p, 2.1).z > 1.1 && K.zoomAt(p, 2.1).z < 1.3);
});

test('normalize drops bad input: unknown styles/filters/sfx, segments without a source, out <= in', () => {
  const p = K.normalize({ sources: [{ id: 's1', path: 'a' }], video: [{ src: 's1', in: 5, out: 2 }, { src: 'zz', in: 0, out: 3 }, { src: 's1', in: 0, out: 3, speed: 99 }], captions: { style: 'nope', words: [{ t: 0, e: 1, w: '  ' }] }, filter: 'xx', audio: { sfx: [{ t: 1, kind: 'laser' }, { t: 2, kind: 'pop' }] } });
  assert.equal(p.video.length, 1); assert.equal(p.video[0].speed, 4); assert.equal(p.captions.style, 'pop'); assert.equal(p.captions.words.length, 0);
  assert.equal(p.filter, 'none'); assert.deepEqual(p.audio.sfx.map(s => s.kind), ['pop']);
});

test('AI plan → project: fillers and gaps cut, words moved onto the new timeline, highlights, emphasis zooms + pops, hook/price/CTA, music ducking spans', () => {
  const transcript = { lines: [{ t: 10, e: 12, x: 'สวัสดีครับ เอ่อ วันนี้' }, { t: 15, e: 17, x: 'ลดราคา พิเศษ 299 บาท' }] };
  const p = K.fromPlan({ source: 'live.mp4', info: { duration: 60, width: 1920, height: 1080 }, transcript, music: 'song.mp3',
    clip: { start: 9.5, end: 17.5, hook: 'ลดแรง 299', price: '฿299', cta: 'กดตะกร้าเลย', highlights: ['299'], emphasis: ['ลดราคา'], emojis: { 'บาท': '🔥' } } });
  assert.equal(p.v, 2); assert.ok(p.video.length >= 2, 'gap 12→15 s is cut');
  assert.ok(K.duration(p) < 8 - 2.4, 'shorter than the raw 8 s: ' + K.duration(p));
  assert.ok(!p.captions.words.some(w => K.isFiller(w.w)), 'no fillers in captions');
  assert.ok(p.captions.words.some(w => w.hl && w.w.includes('299')));
  assert.ok(p.captions.words.some(w => w.emoji === '🔥'));
  assert.equal(p.zooms.length, 1); assert.ok(p.audio.sfx.some(s => s.kind === 'pop') && p.audio.sfx.some(s => s.kind === 'whoosh') && p.audio.sfx.some(s => s.kind === 'ding'));
  assert.deepEqual(p.texts.map(x => x.style), ['hook', 'tag', 'cta']);
  assert.equal(p.audio.music.src, 'song.mp3');
  const sp = K.speechSpans(p); assert.ok(sp.length >= 1 && sp.every(([a, b]) => b > a));
  const w0 = p.captions.words[0]; assert.ok(w0.t >= 0 && w0.t < 1, 'first word near the start of the new timeline');
});

test('the web copy of clipkit.js is identical to the desktop one', () => {
  const web = path.join(__dirname, '..', '..', 'astracode', 'public', 'clipkit.js');
  assert.equal(fs.readFileSync(web, 'utf8'), fs.readFileSync(path.join(__dirname, '..', 'clipkit.js'), 'utf8'), 'copy desktop/clipkit.js to astracode/public/clipkit.js');
});

test('Harness video_clip "project": edit.json + transcript → clips/<id>.kproj.json timelines; cloud refuses to render', { skip: require('child_process').spawnSync('ffmpeg', ['-version']).status !== 0 }, async () => {
  const os = require('os'), { execFileSync } = require('child_process'), root = fs.mkdtempSync(path.join(os.tmpdir(), 'kclip-'));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=25:duration=12', '-f', 'lavfi', '-i', 'sine=duration=12', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', path.join(root, 'v.mp4')]);
  fs.mkdirSync(path.join(root, 'clips'));
  fs.writeFileSync(path.join(root, 'clips', 'transcript.json'), JSON.stringify({ lines: [{ t: 1, e: 3, x: 'สวัสดีครับ เอ่อ วันนี้' }, { t: 6, e: 9, x: 'ลดราคา 299 บาท' }] }));
  fs.writeFileSync(path.join(root, 'clips', 'edit.json'), JSON.stringify({ source: 'v.mp4', clips: [{ id: 'clip1', start: 0.5, end: 9.5, style: 'sale', hook: 'ลดแรง', highlights: ['299'], emphasis: ['ลดราคา'], price: '฿299', cta: 'กดตะกร้า', caption: 'ของดี', hashtags: ['#ลดราคา'] }, { id: 'bad', start: 5, end: 2 }] }));
  const { clipTool } = require('../clip');
  const r = await clipTool({ action: 'project' }, { root, events: [] });
  assert.match(r, /clip1: clips\/clip1\.kproj\.json/); assert.match(r, /bad: skipped/);
  const p = JSON.parse(fs.readFileSync(path.join(root, 'clips', 'clip1.kproj.json'), 'utf8'));
  assert.equal(p.v, 2); assert.equal(p.captions.style, 'sale'); assert.ok(p.video.length >= 2); assert.equal(p.hashtags[0], '#ลดราคา'); assert.equal(p.sources[0].path, 'v.mp4');
  const was = process.env.KYBER_CLOUD; process.env.KYBER_CLOUD = '1';
  try { assert.match(await clipTool({ action: 'render' }, { root }), /rendered on the customer's device/); } finally { if (was == null) delete process.env.KYBER_CLOUD; else process.env.KYBER_CLOUD = was; }
});

test('editing cuts: split keeps the picture continuous; removing or trimming a segment moves captions/zooms/SFX/texts with their content and drops what was cut', () => {
  const base = K.normalize({ sources: [{ id: 's1', path: 'a' }], video: [{ src: 's1', in: 0, out: 10 }],
    captions: { words: [{ t: 1, e: 1.5, w: 'หนึ่ง' }, { t: 6, e: 6.5, w: 'หก' }] }, zooms: [{ t: 6, zoom: 1.3 }], audio: { sfx: [{ t: 1, kind: 'pop' }, { t: 6, kind: 'ding' }] }, texts: [{ t: 0, e: 2, text: 'hook', style: 'hook' }, { t: 6, e: 8, text: 'ราคา', style: 'tag' }] });
  const sp = K.splitAt(base, 4); assert.equal(sp.video.length, 2); assert.equal(sp.video[0].out, 4); assert.equal(sp.video[1].in, 4); assert.equal(K.duration(sp), 10);
  const cut = K.normalize({ ...sp, video: [{ ...sp.video[0], out: 2 }, sp.video[1]] }); // ตัด 2-4 วิ ออก
  const r = K.reanchor(sp, cut);
  assert.equal(r.captions.words[0].t, 1); assert.equal(r.captions.words[1].t, 4, 'word at 6 s moves to 4 s');
  assert.equal(r.zooms[0].t, 4); assert.deepEqual(r.audio.sfx.map(x => x.t), [1, 4]); assert.equal(r.texts[1].t, 4); assert.equal(r.texts[0].t, 0);
  const del = K.normalize({ ...sp, video: [sp.video[0]] }), r2 = K.reanchor(sp, del); // ลบชิ้นหลัง
  assert.equal(r2.captions.words.length, 1); assert.equal(r2.zooms.length, 0); assert.equal(r2.texts.length, 1);
});

test('face track: the crop centre follows project.track smoothly, a segment can opt out, and trimming keeps the path on its content', () => {
  const p = K.normalize({ sources: [{ id: 's1', path: 'a' }], video: [{ src: 's1', in: 0, out: 4 }, { src: 's1', in: 4, out: 8, crop: { track: false, x: 0.5 } }], track: [{ t: 0, x: 0.2, y: 0.4 }, { t: 2, x: 0.8, y: 0.4 }] });
  assert.equal(K.zoomAt(p, 0).x, 0.2); assert.equal(K.zoomAt(p, 2.5).x, 0.8); const mid = K.zoomAt(p, 1).x; assert.ok(mid > 0.2 && mid < 0.8);
  assert.equal(K.zoomAt(p, 5).x, 0.5, 'segment 2 opts out');
  const cut = K.normalize({ ...p, video: [{ ...p.video[0], in: 1 }, p.video[1]] }), r = K.reanchor(p, cut);
  assert.equal(r.track[0].t, 1, 'point at source 2 s moves to 1 s'); assert.equal(r.track.length, 1, 'point at 0 s was cut');
});

test('B-roll overlays: normalize drops unknown sources, clamps values; reanchor follows cuts', () => {
  const p = K.normalize({ sources: [{ id: 's1', path: 'a.mp4' }, { id: 'b1', path: 'broll/x.jpg', kind: 'image' }],
    video: [{ src: 's1', in: 0, out: 10 }],
    overlays: [{ src: 'b1', t: 4, e: 6, mode: 'pip', size: 5 }, { src: 'nope', t: 1, e: 2 }, { src: 'b1', t: 8, e: 7 }] });
  assert.equal(p.overlays.length, 2); assert.equal(p.overlays[0].size, 1); assert.equal(p.overlays[0].mode, 'pip');
  assert.ok(p.overlays[1].e - p.overlays[1].t > 0.19, 'end after start');
  assert.deepEqual(K.overlaysAt(p, 5).map(o => o.t), [4]); assert.equal(K.overlaysAt(p, 6).length, 0);
  const cut = K.normalize({ ...p, video: [{ src: 's1', in: 2, out: 10 }] }), r = K.reanchor(p, cut);
  assert.equal(r.overlays[0].t, 2, 'overlay at source 4 s moves to 2 s');
  assert.ok(K.TRANSITIONS.includes('blur') && K.TRANSITIONS.includes('slide'));
});

test('templates: one call sets caption style, filter, transitions and cut sounds; re-applying replaces the old cut sounds; a slow-motion split is not a cut', () => {
  const plan = { source: 'g.mp4', info: { duration: 100, width: 1920, height: 1080 }, transcript: { lines: [] } };
  const q = K.fromPlan({ ...plan, clip: { template: 'game', ranges: [[10, 20], [50, 58]], slowmo: [{ t: 15, dur: 1 }] } });
  assert.deepEqual(q.video.map(v => [v.in, v.out, v.speed]), [[10, 15, 1], [15, 16, 0.5], [16, 20, 1], [50, 58, 1]]);
  assert.equal(K.duration(q), 5 + 2 + 4 + 8, 'slow motion doubles that second');
  assert.deepEqual(q.video.map(v => v.transition.type), ['none', 'none', 'none', 'zoom'], 'only the real cut gets a transition');
  assert.equal(q.audio.sfx.filter(x => x.cut).length, 1); assert.equal(q.captions.style, 'neon'); assert.equal(q.template, 'game');
  const r = K.applyTemplate(q, 'premium');
  assert.equal(r.captions.style, 'minimal'); assert.equal(r.filter, 'film'); assert.equal(r.audio.sfx.filter(x => x.cut).length, 0, 'premium has no cut sound');
  assert.equal(r.video[3].transition.type, 'fade');
  const own = K.fromPlan({ ...plan, clip: { template: 'sale', start: 0, end: 10, style: 'boxed' } }); assert.equal(own.captions.style, 'boxed', 'explicit style wins'); assert.equal(own.filter, 'warm');
});

test('photos → video: one segment per photo, changes on every k-th beat near the wanted length, Ken Burns moves rotate, landscape photos get the blurred background', () => {
  const beats = Array.from({ length: 80 }, (_, i) => 0.5 + i * 0.5);
  const p = K.fromPhotos({ images: [...Array(6)].map((_, i) => ({ path: `p/${i}.jpg`, width: i === 5 ? 1600 : 800, height: i === 5 ? 900 : 1000, text: i === 1 ? 'ทะเลสวย' : '' })), beats, per: 2, music: 'm.mp3', hook: 'ทริปทะเล', cta: 'ติดตามเลย' });
  assert.equal(p.video.length, 6); assert.ok(p.video.every(v => Math.abs(v.out - 2) < 0.01), 'each photo lasts 4 beats = 2 s');
  assert.deepEqual(p.video.slice(0, 4).map(v => v.kb), ['in', 'right', 'out', 'left']); assert.equal(p.video[5].fit, 'blur'); assert.equal(p.video[0].fit, 'crop');
  assert.ok(p.sources.every(s => s.kind === 'image')); assert.equal(p.audio.music.src, 'm.mp3'); assert.equal(p.audio.voice, 0);
  assert.deepEqual(p.texts.map(t => t.style), ['hook', 'label', 'cta']); assert.equal(p.template, 'story'); assert.equal(p.video[1].transition.type, 'blur');
  const noBeat = K.fromPhotos({ images: [{ path: 'a.jpg' }, { path: 'b.jpg' }], per: 3 }); assert.equal(K.duration(noBeat), 6);
});

test('Harness video_clip "highlights" finds the loud, fast-cut part of a game clip; "photos" detects the music beat and builds the photo video', { skip: require('child_process').spawnSync('ffmpeg', ['-version']).status !== 0 }, async () => {
  const { execFileSync } = require('child_process'), os = require('os'), { clipTool, beats } = require('../clip');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kclip4-')); fs.mkdirSync(path.join(root, 'photos'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x224466:s=320x180:d=30,format=yuv420p', '-f', 'lavfi', '-i', 'color=c=red:s=320x180:d=30',
    '-f', 'lavfi', '-i', "aevalsrc='0.02*sin(2*PI*220*t)+if(between(t,14,18),0.8*sin(2*PI*440*t),0)':s=22050:d=30",
    '-filter_complex', "[0][1]overlay=enable='between(t,14.5,15)+between(t,16,16.5)+between(t,17,17.4)'[v]", '-map', '[v]', '-map', '2', '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-shortest', path.join(root, 'game.mp4')]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='if(lt(mod(t,0.5),0.03),0.9*sin(2*PI*80*t)*exp(-40*mod(t,0.5)),0)':s=22050:d=20", path.join(root, 'music.mp3')]);
  for (let i = 1; i <= 4; i++) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x${i}${i}6699:s=400x500:d=1`, '-frames:v', '1', path.join(root, 'photos', `${i}.jpg`)]);
  const hl = await clipTool({ action: 'highlights', path: 'game.mp4', len: 6, count: 3 }, { root });
  const top = JSON.parse(fs.readFileSync(path.join(root, 'clips', 'highlights.json'), 'utf8')).highlights[0];
  assert.ok(top.start <= 14 && top.end >= 17 && top.peak >= 14 && top.peak <= 18, hl);
  const b = await beats(path.join(root, 'music.mp3')); assert.ok(Math.abs(b.bpm - 120) <= 2, 'bpm ' + b.bpm);
  const out = await clipTool({ action: 'photos', path: 'photos', music: 'music.mp3', per: 1, hook: 'ทดสอบ' }, { root });
  const p = JSON.parse(fs.readFileSync(path.join(root, 'clips', 'photos.kproj.json'), 'utf8')), ed = JSON.parse(fs.readFileSync(path.join(root, 'clips', 'edit.json'), 'utf8'));
  assert.equal(p.video.length, 4, out); assert.ok(p.video.every(v => Math.abs(v.out - 1) < 0.06), 'two beats per photo');
  assert.equal(p.sources[0].width, 400); assert.equal(ed.clips[0].kind, 'photos'); assert.match(out, /120 BPM/);
  fs.rmSync(root, { recursive: true, force: true });
});
