// งานเบื้องหลังของแชตและ Code (คู่กับ src/bg.js): แถวเหนือช่องพิมพ์ แผ่นรายการงาน และดึงคำตอบมาแสดงเมื่อ AI ทำต่อเอง
// โหลดเฉพาะแชตที่มีงานเบื้องหลัง (chat.js: bgCheck) · ถามเซิร์ฟเวอร์เฉพาะตอนที่มีงานค้าง และหน้านี้เปิดอยู่
window.BGW = (() => {
  const POLL = 3000, SOON = 1000, SLOW = 30e3, W = new Map(), FULL = new Map(); // W = แชตที่เฝ้าอยู่ · FULL = ผลฉบับเต็มที่ดึงมาแล้ว (0 = กำลังโหลด · null = โหลดไม่ได้)
  const S = { timer: 0, beat: 0, busy: false, again: false, box: null, cid: 0, open: new Set(), arm: 0, armT: 0, pid: 0, at: 0 };
  const live = t => t.status === 'queued' || t.status === 'running', list = w => w ? [...w.tasks.values()] : [], put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  /** หน้าที่เปิดอยู่ตอนนี้ (แชตหรือ Code) · null = หน้าอื่น */
  function cur() {
    const mode = curMode();
    if (mode === 'code') return typeof IDE === 'object' && IDE.pid && $('#cmsgs') ? { code: true, cid: +IDE.chatId || 0, msgs: IDE.msgs, busy: !!(IDE.busy || IDE.tail), row: '#cq' } : null;
    return mode === 'chat' && $('#msgs') ? { code: false, cid: +chat.id || 0, msgs: chat.msgs, busy: !!(chat.busy || chat.agentBusy), row: '#queue' } : null;
  }
  // tail = ยังมีเรื่องต้องปิดท้ายเมื่อทุกงานจบ · seen = ข้อความล่าสุดที่เคยโหลดมาแล้ว · none = งานที่ไม่มีข้อความผลในแชต (ผู้ใช้หยุดเอง) · touched = ไฟล์ที่งานเบื้องหลังแก้
  // idle, next = ต่อสตรีมแล้วไม่มีอะไรมา: เว้นระยะขึ้นเรื่อย ๆ ก่อนลองใหม่
  const at = cid => W.get(cid) || W.set(cid, { cid, pid: 0, tasks: new Map(), last: 0, turn: false, off: 0, seen: 0, tried: 0, idle: 0, next: 0, met: false, tail: false, none: new Set(), touched: new Set() }).get(cid);
  const of = id => { for (const w of W.values()) if (w.tasks.has(id)) return w.tasks.get(id); return null; };
  const age = (w, t) => Date.now() + w.off - (t.finished_at || 0), untold = w => list(w).filter(t => !t.told && !live(t));
  /** ผลเสร็จแล้วแต่ AI ยังตอบต่อไม่ได้ (ลิมิตเต็ม): เซิร์ฟเวอร์ลองใหม่เป็นระยะ หรือส่งไปกับข้อความถัดไปของผู้ใช้ */
  const held = w => { const u = untold(w); return !!u.length && !list(w).some(live) && !w.turn && (u.some(t => t.wait) || u.every(t => age(w, t) > 30e3)); };
  /** อีกกี่มิลลิวินาทีถึงถามใหม่ · 0 = ไม่มีอะไรค้างแล้ว */
  function gap(w, busy) {
    if (w.turn) return busy ? POLL : SOON; if (list(w).some(live)) return POLL;
    const u = untold(w); if (u.length) return !held(w) ? SOON : u.some(t => age(w, t) < 36e5) ? SLOW : 0;
    return w.tail ? POLL : 0;
  }

  // ---------- ถามเซิร์ฟเวอร์ ----------
  function watch() { const h = cur(); if (h?.cid) at(h.cid); clearTimeout(S.timer); S.timer = setTimeout(tick, 60); }
  async function tick() {
    clearTimeout(S.timer); S.timer = 0;
    if (S.busy) { S.again = true; return; }
    const h = cur(); if (!h?.cid || document.hidden || !navigator.onLine) return; // กลับมาที่หน้านี้แล้วค่อยเริ่มใหม่
    S.busy = true; S.again = false; let next = 0;
    try {
      const w = at(h.cid), rest = h.code ? [...W.values()].filter(x => x !== w && x.pid === IDE.pid && gap(x)) : []; // โปรเจกต์เดียวกันแต่คนละแชต: ยังต้องรับไฟล์ที่งานนั้นแก้
      for (const x of [w, ...rest]) await ask(x, h.code);
      paint(); await follow(w); for (const x of [w, ...rest]) await finish(x);
      next = Math.min(...[w, ...rest].map(x => gap(x, cur()?.busy) || Infinity));
    } catch { next = 10e3; } // เน็ตหลุดชั่วคราว
    S.busy = false; if (S.again) return watch(); if (next < Infinity) S.timer = setTimeout(tick, next);
  }
  async function ask(w, code) {
    const pid = code ? IDE.pid : 0, had = code ? [...IDE.files.keys()] : null, t0 = Date.now(); if (code && S.pid !== pid) { S.pid = pid; S.at = performance.timeOrigin; } // ครั้งแรก: ไฟล์ที่เปลี่ยนตั้งแต่เปิดหน้านี้
    const d = await api(`/tasks?chat=${w.cid}${code ? `&ago=${Math.round(t0 - S.at) + 8000}&n=${had.length}` : ''}`), h = cur();
    for (const t of d.tasks) if (of(t.id)?.status !== t.status) FULL.delete(t.id);
    if (!d.turn || d.last !== w.last) w.idle = w.next = 0;
    Object.assign(w, { off: d.now - Date.now(), last: d.last, turn: d.turn, tasks: new Map(d.tasks.map(t => [t.id, t])) }); if (code) w.pid = pid;
    if (!w.met) { w.met = true; if (h?.cid === w.cid && w.last <= newest(h.msgs)) for (const t of d.tasks) if (t.told) w.none.add(t.id); } // แชตเพิ่งเปิด ข้อความครบแล้ว
    if (w.turn || d.tasks.some(t => live(t) || !t.told)) w.tail = true;
    if (code && d.files && IDE.pid === pid) { S.at = t0; merge(w, d, had); }
  }
  /** ไฟล์ที่งานเบื้องหลังเขียน: ใส่ในตัวแก้โค้ดที่เปิดอยู่ · ไฟล์ที่ผู้ใช้พิมพ์ค้างไว้ไม่แตะ */
  function merge(w, d, had) {
    const got = d.files.filter(f => !IDE.dirty.has(f.path) && IDE.files.get(f.path) !== f.content), gone = d.paths ? had.filter(p => has(p) && !IDE.dirty.has(p) && !d.paths.includes(p)) : [], n = got.length + gone.length; if (!n) return;
    for (const p of [...got.map(f => f.path), ...gone]) w.touched.add(p);
    gone.forEach(p => { dropFile(p); if (IDE.local) mirror(() => DESK.remove(lkey(), p)); });
    toDisk(got); showFiles(got); setStatus(L4(`อัปเดต ${n} ไฟล์จากงานเบื้องหลังแล้ว ✓`, `${n} file${n > 1 ? 's' : ''} updated by background tasks ✓`));
  }
  /** หน้า Code: รับไฟล์ล่าสุดเดี๋ยวนี้ */
  async function files() { const h = cur(); if (h?.code && h.cid) await ask(at(h.cid), true); }

  // ---------- AI ทำต่อเอง: ดึงข้อความใหม่มาแสดง แล้วต่อสตรีมถ้ายังตอบอยู่ ----------
  const newest = msgs => Math.max(0, ...msgs.map(m => +(m.id || m.mid) || 0)), asks = m => m?.role === 'user';
  const KEEP = ['pyOut', 'imgs', 'pct', 'tps', 'note', 'agent', 'todos', 'mcps', 'unfold', 'thinkSec', 'cost', 'rounds', 'ctx', 'ran']; // มีเฉพาะในหน้านี้ เซิร์ฟเวอร์ไม่ได้เก็บ
  function carry(old, fresh) {
    let j = 0;
    for (const m of fresh) {
      const k = old.findIndex((o, n) => n >= j && o.role === m.role && (+(o.id || o.mid) === m.id || (asks(o) ? m.content.startsWith(o.content.trim()) : m.content === o.content))); if (k < 0) continue; j = k + 1;
      for (const p of KEEP) if (m[p] == null && old[k][p] != null) m[p] = old[k][p];
    }
    return fresh;
  }
  async function follow(w) {
    let h = cur(); if (h?.cid !== w.cid || h.busy) return;
    const lost = list(w).filter(t => t.told && !live(t) && !w.none.has(t.id) && !h.msgs.some(m => m.content?.includes(`[[bgres:${t.id}|`))); // ส่งผลให้ AI แล้วแต่หน้านี้ยังไม่เห็น (ไปกับข้อความของผู้ใช้)
    if (lost.length || (w.last > newest(h.msgs) && w.seen !== w.last)) {
      w.seen = w.last; lost.forEach(t => w.none.add(t.id));
      if (h.code) { IDE.round = 0; IDE.cont = 0; if (await reloadMsgs() && (IDE.busy || asks(IDE.msgs.at(-1)))) return; } // reloadMsgs ต่อสตรีมให้แล้ว
      else {
        const fresh = await api('/chats/' + w.cid); if (+chat.id !== w.cid || chat.busy || !Array.isArray(fresh)) return;
        for (const r of fresh) if (typeof r.sources === 'string') try { r.sources = JSON.parse(r.sources); } catch { r.sources = null; }
        chat.msgs = carry(chat.msgs, fresh); $('#e').textContent = ''; renderAll(); loadSide();
      }
    }
    h = cur(); const m = h?.msgs.at(-1); if (h?.cid !== w.cid || h.busy || !asks(m)) return;
    if (w.turn) { if (Date.now() < w.next) return; w.next = Date.now() + Math.min(30e3, 1500 * 2 ** w.idle++); }
    else { if (!m.content.startsWith(BG_RES) || w.tried === w.last) return; w.tried = w.last; } // ผลส่งไปแล้วแต่ไม่มีคำตอบ: ขอดูคำตอบรอบนั้นหนึ่งครั้ง (เห็นเหตุผลและปุ่มลองใหม่)
    if (h.code) codeSend({ resume: true }); else send({ resume: w.turn ? 'bg' : true });
  }
  /** ทุกงานจบและ AI ตอบแล้ว: ไฟล์ที่งานเบื้องหลังแก้ (และที่แก้ต่อหลังตรวจผล) ขึ้น GitHub ครั้งเดียว · ข้อความที่รอในคิวส่งต่อ · true = ทำที่นี่แล้ว */
  async function finish(w) {
    const h = cur(); if (!w.tail || !h || h.busy || w.turn || list(w).some(live) || (untold(w).length && !held(w))) return false; w.tail = false;
    if (h.code) { const f = new Set([...w.touched, ...(IDE.task?.touched || [])]); w.touched = new Set(); if (f.size) { IDE.task = { prompt: list(w).filter(t => t.files?.length).map(t => t.title).slice(-3).join(', ') || 'background task', touched: f }; await autoPush(); } }
    if (h.cid === w.cid) h.code ? cqNext() : qNext(w.cid); return true;
  }

  /** คำตอบที่ทำต่อจากผลงานจบแล้ว (หน้า Code เรียกเอง): ปิดท้ายเดี๋ยวนี้ */
  async function done() { const h = cur(), w = h && W.get(h.cid); if (!w) return false; await ask(w, h.code).catch(() => {}); return finish(w); }

  // ---------- แถวเหนือช่องพิมพ์ + สถานะบนการ์ดในแชต ----------
  const stamp = t => t.step?.steps?.at(-1)?.at || t.started_at || 0;
  const doing = t => { const d = t.step?.doing; return d === 'w' ? L4('กำลังเขียนผล', 'Writing the result') : d === 't' ? L4('กำลังคิด', 'Thinking') : d || t.step?.steps?.at(-1)?.t || ''; };
  function paint() {
    const h = cur(), host = h && $(h.row), w = h && W.get(h.cid), on = list(w).filter(live), n = on.length, wait = w && held(w) ? untold(w).length : 0, read = !!w && !n && !h.busy && !wait && (w.turn || untold(w).length > 0);
    for (const x of document.querySelectorAll('.bgw')) if (x.nextElementSibling !== host || !(n || wait || read)) x.remove();
    if (host && (n || wait || read)) {
      let el = host.previousElementSibling; if (!el?.classList.contains('bgw')) { el = document.createElement('button'); el.type = 'button'; el.className = 'bgw'; el.innerHTML = `<i></i><b></b><span></span>${ic('right', 'sm')}`; el.onclick = () => open(); host.before(el); }
      const run = on.filter(t => t.status === 'running').sort((a, b) => stamp(b) - stamp(a))[0], [i, b, s] = el.children, k = wait ? 'done' : 'running';
      if (i.dataset.k !== k) { i.dataset.k = k; i.innerHTML = bgIcon(k); }
      put(b, n ? L4(`งานเบื้องหลัง ${n} งาน`, `${n} background task${n > 1 ? 's' : ''}`) : wait ? L4(`งานเบื้องหลังเสร็จ ${wait} งาน`, `${wait} task${wait > 1 ? 's' : ''} done`) : L4('AI กำลังอ่านผลงาน', 'The AI is reading the results'));
      put(s, run ? doing(run) || run.title : wait ? L4('ส่งข้อความเพื่อให้ AI ทำต่อจากผล', 'Send a message and the AI goes on from the results') : '');
    }
    for (const b of document.querySelectorAll('.bgw-chip')) { const t = bgChipIn(+b.dataset.bgw, b.dataset.t); if (b._h !== t) { b._h = b.innerHTML = t; b.dataset.st = of(+b.dataset.bgw)?.status || ''; } }
    draw(); window.WP?.soon(); // แถบงาน: แท็บแผนมีรายการงานเบื้องหลังด้วย
  }

  // ---------- แผ่นรายการงาน ----------
  const steps = t => { const td = t.step?.todo, l = (t.step?.steps || []).slice(-6); return (td?.length ? `<ul class="bgw-todo">${td.map(x => `<li class="${esc(x.status)}"><i>${x.status === 'completed' ? ic('check', 'sm') : ''}</i><span>${esc(x.content)}</span></li>`).join('')}</ul>` : '') + (l.length ? `<ol class="bgw-steps">${l.map(x => `<li${x.ok === false ? ' class="bad"' : ''}>${esc(x.t)}</li>`).join('')}</ol>` : ''); };
  function body(t) {
    if (t.status === 'queued') return `<p>${L4('ทำพร้อมกันได้ 3 งาน งานนี้จะเริ่มเมื่อมีงานก่อนหน้าเสร็จ', 'Up to 3 tasks run at the same time. This one starts when another finishes.')}</p>`;
    if (t.status === 'running') return steps(t) || `<p>${L4('กำลังเริ่ม', 'Starting')}</p>`;
    const f = FULL.get(t.id); if (!f) return `<p>${f === null ? L4('โหลดผลไม่ได้ ตรวจอินเทอร์เน็ตแล้วเปิดงานนี้ใหม่', 'Could not load the result. Check your connection and open this task again.') : L4('กำลังโหลด…', 'Loading…')}</p>`;
    const made = parseTools(f.made), dl = made.files.map((x, k) => `<button type="button" class="dl-card" data-bgdl="${t.id}:${k}">${ic('download', 'sm')}<span><b>${esc(x.name)}</b><small>${L4('กดเพื่อดาวน์โหลด', 'Tap to download')}</small></span></button>`).join('');
    return bgBody({ error: t.error, files: t.files?.join(', '), text: f.result }) + (f.result || t.error || t.files?.length ? '' : bgNone()) + (dl ? `<div class="tool-cards">${dl}</div>` : '') + ufCards(f.made) + made.arts.map(artCard).join('') + (t.cost > 0 ? `<p class="bgw-c">${L4('ใช้ไป', 'Cost')} ฿${(+t.cost).toFixed(2)}</p>` : '');
  }
  const rank = t => t.status === 'running' ? 0 : t.status === 'queued' ? 1 : 2;
  function row(t) {
    const on = S.open.has(t.id), l = live(t), d = l && doing(t), arm = S.arm === t.id;
    return `<details${on ? ' open' : ''}><summary><i>${bgIcon(t.status)}</i><span><b>${esc(t.title)}</b><small>${bgWord(t.status)}${t.started_at ? ' · <time></time>' : ''}${d ? ` · <span>${esc(d)}</span>` : ''}</small></span>${ic('down', 'sm')}</summary><div class="bgw-d">${on ? body(t) : ''}</div></details>${l ? `<button type="button" class="bgw-stop${arm ? ' sure' : ''}" data-bgstop="${t.id}">${arm ? L4('ยืนยันหยุด', 'Confirm stop') : L4('หยุด', 'Stop')}</button>` : ''}`;
  }
  function draw() {
    const box = S.box; if (!box?.isConnected) { S.box = null; return tock(); }
    const all = list(W.get(S.cid)).sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? a.id - b.id : b.id - a.id));
    if (!all.length) return void (box.innerHTML = `<p class="bgw-n">${W.get(S.cid)?.met ? L4('แชตนี้ยังไม่มีงานเบื้องหลัง', 'This chat has no background tasks yet') : L4('กำลังโหลด…', 'Loading…')}</p>`);
    box.querySelector(':scope > p')?.remove(); box.nextElementSibling.hidden = !all.some(live);
    all.forEach((t, i) => {
      let el = box.querySelector(`[data-bgt="${t.id}"]`); if (!el) { el = document.createElement('div'); el.className = 'bgw-t'; el.dataset.bgt = t.id; }
      if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
      if (S.open.has(t.id) && !live(t) && !FULL.has(t.id)) load(t.id);
      const html = row(t); if (el._h === html) return; el._h = html;
      const foc = el.contains(document.activeElement) && document.activeElement.className.split(' ')[0]; el.innerHTML = html; el.dataset.st = t.status;
      if (foc === 'bgw-stop') (el.querySelector('.bgw-stop') || el.querySelector('summary')).focus(); else if (foc != null && foc !== false) el.querySelector('summary').focus();
      if (S.open.has(t.id) && FULL.get(t.id)) renderRich(el);
      el.querySelector('details').ontoggle = e => { const o = e.target.open; if (o === S.open.has(t.id)) return; if (o) { S.open.add(t.id); if (FULL.get(t.id) === null) FULL.delete(t.id); } else S.open.delete(t.id); draw(); };
    });
    tock();
  }
  async function load(id) { FULL.set(id, 0); const d = await api('/tasks/' + id).catch(() => null); if (FULL.get(id) === 0) FULL.set(id, d); draw(); }
  /** เวลาที่เดินทุกวินาทีในแผ่นรายการ (เปิดแผ่นอยู่และมีงานที่ยังทำเท่านั้น) */
  function tock() {
    const w = W.get(S.cid), run = S.box?.isConnected && list(w).some(live);
    if (S.box?.isConnected) for (const el of S.box.querySelectorAll('[data-bgt]')) { const t = w?.tasks.get(+el.dataset.bgt), x = el.querySelector('time'); if (t && x) put(x, bgTime(Math.max(0, Math.round(((t.finished_at || Date.now() + w.off) - t.started_at) / 1000)))); }
    if (run && !S.beat) S.beat = setInterval(tock, 1000); else if (!run && S.beat) { clearInterval(S.beat); S.beat = 0; }
  }
  function open(id) {
    const h = cur(); if (!h?.cid) return; Object.assign(S, { cid: h.cid, open: new Set(id ? [id] : []), arm: 0 });
    sheet(L4('งานเบื้องหลัง', 'Background tasks'), `<div class="bgw-l"></div><p class="bgw-n">${L4('ปิดหน้านี้ได้ งานทำต่อบนเซิร์ฟเวอร์ และ AI จะทำต่อเองเมื่อทุกงานเสร็จ', 'You can close this page. The work goes on, and the AI continues by itself when every task is done.')}</p>`, d => {
      S.box = d.querySelector('.bgw-l');
      d.addEventListener('click', e => {
        const s = e.target.closest('[data-bgstop]'), f = e.target.closest('[data-bgdl]'); if (s) stop(+s.dataset.bgstop, s);
        if (f) { const [t, k] = f.dataset.bgdl.split(':').map(Number), x = parseTools(FULL.get(t)?.made).files[k]; if (x) makeFile(x.name, unb64t(x.b)).catch(er => toast(er.message, 'bad')); }
      });
    });
    draw(); if (id) S.box?.querySelector(`[data-bgt="${id}"]`)?.scrollIntoView({ block: 'nearest' }); watch();
  }
  /** หยุดงาน: แตะครั้งแรกถามยืนยันในปุ่มเดิม 4 วินาที แตะซ้ำจึงหยุดจริง */
  async function stop(id, b) {
    clearTimeout(S.armT); if (S.arm !== id) { S.arm = id; S.armT = setTimeout(() => { S.arm = 0; draw(); }, 4000); return draw(); }
    b.closest('.bgw-t').querySelector('summary').focus(); b.disabled = true; // ปุ่มนี้กำลังจะหายไป โฟกัสต้องอยู่ในแผ่น (Esc ปิดได้)
    try { await api(`/tasks/${id}/stop`, { method: 'POST' }); } catch (x) { if (x.status !== 409) { b.disabled = false; toast(x.message, 'bad'); } }
    S.arm = 0; watch();
  }
  // กลับมาที่แท็บ เน็ตกลับมา หรือสลับ Chat กับ Code: แชตที่เปิดอยู่มีงานเบื้องหลังก็ถามใหม่
  const back = () => { paint(); if (!document.hidden && W.has(cur()?.cid)) watch(); };
  document.addEventListener('visibilitychange', back); addEventListener('online', back); new MutationObserver(back).observe(document.body, { attributeFilter: ['data-page'] });
  return { watch, of, open, paint, files, done, list: cid => list(W.get(+cid || 0)) };
})();
