// version_docs: เปิดคู่มือของแพ็กเกจให้ตรงรุ่นที่โปรเจกต์ใช้ และบอกสิ่งที่จะพังเมื่อย้ายรุ่น
// ที่มา เรียงตามความตรงรุ่น: 1) ไฟล์ .md และ .d.ts ในตัวแพ็กเกจรุ่นนั้น 2) โฟลเดอร์คู่มือใน repo ที่ tag ของรุ่นนั้น 3) คลังค้นเว็บของเรา (อาจเป็นคู่มือของรุ่นอื่น บอก AI ไว้เสมอ)
// ไม่เรียกโมเดล · ไฟล์ของรุ่นที่ออกแล้วไม่เปลี่ยน จึงจำผลไว้ได้นาน (remember)
import { V, askedPkg, cmp, npmDoc, npmPick, pyCmp, pyDoc, pySatisfies } from './pkgcheck.js';
import { openPage, ownSearch, remember } from './search.js';
import { parseQuery, passages } from './webtext.js';

const UA = { 'user-agent': 'KyberBot/1.0 (+https://kyber.hypatir.dev/bot)' }, CDN = 'https://cdn.jsdelivr.net/', DATA = 'https://data.jsdelivr.com/v1/packages/', WEEK = 7 * 86400;
const read = async (url, max, ms = 7000) => { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) }); if (!r.ok) { await r.body?.cancel(); return { status: r.status, text: '' }; } return { status: 200, text: (await r.text()).slice(0, max) }; };
const line = (s, n = 200) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), tidy = t => t.replace(/<!--[^]*?-->|\{\/\*[^]*?\*\/\}/g, '').replace(/^import .* from .*;?$|^<\/?(?:Tabs?|Callout|AppOnly|PagesOnly)\b[^\n]*$/gm, '').replace(/^---\n[^]*?\n---\n/, '').replace(/^\s*(?:<(?:img|a|p|h1|div|picture|source|br|\/)[^\n]*|\[?!\[[^\n]*)$/gm, '').replace(/\n{3,}/g, '\n\n');

/** 'owner/repo' บน GitHub ของแพ็กเกจ และโฟลเดอร์ของมันใน repo (monorepo) */
export function repoOf(reg, d) {
  const urls = reg === 'npm' ? [typeof d?.repository === 'string' ? d.repository : d?.repository?.url, d?.homepage, d?.bugs?.url] : Object.entries(d?.info?.project_urls || {}).sort((a, b) => /source|repo|code|github/i.test(b[0]) - /source|repo|code|github/i.test(a[0])).map(x => x[1]).concat(d?.info?.home_page);
  for (const u of urls) { const s = String(u || ''), m = /github\.com[/:]([\w.-]+)\/([\w.-]+)/i.exec(s) || (reg === 'npm' && /^(?:github:)?([\w-]+)\/([\w.-]+)$/.exec(s)); if (m && !/^(?:sponsors|orgs|topics)$/i.test(m[1])) return { repo: `${m[1]}/${m[2].replace(/\.git$/, '')}`, dir: String(d?.repository?.directory || '').replace(/^\.?\/|\/$/g, '') }; }
  return null;
}
/** โปรเจกต์นี้ใช้แพ็กเกจชื่อนี้ทาง Python ไหม (ชื่อเดียวกันมีได้ทั้งใน npm และ PyPI) */
const pyProject = (proj, name) => { if (!proj?.size) return false; const re = new RegExp(`(?:^|["'\\s])${name.replace(/[-_.]/g, '[-_.]')}\\s*(?:\\[|[=<>~!]=|[<>;"',]|$)`, 'im'), js = new RegExp(`"${name.replace(/[.]/g, '\\.')}"\\s*:`); let py = false; for (const [f, t] of proj) { if (typeof t !== 'string') continue; if (/(?:^|\/)package\.json$/.test(f) && js.test(t)) return false; if (/(?:^|\/)(?:requirements[\w.-]*\.txt|pyproject\.toml|Pipfile|setup\.(?:py|cfg))$/.test(f) && re.test(t)) py = true; } return py; };
/** ชื่อกับรุ่นที่ขอ → { reg, name, v (รุ่นที่จะอ่าน), latest, doc, repo, dir } · ไม่มี = { why } */
export async function resolvePkg(s, proj) {
  const p = askedPkg(s); if (p && p.reg === 'npm' && !/^\s*(?:npm|node|js)\s*:/i.test(s) && pyProject(proj, p.name)) p.reg = 'pypi'; if (!p) return { why: 'Give the package name with its version, for example "react-router@7" or "pypi:sqlalchemy==2.0".' };
  const want = p.want.replace(/^==?=?\s*/, '');
  if (p.reg === 'npm') {
    const top = await npmDoc(p.name); if (!top || /-security$/.test(top.version)) return !/^\s*(?:npm|node|js)\s*:/i.test(s) && !p.name.startsWith('@') && await pyDoc(p.name).catch(() => null) ? resolvePkg(`pypi:${p.name}${want ? `==${want}` : ''}`) : { why: `"${p.name}" does not exist on npm.` };
    const v = (await npmPick(p.name, want, top.version)) || ''; if (want && !v) return { why: `"${p.name}" has no version that matches "${want}". The latest is ${top.version}.` };
    const doc = v === top.version ? top : await npmDoc(p.name, v) || top; return { reg: 'npm', name: p.name, v, latest: top.version, doc, ...repoOf('npm', doc) };
  }
  const top = await pyDoc(p.name); if (!top) return { why: `"${p.name}" does not exist on PyPI.` };
  const rule = /^[\d.]+$/.test(want) && !top.vers.includes(want) ? `==${want}.*` : p.want, fit = p.want ? top.vers.filter(v => !/[a-z]/i.test(v) && pySatisfies(v, rule)).sort(pyCmp).at(-1) : top.info.version;
  if (!fit) return { why: `"${p.name}" has no version that matches "${p.want}". The latest is ${top.info.version}.` };
  return { reg: 'pypi', name: top.info.name || p.name, v: fit, latest: top.info.version, doc: top, ...repoOf('pypi', top) };
}
const major = v => String(v).split('.').slice(0, String(v).startsWith('0.') ? 2 : 1).join('.');

// ---------- รายชื่อไฟล์ของรุ่นนั้น ----------
const files = where => remember('files', where, v => (v ? WEEK : 3600), async () => { const r = await fetch(`${DATA}${where}?structure=flat`, { headers: UA, signal: AbortSignal.timeout(6000) }).catch(() => null); if (!r?.ok) { await r?.body?.cancel(); return null; } const d = await r.json(); return (d.files || []).map(f => [f.name, f.size]); });
const file = (where, name, max) => remember('file', where + name, v => (v ? WEEK : 600), async () => (await read(CDN + where + name.split('/').map(encodeURIComponent).join('/'), max).catch(() => ({ text: '' }))).text || null);
/** ที่เก็บไฟล์ของรุ่นนี้: ในแพ็กเกจ และใน repo ที่ tag เดียวกัน → [{ where, list }] */
async function places(p) {
  const tags = p.repo ? [`gh/${p.repo}@${p.v}`, ...(p.reg === 'pypi' ? [`gh/${p.repo}@rel_${p.v.replaceAll('.', '_')}`] : [])] : [], [own, ...tagged] = await Promise.all([p.reg === 'npm' ? files(`npm/${p.name}@${p.v}`) : null, ...tags.map(files)]);
  return [own && { where: `npm/${p.name}@${p.v}`, list: own }, ...tagged.map((list, i) => list && { where: tags[i], list, dir: p.dir })].filter(Boolean);
}
const DOC = /\.(?:mdx?|rst)$|\/docs?\/.*\.txt$/i, SKIP = /(?:^|\/)(?:\.github|node_modules|vendor|tests?|__tests__|fixtures?|examples?\/.*node_modules|compiled)\/|LICEN[CS]E|CODE_OF_CONDUCT|CONTRIBUTING|SECURITY|ISSUE_TEMPLATE|pull_request|AUTHORS|(?:^|\/)index\.d\.md/i, LOG = /(?:^|\/)(?:changelog|changes|history|release[-_ ]?notes?|releases?|news|whatsnew|whats_new)[^/]*(?:$|\/)|(?:^|\/)(?:changelog|releases|whatsnew)\//i, MOVE = /migrat|upgrad|breaking|moving-to/i;
const STOPS = new Set('is are be to in on at by as an it its or if do i my me we our should would could will has had there their them they these those one two all any some more most only just also than then so such via per vs'.split(' '));
const PLAIN = new Set('the and for with from that this how use using does have what when which into your version new option options function type types value return error page file name data list string number object array class method after before change changed between not can get set add make call api app work works example examples code way need want'.split(' '));
const LANG = /(?:^|\/)(?:i18n\/|docs\/)?(?:zh|zh-[\w]+|ja|ko|es|fr|de|pt|pt-br|ru|it|tr|vi|id|uk|pl|az|bn|fa|he|hu|em|ar|hi|nl|cs|sv|ro|el|th|ur|yo|zh_CN|zh-hant)\//i; // คู่มือฉบับแปลของภาษาอื่น: อ่านฉบับอังกฤษ

const split = t => String(t).replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[-_/.:]+/g, ' ').toLowerCase().match(/[a-z]{2,}|v?\d+/g) || [], same = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));
const asked = q => [...new Set([...split(q), ...parseQuery(q).hard.map(t => t.w).filter(w => /^[a-z]{3,}$/.test(w))])].filter(w => !PLAIN.has(w) && !STOPS.has(w));
const FRAME = ['react-native', 'react', 'vue', 'svelte', 'solid', 'angular', 'preact', 'lit', 'nuxt', 'next'];
const otherFrame = (n, name, q) => { const f = FRAME.find(x => new RegExp(`/${x}(?:js)?/`, 'i').test(n)); return f && !name.includes(f) && !split(q).includes(f) && FRAME.some(x => name.includes(x)); };
const otherMajor = (n, v) => { const m = /(?:^|[-_/])v(\d+)(?=[-_/.]|$)/i.exec(n), big = +major(v).split('.')[0]; return !!m && !!big && +m[1] !== big; }; // คู่มือของรุ่นใหญ่อื่นที่เก็บไว้ใน repo เดียวกัน
/** เลือกไฟล์คู่มือจากชื่อไฟล์ก่อน แล้วค่อยอ่านเนื้อหา · คำที่มีในชื่อไฟล์ไม่กี่ไฟล์บอกเรื่องได้ดีกว่า */
export function pickDocs(place, q, v, max, name = '') {
  const list = place.list.filter(([n, size]) => DOC.test(n) && !SKIP.test(n) && !LOG.test(n) && !LANG.test(n) && size > 120 && size < 600e3).map(([n, size]) => ({ n, size, w: split(n.replace(/\.\w+$/, '')) })), mine = place.dir ? '/' + place.dir + '/' : '';
  const want = asked(q).map(w => { const n = list.filter(f => f.w.some(x => same(x, w))).length; return { w, g: n ? Math.log(1 + list.length / n) : 0 }; }), sum = want.reduce((a, t) => a + t.g, 0) || 1;
  const rate = f => want.reduce((a, t) => a + (f.w.some(x => same(x, t.w)) ? t.g : 0), 0) / sum + (/(?:^|\/)readme\.mdx?$/i.test(f.n) && (f.n.split('/').length === 2 || f.n.startsWith(mine + 'README')) ? .22 : 0) + (/\/docs?\//i.test(f.n) ? .12 : 0) + (mine && f.n.startsWith(mine) ? .1 : 0) - (/blog|archive|legacy/i.test(f.n) ? .3 : 0) - (otherMajor(f.n, v) ? .5 : 0) - (otherFrame(f.n, name, q) ? .5 : 0);
  return list.map(f => ({ ...f, s: rate(f) })).sort((a, b) => b.s - a.s || a.size - b.size).slice(0, max);
}
/** ย่อหน้าที่ตอบคำถามจากไฟล์หลายไฟล์ */
async function fromFiles(place, q, v, { max = 16, room = 5200, name = '' } = {}) {
  const Q = parseQuery(q), picks = pickDocs(place, q, v, max, name), got = (await Promise.all(picks.map(async f => { const raw = await file(place.where, f.n, 260e3); if (!raw || raw.length < 80) return null; const t = tidy(raw), title = /^#\s+(.+)$/m.exec(t)?.[1] || /^title:\s*["']?(.+?)["']?$/m.exec(raw)?.[1] || f.n.split('/').pop(), g = passages(t, Q, { max: 1700, title }); return { n: f.n, title: line(title, 90), text: g.text, on: g.cov, s: g.best + .35 * g.cov + .3 * f.s }; }))).filter(x => x?.text && x.on > .3).sort((a, b) => b.s - a.s);
  const out = []; let n = 0; for (const g of got) { if (out.length >= 4 || (out.length && (g.s < got[0].s * .6 || n + g.text.length > room))) break; out.push(g); n += g.text.length; } return out;
}

// ---------- ชนิดข้อมูล (.d.ts) ----------
const IDENT = /[A-Za-z_$][\w$]{2,}/g;
export const idents = q => [...new Set(String(q).match(IDENT) || [])].filter(w => /[a-z\d][A-Z]|[a-z]_[a-z]|\$/.test(w) || (/^[A-Z][a-z]/.test(w) && !new RegExp(`^\\W*${w}|[.?!]\\s+${w}`).test(q) && !PLAIN.has(w.toLowerCase()))).slice(0, 6);
/** ประกาศของชื่อที่ถาม พร้อมคำอธิบายที่อยู่เหนือมัน */
export function declOf(text, name, max = 1100) {
  const esc = name.replace(/\$/g, '\\$&'), re = new RegExp(`^[ \\t]*(?:export\\s+)?(?:declare\\s+)?(?:default\\s+)?(?:(?:abstract\\s+)?class|interface|type|function|const|let|var|enum|namespace)\\s+${esc}\\b|^[ \\t]*(?:readonly\\s+)?${esc}\\??\\s*[(:<]`, 'gm'), out = [];
  for (const m of text.matchAll(re)) {
    let at = m.index; const head = text.slice(Math.max(0, at - 1600), at), doc = /\/\*\*(?:(?!\*\/)[^])*\*\/\s*$/.exec(head); if (doc) at -= doc[0].length;
    let end = m.index, deep = 0, seen = false; for (; end < text.length && end - m.index < max * 2; end++) { const c = text[end]; if ('{(['.includes(c)) { deep++; seen = true; } else if ('})]'.includes(c)) { deep--; if (deep < 0) break; if (!deep && seen && c === '}') { end++; break; } } else if (!deep && (c === ';' || (c === ',' && seen))) { end++; break; } else if (!deep && c === '\n' && /^\s*\n/.test(text.slice(end))) break; }
    out.push(text.slice(at, end).replace(/^\n+/, '').slice(0, max)); if (out.length >= 2) break;
  }
  return out.join('\n\n');
}
async function typesFor(p, place, names) {
  if (!place || !names.length) return [];
  let list = place.list.filter(([n]) => /\.d\.[mc]?ts$/.test(n)), where = place.where;
  if (!list.length && p.reg === 'npm' && !p.name.startsWith('@types/')) { const t = '@types/' + p.name.replace(/^@([^/]+)\//, '$1__'), top = await npmDoc(t).catch(() => null), v = top && (await npmPick(t, '^' + major(p.v), top.version).catch(() => null)); if (!v || major(v) !== major(p.v)) return []; where = `npm/${t}@${v}`; list = (await files(where) || []).filter(([n]) => /\.d\.ts$/.test(n)); }
  const main = String(p.doc?.types || p.doc?.typings || '').replace(/^\.?\//, '/'), low = names.map(n => n.toLowerCase());
  const rate = n => { const b = n.toLowerCase().replace(/[-_]/g, ''), f = b.split('/').pop().replace(/\.d\.[mc]?ts$/, ''); return (n === main ? 2 : 0) + low.reduce((a, w) => a + (f === w ? 3 : f.includes(w) || (f.length > 4 && w.includes(f)) ? 1.5 : b.includes(w) ? .5 : 0), 0) + (/\/index\.d/.test(n) ? .6 : 0) - n.split('/').length * .05 - (/compiled|internal|node_modules|\.d\.[mc]ts$/.test(n) ? 1 : 0); };
  const picks = []; let kb = 0; for (const [n, size] of [...list].sort((a, b) => rate(b[0]) - rate(a[0]))) { if (picks.length >= 14 || kb + size > 1800e3) break; if (size < 900e3) { picks.push(n); kb += size; } }
  const texts = await Promise.all(picks.map(async n => [n, await file(where, n, 900e3)])), out = [], done = new Set();
  for (const w of names) for (const [n, t] of texts) { if (done.has(w) || !t) continue; const d = declOf(t, w); if (d) { done.add(w); out.push({ n: `${where.replace(/^npm\//, '')}${n}`, text: d }); } }
  return out.slice(0, 3);
}

// ---------- ย้ายรุ่น ----------
const HEADV = /^(?:#{1,4}\s*|=+\s*|\*\*)?(?:(?:version|release|major)\s+)?(?:@?[\w/.-]+@|\[)?v?(\d+\.\d+(?:\.\d+)?(?:-[\w.]+)?)\]?(?=[\s)\]:(*,/]|$)/i, BAD = /\bbreaking\b|\bno longer\b|\bremov(?:e|ed|es|al)\b|\brenam(?:e|ed)\b|\bdrop(?:s|ped)?\b|\bdeprecat|\breplaced (?:by|with)\b|\bnow (?:requires?|throws?|returns?|defaults?)\b|\brequires? (?:node|python|react)\b|\bincompatible\b|\bmust now\b|^\s*[-*]\s*(?:\w+(?:\([^)]*\))?)!:/i, HOT = /breaking|major changes|removed|removals|incompatib|deprecat|upgrad|migrat/i;
/** บรรทัดที่อาจทำให้โค้ดเดิมพัง ระหว่างรุ่น from (ไม่รวม) ถึง to (รวม) → [{ v, text, hot }] */
export function breaking(log, from, to, order = cmp) {
  const out = []; let v = '', hot = false, block = null; const full = x => { const a = String(x).split('.'); return a.length < 3 ? [...a, ...Array(3 - a.length).fill('0')].join('.') : x; };
  // from = '3' หมายถึง 3.x ทั้งหมด
  const inside = x => (/^\d+$/.test(from) ? +String(x).split('.')[0] > +from : order(full(x), full(from)) > 0) && order(full(x), full(to)) <= 0;
  for (const raw of String(log || '').split('\n')) {
    const l = raw.replace(/\r$/, ''), h = /^(?:#{1,4}\s|\*\*|v?\d+\.\d+)/.test(l) && HEADV.exec(l.trim()); if (h && !/^[-*]\s/.test(l) && l.length < 160) { v = h[1]; hot = false; block = null; continue; }
    if (/^#{2,6}\s|^\*\*[^*]+\*\*:?\s*$/.test(l)) { hot = HOT.test(l) && !/non-?breaking/i.test(l); block = null; continue; }
    if (!v || !inside(v)) continue;
    if (/^\s*[-*+]\s+/.test(l)) { const top = /^\s{0,2}[-*+]/.test(l); if (hot || BAD.test(l)) { if (top || !block) { block = { v, text: l.trim().replace(/^[-*+]\s+/, ''), hot: hot || /\bbreaking\b|!:/i.test(l) }; out.push(block); } else if (block.text.length < 420) block.text += ' ' + l.trim().replace(/^[-*+]\s+/, ''); } else if (top) block = null; else if (block && block.text.length < 420) block.text += ' ' + l.trim(); }
    else if (block && l.trim() && /^\s{2,}/.test(raw) && block.text.length < 420) block.text += ' ' + l.trim();
    else if (hot && l.trim().length > 30 && !/^```/.test(l)) { block = null; out.push({ v, text: line(l, 420), hot }); }
  }
  return out.map(x => ({ ...x, text: neat(x.text) })).filter(x => x.text.length > 14 && !/^(?:deps|chore|docs|ci|tests?|typo|refactor|bump|fix(?:es|ed)?)\b/i.test(x.text) && (x.hot || /^\d+\.\d+(?:\.0)?$/.test(x.v))); // รุ่นย่อย: เอาเฉพาะที่ผู้เขียนบอกว่าพัง
}
const neat = t => line(t.replace(/\s*\(?\[?#\d+\]?(?:\([^)]*\))?(?:,\s*\[?#\d+\]?(?:\([^)]*\))?)*\)?/g, '').replace(/\s+by @[\w-]+(?:\[bot\])?(?: in(?: \[[^\]]*\]\([^)]*\)| https?:\S+)?)?/g, '').replace(/\s*in \[[\w/.-]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\(https?:[^)]*\)/g, '$1').replace(/\*\*/g, ''), 420);
const CODE_FILE = /\.(?:[mc]?[jt]sx?|vue|svelte|astro|py|html?|css|scss|json|toml|ya?ml)$/i;
/** จุดในโปรเจกต์ที่ใช้ชื่อซึ่งเปลี่ยนไป: { ชื่อ → ["src/a.tsx:12"] } */
export function usesOf(proj, items, name) {
  const all = new Map(), short = name.replace(/^@[^/]+\//, ''); if (!proj?.size) return all;
  const names = new Set(); for (const x of items) if (x.all) { let hot = false; for (const raw of x.all.split('\n')) { const l = raw.trim(), h = /^#{1,5}\s/.test(l); if (h) hot = BAD.test(l); if (!h && !BAD.test(l) && !(hot && (/^[-*•|]|\|/.test(l) || !/\s/.test(l)))) continue; // คู่มือย้ายรุ่น: ชื่อที่อยู่ในหัวข้อ หรือในบรรทัดที่บอกว่าถูกเอาออกหรือเปลี่ยนชื่อ
    const cell = /^\|?\s*`?([a-z][\w-]*-[\w-]+(?:\.[a-z]+)?)`?\s*\|/.exec(l)?.[1]; if (hot && cell) names.add(cell); for (const m of l.slice(0, 600).matchAll(/(?<![\w/@.-])(?:[A-Za-z_$][\w$]*\.)+[A-Za-z_$][\w$]*|(?<![\w$.-])[a-z]+[A-Z][\w$]*|(?<![\w/.@-])@[a-z_]\w+(?![\w/-])|(?<![\w$.@-])[a-z]+_[a-z_]+\b/g)) if (m[0].length > 4 && !/^(?:className|package\.json|README\.md)$/.test(m[0]) && !/^(?:[Ee]\.g|i\.e|[\w.]+\.(?:com|dev|org|io|html))$/.test(m[0]) && !/JavaScript|TypeScript|GitHub|npm/.test(m[0])) names.add(m[0].replace(/^@/, '')); } }
  for (const x of items) for (const m of String(x.text || x.content || '').matchAll(/`([^`\n]{3,60})`/g)) { const w = /[A-Za-z_$][\w$.-]{2,}/.exec(m[1].replace(/^[<@.]+/, ''))?.[0]; if (w && w !== name && w !== short && !PLAIN.has(w.toLowerCase()) && !/^(?:node|react|python|npm|true|false|null|none|undefined|string|import|require)$/i.test(w)) names.add(w); }
  for (const x of items) if (x.all) for (const p of proj.keys()) { const b = p.split('/').pop(); if (/\.config\.\w+$/.test(b) && x.all.includes(b)) names.add(b); }
  const src = [...proj].filter(([p, t]) => CODE_FILE.test(p) && typeof t === 'string' && !t.startsWith('data:') && !/node_modules|\.min\.|package-lock|yarn\.lock/.test(p) && t.length < 400e3), near = src.filter(([p, t]) => t.includes(name) || t.includes(short) || /config|\.css$/.test(p)), pool = near.length ? near : src;
  for (const w of [...names].slice(0, 160)) { const re = new RegExp(`(?<![\\w$])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w$])`), hits = src.filter(([p]) => { const b = p.split('/').pop(); return b === w || b.replace(/\.[cm]?[jt]sx?$/, '') === w; }).map(([p]) => p).slice(0, 2); for (const [p, t] of w.includes('-') ? src : pool) { if (!t.includes(w)) continue; const ls = t.split('\n'); for (let i = 0; i < ls.length && hits.length < 6; i++) if (re.test(ls[i])) hits.push(`${p}:${i + 1}`); if (hits.length >= 6) break; } if (hits.length) all.set(w, hits); }
  return all;
}
// คู่มือย้ายรุ่นฉบับทางการของแพ็กเกจที่คนใช้มาก: [รุ่นใหญ่ปลายทาง, ที่อยู่] · 0 = หน้าที่บอกการย้ายมารุ่นล่าสุดเสมอ · {M} = รุ่นใหญ่ {m} = รุ่นใหญ่.รุ่นรอง {v} = รุ่นเต็ม
const GUIDES = {
  express: [[5, 'https://expressjs.com/en/guide/migrating-5/']], tailwindcss: [[4, 'https://tailwindcss.com/docs/upgrade-guide']], fastify: [[5, 'https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/']],
  react: [[18, 'https://react.dev/blog/2022/03/08/react-18-upgrade-guide'], [19, 'https://react.dev/blog/2024/04/25/react-19-upgrade-guide']], next: [[15, 'https://nextjs.org/docs/app/guides/upgrading/version-15']],
  'react-router': [[6, 'https://reactrouter.com/6.30.1/upgrading/v5'], [7, 'https://reactrouter.com/7.9.6/upgrading/v6']], vue: [[3, 'https://v3-migration.vuejs.org/breaking-changes/']], 'vue-router': [[4, 'https://router.vuejs.org/guide/migration/']], pinia: [[3, 'https://pinia.vuejs.org/cookbook/migration-v2-v3.html']], nuxt: [[4, 'https://nuxt.com/docs/4.x/getting-started/upgrade']],
  vite: [[0, 'https://vite.dev/guide/migration']], vitest: [[0, 'https://vitest.dev/guide/migration/']], jest: [[30, 'https://jestjs.io/docs/upgrading-to-jest30']], eslint: [[9, 'https://eslint.org/docs/latest/use/migrate-to-9.0.0'], [10, 'https://eslint.org/docs/latest/use/migrate-to-10.0.0']], webpack: [[5, 'https://webpack.js.org/migrate/5/']], storybook: [[0, 'https://storybook.js.org/docs/releases/migration-guide']],
  zod: [[4, 'https://zod.dev/v4/changelog']], '@tanstack/react-query': [[5, 'https://tanstack.com/query/latest/docs/framework/react/guides/migrating-to-v5']], '@reduxjs/toolkit': [[2, 'https://redux.js.org/usage/migrations/migrating-rtk-2']], prisma: [[7, 'https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7']], mongoose: [[8, 'https://mongoosejs.com/docs/migrating_to_8.html'], [9, 'https://mongoosejs.com/docs/migrating_to_9.html']],
  svelte: [[5, 'https://svelte.dev/docs/svelte/v5-migration-guide']], astro: [[5, 'https://docs.astro.build/en/guides/upgrade-to/v5/'], [6, 'https://docs.astro.build/en/guides/upgrade-to/v6/']], '@mui/material': [[7, 'https://mui.com/material-ui/migration/upgrade-to-v7/'], [9, 'https://mui.com/material-ui/migration/upgrade-to-v9/']], '@nestjs/core': [[0, 'https://docs.nestjs.com/migration-guide']], 'next-auth': [[5, 'https://authjs.dev/getting-started/migrating-to-v5']],
  ai: [[5, 'https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0'], [6, 'https://ai-sdk.dev/docs/migration-guides/migration-guide-6-0']], 'socket.io': [[4, 'https://socket.io/docs/v4/migrating-from-3-x-to-4-0/']], electron: [[0, 'https://www.electronjs.org/docs/latest/breaking-changes']], 'discord.js': [[14, 'https://discordjs.guide/legacy/additional-info/changes-in-v14']], typescript: [[0, 'https://www.typescriptlang.org/docs/handbook/release-notes/typescript-{M}-{n}.html']],
  'pypi:pydantic': [[2, 'https://pydantic.dev/docs/validation/latest/get-started/migration/']], 'pypi:sqlalchemy': [[2, 'https://docs.sqlalchemy.org/en/20/changelog/migration_20.html']], 'pypi:numpy': [[2, 'https://numpy.org/doc/stable/numpy_2_0_migration_guide.html']], 'pypi:pandas': [[3, 'https://pandas.pydata.org/docs/whatsnew/v3.0.0.html']], 'pypi:django': [[0, 'https://docs.djangoproject.com/en/{m}/releases/{m}/']],
};
const SAMEAS = { 'react-dom': 'react', 'react-router-dom': 'react-router', '@prisma/client': 'prisma', 'socket.io-client': 'socket.io', '@nestjs/common': '@nestjs/core' };
/** หน้าคู่มือย้ายรุ่นที่ผ่านระหว่าง from ถึงรุ่นปลายทาง รุ่นละหน้า อย่างมากสามหน้า */
export function guidesFor(reg, name, from, to) {
  const n = String(name).toLowerCase(), l = GUIDES[(reg === 'pypi' ? 'pypi:' : '') + (SAMEAS[n] || n)] || [], big = v => +String(v).split('.')[0], [M, m = '0'] = String(to).split('.');
  return l.filter(([t]) => !t || (t > big(from) && t <= big(to))).slice(-3).map(([, u]) => u.replaceAll('{M}', M).replaceAll('{m}', `${M}.${m}`).replaceAll('{n}', m));
}
async function upgrade(env, p, from, question, ctx) {
  const Q = parseQuery(`${question} migration upgrade ${major(p.v)}`), says = guidesFor(p.reg, p.name, from, p.v), pages = Promise.all(says.map(u => openPage(u, 6500).then(d => d?.text ? { n: u, url: u, title: d.title, text: passages(d.text, parseQuery(question), { max: Math.round(5400 / says.length), title: d.title }).text, all: d.text } : null, () => null))), at = await places(p), order = p.reg === 'npm' ? cmp : pyCmp, notes = [], guides = [];
  for (const place of at) {
    const mine = place.dir ? '/' + place.dir + '/' : '', logs = place.list.filter(([n, s]) => LOG.test(n) && /\.(?:mdx?|rst|txt)$/i.test(n) && !SKIP.test(n) && s > 100 && s < 3e6).map(([n]) => n), M = [major(p.v), p.v, p.v.split('.').slice(0, 2).join('.')];
    const rate = n => (mine && n.startsWith(mine) ? 3 : 0) + (n.split('/').length === 2 ? 2 : 0) + (M.some(x => n.includes(x) || n.includes('v' + x.split('.')[0]) || n.includes(x.replaceAll('.', '_'))) ? 2.5 : 0) - n.split('/').length * .2 - (/packages\//.test(n) && !(mine && n.startsWith(mine)) ? 3 : 0);
    for (const n of logs.sort((a, b) => rate(b) - rate(a)).slice(0, 3)) { const t = await file(place.where, n, 900e3); if (!t) continue; const got = breaking(t, from, p.v, order); notes.push(...got); if (!got.length && !otherMajor(n, p.v) && (MOVE.test(t.slice(0, 1500)) || M.some(x => n.includes(`v${x}`)))) guides.push({ n, text: passages(tidy(t), Q, { max: 4200, title: n }).text }); } // changelog.mdx ที่เขียนเป็นคู่มือย้ายรุ่น
    const move = place.list.filter(([n, s]) => MOVE.test(n) && DOC.test(n) && !SKIP.test(n) && !LANG.test(n) && !otherMajor(n, p.v) && s > 200).map(([n]) => n).sort((a, b) => M.some(x => b.includes(x)) - M.some(x => a.includes(x)) || a.length - b.length).slice(0, 2);
    for (const n of move) { const t = await file(place.where, n, 260e3); if (t) { const g = passages(tidy(t), Q, { max: 2600, title: n }); if (g.text) guides.push({ n, text: g.text }); } }
    if (notes.length > 6 && guides.length) break;
  }
  const official = (await pages).filter(x => x?.text); if (official.length) { guides.length = Math.min(guides.length, 1); guides.unshift(...official); }
  const web = guides.length ? [] : await webDocs(env, `${p.name} ${major(p.v)} upgrade guide breaking changes migrate from ${major(from)}`, 2, p.v);
  const seen = new Set(), l = notes.filter(x => { const k = x.text.slice(0, 70).toLowerCase(); return !seen.has(k) && seen.add(k); }).sort((a, b) => b.hot - a.hot || /^\d+\.0\.0$/.test(b.v) - /^\d+\.0\.0$/.test(a.v) || order(b.v, a.v)).slice(0, 40), uses = usesOf(ctx.files, [...l, ...guides, ...web], p.name);
  if (!l.length && !guides.length && !web.length) return null;
  const hits = [...uses].map(([w, h]) => `- ${w}: ${h.join(', ')}`).slice(0, 25);
  const told = guides.slice(0, 3).map(g => g.url ? `From the official upgrade guide, ${g.title}\n${g.url}\n${g.text}` : `From ${g.n} in this version:\n${g.text}`);
  let room = official.length ? 2600 : 6500; const shown = l.filter(x => (room -= x.text.length + 14) > 0);
  return { n: l.length, uses: uses.size, sources: [...at.map(x => ({ title: `${p.name} ${p.v}`, url: linkOf(x.where, '') })), ...official.map(g => ({ title: g.title, url: g.url })), ...web.map(w => ({ title: w.title, url: w.url }))],
    text: [`${p.name}: what changes from ${from} to ${p.v}`, hits.length ? `YOUR CODE USES THESE NAMES, which the changes below mention. Check each place:\n${hits.join('\n')}` : ctx.files?.size ? 'None of the names in the changes below were found in the files of this project.' : '', ...(official.length ? told : []), shown.length ? `Changes that can break code, from the changelog:\n${shown.map(x => `- [${x.v}] ${line(x.text, 420)}`).join('\n')}${l.length > shown.length ? `\n(${l.length - shown.length} more not shown)` : ''}` : '', ...(official.length ? [] : told), ...web.map(w => `${w.title}\n${w.url}\n${w.content}`)].filter(Boolean).join('\n\n') };
}

// ---------- เว็บ ----------
const linkOf = (where, n) => { const m = /^gh\/([^@]+)@(.+)$/.exec(where); return m ? `https://github.com/${m[1]}` : `https://www.npmjs.com/package/${where.replace(/^npm\//, '').replace(/@([^@/]+)$/, '/v/$1')}${n ? '' : ''}`; };
async function webDocs(env, q, k, v) {
  const r = await ownSearch(env, q, { k: 6 }).catch(() => null), big = major(v); if (!r?.results?.length) return [];
  return r.results.map(x => ({ ...x, content: String(x.content || '').slice(0, 1900), w: (new RegExp(`(?:^|[^\\d.])v?${big.replace('.', '\\.')}(?:[^\\d]|$)`).test(`${x.title} ${x.url}`) ? 1 : 0) + (/github\.com\/.*issues|reddit|medium\.com|dev\.to/.test(x.url) ? -1 : 0) })).sort((a, b) => b.w - a.w).slice(0, k);
}

/** ตัวทำงานของเครื่องมือ version_docs */
export async function versionDocs(a, ctx) {
  const p = await resolvePkg(a.package), q = line(a.question, 300), label = `คู่มือ ${line(a.package, 50)}`; if (p.why) return { ok: false, result: 'Error: ' + p.why, label, q: line(a.package, 60) };
  const step = { label: `คู่มือ ${p.name} ${p.v}`, q: `${p.name} ${p.v}` }, from = /(\d+(?:\.\d+){0,2})/.exec(String(a.from || ''))?.[1];
  if (from && (p.reg === 'npm' ? cmp(V(from)?.slice(0, 3).join('.') || from, p.v) : pyCmp(from, p.v)) < 0) { const u = await upgrade(ctx.env, p, from, q, ctx); if (u) return { ok: true, result: u.text, n: u.uses || u.n, sources: u.sources, ...step, label: `ย้าย ${p.name} ${from} → ${p.v}`, q: `${p.name} ${from} → ${p.v}` }; }
  const names = idents(q).filter(w => w.toLowerCase() !== p.name.toLowerCase()), at = await places(p), [docs, types, web] = await Promise.all([Promise.all(at.map(x => fromFiles(x, q || p.name, p.v, { name: p.name }).then(l => l.map(d => ({ ...d, url: linkOf(x.where, d.n) }))))).then(l => l.flat().sort((x, y) => y.s - x.s).slice(0, 4)), typesFor(p, at.find(x => x.where.startsWith('npm/')) || (p.reg === 'npm' ? { where: '', list: [] } : null), names), webDocs(ctx.env, `${p.name} ${major(p.v)} ${q}`, 3, p.v)]);
  const strong = docs.length && docs[0].s > .75, more = web.slice(0, strong ? 1 : 3); if (!docs.length && !types.length && !more.length) return { ok: false, result: `No documentation for ${p.name} ${p.v} could be read. Read the installed package itself, or use web_search.`, ...step };
  return { ok: true, n: docs.length + types.length + more.length, sources: [...docs.map(d => ({ title: `${p.name} ${p.v}: ${d.title}`, url: d.url })), ...more.map(w => ({ title: w.title, url: w.url }))].filter((x, i, l) => l.findIndex(y => y.url === x.url) === i), ...step,
    result: [`${p.name} ${p.v}${p.v === p.latest ? ' (the latest version)' : ` (the latest is ${p.latest}; do not use things that came later)`}`, ...types.map(t => `Types in this exact version (${t.n}):\n\`\`\`ts\n${t.text}\n\`\`\``), ...docs.map(d => `From ${d.n} of this exact version:\n${d.text}`), more.length ? `From the web. These pages may describe another version, so where they differ the parts above are right:\n${more.map(w => `${w.title}\n${w.url}\n${w.content}`).join('\n\n')}` : ''].filter(Boolean).join('\n\n') };
}
