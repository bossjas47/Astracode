import { grantClaudeCredit } from './credits.js';
import { OLD_RENEW, teamPeriod, tooSmall } from './teams.js';
import { TEAM, teamCut, teamNo } from './teamoffer.js';
import { PRICE_GRACE, oldPriceSlip, oldPriceUntil, paidBy, paidPlan, priceShown, priceTick } from './planprice.js';
import { capsStart, BUSY_MSG, walletBusy, walletIdle, DAY, err, esc, flat, hex, json, limited, mirrorPrimary, multiOn, rand, roundFull, sha, slipGet, slipPut, subsOf, unlimit, userErr, viaProxy } from './core.js';
import { b64 } from './projects.js';
import { errorAlert, guardOn } from './supply.js';
// ---------- slip ----------
export async function getSetting(env, k) { return (await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(k).first())?.value || ''; }
export async function getSettings(env, keys) {
  const rows = (await env.DB.prepare(`SELECT key,value FROM settings WHERE key IN (${keys.map(() => '?')})`).bind(...keys).all()).results;
  return Object.fromEntries(keys.map(k => [k, rows.find(r => r.key === k)?.value || '']));
}
export const r4 = v => Math.round(v * 10000) / 10000;
export const promoOn = (m, now = Date.now()) => m.promo_pct > 0 && (!m.promo_start || m.promo_start <= now) && (!m.promo_end || now <= m.promo_end);
// ราคาขาย/1M token: ตั้งเอง หรือ ทุน + markup; base = ก่อนหักโปร
// คำต้องห้ามที่แอดมินตั้ง (คั่นด้วย , หรือขึ้นบรรทัดใหม่): กันเนื้อหาที่ทำให้คีย์ upstream โดนแบน · เทียบแบบไม่สนตัวพิมพ์
export async function blockedText(env, text, preset) { // preset = ค่า block_words ที่อ่านมาแล้ว (ไม่ต้องอ่านซ้ำ)
  const words = String((preset ?? await getSetting(env, 'block_words')) || '').split(/[,\n]/).map(x => x.trim().toLowerCase()).filter(x => x.length >= 2);
  if (!words.length) return false; const t = String((typeof text === 'function' ? text() : text) || '').toLowerCase(); // ฟังก์ชัน = ประกอบข้อความเฉพาะตอนมีคำที่ต้องกัน
  return words.some(w => t.includes(w));
}
// สมาชิกแพลนเสียเงิน: ใช้เกินลิมิต/จ่ายจากเครดิตได้ราคาต้นทุน +10% (คนทั่วไปจ่ายราคาขาย) · ไม่รวมแพลนฟรี
export const MEMBER_MARKUP = 0.10;
export const isMember = plan => !!plan && plan.price > 0;
export const memberPrice = m => { const r = v => Math.round((+v || 0) * (1 + MEMBER_MARKUP) * 10000) / 10000; return { in: r(m.cost_in), out: r(m.cost_out), cache: r(m.cost_cache), write: r(m.cost_cache_write), req: m.bill === 'request' && m.req_cost > 0 ? r(m.req_cost) : 0 }; };
// โปรชวนเพื่อน "ref12": คนที่ไม่มีแพลนเสียเงิน เติมเอง ≥ ref12_min และชวนเพื่อน ≥1 คนที่เติม ≥ ref12_min แล้ว
// → ใช้โมเดล ref12_model จาก Wallet ในราคาทุน × ref12_x ได้ไม่เกิน ref12_cap บาท ต่อ 30 วัน (เกินแล้วกลับราคาปกติ)
// เปิดโปรนี้ (ref12_on=1) = ปิดโบนัสชวนเพื่อนแบบเดิม (เครดิตทั้งคู่ + ค่าคอม %) ไม่ให้ซ้อนกันจนขาดทุน
export const REF12_TAG = ' · ref12';
const REF12_KEYS = ['ref12_on', 'ref12_x', 'ref12_min', 'ref12_model', 'ref12_cap'];
export const PRICE_KEYS = [...REF12_KEYS, 'price_markup']; // ทุกค่าตั้งที่ใช้คิดราคา Wallet
export async function ref12Conf(env, set = null) {
  const s = set || await getSettings(env, REF12_KEYS);
  return { on: s.ref12_on === '1', x: +s.ref12_x >= 1 ? +s.ref12_x : 1.2, min: +s.ref12_min > 0 ? +s.ref12_min : 100, model: (s.ref12_model || 'Claude Fable 5.1 Pure').trim(), cap: +s.ref12_cap > 0 ? +s.ref12_cap : 100 };
}
export async function ref12Status(env, uid, c) {
  c ||= await ref12Conf(env);
  const one = (sql, ...b) => env.DB.prepare(sql).bind(...b).first();
  const [own, friend, used] = await Promise.all([
    one("SELECT 1 x FROM payments WHERE user_id=? AND status='approved' AND kind='topup' AND amount>=? LIMIT 1", uid, c.min),
    one("SELECT 1 x FROM payments p JOIN users f ON f.id=p.user_id WHERE f.referred_by=? AND p.status='approved' AND p.kind='topup' AND p.amount>=? LIMIT 1", uid, c.min),
    one('SELECT COALESCE(SUM(-amount),0) n FROM wallet_tx WHERE user_id=? AND amount<0 AND ref LIKE ? AND created_at>?', uid, '%' + REF12_TAG, Date.now() - 30 * DAY),
  ]);
  const usedN = r4(+used?.n || 0);
  return { on: c.on, model: c.model, x: c.x, min: c.min, cap: c.cap, own: !!own, friend: !!friend, unlocked: c.on && !!own && !!friend, used: usedN, left: r4(Math.max(0, c.cap - usedN)) };
}
export const ref12Price = (m, x) => { const r = v => r4((+v || 0) * x); return { in: r(m.cost_in), out: r(m.cost_out), cache: r(m.cost_cache), write: r(m.cost_cache_write), req: m.bill === 'request' && m.req_cost > 0 ? r(m.req_cost) : 0 }; };
// ราคาที่คิดจาก Wallet สำหรับคำขอนี้: คืน { p, ref12 } · ref12 = { left } เมื่อได้ราคาโปร (ต้องแบ่งส่วนที่เกินเพดาน)
export async function walletPrice(env, uid, m, plan, set = null) { // set = ค่าตั้ง PRICE_KEYS ที่อ่านมาแล้ว
  if (isMember(plan)) return { p: memberPrice(m) };
  set ||= await getSettings(env, PRICE_KEYS); const c = await ref12Conf(env, set), full = await priceOf(env, m, false, set.price_markup || '');
  if (c.on && m?.name === c.model) { const st = await ref12Status(env, uid, c).catch(() => null); if (st?.unlocked && st.left > 0) return { p: ref12Price(m, c.x), base: full, ref12: st }; }
  return { p: full };
}
// ส่วนที่เกินเพดานโปร คิดราคาปกติ: promo = ราคาโปรเต็มคำขอ, full = ราคาปกติเต็มคำขอ
export const splitCap = (promo, full, left) => { if (promo <= left) return { charge: promo, promo }; const f = left / promo; return { charge: r4(left + full * (1 - f)), promo: r4(left) }; };
export async function priceOf(env, m, base, markup) { // markup = ค่า price_markup ที่อ่านมาแล้ว (ไม่ต้องอ่านซ้ำ)
  const mk = +(markup ?? await getSetting(env, 'price_markup')) || 0, off = !base && promoOn(m) ? 1 - Math.min(m.promo_pct, 100) / 100 : 1;
  const p = (v, c) => r4((v ?? c * (1 + mk / 100)) * off);
  return { in: p(m.price_in, m.cost_in), out: p(m.price_out, m.cost_out), cache: p(m.price_cache, m.cost_cache), write: p(m.price_cache_write, m.cost_cache_write), req: flat(m) ? p(m.req_price, m.req_cost) : 0 }; // req > 0 = คิดเหมาต่อ request
}
export async function walletAdd(env, uid, amount, kind, ref) {
  const r = await env.DB.prepare('UPDATE users SET balance=ROUND(balance+?,4) WHERE id=? RETURNING balance').bind(amount, uid).first();
  await env.DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(uid, amount, r?.balance ?? 0, kind, ref ?? null, Date.now()).run();
  return r?.balance;
}
// อีเมล (Resend) และแจ้งเตือนแอดมิน (Discord webhook / LINE Messaging API)
export const mailBox = (title, body, btn, link) => `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;padding:28px;background:#000;color:#f5f5f7;border-radius:20px"><h2 style="margin:0 0 12px">${title}</h2><p style="color:#c7c7cc;line-height:1.6">${body}</p>${btn ? `<a href="${link}" style="display:inline-block;margin-top:12px;background:#0071e3;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">${btn}</a>` : ''}<p style="color:#86868b;font-size:12px;margin-top:28px">Kyber · สร้างโดย Hypatia</p></div>`;
// อีเมลส่งไม่ออก: บันทึกเหตุผลชั่วโมงละครั้ง (ไม่เก็บที่อยู่ผู้รับ) ให้หลังบ้านเห็น · เดิมล้มเหลวเงียบ เตือนต่ออายุไม่ถึงลูกค้าก็ไม่มีใครรู้
const mailFail = (env, why) => limited(env, 'mailfail', 1, 3600e3).then(over => over ? null : env.DB.prepare("INSERT INTO events (kind,detail,created_at) VALUES ('mailfail',?,?)").bind(String(why).replace(/[\w.+-]+@[\w.-]+/g, '…').slice(0, 200), Date.now()).run()).catch(() => {});
export async function mail(env, to, subject, html) {
  if (!to || to.endsWith('.local')) return false;
  if (!env.RESEND_KEY) { await mailFail(env, 'ยังไม่ได้ตั้ง RESEND_KEY ใน Worker'); return false; }
  const from = (await getSetting(env, 'mail_from')) || 'Kyber by Hypatia <onboarding@resend.dev>';
  try { const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.RESEND_KEY }, body: JSON.stringify({ from, to, subject, html }) }); if (!r.ok) await mailFail(env, `Resend ${r.status}: ${await r.text().catch(() => '')}`); return r.ok; }
  catch (e) { await mailFail(env, 'ต่อ Resend ไม่ได้: ' + e.message); return false; }
}
export async function notify(env, text) {
  const s = await getSettings(env, ['alert_discord', 'alert_line_to']), jobs = [], got = { discord: 0, line: 0, push: 0, mail: 0 };
  const admins = (await env.DB.prepare("SELECT id, email FROM users WHERE role='admin'").all().catch(() => ({ results: [] }))).results;
  if (s.alert_discord) jobs.push(fetch(s.alert_discord, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: text.slice(0, 1900), allowed_mentions: { parse: [] } }) }).then(r => { got.discord = +r.ok; })); // กันข้อความผู้ใช้ปิง @everyone
  // แอดมินที่เปิดแจ้งเตือนในเครื่องไว้: ได้ push ด้วย (สลิปรอตรวจ, โมเดลล่ม, ticket ใหม่ ฯลฯ)
  jobs.push((async () => { const { sendPush } = await import('./push.js'); for (const a of admins) got.push += await sendPush(env, a.id, { title: 'Kyber แอดมิน', body: text.slice(0, 280), url: /สลิป/.test(text) ? '/admin?tab=payments' : '/admin' }) || 0; })());
  if (env.LINE_ALERT_TOKEN && s.alert_line_to) jobs.push(fetch('https://api.line.me/v2/bot/message/push', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.LINE_ALERT_TOKEN }, body: JSON.stringify({ to: s.alert_line_to, messages: [{ type: 'text', text: text.slice(0, 4900) }] }) }).then(r => { got.line = +r.ok; }));
  await Promise.allSettled(jobs);
  // ไม่มีช่องไหนส่งถึงใครเลย (ยังไม่ตั้ง Discord/LINE และไม่มีเครื่องไหนเปิดแจ้งเตือน): ส่งอีเมลหาแอดมินแทน ไม่เกิน 6 ฉบับต่อชั่วโมง · เดิมเตือนโมเดลล่มหายเงียบ
  if (!got.discord && !got.line && !got.push && !(await limited(env, 'notify:mail', 6, 3600e3).catch(() => true)))
    for (const a of admins.slice(0, 5)) if (await mail(env, a.email, 'Kyber แจ้งเตือน: ' + text.replace(/\s+/g, ' ').slice(0, 70), mailBox('แจ้งเตือนแอดมิน', esc(text.slice(0, 1500)).replace(/\n/g, '<br>'), 'เปิดหลังบ้าน', siteUrl(env) + '/admin'))) got.mail++;
  // บันทึกว่าเตือนเรื่องอะไร ถึงช่องไหน (หลังบ้าน → เหตุการณ์) · ตัดโดเมนอีเมลออกจากบันทึก
  const via = Object.entries(got).filter(x => x[1]).map(x => x.join(':')).join(' ') || 'ไม่ถึงใคร';
  await env.DB.prepare("INSERT INTO events (kind,detail,created_at) VALUES ('notify',?,?)").bind(`${via} · ${text.replace(/@[\w.-]+/g, '@…').slice(0, 300)}`, Date.now()).run().catch(() => {});
  return got;
}
/** งานข้างเคียงที่โมเดลล้ม (แปล ถอดเสียง Canvas วิดีโอ): ลูกค้าเห็นประโยคจาก plainErr ส่วนตัวดิบลง events ที่นี่ให้หลังบ้านไล่ต่อ · หมดเวลาที่เราตั้งเองไม่ใช่โมเดลล่ม จึงไม่นับ */
export const sideErr = (env, id, where, e) => { const t = String(e?.message || e || ''); return /time[d ]?.?out|abort/i.test(t) ? console.log(where, t.slice(0, 200)) : event(env, 'error', id, `${where}: ${t.slice(0, 280)}`).catch(() => {}); };
export async function event(env, kind, model_id, detail) {
  await env.DB.prepare('INSERT INTO events (kind,model_id,detail,created_at) VALUES (?,?,?,?)').bind(kind, model_id ?? null, detail ?? null, Date.now()).run();
  if (kind === 'error') { // แจ้งแอดมินครั้งแรกของแต่ละโมเดลในรอบ 30 นาที · ปัญหาฝั่งต้นทาง (เงินหมด/คีย์/ช่องทางปิด) แจ้งซ้ำทุก 6 ชม. จนกว่าจะแก้ (เดิมล่มยาวแจ้งครั้งเดียว)
    const d = String(detail), sup = supplyIssue(d);
    if (await guardOn(env)) { await errorAlert(env, model_id, d, sup); return; } // เงินหมด = เตือนครั้งเดียวต่อเงินหนึ่งก้อน · โมเดลสะดุดทั่วไปรวมในสรุป 8 โมงเช้า (supply.js)
    const n = await env.DB.prepare("SELECT COUNT(*) n FROM events WHERE kind='error' AND model_id IS ? AND created_at>?").bind(model_id ?? null, Date.now() - 1800e3).first();
    const again = sup && !(await limited(env, `supply:${model_id ?? 0}:${sup.type}`, 1, 6 * 3600e3));
    if (n.n === 1 || again) {
      const hint = sup?.hint || (/timeout|timed out|หมดเวลา|stall|ไม่ตอบภายใน/i.test(d) ? '⏱️ ผู้ขายตอบช้า/ไม่ตอบ' : '');
      const name = model_id ? (await env.DB.prepare('SELECT name FROM models WHERE id=?').bind(model_id).first().catch(() => null))?.name : null;
      await notify(env, `⚠️ Kyber: ${name ? name + ` (#${model_id})` : 'โมเดล #' + (model_id ?? '-')} ตอบไม่ได้${hint ? '\n' + hint : ''}\n${d.slice(0, 300)}`);
    }
  }
}
// error ที่แก้ได้ฝั่งเราหรือผู้ขายเท่านั้น (ลูกค้าลองใหม่กี่ครั้งก็ไม่หาย): เงิน/เครดิตต้นทางหมด · คีย์ไม่มี/ผิด · ช่องทางหรือกลุ่มคีย์ถูกปิด
export function supplyIssue(d) {
  d = String(d || '');
  if (/missing key/i.test(d)) return { type: 'nokey', hint: `🔑 Worker ไม่มีคีย์ ${(d.match(/missing key (\w+)/i) || [])[1] || ''}: ตั้ง secret ใน Cloudflare หรือปิดโมเดลนี้`, label: 'ไม่มีคีย์ใน Worker' };
  if (/insufficient[_ ]?(credit|balance|funds|quota)|\b402\b|exceeded your current quota|available credit|no active subscription|balance is zero|เครดิต/i.test(d)) return { type: 'credit', hint: '💳 เงิน/เครดิตที่ผู้ขายต้นทางหมด: เติมเงินกับผู้ขาย', label: 'เงินต้นทางหมด' };
  if (/GROUP_DISABLED|channel is currently disabled|分组已停用|account (is )?(disabled|suspended)/i.test(d)) return { type: 'channel', hint: '⛔ ผู้ขายปิดช่องทาง/กลุ่มคีย์นี้: ติดต่อผู้ขาย หรือปิดโมเดล/เปลี่ยนช่องทาง', label: 'ต้นทางปิดช่องทาง' };
  if (/invalid.?api.?key|\b401\b|unauthori[sz]ed|not bound/i.test(d)) return { type: 'key', hint: '🔑 คีย์ใช้ไม่ได้/ไม่ผูกช่องทาง: ตรวจ Worker secret ของโมเดลนี้', label: 'คีย์ใช้ไม่ได้' };
  return null;
}
export async function audit(env, u, action, detail) {
  await env.DB.prepare('INSERT INTO audit (admin_id,admin_email,action,detail,created_at) VALUES (?,?,?,?,?)').bind(u.id, u.email, action, JSON.stringify(detail ?? null).slice(0, 2000), Date.now()).run();
}
export const siteUrl = env => (env.PUBLIC_URL || '').replace(/\/$/, '') || 'https://astracode.panderx.xyz'; // ลิงก์ในอีเมล/งานเบื้องหลังที่ไม่มีคำขอให้อ่านโดเมน
export const origin = (req, env) => (env.PUBLIC_URL || '').replace(/\/$/, '') || (viaProxy(req, env) && req.headers.get('x-forwarded-host') ? 'https://' + req.headers.get('x-forwarded-host') : new URL(req.url).origin);
export async function newToken(env, uid, kind, ms) { const t = rand(24); await env.DB.prepare('INSERT INTO tokens VALUES (?,?,?,?)').bind(await sha(t), uid, kind, Date.now() + ms).run(); return t; }
export async function useToken(env, t, kind) {
  const r = await env.DB.prepare('DELETE FROM tokens WHERE hash=? AND kind=? RETURNING user_id, expires').bind(await sha(String(t || '')), kind).first();
  return r && r.expires > Date.now() ? r.user_id : null;
}
// ตรวจสลิปผ่าน API: เลือกผู้ให้บริการในหลังบ้าน (easyslip / checkslip / slip2go / byshop / ไม่ใช้)
// code: ผลแบบ Slip2Go (200200 = ผ่านทุกเงื่อนไข, 200401 บัญชีผู้รับไม่ตรง, 200402 ยอดไม่ตรง, 200500 สลิปปลอม, 200501 สลิปซ้ำ, 200404 ไม่พบ)
export const SLIP_FAIL = { '200401': 'บัญชีผู้รับเงินไม่ตรงกับร้าน', '200402': 'ยอดเงินในสลิปไม่ตรงกับยอดที่ต้องจ่าย', '200403': 'สลิปเก่าเกิน 7 วัน (หรือวันที่ในสลิปไม่ถูกต้อง)', '200404': 'ยอดในสลิปต่ำกว่าขั้นต่ำ ฿1', '200500': 'สลิปไม่ถูกต้องหรือเป็นสลิปปลอม', '200501': 'สลิปนี้ถูกใช้ไปแล้ว' };
export async function checkSlip(env, buf, type, amount, flex = false, at = 0) { // at = เวลาที่ลูกค้าส่งสลิป (ตรวจซ้ำภายหลัง: นับอายุสลิปจากตอนส่ง ไม่ใช่ตอนตรวจซ้ำ) · flex = เติมเครดิต: EasySlip เติมตามยอดในสลิป ไม่ต้องตรงกับที่กรอก
  const s = await getSettings(env, ['slip_provider', 'slip_api_url', 'slip_amount_field', 'slip2go_url', 'slip2go_receiver_type', 'slip2go_receiver_account', 'easyslip_url', 'checkslip_url', 'easyslip_receiver', 'easyslip_receiver_names', 'promptpay_id', 'bank_account', 'topup_min']);
  const provider = s.slip_provider || (s.slip_api_url ? 'byshop' : ''); if (at) s._at = at;
  try {
    if (provider === 'slip2go') {
      if (!s.slip2go_url || !env.SLIP2GO_KEY) return { result: null, amount: null };
      const cond = { checkDuplicate: true, checkAmount: { type: 'eq', amount: String(amount) } };
      if (s.slip2go_receiver_account) cond.checkReceiver = [{ ...(s.slip2go_receiver_type ? { accountType: s.slip2go_receiver_type } : {}), accountNumber: s.slip2go_receiver_account.replace(/[\s-]/g, '') }];
      const r = await fetch(s.slip2go_url.replace(/\/$/, '') + '/api/verify-slip/qr-base64/info', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.SLIP2GO_KEY },
        body: JSON.stringify({ payload: { imageBase64: `data:${type};base64,${b64(buf)}`, checkCondition: cond } }) });
      const d = await r.json().catch(() => ({}));
      return { result: JSON.stringify(d).slice(0, 4000), amount: typeof d.data?.amount === 'number' ? d.data.amount : null, code: String(d.code || r.status), ref: d.data?.transRef || null };
    }
    if (provider === 'easyslip') return await easySlip(env, s, buf, type, amount, flex);
    if (provider === 'checkslip') return await checkSlipCo(env, s, buf, type, amount, flex);
    if (provider === 'byshop') { // shortcut: ส่ง multipart (file + keyapi) และ Bearer ถ้า byshop ใช้รูปแบบอื่นให้แก้ตรงนี้ที่เดียว
      if (!s.slip_api_url || !env.SLIP_API_KEY) return { result: null, amount: null };
      const fd = new FormData(); fd.append('file', new File([buf], 'slip.' + type.split('/')[1], { type })); fd.append('keyapi', env.SLIP_API_KEY);
      const d = await (await fetch(s.slip_api_url, { method: 'POST', headers: { authorization: 'Bearer ' + env.SLIP_API_KEY }, body: fd })).json();
      const a = parseFloat((s.slip_amount_field || 'amount').split('.').reduce((o, k) => o?.[k], d));
      return { result: JSON.stringify(d).slice(0, 4000), amount: isNaN(a) ? null : a };
    }
  } catch (e) { return { result: JSON.stringify({ error: e.message }), amount: null }; }
  return { result: null, amount: null };
}

// ---------- EasySlip (https://easyslip.com) ----------
// ส่งรูปสลิป (multipart `file` + checkDuplicate) ด้วย Bearer EASYSLIP_KEY · อ่านผลได้ทั้งรูปแบบ v1 (status/data.amount.amount) และ v2 (data.rawSlip.amount.amount)
// ผลที่คืน: code 200000 = สลิปจริงและยอดตรง (pay() อนุมัติเมื่อเปิดอัตโนมัติ) · 200401/200402/200403/200501 = ปฏิเสธ · อย่างอื่น (ไม่พบสลิป โควตาหมด ตรวจผู้รับไม่ได้ ฯลฯ) = รอแอดมินตรวจเอง
export const EASYSLIP_URL = 'https://developer.easyslip.com/api/v1/verify';
const numOf = v => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null; };
const slipAmount = d => numOf(d?.amount?.amount ?? d?.amount ?? d?.rawSlip?.amount?.amount);
// เลขผู้รับในสลิปถูกปิดบังบางส่วน (เช่น 088-xxx-1234, x-xxx-x5678-x): เทียบทีละหลัก x = อะไรก็ได้ · คืน true/false หรือ null (เทียบไม่ได้)
export function receiverMatches(slip, expected) {
  const wants = [].concat(expected || []).map(e => { let w = String(e || '').replace(/\D/g, ''); if (w.startsWith('66') && w.length === 11) w = '0' + w.slice(2); return w; }).filter(Boolean);
  if (!wants.length) return true; // ไม่ได้ตั้งไว้ = ไม่ตรวจ
  const found = []; (function walk(o, k) { if (typeof o === 'string' && /account$/i.test(k || '')) found.push(o); else if (o && typeof o === 'object') for (const [kk, v] of Object.entries(o)) walk(v, kk); })(slip?.receiver ?? slip?.rawSlip?.receiver, '');
  let comparable = false;
  for (let c of found) {
    c = c.replace(/[\s-]/g, ''); if (c.startsWith('+66')) c = '0' + c.slice(3);
    if ((c.match(/\d/g) || []).length < 3) continue; // เห็นเลขน้อยเกินไป: เทียบไม่ได้
    for (const want of wants) {
      if (c.length !== want.length) continue; // ยาวไม่เท่ากัน (เบอร์โทรเทียบกับเลขบัญชี): ข้าม
      comparable = true; if ([...c].every((ch, i) => /[xX*•]/.test(ch) || ch === want[i])) return true;
    }
  }
  return comparable ? false : null;
}
// ผู้ให้บริการบางราย (CheckSlip) ส่งเลขบัญชีผู้รับมาแค่หลักท้าย เช่น "8835" (ไม่มี x ปิดหลักหน้า) จึงเทียบความยาวเต็มไม่ได้
// true = หลักท้าย 4–6 หลักตรงกับเลขพร้อมเพย์/บัญชีร้าน · ใช้คู่กับชื่อผู้รับที่ตรงเท่านั้น (หลักท้ายอย่างเดียวไม่พอยืนยัน)
export function receiverTailMatches(slip, expected) {
  const wants = [].concat(expected || []).map(e => String(e || '').replace(/\D/g, '')).filter(w => w.length >= 6);
  const found = []; (function walk(o, k) { if (typeof o === 'string' && /account$/i.test(k || '')) found.push(o); else if (o && typeof o === 'object') for (const [kk, v] of Object.entries(o)) walk(v, kk); })(slip?.receiver ?? slip?.rawSlip?.receiver, '');
  return found.some(c => { c = String(c).replace(/[\s-]/g, ''); return /^\d{4,6}$/.test(c) && wants.some(w => w.endsWith(c)); });
}
// e-wallet ID ของร้าน (15 หลัก) สลิปปิดเลขกลางไว้ เช่น 004xx-xxx-xxx-1234 หรือ XXXXXXXXXXX1234 และร้านเองก็ไม่รู้เลขเต็ม: ตั้งในหลังบ้านแบบมี x (004xxxxxxxx1234)
// true = ยาวเท่ากัน ทุกหลักที่เห็นทั้งสองฝั่งตรงกัน และเห็นตรงกันอย่างน้อย 4 หลัก · เห็นแค่ไม่กี่หลักจึงใช้คู่กับชื่อ+นามสกุลผู้รับที่ตรงเท่านั้น
export function receiverMaskMatches(slip, expected) {
  const wants = [].concat(expected || []).map(e => String(e || '').replace(/[\s-]/g, '')).filter(w => /^[\dxX]{8,}$/.test(w) && /[xX]/.test(w));
  const found = []; (function walk(o, k) { if (typeof o === 'string' && /account$/i.test(k || '')) found.push(o); else if (o && typeof o === 'object') for (const [kk, v] of Object.entries(o)) walk(v, kk); })(slip?.receiver ?? slip?.rawSlip?.receiver, '');
  const both = (c, w, i) => /\d/.test(c[i]) && /\d/.test(w[i]);
  return found.some(c => { c = String(c).replace(/[\s-]/g, ''); return wants.some(w => w.length === c.length && [...c].every((ch, i) => !both(c, w, i) || ch === w[i]) && [...c].filter((_, i) => both(c, w, i)).length >= 4); });
}
// อายุสลิปนับจากเวลาโอนถึงเวลาที่ลูกค้าส่ง · ยอด ผู้รับ และสลิปซ้ำตรวจเหมือนกันทุกช่วง
// ≤ SLIP_AUTO_AGE = อนุมัติเอง · เกินนั้น = 'slip_late' รอแอดมินกด (เงินเข้าร้านแล้ว ไม่ปฏิเสธ) · เกิน SLIP_MAX_AGE = ปฏิเสธ
const SLIP_NOTE = { offer_full: 'ยอดเป็นราคาส่วนลดทีมแรก แต่ส่งสลิปมาหลังสิทธิ์ครบหรือปิดส่วนลดแล้ว ถ้าเงินเข้าแล้วกดอนุมัติได้เลย', price_old: 'ยอดเป็นราคาโปรเดิม แต่ส่งมาหลังราคาเปลี่ยนแล้ว ดูเวลาโอนในสลิป ถ้าโอนก่อนโปรหมดกดอนุมัติได้เลย', slip_late: 'ผู้รับถูกต้อง แต่โอนมาเกิน 2 ชั่วโมง ถ้าเงินเข้าแล้วกดอนุมัติได้เลย', before_signup: 'ผู้รับถูกต้อง แต่โอนก่อนสมัครบัญชีนี้ เช็คว่าเป็นสลิปของลูกค้าคนนี้' }; // บอกแอดมินในแจ้งเตือน
export const SLIP_AUTO_AGE = 2 * 3600e3, SLIP_MAX_AGE = 7 * 864e5, SLIP_FRESH = 15 * 60e3; // SLIP_FRESH = เพิ่งโอน: ไม่ต้องดูว่าโอนก่อนสมัครบัญชีหรือไม่
const nameKey = x => String(x || '').normalize('NFC').replace(/(?:นางสาว|นาย|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|mr\.?|mrs\.?|miss|ms\.?)/gi, '').replace(/[\s.]/g, '').toLowerCase();
// ชื่อผู้รับในสลิป (ไทย) เทียบกับรายชื่อที่อนุญาต · true = ตรงอย่างน้อยหนึ่งชื่อ · false = มีชื่อไทยแต่ไม่ตรง · null = สลิปไม่มีชื่อไทยให้เทียบ
export function receiverNameMatches(slip, allowed) {
  const found = []; (function walk(o, k) { if (typeof o === 'string' && /^(th|name)$/i.test(k || '') && /[ก-๛]/.test(o)) found.push(o); else if (o && typeof o === 'object') for (const [kk, v] of Object.entries(o)) walk(v, kk); })(slip?.receiver?.account?.name ?? slip?.rawSlip?.receiver?.account?.name, 'name');
  if (!found.length) return null;
  return found.some(f => allowed.some(a => { const w = nameKey(a); return w && nameKey(f).includes(w); })); // ชื่อในสลิปมักตัดนามสกุลเหลือตัวอักษรแรก จึงรองรับ "ชื่อต้นอย่างเดียว" ที่ใส่เป็นชื่อสำรอง
}
// ชื่อผู้รับแบบเข้มงวด (ใช้เมื่อสลิปไม่มีเลขบัญชีให้เทียบ): ชื่อต้นต้องตรงทั้งคำ และนามสกุลในสลิป (เต็มหรือตัดเหลืออักษรแรก) ต้องเป็นส่วนต้นของนามสกุลที่ตั้งไว้
// ใช้ได้เฉพาะชื่อที่ตั้งไว้แบบมีนามสกุล ("ณัฐภูมินทร์ จูบ้ง") · ชื่อต้นอย่างเดียวที่ใส่สำรองไว้ไม่นับ
export function receiverHasDigits(slip) { // สลิปมีเลขบัญชี/พร้อมเพย์ผู้รับ (แม้บางส่วน) หรือไม่
  let n = false; (function walk(o, k) { if (typeof o === 'string' && /account$/i.test(k || '') && /\d/.test(o)) n = true; else if (o && typeof o === 'object') for (const [kk, v] of Object.entries(o)) walk(v, kk); })(slip?.receiver ?? slip?.rawSlip?.receiver, '');
  return n;
}
export function receiverNameStrict(slip, allowed) {
  const raw = slip?.receiver?.account?.name ?? slip?.rawSlip?.receiver?.account?.name; const found = [];
  (function walk(o, k) { if (typeof o === 'string' && /^(th|name)$/i.test(k || '') && /[ก-๛]/.test(o)) found.push(o); else if (o && typeof o === 'object') for (const [kk, v] of Object.entries(o)) walk(v, kk); })(raw, 'name');
  const parts = x => String(x || '').normalize('NFC').replace(/^\s*(?:นางสาว|นาย|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.)\s*/, '').replace(/\./g, '').trim().split(/\s+/).filter(Boolean);
  const want = allowed.map(parts).filter(p => p.length >= 2);
  return found.some(f => { const [a, ...r] = parts(f), sur = r.join(''); return a && sur && want.some(([wa, ...wr]) => wa === a && wr.join('').startsWith(sur)); });
}
export async function easySlip(env, s, buf, type, amount, flex = false) {
  if (!env.EASYSLIP_KEY) return { result: null, amount: null };
  const url = s.easyslip_url || EASYSLIP_URL, v2 = /\/v2(\/|$)/.test(url); // URL ที่มี /v2 = EasySlip v2 (JSON base64) ไม่งั้นใช้ v1 (multipart)
  const bearer = { authorization: 'Bearer ' + env.EASYSLIP_KEY }, name = 'slip.' + (type.split('/')[1] || 'jpg');
  const form = field => { const fd = new FormData(); fd.append(field, new File([buf], name, { type })); fd.append('checkDuplicate', 'true'); return { headers: bearer, body: fd }; };
  const tries = v2 // v2: ปลายทางมาตรฐาน /v2/verify/bank (JSON base64) · ถ้าคำขอผิดรูปแบบลองส่งไฟล์ multipart ชื่อ image ต่อ (ยังไม่ได้ทดสอบกับเอกสารจริง)
    ? [[/\/verify/.test(url) ? url : url.replace(/\/$/, '') + '/verify/bank', { headers: { ...bearer, 'content-type': 'application/json' }, body: JSON.stringify({ base64: b64(buf), checkDuplicate: true }) }], [null, form('image')]]
    : [[url, form('file')]];
  let r, d, last, first;
  for (const [e, init] of tries) {
    last = e || last;
    r = await fetch(last, { method: 'POST', ...init, signal: AbortSignal.timeout(25000) });
    d = await r.json().catch(() => ({}));
    if (r.status < 400 || r.status >= 500 || [401, 403, 404].includes(r.status)) break; // ลองรูปแบบถัดไปเฉพาะคำขอผิดรูปแบบ (4xx อื่น)
    first ||= { r, d };
  }
  if (first && r.status >= 400) ({ r, d } = first); // ทุกรูปแบบไม่ผ่าน: เก็บคำตอบของรูปแบบหลักไว้ (คำตอบของรูปแบบสำรองบังสาเหตุจริง)
  d ||= {}; return judgeSlip(s, d, +d.status || r.status, String(d.message || d.error?.message || ''), amount, flex);
}

// ---------- CheckSlip (https://checkslip.com) ----------
// POST /api/slips/lookup (multipart `image`) ด้วย Bearer CHECKSLIP_KEY · แปลงผลเป็นรูปแบบเดียวกับ EasySlip แล้วตัดสินด้วย judgeSlip ชุดเดียวกัน
// FOUND = ตรวจยอด/วันที่/ผู้รับต่อ · DUPLICATE = ใช้แล้ว · QR_TAMPERED = ปลอม · TOO_OLD = หมดอายุ · อื่นๆ (NOT_FOUND, คีย์ผิด, เครดิตหมด) = รอแอดมิน
export const CHECKSLIP_URL = 'https://api.checkslip.com';
export async function checkSlipCo(env, s, buf, type, amount, flex = false) {
  if (!env.CHECKSLIP_KEY) return { result: null, amount: null };
  const fd = new FormData(); fd.append('image', new File([buf], 'slip.' + (type.split('/')[1] || 'jpg'), { type }));
  const idem = hex(await crypto.subtle.digest('SHA-256', buf)).slice(0, 64); // คีย์จากรูป: ส่งซ้ำไม่โดนคิดเครดิตซ้ำ
  let r, c = {}, raw = '';
  for (let i = 0; i < 3; i++) { // บางครั้งตอบว่าง/ไม่ใช่ JSON/5xx/429 (ทำให้สลิปค้างรอแอดมินทั้งที่ตรวจได้): ลองใหม่ 2 ครั้ง
    r = await fetch((s.checkslip_url || CHECKSLIP_URL).replace(/\/$/, '') + '/api/slips/lookup', { method: 'POST', body: fd, signal: AbortSignal.timeout(25000),
      headers: { authorization: 'Bearer ' + env.CHECKSLIP_KEY, accept: 'application/json, application/problem+json', 'idempotency-key': idem } }).catch(e => ({ status: 0, text: async () => String(e.message) }));
    raw = await r.text().catch(() => ''); try { c = JSON.parse(raw); } catch { c = {}; }
    if (c.outcome || c.code || (r.status >= 400 && r.status < 500 && r.status !== 429)) break;
    await new Promise(ok => setTimeout(ok, 1500 * (i + 1)));
  }
  const sl = c.slip, rc = sl?.receiver || {};
  const data = c.outcome === 'FOUND' && sl ? { transRef: sl.trans_ref, date: sl.transferred_at, amount: { amount: sl.amount ? sl.amount.satang / 100 : null }, receiver: { account: { name: { th: rc.name_th, en: rc.name_en }, bank: { account: rc.account } } } } : null;
  const d = { provider: 'checkslip', success: !!data, outcome: c.outcome || null, code: c.code || null, message: c.detail || c.title || null, request_id: c.request_id || null, http: r.status, ...(c.outcome || c.code ? {} : { raw: raw.slice(0, 300) }), data };
  const code = { QR_TAMPERED: '200500', TOO_OLD: '200403' }[c.code];
  if (code) return { flex, result: JSON.stringify(d).slice(0, 4000), amount: null, ref: null, code };
  return judgeSlip(s, d, data ? 200 : r.status, c.outcome === 'DUPLICATE' ? 'duplicate' : String(c.code || c.outcome || ''), amount, flex);
}

// ตัดสินผลสลิป (รูปแบบ EasySlip: d.data = สลิป) · ใช้ร่วมกันทุกผู้ให้บริการที่แปลงผลมาเป็นรูปแบบนี้
export function judgeSlip(s, d, st, msg, amount, flex) {
  const slip = d.data && typeof d.data === 'object' ? d.data : null;
  const now = s._at || Date.now();
  const out = (code, extra = {}) => ({ flex, result: JSON.stringify({ _code: code, ...d }).slice(0, 4000) /* _code = เหตุผลที่ระบบตัดสิน เก็บไว้ดูย้อนหลังว่าทำไมไม่อนุมัติเอง */, amount: slip ? slipAmount(slip) : null, ref: slip?.transRef || slip?.rawSlip?.transRef || null, code, ...extra });
  if (/duplicate/i.test(msg)) return out('200501');
  if (!(st === 200 || d.success === true) || !slip) return out(msg || String(st)); // ไม่ใช่สลิปที่อ่านได้: ปล่อยให้แอดมินดู (ไม่ปฏิเสธเอง)
  const got = slipAmount(slip);
  if (got == null) return out('amount_missing');
  if (!flex && Math.abs(got - amount) > 0.004) return out('200402'); // แพลนต้องตรงเป๊ะ · เติมเงิน (flex) ใช้ยอดตามสลิป
  const when = Date.parse(slip.date || slip.rawSlip?.date || '');
  if (!Number.isFinite(when) || now - when > SLIP_MAX_AGE || when - now > 5 * 60e3) return Number.isFinite(when) ? out('200403') : out('date_missing'); // เผื่อนาฬิกาเร็วได้ 5 นาที · ไม่มีวันที่ = ให้แอดมินตรวจ
  const good = () => out(now - when > SLIP_AUTO_AGE ? 'slip_late' : '200000', { when, age: now - when }); // ตรวจผู้รับผ่านแล้วเท่านั้น
  const names = String(s.easyslip_receiver_names || '').split(/[,\n]/).map(x => x.trim()).filter(Boolean);
  const wantAcc = String(s.easyslip_receiver || '').split(/[,\n]/).map(x => x.trim()).filter(Boolean); // ไม่ตั้ง = ใช้พร้อมเพย์ + เลขบัญชีธนาคารของร้านทั้งคู่ (สลิปโอนผ่านพร้อมเพย์โชว์เบอร์ ส่วนโอนเข้าบัญชีโชว์เลขบัญชี)
  const dg = receiverMatches(slip, [...wantAcc, s.promptpay_id, s.bank_account].filter(Boolean)) /* พร้อมเพย์และเลขบัญชีร้านนับเสมอ: ลูกค้าโอนเข้าเลขบัญชีตรงๆ ก็ต้องผ่าน */, nm = names.length ? receiverNameMatches(slip, names) : null;
  // มีรายชื่อผู้รับที่อนุญาต: ชื่อตรง (เต็มหรือเฉพาะชื่อต้นที่สำรองไว้) แล้วเลขบัญชีต้องไม่ขัดแย้ง · ชื่อไม่ตรง = ปฏิเสธ · ชื่อในสลิปเทียบไม่ได้ ใช้เลขบัญชีตัดสินแทน
  // ชื่อตรงอย่างเดียวไม่พอ (เทียบแบบ "มีคำนี้ในชื่อ" · คนร้ายโอนเข้าบัญชีตัวเองที่ชื่อคล้ายร้านได้): อนุมัติเองเมื่อเลขบัญชี/พร้อมเพย์ตรงด้วยเท่านั้น · เลขเทียบไม่ได้ = ให้แอดมินตรวจ
  if (names.length) {
    if (nm === false || dg === false) return out('200401');
    if (dg === true) return good();
    if (nm === true && receiverTailMatches(slip, [...wantAcc, s.promptpay_id, s.bank_account].filter(Boolean))) return good(); // ชื่อตรง + หลักท้ายบัญชีตรง (CheckSlip)
    if (dg === null && receiverMaskMatches(slip, wantAcc) && receiverNameStrict(slip, names)) return good(); // โอนเข้า e-wallet ID ของร้าน (สลิปปิดเลขกลาง): หลักที่เห็นตรงแบบที่ตั้งไว้ + ชื่อและนามสกุลตรง
    if (dg === null && !receiverHasDigits(slip) && receiverNameStrict(slip, names)) return good(); // สลิปไม่มีเลขบัญชีเลย (CheckSlip โอนในธนาคารเดียวกัน): ชื่อต้น + นามสกุล (หรืออักษรแรกนามสกุล) ต้องตรงชื่อเต็มที่ตั้งไว้
    return out('receiver_unverified'); // ไม่มีเลขบัญชีในสลิป: แอดมินตรวจ
  }
  if (dg === false) return out('200401');
  if (dg === null) return out('receiver_unverified'); // ตั้งผู้รับไว้แต่สลิปไม่มีเลขที่เทียบได้ → ให้แอดมินตรวจ
  return good();
}

// ดูชนิดไฟล์จากไบต์จริง ไม่เชื่อชนิดที่เบราว์เซอร์ส่งมา
export function imageType(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}
// คูปอง: percent / fixed = ส่วนลดค่าแพลน, credit = เติมเงินเข้า wallet · scope='team' = เฉพาะเดือนแรกของแพลน Business (teamoffer.js)
// o = { plan, period, slip } · slip = ลูกค้าโอนเงินมาแล้ว: สิทธิ์ทีมแรกเพิ่งหมดก็ไม่ปฏิเสธ คืน full=true ให้แอดมินตัดสิน
export async function couponFor(env, u, code, kind, o = {}) {
  code = String(code || '').trim().toUpperCase(); if (!code) return null;
  const c = await env.DB.prepare('SELECT * FROM coupons WHERE code=?').bind(code).first(), team = c?.scope === TEAM, over = !c || !c.active || (c.expires && c.expires < Date.now()) || (c.max_uses && c.used >= c.max_uses);
  if (over && !(team && o.slip)) throw userErr(team ? TEAM_OVER : 'คูปองใช้ไม่ได้หรือหมดอายุ');
  if (await env.DB.prepare('SELECT 1 FROM coupon_uses WHERE code=? AND user_id=?').bind(code, u.id).first()) throw userErr('คุณใช้คูปองนี้ไปแล้ว');
  if ((kind === 'credit') !== (c.kind === 'credit')) throw userErr(c.kind === 'credit' ? 'คูปองนี้เติมเครดิต ใส่โค้ดที่หน้าบัญชี หัวข้อเครดิต' : 'คูปองนี้ใช้ลดราคาแพลนเท่านั้น');
  if (team) { const no = await teamNo(env, u.id, o); if (no) throw userErr(no); if (over) c.full = true; }
  return c;
}
const TEAM_OVER = 'ส่วนลดนี้มีทีมใช้ครบจำนวนแล้ว โหลดหน้านี้ใหม่เพื่อดูราคาปกติ';
// แพลนแพง (ราคารายเดือนตั้งแต่ ฿749 = Pro ขึ้นไป) ลดแค่ 10% · ใช้กับโค้ดที่ออกหลังวันที่ 4 ธ.ค. 2026 (note มี TIER_TAG) โค้ดเดิมลด 20% ทุกแพลนตามที่บอกลูกค้าไว้
export const TRIAL_PCT_HIGH = 10, TRIAL_HIGH_FROM = 749, TIER_TAG = 'อัปเกรดจากทดลอง·tier ';
export const tieredPct = (c, monthly) => c?.kind === 'percent' && String(c.note || '').startsWith(TIER_TAG) && +monthly >= TRIAL_HIGH_FROM ? TRIAL_PCT_HIGH : c?.value;
export const discountOf = (c, amount, monthly) => !c ? 0 : c.scope === TEAM && c.kind === 'percent' ? teamCut(c.value, amount) : Math.min(amount, Math.round((c.kind === 'percent' ? amount * tieredPct(c, monthly) / 100 : c.value) * 100) / 100); // monthly = ราคารายเดือนของแพลน (โค้ดอัปเกรดจากทดลอง: Pro ขึ้นไปลดน้อยลง)
// จองคูปองแบบ atomic: คนนี้ต้องยังไม่เคยใช้ (PK code+user) และจำนวนใช้ต้องไม่เกิน max_uses · ซ้ำได้ผล false
export async function claimCoupon(env, code, uid) {
  if (!code) return true;
  if (!(await env.DB.prepare('INSERT OR IGNORE INTO coupon_uses VALUES (?,?,?)').bind(code, uid, Date.now()).run()).meta.changes) return false;
  if ((await env.DB.prepare('UPDATE coupons SET used=used+1 WHERE code=? AND (COALESCE(max_uses,0)=0 OR used<max_uses)').bind(code).run()).meta.changes) return true;
  await env.DB.prepare('DELETE FROM coupon_uses WHERE code=? AND user_id=?').bind(code, uid).run();
  return false;
}
export const releaseCoupon = async (env, code, uid) => { if (code && (await env.DB.prepare('DELETE FROM coupon_uses WHERE code=? AND user_id=?').bind(code, uid).run()).meta.changes) await env.DB.prepare('UPDATE coupons SET used=MAX(used-1,0) WHERE code=?').bind(code).run(); };
export async function useCoupon(env, code, uid) { // idempotent: นับ used เฉพาะตอนบันทึกครั้งแรก (ถ้าจองไว้แล้วจะไม่นับซ้ำ)
  if (!code) return;
  if ((await env.DB.prepare('INSERT OR IGNORE INTO coupon_uses VALUES (?,?,?)').bind(code, uid, Date.now()).run()).meta.changes) await env.DB.prepare('UPDATE coupons SET used=used+1 WHERE code=?').bind(code).run();
}
// อนุมัติการจ่ายเงิน: เปิด/ต่อแพลน หรือเติม wallet + ให้รางวัลแนะนำเพื่อน
// เปลี่ยนไปแพ็กเกจอื่นระหว่างที่ยังมีเวลาเหลือ: แปลงมูลค่าที่เหลือของแพ็กเกจเดิมเป็นวันของแพ็กเกจใหม่ (ไม่เกินจำนวนวันที่เหลือจริง) ไม่ให้เวลาที่จ่ายไปแล้วหายไป
export function carryMs(oldPlan, oldPeriod, remainingMs, newPlan, newPeriod) {
  if (!oldPlan || remainingMs <= 0) return 0;
  const rate = (pl, per) => (per === 'year' && pl.price_year ? pl.price_year / 365 : pl.price / 30);
  const o = rate(oldPlan, oldPeriod), n = rate(newPlan, newPeriod);
  return n > 0 && o > 0 ? Math.min(remainingMs, remainingMs * o / n) : 0;
}
export async function applyPayment(env, p) {
  const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(p.user_id).first();
  let renewed = false; const real = !['wallet', 'coupon'].includes(p.slip_key); // จ่ายเงินจริง (สลิป) ไม่ใช่หักจากเครดิต/คูปอง
  const small = p.kind === 'topup' && p.amount < (+(await getSetting(env, 'topup_min')) || 10); // ต่ำกว่าขั้นต่ำ: เติมให้ตามยอด แต่ไม่ให้โบนัสครั้งแรก/ชวนเพื่อน (เก็บสิทธิ์ไว้ให้การเติมครั้งถัดไป · กันโอน ฿1 เอาโบนัส)
  if (p.kind === 'media') { // แพลนวิดีโอและรูป (โอนตรง): เงินเข้าเครดิตแล้วเปิดแพลนทันที · แพลนปิดขายระหว่างรอ = เงินคงอยู่ในเครดิต
    await walletAdd(env, u.id, p.amount, 'topup', 'payment#' + p.id);
    const r = await import('./studio.js').then(S => S.buyMedia(env, u, p.plan_id, 'payment#' + p.id, p.seats)).catch(e => ({ error: e.message }));
    if (r.error) await notify(env, `⚠️ สลิปแพลนวิดีโอ #${p.id} ผ่านแล้วแต่เปิดแพลนไม่ได้ (${r.error}) เงิน ฿${p.amount} เข้าเป็นเครดิตของ ${u.email} แล้ว`).catch(() => {});
    await mail(env, u.email, 'Kyber: ชำระเงินสำเร็จ', mailBox('ชำระเงินสำเร็จ', r.error ? `รับเงิน ฿${p.amount} แล้ว แต่เปิดแพลนไม่ได้ (${r.error}) เงินเข้าเป็นเครดิตของคุณแล้ว` : `เปิดแพลนวิดีโอและรูป ${r.name} ให้แล้ว ใช้งานได้ทันที${r.seats > 1 ? ` (${r.seats} ที่นั่ง) ลิงก์เชิญเข้าทีมอยู่ที่หน้าแพลนวิดีโอและรูป` : ''}`)).catch(() => {});
    return;
  }
  if (p.kind === 'pack') { // แพ็กเหมา Token (โอนตรง): เงินเข้า Wallet แล้วซื้อแพ็กทันที · ซื้อไม่ได้ (แพ็กปิดขายระหว่างรอ) = เงินคงอยู่ใน Wallet
    await walletAdd(env, u.id, p.amount, 'topup', 'payment#' + p.id);
    const r = await import('./packs.js').then(P => P.buyPack(env, u, p.plan_id)).catch(e => ({ error: e.message }));
    if (r.error) await notify(env, `⚠️ สลิปซื้อแพ็ก #${p.id} ผ่านแล้วแต่เปิดแพ็กไม่ได้ (${r.error}) เงิน ฿${p.amount} เข้าเป็นเครดิตของ ${u.email} แล้ว`).catch(() => {});
    await mail(env, u.email, 'Kyber: ชำระเงินสำเร็จ', mailBox('ชำระเงินสำเร็จ', r.error ? `รับเงิน ฿${p.amount} แล้ว แต่เปิดแพ็กไม่ได้ (${r.error}) เงินเข้าเป็นเครดิตของคุณแล้ว` : `เปิดแพ็ก ${r.name} ให้แล้ว ใช้งานได้ทันที`)).catch(() => {});
    return;
  }
  if (p.kind === 'topup') {
    await walletAdd(env, u.id, p.amount, 'topup', 'payment#' + p.id);
    // โบนัสเติมเงินครั้งแรก: % ของยอด (มีเพดาน) ครั้งเดียวต่อบัญชี · first_topup_pct ว่าง/0 = ปิด (แอดมินเปิดในหลังบ้าน)
    const s = await getSettings(env, ['first_topup_pct', 'first_topup_max']), pct = +s.first_topup_pct || 0, cap = s.first_topup_max === '' ? 100 : +s.first_topup_max;
    if (real && !small && pct > 0 && !await env.DB.prepare("SELECT 1 FROM wallet_tx WHERE user_id=? AND kind='first_bonus'").bind(u.id).first()) {
      const bonus = Math.round(Math.min(p.amount * pct / 100, cap) * 100) / 100;
      // จองแถว first_bonus ก่อน (ดัชนี unique ต่อผู้ใช้) แล้วค่อยเพิ่มเงิน: อนุมัติสองรายการพร้อมกันได้โบนัสครั้งเดียว
      const tx = bonus > 0 && await env.DB.prepare("INSERT OR IGNORE INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,0,'first_bonus',?,?) RETURNING id").bind(u.id, bonus, 'payment#' + p.id, Date.now()).first();
      if (tx) {
        const r = await env.DB.prepare('UPDATE users SET balance=ROUND(balance+?,4) WHERE id=? RETURNING balance').bind(bonus, u.id).first();
        await env.DB.prepare('UPDATE wallet_tx SET balance_after=? WHERE id=?').bind(r?.balance ?? 0, tx.id).run();
      }
    }
  } else {
    const pl = await env.DB.prepare('SELECT * FROM plans WHERE id=?').bind(p.plan_id).first();
    const days = p.period === 'year' ? 365 : pl?.days || 30, now = Date.now(), left = (exp, reset) => Math.max(0, exp - Math.max(now, reset)); // plans.days: แพลนระยะสั้น เช่นทดลอง 7 วัน · left = เวลาที่จ่ายไว้แล้วและยังมีค่า (reset = รอบที่ใช้เต็มแล้วจะจบเมื่อไหร่)
    let spent = 0; // เวลาที่รอบซึ่งเต็มแล้วจะจบ = เริ่มลิมิตรอบใหม่ตอนจ่าย
    if (pl && pl.seats > 1) {
      const ex = await env.DB.prepare('SELECT * FROM teams WHERE owner_id=? ORDER BY id DESC LIMIT 1').bind(u.id).first();
      spent = ex && pl.shared_pool ? await roundFull(env, u, { ...pl, _team: { id: ex.id, shared_pool: 1 } }) : 0;
      let base = ex && ex.plan_id === p.plan_id && ex.expires > now ? now + left(ex.expires, spent) : now;
      if (ex && ex.plan_id !== p.plan_id && ex.expires > now) base = now + carryMs(await paidPlan(env, u.id, ex.plan_id), await teamPeriod(env, u.id, ex.plan_id), left(ex.expires, spent), paidBy(pl, p), p.period); // อัปเกรดทีม: ทบเวลาที่เหลือ
      const seatsNew = p.seats || pl.seats;
      if (ex && ex.plan_id === p.plan_id && ex.expires > now && ex.max_seats > 0 && ex.max_seats !== seatsNew) base = now + Math.round(left(ex.expires, spent) * ex.max_seats / seatsNew); // ต่ออายุด้วยจำนวนที่นั่งใหม่: เวลาที่เหลือแปลงตามที่นั่ง-วันที่จ่ายไว้ (เดิมที่นั่งใหม่ได้เวลาที่เหลือทั้งหมด = ซื้อ 1 เดือน 100 ที่นั่ง ได้ 100 ที่นั่งทั้งปี)
      const exp = base + days * DAY;
      if (ex) {
        await env.DB.prepare('UPDATE teams SET plan_id=?, expires=?, max_seats=?, shared_pool=? WHERE id=?').bind(pl.id, exp, p.seats || pl.seats, pl.shared_pool ? 1 : 0, ex.id).run();
        if (spent) await env.DB.prepare('UPDATE teams SET sess_start=NULL, week_start=NULL WHERE id=?').bind(ex.id).run();
      } else {
        const t = await env.DB.prepare('INSERT INTO teams (name,owner_id,plan_id,expires,invite_code,max_seats,shared_pool,created_at) VALUES (?,?,?,?,?,?,?,?) RETURNING id')
          .bind('ทีมของ ' + u.email.split('@')[0], u.id, pl.id, exp, rand(4).toUpperCase(), p.seats || pl.seats, pl.shared_pool ? 1 : 0, now).first();
        await env.DB.prepare("INSERT OR IGNORE INTO team_members (team_id,user_id,role,joined_at) VALUES (?,?,'owner',?)").bind(t.id, u.id, now).run();
      }
    } else if (await multiOn(env)) { // หลายแพลน: ซื้อ = ได้ใบใหม่ (ลิมิตแยก ใช้พร้อมกัน) · payments.sub_id = กด "ต่ออายุใบนี้" → ยืดวันหมดอายุของใบนั้น
      await subsOf(env, u); // ย้ายแพลนเดิมเข้าเป็นใบแรกก่อน (ไม่งั้นใบใหม่จะทับ)
      const target = p.sub_id && await env.DB.prepare("SELECT * FROM subscriptions WHERE id=? AND user_id=? AND status='active'").bind(p.sub_id, u.id).first();
      spent = target ? await roundFull(env, u, { ...pl, _sub: { sid: target.id } }) : 0;
      if (target) await env.DB.prepare(`UPDATE subscriptions SET expires_at=?, period=?${spent ? ', sess_start=NULL, week_start=NULL' : ''} WHERE id=?`).bind(now + left(target.expires_at, spent) + days * DAY, p.period, target.id).run();
      else await env.DB.prepare("INSERT INTO subscriptions (user_id,plan_id,period,starts_at,expires_at,status,payment_id,auto_renew,created_at) VALUES (?,?,?,?,?,'active',?,0,?)").bind(u.id, p.plan_id, p.period, now, now + days * DAY, p.id, now).run();
      const fresh = await subsOf(env, u, { sync: false }), prim = fresh.find(x => x.primary) || fresh[0];
      if (!target && fresh.length >= 4) await notify(env, `👀 ${u.email} ถือแพลน ${fresh.length} ใบพร้อมกัน (${fresh.map(x => '#' + x.plan_id).join(', ')}) · ตรวจว่าแชร์บัญชี/ขายต่อหรือไม่ที่หลังบ้าน → ผู้ใช้`).catch(() => {});
      if (prim) await mirrorPrimary(env, u.id, prim); // users.plan_* = ใบหลักเสมอ (ไม่มีใบหลักเดิม = ใบที่เพิ่งซื้อ)
    } else {
      spent = await roundFull(env, u, pl);
      let base = u.plan_id === p.plan_id && u.plan_expires > now ? now + left(u.plan_expires, spent) : now; // ต่ออายุแพลนเดิมต่อท้าย
      if (u.plan_id && u.plan_id !== p.plan_id && u.plan_expires > now) base = now + carryMs(await paidPlan(env, u.id, u.plan_id), u.plan_period, left(u.plan_expires, spent), paidBy(pl, p) || { price: 0 }, p.period); // เปลี่ยนแพลน: ทบเวลาที่เหลือ
      await env.DB.prepare('UPDATE users SET plan_id=?, plan_expires=?, plan_period=?, caps_at=? WHERE id=?').bind(p.plan_id, base + days * DAY, p.period, capsStart(u, pl, base, p.created_at || now, now), u.id).run(); // caps_at: เวลาที่จ่ายไว้ก่อนมีรอบ 4 ชม./รอบสัปดาห์ ใช้กติกาเดิมจนหมด
      // แพลนสั้น (≤7 วัน) เริ่มใหม่: เริ่มรอบลิมิตเดือน ณ วันซื้อ ไม่งั้นรอบเดิมที่เริ่มก่อนซื้อจะรีเซ็ตกลางแพลน = ได้ลิมิตเดือน 2 รอบใน 7 วัน (ต้นทุนเกินที่คิดราคาไว้)
      if (spent || (days <= 7 && base === now)) await env.DB.prepare('UPDATE users SET usage_reset_at=?, sess_start=NULL, week_start=NULL WHERE id=?').bind(now, u.id).run();
    }
    renewed = spent > 0;
    if (pl?.seats > 1) await import('./teamclips.js').then(C => C.giveClips(env, p, pl)).catch(e => notify(env, `⚠️ แถมคลิปให้ทีมของรายการ #${p.id} ไม่สำเร็จ (${String(e.message).slice(0, 120)}) แพลนเปิดแล้วตามปกติ`).catch(() => {})); // ทีมที่ซื้อ Business ครั้งแรก
    await grantClaudeCredit(env, u, pl, p).catch(e => console.log('claude credit', e.message)); // แถมเครดิต Claude Eco ทุกครั้งที่ซื้อ/ต่อ (ลูกค้าใหม่ Pro X2 ขึ้นไป)
  }
  await useCoupon(env, p.coupon, u.id);
  // Affiliate: คนที่ชวนมาจ่ายเงินจริง → ผู้ชวนได้ค่าคอม % เข้า Wallet ภายใน aff_months เดือนแรกของบัญชีนั้น · aff_pct = 0 (ค่าเริ่มต้น) = ปิด
  const ref12On = u.referred_by && real ? (await ref12Conf(env)).on : false; // โปรชวนเพื่อนใหม่เปิดอยู่ = ไม่จ่ายโบนัส/ค่าคอมแบบเดิม
  if (u.referred_by && real && !ref12On) {
    const s = await getSettings(env, ['aff_pct', 'aff_months']), pct = +s.aff_pct || 0, months = +s.aff_months || 12;
    if (pct > 0 && Date.now() - u.created_at < months * 30 * DAY) { const c = Math.round(p.amount * pct) / 100; if (c > 0) await walletAdd(env, u.referred_by, c, 'affiliate', 'user#' + u.id + ' payment#' + p.id); }
  }
  // คนที่ถูกชวนจ่ายเงินจริงครั้งแรก: ได้เครดิตทั้งคู่ · ตั้ง ref_rewarded แบบมีเงื่อนไข อนุมัติสองรายการพร้อมกันจ่ายโบนัสครั้งเดียว
  if (u.referred_by && !u.ref_rewarded && real && !small && !ref12On && (await env.DB.prepare('UPDATE users SET ref_rewarded=1 WHERE id=? AND COALESCE(ref_rewarded,0)=0').bind(u.id).run()).meta.changes) {
    const bonus = +(await getSetting(env, 'referral_bonus')) || 0;
    if (bonus > 0) { await walletAdd(env, u.id, bonus, 'referral', 'ref'); await walletAdd(env, u.referred_by, bonus, 'referral', 'user#' + u.id); }
  }
  await mail(env, u.email, 'Kyber: ชำระเงินสำเร็จ', mailBox('ชำระเงินสำเร็จ', p.kind === 'topup' ? `เติมเครดิต ฿${p.amount} แล้ว` : renewed ? 'เปิดแพลนให้แล้ว และเริ่มลิมิตรอบใหม่ให้ด้วย ใช้งานได้ทันที' : 'เปิดแพลนให้แล้ว ใช้งานได้ทันที'));
}
export const SEATS_MAX = 100;
const setSeats = async (env, p, seats) => { if (p && seats) { await env.DB.prepare('UPDATE payments SET seats=? WHERE id=?').bind(seats, p.id).run(); p.seats = seats; } return p; };
// ทำรายการชำระเงินทีละรายการต่อผู้ใช้: กดซ้ำ/ยิงพร้อมกันไม่ผ่านการตรวจ "แพลนซื้อได้ครั้งเดียว" และ "มีคำขอรออนุมัติอยู่แล้ว" ซ้อนกันได้ (ล็อกหมดอายุเองใน 2 นาที)
// เติมเงิน: ใช้ยอดตามสลิปเสมอ (ไม่ต้องตรงกับที่กรอก) ทั้งที่อนุมัติเองและที่รอแอดมิน ไม่งั้นรายการค้างเก็บยอดที่กรอกผิดไว้
// โอนมาต่ำกว่า topup_min ก็เติมตามยอดจริง เพราะเงินเข้าร้านแล้ว (applyPayment ไม่ให้โบนัสกับยอดแบบนี้) · ต่ำกว่า ฿1 = ปฏิเสธ
function topupBySlip(c, amount) {
  if (c.amount == null || SLIP_FAIL[c.code]) return amount;
  if (!(c.amount >= 1)) c.code = '200404'; else if (c.amount > 50000) c.code = 'over_limit'; else return Math.round(c.amount * 100) / 100;
  return amount;
}
// เหตุผลสุดท้ายที่ใช้ตัดสินต้องอยู่ในผลตรวจที่เก็บไว้ (หลังบ้านอ่าน _code ไปบอกว่าทำไมไม่อนุมัติเอง)
const slipWhy = c => c.code && typeof c.result === 'string' ? c.result.replace(/^\{"_code":"[^"]*"/, () => '{"_code":' + JSON.stringify(String(c.code))) : c.result;
export async function pay(req, env, u) {
  const k = 'paylock:' + u.id, now = Date.now();
  if (!await env.DB.prepare('INSERT INTO rate (key,n,reset) VALUES (?1,1,?2) ON CONFLICT(key) DO UPDATE SET n=1, reset=?2 WHERE reset<?3 RETURNING n').bind(k, now + 120e3, now).first()) return err('กำลังทำรายการก่อนหน้าอยู่ รอสักครู่แล้วลองใหม่', 429);
  try { return await pay0(req, env, u); } finally { await unlimit(env, k).catch(() => {}); }
}
async function pay0(req, env, u) {
  // กันสลิปปลอม: อีเมลชั่วคราวส่งสลิปไม่ได้ · ปฏิเสธ 3 ครั้งใน 24 ชม. = พัก 24 ชม. · ปฏิเสธ 5 ครั้งและไม่เคยจ่ายผ่าน = ระงับบัญชี
  const { tempEmail } = await import('./core.js');
  if (await tempEmail(env, u.email)) return err('บัญชีที่ใช้อีเมลชั่วคราวชำระเงินไม่ได้ กรุณาสมัครด้วยอีเมลจริง', 403);
  const rj = await env.DB.prepare("SELECT SUM(status='rejected' AND created_at>?2) day, SUM(status='rejected') total, SUM(status='approved') ok FROM payments WHERE user_id=?1").bind(u.id, Date.now() - 864e5).first();
  if (!rj?.ok && rj?.total >= 5) {
    await env.DB.prepare('UPDATE users SET banned=1 WHERE id=? AND role=\'user\'').bind(u.id).run(); await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id).run().catch(() => {});
    await notify(env, `🚫 ระงับบัญชี ${u.email} อัตโนมัติ: สลิปถูกปฏิเสธ ${rj.total} ครั้ง ไม่เคยจ่ายผ่าน (ปลดได้ที่หลังบ้าน → ผู้ใช้)`).catch(() => {});
    return err('บัญชีถูกระงับเพราะส่งสลิปไม่ถูกต้องหลายครั้ง ติดต่อแอดมิน', 403);
  }
  if (rj?.day >= 3) return err('ส่งสลิปไม่ผ่านหลายครั้ง ส่งใหม่ได้ใน 24 ชั่วโมง หรือติดต่อแอดมินถ้าโอนจริงแล้ว', 429);
  const fd = await req.formData(), kind = ['topup', 'pack', 'media'].includes(fd.get('kind')) ? fd.get('kind') : 'plan';
  let plan = null, period = 'month', amount, coupon = null, discount = 0, seats = null, renewSub = null, late = null;
  if (kind === 'plan') {
    await priceTick(env); // ราคาโปรหมดเวลาพอดี: คิดราคาใหม่ทันที ไม่รอ cron
    plan = await env.DB.prepare('SELECT * FROM plans WHERE id=?1 AND price>0 AND (active=1 OR (seats>1 AND id IN (SELECT plan_id FROM teams WHERE owner_id=?2 AND expires>?3)))').bind(fd.get('plan_id'), u.id, Date.now() - OLD_RENEW).first(); // แพลนทีมที่ปิดขายแล้ว: หัวหน้าทีมเดิมต่ออายุราคาเดิมได้
    if (!plan) return err('ไม่พบแพลน');
    if (plan.once && await env.DB.prepare("SELECT 1 FROM payments WHERE user_id=? AND plan_id=? AND status IN ('approved','pending','refunded')").bind(u.id, plan.id).first()) return err('แพลนนี้ซื้อได้ครั้งเดียวต่อบัญชี');
    period = fd.get('period') === 'year' && plan.price_year ? 'year' : 'month';
    renewSub = +fd.get('sub_id') && await multiOn(env) ? (await env.DB.prepare("SELECT id FROM subscriptions WHERE id=? AND user_id=? AND plan_id=? AND status='active'").bind(+fd.get('sub_id'), u.id, plan.id).first().catch(() => null))?.id || null : null; // ต่ออายุใบนี้ (หลายแพลน)
    if (period === 'month') { // ลูกค้าเปิดหน้าจ่ายเงินค้างไว้ตอนราคาเปลี่ยน: โอนตามราคาที่เห็นไปแล้วต้องไม่เสียเปล่า และห้ามหักเครดิตเกินยอดที่หน้าจอบอก
      const s = priceShown(plan, fd.get('shown'), fd.get('wallet') !== '1'); if (s.error) return err(s.error, 409);
      if (s.old) { late = plan.price_next_at + PRICE_GRACE; plan.price = s.price; }
    }
    amount = period === 'year' ? plan.price_year : plan.price;
    if (plan.per_seat) { seats = Math.min(SEATS_MAX, Math.max(plan.seats || 3, Math.floor(+fd.get('seats') || 0))); amount = Math.round(amount * seats * 100) / 100; } // แพลนทีมคิดต่อที่นั่ง
    if (plan.seats > 1) { const small = await tooSmall(env, u.id, seats || plan.seats); if (small) return err(small, 409); }
    coupon = await couponFor(env, u, fd.get('coupon'), 'plan', { plan, period, slip: fd.get('wallet') !== '1' });
    discount = discountOf(coupon, amount, plan.price); amount = Math.round((amount - discount) * 100) / 100;
  } else if (kind === 'pack') { // แพ็กเหมา Token โอนจ่ายตรงแบบแพลน: ยอดต้องตรงราคาแพ็ก · อนุมัติแล้วเงินเข้า Wallet แล้วซื้อแพ็กให้ทันที (plan_id = id แพ็ก)
    const pk = await import('./packs.js').then(P => P.packById(env, fd.get('pack_id'))).catch(() => null);
    if (!pk) return err('ไม่พบแพ็กนี้ หรือปิดขายแล้ว');
    plan = { id: pk.id, name: 'แพ็ก ' + pk.name }; amount = pk.price;
  } else if (kind === 'media') {
    const S = await import('./studio.js'), mp = S.canUse(await S.studioConf(env), u) ? await S.mediaPlanById(env, fd.get('media_id')) : null;
    if (!mp) return err('ไม่พบแพลนนี้ หรือปิดขายแล้ว');
    const n = S.seatsOf(mp, fd.get('seats')); if (n > 1) seats = n; // แพลนทีมคิดต่อที่นั่ง
    plan = { id: mp.id, name: 'แพลนวิดีโอ ' + mp.name + (n > 1 ? ` ${n} ที่นั่ง` : '') }; amount = S.mediaPrice(mp, n);
  } else {
    amount = Math.round(+fd.get('amount') * 100) / 100;
    const min = +(await getSetting(env, 'topup_min')) || 10;
    if (!(amount >= min && amount <= 50000)) amount = null; // ไม่กรอก/กรอกผิด: เติมตามยอดที่อ่านได้จากสลิป (หน้าเว็บบอกว่าโอนเท่าไหร่ก็ได้)
  }
  if (await limited(env, 'pay:' + u.id, 5, 3600e3)) return err('ส่งสลิปบ่อยเกินไป รอ 1 ชั่วโมง', 429);
  if (kind === 'plan' && fd.get('wallet') === '1' && amount > 0) { // จ่ายด้วยเครดิต: เปิดแพลนทันที
    if (!await claimCoupon(env, coupon?.code, u.id)) return err(coupon.scope === TEAM ? TEAM_OVER : 'คูปองใช้ไม่ได้หรือหมดอายุ');
    const left = await env.DB.prepare(`UPDATE users SET balance=ROUND(balance-?,4) WHERE id=? AND balance>=? AND ${walletIdle(u.id)} RETURNING balance`).bind(amount, u.id, amount).first(); // ตัดเงินแบบ atomic กันกดซ้ำพร้อมกัน
    if (!left) { await releaseCoupon(env, coupon?.code, u.id); return await walletBusy(env, u.id) ? err(BUSY_MSG, 409) : err('เครดิตไม่พอ'); }
    let p = null;
    try { // เงินถูกหักแล้ว: ขั้นใดล้ม ต้องคืนเงินและคืนสิทธิ์คูปอง ไม่ให้ผู้ใช้เสียเงินโดยไม่ได้แพลน
      await env.DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, -amount, left.balance, 'plan', plan.name, Date.now()).run();
      p = await env.DB.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,coupon,discount,created_at,approved_at) VALUES (?,?,?,'wallet','approved','plan',?,?,?,?,?) RETURNING *")
        .bind(u.id, plan.id, amount, period, coupon?.code || null, discount, Date.now(), Date.now()).first();
      await setSeats(env, p, seats); if (renewSub && p) { await env.DB.prepare('UPDATE payments SET sub_id=? WHERE id=?').bind(renewSub, p.id).run(); p.sub_id = renewSub; }
      await applyPayment(env, p);
    } catch (e) { // shortcut: ถ้า applyPayment ทำแพลนเสร็จแล้วค่อยล้มตอนท้าย (คูปอง/โบนัสแนะนำ) ผู้ใช้จะได้แพลนและเงินคืนด้วย ยอมรับได้เพราะเกิดยากและเข้าข้างลูกค้า
      await walletAdd(env, u.id, amount, 'refund', plan.name).catch(() => {});
      await releaseCoupon(env, coupon?.code, u.id).catch(() => {});
      if (p) await env.DB.prepare("UPDATE payments SET status='rejected' WHERE id=?").bind(p.id).run().catch(() => {});
      await notify(env, `⚠️ จ่ายแพลนจากเครดิตล้มเหลว คืนเงิน ฿${amount} ให้ ${u.email} แล้ว: ${String(e.message).slice(0, 200)}`).catch(() => {});
      return err('ทำรายการไม่สำเร็จ คืนเครดิตให้แล้ว ลองใหม่อีกครั้ง', 500);
    }
    return json({ ok: true, approved: true, id: p.id });
  }
  if (await env.DB.prepare("SELECT 1 FROM payments WHERE user_id=? AND status='pending'").bind(u.id).first()) return err('มีคำขอที่รออนุมัติอยู่แล้ว');
  if (kind === 'plan' && amount <= 0) { // คูปองลด 100%: เปิดแพลนทันที ไม่ต้องใช้สลิป
    if (!await claimCoupon(env, coupon?.code, u.id)) return err('คูปองใช้ไม่ได้หรือหมดอายุ');
    const p = await env.DB.prepare("INSERT INTO payments (user_id,plan_id,amount,slip_key,status,kind,period,coupon,discount,created_at,approved_at) VALUES (?,?,0,'coupon','approved',?,?,?,?,?,?) RETURNING *")
      .bind(u.id, plan.id, kind, period, coupon?.code || null, discount, Date.now(), Date.now()).first();
    await setSeats(env, p, seats); if (renewSub && p) { await env.DB.prepare('UPDATE payments SET sub_id=? WHERE id=?').bind(renewSub, p.id).run(); p.sub_id = renewSub; }
    await applyPayment(env, p);
    return json({ ok: true, approved: true, id: p.id });
  }
  const file = fd.get('slip');
  if (!(file instanceof File) || file.size > 5e6) return err('อัปโหลดรูปสลิป (ไม่เกิน 5MB)');
  const buf = await file.arrayBuffer();
  const type = imageType(new Uint8Array(buf, 0, Math.min(12, buf.byteLength)));
  if (!type) return err('รองรับเฉพาะรูป JPG, PNG หรือ WEBP');
  const key = 'slip/' + hex(await crypto.subtle.digest('SHA-256', buf));
  if (await env.DB.prepare('SELECT 1 FROM payments WHERE slip_key=?').bind(key).first()) return err('สลิปนี้ถูกใช้แล้ว');
  // จองสิทธิ์คูปองก่อนส่งสลิปไปตรวจ (กันคูปองจำกัดจำนวนถูกใช้เกินด้วยสลิปที่รอตรวจพร้อมกัน) · สลิปไม่ผ่าน/บันทึกไม่ได้ = คืนสิทธิ์
  if (coupon && !coupon.full && !await claimCoupon(env, coupon.code, u.id)) { if (coupon.scope !== TEAM) return err('คูปองใช้ไม่ได้หรือหมดอายุ'); coupon.full = true; } // สิทธิ์ทีมแรกหมดระหว่างที่กำลังโอน: รับสลิปไว้ให้แอดมินดู
  await slipPut(env, key, buf, type).catch(async e => { await releaseCoupon(env, coupon?.code, u.id); throw e; });
  const c = await checkSlip(env, buf, type, amount ?? 0, kind === 'topup');
  if (c.ref && await env.DB.prepare('SELECT 1 FROM payments WHERE slip_ref=?').bind(c.ref).first()) c.code = '200501'; // สลิปที่เคยสแกนแล้วใช้ซ้ำไม่ได้ แม้ครั้งก่อนถูกปฏิเสธ // เลขอ้างอิงธนาคารซ้ำในระบบเรา
  if (c.code === '200000' && c.age > SLIP_FRESH && u.created_at > c.when) c.code = 'before_signup'; // โอนก่อนมีบัญชีนี้: อาจเป็นสลิปของคนอื่นที่หยิบมาส่ง ให้แอดมินดู
  if (late && c.code === '200000' && c.when > late) c.code = 'price_old'; // ส่งราคาเดิมทั้งที่โอนหลังโปรหมด: ให้แอดมินตัดสิน
  if (kind === 'plan' && period === 'month' && c.code === '200402' && !plan.per_seat) { // โอนก่อนเที่ยงคืนแล้วกลับมาส่งสลิปตอนราคาเปลี่ยนไปแล้ว: ไม่ปฏิเสธ ให้แอดมินดูเวลาโอน
    const o = oldPriceSlip(plan, c.amount, x => discountOf(coupon, x, x)); if (o) { discount = o.discount; amount = c.amount; c.code = 'price_old'; }
  }
  if (coupon?.full && (c.code === '200000' || c.code === '200200')) c.code = 'offer_full';
  if (kind === 'topup') amount = topupBySlip(c, amount);
  if (kind === 'topup' && amount == null) { // ไม่ได้กรอกยอดและอ่านยอดจากสลิปไม่ได้
    if (!SLIP_FAIL[c.code]) return err('อ่านยอดเงินในสลิปไม่ได้ กรอกจำนวนเงินที่โอนแล้วส่งสลิปอีกครั้ง');
    amount = Math.round((c.amount || 0) * 100) / 100; // สลิปไม่ผ่านอยู่แล้ว: บันทึกไว้เป็นรายการปฏิเสธ
  }
  const fail = SLIP_FAIL[c.code];
  if (c.code != null) { // ระบบตรวจสลิปอัตโนมัติพัง (คีย์/URL/รูปแบบคำขอผิด) ติดกัน 3 ครั้ง = เตือนแอดมินชัดๆ ไม่ใช่ปล่อยค้างรอเงียบๆ
    const broken = !fail && !slipWaiting(c.code) && !['200000', '200200', 'slip_late', 'before_signup', 'price_old', 'offer_full', 'over_limit', 'receiver_unverified', 'date_missing', 'amount_missing'].includes(c.code) /* อ่านสลิปได้แต่ต้องให้แอดมินดู ≠ ระบบตรวจพัง */, n = broken ? (+(await getSetting(env, 'slip_fail_streak')) || 0) + 1 : 0;
    await env.DB.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)').bind('slip_fail_streak', String(n)).run();
    if (n === 3) await notify(env, `⚠️ ตรวจสลิปอัตโนมัติไม่สำเร็จ 3 ครั้งติดกัน (ล่าสุด: ${String(c.code).slice(0, 120)}) สลิปค้างรออนุมัติเอง · เช็คคีย์/URL ในหน้าตั้งค่า แล้วกด Test connection`);
  }
  // ผ่านทุกเงื่อนไข (หรือพบสลิปและยอดตรง) และเปิดอนุมัติอัตโนมัติ: เปิดแพลน/เติมเงินทันที
  const pass = !fail && (c.code === '200200' || (c.code === '200000' && c.amount === amount)) && (await getSetting(env, 'slip_auto_approve')) !== '0';
  const now = Date.now(), what = kind === 'topup' ? 'เติมเครดิต' : plan.name + (period === 'year' ? ' รายปี' : '');
  // ดัชนี unique (slip_key, slip_ref) กันสลิปเดียวส่งพร้อมกันสองครั้งแล้วอนุมัติซ้ำ: ตัวที่สองชนดัชนีและถูกปฏิเสธก่อนถึง applyPayment
  const p = await env.DB.prepare('INSERT INTO payments (user_id,plan_id,amount,slip_key,slip_check,slip_amount,slip_ref,status,approved_at,created_at,kind,period,coupon,discount) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *')
    .bind(u.id, plan?.id || 0, amount, key, slipWhy(c), c.amount, c.ref || null, fail ? 'rejected' : pass ? 'approved' : 'pending', pass ? now : null, now, kind, period, coupon?.code || null, discount).first().catch(async e => { if (/UNIQUE/i.test(e.message)) return null; await releaseCoupon(env, coupon?.code, u.id); throw e; });
  await setSeats(env, p, seats); if (renewSub && p) { await env.DB.prepare('UPDATE payments SET sub_id=? WHERE id=?').bind(renewSub, p.id).run(); p.sub_id = renewSub; }
  if (!p || fail) await releaseCoupon(env, coupon?.code, u.id);
  if (!p) return err('สลิปนี้ถูกใช้แล้ว');
  if (fail) { await notify(env, `⛔ สลิปไม่ผ่าน ฿${amount} จาก ${u.email} (${what}): ${fail}`); return json({ error: fail + ' ถ้าคิดว่าผิดพลาด กด "ให้แอดมินตรวจ" ได้เลย', pay_id: p.id }, 400); }
  if (pass) { await applyPayment(env, p); await notify(env, `✅ อนุมัติอัตโนมัติ ฿${amount} จาก ${u.email} (${what})`); return json({ ok: true, approved: true, id: p.id }); }
  await notify(env, `💳 สลิปใหม่ ฿${amount} จาก ${u.email} (${what})${c.amount != null ? ` · API อ่านยอดได้ ฿${c.amount}` : ''}${SLIP_NOTE[c.code] ? ' · ' + SLIP_NOTE[c.code] : c.code ? ` · code ${c.code}` : ''}${slipWaiting(c.code) ? ' · ธนาคารยังไม่ส่งข้อมูล ระบบจะตรวจซ้ำเองทุก 5 นาที' : ''}`);
  return json({ ok: true, wait_bank: slipWaiting(c.code) || undefined });
}

// ธนาคารยังไม่ส่งข้อมูลสลิปให้ผู้ตรวจ (พบบ่อยกับธนาคารกรุงเทพ: "slip is pending. Please wait a few minutes and try again") = ยังตรวจไม่ได้ ไม่ใช่สลิปเสีย
export const slipWaiting = x => /\bpending\b|try again/i.test(String(x || ''));
// เตือนแอดมินซ้ำเมื่อสลิปที่ระบบตรวจเองไม่ได้ยังค้าง: ครบ 15 นาที (สลิปทั่วไป) หรือครบ 3 ชั่วโมง (ธนาคารไม่ส่งข้อมูล ระบบเลิกตรวจซ้ำ)
// shortcut: ไม่เก็บสถานะ "เตือนแล้ว" ใช้ช่วงเวลา 5 นาทีตามรอบ cron แทน · cron ข้ามรอบ = ไม่เตือนรายการนั้น, ถ้าต้องแม่นให้เพิ่มคอลัมน์ reminded_at
const BANK_WAIT = "(slip_check LIKE '%pending%' OR slip_check LIKE '%try again%')";
export async function slipRemind(env, now = Date.now()) {
  const q = (cond, a, b) => env.DB.prepare(`SELECT COUNT(*) n, COALESCE(SUM(amount),0) baht FROM payments WHERE status='pending' AND ${cond} AND created_at>? AND created_at<=?`).bind(now - b, now - a).first();
  const late = await q(`NOT (slip_ref IS NULL AND ${BANK_WAIT})`, 15 * 60e3, 20 * 60e3), stuck = await q(`slip_ref IS NULL AND ${BANK_WAIT}`, 180 * 60e3, 185 * 60e3);
  if (late?.n) await notify(env, `⏳ สลิปรอแอดมินตรวจเกิน 15 นาที ${late.n} รายการ (รวม ฿${late.baht}) · หลังบ้าน → ชำระเงิน`);
  if (stuck?.n) await notify(env, `⚠️ สลิป ${stuck.n} รายการ (รวม ฿${stuck.baht}) ธนาคารไม่ส่งข้อมูลมา 3 ชั่วโมง ระบบเลิกตรวจซ้ำแล้ว ต้องตรวจเอง · หลังบ้าน → ชำระเงิน`);
  return (late?.n || 0) + (stuck?.n || 0);
}
// ตรวจสลิปที่ค้างเพราะธนาคารยังไม่พร้อมซ้ำเอง (cron ทุก 5 นาที) · ผ่าน = อนุมัติทันที ลูกค้าไม่ต้องรอแอดมิน · ยังไม่พร้อม = รอรอบหน้า (สูงสุด 3 ชั่วโมงแล้วปล่อยให้แอดมิน)
export async function recheckSlips(env, now = Date.now()) {
  await slipRemind(env, now).catch(e => console.log('slipRemind', e.message));
  const rows = (await env.DB.prepare("SELECT * FROM payments WHERE status='pending' AND slip_ref IS NULL AND created_at>? AND (slip_check LIKE '%pending%' OR slip_check LIKE '%try again%') ORDER BY id LIMIT 8").bind(now - 3 * 36e5).all().catch(() => ({ results: [] }))).results || [];
  let done = 0;
  for (const p of rows) {
    let msg = ''; try { const d = JSON.parse(p.slip_check); msg = d.message || d.error?.message || d._code || ''; } catch { /* ผลเก่าที่ไม่ใช่ JSON: ไม่ตรวจซ้ำ */ }
    if (!slipWaiting(msg)) continue;
    const o = await slipGet(env, p.slip_key).catch(() => null); if (!o) continue;
    const buf = o.arrayBuffer ? await o.arrayBuffer() : o.body.buffer, type = imageType(new Uint8Array(buf, 0, Math.min(12, buf.byteLength))); if (!type) continue;
    const c = await checkSlip(env, buf, type, p.amount, p.kind === 'topup', p.created_at);
    if (c.result == null || slipWaiting(c.code)) continue; // ธนาคารยังไม่พร้อม หรือผู้ตรวจล่ม: รอรอบหน้า
    if (c.ref && await env.DB.prepare('SELECT 1 FROM payments WHERE slip_ref=? AND id<>?').bind(c.ref, p.id).first()) c.code = '200501';
    if (c.code === '200000' && c.age > SLIP_FRESH && (await env.DB.prepare('SELECT created_at t FROM users WHERE id=?').bind(p.user_id).first())?.t > c.when) c.code = 'before_signup';
    if (c.code === '200000') { const until = await oldPriceUntil(env, p); if (until && c.when > until) c.code = 'price_old'; }
    if (p.coupon && (c.code === '200000' || c.code === '200200') && await env.DB.prepare("SELECT 1 x FROM coupons WHERE code=?1 AND scope='team' AND NOT EXISTS (SELECT 1 FROM coupon_uses WHERE code=?1 AND user_id=?2)").bind(p.coupon, p.user_id).first()) c.code = 'offer_full'; // สลิปที่รับไว้ตอนสิทธิ์ทีมแรกหมดแล้ว: ให้แอดมินตัดสิน
    let amount = p.amount;
    if (p.kind === 'topup') amount = topupBySlip(c, amount);
    const fail = SLIP_FAIL[c.code], pass = !fail && (c.code === '200200' || (c.code === '200000' && c.amount === amount)) && (await getSetting(env, 'slip_auto_approve')) !== '0';
    const upd = await env.DB.prepare("UPDATE payments SET slip_check=?, slip_amount=?, slip_ref=?, amount=?, status=?, approved_at=? WHERE id=? AND status='pending'")
      .bind(slipWhy(c), c.amount, c.ref || null, amount, fail ? 'rejected' : pass ? 'approved' : 'pending', pass ? now : null, p.id).run().catch(e => { if (/UNIQUE/i.test(e.message)) return null; throw e; });
    if (!upd?.meta?.changes) continue; // แอดมินจัดการไปก่อนแล้ว หรือเลขอ้างอิงซ้ำ
    done++; p.amount = amount;
    if (pass) { await applyPayment(env, { ...p, status: 'approved', approved_at: now, slip_ref: c.ref || null }); await notify(env, `✅ ตรวจซ้ำแล้วอนุมัติอัตโนมัติ ฿${amount} (รายการ #${p.id} · ธนาคารเพิ่งส่งข้อมูลสลิป)`).catch(() => {}); }
    else if (fail) { await releaseCoupon(env, p.coupon, p.user_id); await notify(env, `⛔ ตรวจซ้ำแล้วสลิปไม่ผ่าน ฿${amount} (รายการ #${p.id}): ${fail}`).catch(() => {}); }
  }
  return done;
}

// สลิปที่ถูกปฏิเสธแต่ผล API บอกว่าสลิปจริง ยอดตรง และผู้รับเป็นบัญชีร้าน = น่าจะปฏิเสธผิด (ใช้ติดป้ายในหลังบ้าน ไม่อนุมัติเอง)
export function slipLooksOk(p, s) {
  let d; try { d = JSON.parse(p.slip_check || ''); } catch { return false; }
  const slip = d?.data || d; if (!(d?.success || d?.status === 200)) return false;
  const amt = slipAmount(slip); if (amt == null || (p.kind !== 'topup' && Math.abs(amt - p.amount) > 0.001)) return false;
  return receiverMatches(slip, [s.easyslip_receiver, s.promptpay_id, s.bank_account].flatMap(x => String(x || '').split(/[,\n]/)).map(x => x.trim()).filter(Boolean)) === true;
}
// เพดานใช้เครดิตต่อวันที่ผู้ใช้ตั้งเอง (users.wallet_day_cap) · วันตามเวลาไทย · true = ใช้ครบแล้ววันนี้
export async function dayCapHit(env, uid) {
  const r = await env.DB.prepare('SELECT wallet_day_cap c FROM users WHERE id=?').bind(uid).first(); if (!(r?.c > 0)) return false;
  const start = Math.floor((Date.now() + 7 * 3600e3) / DAY) * DAY - 7 * 3600e3;
  const x = await env.DB.prepare("SELECT -COALESCE(SUM(amount),0) v FROM wallet_tx WHERE user_id=? AND amount<0 AND kind IN ('wallet','overflow','api') AND created_at>=?").bind(uid, start).first();
  return x.v >= r.c;
}
