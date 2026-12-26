// ---------- ตัวค้นเว็บของเราเอง: ตอบคำค้น ----------
// คำค้น → คลังของเรา + แหล่งข้อมูลสด (พร้อมกัน) → เปิดหน้าที่ดีที่สุดจริง ๆ → คัดเฉพาะท่อนที่ตรงคำถาม → จัดลำดับ
// ผลออกมาเป็น [{ title, url, content }] แบบเดียวกับที่ทุกที่ใช้อยู่ · ไม่เก็บคำค้นของลูกค้า (จำผลไว้ชั่วคราวด้วยแฮชของคำค้นเท่านั้น)
import { err, json } from './core.js';
import { crawlTick, grab, indexCall, junk } from './searchbot.js';
import { liveFacts } from './searchlive.js';
import { findByName, partsOf, rareName, saysName, splitName } from './searchname.js';
import { anchors, isTop, namedSites, officialOf, readSite, topSite, wantsSite, without } from './searchsite.js';
import { readThread, threadOf } from './threads.js';
import { bareHost, factsOf, hash53, hostOf, inEnglish, isMd, isThai, lost, matcher, mdOf, pageId, parseQuery, passages, slugText, stem, words } from './webtext.js';

// รอทุกหน้าไม่ได้: พอได้ min หน้าแล้วรอที่เหลืออีกไม่เกิน grace · หน้าที่ช้ากว่านั้นใช้คำโปรยจากคลังแทน
const gather = (list, { min, grace, max }) => new Promise(done => { const out = list.map(() => null); let n = 0, ok = 0, t = null; const end = () => { clearTimeout(t); clearTimeout(cap); done(out); }, cap = setTimeout(end, max); if (!list.length) return end(); list.forEach((p, i) => Promise.resolve(p).then(v => { out[i] = v; if (v) ok++; }, () => {}).then(() => { if (++n === list.length) end(); else if (ok >= min && !t) t = setTimeout(end, grace); })); });
const SIZE = [2600, 1900, 1600, 1000, 900, 800, 500, 500]; // หน้าอันดับแรก ๆ ได้ที่มากกว่า
const IDS = /[a-z][A-Z]|[a-z]_[a-z]|[(){}<>=;]|::|\berror\b/; // ชื่อตัวแปร ข้อความ error: คำที่ไม่มีใครเขียนถึงเป็นเรื่องปกติ
const DAY = 864e5, soon = (p, ms, v) => Promise.race([p, new Promise(r => setTimeout(() => r(v), ms))]);
// ช่วงวันที่คำถามอยากได้: วันนี้ = 3 วันล่าสุด, ล่าสุด/ข่าว = 2 สัปดาห์
export const spanOf = Q => (/วันนี้|ตอนนี้|เมื่อคืน|คืนนี้|เมื่อวาน|พรุ่งนี้|ขณะนี้|\b(?:today|now|tonight|yesterday|tomorrow|breaking)\b/i.test(Q.text) ? 3 : /สัปดาห์นี้|this week/i.test(Q.text) ? 8 : /ล่าสุด|ข่าว|\b(?:latest|news|recent)\b/i.test(Q.text) ? 14 : /เดือนนี้|this month/i.test(Q.text) ? 31 : 0);
const CODEY = /\b(?:api|sdk|npm|css|html|javascript|typescript|python|php|sql|docker|git|error|exception|code|function|install|deploy|config|react|next|node|vue|vite|tailwind|laravel|django|worker|webhook|regex|async|cors|json|http|linux|bash|cli)\w*\b|โค้ด|เขียนโปรแกรม|ติดตั้ง|ตั้งค่า/i;

// เว็บของเจ้าของเรื่องเอง: ถามถึง laravel แล้วหน้านี้อยู่ใน laravel.com · 1 = เว็บหลักหรือเว็บคู่มือ, .5 = เว็บย่อยเรื่องอื่น
const PLAIN = /^(www|docs?|developers?|dev|blog|api|help|support|learn|en|th|app|code|platform|guides?|m)$/, ALSO = { git: 'git-scm', postgres: 'postgresql', golang: 'go', k8s: 'kubernetes', vscode: 'visualstudio' };
export function owner(Q, url) {
  const p = bareHost(hostOf(url)).split('.'), at = p.length > 2 && /^(co|or|go|ac|in|com|net|org)$/.test(p[p.length - 2]) ? p.length - 3 : Math.max(0, p.length - 2), sub = p.slice(0, at).filter(x => !PLAIN.test(x)), same = (l, w) => l === w || l === ALSO[w] || l === w + 'js' || l === 'get' + w || (w.length > 3 && l.startsWith(w) && l.length - w.length < 4), names = (Q.names || []).filter(w => !PLAIN.test(w));
  const inSub = names.filter(w => sub.some(l => same(l, w))), main = names.filter(w => same(p[at] || '', w)); return { by: inSub.length ? 1 : main.length ? (sub.length ? .5 : 1) : 0, names: [...inSub, ...main] };
}
// ตรงเรื่องแค่ไหน 0-1: ถามถึง Windows 12 หน้าที่พูดถึง Windows รุ่นอื่นถือว่าไม่ตรง · คู่มือในเว็บของเจ้าของเรื่องมักไม่เขียนเลขรุ่นไว้
const onOf = (x, own) => x.on * (1 - (1 - x.mod) * (own > 0 ? .15 : .55));
// ถามถึงปีไหน (สอบ 2570, ฟุตบอลโลก 2026): หน้าที่ลงไว้ก่อนปีนั้นเกินหนึ่งปีและไม่ได้พูดถึงปีนั้นเลยเป็นเรื่องของรอบก่อน
const oldRound = (Q, at, has) => !!(Q.years.length && at && !has && new Date(at).getUTCFullYear() < Math.min(...Q.years) - 1);
const SELL = /\/(?:products?|courses?|labs?|workshops?|training|classes|shop|store|events?|jobs?)(?:\/|$)/i;
const pathOf = u => { try { const x = new URL(u); return bareHost(x.hostname).replace(/\.\w+$/, '') + x.pathname.replace(/\/$|\.(?:md|html?)$/, '').toLowerCase() + x.search; } catch { return u; } };
const yearsOf = Q => Q.terms.filter(t => /^\d{4}$/.test(t.w)).flatMap(t => [t.w, ...t.alt]);
export function rank(hits, Q, idf, now = Date.now()) {
  const span = spanOf(Q), code = CODEY.test(Q.text), max = Math.max(1e-6, ...hits.map(h => h.s)), m = matcher(Q, idf), yrs = yearsOf(Q), seen = new Set(), out = [];
  for (const h of hits) {
    const same = pathOf(h.url) + ' ' + h.title.slice(0, 5).toLowerCase(); if (seen.has(same)) continue; seen.add(same); // คู่มือเดียวกันที่เปิดได้สองที่อยู่ (bun.sh กับ bun.com) หรือมีฉบับ .md ด้วย
    const name = h.title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '').slice(0, 60), key = name.length < 24 ? hostOf(h.url) + name : name; if (seen.has(key)) continue; seen.add(key); // ข่าวเดียวกันหลายเว็บเก็บอันเดียว · ชื่อสั้นอย่าง "Dark mode" มีได้ทุกเว็บคู่มือ
    const ow = owner(Q, h.url), tw = [...ow.names, '|', ...words(h.title, 300)], T = m([...tw, '|', ...words(slugText(h.url), 300)]), tr = T.rel, // หน้า "Dark mode" ใน tailwindcss.com คือเรื่องของ Tailwind แม้ชื่อหน้าไม่ได้เขียนไว้
      L = m([...tw, '|', ...words(h.lead, 400)]), lr = L.rel, on = Math.max(onOf(T, ow.by), .9 * onOf(L, ow.by)), age = h.at ? Math.max(0, now - h.at) / DAY : 400;
    let s = .3 * h.cov + .34 * tr + .14 * lr + .22 * (h.s / max); s *= (.72 + .28 * h.w) * (.5 + .5 * on);
    if (span) s += .3 * Math.exp(-age / span) - (age > span * 4 ? .22 : 0); else s += .06 / (1 + age / 365);
    if (code && h.kind === 'code') s += .1; else if (!code && h.kind === 'code' && Q.thai) s -= .1;
    const sold = code && SELL.test(h.url) && !/คอร์ส|เรียน|อบรม|ราคา|\b(?:course|class|price|buy|book)s?\b/i.test(Q.text); // หน้าขายคอร์สมีคำของคำถามครบแต่ไม่มีคำตอบ
    const own = ow.by * Math.min(1, Math.max(0, (Math.max(tr, lr) - .3) / .5)); s += .2 * own; if (oldRound(Q, h.at, yrs.some(y => T.set.has(y) || L.set.has(y)))) s *= .75; out.push({ ...h, tr, lr, on, own, sold, pre: sold ? s * .7 : s, age });
  }
  return out.sort((a, b) => b.pre - a.pre);
}
const spread = (list, n, per = 2) => { const c = new Map(), out = []; for (const x of list) { const h = bareHost(hostOf(x.url)), k = c.get(h) || 0; if (k >= (x.own > 0 ? per * 2 : per)) continue; c.set(h, k + 1); out.push(x); if (out.length >= n) break; } return out; };

// เปิดหน้าเว็บตอนถาม: ได้เนื้อหาล่าสุดทั้งหน้า · จำข้อความไว้ 20 นาทีในแคชของ Cloudflare กันเปิดซ้ำ
const cache = () => globalThis.caches?.default, keyOf = (kind, s) => `https://search-cache.kyber.hypatir.dev/${kind}/${hash53(s)}`;
export async function remember(kind, key, ttl, make) {
  const c = cache(), u = keyOf(kind, key); if (c) try { const r = await c.match(u); if (r) return await r.json(); } catch { /* ไม่มีแคชก็ทำใหม่ */ }
  const v = await make(), age = typeof ttl === 'function' ? ttl(v) : ttl; if (c && v && age > 0) try { await c.put(u, new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json', 'cache-control': `max-age=${age}` } })); } catch { /* เก็บไม่ได้ก็ไม่เป็นไร */ }
  return v;
}
// links = เอาลิงก์ในหน้ามาด้วย (readSite ใช้เดินต่อ)
export const openPage = (url, timeout = 2300, links = false) => remember(links ? 'walk' : 'page', url, 1200, async () => {
  const t0 = Date.now(), talk = threadOf(url); if (talk && !links) { const t = await readThread(url, { ms: timeout }); if (t) return { title: t.title, text: t.text, at: t.at, mod: t.at, talk: 1 }; if (Date.now() - t0 > timeout - 500) return null; timeout -= Date.now() - t0; } // กระทู้: โพสต์เต็มกับทุกคำตอบ
  const r = await grab(url, { timeout, max: 1200000 }); if (r.status === 404 || r.status === 410) return { gone: true }; if (r.status !== 200 || r.wall || !/html|text\/(?:plain|markdown)/i.test(r.type) || r.text.length < 200) return null;
  let f = factsOf(r); const left = timeout - (Date.now() - t0), few = f.text.length < (r.big ? 20000 : 300) && left > 400;
  if (few && r.big) { const y = await grab(url, { timeout: left, max: 3000000 }); if (y.status === 200) f = factsOf(y); } // เนื้อหาอยู่หลังก้อนข้อมูลใหญ่ (laravel.com หน้าละ 2.3 MB)
  else if (few && /<script\b/i.test(r.text) && mdOf(r.url || url)) { const y = await grab(mdOf(r.url || url), { timeout: left, max: 1200000, accept: 'text/markdown,text/plain;q=0.9,*/*;q=0.1' }); if (y.status === 200 && isMd(y.type, y.url, y.text)) f = factsOf(y, url); } // หน้าเป็นแอป JS: อ่านฉบับ .md
  return lost(f) ? { gone: true } : f.text.length < 80 ? null : { title: f.title, text: f.text.slice(0, 220000), at: f.pub || f.mod || 0, mod: f.mod || 0, ...(links && { links: anchors(r.text, r.url || url, 300) }) };
});

const iso = t => new Date(t + 7 * 36e5).toISOString().slice(0, 10);
// ชื่อแบรนด์ที่อาจเป็นชื่อเว็บ: คำอังกฤษเดี่ยว ๆ และคำอังกฤษที่เขียนติดกัน (siam paragon → siamparagon) กับชื่อเรื่องทุกคำ
export const brandOf = Q => { const en = Q.said.filter(w => /^[a-z][a-z0-9]{1,30}$/.test(w)), two = en.slice(0, -1).map((w, i) => w + en[i + 1]), hard = Q.hard.filter(t => !t.ask && Q.subj.includes(t.w) && !/^=?v?\d/.test(t.w) && !ASKED.test(t.w)); const known = officialOf(Q.raw); return { known, hosts: known.map(x => x.host), names: [...two.map(w => ({ w, two: 1 })), ...[...new Set(en)].filter(w => w.length > 2 && !GENERIC.test(w)).map(w => ({ w }))].slice(0, 6), words: hard.map(t => ({ w: t.w, alt: t.alt })).slice(0, 5) }; };
const ASKED = /^=?(?:ติดต่อ|สาขา|เทอม|แพ็กเกจ|โมง|เวลา|งาน|สมัครงาน|ตั๋ว|บัตร|ค่า|ที่อยู่|แผนที่|เว็บ|เว็บไซต์|บริษัท|ร้าน|open|clos|plan|ticket|store|branch|contact|hour)$/;
const GENERIC = /^(?:thai|thailand|bangkok|phuket|pattaya|chiang|mai|krabi|samui|hua|hin|japan|tokyo|korea|china|hotels?|flights?|price|pricing|cost|plans?|contact|phone|address|about|hours?|opening|store|stores|shop|branch|promo|promotion|discount|free|best|cheap|buy|jobs?|career|refund|return|warranty|shipping|delivery|email|location|what|does|how|much|who|owns|is|the|for|and|in|of|rtx|gtx|pro|max|plus|ultra|mini|air|ram|ssd|usb|led|new|vs|or)$/;
const NOSITE = { blocked: 'does not let automated readers in, so nothing here comes from that site.', asked: 'asks AI tools in its robots.txt not to read it, so nothing here comes from that site.', junk: 'is the kind of site we do not read (gambling, adult or pirated content).', empty: 'draws its pages with scripts, so there was no text to read.', silent: 'does not answer our reader.', down: 'could not be opened just now.', slow: 'took too long to answer just now.' }; // บอกโมเดลตรง ๆ ว่าเว็บที่ถามถึงอ่านไม่ได้เพราะอะไร ไม่อย่างนั้นมันเดา
// draft = เริ่มค้นล่วงหน้าตอนลูกค้ายังพิมพ์ (สั้นกว่า) · deep = Deep Research: รอเปิดหน้าให้ครบกว่า และให้เนื้อหาแต่ละหน้ายาวเท่ากัน
export async function ownSearch(env, q, { draft = false, deep = false, now = Date.now(), k = 8, call = indexCall(env), fresh = false, trace = null, see = null } = {}) {
  const Q = parseQuery(q, now), E = inEnglish(q, now); if (!Q.terms.length) return { results: [], weak: true }; // E = คำถามเรื่องโค้ดที่ถามเป็นภาษาไทย ฉบับอังกฤษ
  const span = spanOf(Q), { sites: named, rest } = draft ? { sites: [], rest: '' } : namedSites(q), R = named.length ? parseQuery(rest || named[0].host, now) : null; // เอ่ยชื่อเว็บ: เปิดเว็บนั้นตอนนี้เลย ไม่ว่าจะมีในคลังหรือไม่ · R = คำถามที่ตัดชื่อเว็บออก
  let why = ''; const make = async () => {
    const t0 = Date.now(), T = Q.hard.map(t => ({ w: t.w, alt: t.alt, ask: t.ask })), wait = draft ? 1600 : deep ? 4000 : 2400;
    const seen = [], look = hs => { for (const h of hs) { const b = String(h || '').replace(/^www\./, ''); if (b && !seen.includes(b)) seen.push(b); } if (seen.length) see?.(seen.slice(0, 8)); }; // บอกหน้าเว็บว่ากำลังเปิดเว็บไหน
    const go = (list, text, end, guess) => (look(list.filter(s => s.st !== 'blocked' && s.st !== 'asked').map(s => s.host)), 1) && Promise.all(list.map(s => (s.st === 'blocked' || s.st === 'asked' ? { host: s.host, no: s.st, guess, sure: s.sure, known: s.known } : readSite(s, without(text, s.cut), { remember, openPage, until: t0 + end, quiet: !!guess && !s.known }).then(g => ({ ...g, guess, sure: s.sure, known: s.known }), () => ({ host: s.host, no: 'down', guess, known: s.known }))))); let visits = null, lone = null; // lone = ชื่อที่คลังไม่รู้จัก { parts, says, found, shut }
    // เว็บของชื่อที่คลังไม่รู้จัก: อ่านเว็บที่ตรงที่สุดทั้งหน้าแรกกับหน้าที่ตอบคำถาม เว็บชื่อเดียวกันที่เหลือส่งแค่หน้าแรก
    const byName = async (N, text, end, near) => {
      const q0 = parseQuery(without(text, N.says) || N.says || N.parts.join(' '), now), r = await findByName(N, q0, { remember, until: t0 + end - 1800, idf: await soon(ranked.then(x => x.idf), near ? 0 : 1500, {}), near }); if (near && !r.sites.length) return null;
      lone = { ...N, says: N.says || N.parts.join('-'), found: r.sites.map(s => s.host), shut: r.shut }; look(lone.found);
      return Promise.all(r.sites.map(({ host, S }, i) => (i ? Promise.resolve({ host, nth: i, title: S.title, th: S.th, about: true, pages: [{ url: S.url, title: S.title, text: [S.desc, S.text].filter(Boolean).join('\n').slice(0, 900), at: 0, home: 1 }] }) : readSite({ host, S }, without(text, N.says), { remember, openPage, until: t0 + end, max: 3, quiet: true })).then(g => ({ ...g, host, guess: true, sure: true, lone: true }), () => ({ host, no: 'down', guess: true }))));
    };
    // ไม่ได้เขียนชื่อเว็บ แต่ถามถึงแบรนด์หรือหน่วยงาน (ราคา เบอร์โทร คืออะไร) หรือคลังตอบได้ไม่ดี: หาเว็บทางการของชื่อนั้นแล้วเปิดดูด้วย
    const near = named.length === 1 && !named[0].only && !named[0].path ? splitName(q, named[0].host) : null;
    const want = wantsSite(Q.text), B = named.length || draft || Q.site.length ? null : brandOf(Q); let told; const ranked = new Promise(r => { told = r; });
    if (named.length) visits = (async () => {
      const end = deep ? 11000 : 6500, hit = near && (await byName(near, q, end, true) || (await byName(near, q, end, false)).filter(g => !g.no)); if (hit?.length) return hit; lone = null; // "Zub Ai.dev" = zub-ai.dev ไม่ใช่ ai.dev
      const l = await go(named, rest, end), N = l.length === 1 && l[0].no === 'down' && !named[0].path && !isTop(named[0].host) ? partsOf(named[0].host) : null; if (!N) return l; // พิมพ์ที่อยู่ผิดนิดเดียว: ลองสะกดแบบอื่น
      const more = await byName(N, rest || N.parts.join(' '), end + 1500, false); if (!lone.found.length) lone = null; return [...l, ...more.filter(g => !g.no)];
    })();
    if (B && (B.hosts.length || B.names.length || B.words.length)) visits = soon(call('who', B, 1400).catch(() => null), 1500, null).then(async w => {
      const all = w?.hosts || [], first = B.known.map(x => all.find(h => h.name === x.host) || { name: x.host, s: 3, sure: true, n: 1 }), l = [...first, ...(first.length ? [] : all)].filter(h => !['off', 'junk', 'moved'].includes(h.st) && !(h.fail > 1 && !h.n)), visit = x => go(x.map(h => ({ host: h.name, st: h.st, sure: h.sure, known: h.s >= 3, cut: h.s >= 3 ? B.known.find(x => x.host === h.name)?.name : h.sure ? h.q : '' })), q, deep ? 11000 : 5200, true);
      const dead = first.find(h => h.fail > 1 && !h.n); if (want && dead && !l.length) return [{ host: dead.name, no: 'silent', guess: true, known: true }]; // เว็บราชการหลายแห่งไม่รับการเชื่อมต่อจากต่างประเทศ: ไม่ต้องรอซ้ำทุกครั้ง แต่บอกที่อยู่ให้ลูกค้าไปต่อเองได้
      if (want && l[0]?.s >= 3) return visit(l.slice(0, 1)); const { strong, pick, idf, n } = await ranked, N = l[0]?.sure ? null : rareName(Q.said, idf, topSite, n, q);
      if (N) { const got = (await byName(N, q, deep ? 11000 : 7000, false)).filter(g => !g.no); if (got.length) return got; }
      if (strong && (!want || (l[0]?.kind === 'code' && !Q.answer))) return []; // เว็บสำหรับนักพัฒนา: คู่มือในคลังพอแล้ว ยกเว้นถามราคาหรือเบอร์ติดต่อ
      const t = B.names.map(n => (n.two || (idf[stem(n.w)] ?? 9) >= (isThai(Q.text) || Q.brand?.has(stem(n.w)) ? 3.5 : 5.3) ? topSite(n.w) : '')).find(Boolean); if (t && !l[0]?.sure) return visit([{ name: t, sure: true, q: bareHost(t).split('.')[0] }]); // ชื่อตรงกับเว็บดังแน่กว่าเดาจากคำบนหน้า
      if (l.length) return visit(l.filter(h => h.s >= l[0].s - .15 && pick.filter(p => p.host === h.name).length < 2).slice(0, 2));
      return [];
    });
    const inSite = named.length && R.hard.length && !Q.site.length ? soon(call('find', { terms: R.hard.map(t => ({ w: t.w, alt: t.alt, ask: t.ask })), model: R.model, sites: named.map(s => s.host), k: 12 }, 3400).catch(() => null), 3500, null) : null;
    const [ix, live, ex] = await Promise.all([soon(call('find', { terms: T, model: Q.model, days: span, sites: Q.site, k: 40 }, 3400).catch(e => { why = String(e.message).replace(/"[^"]*"/g, '"…"').slice(0, 120); return null; }), 3500, null), soon(liveFacts(Q, { timeout: wait, call }), wait + 200, []), E && soon(call('find', { terms: E.hard.map(t => ({ w: t.w, alt: t.alt, ask: t.ask })), model: E.model, days: span, sites: Q.site, k: 40 }, 3400).catch(() => null), 3500, null)]), t1 = Date.now(), idf = ix?.idf || {};
    const deepIn = (await inSite)?.hits || [], had = new Set(deepIn.map(h => h.url)); // หน้าของเว็บที่เอ่ยชื่อซึ่งมีในคลังอยู่แล้ว
    const all = [...deepIn, ...(ix?.hits || []).filter(h => !had.has(h.url))], en = ex?.hits?.length ? new Map(ex.hits.map(h => [h.url, h])) : null, part = E ? .6 + .4 * E.sure : 1;
    // หน้าไทยเทียบกับคำถามที่ลูกค้าเขียน หน้าอังกฤษเทียบกับฉบับอังกฤษ แล้วเรียงรวมกัน
    const list = !en ? rank(all, Q, idf, now) : [...rank([...all.filter(h => h.th), ...ex.hits.filter(h => h.th && !all.some(x => x.url === h.url))], Q, idf, now), ...rank([...ex.hits.filter(h => !h.th), ...all.filter(h => !h.th && !en.has(h.url))], E, ex.idf, now).map(h => ({ ...h, q: E, v: ex.idf, pre: h.pre * part, part }))].sort((a, b) => b.pre - a.pre), pick = spread(list, draft ? 6 : deep ? 12 : 9), left = Math.max(1200, (draft ? 3200 : deep ? 9000 : 4600) - (t1 - t0));
    told({ pick, idf, n: ix?.n || 1e9, strong: live.some(f => !f.soft) || list.slice(0, 4).filter(h => Math.max(h.lr, .8 * h.tr) * (.35 + .65 * h.on) >= .5).length >= 2 });
    look(pick.map(h => h.host)); const opened = await gather(pick.map(h => openPage(h.url, Math.min(left, deep ? 6000 : 2600))), { min: draft ? 3 : deep ? 9 : 5, grace: deep ? 1500 : 500, max: left }), t2 = Date.now(), pages = opened.map(p => (p?.gone ? null : p)), gone = pick.filter((h, i) => opened[i]?.gone);
    if (gone.length) call('gone', { uids: gone.map(h => pageId(h.url)) }).catch(() => {}); // ถอดออกจากคลังด้วย
    const m = matcher(Q, idf), yrs = yearsOf(Q), cand = pick.flatMap((h, i) => { if (opened[i]?.gone) return []; // หน้าที่หายไปแล้วไม่ส่งให้ใคร
      const p = pages[i], A = h.q || Q, ow = owner(A, h.url), x = p ? passages(p.text, A, { max: deep ? 2500 : 1900, idf: h.v || idf, title: `${ow.names.join(' ')} ${h.title}` }) : null, at = p?.at || h.at, past = oldRound(Q, at, yrs.some(y => (h.title + ' ' + (x?.text || h.lead)).includes(y))), on = (x ? Math.max(onOf(x, ow.by), h.on) : h.on) * (past ? .7 : 1), rel = Math.max(x ? x.best : h.lr, .8 * h.tr, x && A.hard.length > 6 ? .85 * x.cov : 0) * (.35 + .65 * on) * (h.part || 1); // คำค้นยาว: ท่อนเดียวมีไม่ครบทุกคำ จึงดูทุกท่อนที่เลือกมารวมกันด้วย
      const age = at ? Math.max(0, now - at) / DAY : 400, s = (.5 * (x ? x.best : h.lr) + .14 * (x ? x.cov : h.lr) + .24 * h.tr) * (.4 + .6 * on) + .12 * h.w + (span ? .2 * Math.exp(-age / span) - (age > span * 4 ? .1 : 0) : .03 / (1 + age / 365)) + .16 * h.own - (p ? 0 : .1);
      return { title: h.title, url: h.url, body: x?.text || h.lead, cut: x?.cut, at, s: s * (h.part || 1) * (h.sold ? .7 : 1), rel, on, open: !!p };
    });
    for (const f of live) {
      if (!f.soft) { cand.push({ title: f.title, url: f.url, body: f.content, at: f.at || now, s: 2, rel: 1, live: true, open: true }); continue; }
      const x = passages(f.content, Q, { max: 1200, idf, title: f.title }), tr = m(words(f.title, 200)).rel, on = onOf(x, 0), k2 = .4 + .6 * on; cand.push({ title: f.title, url: f.url, body: x.text, at: 0, s: (.5 * x.best + .14 * x.cov + .24 * tr) * k2 + .07, rel: Math.max(x.best, .8 * tr) * k2, on, open: true });
    }
    const notes = []; for (const g of visits ? await visits.catch(e => { console.log('search visits', e?.message); return []; }) : []) {
      const A = g.guess ? Q : R, uids = new Set(g.no ? [] : g.pages.map(p => pageId(p.url))), own = c => bareHost(hostOf(c.url)) === bareHost(g.host); let best = 0; if (g.no) { if (!g.guess || g.known || (g.sure && ['blocked', 'asked'].includes(g.no))) notes.push(`${g.host}${g.known ? ', the official site,' : ''} ${NOSITE[g.no] || NOSITE.down}`); continue; }
      for (let i = cand.length - 1; i >= 0; i--) if (!cand[i].live && uids.has(pageId(cand[i].url))) cand.splice(i, 1); // หน้าเดียวกันที่มาจากคลัง: ใช้ฉบับที่เพิ่งเปิด
      if (g.lone) for (const p of g.pages) p.lone = 1; for (const p of g.pages) { // aim = หน้าราคา หน้าติดต่อ ฯลฯ ที่เลือกมาตามสิ่งที่ถาม: ถือว่าตรงแม้หน้าเขียนคนละภาษากับคำถาม
        const x = g.about ? null : passages(p.text, A, { max: deep ? 2500 : 1900, idf, aim: p.aim, title: `${g.host.split('.').join(' ')} ${g.title} ${p.title}` }), got = x ? Math.max(x.best, .85 * x.cov) * (.35 + .65 * x.on) : p.home ? .95 : .9, rel = p.aim ? Math.max(got, A.answer?.test(x?.text || '') ? .8 : .62) : p.lone && p.home ? Math.max(got, .85) : got;
        best = Math.max(best, rel); if (g.guess && rel < .3) continue; cand.push({ title: p.title || g.title, url: p.url, lone: g.lone, body: !x ? p.text.slice(0, 2400) : (p.aim || (p.lone && p.home)) && x.text.length < 500 ? `${x.text}\n...\n${p.text.slice(0, 1300)}` : x.text, at: p.at, s: (g.lone ? .8 - .3 * (g.nth || 0) : g.guess && !g.known ? .25 : .45) + rel - (p.home && x ? .1 : 0), rel, on: x ? x.on : 1, open: true });
      }
      for (const c of cand) if (own(c) && !uids.has(pageId(c.url))) best = Math.max(best, c.rel); if (best < .34 && !g.guess) notes.push(`${g.host} was opened, but none of the pages read there clearly answers this.`);
      if (named.some(s => s.only)) for (let i = cand.length - 1; i >= 0; i--) if (!named.some(s => bareHost(hostOf(cand[i].url)).endsWith(bareHost(s.host)))) cand.splice(i, 1);
      if ((!g.guess || g.sure) && !junk(g.title)) call('links', { asked: [g.host], sure: isTop(g.host) ? [g.host] : [] }).catch(() => {}); // เปิดได้และไม่ใช่เว็บขยะ: ถ้ามีเว็บอื่นลิงก์ไปหาอยู่แล้ว ตัวเก็บจะตามไปอ่าน
    }
    let stop = false; if (lone) { // หน้าที่ไม่ได้พูดถึงชื่อนั้นเลยไม่ใช่คำตอบ: ไม่ส่งไปให้โมเดลเดาจากเรื่องอื่น
      const says = saysName(lone.parts), kept = cand.filter(c => c.lone || says(`${c.title}\n${c.url}\n${c.body}`)), name = `"${lone.says}"`; if (kept.length || (lone.clear !== false && !(E || IDS.test(q)))) { cand.length = 0; cand.push(...kept); stop = !kept.length; }
      const [one, ...same] = lone.found, shutNote = lone.shut.length ? ` ${lone.shut.join(', ')} ${lone.shut.length > 1 ? 'exist' : 'exists'} but could not be read (refuses automated readers, or did not answer), so whose site it is could not be checked.` : '';
      notes.push(one ? `Our index does not know ${name}; ${one} was found by trying the name as an address.${same.length ? ` Other sites use the same name (${same.join(', ')}) and may belong to other companies: go by what the user described and say which one you mean.` : ''}`
        : stop ? `No page we could read mentions ${name}, and no website we can read answers at the usual addresses for that name.${shutNote} Do not search for it again in other words (one more search is fine only if the name was misspelled). Tell the user plainly that you could not find it and ask for the full address of the site.` : `None of the usual addresses for ${name} led to its own site.${shutNote}`);
    }
    cand.sort((a, b) => b.s - a.s); const top = Math.max(0, ...cand.map(c => (c.live ? 0 : c.rel))), once = new Set(), uniq = cand.filter(c => { const t = c.body.replace(/^##+ .*$|^\.{3}$/gm, '').replace(/\s+/g, '').slice(0, 160); return t.length < 80 || (!once.has(t) && once.add(t)); }), fit = uniq.filter(c => c.live || c.rel >= Math.max(E ? .3 : .34, (E ? .3 : .45) * top)), good = (fit.length ? fit : uniq.slice(0, 2)).slice(0, k), size = i => (deep ? 2500 : SIZE[i] || 500);
    const results = good.map((c, i) => ({ title: c.title.slice(0, 200), url: c.url, content: `${c.live ? `(live ${iso(c.at)} ${new Date(c.at + 7 * 36e5).toISOString().slice(11, 16)} Thai time) ` : c.at ? `(${iso(c.at)}) ` : ''}${cutAt(c.cut ? c.cut(size(i)) : c.body, size(i))}` }));
    if (trace) Object.assign(trace, { ms: Date.now() - t0, find: t1 - t0, open: t2 - t1, ix: ix?.ms, n: ix?.n, hits: ix?.hits?.length || 0, opened: pages.filter(Boolean).length, tried: pick.length, cand: cand.slice(0, 10).map(c => [+c.s.toFixed(2), +c.rel.toFixed(2), c.open ? 1 : 0, c.title.slice(0, 60), c.url, +(c.on ?? 1).toFixed(2)]) });
    const note = notes.join(' '); if (!ix && !results.length) return { results, weak: true, down: 'index ' + (why || 'timeout'), note };
    return { results, note, ...(stop && { stop }), weak: !good.some(c => c.live) && !(Math.max(0, ...good.slice(0, 3).map(c => c.rel)) >= .5) };
  };
  return fresh ? make() : remember('q', `${draft ? 'd' : deep ? 'r' : 'f'}|${k}|${Q.raw.toLowerCase()}`, v => (v.down ? 0 : v.weak ? 60 : span || v.results.some(r => r.content.startsWith('(live')) ? 180 : 1800), make);
}
const cutAt = (s, n) => { const t = String(s || '').trim(); if (t.length <= n) return t; const c = t.slice(0, n), i = Math.max(c.lastIndexOf('\n'), c.lastIndexOf(' ')); return c.slice(0, i > n * .7 ? i : n) + ' ...'; };

// ---------- วัดผลและเติมคลังจากภายนอก ----------
// เปิดได้เฉพาะตอนที่มี settings.search_token = "<sha256 ของ token>:<หมดอายุ ms>" · ไม่มีแถวนี้ = 404 เหมือนไม่มีที่อยู่นี้
export async function searchProbe(env, req) {
  const tok = req.headers.get('x-search-token') || '', row = await env.DB.prepare("SELECT value FROM settings WHERE key='search_token'").first().catch(() => null), [hash, exp] = String(row?.value || '').split(':');
  const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tok)))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (!tok || !hash || hex !== hash || Date.now() > +exp) return err('ไม่พบ', 404);
  const b = await req.json().catch(() => ({}));
  if (b.op === 'search') { const trace = {}, r = await ownSearch(env, String(b.q || ''), { fresh: true, trace }); return json({ ...r, trace }); }
  if (b.op === 'page') { const r = await grab(String(b.url || ''), { timeout: 9000, max: 600000 }); return json({ status: r.status, wall: r.wall, err: r.err, type: r.type, size: r.text.length }); }
  if (b.op === 'crawl') return json(await crawlTick(env, { ms: Math.min(50000, +b.ms || 20000), lanes: Math.min(20, +b.lanes || 14) }));
  if (['stats', 'hosts', 'bulk', 'find', 'sethost', 'gone', 'plan', 'limit', 'seed', 'grow', 'who'].includes(b.op)) return json(await indexCall(env)(b.op, b.body || {}));
  return err('op', 400);
}
