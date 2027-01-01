// เงินของเราที่ผู้ให้บริการ (API 2.0 เฟส 1 "ไม่ล้ม"): อ่านยอดจริงทุก 5 นาที · รู้ว่าคีย์ไหนใช้เงินก้อนเดียวกัน · เงินหมดแล้วข้ามทั้งก้อนทันที · เตือนก่อนหมด
// สวิตช์ settings.api2_guard = '0' ปิดทั้งหมด: กลับไปข้ามเฉพาะคีย์ที่เพิ่งพัง และเตือนทุกเรื่องทันทีแบบเดิม
import { DAY, limited, sha } from './core.js';
import { notify } from './billing.js';
import { accountAt, DEF_RATE, domainOf, hostMatch, hostOf, TOPUP_DAYS } from './funds.js';
import { lastProviders, NO_PROVIDERS, setProviders } from './provider.js';

const HOUR = 3600e3, HOLD = 120e3, MEMO = 15e3; // HOLD: ไม่มีข้อผิดพลาดใหม่ 2 นาที = ลองก้อนนั้นอีก (เติมเงินแล้วหายเอง ไม่ต้องกดอะไร)
export const EMPTY = 0.1, STALE = 900e3; // ยอดต่ำกว่านี้คำขอเล็กๆ ก็ไม่ผ่าน · ยอดที่อ่านไว้นานกว่า 15 นาทีไม่ใช้ตัดสินว่าหมด
// ยอดที่ใช้ได้จริง = ยอดที่อ่านได้ ลบส่วนที่ผู้ให้บริการกันไว้ (floor · เรียนจากข้อความ 402 ใน learnFloor)
export const usable = w => w.credits - (w.floor || 0);
const parse = v => { try { return JSON.parse(v || '{}') || {}; } catch { return {}; } }, num = v => (Number.isFinite(+v) ? +v : 0), n0 = v => Math.round(v).toLocaleString('en-US');

/** เงินที่ใช้ได้จริงของผู้ให้บริการหลัก (บาท) จากค่าใน settings.key_wallets · null = ไม่รู้ (ยังไม่เคยอ่าน หรืออ่านไว้นานแล้ว) ห้ามใช้ตัดสินว่าหมด */
export const leftThb = (raw, now = Date.now()) => { const w = Object.values(parse(raw).w || {}).filter(x => now - (x.at || 0) < STALE); return w.length ? Math.max(0, ...w.map(usable)) / DEF_RATE : null; };

// ---------- ข้อผิดพลาดแบบไหนคือเงินหมด ----------
// ไม่นับ 400 (คำขอผิด): ต้นทางอาจทวนคำของลูกค้ากลับมาในข้อความ แล้วทั้งก้อนจะถูกข้ามเพราะลูกค้าพิมพ์คำพวกนี้เอง
export const CREDIT_RE = /\bupstream 402\b|insufficient[_ ]?(?:available |account |user_)?(?:credit|balance|funds|quota)|exceeded your current quota|no active subscription|balance is zero|spending limit/i;
export const RESERVED_RE = /while other requests of this account/i; // เงินยังมี แต่คำขออื่นที่กำลังรันจองไว้: รอแล้วผ่าน ไม่ใช่เงินหมด
export const outOfCredit = msg => CREDIT_RE.test(msg || '') && !RESERVED_RE.test(msg || '') && !/\bupstream 400\b/.test(msg || '');
export const CREDIT_SQL = "(e.detail LIKE '%upstream 402%' OR e.detail LIKE '%insufficient%credit%' OR e.detail LIKE '%insufficient%balance%' OR e.detail LIKE '%insufficient%quota%' OR e.detail LIKE '%insufficient%funds%' OR e.detail LIKE '%exceeded your current quota%' OR e.detail LIKE '%no active subscription%' OR e.detail LIKE '%balance is zero%') AND e.detail NOT LIKE '%while other requests%' AND e.detail NOT LIKE '%upstream 400%'";

// ---------- คีย์ไหนใช้เงินก้อนเดียวกัน ----------
// เลขบัญชีจริงที่อ่านได้ > บัญชีที่แอดมินเพิ่มไว้ (หน้าต้นทุนสด) > ผู้ให้บริการเดียวกัน
export function groupMap(rows, kf = {}, W = {}, P = lastProviders()) {
  const out = new Map(), wallets = Object.entries(W.w || {}), accts = Object.entries(kf).filter(([, f]) => f && typeof f === 'object');
  for (const { k, u } of rows) {
    if (!k || out.has(k)) continue;
    const h = hostOf(u), on = ([name, f]) => hostMatch(h, domainOf(name, f, P)), a = accts.find(x => x[1].keys?.includes(k) && (!domainOf(...x, P) || on(x))) || accts.find(on);
    let host = ''; try { host = new URL(u).host; } catch { /* ไม่มี URL */ }
    out.set(k, wallets.find(([, w]) => w.keys?.includes(k))?.[0] || (a ? 'a:' + a[0] : host ? 'd:' + (P.hosts[accountAt(h, P)] || host) : 'k:' + k));
  }
  return out;
}

// ---------- สถานะเงิน (จำ 15 วินาทีต่อ isolate) ----------
const S = new WeakMap(); // แยกตามฐานข้อมูล (เทสต์สร้างฐานใหม่ทุกครั้ง)
const state = env => { let s = S.get(env.DB); if (!s) S.set(env.DB, s = { t: 0, on: true, v: new Set(), hit: new Map(), cap: new Map(), group: new Map(), rows: [], kf: {}, W: {}, P: NO_PROVIDERS }); return s; };
export const supplyStmts = (env, now = Date.now()) => [
  env.DB.prepare("SELECT key, value FROM settings WHERE key IN ('api2_guard','key_funds','key_wallets','providers')"),
  env.DB.prepare('SELECT id, key_name k, base_url u, provider p, active a FROM models'),
  env.DB.prepare(`SELECT DISTINCT m.key_name k FROM events e JOIN models m ON m.id=e.model_id WHERE e.kind='error' AND e.created_at>? AND ${CREDIT_SQL}`).bind(now - HOLD),
];
export function supplySet(env, [set, rows, errs], now = Date.now()) {
  const s = state(env), val = Object.fromEntries(set.map(r => [r.key, r.value])), hit = new Set(errs.map(r => r.k).filter(Boolean));
  Object.assign(s, { t: now, on: val.api2_guard !== '0', rows, kf: parse(val.key_funds), W: parse(val.key_wallets), P: setProviders(env, val.providers, now) }); s.group = groupMap(rows, s.kf, s.W, s.P);
  if (!s.on) { s.hit.clear(); s.cap.clear(); s.v = hit; return s; }
  for (const [k, until] of s.hit) if (until > now) hit.add(k); else s.hit.delete(k);
  for (const [k, until] of s.cap) if (until <= now) s.cap.delete(k);
  const bad = new Set([...hit].map(k => s.group.get(k))), fresh = x => now - (x || 0) < STALE;
  for (const [id, w] of Object.entries(s.W.w || {})) if (fresh(w.at) && usable(w) < EMPTY) bad.add(id);
  s.v = new Set([...hit, ...[...s.group].filter(([, id]) => bad.has(id)).map(([k]) => k), ...(fresh(s.W.at) ? Object.keys(s.W.lim || {}) : []), ...s.cap.keys()]);
  return s;
}
export async function supply(env) {
  const s = state(env); if (Date.now() - s.t < MEMO) return s;
  try { return supplySet(env, (await env.DB.batch(supplyStmts(env))).map(r => r.results)); } catch { s.t = Date.now(); return s; } // ต่างคนต่างอ่าน: ถ้ารอผลของคำขออื่นแล้วคำขอนั้นถูกตัดกลางทาง จะค้างทั้ง isolate
}
export const guardOn = async env => (await supply(env)).on;
export const brokeKeys = async env => (await supply(env)).v; // คีย์ที่ตอนนี้เงินหมด (ทั้งก้อน)
export const brokeModels = async env => { const s = await supply(env); return new Set(s.v.size ? s.rows.filter(r => s.v.has(r.k)).map(r => r.id) : []); };
// ต้นทางเพิ่งบอกว่าเงินหมด: จำทันที คำขอนี้และคำขออื่นไม่ต้องไล่ล้มทีละคีย์ในเงินก้อนเดียวกัน
// own: คีย์นี้ชนเพดานที่ตั้งไว้ของมันเอง (เงินในบัญชียังมี) คีย์อื่นในก้อนเดียวกันยังใช้ได้
export function noteBroke(env, key, own = false) {
  const s = state(env); if (!s.on || !key) return;
  (own ? s.cap : s.hit).set(key, Date.now() + HOLD); s.v.add(key); const id = !own && s.group.get(key); if (id) for (const [k, g] of s.group) if (g === id) s.v.add(k);
}
// ยังมีเงินก้อนอื่นที่ตอบข้อความได้ไหม · ไม่มี = ไม่ต้องเสียเวลาหาตัวสำรอง
export const canReroute = async env => { const s = await supply(env); return !s.on || !s.v.size || s.rows.some(r => r.a && !['image', 'embedding'].includes(r.p) && env[r.k] && !s.v.has(r.k)); };

// สำหรับที่ที่บอกลูกค้า (หน้าสถานะ ท้ายเว็บ หน้าบัญชี แชต): โมเดลที่เงินก้อนของมันไม่พอ · 'backup' = มีก้อนอื่นตอบแทน · 'paused' = ไม่พอแม้คำขอเล็ก หรือคีย์ชนเพดาน
// 'part' = เหลือเศษ: ผู้ให้บริการดูราคาทีละคำขอ (เคสจริง: เหลือ 0.13 เครดิต โมเดลเล็กยังตอบข้อความสั้นได้ แต่งานเขียนโค้ดไม่ผ่านสักคำขอ)
// นับก้อนที่เหลือแค่เศษด้วย (told 0 จากการอ่านยอดล่าสุด): ตอนเงินหมดไม่มีคำขอไปถึงผู้ให้บริการ จึงไม่มีข้อผิดพลาดให้นับ และเดิมหน้าสถานะขึ้นว่าปกติทั้งที่ตอบไม่ได้สักตัว
export async function dryModels(env, now = Date.now()) {
  const s = await supply(env); if (!s.on) return new Map();
  const side = r => ['image', 'embedding'].includes(r.p), capped = k => s.cap.has(k) || !!s.W.lim?.[k], wallet = k => { const w = s.W.w?.[s.group.get(k)]; return w && now - (w.at || 0) < STALE ? w : null; };
  const dry = new Set([...s.v, ...[...s.group.keys()].filter(k => wallet(k)?.told === 0)]), other = dry.size && s.rows.some(r => r.a && !side(r) && env[r.k] && !dry.has(r.k));
  return new Map(s.rows.filter(r => dry.has(r.k)).map(r => [r.id, other && !side(r) ? 'backup' : !capped(r.k) && usable(wallet(r.k) || {}) >= EMPTY ? 'part' : 'paused']));
}

// ---------- เตือนแอดมิน ----------
const acctOf = (s, id) => { const keys = [...s.group].filter(([, g]) => g === id).map(([k]) => k), u = s.rows.find(r => keys.includes(r.k))?.u, h = hostOf(u); const a = Object.entries(s.kf).find(([name, f]) => f && typeof f === 'object' && (hostMatch(h, domainOf(name, f, s.P)) || f.keys?.some(k => keys.includes(k)))); return { name: a?.[0] || accountAt(h, s.P) || h || keys[0] || id.slice(2), rate: a?.[1].rate > 0 ? +a[1].rate : DEF_RATE, models: s.rows.filter(r => r.a && keys.includes(r.k)).length }; };
const outText = (a, why = '') => `💳 เครดิต ${a.name} หมดหรือไม่พอแล้ว${a.models ? ` · โมเดล ${a.models} ตัวใช้เงินก้อนนี้ ลูกค้าเห็นว่าใช้ไม่ได้ชั่วคราวและไม่ถูกคิดเงิน` : ''} · เติมแล้วกลับมาใช้ได้เอง${why ? '\n' + why : ''}`;
// เคสจริง: หน้าผู้ให้บริการยังโชว์ว่ามีเครดิต แต่ทุกคำขอถูกปฏิเสธว่าใช้ได้เหลือเศษเดียว เพราะเขากันยอดส่วนหนึ่งไว้ · เดิมเราคิดว่ายังเหลืออีกหลายชั่วโมงแล้วเตือนช้า
// คำขออื่นที่กำลังรันจองเงินไว้ด้วย และยอดที่อ่านไว้เก่าได้ถึง 5 นาที ทำให้ค่าที่คำนวณได้สูงเกินจริงเสมอ จึงเก็บค่าต่ำสุดที่เคยเห็น
// "ยอดเป็น 0" ไม่ใช่เรื่องคำขออื่นจองไว้ จึงเชื่อทันทีแม้ยอดในบัญชีจะยังโชว์ (เคสจริง: บัญชีโชว์มากกว่าส่วนที่กันไว้เดิม ทุกคำขอถูกปฏิเสธ แต่หน้าสถานะขึ้นว่าปกติ) · dry จำค่าเดิมไว้คืนเมื่อมีคำขอผ่านอีก (pollWallets)
const ZERO_RE = /balance is (?:\$?0(?:\.0+)?(?![\d.]*\d)|zero)/i;
async function learnFloor(env, s, id, detail, now = Date.now()) {
  const w = s.W.w?.[id], zero = ZERO_RE.test(detail), free = zero ? 0 : /\$([\d.]+) available\b/i.exec(detail)?.[1]; if (!w || free == null || !(now - w.at < STALE)) return;
  const f = Math.max(0, +(w.credits - free).toFixed(2)), floor = f < 1 ? 0 : f, raise = zero && w.floor != null && w.floor < floor; if (w.floor != null && w.floor <= floor && !raise) return;
  if (zero && floor) w.dry = { at: now, was: w.dry ? w.dry.was : w.floor ?? null }; w.floor = floor;
  await env.DB.prepare("UPDATE settings SET value=json_set(value,?1,?2,?3,json(?4)) WHERE key='key_wallets'").bind(`$.w."${id}".floor`, floor, `$.w."${id}".dry`, JSON.stringify(w.dry ?? null)).run().catch(() => {}); s.t = 0;
}
const heldText = w => (w?.floor ? `บัญชีโชว์ ${n0(w.credits)} เครดิต แต่ใช้ได้แค่ ${n0(Math.max(0, usable(w)))} (ผู้ให้บริการกันไว้ ${n0(w.floor)})` : '');
const outOnce = async (env, s, id, why) => { if (await limited(env, 'supply:credit:' + id, 1, 6 * HOUR)) return false; await notify(env, outText(acctOf(s, id), why)); return true; };
// เรียกจาก event('error'): เงินหมดเตือนทันที ครั้งเดียวต่อเงินหนึ่งก้อน (เดิมเตือนทีละโมเดล) · คีย์หาย/ผิด/ช่องถูกปิดเตือนต่อโมเดลทุก 6 ชม. · ที่เหลือรวมในสรุป 8 โมงเช้า
export async function errorAlert(env, mid, detail, issue) {
  if (!issue || RESERVED_RE.test(detail) || /\bupstream 400\b/.test(detail) || (issue.type === 'credit' && !outOfCredit(detail))) return false;
  const m = mid ? await env.DB.prepare('SELECT name, key_name k FROM models WHERE id=?').bind(mid).first().catch(() => null) : null;
  if (issue.type === 'credit') { const s = await supply(env), id = s.group.get(m?.k) || 'k:' + (m?.k || 'รูปภาพ'); await learnFloor(env, s, id, detail); return outOnce(env, s, id, heldText(s.W.w?.[id]) || detail.slice(0, 160)); }
  if (await limited(env, `supply:${mid ?? 0}:${issue.type}`, 1, 6 * HOUR)) return false;
  await notify(env, `⚠️ Kyber: ${m ? `${m.name} (#${mid})` : 'โมเดล #' + (mid ?? '-')} ตอบไม่ได้\n${issue.hint}\n${detail.slice(0, 300)}`); return true;
}

// ---------- ยอดจริง (งานทุก 5 นาที) ----------
// อ่านด้วยคีย์ที่ใช้เรียกโมเดลอยู่แล้ว · เก็บแค่ยอดกับรหัสย่อของบัญชี ไม่เก็บชื่อหรืออีเมลบัญชี · อ่านไม่ได้ = คงค่าเดิม
export async function pollWallets(env, now = Date.now()) {
  const s = await supply(env), P = s.P; if (!s.on || !P.api) return null;
  const keys = [...new Set(s.rows.filter(r => r.a && hostMatch(hostOf(r.u), P.hosts[P.main]) && String(env[r.k] || '').startsWith(P.key || '\0')).map(r => r.k))]; if (!keys.length) return null;
  const got = new Map(await Promise.all(keys.map(async k => [k, await fetch(P.api + '/v1/me', { headers: { authorization: 'Bearer ' + env[k], accept: 'application/json' }, signal: AbortSignal.timeout(8000) }).then(r => (r.ok ? r.json() : null)).then(j => (j?.user && j.credit_usd != null && Number.isFinite(+j.credit_usd) ? j : null)).catch(() => null)])));
  if (![...got.values()].some(Boolean)) return null;
  const was = s.W.w || {}, w = {}, lim = {};
  for (const [k, j] of got) {
    if (!j) { if (s.W.lim?.[k]) lim[k] = 1; continue; }
    const id = 'w:' + (await sha('kw:' + (j.user.id ?? j.user.email ?? ''))).slice(0, 8), free = j.daily_free_credit?.enabled ? num(j.daily_free_credit.remaining_usd) : 0;
    const credits = +(num(j.credit_usd) + free).toFixed(4), floor = was[id]?.floor > credits + .05 ? null : was[id]?.floor; // ยอดลงไปต่ำกว่าส่วนที่เคยกันไว้ = เขาไม่ได้กันแล้ว
    (w[id] ||= { keys: [], credits, at: now, told: floor === null ? 3 : was[id]?.told ?? 3, ...(floor != null ? { floor, ...(was[id].dry && { dry: was[id].dry }) } : {}) }).keys.push(k);
    if (j.key && (j.key.active === false || (j.key.limit_usd > 0 && num(j.key.limit_used_usd) >= +j.key.limit_usd))) lim[k] = 1; // คีย์นี้ชนเพดานที่ตั้งไว้เอง (เงินในบัญชียังมี)
  }
  for (const [id, x] of Object.entries(was)) { const miss = x.keys.filter(k => got.has(k) && !got.get(k)); if (miss.length) (w[id] ||= { ...x, keys: [] }).keys.push(...miss); }
  const use = new Map((await env.DB.prepare('SELECT m.key_name k, SUM(CASE WHEN g.created_at>=?1 THEN g.cost ELSE 0 END) h6, SUM(g.cost) h24, MAX(CASE WHEN g.tokens_out>0 THEN g.created_at END) last FROM usage g JOIN models m ON m.id=g.model_id WHERE g.created_at>=?2 GROUP BY 1').bind(now - 6 * HOUR, now - DAY).all()).results.map(r => [r.k, r]));
  // คลิปและรูปของแพลนวิดีโอใช้เงินก้อนเดียวกันแต่ไม่มีแถวใน usage: ไม่นับแล้วจะเตือนช้า
  const film = await env.DB.prepare("SELECT SUM(CASE WHEN created_at>=?1 THEN cost ELSE 0 END) h6, SUM(cost) h24 FROM videos WHERE src IS NOT NULL AND status='done' AND created_at>=?2").bind(now - 6 * HOUR, now - DAY).first().catch(() => null);
  s.W = { at: now, w, lim }; s.group = groupMap(s.rows, s.kf, s.W, s.P);
  for (const [id, x] of Object.entries(w)) {
    if (x.at !== now) continue;
    if (x.dry && x.keys.some(k => use.get(k)?.last > x.dry.at)) { if (x.dry.was != null) x.floor = x.dry.was; else delete x.floor; delete x.dry; } // มีคำขอผ่านหลังจากที่เขาบอกว่ายอดเป็น 0: ส่วนที่กันไว้กลับไปเท่าที่รู้เดิม
    const a = acctOf(s, id), sum = f => x.keys.reduce((t, k) => t + (use.get(k)?.[f] || 0), film?.[f] || 0), burn = Math.max(sum('h6') / 6, sum('h24') / 24), left = Math.max(0, usable(x)) / a.rate, h = burn > 0 ? left / burn : null; // บาทต่อชั่วโมง: ใช้ค่าที่สูงกว่า ไม่ให้เตือนช้า
    x.burn = +burn.toFixed(3); x.hours = h == null ? null : +h.toFixed(1);
    const lvl = usable(x) < EMPTY || (h != null && h < .1) ? 0 : h != null && h <= 3 ? 1 : h != null && h <= 24 ? 2 : 3, up = usable(x) > (was[id] ? was[id].credits - (x.floor || 0) : Infinity) * 1.2 + 1; // เติมเงินแล้ว (หรือใช้น้อยลงจนพอเกิน 2 วัน): เริ่มเตือนรอบใหม่ได้
    if (lvl > x.told && (up || h == null || h > 48)) x.told = lvl;
    if (lvl < x.told) {
      x.told = lvl; const need = Math.max(0, burn * 24 * TOPUP_DAYS - left);
      if (!lvl) await outOnce(env, s, id, heldText(x));
      else await notify(env, `${lvl === 1 ? '🔴' : '🪫'} เครดิต ${a.name} เหลือใช้ได้อีกราว ${h < 10 ? h.toFixed(1) : Math.round(h)} ชั่วโมง (${n0(usable(x))} เครดิต${x.floor ? ` ไม่นับ ${n0(x.floor)} ที่ผู้ให้บริการกันไว้` : ''} ≈ ฿${n0(left)} · ใช้ราว ฿${burn.toFixed(1)}/ชม.) · หมดแล้วโมเดล ${a.models} ตัวจะตอบไม่ได้พร้อมกัน · เติม ฿${n0(need)} จะพอ ${TOPUP_DAYS} วัน`);
    }
  }
  for (const k of Object.keys(lim)) if (got.get(k) && !await limited(env, 'supply:cap:' + k, 1, 6 * HOUR)) await notify(env, `🔑 คีย์ ${k} ใช้ครบเพดานที่ตั้งไว้ในหน้าผู้ให้บริการ (หรือถูกปิด) โมเดลที่ใช้คีย์นี้ตอบไม่ได้ · เพิ่มเพดานของคีย์ที่หน้าผู้ให้บริการ`);
  await env.DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('key_wallets',?)").bind(JSON.stringify(s.W)).run(); s.t = 0;
  return s.W;
}
// AI ล่มทั้งระบบ: 10 นาทีล่าสุดล้มเกินครึ่งและล้มอย่างน้อย 10 ครั้ง (ไม่นับเงินหมด เพราะเตือนแยกแล้ว และไม่นับคำขอที่ลูกค้าส่งผิด) · เตือนไม่เกินทุก 2 ชม.
export async function outageCheck(env, now = Date.now()) {
  if (!await guardOn(env)) return false;
  const r = await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM events e WHERE e.kind='error' AND e.created_at>?1 AND e.model_id IS NOT NULL AND e.detail NOT LIKE '%upstream 400%' AND e.detail NOT LIKE '%ตัดคำตอบ%' AND NOT (${CREDIT_SQL})) bad, (SELECT COUNT(*) FROM usage WHERE created_at>?1 AND tokens_out>0) ok`).bind(now - 600e3).first();
  if (r.bad < 10 || r.ok >= r.bad || await limited(env, 'supply:outage', 1, 2 * HOUR)) return false;
  await notify(env, `🛑 AI ตอบลูกค้าไม่ได้เกินครึ่งใน 10 นาทีที่ผ่านมา: ล้ม ${r.bad} ครั้ง สำเร็จ ${r.ok} ครั้ง · ดูว่าโมเดลไหนที่ หลังบ้าน › API`); return true;
}
// ---------- เครดิตค้นเว็บ (Tavily) ----------
// อ่านยอดชั่วโมงละครั้ง เก็บใน settings.search_credit · เตือนเมื่อเหลือ 20% และ 5% (ตอนหมด searchFail ใน ai.js เตือนเอง) · เครดิตของแพลนเริ่มใหม่ทุกวันที่ 1
// คีย์กับแพลนมีเพดานคนละตัว: ตัวที่เหลือน้อยกว่าคือยอดที่ใช้ได้จริง
export async function pollSearch(env, now = Date.now()) {
  if (!env.TAVILY_KEY || await limited(env, 'supply:search', 1, HOUR - 60e3)) return null;
  const j = await fetch('https://api.tavily.com/usage', { headers: { authorization: 'Bearer ' + env.TAVILY_KEY }, signal: AbortSignal.timeout(8000) }).then(r => (r.ok ? r.json() : null)).catch(() => null), a = j?.account || {}, k = j?.key || {};
  const c = [...(a.plan_limit > 0 ? [{ by: 'plan', used: num(a.plan_usage) + num(a.paygo_usage), max: num(a.plan_limit) + num(a.paygo_limit) }] : []), ...(k.limit > 0 ? [{ by: 'key', used: num(k.usage), max: num(k.limit) }] : [])].sort((x, y) => (x.max - x.used) - (y.max - y.used))[0]; if (!c) return null;
  const was = parse((await env.DB.prepare("SELECT value FROM settings WHERE key='search_credit'").first())?.value), left = Math.max(0, c.max - c.used), lvl = left <= c.max * .05 ? 1 : left <= c.max * .2 ? 2 : 3, told = lvl === 3 ? 3 : was.told ?? 3;
  const v = { at: now, ...c, left, told: Math.min(told, lvl) }; await env.DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('search_credit',?)").bind(JSON.stringify(v)).run();
  if (lvl < told) await notify(env, `🔎 เครดิตค้นเว็บ${env.SEARCHIDX ? 'ทางสำรอง' : ''} (Tavily) เหลือ ${n0(left)} จาก ${n0(c.max)} ${c.by === 'key' ? 'ตามเพดานที่ตั้งไว้ที่คีย์' : 'ของเดือนนี้'} · ${env.SEARCHIDX ? 'เป็นแค่ทางสำรอง หมดแล้วการค้นยังใช้คลังของเราได้ตามปกติ' : 'หมดแล้ว AI ค้นเว็บให้ลูกค้าไม่ได้จนถึงวันที่ 1 หรือจนกว่าจะเพิ่มเครดิต'}`);
  return v;
}
export const supplyTick = async env => { for (const f of [pollWallets, outageCheck, pollSearch]) await f(env).catch(e => console.log('supply ' + f.name, e.message)); };

// ---------- เรื่องไม่ด่วน: รวมเป็นข้อความเดียวต่อวัน ----------
export async function notifyLater(env, text) {
  if (!await guardOn(env)) return notify(env, text);
  await env.DB.prepare("INSERT INTO events (kind,detail,created_at) VALUES ('later',?,?)").bind(text.replace(/@[\w.-]+/g, '@…').slice(0, 1500), Date.now()).run();
}
// ต่อท้ายสรุป 8 โมงเช้า · อ่านเต็มทุกเรื่องที่ หลังบ้าน › ระบบ › เรื่องไม่ด่วน
export async function laterDigest(env, now = Date.now()) {
  if (!await guardOn(env)) return { n: 0, text: '' };
  const [errs, later, crash] = (await env.DB.batch([env.DB.prepare("SELECT COALESCE(m.name,'ระบบ') name, COUNT(*) n FROM events e LEFT JOIN models m ON m.id=e.model_id WHERE e.kind='error' AND e.created_at>? GROUP BY e.model_id ORDER BY n DESC LIMIT 5").bind(now - DAY),
    env.DB.prepare("SELECT detail, MAX(created_at) t FROM events WHERE kind='later' AND created_at>? GROUP BY detail ORDER BY t DESC LIMIT 60").bind(now - DAY),
    env.DB.prepare("SELECT COUNT(*) n FROM events WHERE kind='crash' AND created_at>?").bind(now - DAY)])).map(r => r.results);
  const list = later.slice(0, 12).map(r => '• ' + r.detail.split('\n')[0].slice(0, 160));
  if (errs.length) list.unshift('• โมเดลที่ตอบไม่ได้บ่อยสุด 24 ชม.: ' + errs.map(e => `${e.name} ${e.n} ครั้ง`).join(' · '));
  const broke = crash[0]?.n || 0; if (broke) list.unshift(`• เซิร์ฟเวอร์สะดุด ${broke} ครั้งใน 24 ชม. (หลังบ้าน › ระบบ › เหตุการณ์ ชนิด crash)`);
  return { n: later.length + (errs.length ? 1 : 0) + (broke ? 1 : 0), text: list.join('\n') + (later.length > 12 ? `\n• อีก ${later.length - 12} เรื่อง` : '') };
}
