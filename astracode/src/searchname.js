// ---------- ตัวค้นเว็บของเราเอง: หาเว็บจากชื่อ ----------
// แบรนด์ใหม่หรือเว็บเล็กที่ไม่มีในคลังและไม่มีใครเขียนถึง (Zub AI → zub-ai.dev): สะกดชื่อเป็นที่อยู่เว็บ ถาม DNS ว่ามีอยู่จริงไหม
// เปิดหน้าแรกตาม robots.txt ของเว็บนั้น แล้วเก็บเฉพาะเว็บที่เขียนชื่อนั้นไว้บนหน้าของตัวเอง
import { junk } from './searchbot.js';
import { meetSite } from './searchsite.js';
import { bareHost, isThai, matcher, stem, words } from './webtext.js';

// คำต่อท้ายที่แบรนด์ใช้บ่อย: "zub" คำเดียวเป็นคำทั่วไปได้ แต่ "zub ai" คือชื่อบริการ
const TAIL = /^(?:ai|app|apps|dev|api|cloud|studio|labs?|shop|store|code|pay|hub|hq|bot|chat|tech|digital|media|group|games?|music|thai|thailand|th|online|official)$/, DROP = /^(?:api|apps|official|online)$/; // คำที่อาจเป็นแค่คำขยาย ("xyz api") ลองทั้งแบบมีและไม่มี
// ลองนามสกุลที่ใช้กันมากก่อน ไม่เจอจึงลองที่เหลือ (คำขอออกของ Worker มีเพดานต่อหนึ่งคำตอบ)
const ENDS = 'com ai dev io app co net online xyz sh in.th co.th'.split(' '), MORE = 'org me site tech cloud shop store pro live so cc gg vip top club space info fun th sg id us uk eu tv'.split(' '), ALL = new Set([...ENDS, ...MORE]);
const GLUED = /^([a-z0-9]{3,})(ai|app|dev|hub|labs?|shop|pay|bot|studio|cloud)$/, RARE = 8.5; // ในคลัง 6-7 แสนหน้ามีคำนี้ไม่ถึงราว 130 หน้า
// ชื่อในคำถามที่คลังแทบไม่รู้จัก: { parts: ['zub','ai'], end: 'dev' } · said = คำทั้งหมดตามลำดับ (parseQuery)
// n = จำนวนหน้าในคลัง (คลังเล็กไม่มีคำไหนได้คะแนนถึง RARE) · raw = คำถามเดิม ใช้ดูตัวพิมพ์ใหญ่ · clear = เป็นชื่อแน่ ๆ ไม่ใช่ศัพท์หายากในประโยคอังกฤษ
export function rareName(said, idf, known = () => false, n = 1e9, raw = '') {
  const min = Math.min(RARE, Math.log(2 * n + 2) - .01);
  const en = said.filter(w => /^[a-z]/.test(w)), thai = /[ก-๙]/.test(raw);
  for (let i = 0; i < said.length; i++) {
    const w = said[i], v = idf[stem(w)]; if (en.length > 4 && en.indexOf(w) > 1) continue; // ชื่อที่ถามถึงอยู่ต้นคำค้น คำที่เหลือของคำค้นยาวเป็นรายละเอียด
    if (!/^[a-z][a-z0-9]{2,23}$/.test(w) || !(v >= min) || known(w)) continue;
    const parts = [w]; if (TAIL.test(said[i + 1] || '')) parts.push(said[i + 1]); else { const m = GLUED.exec(w); if (m) parts.splice(0, 1, m[1], m[2]); }
    const cap = new RegExp(`(?<![A-Za-z])(?:${w[0].toUpperCase()}${w.slice(1)}|${w.toUpperCase()})(?![A-Za-z])`).exec(raw), clear = thai || parts.length > 1 || !!cap && !(cap.index === 0 && /^\S+ [a-z]/.test(raw));
    return { parts, clear, says: parts[0] === w ? parts.join(' ') : w };
  }
  return null;
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// ชื่อนี้อยู่ในข้อความไหม: Zub AI, zub-ai, ZubAI นับเหมือนกัน
export const saysName = (parts, loose = parts[0].length > 3) => { const re = new RegExp(`(?<![a-z0-9])${loose && parts[1] && TAIL.test(parts[1]) ? esc(parts[0]) + `(?:[\\s._·|-]{0,2}${esc(parts[1])})?` : parts.map(esc).join('[\\s._·|-]{0,2}')}(?![a-z0-9])`, 'i'); return s => re.test(String(s || '')); }; // loose = คำหน้ายาวพอจะเป็นชื่อได้เอง: "Velnixe AI" คือ Velnixe
// ที่อยู่ที่น่าจะเป็นของชื่อนี้ แบ่งเป็นสองรอบ · end = นามสกุลที่ลูกค้าพิมพ์มา
export function spell(parts, end = '') {
  const [a, b] = parts, stems = b ? [a + b, a + '-' + b] : [a], bare = b && (DROP.test(b) || a.length > 3) ? [a] : [], own = b && ALL.has(b) ? [`${a}.${b}`] : [], mix = l => l.flatMap(e => [...stems, ...bare].map(s => `${s}.${e}`));
  const one = [...new Set([...(end ? mix([end]) : []), ...own, ...mix(ENDS)])]; return [one, mix(MORE).filter(h => !one.includes(h))];
}
// หน้าภาษาสเปน เยอรมัน อินโดนีเซีย ฯลฯ: ชื่อเหมือนกันแต่ไม่น่าใช่เว็บที่คนไทยถามถึง
const count = (s, re) => (s.match(re) || []).length, foreign = s => count(s, /\b(?:de|la|el|que|para|los|con|und|der|die|das|les|des|pour|une|dan|yang|untuk|di|il|per)\b/gi) > 3 + 2 * count(s, /\b(?:the|and|to|of|for|with|your)\b/gi) + count(s, /[\u0E00-\u0E7F]{4,}/g);
// ถาม DNS ของ Cloudflare ว่าที่อยู่ไหนมีจริง (ไม่ได้แตะเว็บเหล่านั้น) · Worker ต่อออกพร้อมกันได้ 6 เส้น
const exists = async h => { try { const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${h}&type=A`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(1200) }); if (!r.ok) return false; const d = await r.json(); return d.Status === 0 && (d.Answer || []).some(a => a.type === 1 && !/^(?:0\.|127\.|10\.|192\.168\.)/.test(a.data || '')); } catch { return false; } };
export async function living(hosts, until, wide = 6) { const out = new Set(); let i = 0; await Promise.all(Array.from({ length: wide }, async () => { while (i < hosts.length && Date.now() < until) { const h = hosts[i++]; if (await exists(h)) out.add(h); } })); return hosts.filter(h => out.has(h)); }
// โดเมนที่จอดขาย หน้าเปล่าของผู้ให้บริการโฮสต์ หน้าที่ยังไม่เปิด
const PARKED = /domain (?:name )?(?:is |may be )?(?:for sale|parked|available|has expired)|buy this domain|this domain|parked (?:free|domain)|\bsedo\b|afternic|hugedomains|dan\.com|domain ?parking|โดเมนนี้|ขายโดเมน|welcome to nginx|apache2? (?:ubuntu|debian) default|default (?:web ?)?page|index of \/|site not found|account suspended/i, LOT = /(?:^|\.)(?:hugedomains|dan|sedo|afternic|godaddy|namecheap|porkbun|spaceship|atom|domainmarket|above|bodis|parkingcrew|dynadot)\.com$/i;
/** หาเว็บของชื่อนี้ · คืน { sites: [{ host, S, score }], shut: [ที่อยู่ที่มีจริงแต่อ่านไม่ได้] } ดีที่สุดก่อน ไม่เกิน 3
 *  Q = คำถาม (หน้าไหนตรงกับสิ่งที่ลูกค้าเล่ามากกว่า) · near = ลองเฉพาะนามสกุลที่ลูกค้าพิมพ์มา */
export async function findByName({ parts, says, end = '' }, Q, { remember, until, idf = {}, near = false }) {
  const has = saysName(parts), whole = saysName(parts, false), th = isThai(Q.text), seen = new Set(), shut = [], sites = [], left = () => until - Date.now(), typed = says ? new RegExp(`(?<![a-z0-9])${esc(says)}(?![a-z0-9])`, 'i') : null;
  const rest = Q.hard.filter(t => !t.ask && !parts.includes(t.w)), m = rest.length ? matcher({ ...Q, hard: rest }, idf) : null, waves = near ? [spell(parts, end)[0].filter(h => h.endsWith('.' + end))] : spell(parts, end);
  for (const [k, list] of waves.entries()) {
    if (left() < 1500 || sites.some(s => s.score >= 1.6)) break;
    const alive = await remember('name', `${parts.join('+')}|${end}|${near ? 'n' : k}`, v => (v.length ? 3600 : 600), () => living(list, until - 1200)); let i = 0;
    await Promise.all(Array.from({ length: 5 }, async () => { while (i < Math.min(alive.length, 12) && left() > 600) {
      const at = i++, host = alive[at], S = await Promise.race([meetSite(host, remember, true).catch(() => null), new Promise(r => setTimeout(() => r(null), Math.max(0, left())))]); if (!S) continue;
      if (S.no) { if (S.no === 'blocked' || S.no === 'asked') shut.unshift(host); else if (S.no === 'down') shut.push(host); continue; }
      const id = bareHost(S.host), top = `${S.title}\n${S.site || ''}\n${S.desc}`, own = bareHost(host).split('.')[0].replace(/-/g, '') === parts.join('') || bareHost(host).split('.')[0] === parts[0], all = `${top}\n${S.text}`; if (seen.has(id) || LOT.test(S.host) || PARKED.test(all.slice(0, 1600)) || junk(S.title, S.desc) || all.replace(/\s+/g, '').length < 60 || !(has(top) || all.split('\n').filter(has).length > (own && S.text.length > 600 ? 0 : 1))) continue; seen.add(id);
      sites.push({ host: S.host, S, score: (has(S.title) ? 1.2 : has(top) ? .8 : .3) + (whole(all) ? .4 : 0) - (foreign(S.text.slice(0, 8000)) ? .7 : 0) + (typed?.test(all) ? .8 : 0) + (end && host.endsWith('.' + end) ? 1 : 0) + (m ? 1.2 * m(words(all, 4000)).rel : 0) + (th && S.th ? .5 : 0) + (S.text.length > 800 ? .3 : S.text.length < 300 ? -.3 : 0) - (/\/(?:login|sign-?in|auth)\b/i.test(S.url) ? .9 : 0) - at * .02 });
    } }));
  }
  return { sites: sites.sort((a, b) => b.score - a.score).filter((s, k, l) => k < 3 && s.score > l[0].score - 1.6), shut: shut.slice(0, 3) };
}
// "Zub Ai.dev": คำที่เว้นวรรคอยู่หน้าชื่อเว็บสั้น ๆ มักเป็นส่วนหน้าของชื่อ → { parts: ['zub','ai'], end: 'dev' }
export function splitName(raw, host) {
  const [label, ...end] = bareHost(host).split('.'); if (!end.length || !(TAIL.test(label) || label.length < 4)) return null;
  const m = new RegExp(`(?<![A-Za-z0-9.-])([A-Za-z][A-Za-z0-9]{1,23})[ \\u00a0]+(?:www\\.)?${esc(label)}\\s?\\.\\s?${end.map(esc).join('\\.')}(?![A-Za-z0-9-])`, 'i').exec(String(raw || ''));
  return !m || /^(?:the|and|or|on|in|at|to|of|for|from|is|vs|site|web|website|check|open|visit|see|use|via|by|with|about|go)$/i.test(m[1]) ? null : { parts: [m[1].toLowerCase(), label], says: `${m[1]} ${label}`, end: end.join('.') };
}
// ที่อยู่ที่ลูกค้าพิมพ์มาไม่มีอยู่จริง (zubai.dev, zub.ai.dev): แยกเป็นชื่อกับนามสกุล แล้วลองสะกดแบบอื่น
export function partsOf(host) {
  const l = bareHost(host).split('.'), n = l.length > 2 && /^(?:co|or|in|ac|go|com|net|org)$/.test(l.at(-2)) ? 2 : 1, end = l.slice(-n).join('.'), name = l.slice(0, -n); if (!name.length || name.length > 2) return null;
  let parts = name.length > 1 ? name : name[0].split('-').filter(Boolean); if (parts.length === 1) { const m = GLUED.exec(parts[0]); if (m) parts = [m[1], m[2]]; }
  return parts.length > 2 || parts.join('').length < 4 || !parts.every(p => /^[a-z0-9]+$/.test(p)) ? null : { parts, says: '', end };
}
