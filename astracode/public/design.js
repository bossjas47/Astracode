// Kyber Design ส่วนหน้าจอ (โหลดพร้อมโปรเจกต์ใน code.js: kdLoad) · เครื่องมืออ่าน/แก้ไฟล์อยู่ใน designkit.js
// วงส่วนที่อยากเปลี่ยนบนหน้าตัวอย่างแล้วสั่ง AI · แก้ข้อความ สี ฟอนต์ ระยะเองโดยไม่เรียก AI · AI เปิดดูหน้าที่ตัวเองทำ วัด กดปุ่ม แล้วแก้ก่อนส่งงาน
if (typeof frameFeed === 'function') window.KD = (() => { // แท็บที่เปิดค้างไว้ก่อนมี frameFeed (app.js): หน้าตัวอย่างเปิดได้ตามเดิม เครื่องมือแต่งหน้ากลับมาเมื่อโหลดหน้าใหม่
  const wide = () => !isPhone(), flat = s => String(s ?? '').replace(/\s+/g, ' ').trim(), nap = ms => new Promise(r => setTimeout(r, ms));
  const svg = d => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const LASSO = svg('<path d="M12 4.5c5 0 8.8 2.2 8.8 5.4S17 15.3 12 15.3 3.2 13.1 3.2 9.9 7 4.5 12 4.5Z" stroke-dasharray="3.4 3"/><path d="M8.6 15.2c-1.4 1.5-.5 4.1 1.9 4.1"/>'), TYPE = svg('<path d="M5 7V5h14v2M12 5v14M9.5 19h5"/>');
  const settled = async o => { for (let i = 0; i < 24 && o.pending; i++) await nap(200); for (let i = 0; i < 30 && o.loading; i++) await nap(200); };

  // ---------- โปรเจกต์ในหน้า Code ----------
  const CODE = {
    code: true, shown: true, get key() { return IDE.pid; }, get gen() { return IDE.gen; }, get frame() { return IDE.frame; }, get stage() { return $('#out'); }, get under() { return $('#out'); }, get shell() { return $('.ide'); }, get list() { return $('#cmsgs'); },
    get msgs() { return IDE.msgs; }, get busy() { return !!IDE.busy; }, get halted() { return IDE.round === 99; }, get cloud() { return !!IDE.cloud; }, get model() { return me.models.find(x => x.id === +$('#cmodel')?.value) || startModel(); }, get dev() { return IDE.dev; }, set dev(v) { IDE.dev = v; },
    paths: () => [...IDE.files.keys()].filter(p => !isImg(p) && !isDataBin(IDE.files.get(p))), content: p => content(p), has: p => has(p), del: async p => { await delFile(p); dropFile(p); }, write: l => writeFiles(l), build: p => buildHtml(p),
    over(m) { IDE.over = m && new Map([...m, ...[...IDE.files].filter(([p]) => !m.has(p) && (isImg(p) || isDataBin(IDE.files.get(p))))]); }, // รูปและไฟล์ไบนารีใช้ของปัจจุบัน
    run: forAI => run(forAI), get built() { return IDE.built; }, show: p => { IDE.show = p; }, get lost() { return !!IDE.feed?.lost; }, ready: () => settled(IDE), fit: () => fitOut(), shot: o => shot(o), logs: () => IDE.logs, pane: p => { if (!wide()) setPane(p); }, say: o => codeSend(o), redraw: () => drawAI(), status: t => setStatus(t), unapply: m => { delete m._prev; m.applied = null; saveApplied(m); },
    async open(dev) { IDE.dev = dev; await run(true); await settled(IDE); }, ask: null, note: '',
  };

  // ---------- Artifact และ Canvas ในแชต: หน้าเดียวจบในไฟล์เดียว บันทึกแล้วเป็นเวอร์ชันใหม่ของ Artifact ----------
  let A = null, over = null, away = false; const PAGE = 'index.html';
  const instrument = (h, gl) => { const three = is3D(h); h = nameScripts(h, PAGE); h = KDK.mark(/^\s*<svg/i.test(h) ? `<!doctype html><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">${h}</body>` : h); const add = STORAGE_SHIM + (gl ? KEEP_GL : '') + CAPTURE + KDK.script() + (three ? k3Tag() + REL : ''); return intoHead(h, add); };
  /** หน้าหนึ่งใน iframe ที่เราคุม: ส่ง HTML เข้าไปเมื่อพร้อม เก็บข้อความคอนโซล รับภาพ · at = ตัวเลือกของ frameFeed (ที่อยู่ของหน้า และหน้าอื่นของงานเดียวกัน) · at.again = หน้าโหลดตัวเองใหม่ */
  function sheetOf(f, html, at, onkd) {
    const P = { f, logs: [], pending: true, loading: true, shotOk: null, feed: frameFeed(f, { ...at, html(p, moved) { P.pending = false; if (moved) { P.loading = true; P.shotOk?.({ err: 'หน้าเปลี่ยนไปแล้ว' }); P.shotOk = null; at.again?.(); } return html; }, say(t, k) { if (k === 'error') P.logs.push({ type: k, msg: t }); else at.say?.(t); } }) };
    P.on = e => { if (e.source !== f.contentWindow) return; const d = e.data || {}; P.feed.on(d); if (d.loaded) P.loading = false; if (d.kd) onkd(d.kd); if ('shotResult' in d) { P.shotOk?.(d); P.shotOk = null; } if (d.log && P.logs.length < 300 && !/^Failed to fetch resource/.test(d.msg)) P.logs.push({ type: d.log, msg: String(d.msg) }); };
    P.shot = o => new Promise(ok => { const t = setTimeout(() => { P.shotOk = null; ok({ err: 'จับภาพไม่ทัน' }); }, 12000); P.shotOk = d => { clearTimeout(t); ok({ img: d.shotResult, text: d.text, err: d.err }); }; f.contentWindow.postMessage({ ...o, shot: 1 }, '*'); });
    P.close = () => removeEventListener('message', P.on); addEventListener('message', P.on); P.feed.start(); return P;
  }
  const ARTF = { src: '/api/artifacts/frame' };
  let sheet1 = null, saving = Promise.resolve();
  /** หน้าที่มาเป็นก้อนโค้ด: บอก AI ว่ามาจากไฟล์ไหน ให้ส่งชื่อไฟล์เดิมกลับมา แถบงานจึงนับเป็นรุ่นถัดไปของหน้าเดียวกัน */
  function loose() {
    const p = window.WP?.piece(), mine = A?.mine, many = !mine && p?.used.length; return (many ? `หน้านี้รวมจากไฟล์ ${[p.path || 'HTML', ...p.used].join(', ')} ที่คุณตอบในแชตนี้ เลขบรรทัดข้างล่างนับจากหน้าที่รวมแล้ว แก้เฉพาะไฟล์ที่ต้องแก้ ตอบไฟล์ละบล็อก เป็นเนื้อหาทั้งไฟล์และใช้ชื่อไฟล์เดิม เช่น \`\`\`${p.used[0].split('.').pop()} file=${p.used[0]}\n`
      : `หน้านี้คือโค้ด HTML ล่าสุดที่คุณตอบในแชตนี้ ให้ตอบกลับเป็น HTML ทั้งไฟล์ที่แก้แล้วในบล็อก \`\`\`html${p?.path ? ' file=' + p.path : ''} บล็อกเดียว\n`) + (mine ? `[โค้ดปัจจุบันที่ผู้ใช้แก้เองแล้ว]\n${A.html}\n` : '');
  }
  const ART = {
    code: false, /* ที่อยู่ของหน้าในกรอบ: ก้อนโค้ดในแชตอาจเป็นหนึ่งในหลายหน้าของเว็บเดียวกัน ลิงก์จึงเปิดหน้านั้นในแถบงาน */ get at() { const w = window.WP; return A?.id ? ARTF : { page: w?.piece?.()?.path, near: true, pages: w?.pages, go: w?.go }; }, get lost() { return !!sheet1?.feed.lost; }, get key() { return A?.key; }, get gen() { return chat.id; }, get frame() { return A && (away || !$('#canvas')?.hidden) ? $('#cv-f') : null; }, get shown() { return !$('#cv-f')?.hidden; }, get stage() { return $('#cv-fr'); }, get under() { return $('#canvas .cv-b'); }, get shell() { return $('#canvas'); }, get list() { return $('#msgs'); },
    get msgs() { return chat.msgs; }, get busy() { return !!chat.busy; }, get halted() { return false; }, cloud: false, get model() { return curModel(); }, get dev() { return devState; }, set dev(v) { Object.assign(devState, v); },
    paths: () => A ? [PAGE] : [], has: p => p === PAGE && !!A, content: () => over?.get(PAGE) ?? A?.html ?? '', del: async () => {}, over(m) { over = m; }, build() { return instrument(this.content()); }, write: l => { const f = l.find(x => x.path === PAGE); return f ? save(f.content) : null; },
    async run() { if (!A || window.DEMO) return; const a = A; if (is3D(A.html)) await k3Load(); if (A !== a) return; sheet1?.close(); sheet1 = sheetOf($('#cv-f'), this.built = instrument(A.html), { ...this.at, say: t => toast(t), again: () => art.ran(PAGE) }, d => art.hear(d)); art.ran(PAGE); }, ready: () => sheet1 ? settled(sheet1) : null, fit: () => fitDevice(), shot: o => sheet1 ? sheet1.shot(o) : {}, logs: () => sheet1?.logs || [],
    pane: p => { const c = $('#canvas'); if (!c || !A) return; if (p === 'ai') { away = !c.hidden && matchMedia('(max-width: 899px)').matches; if (away) c.hidden = true; } else if (away) { away = false; c.hidden = false; devWatch(); } },
    /* มือถือ: แผงเต็มจอ จึงสลับไปดูคำตอบแล้วกลับมาเอง */ tell: o => send({ own: o }), say: async o => { const j = chat.artJob; await send({ own: o }); if (chat.artJob !== j) await chat.artJob?.made; }, redraw: () => renderAll(), status: () => {}, unapply: () => {},
    /* กำลังดูเวอร์ชันเก่าอยู่ */ get old() { return !!A?.id && !!chat.art && chat.artV !== chat.art.ver; }, get mine() { return !!A?.mine; }, async mended(id, ver, was, html) { await api('/artifacts/' + id, { method: 'PUT', body: { html, into: ver, mend: 1 } }); if (A?.id === id && A.html === was) { A.html = chat.cvCode = html; const c = $('#cv-c code'); if (c) c.innerHTML = hlCode(html, 'html'); } },
    get note() { return this.noteOf(A?.id); },
    /* id มาจากคนเรียก: ตอนตรวจงานเอง แผงอาจปิดอยู่ (มือถือ) หรือเปิดหน้าอื่นค้างไว้ */ noteOf: (id, look) => id ? `${PAGE} คือ HTML ของ Artifact id=${id} แก้ด้วยเครื่องมือ artifact: ส่ง id=${id} กับ edits=[{old_string, new_string}] ${look ? 'เรียก artifact read=true ก่อนถ้าไม่เห็นโค้ดปัจจุบัน แล้วคัดลอก old_string ให้ตรงตัว' : 'คัดลอก old_string จาก HTML ด้านล่างให้ตรงตัว'} ห้ามสร้าง Artifact ใหม่${A?.id === id && A.mine ? ' ผู้ใช้แก้หน้านี้เองหลังจากที่คุณทำ ถ้าต้องดูส่วนอื่นให้เรียก artifact read=true ก่อน' : ''}\n` : loose(),
  };
  const titleOf = h => flat(/<title[^>]*>([^<]{1,80})/i.exec(h)?.[1] || /<h1[^>]*>([\s\S]{1,200}?)<\/h1>/i.exec(h)?.[1]?.replace(/<[^>]+>/g, '') || 'Artifact').slice(0, 80);
  function save(html, force) { // เก็บเป็นเวอร์ชันใหม่ · แก้ต่อเนื่องในช่วงเดียวกันรวมเป็นเวอร์ชันเดียว
    const a = A; if (!a || (html === a.html && !force)) return saving; a.html = html; chat.cvCode = html; const c = $('#cv-c code'); if (c) c.innerHTML = hlCode(html, 'html');
    saving = saving.catch(() => {}).then(async () => {
      if (!a.id && !me?.plan?.artifacts) { a.mine = 1; return; } // แพลนที่ไม่มี Artifact: แก้และดาวน์โหลดได้ แต่ไม่เก็บในบัญชี
      const r = a.id ? await api('/artifacts/' + a.id, { method: 'PUT', body: { html, into: a.mine || undefined } }) : await api('/artifacts', { method: 'POST', body: { html, title: titleOf(html), chat_id: chat.id || undefined } });
      if (!a.id) { a.id = r.id; toast(L4('เก็บเป็น Artifact แล้ว', 'Saved as an Artifact'), 'ok'); } a.mine = r.ver; if (A !== a) return; chat.art = { ...(chat.art || { title: r.title, share_token: null }), id: a.id, ver: r.ver, versions: r.versions }; chat.artV = r.ver; artHead(); window.WP?.soon();
    }); return saving;
  }

  // ---------- เครื่องมือทั้งชุด (H = ที่ทำงาน) ----------
  const make = H => {
  const S = { page: '', mode: '', marks: [], undo: [], locks: [], wait: new Map(), seq: 0, first: null, pid: null };
  const E = q => S.el?.querySelector(q) || null, vision = () => !!H.model?.vision, live = () => !!H.frame && H.shown && !!S.page && !window.DEMO;

  // ---------- คุยกับหน้าตัวอย่าง ----------
  const post = (d, f = H.frame) => f?.contentWindow?.postMessage({ kd: d }, '*');
  const ask = (d, ms = 4000, f = H.frame) => new Promise(ok => { const re = ++S.seq, t = setTimeout(() => { S.wait.delete(re); ok(null); }, ms); S.wait.set(re, v => { clearTimeout(t); ok(v?.error ? null : v); }); post({ ...d, re }, f); });
  /** หน้าในกรอบเปลี่ยนไปแล้ว: คำถามที่ค้างอยู่ไม่มีใครตอบ เลิกรอทันที */
  const gone = () => { for (const f of [...S.wait.values()]) f(null); S.wait.clear(); };
  function hear(d) { // ข้อมูลจากหน้าตัวอย่างเชื่อไม่ได้ (โค้ดของโปรเจกต์รันอยู่ในนั้น): ใช้เป็นข้อความเท่านั้น และ esc ทุกครั้งที่แสดง
    if (!d || typeof d !== 'object') return;
    if (d.op === 'reply') { const f = S.wait.get(d.re); S.wait.delete(d.re); f?.(d.v); }
    else if (d.op === 'hi') { S.ready = true; S.three = !!d.three; tellLocks(); if (S.mode === 'mark' || S.mode === 'text') post({ op: 'mode', mode: S.mode }); }
    else if (d.op === 'pick' && S.mode === 'mark' && d.mark?.els?.length) { const old = S.marks.find(m => m.id === d.mark.id), m = { ...d.mark, note: old?.note || '' }; if (old) S.marks[S.marks.indexOf(old)] = m; else S.marks.push(m); S.note = null; S.cur = m.id; draw(); if (!old && matchMedia('(hover: hover)').matches) E(`[data-note="${m.id}"]`)?.focus({ preventScroll: true }); }
    else if (d.op === 'again') { S.cur = +d.id; draw(); E(`[data-note="${+d.id}"]`)?.focus({ preventScroll: true }); }
    else if (d.op === 'full') toast(L4('วงได้ครั้งละ 8 จุด', 'Up to 8 spots at a time'));
    else if (d.op === 'esc') setMode('');
    else if (d.op === 'text') saveText(d);
    else if (d.op === 'notext') toast(L4('ตรงนี้ไม่มีข้อความให้แก้', 'There is no text to edit here'));
    else if (d.op === 'scroll') { S.y = +d.y || 0; place(); S.old?.contentWindow?.postMessage({ kd: { op: 'scroll', y: S.y, x: +d.x || 0 } }, '*'); }
  }
  addEventListener('message', e => { if (S.old && e.source === S.old.contentWindow) S.oldFeed.on(e.data); });

  // ---------- ไฟล์ และการย้อน ----------
  const texts = () => new Map(H.paths().map(p => [p, H.content(p)]));
  const keep = (label, files, ai) => { if (!files.length) return; S.undo.push({ label, files, ai }); if (S.undo.length > 20) S.undo.shift(); };
  const write = async (list, label) => { const pid = H.key, was = list.map(f => ({ path: f.path, prev: H.has(f.path) ? H.content(f.path) : null })); await H.write(list); if (S.pid === pid) { if (label) keep(label, was); fresh(); } };
  async function undo() {
    const u = S.undo.pop(); if (!u || S.busy) return; S.busy = true; draw();
    try {
      closeStyle(); const back = u.files.filter(f => f.prev != null), gone = u.files.filter(f => f.prev == null && H.has(f.path)); if (back.length) await H.write(back.map(f => ({ path: f.path, content: f.prev }))); for (const f of gone) await H.del(f.path);
      for (const m of u.ai || []) H.unapply(m); fresh(); if (gone.length) refresh(); if (u.ai?.length) H.redraw(); toast(L4('ย้อนแล้ว: ' + u.label, 'Undone: ' + u.label), 'ok');
    } catch (x) { S.undo.push(u); toast(x.message, 'bad'); }
    S.busy = false; await H.run();
  }
  /** เริ่มคำสั่งใหม่ของผู้ใช้ / จบงานทั้งหมดของคำสั่งนั้น: จำไฟล์ก่อนแก้ไว้เทียบและย้อน */
  function begin(refs) { finish(); S.task = { files: texts(), at: H.msgs.length, pid: H.key, refs, only: S.only }; S.only = null; fresh(); }
  function finish() {
    const t = S.task; S.task = null; if (!t || t.pid !== H.key) return; const now = texts(), list = []; for (const [p, s] of t.files) if (now.get(p) !== s) list.push({ path: p, prev: s }); for (const p of now.keys()) if (!t.files.has(p)) list.push({ path: p, prev: null });
    keep(L4('งานของ AI', 'AI work'), list, H.msgs.slice(t.at).filter(m => m._prev?.length)); draw();
  }

  // ---------- ล็อกบางส่วน ----------
  const kIn = (html, sel) => { try { const v = new DOMParser().parseFromString(KDK.mark(html), 'text/html').querySelector(sel)?.getAttribute('data-kd'); return v == null ? null : +v; } catch { return null; } }, kOf = l => kIn(H.content(l.path), l.sel);
  const slice = l => { if (!H.has(l.path)) return ''; const k = kOf(l), h = H.content(l.path), t = k == null ? null : KDK.tags(h).find(x => x.k === k); return t ? h.slice(t.a, t.e) : ''; };
  const stored = key => { try { return JSON.parse(localStorage.getItem('kdLocks:' + key) || '[]').filter(l => l?.sel); } catch { return []; } }, locksOf = key => key === H.key && S.pid === key ? S.locks : stored(key);
  /** ผู้ใช้แก้หน้าเอง: ของที่ล็อกไว้คือหน้าตาล่าสุดที่ผู้ใช้เห็น */
  const fresh = () => { if (!S.locks.length || H.old) return; for (const l of S.locks) l.html = slice(l) || l.html; saveLocks(); };
  /** ใส่ส่วนที่ล็อกไว้คืนใน HTML ที่ AI ส่งมา · n = คืนกี่ส่วน, lost = หาส่วนนั้นไม่เจอแล้ว */
  function hold(html, locks) {
    let n = 0, lost = 0; for (const l of locks) { if (!l.html || html.includes(l.html)) continue; const k = kIn(html, l.sel), t = k == null ? null : KDK.tags(html).find(x => x.k === k), same = t && /^<([\w-]+)/.exec(html.slice(t.a))?.[1].toLowerCase() === /^<([\w-]+)/.exec(l.html)?.[1].toLowerCase(), next = same ? KDK.setParts(html, [k], l.html) : null; if (next) { html = next; n++; } else lost++; }
    return { html, n, lost };
  }
  const heldSay = (n, lost) => { if (n) toast(L4(`คืนส่วนที่ล็อกไว้ ${n} ส่วนให้เหมือนเดิมแล้ว`, `Put ${n} locked part${n > 1 ? 's' : ''} back as it was`), 'ok'); if (lost) toast(L4(`หาส่วนที่ล็อกไว้ ${lost} ส่วนไม่เจอในหน้าใหม่ กดเทียบแล้วย้อนได้`, `${lost} locked part${lost > 1 ? 's are' : ' is'} not on the new page. Use Compare to undo.`), 'bad'); };
  const lockKey = () => 'kdLocks:' + H.key, saveLocks = () => { try { S.locks.length ? localStorage.setItem(lockKey(), JSON.stringify(S.locks)) : localStorage.removeItem(lockKey()); } catch { /* ไม่มีที่เก็บ */ } tellLocks(); };
  const tellLocks = () => post({ op: 'locks', list: S.locks.filter(l => l.path === S.page).map(l => ({ sel: l.sel })) });
  const lockText = () => S.locks.length ? `\n\n[Kyber Design]\nผู้ใช้ล็อกส่วนเหล่านี้ไว้ ห้ามแก้ทั้ง HTML และหน้าตา:\n${S.locks.map(l => `- ${l.path} ${l.sel} (${l.what})`).join('\n')}` : '';
  /** AI แก้ส่วนที่ล็อกไว้: ใส่ของเดิมคืนในไฟล์ */
  async function guard() {
    const fix = []; let n = 0, lost = 0; for (const p of new Set(S.locks.map(l => l.path))) { if (!H.has(p)) continue; const r = hold(H.content(p), S.locks.filter(l => l.path === p)); n += r.n; lost += r.lost; if (r.n) fix.push({ path: p, content: r.html }); }
    if (n) await H.write(fix); heldSay(n, lost); return n;
  }

  // ---------- เรียกชื่อส่วนที่วง ----------
  const KIND = { button: ['ปุ่ม', 'Button'], a: ['ลิงก์', 'Link'], img: ['รูป', 'Picture'], svg: ['ไอคอน', 'Icon'], canvas: ['ภาพวาด', 'Drawing'], video: ['วิดีโอ', 'Video'], input: ['ช่องกรอก', 'Field'], textarea: ['ช่องกรอก', 'Field'], select: ['ช่องเลือก', 'Menu'], nav: ['แถบเมนู', 'Menu bar'], header: ['ส่วนหัว', 'Header'], footer: ['ส่วนท้าย', 'Footer'], form: ['ฟอร์ม', 'Form'], ul: ['รายการ', 'List'], ol: ['รายการ', 'List'], li: ['ข้อในรายการ', 'List item'], table: ['ตาราง', 'Table'], section: ['ส่วน', 'Section'], body: ['ทั้งหน้า', 'Whole page'], part: ['ชิ้น 3 มิติ', '3D part'], p: ['ข้อความ', 'Text'], label: ['ป้าย', 'Label'] };
  const kind = e => L4(...(/^h[1-6]$/.test(e.tag) ? ['หัวข้อ', 'Heading'] : KIND[e.tag] || ['กล่อง', 'Block']));
  const name = m => { const e = m.els[0], t = flat(e.p3 ? e.p3.name || (e.p3.path?.length ? `${e.p3.kind} · ${e.p3.path.at(-1)}` : e.p3.kind) : e.text).slice(0, 34); return m.els.length > 1 ? L4(`${m.els.length} ชิ้น`, `${m.els.length} parts`) + (t ? ` “${t}”…` : '') : kind(e) + (t && e.tag !== 'body' ? ` “${t}”` : ''); };
  const lineAt = k => { const h = S.src ?? H.content(S.page), t = k == null ? null : KDK.tags(h).find(x => x.k === k); return t ? KDK.lineOf(h, t.a) : 0; };
  const at = e => { const n = lineAt(e.k); return n ? `${S.page} บรรทัด ${n}${e.exact ? '' : ' (ชิ้นนี้สร้างด้วยสคริปต์ อยู่ในแท็กบรรทัดนี้)'}` : 'สร้างด้วยสคริปต์'; };
  const cssAt = m => { const out = []; for (const r of m.rules || []) { const p = String(r.f).startsWith('#') ? S.page : String(r.f); if (!H.has(p)) continue; const i = H.content(p).indexOf(r.s); out.push(`${p}${i >= 0 ? ':' + KDK.lineOf(H.content(p), i) : ''} ${r.s}${r.m ? ` @media ${r.m}` : ''}`); } return [...new Set(out)].slice(-8).join(' · '); };
  const source = (m, max) => m.els.map(e => { const t = e.exact ? KDK.tags(H.content(S.page)).find(x => x.k === e.k) : null; return t ? H.content(S.page).slice(t.a, t.e) : e.html; }).join('\n').slice(0, max);
  /** ชิ้นส่วนในฉาก 3 มิติ: ชื่อ บรรทัดที่สร้าง และโค้ดตรงนั้น · ข้อมูลมาจากหน้าตัวอย่าง ใช้เป็นข้อความเท่านั้น */
  const num3 = l => Array.isArray(l) && l.length === 3 ? l.map(x => +(+x).toPrecision(3)).join(' × ') : '', at3 = p => p.line && srcAt(p.line, H.built, H.has, H.content);
  const brief3 = list => {
    const seen = new Map(), say = list.map(({ p3: p }) => { const w = at3(p), same = +p.line?.same || 1; if (w) { const s = seen.get(w.path) || new Set(); seen.set(w.path, s); for (let n = Math.max(1, w.line - 1); n < w.line + 7; n++) s.add(n); }
      return `${p.name ? `"${flat(p.name).slice(0, 60)}"` : 'ชิ้นที่ยังไม่มีชื่อ'}${p.path?.length ? ` ใน ${p.path.map(x => flat(x).slice(0, 60)).join(' › ')}` : ''} · ${flat(p.kind).slice(0, 40)}${+p.parts > 1 ? ` ${+p.parts} ชิ้น` : ''}${p.hex ? ` สี ${flat(p.hex).slice(0, 9)}` : ''}${num3(p.size) ? ` · กว้าง × สูง × ลึก ${num3(p.size)}` : ''}${num3(p.mid) ? ` · กลางชิ้นอยู่ที่ (${num3(p.mid).replace(/ × /g, ', ')})` : ''}${+p.inst >= 0 && p.of ? ` · ตัวที่ ${+p.inst + 1} จาก ${+p.of} ของ InstancedMesh` : ''}${w ? ` · สร้างที่ ${w.path} บรรทัด ${w.line}${p.line.fn ? ` (${flat(p.line.fn).slice(0, 60)})` : ''}${same > 1 ? ` บรรทัดนี้สร้าง ${same} ชิ้น` : ''}` : ''}`; });
    let left = 40; const code = [...seen].map(([path, s]) => { const L = H.content(path).split('\n'); return `  ${path}:\n${[...s].sort((a, b) => a - b).filter(n => n <= L.length && left-- > 0).map(n => `    ${n}| ${L[n - 1].slice(0, 220)}`).join('\n')}`; }).join('\n');
    return say.join('\n  + ') + (code ? '\n' + code : '');
  };
  const brief = (m, max = 700) => m.els[0].p3 ? `จุด ${m.no}: ชิ้นส่วนในฉาก 3 มิติ ${brief3(m.els)}` : `จุด ${m.no}: ${m.els.map(e => `<${e.tag}${e.cls ? ` class="${e.cls}"` : ''}>${e.text ? ` "${flat(e.text).slice(0, 60)}"` : ''}`).join(' + ')}\n  ที่อยู่: ${at(m.els[0])} · ${m.els.map(e => e.sel).join(' , ')}\n  ขนาด ${Math.round(m.box.w)}×${Math.round(m.box.h)} px บนจอกว้าง ${m.vw} px · ${Object.entries(m.css || {}).map(([k, v]) => `${k}: ${v}`).join('; ')}${cssAt(m) ? `\n  CSS ที่มีผล: ${cssAt(m)}` : ''}\n  HTML: ${source(m, max)}`;

  // ---------- ส่งจุดที่วงให้ AI ----------
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function crop(list) { // ภาพเฉพาะบริเวณที่วง พร้อมกรอบและเลขกำกับ
    const y1 = Math.max(0, Math.min(...list.map(m => m.box.y)) - 110), y2 = Math.max(...list.map(m => m.box.y + m.box.h)) + 110, tall = Math.min(Math.ceil(Math.max(y2, list[0].vh)), 7000), ratio = Math.min(1.4, 5600 / tall), s = await H.shot({ ratio, tall }); if (!s.img) return null;
    try {
      const im = await load(s.img), h = Math.min(y2, im.height / ratio) - y1, w = im.width / ratio; if (h < 20) return null; const k = Math.min(1.4, 1300 / w, 1400 / h), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(w * k); c.height = Math.round(h * k); g.drawImage(im, 0, y1 * ratio, w * ratio, h * ratio, 0, 0, c.width, c.height);
      for (const m of list) { const x = m.box.x * k, y = (m.box.y - y1) * k, a = m.box.w * k, b = m.box.h * k; g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeRect(x, y, a, b); g.lineWidth = 3; g.strokeStyle = '#d9481c'; g.strokeRect(x, y, a, b); const cx = Math.max(15, Math.min(c.width - 15, x + 2)), cy = Math.max(15, y); g.fillStyle = '#d9481c'; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '600 16px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(m.no), cx, cy + 1); }
      return c.toDataURL('image/jpeg', .84);
    } catch { return null; }
  }
  /** kind: edit = แก้ตามที่เขียน · vers = ขอหลายแบบ · del = เอาออก (ชิ้นที่สคริปต์สร้าง) · extra = ข้อความในช่องแชต */
  async function send(what = 'edit', extra = '') {
    if (S.busy || !S.marks.length) return; const list = S.marks, said = list.filter(m => m.note.trim());
    if (what === 'edit' && !extra && !said.length) { E(`[data-note="${list[0].id}"]`)?.focus(); return toast(L4('เขียนสั้น ๆ ว่าอยากให้เปลี่ยนเป็นยังไง', 'Write what you want changed')); }
    if (!H.code) { if (H.busy) return toast(L4('รอ AI ตอบให้จบก่อน แล้วค่อยส่ง', 'Wait for the AI to finish, then send'), 'bad'); if (H.model?.provider === 'image') return toast(L4('โมเดลที่เลือกอยู่ใช้สร้างรูปอย่างเดียว เลือกโมเดลแชตก่อน', 'This model only makes pictures. Pick a chat model first.'), 'bad'); S.busy = true; try { if (A.id ? chat.artV !== chat.art?.ver : me?.plan?.artifacts) await save(A.html, true); else await saving; } catch (x) { S.busy = false; return toast(x.message, 'bad'); } } // กำลังดูเวอร์ชันเก่า หรือยังเป็นแค่โค้ดในคำตอบ: เก็บเป็นเวอร์ชันล่าสุดก่อน AI จะได้แก้จากอันที่ผู้ใช้เห็น
    S.busy = true; draw();
    const ids = new Map((await ask({ op: 'marks' }) || []).map(m => [m.id, m])); for (const m of list) { const n = ids.get(m.id); if (n) Object.assign(m, { box: n.box, vw: n.vw, vh: n.vh }); }
    const vers = what === 'vers', base = vers ? null : await ask({ op: 'measure', quick: 1, keep: 1 }, 9000), sig = vers ? null : await ask({ op: 'sig' }), pic = vision() && !H.cloud ? await crop(list) : null, one = list.length === 1;
    const line = m => `${one ? '' : m.no + '. '}${name(m)}${m.note.trim() ? ': ' + m.note.trim() : ''}`, head = what === 'vers' ? L4('ขอ 3 แบบให้เลือก · ', 'Show me 3 versions · ') : what === 'del' ? L4('เอาส่วนนี้ออก · ', 'Remove this part · ') : '';
    const text = [extra, head + list.filter(m => what !== 'edit' || extra || m.note.trim()).map(line).join('\n')].filter(Boolean).join('\n\n');
    const tail = pic ? '\nภาพที่แนบคือบริเวณที่วง เลขในภาพตรงกับเลขจุด' : '', p3 = list.flatMap(m => m.els).filter(e => e.p3), all3 = p3.length && list.every(m => m.els[0].p3);
    const only3 = p3.length ? `\nฉาก 3 มิติ: แก้เฉพาะชิ้นที่ชี้ ชิ้นอื่น แสง กล้อง และการเคลื่อนไหวต้องเหมือนเดิม ชิ้นที่ต่อกับชิ้นนี้ต้องยังแตะกัน${p3.some(e => e.p3.line?.same > 1) ? ' บรรทัดที่สร้างหลายชิ้น: ถ้าคำสั่งพูดถึงชิ้นเดียว ให้แยกแก้เฉพาะชิ้นนั้น' : ''}${p3.some(e => !e.p3.name) ? ' ชิ้นที่ยังไม่มีชื่อ ตั้ง .name ให้ด้วย' : ''}` : '';
    const block = what === 'vers' ? `\n\n[Kyber Design]\n${H.code ? '' : `${S.page} คือ HTML ของหน้าที่เปิดอยู่\n`}ผู้ใช้วงส่วนนี้แล้วขอดู 3 แบบก่อนเลือก:\n${brief(list[0], 4000)}${tail}
ห้ามแก้ไฟล์และห้ามเรียกเครื่องมือแก้ไฟล์ในรอบนี้ ตอบเป็น 3 บล็อกรูปแบบนี้ แล้วบอกสั้น ๆ ว่าแต่ละแบบต่างกันอย่างไร:
\`\`\`html version=1
<!-- ชื่อแบบ 2-4 คำ -->
<style>CSS เฉพาะแบบนี้ ใช้คลาสใหม่ที่ไม่ชนของเดิม</style>
<${list[0].els[0].tag}>ชิ้นที่วงทั้งชิ้นในแบบใหม่</${list[0].els[0].tag}>
\`\`\`
ทั้ง 3 แบบต้องต่างกันจริง (การจัดวาง น้ำหนัก หรือรูปแบบ ไม่ใช่แค่สี) เข้ากับส่วนอื่นของหน้า เก็บข้อความ ลิงก์ id และ attribute ที่สคริปต์ใช้ไว้ครบ ห้ามใส่ <script>`
      : `\n\n[Kyber Design]\n${H.note}ผู้ใช้วงบนหน้าตัวอย่าง ${list.length} จุด แล้วสั่งตามข้อความข้างบน:\n${list.map(m => brief(m)).join('\n')}${tail}${only3}${all3 ? '' : '\nแก้เฉพาะจุดที่วง ส่วนอื่นของหน้าต้องเหมือนเดิมทั้งหน้าตาและข้อความ ถ้าคลาสที่จะแก้ใช้กับชิ้นอื่นด้วย ให้เพิ่มคลาสใหม่เฉพาะจุดนี้ แทนการแก้คลาสร่วม'}`;
    S.busy = false; S.marks = []; S.sig = sig ? { was: sig, now: null } : null; S.only = vers ? null : { sels: list.flatMap(m => m.els.map(e => e.sel)), base: new Set((base?.issues || []).map(idOf)) }; setMode(''); const queued = H.busy; H.pane('ai');
    await H.say({ own: true, text, block, images: pic ? [pic] : [] });
    if (queued) { S.only = S.sig = null; return; } if (vers) return offer(list[0]); if (!H.code && S.sig && live()) { await H.ready(); S.sig.now = await ask({ op: 'sig' }, 6000); } compareSig();
  }
  /** AI แตะส่วนที่ไม่ได้วงหรือไม่: เทียบหน้าตาของทุกชิ้นก่อนกับหลัง */
  function compareSig() {
    const s = S.sig; S.sig = null; if (!s?.now) return; const later = new Map(); for (const [k, v] of s.now) { if (!later.has(k)) later.set(k, new Set()); later.get(k).add(v); }
    const moved = s.was.filter(([k, v, m]) => !m && later.has(k) && !later.get(k).has(v)), lost = s.was.filter(([k, , m]) => !m && /\|./.test(k) && !later.has(k)), n = moved.length + lost.length;
    S.note = n ? { bad: 1, text: L4(`ส่วนที่ไม่ได้วงเปลี่ยนไปด้วย ${n} ชิ้น`, `${n} part${n > 1 ? 's' : ''} you did not circle changed too`), acts: [['cmp', L4('เทียบก่อนหลัง', 'Compare')], ['undo', L4('ย้อน', 'Undo')]] } : { text: L4('แก้เฉพาะจุดที่วง ส่วนอื่นเหมือนเดิมทุกชิ้น', 'Only the circled parts changed. Everything else is the same.'), acts: [['cmp', L4('เทียบก่อนหลัง', 'Compare')]] };
    H.pane('run'); draw();
  }

  // ---------- หลายแบบให้เลือก ----------
  async function offer(mark) {
    H.pane('run'); const m = [...H.msgs].reverse().find(x => x.role === 'assistant' && x.content), list = m ? KDK.versions(m.content) : []; if (!live()) return; if (!list.length) return toast(L4('AI ไม่ได้ส่งแบบมาให้เลือก ลองกดขออีกครั้ง', 'The AI sent no versions. Try again.'), 'bad');
    await H.ready(); if (!await ask({ op: 'remark', id: 1, ks: mark.els.map(e => e.k), sels: mark.els.map(e => e.sel) })) return;
    S.vers = { list, cur: 0, mark }; S.mode = 'vers'; view(0); post({ op: 'focus', id: 1 });
  }
  const view = i => { S.vers.cur = i; const v = S.vers.list[i - 1]; post({ op: 'swap', id: 1, v: v ? { html: v.html, css: v.css } : null }); draw(); };
  async function take() {
    const { list, cur, mark } = S.vers, v = list[cur - 1]; if (!v) return setMode(''); const html = H.content(S.page), done = mark.els.every(e => e.exact) ? KDK.setParts(html, mark.els.map(e => e.k), v.html) : null; S.vers = null; S.mode = '';
    if (!done) { draw(); H.pane('ai'); return H.say({ own: true, text: L4(`ใช้แบบที่ ${cur}`, `Use version ${cur}`) + (v.name ? ` (${v.name})` : ''), block: `\n\n[Kyber Design]\n${H.note}ผู้ใช้เลือกแบบที่ ${cur} จากคำตอบก่อนหน้า ส่วนนี้สร้างด้วยสคริปต์ ให้แก้โค้ดต้นทางให้ออกมาเป็นแบบนั้น: ${brief(mark)}`, images: [] }); }
    const files = texts(); files.set(S.page, done); const css = v.css ? KDK.addCss(files, S.page, v.css) : null; if (css) files.set(css.path, css.content);
    await write([...new Set([S.page, css?.path].filter(Boolean))].map(path => ({ path, content: files.get(path) })), L4('เลือกแบบใหม่', 'New version')); toast(L4('ใช้แบบนี้แล้ว', 'Version applied'), 'ok'); await H.run();
  }
  async function remove() { // เอาชิ้นที่วงออกจากไฟล์เลย ไม่ต้องใช้ AI
    const els = S.marks.flatMap(m => m.els); if (!els.length || S.busy) return; if (els.some(e => !e.exact || e.tag === 'body')) return send('del');
    let html = H.content(S.page), T = KDK.tags(html); const ks = [...new Set(els.map(e => e.k))], cut = ks.map(k => T.find(t => t.k === k)).filter(Boolean).filter((t, i, l) => !l.some(x => x !== t && x.a <= t.a && x.e >= t.e)).sort((a, b) => b.a - a.a); if (!cut.length) return;
    for (const t of cut) { let a = t.a, e = t.e; while (a && /[ \t]/.test(html[a - 1])) a--; if (html[a - 1] === '\n' && html[e] === '\n') e++; else a = t.a; html = html.slice(0, a) + html.slice(e); }
    setMode(''); await write([{ path: S.page, content: html }], L4('เอาส่วนที่วงออก', 'Removed part')); S.note = { text: L4('เอาออกแล้ว', 'Removed'), acts: [['undo', L4('ย้อน', 'Undo')]] }; await H.run();
  }
  function lock() {
    for (const m of S.marks) for (const e of m.els) { if (e.tag === 'body' || S.locks.some(l => l.path === S.page && l.sel === e.sel)) continue; const l = { path: S.page, sel: e.sel, what: flat(`${e.tag} ${e.text}`).slice(0, 60) }; l.html = e.exact ? slice(l) : ''; S.locks.push(l); }
    S.locks = S.locks.slice(-20); saveLocks(); S.marks = []; post({ op: 'clear' }); toast(L4('ล็อกแล้ว AI จะไม่แตะส่วนนี้', 'Locked. The AI will leave this part alone.'), 'ok'); draw();
  }

  // ---------- แก้ข้อความบนหน้า ----------
  async function saveText(d) {
    const before = String(d.before || ''), after = String(d.after || '').slice(0, 4000), html = H.content(S.page); let f = null; if (Number.isInteger(d.k)) { const s = KDK.setText(html, d.k, +d.n || 0, before, after); if (s) f = { path: S.page, content: s }; }
    f ||= KDK.setLoose(texts(), before, after); if (!f) { post({ op: 'untext' }); return toast(L4('ข้อความนี้มาจากโค้ด แก้ตรงนี้ไม่ได้ ใช้ปุ่มวงแล้วบอก AI แทน', 'This text comes from code. Circle it and tell the AI instead.'), 'bad'); }
    try { await write([f], L4('ข้อความ', 'Text')); draw(); } catch (x) { post({ op: 'untext' }); toast(x.message, 'bad'); }
  }

  // ---------- ปรับสไตล์เอง ----------
  const SETS = [ // ชุดสไตล์สำเร็จ: สี · ฟอนต์ (ลำดับใน KDK.FONTS) · โค้ง · ระยะ · โทน
    [['อบอุ่น', 'Warm'], { accent: '#c2410c', font: 5, round: 3, space: 3 }], [['สะอาด', 'Clean'], { accent: '#1f6feb', font: 0, round: 1 }], [['หรู', 'Elegant'], { accent: '#a15c00', font: 6, round: 0, space: 4 }], [['สนุก', 'Playful'], { accent: '#b8256f', font: 2, round: 4 }], [['ธรรมชาติ', 'Natural'], { accent: '#0f7b5f', font: 4, round: 3, space: 3 }], [['เทค', 'Tech'], { accent: '#5b4bd6', font: 7, round: 1, tone: 'dark' }],
  ];
  const isSet = x => { const a = S.st, k = Object.keys(x); return k.length === Object.keys(a).length && k.every(i => a[i] === x[i]); };
  const SWATCH = ['#1f6feb', '#0b7285', '#0f7b5f', '#a15c00', '#c2410c', '#b3261e', '#b8256f', '#5b4bd6', '#2b2c29'];
  async function openStyle() { S.look = null; draw(); const l = await ask({ op: 'look' }, 6000); if (S.mode !== 'style') return; if (!l) { setMode(''); return toast(L4('อ่านหน้านี้ไม่ได้ ลองกด Run ใหม่', 'Could not read this page. Run it again.'), 'bad'); } S.look = l; S.st = {}; S.base = new Map([...texts()].filter(([p]) => /\.(?:css|html?)$/i.test(p))); S.entry = null; draw(); }
  function closeStyle() { if (S.saveT) { clearTimeout(S.saveT); S.saveT = 0; saveStyle(); } S.base = null; }
  function restyle() {
    if (!S.base) return; const st = { ...S.st }; if (st.accent) st.accent = KDK.readable(st.accent, S.look.on); const out = KDK.restyle(S.base, S.look, st, S.page); S.out = new Map([...S.base].map(([p, s]) => [p, out.get(p) ?? s])); H.over(S.out); paintStyle(st); H.over(null);
    clearTimeout(S.saveT); S.saveT = setTimeout(() => { S.saveT = 0; saveStyle(); }, 650); S.note = null; draw(); clearTimeout(S.lookT); S.lookT = setTimeout(proof, 500);
  }
  const attr = (h, n) => { const m = new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(h); return m ? m[1] ?? m[2] : null; };
  function paintStyle(st) { // เปลี่ยนบนหน้าตัวอย่างทันที ไม่โหลดใหม่
    S.again = paint(S.base.get(S.page) || '', S.out.get(S.page) || '', st.font != null ? KDK.fontUrl(KDK.FONTS[st.font]) : '') !== S.look.css;
  }
  function paint(a, b, font) { // a, b = HTML ก่อนและหลัง · คืนจำนวนชุดสไตล์ในหน้า
    const html = H.build(S.page), list = []; for (const t of KDK.tags(html)) if (t.n === 'style') { const k = attr(html.slice(t.a, t.b), 'data-kdf'); if (k) list.push([k, html.slice(t.b, t.c)]); }
    const A = KDK.tags(a), old = new Map(A.filter(t => t.k != null).map(t => [t.k, attr(a.slice(t.a, t.b), 'style')])), inl = []; for (const t of KDK.tags(b)) if (t.k != null) { const v = attr(b.slice(t.a, t.b), 'style'); if (v != null && (v !== old.get(t.k) || S.inl?.has(t.k))) { (S.inl ||= new Set()).add(t.k); inl.push([t.k, v.replace(/&quot;/g, '"').replace(/&amp;/g, '&')]); } }
    post({ op: 'css', list, font }); if (inl.length) post({ op: 'inline', list: inl }); return list.length;
  }
  async function saveStyle() {
    const out = S.out; if (!out) return; S.out = null; const list = [...out].filter(([p, s]) => H.has(p) && H.content(p) !== s).map(([path, c]) => ({ path, content: c })); if (!list.length) return;
    if (!S.entry) { S.entry = { label: L4('สไตล์', 'Style'), files: [] }; S.undo.push(S.entry); } for (const f of list) if (!S.entry.files.some(x => x.path === f.path)) S.entry.files.push({ path: f.path, prev: H.content(f.path) });
    try { await H.write(list); if (S.again) { S.again = false; await H.run(); } } catch (x) { toast(x.message, 'bad'); } draw();
  }
  async function proof() { // หน้านี้เปลี่ยนตามจริงหรือไม่ (สีจากคลาสสำเร็จรูปหรือสคริปต์ แก้จากตรงนี้ไม่ได้): บอกตามจริง แล้วให้ AI ทำต่อได้
    const st = S.st; if (S.mode !== 'style' || !S.base) return; const l = await ask({ op: 'look' }, 5000); if (!l || st !== S.st || S.mode !== 'style') return; const miss = [];
    if (st.accent && S.look.accent && l.accent === S.look.accent) miss.push(L4('สีหลัก', 'main colour')); if (st.tone && l.dark !== (st.tone === 'dark')) miss.push(L4('โทนพื้นหลัง', 'light or dark')); if (st.font != null && l.fonts.body === S.look.fonts.body && l.fonts.body !== KDK.FONTS[st.font][1]) miss.push(L4('ฟอนต์', 'font'));
    if (miss.length) { S.note = { bad: 1, text: L4(`หน้านี้ตั้ง${miss.join(' และ')}ไว้ในโค้ดอีกแบบ ตัวปรับแก้เองไม่ได้`, `This page sets its ${miss.join(' and ')} in a way these controls cannot change`), acts: [['aistyle', L4('ให้ AI ปรับต่อ', 'Let the AI do it')]] }; draw(); }
  }
  function aiStyle() {
    const st = S.st || {}, want = [st.accent && L4(`สีหลักเป็น ${st.accent}`, `main colour ${st.accent}`), st.font != null && L4(`ฟอนต์หัวข้อ ${KDK.FONTS[st.font][0]} เนื้อหา ${KDK.FONTS[st.font][1]}`, `headings in ${KDK.FONTS[st.font][0]}, text in ${KDK.FONTS[st.font][1]}`), st.tone && (st.tone === 'dark' ? L4('เป็นโทนมืดทั้งหน้า', 'the whole page dark') : L4('เป็นโทนสว่างทั้งหน้า', 'the whole page light'))].filter(Boolean); setMode('');
    if (want.length) { H.pane('ai'); H.say({ own: true, text: L4('ปรับหน้านี้: ', 'Change this page: ') + want.join(', '), block: `\n\n[Kyber Design]\n${H.note}เปลี่ยนเฉพาะหน้าตาตามที่สั่ง ข้อความ การจัดวาง และการทำงานของหน้าต้องเหมือนเดิม ตัวหนังสือทุกจุดต้องต่างจากพื้นอย่างน้อย 4.5:1`, images: [] }); }
  }

  // ---------- เทียบก่อนกับหลัง ----------
  const oldFiles = () => { if (S.cmpAll && S.first) return S.first; const u = S.undo.at(-1); if (!u) return null; const m = texts(); for (const f of u.files) if (f.prev == null) m.delete(f.path); else m.set(f.path, f.prev); return m; };
  const canCmp = () => !!S.undo.length && [S.first, S.undo.at(-1) && oldFiles()].some(m => m?.has(S.page));
  function openCmp() {
    let f = oldFiles(); if (!f?.has(S.page)) { S.cmpAll = !S.cmpAll; f = oldFiles(); } if (!f?.has(S.page)) { S.mode = ''; draw(); return toast(L4('ยังไม่มีแบบก่อนหน้าให้เทียบ', 'Nothing earlier to compare with')); }
    dropCmp(); H.over(f); const old = H.build(S.page); H.over(null);
    const o = H.stage, i = document.createElement('iframe'); i.setAttribute('sandbox', 'allow-scripts'); i.className = 'kd-old'; i.title = L4('แบบก่อนแก้', 'Before'); i.tabIndex = -1; S.oldFeed = frameFeed(i, { ...(H.code ? { page: S.page } : H.at), pages: null, go: null, html: () => old }); S.oldFeed.start(); const c = Object.assign(document.createElement('div'), { className: 'kd-cut', tabIndex: 0, innerHTML: `<i>${ic('compare')}</i><b>${L4('ก่อน', 'Before')}</b><b>${L4('หลัง', 'After')}</b>` }); c.setAttribute('role', 'slider'); c.setAttribute('aria-label', L4('เลื่อนเทียบก่อนกับหลัง', 'Slide between before and after')); c.setAttribute('aria-valuemin', 0); c.setAttribute('aria-valuemax', 100);
    S.old = i; S.cut = c; S.p = 50; o.append(i, c); c.onpointerdown = e => { c.setPointerCapture(e.pointerId); c.onpointermove = v => { const r = H.frame.getBoundingClientRect(); S.p = Math.max(0, Math.min(100, (v.clientX - r.left) / r.width * 100)); fitCmp(); }; }; c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; }; c.onkeydown = e => { const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (d) { e.preventDefault(); S.p = Math.max(0, Math.min(100, S.p + d)); fitCmp(); } }; fitCmp(); draw();
  }
  function fitCmp() { if (!S.old || !H.frame) return; const o = H.stage.getBoundingClientRect(), r = H.frame.getBoundingClientRect(); S.old.style.cssText = H.frame.style.cssText; S.old.style.clipPath = `inset(0 ${100 - S.p}% 0 0)`; S.cut.style.cssText = `left:${r.left - o.left + r.width * S.p / 100}px;top:${r.top - o.top}px;height:${r.height}px`; S.cut.setAttribute('aria-valuenow', Math.round(S.p)); }
  function dropCmp() { S.old?.remove(); S.cut?.remove(); S.old = S.cut = S.oldFeed = null; }

  // ---------- ตรวจหน้าเว็บจริง: มือถือ คอม และลองกดปุ่ม ----------
  const q = x => { const t = flat(x.text).slice(0, 40); return t ? `“${t}”` : x.cls ? '.' + x.cls : `<${x.tag || '?'}>`; };
  const ISSUE = { // [ไทย, อังกฤษ, ต้องแก้ก่อนส่งงาน]
    wide: x => [`หน้ากว้าง ${x.v} px เกินจอ ${x.w} px${x.tag ? ` ตัวที่ดันคือ ${q(x)}` : ''}`, `Page is ${x.v} px wide on a ${x.w} px screen${x.tag ? `, pushed out by ${q(x)}` : ''}`, 1],
    contrast: x => x.grad ? [`${q(x)} อ่านยาก สี ${x.fg} บนพื้นไล่สี ตรงข้อความนี้พื้นราว ${x.bg} ต่างกัน ${x.v}:1 ต้องอย่างน้อย ${x.need}:1${x.use ? ` ใช้สี ${x.use} แทนได้` : x.swap ? ` ใช้ตัวหนังสือสี${x.swap === 'dark' ? 'เข้ม' : 'อ่อน'}แทน หรือปรับทั้งแถบไล่สีเป็น ${x.grads.join(' → ')}` : ''}`, `${q(x)} is hard to read: ${x.fg} on a gradient that is about ${x.bg} behind this text is ${x.v}:1, needs ${x.need}:1${x.use ? `. ${x.use} would do` : x.swap ? `. Use ${x.swap} text, or change the whole gradient to ${x.grads.join(' → ')}` : ''}`, x.v < x.need * .8 ? 1 : 0 /* ขาดอีกนิดเดียว: ไม่เรียก AI เพราะเรื่องนี้เรื่องเดียว */] : [`${q(x)} อ่านยาก สี ${x.fg} บนพื้น ${x.bg} ต่างกัน ${x.v}:1 ต้องอย่างน้อย ${x.need}:1${x.use ? ` ใช้สี ${x.use} แทนได้` : x.ground ? ` เปลี่ยนพื้นเป็น ${x.ground} ได้` : ''}`, `${q(x)} is hard to read: ${x.fg} on ${x.bg} is ${x.v}:1, needs ${x.need}:1${x.use ? `. ${x.use} would do` : x.ground ? `. A ${x.ground} ground would do` : ''}`, 1],
    small: x => [`${q(x)} ตัวเล็ก ${x.v} px`, `${q(x)} is only ${x.v} px`], tap: x => [`${q(x)} เล็กไป แตะยาก (${x.v} px) ต้องสูงและกว้าง 44 px ขึ้นไป`, `${q(x)} is hard to tap (${x.v} px), needs 44 px`], zoom: x => [`ช่องกรอกตัวหนังสือเล็กกว่า 16 px iPhone จะซูมหน้าเอง: ${x.v}`, `Fields under 16 px make an iPhone zoom in: ${x.v}`], track: x => [`ช่องไฟภาษาไทยไม่ใช่ 0 สระและวรรณยุกต์เบียดกัน: ${x.v}`, `Letter-spacing on Thai text is not 0: ${x.v}`], lead: x => [`บรรทัดภาษาไทยชิดกันไป: ${x.v}`, `Thai lines are too close together: ${x.v}`], read: x => [`ข้อความอ่านบนมือถือเล็กกว่า 15 px: ${x.v}`, `Running text on a phone is under 15 px: ${x.v}`], ring: () => ['เอาเส้นโฟกัสออกแล้วไม่มีอะไรแทน คนที่ใช้แป้นพิมพ์ไม่รู้ว่าอยู่ตรงไหน', 'The focus outline is removed and nothing replaces it', 0], cut: x => [`${q(x)} ข้อความถูกตัด`, `${q(x)} is cut off`],
    under: x => [`${q(x)} ถูก ${q(x.by || {})} บัง`, `${q(x)} is covered by ${q(x.by || {})}`, 1], hidden: x => [`${q(x)} มองไม่เห็นแม้เลื่อนไปถึงแล้ว`, `${q(x)} stays invisible after scrolling to it`, 1],
    tuck: x => [`${q(x.by || {})} ทับขอบบนของกล่อง ${q(x)} อยู่ ${x.v} px`, `${q(x.by || {})} covers the top ${x.v} px of the box ${q(x)}`, 1],
    clash: x => [`${q(x)} ซ้อนทับกับ ${q(x.by || {})} อ่านไม่ออก`, `${q(x)} is drawn over ${q(x.by || {})}`, 1], edge: x => [`${q(x)} ชิดขอบจอ (ห่าง ${x.v} px)`, `${q(x)} touches the edge of the screen (${x.v} px)`, 1],
    blank: x => [`กด ${q(x)} ทั้งที่ยังไม่กรอกอะไร แล้วขึ้นว่าสำเร็จ ต้องบอกข้างช่องว่าขาดอะไรและยังไม่ส่ง`, `Pressing ${q(x)} with every field empty is accepted. Say next to the field what is missing and do not send`, 1],
    emoji: x => [`ใช้อิโมจิแทนไอคอน ${x.times} จุด${x.file ? ' ใน ' + x.file : ''} เริ่มที่บรรทัด ${x.line}: ${x.v} เปลี่ยนเป็นไอคอน SVG ชุดเดียวกันทั้งหน้า (ในสคริปต์และ CSS ด้วย)`, `${x.times} emoji used as icons${x.file ? ' in ' + x.file : ''}, from line ${x.line}: ${x.v}. Use inline SVG icons from one set`, 1],
    image: x => [`รูปโหลดไม่ได้: ${x.v}`, `Picture does not load: ${x.v}`, 1], junk: x => [`มีข้อความหลุดจากโค้ดบนหน้า: ${x.v}`, `Code text shows on the page: ${x.v}`, 1], lorem: () => ['ยังมีข้อความ lorem ipsum', 'Placeholder lorem ipsum is still there', 1],
    anchor: x => [`${q(x)} ลิงก์ไป ${x.v} ที่ไม่มีในหน้า`, `${q(x)} links to ${x.v}, which is not on the page`, 1], file: x => [`ลิงก์ไปไฟล์ ${x.v} ที่ไม่มีในโปรเจกต์`, `Links to ${x.v}, which is not in the project`, 1],
    ghost: x => [`กล่องว่าง ${q(x)} โผล่ค้างอยู่บนจอทั้งที่ยังไม่มีข้อความ (มักเป็นกล่องแจ้งเตือนที่ซ่อนไม่มิด) ให้ซ่อนด้วย visibility หรือ display จนกว่าจะมีข้อความ`, `The empty box ${q(x)} stays on the screen before it has any text (usually a message box that is not fully hidden). Hide it with visibility or display until there is a message`, 1],
    label: x => [`ปุ่ม ${x.times} จุดมี aria-label ที่ไม่มีคำที่เห็นบนปุ่ม เช่น "${x.v}" ให้ขึ้นต้นป้ายด้วยคำที่เห็น หรือเอาป้ายออก`, `${x.times} button${x.times > 1 ? 's have' : ' has'} an aria-label without the words shown on it, such as "${x.v}". Start the label with those words or drop it`], noh1: () => ['หน้านี้ไม่มีหัวเรื่องหลัก (h1)', 'The page has no main heading (h1)'],
    form: () => ['ฟอร์มส่งแล้วไม่มีโค้ดรับ', 'Sending the form does nothing', 1], clickerr: x => [`กด ${q(x)} แล้วเกิดข้อผิดพลาด: ${x.v}`, `Pressing ${q(x)} fails: ${x.v}`, 1], dead: x => [`กด ${q(x)} แล้วไม่มีอะไรเกิดขึ้น`, `Pressing ${q(x)} does nothing`, 1], error: x => [`ข้อผิดพลาดในคอนโซล: ${x.v}`, `Console error: ${x.v}`, 1],
  };
  const idOf = x => x.t + '|' + (x.sel || x.v || '');
  const hard = x => !!ISSUE[x.t]?.(x)[2], say = (x, i) => ISSUE[x.t]?.(x)[i] || '';
  const PHONE = { dev: 'phone', i: 0, rot: false }, DESK = { dev: 'desktop', i: 0, rot: false };
  /** เปิดหน้าที่ทำ ดูขนาดมือถือ ลองกดปุ่ม แล้วดูขนาดคอม · ทำในหน้าตัวอย่างจริง ผู้ใช้เห็นทุกขั้น */
async function inspect({ shots, tap = true, html, step = () => {}, who }) {
    const was = { ...H.dev }, g = H.gen, r = { pics: [], list: [], n: 0, logs: [] }, seen = new Map(), V = html == null ? H : probe(html), off = () => H.gen !== g || H.halted || (V === H && !H.frame), q1 = (d, ms) => ask(d, ms, V === H ? H.frame : V.f); // หน้าของแชตเปิดดูในกรอบแยก ไม่กวนแผงที่ผู้ใช้เปิดอยู่
    const add = (list, where) => { for (const x of list || []) { if (!x || !ISSUE[x.t]) continue; const k = idOf(x), o = seen.get(k); if (o) { if (o.where !== where) o.where = undefined; continue; } const y = { ...x, where }; seen.set(k, y); r.list.push(y); } }; // เจอทั้งสองขนาดจอ: รวมเป็นข้อเดียว ไม่ระบุจอ
    const logs = () => { for (const l of V.logs()) { if (l.type === 'error') add([{ t: 'error', v: flat(l.msg).slice(0, 240) }]); if (l.type !== 'info') r.logs.push(l); } }, look = k => { step(k); S[V === H ? 'looking' : 'bg'] = k; draw(); };
    if (V === H) setMode('');
    try {
      look('phone'); await V.open({ ...PHONE }); await nap(500); if (off()) return null;
      const a = V.lost ? null : await q1({ op: 'measure', ...(who && { who, quick: 1 }) }, 30000); if (off()) return null; add(a?.issues, 'phone'); r.floor = a?.floor || []; if (H.code) for (const k of ['zoom', 'read', 'track', 'lead', 'ring']) { const l = r.floor.filter(x => x.k === k); if (l.length) add([{ t: k, v: l.slice(0, 4).map(x => x.sel).join(', '), times: l.reduce((n, x) => n + x.n, 0) }], 'phone'); } /* แชตปรับเองด้วย KDK.floor · หน้า Code บอก AI ให้แก้ในไฟล์ CSS ของโปรเจกต์ */ if (shots && !V.lost) { const s = await V.shot({ ratio: 1, tall: 3900 }); if (s.img) r.pics.push(await columns(s.img, 393, 975)); r.text = s.text; } if (off()) return null;
      if (tap && !V.lost) { look('tap'); const t = await q1({ op: 'try' }, 15000); if (off()) return null; add(t?.issues, 'phone'); r.n = t?.n || 0; } logs(); if (V.lost) { r.done = true; return r; } // หน้าพาตัวเองไปหน้าที่ไม่มี หรือโหลดใหม่ไม่หยุด: บอก AI เรื่องนี้เลย ไม่วัดหน้าแทนของเรา
      look('wide'); await V.open({ ...DESK }); await nap(500); if (off()) return null;
      const b = await q1({ op: 'measure', ...(who && { who, quick: 1 }) }, 30000); if (off()) return null; add(b?.issues, 'wide'); if (shots) { const s = await V.shot({ ratio: .8, tall: 1900 }); if (s.img) { r.pics.push(s.img); r.top = s.img; } } logs();
      const at = h => { try { return decodeURIComponent(new URL(h, 'https://p.test/' + S.page).pathname).slice(1).replace(/\/$/, ''); } catch { return ''; } }; // นับจากโฟลเดอร์ของหน้านี้
      if (H.code) add([...new Set([...(a?.files || []), ...(b?.files || [])])].map(h => [h, at(String(h))]).filter(([, p]) => p && !H.has(p) && !H.has(p + 'index.html') && !H.has(p + '/index.html') && !H.has(p + '.html')).map(([h]) => ({ t: 'file', v: h })));
      r.list = KDK.hint(r.list); r.pics = r.pics.filter(Boolean); r.done = !!(a && b); return r;
    } finally { S.looking = S.bg = ''; if (V !== H) { V.close(); draw(); } else if (H.gen === g) { H.dev = was; H.fit(); await nap(120); if (S.sig && !off() && !V.lost) S.sig.now = await ask({ op: 'sig' }, 6000); draw(); } }
  }
  /** กรอบตรวจของแชต: ฉายสดบนการ์ดของงานนั้น ถ้าการ์ดไม่อยู่ในจอก็ยังเปิดอยู่แต่มองไม่เห็น (กรอบที่อยู่นอกจอ เบราว์เซอร์จะหยุดวาด) */
  function probe(html) {
    const f = document.createElement('iframe'), box = document.createElement('div'), key = ownKey.split(':'); f.setAttribute('sandbox', 'allow-scripts allow-modals allow-forms'); f.className = 'kd-probe'; f.tabIndex = -1; box.className = 'kd-live'; box.setAttribute('aria-hidden', 'true'); box.append(f); let P = null, W = 393, HH = 852, end = 0, n = 0, clear = false;
    const place = () => {
      if (end && !box.isConnected) return; requestAnimationFrame(place); /* ตามการ์ดไปจนเลือนหายหมด เพราะแชตเลื่อนลงตอนตรวจเสร็จ */ const v = document.querySelector(`#msgs .ak[data-ak="${+key[0]}"][data-v="${+key[1]}"] .ak-view`), r = v?.getBoundingClientRect(); let on = false;
      if (r?.width > 120) {
        const a = Math.max(r.top, document.querySelector('#msgs').getBoundingClientRect().top), b = Math.min(r.bottom, document.querySelector('.compose')?.getBoundingClientRect().top ?? innerHeight), x = r.left + r.width / 2; if (n++ % 8 === 0) clear = [.12, .5, .88].every(k => v.parentNode.contains(document.elementFromPoint(x, a + (b - a) * k))); // มีแผงหรือเมนูทับอยู่: ไม่ฉายทับ
        if (on = b - a > r.height * .4 && clear) { const ph = W < 600, z = ph ? r.width * .42 / W : r.width / W; box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;clip-path:inset(${a - r.top}px 0 ${r.bottom - b}px round 20px)`; f.style.transform = `translate(${ph ? r.width * .29 : 0}px,${ph ? r.height * .1 : 0}px) scale(${z})`; }
      }
      if (!on) { box.style.cssText = 'inset:0'; f.style.transform = `scale(${Math.min(1, innerWidth / W, innerHeight / HH)})`; } box.classList.toggle('on', on);
    };
    return { f, logs: () => P?.logs || [], get lost() { return !!P?.feed.lost; }, shot: o => P.shot(o), close() { P?.close(); end = 1; box.classList.add('bye'); setTimeout(() => box.remove(), 420); }, async open(dev) { [, W, HH] = DEVICES[dev.dev][0]; box.classList.toggle('phone', W < 600); box.classList.add('new'); f.style.width = W + 'px'; f.style.height = HH + 'px'; if (!f.isConnected) { document.body.append(box); place(); } P?.close(); P = sheetOf(f, instrument(html, true), { ...ARTF, again: gone }, d => hear(d)); await settled(P); box.classList.remove('new'); } };
  }
  async function columns(src, w, h) { // หน้ามือถือยาว ๆ ตัดเป็นช่วงวางเรียงกัน: อ่านออกในภาพเดียว
    try { const im = await load(src), k = im.width / w, n = Math.max(1, Math.min(4, Math.ceil(im.height / k / h - .08))), z = .82, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(n * (w * z + 14) - 14); c.height = Math.round(Math.min(h, im.height / k) * z); g.fillStyle = '#d4d3ce'; g.fillRect(0, 0, c.width, c.height); for (let i = 0; i < n; i++) { const sh = Math.min(h * k, im.height - i * h * k); if (sh > 0) g.drawImage(im, 0, i * h * k, im.width, sh, i * (w * z + 14), 0, w * z, sh / k * z); } return c.toDataURL('image/jpeg', .82); } catch { return src; }
  }
  const forAI = list => ['phone', 'wide', undefined].map(w => { const l = list.filter(x => x.where === w); return l.length ? `${w === 'phone' ? 'จอมือถือ 393 px' : w === 'wide' ? 'จอคอม 1280 px' : 'ทั้งหน้า'}:\n${l.map(x => { const n = lineAt(x.k); return `- ${say(x, 0)}${x.times ? ` (${x.times} จุด)` : ''}${n ? ` · ${S.page ? S.page + ':' : 'บรรทัด '}${n}` : ''}${x.sel ? ` · ${x.sel}` : ''}`; }).join('\n')}` : ''; }).filter(Boolean).join('\n');
  /** AI ดูงานของตัวเองหลังแก้ไฟล์ (code.js: check) · รอบแรกส่งภาพให้ดูเสมอ รอบต่อไปเรียก AI เฉพาะเมื่อยังมีอะไรผิด */
  async function check(cur) {
    if (H.busy) return; IDE.round = (IDE.round ?? 0) + 1; const g = H.gen, first = IDE.round === 1, see = vision(); await guard(); if (H.gen !== g) return;
    const card = { role: 'note', look: { step: '', steps: [], round: IDE.round } }; H.msgs.push(card); const step = s => { if (card.look.step) card.look.steps.push(card.look.step); card.look.step = s; drawCard(card); }; H.redraw(); H.status(L4('AI กำลังดูหน้าเว็บที่ทำ...', 'The AI is looking at its page...'));
    const only = S.task?.only, now = only && texts(), tap = !only || [...now].some(([p, s]) => /\.(?:m?js|html?)$/i.test(p) && S.task.files.get(p) !== s); // สั่งจากจุดที่วง: ดูเฉพาะจุดนั้น · แก้แค่ CSS ไม่ต้องลองกดปุ่มซ้ำ
    H.show(S.task && !only ? KDK.pageFor(S.task.files, texts(), cur) : cur); let r; try { r = kept(await inspect({ shots: see, tap, step })); if (r && !only && plain()) for (const [p, t] of texts()) { const e = /\.(?:html?|css|m?js|jsx|tsx?|vue|svelte)$/i.test(p) && !/(?:^|\/)(?:vendor|lib|node_modules)\/|\.min\./.test(p) && KDK.emoji(t); if (e && !(S.task?.files && KDK.emoji(S.task.files.get(p) || '')?.times >= e.times)) r.list.push({ t: 'emoji', file: p, ...e }); } if (r?.list.length && !only) await older(r, tap); } finally { H.show(''); } if (H.gen !== g) return; const drop = () => { const i = H.msgs.indexOf(card); if (i >= 0) H.msgs.splice(i, 1); }; H.status('บันทึกแล้ว ✓'); H.pane('ai');
    if (!r) { drop(); H.redraw(); return; }
    if (only) r.list = r.list.filter(x => ([x.sel, x.by?.sel].some(k => k && only.sels.some(s => k === s || k.startsWith(s + ' ') || s.startsWith(k + ' ')))) || (/^(?:error|clickerr|wide|junk|image)$/.test(x.t) && !only.base.has(idOf(x))));
    const must = r.list.filter(x => hard(x) && (first || !x.old)), key = must.map(x => x.t + (x.sel || x.v || '')).sort().join('|'), stuck = !first && key && key === S.key; S.key = key;
    Object.assign(card.look, { step: '', steps: tap ? ['phone', 'tap', 'wide'] : ['phone', 'wide'], n: r.n, list: r.list, pics: r.pics });
    if (r.done && !(first && see) && (!must.length || stuck)) { card.look.end = must.length ? 'left' : 'ok'; card.look.list = must.length ? must : r.list.filter(x => x.old && hard(x)); card.look.pics = first ? r.pics : []; H.redraw(); return; } // ไม่มีอะไรต้องแก้ (หรือแก้แล้วไม่ดีขึ้น): จบ ไม่เรียก AI ซ้ำให้เปลือง
    const text = report(r, { round: IDE.round, tap, only, pics: see ? r.pics : [], ref: first && see && S.task?.refs });
    drop(); await H.say({ text, images: see ? r.pics : [], look: card.look });
  }
  /** จุดผิดที่มีอยู่ก่อนงานนี้: เปิดหน้าเดิมวัดในกรอบแยก แล้วติดป้าย old ให้ข้อที่ซ้ำกัน · AI จะได้ไม่ไปแก้ส่วนที่ไม่มีใครสั่ง */
  async function older(r, tap) {
    const T = S.task, old = T?.files, p = S.page; if (!old?.has(p)) return; let had = (T.was ||= {})[p];
    if (!had) { H.over(old); let html; try { html = H.build(p); } finally { H.over(null); } const b = await inspect({ html, tap }).catch(() => null); if (!b?.done) return; had = T.was[p] = new Set(b.list.map(idOf)); }
    for (const x of r.list) if (had.has(idOf(x))) x.old = true;
  }
  /** ผลตรวจที่ส่งให้ AI อ่าน */
  function report(r, { round, tap, only, pics, ref, id, glance }) {
    const logs = (r.logs || []).slice(-30).map(l => `[${l.type}] ${window.KRUN && l.t ? KRUN.said(l) : l.msg}`).join('\n') || '(ไม่มีข้อความในคอนโซล)';
    return `ตรวจผลลัพธ์อัตโนมัติ รอบ ${round}${tap ? ` · กดปุ่ม ${r.n}` : ''} · พบ ${r.list.length}\n\n[คำสั่งตรวจ]\n${H.code ? '' : H.noteOf(id, 1)}นี่คือหน้าเว็บที่คุณเพิ่งทำ เปิดจริงแล้ววัดจริงในสองขนาด${pics.length ? `\nภาพที่แนบ: ${pics.length > 1 ? 'ภาพแรกคือจอมือถือ (หน้ายาวตัดเป็นช่วงเรียงจากซ้ายไปขวา) ภาพที่สองคือจอคอม' : 'หน้าเว็บที่เรนเดอร์แล้ว'}${[S.src || '', ...texts().values()].some(x => FAR.test(x)) ? '\nรูปที่ลิงก์มาจากเว็บอื่นจะไม่ติดในภาพนี้ (เห็นเป็นช่องว่าง) แต่ขึ้นปกติบนหน้าจริง ไม่ต้องแก้เพราะเหตุนี้' : ''}` : ''}${!pics.length && r.text ? `\nข้อความบนหน้าเว็บ:\n${r.text}` : ''}\n\nที่วัดได้:\n${r.list.some(x => !x.old) ? forAI(r.list.filter(x => !x.old)) : r.list.length ? 'งานนี้ไม่ได้ทำให้มีจุดผิดเพิ่ม' : 'ไม่พบจุดผิด'}${r.list.some(x => x.old) ? `\n\nจุดที่มีอยู่ก่อนงานนี้แล้ว (ห้ามแก้ถ้าผู้ใช้ไม่ได้สั่งเรื่องนี้ แค่บอกผู้ใช้หนึ่งบรรทัดว่าพบอะไร):\n${forAI(r.list.filter(x => x.old))}` : ''}${r.done1?.length ? `\n\nระบบเปลี่ยนสีตัวหนังสือที่จางใน Artifact ให้แล้ว: ${r.done1.map(([a, b]) => `${a} → ${b}`).join(', ')} (โค้ดที่คุณเขียนไว้ก่อนหน้านี้ยังเป็นสีเดิม)` : ''}${r.fit1 ? '\n\nระบบต่อกฎ CSS ไว้ท้ายหน้าในบล็อก /* kyber:floor */ แล้ว (ปุ่ม ช่องกรอก สีตัวหนังสือที่จาง และบรรทัดภาษาไทย) ให้คงบล็อกนี้ไว้' : ''}\n\nคอนโซล:\n${logs}\n\n${ref ? 'ผู้ใช้แนบภาพตัวอย่างมากับคำสั่ง เทียบหน้านี้กับภาพนั้นทีละส่วน (การจัดวาง สี ขนาดตัวอักษร ระยะห่าง) แล้วแก้ส่วนที่ยังต่าง\n' : ''}ระบบวัดและคำนวณสีให้ครบแล้ว ไม่ต้องรันโค้ดหรือคำนวณซ้ำ\n${only ? `ผู้ใช้สั่งแก้เฉพาะจุดที่วง (${only.sels.join(' , ')}) ${pics.length ? 'ดูภาพว่า' : 'ตรวจว่า'}จุดนั้นออกมาตามที่สั่งและเข้ากับส่วนรอบ ๆ ถ้ายังไม่ใช่ให้แก้ต่อ ห้ามแก้ส่วนอื่นของหน้า` : `ทำให้ครบตามที่ผู้ใช้ขอ แก้ทุกข้อที่วัดเจอ${r.list.some(x => x.old) ? 'ในกลุ่มแรก' : ''}${glance ? `\nดูภาพทั้งสองขนาดแบบผู้กำกับศิลป์ที่ตรวจงานก่อนส่งลูกค้า เทียบกับทิศทางที่คุณเขียนไว้ต้นไฟล์ แล้วแก้ทุกจุดที่เห็นในครั้งเดียว: ภาพวาดที่มีชิ้นส่วนวางผิดที่ ขาด บังกัน หรือดูไม่ออกว่าคืออะไร (วาดใหม่ทั้งภาพเป็น SVG ภาพเดียว ของน้อยชิ้นแต่ชัด) ภาพเปิดที่เล็ก จืด หรือไม่เห็นในจอแรกของมือถือ ส่วนที่หน้าตาซ้ำกันจนจืด ที่ว่างโหว่เพราะคอลัมน์สูงไม่เท่ากัน หัวข้อหรือปุ่มที่ตัดบรรทัดกลางวลี ตัวหนังสือชนหรือทับรูป แนวขอบและระยะห่างที่ไม่เท่ากัน ส่วนที่ดูไม่เสร็จ และสิ่งที่ผู้ใช้ขอแล้วยังไม่มี คงสไตล์และเนื้อหาเดิมไว้ แก้ด้วย edits` : pics.length ? ' แล้วดูภาพเองว่ายังมีส่วนไหนเบียด ซ้อน เสียสมดุล อ่านยาก หรือดูไม่เสร็จ แก้เฉพาะส่วนที่มีปัญหา' : ' แก้เฉพาะส่วนที่มีปัญหา'}`} ถ้าทุกอย่างเรียบร้อยแล้วให้ตอบสั้น ๆ ว่าเสร็จแล้วโดยไม่ต้องแก้ไฟล์\nหลังแก้ ระบบจะเปิดหน้าใหม่ตรวจซ้ำเอง สรุปแค่ว่าแก้อะไรไป 1-3 บรรทัด ไม่ต้องบอกผู้ใช้ว่ายังไม่ได้เปิดดูหรือให้ผู้ใช้ตรวจต่อ`;
  }
  /** ผู้ใช้ให้รูปมาแล้วขอให้เหมือนรูป: สีมาจากรูปนั้น ห้ามวัดความจางแล้วเปลี่ยนสีให้ต่างจากรูป */
  const copying = () => { const u = H.msgs.filter(x => x.role === 'user' && !x.look && !HEAD.test(x.content || '')); return u.some(x => x.imgs?.length || attImgsOf(x.content || '').length) && /เหมือน|ตาม(?:ภาพ|รูป|แบบ|ต้นฉบับ)|ลอก|\b(?:like|match|same|copy|clone|recreate|replicate)\b/i.test(u.slice(-3).map(x => x.content || '').join(' ')); };
  /** หน้าเว็บของลูกค้าใช้ไอคอน ไม่ใช้อิโมจิ เว้นแต่เขาพูดถึงหรือพิมพ์อิโมจิมาเอง */
  const plain = () => !KDK.wantsEmoji(H.msgs.filter(x => x.role === 'user' && !x.look && !HEAD.test(x.content || '')).map(x => x.content));
  const kept = r => { if (r && copying()) r.list = r.list.filter(x => x.t !== 'contrast'); return r; };
  /** แชต: AI ทำหรือแก้ Artifact เสร็จ → เปิดดูและลองกดในกรอบแยก (ฟรี ไม่เรียกโมเดล) · เรียก AI แก้ต่อเฉพาะเมื่อเจอจุดผิดจริง ไม่เกิน 2 รอบ */
  async function checkMade(m, html, round, id) {
    if (S.looking || S.bg || H.busy) return; S.src = html; const g = H.gen, see = vision(), only = S.task?.only, look = m.look = { step: 'phone', steps: [], round }; const step = s => { if (look.step && look.step !== s) look.steps.push(look.step); look.step = s; drawCard(m); }; H.redraw();
    const key1 = ownKey; let r = kept(await inspect({ shots: true, html, step })); const fixed = r?.done && !only && await mend(r, html, id, step); if (fixed) { r = fixed.r; html = S.src = fixed.html; look.mend = fixed.n; look.fit = fixed.fit; }
    // หน้าเก่าที่มีอิโมจิอยู่ก่อนแล้ว: ไม่ไปเปลี่ยนให้เอง
    if (r && !only && plain()) { const e = KDK.emoji(html), [i, v] = ownKey.split(':').map(Number), was = e && v > 1 && KDK.emoji((await api(`/api/artifacts/${i}?v=${v - 1}`).catch(() => null))?.html); if (e && !(was?.times >= e.times)) r.list.push({ t: 'emoji', ...e }); }
    const lab = only ? [] : (r?.floor || []).filter(x => x.k === 'label'); if (lab.length) r.list.push({ t: 'label', v: lab.slice(0, 3).map(x => x.sel).join(' · '), times: lab.length }); // ป้ายที่สคริปต์เป็นคนใส่ แก้ที่แท็กไม่ได้
    if (r?.top && key1 && !FAR.test(html)) await cover(r.top).then(img => { shelf(key1, { img }); const [i, v] = key1.split(':'), k = document.querySelector(`#msgs .ak[data-ak="${+i}"][data-v="${+v}"] .ak-view`); if (k && !k.firstChild) k.innerHTML = `<img src="${img}" alt="">`; }).catch(x => console.warn('Kyber Design', x)); if (H.gen !== g || !H.msgs.includes(m)) { S.src = null; return; } if (!r) { S.src = null; delete m.look; H.redraw(); return; }
    if (only) r.list = r.list.filter(x => ([x.sel, x.by?.sel].some(k => k && only.sels.some(s => k === s || k.startsWith(s + ' ') || s.startsWith(k + ' ')))) || (/^(?:error|clickerr|wide|junk|image)$/.test(x.t) && !only.base.has(idOf(x))));
    const must = r.list.filter(hard), key = must.map(idOf).sort().join('|'), stuck = round > 1 && key === S.key; S.key = key;
    // หน้าที่เพิ่งทำใหม่และโมเดลดูรูปได้: ให้ดูภาพหน้าของตัวเองหนึ่งรอบก่อนถือว่าเสร็จ เรื่องที่วัดเป็นตัวเลขไม่ได้ (ที่ว่างโหว่ บรรทัดตัดแปลก ส่วนที่ดูไม่เสร็จ) เห็นได้จากภาพเท่านั้น
    const long = m._w0 && Date.now() - m._w0 > 36e4; // ผู้ใช้รอเกิน 6 นาทีแล้ว: ส่งกลับให้แก้เฉพาะเมื่อเจอจุดผิดจริง
    const glance = see && !long && round === 1 && +ownKey.split(':')[1] === 1 && !only && r.done && r.pics.length > 0 && !copying(), list = glance ? r.list : must;
    Object.assign(look, { step: '', steps: ['phone', 'tap', 'wide'], n: r.n, list, pics: r.pics, first: glance && !list.length ? 1 : 0 });
    if ((!must.length && !glance) || stuck || round > 2 || !r.done || H.busy) { S.src = null; look.end = must.length ? 'left' : r.done ? 'ok' : ''; H.redraw(); return; }
    const text = report({ ...r, list }, { round, id, tap: true, only, glance, pics: see ? r.pics : [], ref: see && round === 1 && [...H.msgs].reverse().find(x => x.role === 'user')?.imgs?.length }), j = chat.artJob; S.src = null; delete m.look; H.list?.querySelector('.ak .kd-card:has(.kd-now)')?.remove();
    await H.tell({ text, block: '', images: see ? r.pics : [], look, auto: true, round }); if (chat.artJob !== j) await chat.artJob;
  }
  /** ตัวหนังสือสีจาง ปุ่มเล็ก ช่องกรอกเล็ก บรรทัดภาษาไทยชิด: ระบบปรับเองแล้วเปิดหน้าวัดซ้ำ (ไม่เรียก AI) · ใช้ผลก็ต่อเมื่อจุดผิดลดลงและไม่มีอะไรเสียเพิ่ม และผู้ใช้ไม่ได้กำลังปรับหน้านี้อยู่
      ลองสีกับขนาดพร้อมกันก่อน พลาดค่อยแยกทีละเรื่อง · ผู้ใช้สั่งเรื่องขนาดมาเอง หรือให้ทำตามรูป = ไม่แตะขนาด */
  async function mend(r, html, id, step) {
    const mine = H.msgs.filter(x => x.role === 'user' && !x.look), keep = mine.map(x => x.content || '').join(' '), size = !copying() && !(ownKey.split(':')[1] > 1 && /ขนาด|เล็ก|ใหญ่|กระชับ|ระยะ|ช่องไฟ|ฟอนต์|ตัวอักษร|ตัวหนังสือ|compact|small|big|large|dense|spac|font|size/i.test(mine.at(-1)?.content || ''));
    const faint = l => l.filter(x => x.t === 'contrast').reduce((n, x) => n + (x.times || 1), 0), fits = v => (size ? v.floor || [] : []).reduce((n, x) => n + x.n, 0), cuts = v => v.list.filter(x => x.t === 'cut').length, n0 = faint(r.list), f0 = fits(r);
    const busy = () => (H.key === 'art:' + id && (S.mode || H.mine)) || locksOf('art:' + id).length, pair = x => x.t === 'contrast' ? x.fg + x.bg : '', had = new Set(r.list.flatMap(x => [idOf(x), pair(x)])); if ((!n0 && !f0) || busy()) return null;
    let best = null, off = false, shot = false, blame = [], left = 10; const done = new Set(), tint = (h, ground) => (n0 ? KDK.mend(h, r.list, { ground, keep }) : null), F = f0 ? r.floor : [], now = () => best?.html || html;
    const go = async (x, what, L = []) => { // เปิดหน้าที่ปรับแล้วดูจริง: ดีขึ้นและไม่มีจุดผิดใหม่ = เก็บไว้ · L = กฎที่เพิ่งต่อท้าย: ถ้าไม่ผ่าน blame บอกว่าข้อไหนทำให้เสีย
      blame = []; if (!x || off || done.has(x.html) || left-- < 1) return false; done.add(x.html); step(what); const v = await inspect({ shots: !shot, tap: false, html: x.html, who: L.map(k => k.sel) }); if (!v?.done || busy()) { off = true; return false; } const n = faint(v.list), f = fits(v), bn = best?.n ?? n0, bf = best?.f ?? f0;
      const bad = v.list.filter(x => (hard(x) && !had.has(idOf(x)) && !(pair(x) && had.has(pair(x)))) || (x.t === 'cut' && cuts(v) > cuts(r))); if (n > bn || f > bf || (n === bn && f === bf) || bad.length) { blame = [...new Set(bad.flatMap(x => x.who || []))]; return false; } best = { html: x.html, v, n, f, shot: !shot, done: x.done || best?.done || [] }; shot = true; return true;
    }, set = async (h, L, what, more) => { // ทั้งชุดก่อน ไม่ผ่านก็ตัดข้อที่ทำให้เสียแล้วลองใหม่ ไม่เกินสองครั้ง
      for (let i = 0; i < 3 && L.length; i++) { const x = KDK.floor(h(), L); if (x && more) x.done = more; if (await go(x, what, L)) return true; if (!blame.length) return false; L = L.filter((x, k) => !blame.includes(k)); } return false;
    }, pic = !!mine.at(-1)?.imgs?.length, c = tint(html, !pic);
    if (!await set(() => c?.html || html, F, c ? 'mend' : 'fit', c?.done)) {
      if (c && !await go(c, 'mend') && !pic) await go(tint(html, false), 'mend'); // ปรับพื้นปุ่มแล้วมีที่อื่นเสีย: ลองใหม่เฉพาะสีตัวหนังสือ
      if (!await set(now, F.filter(x => x.k !== 'tap'), 'fit')) for (const k of new Set(F.map(x => x.k))) if (k !== 'tap') await go(KDK.floor(now(), F, [k]), 'fit'); // บอกไม่ได้ว่าข้อไหน: ลองทีละเรื่อง
      await set(now, F.filter(x => x.k === 'tap'), 'fit');
    }
    const inked = n0 && !pic && await go(KDK.ink(now(), best?.v.list || r.list, keep), 'mend');
    if (best && !best.shot && !off) { const v = await inspect({ shots: true, tap: false, html: best.html }); if (v?.done) best.v = v; else off = true; } if (!best || off) return null; const v = best.v; // ลองหลายแบบโดยไม่ถ่ายภาพ แล้วถ่ายของแบบที่เลือกครั้งเดียว
    try { await H.mended(id, +ownKey.split(':')[1], html, best.html); } catch { return null; } // บันทึกไม่ได้ (มีเวอร์ชันใหม่กว่าแล้ว): ใช้หน้าเดิม
    if (H.key === 'art:' + id && H.content() === best.html) paint(html, best.html, ''); const seen = new Set(v.list.map(idOf)); v.list.push(...r.list.filter(x => /^(?:dead|clickerr|form|blank|error|emoji)$/.test(x.t) && !seen.has(idOf(x)))); return { r: { ...v, n: r.n, done1: best.done, fit1: f0 - best.f || +inked }, html: best.html, n: n0 - best.n, fit: f0 - best.f };
  }
  const STEP = { mend: () => L4('ปรับสีตัวหนังสือที่จางให้อ่านออก', 'Making the pale text readable'), fit: () => L4('ปรับขนาดปุ่มและตัวหนังสือให้พอดีมือถือ', 'Sizing buttons and text for a phone'), phone: () => L4('ดูบนจอมือถือ', 'Looking at it on a phone'), tap: () => L4('ลองกดปุ่มแบบคนใช้', 'Pressing the buttons'), wide: () => L4('ดูบนจอคอม', 'Looking at it on a computer') };
  const rows = list => `<ul class="kd-iss">${list.map(x => `<li class="${hard(x) ? 'm' : ''}"><span data-notr>${esc(L4(say(x, 0), say(x, 1)))}</span>${x.where || x.old ? `<small>${[x.where && (x.where === 'phone' ? L4('มือถือ', 'Phone') : L4('คอม', 'Computer')), x.old && L4('มีมาก่อนงานนี้', 'was there before')].filter(Boolean).join(' · ')}</small>` : ''}</li>`).join('')}</ul>`;
  const HEAD = /^ตรวจผลลัพธ์อัตโนมัติ รอบ (\d+)(?:(?: · กดปุ่ม (\d+))? · พบ (\d+))?/;
  /** การ์ดในแชต: AI ดูอะไรของงานตัวเองบ้าง */
  function card(m) {
    const h = HEAD.exec(m.content || ''), l = m.look || (h?.[3] != null ? { steps: h[2] ? ['phone', 'tap', 'wide'] : ['phone', 'wide'], n: +h[2] || 0, count: +h[3], round: +h[1] } : null); if (!l) return ''; const pics = l.pics?.length ? l.pics : m.imgs || attImgsOf(m.content || ''), n = l.list?.length ?? l.count ?? 0;
    const wrap = h => `<div class="${m.role === 'assistant' ? '' : 'msg ai '}kd-card">${h}</div>`, pic = (s, i) => `<img src="${esc(s)}" alt="${i ? L4('หน้าเว็บบนจอคอม', 'The page on a computer') : L4('หน้าเว็บบนจอมือถือ', 'The page on a phone')}" loading="lazy">`;
    if (l.step) return wrap(`<p class="kd-now" role="status"><i></i>${L4(`AI กำลัง${STEP[l.step]()}`, `The AI is ${STEP[l.step]().replace(/^./, c => c.toLowerCase())}`)}</p>`);
    const what = [l.steps.includes('wide') ? L4('ดูจอมือถือและจอคอม', 'Phone and computer seen') : L4('ดูหน้าเว็บ', 'Page seen'), l.n ? L4(`ลองกด ${l.n} ปุ่ม`, `${l.n} button${l.n > 1 ? 's' : ''} pressed`) : '', l.mend ? L4(`ปรับสีที่อ่านยากให้แล้ว ${l.mend} จุด ไม่ใช้ AI`, `${l.mend} pale text${l.mend > 1 ? 's' : ''} fixed without the AI`) : '', l.fit ? L4(`ปรับขนาดและป้ายชื่อให้ใช้ง่ายบนมือถือ ${l.fit} จุด ไม่ใช้ AI`, `${l.fit} size${l.fit > 1 ? 's' : ''} or label${l.fit > 1 ? 's' : ''} fixed for phones without the AI`) : '', l.round > 1 ? L4(`รอบ ${l.round}`, `round ${l.round}`) : ''].filter(Boolean).join(' · ');
    const say1 = n && l.list?.every(x => x.old) ? L4(`งานนี้ไม่ทำให้อะไรผิดเพิ่ม · มี ${n} เรื่องที่มีมาก่อน`, `Nothing new is wrong. ${n} thing${n > 1 ? 's were' : ' was'} there before.`) : l.end === 'ok' ? L4('ตรวจแล้ว ไม่มีจุดผิด', 'Checked. Nothing wrong found.') : l.first ? L4('AI เปิดดูหน้าที่ทำแล้ว กำลังเก็บรายละเอียด', 'The AI looked at its new page and is tidying the details') : !n && l.end !== 'left' ? L4('เปิดดูหน้าเว็บแล้ว วัดไม่พบจุดผิด', 'Page opened. Nothing wrong measured.') : l.end === 'left' ? L4(`ยังเหลือ ${n} เรื่องที่ AI แก้ไม่สำเร็จ`, `${n} thing${n > 1 ? 's' : ''} the AI could not fix`) : L4(`AI ดูหน้าเว็บแล้ว พบ ${n} เรื่องให้แก้`, `The AI looked at its page and found ${n} thing${n > 1 ? 's' : ''} to fix`);
    const more = (l.list?.length ? rows(l.list) : '') + (pics?.length ? `<div class="kd-pics">${pics.slice(0, 2).map(pic).join('')}</div>` : ''), head = `<i class="kd-st ${l.end === 'left' ? 'left' : n ? 'fix' : 'ok'}">${ic(n ? 'eye' : 'check', 'sm')}</i><span><b>${say1}</b><small>${what}</small></span>`;
    return wrap(more ? `<details${l.end === 'left' ? ' open' : ''}><summary>${head}${ic('down', 'sm')}</summary>${more}</details>` : `<div class="kd-sum">${head}</div>`);
  }
  const drawCard = m => { const el = H.list?.children[H.msgs.indexOf(m)], c = el?.classList.contains('kd-card') ? el : el?.querySelector('.kd-card'); if (c) c.outerHTML = card(m); else H.redraw(); };
  async function userCheck() { // ผู้ใช้กดตรวจเอง: วัดอย่างเดียว ไม่เรียก AI
    if (H.busy || S.looking) return; if (H.code) IDE.round = 0; const r = await inspect({ shots: false }); if (!r) return; H.pane('run'); S.rep = r; S.mode = 'check'; draw();
  }
  const fixAll = () => { const l = S.rep.list; setMode(''); H.pane('ai'); H.say({ own: true, text: L4(`แก้ ${l.length} เรื่องที่ตรวจเจอบนหน้านี้`, `Fix the ${l.length} thing${l.length > 1 ? 's' : ''} found on this page`), block: `\n\n[Kyber Design]\n${H.note}เปิดหน้า ${S.page} จริงแล้ววัดได้ดังนี้:\n${forAI(l)}\nแก้ให้ครบโดยไม่เปลี่ยนส่วนอื่นของหน้า`, images: [] }); };

  // ---------- แถบเครื่องมือ ----------
  function setMode(m) {
    const old = S.mode; if (old === 'style' && m !== 'style') closeStyle(); if (old === 'cmp') dropCmp(); if (old === 'vers' && S.vers) { post({ op: 'swap', id: 1, v: null }); S.vers = null; } S.mode = m; if (m) S.note = null; if (m !== 'mark') { S.marks = []; post({ op: 'clear' }); }
    post({ op: 'mode', mode: m === 'mark' || m === 'text' ? m : 'off' }); draw(); if (m === 'style') openStyle(); else if (m === 'cmp') openCmp(); else if (m === 'check') { S.rep = null; S.mode = ''; userCheck(); }
  }
  const btn = (k, label, cls = '', dis) => `<button type="button" class="v-btn ${cls}" data-k="${k}"${dis ? ' disabled' : ''}>${label}</button>`;
  const seg5 = (key, cur, label, pic) => `<div class="kd-f"><span>${label}</span><div class="v-seg kd-s5" role="group" aria-label="${label}">${[0, 1, 2, 3, 4].map(i => `<button type="button" data-set="${key}:${i}" aria-pressed="${cur === i}" aria-label="${label} ${i + 1}/5">${svg(pic(i))}</button>`).join('')}</div></div>`;
  const more = (k, icon, label) => `<button type="button" data-k="${k}"${S.busy ? ' disabled' : ''}>${icon}<span>${label}</span></button>`;
  const quick = m => { const e = m.els[0], t = e.tag; return e.p3 ? [L4('ใหญ่ขึ้น', 'Bigger'), L4('ยาวขึ้นอีกนิด', 'A bit longer'), L4('เปลี่ยนสี', 'Another colour'), L4('ให้แตะกับชิ้นข้าง ๆ', 'Make it touch its neighbour'), L4('ผิวมนขึ้น', 'Smoother')] : m.els.length > 1 ? [L4('จัดให้เสมอกัน', 'Line them up'), L4('เว้นห่างขึ้น', 'More space between'), L4('เรียบลง', 'Simpler'), L4('เรียงใหม่ให้อ่านง่าย', 'Easier to scan')] : /^(?:img|svg|video|picture|canvas)$/.test(t) ? [L4('ใหญ่ขึ้น', 'Bigger'), L4('เปลี่ยนรูป', 'Another picture'), L4('มุมโค้ง', 'Rounded corners'), L4('จัดกึ่งกลาง', 'Centre it')] : t === 'button' || (t === 'a' && /btn|button|cta/i.test(e.cls)) ? [L4('เด่นขึ้น', 'Stand out more'), L4('ใหญ่ขึ้น', 'Bigger'), L4('เปลี่ยนสี', 'Another colour'), L4('เต็มความกว้าง', 'Full width')] : /^(?:h\d|p|span|small|b|strong|li|label|a)$/.test(t) ? [L4('ใหญ่ขึ้น', 'Bigger'), L4('เด่นขึ้น', 'Stand out more'), L4('เขียนใหม่ให้กระชับ', 'Shorter wording'), L4('เปลี่ยนสี', 'Another colour')] : [L4('เรียบลง', 'Simpler'), L4('เด่นขึ้น', 'Stand out more'), L4('เว้นห่างขึ้น', 'More space'), L4('เปลี่ยนสีพื้น', 'Another background')]; };
  function panel() {
    const M = S.marks;
    if (S.mode === 'mark') {
      const m = M.find(x => x.id === S.cur) || M.at(-1), locks = S.locks.length ? `<div class="kd-locks">${ic('lock', 'sm')}<span>${L4(`ล็อกไว้ ${S.locks.length} ส่วน`, `${S.locks.length} locked part${S.locks.length > 1 ? 's' : ''}`)}</span><button type="button" class="kd-link" data-k="unlock">${L4('ปลดล็อกทั้งหมด', 'Unlock all')}</button></div>` : '';
      if (!m) return `<p class="kd-hint">${S.three ? L4('แตะชิ้นในฉาก 3 มิติที่อยากเปลี่ยน หรือลากวงหลายชิ้น', 'Tap the part of the 3D scene you want changed, or draw a circle around several.') : matchMedia('(hover: hover)').matches ? L4('คลิกหรือลากวงส่วนที่อยากเปลี่ยน วงได้หลายจุด', 'Click a part, or drag a circle around it. You can mark several.') : L4('แตะหรือลากวงส่วนที่อยากเปลี่ยน วงได้หลายจุด · เลื่อนหน้าด้วยสองนิ้ว', 'Tap a part, or draw a circle around it. You can mark several. Scroll with two fingers.')}</p>${locks}`;
      return `${M.length > 1 ? `<div class="kd-spots" role="group" aria-label="${L4('จุดที่วงไว้', 'Marked spots')}">${M.map(x => `<button type="button" class="kd-no" data-go="${x.id}" aria-pressed="${x === m}" aria-label="${L4(`จุดที่ ${x.no}`, `Spot ${x.no}`)}${x.note.trim() ? ' ✓' : ''}">${x.no}</button>`).join('')}<span>${L4('ส่งพร้อมกันครั้งเดียว', 'All sent together')}</span></div>` : ''}<div class="kd-top"><span class="kd-what" data-notr>${esc(name(m))}</span>${m.up ? `<button type="button" class="kd-ib" data-wide="${m.id}" aria-label="${L4('เลือกให้กว้างขึ้น', 'Select a larger part')}" title="${L4('เลือกให้กว้างขึ้น', 'Select a larger part')}">${ic('expand', 'sm')}</button>` : ''}<button type="button" class="kd-ib" data-drop="${m.id}" aria-label="${L4('ยกเลิกจุดนี้', 'Clear this spot')}" title="${L4('ยกเลิกจุดนี้', 'Clear this spot')}">${ic('x', 'sm')}</button></div>
        <div class="kd-in"><textarea class="kd-note" rows="1" data-note="${m.id}" maxlength="600" placeholder="${L4('อยากให้เปลี่ยนเป็นยังไง', 'What should change?')}" aria-label="${L4(`คำสั่งสำหรับจุดที่ ${m.no}`, `Request for spot ${m.no}`)}" enterkeyhint="send">${esc(m.note)}</textarea><button type="button" class="kd-go" data-k="send" aria-label="${L4('ให้ AI แก้', 'Ask the AI')}" title="${L4('ให้ AI แก้', 'Ask the AI')}"${S.busy ? ' disabled' : ''}>${S.busy ? '<i></i>' : ic('up')}</button></div>
        <div class="kd-q" role="group" aria-label="${L4('คำสั่งสำเร็จรูป', 'Quick requests')}">${quick(m).map(t => `<button type="button" data-quick="${esc(t)}" aria-pressed="${m.note.includes(t)}">${esc(t)}</button>`).join('')}</div>
        <div class="kd-more">${M.length > 1 || m.els[0].p3 ? '' : more('vers', ic('layers', 'sm'), L4('ขอ 3 แบบ', '3 versions'))}${M.some(x => x.els[0].p3) ? '' : more('lock', ic('lock', 'sm'), L4('ล็อกไว้', 'Lock'))}${more('del', ic('trash', 'sm'), L4('เอาออก', 'Remove'))}</div>${locks}`;
    }
    if (S.mode === 'text') return `<p class="kd-hint">${L4('แตะข้อความบนหน้าแล้วพิมพ์ทับได้เลย กด Enter เพื่อบันทึก ไม่ใช้เครดิต AI', 'Tap any text on the page and type over it. Enter saves. No AI cost.')}</p>`;
    if (S.mode === 'vers') { const { list, cur } = S.vers; return `<div class="kd-vers"><div class="v-seg" role="group" aria-label="${L4('แบบให้เลือก', 'Versions')}">${[0, ...list.map((v, i) => i + 1)].map(i => `<button type="button" data-v="${i}" aria-pressed="${cur === i}">${i ? L4(`แบบ ${i}`, `No. ${i}`) : L4('เดิม', 'Now')}</button>`).join('')}</div>${cur && list[cur - 1].name ? `<span class="kd-vn" data-notr>${esc(list[cur - 1].name)}</span>` : ''}</div><div class="kd-acts">${btn('take', L4('ใช้แบบนี้', 'Use this one'), 'ink', !cur)}${btn('close', L4('คงแบบเดิม', 'Keep as it is'))}</div>`; }
    if (S.mode === 'cmp') return `<div class="kd-vers"><div class="v-seg" role="group" aria-label="${L4('เทียบกับ', 'Compare with')}">${[[0, L4('ก่อนแก้ล่าสุด', 'Before the last change')], [1, L4('ตอนเปิดโปรเจกต์', 'When I opened it')]].map(([v, t]) => `<button type="button" data-cmp="${v}" aria-pressed="${!!S.cmpAll === !!v}">${t}</button>`).join('')}</div></div><div class="kd-acts">${btn('undo', L4(`ย้อนการแก้ล่าสุด`, 'Undo the last change'), '', !S.undo.length)}${btn('close', L4('เสร็จ', 'Done'), 'ink')}</div>`;
    if (S.mode === 'check' && S.rep) { const l = S.rep.list; return l.length ? `${rows(l)}<div class="kd-acts">${btn('fix', L4('ให้ AI แก้ทั้งหมด', 'Let the AI fix these'), 'ink')}${btn('close', L4('ปิด', 'Close'))}</div>` : `<p class="kd-hint kd-ok">${ic('check', 'sm')} ${L4(`ตรวจจอมือถือกับจอคอม และลองกด ${S.rep.n} ปุ่มแล้ว ไม่พบจุดผิด`, `Phone and computer sizes checked, ${S.rep.n} button${S.rep.n === 1 ? '' : 's'} pressed. Nothing wrong found.`)}</p>`; }
    if (S.mode !== 'style') return ''; if (!S.look) return `<p class="kd-hint">${L4('กำลังอ่านสีและฟอนต์ของหน้านี้…', 'Reading the colours and fonts of this page…')}</p>`;
    const st = S.st, L = S.look, fonts = new Set(KDK.FONTS.map(f => f[0]));
    return `<div class="kd-style"><link rel="stylesheet" href="${esc(KDK.fontUrl([...fonts], 'Aaกขคง'))}">
      <div class="kd-f kd-wide"><span>${L4('ชุดสำเร็จ', 'Ready-made looks')}</span><div class="kd-sets" role="group" aria-label="${L4('ชุดสำเร็จ', 'Ready-made looks')}">${SETS.map(([n, x], i) => `<button type="button" data-look="${i}" aria-pressed="${isSet(x)}" class="${x.tone === 'dark' ? 'dk' : ''}" style="--c:${x.accent};--r:${[0, 4, 8, 13, 20][x.round ?? 2]}px;font-family:'${KDK.FONTS[x.font][0]}'"><b>Aa</b><i></i><span>${L4(...n)}</span></button>`).join('')}</div></div>
      <div class="kd-f kd-wide"><span>${L4('สีหลัก', 'Main colour')}</span>${L.accent ? `<div class="kd-sw" role="group" aria-label="${L4('สีหลัก', 'Main colour')}">${[L.accent, ...SWATCH.filter(c => c !== L.accent)].map((c, i) => `<button type="button" data-set="accent:${i ? c : ''}" style="--c:${esc(c)}" aria-pressed="${i ? st.accent === c : !st.accent}" aria-label="${i ? c : L4('สีเดิม', 'Current colour')}"></button>`).join('')}<label class="kd-own" style="--c:${esc(st.accent || L.accent)}"><input type="color" value="${esc(st.accent || L.accent)}" aria-label="${L4('เลือกสีเอง', 'Pick any colour')}">${ic('palette', 'sm')}</label></div>` : `<p class="kd-hint">${L4('หน้านี้ใช้แต่ขาวดำ ยังไม่มีสีหลักให้เปลี่ยน', 'This page is black and white, so there is no main colour to change yet')}</p>`}</div>
      <div class="kd-f kd-wide"><span>${L4('ฟอนต์', 'Font')}</span><div class="kd-fonts" role="group" aria-label="${L4('ฟอนต์', 'Font')}"><button type="button" data-set="font:" aria-pressed="${st.font == null}"><b>${L4('เดิม', 'Now')}</b><small data-notr>${esc(L.fonts.body.slice(0, 22))}</small></button>${KDK.FONTS.map((f, i) => `<button type="button" data-set="font:${i}" aria-pressed="${st.font === i}"><b style="font-family:'${f[0]}'">กขค Aa</b><small data-notr>${f[0]}</small></button>`).join('')}</div></div>
      ${seg5('round', st.round ?? 2, L4('ความโค้ง', 'Corners'), i => `<path d="M5 20V${5 + i * 3.2}${i ? `A${i * 3.2} ${i * 3.2} 0 0 1 ${5 + i * 3.2} 5` : ''}H20"/>`)}${seg5('space', st.space ?? 2, L4('ระยะห่าง', 'Spacing'), i => `<path d="M5 ${12 - 2 - i * 1.8}h14M5 12h14M5 ${12 + 2 + i * 1.8}h14"/>`)}
      <div class="kd-f"><span>${L4('โทน', 'Tone')}</span><div class="v-seg" role="group" aria-label="${L4('โทน', 'Tone')}">${[['', L4('เดิม', 'Now')], ['light', L4('สว่าง', 'Light')], ['dark', L4('มืด', 'Dark')]].map(([v, t]) => `<button type="button" data-set="tone:${v}" aria-pressed="${(st.tone || '') === v}">${t}</button>`).join('')}</div></div></div>
      <div class="kd-acts">${btn('reset', L4('คืนค่าเดิม', 'Reset'), '', !Object.keys(st).length)}${btn('close', L4('เสร็จ', 'Done'), 'ink')}</div>`;
  }
  const TOOLS = () => [['mark', LASSO, L4('วงแก้', 'Mark')], ['text', TYPE, L4('ข้อความ', 'Text')], ['style', ic('palette'), L4('สไตล์', 'Style')], ['check', ic('eye'), L4('ตรวจ', 'Check')], ['cmp', ic('compare'), L4('เทียบ', 'Compare')]];
  function draw() {
    const el = S.el; if (!el?.isConnected) return; el.hidden = !live(); if (el.hidden) return scan(0); const a = document.activeElement, id = el.contains(a) && a.dataset.note, sel = id ? [a.selectionStart, a.selectionEnd] : null, top = el.querySelector('.kd-p')?.scrollTop || 0, fx = el.querySelector('.kd-fonts')?.scrollLeft || 0, lx = el.querySelector('.kd-sets')?.scrollLeft || 0;
    scan(S.looking || S.bg); const run = k => `<div class="kd-bar kd-run" role="status"><i></i>${STEP[k]()}…</div>`; if (S.looking) { el.innerHTML = run(S.looking); return requestAnimationFrame(() => { H.fit(); scan(S.looking); }); }
    H.shell?.toggleAttribute('data-kdon', !!S.mode); const p = panel(), n = S.note, ask1 = S.mode === 'mark' && S.marks.length; el.innerHTML = `${n ? `<div class="kd-p kd-msg ${n.bad ? 'bad' : ''}"><span>${esc(n.text)}</span>${(n.acts || []).map(([k, t]) => `<button type="button" class="kd-link" data-k="${k}">${t}</button>`).join('')}<button type="button" class="kd-ib" data-k="nonote" aria-label="${L4('ปิดข้อความ', 'Dismiss')}">${ic('x', 'sm')}</button></div>` : ''}${p ? `<div class="kd-p ${ask1 ? 'kd-ask' : ''} ${S.seen === S.mode + !!ask1 ? 'still' : ''}">${p}</div>` : ''}${S.bg && !p ? run(S.bg) : `<div class="kd-bar" role="toolbar" aria-label="Kyber Design"><b class="kd-nm">Kyber Design</b>${TOOLS().map(([k, i, t]) => `<button type="button" data-tool="${k}" aria-pressed="${S.mode === k || (k === 'mark' && S.mode === 'vers')}"${k === 'cmp' && !canCmp() ? ` disabled title="${L4('ยังไม่มีการแก้ให้เทียบ', 'No changes to compare yet')}"` : ''}>${i}<span>${t}</span></button>`).join('')}<button type="button" data-k="undo" class="kd-un" aria-label="${L4('ย้อนการแก้ล่าสุด', 'Undo the last change')}" title="${S.undo.length ? esc(L4('ย้อน: ', 'Undo: ') + S.undo.at(-1).label) : ''}"${S.undo.length && !S.busy ? '' : ' disabled'}>${ic('undo')}</button></div>`}`;
    S.seen = p ? S.mode + !!ask1 : ''; if (sel) { const x = E(`[data-note="${id}"]`); x?.focus({ preventScroll: true }); try { x?.setSelectionRange(...sel); } catch { /* ช่องหายไปแล้ว */ } } grow(E('.kd-note')); const q2 = E('.kd-p:last-of-type'); if (q2) q2.scrollTop = top; const f = E('.kd-fonts'); if (f) f.scrollLeft = fx; const l = E('.kd-sets'); if (l) l.scrollLeft = lx; place(); requestAnimationFrame(() => { H.fit(); fitCmp(); place(); scan(S.bg); });
  }
  const pick = v => { const [k, x] = v.split(':'); if (!x) delete S.st[k]; else S.st[k] = k === 'accent' || k === 'tone' ? x : +x; if ((k === 'round' || k === 'space') && S.st[k] === 2) delete S.st[k]; S.st = { ...S.st }; restyle(); };
  function click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, k = d.k;
    if (d.tool) return setMode(S.mode === d.tool || (d.tool === 'mark' && S.mode === 'vers') ? '' : d.tool); if (d.set != null) return pick(d.set); if (d.look != null) { const x = SETS[+d.look][1]; S.st = isSet(x) ? {} : { ...x }; return restyle(); } if (d.quick) { const m = S.marks.find(x => x.id === S.cur) || S.marks.at(-1); if (!m) return; m.note = m.note.includes(d.quick) ? m.note.replace(d.quick, '').replace(/\s{2,}/g, ' ').trim() : flat(m.note + ' ' + d.quick); draw(); const n = E('.kd-note'); if (matchMedia('(hover: hover)').matches) { n?.focus({ preventScroll: true }); n?.setSelectionRange(n.value.length, n.value.length); } return; } if (d.v != null) return view(+d.v); if (d.cmp != null) { S.cmpAll = !!+d.cmp; return openCmp(); }
    if (d.go) { S.cur = +d.go; post({ op: 'focus', id: S.cur }); return draw(); } if (d.wide) return post({ op: 'wider', id: +d.wide });
    if (d.drop) { S.marks = S.marks.filter(m => m.id !== +d.drop); S.marks.forEach((m, i) => { m.no = i + 1; }); post({ op: 'drop', id: +d.drop }); return draw(); }
    if (k === 'send') send(); else if (k === 'vers') send('vers'); else if (k === 'lock') lock(); else if (k === 'del') remove(); else if (k === 'unlock') { S.locks = []; saveLocks(); draw(); } else if (k === 'take') take().catch(x => toast(x.message, 'bad')); else if (k === 'close') setMode(''); else if (k === 'reset') { S.st = {}; restyle(); } else if (k === 'fix') fixAll(); else if (k === 'aistyle') aiStyle(); else if (k === 'undo') { S.note = null; setMode(''); undo(); } else if (k === 'cmp') setMode('cmp'); else if (k === 'nonote') { S.note = null; draw(); }
  }
  const grow = t => { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 118) + 'px'; };
  /** จอกว้าง: กล่องสั่งลอยอยู่ข้างจุดที่วง ไม่ทับชิ้นนั้น · จอแคบ: อยู่เหนือแถบเครื่องมือตามปกติ */
  function place() {
    if (S.el && H.stage) S.el.style.setProperty('--kd-room', Math.max(200, Math.round(S.el.getBoundingClientRect().top - H.stage.getBoundingClientRect().top - 4)) + 'px'); // แผงลอยสูงได้ไม่เกินหน้าตัวอย่าง (เปิด Console อยู่ = เตี้ยลงแล้วเลื่อนข้างใน)
    const p = E('.kd-ask'), m = S.marks.find(x => x.id === S.cur) || S.marks.at(-1); if (!p) return; if (!m || !H.frame || S.el.clientWidth < 620) { p.style.translate = ''; return; }
    const f = H.frame.getBoundingClientRect(), o = S.el.getBoundingClientRect(), t = H.stage.getBoundingClientRect(), k = f.width / (m.vw || f.width), x = f.left + m.box.x * k, y = f.top + (m.box.y - (S.y || 0)) * k, w = m.box.w * k, h = m.box.h * k, pw = p.offsetWidth, ph = p.offsetHeight, g = 14, fit = (v, a, b) => Math.max(a, Math.min(b, v)), L = t.left + 8, R = t.right - 8 - pw, T = t.top + 8, B = t.bottom - 8 - ph;
    const [X, Y] = x + w + g <= R ? [x + w + g, y - 8] : x - g - pw >= L ? [x - g - pw, y - 8] : y + h + g <= B ? [x, y + h + g] : y - g - ph >= T ? [x, y - g - ph] : [t.left + (t.width - pw) / 2, B]; p.style.translate = `${fit(X, L, R) - o.left}px ${fit(Y, T, B) - o.top}px`;
  }
  /** เส้นแสงกวาดบนหน้าตัวอย่างตอน AI กำลังเปิดดู */
  function scan(on) { if (!on || !live()) { S.beam?.remove(); S.beam = null; return; } if (!S.beam) { S.beam = document.createElement('div'); S.beam.className = 'kd-beam'; S.beam.setAttribute('aria-hidden', 'true'); H.stage.append(S.beam); } const o = H.stage.getBoundingClientRect(), r = H.frame.getBoundingClientRect(); S.beam.style.cssText = `left:${r.left - o.left}px;top:${r.top - o.top}px;width:${r.width}px;height:${r.height}px`; }
  function mount() {
    const at = H.under; if (!at) return; let el = S.el;
    if (!el) {
      el = S.el = Object.assign(document.createElement('div'), { className: 'kd' }); let t = 0; el.onclick = click; el.onkeydown = e => { if (e.target.dataset.note && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } else if (e.key === 'Escape' && S.mode) { e.stopPropagation(); setMode(''); } };
      el.oninput = e => { if (e.target.dataset.note) { const m = S.marks.find(x => x.id === +e.target.dataset.note); if (m) m.note = e.target.value; grow(e.target); } else if (e.target.type === 'color') { const v = e.target.value; clearTimeout(t); t = setTimeout(() => pick('accent:' + v), 90); } };
    }
    if (at.nextElementSibling !== el) at.after(el);
  }
  /** หน้าตัวอย่างเพิ่งรันใหม่ (page = ไฟล์ HTML ที่แสดง หรือ null) */
  function ran(page) {
    gone(); if (S.pid !== H.key) { S.pid = H.key; const t = S.task?.pid === H.key ? S.task : null; Object.assign(S, { undo: [], marks: [], mode: '', note: null, first: t?.files || texts(), task: t, key: '', cmpAll: false }); /* สั่ง AI ก่อนเปิดหน้าครั้งแรก: งานนั้นยังเดินอยู่ */ try { S.locks = JSON.parse(localStorage.getItem(lockKey()) || '[]').filter(l => l?.sel && H.has(l.path)); } catch { S.locks = []; } }
    S.page = page || ''; S.ready = false; S.marks = []; S.vers = null; S.inl = null; dropCmp(); if (S.mode !== 'style' && S.mode !== 'mark' && S.mode !== 'text') S.mode = ''; mount(); draw();
  }
  function reset() { clearTimeout(S.saveT); S.saveT = 0; dropCmp(); Object.assign(S, { pid: null, page: '', mode: '', marks: [], undo: [], locks: [], note: null, vers: null, task: null, base: null, out: null, first: null, looking: '' }); H.over(null); scan(0); if (S.el) S.el.hidden = true; }
  const has1 = () => S.mode === 'mark' && S.marks.length > 0;
  return { hear, ran, reset, begin, finish, check, checkMade, report, card, marked: has1, send, lockText, guard, hold, heldSay, stored, fresh, draw, fit: () => { fitCmp(); place(); }, S };
  };
  const code = make(CODE), art = make(ART), HEAD = /^ตรวจผลลัพธ์อัตโนมัติ รอบ \d+(?: · กดปุ่ม \d+)? · พบ \d+/;

  // ---------- แชต: เปิดแผง คำตอบใหม่ และตรวจงานเอง ----------
  const ART1 = /\[\[art:(\d+)\|(\d+)\|/g, lastArt = t => [...String(t || '').matchAll(ART1)].pop();
  function artHead() { const a = chat.art, v = $('#cv-v'); if (!a || !v) return; v.innerHTML = (a.versions || []).map(x => `<option value="${x.ver}" ${x.ver === chat.artV ? 'selected' : ''}>v${x.ver}</option>`).join(''); v.hidden = (a.versions?.length || 0) < 2; $('#cv-sh').hidden = !a.id; $('#canvas').classList.toggle('is-art', !!a.id); }
  /** แผงข้างแชตเพิ่งเปิดหน้านี้ (Artifact หรือบล็อกโค้ด HTML) */
  function open(html) { const id = chat.art?.id || 0, key = id ? 'art:' + id : 'loose:' + (chat.id || 0); if (!A || A.key !== key || (!id && A.html !== html)) A = { key: id ? key : key + ':' + html.length, id, html }; else Object.assign(A, { html, mine: chat.artV === A.mine ? A.mine : 0 }); return ART.run(); }
  function close() { if (A) art.fresh(); sheet1?.close(); sheet1 = null; A = null; art.reset(); }
/** คำตอบในแชตจบ: แผงแสดงเวอร์ชันใหม่ (จอกว้างเปิดแผงให้เอง) แล้ว AI เปิดดูงานตัวเอง · made = แผงพร้อมแล้ว, ตัวมันเอง = ตรวจเสร็จแล้ว */
  // ---------- ภาพย่อบนการ์ด Artifact ----------
  /** ภาพส่วนบนของหน้า ขนาดพอดีการ์ด */
  async function cover(src) { const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }), c = document.createElement('canvas'); c.width = 920; c.height = 560; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 920, 560); g.drawImage(im, 0, 0, 920, im.height * 920 / im.width); return c.toDataURL('image/jpeg', .84); }
  const FAR = /<img[^>]+src\s*=\s*["']?https?:|url\(\s*["']?https?:(?!\/\/fonts\.)/i; // รูปจากเว็บอื่น: จับภาพไม่ติด
  const shelf = (k, t) => { AKT.set(k, t); if (AKT.size > 24) AKT.delete(AKT.keys().next().value); return t; };
  let line = Promise.resolve(), ownKey = '', making = 0;
  const thumb = (id, v) => line = line.catch(() => {}).then(async () => { // ทีละหน้า: กรอบเดียวพอ ไม่หนักเครื่อง
    const k = id + ':' + v; await nap(150); for (let i = 0; i < 60 && (making || art.S.bg || art.S.looking); i++) await nap(400); if (AKT.get(k)) return AKT.get(k); // AI กำลังดูหน้านี้อยู่ ใช้ภาพเดียวกัน
    const html = A?.id === id && chat.artV === v ? A.html : (await api(`/artifacts/${id}?v=${v}`)).html; if (FAR.test(html)) return shelf(k, { html });
    const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.className = 'kd-probe'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); const z = Math.min(1, innerWidth / 1280, innerHeight / 780); f.style.cssText = `width:1280px;height:780px;transform:scale(${z})`; document.body.append(f); const P = sheetOf(f, STILL + instrument(html, true), ARTF, () => {});
    try { await settled(P); await nap(700); const s = await P.shot({ ratio: .72, tall: 780 }); return shelf(k, s.img ? { img: await cover(s.img) } : { html }); } finally { P.close(); f.remove(); }
  });
  /** หน้าจริงแบบย่อ: เงียบ ไม่เด้งหน้าต่าง และหยุดวาดภาพเคลื่อนไหวเองหลัง 4 วินาที */
  const STILL = '<script>(()=>{const R=window.requestAnimationFrame,t=performance.now();window.requestAnimationFrame=f=>performance.now()-t<4000?R.call(window,f):0;window.AudioContext=window.webkitAudioContext=function(){throw new Error("off")};HTMLMediaElement.prototype.play=()=>Promise.resolve();window.alert=window.confirm=window.prompt=()=>null})()</'.concat('script>');
  function mini(box, html) { const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.tabIndex = -1; f.title = ''; f.style.transform = `scale(${box.clientWidth / 1280})`; const P = sheetOf(f, STILL + html, ARTF, () => {}); box.append(f); f.onload = () => setTimeout(() => P.close(), 3000); }
  /** แผงปิดอยู่ (หรือเปิดหน้าอื่น): ส่วนที่ล็อกไว้ก็ต้องเหมือนเดิม จึงใส่คืนในเวอร์ชันที่ AI เพิ่งเก็บ */
  async function locked(a, ver) { const l = art.stored('art:' + a.id); if (!l.length) return; const r = art.hold(a.html, l); if (r.n) { try { await api('/artifacts/' + a.id, { method: 'PUT', body: { html: r.html, into: ver, mend: 1 } }); a.html = r.html; } catch (x) { console.warn('Kyber Design', x); return; } } art.heldSay(r.n, r.lost); }
  const WHOLE = /<(?:!doctype\s+html|html|body)[\s>]/i; // หน้าเต็ม: ตัวอย่างโค้ดสั้น ๆ ในคำตอบต้องไม่มาแทนหน้าที่เปิดอยู่
  function made(ai, round = 1) {
    let up; const shown = new Promise(r => { up = r; }), cid = chat.id; making++;
    const job = (async () => {
      const m = lastArt(ai.content), put = a => { if (a) { chat.art = a; chat.artV = a.ver; $('#cv-t').textContent = a.title; Object.assign(A, { id: a.id, key: 'art:' + a.id }); if (art.S.task) art.S.task.pid = A.key; art.S.pid = A.key; artHead(); } chat.cvCode = A.html; $('#cv-c code').innerHTML = hlCode(A.html, 'html'); ART.pane('run'); };
      if (m) {
        const a = await api(`/artifacts/${m[1]}?v=${m[2]}`); if (chat.id !== cid) return; if (ART.frame && (A.id === a.id || !A.id)) { Object.assign(A, { html: a.html, mine: 0 }); put(a); window.WP?.out('art', true); await ART.run(); if (await art.guard()) await ART.run(); } else { await locked(a, +m[2]); if (window.WP?.may('art:' + a.id) ?? (!A && $('#canvas')?.hidden && matchMedia('(min-width: 1200px)').matches)) await openArtifact(a.id, 0, true); } up();
        if (!document.hidden && chat.id === cid) { ownKey = a.id + ':' + m[2]; await art.checkMade(ai, A?.id === a.id ? A.html : a.html, round, a.id); }
      } else if (ART.frame && !A.id) { const b = window.WP?.fresh(ai) || [...String(ai.content || '').matchAll(/```html([^\n]*)\n([\s\S]*?)\n```/gi)].filter(x => !/version=\d/.test(x[1]) && (WHOLE.test(x[2]) || !WHOLE.test(A.html))).pop()?.[2]; if (b) { Object.assign(A, { html: b, mine: 0 }); put(); window.WP?.out('canvas', true); await ART.run(); if (await art.guard()) await ART.run(); } }
    })().catch(x => console.warn('Kyber Design', x)).finally(() => { making--; up(); ART.pane('run'); if (round === 1) art.finish(); }); job.made = shown; return job;
  }
  // ในหน้า Code ทุกอย่างผ่านชื่อเดิม (code.js เรียก KD.…) · แชตใช้ KD.art / KD.open / KD.made
  return { ...code, thumb, mini, isCheck: m => !!m.look || (m.role === 'user' && HEAD.test(m.content || '')), able: page => !!page && !window.DEMO, art, open, close, made, get page() { return A; } };
})();
