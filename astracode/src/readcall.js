// อ่านสิ่งที่โมเดลส่งมาให้ครบ: โมเดลเคยส่งช่องว่าง ชื่อช่องที่ไม่มี หรือชื่อเวรที่สะกดไม่ตรง แล้วเครื่องมือข้ามไปเงียบ ๆ ได้ตารางที่ "ผ่านทุกข้อ" ทั้งที่ขาดข้อที่ลูกค้าสั่ง
// fields = ช่องที่ไม่มีจริง (ใช้กับเครื่องมือเงินด้วย) · misread* = สิ่งที่อ่านไม่ออก ให้โมเดลแก้ก่อนทำ · told* = เงื่อนไขที่อ่านได้จริง ให้โมเดลเทียบกับคำสั่งก่อนตอบ
const arr = v => v == null || v === '' ? [] : Array.isArray(v) ? v : [v], obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const blank = v => v == null || v === '' || v === false || typeof v === 'object' && Object.values(v).every(blank), number = v => v == null || v === '' || Number.isFinite(+v), show = v => typeof v === 'object' ? JSON.stringify(v) : String(v);
const FINE = /^(?:name|label|note|notes|title|comment|currency)$|balanc|fair|even|equal|spread|prefer/i; // ป้ายชื่อ และคำขอให้เกลี่ยเวร (เกลี่ยให้อยู่แล้วทุกครั้ง)
const NUMS = ['min_rest_hours', 'max_days_in_a_row', 'max_nights_in_a_row', 'max_shifts_a_week', 'max_hours_a_week', 'max_shifts_each', 'min_shifts_each'], LISTS = ['off', 'not', 'only'];

export const fields = (o, known, where) => Object.entries(obj(o)).filter(([k, v]) => !known.includes(k) && !blank(v) && !FINE.test(k)).map(([k]) => `"${k}" in ${where} is not a field (there are: ${known.join(', ')})`);
const numbers = (o, keys, where) => keys.filter(k => !number(obj(o)[k])).map(k => `"${k}" in ${where} must be a number, not ${JSON.stringify(o[k])}`);
// ช่องว่างที่มีแค่บางคน = ตั้งใจใส่เงื่อนไขแล้วลืมค่า · ทุกคนมีช่องว่างเหมือนกัน = แค่กรอกครบแบบ
const hollow = (list, keys) => list.flatMap(([name, o]) => keys.filter(k => Array.isArray(obj(o)[k]) && !o[k].length && list.some(([, q]) => !(k in obj(q)))).map(k => `${name} has an empty "${k}": write what the user said about ${name}, or leave the field out`));
const list = L => L.map(x => typeof x === 'object' ? [x.day, x.shift].filter(Boolean).join(' ') : x).join(', ');
const own = (pairs, none) => { const A = pairs.filter(x => x[1]), B = pairs.filter(x => !x[1]).map(x => x[0]); return A.length ? A.map(x => `${x[0]}: ${x[1]}`).join(' · ') + (B.length ? ` · nothing for: ${B.join(', ')}` : '') : none; };

export const refuse = (lost, done, wish) => `Nothing was ${done} yet. This could not be read, and leaving it out would make the result wrong:\n- ${lost.slice(0, 15).join('\n- ')}\nCorrect the call and send it again, whole. ${wish}`;

/** คู่เดียวที่ส่งมาแบบไม่ซ้อน ["บ่าย","เช้า"] = [["บ่าย","เช้า"]] */
export const pairs = v => { const L = arr(v); return L.length && L.every(x => typeof x === 'string') ? [L] : L; };

export function misreadRota(a, M, isDay) {
  const names = M.sh.map(s => s.name), who = M.P.map(p => p.name), people = arr(a.people).map(p => typeof p === 'string' ? [p, null] : [String(p?.name || '?'), p]), R = obj(a.rules), shift = x => names.includes(String(x)), out = [];
  out.push(...fields({ ...a, title: null, data: null }, ['days', 'shifts', 'people', 'rules', 'fixed'], 'data'), ...fields(Array.isArray(a.days) ? null : a.days, ['start', 'count', 'end'], 'days'), ...fields(R, ['one_shift_a_day', ...NUMS, 'not_after', 'not_together', 'together'], 'rules'), ...numbers(R, NUMS, 'rules'));
  for (const s of arr(a.shifts)) { out.push(...fields(s, ['name', 'start', 'end', 'need', 'people', 'skills', 'night'], `shift ${obj(s).name}`)); const n = obj(s).need ?? obj(s).people; for (const v of n && typeof n === 'object' ? Object.values(n) : [n]) if (!number(v)) out.push(`"need" of shift ${s.name} must be a number, not ${JSON.stringify(v)}`); }
  for (const [name, p] of people) {
    out.push(...fields(p, ['name', 'skills', ...LISTS, 'max', 'min'], `person ${name}`), ...numbers(p, ['max', 'min'], `person ${name}`));
    for (const k of LISTS) for (const x of arr(obj(p)[k])) if (typeof x === 'object' ? x?.shift != null && !shift(x.shift) || x?.day != null && !isDay(x.day) : !shift(x) && !isDay(x)) out.push(`"${show(x)}" in "${k}" of ${name} is neither a day nor a shift (shifts: ${names.join(', ')})`);
  }
  out.push(...hollow(people, LISTS));
  for (const x of pairs(R.not_after)) if (!Array.isArray(x) || x.length !== 2 || !x.every(shift)) out.push(`not_after ${show(x)} must be two shift names, [first, the one that may not come next] (shifts: ${names.join(', ')})`);
  for (const k of ['not_together', 'together']) for (const x of pairs(R[k])) if (!Array.isArray(x) || x.length < 2 || !x.every(n => who.includes(String(n)))) out.push(`${k} ${show(x)} must be names from "people"`);
  for (const f of arr(a.fixed)) if (!who.includes(String(f?.person)) || !shift(f?.shift) || !isDay(f?.day)) out.push(`fixed ${show(f)} must be {"person","day","shift"} with a name, a day and a shift of this rota`);
  for (const [n, max, what] of [[people.length, 80, 'people'], [arr(a.shifts).length, 12, 'shifts']]) if (n > max) out.push(`${n} ${what}: at most ${max} in one call`);
  return out;
}
export function toldRota(a, M) {
  const R = obj(a.rules), as = [[R.one_shift_a_day == null, 'one shift a day'], [R.min_rest_hours == null && M.rules.rest, `at least ${M.rules.rest} h rest`], [R.max_days_in_a_row == null && M.rules.row, `at most ${M.rules.row} days in a row`]].filter(x => x[0]).map(x => x[1]);
  return `People, as read from your call: ${own(M.P.map(p => [p.name, [p.off.length && 'off ' + list(p.off), p.not.length && 'never ' + list(p.not), p.only.length && 'only ' + list(p.only), p.skills.length && 'is ' + p.skills.join(', '), p.max && 'at most ' + p.max, p.min && 'at least ' + p.min].filter(Boolean).join(', ')]), 'nobody has a condition of their own')}.${as.length ? ` Not in your call, added by the tool: ${as.join(', ')}.` : ''}`;
}

export function misreadLessons(a, { D, per, les, readsOff }) {
  const T = Object.entries(obj(a.teachers)), K = Object.entries(obj(a.classes)), out = fields({ ...a, title: null, data: null }, ['days', 'periods', 'breaks', 'lessons', 'teachers', 'classes', 'fixed'], 'data');
  for (const l of arr(a.lessons)) out.push(...fields(l, ['class', 'subject', 'teacher', 'per_week', 'double', 'room', 'max_a_day'], `lesson ${l?.class} ${l?.subject}`), ...numbers(l, ['per_week', 'max_a_day'], `lesson ${l?.class} ${l?.subject}`));
  for (const [L, known, what, has] of [[T, ['off', 'max_a_day'], 'teacher', n => les.some(l => l.t.includes(n))], [K, ['off'], 'class', n => les.some(l => l.c === n)]]) { for (const [n, o] of L) { out.push(...fields(o, known, `${what} ${n}`), ...numbers(o, ['max_a_day'], `${what} ${n}`)); if (!blank(o) && !has(n)) out.push(`${what} ${n} has conditions but no lesson: check the spelling`); for (const x of arr(obj(o).off)) if (!readsOff(x)) out.push(`"${show(x)}" in "off" of ${n} is not a day, or a day and a period such as "${D[0]?.name} ${per[0]}"`); } out.push(...hollow(L, ['off'])); }
  for (const b of arr(a.breaks)) if (per.indexOf(String(b)) < 0 && !(+b >= 1 && +b <= per.length)) out.push(`break ${show(b)} is not a period (periods: ${per.join(', ')})`);
  for (const f of arr(a.fixed)) if (!les.some(l => l.c === String(f?.class) && l.s === String(f?.subject)) || !readsOff(f?.day) || per.indexOf(String(f?.period)) < 0) out.push(`fixed ${show(f)} must be {"class","subject","day","period"} of a lesson, a day and a period of this timetable`);
  if (arr(a.lessons).length > 800) out.push(`${a.lessons.length} lessons: at most 800 in one call`);
  return [...new Set(out)];
}
export const toldLessons = (a, les) => `Teachers and classes, as read from your call: ${own([...Object.entries(obj(a.teachers)), ...Object.entries(obj(a.classes))].map(([n, o]) => [n, [arr(obj(o).off).length && 'off ' + arr(o.off).join(', '), obj(o).max_a_day && `at most ${o.max_a_day} a day`].filter(Boolean).join(', ')]), 'nobody has a condition of their own')}.${les.some(l => l.dbl) ? ` Double periods: ${les.filter(l => l.dbl).map(l => `${l.c} ${l.s}`).slice(0, 30).join(', ')}.` : ''}`;

// ---------- คำสั่งที่เขียนชัดในข้อความลูกค้า แต่ไม่อยู่ในสิ่งที่โมเดลส่งมา ----------
// จับเฉพาะรูปประโยคที่แน่ใจ: ห้ามเวรหนึ่งต่อจากอีกเวร · ชื่อคนตามด้วยหยุด/ลา/ไม่ขึ้น · ทำติดกันไม่เกินกี่วัน · พักกี่ชั่วโมง
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), quote = s => `"${s.trim().replace(/\s+/g, ' ').slice(0, 90)}"`;
const LIMIT = '\\s*(?:ขอ|จะ|ต้อง|ให้)?\\s*(?:หยุด|ลา(?=\\s|\\d|วัน|ที่|หยุด|ป่วย|พัก|กิจ|คลอด|ช่วง|ตั้งแต่)|ไม่|ห้าม|งด|เฉพาะ|ได้แค่|ได้เฉพาะ|(?:is |are |takes? |wants? )?(?:off|only|never|cannot|can\'?t|does not|doesn\'?t|no )\\b)[^\\n.!?;]{0,24}';
const forgot = (t, names, has) => names.filter(n => n.length > 1 && !has(n)).flatMap(n => { const m = new RegExp(esc(n) + LIMIT, 'i').exec(t); return m ? [`The user wrote ${quote(m[0])}, but nothing was read for ${n}`] : []; });
export function unheardRota(said, { sh, P, rules: R }) {
  const t = String(said || '').slice(0, 60000), out = [], plain = n => n.replace(/^(?:เวร|กะ|ผลัด)\s*/, '').toLowerCase(), at = x => sh.findIndex(s => plain(s.name) === x.toLowerCase());
  const N = `(?:${sh.map(s => esc(plain(s.name))).filter(Boolean).sort((a, b) => b.length - a.length).join('|')})`, glue = '(?:\\s|เวร|กะ|ผลัด|หรือ|และ|กับ|or\\b|and\\b|an?\\b|the\\b|shifts?\\b|[,/"“”])*', no = '(?:ห้าม|ไม่|อย่า|\\bno\\b|\\bnot\\b|never|n\'t)';
  const pair = (x, y, words) => { const a = sh[y], b = sh[x]; if (!a || !b || R.noAfter.some(([p, q]) => p === a.name && q === b.name) || R.rest && a.en != null && b.st != null && 1440 + b.st - a.en < R.rest * 60) return; const s = `The user wrote ${quote(words)}, but rules.not_after has no ${JSON.stringify([a.name, b.name])}`; if (!out.includes(s)) out.push(s); };
  if (sh.length > 1) {
    for (const m of t.matchAll(new RegExp(`${no}[^.!?;\\n]{0,40}?(${N})[^.!?;\\n]{0,20}?(?:ต่อจาก|หลังจาก|หลัง|after)${glue}(${N}(?:${glue}${N})*)`, 'gi'))) for (const y of m[2].match(new RegExp(N, 'gi'))) pair(at(m[1]), at(y), m[0]);
    for (const m of t.matchAll(new RegExp(`${no}[^.!?;\\n]{0,30}?(${N})\\s*(?:แล้ว)?ต่อ(?:ด้วย|เวร|กะ)?(?!จาก|เนื่อง|กัน)${glue}(${N})`, 'gi'))) pair(at(m[2]), at(m[1]), m[0]);
  }
  out.push(...forgot(t, P.map(p => p.name), n => { const p = P.find(q => q.name === n); return p.off.length || p.not.length || p.only.length || p.max || p.min; }));
  for (const m of t.matchAll(/([^.!?;\n]{0,18}?)(?:ติดกัน|ติดต่อกัน|ต่อเนื่อง(?:กัน)?)\s*(?:ได้)?\s*(?:ไม่เกิน|สูงสุด)\s*(\d{1,2})\s*(?:วัน|คืน|เวร)|()(?:at most|no more than|max(?:imum)?)\s*(\d{1,2})\s*(?:consecutive\s*)?(?:days?|nights?)\s*(?:in a row|straight|consecutive)?/gi)) {
    const n = +(m[2] || m[4]), night = /(?:ดึก|กลางคืน)\s*$/.test(m[1] || '') || /(?:คืน|nights?)\b|คืน$/i.test(m[0].slice(m[0].lastIndexOf(m[2] || m[4]))); if (/หยุด/.test(m[0]) || m[4] && !/row|straight|consecutive/i.test(m[0]) || n < 1) continue;
    if ((night ? R.nights : R.row) !== n) out.push(`The user wrote ${quote(m[0])}, but rules.${night ? 'max_nights_in_a_row' : 'max_days_in_a_row'} is ${(night ? R.nights : R.row) || 'not set'}`);
  }
  for (const m of t.matchAll(/พัก[^\d.!?;\n]{0,40}(\d{1,2})\s*(?:ชม|ชั่วโมง)|(\d{1,2})\s*(?:hours?|h)\s*(?:of\s*)?(?:rest|between shifts)/gi)) { const n = +(m[1] || m[2]); if (n >= 6 && n <= 48 && R.rest < n) out.push(`The user wrote ${quote(m[0])}, but rules.min_rest_hours is ${R.rest || 'not set'}`); }
  return [...new Set(out)].slice(0, 12);
}
export const unheardLessons = (said, a) => forgot(String(said || '').slice(0, 60000), [...new Set(arr(a.lessons).flatMap(l => arr(l?.teacher)).map(String))], n => !blank(obj(a.teachers)[n]) || arr(a.fixed).some(f => arr(a.lessons).some(l => arr(l?.teacher).map(String).includes(n) && l.class === f?.class && l.subject === f?.subject))).slice(0, 12);
export const again = miss => `Nothing was made yet. The user's own words hold conditions that are not in the call:\n- ${miss.join('\n- ')}\nAdd them and send the call again, whole. If the user took one of them back later, or it means something else, send the same call once more and it will be made as it is.`;
