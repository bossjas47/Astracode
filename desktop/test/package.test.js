// ไฟล์ที่แอปโหลดต้องอยู่ในตัวติดตั้ง (build.files) ไม่งั้นแอปที่ติดตั้งแล้วเปิดไม่ขึ้น (เคยหลุด: browse.js ใน 0.16)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), pkg = require('../package.json');

const globRe = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\0/g, '.*') + '$');
const packed = f => pkg.build.files.some(g => globRe(g).test(f));

test('every local file the app requires is packaged in the installer', () => {
  const seen = new Set(), todo = ['main.js'];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    for (const m of src.matchAll(/require\(\s*['"](\.\/[^'"]+)['"]\s*\)/g)) {
      let r = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1]));
      if (!/\.(js|json)$/.test(r)) r += fs.existsSync(path.join(root, r + '.js')) ? '.js' : '.json';
      if (fs.existsSync(path.join(root, r))) todo.push(r);
    }
  }
  const missing = [...seen].filter(f => !packed(f));
  assert.deepEqual(missing, [], 'not in package.json build.files: ' + missing.join(', '));
  assert.ok(seen.has('browse.js'));
});

test('Kyber Studio panel files ship with the app', () => {
  for (const f of ['studio/CSXS/manifest.xml', 'studio/index.html', 'studio/js/panel.js', 'studio/engine/studio.js', 'studio/host/index.jsx']) {
    assert.ok(fs.existsSync(path.join(root, f)), f + ' exists'); assert.ok(packed(f), f + ' packaged');
  }
});
