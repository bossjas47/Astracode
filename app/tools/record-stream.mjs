// บันทึกสตรีมจริงของ /api/chat จากเทสต์เซิร์ฟเวอร์ (โมเดลปลอม ไม่เรียกบริการจริง) → tests/fixtures/
// รัน: node tools/record-stream.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { addModel, addPlan, fakeModel, makeEnv } from '../../astracode/tests/helpers.mjs';
import { sample, tokens } from './sample.mjs';

const out = new URL('../tests/fixtures/', import.meta.url);
mkdirSync(out, { recursive: true });
const sha = s => createHash('sha256').update(s).digest('hex');

async function record(name, deltas, extra = {}) {
  const fake = await fakeModel((req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    for (const d of deltas) res.write('data: ' + JSON.stringify({ choices: [{ delta: d }] }) + '\n\n');
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 40, completion_tokens: 6000 } }) + '\n\n');
    res.end('data: [DONE]\n\n');
  });
  const t = await makeEnv({ K: 'k' }), m = addModel(t.DB, { name: 'Sample Model', base_url: fake.url, api_model: 'sample' });
  const p = addPlan(t.DB, { price: 100, limit_4h: 1e6, limit_week: 1e6, models: [m.id] }), u = await t.user();
  t.DB.raw.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 864e5, u.id);
  const r = await t.call('/api/chat', { method: 'POST', cookie: u.cookie, body: { model_id: m.id, text: 'ขอคู่มือยาว ๆ พร้อมโค้ดและตาราง' } });
  const sse = await r.text();
  await Promise.all(t.ctx.pending);
  const saved = t.DB.raw.prepare("SELECT content, thinking FROM messages WHERE role='assistant' ORDER BY id DESC LIMIT 1").get();
  fake.close();
  writeFileSync(new URL(name + '.json', out), JSON.stringify({ chars: saved.content.length, sha256: sha(saved.content), thinking: saved.thinking, ...extra, sse }));
  console.log(name, 'status', r.status, 'chars', saved.content.length, 'events', (sse.match(/^data:/gm) || []).length, 'bytes', Buffer.byteLength(sse));
}

const text = sample(20000);
await record('stream-20k', tokens(text).map(content => ({ content })));
// คิดสองรอบสลับกับข้อความ: ตัวคั่น \u2063\u2063 และ \u0001
await record('stream-think', [
  ...tokens('ผู้ใช้ถามเรื่องคิวงาน ต้องดูว่าส่งซ้ำได้ไหม').map(reasoning_content => ({ reasoning_content })),
  ...tokens('ขอดูโจทย์ก่อน\n\n').map(content => ({ content })),
  ...tokens('รอบสอง: เลือกวิธีให้แอปสร้างรหัสงานเอง').map(reasoning_content => ({ reasoning_content })),
  ...tokens('ให้แอปสร้างรหัสงานเอง แล้วกันซ้ำที่ฐานข้อมูล\n\n```sql\nCREATE UNIQUE INDEX jobs_key ON jobs(user_id, key);\n```\n').map(content => ({ content })),
]);
