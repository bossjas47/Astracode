// เครื่องมือ thai_law: ค้นตัวบทกฎหมายไทยจริง · คลังอยู่ใน public/law/ (สร้างด้วย tools/law.mjs จากข้อมูลเปิดของสำนักงานคณะกรรมการกฤษฎีกา)
// คลังเป็นภาพ ณ วันหนึ่ง: ฉบับที่ประกาศหลังจากนั้นอ่านจากราชกิจจานุเบกษา (ข้อมูลเปิด CC BY 4.0) วันละครั้ง แล้วแสดงคู่กับมาตราที่ถูกแก้ ผู้ใช้จึงไม่ได้ตัวบทเก่าโดยไม่รู้ตัว
import { DAY } from './core.js';
export const SHARDS = 64;
const seg = new Intl.Segmenter('th', { granularity: 'word' }), STOP = new Set('การ ความ ที่ ซึ่ง อัน และ หรือ ของ ใน ให้ ได้ เป็น มี ตาม แห่ง โดย ว่า จะ ต้อง ไม่ แก่ กับ จาก ถึง นั้น นี้ ผู้ ใด ดังกล่าว เพื่อ แต่ ถ้า เมื่อ ก็ แล้ว อยู่ ด้วย มาตรา พระราชบัญญัติ วรรค หนึ่ง'.split(' '));
export const digits = s => String(s ?? '').replace(/[๐-๙]/g, c => '๐๑๒๓๔๕๖๗๘๙'.indexOf(c));
export const wordsOf = s => [...seg.segment(digits(s).toLowerCase())].filter(x => x.isWordLike).map(x => x.segment).filter(w => w.length > 1 && w.length < 40 && !STOP.has(w) && !/^\d+$/.test(w));
export const shardOf = w => { let h = 7; for (let i = 0; i < w.length; i++) h = (h * 31 + w.charCodeAt(i)) >>> 0; return h % SHARDS; };

// ---------- ฉบับที่ประกาศหลังวันที่ของคลัง ----------
const GZ = 'https://huggingface.co/datasets/open-law-data-thailand/soc-ratchakitcha/resolve/main', ACT = /^\s*(?:พระราชบัญญัติ|พระราชกำหนด|รัฐธรรมนูญ)/, PLACE = /เวนคืน|งบประมาณรายจ่าย|โอนที่ราชพัสดุ|กำหนดภาระในอสังหาริมทรัพย์/;
const SUF = 'ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ', SEC = new RegExp(`มาตรา\\s*([๐-๙0-9]+(?:\\s*/\\s*[๐-๙0-9]+)?(?:\\s(?:${SUF})(?=[\\s/”"]|$))?)`);
export const secNo = s => digits(s).replace(/^\s*(?:มาตรา|ม\.|ข้อ|section|sec\.?|art(?:icle)?\.?)\s*/i, '').replace(/\s*(วรรค|อนุ|\().*$/, '').replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
/** ชื่อแก่นของกฎหมาย ใช้จับคู่ฉบับแก้ไขกับฉบับหลัก */
export const coreName = t => digits(t).replace(/พุทธศักราช|พ\.\s*ศ\.?/g, ' ').replace(/\(ฉบับที่[^)]*\)|ฉบับที่\s*\d+/g, ' ').replace(/^\s*(?:พระราชบัญญัติประกอบรัฐธรรมนูญ|พระราชบัญญัติ|พระราชกำหนด|พระราชกฤษฎีกา|กฎกระทรวง)\s*/, '').replace(/^\s*แก้ไขเพิ่มเติม\s*(?:พระราชบัญญัติ|พระราชกำหนด)?/, '').replace(/ประมวลกฎหมาย/, 'ประมวลกฎหมาย').replace(/\b2[45]\d\d\b|\(ยกเลิก\)/g, ' ').replace(/ฯ/g, '').replace(/\s+/g, '').trim();
/** ตัวบทจากราชกิจจาฯ → มาตราของฉบับแก้ไข พร้อมเลขมาตราของฉบับหลักที่ถูกแก้ */
export function actSections(text) {
  const t = String(text || '').replace(/^หน้า\s+[๐-๙0-9 ]+$|^เล่ม\s+[๐-๙0-9]+\s+ตอนที่.*$/gm, '').replace(/ใช\n/g, 'ใช้\n').split(/\n\s*ผู้รับสนองพระบรมราชโองการ/)[0].replace(/([ก-๛]) *\n(?!\s*(?:มาตรา\s*[๐-๙0-9]|[“"]|\([๐-๙0-9])) *(?=[ก-๛])/g, '$1').replace(/\n(?!\s*(?:มาตรา\s*[๐-๙0-9]|[“"]|\([๐-๙0-9]))/g, ' '), out = [];
  let q = 0; for (const line of t.split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim())) { const m = !q && /^มาตรา\s*([๐-๙0-9]+(?:\/[๐-๙0-9]+)?)/.exec(line); if (m) out.push([secNo(m[1]), line, []]); else if (out.length && line) out.at(-1)[1] += '\n' + line; q += (line.match(/“/g) || []).length - (line.match(/”/g) || []).length; if (q < 0) q = 0; }
  for (const s of out) { const head = s[1].split('\n')[0], more = s[1].split('\n').slice(1).filter(l => /^“/.test(l)).join(' '); s[2] = [...new Set([...head.slice(head.indexOf(' ', 7)).matchAll(new RegExp(SEC, 'g')), ...more.matchAll(new RegExp('“' + SEC.source, 'g'))].map(x => secNo(x[1])))].slice(0, 30); }
  return out.filter(s => s[1].length < 60000);
}
/** อ่านรายชื่อฉบับใหม่ตั้งแต่เดือน from (YYYY-MM) · have = รหัสที่มีแล้ว */
export async function gazette(from, { get = fetch, have = new Set(), now = Date.now(), max = 60 } = {}) {
  const acts = [], end = new Date(now).toISOString().slice(0, 7), H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; KyberLawBot/1.0; +https://kyber.hypatir.dev/bot)' } }, idx = new Map(); let [y, m] = from.split('-').map(Number), last = '';
  for (let k = 0; k < 30; k++) {
    const ym = `${y}-${String(m).padStart(2, '0')}`; if (ym > end) break; const r = await get(`${GZ}/meta/${y}/${ym}.jsonl`, H).catch(() => null);
    if (r?.ok) for (const l of (await r.text()).split('\n')) {
      if (!l.includes('พระราช') && !l.includes('รัฐธรรมนูญ')) continue; let d; try { d = JSON.parse(l); } catch { continue; } if (d.publishDate > last) last = d.publishDate;
      if (!ACT.test(d.doctitle) || PLACE.test(d.doctitle) || /^\s*พระราชกฤษฎีกา/.test(d.doctitle) || have.has(d.id) || acts.length >= max) continue;
      acts.push({ id: d.id, t: digits(d.doctitle).replace(/\s+/g, ' ').trim(), d: d.publishDate, u: d.source_url || '', s: [], f: String(d.pdf_file || '').replace(/\.pdf$/, '') });
    }
    if (++m > 12) { m = 1; y++; }
  }
  for (const a of acts) try { // ข้อความเต็ม: ขอเฉพาะช่วงไบต์ของฉบับนั้น
    const yy = a.id.slice(0, 4); if (!idx.has(yy)) idx.set(yy, await (await get(`${GZ}/ocr/openlawdata-ocr/${yy}/index.ndjson`, H)).text()); const f = a.f; delete a.f; const ix = idx.get(yy), at = Math.max(ix.indexOf(`"${a.id}"`), f ? ix.indexOf(`"${f}"`) : -1); if (at < 0) continue;
    const I = JSON.parse(ix.slice(ix.lastIndexOf('{', at), ix.indexOf('}', at) + 1)), part = async pad => { const r = await get(`${GZ}/ocr/openlawdata-ocr/${yy}/${I.file}`, { headers: { ...H.headers, range: `bytes=${Math.max(0, I.offset - pad)}-${I.offset + I.length + pad - 1}` } }); return r.status === 206 ? await r.text() : ''; }, open = l => { try { const d = JSON.parse(l); return digits(d.doctitle || d.title).replace(/\s+/g, ' ').trim() === a.t ? d.text : ''; } catch { return ''; } };
    let t = open(await part(0)); if (!t) for (const l of (await part(7e5)).split('\n')) if (l.startsWith('{') && (t = open(l))) break; if (t) a.s = actSections(t); // ดัชนีของชุดข้อมูลบางเดือนเลื่อนจากไฟล์จริงได้หลายแสนไบต์
  } catch { /* ข้อความยังไม่มา: มีชื่อกับลิงก์ก็พอเตือนได้ รอบหน้าลองใหม่ */ }
  return { at: now, last, acts };
}
/** งานรายวัน: เติมฉบับใหม่ลง R2 */
export async function refreshLaw(env, now = Date.now()) {
  if (!env.SLIPS || !env.ASSETS) return 0; const L = await news(env, true), full = L.acts.filter(a => a.s.length), from = (L.last || '2025-11').slice(0, 7);
  const n = await gazette(from, { have: new Set(full.map(a => a.id)), now }), all = [...full, ...n.acts.filter(a => !full.some(b => b.id === a.id))]; for (const a of L.acts) if (!all.some(b => b.id === a.id)) all.push(a);
  if (n.last) { await env.SLIPS.put('law/new.json', JSON.stringify({ at: now, last: n.last, acts: all.sort((a, b) => (a.d < b.d ? -1 : 1)) })); NEW = null; } return n.acts.length;
}

// ---------- คลัง ----------
let IDX = null, NEW = null; const packs = new Map();
const asset = async (env, f) => { const r = await env.ASSETS.fetch(new Request('https://assets.local/law/' + f)); if (!r.ok) throw new Error('law library: ' + f + ' ' + r.status); return r; };
const unzip = async (env, f) => new Response((await asset(env, f)).body.pipeThrough(new DecompressionStream('gzip')));
async function index(env) { if (IDX) return IDX; const d = await (await asset(env, 'index.json')).json(); IDX = { ...d, laws: d.laws.map((l, i) => ({ i, t: l[0], k: l[1], d: l[2], u: l[3], p: l[4], at: l[5], g: l[6], n: l[7], as: l[8], off: !!l[9], late: l[10] || [], c: coreName(l[0]) })) }; return IDX; }
async function news(env, fresh = false) {
  if (NEW && !fresh && Date.now() - NEW.got < 6 * 3600e3) return NEW; const o = await env.SLIPS?.get('law/new.json').catch(() => null), a = o ? await o.json().catch(() => null) : null, b = await (await asset(env, 'new.json')).json().catch(() => ({ acts: [] }));
  const n = a?.last > (b.last || '') ? a : b; return (NEW = { ...n, got: Date.now(), acts: n.acts.map(x => ({ ...x, c: coreName(x.t) })) });
}
async function bodies(env, law) { // ตัวบททั้งฉบับ [[เลขมาตรา, ข้อความ, ตำแหน่ง, ของฉบับแก้ไข, ยกเลิก]]
  if (law.p < 0) return []; if (!packs.has(law.p)) { if (packs.size > 5) packs.delete(packs.keys().next().value); packs.set(law.p, await (await unzip(env, `p${law.p}.bin`)).json()); } return packs.get(law.p)[law.at];
}

const ALIAS = [[/^(?:ป\.?\s*พ\.?\s*พ\.?|ปพพ|แพ่งและพาณิชย์|กฎหมายแพ่ง|แพ่ง|civil(?: and commercial)? code|ccc)$/i, 'ประมวลกฎหมายแพ่งและพาณิชย์'], [/^(?:ป\.?\s*อ\.?|ปอ|อาญา|กฎหมายอาญา|penal code|criminal code)$/i, 'ประมวลกฎหมายอาญา'], [/^(?:ป\.?\s*วิ\.?\s*(?:พ\.?|แพ่ง)|วิ\.?\s*แพ่ง)$/, 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง'], [/^(?:ป\.?\s*วิ\.?\s*(?:อ\.?|อาญา)|วิ\.?\s*อาญา)$/, 'ประมวลกฎหมายวิธีพิจารณาความอาญา'],
  [/^(?:ป\.?\s*รัษฎากร|สรรพากร|ภาษีอากร|รัษฎากร|revenue code)$/i, 'ประมวลรัษฎากร'], [/^(?:ป\.?\s*ที่ดิน|กฎหมายที่ดิน|land code)$/i, 'ประมวลกฎหมายที่ดิน'], [/^(?:ยาเสพติด|กฎหมายยาเสพติด|narcotics code)$/i, 'ประมวลกฎหมายยาเสพติด'], [/^(?:รธน\.?|รัฐธรรมนูญ(?: 2560)?|constitution)$/i, 'รัฐธรรมนูญแห่งราชอาณาจักรไทย'],
  [/pdpa|ข้อมูลส่วนบุคคล/i, 'พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล 2562'], [/คอมพ์?(?:$|\s|ฯ)|คอมพิวเตอร์|computer/i, 'พระราชบัญญัติว่าด้วยการกระทำความผิดเกี่ยวกับคอมพิวเตอร์ 2550'], [/^(?:กฎหมาย)?แรงงาน$|labou?r protection/i, 'พระราชบัญญัติคุ้มครองแรงงาน 2541'], [/^(?:พ\.?\s*ร\.?\s*บ\.?\s*)?จราจร$/i, 'พระราชบัญญัติจราจรทางบก 2522'], [/^(?:พ\.?\s*ร\.?\s*บ\.?\s*)?(?:คอนโด|อาคารชุด)$/i, 'พระราชบัญญัติอาคารชุด 2522'], [/ลิขสิทธิ์|copyright/i, 'พระราชบัญญัติลิขสิทธิ์ 2537'], [/^(?:พ\.?\s*ร\.?\s*บ\.?\s*)?(?:สคบ\.?|คุ้มครองผู้บริโภค)$/i, 'พระราชบัญญัติคุ้มครองผู้บริโภค 2522'], [/ทวงหนี้|ทวงถามหนี้/, 'พระราชบัญญัติการทวงถามหนี้ 2558']];
const RANK = { C: 0, K: 1, O: 2, A: 3, E: 4, D: 6, M: 7 };
const fullName = s => digits(s).replace(/พรบ\.?|พ\.\s*ร\.\s*บ\.?/g, 'พระราชบัญญัติ').replace(/พรก\.?|พ\.\s*ร\.\s*ก\.?/g, 'พระราชกำหนด').replace(/พรฎ\.?|พ\.\s*ร\.\s*ฎ\.?/g, 'พระราชกฤษฎีกา').trim();
/** ชื่อที่ผู้ใช้เรียก → ฉบับที่ใช่ (ดีที่สุดก่อน) */
export function findLaw(laws, name) {
  let q = fullName(name); for (const [re, to] of ALIAS) if (re.test(name.trim()) || re.test(q)) { q = to; break; }
  const y = /\b2[45]\d\d\b/.exec(q)?.[0], c = coreName(q), ws = wordsOf(c), kind = /^พระราชกฤษฎีกา/.test(q) ? 'D' : /^กฎกระทรวง/.test(q) ? 'M' : ''; if (c.length < 2) return [];
  return laws.map(l => { let s = l.c === c ? 100 : l.c.startsWith(c) ? 62 : l.c.includes(c) ? 46 : c.length > 8 && c.includes(l.c) && l.c.length > 6 ? 40 : 0; if (!s && ws.length > 1) { const hit = ws.filter(w => l.c.includes(w)).length / ws.length; if (hit >= 0.7) s = 30 * hit; } if (!s) return null; s -= RANK[l.k] * 2 + (l.off ? 25 : 0) + Math.min(12, (l.c.length - c.length) / 8); if (y) s += digits(l.t).includes(y) ? 18 : -14; if (kind) s += l.k === kind ? 20 : -10; else if (l.k === 'D' || l.k === 'M') s -= 12; if (l.p < 0) s -= 8; return [s, l]; }).filter(Boolean).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
// ฉบับที่คนทั่วไปถามบ่อย: คะแนนเท่ากันให้มาก่อนกฎหมายเฉพาะทาง
const COMMON = /^(?:ประมวล|รัฐธรรมนูญแห่งราช)|^พระราชบัญญัติ(?:คุ้มครองแรงงาน|แรงงานสัมพันธ์|ประกันสังคม|เงินทดแทน|จราจรทางบก|รถยนต์|คุ้มครองผู้บริโภค|ขายตรง|คุ้มครองข้อมูลส่วน|ว่าด้วยการกระทำความผิดเกี่ยวกับคอม|ว่าด้วยข้อสัญญา|ลิขสิทธิ์|เครื่องหมายการค้า|สิทธิบัตร|อาคารชุด|การจัดสรรที่ดิน|ควบคุมอาคาร|โรงแรม|บริษัทมหาชน|ล้มละลาย|การทวงถามหนี้|ห้ามเรียกดอกเบี้ย|ว่าด้วยความผิดอันเกิดจากการใช้เช็ค|หลักประกันทางธุรกิจ|ภาษีที่ดิน|วิธีพิจารณาคดีผู้บริโภค|ว่าด้วยธุรกรรมทางอิเล็ก|คุ้มครองผู้ถูกกระทำ|ป้องกันการทารุณ|อาหาร|ยา |ควบคุมเครื่องดื่ม|ควบคุมผลิตภัณฑ์ยาสูบ|การสาธารณสุข|ทะเบียนราษฎร|บัตรประจำตัว|สัญชาติ|คนเข้าเมือง|การบัญชี|ป่าไม้|สถานบริการ) ?/;
const DOC = 'https://searchlaw.ocs.go.th/council-of-state/#/public/doc/', TH = 'ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.'.split(' '), day = d => { const [y, m, x] = String(d).split('-').map(Number); return y ? `${x} ${TH[m - 1]} ${y + 543}` : ''; };
export const lawUrl = l => DOC + l.u;
/** ฉบับแก้ไขที่ประกาศหลังวันที่ของตัวบทที่เรามี */
const later = (N, l) => N.acts.filter(a => !a.inc && a.c && a.c === l.c && a.d > (l.as === '2026-10-16' ? l.as : '2025-10-01')); // ชื่อแก่นเดียวกัน = แก้ฉบับนี้
const labelOf = (l, x) => `${/^[MD]$/.test(l.k) && /^ข้อ/.test(x[1]) ? 'ข้อ' : 'มาตรา'} ${x[0]}`;
const clip = (s, n) => (s.length > n ? s.slice(0, n) + ` …(cut, ${s.length} characters in all: ask for this section alone)` : s);

/** ค้นทั้งคลังด้วยคำ → [คะแนน, ลำดับมาตรา] */
async function search(env, I, q, only) {
  const ws = [...new Set(wordsOf(q))].slice(0, 14), sh = new Map(); await Promise.all([...new Set(ws.map(shardOf))].map(async s => sh.set(s, await (await unzip(env, `w${s}.bin`)).json())));
  const score = new Map(), hits = new Map(), found = ws.map(w => [w, sh.get(shardOf(w))[w]]).filter(x => x[1]), lens = new Uint8Array(await (await unzip(env, 'len.bin')).arrayBuffer()); let max = 0;
  for (const [, l] of found) { const idf = Math.log(1 + I.n / l.length); max += idf; let g = 0; for (const d of l) { g += d; if (only && (g < only.g || g >= only.g + only.n)) continue; score.set(g, (score.get(g) || 0) + idf); hits.set(g, (hits.get(g) || 0) + 1); } }
  const laws = I.laws.filter(l => l.n).sort((a, b) => a.g - b.g), at = g => { let a = 0, b = laws.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (laws[m].g <= g) a = m; else b = m - 1; } return laws[a]; };
  const pre = [...score].map(([g, s]) => [s * (0.55 + 0.45 * hits.get(g) / Math.max(1, found.length)) / (1 + Math.log10(1 + lens[g] / 12) * 0.35), g]).sort((a, b) => b[0] - a[0]).slice(0, 400);
  const w = found.map(x => x[0]), list = pre.map(([s, g]) => { const l = at(g), t = w.filter(x => l.c.includes(x)).length; return [s * (1 + 0.16 * t) * ({ C: 1.35, K: 1.05, O: 0.95, A: 1.08, E: 1, D: 0.8, M: 0.72 }[l.k] || 1) * (l.k !== 'D' && l.k !== 'M' && COMMON.test(l.t) ? 1.3 : 1), g, l]; }).sort((a, b) => b[0] - a[0]);
  // รอบสอง: อ่านตัวบทของกฎหมาย 3 ฉบับแรก แล้วจัดใหม่ตามที่คำอยู่จริง · มาตราที่พูดเรื่องนั้นเป็นหลักมีคำอยู่ต้นมาตราและซ้ำหลายครั้ง ถึงจะยาวกว่า
  const first = []; for (const x of list) if (!first.includes(x[2])) { first.push(x[2]); if (first.length === 3) break; }
  const idf = new Map(found.map(([x, l]) => [x, Math.log(1 + I.n / l.length)])), all = [...idf.values()].reduce((a, b) => a + b, 0) || 1; let best = 0;
  for (const l of first) { const B = await bodies(env, l); for (const x of list) { if (x[2] !== l) continue; const b = B[x[1] - l.g]; if (!b) continue; const t = String(b[1]), head = t.slice(0, 220), h = String(b[2] || ''); let v = 0, near = 0; for (const q of w) { const c = t.split(q).length - 1; if (c) v += idf.get(q) * c / (c + 0.8); if (c && head.includes(q)) near += idf.get(q); if (h.includes(q)) v += idf.get(q) * 0.25; } x[3] = (v + near * 0.45) / all / (1 + Math.log10(1 + t.length / 900) * 0.3) * (b[4] ? 0.4 : 1); best = Math.max(best, x[3]); } }
  if (best) { const topS = list[0][0]; for (const x of list) if (x[3] != null) x[0] = topS * (0.35 * x[0] / topS + 0.65 * x[3] / best); }
  return { words: w, list: list.sort((a, b) => b[0] - a[0]) };
}

export async function thaiLaw(args, ctx) {
  const { env } = ctx, bad = m => ({ ok: false, label: '', result: 'Error: ' + m }); if (!env.ASSETS) return bad('the law library is not available here.');
  const I = await index(env), N = await news(env), name = String(args.law || '').slice(0, 200).trim(), secs = (Array.isArray(args.section) ? args.section : String(args.section ?? '').split(/\s*(?:,|และ|กับ|\n)\s*/)).map(secNo).filter(Boolean).slice(0, 12), find = String(args.find || '').slice(0, 400).trim();
  if (!name && !find) return bad('give "law" (name) with "section", or "find" (words that would stand in the text of the law).');
  const L = name ? findLaw(I.laws, name) : [], core = name && coreName(fullName(name)), fresh1 = core && N.acts.some(a => !a.inc && a.s.length && a.c === core && !I.laws.some(l => l.c === a.c)), law = fresh1 ? null : L[0], src = [], out = []; const cite = l => { if (!src.some(s => s.url === lawUrl(l))) src.push({ title: l.t, url: lawUrl(l) }); };
  const newer = N.acts.filter(a => core && a.c && (a.c === core || (law && a.c === law.c)));
  const show = async (l, x, n = 6000) => { // หนึ่งมาตรา + ที่แก้หลังวันที่ของคลัง
    cite(l); const amend = later(N, l).flatMap(a => a.s.filter(s => s[2].includes(x[0])).map(s => { src.push({ title: a.t, url: a.u }); return `AMENDED LATER by ${a.t} (Royal Gazette ${day(a.d)}, ${a.u}): ${clip(s[1], 3500)}`; }));
    return `## ${l.t}, ${labelOf(l, x)}${x[3] ? ` (of the amending act: ${x[3]})` : ''}${x[2] ? `\n${x[2]}` : ''}${x[4] || l.off ? '\nREPEALED: no longer in force.' : ''}\n${clip(x[1], n)}${amend.length ? '\n' + amend.join('\n') : ''}\nLink: ${lawUrl(l)}`;
  };
  if (name && !law && !newer.length) { if (!find) return { ok: false, label: name.slice(0, 60), n: 0, result: `No law in the library matches "${name}". Do not answer from memory as if you had read it: try "find" with words from the text, or web_search on ratchakitcha.soc.go.th / ocs.go.th, and tell the user plainly if it is not found.` }; }
  if (law && secs.length) {
    const B = await bodies(env, law), miss = []; if (!B.length) out.push(`The library has only the name of ${law.t}${law.off ? ' (repealed)' : ''}, not its text. Official page: ${lawUrl(law)}`);
    for (const s of secs) { const own = B.filter(x => x[0] === s && !x[3]), l2 = later(N, law).filter(a => a.s.some(q => q[2].includes(s))); if (own.length) out.push(await show(law, own[0], secs.length > 4 ? 2500 : 8000)); else if (l2.length) { for (const a of l2) { src.push({ title: a.t, url: a.u }); out.push(`## ${law.t}, มาตรา ${s} (new, added by ${a.t}, Royal Gazette ${day(a.d)})\n${a.s.filter(q => q[2].includes(s)).map(q => clip(q[1], 5000)).join('\n')}\nLink: ${a.u}`); } } else if (B.length) miss.push(s); }
    if (miss.length) { const nos = B.filter(x => !x[3]).map(x => x[0]); out.push(`NOT IN THIS LAW: มาตรา ${miss.join(', ')}. ${law.t} has ${nos.length} sections in the library (${nos[0]} … ${nos.at(-1)}). Say so; do not make the text up.`); }
  } else if (law && !find) {
    const B = await bodies(env, law), heads = []; for (const x of B) if (!x[3]) { const h = x[2] || ''; if (heads.at(-1)?.h !== h) heads.push({ h, a: x[0], b: x[0] }); else heads.at(-1).b = x[0]; } cite(law);
    out.push(`## ${law.t}${law.off ? ' (repealed)' : ''}\nPublished ${day(law.d)} · ${B.filter(x => !x[3]).length} sections${B.length ? '' : ' (only the name is in the library, not the text)'}\nLink: ${lawUrl(law)}\nContents:\n${heads.slice(0, 90).map(h => `- ${h.h || '(opening sections)'}: มาตรา ${h.a}${h.b !== h.a ? '–' + h.b : ''}`).join('\n')}\nAsk again with "section" (one or several numbers) or "find" to read the text.`);
  }
  if (find) {
    const r = await search(env, I, find, law?.n ? law : null), top = [], per = new Map(); for (const [s, g, l] of r.list) { if (top.length >= (law ? 7 : 6)) break; if (top.length > 2 && s < r.list[0][0] * 0.42) break; const c = per.get(l.i) || 0; if (!law && c >= 3) continue; per.set(l.i, c + 1); top.push([g, l]); }
    for (const [g, l] of top) out.push(await show(l, (await bodies(env, l))[g - l.g], 2200));
    const fresh = N.acts.filter(a => a.s.length && r.words.length && r.words.filter(w => w.length > 3 && a.c.includes(w)).length >= Math.max(1, Math.ceil(r.words.length / 2))).slice(-2); for (const a of fresh) if (!top.some(([, l]) => l.c === a.c)) { src.push({ title: a.t, url: a.u }); out.push(`## ${a.t} (new, Royal Gazette ${day(a.d)})\n${a.s.slice(0, 4).map(s => clip(s[1], 700)).join('\n')}\nLink: ${a.u}`); }
    if (!top.length) out.push(`Nothing found for "${find}"${law ? ` in ${law.t}` : ''}. Try the formal words of the law (for example ค่าชดเชย for "severance pay", ละเมิด for "damages"), or say plainly that it was not found.`);
  }
  if (!law && newer.length) for (const a of newer.slice(-2)) { src.push({ title: a.t, url: a.u }); const ss = secs.length ? a.s.filter(s => secs.includes(s[0])) : a.s; out.push(`## ${a.t} (Royal Gazette ${day(a.d)}, newer than the library)\n${(ss.length ? ss : a.s).slice(0, secs.length ? 12 : 8).map(s => clip(s[1], secs.length ? 4000 : 700)).join('\n') || 'The text is not readable by machine yet.'}\nLink: ${a.u}`); }
  const am = law ? later(N, law) : [], others = L.slice(1, 4).filter(l => l.c !== law?.c && !l.off).map(l => l.t), n = out.filter(x => x.startsWith('## ')).length;
  const tail = [law?.late?.length ? `The text here is older than these amending acts, whose changes are not in it: ${law.late.map(x => `${x[0]} (${day(x[1])})`).join('; ')}. Tell the user and point to the official page.` : '', am.length ? `Amending acts after the date of this text: ${am.map(a => `${a.t} (${day(a.d)}, ${a.u})`).join('; ')}.` : '', law && !secs.length && !find && others.length ? `Other laws with a similar name: ${others.join('; ')}.` : '', `Text: Office of the Council of State (สำนักงานคณะกรรมการกฤษฎีกา), consolidated as of ${day(law?.as || I.made)}; amendments checked in the Royal Gazette up to ${day(N.last)}.`, 'For the user: quote the wording above exactly inside quotation marks with law and section number, give the link, say as of which date, and say that this is information, not legal advice. Never cite a section you have not read here.'].filter(Boolean).join('\n');
  return { ok: n > 0, label: (law ? law.t + (secs.length ? ' ม.' + secs.join(', ') : '') : find || name).slice(0, 90), q: (law ? law.t.replace(/^พระราชบัญญัติ/, 'พ.ร.บ.') + (secs.length ? ' มาตรา ' + secs.join(', ') : find ? ' · ' + find : '') : find || name).slice(0, 120), n, sources: src.slice(0, 10), result: out.join('\n\n') + '\n\n' + tail };
}
export const _law = { reset: () => { IDX = NEW = null; packs.clear(); }, later }; // ห้ามอ่านค่าจาก core.js ตรงนี้: โมดูล import วนกัน ตอนโหลดยังไม่มีค่า
