// ข้อความไทยทุกก้อนที่โค้ดหน้าเว็บเอาไปแสดงได้: อ่าน string และ template literal จากไฟล์ .js/.html แล้วตัดตามแท็ก · ค่าที่แทรก (${...} หรือ + x) = \u0001 · ใช้โดย english.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
const DIR = new URL('../public/', import.meta.url);

function literals(src) { // → [{ text, line, pre, th }] · pre = โค้ดก่อนหน้า · th = อยู่ในครึ่งไทยของ L4(ไทย, อังกฤษ) ซึ่งหน้าอังกฤษไม่ใช้
  const out = [], n = src.length; let i = 0, line = 1;
  const adv = k => { for (let j = 0; j < k; j++) if (src[i + j] === '\n') line++; i += k; };
  const half = pre => /(?:^|[^\w$.])(?:L4|T|L|P|tt|say)\(\s*$/.test(pre);
  const add = (text, l0, pre, th) => out.push({ text: (/\+\s*$/.test(pre) ? '\u0001' : '') + text + (/^\s*\+(?!\+)/.test(src.slice(i, i + 12)) ? '\u0001' : ''), line: l0, pre, th });
  function quoted(c, th) {
    const l0 = line, pre = src.slice(Math.max(0, i - 60), i); let s = ''; adv(1);
    while (i < n && src[i] !== c) {
      if (src[i] !== '\\') { s += src[i]; adv(1); continue; }
      const e = src[i + 1]; s += e === 'n' ? '\n' : e === 'u' ? String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16)) : e; adv(e === 'u' ? 6 : 2);
    }
    adv(1); add(s, l0, pre, th || half(pre));
  }
  function template(th) {
    const l0 = line, pre = src.slice(Math.max(0, i - 60), i), mine = th || half(pre); let s = ''; adv(1);
    while (i < n && src[i] !== '`') {
      if (src[i] === '\\') { s += src[i + 1] === 'n' ? '\n' : src[i + 1]; adv(2); }
      else if (src[i] === '$' && src[i + 1] === '{') { adv(2); const icon = /^\s*(?:ic|icon|faceMini|star)\(/.test(src.slice(i, i + 14)); code(true, mine); adv(1); s += icon ? '\u0002' : '\u0001'; }
      else { s += src[i]; adv(1); }
    }
    adv(1); add(s, l0, pre, mine);
  }
  function regex() { // ข้าม /.../ ทั้งก้อน (ในนั้นอาจมีเครื่องหมายคำพูด)
    let k = i + 1, cls = false;
    for (; k < n && src[k] !== '\n'; k++) { if (src[k] === '\\') k++; else if (src[k] === '[') cls = true; else if (src[k] === ']') cls = false; else if (src[k] === '/' && !cls) break; }
    if (src[k] !== '/') return false; adv(k + 1 - i); while (/[a-z]/.test(src[i])) adv(1); return true;
  }
  function code(inner, th) {
    let depth = 0, last = '';
    while (i < n) {
      const c = src[i], d = src[i + 1];
      if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') adv(1); continue; }
      if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); adv((e < 0 ? n : e + 2) - i); continue; }
      if (c === '/' && /[=(,:;!&|?{}\[+\-*%~^<>\n]|^$|return/.test(last) && regex()) { last = 'x'; continue; }
      if (c === "'" || c === '"') { quoted(c, th); last = 'x'; continue; }
      if (c === '`') { template(th); last = 'x'; continue; }
      if (c === '{') depth++; if (c === '}') { if (inner && !depth) return; depth--; }
      if (/[A-Za-z_$]/.test(c)) { let w = ''; while (i < n && /[\w$]/.test(src[i])) { w += src[i]; adv(1); } last = /^(return|typeof|case|in|of|new|delete|void|throw)$/.test(w) ? 'return' : 'x'; continue; }
      if (!/\s/.test(c)) last = c; adv(1);
    }
  }
  code(false, false); return out;
}
// ข้อความระหว่างแท็ก + ค่าของสี่ attribute ที่ตัวแปลดูแล
function pieces(html) {
  const o = [...html.matchAll(/(?:placeholder|aria-label|title|alt)="([^"]*)"/g)].map(m => m[1]);
  o.push(...html.replace(/<(?:[^<>"']|"[^"]*"|'[^']*')*>/g, '\u0002').split('\u0002'));
  return o.map(q => q.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim()).filter(q => /[ก-๛]/.test(q));
}
export function pageTexts() { // → [{ s, at }]
  const all = [];
  for (const f of readdirSync(DIR).filter(f => /\.(js|html)$/.test(f) && !/^(i18n|admin)/.test(f))) { // หลังบ้านเป็นไทยอย่างเดียว
    const src = readFileSync(new URL(f, DIR), 'utf8');
    const L = f.endsWith('.html') ? [{ text: src.replace(/<!--[^]*?-->|<script[^]*?<\/script>|<style[^]*?<\/style>/g, ''), line: 1, pre: '' }] : literals(src);
    for (const { text, line, pre, th } of L) if (!th && !(f === 'cmdk.js' && /\bk: $/.test(pre))) for (const s of pieces(text)) if (!/=>|\bimport |curl /.test(s)) all.push({ s, at: f + ':' + line }); // k: = คำค้นที่ไม่แสดง
  }
  return all;
}
