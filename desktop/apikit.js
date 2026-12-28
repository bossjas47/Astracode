// คัดลอกจาก astracode/src/apikit.js (แอปคอมและเครื่องคลาวด์ใช้ CommonJS): แก้ที่ไฟล์นั้นแล้วสร้างใหม่ เทสต์ใน test/shared.test.js บอกคำสั่ง
// ส่วนกลางของเครื่องมือ try_api (ไม่ import อะไร): ยิงทีละคำขอ ตรวจคำตอบ สรุปเป็นข้อความ และเขียนเป็นไฟล์เทสต์
// เว็บใช้ผ่าน tryapi.js (รันในกล่องปิด) · แอปคอมและ Kyber Cloud ใช้สำเนา desktop/apikit.js (ยิงเซิร์ฟเวอร์จริงในเครื่อง)
const API_REQS = 25;
const cut = (s, n) => (String(s).length > n ? String(s).slice(0, n) + ' …' : String(s));
/** คำขอที่โมเดลส่งมา → รูปเดียวกันทุกตัว */
function reqsOf(list) {
  if (list && typeof list === 'object' && !Array.isArray(list) && !list.path && !list.url) list = Object.entries(list).filter(([k, v]) => /^\s*(?:[A-Za-z]+\s+)?\/\S*\s*$/.test(k) && v && typeof v === 'object').map(([k, v]) => ({ method: /^\s*([A-Za-z]+)\s/.exec(k)?.[1], ...v, path: v.path || v.url || k })); // โมเดลส่งมาเป็น {"POST /x": {...}}
  return (Array.isArray(list) ? list : list && typeof list === 'object' ? [list] : []).filter(r => r && typeof r === 'object').slice(0, API_REQS).map(r => {
    const m = /^\s*([A-Za-z]+)\s+(\S+)\s*$/.exec(String(r.path || r.url || '')), e = r.expect && typeof r.expect === 'object' ? r.expect : typeof r.expect === 'number' ? { status: r.expect } : {};
    return { method: String((m && m[1]) || r.method || (r.body != null ? 'POST' : 'GET')).toUpperCase(), path: '/' + String((m && m[2]) || r.path || r.url || '/').replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, ''), headers: r.headers && typeof r.headers === 'object' ? r.headers : {}, body: r.body ?? null, expect: { status: e.status ?? null, has: (Array.isArray(e.has) ? e.has : e.has != null ? [e.has] : []).map(String), json: e.json ?? null }, keep: r.keep && typeof r.keep === 'object' ? r.keep : null, name: r.name ? cut(r.name, 80) : '' };
  });
}
const dig = (o, p) => String(p).replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean).reduce((x, k) => (x == null ? undefined : x[k]), o);
/** want อยู่ใน got ครบไหม (ช่องที่เกินมาไม่นับว่าผิด) → '' หรือจุดที่ไม่ตรง */
function misses(want, got, at = '') {
  if (want && typeof want === 'object') {
    if (Array.isArray(want)) { if (!Array.isArray(got)) return `${at || 'answer'} should be a list`; for (let i = 0; i < want.length; i++) { const m = misses(want[i], got[i], `${at}[${i}]`); if (m) return m; } return ''; }
    if (!got || typeof got !== 'object') return `${at || 'answer'} should be an object, it is ${got === undefined ? 'missing' : cut(JSON.stringify(got), 60)}`; for (const k of Object.keys(want)) { const m = misses(want[k], got[k], at ? at + '.' + k : k); if (m) return m; } return '';
  }
  return Object.is(want, got) ? '' : `${at || 'answer'} should be ${JSON.stringify(want)}, it is ${got === undefined ? 'missing' : cut(JSON.stringify(got), 80)}`;
}
const okStatus = (want, s) => (want == null ? s < 400 : (Array.isArray(want) ? want : [want]).some(w => (typeof w === 'string' && /^\dxx$/i.test(w) ? String(s)[0] === w[0] : +w === s)));
/** {{ชื่อ}} = ค่าที่เก็บจากคำตอบก่อนหน้า (keep) */
const put = (v, mem) => (typeof v === 'string' ? (/^\{\{\s*[\w.-]+\s*\}\}$/.test(v) && mem[v.replace(/[{}\s]/g, '')] !== undefined ? mem[v.replace(/[{}\s]/g, '')] : v.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (x, k) => mem[k] ?? x)) : Array.isArray(v) ? v.map(x => put(x, mem)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, put(x, mem)])) : v);
/** ยิงทีละคำขอตามลำดับ · send({ method, path, headers, body }) → { status, type, text, ms, cookies, err } */
async function runReqs(list, send, { probe = false, until = Infinity, mem = {}, jar = new Map() } = {}) {
  const out = [];
  for (const r0 of list) {
    if (Date.now() > until) { out.push({ r: r0, skip: true }); continue; }
    const r = put(r0, mem), h = Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k.toLowerCase(), String(v)])); let body = null; if (r.body != null && !/^(?:GET|HEAD)$/.test(r.method)) { body = typeof r.body === 'string' ? r.body : JSON.stringify(r.body); h['content-type'] ||= typeof r.body === 'string' && !/^\s*[[{]/.test(r.body) ? 'text/plain' : 'application/json'; }
    if (jar.size && !h.cookie) h.cookie = [...jar].map(([k, v]) => k + '=' + v).join('; '); const a = await send({ method: r.method, path: r.path, headers: h, body }); for (const c of a.cookies || []) { const m = /^\s*([^=;\s]+)=([^;]*)/.exec(c); if (m) { if (/max-age=0|expires=thu, 01 jan 1970/i.test(c)) jar.delete(m[1]); else jar.set(m[1], m[2]); } }
    let json; try { json = JSON.parse(a.text); } catch { json = undefined; } const bad = []; if (a.err) bad.push(a.err); else { if (!okStatus(r.expect.status, a.status)) bad.push(`status ${a.status}, expected ${r.expect.status == null ? 'below 400' : [].concat(r.expect.status).join(' or ')}`); for (const t of r.expect.has) if (!a.text.includes(t)) bad.push(`the answer has no "${cut(t, 60)}"`); if (r.expect.json != null) { const m = json === undefined ? 'the answer is not JSON' : misses(r.expect.json, json); if (m) bad.push(m); } if (json === undefined && /json/i.test(a.type) && a.text) bad.push('content-type says JSON, the body is not valid JSON'); }
    if (r.keep) for (const [k, p] of Object.entries(r.keep)) { const v = dig(json, p); if (v === undefined) bad.push(`nothing at "${p}" to keep as ${k}`); else mem[k] = v; } out.push({ r, a, bad });
  }
  const odd = []; if (probe) for (const { r, a } of out.filter(x => x.a && !x.a.err && x.a.status < 400 && /^(?:POST|PUT|PATCH)$/.test(x.r.method) && x.r.body && typeof x.r.body === 'object').slice(0, 4)) for (const [what, b] of [['an empty object', '{}'], ['broken JSON', '{"a":']]) { if (Date.now() > until) break; const h = { ...Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k.toLowerCase(), String(v)])), 'content-type': 'application/json' }; if (jar.size) h.cookie ||= [...jar].map(([k, v]) => k + '=' + v).join('; '); const x = await send({ method: r.method, path: r.path, headers: h, body: b }); if (x.err || x.status >= 500) odd.push(`${r.method} ${r.path} with ${what}: ${x.err || 'status ' + x.status}. Answer 400 with a clear message`); else if (x.status < 300 && what !== 'an empty object') odd.push(`${r.method} ${r.path} with ${what}: status ${x.status}. It should be refused (400)`); else if (x.status < 300 && a.status < 300) odd.push(`${r.method} ${r.path} with ${what}: status ${x.status}. Is that meant? Required fields are not checked`); }
  return { out, odd, mem, jar };
}
/** สรุปให้โมเดลอ่าน */
function apiText({ out, odd }, { how = '', logs = '' } = {}) {
  const ran = out.filter(x => !x.skip), bad = ran.filter(x => x.bad.length).length;
  return [`${ran.length - bad} of ${ran.length} requests answered as expected${how ? ` (${how})` : ''}.`, out.map((x, i) => (x.skip ? `${i + 1}. ${x.r.method} ${x.r.path}: not sent (out of time)` : `${i + 1}. ${x.bad.length ? 'WRONG' : 'ok'}: ${x.r.method} ${x.r.path}${x.r.name ? ` (${x.r.name})` : ''} -> ${x.a.err ? 'no answer' : `${x.a.status}, ${x.a.ms} ms${x.a.ms > 1500 ? ' (slow)' : ''}`}${x.bad.map(b => '\n   ' + b).join('')}${x.a.text ? '\n   ' + cut(x.a.text.replace(/\s+/g, ' '), x.bad.length ? 700 : 260) : ''}`)).join('\n'), odd.length && `Bad input was tried too:\n${odd.map(x => '- ' + x).join('\n')}`, logs && `Output of the server:\n${cut(logs.trim(), 2500)}`].filter(Boolean).join('\n\n');
}
/** ไฟล์เทสต์ที่รันซ้ำได้ด้วย node --test · start = คำสั่งเปิดเซิร์ฟเวอร์ (ไม่มี = ต้องเปิดไว้ก่อน) */
function apiTest(list, { start = '', port = 3000 } = {}) {
  const J = v => JSON.stringify(v), t = list.map(r => { const o = { ...(r.name && { name: r.name }), method: r.method, path: r.path, ...(Object.keys(r.headers).length && { headers: r.headers }), ...(r.body != null && { body: r.body }), expect: Object.fromEntries(Object.entries(r.expect).filter(([k, v]) => (k === 'has' ? v.length : v != null))), ...(r.keep && { keep: r.keep }) }; return '  ' + J(o) + ','; }).join('\n');
  return `// API tests made by Kyber. Run: node --test ${start ? '(the server is started by this file)' : `(start the server first; BASE_URL=http://localhost:${port} is the default)`}
import { test${start ? ', before, after' : ''} } from 'node:test';
import assert from 'node:assert/strict';
${start ? "import { spawn } from 'node:child_process';\n" : ''}
const BASE = process.env.BASE_URL || 'http://localhost:${port}';
// {{name}} is a value kept from an earlier answer (keep: { name: 'path.in.json' })
const REQUESTS = [
${t}
];
${start ? `let server;
before(async () => {
  if (process.env.BASE_URL) return;
  server = spawn(${J(start)}, { shell: true, stdio: 'ignore', detached: process.platform !== 'win32', env: { ...process.env, PORT: '${port}' } });
  for (let i = 0; i < 120; i++) { try { await fetch(BASE); return; } catch { await new Promise(r => setTimeout(r, 250)); } }
  throw new Error('The server did not start: ' + ${J(start)});
});
after(() => { if (!server) return; try { if (process.platform === 'win32') spawn('taskkill', ['/pid', String(server.pid), '/T', '/F']); else process.kill(-server.pid); } catch { /* stopped already */ } });
` : ''}
const kept = {}, cookies = new Map();
const fill = v => typeof v === 'string' ? (/^\\{\\{[\\w.-]+\\}\\}$/.test(v) ? kept[v.slice(2, -2)] ?? v : v.replace(/\\{\\{([\\w.-]+)\\}\\}/g, (x, k) => kept[k] ?? x)) : Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)])) : v;
const has = (want, got, at) => { if (want && typeof want === 'object') { assert.ok(got && typeof got === 'object', at + ' is missing'); for (const k of Object.keys(want)) has(want[k], got[k], at + '.' + k); } else assert.deepEqual(got, want, at); };

for (const r0 of REQUESTS) test(r0.name || r0.method + ' ' + r0.path, async () => {
  const r = fill(r0), text = r.body == null ? undefined : typeof r.body === 'string' ? r.body : JSON.stringify(r.body);
  const res = await fetch(BASE + r.path, { method: r.method, body: text, headers: { ...(text && { 'content-type': 'application/json' }), ...(cookies.size && { cookie: [...cookies].map(c => c.join('=')).join('; ') }), ...r.headers } });
  for (const c of res.headers.getSetCookie()) { const m = /^([^=;]+)=([^;]*)/.exec(c); if (m) cookies.set(m[1], m[2]); }
  const body = await res.text(), e = r.expect;
  if (e.status == null) assert.ok(res.status < 400, 'status ' + res.status + ': ' + body.slice(0, 300)); else assert.ok([].concat(e.status).some(s => String(s) === String(res.status) || (/^\\dxx$/i.test(s) && String(s)[0] === String(res.status)[0])), 'status ' + res.status + ', expected ' + e.status + ': ' + body.slice(0, 300));
  for (const t of e.has || []) assert.ok(body.includes(t), 'the answer has no "' + t + '": ' + body.slice(0, 300));
  const json = e.json != null || r.keep ? JSON.parse(body) : null; if (e.json != null) has(e.json, json, 'answer');
  for (const [k, p] of Object.entries(r.keep || {})) kept[k] = p.replace(/\\[(\\d+)\\]/g, '.$1').split('.').filter(Boolean).reduce((x, y) => x?.[y], json);
});
`;
}
/** พาธของไฟล์เทสต์ที่จะเขียน */
const testPath = p => { const s = String(p === true || p == null ? '' : p).replace(/^\.?\/+/, '').replace(/\.\.\//g, ''); return !s ? 'tests/api.test.mjs' : /\.(?:test|spec)\.[cm]?js$/.test(s) ? s.replace(/\.c?js$/, x => (x === '.js' ? '.mjs' : x)) : s.replace(/\.\w+$/, '') + '.test.mjs'; };
module.exports = { API_REQS, reqsOf, dig, misses, okStatus, put, runReqs, apiText, apiTest, testPath };
