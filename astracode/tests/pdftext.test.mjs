import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';

// PDF เล็กสุดที่อ่านได้: 2 หน้า · หน้าแรกเป็น stream ดิบ หน้าสองบีบอัด Flate + ฟอนต์ที่มีตาราง ToUnicode
function tinyPdf() {
  const enc = s => Buffer.from(s, 'latin1');
  const p1 = 'BT /F1 12 Tf 72 720 Td (Answer key: 1\\) v = 3.2 m/s) Tj 0 -20 Td [(2\\) T = 2)-300(s)] TJ 0 -20 Td (Energy is conserved, so the speed at the bottom follows from m g h.) Tj ET';
  const p2 = deflateSync(enc('BT /F2 12 Tf 72 720 Td <0102> Tj ET'));
  const cmap = '/CIDInit /ProcSet findresource begin 1 begincodespacerange <00> <FF> endcodespacerange 2 beginbfchar <01> <0E01> <02> <0E32> endbfchar endcmap';
  const parts = [
    enc('%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj\n'),
    enc('3 0 obj << /Type /Page /Parent 2 0 R /Contents 7 0 R >> endobj\n4 0 obj << /Type /Page /Parent 2 0 R /Contents 8 0 R >> endobj\n'),
    enc('5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n6 0 obj << /Type /Font /Subtype /TrueType /BaseFont /X /ToUnicode 9 0 R >> endobj\n'),
    enc(`7 0 obj << /Length ${p1.length} >> stream\n${p1}\nendstream endobj\n8 0 obj << /Length 10 0 R /Filter /FlateDecode >> stream\n`), p2, enc(`\nendstream endobj\n10 0 obj ${p2.length} endobj\n`),
    enc(`9 0 obj << /Length ${cmap.length} >> stream\n${cmap}\nendstream endobj\ntrailer << /Root 1 0 R >>\n%%EOF`),
  ];
  return new Uint8Array(Buffer.concat(parts));
}

test('pdfText: reads pages in order, plain and Flate streams, kerning spaces and ToUnicode fonts', async () => {
  const { pdfText } = await import('../src/pdftext.js');
  const t = await pdfText(tinyPdf());
  assert.match(t, /\[page 1\]\nAnswer key: 1\) v = 3\.2 m\/s\n2\) T = 2 s/);
  assert.match(t, /\[page 2\]\nกา/);
  assert.equal(await pdfText(new TextEncoder().encode('<html>not a pdf</html>')), '');
  assert.equal(await pdfText(new TextEncoder().encode('%PDF-1.4\ntrailer << /Encrypt 5 0 R >>')), '', 'encrypted files are left to the fallback');
});

test('link reader: a PDF link is read as text, long documents continue with start, unreadable pages fall back to extract', async () => {
  const { readLinks } = await import('../src/ai.js');
  const f0 = globalThis.fetch, hit = [];
  const DB = { prepare: () => ({ bind() { return this; }, first: async () => null, all: async () => ({ results: [] }) }) };
  globalThis.fetch = async (u, init) => {
    hit.push(String(u));
    if (String(u).includes('tavily.com/extract')) { assert.deepEqual(JSON.parse(init.body).urls, ['https://example.com/scan.pdf']); return Response.json({ results: [{ raw_content: 'ข้อความจากทางสำรอง '.repeat(20) }] }); }
    if (String(u).endsWith('scan.pdf')) return new Response('%PDF-1.4\n%%EOF', { headers: { 'content-type': 'application/pdf' } });
    return new Response(tinyPdf(), { headers: { 'content-type': 'application/pdf' } });
  };
  try {
    const [a] = await readLinks('ดูเฉลย https://example.com/exam/solutions-2019.pdf');
    assert.equal(a.title, 'solutions-2019.pdf'); assert.match(a.text, /Answer key/); assert.match(a.text, /follows from m g h\./); assert.equal(a.more, 0);
    const [b] = await readLinks('https://example.com/exam/solutions-2019.pdf', { max: 20, start: 9 });
    assert.match(b.text, /^Answer key: 1\) v = 3\n\n\[\d+ more characters not shown\. To read on, call web_fetch again with the same url and start=29\.\]$/);
    assert.equal((await readLinks('https://example.com/scan.pdf')).length, 0, 'no env = no paid fallback');
    const [c] = await readLinks('https://example.com/scan.pdf', { env: { TAVILY_KEY: 'k', DB } });
    assert.match(c.text, /ข้อความจากทางสำรอง/);
  } finally { globalThis.fetch = f0; }
});

test('web search asks for advanced depth and 8 results', async () => {
  const { webSearch } = await import('../src/ai.js');
  const f0 = globalThis.fetch; let body;
  const DB = { prepare: () => ({ bind() { return this; }, first: async () => null, all: async () => ({ results: [] }) }) };
  globalThis.fetch = async (_u, init) => { body = JSON.parse(init.body); return Response.json({ results: Array.from({ length: 10 }, (_, i) => ({ title: 't' + i, url: 'https://e.com/' + i, content: 'x'.repeat(5000) })) }); };
  try {
    const r = await webSearch({ TAVILY_KEY: 'k', DB }, 'IPhO 2019 solutions');
    assert.equal(body.search_depth, 'advanced'); assert.equal(body.max_results, 8); assert.equal(r.length, 8); assert.equal(r[0].content.length, 2000);
  } finally { globalThis.fetch = f0; }
});

test('OpenAI-style effort: Max is sent as xhigh when the model lists xhigh, otherwise high', async () => {
  const { callModel } = await import('../src/ai.js');
  const f0 = globalThis.fetch, sent = [];
  globalThis.fetch = async (_u, init) => { sent.push(JSON.parse(init.body)); return new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n', { status: 200 }); };
  try {
    const m = { id: 9101, provider: 'openai', effort: 'openai', api_model: 'gpt-x', base_url: 'https://mock.local', key_name: 'K' };
    for await (const _ of callModel({ K: 'k' }, { ...m, effort_levels: 'low,medium,high,xhigh,max' }, [{ role: 'user', content: 'hi' }], { effort: 'max' })) {}
    for await (const _ of callModel({ K: 'k' }, { ...m, id: 9102, effort_levels: 'low,medium,high,max' }, [{ role: 'user', content: 'hi' }], { effort: 'max' })) {}
    for await (const _ of callModel({ K: 'k' }, { ...m, id: 9103, effort_levels: 'low,medium,high,xhigh,max' }, [{ role: 'user', content: 'hi' }], { effort: 'high' })) {}
    assert.deepEqual(sent.map(b => b.reasoning_effort), ['xhigh', 'high', 'high']);
  } finally { globalThis.fetch = f0; }
});

test('web search: a provider refusal is recorded once an hour instead of failing silently', async () => {
  const { makeEnv } = await import('./helpers.mjs'), { webSearch } = await import('../src/ai.js');
  const t = await makeEnv({ TAVILY_KEY: 'k' }), f0 = globalThis.fetch;
  globalThis.fetch = async u => String(u).includes('tavily.com') ? new Response('{"detail":{"error":"This request exceeds your plan\'s set usage limit."}}', { status: 432 }) : new Response('ok');
  try {
    for (const q of ['a', 'b']) { const l = await webSearch(t.env, q); assert.equal(l.length, 0); assert.equal(l.down, true, 'an outage is not an empty result'); }
    const rows = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='search_fail'").all();
    assert.equal(rows.length, 1); assert.match(rows[0].detail, /^Tavily 432 .*usage limit/);
    assert.equal(t.DB.raw.prepare("SELECT COUNT(*) n FROM events WHERE kind='notify' AND detail LIKE '%ค้นเว็บใช้ไม่ได้%'").get().n, 1);
  } finally { globalThis.fetch = f0; }
});

test('Responses API: asks for a reasoning summary, streams it as thinking, and drops the request if the provider refuses it', async () => {
  const { callModel } = await import('../src/ai.js');
  const f0 = globalThis.fetch, sent = [];
  const ok = () => new Response('data: {"type":"response.reasoning_summary_text.delta","delta":"Checking units"}\n\ndata: {"type":"response.output_text.delta","delta":"42"}\n\ndata: {"type":"response.completed","response":{"usage":{"input_tokens":5,"output_tokens":9}}}\n\n', { status: 200 });
  let refuse = false;
  globalThis.fetch = async (u, init) => { const b = JSON.parse(init.body); sent.push({ url: String(u), b }); return refuse && b.reasoning?.summary ? new Response('{"error":{"message":"Unknown parameter: reasoning.summary"}}', { status: 400 }) : ok(); };
  try {
    const m = { id: 9201, provider: 'responses', effort: 'openai', effort_levels: 'low,medium,high,xhigh,max', api_model: 'gpt-x', base_url: 'https://mock.local', key_name: 'K' };
    let th = '', t = '';
    for await (const e of callModel({ K: 'k' }, m, [{ role: 'user', content: 'hi' }], { effort: 'max', userId: 7 })) { if (e.th) th += e.th; if (e.t) t += e.t; }
    assert.equal(th, 'Checking units'); assert.equal(t, '42'); assert.match(sent[0].url, /\/responses$/);
    assert.deepEqual(sent[0].b.reasoning, { effort: 'xhigh', summary: 'auto' }); assert.equal(sent[0].b.prompt_cache_key, 'astra-7');
    refuse = true; sent.length = 0; t = '';
    for await (const e of callModel({ K: 'k' }, { ...m, id: 9202 }, [{ role: 'user', content: 'hi' }], { effort: 'high' })) if (e.t) t += e.t;
    assert.equal(t, '42'); assert.equal(sent.length, 2); assert.deepEqual(sent[1].b.reasoning, { effort: 'high' });
    const whole = globalThis.fetch;
    globalThis.fetch = async () => new Response('data: {"type":"response.output_item.done","item":{"type":"reasoning","summary":[{"type":"summary_text","text":"Step one"},{"type":"summary_text","text":"Step two"}]}}\n\ndata: {"type":"response.output_text.delta","delta":"ok"}\n\ndata: {"type":"response.completed","response":{"usage":{"input_tokens":1,"output_tokens":1}}}\n\n', { status: 200 });
    th = ''; for await (const e of callModel({ K: 'k' }, { ...m, id: 9204 }, [{ role: 'user', content: 'hi' }], { effort: 'low' })) if (e.th) th += e.th;
    assert.equal(th, 'Step one\n\nStep two', 'a summary sent whole at the end is shown too'); globalThis.fetch = whole;
    sent.length = 0; refuse = false;
    for await (const _ of callModel({ K: 'k' }, { ...m, id: 9203 }, [{ role: 'user', content: 'hi' }], {})) {}
    assert.equal(sent[0].b.reasoning, undefined, 'Instant: no reasoning block');
  } finally { globalThis.fetch = f0; }
});
