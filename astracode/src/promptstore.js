// ข้อความระบบที่แก้จากหลังบ้าน (หน้า System prompt) · ค่าเดิมอยู่ในโค้ด (layers.js) ที่นี่เก็บเฉพาะชิ้นที่ถูกแก้
// settings.prompt_edits = { '<id>' หรือ '<id>@uncen': { text } | { off: 1 } } · at = เวลาที่บันทึก · was = ลายนิ้วมือของค่าเดิมในโค้ดตอนนั้น · ประวัติทุกครั้งที่บันทึกอยู่ในตาราง prompt_log
// Worker จำค่าไว้ไม่เกิน 60 วินาที: แก้แล้วทุกคำขอใช้ข้อความใหม่ภายใน 1 นาที · อ่านไม่ได้ = ใช้ค่าล่าสุดที่มี หรือค่าเดิมในโค้ด ไม่ทำให้แชตล้ม
import { dbKey, schemaOnce } from './core.js';
import { PIECES, baseText, pieceOf } from './layers.js';

const KEEP = 60e3, NONE = { at: 0, edits: {}, uncen: false }, kept = new Map();
export const UNCEN_KEY = 'uncen_layers'; // '1' = สาย Uncen ใช้ข้อความแบบชั้น · อย่างอื่น = ข้อความเดิมที่เจ้าของอนุมัติไว้
/** { edits, uncen } ของตอนนี้ · fresh = อ่านใหม่จากฐานข้อมูล (หน้าหลังบ้านต้องเห็นค่าที่เพิ่งบันทึกจากเครื่องอื่น) */
export async function loadPrompts(env, now = Date.now(), fresh = false) {
  const k = dbKey(env.DB), had = kept.get(k); if (had && !fresh && now - had.at < KEEP) return had;
  const rows = await env.DB.prepare("SELECT key,value FROM settings WHERE key IN ('prompt_edits','uncen_layers')").all().then(r => r.results).catch(() => null); if (!rows) return had || NONE;
  const at = n => rows.find(r => r.key === n)?.value; let edits = {}; try { edits = JSON.parse(at('prompt_edits') || '{}') || {}; } catch { edits = had?.edits || {}; }
  const P = { at: now, edits, uncen: at(UNCEN_KEY) === '1' }; kept.set(k, P); return P;
}
/** ชื่อที่ใช้เก็บข้อความของชิ้น: ฉบับ Uncen แยกเฉพาะชิ้นที่มีฉบับของตัวเอง (compose ใน layers.js อ่านด้วยชื่อเดียวกัน) */
export const keyOf = (p, uncen = false) => p.id + (uncen && p.u !== undefined ? '@uncen' : '');
/** ข้อความของชิ้นเดียวตามที่ใช้อยู่ ไม่อ่านฐานข้อมูล (สำหรับจุดที่เติมตอนส่งถึงผู้ให้บริการ) */
export const pieceNow = (env, id, uncen = false) => { const p = pieceOf(id), e = p.lock ? null : kept.get(dbKey(env.DB))?.edits?.[keyOf(p, uncen)]; return e ? (e.off ? '' : e.text) : baseText(p, uncen) || ''; };

const SQL = 'CREATE TABLE IF NOT EXISTS prompt_log (id INTEGER PRIMARY KEY AUTOINCREMENT, piece TEXT NOT NULL, act TEXT NOT NULL, text TEXT, at INTEGER NOT NULL, by_id INTEGER)';
const table = env => schemaOnce(env, 'promptlog', SQL, () => env.DB.batch([env.DB.prepare(SQL), env.DB.prepare('CREATE INDEX IF NOT EXISTS prompt_log_piece ON prompt_log(piece, id)')]));
export const MAX_TEXT = 12000;
const mark = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
/** ค่าเดิมในโค้ดเปลี่ยนไปหลังจากที่แก้ชิ้นนี้ (อัปเดตเว็บทับค่าเดิม แต่ข้อความที่แก้ยังใช้อยู่): หน้าแก้ไขบอกให้ดูใหม่ */
export const baseMoved = (p, e, uncen = false) => !!e?.was && e.was !== mark(baseText(p, uncen) ?? '');
/** บันทึกหนึ่งชิ้น · o = { text } | { off: true } | { reset: true } · uncen = ฉบับของสาย Uncen (เฉพาะชิ้นที่มีฉบับแยก) → { ok, error } */
export async function savePiece(env, uid, id, o = {}, uncen = false) {
  const p = pieceOf(id); if (!p) return { error: 'ไม่พบข้อความชิ้นนี้' };
  if (p.lock) return { error: 'ชิ้นนี้ล็อกไว้ แก้จากหลังบ้านไม่ได้' };
  if (uncen && p.u === undefined) return { error: 'ชิ้นนี้ใช้ข้อความเดียวกันทุกโมเดล' };
  const text = String(o.text ?? '').replace(/\r\n/g, '\n').trim(), key = keyOf(p, uncen), base = baseText(p, uncen) ?? '', act = o.reset || (!o.off && text === base) ? 'reset' : o.off ? 'off' : 'edit';
  if (act === 'edit') {
    if (!text) return { error: 'ข้อความว่าง: ถ้าไม่ต้องการส่งชิ้นนี้ ให้กดปิด' }; if (text.length > MAX_TEXT) return { error: `ยาวเกิน ${MAX_TEXT.toLocaleString('en')} ตัวอักษร` };
    const bad = [...text.matchAll(/\{\{(\w*)\}\}/g)].map(x => x[1]).filter(v => !(p.v || []).includes(v)); if (bad.length) return { error: `ชิ้นนี้ไม่มีช่อง {{${bad[0]}}}` };
    const lost = (p.v || []).filter(v => base.includes(`{{${v}}}`) && !text.includes(`{{${v}}}`)); if (lost.length) return { error: `ต้องมี {{${lost[0]}}} อยู่ในข้อความ ระบบใส่ค่าจริงให้ตรงนั้น` };
  }
  await table(env);
  const now = Date.now(), at = `$."${key}"`, edit = act === 'reset' ? null : { ...(act === 'off' ? { off: 1 } : { text }), at: now, was: mark(base) };
  // เขียนเฉพาะชิ้นนี้ในคำสั่งเดียว ไม่อ่านทั้งก้อนมาเขียนทับ: สองหน้าต่างที่บันทึกคนละชิ้นพร้อมกันต้องอยู่ครบทั้งคู่
  const put = edit ? env.DB.prepare("INSERT INTO settings (key,value) VALUES ('prompt_edits',json_set('{}',?1,json(?2))) ON CONFLICT(key) DO UPDATE SET value=json_set(value,?1,json(?2))").bind(at, JSON.stringify(edit)) : env.DB.prepare("UPDATE settings SET value=json_remove(value,?1) WHERE key='prompt_edits'").bind(at);
  await env.DB.batch([put, env.DB.prepare('INSERT INTO prompt_log (piece,act,text,at,by_id) VALUES (?,?,?,?,?)').bind(key, act, act === 'edit' ? text : null, now, uid)]);
  kept.delete(dbKey(env.DB)); return { ok: true, act, edit };
}
/** ประวัติล่าสุดก่อน · key ว่าง = ทุกชิ้น */
export async function pieceLog(env, key = '') {
  await table(env); return (await (key ? env.DB.prepare('SELECT id,piece,act,text,at FROM prompt_log WHERE piece=? ORDER BY id DESC LIMIT 40').bind(key) : env.DB.prepare('SELECT id,piece,act,NULL text,at FROM prompt_log ORDER BY id DESC LIMIT 60')).all()).results;
}
/** หนึ่งบรรทัดของประวัติพร้อมข้อความ · จำนวนครั้งที่แก้ของแต่ละชิ้น */
export async function logRow(env, id) { await table(env); return env.DB.prepare('SELECT id,piece,act,text,at FROM prompt_log WHERE id=?').bind(id).first(); }
export async function logCounts(env) { await table(env); return Object.fromEntries((await env.DB.prepare('SELECT piece, COUNT(*) n FROM prompt_log GROUP BY piece').all()).results.map(r => [r.piece, r.n])); }
export async function setUncen(env, uid, on) {
  await table(env); await env.DB.batch([env.DB.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').bind(UNCEN_KEY, on ? '1' : '0'), env.DB.prepare('INSERT INTO prompt_log (piece,act,text,at,by_id) VALUES (?,?,?,?,?)').bind('uncen_layers', on ? 'on' : 'off', null, Date.now(), uid)]);
  kept.delete(dbKey(env.DB));
}
/** ชิ้นที่เคยแก้ไว้แต่ไม่มีในโค้ดแล้ว (ไม่มีผลกับข้อความที่ส่ง) */
export const strays = edits => Object.keys(edits).filter(k => !PIECES.some(p => p.id === k.replace(/@uncen$/, '')));
