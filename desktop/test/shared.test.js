// สำเนาของไฟล์ในเว็บที่แอปคอมและเครื่องคลาวด์ใช้ด้วย · ไม่ตรงกัน: รัน "node test/shared.test.js write" ในโฟลเดอร์ desktop
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const SHARED = ['logs.js', 'codekit.js', 'apikit.js', 'textbits.js', 'threads.js', 'workkit.js'], from = f => path.join(__dirname, '../../astracode/src', f), to = f => path.join(__dirname, '..', f);
const text = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n'); // git บน Windows ดึงไฟล์มาเป็น CRLF
const made = f => { const s = text(from(f)), names = [...s.matchAll(/^export (?:const|(?:async )?function) (\w+)/gm)].map(m => m[1]); return `// คัดลอกจาก astracode/src/${f} (แอปคอมและเครื่องคลาวด์ใช้ CommonJS): แก้ที่ไฟล์นั้นแล้วสร้างใหม่ เทสต์ใน test/shared.test.js บอกคำสั่ง\n` + s.replace(/^import (\{[^}]*\}) from '(\.\/\w+\.js)';/gm, "const $1 = require('$2');").replace(/^export /gm, '') + 'module.exports = { ' + names.join(', ') + ' };\n'; };
if (process.argv[2] === 'write') for (const f of SHARED) fs.writeFileSync(to(f), made(f));
else {
  for (const f of SHARED) test(f + ' is the same as the one the website uses', () => assert.equal(text(to(f)), made(f)));
  test('a long test log keeps the failure in the middle, and points at the file with everything', () => {
    const { cmdOf, isLog, squeezeOut } = require('../logs.js'), ok = Array.from({ length: 700 }, (_, i) => `ok ${i} - passes`).join('\n'), t = `${ok}\nnot ok 701 - sums\n  Error: expected 3 got 4\n${ok}\n# fail 1`;
    const s = squeezeOut(t, isLog(cmdOf('run_command', { command: 'npm test' })), { more: 'Everything: .kyber-tmp/x.txt' }); assert.ok(s.length < 4000); assert.match(s, /expected 3 got 4/); assert.match(s, /Everything: \.kyber-tmp\/x\.txt\]$/);
  });
}
