// ---------- แพ็กเหมา Token: แอดมินสร้างแพ็ก (เลือกโมเดลได้หลายตัว) · ลูกค้าซื้อด้วย Wallet → ได้ "เครดิตเฉพาะโมเดล" (credits.js) ที่หักก่อนลิมิตแพลน/Wallet ----------
// token ของแพ็ก นับเป็น token ขาเข้าของ "โมเดลอ้างอิง" (ref_model) · ใช้กับโมเดลอื่นในแพ็กได้ตามสัดส่วนราคา (ถูกกว่า = ได้ token มากกว่า)
// ขาออก/cache หักตามราคาจริงของแต่ละโมเดล เพราะเครดิตเก็บเป็นบาทต้นทุน (แบบเดียวกับเครดิตเฉพาะโมเดลที่แอดมินแจก)
import { grantModelCredit, modelCredits } from './credits.js';
import { BUSY_MSG, json, walletBusy, walletIdle } from './core.js';
import { getSetting, priceOf } from './billing.js';

const T = 'CREATE TABLE IF NOT EXISTS token_packs (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, models TEXT NOT NULL, ref_model INTEGER NOT NULL, tokens REAL NOT NULL, price REAL NOT NULL, days INTEGER NOT NULL DEFAULT 30, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0, note TEXT, compare INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)';
const ready = new WeakMap();
const ensure = env => { let p = ready.get(env.DB); if (!p) { p = env.DB.prepare(T).run().catch(e => { ready.delete(env.DB); throw e; }); ready.set(env.DB, p); } return p; };
const ids = s => String(s || '').split(',').map(Number).filter(x => x > 0);
const r2 = x => Math.round(x * 100) / 100;

// ข้อมูลโมเดลที่แพ็กต้องใช้ (ราคาขาย/ต้นทุนต่อ 1M token ขาเข้า)
async function modelMap(env, list) {
  const all = [...new Set(list)]; if (!all.length) return new Map();
  const rows = (await env.DB.prepare(`SELECT * FROM models WHERE id IN (${all.map(() => '?').join(',')})`).bind(...all).all()).results;
  return new Map(rows.map(r => [r.id, r]));
}

// คำนวณตัวเลขของแพ็ก: เครดิตที่ได้ (บาทต้นทุน), ราคาปกติ, ส่วนลด, กำไรกี่เท่าของต้นทุน, token โดยประมาณต่อโมเดล
export function packMath(p, mm) {
  const ref = mm.get(p.ref_model);
  if (!ref || !(ref.cost_in > 0)) return null;
  const credit = p.tokens * ref.cost_in / 1e6, normal = p.tokens * (ref.price_in || 0) / 1e6;
  return {
    credit: Math.round(credit * 10000) / 10000, normal: r2(normal),
    discount: normal > 0 ? Math.round((1 - p.price / normal) * 1000) / 10 : 0,
    margin: credit > 0 ? r2(p.price / credit) : 0,
    per_model: ids(p.models).map(id => mm.get(id)).filter(m => m && m.cost_in > 0).map(m => ({ id: m.id, name: m.name, tokens: Math.round(credit / m.cost_in * 1e6) })),
  };
}

// "คุ้มขึ้นกี่เท่า" ต่อโมเดล: เทียบราคาจ่ายต่อ token ปกติกับราคาที่จ่ายผ่านแพ็ก (แพ็ก = ต้นทุน × margin ทุกประเภท token)
// ใช้สัดส่วน in/out/cache จากการใช้งานจริง 30 วันของโมเดลนั้น (cache ราคาปกติถูก แพ็กจึงคุ้มน้อยลงเมื่อใช้ cache เยอะ) · ไม่มีข้อมูล = เทียบเฉพาะ token ขาเข้า
const MIX_TTL = 3600e3; let mixCache = { at: 0, db: null, map: new Map() };
async function usageMix(env) {
  if (mixCache.db === env.DB && Date.now() - mixCache.at < MIX_TTL) return mixCache.map;
  const rows = (await env.DB.prepare('SELECT model_id, SUM(tokens_in) i, SUM(tokens_out) o, SUM(tokens_cache) c FROM usage WHERE created_at>? GROUP BY model_id').bind(Date.now() - 30 * 864e5).all().catch(() => ({ results: [] }))).results;
  mixCache = { at: Date.now(), db: env.DB, map: new Map(rows.map(r => [r.model_id, r])) }; return mixCache.map;
}
export async function valueX(env, models, margin) {
  if (!(margin > 0)) return new Map();
  const mix = await usageMix(env), mk = await getSetting(env, 'price_markup'), out = new Map();
  for (const m of models) {
    if (!(m?.cost_in > 0)) continue;
    const pr = await priceOf(env, m, true, mk), u = mix.get(m.id), i = +u?.i || 0, o = +u?.o || 0, c = +u?.c || 0;
    const normal = i + o + c > 0 ? i * pr.in + o * pr.out + c * pr.cache : pr.in, cost = i + o + c > 0 ? i * m.cost_in + o * (m.cost_out || 0) + c * (m.cost_cache || 0) : m.cost_in;
    if (cost > 0) out.set(m.id, normal / cost / margin); // ไม่ปัดตรงนี้: ราคาปกติคำนวณจากค่าเต็ม
  }
  return out;
}

const view = (p, mm, admin) => {
  const x = packMath(p, mm); if (!x) return null;
  const xs = p._x || new Map(); x.per_model.forEach(m => { const v = xs.get(m.id); if (p.compare && v >= 1.2) m.x = Math.round(v * 10) / 10; });
  const xr = xs.get(p.ref_model); if (xr > 0) { x.normal = Math.round(p.price * xr); x.discount = Math.round((1 - 1 / xr) * 1000) / 10; } // ราคาปกติเทียบจากสัดส่วนใช้งานจริง ไม่ใช่ token ขาเข้าอย่างเดียว (ไม่โฆษณาเกินจริง)
  const out = { id: p.id, name: p.name, tokens: p.tokens, price: p.price, days: p.days, note: p.note || '', ref_model: p.ref_model, ref_name: mm.get(p.ref_model)?.name || '', models: ids(p.models), normal: p.compare ? x.normal : null, discount: p.compare ? x.discount : null, per_model: x.per_model };
  return admin ? { ...out, normal: x.normal, discount: x.discount, compare: p.compare, active: p.active, sort: p.sort, credit: x.credit, margin: x.margin } : out;
};

async function load(env, where = '1=1') {
  await ensure(env);
  const rows = (await env.DB.prepare(`SELECT * FROM token_packs WHERE ${where} ORDER BY sort, id`).all()).results;
  const mm = await modelMap(env, rows.flatMap(r => [r.ref_model, ...ids(r.models)]));
  for (const r of rows) if (r.compare) { const x = packMath(r, mm); if (x) r._x = await valueX(env, ids(r.models).map(i => mm.get(i)), x.margin).catch(() => new Map()); }
  return { rows, mm };
}

// ลูกค้า: GET /api/token-packs (แพ็กที่เปิดขาย + แพ็กของฉันที่ยังใช้ได้) · POST /api/token-packs/:id/buy
export async function packsApi(req, env, u, path, M, { limited }) {
  if (path === '/api/token-packs' && M === 'GET') {
    const { rows, mm } = await load(env, 'active=1');
    const refOf = new Map(rows.map(r => ['แพ็ก ' + r.name, r.ref_model]));
    const mine = (await modelCredits(env, u.id).catch(() => [])).filter(c => c.active && /^แพ็ก /.test(c.note || '')).map(c => ({ ...c, ref: refOf.get(c.note) || null, per_model: [...(c.models || [])].map(id => mm.get(id)).filter(m => m?.cost_in > 0).map(m => ({ id: m.id, name: m.name, tokens: Math.round(c.left / m.cost_in * 1e6) })) }));
    // แพ็กที่ซื้อแล้วอาจมีโมเดลที่ไม่อยู่ใน mm (แพ็กถูกปิดขาย): เติมชื่อโมเดลที่ขาด
    const miss = mine.flatMap(c => c.models).filter(id => !mm.has(id));
    if (miss.length) { (await modelMap(env, miss)).forEach((v, k) => mm.set(k, v)); mine.forEach(c => { c.per_model = c.models.map(id => mm.get(id)).filter(m => m?.cost_in > 0).map(m => ({ id: m.id, name: m.name, tokens: Math.round(c.left / m.cost_in * 1e6) })); }); }
    return json({ packs: rows.map(p => view(p, mm)).filter(Boolean), mine, balance: u.balance });
  }
  const m = path.match(/^\/api\/token-packs\/(\d+)\/buy$/);
  if (m && M === 'POST') {
    if (await limited(env, 'tpack:' + u.id, 10, 3600e3)) return err('ซื้อบ่อยเกินไป ลองใหม่ภายหลัง', 429);
    const r = await buyPack(env, u, +m[1]);
    return r.error ? err(r.error, r.status || 400, r.need != null ? { need: r.need } : undefined) : json(r);
  }
  return null;
}

// ซื้อแพ็กด้วยเงินใน Wallet (ใช้ทั้งปุ่ม "ซื้อด้วย Wallet" และตอนสลิปโอนซื้อแพ็กผ่าน: เงินเข้า Wallet ก่อนแล้วซื้อทันที) · ล้ม = คืนเงิน
export async function buyPack(env, u, id) {
  const { rows, mm } = await load(env, 'active=1 AND id=' + (+id));
  const p = rows[0], x = p && packMath(p, mm);
  if (!p || !x) return { error: 'ไม่พบแพ็กนี้ หรือปิดขายแล้ว', status: 404 };
  const models = ids(p.models).filter(i => mm.get(i)?.active); if (!models.length) return { error: 'โมเดลในแพ็กนี้ปิดใช้งานอยู่', status: 409 };
  const bal = (await env.DB.prepare('SELECT balance FROM users WHERE id=?').bind(u.id).first())?.balance || 0;
  const now = Date.now(), took = await env.DB.prepare(`UPDATE users SET balance=ROUND(balance-?1,4) WHERE id=?2 AND balance>=?1 AND ${walletIdle(u.id)} RETURNING balance`).bind(p.price, u.id).first(); // ตัดเงินแบบ atomic
  if (!took && await walletBusy(env, u.id)) return { error: BUSY_MSG, status: 409 };
  if (!took) return { error: `ยอดเงินใน Wallet ไม่พอ (ต้องมี ฿${p.price})`, status: 402, need: r2(p.price - bal) };
  try {
    await env.DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, -p.price, took.balance, 'tokenpack', `แพ็ก ${p.name}`, now).run();
    await grantModelCredit(env, u.id, { models, amount: x.credit, days: p.days, note: `แพ็ก ${p.name}` }, null);
  } catch { // เงินถูกหักแล้วแต่ให้เครดิตไม่สำเร็จ: คืนเงิน
    await env.DB.prepare('UPDATE users SET balance=ROUND(balance+?,4) WHERE id=?').bind(p.price, u.id).run().catch(() => {});
    await env.DB.prepare('INSERT INTO wallet_tx (user_id,amount,balance_after,kind,ref,created_at) VALUES (?,?,?,?,?,?)').bind(u.id, p.price, took.balance + p.price, 'refund', `แพ็ก ${p.name}`, Date.now()).run().catch(() => {});
    return { error: 'ทำรายการไม่สำเร็จ คืนเงินเข้า Wallet แล้ว ลองใหม่อีกครั้ง', status: 500 };
  }
  return { ok: true, balance: took.balance, until: now + p.days * 864e5, name: p.name };
}
export async function packById(env, id) { await ensure(env); return env.DB.prepare('SELECT * FROM token_packs WHERE id=? AND active=1').bind(+id).first(); }
export async function packNames(env, ids_) { if (!ids_.length) return new Map(); try { await ensure(env); return new Map((await env.DB.prepare(`SELECT id,name FROM token_packs WHERE id IN (${ids_.map(() => '?').join(',')})`).bind(...ids_).all()).results.map(r => [r.id, r.name])); } catch { return new Map(); } }

// แอดมิน: GET/POST/DELETE /api/admin/token-packs
export async function packsAdmin(req, env, M, audit) {
  if (M === 'GET') {
    const { rows, mm } = await load(env);
    const models = (await env.DB.prepare("SELECT id,name,cost_in,price_in,active FROM models WHERE provider<>'embedding' ORDER BY sort,id").all()).results;
    const sold = (await env.DB.prepare("SELECT ref, COUNT(*) n, -SUM(amount) v FROM wallet_tx WHERE kind='tokenpack' GROUP BY ref").all()).results;
    // คนที่ถือแพ็ก (ยังใช้ได้ + หมดไปไม่เกิน 7 วัน): เหลือ/ใช้ไปเป็น token ตามโมเดลอ้างอิงของแพ็ก
    const ref = new Map(rows.map(p => ['แพ็ก ' + p.name, mm.get(p.ref_model)?.cost_in || 0])), now = Date.now();
    const holders = (await env.DB.prepare("SELECT c.id, c.user_id, u.email, c.note, c.amount, c.used, c.expires_at, c.created_at FROM model_credits c JOIN users u ON u.id=c.user_id WHERE c.note LIKE 'แพ็ก %' AND c.expires_at>? ORDER BY (c.expires_at>? AND c.used<c.amount) DESC, c.created_at DESC LIMIT 300").bind(now - 7 * 864e5, now).all().catch(() => ({ results: [] }))).results
      .map(h => { const r = ref.get(String(h.note).replace(/ \(แถม\)$/, '')) || 0, tk = x => r > 0 ? Math.round(x / r * 1e6) : null; return { ...h, pack: h.note.slice(5), active: h.expires_at > now && h.used < h.amount, tokens_total: tk(h.amount), tokens_used: tk(Math.min(h.used, h.amount)) }; });
    return json({ packs: rows.map(p => ({ ...view(p, mm, true), sold: sold.find(s => s.ref === 'แพ็ก ' + p.name) || { n: 0, v: 0 } })), models, holders });
  }
  const b = await req.json().catch(() => ({}));
  if (M === 'DELETE') { await ensure(env); await audit('delete token pack', { id: b.id }); await env.DB.prepare('UPDATE token_packs SET active=0 WHERE id=?').bind(+b.id).run(); return json({ ok: true }); } // ปิดขายแทนการลบ: แพ็กที่ลูกค้าซื้อไปแล้วยังใช้ได้ตามปกติ
  if (M !== 'POST') return err('method', 405);
  await ensure(env);
  const name = String(b.name || '').trim().slice(0, 60), models = [...new Set(ids(Array.isArray(b.models) ? b.models.join(',') : b.models))].slice(0, 30), ref = +b.ref_model || models[0];
  const tokens = +b.tokens, price = +b.price, days = Math.floor(+b.days);
  if (!name) return err('ใส่ชื่อแพ็ก');
  if (!models.length) return err('เลือกโมเดลอย่างน้อย 1 ตัว');
  if (!models.includes(ref)) return err('โมเดลอ้างอิงต้องอยู่ในแพ็ก');
  if (!(tokens >= 1e4 && tokens <= 1e11)) return err('จำนวน token ไม่ถูกต้อง');
  if (!(price > 0 && price <= 100000)) return err('ราคาไม่ถูกต้อง');
  if (!(days >= 1 && days <= 3650)) return err('อายุต้องอยู่ระหว่าง 1–3650 วัน');
  const mm = await modelMap(env, models); if (!(mm.get(ref)?.cost_in > 0)) return err('โมเดลอ้างอิงยังไม่มีต้นทุน ตั้งต้นทุนในหน้าโมเดลก่อน');
  const row = [name, models.join(','), ref, tokens, price, days, b.active === 0 || b.active === false ? 0 : 1, +b.sort || 0, String(b.note || '').slice(0, 200) || null, b.compare ? 1 : 0];
  if (+b.id) {
    const old = await env.DB.prepare('SELECT name FROM token_packs WHERE id=?').bind(+b.id).first();
    if (old && old.name !== name && await env.DB.prepare("SELECT 1 FROM wallet_tx WHERE kind='tokenpack' AND ref=?").bind('แพ็ก ' + old.name).first()) return err('แพ็กนี้มีคนซื้อแล้ว เปลี่ยนชื่อไม่ได้ (ยอดขายผูกกับชื่อ) สร้างแพ็กใหม่แทน');
    await env.DB.prepare('UPDATE token_packs SET name=?,models=?,ref_model=?,tokens=?,price=?,days=?,active=?,sort=?,note=?,compare=? WHERE id=?').bind(...row, +b.id).run();
  } else await env.DB.prepare('INSERT INTO token_packs (name,models,ref_model,tokens,price,days,active,sort,note,compare,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(...row, Date.now()).run();
  await audit('save token pack', { name, models: row[1], tokens, price, days });
  return json({ ok: true });
}

const err = (msg, s = 400, extra) => json({ error: msg, ...(extra || {}) }, s);

// แอดมินแจกแพ็กให้ลูกค้า (ไม่หักเงิน): ให้เครดิตเฉพาะโมเดลตามแพ็ก · จำนวน token นับตามโมเดลอ้างอิงของแพ็กเหมือนตอนซื้อ · โน้ตชื่อแพ็กเดียวกัน ลูกค้าจึงเห็นหลอดเป็น token
export async function giftPack(env, uid, { pack_id, tokens, days }, by) {
  const { rows, mm } = await load(env, 'id=' + (+pack_id || 0)), p = rows[0];
  if (!p) throw new Error('ไม่พบแพ็ก');
  const ref = mm.get(p.ref_model), t = +tokens || p.tokens;
  if (!(ref?.cost_in > 0)) throw new Error('โมเดลอ้างอิงของแพ็กไม่มีราคา');
  if (!(t >= 1e5 && t <= 1e10)) throw new Error('จำนวน token ไม่ถูกต้อง');
  const { grantModelCredit } = await import('./credits.js');
  return grantModelCredit(env, uid, { models: ids(p.models), amount: Math.round(t * ref.cost_in / 1e6 * 10000) / 10000, days: +days || p.days, note: 'แพ็ก ' + p.name + ' (แถม)' }, by); // ชื่อแยกจากแพ็กที่ซื้อ ลูกค้าไม่สับสน
}
