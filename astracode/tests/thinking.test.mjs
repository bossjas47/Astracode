// ความคิดของโมเดลต้องถึงลูกค้าสด ๆ ระหว่างที่โมเดลยังคิดอยู่ (เดิมกักไว้จนคำตอบเริ่ม จอเงียบเป็นนาที)
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, addModel, addPlan, fakeModel, sha } from './helpers.mjs';

const chunk = delta => 'data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\n', end = 'data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 40 } }) + '\n\ndata: [DONE]\n\n';
// โมเดลปลอมที่คิดค้างไว้จนกว่าเทสต์จะสั่ง go() · steps = ส่วนที่ส่งหลังจากนั้น
async function setup(steps) {
  const gates = []; const fm = await fakeModel(async (q, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write(chunk({ reasoning_content: 'ดูโจทย์ก่อน ' })); res.write(chunk({ reasoning_content: 'ต้องหาราคาทุน' }));
    await new Promise(r => gates.push(r)); for (const d of steps) res.write(chunk(d)); res.write(end); res.end();
  });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Thinker', base_url: fm.url }), u = await t.user({ balance: 100 }), plan = addPlan(t.DB, { name: 'Paid', price: 100, limit_4h: 1000, limit_week: 1000, api_limit: 1, models: [m.id] });
  t.DB.raw.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const key = 'sk-astra-' + 'ab'.repeat(20); t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  // อ่านสตรีมจนเจอข้อความที่รอ (ไม่เจอใน 3 วินาที = ค้าง) แล้วปล่อยให้โมเดลตอบต่อ
  const live = async (res, want) => {
    const rd = res.body.getReader(), dec = new TextDecoder(); let got = '', done = false; const next = async () => { const x = await rd.read(); done = x.done; if (x.value) got += dec.decode(x.value, { stream: true }); };
    let timer; const late = new Promise(r => { timer = setTimeout(() => r('late'), 3000); });
    while (!done && !want.test(got)) if (await Promise.race([next(), late]) === 'late') break;
    clearTimeout(timer); const early = got; gates.shift()?.(); while (!done) await next(); await Promise.all(t.ctx.pending); return { early, all: got };
  };
  return { t, m, u, live, fm, v1: (path, body) => t.call(path, { method: 'POST', body, headers: { authorization: 'Bearer ' + key, 'anthropic-version': '2023-06-01' } }) };
}

test('chat: thinking is on the screen before the model has written a single word of the answer', async () => {
  const s = await setup([{ content: 'ทุนต่อแก้ว 18 บาท' }]);
  const r = await s.live(await s.t.call('/api/chat', { method: 'POST', cookie: s.u.cookie, body: { model_id: s.m.id, text: 'คิดต้นทุนให้หน่อย' } }), /ต้องหาราคาทุน/);
  assert.match(r.early, /"th":"ดูโจทย์ก่อน "/); assert.match(r.early, /"th":"ต้องหาราคาทุน"/); assert.doesNotMatch(r.early, /18 บาท/); assert.match(r.all, /18 บาท/);
  const row = s.t.DB.raw.prepare("SELECT content, thinking FROM messages WHERE role='assistant'").get(); assert.deepEqual({ ...row }, { content: 'ทุนต่อแก้ว 18 บาท', thinking: 'ดูโจทย์ก่อน ต้องหาราคาทุน' });
  s.fm.close();
});
test('API: both stream formats pass the thinking on at once', async () => {
  const s = await setup([{ content: 'ทุนต่อแก้ว 18 บาท' }]), ask = { model: 'thinker', stream: true, messages: [{ role: 'user', content: 'คิดต้นทุนให้หน่อย' }] };
  const a = await s.live(await s.v1('/v1/chat/completions', ask), /ต้องหาราคาทุน/); assert.match(a.early, /"reasoning_content":"ต้องหาราคาทุน"/); assert.doesNotMatch(a.early, /18 บาท/); assert.match(a.all, /18 บาท/);
  const b = await s.live(await s.v1('/v1/messages', { ...ask, max_tokens: 4000, thinking: { type: 'enabled', budget_tokens: 2000 } }), /ต้องหาราคาทุน/); assert.match(b.early, /thinking_delta/); assert.doesNotMatch(b.early, /18 บาท/); assert.match(b.all, /18 บาท/);
  s.fm.close();
});
test('a short text before a second thinking part keeps its place', async () => {
  const s = await setup([{ content: 'ขอดูก่อน ' }, { reasoning_content: 'คิดอีกที' }, { content: 'ได้ 18 บาท' }]);
  const r = await s.live(await s.t.call('/api/chat', { method: 'POST', cookie: s.u.cookie, body: { model_id: s.m.id, text: 'คิดต้นทุนให้หน่อย' } }), /ต้องหาราคาทุน/);
  const seq = r.all.split('\n').filter(x => x.startsWith('data: ')).map(x => JSON.parse(x.slice(6))).filter(e => e.t || e.th).map(e => e.th ? 'คิด:' + e.th : e.t);
  assert.deepEqual(seq, ['คิด:ดูโจทย์ก่อน ', 'คิด:ต้องหาราคาทุน', 'ขอดูก่อน ', '\u2063\u2063', 'คิด:คิดอีกที', 'ได้ 18 บาท']); s.fm.close();
});
