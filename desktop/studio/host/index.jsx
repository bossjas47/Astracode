// Kyber Studio: ส่วนที่รันใน Premiere (ExtendScript, ES3: ไม่มี JSON ในตัว จึงประกอบข้อความเอง)
// ทำเฉพาะงานที่ต้องใช้ Premiere: อ่าน sequence ที่เปิดอยู่ · ส่งออก XML · นำเข้า sequence ใหม่ · ใส่ Marker
// งานหนัก (อ่านเสียง คำนวณจุดตัด เขียน XML) ทำใน panel ด้วย Node

function ks_q(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n') + '"'; }
function ks_err(e) { return '{"ok":false,"err":' + ks_q(e && e.toString ? e.toString() : e) + '}'; }

function ks_info() {
  try {
    if (!app.project) return '{"ok":false,"err":"noproject"}';
    var s = app.project.activeSequence;
    if (!s) return '{"ok":false,"err":"noseq"}';
    var a = [];
    for (var i = 0; i < s.audioTracks.numTracks; i++) {
      var t = s.audioTracks[i];
      a.push('{"index":' + (i + 1) + ',"name":' + ks_q(t.name || ('A' + (i + 1))) + ',"clips":' + t.clips.numItems + '}');
    }
    return '{"ok":true,"name":' + ks_q(s.name) + ',"id":' + ks_q(s.sequenceID) + ',"audio":[' + a.join(',') + '],"video":' + s.videoTracks.numTracks + '}';
  } catch (e) { return ks_err(e); }
}

function ks_export(path) {
  try {
    var s = app.project.activeSequence;
    if (!s) return '{"ok":false,"err":"noseq"}';
    s.exportAsFinalCutProXML(path, 1); // 1 = ไม่แสดงหน้าต่างถาม
    return '{"ok":true}';
  } catch (e) { return ks_err(e); }
}

// นำเข้า XML ที่ตัดแล้ว → sequence ใหม่ แล้วเปิดให้ทันที (หาจาก sequence ที่ไม่เคยมีก่อนนำเข้า)
function ks_import(path) {
  try {
    var before = {}, i;
    for (i = 0; i < app.project.sequences.numSequences; i++) before[app.project.sequences[i].sequenceID] = 1;
    var bin = app.project.getInsertionBin ? app.project.getInsertionBin() : app.project.rootItem;
    var ok = app.project.importFiles([path], 1, bin, 0);
    for (i = 0; i < app.project.sequences.numSequences; i++) {
      var s = app.project.sequences[i];
      if (!before[s.sequenceID]) { app.project.openSequence(s.sequenceID); return '{"ok":true,"name":' + ks_q(s.name) + '}'; }
    }
    return '{"ok":false,"err":' + ks_q(ok ? 'imported but the new sequence was not found' : 'import failed') + '}';
  } catch (e) { return ks_err(e); }
}

// list = [[วินาทีเริ่ม, วินาทีจบ], ...] บน sequence ที่เปิดอยู่
function ks_markers(src, label) {
  try {
    var s = app.project.activeSequence;
    if (!s) return '{"ok":false,"err":"noseq"}';
    var list = eval('(' + src + ')'), n = 0;
    for (var i = 0; i < list.length; i++) {
      var m = s.markers.createMarker(list[i][0]);
      try { var t = new Time(); t.seconds = list[i][1]; m.end = t; } catch (e1) { try { m.end = list[i][1]; } catch (e2) {} }
      m.name = label;
      try { m.setColorByIndex(1); } catch (e3) {}
      n++;
    }
    return '{"ok":true,"count":' + n + '}';
  } catch (e) { return ks_err(e); }
}
