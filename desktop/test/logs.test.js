// logs.js = สำเนาของ astracode/src/logs.js · ไม่ตรงกัน: รัน "node test/logs.test.js write" ในโฟลเดอร์ desktop
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const from = path.join(__dirname, '../../astracode/src/logs.js'), to = path.join(__dirname, '../logs.js');
const made = () => { const s = fs.readFileSync(from, 'utf8'), names = [...s.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]); return '// คัดลอกจาก astracode/src/logs.js (แอปคอมและเครื่องคลาวด์ใช้ CommonJS): แก้ที่ไฟล์นั้นแล้วสร้างใหม่ เทสต์ใน test/logs.test.js บอกคำสั่ง\n' + s.replace(/^export /gm, '') + 'module.exports = { ' + names.join(', ') + ' };\n'; };
if (process.argv[2] === 'write') fs.writeFileSync(to, made());
else {
  test('logs.js is the same as the one the website uses', () => assert.equal(fs.readFileSync(to, 'utf8'), made()));
  test('a long test log keeps the failure in the middle, and points at the file with everything', () => {
    const { cmdOf, isLog, squeezeOut } = require('../logs.js'), ok = Array.from({ length: 700 }, (_, i) => `ok ${i} - passes`).join('\n'), t = `${ok}\nnot ok 701 - sums\n  Error: expected 3 got 4\n${ok}\n# fail 1`;
    const s = squeezeOut(t, isLog(cmdOf('run_command', { command: 'npm test' })), { more: 'Everything: .kyber-tmp/x.txt' }); assert.ok(s.length < 4000); assert.match(s, /expected 3 got 4/); assert.match(s, /Everything: \.kyber-tmp\/x\.txt\]$/);
  });
}
