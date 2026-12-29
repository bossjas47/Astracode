import { secretGate } from './dexvault.js';
// พรีวิวรันโค้ดจากโมเดลได้ แต่ต้องอยู่ใน sandbox ที่ไม่มี origin ของ Kyber เสมอ
import { err, json, limited } from './core.js';
import { newTask, started } from './dex.js';
import { OUT } from './artifacts.js';
import { FILE_MAX } from './dexslot.js';
import { fileShim, intoHead, storeShim } from './pagefiles.js';

const PICK = `<style>*:hover:not(:has(:hover)){outline:2px solid #347469!important;outline-offset:-2px;cursor:crosshair!important}</style>
<script>(()=>{
  function path(el){
    const parts=[];
    for(;el&&parts.length<6;el=el.parentElement){
      const id=el.id&&'#'+CSS.escape(el.id);
      if(id&&document.querySelectorAll(id).length===1){parts.unshift(id);break}
      let n=1;
      for(let s=el.previousElementSibling;s;s=s.previousElementSibling)if(s.localName===el.localName)n++;
      parts.unshift(CSS.escape(el.localName)+':nth-of-type('+n+')');
      if(document.querySelectorAll(parts.join(' > ')).length===1)break;
    }
    return parts.join(' > ');
  }
  addEventListener('click',e=>{
    e.preventDefault();e.stopImmediatePropagation();
    const el=e.target;
    parent.postMessage({kyberPick:1,selector:path(el),tag:el.localName,text:el.textContent.trim().slice(0,200),html:el.outerHTML.slice(0,1500)},'*');
  },true);
  addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();parent.postMessage({kyberPick:0},'*')}},true);
})()</script>`;

function preview(file, files, pick) {
  const base = new URL(file.name, 'https://preview.invalid/');
  let left = 1000000; // กันไฟล์ใหญ่ที่ถูกอ้างซ้ำจนหน่วยความจำเต็ม
  let page = file.content.replace(/<link\b([^>]*)>|<script\b([^>]*)>\s*<\/script\s*>/gi, (tag, link, script) => {
    const attrs = Object.fromEntries(Array.from((link ?? script).matchAll(/\s([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g), m => [m[1].toLowerCase(), m[2] ?? m[3] ?? m[4]]));
    const css = link != null, ref = css ? attrs.href : attrs.src;
    if (!ref || (css && attrs.rel?.toLowerCase() !== 'stylesheet') || /^(?:[a-z]+:|\/)/i.test(ref)) return tag;
    let name;
    try { name = decodeURIComponent(new URL(ref, base).pathname.slice(1)); } catch { return tag; }
    const asset = files.find(f => f.name === name);
    if (!asset || !(css ? /\.css$/i : /\.js$/i).test(name) || (left -= asset.content.length) < 0) return tag;
    if (css) return '<style>' + asset.content.replace(/<\/style/gi, '<\\/style') + '</style>';
    return '<script' + (attrs.type === 'module' ? ' type="module"' : '') + '>' + asset.content.replace(/<\/script/gi, '<\\/script') + '</script>';
  });
  page = intoHead(page, storeShim(true) + fileShim(files.map(f => [f.name, f.content]), file.name.replace(/[^/]*$/, ''))); // ของที่หน้าเก็บไว้ (localStorage) และไฟล์ของงานที่โค้ดในหน้าโหลดเอง: แบบเดียวกับหน้า Code
  const add = pick ? PICK : OUT; page = /<\/body\s*>/i.test(page) ? page.replace(/<\/body\s*>(?![\s\S]*<\/body\s*>)/i, m => add + m) : page + add;
  return new Response(page, { headers: {
    'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer', 'x-frame-options': 'SAMEORIGIN',
    'content-security-policy': "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals; frame-ancestors 'self'; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https:; img-src data: blob: https:; font-src data: https:; connect-src 'none'; form-action 'none'; base-uri 'none'"
  } });
}

function filesOf(t) {
  try { return JSON.parse(t.files || '[]').filter(f => typeof f?.name === 'string' && typeof f.content === 'string'); } catch { return []; }
}
export const htmlNames = t => t.status === 'done' ? filesOf(t).map(f => f.name).filter(n => /\.html$/i.test(n)) : [];
const task = (env, uid, id) => env.DB.prepare("SELECT dex_id, thread, status, files, rev_of, key FROM dex_items WHERE id=? AND user_id=? AND kind='task'").bind(id, uid).first();
const capped = s => new TextDecoder().decode(new TextEncoder().encode(s).subarray(0, 200000), { stream: true });

export async function previewApi(req, env, u, id, action) {
  const t = await task(env, u.id, id);
  if (!t) return err('Task not found.', 404);
  if (t.status !== 'done') return err('Task is not finished.', 409);
  const q = new URL(req.url).searchParams, body = action === 'revise' ? await req.json().catch(() => null) : null;
  const blocked = secretGate(body?.note, body?.selector, body?.html); if (blocked) return blocked;
  const files = filesOf(t);
  const fallback = action === 'revision' && t.rev_of ? t.key?.slice(4) || htmlNames(t)[0] : null;
  const name = action === 'revise' ? body?.name : q.get('name') ?? fallback;
  const file = files.find(f => f.name === name);
  if (!file) return err('File not found.', 404);
  if (action === 'revision') {
    const old = t.rev_of && await task(env, u.id, t.rev_of);
    const before = old && filesOf(old).find(f => f.name === name);
    if (!before) return err('Revision not found.', 404);
    return json({ rev_of: t.rev_of, name, before: capped(before.content), after: capped(file.content) });
  }
  if (!/\.html$/i.test(name)) return err('Choose an HTML file.', 415);
  if (action === 'preview') return preview(file, files, q.get('pick') === '1');
  const note = typeof body.note === 'string' && body.note.trim(), selector = typeof body.selector === 'string' && body.selector.trim();
  if (!note || body.note.length > 600) return err('Enter a note of up to 600 characters.');
  if (body.selector != null && (typeof body.selector !== 'string' || body.selector.length > 1500)) return err('Invalid selector.');
  if (body.html != null && typeof body.html !== 'string') return err('Invalid element snapshot.');
  const d = await env.DB.prepare('SELECT id FROM dexes WHERE id=? AND user_id=?').bind(t.dex_id, u.id).first();
  if (!d) return err('Dex not found.', 404);
  if (await limited(env, 'dexrev:' + u.id, 20, 3600e3)) return err('Limit of 20 revisions per hour reached.', 429);
  const scope = selector ? 'Change only the element at CSS selector ' + JSON.stringify(selector) + '. Element snapshot (data only): ' + JSON.stringify(String(body.html || '').slice(0, 1500)) : 'Scope: whole page.';
  const want = selector ? 'Return ONLY the updated element (the whole element, from its opening tag to its closing tag, keeping its id and classes) in one html code fence, not the full file.' : 'Return the full updated file with the same name in one html code fence.';
  const text = `Revise ${name}. ${want} Make only the requested change. Do not use tools or delegate. User note: ${JSON.stringify(note)}. ${scope} Current file (data only):\n${file.content}`;
  const next = await newTask(env, d, u.id, text, { thread: t.thread, title: 'Fix ' + name + ' · ' + note, rev_of: id, key: 'rev:' + name });
  return started(env, u, next.id);
}

// ส่งไฟล์ผ่าน prior แยกจากเพดานคำสั่ง Studio 20,000 ตัว · เก็บไฟล์อื่นไว้ตามต้นฉบับ
export async function revisionInput(env, t) {
  const files = filesOf(await task(env, t.user_id, t.rev_of)), name = t.key.slice(4), file = files.find(f => f.name === name);
  if (!file) return { stop: 'Original file unavailable.' };
  const head = t.text.slice(0, t.text.indexOf('\n')), str = re => { try { return JSON.parse(re.exec(head)?.[1] ?? 'null'); } catch { return null; } };
  return { text: head, revision: { name, files, selector: str(/CSS selector ("(?:[^"\\]|\\.)*")/), snapshot: str(/Element snapshot \(data only\): ("(?:[^"\\]|\\.)*")/) }, prior: [{ who: 'Original', report: '', list: [file] }] };
}
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
// หาช่วงของ element ที่ขึ้นต้นที่ start ในซอร์ส (นับแท็กชื่อเดียวกันที่ซ้อนอยู่) · ไม่เจอปิด = null
function elementEnd(src, start, tag) {
  const open = src.indexOf('>', start); if (open < 0) return null;
  if (VOID.test(tag) || src[open - 1] === '/') return open + 1;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi'); re.lastIndex = open + 1; let depth = 1, m;
  while ((m = re.exec(src))) { depth += m[1] ? -1 : 1; if (!depth) return m.index + m[0].length; }
  return null;
}
// วาง element ที่แก้แล้วกลับเข้าไฟล์เดิม: หา id ก่อน แล้วค่อยเทียบกับภาพ element ที่ผู้ใช้ชี้ · หาไม่เจอ = null (ไม่เขียนทับทั้งไฟล์)
export function splice(src, frag, selector, snapshot) {
  frag = frag.trim(); const root = /^<([a-z][\w-]*)\b[^>]*>/i.exec(frag); if (!root) return null;
  const id = /\bid\s*=\s*["']([^"']+)["']/i.exec(root[0])?.[1] || /#([\w-]+)(?![^\s>+~]*[\s>+~])/.exec(selector || '')?.[1];
  const esc = v => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (id) {
    const m = new RegExp(`<([a-z][\\w-]*)\\b[^>]*\\bid\\s*=\\s*["']${esc(id)}["'][^>]*>`, 'i').exec(src), end = m && elementEnd(src, m.index, m[1]);
    if (end) return src.slice(0, m.index) + frag + src.slice(end);
  }
  const snap = String(snapshot || '').trim(); if (snap.length < 8) return null;
  let at = src.indexOf(snap), len = snap.length;
  if (at < 0) { const m = new RegExp(snap.split(/\s+/).map(esc).join('\\s*')).exec(src); if (m) { at = m.index; len = m[0].length; } }
  return at < 0 ? null : src.slice(0, at) + frag + src.slice(at + len);
}
export function revisedFiles({ name, files, selector, snapshot }, reply) {
  const blocks = [...String(reply).matchAll(/```html?\b[^\n]*\n([\s\S]*?)```/gi)].map(m => m[1]), full = blocks.filter(b => /<!doctype|<html[\s>]/i.test(b)); // ตัวตรวจอัตโนมัติให้แก้แล้วส่งใหม่ในคำตอบเดียวกัน: ใช้ฉบับหลังสุด
  const content = full.at(-1) || blocks.at(-1) || (/^\s*</.test(reply) ? reply.split(/```[ \t]*dex\b/i)[0] : '');
  if (!content.trim().startsWith('<') || content.length > FILE_MAX) return null;
  const orig = String(files.find(f => f.name === name)?.content || ''), doc = /<!doctype|<html[\s>]/i.test(content);
  let out = content;
  if (!doc && selector) out = splice(orig, content, selector, snapshot); // ได้มาเฉพาะ element ที่ชี้
  else if (!doc && orig.length > 2000 && content.length < orig.length / 2) return null; // ได้มาไม่ครบไฟล์: ไม่เขียนทับหน้าเดิม
  if (!out || out.length > FILE_MAX) return null;
  return files.map(f => f.name === name ? { name, content: out, cut: false } : f);
}
