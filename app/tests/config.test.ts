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
  const y = readFileSync(new URL('../../.github/workflows/app.yml', import.meta.url), 'utf8'), job = y.slice(y.indexOf('\n  beta:'), y.indexOf('\n  measure:'));
  assert.match(job, /if: github\.event_name == 'workflow_dispatch' && inputs\.beta && github\.ref == 'refs\/heads\/main'/); assert.match(y, /beta: \{[^}]*default: false \}/);
  const code = y.replace(/#.*$/gm, ''); assert.doesNotMatch(code, /dl\/Kyber\.apk|mobile-latest|version\.txt|\bKyber\.apk/); assert.equal(code.match(/r2 object put/g)?.length, 1); assert.equal(code.match(/contents: write/g)?.length, 1);
});
