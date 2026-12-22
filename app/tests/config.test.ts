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
