// เครื่องมือ API ที่ต้องใช้เซิร์ฟเวอร์ในเครื่อง · api_docs: อ่านเส้นทางจากโค้ด เปิดเซิร์ฟเวอร์ของโปรเจกต์ เรียกจริง แล้วเขียนคู่มือ (ส่วนกลางอยู่ใน apidocs.js)
// webhook_box: กล่องรับอยู่ที่ Kyber (src/webhookbox.js ของเว็บ) ส่วนนี้เอาคำขอที่กล่องรับไว้มายิงเข้าเซิร์ฟเวอร์ในเครื่องซ้ำ ทุกหัวและทุกไบต์เหมือนที่มาจริง
const { reqsOf } = require('./apikit'), { callAll, docFiles, docLang, docsText, homeOf, planOf, routesOf, writeDocs } = require('./apidocs'), W = require('./worktools');
const HERE = /^(?:localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/, cut = (s, n) => (String(s).length > n ? String(s).slice(0, n) + '…' : String(s));
const localUrl = u => { let x; try { x = new URL(/^:?\d+(?:\/|$)/.test(u) ? 'http://localhost:' + u.replace(/^:/, '') : /^localhost\b/i.test(u) ? 'http://' + u : u); } catch { return null; } return HERE.test(x.hostname) && x.protocol === 'http:' ? x : null; };
const ask = base => async o => { const t = Date.now(); try { const r = await fetch(base + o.path, { method: o.method, headers: o.headers, body: o.body ?? undefined, redirect: 'manual', signal: AbortSignal.timeout(20e3) }), x = await r.text(); return { status: r.status, type: r.headers.get('content-type') || '', text: x.slice(0, 200000), ms: Date.now() - t, cookies: r.headers.getSetCookie?.() || [] }; } catch (e) { return { err: e.name === 'TimeoutError' ? 'no answer after 20 seconds' : 'no answer: ' + (e.cause?.code || e.message) }; } };

// ---------- คู่มือ API ----------
async function docsPlan(ws, a) {
  const files = await W.projectFiles(ws), only = String(a.only || '').trim(), routes = routesOf(files).filter(r => !only || r.path.startsWith('/' + only.replace(/^\/+/, ''))); if (!routes.length) return { error: `no route was found in the code${only ? ` under ${only}` : ''}. Routes are read from Express, Hono, Fastify, Koa, NestJS, Next.js, Workers, FastAPI, Flask, Django, Go and Laravel.` };
  let base = '', start = ''; if (a.url) { const u = localUrl(String(a.url)); if (!u) return { error: 'url must be a server on this computer, e.g. http://localhost:3000' }; base = u.origin; } else { start = String(a.start || '').trim() || W.startOf(files); if (!start) return { error: 'no command that starts the server was found. Pass start, e.g. "node server.js" (it gets the port in PORT), or url of a server that already runs here.' }; }
  const writes = a.writes === true; return { files, routes, base, start, writes, say: [start || `เรียก API ที่ ${base}`, ...(writes ? ['เรียกเส้นทางที่เพิ่ม แก้ และลบข้อมูลด้วย (ลงฐานข้อมูลที่เซิร์ฟเวอร์นี้ต่ออยู่ · แก้และลบเฉพาะรายการที่สร้างขึ้นตอนนี้)'] : [])] };
}
async function apiDocs(ws, a, p) {
  let srv = null, { base } = p; const plan = planOf(p.routes, p.files, { writes: p.writes, own: true }), own = reqsOf(a.requests).filter(q => p.writes || q.method === 'GET' || /(?:login|sign-?in|token|auth)\b/i.test(q.path)); let r, at = base, logs = '';
  try {
    if (!base) { const o = await W.openServer(ws, p.start, a); srv = o.srv; if (o.error) return o.error; ({ base } = o); at = base; }
    r = await callAll(plan, o => ask(at)(o), { headers: a.headers && typeof a.headers === 'object' ? a.headers : {}, own, until: Date.now() + 150e3, again: srv ? async () => { const o = srv, n = await W.openServer(ws, p.start, a.port ? { ...a, port: 0 } : a); logs += o.log.t.slice(-1500); await o.stop().catch(() => {}); if (n.error) { await n.srv?.stop(); return false; } srv = n.srv; at = n.base; return true; } : null }); if (srv) await new Promise(ok => setTimeout(ok, 200));
  } finally { await srv?.stop(); }
  const first = r.out[0]?.a; if (r.out.length && r.out.every(x => x.a?.err && x.a.err === first?.err)) return `Error: ${first.err}${srv ? ` (${srv.line})\n${srv.log.t.trim().slice(-2000)}` : ''}`; if (!r.out.length && !p.writes) return `Error: none of the ${p.routes.length} routes only reads, so nothing was called. Ask the user whether requests that change data may be sent to the database this server uses, then pass writes: true.`;
  const d = writeDocs(p.routes, plan, r.out, { title: cut(a.title || '', 120), lang: docLang(a), about: a.about && typeof a.about === 'object' ? a.about : {}, base: String(a.base_url || '').trim().replace(/\/+$/, '') || (srv && homeOf(p.files)) || base, mask: true }), done = [], bad = [];
  for (const f of docFiles(a, d, x => p.files.get(x))) { const w = await ws.call('write_file', { path: f.path, content: f.text }); if (/^Error/.test(typeof w === 'string' ? w : '')) bad.push(w); else done.push(f.path); } if (bad.length) return bad.join('\n');
  return docsText(p.routes, plan, d, { how: srv ? `started with ${srv.line}, stopped again` : base, files: done, logs: srv ? logs + srv.log.t.slice(-3000) : '' }) + (plan.left.some(x => x.why === 'it changes data') ? '\n\nRoutes that change data were left out because this is the real server of the project. writes: true calls them too: it adds entries to the database the server uses, and changes or deletes only those. Ask the user first when that database holds anything that matters.' : '') + '\n\nNames, addresses, phone numbers and ID numbers in the answers were replaced by examples. Look through the file once before it is passed on: other private data can be in free text.';
}

// ---------- กล่องรับ webhook ----------
const DROP = /^(?:host|content-length|connection|accept-encoding|transfer-encoding|expect|keep-alive|upgrade|te|trailer|proxy-.*|cf-.*|x-real-ip)$/i;
/** จะยิงเข้าเครื่องนี้ไหม → { local, base, start, path } */
async function hookPlan(ws, a) {
  const act = String(a.action || ''), to = String(a.to || '').trim(); if (act !== 'replay' && !(act === 'wait' && (to || a.path || a.start))) return { local: false, say: [] }; const path = '/' + String(a.path || (/^\//.test(to) ? to : '')).replace(/^\/+/, '');
  if (to && !/^\//.test(to)) { const u = localUrl(to); if (!u) return /^https?:\/\//i.test(to) ? { local: false, say: [] } : { error: 'to must be an address, e.g. http://localhost:3000/webhook' }; return { local: true, base: u.origin, path: a.path ? path : u.pathname === '/' ? '' : u.pathname + u.search, say: [`ส่ง webhook ซ้ำเข้า ${u.host}`] }; }
  const start = String(a.start || '').trim() || W.startOf(await W.projectFiles(ws)); return start ? { local: true, start, path: path === '/' ? '' : path, say: [start] } : { error: 'no command that starts the server was found. Pass to with the address of the running server, e.g. http://localhost:3000/webhook, or start.' };
}
async function webhookBox(ws, a, p) {
  if (!p.local) return W.kyberTool(ws, 'webhook_box', a, {}); const far = async x => { const r = await W.kyberTool(ws, 'webhook_box', x, {}); return typeof r === 'string' ? r : r.text; };const pass = { ...(a.box && { box: a.box }) }; let num = a.request, note = '';
  if (a.action === 'wait') { note = await far({ ...pass, action: 'wait', ...(a.after && { after: a.after }), ...(a.seconds && { seconds: a.seconds }) }); num = +(/\bRequest (\d+): [A-Z]+ /.exec(note) || [])[1]; if (!num) return note; note = note.replace(/\n\nTo send it to the code you write:[^\n]*$/, '') + '\n\n'; }
  const raw = await far({ ...pass, action: 'raw', ...(num && { request: num }) }); let x; try { x = JSON.parse(raw); } catch { return note + (/^Error/.test(raw) ? raw : 'Error: ' + cut(raw, 500)); }
  const headers = Object.fromEntries(Object.entries(x.headers || {}).filter(([k]) => !DROP.test(k))), body = /^(?:GET|HEAD)$/.test(x.method) ? undefined : x.bin ? Buffer.from(x.body, 'base64') : x.body; let srv = null, { base } = p, path = p.path || x.path || '/';
  if (path === '/' && !p.path) { const hook = routesOf(await W.projectFiles(ws)).filter(r => r.method === x.method && /hook|callback|line|stripe|omise|event|notify/i.test(r.path)); if (hook.length === 1) path = hook[0].path; }
  try {
    if (!base) { const o = await W.openServer(ws, p.start, a); srv = o.srv; if (o.error) return note + o.error; ({ base } = o); }
    const r = await ask(base)({ method: x.method, path, headers, body }); if (srv) await new Promise(ok => setTimeout(ok, 400)); // งานที่ทำต่อหลังตอบแล้วเขียนบันทึกช้ากว่าคำตอบ
    return `${note}Request ${x.id} was sent again to ${base}${path}: ${r.err || `answer ${r.status}, ${r.ms} ms`}${r.text ? `\n${cut(r.text, 1500)}` : ''}${srv?.log.t.trim() ? `\n\nOutput of the server (${srv.line}):\n${srv.log.t.trim().slice(-2500)}` : ''}${r.status === 401 || r.status === 403 ? '\n\nIt was refused. The body and headers are exactly as they came, so a right signature check passes: compare which secret and which bytes the code uses (the raw body, before it is parsed).' : r.status === 404 ? '\n\nThe server does not know this path. Give path with the route of the webhook.' : ''}`;
  } finally { await srv?.stop(); }
}
module.exports = { docsPlan, apiDocs, hookPlan, webhookBox };
