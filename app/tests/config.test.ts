import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url), read = (p: string) => readFileSync(new URL(p, root), 'utf8');

test('ภาษาที่ให้ระบายสีโค้ดต้องมีในไลบรารีจริง (ใส่ชื่อที่ไม่มี = build ล้มทั้ง Android และ iOS หลังรอหลายนาที)', () => {
  const lib = 'node_modules/react-native-enriched-markdown/cpp/highlight/grammar-versions.json';
  assert.ok(existsSync(new URL(lib, root)), 'ยังไม่ได้ npm ci');
  const have = Object.keys(JSON.parse(read(lib)).grammars), want: string[] = JSON.parse(read('package.json'))['enriched-markdown'].codeHighlightLanguages;
  assert.deepEqual(want.filter(l => !have.includes(l)), []);
});

test('ปล่อยรุ่นทดลองได้เฉพาะเมื่อสั่งด้วยมือบน main และไม่เขียนทับแอปตัวจริงของลูกค้า', () => {
  const y = readFileSync(new URL('../../.github/workflows/app.yml', import.meta.url), 'utf8'), job = y.slice(y.indexOf('\n  beta:'), y.indexOf('\n  release:'));
  assert.match(job, /github\.event_name == 'workflow_dispatch' && inputs\.beta && github\.ref == 'refs\/heads\/main'/); assert.match(y, /beta: \{[^}]*default: false \}/);
  assert.doesNotMatch(job.replace(/#.*$/gm, ''), /dl\/Kyber\.apk|mobile-latest|version\.txt|\bKyber\.apk/); // รุ่นทดลองไม่เขียนทับตัวจริง
});

test('แอปของลูกค้าเปลี่ยนเมื่อสั่ง release ด้วยมือบน main เท่านั้น เก็บแอปเดิมไว้ก่อน และไฟล์ขึ้นก่อนเลขรุ่น', () => {
  const y = readFileSync(new URL('../../.github/workflows/app.yml', import.meta.url), 'utf8').replace(/ #.*$/gm, ''), cut = (from: string, to: string) => y.slice(y.indexOf('\n  ' + from + ':'), y.indexOf('\n  ' + to + ':')), job = cut('release', 'measure');
  assert.match(y, /release: \{[^}]*default: false \}/); assert.match(job, /github\.event_name == 'workflow_dispatch' && inputs\.release && github\.ref == 'refs\/heads\/main' \}\}/);
  assert.ok(job.indexOf('gh release create mobile-1 ') > 0 && job.indexOf('gh release create mobile-1 ') < job.indexOf('mv out/')); assert.match(job, /for f in Kyber\.apk version\.txt; do/);
  const rest = y.replace(job, ''); assert.doesNotMatch(rest, /mobile-latest|version\.txt|dl\/Kyber\.apk/); // ไม่มีงานอื่นเขียนทับแอปของลูกค้า
  assert.equal(y.match(/r2 object put/g)?.length, 2); assert.equal(y.match(/contents: write/g)?.length, 2);
  assert.ok(!existsSync(new URL('../../.github/workflows/mobile.yml', import.meta.url)), 'workflow เก่าจะปล่อยแอปเดิมทับ 2.0 ทุกครั้งที่แก้ mobile/');
});

test('ทุกงานที่ต่อจาก sign ต้องรันจริง ไม่ถูกข้ามเงียบ ๆ ตอนงาน old ถูกข้าม', () => { // GitHub ข้ามทั้งสายเมื่อต้นสายถูกข้าม: เคยขึ้นเขียวทั้งที่ไม่ได้ลองลงทับแอปเดิมเลย
  const y = readFileSync(new URL('../../.github/workflows/app.yml', import.meta.url), 'utf8'), jobs = y.slice(y.indexOf('\njobs:')).split(/\n(?=  [a-z]+:\n)/).filter(j => /^    needs: sign$/m.test(j));
  assert.deepEqual(jobs.map(j => j.match(/^  ([a-z]+):/)![1]).sort(), ['ages', 'beta', 'gate', 'measure', 'release', 'rollback', 'upgrade']);
  for (const j of jobs) assert.match(j, /^    if: \$\{\{ !cancelled\(\) && needs\.sign\.result == 'success' && /m, j.slice(0, 40));
});
