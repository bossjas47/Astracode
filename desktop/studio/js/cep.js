// สะพานเล็ก ๆ ไปหา Premiere (แทน CSInterface.js ของ Adobe ใช้แค่ 3 อย่าง)
// นอก Premiere (หน้าตัวอย่าง/เทสต์) window.__adobe_cep__ ไม่มี → panel.js ใช้ข้อมูลจำลองแทน
(function () {
  'use strict';
  var cep = window.__adobe_cep__;
  window.KCEP = {
    inHost: !!cep,
    // เรียกฟังก์ชันใน host/index.jsx แล้วได้ object กลับ (ฝั่งนั้นคืนข้อความ JSON)
    call: function (fn, args) {
      var src = fn + '(' + (args || []).map(function (a) { return JSON.stringify(a); }).join(',') + ')';
      return new Promise(function (ok) {
        cep.evalScript(src, function (r) {
          if (r === 'EvalScript error.') return ok({ ok: false, err: 'host' });
          try { ok(JSON.parse(r)); } catch (e) { ok({ ok: false, err: String(r) }); }
        });
      });
    },
    // โฟลเดอร์ของ extension (ไว้หา engine และ studio.json)
    extDir: function () {
      var p = decodeURI(cep.getSystemPath('extension'));
      return /^file:\/\/\/[a-z]:/i.test(p) ? p.replace('file:///', '') : p.replace('file://', '');
    },
    open: function (url) {
      try { cep.openURLInDefaultBrowser(url); } catch (e) { window.open(url); }
    },
  };
})();
