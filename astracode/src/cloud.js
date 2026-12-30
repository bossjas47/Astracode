// ---------- Agent บนคลาวด์ (แบบ Codex Cloud): สั่งจากเว็บ/มือถือ ไม่ต้องลงแอป ----------
// งาน 1 งาน = Durable Object AgentBox 1 ตัว + เครื่องเสมือน (Cloudflare Container) 1 เครื่อง รันโปรแกรม container/server.js
// ไฟล์โปรเจกต์ (โหมด Code) ถูกส่งเข้าเครื่อง → Agent ทำเองทั้งหมด (เครื่องแยก ทิ้งหลังจบ) → ไฟล์ที่เปลี่ยนเขียนกลับเข้าโปรเจกต์ (มีประวัติให้ย้อน)
// ค่าโมเดล: เครื่องเรียก /v1 ด้วย key ชั่วคราวชื่อ "Cloud Agent" ของลูกค้า → หักแพลนที่รวม Agent / แพ็ก Agent / Wallet ตามจริง
import { err, json, limited, planOf, projectFor, rand, sha } from './core.js';
import { logTool } from './toolcost.js';
import { applyChanges } from './agent.js';
import { slug } from './api.js';
import { event, siteUrl, getSettings } from './billing.js';
import { b64 } from './projects.js';
import { ATT_BYTES, FILES_MAX } from './attach.js';
import { checkRun } from './checker.js';
import { coworkEvents, finishCowork, CW_MAX_MS, advisorSlug, mergeUsage, keepUsage, trimEvents } from './cowork.js';

const METER_MS = 5 * 60e3;
const MAX_MS = 30 * 60e3, MAX_RUNNING = 5, PY_IDLE = 5 * 60e3, TERM_IDLE = 20 * 60e3;
export const ensureCloud = env => env.DB.prepare('CREATE TABLE IF NOT EXISTS cloud_jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, project_id INTEGER NOT NULL, key_id INTEGER, status TEXT NOT NULL, prompt TEXT, model TEXT, events TEXT, final TEXT, changed TEXT, error TEXT, created_at INTEGER, finished_at INTEGER)').run();

// ---------- Kyber Box: เครื่องบน VPS ของเราเอง (ไฟล์งาน + ไดรฟ์ส่วนตัวอยู่ถาวร) ----------
// หลังบ้านตั้ง box_vps_url (เช่น https://box.example.com) + box_vps_users ('all' หรือ user id คั่น ,) · token ใน secret BOX_VPS_TOKEN หรือ setting box_vps_token
// ใช้เฉพาะ Kyber Harness · VPS ล่ม/เต็ม = ใช้ Cloudflare Container ตามเดิม
export const vpsEligible = (users, uid) => { const v = String(users || '').trim(); return v === 'all' || (!!v && v.split(/[\s,]+/).includes(String(uid))); };
async function vpsConf(env) {
  const s = await getSettings(env, ['box_vps_url', 'box_vps_users', 'box_vps_token']);
  return { url: s.box_vps_url.replace(/\/+$/, ''), users: s.box_vps_users, token: env.BOX_VPS_TOKEN || s.box_vps_token };
}
export async function pickVps(env, uid, kind, had = false) { // had = งานนี้มีกล่องของตัวเองอยู่แล้ว: เครื่องเต็มก็ใช้ต่อได้ (boxd ใช้กล่องเดิม)
  if (kind !== 'cowork' || !uid) return null;
  const c = await vpsConf(env); if (!/^https:\/\//.test(c.url) || !c.token || !vpsEligible(c.users, uid)) return null;
  try {
    const r = await fetch(c.url + '/health', { headers: { 'x-box-token': c.token }, signal: AbortSignal.timeout(4000) }); const d = await r.json();
    return r.ok && (d.free > 0 || had) ? { url: c.url } : null;
  } catch { return null; }
}

export class AgentBox {
  constructor(state, env) { this.s = state; this.env = env; }
  async vps() { return this.s.storage.get('vps'); } // { url, box, uid } เมื่องานนี้รันบน Kyber Box
  async vpsFetch(v, p, init = {}) {
    this.tok ||= (await vpsConf(this.env)).token;
    const r = await fetch(`${v.url}/b/${v.box}${p}`, { ...init, headers: { ...(init.headers || {}), 'x-box-token': this.tok, 'x-box-user': String(v.uid) } });
    if (r.status >= 500 && /^\/(run|events|result)/.test(p)) throw new Error('Kyber Box: ' + (await r.text()).slice(0, 200));
    return r;
  }
  // เรียงเฉพาะตอนเปิด/ปิดและตัดรอบ ป้องกัน alarm กับ monitor นับช่วงเดียวกันซ้ำ
  meter(action, owner, watch) {
    const next = (this.pending || Promise.resolve()).then(async () => {
      if (watch && watch !== this.watch) return;
      const c = this.s.container, db = this.s.storage, m = await db.get('meter'), now = Date.now();
      if (action === 'kill' && c?.running) try { await c.destroy(); } catch { /* ปิดอยู่แล้ว */ }
      const stop = !c?.running || action === 'exit';
      if (stop) this.watch = null;
      if (m && (stop || now - m.at >= METER_MS)) {
        // เลื่อนจุดเริ่มก่อนเขียน D1 เผื่อ DO รีสตาร์ตหรือ alarm ถูกเรียกซ้ำ
        if (stop) await db.delete('meter'); else await db.put('meter', { ...m, at: now });
        const qty = Math.min(900, (now - m.at) / 1000);
        if (qty > 0) await logTool(this.env, m.uid, 'container', { qty, src: m.src, ref: m.ref });
      }
      if (action === 'use' && stop) {
        if (!owner) throw new Error('เครื่องปิดแล้ว'); // คำสั่งควบคุมที่มาช้าไม่ควรเปิดเครื่องใหม่
        c.start({ enableInternet: true });
      }
      if (owner && (!m || stop)) await db.put('meter', { ...owner, at: Date.now() });
      if (action !== 'exit' && c?.running && !this.watch && c.monitor) {
        const token = this.watch = {};
        const exit = () => this.meter('exit', null, token);
        c.monitor().then(exit, exit).catch(e => console.log('container monitor', e.message));
      }
    });
    this.pending = next.catch(() => {});
    return next;
  }
  async idle(at) {
    await this.s.storage.put('idle', at);
    await this.s.storage.setAlarm(Math.min(at, Date.now() + METER_MS));
  }
  // ปิดเครื่องของงานนี้ (Kyber Box: ไฟล์ยังอยู่บนดิสก์)
  async kill() { const v = await this.vps(); if (v) return this.vpsFetch(v, '/_destroy', { method: 'POST' }).catch(() => {}); await this.meter('kill'); }
  // ส่งคำขอเข้าเครื่องเสมือน (เปิดเครื่องถ้ายังไม่เปิด แล้วรอโปรแกรมพร้อม ~20 วินาที)
  async box(p, init, owner) {
    const v = await this.vps(); if (v) return this.vpsFetch(v, p, init);
    const c = this.s.container; if (!c) throw new Error('บัญชีนี้ยังไม่เปิดใช้ Containers');
    await this.meter('use', owner);
    let last; for (let i = 0; i < 40; i++) { try { return await c.getTcpPort(8080).fetch('http://box' + p, init); } catch (e) { last = e; await new Promise(ok => setTimeout(ok, 500)); } }
    throw last;
  }
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === '/start') {
      const j = await req.json(); await this.s.storage.delete('idle');
      const prev = await this.vps(), v = await pickVps(this.env, j.uid, j.kind || 'project', !!prev); // Kyber Box ถ้าเปิดให้ผู้ใช้นี้และเครื่องว่าง
      if (v) { if (!prev) await this.kill(); await this.s.storage.put('vps', { url: v.url, box: 'cw-' + j.id, uid: j.uid }); }
      else if (prev) { await this.kill(); await this.s.storage.delete('vps'); }
      const owner = { uid: j.uid, src: j.kind === 'cowork' ? 'cowork' : 'agent', ref: (j.kind === 'cowork' ? 'cw:' : 'job:') + j.id };
      await this.s.storage.put('job', { owner, id: j.id, kind: j.kind || 'project', t0: Date.now(), from: 0, err: 0 }); // kind: project = Agent บนคลาวด์ · cowork = งาน Kyber Harness (คุยต่อได้)
      try {
        if (!v) await this.s.storage.setAlarm(Date.now() + METER_MS); // กัน DO รีสตาร์ตระหว่างรอ /run
        const r = await this.box('/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(j.run) }, owner);
        if (!r.ok) throw new Error('เริ่มงานในเครื่องไม่สำเร็จ: ' + (await r.text()).slice(0, 200));
      } catch (e) { await this.s.storage.delete('job'); await this.kill(); throw e; } // เริ่มไม่ได้: ปิดเครื่องที่เปิดค้าง ไม่งั้นไม่มี alarm มาปิด
      await this.s.storage.setAlarm(Date.now() + 3000); return new Response('ok');
    }
    if (u.pathname === '/py' || u.pathname === '/sh') { // เครื่องต่อผู้ใช้ · Python ว่าง 5 นาที เทอร์มินัล 20 นาที
      const py = u.pathname === '/py', uid = +req.headers.get('x-box-user'), ttl = py ? PY_IDLE : TERM_IDLE;
      const body = await req.text();
      await this.idle(Date.now() + ttl); // เปิดไม่สำเร็จหรือคำขอขาดกลางทางก็ยังมี alarm ปิดเครื่อง
      const r = await this.box(py ? '/exec' : '/sh', { method: 'POST', headers: { 'content-type': 'application/json' }, body }, { uid, src: py ? 'python' : 'cloud', ref: (py ? 'py:' : 'term:') + uid });
      await this.idle(Date.now() + ttl);
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json' } });
    }
    if (u.pathname === '/purge') { const v = await this.vps(); if (v) await this.vpsFetch(v, '/_purge', { method: 'POST' }).catch(() => {}); else await this.kill(); return new Response('ok'); } // ลบงาน: Kyber Box ลบโฟลเดอร์งานบนดิสก์ด้วย
    if (u.pathname === '/stop') { await this.box('/stop', { method: 'POST' }).catch(() => {}); return new Response('ok'); }
    if (u.pathname === '/live') { const r = await this.box('/live' + u.search, req.method === 'POST' ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: await req.text() } : {}).catch(() => null); return r ? new Response(r.body, { status: r.status, headers: { 'content-type': r.headers.get('content-type') || 'application/json', 'x-url': r.headers.get('x-url') || '', 'x-cursors': r.headers.get('x-cursors') || '' } }) : new Response('gone', { status: 404 }); } // Kyber Harness: ผู้ใช้ควบคุมเบราว์เซอร์เอง
    if (u.pathname === '/takeover') { const r = await this.box('/takeover', { method: 'POST', headers: { 'content-type': 'application/json' }, body: await req.text() }).catch(() => null); return new Response(r?.ok ? 'ok' : 'gone', { status: r?.ok ? 200 : 409 }); } // ลูกค้ารับช่วงเบราว์เซอร์ / คืนให้ AI
    if (u.pathname === '/answer') { const r = await this.box('/answer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: await req.text() }).catch(() => null); return new Response(r?.ok ? 'ok' : 'gone', { status: r?.ok ? 200 : 404 }); } // Kyber Harness: ลูกค้าตอบคำถามของ AI
    return new Response('not found', { status: 404 });
  }
  // ทุก 4 วินาที: ดึงความคืบหน้าเข้า D1 (หน้าเว็บ/มือถือดูสด) · จบ/เกิน 30 นาที → เอาผลเขียนเข้าโปรเจกต์ แล้วปิดเครื่อง
  async alarm() {
    const job = await this.s.storage.get('job');
    if (!job) {
      const idle = await this.s.storage.get('idle');
      if (idle && Date.now() < idle) { await this.s.storage.setAlarm(Math.min(idle, Date.now() + METER_MS)); await this.meter('tick'); return; }
      if (idle) await this.s.storage.delete('idle');
      await this.kill(); return;
    } // Kyber Harness ว่างครบ 15 นาที: ปิดเครื่อง (ข้อความถัดไปเปิดใหม่จากไฟล์ใน R2)
    try {
      const d = await (await this.box('/events?from=' + job.from, undefined, job.owner)).json();
      const cw = job.kind === 'cowork', done = cw ? finishCowork : finishJob;
      if (d.events?.length) { await (cw ? coworkEvents : appendEvents)(this.env, job.id, d.events); job.from += d.events.length; }
      const lim = job.kind === 'cowork' ? CW_MAX_MS : MAX_MS, over = Date.now() - job.t0 > lim; // Kyber Harness ทำได้นานกว่า (งานค้นคว้า/รายงานใหญ่)
      if (d.status === 'idle') { // เครื่องรีสตาร์ตกลางงาน (งานในเครื่องหาย): จบงานเลย ไม่รอจนครบเวลา
        await done(this.env, job.id, { status: 'error', error: 'เครื่องเสมือนรีสตาร์ตกลางงาน พิมพ์ "ทำต่อ" เพื่อเริ่มต่อ', changed: [], deleted: [] });
        await this.s.storage.delete('job'); await this.kill(); return;
      }
      if (d.status === 'done' || d.status === 'error' || over) {
        if (over) await this.box('/stop', { method: 'POST' }).catch(() => {});
        const res = await (await this.box('/result')).json();
        await done(this.env, job.id, over ? { ...res, status: 'error', error: `เกินเวลา ${Math.round(lim / 60e3)} นาที หยุดให้แล้ว (ไฟล์ที่ทำถึงตรงนั้นบันทึกแล้ว · พิมพ์ "ทำต่อ" เพื่อทำต่อจากจุดนี้)` } : res);
        await this.s.storage.delete('job'); if (!cw) await this.kill(); else await this.idle(Date.now() + 15 * 60e3); return; // Kyber Harness: เก็บเครื่องไว้คุยต่อ (ปิดเองเมื่อว่างนาน)
      }
      job.err = 0; await this.s.storage.put('job', job); await this.s.storage.setAlarm(Date.now() + 4000);
    } catch (e) {
      job.err = (job.err || 0) + 1;
      if (job.err > 15) { await (job.kind === 'cowork' ? finishCowork : finishJob)(this.env, job.id, { status: 'error', error: 'เครื่องเสมือนไม่ตอบ: ' + String(e.message).slice(0, 200), changed: [], deleted: [] }); await this.s.storage.delete('job'); await this.kill(); return; }
      await this.s.storage.put('job', job); await this.s.storage.setAlarm(Date.now() + 5000);
    }
  }
}

async function appendEvents(env, id, evs) {
  const row = await env.DB.prepare('SELECT events FROM cloud_jobs WHERE id=?').bind(id).first(); if (!row) return;
  let old = []; try { old = JSON.parse(row.events || '[]'); } catch { /* แถวเก่าที่ถูกตัดกลาง JSON: เริ่มใหม่ */ }
  let all = []; for (const e of [...old, ...evs]) { const l = all.at(-1); if (e.type === 'think' && l?.type === 'think') all[all.length - 1] = { ...l, text: (l.text + e.text).slice(0, 6000) }; else all.push(e); } // ความคิดที่ส่งมาเป็นช่วง ๆ รวมเป็นก้อนเดียว ไม่ดันเหตุการณ์เก่าหลุด
  all = keepUsage(mergeUsage(all), 400); let s = JSON.stringify(all); // usage ต่อ agent ไม่หายตอนตัดเหตุการณ์เก่า (ดู keepUsage)
  while (s.length > 500000 && all.length > 1) { all = trimEvents(all, Math.ceil(all.length / 10)); s = JSON.stringify(all); } // ตัดเหตุการณ์เก่าทั้งก้อน ห้ามตัดกลางสตริง (JSON พัง = งานตาย)
  await env.DB.prepare('UPDATE cloud_jobs SET events=? WHERE id=?').bind(s, id).run();
}

// ไฟล์ข้อความที่แนบมากับคำสั่งของหน้า Code (รวมข้อความยาวที่วางแล้วกลายเป็นไฟล์): วางไว้ใน _attached/ ของเครื่องงานนี้ ไม่บันทึกเข้าโปรเจกต์
const ATT_DIR = '_attached/';
function attached(list) {
  const l = Array.isArray(list) ? list : [], used = new Set(); if (l.length > FILES_MAX || l.some(f => typeof f?.name !== 'string' || typeof f?.text !== 'string')) return `ไฟล์แนบไม่ถูกต้อง (สูงสุด ${FILES_MAX} ไฟล์)`;
  if (new TextEncoder().encode(l.map(f => f.text).join('')).length > ATT_BYTES) return 'ไฟล์รวมกันใหญ่เกิน 1.8MB ต่อข้อความ ลองแบ่งส่ง หรืออัปโหลดเข้าโปรเจกต์ใน Code';
  return l.map(f => { const base = f.name.replace(/[^\p{L}\p{M}\p{N}._-]+/gu, '-').replace(/^[.-]+/, '').slice(-100) || 'file.txt'; let n = base, i = 1; while (used.has(n)) n = `${++i}-${base}`; used.add(n); return { path: ATT_DIR + n, content: f.text }; });
}
const attachedNote = l => l.length ? `\n\n[ไฟล์ที่ผู้ใช้แนบมากับคำสั่งนี้ อ่านให้ครบก่อนเริ่ม โฟลเดอร์นี้ไม่ถูกบันทึกเข้าโปรเจกต์ อย่าอ้างถึงในโค้ด]\n${l.map(f => `${f.path} (${f.content.length.toLocaleString('en-US')} ตัวอักษร)`).join('\n')}` : '';
export async function finishJob(env, id, res) {
  const job = await env.DB.prepare('SELECT * FROM cloud_jobs WHERE id=?').bind(id).first(); if (!job || job.status !== 'running') return;
  const changes = [...(res.changed || []).map(f => ({ path: f.path, content: f.content })), ...(res.deleted || []).map(p => ({ path: p, del: true }))].filter(c => !String(c.path).startsWith(ATT_DIR)); // ไฟล์แนบของคำสั่งไม่เข้าโปรเจกต์
  const ap = changes.length ? await applyChanges(env, job.project_id, changes, true).catch(e => ({ applied: [], problems: [e.message] })) : { applied: [], problems: [] };
  const error = [res.error, ...(ap.problems || [])].filter(Boolean).join(' · ') || null;
  await env.DB.batch([
    env.DB.prepare('UPDATE cloud_jobs SET status=?, final=?, changed=?, error=?, finished_at=? WHERE id=?').bind(res.status === 'done' && !ap.problems?.length ? 'done' : res.status === 'done' ? 'partial' : 'failed', String(res.final || '').slice(0, 20000), JSON.stringify(ap.applied || []), error ? error.slice(0, 1000) : null, Date.now(), id),
    env.DB.prepare('UPDATE api_keys SET revoked=1 WHERE id=?').bind(job.key_id || 0), // key ชั่วคราวของงานนี้ใช้ไม่ได้อีก
  ]);
  try { const { sendPush } = await import('./push.js'); await sendPush(env, job.user_id, { title: 'Agent บนคลาวด์ ' + (res.status === 'done' ? 'เสร็จแล้ว' : 'หยุดแล้ว'), body: String(res.final || error || '').slice(0, 140), url: '/code?p=' + job.project_id, kind: 'job_done' }); } catch { /* ไม่ได้เปิดแจ้งเตือน */ }
}

// ---------- รัน Python บนคลาวด์ (แชต run_python · ปุ่มรันในหน้า Code) ----------
// แพลนที่ชำระเงินเท่านั้น (เครื่องเสมือนมีต้นทุน) · ไม่ได้ = 402/503 แล้วหน้าเว็บรันในเบราว์เซอร์แทนเอง · จำกัด 300 ครั้ง/วัน
export async function pyApi(req, env, u) {
  if (!env.AGENTBOX) return err('ยังไม่เปิดเครื่องคลาวด์', 503);
  const plan = await planOf(env, u); if (!(plan?.price > 0)) return err('รัน Python บนคลาวด์ใช้ได้กับแพลนที่ชำระเงิน', 402);
  if (await limited(env, 'py:' + u.id, 300, 864e5)) return err('รัน Python บนคลาวด์ครบ 300 ครั้งวันนี้แล้ว', 429);
  const b = await req.json().catch(() => null); if (!b || !Array.isArray(b.files) || !b.files.length) return err('ไม่มีโค้ดที่จะรัน');
  // { path, zip: id } = ไฟล์จริงที่เก็บไว้แล้ว (zip ที่แนบ / ไฟล์ที่ Python ทำไว้รอบก่อน): หยิบจาก R2 ตรงนี้ มือถือลูกค้าไม่ต้องโหลดลงแล้วส่งกลับขึ้นมา · คีย์มี user id จึงหยิบของคนอื่นไม่ได้
  const files = [], gone = []; let raw = 0;
  for (const f of b.files) {
    if (!f?.zip) { files.push(f); continue; }
    const o = /^[0-9a-f]{16}$/.test(f.zip) && await env.SLIPS?.get(`zip/${u.id}/${f.zip}.zip`), buf = o && await o.arrayBuffer();
    if (!buf) { gone.push(String(f.path).replace(/^\/data\//, '')); continue; }
    if ((raw += buf.byteLength) > 10e6) return err('ไฟล์แนบใหญ่เกินที่เครื่องคลาวด์รับ (รวม 10MB)', 413); // หน้าเว็บรันในเบราว์เซอร์แทน (ไม่จำกัดเท่านี้)
    files.push({ path: f.path, content: 'data:application/octet-stream;base64,' + b64(buf) });
  }
  const body = JSON.stringify({ files, main: String(b.main || 'main.py'), timeoutMs: 90e3 }); if (body.length > 25e6) return err('ไฟล์รวมใหญ่เกินไป (สูงสุด ~20MB)', 413);
  const stub = env.AGENTBOX.get(env.AGENTBOX.idFromName('py:' + u.id));
  const r = await stub.fetch('https://box/py', { method: 'POST', headers: { 'x-box-user': String(u.id), 'content-type': 'application/json' }, body }).catch(e => ({ ok: false, status: 503, text: async () => e.message }));
  if (!r.ok) { await event(env, 'pyrun', null, JSON.stringify({ u: u.id, ok: 0, down: 1 })).catch(() => {}); return err('เครื่องคลาวด์ไม่พร้อม: ' + String(await r.text()).slice(0, 160), 503); }
  const txt = await r.text(); let d = {}; try { d = JSON.parse(txt); } catch { /* ส่งต่อแบบเดิม */ }
  await event(env, 'pyrun', null, JSON.stringify({ u: u.id, ok: d.code === 0 ? 1 : 0, ms: Math.round(+d.ms || 0), pip: /^\[ติดตั้งแพ็กเกจให้แล้ว/.test(d.out || '') ? 1 : 0 })).catch(() => {}); // สถิติหลังบ้าน (หน้า คุณภาพ)
  if (gone.length && typeof d.out === 'string') return json({ ...d, out: d.out + `\n[Not stored any more: ${gone.join(', ')}. Ask the user to attach it again if you need it.]` });
  return new Response(txt, { headers: { 'content-type': 'application/json' } });
}
/** รันไฟล์ในเครื่องคลาวด์ของผู้ใช้คนนั้นจากฝั่งเซิร์ฟเวอร์ (แชตทดสอบโค้ดที่ AI เพิ่งเขียน: selftest.js) → { out, code, ms } · เครื่องไม่พร้อม = null */
export async function boxPy(env, uid, files, main, ms = 60e3) {
  const r = await env.AGENTBOX.get(env.AGENTBOX.idFromName('py:' + uid)).fetch('https://box/py', { method: 'POST', headers: { 'x-box-user': String(uid), 'content-type': 'application/json' }, body: JSON.stringify({ files, main, timeoutMs: ms }), signal: AbortSignal.timeout(ms + 45e3) }).catch(() => null);
  if (!r?.ok) { await event(env, 'pyrun', null, JSON.stringify({ u: uid, ok: 0, down: 1, try: 1 })).catch(() => {}); return null; } const d = await r.json().catch(() => null); return typeof d?.out === 'string' ? d : null;
}
// ---------- เทอร์มินัลจริงบน Kyber Cloud (หน้า Code) ----------
// ใช้ได้กับคนที่มี Kyber Cloud (แพลนที่รวม Agent / แพ็ก Agent / Cloud Add-on) · คนอื่นใช้เทอร์มินัลในเบราว์เซอร์ตามเดิม
export async function cloudTermOk(env, u) {
  const plan = await planOf(env, u);
  return !!(u.role === 'admin' || plan?.agent || u.agent_pack_until > Date.now() || (await import('./cowork.js')).cloudOk(plan, u));
}
export async function termApi(req, env, u) {
  if (!env.AGENTBOX) return err('ยังไม่เปิดเครื่องคลาวด์', 503);
  if (!await cloudTermOk(env, u)) return err('เทอร์มินัลบน Kyber Cloud ใช้ได้กับแพลน Plus ขึ้นไป หรือ Cloud Add-on', 402);
  const b = await req.json().catch(() => null); if (!b) return err('ข้อมูลไม่ถูกต้อง');
  const p = await projectFor(env, +b.project_id, u.id); if (!p) return err('ไม่พบโปรเจกต์', 404);
  const cmd = String(b.cmd ?? '').slice(0, 4000);
  if (cmd.trim() && await limited(env, 'term:' + u.id, 1000, 864e5)) return err('ใช้เทอร์มินัลบนคลาวด์ครบ 1,000 คำสั่งวันนี้แล้ว', 429);
  const files = Array.isArray(b.files) ? b.files.filter(f => f && typeof f.path === 'string').map(f => ({ path: f.path.slice(0, 300), content: String(f.content ?? '') })) : [];
  if (JSON.stringify(files).length > 25e6) return err('ไฟล์รวมใหญ่เกินไป (สูงสุด ~20MB)', 413);
  const stub = env.AGENTBOX.get(env.AGENTBOX.idFromName('term:' + u.id));
  const r = await stub.fetch('https://box/sh', { method: 'POST', headers: { 'x-box-user': String(u.id), 'content-type': 'application/json' }, body: JSON.stringify({ pid: p.id, cmd, cwd: String(b.cwd || '').slice(0, 300), files, full: !!b.full, del: (Array.isArray(b.del) ? b.del : []).slice(0, 2000).map(String), env: String(b.env || '').slice(0, 20000), timeoutMs: 120e3 }) })
    .catch(e => ({ ok: false, status: 503, text: async () => e.message }));
  if (!r.ok) return err('เครื่องคลาวด์ไม่พร้อม: ' + String(await r.text()).slice(0, 160), 503);
  if (cmd.trim()) await event(env, 'term', null, JSON.stringify({ u: u.id })).catch(() => {});
  return new Response(await r.text(), { headers: { 'content-type': 'application/json' } });
}
export async function cloudApi(req, env, u, path, M) {
  const DB = env.DB; await ensureCloud(env);
  if (path === '/api/cloud-agent' && M === 'GET') {
    const pid = +new URL(req.url).searchParams.get('project');
    return json((await DB.prepare('SELECT id, project_id, status, prompt, model, error, created_at, finished_at FROM cloud_jobs WHERE user_id=? AND (?=0 OR project_id=?) ORDER BY id DESC LIMIT 20').bind(u.id, pid || 0, pid || 0).all()).results.map(j => ({ ...j, available: !!env.AGENTBOX })));
  }
  if (path === '/api/cloud-agent' && M === 'POST') {
    if (!env.AGENTBOX) return err('Agent บนคลาวด์ยังไม่เปิดใช้ในระบบ (รอเปิด Cloudflare Containers)', 503);
    const b = await req.json().catch(() => ({})), pid = +b.project_id, prompt = String(b.prompt || '').trim().slice(0, 20000);
    if (!prompt) return err('พิมพ์งานที่จะให้ Agent ทำ');
    const att = attached(b.files); if (typeof att === 'string') return err(att, 413);
    const p = await projectFor(env, pid, u.id); if (!p) return err('ไม่พบโปรเจกต์', 404);
    if ((await DB.prepare("SELECT COUNT(*) n FROM cloud_jobs WHERE user_id=? AND status='running'").bind(u.id).first()).n) return err('มีงานบนคลาวด์ทำอยู่แล้ว รอให้เสร็จก่อน', 429);
    if ((await DB.prepare("SELECT COUNT(*) n FROM cloud_jobs WHERE status='running' AND created_at>?").bind(Date.now() - MAX_MS - 120e3).first()).n >= MAX_RUNNING) return err('เครื่องบนคลาวด์เต็ม ลองใหม่อีกสักครู่', 429);
    const plan = await planOf(env, u), packOk = u.agent_pack_until > Date.now();
    if (!plan?.agent && !packOk && !(await import('./cowork.js')).cloudOk(plan, u)) return err('Kyber Cloud ใช้ได้กับแพลน Plus ขึ้นไป หรือเพิ่ม Cloud Add-on', 402);
    const m = await DB.prepare('SELECT * FROM models WHERE id=? AND active=1 AND public=1').bind(+b.model_id).first() || await DB.prepare("SELECT * FROM models WHERE active=1 AND public=1 AND name LIKE '%Sonnet%' ORDER BY id DESC LIMIT 1").first();
    if (!m) return err('ไม่พบโมเดล', 404);
    const files = [...(await DB.prepare('SELECT path, content FROM project_files WHERE project_id=?').bind(pid).all()).results, ...att];
    const key = 'sk-astra-' + rand(24), now = Date.now();
    const kid = (await DB.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at,expires_at) VALUES (?,?,?,?,?,?) RETURNING id').bind(u.id, 'Cloud Agent', await sha(key), key.slice(0, 14), now, now + MAX_MS + 10 * 60e3).first()).id;
    const id = (await DB.prepare("INSERT INTO cloud_jobs (user_id,project_id,key_id,status,prompt,model,events,created_at) VALUES (?,?,?,'running',?,?,'[]',?) RETURNING id").bind(u.id, pid, kid, prompt, m.name, now).first()).id;
    try {
      const stub = env.AGENTBOX.get(env.AGENTBOX.idFromName('job:' + id));
      const r = await stub.fetch('https://box/start', { method: 'POST', body: JSON.stringify({ id, uid: u.id, run: { site: siteUrl(env), key, model: slug(m), prompt: prompt + attachedNote(att), files, maxRounds: Math.min(150, +b.max_rounds || 80), effort: b.effort || null, advisor: await advisorSlug(env, plan, m, b.advisor === false), ...await checkRun(env, u, plan, m, b.check, pid).catch(() => null), memory: b.memory !== false } }) });
      if (!r.ok) throw new Error(await r.text());
    } catch (e) { await finishJob(env, id, { status: 'error', error: 'เปิดเครื่องบนคลาวด์ไม่สำเร็จ: ' + String(e.message).slice(0, 300), changed: [], deleted: [] }); return err('เปิดเครื่องบนคลาวด์ไม่สำเร็จ ลองใหม่อีกครั้ง', 502); }
    return json({ id });
  }
  const r = path.match(/^\/api\/cloud-agent\/(\d+)(\/stop)?$/);
  if (r) {
    const j = await DB.prepare('SELECT * FROM cloud_jobs WHERE id=? AND user_id=?').bind(+r[1], u.id).first(); if (!j) return err('ไม่พบงาน', 404);
    if (r[2] && M === 'POST') { if (j.status === 'running' && env.AGENTBOX) await env.AGENTBOX.get(env.AGENTBOX.idFromName('job:' + j.id)).fetch('https://box/stop', { method: 'POST' }).catch(() => {}); return json({ ok: true }); }
    return json({ ...j, events: keepUsage(JSON.parse(j.events || '[]'), 150), changed: JSON.parse(j.changed || '[]') });
  }
  return null;
}

// งานที่ค้าง running นานเกิน (DO หายกลางทาง): ปิดเป็น failed และเพิกถอน key (เรียกจาก cron)
export async function reapCloud(env) {
  await ensureCloud(env);
  const old = (await env.DB.prepare("SELECT id FROM cloud_jobs WHERE status='running' AND created_at<?").bind(Date.now() - MAX_MS - 15 * 60e3).all()).results;
  for (const j of old) await finishJob(env, j.id, { status: 'error', error: 'งานค้างเกินเวลา ปิดให้แล้ว', changed: [], deleted: [] });
}
