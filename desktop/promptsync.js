// ข้อความระบบของ Agent ที่แอดมินแก้จากหลังบ้านของเว็บ · ตารางเดิมมากับแอป (layers.js) ที่นี่โหลดเฉพาะชิ้นที่แก้ (GET /v1/agent/prompts)
// ใช้ร่วมกันสามที่: แอปคอม โปรแกรมในเทอร์มินัล (cli.js) และเครื่องคลาวด์ (container/server.js)
// ถามเซิร์ฟเวอร์ไม่เกินทุก 10 นาที · ถามไม่ได้หรือคำตอบพัง = ใช้ชุดล่าสุดที่ดี ไม่มีเลยก็ใช้ข้อความที่มากับแอป · งานรอไม่เกิน 3 วินาที
const fs = require('fs'), path = require('path');
const { pieceOf } = require('./layers');
const EVERY = 10 * 60e3, RETRY = 60e3, WAIT = 3000, MAX = 12000, NONE = { edits: {}, uncen: false };

/** เก็บเฉพาะชิ้นที่แอปรุ่นนี้รู้จักและใช้ได้จริง (แอปเก่ากว่าหรือใหม่กว่าเว็บได้) · รูปแบบไม่ใช่ของเรา = null */
function clean(d) {
  if (!d || d.v !== 1 || !d.edits || typeof d.edits !== 'object' || Array.isArray(d.edits)) return null;
  const edits = {}, uncen = d.uncen === true;
  for (const [key, e] of Object.entries(d.edits)) {
    const own = key.endsWith('@uncen'), p = pieceOf(own ? key.slice(0, -6) : key); if (!p || p.lock || !p.at.includes('agent') || (own && (!uncen || p.u === undefined))) continue;
    if (e?.off) edits[key] = { off: 1 };
    else if (typeof e?.text === 'string' && e.text.trim() && e.text.length <= MAX && !(p.v || []).some(v => !e.text.includes(`{{${v}}}`))) edits[key] = { text: e.text };
  }
  return { edits, uncen };
}

/** ตัวโหลดหนึ่งตัวต่อโปรแกรม → ฟังก์ชันที่คืน { edits, uncen } เสมอ ไม่โยน error · key = คีย์ของแอปหรือฟังก์ชันที่คืนคีย์ · file = ที่เก็บชุดล่าสุดไว้ใช้ครั้งหน้า */
function promptSync({ site, key, file = '', fetchImpl = (...a) => fetch(...a), now = Date.now, wait = WAIT }) {
  let good = NONE, tag = '', next = 0, busy = null;
  if (file) try { const d = JSON.parse(fs.readFileSync(file, 'utf8')), c = clean(d); if (c) { good = c; tag = String(d.tag || ''); } } catch { /* ครั้งแรกหรือไฟล์พัง */ }
  const load = async () => {
    const k = typeof key === 'function' ? key() : key; if (!k) return;
    try {
      const r = await fetchImpl(site + '/v1/agent/prompts', { headers: { authorization: 'Bearer ' + k, ...(tag ? { 'if-none-match': tag } : {}) }, signal: AbortSignal.timeout(wait) });
      if (r.status !== 304) {
        const c = r.ok ? clean(await r.json()) : null; if (!c) throw new Error('HTTP ' + r.status);
        good = c; tag = r.headers.get('etag') || '';
        if (file) fs.promises.mkdir(path.dirname(file), { recursive: true }).then(() => fs.promises.writeFile(file, JSON.stringify({ v: 1, tag, ...c }))).catch(() => {});
      }
      next = now() + EVERY;
    } catch { next = now() + RETRY; }
  };
  return async () => {
    if (now() < next) return good;
    let t; await Promise.race([busy ||= load().finally(() => { busy = null; }), new Promise(ok => { t = setTimeout(ok, wait); })]); clearTimeout(t); return good;
  };
}
module.exports = { promptSync, clean };
