// อ่านตารางจาก Excel ให้เป็นข้อมูลพร้อมสรุป: รู้ว่าคอลัมน์ไหนเป็นวันที่ ตัวเลข กลุ่ม หรือเลขอ้างอิง
// ทุกอย่างมาจากค่าในไฟล์ (สูตรคำนวณจริงด้วย sheetcalc.js) · สิ่งที่อ่านไม่ได้หรือไม่นับ จดไว้ใน notes เสมอ ไม่ข้ามเงียบ ๆ
import { calcBook, isE, UNKNOWN } from './sheetcalc.js';
import { asNumber, tableOf } from './sheetcheck.js';

const MONTHS = [['มค', 'มกราคม', 'jan', 'january'], ['กพ', 'กุมภาพันธ์', 'feb', 'february'], ['มีค', 'มีนาคม', 'mar', 'march'], ['เมย', 'เมษายน', 'apr', 'april'], ['พค', 'พฤษภาคม', 'may'], ['มิย', 'มิถุนายน', 'jun', 'june'], ['กค', 'กรกฎาคม', 'jul', 'july'], ['สค', 'สิงหาคม', 'aug', 'august'], ['กย', 'กันยายน', 'sep', 'sept', 'september'], ['ตค', 'ตุลาคม', 'oct', 'october'], ['พย', 'พฤศจิกายน', 'nov', 'november'], ['ธค', 'ธันวาคม', 'dec', 'december']];
const DAYS = [['จ', 'จันทร์', 'mon', 'monday'], ['อ', 'อังคาร', 'tue', 'tuesday'], ['พ', 'พุธ', 'wed', 'wednesday'], ['พฤ', 'พฤหัส', 'พฤหัสบดี', 'thu', 'thursday'], ['ศ', 'ศุกร์', 'fri', 'friday'], ['ส', 'เสาร์', 'sat', 'saturday'], ['อา', 'อาทิตย์', 'sun', 'sunday']];
const bare = s => String(s).toLowerCase().replace(/[.\s]/g, ''), inList = L => { const m = new Map(L.flatMap((w, i) => w.map(x => [x, i]))); return s => m.get(bare(s).replace(/^(?:เดือน|วัน)(?=.)/, '')) ?? -1; };
export const monthOf = inList(MONTHS), weekdayOf = inList(DAYS);
const DAY = 864e5, year4 = y => y > 2400 ? y - 543 : y < 100 ? (y >= 50 ? 1957 + y : 2000 + y) : y; // "69" = พ.ศ. 2569 · "26" = ค.ศ. 2026
const mk = (y, m, d, g) => { y = year4(+y); const t = Date.UTC(y, m, +d), x = new Date(t); return y >= 1950 && y <= 2100 && m >= 0 && m < 12 && x.getUTCMonth() === m && x.getUTCDate() === +d ? { d: t / DAY, g } : null; };
/** ค่าในช่อง → { d: วันนับจาก 1970, g: 'd'|'m' } · us = เดือนมาก่อนวัน */
export function dayOf(v, us = false) {
  if (typeof v === 'number') { if (v >= 18000 && v < 75000) return { d: Math.floor(v) - 25569, g: 'd' }; if (v >= 216000 && v < 273000) { const x = new Date((Math.floor(v) - 25569) * DAY); return mk(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate(), 'd'); } return null; } // พิมพ์ปี พ.ศ. ลงใน Excel ตรง ๆ = ปี ค.ศ. 2569
  const s = String(v ?? '').trim().replace(/พ\.?\s?ศ\.?|ค\.?\s?ศ\.?/g, ' ').replace(/\s+/g, ' '); if (!s || s.length > 40) return null; let m;
  if ((m = /^(\d{4})[-/.](\d\d?)[-/.](\d\d?)(?:[T ].*)?$/.exec(s))) return mk(m[1], m[2] - 1, m[3], 'd'); if ((m = /^(\d{4})[-/.](\d\d?)$/.exec(s))) return mk(m[1], m[2] - 1, 1, 'm');
  if ((m = /^(\d\d?)[-/.](\d\d?)[-/.](\d{2}|\d{4})(?:[ T,].*)?$/.exec(s))) return us ? mk(m[3], m[1] - 1, m[2], 'd') : mk(m[3], m[2] - 1, m[1], 'd'); if ((m = /^(\d\d?)[-/.](\d{4})$/.exec(s))) return mk(m[2], m[1] - 1, 1, 'm');
  if ((m = /^(\d\d?)[-/ ]?([^\d\s/-][^\d/-]*?)[-/ ]?(\d{2}|\d{4})(?: \d\d?:.*)?$/.exec(s))) { const k = monthOf(m[2]); return k < 0 ? null : mk(m[3], k, m[1], 'd'); }
  if ((m = /^([^\d\s/-][^\d/-]*?)[-/ ]?(\d{2}|\d{4})$/.exec(s))) { const k = monthOf(m[1]); return k < 0 ? null : mk(m[2], k, 1, 'm'); }
  if ((m = /^([a-z]+)\.? (\d\d?),? (\d{4})$/i.exec(s))) { const k = monthOf(m[1]); return k < 0 ? null : mk(m[3], k, m[2], 'd'); } return null;
}
/** ลำดับธรรมชาติของกลุ่ม: เดือน วันในสัปดาห์ ไตรมาส ปี ช่วงตัวเลข ("18-24") → เลขเรียง หรือ null ทั้งชุด */
export function natural(labels) {
  const all = f => { const o = labels.map(f); return o.every(x => x != null && x >= 0) ? o : null; };
  return labels.length < 2 ? null : all(x => monthOf(x)) ? { by: 'month', o: labels.map(monthOf) } : all(x => weekdayOf(x)) ? { by: 'weekday', o: labels.map(weekdayOf) } : all(x => /^(?:q|ไตรมาส(?:ที่)?)\s?([1-4])$/i.exec(x.trim())?.[1]) ? { by: 'quarter', o: labels.map(x => +/([1-4])$/.exec(x.trim())[1]) } : all(x => /^(?:19|20|24|25|26)\d\d$/.exec(x.trim())?.[0]) ? { by: 'year', o: labels.map(Number) } : all(x => /^[<>≤≥]?\s?(\d+(?:\.\d+)?)(?:\s?(?:-|–|ถึง|to)\s?\d+(?:\.\d+)?|\s?\+|\s?ขึ้นไป|\s?(?:ปี|years?))?$/i.exec(x.trim())?.[1]) ? { by: 'range', o: labels.map(x => +/(\d+(?:\.\d+)?)/.exec(x)[1] - (/^[<≤]/.test(x.trim()) ? 0.5 : 0)) } : null;
}

const DATEISH = /วัน|เดือน|เวลา|กำหนด|ครบ|ส่งมอบ|date|day|month|time|period|due/i; export const KEY = /เลขที่|รหัส|หมายเลข|\bid\b|\bcode\b|\bsku\b|invoice no|ใบแจ้งหนี้|ใบเสร็จ|เลขบัตร|เลขประจำตัว|serial|barcode|บาร์โค้ด|^no\.?$|^ลำดับ|^#$/i;
/** ข้อมูลที่ระบุตัวคน: ไม่ใส่ในหน้าเว็บเอง (หน้าแชร์ได้) เว้นแต่ถูกสั่งให้ใช้คอลัมน์นั้น */
export const PRIVATE = /เบอร์|โทร|phone|mobile|อีเมล|e-?mail|\bline\b|ไลน์|ที่อยู่|address|เลขบัตร|เลขประจำตัว|passport|เลขที่บัญชี|bank account|ชื่อ|นามสกุล|ลูกค้า|ผู้ป่วย|คนไข้|นักเรียน|ผู้ติดต่อ|\b(?:customer|client|patient|student|contact|first|last|full)\b.*(?:name)?|วันเกิด|birth/i;
const RATE = /ราคา(?:ต่อ|\/|ขาย)?(?:ต่อ)?\s?(?:หน่วย|ชิ้น|ตัว|กล่อง|kg|กก)?|อัตรา|ร้อยละ|เปอร์เซ็นต์|%|คะแนน|ระดับ|พึงพอใจ|satisfaction|เฉลี่ย|อายุ|ดาว|น้ำหนัก|ส่วนสูง|อุณหภูมิ|ระยะเวลา|unit price|\bprice\b|\brate\b|percent|score|rating|\bage\b|average|avg|margin|duration|temperature|weight|height/i;
const SUMMY = /ยอด|รวม|มูลค่า|จำนวนเงิน|เงิน|รายได้|รายรับ|รายจ่าย|ค่าใช้จ่าย|กำไร|ต้นทุน|ขาย|amount|total|sales|revenue|income|expense|cost|profit|value/i;
export const isRate = n => RATE.test(n) && !/ยอด|รวม|มูลค่า|จำนวนเงิน|total|amount/i.test(n), moneyRank = n => /ยอดขาย|รายได้|รายรับ|sales|revenue|income/i.test(n) ? 0 : /ยอด|มูลค่า|จำนวนเงิน|เงิน|amount|total|value/i.test(n) ? 1 : /กำไร|profit|ต้นทุน|ค่าใช้จ่าย|รายจ่าย|cost|expense/i.test(n) ? 2 : 3;
const blank = v => v == null || v === '' || typeof v === 'string' && /^\s*(?:-|–|n\/?a|ไม่มี)?\s*$/i.test(v), rowList = L => L.slice(0, 8).join(', ') + (L.length > 8 ? ' …' : '');

/** ชีตที่น่าจะเป็นข้อมูล: แถวข้อมูลมากสุดที่มีหัวตาราง */
export function pickSheet(book, name) {
  if (name) { const s = book.sheets.find(x => x.name === name) || book.sheets.find(x => bare(x.name) === bare(name)); if (!s) throw new Error(`no sheet "${name}". Sheets: ${book.sheets.map(x => `"${x.name}"`).join(', ')}`); return s; }
  const size = s => { const T = tableOf(s); return T.head.filter(Boolean).length > 1 ? Math.max(0, T.end - T.h) * Math.min(8, T.w) : 0; }; return [...book.sheets].sort((a, b) => size(b) - size(a))[0];
}

/** → { cols: [{ name, kind: 'num'|'date'|'text'|'key'|'free', v, … }], rows: [เลขแถวใน Excel], notes: [{ th, en }], wide } */
export function readTable(book, { sheet = '' } = {}) {
  const s = pickSheet(book, sheet), T = tableOf(s), calc = calcBook(book, { budget: 12e6 }), notes = [], note = (th, en) => notes.push({ th, en }); if (T.head.filter(Boolean).length < 1 || T.end <= T.h) throw new Error(`the sheet "${s.name}" has no table with a heading row and data under it`);
  const get = (r, c) => { const v = s.rows[r]?.[c]; if (typeof v !== 'string' || v[0] !== '=' || v.length < 2) return v ?? ''; const x = calc.value(s, r, c); return isE(x) ? x.e === UNKNOWN ? { bad: 1 } : { err: x.e } : x ?? ''; };
  const rows = []; let totals = 0, empty = 0; for (let r = T.h + 1; r <= T.end; r++) { if (T.isTotal.has(r)) { totals++; continue; } if (!(s.rows[r] || []).some(v => !blank(v))) { empty++; continue; } rows.push(r); }
  if (!rows.length) throw new Error(`the sheet "${s.name}" has no data rows`); if (totals) note(`ไม่นับแถวยอดรวม ${totals} แถว (แถว ${rowList([...T.isTotal].map(r => r + 1))})`, `${totals} total rows are not counted (rows ${rowList([...T.isTotal].map(r => r + 1))})`);
  const names = new Map(), raw = []; for (let c = 0; c < T.w; c++) { let n = T.head[c].replace(/\s+/g, ' ').trim(); const V = rows.map(r => get(r, c)); if (V.every(blank)) continue; if (!n) n = `คอลัมน์ ${String.fromCharCode(65 + c % 26)}`; if (names.has(n)) { const k = names.get(n) + 1; names.set(n, k); n = `${n} (${k})`; } else names.set(n, 1); raw.push({ c, name: n, V, fmt: s.fmt?.[String.fromCharCode(65 + c)] || '' }); }
  const badF = raw.reduce((n, x) => n + x.V.filter(v => v?.bad).length, 0), errF = raw.reduce((n, x) => n + x.V.filter(v => v?.err).length, 0); if (badF) note(`คำนวณสูตรไม่ได้ ${badF} ช่อง ไม่นับช่องเหล่านี้`, `${badF} formulas could not be calculated and are left out`); if (errF) note(`สูตรที่ให้ค่าผิดพลาด (#REF!, #DIV/0! ฯลฯ) ${errF} ช่อง ไม่นับช่องเหล่านี้`, `${errF} cells hold a formula error and are left out`);
  for (const x of raw) x.V = x.V.map(v => v?.bad || v?.err ? '' : v);
  const cols = raw.map(x => kindOf(x, rows, note)), W = widen(cols, rows, note); if (W) return { sheet: s.name, head: T.h + 1, ...W, notes, wide: true, blankRows: empty };
  return { sheet: s.name, head: T.h + 1, cols, rows: rows.map(r => r + 1), notes, wide: false, blankRows: empty };
}

function kindOf(x, rows, note) {
  const { name, V } = x, full = V.filter(v => !blank(v)), n = full.length, out = { name, c: x.c }, isText = v => typeof v === 'string';
  const nums = full.filter(v => typeof v === 'number'), dateHead = DATEISH.test(name) || /[dy]{2,}/i.test(x.fmt) && !/#|0/.test(x.fmt);
  // วันที่
  const S = full.filter(isText).map(v => /^(\d\d?)[-/.](\d\d?)[-/.]\d{2,4}/.exec(v.trim())).filter(Boolean), us = S.some(m => +m[2] > 12) && !S.some(m => +m[1] > 12); if (dateHead || full.filter(isText).length > n * 0.6) {
    const D = V.map(v => blank(v) || typeof v === 'number' && !dateHead ? null : dayOf(v, us)), ok = D.filter(Boolean).length; if (ok && ok >= n * 0.8) {
      const miss = V.map((v, i) => !blank(v) && !D[i] ? rows[i] + 1 : 0).filter(Boolean); if (miss.length) note(`วันที่อ่านไม่ได้ ${miss.length} แถวในคอลัมน์ "${name}" (แถว ${rowList(miss)})`, `${miss.length} dates in "${name}" could not be read (rows ${rowList(miss)})`); if (us) note(`คอลัมน์ "${name}" อ่านแบบเดือน/วัน/ปี`, `"${name}" is read as month/day/year`);
      return { ...out, kind: 'date', v: D.map(d => d ? d.d : null), g: D.some(d => d?.g === 'd') ? 'd' : 'm', n: ok }; } }
  // ตัวเลข
  if (!KEY.test(name)) { const N = V.map(v => typeof v === 'number' ? v : typeof v === 'boolean' ? null : blank(v) ? null : asNumber(v)), ok = N.filter(v => v != null).length; if (ok && ok >= n * 0.8) {
    const asText = V.filter((v, i) => isText(v) && N[i] != null).length, miss = V.map((v, i) => !blank(v) && N[i] == null ? rows[i] + 1 : 0).filter(Boolean); if (asText) note(`ตัวเลขที่เก็บเป็นข้อความ ${asText} ช่องในคอลัมน์ "${name}" นับเป็นตัวเลขให้แล้ว`, `${asText} numbers stored as text in "${name}" are counted as numbers`); if (miss.length) note(`คอลัมน์ "${name}" มี ${miss.length} ช่องที่ไม่ใช่ตัวเลข ไม่นับ (แถว ${rowList(miss)})`, `${miss.length} cells in "${name}" are not numbers and are left out (rows ${rowList(miss)})`);
    const years = N.every(v => v == null || Number.isInteger(v) && (v >= 1990 && v <= 2100 || v >= 2530 && v <= 2645)) && /ปี|year/i.test(name); if (!years) return { ...out, kind: 'num', v: N, n: ok, distinct: new Set(N).size }; } }
  // ข้อความ: คนละการพิมพ์ของคำเดียวกัน (เว้นวรรค ตัวพิมพ์) รวมเป็นกลุ่มเดียว
  const key = v => String(v).normalize('NFC').toLowerCase().replace(/[\s\u200b]+/g, ' ').trim(), seen = new Map(); for (const v of full) { const k = key(v), t = String(v).replace(/\s+/g, ' ').trim(), m = seen.get(k) || seen.set(k, new Map()).get(k); m.set(t, (m.get(t) || 0) + 1); }
  const show = new Map([...seen].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1])[0][0]])), merged = [...seen.values()].filter(m => m.size > 1).length; if (merged && seen.size <= 200) note(`รวมชื่อที่ต่างกันแค่เว้นวรรคหรือตัวพิมพ์ใน "${name}" ${merged} ชื่อ`, `${merged} names in "${name}" that differ only in spaces or capitals are counted together`);
  const v = V.map(z => blank(z) ? null : show.get(key(z))); return { ...out, kind: KEY.test(name) ? 'key' : seen.size > 30 && seen.size > n * 0.85 ? 'free' : 'text', v, n, distinct: seen.size };
}

/** ตารางแนวกว้าง (หนึ่งเดือนหรือหนึ่งปีต่อคอลัมน์) → หนึ่งแถวต่อหนึ่งช่อง */
function widen(cols, rows, note) {
  const per = cols.map(c => { if (c.kind !== 'num') return null; const n = c.name.replace(/ \(\d+\)$/, ''), d = dayOf(/^\d{5}$/.test(n) ? +n : n); return d ? { d } : monthOf(n) >= 0 || weekdayOf(n) >= 0 || /^(?:q|ไตรมาส(?:ที่)?)\s?[1-4]$/i.test(n) || /^(?:ปี\s?)?(?:20|25)\d\d$/.test(n) ? { t: n.replace(/^ปี\s?/, '') } : null; }), at = per.map((p, i) => p ? i : -1).filter(i => i >= 0); if (at.length < 3) return null;
  const allDates = at.every(i => per[i].d), O = natural(at.map(i => per[i].t || cols[i].name)), kind = allDates ? 'date' : O?.by || 'text', period = { date: ['เดือน', 'Month'], month: ['เดือน', 'Month'], weekday: ['วัน', 'Day'], quarter: ['ไตรมาส', 'Quarter'], year: ['ปี', 'Year'] }[kind] || ['ช่วง', 'Period'], th = cols.some(c => /[ก-๙]/.test(c.name));
  const keep = cols.filter((c, i) => !at.includes(i) && c.kind !== 'num'), drop = cols.filter((c, i) => !at.includes(i) && c.kind === 'num'); if (drop.length) note(`ตารางนี้มีหนึ่งคอลัมน์ต่อหนึ่งช่วงเวลา จึงไม่ใช้คอลัมน์ ${drop.map(c => `"${c.name}"`).join(', ')}`, `The table has one column per period, so ${drop.map(c => `"${c.name}"`).join(', ')} is not used`);
  const R = [], P = [], N = [], K = keep.map(() => []); rows.forEach((r, i) => at.forEach(j => { if (cols[j].v[i] == null) return; R.push(r + 1); P.push(allDates ? per[j].d.d : per[j].t || cols[j].name); N.push(cols[j].v[i]); keep.forEach((c, k) => K[k].push(c.v[i])); }));
  return { rows: R, cells: true, cols: [...keep.map((c, k) => ({ ...c, v: K[k], n: K[k].filter(x => x != null).length })), { name: th ? period[0] : period[1], kind: allDates ? 'date' : 'text', g: 'm', v: P, n: P.length, distinct: at.length, period: true }, { name: th ? 'ยอด' : 'Value', kind: 'num', v: N, n: N.length, distinct: new Set(N).size, melted: true }] };
}
export { SUMMY };
