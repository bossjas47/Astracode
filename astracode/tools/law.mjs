// สร้างคลังกฎหมายไทยของเครื่องมือ thai_law (src/thailaw.js) → public/law/
//   node tools/law.mjs <โฟลเดอร์ .jsonl ของ ocs-krisdika> <laws.jsonl ของประมวลกฎหมายฉบับรวมแก้ไข> <วันที่ของชุดหลัง YYYY-MM-DD>
// ที่มา: open-law-data-thailand/ocs-krisdika (CC BY 4.0) และ Dhamanoon/thai-code-of-law_dataset (ตัวบทไม่มีลิขสิทธิ์ตาม พ.ร.บ.ลิขสิทธิ์ มาตรา 7 · โครงสร้าง CC BY 4.0) ต้นทางเดียวกันคือสำนักงานคณะกรรมการกฤษฎีกา
// ได้ index.json (รายชื่อฉบับ) · p<n>.bin (ตัวบท gzip) · w<n>.bin (คำ → มาตรา gzip)
import { readFileSync, readdirSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { coreName, gazette, shardOf, SHARDS, wordsOf } from '../src/thailaw.js';

const [dir, codes, codesDate = '2026-10-16', baseDate = '2025-11-27'] = process.argv.slice(2), OUT = new URL('../public/law/', import.meta.url).pathname;
const D = '๐๑๒๓๔๕๖๗๘๙', ar = s => String(s).replace(/[๐-๙]/g, c => D.indexOf(c)), tidy = s => String(s || '').replace(/[\u2002\u00a0\u200b\t ]+/g, ' ').replace(/ *\n */g, '\n').trim();
const HEAD = /^(มาตรา|ข้อ|บทที่)\s*([๐-๙0-9]+(?:\s*\/\s*[๐-๙0-9]+)?)(\s*(?:ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ|เอกาทศ|ทวาทศ|เตรส|จตุทศ|ปัณรส|โสฬส)(?=[\s/]|$)(?:\s*\/\s*[๐-๙0-9]+)?)?/;
const LV = { 5: 0, 6: 1, 7: 2, 8: 3, 9: 4, 12: 5, 13: 1 }, thDate = s => { const m = /(\d{1,2}) (\S+) (\d{4})/.exec(ar(s)), M = 'มกราคม กุมภาพันธ์ มีนาคม เมษายน พฤษภาคม มิถุนายน กรกฎาคม สิงหาคม กันยายน ตุลาคม พฤศจิกายน ธันวาคม'.split(' '); return m ? `${m[3] - 543}-${String(M.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };

const by = new Map(); for (const f of readdirSync(dir).filter(f => f.endsWith('.jsonl')).sort()) for (const l of readFileSync(`${dir}/${f}`, 'utf8').split('\n')) if (l) { const d = JSON.parse(l), k = d.law_code; if (!by.has(k)) by.set(k, []); by.get(k).push(d); }
const len = d => d.sections.reduce((n, s) => n + (s.sectionTypeId === 4 || s.sectionTypeId === 10 ? (s.content || '').length : 0), 0), ver = d => +d.timeline_code.split('-').pop() || 0;
const laws = [], done = new Set(), norm = t => ar(t).replace(/พุทธศักราช|พ\.\s*ศ\.?/g, '').replace(/\s+/g, '');

// ประมวลกฎหมายและกฎหมายศาล: ฉบับรวมแก้ไขที่ใหม่กว่า
const C = new Map(); for (const l of readFileSync(codes, 'utf8').split('\n')) if (l) { const x = JSON.parse(l); if (/จัดตั้งศาลจังหวัด/.test(x.law)) continue; if (!C.has(x.law)) C.set(x.law, []); C.get(x.law).push(x); }
for (const [title, xs] of C) {
  if (xs.every(x => x.status === 'ยกเลิกแล้ว')) continue;
  laws.push({ t: title, k: /^ประมวล/.test(title) ? 'C' : 'A', d: thDate(xs[0].date), u: xs[0].url.split('/').pop(), as: codesDate, s: xs.map(x => ({ n: x.section, x: tidy(x.text), p: x.path.split(' > ').slice(1).join(' › '), ...(x.status === 'ยกเลิกแล้ว' && { off: 1 }) })) }); done.add(norm(title));
}
const KIND = { '10': 'K', '1A': 'O', '1B': 'A', '1C': 'E', '1D': 'C', '2A': 'D', '2B': 'M' };
for (const [code, vs] of by) {
  const k = KIND[code.split('-')[1]]; if (!k) continue; vs.sort((a, b) => ver(a) - ver(b));
  const cnt = {}; for (const d of vs) cnt[d.title] = (cnt[d.title] || 0) + 1; const base = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0]; // ชื่อที่ซ้ำมากที่สุด = ฉบับรวมแก้ไข ที่เหลือคือฉบับแก้ไขแต่ละครั้ง
  const main = vs.filter(d => cnt[base] > 1 ? d.title === base : !/แก้ไขเพิ่มเติม|ให้ใช้บทบัญญัติ|ให้ใช้ประมวล/.test(d.title)), pick = main.filter(d => len(d) > 0).at(-1) || vs.filter(d => len(d) > 0).at(-1), title = tidy((main.at(-1) || vs.at(-1)).title); if (done.has(norm(title))) continue; done.add(norm(title));
  const off = /\(ยกเลิก\)|\(หมดอายุ|\(สิ้นผล/.test(title); if (off || !pick) { laws.push({ t: title, k, d: vs[0].publish_date, u: vs.at(-1).reference_url.split('/').pop(), s: [], ...(off && { off: 1 }) }); continue; }
  const after = vs.filter(d => ver(d) > ver(pick) && len(d) > 0 && d.title !== pick.title).map(d => [tidy(d.title), d.publish_date]), s = [], path = []; let of = '', heads = 0, cur = null;
  for (const x of pick.sections) {
    const t = x.sectionTypeId, c = tidy(x.content); if (!c) continue;
    if (t === 1) { if (x.contentNo > 1) continue; heads++; if (heads > 1) of = c.replace(/^\*/, '').replace(/\s*ลงวันที่.*$/, '').slice(0, 160); cur = null; continue; }
    if (LV[t] != null) { if (!of) { path.length = LV[t]; path[LV[t]] = c.slice(0, 120); } cur = null; continue; }
    if (t !== 4 && t !== 10) { if (t === 15 || t === 14 || t === 19) cur = null; continue; }
    const m = x.contentNo === 1 && HEAD.exec(c); if (!m) { if (cur) cur.x += ' ' + c; continue; }
    if (of && t === 10 && !/^ข้อ/.test(c)) continue; const n = ar(m[2]).replace(/\s/g, '') + (m[3] ? ' ' + ar(m[3]).trim().replace(/\s+/g, ' ') : ''); cur = { n, x: c, p: of ? '' : path.filter(Boolean).join(' › '), ...(of && { of }) }; s.push(cur);
  }
  for (const x of s) { x.x = x.x.replace(/ (?=\([๐-๙]{1,3}\) (?!\(|หรือ|และ|ของ|ต้อง|แห่ง|วรรค)\S{5,})/g, '\n'); if (/^\S+\s*\S+\s*\(ยกเลิก\)$/.test(x.x)) x.off = 1; }
  laws.push({ t: title, k, d: pick.publish_date, u: pick.reference_url.split('/').pop(), as: baseDate, s, ...(after.length && { after: after.slice(-6) }) });
}
// กฎหมายหลักมาก่อน เพื่อให้ฉบับที่ถามบ่อยอยู่ก้อนเดียวกัน
const RANK = { C: 0, K: 1, O: 2, A: 3, E: 4, D: 5, M: 6 }; laws.sort((a, b) => RANK[a.k] - RANK[b.k] || b.s.length - a.s.length);
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const index = [], post = Array.from({ length: SHARDS }, () => new Map()), lens = []; let pack = [], size = 0, no = 0, gid = 0, total = 0;
const flush = () => { if (!pack.length) return; const b = gzipSync(JSON.stringify(pack), { level: 9 }); writeFileSync(`${OUT}p${no++}.bin`, b); total += b.length; pack = []; size = 0; };
for (const L of laws) {
  const body = L.s.map(x => [x.n, x.x, x.p || 0, x.of || 0, x.off || 0]), bytes = body.reduce((n, x) => n + x[1].length, 0);
  if (size && size + bytes > 420000) flush(); // หนึ่งก้อน = ไม่เกินราว 420,000 ตัวอักษร
  index.push([L.t, L.k, L.d || '', L.u, body.length ? no : -1, pack.length, gid, body.length, L.as || '', L.off || 0, L.after || 0]);
  if (!body.length) continue; pack.push(body); size += bytes;
  for (const x of L.s) { if (!x.of && !x.off) for (const w of new Set(wordsOf(`${x.x} ${x.p || ''}`))) { const M = post[shardOf(w)]; if (!M.has(w)) M.set(w, []); M.get(w).push(gid); } lens.push(Math.min(255, Math.ceil(x.x.length / 20))); gid++; }
}
flush();
let words = 0, wsize = 0; const df = gid * 0.12;
post.forEach((M, i) => { const o = {}; for (const [w, l] of [...M].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { if (l.length > df) continue; let p = 0; o[w] = l.map(g => { const d = g - p; p = g; return d; }); words++; } const b = gzipSync(JSON.stringify(o), { level: 9 }); wsize += b.length; writeFileSync(`${OUT}w${i}.bin`, b); });
writeFileSync(`${OUT}index.json`, JSON.stringify({ made: codesDate, n: gid, laws: index }));
writeFileSync(`${OUT}len.bin`, gzipSync(Buffer.from(lens), { level: 9 }));
// กฎหมายที่ประกาศหลังวันที่ของคลัง: จากราชกิจจานุเบกษา (open-law-data-thailand/soc-ratchakitcha · CC BY 4.0) · บนเซิร์ฟเวอร์ เรื่องใหม่กว่านี้เติมเองทุกวันจาก src/thailaw.js
const news = await gazette('2025-10'); // inc = ตัวบทในคลังรวมฉบับนี้แล้ว (มีชื่อฉบับแก้ไขอยู่ท้ายตัวบท)
for (const a of news.acts) { const c = coreName(a.t), no = /ฉบับที่ (\d+)/.exec(a.t)?.[1]; if (no && laws.some(l => coreName(l.t) === c && l.s.some(x => x.of && ar(x.of).includes(`ฉบับที่ ${no})`)))) a.inc = 1; }
 writeFileSync(`${OUT}new.json`, JSON.stringify(news)); console.log('ฉบับที่ประกาศหลังคลัง', news.acts.length, news.acts.map(a => `${a.d} ${a.t.slice(0, 70)} (${a.s.length})`));
console.log({ laws: laws.length, withText: laws.filter(l => l.s.length).length, sections: gid, packs: no, textMB: total / 1e6, words, wordMB: wsize / 1e6, late: laws.filter(l => l.after).length });
