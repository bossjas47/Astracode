// คลิปที่แถมให้ทีมที่ซื้อแพลน Business ครั้งแรก (เจ้าของเลือก 2 ม.ค. 2570): ให้ครั้งเดียวต่อบัญชี ทั้งทีมใช้ร่วมกัน นับเป็นจำนวนคลิป ไม่ใช่บาท
// ใช้ได้กับโมเดล ความละเอียด และความยาวที่ตั้งไว้เท่านั้น · งานที่ตรงเงื่อนไขใช้ของแถมก่อนลิมิตและเครดิต งานที่ล้มเหลวคืนคลิปให้
// กติกาอยู่ใน settings.team_clips (JSON) { on, of: กี่ทีมแรก, each, pro: คลิปต่อคน, pro_from: ราคาต่อคนที่นับเป็น Pro, model, res, secs, days }
// ปิด (on = 0) = ไม่แถมเพิ่มและหน้าแพลนไม่พูดถึง คนที่ได้ไปแล้วใช้ต่อได้จนหมดหรือครบกำหนด
import { schemaOnce } from './core.js';
import { getSettings } from './billing.js';
import { BIZ_SQL, FEW, bizPlan } from './teamoffer.js';
import { parseModels } from './studio.js';

const TABLES = ['CREATE TABLE IF NOT EXISTS team_clips (user_id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL, payment_id INTEGER NOT NULL, total INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)', 'CREATE INDEX IF NOT EXISTS team_clips_team ON team_clips(team_id)'];
export const ensureClips = env => schemaOnce(env, 'teamclips', TABLES.join(';'), async () => { await env.DB.batch(TABLES.map(q => env.DB.prepare(q))); });

const DEF = { on: 0, of: 20, each: 3, pro: 6, pro_from: 500, model: '', res: '720p', secs: 5, days: 30 }, DAY = 864e5;
/** กติกาที่ตั้งไว้ · name = ชื่อโมเดลที่ลูกค้าเห็น ('' = โมเดลนั้นไม่มีหรือปิดอยู่ จึงแถมไม่ได้) */
export async function clipRules(env) {
  const s = await getSettings(env, ['team_clips', 'studio_on', 'studio_models']); let set = {}; try { set = JSON.parse(s.team_clips || '{}') || {}; } catch { /* ค่าเสีย = ปิด */ }
  const r = { ...DEF, ...set }, m = r.model && parseModels(s.studio_models).find(x => x.id === r.model && x.on && x.kind === 'video' && x.res[r.res]); return { ...r, name: m ? m.name : '', on: !!(+r.on && m && s.studio_on === '1') };
}
export const clipsOf = (p, r) => Math.round(p.seats * (p.price / p.seats >= r.pro_from ? r.pro : r.each));
const given = env => env.DB.prepare('SELECT COUNT(*) n FROM team_clips').first().then(r => r.n);

/** ของแถมที่เปิดอยู่และยังเหลือสิทธิ์ (null = ไม่มี) */
export async function clipOffer(env) { const r = await clipRules(env); if (!r.on) return null; await ensureClips(env); const left = r.of - await given(env); return left > 0 ? { ...r, left } : null; }
/** ข้อมูลที่หน้าแพลนใช้: { n: ทั้งทีมได้กี่คลิป, each: คนละกี่คลิป, model, res, secs, days, of: กี่ทีมแรก, left: เหลือกี่ทีม (เฉพาะตอนใกล้หมด) } */
export const clipView = (p, r) => (r && bizPlan(p) ? { n: clipsOf(p, r), each: clipsOf(p, r) / p.seats, model: r.name, res: r.res, secs: r.secs, days: r.days, of: r.of, left: r.left <= FEW ? r.left : undefined } : undefined);

const BOUGHT = `SELECT 1 FROM payments y JOIN plans l ON l.id=y.plan_id WHERE y.user_id=?1 AND y.id<>?2 AND y.kind='plan' AND y.status IN ('approved','refunded') AND ${BIZ_SQL}`;
/** บัญชีนี้ยังมีสิทธิ์ได้ของแถม: ไม่เคยซื้อแพลน Business (รวมรายการที่คืนเงินแล้ว) และไม่เคยได้มาก่อน */
export async function canGetClips(env, uid) { await ensureClips(env); return !await env.DB.prepare(`${BOUGHT} UNION ALL SELECT 1 FROM team_clips WHERE user_id=?1 LIMIT 1`).bind(uid, 0).first(); }

const GRACE = 10 * 60e3;
/** แพลนเปิดแล้ว: ให้คลิปกับทีม · นับสิทธิ์กับเพิ่มแถวในคำสั่งเดียว
 *  คนที่ส่งสลิปหรือจ่ายตอนที่หน้าเว็บยังบอกว่ามีของแถม ได้ตามนั้นแม้อนุมัติทีหลัง: นับเฉพาะทีมที่ได้ไปก่อนเวลาที่ส่ง ลบ GRACE (หน้าจ่ายเงินที่เปิดค้างไว้) */
export async function giveClips(env, p, pl, now = Date.now()) {
  if (!bizPlan(pl)) return null; const r = await clipRules(env); if (!r.on) return null; await ensureClips(env);
  return env.DB.prepare(`INSERT INTO team_clips (user_id,team_id,payment_id,total,used,created_at,expires_at)
    SELECT ?1,t.id,?2,?3,0,?4,?5 FROM teams t WHERE t.owner_id=?1 AND t.plan_id=?6 AND (SELECT COUNT(*) FROM team_clips WHERE created_at<?7)<?8 AND NOT EXISTS (${BOUGHT}) ORDER BY t.id DESC LIMIT 1
    ON CONFLICT(user_id) DO NOTHING RETURNING total, expires_at`).bind(p.user_id, p.id, clipsOf(pl, r), now, now + r.days * DAY, pl.id, (p.created_at || now) - GRACE, r.of).first();
}
/** คืนเงินของรายการที่ได้ของแถม: คลิปที่ยังไม่ได้ใช้หมดสิทธิ์ · แถวยังอยู่ ซื้อใหม่จึงไม่ได้ซ้ำ */
export async function endClips(env, p) { await ensureClips(env); await env.DB.prepare('UPDATE team_clips SET total=used, expires_at=MIN(expires_at,?1) WHERE payment_id=?2').bind(Date.now(), p.id).run(); }

// ── ใช้คลิป ──
/** คลิปแถมที่บัญชีนี้ใช้ได้ตอนนี้ (หัวหน้าหรือสมาชิกของทีมที่ได้ไป) · user_id ในผล = หัวหน้าที่ได้ของแถม */
export async function teamClips(env, uid, now = Date.now()) {
  await ensureClips(env); const c = await env.DB.prepare(`SELECT c.*, c.total-c.used left_n FROM team_clips c JOIN team_members m ON m.team_id=c.team_id AND m.user_id=?1 JOIN teams t ON t.id=c.team_id
    WHERE c.total>0 AND c.expires_at>?2 AND t.expires>?2 ORDER BY (c.used<c.total) DESC, (c.user_id=?1) DESC LIMIT 1`).bind(uid, now).first();
  if (!c) return null; const r = await clipRules(env); return r.name ? { user_id: c.user_id, left: Math.max(0, c.left_n), total: c.total, since: c.created_at, until: c.expires_at, model: r.model, name: r.name, res: r.res, secs: r.secs } : null;
}
export const clipsView = c => c && { left: c.left, total: c.total, until: c.until, model: c.model, name: c.name, res: c.res, secs: c.secs };
/** งานนี้ใช้คลิปแถมได้ไหม */
export const clipFits = (c, { m, res, seconds }) => !!c && c.left > 0 && m.id === c.model && res === c.res && seconds <= c.secs;
export const takeClip = (env, c, now) => env.DB.prepare('UPDATE team_clips SET used=used+1 WHERE user_id=?1 AND used<total AND expires_at>?2 RETURNING total-used left_n').bind(c.user_id, now);
/** งานล้มเหลว: คืนคลิปให้ทีม (spec.o = หัวหน้าที่ได้ของแถม) */
export async function giveBackClip(env, v) { let o = v.user_id; try { o = JSON.parse(v.spec || '{}').o || o; } catch { /* ไม่มี spec = งานของหัวหน้าเอง */ } await env.DB.prepare('UPDATE team_clips SET used=MAX(0,used-1) WHERE user_id=?').bind(o).run(); }

/** กระดิ่งของทุกคนในทีม: ได้คลิปมาเท่าไร ใช้ถึงเมื่อไร · เหลือ 5 วันสุดท้ายเตือนอีกครั้งถ้ายังใช้ไม่หมด */
export async function clipNotice(env, uid, now = Date.now()) {
  const c = await teamClips(env, uid, now); if (!c || !c.left) return [];
  const day = l => new Date(c.until).toLocaleDateString(l, { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' }), last = c.until - 5 * DAY, late = now >= last;
  return [{ t: late ? last : c.since, kind: late ? 'warn' : 'ok', href: '/studio', text: late ? `คลิปแถมของทีมเหลือ ${c.left} คลิป ใช้ได้ถึง ${day('th-TH')}` : `ทีมของคุณได้คลิป AI ฟรี ${c.total} คลิป ใช้ร่วมกันได้ถึง ${day('th-TH')}`, en: late ? `Your team has ${c.left} free clips left to use by ${day('en-GB')}.` : `Your team got ${c.total} free AI clips to share, good until ${day('en-GB')}.` }];
}

/** หลังบ้าน: เปิดอยู่ไหม แถมไปกี่ทีม ใช้ไปกี่คลิป */
export async function clipAdmin(env) { await ensureClips(env); const r = await clipRules(env), n = await env.DB.prepare('SELECT COUNT(*) teams, COALESCE(SUM(total),0) clips, COALESCE(SUM(used),0) used FROM team_clips').first(); return { on: r.on, ready: !!r.name, of: r.of, each: r.each, pro: r.pro, model: r.name, res: r.res, secs: r.secs, days: r.days, ...n }; }
export async function clipSwitch(env, on) {
  const raw = (await getSettings(env, ['team_clips'])).team_clips; let set = {}; try { set = JSON.parse(raw || '{}') || {}; } catch { /* ค่าเสีย: เริ่มใหม่ */ }
  return JSON.stringify({ ...DEF, ...set, on: on ? 1 : 0 });
}
