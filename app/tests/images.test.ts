import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE } from '../src/core/api.ts';
import { imageSource } from '../src/core/images.ts';

test('รูปในคำตอบ: โหลดเฉพาะของ Kyber และส่งโทเคนไปที่ Kyber เท่านั้น', () => {
  assert.deepEqual(imageSource('/api/img/12/ab-c_9.png', 'kya_x'), { uri: BASE + '/api/img/12/ab-c_9.png', headers: { authorization: 'Bearer kya_x' } });
  assert.equal(imageSource('data:image/png;base64,iVBORw0KGgo=', 'kya_x').headers, undefined);
  for (const url of ['https://evil.example/?d=secret', 'http://x.co/a.png', '//evil.example/api/img/1/a.png', '/api/img/../me', '/api/img/1/a.png?x=1', '/api/me', 'https://kyber.hypatir.dev.evil.example/api/img/1/a.png', 'data:text/html,<b>', 'file:///data/x.png', 'content://x', '']) assert.deepEqual(imageSource(url, 'kya_x'), { uri: '' }, url);
});
