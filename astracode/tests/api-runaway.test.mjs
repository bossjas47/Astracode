// โมเดลวนลูปพ่นซ้ำไม่จบ: API ต้องตัดเอง จบด้วย finish_reason=length ไม่ปล่อยให้กินลิมิต/เงินลูกค้าเป็นสิบนาที
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, fakeModel, sha } from './helpers.mjs';
import { loopy } from '../src/api.js';

test('loopy: catches a repeating tail, ignores normal varied text', () => {
  assert.ok(loopy('I will now fix the file and continue. '.repeat(400)));
  const varied = Array.from({ length: 600 }, (_, i) => `line ${i}: value=${(i * 7919) % 1000} ok`).join('\n');
  assert.ok(!loopy(varied));
});

test('api: a model stuck repeating itself is cut with finish_reason length and the stream closes', async () => {
  let closed = false;
  const fm = await fakeModel((q, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const iv = setInterval(() => { if (closed) return; res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'Let me continue working on the task now. ' } }] }) + '\n\n'); }, 1);
    res.on('close', () => { closed = true; clearInterval(iv); });
  });
  const t = await makeEnv({ K: 'k' }); addModel(t.DB, { name: 'Loopy One', base_url: fm.url, cost_in: 1000, cost_out: 2000 });
  const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const r = await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'loopy-one', stream: true, messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } });
  const txt = await r.text(); await Promise.all(t.ctx.pending);
  assert.match(txt, /"finish_reason":"length"/); assert.match(txt, /\[DONE\]/);
  assert.ok(txt.length < 200000, 'cut early: ' + txt.length);
  const ev = t.DB.raw.prepare("SELECT detail FROM events WHERE kind='error' ORDER BY id DESC").get(); assert.match(ev.detail, /ตัดคำตอบ \(loop\)/);
  fm.close();
});

test('api: the time limit counts writing, not silent thinking: a model that thinks past the limit and then answers is not cut, one that writes past it still is', async () => {
  let how = ''; // 2 ม.ค. 2570: Opus 5.6 คิดเงียบ 7 นาที ส่งความคิดมาก้อนเดียวหลังนาทีที่ 10 แล้วถูกตัดก่อนตัวอักษรแรกของคำตอบ
  const fm = await fakeModel(async (q, res) => {
    const w = (delta, finish_reason = null) => !res.destroyed && res.write('data: ' + JSON.stringify({ choices: [{ delta, finish_reason }] }) + '\n\n'), wait = ms => new Promise(r => setTimeout(r, ms)); res.writeHead(200, { 'content-type': 'text/event-stream' });
    if (how === 'silent') { await wait(450); w({ reasoning_content: 'The whole plan at once.' }); await wait(450); w({ content: 'the answer' }); } else for (let i = 0; i < 400 && !res.destroyed; i++) { w({ content: `line ${i} is ${i * 7919 % 1000}\n` }); await wait(4); }
    w({}, 'stop'); if (!res.destroyed) res.end('data: [DONE]\n\n');
  });
  const t = await makeEnv({ K: 'k', API_TIME_CAP_MS: '300' }); addModel(t.DB, { name: 'Slow One', base_url: fm.url }); const u = await t.user({ balance: 100 }), key = 'sk-astra-' + Math.random().toString(36).slice(2, 12);
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  const ask = async x => { how = x; const r = await (await t.call('/v1/chat/completions', { method: 'POST', body: { model: 'slow-one', stream: true, messages: [{ role: 'user', content: 'hi' }] }, headers: { authorization: 'Bearer ' + key } })).text(); await Promise.all(t.ctx.pending); return r; };
  const calm = await ask('silent'); assert.match(calm, /the answer/); assert.match(calm, /"finish_reason":"stop"/);
  const busy = await ask('busy'); assert.match(busy, /"finish_reason":"length"/); assert.doesNotMatch(busy, /line 399 /); assert.match(t.DB.raw.prepare("SELECT detail FROM events WHERE kind='error' ORDER BY id DESC").get().detail, /ตัดคำตอบ \(time\)/); fm.close();
});
