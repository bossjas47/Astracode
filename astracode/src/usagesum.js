// /usage: สรุปการใช้งานของลูกค้าหนึ่งคน (ภาพรวม · โมเดล · ลิมิต) ใช้ร่วมกันทั้งแชตเว็บ แอป Desktop และ CLI (/v1/usage)
// ไม่เปิดเผยต้นทุน: ตัวเลขเงินมีแค่ยอดที่ลูกค้าจ่ายเอง (Wallet) และส่วนที่ประหยัดจาก cache ตามราคาขาย
import { DAY, usageStatus } from './core.js';
import { downCheck } from './ai.js';
import { dryModels } from './supply.js';

const BKK = 7 * 3600e3;
const dayKey = t => new Date(t + BKK).toISOString().slice(0, 10);
// กลุ่มโมเดลสำหรับป้ายสถานะ (เรียงตามที่ลูกค้าคุ้น)
const FAMILIES = [['Claude', /claude/i], ['Gemini', /gemini/i], ['ChatGPT', /chatgpt|gpt/i], ['Uncen', /uncen|abliterat/i], ['DeepSeek', /deepseek/i]];
export const familyOf = name => (FAMILIES.find(([, re]) => re.test(name || '')) || ['อื่นๆ'])[0];

export async function usageSummary(env, u, plan, range = '7') {
  const now = Date.now(), days = range === 'all' ? null : range === '30' ? 30 : 7;
  const from = days ? now - days * DAY : 0, DB = env.DB;
  const q = (sql, ...b) => DB.prepare(sql).bind(...b).all().then(r => r.results).catch(() => []);
  const one = (sql, ...b) => DB.prepare(sql).bind(...b).first().catch(() => null);
  const real = "src IS NULL OR src NOT IN ('reset','system')"; // แถวรีเซ็ตลิมิต/งานของระบบ ไม่ใช่การใช้งานจริง

  const [tot, bySrc, byModel, byDay, heat, chats, jobs, firstUse, spent7] = await Promise.all([
    one(`SELECT COUNT(*) n, COALESCE(SUM(tokens_in),0) tin, COALESCE(SUM(tokens_out),0) tout, COALESCE(SUM(tokens_cache),0) tc FROM usage WHERE user_id=? AND created_at>=? AND (${real})`, u.id, from),
    q(`SELECT CASE WHEN src='api' THEN 'api' WHEN src IN ('agent','task') THEN 'agent' ELSE 'chat' END s, SUM(tokens_in+tokens_out+tokens_cache) t FROM usage WHERE user_id=? AND created_at>=? AND (${real}) GROUP BY s`, u.id, from),
    q(`SELECT x.model_id id, m.name, m.price_in, m.price_cache, COUNT(*) n, SUM(x.tokens_in) tin, SUM(x.tokens_out) tout, SUM(x.tokens_cache) tc FROM usage x LEFT JOIN models m ON m.id=x.model_id WHERE x.user_id=? AND x.created_at>=? AND x.model_id>0 AND (${real.replace(/src/g, 'x.src')}) GROUP BY x.model_id ORDER BY SUM(x.tokens_in+x.tokens_out+x.tokens_cache) DESC`, u.id, from),
    q(`SELECT date((created_at+${BKK})/1000,'unixepoch') d, model_id id, SUM(tokens_in+tokens_out+tokens_cache) t FROM usage WHERE user_id=? AND created_at>=? AND model_id>0 AND (${real}) GROUP BY d, model_id`, u.id, days ? from : now - 365 * DAY),
    q(`SELECT date((created_at+${BKK})/1000,'unixepoch') d, COUNT(*) n, SUM(tokens_in+tokens_out+tokens_cache) t FROM usage WHERE user_id=? AND created_at>=? AND (${real}) GROUP BY d`, u.id, now - 182 * DAY),
    one("SELECT COUNT(DISTINCT m.chat_id) n FROM messages m JOIN chats c ON c.id=m.chat_id WHERE c.user_id=? AND m.role='user' AND m.created_at>=?", u.id, from),
    one('SELECT COUNT(*) n FROM agent_jobs WHERE user_id=? AND created_at>=?', u.id, from),
    one(`SELECT MIN(created_at) t FROM usage WHERE user_id=? AND (${real})`, u.id),
    one("SELECT COALESCE(SUM(charge),0) x FROM usage WHERE user_id=? AND created_at>=?", u.id, now - 7 * DAY),
  ]);

  const tokens = (tot?.tin || 0) + (tot?.tout || 0) + (tot?.tc || 0), share = s => tokens ? Math.round((bySrc.find(r => r.s === s)?.t || 0) / tokens * 100) : 0;
  const inAll = (tot?.tin || 0) + (tot?.tc || 0);
  const saved = byModel.reduce((a, m) => a + (m.price_in > 0 && m.price_cache != null ? (m.tc || 0) * Math.max(0, m.price_in - m.price_cache) / 1e6 : 0), 0);
  const heatMap = new Map(heat.map(r => [r.d, r])), activeDays = heat.filter(r => (!days || r.d >= dayKey(from)) && r.n > 0).length;
  let streak = 0; for (let i = 0; i < 400; i++) { const k = dayKey(now - i * DAY); if (heatMap.get(k)?.n > 0) streak++; else if (i > 0) break; } // วันนี้ยังไม่ได้ใช้ ไม่ตัดสตรีค
  const fav = byModel[0];

  // กราฟ: 3 โมเดลที่ใช้มากสุดแยกสี ที่เหลือรวม "อื่นๆ" · ช่วงทั้งหมดยาว → รวมเป็นรายสัปดาห์
  const top = byModel.slice(0, 3).map(m => m.id), spanDays = days || Math.max(7, Math.ceil((now - (firstUse?.t || now)) / DAY) + 1);
  const weekly = spanDays > 60, nb = weekly ? Math.ceil(spanDays / 7) : spanDays, step = weekly ? 7 : 1;
  const buckets = Array.from({ length: nb }, (_, i) => ({ d: dayKey(now - ((nb - 1 - i) * step + (step - 1)) * DAY), v: [0, 0, 0, 0] }));
  for (const r of byDay) {
    const age = Math.floor((Date.parse(dayKey(now) + 'T00:00:00Z') - Date.parse(r.d + 'T00:00:00Z')) / DAY), bi = nb - 1 - Math.floor(age / step);
    if (bi < 0 || bi >= nb) continue;
    const s = top.indexOf(r.id); buckets[bi].v[s < 0 ? 3 : s] += r.t || 0;
  }

  // ลิมิต: แพลน · แพ็ก/เครดิตโมเดล · Wallet · สถานะโมเดลตามกลุ่ม
  const st = plan ? await usageStatus(env, u, plan).catch(() => null) : null;
  const credits = await import('./credits.js').then(C => C.modelCredits(env, u.id)).catch(() => []);
  const packRef = credits.some(c => c.active && /^แพ็ก /.test(c.note || '')) ? new Map((await q('SELECT p.name, m.cost_in FROM token_packs p JOIN models m ON m.id=p.ref_model')).map(r => ['แพ็ก ' + r.name, r.cost_in])) : new Map();
  const packs = credits.filter(c => c.active).map(c => { const r = packRef.get(String(c.note).replace(/ \(แถม\)$/, '')) || 0; return { pack: /^แพ็ก /.test(c.note || '') ? c.note.slice(5) : null, names: c.names, left: c.left, amount: c.amount, used: c.used, expires_at: c.expires_at, created_at: c.created_at, tokens: r > 0 ? Math.round(c.left / r * 1e6) : null, tokens_total: r > 0 ? Math.round(c.amount / r * 1e6) : null }; });
  const act = await q("SELECT id, name FROM models WHERE active=1 AND public=1 AND provider NOT IN ('image','embedding')"), [broken, dry] = await Promise.all([downCheck(env).catch(() => () => false), dryModels(env).catch(() => new Map())]), isDown = id => dry.has(id) ? dry.get(id) !== 'part' : broken(id);
  const fam = new Map(); for (const m of act) { const f = familyOf(m.name); if (f === 'อื่นๆ') continue; const e = fam.get(f) || { name: f, total: 0, down: 0, part: 0 }; e.total++; if (isDown(m.id)) e.down++; if (dry.get(m.id) === 'part') e.part++; fam.set(f, e); }
  const status = FAMILIES.map(([f]) => fam.get(f)).filter(Boolean).map(e => ({ name: e.name, state: e.down >= e.total ? 'down' : e.part ? 'some' : e.down ? 'partial' : 'ok', down: e.down, total: e.total })); // some = ตอบได้บางคำขอ (เงินที่ผู้ให้บริการเหลือเศษ)

  return {
    range: days ? String(days) : 'all', at: now,
    overview: {
      sessions: (chats?.n || 0) + (jobs?.n || 0), chats: chats?.n || 0, jobs: jobs?.n || 0, messages: tot?.n || 0, per_day: Math.round((tot?.n || 0) / (days || Math.max(1, activeDays))),
      tokens, split: { chat: share('chat'), api: share('api'), agent: share('agent') }, active_days: activeDays, streak,
      cache_pct: inAll ? Math.round((tot?.tc || 0) / inAll * 1000) / 10 : 0, saved: Math.round(saved * 100) / 100,
      favorite: fav ? { name: fav.name || 'อื่นๆ', pct: tokens ? Math.round(((fav.tin || 0) + (fav.tout || 0) + (fav.tc || 0)) / tokens * 1000) / 10 : 0 } : null,
      heat: Array.from({ length: 182 }, (_, i) => { const k = dayKey(now - (181 - i) * DAY), r = heatMap.get(k); return { d: k, n: r?.n || 0, t: r?.t || 0 }; }),
    },
    models: {
      weekly, series: [...top.map(id => byModel.find(m => m.id === id)?.name || 'อื่นๆ'), 'อื่นๆ'], buckets,
      list: byModel.map(m => { const t = (m.tin || 0) + (m.tout || 0) + (m.tc || 0); return { name: m.name || 'อื่นๆ', n: m.n, tin: (m.tin || 0) + (m.tc || 0), tout: m.tout || 0, cache_pct: (m.tin || 0) + (m.tc || 0) ? Math.round((m.tc || 0) / ((m.tin || 0) + (m.tc || 0)) * 100) : 0, pct: tokens ? Math.round(t / tokens * 1000) / 10 : 0 }; }),
    },
    quotas: {
      plan: plan?.price > 0 && st ? { name: plan.name, use4h: plan.use_4h !== 0 && st.use4h !== false, pct4h: st.pct4h, reset4h: st.reset4h, pctMonth: st.pctWeek, resetMonth: st.resetWeek, use7d: !!st.use7d, pct7d: st.pct7d ?? 0, reset7d: st.reset7d ?? null, expires: u.plan_expires || null } : null,
      packs, wallet: { balance: Math.round((u.balance || 0) * 100) / 100, spent7: Math.round((spent7?.x || 0) * 100) / 100, overflow: !!u.wallet_overflow }, status,
    },
  };
}
