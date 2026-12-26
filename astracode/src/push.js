// Web Push (RFC 8030/8291/8292): แจ้งเตือนเข้ามือถือแม้ปิดแอป · กุญแจ VAPID สร้างครั้งแรกแล้วเก็บใน settings (ไม่เปิดให้ public อ่าน)
import { err, json, schemaOnce, limited } from './core.js';
import { getSetting } from './billing.js';

const enc = new TextEncoder();
export const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
// บริการ push ของเบราว์เซอร์หลัก (กันส่งคำขอไปที่อื่น/เครือข่ายภายใน)
const PUSH_HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)$/;

// fcm_tokens = แอป Android (WebView ใช้ Web Push ไม่ได้) · app ว่าง = แอปเดิม (mobile/) · app = 2 แอปใหม่ (app/): sess = session ที่ลงทะเบียน, lang = ภาษาในแอป, mute = ชนิดที่ผู้ใช้ปิดในแอป (คั่นด้วย ,)
const PUSH_TABLES = ['CREATE TABLE IF NOT EXISTS fcm_tokens (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at INTEGER NOT NULL)', 'CREATE TABLE IF NOT EXISTS push_subs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at INTEGER NOT NULL)'],
  PUSH_COLS = ['fcm_tokens ADD COLUMN app INTEGER', 'fcm_tokens ADD COLUMN sess TEXT', 'fcm_tokens ADD COLUMN lang TEXT', 'fcm_tokens ADD COLUMN mute TEXT'];
const ensure = env => schemaOnce(env, 'push', JSON.stringify([PUSH_TABLES, PUSH_COLS]), async () => {
  for (const q of PUSH_TABLES) await env.DB.prepare(q).run();
  for (const c of PUSH_COLS) await env.DB.prepare('ALTER TABLE ' + c).run().catch(e => { if (!/duplicate column/i.test(e.message)) throw e; });
});
async function vapid(env) {
  let jwk = await getSetting(env, 'vapid_jwk');
  if (!jwk) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    jwk = JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey));
    // INSERT OR IGNORE: ถ้ามีคำขออื่นสร้างไปก่อน ใช้ของเดิม (กุญแจต้องคงที่ ไม่งั้น subscription เก่าใช้ไม่ได้)
    await env.DB.prepare('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)').bind('vapid_jwk', jwk).run();
    jwk = await getSetting(env, 'vapid_jwk') || jwk;
  }
  const j = JSON.parse(jwk);
  return { key: await crypto.subtle.importKey('jwk', j, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), pub: b64u(cat(new Uint8Array([4]), unb64u(j.x), unb64u(j.y))) };
}
const hkdf = async (salt, ikm, info, bits) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), bits));

// เข้ารหัส payload แบบ aes128gcm (RFC 8291)
export async function encrypt(payload, p256dh, auth, salt = crypto.getRandomValues(new Uint8Array(16)), as = null) {
  const ua = unb64u(p256dh), au = unb64u(auth);
  as ||= await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, as.privateKey, 256));
  const ikm = await hkdf(au, shared, cat(enc.encode('WebPush: info\0'), ua, asPub), 256);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 128), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 96);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(enc.encode(payload), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), asPub, ct); // rs=4096, idlen=65
}

// ---------- แอป Android: Firebase Cloud Messaging (HTTP v1) · service account เก็บใน settings (หลังบ้าน › ตั้งค่า) ----------
let fcmTok = null; // { email, token, exp } access token ของ Google ใช้ซ้ำจนใกล้หมดอายุ
async function fcmAuth(sa) {
  const now = Math.floor(Date.now() / 1000); if (fcmTok && fcmTok.email === sa.client_email && fcmTok.exp > now + 60) return fcmTok.token;
  const der = Uint8Array.from(atob(String(sa.private_key).replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const unsigned = b64u(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))) + '.' + b64u(enc.encode(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  const jwt = unsigned + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(unsigned)));
  const r = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }), signal: AbortSignal.timeout(10e3) })).json();
  if (!r.access_token) throw new Error('fcm auth: ' + (r.error_description || r.error || 'failed'));
  fcmTok = { email: sa.client_email, token: r.access_token, exp: now + (r.expires_in || 3600) }; return fcmTok.token;
}
// ข้อความหนึ่งอันต่อเครื่อง · แอปเดิม: notification + data.url เหมือนที่เคยส่ง (ระบบแสดงเอง) เพิ่มแค่ชนิดกับเลขแชตใน data
// แอปใหม่: data ล้วนตามรูปแบบที่ expo-notifications แสดงเอง (NotificationData.kt: title, message, body, channelId, tag) จึงมีปุ่ม แยกช่องตามชนิด และแทนอันเก่าของแชตเดิมได้
// แอปใหม่ไม่แสดงเนื้อหางานบนหน้าจอล็อก: ข้อความที่ผู้เรียกไม่ได้เขียนไว้ให้แอป (msg.en/th) อาจมีคำตอบ คำสั่ง หรืออีเมลลูกค้า (แจ้งเตือนแอดมิน) จึงใช้คำกลาง ๆ แทน
const QUIET = { chat_done: ['Tap to read it', 'แตะเพื่ออ่าน'], job_done: ['Tap to see the result', 'แตะเพื่อดูผล'], needs_you: ['Tap to see what it wants to do', 'แตะเพื่อดูว่าจะทำอะไร'], admin: ['Open the admin area on the web', 'เปิดหลังบ้านในเว็บ'] };
export function fcmMessage({ token, app, lang }, msg) {
  const th = lang === 'th', url = String(msg.url || '/'), quiet = app === 2 && QUIET[/^\/admin\b/.test(url) ? 'admin' : msg.kind];
  const [title, body] = (app === 2 && msg[th ? 'th' : 'en']) || [msg.title, quiet ? quiet[+th] : msg.body], T = String(title || 'Kyber').slice(0, 80), B = String(body || '').slice(0, 300);
  const extra = { ...(msg.kind ? { kind: msg.kind } : {}), ...(msg.chat_id ? { chat_id: String(msg.chat_id) } : {}) };
  if (app !== 2) return { token, notification: { title: T, body: B }, data: { url, ...extra }, android: { priority: 'HIGH' } };
  return { token, data: { title: T, message: B, body: JSON.stringify({ url, ...extra }), channelId: msg.kind || 'general', ...(msg.kind === 'needs_you' ? { categoryId: 'needs_you' } : {}), ...(msg.chat_id ? { tag: 'chat:' + msg.chat_id } : {}) }, android: { priority: 'HIGH', ttl: '86400s' } };
}
async function sendFcm(env, userId, msg, appOnly = false) {
  // แอปใหม่: ออกจากระบบ หรือถูกยกเลิกจากเครื่องอื่นแล้ว = ไม่ส่ง (โทรศัพท์ที่หายต้องไม่ได้รับแจ้งเตือนต่อ)
  const rows = (await env.DB.prepare(`SELECT token,app,lang,mute FROM fcm_tokens f WHERE f.user_id=?1 AND (${appOnly ? '' : 'f.app IS NULL OR '}(f.app=2 AND EXISTS (SELECT 1 FROM sessions s WHERE s.token=f.sess AND s.user_id=?1 AND s.expires>?2)))`).bind(userId, Date.now()).all()).results.filter(r => !(msg.kind && r.app === 2 && String(r.mute || '').split(',').includes(msg.kind))); if (!rows.length) return 0;
  let sa; try { sa = JSON.parse(await getSetting(env, 'fcm_service_account') || ''); } catch { return 0; } if (!sa?.private_key || !sa.project_id) return 0;
  const at = await fcmAuth(sa); let n = 0;
  await Promise.all(rows.map(async row => {
    const { token } = row;
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + at, 'content-type': 'application/json' }, signal: AbortSignal.timeout(10e3),
      body: JSON.stringify({ message: fcmMessage(row, msg) }) }).catch(() => null);
    if (r?.ok) n++; else if (r && [400, 404].includes(r.status) && /UNREGISTERED|INVALID_ARGUMENT/.test(await r.clone().text().catch(() => ''))) await env.DB.prepare('DELETE FROM fcm_tokens WHERE token=?').bind(token).run(); // ถอนแอป/โทเคนหมดอายุ
    else if (r) console.log('fcm', r.status, (await r.text().catch(() => '')).slice(0, 200));
  }));
  return n;
}

const KINDS = ['chat_done', 'needs_you', 'job_done', 'limit']; // ชนิดที่ปิดได้ในแอป (ชื่อเดียวกับช่องแจ้งเตือน)
const FCM_TOKEN = /^[\w:.-]{50,400}$/;
// เพิ่งล็อกอินด้วยแอปใหม่: แถวที่แอปเดิมเคยลงทะเบียนไม่ผูกกับ session ปล่อยไว้แล้วเครื่องนี้ได้แจ้งเตือนต่อแม้ออกจากระบบหรือถูกยกเลิกจากเครื่องอื่น
// รู้โทเคนของเครื่อง: ของบัญชีเดิม = ผูกกับ session ใหม่ · ของคนก่อนหน้า = ลบ (แอปขออนุญาตเจ้าของใหม่เอง) · ย้ายมาแต่อ่านโทเคนไม่ได้ = ลบของแอปเดิมทั้งบัญชี เครื่องอื่นที่ยังใช้แอปเดิมลงทะเบียนใหม่เองตอนเปิด
export async function adoptPush(env, uid, sess, token, lang, moved) {
  await ensure(env);
  if (FCM_TOKEN.test(token)) await env.DB.batch([env.DB.prepare('UPDATE fcm_tokens SET app=2, sess=?, lang=? WHERE token=? AND user_id=?').bind(sess, lang === 'th' ? 'th' : 'en', token, uid), env.DB.prepare('DELETE FROM fcm_tokens WHERE token=? AND user_id<>?').bind(token, uid)]);
  else if (moved) await env.DB.prepare('DELETE FROM fcm_tokens WHERE user_id=? AND app IS NULL').bind(uid).run();
}

// ---------- แจ้งเฉพาะแอปใหม่ (เว็บและแอปเดิมได้เท่าเดิม) · ไม่ throw ----------
// msg.en / msg.th = [หัวข้อ, ข้อความ] ตามภาษาในแอป · ไม่ใส่เนื้อหาแชต เพราะขึ้นบนหน้าจอล็อก
export async function pushApp(env, userId, msg) {
  try { await ensure(env); return await sendFcm(env, userId, msg, true); } catch (e) { console.log('push app', e.message); return 0; }
}
// คำตอบในแชตธรรมดาจบแล้ว (ChatRun เรียก) · สั่งจากแอป: แอปปิดสตรีมเองเมื่อไปอยู่เบื้องหลัง จึงแจ้งเมื่อไม่มีใครอ่านถึงท้าย
// งานเกิน 15 วินาทีแจ้งเสมอ เผื่อเครื่องหลุดเน็ตแล้วเซิร์ฟเวอร์ยังไม่รู้ (แอปที่เปิดแชตนั้นอยู่ไม่แสดงเอง) · สั่งจากเว็บ: เฉพาะที่ปิดหน้าไปแล้ว และนานเกิน 30 วินาที หรือรอให้กดอนุญาต
export async function chatNotice(env, J, { ms, failed, seen, ask }) {
  const cid = J.cid, bg = J.bgTurn;
  if (bg) return await seen() ? 0 : sendPush(env, J.u.id, { title: 'งานเบื้องหลังเสร็จแล้ว', body: bg.title + (bg.n > 1 ? ` และอีก ${bg.n - 1} งาน` : ''), en: ['Background work is done', 'Tap to see the result'], th: ['งานเบื้องหลังเสร็จแล้ว', 'แตะเพื่อดูผล'], url: J.pid ? '/code?p=' + J.pid : '/chat?id=' + cid, kind: 'job_done', chat_id: cid }); // bg.js: ผลงานครบแล้วและ AI สรุปให้แล้ว
  if (!cid || J.bg || J.pid || J.eph || J.task || J.sub || J.dex || J.dexPolicy || J.studio) return 0; // งานพวกนี้มีแจ้งเตือนของตัวเอง
  if (!J.u.viaApp && !ask && ms < 30e3) return 0; // คำตอบส่วนใหญ่จบตรงนี้ ไม่ต้องรอดูว่าอ่านแล้วไหม
  if (await seen() && !(J.u.viaApp && ms >= 15e3)) return 0;
  return pushApp(env, J.u.id, { kind: ask ? 'needs_you' : 'chat_done', chat_id: cid, url: '/chat?id=' + cid, ...(ask ? { en: ['Kyber needs your OK', `${ask}: open the chat to see what it wants to do`], th: ['Kyber รอคุณอนุญาต', `${ask}: เปิดแชตดูว่าจะทำอะไร`] }
    : failed ? { en: ['The answer did not finish', 'Open the chat to try again'], th: ['คำตอบไม่สำเร็จ', 'เปิดแชตเพื่อลองใหม่'] } : { en: ['Your answer is ready', 'Tap to read it'], th: ['คำตอบเสร็จแล้ว', 'แตะเพื่ออ่าน'] }) });
}

// ส่งแจ้งเตือนถึงทุกอุปกรณ์ของผู้ใช้ · อุปกรณ์ที่ยกเลิกแล้ว (404/410) ลบทิ้ง · ไม่ throw
// msg.kind บอกแอปว่าเป็นเรื่องอะไร: chat_done · needs_you (รอผู้ใช้) · job_done (งานจบ ทั้งสำเร็จและไม่สำเร็จ) · limit · ไม่ใส่ = ข่าวและแพลน
export async function sendPush(env, userId, msg) {
  try {
    await ensure(env);
    const app = await sendFcm(env, userId, msg).catch(e => { console.log('fcm', e.message); return 0; });
    const subs = (await env.DB.prepare('SELECT * FROM push_subs WHERE user_id=?').bind(userId).all()).results; if (!subs.length) return app;
    const v = await vapid(env), body = JSON.stringify({ title: String(msg.title || 'Kyber').slice(0, 80), body: String(msg.body || '').slice(0, 300), url: msg.url || '/', ...(msg.kind ? { kind: msg.kind } : {}), ...(msg.chat_id ? { chat_id: msg.chat_id } : {}) });
    let n = app;
    await Promise.all(subs.map(async s => {
      const u = new URL(s.endpoint), now = Math.floor(Date.now() / 1000);
      const h = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), p = b64u(enc.encode(JSON.stringify({ aud: u.origin, exp: now + 12 * 3600, sub: 'mailto:noreply@astracode.app' })));
      const sig = b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, enc.encode(h + '.' + p)));
      const r = await fetch(s.endpoint, { method: 'POST', headers: { authorization: `vapid t=${h}.${p}.${sig}, k=${v.pub}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'normal' }, body: await encrypt(body, s.p256dh, s.auth), signal: AbortSignal.timeout(10e3) }).catch(() => null);
      if (r?.ok) n++; else if (r && [404, 410].includes(r.status)) await env.DB.prepare('DELETE FROM push_subs WHERE id=?').bind(s.id).run();
      else if (r) console.log('push', r.status, (await r.text().catch(() => '')).slice(0, 200));
    }));
    return n;
  } catch (e) { console.log('push', e.message); return 0; }
}

export async function pushApi(req, env, u, path) {
  await ensure(env);
  if (path === '/api/push/key') return json({ key: (await vapid(env)).pub });
  if (path === '/api/push/test' && req.method === 'POST') { const n = await sendPush(env, u.id, { title: 'Kyber', body: 'ทดสอบแจ้งเตือน: ใช้ได้แล้ว', url: '/account' }); return n ? json({ ok: true, n }) : err('ส่งไม่ถึงอุปกรณ์ไหนเลย ลองปิดแล้วเปิดแจ้งเตือนใหม่', 502); }
  if (path === '/api/push/fcm') { // แอป Android ลงทะเบียน/ถอนโทเคนของเครื่อง
    const b = await req.json().catch(() => ({})), tk = String(b.token || ''); if (!FCM_TOKEN.test(tk)) return err('token ไม่ถูกต้อง');
    if (req.method === 'DELETE') { await env.DB.prepare('DELETE FROM fcm_tokens WHERE user_id=? AND token=?').bind(u.id, tk).run(); return json({ ok: true }); }
    if (req.method !== 'POST') return err('not found', 404);
    if (u.fromApp && await limited(env, 'fcm:' + u.id, 60, 600e3)) return err('ลงทะเบียนแจ้งเตือนถี่เกินไป รอสักครู่', 429); // แอปที่วนยิงต้องไม่ทำให้เขียนฐานข้อมูลรัวตาม · ปกติแอปส่งครั้งเดียวต่อการเปิด
    // ลงทะเบียนด้วยโทเคนของแอปใหม่ = แอปใหม่ (ติดตั้งทับแอปเดิมแล้วโทเคน FCM มักเป็นตัวเดิม จึงต้องเปลี่ยนแถวเดิมด้วย)
    await env.DB.batch([env.DB.prepare('INSERT INTO fcm_tokens (token,user_id,created_at,app,sess,lang,mute) VALUES (?,?,?,?,?,?,?) ON CONFLICT(token) DO UPDATE SET user_id=excluded.user_id, app=excluded.app, sess=excluded.sess, lang=excluded.lang, mute=excluded.mute').bind(tk, u.id, Date.now(), u.fromApp ? 2 : null, u.fromApp ? u.parent || u.sid : null, u.fromApp ? (b.lang === 'th' ? 'th' : 'en') : null, u.fromApp && Array.isArray(b.mute) ? b.mute.filter(k => KINDS.includes(k)).join(',') || null : null), // fromApp รวมหน้าเว็บในแอป: ผูกกับ session ของแอปเสมอ
      env.DB.prepare('DELETE FROM fcm_tokens WHERE user_id=? AND token NOT IN (SELECT token FROM fcm_tokens WHERE user_id=? ORDER BY created_at DESC LIMIT 10)').bind(u.id, u.id)]); // เก็บไม่เกิน 10 เครื่องต่อคน
    return json({ ok: true });
  }
  if (path !== '/api/push/sub') return err('not found', 404);
  const b = await req.json().catch(() => ({})), ep = String(b.endpoint || '');
  if (req.method === 'DELETE') { await env.DB.prepare('DELETE FROM push_subs WHERE user_id=? AND endpoint=?').bind(u.id, ep).run(); return json({ ok: true }); }
  if (req.method === 'GET') return json({ n: (await env.DB.prepare('SELECT COUNT(*) n FROM push_subs WHERE user_id=?').bind(u.id).first()).n });
  let host = ''; try { const x = new URL(ep); if (x.protocol === 'https:') host = x.hostname; } catch {}
  if (!PUSH_HOST.test(host) || ep.length > 1000) return err('endpoint ไม่ถูกต้อง');
  const p256 = String(b.keys?.p256dh || ''), auth = String(b.keys?.auth || '');
  if (!/^[\w-]{80,100}$/.test(p256) || !/^[\w-]{16,30}$/.test(auth)) return err('keys ไม่ถูกต้อง');
  if ((await env.DB.prepare('SELECT COUNT(*) n FROM push_subs WHERE user_id=?').bind(u.id).first()).n >= 10) await env.DB.prepare('DELETE FROM push_subs WHERE id=(SELECT MIN(id) FROM push_subs WHERE user_id=?)').bind(u.id).run();
  await env.DB.prepare('INSERT INTO push_subs (user_id,endpoint,p256dh,auth,created_at) VALUES (?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id, p256dh=excluded.p256dh, auth=excluded.auth').bind(u.id, ep, p256, auth, Date.now()).run();
  return json({ ok: true });
}
