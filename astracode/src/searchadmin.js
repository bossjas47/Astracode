// ---------- หลังบ้าน › ค้นเว็บ ----------
// ดูคลังของเราเอง ลองค้น เปิดปิดเว็บที่ให้บอตเก็บ · จำนวนตัวเก็บ (search_bots) บันทึกผ่าน /api/admin/settings เหมือนค่าอื่น
import { DAY, err, json } from './core.js';
import { getSetting, getSettings } from './billing.js';
import { ownSearch } from './search.js';
import { indexCall } from './searchbot.js';

const siteName = s => String(s || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '');
// tool_usage.ref ของการค้นด้วยระบบเราเอง = own/<ok|weak|none>/<ms> · แถวค้นที่ไม่มี own/ = ทางสำรอง
export function useOf(rows) {
  const own = rows.map(x => /^own\/(ok|weak|none)\/(\d+)$/.exec(x.ref || '')).filter(Boolean), ms = own.map(m => +m[2]).sort((a, b) => a - b), n = k => own.filter(m => m[1] === k).length;
  return { n: own.length, ok: n('ok'), weak: n('weak'), none: n('none'), reserve: rows.length - own.length, ms: ms[ms.length >> 1] || 0, p90: ms[Math.floor(ms.length * .9)] || 0 };
}
export async function searchAdmin(req, env, M, me, audit) {
  if (!env.SEARCHIDX) return err('ระบบนี้ยังไม่มีคลังค้นเว็บ (binding SEARCHIDX)', 503);
  const call = indexCall(env);
  if (M === 'GET') {
    const now = Date.now(), [stats, rows, set] = await Promise.all([call('stats').catch(e => ({ error: String(e.message).slice(0, 200) })),
      env.DB.prepare("SELECT ref, created_at at FROM tool_usage WHERE kind='search' AND created_at>=? ORDER BY created_at DESC LIMIT 5000").bind(now - 7 * DAY).all().then(r => r.results, () => []), getSettings(env, ['search_bots', 'search_enabled'])]);
    let credit = null; if (env.TAVILY_KEY) try { credit = JSON.parse(await getSetting(env, 'search_credit') || 'null'); } catch { /* ยังไม่เคยอ่านยอด */ }
    return json({ stats, d1: useOf(rows.filter(x => x.at >= now - DAY)), d7: useOf(rows), bots: set.search_bots == null || set.search_bots === '' ? 1 : +set.search_bots, on: set.search_enabled !== '0', reserve: !!env.TAVILY_KEY, credit });
  }
  if (M !== 'POST') return err('not found', 404);
  const b = await req.json().catch(() => ({}));
  if (b.op === 'try') {
    const q = String(b.q || '').trim().slice(0, 300); if (!q) return err('ใส่คำค้น');
    const trace = {}, t0 = Date.now(), r = await ownSearch(env, q, { fresh: true, trace });
    return json({ ms: Date.now() - t0, find: trace.ix ?? null, opened: trace.opened || 0, tried: trace.tried || 0, weak: !!r.weak, down: r.down || '', results: r.results.map(x => ({ title: x.title, url: x.url, content: x.content.slice(0, 400) })) });
  }
  if (b.op === 'sites') return json(await call('hosts', { q: siteName(b.q), st: ['', 'blocked', 'asked', 'off', 'junk', 'dead', 'moved', 'lang'].includes(b.st) ? b.st : null, limit: 30 }));
  if (b.op === 'site') {
    if (me.role !== 'admin') return err('เฉพาะแอดมิน', 403);
    const name = siteName(b.name); if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name)) return err('ใส่ชื่อเว็บ เช่น www.example.com');
    const bare = name.replace(/^www\./, ''), l = (await call('hosts', { q: bare, limit: 200 })).hosts, has = l.find(h => h.name === name) || l.find(h => h.name.replace(/^www\./, '') === bare); await audit(b.on ? 'search site on' : 'search site off', { name });
    if (!has) { if (!b.on) return err('ไม่มีเว็บนี้ในรายชื่อ', 404); await call('seed', { hosts: [{ name, kind: ['th', 'news', 'gov', 'code', 'en'].includes(b.kind) ? b.kind : 'th', w: .5, cap: 3000 }] }); }
    else await call('sethost', { name: has.name, st: b.on ? '' : 'off' });
    return json({ ok: true, added: !has });
  }
  return err('not found', 404);
}
