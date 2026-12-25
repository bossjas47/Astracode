// ---------- ตัวค้นเว็บของเราเอง: เว็บที่คำถามเอ่ยชื่อ ----------
// คลังมีเฉพาะเว็บในรายชื่อ แต่คนถามถึงเว็บไหนก็ได้ (jib.co.th ราคา RTX 5090, site:notion.com pricing)
// จึงเปิดเว็บนั้นตอนที่ถามเลย: robots.txt → หน้าแรกกับแผนผังเว็บ → ช่องค้นหาที่เว็บประกาศให้โปรแกรมใช้ → หน้าที่ตรงคำถามไม่กี่หน้า
// มารยาทเดียวกับตัวเก็บ: robots.txt ห้ามตรงไหนไม่เปิดตรงนั้น ประตูที่ปิดไม่หาทางอ้อม ไม่กรอกฟอร์ม
import { grab, junk, otherLang } from './searchbot.js';
import { bareHost, cleanUrl, factsOf, hostOf, isThai, jumpOf, matcher, pageId, parseQuery, parseRobots, parseSitemap, robotsAllow, slugText, unent, words } from './webtext.js';

const soon = (p, ms, v) => Promise.race([p, new Promise(r => setTimeout(() => r(v), Math.max(0, ms)))]);
const FILE = /\.(?:js|jsx|ts|tsx|mjs|cjs|json|py|md|sh|rs|cs|cpp|php|rb|lua|sql|html?|css|scss|vue|svelte|ya?ml|toml|ini|cfg|conf|env|lock|log|txt|csv|xml|pdf|docx?|xlsx?|pptx?|png|jpe?g|gif|svg|webp|ico|mp[34]|wav|zip|gz|tar|exe|dll|apk|dmg|iso|bat|ps1|java|kt|swift|go|c|h)$/i; // next.js, main.py: ชื่อไฟล์หรือชื่อเครื่องมือ
const OURS = /(?:^|\.)hypatir\.dev$/i; // Worker เปิดที่อยู่ของตัวเองไม่ได้
// ในคำถามเขียนโค้ดมีจุดเต็มไปหมด (res.body, os.path, system.net) จึงนับเฉพาะนามสกุลเว็บที่คนใช้จริง · เขียน https://, www. หรือ site: นำหน้า นับทุกนามสกุล
const TLD = /\.(?:com|net|org|io|dev|app|ai|co|info|biz|edu|gov|int|me|tv|gg|so|to|ly|fm|is|cc|us|uk|ca|au|nz|sg|my|in|eu|de|fr|jp|kr|cn|tw|hk|vn|ph|ch|nl|se|no|dk|fi|it|es|pt|pl|ru|br|mx|th|asia|tech|cloud|online|site|store|shop|blog|news|wiki|xyz|live|pro|page|club|studio|agency|digital|games|today|world|life|tools|software|solutions|space|fun|art|bank|clinic|school|academy|travel|hotel|cafe)$/i;
const CODEY = /^(?:asp|vb|ado|ml|system|res|req|app|user|this|self|window|document|console|process|os|fs|np|pd|df|e|i)\.[a-z]+$|^(?:socket|discord)\.io$/i, REAL = /^(?:www\.)?(?:obsidian\.md|docs\.rs|bun\.sh|brew\.sh)$/i;
const NAMED = /(?<![\w@.-])(?:site:\s?)?(?:https?:\/\/)?((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,20})(?![\w@-]|\.\w)(\/[^\s"'<>\u0E00-\u0E7F]*)?/gi;
// ชื่อเว็บที่เขียนไว้ในคำถาม (ไม่เกิน 2) กับคำถามที่ตัดชื่อเว็บออกแล้ว
export function namedSites(raw) {
  const sites = [], rest = String(raw || '').replace(NAMED, (m, h, path = '') => {
    const host = h.toLowerCase(), sure = /^(?:site:|https?:|www\.)/i.test(m); if (OURS.test(host) || !cleanUrl('https://' + host) || !(sure || REAL.test(host) || (!FILE.test(host) && !CODEY.test(host) && TLD.test(host)))) return m;
    if (sites.length < 2 && !sites.some(x => bareHost(x.host) === bareHost(host))) sites.push({ host, path: path.length > 1 ? path : '', only: /^site:/i.test(m) }); return ' ';
  });
  return { sites, rest: rest.replace(/\s+/g, ' ').trim() };
}

const plain = s => unent(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const SKIP = /\.(?:jpe?g|png|gif|webp|svg|ico|css|js|mjs|json|xml|rss|zip|gz|rar|7z|exe|dmg|apk|mp[34]|webm|woff2?|ttf|docx?|xlsx?|pptx?|csv|pdf)$|\/(?:login|signin|sign-in|signup|register|cart|checkout|account|wp-admin|wp-login|feed|share|print|cdn-cgi|logout|wishlist|compare)(?:\/|$)/i;
// ลิงก์ในเว็บเดียวกันพร้อมข้อความบนลิงก์ · ลิงก์เดียวกันหลายที่ใช้ข้อความที่ยาวสุด (ชื่อสินค้ามักอยู่ใต้รูป)
export function anchors(html, url, max = 700) {
  const out = new Map(), host = bareHost(hostOf(url));
  for (const m of String(html || '').matchAll(/<a\b([^>]*)>([^]{0,3000}?)<\/a\s*>/gi)) {
    const href = /\bhref\s*=\s*(?:"([^"]+)"|'([^']+)')/i.exec(m[1]), u = href && cleanUrl(unent(href[1] ?? href[2]), url); if (!u || bareHost(hostOf(u)) !== host || SKIP.test(new URL(u).pathname)) continue;
    const t = (plain(m[2]) || plain(/\b(?:title|aria-label)\s*=\s*"([^"]+)"/i.exec(m[1])?.[1]) || plain(/\balt\s*=\s*"([^"]+)"/i.exec(m[2])?.[1])).slice(0, 200), was = out.get(u);
    if (was === undefined && out.size >= max) break; if (was === undefined || t.length > was.length) out.set(u, t);
  }
  return [...out];
}
// ช่องค้นหาที่เว็บเขียนบอกเครื่องค้นไว้ใน JSON-LD (schema.org SearchAction): https://example.com/?s={search_term_string}
export function searchBox(html, url) {
  for (const s of String(html || '').matchAll(/<script\b[^>]*ld\+json[^>]*>([^]*?)<\/script\s*>/gi)) {
    if (!/SearchAction/.test(s[1])) continue; const m = /"((?:https?:|\\?\/)(?:[^"\\]|\\.){1,300}?\{[\w-]+\}(?:[^"\\]|\\.)*)"/.exec(s[1]); if (!m) continue;
    const t = unent(m[1].replace(/\\\//g, '/').replace(/\\u0026/g, '&')), u = cleanUrl(t.replace(/\{[\w-]+\}/, 'QQQ'), url); if (u && u.includes('QQQ') && bareHost(hostOf(u)) === bareHost(hostOf(url))) return u;
  }
  return '';
}

const shut = r => (r.wall || [401, 403, 451].includes(r.status)) && !r.store;
// ทำความรู้จักเว็บหนึ่งครั้งแล้วจำไว้ 30 นาที · no = blocked (ปิดประตูใส่บอต) asked (ขอไม่ให้ AI ค้น) down (เปิดไม่ได้) junk (เว็บพนันหรือเว็บละเมิดลิขสิทธิ์)
export const meetSite = (host, remember) => remember('site', host, v => (v?.no === 'down' ? 60 : 1800), async () => {
  const door = async h => {
    const r = await grab(`https://${h}/robots.txt`, { timeout: 2400, max: 300000, accept: 'text/plain,*/*;q=0.5' }); if (shut(r)) return { no: 'blocked' }; if (!r.status || r.status === 429 || r.status >= 500) return { no: 'down' };
    const R = parseRobots(r.status === 200 && !/<html|<!doctype/i.test(r.text.slice(0, 400)) ? r.text : ''); return R.no || !robotsAllow(R.rules, '/') ? { no: 'asked' } : R;
  };
  let at = host, R = await door(at); if (R.no === 'down') { const other = at.startsWith('www.') ? at.slice(4) : 'www.' + at, again = await door(other); if (again.no !== 'down') { at = other; R = again; } }
  if (R.no) return { host, no: R.no };
  const map = u => grab(u, { timeout: 2600, max: 900000, accept: '*/*' }).then(r => (r.status === 200 ? parseSitemap(r.text) : null), () => null);
  const maps = R.maps.filter(u => bareHost(hostOf(u)) === bareHost(at)), first = map(maps[0] || `https://${at}/sitemap.xml`);
  let home = await grab(`https://${at}/`, { timeout: 4200, max: 1200000, part: true }); const to = home.status === 200 && home.text.length < 6000 ? jumpOf(home.text, home.url) : ''; if (to) home = await grab(to, { timeout: 2600 }); // หน้าแรกที่มีไว้ส่งต่อ
  if (shut(home)) return { host, no: 'blocked' }; if (home.status !== 200 || !home.text) return { host, no: 'down' };
  const base = home.url || `https://${at}/`; let rules = R.rules; if (bareHost(hostOf(base)) !== bareHost(at)) { const D = await door(hostOf(base)); if (D.no) return { host, no: D.no }; rules = D.rules; } // ย้ายบ้าน: ใช้กฎของบ้านใหม่
  const f = factsOf(home, base); if (junk(f.title, f.desc)) return { host, no: 'junk' };
  const s = await soon(first, 1500, null), urls = (s?.urls || []).slice(0, 4000).map(x => x.url), subs = (s?.maps || []).map(x => x.url);
  return { host: hostOf(base), url: base, rules, title: f.title, text: f.text.slice(0, 24000), desc: f.desc, th: f.lang === 'th', links: anchors(home.text, base), find: searchBox(home.text, base), urls, subs: subs.length ? subs.slice(0, 60) : maps.slice(1, 30) };
});

// คำถามแบบนี้ หน้าที่มีคำตอบมักชื่อแบบนี้
const WHERE = [
  [/เบอร์|โทร|ติดต่อ|ที่อยู่|อีเมล|แผนที่|สาขา|กี่โมง|เวลา(?:เปิด|ปิด|ทำการ)|เปิดปิด|contact|phone|address|email|\bhours?\b|location|branch/i, /contact(?![ -]?lens)|ติดต่อ|about|เกี่ยวกับ|branch|สาขา|location|(?:our|find)[ -]?stores?\b|\/stores?(?:[/|]|$)|เวลา(?:ทำการ|เปิด)|opening/i],
  [/ราคา|แพ็กเกจ|แพคเกจ|แพ็คเกจ|ค่าบริการ|ค่าธรรมเนียม|ค่าใช้จ่าย|ค่าเทอม|กี่บาท|pric|cost|\bplans?\b|\bfees?\b|how much/i, /pric|\bplans?\b|packages?\b|ราคา|แพ็กเกจ|แพคเกจ|แพ็คเกจ|ค่าบริการ|ค่าธรรมเนียม|ค่าเทอม|อัตรา|\brates?\b|\bfees?\b|tickets?\b/i],
  [/คืออะไร|เว็บอะไร|บริษัทอะไร|เกี่ยวกับ|ทำอะไร|เจ้าของ|ก่อตั้ง|น่าเชื่อถือ|what is|what does|about|who owns|founded|legit/i, /about|เกี่ยวกับ|company|profile|who-we-are|รู้จัก|our-story/i],
  [/สมัครงาน|ร่วมงาน|รับสมัคร|ตำแหน่ง|career|\bjobs?\b|hiring/i, /career|\bjobs?\b|ร่วมงาน|สมัครงาน|recruit/i],
  [/คืนสินค้า|คืนเงิน|เคลม|ประกัน|refund|return|warranty/i, /refund|return|warranty|polic|คืนสินค้า|คืนเงิน|เคลม|ประกัน|นโยบาย|faq/i],
  [/จัดส่ง|ค่าส่ง|ส่งของ|ส่งฟรี|shipping|delivery/i, /ship|deliver|จัดส่ง|การส่ง|faq/i],
  [/โปรโมชั่น|ส่วนลด|โค้ดส่วนลด|promo|discount|coupon/i, /promo|โปรโมชั่น|discount|deal|sale|coupon|ส่วนลด/i],
];
const join = ws => ws.reduce((a, w) => a + (a && !(isThai(a.at(-1)) && isThai(w[0])) ? ' ' : '') + w, '');
// อ่านเว็บที่ถูกเอ่ยชื่อให้ตรงคำถาม · คืน { host, no } หรือ { host, title, th, pages: [{ url, title, text, at }] } เรียงตามที่น่าจะมีคำตอบ
export const wantsSite = text => WHERE.some(x => x[0].test(text)); // ถามราคา เบอร์โทร เวลาเปิด: คำตอบอยู่ในเว็บของเจ้าของเรื่อง
export async function readSite({ host, path = '' }, rest, { remember, openPage, until, idf = {}, max = 4 }) {
  const left = () => until - Date.now(), S = await soon(meetSite(host, remember).catch(() => null), left() - 300, undefined); if (S === undefined || !S) return { host, no: 'slow' }; if (S.no) return { host, no: S.no };
  const Q = parseQuery(rest), hard = Q.hard.filter(t => !t.ask), m = matcher(Q, idf), mine = u => bareHost(hostOf(u)) === bareHost(S.host), allow = u => { const x = new URL(u); return robotsAllow(S.rules, x.pathname + x.search); };
  const look = WHERE.filter(x => x[0].test(rest)).map(x => x[1]), seen = new Set([pageId(S.url)]), home = { url: S.url, title: S.title, text: [S.desc, S.text].filter(Boolean).join('\n'), at: 0, home: 1 };
  const aimed = ([u, t]) => look.some(re => re.test(t) || re.test(slugText(u)) || re.test(new URL(u).pathname)), deep = u => new URL(u).pathname.split('/').filter(x => x && !/^[a-z]{2}(?:[-_][a-z]{2})?$/i.test(x)).length;
  const score = x => (hard.length ? m(words(`${x[1]} | ${slugText(x[0])}`, 400)).rel : 0) + (aimed(x) ? .5 - .07 * Math.min(4, deep(x[0])) : 0); // หน้าราคาหลักอยู่ตื้น (/pricing) บทความเรื่องราคาอยู่ลึก (/blog/…)
  const best = (list, n, min) => list.map(x => ({ x, s: score(x) })).filter(o => o.s >= min && mine(o.x[0]) && allow(o.x[0]) && !otherLang(o.x[0], S.host)).sort((a, b) => b.s - a.s).filter(o => { const id = pageId(o.x[0]); return !seen.has(id) && seen.add(id); }).slice(0, n);
  const jobs = [], open = (u, t, aim) => jobs.push(openPage(u, Math.min(3200, left())).then(p => (p && !p.gone ? { url: u, title: p.title || t, text: p.text, at: p.at || 0, aim } : null), () => null));
  if (path) { const u = cleanUrl(path, S.url); if (u && allow(u)) { seen.add(pageId(u)); open(u, '', true); } }
  // แผนผังย่อย: เปิดไม่เกิน 2 ไฟล์ เลือกไฟล์ที่ชื่อบอกว่าเป็นหน้าเนื้อหาหรือสินค้า
  const kids = !S.urls.length && S.subs.length && hard.length ? S.subs.filter(u => mine(u) && !/image|video|tag|author|categor/i.test(u)).sort((a, b) => /product|page|post|article|content/i.test(b) - /product|page|post|article|content/i.test(a)).slice(0, 2) : [];
  const more = Promise.all(kids.map(u => remember('map', u, 1800, () => grab(u, { timeout: Math.min(2400, left()), max: 1500000, accept: '*/*' }).then(r => (r.status === 200 ? parseSitemap(r.text).urls.slice(0, 6000).map(x => x.url) : []), () => [])).catch(() => [])));
  const soft = new Set(Q.hard.filter(t => t.ask).flatMap(t => [t.w.replace('=', ''), ...t.alt])), ask = hard.length ? join(Q.key.filter(w => !soft.has(w))).slice(0, 80) : '', box = S.find && ask ? S.find.replace('QQQ', encodeURIComponent(ask)) : '';
  const found = box && allow(box) ? grab(box, { timeout: Math.min(3000, left()) }).then(r => (r.status === 200 && r.text && mine(r.url || box) ? { url: r.url || box, f: factsOf(r, box), links: anchors(r.text, r.url || box) } : null), () => null) : null;
  for (const o of best(S.links, max, .25)) open(...o.x, aimed(o.x));
  const [subs, hit] = await Promise.all([soon(more, left() - 1500, []), found ? soon(found, left() - 1200, null) : null]), menu = new Set(S.links.map(x => x[0]));
  for (const o of best([...(hit?.links || []).filter(x => !menu.has(x[0])), ...S.urls.map(u => [u, '']), ...subs.flat().map(u => [u, ''])], Math.max(2, max - jobs.length + 1), .3)) open(...o.x, aimed(o.x));
  const pages = (await Promise.all(jobs.map(p => soon(p, left(), null)))).filter(Boolean); if (hit && hit.f.text.length > 120) pages.push({ url: hit.url, title: hit.f.title, text: hit.f.text, at: 0 }); // หน้าผลค้นของร้านมีชื่อสินค้ากับราคาอยู่แล้ว
  return { host: S.host, title: S.title, th: S.th, about: !hard.length, pages: [...pages, home] };
}
