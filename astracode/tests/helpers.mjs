// ตัวช่วยทดสอบ: รัน Worker จริงใน Node กับ D1 จำลอง (node:sqlite) และโมเดลปลอมในเครื่อง ไม่แตะบริการจริง
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// เทสต์ต้องไม่ยิงออกอินเทอร์เน็ตจริง: ที่อยู่นอกเครื่องที่ไม่ได้จำลองไว้ล้มทันที
const net = globalThis.fetch;
globalThis.fetch = (u, init) => { const h = new URL(String(u?.url || u), 'http://localhost').hostname; return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(h) ? net(u, init) : Promise.reject(new TypeError('tests have no network: ' + h)); };

class Stmt {
  constructor(db, sql) { this.db = db; this.sql = sql; this.args = []; }
  bind(...a) { this.args = a.map(x => x === undefined ? null : Array.isArray(x) ? new Uint8Array(x) : x); return this; } // D1 รับ array เป็น BLOB
  _s() { return this.db.prepare(this.sql); }
  _all() { return { results: this._s().all(...this.args), success: true, meta: { changes: 0 } }; }
  _run() { const r = this._s().run(...this.args); return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; }
  async first(col) { const r = this._s().get(...this.args) ?? null; return col && r ? r[col] : r; }
  async all() { return this._all(); }
  async run() { return this._run(); }
}
// D1 จำลอง: prepare().bind().first()/all()/run() และ batch() (ทำในทรานแซกชัน)
export function makeDB() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(join(root, 'schema.sql'), 'utf8'));
  db.exec("INSERT OR IGNORE INTO settings (key,value) VALUES ('open_until','')"); // ปิดโปรทดลองฟีเจอร์ที่ระบบตั้งค่าเริ่มต้นให้ (ทดสอบแต่ละเรื่องเปิดเอง)
  // ผู้ให้บริการสมมุติ (ของจริงอยู่ใน settings ของ production เท่านั้น ห้ามเขียนชื่อจริงใน repo)
  db.prepare('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)').run('providers', JSON.stringify({ main: 'mainsup', api: 'https://api.mainsup.test', studio: 'https://mainsup.test', key: 'msk-', token: 'SUPPLY_USAGE_TOKEN', hosts: { mainsup: 'mainsup.test', sidesup: 'sidesup.test', thirdsup: 'thirdsup.test' }, names: ['main sup'] }));
  return {
    raw: db,
    prepare: sql => new Stmt(db, sql),
    // batch: statement ที่มี RETURNING/SELECT รันครั้งเดียวด้วย all() (เดิมรันซ้ำสองรอบ ต่างจาก D1 จริง)
    async batch(stmts) { // ทั้งชุดรวดเดียวแบบ D1 จริง: ไม่ await ระหว่างทาง คำสั่งของคำขออื่นจึงแทรกเข้ามาในทรานแซกชันไม่ได้
      db.exec('BEGIN');
      try { const out = stmts.map(s => /\bRETURNING\b|^\s*SELECT\b|^\s*WITH\b(?![\s\S]*\b(?:INSERT|UPDATE|DELETE)\b)/i.test(s.sql) ? s._all() : s._run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    async exec(sql) { db.exec(sql); },
  };
}

// คลังค้นเว็บจำลอง: พื้นที่ SQLite ของ Durable Object แทนด้วย node:sqlite คำสั่งเดียวกับของจริง · ใส่ env.SEARCHIDX = (await makeIndex()).ns
export async function makeIndex(mod = '../src/searchindex.js') {
  const { SearchIndex } = await import(mod), db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...a) { if (/^\s*CREATE/i.test(q)) { db.exec(q); return { toArray: () => [], rowsWritten: 0 }; } const s = db.prepare(q); if (s.columns().length) { const rows = s.all(...a); return { toArray: () => rows, rowsWritten: 0 }; } const n = Number(s.run(...a).changes); return { toArray: () => [], rowsWritten: n }; }, get databaseSize() { return db.prepare('SELECT page_count*page_size s FROM pragma_page_count(), pragma_page_size()').get().s; } };
  const storage = { sql, transactionSync(f) { db.exec('BEGIN'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
  const env = {}, objs = new Map(), asked = [], obj = n => { if (!objs.has(n)) objs.set(n, new SearchIndex({ storage }, env)); return objs.get(n); };
  const ns = { idFromName: n => n, get: n => ({ fetch: (u, o) => { asked.push(n + new URL(u).pathname); return obj(n).fetch(new Request(u, o)); } }) }; env.SEARCHIDX = ns;
  const call = async (p, b = {}) => { const r = await (await ns.get('main').fetch('https://index/' + p, { method: 'POST', body: JSON.stringify(b) })).json(); if (r.error) throw new Error(r.error); return r; };
  return { ns, env, db, call, asked };
}
// เว็บจำลอง: pages = { 'https://a.th/x': 'html' | [status, type, body] | (req) => Response } · ที่อยู่ที่ไม่มีได้ 404 · จดทุกคำขอไว้ใน hits
export function fakeWeb(pages) {
  const f0 = globalThis.fetch, hits = [];
  globalThis.fetch = async (u, init = {}) => {
    const url = String(u?.url || u); hits.push({ url, ua: new Headers(init.headers || {}).get('user-agent') || '', at: Date.now(), body: init.body });
    const p = pages[url] ?? pages[url.replace(/\?.*$/, '?')]; if (typeof p === 'function') return p(url, init); if (p === undefined) return new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } });
    const [status, type, body] = Array.isArray(p) ? p : [200, /^\s*</.test(p) ? 'text/html; charset=utf-8' : 'text/plain', p]; const r = new Response(body, { status, headers: { 'content-type': type } }); Object.defineProperty(r, 'url', { value: url }); return r;
  };
  return { hits, urls: () => hits.map(h => h.url), end: () => { globalThis.fetch = f0; } };
}

// แต่ละการทดสอบโหลด Worker ชุดใหม่ (ตัวแปรระดับโมดูลอย่างแคชตารางที่สร้างตอนรันจะไม่ข้ามฐานข้อมูล)
let seq = 0;
// ลบโฟลเดอร์ชั่วคราวตอนจบโปรเซส (โมดูลบางตัว import แบบ lazy ระหว่างทดสอบจึงลบทันทีไม่ได้) · เดิมไม่ลบเลย สะสมจนดิสก์เต็ม
const dirs = []; process.once('exit', () => { for (const d of dirs) try { rmSync(d, { recursive: true, force: true }); } catch { /* ลบไม่ได้ก็ข้าม */ } });
export async function loadWorker() {
  const dir = mkdtempSync(join(tmpdir(), `astra-${++seq}-`)); dirs.push(dir); // คัดลอกทุกโมดูลใน src (แต่ละชุดมีตัวแปรระดับโมดูลของตัวเอง)
  cpSync(join(root, 'src'), dir, { recursive: true }); writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  return import(pathToFileURL(join(dir, 'worker.js')).href);
}

export const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

// ตัวตัดสินเนื้อหาปลอมของกำแพงกันสื่อ 18+ (src/mediawall.js): score(คำขอ, ชื่อตัวตัดสิน) คืน { adult, sug, strip, young, hide, child, words } 0-1 · ไม่คืน = ปลอดภัย
export const fakeJudge = (score = () => ({})) => ({ calls: [], async run(model, q) {
  this.calls.push({ model, q }); const s = score(q, model) || {}, answers = {}; for (const [k, v] of Object.entries(q.questions)) answers[k] = v.type === 'score' ? { type: 'score', score: 0, legend: {}, confidence: 1, probabilities: { 0: 1 - (s.sug || 0), 1: 0, 2: s.sug || 0, 3: 0 } } : { type: 'noul', noul: s[k] || 0 };
  return { model: q.model, answers, usage: { input_tokens: 100, output_tokens: 0 } };
} });
export async function makeEnv(extra = {}) {
  const DB = makeDB();
  const env = { DB, ASSETS: { fetch: async () => new Response('asset') }, AI: fakeJudge(), ...extra };
  const worker = await loadWorker();
  const ctx = { waitUntil: p => { ctx.pending.push(Promise.resolve(p).catch(() => {})); }, pending: [] };
  const call = (path, { method = 'GET', body, rawBody, cookie, headers = {} } = {}) => worker.default.fetch(new Request('https://t.test' + path, { // rawBody = FormData/Blob ส่งตรง (multipart)
    method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers }, body: rawBody ?? (body ? JSON.stringify(body) : undefined),
  }), env, ctx);
  const json = async (path, opt) => { const r = await call(path, opt); const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { status: r.status, data: d, res: r }; };
  const user = async (o = {}) => {
    const now = Date.now(), email = o.email || `u${Math.random().toString(36).slice(2, 8)}@test.dev`;
    const row = DB.raw.prepare('INSERT INTO users (email,pass_hash,role,created_at,ref_code,email_verified,balance) VALUES (?,?,?,?,?,1,?) RETURNING *').get(email, 'x', o.role || 'user', now, Math.random().toString(36).slice(2, 6).toUpperCase(), o.balance ?? 0);
    const sid = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    DB.raw.prepare('INSERT INTO sessions (token,user_id,expires) VALUES (?,?,?)').run(await sha(sid), row.id, now + 864e5);
    if (row.role === 'admin' && !o.locked) { await call('/api/me', { cookie: 'sid=' + sid }); DB.raw.prepare('UPDATE sessions SET admin_ok=? WHERE token=?').run(now + 864e5, await sha(sid)); } // ทดสอบทั่วไปให้แอดมินปลดล็อกชั้นที่สองแล้ว (locked: true = ไม่ปลด)
    return { ...row, cookie: 'sid=' + sid };
  };
  return { env, DB, call, json, user, ctx, worker };
}

// โมเดลปลอมแบบ OpenAI-compatible: ตอบข้อความตามที่ตั้ง หรือค้าง (stall) หรือตอบ error
export async function fakeModel(handler) {
  const hits = [];
  const srv = createServer((req, res) => { let b = ''; req.setEncoding('utf8'); req.on('data', d => b += d); req.on('end', () => { let body = {}; try { body = b ? JSON.parse(b) : {}; } catch { body = { raw: b }; } hits.push({ url: req.url, body }); handler(req, res, body); }); }); // body ที่ไม่ใช่ JSON (เช่น multipart สลิป) เก็บเป็น { raw }
  await new Promise(r => srv.listen(0, r)); srv.unref(); // ลืมปิดก็ไม่ค้างไฟล์เทสต์ (--test-force-exit ตัดผลเทสต์ท้ายไฟล์ทิ้งเงียบ ๆ จึงไม่ใช้)
  const sse = (res, text, usage = { prompt_tokens: 10, completion_tokens: 5 }) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: text } }] }) + '\n\n');
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage }) + '\n\n'); res.write('data: [DONE]\n\n'); res.end();
  };
  return { url: 'http://127.0.0.1:' + srv.address().port, hits, sse, close: () => { srv.closeAllConnections?.(); srv.close(); } };
}

export function addModel(DB, o) {
  return DB.raw.prepare('INSERT INTO models (name,provider,api_model,base_url,key_name,cost_in,cost_out,cost_cache,cost_cache_write,active,public,sort,fallback_id,effort) VALUES (?,?,?,?,?,?,?,?,?,1,1,?,?,?) RETURNING *')
    .get(o.name, o.provider || 'openai', o.api_model || 'm', o.base_url, o.key_name || 'K', o.cost_in ?? 1, o.cost_out ?? 2, o.cost_cache ?? 0.1, o.cost_cache_write ?? 1, o.sort || 0, o.fallback_id ?? null, o.effort || 'none');
}
export function addPlan(DB, o = {}) {
  const p = DB.raw.prepare('INSERT INTO plans (name,price,limit_4h,limit_week,seats,shared_pool,active,sort,api_limit) VALUES (?,?,?,?,?,?,1,?,?) RETURNING *').get(o.name || 'P', o.price ?? 100, o.limit_4h ?? 5, o.limit_week ?? 20, o.seats ?? 1, o.shared_pool ?? 0, o.sort ?? 1, o.api_limit ?? 0);
  for (const m of o.models || []) DB.raw.prepare('INSERT INTO plan_models VALUES (?,?)').run(p.id, m);
  return p;
}
// อ่านสตรีม SSE ของ /api/chat ให้เป็นรายการอีเวนต์
export async function readSSE(res) {
  const text = await res.text(), out = [];
  for (const line of text.split('\n')) if (line.startsWith('data:')) { try { out.push(JSON.parse(line.slice(5))); } catch { /* ข้าม */ } }
  return out;
}
