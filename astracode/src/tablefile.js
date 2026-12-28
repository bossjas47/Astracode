// ตารางของผู้ใช้ (Excel ในบัญชี หรือ .csv ที่แนบ) → หัวคอลัมน์กับแถวข้อมูล ค่าตามที่ตาเห็นใน Excel · ใช้โดย mail_merge survey_stats join_sheets
import { calcBook, isE } from './sheetcalc.js';
import { tableOf } from './sheetcheck.js';
import { dayOf } from './dashread.js';
import { tableFile } from './dash.js';

export const blank = v => v == null || v === '' || typeof v === 'string' && !v.trim();
/** หัวคอลัมน์หรือชื่อช่องสองชื่อที่คนอ่านว่าเหมือนกัน */
export const same = s => String(s ?? '').normalize('NFC').replace(/\u0e4d\u0e32/g, '\u0e33').toLowerCase().replace(/[\s\u200b-\u200d\u2060\ufeff_.:\-–/\\()[\]{}"'*]+/g, '');
const MON = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'], MON3 = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], MEN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** วันที่ (วันนับจาก 1970) → ข้อความ · how: th | long | short | full | en | num */
export function dateSay(d, how = 'th') { const x = new Date(d * 864e5), D = x.getUTCDate(), m = x.getUTCMonth(), y = x.getUTCFullYear(), b = y + 543; return how === 'long' ? `${D} ${MON[m]} พ.ศ. ${b}` : how === 'full' ? `วันที่ ${D} เดือน ${MON[m]} พ.ศ. ${b}` : how === 'short' ? `${D} ${MON3[m]} ${b}` : how === 'en' ? `${D} ${MEN[m]} ${y}` : how === 'num' ? `${String(D).padStart(2, '0')}/${String(m + 1).padStart(2, '0')}/${b}` : `${D} ${MON[m]} ${b}`; }
const letter = c => (c > 25 ? String.fromCharCode(64 + Math.floor(c / 26)) : '') + String.fromCharCode(65 + c % 26);

/** ชีตหนึ่ง → { name, head: [ชื่อคอลัมน์], cols: [{ name, date, fmt }], rows: [{ n: เลขแถวใน Excel, v: [ค่า] }], notes } */
export function sheetRows(book, s, { totals = false } = {}) {
  const T = tableOf(s), calc = calcBook(book, { budget: 12e6 }), notes = [], one = !T.head.some(Boolean), h = T.h, head = one ? (s.rows[h] || []).map(v => String(v ?? '').trim()) : T.head, get = (r, c) => { const v = s.rows[r]?.[c]; if (typeof v !== 'string' || v[0] !== '=' || v.length < 2) return v ?? ''; const x = calc.value(s, r, c); return isE(x) ? '' : x ?? ''; }, rows = [];
  for (let r = h + 1; r <= T.end; r++) { if (!totals && T.isTotal.has(r)) { notes.push(`row ${r + 1} looks like a total and was left out`); continue; } const v = Array.from({ length: T.w }, (_, c) => get(r, c)); if (v.some(x => !blank(x))) rows.push({ n: r + 1, v }); }
  const seen = new Map(), cols = [], keep = []; for (let c = 0; c < T.w; c++) { let n = (head[c] || '').replace(/\s+/g, ' ').trim(); if (!n && rows.every(x => blank(x.v[c]))) continue; n ||= `คอลัมน์ ${letter(c)}`; if (seen.has(n)) { const k = seen.get(n) + 1; seen.set(n, k); n = `${n} (${k})`; } else seen.set(n, 1); const fmt = s.fmt?.[letter(c)] || '', date = /[dy]/i.test(fmt) && !/[0#]/.test(fmt); keep.push(c); cols.push({ name: n, fmt, date, at: letter(c) }); }
  for (const x of rows) x.v = keep.map((c, i) => { const v = x.v[c]; if (cols[i].date && typeof v === 'number') { const d = dayOf(v); return d ? { d: d.d } : v; } return typeof v === 'string' ? v.trim() : v; });
  return { name: s.name, headRow: h + 1, head: cols.map(c => c.name), cols, rows, notes: notes.slice(0, 5) };
}
/** ไฟล์ → { name, sheets: [ชื่อ], table } · ไม่พบ = null · sheet ว่าง = ชีตที่มีแถวมากสุด */
export async function tableIn(ref, ctx, { sheet = '', all = false } = {}) {
  const f = await tableFile(ref, ctx); if (!f) return null; const L = f.book.sheets, want = sheet && (L.find(s => s.name === sheet) || L.find(s => same(s.name) === same(sheet))); if (sheet && !want) throw new Error(`"${f.name}" has no sheet "${sheet}". Its sheets: ${L.map(s => `"${s.name}"`).join(', ')}`);
  const T = (want ? [want] : L).map(s => sheetRows(f.book, s)).filter(t => t.rows.length && t.head.length); if (!T.length) throw new Error(`"${f.name}" has no table with a heading row and rows under it`); return { name: f.name, ver: f.ver, sheets: L.map(s => s.name), cut: f.book.cut, table: [...T].sort((a, b) => b.rows.length * b.head.length - a.rows.length * a.head.length)[0], ...(all ? { tables: T } : {}) };
}
/** ค่าในช่อง → ข้อความ */
export const cellSay = v => v && typeof v === 'object' ? dateSay(v.d, 'num') : typeof v === 'number' ? String(Math.round(v * 1e10) / 1e10) : String(v ?? '');
