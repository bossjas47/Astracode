// ของที่ Node รองรับแต่ Cloudflare Workers ไม่รองรับ: เทสต์บน Node ผ่าน แต่ใช้จริงพัง
// เคยเกิด: fetch(..., { redirect: 'error' }) ทำให้เชื่อม Remote MCP ไม่ได้ทุกตัว ("Invalid redirect value") · ใช้ 'manual' แล้วถือว่า 3xx = ล้มเหลว
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
test('worker code avoids fetch options Cloudflare Workers rejects', () => {
  const bad = [];
  for (const f of readdirSync(src).filter(f => f.endsWith('.js'))) {
    readFileSync(join(src, f), 'utf8').split('\n').forEach((l, i) => { if (/redirect\s*:\s*['"]error['"]/.test(l)) bad.push(`${f}:${i + 1}`); });
  }
  assert.deepEqual(bad, [], "redirect: 'error' throws on Workers; use redirect: 'manual' and treat 3xx as a failure");
});
