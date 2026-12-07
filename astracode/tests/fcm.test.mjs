// แจ้งเตือนเข้าแอป Android (FCM HTTP v1): ลงทะเบียนโทเคน → ส่งด้วย service account ที่ตั้งในหลังบ้าน → โทเคนที่ถอนแอปแล้วถูกลบ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';

test('FCM: app registers a token, push is signed with the service account, dead tokens are removed, the key never leaves admin settings', async () => {
  const t = await makeEnv(), u = await t.user(), admin = await t.user({ role: 'admin' });
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const pem = '-----BEGIN PRIVATE KEY-----\n' + Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64') + '\n-----END PRIVATE KEY-----\n';
  const put = await t.json('/api/admin/settings', { method: 'PUT', cookie: admin.cookie, body: { fcm_service_account: JSON.stringify({ project_id: 'proj-1', client_email: 'sa@proj-1.iam', private_key: pem }) } });
  assert.equal(put.status, 200); assert.equal(put.data.fcm_set, true); assert.equal(put.data.fcm_service_account, undefined, 'key is not sent back');
  const good = 'a'.repeat(120), dead = 'b'.repeat(120);
  assert.equal((await t.json('/api/push/fcm', { method: 'POST', cookie: u.cookie, body: { token: 'short' } })).status, 400);
  for (const token of [good, dead]) assert.equal((await t.json('/api/push/fcm', { method: 'POST', cookie: u.cookie, body: { token } })).status, 200);
  const real = globalThis.fetch, sent = []; let jwtOk = false;
  globalThis.fetch = async (url, o = {}) => {
    url = String(url);
    if (url === 'https://oauth2.googleapis.com/token') {
      const [h, p, s] = o.body.get('assertion').split('.');
      jwtOk = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', kp.publicKey, Buffer.from(s, 'base64url'), new TextEncoder().encode(h + '.' + p)) && JSON.parse(Buffer.from(p, 'base64url')).iss === 'sa@proj-1.iam';
      return Response.json({ access_token: 'at-1', expires_in: 3600 });
    }
    if (url === 'https://fcm.googleapis.com/v1/projects/proj-1/messages:send') {
      const m = JSON.parse(o.body).message; sent.push({ ...m, auth: o.headers.authorization });
      return m.token === dead ? Response.json({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }, { status: 404 }) : Response.json({ name: 'ok' });
    }
    return real(url, o);
  };
  try {
    const r = await t.json('/api/push/test', { method: 'POST', cookie: u.cookie });
    assert.equal(r.status, 200); assert.equal(r.data.n, 1); assert.ok(jwtOk, 'JWT signed by the service account key');
    assert.equal(sent.length, 2); assert.equal(sent[0].auth, 'Bearer at-1'); assert.equal(sent.find(x => x.token === good).data.url, '/account');
    assert.deepEqual(t.DB.raw.prepare('SELECT token FROM fcm_tokens').all().map(x => x.token), [good], 'unregistered token removed');
    assert.equal((await t.json('/api/push/fcm', { method: 'DELETE', cookie: u.cookie, body: { token: good } })).status, 200);
    assert.equal(t.DB.raw.prepare('SELECT COUNT(*) n FROM fcm_tokens').get().n, 0);
  } finally { globalThis.fetch = real; }
});
