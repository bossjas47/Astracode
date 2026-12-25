// ---------- ตัวค้นเว็บของเราเอง: เครื่องมืออ่านข้อความ ----------
// ไฟล์นี้ไม่แตะเครือข่าย ฐานข้อมูล หรือโมเดล: อ่าน robots.txt, sitemap, feed, หน้าเว็บ แยกคำไทย และคัดท่อนที่ตรงคำถาม
// ใช้ร่วมกันโดยตัวเก็บหน้าเว็บ (searchbot.js), คลัง (searchindex.js) และตัวตอบคำค้น (search.js)
import { DEV, JOIN, LOAN, SAME } from './searchwords.js';

export const BOT_NAME = 'kyberbot', BOT_UA = 'Mozilla/5.0 (compatible; KyberBot/1.0; +https://kyber.hypatir.dev/bot)';

// ---------- ตัวอักษร ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', ndash: '-', mdash: '-', hellip: '...', lsquo: "'", rsquo: "'", sbquo: "'", ldquo: '"', rdquo: '"', bdquo: '"', copy: '©', reg: '®', trade: '™', deg: '°', times: '×', middot: '·', bull: '•', laquo: '«', raquo: '»', larr: '←', rarr: '→', zwnj: '', zwj: '', shy: '', euro: '€', pound: '£', yen: '¥', frac12: '1/2', plusmn: '±' };
export const unent = s => String(s ?? '').replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z][a-z0-9]{1,7}));/gi, (m, d, h, n) => {
  if (n) return ENT[n] ?? ENT[n.toLowerCase()] ?? m;
  const c = d ? +d : parseInt(h, 16); try { return c === 160 ? ' ' : c ? String.fromCodePoint(c) : ''; } catch { return ''; }
});
const flat = s => unent(unent(String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, ' '))).replace(/<[^>]*>/g, ' ').replace(/[\s\u200b\u200e\u200f\ufeff]+/g, ' ').trim();
export const isThai = s => /[\u0E01-\u0E5B]/.test(s);
export const thaiShare = s => { const t = String(s || ''); let th = 0, all = 0; for (let i = 0; i < t.length && all < 4000; i++) { const c = t.charCodeAt(i); if (c >= 0x0E01 && c <= 0x0E5B) { th++; all++; } else if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c > 0x00BF) all++; } return all ? th / all : 0; };

// ---------- ที่อยู่เว็บ ----------
const TRACK = /^(utm_\w+|fbclid|gclid|gad_source|igshid|mc_[ce]id|_ga|ref|ref_src|spm|yclid|msclkid|cmpid|ncid|share|source)$/i;
export function cleanUrl(u, base) {
  let x; try { x = new URL(String(u).trim(), base); } catch { return ''; }
  if (!/^https?:$/.test(x.protocol) || (x.port && !['80', '443'].includes(x.port)) || x.username || x.password) return '';
  if (!/\./.test(x.hostname) || /^[\d.]+$|^\[|\.(local|internal|localhost|test|onion)$/i.test(x.hostname)) return ''; // ห้ามชี้เข้าเครือข่ายภายใน
  x.hash = ''; x.port = ''; for (const k of [...x.searchParams.keys()]) if (TRACK.test(k)) x.searchParams.delete(k);
  return x.href.length > 900 ? '' : x.href;
}
export const hostOf = u => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
export const bareHost = h => String(h).toLowerCase().replace(/^www\d?\./, '');
// เลขประจำหน้า 53 บิต: ไม่สนใจ http/https, www และ / ท้าย จึงไม่เก็บหน้าเดียวกันซ้ำ
export function hash53(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}
export const pageId = u => { const x = new URL(u); return hash53(bareHost(x.hostname) + decodeSafe(x.pathname).replace(/\/+$/, '') + x.search); };
export const decodeSafe = s => { try { return decodeURIComponent(s); } catch { return s; } };
// คำที่อยู่ในที่อยู่เว็บ เช่น /th/วันหยุดราชการ-2570.html หรือ /docs/app/api-reference/cookies
export const slugText = u => { try { const x = new URL(u); return decodeSafe(x.pathname).replace(/\.(html?|php|aspx?|jsp)$/i, '').replace(/[-_/+.,]+/g, ' ').replace(/\b[0-9a-f]{12,}\b|\b\d{6,}\b/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 300); } catch { return ''; } };

// ---------- robots.txt (RFC 9309) + Content-Signal ----------
// คืน { rules, delay, maps, no } · no = เว็บบอกว่าไม่ให้ใช้เนื้อหาตอบคำถามของ AI (ai-input=no) หรือปิดบอตค้นของ AI ทั้งเว็บ
const AI_SEARCH = ['oai-searchbot', 'perplexitybot', 'claude-searchbot'];
export function parseRobots(txt, bot = BOT_NAME) {
  const groups = [], maps = []; let cur = null, open = false, every = 0;
  for (const raw of String(txt || '').slice(0, 512000).split(/\r\n?|\n/)) {
    const line = raw.replace(/#.*$/, '').trim(), i = line.indexOf(':'); if (i < 1) continue;
    const k = line.slice(0, i).trim().toLowerCase(), v = line.slice(i + 1).trim();
    if (k === 'user-agent') { if (!open) { cur = { ua: [], rules: [], delay: 0, sig: {} }; groups.push(cur); open = true; } cur.ua.push(v.toLowerCase().split('/')[0].trim()); continue; }
    if (k === 'sitemap') { if (/^https?:\/\/\S+$/i.test(v) && maps.length < 400) maps.push(v); continue; }
    if (!cur) { if (k === 'crawl-delay') every = Math.min(60e3, Math.max(0, parseFloat(v) || 0) * 1000); continue; } // เขียนไว้ก่อนชื่อบอต = ใช้กับทุกบอต
    open = false;
    if (k === 'allow' || k === 'disallow') { if (v) cur.rules.push([k === 'allow' ? 1 : 0, v.slice(0, 300)]); }
    else if (k === 'crawl-delay') cur.delay = Math.min(60e3, Math.max(0, parseFloat(v) || 0) * 1000);
    else if (k === 'content-signal') for (const p of v.replace(/^\/\S*\s+/, '').split(',')) { const [a, b] = p.split('=').map(x => x.trim().toLowerCase()); if (a && b) cur.sig[a] = b; }
  }
  const pick = name => { const own = groups.filter(g => g.ua.includes(name)); return own.length ? own : groups.filter(g => g.ua.includes('*')); }, mine = pick(bot);
  const shut = AI_SEARCH.filter(n => { const own = groups.filter(g => g.ua.includes(n)); return own.length && !robotsAllow(own.flatMap(g => g.rules), '/some/page'); });
  return { rules: mine.flatMap(g => g.rules).slice(0, 400), delay: Math.max(every, ...mine.map(g => g.delay)), maps, no: mine.some(g => g.sig['ai-input'] === 'no' || g.sig.search === 'no') || (shut.length === AI_SEARCH.length || (shut.length >= 2)) };
}
const compiled = new Map();
const ruleRe = p => { let r = compiled.get(p); if (!r) { const end = p.endsWith('$'), b = (end ? p.slice(0, -1) : p).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*'); try { r = new RegExp('^' + b + (end ? '$' : '')); } catch { r = /^$/; } if (compiled.size > 3000) compiled.clear(); compiled.set(p, r); } return r; };
export function robotsAllow(rules, path) { // กฎที่ยาวที่สุดชนะ ถ้ายาวเท่ากันให้เข้าได้
  let best = -1, ok = true; const p = String(path || '/');
  for (const [allow, pat] of rules || []) if (pat.length >= best && (ruleRe(pat).test(p) || ruleRe(pat).test(decodeSafe(p)))) { if (pat.length > best || allow) ok = !!allow; best = pat.length; }
  return ok;
}

// ---------- sitemap และ feed ----------
const tag = (x, n) => { const m = new RegExp(`<(?:\\w+:)?${n}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${n}\\s*>`, 'i').exec(x); return m ? m[1] : ''; };
export const parseDate = s => { const t = String(s || '').trim(); if (!t) return 0; let d = Date.parse(t); if (!Number.isFinite(d)) d = Date.parse(t.replace(/(\d{4}-\d\d-\d\d) (\d\d:\d\d(?::\d\d)?).*/, '$1T$2Z')); if (!Number.isFinite(d)) return 0; if (d > Date.UTC(2400, 0)) d -= 543 * 31556952000; return d > 0 && d < Date.now() + 3 * 864e5 ? d : 0; };
export function parseSitemap(xml) {
  const maps = [], urls = [], s = String(xml || '');
  for (const m of s.matchAll(/<sitemap\b[^>]*>([\s\S]*?)<\/sitemap\s*>/gi)) { const u = flat(tag(m[1], 'loc')); if (u) maps.push({ url: u, at: parseDate(flat(tag(m[1], 'lastmod'))) }); }
  for (const m of s.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url\s*>/gi)) { const loc = /<loc\b[^>]*>([\s\S]*?)<\/loc\s*>/i.exec(m[1]); if (!loc) continue; urls.push({ url: flat(loc[1]), at: parseDate(flat(tag(m[1], 'publication_date'))) || parseDate(flat(tag(m[1], 'lastmod'))), title: /<news:title/i.test(m[1]) ? flat(/<news:title\b[^>]*>([\s\S]*?)<\/news:title\s*>/i.exec(m[1])?.[1]) : '' }); }
  if (!maps.length && !urls.length && /^\s*https?:\/\//.test(s)) for (const l of s.split(/\s+/).slice(0, 50000)) if (/^https?:\/\//.test(l)) urls.push({ url: l, at: 0, title: '' }); // sitemap แบบข้อความล้วน
  return { maps, urls };
}
export function parseFeed(xml) {
  const out = [], s = String(xml || '');
  for (const m of s.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
    const x = m[2], link = flat(tag(x, 'link')) || unent(/<link\b[^>]*\brel=["']alternate["'][^>]*\bhref=["']([^"']+)/i.exec(x)?.[1] || /<link\b[^>]*\bhref=["']([^"']+)/i.exec(x)?.[1] || '') || (/^https?:/.test(flat(tag(x, 'guid'))) ? flat(tag(x, 'guid')) : '');
    const title = flat(tag(x, 'title')); if (!link || !title) continue;
    out.push({ url: link, title: title.slice(0, 300), at: parseDate(flat(tag(x, 'pubDate') || tag(x, 'published') || tag(x, 'date') || tag(x, 'updated'))), lead: flat(tag(x, 'description') || tag(x, 'summary') || tag(x, 'encoded') || tag(x, 'content')).slice(0, 600) });
  }
  return out;
}
// llms.txt: รายชื่อหน้าเอกสารที่เจ้าของเว็บทำไว้ให้ AI อ่าน · - [ชื่อ](ที่อยู่): คำอธิบาย
export const parseLlms = (md, base) => [...String(md || '').matchAll(/^\s*[-*]\s*\[([^\]]{1,200})\]\(([^)\s]+)\)(?:\s*[:：-]\s*(.*))?$/gm)].map(m => ({ url: cleanUrl(m[2], base), title: m[1].trim(), lead: (m[3] || '').trim().slice(0, 400), at: 0 })).filter(x => x.url);

// ---------- หน้าเว็บ → ชื่อ วันที่ ข้อความหลัก ----------
// ค่าในแท็กมี 3 แบบ: "…" '…' และไม่มีเครื่องหมายคำพูดเลย (เว็บที่ย่อ HTML ตัดทิ้ง: <a href=/docs/> <meta name=robots content=noindex>) ต้องอ่านได้ทั้งหมด
const attr = (html, name) => { const m = new RegExp(`<meta\\b(?=[^>]*\\b(?:name|property|itemprop|http-equiv)\\s*=\\s*["']?${name}["'\\s/>])[^>]*\\bcontent\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(html); return m ? flat(m[1] ?? m[2] ?? m[3]) : ''; };
const inner = (html, from, name) => { // เนื้อในของแท็กที่เปิดที่ตำแหน่ง from นับชั้นแท็กชื่อเดียวกัน
  const re = new RegExp(`<(/?)${name}\\b[^>]*>`, 'gi'); re.lastIndex = from; let depth = 0, start = -1, m;
  while ((m = re.exec(html))) { if (m[1]) { depth--; if (depth <= 0) return html.slice(start, m.index); } else { if (!depth) start = re.lastIndex; if (!/\/>$/.test(m[0])) depth++; } }
  return start < 0 ? '' : html.slice(start);
};
const BODY = /<(article|main|div|section|td)\b[^>]*(?:itemprop\s*=\s*["']?articleBody|(?:class|id)\s*=\s*(?:["'][^"']*|[^\s"'>]*)(?:entry-content|post-content|article-?(?:body|content|detail)|content-?detail|detail-?content|news-?(?:content|detail|body)|post-?body|markdown-body|theme-doc-markdown|main-content|page-content|td-post-content|docs-content|prose))[^>]*>/gi;
// โค้ดตัวอย่าง: ตัดเลขบรรทัดกับสำเนาที่ซ่อนไว้ให้ปุ่มคัดลอก และโค้ดชุดเดียวกันที่พิมพ์ซ้ำสำหรับธีมสว่าง/มืด
const codeText = c => {
  const seen = new Set(), plain = x => unent(x.replace(/<(div|span|td|a)\b[^>]*(?:\shidden\b|line-?num|lineno)[^>]*>[^<]*<\/\1\s*>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:div|p|li|tr)>/gi, '\n').replace(/<[^>]*>/g, ''));
  return c.split(/<\/code\s*>/i).map(plain).filter(x => { const k = x.replace(/\s+/g, ''); if (k.length < 12) return true; if (seen.has(k)) return false; seen.add(k); return true; }).join('').replace(/\n{3,}/g, '\n\n').replace(/^\s*\n+|\s+$/g, '');
};
export function htmlText(html) {
  const pre = []; let s = String(html || '');
  s = s.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre\s*>/gi, (m, c) => { const t = codeText(c); if (!t || t === pre.at(-1)) return '<p>'; pre.push(t); return `<p>\u0003${pre.length - 1}\u0003<p>`; });
  s = s.replace(/[\r\n\t]+/g, ' ').replace(/<a\b[^>]*>/gi, '\u0001').replace(/<\/a\s*>/gi, '\u0002').replace(/<h([1-4])\b[^>]*>/gi, (m, n) => (n > 2 ? '\n### ' : '\n## ')).replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/t[dh]\s*>/gi, ' | ')
    .replace(/<br\s*\/?>|<\/?(?:p|div|li|ul|ol|h\d|tr|table|section|article|blockquote|dd|dt|figure|figcaption|option)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, '');
  const seen = new Map(), out = [];
  for (const raw of unent(s).split('\n')) {
    const all = raw.replace(/[ \u00a0\u200b\ufeff]+/g, ' ').trim(); if (!all) continue;
    const code = /^\u0003(\d+)\u0003$/.exec(all); if (code) { if (pre[+code[1]]) out.push('```\n' + pre[+code[1]] + '\n```'); continue; }
    let link = 0; for (const m of all.matchAll(/\u0001([^\u0002]*)\u0002?/g)) link += m[1].length;
    const t = all.replace(/[\u0001\u0002]/g, '').replace(/\s*\|\s*(?:\|\s*)+/g, ' | ').replace(/^[\s|]+|[\s|]+$/g, '').replace(/ {2,}/g, ' '); if (!t || /^[-–•·|#\s*]+$/.test(t)) continue;
    if (link > t.replace(/^[-•·] /, '').length * .75 && t.length < 90 && !/^##+ /.test(t)) { if (out.length && out.at(-1)?.menu) out.at(-1).menu.push(t); else out.push({ menu: [t] }); continue; } // แถวที่มีแต่ลิงก์ = เมนู หรือรายการเรื่องที่เกี่ยวข้อง
    const n = seen.get(t) || 0; seen.set(t, n + 1); if (n && t.length < 80) continue; // ข้อความสั้นที่ซ้ำ (ปุ่ม ป้าย)
    out.push(t);
  }
  return out.map(x => (typeof x === 'string' ? x : x.menu.length > 3 && x.menu.filter(y => /\d/.test(y)).length < x.menu.length / 2 ? '' : x.menu.join('\n'))).filter(Boolean).join('\n').trim(); // ลิงก์ล้วนติดกันเกิน 3 แถว = เมนู ตัดทิ้ง เว้นแต่ครึ่งหนึ่งมีตัวเลข (ตารางวันหยุด รายการราคา)
}
const siteTail = (t, site) => { const parts = t.split(/\s+[|–—\-·:•]\s+/); if (parts.length > 1) { const last = parts.at(-1).toLowerCase(), s = String(site || '').toLowerCase(); if (parts[0].length >= 8 && (last.length <= 24 || (s && (last.includes(s) || s.includes(last))))) return t.slice(0, t.length - parts.at(-1).length).replace(/\s+[|–—\-·:•]\s*$/, '').trim(); } return t; };
// ถอดก้อน <script>/<style> ที่ยาวเกิน 20,000 ตัวอักษรออกก่อน (laravel.com ใส่ข้อมูลทั้งหน้าไว้ 1.2 MB หน้าเนื้อหาจริง) · ก้อนที่ไม่มีตัวปิด = อ่านหน้ามาไม่ครบ ตัดทิ้งถึงท้าย ไม่งั้นโค้ดกลายเป็นเนื้อหา
export function noBulk(s, big = 20000) {
  let out = '', i = 0, m; const r = /<(script|style)\b[^>]*>/gi;
  while ((m = r.exec(s))) {
    const from = m.index + m[0].length; let end = s.indexOf('</' + m[1], from); if (end < 0) { const c = new RegExp('</' + m[1], 'gi'); c.lastIndex = from; end = c.exec(s)?.index ?? -1; }
    const j = end < 0 ? s.length : s.indexOf('>', end) + 1 || s.length; if (end < 0 || j - m.index > big) { out += s.slice(i, m.index) + ' '; i = j; } r.lastIndex = j;
  }
  return out + s.slice(i);
}
// หน้าแรกที่มีไว้ส่งต่ออย่างเดียว: <meta http-equiv="refresh" content="0;url=/en/"> หรือ <script>location='/th/index/'</script> (ไปรษณีย์ไทย)
export const jumpOf = (html, url) => {
  const s = String(html).slice(0, 20000), m = /<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b[^>]*>/i.exec(s)?.[0] || '', js = !m && s.length < 3000 ? /<script\b[^>]*>([^]*?)<\/script>/i.exec(s)?.[1] || '' : '';
  const u = /url\s*=\s*['"]?([^"'>\s]+)/i.exec(m)?.[1] || (/\blocation\b/.test(js) ? /['"]((?:https?:\/)?\/[^'"\s<>]+)['"]/.exec(js)?.[1] : ''); return u ? cleanUrl(unent(u), url) || '' : '';
};
// เบอร์โทร อีเมล ที่อยู่ เวลาเปิด: ร้านและหน่วยงานมักเขียนไว้ท้ายหน้า ซึ่งข้อความหลักตัดทิ้งเพราะซ้ำทุกหน้า · เอาเฉพาะบรรทัดที่เป็นข้อมูลติดต่อ
const REACH = /\d{2,}[-\s.)]*\d{3}|@[\w-]+\.|ที่อยู่|โทร|ติดต่อ|อีเมล|สำนักงาน|เวลา(?:ทำการ|เปิด)|เปิดบริการ|\b(?:tel|phone|call|fax|e-?mail|address|head ?office|(?:opening|business|office) hours)\b|(?:จันทร์|mon(?:day)?)\s?(?:-|–|ถึง|to)/i;
export function contactOf(html, max = 900) {
  const parts = []; for (const m of html.matchAll(/<(footer|address)\b/gi)) { parts.push(inner(html, m.index, m[1])); if (parts.length > 3) break; }
  if (!parts.length) { const m = /<(div|section)\b[^>]*\b(?:id|class)\s*=\s*(?:["'][^"']*|[^\s"'>]*)\bfooter[^>]*>/i.exec(html); if (m) parts.push(inner(html, m.index, m[1])); }
  const out = new Set(), link = (re, name) => { const l = [...new Set([...html.matchAll(re)].map(m => decodeSafe(unent(m[1] ?? m[2])).trim()).filter(x => x.length > 2 && x.length < 60))].slice(0, 4); if (l.length) out.add(name + ': ' + l.join(', ')); };
  link(/\bhref\s*=\s*(?:["']tel:([^"'?]+)|tel:([^\s"'?>]+))/gi, 'โทร / Tel'); link(/\bhref\s*=\s*(?:["']mailto:([^"'?]+@[^"'?]+)|mailto:([^\s"'?>]+@[^\s"'?>]+))/gi, 'อีเมล / Email');
  for (const x of htmlText(parts.join('\n')).split('\n')) { const t = x.replace(/^(?:##+ |- )/, ''); if (t.length > 5 && t.length < 420 && REACH.test(t)) out.add(t); }
  return [...out].join('\n').slice(0, max);
}
// ข้อมูลที่เว็บเขียนให้โปรแกรมอ่านไว้ใน JSON-LD (schema.org): เบอร์โทร ที่อยู่ เวลาเปิด ราคาสินค้า คำถามที่พบบ่อย · หลายเว็บวาดส่วนนี้ด้วยสคริปต์ ข้อความในหน้าจึงไม่มี
// คืน { who: ติดต่อเจ้าของเว็บ, sells: ราคา งาน คำถามที่พบบ่อย }
export function ldFacts(html) {
  const who = new Set(), sells = new Set(); let n = 0;
  const val = x => (x == null ? '' : Array.isArray(x) ? x.slice(0, 4).map(val).filter(Boolean).join(', ') : typeof x === 'object' ? val(x.name ?? x['@value'] ?? '') : flat(String(x)).slice(0, 220)), tail = x => String(x || '').split('/').pop();
  const place = a => (a && typeof a === 'object' && !Array.isArray(a) ? [a.streetAddress, a.addressLocality, a.addressRegion, a.postalCode].map(val).filter(Boolean).join(' ') : val(a));
  const hours = o => [...[].concat(o.openingHours || []).map(val), ...[].concat(o.openingHoursSpecification || []).filter(h => h?.opens).slice(0, 7).map(h => { const d = [].concat(h.dayOfWeek || []).map(tail); return `${d.length > 2 ? d[0] + ' - ' + d.at(-1) : d.join(', ')} ${h.opens} - ${h.closes}`.trim(); })].filter(Boolean).slice(0, 7).join('; ');
  const cost = f => { const p = f.price ?? f.lowPrice ?? f.priceSpecification?.price ?? f.priceSpecification?.[0]?.price; return p === undefined || p === '' ? '' : `${val(p)}${f.highPrice && f.highPrice !== p ? ' - ' + val(f.highPrice) : ''} ${val(f.priceCurrency ?? f.priceSpecification?.priceCurrency ?? f.priceSpecification?.[0]?.priceCurrency)}${/stock|order/i.test(f.availability || '') ? ` (${tail(f.availability)})` : ''}`.trim(); };
  const walk = (o, name, d) => {
    if (!o || typeof o !== 'object' || d > 7 || ++n > 600) return; if (Array.isArray(o)) { for (const x of o.slice(0, 60)) walk(x, name, d + 1); return; }
    const type = [].concat(o['@type'] || []).join(' '), me = val(o.name) || name;
    if (!/Person|Review|Rating|Comment/.test(type)) { const h = hours(o), a = o.address ? place(o.address) : '', l = [o.telephone && 'โทร / Tel: ' + val(o.telephone), o.email && 'อีเมล / Email: ' + val(o.email).replace('mailto:', ''), a && 'ที่อยู่ / Address: ' + a, h && 'เวลาเปิด / Hours: ' + h].filter(Boolean); if (l.length && who.size < 8) who.add(`${[me, val(o.contactType)].filter(Boolean).join(', ')}: ${l.join(' · ')}`); }
    if (/Offer/.test(type) || (o.price !== undefined && o.priceCurrency)) { const c = cost(o); if (c && sells.size < 14) sells.add(`ราคา / Price: ${me} ${c}${o.description && me !== val(o.description) ? ' · ' + val(o.description).slice(0, 120) : ''}`); }
    else if (/Question/.test(type) && o.acceptedAnswer && sells.size < 14) sells.add(`ถาม: ${val(o.name)}\nตอบ: ${flat(String([].concat(o.acceptedAnswer)[0]?.text || '')).slice(0, 320)}`);
    else if (/Event/.test(type) && o.startDate && sells.size < 14) sells.add(`งาน / Event: ${me} ${val(o.startDate).slice(0, 16)}${o.location ? ' · ' + val(o.location) : ''}`);
    for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && !/^(?:review|aggregateRating|image|logo|author|publisher|comment|address|openingHoursSpecification)$/.test(k)) walk(v, /Offer|WebPage|WebSite/.test(type) ? name || me : me, d + 1);
  };
  for (const m of String(html || '').matchAll(/<script\b[^>]*ld\+json[^>]*>([^]*?)<\/script\s*>/gi)) { if (m[1].length > 200000) continue; let j; try { j = JSON.parse(m[1].trim().replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '').replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; } walk(j, '', 0); }
  return { who: [...who], sells: [...sells] };
}
// บรรทัดสั้น ๆ หลายบรรทัดก่อนชื่อเรื่อง ("Skip to Main Content", "Download this Manual", "PDF (A4) - 40.3Mb") คือเมนูที่เว็บไม่ได้เขียนบอกไว้ว่าเป็นเมนู
function fromTitle(text, names) {
  const tight = s => String(s || '').toLowerCase().replace(/\s+/g, ''), all = names.map(tight), lines = text.slice(0, 3000).split('\n'), i = lines.findIndex(l => /^##+ .{4}/.test(l) && all.some(n => n.includes(tight(l.replace(/^##+ /, '')))));
  return i > 3 && lines.slice(0, i).reduce((a, l) => a + l.length, 0) / i < 40 ? text.slice(lines.slice(0, i).join('\n').length + 1) : text;
}
export function pageFacts(raw, url = '') {
  const html = noBulk(String(raw || '')).slice(0, 1500000).replace(/<!--[\s\S]*?-->/g, ' '), head = html.slice(0, Math.max(20000, html.search(/<body\b/i) + 1 || 0));
  const site = attr(head, 'og:site_name'), name = attr(head, 'og:title') || flat(/<title\b[^>]*>([\s\S]{1,600}?)<\/title/i.exec(html)?.[1]), h1 = flat(/<h1\b[^>]*>([\s\S]{1,900}?)<\/h1/i.exec(html)?.[1]);
  const robots = (attr(head, 'robots') + ',' + attr(head, BOT_NAME)).toLowerCase(), base = url || 'https://x.invalid/';
  const ld = k => parseDate(new RegExp(`"${k}"\\s*:\\s*"([^"]{8,40})"`).exec(html)?.[1]);
  const at = /<time\b[^>]*\bdatetime\s*=\s*(?:["']([^"']{8,40})|([^\s"'>]{8,40}))/i.exec(html), pub = parseDate(attr(head, 'article:published_time')) || ld('datePublished') || parseDate(attr(html, 'datePublished')) || parseDate(at?.[1] ?? at?.[2]), mod = parseDate(attr(head, 'article:modified_time')) || parseDate(attr(head, 'og:updated_time')) || ld('dateModified');
  const canon = cleanUrl(unent(/<link\b(?=[^>]*\brel\s*=\s*["']?canonical)[^>]*\bhref\s*=\s*["']?([^"'\s>]+)/i.exec(head)?.[1] || ''), base);
  let b = html.replace(/<(script|style|noscript|svg|template|iframe|button|select|nav|footer|dialog|canvas|video|audio)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  const area = []; for (const m of b.matchAll(BODY)) { area.push(inner(b, m.index, m[1])); if (area.length > 5) break; }
  for (const n of ['article', 'main']) { let k = 0; for (const m of b.matchAll(new RegExp(`<${n}\\b`, 'gi'))) { area.push(inner(b, m.index, n)); if (++k > 4) break; } }
  let text = ''; for (const a of area) { if (a.length < 200) continue; const t = htmlText(a); if (t.length > text.length * 1.6 && t.length > 400) text = t; else if (!text && t.length > 400) text = t; }
  const whole = () => htmlText(b.replace(/<(header|aside)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/^[\s\S]*?<body\b[^>]*>/i, ''));
  if (text.length < 600) { const t = whole(); if (t.length > text.length * 1.5) text = t; }
  text = fromTitle(text, [h1, name]);
  const title = siteTail(name, site) || h1, near = /^\/(?:(?:th|en)(?:[-_]\w\w)?\/?)?(?:(?:index|home)(?:\.\w+)?)?$|contact|about|ติดต่อ|เกี่ยวกับ/i.test(decodeSafe(new URL(base).pathname)) ? contactOf(html) : null; // หน้าแรกและหน้าติดต่อ
  const L = /ld\+json/i.test(html) ? ldFacts(html) : { who: [], sells: [] }, tight = text.replace(/\s+/g, ''), fresh = L.sells.filter(x => !tight.includes(x.replace(/^(?:ถาม|ราคา \/ Price|งาน \/ Event): /, '').split('\n')[0].replace(/\s+/g, '')) ); if (fresh.length) text = `## ข้อมูลที่เว็บระบุไว้\n${fresh.join('\n').slice(0, 1400)}\n${text}`; // ราคาที่หน้าเว็บวาดด้วยสคริปต์
  const reach = near === null ? '' : [...L.who, near].filter(Boolean).join('\n').slice(0, 1300); if (reach) { const cut = text.length > 1700 ? text.indexOf('\n', 1500) : -1; text = cut > 0 && cut < 2600 ? `${text.slice(0, cut)}\n## ติดต่อ (contact)\n${reach}\n${text.slice(cut + 1)}` : `${text}\n## ติดต่อ (contact)\n${reach}`; }
  return { title: (title || slugText(base)).slice(0, 300), h1: h1.slice(0, 300), site: site.slice(0, 80), desc: (attr(head, 'og:description') || attr(head, 'description')).slice(0, 600), text, pub, mod, canon, noindex: /\b(noindex|none|noai)\b/.test(robots), nofollow: /\b(nofollow|none)\b/.test(robots), lang: thaiShare(text || title) > .25 ? 'th' : (/<html\b[^>]*\blang\s*=\s*["']?([a-z]{2})/i.exec(head)?.[1] || '').toLowerCase() };
}
// หน้าที่เว็บส่งเป็น markdown: คู่มือบางเว็บเป็นแอป JS ที่ HTML ไม่มีเนื้อหา แต่มีฉบับ .md ให้โปรแกรมอ่าน (aistudio.google.com/docs/….md)
export const isMd = (type, url, text) => (/markdown/i.test(type) || (/text\/plain/i.test(type) && /\.(?:mdx?|txt|rst)(?:\?|$)/i.test(url))) && !/^\s*<(?:!doctype|html)/i.test(String(text).slice(0, 300));
export function mdFacts(raw, url = '') {
  let s = String(raw || '').slice(0, 1500000).replace(/\r/g, ''); const meta = {}, fm = /^---\n([^]{0,4000}?)\n---\n/.exec(s); if (fm) { s = s.slice(fm[0].length); for (const m of fm[1].matchAll(/^(\w[\w-]*):[ \t]*["']?(.*?)["']?[ \t]*$/gm)) meta[m[1].toLowerCase()] = m[2]; }
  const top = s.slice(0, 4000).search(/^# \S/m); if (top > 0) s = s.slice(top); // ข้อความก่อนหัวเรื่องแรกเป็นคำบอกโปรแกรม
  const h1 = flat(/^# (.{2,200})$/m.exec(s.slice(0, 4000))?.[1] || '').replace(/[*`]/g, ''), out = []; let code = false;
  for (const line of s.split('\n')) {
    if (/^\s*(?:```|~~~)/.test(line)) { code = !code; out.push('```'); continue; } if (code) { out.push(line.replace(/\s+$/, '')); continue; }
    const t = unent(line.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<\/?[a-z][^>]*>/gi, ' ')).replace(/^\s*>\s?/, '').replace(/^(#{1,6})\s+/, (m, h) => (h.length > 2 ? '### ' : '## ')).replace(/^\s*[*+-]\s+/, '- ').replace(/(\*\*|__|`)/g, '').replace(/^\s*\|?[\s:|-]+\|?\s*$/, '').replace(/^\s*\|\s*|\s*\|\s*$/g, '').replace(/ {2,}/g, ' ').trim(); if (t && t.replace(/[*`]/g, '') !== '## ' + h1) out.push(t);
  }
  if (code) out.push('```'); const text = out.join('\n'), title = (h1 || meta.title || '').slice(0, 300);
  return { title: title || slugText(url).slice(0, 300), h1: h1.slice(0, 300), site: '', desc: (meta.description || '').slice(0, 600), text, pub: 0, mod: parseDate(meta.updated || meta.last_updated || meta.date) || 0, canon: '', noindex: false, nofollow: false, lang: thaiShare(text.slice(0, 6000)) > .12 ? 'th' : 'en' };
}
// หน้าที่หายไปแล้วแต่เว็บยังตอบ 200: สั้น และขึ้นต้นว่าไม่พบหน้า
const LOST = /(?:page|article|post|content|url)\b.{0,30}\b(?:not (?:be )?found|does ?n.t exist|does not exist|no longer (?:exists?|available))|\b404\W*(?:page )?not found|(?:did not|didn.t|could ?n.t|could not|can.t|cannot) find (?:the|that|this|your) (?:page|article|post|content|url)|^\W*(?:error )?(?:404|not found)(?: error)?\W*$|ไม่พบ(?:หน้า|บทความ|เนื้อหา)|ไม่มีหน้านี้/im;
export const lost = f => f.text.length < 900 && LOST.test(`${f.title}\n${f.text.slice(0, 160)}`);
export const factsOf = (r, url = r.url) => (isMd(r.type, r.url || url, r.text) ? mdFacts(r.text, url) : pageFacts(r.text, url));
export const isApp = html => /<script\b/i.test(html) && !/<(?:p|li|td|h1|article)\b/i.test(html.replace(/<(script|style|noscript)\b[^]*?<\/\1\s*>/gi, '')); // หน้าเปล่าที่สคริปต์มาวาดเนื้อหาทีหลัง
export const mdOf = url => { const u = new URL(url); if (/\.[a-z0-9]{1,6}$/i.test(u.pathname) || u.pathname.length < 2) return ''; u.pathname = u.pathname.replace(/\/$/, '') + '.md'; u.search = ''; return String(u); };
export function pageLinks(html, url, max = 300) { // ลิงก์ในเว็บเดียวกัน ใช้กับเว็บที่ไม่มี sitemap
  const out = new Set(), host = bareHost(hostOf(url));
  for (const m of String(html || '').matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'>]+))[^>]*>/gi)) {
    if (/\brel\s*=\s*(?:["'][^"']*|[^\s"'>]*)nofollow/i.test(m[0])) continue;
    const u = cleanUrl(unent(m[1] ?? m[2] ?? m[3]), url); if (!u || bareHost(hostOf(u)) !== host || !pageLike(u)) continue;
    out.add(u); if (out.size >= max) break;
  }
  return [...out];
}
// หน้าที่ไม่ใช่เนื้อหา: ไฟล์ รูป หน้าแท็ก หน้าค้น ตะกร้า ล็อกอิน
export const pageLike = u => { try { const x = new URL(u); return !/\.(jpe?g|png|gif|webp|svg|ico|css|js|mjs|json|xml|rss|zip|gz|tgz|rar|7z|exe|dmg|apk|mp[34]|webm|avi|mov|woff2?|ttf|docx?|xlsx?|pptx?|csv)$/i.test(x.pathname) && !/\/(tags?|author|authors|category|categories|search|login|signin|sign-in|register|cart|checkout|account|wp-admin|wp-login|feed|amp|embed|share|print|cdn-cgi|page\/\d+)(\/|$)/i.test(x.pathname + '/') && !/[?&](s|q|search|replytocom|share|add-to-cart|sort|filter|page|p)=/i.test(x.search); } catch { return false; } };

// ---------- แยกคำ ----------
// ไทยไม่เว้นวรรค: ใช้ตัวตัดคำของระบบ (Intl.Segmenter) ทั้งตอนเก็บและตอนค้น ผลจึงตรงกันเสมอ
const SEG = new Intl.Segmenter('th', { granularity: 'word' }), LOANS = new RegExp([...LOAN].sort((a, b) => b.length - a.length).join('|'), 'g'), CUTS = new Map();
const seg = s => { const out = []; for (const x of SEG.segment(s)) if (x.isWordLike) out.push(x.segment); return out; }, loan = w => { let c = CUTS.get(w); if (!c) CUTS.set(w, c = seg(w)); return c; };
function thai(w) { if (w.length < 5) return seg(w); const out = []; let i = 0; for (const m of w.matchAll(LOANS)) { if (m.index > i) out.push(...seg(w.slice(i, m.index))); out.push(...loan(m[0])); i = m.index + m[0].length; } if (!i) return seg(w); if (i < w.length) out.push(...seg(w.slice(i))); return out; }
const MONTH = { 'ม.ค.': 'มกราคม', 'ก.พ.': 'กุมภาพันธ์', 'มี.ค.': 'มีนาคม', 'เม.ย.': 'เมษายน', 'พ.ค.': 'พฤษภาคม', 'มิ.ย.': 'มิถุนายน', 'ก.ค.': 'กรกฎาคม', 'ส.ค.': 'สิงหาคม', 'ก.ย.': 'กันยายน', 'ต.ค.': 'ตุลาคม', 'พ.ย.': 'พฤศจิกายน', 'ธ.ค.': 'ธันวาคม' }, MRE = /(\d{1,2})\s*(ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.)(?:\s*(\d{4}|\d{2})(?!\d))?/g;
export function normText(s) {
  return String(s ?? '').normalize('NFC').toLowerCase().replace(/[\u200b-\u200f\ufeff\u00ad]/g, '').replace(/[๐-๙]/g, c => String(c.charCodeAt(0) - 0x0E50)).replace(/\u0E4D\u0E32/g, '\u0E33').replace(/เเ/g, 'แ')
    .replace(MRE, (m, d, mo, y) => `${d} ${MONTH[mo]}${y ? ' ' + (y.length === 2 ? '25' + y : y) : ''} `) // 25 ธ.ค. 69 → 25 ธันวาคม 2569
    .replace(/(?:[ก-ฮ]{1,4}\.\s?){2,5}/g, m => ' ' + m.replace(/[.\s]/g, '') + ' ') // ก.พ. → กพ (ที่ไม่ใช่วันที่)
    .replace(/\bc\+\+/g, ' cpp ').replace(/\b([cf])#/g, ' $1sharp ').replace(/(^|[\s(])\.net\b/g, '$1dotnet').replace(/\b([a-z][a-z0-9]{1,14})\.(js|ts|io|py)\b/g, ' $1$2 $1 ');
}
export function words(s, max = 60000, runs = null) { // runs = เลขก้อนของแต่ละคำ (คำไทยที่เขียนติดกันอยู่ก้อนเดียวกัน)
  const out = []; let k = 0;
  for (const m of normText(String(s ?? '').slice(0, max)).matchAll(/[\u0E00-\u0E7F]+|\d+(?:[.,]\d+)+|[\p{L}\p{N}_]+/gu)) {
    const w = m[0]; k++;
    if (isThai(w)) { for (const x of thai(w)) { out.push(x); runs?.push(k); } continue; }
    runs?.push(0);
    if (/^\d+(?:,\d{3})+(?:\.\d+)?$/.test(w)) out.push(w.replace(/,/g, '').replace('.', '_')); // 58,500 → 58500
    else if (/^\d+(?:[.,]\d+)+$/.test(w)) out.push(w.replace(/[.,]/g, '_')); // 16.5.3 → 16_5_3
    else out.push(w.slice(0, 40));
  }
  return out;
}
// ข้อความที่จะเข้าคลัง: คำคั่นด้วยเว้นวรรค · เลขรุ่น 16.5.3 เก็บ 16_5 และ 16 ด้วย ค้น "next 16" จึงเจอ · ชื่อแบบ snake_case แยกคำเพิ่ม
export function indexText(s, max = 6000) {
  const out = []; let n = 0;
  for (const w of words(s, max)) {
    out.push(w); if (/^\d+(_\d+)+$/.test(w)) { const p = w.split('_'); for (let i = p.length - 1; i > 0; i--) out.push(p.slice(0, i).join('_')); } else if (/[a-z]_[a-z]/.test(w)) out.push(...w.split('_').filter(x => x.length > 1));
    if (++n > 4000) break;
  }
  return out.join(' ');
}

// ---------- คำที่หมายถึงเรื่องเดียวกัน ----------
// รายการอยู่ใน searchwords.js: คำในกลุ่มเดียวกันนับเป็นคำเดียว ทั้งตอนถามคลังและตอนให้คะแนนหน้า · คลังเก็บคำตามที่หน้าเว็บเขียนจริง แก้รายการได้โดยไม่ต้องเก็บหน้าใหม่
// คำอังกฤษเหลือแค่แกน: limits = limit, installing = install, validation = validate · ไม่ตัด -er เพราะ worker กับ working คนละเรื่อง
export function stem(w) {
  if (!/^[a-z]{4,}$/.test(w)) return w; if (w === 'deployment' || w === 'deployments') return 'deploy';
  let s = w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1').replace(/sses$/, 'ss'); const cut = re => { const t = s.replace(re, ''); if (t !== s && t.length >= 4) { s = t; return true; } return false; };
  if (!cut(/(?:ation|ating|ated|ate)$/)) cut(/(?:ing|ed)$/); if ((s !== w && /([bdgkmnprt])\1$/.test(s)) || (s.length > 4 && /ll$/.test(s))) s = s.slice(0, -1); if (s.length > 4) s = s.replace(/e$/, ''); return s;
}
const NUMS = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า', 'สิบ'], numOf = new Map(NUMS.map((w, i) => [w, String(i)]).slice(1)); // สงครามโลกครั้งที่สอง = ครั้งที่ 2
let GROUPS = null; // คำแรกของแต่ละแบบ → [[คำที่เหลือ], ชื่อกลุ่ม] แบบยาวก่อน
const groups = () => { if (GROUPS) return GROUPS; GROUPS = { by: new Map(), alt: new Map() }; const known = new Set(SAME.flat()), add = (k, v) => (GROUPS.by.get(k) || GROUPS.by.set(k, []).get(k)).push(v); for (const w of [...LOAN, ...JOIN]) if (!known.has(w)) { const q = thai(w); if (q.length > 1 && !GROUPS.alt.has('=' + w)) { GROUPS.alt.set('=' + w, [q.join(' ')]); add(q[0], [q.slice(1), '=' + w]); } } for (const g of SAME) { const name = '=' + g[0]; GROUPS.alt.set(name, [...new Set(g.map(v => words(v).join(' ')))]); for (const v of g) { const q = words(v).map(stem); add(q[0], [q.slice(1), name]); } } for (const l of GROUPS.by.values()) l.sort((a, b) => b[0].length - a[0].length); return GROUPS; };
export function canon(ws, runs = null) { // รายการคำ → รายการคำที่รวมคำความหมายเดียวกันแล้ว · runs ถูกแก้ตาม
  const { by } = groups(), out = [], r = []; for (let i = 0; i < ws.length; i++) { const w = stem(ws[i]), g = ws[i] !== 'authentic' && by.get(w)?.find(([rest]) => rest.every((x, j) => stem(ws[i + 1 + j] || '') === x)); out.push(g ? g[1] : ws[i - 1] === 'ที่' && numOf.get(w) || w); if (runs) r.push(runs[i]); if (g) i += g[0].length; }
  if (runs) runs.splice(0, runs.length, ...r); return out;
}

// ---------- คำค้น ----------
const STOP = new Set(('คือ อะไร ยังไง อย่างไร ไง เท่าไหร่ เท่าไร เท่า ไหร่ ไร เมื่อ พรุ่ง ละ กี่ มี ไหน บ้าง ครับ คับ ค่ะ คะ นะ ที่ ใน ของ และ การ ความ เป็น ได้ ไหม มั้ย หรือ กับ จาก ให้ ว่า ก็ จะ ไป มา อยู่ แล้ว ต้อง ควร ช่วย ขอ หน่อย ทำไม เมื่อไหร่ เมื่อไร ตอน นี้ นั้น นี่ โดย ถ้า แบบ ทั้ง ทุก ซึ่ง อัน ตัว สำหรับ เพื่อ ต่อ ผม ฉัน เรา คุณ มัน หา ค้นหา ค้น บอก อยาก รู้ ด้วย ใคร เพราะ ยัง หน่อย ข้อมูล เกี่ยว เกี่ยวกับ วัน ' +
  'the a an of to in on for and or is are was were be been do does did how what when where which who whom why can could should would will shall i you we they it its my your our their this that these those with from by at as about into vs please tell me find search see show list give any some there if then than not no').split(' '));
// คำถามมักเป็น "เรื่อง + อยากรู้อะไร": ราคา iPhone, เบอร์โทรประกันสังคม, วิธีปลูกมะนาว · คำพวกนี้คืออยากรู้อะไร จึงมีน้ำหนักน้อยกว่าชื่อเรื่อง และหน้าที่มีแค่คำพวกนี้ถือว่าไม่ตรงเรื่อง
const ASKS = new Set(('วิธี ราคา รีวิว แนะนำ สูตร เบอร์ โทร เบอร์โทรศัพท์ โทรศัพท์ เปิด ปิด สมัคร ตรวจ เช็ก เช็ค ดู ตาราง ขั้นตอน เอกสาร เวลา ดี กว่า ที่สุด เปรียบเทียบ ข้อ ข้อดี ข้อเสีย ประโยชน์ สาเหตุ อาการ ค่าใช้จ่าย ค่าธรรมเนียม ค่า ถูก แพง งบ บาท ตัวอย่าง ฟรี ออนไลน์ ใหม่ เก่า เกิด ทำ ใช้ สอน เริ่ม เริ่มต้น ซื้อ ขาย ยอดนิยม น่า ง่าย เร็ว สรุป ความหมาย แปล รวม ครบ ประวัติ ผล งวด ปี เดือน ครั้ง รุ่น เวอร์ชัน ออก เข้า ขึ้น ลง สาย จำนวน อายุ กี่ ชื่อ แก้ปัญหา แก้ ปัญหา ติดตั้ง ดาวน์โหลด ตั้งค่า เขียน สร้าง วาง จำหน่าย วางจำหน่าย เปิดตัว อธิบาย ฉบับ ' +
  'price cost review best top highest lowest rated popular biggest largest smallest fastest upcoming recommended worst good better tip requirement symptom cause recipe history dosage schedule time official announcement rumor reveal result score main first plan documentation doc example tutorial guide release date new list difference meaning benefit cheap buy free online compare use make create write get build install setup download learn definition explain simple easy version update add change work start run fix').split(' ').map(w => stem(w)));
const UNIT = /^=?(?:ปี|เดือน|สัปดาห์|วัน|ชั่วโมง|นาที|บาท|ล้าน|แสน|หมื่น|พัน|กิโล|กรัม|ลิตร|เมตร|ขวบ|คน|ครั้ง|งวด|เปอร์เซ็นต์|days?|weeks?|months?|years?|hours?|minutes?|mins?|seconds?|kg|cm|km|mm|gb|tb|mb|usd|thb|baht|dollars?|people|persons?|stars?|percent)$/; // "3 ปี" "5000 บาท": เลขกับหน่วยไปด้วยกันแม้เว้นวรรค
const HEAD = new Set('วัน การ ความ ตัว ต่อ ที่ แบบ'.split(' ')); // คำทั่วไปที่ขึ้นต้นคำประสมได้: วันหยุด การบ้าน ต่อใบขับขี่ ที่พัก
const FRESH = /วันนี้|ตอนนี้|ล่าสุด|พรุ่งนี้|เมื่อวาน|เมื่อคืน|คืนนี้|ขณะนี้|ปัจจุบัน|อัปเดต|อัพเดท|สัปดาห์นี้|เดือนนี้|ปีนี้|ข่าว|\b(?:today|now|latest|current|currently|recent|newest|tonight|tomorrow|yesterday|breaking|news|this (?:week|month|year))\b/i;
const FRESH_WORDS = new Set('วันนี้ ล่าสุด พรุ่งนี้ เมื่อวาน เมื่อคืน คืนนี้ ขณะนี้ ปัจจุบัน อัปเดต อัพเดท today now latest current currently recent newest tonight tomorrow yesterday new'.split(' '));
const ASK = new Set('วิธี แก้ ทำ ใช้ เขียน สร้าง ปัญหา เกิด ขึ้น สอน อธิบาย งาน ไทย ภาษา'.split(' ')); // คำไทยในคำถามโค้ด ("วิธีแก้ CORS error ใน Workers"): คู่มือเป็นภาษาอังกฤษ คำพวกนี้ไม่ช่วยหา
// คำตอบที่อยากได้เป็นแบบไหน: วันเวลา เบอร์โทร หรือจำนวนเงิน · ท่อนที่มีของแบบนั้นอยู่น่าจะเป็นคำตอบมากกว่าท่อนที่พูดถึงเรื่องเดียวกันเฉย ๆ
const MON_TXT = '(?:ม\\.?ค\\.?|ก\\.?พ\\.?|มี\\.?ค\\.?|เม\\.?ย\\.?|พ\\.?ค\\.?|มิ\\.?ย\\.?|ก\\.?ค\\.?|ส\\.?ค\\.?|ก\\.?ย\\.?|ต\\.?ค\\.?|พ\\.?ย\\.?|ธ\\.?ค\\.?|มกรา|กุมภา|มีนา|เมษา|พฤษภา|มิถุนา|กรกฎา|สิงหา|กันยา|ตุลา|พฤศจิกา|ธันวา|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)';
const WANT = [ // [ถามแบบนี้, หน้าตาของคำตอบ]
  [/เบอร์|โทรศัพท์ติดต่อ|ติดต่อที่ไหน|สายด่วน|call ?center|hotline|phone number/i, /\b0\d{1,2}[- .]?\d{3}[- .]?\d{3,4}\b|(?:โทร|สายด่วน|call ?center|hotline)[^\d\n]{0,24}1\d{3}\b/i],
  [/ราคา|กี่บาท|ค่าธรรมเนียม|ค่าใช้จ่าย|ค่าส่ง|ค่าเทอม|ค่าสมัคร|ค่าแรง|เงินเดือน|how much|\b(?:price|cost|fee|salary)s?\b/i, /\d[\d,.]*\s*(?:-|–|ถึง)?\s*(?:บาท|฿|ดอลลาร์|ล้าน|แสน|THB|USD|baht|dollars?)|[฿$€£]\s?\d/i],
  [/เวลา(?:เปิด|ปิด|ทำการ)|เปิดปิด|เปิดกี่โมง|ปิดกี่โมง|(?:opening|business) hours|what time/i, /\d{1,2}[.:]\d{2}|\d{1,2} ?(?:am|pm|น\.|โมง)\b|24 ?(?:ชั่วโมง|ชม|hours)/i],
  [/วันไหน|วันที่เท่า|เมื่อไหร่|เมื่อไร|กี่โมง|เดือนไหน|กำหนดการ|\bwhen\b|what (?:day|date|time)|\bdates?\b|\bschedule\b/i, new RegExp(`\\d{1,2}\\s*(?:-\\s*\\d{1,2}\\s*)?${MON_TXT}|${MON_TXT}[a-z]*\\.? \\d{1,2}\\b|\\b\\d{1,2}/\\d{1,2}/\\d{2,4}\\b|\\d{1,2}[.:]\\d{2} ?(?:น\\.|am\\b|pm\\b)`, 'i')],
];
const wanted = text => { const l = WANT.filter(x => x[0].test(text)).map(x => x[1].source); return l.length ? new RegExp(l.join('|'), 'i') : null; }; // ถามทั้งเวลาเปิดและเบอร์โทร: ท่อนที่มีอย่างใดอย่างหนึ่งก็นับ
// คำค้นอังกฤษที่มีตัวใหญ่ปนตัวเล็ก: คำที่ขึ้นต้นด้วยตัวใหญ่คือชื่อเรื่อง (LINE Messaging API send push message) · เขียนตัวใหญ่หรือตัวเล็กทั้งหมดบอกอะไรไม่ได้
const bigNames = text => { const ws = (text.match(/[A-Za-z][\w.+#]*/g) || []).filter(w => !STOP.has(w.toLowerCase())), up = ws.filter(w => /^[A-Z]|[a-z][A-Z]/.test(w)); return !isThai(text) && up.length && ws.length - up.length >= 2 ? up : []; };
export function parseQuery(q, now = Date.now()) {
  const raw = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 400), site = [...raw.matchAll(/\bsite:([a-z0-9.-]+)/gi)].map(m => bareHost(m[1])), text = raw.replace(/\bsite:\S+/gi, ' ').replace(/["“”]/g, ' '), runs = [], said = words(text, 400, runs), all = canon(said, runs), seen = new Set(), terms = [], real = new Map(said.map(w => [stem(w), w]));
  const day = new Date(now + 7 * 36e5), be = day.getUTCFullYear() + 543;
  for (const w of all) {
    if (seen.has(w)) continue; seen.add(w);
    const alt = []; if (/^\d{4}$/.test(w)) { const y = +w; if (y >= 2540 && y <= 2600) alt.push(String(y - 543)); else if (y >= 1997 && y <= 2057) alt.push(String(y + 543)); } // พ.ศ. กับ ค.ศ.
    if (w[0] === '=') alt.push(...groups().alt.get(w)); else if (real.get(w) !== w) alt.push(real.get(w)); // คำที่มีอยู่จริงในคลัง
    if (/^v\d+$/.test(w)) alt.push(w.slice(1)); // v4 = 4
    if (/^(?:[1-9]|10)$/.test(w) && all.some((x, i) => x === 'ที่' && all[i + 1] === w)) alt.push(NUMS[+w]);
    const base = w[0] === '=' ? w.slice(1) : real.get(w) || w, soft = STOP.has(base) || FRESH_WORDS.has(base) || (w.length < 2 && !/^[\dก-ฮ]$/.test(w));
    terms.push({ w, alt, soft, ask: ASKS.has(base) || ASKS.has(w) });
  }
  if (terms.filter(t => !t.soft && /^[a-z]/.test(t.w)).length > 1) for (const t of terms) if (ASK.has(t.w)) t.soft = true;
  if (!terms.some(t => !t.soft)) for (const t of terms) t.soft = false; // คำถามมีแต่คำทั่วไป: ใช้ทุกคำ
  // คู่คำที่เขียนติดกัน ("ใบ ขับขี่", "dark mode"): หน้าที่มีทั้งคู่ติดกันตรงเรื่องกว่าหน้าที่มีคำกระจายกันอยู่
  const soft = new Set(terms.filter(t => t.soft).map(t => t.w)), pairs = new Map(), digit = w => /^v?\d/.test(w), model = []; // model = ชื่อกับเลขรุ่น: Windows 12, GPT-6, RTX 5090
  const next = i => (soft.has(all[i + 1]) && !soft.has(all[i]) && i + 2 < all.length && runs[i] === runs[i + 2] && !/^\d/.test(all[i]) && !/^\d/.test(all[i + 2]) ? i + 2 : i + 1); // "mysql find duplicates": คำกริยากลาง ๆ คั่นอยู่ ก็ยังเป็นคู่กัน
  for (let i = 0; i + 1 < all.length && pairs.size < 9; i++) { const a = all[i], b = all[next(i)]; const num = /^\d/.test(a) ? UNIT.test(b) : /^\d/.test(b) && !soft.has(a) && !/^[a-z]/.test(a); if (num || (a === 'ที่' && /^\d{1,2}$/.test(b)) || (runs[i] === runs[i + 1] && !soft.has(b) && (!soft.has(a) || HEAD.has(a)) && !a.startsWith(b))) { pairs.set(a + ' ' + b, [a, b]); if (/^\d/.test(b) && !digit(a) && !soft.has(a) && !UNIT.test(all[i + 2] || '') && !/^(?:19|20|25)\d\d$/.test(b) && !ASKS.has(a.replace('=', '')) && (/^[a-z]/.test(a) || (a[0] === '=' && groups().alt.get(a).some(f => /^[a-z]/.test(f))))) model.push([a, b]); } }
  const hard = terms.filter(t => !t.soft), named = hard.filter(t => !t.ask && !digit(t.w) && !UNIT.test(t.w)), subj = (named.length ? named : hard.filter(t => !digit(t.w)).length ? hard.filter(t => !digit(t.w)) : hard).map(t => t.w); if (!named.length) for (const t of hard) t.ask = false;
  const long = all.filter(w => w[0] === '=' && !soft.has(w) && groups().alt.get(w).some(f => / /.test(f) && /^[a-z]/.test(f) && (' ' + said.join(' ') + ' ').includes(' ' + f + ' '))); // ชื่ออังกฤษหลายคำ (dark mode) ที่รวมเป็นคำเดียว: พบแล้วนับเป็นคู่คำที่ติดกันด้วย
  const big = bigNames(text), named2 = new Set(canon(big.flatMap(w => words(w)))), caps = [...new Set(big.filter(w => /^[A-Z]{3,}$/.test(w)))];
  const years = terms.map(t => (/^\d{4}$/.test(t.w) ? (+t.w > 2400 ? +t.w - 543 : +t.w) : 0)).filter(y => y > 1990 && y < 2100);
  return { raw, text: text.trim(), site, said, key: [...new Set(said.filter(w => !STOP.has(w) && !FRESH_WORDS.has(w)))], names: [...new Set(said.filter(w => /^[a-z][a-z0-9]{2,}$/.test(w)))], terms, hard, subj, model, brand: new Set(isThai(text) ? subj.filter(w => /^[a-z]/.test(w) || (w[0] === '=' && groups().alt.get(w).some(f => /^[a-z]/.test(f) && (' ' + said.map(stem).join(' ') + ' ').includes(' ' + f.split(' ').map(stem).join(' ') + ' ')))) : subj.filter(w => named2.has(w))), caps, pairs: [...pairs.values()], long: [...new Set(long)], fresh: FRESH.test(text) || years.includes(day.getUTCFullYear()), years, answer: wanted(text), be, thai: isThai(text), number: /ราคา|กี่|เท่าไหร่|เท่าไร|บาท|วันที่|เมื่อไหร่|เมื่อไร|how much|how many|price|cost|when|date/i.test(text) };
}

// ---------- ถามเรื่องโค้ดเป็นภาษาไทย ----------
// คู่มือเกือบทั้งหมดเป็นภาษาอังกฤษ: แปลคำไทยที่รู้จัก (DEV) เป็นคำที่คู่มือใช้ แล้วถามคลังอีกรอบ · "Tailwind จัด div ให้อยู่กลางจอ" → "Tailwind div center"
// sure = คำที่มีความหมายในคำถามแปลได้กี่ส่วน: "ออกใบกำกับภาษีด้วย PHP" เหลือแค่ PHP หน้าที่พูดถึง PHP เฉย ๆ จึงไม่ใช่คำตอบ
const DEVISH = /\b(?:html5?|css3?|s[ac]ss|javascript|js|typescript|tsx?|jsx|json|ajax|jquery|react|redux|next\.?js|vue|nuxt|angular|svelte|vite|webpack|tailwind(?:css)?|bootstrap|node(?:\.?js)?|express\.?js|nest\.?js|deno|npm|npx|yarn|pnpm|python|pip|django|flask|fastapi|pandas|numpy|matplotlib|pytorch|tensorflow|jupyter|php|composer|laravel|wordpress|java|kotlin|spring boot|swiftui|flutter|dart|xcode|expo|electron|unity|godot|golang|rust|ruby|rails|sql|mysql|mariadb|postgres(?:ql)?|sqlite|mongo(?:db)?|redis|firebase|firestore|supabase|prisma|graphql|apis?|sdk|webhook|websocket|git|github|gitlab|docker(?:file)?|kubernetes|k8s|nginx|apache|linux|ubuntu|bash|shell|powershell|terminal|ssh|ssl|cron(?: ?job)?|regex|array|string|int|dict(?:ionary)?|object|function|div|flexbox|props|hooks?|component|query|commit|container|localhost|cors|jwt|oauth|env|vs ?code|codex|claude code|mcp|cloudflare|workers|vercel|netlify|arduino|esp32|raspberry pi)\b|c\+\+|[cf]#|\.net\b/i, IDENT = /\b(?:use|get|set|to|on|is|has|add|create|remove|append|find|query)[A-Z]\w+|\w\(\)|[a-z]_[a-z]|(?:Error|Exception)\b/, FILL = new Set('วิธี ทำ ใช้ ใช้งาน เขียน โค้ด โปรแกรม สอน อธิบาย งาน ภาษา ปัญหา เกิด ขึ้น ลง ออก เข้า ผ่าน ไว้ ที ละ ครั้ง โดน เจอ ลอง จัด เวลา ง่าย ๆ ดี เอา ใส่ ค่อย เลย จริง ถูก ไหน แล้ว เวลา ของ ให้ อยู่'.split(' '));
let DEVS = null, LONGS = null;
export function inEnglish(q, now = Date.now()) {
  const raw = String(q || '').normalize('NFC').replace(/\bsite:\S+/gi, ' '); if (!isThai(raw) || !(DEVISH.test(raw) || IDENT.test(raw))) return null;
  DEVS ||= new Map(DEV.flatMap(([th, en]) => th.map(w => [w, en]))); LONGS ||= [...DEVS.keys()].filter(w => w.length > 5).sort((a, b) => b.length - a.length);
  const out = [], more = new Map(); let known = 0, miss = 0, run = '';
  const put = en => { out.push(en[0]); known++; if (en.length > 1) more.set(stem(en[0].split(' ').at(-1)), en.slice(1)); };
  const rest = () => { const w = run && LONGS.find(x => run.includes(x)); if (w) put(DEVS.get(w)); if (run) miss += thai(w ? run.replace(w, ' ') : run).filter(x => !STOP.has(x) && !FILL.has(x)).length; run = ''; }; // ตัวตัดคำแบ่งผิดที่ (ทำตัว|ละคร) ก็ยังหาคำยาวเจอ
  for (const [part] of raw.matchAll(/[\u0E00-\u0E7F]+|[^\u0E00-\u0E7F]+/g)) {
    if (!isThai(part)) { out.push(part.trim()); known += (part.match(/[a-z][\w.+#]*/gi) || []).filter(w => !STOP.has(w.toLowerCase())).length; continue; }
    const l = thai(part); for (let i = 0; i < l.length;) {
      let n = Math.min(7, l.length - i), en = null; while (n > 0 && !(en = DEVS.get(l.slice(i, i + n).join('')))) n--;
      if (en) { rest(); put(en); i += n; } else run += l[i++];
    }
    rest();
  }
  const Q = parseQuery(out.join(' '), now); for (const t of Q.terms) for (const w of more.get(t.w) || []) t.alt.push(w, stem(w)); // remove = delete ก็ใช่
  return Q.hard.length < 2 ? null : { ...Q, sure: known / Math.max(1, known + miss) };
}

// ---------- คัดท่อนที่ตรงคำถาม ----------
export function blocksOf(text, size = 520) { // แบ่งหน้าเป็นท่อนตามบรรทัด หัวข้อเริ่มท่อนใหม่ โค้ดไม่ถูกตัดกลาง
  const out = []; let cur = '', head = '', top = '', up = ''; // up = หัวข้อใหญ่ที่หัวข้อย่อยนี้อยู่ใต้
  const push = () => { if (cur.trim()) out.push({ head, up, t: cur.trim() }); cur = ''; };
  const lines = []; let code = null; for (const l of String(text || '').split('\n')) { if (code !== null) { code += '\n' + l; if (l.trim() === '```') { lines.push(code); code = null; } } else if (l.trim() === '```') code = l; else lines.push(l); } if (code !== null) lines.push(code);
  for (const l of lines) {
    const at = /^(##+) (.*)$/.exec(l); if (at && !l.includes('\n')) { push(); head = at[2].trim().slice(0, 160); if (at[1].length > 2) up = top; else { up = ''; top = head; } cur = l; continue; }
    if (l.length > size * 1.6 && !l.startsWith('```')) { push(); for (let i = 0; i < l.length;) { let e = Math.min(l.length, i + size); if (e < l.length) { const sp = l.lastIndexOf(' ', e); if (sp > i + size * .5) e = sp; } cur = l.slice(i, e); push(); i = e; } continue; } // ย่อหน้ายาว
    if (cur && cur.length + l.length > size) push();
    cur += (cur ? '\n' : '') + l;
  }
  push(); return out;
}
const has = (set, t) => set.has(t.w) || t.alt.some(a => set.has(a));
// คำค้นที่ AI เขียนมักยาว 10-15 คำ และไม่มีหน้าไหนมีครบทุกคำ: ตั้งเป้าเต็มที่ n คำแรก คำที่เกินนับหนึ่งในสี่
const most = (list, n) => list.reduce((a, x, i) => a + (i < n ? x : x / 4), 0);
// คะแนนความตรงของข้อความหนึ่งก้อน 0-1: มีคำที่ถามครบแค่ไหน (62%) และคำอยู่ติดกันแบบที่ถามแค่ไหน (38%) · คำหายากมีน้ำหนักกว่า
// on (ตรงเรื่องแค่ไหน) ดู 4 คำแรกที่เป็นชื่อเรื่องเป็นหลัก เพราะคำท้าย ๆ ของคำค้นยาวเป็นรายละเอียด
export function matcher(Q, idf = {}, drop = null) {
  const want = Q.hard.length ? Q.hard : Q.terms, long = new Set(Q.long || []), asks = new Set(want.filter(t => t.ask).map(t => t.w)), w = x => (idf[x] ?? (want.some(t => t.w === x) ? 1 : .5)) * (/^v\d+$/.test(x) || asks.has(x) ? .5 : long.has(x) ? 1.5 : 1), about = want.filter(t => (Q.subj || []).includes(t.w)), first4 = new Set(about.slice(0, 4)), aw = t => Math.sqrt(w(t.w)) * (Q.brand?.has(t.w) ? 2 : 1) * (first4.has(t) ? 1 : .3), asum = about.reduce((a, t) => a + aw(t), 0), models = (Q.model || []).map(p => p.join(' ')), sum = most(want.map(t => w(t.w)), 6) || 1, keys = new Map((Q.pairs || []).map(([a, b]) => [a + ' ' + b, (w(a) + w(b)) / 2])), psum = most([...keys.values(), ...[...long].map(w)], 4), first = new Set((Q.pairs || []).map(p => p[0]));
  const hit = drop?.size ? (set, t) => !drop.has(t.w) && has(set, t) : has;
  return (raw, extra = null) => { // raw = คำจาก words() · extra = คำของหัวข้อที่ก้อนนี้อยู่ใต้ (นับให้ 70%)
    const ws = canon(raw), set = new Set(ws), got = new Set(); let c = 0, p = 0; for (const x of raw) set.add(stem(x));
    for (const t of want) if (hit(set, t)) c += w(t.w); else if (extra && hit(extra.set, t)) c += w(t.w) * .7;
    for (const l of extra ? [ws, extra.ws] : [ws]) for (let i = 0; i + 1 < l.length; i++) if (first.has(l[i])) { const k = l[i] + ' ' + l[i + 1]; if (keys.has(k) && !got.has(k)) { got.add(k); p += keys.get(k) * (l === ws ? 1 : .7); } }
    for (const x of long) if (set.has(x)) p += w(x); else if (extra && extra.set.has(x)) p += w(x) * .7;
    const cov = Math.min(1, c / sum), seen = t => hit(set, t) || (extra && hit(extra.set, t)), on = asum ? Math.min(1, about.reduce((a, t) => a + (seen(t) ? aw(t) : 0), 0) / asum) : 1;
    return { cov, rel: psum ? .62 * cov + .38 * Math.min(1, p / psum) : cov, on, mod: models.length ? models.filter(k => got.has(k)).length / models.length : 1, set, ws }; // on = พูดถึงเรื่องที่ถามแค่ไหน · mod = ตรงรุ่นที่ถามแค่ไหน (0-1)
  };
}
// aim = หน้านี้ถูกเลือกมาเพราะเป็นหน้าราคาหรือหน้าติดต่อของเว็บที่ถามถึง: ท่อนที่มีคำตอบแบบที่ถาม (จำนวนเงิน เบอร์โทร) ได้เข้ารอบแม้ไม่มีคำของคำถาม
export function passages(text, Q, { max = 1600, idf = {}, size = 520, title = '', aim = false } = {}) {
  const want = Q.hard.length ? Q.hard : Q.terms, names = new Set(want.map(t => t.w)), full = title + ' ' + text, drop = new Set((Q.caps || []).filter(w => !isThai(full) && !new RegExp(`(?<![A-Za-z])${w[0]}(?:${w.slice(1)}|${w.slice(1).toLowerCase()})(?![a-z])`).test(full)).map(w => stem(w.toLowerCase()))), /* ถามถึง LINE หรือ SET: หน้าที่มีแต่ line, set ตัวเล็กไม่ใช่เรื่องเดียวกัน */ score = matcher(Q, idf, drop), bs = blocksOf(text, size), heads = new Map();
  const sc = bs.map((b, i) => {
    const ws = words(b.t, 3000), k = b.up + '\n' + b.head; if (b.head && !heads.has(k)) { const raw = [...words(b.up, 200), '|', ...words(b.head, 200)], hw = canon(raw); heads.set(k, { ws: hw, set: new Set([...hw, ...raw.map(stem)]) }); }
    const m = score(ws, b.head ? heads.get(k) : null); let tf = 0; for (const x of m.ws) if (names.has(x)) tf++;
    const fits = aim && Q.answer?.test(b.t); return { i, b, set: m.set, up: b.head ? heads.get(k).set : null, cov: fits ? Math.max(.05, m.cov) : m.cov, rel: m.rel, s: (fits ? .35 : 0) + m.rel + Math.min(.15, tf / Math.max(30, ws.length)) + (m.cov <= 0 ? 0 : Q.answer ? (Q.answer.test(b.t) ? .16 : 0) : Q.number && /\d/.test(b.t) ? .1 : 0) + (i < 3 ? .04 : 0) };
  });
  if (sc.length > 3) { // คำที่มีทั่วทั้งหน้า (type ในหน้า TypeScript) ไม่บอกว่าท่อนไหนตอบ คำที่มีไม่กี่ท่อน (useState) บอก
    const own = (x, t) => (has(x.set, t) ? 1 : x.up && has(x.up, t) ? .7 : 0), top = Math.max(...sc.map(x => x.rel));
    const w = want.map(t => { const n = sc.filter(x => own(x, t)).length; return n ? (idf[t.w] ?? 1) * (t.ask ? .5 : 1) * Math.log(1 + sc.length / n) : 0; }), all = most([...w].sort((a, b) => b - a), 6) || 1;
    for (const x of sc) if (x.cov > 0) x.s += .4 * (top * Math.min(1, want.reduce((a, t, i) => a + w[i] * own(x, t), 0) / all) - x.rel);
  }
  const order = [...sc].sort((a, b) => b.s - a.s || a.i - b.i), code = i => bs[i]?.t.includes('```');
  const choose = max => { // โค้ดตัวอย่างใต้ย่อหน้าที่เลือก (หรือเหนือขึ้นไปหนึ่งท่อน) คือคำตอบของคำถามเรื่องโค้ด แต่ตัวโค้ดเองมักไม่มีคำของคำถาม: เอามาด้วยเท่าที่ยังมีที่
    const take = new Set(), told = new Set(); let n = 0; const cost = ({ t, up, head }) => t.length + 5 + (up && !told.has(up) ? up.length + 4 : 0) + (told.has(head) || t.startsWith('##') ? 0 : head.length + 4), add = i => { if (take.has(i) || (take.size && n + cost(bs[i]) > max)) return; n += cost(bs[i]); take.add(i); told.add(bs[i].up).add(bs[i].head); };
    for (const x of order) { if (take.size && (x.cov <= 0 || x.s < order[0].s * .45)) break; add(x.i); if (take.has(x.i) && code(x.i + 1)) add(x.i + 1); if (n >= max) break; }
    const pick = [...take].sort((a, b) => a - b), shown = new Set(['']); let out = '', last = -2;
    for (const i of pick) { const { b } = sc[i], line = (h, mark) => (shown.has(h) ? '' : `${mark} ${h}\n`), over = line(b.up, '##'), own = /^##+ /.test(b.t) ? '' : line(b.head, b.up ? '###' : '##'); out += (out ? (i === last + 1 ? '\n' : '\n...\n') : '') + over + own + b.t; last = i; shown.add(b.up).add(b.head); }
    return { pick, text: out.slice(0, max + 400) };
  }, { pick, text: got } = choose(max), all = []; for (const i of pick) all.push(...words(sc[i].b.t + ' ' + sc[i].b.head, 3200), '|');
  const sum = score([...words(title, 300), '|', ...all]); return { text: got, cut: n => (n === max ? got : choose(n).text), cov: sum.cov, on: sum.on, mod: sum.mod, best: order.reduce((a, x) => Math.max(a, x.rel), 0) }; // cut = เลือกท่อนใหม่ให้พอดีกับที่ที่น้อยลง
}
