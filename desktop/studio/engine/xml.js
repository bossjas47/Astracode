// XML ขนาดเล็กสำหรับไฟล์ FCP7 XML (xmeml) ที่ Premiere ส่งออก: แปลงเป็นต้นไม้ {name, attrs, kids} แล้วเขียนกลับ
// ไม่พึ่งไลบรารี: ใช้โค้ดเดียวกันทั้งใน panel ของ Premiere (CEP) และเทสต์บน Node
'use strict';

const last = a => a[a.length - 1];
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unesc = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (Object.prototype.hasOwnProperty.call(ENT, e) ? ENT[e] : m));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escA = s => esc(s).replace(/"/g, '&quot;');

function parse(src) {
  const s = String(src), root = { name: '#root', attrs: {}, kids: [] }, stack = [root];
  let i = 0, head = '';
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    const text = s.slice(i, lt < 0 ? s.length : lt);
    if (text.trim()) last(stack).kids.push(unesc(text));
    if (lt < 0) break;
    if (s.startsWith('<?', lt)) { const e = s.indexOf('?>', lt); if (stack.length === 1) head += s.slice(lt, e + 2) + '\n'; i = e + 2; continue; }
    if (s.startsWith('<!--', lt)) { i = s.indexOf('-->', lt) + 3; continue; }
    if (s.startsWith('<![CDATA[', lt)) { const e = s.indexOf(']]>', lt); last(stack).kids.push(s.slice(lt + 9, e)); i = e + 3; continue; }
    if (s.startsWith('<!', lt)) { const e = s.indexOf('>', lt); if (stack.length === 1) head += s.slice(lt, e + 1) + '\n'; i = e + 1; continue; }
    const gt = s.indexOf('>', lt); if (gt < 0) throw new Error('XML ไม่สมบูรณ์');
    if (s[lt + 1] === '/') { const nm = s.slice(lt + 2, gt).trim(); const top = stack.pop(); if (!top || top.name !== nm) throw new Error(`XML ปิดแท็กไม่ตรง: ${nm}`); i = gt + 1; continue; }
    let body = s.slice(lt + 1, gt); const self = body.endsWith('/'); if (self) body = body.slice(0, -1);
    const m = body.match(/^\s*([^\s/>]+)/), el = { name: m[1], attrs: {}, kids: [] };
    const re = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g, rest = body.slice(m[0].length); let a;
    while ((a = re.exec(rest))) el.attrs[a[1]] = unesc(a[3] !== undefined ? a[3] : a[4]);
    last(stack).kids.push(el); if (!self) stack.push(el);
    i = gt + 1;
  }
  if (stack.length !== 1) throw new Error('XML ไม่สมบูรณ์ (แท็กไม่ปิด)');
  root.head = head;
  return root;
}

function write(root) {
  const out = [root.head || '<?xml version="1.0" encoding="UTF-8"?>\n'];
  const w = (n, d) => {
    if (typeof n === 'string') { out.push(esc(n)); return; }
    const pad = '\t'.repeat(d), at = Object.entries(n.attrs || {}).map(([k, v]) => ` ${k}="${escA(v)}"`).join('');
    if (!n.kids.length) { out.push(`${pad}<${n.name}${at}/>\n`); return; }
    if (n.kids.every(k => typeof k === 'string')) { out.push(`${pad}<${n.name}${at}>`); n.kids.forEach(k => w(k, 0)); out.push(`</${n.name}>\n`); return; }
    out.push(`${pad}<${n.name}${at}>\n`); n.kids.forEach(k => typeof k === 'string' ? out.push(pad + '\t' + esc(k) + '\n') : w(k, d + 1)); out.push(`${pad}</${n.name}>\n`);
  };
  root.kids.forEach(k => w(k, 0));
  return out.join('');
}

// ตัวช่วยเดินต้นไม้
const kids = (n, name) => ((n && n.kids) || []).filter(k => typeof k !== 'string' && (!name || k.name === name));
const kid = (n, name) => kids(n, name)[0] || null;
const path = (n, ...names) => names.reduce((a, nm) => a && kid(a, nm), n);
const text = n => n ? n.kids.filter(k => typeof k === 'string').join('').trim() : '';
const num = (n, d = 0) => { const v = +text(n); return Number.isFinite(v) && text(n) !== '' ? v : d; };
const setText = (n, name, v) => { let c = kid(n, name); if (!c) { c = { name, attrs: {}, kids: [] }; n.kids.push(c); } c.kids = [String(v)]; return c; };
const clone = n => typeof n === 'string' ? n : { name: n.name, attrs: { ...n.attrs }, kids: n.kids.map(clone) };
const el = (name, kidsOrText = [], attrs = {}) => ({ name, attrs, kids: Array.isArray(kidsOrText) ? kidsOrText : [String(kidsOrText)] });

module.exports = { parse, write, kids, kid, path, text, num, setText, clone, el };
