// เผยแพร่เว็บ: มีคีย์หรือความลับติดไปในไฟล์ = ยังไม่เผยแพร่จนกว่าเจ้าของจะยืนยัน
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { makeEnv, addPlan } from './helpers.mjs'; import { leaksIn } from '../src/sites.js';
const KEY = 'AKIA' + 'Z7QKXWVUT5RPNMLH', bytes = s => new TextEncoder().encode(s);
test('publishing stops when a key would go public, says where it is, and goes on when the owner insists', async () => {
  const m = new Map(), t = await makeEnv({ SLIPS: { put: async (k, v) => m.set(k, v), delete: async ks => [].concat(ks).forEach(k => m.delete(k)), get: async () => null } }), db = t.DB.raw, plan = addPlan(t.DB, { name: 'Plus', price: 100 }), u = await t.user(); db.prepare('UPDATE users SET plan_id=?,plan_expires=? WHERE id=?').run(plan.id, Date.now() + 864e5, u.id);
  const pid = db.prepare("INSERT INTO projects (user_id,name,created_at,updated_at) VALUES (?,'shop',1,1) RETURNING id").get(u.id).id, put = (f, c) => db.prepare('INSERT OR REPLACE INTO project_files (project_id,path,content,updated_at) VALUES (?,?,?,1)').run(pid, f, c), post = (p, body) => t.json('/api/sites' + p, { method: 'POST', cookie: u.cookie, body });
  put('index.html', '<h1>Shop</h1><script src="app.js"></script>'); put('app.js', `const a = 1;\nconst aws = '${KEY}';`);
  let r = await post('', { slug: 'leaky-shop', src: 'project', src_id: pid, title: 'Shop' }); assert.equal(r.status, 409); assert.equal(r.data.code, 'leak'); assert.deepEqual(r.data.leaks.map(x => [x.file, x.line]), [['app.js', 2]]); assert.doesNotMatch(JSON.stringify(r.data), new RegExp(KEY), 'the key itself is not shown');
  assert.equal(m.size, 0, 'nothing went public'); assert.equal(db.prepare('SELECT COUNT(*) n FROM sites').get().n, 0, 'the name stays free');
  r = await post('', { slug: 'leaky-shop', src: 'project', src_id: pid, title: 'Shop', sure: true }); assert.equal(r.status, 200); const id = r.data.site.id, before = m.size; assert.ok(before);
  r = await post(`/${id}/publish`, {}); assert.equal(r.status, 409); assert.equal(m.size, before); assert.equal(db.prepare('SELECT ver FROM sites').get().ver, 1);
  put('app.js', 'const a = 1;'); r = await post(`/${id}/publish`); assert.equal(r.status, 200); assert.equal(r.data.ver, 2);
  put('app.js', `const aws = '${KEY}';`); r = await post(`/${id}/publish`, { sure: true }); assert.equal(r.status, 200);
});
test('plain pages, public keys and pictures do not stop a site', () => {
  assert.deepEqual(leaksIn([{ path: 'index.html', bytes: bytes('<script>const url="https://x.supabase.co", key="pk_live_public1234567890abcd"; fetch(url)</script><p>password: ask at the counter</p>') }, { path: 'a.png', bytes: new Uint8Array([1, 2, 3]) }, { path: 'app.js', bytes: bytes("const KEY = 'your-api-key-here'; const token = localStorage.getItem('t');") }]), []);
});
