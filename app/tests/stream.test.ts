import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { applyEvent, newAnswer, Pacer, SseReader, type StreamEvent } from '../src/core/stream.ts';
import { Blocks, segmentsOf, splitBlocks } from '../src/core/segments.ts';

type Fixture = { chars: number; sha256: string; thinking: string | null; sse: string };
const fixture = (name: string): Fixture => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
const long = fixture('stream-20k'), think = fixture('stream-think');
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

// ตัวอ่านของเว็บ: ดึงจากไฟล์จริง ผลของแอปต้องเท่ากันเสมอ
const web = (() => {
  const src = readFileSync(new URL('../../astracode/public/app.js', import.meta.url), 'utf8');
  const cut = (from: string, to: string) => { const i = src.indexOf(from), j = src.indexOf(to, i); assert.ok(i >= 0 && j > i, `หาโค้ดเว็บไม่เจอ: ${from}`); return src.slice(i, j); };
  const code = cut('const SEG_MARK', 'function paintStreaming') + cut('function onStreamEvent', '// คัดลอก:');
  return new Function('thinkHTML', 'md', 'waitHTML', code + '; return { onStreamEvent, segHTML, hasSegs };')(
    (m: { thinking: string }) => m.thinking ? `<T>${m.thinking}</T>` : '', (s: string) => `<B>${s.replaceAll('\u2063', '')}</B>`, () => '') as {
      onStreamEvent(m: { content: string; thinking?: string }, d: StreamEvent): void; segHTML(m: object, text: string): string; hasSegs(m: object): boolean };
})();

function* pieces(s: string, seed: number): Generator<string> {
  let x = seed;
  for (let i = 0; i < s.length;) { x = (x * 48271) % 2147483647; const n = 1 + (x % 97); yield s.slice(i, i + n); i += n; }
}
function run(sse: string, seed: number) {
  const r = new SseReader(), a = newAnswer(), w: { content: string; thinking?: string } = { content: '' };
  for (const p of pieces(sse, seed)) for (const e of r.push(p)) { applyEvent(a, e, 1000); if (e.t || e.th) web.onStreamEvent(w, e); }
  return { r, a, w };
}

test('ข้อความ 20,000 ตัวอักษรครบทุกตัว ไม่ว่าข้อมูลจะขาดตรงไหน และเท่ากับที่เว็บอ่านได้', () => {
  for (const seed of [1, 7, 99, 12345]) {
    const { a, w } = run(long.sse, seed);
    assert.equal(a.content.length, 20000);
    assert.equal(sha(a.content), long.sha256);
    assert.equal(a.content, w.content);
    assert.equal(a.done, true);
    assert.equal(a.error, '');
  }
});

test('ความคิดหลายรอบ: ตัวคั่นและลำดับตรงกับเว็บ และตรงกับที่เซิร์ฟเวอร์บันทึก', () => {
  const { a, w } = run(think.sse, 5);
  assert.equal(a.content, w.content);
  assert.equal(a.thinking, w.thinking);
  assert.equal(a.thinking, think.thinking);
  assert.ok(web.hasSegs(a));
  const html = segmentsOf(a.content, a.thinking).map(s => s.kind === 'think' ? `<T>${s.text}</T>` : `<B>${s.text}</B>`).join('');
  assert.equal(html, web.segHTML(a, a.content));
  assert.deepEqual(segmentsOf(a.content, a.thinking).map(s => s.kind), ['think', 'text', 'think', 'text']);
});

test('ต่อสตรีมจากตำแหน่งเดิม: count คือจำนวนเหตุการณ์ที่รับครบ ข้อความไม่ซ้ำไม่หาย', () => {
  const lines = long.sse.match(/^data:.*\n\n/gm)!, a = newAnswer();
  const first = new SseReader();
  const cut = lines.slice(0, 900).join('') + ': ping\n\n' + lines[900]!.slice(0, 9); // เน็ตหลุดกลางบรรทัดที่ 901
  for (const e of first.push(cut)) applyEvent(a, e);
  assert.equal(first.count, 900);
  const again = new SseReader(first.count);
  for (const e of again.push(lines.slice(first.count).join(''))) applyEvent(a, e);
  assert.equal(again.count, lines.length);
  assert.equal(sha(a.content), long.sha256);
});

test('บรรทัดเสียและชนิดที่ไม่รู้จักไม่ทำให้สตรีมล้ม แต่ยังนับตำแหน่ง', () => {
  const r = new SseReader(), a = newAnswer();
  for (const e of r.push('data: {oops\n\ndata: {"someday":1}\n\n: ping\n\ndata: {"t":"ok"}\n\n')) applyEvent(a, e);
  assert.equal(a.content, 'ok');
  assert.equal(r.count, 3);
});

test('ตัดเป็นช่วง: ต่อกลับได้ข้อความเดิม ช่วงที่ปิดแล้วไม่เปลี่ยน และผลไม่ขึ้นกับจังหวะที่ข้อมูลเข้ามา', () => {
  const text = run(long.sse, 3).a.content, want = splitBlocks(text, 600);
  assert.equal(want.join(''), text);
  assert.ok(want.length > 15 && Math.max(...want.map(b => b.length)) < 2500, `${want.length} ช่วง ยาวสุด ${Math.max(...want.map(b => b.length))}`);
  for (const b of want) assert.equal((b.match(/^```/gm) ?? []).length % 2, 0, 'ห้ามตัดกลางบล็อกโค้ด');
  for (const seed of [2, 17, 4242]) {
    const b = new Blocks(600); let kept: string[] = [];
    for (const p of pieces(text, seed)) {
      b.push(p);
      assert.deepEqual(b.done.slice(0, kept.length), kept);
      kept = [...b.done];
    }
    assert.deepEqual(b.all(), want);
  }
});

test('ตัดเป็นช่วง: ไม่ตัดกลางโค้ดที่มีบรรทัดว่าง สมการ รายการ หรือย่อหน้าที่เยื้อง', () => {
  const same = (md: string) => assert.deepEqual(splitBlocks(md, 1), [md]);
  same('```js\na\n\nb\n\n# c\n```\n');
  same('````md\n```\nx\n```\n\ny\n````');
  same('$$\na\n\nb\n$$');
  same('1. หนึ่ง\n\n2. สอง\n\n   ต่อข้อสอง\n\n3. สาม');
  same('- ก\n\n- ข');
  assert.deepEqual(splitBlocks('ก\n\nข\n\n- ค\n\nง', 1), ['ก\n\n', 'ข\n\n', '- ค\n\n', 'ง']);
  assert.deepEqual(splitBlocks('ก\n\n12 เมษา', 1), ['ก\n\n', '12 เมษา']);
});

test('วาดไม่เกิน 20 ครั้งต่อวินาที และครั้งสุดท้ายไม่หาย', async () => {
  let n = 0;
  const p = new Pacer(() => { n++; }, 20), t0 = Date.now();
  while (Date.now() - t0 < 500) { p.touch(); await new Promise(r => setTimeout(r, 4)); }
  assert.ok(n >= 5 && n <= 11, `วาด ${n} ครั้งใน 0.5 วินาที`);
  const before = n;
  p.touch(); p.now();
  assert.equal(n, before + 1);
  await new Promise(r => setTimeout(r, 80));
  assert.equal(n, before + 1);
});

test('จังหวะวาด: เลื่อนไปอ่านของเก่าแล้ววาดห่างลง กลับมาท้ายแชตแล้วของที่ค้างขึ้นทันที', async () => {
  let n = 0;
  const p = new Pacer(() => { n++; }, 20);
  p.now(); p.rate(1);
  for (const t0 = Date.now(); Date.now() - t0 < 300;) { p.touch(); await new Promise(r => setTimeout(r, 4)); }
  assert.equal(n, 1, 'ยังไม่ครบหนึ่งวินาที');
  p.rate(20); await new Promise(r => setTimeout(r, 30));
  assert.equal(n, 2);
  p.rate(1); p.rate(20); await new Promise(r => setTimeout(r, 80));
  assert.equal(n, 2, 'ไม่มีอะไรค้าง = ไม่วาดเพิ่ม');
});

test('โมเดลสำรองรับช่วงกลางคำตอบ: ของที่เห็นแล้วอยู่ครบ เปลี่ยนแค่ชื่อโมเดลและบอกเหตุ', () => {
  const a = newAnswer(), ev: StreamEvent[] = [{ model: 'Nova 5' } as StreamEvent, { t: 'ครึ่งแรก' }, { step: { id: 1, k: 'search', q: 'x', g: 0, st: 'ok', at: 0, ms: 5 } }, { t: '...' }, { cut: 3 }, { fallback: 'River Large', declined: true }, { step: { id: 2, k: 'pass', q: 'River Large', g: 1, st: 'ok', at: 1, ms: 1 } }, { t: ' ครึ่งหลัง' }];
  for (const e of ev) applyEvent(a, e, 0);
  assert.equal(a.content, 'ครึ่งแรก ครึ่งหลัง'); assert.equal(a.model, 'River Large'); assert.deepEqual(a.work.map(s => s.k), ['search', 'pass']); assert.deepEqual(a.notes, [{ kind: 'fallback', model: 'River Large', declined: true }]);
  applyEvent(a, { fallback: 'Nova 5 Mini' }, 0); assert.deepEqual(a.notes, [{ kind: 'fallback', model: 'Nova 5 Mini' }], 'บอกตัวล่าสุดตัวเดียว');
});
