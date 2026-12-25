import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// expo-router ใช้ไฟล์ใน src/app เป็นหน้า · ไฟล์ว่างหรือไม่มี export default ผ่าน typecheck แต่หน้านั้นหายไปจากแอป (หน้ารับการล็อกอินเคยว่างโดยไม่มีอะไรเตือน)
test('ทุกหน้าใน src/app มีหน้าจอจริง', () => {
  const root = new URL('../src/app/', import.meta.url).pathname, files = (readdirSync(root, { recursive: true }) as string[]).filter(f => /\.tsx$/.test(f) && statSync(join(root, f)).isFile());
  assert.ok(files.includes('app/return.tsx') && files.length >= 6);
  for (const f of files) assert.match(readFileSync(join(root, f), 'utf8'), /export default function \w+\(/, f);
});
