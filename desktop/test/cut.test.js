// Kyber Cut: เครื่องยนต์ตัดช่องเงียบ (FCP7 XML จาก Premiere + ffmpeg) ทดสอบกับไฟล์เสียงจริงที่สร้างขึ้น
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const X = require('../cut/engine/xml');
const fcp = require('../cut/engine/fcp');
const S = require('../cut/engine/cut');
const A = require('../cut/engine/audio');

// ตัวที่มากับแอปก่อน (แพ็กเกจอาจลงไว้แต่ยังไม่ได้โหลดตัวโปรแกรม) แล้วค่อยตัวของเครื่อง · ไม่มีเลย = ข้ามเทสต์เสียงจริง
const runs = f => { try { return !!f && !require('node:child_process').spawnSync(f, ['-version'], { stdio: 'ignore' }).error; } catch { return false; } };
let own = ''; try { own = String(require('ffmpeg-static')); } catch { /* ไม่ได้ลงแพ็กเกจ */ }
const FF = [own, 'ffmpeg'].find(runs) || null;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kcut-'));

// เสียง: พูด 2s · เงียบ 1.5s · พูด 3s · เงียบ 0.3s · พูด 1s · เงียบ 2s · พูด 2s = 11.8s
function media() {
  const f = path.join(dir, 'talk.mp4');
  if (fs.existsSync(f)) return f;
  const seg = (s, on) => on ? `sine=frequency=220:duration=${s}:sample_rate=48000,volume=0.3` : `anullsrc=r=48000:cl=mono,atrim=duration=${s}`;
  const parts = [[2, 1], [1.5, 0], [3, 1], [0.3, 0], [1, 1], [2, 0], [2, 1]];
  const filt = parts.map(([s, on], i) => `${seg(s, on)},aformat=sample_fmts=fltp:channel_layouts=mono[a${i}]`).join(';') + ';' + parts.map((_, i) => `[a${i}]`).join('') + `concat=n=${parts.length}:v=0:a=1[a]`;
  execFileSync(FF, ['-hide_banner', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x180:r=25:d=11.8', '-filter_complex', filt, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-shortest', f]);
  return f;
}

// XML แบบที่ Premiere ส่งออก: V1+A1 ผูกกัน (link) · V2 มีไตเติล · marker บน sequence
const fixture = file => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="4">
<sequence id="sequence-1"><uuid>abc-123</uuid><name>Ep1 สัมภาษณ์</name><duration>295</duration>
<rate><timebase>25</timebase><ntsc>FALSE</ntsc></rate>
<marker><name>intro</name><in>20</in><out>-1</out></marker>
<marker><name>in silence</name><in>60</in><out>-1</out></marker>
<media>
 <video><format><samplecharacteristics><width>1920</width><height>1080</height></samplecharacteristics></format>
  <track>
   <clipitem id="clipitem-1"><name>talk.mp4</name><enabled>TRUE</enabled><duration>295</duration><rate><timebase>25</timebase><ntsc>FALSE</ntsc></rate>
    <start>0</start><end>295</end><in>0</in><out>295</out>
    <file id="file-1"><name>talk.mp4</name><pathurl>file://localhost${encodeURI(file)}</pathurl><rate><timebase>25</timebase><ntsc>FALSE</ntsc></rate><duration>295</duration><media><video/><audio/></media></file>
    <link><linkclipref>clipitem-1</linkclipref><mediatype>video</mediatype><trackindex>1</trackindex><clipindex>1</clipindex></link>
    <link><linkclipref>clipitem-2</linkclipref><mediatype>audio</mediatype><trackindex>1</trackindex><clipindex>1</clipindex></link>
   </clipitem>
  </track>
  <track>
   <generatoritem id="generatoritem-1"><name>Title</name><start>100</start><end>200</end><in>0</in><out>100</out><effect><name>Text</name></effect></generatoritem>
  </track>
 </video>
 <audio>
  <track>
   <clipitem id="clipitem-2"><name>talk.mp4</name><enabled>TRUE</enabled><rate><timebase>25</timebase><ntsc>FALSE</ntsc></rate>
    <start>0</start><end>295</end><in>0</in><out>295</out><file id="file-1"/>
    <sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>
    <link><linkclipref>clipitem-1</linkclipref><mediatype>video</mediatype><trackindex>1</trackindex><clipindex>1</clipindex></link>
    <link><linkclipref>clipitem-2</linkclipref><mediatype>audio</mediatype><trackindex>1</trackindex><clipindex>1</clipindex></link>
   </clipitem>
  </track>
 </audio>
</media>
</sequence>
</xmeml>`;

test('cut xml: parse and write round-trip keeps structure, entities and Thai text', () => {
  const src = '<?xml version="1.0"?>\n<a x="1 &amp; 2"><b>ไทย &lt;ok&gt;</b><c/><d><![CDATA[raw <x>]]></d></a>';
  const doc = X.parse(src), back = X.parse(X.write(doc));
  assert.equal(X.text(X.path(back, 'a', 'b')), 'ไทย <ok>');
  assert.equal(X.path(back, 'a').attrs.x, '1 & 2');
  assert.equal(X.text(X.path(back, 'a', 'd')), 'raw <x>');
  assert.throws(() => X.parse('<a><b></a>'), /ไม่ตรง/);
});

test('cut fcp: file paths, ntsc rates and transition edges from Premiere XML', () => {
  assert.equal(fcp.filePath('file://localhost/C%3a/Users/me/clip%20one.mp4'), 'C:/Users/me/clip one.mp4');
  assert.equal(fcp.filePath('file://localhost/Volumes/SSD/a.mov'), '/Volumes/SSD/a.mov');
  assert.ok(Math.abs(fcp.rateOf(X.parse('<x><rate><timebase>30</timebase><ntsc>TRUE</ntsc></rate></x>').kids[0]).fps - 29.97) < 0.01);
  const t = X.parse(`<track><clipitem id="a"><start>0</start><end>-1</end></clipitem><transitionitem><start>90</start><end>110</end><alignment>center</alignment></transitionitem><clipitem id="b"><start>-1</start><end>200</end></clipitem></track>`).kids[0];
  const e = [...fcp.resolveEdges(t).values()];
  assert.deepEqual(e, [{ s: 0, e: 100 }, { s: 100, e: 200 }]);
});

test('cut cut: clips split by keep ranges, rippled, links re-pointed, files referenced once, markers shifted', () => {
  const p = fcp.read(fixture('/tmp/x.mp4'));
  assert.equal(p.name, 'Ep1 สัมภาษณ์'); assert.equal(p.rate.fps, 25); assert.equal(p.audio[0].clips[0].path, '/tmp/x.mp4');
  const { xml, duration } = fcp.cut(p, [[0, 53], [85, 198], [242, 295]], { name: 'Ep1 · ตัดเงียบ' });
  assert.equal(duration, 53 + 113 + 53);
  const d = X.parse(xml), seq = X.path(d, 'xmeml', 'sequence');
  assert.equal(X.text(X.kid(seq, 'name')), 'Ep1 · ตัดเงียบ'); assert.equal(X.kid(seq, 'uuid'), null); assert.notEqual(seq.attrs.id, 'sequence-1');
  const [v1, v2] = X.kids(X.path(seq, 'media', 'video'), 'track'), a1 = X.kid(X.path(seq, 'media', 'audio'), 'track');
  const span = c => [X.num(X.kid(c, 'start')), X.num(X.kid(c, 'end')), X.num(X.kid(c, 'in')), X.num(X.kid(c, 'out'))];
  assert.deepEqual(X.kids(v1, 'clipitem').map(span), [[0, 53, 0, 53], [53, 166, 85, 198], [166, 219, 242, 295]]);
  assert.deepEqual(X.kids(a1, 'clipitem').map(span), [[0, 53, 0, 53], [53, 166, 85, 198], [166, 219, 242, 295]]);
  // ไตเติล 100-200 อยู่ในช่วงที่ 2 (85-198) แล้วต่อด้วยช่วงที่ 3 ไม่มี → เหลือ 100-198 เลื่อนไปที่ 68-166
  assert.deepEqual(X.kids(v2, 'generatoritem').map(span), [[68, 166, 0, 98]]);
  // link ของชิ้นที่ 2 ของภาพชี้ไปชิ้นที่ 2 ของเสียง (clipindex 2)
  const l = X.kids(X.kids(v1, 'clipitem')[1], 'link').map(k => [X.text(X.kid(k, 'linkclipref')), X.text(X.kid(k, 'mediatype')), X.num(X.kid(k, 'clipindex'))]);
  assert.deepEqual(l, [['clipitem-1-k2', 'video', 2], ['clipitem-2-k2', 'audio', 2]]);
  // file เต็มครั้งเดียว ที่เหลืออ้าง id
  const files = [...X.kids(v1, 'clipitem'), ...X.kids(a1, 'clipitem')].map(c => X.kid(c, 'file'));
  assert.equal(files.filter(f => X.kid(f, 'pathurl')).length, 1); assert.ok(files.every(f => f.attrs.id === 'file-1'));
  // marker 20 อยู่ต่อ, marker 60 อยู่ในช่วงที่ตัด → หาย
  assert.deepEqual(X.kids(seq, 'marker').map(m => [X.text(X.kid(m, 'name')), X.num(X.kid(m, 'in'))]), [['intro', 20]]);
});

test('cut speech: silence shorter than minSilence stays, short blips drop, padding merges', () => {
  const db = new Float32Array(1000).fill(-90);
  const on = (a, b) => { for (let i = a; i < b; i++) db[i] = -20; };
  on(0, 200); on(350, 650); on(680, 780); on(900, 905); // 5 เฟรม = 50ms เคาะโต๊ะ
  assert.deepEqual(A.speech(db, { threshold: -40, minSilence: 0.45, pad: 0.1, minSpeech: 0.15 }).map(r => r.map(x => +x.toFixed(2))), [[0, 2.1], [3.4, 7.9]]);
  assert.deepEqual(A.speech(db, { threshold: -40, minSilence: 0.25, pad: 0.05, minSpeech: 0.15 }).length, 3);
  assert.equal(A.autoThreshold([db]), -55); // พื้นเงียบสนิท: ไม่ต่ำกว่า -55
});

test('cut end-to-end on real audio: analyze once, re-plan per preset, build a valid new sequence', { skip: !FF && 'no ffmpeg' }, async () => {
  const f = media(), parsed = S.read(fixture(f));
  const prog = []; const an = await S.analyze(parsed, { ffmpeg: FF, onProgress: p => prog.push(p) });
  assert.equal(an.items.length, 1); assert.equal(an.skipped.length, 0); assert.ok(prog.at(-1) >= 0.99);
  assert.ok(an.auto <= -30 && an.auto >= -55, 'auto threshold ' + an.auto);
  const vlog = S.plan(parsed, an, S.PRESETS.vlog);
  // ช่องเงียบ 0.3s เก็บไว้ (สั้นกว่า 0.45) · ตัด 2 จุด: 1.5s และ 2s ลบ padding 0.1 ต่อข้าง
  assert.equal(vlog.stats.cuts, 2);
  assert.ok(Math.abs(vlog.stats.saved - 3.04) < 0.15, 'saved ' + vlog.stats.saved);
  const fast = S.plan(parsed, an, S.PRESETS.fast);
  assert.equal(fast.stats.cuts, 3, 'fast also cuts the 0.3s pause');
  assert.ok(fast.stats.after < vlog.stats.after);
  const strict = S.plan(parsed, an, { ...S.PRESETS.vlog, db: -10 }); // เกณฑ์สูงกว่าเสียง = ไม่มีเสียงพูด
  assert.throws(() => S.build(parsed, strict), /ไม่มีช่วงที่มีเสียงพูด/);
  const out = S.build(parsed, vlog);
  const d = X.parse(out.xml), seq = X.path(d, 'xmeml', 'sequence');
  assert.match(X.text(X.kid(seq, 'name')), /ตัดเงียบ$/);
  assert.equal(X.kids(X.kid(X.path(seq, 'media', 'audio'), 'track'), 'clipitem').length, 3);
  // เรนเดอร์จริงตามจุดตัดแล้ววัดความยาว: ต้องเท่ากับที่บอกลูกค้า
  const keepSec = vlog.keep.map(([a, b]) => [a / 25, b / 25]);
  const sel = keepSec.map(([a, b]) => `between(t,${a},${b})`).join('+'), outF = path.join(dir, 'cut.wav');
  execFileSync(FF, ['-hide_banner', '-v', 'error', '-y', '-i', f, '-af', `aselect='${sel}',asetpts=N/SR/TB`, outF]);
  const info = String(require('child_process').spawnSync(FF, ['-hide_banner', '-i', outF], { encoding: 'utf8' }).stderr);
  const dur = (info.match(/Duration: (\d+):(\d+):([\d.]+)/) || []).slice(1).reduce((s, v, i) => s + v * [3600, 60, 1][i], 0);
  assert.ok(dur > 0, 'could not measure rendered length');
  assert.ok(Math.abs(dur - vlog.stats.after) < 0.1, `rendered ${dur} vs ${vlog.stats.after}`);
  const wf = S.waveform(parsed, an, 200); assert.equal(wf.length, 200); assert.ok(Math.max(...wf) > -40 && Math.min(...wf) < -60);
  assert.deepEqual(S.markers(parsed, vlog).length, 2);
  assert.equal(S.fmt(3725), '1:02:05'); assert.equal(S.fmt(65), '1:05');
});

// Premiere 2020 (CEP 9) รัน panel บน Chromium 61 / Node 8: ห้ามใช้ไวยากรณ์ใหม่กว่า ES2017
test('cut code stays ES2017 so the panel loads in Premiere 2020+', () => {
  const strip = src => { let o = '', i = 0, q = null; while (i < src.length) { const c = src[i], d = src[i + 1];
    if (q) { if (c === '\\') { i += 2; continue; } if (c === q) q = null; i++; continue; }
    if (c === '/' && d === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; o += ' '; i++; continue; } o += c; i++; } return o; };
  const bad = [[/\?\.(?!\d)/, '?.'], [/\?\?/, '??'], [/\.at\(/, '.at()'], [/\bflatMap\(/, 'flatMap'], [/catch\s*\{/, 'catch {}'], [/\bmatchAll\(/, 'matchAll'], [/\breplaceAll\(/, 'replaceAll'], [/(\|\||&&)=/, 'logical assignment']];
  const dirs = ['engine', 'js'].map(d => path.join(__dirname, '..', 'cut', d)).filter(d => fs.existsSync(d));
  const files = dirs.flatMap(d => fs.readdirSync(d).filter(f => f.endsWith('.js')).map(f => path.join(d, f)));
  assert.ok(files.length >= 4);
  for (const f of files) { const s = strip(fs.readFileSync(f, 'utf8')); for (const [re, nm] of bad) assert.ok(!re.test(s), `${path.basename(f)} uses ${nm} (not supported in Premiere 2020)`); }
});

test('cut installer copies the panel, writes its config and notices when it must refresh', () => {
  const I = require('../cutinstall');
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), 'kappdata-'));
  const want = { key: 'sk-kyber-1', base: 'https://kyber.hypatir.dev', ffmpeg: 'C:/ff.exe', version: '0.16.2' };
  assert.equal(I.installed(appData), false); assert.equal(I.stale(appData, want), true);
  const r = I.install({ src: path.join(__dirname, '..', 'cut'), appData, ...want });
  assert.equal(r.dst, path.join(appData, 'Adobe', 'CEP', 'extensions', 'dev.hypatir.kyber.cut'));
  assert.ok(r.files >= 8); assert.ok(I.installed(appData));
  for (const f of ['index.html', 'js/panel.js', 'engine/cut.js', 'host/index.jsx']) assert.ok(fs.existsSync(path.join(r.dst, f)), f);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(r.dst, 'cut.json'), 'utf8')), want);
  assert.equal(I.stale(appData, want), false);
  assert.equal(I.stale(appData, { ...want, version: '0.16.3' }), true, 'app update re-copies');
  assert.equal(I.stale(appData, { ...want, key: 'sk-kyber-2' }), true, 'new account rewrites the key');
  fs.writeFileSync(path.join(r.dst, 'old.js'), 'x'); I.install({ src: path.join(__dirname, '..', 'cut'), appData, ...want });
  assert.ok(!fs.existsSync(path.join(r.dst, 'old.js')), 'reinstall removes files no longer shipped');
  // panel อ่าน manifest ได้: id ตรงกับโฟลเดอร์
  assert.match(fs.readFileSync(path.join(r.dst, 'CSXS', 'manifest.xml'), 'utf8'), new RegExp('ExtensionBundleId="' + I.ID + '"'));
});

test('cut core is shared: web copy identical, envelope from raw PCM matches the ffmpeg path, summary adds up', () => {
  const C = require('../cut/engine/cutcore');
  const web = path.join(__dirname, '..', '..', 'astracode', 'public', 'cutcore.js');
  assert.equal(fs.readFileSync(web, 'utf8'), fs.readFileSync(path.join(__dirname, '..', 'cut', 'engine', 'cutcore.js'), 'utf8'), 'copy desktop/cut/engine/cutcore.js to astracode/public/cutcore.js');
  assert.equal(A.speech, C.speech, 'Premiere engine uses the shared core');
  // 1s เสียง 0.3 amplitude · 1s เงียบ · 1s เสียง ที่ 8kHz (แบบที่เว็บได้จาก WebAudio)
  const sr = 8000, pcm = new Float32Array(sr * 3);
  for (let i = 0; i < pcm.length; i++) if (i < sr || i >= 2 * sr) pcm[i] = 0.3 * Math.sin(i / 3);
  const db = C.envelope(pcm, sr); assert.equal(db.length, 300);
  assert.ok(db[50] > -15 && db[150] === -100);
  const keep = C.speech(db, { threshold: C.autoThreshold([db]), minSilence: 0.45, pad: 0.1, minSpeech: 0.15 });
  assert.deepEqual(keep.map(r => r.map(x => Math.round(x * 100) / 100)), [[0, 1.1], [1.9, 3]]);
  const s = C.summary(keep, 3); assert.equal(s.cuts, 1); assert.ok(Math.abs(s.saved - 0.8) < 1e-9);
  assert.equal(C.bins(db, 3).length, 3);
  const i16 = Int16Array.from(pcm, v => Math.round(v * 32767)); assert.ok(Math.abs(C.envelope(i16, sr)[50] - db[50]) < 0.01, 'int16 and float give the same level');
});
