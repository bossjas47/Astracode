// แอปมือถือ 2.0 (app/) · แผนและกติกา: docs/APP-PLAN.md
// ล็อกอิน: แอปเปิด /app/auth?c=<SHA-256 ของรหัสลับ>&s=<ค่ากันสลับ> ในเบราว์เซอร์ของเครื่อง → ผู้ใช้ล็อกอินวิธีไหนก็ได้ → กดยืนยัน
//   → ตั๋วกลับเข้าแอปทาง App Links (/app/return ผูกกับลายเซ็นแอป) → แอปส่งตั๋ว + รหัสลับมาแลกโทเคน kya_…
// แอปอื่นในเครื่องเปิดหน้านี้ด้วยรหัสของตัวเองได้ จึงต้องไม่มีทางไหนที่เปิดลิงก์เฉย ๆ แล้วได้ตั๋ว และต้องไม่ส่งตั๋วกลับทาง scheme ที่ใครก็ประกาศรับได้
import { APP_TTL, DAY, err, getUser, ip, json, limited, openSession, rand, schemaOnce, sessionCookie, sha } from './core.js';
import { whyCard } from './shield.js';
import { origin } from './billing.js';
import { safeNext } from './move.js';
import { adoptPush } from './push.js';
import { ensureFb } from './ai.js';
import { opened } from './workstate.js';

export const APP_ID = 'dev.hypatir.kyber';
// ลายนิ้วมือใบรับรองที่เซ็นแอป (ข้อมูลสาธารณะ อ่านได้จาก APK) ต้องตรงกับ CERT ใน app/tools/sign.sh · ขึ้น Google Play แล้วเพิ่มใบของ Play App Signing ด้วย
export const APP_CERTS = ['51:4A:DB:E6:A0:B3:CE:13:1C:E7:1E:9F:97:C7:30:91:DD:68:32:A8:83:D3:49:0A:C2:9B:A5:BF:D5:E1:E9:49'];
export const assetLinks = () => json([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: APP_ID, sha256_cert_fingerprints: APP_CERTS } }], 200, { 'cache-control': 'public, max-age=3600' });

const HEX64 = /^[a-f0-9]{64}$/, NO_STORE = { 'cache-control': 'no-store' };
const fail = (code, message, status) => json({ error: message, code }, status, NO_STORE); // code: แอปแปลเป็นภาษาของผู้ใช้เอง

// ---------- ตั๋วใช้ครั้งเดียว ----------
// auth = แลกโทเคนของแอป (ผูกกับรหัสลับที่แอปถือไว้) · web = เปิดหน้าเว็บในแอปแบบล็อกอินแล้ว · เก็บแค่ hash
const TICKETS = 'CREATE TABLE IF NOT EXISTS app_tickets (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL, sess TEXT NOT NULL, expires INTEGER NOT NULL)';
const ensure = env => schemaOnce(env, 'app', TICKETS, () => env.DB.prepare(TICKETS).run());
const ticketHash = (kind, t, bind) => sha(`${kind}:${t}:${bind}`); // ใส่ชนิดในค่า hash: ตั๋วชนิดหนึ่งเอาไปใช้แทนอีกชนิดไม่ได้
async function issue(env, u, kind, bind, ms) {
  await ensure(env);
  const t = rand(32), now = Date.now();
  await env.DB.batch([env.DB.prepare('INSERT INTO app_tickets (hash,user_id,kind,sess,expires) VALUES (?,?,?,?,?)').bind(await ticketHash(kind, t, bind), u.id, kind, u.sid, now + ms), env.DB.prepare('DELETE FROM app_tickets WHERE expires<?').bind(now)]);
  return t;
}
// ลบก่อนตรวจ: ส่งพร้อมกันสองครั้งก็ได้แค่ครั้งเดียว · session ที่ออกตั๋วถูกยกเลิกไปแล้ว หรือบัญชีถูกระงับ = ใช้ไม่ได้
async function redeem(env, kind, t, bind) {
  if (!HEX64.test(t)) return null;
  await ensure(env); const now = Date.now();
  const row = await env.DB.prepare('DELETE FROM app_tickets WHERE hash=? AND expires>? RETURNING user_id, sess').bind(await ticketHash(kind, t, bind), now).first();
  if (!row) return null;
  const live = await env.DB.prepare('SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.user_id=? AND s.expires>? AND COALESCE(u.banned,0)=0').bind(row.sess, row.user_id, now).first();
  return live ? row : null;
}
export const WEB_TICKET = 'x-kyber-ticket';

// ---------- ล็อกอิน (ยังไม่มี session ของแอป) ----------
// คำขอจากหน้าเว็บมีหัวพวกนี้เสมอ และสคริปต์ในหน้าลบออกไม่ได้
const fromPage = req => ['origin', 'sec-fetch-site', 'sec-fetch-mode'].some(h => req.headers.has(h));
export async function appSession(req, env) {
  const b = await req.json().catch(() => null) || {}, now = Date.now(); let uid = 0, headers = NO_STORE;
  if (b.from === 'webview') {
    // ติดตั้งทับแอปเดิม (mobile/): คุกกี้ล็อกอินใน WebView ยังอยู่ แลกเป็นโทเคนให้ ผู้ใช้ไม่ต้องล็อกอินใหม่
    // รับเฉพาะ session ที่ล็อกอินใน WebView ของ Android และเฉพาะคำขอที่ไม่ได้มาจากหน้าเว็บ (ไม่งั้นสคริปต์แปลกปลอมในเบราว์เซอร์จะเปลี่ยนคุกกี้ HttpOnly เป็นโทเคนที่อ่านออกได้)
    const u = fromPage(req) ? null : await getUser(req, env), s = u && !u.fromApp && !u.banned && await env.DB.prepare('SELECT ua FROM sessions WHERE token=?').bind(u.sid).first();
    if (/; wv\)/.test(s?.ua || '')) {
      uid = u.id; headers = { ...NO_STORE, 'set-cookie': 'sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' };
      await env.DB.prepare('UPDATE sessions SET expires=MIN(expires,?) WHERE token=?').bind(now + 600e3, u.sid).run(); // เหลือ 10 นาที: เน็ตหลุดก่อนได้โทเคน ลองใหม่ได้
    }
  } else if (HEX64.test(String(b.v || ''))) uid = (await redeem(env, 'auth', String(b.t || ''), await sha(b.v)))?.user_id || 0;
  if (!uid) return await limited(env, 'appsess:' + ip(req, env), 30, 900e3) ? fail('too_many', 'ลองหลายครั้งเกินไป รอ 15 นาที', 429) : fail('ticket', 'ลิงก์ล็อกอินหมดอายุหรือใช้ไปแล้ว กดล็อกอินในแอปอีกครั้ง', 401);
  const token = 'kya_' + rand(32), device = String(b.device || '').replace(/[^\p{L}\p{M}\p{N} ._+-]/gu, '').trim().slice(0, 60);
  await openSession(env, uid, req, token, APP_TTL, { app: 1, ua: 'Kyber app' + (device ? ' · ' + device : '') });
  await sha(token).then(h => adoptPush(env, uid, h, String(b.push || ''), b.lang, b.from === 'webview')).catch(e => console.log('adopt push', e.message)); // ไม่ให้เรื่องแจ้งเตือนทำให้ล็อกอินไม่ได้
  const u = await env.DB.prepare('SELECT id, email FROM users WHERE id=?').bind(uid).first();
  return json({ token, expires: now + APP_TTL, user: u }, 200, headers);
}

// ผู้ใช้กดยืนยันบนหน้า /app/auth: ออกตั๋วให้แอปที่ถือรหัสลับ · ทางเดียวที่ออกตั๋วได้
async function confirm(req, env, u) {
  const b = await req.json().catch(() => null) || {}, c = String(b.c || ''), s = String(b.s || '');
  if (!HEX64.test(c) || !/^[a-f0-9]{16,64}$/.test(s)) return fail('bad_link', 'ลิงก์ไม่ถูกต้อง กลับไปกดล็อกอินในแอปอีกครั้ง', 400);
  // ต้องเป็นปุ่มในหน้าเว็บของเราเอง: origin ตรวจแล้วใน worker.js แต่ที่นี่ต้องมีด้วย · โทเคนของแอป และหน้าเว็บที่เปิดในแอป ออกตั๋วเพิ่มไม่ได้
  if (!req.headers.get('origin') || !['same-origin', null].includes(req.headers.get('sec-fetch-site')) || u.fromApp) return fail('forbidden', 'ยืนยันได้จากหน้าเว็บ Kyber เท่านั้น', 403);
  if (await limited(env, 'appauth:' + u.id, 10, 600e3)) return fail('too_many', 'ลองหลายครั้งเกินไป รอ 10 นาที', 429);
  return json({ url: `${origin(req, env)}/app/return?t=${await issue(env, u, 'auth', c, 120e3)}&s=${s}` }, 200, NO_STORE);
}

// ---------- หน้าเว็บในแอป ----------
// ตั๋วอยู่ในหัวคำขอ (WebView ของแอปใส่ได้ตอนเปิดหน้า) ไม่อยู่ใน URL: ลิงก์ที่คนอื่นส่งมาจึงพาเบราว์เซอร์ของเราไปล็อกอินเป็นบัญชีเขาไม่ได้ และตั๋วไม่ค้างในประวัติหรือ log
async function webTicket(req, env, u) {
  if (!u.viaApp) return fail('forbidden', 'ใช้ได้จากแอป Kyber เท่านั้น', 403);
  if (await limited(env, 'appweb:' + u.id, 120, 3600e3)) return fail('too_many', 'เปิดหน้าเว็บถี่เกินไป รอสักครู่', 429);
  const b = await req.json().catch(() => null) || {};
  return json({ url: `${origin(req, env)}/handoff?next=${encodeURIComponent(safeNext(b.next))}`, headers: { [WEB_TICKET]: await issue(env, u, 'web', '', 60e3) } }, 200, NO_STORE); // ใส่เป็น source ของ WebView ได้เลย
}
// /handoff ที่มีหัว x-kyber-ticket (move.js เรียก): คืนคุกกี้ของ session ลูก อายุ 1 วัน มีได้ชุดเดียวต่อแอป และหายไปพร้อม session ของแอป · ตั๋วเสีย = null
export async function webCookie(req, env) {
  const row = await redeem(env, 'web', req.headers.get(WEB_TICKET) || '', ''); if (!row) return null;
  await env.DB.prepare('DELETE FROM sessions WHERE parent=?').bind(row.sess).run();
  return sessionCookie(env, row.user_id, req, { ttl: DAY, parent: row.sess });
}

// ---------- รายการอุปกรณ์ ----------
// session ของหน้าเว็บในแอปไม่ใช่อุปกรณ์: ซ่อนไว้ใต้แอป และถือว่า "เครื่องนี้" คือแอป
const mainOf = u => u.parent || u.sid;
export async function sessionList(env, u) {
  const me = mainOf(u);
  return (await env.DB.prepare('SELECT token,created_at,ua,ip,app FROM sessions WHERE user_id=? AND expires>? AND parent IS NULL ORDER BY created_at DESC').bind(u.id, Date.now()).all()).results
    .map(x => ({ id: x.token.slice(0, 16), created_at: x.created_at, ua: x.ua || '', ip: x.ip || '', current: x.token === me, ...(x.app ? { app: true } : {}) }));
}
// id = เครื่องเดียว · ไม่ส่ง = ทุกเครื่องยกเว้นเครื่องนี้
export async function sessionDrop(env, u, id = null) {
  const me = mainOf(u);
  await env.DB.prepare("DELETE FROM sessions WHERE user_id=?1 AND token NOT IN (?2,?3) AND COALESCE(parent,'')<>?2 AND (?4 IS NULL OR substr(token,1,16)=?4 OR substr(parent,1,16)=?4)").bind(u.id, me, u.sid, id).run();
}
// ออกจากระบบเครื่องนี้ (แอป = หน้าเว็บที่เปิดในแอปหายด้วย)
export const sessionEnd = (env, u) => env.DB.prepare('DELETE FROM sessions WHERE token=?1 OR parent=?1').bind(u.sid).run();

// ---------- ซิงก์แชต ----------
const AT = 'COALESCE(c.updated_at,c.created_at)', MINE = "c.user_id=?1 AND c.project_id IS NULL AND c.title NOT LIKE '◆ %'"; // แชตเบื้องหลังของ Dex ไม่อยู่ในรายการ เหมือนเว็บ
const chatCols = `c.id,c.title,c.folder_id,c.pinned,c.task,c.created_at,${AT} updated_at,COALESCE(c.archived,0) archived,(c.deleted_at IS NOT NULL) deleted`;
const chatOut = c => ({ id: c.id, title: c.title, folder_id: c.folder_id, pinned: !!c.pinned, task: !!c.task, created_at: c.created_at, updated_at: c.updated_at, ...(c.archived ? { archived: true } : {}), ...(c.deleted ? { deleted: true } : {}) });
const num = (v, d, max) => { const n = Math.floor(+v); return n > 0 ? Math.min(n, max) : d; };
const cursor = v => { const m = String(v || '').match(/^(\d{1,15})(?:_(\d{1,15}))?$/); return m && { at: +m[1], id: m[2] == null ? null : +m[2] }; };
const FULL_AFTER = 25 * DAY; // ถังขยะลบจริงหลัง 30 วัน: ห่างนานกว่านี้แอปต้องโหลดรายการใหม่ทั้งหมด ไม่งั้นแชตที่ลบไปแล้วค้างในเครื่อง

async function chats(env, u, q) {
  if (q.has('since')) { // เฉพาะที่เปลี่ยน (รวมที่ลบและเก็บถาวร) เก่าไปใหม่ · ส่ง sync ที่ได้กลับมาเป็น since รอบหน้า
    const c = cursor(q.get('since')); if (!c) return fail('bad_cursor', 'since ไม่ถูกต้อง', 400);
    if (c.at < Date.now() - FULL_AFTER) return json({ full: true });
    const limit = num(q.get('limit'), 200, 500);
    // ไม่มีเลขท้าย = รวมเวลาเดิมด้วย (อาจมีแชตอื่นเปลี่ยนในมิลลิวินาทีเดียวกันหลังอ่านไปแล้ว) แอปรับซ้ำได้ เพราะเขียนทับด้วย id
    const rows = (await env.DB.prepare(`SELECT ${chatCols} FROM chats c WHERE ${MINE} AND (${AT}>?2 OR (${AT}=?2 AND (?3 IS NULL OR c.id>?3))) ORDER BY ${AT}, c.id LIMIT ?4`).bind(u.id, c.at, c.id, limit + 1).all()).results;
    const more = rows.length > limit, items = rows.slice(0, limit), last = items.at(-1);
    return json({ items: items.map(chatOut), more, sync: last ? (more ? `${last.updated_at}_${last.id}` : String(last.updated_at)) : String(c.at) });
  }
  const limit = num(q.get('limit'), 50, 100), c = q.has('before') ? cursor(q.get('before')) : { at: 9e14, id: 0 };
  if (c?.id == null) return fail('bad_cursor', 'before ไม่ถูกต้อง', 400);
  const live = `${MINE} AND c.deleted_at IS NULL AND COALESCE(c.archived,0)=0`, first = !q.has('before');
  const [page, pins, top] = await env.DB.batch([
    env.DB.prepare(`SELECT ${chatCols} FROM chats c WHERE ${live} AND (${AT}<?2 OR (${AT}=?2 AND c.id<?3)) ORDER BY ${AT} DESC, c.id DESC LIMIT ?4`).bind(u.id, c.at, c.id, limit + 1),
    ...(first ? [env.DB.prepare(`SELECT ${chatCols} FROM chats c WHERE ${live} AND c.pinned=1 ORDER BY ${AT} DESC LIMIT 100`).bind(u.id),
      env.DB.prepare(`SELECT MAX(${AT}) m FROM chats c WHERE ${MINE}`).bind(u.id)] : [])]).then(r => r.map(x => x.results));
  const items = page.slice(0, limit), last = items.at(-1), have = new Set(items.map(x => x.id));
  return json({ items: [...(pins || []).filter(x => !have.has(x.id)), ...items].map(chatOut), next: page.length > limit ? `${last.updated_at}_${last.id}` : null, ...(first ? { sync: String(top[0]?.m || 0) } : {}) }); // หน้าแรกรวมแชตที่ปักหมุดทั้งหมด
}

const FILE = /\n*\[\[file:([^\]\n]+)\]\]\n([\s\S]*?)\n\[\[\/file\]\]/g; // ไฟล์ที่แนบเก็บเนื้อหาเต็มในข้อความ (chat() ใน ai.js) · แอปต้องการแค่ชื่อ ไม่ต้องโหลดเป็น MB
const msgOut = m => {
  const files = []; let sources = []; try { sources = JSON.parse(m.sources || '[]') || []; } catch { /* ข้อมูลเก่าเสีย: ไม่มีแหล่งอ้างอิง */ }
  const content = m.role === 'user' ? String(m.content).replace(FILE, (_, name, text) => { files.push({ name, chars: text.length }); return ''; }) : m.content;
  return { id: m.id, role: m.role, content, thinking: m.thinking || null, sources, model: m.model, tin: m.tin, tout: m.tout, starred: !!m.starred, vote: m.vote || 0, created_at: m.created_at, ...(m.work ? { work: m.work } : {}), ...(files.length ? { files } : {}) };
};
async function chat(env, u, id, q) { // หน้าล่าสุดก่อน เลื่อนขึ้นค่อยขอหน้าเก่าด้วย before · ในหนึ่งหน้าเรียงเก่าไปใหม่
  const limit = num(q.get('limit'), 30, 100), before = num(q.get('before'), 9e15, 9e15);
  const c = await env.DB.prepare(`SELECT ${chatCols},c.summary_upto FROM chats c WHERE c.id=?2 AND ${MINE} AND c.deleted_at IS NULL`).bind(u.id, id).first();
  if (!c) return fail('not_found', 'ไม่พบแชต', 404);
  await Promise.all([ensureFb(env), before > 8e15 && opened(env, u.id, id)]);
  const rows = (await env.DB.prepare('SELECT m.id,m.role,m.content,m.thinking,m.sources,m.tin,m.tout,m.starred,m.created_at,m.work,md.name model,(SELECT vote FROM feedback f WHERE f.message_id=m.id AND f.user_id=?1) vote FROM messages m LEFT JOIN models md ON md.id=m.model_id WHERE m.chat_id=?2 AND m.id<?3 ORDER BY m.id DESC LIMIT ?4').bind(u.id, id, before, limit + 1).all()).results;
  return json({ chat: { ...chatOut(c), sum: c.summary_upto || 0 }, items: rows.slice(0, limit).reverse().map(msgOut), more: rows.length > limit });
}

// ---------- กล่องรวม: ทุกอย่างที่รอผู้ใช้ตัดสิน ----------
// รูปแบบเดียวกันทุกแหล่ง: ใครขอ (from) จะทำอะไร (action) กับอะไร (args / detail) และปุ่มแต่ละปุ่มต้องส่งอะไรไปที่ไหน (allow / deny) · allow ไม่มี = ต้องเปิดหน้านั้นดูก่อน
// แอปคอมตัดคำสั่งที่ 1,500 ตัวและรายละเอียดที่ 3,000 ตัวโดยไม่บอก (desktop/main.js: approve, askUser) ยาวเท่าเพดานพอดี = อาจมีส่วนที่มองไม่เห็น: กดอนุญาตจากแอปไม่ได้ ต้องไปดูที่คอม
// คำสั่งตัดที่ 1,500 ตัว · ส่วนต่างของไฟล์ตัดที่ 40 บรรทัด
const unseen = ({ cut, detail }) => { const all = String(detail || ''), d = all.replace(/^โฟลเดอร์งาน: [^\n]*\n\n/, ''), at = d.indexOf('\n\n'), run = d.startsWith('รันคำสั่ง (ใน '); return !!cut || all.length >= 3000 || (at > 0 && (run ? d.length - at - 2 >= 1500 : d.slice(at + 2).split('\n').length >= 40)); };
const ASK_LIVE = 60e3; // แอปคอมส่งคำถามซ้ำทุก 3 วินาทีระหว่างรอ: เงียบเกินนี้ = คอมปิดหรือหลุดไปแล้ว ตอบไปก็ไม่ถึง
export async function waitingItems(env, u) {
  const now = Date.now(), none = () => ({ results: [] });
  const [tools, asks, dex] = await Promise.all([
    env.DB.prepare("SELECT a.id,a.chat_id,a.server_id,a.server,a.tool,a.args_json,a.created_at,c.title FROM tool_approvals a LEFT JOIN chats c ON c.id=a.chat_id AND c.user_id=a.user_id AND c.deleted_at IS NULL WHERE a.user_id=? AND a.status='pending' AND a.created_at>? AND (a.chat_id IS NULL OR c.id IS NOT NULL) ORDER BY a.id DESC LIMIT 50").bind(u.id, now - DAY).all().catch(none),
    env.DB.prepare('SELECT r.chat_id,r.ask,r.updated_at,c.title FROM agent_remote r JOIN chats c ON c.id=r.chat_id AND c.user_id=r.user_id AND c.deleted_at IS NULL WHERE r.user_id=? AND r.ask IS NOT NULL AND r.updated_at>? ORDER BY r.updated_at DESC LIMIT 20').bind(u.id, now - ASK_LIVE).all().catch(none), // ตารางสร้างเมื่อใช้ครั้งแรก: ยังไม่มี = ว่าง
    import('./dex.js').then(D => D.waitingOf(env, u)).catch(e => { console.log('inbox dex', e.message); return { approvals: [], jobs: [] }; }),
  ]);
  const whys = tools.results.length ? new Map((await env.DB.prepare(`SELECT ref,why,src FROM inj_hits WHERE user_id=? AND act='ask' AND ref IN (${tools.results.map(() => '?')})`).bind(u.id, ...tools.results.map(a => a.id)).all().catch(none)).results.map(r => [r.ref, whyCard(r)])) : new Map(); // เคยอนุญาตเสมอ แต่ AI อ่านข้อความจากคนนอกมา จึงถามใหม่ (shield.js)
  const parse = t => { try { return JSON.parse(t) || {}; } catch { return {}; } }, ofDex = new Set(dex.approvals.map(a => a.approval_id)); // คำขอของ Dex อยู่ทั้งสองที่: แสดงเป็นการ์ดของ Dex ใบเดียว
  // ro = ผู้ทำเครื่องมือประกาศเองว่าอ่านอย่างเดียว (MCP readOnlyHint) · ไม่เดาจากชื่อ: find_and_replace ก็แก้ของได้
  const ids = [...new Set(tools.results.map(a => a.server_id).filter(Boolean))], lists = ids.length ? new Map((await env.DB.prepare(`SELECT id,tools_json FROM mcp_servers WHERE user_id=? AND id IN (${ids.map(() => '?')})`).bind(u.id, ...ids).all().catch(none)).results.map(r => [r.id, parse(r.tools_json)])) : new Map();
  const reads = a => { const l = lists.get(a.server_id); return Array.isArray(l) && l.find(t => t.name === a.tool)?.ro === true; };
  const items = [
    ...tools.results.filter(a => !ofDex.has(a.id)).map(a => ({ id: 'tool:' + a.id, kind: 'tool', ...(reads(a) ? { ro: true } : {}), ...(whys.has(a.id) && { why: whys.get(a.id) }), from: a.title || 'Chat', app: a.server, action: a.tool, args: parse(a.args_json), chat_id: a.chat_id, url: a.chat_id ? '/chat?id=' + a.chat_id : '/chat', at: a.created_at, expires: a.created_at + DAY,
      allow: { path: '/api/connectors/approve/' + a.id, body: { decision: 'once' } }, deny: { path: '/api/connectors/approve/' + a.id, body: { decision: 'deny' } } })),
    ...asks.results.map(r => ({ r, ask: parse(r.ask) })).filter(x => x.ask.id).map(({ r, ask }) => ({ id: `computer:${r.chat_id}:${ask.id}`, kind: 'computer', from: r.title, app: 'Kyber Desktop', action: String(ask.title || ''), detail: String(ask.detail || ''), chat_id: r.chat_id, url: '/chat?id=' + r.chat_id, at: r.updated_at, expires: null,
      ...(unseen(ask) ? { cut: true } : { allow: { path: `/api/remote/${r.chat_id}/answer`, body: { id: ask.id, v: 'yes' } } }), deny: { path: `/api/remote/${r.chat_id}/answer`, body: { id: ask.id, v: 'no' } } })),
    ...dex.approvals.map(a => ({ id: 'dex:' + a.id, kind: a.publish ? 'publish' : 'dex', from: a.dex, app: a.server, action: a.tool, title: a.title, detail: a.body || '', args: a.args || {}, ...(a.remember ? { remember: true } : {}), chat_id: null, url: '/dex?item=' + a.id, at: a.at, expires: a.publish || a.remember || a.full || a.signin ? null : a.at + DAY,
      allow: { path: '/api/dex/item/' + a.id, body: { action: 'approve' } }, deny: { path: '/api/dex/item/' + a.id, body: { action: 'discard' } } })),
    ...dex.jobs.map(j => ({ id: 'plan:' + j.id, kind: j.status === 'planned' ? 'plan' : 'cap', from: j.dex, app: 'OpenDex', action: j.title, chat_id: null, url: `/dex?id=${j.thread}`, at: j.created_at, expires: null, deny: { path: '/api/dex/job/' + j.id, body: { action: 'stop' } } })), // แผนและงบ: ต้องเปิดดูขั้นตอนกับค่าใช้จ่ายก่อนเริ่ม
  ].sort((a, b) => b.at - a.at);
  return items;
}
async function inbox(env, u) { const items = await waitingItems(env, u); return json({ count: items.length, items }, 200, NO_STORE); }

// ---------- สถิติการใช้แอป: ยอดรวมต่อวัน ไม่มีรหัสผู้ใช้ ไม่มีเนื้อหา ----------
// แอปนับในเครื่องแล้วส่งวันละครั้ง ปิดได้ในแอป (ฉัน › เครื่องนี้) · ใช้ดูว่ารุ่นไหนล้มบ่อย: crash / open
const STATS = 'CREATE TABLE IF NOT EXISTS app_stats (day TEXT NOT NULL, ver TEXT NOT NULL, os TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, ver, os, k))', COUNTS = ['open', 'send', 'notice', 'crash'];
async function stats(req, env, u) {
  if (!u.viaApp) return fail('forbidden', 'ใช้ได้จากแอป Kyber เท่านั้น', 403);
  const b = await req.json().catch(() => null) || {}, ver = String(b.ver || ''), os = String(b.os || ''), list = COUNTS.map(k => [k, Math.min(1000, Math.floor(+b[k] || 0))]).filter(([, n]) => n > 0);
  if (!/^\d{1,3}\.\d{1,3}\.\d{1,3} \(\d{1,9}\)$/.test(ver) || !/^(android|ios) \d{1,2}$/.test(os)) return fail('bad_request', 'ข้อมูลไม่ถูกต้อง', 400);
  if (!list.length || await limited(env, 'appstat:' + u.id, 6, DAY)) return json({ ok: true }, 200, NO_STORE);
  await schemaOnce(env, 'appstats', STATS, () => env.DB.prepare(STATS).run());
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  await env.DB.batch(list.map(([k, n]) => env.DB.prepare('INSERT INTO app_stats (day,ver,os,k,n) VALUES (?,?,?,?,?) ON CONFLICT(day,ver,os,k) DO UPDATE SET n=n+excluded.n').bind(day, ver, os, k, n)));
  return json({ ok: true }, 200, NO_STORE);
}

/** เลข build ล่าสุดของแอปรุ่นทดลอง (app.yml อัป dl/beta.txt คู่กับ dl/Kyber-beta.apk) · null = ยังไม่มีรุ่นทดลอง */
async function beta(env) {
  const o = env.SLIPS && await env.SLIPS.get('dl/beta.txt').catch(() => null);
  return json({ build: o ? +(await o.text()).trim() || null : null }, 200, NO_STORE);
}

export async function appApi(req, env, u, path, M, url) {
  if (!path.startsWith('/api/app/')) return null;
  let r;
  if (path === '/api/app/confirm' && M === 'POST') return confirm(req, env, u);
  if (path === '/api/app/web-ticket' && M === 'POST') return webTicket(req, env, u);
  if (path === '/api/app/chats' && M === 'GET') return chats(env, u, url.searchParams);
  if ((r = path.match(/^\/api\/app\/chats\/(\d{1,15})$/)) && M === 'GET') return chat(env, u, +r[1], url.searchParams);
  if (path === '/api/app/inbox' && M === 'GET') return inbox(env, u);
  if (path === '/api/app/stats' && M === 'POST') return stats(req, env, u);
  if (path === '/api/app/beta' && M === 'GET') return beta(env);
  return null;
}
