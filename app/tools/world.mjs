// โลกทดสอบของแอป: Worker ตัวจริง + ฐานข้อมูลจำลอง + โมเดลปลอมที่ตอบตามคำในข้อความ · ใช้ทั้งเทสต์ใน Node, หน้าตัวอย่างในเบราว์เซอร์ และ emulator
// ไม่เรียกโมเดลหรือบริการจริง และไม่แตะ production · KYBER_WEB = โฟลเดอร์ astracode ของสาขาอื่น (ลองกับเว็บรุ่นที่ยังไม่ขึ้น)
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';

export const WEB = process.env.KYBER_WEB ? resolve(process.env.KYBER_WEB) + '/' : fileURLToPath(new URL('../../astracode/', import.meta.url));
const load = f => import(pathToFileURL(WEB + f).href);
const { makeEnv, addPlan, addModel, fakeModel, sha, fakeWeb } = await load('tests/helpers.mjs');
const { sample } = await import('./sample.mjs');
const DAY = 864e5, wait = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

/** Durable Object จำลอง: คลาส ChatRun ตัวจริง หนึ่งตัวต่อชื่อ (แบบเดียวกับ runner ใน astracode/tests/app.test.mjs) */
function runner(t) {
  const live = new Map(), alarms = [];
  const get = id => {
    if (!live.has(id)) {
      const m = new Map(), o = new t.worker.ChatRun({ storage: { get: async k => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async k => m.delete(k), setAlarm: async at => { alarms.push(wait(Math.max(1, +at - Date.now() || 1)).then(() => o.alarm()).catch(() => {})); } } }, t.env);
      live.set(id, o);
    }
    return live.get(id);
  };
  t.env.CHATRUN = { idFromName: x => x, get: id => ({ fetch: (url, init) => get(id).fetch(new Request(url, init)) }) };
  return { evict: () => live.clear(), idle: () => Promise.all(alarms) };
}

// ---------- โมเดลปลอม: เลือกบทจากคำในข้อความล่าสุดของผู้ใช้ ----------
const put = (res, delta) => res.write('data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\n');
const end = (res, why = 'stop') => { res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: why }], usage: { prompt_tokens: res.size || 420, completion_tokens: 180 } }) + '\n\n'); res.end('data: [DONE]\n\n'); };
const pieces = text => text.match(/[\s\S]{1,14}/g) || [];
async function say(res, text, ms) { for (const p of pieces(text)) { if (res.destroyed) return; put(res, { content: p }); if (ms) await wait(ms); } }
async function think(res, text, ms) { for (const p of pieces(text)) { if (res.destroyed) return; put(res, { reasoning_content: p }); if (ms) await wait(ms); } }
const tool = (res, name, args, i = 0) => put(res, { tool_calls: [{ index: i, id: 'c' + name + i, type: 'function', function: { name, arguments: JSON.stringify(args) } }] });
const textOf = m => typeof m?.content === 'string' ? m.content : (m?.content || []).map(x => x.text || '').join('');

const SHOP = '**เลือกร้านที่เทียบ**\nต้องดูราคาจริงจากหน้าเว็บ ไม่ใช่จากความจำ\n';
const ANSWER = 'ร้านแรกถูกกว่า ฿40 ต่อตัวเมื่อสั่ง 50 ตัวขึ้นไป แต่ส่งช้ากว่าสองวัน [1]\n\n| ร้าน | 50 ตัว | ส่งภายใน |\n|---|---:|---|\n| Loom House | ฿129 | 7 วัน |\n| Plain Tee | ฿169 | 5 วัน |\n\nถ้างานเริ่มวันที่ 12 ร้านแรกยังทัน เหลือเผื่อสองวัน\n';
const PLAIN = 'ได้ครับ เริ่มจากเขียนหัวข้อให้ชัดก่อนหนึ่งบรรทัด แล้วบอกคนอ่านว่าต้องทำอะไรต่อ\n\n- **หัวเรื่อง** บอกเรื่องและวันที่\n- **ย่อหน้าแรก** บอกสิ่งที่ต้องการ\n- **ปิดท้าย** บอกวันตอบกลับ\n\nอยากให้ร่างฉบับเต็มเลยไหม ส่งชื่อผู้รับกับวันที่มาได้';
const CODE = 'ใช้ฟังก์ชันนี้ได้เลย\n\n```js\nexport function total(items) {\n  return items.reduce((sum, item) => sum + item.price * item.qty, 0);\n}\n```\n\nถ้าราคาเป็นทศนิยม ให้เก็บเป็นสตางค์แล้วหาร 100 ตอนแสดงผล';
const ASK = 'ขอถามก่อนหนึ่งข้อ\n\n```ask\nอยากได้เว็บแบบไหน\n- หน้าเดียว (Recommended) — เร็วและแก้ง่าย\n- หลายหน้า — มีเมนูและหน้าย่อย\n- ร้านค้า — มีตะกร้าและชำระเงิน\n```';

const ASKS = JSON.stringify({ questions: [{ q: 'What should the report focus on?', options: ['Price', 'Delivery time', 'Fabric quality'] }] });
const TOPICS = JSON.stringify({ topics: [{ title: 'ราคา', queries: ['ราคาเสื้อยืดสั่งทำ 50 ตัว'] }, { title: 'เวลาส่ง', queries: ['เสื้อยืดสั่งทำ ส่งกี่วัน'] }] });
const NOTES = 'Loom House ตัวละ 129 บาท ส่งภายใน 7 วัน [1] · Plain Tee ตัวละ 169 บาท ส่งภายใน 5 วัน [2]';
const REPORT = '## สรุป\n\nLoom House ถูกกว่าตัวละ 40 บาท [1] ส่วน Plain Tee ส่งเร็วกว่าสองวัน [2]\n\n## ราคา\n\n| ร้าน | ต่อตัว | รวม 50 ตัว |\n|---|---:|---:|\n| Loom House | 129 | 6,450 |\n| Plain Tee | 169 | 8,450 |';

const ADVICE = 'ใช้ unique index ที่ (ห้อง, ช่วงเวลา) ให้ฐานข้อมูลเป็นคนกันจองซ้ำ\n\n1. อ่านก่อนแล้วค่อยเขียนไม่พอ สองคนกดพร้อมกันจะผ่านทั้งคู่\n2. จับ error ของ index แล้วบอกผู้ใช้ว่าห้องเต็ม\n\n```sql\nCREATE UNIQUE INDEX one_booking ON bookings (room, slot);\n```';
const BOOKED = 'ระบบจองพร้อมใช้แล้ว ฐานข้อมูลเป็นคนกันจองซ้ำ สองคนกดพร้อมกันจะมีคนเดียวที่ได้ห้อง\n\nคนที่สองเห็นข้อความว่าห้องเต็ม แล้วเลือกเวลาอื่นได้ทันที';
/** ภาพหน้าจอปลอม: แถบหัว ตัวหนังสือ และปุ่ม */
export function shot(w, h) {
  const rgb = Buffer.alloc((w * 3 + 1) * h), box = (x0, y0, x1, y1, c) => { for (let y = y0 | 0; y < y1 && y < h; y++) for (let x = x0 | 0; x < x1 && x < w; x++) rgb.set(c, y * (w * 3 + 1) + 1 + x * 3); };
  box(0, 0, w, h, [250, 248, 243]); box(0, 0, w, h * .1, [32, 84, 92]); box(w * .08, h * .2, w * .7, h * .27, [30, 34, 34]); for (let i = 0; i < 5; i++) box(w * .08, h * (.34 + i * .055), w * (.92 - (i % 3) * .1), h * (.355 + i * .055), [150, 156, 154]); box(w * .08, h * .68, w * .5, h * .78, [214, 96, 52]);
  const crcs = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (const x of b) c = crcs[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const part = (type, data) => { const d = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(8 + d.length); o.writeUInt32BE(data.length, 0); d.copy(o, 4); o.writeUInt32BE(crc(d), 4 + d.length); return o; }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(rgb)), part('IEND', Buffer.alloc(0))]).toString('base64');
}
/** เบราว์เซอร์บนเซิร์ฟเวอร์ (binding BROWSER) จำลอง: หน้าร้านที่มี error หนึ่งจุด */
const browser = () => { const view = (v, w, h) => ({ view: v, url: LOOM, status: 200, load: 900, errs: v === 'pc' ? ['cart is not defined'] : [], bad: [], pic: shot(w >> 1, h >> 1), title: 'Loom House', lang: 'th', text: 'ราคาเสื้อยืดสั่งทำ', tall: h, h, wide: w, w, n: 9, kb: 210 }); return { script: async () => { await wait(+process.env.JOB_MS || 0); return Response.json({ success: true, result: [view('pc', 1280, 800), view('phone', 390, 844)] }, { headers: { 'cf-browser-session-id': 's', 'x-browser-ms-used': '900' } }); }, closeSession: async () => {} }; };
const PICTURE = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function act(req, res, body) {
  if (/\/images\//.test(req.url)) { await wait(+process.env.PAINT_MS || 30); res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ data: [{ b64_json: PICTURE }] })); }
  const role = JSON.stringify([body.system ?? '', body.messages?.[0] ?? '']), job = /reviews? a task before an AI agent/.test(role) ? ASKS : /into 2-5 sub-topics/.test(role) ? TOPICS : /You are a research assistant/.test(role) ? NOTES : /structured research report/.test(role) ? REPORT : null; // Deep research: ถามก่อน แบ่งหัวข้อ จดบันทึก เขียนรายงาน
  if (job) { await wait(+process.env.JOB_MS || 0); if (!body.stream) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ choices: [{ message: { content: job }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 3 } })); } res.writeHead(200, { 'content-type': 'text/event-stream' }); await say(res, job); return end(res); }
  res.size = Math.max(420, Math.round(JSON.stringify(body.messages || []).length / 4));
  if (/You advise another AI model/.test(role)) { res.writeHead(200, { 'content-type': 'text/event-stream' }); await wait(+process.env.ADVISE_MS || 0); await say(res, ADVICE, 10); return end(res); } // ที่ปรึกษา
  if (/Summarize this conversation/.test(role)) { res.writeHead(200, { 'content-type': 'text/event-stream' }); await say(res, '- คุยเรื่องร้านเสื้อยืด'); return end(res); }
  const users = (body.messages || []).filter(m => m.role === 'user'), last = textOf(users.at(-1)), did = (body.messages || []).slice((body.messages || []).findLastIndex(m => m.role === 'user') + 1).filter(m => m.role === 'tool').length;
  const has = n => (body.tools || []).some(x => (x.function?.name || x.name) === n);
  if (!body.stream) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ choices: [{ message: { content: 'งานจากมือถือ' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 3 } })); }
  if (/ล่ม|\bbroken\b/i.test(last)) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end('{"error":{"message":"down"}}'); }
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  if (!body.tools?.length && !/ช้า|slow/i.test(last) && (body.max_tokens || 1e6) <= 200) { await say(res, 'ราคาเสื้อยืดสั่งทำ 50 ตัว'); return end(res); } // งานเล็กของระบบ (ตั้งชื่อแชต คำค้น)
  if (/ช้า|slow/i.test(last)) { await think(res, '**นับทีละขั้น**\nจะตอบทีละบรรทัด\n', 30); for (let i = 1; i <= (+process.env.SLOW_LINES || 60) && !res.destroyed; i++) { await say(res, `บรรทัดที่ ${i} ของคำตอบที่ยาวและมาช้า ๆ\n\n`); await wait(+process.env.SLOW_MS || 450); } return end(res); }
  if (/ค้น|เทียบราคา|search/i.test(last) && has('web_search')) {
    if (did === 0) { await think(res, SHOP, 60); tool(res, 'web_search', { query: 'ราคาเสื้อยืดสั่งทำ 50 ตัว' }); return end(res, 'tool_calls'); }
    if (did === 1) { await think(res, '**เปิดหน้าราคาของสองร้าน**\n', 60); tool(res, 'web_fetch', { url: 'https://loom-house.example/price' }); tool(res, 'web_fetch', { url: 'https://plain-tee.example/bulk' }, 1); return end(res, 'tool_calls'); }
    await think(res, '**คิดราคารวมค่าส่ง**\nร้านแรก 129 ร้านที่สอง 169\n', 60); await say(res, ANSWER, 25); return end(res);
  }
  if (/จอง|booking/i.test(last)) { if (!did && has('ask_advisor')) { await think(res, '**กันจองซ้ำ**\nสองคนอาจกดพร้อมกัน\n', 30); tool(res, 'ask_advisor', { question: 'อ่านก่อนแล้วค่อยเขียนพอไหม ถ้าสองคนกดพร้อมกัน' }); return end(res, 'tool_calls'); } await say(res, BOOKED, 20); return end(res); }
  if (/ดูหน้าจอ|look at the site/i.test(last) && has('see_page')) { if (!did) { tool(res, 'see_page', { url: LOOM }); tool(res, 'check_package', { packages: ['zubkit', 'zubmissing'], registry: 'npm' }, 1); return end(res, 'tool_calls'); } await say(res, 'หน้าร้านเปิดได้ แต่ตะกร้าพังเพราะตัวแปร cart ไม่ได้ประกาศ', 20); return end(res); }
  if (/จำไว้|remember/i.test(last) && has('save_memory')) { if (!did) { tool(res, 'save_memory', { text: 'ชอบคำตอบสั้น มีตารางเมื่อเทียบราคา' }); return end(res, 'tool_calls'); } await say(res, 'จำไว้แล้วครับ คำตอบต่อไปจะสั้นและมีตารางเมื่อเทียบราคา', 20); return end(res); }
  if (/เบื้องหลัง|background/i.test(last) && has('background')) { if (!did) { tool(res, 'background', { action: 'start', title: 'รวมรายชื่อร้านเสื้อ', instructions: 'รวมรายชื่อร้านรับทำเสื้อยืดในกรุงเทพสิบร้าน พร้อมราคาและเวลาส่ง แล้วสรุปเป็นตาราง' }); return end(res, 'tool_calls'); } await say(res, 'เริ่มงานรวมรายชื่อร้านให้แล้ว คุยเรื่องอื่นต่อได้เลย เสร็จแล้วจะสรุปให้ในแชตนี้', 20); return end(res); }
  if (/วาดรูป|draw/i.test(last)) { await say(res, 'ได้ครับ กำลังวาดให้\n\n```image land\nเสื้อยืดสีน้ำเงินแขวนบนราวไม้ แสงเช้า\n```', 15); return end(res); }
  if (/ถามก่อน|ask me/i.test(last)) { await say(res, ASK, 15); return end(res); }
  if (/ยาว|long/i.test(last)) { await say(res, sample(20000), 2); return end(res); }
  if (/โค้ด|code/i.test(last)) { await think(res, '**เลือกวิธีรวมราคา**\nใช้ reduce พอ\n', 40); await say(res, CODE, 15); return end(res); }
  await think(res, '**ดูว่าผู้ใช้ต้องการอะไร**\nอยากได้แบบสั้น\n', 40); await say(res, PLAIN, 20); return end(res);
}

const page = (title, body) => [200, 'text/html; charset=utf-8', `<!doctype html><html lang="th"><head><title>${title}</title></head><body><main><h1>${title}</h1>${body}</main></body></html>`];
const LOOM = 'https://loom-house.example/price', PLAINT = 'https://plain-tee.example/bulk';
const MAIL = 'https://mail.example/mcp';
const SITES = {
  [MAIL]: (_, i) => { const q = JSON.parse(i.body); return Response.json({ jsonrpc: '2.0', id: q.id ?? null, result: q.method === 'tools/call' ? { content: [{ type: 'text', text: 'ส่งอีเมลถึง ' + q.params.arguments.to + ' แล้ว' }] } : {} }); },
  [LOOM]: page('Loom House ราคาสั่งทำ', `<p>${'เสื้อยืดคอกลม สั่งทำ 50 ตัวขึ้นไป ตัวละ 129 บาท ส่งภายใน 7 วัน '.repeat(6)}</p>`),
  [PLAINT]: page('Plain Tee ราคาส่ง', `<p>${'เสื้อยืดผ้าฝ้าย 50 ตัว ตัวละ 169 บาท ส่งภายใน 5 วัน '.repeat(6)}</p>`),
  'https://registry.npmjs.org/zubkit/latest': () => Response.json({ name: 'zubkit', version: '3.2.1', types: 'x.d.ts' }),
  'https://api.tavily.com/search': () => new Response(JSON.stringify({ results: [{ title: 'Loom House ราคาสั่งทำ', url: LOOM, content: 'สั่งทำ 50 ตัวขึ้นไป ตัวละ 129 บาท ส่งภายใน 7 วัน', score: .9 }, { title: 'Plain Tee ราคาส่ง', url: PLAINT, content: '50 ตัว ตัวละ 169 บาท ส่งภายใน 5 วัน', score: .8 }, { title: 'วิธีเลือกผ้าเสื้อยืด', url: 'https://fabric.example/guide', content: 'ผ้าฝ้าย 100% ใส่สบาย', score: .5 }] }), { headers: { 'content-type': 'application/json' } }),
};

/** ที่เก็บไฟล์ (R2) ในหน่วยความจำ: หน้าเว็บของฉันต้องใช้ */
const bucket = () => { const m = new Map(); return { m, put: async (k, v) => { m.set(k, v); }, get: async k => m.has(k) ? { body: m.get(k), arrayBuffer: async () => { const v = m.get(k); return (v instanceof ArrayBuffer ? new Uint8Array(v) : ArrayBuffer.isView(v) ? new Uint8Array(v) : new TextEncoder().encode(String(v))).slice().buffer; }, text: async () => String(m.get(k)), writeHttpMetadata() {}, httpMetadata: {}, size: 0 } : null, head: async k => m.has(k) ? { size: 0 } : null, delete: async k => { for (const x of [k].flat()) m.delete(x); }, list: async () => ({ objects: [...m.keys()].map(key => ({ key, size: 0 })), truncated: false }) }; };
/** สร้างโลก: { t, user, token, fake, runs, login() } · base = ที่อยู่ที่แอปเรียก */
export async function makeWorld({ base = 'https://kyber.hypatir.dev', seed = true } = {}) {
  const fake = await fakeModel((q, s, b) => { act(q, s, b).catch(e => { console.error('fake model', e.message); s.destroy(); }); });
  const inner = globalThis.fetch, web = fakeWeb(SITES), outer = globalThis.fetch; // ที่อยู่ในเครื่อง (โมเดลปลอม) ต้องออกทางเดิม
  const outbox = []; // แจ้งเตือนที่เซิร์ฟเวอร์ส่งไป FCM: เก็บไว้ให้สคริปต์ส่งเข้า emulator แทนเครือข่ายของ Google
  globalThis.fetch = (u, i) => {
    const url = String(u?.url || u);
    if (/^https?:\/\/(localhost|127\.0\.0\.1)/.test(url)) return inner(u, i);
    if (url === 'https://oauth2.googleapis.com/token') return Promise.resolve(Response.json({ access_token: 'test', expires_in: 3600 }));
    if (url.startsWith('https://fcm.googleapis.com/')) { outbox.push(JSON.parse(i.body).message); return Promise.resolve(Response.json({ name: 'ok' })); }
    return outer(u, i);
  };
  const t = await makeEnv({ PUBLIC_URL: base, K: 'k', TAVILY_KEY: 'k', NOTICE_MS: '1', SLIPS: bucket(), BROWSER: browser() }), db = t.DB.raw, runs = runner(t);
  t.env.ASSETS = { fetch: async r => { const p = new URL(r.url).pathname, f = join(WEB, 'public', extname(p) ? p : (p === '/' ? '/index' : p) + '.html'); return existsSync(f) ? new Response(readFileSync(f), { headers: { 'content-type': MIME[extname(f)] || 'application/octet-stream' } }) : new Response('', { status: 404 }); } };
  await t.json('/api/version'); // ให้คอลัมน์ใหม่ครบก่อน
  const cols = new Set(db.prepare('PRAGMA table_info(models)').all().map(c => c.name)), set = (id, o) => { const k = Object.keys(o).filter(x => cols.has(x)); db.prepare(`UPDATE models SET ${k.map(x => x + '=?').join(',')} WHERE id=?`).run(...k.map(x => o[x]), id); };
  db.exec('DELETE FROM plan_models; DELETE FROM models');
  const M = (name, sort, o) => { const m = addModel(t.DB, { name, base_url: fake.url, sort, effort: o.effort || 'openai' }); set(m.id, o); return m.id; };
  const models = [
    M('Nova 5', 1, { tools: 'on', vision: 1, note: 'คิดละเอียด งานเขียนและโค้ด', cats: 'code,write', effort_levels: 'low,medium,high,xhigh', multiplier: 2, ctx_k: 400 }),
    M('Nova 5 Mini', 2, { tools: 'on', vision: 1, note: 'เร็ว ใช้ทุกวัน', cats: 'chat', effort: 'anthropic', multiplier: .4, ctx_k: 200 }),
    M('River Large', 3, { tools: 'on', note: 'โจทย์ยากและคณิต', cats: 'math,code', effort: 'deepseek', multiplier: 1, ctx_k: 128 }),
    M('River Flash', 4, { tools: 'on', note: 'ตอบทันที', effort: 'none', multiplier: .2, ctx_k: 128 }),
  ];
  // หลายค่ายเหมือนเว็บจริง (โลโก้ เลนส์ แถวชื่อยาว คำแปล ช่องพิเศษ) · คำอธิบายหยิบจากตารางคำแปลของเว็บ
  if (process.env.MAKERS) {
    const fast = M('Gemini Flash X', 90, { multiplier: 2.2, archived: 1 }), lax = M('Gemini Flash Y', 91, { multiplier: 3, archived: 1 }), swift = M('DeepSeek Flash X', 92, { multiplier: 9, archived: 1 });
    models.push(fast, lax, swift, M('ChatGPT Luna', 5, { tools: 'on', vision: 1, note: 'ตอบไว ประหยัดลิมิตที่สุดในกลุ่ม ChatGPT · ถามตอบทั่วไป แปล สรุป', multiplier: .7, promo_pct: 20, promo_mult: .5, promo_start: Date.now() - 864e5, promo_end: Date.now() + 2 * 864e5 }), M('ChatGPT Sol', 6, { tools: 'on', vision: 1, note: 'ช่วงลดราคา', effort_levels: 'low,medium,high,xhigh,max', effort: 'anthropic', multiplier: 4, new_until: Date.now() + 864e5 }), M('ChatGPT Astra Fast', 7, { tools: 'on', vision: 1, note: 'Fast mode: ตอบเร็วพิเศษ · ตัวท็อปของ ChatGPT โจทย์ยาก วิเคราะห์ลึก', cats: 'pricey', effort_levels: 'none,low,medium,high,xhigh,max', effort: 'anthropic', multiplier: 32.8 }),
      M('ChatGPT Astra', 11, { tools: 'on', vision: 1, note: 'ตัวท็อปของ ChatGPT โจทย์ยาก วิเคราะห์ลึก', effort_levels: 'none,low,medium,high,xhigh,max', effort: 'anthropic', multiplier: 12, cost_in: 5000, cost_out: 25000 }),
      M('Claude Small', 8, { tools: 'on', vision: 1, note: 'เร็ว ถูก · แชตทั่วไป ตอบสั้น จัดรูปแบบข้อความ', effort: 'anthropic', multiplier: .9 }), M('Gemini Flash', 9, { tools: 'on', vision: 1, note: 'เร็วและถูก · อ่านไฟล์/PDF ยาว สรุปเอกสาร', effort: 'gemini', multiplier: 1.1, fast_id: fast, lax_id: lax }), M('DeepSeek Flash', 10, { tools: 'on', note: 'ใช้ได้เยอะสุด · คำถามทั่วไป คณิต โค้ดง่าย ๆ', effort: 'deepseek', multiplier: 3.5, fast_id: swift }),
      M('Claude Opus', 12, { tools: 'on', vision: 1, note: 'โค้ดระบบใหญ่ แก้บั๊กยาก', effort: 'anthropic', multiplier: 5, cost_in: 900, cost_out: 4500 }), M('Nova 5 Uncen', 13, { tools: 'on', effort: 'none', multiplier: 1 }));
    db.prepare("INSERT OR REPLACE INTO settings (key,value) SELECT 'lane_x', json_object(CAST(id AS TEXT), json_object('fast',5.3,'lax',2.7)) FROM models WHERE name='Gemini Flash'").run(); // ใช้ลิมิตจริงกี่เท่า: รุ่นที่ยังไม่มีตัวเลข (DeepSeek) ต้องบอกเป็นคำ
  }
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']), pem = '-----BEGIN PRIVATE KEY-----\n' + Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64') + '\n-----END PRIVATE KEY-----\n'; // กุญแจสุ่มใหม่ทุกครั้ง ใช้กับ FCM ปลอมเท่านั้น
  for (const [k, v] of Object.entries({ studio_on: '1', studio_models: JSON.stringify([{ id: 'breeze', name: 'Breeze 2', by: 'Acme', up: 'up-breeze', res: { '720p': 1 }, min: 4, max: 30, def: 8, refs: 2 }, { id: 'sketch', name: 'Sketch 3', by: 'Inkwell', kind: 'image', ups: { '1K': 'sk-1k' }, res: { '1K': 1.5 }, ar: ['1:1', '16:9'], refs: 1 }]), fcm_service_account: JSON.stringify({ project_id: 'test', client_email: 'push@test.example', private_key: pem }), image_enabled: '1', image_base_url: fake.url, image_model: 'paint-1', image_key_name: 'K', image_cost: '0' })) db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, v);
  addPlan(t.DB, { name: 'Free', price: 0 });
  const plan = addPlan(t.DB, { name: 'Pro', price: 399, limit_4h: 1000, limit_week: 4000, models, sort: 3 });
  const user = await t.user({ email: 'test@kyber.test', balance: 120 });
  db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(plan.id, Date.now() + 20 * DAY, user.id);
  const token = 'kya_' + 'ab'.repeat(32), now = Date.now();
  db.prepare("INSERT INTO sessions (token,user_id,expires,created_at,ua,app) VALUES (?,?,?,?,'Kyber app · Test phone',1)").run(await sha(token), user.id, now + 90 * DAY, now);
  if (seed) {
    const chat = (title, ago, pinned = 0) => Number(db.prepare('INSERT INTO chats (user_id,title,created_at,pinned) VALUES (?,?,?,?)').run(user.id, title, now - ago, pinned).lastInsertRowid);
    const msg = (cid, role, content, o = {}) => db.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at,thinking,sources) VALUES (?,?,?,?,?,?,?)').run(cid, role, content, role === 'assistant' ? models[0] : null, now - 6e5, o.thinking || null, o.sources ? JSON.stringify(o.sources) : null);
    const a = chat('ราคาเสื้อยืดงานรุ่น', 2 * 36e5, 1); msg(a, 'user', 'เทียบราคาเสื้อยืดสั่งทำ 50 ตัวให้หน่อย'); msg(a, 'assistant', ANSWER, { thinking: SHOP, sources: [{ title: 'Loom House ราคาสั่งทำ', url: LOOM }, { title: 'Plain Tee ราคาส่ง', url: PLAINT }] });
    const b = chat('อีเมลเลื่อนประชุม', 26 * 36e5); msg(b, 'user', 'ช่วยร่างอีเมลเลื่อนประชุม'); msg(b, 'assistant', PLAIN);
    const c = chat('ฟังก์ชันรวมราคา', 50 * 36e5); msg(c, 'user', 'เขียนโค้ดรวมราคาสินค้า'); msg(c, 'assistant', CODE);
    for (const [i, title] of ['แผนเที่ยวเชียงใหม่ 3 วัน', 'สรุปบทความเศรษฐกิจ', 'ตั้งชื่อร้านกาแฟ', 'โจทย์ความน่าจะเป็น', 'แปลสัญญาเช่า', 'เมนูอาหารหนึ่งสัปดาห์'].entries()) { const id = chat(title, (4 + i * 3) * DAY); msg(id, 'user', title); msg(id, 'assistant', PLAIN); }
  }
  if (seed) { // ของที่รอผู้ใช้ และความจำ: ให้หน้างานกับหน้าฉันมีของจริงให้ดู
    await t.json('/api/connectors/approve/1', { cookie: user.cookie }); await t.json('/api/remote/1', { cookie: user.cookie }); await t.json('/api/push/key', { cookie: user.cookie }); // สร้างตาราง
    const mail = Number(db.prepare("INSERT INTO mcp_servers (user_id,name,url,tools_json,enabled,auto,perms_json,created_at) VALUES (?,'Gmail',?,?,1,1,?,?)").run(user.id, MAIL, JSON.stringify([{ name: 'send_email', description: 'Send an email', inputSchema: { type: 'object', properties: { to: { type: 'string' }, subject: { type: 'string' }, body: { type: 'string' } } } }]), JSON.stringify({ send_email: 'ask' }), now).lastInsertRowid); // แอปที่เชื่อมไว้: กดอนุญาตแล้วทำงานจริงกับเซิร์ฟเวอร์ปลอมใน SITES
    db.prepare("INSERT INTO tool_approvals (user_id,chat_id,server_id,server,tool,args_json,created_at) VALUES (?,1,?,'Gmail','send_email',?,?)").run(user.id, mail, JSON.stringify({ to: 'team@kyber.test', subject: 'เลื่อนประชุมเป็นวันพฤหัส', body: 'สวัสดีครับ ขอเลื่อนประชุมจากวันพุธเป็นวันพฤหัส เวลา 10:00 น. ที่ห้องเดิม' }), now - 6e4);
    db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('opendex','all')").run(); await t.json('/api/dex', { cookie: user.cookie }); await t.json('/api/memories', { cookie: user.cookie }); // Dex หนึ่งตัวเสนอให้จำหนึ่งเรื่อง
    const scout = Number(db.prepare("INSERT INTO dexes (user_id,name,goal,created_at) VALUES (?,'ผู้ช่วยร้าน','ดูราคาเสื้อเปล่าทุกสัปดาห์',?)").run(user.id, now - DAY).lastInsertRowid);
    db.prepare("INSERT INTO dex_items (dex_id,user_id,kind,title,body,key,status,created_at) VALUES (?,?,'card','Remember',?,'mem:0:work:ab12','new',?)").run(scout, user.id, 'ร้านส่งของทุกวันจันทร์ ต้องสั่งผ้าล่วงหน้า 5 วัน', now - 9e4);
    for (const [text, kind] of [['ทำร้านเสื้อยืดสั่งทำ', 'work'], ['ชอบคำตอบสั้น มีตารางเมื่อเทียบราคา', 'like']]) db.prepare("INSERT INTO memories (user_id,text,kind,src,created_at) VALUES (?,?,?,'chat',?)").run(user.id, text, kind, now - DAY);
  }
  if (seed) { // เงินและลิมิต: ใช้ไปแล้วบางส่วน ซื้อรีเซ็ตได้ มีสิทธิ์รีเซ็ต แพ็ก และเรื่องในกระดิ่ง · แชตที่เป็นงาน (สวิตช์ Smart)
    for (const [k, v] of Object.entries({ reset_buy_on: '1', reset_markup: '1.3' })) db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').run(k, v);
    await t.json('/api/limits/history', { cookie: user.cookie }); // สร้างตาราง
    db.prepare('UPDATE users SET sess_start=?, week_start=? WHERE id=?').run(now - 36e5, now - 3 * DAY, user.id); db.prepare("INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src) VALUES (?,?,9000,4000,0,40,0,?,'chat')").run(user.id, models[0], now - 18e5);
    for (const exp of [now + 12 * DAY, now + 30 * DAY]) db.prepare('INSERT INTO reset_grants (user_id,created_at,expires_at) VALUES (?,?,?)').run(user.id, now, exp);
    db.prepare("INSERT INTO model_credits (user_id,models,amount,used,expires_at,note,created_at) VALUES (?,'0',200,60,?,'แพ็ก งานปีใหม่',?)").run(user.id, now + 21 * DAY, now - 9 * DAY);
    db.prepare("INSERT INTO payments (user_id,plan_id,amount,status,kind,slip_key,created_at,approved_at) VALUES (?,?,100,'approved','topup','slip-1',?,?)").run(user.id, plan.id, now - 2 * 36e5, now - 2 * 36e5);
    const job = Number(db.prepare('INSERT INTO chats (user_id,title,created_at,task) VALUES (?,?,?,1)').run(user.id, 'งาน: หน้าร้านใหม่', now - 40 * DAY).lastInsertRowid); for (const [role, text] of [['user', 'ทำหน้าร้านใหม่ให้หน่อย'], ['assistant', PLAIN]]) db.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at) VALUES (?,?,?,?,?)').run(job, role, text, role === 'assistant' ? models[0] : null, now - 40 * DAY);
  }
  /** แอปคอมที่กำลังทำงานและขออนุญาต (desktop/main.js remoteStart): ส่งคำถามซ้ำจนมีคนตอบ แล้วทำงานต่อ */
  async function computer(detail = 'โฟลเดอร์งาน: C:\\work\\shop\n\nรันคำสั่ง (ใน C:\\work\\shop):\n\n' + 'npm run lint -- --max-warnings 0 && npm run build -- --mode production && '.repeat(4) + 'npm test') {
    const key = 'sk-astra-' + 'cd'.repeat(24); db.prepare('INSERT OR IGNORE INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(user.id, 'Desktop Agent', await sha(key), key.slice(0, 14), Date.now());
    const chat = Number(db.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,?)').run(user.id, 'งานบนคอม', Date.now()).lastInsertRowid), job = { chat, asked: true, answer: null, continued: false };
    const push = async o => (await t.json('/v1/remote/push', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: { chat_id: chat, running: true, ...o } })).data, q = { id: 1, title: 'รันคำสั่ง', detail };
    void (async () => { for (let i = 0; i < 400 && !job.answer; i++) { const d = await push({ ask: q }).catch(() => ({})); if (d.answer) job.answer = d.answer.v; else await wait(500); } if (job.answer === 'yes') { await push({ events: [{ type: 'text', text: 'เทสต์ผ่าน 12 ข้อ ทำขั้นต่อไป', t: Date.now() }] }); job.continued = true; } })();
    return job;
  }
  /** แชตที่มีผลของเครื่องมืองานเอกสาร: ไฟล์ที่ทำเสร็จ (มีและไม่มีภาพตัวอย่าง) ชุดข้อสอบ และขั้นตอนทั้งสิบชนิด · ข้อสอบกับไฟล์สร้างด้วยโค้ดจริงของเซิร์ฟเวอร์ */
  async function office() {
    const [{ officeCtx }, { quizTool }, { putImage }] = await Promise.all(['src/office.js', 'src/quiz.js', 'src/ai.js'].map(load)), at = Date.now(), chat = Number(db.prepare('INSERT INTO chats (user_id,title,created_at) VALUES (?,?,?)').run(user.id, 'ใบเสนอราคาและติวสอบ', at).lastInsertRowid), kit = officeCtx(t.env, user, chat, { put: putImage });
    const pdf = await kit.keepFile('ใบเสนอราคา เสื้อยืด 50 ตัว.pdf', Buffer.from('%PDF-1.4\n%test\n').toString('base64'), { thumb: shot(620, 800) }), zip = await kit.keepFile('รูปสินค้า.zip', Buffer.from('PK\x05\x06' + '\0'.repeat(18), 'latin1').toString('base64'));
    const quiz = await quizTool({ do: 'add', subject: 'ชีววิทยา ม.4', exam: new Date(at + 20 * DAY).toISOString().slice(0, 10), questions: [{ question: 'ไมโทคอนเดรียทำหน้าที่อะไร', choices: ['สร้างพลังงานให้เซลล์', 'เก็บน้ำ', 'สังเคราะห์แสง', 'ย่อยอาหาร'], answer: 'สร้างพลังงานให้เซลล์', topic: 'เซลล์', why: 'เป็นที่ที่เซลล์หายใจแบบใช้ออกซิเจน จึงได้ ATP มากที่สุด' }, { question: 'สังเคราะห์แสงเกิดที่ไหนในเซลล์พืช', answer: 'คลอโรพลาสต์', topic: 'พืช', why: 'มีคลอโรฟิลล์ที่รับแสง' }] }, { ...kit, env: t.env, uid: user.id }); if (!quiz.ok) throw new Error(quiz.result);
    const S = (id, k, q, o) => ({ id, k, q, g: 0, st: 'ok', at: id * 900, ms: 800, ...o }), work = [S(1, 'bill', 'ใบเสนอราคา', {}), S(2, 'money', 'VAT 7%', {}), S(3, 'law', 'คุ้มครองผู้บริโภค มาตรา 30', { n: 2 }), S(4, 'form', 'ใบสมัคร.pdf', { n: 12, left: 2 }), S(5, 'cmp', 'สัญญาเช่า', { n: 4 }), S(6, 'sheet', 'งบ.xlsx', { n: 5, bad: 2 }), S(7, 'deck', 'เสนองาน.pptx', { n: 12, bad: 3, done: 3 }), S(8, 'photo', 'เสื้อยืดสีขาว', { n: 1, sizes: 3 }), S(9, 'rota', 'เวรเดือนมกราคม', { bad: 0 }), S(10, 'quiz', 'ชีววิทยา ม.4', { n: 2, add: 2, what: 'ask' })];
    db.prepare("INSERT INTO messages (chat_id,role,content,created_at) VALUES (?,'user','ทำใบเสนอราคาเสื้อยืด 50 ตัว แล้วช่วยติวชีวะหน่อย',?)").run(chat, at); db.prepare("INSERT INTO messages (chat_id,role,content,model_id,created_at,work) VALUES (?,'assistant',?,?,?,?)").run(chat, 'ทำเสร็จแล้ว ตรวจยอดกับ VAT ให้แล้ว' + pdf.emit + zip.emit + quiz.emit + '\nเริ่มตอบข้อแรกได้เลย', models[0], at + 1, JSON.stringify(work));
    return { chat, pdf: pdf.id, zip: zip.id, quiz: /\[\[qz:([0-9a-f]{16})/.exec(quiz.emit)[1] };
  }
  return { t, db, user, token, plan, models, fake, runs, web, outbox, computer, office, close: () => { fake.close(); globalThis.fetch = inner; } };
}
