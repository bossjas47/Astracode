// ช่วยลูกค้า /v1 ไม่ให้สะดุด: ข้อความลิมิต/Wallet ที่บอกเวลาและลิงก์จ่ายเงิน · เตือนก่อนเต็ม · ชื่อโมเดลเก่า/พิมพ์ผิด · โมเดลใกล้เคียงเมื่อล่ม
import { LOW_PCT, WEEK, H4, BKK, DAY, HALF_PCT, PERIOD, flat, freeCap, isFreeModel, limited, limMult, usageStatus } from './core.js';
import { getSetting, isMember, mail, mailBox, memberPrice, priceOf, ref12Conf, ref12Price, siteUrl, walletPrice } from './billing.js';
import { isClaudeEco } from './credits.js';
import { brokeKeys, isUncenAny, modelDown, nameIs } from './ai.js';

export const TOPUP_AMT = 100, WALLET_LOW = 20;
export const topupUrl = (env, amt = TOPUP_AMT) => `${siteUrl(env)}/topup?amt=${amt}`;

// ---------- เวลา ----------
const EN_M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
// เวลารีเซ็ตเป็นข้อความ [อังกฤษ, ไทย] เช่น "in 2h 14m (16:40 Bangkok time)" · ไม่รู้เวลา = null
export function whenText(at, now = Date.now()) {
  if (!(at > now)) return null;
  const m = Math.max(1, Math.round((at - now) / 60e3)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60, t = new Date(at + BKK), clock = t.toISOString().slice(11, 16);
  const far = d > 0 || t.toISOString().slice(0, 10) !== new Date(now + BKK).toISOString().slice(0, 10); // คนละวัน: บอกวันที่ด้วย
  const pick = (a, b, c) => d ? [a, h && b] : h ? [b, mm && c] : [c];
  return [`in ${pick(d + 'd', h + 'h', mm + 'm').filter(Boolean).join(' ')} (${far ? `${t.getUTCDate()} ${EN_M[t.getUTCMonth()]} ` : ''}${clock} Bangkok time)`,
    `ใน ${pick(d + ' วัน', h + ' ชม.', mm + ' นาที').filter(Boolean).join(' ')} (${far ? `${t.getUTCDate()} ${TH_M[t.getUTCMonth()]} ` : ''}${clock} น.)`];
}
const dateText = at => { const t = new Date(at + BKK); return [`${t.getUTCDate()} ${EN_M[t.getUTCMonth()]}`, `${t.getUTCDate()} ${TH_M[t.getUTCMonth()]}`]; };
export const bkkMidnight = (now = Date.now()) => (Math.floor((now + BKK) / DAY) + 1) * DAY - BKK;
export const nextMonth = (now = Date.now()) => { const t = new Date(now + BKK); return Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1) - BKK; };

// ---------- ข้อความเมื่อถูกปฏิเสธเพราะลิมิต/เงิน ----------
// head = [อังกฤษ, ไทย] ประโยคแรก (แอปเดสก์ท็อปจับคำจากประโยคนี้ ห้ามเปลี่ยน) · ต่อท้ายด้วยเวลารีเซ็ต โมเดลฟรีที่ยังใช้ได้ และลิงก์
// promo = ข้อความสั้นที่ Codex แสดงต่อจาก "You've hit your usage limit." (header รับเฉพาะ ASCII)
// round = รอบที่เต็ม (week | h4): บอกว่าเต็มแค่รอบนี้ ยอดทั้งเดือนยังเหลือ
const ROUND_NOTE = { h4: ['This is the 4-hour window. The rest of your monthly limit opens again after it.', 'เต็มเฉพาะรอบ 4 ชม. ยอดของเดือนยังเหลือ'], week: ['This is the weekly window. The rest of your monthly limit opens again after it.', 'เต็มเฉพาะรอบสัปดาห์ ยอดของเดือนยังเหลือ'] };
export function quotaText(env, { head, reset, link = 'topup', amt = TOPUP_AMT, balance = 0, free = [], action, round }) {
  const w = whenText(reset), site = siteUrl(env), url = link === 'topup' ? (balance >= 1 ? `${site}/topup` : topupUrl(env, amt)) : link ? site + link : null;
  const act = action || (link !== 'topup' ? null : balance >= 1 ? [`Turn on your credit (THB ${balance.toFixed(2)} left) to keep going now`, `เปิดใช้เครดิตที่มีอยู่ (฿${balance.toFixed(2)}) แล้วใช้ต่อได้ทันที`] : ['Top up with a QR code to keep going now', 'สแกน QR เติมเงินแล้วใช้ต่อได้ทันที']);
  const parts = i => [head[i], ROUND_NOTE[round]?.[i], w && (i ? `รีเซ็ต${w[1]}` : `Resets ${w[0]}.`), free.length && (i ? `โมเดลฟรีในแพลนที่ยังใช้ได้: ${free.join(', ')}` : `Still free on your plan: ${free.join(', ')}.`), act && url && `${act[i]}: ${url}`].filter(Boolean).join(i ? ' · ' : ' ');
  const promo = [free.length && `${free[0]} is still free on your plan.`, act && url && `${act[0].replace(/ now$/, '')} at ${url}`].filter(Boolean).join(' ').replace(/[^\x20-\x7e]/g, '');
  return { en: parts(0), th: parts(1), url, promo, resets_at: reset > Date.now() ? Math.ceil(reset / 1000) : null };
}
// โมเดลฟรีของแพลนที่วันนี้ยังไม่ครบโควตา (บอกเป็นทางเลือกตอนลิมิตเต็ม)
export async function freeLeft(env, uid, plan, models, skip) {
  const c = models.filter(m => m.id !== skip && isFreeModel(plan, m.id)).slice(0, 5); if (!c.length) return [];
  const used = new Map((await env.DB.prepare(`SELECT model_id id, COUNT(*) n FROM usage WHERE user_id=? AND created_at>? AND units<=1e-9 AND model_id IN (${c.map(() => '?').join(',')}) GROUP BY model_id`).bind(uid, Date.now() - DAY, ...c.map(m => m.id)).all().catch(() => ({ results: [] }))).results.map(r => [r.id, r.n]));
  return c.filter(m => (used.get(m.id) || 0) < freeCap(plan)).slice(0, 2);
}

// ---------- Codex: แสดงเฉพาะ usage_limit_reached + x-codex-promo-message (แบบอื่นขึ้นข้อความกลางๆ หรือลองซ้ำ 5 รอบ) ----------
export const isCodex = req => /codex/i.test(req.headers.get('user-agent') || '') || /^codex/i.test(req.headers.get('originator') || '');
export const codexLimit = (q, headers = {}) => new Response(JSON.stringify({ error: { type: 'usage_limit_reached', message: q.en, message_th: q.th, ...(q.resets_at ? { resets_at: q.resets_at } : {}) } }), { status: 429, headers: { 'content-type': 'application/json', ...headers, ...(q.promo ? { 'x-codex-promo-message': q.promo } : {}) } });
// % ที่ใช้ไปของแพลน: Codex เตือนเองเมื่อเหลือน้อยกว่า 25% · ตั้งแต่ 90% ไม่ส่ง เพราะ Codex จะชวนสลับไปโมเดลของ OpenAI ที่ Kyber ไม่มี
// แพลนที่มีรอบ 4 ชม./รอบสัปดาห์: ส่งรอบที่ใกล้เต็มที่สุด
export function codexUsage(st) {
  const [pct, reset, ms] = [[st?.pctWeek, st?.resetWeek, PERIOD], [st?.pct7d, st?.reset7d, WEEK], [st?.pct4h, st?.reset4h, H4]].filter(r => r[0] > 0 && r[1]).sort((a, b) => b[0] - a[0])[0] || [];
  return pct < 90 ? { 'x-codex-primary-used-percent': String(pct), 'x-codex-primary-window-minutes': String(ms / 60e3), 'x-codex-primary-reset-at': String(Math.ceil(reset / 1000)) } : {};
}

// ---------- เตือนก่อนเต็ม ----------
// ครั้งเดียวต่อระดับต่อรอบ (ตาราง rate) · จำใน isolate ด้วย คำขอถัดไปไม่ต้องเขียน D1 ซ้ำ · ดูจาก "ถึงระดับแล้ว" ไม่ใช่ "เพิ่งข้าม" เพราะคำขอพร้อมกันอาจข้ามเส้นโดยไม่มีคำขอไหนเห็น
const told = new WeakMap();
async function once(env, key, ms) {
  let s = told.get(env.DB); if (!s) told.set(env.DB, s = new Set());
  if (s.has(key)) return false; if (s.size > 5000) s.clear(); s.add(key);
  return !(await limited(env, key, 1, ms));
}
async function tell(env, k, title, body, btn, url, email = true, two = null) { // two = { en, th } [หัวข้อ, ข้อความ] ให้แอปมือถือรุ่นใหม่เลือกตามภาษาของเครื่อง
  const { sendPush } = await import('./push.js');
  await Promise.allSettled([sendPush(env, k.id, { title, body, url, kind: 'limit', ...two }), email && mail(env, k.email, 'Kyber: ' + title, mailBox(title, body, btn, siteUrl(env) + url))]);
}
const level = p => p >= 100 ? 100 : p >= LOW_PCT ? LOW_PCT : 0, monthLevel = p => level(p) || (p >= HALF_PCT ? HALF_PCT : 0); // ครึ่งทางเตือนเฉพาะลิมิตเดือน
const limKey = (uid, plan, w, l, reset) => `apilim:${uid}:${plan?.id || 0}:${plan?._sub?.sid ?? plan?._sub?.id ?? 0}:${w}:${l}:${Math.round((reset || 0) / 60e3)}`;
/** เวลาที่เตือนครึ่งทางของรอบนี้ไปแล้ว (ยังไม่เตือน = null) ให้กระดิ่งโชว์เวลาเดิมทุกครั้ง ไม่กลับมาเป็นของใหม่ทุกวัน */
export async function halfToldAt(env, uid, plan, st) { const r = await env.DB.prepare('SELECT reset FROM rate WHERE key=?').bind(limKey(uid, plan, 'wk', HALF_PCT, st.resetWeek)).first(); return r ? r.reset - PERIOD : null; }

// ---------- ลิมิตหมดไปกับอะไร ----------
// โมเดลไหนใช้ไปเท่าไรในรอบนี้ · ใช้ต่อแบบนี้จะเต็มเมื่อไร · โมเดลในแพลนที่ทำงานทั่วไปแทนได้และใช้ลิมิตน้อยกว่า
// ที่เดียวที่คิดเรื่องนี้: แจ้งเตือน กระดิ่ง หน้าบัญชี และแถบในแชตใช้ผลเดียวกัน
// ตัวที่แนะนำ เรียงตามที่ควรลองก่อน (ชื่อเดิมใน aka ก็นับ) · โมเดลปกติแนะนำโมเดลปกติเท่านั้น Uncen แนะนำ Uncen เท่านั้น
const LIGHT = ['ChatGPT 6.2 Sol', 'DeepSeek 4.1 Flash'], LIGHT_UNCEN = ['DeepSeek Uncen Pro', 'DeepSeek Uncen 1214'];
const TIP_COLS = 'm.id,m.name,m.aka,m.api_model,m.provider,m.key_name,m.bill,m.req_cost,m.cost_in,m.cost_out,m.cost_cache,m.use_mult,m.promo_pct,m.promo_mult,m.promo_start,m.promo_end';
const workUnits = (m, w) => (flat(m) ? w.n * m.req_cost : (w.tin * (m.cost_in || 0) + w.tc * (m.cost_cache ?? m.cost_in ?? 0) + w.tout * (m.cost_out || 0)) / 1e6) * limMult(m); // งานชุดเดิมของลูกค้าคนนี้ ถ้าใช้โมเดล m จะหักลิมิตเท่าไร
export async function limitTip(env, u, plan, st, now = Date.now()) {
  if (!(plan?.limit_week > 0) || !(st?.resetWeek > now)) return null;
  const start = st.resetWeek - PERIOD, sub = plan._sub ? plan._sub.sid ?? plan._sub.id : null, share = v => Math.round(v / plan.limit_week * 1000) / 10;
  const rows = (await env.DB.prepare(`SELECT ${TIP_COLS}, x.* FROM (SELECT model_id mid, SUM(CASE WHEN src='api' THEN 1 ELSE 3 END) n, SUM(units) used, SUM(CASE WHEN created_at>=?3 THEN units ELSE 0 END) lately, SUM(tokens_in) tin, SUM(tokens_out) tout, SUM(tokens_cache) tc
    FROM usage WHERE user_id=?1 AND created_at>=?2 AND units>0${sub ? ' AND sub_id=?4' : ''} GROUP BY model_id) x LEFT JOIN models m ON m.id=x.mid ORDER BY x.used DESC`).bind(u.id, start, now - DAY, ...(sub ? [sub] : [])).all()).results; // แชต 1 แถว = 1 คำตอบ ซึ่งเรียกโมเดลราว 3 รอบ · API 1 แถว = 1 คำขอ
  // วันที่จะเต็ม: ดูอัตราเฉลี่ยทั้งรอบกับ 24 ชม. ล่าสุด ใช้ตัวที่เร็วกว่า · สิ้นรอบ = วันรีเซ็ตหรือวันแพลนหมด อันไหนมาก่อน
  const ends = +(plan._team?.expires || plan._sub?.expires_at || u.plan_expires) || 0, end = ends > now ? Math.min(ends, st.resetWeek) : st.resetWeek, pct = +st.pctWeek || 0;
  const rate = Math.max(pct / Math.max(now - start, 36e5), rows.reduce((a, r) => a + r.lately, 0) / plan.limit_week * 100 / DAY), full = rate > 0 ? now + Math.max(0, 100 - pct) / rate : Infinity;
  const tip = { pct, end, full: full < end - DAY / 2 ? Math.round(full) : null, models: rows.slice(0, 5).map(r => ({ id: r.mid, name: r.name || '', pct: share(r.used) })).filter(r => r.name && r.pct > 0) }, main = rows[0];
  if (pct >= HALF_PCT && main?.name && !plan.count_req && !['image', 'embedding'].includes(main.provider)) {
    const un = isUncenAny(main), ids = [...new Set([].concat(plan._planIds?.length ? plan._planIds : plan.id))], had = workUnits(main, main);
    const can = (await env.DB.prepare(`SELECT DISTINCT ${TIP_COLS} FROM plan_models pm JOIN models m ON m.id=pm.model_id WHERE pm.plan_id IN (${ids.map(() => '?').join(',')}) AND m.active=1`).bind(...ids).all()).results.filter(m => env[m.key_name] && m.id !== main.id && isUncenAny(m) === un);
    for (const n of un ? LIGHT_UNCEN : LIGHT) { const m = can.find(x => nameIs(x, n)), c = m ? workUnits(m, main) : 0; if (c > 0 && had / c >= 2) { tip.alt = { id: m.id, name: m.name, part: Math.min(99, Math.floor(had / c)) }; break; } } // น้อยกว่าไม่ถึงครึ่ง = ไม่คุ้มที่จะชวนเปลี่ยน
  }
  return { ...tip, say: tipText(tip, now) };
}
// ข้อความ [อังกฤษ, ไทย]: title · pace (จะเต็มเมื่อไร) · part (ใช้ลิมิตกี่ส่วนของตัวเดิม) · advice
export function tipText(t, now = Date.now()) {
  const p = Math.floor(t.pct), h = t.full && t.full - now < DAY ? Math.max(1, Math.round((t.full - now) / 36e5)) : 0, f = t.full ? dateText(t.full) : [], e = dateText(t.end), top = t.models[0]?.name, part = !t.alt ? null : t.alt.part < 3 ? ['about half the limit', 'ใช้ลิมิตราวครึ่งเดียว'] : [`about 1/${t.alt.part} of the limit`, `ใช้ลิมิตราว 1 ใน ${t.alt.part}`];
  return { title: [`${p}% of your plan limit used`, `ใช้ลิมิตแพลนไป ${p}% แล้ว`],
    pace: t.full ? [`At this pace it runs out ${h ? `in about ${h} hour${h > 1 ? 's' : ''}` : `around ${f[0]}`}`, `ถ้าใช้ต่อแบบนี้จะเต็ม${h ? `ในราว ${h} ชั่วโมง` : `ราว ${f[1]}`}`] : [`At this pace it lasts until ${e[0]}`, `ถ้าใช้ต่อแบบนี้ พอใช้ถึง ${e[1]}`],
    part, advice: !top ? null : part ? [`${top} used the most. For everyday work, ${t.alt.name} uses ${part[0]}`, `${top} ใช้ไปมากที่สุด งานทั่วไปลองใช้ ${t.alt.name} แทน ${part[1]}`] : [`${top} used the most`, `${top} ใช้ไปมากที่สุด`] };
}
// ใช้ร่วมกันทั้ง /v1 และแชตเว็บ (key เดียวกัน = ไม่เตือนซ้ำสองทาง) · add = % ที่คำขอนี้เพิ่ม { wk, h4 } → อ่านสถานะหลังหักจริงก่อนเตือน (รอบเพิ่งเริ่มยังไม่มีเวลารีเซ็ตใน st)
// ลิมิตเดือนเตือนที่ 50% (ใช้กับโมเดลไหน จะเต็มเมื่อไร) 80% และ 100% = push + อีเมล · รอบสัปดาห์และรอบ 4 ชม. เตือนที่ 80% และ 100% = push อย่างเดียว และเงียบเมื่อรอบที่ยาวกว่าถึงระดับเดียวกันแล้ว
export async function limitAlert(env, k, plan, st, add = null) {
  if (plan?._team?.shared_pool && st?.pctWeek >= HALF_PCT) await import('./teams.js').then(T => T.teamAlert(env, k, plan, { tell, once, limKey })).catch(e => console.log('team alert', e.message)); // หัวหน้าทีมต้องรู้แม้ไม่ได้ใช้เอง
  const mark = x => [['wk', monthLevel((x.pctWeek || 0) + (add?.wk || 0)), x.resetWeek], ['w7', level((x.pct7d || 0) + (add?.w7 || 0)), x.reset7d], ['h4', level((x.pct4h || 0) + (add?.h4 || 0)), x.reset4h]].filter(([, l], i, a) => l && a.slice(0, i).every(b => l > b[1]))
    .map(([w, l, reset]) => ({ w, l, reset, key: limKey(k.id, plan, w, l, reset) }));
  let hits = mark(st || {}); if (!hits.length) return null;
  if (add) { if (hits.every(h => told.get(env.DB)?.has(h.key))) return null; st = await usageStatus(env, k, plan); add = null; hits = mark(st); }
  for (const h of hits) {
    if (!h.reset || !await once(env, h.key, { wk: PERIOD, w7: WEEK, h4: H4 }[h.w])) continue;
    if (h.l === HALF_PCT) { // ครึ่งทาง: ยังไม่ต้องเติมเงิน บอกว่าใช้กับอะไรและใช้ตัวไหนแทนได้
      const x = (await limitTip(env, k, plan, st))?.say; if (!x) continue; const say = i => [x.title[i], [x.pace[i], x.advice?.[i]].filter(Boolean).join(' · ')];
      await tell(env, k, ...say(1), 'ดูว่าใช้กับโมเดลไหน', '/account', true, { en: say(0), th: say(1) }); continue;
    }
    const full = h.l === 100, wk = h.w === 'wk', w = whenText(h.reset), url = k.balance >= 1 ? '/topup' : `/topup?amt=${TOPUP_AMT}`, over = k.wallet_overflow && k.balance >= 1, name = { wk: 'ลิมิตแพลน', w7: 'ลิมิตรอบสัปดาห์', h4: 'ลิมิต 4 ชม.' }[h.w];
    await tell(env, k, full ? `${name}เต็มแล้ว` : `ใช้${name}ไป ${Math.floor({ wk: st.pctWeek, w7: st.pct7d, h4: st.pct4h }[h.w])}% แล้ว`,
      `${w ? `รีเซ็ต${w[1]} · ` : ''}${over ? 'ระบบใช้เครดิตต่อให้อัตโนมัติ' : full ? `${wk ? plan?._team?.shared_pool && plan._team.role !== 'owner' ? 'ให้หัวหน้าทีมซื้อลิมิตเพิ่ม หรือ' : '' : 'รอให้ถึงเวลานั้นแล้วใช้ต่อได้เอง หรือ'}เติมเครดิตแล้วเปิด "ใช้เครดิตต่อเมื่อลิมิตเต็ม" ใช้งานต่อได้ทันที` : wk ? 'เตรียมเครดิตไว้ งานจะได้ไม่หยุดกลางทาง' : 'งานทั่วไปใช้โมเดลที่เบากว่าได้ จะใช้ได้นานขึ้น'}`, 'ใช้ต่อด้วยเครดิต', url, wk);
  }
  return hits[0]?.l || null;
}
export async function walletAlert(env, k, left) {
  if (left >= WALLET_LOW) return null;
  const empty = left < 1, lvl = empty ? 'empty' : 'low';
  if (!await once(env, `apiwal:${k.id}:${lvl}`, (empty ? 3 : 7) * DAY)) return null; // คนที่เติมทีละน้อยอยู่แล้วไม่โดนเตือนถี่
  await tell(env, k, empty ? 'เครดิตหมดแล้ว' : `เครดิตเหลือ ฿${Math.max(0, left).toFixed(2)}`, `${empty ? 'คำขอ API ที่จ่ายจากเครดิตหยุดแล้ว' : 'งาน API ที่จ่ายจากเครดิตอาจหยุดกลางทาง'} · สแกน QR เติมแล้วใช้ต่อได้ทันที`, 'เติมเครดิต', `/topup?amt=${TOPUP_AMT}`);
  return lvl;
}

// ---------- ชื่อโมเดลเก่า/พิมพ์ผิด ----------
const bare = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const slugOf = m => m.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');
export const family = m => String(m.name || '').trim().split(/\s+/)[0].toLowerCase();
export const isUncen = m => /uncen/i.test(typeof m === 'string' ? m : m?.name || '');
// ตัดส่วนที่โปรแกรมเติมเอง: ชื่อค่ายหน้า /, [1m], :free, -latest, วันที่ท้ายชื่อ และ v หน้าเลขรุ่น
export const plainName = s => String(s || '').trim().toLowerCase().split('/').pop().replace(/\[\d+[km]\]$/, '').replace(/:(free|beta|latest|nitro|floor|online|extended|thinking)$/, '').replace(/-(latest|preview)$/, '').replace(/-(\d{8}|\d{4}-\d{2}-\d{2}|[01]\d[0-3]\d)$/, '').replace(/(^|[^a-z])v(?=\d)/g, '$1');
const hit = (m, s) => slugOf(m) === s || String(m.aka || '').split(',').some(a => a.trim() === s) || bare(slugOf(m)) === bare(s);
// เทียบราคาแบบที่ลูกค้าคนนี้ถูกคิดจริง · wallet = ราคา Wallet ของเขา (ทั่วไป/สมาชิก/โปร) · units = ลิมิตแพลนหรือแพ็ก (ต้นทุน × ตัวคูณลิมิต) · cost = เครดิต (ต้นทุน)
// ต้องไม่แพงกว่าทุกช่อง: ขาเข้า ขาออก แคช และขั้นราคา context ยาว · ต้นทางที่ไม่แยกค่าเขียนแคช (0) คิดเป็นขาเข้าปกติ
// คืนฟังก์ชันราคา อ่านค่าตั้งครั้งเดียวแล้วใช้กับทุกตัวเลือก (เดิมอ่าน D1 ใหม่ทุกโมเดล = ~280 คำสั่งต่อคำขอ) · โปร ref12 มีเพดาน: ตัวที่ขอคิดราคาโปร ตัวแทนคิดราคาที่แพงกว่า (โปรหมดกลางคำขอได้)
async function pricer(env, way, who) {
  if (way !== 'wallet') return m => { const x = way === 'units' ? limMult(m) : 1; return { in: m.cost_in * x, out: m.cost_out * x, cache: m.cost_cache * x, write: m.cost_cache_write * x }; };
  if (isMember(who.plan)) return m => memberPrice(m);
  const [c, mk] = await Promise.all([ref12Conf(env), getSetting(env, 'price_markup')]);
  return async (m, base) => { const promo = c.on && m.name === c.model; if (promo && base) return (await walletPrice(env, who.uid, m, who.plan)).p; const p = await priceOf(env, m, false, mk); if (!promo) return p; const r = ref12Price(m, c.x); return { in: Math.max(p.in, r.in), out: Math.max(p.out, r.out), cache: Math.max(p.cache, r.cache), write: Math.max(p.write, r.write) }; };
}
const longOf = m => ({ k: m.long_k > 0 ? m.long_k : Infinity, in: m.long_in > 0 ? m.long_in : 2, out: m.long_out > 0 ? m.long_out : 1.5 });
async function notDearer(x, base, prices) { // prices = pricer ของทุกวิธีที่คำขอนี้อาจถูกคิด
  if (flat(x) || flat(base)) return false;
  const lx = longOf(x), lb = longOf(base), tiers = [[1, 1, 1, 1]]; if (lx.k < Infinity) tiers.push(lb.k <= lx.k ? [lx.in, lx.out, lb.in, lb.out] : [lx.in, lx.out, 1, 1]); // [ตัวคูณขาเข้า, ขาออก] ของ x แล้วของ base ในช่วงที่ x เข้าขั้นราคายาว
  for (const price of prices) { const a = await price(x), b = await price(base, true); for (const [xi, xo, bi, bo] of tiers) if (['in', 'out', 'cache', 'write'].some(f => (a[f] || 0) * (f === 'out' ? xo : xi) > ((f === 'write' ? b.write || b.in : b[f]) || 0) * (f === 'out' ? bo : bi) + 1e-9)) return false; }
  return true;
}
let retired = new WeakMap();
async function retiredModels(env) {
  const c = retired.get(env.DB); if (c && c.exp > Date.now()) return c.v;
  const v = (await env.DB.prepare('SELECT * FROM models WHERE active=0').all().catch(() => ({ results: [] }))).results; retired.set(env.DB, { v, exp: Date.now() + 60e3 }); return v;
}
export const forgetRetired = () => { retired = new WeakMap(); };
// pool = โมเดลที่ key นี้เรียกได้ · wide = ที่ลูกค้าคนนี้เห็นทั้งหมด (key อาจจำกัดไว้แคบกว่า) · plans = ชุดโมเดลของแพลนแต่ละใบ (null = key นี้ไม่ใช้ลิมิตแพลน) · packs = โมเดลที่มีเครดิต/แพ็ก Token · agentPack = จ่ายจากแพ็ก Agent ได้
// คืน { m } = ใช้โมเดลนี้แทนได้เลย: ตัวเดียวกัน หรือตัวที่มาแทนในตระกูลเดียวกัน ที่ key อนุญาต จ่ายจากที่เดิม (แพลนทุกใบ แพ็ก Token เครดิต Claude) และไม่แพงกว่า · { near, retired, next } = ให้ลูกค้าเลือกเอง (next = ตัวแทนที่ key ยังไม่อนุญาต)
export async function findModel(env, name, pool, { wide = pool, plans = null, packs = new Set(), agentPack = false, uid = 0, plan = null } = {}) {
  const raw = String(name || '').trim(), low = raw.toLowerCase(), s = plainName(raw); if (!bare(s)) return { near: [] };
  const all = (await retiredModels(env)).filter(m => m.public || m.archived || m.fallback_id); // โมเดลทดสอบที่ปิดไป ไม่บอกว่าเคยมี
  let old = all.find(m => hit(m, low)); // ชื่อเก่าตรงตัวมาก่อน: ต้องผ่านการเทียบราคาเสมอ
  if (!old) {
    const same = s !== low && pool.find(m => hit(m, s) && !(isUncen(raw) && !isUncen(m))); if (same) return { m: same };
    old = all.find(m => hit(m, s) || (m.api_model && m.api_model.toLowerCase() === low));
  }
  let next = null;
  if (old) {
    let cur = old; const seen = new Set();
    for (let i = 0; i < 4 && cur?.fallback_id && !seen.has(cur.id); i++) { seen.add(cur.id); next = wide.find(m => m.id === cur.fallback_id); if (next) break; cur = all.find(m => m.id === cur.fallback_id); }
    if (next && family(next) === family(old) && isUncen(next) === isUncen(old) && isUncen(next) === isUncen(raw)) {
      if (!pool.includes(next)) return { near: near(s, pool), retired: true, next };
      const same = (!plans || plans.every(p => p.has(next.id))) && !(packs.has(old.id) && !packs.has(next.id)) && isClaudeEco(old) === isClaudeEco(next);
      const ways = ['wallet', ...(plans || agentPack ? ['units'] : []), ...(packs.has(next.id) || isClaudeEco(next) ? ['cost'] : [])];
      if (same && await notDearer(next, old, await Promise.all(ways.map(w => pricer(env, w, { uid, plan }))))) return { m: next, old };
    }
  }
  return { near: [...new Set([...(next && pool.includes(next) ? [next] : []), ...near(s, pool)])].slice(0, 3), retired: !!old };
}
// ชื่อใกล้เคียง: คำในชื่อที่ตรงกัน (ชื่อตระกูลหนักสุด) + สาย Uncen ตรงกัน · ไม่มีคำตรงกันเลย = ไม่เดา
export function near(name, pool) {
  const w = s => String(s).toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean), q = w(plainName(name)), base = bare(plainName(name));
  return pool.map(m => { const t = w(slugOf(m)), n = q.filter(x => t.includes(x)).length + (q[0] && t[0] === q[0] ? 2 : 0) + (base.length > 4 && close(bare(slugOf(m)), base) ? 4 : 0); return { m, n: n ? n + (isUncen(m) === isUncen(name) ? 0.5 : 0) - Math.abs(t.length - q.length) * 0.1 : 0 }; })
    .filter(x => x.n >= 1).sort((a, b) => b.n - a.n).slice(0, 3).map(x => x.m);
}
function close(a, b) { // ต่างกันไม่เกิน 2 ตัวอักษร
  if (Math.abs(a.length - b.length) > 2) return false;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; }
  return p[b.length] <= 2;
}

// ---------- โมเดลใกล้เคียงเมื่อล่ม (เปิดต่อ key: api_keys.flex) ----------
// ตัวสำรองปกติหมดแล้วเท่านั้น · pool = โมเดลที่ key นี้ใช้ได้อยู่แล้ว · ราคาไม่ต่ำกว่า 1 ใน 4 ของตัวที่ขอ (Sonnet ไม่ควรกลายเป็น Haiku: บอกว่าล่มตรงๆ ดีกว่า) · ตระกูลเดียวกันก่อน แล้วค่อยตัวที่ราคาใกล้สุด · สาย Uncen ตรงกัน ไม่แพงกว่าในวิธีคิดเงินของคำขอนี้ ไม่คิดเหมาต่อครั้ง ไม่มีบุคลิกเฉพาะ
// ok(x) = เงื่อนไขของคำขอนี้ (อยู่ในแพลนใบที่หัก เพดานของโมเดล โควตาฟรี เครดิต) · อ่านแถวล่าสุดก่อนใช้เสมอ เพราะ pool จำไว้ได้ 30 วิ
export async function similarModel(env, base, { pool, tried, vision, way, who, ok = () => true }) {
  if (flat(base)) return null;
  const [bk, price] = await Promise.all([brokeKeys(env), pricer(env, way, who)]), out = [];
  const fit = async x => !!env[x.key_name] && !bk.has(x.key_name) && !['image', 'embedding'].includes(x.provider) && (!vision || !!x.vision) && !String(x.sys_prompt || '').trim() && isUncen(x) === isUncen(base) && await notDearer(x, base, [price]);
  const sum = async (m, b) => { const p = await price(m, b); return p.in + p.out; }, top = await sum(base, true);
  for (const x of pool) if (x.id !== base.id && !tried.has(x.id) && await fit(x)) { const c = await sum(x); if (c >= top / 4) out.push({ x, f: family(x) === family(base) ? 1 : 0, c }); }
  for (const { x } of out.sort((a, b) => b.f - a.f || b.c - a.c)) {
    const now = await env.DB.prepare('SELECT * FROM models WHERE id=? AND active=1 AND public=1').bind(x.id).first();
    if (now && await fit(now) && await ok(now) && !await modelDown(env, now.id)) return now;
  }
  return null;
}

// ---------- วัดผล: เจอ error แล้วกลับมาใช้ได้ภายใน 24 ชม. กี่คน (หลังบ้าน › API) ----------
// อ่าน api_log ด้วยคำสั่งเดียวแล้วจับคู่ใน JS (ห้ามใช้ subquery ต่อแถว: เคยทำ D1 production ล้น) จำผลไว้ 10 นาที · 1 ครั้ง = 1 คน 1 วัน 1 สาเหตุ นับจาก error สุดท้ายของวันนั้น
// เก็บทั้งครั้งแรกและครั้งสุดท้ายของแต่ละชั่วโมง: พอสำหรับตอบว่า "มีครั้งที่สำเร็จในช่วง 24 ชม. หลัง error ไหม" ได้ตรงทุกกรณี
export const BACK_KINDS = { plan: 'ลิมิตแพลนเต็ม', wallet: 'เครดิตหมด', model: 'ชื่อโมเดลไม่ถูก', down: 'โมเดลล่ม' };
let backMemo = new WeakMap();
export async function comeBackCached(env) { const c = backMemo.get(env.DB); if (c && c.exp > Date.now()) return c.v; const v = await comeBack(env); backMemo.set(env.DB, { v, exp: Date.now() + 600e3 }); return v; }
export async function comeBack(env, now = Date.now()) {
  const from = Math.floor((now + BKK) / DAY) * DAY - BKK - 27 * DAY; // 28 วันรวมวันนี้ = 4 ช่วง ช่วงละ 7 วัน
  const log = (await env.DB.prepare(`SELECT user_id u, CASE WHEN status<400 THEN 'ok' WHEN status=402 THEN 'wallet' WHEN status=429 AND (err LIKE 'Plan limit%' OR err LIKE '%monthly cap%') THEN 'plan' WHEN status=404 AND (err LIKE 'The model%' OR err LIKE 'No model%' OR err LIKE 'This API key is not allowed to use%') THEN 'model' WHEN status>=500 THEN 'down' END k, created_at/3600000 h, MIN(created_at) a, MAX(created_at) b FROM api_log WHERE created_at>=? AND (status<400 OR status IN (402,404,429) OR status>=500) GROUP BY u, k, h`).bind(from).all()).results;
  const paid = (await env.DB.prepare("SELECT user_id u, COALESCE(approved_at,created_at) a, COALESCE(approved_at,created_at) b FROM payments WHERE status='approved' AND COALESCE(approved_at,created_at)>=?").bind(from).all()).results;
  const by = rows => { const m = new Map(); for (const r of rows) m.get(r.u)?.push(r) || m.set(r.u, [r]); return m; }, ok = by(log.filter(r => r.k === 'ok')), pay = by(paid), last = new Map();
  for (const r of log) if (r.u && BACK_KINDS[r.k]) { const id = `${r.u}|${r.k}|${Math.floor((r.b + BKK) / DAY)}`, x = last.get(id); if (!x || r.b > x.t) last.set(id, { u: r.u, k: r.k, t: r.b }); }
  const within = (m, r) => (m.get(r.u) || []).some(x => x.b > r.t && x.a <= r.t + DAY), rows = {};
  for (const k of Object.keys(BACK_KINDS)) rows[k] = Array.from({ length: 4 }, () => ({ n: 0, back: 0, paid: 0, wait: 0 }));
  for (const r of last.values()) { const c = rows[r.k][Math.min(3, Math.max(0, Math.floor((r.t - from) / (7 * DAY))))], back = within(ok, r); if (!back && r.t > now - DAY) { c.wait++; continue; } c.n++; if (back) c.back++; if (within(pay, r)) c.paid++; } // ยังไม่ครบ 24 ชม. = รอผล ไม่นับเป็นหาย
  return { weeks: [0, 1, 2, 3].map(i => ({ from: from + i * 7 * DAY, to: from + (i + 1) * 7 * DAY - 1 })), rows: Object.entries(BACK_KINDS).map(([k, label]) => ({ k, label, w: rows[k] })) };
}
