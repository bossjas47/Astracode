// ---------- ตัวค้นเว็บของเราเอง: ตอบคำค้น ----------
// คำค้น → คลังของเรา + แหล่งข้อมูลสด (พร้อมกัน) → เปิดหน้าที่ดีที่สุดจริง ๆ → คัดเฉพาะท่อนที่ตรงคำถาม → จัดลำดับ
// ผลออกมาเป็น [{ title, url, content }] แบบเดียวกับที่ทุกที่ใช้อยู่ · ไม่เก็บคำค้นของลูกค้า (จำผลไว้ชั่วคราวด้วยแฮชของคำค้นเท่านั้น)
import { grab, indexCall } from './searchbot.js';
import { liveFacts } from './searchlive.js';
import { bareHost, cleanUrl, hash53, hostOf, pageFacts, parseQuery, passages, slugText, words } from './webtext.js';

const DAY = 864e5, soon = (p, ms, v) => Promise.race([p, new Promise(r => setTimeout(() => r(v), ms))]);
// ช่วงวันที่คำถามอยากได้: วันนี้ = 3 วันล่าสุด, ล่าสุด/ข่าว = 2 สัปดาห์
export const spanOf = Q => (/วันนี้|ตอนนี้|เมื่อคืน|คืนนี้|เมื่อวาน|พรุ่งนี้|ขณะนี้|\b(?:today|now|tonight|yesterday|tomorrow|breaking)\b/i.test(Q.text) ? 3 : /สัปดาห์นี้|this week/i.test(Q.text) ? 8 : /ล่าสุด|ข่าว|\b(?:latest|news|recent)\b/i.test(Q.text) ? 14 : /เดือนนี้|this month/i.test(Q.text) ? 31 : 0);
const CODEY = /\b(?:api|sdk|npm|css|html|javascript|typescript|python|php|sql|docker|git|error|exception|code|function|install|deploy|config|react|next|node|vue|vite|tailwind|laravel|django|worker|webhook|regex|async|cors|json|http|linux|bash|cli)\w*\b|โค้ด|เขียนโปรแกรม|ติดตั้ง|ตั้งค่า/i;

const share = (Q, idf, set) => { const T = Q.hard; let a = 0, n = 0; for (const t of T) { const v = idf[t.w] ?? 1; n += v; if (set.has(t.w) || t.alt.some(x => set.has(x))) a += v; } return n ? a / n : 0; };
export function rank(hits, Q, idf, now = Date.now()) {
  const span = spanOf(Q), code = CODEY.test(Q.text), max = Math.max(1e-6, ...hits.map(h => h.s)), seen = new Set(), out = [];
  for (const h of hits) {
    const key = h.title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '').slice(0, 60); if (seen.has(key)) continue; seen.add(key);
    const tc = share(Q, idf, new Set(words(h.title + ' ' + slugText(h.url), 600))), age = h.at ? Math.max(0, now - h.at) / DAY : 400;
    let s = .42 * h.cov + .38 * tc + .2 * (h.s / max); s *= .72 + .28 * h.w;
    if (span) s += .3 * Math.exp(-age / span) - (age > span * 4 ? .22 : 0); else s += .06 / (1 + age / 365);
    if (code && h.kind === 'code') s += .1; else if (!code && h.kind === 'code' && Q.thai) s -= .1;
    out.push({ ...h, tc, rel: s, age });
  }
  return out.sort((a, b) => b.rel - a.rel);
}
const spread = (list, n, per = 2) => { const c = new Map(), out = []; for (const x of list) { const h = bareHost(hostOf(x.url)), k = c.get(h) || 0; if (k >= per) continue; c.set(h, k + 1); out.push(x); if (out.length >= n) break; } return out; };

// เปิดหน้าเว็บตอนถาม: ได้เนื้อหาล่าสุดทั้งหน้า · จำข้อความไว้ 20 นาทีในแคชของ Cloudflare กันเปิดซ้ำ
const cache = () => globalThis.caches?.default, keyOf = (kind, s) => `https://search-cache.kyber.hypatir.dev/${kind}/${hash53(s)}`;
async function remember(kind, key, ttl, make) {
  const c = cache(), u = keyOf(kind, key); if (c) try { const r = await c.match(u); if (r) return await r.json(); } catch { /* ไม่มีแคชก็ทำใหม่ */ }
  const v = await make(); if (c && v) try { await c.put(u, new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json', 'cache-control': `max-age=${typeof ttl === 'function' ? ttl(v) : ttl}` } })); } catch { /* เก็บไม่ได้ก็ไม่เป็นไร */ }
  return v;
}
export const openPage = (url, timeout = 2300) => remember('page', url, 1200, async () => {
  const r = await grab(url, { timeout, max: 1200000 }); if (r.status !== 200 || !/html|text\/plain/i.test(r.type) || r.text.length < 200) return null;
  const f = pageFacts(r.text, r.url); return f.text.length < 80 ? null : { title: f.title, text: f.text.slice(0, 90000), at: f.pub || f.mod || 0, mod: f.mod || 0 };
});

const iso = t => new Date(t + 7 * 36e5).toISOString().slice(0, 10);
export async function ownSearch(env, q, { draft = false, now = Date.now(), k = 8, call = indexCall(env), trace = null } = {}) {
  const Q = parseQuery(q, now); if (!Q.terms.length) return { results: [], weak: true };
  const span = spanOf(Q);
  return remember('q', `${draft ? 'd' : 'f'}|${k}|${Q.raw.toLowerCase()}`, v => (v.weak ? 60 : span ? 180 : 1800), async () => {
    const t0 = Date.now(), T = Q.hard.map(t => ({ w: t.w, alt: t.alt })), wait = draft ? 1600 : 2400;
    const [ix, live] = await Promise.all([soon(call('find', { terms: T, days: span, sites: Q.site, k: 40 }).catch(e => { console.log('find', e.message); return null; }), 3000, null), soon(liveFacts(Q, { timeout: wait }), wait + 200, [])]), t1 = Date.now(), idf = ix?.idf || {};
    const list = rank(ix?.hits || [], Q, idf, now), pick = spread(list, draft ? 6 : 9), left = Math.max(1200, (draft ? 3200 : 4600) - (t1 - t0));
    const pages = await Promise.all(pick.map(h => soon(openPage(h.url, Math.min(left, 2600)).catch(() => null), left, null))), t2 = Date.now();
    const cand = pick.map((h, i) => {
      const p = pages[i], x = p ? passages(p.text, Q, { max: 1900, idf }) : null, at = p?.at || h.at, body = x?.text || h.lead, cov = x ? Math.max(x.cov, share(Q, idf, new Set(words(h.title, 300)))) : share(Q, idf, new Set(words(h.title + ' ' + h.lead, 900)));
      const age = at ? Math.max(0, now - at) / DAY : 400; let s = .5 * cov + .3 * h.rel + .12 * (x?.best || 0) + (span ? .15 * Math.exp(-age / span) : 0) + (p ? 0 : -.16);
      return { title: h.title, url: h.url, body, at, s, cov, open: !!p };
    });
    for (const f of live) cand.push({ title: f.title, url: f.url, body: f.content, at: f.soft ? 0 : now, s: f.soft ? .34 + .45 * share(Q, idf, new Set(words(f.title + ' ' + f.content, 1500))) : 2, cov: f.soft ? share(Q, idf, new Set(words(f.title + ' ' + f.content, 1500))) : 1, live: !f.soft, open: true });
    cand.sort((a, b) => b.s - a.s); const good = cand.filter((c, i) => i < k && (c.cov >= .34 || i < 3)), size = i => (i < 3 ? 1900 : i < 6 ? 1100 : 700);
    const results = good.map((c, i) => ({ title: c.title.slice(0, 200), url: c.url, content: `${c.live ? `(live ${iso(now)}) ` : c.at ? `(${iso(c.at)}) ` : ''}${cutAt(c.body, size(i))}` })), top = good[0];
    if (trace) Object.assign(trace, { ms: Date.now() - t0, find: t1 - t0, open: t2 - t1, ix: ix?.ms, n: ix?.n, hits: ix?.hits?.length || 0, opened: pages.filter(Boolean).length, tried: pick.length, cand: cand.slice(0, 10).map(c => [+c.s.toFixed(2), +c.cov.toFixed(2), c.open ? 1 : 0, c.title.slice(0, 60), c.url]) });
    return { results, weak: !top || (top.cov < .62 && !good.some(c => c.live)) };
  });
}
const cutAt = (s, n) => { const t = String(s || '').trim(); if (t.length <= n) return t; const c = t.slice(0, n), i = Math.max(c.lastIndexOf('\n'), c.lastIndexOf(' ')); return c.slice(0, i > n * .7 ? i : n) + ' ...'; };
export { cleanUrl };
