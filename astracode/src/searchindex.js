// ---------- ตัวค้นเว็บของเราเอง: คลัง ----------
// Durable Object ตัวเดียว ใช้ SQLite + FTS5 ของมันเอง (ไม่ปนกับ D1: ตารางค้นคำทำให้การสำรอง D1 พัง และจะทำให้ฐานหลักบวม)
// เก็บแค่ ที่อยู่ ชื่อหน้า คำโปรยสั้น วันที่ และดัชนีคำ · ไม่เก็บหน้าเต็มของใคร และไม่มีข้อมูลลูกค้าอยู่ในนี้
// เรียกผ่าน binding SEARCHIDX เท่านั้น (searchbot.js เขียน, search.js อ่าน) ไม่มีทางเข้าจากภายนอก

import { bareHost, hash53, indexText, pageId, robotsAllow, stem } from './webtext.js';

export const DAY = 864e5;
const TOK = `unicode61 remove_diacritics 0 categories 'L* N* Co Mn Mc' tokenchars '_'`;
const DDL = `
CREATE TABLE IF NOT EXISTS host(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, kind TEXT NOT NULL DEFAULT 'th', w REAL NOT NULL DEFAULT 0.3, cap INTEGER NOT NULL DEFAULT 1000, n INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL DEFAULT 0, lease INTEGER NOT NULL DEFAULT 0, fail INTEGER NOT NULL DEFAULT 0, st TEXT NOT NULL DEFAULT '', why TEXT NOT NULL DEFAULT '', js TEXT NOT NULL DEFAULT '{}');
CREATE INDEX IF NOT EXISTS host_due ON host(st, kind, due);
CREATE TABLE IF NOT EXISTS q(h INTEGER NOT NULL, p INTEGER NOT NULL, uid INTEGER NOT NULL, url TEXT NOT NULL, at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(h,p,uid)) WITHOUT ROWID;
CREATE UNIQUE INDEX IF NOT EXISTS q_uid ON q(h,uid);
CREATE TABLE IF NOT EXISTS doc(id INTEGER PRIMARY KEY, uid INTEGER NOT NULL, h INTEGER NOT NULL, url TEXT NOT NULL, title TEXT NOT NULL, lead TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0, th INTEGER NOT NULL DEFAULT 0);
CREATE UNIQUE INDEX IF NOT EXISTS doc_uid ON doc(uid);
CREATE INDEX IF NOT EXISTS doc_h ON doc(h, at);
CREATE TABLE IF NOT EXISTS skip(uid INTEGER PRIMARY KEY, till INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS lk(dom TEXT PRIMARY KEY, name TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, src TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS lk_n ON lk(n) WHERE n>=3;
CREATE TABLE IF NOT EXISTS home(h INTEGER PRIMARY KEY, t TEXT NOT NULL);
CREATE VIRTUAL TABLE IF NOT EXISTS fx USING fts5(title, slug, body, tag, content='', contentless_delete=1, tokenize="${TOK}");
CREATE VIRTUAL TABLE IF NOT EXISTS fxv USING fts5vocab(fx, 'row');`;

export const dayTag = t => { const d = new Date(t + 7 * 36e5); return 'd' + d.toISOString().slice(0, 10).replace(/-/g, ''); }; // วันตามเวลาไทย
export const siteTag = h => 's' + String(h).toLowerCase().replace(/^www\d?\./, '').replace(/[^a-z0-9]+/g, '_');
const twin = h => (h.startsWith('www.') ? h.slice(4) : 'www.' + h); // เว็บเดียวกันมีสองชื่อ: มีกับไม่มี www
const kindOf = d => (/\.(?:go|or|ac|mi)\.th$/.test(d) ? 'gov' : /\.th$/.test(d) ? 'th' : 'en');
const quote = w => '"' + String(w).replace(/"/g, '') + '"';
const LANES = [['code', .35], ['news', .15], ['th', .25], ['en', .15], ['gov', .1]]; // แบ่งที่นั่งให้เว็บแต่ละแบบ ไม่ให้แบบใดแบบหนึ่งกินคิวหมด
const manual = h => h.kind === 'code' && h.w >= .8; // คู่มือโค้ดหลัก: ลูกค้าถามเรื่องโค้ดมากที่สุด
const FULL = 8.5e9; // ฐานของ Durable Object จุได้ 10 GB: เกินนี้เลิกโต รับเฉพาะหน้าใหม่แล้วถอดหน้าเก่าสุดของเว็บเดียวกันออก
const NEED = 3, FOUND = 12000, HOURLY = 200; // เว็บใหม่จากลิงก์: ต้องมีเจ้าของต่างกันกี่รายลิงก์ไปหา · รับได้ทั้งหมดกี่เว็บ · ชั่วโมงละกี่เว็บ
const MAX = 1200000; // จำนวนหน้าสูงสุด: ยิ่งมากยิ่งค้นช้า ปรับได้โดยไม่ต้อง deploy (limit)
export const domainOf = h => { const p = String(h).split('.'); return p.slice(p.length >= 3 && p.at(-1).length === 2 && /^(?:co|com|net|org|or|go|gov|gob|ac|edu|in|mi|ne|me|sch|nhs|ltd|plc|web|biz|info)$/.test(p.at(-2)) ? -3 : -2).join('.'); };

export class SearchIndex {
  constructor(state, env) { this.s = state; this.env = env; this.q = state.storage.sql; this.ready = false; }
  sql(t, ...a) { return this.q.exec(t, ...a); }
  all(t, ...a) { return this.q.exec(t, ...a).toArray(); }
  one(t, ...a) { return this.q.exec(t, ...a).toArray()[0] || null; }
  tx(f) { return this.s.storage.transactionSync(f); }
  init() { if (this.ready) return; for (const x of DDL.split(/;\s*\n/)) if (x.trim()) this.sql(x); this.ready = true; }
  async fetch(req) {
    const path = new URL(req.url).pathname.slice(1);
    // ตัวเก็บหน้าเว็บรันใน object ชื่อ bot1, bot2, … (คนละตัวกับคลังที่ชื่อ main) อยู่ใกล้เว็บไทยและยิงพร้อมกันได้หลายตัว
    if (path === 'crawl') { const { crawlTick } = await import('./searchbot.js'); return Response.json(await crawlTick(this.env, await req.json()) || {}); }
    this.init();
    const f = { lease: this.lease, next: this.next, plan: this.plan, save: this.save, find: this.find, stale: this.stale, limit: this.limit, stats: this.stats, seed: this.seed, hosts: this.hosts, sethost: this.sethost, bulk: this.bulk, gone: this.gone, prune: this.prune, facts: this.facts, fact: this.fact, links: this.links, grow: this.grow, who: this.who }[path];
    if (!f) return new Response('no', { status: 404 });
    try {
      const b = req.method === 'POST' ? await req.json() : {}; if (b.by && Date.now() > b.by) return Response.json({ late: true }); // คลังทำทีละงาน: ผู้ถามเลิกรอไปแล้ว ทำต่อก็เสียเวลาคนที่ยังรออยู่
      return Response.json(f.call(this, b));
    } catch (e) { console.log('search index', path, String(e.message).replace(/"[^"]*"/g, '"…"').slice(0, 200)); return Response.json({ error: String(e.message).slice(0, 300) }, { status: 500 }); }
  }
  kv(k) { return this.one('SELECT v FROM kv WHERE k=?', k)?.v; }
  put(k, v) { this.sql('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, String(v)); }

  total(now = Date.now()) { if (!this.tot || now - this.tot.at > 30e3) this.tot = { at: now, n: this.one('SELECT sum(n) n FROM host')?.n || 0 }; return this.tot.n; }
  max() { return +this.kv('max') || MAX; }
  full(h = null) { return this.q.databaseSize > FULL || this.total() >= this.max() * (h && (h.n < 200 || manual(h)) ? 1.15 : 1); } // เว็บที่ยังมีน้อยกับคู่มือโค้ดหลักเข้าได้อีก 15% จึงไม่ถูกเว็บที่มาก่อนกันออก
  limit({ max }) { this.put('max', Math.min(3e6, Math.max(1, Math.floor(+max) || MAX))); return { max: this.max() }; }

  // ---------- ค่าล่าสุดของแหล่งข้อมูลสด (ทอง น้ำมัน หวย …) ที่งานทุกนาทีอ่านเตรียมไว้: ดู FIXED ใน searchlive.js ----------
  facts({ ids = [], light = false }) { const out = {}; for (const id of ids.slice(0, 20)) { const x = JSON.parse(this.kv('fact:' + id) || 'null'); if (x) out[id] = light ? { at: x.at, tried: x.tried } : x; } return out; }
  fact({ id, v = null, at = Date.now() }) { const old = JSON.parse(this.kv('fact:' + id) || '{}'); this.put('fact:' + id, JSON.stringify(v ? { at, tried: at, v } : { ...old, tried: at })); return { ok: true }; }

  // ---------- รายชื่อเว็บ ----------
  site(name) { return this.one('SELECT * FROM host WHERE name=?', name) || this.one('SELECT * FROM host WHERE name=?', twin(name)); }
  // เว็บเดียวกันที่อยู่ในรายชื่อสองชื่อ (www.a.th กับ a.th) โดนอ่านเร็วเป็นสองเท่า: เหลือชื่อที่ได้หน้ามากกว่า · เว็บที่อยู่ในมือตัวเก็บไว้รอบหน้า · คำสั่งปิดของแอดมินและคำขอของเจ้าของเว็บต้องอยู่ต่อ
  merge(now = Date.now(), k = 12) {
    const l = this.all(`SELECT a.id a, b.id b FROM host a JOIN host b ON b.name='www.'||a.name WHERE a.lease<? AND b.lease<? AND a.n+b.n>0 LIMIT ?`, now, now, k);
    this.tx(() => {
      for (const x of l) {
        const [to, from] = [x.a, x.b].map(id => this.one('SELECT * FROM host WHERE id=?', id)).sort((p, q) => q.n - p.n), js = JSON.parse(to.js || '{}'), old = JSON.parse(from.js || '{}'), top = from.w > to.w ? from : to, st = ['off', 'asked', 'junk'].find(s => to.st === s || from.st === s) ?? to.st;
        for (const f of ['only', 'en']) if (old[f] && !js[f]) js[f] = old[f]; if (!old.found) delete js.found;
        this.sql('UPDATE doc SET h=? WHERE h=?', to.id, from.id); this.sql('INSERT OR IGNORE INTO q(h,p,uid,url,at) SELECT ?,p,uid,url,at FROM q WHERE h=?', to.id, from.id); this.sql('DELETE FROM q WHERE h=?', from.id); this.sql('INSERT OR IGNORE INTO home(h,t) SELECT ?,t FROM home WHERE h=?', to.id, from.id); this.sql('DELETE FROM home WHERE h=?', from.id); this.sql('DELETE FROM host WHERE id=?', from.id);
        this.sql('UPDATE host SET kind=?, w=?, cap=?, st=?, js=?, n=(SELECT count(*) FROM doc WHERE h=host.id) WHERE id=?', top.kind, top.w, Math.max(to.cap, from.cap), st, JSON.stringify(js), to.id);
      }
    });
    return l.length;
  }
  // เพิ่มหรือปรับเว็บ (รายชื่อตั้งต้นมาจาก searchseeds.js) ไม่แตะสถานะและคิวของเว็บที่มีอยู่แล้ว
  // กฎ "เก็บเฉพาะส่วนนี้" (js.only) เปลี่ยน = เริ่มอ่านเว็บนั้นใหม่ตั้งแต่หน้าแรก · soft = เพิ่มเฉพาะเว็บที่ยังไม่มี (เว็บที่ย้ายบ้าน)
  seed({ hosts = [], ver = '', soft = false }) {
    this.tx(() => {
      for (const h of hosts) {
        const was = this.site(h.name), only = h.js?.only || '', en = h.js?.en ? 1 : 0;
        if (!was) { this.sql('INSERT INTO host(name,kind,w,cap,js) VALUES(?,?,?,?,?)', h.name, h.kind || 'th', h.w ?? .3, h.cap || 1000, JSON.stringify(h.js || {})); continue; }
        if (soft) continue; if (was.kind !== (h.kind || 'th') || was.w !== (h.w ?? .3) || was.cap !== (h.cap || 1000)) this.sql('UPDATE host SET kind=?,w=?,cap=? WHERE id=?', h.kind || 'th', h.w ?? .3, h.cap || 1000, was.id);
        const js = only || en || (was.n < 3 && !was.st) ? JSON.parse(was.js || '{}') : null; if (js && ((only && js.only !== only) || (en && !js.en) || (was.n < 3 && !was.st && js.home))) this.sql(`UPDATE host SET js=?, due=0, st=CASE WHEN st='moved' THEN '' ELSE st END WHERE id=?`, JSON.stringify({ ...(only && { only }), ...(en && { en }) }), was.id); // เว็บที่เคยไปแล้วแต่ยังไม่ได้หน้าเลย ได้ลองใหม่ด้วยตัวเก็บรุ่นใหม่
      }
      if (ver) this.put('seed', ver);
    });
    return { hosts: this.one('SELECT count(*) n FROM host').n };
  }
  sethost({ name, st = '', due }) { const h = this.site(String(name || '').toLowerCase()); if (h) this.sql('UPDATE host SET st=?, why=?, fail=0, lease=0, due=? WHERE id=?', st, st ? 'admin' : '', due ?? 0, h.id); return { ok: !!h }; }
  hosts({ st = null, kind = null, q = '', limit = 50 }) {
    const l = this.all(`SELECT name,kind,w,cap,n,due,fail,st,why FROM host WHERE (? IS NULL OR st=?) AND (? IS NULL OR kind=?) AND (?='' OR instr(name,?)>0) ORDER BY n DESC, w DESC LIMIT ?`, st, st, kind, kind, q, q, Math.min(200, limit)), one = q && l.find(h => h.name === q);
    if (one) { const h = this.one('SELECT id,js FROM host WHERE name=?', q), j = JSON.parse(h.js || '{}'); one.more = { v: j.v || 0, only: j.only || '', feed: (j.feed || []).length, maps: (j.maps || []).length, unread: (j.maps || []).filter(m => !m[2] || m[3]).length, queue: this.one('SELECT count(*) n FROM q WHERE h=?', h.id).n, home: j.home || 0, rules: (j.r || []).length }; } // ถามชื่อเว็บตรง ๆ: บอกด้วยว่าเก็บไปถึงไหน
    return { hosts: l };
  }

  // ---------- เว็บใหม่จากลิงก์ ----------
  // ตัวเก็บบอกว่าหน้าที่อ่านลิงก์ไปเว็บไหนบ้าง · เว็บที่ยังไม่มีในรายชื่อและมีคนลิงก์ไปหาครบ NEED เจ้าของ ได้เข้ารายชื่อเอง แล้วผ่าน robots.txt กับด่านเว็บขยะเหมือนเว็บอื่น
  // asked = เว็บที่ลูกค้าเอ่ยชื่อ: เลื่อนคิวให้เฉพาะเว็บที่มีหน้าอื่นลิงก์ไปหาอยู่แล้ว · เว็บที่ไม่มีใครลิงก์ถึง (เว็บทดลองของลูกค้า) ไม่จดไว้ที่ไหน
  // sure = เว็บที่ลูกค้าเอ่ยชื่อและเป็นเว็บดังอยู่แล้ว (TOP, KNOWN): เข้ารายชื่อได้เลย
  links({ list = [], asked = [], sure = [], now = Date.now() }) {
    let put = 0;
    this.tx(() => {
      for (const { from, to } of list.slice(0, 80)) {
        const me = '.' + (hash53(from) % 1679616).toString(36);
        for (const h of (to || []).slice(0, 80)) {
          const d = bareHost(h), o = this.one('SELECT n,src FROM lk WHERE dom=?', d);
          if (o) { if (o.n < 12 && !(o.src + '.').includes(me + '.')) { this.sql('UPDATE lk SET n=n+1, src=src||?, at=? WHERE dom=?', me, now, d); put++; } }
          else if (!this.one('SELECT 1 x FROM host WHERE name IN (?,?)', d, 'www.' + d)) { this.sql('INSERT INTO lk(dom,name,n,src,at) VALUES(?,?,1,?,?)', d, h, me, now); put++; }
        }
      }
      for (const h of sure.slice(0, 2)) if (!this.one('SELECT 1 x FROM host WHERE name IN (?,?)', bareHost(h), 'www.' + bareHost(h))) { this.sql('INSERT INTO host(name,kind,w,cap,js) VALUES(?,?,?,?,?)', h, kindOf(h), .4, 120, '{"found":1}'); put++; }
      for (const h of asked.slice(0, 4)) this.sql(`UPDATE lk SET n=max(n,${NEED}) WHERE dom=?`, bareHost(h));
    });
    const add = now - (+this.kv('grow') || 0) > 36e5 ? this.grow({ now }).add : 0; return { put, add };
  }
  grow({ now = Date.now(), max = HOURLY } = {}) {
    this.put('grow', now); const room = FOUND - this.found(), rows = room > 0 ? this.all(`SELECT dom,name,n FROM lk WHERE n>=${NEED} ORDER BY n DESC LIMIT ?`, Math.min(max, room)) : [];
    this.tx(() => {
      for (const r of rows) { this.sql('INSERT OR IGNORE INTO host(name,kind,w,cap,js) VALUES(?,?,?,?,?)', r.name, kindOf(r.dom), r.n >= 8 ? .5 : r.n >= 5 ? .4 : .3, r.n >= 8 ? 250 : r.n >= 5 ? 150 : 80, '{"found":1}'); this.sql('DELETE FROM lk WHERE dom=?', r.dom); }
      this.sql(`DELETE FROM lk WHERE dom IN (SELECT dom FROM lk WHERE n<${NEED} AND at<? LIMIT 3000)`, now - 60 * DAY); // มีคนลิงก์ไปหาแค่หนึ่งหรือสองเจ้าของมานานแล้ว
    });
    return { add: rows.length };
  }
  // ---------- ชื่อนี้คือเว็บไหน ----------
  // names = คำอังกฤษในคำถาม เทียบกับชื่อโดเมน (jib → www.jib.co.th) · words = ชื่อเรื่องทุกภาษา เทียบกับชื่อและคำแนะนำตัวบนหน้าแรกของทุกเว็บ (บำรุงราษฎร์ → www.bumrungrad.com)
  // คำที่พบทั่วไป (iPhone, เก้าอี้) หรือมีอยู่บนหน้าแรกของหลายเว็บ (เชียงใหม่) ไม่ใช่ชื่อของเว็บใดเว็บหนึ่ง: ไม่เดา
  // hosts = เว็บทางการที่รู้อยู่แล้ว (KNOWN): ขอแค่สถานะ · sure = ชื่อตรงกับชื่อเว็บ ไม่ได้เดาจากคำบนหน้า
  who({ hosts = [], names = [], words = [], k = 2 }) {
    if (!this.kv('home')) this.tx(() => { for (const r of this.all('SELECT id,name FROM host WHERE n>0')) { const d = this.one('SELECT title,lead FROM doc WHERE uid=?', pageId('https://' + r.name + '/')); if (d) this.sql('INSERT OR REPLACE INTO home(h,t) VALUES(?,?)', r.id, ` ${indexText(d.title, 400)} ~ ${indexText(d.lead.slice(0, 260), 400)} `); } this.put('home', 1); });
    const out = new Map(), row = (r, s, q, sure = false) => { const o = out.get(r.id); if (!o || o.s < s) out.set(r.id, { name: r.name, kind: r.kind, w: r.w, n: r.n, st: r.st, fail: r.fail || 0, s: +s.toFixed(3), q, sure }); }, N = Math.max(1, this.one('SELECT max(id) m FROM doc')?.m || 1);
    for (const h of hosts.slice(0, 2)) { const r = this.site(h); if (r) row({ ...r, name: h }, 3, h, true); } if (out.size) return { hosts: [...out.values()] };
    for (const { w: n, two } of names.slice(0, 6)) { if (!two && this.df({ w: stem(n) }) > N * .01) continue; /* bangkok, hotel: คำทั่วไป ไม่ใช่ชื่อแบรนด์ */ const l = 'com co.th in.th th co or.th go.th ac.th net org io ai app dev me'.split(' ').flatMap(t => [`${n}.${t}`, `www.${n}.${t}`]); for (const r of this.all(`SELECT id,name,kind,w,n,st,fail FROM host WHERE name IN (${l.map(() => '?').join()})`, ...l)) row(r, 1 + r.w + (/\.th$/.test(r.name) ? .2 : 0) + (two ? .5 : 0), n, true); }
    const T = words.slice(0, 5).map(t => { const df = this.df(t); return { f: [t.w, ...(t.alt || [])].filter(x => x[0] !== '=').slice(0, 6), v: Math.log(1 + N / (df + 1)), df }; }).filter(t => t.f.length), sum = T.reduce((a, t) => a + t.v, 0), rare = T.reduce((a, t) => (!a || t.v > a.v ? t : a), null);
    if (T.length && !out.size && rare.df <= Math.max(30, N * .01)) {
      const has = f => '(' + f.map(() => 'instr(t,?)>0').join(' OR ') + ')', arg = f => f.map(x => ` ${x} `), l = this.all(`SELECT o.t, h.id,h.name,h.kind,h.w,h.n,h.st,h.fail FROM home o JOIN host h ON h.id=o.h WHERE ${has(rare.f)} LIMIT 400`, ...arg(rare.f));
      const near = l.map(r => { const [title, desc] = r.t.split(' ~ ').map(x => ` ${x} `); return { r, m: T.reduce((a, t) => a + (arg(t.f).some(x => title.includes(x)) ? 1 : arg(t.f).some(x => (desc || '').includes(x)) ? .6 : 0) * t.v, 0) / sum }; }).filter(x => x.m >= .55); if (near.length <= 8) for (const { r, m } of near) row(r, m * .7 + r.w * .3, rare.f[0]);
      // เจ้าของชื่อมักต่อท้ายชื่อตัวเองไว้ทุกหน้า ("แผนกหัวใจ | โรงพยาบาลบำรุงราษฎร์"): เว็บที่ชื่อเรื่องส่วนใหญ่มีคำนี้
      const need = T.filter(t => t.v >= rare.v * .35).sort((a, b) => b.v - a.v).slice(0, 3).map(t => `{title} : (${t.f.map(quote).join(' OR ')})`).join(' AND ');
      for (const r of this.all('SELECT h.id,h.name,h.kind,h.w,h.n,h.st,h.fail,count(*) c FROM (SELECT rowid FROM fx WHERE fx MATCH ? LIMIT 3000) f JOIN doc d ON d.id=f.rowid JOIN host h ON h.id=d.h GROUP BY h.id ORDER BY c DESC LIMIT 6', need)) { const part = r.c / Math.max(6, r.n); if (r.c >= 3 && part >= .3) row(r, .35 + Math.min(.4, part * .5) + r.w * .3, rare.f[0]); }
    }
    return { hosts: [...out.values()].sort((a, b) => b.s - a.s).slice(0, k) };
  }
  found() { return this.one(`SELECT count(*) n FROM host WHERE st='' AND instr(js,'"found":1')>0`).n; }

  // ---------- แจกงานเก็บหน้าเว็บ ----------
  // หนึ่งเว็บอยู่ในมือผู้เก็บได้ทีละคน (lease) จึงไม่มีทางยิงเว็บเดียวกันพร้อมกันสองทาง
  lease({ n = 30, per = 45, now = Date.now(), hold = 100000, ver = '' }) {
    if (ver && this.kv('seed') !== ver) { if (now - (this.seeding || 0) > 120e3) { this.seeding = now; return { hosts: [], seed: false }; } } // รายชื่อเว็บรุ่นใหม่: ให้ตัวเก็บตัวเดียวส่งเข้ามา ตัวอื่นทำงานตามปกติ
    if (now - (this.paired || 0) > 36e5) try { if (!this.merge(now)) this.paired = now; } catch (e) { this.paired = now; console.log('search merge', String(e.message).slice(0, 120)); } // ชั่วโมงละครั้ง ทีละ 12 เว็บจนหมด · รวมไม่ได้ต้องไม่ทำให้การเก็บหยุด
    this.purge(300); this.sql(`UPDATE host SET st='', why='', fail=0 WHERE st NOT IN ('','off') AND due<=?`, now); // เว็บที่เคยปิดประตูหรือล่ม: ครบกำหนดแล้วลองถามใหม่
    const got = new Map(), dom = new Map(); for (const h of this.all('SELECT name FROM host WHERE lease>?', now)) dom.set(domainOf(h.name), (dom.get(domainOf(h.name)) || 0) + 1);
    const take = (kind, k, top) => { let left = k; if (left > 0) for (const h of this.all(`SELECT * FROM host INDEXED BY host_due WHERE st='' AND kind=? AND due<=? AND lease<?${top ? ' AND w>=0.7 ORDER BY due - w*max(0,min(cap-n,10000))*120' : ' ORDER BY due'} LIMIT ?`, kind, now, now, k * 4)) { const d = domainOf(h.name); if (left <= 0) break; if (got.has(h.id) || (dom.get(d) || 0) >= 2) continue; dom.set(d, (dom.get(d) || 0) + 1); got.set(h.id, h); left--; } }; // เจ้าของเดียวกันไม่เกิน 2 เว็บย่อยพร้อมกัน · เว็บใหญ่ที่ยังขาดหลายพันหน้าได้คิวถี่กว่า (ล่วงหน้าไม่เกิน 20 นาที) เพราะอ่านได้แค่วินาทีละหน้า
    for (const [kind, share] of LANES) { const k = Math.ceil(n * share), had = got.size; take(kind, Math.ceil(k * .7), true); take(kind, k - (got.size - had)); } // เว็บสำคัญได้ 7 ใน 10 ที่ ไม่ต้องรอเว็บเล็กหลายพันเว็บครบรอบก่อน
    for (const [kind] of LANES) if (got.size < n) take(kind, n - got.size);
    // ตัวเก็บทำทันแค่ช่วงต้นของรายการ จึงสลับเว็บแต่ละแบบตามส่วนแบ่ง ไม่ให้ข่าวกับโค้ดนำอยู่หัวแถวทั้งหมด
    const at = {}, seat = new Map([...got.values()].map(h => [h, ((at[h.kind] = (at[h.kind] || 0) + 1) - .5) / (LANES.find(x => x[0] === h.kind)?.[1] || .2)]));
    const list = [...got.values()].sort((a, b) => seat.get(a) - seat.get(b)).slice(0, n), out = [];
    this.tx(() => { for (const h of list) { this.sql('UPDATE host SET lease=? WHERE id=?', now + hold, h.id); out.push({ id: h.id, name: h.name, kind: h.kind, w: h.w, cap: h.cap, n: h.n, fail: h.fail, js: JSON.parse(h.js || '{}'), urls: this.all('SELECT p,uid,url,at FROM q WHERE h=? ORDER BY p LIMIT ?', h.id, per) }); } });
    return { hosts: out, seed: true };
  }
  stale({ h, before, n = 45 }) { return { urls: this.all('SELECT -1 p,uid,url,at FROM doc WHERE h=? AND seen<? ORDER BY seen LIMIT ?', h, before, Math.min(60, n)) }; } // หน้าที่อ่านไว้นานที่สุด
  next({ h, per = 45 }) { return { urls: this.all('SELECT p,uid,url,at FROM q WHERE h=? ORDER BY p LIMIT ?', h, per) }; }
  // เข้าคิวเฉพาะหน้าที่ยังไม่มี หรือแก้ไขหลังวันที่เราอ่านครั้งก่อน · urls = [[uid, url, วันที่, ลำดับความสำคัญ]]
  plan({ h, urls = [], room = 600, now = Date.now() }) {
    const host = this.one('SELECT n,cap,kind,w FROM host WHERE id=?', h); if (!host) return { added: 0, known: 0 };
    let added = 0, known = 0, left = Math.max(0, room - this.one('SELECT count(*) n FROM q WHERE h=?', h).n); const full = host.n >= host.cap || this.full(host), cut = [];
    this.tx(() => {
      for (let i = 0; i < urls.length; i++) {
        const [uid, url, at, p] = urls[i], d = this.one('SELECT seen,at FROM doc WHERE uid=?', uid);
        if (d ? !(at && at > d.seen + 36e5) : (this.one('SELECT till FROM skip WHERE uid=?', uid)?.till > now)) { known++; continue; }
        if (!d && full && !(at > now - 45 * DAY)) continue; // เต็มโควตาแล้ว รับเพิ่มเฉพาะหน้าใหม่ (หน้าเก่าสุดจะถูกถอดออกแทน)
        if (left <= 0) { cut.push(i); break; }
        const w = this.one('SELECT p FROM q WHERE h=? AND uid=?', h, uid); if (w && w.p <= p) continue; // อยู่ในคิวแล้ว
        if (w) { this.sql('UPDATE q SET p=?, at=max(at,?) WHERE h=? AND uid=?', p, at || 0, h, uid); continue; } // เจอทางที่ด่วนกว่า (เช่น feed): เลื่อนขึ้นมา
        this.sql('INSERT INTO q(h,p,uid,url,at) VALUES(?,?,?,?,?)', h, p, uid, url, at || 0); left--; added++;
      }
    });
    return { added, known, stop: cut.length ? cut[0] : -1, left };
  }
  // ผลของการเก็บหนึ่งรอบ: หน้าใหม่ หน้าที่ไม่ใช้ และสถานะของเว็บ
  save({ docs = [], drop = [], done = [], now = Date.now(), log = null }) {
    let put = 0;
    this.tx(() => {
      for (const d of docs) { this.insert(d, now); put++; }
      for (const [h, p, uid, days] of drop) { if (p >= 0) this.sql('DELETE FROM q WHERE h=? AND uid=?', h, uid); if (days) { this.sql('INSERT INTO skip(uid,till) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET till=excluded.till', uid, now + days * DAY); if (days >= 30) this.erase(uid); } }
      for (const x of done) {
        const old = this.one('SELECT n,cap,kind,w FROM host WHERE id=?', x.id), was = old?.n || 0, rest = old && manual(old) && old.cap - was > 300 ? 0 : 90e3; if (!x.st && !x.fail && x.due > now + rest && this.one('SELECT 1 x FROM q WHERE h=? LIMIT 1', x.id)) x.due = now + rest; // ยังมีหน้ารออยู่ในคิว: กลับมาเก็บต่อใน 90 วินาที · คู่มือโค้ดหลักที่ยังขาดหลายร้อยหน้าต่อได้ทันที (ยังไม่เกินวินาทีละหน้า)
        this.sql('UPDATE host SET lease=0, due=?, fail=?, st=?, why=?, js=?, kind=coalesce(?,kind), n=(SELECT count(*) FROM doc WHERE h=host.id) WHERE id=?', x.due, x.fail || 0, x.st || '', String(x.why || '').slice(0, 80), JSON.stringify(x.js || {}), x.kind || null, x.id);
        const h = this.one('SELECT n,cap,kind,w FROM host WHERE id=?', x.id), over = h ? Math.max(h.n > h.cap * 1.05 ? h.n - h.cap : 0, this.full(h) ? h.n - was : 0) : 0;
        if (over > 0) { let k = Math.min(400, over); for (const dated of ['>', '=']) for (const o of k > 0 ? this.all(`SELECT uid FROM doc WHERE h=? AND at${dated}0 ORDER BY at LIMIT ?`, x.id, k) : []) { this.erase(o.uid); k--; } this.sql('UPDATE host SET n=(SELECT count(*) FROM doc WHERE h=host.id) WHERE id=?', x.id); } // หน้าที่ไม่มีวันที่ (คู่มือ หน้าบริการ) ออกทีหลังสุด
      }
      if (log) { const k = 'log' + dayTag(now), o = JSON.parse(this.kv(k) || '{}'); for (const [a, b] of Object.entries(log)) o[a] = (o[a] || 0) + b; this.put(k, JSON.stringify(o)); }
    });
    return { put };
  }
  // เว็บที่ขอไม่ให้ค้น (asked) ถูกแอดมินปิด (off) หรือกลายเป็นเว็บขยะ (junk): ไม่โผล่ในผลค้นทันที (ดู find) และหน้าที่เก็บไว้ถูกลบออกทีละชุด · เว็บที่ปิดประตูใส่บอต (blocked) ไม่โผล่เหมือนกัน แต่หน้ายังอยู่ เผื่อเปิดให้อีก
  purge(max = 300) { let left = max; for (const h of this.all(`SELECT id FROM host WHERE st IN ('asked','off','junk') AND n>0 LIMIT 5`)) { if (left <= 0) break; this.tx(() => { for (const o of this.all('SELECT uid FROM doc WHERE h=? LIMIT ?', h.id, left)) { this.erase(o.uid); left--; } this.sql('DELETE FROM q WHERE h=?', h.id); this.sql('UPDATE host SET n=(SELECT count(*) FROM doc WHERE h=?) WHERE id=?', h.id, h.id); }); } return max - left; }
  // เว็บเปลี่ยนกฎใน robots.txt: ถอดหน้าที่ตอนนี้ห้ามอ่านออกจากคลัง
  prune({ h, rules = [], max = 3000 }) {
    const bad = this.all('SELECT uid,url FROM doc WHERE h=?', h).filter(d => { const x = new URL(d.url); return !robotsAllow(rules, x.pathname + x.search); });
    this.tx(() => { for (const d of bad.slice(0, max)) this.erase(d.uid); }); return { n: Math.min(bad.length, max), more: bad.length > max };
  }
  gone({ uids = [], now = Date.now() }) { let n = 0; this.tx(() => { for (const u of uids.slice(0, 50)) { if (this.erase(u)) n++; this.sql('INSERT INTO skip(uid,till) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET till=excluded.till', u, now + 60 * DAY); } }); return { n }; } // เปิดตอนตอบคำถามแล้วพบว่าหน้าหายไป
  erase(uid) { const o = this.one('SELECT id FROM doc WHERE uid=?', uid); if (o) { this.sql('DELETE FROM fx WHERE rowid=?', o.id); this.sql('DELETE FROM doc WHERE id=?', o.id); } return o; }
  // d = { h, p, uid, url, title, lead, at, th, t, s, b, g } · t s b = คำของชื่อ ที่อยู่ เนื้อ (แยกคำมาแล้ว) g = ป้ายกรอง
  insert(d, now) {
    this.erase(d.uid); const id = (this.one('SELECT max(id) m FROM doc')?.m || 0) + 1;
    this.sql('INSERT INTO doc(id,uid,h,url,title,lead,at,seen,th) VALUES(?,?,?,?,?,?,?,?,?)', id, d.uid, d.h, d.url, d.title, d.lead || '', d.at || 0, d.seen || now, d.th ? 1 : 0);
    this.sql('INSERT INTO fx(rowid,title,slug,body,tag) VALUES(?,?,?,?,?)', id, d.t || '', d.s || '', d.b || '', d.g || '');
    if (d.h) this.sql('DELETE FROM q WHERE h=? AND uid=?', d.h, d.uid);
    if (d.h && /^https:\/\/[^/]+\/$/.test(d.url)) this.sql('INSERT OR REPLACE INTO home(h,t) VALUES(?,?)', d.h, ` ${d.t || ''} ${d.s || ''} ~ ${String(d.b || '').split(' ').slice(0, 45).join(' ')} `); // หน้าแรก: ใช้หาว่าชื่อไหนเป็นของเว็บไหน (who)
  }
  // นำเข้าหน้าที่เก็บไว้แล้วเป็นชุด (ใช้ตอนตั้งต้นคลัง) · ข้ามหน้าที่มีอยู่
  bulk({ docs = [], now = Date.now() }) {
    let put = 0; const ids = new Map(), touched = new Set();
    this.tx(() => {
      for (const d of docs) {
        if (!ids.has(d.host)) ids.set(d.host, this.site(d.host)?.id || 0);
        const h = ids.get(d.host); if (!h || this.one('SELECT 1 x FROM doc WHERE uid=?', d.uid)) continue;
        this.insert({ ...d, h, p: -1 }, now); touched.add(h); put++;
      }
      for (const h of touched) this.sql('UPDATE host SET n=(SELECT count(*) FROM doc WHERE h=?) WHERE id=?', h, h);
    });
    return { put };
  }

  // ---------- ค้น ----------
  count(x, now) { const m = this.dfs ||= new Map(), o = m.get(x); if (o && o.till > now) return o.n; if (m.size > 20000) m.clear(); const n = this.one('SELECT doc FROM fxv WHERE term=?', x)?.doc || 0; m.set(x, { n, till: now + (n > 50 ? 36e5 : 6e4) }); return n; } // คำนี้อยู่ในกี่หน้า: SQLite ต้องไล่อ่านทั้งรายการของคำนั้น จึงจำไว้ 1 ชั่วโมง (คำที่พบน้อย 1 นาที)
  df(t, now = Date.now()) { let n = 0; for (const w of new Set([t.w, ...(t.alt || [])])) n += Math.min(...w.split(' ').map(x => this.count(x, now))); return n; }
  kin(s, now) { // รูปอื่นของคำอังกฤษที่มีอยู่จริงในคลัง (limit → limits) · จำไว้ 6 ชั่วโมงในหน่วยความจำ
    const m = this.kins ||= new Map(), o = m.get(s); if (o && o.till > now) return o.l; if (m.size > 5000) m.clear();
    const all = this.all('SELECT term, doc FROM fxv WHERE term>=? AND term<? ORDER BY doc DESC LIMIT 60', s, s + '{').filter(r => stem(r.term) === s), l = all.filter(r => r.doc >= all[0].doc * .06).slice(0, 4).map(r => r.term); // รูปที่พบน้อยมากไม่คุ้มเวลาค้น
    m.set(s, { l, till: now + 6 * 36e5 }); return l;
  }
  forms(t, now) { const all = [t.w, ...(t.alt || [])], add = [...new Set(all.filter(w => /^[a-z]{3,}$/.test(w)).map(stem))].filter(s => s.length > 3).flatMap(s => this.kin(s, now)).filter(x => !all.includes(x)); return add.length ? { ...t, alt: [...(t.alt || []), ...add] } : t; }
  // terms = [{ w, alt }] คำสำคัญ · soft = คำทั่วไปที่ใช้ให้คะแนนเพิ่ม · days = เอาเฉพาะช่วงวันล่าสุดก่อน · sites = เฉพาะเว็บ
  // model = [ชื่อ, เลขรุ่น] ที่ต้องเจอติดกัน (Windows 12)
  find({ terms = [], model = [], days = 0, sites = [], kinds = [], k = 40, now = Date.now() }) {
    const t0 = Date.now(), N = Math.max(1, this.one('SELECT max(id) m FROM doc')?.m || 1), idf = {};
    const T = terms.slice(0, 14).map(x => { const t = this.forms(x, now), df = this.df(t, now), v = Math.log(1 + (N - Math.min(N, df) + .5) / (df + .5)); idf[t.w] = +v.toFixed(3); return { ...t, ask: !!x.ask, df, v }; });
    const have = T.filter(t => t.df > 0).sort((a, b) => b.v - a.v).slice(0, 8), hits = new Map(), total = T.reduce((a, t) => a + t.v, 0) || 1;
    if (!have.length) return { hits: [], idf, n: N, ms: Date.now() - t0 };
    const term = t => { const a = [t.w, ...(t.alt || [])].map(quote); return a.length > 1 ? `(${a.join(' OR ')})` : a[0]; };
    const alts = new Map(T.map(t => [t.w, t.alt || []])), given = new Map(terms.map(t => [t.w, t.alt || []])), said = w => { const a = alts.get(w) || [], g = given.get(w) || []; return w[0] === '=' ? a.slice(0, 3) : /^[a-z]{4,}$/.test(w) ? [...new Set([...(g.length ? g : [w]), ...a])].slice(0, 2) : [w]; }; // ชื่อกับเลขรุ่นที่ติดกันต้องเป็นคำที่หน้าเว็บเขียนจริง ไม่ใช่แกนคำหรือชื่อกลุ่ม
    const tags = [], or = (...x) => `tag : (${x.map(quote).join(' OR ')})`;
    if (sites.length) tags.push(or(...sites.map(siteTag))); if (kinds.length) tags.push(or(...kinds.map(x => 'k' + x)));
    const done = new Set(), run = (list, extra, lim, step) => {
      const key = list.map(t => t.w).sort().join(' ') + '|' + extra; if (done.has(key)) return; done.add(key);
      const every = l => `{title slug body} : (${l.map(term).join(' AND ')})`, only = l => [every(l), ...tags, ...(extra ? [extra] : [])].join(' AND '), m = only(list), cov = list.reduce((a, t) => a + t.v, 0) / total;
      // bm25 นับทุกคำในคำสั่งใหม่ทั้งคลังทุกครั้ง คำที่พบบ่อยจึงแพงที่สุดแต่แทบไม่มีผลต่ออันดับ: หาหน้าที่มีครบทุกคำก่อน (ถูก) แล้วจัดอันดับด้วยคำที่พบน้อยเท่านั้น (อย่างน้อย 2 คำ)
      const few = list.filter(t => t.df <= Math.max(2000, N * .02)), by = few.length > 1 ? few : [...list].sort((a, b) => a.df - b.df).slice(0, 2), S = 'SELECT rowid id, bm25(fx, 9, 4, 1, 0) s FROM fx WHERE fx MATCH ?', IN = 'AND +rowid IN (SELECT value FROM json_each(?))', ids = l => JSON.stringify(l.map(r => r.id));
      let rows = this.all('SELECT rowid id FROM fx WHERE fx MATCH ? LIMIT 301', m); if (!rows.length) return;
      if (rows.length <= 300) rows = this.all(`${S} ${IN} ORDER BY s LIMIT ?`, every(by), ids(rows), lim);
      else { rows = this.all(`${S} ORDER BY s LIMIT 400`, only(by)); if (by.length < list.length) { const ok = new Set(this.all(`SELECT rowid id FROM fx WHERE fx MATCH ? ${IN}`, m, ids(rows)).map(r => r.id)); rows = rows.filter(r => ok.has(r.id)); } }
      for (const r of rows.slice(0, lim)) { const o = hits.get(r.id); if (!o || o.cov < cov - 1e-6) hits.set(r.id, { id: r.id, s: -r.s, cov: Math.max(cov, o?.cov || 0), step }); }
    };
    const near = n => or(...Array.from({ length: n + 1 }, (_, i) => dayTag(now - (i - 1) * DAY))); // วันนี้ย้อนหลัง n-1 วัน (เผื่อเว็บลงวันที่ล่วงหน้า 1 วัน)
    if (days) { run(have, near(Math.min(days, 45)), 30, 'new'); if (hits.size < 6 && have.length > 1) run(have.slice(0, -1), near(Math.min(days, 45)), 20, 'new'); }
    run(have, '', k, 'all');
    // คำถามยาว: คนกับ AI เขียนเรื่องหลักไว้ก่อน จึงหาหน้าที่มี 2-4 คำแรกที่เป็นชื่อเรื่อง · มีเลขรุ่นต้องเจอชื่อกับเลขติดกัน (Windows 12)
    // และถ้ามีคำที่พบน้อยมาก (ชื่อฟังก์ชัน รหัสข้อผิดพลาด) หาหน้าที่มีคำนั้น คู่กับคำที่พบน้อยรองลงมา และคำนั้นคำเดียว: คำพวกนี้มักอยู่ท้ายคำถาม แต่ชี้หน้าที่ใช่ได้แม่นที่สุด
    if (T.length > 5) {
      const rare = have.filter(t => !t.ask && !/^v?\d+$/.test(t.w)); if (rare[0]?.df <= Math.max(20, N * .0005)) for (const n of [3, 2, 1]) run(rare.slice(0, n), '', n > 1 ? 20 : 12, 'rare');
      const lead = T.filter(t => t.df > 0 && !t.ask && !/^v?\d+$/.test(t.w)); for (const n of [4, 3, 2]) if (lead.length >= n) run(lead.slice(0, n), '', 25, 'lead');
      for (const [a, b] of model.slice(0, 2)) { const more = lead.filter(t => t.w !== a).slice(0, 1), x = `{title slug body} : (${said(a).map(s => quote(s + ' ' + b)).join(' OR ')})`, A = T.find(t => t.w === a && t.df > 0); if (A) for (const l of more.length ? [[A, ...more], [A]] : [[A]]) run(l, x, 25, 'model'); }
    }
    const core = have.filter(t => !/^v?\d+$/.test(t.w)); if (core.length > 1 && core.length < have.length) run(core, '', 25, 'less'); // เลขรุ่นและปี: หน้าที่ตรงเรื่องอาจไม่ได้เขียนเลขไว้
    if (hits.size < k * .6 && have.length > 1) for (let i = have.length - 1; i >= 0 && hits.size < k * 1.5; i--) run(have.filter((_, j) => j !== i), '', 20, 'less'); // ตัดคำที่พบบ่อยสุดออกทีละคำ
    if (hits.size < k * .4 && have.length > 3) for (const c of [[0, 1], [0, 2], [1, 2], [0, 3]]) if (hits.size < k) run(c.map(i => have[i]), '', 15, 'few');
    if (hits.size < 5) run(have.slice(0, 1), '', 12, 'one');
    const top = [...hits.values()].sort((a, b) => b.cov - a.cov || b.s - a.s).slice(0, k * 2), out = [];
    for (const x of top) { const d = this.one('SELECT d.url,d.title,d.lead,d.at,d.seen,d.th,h.name host,h.kind,h.w FROM doc d JOIN host h ON h.id=d.h WHERE d.id=? AND h.st NOT IN (\'asked\',\'off\',\'junk\',\'blocked\')', x.id); if (d) out.push({ ...d, s: +x.s.toFixed(3), cov: +x.cov.toFixed(3), step: x.step }); }
    return { hits: out, idf, n: N, ms: Date.now() - t0 };
  }
  stats({ now = Date.now() } = {}) {
    const c = this.one(`SELECT count(*) hosts, sum(n>0) withdocs, sum(n) docs, sum(st='' AND due<=${+now}) due FROM host`), days = [];
    for (let i = 0; i < 7; i++) { const v = this.kv('log' + dayTag(now - i * DAY)); if (v) days.push({ day: dayTag(now - i * DAY).slice(1), ...JSON.parse(v) }); }
    return { ...c, max: this.max(), facts: Object.fromEntries(this.all("SELECT k,v FROM kv WHERE k>='fact:' AND k<'fact;'").map(x => [x.k.slice(5), JSON.parse(x.v).at || 0])), queue: this.one('SELECT count(*) n FROM q').n, bytes: this.q.databaseSize, by: this.all('SELECT kind, count(*) hosts, sum(n) docs FROM host GROUP BY kind'), st: this.all(`SELECT st, count(*) n FROM host WHERE st<>'' GROUP BY st ORDER BY n DESC`), days, seed: this.kv('seed') || '', found: this.found(), heard: this.one('SELECT count(*) n FROM lk').n };
  }
}
