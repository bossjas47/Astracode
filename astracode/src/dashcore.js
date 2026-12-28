// ตัวคิดเลขของแดชบอร์ด: ฟังก์ชันเดียวใช้ทั้งบนเซิร์ฟเวอร์ (คำตอบของ AI) และในหน้าเว็บ ตัวเลขจึงตรงกันเสมอ
// core ถูกแปลงเป็นข้อความไปอยู่ในหน้า: ห้ามอ้างอะไรนอกตัวมันเอง
// D = { th, date: { v: [วัน|null] } | null, dims: [{ name, v: [ลำดับชื่อ|-1], d: [ชื่อ], ord }], met: [{ label, unit, how, a, b, dec }], row: [เลขแถว] }
// F = { t: [[จาก, ถึงก่อน]], d: { มิติ: [ลำดับชื่อ] }, off: [แถวที่ไม่นับ], from, to }
export function core(D) {
  const MT = 'ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.'.split(' '), ME = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), WT = 'จันทร์ อังคาร พุธ พฤหัสบดี ศุกร์ เสาร์ อาทิตย์'.split(' '), WE = 'Mon Tue Wed Thu Fri Sat Sun'.split(' ');
  const N = D.row.length, ymd = d => { const x = new Date(d * 864e5); return [x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()]; }, day = (y, m, d) => Date.UTC(y, m, d) / 864e5, wd = d => (d + 3) % 7;
  const start = (d, g) => { if (g === 'day') return d; if (g === 'week') return d - wd(d); const [y, m] = ymd(d); return day(y, g === 'year' ? 0 : g === 'quarter' ? m - m % 3 : m, 1); }, next = (s, g) => { if (g === 'day') return s + 1; if (g === 'week') return s + 7; const [y, m] = ymd(s); return day(y, m + (g === 'year' ? 12 : g === 'quarter' ? 3 : 1), 1); };
  const yr = (y, long) => { const n = D.th ? y + 543 : y; return long ? String(n) : D.th ? String(n).slice(2) : "'" + String(n).slice(2); };
  const dayName = d => { const [y, m, x] = ymd(d); return D.th ? `${x} ${MT[m]} ${yr(y, true)}` : `${x} ${ME[m]} ${y}`; };
  const label = (s, g, long) => { const [y, m, d] = ymd(s), M = (D.th ? MT : ME)[m]; return g === 'year' ? yr(y, true) : g === 'quarter' ? `${D.th ? 'ไตรมาส ' : 'Q'}${m / 3 + 1} ${yr(y, long)}` : g === 'month' ? `${M} ${yr(y, long)}` : g === 'week' && long ? `${dayName(s)} ${D.th ? 'ถึง' : 'to'} ${dayName(s + 6)}` : long ? `${(D.th ? WT : WE)[wd(s)]} ${dayName(s)}` : `${d} ${M}`; };
  const sets = F => { const o = {}; for (const k in F.d || {}) if (F.d[k].length) o[k] = new Set(F.d[k]); return o; };
  /** แถวที่ผ่านตัวกรอง · skip = มิติที่ไม่ใช้กรองกราฟของตัวเอง ('t' = เวลา 'w' = วันในสัปดาห์) */
  const pick = (F = {}, skip) => { const S = sets(F), off = new Set(F.off || []), out = [], T = skip !== 't' && F.t?.length ? F.t : null, W = skip !== 'w' && F.w?.length ? new Set(F.w) : null; for (let i = 0; i < N; i++) { if (off.has(i)) continue; const d = D.date ? D.date.v[i] : null; if (F.from != null && (d == null || d < F.from || d >= F.to)) continue; if (T && (d == null || !T.some(r => d >= r[0] && d < r[1]))) continue; if (W && (d == null || !W.has(wd(d)))) continue; let ok = true; for (const k in S) if (String(skip) !== k && !S[k].has(D.dims[k].v[i])) { ok = false; break; } if (ok) out.push(i); } return out; };
  const acc = () => ({ s: 0, n: 0, b: 0, lo: Infinity, hi: -Infinity, u: null });
  const add = (A, m, i) => { if (m.how === 'count') { A.n++; return; } const x = m.a[i]; if (x == null) return; A.n++; if (m.how === 'distinct') { (A.u ||= new Set()).add(x); return; } A.s += x; if (m.b) A.b += m.b[i] ?? 0; if (x < A.lo) A.lo = x; if (x > A.hi) A.hi = x; };
  const val = (A, m) => !A || !A.n ? null : m.how === 'count' ? A.n : m.how === 'distinct' ? A.u.size : m.how === 'avg' ? A.s / A.n : m.how === 'ratio' ? A.b ? A.s / A.b * (m.pct ? 100 : 1) : null : m.how === 'min' ? A.lo : m.how === 'max' ? A.hi : A.s;
  const total = (m, R) => { const A = acc(); for (const i of R) add(A, m, i); return val(A, m); };
  /** ค่าต่อกลุ่ม · by = 't' (g = ความละเอียด) | 'w' | ลำดับมิติ → [{ k, v, n }] เรียงตามเวลา ลำดับธรรมชาติ หรือมากไปน้อย */
  const group = (m, by, F, g) => {
    const M = new Map(), R = pick(F, by); for (const i of R) { let k; if (by === 't' || by === 'w') { const d = D.date.v[i]; if (d == null) continue; k = by === 'w' ? wd(d) : start(d, g); } else { k = D.dims[by].v[i]; if (k < 0) continue; } let A = M.get(k); if (!A) M.set(k, A = acc()); add(A, m, i); }
    let L = [...M].map(([k, A]) => ({ k, v: val(A, m), n: A.n })); if (by === 't') { if (L.length) { const have = new Map(L.map(x => [x.k, x])), a = Math.min(...have.keys()), z = Math.max(...have.keys()); L = []; for (let s = a, c = 0; s <= z && c < 4000; s = next(s, g), c++) L.push(have.get(s) || { k: s, v: null, n: 0 }); } return L; }
    if (by === 'w') return [0, 1, 2, 3, 4, 5, 6].map(k => L.find(x => x.k === k) || { k, v: null, n: 0 }); const o = D.dims[by].ord; return o ? L.sort((a, b) => o[a.k] - o[b.k]) : L.sort((a, b) => (b.v ?? -Infinity) - (a.v ?? -Infinity) || a.k - b.k);
  };
  const name = (by, k, g, long) => by === 't' ? label(k, g, long) : by === 'w' ? (D.th ? WT : WE)[k] : D.dims[by].d[k];
  const num = (x, m, full) => { if (x == null || !isFinite(x)) return D.th ? 'ไม่มีข้อมูล' : 'no data'; const a = Math.abs(x); if (!full && a >= 1e6) { const b = a >= 1e9 ? 1e9 : 1e6; return (x / b).toLocaleString('en-US', { maximumFractionDigits: a / b >= 100 ? 0 : a / b >= 10 ? 1 : 2 }) + (D.th ? b === 1e9 ? ' พันล้าน' : ' ล้าน' : b === 1e9 ? 'B' : 'M'); } const dec = m.how === 'avg' || m.how === 'ratio' ? (a >= 1000 ? 0 : a >= 100 ? 1 : 2) : full ? 2 : a < 1000 && m.dec ? 2 : 0; return x.toLocaleString('en-US', { maximumFractionDigits: dec }); };
  const unit = m => m.pct ? '%' : m.unit ? ' ' + m.unit : '', show = (x, m, full) => x == null || !isFinite(x) ? num(null, m) : num(x, m, full) + unit(m);
  /** ช่วงล่าสุดเทียบช่วงก่อนหน้า นับวันเท่ากันเสมอ (เดือนที่ยังไม่จบเทียบแค่วันที่ 1 ถึงวันเดียวกันของเดือนก่อน) */
  const lately = (m, F) => {
    if (!D.date) return null; const R = pick(F), ds = R.map(i => D.date.v[i]).filter(d => d != null); if (!ds.length) return null; let lo = Infinity, hi = -Infinity; for (const d of ds) { if (d < lo) lo = d; if (d > hi) hi = d; } const s = start(hi, 'month'), p = start(s - 1, 'month'); if (lo >= s) return null;
    const whole = D.date.g !== 'd' || next(s, 'month') - hi <= 3, [, , upTo] = ymd(hi), a = [], b = []; for (const i of R) { const d = D.date.v[i]; if (d == null) continue; if (d >= s) a.push(i); else if (d >= p && (whole || ymd(d)[2] <= upTo)) b.push(i); } const x = total(m, a), y = total(m, b); if (x == null || y == null || !y) return null;
    return { v: x, was: y, pct: (x - y) / Math.abs(y) * 100, name: label(s, 'month'), prev: label(p, 'month'), upTo: whole ? 0 : upTo };
  };
  return { N, ymd, day, wd, start, next, label, dayName, pick, total, group, name, num, show, unit, lately };
}
