// ข้อความระบบที่แก้จากหลังบ้าน (หน้า System prompt) · ค่าเดิมอยู่ในโค้ด (layers.js) ที่นี่เก็บเฉพาะชิ้นที่ถูกแก้
// settings.prompt_edits = { '<id>' หรือ '<id>@uncen': { text } | { off: 1 } } · ประวัติทุกครั้งที่บันทึกอยู่ในตาราง prompt_log
// Worker จำค่าไว้ไม่เกิน 60 วินาที: แก้แล้วทุกคำขอใช้ข้อความใหม่ภายใน 1 นาที · อ่านไม่ได้ = ใช้ค่าล่าสุดที่มี หรือค่าเดิมในโค้ด ไม่ทำให้แชตล้ม
import { dbKey, schemaOnce } from './core.js';
import { PIECES, baseText, pieceOf } from './layers.js';

const KEEP = 60e3, NONE = { at: 0, edits: {}, uncen: false }, kept = new Map();
export const UNCEN_KEY = 'uncen_layers'; // '1' = สาย Uncen ใช้ข้อความแบบชั้น · อย่างอื่น = ข้อความเดิมที่เจ้าของอนุมัติไว้
/** { edits, uncen } ของตอนนี้ */
export async function loadPrompts(env, now = Date.now()) {
  const k = dbKey(env.DB), had = kept.get(k); if (had && now - had.at < KEEP) return had;
  const rows = await env.DB.prepare("SELECT key,value FROM settings WHERE key IN ('prompt_edits','uncen_layers')").all().then(r => r.results).catch(() => null); if (!rows) return had || NONE;
  const at = n => rows.find(r => r.key === n)?.value; let edits = {}; try { edits = JSON.parse(at('prompt_edits') || '{}') || {}; } catch { edits = had?.edits || {}; }
  const P = { at: now, edits, uncen: at(UNCEN_KEY) === '1' }; kept.set(k, P); return P;
}
/** ข้อความของชิ้นเดียวตามที่ใช้อยู่ ไม่อ่านฐานข้อมูล (สำหรับจุดที่เติมตอนส่งถึงผู้ให้บริการ) */
export const pieceNow = (env, id, uncen = false) => { const p = pieceOf(id), e = p.lock ? null : kept.get(dbKey(env.DB))?.edits?.[id + (uncen && p.u !== undefined ? '@uncen' : '')]; return e ? (e.off ? '' : e.text) : baseText(p, uncen) || ''; };

const SQL = 'CREATE TABLE IF NOT EXISTS prompt_log (id INTEGER PRIMARY KEY AUTOINCREMENT, piece TEXT NOT NULL, act TEXT NOT NULL, text TEXT, at INTEGER NOT NULL, by_id INTEGER)';
const table = env => schemaOnce(env, 'promptlog', SQL, () => env.DB.batch([env.DB.prepare(SQL), env.DB.prepare('CREATE INDEX IF NOT EXISTS prompt_log_piece ON prompt_log(piece, id)')]));
export const MAX_TEXT = 12000;
/** บันทึกหนึ่งชิ้น · o = { text } | { off: true } | { reset: true } · uncen = ฉบับของสาย Uncen (เฉพาะชิ้นที่มีฉบับแยก) → { ok, error } */
export async function savePiece(env, uid, id, o = {}, uncen = false) {
  const p = pieceOf(id); if (!p) return { error: 'ไม่พบข้อความชิ้นนี้' };
  if (p.lock) return { error: 'ชิ้นนี้ล็อกไว้ แก้จากหลังบ้านไม่ได้' };
  if (uncen && p.u === undefined) return { error: 'ชิ้นนี้ใช้ข้อความเดียวกันทุกโมเดล' };
  const text = String(o.text ?? '').replace(/\r\n/g, '\n').trim(), key = id + (uncen ? '@uncen' : ''), base = baseText(p, uncen) ?? '', act = o.reset || (!o.off && text === base) ? 'reset' : o.off ? 'off' : 'edit';
  if (act === 'edit') {
    if (!text) return { error: 'ข้อความว่าง: ถ้าไม่ต้องการส่งชิ้นนี้ ให้กดปิด' }; if (text.length > MAX_TEXT) return { error: `ยาวเกิน ${MAX_TEXT.toLocaleString('en')} ตัวอักษร` };
    const bad = [...text.matchAll(/\{\{(\w*)\}\}/g)].map(x => x[1]).filter(v => !(p.v || []).includes(v)); if (bad.length) return { error: `ชิ้นนี้ไม่มีช่อง {{${bad[0]}}}` };
    const lost = (p.v || []).filter(v => base.includes(`{{${v}}}`) && !text.includes(`{{${v}}}`)); if (lost.length) return { error: `ต้องมี {{${lost[0]}}} อยู่ในข้อความ ระบบใส่ค่าจริงให้ตรงนั้น` };
  }
  await table(env);
  const cur = await env.DB.prepare("SELECT value FROM settings WHERE key='prompt_edits'").first(), edits = JSON.parse(cur?.value || '{}'), now = Date.now();
  if (act === 'reset') delete edits[key]; else edits[key] = act === 'off' ? { off: 1, at: now } : { text, at: now };
  await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('prompt_edits',?)").bind(JSON.stringify(edits)), env.DB.prepare('INSERT INTO prompt_log (piece,act,text,at,by_id) VALUES (?,?,?,?,?)').bind(key, act, act === 'edit' ? text : null, now, uid)]);
  kept.delete(dbKey(env.DB)); return { ok: true, act };
}
/** ประวัติล่าสุดก่อน · key ว่าง = ทุกชิ้น */
export async function pieceLog(env, key = '') {
  await table(env); return (await (key ? env.DB.prepare('SELECT id,piece,act,text,at FROM prompt_log WHERE piece=? ORDER BY id DESC LIMIT 40').bind(key) : env.DB.prepare('SELECT id,piece,act,NULL text,at FROM prompt_log ORDER BY id DESC LIMIT 60')).all()).results;
}
export async function setUncen(env, uid, on) {
  await table(env); await env.DB.batch([env.DB.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').bind(UNCEN_KEY, on ? '1' : '0'), env.DB.prepare('INSERT INTO prompt_log (piece,act,text,at,by_id) VALUES (?,?,?,?,?)').bind('uncen_layers', on ? 'on' : 'off', null, Date.now(), uid)]);
  kept.delete(dbKey(env.DB));
}
/** ชิ้นที่แก้ไว้แต่ค่าเดิมในโค้ดเปลี่ยนไปหลังจากนั้น หรือชิ้นที่ไม่มีในโค้ดแล้ว: หน้าแก้ไขเตือนให้ดูใหม่ */
export const strays = edits => Object.keys(edits).filter(k => !PIECES.some(p => p.id === k.replace(/@uncen$/, '')));
