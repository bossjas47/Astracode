// อ่านรายการอ้างอิงที่ผู้ใช้วางมาหรืออยู่ในไฟล์: แยกเป็นรายการ แยกส่วน (ผู้แต่ง ปี ชื่อเรื่อง วารสาร เล่ม หน้า DOI) และหาการอ้างในเนื้อความ
// รับได้ทั้ง APA, Vancouver, IEEE, MLA, Chicago และแบบไทย (พ.ศ.) · อ่านส่วนไหนไม่ออกให้เว้นว่าง ห้ามเดา · ไฟล์นี้ไม่ import อะไร
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
/** ข้อความล้วน: ตัดแท็กที่ฐานข้อมูลชอบใส่ในชื่อเรื่อง (<i>, <scp>) */
export const clean = s => String(s ?? '').replace(/<\/?[a-z][^>]*>/gi, '').replace(/&(#x?[\da-f]+|\w+);/gi, (m, k) => (k[0] === '#' ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1)) : ENT[k.toLowerCase()] ?? m)).replace(/[\s\u00a0\u200b]+/g, ' ').trim();
/** รูปที่ใช้เทียบ: ไม่สนตัวพิมพ์ เครื่องหมาย และเครื่องหมายเหนืออักษรละติน (สระและวรรณยุกต์ไทยอยู่ครบ) */
export const norm = s => clean(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/ø/gi, 'o').replace(/ł/gi, 'l').replace(/ß/g, 'ss').replace(/æ/gi, 'ae').toLowerCase().replace(/&/g, ' and ').replace(/['’‘`ʼ]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const toks = s => norm(s).match(/[ก-๙]|[^\sก-๙]+/gu) || [];
const near = (a, b) => { if (a === b) return true; if (a.length < 6 || Math.abs(a.length - b.length) > 1 || /\d/.test(a)) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } return true; };
const lcs = (A, B) => { let p = new Uint16Array(B.length + 1); for (const a of A) { const c = new Uint16Array(B.length + 1); for (let j = 1; j <= B.length; j++) c[j] = near(a, B[j - 1]) ? p[j - 1] + 1 : Math.max(p[j], c[j - 1]); p = c; } return p[B.length]; };
/** ความเหมือนของชื่อสองชื่อ 0–1 (ลำดับคำมีผล) */
export const sim = (a, b) => { const A = toks(a).slice(0, 220), B = toks(b).slice(0, 220); return A.length && B.length ? 2 * lcs(A, B) / (A.length + B.length) : 0; };
export const same = (a, b) => norm(a).replace(/ /g, '') === norm(b).replace(/ /g, '');
export const thai = s => /[ก-ฮ]/.test(String(s || ''));
/** ปี ค.ศ. ของปีที่อาจเป็น พ.ศ. */
export const ce = y => (y = +y) > 2400 && y < 2700 ? y - 543 : y;

// ---------- หารายการในเอกสาร ----------
const HEAD = /^[\s#*\d.]*(?:บรรณานุกรม|เอกสารอ้างอิง|รายการอ้างอิง|รายการเอกสารอ้างอิง|แหล่งอ้างอิง|อ้างอิง|references?(?: list| cited)?|reference list|bibliography|works cited|literature cited)[\s:*]*$/i, STOP = /^[\s#*\d.]*(?:ภาคผนวก|ประวัติ(?:ผู้วิจัย|ผู้เขียน|ย่อ)|กิตติกรรมประกาศ|appendi(?:x|ces)|acknowledge?ments?|author biograph|curriculum vitae)/i;
export function splitDoc(text) {
  const L = String(text || '').replace(/\r\n?/g, '\n').split('\n'); let at = -1; L.forEach((l, i) => { if (HEAD.test(l) && l.trim().length < 60) at = i; }); if (at < 0) return { body: '', refs: L.join('\n'), head: false };
  let end = L.findIndex((l, i) => i > at + 1 && STOP.test(l) && l.trim().length < 80); if (end < 0) end = L.length; return { body: L.slice(0, at).join('\n'), refs: L.slice(at + 1, end).join('\n'), head: true };
}
const NUM = /^\s*(?:\[(\d{1,3})\]|\((\d{1,3})\)|(\d{1,3})[.)])\s+(?=\S)/, BUL = /^\s*[-•*·–]\s+(?=\S)/, YEAR = /(?:1[5-9]|20|2[45])\d\d/, PYEAR = /[([]\s*(?:พ\.?\s?ศ\.?\s*|ค\.?\s?ศ\.?\s*|c\.\s*)?(?:(?:1[5-9]|20|2[45])\d\d[a-zก-ฮ]?(?:[^()[\]]{0,40})|n\.?\s?d\.?|ม\.?\s?ป\.?\s?ป\.?|in press|forthcoming)\s*[)\]]/i;
const LOW = /^(?:(?:van|von|der|den|de|del|della|di|da|dos|du|la|le|el|al|bin|ter|ten)[ -]){1,3}\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+)?,? \p{Lu}/u; // นามสกุลที่ขึ้นต้นด้วยตัวเล็ก
/** แยกข้อความเป็นรายการ แม้แต่ละรายการถูกตัดบรรทัดมาจาก PDF */
export function splitRefs(text) {
  const L = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(l => !/^(?:-\s*)?\d{1,4}(?:\s*-)?$/.test(l) && !HEAD.test(l)), full = L.filter(Boolean); if (!full.length) return [];
  const nums = full.filter(l => NUM.test(l)).length, byNum = nums >= 2 && nums >= full.filter(l => PYEAR.test(l) || YEAR.test(l)).length * .5, dated = full.filter(l => YEAR.test(l.replace(/\S*(?:\/\/|10\.\d{4})\S*/g, ''))).length, apa = full.filter(l => PYEAR.test(l)).length > dated * .6, out = []; let blank = true;
  const starts = i => { const l = L[i], cur = out.at(-1); if (!cur) return true; if (NUM.test(l) && (byNum || !/[-–—,&]$/.test(cur))) return true; if (byNum) return false; if (BUL.test(l)) return true; if (/^(?:https?:|doi|www\.|\p{Ll}|[,;:&)])/u.test(l) && !LOW.test(l)) return false;
    const joined = `${l} ${L[i + 1] || ''}`, y = apa ? PYEAR.exec(joined) : YEAR.exec(joined), done = (apa ? PYEAR : YEAR).test(cur) || /;\d+[(:]/.test(cur); if (!done) return false; if (blank) return true; if (/^\p{Lu}[\p{L}'’-]+ \p{Lu}{1,3}(?:, \p{Lu}[\p{L}'’-]+ \p{Lu}{1,3})*(?:,? et al)?\. \p{Lu}/u.test(l) && YEAR.test(joined)) return true; if (!y) return false;
    if (apa) { const who = joined.slice(0, y.index); return y.index <= 260 && !/https?:|\d{2}/.test(who) && /[.\d/)\]”"]$|[\w-]{6}$/.test(cur) && !(/[,&]$/.test(cur)); } return /[.\d/)\]]$/.test(cur) && /^["“\p{Lu}ก-ฮเ-ไ]/u.test(l); };
  for (let i = 0; i < L.length; i++) { const l = L[i]; if (!l) { blank = true; continue; } if (starts(i)) out.push(l); else { const p = out.at(-1); out[out.length - 1] = /[\p{Ll}]-$/u.test(p) && /^\p{Ll}/u.test(l) ? p.slice(0, -1) + l : /\/$|https?:\S*[-._=]$/.test(p) ? p + l : `${p} ${l}`; } blank = false; }
  return out.map(x => x.replace(BUL, '').trim()).filter(x => x.length > 14);
}

// ---------- แยกส่วนของหนึ่งรายการ ----------
const ABBR = /(?:^|[\s(])(?:\p{Lu}|vs|etc|e\.g|i\.e|dr|mr|mrs|ms|st|no|vol|ed|eds|pp?|ch|fig|al|u\.s|u\.k|ph\.d|m\.a|ปี|พ\.ศ|ค\.ศ|ม|ป|จ|อ|ต|ดร|ผศ|รศ|ศ|นพ|พญ|พ\.ร\.บ|สวทช)$/iu;
/** ตัดประโยคแรก (ชื่อเรื่อง) ออกจากส่วนที่เหลือ */
function cutTitle(s) {
  s = s.trim(); for (const m of s.matchAll(/[.?!。](?:["”’*_]*)(?=\s|$)/g)) { const head = s.slice(0, m.index), next = s.slice(m.index + m[0].length).trim(); if (m[0][0] === '.' && ABBR.test(head)) continue; if (head.replace(/[\s*_]/g, '').length < 4) continue; if (next && !/^["“*_[(<\p{Lu}\p{N}ก-ฮเ-ไ]|^(?:https?:|doi|arxiv|biorxiv|medrxiv)/iu.test(next)) continue; return [m[0][0] === '.' ? head : head + m[0][0], next]; }
  return [s, ''];
}
const strip = s => clean(s).replace(/[*_]{1,3}(?=\S)|(?<=\S)[*_]{1,3}/g, m => m.replace(/[*_]/g, '')).replace(/^["“”'‘’\s.,;:]+|["“”'‘’\s,;:]+$/g, '').trim();
const PART = String.raw`(?:(?:van|von|der|den|de|del|della|di|da|dos|du|la|le|el|al|bin|ibn|ter|ten|zu)\s+){0,3}`, FAM = String.raw`${PART}\p{Lu}[\p{L}\p{M}'’\-]*(?:[ ](?:de|van|von|\p{Lu}[\p{L}'’\-]+)){0,2}`, INI = String.raw`\p{Lu}\.(?:[ \-]*\p{Lu}\.)*`;
const ORG = /\b(?:organi[sz]ation|university|department|ministry|institute|association|agency|bank|council|committee|office|society|cent(?:er|re)|foundation|commission|company|corporation|inc|united nations|unesco|unicef|oecd|who)\b/i;
/** นามสกุลของผู้แต่ง (คนไทยในรายการไทย = ชื่อเต็ม) */
export function families(text) {
  const s = strip(text).replace(/\bet al\.?.*$/i, '').replace(/และคณะ.*$/, '').replace(/\(?\b(?:eds?|editors?|บรรณาธิการ)\.?\)?/gi, ''); if (!s) return []; const uniq = L => [...new Set(L.map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean))];
  if (thai(s)) return uniq(s.split(/\s*(?:,|;|\sและ\s|&)\s*|\sและ(?=[ก-ฮเ-ไ])/).map(x => x.replace(/^(?:นาย|นางสาว|นาง|ดร\.|ผศ\.|รศ\.|ศ\.)\s*/g, '').replace(/[.\s]+$/, '')).filter(x => x.length > 2));
  const all = (re, k = 1) => uniq([...s.matchAll(new RegExp(re, 'gu'))].map(x => x[k])), L = s.split(/\s*(?:,|;|&|\band\b)\s*/).filter(Boolean); let m;
  if (ORG.test(s) || (L.length === 1 && s.split(' ').length > 3)) return [s.replace(/[.\s]+$/, '')]; // องค์กร = ชื่อเต็ม
  if (L.length && L.every(x => /^\S.* \p{Lu}{1,4}$/u.test(x.trim()) && !/\./.test(x))) return uniq(L.map(x => x.trim().replace(/ \p{Lu}{1,4}$/u, ''))); // Smith JD
  if (new RegExp(`^${INI}`, 'u').test(s) && (m = all(`(?:^|[,;&]|\\band\\b)\\s*${INI}\\s*(${FAM})`)).length) return m; // J. D. Smith
  if ((m = all(`(${FAM}),\\s*${INI}`)).length) return m; // Smith, J. D.
  if (/^[^,\s]+(?:[ -][^,\s]+)?,\s*\p{Lu}\p{Ll}/u.test(s)) return uniq([L[0], ...L.slice(2).map(x => x.replace(/[.\s]+$/, '').split(' ').at(-1))]); // Smith, John, and Jane Doe
  return uniq(L.map(x => x.replace(/[.\s]+$/, '').split(' ').at(-1)));
}
export const doiOf = s => { const m = /\b10\.\d{4,9}\/[^\s"<>“”]+/.exec(String(s || '').replace(/(10\.\d{4,9}\/)\s+/, '$1')); if (!m) return ''; let d = m[0].replace(/[.,;:*_]+$/, ''); while (/[)\]]$/.test(d) && (d.match(/[)\]]/g) || []).length > (d.match(/[([]/g) || []).length) d = d.slice(0, -1).replace(/[.,;]+$/, ''); return d; };
const VANC = new RegExp(`^(${PART}\\p{Lu}[\\p{L}'’\\-]+(?: \\p{Lu}[\\p{L}'’\\-]+)? \\p{Lu}{1,4}(?:, ?${PART}\\p{Lu}[\\p{L}'’\\-]+(?: \\p{Lu}[\\p{L}'’\\-]+)? \\p{Lu}{1,4})*(?:,? et al)?)[.:] +`, 'u');
export function parseRef(raw) {
  const no = NUM.exec(raw), t = raw.replace(NUM, '').trim(), doi = doiOf(t), url = (/https?:\/\/(?!(?:dx\.)?doi\.org)[^\s<>"“”]+/i.exec(t)?.[0] || '').replace(/[.,;)\]]+$/, ''), arx = /arxiv(?:\.org\/)?[:\s./]*(?:abs\/|pdf\/)?(\d{4}\.\d{4,5}|[a-z-]+\/\d{7})/i.exec(t)?.[1] || '', isbn = (/isbn[\s:-]*(?:1[03][\s:]*)?([\dXx][\dXx -]{8,16}[\dXx])/i.exec(t)?.[1] || '').replace(/[ -]/g, '');
  const s = t.replace(/(?:doi\s*:?\s*)?(?:https?:\/\/(?:dx\.)?doi\.org\/)?\b10\.\d{4,9}\/\s?\S+/gi, ' ').replace(/https?:\/\/\S+/gi, ' ').replace(/\s+/g, ' ').trim(); let who = '', yr = '', title = '', rest = '', style = '';
  const q = /["“]([^"”]{6,400}?)[,.]?["”][,.]?/.exec(s), p = PYEAR.exec(s);
  if (p && p.index > 1 && p.index < 420 && !(q && q.index < p.index)) { style = 'apa'; who = s.slice(0, p.index); yr = p[0]; const r = s.slice(p.index + p[0].length).replace(/^[\s.,:;]+/, ''); if (/^["“]/.test(r) && q) { title = q[1]; rest = r.slice(r.indexOf(q[1]) + q[1].length).replace(/^[,.”"\s]+/, ''); } else [title, rest] = cutTitle(r); }
  else if (q && q.index > 1) { style = 'quote'; who = s.slice(0, q.index); title = q[1]; rest = s.slice(q.index + q[0].length); const y0 = /[.,(]\s*((?:1[5-9]|20|2[45])\d\d)\s*[).]*\s*$/.exec(who); if (y0) { yr = y0[1]; who = who.slice(0, y0.index); } }
  else { style = 'dot'; const vc = VANC.exec(s), [a, r] = vc ? [vc[1], s.slice(vc[0].length)] : cutTitle(s); who = a; const y1 = /^\(?((?:1[5-9]|20|2[45])\d\d)\)?[.,:]?\s+/.exec(r); if (y1) { yr = y1[1]; [title, rest] = cutTitle(r.slice(y1[0].length)); } else [title, rest] = cutTitle(r); if (!title) { title = who; who = ''; } }
  const tail = rest || s, years = [...(yr || tail).matchAll(/(?:^|[^\d])((?:1[5-9]|20|2[45])\d\d)(?!\d)/g)].map(x => x[1]), y = years.length ? +(yr ? years[0] : style === 'dot' ? years[0] : years.at(-1)) : 0;
  const br = /\s*[[(]((?:unpublished |doctoral |master|ph\.?d|วิทยานิพนธ์|ดุษฎีนิพนธ์|ปริญญา|สารนิพนธ์|การค้นคว้าอิสระ)[^\])]*)[\])]/i.exec(`${title} ${rest}`), ed = /\((?:(\d+)(?:st|nd|rd|th)\s+ed\.?|พิมพ์ครั้งที่\s*(\d+)|(?:rev(?:ised)?|second|third|fourth|fifth)[^)]*ed[^)]*)\)/i.exec(s);
  if (style === 'apa' && !rest.replace(/[.\s]/g, '') && /^(?:มหาวิทยาลัย|สำนักพิมพ์|โรงพิมพ์|บริษัท|[\p{Lu}][\p{L}. ]*(?:university|press|publish\w*)\b)|\b(?:university|press|publish\w+)\.?$/iu.test(title) && title.length < 70 && who.length > 25) { rest = title; title = who; who = ''; } // ไม่มีผู้แต่ง: ชื่อเรื่องอยู่หน้าปี
  title = strip(title.replace(/\s*[[(](?:doctoral|master|ph\.?d|วิทยานิพนธ์|ดุษฎีนิพนธ์|ปริญญา|สารนิพนธ์|unpublished|พิมพ์ครั้งที่|\d+(?:st|nd|rd|th) ed)[^\])]*[\])]?.*$/i, '').replace(/\s*\[[^\]]{2,40}\]\s*$/, ''));
  let vol = '', iss = '', first = '', last = '', m; if ((m = /(\d{1,4}),?\s*(?:no\.?|issue|iss\.|ฉบับที่)\s*(\d{1,4})\s*(?:\([^)]*\))?\s*[,:]?\s*(?:pp?\.?|หน้า|น\.)?\s*(e?\d{1,6})?(?:\s*[-–—]\s*(e?\d{1,6}))?/i.exec(tail))) [, vol, iss, first = '', last = ''] = m;
  else if ((m = /(\d{1,4})\s*\(\s*([\w\s./–-]{1,18}?)\s*\)\s*[,:;.]?\s*(?:pp?\.?|หน้า|น\.)?\s*((?:e|s)?\d{1,6})?(?:\s*[-–—]\s*((?:e|s)?\d{1,6}))?/i.exec(tail.replace(/\((?:pp?\.|หน้า)[^)]*\)/gi, ' ')))) [, vol, iss, first = '', last = ''] = m;
  else if ((m = /,\s*(\d{1,4})\s*,\s*(?:article\s*(?:no\.?\s*)?)?(e?\d{3,8})\s*\.?\s*$/i.exec(tail))) [, vol, first] = m;
  else if ((m = /(?:vol(?:ume)?\.?|ปีที่)\s*(\d{1,4})/i.exec(tail))) vol = m[1]; else if ((m = /[;,]\s*(\d{1,4})\s*[,:]\s*(?:pp?\.?\s*)?(e?\d{1,6})\s*[-–—]\s*(e?\d{1,6})/i.exec(tail))) [, vol, first, last] = m;
  if (!iss && (m = /(?:\bno\.?|\bissue|ฉบับที่|iss\.)\s*(\d{1,4})/i.exec(tail))) iss = m[1]; if (!first && (m = /(?:\bpp?\.?|หน้า|น\.)\s*(e?\d{1,6})\s*(?:[-–—]\s*(e?\d{1,6}))?/i.exec(tail))) { first = m[1]; last = m[2] || ''; } if (first && last && /^\d+$/.test(first + last) && last.length < first.length) last = first.slice(0, first.length - last.length) + last; // 436-44 = 436-444
  if (YEAR.test(vol) && vol.length === 4 && !iss) vol = '';
  const kind = br || /วิทยานิพนธ์|ดุษฎีนิพนธ์|dissertation|\bthesis\b/i.test(s) ? 'thesis' : vol || iss || /วารสาร|journal|proceedings/i.test(rest) ? 'journal' : /\b(?:eds?|editors?)\.?\)|^\s*(?:in|ใน)[: ].*(?:\bpp?\.|หน้า|น\.)\s*\d/i.test(rest) ? 'chapter' : url && !/publish|press|สำนักพิมพ์|โรงพิมพ์/i.test(rest) ? 'web' : 'book';
  const box = strip(rest.replace(/^\s*in:?\s+(?=\p{Lu})/iu, '').replace(/\s*\((?:pp?\.|หน้า|น\.)[^)]*\)/gi, '').split(/(?:[,;]\s*|\s)(?:\d{1,4}\s*[(,:]|vol|ปีที่|(?:1[5-9]|20|2[45])\d\d\s*[;,.])/i)[0]).replace(/[.\s]+$/, '');
  return { raw: raw.trim(), no: no ? +(no[1] || no[2] || no[3]) : 0, style, who: strip(who).replace(/[\s.]+$/, x => (/\p{Lu}\.$/u.test(strip(who)) ? '.' : '')), fam: families(who), year: y ? ce(y) : 0, be: y > 2400, nd: !y, title, rest: strip(rest), box, vol, iss, first, last, doi, url, arx, isbn, degree: br?.[1]?.trim() || '', ed: ed ? ed[1] || ed[2] || ed[0].replace(/[()]/g, '') : '', kind, thai: thai(title) };
}

// ---------- การอ้างในเนื้อความ ----------
/** อ้างแล้วไม่มีในรายการ และมีในรายการแต่ไม่ได้อ้าง · ข้อความแบบ [1] เทียบเลข */
export function matchCites(body, refs) {
  const s = String(body || '').replace(/\s+/g, ' ').slice(0, 1500000), nums = new Set(), N = [...s.matchAll(/\[(\d{1,3}(?:\s*[-–,]\s*\d{1,3})*)\]/g)]; for (const m of N) for (const part of m[1].split(',')) { const [a, b] = part.split(/[-–]/).map(Number); for (let i = a; i <= (b || a) && i < a + 60; i++) nums.add(i); }
  const Y = String.raw`((?:1[5-9]|20|2[45])\d\d)[a-zก-ฮ]?`, W = String.raw`(?:${PART}\p{Lu}[\p{L}'’\-]+(?: \p{Lu}[\p{L}'’\-]+){0,4}|[ก-ฮเ-ไ][ก-๙.]*(?: [ก-ฮเ-ไ][ก-๙.]*){0,5})`, hits = new Map(), add = (who, y, at) => { const f = who.replace(/\s*(?:et al\.?|และคณะ).*$/, '').split(/\s*(?:,|&|\band\b|\sและ\s)\s*/)[0].trim(), k = `${norm(f)}|${ce(y)}`; if (norm(f).length > 1 && !hits.has(k)) hits.set(k, { who: f, year: ce(y), text: at.trim() }); };
  for (const g of s.matchAll(/\(([^()]{3,240})\)/g)) for (const p of g[1].split(';')) { const m = new RegExp(`^\\s*(?:e\\.g\\.,?|see(?: also)?|cf\\.|ดู|อ้างถึงใน)?\\s*(.{2,120}?),?\\s+(?:พ\\.ศ\\.\\s*)?${Y}(?:,\\s*(?:pp?\\.|หน้า|น\\.).*)?\\s*$`, 'u').exec(p); if (m && !/\d/.test(m[1]) && /^(?:\p{Lu}|[ก-ฮเ-ไ]|van|von|de)/u.test(m[1].trim())) add(m[1], m[2], `(${p.trim()})`); }
  for (const m of s.matchAll(new RegExp(`(${W}(?:\\s+(?:et al\\.?|และคณะ)|\\s*(?:&|and|และ)\\s*${W})?)\\s*\\(${Y}(?:,[^()]{0,20})?\\)`, 'gu'))) add(thai(m[1]) ? m[1].split(' ').slice(-2).join(' ') : m[1].replace(/^(?:The|In|As|By|And|But|According to|However|While|Since)\s+/, ''), m[2], m[0]);
  if (nums.size >= 2 && nums.size > hits.size) { const have = new Set(refs.map((r, i) => r.no || i + 1)); return { style: 'number', cited: nums.size, missing: [...nums].filter(n => !have.has(n)).sort((a, b) => a - b).map(n => `[${n}]`), unused: refs.map((r, i) => r.no || i + 1).filter(n => !nums.has(n)) }; }
  const key = r => norm(`${r.who} ${r.fam.join(' ')} ${r.fam.length ? '' : r.title}`), used = new Set(), missing = []; for (const h of hits.values()) { const w = norm(h.who), last = w.split(' ').at(-1), at = refs.map((r, i) => [r, i]).filter(([r]) => { const k = ` ${key(r)} `; return thai(h.who) ? k.replace(/ /g, '').includes(w.replace(/ /g, '')) || w.replace(/ /g, '').includes(norm(r.fam[0] || '-').replace(/ /g, '')) : k.includes(` ${w} `) || (w.split(' ').length <= 3 && k.includes(` ${last} `)); }), hit = at.find(([r]) => r.year === h.year); if (hit) { for (const [r, i] of at) if (r.year === h.year) used.add(i); } else missing.push({ ...h, other: [...new Set(at.map(([r]) => r.year).filter(Boolean))] }); }
  return { style: hits.size ? 'name' : '', cited: hits.size, missing, unused: hits.size ? refs.map((r, i) => i).filter(i => !used.has(i)) : [] };
}
