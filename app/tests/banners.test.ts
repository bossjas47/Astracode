// ป้ายโปรของโมเดลและแถบเหนือช่องพิมพ์: เทียบกับโค้ดเว็บ และกับข้อมูลที่ Worker ตัวจริงส่งมา
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { customer, DAY } from './customer.ts';
import { bannersOf, plain, type Banner, type News } from '../src/core/banners.ts';
import { drain, type Me, type Model } from '../src/core/models.ts';
import { mulOf, offerLine, offerNow, offerTag } from '../src/core/offer.ts';

const THAI = /[\u0E01-\u0E3E\u0E40-\u0E7F]/, M = (o: Partial<Model>): Model => ({ id: 1, name: 'Claude A', provider: 'openai', effort: 'none', effort_levels: null, multiplier: 4.6, ...o });
test('ป้ายโปรของโมเดล: คำ ตัวเลข และวันหมด ตรงกับเว็บทั้งสองภาษา · หมดเวลาแล้วหายเอง', () => {
  const app = readFileSync(new URL('../../astracode/public/app.js', import.meta.url), 'utf8'), line = (a: string) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf('\n', i)); }, now = Date.now();
  for (const lang of ['th', 'en'] as const) {
    const box = { window: { LANG: lang } } as Record<string, any>; vm.runInNewContext(`${line('const L4 = ')}\n${['Now', 'Day', 'Tag', 'Line'].map(k => line('const offer' + k)).join('\n')}\n${line('const mulOf')}\nX = { offerNow, offerTag, offerLine, mulOf };`, Object.assign(box, { X: null })); // eslint-disable-line @typescript-eslint/no-explicit-any
    for (const offer of [null, undefined, { less: 50, off: 20, until: now + 3 * DAY }, { less: 50, off: 0, until: null }, { less: 0, off: 20, until: now + DAY }, { less: 50, off: 20, until: now - 1 }]) for (const wallet of [false, true]) {
      const m = M({ offer, wallet }); assert.equal(!!offerNow(m), !!box.X.offerNow(m)); assert.equal(offerTag(m, lang), box.X.offerTag(m)); assert.equal(offerLine(m, lang), box.X.offerLine(m)); assert.equal(mulOf(m), box.X.mulOf(m));
    }
  }
  assert.equal(drain(M({}), ''), 5); assert.equal(drain(M({ offer: { less: 50, off: 0, until: now + DAY } }), ''), 4, 'จุดใช้ลิมิตนับตามที่หักจริง'); assert.equal(drain(M({ offer: { less: 50, off: 0, until: now - 1 } }), ''), 5);
});

const first = (l: Banner[]) => l[0]?.id ?? '', ids = (l: Banner[]) => l.map(b => b.id);
test('แถบจากเซิร์ฟเวอร์ตัวจริง: ลิมิตเต็ม ใกล้เต็ม แพลนใกล้หมด โปรโมเดล และประกาศ', async () => {
  const c = await customer({ balance: 0 }), news = async () => (await c.api<News>('/api/settings/public')).data, en = { lang: 'en' as const, fresh: true, shut: {} }, quiet = async () => ({ ...await news(), topup_promo: null });
  assert.deepEqual(bannersOf(await c.me(), await quiet(), en), []);
  const fresh = await customer({ balance: 0 }); fresh.db.prepare('UPDATE models SET promo_pct=20, promo_mult=0.5, promo_start=?, promo_end=?').run(Date.now() - DAY, Date.now() + 2 * DAY);
  const me = await fresh.me(); assert.deepEqual([me.models[0]!.offer!.less, me.models[0]!.offer!.off], [50, 20]); let l = bannersOf(me, await quiet(), en); assert.deepEqual(ids(l), ['offer']); assert.match(l[0]!.text, /^A uses 50% less of your limit until \d+ \w+$/); assert.deepEqual(l[0]!.acts[0], { label: 'Try it', to: 'model', id: me.models[0]!.id, main: true });
  assert.deepEqual(bannersOf(me, await quiet(), { ...en, shut: { offer: l[0]!.key } }), []); assert.deepEqual(bannersOf(me, await quiet(), { ...en, fresh: false }), [], 'ระหว่างแชตไม่ขึ้นโปร');
  fresh.spend(85); l = bannersOf(await fresh.me(), await quiet(), { ...en, fresh: false }); assert.deepEqual(ids(l), ['high']); assert.equal(l[0]!.text, 'You have used 85% of your limit'); assert.ok(l[0]!.key);
  fresh.spend(30); l = bannersOf(await fresh.me(), await quiet(), en); assert.equal(first(l), 'full'); assert.equal(l[0]!.key, '', 'ลิมิตเต็มปิดไม่ได้'); assert.match(l[0]!.text, /^Your limit is used up\. It resets in 4 h$|^Your limit is used up\. It resets in 30 days$/); assert.deepEqual(l[0]!.acts.map(a => a.to), ['web', 'web']);
  fresh.db.prepare('UPDATE users SET balance=50, plan_expires=? WHERE id=?').run(Date.now() + 2 * DAY - 6e4, fresh.u.id); l = bannersOf(await fresh.me(), await quiet(), en); assert.equal(l[0]!.acts[0]!.to, 'wallet'); assert.equal(l[1]!.id, 'renew'); assert.equal(l[1]!.text, 'Pro ends in 2 days'); assert.match((l[1]!.acts[0] as { path: string }).path, /^\/plans\?plan=\d+$/); assert.ok(!ids(l).includes('offer'), 'มีแถบอื่นแล้วไม่ต้องบอกโปร');
  fresh.db.prepare('UPDATE users SET wallet_overflow=1 WHERE id=?').run(fresh.u.id); l = bannersOf(await fresh.me(), await quiet(), en); assert.match(l[0]!.text, /Paying from your Wallet now \(฿50\)$/); assert.ok(l[0]!.key && !l[0]!.bad, 'ยังใช้ต่อได้: ปิดได้');
});
test('บัญชีที่ยังใช้ไม่ได้: บอกสองทางเริ่มใช้ · เงินใกล้หมด · ประกาศและโปรเติมเงิน', async () => {
  const c = await customer({ balance: 0 }); c.db.prepare('UPDATE users SET plan_id=NULL, plan_expires=NULL WHERE id=?').run(c.u.id); c.db.prepare("INSERT INTO plans (name,price,limit_4h,limit_week,active,sort) VALUES ('Free',0,0,0,1,0)").run();
  const me = await c.me(), o = { lang: 'en' as const, fresh: true, shut: {} }; if (me.starter) { const b = bannersOf(me, {}, o)[0]!; assert.equal(b.id, 'start'); assert.ok(b.text.endsWith(`or get ${me.starter.name} for ฿${me.starter.price} a month`)); assert.deepEqual(b.acts.map(a => (a as { path: string }).path), ['/plans?topup=1', `/plans?plan=${me.starter.id}`]); } else assert.fail('เซิร์ฟเวอร์ไม่ส่ง starter');
  const low = bannersOf({ ...me, starter: null, balance: 4.5, usage: { pct4h: 0, pctWeek: 0, reset4h: null, resetWeek: null }, plan: { ...me.plan, paid: false } }, {}, o); assert.deepEqual(ids(low), ['money']); assert.equal(low[0]!.text, '฿4.50 left in your Wallet');
  c.db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('announcement','📣 **พรุ่งนี้**ปิดปรับปรุง ดู [สถานะ](/status)')").run(); const site = (await c.api<News>('/api/settings/public')).data; assert.equal(site.announcement, '📣 **พรุ่งนี้**ปิดปรับปรุง ดู [สถานะ](/status)');
});
const base: Me = { id: 1, email: 'a@b.co', balance: 100, plan: { id: 2, name: 'Pro', paid: true, expires: 1 }, usage: { pct4h: 1, pctWeek: 1, reset4h: null, resetWeek: null }, models: [] };
test('ข่าวและโปร: ลำดับ ปิดแล้วไม่ขึ้นซ้ำ และทุกแถบมีสองภาษา', () => {
  const now = Date.now(), me: Me = { ...base, next_plan: { id: 5, name: 'Max', price: 1000 }, trial_offer: { code: 'TRY-1', pct: 20, pct_high: 10, high_from: 700, trial_end: now + 1.5 * DAY }, renew: { plan_id: 2, name: 'Pro', exp: now - DAY, lapsed: true, code: 'BACK', pct: 15 } }, news: News = { announcement: 'Hello', topup_promo: { label: 'x', pct: 12, min: 100, end: now + 5 * 36e5 }, promo: { until: now + DAY, x4h: 2, xweek: 1.5 } };
  const of = (lang: 'th' | 'en', shut = {}) => bannersOf(me, news, { lang, fresh: true, shut, now }), l = of('en'); assert.deepEqual(ids(l), ['trial', 'renew', 'topup', 'news']); for (const b of l) assert.ok(!THAI.test(b.text + b.acts.map(a => a.label)), b.text); for (const b of of('th')) assert.ok(THAI.test(b.text), b.text);
  assert.equal(l[0]!.text, 'Your trial ends in 2 days. Upgrade and save 20% (10% from Pro up) with code TRY-1'); assert.equal(l[1]!.text, 'Pro has ended. Your chats and files are still here. Renew and save 15% with code BACK'); assert.equal(l[2]!.text, '12% extra when you top up ฿100 or more. Ends in 5 h'); assert.match(l[3]!.text, /^This month every plan gets x2/);
  assert.deepEqual(ids(of('en', { trial: l[0]!.key, topup: l[2]!.key })), ['renew', 'news']); assert.deepEqual(ids(of('en', { news: 'Hello' })), ['trial', 'renew', 'topup', 'news'], 'ประกาศคนละข้อความยังขึ้น');
  const full = bannersOf({ ...me, usage: { ...base.usage, pctWeek: 100, resetWeek: now + 3 * DAY } }, {}, { lang: 'en', fresh: false, shut: {}, now })[0]!; assert.deepEqual(full.acts.at(-1), { label: 'Max ฿900 (−10%)', to: 'web', path: '/plans?plan=5&coupon=TRY-1' });
});
test('หลายแพลน: ใบหนึ่งเต็มแต่อีกใบยังเหลือ ไม่บอกว่าเต็ม · เลือกใบที่เต็มเอง = บอก', () => {
  const u = (pct: number) => ({ pct4h: pct, pctWeek: pct, reset4h: Date.now() + 36e5, resetWeek: Date.now() + DAY }), me: Me = { ...base, usage: u(100), subs: [{ id: 1, name: 'A', primary: true, expires: 1, ...u(100) }, { id: 2, name: 'B', expires: 1, ...u(10) }] }, o = { lang: 'en' as const, fresh: false, shut: {} };
  assert.deepEqual(bannersOf(me, {}, o), []); assert.equal(first(bannersOf(me, {}, { ...o, chosen: 1 })), 'full'); assert.equal(first(bannersOf(me, {}, { ...o, chosen: 2 })), '');
});
test('ข้อความของแอดมิน: ไม่มีเครื่องหมายดิบ และปุ่มไปได้เฉพาะหน้าของเรา', () => {
  assert.deepEqual(plain('📣 **ใหม่** ดู [ราคา](/pricing?m=1) หรือ `code`'), { text: 'ใหม่ ดู ราคา หรือ code', link: { label: 'ราคา', path: '/pricing?m=1' } });
  for (const bad of ['[x](https://evil.example)', '[x](//evil.example)', '[x](javascript:alert(1))']) assert.equal(plain(bad).link, null, bad); assert.equal(plain('ธรรมดา').text, 'ธรรมดา');
});
