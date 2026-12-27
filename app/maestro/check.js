// ถามเซิร์ฟเวอร์ทดสอบว่าแชตล่าสุดได้อะไรไปจริง (CONTROL จาก gate.mjs) · พังพร้อมเหตุผลถ้าไม่ตรง
var s = json(http.get(CONTROL + '/state').body), m = s.messages, last = m.length ? m[m.length - 1] : { role: '', text: '' };
var lines = (last.text.match(/บรรทัดที่ \d+ /g) || []).length;
var ok = {
  two: m.length === 2 && last.role === 'assistant',
  four: m.length === 4 && last.role === 'assistant',
  stopped: m.length === 2 && last.role === 'assistant' && lines >= 3 && lines < 24,
  edited: m.length === 2 && m[0].text === 'show me the code' && last.text.indexOf('reduce') > 0,
  picture: m.length === 2 && m[0].pictures === 1,
  whole: m.length === 2 && lines === 24,
  allowed: s.told === 2 && s.approvals.filter(function (a) { return a.status === 'done'; }).length === 1,
};
if (!ok[WANT]) throw new Error('เซิร์ฟเวอร์ได้ไม่ตรงกับ ' + WANT + ': ' + JSON.stringify({ roles: m.map(function (x) { return x.role; }), lines: lines, pictures: m.map(function (x) { return x.pictures; }), approvals: s.approvals, told: s.told }));
