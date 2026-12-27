// ลิมิต สิทธิ์รีเซ็ต ซื้อรีเซ็ต หลายแพลน กระดิ่ง ประมาณลิมิต และฉากหลัง: เทียบกับโค้ดเว็บ และลองกับ Worker ตัวจริงด้วย session ของแอป
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { addModel, addPlan, makeEnv, sha } from '../../astracode/tests/helpers.mjs';
import { backdropOf, SCENES } from '../src/core/backdrop.ts';
import { billed, canSmart, estimatePath, estimateText, type Estimate } from '../src/core/estimate.ts';
import { offers, packOf, pastWord, scope, subNow, subToSend, tokens, usageNow, withUsage, type Pack, type Past, type Quote, type Right } from '../src/core/limits.ts';
import type { Me, Model, Usage } from '../src/core/models.ts';
import { noticeText, unseen, type Notice } from '../src/core/notices.ts';

const DAY = 864e5, THAI = /[\u0E01-\u0E3E\u0E40-\u0E7F]/, file = (f: string) => readFileSync(new URL('../../astracode/public/' + f, import.meta.url), 'utf8');
const grab = (s: string, a: string, b: string) => { const i = s.indexOf(a); assert.ok(i >= 0, a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, b); return s.slice(i, j); };
/** ลูกค้าหนึ่งคนที่ล็อกอินในแอป */
async function customer(o: { balance?: number; plan?: object } = {}) {
  const t = await makeEnv({ K: 'k' }), db = t.DB.raw, token = 'kya_' + 'cd'.repeat(32); await t.json('/api/version');
  const m = addModel(t.DB, { name: 'Claude A', base_url: 'http://127.0.0.1:9' }), p = addPlan(t.DB, { name: 'Pro', price: 399, limit_4h: 100, limit_week: 100, models: [m.id], ...o.plan }), u = await t.user({ balance: o.balance ?? 100 }) as unknown as { id: number };
  db.prepare('UPDATE users SET plan_id=?, plan_expires=? WHERE id=?').run(p.id, Date.now() + 20 * DAY, u.id);
  db.prepare("INSERT INTO sessions (token,user_id,expires,created_at,ua,app) VALUES (?,?,?,?,'Kyber app',1)").run(await sha(token), u.id, Date.now() + DAY, Date.now());
  const api = async <T>(path: string, body?: object, method = body ? 'POST' : 'GET') => { const r = await t.json(path, { method, body, headers: { authorization: 'Bearer ' + token } }); return { status: r.status as number, data: r.data as T }; };
  const spend = (units: number, sub?: number) => { const now = Date.now(); db.prepare('UPDATE users SET sess_start=?, week_start=? WHERE id=?').run(now - 5000, now - 5000, u.id); if (sub) db.prepare('UPDATE subscriptions SET sess_start=?, week_start=? WHERE id=?').run(now - 5000, now - 5000, sub); db.prepare('INSERT INTO usage (user_id,model_id,tokens_in,tokens_out,tokens_cache,units,cost,created_at,src' + (sub ? ',sub_id' : '') + ") VALUES (?,?,1,1,0,?,0,?,'chat'" + (sub ? ',?' : '') + ')').run(u.id, m.id, units, now - 1000, ...(sub ? [sub] : [])); };
  return { t, db, u, m, p, api, spend, me: async () => (await api<Me>('/api/me')).data };
}

test('ซื้อรีเซ็ต: เห็นราคาของเซิร์ฟเวอร์ ราคาเก่าไม่ถูกตัดเงิน กดซ้ำไม่เสียสองครั้ง และลิมิตในแอปเปลี่ยนตาม', async () => {
  const c = await customer({ balance: 100 });
  assert.ok(!(await c.me()).plan.reset_buy, 'ยังไม่เปิดขาย: ไม่ขึ้นในแอป'); assert.equal((await c.api('/api/limits/buy')).status, 404);
  c.db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('reset_buy_on','1'),('reset_markup','1.3')").run();
  assert.ok((await c.me()).plan.reset_buy); assert.deepEqual(offers((await c.api<Quote>('/api/limits/buy')).data), [], 'ยังไม่ได้ใช้ลิมิต: ไม่มีอะไรให้ซื้อ');
  c.spend(30);
  const q = (await c.api<Quote>('/api/limits/buy')).data, list = offers(q); assert.equal(q.balance, 100);
  assert.deepEqual(list.map(x => [x.pct, x.back]), [[25, 25], [50, 30]], 'ใช้ไป 30%: 50 75 100 คืนได้เท่ากัน เหลือตัวเดียว และบอกจำนวนที่คืนจริง');
  assert.equal((await c.api('/api/limits/buy', { pct: 50, price: list[1]!.price - 1 })).status, 409); assert.equal((await c.me()).balance, 100, 'ราคาไม่ตรง: ไม่ตัดเงิน');
  const [a, b] = await Promise.all([1, 2].map(() => c.api<{ balance: number; usage: Usage; restore_pct: number }>('/api/limits/buy', { pct: 50, price: list[1]!.price }))), won = [a!, b!].filter(r => r.status === 200);
  assert.equal(won.length, 1, 'กดสองครั้งพร้อมกันสำเร็จครั้งเดียว'); const me = await c.me(); assert.equal(me.balance, 100 - list[1]!.price); assert.equal(me.usage.pctWeek, 0);
  assert.equal(withUsage(me, won[0]!.data.usage).usage.pctWeek, 0);
  const past = (await c.api<Past[]>('/api/limits/history')).data; assert.equal(past.length, 1); assert.equal(pastWord(past[0]!, 'en'), `Bought a reset: 50% (฿${list[1]!.price})`); assert.match(pastWord(past[0]!, 'th'), /^ซื้อรีเซ็ต 50%/);
});

test('สิทธิ์รีเซ็ตที่ได้มา: ทุกขอบเขตมีคำอังกฤษ ใช้แล้วลดลงหนึ่ง และลิมิตกลับมา', async () => {
  const c = await customer(); c.spend(40); await c.api('/api/limits/history');
  const grant = c.db.prepare('INSERT INTO reset_grants (user_id,vendor,model_id,created_at,expires_at,pct) VALUES (?,?,?,?,?,?)'), now = Date.now();
  for (const [v, m, pct] of [[null, null, null], [null, null, null], [null, null, 25], ['Anthropic', null, null], [null, c.m.id, null]]) grant.run(c.u.id, v, m, now, now + DAY, pct);
  const me = await c.me(), rights = me.reset_list!; assert.equal(me.reset_credits, 5); assert.deepEqual(rights.map(r => r.k).sort(), ['all', 'm:' + c.m.id, 'p:25', 'v:Anthropic']);
  assert.deepEqual(Object.fromEntries(rights.map(r => [r.k.slice(0, 1), scope(r.label, 'en')])), { a: 'all models', p: 'all models, 25% back', v: 'Anthropic models', m: 'Claude A' });
  for (const r of rights) { assert.equal(scope(r.label, 'th'), r.label); assert.ok(!THAI.test(scope(r.label, 'en')), r.label); }
  const part = (await c.api<{ credits: Right[]; left: number; usage: Usage }>('/api/limits/reset', { k: 'p:25' })).data; assert.equal(part.left, 4); assert.equal(part.usage.pctWeek, 15);
  const all = (await c.api<{ credits: Right[]; left: number; usage: Usage }>('/api/limits/reset', { k: 'all' })).data; assert.equal(all.left, 3); assert.equal(all.usage.pctWeek, 0); assert.equal(all.credits.find(r => r.k === 'all')!.n, 1);
  assert.equal((await c.api('/api/limits/reset', { k: 'p:25' })).status, 400); // ใช้หมดแล้วหรือยังไม่ได้ใช้ลิมิต: ไม่เสียสิทธิ์อื่น
  for (const r of (await c.api<Past[]>('/api/limits/history')).data) assert.ok(!THAI.test(pastWord(r, 'en')), pastWord(r, 'en'));
  for (const [text, en] of [['คืน 40%', '40% back'], ['ทั้งหมด', 'all models'], ['โมเดล #7', '#7'], ['อะไรก็ไม่รู้', '']]) assert.equal(scope(text!, 'en'), en);
  assert.equal(pastWord({ kind: 'direct', scope: 'ทั้งหมด', n: null, created_at: 1 }, 'en'), 'Reset by Kyber'); assert.equal(pastWord({ kind: 'grant', scope: 'ทั้งหมด', n: 2, created_at: 1 }, 'en'), 'Got a reset: all models ×2');
});

test('หลายแพลน: ใบที่ใช้อยู่ตรงกับเว็บ ใบที่หมดอายุแล้วไม่ถูกส่งไป และลิมิตลงถูกใบ', async () => {
  const c = await customer(), now = Date.now(), p2 = addPlan(c.t.DB, { name: 'Max', price: 749, limit_4h: 200, limit_week: 200, models: [c.m.id], sort: 3 }); c.db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('multi_plan','1')").run(); await c.me();
  c.db.prepare("INSERT INTO subscriptions (user_id,plan_id,starts_at,expires_at,status,created_at) VALUES (?,?,?,?,'active',?)").run(c.u.id, p2.id, now - 1000, now + 21 * DAY, now); // ใบแรกเซิร์ฟเวอร์ย้ายมาจากแพลนเดิมให้เอง
  const start = (await c.me()).subs!, ids = [start.find(x => x.name === 'Pro')!.id, start.find(x => x.name === 'Max')!.id];
  c.spend(50, ids[1]); let me = await c.me(); assert.equal(me.subs?.length, 2); const main = me.subs!.find(x => x.primary)!.id, other = me.subs!.find(x => !x.primary)!.id;
  const box = vm.createContext({ me, localStorage: { getItem: () => String((box as { pick?: number }).pick ?? '') } }) as { pick?: number; me: Me; X: { cur(): { id: number } | null } }; vm.runInContext(grab(file('app.js'), 'const subSel = ', '\n') + '\n' + grab(file('app.js'), 'const curSub = ', '\n') + '\nglobalThis.X = { cur: curSub };', box as vm.Context);
  for (const pick of [0, main, other, 999]) { box.pick = pick; assert.equal(subNow(me, pick)!.id, box.X.cur()!.id, String(pick)); }
  assert.equal(subToSend(me, other), other); assert.equal(subToSend(me, 999), undefined); assert.equal(subToSend(me, 0), undefined); assert.equal(subToSend({ ...me, subs: null }, other), undefined); assert.equal(subNow({ ...me, subs: null }), null);
  assert.equal(usageNow(me, ids[1])!.pctWeek, 25); const next = withUsage(me, { pct4h: 60, pctWeek: 70, reset4h: 1, resetWeek: 2, sub_id: ids[1]! }); assert.equal(usageNow(next, ids[1])!.pctWeek, 70); assert.equal(usageNow(next, ids[0])!.pctWeek, me.subs!.find(x => x.id === ids[0])!.pctWeek, 'อีกใบไม่เปลี่ยน');
  assert.equal((await c.api(`/api/subs/${other}/primary`, undefined, 'POST')).status, 200); me = await c.me(); assert.equal(me.subs!.find(x => x.primary)!.id, other);
});

test('แพลนที่นับเป็นจำนวนครั้ง: แอปได้จำนวนที่เหลือ และไม่ขายรีเซ็ต', async () => {
  const c = await customer({ plan: { limit_4h: 50, limit_week: 300 } }); c.db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('reset_buy_on','1')").run(); c.db.prepare('UPDATE plans SET count_req=1 WHERE id=?').run(c.p.id); c.spend(12);
  const me = await c.me(); assert.deepEqual([usageNow(me)!.req!.left, usageNow(me)!.req!.left4], [288, 38]); assert.ok(!me.plan.reset_buy);
});

test('แพ็ก: เหลือเท่าไรและพออีกกี่วัน คิดเท่ากับเว็บ', () => {
  const src = file('app.js'), box = vm.createContext({ LOC: 'th-TH', ic: () => '', esc: String, Date }) as { X: { packMeter(c: Pack): string; tokFmt(n: number): string } }; vm.runInContext(grab(src, 'const tokFmt', '\n') + '\n' + grab(src, 'function packMeter', '\n}') + '\n}\nglobalThis.X = { packMeter, tokFmt };', box as vm.Context);
  const now = Date.now(), packs: Pack[] = [{ pack: 'A', left: 0, amount: 0, tokens: 6e6, tokens_total: 10e6, created_at: now - 10 * DAY, expires_at: now + 20 * DAY }, { pack: 'B', left: 90, amount: 100, tokens: null, tokens_total: null, created_at: now - 10 * DAY, expires_at: now + 5 * DAY }, { pack: 'C', left: 100, amount: 100, tokens: null, tokens_total: null, created_at: now, expires_at: now + 30 * DAY }, { pack: 'D', left: 0, amount: 0, tokens: 2e5, tokens_total: 5e6, created_at: now - 3 * DAY, expires_at: now + 9 * DAY }];
  for (const c of packs) { const html = box.X.packMeter(c), p = packOf(c, now); assert.ok(html.includes(`อีก ${p.ends} วัน`), c.pack!); assert.ok(html.includes(`เหลือ ${Math.round(p.pct)}%`)); assert.ok(html.includes(p.days === 0 ? 'ยังไม่ได้ใช้' : p.days === null ? 'พอใช้จนแพ็กหมดอายุ' : `พออีก ~${p.days} วัน`), c.pack + ' ' + p.days); if (p.tok) assert.ok(html.includes(`<b>${tokens(p.left)}</b>`)); }
  for (const n of [0, 999, 1500, 25e3, 1234567, 15e6]) assert.equal(tokens(n), box.X.tokFmt(n));
});

test('กระดิ่ง: ทุกเรื่องที่เซิร์ฟเวอร์ส่งมีคำอังกฤษ และจุดแดงขึ้นเฉพาะเรื่องใหม่', async () => {
  const c = await customer(), now = Date.now(); c.spend(85); c.db.prepare('UPDATE users SET plan_expires=? WHERE id=?').run(now + 2 * DAY, c.u.id);
  const pay = c.db.prepare('INSERT INTO payments (user_id,plan_id,amount,status,kind,slip_key,created_at,approved_at) VALUES (?,?,?,?,?,?,?,?)'); pay.run(c.u.id, c.p.id, 100, 'approved', 'topup', 's1', now, now); pay.run(c.u.id, c.p.id, 399, 'approved', 'plan', 's2', now, now); pay.run(c.u.id, c.p.id, 399.5, 'rejected', 'plan', 's3', now, null);
  const month = new Date(now + 7 * 36e5).toISOString().slice(0, 7); c.db.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at,budget,spent,spent_month,revoked) VALUES (?,?,?,?,?,?,?,?,0)').run(c.u.id, 'ร้าน', 'h', 'sk', now, 100, 90, month);
  for (const src of ['chat', 'api', 'api']) c.db.prepare("INSERT INTO events (kind,detail,created_at) VALUES ('fallback',?,?)").run(JSON.stringify({ from: 'Claude A', to: 'Claude ' + src, src, user: c.u.id }), now);
  const { status, data: list } = await c.api<Notice[]>('/api/notifications'); assert.equal(status, 200); const en = list.map(n => noticeText(n.text, 'en'));
  for (const [i, x] of en.entries()) assert.ok(!THAI.test(x.replace('"ร้าน"', '')), `${list[i]!.text} → ${x}`);
  for (const re of [/฿100 was added/, /payment of ฿399 went through\. The Pro plan is on/, /slip for ฿399\.5 was not accepted/, /plan ends on \d{4}-/, /used ฿90\.00 of its ฿100 budget/, /used 85% of your monthly limit/, /used Claude chat instead, 1 time in 24 hours$/, /used Claude api instead, 2 times in 24 hours \(through the API\)/]) assert.ok(en.some(x => re.test(x)), String(re) + '\n' + en.join('\n'));
  c.spend(40); assert.ok((await c.api<Notice[]>('/api/notifications')).data.some(n => /monthly limit is used up/.test(noticeText(n.text, 'en'))));
  assert.ok(list.every(n => ['/account', '/plans', '/developers', '/status'].includes(n.href))); assert.equal(noticeText(list[0]!.text, 'th'), list[0]!.text); assert.ok(unseen(list, 0)); assert.ok(!unseen(list, now + DAY)); assert.ok(!unseen([], 0));
});

const M = (o: Partial<Model>): Model => ({ id: 3, name: 'Nova', provider: 'openai', effort: 'none', effort_levels: null, ...o });
test('ประมาณลิมิต: ถามเมื่อควรถาม ใช้แถวของช่องพิเศษ และบอกโมเดลที่ถูกกว่า', async () => {
  const ask = { model: M({}), chat: null, text: 'สวัสดี', files: 0, smart: false }; assert.equal(estimatePath(ask), '/api/estimate?model_id=3&chat_id=&chars=6&smart=0');
  assert.equal(estimatePath({ ...ask, text: '  ' }), ''); assert.equal(estimatePath({ ...ask, model: M({ id: 0 }) }), '', 'Auto'); assert.equal(estimatePath({ ...ask, model: M({ provider: 'image' }) }), '');
  assert.equal(billed(M({ fast_id: 9 }), 'fast'), 9); assert.equal(billed(M({}), 'fast'), 3); assert.equal(estimatePath({ ...ask, model: M({ fast_id: 9 }), lane: 'fast', chat: 7, files: 100, smart: true }), '/api/estimate?model_id=9&chat_id=7&chars=106&smart=1');
  assert.equal(estimateText(6, { pct: null }, 'en'), null); assert.deepEqual(estimateText(700, { pct: 0.05 }, 'en'), { text: 'About 200 tokens · under 0.1% of your monthly limit', alt: '' }); assert.deepEqual(estimateText(700, { pct: 3, alt: { id: 1, name: 'River', pct: 0.2 } }, 'th'), { text: 'ประมาณ ~200 token · ~3% ของลิมิตเดือน', alt: 'ใช้ River ~0.2%' });
  const c = await customer(), r = await c.api<Estimate>(estimatePath({ ...ask, model: M({ id: c.m.id }) })); assert.equal(r.status, 200); assert.ok(estimateText(6, r.data, 'en')!.text.endsWith('of your monthly limit'));
});
test('Smart: ขึ้นเฉพาะแชตที่เป็นงานและโมเดลเดียวกับที่เว็บเปิดให้', () => {
  const re = /isTask\(\) && (\/.+?\/i)\.test/.exec(file('chat.js'))![1]!, web = new RegExp(re.slice(1, -2), 'i');
  for (const name of ['Claude Opus 5', 'Claude Opus Eco', 'Claude Sonnet 5', 'opus', 'Octopus']) { assert.equal(canSmart(M({ name }), true), web.test(name), name); assert.equal(canSmart(M({ name }), false), false); }
});

test('ฉากหลัง: มีภาพครบทุกฉากของเว็บ และค่าที่เสียไม่ทำให้แอปล้ม', () => {
  const web = [...file('bg.js').matchAll(/(\w+): \['(?:preset|3d)', '/g)].map(m => m[1]); assert.deepEqual([...SCENES], web, 'bg.js มีฉากใหม่: รัน tools/scenes.mjs แล้วเพิ่มใน SCENES กับ Backdrop.tsx');
  const ui = readFileSync(new URL('../src/ui/chat/Backdrop.tsx', import.meta.url), 'utf8'); for (const x of SCENES) { assert.ok(ui.includes(`assets/bg/${x}.jpg`)); assert.ok(readFileSync(new URL(`../assets/bg/${x}.jpg`, import.meta.url)).length > 9000); }
  const of = (bg: unknown) => backdropOf({ bg } as Me);
  assert.deepEqual(of('{"kind":"preset","id":"aurora","dim":40,"blur":3}'), { scene: 'aurora', picture: '', dim: 0.4, blur: 3 }); assert.deepEqual(of({ kind: '3d', id: 'waves', dim: 999, blur: 9 }), { scene: 'waves', picture: '', dim: 0.85, blur: 0 }); assert.deepEqual(of('{"kind":"img","id":"/api/img/1/a.png"}'), { scene: null, picture: '/api/img/1/a.png', dim: 0, blur: 0 });
  for (const bad of [null, undefined, '', '{', '"x"', '{"kind":"preset","id":"ใหม่"}', '{"kind":"img"}', '{"kind":"video","id":"x"}']) assert.equal(of(bad), null, String(bad));
});
