// Kyber Design ส่วนหน้าจอ (โหลดพร้อมโปรเจกต์ใน code.js: kdLoad) · เครื่องมืออ่าน/แก้ไฟล์อยู่ใน designkit.js
// วงส่วนที่อยากเปลี่ยนบนหน้าตัวอย่างแล้วสั่ง AI · แก้ข้อความ สี ฟอนต์ ระยะเองโดยไม่เรียก AI · AI เปิดดูหน้าที่ตัวเองทำ วัด กดปุ่ม แล้วแก้ก่อนส่งงาน
window.KD = (() => {
  const S = { page: '', mode: '', marks: [], undo: [], locks: [], wait: new Map(), seq: 0, first: null, pid: null };
  const wide = () => !isPhone(), vision = () => !!(me.models.find(x => x.id === +$('#cmodel')?.value) || me.models[0])?.vision, live = () => !!IDE.frame && !!S.page && !window.DEMO;
  const svg = d => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const LASSO = svg('<path d="M12 4.5c5 0 8.8 2.2 8.8 5.4S17 15.3 12 15.3 3.2 13.1 3.2 9.9 7 4.5 12 4.5Z" stroke-dasharray="3.4 3"/><path d="M8.6 15.2c-1.4 1.5-.5 4.1 1.9 4.1"/>'), TYPE = svg('<path d="M5 7V5h14v2M12 5v14M9.5 19h5"/>');
  const flat = s => String(s ?? '').replace(/\s+/g, ' ').trim(), nap = ms => new Promise(r => setTimeout(r, ms));

  // ---------- คุยกับหน้าตัวอย่าง ----------
  const post = d => IDE.frame?.contentWindow?.postMessage({ kd: d }, '*');
  const ask = (d, ms = 4000) => new Promise(ok => { const re = ++S.seq, t = setTimeout(() => { S.wait.delete(re); ok(null); }, ms); S.wait.set(re, v => { clearTimeout(t); ok(v?.error ? null : v); }); post({ ...d, re }); });
  function hear(d) { // ข้อมูลจากหน้าตัวอย่างเชื่อไม่ได้ (โค้ดของโปรเจกต์รันอยู่ในนั้น): ใช้เป็นข้อความเท่านั้น และ esc ทุกครั้งที่แสดง
    if (!d || typeof d !== 'object') return;
    if (d.op === 'reply') { const f = S.wait.get(d.re); S.wait.delete(d.re); f?.(d.v); }
    else if (d.op === 'hi') { S.ready = true; tellLocks(); if (S.mode === 'mark' || S.mode === 'text') post({ op: 'mode', mode: S.mode }); }
    else if (d.op === 'pick' && S.mode === 'mark' && d.mark?.els?.length) { const old = S.marks.find(m => m.id === d.mark.id), m = { ...d.mark, note: old?.note || '' }; if (old) S.marks[S.marks.indexOf(old)] = m; else S.marks.push(m); S.note = null; draw(); if (!old && matchMedia('(hover: hover)').matches) $(`#kd [data-note="${m.id}"]`)?.focus({ preventScroll: true }); }
    else if (d.op === 'again') $(`#kd [data-note="${+d.id}"]`)?.focus();
    else if (d.op === 'full') toast(L4('วงได้ครั้งละ 8 จุด', 'Up to 8 spots at a time'));
    else if (d.op === 'esc') setMode('');
    else if (d.op === 'text') saveText(d);
    else if (d.op === 'notext') toast(L4('ตรงนี้ไม่มีข้อความให้แก้', 'There is no text to edit here'));
    else if (d.op === 'scroll') { S.y = +d.y || 0; S.old?.contentWindow?.postMessage({ kd: { op: 'scroll', y: S.y, x: +d.x || 0 } }, '*'); }
  }
  addEventListener('message', e => { if (S.old && e.source === S.old.contentWindow && e.data?.ready && S.oldHtml) { S.old.contentWindow.postMessage({ html: S.oldHtml }, '*'); S.oldHtml = null; } });

  // ---------- ไฟล์ และการย้อน ----------
  const texts = () => new Map([...IDE.files.keys()].filter(p => !isImg(p) && !isDataBin(IDE.files.get(p))).map(p => [p, content(p)]));
  const keep = (label, files, ai) => { if (!files.length) return; S.undo.push({ label, files, ai }); if (S.undo.length > 20) S.undo.shift(); };
  const write = async (list, label) => { const pid = IDE.pid, was = list.map(f => ({ path: f.path, prev: has(f.path) ? content(f.path) : null })); await writeFiles(list); if (IDE.pid === pid && label) keep(label, was); };
  async function undo() {
    const u = S.undo.pop(); if (!u || S.busy) return; S.busy = true; draw();
    try {
      closeStyle(); const back = u.files.filter(f => f.prev != null), gone = u.files.filter(f => f.prev == null && has(f.path)); if (back.length) await writeFiles(back.map(f => ({ path: f.path, content: f.prev }))); for (const f of gone) { await delFile(f.path); dropFile(f.path); }
      for (const m of u.ai || []) { delete m._prev; m.applied = null; saveApplied(m); } if (gone.length) refresh(); if (u.ai) drawAI(); toast(L4('ย้อนแล้ว: ' + u.label, 'Undone: ' + u.label), 'ok');
    } catch (x) { S.undo.push(u); toast(x.message, 'bad'); }
    S.busy = false; await run();
  }
  /** เริ่มคำสั่งใหม่ของผู้ใช้ / จบงานทั้งหมดของคำสั่งนั้น: จำไฟล์ก่อนแก้ไว้เทียบและย้อน */
  function begin(refs) { finish(); S.task = { files: texts(), at: IDE.msgs.length, pid: IDE.pid, refs, only: S.only }; S.only = null; for (const l of S.locks) l.html = slice(l) || l.html; }
  function finish() {
    const t = S.task; S.task = null; if (!t || t.pid !== IDE.pid) return; const now = texts(), list = []; for (const [p, s] of t.files) if (now.get(p) !== s) list.push({ path: p, prev: s }); for (const p of now.keys()) if (!t.files.has(p)) list.push({ path: p, prev: null });
    keep(L4('งานของ AI', 'AI work'), list, IDE.msgs.slice(t.at).filter(m => m._prev?.length)); draw();
  }

  // ---------- ล็อกบางส่วน ----------
  const dom = path => new DOMParser().parseFromString(KDK.mark(content(path)), 'text/html');
  const kOf = l => { try { const v = dom(l.path).querySelector(l.sel)?.getAttribute('data-kd'); return v == null ? null : +v; } catch { return null; } };
  const slice = l => { if (!has(l.path)) return ''; const k = kOf(l), h = content(l.path), t = k == null ? null : KDK.tags(h).find(x => x.k === k); return t ? h.slice(t.a, t.e) : ''; };
  const lockKey = () => 'kdLocks:' + IDE.pid, saveLocks = () => { try { S.locks.length ? localStorage.setItem(lockKey(), JSON.stringify(S.locks)) : localStorage.removeItem(lockKey()); } catch { /* ไม่มีที่เก็บ */ } tellLocks(); };
  const tellLocks = () => post({ op: 'locks', list: S.locks.filter(l => l.path === S.page).map(l => ({ sel: l.sel })) });
  const lockText = () => S.locks.length ? `\n\n[Kyber Design]\nผู้ใช้ล็อกส่วนเหล่านี้ไว้ ห้ามแก้ทั้ง HTML และหน้าตา:\n${S.locks.map(l => `- ${l.path} ${l.sel} (${l.what})`).join('\n')}` : '';
  /** AI แก้ส่วนที่ล็อกไว้: ใส่ของเดิมคืนในไฟล์ */
  async function guard() {
    const fix = new Map(); let n = 0;
    for (const l of S.locks) { if (!l.html || !has(l.path)) continue; const cur = fix.get(l.path) ?? content(l.path); if (cur.includes(l.html)) continue; const k = kOf(l), next = k == null ? null : KDK.setParts(cur, [k], l.html); if (next) { fix.set(l.path, next); n++; } }
    if (n) { await writeFiles([...fix].map(([path, c]) => ({ path, content: c }))); toast(L4(`คืนส่วนที่ล็อกไว้ ${n} ส่วนให้เหมือนเดิมแล้ว`, `Put ${n} locked part${n > 1 ? 's' : ''} back as it was`), 'ok'); }
  }

  // ---------- เรียกชื่อส่วนที่วง ----------
  const KIND = { button: ['ปุ่ม', 'Button'], a: ['ลิงก์', 'Link'], img: ['รูป', 'Picture'], svg: ['ไอคอน', 'Icon'], canvas: ['ภาพวาด', 'Drawing'], video: ['วิดีโอ', 'Video'], input: ['ช่องกรอก', 'Field'], textarea: ['ช่องกรอก', 'Field'], select: ['ช่องเลือก', 'Menu'], nav: ['แถบเมนู', 'Menu bar'], header: ['ส่วนหัว', 'Header'], footer: ['ส่วนท้าย', 'Footer'], form: ['ฟอร์ม', 'Form'], ul: ['รายการ', 'List'], ol: ['รายการ', 'List'], li: ['ข้อในรายการ', 'List item'], table: ['ตาราง', 'Table'], section: ['ส่วน', 'Section'], body: ['ทั้งหน้า', 'Whole page'], p: ['ข้อความ', 'Text'], label: ['ป้าย', 'Label'] };
  const kind = e => L4(...(/^h[1-6]$/.test(e.tag) ? ['หัวข้อ', 'Heading'] : KIND[e.tag] || ['กล่อง', 'Block']));
  const name = m => { const e = m.els[0], t = flat(e.text).slice(0, 34); return m.els.length > 1 ? L4(`${m.els.length} ชิ้น`, `${m.els.length} parts`) + (t ? ` “${t}”…` : '') : kind(e) + (t && e.tag !== 'body' ? ` “${t}”` : ''); };
  const lineAt = k => { const t = k == null ? null : KDK.tags(content(S.page)).find(x => x.k === k); return t ? KDK.lineOf(content(S.page), t.a) : 0; };
  const at = e => { const n = lineAt(e.k); return n ? `${S.page} บรรทัด ${n}${e.exact ? '' : ' (ชิ้นนี้สร้างด้วยสคริปต์ อยู่ในแท็กบรรทัดนี้)'}` : 'สร้างด้วยสคริปต์'; };
  const cssAt = m => { const out = []; for (const r of m.rules || []) { const p = String(r.f).startsWith('#') ? S.page : String(r.f); if (!has(p)) continue; const i = content(p).indexOf(r.s); out.push(`${p}${i >= 0 ? ':' + KDK.lineOf(content(p), i) : ''} ${r.s}${r.m ? ` @media ${r.m}` : ''}`); } return [...new Set(out)].slice(-8).join(' · '); };
  const source = (m, max) => m.els.map(e => { const t = e.exact ? KDK.tags(content(S.page)).find(x => x.k === e.k) : null; return t ? content(S.page).slice(t.a, t.e) : e.html; }).join('\n').slice(0, max);
  const brief = (m, max = 700) => `จุด ${m.no}: ${m.els.map(e => `<${e.tag}${e.cls ? ` class="${e.cls}"` : ''}>${e.text ? ` "${flat(e.text).slice(0, 60)}"` : ''}`).join(' + ')}\n  ที่อยู่: ${at(m.els[0])} · ${m.els.map(e => e.sel).join(' , ')}\n  ขนาด ${Math.round(m.box.w)}×${Math.round(m.box.h)} px บนจอกว้าง ${m.vw} px · ${Object.entries(m.css || {}).map(([k, v]) => `${k}: ${v}`).join('; ')}${cssAt(m) ? `\n  CSS ที่มีผล: ${cssAt(m)}` : ''}\n  HTML: ${source(m, max)}`;

  // ---------- ส่งจุดที่วงให้ AI ----------
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function crop(list) { // ภาพเฉพาะบริเวณที่วง พร้อมกรอบและเลขกำกับ
    const y1 = Math.max(0, Math.min(...list.map(m => m.box.y)) - 110), y2 = Math.max(...list.map(m => m.box.y + m.box.h)) + 110, tall = Math.min(Math.ceil(Math.max(y2, list[0].vh)), 7000), ratio = Math.min(1.4, 5600 / tall), s = await shot({ ratio, tall }); if (!s.img) return null;
    try {
      const im = await load(s.img), h = Math.min(y2, im.height / ratio) - y1, w = im.width / ratio; if (h < 20) return null; const k = Math.min(1.4, 1300 / w, 1400 / h), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(w * k); c.height = Math.round(h * k); g.drawImage(im, 0, y1 * ratio, w * ratio, h * ratio, 0, 0, c.width, c.height);
      for (const m of list) { const x = m.box.x * k, y = (m.box.y - y1) * k, a = m.box.w * k, b = m.box.h * k; g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeRect(x, y, a, b); g.lineWidth = 3; g.strokeStyle = '#d9481c'; g.strokeRect(x, y, a, b); const cx = Math.max(15, Math.min(c.width - 15, x + 2)), cy = Math.max(15, y); g.fillStyle = '#d9481c'; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '600 16px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(m.no), cx, cy + 1); }
      return c.toDataURL('image/jpeg', .84);
    } catch { return null; }
  }
  /** kind: edit = แก้ตามที่เขียน · vers = ขอหลายแบบ · del = เอาออก (ชิ้นที่สคริปต์สร้าง) · extra = ข้อความในช่องแชต */
  async function send(what = 'edit', extra = '') {
    if (S.busy || !S.marks.length) return; const list = S.marks, said = list.filter(m => m.note.trim());
    if (what === 'edit' && !extra && !said.length) { $(`#kd [data-note="${list[0].id}"]`)?.focus(); return toast(L4('เขียนสั้น ๆ ว่าอยากให้เปลี่ยนเป็นยังไง', 'Write what you want changed')); }
    S.busy = true; draw();
    const ids = new Map((await ask({ op: 'marks' }) || []).map(m => [m.id, m])); for (const m of list) { const n = ids.get(m.id); if (n) Object.assign(m, { box: n.box, vw: n.vw, vh: n.vh }); }
    const vers = what === 'vers', base = vers ? null : await ask({ op: 'measure', quick: 1, keep: 1 }, 9000), sig = vers ? null : await ask({ op: 'sig' }), pic = vision() && !IDE.cloud ? await crop(list) : null, one = list.length === 1;
    const line = m => `${one ? '' : m.no + '. '}${name(m)}${m.note.trim() ? ': ' + m.note.trim() : ''}`, head = what === 'vers' ? L4('ขอ 3 แบบให้เลือก · ', 'Show me 3 versions · ') : what === 'del' ? L4('เอาส่วนนี้ออก · ', 'Remove this part · ') : '';
    const text = [extra, head + list.filter(m => what !== 'edit' || extra || m.note.trim()).map(line).join('\n')].filter(Boolean).join('\n\n');
    const tail = pic ? '\nภาพที่แนบคือบริเวณที่วง เลขในภาพตรงกับเลขจุด' : '';
    const block = what === 'vers' ? `\n\n[Kyber Design]\nผู้ใช้วงส่วนนี้แล้วขอดู 3 แบบก่อนเลือก:\n${brief(list[0], 4000)}${tail}
ห้ามแก้ไฟล์และห้ามเรียกเครื่องมือแก้ไฟล์ในรอบนี้ ตอบเป็น 3 บล็อกรูปแบบนี้ แล้วบอกสั้น ๆ ว่าแต่ละแบบต่างกันอย่างไร:
\`\`\`html version=1
<!-- ชื่อแบบ 2-4 คำ -->
<style>CSS เฉพาะแบบนี้ ใช้คลาสใหม่ที่ไม่ชนของเดิม</style>
<${list[0].els[0].tag}>ชิ้นที่วงทั้งชิ้นในแบบใหม่</${list[0].els[0].tag}>
\`\`\`
ทั้ง 3 แบบต้องต่างกันจริง (การจัดวาง น้ำหนัก หรือรูปแบบ ไม่ใช่แค่สี) เข้ากับส่วนอื่นของหน้า เก็บข้อความ ลิงก์ id และ attribute ที่สคริปต์ใช้ไว้ครบ ห้ามใส่ <script>`
      : `\n\n[Kyber Design]\nผู้ใช้วงบนหน้าตัวอย่าง ${list.length} จุด แล้วสั่งตามข้อความข้างบน:\n${list.map(m => brief(m)).join('\n')}${tail}\nแก้เฉพาะจุดที่วง ส่วนอื่นของหน้าต้องเหมือนเดิมทั้งหน้าตาและข้อความ ถ้าคลาสที่จะแก้ใช้กับชิ้นอื่นด้วย ให้เพิ่มคลาสใหม่เฉพาะจุดนี้ แทนการแก้คลาสร่วม`;
    S.busy = false; S.marks = []; S.sig = sig ? { was: sig, now: null } : null; S.only = vers ? null : { sels: list.flatMap(m => m.els.map(e => e.sel)), base: new Set((base?.issues || []).map(idOf)) }; setMode(''); const queued = IDE.busy;
    await codeSend({ own: true, text, block, images: pic ? [pic] : [] });
    if (queued) { S.only = S.sig = null; return; } if (vers) return offer(list[0]); compareSig();
  }
  /** AI แตะส่วนที่ไม่ได้วงหรือไม่: เทียบหน้าตาของทุกชิ้นก่อนกับหลัง */
  function compareSig() {
    const s = S.sig; S.sig = null; if (!s?.now) return; const later = new Map(); for (const [k, v] of s.now) { if (!later.has(k)) later.set(k, new Set()); later.get(k).add(v); }
    const moved = s.was.filter(([k, v, m]) => !m && later.has(k) && !later.get(k).has(v)), lost = s.was.filter(([k, , m]) => !m && /\|./.test(k) && !later.has(k)), n = moved.length + lost.length;
    S.note = n ? { bad: 1, text: L4(`ส่วนที่ไม่ได้วงเปลี่ยนไปด้วย ${n} ชิ้น`, `${n} part${n > 1 ? 's' : ''} you did not circle changed too`), acts: [['cmp', L4('เทียบก่อนหลัง', 'Compare')], ['undo', L4('ย้อน', 'Undo')]] } : { text: L4('แก้เฉพาะจุดที่วง ส่วนอื่นเหมือนเดิมทุกชิ้น', 'Only the circled parts changed. Everything else is the same.'), acts: [['cmp', L4('เทียบก่อนหลัง', 'Compare')]] };
    draw();
  }

  // ---------- หลายแบบให้เลือก ----------
  async function offer(mark) {
    const m = [...IDE.msgs].reverse().find(x => x.role === 'assistant' && x.content), list = m ? KDK.versions(m.content) : []; if (!live()) return; if (!list.length) return toast(L4('AI ไม่ได้ส่งแบบมาให้เลือก ลองกดขออีกครั้ง', 'The AI sent no versions. Try again.'), 'bad');
    if (!wide()) setPane('run'); await ready(); if (!await ask({ op: 'remark', id: 1, ks: mark.els.map(e => e.k), sels: mark.els.map(e => e.sel) })) return;
    S.vers = { list, cur: 0, mark }; S.mode = 'vers'; view(0); post({ op: 'focus', id: 1 });
  }
  const view = i => { S.vers.cur = i; const v = S.vers.list[i - 1]; post({ op: 'swap', id: 1, v: v ? { html: v.html, css: v.css } : null }); draw(); };
  async function take() {
    const { list, cur, mark } = S.vers, v = list[cur - 1]; if (!v) return setMode(''); const html = content(S.page), done = mark.els.every(e => e.exact) ? KDK.setParts(html, mark.els.map(e => e.k), v.html) : null; S.vers = null; S.mode = '';
    if (!done) { draw(); return codeSend({ own: true, text: L4(`ใช้แบบที่ ${cur}`, `Use version ${cur}`) + (v.name ? ` (${v.name})` : ''), block: `\n\n[Kyber Design]\nผู้ใช้เลือกแบบที่ ${cur} จากคำตอบก่อนหน้า ส่วนนี้สร้างด้วยสคริปต์ ให้แก้โค้ดต้นทางให้ออกมาเป็นแบบนั้น: ${brief(mark)}`, images: [] }); }
    const files = texts(); files.set(S.page, done); const css = v.css ? KDK.addCss(files, S.page, v.css) : null; if (css) files.set(css.path, css.content);
    await write([...new Set([S.page, css?.path].filter(Boolean))].map(path => ({ path, content: files.get(path) })), L4('เลือกแบบใหม่', 'New version')); toast(L4('ใช้แบบนี้แล้ว', 'Version applied'), 'ok'); await run();
  }
  async function remove() { // เอาชิ้นที่วงออกจากไฟล์เลย ไม่ต้องใช้ AI
    const els = S.marks.flatMap(m => m.els); if (!els.length || S.busy) return; if (els.some(e => !e.exact || e.tag === 'body')) return send('del');
    let html = content(S.page), T = KDK.tags(html); const ks = [...new Set(els.map(e => e.k))], cut = ks.map(k => T.find(t => t.k === k)).filter(Boolean).filter((t, i, l) => !l.some(x => x !== t && x.a <= t.a && x.e >= t.e)).sort((a, b) => b.a - a.a); if (!cut.length) return;
    for (const t of cut) { let a = t.a, e = t.e; while (a && /[ \t]/.test(html[a - 1])) a--; if (html[a - 1] === '\n' && html[e] === '\n') e++; else a = t.a; html = html.slice(0, a) + html.slice(e); }
    setMode(''); await write([{ path: S.page, content: html }], L4('เอาส่วนที่วงออก', 'Removed part')); S.note = { text: L4('เอาออกแล้ว', 'Removed'), acts: [['undo', L4('ย้อน', 'Undo')]] }; await run();
  }
  function lock() {
    for (const m of S.marks) for (const e of m.els) { if (e.tag === 'body' || S.locks.some(l => l.path === S.page && l.sel === e.sel)) continue; const l = { path: S.page, sel: e.sel, what: flat(`${e.tag} ${e.text}`).slice(0, 60) }; l.html = e.exact ? slice(l) : ''; S.locks.push(l); }
    S.locks = S.locks.slice(-20); saveLocks(); S.marks = []; post({ op: 'clear' }); toast(L4('ล็อกแล้ว AI จะไม่แตะส่วนนี้', 'Locked. The AI will leave this part alone.'), 'ok'); draw();
  }

  // ---------- แก้ข้อความบนหน้า ----------
  async function saveText(d) {
    const before = String(d.before || ''), after = String(d.after || '').slice(0, 4000), html = content(S.page); let f = null; if (Number.isInteger(d.k)) { const s = KDK.setText(html, d.k, +d.n || 0, before, after); if (s) f = { path: S.page, content: s }; }
    f ||= KDK.setLoose(texts(), before, after); if (!f) { post({ op: 'untext' }); return toast(L4('ข้อความนี้มาจากโค้ด แก้ตรงนี้ไม่ได้ ใช้ปุ่มวงแล้วบอก AI แทน', 'This text comes from code. Circle it and tell the AI instead.'), 'bad'); }
    try { await write([f], L4('ข้อความ', 'Text')); draw(); } catch (x) { post({ op: 'untext' }); toast(x.message, 'bad'); }
  }

  // ---------- ปรับสไตล์เอง ----------
  const SWATCH = ['#1f6feb', '#0b7285', '#0f7b5f', '#a15c00', '#c2410c', '#b3261e', '#b8256f', '#5b4bd6', '#2b2c29'];
  async function openStyle() { S.look = null; draw(); const l = await ask({ op: 'look' }, 6000); if (S.mode !== 'style') return; if (!l) { setMode(''); return toast(L4('อ่านหน้านี้ไม่ได้ ลองกด Run ใหม่', 'Could not read this page. Run it again.'), 'bad'); } S.look = l; S.st = {}; S.base = new Map([...texts()].filter(([p]) => /\.(?:css|html?)$/i.test(p))); S.entry = null; draw(); }
  function closeStyle() { if (S.saveT) { clearTimeout(S.saveT); S.saveT = 0; saveStyle(); } S.base = null; }
  function restyle() {
    if (!S.base) return; const st = { ...S.st }; if (st.accent) st.accent = KDK.readable(st.accent, S.look.on); const out = KDK.restyle(S.base, S.look, st, S.page); S.out = new Map([...S.base].map(([p, s]) => [p, out.get(p) ?? s])); IDE.over = S.out; paintStyle(st); IDE.over = null;
    clearTimeout(S.saveT); S.saveT = setTimeout(() => { S.saveT = 0; saveStyle(); }, 650); S.note = null; draw(); clearTimeout(S.lookT); S.lookT = setTimeout(proof, 500);
  }
  const attr = (h, n) => { const m = new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(h); return m ? m[1] ?? m[2] : null; };
  function paintStyle(st) { // เปลี่ยนบนหน้าตัวอย่างทันที ไม่โหลดใหม่
    const html = buildHtml(S.page), list = []; for (const t of KDK.tags(html)) if (t.n === 'style') { const k = attr(html.slice(t.a, t.b), 'data-kdf'); if (k) list.push([k, html.slice(t.b, t.c)]); } S.again = list.length !== S.look.css;
    const a = S.base.get(S.page) || '', b = S.out.get(S.page) || '', A = KDK.tags(a), old = new Map(A.filter(t => t.k != null).map(t => [t.k, attr(a.slice(t.a, t.b), 'style')])), inl = []; for (const t of KDK.tags(b)) if (t.k != null) { const v = attr(b.slice(t.a, t.b), 'style'); if (v != null && (v !== old.get(t.k) || S.inl?.has(t.k))) { (S.inl ||= new Set()).add(t.k); inl.push([t.k, v.replace(/&quot;/g, '"').replace(/&amp;/g, '&')]); } }
    post({ op: 'css', list, font: st.font != null ? KDK.fontUrl(KDK.FONTS[st.font]) : '' }); if (inl.length) post({ op: 'inline', list: inl });
  }
  async function saveStyle() {
    const out = S.out; if (!out) return; S.out = null; const list = [...out].filter(([p, s]) => has(p) && content(p) !== s).map(([path, c]) => ({ path, content: c })); if (!list.length) return;
    if (!S.entry) { S.entry = { label: L4('สไตล์', 'Style'), files: [] }; S.undo.push(S.entry); } for (const f of list) if (!S.entry.files.some(x => x.path === f.path)) S.entry.files.push({ path: f.path, prev: content(f.path) });
    try { await writeFiles(list); if (S.again) { S.again = false; await run(); } } catch (x) { toast(x.message, 'bad'); } draw();
  }
  async function proof() { // หน้านี้เปลี่ยนตามจริงหรือไม่ (สีจากคลาสสำเร็จรูปหรือสคริปต์ แก้จากตรงนี้ไม่ได้): บอกตามจริง แล้วให้ AI ทำต่อได้
    const st = S.st; if (S.mode !== 'style' || !S.base) return; const l = await ask({ op: 'look' }, 5000); if (!l || st !== S.st || S.mode !== 'style') return; const miss = [];
    if (st.accent && S.look.accent && l.accent === S.look.accent) miss.push(L4('สีหลัก', 'main colour')); if (st.tone && l.dark !== (st.tone === 'dark')) miss.push(L4('โทนพื้นหลัง', 'light or dark')); if (st.font != null && l.fonts.body === S.look.fonts.body && l.fonts.body !== KDK.FONTS[st.font][1]) miss.push(L4('ฟอนต์', 'font'));
    if (miss.length) { S.note = { bad: 1, text: L4(`หน้านี้ตั้ง${miss.join(' และ')}ไว้ในโค้ดอีกแบบ ตัวปรับแก้เองไม่ได้`, `This page sets its ${miss.join(' and ')} in a way these controls cannot change`), acts: [['aistyle', L4('ให้ AI ปรับต่อ', 'Let the AI do it')]] }; draw(); }
  }
  function aiStyle() {
    const st = S.st || {}, want = [st.accent && L4(`สีหลักเป็น ${st.accent}`, `main colour ${st.accent}`), st.font != null && L4(`ฟอนต์หัวข้อ ${KDK.FONTS[st.font][0]} เนื้อหา ${KDK.FONTS[st.font][1]}`, `headings in ${KDK.FONTS[st.font][0]}, text in ${KDK.FONTS[st.font][1]}`), st.tone && (st.tone === 'dark' ? L4('เป็นโทนมืดทั้งหน้า', 'the whole page dark') : L4('เป็นโทนสว่างทั้งหน้า', 'the whole page light'))].filter(Boolean); setMode('');
    if (want.length) codeSend({ own: true, text: L4('ปรับหน้านี้: ', 'Change this page: ') + want.join(', '), block: '\n\n[Kyber Design]\nเปลี่ยนเฉพาะหน้าตาตามที่สั่ง ข้อความ การจัดวาง และการทำงานของหน้าต้องเหมือนเดิม ตัวหนังสือทุกจุดต้องต่างจากพื้นอย่างน้อย 4.5:1', images: [] });
  }

  // ---------- เทียบก่อนกับหลัง ----------
  const oldFiles = () => { if (S.cmpAll && S.first) return S.first; const u = S.undo.at(-1); if (!u) return null; const m = texts(); for (const f of u.files) if (f.prev == null) m.delete(f.path); else m.set(f.path, f.prev); return m; };
  const canCmp = () => !!S.undo.length && [S.first, S.undo.at(-1) && oldFiles()].some(m => m?.has(S.page));
  function openCmp() {
    let f = oldFiles(); if (!f?.has(S.page)) { S.cmpAll = !S.cmpAll; f = oldFiles(); } if (!f?.has(S.page)) { S.mode = ''; draw(); return toast(L4('ยังไม่มีแบบก่อนหน้าให้เทียบ', 'Nothing earlier to compare with')); }
    dropCmp(); IDE.over = new Map([...new Set([...f.keys(), ...IDE.files.keys()])].filter(p => !isImg(p)).map(p => [p, f.get(p) ?? (isDataBin(IDE.files.get(p)) ? IDE.files.get(p) : '')])); S.oldHtml = buildHtml(S.page); IDE.over = null;
    const o = $('#out'), i = document.createElement('iframe'); i.setAttribute('sandbox', 'allow-scripts'); i.className = 'kd-old'; i.title = L4('แบบก่อนแก้', 'Before'); i.tabIndex = -1; i.src = '/preview.html'; const c = Object.assign(document.createElement('div'), { className: 'kd-cut', tabIndex: 0, innerHTML: `<i>${ic('compare')}</i><b>${L4('ก่อน', 'Before')}</b><b>${L4('หลัง', 'After')}</b>` }); c.setAttribute('role', 'slider'); c.setAttribute('aria-label', L4('เลื่อนเทียบก่อนกับหลัง', 'Slide between before and after')); c.setAttribute('aria-valuemin', 0); c.setAttribute('aria-valuemax', 100);
    S.old = i; S.cut = c; S.p = 50; o.append(i, c); c.onpointerdown = e => { c.setPointerCapture(e.pointerId); c.onpointermove = v => { const r = IDE.frame.getBoundingClientRect(); S.p = Math.max(0, Math.min(100, (v.clientX - r.left) / r.width * 100)); fitCmp(); }; }; c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; }; c.onkeydown = e => { const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (d) { e.preventDefault(); S.p = Math.max(0, Math.min(100, S.p + d)); fitCmp(); } }; fitCmp(); draw();
  }
  function fitCmp() { if (!S.old || !IDE.frame) return; const o = $('#out').getBoundingClientRect(), r = IDE.frame.getBoundingClientRect(); S.old.style.cssText = IDE.frame.style.cssText; S.old.style.clipPath = `inset(0 ${100 - S.p}% 0 0)`; S.cut.style.cssText = `left:${r.left - o.left + r.width * S.p / 100}px;top:${r.top - o.top}px;height:${r.height}px`; S.cut.setAttribute('aria-valuenow', Math.round(S.p)); }
  function dropCmp() { S.old?.remove(); S.cut?.remove(); S.old = S.cut = S.oldHtml = null; }

  // ---------- ตรวจหน้าเว็บจริง: มือถือ คอม และลองกดปุ่ม ----------
  const q = x => { const t = flat(x.text).slice(0, 40); return t ? `“${t}”` : x.cls ? '.' + x.cls : `<${x.tag || '?'}>`; };
  const ISSUE = { // [ไทย, อังกฤษ, ต้องแก้ก่อนส่งงาน]
    wide: x => [`หน้ากว้าง ${x.v} px เกินจอ ${x.w} px${x.tag ? ` ตัวที่ดันคือ ${q(x)}` : ''}`, `Page is ${x.v} px wide on a ${x.w} px screen${x.tag ? `, pushed out by ${q(x)}` : ''}`, 1],
    contrast: x => [`${q(x)} อ่านยาก สี ${x.fg} บนพื้น ${x.bg} ต่างกัน ${x.v}:1 ต้องอย่างน้อย ${x.need}:1`, `${q(x)} is hard to read: ${x.fg} on ${x.bg} is ${x.v}:1, needs ${x.need}:1`, 1],
    small: x => [`${q(x)} ตัวเล็ก ${x.v} px`, `${q(x)} is only ${x.v} px`], tap: x => [`${q(x)} เล็กไป แตะยาก (${x.v} px)`, `${q(x)} is hard to tap (${x.v} px)`], cut: x => [`${q(x)} ข้อความถูกตัด`, `${q(x)} is cut off`],
    under: x => [`${q(x)} ถูก ${q(x.by || {})} บัง`, `${q(x)} is covered by ${q(x.by || {})}`, 1], hidden: x => [`${q(x)} มองไม่เห็นแม้เลื่อนไปถึงแล้ว`, `${q(x)} stays invisible after scrolling to it`, 1],
    image: x => [`รูปโหลดไม่ได้: ${x.v}`, `Picture does not load: ${x.v}`, 1], junk: x => [`มีข้อความหลุดจากโค้ดบนหน้า: ${x.v}`, `Code text shows on the page: ${x.v}`, 1], lorem: () => ['ยังมีข้อความ lorem ipsum', 'Placeholder lorem ipsum is still there', 1],
    anchor: x => [`${q(x)} ลิงก์ไป ${x.v} ที่ไม่มีในหน้า`, `${q(x)} links to ${x.v}, which is not on the page`, 1], file: x => [`ลิงก์ไปไฟล์ ${x.v} ที่ไม่มีในโปรเจกต์`, `Links to ${x.v}, which is not in the project`, 1],
    form: () => ['ฟอร์มส่งแล้วไม่มีโค้ดรับ', 'Sending the form does nothing', 1], clickerr: x => [`กด ${q(x)} แล้วเกิดข้อผิดพลาด: ${x.v}`, `Pressing ${q(x)} fails: ${x.v}`, 1], dead: x => [`กด ${q(x)} แล้วไม่มีอะไรเกิดขึ้น`, `Pressing ${q(x)} does nothing`, 1], error: x => [`ข้อผิดพลาดในคอนโซล: ${x.v}`, `Console error: ${x.v}`, 1],
  };
  const idOf = x => x.t + '|' + (x.sel || x.v || '');
  const hard = x => !!ISSUE[x.t]?.(x)[2], say = (x, i) => ISSUE[x.t]?.(x)[i] || '';
  const ready = async () => { for (let i = 0; i < 24 && IDE.pending; i++) await nap(200); for (let i = 0; i < 30 && IDE.loading; i++) await nap(200); };
  const PHONE = { dev: 'phone', i: 0, rot: false }, DESK = { dev: 'desktop', i: 0, rot: false };
  /** เปิดหน้าที่ทำ ดูขนาดมือถือ ลองกดปุ่ม แล้วดูขนาดคอม · ทำในหน้าตัวอย่างจริง ผู้ใช้เห็นทุกขั้น */
  async function inspect({ shots, tap = true, step = () => {} }) {
    const was = { ...IDE.dev }, g = IDE.gen, off = () => IDE.gen !== g || IDE.round === 99 || !IDE.frame, r = { pics: [], list: [], n: 0 }, seen = new Map();
    const add = (list, where) => { for (const x of list || []) { if (!x || !ISSUE[x.t]) continue; const k = idOf(x), o = seen.get(k); if (o) { if (o.where !== where) o.where = undefined; continue; } const y = { ...x, where }; seen.set(k, y); r.list.push(y); } }; // เจอทั้งสองขนาดจอ: รวมเป็นข้อเดียว ไม่ระบุจอ
    const logs = () => { for (const l of IDE.logs) if (l.type === 'error') add([{ t: 'error', v: flat(l.msg).slice(0, 240) }]); r.logs = [...(r.logs || []), ...IDE.logs.filter(l => l.type !== 'info')]; };
    setMode(''); S.looking = 'phone'; draw();
    try {
      step('phone'); IDE.dev = { ...PHONE }; await run(true); await ready(); await nap(500); if (off()) return null;
      const a = await ask({ op: 'measure' }, 30000); if (off()) return null; add(a?.issues, 'phone'); r.phone = a; if (shots) { const s = await shot({ ratio: 1, tall: 3900 }); if (s.img) r.pics.push(await columns(s.img, 393, 975)); r.text = s.text; } if (off()) return null;
      if (tap) { step('tap'); S.looking = 'tap'; draw(); const t = await ask({ op: 'try' }, 15000); if (off()) return null; add(t?.issues, 'phone'); r.n = t?.n || 0; } logs();
      step('wide'); S.looking = 'wide'; draw(); IDE.dev = { ...DESK }; await run(true); await ready(); await nap(500); if (off()) return null;
      const b = await ask({ op: 'measure' }, 30000); if (off()) return null; add(b?.issues, 'wide'); r.wide = b; if (shots) { const s = await shot({ ratio: .8, tall: 1900 }); if (s.img) r.pics.push(s.img); } logs();
      add([...new Set([...(a?.files || []), ...(b?.files || [])])].map(h => [h, decodeURI(String(h)).split(/[?#]/)[0].replace(/^\.?\//, '')]).filter(([, p]) => p && !has(p) && !has(p + 'index.html') && !has(p + '/index.html') && !has(p + '.html')).map(([h]) => ({ t: 'file', v: h })));
      r.pics = r.pics.filter(Boolean); r.done = !!(a && b); return r;
    } finally { S.looking = ''; if (IDE.gen === g) { IDE.dev = was; fitOut(); await nap(120); if (S.sig && !off()) S.sig.now = await ask({ op: 'sig' }, 6000); draw(); } }
  }
  async function columns(src, w, h) { // หน้ามือถือยาว ๆ ตัดเป็นช่วงวางเรียงกัน: อ่านออกในภาพเดียว
    try { const im = await load(src), k = im.width / w, n = Math.max(1, Math.min(4, Math.ceil(im.height / k / h - .08))), z = .82, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(n * (w * z + 14) - 14); c.height = Math.round(Math.min(h, im.height / k) * z); g.fillStyle = '#8a8a85'; g.fillRect(0, 0, c.width, c.height); for (let i = 0; i < n; i++) { const sh = Math.min(h * k, im.height - i * h * k); if (sh > 0) g.drawImage(im, 0, i * h * k, im.width, sh, i * (w * z + 14), 0, w * z, sh / k * z); } return c.toDataURL('image/jpeg', .82); } catch { return src; }
  }
  const forAI = list => ['phone', 'wide', undefined].map(w => { const l = list.filter(x => x.where === w); return l.length ? `${w === 'phone' ? 'จอมือถือ 393 px' : w === 'wide' ? 'จอคอม 1280 px' : 'ทั้งหน้า'}:\n${l.map(x => { const n = lineAt(x.k); return `- ${say(x, 0)}${x.times ? ` (${x.times} จุด)` : ''}${n ? ` · ${S.page}:${n}` : ''}${x.sel ? ` · ${x.sel}` : ''}`; }).join('\n')}` : ''; }).filter(Boolean).join('\n');
  /** AI ดูงานของตัวเองหลังแก้ไฟล์ (code.js: check) · รอบแรกส่งภาพให้ดูเสมอ รอบต่อไปเรียก AI เฉพาะเมื่อยังมีอะไรผิด */
  async function check() {
    if (IDE.busy) return; IDE.round = (IDE.round ?? 0) + 1; const g = IDE.gen, first = IDE.round === 1, see = vision(); await guard(); if (IDE.gen !== g) return;
    const card = { role: 'note', look: { step: '', steps: [], round: IDE.round } }; IDE.msgs.push(card); const step = s => { if (card.look.step) card.look.steps.push(card.look.step); card.look.step = s; drawCard(card); }; drawAI(); setStatus(L4('AI กำลังดูหน้าเว็บที่ทำ...', 'The AI is looking at its page...'));
    const only = S.task?.only, now = only && texts(), tap = !only || [...now].some(([p, s]) => /\.(?:m?js|html?)$/i.test(p) && S.task.files.get(p) !== s); // สั่งจากจุดที่วง: ดูเฉพาะจุดนั้น · แก้แค่ CSS ไม่ต้องลองกดปุ่มซ้ำ
    const r = await inspect({ shots: see, tap, step }); if (IDE.gen !== g) return; const drop = () => { const i = IDE.msgs.indexOf(card); if (i >= 0) IDE.msgs.splice(i, 1); }; setStatus('บันทึกแล้ว ✓'); if (!wide()) setPane('ai');
    if (!r) { drop(); drawAI(); return; }
    if (only) r.list = r.list.filter(x => (x.sel && only.sels.some(s => x.sel === s || x.sel.startsWith(s + ' ') || s.startsWith(x.sel + ' '))) || (/^(?:error|clickerr|wide|junk|image)$/.test(x.t) && !only.base.has(idOf(x))));
    const must = r.list.filter(hard), key = must.map(x => x.t + (x.sel || x.v || '')).sort().join('|'), stuck = !first && key && key === S.key; S.key = key;
    Object.assign(card.look, { step: '', steps: tap ? ['phone', 'tap', 'wide'] : ['phone', 'wide'], n: r.n, list: r.list, pics: r.pics });
    if (r.done && !(first && see) && (!must.length || stuck)) { card.look.end = must.length ? 'left' : 'ok'; card.look.list = must; card.look.pics = first ? r.pics : []; drawAI(); return; } // ไม่มีอะไรต้องแก้ (หรือแก้แล้วไม่ดีขึ้น): จบ ไม่เรียก AI ซ้ำให้เปลือง
    const pics = see ? r.pics : [], logs = (r.logs || []).slice(-30).map(l => `[${l.type}] ${l.msg}`).join('\n') || '(ไม่มีข้อความในคอนโซล)', ref = first && see && S.task?.refs;
    const text = `ตรวจผลลัพธ์อัตโนมัติ รอบ ${IDE.round}${tap ? ` · กดปุ่ม ${r.n}` : ''} · พบ ${r.list.length}\n\n[คำสั่งตรวจ]\nนี่คือหน้าเว็บที่คุณเพิ่งทำ เปิดจริงแล้ววัดจริงในสองขนาด${pics.length ? `\nภาพที่แนบ: ${pics.length > 1 ? 'ภาพแรกคือจอมือถือ (หน้ายาวตัดเป็นช่วงเรียงจากซ้ายไปขวา) ภาพที่สองคือจอคอม' : 'หน้าเว็บที่เรนเดอร์แล้ว'}` : ''}${!pics.length && r.text ? `\nข้อความบนหน้าเว็บ:\n${r.text}` : ''}\n\nที่วัดได้:\n${r.list.length ? forAI(r.list) : 'ไม่พบจุดผิด'}\n\nคอนโซล:\n${logs}\n\n${ref ? 'ผู้ใช้แนบภาพตัวอย่างมากับคำสั่ง เทียบหน้านี้กับภาพนั้นทีละส่วน (การจัดวาง สี ขนาดตัวอักษร ระยะห่าง) แล้วแก้ส่วนที่ยังต่าง\n' : ''}${only ? `ผู้ใช้สั่งแก้เฉพาะจุดที่วง (${only.sels.join(' , ')}) ${pics.length ? 'ดูภาพว่า' : 'ตรวจว่า'}จุดนั้นออกมาตามที่สั่งและเข้ากับส่วนรอบ ๆ ถ้ายังไม่ใช่ให้แก้ต่อ ห้ามแก้ส่วนอื่นของหน้า` : `ทำให้ครบตามที่ผู้ใช้ขอ แก้ทุกข้อที่วัดเจอ${pics.length ? ' แล้วดูภาพเองว่ายังมีส่วนไหนเบียด ซ้อน เสียสมดุล อ่านยาก หรือดูไม่เสร็จ' : ''} แก้เฉพาะส่วนที่มีปัญหา`} ถ้าทุกอย่างเรียบร้อยแล้วให้ตอบสั้น ๆ ว่าเสร็จแล้วโดยไม่ต้องแก้ไฟล์`;
    drop(); await codeSend({ text, images: pics, look: card.look });
  }
  const STEP = { phone: () => L4('ดูบนจอมือถือ', 'Looking at it on a phone'), tap: () => L4('ลองกดปุ่มแบบคนใช้', 'Pressing the buttons'), wide: () => L4('ดูบนจอคอม', 'Looking at it on a computer') };
  const did = (s, l) => s === 'phone' ? L4('ดูจอมือถือแล้ว', 'Phone screen seen') : s === 'wide' ? L4('ดูจอคอมแล้ว', 'Computer screen seen') : l.n ? L4(`ลองกด ${l.n} ปุ่มแล้ว`, `${l.n} button${l.n > 1 ? 's' : ''} pressed`) : L4('ไม่มีปุ่มให้ลอง', 'No buttons to press');
  const rows = list => `<ul class="kd-iss">${list.map(x => `<li class="${hard(x) ? 'm' : ''}"><span data-notr>${esc(L4(say(x, 0), say(x, 1)))}</span>${x.where ? `<small>${x.where === 'phone' ? L4('มือถือ', 'Phone') : L4('คอม', 'Computer')}</small>` : ''}</li>`).join('')}</ul>`;
  const HEAD = /^ตรวจผลลัพธ์อัตโนมัติ รอบ (\d+)(?:(?: · กดปุ่ม (\d+))? · พบ (\d+))?/;
  /** การ์ดในแชต: AI ดูอะไรของงานตัวเองบ้าง */
  function card(m) {
    const h = HEAD.exec(m.content || ''), l = m.look || (h?.[3] != null ? { steps: h[2] ? ['phone', 'tap', 'wide'] : ['phone', 'wide'], n: +h[2] || 0, count: +h[3], round: +h[1] } : null); if (!l) return ''; const pics = l.pics?.length ? l.pics : m.imgs || attImgsOf(m.content || ''), n = l.list?.length ?? l.count ?? 0;
    const end = l.step ? '' : l.end === 'ok' ? `<p class="kd-ok">${ic('check', 'sm')} ${L4('ตรวจแล้ว ไม่มีจุดผิด', 'Checked. Nothing wrong found.')}</p>` : l.end === 'left' ? `<p class="kd-left">${L4('ยังเหลือที่ AI แก้ไม่สำเร็จ', 'Still open after the AI tried')}</p>${rows(l.list)}` : !n ? `<p class="kd-ok">${ic('check', 'sm')} ${L4('ไม่พบจุดผิดจากการวัด', 'Nothing wrong measured')}</p>` : l.list ? `<details><summary>${L4(`พบ ${n} เรื่องให้แก้`, `${n} thing${n > 1 ? 's' : ''} to fix`)}${ic('right', 'sm')}</summary>${rows(l.list)}</details>` : `<p>${L4(`พบ ${n} เรื่องให้แก้`, `${n} thing${n > 1 ? 's' : ''} to fix`)}</p>`;
    return `<div class="msg ai kd-card"><div class="kd-ch">${ic('eye', 'sm')}<b>${L4('AI ดูหน้าเว็บที่ทำ', 'The AI looks at its page')}</b>${l.round > 1 ? `<span>${L4(`รอบ ${l.round}`, `Round ${l.round}`)}</span>` : ''}</div>${pics?.length && !l.step ? `<div class="kd-pics">${pics.slice(0, 2).map((s, i) => `<img src="${esc(s)}" alt="${i ? L4('หน้าเว็บบนจอคอม', 'The page on a computer') : L4('หน้าเว็บบนจอมือถือ', 'The page on a phone')}" loading="lazy">`).join('')}</div>` : ''}<ul class="kd-steps">${l.steps.map(s => `<li>${ic('check', 'sm')}${did(s, l)}</li>`).join('')}${l.step ? `<li class="on"><i></i>${STEP[l.step]()}</li>` : ''}</ul>${end}</div>`;
  }
  const drawCard = m => { const b = $('#cmsgs'), i = IDE.msgs.indexOf(m), el = b?.children[i]; if (el?.classList.contains('kd-card')) el.outerHTML = card(m); else drawAI(); };
  async function userCheck() { // ผู้ใช้กดตรวจเอง: วัดอย่างเดียว ไม่เรียก AI
    if (IDE.busy || S.looking) return; IDE.round = 0; const r = await inspect({ shots: false }); if (!r) return; if (!wide()) setPane('run'); S.rep = r; S.mode = 'check'; draw();
  }
  const fixAll = () => { const l = S.rep.list; setMode(''); codeSend({ own: true, text: L4(`แก้ ${l.length} เรื่องที่ตรวจเจอบนหน้านี้`, `Fix the ${l.length} thing${l.length > 1 ? 's' : ''} found on this page`), block: `\n\n[Kyber Design]\nเปิดหน้า ${S.page} จริงแล้ววัดได้ดังนี้:\n${forAI(l)}\nแก้ให้ครบโดยไม่เปลี่ยนส่วนอื่นของหน้า`, images: [] }); };

  // ---------- แถบเครื่องมือ ----------
  function setMode(m) {
    const old = S.mode; if (old === 'style' && m !== 'style') closeStyle(); if (old === 'cmp') dropCmp(); if (old === 'vers' && S.vers) { post({ op: 'swap', id: 1, v: null }); S.vers = null; } S.mode = m; if (m) S.note = null; if (m !== 'mark') { S.marks = []; post({ op: 'clear' }); }
    post({ op: 'mode', mode: m === 'mark' || m === 'text' ? m : 'off' }); draw(); if (m === 'style') openStyle(); else if (m === 'cmp') openCmp(); else if (m === 'check') { S.rep = null; S.mode = ''; userCheck(); }
  }
  const btn = (k, label, cls = '', dis) => `<button type="button" class="v-btn ${cls}" data-k="${k}"${dis ? ' disabled' : ''}>${label}</button>`;
  const seg5 = (key, cur, label, pic) => `<div class="kd-f"><span>${label}</span><div class="v-seg kd-s5" role="group" aria-label="${label}">${[0, 1, 2, 3, 4].map(i => `<button type="button" data-set="${key}:${i}" aria-pressed="${cur === i}" aria-label="${label} ${i + 1}/5">${svg(pic(i))}</button>`).join('')}</div></div>`;
  function panel() {
    const M = S.marks;
    if (S.mode === 'mark') return (M.length ? `<ol class="kd-list">${M.map(m => `<li><button type="button" class="kd-no" data-go="${m.id}" aria-label="${L4(`เลื่อนไปจุดที่ ${m.no}`, `Go to spot ${m.no}`)}">${m.no}</button><div class="kd-w"><span class="kd-what" data-notr>${esc(name(m))}</span><input class="kd-note" data-note="${m.id}" maxlength="600" value="${esc(m.note)}" placeholder="${L4('อยากให้เปลี่ยนเป็นยังไง', 'What should change?')}" aria-label="${L4(`คำสั่งสำหรับจุดที่ ${m.no}`, `Request for spot ${m.no}`)}" enterkeyhint="send"></div>${m.up ? `<button type="button" class="kd-ib" data-wide="${m.id}" aria-label="${L4('เลือกให้กว้างขึ้น', 'Select a larger part')}" title="${L4('เลือกให้กว้างขึ้น', 'Select a larger part')}">${ic('expand', 'sm')}</button>` : ''}<button type="button" class="kd-ib" data-drop="${m.id}" aria-label="${L4('ยกเลิกจุดนี้', 'Clear this spot')}" title="${L4('ยกเลิกจุดนี้', 'Clear this spot')}">${ic('x', 'sm')}</button></li>`).join('')}</ol><div class="kd-acts">${btn('send', S.busy ? L4('กำลังเตรียม…', 'Preparing…') : L4('ให้ AI แก้', 'Ask the AI'), 'ink', S.busy)}${btn('vers', L4('ขอ 3 แบบ', '3 versions'), '', S.busy || M.length > 1)}${btn('lock', L4('ล็อกไว้', 'Lock'), '', S.busy)}${btn('del', L4('เอาออก', 'Remove'), '', S.busy)}</div>`
      : `<p class="kd-hint">${matchMedia('(hover: hover)').matches ? L4('คลิกหรือลากวงส่วนที่อยากเปลี่ยน วงได้หลายจุด', 'Click a part, or drag a circle around it. You can mark several.') : L4('แตะหรือลากวงส่วนที่อยากเปลี่ยน วงได้หลายจุด · เลื่อนหน้าด้วยสองนิ้ว', 'Tap a part, or draw a circle around it. You can mark several. Scroll with two fingers.')}</p>`) + (S.locks.length ? `<div class="kd-locks">${ic('lock', 'sm')}<span>${L4(`ล็อกไว้ ${S.locks.length} ส่วน`, `${S.locks.length} locked part${S.locks.length > 1 ? 's' : ''}`)}</span><button type="button" class="kd-link" data-k="unlock">${L4('ปลดล็อกทั้งหมด', 'Unlock all')}</button></div>` : '');
    if (S.mode === 'text') return `<p class="kd-hint">${L4('แตะข้อความบนหน้าแล้วพิมพ์ทับได้เลย กด Enter เพื่อบันทึก ไม่ใช้เครดิต AI', 'Tap any text on the page and type over it. Enter saves. No AI cost.')}</p>`;
    if (S.mode === 'vers') { const { list, cur } = S.vers; return `<div class="kd-vers"><div class="v-seg" role="group" aria-label="${L4('แบบให้เลือก', 'Versions')}">${[0, ...list.map((v, i) => i + 1)].map(i => `<button type="button" data-v="${i}" aria-pressed="${cur === i}">${i ? L4(`แบบ ${i}`, `No. ${i}`) : L4('เดิม', 'Now')}</button>`).join('')}</div>${cur && list[cur - 1].name ? `<span class="kd-vn" data-notr>${esc(list[cur - 1].name)}</span>` : ''}</div><div class="kd-acts">${btn('take', L4('ใช้แบบนี้', 'Use this one'), 'ink', !cur)}${btn('close', L4('คงแบบเดิม', 'Keep as it is'))}</div>`; }
    if (S.mode === 'cmp') return `<div class="kd-vers"><div class="v-seg" role="group" aria-label="${L4('เทียบกับ', 'Compare with')}">${[[0, L4('ก่อนแก้ล่าสุด', 'Before the last change')], [1, L4('ตอนเปิดโปรเจกต์', 'When I opened it')]].map(([v, t]) => `<button type="button" data-cmp="${v}" aria-pressed="${!!S.cmpAll === !!v}">${t}</button>`).join('')}</div></div><div class="kd-acts">${btn('undo', L4(`ย้อนการแก้ล่าสุด`, 'Undo the last change'), '', !S.undo.length)}${btn('close', L4('เสร็จ', 'Done'), 'ink')}</div>`;
    if (S.mode === 'check' && S.rep) { const l = S.rep.list; return l.length ? `${rows(l)}<div class="kd-acts">${btn('fix', L4('ให้ AI แก้ทั้งหมด', 'Let the AI fix these'), 'ink')}${btn('close', L4('ปิด', 'Close'))}</div>` : `<p class="kd-hint kd-ok">${ic('check', 'sm')} ${L4(`ตรวจจอมือถือกับจอคอม และลองกด ${S.rep.n} ปุ่มแล้ว ไม่พบจุดผิด`, `Phone and computer sizes checked, ${S.rep.n} button${S.rep.n === 1 ? '' : 's'} pressed. Nothing wrong found.`)}</p>`; }
    if (S.mode !== 'style') return ''; if (!S.look) return `<p class="kd-hint">${L4('กำลังอ่านสีและฟอนต์ของหน้านี้…', 'Reading the colours and fonts of this page…')}</p>`;
    const st = S.st, L = S.look, fonts = new Set(KDK.FONTS.map(f => f[0]));
    return `<div class="kd-style"><link rel="stylesheet" href="${esc(KDK.fontUrl([...fonts], 'Aaกขคง'))}">
      <div class="kd-f kd-wide"><span>${L4('สีหลัก', 'Main colour')}</span>${L.accent ? `<div class="kd-sw" role="group" aria-label="${L4('สีหลัก', 'Main colour')}">${[L.accent, ...SWATCH.filter(c => c !== L.accent)].map((c, i) => `<button type="button" data-set="accent:${i ? c : ''}" style="--c:${esc(c)}" aria-pressed="${i ? st.accent === c : !st.accent}" aria-label="${i ? c : L4('สีเดิม', 'Current colour')}"></button>`).join('')}<label class="kd-own" style="--c:${esc(st.accent || L.accent)}"><input type="color" value="${esc(st.accent || L.accent)}" aria-label="${L4('เลือกสีเอง', 'Pick any colour')}">${ic('palette', 'sm')}</label></div>` : `<p class="kd-hint">${L4('หน้านี้ใช้แต่ขาวดำ ยังไม่มีสีหลักให้เปลี่ยน', 'This page is black and white, so there is no main colour to change yet')}</p>`}</div>
      <div class="kd-f kd-wide"><span>${L4('ฟอนต์', 'Font')}</span><div class="kd-fonts" role="group" aria-label="${L4('ฟอนต์', 'Font')}"><button type="button" data-set="font:" aria-pressed="${st.font == null}"><b>${L4('เดิม', 'Now')}</b><small data-notr>${esc(L.fonts.body.slice(0, 22))}</small></button>${KDK.FONTS.map((f, i) => `<button type="button" data-set="font:${i}" aria-pressed="${st.font === i}"><b style="font-family:'${f[0]}'">กขค Aa</b><small data-notr>${f[0]}</small></button>`).join('')}</div></div>
      ${seg5('round', st.round ?? 2, L4('ความโค้ง', 'Corners'), i => `<path d="M5 20V${5 + i * 3.2}${i ? `A${i * 3.2} ${i * 3.2} 0 0 1 ${5 + i * 3.2} 5` : ''}H20"/>`)}${seg5('space', st.space ?? 2, L4('ระยะห่าง', 'Spacing'), i => `<path d="M5 ${12 - 2 - i * 1.8}h14M5 12h14M5 ${12 + 2 + i * 1.8}h14"/>`)}
      <div class="kd-f"><span>${L4('โทน', 'Tone')}</span><div class="v-seg" role="group" aria-label="${L4('โทน', 'Tone')}">${[['', L4('เดิม', 'Now')], ['light', L4('สว่าง', 'Light')], ['dark', L4('มืด', 'Dark')]].map(([v, t]) => `<button type="button" data-set="tone:${v}" aria-pressed="${(st.tone || '') === v}">${t}</button>`).join('')}</div></div></div>
      <div class="kd-acts">${btn('reset', L4('คืนค่าเดิม', 'Reset'), '', !Object.keys(st).length)}${btn('close', L4('เสร็จ', 'Done'), 'ink')}</div>`;
  }
  const TOOLS = () => [['mark', LASSO, L4('วงแก้', 'Mark')], ['text', TYPE, L4('ข้อความ', 'Text')], ['style', ic('palette'), L4('สไตล์', 'Style')], ['check', ic('eye'), L4('ตรวจ', 'Check')], ['cmp', ic('compare'), L4('เทียบ', 'Compare')]];
  function draw() {
    const el = $('#kd'); if (!el) return; el.hidden = !live(); if (el.hidden) return; const a = document.activeElement, id = el.contains(a) && a.dataset.note, sel = id ? [a.selectionStart, a.selectionEnd] : null, top = el.querySelector('.kd-p')?.scrollTop || 0, fx = el.querySelector('.kd-fonts')?.scrollLeft || 0;
    if (S.looking) { el.innerHTML = `<div class="kd-bar kd-run" role="status"><i></i>${STEP[S.looking]()}…</div>`; return; }
    $('.ide')?.toggleAttribute('data-kdon', !!S.mode); const p = panel(), n = S.note; el.innerHTML = `${n ? `<div class="kd-p kd-msg ${n.bad ? 'bad' : ''}"><span>${esc(n.text)}</span>${(n.acts || []).map(([k, t]) => `<button type="button" class="kd-link" data-k="${k}">${t}</button>`).join('')}<button type="button" class="kd-ib" data-k="nonote" aria-label="${L4('ปิดข้อความ', 'Dismiss')}">${ic('x', 'sm')}</button></div>` : ''}${p ? `<div class="kd-p">${p}</div>` : ''}<div class="kd-bar" role="toolbar" aria-label="Kyber Design"><b class="kd-nm">Kyber Design</b>${TOOLS().map(([k, i, t]) => `<button type="button" data-tool="${k}" aria-pressed="${S.mode === k || (k === 'mark' && S.mode === 'vers')}"${k === 'cmp' && !canCmp() ? ` disabled title="${L4('ยังไม่มีการแก้ให้เทียบ', 'No changes to compare yet')}"` : ''}>${i}<span>${t}</span></button>`).join('')}<button type="button" data-k="undo" class="kd-un" aria-label="${L4('ย้อนการแก้ล่าสุด', 'Undo the last change')}" title="${S.undo.length ? esc(L4('ย้อน: ', 'Undo: ') + S.undo.at(-1).label) : ''}"${S.undo.length && !S.busy ? '' : ' disabled'}>${ic('undo')}</button></div>`;
    if (sel) { const x = $(`#kd [data-note="${id}"]`); x?.focus({ preventScroll: true }); try { x?.setSelectionRange(...sel); } catch { /* ช่องหายไปแล้ว */ } } const q2 = el.querySelector('.kd-p:last-of-type'); if (q2) q2.scrollTop = top; const f = el.querySelector('.kd-fonts'); if (f) f.scrollLeft = fx; requestAnimationFrame(() => { fitOut(); fitCmp(); });
  }
  const pick = v => { const [k, x] = v.split(':'); if (!x) delete S.st[k]; else S.st[k] = k === 'accent' || k === 'tone' ? x : +x; if ((k === 'round' || k === 'space') && S.st[k] === 2) delete S.st[k]; S.st = { ...S.st }; restyle(); };
  function click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, k = d.k;
    if (d.tool) return setMode(S.mode === d.tool || (d.tool === 'mark' && S.mode === 'vers') ? '' : d.tool); if (d.set != null) return pick(d.set); if (d.v != null) return view(+d.v); if (d.cmp != null) { S.cmpAll = !!+d.cmp; return openCmp(); }
    if (d.go) return post({ op: 'focus', id: +d.go }); if (d.wide) return post({ op: 'wider', id: +d.wide });
    if (d.drop) { S.marks = S.marks.filter(m => m.id !== +d.drop); S.marks.forEach((m, i) => { m.no = i + 1; }); post({ op: 'drop', id: +d.drop }); return draw(); }
    if (k === 'send') send(); else if (k === 'vers') send('vers'); else if (k === 'lock') lock(); else if (k === 'del') remove(); else if (k === 'unlock') { S.locks = []; saveLocks(); draw(); } else if (k === 'take') take().catch(x => toast(x.message, 'bad')); else if (k === 'close') setMode(''); else if (k === 'reset') { S.st = {}; restyle(); } else if (k === 'fix') fixAll(); else if (k === 'aistyle') aiStyle(); else if (k === 'undo') { S.note = null; setMode(''); undo(); } else if (k === 'cmp') setMode('cmp'); else if (k === 'nonote') { S.note = null; draw(); }
  }
  function mount() {
    const out = $('#out'); if (!out) return; let el = $('#kd'); if (!el) { el = Object.assign(document.createElement('div'), { id: 'kd', className: 'kd' }); el.onclick = click; el.onkeydown = e => { if (e.target.dataset.note && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } else if (e.key === 'Escape' && S.mode) { e.stopPropagation(); setMode(''); } }; let t = 0; el.oninput = e => { if (e.target.dataset.note) { const m = S.marks.find(x => x.id === +e.target.dataset.note); if (m) m.note = e.target.value; } else if (e.target.type === 'color') { const v = e.target.value; clearTimeout(t); t = setTimeout(() => pick('accent:' + v), 90); } }; }
    if (out.nextElementSibling !== el) out.after(el);
  }
  /** หน้าตัวอย่างเพิ่งรันใหม่ (page = ไฟล์ HTML ที่แสดง หรือ null) */
  function ran(page) {
    if (S.pid !== IDE.pid) { S.pid = IDE.pid; Object.assign(S, { undo: [], marks: [], mode: '', note: null, first: texts(), task: null, key: '', cmpAll: false }); try { S.locks = JSON.parse(localStorage.getItem(lockKey()) || '[]').filter(l => l?.sel && has(l.path)); } catch { S.locks = []; } }
    S.page = page || ''; S.ready = false; S.marks = []; S.vers = null; S.inl = null; dropCmp(); if (S.mode !== 'style' && S.mode !== 'mark' && S.mode !== 'text') S.mode = ''; mount(); draw();
  }
  function reset() { clearTimeout(S.saveT); S.saveT = 0; dropCmp(); Object.assign(S, { pid: null, page: '', mode: '', marks: [], undo: [], locks: [], note: null, vers: null, task: null, base: null, out: null, first: null, looking: '' }); IDE.over = null; }
  const has1 = () => S.mode === 'mark' && S.marks.length > 0;
  return { hear, ran, reset, begin, finish, check, card, isCheck: m => !!m.look || (m.role === 'user' && HEAD.exec(m.content || '')?.[3] != null), marked: has1, send, lockText, guard, fit: fitCmp, able: page => !!page && !window.DEMO, S };
})();
