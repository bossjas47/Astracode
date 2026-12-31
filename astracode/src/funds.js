// ยอดคงเหลือที่ผู้ให้บริการ: แอดมินกรอกยอดที่เห็นในหน้าผู้ให้บริการครั้งเดียว
// ระบบหักต้นทุนจริงของ "ทุกโมเดลที่ base_url ชี้ไปโดเมนของผู้ให้บริการนั้น" ที่เกิดหลังจากกรอก (ไม่ต้องเลือกชื่อ key เอง)
// แล้วประมาณว่าพอใช้กี่วันจากต้นทุนต่อวัน (ใช้ค่าที่สูงกว่าระหว่าง 3 วันและ 7 วันล่าสุด) และยอดที่ควรเติมให้พอ 7 วัน
// ผู้ให้บริการที่บอกยอดเองได้ (supply.js อ่านทุก 5 นาที เก็บใน key_wallets): ใช้ยอดจริงแทนยอดที่กรอก
import { DAY } from './core.js';
import { getSetting } from './billing.js';
import { providers } from './provider.js';

export const ALERT_DAYS = 3, TOPUP_DAYS = 7, DEF_RATE = 3, REAL_MS = 3600e3; // DEF_RATE: เครดิตต่อ 1 บาท เมื่อยังไม่ได้กรอก
export const hostOf = u => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
export const hostMatch = (h, dom) => !!h && !!dom && (h === dom || h.endsWith('.' + dom));
// โดเมนของบัญชี: ที่กรอกไว้ > ชื่อบัญชีที่รู้จัก > ไม่มี (บัญชีเก่าแบบเลือก key เอง)
export const domainOf = (name, f, P) => (f?.host ? String(f.host).toLowerCase() : P.hosts[name] || null);
export const accountAt = (h, P) => Object.keys(P.hosts).find(k => hostMatch(h, P.hosts[k])) || null; // ชื่อบัญชีจากโดเมน

export async function readFunds(env) { try { return JSON.parse((await getSetting(env, 'key_funds')) || '{}') || {}; } catch { return {}; } }

// ผู้ให้บริการทั้งหมดที่เจอจาก base_url ของโมเดล (ให้แอดมินเลือกตอนเพิ่มบัญชี) + ต้นทุน 7 วัน
export async function providerHosts(env, now = Date.now()) {
  const rows = (await env.DB.prepare('SELECT m.base_url u, COALESCE(SUM(g.cost),0) d7 FROM models m LEFT JOIN usage g ON g.model_id=m.id AND g.created_at>=? GROUP BY m.id').bind(now - 7 * DAY).all()).results;
  const by = new Map(), P = await providers(env);
  for (const r of rows) { const h = hostOf(r.u); if (!h || /^(localhost|127\.|10\.|192\.168\.)/.test(h)) continue; const d = P.hosts[accountAt(h, P)] || h; by.set(d, (by.get(d) || 0) + r.d7); }
  return [...by].map(([host, d7]) => ({ host, name: Object.keys(P.hosts).find(k => P.hosts[k] === host) || null, d7 })).sort((a, b) => b.d7 - a.d7);
}

export async function fundAccounts(env, now = Date.now(), kf = null) {
  kf ||= await readFunds(env); const P = await providers(env);
  const models = (await env.DB.prepare('SELECT id, key_name k, base_url u FROM models').all()).results, out = [], seen = new Set();
  const real = Object.values(await getSetting(env, 'key_wallets').then(v => JSON.parse(v || '{}').w || {}).catch(() => ({}))).filter(w => now - w.at < REAL_MS); // อ่านยอดไม่ได้นานกว่า 1 ชม. = กลับไปใช้ยอดที่กรอก
  const add = async (name, f, dom, ms) => {
    const ids = JSON.stringify(ms.map(m => m.id)), keys = [...new Set(ms.map(m => m.k).filter(Boolean))], w = real.find(x => x.keys.some(k => keys.includes(k))); if (w) seen.add(w);
    const r = await env.DB.prepare(`SELECT COALESCE(SUM(CASE WHEN created_at>?2 THEN cost END),0) after, COALESCE(SUM(CASE WHEN created_at>=?3 THEN cost END),0) d3, COALESCE(SUM(CASE WHEN created_at>=?4 THEN cost END),0) d7
      FROM usage WHERE model_id IN (SELECT value FROM json_each(?1)) AND created_at>=MIN(?2, ?4)`).bind(ids, f.at || 0, now - 3 * DAY, now - 7 * DAY).first();
    const rate = f.rate > 0 ? f.rate : 1, left = w ? w.credits - (w.floor || 0) : (+f.credits || 0) - r.after * rate; // เครดิต (บาท × rate) · floor = ส่วนที่ผู้ให้บริการกันไว้ ใช้ไม่ได้ (supply.js)
    const perDay = Math.max(r.d3 / 3, r.d7 / 7, w?.burn > 0 ? w.burn * 24 : 0); // บาท/วัน · ใช้ค่าที่สูงกว่าเพื่อไม่ให้เตือนช้า
    const days = perDay > 0 ? left / rate / perDay : null;
    const topup = Math.max(0, perDay * TOPUP_DAYS - Math.max(0, left / rate)); // บาทที่ควรเติมให้พอใช้ 7 วัน
    out.push({ name, host: dom, keys, models: ms.length, credits: +f.credits || 0, rate, at: f.at || null, low: f.low ?? null, left, days, perDay, d3: r.d3 / 3, d7: r.d7 / 7, topup, topup_credits: topup * rate, ...(w ? { real_at: w.at, ...(w.floor ? { held: w.floor } : {}) } : {}) });
  };
  for (const [name, f] of Object.entries(kf)) {
    if (!f || typeof f !== 'object') continue;
    const dom = domainOf(name, f, P), legacy = f.keys?.length ? f.keys : [name];
    await add(name, f, dom, dom ? models.filter(m => hostMatch(hostOf(m.u), dom)) : models.filter(m => legacy.includes(m.k)));
  }
  for (const w of real) if (!seen.has(w)) { // อ่านยอดจริงได้ แต่ยังไม่มีใครเพิ่มบัญชีไว้
    const ms = models.filter(m => w.keys.includes(m.k)), h = hostOf(ms[0]?.u); await add(accountAt(h, P) || h || w.keys[0], { rate: DEF_RATE }, h || null, ms);
  }
  return out;
}

// ข้อความเตือน Discord: เหลือต่ำกว่าที่ตั้ง หรือพอใช้ไม่ถึง ~3 วัน (null = ยังไม่ต้องเตือน)
export function fundAlert(a) {
  if (!a.at || a.real_at) return null; // ยอดจริงมีตัวเตือนของมันเองทุก 5 นาที (supply.js)
  const lowHit = a.low != null && a.left <= a.low, soon = a.days != null && a.days < ALERT_DAYS, empty = a.left <= 0;
  if (!lowHit && !soon && !empty) return null;
  const n = v => Math.round(v).toLocaleString('en-US');
  return `🪫 ${a.name}${a.host ? ` (${a.host})` : ''}: เหลือประมาณ ${n(a.left)} เครดิต ≈ ฿${n(a.left / a.rate)} · ใช้ ~฿${n(a.perDay)}/วัน → พอใช้ ~${a.days != null ? Math.max(0, a.days).toFixed(1) : '-'} วัน`
    + `\nควรเติม ฿${n(a.topup)}${a.rate !== 1 ? ` (${n(a.topup_credits)} เครดิต)` : ''} ให้พอ ${TOPUP_DAYS} วัน · เติมแล้วกรอกยอดใหม่ที่ หลังบ้าน → ต้นทุนสด → เครดิตคงเหลือ`;
}
