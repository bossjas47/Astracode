import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
// เซิร์ฟเวอร์ตัวจริงกับฐานข้อมูลจำลอง
import { makeEnv } from '../../astracode/tests/helpers.mjs';
import { ApiError, BASE, type Fetch } from '../src/core/api.ts';
import { Session, ticketOf, type Device } from '../src/core/session.ts';

const OLD_APP = 'Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const sha256 = async (s: string) => createHash('sha256').update(s).digest('hex');

/** แอป (โค้ดจริง) ต่อกับ Worker (โค้ดจริง) · jar = คุกกี้ที่แอปเดิมทิ้งไว้ใน WebView */
async function setup(o: { jar?: string; upgrade?: boolean; push?: string } = {}) {
  const t = await makeEnv({ PUBLIC_URL: BASE }), kept = new Map<string, string>(), opened: string[] = [], sent: { path: string; cookies: boolean }[] = [];
  let online = true, now = Date.now();
  const at = (path: string, init: RequestInit) => t.worker.default.fetch(new Request(BASE + path, init), t.env, t.ctx) as Promise<Response>;
  const fetch: Fetch = async (url, init) => {
    if (!online) throw new Error('Network request failed');
    const path = url.slice(BASE.length), cookies = init.credentials === 'include'; sent.push({ path, cookies });
    const res = await at(path, { method: init.method, headers: { ...init.headers, ...(cookies && o.jar ? { cookie: o.jar } : {}) }, ...(init.body ? { body: init.body } : {}) });
    if (cookies && res.headers.get('set-cookie')?.startsWith('sid=;')) o.jar = '';
    return res;
  };
  const device: Device = { fetch, sha256, random: n => randomBytes(n).toString('hex'), name: 'Pixel 9', upgrade: o.upgrade ?? true, lang: 'th', push: async () => { if (o.push === undefined) throw new Error('no Google services'); return o.push; }, now: () => now, open: async u => { opened.push(u); },
    store: { get: async k => kept.get(k) ?? null, set: async (k, v) => { kept.set(k, v); }, del: async k => { kept.delete(k); } } };
  const user = await t.user({ email: 'mint@example.com' }) as { id: number; cookie: string };
  /** ผู้ใช้กดยืนยันในเบราว์เซอร์ที่ล็อกอินอยู่ */
  const press = async (link = opened.at(-1)!) => { const q = new URL(link).searchParams, r = await at('/api/app/confirm', { method: 'POST', headers: { cookie: user.cookie, origin: BASE, 'content-type': 'application/json' }, body: JSON.stringify({ c: q.get('c'), s: q.get('s') }) }); return ((await r.json()) as { url: string }).url; };
  return { t, at, kept, opened, sent, user, press, app: () => new Session(device), net: (on: boolean) => { online = on; }, later: (ms: number) => { now += ms; }, jar: () => o.jar, setJar: (c: string) => { o.jar = c; } };
}

test('ล็อกอินครบวงจร: เปิดเบราว์เซอร์ กดยืนยัน กลับเข้าแอป ใช้งาน ปิดเปิดใหม่ ถูกยกเลิกจากเครื่องอื่น', async () => {
  const x = await setup(), app = x.app();
  await app.start(); assert.deepEqual(app.state, { at: 'out' });
  await app.login();
  const link = new URL(x.opened[0]!); assert.equal(link.origin + link.pathname, BASE + '/app/auth');
  const secret = JSON.parse(x.kept.get('pending')!).v; assert.ok(!link.href.includes(secret), 'รหัสลับไม่ออกจากแอป'); assert.equal(link.searchParams.get('c'), await sha256(secret));
  const back = await x.press();
  // ระบบปิดแอปไประหว่างที่อยู่ในเบราว์เซอร์: ตัวใหม่ต้องรับตั๋วต่อได้
  const app2 = x.app(), seen: string[] = []; app2.subscribe(() => seen.push(app2.state.at));
  assert.equal(await app2.handle(back), true); assert.deepEqual(app2.state, { at: 'in', user: { id: x.user.id, email: 'mint@example.com' } }); assert.deepEqual(seen, ['out', 'in']);
  assert.equal(await app2.handle(back), false, 'ลิงก์เดิมมาซ้ำ: ไม่กระทบการล็อกอิน'); assert.equal(app2.state.at, 'in');
  assert.equal((await app2.api<{ email: string }>('/api/me')).email, 'mint@example.com');
  const app3 = x.app(); await app3.start(); assert.equal(app3.state.at, 'in', 'เปิดแอปใหม่ไม่ต้องล็อกอิน');
  assert.ok(x.sent.filter(r => r.cookies).every(r => r.path === '/api/app/session'), 'คุกกี้ของ WebView ไปกับคำขอย้ายเท่านั้น'); assert.equal(x.sent.filter(r => r.cookies).length, 1, 'ถามครั้งเดียว');
  await x.at('/api/sessions', { method: 'DELETE', headers: { cookie: x.user.cookie } });
  await assert.rejects(app3.api('/api/me'), (e: unknown) => e instanceof ApiError && e.status === 401); assert.deepEqual(app3.state, { at: 'out' }); assert.equal(x.kept.has('login'), false);
});

test('ตั๋วที่แอปไม่ได้ขอ เก่าเกินไป หรือมาผิดทาง: ไม่รับ', async () => {
  const x = await setup(), app = x.app(); await app.login();
  const back = await x.press(), other = back.replace(/s=[a-f0-9]+/, 's=' + 'ab'.repeat(16));
  assert.equal(await app.handle(other), false, 'ตั๋วของคนอื่นที่หลอกให้กด'); assert.equal(await app.handle(back.replace('https://kyber.hypatir.dev', 'dev.hypatir.kyber://')), false); assert.equal(await app.handle(back.replace('.dev/', '.dev.evil.example/')), false);
  assert.equal(ticketOf(BASE + '/app/return?t=zz&s=1'), null); assert.equal(ticketOf(BASE + '/app/return'), null);
  x.later(16 * 60e3); assert.equal(await app.handle(back), false); assert.equal(app.state.at, 'out');
  // ตั๋วหมดอายุที่เซิร์ฟเวอร์: บอกให้ลองใหม่ แล้วรอบใหม่ใช้ได้
  await app.login(); const late = await x.press(); x.t.DB.raw.exec('UPDATE app_tickets SET expires=1'); assert.equal(await app.handle(late), true); assert.deepEqual(app.state, { at: 'out', error: 'ticket' });
  await app.login(); assert.equal(await app.handle(await x.press()), true); assert.equal(app.state.at, 'in');
});

test('ติดตั้งทับแอปเดิม: เข้าใช้ได้เลยโดยไม่ต้องล็อกอิน และเน็ตหลุดตอนเปิดครั้งแรกก็ไม่เสียโอกาส', async () => {
  const x = await setup(); x.setJar(x.user.cookie); x.t.DB.raw.prepare('UPDATE sessions SET ua=? WHERE user_id=?').run(OLD_APP, x.user.id);
  x.net(false); let app = x.app(); await app.start(); assert.equal(app.state.at, 'out'); assert.equal(x.kept.has('moved'), false);
  x.net(true); app = x.app(); await app.start(); assert.equal(app.state.at, 'in'); assert.equal(x.jar(), '', 'คุกกี้เดิมถูกล้าง');
  assert.equal((await app.api<{ email: string }>('/api/me')).email, 'mint@example.com');
  await app.logout(); assert.equal(x.kept.has('login'), false); app = x.app(); await app.start(); assert.equal(app.state.at, 'out', 'ออกจากระบบแล้วต้องไม่ย้ายกลับมาเอง');
});

test('ย้ายจากแอปเดิมที่เปิดแจ้งเตือนไว้: การลงทะเบียนเดิมผูกกับการล็อกอินใหม่ ออกจากระบบแล้วใช้ไม่ได้อีก', async () => {
  const phone = 'f'.repeat(140), x = await setup({ push: phone }), row = () => x.t.DB.raw.prepare('SELECT f.app, f.lang, (SELECT COUNT(*) FROM sessions s WHERE s.token=f.sess) live FROM fcm_tokens f WHERE f.token=?').get(phone);
  x.setJar(x.user.cookie); x.t.DB.raw.prepare('UPDATE sessions SET ua=? WHERE user_id=?').run(OLD_APP, x.user.id);
  await x.at('/api/push/fcm', { method: 'POST', headers: { cookie: x.user.cookie, 'content-type': 'application/json' }, body: JSON.stringify({ token: phone }) });
  const app = x.app(); await app.start(); assert.equal(app.state.at, 'in'); assert.deepEqual({ ...row() }, { app: 2, lang: 'th', live: 1 });
  await app.logout(); assert.equal(row()!.live, 0);
});

test('เครื่องที่ไม่เคยมีแอปเดิม: ไม่ส่งคุกกี้เลย · ออกจากระบบได้แม้ไม่มีเน็ต', async () => {
  const x = await setup({ upgrade: false }), app = x.app(); await app.start(); assert.equal(x.sent.length, 0);
  await app.login(); await app.handle(await x.press()); assert.equal(app.state.at, 'in');
  x.net(false); await assert.rejects(app.api('/api/me'), (e: unknown) => e instanceof ApiError && e.code === 'offline'); assert.equal(app.state.at, 'in', 'เน็ตหลุดไม่ใช่ถูกยกเลิก');
  await app.logout(); assert.deepEqual(app.state, { at: 'out' }); assert.equal(x.kept.has('login'), false);
});
