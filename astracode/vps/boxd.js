// Kyber Box: ตัวจัดการเครื่องบน VPS ของเราเอง (แทน Cloudflare Container สำหรับ Kyber Harness)
// Worker (Durable Object AgentBox) ส่งคำขอมาที่ /b/<box>/<path> พร้อม x-box-token + x-box-user
// → เปิด container ของงานนั้นจาก image kyber-box (ตัวเดียวกับบนคลาวด์) ถ้ายังไม่เปิด แล้วส่งต่อคำขอเข้าไป
// ไฟล์อยู่ถาวรบนดิสก์: /srv/kyber/data/u<user>/tasks/<box> = โฟลเดอร์งาน (/work) · /srv/kyber/data/u<user>/drive = ไดรฟ์ส่วนตัว (/drive) ใช้ได้ทุกงาน
// ว่างเกิน IDLE_MIN นาทีและไม่มีงานรัน = ปิด container (ไฟล์ยังอยู่) · ไม่มี dependency (คุย Docker ผ่าน unix socket)
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const { execFile } = require('child_process');

const TOKEN = process.env.BOX_TOKEN || '';
const PORT = +process.env.PORT || 8787;
const DATA = process.env.DATA || '/srv/kyber/data';
const IMAGE = process.env.IMAGE || 'kyber-box:latest';
const CAP = +process.env.CAP || 8; // container ที่เปิดพร้อมกันได้ (16GB: Chromium ~1-2GB ต่อเครื่อง)
const MEM = +process.env.MEM_GB || 4, CPUS = +process.env.CPUS || 2;
const IDLE_MIN = +process.env.IDLE_MIN || 20;
const QUOTA_GB = +process.env.QUOTA_GB || 10; // พื้นที่ต่อผู้ใช้ (งาน + ไดรฟ์)
const NET = process.env.NET || 'kyber-net';
const RUNTIME = process.env.RUNTIME || ''; // 'runsc' = gVisor: root ในเครื่องงานแตะ kernel ของ VPS ตรง ๆ ไม่ได้ (install.sh GVISOR=1)
const LAYER_GB = +process.env.LAYER_GB || 5; // ไฟล์ที่เขียนนอก /work และ /drive (apt, pip, /tmp) ต่อเครื่อง

// ---------- Docker Engine API ผ่าน /var/run/docker.sock ----------
function docker(method, p, body) {
  return new Promise((ok, no) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request({ socketPath: '/var/run/docker.sock', path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {} }, res => {
      const ch = []; res.on('data', d => ch.push(d)); res.on('end', () => { const t = Buffer.concat(ch).toString(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { j = t; } res.statusCode < 300 ? ok(j) : no(Object.assign(new Error(`docker ${res.statusCode}: ${(j && j.message) || t}`.slice(0, 300)), { code: res.statusCode })); });
    });
    req.on('error', no); if (data) req.write(data); req.end();
  });
}

const BOX_RE = /^[a-z0-9][a-z0-9-]{0,62}$/, USER_RE = /^\d{1,12}$/;
const cname = box => 'kb-' + box;
const last = new Map(); // box → เวลาที่มีคำขอล่าสุด
const starting = new Map(); // box → Promise ของการเปิดเครื่อง (กันเปิดซ้อน)

const quotaSeen = new Map(); // user → { t, over } · du ทั้งโฟลเดอร์ช้า: ตรวจซ้ำไม่เกินนาทีละครั้งต่อผู้ใช้
async function overQuota(user) {
  const c = quotaSeen.get(user); if (c && Date.now() - c.t < 60e3) return c.over;
  const over = await du(`${DATA}/u${user}`) > QUOTA_GB * 1e9; quotaSeen.set(user, { t: Date.now(), over }); return over;
}
const du = dir => new Promise(ok => execFile('du', ['-sb', dir], { timeout: 20000 }, (e, out) => ok(e ? 0 : +String(out).split(/\s/)[0] || 0)));

async function portOf(name) {
  const c = await docker('GET', `/containers/${name}/json`).catch(e => { if (e.code === 404) return null; throw e; });
  if (!c) return null;
  if (!c.State.Running) { await docker('POST', `/containers/${name}/start`).catch(() => {}); return portOf2(name); }
  return hostPort(c);
}
const hostPort = c => +(c.NetworkSettings.Ports?.['8080/tcp']?.[0]?.HostPort || 0) || null;
async function portOf2(name) { for (let i = 0; i < 20; i++) { const c = await docker('GET', `/containers/${name}/json`); const p = hostPort(c); if (c.State.Running && p) return p; await new Promise(r => setTimeout(r, 250)); } throw new Error('container ไม่ยอมเปิด'); }

async function running(size) { return (await docker('GET', `/containers/json?${size ? 'size=1&' : ''}filters=` + encodeURIComponent(JSON.stringify({ label: ['kyber.box=1'] })))) || []; }

async function ensure(box, user) {
  const name = cname(box), have = await portOf(name);
  if (have) return have;
  if ((await running()).length >= CAP) throw Object.assign(new Error('เครื่องเต็ม'), { status: 503 });
  const home = `${DATA}/u${user}`, work = `${home}/tasks/${box}`, drive = `${home}/drive`;
  fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(drive, { recursive: true });
  quotaSeen.delete(user); if (await overQuota(user)) throw Object.assign(new Error(`พื้นที่ของผู้ใช้นี้เต็ม (เกิน ${QUOTA_GB}GB) ลบไฟล์ในไดรฟ์หรืองานเก่าก่อน`), { status: 507 });
  await docker('POST', `/containers/create?name=${name}`, {
    Image: IMAGE, Env: ['WORK=/work', 'DRIVE=/drive', 'KEEP_WORK=1'], Labels: { 'kyber.box': '1', 'kyber.user': String(user) },
    ExposedPorts: { '8080/tcp': {} },
    HostConfig: {
      Binds: [`${work}:/work`, `${drive}:/drive`], PortBindings: { '8080/tcp': [{ HostIp: '127.0.0.1', HostPort: '' }] },
      Memory: MEM * 2 ** 30, MemorySwap: MEM * 2 ** 30, NanoCpus: CPUS * 1e9, PidsLimit: 2048, ShmSize: 512 * 2 ** 20,
      NetworkMode: NET, ...(RUNTIME ? { Runtime: RUNTIME } : {}), SecurityOpt: ['no-new-privileges'], CapDrop: ['NET_RAW', 'MKNOD', 'AUDIT_WRITE'], RestartPolicy: { Name: 'no' },
      LogConfig: { Type: 'json-file', Config: { 'max-size': '5m', 'max-file': '1' } },
    },
  });
  await docker('POST', `/containers/${name}/start`);
  return portOf2(name);
}

async function destroy(box) { const name = cname(box); await docker('POST', `/containers/${name}/stop?t=5`).catch(() => {}); await docker('DELETE', `/containers/${name}?force=true`).catch(() => {}); last.delete(box); }

// ส่งต่อคำขอเข้า container (รอโปรแกรมในเครื่องพร้อม ~20 วินาที เหมือนฝั่งคลาวด์)
async function forward(port, p, req, res) {
  const chunks = []; for await (const d of req) chunks.push(d); const body = Buffer.concat(chunks);
  let lastErr;
  for (let i = 0; i < 40; i++) {
    try {
      await new Promise((ok, no) => {
        const up = http.request({ host: '127.0.0.1', port, path: p, method: req.method, headers: { 'content-type': req.headers['content-type'] || 'application/json', 'content-length': body.length } }, r => {
          const h = {}; for (const k of ['content-type', 'x-url', 'x-cursors', 'cache-control']) if (r.headers[k]) h[k] = r.headers[k];
          res.writeHead(r.statusCode, h); r.pipe(res); r.on('end', ok); r.on('error', no);
        });
        up.on('error', no); up.setTimeout(10 * 60e3, () => up.destroy(new Error('timeout'))); up.end(body);
      });
      return;
    } catch (e) { lastErr = e; if (res.headersSent) return; await new Promise(r => setTimeout(r, 500)); }
  }
  throw lastErr;
}

const send = (res, code, d) => { if (res.headersSent) return res.end(); res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(d)); };
const authed = req => { const t = String(req.headers['x-box-token'] || ''); return TOKEN.length >= 32 && t.length === TOKEN.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(TOKEN)); };

const server = http.createServer(async (req, res) => {
  try {
    if (!authed(req)) return send(res, 401, { error: 'unauthorized' });
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/health') { const n = (await running()).length; return send(res, 200, { ok: true, running: n, cap: CAP, free: Math.max(0, CAP - n) }); }
    const m = /^\/b\/([^/]+)(\/.*)$/.exec(u.pathname); if (!m) return send(res, 404, { error: 'not found' });
    const box = decodeURIComponent(m[1]), rest = m[2], user = String(req.headers['x-box-user'] || '');
    if (!BOX_RE.test(box)) return send(res, 400, { error: 'bad box' });
    if (rest === '/_destroy') { await destroy(box); return send(res, 200, { ok: true }); }
    if (!USER_RE.test(user)) return send(res, 400, { error: 'bad user' });
    if (rest === '/_purge') { await destroy(box); fs.rmSync(`${DATA}/u${user}/tasks/${box}`, { recursive: true, force: true }); quotaSeen.delete(user); return send(res, 200, { ok: true }); } // ลบงาน: ไฟล์งานบนดิสก์ไปด้วย (ไดรฟ์ส่วนตัวยังอยู่)
    if (starting.has(box) || last.has(box)) { if (await overQuota(user)) { await destroy(box); return send(res, 507, { error: `พื้นที่ของผู้ใช้นี้เต็ม (เกิน ${QUOTA_GB}GB) ลบไฟล์ในไดรฟ์หรืองานเก่าก่อน` }); } } // เครื่องที่เปิดอยู่แล้วเขียนจนเกินโควตา
    last.set(box, Date.now());
    if (!starting.has(box)) starting.set(box, ensure(box, user).finally(() => starting.delete(box)));
    const port = await starting.get(box);
    await forward(port, rest + u.search, req, res);
  } catch (e) { send(res, e.status || 502, { error: String(e.message).slice(0, 300) }); }
});

// ปิดเครื่องที่ว่างนาน (ไม่มีคำขอ IDLE_MIN นาที และไม่มีงานรันอยู่) · ไฟล์ในดิสก์ยังอยู่ เปิดใหม่ได้ทันที
async function reap() {
  for (const c of await running(true).catch(() => [])) {
    if (c.SizeRw > LAYER_GB * 1e9) { await destroy(c.Names[0].replace(/^\/kb-/, '')); continue; } // เขียนดิสก์ของ VPS นอกโฟลเดอร์งานจนเกิน: ปิดเครื่อง (ไฟล์งานยังอยู่)
    const box = c.Names[0].replace(/^\/kb-/, ''), seen = last.get(box) || c.Created * 1000;
    if (Date.now() - seen < IDLE_MIN * 60e3) continue;
    const port = hostPort({ NetworkSettings: { Ports: { '8080/tcp': c.Ports.filter(p => p.PrivatePort === 8080).map(p => ({ HostPort: p.PublicPort })) } } });
    const st = port ? await new Promise(ok => http.get({ host: '127.0.0.1', port, path: '/events?from=999999', timeout: 5000 }, r => { let t = ''; r.on('data', d => t += d); r.on('end', () => { try { ok(JSON.parse(t).status); } catch { ok(null); } }); }).on('error', () => ok(null)).on('timeout', function () { this.destroy(); })) : null;
    if (st === 'running') continue;
    await destroy(box);
  }
}

if (require.main === module) {
  if (TOKEN.length < 32) { console.error('ตั้ง BOX_TOKEN (อย่างน้อย 32 ตัว) ก่อน'); process.exit(1); }
  server.listen(PORT, '127.0.0.1', () => console.log(`kyber boxd :${PORT} cap=${CAP}`));
  setInterval(() => reap().catch(e => console.error('reap', e.message)), 60e3);
}
module.exports = { server, BOX_RE, USER_RE, authed };
