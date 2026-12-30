// สร้างข้อมูลจำลองให้ SWEEP (tests/e2e.mjs) จากเซิร์ฟเวอร์ทดสอบจริง: รูปแบบข้อมูลตรงกับ endpoint จริงเสมอ
// รัน: node tests/sweep-fixtures.mjs → tests/fixtures/sweep-api.json
import { writeFileSync } from 'node:fs';
import { makeEnv, addModel, addPlan } from './helpers.mjs';
const t = await makeEnv({ K: 'k' }), a = await t.user({ role: 'admin' }), u = await t.user({ balance: 50 });
const m = addModel(t.DB, { name: 'Flash', base_url: 'http://x' }); addPlan(t.DB, { models: [m.id], price: 349 });
const now = Date.now();
for (let i = 0; i < 6; i++) t.DB.raw.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src,charge) VALUES (?,?,1000,200,500,1,0.5,?,?,?)").run(u.id, m.id, now - i * 36e5, i % 2 ? 'api' : 'chat', i % 2 ? 1.2 : null);
const pid = t.DB.raw.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,created_at,approved_at) VALUES (?,1,349,'slip/x','approved',?,?) RETURNING id").get(u.id, now - 864e5, now - 864e5).id;
const out = {};
const grab = async (key, path, who = a) => { const r = await t.json(path, { cookie: who.cookie }); out[key] = r.status === 200 ? r.data : null; console.log(r.status, key); };
for (const p of ['stats?days=30', 'apistats?days=7', 'agents', 'fraud', 'token-packs', 'tiktok', 'prompts']) await grab('/api/admin/' + p.split('?')[0], '/api/admin/' + p);
const P = out['/api/admin/prompts']; P.pieces = P.pieces.filter((x, i) => P.pieces.findIndex(y => y.l === x.l) === i); // ชั้นละหนึ่งชิ้นพอสำหรับเปิดหน้า ไม่เก็บข้อความทั้งหมดซ้ำในไฟล์ตัวอย่าง
await grab('/api/meetings', '/api/meetings', u); await grab('/api/extract', '/api/extract', u); await grab('/api/receipt/' + pid, '/api/receipt/' + pid, u); await grab('/api/translate', '/api/translate', u);
out._receipt_id = pid;
writeFileSync(new URL('./fixtures/sweep-api.json', import.meta.url), JSON.stringify(out, null, 1));
process.exit(0);
