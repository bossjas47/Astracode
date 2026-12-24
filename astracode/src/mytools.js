// เครื่องมือของฉัน: ลูกค้าบอกเป็นคำพูดว่าอยากได้เครื่องมืออะไร AI เขียนโค้ดสั้น ๆ ลองในกล่องปิด (toolbox.js) แล้วลูกค้ากดเปิดใช้ หลังจากนั้น AI เรียกเองได้ทุกแชต
// เครื่องมือที่เปิดอยู่รวมเป็น Connector หนึ่งแถวใน mcp_servers (OWN_URL แบบเดียวกับ Google) จึงใช้ได้ทุกที่ที่ Connector ใช้ได้ พร้อมปุ่มอนุญาตเดิม: แชต Code งานเบื้องหลัง Kyber Cloud และ Dex
// โค้ดในกล่องออกเน็ตได้เฉพาะโดเมนที่ลูกค้าเห็นตอนกดเปิดใช้ ผ่าน netFor() ด้านล่าง · คีย์ของลูกค้าเก็บแบบเข้ารหัส ทั้ง AI และโค้ดในกล่องไม่เห็นค่า
import { DAY, WALLET_MIN, err, json, limited, planOf, schemaOnce, userErr } from './core.js';
import { seal, unseal } from './projects.js';
import { publicFetch, publicUrl } from './dexnet.js';
import { boxRun, boxSpec } from './toolbox.js';

export const OWN_URL = 'kyber://tools', OWN_NAME = 'My tools';
export const TOOLS_MAX = 20, CODE_MAX = 20000, MAKE_DAY = 40, RUN_DAY = 500, TRY_MAX = 6; // เครื่องมือต่อคน · ตัวอักษรของโค้ด · สร้างหรือแก้ต่อวัน · เรียกใช้ต่อวัน · ครั้งที่ AI ลองเขียนใหม่ได้ในคำตอบเดียว
const VERS = 10, OUT = 12000, REQS = 8, RES_MAX = 1024 * 1024, BODY_MAX = 64 * 1024, DATA_KEYS = 200, DATA_VALUE = 20000, OPS = 60;

const SQL = ["CREATE TABLE IF NOT EXISTS user_tools (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', ver INTEGER NOT NULL DEFAULT 0, chat_id INTEGER, keys_enc TEXT, runs INTEGER NOT NULL DEFAULT 0, last_run INTEGER, last_error TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
  'CREATE UNIQUE INDEX IF NOT EXISTS user_tools_name ON user_tools(user_id, name)',
  'CREATE TABLE IF NOT EXISTS user_tool_vers (tool_id INTEGER NOT NULL, ver INTEGER NOT NULL, title TEXT NOT NULL, about TEXT NOT NULL, spec TEXT NOT NULL, code TEXT NOT NULL, tested TEXT, created_at INTEGER NOT NULL, PRIMARY KEY (tool_id, ver))',
  'CREATE TABLE IF NOT EXISTS user_tool_data (tool_id INTEGER NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (tool_id, key))'];
export const ensureMine = env => schemaOnce(env, 'mytools', SQL.join(';'), async () => { for (const s of SQL) await env.DB.prepare(s).run(); });
export const toolsOn = env => typeof env.LOADER?.get === 'function'; // ไม่มี binding (เครื่องพัฒนา) = ไม่เสนอเครื่องมือนี้เลย
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const line = (s, n) => String(s ?? '').replace(/[[\]|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

// ---------- อ่านส่วนหัวของโค้ด (export const tool) ----------
const TYPES = { string: 1, number: 1, integer: 1, boolean: 1, list: 1 };
export function readSpec(t) {
  const no = m => { throw userErr(m); };
  if (!t || typeof t !== 'object' || Array.isArray(t)) no('`export const tool = { ... }` is missing');
  const name = String(t.name || ''); if (!/^[a-z][a-z0-9_]{2,39}$/.test(name)) no('tool.name must be 3 to 40 characters: a-z, 0-9 and _, starting with a letter');
  const about = line(t.about, 300); if (about.length < 10) no('tool.about must say when to use the tool and what it returns');
  const inputs = Object.entries(t.inputs && typeof t.inputs === 'object' && !Array.isArray(t.inputs) ? t.inputs : {}).map(([k, v]) => {
    const type = v?.type === 'array' ? 'list' : String(v?.type || 'string');
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(k)) no(`input name "${line(k, 40)}": use letters, digits and _`);
    if (!TYPES[type]) no(`input ${k}: type must be string, number, integer, boolean or list`);
    const options = Array.isArray(v?.options) ? [...new Set(v.options.filter(x => typeof x === 'string' || typeof x === 'number'))].slice(0, 40) : null;
    return { name: k, type, about: line(v?.about, 160), ...(v?.optional === true ? { optional: true } : {}), ...(options?.length && type !== 'boolean' ? { options } : {}), ...(type === 'list' ? { of: v?.of === 'number' ? 'number' : 'string' } : {}) };
  });
  if (inputs.length > 12) no('at most 12 inputs');
  const hosts = [...new Set([].concat(t.hosts || []).map(h => String(h).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')))];
  if (hosts.length > 3) no('at most 3 hosts');
  for (const h of hosts) if (!publicUrl(`https://${h}/`)) no(`host "${line(h, 80)}" cannot be used: only the exact name of a public https site`);
  const keys = [].concat(t.keys || []).map(k => ({ name: String(k?.name || k || ''), about: line(k?.about, 200) }));
  if (keys.length > 3 || new Set(keys.map(k => k.name)).size !== keys.length) no('at most 3 keys, each with its own name');
  for (const k of keys) if (!/^[A-Z][A-Z0-9_]{1,30}$/.test(k.name)) no('a key name must be A-Z, 0-9 and _, for example SHOP_KEY');
  if (keys.length && !hosts.length) no('a key needs a host to be sent to');
  const tests = [].concat(t.tests || []).slice(0, 5).map(x => ({ in: x?.in && typeof x.in === 'object' ? x.in : {}, ...(x && 'out' in x ? { out: x.out } : {}) }));
  if (!tests.length) no('tool.tests needs at least one example with real input');
  return { name, title: line(t.title, 60) || name.replace(/_/g, ' '), about, inputs, hosts, keys, tests, ...(t.writes === true ? { writes: true } : {}) };
}
export const schemaOf = spec => {
  const req = spec.inputs.filter(i => !i.optional).map(i => i.name);
  return { type: 'object', properties: Object.fromEntries(spec.inputs.map(i => [i.name, { type: i.type === 'list' ? 'array' : i.type, ...(i.type === 'list' ? { items: { type: i.of } } : {}), ...(i.about ? { description: i.about } : {}), ...(i.options ? { enum: i.options } : {}) }])), ...(req.length ? { required: req } : {}) };
};
// ค่าที่ AI หรือฟอร์มส่งมา → ชนิดที่ประกาศไว้ · ค่าที่ไม่รู้จักตัดทิ้ง · ไม่ครบหรือผิดชนิด = บอกให้ชัด
export function readInput(spec, a) {
  const o = {};
  for (const i of spec.inputs) {
    let v = a?.[i.name]; const no = m => { throw userErr(`Input ${i.name}${i.about ? ` (${i.about})` : ''} ${m}`); };
    if (v === undefined || v === null || (v === '' && i.type !== 'string')) { if (i.optional) continue; no('is missing'); }
    if (i.type === 'string') v = typeof v === 'string' ? v : typeof v === 'object' ? JSON.stringify(v) : String(v);
    else if (i.type === 'boolean') v = v === true || v === 'true' || v === 1 || v === '1';
    else if (i.type === 'list') { v = (Array.isArray(v) ? v : String(v).split(/[\n,]/)).map(x => i.of === 'number' ? +x : typeof x === 'string' ? x.trim() : String(x)).filter(x => x !== '').slice(0, 500); if (i.of === 'number' && v.some(x => !Number.isFinite(x))) no('must be a list of numbers'); }
    else { v = typeof v === 'string' ? +v.replace(/[,\s฿$]/g, '') : +v; if (!Number.isFinite(v)) no('must be a number'); if (i.type === 'integer') v = Math.round(v); }
    if (typeof v === 'string' && v.length > 20000) no('is too long');
    if (i.options && !i.options.some(x => x === v)) { const near = i.options.find(x => String(x).toLowerCase() === String(v).toLowerCase()); if (near === undefined) no('must be one of: ' + i.options.join(', ')); v = near; }
    o[i.name] = v;
  }
  return o;
}

// ---------- ทางออกเดียวของกล่อง ----------
const BAD_HEAD = /^(host|cookie|content-length|connection|transfer-encoding|upgrade|te|trailer|cf-.*|x-forwarded-.*|x-real-ip|proxy-.*|sec-.*)$/;
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const hide = (text, vals) => vals.reduce((t, v) => [v, encodeURIComponent(v), JSON.stringify(v).slice(1, -1), b64(v)].reduce((s, x) => s.split(x).join('[key]'), t), text);
// skip = คำขอที่ต้องรอลูกค้า (ยังไม่มีคีย์ หรือเป็นคำขอที่ส่งข้อมูลระหว่างการทดสอบ) ไม่นับว่าโค้ดผิด
function netFor(env, { spec, keys = {}, tool = 0, dry = false, mem = null }, st) {
  const fill = (s, inUrl) => String(s).replace(/\{\{([A-Z][A-Z0-9_]{1,30})\}\}/g, (m, k, at, all) => {
    if (!spec.keys.some(x => x.name === k)) throw new Error(`{{${k}}} is not in tool.keys`);
    const v = keys[k]?.v; if (!v) { st.skip = `the user has not entered ${k} yet`; throw new Error(`The key ${k} has not been entered yet`); }
    st.used.add(k); if (!inUrl) return v;
    return encodeURIComponent(v).replace(/%2F/gi, all.slice(0, at).includes('?') ? '%2F' : '/'); // ในเส้นทาง: คีย์บางแบบ (webhook) มี / ของมันเอง
  });
  const get = async a => {
    if (!spec.hosts.length) throw new Error('This tool has no hosts, so it cannot use fetch');
    if (++st.reqs > REQS) throw new Error(`At most ${REQS} requests per run`);
    st.used = new Set();
    const method = String(a.method || 'GET').toUpperCase(), read = method === 'GET' || method === 'HEAD';
    if (!read && !/^(POST|PUT|PATCH|DELETE)$/.test(method)) throw new Error('Unknown method ' + line(method, 20));
    if (!read && !spec.writes) throw new Error(`${method} is only for a tool with writes: true (the user is then asked before every run)`);
    if (!read && dry) { st.skip = 'it would change or send something'; throw new Error('Not sent during a test'); }
    const u = publicUrl(fill(a.url, true)); if (!u) throw new Error('fetch needs a full https:// address without a login or #');
    if (!spec.hosts.includes(u.hostname.toLowerCase())) throw new Error('fetch may only go to: ' + spec.hosts.join(', '));
    const headers = { 'user-agent': 'Mozilla/5.0 (compatible; KyberTools/1.0)', accept: 'application/json, text/*;q=0.9, */*;q=0.5' };
    let login = '';
    for (const [k, v] of Object.entries(a.headers || {}).slice(0, 20)) {
      const n = String(k).toLowerCase(); let x = fill(v, false); if (!/^[a-z0-9-]{1,60}$/.test(n) || BAD_HEAD.test(n) || x.length > 4000 || /[\r\n]/.test(x)) throw new Error('Header not allowed: ' + line(n, 60));
      if (n === 'authorization' && /^basic [^:]*:/i.test(x)) x = 'Basic ' + (login = b64(x.slice(6))); // "Basic {{ID}}:{{KEY}}" เข้ารหัส base64 ให้ เพราะโค้ดในกล่องไม่เห็นค่าคีย์
      headers[n] = x;
    }
    const body = a.body == null || read ? undefined : fill(a.body, false); if (body && body.length > BODY_MAX) throw new Error('The request body is over 64 KB');
    for (const k of st.used) if (!keys[k].hosts?.includes(u.hostname.toLowerCase())) throw new Error(`The key ${k} was not entered for ${u.hostname}: the user has to enter it again`); // คีย์ผูกกับโดเมนที่ลูกค้าเห็นตอนใส่
    let r; try { r = await publicFetch(env, u.href, { method, headers, body }, { timeoutMs: 8000, maxBytes: RES_MAX }); }
    catch (e) {
      let to = ''; try { const l = new URL(e.location, u); to = `${l.origin}${l.pathname}`.slice(0, 200); } catch { /* ไม่ได้ส่งต่อ */ }
      throw new Error(`${u.hostname}: ${to ? `sends you on to ${to}. Use that address, and put its host in tool.hosts` : /abort|timeout/i.test(e.message) ? 'no answer within 8 seconds' : String(e.message).slice(0, 160)}`);
    }
    if (r.cut) throw new Error(`${u.hostname}: the answer is over 1 MB. Ask for less, for example a page or a filter`);
    return { status: r.status, type: r.type, text: hide(r.text, [...Object.values(keys).map(k => k.v), login].filter(v => v?.length > 3)) };
  };
  const key = k => { const s = String(k ?? ''); if (!s || s.length > 120) throw new Error('store: the key must be 1 to 120 characters'); return s; };
  const D = env.DB, ops = {
    fetch: get,
    get: async a => ({ v: mem ? mem.get(key(a.k)) ?? null : parse((await D.prepare('SELECT value FROM user_tool_data WHERE tool_id=? AND key=?').bind(tool, key(a.k)).first())?.value, null) }),
    set: async a => {
      const k = key(a.k), v = JSON.stringify(a.v ?? null); if (v.length > DATA_VALUE) throw new Error('store: one value may hold at most 20,000 characters');
      if (mem) { mem.set(k, a.v ?? null); return {}; }
      const r = await D.prepare(`INSERT INTO user_tool_data (tool_id,key,value,updated_at) SELECT ?1,?2,?3,?4 WHERE (SELECT COUNT(*) FROM user_tool_data WHERE tool_id=?1 AND key<>?2)<${DATA_KEYS} ON CONFLICT(tool_id,key) DO UPDATE SET value=?3, updated_at=?4`).bind(tool, k, v, Date.now()).run();
      if (!r.meta.changes) throw new Error(`store: at most ${DATA_KEYS} keys. Remove old ones first`);
      return {};
    },
    remove: async a => { if (mem) mem.delete(key(a.k)); else await D.prepare('DELETE FROM user_tool_data WHERE tool_id=? AND key=?').bind(tool, key(a.k)).run(); return {}; },
    all: async a => {
      const p = String(a.k ?? '').slice(0, 120);
      const rows = mem ? [...mem].filter(([k]) => k.startsWith(p)).map(([k, value]) => ({ key: k, value })) : (await D.prepare('SELECT key,value FROM user_tool_data WHERE tool_id=?1 AND substr(key,1,length(?2))=?2 ORDER BY key').bind(tool, p).all()).results.map(r => ({ key: r.key, value: parse(r.value, null) }));
      return { v: rows.sort((x, y) => x.key < y.key ? -1 : 1) };
    },
  };
  return async (op, raw) => {
    try {
      if (!Object.hasOwn(ops, op) || typeof raw !== 'string' || raw.length > 200000) throw new Error('Not allowed');
      if (++st.ops > OPS) throw new Error(`At most ${OPS} calls to fetch and store per run`);
      return JSON.stringify(await ops[op](JSON.parse(raw) || {}));
    } catch (e) { return JSON.stringify({ error: String(e.message || e).slice(0, 400) }); }
  };
}
const asText = v => typeof v === 'string' ? v : JSON.stringify(v, null, 1);
// รันหนึ่งครั้ง · คืน { ok, v, text, error, logs, ms, reqs, skip }
async function exec(env, uid, code, o, input) {
  const st = { reqs: 0, ops: 0, skip: '', used: new Set() }, t = Date.now(); let r;
  try { r = await boxRun(env, uid, code, readInput(o.spec, input), netFor(env, o, st)); } catch (e) { r = { ok: false, error: e.message }; }
  const text = r.ok ? asText(r.v ?? null) : '';
  return { ok: r.ok === true, v: r.v, text: text.length > OUT ? text.slice(0, OUT) + `\n(cut: ${text.length} characters in all)` : text, error: r.ok ? null : String(r.error || 'failed').slice(0, 600), logs: Array.isArray(r.logs) ? r.logs.slice(0, 20).map(x => String(x).slice(0, 300)) : [], ms: Date.now() - t, reqs: st.reqs, skip: st.skip };
}
export function same(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) return Object.keys(b).every(k => same(a[k], b[k])); // out ใส่เฉพาะช่องที่อยากตรวจได้
  return a === b;
}
async function runTests(env, uid, code, spec, keys = {}) {
  const out = [], mem = new Map();
  for (const t of spec.tests) {
    const r = await exec(env, uid, code, { spec, keys, dry: true, mem }, t.in), ok = r.ok && (!('out' in t) || same(r.v, t.out));
    out.push({ in: t.in, ...('out' in t ? { out: t.out } : {}), state: ok ? 'ok' : r.skip ? 'skip' : 'fail', got: r.ok ? r.text.slice(0, 600) : null, error: r.error, why: ok ? undefined : r.skip || undefined, logs: ok ? undefined : r.logs, ms: r.ms });
  }
  return out;
}

// ---------- เก็บและเปิดใช้ ----------
const JOIN = 'SELECT t.*, v.ver AS v_ver, v.title, v.about, v.spec, v.code, v.tested, v.created_at AS v_at FROM user_tools t JOIN user_tool_vers v ON v.tool_id=t.id';
const keysOf = async (env, t) => t.keys_enc ? parse(await unseal(env, t.keys_enc).catch(() => '{}'), {}) : {};
const lastVer = async (env, id) => (await env.DB.prepare('SELECT MAX(ver) v FROM user_tool_vers WHERE tool_id=?').bind(id).first())?.v || 0;
const oneTool = (env, uid, id, ver) => env.DB.prepare(`${JOIN} AND v.ver=${ver ? '?3' : '(SELECT CASE WHEN t.ver>0 THEN t.ver ELSE MAX(x.ver) END FROM user_tool_vers x WHERE x.tool_id=t.id)'} WHERE t.user_id=?1 AND t.id=?2`).bind(...[uid, id, ...(ver ? [ver] : [])]).first();
// เครื่องมือที่เปิดอยู่ทั้งหมดของคนนี้ = tools_json ของแถว Connector แถวเดียว · เรียงตามเลขเสมอ คำสั่งต้นแชตจึงไม่เปลี่ยนโดยไม่จำเป็น
export async function syncRow(env, uid) {
  const D = env.DB, rows = (await D.prepare(`${JOIN} AND v.ver=t.ver WHERE t.user_id=? AND t.status='on' ORDER BY t.id`).bind(uid).all()).results;
  const tools = JSON.stringify(rows.map(r => { const s = parse(r.spec, {}); return { name: r.name, title: r.title, description: r.about, inputSchema: schemaOf(s), ro: !s.writes, ...(s.hosts.length ? {} : { local: 1 }) }; }));
  const old = await D.prepare('SELECT id, perms_json FROM mcp_servers WHERE user_id=? AND url=?').bind(uid, OWN_URL).first();
  if (!old) { if (rows.length) await D.prepare('INSERT INTO mcp_servers (user_id,name,url,tools_json,enabled,auto,created_at) VALUES (?,?,?,?,1,1,?)').bind(uid, OWN_NAME, OWN_URL, tools, Date.now()).run(); return; }
  const have = new Set((await D.prepare('SELECT name FROM user_tools WHERE user_id=?').bind(uid).all()).results.map(r => r.name));
  if (!have.size) return void await D.prepare('DELETE FROM mcp_servers WHERE id=?').bind(old.id).run();
  const perms = Object.fromEntries(Object.entries(parse(old.perms_json, {})).filter(([k]) => have.has(k)));
  await D.prepare('UPDATE mcp_servers SET tools_json=?, perms_json=?, enabled=1, last_error=NULL WHERE id=?').bind(tools, JSON.stringify(perms), old.id).run();
}
async function setPerm(env, uid, name, v) {
  const row = await env.DB.prepare('SELECT id, perms_json FROM mcp_servers WHERE user_id=? AND url=?').bind(uid, OWN_URL).first(); if (!row) return;
  const p = parse(row.perms_json, {}); if (v) p[name] = v; else delete p[name];
  await env.DB.prepare('UPDATE mcp_servers SET perms_json=? WHERE id=?').bind(JSON.stringify(p), row.id).run();
}
async function useTool(env, uid, id, ver) {
  const t = await oneTool(env, uid, id, ver); if (!t) throw userErr('ไม่พบเครื่องมือนี้ อาจลบไปแล้ว', 404);
  const s = parse(t.spec, {}), k = await keysOf(env, t), miss = s.keys.filter(x => !k[x.name]?.v || s.hosts.some(h => !k[x.name].hosts?.includes(h)));
  if (miss.length) throw userErr('ใส่คีย์ก่อนเปิดใช้: ' + miss.map(x => x.name).join(', '), 409);
  const old = t.ver && t.ver !== t.v_ver ? parse((await env.DB.prepare('SELECT spec FROM user_tool_vers WHERE tool_id=? AND ver=?').bind(id, t.ver).first())?.spec, {}) : null;
  await env.DB.prepare("UPDATE user_tools SET ver=?, status='on', last_error=NULL, updated_at=? WHERE id=?").bind(t.v_ver, Date.now(), id).run();
  if (old && ((s.writes && !old.writes) || s.hosts.some(h => !old.hosts.includes(h)))) await setPerm(env, uid, t.name, null); // ไปได้ไกลกว่าเดิม: "ไม่ต้องถาม" ที่เคยกดไว้ใช้ต่อไม่ได้
  await syncRow(env, uid);
}
// ตรวจ ลอง แล้วเก็บเป็นเวอร์ชันใหม่ (ยังไม่เปิดใช้) · คืน { id, ver, spec, tested } หรือโยน error ที่บอกว่าผิดตรงไหน
async function build(env, uid, code, { id = 0, cid = null } = {}) {
  const D = env.DB;
  if (code.length < 40) throw userErr('The code is empty or too short');
  if (code.length > CODE_MAX) throw userErr(`The code is ${code.length} characters; at most ${CODE_MAX}`);
  if (KEY_IN.test(code)) throw userErr('There is a key or a secret address in the code. Declare it in tool.keys and write {{NAME}} where it goes; the user types the value into the card');
  if (IMPORT.test(code)) throw userErr('No imports: the tool must be one module that uses only standard JavaScript');
  const old = id ? await oneTool(env, uid, id) : null; if (id && !old) throw userErr(`There is no tool #${id}`, 404);
  const head = await boxSpec(env, uid, code); if (head.error) throw userErr(head.error);
  const spec = readSpec(head.tool); if (!head.run) throw userErr('`export async function run(input, { fetch, store })` is missing');
  if (old && spec.name !== old.name) throw userErr(`Keep the name ${old.name}: this is tool #${id}`);
  const twin = !old && await D.prepare('SELECT id FROM user_tools WHERE user_id=? AND name=?').bind(uid, spec.name).first(); if (twin) throw userErr(`The user already has tool #${twin.id} with the name ${spec.name}. To change it pass id: ${twin.id}; for another tool choose another name`);
  if (!old && (await D.prepare('SELECT COUNT(*) n FROM user_tools WHERE user_id=?').bind(uid).first()).n >= TOOLS_MAX) throw userErr(`The user already has ${TOOLS_MAX} tools. One must be deleted first, on the My tools page`);
  const tested = await runTests(env, uid, code, spec, old ? await keysOf(env, old) : {}), bad = tested.filter(t => t.state === 'fail');
  if (bad.length) throw Object.assign(userErr(`${bad.length} of ${tested.length} tests failed, nothing was saved.\n` + bad.map(t => `Input ${JSON.stringify(t.in).slice(0, 400)}: ${t.error ? 'error: ' + t.error : `expected ${JSON.stringify(t.out)?.slice(0, 400)}, got ${t.got}`}${t.logs?.length ? '\nconsole: ' + t.logs.join(' | ').slice(0, 800) : ''}`).join('\n')), { tested });
  const now = Date.now(), tid = old ? id : (await D.prepare('INSERT INTO user_tools (user_id,name,chat_id,created_at,updated_at) VALUES (?,?,?,?,?) RETURNING id').bind(uid, spec.name, cid, now, now).first()).id, ver = old ? await lastVer(env, id) + 1 : 1;
  await D.batch([
    D.prepare('INSERT INTO user_tool_vers (tool_id,ver,title,about,spec,code,tested,created_at) VALUES (?,?,?,?,?,?,?,?)').bind(tid, ver, spec.title, spec.about, JSON.stringify(spec), code, JSON.stringify(tested.map(({ logs, ...t }) => t)), now),
    D.prepare('DELETE FROM user_tool_vers WHERE tool_id=?1 AND ver<=?2 AND ver<>(SELECT ver FROM user_tools WHERE id=?1)').bind(tid, ver - VERS),
    D.prepare('UPDATE user_tools SET updated_at=? WHERE id=?').bind(now, tid)]);
  return { id: tid, ver, spec, tested, old };
}
const KEY_IN = /(?<![a-zA-Z0-9])(?:sk-|sk_live_|sk_test_|rk_live_|gh[pousr]_|github_pat_|xox[abprs]-|AIza|ya29\.|glpat-|shpat_|EAAG)[\w.+/=-]{12,}|(?<![A-Z0-9])(?:AKIA|ASIA)[A-Z0-9]{16}|eyJ[\w-]{8,}\.eyJ[\w-]+|-----BEGIN |discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]{20,}|hooks\.slack\.com\/services\/T\w+\/B\w+\/\w+/;
const IMPORT = /\bimport\s*[({*'"]|\bimport\s+[\w$]+\s+from\b|\bimport\.meta\b|\bexport\s*(?:\*|\{[^}]*\})\s*from\b|\brequire\s*\(/;

// ---------- เครื่องมือ make_tool ของ AI ----------
// อยู่ในทุกคำขอ จึงสั้น วิธีเขียนส่งให้เมื่อ AI เรียกครั้งแรก
export const MAKE_TOOL = { type: 'function', function: { name: 'make_tool',
  description: 'Build, read or change a small tool of the user\'s own that you can then call in every chat, such as their price rules, a rate lookup or their shop\'s API. Only when the user asks for a tool for you to use, not for a calculator, page or app they open themselves. First call it without code: it returns how to write one and the tools they have.',
  parameters: { type: 'object', properties: { code: { type: 'string', description: 'The complete module' }, id: { type: 'integer', description: 'Number of the tool to change, or to read when code is left out' } } } } };
export const HOWTO = `How to write a tool: one JavaScript module without imports, at most ${CODE_MAX} characters.

export const tool = {
  name: 'parcel_price',              // a-z 0-9 _ ; this is how you call it later
  title: 'ค่าส่งพัสดุ',                 // the user reads title and every about, so write them in the user's language
  about: 'คิดค่าส่งเป็นบาทจากน้ำหนักและปลายทาง ใช้ทุกครั้งที่ตอบเรื่องค่าส่ง', // what comes back and when to use it
  inputs: { kg: { type: 'number', about: 'น้ำหนัก (กก.)' }, zone: { type: 'string', about: 'ปลายทาง', options: ['กรุงเทพ', 'ต่างจังหวัด'] }, cod: { type: 'boolean', about: 'เก็บเงินปลายทาง', optional: true } },
  tests: [{ in: { kg: 1, zone: 'กรุงเทพ' }, out: { baht: 35 } }], // 1 to 5 real examples; leave out "out" when the answer changes over time
  // only when it needs them:
  hosts: ['api.example.com'],        // the only sites fetch can reach, at most 3, exact names
  writes: true,                      // it sends or changes something outside: the user is asked before every run
  keys: [{ name: 'SHOP_KEY', about: 'ตั้งค่าร้าน > API > คัดลอกคีย์' }], // about = where to find it. The user types the value in; you never see it
};
export async function run(input, { fetch, store }) { return { baht: 35 }; }

Rules
- input types: string, number, integer, boolean, list (of: 'string' or 'number').
- It runs alone in a closed box: no files, no page, no network except fetch to its hosts (https, ${REQS} requests, 1 MB each, no redirects, 20 seconds in all). Only GET unless writes is true.
- Where a key goes, write {{SHOP_KEY}} in the address, a header or the body; for a user name and password write the header as 'Basic {{SHOP_ID}}:{{SHOP_KEY}}' and it is encoded for you. Never put a real key in the code and never ask for one in the chat.
- store keeps small data of this tool between runs: await store.get(key), store.set(key, value), store.remove(key), store.all(prefix) which gives [{ key, value }].
- Return only what an answer needs, as plain data or text. Throw an Error with a clear sentence, in the user's language, when the input is wrong or nothing is found.
- Do not make up prices, rules or addresses. Ask the user for the numbers, or read the API's documentation with web_fetch first.
- The tests run before anything is saved. After that the user sees a card under your answer and turns the tool on; until then you cannot call it.`;
const listLine = t => `#${t.id} ${t.name} "${t.title}" (${t.status === 'on' ? 'on' : t.status === 'new' ? 'not turned on yet' : 'off'}): ${t.about}`;
export async function makeTool(env, u, cid, a, st) {
  const label = 'สร้างเครื่องมือ', bad = (m, l = label) => ({ result: 'Error: ' + m, ok: false, label: l });
  if (!toolsOn(env)) return bad('tools cannot be made right now');
  await ensureMine(env); const D = env.DB, id = Math.floor(+a.id) || 0, code = String(a.code || '').trim().replace(/^```[\w-]*\n/, '').replace(/\n```$/, '');
  if (!code && id) {
    const t = await oneTool(env, u.id, id); if (!t) return bad(`there is no tool #${id}`);
    return { ok: true, label: 'อ่านเครื่องมือ ' + t.title, result: `Tool ${listLine(t)}${t.last_error ? '\nLast error: ' + t.last_error : ''}\nTo change it call make_tool with id ${id} and the complete new code.\n\n${t.code}\n\n${st.howto ? '' : HOWTO}` };
  }
  if (!code) {
    st.howto = true; const rows = (await D.prepare(`${JOIN} AND v.ver=(SELECT CASE WHEN t.ver>0 THEN t.ver ELSE MAX(x.ver) END FROM user_tool_vers x WHERE x.tool_id=t.id) WHERE t.user_id=? ORDER BY t.id`).bind(u.id).all()).results;
    return { ok: true, label: 'ดูวิธีเขียนเครื่องมือ', result: `${HOWTO}\n\nTools the user has: ${rows.length ? '\n' + rows.map(listLine).join('\n') : 'none yet'}` };
  }
  if ((st.toolN = (st.toolN || 0) + 1) > TRY_MAX) return bad(`already tried ${TRY_MAX} times in this answer. Stop, and tell the user what does not work yet.`);
  if (await limited(env, 'mytoolmake:' + u.id, MAKE_DAY, DAY)) return bad(`at most ${MAKE_DAY} builds a day. Tell the user to go on tomorrow.`);
  let r; try { r = await build(env, u.id, code, { id, cid }); } catch (e) { return bad(e.message + '\nFix it and call make_tool again with the complete code.' + (st.howto ? '' : '\n\n' + HOWTO), 'ลองเครื่องมือแล้วยังไม่ผ่าน'); }
  const skip = r.tested.filter(t => t.state === 'skip'), okN = r.tested.length - skip.length;
  return { ok: true, label: 'ลองเครื่องมือ ' + r.spec.title, emit: `\n\n[[tool:${r.id}|${r.ver}|${r.spec.title}]]\n`,
    result: `Saved as tool #${r.id} version ${r.ver}, "${r.spec.title}". ${okN ? `${okN} of ${r.tested.length} tests ran and passed${r.tested.some(t => t.state === 'ok' && !('out' in t)) ? ':\n' + r.tested.filter(t => t.state === 'ok').map(t => JSON.stringify(t.in).slice(0, 200) + ' gives ' + t.got.slice(0, 300)).join('\n') : ''}.` : ''}${skip.length ? ` ${skip.length} not run: ${skip[0].why}.` : ''}\nA card for it is under your answer. ${r.spec.keys.length ? 'The user enters ' + r.spec.keys.map(k => k.name).join(', ') + ' there, then' : 'The user'} ${r.old?.ver ? 'switches to this version' : 'turns it on'} with one tap; you can call it from their next message on. Say in one or two sentences what it does${r.spec.writes ? ' and that they are asked before every run' : ''}. Do not repeat the code.` };
}
// AI (ผ่าน connCall) เรียกเครื่องมือที่เปิดอยู่
export async function runOwn(env, uid, name, args) {
  await ensureMine(env);
  const t = await env.DB.prepare(`${JOIN} AND v.ver=t.ver WHERE t.user_id=? AND t.name=? AND t.status='on'`).bind(uid, name).first();
  if (!t || !toolsOn(env)) throw userErr('This tool is turned off or was deleted');
  if (await limited(env, 'mytoolrun:' + uid, RUN_DAY, DAY)) throw userErr(`The user's own tools have run ${RUN_DAY} times today, which is the limit`);
  const r = await exec(env, uid, t.code, { spec: parse(t.spec, {}), keys: await keysOf(env, t), tool: t.id }, args);
  await env.DB.prepare('UPDATE user_tools SET runs=runs+1, last_run=?, last_error=? WHERE id=?').bind(Date.now(), r.ok ? null : r.error.slice(0, 300), t.id).run();
  if (!r.ok) throw userErr(`${r.error} (own tool #${t.id}; make_tool with id ${t.id} shows its code)`);
  return r.text;
}

// ---------- หน้าเครื่องมือของฉัน ----------
const view = (t, last, keys, perms) => {
  const s = parse(t.spec, { inputs: [], hosts: [], keys: [] });
  return { id: t.id, name: t.name, title: t.title, about: t.about, status: t.status, ver: t.ver, shown: t.v_ver, last, inputs: s.inputs, hosts: s.hosts, writes: !!s.writes, ask: !!s.writes && perms[t.name] !== 'allow',
    keys: s.keys.map(k => ({ ...k, set: !!keys[k.name]?.v && s.hosts.every(h => keys[k.name].hosts?.includes(h)) })), tested: parse(t.tested, []), runs: t.runs, last_run: t.last_run, error: t.last_error, chat_id: t.chat_id, created_at: t.created_at, updated_at: t.updated_at };
};
const permsOf = async (env, uid) => parse((await env.DB.prepare('SELECT perms_json FROM mcp_servers WHERE user_id=? AND url=?').bind(uid, OWN_URL).first())?.perms_json, {});
export async function toolsApi(req, env, u, path, M) {
  const D = env.DB, on = toolsOn(env); await ensureMine(env);
  if (['POST', 'PUT'].includes(M) && /^\/api\/tools(\/\d+(\/run)?)?$/.test(path) && u.role !== 'admin' && !(u.balance >= WALLET_MIN) && !((await planOf(env, u))?.price > 0)) return err('สร้างและลองเครื่องมือได้เมื่อมีแพลนหรือเงินใน Wallet', 402); // รันโค้ดบนเครื่องของเรา
  const body = async () => await req.json().catch(() => ({})) || {};
  const show = async (id, ver) => { const t = await oneTool(env, u.id, id, ver); if (!t) throw userErr('ไม่พบเครื่องมือนี้ อาจลบไปแล้ว', 404); return view(t, await lastVer(env, id), await keysOf(env, t), await permsOf(env, u.id)); };
  const byHand = async (code, id) => { // ลูกค้าเขียนหรือแก้โค้ดเอง: ผ่านการลองแล้วใช้เวอร์ชันนั้นเลย (ยังขาดคีย์ = รอใส่คีย์)
    if (await limited(env, 'mytoolmake:' + u.id, MAKE_DAY, DAY)) return err('วันนี้สร้างหรือแก้เครื่องมือครบแล้ว ลองใหม่พรุ่งนี้', 429);
    const r = await build(env, u.id, String(code || '').trim(), { id }), t = id ? await D.prepare('SELECT status FROM user_tools WHERE id=?').bind(id).first() : null;
    if (t?.status !== 'off') await useTool(env, u.id, r.id, r.ver).catch(e => { if (e.status !== 409) throw e; }); else await D.prepare('UPDATE user_tools SET ver=? WHERE id=?').bind(r.ver, id).run();
    return json(await show(r.id, r.ver));
  };
  if (path === '/api/tools') {
    if (M === 'GET') {
      const [rows, perms] = await Promise.all([D.prepare(`${JOIN} AND v.ver=(SELECT CASE WHEN t.ver>0 THEN t.ver ELSE MAX(x.ver) END FROM user_tool_vers x WHERE x.tool_id=t.id) WHERE t.user_id=? ORDER BY t.id DESC`).bind(u.id).all(), permsOf(env, u.id)]);
      const last = new Map((await D.prepare('SELECT tool_id, MAX(ver) v FROM user_tool_vers WHERE tool_id IN (SELECT id FROM user_tools WHERE user_id=?) GROUP BY tool_id').bind(u.id).all()).results.map(r => [r.tool_id, r.v]));
      return json({ on, max: TOOLS_MAX, tools: await Promise.all(rows.results.map(async t => view(t, last.get(t.id) || t.v_ver, await keysOf(env, t), perms))) });
    }
    if (M === 'POST') return on ? byHand((await body()).code, 0) : err('ตอนนี้สร้างเครื่องมือไม่ได้', 503);
    return null;
  }
  const r = path.match(/^\/api\/tools\/(\d+)(?:\/(use|run|keys|data))?$/); if (!r) return null;
  const id = +r[1], act = r[2] || '', t = await D.prepare('SELECT * FROM user_tools WHERE id=? AND user_id=?').bind(id, u.id).first(); if (!t) return err('ไม่พบเครื่องมือนี้ อาจลบไปแล้ว', 404);
  if (!act && M === 'GET') {
    const ver = +new URL(req.url).searchParams.get('v') || 0, x = await oneTool(env, u.id, id, ver); if (!x) return err('ไม่พบเวอร์ชันนี้', 404);
    const [vers, data] = await Promise.all([D.prepare('SELECT ver, title, created_at FROM user_tool_vers WHERE tool_id=? ORDER BY ver DESC').bind(id).all(), D.prepare('SELECT key, value, updated_at FROM user_tool_data WHERE tool_id=? ORDER BY key LIMIT ?').bind(id, DATA_KEYS).all()]);
    return json({ ...await show(id, ver), code: x.code, versions: vers.results, data: data.results.map(d => ({ ...d, value: parse(d.value, null) })) });
  }
  if (!act && M === 'PUT') return on ? byHand((await body()).code, id) : err('ตอนนี้แก้เครื่องมือไม่ได้', 503);
  if (!act && M === 'PATCH') { // {on} เปิดปิด · {ask} ถามก่อนทุกครั้งหรือไม่
    const b = await body();
    if (b.on === true) await useTool(env, u.id, id, t.ver || 0);
    if (b.on === false) { await D.prepare("UPDATE user_tools SET status='off', ver=CASE WHEN ver=0 THEN (SELECT MAX(ver) FROM user_tool_vers WHERE tool_id=?1) ELSE ver END, updated_at=?2 WHERE id=?1").bind(id, Date.now()).run(); await syncRow(env, u.id); }
    if (typeof b.ask === 'boolean') await setPerm(env, u.id, t.name, b.ask ? 'ask' : 'allow');
    return json(await show(id));
  }
  if (!act && M === 'DELETE') {
    await D.batch([D.prepare('DELETE FROM user_tool_data WHERE tool_id=?').bind(id), D.prepare('DELETE FROM user_tool_vers WHERE tool_id=?').bind(id), D.prepare('DELETE FROM user_tools WHERE id=?').bind(id)]);
    await syncRow(env, u.id); return json({ ok: true });
  }
  if (act === 'use' && M === 'POST') { const ver = Math.floor(+(await body()).ver) || 0; await useTool(env, u.id, id, ver); return json(await show(id)); }
  if (act === 'keys' && M === 'PUT') { // คีย์จากฟอร์มในการ์ด: เก็บแบบเข้ารหัส ผูกกับโดเมนของเวอร์ชันที่ลูกค้ากำลังดู แล้วลองทันที
    const b = await body(), x = await oneTool(env, u.id, id, Math.floor(+b.ver) || 0); if (!x) return err('ไม่พบเวอร์ชันนี้', 404);
    const s = parse(x.spec, {}), have = await keysOf(env, t);
    for (const k of s.keys) if (Object.hasOwn(b.keys || {}, k.name)) { const v = String(b.keys[k.name] ?? '').trim(); if (/[\r\n]/.test(v) || v.length > 1000) return err('คีย์ยาวเกินไปหรือมีหลายบรรทัด'); if (v) have[k.name] = { v, hosts: s.hosts }; else delete have[k.name]; }
    const enc = Object.keys(have).length ? await seal(env, JSON.stringify(have)) : null;
    await D.prepare('UPDATE user_tools SET keys_enc=? WHERE id=?').bind(enc, id).run();
    if (on && s.keys.every(k => have[k.name]?.v) && !await limited(env, 'mytoolmake:' + u.id, MAKE_DAY, DAY)) await D.prepare('UPDATE user_tool_vers SET tested=? WHERE tool_id=? AND ver=?').bind(JSON.stringify((await runTests(env, u.id, x.code, s, have)).map(({ logs, ...q }) => q)), id, x.v_ver).run();
    return json(await show(id, x.v_ver));
  }
  if (act === 'run' && M === 'POST') { // ลูกค้ากดลองเอง: ทำจริงทุกอย่าง
    if (!on) return err('ตอนนี้ลองเครื่องมือไม่ได้', 503);
    if (await limited(env, 'mytoolrun:' + u.id, RUN_DAY, DAY)) return err('วันนี้เรียกเครื่องมือครบแล้ว ลองใหม่พรุ่งนี้', 429);
    const b = await body(), x = await oneTool(env, u.id, id, Math.floor(+b.ver) || 0); if (!x) return err('ไม่พบเวอร์ชันนี้', 404);
    const q = await exec(env, u.id, x.code, { spec: parse(x.spec, {}), keys: await keysOf(env, t), tool: id }, b.input || {});
    return json({ ok: q.ok, text: q.text, error: q.error, logs: q.logs, ms: q.ms, reqs: q.reqs });
  }
  if (act === 'data' && M === 'DELETE') { const k = (await body()).key; await (k != null ? D.prepare('DELETE FROM user_tool_data WHERE tool_id=? AND key=?').bind(id, String(k)) : D.prepare('DELETE FROM user_tool_data WHERE tool_id=?').bind(id)).run(); return json({ ok: true }); }
  return null;
}
