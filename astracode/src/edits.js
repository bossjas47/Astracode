// ตัวอ่านคำตอบ AI ฝั่งเซิร์ฟเวอร์ (Agent เบื้องหลัง): บล็อก path=… / SEARCH-REPLACE / DELETE · ตรรกะเดียวกับ public/code.js (tests/core.test.mjs เทียบผลสองฝั่งให้ตรงกัน)
export const NOT_FILE_LANG = /^(?:bash|sh|shell|zsh|console|cmd|powershell|ps1|diff|patch|text|txt|log|output)$/i;
const FILE_NAME = /^[\w][\w./-]{0,150}\.[A-Za-z0-9]{1,8}$/;
// ---------- แก้ไฟล์แบบ SEARCH/REPLACE (ประหยัด token กว่าส่งทั้งไฟล์) ----------
// บล็อก path=… ที่ข้างในเป็น <<<<<<< SEARCH / ======= / >>>>>>> REPLACE (ได้หลายคู่) → คำนวณเนื้อหาใหม่จากไฟล์ปัจจุบัน
const EDIT_RE = /^<{5,9} SEARCH[ \t]*\n([\s\S]*?)\n?={5,9}[ \t]*\n([\s\S]*?)\n?>{5,9} REPLACE[ \t]*$/gm;
export const isEditBody = t => /^<{5,9} SEARCH[ \t]*$/m.test(t) && /^>{5,9} REPLACE[ \t]*$/m.test(t);
// หาตำแหน่งข้อความเดิม: ตรงตัว → ไม่สนช่องว่างท้ายบรรทัด → ไม่สนการเยื้อง (ต้องพบแบบเดียวเท่านั้น)
export function findBlock(text, search) {
  const tryAt = (norm) => {
    const T = text.split('\n'), S = search.split('\n'), hits = [];
    for (let i = 0; i + S.length <= T.length; i++) if (S.every((l, k) => norm(T[i + k]) === norm(l))) hits.push(i);
    if (hits.length !== 1) return hits.length ? -1 : null;
    const i = hits[0]; let from = 0; for (let k = 0; k < i; k++) from += T[k].length + 1;
    let to = from; for (let k = 0; k < S.length; k++) to += T[i + k].length + (k < S.length - 1 ? 1 : 0); // ไม่รวมขึ้นบรรทัดใหม่หลังบรรทัดสุดท้ายของส่วนที่พบ
    return { from, to };
  };
  const exact = text.indexOf(search);
  if (exact >= 0) return text.indexOf(search, exact + 1) >= 0 ? -1 : { from: exact, to: exact + search.length };
  for (const norm of [l => l.replace(/\s+$/, ''), l => l.trim()]) { const r = tryAt(norm); if (r) return r; }
  return null;
}
// ใช้ทุกคู่ตามลำดับ · คืน { content } หรือ { error } · ใช้ซ้ำได้ (ถ้าข้อความใหม่อยู่ในไฟล์แล้ว ถือว่าใช้แล้ว)
export function applyEdits(cur, body) {
  let out = cur ?? '', n = 0;
  for (const m of body.matchAll(EDIT_RE)) {
    const search = m[1].replace(/\r/g, ''), rep = m[2].replace(/\r/g, '');
    if (!search.trim()) { if (cur == null && n === 0) { out = rep + '\n'; n++; continue; } return { error: 'ส่วน SEARCH ว่างเปล่า (ใช้ได้เฉพาะสร้างไฟล์ใหม่)' }; }
    if (cur == null) return { error: 'ไฟล์นี้ยังไม่มี แต่ใช้ SEARCH/REPLACE (ไฟล์ใหม่ให้ส่งทั้งไฟล์)' };
    const at = findBlock(out, search);
    if (at && at !== -1) { out = out.slice(0, at.from) + rep + out.slice(at.to); n++; continue; }
    if (rep.trim() && out.includes(rep.trim())) continue; // ใช้ไปแล้ว
    return { error: at === -1 ? `ข้อความใน SEARCH ซ้ำหลายที่ในไฟล์ (ระบุบรรทัดรอบข้างให้ชัดขึ้น): ${search.split('\n')[0].slice(0, 80)}` : `ไม่พบข้อความใน SEARCH ในไฟล์นี้ (ต้องตรงกับไฟล์ปัจจุบัน): ${search.split('\n')[0].slice(0, 80)}` };
  }
  return { content: out.replace(/\n?$/, '\n') };
}
// ตรวจก่อนเขียนทับ (เฉพาะที่ตัดสินได้แน่: JSON และไฟล์หดผิดปกติ) · ฝั่งเซิร์ฟเวอร์รัน eval ไม่ได้จึงไม่ตรวจ syntax JS
export function problemOf(path, next, cur) {
  if (/\.json$/i.test(path)) { try { JSON.parse(next); } catch (e) { return `JSON ไม่ถูกต้อง: ${e.message}`; } }
  if (cur && cur.length > 2000 && next.length < cur.length * 0.5 && !/\.(?:md|txt|csv|log)$/i.test(path)) return `ไฟล์หดลงเหลือ ${Math.round(next.length / cur.length * 100)}% ของเดิม (${cur.length} → ${next.length} ตัวอักษร) น่าจะตัดเนื้อหาหาย`;
  return '';
}
/** บล็อกโค้ดทีละบล็อก [ทั้งบล็อก, หัว, เนื้อ] · บล็อกที่มี path= ปิดที่บรรทัดซึ่งมีแต่ ``` และนับบล็อกซ้อน (README มีตัวอย่างคำสั่ง) ไม่งั้นไฟล์ขาดครึ่งตั้งแต่ ``` ตัวแรกในเนื้อ */
function* fileFences(text) {
  const open = /```([^\n`]*)\n/g; let m;
  while ((m = open.exec(text))) {
    const from = open.lastIndex; let end = -1, stop = -1;
    if (/\bpath=/.test(m[1])) { const line = /^[ \t]*```([^\n`]*)$/gm; line.lastIndex = from; for (let x, deep = 0; (x = line.exec(text));) { if (/\bpath=/.test(x[1])) { end = stop = x.index; break; } if (x[1].trim()) deep++; else if (deep) deep--; else { end = x.index; stop = line.lastIndex; break; } } }
    if (stop < 0) { end = text.indexOf('```', from); if (end < 0) return; stop = end + 3; }
    yield Object.assign([text.slice(m.index, stop), m[1], text.slice(from, end).replace(/\n$/, '')], { index: m.index }); open.lastIndex = stop;
  }
}
// ไฟล์ที่ AI ต้องการเขียน/ลบจากคำตอบ (getFile(path) = เนื้อหาปัจจุบันหรือ null)
export function changesOf(text, getFile) {
  const map = new Map(); text = String(text || ''); let last = 0;
  for (const m of fileFences(text)) {
    const info = m[1].trim(), before = text.slice(last, m.index); last = m.index + m[0].length;
    let path = info.match(/\bpath=([^\s`]+)/)?.[1];
    if (!path) {
      const [lang, ...rest] = info.split(/\s+/);
      if (NOT_FILE_LANG.test(lang)) continue;
      path = rest.map(x => x.replace(/^(?:file|filename|title|name)=["']?|["']$/g, '')).find(x => FILE_NAME.test(x));
      if (!path) {
        const line = before.split('\n').map(x => x.trim()).filter(Boolean).at(-1) || '';
        const f = line.length < 160 && line.match(/^(?:#{1,6}\s*|\*{1,2}|(?:file|ไฟล์)\s*[:：]?\s*)?[`*]*([\w][\w./-]{0,150}\.[A-Za-z0-9]{1,8})[`*]*(?=$|[\s:：(（\-–—])/i);
        if (f && FILE_NAME.test(f[1]) && !/^https?:/i.test(f[1])) path = f[1];
      }
    }
    const body = m[2].replace(/`\u2064/g, '`'); // ``` ในไฟล์ที่ถูกคั่นไว้ตอนส่ง (codetools.js hide)
    if (path && isEditBody(body)) {
      const prev = map.get(path), cur = prev && !prev.error ? prev.content : getFile(path), r = applyEdits(cur, body);
      map.set(path, r.error ? { path, error: r.error, edit: true } : { path, content: r.content, edit: true });
    } else if (path) map.set(path, { path, content: body.replace(/\n?$/, '\n') });
  }
  for (const m of text.matchAll(/^DELETE path=(\S+)/gm)) map.set(m[1], { path: m[1], del: true });
  return [...map.values()];
}

// ตรวจวงเล็บ/ปีกกา/วงเล็บเหลี่ยมและเครื่องหมายคำพูดของ JS/CSS ว่าปิดครบและจับคู่ถูก (ไม่ใช้ eval จึงไม่ใช่ตัว parse จริง · เป็น "คำเตือน" ไม่บล็อกการเขียนไฟล์)
// เตือนผิด = AI เสียทั้งรอบไปแก้โค้ดที่ถูกอยู่แล้ว จึงเงียบเมื่อไม่แน่ใจ: ไฟล์ที่มี JSX ตรวจเฉพาะปีกกา เพราะข้อความในแท็กมี ' " ( ) ได้ตามใจ (<p>Don't worry :)</p>)
const REGEX_WORD = /^(?:return|typeof|case|in|of|delete|void|throw|else|do|new|instanceof|yield|await)$/;
export function syntaxWarning(path, text) {
  const css = /\.css$/i.test(path); if (!css && !/\.(?:js|mjs|cjs|jsx|ts|tsx)$/i.test(path)) return '';
  return scanPairs(String(text ?? ''), { css, jsx: /\.[jt]sx$/i.test(path), ts: /\.ts$/i.test(path) });
}
// HTML: ตรวจโค้ดใน <script> ที่เขียนในหน้า (ไม่รวม src= , JSON, importmap, shader) · เลขบรรทัดเป็นของไฟล์ HTML
export function htmlWarning(html) {
  const t = String(html ?? '');
  for (const m of t.matchAll(/<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)(<\/script\s*>|$)/gi)) {
    if (m[2] === undefined || /\bsrc\s*=/i.test(m[1])) continue;
    const line = t.slice(0, m.index + m[0].indexOf('>') + 1).split('\n').length, type = (m[1].match(/\btype\s*=\s*["']?([^"'\s>]+)/i)?.[1] || '').toLowerCase();
    if (!m[3]) return `<script> ที่บรรทัด ${line} ไม่ถูกปิด`;
    if (type && !/^(?:module|text\/(?:javascript|babel|jsx)|application\/javascript)$/.test(type)) continue;
    const bad = scanPairs(m[2], { jsx: /babel|jsx/.test(type), line }); if (bad) return bad;
  }
  return '';
}
export const codeWarning = (path, text) => /\.html?$/i.test(path) ? htmlWarning(text) : syntaxWarning(path, text);
function scanPairs(text, { css = false, jsx = false, ts = false, line = 1 }) {
  const pairs = { ')': '(', ']': '[', '}': '{' }, stack = [], word = /[\w$\u00aa-\uffff]+/y, line0 = line;
  let i = 0, prev = ''; // prev = สิ่งก่อนหน้า: คำ · เครื่องหมาย · 'a' = ค่า (ข้อความ วงเล็บปิด ตัวเลข)
  if (text.startsWith('#!')) { i = text.indexOf('\n'); if (i < 0) return ''; }
  const regexOk = () => prev === '' || prev === '=>' || /^[(,=:[!&|?{;+\-*%~^]$/.test(prev) || REGEX_WORD.test(prev);
  // เนื้อใน `…` จนเจอ ` ปิด หรือ ${ ซึ่งเป็นโค้ดจนกว่า } ของมันจะปิด แล้วกลับมาอ่านต่อ (ซ้อนกันกี่ชั้นก็ได้ เช่น `<ul>${a.map(x => `<li>${x}</li>`)}</ul>`)
  const template = from => {
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === '\\') { if (text[i + 1] === '\n') line++; i++; } else if (c === '\n') line++;
      else if (c === '`') { i++; prev = 'a'; return ''; }
      else if (c === '$' && text[i + 1] === '{') { stack.push({ c: '${', line, from }); i += 2; prev = '{'; return ''; }
    }
    return `เครื่องหมายคำพูด \` ที่บรรทัด ${from} ไม่ปิด`;
  };
  while (i < text.length) {
    const c = text[i], n = text[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (css && c === '\\') { i += 2; continue; }
    if (c === '/' && n === '*') { const e = text.indexOf('*/', i + 2); if (e < 0) return `คอมเมนต์ /* ที่บรรทัด ${line} ไม่ปิด`; line += (text.slice(i, e).match(/\n/g) || []).length; i = e + 2; continue; }
    if (!css && c === '/' && n === '/' && !(jsx && text[i - 1] === ':')) { while (i < text.length && text[i] !== '\n') i++; continue; }
    if (!css && c === '`') { i++; const bad = template(line); if (bad) return bad; continue; }
    if (c === '"' || c === "'") {
      if (jsx && /[\w$)}\]]/.test(text[i - 1] || '') && !REGEX_WORD.test(prev)) { i++; continue; } // Don't · {name}'s · 5" = ข้อความในแท็ก ไม่ใช่ตัวเปิดข้อความ
      let j = i + 1, nl = 0; const attr = jsx && text[i - 1] === '='; // ค่าใน attribute ของ JSX ขึ้นบรรทัดใหม่ได้
      while (j < text.length && text[j] !== c && (text[j] !== '\n' || attr)) { if (text[j] === '\\' && !attr) { j++; if (text[j] === '\n') nl++; } else if (text[j] === '\n') nl++; j++; }
      if (text[j] !== c) { if (jsx) { i++; continue; } return `เครื่องหมายคำพูด ${c} ที่บรรทัด ${line} ไม่ปิด${j < text.length ? 'ในบรรทัดเดียวกัน' : ''}`; }
      line += nl; i = j + 1; prev = 'a'; continue;
    }
    if (css && c === '(' && /url$/i.test(text.slice(Math.max(0, i - 3), i)) && !/^\s*["']/.test(text.slice(i + 1, i + 20))) { const e = text.indexOf(')', i); if (e > 0) { line += (text.slice(i, e).match(/\n/g) || []).length; i = e + 1; continue; } } // url(data:…) ไม่มีเครื่องหมายคำพูดครอบ
    if (!css && c === '/' && regexOk()) { let j = i + 1, cls = false; while (j < text.length && text[j] !== '\n' && (text[j] !== '/' || cls)) { if (text[j] === '\\') j++; else if (text[j] === '[') cls = true; else if (text[j] === ']') cls = false; j++; } if (text[j] === '/') { i = j + 1; prev = 'a'; continue; } }
    word.lastIndex = i; const w = word.exec(text)?.[0];
    if (w) { prev = text[i - 1] === '.' ? 'a' : w; i += w.length; continue; }
    if (!css && !jsx && !ts && c === '<' && /[A-Za-z_$>]/.test(n || '') && (prev === 'default' || (prev !== '{' && regexOk()))) return scanPairs(text, { jsx: true, line: line0 }); // .js ที่เขียน JSX: เริ่มใหม่แบบผ่อน
    let head = false; // ) ของ if (…) ตามด้วย regex ได้: if (x) /'/.test(y)
    if (c === '{' || (!jsx && (c === '(' || c === '['))) stack.push({ c, line, head: c === '(' && /^(?:if|while|for|with)$/.test(prev) });
    else if (c === '}' || (!jsx && c in pairs)) {
      const t = stack.pop();
      if (c === '}' && t?.c === '${') { i++; const bad = template(t.from); if (bad) return bad; continue; }
      if (!t || t.c !== pairs[c]) return `'${c}' ที่บรรทัด ${line} ไม่มีตัวเปิดที่ตรงกัน${t ? ` (ตัวเปิดล่าสุดคือ '${t.c}' ที่บรรทัด ${t.line})` : ''}`;
      head = t.head;
    }
    if ((c === '+' || c === '-') && n === c) { i += 2; continue; } // i++ / 2: ยังเป็นค่าเดิม ไม่ใช่ตัวเปิด regex
    if (!/\s/.test(c)) prev = c === '>' && text[i - 1] === '=' ? '=>' : c === ']' || (c === ')' && !head) ? 'a' : c === ')' ? ';' : c;
    i++;
  }
  const t = stack.at(-1); return t ? `'${t.c}' ที่บรรทัด ${t.line} ไม่ถูกปิด` : '';
}
// ---------- หน้าเว็บที่ทำให้ลูกค้า ----------
const EMO = /(?:\p{Extended_Pictographic}\uFE0F|\p{Emoji_Presentation})(?:\p{Emoji_Modifier}|\uFE0F|\u200D\p{Extended_Pictographic})*/gu;
/** อิโมจิในโค้ดของหน้า ไม่นับคอมเมนต์ (คู่กับ KDK.emoji ใน public/designkit.js) → { v, times, line } หรือ null */
export function emojiIn(text) {
  const s = String(text || '').replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/&#(?:x([\da-f]{4,6})|(\d{4,7}));/gi, (m, h, d) => { const n = h ? parseInt(h, 16) : +d; return n > 0x2000 && n < 0x110000 ? String.fromCodePoint(n) : m; }), all = [...s.matchAll(EMO)]; if (!all.length) return null;
  return { v: [...new Set(all.map(m => m[0]))].slice(0, 8).join(' '), times: all.length, line: s.slice(0, all[0].index).split('\n').length };
}
/** ผู้ใช้พูดถึงหรือพิมพ์อิโมจิมาเอง = ใช้อิโมจิได้ · สั่งว่าไม่เอาอิโมจิ = ไม่ใช้ (คู่กับ KDK.wantsEmoji ใน public/designkit.js) */
const EMO_ASK = /อิโมจิ|อีโมจิ|อิโมติคอน|สติกเกอร์|emoji|emoticon|sticker/i, EMO_NOT = /(?:(?:ไม่|ห้าม|งด|เลี่ยง|เลิก|อย่า(?!ลืม))(?:\s|ต้อง|ให้|ควร|เอา|ใช้|ใส่|มี|อยาก|ได้|การ|แบบ|พวก|ตัว|เป็น|สัก)*|(?:\bno|\bnot|n't|\bnever|\bwithout|\bavoid|\bremove|\breplace|\binstead of)\b[^.\n]{0,24})(?:อิโมจิ|อีโมจิ|อิโมติคอน|สติกเกอร์|emoji|emoticon|sticker)|(?:อิโมจิ|อีโมจิ|อิโมติคอน|สติกเกอร์|emojis?|emoticons?|stickers?)[^.\n]{0,16}(?:ออก|ทิ้ง|เป็น\s*(?:ไอคอน|icon))/i;
export const wantsEmoji = texts => !texts.some(t => EMO_NOT.test(String(t || ''))) && texts.some(t => EMO_ASK.test(String(t || '')) || emojiIn(t));
export const NO_EMOJI = e => `The page uses emoji (${e.v}, ${e.times} in all, from line ${e.line}). Pages made here use drawn icons only: replace every one with a small inline SVG icon from one set, with the same stroke width and currentColor, also in scripts and CSS content.`;
/** ของพื้นฐานหลังหน้าที่โมเดลลืมบ่อย เติมให้เองโดยไม่เรียก AI: ภาษาของหน้า charset viewport (เอาการล็อกซูมออก เว้นหน้าเกมที่มี canvas) และชื่อหน้า · ชิ้นส่วนที่ไม่มี <html> กับ <head> ไม่แตะ */
export function finishPage(html, title = '') {
  if (!/<html[\s>]/i.test(html) || !/<head[\s>]/i.test(html)) return html; let h = html; const inHead = t => { h = h.replace(/<head[^>]*>/i, m => m + '\n' + t); };
  if (!/<html\b[^>]*\blang\s*=/i.test(h)) { const t = h.replace(/<(script|style)\b[\s\S]*?<\/\1>|<[^>]*>/gi, ' '), th = (t.match(/[\u0E00-\u0E7F]/g) || []).length, en = (t.match(/[A-Za-z]/g) || []).length, l = th > 7 && th > en * .3 ? 'th' : en > 40 && en > (t.match(/[^\x00-\x7F]/g) || []).length * 3 ? 'en' : ''; if (l) h = h.replace(/<html\b/i, `<html lang="${l}"`); }
  if (!/<title[\s>]/i.test(h) && title) inHead(`<title>${title.replace(/[<>&]/g, '')}</title>`);
  const vp = /<meta\b[^>]*\bname\s*=\s*["']?viewport["']?[^>]*>/i.exec(h); if (!vp) inHead('<meta name="viewport" content="width=device-width, initial-scale=1">');
  else if (!/<canvas[\s>]/i.test(h)) { const now = vp[0].replace(/[,;]?\s*(?:user-scalable\s*=\s*(?:no|0)|maximum-scale\s*=\s*[\d.]+|minimum-scale\s*=\s*[\d.]+)/gi, '').replace(/(content\s*=\s*["'])[,;\s]+/i, '$1'); if (now !== vp[0]) h = h.replace(vp[0], () => now); }
  if (!/<meta\b[^>]*\bcharset\b/i.test(h)) inHead('<meta charset="utf-8">'); return h;
}
