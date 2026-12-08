// แถมเครดิต Claude: สมัคร/ต่อแพลน Pro X2 ขึ้นไป (ไม่รวมแพลน 7 วัน/ทดลอง) ได้ต้นทุน ฿100 ต่อรอบ ใช้กับ Claude Eco เท่านั้น หมดอายุ 25 วัน
// เฉพาะลูกค้าใหม่: ใครเคยจ่ายแพลนระดับนี้ก่อนเริ่มโปร ไม่ได้ · ใช้เครดิตก่อน (ไม่หักลิมิต) หมดแล้วกลับไปหักลิมิตปกติ
import { mail, mailBox, siteUrl } from './billing.js';
import { sendPush } from './push.js';
export const CC = { amount: 100, days: 25, minPrice: 1490, start: Date.UTC(2026, 10, 21, 6), usdPerBaht: 1.5 }; // usdPerBaht: ต้นทุน ฿1 ของ Claude Eco ≈ $1.5 ตามราคา API ทางการ (Opus Eco, ค่าที่ต่ำสุด)
export const isClaudeEco = m => /^claude\b.*\beco$/i.test(String(m?.name || '').trim());
const TABLE = 'CREATE TABLE IF NOT EXISTS claude_credits (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, payment_id INTEGER UNIQUE, amount REAL NOT NULL, used REAL NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, reminded INTEGER)';
const ready = new WeakMap(); // ต่อฐานข้อมูล (เทสต์ใช้หลายฐานในโมดูลเดียว)
const ensure = env => { let p = ready.get(env.DB); if (!p) { p = env.DB.prepare(TABLE).run().then(() => env.DB.prepare('CREATE INDEX IF NOT EXISTS claude_credits_user ON claude_credits(user_id, expires_at)').run()).then(() => env.DB.prepare('ALTER TABLE claude_credits ADD COLUMN reminded INTEGER').run().catch(() => {})).catch(e => { ready.delete(env.DB); throw e; }); ready.set(env.DB, p); } return p; };

export const ccEligiblePlan = pl => !!pl && pl.price >= CC.minPrice && !pl.once && !(pl.days > 0 && pl.days <= 7);
// เรียกจาก applyPayment หลังเปิดแพลน · คืนจำนวนที่แถม (0 = ไม่เข้าเงื่อนไข)
export async function grantClaudeCredit(env, u, pl, p, now = Date.now()) {
  if (!ccEligiblePlan(pl) || now < CC.start || !p?.id) return 0;
  await ensure(env);
  const old = await env.DB.prepare(`SELECT 1 FROM payments pay JOIN plans x ON x.id=pay.plan_id WHERE pay.user_id=? AND pay.status='approved' AND pay.kind='plan' AND x.price>=? AND COALESCE(x.once,0)=0 AND NOT (COALESCE(x.days,0) BETWEEN 1 AND 7) AND COALESCE(pay.approved_at,pay.created_at)<? LIMIT 1`).bind(u.id, CC.minPrice, CC.start).first();
  if (old) return 0; // ลูกค้าเดิม (เคยจ่ายแพลนระดับนี้ก่อนเริ่มโปร)
  const r = await env.DB.prepare('INSERT OR IGNORE INTO claude_credits (user_id,payment_id,amount,expires_at,created_at) VALUES (?,?,?,?,?)').bind(u.id, p.id, CC.amount, now + CC.days * 864e5, now).run();
  if (!r.meta?.changes) return 0;
  const usd = Math.round(CC.amount * CC.usdPerBaht);
  await sendPush(env, u.id, { title: '🎁 แถม Claude Eco เทียบเท่า $' + usd, body: `ใช้ Claude Opus / Sonnet / Fable (Eco) ได้ถึง ${new Date(now + CC.days * 864e5 + 7 * 3600e3).toISOString().slice(0, 10)} · ใช้เมื่อลิมิตเต็ม หรือตั้งให้ใช้ก่อนได้ที่หน้าบัญชี`, url: '/account' }).catch(() => {});
  await mail(env, u.email, 'Kyber: แถม Claude Eco เทียบเท่า $' + usd, mailBox('แถม Claude Eco ให้แล้ว 🎁', `ใช้ Claude Opus / Sonnet / Fable (Eco) ได้เทียบเท่า $${usd} ตามราคา API ทางการ ภายใน ${CC.days} วัน<br>ค่าเริ่มต้นจะใช้ลิมิตแพลนก่อน แล้วใช้เครดิตนี้เมื่อลิมิตเต็ม · เปลี่ยนให้ใช้เครดิตก่อนได้ที่ <a href="${siteUrl(env)}/account">หน้าบัญชี</a> · ใช้กับ API ได้ด้วย`)).catch(() => {});
  return CC.amount;
}
// cron: เครดิตเหลือ ≥ ฿5 และจะหมดใน 5 วัน → เตือนครั้งเดียว
export async function remindClaudeCredits(env, now = Date.now()) {
  await ensure(env);
  const rows = (await env.DB.prepare('SELECT c.id, c.user_id, c.amount-c.used rem, c.expires_at, u.email FROM claude_credits c JOIN users u ON u.id=c.user_id WHERE c.reminded IS NULL AND c.expires_at BETWEEN ? AND ? AND c.amount-c.used>=5 LIMIT 100').bind(now, now + 5 * 864e5).all()).results;
  for (const r of rows) {
    if (!(await env.DB.prepare('UPDATE claude_credits SET reminded=? WHERE id=? AND reminded IS NULL').bind(now, r.id).run()).meta?.changes) continue;
    const usd = Math.round(r.rem * CC.usdPerBaht), day = new Date(r.expires_at + 7 * 3600e3).toISOString().slice(0, 10);
    await sendPush(env, r.user_id, { title: `⏳ Claude Eco ที่แถมเหลือ ≈$${usd}`, body: `ใช้ได้ถึง ${day} · ตั้งให้ใช้เครดิตก่อนได้ที่หน้าบัญชี`, url: '/account' }).catch(() => {});
    await mail(env, r.email, `Kyber: Claude Eco ที่แถมเหลือ ≈$${usd} ใช้ได้ถึง ${day}`, mailBox('เครดิต Claude ใกล้หมดอายุ', `เหลือเทียบเท่า $${usd} ใช้ได้ถึง ${day}<br>อยากใช้ให้คุ้ม: เปิด "ใช้เครดิตแถมก่อนลิมิต" ที่ <a href="${siteUrl(env)}/account">หน้าบัญชี</a>`)).catch(() => {});
  }
  return rows.length;
}
export async function claudeCreditLeft(env, uid, now = Date.now()) {
  await ensure(env);
  const r = await env.DB.prepare('SELECT COALESCE(SUM(amount-used),0) rem, MIN(expires_at) exp FROM claude_credits WHERE user_id=? AND expires_at>? AND used<amount').bind(uid, now).first();
  return { left: Math.max(0, r?.rem || 0), exp: r?.exp || null };
}
// หักเครดิตหนึ่งแถวแบบ atomic · คืนจำนวนที่หักได้จริง · คำขอที่ยิงพร้อมกันตอนเครดิตใกล้หมดไม่ได้ส่วนเดียวกันซ้ำ (เดิมทั้งสองคำขอบันทึกว่าหักได้เต็ม ส่วนเกินจึงไม่ถูกคิด)
async function takeCredit(env, table, r, want) {
  let rem = r.rem;
  for (let i = 0; i < 3 && rem > 1e-9; i++) {
    const take = Math.min(rem, want);
    if ((await env.DB.prepare(`UPDATE ${table} SET used=used+?1 WHERE id=?2 AND amount-used>=?1`).bind(take, r.id).run()).meta?.changes) return take;
    rem = (await env.DB.prepare(`SELECT amount-used rem FROM ${table} WHERE id=?`).bind(r.id).first())?.rem || 0; // มีคำขออื่นหักไปก่อน: อ่านยอดใหม่แล้วลองอีกครั้ง
  }
  return 0;
}
// หักต้นทุนจากเครดิตที่ใกล้หมดอายุก่อน · คืน true ถ้าหักได้ (ส่วนที่เกินเครดิตเล็กน้อยในข้อความสุดท้ายปล่อยไป)
export async function useClaudeCredit(env, uid, cost, now = Date.now()) {
  await ensure(env);
  const rows = (await env.DB.prepare('SELECT id, amount-used rem FROM claude_credits WHERE user_id=? AND expires_at>? AND used<amount ORDER BY expires_at').bind(uid, now).all()).results;
  if (!rows.length) return false;
  let rest = cost;
  for (const r of rows) { if (rest <= 0) break; rest -= await takeCredit(env, 'claude_credits', r, rest); }
  return true;
}

// ---------- เครดิตเฉพาะโมเดล (แอดมินเพิ่มให้ผู้ใช้): ใช้ได้เฉพาะโมเดลที่เลือก · แยกจาก Wallet · ใช้ก่อนลิมิต และเปิดใช้โมเดลนอกแพลนได้ ----------
// หน่วย = บาทต้นทุนจริง (แบบเดียวกับเครดิต Claude) · models = รายการ id คั่นด้วย , · หมดอายุตาม expires_at
const MC_TABLE = 'CREATE TABLE IF NOT EXISTS model_credits (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, models TEXT NOT NULL, amount REAL NOT NULL, used REAL NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL, note TEXT, by_user INTEGER, created_at INTEGER NOT NULL)';
const mcReady = new WeakMap();
const mcEnsure = env => { let p = mcReady.get(env.DB); if (!p) { p = env.DB.prepare(MC_TABLE).run().then(() => env.DB.prepare('CREATE INDEX IF NOT EXISTS model_credits_user ON model_credits(user_id, expires_at)').run()).catch(e => { mcReady.delete(env.DB); throw e; }); mcReady.set(env.DB, p); } return p; };
const covers = "(','||models||',') LIKE '%,'||?||',%'";
export async function modelCreditLeft(env, uid, mid, now = Date.now()) {
  await mcEnsure(env);
  const r = await env.DB.prepare(`SELECT COALESCE(SUM(amount-used),0) rem FROM model_credits WHERE user_id=? AND expires_at>? AND used<amount AND ${covers}`).bind(uid, now, String(mid)).first();
  return Math.max(0, r?.rem || 0);
}
export async function modelCreditIds(env, uid, now = Date.now()) {
  await mcEnsure(env);
  const rows = (await env.DB.prepare('SELECT models FROM model_credits WHERE user_id=? AND expires_at>? AND used<amount').bind(uid, now).all()).results;
  return new Set(rows.flatMap(r => r.models.split(',').map(Number).filter(Boolean)));
}
export async function useModelCredit(env, uid, mid, cost, now = Date.now()) {
  await mcEnsure(env);
  const rows = (await env.DB.prepare(`SELECT id, amount-used rem FROM model_credits WHERE user_id=? AND expires_at>? AND used<amount AND ${covers} ORDER BY expires_at`).bind(uid, now, String(mid)).all()).results;
  let rest = cost; const taken = [];
  for (const r of rows) { if (rest <= 0) break; const take = await takeCredit(env, 'model_credits', r, rest); rest -= take; if (take > 0) taken.push({ id: r.id, take }); }
  return taken; // [{id, take}] เครดิตที่หักไป (บาทต้นทุน) · ว่าง = ไม่มีเครดิตครอบคลุมโมเดลนี้
}
// หักเครดิตแพ็ก/เครดิตเฉพาะโมเดลหลังตอบเสร็จ: โมเดลที่ตอบจริงก่อน ถ้าระบบสลับไปตัวสำรองที่ไม่อยู่ในแพ็ก หักจากเครดิตของโมเดลที่ลูกค้าเลือก
// ส่วนที่เครดิตไม่พอจ่าย (คำขอที่ยิงพร้อมกันตอนเครดิตใกล้หมด หรือคำขอสุดท้ายที่ใหญ่กว่าเครดิตที่เหลือ) คิดจาก Wallet ตามราคาขายปกติเท่าที่มีเงิน
// เดิมส่วนนี้ไม่คิดเงินเลย (พบ ~฿71 ใน 60 วันจากลูกค้าแพ็ก Uncen S, 6 ธ.ค. 2569)
export const overPrice = m => (m?.price_in > 0 && m?.cost_in > 0 ? m.price_in / m.cost_in : 1.5); // บาทที่คิดลูกค้าต่อบาทต้นทุน
export async function payModelCredit(env, uid, models, cost, now = Date.now()) {
  let rest = cost; const taken = [];
  for (const m of models.filter((x, i, a) => x && a.findIndex(y => y?.id === x.id) === i)) {
    if (rest <= 1e-9) break;
    const t = await useModelCredit(env, uid, m.id, rest, now); taken.push(...t); rest -= t.reduce((a, x) => a + x.take, 0);
  }
  rest = Math.max(0, rest); let charge = 0;
  if (rest > 1e-6) {
    const price = Math.round(rest * overPrice(models[0]) * 10000) / 10000;
    const bal = (await env.DB.prepare('SELECT balance FROM users WHERE id=?').bind(uid).first())?.balance || 0, amt = Math.round(Math.min(bal, price) * 10000) / 10000;
    const r = amt > 0 ? await env.DB.prepare('UPDATE users SET balance=ROUND(balance-?1,4) WHERE id=?2 AND balance>=?1 RETURNING balance').bind(amt, uid).first() : null; // ตัดแบบ atomic ไม่ให้ติดลบ
    if (r) { charge = amt; await env.DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(uid, -charge, r.balance, 'api', `${models[0]?.name || 'โมเดล'} (เกินเครดิตแพ็ก)`, now).run(); }
  }
  return { taken, rest, charge };
}
// แปลงเครดิตที่หักไปเป็น "token ของแพ็ก" (ตามโมเดลอ้างอิงของแพ็ก) ให้ตรงกับตัวเลขที่ลูกค้าเห็นบนการ์ดแพ็ก · เครดิตที่ไม่ใช่แพ็ก = ไม่นับ
export async function packTokensOf(env, taken) {
  if (!taken?.length) return 0;
  let t = 0;
  for (const x of taken) {
    const r = await env.DB.prepare("SELECT m.cost_in FROM model_credits c JOIN token_packs p ON 'แพ็ก '||p.name = REPLACE(c.note,' (แถม)','') JOIN models m ON m.id=p.ref_model WHERE c.id=?").bind(x.id).first().catch(() => null);
    if (r?.cost_in > 0) t += x.take / r.cost_in * 1e6;
  }
  return Math.round(t);
}
export async function modelCredits(env, uid, now = Date.now()) {
  await mcEnsure(env);
  const rows = (await env.DB.prepare('SELECT c.*, (SELECT GROUP_CONCAT(name, \', \') FROM models WHERE (\',\'||c.models||\',\') LIKE \'%,\'||id||\',%\') names FROM model_credits c WHERE c.user_id=? ORDER BY c.id DESC LIMIT 50').bind(uid).all()).results;
  return rows.map(r => ({ id: r.id, models: r.models.split(',').map(Number), names: r.names || '', amount: r.amount, used: Math.round(r.used * 100) / 100, left: Math.max(0, Math.round((r.amount - r.used) * 100) / 100), expires_at: r.expires_at, active: r.expires_at > now && r.used < r.amount, note: r.note, created_at: r.created_at }));
}
export async function grantModelCredit(env, uid, { models, amount, days, note }, by) {
  await mcEnsure(env);
  const ids = [...new Set((Array.isArray(models) ? models : []).map(Number).filter(x => x > 0))].slice(0, 50);
  if (!ids.length) throw new Error('เลือกโมเดลอย่างน้อย 1 ตัว');
  const amt = +amount; if (!(amt > 0 && amt <= 100000)) throw new Error('จำนวนเครดิตไม่ถูกต้อง');
  const d = Math.min(3650, Math.max(1, Math.floor(+days || 30))), now = Date.now();
  const r = await env.DB.prepare('INSERT INTO model_credits (user_id,models,amount,expires_at,note,by_user,created_at) VALUES (?,?,?,?,?,?,?) RETURNING id').bind(uid, ids.join(','), amt, now + d * 864e5, String(note || '').slice(0, 200) || null, by || null, now).first();
  return r.id;
}
export async function revokeModelCredit(env, uid, id) { await mcEnsure(env); await env.DB.prepare('UPDATE model_credits SET expires_at=? WHERE id=? AND user_id=?').bind(Date.now() - 1, id, uid).run(); }
