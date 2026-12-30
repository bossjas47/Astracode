// ---------- ตัวค้นเว็บของเราเอง: ตัวเก็บหน้าเว็บ (KyberBot) ----------
// มารยาท: บอกชื่อจริงพร้อมลิงก์อธิบาย · ทำตาม robots.txt, Crawl-delay, noindex และ Content-Signal · เว็บละไม่เกิน 1 คำขอต่อวินาที
// เว็บที่ปิดประตูใส่บอต (403, หน้าตรวจคน) = เลิกเก็บเว็บนั้น ไม่หาทางอ้อม · เปิดหน้าไหนไม่ได้ไม่ยิงซ้ำ
import { BOT_UA, bareHost, jumpOf, cleanUrl, factsOf, hash53, hostOf, lost, indexText, isMd, isThai, mdOf, pageFacts, pageId, pageLike, pageLinks, parseFeed, parseLlms, parseRobots, parseSitemap, robotsAllow, slugText, thaiShare, unent } from './webtext.js';
import { dayTag, domainOf, siteTag } from './searchindex.js';
import { SEED_VER, seedHosts } from './searchseeds.js';

const HOUR = 36e5, DAY = 864e5, sleep = ms => new Promise(r => setTimeout(r, ms)), full = e => !!e?.overloaded || /overloaded/i.test(String(e?.message));
// ms = ผู้เรียกรอได้นานเท่าไร: เกินแล้วคลังข้ามงานนี้ (ได้ null) ไม่ให้งานที่ไม่มีใครรอมาขวางคิว
export const indexCall = env => async (path, body, ms = 0) => {
  const ns = env.SEARCHIDX; if (!ns) return null; const b = JSON.stringify({ ...body, ...(ms && { by: Date.now() + ms }) }), ask = () => ns.get(ns.idFromName('main'), { locationHint: 'apac' }).fetch('https://index/' + path, { method: 'POST', body: b });
  const r = await ask().catch(async e => { if (e?.overloaded) throw e; await sleep(250); return ask(); }); // คลังเริ่มใหม่ตอน deploy: ต่อสายใหม่อีกครั้งเดียว
  const d = await r.json(); if (d?.error) throw new Error('index ' + path + ': ' + d.error); return d?.late ? null : d;
};
/** ที่นั่งจำกัดต่อ isolate: รอด้วยนาฬิกาของตัวเอง ห้ามรอ promise ของงานอื่น (งานนั้นถูกยกเลิกกลางทางได้ คนที่รออยู่จะค้างไม่มีวันจบ)
 *  คืนที่นั่ง = ตั้ง seat.end เป็น 0 · เวลาในอนาคต = เว้นช่วงก่อนคนถัดไป · ตัวที่หายไปโดยไม่คืน ที่นั่งหลุดเองเมื่อครบ hold · รอเกิน until = ได้ null */
export const seats = (max, hold) => { let held = []; return async (until = Infinity) => { for (;;) { const now = Date.now(); if (now > until) return null; held = held.filter(s => s.end > now); if (held.length < max) { const seat = { end: now + hold }; held.push(seat); return seat; } await sleep(Math.max(1, Math.min(50, ...held.map(s => s.end - now)))); } }; };
// ไฟล์ใหญ่ (sitemap, llms.txt) อ่านพร้อมกันได้ 2 ไฟล์ต่อ isolate: หน่วยความจำของ Worker มีแค่ 128 MB
const bigTurn = seats(2, 90e3), leave = seat => () => { seat.end = 0; };

// ---------- อ่านหนึ่งที่อยู่ ----------
const tis = b => { let s = ''; for (let i = 0; i < b.length; i++) { const c = b[i]; s += c < 0x80 ? String.fromCharCode(c) : c >= 0xA1 && c <= 0xFB ? String.fromCharCode(0x0E01 + c - 0xA1) : c === 0xA0 ? ' ' : c === 0x85 ? '...' : c === 0x93 || c === 0x94 ? '"' : c === 0x91 || c === 0x92 ? "'" : c === 0x96 || c === 0x97 ? '-' : ' '; } return s; };
export function decodeBody(bytes, type = '') { // เว็บไทยเก่ายังใช้ windows-874 / tis-620
  let cs = /charset=["']?([\w-]+)/i.exec(type)?.[1] || ''; if (!cs) cs = /<meta[^>]+charset=["']?\s*([\w-]+)/i.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 3000)))?.[1] || /^<\?xml[^>]*encoding=["']([\w-]+)/i.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 200)))?.[1] || 'utf-8';
  if (/^(tis-?620|windows-874|iso-8859-11|cp874)$/i.test(cs)) { const u = new TextDecoder().decode(bytes); return u.includes('\ufffd') ? tis(bytes) : u; } // ประกาศผิดก็มี: ถ้าอ่านเป็น UTF-8 ได้ครบให้ใช้ UTF-8
  try { return new TextDecoder(cs).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
}
export async function readBytes(body, max, until, part = false) { // อ่านไม่เกิน max ไบต์แล้วตัดสาย
  const rd = body.getReader(), parts = []; let n = 0; const late = part ? new Promise(r => setTimeout(() => r({ done: true }), Math.max(0, until - Date.now()))) : null;
  try { while (n < max) { if (until && Date.now() > until) break; const { done, value } = await (part ? Promise.race([rd.read(), late]) : rd.read()); if (done) break; parts.push(value); n += value.length; } } finally { rd.cancel().catch(() => {}); }
  const out = new Uint8Array(Math.min(n, max)); let o = 0; for (const p of parts) { const c = p.subarray(0, Math.max(0, out.length - o)); out.set(c, o); o += c.length; if (o >= out.length) break; } return out;
}
const WALL = /<title[^>]*>\s*(?:just a moment|one moment,? please|attention required|checking your browser|security check|ddos-guard|are you (?:a )?(?:human|robot))/i; // หน้าตรวจคน: เว็บนี้ไม่ให้บอตเข้า
// part = หมดเวลากลางหน้าให้คืนเท่าที่อ่านได้ (เปิดเว็บสดตอนตอบคำถาม) · ตัวเก็บไม่ใช้ เพราะหน้าครึ่งเดียวไม่ควรเข้าคลัง
export async function grab(url, { timeout = 10000, max = 900000, accept = 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', ua = BOT_UA, headers = {}, part = false } = {}) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout), t0 = Date.now();
  try {
    const r = await fetch(url, { headers: { 'user-agent': ua, accept, 'accept-language': 'th,en;q=0.8', ...headers }, redirect: 'follow', signal: ac.signal });
    const type = r.headers.get('content-type') || '', o = { status: r.status, url: r.url || url, type, wall: r.headers.get('cf-mitigated') === 'challenge', store: r.status === 403 && r.headers.has('x-amz-request-id'), wait: +r.headers.get('retry-after') || 0, text: '' };
    if (!r.ok || !r.body) { r.body?.cancel().catch(() => {}); return o; }
    let body = r.body; if (/\.gz(\?|$)/i.test(url) && !/text\/|\/xml/.test(type)) { try { body = body.pipeThrough(new DecompressionStream('gzip')); } catch { /* อ่านดิบ */ } }
    const b = await readBytes(body, max, part ? t0 + timeout - 150 : Date.now() + timeout, part); o.text = /html|xml|text|json|gzip|octet|^$/i.test(type) ? decodeBody(b, type) : ''; o.big = b.length >= max;
    if (b.length < 20000 && WALL.test(o.text)) o.wall = true;
    return o;
  } catch (e) { return { status: 0, url, type: '', text: '', err: ac.signal.aborted ? 'timeout' : String(e?.cause?.code || e?.message || e).slice(0, 60) }; } finally { clearTimeout(t); }
}

// ---------- หน้าไหนเข้าคลังได้ ----------
const LANGS = new Set('ar az be bg bn bs ca cs cy da de el es et eu fa fi fr ga gl gu he hi hr hu hy id is it ja ka kk km kn ko ky lo lt lv mk ml mn mr ms my ne nl no pa pl pt ro ru si sk sl sq sr sv sw ta te tl tr uk ur uz vi zh pt-br zh-cn zh-tw zh-hans zh-hant es-419'.split(' '));
// ชื่อไฟล์ sitemap ที่บอกว่าเป็นภาษาอื่น: dotnet_ar-sa_1.xml (learn.microsoft.com มี 5,500 ไฟล์ ส่วนใหญ่เป็นภาษาอื่น)
const mapLang = u => { for (const m of new URL(u).pathname.toLowerCase().matchAll(/(?:^|[^a-z])([a-z]{2})[-_](?:[a-z]{2}|hans|hant)(?=[^a-z]|$)/g)) if (LANGS.has(m[1])) return true; return false; };
// กฎ "เก็บเฉพาะส่วนนี้" → ที่อยู่เริ่มต้น: ^/(docs|book/en) → /docs, /book/en · ส่วนที่ไม่ใช่ตัวอักษรตรง ๆ ตัดกลับไปถึง / ก่อนหน้า
export function startPaths(only, max = 12) {
  const s = String(only || ''); let i = 0;
  const any = () => { const l = seq(); while (s[i] === '|') { i++; l.push(...seq()); } return l; };
  const seq = () => {
    let outs = [['', 0]];
    while (i < s.length && s[i] !== '|' && s[i] !== ')') {
      const c = s[i++]; let alt = null; if (c === '^' || c === '$') continue;
      if (c === '(') {
        if (s[i] === '?' && s[i + 1] !== ':') { let d = 1; while (i < s.length && d) { const x = s[i++]; if (x === '\\') i++; else if (x === '(') d++; else if (x === ')') d--; } } // (?!…) บอกไม่ได้ว่าเริ่มที่ไหน
        else { if (s[i] === '?') i += 2; alt = any(); i++; }
      } else if (c === '\\') { const n = s[i++]; if (!/[a-z]/i.test(n)) alt = [[n, 0]]; }
      else if (c === '[') { while (i < s.length && s[i] !== ']') i++; i++; }
      else if (c !== '.') alt = [[c, 0]];
      const q = /[?*+]/.test(s[i] || '') ? s[i++] : ''; if (!alt) { outs = outs.map(o => [o[0], 1]); continue; }
      if (q === '?' || q === '*') alt = [...alt, ['', 0]];
      outs = outs.flatMap(o => (o[1] ? [o] : alt.map(a => [o[0] + a[0], a[1]]))).slice(0, 60);
    }
    return outs;
  };
  const got = new Set(any().map(([p, cut]) => (cut ? p.slice(0, p.lastIndexOf('/') + 1) : p))); return [...got].filter(p => p.length > 1 && p[0] === '/' && !(p.endsWith('/') && got.has(p.slice(0, -1)))).slice(0, max);
}
// own = เว็บที่เราเลือกเก็บเอง: my.clevelandclinic.org ไม่ใช่ภาษาพม่า
export const otherLang = (u, own = '') => { try { const x = new URL(u), seg = x.pathname.toLowerCase().split('/').slice(1, 4), l = s => LANGS.has(s) || (/^[a-z]{2}[-_][a-z]{2,4}$/.test(s) && LANGS.has(s.slice(0, 2))); return l(seg[0] || '') || l(seg[1] || '') || l((x.searchParams.get('hl') || x.searchParams.get('lang') || x.searchParams.get('locale') || '').toLowerCase()) || x.hostname !== own && l(x.hostname.split('.')[0]) && x.hostname.split('.').length > 2 && !/\.th$/.test(x.hostname); } catch { return true; } };
const JUNK = /บาคาร่า|บาคารา|สล็อต|สลอต|คาสิโน|แทงบอล|พนันออนไลน์|เว็บพนัน|เว็บตรง|เครดิตฟรี|ฝากถอน|หวยออนไลน์|แทงหวย|เว็บหวย|ยิงปลา|ไพ่ป๊อก|เสือมังกร|หนังโป๊|คลิปโป๊|หนังเอ็กซ์|หนัง ?18\+|คลิปหลุด|รับงาน.{0,12}(?:สาว|เอ็น)|ไซด์ไลน์|\b(?:ufa(?:bet|\d+)|pg ?slot|slotxo|sbobet|baccarat|sa ?gaming|sexy ?gaming|casino|joker ?\d{3}|xxx|porn|jav|hentai|onlyfans leak|escort)\b/i;
const PIRATE = /(?:ดู|เว็บ)(?:หนัง|ซีรี่ย์|ซีรีย์|ซีรีส์|ซีรี่ส์|อนิเมะ)(?:ใหม่|จีน|เกาหลี|ฝรั่ง)*\s?(?:ออนไลน์\s?ฟรี|ฟรี\s?ออนไลน์|ชนโรง|เต็มเรื่อง)|(?:อ่าน|แปล)(?:มังงะ|มังฮวา)[^|]{0,20}ฟรี/i; // เว็บแจกหนังและการ์ตูนละเมิดลิขสิทธิ์: ไม่เก็บ
export const junk = (...s) => { const t = s.join(' '); return JUNK.test(t) || (PIRATE.test(t) && !/ลิขสิทธิ์/.test(t)); };
// ลิงก์ไปเว็บอื่นในหน้าที่อ่าน ใช้หาเว็บใหม่เข้ารายชื่อ (ดู links ใน searchindex.js) · ลิงก์โฆษณาและลิงก์ที่เว็บบอกว่าไม่รับรอง (nofollow, sponsored, ugc) ไม่นับ
const CROWD = /(?:^|\.)(?:(?:facebook|fbcdn|messenger|instagram|threads|twitter|x|tiktok|youtube|linkedin|pinterest|reddit|whatsapp|snapchat|tumblr|quora|medium|vimeo|soundcloud|spotify|twitch|flickr|imgur|giphy|discord|telegram|disqus|gravatar|addtoany|addthis|sharethis|wordpress|blogger|blogspot|wixsite|weebly|paypal|trustpilot|github|githubusercontent|gitlab|bitbucket|cloudfront|amazonaws|azurewebsites|windows|googleapis|googleusercontent|gstatic|googletagmanager|googleadservices|doubleclick|jsdelivr|unpkg|gmail|outlook|onelink|agoda|booking|tripadvisor|klook|traveloka)\.(?:com|net|org|me|io)|(?:google|shopee|lazada|amazon|ebay|aliexpress)(?:\.[a-z]{2,3}){1,2}|(?:apps|itunes|maps|music|podcasts)\.apple\.com|(?:line|t|wa|m|fb|threads)\.me|lin\.ee|linktr\.ee|shp\.ee|shope\.ee|youtu\.be|goo\.gl|t\.co|bit\.ly|ow\.ly|cutt\.ly|tinyurl\.com|rebrand\.ly|forms\.gle|g\.page|g\.co|amzn\.to|discord\.gg|bsky\.app|w3\.org|schema\.org|creativecommons\.org|archive\.(?:org|ph)|(?:github|gitlab|pages|vercel|netlify|web|firebaseapp|herokuapp|workers|ngrok)\.(?:io|dev|app|com))$/i;
const ODD = /ufa|slot|casino|bacc?ara|(?:^|[^a-z])bet|bet\d|lotto|huay|pgsoft|sagame|joker\d|777|888|168|xxx|porn|(?:^|[^a-z])sex|sexy|jav|hentai|poker|gambl|sbobet|w88/i; // ชื่อแบบเว็บพนันและเว็บผู้ใหญ่ ที่มักฝังลิงก์ไว้ในเว็บที่ถูกแฮก
const FOREIGN = /\.(?:cn|ru|su|jp|kr|vn|tw|ir|tr|br|pl|cz|hu|ro|gr|ua|bg|sk|rs|hr|fr|it|es|pt|de|at|nl|be|se|fi|dk|no|il|id|mx|ar|cl|pe|kz|by|lt|lv|si)$/;
export function outHosts(html, url, max = 40) {
  const out = new Set(), own = domainOf(hostOf(url)); for (const m of String(html || '').matchAll(/<a\b[^>]*\bhref\s*=\s*["']?https?:\/\/([a-z0-9.-]{4,60})(?=[/"'?#\s>])[^>]*>/gi)) {
    const h = m[1].toLowerCase(); if (out.has(h) || domainOf(h) === own || h.split('.').length > 4 || !/\.[a-z]{2,}$/.test(h) || CROWD.test(h) || ODD.test(h) || FOREIGN.test(h) || /\brel\s*=\s*["'][^"']*(?:nofollow|sponsored|ugc)/i.test(m[0]) || !cleanUrl('https://' + h) || otherLang('https://' + h + '/')) continue;
    out.add(h); if (out.size >= max) break;
  } return [...out];
}
const GONE = /^(?:404|403|error|page not found|not found|ไม่พบหน้า|ไม่พบข้อมูล|access denied|just a moment|attention required|forbidden|untitled|index of \/|under construction|coming soon|domain (?:for sale|parked))/i;
// หน้าเว็บที่อ่านแล้ว → แถวในคลัง หรือเหตุผลที่ไม่เก็บ
export function toDoc(url, html, { at = 0, now = Date.now(), kind = 'th', host = '', facts = null } = {}) {
  const f = facts || pageFacts(html, url); if (f.noindex) return { no: 'noindex' };
  const canon = f.canon && bareHost(hostOf(f.canon)) === bareHost(host || hostOf(url)) && pageLike(f.canon) && new URL(f.canon).pathname.length > 1 ? f.canon : url;
  if (!f.title || GONE.test(f.title) || lost(f)) return { no: 'title' };
  if (junk(f.title, f.desc, slugText(url))) return { no: 'junk' };
  const th = f.lang === 'th' || thaiShare(f.title) > .3; if (!th && f.lang && f.lang !== 'en' && !isThai(f.title)) return { no: 'lang' };
  if (f.text.length + f.desc.length < 220) return { no: 'thin' };
  return docRow(canon, { title: f.title, h1: f.h1, desc: f.desc, text: f.text, at: f.pub || at || 0, mod: f.mod, th, kind, host: host || hostOf(url), site: f.site, now });
}
export function docRow(url, { title, h1 = '', desc = '', text = '', at = 0, mod = 0, th = false, kind = 'th', host = hostOf(url), site = '', now = Date.now() }) {
  const heads = [...text.matchAll(/^##+ (.{3,160})$/gm)].map(m => m[1]).filter(x => x !== title).slice(0, 24).join(' · ').slice(0, 1200), body = text.replace(/^##+ /gm, '').replace(/^```$/gm, '');
  const lead = (desc.length > 60 ? desc : body.replace(/\s+/g, ' ')).slice(0, 320).trim(), when = Math.min(at || 0, now), t = Math.max(when, mod > now ? 0 : mod || 0), g = [siteTag(host), 'k' + kind, th ? 'lth' : 'len'];
  if (when) { const d = dayTag(when); g.push(d, 'm' + d.slice(1, 7), 'y' + d.slice(1, 5)); } if (t && t !== when) g.push(dayTag(t));
  return { uid: pageId(url), url, title: title.slice(0, 240), lead, at: when || mod || 0, th: th ? 1 : 0, t: indexText(title + (h1 && h1 !== title && h1.length < 200 ? ' · ' + h1 : ''), 500), s: indexText(slugText(url) + ' ' + site, 400), b: indexText(`${desc}\n${heads}\n${body.slice(0, 2600)}`, 5000), g: g.join(' ') };
}

// ---------- ไปเยี่ยมหนึ่งเว็บ ----------
const VISIT = 6; // รุ่นของวิธีเก็บ: เพิ่มเลขเมื่อแก้วิธีหาหน้า (sitemap, feed, ลิงก์)
// job = งานจากคลัง (lease) · until = เวลาที่ต้องเลิก · ส่งผลผ่าน out: { docs, drop, done, log }
export async function visit(job, { until, plan, out, gap = 1000, now = () => Date.now() }) {
  const js = job.js || {}, origin = 'https://' + job.name;
  // ตัวเก็บเก่งขึ้น: เริ่มดูหน้าแรกกับแผนผังใหม่หนึ่งครั้ง (หน้าที่มีแล้วไม่โหลดซ้ำ) · รุ่น 6 เห็นลิงก์ที่ไม่มีเครื่องหมายคำพูด จึงเริ่มใหม่เฉพาะเว็บที่หน้าแรกเคยเห็นลิงก์ไม่เกิน 2 อัน
  if ((js.v || 0) < VISIT) { if (js.v !== 5 || !(js.links0 > 2)) for (const k of ['rt', 'home', 'maps', 'feed', 'ft', 'sm', 'md', 'llms']) delete js[k]; js.v = VISIT; }
  const log = (k, n = 1) => { out.log[k] = (out.log[k] || 0) + n; }, S = { last: 0, bad: 0, ok: 0 };
  const far = new Set(), look = r => { if (!js.found && out.links && far.size < 60) for (const h of outHosts(r.text, r.url)) far.add(h); }; // เว็บที่ระบบหาเจอเองไม่มีสิทธิ์แนะนำเว็บต่อ รายชื่อจึงไม่ไหลไปหาเครือข่ายเว็บปั่น
  const end = (o = {}) => { if (far.size) out.links(job.name, [...far]); out.done.push({ id: job.id, js, fail: 0, st: '', due: now() + HOUR, ...(kind !== job.kind ? { kind } : {}), ...o }); }; let kind = job.kind;
  const delay = Math.max(gap, js.d || 0), step = async (u, o = {}) => { const w = S.last + delay - now(); if (w > 0) await sleep(w); const r = await grab(u, { ...o, timeout: Math.max(2500, Math.min(o.timeout || 10000, until - now() + 2500)) }); S.last = now(); log('req'); return r; };
  const shut = r => r.wall || r.status === 403 || r.status === 401 || r.status === 451;
  // 1) robots.txt วันละครั้ง
  if (!js.rt || now() - js.rt > 20 * HOUR) {
    const r = await step(origin + '/robots.txt', { timeout: 9000, max: 400000, accept: 'text/plain,*/*;q=0.5' });
    if (r.status === 0) { const f = job.fail + 1; return end({ fail: f, st: f >= 5 ? 'dead' : '', why: r.err || 'network', due: now() + Math.min(7 * DAY, HOUR * 3 ** f) }); }
    if (shut(r) && !r.store) return end({ st: 'blocked', why: r.wall ? 'challenge' : 'robots ' + r.status, due: now() + 30 * DAY }); // store = เว็บวางบนที่เก็บไฟล์แบบ S3 ซึ่งตอบ 403 เมื่อไม่มีไฟล์: แปลว่าไม่มี robots.txt
    if (r.status === 429 || r.status >= 500) { const f = job.fail + 1; return end({ fail: f, st: f >= 8 ? 'dead' : '', why: 'robots ' + r.status, due: now() + Math.min(3 * DAY, HOUR * 2 ** f) }); }
    const isTxt = r.status === 200 && !/<html|<!doctype/i.test(r.text.slice(0, 400)), R = parseRobots(isTxt ? r.text : '');
    js.r = R.rules; js.d = R.delay; js.rt = now(); if (R.no) return end({ st: 'asked', why: 'robots: no AI search', due: now() + 30 * DAY });
    if (!robotsAllow(R.rules, '/') && !R.rules.some(x => x[0] && !/\.\w{2,5}\$?$/.test(x[1]))) return end({ st: 'asked', why: 'robots: disallow', due: now() + 30 * DAY });
    const rh = hash53(JSON.stringify(R.rules)); if (job.n > 0 && js.rh !== rh) for (let i = 0; i < 9 && (await out.prune(job.id, R.rules))?.more; i++); js.rh = rh; // กฎเปลี่ยน: หน้าที่เคยเก็บแต่ตอนนี้ห้ามอ่าน ต้องออกจากคลัง
    const maps = R.maps.filter(u => !otherLang(u, job.name)).map(u => cleanUrl(u) || '').filter(u => u && bareHost(hostOf(u)).split('.').slice(-2).join('.') === bareHost(job.name).split('.').slice(-2).join('.')).slice(0, 400);
    if (!js.maps || maps.length) js.maps = mergeMaps(js.maps, [...maps, ...(maps.some(u => !/news|image|video/i.test(u)) ? [] : ['/sitemap.xml', '/sitemap_index.xml', '/wp-sitemap.xml'].map(p => origin + p))].map(u => [u, 0]), js.only); // ไม่บอกแผนผัง หรือบอกแค่ของข่าว 2 วันล่าสุด: ลองที่อยู่มาตรฐานด้วย
  }
  const allow = u => { const x = new URL(u); return robotsAllow(js.r, x.pathname + x.search) && (!js.only || new RegExp(js.only, 'i').test(x.pathname)); }, mine = u => bareHost(hostOf(u)) === bareHost(job.name);
  const want = (list, base) => { const rows = [], seen = new Set(); for (const x of list) { const u = cleanUrl(x.url, base); if (!u || !mine(u) || /^https?:\/\/[^/]+\/?$/.test(u) || !pageLike(u) || otherLang(u, job.name) || !allow(u) || junk(slugText(u), x.title || '')) continue; const id = pageId(u); if (seen.has(id)) continue; seen.add(id); rows.push([id, u, x.at || 0, x.p ?? prio(x.at, now(), u)]); } return rows; };
  let urls = job.urls || [];
  // 2) หน้าแรก (ครั้งแรกเท่านั้น): หา feed และดูว่าเว็บให้บอตอ่านไหม
  if (!js.home) {
    const r = robotsAllow(js.r, '/') ? await step(origin + '/') : { status: 204, url: origin + '/', text: '', type: '' }; // robots.txt ปิดหน้าแรกแต่เปิดบางส่วน: เริ่มจากส่วนที่เปิดเลย
    if (shut(r)) return end({ st: 'blocked', why: r.wall ? 'challenge' : 'home ' + r.status, due: now() + 30 * DAY });
    if (r.status === 0 || r.status === 429 || r.status >= 500) { const f = job.fail + 1; return end({ fail: f, st: f >= 6 ? 'dead' : '', why: 'home ' + (r.err || r.status), due: now() + Math.min(3 * DAY, HOUR * 2 ** f) }); }
    js.home = now(); if (r.status === 200 && !mine(r.url)) S.away = r.url;
    const to = jumpOf(r.text, r.url), from = [...(js.only ? startPaths(js.only).map(p => cleanUrl(p, origin)) : []), to].filter(u => u && mine(u) && pageLike(u) && robotsAllow(js.r, new URL(u).pathname)); // หน้าแรกของคู่มือมักเป็นแค่หน้าส่งต่อ: เริ่มจากส่วนที่ต้องการเลย
    if (to && !mine(to)) S.away = to; if (from.length) await plan(job.id, from.map(u => [pageId(u), u, 0, 1]));
    if (r.status === 200 && r.text) {
      const f = pageFacts(r.text, origin); if (junk(f.title)) return end({ st: 'junk', why: 'title', due: now() + 90 * DAY }); look(r);
      if (js.found && kind === 'en') { if (f.lang === 'th') kind = 'th'; else if (f.lang && f.lang !== 'en') { far.clear(); return end({ st: 'lang', why: f.lang, due: now() + 180 * DAY }); } } // เว็บที่หาเจอเอง: เก็บเฉพาะไทยกับอังกฤษ
      if (job.kind !== 'code' && job.kind !== 'en' && !js.en && !js.only && !/\.th$/.test(job.name) && f.lang !== 'th' && thaiShare(f.title + f.desc + f.text.slice(0, 1500)) < .12) { js.only = THAI_PART; await plan(job.id, [[pageId(origin + '/th/'), origin + '/th/', 0, 1]]); } // เว็บต่างประเทศที่มีหน้าไทย: เก็บเฉพาะส่วนภาษาไทย
      const feeds = [...r.text.matchAll(/<link\b[^>]*type\s*=\s*["']?application\/(?:rss|atom)\+xml\b[^>]*>/gi)].map(m => cleanUrl(unent(/\bhref\s*=\s*["']?([^\s"'>]+)/i.exec(m[0])?.[1] || ''), r.url)).filter(u => u && !/comments/i.test(u)); if (!js.feed && feeds.length) js.feed = [...new Set(feeds)].slice(0, 2);
      if (mine(r.url)) { const d = toDoc(origin + '/', r.text.replace(/<link\b[^>]*rel=["']?canonical[^>]*>/i, ''), { now: now(), kind, host: job.name }); if (!d.no) out.docs.push({ ...d, at: 0, h: job.id, p: -1 }); } // หน้าแรก = หน้าแนะนำตัวของเว็บ (ชื่อหน่วยงาน เบอร์โทร)
      js.links0 = pageLinks(r.text, r.url).length; const rows = want(pageLinks(r.text, r.url).map(u => ({ url: u, p: 4 })), origin); if (rows.length) await plan(job.id, rows.slice(0, 200));
    }
  }
  // 3) feed: เรื่องใหม่ก่อน · เว็บข่าวทุก 20 นาที เว็บอื่นวันละ 2 ครั้ง
  if (js.feed?.length && now() - (js.ft || 0) > (kind === 'news' ? 18 * 6e4 : 12 * HOUR) && now() < until) {
    js.ft = now(); let fresh = 0;
    for (const f of js.feed.slice(0, 3)) {
      const r = await step(f, { accept: 'application/rss+xml,application/atom+xml,application/xml;q=0.9,*/*;q=0.5', timeout: 8000 }); if (r.status !== 200) { if (shut(r)) { js.feed = js.feed.filter(x => x !== f); } continue; }
      const items = parseFeed(r.text); fresh += items.filter(x => x.at > now() - 2 * DAY).length; const rows = want(items.map(x => ({ ...x, p: 0 })), f); if (rows.length) await plan(job.id, rows);
    }
    if (kind === 'en' && fresh >= 10) js.en = 1; if ((kind === 'th' || kind === 'en') && fresh >= 10) kind = 'news'; // ลงเรื่องใหม่วันละหลายเรื่อง: ตามแบบเว็บข่าว
  }
  // 4) เติมคิวจาก sitemap / llms.txt เมื่อคิวใกล้หมด
  if (js.llms !== 0 && kind === 'code' && now() - (js.llms || 1) > 7 * DAY && now() < until) {
    const seat = await bigTurn(), r = await step(origin + '/llms.txt', { timeout: 8000, max: 3000000 }).finally(leave(seat)); js.llms = now();
    if (r.status === 200 && !/<html/i.test(r.text.slice(0, 300))) { const items = parseLlms(r.text, origin).map(x => ({ ...x, url: x.url.replace(/\.md(?:x|\.txt)?$/, ''), p: 1 })), rows = want(items, origin); if (rows.length) await plan(job.id, rows.slice(0, 3000)); log('llms', rows.length); } else js.llms = 0;
  }
  let files = 0;
  while (urls.length + (S.added || 0) < 30 && files < 4 && now() < until - 4000) {
    const m = nextMap(js, kind, now()); if (!m) break; files++;
    const seat = await bigTurn(), r = await step(m[0], { accept: '*/*', timeout: 12000, max: 4000000 }).finally(leave(seat));
    if (r.status !== 200 || !r.text) { m[4] = (m[4] || 0) + 1; m[5] = now() + 2 * HOUR * m[4]; if (m[4] >= 5 || r.status === 404 || r.status === 410) js.maps = js.maps.filter(x => x !== m); continue; }
    m[4] = 0;
    const s = parseSitemap(r.text); log('maps');
    if (s.maps.length) { m[2] = now(); m[3] = 0; js.maps = mergeMaps(js.maps, s.maps.map(x => [cleanUrl(x.url, origin), x.at]).filter(x => x[0] && mapLike(x[0]) && !otherLang(x[0], job.name) && !mapLang(x[0])), js.only); continue; }
    if (!s.urls.length) { m[2] = now(); if (!/<urlset/i.test(r.text)) js.maps = js.maps.filter(x => x !== m); continue; }
    const rows = want(s.urls, origin), from = m[3] || 0; if (rows.length) js.sm = 1; // แผนผังที่ไม่มีหน้าของเราเลย (มีแต่ภาษาอื่น) ไม่นับ: ตามลิงก์ในหน้าแทน
    const part = rows.slice(from, from + 4000);
    if (!part.length) { m[2] = now(); m[3] = 0; continue; }
    const g = await plan(job.id, part); S.added = (S.added || 0) + (g?.added || 0);
    if (g?.stop >= 0) { m[3] = from + g.stop; break; } // คิวเต็ม: รอบหน้าอ่านต่อจากตรงนี้
    if (from + part.length < rows.length) m[3] = from + part.length; else { m[2] = now(); m[3] = 0; }
  }
  if (urls.length < 20 && now() + 2 * delay < until) urls = (await out.more(job.id)) || urls;
  // 5) คิวว่าง: กลับไปอ่านหน้าที่อ่านไว้นานที่สุดซ้ำ ให้คำในคลังตรงกับหน้าปัจจุบันและได้ลิงก์ใหม่ (ข่าวเก่าไม่ต้อง)
  const age = kind === 'code' ? 25 * DAY : kind === 'news' ? 0 : 60 * DAY; let again = false;
  if (age && job.n > 0 && urls.length < 10 && now() + 5 * delay < until) { const old = (await out.stale?.(job.id, now() - age)) || []; again = old.length >= 45; urls = [...urls, ...old.filter(x => !urls.some(y => y.uid === x.uid))].slice(0, 45); }
  // 6) เก็บหน้าในคิว
  let read = 0, spam = 0; const linkMode = (!js.sm || kind === 'code') && !(js.feed?.length > 0 && kind === 'news'), told = new Set(); // เว็บคู่มือโค้ด: sitemap มักไม่ครบ (docs.python.org, laravel.com) ตามลิงก์ในหน้าด้วย
  for (const x of urls) {
    if (now() + delay > until || S.bad >= 4) break;
    if (!allow(x.url)) { out.drop.push([job.id, x.p, x.uid, 30]); continue; }
    let r = await step(x.url); read++;
    if (r.status === 429 || r.status === 503) { S.slow = Math.min(DAY, Math.max(HOUR, r.wait * 1000)); break; }
    if (shut(r)) { S.bad++; S.deny = (S.deny || 0) + 1; out.drop.push([job.id, x.p, x.uid, 14]); continue; }
    if (r.status === 0 || r.status >= 500) { S.bad++; out.drop.push([job.id, x.p, x.uid, 2]); log('fail'); continue; }
    if (r.status !== 200 || !r.text || !(/html/i.test(r.type) || isMd(r.type, r.url, r.text))) { out.drop.push([job.id, x.p, x.uid, 60]); log('gone'); continue; }
    if (!mine(r.url)) { S.away = r.url; S.hops = (S.hops || 0) + 1; out.drop.push([job.id, x.p, x.uid, 60]); if (S.hops >= 6 && !S.ok) break; continue; }
    S.ok++; S.bad = 0; look(r); const make = () => toDoc(cleanUrl(r.url) || x.url, r.text, { at: x.at, now: now(), kind, host: job.name, facts: factsOf(r, cleanUrl(r.url) || x.url) }); let d = make();
    if (r.big && d.no === 'thin' && now() + delay < until) { const seat = await bigTurn(); r = await step(x.url, { max: 3000000 }).finally(leave(seat)); if (r.status !== 200) { out.drop.push([job.id, x.p, x.uid, 2]); log('fail'); continue; } d = make(); } // เนื้อหาอยู่หลังก้อนข้อมูลใหญ่: อ่านใหม่ให้ถึง
    if (d.no === 'thin' && kind === 'code' && (js.md ?? 1) > -4 && !r.big && mdOf(x.url) && now() + delay < until) { // หน้าเป็นแอป JS: ลองฉบับ .md ของหน้าเดียวกัน · ไม่มีติดกัน 5 หน้า = เว็บนี้ไม่ทำไว้
      const y = await step(mdOf(x.url), { accept: 'text/markdown,text/plain;q=0.9,*/*;q=0.1' }), ok = y.status === 200 && mine(y.url) && isMd(y.type, y.url, y.text); if (ok) { const z = toDoc(x.url, '', { at: x.at, now: now(), kind, host: job.name, facts: factsOf(y, x.url) }); if (!z.no) d = z; } js.md = ok ? 1 : (js.md ?? 1) - 1;
    }
    const hop = r.text.length < 6000 ? jumpOf(r.text, r.url) : ''; if (hop && !mine(hop)) S.away = hop; else if (hop && allow(hop)) S.added = (S.added || 0) + ((await plan(job.id, [[pageId(hop), hop, x.at, 1]]))?.added || 0); // หน้าส่งต่อ
    if (linkMode && (job.n || 0) < job.cap) { const rows = want(pageLinks(r.text, r.url).map(u => ({ url: u, p: 5 })), origin).filter(x => !told.has(x[0])).slice(0, 150); for (const x of rows) told.add(x[0]); if (rows.length) S.added = (S.added || 0) + ((await plan(job.id, rows))?.added || 0); } // เมนูซ้ำทุกหน้า: ส่งเฉพาะลิงก์ที่ยังไม่เคยบอกคลังในรอบนี้
    if (d.no) { out.drop.push([job.id, x.p, x.uid, d.no === 'thin' ? 30 : 90]); log(d.no); if (d.no === 'junk') spam++; continue; }
    if (d.uid !== x.uid) out.drop.push([job.id, x.p, x.uid, 90]); // หน้าซ้ำที่ชี้ไปหน้าหลัก
    out.docs.push({ ...d, h: job.id, p: d.uid === x.uid ? x.p : -1 }); log('docs'); if (out.docs.length >= 60) await out.flush();
  }
  if (S.deny >= 4 && !S.ok) return end({ st: 'blocked', why: 'pages 403', due: now() + 30 * DAY });
  if (spam >= 6 && spam > S.ok * .4) return end({ st: 'junk', why: 'pages', due: now() + 90 * DAY });
  if (S.slow) return end({ fail: job.fail + 1, why: 'slow down', due: now() + S.slow });
  if (S.bad >= 4) return end({ fail: job.fail + 1, st: job.fail >= 6 ? 'dead' : '', why: 'pages fail', due: now() + Math.min(3 * DAY, HOUR * 2 ** job.fail) });
  const more = urls.length > read || S.added || again || nextMap(js, kind, now());
  if (S.away && !S.ok && (S.hops >= 6 || (!S.added && urls.length <= read)) && (job.n || 0) < 3) { await out.moved?.(job, S.away); return end({ st: 'moved', why: hostOf(S.away), due: now() + 45 * DAY }); } // ทุกทางพาไปเว็บอื่น: เว็บนี้ย้ายบ้านแล้ว
  end({ due: now() + (more && (job.n || 0) < job.cap ? 90e3 : js.feed?.length ? (kind === 'news' ? 20 * 6e4 : 12 * HOUR) : DAY) });
}
const THAI_PART = '^/(?:[a-z]{2,3}/)?(?:th|th-th|th_th|thai)(?:[/.]|$)|[-_/]th(?:\\.html?)?/?$';
const mapLike = u => !/(image|video|product[_-]?tag|post_tag|category|author|tag)s?[-_\d]*(?:sitemap)?[-_\d]*\.xml|sitemap[-_](?:tag|image|video|author|categor)/i.test(u);
export const prio = (at, now, url) => (at ? (at > now - 2 * DAY ? 0 : at > now - 30 * DAY ? 1 : at > now - 365 * DAY ? 2 : at > now - 3 * 365 * DAY ? 4 : 6) : 3) + (/\?/.test(url) ? 1 : 0);
// maps = [[ที่อยู่, วันที่แก้, อ่านจบเมื่อ, อ่านถึงแถว, พลาดกี่ครั้ง, ลองใหม่ได้เมื่อ]] · ใหม่สุดก่อน เก็บไม่เกิน 150 ไฟล์ต่อเว็บ
const PLAINMAP = new Set('docs doc blog latest stable current manual guide guides learn com www the and page html'.split(' '));
export function mergeMaps(old = [], add = [], only = '') { // only = เก็บเฉพาะบางส่วนของเว็บ: ไฟล์ที่ชื่อตรงกับส่วนนั้น (หรือภาษาไทยของเว็บนอก) มาก่อน
  const thai = /(^|[^a-z])(th|thai)([^a-z]|$)/.test(only), part = only && only !== THAI_PART ? (String(only).toLowerCase().match(/[a-z]{3,}/g) || []) : [], rare = part.filter(w => !PLAINMAP.has(w)), ws = rare.length ? rare : part.filter(w => /^(?:docs?|blog|guides?|manual)$/.test(w));
  const re = only ? new RegExp(only, 'i') : null;
  const m = new Map((old || []).map(x => [x[0], x])); for (const [u, at] of add) { const o = m.get(u); if (!o) m.set(u, [u, at || 0, 0, 0, 0]); else if (at > (o[1] || 0)) o[1] = at; }
  const area = /(?:^|[^a-z])([a-z]{2}-[a-z]{2})(?=[^a-z]|$)/g, mine = only ? [...String(only).toLowerCase().matchAll(area)].map(m => m[1]) : [];
  const th = u => { if (!only) return 0; const p = new URL(u).pathname.toLowerCase(), a = [...p.matchAll(area)].map(m => m[1]); return (thai && /(^|[^a-z])(th|thai|thailand)([^a-z]|$)/.test(p) ? 1 : 0) + (ws.some(w => p.includes(w)) ? 2 : 0) - (mine.length && a.length && !a.some(x => mine.includes(x)) ? 4 : 0) - (/^\/[a-z]{2}(?:[-_][a-z]{2})?\//.test(p) && !re.test(p) ? 1 : 0); }; // ไฟล์ของภาษาและประเทศที่ไม่ได้เก็บไปท้ายสุด
  return [...m.values()].sort((a, b) => th(b[0]) - th(a[0]) || (b[1] || 0) - (a[1] || 0)).slice(0, 150);
}
export const nextMap = (js, kind, now) => (js.maps || []).find(m => !(m[5] > now) && (m[3] > 0 || !m[2] || (m[1] > m[2]) || now - m[2] > (/news/i.test(m[0]) ? HOUR : kind === 'news' ? 6 * HOUR : 5 * DAY)));

// ---------- หนึ่งรอบของตัวเก็บ (cron ทุกนาที) ----------
export async function crawlTick(env, { ms = 48000, lanes = 14, n = 40, gap = 1000, seed = true, call = indexCall(env) } = {}) {
  const until = Date.now() + ms; const share = k => call('lease', { n: k, hold: ms + 60000, ver: seed ? SEED_VER : '' }); let got = await share(n); if (!got) return null;
  if (got.seed === false) { await call('seed', { hosts: seedHosts(), ver: SEED_VER }); got = await share(n); } // คลังว่างหรือรายชื่อเว็บเปลี่ยน
  const out = { docs: [], drop: [], done: [], log: {} }; let docs = 0; const plan = (h, urls) => call('plan', { h, urls }); let busy = Promise.resolve();
  out.prune = (h, rules) => call('prune', { h, rules });
  const links = []; out.links = (from, to) => links.push({ from: domainOf(from), to });
  out.stale = async (h, before) => (await call('stale', { h, before }))?.urls;
  out.moved = async (job, url) => { // เว็บสำคัญที่ย้ายบ้าน: เพิ่มบ้านใหม่เข้ารายชื่อ (ถ้ายังไม่มี) เก็บเฉพาะส่วนที่ถูกส่งไป
    const to = new URL(url), seg = to.pathname.split('/').filter(Boolean)[0] || ''; if (((job.w || 0) < .6 && domainOf(to.hostname) !== domainOf(job.name)) || /^(login|accounts?|auth|sso|id)\./.test(to.hostname) || otherLang(url)) return; // เว็บเล็กตามไปเฉพาะเมื่อเป็นเจ้าของเดียวกัน
    await call('seed', { soft: true, hosts: [{ name: to.hostname, kind: job.kind, w: job.w, cap: job.cap, js: /^(docs?|documentation|manual|guides?|learn|reference|help|support|developers?|api|blog|wiki|kb)$/i.test(seg) ? { only: `^/${seg}($|/)` } : { only: `^/($|(docs?|documentation|manual|guides?|learn|reference|tutorials?|api|blog|changelog|help)($|/)${seg ? `|${seg.replace(/[^\w-]/g, '.')}($|/)` : ''})` } }] });
  };
  out.more = async h => (await call('next', { h }))?.urls; // หน้าที่เพิ่งเข้าคิวในรอบนี้ เก็บต่อได้เลย
  out.flush = () => (busy = busy.then(async () => { if (!out.docs.length && !out.drop.length && !out.done.length && !Object.keys(out.log).length) return; docs += out.docs.length; const p = { docs: out.docs.splice(0), drop: out.drop.splice(0), done: out.done.splice(0), log: out.log }; out.log = {}; await call('save', p).catch(async e => { if (!full(e)) throw e; await sleep(gap * 4); return call('save', p); }); }).catch(e => console.log('search save', e.message))); // คลังไม่ว่าง: รอแล้วบันทึกซ้ำ ไม่ทิ้งหน้าที่อ่านมาแล้ว
  const list = got.hosts.slice(); // ours = คลังของเราไม่ว่าง ไม่ใช่ความผิดของเว็บ: กลับมาใหม่ใน 5 นาที
  await Promise.all(Array.from({ length: lanes }, async () => { while (list.length && Date.now() < until - 5000) { const job = list.shift(); try { await visit(job, { until, plan, out, gap }); } catch (e) { const ours = full(e); out.done.push({ id: job.id, js: job.js, fail: job.fail + (ours ? 0 : 1), why: ours ? '' : 'bug ' + String(e.message).slice(0, 60), due: Date.now() + (ours ? 3e5 : HOUR) }); } } }));
  for (const job of list) out.done.push({ id: job.id, js: job.js, fail: job.fail, due: 0 }); // ยังไม่ถึงคิว: คืนงาน
  await out.flush(); if (links.length) await call('links', { list: links }).catch(e => console.log('search links', e.message)); return { hosts: got.hosts.length - list.length, docs };
}
// Cron ทุกนาที: ปลุกตัวเก็บให้ทำงานใน Durable Object ของมันเอง (อยู่ใกล้เว็บไทย และไม่แย่งเครื่องกับคำขอของลูกค้า)
// settings.search_bots = จำนวนตัวเก็บที่ทำงานพร้อมกัน (ค่าเริ่มต้น 1 · 0 = หยุดเก็บ · ใช้ 3-4 ตอนเร่งเติมคลัง เพราะคิดเงินตามเวลาที่เปิด)
export async function crawlCron(env) {
  const ns = env.SEARCHIDX; if (!ns) return null;
  const facts = import('./searchlive.js').then(L => L.keepFacts(env)).catch(e => console.log('search facts', e.message)); // ราคาทอง น้ำมัน หวย ฯลฯ อ่านเตรียมไว้
  const v = (await env.DB.prepare("SELECT value FROM settings WHERE key='search_bots'").first().catch(() => null))?.value, n = Math.min(6, Math.max(0, Math.floor(v == null || v === '' ? 1 : +v) || 0));
  const got = await Promise.allSettled(Array.from({ length: n }, (_, i) => ns.get(ns.idFromName('bot' + (i + 1)), { locationHint: 'apac' }).fetch('https://index/crawl', { method: 'POST', body: '{}' }).then(r => r.json())));
  for (const g of got) if (g.status === 'rejected') console.log('search crawl', String(g.reason?.message || g.reason).slice(0, 200));
  await facts; return got.map(g => g.value || null);
}
