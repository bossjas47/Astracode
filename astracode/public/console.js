// แผงรันของโหมด Code: Console · Terminal · Problems
// code.js โหลดไฟล์นี้ตอนเปิดโปรเจกต์ แล้วเรียกผ่าน KRUN · ข้อมูลอยู่ใน IDE.logs / IDE.lintMap / IDE.probRun / IDE.probCon
window.KRUN = (() => {
  const S = { f: 'all', q: '', hist: { term: [], con: [] }, at: { term: 0, con: 0 }, n: { error: 0, warn: 0, log: 0 }, block: null };
  const KIND = t => t === 'error' || t === 'warn' ? t : t === 'info' ? 'info' : 'log', two = n => String(n).padStart(2, '0'), clock = d => `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
  const FIX = () => L4('ให้ AI แก้', 'Fix with AI'), where = a => a ? `${a.path}${a.line ? ':' + a.line : ''}` : '';
  const goBtn = a => `<button type="button" class="kc-at" data-go="${esc(a.path)}" data-ln="${a.line || 0}" title="${L4('เปิดบรรทัดนี้', 'Open this line')}">${esc(a.path.split('/').pop())}${a.line ? ':' + a.line : ''}</button>`;
  const fixBtn = t => `<button type="button" class="kc-fix" data-fix="${esc(String(t).slice(0, 1500))}">${ic('sparkles', 'sm')}<span>${FIX()}</span></button>`;
  const empty = (i, h, p, more = '') => `<div class="kc-none"><span class="kc-ni">${ic(i)}</span><b>${h}</b><p>${p}</p>${more}</div>`;

  // ---------- บรรทัดที่เบราว์เซอร์บอก → ไฟล์และบรรทัดจริงในโปรเจกต์ ----------
  // o = { f: ไฟล์จาก sourceURL, b: บรรทัดของไฟล์ที่สคริปต์เริ่ม (0 = ไฟล์ .js ที่ฝังโดยมีบรรทัดว่างนำหน้า), n: บรรทัดที่รายงาน, rel: นับจากต้นสคริปต์ }
  function locate(o) {
    if (!o?.f || !o.n) return null; let path; try { path = decodeURI(o.f); } catch { return null; } if (!has(path)) return null; let n = o.n;
    if (!o.rel && !(o.b === 1 && /\.m?js$/i.test(path))) { const h = IDE.built || '', k = h.indexOf(`//# sourceURL=kp:/${o.f}${o.b ? '?' + o.b : ''}\n`); if (k < 0) return null; n -= h.slice(0, h.lastIndexOf('<script', k)).split('\n').length - 1; }
    const line = o.b ? o.b + n - 1 : n - 1; return line > 0 && line <= String(content(path)).split('\n').length ? { path, line } : null;
  }

  // ---------- Console ----------
  const TOK = /"(?:[^"\\]|\\.)*"(\s*:)?|-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b|\b(?:true|false|null)\b/gi;
  const paint = s => { let o = '', i = 0; for (const m of s.matchAll(TOK)) { o += esc(s.slice(i, m.index)) + `<span class="${m[1] ? 'kc-k' : m[0][0] === '"' ? 'kc-s' : /^[tfn]/i.test(m[0]) ? 'kc-w' : 'kc-d'}">${esc(m[0])}</span>`; i = m.index + m[0].length; } return o + esc(s.slice(i)); };
  const parts = msg => { const k = msg.search(/[[{]/); if (k < 0 || msg.length > 60000) return null; try { const v = JSON.parse(msg.slice(k)); return v && typeof v === 'object' ? [msg.slice(0, k), v] : null; } catch { return null; } };
  function body(l) {
    const j = l.type === 'error' ? null : parts(l.msg);
    if (j) { const one = JSON.stringify(j[1]), many = JSON.stringify(j[1], null, 2); return `${esc(j[0])}${one.length > 56 ? `<button type="button" class="kc-obj" aria-expanded="false" data-obj>${ic('right', 'sm')}<span>${paint(one.length > 160 ? one.slice(0, 160) + '…' : one)}</span></button><div class="kc-pre" hidden>${paint(many.slice(0, 30000))}</div>` : paint(one)}`; }
    return l.msg.length > 700 || l.msg.split('\n').length > 9 ? `<span class="kc-long">${esc(l.msg.slice(0, 30000))}</span><button type="button" class="kc-more" data-more>${L4('ดูทั้งหมด', 'Show all')}</button>` : esc(l.msg);
  }
  const ICON = { error: () => ic('x', 'sm'), warn: () => ic('alert', 'sm'), info: () => '', log: () => '', in: () => ic('right', 'sm'), out: () => ic('left', 'sm') };
  function rowOf(l) {
    if (l.type === 'img') return `<div class="kc-row" data-t="log"><i class="kc-i"></i><div class="kc-m"><img class="py-img" src="${esc(l.msg)}" alt="${L4('กราฟจาก Python', 'Chart from Python')}"></div></div>`;
    if (l.type === 'info' && /^[▶■]/.test(l.msg)) return `<div class="kc-run" data-t="info">${ic(l.msg[0] === '▶' ? 'play' : 'stop', 'sm')}<span>${esc(l.msg.slice(1).trim())}</span><time>${clock(l.t)}</time></div>`;
    return `<div class="kc-row" data-t="${l.type === 'in' || l.type === 'out' ? l.type : KIND(l.type)}" title="${clock(l.t)}"><i class="kc-i">${(ICON[l.type] || ICON.log)()}</i><div class="kc-m"${l.own ? ' data-notr' : ''}>${body(l)}</div><div class="kc-e">${l.n > 1 ? `<b class="kc-n">${l.n}</b>` : ''}${l.at ? goBtn(l.at) : ''}${l.type === 'error' ? fixBtn(said(l)) : ''}</div></div>`;
  }
  /** ข้อความหนึ่งบรรทัดสำหรับส่งให้ AI: มีไฟล์ บรรทัด และจำนวนครั้ง */
  const said = l => l.msg + (l.at ? ` (${where(l.at)})` : '') + (l.n > 1 ? ` ×${l.n}` : '');
  const shown = l => S.f === 'all' || KIND(l.type) === S.f, hit = l => !S.q || String(l.msg).toLowerCase().includes(S.q);
  function count() {
    const n = { error: 0, warn: 0, log: 0 }; for (const l of IDE.logs) { const k = KIND(l.type); if (k in n && l.type !== 'in' && l.type !== 'out') n[k] += l.n || 1; } S.n = n; const cap = x => x > 999 ? '999+' : String(x);
    document.querySelectorAll('.kc-f [data-f]').forEach(b => { const k = b.dataset.f, v = k === 'all' ? n.error + n.warn + n.log : n[k]; b.querySelector('i').textContent = v ? cap(v) : ''; b.setAttribute('aria-pressed', S.f === k); });
    const c = $('#conb'); if (c) { c.dataset.t = n.error ? 'error' : n.warn ? 'warn' : ''; c.querySelector('i').textContent = n.error || n.warn ? cap(n.error || n.warn) : ''; }
    const t = $('#conn'); if (t) { t.textContent = n.error ? cap(n.error) : ''; t.hidden = !n.error; }
  }
  function draw() {
    const c = $('#con-l'); if (!c) return; const list = IDE.logs.filter(l => shown(l) && hit(l)); count();
    c.innerHTML = list.length ? list.map(rowOf).join('') : IDE.logs.length ? empty('search', L4('ไม่มีข้อความที่ตรงกับตัวกรอง', 'Nothing matches the filter'), L4('ลองเลือก ทั้งหมด หรือล้างคำค้น', 'Choose All or clear the search')) : empty('terminal', L4('ยังไม่มีข้อความ', 'No messages yet'), L4('สิ่งที่โค้ดพิมพ์ด้วย console.log และ error ตอนรันจะขึ้นที่นี่', 'What your code prints with console.log, and errors while it runs, appear here'), `<button type="button" class="kc-go" data-k="run">${ic('play', 'sm')} ${L4('รันเลย', 'Run now')}</button>`);
    c.scrollTop = c.scrollHeight;
  }
  function log(type, msg, o = {}) {
    msg = String(msg ?? ''); const at = o.at || locate(o.src); if (!at && o.line && type === 'error') msg += ` (${L4('บรรทัด', 'line')} ${o.line})`;
    const c = $('#con-l'), last = IDE.logs.at(-1);
    if (last && last.type === type && last.msg === msg && where(last.at) === where(at) && type !== 'info') { last.n = (last.n || 1) + 1; if (c?.lastElementChild && shown(last) && hit(last)) c.lastElementChild.outerHTML = rowOf(last); count(); return; }
    const l = { type, msg, n: 1, t: new Date(), at, own: !!o.own }; IDE.logs.push(l); if (IDE.logs.length > 500) IDE.logs.shift();
    if (type === 'error' && IDE.probCon.length < 30) { IDE.probCon.push({ path: at?.path || '', line: at?.line || 0, msg: msg.slice(0, 300), src: 'console' }); problems(); }
    if (!c) return; count(); if (!shown(l) || !hit(l)) return; const low = c.scrollHeight - c.scrollTop - c.clientHeight < 60; if (c.querySelector('.kc-none')) c.innerHTML = '';
    c.insertAdjacentHTML('beforeend', rowOf(l)); while (c.children.length > 500) c.firstElementChild.remove(); if (low) c.scrollTop = c.scrollHeight;
  }
  function clear() { IDE.logs = []; draw(); }
  /** เริ่มรันรอบใหม่: จำหน้าที่ประกอบแล้วไว้หาบรรทัดจริง */
  const built = html => { IDE.built = html; };

  // ---------- Problems ----------
  const SRC = { syntax: () => L4('ไวยากรณ์', 'Syntax'), term: () => 'Terminal', console: () => L4('ตอนรัน', 'Runtime') };
  function all() {
    const seen = new Map(); for (const x of [...[...IDE.lintMap].flatMap(([path, l]) => l.map(y => ({ path, line: y.line, msg: y.msg, src: 'syntax' }))), ...IDE.probRun.filter(x => has(x.path)), ...IDE.probCon]) { const k = `${x.path}:${x.line}:${x.path ? '' : x.msg}`, o = seen.get(k); if (!o) seen.set(k, x); else if (!o.msg.includes(x.msg) && o.src === 'term' && x.src === 'console') seen.set(k, x); } return [...seen.values()];
  }
  function problems() {
    const list = all(), n = list.length, b = $('#probn'); if (b) { b.textContent = n > 99 ? '99+' : n || ''; b.hidden = !n; } if ($('#sbprobn')) $('#sbprobn').textContent = n;
    const box = $('#probs'); if (!box || box.hidden) return; if (!n) { box.innerHTML = empty('check', L4('ไม่พบปัญหาในโปรเจกต์', 'No problems in this project'), L4('ตรวจไวยากรณ์ทุกไฟล์ และเก็บ error จากการรันกับ Terminal มารวมที่นี่', 'Every file is checked for syntax, and errors from running and the Terminal are collected here')); return; }
    const by = new Map(); for (const x of list.slice(0, 200)) by.set(x.path, [...(by.get(x.path) || []), x]); const files = [...by.keys()].filter(Boolean).length;
    box.innerHTML = `<div class="kc-sum"><span>${files ? L4(`${n} จุดใน ${files} ไฟล์`, `${n} in ${files} ${files > 1 ? 'files' : 'file'}`) : L4(`${n} จุด`, `${n} found`)}</span>${fixBtn(list.slice(0, 25).map(x => `${where(x.path ? x : null) || 'console'} ${x.msg}`).join('\n')).replace(FIX(), L4('ให้ AI แก้ทั้งหมด', 'Fix all with AI'))}</div>`
      + [...by].map(([p, l]) => `<section class="kc-g"><h4>${p ? `${icon(p)}<span data-notr>${esc(p)}</span>` : `${ic('terminal', 'sm')}<span>Console</span>`}<i>${l.length}</i></h4>${l.map(x => `<button type="button" class="kc-p" ${x.path ? `data-go="${esc(x.path)}" data-ln="${x.line || 0}"` : 'data-k="con"'}><i class="kc-i">${ic('x', 'sm')}</i><span class="kc-pm">${esc(x.msg)}</span><span class="kc-ps">${x.line ? L4('บรรทัด ', 'Line ') + x.line + ' · ' : ''}${(SRC[x.src] || SRC.syntax)()}</span></button>`).join('')}</section>`).join('');
  }

  // ---------- Terminal: หนึ่งคำสั่ง = หนึ่งกล่อง มีสถานะ เวลา และปุ่มคัดลอก ----------
  const EXIT = /^\[exit (-?\d+)(?: · ([\d.]+ s))?\]\n?$/;
  function setBlock(b, s, dur) {
    b.dataset.s = s; b.querySelector('.kc-i').innerHTML = s === 'ok' ? ic('check', 'sm') : s === 'bad' ? ic('x', 'sm') : ''; const d = b.querySelector('.kc-dur'); d.textContent = dur || (s === 'run' ? '' : `${((Date.now() - b._t) / 1000).toFixed(1)} s`);
    b.querySelector('.kc-ft')?.remove(); const o = b.querySelector('.kc-o').textContent.trim(); b.querySelector('[data-k="copyb"]').hidden = !o; if (s === 'bad' && o) b.insertAdjacentHTML('beforeend', `<div class="kc-ft">${fixBtn(`$ ${b._cmd}\n` + o.slice(-1400))}</div>`);
  }
  const termEnd = () => { const b = S.block; if (b?.dataset.s === 'run') setBlock(b, b._err ? 'bad' : 'ok'); };
  function termEmpty() {
    const t = $('#term-o'); if (!t || t.children.length) return; let sc = []; try { sc = Object.keys(JSON.parse(content('package.json') || '{}').scripts || {}); } catch { /* package.json เขียนไม่ครบ */ }
    const cmds = [...sc.slice(0, 4).map(k => k === 'test' || k === 'start' ? `npm ${k}` : `npm run ${k}`), ...(sc.length ? ['npm install'] : []), 'ls', 'node -v'].slice(0, 6);
    t.innerHTML = empty('terminal', L4('พิมพ์คำสั่งด้านล่าง หรือแตะคำสั่งที่ใช้บ่อย', 'Type a command below, or tap a common one'), L4('ไฟล์ที่คำสั่งสร้างหรือแก้จะบันทึกเข้าโปรเจกต์ให้', 'Files a command makes or changes are saved to your project'), `<div class="kc-cmds" data-notr>${cmds.map(c => `<button type="button" data-cmd="${esc(c)}">${esc(c)}</button>`).join('')}</div>`);
  }
  function termOut(text, cls = '') {
    const t = $('#term-o'); if (!t) return; text = String(text ?? ''); t.querySelector('.kc-none')?.remove(); const low = t.scrollHeight - t.scrollTop - t.clientHeight < 80;
    if (cls === 'cmd') {
      termEnd(); const m = /^(.*?)\$ ([\s\S]*?)\n?$/.exec(text) || ['', '', text], b = document.createElement('div'); b.className = 'kc-b'; b._t = Date.now(); b._cmd = m[2]; S.block = b;
      b.innerHTML = `<div class="kc-c"><i class="kc-i"></i><code data-notr>${m[1].trim() ? `<span>${esc(m[1].trim())}</span> ` : ''}${esc(m[2])}</code><small class="kc-dur"></small><button type="button" class="kc-ib" data-k="copyb" aria-label="${L4('คัดลอกผลลัพธ์', 'Copy output')}" title="${L4('คัดลอกผลลัพธ์', 'Copy output')}" hidden>${ic('copy', 'sm')}</button></div><div class="kc-o"></div>`; b.dataset.s = 'run'; t.append(b); while (t.children.length > 60) t.firstElementChild.remove();
    } else {
      const x = EXIT.exec(text), b = S.block?.isConnected ? S.block : null; if (x && b) { setBlock(b, +x[1] ? 'bad' : 'ok', x[2]); if (+x[1]) b.querySelector('.kc-dur').textContent = `exit ${x[1]} · ${b.querySelector('.kc-dur').textContent}`; }
      else { let o = b?.querySelector('.kc-o'); if (!o) { o = document.createElement('div'); o.className = 'kc-o'; t.append(o); } if (cls === 'err' && b) b._err = true; const s = document.createElement('span'); s.className = cls === 'err' ? 'kc-er' : cls === 'muted' ? 'kc-mu' : ''; s.textContent = text; o.append(s); while (o.childNodes.length > 1500) o.firstChild.remove(); }
    }
    if (low || cls === 'cmd') t.scrollTop = t.scrollHeight;
  }
  const termClear = () => { const t = $('#term-o'); if (!t) return; for (const b of [...t.children]) if (b.dataset.s !== 'run') b.remove(); termEmpty(); };

  // ---------- ประวัติคำสั่ง ↑ ↓ ----------
  function past(k, v) { const h = S.hist[k]; if (v && h.at(-1) !== v) h.push(v); if (h.length > 50) h.shift(); S.at[k] = h.length; }
  function arrows(i, k) { i.addEventListener('keydown', e => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; const h = S.hist[k], n = S.at[k] + (e.key === 'ArrowUp' ? -1 : 1); if (n < 0 || n > h.length) return; e.preventDefault(); S.at[k] = n; i.value = h[n] || ''; i.setSelectionRange(i.value.length, i.value.length); }); }

  // ---------- โครงของแผง ----------
  const TABS = [['out', 'play', 'Output'], ['con', 'braces', 'Console'], ['term', 'terminal', 'Terminal'], ['prob', 'alert', 'Problems']];
  const html = () => `<div class="kc-rz" id="kcrz" role="separator" aria-orientation="horizontal" tabindex="0" aria-label="${L4('ลากปรับความสูงของแผง', 'Drag to resize the panel')}"></div>
    <div class="run-h"><div class="kc-tabs" role="group" aria-label="${L4('แผงรัน', 'Run panel')}">${TABS.map(([k, i, t]) => `<button type="button" data-rtab="${k}">${ic(i, 'sm')}<span>${t}</span>${k === 'prob' ? '<b class="probn" id="probn" hidden></b>' : k === 'con' ? '<b class="probn" id="conn" hidden></b>' : ''}</button>`).join('')}</div>
      <span id="run-status" class="kc-stat" role="status"></span><span class="sp"></span>
      <button type="button" class="kc-ib" id="stop" title="${L4('หยุด', 'Stop')}" aria-label="${L4('หยุด', 'Stop')}">${ic('stop', 'sm')}</button><button type="button" class="kc-ib" id="clr" title="${L4('ล้าง', 'Clear')}" aria-label="${L4('ล้าง', 'Clear')}">${ic('trash', 'sm')}</button><button type="button" class="kc-ib" id="rfull" title="${L4('ขยายเต็มจอ', 'Full screen')}" aria-label="${L4('ขยายเต็มจอ', 'Full screen')}">${ic('expand', 'sm')}</button><button type="button" class="kc-ib" id="hiderun" title="${L4('ปิดแผงรัน', 'Close the panel')}" aria-label="${L4('ปิดแผงรัน', 'Close the panel')}">${ic('x', 'sm')}</button></div>`;
  const panes = () => `<div id="console" class="kc-con" hidden><div class="kc-bar"><div class="kc-f" role="group" aria-label="${L4('กรองข้อความ', 'Filter messages')}">${[['all', L4('ทั้งหมด', 'All')], ['error', 'Error'], ['warn', 'Warning'], ['log', 'Log']].map(([k, t]) => `<button type="button" data-f="${k}" aria-pressed="${k === 'all'}">${t}<i></i></button>`).join('')}</div>
      <label class="kc-q">${ic('search', 'sm')}<input id="kc-q" type="search" placeholder="${L4('ค้นหา', 'Search')}" aria-label="${L4('ค้นหาในคอนโซล', 'Search the console')}"></label><button type="button" class="kc-ib" data-k="copy" title="${L4('คัดลอกทั้งหมด', 'Copy all')}" aria-label="${L4('คัดลอกทั้งหมด', 'Copy all')}">${ic('copy', 'sm')}</button></div>
      <div id="con-l" class="kc-l" role="log"></div><form id="con-f" class="kc-in">${ic('right', 'sm')}<input id="con-i" placeholder="${L4('ลองคำสั่งในหน้าที่รันอยู่ เช่น document.title', 'Try JavaScript in the running page, like document.title')}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${L4('คำสั่ง JavaScript', 'JavaScript command')}"></form></div>
    <div id="probs" class="kc-prob" hidden></div>
    <div id="term" class="kc-term" hidden><div id="term-o" class="kc-l" role="log"></div><form id="term-f" class="kc-in"><button type="button" class="twhere" id="twhere" hidden></button><span id="tps">$</span><input id="term-i" placeholder="npm install lodash" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${L4('คำสั่ง', 'Command')}"></form></div>`;
  function mount() {
    const run = $('.ide-run'); S.block = null; S.f = 'all'; S.q = ''; draw(); termEmpty();
    run.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.f) { S.f = d.f; return draw(); }
      if (d.go) return gotoLine(d.go, +d.ln);
      if ('obj' in d) { const p = b.nextElementSibling, on = p.hidden; p.hidden = !on; b.setAttribute('aria-expanded', on); return; }
      if ('more' in d) { const t = b.previousElementSibling, on = t.classList.toggle('kc-open'); b.textContent = on ? L4('ย่อ', 'Show less') : L4('ดูทั้งหมด', 'Show all'); return; }
      if (d.cmd) { $('#term-i').value = d.cmd; return $('#term-f').requestSubmit(); }
      if (d.k === 'run') return $('#run').click(); if (d.k === 'con') return runTab('con');
      if (d.k === 'copy') return copy(IDE.logs.filter(l => l.type !== 'img' && shown(l) && hit(l)).map(l => `[${l.type}] ${said(l)}`).join('\n'), b);
      if (d.k === 'copyb') return copy(b.closest('.kc-b').querySelector('.kc-o').textContent, b);
    });
    $('#kc-q').oninput = e => { S.q = e.target.value.trim().toLowerCase(); draw(); };
    $('#clr').onclick = () => IDE.runTab === 'term' ? termClear() : clear();
    $('#con-f').onsubmit = e => { e.preventDefault(); const i = $('#con-i'), v = i.value.trim(); if (!v) return; past('con', v); log('in', v, { own: true }); i.value = ''; if (!IDE.frame?.contentWindow) return log('warn', L4('ยังไม่ได้รันหน้าเว็บ กด Run ก่อน', 'No page is running. Press Run first.')); IDE.frame.contentWindow.postMessage({ kev: v }, '*'); };
    arrows($('#con-i'), 'con'); arrows($('#term-i'), 'term'); sizer(run);
  }
  /** ลากขอบบนปรับความสูง (จอกว้าง) · ลูกศรขึ้นลงบนแป้นพิมพ์ก็ได้ */
  function sizer(run) {
    const z = $('#kcrz'), set = h => { h = Math.round(Math.max(150, Math.min(h, innerHeight * .8))); run.style.setProperty('--kc-h', h + 'px'); try { localStorage.setItem('kcH', h); } catch { /* ไม่มีที่เก็บ */ } remeasure(); };
    try { const h = +localStorage.getItem('kcH'); if (h) run.style.setProperty('--kc-h', h + 'px'); } catch { /* ไม่มีที่เก็บ */ }
    z.onpointerdown = e => { e.preventDefault(); z.setPointerCapture(e.pointerId); const y = e.clientY, h = run.offsetHeight; $('.ide').dataset.drag = '1'; z.onpointermove = m => set(h + y - m.clientY); z.onpointerup = z.onpointercancel = () => { z.onpointermove = null; delete $('.ide').dataset.drag; }; };
    z.onkeydown = e => { const d = e.key === 'ArrowUp' ? 24 : e.key === 'ArrowDown' ? -24 : 0; if (d) { e.preventDefault(); set(run.offsetHeight + d); } };
  }
  return { log, clear, draw, built, problems, termOut, termEnd, termClear, termEmpty, past, html, panes, mount, said, locate, S };
})();
