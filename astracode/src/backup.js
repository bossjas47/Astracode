// สำรองฐานข้อมูลทั้งก้อนเป็นไฟล์เดียวใน R2: backup/<เวลา>.json.gz
// เนื้อไฟล์คือ JSON { "ตาราง": [แถว, แถว] } รูปเดิม แต่ขึ้นบรรทัดใหม่ทุกแถว จึงอ่านกลับหรือกู้คืนทีละบรรทัดได้โดยไม่ต้องเปิดทั้งก้อน
// อ่าน D1 ทีละไม่เกิน ~4 MB แล้วบีบอัดส่งเข้า R2 ไปเรื่อย ๆ: D1 ตอบได้ไม่เกิน 50 MB ต่อคำสั่ง (ตั้งแต่ 4 พ.ย. 2026) และ Worker มีหน่วยความจำ 128 MB
// เดิม SELECT * ทีละทั้งตาราง พอตารางแชตโตเกินเพดานก็ไม่ได้ไฟล์เลยทั้งชุด
import { BKK, DAY, limited } from './core.js';
import { getSetting, notify } from './billing.js';

const PRE = 'backup/', KEEP = 14, PAGE = 4e6, ROWS = 10000, PART = 6 * 1024 * 1024, HOUR = 3600e3;
const SKIP = new Set(['sessions', 'rate', 'tokens', 'chat_images', 'slip_blobs', 'file_versions', 'api_log', 'events']); // ของชั่วคราว รูป และ log ที่ล้างเองทุก 30/90 วัน
const q = s => '"' + String(s).replaceAll('"', '""') + '"';
const newestFirst = async env => (await env.SLIPS.list({ prefix: PRE })).objects.sort((a, b) => a.key < b.key ? 1 : -1);
const note = (env, detail) => env.DB.prepare("INSERT INTO events (kind,detail,created_at) VALUES ('backup',?,?)").bind(detail, Date.now()).run().catch(() => {});

// ตารางที่ต้องสำรอง: ขนาดต่อแถว (นับเฉพาะคอลัมน์ข้อความ · octet_length อ่านแค่หัวแถว ไม่โหลดเนื้อหา) และ rowid สุดท้ายตอนเริ่ม (แถวที่มาทีหลังรอรอบหน้า)
async function tablesOf(DB) {
  const by = new Map();
  for (const { t, c, ty } of (await DB.prepare("SELECT m.name t, p.name c, p.type ty FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type='table' AND m.name NOT LIKE 'sqlite_%' AND m.name NOT LIKE '_cf_%' ORDER BY m.name, p.cid").all()).results) {
    if (SKIP.has(t)) continue;
    if (!by.has(t)) by.set(t, { t, size: '64' });
    if (!/^(INT|REAL|NUM)/i.test(ty)) by.get(t).size += `+COALESCE(octet_length(${q(c)}),0)`;
  }
  const list = [...by.values()], max = await DB.batch(list.map(x => DB.prepare(`SELECT MAX(rowid) m FROM ${q(x.t)}`)));
  return list.map((x, i) => ({ ...x, max: max[i].results[0]?.m ?? null }));
}
// หนึ่งหน้า = แถวถัดไปเท่าที่รวมกันไม่เกิน PAGE (อย่างน้อย 1 แถว) ในคำสั่งเดียว · D1 ให้ไม่เกิน 1,000 คำสั่งต่อการรันหนึ่งครั้ง
async function* pages(DB, { t, size, max }) {
  const sql = `SELECT t.*, t.rowid __r FROM (SELECT r FROM (SELECT r, SUM(z) OVER (ORDER BY r) s, ROW_NUMBER() OVER (ORDER BY r) k FROM (SELECT rowid r, ${size} z FROM ${q(t)} WHERE rowid>?1 AND rowid<=?2 ORDER BY rowid LIMIT ${ROWS})) WHERE s<=${PAGE} OR k=1) x CROSS JOIN ${q(t)} t ON t.rowid=x.r ORDER BY t.rowid`;
  for (let last = Number.MIN_SAFE_INTEGER; max !== null && last < max;) {
    const rows = (await DB.prepare(sql).bind(last, max).all()).results;
    if (!rows.length) return;
    last = rows.at(-1).__r;
    yield rows;
  }
}

// ข้อความจาก feed → gzip → R2 ทีละชิ้น (R2 บังคับให้ทุกชิ้นยกเว้นชิ้นสุดท้ายเท่ากัน ไม่ต่ำกว่า 5 MiB) · พังกลางทาง = ยกเลิกทั้งไฟล์ ไม่มีไฟล์ครึ่ง ๆ ในรายการ
async function gzUpload(bucket, key, feed) {
  const up = await bucket.createMultipartUpload(key, { httpMetadata: { contentType: 'application/gzip' } });
  const gz = new CompressionStream('gzip'), w = gz.writable.getWriter(), enc = new TextEncoder();
  let failed = null;
  const pump = (async () => {
    const rd = gz.readable.getReader(), buf = new Uint8Array(PART), parts = []; let n = 0, size = 0;
    const flush = async () => { parts.push(await up.uploadPart(parts.length + 1, buf.slice(0, n))); size += n; n = 0; };
    try {
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        for (let i = 0; i < value.length;) { const k = Math.min(PART - n, value.length - i); buf.set(value.subarray(i, i + k), n); n += k; i += k; if (n === PART) await flush(); }
      }
      if (n) await flush();
      return { parts, size };
    } catch (e) { failed = e; rd.cancel(e).catch(() => {}); throw e; } // ปลดฝั่งเขียนที่รออยู่
  })();
  pump.catch(() => {}); // รอผลจริงด้านล่าง
  try {
    await feed(s => w.write(enc.encode(s)));
    await w.close();
    const { parts, size } = await pump;
    await up.complete(parts);
    return size;
  } catch (e) {
    const why = failed || e;
    w.abort(why).catch(() => {}); await up.abort().catch(() => {});
    throw why;
  }
}

// นับแถวต่อตารางจากไฟล์ .json.gz ทีละบรรทัด (แปลง JSON ทุกแถว = รู้ว่าอ่านกลับได้จริง) · ไม่เจอบรรทัดปิดท้าย = ไฟล์ไม่ครบ
async function countRows(body) {
  const rd = new Response(body).body.pipeThrough(new DecompressionStream('gzip')).getReader(), dec = new TextDecoder(), n = {};
  let rest = '', cur = null, end = false;
  const take = l => {
    if (!l || l === '{') return;
    if (l === '}') { end = true; return; }
    if (l === ']' || l === '],') { cur = null; return; }
    if (cur === null) { cur = JSON.parse(l.slice(0, -2)); n[cur] = 0; return; } // "ตาราง":[
    JSON.parse(l.endsWith(',') ? l.slice(0, -1) : l); n[cur]++;
  };
  for (;;) { const { done, value } = await rd.read(); if (done) break; const ls = dec.decode(value, { stream: true }).split('\n'); ls[0] = rest + ls[0]; rest = ls.pop(); ls.forEach(take); }
  take(rest);
  if (!end) throw new Error('ไฟล์ไม่ครบ');
  return n;
}

export async function backup(env) {
  const t0 = Date.now(), key = `${PRE}${new Date(t0).toISOString().replace(/[:.]/g, '-')}.json.gz`, tables = await tablesOf(env.DB), wrote = {};
  const size = await gzUpload(env.SLIPS, key, async put => {
    for (const [i, x] of tables.entries()) {
      let n = 0, out = (i ? ',\n' : '{\n') + JSON.stringify(x.t) + ':[';
      try {
        for await (const rows of pages(env.DB, x)) for (const { __r, ...row } of rows) {
          out += (n++ ? ',\n' : '\n') + JSON.stringify(row);
          if (out.length > 5e5) { await put(out); out = ''; }
        }
      } catch (e) { throw new Error(`${x.t}: ${e.message}`, { cause: e }); }
      await put(out + '\n]'); wrote[x.t] = n;
    }
    await put('\n}\n');
  });
  // อ่านไฟล์กลับมานับทุกครั้ง: ไฟล์ที่อ่านไม่ได้ไม่ถือว่ามีไฟล์ และห้ามลบชุดเก่าทิ้งเพราะมัน
  const back = await countRows((await env.SLIPS.get(key)).body).catch(e => ({ error: e.message })), bad = Object.keys(wrote).filter(t => back[t] !== wrote[t]);
  if (bad.length) { await env.SLIPS.delete(key); throw new Error('อ่านไฟล์กลับมาไม่ครบ: ' + (back.error || bad.join(', '))); }
  const old = (await newestFirst(env)).slice(KEEP);
  if (old.length) await env.SLIPS.delete(old.map(o => o.key));
  await note(env, `สำรองครบ ${tables.length} ตาราง ${Object.values(wrote).reduce((a, n) => a + n, 0).toLocaleString('en-US')} แถว อ่านกลับได้ครบ · ${(size / 1048576).toFixed(1)} MB · ${Math.round((Date.now() - t0) / 1000)} วินาที`);
  return key;
}

// เรียกทุกชั่วโมง: ตี 3 (เวลาไทย) สำรองประจำวัน · พลาดรอบไหนลองใหม่เองทุก 6 ชม. จนได้ไฟล์ · เกิน 2 วันยังไม่ได้จึงเตือนแอดมินวันละครั้งพร้อมสาเหตุ
export async function backupCron(env, now = Date.now()) {
  const last = (await newestFirst(env)).reduce((a, o) => Math.max(a, +new Date(o.uploaded)), 0), age = now - last;
  if (new Date(now + BKK).getUTCHours() !== 3 && (age <= 30 * HOUR || await limited(env, 'backup-retry', 1, 6 * HOUR))) return;
  try { await backup(env); } catch (e) {
    const why = String(e.message).slice(0, 200);
    await note(env, 'สำรองไม่สำเร็จ: ' + why);
    if (age > 2 * DAY && now - (+(await getSetting(env, 'backup_alert_at')) || 0) > DAY) {
      await notify(env, `🗄️ ไม่มีไฟล์สำรองข้อมูลใหม่มา ${last ? Math.floor(age / DAY) + ' วัน' : 'เลย'} ลองใหม่เองแล้วไม่สำเร็จ: ${why}`);
      await env.DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('backup_alert_at',?)").bind(String(now)).run();
    }
    throw e;
  }
}

// ปุ่มตรวจในหลังบ้าน: ไฟล์ล่าสุดอ่านได้ไหม มีตารางครบไหม จำนวนแถวใกล้เคียงฐานข้อมูลตอนนี้ไหม (ไม่กู้คืน ไม่เขียนอะไร)
export async function verifyBackup(env) {
  if (!env.SLIPS) return { ok: false, error: 'ไม่ได้ผูก R2' };
  const last = (await newestFirst(env))[0]; if (!last) return { ok: false, error: 'ยังไม่มีไฟล์สำรอง' };
  let n;
  try {
    const o = await env.SLIPS.get(last.key);
    n = last.key.endsWith('.gz') ? await countRows(o.body) : Object.fromEntries(Object.entries(await o.json()).map(([t, rows]) => [t, rows.length])); // .json = ไฟล์ก่อน 22 ธ.ค. 2026
  } catch (e) { return { ok: false, key: last.key, error: 'อ่านไฟล์ไม่ได้: ' + e.message }; }
  const names = Object.keys(n), live = await Promise.all(names.map(t => env.DB.prepare(`SELECT COUNT(*) n FROM ${q(t)}`).first().catch(() => null)));
  const tables = names.map((t, i) => ({ table: t, backup: n[t], live: live[i]?.n ?? null }));
  const missing = tables.filter(x => x.live === null).map(x => x.table), short = tables.filter(x => x.live != null && x.backup > x.live).map(x => x.table);
  return { ok: !missing.length, key: last.key, at: last.uploaded, size: last.size, tables, missing, note: short.length ? 'ตารางที่ไฟล์สำรองมีแถวมากกว่าตอนนี้ (มีการลบหลังสำรอง): ' + short.join(', ') : '' };
}
