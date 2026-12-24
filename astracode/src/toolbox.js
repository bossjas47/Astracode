// กล่องปิดสำหรับโค้ดที่ AI เขียนให้ลูกค้า (เครื่องมือของฉัน, mytools.js): Dynamic Worker ของ Cloudflare ผ่าน binding LOADER
// ในกล่องไม่มีเน็ต ไม่มี env ไม่มีฐานข้อมูล ออกได้ทางเดียวคือฟังก์ชัน net ที่ส่งเข้าไปตอนเรียก ซึ่งรันในโค้ดของเราและตรวจทุกคำขอ
// ผลที่กลับมาเชื่อไม่ได้: รับเฉพาะข้อความ JSON แล้วอ่านเองฝั่งนี้
export const BOX_MS = 20e3, BOX_CPU = 1000; // เวลารวมต่อครั้ง (รวมรอเว็บอื่นตอบ) · เวลาคำนวณจริง
const VER = 1, OUT_MAX = 2e6; // เปลี่ยน VER ทุกครั้งที่แก้ RUNNER หรือ GUARD: LOADER จำโค้ดตาม id
const GUARD = `for (const k of ['caches', 'WebSocket', 'WebSocketPair', 'EventSource', 'BroadcastChannel']) try { Object.defineProperty(globalThis, k, { value: undefined }); } catch {}
globalThis.fetch = () => { throw new Error('Use the fetch passed to the tool: export async function run(input, { fetch, store })'); };`;
export const RUNNER = `import { WorkerEntrypoint } from 'cloudflare:workers';
import './guard.js';
import * as M from './tool.js';
const logs = [], cut = (s, n) => String(s).slice(0, n);
console.log = console.info = console.warn = console.error = console.debug = (...a) => { if (logs.length < 20) logs.push(cut(a.map(x => { try { return typeof x === 'string' ? x : JSON.stringify(x); } catch { return String(x); } }).join(' '), 300)); };
export default class extends WorkerEntrypoint {
  async spec() { return JSON.stringify({ tool: M.tool ?? null, run: typeof M.run === 'function' }); }
  async run(json, net) {
    logs.length = 0;
    const ask = async (op, a) => { const r = JSON.parse(await net(op, JSON.stringify(a))); if (r.error) throw new Error(r.error); return r; };
    const fetch = async (url, o = {}) => {
      const h = {}, src = o.headers; let body = o.body;
      if (src) for (const [k, v] of typeof src.entries === 'function' ? src.entries() : Object.entries(src)) h[String(k).toLowerCase()] = String(v);
      if (body != null && typeof body !== 'string') { const form = body instanceof URLSearchParams; h['content-type'] ||= form ? 'application/x-www-form-urlencoded' : 'application/json'; body = form ? body.toString() : JSON.stringify(body); }
      const r = await ask('fetch', { url: String(url?.url ?? url), method: String(o.method || 'GET').toUpperCase(), headers: h, body: body ?? null });
      return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: { get: k => String(k).toLowerCase() === 'content-type' ? r.type : null }, text: async () => r.text,
        json: async () => { try { return JSON.parse(r.text); } catch { throw new Error('The answer is not JSON (status ' + r.status + '): ' + cut(r.text, 200)); } } };
    };
    const store = { get: async k => (await ask('get', { k })).v ?? null, set: async (k, v) => { await ask('set', { k, v }); }, remove: async k => { await ask('remove', { k }); }, all: async (start = '') => (await ask('all', { k: start })).v };
    try { const v = await M.run(JSON.parse(json), { fetch, store }); return JSON.stringify({ ok: true, v: v === undefined ? null : v, logs }); }
    catch (e) { return JSON.stringify({ ok: false, error: cut(e?.message || e, 600), logs }); }
  }
}`;

// โค้ดหนึ่งชุดของคนหนึ่งคน = id เดียว: เรียกซ้ำได้กล่องเดิม (คิดเงินครั้งเดียวต่อวัน) · คนละคนไม่ใช้กล่องร่วมกันแม้โค้ดเหมือนกัน
async function box(env, uid, code) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)), hex = [...new Uint8Array(h)].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
  return env.LOADER.get(`mytool${VER}:${uid}:${hex}`, async () => ({ compatibilityDate: '2026-11-01', mainModule: 'index.js', modules: { 'index.js': RUNNER, 'guard.js': GUARD, 'tool.js': code }, env: {}, globalOutbound: null, limits: { cpuMs: BOX_CPU, subRequests: 200 } })).getEntrypoint();
}
const plain = e => {
  const m = String(e?.message || e);
  if (/^(Error: )?Failed to start Worker|SyntaxError/.test(m)) return 'The code does not load: ' + m.replace(/^(Error: )?Failed to start Worker:\s*(Uncaught )?/, '').replace(/\s+/g, ' ').slice(0, 300);
  if (/cpu|exceeded.*(time|limit)|resource limit/i.test(m)) return `The tool used more than ${BOX_CPU / 1000} second of computing time. Is there an endless loop?`;
  if (/hung|never generate/i.test(m)) return 'run() never finished: it waits for something that never comes';
  if (/memory/i.test(m)) return 'The tool used too much memory';
  return m.slice(0, 300);
};
async function call(env, uid, code, fn, ms) {
  let timer, ep;
  try {
    ep = await box(env, uid, code);
    const s = await Promise.race([fn(ep), new Promise((_, no) => { timer = setTimeout(() => no(new Error(`The tool took longer than ${ms / 1000} seconds`)), ms); })]);
    if (typeof s !== 'string' || s.length > OUT_MAX) return { ok: false, error: 'The result is too large' };
    const r = JSON.parse(s); return r && typeof r === 'object' ? r : { ok: false, error: 'No result' };
  } catch (e) { return { ok: false, error: plain(e) }; }
  finally { clearTimeout(timer); try { ep?.[Symbol.dispose]?.(); } catch { /* ปิดไปแล้ว */ } }
}
// โหลดโค้ดแล้วอ่าน export const tool · คืน { tool, run } หรือ { ok: false, error }
export const boxSpec = (env, uid, code) => call(env, uid, code, ep => ep.spec(), 8e3);
// รันหนึ่งครั้ง · net(op, json) คืนข้อความ JSON เสมอ · คืน { ok, v, logs } หรือ { ok: false, error, logs }
export const boxRun = (env, uid, code, input, net, ms = BOX_MS) => call(env, uid, code, ep => ep.run(JSON.stringify(input ?? {}), net), ms);
