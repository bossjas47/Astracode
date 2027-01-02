const WHATS_NEW = 'whatsnew:2026-11-code'; // เปลี่ยนเลขเมื่อมีฟีเจอร์ใหม่ที่อยากบอกผู้ใช้เดิม
// Kyber: หน้าแชต
let chat = { id: null, msgs: [], busy: false, ctrl: null, images: [], files: [], chats: [], folders: [], skills: JSON.parse(localStorage.getItem('skills') || '[]'), mcps: JSON.parse(localStorage.getItem('mcps') || '[]') };
{ // กลับจากหน้ายินยอมของ Google: เปิด MCP ของ Google ในแชตให้เลย
  const q = new URLSearchParams(location.search), g = q.get('google');
  if (g) { const id = +q.get('mcp_on'); if (id && !chat.mcps.includes(id)) { chat.mcps = [...chat.mcps, id].slice(-3); localStorage.setItem('mcps', JSON.stringify(chat.mcps)); } setTimeout(() => toast(g === 'ok' ? 'เชื่อม Google แล้ว: สั่ง AI อ่าน/ส่ง Gmail, ค้น Drive, แก้ Sheets, ลงปฏิทินได้เลย' : g, g === 'ok' ? 'ok' : 'bad'), 800); history.replaceState(null, '', location.pathname); }
}
// ── กัน deploy ไม่ครบคู่ (chat.js ใหม่ + app.js เก่า): ไม่ให้แชตพังเงียบ ──
// app.js ที่ตรงกันจะเป็นคนประกาศ parseAsk; ถ้าไม่มี ให้ใช้ตัวสำรองนี้แทน
if (typeof globalThis.parseAsk !== 'function') {
  const OPT_RE = /^(?:[-*•]|\d+[.)])\s+/;
  globalThis.parseAsk = function (content, streaming) {
    let s = String(content || ''); const asks = [];
    const block = (all, body) => {
      const lines = body.split('\n').map(x => x.trim()).filter(Boolean), q = lines.filter(x => !OPT_RE.test(x)).join(' ').slice(0, 400);
      const opts = lines.filter(x => OPT_RE.test(x)).map(x => x.replace(OPT_RE, '').slice(0, 120)).slice(0, 8);
      if (!q || asks.length >= 4) return all;
      asks.push({ q, opts }); return '';
    };
    s = s.replace(/```ask[ \t]*\n([\s\S]*?)```/g, block);
    const open = s.search(/```ask[ \t]*(\n|$)/);
    if (open >= 0 && !s.slice(open + 6).includes('```')) {
      if (streaming) s = s.slice(0, open);
      else { const rest = s.slice(open).replace(/^```ask[ \t]*\n?/, ''), kept = block(s.slice(open), rest); s = s.slice(0, open) + kept; }
    }
    const i = s.search(/(```(?:json)?\s*)?\{\s*"questions?"\s*:/);
    if (i >= 0) {
      const raw = s.slice(i).replace(/^```(?:json)?\s*/, '').replace(/\s*```\s*$/, '');
      let o; try { o = JSON.parse(raw); } catch { return { text: (streaming ? s.slice(0, i) : s).trim(), asks }; }
      const list = (Array.isArray(o.questions) ? o.questions : [o]).filter(q => q && typeof q.question === 'string');
      const label = x => typeof x === 'string' ? x : x?.label ?? x?.text ?? x?.value ?? x?.title ?? '';
      if (list.length) { for (const q of list) asks.push({ q: q.question, opts: (q.options || q.choices || q.answers || []).map(label).filter(Boolean).slice(0, 8).map(String) }); s = s.slice(0, i); }
    }
    return { text: s.trim(), asks };
  };
}
// ฟังก์ชันที่ต้องมาจาก app.js — ถ้าขาด ให้ขึ้นใน console ว่าลงไฟล์ไม่ครบคู่ (ไม่ใช่พังเงียบ)
for (const [k, t] of Object.entries({ setUrl: typeof setUrl, go: typeof go, qs: typeof qs, here: typeof here, pageName: typeof pageName, limHTML: typeof limHTML, askHTML: typeof askHTML, askAnswer: typeof askAnswer, withFiles: typeof withFiles, nearBottom: typeof nearBottom, showPreview: typeof showPreview })) // typeof ตรงๆ: ของที่ประกาศด้วย const ไม่อยู่บน globalThis (เดิมเตือนผิด 6 ตัวทุกครั้งที่เปิดหน้า)
  if (t !== 'function') console.warn('[Kyber] app.js ไม่มี ' + k + '() — deploy app.js ให้ตรงกับ chat.js');
let autoRetry = 0; // ลองซ้ำอัตโนมัติได้ครั้งเดียว กันวนไม่จบ
// กดหยุด = สั่งเซิร์ฟเวอร์หยุดตอบจริง (แค่ปิดจอหรือหลุดเน็ต AI จะตอบต่อเบื้องหลัง)
// สลับไปแชตอื่นระหว่างที่ AI ตอบ: ไม่หยุดคำตอบ (ตอบพร้อมกันได้ 3 แชต) แค่เลิกดูสตรีมนี้ · เซิร์ฟเวอร์ตอบจนจบแล้วบันทึกเอง
function chatDetach() { if (chat.enhancing) return chat.enhancing.abort(); if (chat.id && chat.busy) Work.touch('c' + chat.id, true); if (chat.run) chat.run.detached = true; chat.ctrl?.abort(); chat.ctrl = null; chat.busy = false; }
function stopRun() { if (chat.enhancing) return chat.enhancing.abort(); fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stop: true, chat_id: chat.id || null }) }).catch(() => {}); chat.ctrl?.abort(); }
// สลับแชตโดยไม่โหลดหน้าใหม่
function openChat(id, space = null) { window.V1P?.libClose?.(); mwReset(); chat.spaceId = id ? null : space; chat.spaceName = chat.spaceId ? chat.folders?.find(f => f.id === space)?.name || 'this workspace' : null; if (curMode() === 'cowork') return switchMode('chat', id ? '/chat?id=' + id : '/chat'); /* อยู่ในแชตบน Kyber Cloud: สลับกลับมาหน้าแชตก่อน */ if (chat.agentBusy) agDetach(); else if (chat.busy) chatDetach(); setUrl(id ? '/chat?id=' + id : '/chat'); return chatView(id); }
PAGES.chat = () => qs().get('mode') === 'cowork' ? switchMode('cowork', location.pathname + location.search, true) : chatView(qs().get('id'));
PAGES.code = () => switchMode('code', here(), true);
// ---------- Chat กับ Code อยู่ในหน้าเดียว: แถบข้างเดียวกัน ฝั่งขวาสลับระหว่างแชต (.main) กับโหมด Code (#cmain) ไม่โหลดหน้าใหม่ ----------
// แชตที่กำลังตอบยังตอบต่อขณะอยู่โหมด Code (แค่ซ่อนไว้) · โค้ดโหมด Code (code.js) และตัวแก้โค้ด (cm.js) โหลดเมื่อใช้ครั้งแรก
const prefetch = href => { const l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'script'; l.href = href; document.head.append(l); };
// พื้นหลังแชต (bg.js 68 KB): โหลดเฉพาะคนที่ตั้งไว้ · เครื่องที่เคยตั้งเริ่มโหลดทันทีจากค่าที่จำไว้ ไม่รอข้อมูลบัญชี
let bgJs = null; const loadBg = () => window.kbg ? Promise.resolve() : (bgJs ||= loadJs('/bg.js').catch(x => { bgJs = null; throw x; }));
try { if (localStorage.getItem('kbg')) loadBg().catch(() => {}); } catch { /* โหมดส่วนตัว */ }
let codeJs = null;
const loadCode = () => typeof codeDispatch === 'function' ? Promise.resolve() : (codeJs ||= loadJs('/code.js').catch(x => { codeJs = null; throw x; }));
// Kyber Design ในแชต: ชุดเดียวกับหน้า Code (designkit.js + design.js) โหลดเมื่อเปิดหน้าเว็บในแผงข้างแชต หรือเมื่อ AI ทำ Artifact เสร็จ
const kdChat = () => window.KD ? Promise.resolve() : loadCode().then(() => kdLoad());
const kdShow = async raw => { if (window.DEMO) return false; if (!window.KD) await Promise.race([kdChat().catch(() => {}), new Promise(r => setTimeout(r, 2500))]); if (!window.KD) { raw?.(); return false; } KD.open(chat.cvCode); return true; };
const curMode = () => ['code', 'cowork'].includes(document.body.dataset.page) ? document.body.dataset.page : 'chat';
// เลขแชต โปรเจกต์ หรืองาน ที่มาถึงช้า ตั้งที่อยู่ได้เฉพาะตอนหน้าของมันยังเปิดอยู่ · ผู้ใช้ย้ายไปอีกโหมดแล้ว: ไม่แตะที่อยู่ของหน้าที่กำลังดู (ของ Code จำไว้ใช้ตอนกลับมา)
const lateUrl = (mode, url, replace) => { if (curMode() === mode) setUrl(url, replace); else if (mode === 'code' && $('#cmain')) $('#cmain').dataset.url = url; };
let cvJs = null; const loadCanvas = () => typeof cvDoc === 'function' ? Promise.resolve() : (cvJs ||= loadJs('/canvas.js').catch(() => { cvJs = null; })); // โหลดไม่ได้ = ใช้มุมมองเอกสารแบบเดิม
// งานเบื้องหลัง (tasks.js): โหลดเฉพาะแชตที่มีงานเบื้องหลัง · bgCheck เรียกทุกครั้งที่วาดข้อความใหม่ทั้งแชต (Chat และ Code)
let bgwJs = null, bgSeen = ''; const bgWatch = () => (window.BGW ? Promise.resolve() : (bgwJs ||= loadJs('/tasks.js').catch(x => { bgwJs = null; throw x; }))).then(() => window.BGW.watch());
function bgCheck(cid, msgs) {
  memCheck(); toolCheck(); artFill(); qzCheck();
  window.BGW?.paint(); const n = cid ? msgs.reduce((k, m) => k + (typeof m.content !== 'string' ? 0 : m.content.startsWith(BG_RES) ? 1 : m.content.split('[[bg:').length - 1), 0) : 0, key = n ? cid + ':' + n : '';
  if (key && key !== bgSeen) bgWatch().catch(() => { bgSeen = ''; }); bgSeen = key;
  if (n) { // ผลของงานอยู่ในแชตแล้ว: การ์ดตอนเริ่มงานไม่ต้องบอกซ้ำ
    const told = new Set(msgs.flatMap(m => typeof m.content === 'string' && m.content.startsWith(BG_RES) ? bgParts(m.content).map(x => x.id) : []));
    if (told.size) document.querySelectorAll('.bgw-chips').forEach(b => { b.querySelectorAll('.bgw-chip').forEach(c => told.has(+c.dataset.bgw) && c.remove()); if (!b.children.length) b.remove(); });
  }
}
let cwJs = null; const loadCowork = () => typeof coworkView === 'function' ? Promise.resolve() : (cwJs ||= loadJs('/cowork.js').catch(x => { cwJs = null; throw x; }));
// จอกว้าง: ซ่อน/เปิดแถบข้างซ้ายได้ (จำค่าไว้ในเครื่อง) · จอแคบใช้ลิ้นชักเดิม
function sideOff(on) { app.querySelector('.chat')?.classList.toggle('side-off', on); try { on ? localStorage.setItem('sideOff', '1') : localStorage.removeItem('sideOff'); } catch {} }
function openSide() { const side = $('#side'); if (matchMedia(UI1 ? '(min-width: 900px)' : '(min-width: 761px)').matches && !(UI1 && $('#cmain:not([hidden]) .ide'))) return sideOff(false); if (!side || side.classList.contains('open')) return; side.classList.add('open'); const s = document.createElement('div'); s.className = 'shade'; s.onclick = closeSide; side.parentElement.append(s); if (UI1) { sideBy = document.activeElement; side.focus({ preventScroll: true }); } }
let sideBy = null; // ปุ่มที่เปิดลิ้นชัก: ปิดด้วยคีย์บอร์ดแล้วโฟกัสกลับมาที่เดิม
function closeSide() { const side = $('#side'), back = UI1 && side?.classList.contains('open') && side.contains(document.activeElement) && sideBy; side?.classList.remove('open'); document.querySelector('.chat > .shade')?.remove(); if (back?.isConnected) back.focus({ preventScroll: true }); }
if (UI1) { document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && document.querySelector('#side.open') && !SB.pop && !e.target.matches?.('input, textarea') && !document.querySelector('.sheet-bg, .v-open')) closeSide(); }); matchMedia('(min-width: 900px)').addEventListener('change', e => { if (e.matches) closeSide(); }); }
// path = ที่อยู่ที่จะเปิด (เช่น /code?p=3) · ไม่ใส่ = กลับไปหน้าที่เปิดค้างไว้ของโหมดนั้น · pop = มาจากปุ่มย้อนกลับ (ไม่เพิ่มประวัติ)
async function switchMode(mode, path, pop) {
  if (!$('#cmain')) { document.body.dataset.page = mode; await chatView(mode === 'chat' ? qs().get('id') : null); }
  if (!$('#cwmain')) { const cw = Object.assign(document.createElement('div'), { id: 'cwmain', className: 'cwmain', hidden: true }); app.querySelector('.chat').insertBefore(cw, $('#canvas')); }
  const host = $('#cmain'), was = curMode();
  if (was === 'code' && mode === 'chat') host.dataset.url = location.pathname + location.search;
  document.body.dataset.page = mode; closeSide();
  $('#side').querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === (mode === 'cowork' ? 'chat' : mode); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#paneChat').hidden = mode === 'code'; $('#paneCode').hidden = mode !== 'code';
  app.querySelector('.chat > .main').hidden = mode !== 'chat'; host.hidden = mode !== 'code'; $('#cwmain').hidden = mode !== 'cowork';
  if (mode !== 'chat') { $('#canvas').hidden = true; window.KD?.close(); }
  if (UI1) V1.pane(mode);
  if (mode === 'cowork') { // แชตที่ทำงานบน Kyber Cloud: งานที่ AI ทำเองจนจบ · แถบข้างใช้ของ Chat (cowork.js โหลดเมื่อเปิดครั้งแรก)
    const target = path || '/chat?mode=cowork'; if (!pop && target !== location.pathname + location.search) setUrl(target);
    try { await loadCowork(); } catch (x) { $('#cwmain').innerHTML = `<div class="cs-load"><p class="muted">${esc(x.message)}</p></div>`; return; }
    document.title = 'Chat · Kyber';
    return coworkView(new URL(target, location.href).searchParams.get('task'));
  }
  if (mode === 'chat') {
    document.title = (chat.id && $('#ctl')?.textContent) || 'Chat · Kyber'; if (was === 'cowork') drawSide();
    const want = path ? new URL(path, location.href).searchParams.get('id') : null;
    if (path && (+want || null) !== chat.id) { if (!pop) setUrl(path); return chatView(want); }
    if (!pop && was !== 'chat' && !path) return setUrl(chat.id ? '/chat?id=' + chat.id : '/chat');
    if (!pop) setUrl(chat.id ? '/chat?id=' + chat.id : '/chat');
    return;
  }
  drawProjects();
  const target = path || host.dataset.url || '/code';
  if (!pop && target !== location.pathname + location.search) setUrl(target);
  if (!path && host.childElementCount) return; // กลับมาที่หน้าเดิมที่เปิดค้างไว้ (ตัวแก้โค้ด / หน้าเริ่มโปรเจกต์)
  if (!host.childElementCount) host.innerHTML = '<div class="cs-load"><p class="muted">Loading…</p></div>';
  try { await loadCode(); } catch (x) { host.innerHTML = `<div class="cs-load"><p class="muted">${esc(x.message)}</p><button class="btn out" data-reload>Try again</button></div>`; return; }
  return codeRoute();
}
addEventListener('popstate', () => { if (!$('#cmain')) return; const p = location.pathname; if (p.startsWith('/code')) switchMode('code', p + location.search, true); else if (p === '/chat' && qs().get('mode') === 'cowork') switchMode('cowork', p + location.search, true); else if (p === '/chat') switchMode('chat', p + location.search, true); });
// ลิงก์ /code และ /chat ในหน้านี้ (แถบข้าง, ปุ่มในตัวแก้โค้ด) เปิดในหน้าเดิม
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute('download') || !$('#cmain') || window.DEMO) return;
  const u = new URL(a.href, location.href); if (u.origin !== location.origin) return;
  if (u.pathname === '/code') { e.preventDefault(); switchMode('code', u.pathname + u.search); }
  else if (u.pathname === '/chat' && u.searchParams.get('mode') === 'cowork') { e.preventDefault(); switchMode('cowork', u.pathname + u.search); }
  else if (u.pathname === '/chat' && curMode() !== 'chat') { e.preventDefault(); switchMode('chat', u.search ? u.pathname + u.search : null); }
});
// ลิมิตแพลนเต็มแต่มีเครดิต: เปิด "ใช้เครดิตต่อเมื่อลิมิตเต็ม" ในแตะเดียว แล้วส่งข้อความเดิมต่อ
let wovAsked = false;
async function walletOffer(bal) {
  if (wovAsked) return; wovAsked = true;
  const ok = await confirmSheet(`ลิมิตของแพลนเต็มแล้ว ใช้เครดิต (฿${baht(bal)}) ต่อเลยไหม? คิดตามราคาขายต่อข้อความ จนกว่าลิมิตจะรีเซ็ต (ปิดได้ที่หน้าบัญชี)`, { title: 'ใช้เครดิตต่อ', ok: 'ใช้เครดิตต่อ' });
  wovAsked = false; if (!ok) return; await walletOn();
}
async function walletOn() {
  try { await api('/me', { method: 'PUT', body: { wallet_overflow: true } }); me.wallet_overflow = 1; setUsage(me.usage); toast('เปิดแล้ว ลิมิตเต็มจะหักจากเครดิตแทน · กดส่งอีกครั้งได้เลย', 'ok'); }
  catch (x) { toast(x.message, 'bad'); }
}
document.addEventListener('click', e => { if (e.target.closest?.('[data-wov]')) walletOn(); if (e.target.closest?.('[data-rbopen]')) limitSheet(); });
// ใช้ลิมิตเดือนเกินครึ่ง: จะเต็มเมื่อไร และโมเดลที่ใช้ลิมิตน้อยกว่า · คิดที่เซิร์ฟเวอร์ (limitTip ใน src/apihelp.js) ถามเฉพาะตอนที่แถบต้องขึ้น และถามใหม่เมื่อใช้เพิ่มอีก 5%
// กดปิดแล้วไม่ขึ้นอีกในรอบนี้ จนกว่าจะถึง 80%
let half = null;
const halfKey = u => String(Math.round((+u?.resetWeek || 0) / 36e5)), halfShut = u => { try { localStorage.setItem('halfX', halfKey(u)); } catch { /* ไม่มีที่เก็บ */ } };
const halfOff = u => { try { return localStorage.getItem('halfX') === halfKey(u); } catch { return false; } };
const limWord = s => esc(s).replace(/ลิมิต/g, 'ลิ\u2060มิต').replace(/ (\d+) (?=\S)/g, '\u00a0$1\u00a0'); // กันตัดบรรทัดกลางคำว่าลิมิต และระหว่างวันกับเดือน
function halfTip(u) {
  const p = +u.pctWeek || 0; if (!me.plan?.paid || u.req || !u.resetWeek || p < 50 || p >= 100 || (p < 80 && halfOff(u))) return null;
  if (half?.key !== halfKey(u) || p - half.pct >= 5) {
    const h = half = { key: halfKey(u), pct: p, tip: half?.key === halfKey(u) ? half.tip : null };
    api('/usage/tip').then(t => { if (half === h && t?.say) { h.tip = t; noticeDraw(); } }).catch(() => {});
  }
  return half.tip;
}
// ปุ่มสลับโมเดล: ขึ้นเมื่อโมเดลที่เลือกอยู่คือตัวที่ใช้ลิมิตไปมากที่สุด
function halfGo(t) {
  const s = $('#model'), m = t?.alt && s ? curModel() : null; if (!m || laneId(m) !== t.models[0]?.id || m.id === t.alt.id || ![...s.options].some(o => +o.value === t.alt.id)) return '';
  return `<button type="button" class="btn out sm" data-halfgo="${+t.alt.id}"><span>${L4(`ใช้ ${esc(t.alt.name)} แทน`, `Use ${esc(t.alt.name)}`)}</span><small>${limWord(L4(t.say.part[1], t.say.part[0]))}</small></button>`;
}
function noticeDraw() { const n = $('#notice'), h = notice(me.usage || {}); if (n && n.__h !== h) n.innerHTML = n.__h = h; }
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-halfgo], [data-halfx]'), s = $('#model'); if (!b) return; if (!(me.usage?.pctWeek >= 80)) halfShut(me.usage);
  if (b.dataset.halfgo && s) { const n = half?.tip?.alt?.name || ''; s.value = b.dataset.halfgo; s.dispatchEvent(new Event('change')); toast(L4(`ใช้ ${n} แล้ว เปลี่ยนกลับได้ที่ชื่อโมเดลด้านบน`, `Now using ${n}. Tap the model name at the top to change back`), 'ok', { ms: 4200 }); }
  noticeDraw();
});
// ผู้ใช้ Free ที่ไม่มีเครดิตและไม่มีแพ็ก: บอกตั้งแต่เปิดหน้าแชตว่าต้องเติมเครดิต หรือซื้อแพลน พร้อมปุ่มกดได้ทันที (ไม่ต้องส่งข้อความแล้วเจอ error)
function starterHTML() {
  const s = me.starter; if (!s) return '';
  return `<div class="notice starter" role="status"><div><b>เริ่มใช้ AI ได้ 2 แบบ</b><span><i>เติมเครดิต จ่ายตามที่ใช้จริง ใช้ได้ทุกโมเดล หรือสมัคร</i> <b>${esc(s.name)} ฿${baht(s.price)}</b><i>/เดือน ใช้ได้ทั้งเดือนตามลิมิต</i></span></div>`
    + `<div class="starter-acts"><a class="btn out sm" href="/try">ดูงานจริง</a><a class="btn out sm" href="/plans?topup=1">เติมเครดิต</a><a class="btn blue sm" href="/plans?plan=${+s.id}"><span>ซื้อ</span>&nbsp;${esc(s.name)} ฿${baht(s.price)}</a></div></div>`;
}
function notice(u) {
  if (me.starter) return starterHTML();
  const most = limMost(u), short = most.k !== 'mo', over = +me.plan?.expires || 0, ends = !short && over > Date.now() && over < u.resetWeek - 864e5; // แพลน 7 วันหมดก่อนรอบ 30 วัน: ไม่มีวันรีเซ็ตให้รอ
  if (most.pct >= 100)
    return `<div class="notice full">${ends ? L4(`ลิมิตเต็ม · แพลนใช้ได้ถึง ${when(over)}`, `Limit reached · your plan runs until ${when(over)}`) : short ? L4(`${limName(most.k)}เต็มแล้ว · ใช้ต่อได้ ${when(most.reset)}`, `${limName(most.k)} full · usable again ${when(most.reset)}`) : `ลิมิตเต็ม · รีเซ็ต ${when(most.reset)}`}${me.plan?.team?.shared_pool && me.plan.team.role !== 'owner' ? ` · ${L4('ให้หัวหน้าทีมซื้อลิมิตเพิ่มได้', 'your team owner can buy more limit')}` : ''}${me.balance >= 1 ? (me.wallet_overflow ? ' · กำลังใช้เครดิตต่อ (฿' + baht(me.balance) + ')' : '') : ''} ${me.balance >= 1 && !me.wallet_overflow ? `<button type="button" class="btn blue sm" data-wov>ใช้เครดิตต่อ (฿${baht(me.balance)})</button>` : '<a class="btn blue sm" href="/plans?topup=1">เติมเงิน</a>'}${me.plan?.reset_buy ? ' <button type="button" class="btn out sm" data-rbopen>ซื้อรีเซ็ต</button>' : ''} ${short ? '' : upNext() || '<a class="btn out sm" href="/plans">Upgrade</a>'}</div>`;
  const p = most.pct;
  // ใช้ Wallet อย่างเดียว (ไม่มีแพลน) แล้วเงินใกล้หมด: เตือนก่อนส่งไม่ได้
  if (!me.plan?.paid && me.balance > 0 && me.balance < 10) return `<div class="notice hi">เครดิตเหลือ ฿${(+me.balance).toFixed(2)} · <a href="/plans?topup=1">เติมเงิน (ขั้นต่ำ ฿${+site.topup_min || 25})</a></div>`;
  const t = halfTip(u); if (p >= 80) return `<div class="notice hi">${short ? `${L4(`${limName(most.k)}ใช้ไปแล้ว ${p}%`, `${limName(most.k)}: ${p}% used`)}${most.reset ? L4(` · เริ่มใหม่ ${when(most.reset)}`, ` · resets ${when(most.reset)}`) : ''}${halfGo(t)}</div>` : `ใช้ลิมิตไปแล้ว ${p}% · ${upNext(true) || '<a href="/plans">อัปเกรดเพื่อใช้ได้มากขึ้น</a>'}${halfGo(t)}</div>`}`;
  if (!t || halfOff(u)) return ''; const dot = L4('', '.');
  return `<div class="notice half" role="status"><p><b>${limWord(L4(t.say.title[1], t.say.title[0]))}${dot}</b> ${limWord(L4(t.say.pace[1], t.say.pace[0]))}${dot}</p>${halfGo(t) || `<a href="/account">${L4('ดูว่าใช้กับโมเดลไหน', 'See which models used it')}</a>`}<button type="button" class="nx" data-halfx aria-label="${L4('ปิด', 'Close')}">${ic('x', 'sm')}</button></div>`;
}
// แพลนถัดไปที่ลิมิตมากกว่า (จาก /api/me หรือคำตอบลิมิตเต็ม) + โค้ดส่วนลดทดลองที่ยังใช้ได้ แนบไปกับลิงก์เลย ไม่ต้องจำโค้ดเอง
function upNext(link) {
  const n = me.next_plan; if (!n) return '';
  const o = me.trial_offer, pct = o ? (o.pct_high && n.price >= o.high_from ? o.pct_high : o.pct) : 0, price = o ? Math.round(n.price * (100 - pct) / 100) : n.price; // โค้ดใหม่: Pro ขึ้นไปลดน้อยลง
  const href = `/plans?plan=${n.id}${o ? '&coupon=' + encodeURIComponent(o.code) : ''}`;
  const txt = `${esc(n.name)}${n.x > 1 ? ` ลิมิตมากกว่า ${n.x} เท่า` : ''} ฿${baht(price)}/เดือน${o ? ` (ลด ${pct}%)` : ''}`;
  return link ? `<a href="${href}">${txt}</a>` : `<a class="btn blue sm" href="${href}">${txt}</a>`;
}
function setUsage(u) { me.usage = u; const s = u.sub_id && me.subs?.find(x => x.id === u.sub_id); if (s) Object.assign(s, { pct4h: u.pct4h, pctWeek: u.pctWeek, pct7d: u.pct7d, reset4h: u.reset4h, resetWeek: u.resetWeek, reset7d: u.reset7d, use7d: u.use7d, req: u.req }); if (UI1) V1.drawRing(); else $('#lim').innerHTML = limHTML(u); noticeDraw(); } // หลายแพลน: อัปเดตใบที่เพิ่งถูกหัก
// "อัตโนมัติ": เซิร์ฟเวอร์เลือกโมเดลถูกหรือเก่งตามคำถาม (ประหยัดลิมิต)
const AUTO = () => { const l = me?.models || []; return { id: 'auto', name: 'อัตโนมัติ', effort: l.some(m => m.effort !== 'none') ? 'auto' : 'none', vision: l.some(m => m.vision) }; }; // me ว่างได้ชั่วครู่ตอนออกจากระบบ
// แถบบนแบบ Kyber 4: โมเดล + ระดับคิดอยู่ซ้าย · ลิมิต, context, ธีม, Share อยู่ขวา (ย้ายปุ่มเดิมขึ้นมา ตัวจัดการเดิมยังติดอยู่กับปุ่ม)
async function chatShare(c) {
  if (!c?.id) return toast('Send a message first, then share the chat.');
  try {
    const r = await api(`/chats/${c.id}/share`, { method: 'POST' }), link = `${location.origin}/share?t=${r.share_token}`;
    sheet('แชร์แชต', `<div class="sheet-form"><p class="sheet-msg">ใครที่มีลิงก์นี้สามารถอ่านแชตนี้ได้ (แก้ไขไม่ได้)</p><input readonly value="${esc(link)}" id="shl"><div class="sheet-acts"><button type="button" class="btn red" data-rev>Stop sharing</button><button type="button" class="btn blue" data-cp>Copy link</button></div></div>`, (d2, c2) => {
      d2.querySelector('[data-cp]').onclick = () => { navigator.clipboard?.writeText(link); c2(); toast('คัดลอกลิงก์แชร์แล้ว', 'ok'); };
      d2.querySelector('[data-rev]').onclick = async () => { await api(`/chats/${c.id}/share`, { method: 'DELETE' }); c2(); loadSide(); toast('ยกเลิกลิงก์แชร์แล้ว'); };
    });
  } catch (x) { toast(x.message, 'bad'); }
}
function k4Bar() {
  const bar = $('.chat .main > .bar'), menu = $('#menu'); if (!bar || !menu || $('#k4bl')) return;
  const L = Object.assign(document.createElement('div'), { id: 'k4bl', className: 'k4-bl' }), R = Object.assign(document.createElement('div'), { id: 'k4br', className: 'k4-br' });
  L.append($('#mdl'), $('#eff')); menu.after(L); $('#f')?.after($('#lanes')); if ($('#est')) $('#lanes').after($('#est'));
  menu.innerHTML = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>';
  const moon = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  R.innerHTML = `<span id="k4ctx" class="k4-ctx" hidden></span><button type="button" class="k4-ib" id="k4th" aria-label="Switch theme" title="Switch theme">${moon}</button><button type="button" class="k4-sh" id="k4sh">${ic('share', 'sm')}<span>Share</span></button>`;
  R.prepend($('#lim')); bar.append(R); R.before($('#envb'), $('#mpill'));
  $('#k4th').onclick = () => { const dark = document.documentElement.dataset.theme !== 'dark'; try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* ไม่มีที่เก็บ */ } if (window.applyTheme) window.applyTheme(); else document.documentElement.dataset.theme = dark ? 'dark' : 'light'; };
  $('#k4sh').onclick = () => chatShare(chat.chats.find(c => c.id === chat.id));
  const su = $('#acct'); if (su) { su.querySelector(':scope > .ic')?.remove(); su.insertAdjacentHTML('beforeend', ic('down', 'sm')); const sm = su.querySelector('small'); if (sm) sm.textContent = `${me.plan.name} · ${L4('เครดิต', 'Credit')} ฿${baht(me.balance)}`; }
}
// ช่องของโมเดล (Ultra fast / Fewer refusals): โมเดลเดิมบน pool อีกตัว ส่ง lane ไปกับคำขอ เปิดได้ทีละช่อง · เซิร์ฟเวอร์คิดตามตัวคูณของช่องนั้น
const LANES = [['fast', 'Ultra fast', '<path d="M13 3 5 13.5h6L10 21l8.5-11H12z"/>'], ['lax', 'Fewer refusals', '<path d="M19.5 4.5c-7.5 0-12 4.2-12 11v4"/><path d="M7.5 15.5H14c3.6-1.6 5.5-5.2 5.5-11"/><path d="m4.5 19.5 6-6"/>']];
const laneKey = () => $('#cmodel, #nmodel') ? 'clane' : 'lane'; // หน้า Code จำแยกจากแชต: เปิดในแชตแล้วไปเขียนโค้ดต้องไม่เสียเพิ่มโดยไม่ได้กดเอง
const laneOf = m => { const l = localStorage.getItem(laneKey()); return l && m?.[l + '_id'] ? l : ''; };
const laneUse = (m, k) => { const th = window.LANG !== 'en'; return m.wallet ? th ? 'จ่ายตามราคาของช่องนี้' : 'billed at its own price' : !(m[k + '_x'] > 0) ? th ? 'ใช้ลิมิตมากกว่าปกติ' : 'uses more of your limit' : th ? `ใช้ลิมิตราว\u00a0${m[k + '_x']}\u00a0เท่า` : `~${m[k + '_x']}×\u00a0limit use`; }; // เท่าที่หักจริง (src/lanex.js) ไม่ใช่ multiplier
const laneId = m => m?.[laneOf(m) + '_id'] || m?.id; // แถวที่ใช้จริง: งานคลาวด์และการประมาณค่าใช้คิดจากแถวนี้
function laneSet(k, m) { // เปิด ปิด หรือสลับช่องของโมเดล m · ทีละช่อง
  const key = laneKey(), was = laneOf(m);
  if (was === k) { localStorage.removeItem(key); if (k === 'fast') laneSound(false); return; }
  localStorage.setItem(key, k); if (k === 'fast') laneSound(true);
  if (was) toast(L4(`ปิด ${LANES.find(l => l[0] === was)[1]} ให้แล้ว เปิดได้ทีละช่อง`, `${LANES.find(l => l[0] === was)[1]} turned off. One lane at a time.`));
}
let laneCtx = null;
function laneSound(on) { // เสียงสั้นตอนเปิด/ปิด Ultra fast · ปิดได้ที่ปุ่มลำโพงข้างสวิตช์
  if (localStorage.getItem('k4-sfx') === '0') return;
  try {
    laneCtx = laneCtx || new (window.AudioContext || window.webkitAudioContext)(); laneCtx.resume();
    const t = laneCtx.currentTime, out = laneCtx.createGain(); out.gain.value = .14; out.connect(laneCtx.destination);
    const tone = (type, f0, f1, at, dur, vol) => { const o = laneCtx.createOscillator(), g = laneCtx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + dur); g.gain.setValueAtTime(.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + .02); g.gain.exponentialRampToValueAtTime(.0001, t + at + dur); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + dur + .02); };
    if (!on) return tone('sine', 880, 330, 0, .18, .5);
    tone('triangle', 196, 1568, 0, .42, .55); tone('sine', 392, 3136, .04, .4, .25); tone('sine', 2093, 2093, .5, .22, .5);
  } catch { /* เครื่องไม่มีเสียง */ }
}
function laneDraw() {
  const el = $('#lanes'); if (!el) return; const m = curModel(), on = laneOf(m), have = LANES.filter(([k]) => m?.[k + '_id']), svg = d => `<svg class="ic sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  el.innerHTML = have.map(([k, t, d]) => `<button type="button" class="lane-card ${k}${on === k ? ' on' : ''}" data-lane="${k}" role="switch" aria-checked="${on === k}">${svg(d)}<span class="lc-t"><b>${t}</b><small>${esc(laneUse(m, k))}</small></span><i class="lc-sw"></i></button>`).join('')
    + (have.some(([k]) => k === 'fast') ? `<button type="button" class="cb lane-sfx" data-sfx aria-pressed="${localStorage.getItem('k4-sfx') !== '0'}" aria-label="Ultra fast sound" title="Ultra fast sound">${ic('volume', 'sm')}</button>` : '');
  const box = $('#f'); box?.classList.toggle('lane-fast', on === 'fast'); box?.classList.toggle('lane-lax', on === 'lax');
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sfx !== undefined) { localStorage.setItem('k4-sfx', localStorage.getItem('k4-sfx') === '0' ? '1' : '0'); return laneDraw(); }
    const k = b.dataset.lane, m = curModel(); if (laneOf(m) === k) { laneSet(k, m); return laneDraw(); }
    if (k === 'lax' && !sessionStorage.getItem('laxOk')) { if (!confirm('This lane declines fewer requests. Kyber\'s terms still apply to what you make with it.')) return; sessionStorage.setItem('laxOk', '1'); }
    laneSet(k, m); laneDraw();
    const bx = $('#f'); if (bx && !matchMedia('(prefers-reduced-motion: reduce)').matches) { bx.classList.remove('lane-go'); void bx.offsetWidth; bx.classList.add('lane-go'); setTimeout(() => bx.classList.remove('lane-go'), 720); }
  };
}
const curModel = () => $('#model')?.value === 'auto' ? AUTO() : (me?.models || []).find(m => m.id === +$('#model')?.value) || startModel();

async function chatView(id) {
  chat.mk = null; if (!me) return go('/login?next=' + encodeURIComponent(here()));
  try { const n = sessionStorage.getItem('next'); sessionStorage.removeItem('next'); if (n && !safeNext(n).startsWith('/chat')) return go(safeNext(n)); } catch {} // ปลายทางที่จำไว้ก่อนล็อกอินด้วย Google/LINE
  if (bgJs || window.kbg || (me.bg && me.bg !== 'null')) loadBg().then(() => window.kbg?.sync(me.bg)).catch(() => {}); // พื้นหลังแชตที่ตั้งไว้ในบัญชี (ตั้งจากอีกเครื่องก็ตามมา)
  const keep = $('#cmain'); keep?.remove(); // โหมด Code ที่เปิดค้างไว้ อยู่ต่อเมื่อวาดแชตใหม่
  const kc = id ? kcRaw(+id) : null, net = id ? api('/chats/' + id).catch(() => null) : null; // มีแคชในเครื่อง: วาดทันที แล้วอัปเดตตามหลัง
  let cached = null; try { cached = kc && JSON.parse(kc); } catch { /* แคชเสีย: โหลดตามปกติ */ }
  chat = { ...chat, id: id ? +id : null, qk: null, runEnded: false, msgs: id ? cached || await net || [] : [], busy: false, images: [], files: [], audio: [], agSid: null, startEnv: id ? null : (PCD && (localStorage.getItem('envLast') ?? (localStorage.getItem('pc') === '1' ? 'pc' : 'chat')) === 'pc' ? 'pc' : 'chat') };
  autoRetry = 0;
  for (const m of chat.msgs) if (typeof m.sources === 'string') try { m.sources = JSON.parse(m.sources); } catch { m.sources = null; }
  const saved = localStorage.getItem('model'), opt = sel => bySort(me.models).filter(m => !m.locked).map(m => `<option value="${m.id}" ${String(m.id) === sel ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
  const sideMode = curMode();
  app.innerHTML = `<div class="chat view${localStorage.getItem('sideOff') ? ' side-off' : ''}"><button type="button" class="side-on" id="sideon" aria-label="เปิดแถบข้าง" title="เปิดแถบข้าง">${ic('right', 'sm')}</button><aside class="side" id="side">
      <div class="side-top">
        <a class="logo" href="/">Kyber<span class="v25">4.0</span></a>
        <span class="side-top-acts">
          <button type="button" class="icon-btn sm ghost side-offb" id="sideoff" aria-label="ซ่อนแถบข้าง" title="ซ่อนแถบข้าง"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg></button>
          <a class="icon-btn sm ghost" href="/chat" data-chat="" aria-label="New chat" title="New chat">${ic('newchat')}</a>
          <button type="button" class="icon-btn sm ghost" id="sbtn" aria-label="Search chats">${ic('search')}</button>
          <button type="button" class="icon-btn sm ghost side-x" id="sclose" aria-label="Close sidebar">${ic('x')}</button>
        </span>
      </div>
      <div class="side-search" id="sbox" hidden><input id="search" placeholder="Search chats…" aria-label="Search chats"></div>
      <div class="mode-seg" role="group" aria-label="Mode">
        <button type="button" data-mode="chat" class="${sideMode !== 'code' ? 'on' : ''}" aria-pressed="${sideMode !== 'code'}">${ic('msg', 'sm')}<span>Chat</span></button>
        <button type="button" data-mode="code" class="${sideMode === 'code' ? 'on' : ''}" aria-pressed="${sideMode === 'code'}">${ic('code', 'sm')}<span>Code</span></button>
        <a href="/dex" aria-label="Dex" data-dex-mode>${ic('sparkles', 'sm')}<span>Dex</span></a>
      </div>
      <div class="side-pane" id="paneChat" ${sideMode !== 'code' ? '' : 'hidden'}>
        <a class="side-new25" href="/chat" data-chat="">${ic('plus', 'sm')}<span>New chat</span></a>
        ${sideQuick(true)}
        <section class="yw" data-work data-notr hidden></section>
        <div class="side-sec k4-sec"><span>${L4('แชต', 'Chats')}</span><span class="side-sec-b"><button type="button" class="selb" id="selb" aria-label="Select chats" title="Select chats"><svg class="ic sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg><span>Select</span></button><button type="button" class="icon-btn xs ghost" id="newc" aria-label="New chat" title="New chat">${ic('plus')}</button></span></div>
        <div class="selbar" id="selbar" hidden><b id="seln"></b><button type="button" id="selall">All</button><button type="button" id="seldel" class="red" aria-label="Delete" title="Delete">${ic('trash', 'sm')}</button><button type="button" id="seldone">Done</button></div>
        <div class="list" id="list"></div>
      </div>
      <div class="side-pane" id="paneCode" ${sideMode === 'code' ? '' : 'hidden'}>
        <a class="side-new" href="/code">${ic('plus', 'sm')}<span>${L4('โปรเจกต์ใหม่', 'New project')}</span></a>
        <nav class="side-nav"><button type="button" id="allp">${ic('folder')}<span>${L4('โปรเจกต์ทั้งหมด', 'All projects')}</span></button></nav>
        <section class="yw" data-work data-notr hidden></section>
        <div class="side-sec"><span>${L4('โปรเจกต์', 'Projects')}</span></div>
        <div class="list" id="plist"><p class="muted" style="padding:8px 12px">Loading…</p></div>
      </div>
      <div class="side-foot">
        <button type="button" class="side-user" id="acct" aria-haspopup="menu" aria-expanded="false" title="${esc(me.email)}">
          <span class="av sm">${esc((me.email || 'A')[0].toUpperCase())}</span>
          <span class="su-t"><b>${esc(me.email.split('@')[0])}</b><small>${esc(me.plan.name)}</small></span>
          ${ic('gear', 'sm')}
        </button>
      </div>
    </aside>
    <div class="main" ${sideMode !== 'chat' ? 'hidden' : ''}><div class="bar"><button class="menu-btn" id="menu" aria-label="เมนู">${ic('menu')}</button>
      <div class="ctitle"><b id="ctl">Chat</b><small id="ctok"></small></div><span id="envb" class="envb"></span><button type="button" class="mpill" id="mpill" hidden aria-label="โมเดลที่ใช้และสถานะ"></button>
      <a class="icon-btn sm" href="/chat" data-new aria-label="แชตใหม่">${ic('newchat')}</a>
      <select id="model" hidden>${me.models.length > 1 ? `<option value="auto" ${saved === 'auto' || !saved ? 'selected' : ''}>อัตโนมัติ</option>` : ''}${opt(saved)}</select>
      <select id="effort" hidden>${EFFORTS.map(([v]) => `<option value="${v}" ${v === (localStorage.getItem('effort') || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="msgs" id="msgs"></div><aside class="k4-crail" id="crail" hidden></aside>
      <div class="compose"><button type="button" class="scroll-fab" id="sdown" hidden aria-label="เลื่อนลงล่างสุด">${ic('down')}</button><div id="notice">${notice(me.usage)}</div><div class="err" id="e"></div><div class="thumbs" id="thumbs"></div><div id="mwarn"></div><div id="est" class="est" hidden></div><div id="queue" class="cq" hidden></div>
        <form id="f" class="cbox"><input type="file" id="file" multiple hidden><div id="k4await" class="k4-await" hidden>${ic('msg', 'sm')}${L4('รอคำตอบจากคุณ', 'Waiting for your answer')}</div>
          <textarea id="t" rows="1" placeholder="พิมพ์คำถาม · พิมพ์ / เพื่อใช้ Skill" aria-label="Message"></textarea>
          <div class="crow"><button type="button" class="cb" id="plus" aria-label="แนบไฟล์และเครื่องมือ">${ic('plus')}</button>${('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) ? `<button type="button" class="cb" id="mic" aria-label="พิมพ์ด้วยเสียง">${ic('mic')}</button>` : ''}${(window.SpeechRecognition || window.webkitSpeechRecognition) ? `<button type="button" class="cb" id="k4wave" aria-label="Voice chat" title="Voice chat"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 10v4M9 6v12M13 9v6M17 4v16M21 10v4"/></svg></button>` : ''}
            <button type="button" class="cb pick" id="mdl" aria-haspopup="dialog"></button>
            <button type="button" class="cb pick" id="eff" aria-haspopup="dialog"></button><span id="lanes" class="lanes"></span><span id="envpick" class="envw"></span><div id="flags" class="cflags inrow"></div>
            
            ${PCD?.agent ? swarmHTML('pcsw', true) : ''}<button class="send" id="go" aria-label="ส่ง">${ic('up')}</button></div></form><div class="sbrow"><button class="lim" id="lim" aria-label="ลิมิตการใช้งาน"></button><div class="sbar" id="sbar" hidden></div></div></div>
      </div>
    <aside class="canvas" id="canvas" hidden>
      <div class="cv-h"><div class="cv-n"><b id="cv-t" data-notr>Canvas</b><select id="cv-v" class="cv-v" hidden aria-label="เวอร์ชัน"></select></div>${[['cv-sh', 'share', L4('แชร์', 'Share'), ' hidden'], ['cv-dl', 'download', L4('ดาวน์โหลด .html', 'Download .html'), '']].map(([id, i, t, x]) => `<button type="button" class="icon-btn sm ghost" id="${id}" aria-label="${t}" title="${t}"${x}>${ic(i)}</button>`).join('')}<button type="button" class="btn out sm" id="cv-tc" aria-label="${L4('ทำต่อในหน้า Code', 'Continue in Code')}" title="${L4('ทำต่อในหน้า Code', 'Continue in Code')}">${ic('code')}<span>${L4('ทำต่อใน Code', 'Open in Code')}</span></button><button type="button" class="icon-btn sm ghost" id="cv-x" aria-label="${L4('ปิดแผง', 'Close the panel')}">${ic('x')}</button></div>
      <div class="cv-r"><div class="seg"><button type="button" data-cv="prev" class="on">${L4('หน้าเว็บ', 'Preview')}</button><button type="button" data-cv="code">${L4('โค้ด', 'Code')}</button></div><div class="cv-dev" id="cv-dev"><select id="cv-dsz" aria-label="รุ่นอุปกรณ์" hidden></select><small class="muted" id="cv-zoom"></small><button type="button" class="icon-btn sm ghost" id="cv-rot" aria-label="หมุนจอ" title="หมุนจอ" hidden>${ic('rotate', 'sm')}</button><div class="seg" role="group" aria-label="ขนาดหน้าจอพรีวิว">${[['full', 'expand', 'เต็มพื้นที่'], ['phone', 'smartphone', 'มือถือ'], ['tablet', 'tablet', 'แท็บเล็ต'], ['desktop', 'monitor', 'คอม']].map(([k, i, t]) => `<button type="button" data-dev="${k}" title="${t}" aria-label="${t}">${ic(i, 'sm')}</button>`).join('')}</div></div><button type="button" class="btn out sm" id="cv-cp" hidden>${L4('คัดลอกโค้ด', 'Copy code')}</button></div>
      <div class="cv-b"><div class="cv-stage" id="cv-stage"><div class="cv-frame" id="cv-fr"><iframe id="cv-f" sandbox="${FRAME_BOX}" title="Canvas Preview"></iframe></div></div><pre id="cv-c" hidden><code></code></pre></div>
    </aside></div>`;
  const host = keep || Object.assign(document.createElement('div'), { id: 'cmain', className: 'cmain' });
  if (!keep && !window.DEMO) setTimeout(() => { if (typeof codeDispatch !== 'function') prefetch('/code.js'); }, 3000); // สลับไป Code ได้ทันที
  host.hidden = sideMode !== 'code'; app.querySelector('.chat').insertBefore(host, $('#canvas')); window.WP?.mount(); // แถบงาน: จัดแผงขวาเป็นแท็บ ก่อนมีอะไรเปิดในแผง
  const side = $('#side');
  $('#sideoff').onclick = () => sideOff(true); $('#sideon').onclick = () => sideOff(false);
  $('#allp').onclick = () => { closeSide(); loadCode().then(projectsSheet).catch(x => toast(x.message, 'bad')); };
  side.addEventListener('click', e => { const a = e.target.closest('a[data-chat]'); if (!a) return; e.preventDefault(); openChat(+a.dataset.chat || null); });
  // แถบข้าง: สลับ Chat / Code ในหน้าเดียว · ปุ่มปิดบนมือถือ · เมนูบัญชีที่ชื่อผู้ใช้
  side.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { if (b.dataset.mode !== curMode()) switchMode(b.dataset.mode); else closeSide(); });
  if (sideMode === 'code') drawProjects();
  $('#sclose').onclick = closeSide;
  $('#acct').onclick = e => { e.stopPropagation(); acctMenu($('#acct'), side); };
  { const op = qs().get('open'), cn = qs().get('connectors'), sp = +qs().get('space'); // open=uf:ID / art:ID / space=ID มาจากแถบคำสั่ง Ctrl+K ในหน้าอื่น
    if (/^uf:\d+$/.test(op || '')) ufOpen(+op.slice(3)); else if (/^art:\d+$/.test(op || '')) openArtifact(+op.slice(4));
    if (sp && !qs().get('id')) { history.replaceState(null, '', '/chat'); (async () => { if (!chat.folders?.length) await loadSide(); if (chat.folders?.some(f => f.id === sp)) openChat(null, sp); })(); }
    if (op === 'bin') binSheet(); else if (op === 'saved') bookmarksSheet(); else if (op === 'arts') artsSheet(); else if (op === 'spaces') spacesSheet(); else if (op === 'files') filesSheet(); else if (op === 'skills') skillsOpen(); else if (op === 'prompts') promptsOpen(); else if (op === 'video') videoSheet(); else if (op === 'sched' && me?.plan?.artifacts) schedSheet(); else if (op === 'connectors' || cn) { openConnectors('connectors', 'mine'); if (cn === 'ok') toast('เชื่อมต่อแล้ว · AI ใช้ได้ทุกแชต', 'ok'); else if (cn === 'err') toast('เชื่อมต่อไม่สำเร็จ ลองอีกครั้ง', 'bad'); if (cn) history.replaceState(null, '', location.pathname + (chat.id ? '?id=' + chat.id : '')); } } // ลิงก์จากตั้งค่าของหน้าอื่น / กลับจากหน้าล็อกอิน connector
  $('#menu').onclick = openSide; // เงาใส่ในกล่องเดียวกับเมนู ไม่งั้นเงาจะทับเมนู
  $('#model').onchange = e => { localStorage.setItem('model', e.target.value); modelUI(); };
  if (!window.DEMO && !id && sideMode === 'chat') try { // แนะนำครั้งแรก 3 ข้อ (ครั้งเดียวต่อเครื่อง)
    if (!localStorage.getItem('onb')) { localStorage.setItem('onb', '1');
      // เดิม: ป๊อปอัป 'เริ่มใช้ Kyber' สอนโมเดล/Skill/โหมด Code บังหน้าจอก่อนพิมพ์อะไรเลย → ตอนนี้หน้าแชตว่างมีหัวข้อแตะแล้วส่งเลย ส่วนเคล็ดลับขึ้นหลังได้คำตอบแรก
      localStorage.setItem(WHATS_NEW, '1'); } // คนใหม่ไม่ต้องเห็น "มีอะไรใหม่"
    else if (UI1) localStorage.setItem(WHATS_NEW, '1'); // หน้าตา V1 มีหน้าแนะนำของตัวเอง ไม่ขึ้นประกาศเก่าซ้อน
    else if (!localStorage.getItem(WHATS_NEW)) { localStorage.setItem(WHATS_NEW, '1'); // ผู้ใช้เดิม: บอกฟีเจอร์ใหม่ครั้งเดียว
      sheet('มีอะไรใหม่ในโหมด Code', `<div class="sheet-form">
        <p class="sheet-msg"><b>${ic('code', 'sm')} Chat กับ Code รวมหน้าเดียว</b><br>กดสลับ Chat / Code ได้เลยโดยหน้าไม่โหลดใหม่ แชตที่กำลังตอบก็ยังทำงานต่อ</p>
        <p class="sheet-msg"><b>${ic('sparkles', 'sm')} หน้าโปรเจกต์แบบใหม่</b><br>คุยกับ AI เป็นหลัก มีแท็บ Preview / Code / Files · AI อ่าน แก้ไฟล์ รัน และตรวจผลให้เอง มีรายการงานขึ้นให้เห็นระหว่างทำ</p>
        <p class="sheet-msg"><b>${ic('hand', 'sm')} โหมด Auto / Ask / Plan</b><br>เลือกได้ว่าให้ AI ทำเองเลย, เสนอให้กด Apply เอง, หรือวางแผนให้ก่อนแล้วค่อยกดเริ่ม (ปุ่มใต้ช่องพิมพ์)</p>
        <p class="sheet-msg"><b>${ic('branch', 'sm')} ต่อ GitHub อัตโนมัติ</b><br>พอ AI ทำเสร็จ commit + push ให้เอง แยก branch ต่องานได้ พร้อมปุ่มสร้าง Pull Request</p>
        <p class="sheet-msg"><b>${ic('download', 'sm')} Import zip ครบขึ้น</b><br>เก็บฟอนต์และไฟล์อื่นได้ ไม่ตัดทิ้งเงียบๆ และบอกชัดถ้ามีไฟล์ไหนข้ามไป</p>
        <button type="button" class="btn blue" data-x>เข้าใจแล้ว</button></div>`, (d, close) => d.querySelector('[data-x]').onclick = close);
    }
  } catch { /* ไม่มีที่เก็บ */ }
  $('#effort').onchange = e => { localStorage.setItem('effort', e.target.value); modelUI(); };
  $('#mdl').onclick = () => modelSheet('#model');
  k4Bar();
  $('#eff').onclick = e => effortSheet('#effort', curModel(), e.currentTarget);
  $('#plus').onclick = toolSheet; if ($('#k4wave')) $('#k4wave').onclick = () => { if (chat.project || agentOn()) return toast('Voice chat is not available in this mode'); toggleVoice(); }; chatEnvDraw(); if ('ResizeObserver' in window) new ResizeObserver(crowFit).observe($('#f')); // ความกว้างช่องพิมพ์เปลี่ยน (ย่อหน้าต่าง, เปิดแผงข้าง): จัดแถบปุ่มใหม่
  $('#mic')?.addEventListener('click', () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('เบราว์เซอร์นี้ไม่รองรับพิมพ์ด้วยเสียง ลอง Chrome หรือ Safari', 'err');
    const btn = $('#mic');
    if (chat.rec) { chat.rec.stop(); return; }
    const rec = new SR(); rec.lang = LOC; rec.interimResults = true; chat.rec = rec;
    const base = t.value ? t.value + ' ' : '';
    btn.classList.add('rec');
    rec.onresult = e => { t.value = base + [...e.results].map(r => r[0].transcript).join(''); t.oninput(); };
    rec.onerror = e => { const m = { 'not-allowed': 'ยังไม่ได้อนุญาตให้ใช้ไมโครโฟน เปิดสิทธิ์ที่การตั้งค่าเบราว์เซอร์แล้วลองใหม่', 'service-not-allowed': 'ยังไม่ได้อนุญาตให้ใช้ไมโครโฟน เปิดสิทธิ์ที่การตั้งค่าเบราว์เซอร์แล้วลองใหม่', 'no-speech': 'ไม่ได้ยินเสียง ลองพูดอีกครั้ง', 'audio-capture': 'ไม่พบไมโครโฟน', 'network': 'พิมพ์ด้วยเสียงใช้ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่' }[e.error]; if (m) toast(m, 'err'); };
    rec.onend = () => { chat.rec = null; btn.classList.remove('rec'); };
    try { rec.start(); } catch { chat.rec = null; btn.classList.remove('rec'); toast('เริ่มพิมพ์ด้วยเสียงไม่ได้ ลองใหม่อีกครั้ง', 'err'); }
  });
  $('#lim').onclick = limitSheet; if (UI1) V1.chat();
  // แถบเมนูล่าง (มือถือ): แชต = รายการแชต · โค้ด = สลับไปโหมดโค้ด · การใช้งาน = ลิมิต/Wallet
    $('#flags').onclick = e => { if (chat.mk?.tap(e)) return; const f = e.target.closest('[data-flag]')?.dataset.flag; if (f === 'smart' || f === 'bon') { localStorage.setItem(f, localStorage.getItem(f) === '1' ? '0' : '1'); modelUI(); if (f === 'smart' && localStorage.getItem('smart') === '1') toast('Smart เปิดแล้ว: Opus วางแผนและตรวจ · Sol ลงมือ (ประหยัดลิมิต)', 'ok'); } if (f === 'mk') exitMedia(); if (f === 'imgmore') enterMedia('image'); if (f === 'img') exitImageMode(); if (f === 'imgsize') imgSizeSheet(); if (f === 'enh') enhancePrompt(false); if (f === 'enhauto') { localStorage.setItem('imgAuto', localStorage.getItem('imgAuto') === '0' ? '1' : '0'); modelUI(); } if (f === 'web') toggleWeb(); if (f === 'tut') toggleTutor(); if (f === 'pc') pcSheet(); if (f === 'pcset') pcSheet(); if (f === 'pcag') { localStorage.setItem('pcAgent', '0'); modelUI(); toast('ปิดโหมด Agent แล้ว · เปิดคืนได้ที่ปุ่ม "เปิดโหมด Agent" ใต้ช่องพิมพ์'); } if (f === 'pcagon') { localStorage.setItem('pcAgent', '1'); localStorage.setItem('pc', '1'); modelUI(); toast('เปิดโหมด Agent แล้ว', 'ok'); } if (f === 'sk') { chat.skills = chat.skills.filter(x => x !== +e.target.closest('[data-sid]').dataset.sid); localStorage.setItem('skills', JSON.stringify(chat.skills)); modelUI(); }
    if (f === 'mc') { chat.mcps = chat.mcps.filter(x => x !== +e.target.closest('[data-mid]').dataset.mid); localStorage.setItem('mcps', JSON.stringify(chat.mcps)); modelUI(); } };
  app.querySelector('[data-new]').onclick = e => { e.preventDefault(); openChat(null); };
  $('#spc').onclick = () => { $('#sclose')?.click(); spacesSheet(); }; if ($('#arts')) $('#arts').onclick = () => { $('#sclose')?.click(); artsSheet(); }; if ($('#bms')) $('#bms').onclick = () => { $('#sclose')?.click(); bookmarksSheet(); }; $('#newc').onclick = () => { $('#sclose').click(); openChat(null); };
  $('#sbtn').onclick = () => { const b = $('#sbox'); b.hidden = !b.hidden; if (!b.hidden) $('#search').focus(); else { $('#search').value = ''; chat.hits = null; drawSide(); } };
    let srchT = null;
  $('#search').oninput = () => {
    drawSide(); if (!$('#paneCode').hidden) drawProjects(true);
    clearTimeout(srchT);
    const q = $('#search').value.trim();
    if (q.length < 2) { chat.hits = null; return drawSide(); }
    srchT = setTimeout(async () => {
      chat.hits = await api('/chats/search?q=' + encodeURIComponent(q)).catch(() => []);
      if (!chat.hits.length && q.length >= 3) { // ไม่เจอคำตรงตัว: ลองค้นตามความหมาย (คำใกล้เคียงไทย/อังกฤษ)
        if ($('#search')?.value.trim() === q) { chat.hits = null; drawSide(); }
        chat.hits = await api('/chats/search?smart=1&q=' + encodeURIComponent(q)).catch(() => []);
      }
      if ($('#search')?.value.trim() === q) drawSide();
    }, 250);
  };
  $('#cv-x').onclick = () => { window.WP?.shut(); $('#canvas').hidden = true; chat.ufSeen = null; window.KD?.close(); artMark(); };
  $('#cv-sh').onclick = artShare;
  $('#cv-v').onchange = e => chat.art ? openArtifact(chat.art.id, +e.target.value) : chat.uf && ufOpen(chat.uf.id, +e.target.value);
  $('#cv-dl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([chat.cvCode || ''], { type: 'text/html' })); a.download = (chat.art ? chat.art.title : window.WP?.state.cv ? $('#cv-t').textContent : 'page').replace(/[\\/:*?"<>|]+/g, '_') + '.html'; a.click(); };
  $('#cv-cp').onclick = e => copy(chat.cvCode || '', e.target);
  $('#cv-tc').onclick = async e => { // เก็บหน้าที่ AI เขียนเป็นโปรเจกต์ใหม่ใน Code
    const code = chat.cvCode || '', svg = /^\s*<svg/i.test(code), b = e.currentTarget; b.disabled = true;
    try { const r = await api('/projects', { method: 'POST', body: { name: chat.art?.title || (window.WP?.state.cv && $('#cv-t').textContent) || 'จาก Canvas ' + new Date().toLocaleDateString(LOC), files: window.WP?.parts(code) || { 'index.html': svg ? `<!doctype html><meta charset="utf-8"><body style="margin:0;display:grid;place-items:center;min-height:100vh">${code}</body>` : code } } }); location.href = '/code?p=' + r.id; }
    catch (x) { toast(x.message, 'bad'); b.disabled = false; }
  };
  app.querySelectorAll('[data-cv]').forEach(b => b.onclick = () => {
    app.querySelectorAll('[data-cv]').forEach(x => x.classList.toggle('on', x === b));
    const isCode = b.dataset.cv === 'code';
    if (chat.uf) return; $('#cv-f').hidden = isCode; $('#cv-c').hidden = !isCode; $('#cv-stage').hidden = isCode; $('#cv-dev').hidden = isCode; $('#cv-cp').hidden = !isCode; if (!isCode) devWatch(); window.KD?.art.draw();
  });
  pcInit(); setTimeout(remoteWatch, 400);
  const t = $('#t');
  t.oninput = () => { estSoon(); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; clearTimeout(chat.draftT); chat.draftT = setTimeout(() => draft.set(t.value), 400); };
  const dft = draft.get(); if (dft && !t.value) { t.value = dft; setTimeout(() => t.oninput(), 0); } const dfs = draft.files(); if (dfs.length && !chat.files.length) { chat.files = dfs; setTimeout(drawThumbs, 0); } // ร่างที่พิมพ์ค้างไว้ (รีเฟรช/สลับแชต/แอปรีโหลด) ไม่หาย
  const skTok = qs().get('skill'); // เปิดจากลิงก์แชร์ Skill: นำเข้าแล้วเปิดใช้ทันที
  if (skTok) api('/skills/import', { method: 'POST', body: { token: skTok, peek: true } }).then(async p => {
    history.replaceState(null, '', location.pathname); // รีเฟรชแล้วไม่ถามซ้ำ
    if (!await confirmSheet(`Skill คือคำสั่งที่ AI จะทำตามทุกครั้งที่เปิดใช้ อ่านก่อนเพิ่ม\n\n${p.name}\n${p.description || ''}\n\n${p.content}${p.size > p.content.length ? '\n…' : ''}`, { title: 'เพิ่ม Skill จากลิงก์?', ok: 'Add skill' })) return null;
    return api('/skills/import', { method: 'POST', body: { token: skTok } });
  }).then(async s => { if (!s) return; await loadSkills(true); if (!chat.skills.includes(s.id) && chat.skills.length < 3) chat.skills.push(s.id); localStorage.setItem('skills', JSON.stringify(chat.skills)); skillModel(s); modelUI(); toast(`เพิ่ม Skill "${s.name}" แล้ว`, 'ok'); }).catch(x => toast(x.message, 'bad'));
  const shared = [qs().get('title'), qs().get('text'), qs().get('url')].filter(Boolean).join('\n'); // ข้อความที่แชร์มาจากแอปอื่น (manifest share_target)
  if (shared && !qs().get('id')) { if (shared.length > PASTE_MAX && pasteFile(shared)) pasteSaid(shared.length); else t.value = shared.slice(0, PASTE_MAX); setTimeout(() => t.oninput(), 0); }
  const shf = (qs().get('shared') || '').match(/^([0-9a-f]{16})\.([1-4])$/); // ไฟล์ที่แชร์มาจากแอปอื่น: ดึงมาแนบในแชตใหม่
  if (shf && !qs().get('id')) Promise.all(Array.from({ length: +shf[2] }, async (_, i) => { const r = await fetch(`/api/shared/${shf[1]}/${i}`); if (!r.ok) return null; return new File([await r.blob()], decodeURIComponent(r.headers.get('x-name') || 'file'), { type: r.headers.get('x-type') || '' }); }))
    .then(fs => { fs = fs.filter(Boolean); if (fs.length) addFiles(fs); else toast('ไฟล์ที่แชร์หมดอายุแล้ว แชร์ใหม่อีกครั้ง', 'bad'); history.replaceState(null, '', '/chat'); }).catch(() => {});
  slashSkills(t, () => chat.skills, ids => { chat.skills = ids; localStorage.setItem('skills', JSON.stringify(ids)); modelUI(); });
  t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); $('#f').requestSubmit(); } };
  $('#f').onsubmit = e => { e.preventDefault(); if (chat.mk && !(chat.busy && !t.value.trim())) return chat.mk.send(); if (!chat.busy) return send(); if (qHas()) return qAdd(); stopRun(); }; // กำลังทำงาน: มีข้อความหรือไฟล์ = เข้าคิว · ช่องว่าง = หยุด
  t.addEventListener('input', goIcon);
  $('#file').onchange = async e => { await addFiles([...e.target.files]); e.target.value = ''; };
  // เลือกข้อความในคำตอบ → แถบลอย "อธิบาย / แปล / ถามต่อ" เหนือช่องพิมพ์ (มือถือ: เมนูคัดลอกของระบบบังบริเวณข้อความ จึงไม่วางติดข้อความ)
  let selT = null;
  document.onselectionchange = () => { clearTimeout(selT); selT = setTimeout(() => { // ตั้งแทนที่ (ไม่ใช่ addEventListener): เปิดแชตใหม่กี่ครั้งก็มีตัวฟังตัวเดียว แถบเดียว
    let selBar = document.querySelector('.selbar:not(#selbar)'); // ไม่นับแถบ Select ของรายการแชต: เดิมแตะตรงไหนก็ลบแถบนั้นทิ้ง กด Select แล้วเลยไม่มีปุ่ม Delete ขึ้น
    const sel = getSelection(), txt = sel?.toString().trim() || '', node = sel?.anchorNode?.parentElement;
    if (!txt || txt.length < 2 || !node?.closest('#msgs .msg')) { selBar?.remove(); selBar = null; return; }
    if (!selBar) { selBar = document.createElement('div'); selBar.className = 'selbar'; $('#f').before(selBar); }
    const q = txt.slice(0, 1500).replace(/\n/g, '\n> ');
    selBar.innerHTML = [['explain', 'อธิบายตรงนี้', 'อธิบายส่วนนี้ให้ละเอียดและเข้าใจง่ายขึ้น'], ['tr', 'แปล', 'แปลส่วนนี้ (ไทย↔อังกฤษ)'], ['ask', 'ถามต่อ', '']].map(([k, l]) => `<button type="button" data-sel="${k}">${l}</button>`).join('');
    selBar.querySelectorAll('[data-sel]').forEach((b, i) => b.onpointerdown = e => { e.preventDefault(); const p = ['อธิบายส่วนนี้ให้ละเอียดและเข้าใจง่ายขึ้น', 'แปลส่วนนี้ (ไทย↔อังกฤษ)', ''][i];
      t.value = `> ${q}\n\n${p}`; selBar.remove(); selBar = null; getSelection().removeAllRanges(); t.focus(); t.setSelectionRange(t.value.length, t.value.length); t.oninput(); if (p) $('#f').requestSubmit(); });
  }, 250); };
  const comp = $('.compose'); // ลากไฟล์มาวาง / วางรูปจากคลิปบอร์ด
  comp.ondragover = e => { e.preventDefault(); comp.classList.add('drop'); };
  comp.ondragleave = () => comp.classList.remove('drop');
  comp.ondrop = e => { e.preventDefault(); comp.classList.remove('drop'); addFiles([...e.dataTransfer.files]); };
  t.onpaste = e => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); addFiles(fs); } };
  longPaste(t, pasteFile); // ข้อความยาวเกิน 20,000 ตัวอักษร = ไฟล์แนบ
  const answer = e => { const a = askAnswer(e); if (a != null && !chat.busy) { e.preventDefault?.(); t.value = a; t.oninput(); send(); } return a != null; };
  $('#msgs').onkeydown = e => { answer(e); }; // ห้าม return ค่า: on-handler ที่คืน false = ยกเลิกปุ่มที่กด → พิมพ์ในช่องใดๆ ในรายการข้อความไม่ได้ (เช่นช่องตอบคำถามของ Agent)
  $('#msgs').addEventListener('toggle', e => { const d = e.target; if (d?.matches?.('details.fold[data-fold]') && chat.msgs[+d.dataset.fold]) chat.msgs[+d.dataset.fold].unfold = d.open; }, true); // จำว่าเปิดรายละเอียดไว้ (ไม่พับกลับตอนวาดใหม่)
  $('#msgs').onscroll = () => { const b = $('#msgs'), sd = $('#sdown'); if (b && sd) sd.hidden = nearBottom(b); };
  $('#sdown').onclick = () => { const b = $('#msgs'); AWAY.delete(b); b?.scrollTo({ top: b.scrollHeight, behavior: 'smooth' }); };
  $('#msgs').onclick = e => {
    if (answer(e)) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('cp-code')) copy(b.closest('.code').querySelector('code').textContent, b);
    if (b.dataset.zip) zipFiles(+b.dataset.zip, b).catch(x => toast('ทำ zip ไม่ได้: ' + x.message, 'bad'));
    if (b.classList.contains('art-up')) return void (location.href = '/plans?from=artifact');
    if (b.classList.contains('run-code')) { const t = b.closest('.code').querySelector('code').textContent; openCanvas(window.WP?.join(t) ?? t); }
    if (b.classList.contains('run-py')) runPyChat(b.closest('.code'));
    if (b.dataset.edit != null) editMsg(+b.dataset.edit);
    if (b.dataset.star != null) { const m = chat.msgs[+b.dataset.star], on = !m.starred; api(`/messages/${m.id}/star`, { method: 'POST', body: { on } }).then(() => { m.starred = on ? 1 : 0; renderAll(); toast(on ? 'บุ๊กมาร์กแล้ว ดูได้ที่เมนูแชต → บุ๊กมาร์ก' : 'เลิกบุ๊กมาร์กแล้ว', on ? 'ok' : ''); }).catch(x => toast(x.message, 'bad')); }
    if (b.dataset.branch != null && chat.id) api(`/chats/${chat.id}/branch`, { method: 'POST', body: { message_id: chat.msgs[+b.dataset.branch]?.id } }).then(r => { toast('แตกกิ่งเป็นแชตใหม่แล้ว', 'ok'); go('/chat?id=' + r.id); }).catch(x => toast(x.message, 'bad'));
    if (b.dataset.say != null) { // อ่านออกเสียงด้วยเสียงของเครื่อง (กดซ้ำ = หยุด)
      const sy = speechSynthesis; if (sy.speaking) return sy.cancel();
      const txt = hideMarks(chat.msgs[+b.dataset.say]?.content).replace(/```[\s\S]*?```/g, ' ').replace(/\[![a-z]+\]/gi, ' ').replace(/[#*_`>\u2063]/g, '').slice(0, 4000), ut = new SpeechSynthesisUtterance(txt);
      ut.lang = /[\u0E00-\u0E7F]/.test(txt) ? 'th-TH' : 'en-US'; sy.speak(ut);
    }
    if (b.dataset.mem != null) remember(chat.msgs[+b.dataset.mem], b);
    if (b.dataset.tocv != null) { toCanvas(chat.msgs[+b.dataset.tocv]); return; }
    if (b.dataset.toagent) { toAgent(String(chat.msgs[+b.dataset.toagent - 1]?.content || '')); return; }
    if (b.dataset.fopen) { const [i, k] = b.dataset.fopen.split(':'), f = [...String(chat.msgs[+i]?.content || '').matchAll(FILE_RE)][+k]; if (f) fileSheet(f[1], f[2]); return; }
    if (b.dataset.copy) { const r = bubbleText(b.closest('.msg')); copy(r?.text || chat.msgs[+b.dataset.copy].content, b, r?.html); }
    if (b.dataset.vote != null) { const m = chat.msgs[+b.dataset.vote], v = m.vote === +b.dataset.v ? 0 : +b.dataset.v; api('/feedback', { method: 'POST', body: { message_id: m.id, vote: v } }).then(() => { m.vote = v || null; renderAll(); }).catch(x => toast(x.message, 'bad')); }
    if (b.dataset.report != null) reportMsg(chat.msgs[+b.dataset.report]);
    if (b.dataset.regen != null) send({ regenerate: true });
    if (b.dataset.s != null) { t.value = SUGGEST[+b.dataset.s][2]; t.oninput(); if (!chat.busy) send(); }
    if (b.dataset.nospace != null) { chat.spaceId = chat.spaceName = null; renderAll(); }
  };
  if (UI1) V1.drawRing(); else $('#lim').innerHTML = limHTML(me.usage); modelUI(); agRestore(); renderAll(); loadSide(); qDraw(); if (!chat.busy) setTimeout(() => qNext(chat.id), 400);
  if (chat.id && chat.msgs.at(-1)?.role === 'user') send({ resume: true }); // ข้อความล่าสุดยังไม่มีคำตอบ: ต่อสตรีมที่ AI ยังทำอยู่
  net?.then(list => { if (!list) return; const fresh = JSON.stringify(list); kcPut(+id, list);
    if (!cached || fresh === kc || chat.id !== +id || chat.busy) return; // ตรงกับแคช หรือผู้ใช้ไปแชตอื่น/กำลังส่งข้อความแล้ว
    for (const m of list) if (typeof m.sources === 'string') try { m.sources = JSON.parse(m.sources); } catch { m.sources = null; }
    chat.msgs = list; renderAll(); if (chat.msgs.at(-1)?.role === 'user') send({ resume: true }); });
}

// วิเคราะห์ข้อมูลในแชต: รันบล็อก Python ด้วย Pyodide ในเบราว์เซอร์ · ไฟล์ที่แนบในแชตนี้อยู่ในโฟลเดอร์เดียวกัน (เปิดด้วยชื่อไฟล์ได้เลย) · กราฟ matplotlib แสดงเป็นรูป
let pyChat = null;
async function runPyChat(block) {
  const code = block.querySelector('code').textContent;
  let out = block.querySelector('.pyout'); if (!out) { out = document.createElement('div'); out.className = 'pyout'; block.append(out); }
  out.innerHTML = '<pre class="muted">กำลังเตรียม Python…</pre>'; const pre = out.querySelector('pre'); let txt = '';
  const got = await pyLocal(pyNeeds(pyFiles(), code)), files = got.flatMap(f => [f, { path: f.path.slice(6).replace(/[^\w.\-ก-๙]/g, '_'), content: f.content }]); // เปิดได้ทั้ง /data/ชื่อ และชื่อไฟล์เฉย ๆ
  pyChat?.terminate(); const w = pyChat = new Worker('/pyworker.js'), kill = setTimeout(() => { w.terminate(); pre.textContent = (txt + '\n(หยุด: รันนานเกิน 90 วินาที)').trim(); }, 90e3);
  w.onmessage = e => { const d = e.data;
    if (d.status && !txt) pre.textContent = d.status;
    if (d.out != null || d.err) { txt += (d.out ?? d.err) + '\n'; pre.textContent = txt.slice(-20000); pre.classList.toggle('muted', false); }
    if (d.img && /^[A-Za-z0-9+/=]+$/.test(d.img)) out.insertAdjacentHTML('beforeend', `<img src="data:image/png;base64,${d.img}" alt="กราฟ">`);
    if (d.done) { clearTimeout(kill); if (!txt && !out.querySelector('img')) pre.textContent = 'รันเสร็จ (ไม่มีผลลัพธ์ ลองใส่ print())'; }
  };
  w.postMessage({ files: [...files, { path: '__main__.py', content: code }], main: '__main__.py' });
}
function chatInsSheet(id, cur) {
  sheet('คำสั่งเฉพาะแชตนี้', `<form class="sheet-form" id="cif"><p class="muted" style="margin:0">AI จะทำตามคำสั่งนี้ทุกข้อความในแชตนี้เท่านั้น (เว้นว่าง = ไม่มี)</p><textarea name="v" rows="5" maxlength="2000" placeholder="เช่น ตอบสั้นๆ เป็นข้อๆ และใช้ภาษาอังกฤษ">${esc(cur || '')}</textarea><button class="btn blue">บันทึก</button></form>`, (d, close) => {
    d.querySelector('#cif').onsubmit = async e => { e.preventDefault(); const v = new FormData(e.target).get('v'); try { await api('/chats/' + id, { method: 'PUT', body: { instructions: v } }); const c = chat.chats.find(x => x.id === id); if (c) c.instructions = v; close(); toast('บันทึกแล้ว', 'ok'); } catch (x) { toast(x.message, 'bad'); } };
  });
}
async function artsSheet() {
  if (UI1) return v1Lib('arts');
  const draw = async (d, q = '') => {
    const list = (await api('/artifacts').catch(() => [])).filter(a => !q || a.title.toLowerCase().includes(q.toLowerCase()));
    d.querySelector('#arl').innerHTML = list.map(a => `<div class="mem tm row" style="align-items:center"><button type="button" class="linkish" data-arto="${a.id}" style="flex:1;text-align:left;color:inherit"><b>${esc(a.title)}</b><br><small class="muted">v${a.ver} · ${when(a.updated_at)}${a.share_token ? ' · shared' : ''}</small></button>${a.chat_id ? `<a class="btn out sm" href="/chat?id=${a.chat_id}">Chat</a>` : ''}<button type="button" class="icon-btn sm ghost" data-ardel="${a.id}" aria-label="Delete">${ic('trash', 'sm')}</button></div>`).join('') || '<p class="muted">No artifacts yet · ask the AI for a calculator, a game or a dashboard</p>';
  };
  sheet('Artifacts', '<div class="sheet-form"><input id="arq" type="search" placeholder="Search artifacts" aria-label="Search artifacts"><div id="arl"><p class="muted">Loading…</p></div></div>', (d, close) => {
    draw(d); d.querySelector('#arq').oninput = e => draw(d, e.target.value);
    d.querySelector('#arl').onclick = async e => {
      const o = e.target.closest('[data-arto]'); if (o) { close(); return openArtifact(+o.dataset.arto); }
      const x = e.target.closest('[data-ardel]'); if (x && confirm('Delete this artifact? Its share link stops working too.')) { try { await api('/artifacts/' + x.dataset.ardel, { method: 'DELETE' }); toast('ลบแล้ว', 'ok'); draw(d); } catch (y) { toast(y.message, 'bad'); } }
    };
  });
}
async function bookmarksSheet() {
  if (UI1) return v1Lib('saved');
  const draw = async (d, q = '') => { const list = await api('/bookmarks' + (q ? '?q=' + encodeURIComponent(q) : '')).catch(() => []);
    d.querySelector('#bml').innerHTML = list.map(b => `<a class="mem tm" style="display:block;color:inherit" href="/chat?id=${b.chat_id}#m${b.id}"><small class="muted">${esc(b.title)} · ${when(b.created_at)}</small><br>${esc(b.content.replace(/[#*`>]/g, '').slice(0, 220))}</a>`).join('') || '<p class="muted">ยังไม่มีบุ๊กมาร์ก กดไอคอนดาวใต้คำตอบเพื่อเก็บไว้</p>'; };
  sheet('บุ๊กมาร์ก', '<div class="sheet-form"><input id="bmq" type="search" placeholder="ค้นหาในบุ๊กมาร์ก" aria-label="ค้นหาในบุ๊กมาร์ก"><div id="bml"><p class="muted">กำลังโหลด...</p></div></div>', d => { draw(d); let t; d.querySelector('#bmq').oninput = e => { clearTimeout(t); t = setTimeout(() => draw(d, e.target.value.trim()), 300); }; });
}
function openCanvas(code, self) { // self = แถบงานเปิดให้เอง ลูกค้าไม่ได้กด
  const cv = $('#canvas'); if (!cv) return showPreview(code);
  chat.cvCode = code; chat.art = null; chat.uf = null; cv.classList.remove('is-art', 'is-file'); if ($('#cv-s')) $('#cv-s').hidden = true; $('#cv-t').textContent = 'Canvas'; $('#cv-v').hidden = true; $('#cv-sh').hidden = true;
  const html = /^\s*<svg/i.test(code) ? `<!doctype html><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">${code}</body>` : code;
  cv.hidden = false; window.WP?.out('canvas', self);
  app.querySelectorAll('[data-cv]').forEach(x => x.classList.toggle('on', x.dataset.cv === 'prev'));
  $('#cv-f').hidden = false; $('#cv-c').hidden = true; $('#cv-stage').hidden = false; $('#cv-dev').hidden = false; $('#cv-cp').hidden = true; devWatch(); artMark();
  $('#cv-c code').innerHTML = hlCode(code, 'html');
  const f = $('#cv-f'), v = chat.cvSeq = (chat.cvSeq || 0) + 1; chat.cvOff?.(); chat.cvOff = null;
  if (window.DEMO) { f.srcdoc = html; return; }
  return kdShow(() => { if (v === chat.cvSeq) chat.cvOff = frameShow(f, html); });
}

// คำทักหน้าแชตว่าง: สุ่มทุกครั้งที่เปิด
const HELLO = ['วันนี้ให้ช่วยอะไรดี?', 'เริ่มจากเรื่องที่อยากทำได้เลย', 'ถามอะไรก็ได้', 'พร้อมช่วยแล้ว']; // เดิมเป็นอังกฤษล้วนบนเว็บภาษาไทย (English ยังแปลให้ผ่าน i18n-en.js)
// โมเดลสำรองเมื่อคำตอบแรกล้ม: ตัวที่ใช้ได้ในแพลน ไม่ใช่ตัวที่เพิ่งล้ม ถูกสุดก่อน (เดิมมีแค่ปุ่ม Try again: ผู้ใช้ใหม่ 13% ส่งข้อความแรกแล้วไม่ได้คำตอบเลย)
const altModel = (failedName, cur) => (me?.models || []).filter(x => !x.locked && x.id !== cur?.id && x.name !== failedName && !/image|video|tts|embed/i.test(x.name + ' ' + (x.provider || ''))).sort((a, b) => (a.multiplier ?? 1) - (b.multiplier ?? 1))[0] || null;
// ป้ายโมเดลบนแถบหัว: ชื่อ + สถานะจริงจากหน้าสถานะระบบ (โหลดทุก 5 นาที) · แตะ = เปิดหน้าเลือกโมเดล
let _stat = null, _statAt = 0;
function mpill(m) {
  const el = $('#mpill'); if (!el) return; if (!m || m.id === 'auto' || isImgMode()) { el.hidden = true; return; }
  const s = _stat?.models?.find(x => x.name === m.name), st = s?.routed || s?.state === 'down' ? 'bad' : s?.down ? 'warn' : '';
  el.hidden = !st; el.className = 'mpill ' + st; el.innerHTML = `<i></i>${s?.paused ? L4('หยุดพักชั่วคราว เป็นปัญหาฝั่งเรา', 'Paused for now. The problem is on our side.') : s?.part ? L4('ตอบได้บางคำขอ เป็นปัญหาฝั่งเรา', 'Some requests only. The problem is on our side.') : st === 'bad' ? 'โมเดลขัดข้อง ใช้ตัวสำรองชั่วคราว' : 'โมเดลไม่เสถียร'}`; // แสดงเฉพาะตอนโมเดลที่เลือกมีปัญหาจริง (ชื่อโมเดลอยู่ในช่องพิมพ์แล้ว)
  el.onclick = () => $('#mdl')?.click();
  if (Date.now() - _statAt > 300e3) { _statAt = Date.now(); api('/status').then(d => { _stat = d; mpill(curModel()); }).catch(() => {}); }
}
document.addEventListener('kyber:mst', () => { if ($('#eff')) modelUI(); });
document.addEventListener('click', e => document.querySelectorAll('details.amore[open]').forEach(d => { if (!d.contains(e.target) || e.target.closest('.amenu button')) d.open = false; })); // เมนู ⋯ ใต้คำตอบ: แตะข้างนอกหรือเลือกแล้ว = ปิด
document.addEventListener('toggle', e => { const d = e.target; if (d.classList?.contains('amore') && d.open) d.classList.toggle('dn', d.getBoundingClientRect().top < 300); }, true); // ใกล้ขอบบน = เปิดลงล่าง // สถิติโมเดลโหลดเสร็จ: วาดป้ายเตือนใหม่
// ---------- ที่ทำงานของ AI: เลือกได้ตอนเริ่ม session เท่านั้น (การ์ด 3 ใบเหนือช่องพิมพ์) · ส่งข้อความแรกแล้วล็อกเป็นป้ายบนแถบบน ----------
// Normal Chat · คอมของฉัน (แอป Desktop + โฟลเดอร์) · Kyber Cloud (เปิดงานบนคลาวด์ในหน้าเดียวกัน) · เปลี่ยน = เริ่ม session ใหม่ (พาบริบทไปได้)
const chatLocked = () => !!(chat.id || chat.msgs.length);
function chatEnvOf() {
  if (!PCD) return 'chat';
  if (!chat.id) return chat.startEnv || 'chat';
  let map = {}; try { map = JSON.parse(localStorage.getItem('chatEnv') || '{}') || {}; } catch { map = {}; }
  if (map[chat.id]) return map[chat.id] === 'pc' ? 'pc' : 'chat';
  if (chat.startEnv) { // แชตที่เพิ่งเริ่มใน session นี้: จำที่ทำงานไว้กับแชตนี้ (เก็บ 300 แชตล่าสุด)
    map[chat.id] = chat.startEnv; const ks = Object.keys(map); if (ks.length > 300) for (const k of ks.slice(0, ks.length - 300)) delete map[k];
    localStorage.setItem('chatEnv', JSON.stringify(map)); return chat.startEnv === 'pc' ? 'pc' : 'chat';
  }
  return localStorage.getItem('pc') !== '0' ? 'pc' : 'chat'; // แชตเก่าก่อนมีระบบนี้: ตามสวิตช์เดิม
}
function chatEnvDraw() {
  const pick = $('#envpick'), badge = $('#envb'); if (!pick || !badge) return;
  const cur = chatEnvOf(), locked = chatLocked() || chat.busy;
  badge.innerHTML = locked ? envBadgeHTML(cur, 'envbtn') : '';
  if (locked) $('#envbtn').onclick = () => envNewSheet(cur, ['chat', 'pc', 'cloud'], chatNewOn, cur === 'pc' && chat.pc ? `· โฟลเดอร์ <b>${esc(chat.pc.name || chat.pc.path)}</b>` : '');
  if (locked || chat.spaceId) { pick.innerHTML = ''; pick.hidden = true; return; }
  pick.hidden = false;
  pick.innerHTML = envCardsHTML(cur, ['chat', 'pc', 'cloud'], { pc: PCD ? (chat.pc ? { ok: true, text: 'โฟลเดอร์ ' + (chat.pc.name || chat.pc.path) } : { text: 'แตะเพื่อเลือกโฟลเดอร์' }) : null });
  bindEnvCards(pick, chatEnvPick);
}
// เลือกการ์ดตอนเริ่ม (ยังไม่ได้ส่งข้อความ)
async function chatEnvPick(k) {
  if (chatLocked()) return;
  if (k === 'cloud') { const t = $('#t')?.value.trim(); return switchMode('cowork', '/chat?mode=cowork' + (t ? '&text=' + encodeURIComponent(t.slice(0, 4000)) : '')); }
  if (k === 'pc') {
    if (!PCD) return;
    if (!chat.pc) { const l = await PCD.fs.link('chat').catch(x => { toast(x.message, 'bad'); return null; }); if (!l) return; chat.pc = l; if (PCD.agent && localStorage.getItem('pcAgent') === null) localStorage.setItem('pcAgent', '1'); toast(`AI ใช้โฟลเดอร์ ${l.name} ได้แล้ว`, 'ok'); }
    localStorage.setItem('pc', '1');
  }
  chat.startEnv = k === 'pc' ? 'pc' : 'chat'; localStorage.setItem('envLast', chat.startEnv);
  pcTools(); modelUI(); $('#t')?.focus();
}
// ป้ายที่ล็อก → เริ่ม session ใหม่บนที่ทำงานอื่น · carry = พาสรุปงานเดิมไปใส่ในช่องพิมพ์
async function chatNewOn(k, carry) {
  const text = carry ? carryText(chat.msgs) : '';
  if (k === 'cloud') return switchMode('cowork', '/chat?mode=cowork' + (text ? '&text=' + encodeURIComponent(text.slice(0, 4000)) : ''));
  if (curMode() !== 'chat') await switchMode('chat', '/chat');
  if (chatLocked() || chat.busy || chat.agentBusy) await openChat(null);
  await chatEnvPick(k);
  if (text) prefill('#t', text);
}
// แถบปุ่มใต้ช่องพิมพ์ล้น (ช่องแคบ ชื่อยาว ป้ายเยอะ): ย่อป้ายเป็นไอคอนทีละขั้นจนพอดี · กฎ .fit1-.fit3 อยู่ใน style.css
function crowFit() {
  const row = $('#f .crow'), fl = $('#flags'), md = $('#mdl'); if (!row || !fl || !md) return;
  row.classList.remove('fit1', 'fit2', 'fit3');
  for (const c of ['fit1', 'fit2', 'fit3']) { if (fl.scrollWidth <= fl.clientWidth + 1 && md.scrollWidth <= md.clientWidth + 1) break; row.classList.add(c); }
}
const swVis = () => { const sw = $('#pcsw'); if (sw) sw.hidden = !agentOn(); }; // ทีม AI: เฉพาะแอปคอม + ที่ทำงาน "คอมของฉัน" + โหมด Agent
function modelUI() {
  swVis();
  chatEnvDraw(); requestAnimationFrame(crowFit);
  const m = curModel();
  estSoon(); mpill(m); noticeDraw();
  const mw = $('#mwarn'); if (mw) mw.innerHTML = isImgMode() || chat.mk ? '' : modelWarnHTML(m, { harness: agentOn(), flagged: chat.agQ || [], sel: '#model' }); // Uncen กำลังปรับคุณภาพ · โหมด Agent + โมเดลไม่เหมาะ = เตือน
  if (!UI1) $('#mdl').innerHTML = mdlHTML(m);
  laneDraw();
  const efs = modelEfforts(m);
  $('#eff').hidden = !efs.length;
  $('#effort').value = effortFor(m, $('#effort').value);
  DOTS.mood($('.empty-pet'), '', $('#effort').value); effChip($('#eff'), $('#effort').value); if (UI1) { const f = V1.pickFace(m, $('#effort').value); $('#mdl').innerHTML = f.mdl; $('#eff').innerHTML = f.eff; V1.wake(.7); }
  const img = isImgMode(); $('#f').classList.toggle('mk', !!chat.mk); $('#t').placeholder = chat.mk ? chat.mk.hint() : img ? 'Describe the image you want · attach a picture as a reference' : 'พิมพ์คำถาม · พิมพ์ / เพื่อใช้ Skill';
  if (chat.mk) { $('#flags').innerHTML = chat.mk.html(); return; } // โหมดวิดีโอและรูป: ไม่เรียกโมเดลแชต ปุ่มอื่นจึงไม่เกี่ยว
  $('#flags').innerHTML = (typeof advBar === 'function' ? advBar($('#model').value === 'auto' ? { id: 'auto', name: '' } : m) : '') + chkBar($('#model').value === 'auto' ? { id: 'auto', name: '' } : m) + (img ? `<button type="button" class="flag on" data-flag="img" aria-label="ออกจากโหมดสร้างภาพ">${ic('palette', 'sm')}สร้างภาพ${ic('x', 'sm')}</button><button type="button" class="flag" data-flag="imgsize" aria-label="ขนาดภาพ">${ic('image', 'sm')}${IMG_SIZES[imgSize()][1]}</button>${mediaIn() ? `<button type="button" class="flag" data-flag="imgmore">${ic('layers', 'sm')}${L4('โมเดลรูปอื่น', 'More picture models')}</button>` : ''}<button type="button" class="flag" data-flag="enh">${ic('sparkles', 'sm')}ปรับ prompt</button><button type="button" class="flag ${localStorage.getItem('imgAuto') !== '0' ? 'on' : ''}" data-flag="enhauto" aria-pressed="${localStorage.getItem('imgAuto') !== '0'}">ปรับอัตโนมัติ: ${localStorage.getItem('imgAuto') !== '0' ? 'เปิด' : 'ปิด'}</button>` : '')
    + (!img && isTask() && /\bopus\b(?!.*\beco\b)/i.test(m?.name || '') ? `<button type="button" class="flag${localStorage.getItem('smart') === '1' ? ' on' : ''}" data-flag="smart" title="Opus วางแผนและตรวจ · ChatGPT 6.2 Sol ลงมือ · ประหยัดลิมิตมากในงานโค้ด/งานหลายขั้นตอน">${ic('sparkles', 'sm')}Smart ${localStorage.getItem('smart') === '1' ? 'เปิด' : 'ปิด'}</button>` : '')
    + (!img && !chat.project && me?.plan?.paid && localStorage.getItem('bon') === '1' ? `<button type="button" class="flag on" data-flag="bon" aria-label="ปิดโหมดเทพ">🔥 โหมดเทพ${ic('x', 'sm')}</button>` : '')
    + (localStorage.getItem('tutor') === '1' && !agentOn() ? `<button type="button" class="flag" data-flag="tut" aria-label="ปิดโหมดติวเตอร์">${ic('book', 'sm')}ติวเตอร์${ic('x', 'sm')}</button>` : '')
    + (localStorage.getItem('web') === '1' && site.search ? `<button type="button" class="flag" data-flag="web" aria-label="ปิดค้นเว็บ">${ic('globe', 'sm')}ค้นเว็บ${ic('x', 'sm')}</button>` : '')
    + (PCD && !pcOn() && !img ? `<button type="button" class="flag on" data-flag="pcset">${ic('folder', 'sm')}ให้ AI ทำงานในคอม: เลือกโฟลเดอร์</button>` : '') // ในแอป: ปุ่มเห็นชัด ไม่งั้นลูกค้าไม่รู้ว่าต้องเปิดเอง แล้ว AI ได้แค่บอกให้รันเอง
    + (pcOn() ? `<button type="button" class="flag" data-flag="pc" aria-label="โฟลเดอร์ที่ AI ใช้ · ตั้งค่า">${ic('folder', 'sm')}${esc(chat.pc.name)}</button>` : '')
    + (agentOn() ? `<button type="button" class="flag on" data-flag="pcag" aria-label="ปิดโหมด Agent">${ic('sparkles', 'sm')}Agent · ${esc(AG_MODES.find(x => x[0] === agMode())[2])}${ic('x', 'sm')}</button>` : pcOn() && PCD?.agent && !img ? `<button type="button" class="flag" data-flag="pcagon" aria-label="เปิดโหมด Agent">${ic('plus', 'sm')}เปิดโหมด Agent</button>` : '') // ปิดแล้วต้องเปิดคืนได้ในที่เดิม (ลูกค้ากด x แล้วหาทางเปิดไม่เจอ)
    + (chat.skills.length && _skillsCache ? chat.skills.map(id => { const sk = _skillsCache.find(x => x.id === id); return sk ? `<button type="button" class="flag" data-flag="sk" data-sid="${id}">${ic('sparkles', 'sm')}${esc(sk.name)}${ic('x', 'sm')}</button>` : ''; }).join('') : '')
    + (chat.mcps.length && _mcpCache ? chat.mcps.map(id => { const mc = _mcpCache.find(x => x.id === id); return mc ? `<button type="button" class="flag" data-flag="mc" data-mid="${id}">${ic('server', 'sm')}${esc(mc.name)}${ic('x', 'sm')}</button>` : ''; }).join('') : '');
  if (!m?.audio && chat.audio?.length) { chat.audio = []; drawThumbs(); showErr('โมเดลนี้ฟังเสียงไม่ได้ จึงเอาไฟล์เสียงออกแล้ว · เลือก Gemini'); }
  if (!m?.vision && m?.provider !== 'image' && chat.images.length) { chat.images = []; drawThumbs(); showErr('โมเดลนี้อ่านรูปไม่ได้ จึงเอารูปออกแล้ว'); } // โมเดลสร้างรูป: รูปที่แนบ = รูปอ้างอิง
}
// ปุ่ม +: แผ่นล่างแบบ "ทางลัดแถวบน + รายการไอคอนพร้อมคำอธิบาย" · ชื่อเป็นอังกฤษ คำอธิบายเป็นไทย
const toolRow = (v, icon, title, desc, on) => `<button type="button" class="trow ${on ? 'on' : ''}" data-v="${v}"><span class="tico">${ic(icon)}</span><span class="tbody"><b>${title}</b><small>${desc}</small></span>${on ? `<i class="tchk">${ic('check')}</i>` : ''}</button>`;
// เมนู + เหลือเฉพาะของที่คนใช้ (7 ธ.ค. 2569 เจ้าของสั่ง): Skills / Prompt library / AI ประชุม / Export ย้ายไปแถบคำสั่ง Ctrl+K · ติวเตอร์ โหมดเทพ คุยด้วยเสียง ถูกตัดออก
const TOOL_ORDER = ['pc', 'mcp', 'img', 'ups', 'web', 'rsch']; // MCP อยู่บน: ลูกค้าหาไม่เจอตอนอยู่ใต้ "เพิ่มเติม"
try { localStorage.removeItem('tutor'); localStorage.removeItem('bon'); } catch { /* โหมดส่วนตัว */ } // โหมดที่ตัดออก: คนที่เคยเปิดค้างไว้ต้องไม่ติดอยู่ในโหมดนั้น
function skillsOpen() { return skillsSheet(chat.skills, ids => { chat.skills = ids; localStorage.setItem('skills', JSON.stringify(ids)); modelUI(); }); }
function promptsOpen() { return promptLibSheet(p => { const t = $('#t'); t.value = p + t.value; t.oninput(); t.focus(); }); }
const toolUse = () => { try { return JSON.parse(localStorage.getItem('toolUse') || '{}'); } catch { return {}; } };
const toolUsed = v => { try { const u = toolUse(); u[v] = (u[v] || 0) + 1; localStorage.setItem('toolUse', JSON.stringify(u)); } catch { /* ไม่มีที่เก็บ */ } };
function toolRows(web) {
  const defs = {
    pc: PCD && ['folder', 'ใช้คอมเครื่องนี้', chat.pc ? `${pcOn() ? 'เปิดอยู่' : 'ปิดอยู่'} · โฟลเดอร์ ${esc(chat.pc.name)}` : 'AI อ่าน/เขียนไฟล์ รันคำสั่ง และใช้ MCP (เช่น Blender) ในเครื่องนี้', pcOn()],
    img: (me.models.some(m => m.provider === 'image') || site.image) && ['palette', 'สร้างภาพ', me.models.some(m => m.provider === 'image') ? 'สลับเป็นโมเดลสร้างภาพ พิมพ์สิ่งที่อยากได้ AI ช่วยปรับ prompt ให้' : 'พิมพ์สิ่งที่อยากได้ แล้วให้ AI วาดให้', isImgMode()],
    web: site.search && ['globe', 'Web search', 'หาข้อมูลล่าสุดพร้อมแหล่งอ้างอิง', web],
    voice: (window.SpeechRecognition || window.webkitSpeechRecognition) && !chat.project && !agentOn() && ['mic', 'คุยด้วยเสียง' + newPill('voice'), 'พูดคุยกับ AI ต่อเนื่องเหมือนโทร: พูด ฟังคำตอบ แล้วพูดต่อ', chat.voice],
    tut: !chat.project && ['book', 'โหมดติวเตอร์' + newPill('tut'), 'AI สอนทีละขั้น ให้ลองคิดเองก่อน ไม่เฉลยทันที', localStorage.getItem('tutor') === '1'],
    bon: me.plan?.paid && !chat.project && ['sparkles', '🔥 โหมดเทพ', 'หลายโมเดลตอบพร้อมกัน แล้วรวมเป็นคำตอบที่ดีที่สุด (กินลิมิตตามจริงทุกตัว)', localStorage.getItem('bon') === '1'],
    rsch: site.search && ['search', 'Deep research' + newPill('rsch'), 'ทีม AI ค้นเว็บหลายหัวข้อพร้อมกัน แล้วเขียนรายงานพร้อมอ้างอิง (ปิดแอปได้)'],
    ups: ['image', 'ขยายภาพให้คม' + newPill('ups'), 'ขยาย 2x/4x หรือกำหนดขนาด เช่น 1500×1000 ข้อความในภาพไม่เพี้ยน (ไม่ใช้ AI วาดใหม่)'],
    meet: ['mic', 'AI ประชุม', 'อัดเสียงหรืออัปไฟล์ประชุม ได้บทถอดความแยกคนพูด สรุป และงานที่ต้องทำ'],
    prm: ['book', 'Prompt library', 'คำสั่งสำเร็จรูป เลือกแล้วใช้ได้เลย'],
    skl: ['sparkles', 'Skills', 'สอนวิธีทำงานให้ AI · เปิดปิดหรือสร้างเอง'],
    mcp: ['layers', 'Connectors', PCD ? 'Google, Notion, GitHub ฯลฯ + ปลั๊กอินและ MCP ในเครื่อง · เปิด/ปิดในแชตนี้' : 'Google, Notion, GitHub ฯลฯ ที่เชื่อมไว้ · เปิด/ปิดในแชตนี้', mcpOff().length > 0],
    exp: ['download', 'Export chat', 'บันทึกเป็น Markdown หรือ PDF'],
  }, use = toolUse();
  const avail = TOOL_ORDER.filter(v => defs[v]), mine = avail.filter(v => use[v] >= 3).sort((a, b) => use[b] - use[a]).slice(0, 3);
  const list = [...mine, ...avail.filter(v => !mine.includes(v))], row = v => toolRow(v, ...defs[v]);
  return list.slice(0, 6).map(row).join('') + (list.length > 6 ? `<div class="tsub">เพิ่มเติม</div>${list.slice(6).map(row).join('')}` : '');
}
// หน้าตา V1: รายการเดียวกับแผ่น "Add" แต่เป็นเมนูไอคอนกับชื่อ (v1.js tray) · [ค่า, ไอคอน, ชื่อ, เปิดอยู่ไหม]
window.chatTools = () => ({
  files: [['camera', 'camera', L4('กล้อง', 'Camera')], ['photos', 'image', L4('รูปภาพ', 'Photos')], ['file', 'clip', L4('เพิ่มรูปหรือไฟล์', 'Add photos or files')]],
  tools: [site.search && ['web', 'globe', L4('ค้นเว็บ', 'Web search'), localStorage.getItem('web') === '1'], site.search && ['rsch', 'deep', 'Deep research'], (me.models.some(m => m.provider === 'image') || site.image || mediaIn()) && ['img', 'brush', L4('สร้างภาพ', 'Create image'), chat.mk ? chat.mk.kind === 'image' : isImgMode()], mediaIn() && ['vid', 'play', L4('สร้างวิดีโอ', 'Create video'), chat.mk?.kind === 'video'], PCD && ['pc', 'laptop', L4('ใช้คอมเครื่องนี้', 'Use this computer'), pcOn()], ['mcp', 'plug', 'Connectors']].filter(Boolean),
  more: [['ups', 'expand', L4('ขยายภาพให้คม', 'Upscale image')], ['skl', 'sparkles', 'Skills'], ['prm', 'book', 'Prompt library'], ['meet', 'mic', L4('AI ประชุม', 'Meeting notes')], ...(chat.id ? [['exp', 'download', L4('ส่งออกแชต', 'Export chat')]] : [])],
  act: v => { toolUsed(v); toolAct(v); },
});
const filePick = (accept, capture) => { const i = $('#file'); i.accept = accept; if (capture) i.setAttribute('capture', capture); else i.removeAttribute('capture'); i.click(); setTimeout(() => { i.accept = ''; i.removeAttribute('capture'); }, 1000); }; // ใช้ช่องไฟล์เดียวกัน เปลี่ยนแค่ชนิดที่เลือกได้
const toolAct = v => ({ photos: () => filePick('image/*'), camera: () => filePick('image/*', 'environment'), file: () => filePick(''), pc: pcSheet, rsch: () => { seen('rsch'); researchSheet(); }, ups: () => { seen('ups'); upscaleSheet(); }, meet: () => go('/meetings?rec=1'), img: () => chat.mk?.kind === 'image' ? exitMedia() : isImgMode() && !chat.mk ? exitImageMode() : mediaIn() && !me.models.some(m => m.provider === 'image') ? enterMedia('image') : enterImageMode(), vid: () => chat.mk?.kind === 'video' ? exitMedia() : enterMedia('video'), web: toggleWeb, voice: () => { seen('voice'); toggleVoice(); }, tut: () => { seen('tut'); toggleTutor(); }, bon: () => { localStorage.setItem('bon', localStorage.getItem('bon') === '1' ? '0' : '1'); modelUI(); }, mcp: () => connInChat(), skl: skillsOpen, prm: promptsOpen, exp: exportMenu })[v]?.();
// แชตใหม่: ทำงานที่ไหน และเก็บไว้ใน Workspace ไหน (แทนการ์ดที่ทำงานของชุดเดิม)
function whereHTML() {
  const cur = chatEnvOf(), e = ENVS[cur] || ENVS.chat, name = cur === 'pc' && chat.pc ? chat.pc.name || chat.pc.path : e[1];
  return `<div class="v-where"><button type="button" class="v-pickl" data-wenv aria-haspopup="menu">${ic(e[0], 'sm')}<span>${L4('ทำงานใน', 'Working in')} <b>${esc(name)}</b></span>${ic('down', 'sm')}</button><button type="button" class="v-pickl" data-wspace aria-haspopup="menu">${ic('folder', 'sm')}<span>${chat.spaceId ? `${L4('เก็บใน', 'Saved in')} <b>${esc(chat.spaceName)}</b>` : L4('ยังไม่อยู่ใน Workspace', 'No workspace')}</span>${ic('down', 'sm')}</button></div>`;
}
document.addEventListener('click', e => {
  const w = e.target.closest?.('[data-wenv],[data-wspace]'); if (!w || !UI1) return; e.stopPropagation();
  if ('wenv' in w.dataset) { const cur = chatEnvOf(), ks = ['chat', ...(PCD ? ['pc'] : []), ...(typeof cloudOk !== 'function' || cloudOk() ? ['cloud'] : [])]; return V1.menu(w, ks.map(k => [k, ENVS[k][0], ENVS[k][1], ENVS[k][3], k === cur ? ic('check', 'sm') : '']), (k, a) => { a.close(); Promise.resolve(chatEnvPick(k)).then(() => { if (curMode() === 'chat' && !chat.msgs.length) renderAll(); }); }, { w: 320, align: 'center', label: L4('ทำงานใน', 'Working in') }); }
  V1.menu(w, [['', 'x', L4('ไม่ใช้ Workspace', 'No workspace'), '', chat.spaceId ? '' : ic('check', 'sm')], ...(chat.folders || []).map(f => [f.id, 'folder', esc(f.name), '', f.id === chat.spaceId ? ic('check', 'sm') : '']), '-', ['all', 'layers', L4('จัดการ Workspace', 'Manage workspaces')]], (v, a) => { a.close(); if (v === 'all') return spacesSheet(); if ((+v || null) === chat.spaceId) return; const t = $('#t')?.value; Promise.resolve(openChat(null, +v || null)).then(() => { if (t && $('#t')) prefill('#t', t); }); }, { w: 280, align: 'center', label: 'Workspace' });
});
// โหมดสร้างภาพ = เลือกโมเดลสร้างภาพในช่องพิมพ์ (จำโมเดลเดิมไว้ กด × แล้วกลับ) · ✨ ให้ AI ช่วยปรับ prompt · ปรับอัตโนมัติก่อนส่ง (ปิดได้)
const imgModel = () => me.models.find(m => m.provider === 'image' && !m.locked);
const isImgMode = () => curModel()?.provider === 'image';
// โหมดวิดีโอและรูป: สั่งโมเดลของหน้า /studio จากช่องพิมพ์นี้ได้เลย (studio.js STUDIO.chat) · ผลงานขึ้นในแชตนี้
let mkLoad = null; const mkNeed = () => typeof STUDIO !== 'undefined' ? Promise.resolve() : mkLoad ||= new Promise(r => { const s = document.createElement('script'); s.src = '/studio.js'; s.onload = r; s.onerror = () => { mkLoad = null; r(); }; document.head.appendChild(s); });
async function enterMedia(kind = 'video', v = null, ref = false) {
  if (!mediaIn()) return go('/studio'); await mkNeed(); if (typeof STUDIO === 'undefined') return toast(L4('โหลดไม่สำเร็จ ลองอีกครั้ง', 'Couldn’t load it. Try again.'), 'bad');
  return STUDIO.chat(kind, v, ref);
}
function exitMedia() { chat.mk = null; modelUI(); drawThumbs(); $('#t')?.focus(); }
function enterImageMode() {
  chat.mk = null;
  const im = imgModel(), locked = !im && me.models.find(m => m.provider === 'image');
  if (locked) { toast(`${locked.name} ต้องเติมเครดิต (ขั้นต่ำ ฿1) แล้วจ่ายตามที่ใช้จริง`); return go('/plans?topup=1'); } // มีโมเดลสร้างภาพแต่ล็อก: พาไปเติมเงิน ไม่ใช้ทางสำรองที่ไม่ได้สลับโมเดล
  if (!im) return genImage();
  if (!isImgMode()) localStorage.setItem('modelBeforeImg', $('#model').value);
  $('#model').value = im.id; localStorage.setItem('model', im.id); modelUI(); $('#t').focus();
  toast('โหมดสร้างภาพ: พิมพ์สิ่งที่อยากได้แล้วกดส่ง', 'ok');
}
function exitImageMode() {
  const prev = localStorage.getItem('modelBeforeImg'), sel = $('#model'), ok = [...sel.options].some(o => o.value === prev && !me.models.find(m => String(m.id) === prev && m.provider === 'image'));
  sel.value = ok ? prev : [...sel.options].find(o => !me.models.find(m => String(m.id) === o.value && m.provider === 'image'))?.value || sel.value;
  localStorage.setItem('model', sel.value); modelUI();
}
async function enhancePrompt(auto) { // ให้ AI ช่วยเขียน prompt (รูปที่แนบใช้เป็นแรงบันดาลใจ แล้วเอาออก เพราะโมเดลสร้างภาพไม่ได้ใช้รูป)
  const t = $('#t'), text = t.value.trim(), images = chat.images;
  if (!text && !images.length) { if (!auto) toast('พิมพ์ว่าอยากได้ภาพแบบไหนก่อน', 'bad'); return false; }
  const ac = chat.enhancing = new AbortController(), t0 = Date.now();
  const tick = () => { const b = $('[data-flag="enh"]'); if (b) { b.disabled = true; b.innerHTML = ic('sparkles', 'sm') + `AI กำลังปรับ prompt ${Math.round((Date.now() - t0) / 1e3)}s`; } };
  tick(); const iv = setInterval(tick, 1e3);
  if (auto) toast('AI กำลังปรับ prompt ก่อนสร้างภาพ · กดปุ่มหยุดเพื่อยกเลิก');
  try {
    const r = await api('/image/prompt', { method: 'POST', body: { text, images }, signal: ac.signal });
    t.value = r.prompt; chat.enhanced = r.prompt; t.oninput?.(); chat.images = []; drawThumbs();
    if (!auto) toast(`${r.model} ปรับ prompt แล้ว แก้ได้ก่อนกดส่ง`, 'ok'); return true;
  } catch (x) { if (x.name === 'AbortError') toast('ยกเลิกการปรับ prompt แล้ว · ข้อความเดิมยังอยู่'); else if (x instanceof TypeError) return 'net'; else showErr(x.message); return false; }
  finally { clearInterval(iv); chat.enhancing = null; modelUI(); }
}
function toolSheet() {
  const web = localStorage.getItem('web') === '1', vision = curModel()?.vision;
  k4Pop($('#plus'));
  sheet('Add', `<div class="tquick">
      <button type="button" class="tq" data-v="photos">${ic('image')}<span>Photos</span></button>
      <button type="button" class="tq" data-v="camera">${ic('camera')}<span>Camera</span></button>
      <button type="button" class="tq" data-v="file">${ic('clip')}<span>Files</span></button>
    </div>
    ${vision ? '' : '<p class="tnote">โมเดลที่เลือกอ่านรูปไม่ได้ · เลือกโมเดลที่มีไอคอนตา (เช่น Claude) ถ้าจะส่งรูป</p>'}
    <div class="tsub k4-tl">Tools</div><div class="tlist">${toolRows(web)}</div>`,
    (d, close) => d.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
      close(); toolUsed(b.dataset.v); toolAct(b.dataset.v);
    }));
}
// Deep research เบื้องหลัง: สั่งแล้วปิดแอปได้ ผลขึ้นเป็นแชตใหม่ + อีเมล
async function researchSheet() {
  if (!me.plan.paid) return toast('Deep research ใช้ได้กับแพลนที่ชำระเงิน', 'bad');
  const L = { queued: 'รอคิว', running: 'กำลังค้นและเขียน', stopping: 'กำลังหยุด', done: 'เสร็จแล้ว', stopped: 'หยุดแล้ว', limit: 'หยุดเพราะลิมิต', failed: 'ไม่สำเร็จ' };
  const jobs = await api('/agent?research=1').catch(() => []), busy = jobs.find(j => ['queued', 'running', 'stopping'].includes(j.status)), m = curModel();
  sheet('Deep research', `<div class="sheet-form">${busy ? `<p class="sheet-msg"><b>${L[busy.status]}</b><br><small class="muted">${esc(busy.prompt.slice(0, 140))}</small></p><button type="button" class="btn red sm" id="rsx">หยุด</button>`
    : `<textarea id="rsp" rows="4" maxlength="4000" placeholder="อยากรู้เรื่องอะไร เช่น เปรียบเทียบรถยนต์ไฟฟ้าราคาไม่เกิน 1 ล้านในไทยปีนี้">${esc($('#t')?.value || '')}</textarea><button type="button" class="btn blue" id="rsgo">เริ่มค้นคว้า</button><p class="muted" style="margin:0;font-size:12.5px">หัวหน้า: ${esc(m?.name || 'โมเดลที่เลือก')} แบ่งหัวข้อและเขียนรายงาน · ลูกทีม DeepSeek 4.1 Flash สรุปแต่ละหัวข้อพร้อมกัน · ใช้ลิมิตตามจริง</p>`}
    ${jobs.filter(j => j !== busy).slice(0, 5).map(j => `<div class="mem tm" style="display:block"><b>${L[j.status] || j.status}</b> · ${when(j.created_at)}<br><small class="muted">${esc(j.prompt.slice(0, 100))}</small>${j.chat_id ? ` <a href="/chat?id=${j.chat_id}" data-chat="${j.chat_id}">เปิดรายงาน</a>` : ''}</div>`).join('')}</div>`, (d, close) => {
    d.querySelector('#rsgo')?.addEventListener('click', async e => {
      const typed = d.querySelector('#rsp').value.trim(); if (typed.length < 10) return toast('อธิบายสิ่งที่อยากรู้ให้ละเอียดขึ้นอีกหน่อย', 'bad');
      const model_id = m?.id === 'auto' ? 'auto' : +(m?.id || startModel()?.id); e.target.disabled = true;
      const prompt = (await clarifyRun(d.querySelector('.sheet-form'), 'research', typed))?.slice(0, 4000); if (prompt == null) { e.target.disabled = false; return; }
      try { await api('/agent', { method: 'POST', body: { model_id, prompt, research: true, effort: $('#effort')?.value || '' } }); close(); toast('เริ่มค้นคว้าแล้ว ปิดแอปได้ รายงานจะขึ้นเป็นแชตใหม่และส่งอีเมล', 'ok'); } catch (x) { toast(x.message, 'bad'); e.target.disabled = false; }
    });
    d.querySelector('#rsx')?.addEventListener('click', async () => { await api(`/agent/${busy.id}/stop`, { method: 'POST' }).catch(() => {}); close(); toast('สั่งหยุดแล้ว'); });
    d.querySelectorAll('a[data-chat]').forEach(a => a.onclick = e => { e.preventDefault(); close(); openChat(+a.dataset.chat); });
  });
}
// ประมาณลิมิตที่ข้อความนี้จะใช้ (ก่อนกดส่ง) + แนะนำโมเดลที่ถูกกว่าในแพลน
function estSoon() {
  clearTimeout(chat.estT); chat.estT = setTimeout(async () => {
    const el = $('#est'), m = curModel(), t = $('#t'); if (!el || !m || !t?.value.trim() || isImgMode() || chat.mk) { if (el) el.hidden = true; return; }
    const chars = t.value.length + (chat.files || []).reduce((a, f) => a + (f.text?.length || 0), 0);
    const r = await api(`/estimate?model_id=${laneId(m)}&chat_id=${chat.id || ''}&chars=${chars}&smart=${localStorage.getItem('smart') === '1' ? 1 : 0}`).catch(() => null);
    if (!r || r.pct == null) { el.hidden = true; return; }
    el.hidden = false; el.className = 'est' + (r.pct >= 2 ? ' hi' : '');
    el.innerHTML = `Estimated cost · ~${num(Math.ceil(chars / 3.5))} tokens · ${r.pct < 0.1 ? 'under 0.1' : '~' + r.pct}% of monthly limit` + (r.alt ? ` · <button type="button" class="link" data-alt="${r.alt.id}">Use ${esc(r.alt.name)} ~${r.alt.pct < 0.1 ? '<0.1' : r.alt.pct}%</button>` : '');
    el.querySelector('[data-alt]')?.addEventListener('click', b => { const id = +b.currentTarget.dataset.alt; $('#model').value = id; localStorage.setItem('model', id); modelUI(); estSoon(); });
  }, 700);
}

// ขยายภาพให้คม (ทำในเบราว์เซอร์ ไม่อัปโหลด ไม่ใช้ AI วาดใหม่): ขยายทีละ 2 เท่าด้วยการประมาณค่าคุณภาพสูง แล้วเพิ่มความคม (unsharp mask) · ข้อความ/รายละเอียดเดิมไม่ถูกแต่งเติม
async function upscaleImage(file, { mode = '2', w = 0, h = 0, sharp = 0.6, to = null } = {}) { // to = [w,h] ขนาดปลายทางแน่นอน (ใช้หลัง AI)
  const bmp = await createImageBitmap(file), sw = bmp.width, sh = bmp.height;
  let tw, th;
  if (to) { [tw, th] = to; }
  else if (mode === 'size' && w > 0 && h > 0) { const k = Math.min(w / sw, h / sh); tw = Math.round(sw * k); th = Math.round(sh * k); } // พอดีกรอบ คงสัดส่วนเดิม
  else { const k = +mode || 2; tw = sw * k; th = sh * k; }
  const MAX = 6000; if (Math.max(tw, th) > MAX) { const k = MAX / Math.max(tw, th); tw = Math.round(tw * k); th = Math.round(th * k); }
  let cur = document.createElement('canvas'); cur.width = sw; cur.height = sh; cur.getContext('2d').drawImage(bmp, 0, 0);
  while (cur.width * 2 <= tw && cur.height * 2 <= th) { // ขยายทีละ 2 เท่า (คมกว่าขยายทีเดียว)
    const n = document.createElement('canvas'); n.width = cur.width * 2; n.height = cur.height * 2; const c = n.getContext('2d'); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(cur, 0, 0, n.width, n.height); cur = n;
  }
  const out = document.createElement('canvas'); out.width = tw; out.height = th; const o = out.getContext('2d', { willReadFrequently: true }); o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(cur, 0, 0, tw, th);
  if (sharp > 0) { // unsharp mask 3x3: เพิ่มความคมขอบตัวอักษร
    const id = o.getImageData(0, 0, tw, th), d = id.data, src = new Uint8ClampedArray(d), W = tw * 4;
    for (let y = 1; y < th - 1; y++) for (let x = 1; x < tw - 1; x++) { const i = y * W + x * 4; for (let c = 0; c < 3; c++) { const v = src[i + c], blur = (src[i - 4 + c] + src[i + 4 + c] + src[i - W + c] + src[i + W + c] + v * 4) / 8; d[i + c] = v + (v - blur) * sharp * 2; } }
    o.putImageData(id, 0, 0);
  }
  return { blob: await new Promise(r => out.toBlob(r, 'image/png')), w: tw, h: th, sw, sh };
}
// AI upscale: ให้โมเดลสร้างรูป (images/edits) วาดภาพเดิมใหม่ให้คมและกู้รายละเอียด แล้วย่อ/ขยายกลับเป็นสัดส่วนและขนาดเดิมที่ต้องการ · หักลิมิตเท่าสร้างรูป 1 รูป
const AI_UP_PROMPT = 'Restore and upscale this exact image. Output the SAME image at higher quality: remove blur, noise and JPEG artifacts, sharpen edges, recover fine detail. Keep everything identical: same composition, framing, colors, people, faces, objects, background, and every letter, number and symbol of all text exactly as written (do not translate, retype, invent or change any text). Do not add, remove or move anything.';
async function aiUpscale(file, target) {
  const bmp = await createImageBitmap(file), r = bmp.width / bmp.height, size = r > 1.2 ? '1536x1024' : r < 0.83 ? '1024x1536' : '1024x1024';
  const k = Math.min(1, 1536 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const res = await api('/image', { method: 'POST', body: { prompt: AI_UP_PROMPT, images: [c.toDataURL('image/png')], size, inline: true } });
  const blob = await (await fetch(res.src)).blob();
  const [tw, th] = target || [bmp.width * 2, bmp.height * 2];
  return { ...(await upscaleImage(blob, { to: [tw, th], sharp: 0.3 })), sw: bmp.width, sh: bmp.height, usage: res.usage };
}
function upscaleSheet() {
  sheet('ขยายภาพให้คม', `<div class="sheet-form">
    <p class="muted" style="font-size:13px;margin:0">ทำในเครื่องของคุณ ไม่อัปโหลดภาพ ไม่ใช้ AI วาดใหม่ ข้อความและรายละเอียดเดิมจึงไม่เพี้ยน · ไม่หักลิมิต</p>
    <input type="file" id="upf" accept="image/*">
    <div class="seg" id="upk" role="group" style="margin:4px 0"><button type="button" data-k="plain" class="on">รักษาเดิม 100%</button><button type="button" data-k="ai">AI กู้รายละเอียด</button></div>
    <p class="muted" id="upkn" style="font-size:12.5px;margin:0">ไม่ใช้ AI: ข้อความและรายละเอียดเหมือนเดิมทุกจุด ไม่หักลิมิต · เหมาะกับภาพที่ชัดอยู่แล้วแต่อยากได้ไฟล์ใหญ่ขึ้น</p>
    <div class="seg" id="upm" role="group" style="margin:4px 0"><button type="button" data-m="2" class="on">2x</button><button type="button" data-m="3">3x</button><button type="button" data-m="4">4x</button><button type="button" data-m="size">กำหนดขนาด</button></div>
    <div id="upsz" hidden class="row" style="gap:6px"><input id="upw" type="number" min="16" max="6000" value="1500" style="width:110px"> × <input id="uph" type="number" min="16" max="6000" value="1000" style="width:110px"> <small class="muted">คงสัดส่วนเดิม</small></div>
    <label>ความคม <input id="ups" type="range" min="0" max="1.5" step="0.1" value="0.6"></label>
    <button class="btn blue" id="upgo" type="button">ขยายภาพ</button><div id="upout"></div></div>`, d => {
    let mode = '2', kind = 'plain';
    d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { kind = b.dataset.k; d.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); d.querySelector('#upkn').textContent = kind === 'ai' ? 'AI วาดภาพเดิมใหม่ให้คมขึ้นและกู้รายละเอียดที่เบลอ · ตัวหนังสือเล็กหรือเลขอาจเพี้ยนได้ ตรวจก่อนใช้ทุกครั้ง · ใช้ลิมิตเท่าสร้างภาพ 1 รูป (ชั่วโมงละไม่เกิน 10 รูป)' : 'ไม่ใช้ AI: ข้อความและรายละเอียดเหมือนเดิมทุกจุด ไม่หักลิมิต · เหมาะกับภาพที่ชัดอยู่แล้วแต่อยากได้ไฟล์ใหญ่ขึ้น'; });
    d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; d.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); d.querySelector('#upsz').hidden = mode !== 'size'; });
    d.querySelector('#upgo').onclick = async e => {
      const f = d.querySelector('#upf').files[0]; if (!f) return toast('เลือกรูปก่อน', 'bad');
      e.target.disabled = true; e.target.textContent = 'กำลังขยาย…';
      try {
        const opt = { mode, w: +d.querySelector('#upw').value, h: +d.querySelector('#uph').value, sharp: +d.querySelector('#ups').value };
        let r;
        if (kind === 'ai') { // ขนาดปลายทางคิดแบบเดียวกับโหมดรักษาเดิม (คงสัดส่วนภาพต้นฉบับ)
          const b0 = await createImageBitmap(f), kk = mode === 'size' ? Math.min(opt.w / b0.width, opt.h / b0.height) : +mode || 2, M = Math.min(1, 6000 / Math.max(b0.width * kk, b0.height * kk));
          r = await aiUpscale(f, [Math.round(b0.width * kk * M), Math.round(b0.height * kk * M)]);
        } else r = await upscaleImage(f, opt);
        const url = URL.createObjectURL(r.blob), name = f.name.replace(/\.[^.]+$/, '') + `-${kind === 'ai' ? 'ai-' : ''}${r.w}x${r.h}.png`, orig = URL.createObjectURL(f);
        d.querySelector('#upout').innerHTML = `<p class="muted" style="font-size:13px">${r.sw}×${r.sh} → <b>${r.w}×${r.h}</b> px · ${(r.blob.size / 1e6).toFixed(1)} MB${kind === 'ai' ? ' · AI · <b>ตรวจตัวหนังสือ/ตัวเลขเทียบต้นฉบับก่อนใช้</b>' : ''}</p>${kind === 'ai' ? `<div class="up-cmp"><figure><img src="${orig}"><figcaption>ต้นฉบับ</figcaption></figure><figure><img src="${url}"><figcaption>AI</figcaption></figure></div>` : `<img src="${url}" style="max-width:100%;border-radius:10px">`}<a class="btn" href="${url}" download="${esc(name)}" style="margin-top:8px">${ic('download', 'sm')} ดาวน์โหลด PNG</a>`;
      } catch (x) { toast('ขยายภาพไม่สำเร็จ: ' + x.message, 'bad'); }
      e.target.disabled = false; e.target.textContent = 'ขยายภาพ';
    };
  });
}
// โหมดเสียงแบบโทรคุย: ฟัง → ส่ง → พูดคำตอบทีละช่วงระหว่างที่ AI ยังเขียน → ฟังต่อ · แตะปุ่มกลางเพื่อพูดแทรก
function vstate(s) {
  const el = $('#vcall'); if (!el) return; chat.vst = s;
  el.querySelector('.vc-s').textContent = { listen: 'กำลังฟัง… พูดได้เลย', think: 'กำลังคิด…', speak: 'กำลังพูด · แตะเพื่อพูดแทรก', idle: 'แตะเพื่อพูด' }[s] || '';
  el.dataset.s = s;
}
function voiceListen() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!chat.voice || !SR || chat.busy) return;
  try { chat.vrec?.abort(); } catch { /* ไม่ได้ฟังอยู่ */ }
  const rec = chat.vrec = new SR(); rec.lang = LOC; rec.interimResults = true; let fin = '';
  const t = $('#t'); rec.onresult = e => { fin = [...e.results].map(r => r[0].transcript).join(''); if (t) { t.value = fin; t.oninput(); } const h = $('#vcall .vc-h'); if (h) h.textContent = fin; };
  rec.onend = () => { if (!chat.voice || chat.vrec !== rec) return; if (fin.trim()) { vstate('think'); send(); } else if (document.visibilityState === 'visible') setTimeout(voiceListen, 400); else vstate('idle'); };
  rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { toggleVoice(); toast('ไม่ได้รับอนุญาตให้ใช้ไมโครโฟน', 'bad'); } };
  try { rec.start(); vstate('listen'); } catch { /* กำลังฟังอยู่แล้ว */ }
}
// พูดคำตอบทีละช่วง: ระหว่างสตรีมพูดเมื่อได้ข้อความยาวพอและตัดที่ช่องว่าง/ขึ้นบรรทัด (โค้ดไม่อ่าน) · done = พูดที่เหลือแล้วกลับไปฟัง
function voiceFeed(text, done) {
  if (!chat.voice) return;
  if (!('speechSynthesis' in window)) { if (done) voiceListen(); return; }
  let rest = text.slice(chat.vpos || 0);
  if (!done) {
    if (rest.includes('```') || rest.length < 80) return;
    const cut = Math.max(rest.lastIndexOf('\n'), rest.lastIndexOf(' ')); if (cut < 40) return;
    rest = rest.slice(0, cut);
  }
  chat.vpos = (chat.vpos || 0) + rest.length;
  const say = hideMarks(rest, true).replace(/```[\s\S]*?(```|$)/g, ' (มีโค้ดในคำตอบ) ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/[#*_`>|⁣]/g, '').trim();
  if (say) {
    const ut = new SpeechSynthesisUtterance(say.slice(0, 1500)); ut.lang = /[฀-๿]/.test(say) ? 'th-TH' : 'en-US';
    chat.vpend = (chat.vpend || 0) + 1; vstate('speak');
    ut.onend = ut.onerror = () => { chat.vpend = Math.max(0, chat.vpend - 1); if (!chat.vpend && chat.vdone && chat.voice) voiceListen(); };
    speechSynthesis.speak(ut);
  }
  if (done) { chat.vdone = true; if (!chat.vpend) voiceListen(); }
}
function voiceReset() { chat.vpos = 0; chat.vpend = 0; chat.vdone = false; try { speechSynthesis?.cancel(); } catch { /* ไม่มี */ } }
function toggleVoice() {
  if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) return toast('เบราว์เซอร์นี้ไม่รองรับโหมดเสียง ลอง Chrome หรือ Safari', 'bad');
  chat.voice = !chat.voice;
  $('#vcall')?.remove();
  if (chat.voice) {
    document.body.insertAdjacentHTML('beforeend', `<div id="vcall" class="vcall" role="dialog" aria-label="โหมดเสียง"><div class="vc-s" aria-live="polite"></div><button type="button" class="vc-orb" aria-label="พูด / พูดแทรก">${ic('mic')}</button><div class="vc-h"></div><button type="button" class="btn out vc-x">${ic('x', 'sm')} วางสาย</button></div>`);
    const el = $('#vcall');
    el.querySelector('.vc-orb').onclick = () => { if (chat.busy) { stopRun(); } voiceReset(); voiceListen(); };
    el.querySelector('.vc-x').onclick = () => toggleVoice();
    voiceReset(); voiceListen();
  } else { try { chat.vrec?.abort(); } catch { /* ไม่ได้ฟังอยู่ */ } chat.vrec = null; voiceReset(); toast('ปิดโหมดเสียงแล้ว'); }
  modelUI();
}
function toggleTutor() { localStorage.setItem('tutor', localStorage.getItem('tutor') === '1' ? '0' : '1'); modelUI(); }
function toggleWeb() { localStorage.setItem('web', localStorage.getItem('web') === '1' ? '0' : '1'); modelUI(); }
// เก็บถาวร + ถังขยะ: กู้คืนได้ · ถังขยะลบถาวรเองหลัง 30 วัน
async function binSheet() {
  const [arc, tr] = await Promise.all([api('/chats/archived').catch(() => []), api('/chats/trash').catch(() => [])]);
  const row = (c, trash) => `<div class="mem tm"><span>${esc(c.title)}${trash ? ` <small class="muted">เหลือ ${Math.max(1, 30 - Math.floor((Date.now() - c.deleted_at) / 864e5))} วัน</small>` : ''}</span><span><button type="button" class="btn out sm" data-rs="${c.id}">กู้คืน</button>${trash ? `<button type="button" class="icon-btn sm ghost" data-pd="${c.id}" aria-label="ลบถาวร">${ic('x')}</button>` : ''}</span></div>`;
  sheet('เก็บถาวร / ถังขยะ', `<div class="sheet-form"><b>เก็บถาวร (${arc.length})</b>${arc.map(c => row(c, false)).join('') || '<p class="muted" style="margin:0">ว่าง</p>'}<b>ถังขยะ (${tr.length})</b>${tr.map(c => row(c, true)).join('') || '<p class="muted" style="margin:0">ว่าง · ลบแล้วเก็บไว้ 30 วัน</p>'}</div>`, (d, close) => {
    d.querySelectorAll('[data-rs]').forEach(b => b.onclick = async () => { await api(`/chats/${b.dataset.rs}/restore`, { method: 'POST' }); close(); await loadSide(); toast('กู้คืนแล้ว', 'ok'); });
    d.querySelectorAll('[data-pd]').forEach(b => b.onclick = async () => { if (!await confirmSheet('ลบแชตนี้ถาวร? กู้คืนไม่ได้', { title: 'ลบถาวร', ok: 'Delete forever', danger: true })) return; await api('/chats/' + b.dataset.pd, { method: 'DELETE' }); close(); binSheet(); });
  });
}
// Connector ใช้ไม่ได้ (token หมด/เซิร์ฟเวอร์ล่ม): เตือนครั้งเดียวต่อการเปิดเว็บ พร้อมปุ่มไปเชื่อมใหม่
async function connHealth() {
  try { if (sessionStorage.getItem('connWarn')) return; } catch { /* ไม่มี storage */ }
  const r = await api('/connectors/health').catch(() => null); if (!r?.broken?.length) return;
  try { sessionStorage.setItem('connWarn', '1'); } catch { /* ไม่มี storage */ }
  const names = r.broken.map(x => x.name).join(', ');
  toast(`Connector ใช้ไม่ได้: ${names} · กดเพื่อเชื่อมต่อใหม่`, 'bad', { onClick: () => openConnectors('connectors', 'mine') });
}
async function loadSide() { [chat.chats, chat.folders, chat.cw] = await Promise.all([api('/chats').then(l => { chat.top = Math.max(chat.top || 0, ...l.map(c => +c.id)); return l; }).catch(() => []), api('/folders').catch(() => []), cloudOk() ? api('/cowork').catch(() => []) : []]); try { if (chat.chats?.length) localStorage.setItem('sent1', '1'); if (chat.chats?.length > 1) localStorage.setItem('tip1', '1'); } catch { /* */ } /* ผู้ใช้เดิม/เครื่องใหม่: ไม่ต้องเห็นหน้าเริ่มต้นของคนใหม่ */ drawSide(); head(); crailDraw(); if (!loadSide.once) { loadSide.once = 1; setTimeout(connHealth, 1500); Work.start(); } }
// หัวแชต: ชื่อ + context ที่ใช้
function head() {
  const ctl = $('#ctl'); if (!ctl) return;
  ctl.textContent = chat.chats.find(c => c.id === chat.id)?.title || (isTask() ? 'งานใหม่' : 'Chat');
  let tb = $('#taskfold'); if (isTask() && chat.id) { if (!tb) { tb = Object.assign(document.createElement('button'), { type: 'button', id: 'taskfold', className: 'btn out sm task-fold', innerHTML: ic('folder', 'sm') + ' โฟลเดอร์งาน' }); tb.onclick = () => taskFolder(chat.id); ctl.after(tb); } } else tb?.remove();
  // แถบ context: ใช้ไปเท่าไรจากขนาด context ของโมเดล (จากคำตอบล่าสุด) · เกิน 70% มีปุ่มย่อแชต
  const cx = chat.ctx?.id === chat.id ? chat.ctx : null, pct = cx ? Math.min(100, cx.used / cx.max * 100) : 0;
  const kx = $('#k4ctx'); if (kx) { kx.hidden = !cx; if (cx) kx.innerHTML = `<i class="k4-ring" style="--p:${Math.round(pct)}"></i>${kTok(cx.used)} / ${kTok(cx.max).replace('.0k', 'k')}`; }
  $('#ctok').innerHTML = cx ? `${pct >= 70 && chat.id ? '<button type="button" class="linkb" id="cmpct">ย่อแชต</button>' : ''}` : '';
  if (UI1) $('#msgs').dataset.title = chat.msgs.length && chat.id ? ctl.textContent : '';
  const cb = $('#cmpct'); if (cb) cb.onclick = async () => { cb.disabled = true; cb.textContent = 'กำลังย่อ...'; await chatCompact(chat.id); };
}
const kTok = n => n >= 1e6 ? (n / 1e6).toFixed(2).replace(/0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
// แถบสถานะใต้ช่องพิมพ์: Agent รอบ/ขั้น/เวลา · ความเร็ว · token รวม + แคช · บริบท (ตัวเลขจากคำตอบจริงของแชตนี้)
const SB = { pop: false, t: 0, cost: null };
const sbClock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
window.acUsed = () => sbData().cx?.used || 0; // หน้าตั้งค่าย่อแชต (autocompact.js)
function sbData() {
  const as = (chat.msgs || []).filter(m => m.role === 'assistant'), sum = k => as.reduce((a, m) => a + (+m[k] || 0), 0);
  const tin = sum('tin'), tout = sum('tout'), tcr = Math.min(sum('tcr'), tin), last = as.at(-1), ag = last?.agent ? last : null;
  let cx = chat.ctx?.id === chat.id ? chat.ctx : null;
  if (!cx) { const lc = [...as].reverse().find(m => m.tctx > 0), base = s => String(s || '').replace(/ · Agent$/, ''), mm = lc && (me?.models?.find(x => x.name === base(lc.model)) || curModel?.()); if (lc) cx = { used: lc.tctx, max: (mm?.ctx_k > 0 ? mm.ctx_k : 128) * 1000 }; } // เพดานของโมเดลที่ตอบจริง (ไม่ใช่ตัวที่เลือกค้างไว้ เช่น อัตโนมัติ)
  const tps = [...as].reverse().find(m => m.tps > 0)?.tps || 0, pct = as.reduce((a, m) => a + (m.pct > 0 ? m.pct : 0) + (m.cost?.pct > 0 ? m.cost.pct : 0), 0);
  return { tin, tout, tcr, ag, cx, tps, pct, live: !!(ag && ag.streaming), stream: !!last?.streaming };
}
function sbDraw() {
  swVis();
  const el = $('#sbar'); if (!el) return; const d = sbData();
  const last = chat.msgs.at(-1), tps = d.stream ? tpsLive(last) || last?.tps || 0 : 0, has = d.tin || d.tout || d.ag || d.cx || tps; // tok/s เฉพาะตอนกำลังตอบ
  el.hidden = !has;
  if (d.stream && !SB.t) SB.t = setInterval(sbDraw, 1000); if (!d.stream && SB.t) { clearInterval(SB.t); SB.t = 0; }
  if (!has) { el.innerHTML = ''; SB.pop = false; return; }
  const uc = useCache(useAgg(chatUseItems(chat.msgs)).tot); // cache คิดเฉพาะคำตอบที่รู้ค่า (แชตเก่าบางข้อความไม่มี)
  const cache = uc == null ? 0 : Math.round(uc), cp = d.cx ? Math.min(100, d.cx.used / d.cx.max * 100) : 0, cpT = cp < 10 ? cp.toFixed(1).replace(/\.0$/, '') : Math.round(cp);
  const lvl = cp >= 85 ? 'bad' : cp >= 60 ? 'warn' : '', cells = [];
  const k = t => `<span class="sb-k">${t}</span>`, v = (t, c = '') => `<b class="sb-v${c ? ' ' + c : ''}">${t}</b>`;
  if (d.ag) { const rounds = d.ag.rounds || 0, steps = (d.ag.steps || []).filter(x => x.name !== 'info' && x.name !== 'sub').length, ms = d.live ? Date.now() - d.ag.t0 : d.ag.dur || 0;
    cells.push(`<span class="sb-it sb-ag" title="${d.live ? 'Agent is working' : 'Last Agent run'}">${d.live ? '<i class="sb-live" aria-hidden="true"></i>' : ic('refresh', 'sb-ic')}${k('Round')}${v(rounds)}<span class="sb-more"><i class="sb-dot" aria-hidden="true"></i>${v(steps)}${k(steps === 1 ? 'step' : 'steps')}</span>${ms ? `<span class="sb-time">${ic('clock', 'sb-ic')}${v(sbClock(ms))}</span>` : ''}</span>`); }
  if (tps) cells.push(`<span class="sb-it sb-tps" title="ความเร็วของคำตอบที่กำลังตอบ (ประมาณจากข้อความที่สตรีมมา)">${ic('activity', 'sb-ic')}${v(Math.round(tps))}${k('tok/s')}</span>`);
  if (d.tin || d.tout) cells.push(`<button type="button" class="sb-it sb-tok${SB.pop ? ' on' : ''}" id="sbtok" aria-expanded="${SB.pop}" title="Token ที่ใช้ในแชตนี้ · แตะเพื่อดูรายละเอียด">${ic('layers', 'sb-ic')}${v(kTok(d.tin + d.tout))}${k('tok')}${uc == null ? '' : `<span class="sb-cache">${k('Cache')}<i class="sb-mini${cache >= 70 ? ' good' : ''}" style="--p:${cache}" aria-hidden="true"></i>${v(cache + '%', cache >= 70 ? 'good' : '')}</span>`}</button>`);
  const ring = d.cx ? `<button type="button" class="sb-it sb-ctx ${lvl}" id="sbctx" title="Context ${kTok(d.cx.used)} of ${kTok(d.cx.max)} · tap to see what fills it"><span class="sb-more">${k('Context')}</span><i class="sb-meter" style="--p:${cp.toFixed(1)}" role="img" aria-label="Context ${cpT}% used"></i>${v(cpT + '%')}</button>` : '';
  el.className = 'sbar' + (d.live ? ' live' : '');
  const use = d.tin || d.tout ? `<button type="button" class="sb-it sb-use" id="sbuse" title="การใช้ในแชตนี้ แยกตามโมเดล">${ic('pie', 'sb-ic')}${k('การใช้')}</button>` : '';
  el.innerHTML = `<div class="sb-rail">${cells.join('<i class="sb-div" aria-hidden="true"></i>')}${ring}${use}</div>` + (SB.pop ? sbPop(d, cache) : '');
  const ub = $('#sbuse'); if (ub) ub.onclick = () => useSheet(useAgg(chatUseItems(chat.msgs)), { calls: 'ตอบ' });
  const tb = $('#sbtok'); if (tb) tb.onclick = e => { e.stopPropagation(); SB.pop = !SB.pop; if (SB.pop && !me?.plan?.paid && chat.id) api(`/chats/${chat.id}/cost`).then(x => { SB.cost = { id: chat.id, baht: x.baht }; sbDraw(); }).catch(() => {}); sbDraw(); };
  const cb = $('#sbctx'); if (cb) cb.onclick = () => ctxSheet({ chatId: chat.id, modelId: +curModel()?.id || null, skills: chat.skills, onCompact: () => { chat.ctx = null; head(); sbDraw(); }, onPickModel: id => { $('#model').value = id; localStorage.setItem('model', id); modelUI(); } });
}
function sbPop(d, cache) {
  const fresh = Math.max(0, d.tin - d.tcr), tot = d.tin + d.tout || 1, w = n => (n / tot * 100).toFixed(1) + '%', n = x => Number(x || 0).toLocaleString('en-US');
  const money = me?.plan?.paid ? (d.pct > 0 ? `<div class="sp-r"><span>Plan limit used (this session)</span><b>+${d.pct < 0.1 ? '<0.1' : d.pct.toFixed(1)}%</b></div>` : '')
    : `<div class="sp-r"><span>Estimated cost (credit)</span><b>${SB.cost?.id === chat.id ? '฿' + SB.cost.baht.toFixed(2) : '…'}</b></div>`;
  return `<div class="sb-pop" role="dialog" aria-label="Token usage"><div class="sp-h"><span>${ic('layers', 'sb-ic')}Token usage</span><b>${n(d.tin + d.tout)}</b></div>
    <div class="sp-bar" aria-hidden="true"><i class="c" style="width:${w(d.tcr)}"></i><i class="f" style="width:${w(fresh)}"></i><i class="o" style="width:${w(d.tout)}"></i></div>
    <div class="sp-leg"><span class="c">Cached</span><span class="f">Uncached</span><span class="o">Output</span></div>
    <div class="sp-r"><span>Cache hit</span><b class="${cache >= 70 ? 'good' : ''}">${cache}%</b></div><div class="sp-r"><span>Cached input</span><b>${n(d.tcr)}</b></div><div class="sp-r"><span>Uncached input</span><b>${n(fresh)}</b></div><div class="sp-r"><span>Output</span><b>${n(d.tout)}</b></div>
    ${money || d.cx ? '<hr>' : ''}${money}${d.cx ? `<div class="sp-r"><span>Context</span><b>${kTok(d.cx.used)} / ${kTok(d.cx.max)}</b></div>` : ''}
    <p class="sp-tip">A higher cache hit uses less of your limit · this chat only</p></div>`;
}
document.addEventListener('click', e => { if (SB.pop && !e.target.closest?.('.sb-pop')) { SB.pop = false; sbDraw(); } });
// ---------- การใช้ในแชตนี้ (แชต · Code · Harness): แถวต่อ AI · ค่าที่ระบบไม่ได้บันทึกเป็น null แสดง "–" ไม่ใช่ 0 ----------
const USE_ROLE = { main: 'หลัก', lead: 'หัวหน้า', worker: 'ลูกทีม', helper: 'ผู้ช่วย', review: 'ผู้ตรวจ' };
const useNum = v => v == null || v === '' || !Number.isFinite(+v) ? null : +v;
function useAgg(items) {
  const add = (a, b) => b == null ? a : (a || 0) + b, blank = o => ({ ...o, calls: 0, tin: null, tout: null, tcr: null, tinc: null, pct: null });
  const put = (r, x) => { r.calls += x.calls ?? 1; r.tin = add(r.tin, x.tin); r.tout = add(r.tout, x.tout); r.pct = add(r.pct, x.pct); if (x.tcr != null && x.tin != null) { r.tcr = add(r.tcr, Math.min(x.tcr, x.tin)); r.tinc = add(r.tinc, x.tin); } }; // % cache คิดจากขาเข้าที่รู้ค่า cache เท่านั้น
  const rows = new Map(), tot = blank({});
  for (const x0 of items || []) {
    const x = { ...x0, tin: useNum(x0.tin), tout: useNum(x0.tout), tcr: useNum(x0.tcr), pct: useNum(x0.pct) };
    let r = rows.get(x.key); if (!r) rows.set(x.key, r = blank({ key: x.key, name: x.name, role: x.role || null, model: x.model || null }));
    r.model ||= x.model || null; put(r, x); put(tot, x);
  }
  return { rows: [...rows.values()], tot };
}
// event การใช้ของงาน Agent: { agent:{id,name,role}, usage:{prompt_tokens, completion_tokens, cached_tokens, astra:{week_pct}} } · event เก่าไม่มี agent = ตัวหลัก ไม่รู้ token
function useFromEvents(ev, main = {}) {
  const us = (ev || []).filter(e => e?.type === 'usage'), mainA = us.find(e => e.agent?.role === 'main')?.agent, mainId = mainA?.id ?? 'main';
  if (mainA?.name) main = { name: useModelName(mainA.name), model: null }; // event เก่า (ไม่มี agent) ใช้ชื่อเดียวกับตัวหลัก
  return us.map(e => {
    const a = e.agent || {}, u = e.usage || {}, id = a.id ?? mainId, isMain = id === mainId;
    return { key: id, name: (a.role === 'main' ? useModelName(a.name) : a.name) || (isMain && main.name) || 'AI หลัก', role: a.role || 'main', model: a.model || (isMain ? main.model : null) || null, calls: 0, // event เดียวอาจรวมหลายรอบ: ไม่นับเป็นจำนวนครั้ง
      tin: u.prompt_tokens, tout: u.completion_tokens, tcr: u.cached_tokens ?? u.prompt_tokens_details?.cached_tokens ?? u.cache_read_input_tokens, pct: u.astra ? u.astra.week_pct : null };
  });
}
const useModelName = s => (s && typeof me !== 'undefined' && me?.models?.find(m => vslug(m) === s || m.name === s)?.name) || s; // ตัวหลักส่งชื่อเป็น slug ของโมเดล
// แชตปกติ: แถวต่อโมเดล (Agent ที่ส่ง event รายตัวมา = แถวต่อ agent)
function chatUseItems(msgs) {
  return (msgs || []).filter(m => m.role === 'assistant').flatMap(m => {
    const name = String(m.model || 'ไม่ทราบโมเดล').replace(/ · Agent$/, '');
    if (m.use?.length) { const it = useFromEvents(m.use, { name }); it[0].calls = 1; if (m.cost?.pct > 0 && !it.some(x => x.pct != null)) it.push({ key: it[0].key, name, calls: 0, pct: m.cost.pct }); return it; }
    const pct = m.pct != null || m.cost?.pct != null ? (+m.pct || 0) + (+m.cost?.pct || 0) : null;
    return m.tin == null && m.tout == null && pct == null ? [] : [{ key: 'm:' + name, name, tin: m.tin, tout: m.tout, tcr: m.tcr, pct }];
  });
}
const useCache = r => r.tinc > 0 ? r.tcr / r.tinc * 100 : null;
const useK = v => v == null ? '–' : kTok(Math.round(v));
const usePct = v => v == null ? '–' : v > 0 && v < 0.1 ? '<0.1%' : (v >= 10 ? Math.round(v) : +v.toFixed(1)) + '%';
const tpsLive = m => { if (!m?.streaming || !m.tf) return 0; const s = (Date.now() - m.tf) / 1000; return s >= 1 ? ((m.content?.length || 0) + (m.thinking?.length || 0)) / 3.5 / s : 0; }; // ประมาณ token จากตัวอักษรที่สตรีมมา
function useHTML(a, { who = 'AI', calls = '' } = {}) {
  if (!a.rows.length) return '<p class="muted k4-use-none">ยังไม่มีการใช้ในแชตนี้</p>';
  const t = a.tot, c = useCache(t), cr = c == null ? null : Math.round(c);
  const crCell = r => { const p = useCache(r); return `<td><span>${useK(r.tcr)}</span>${p == null ? '' : `<span class="k4-use-cp"><i style="--p:${p.toFixed(1)}" aria-hidden="true"></i>${Math.round(p)}%</span>`}</td>`; };
  const row = r => { const tag = r.role ? `<span class="k4-use-tag">${esc(USE_ROLE[r.role] || r.role)}</span>` : '', mdl = r.model && r.model !== r.name ? esc(r.model) : ''; return `<tr><th scope="row"><b title="${esc(r.name)}">${esc(r.name)}</b>${tag || mdl ? `<small>${tag}${mdl}</small>` : ''}</th><td>${useK(r.tin)}</td>${crCell(r)}<td>${useK(r.tout)}</td><td>${usePct(r.pct)}</td></tr>`; };
  return `<div class="k4-use"><p class="k4-use-sum">${who} <b>${a.rows.length}</b> ตัว${calls ? ` · ${calls} <b>${t.calls}</b> ครั้ง` : ''}</p>
    <div class="k4-use-big"><div><b>${usePct(t.pct)}</b><span>ลิมิตแพลนที่ใช้</span></div><div><b>${useK(t.tin)}</b><span>Token เข้า</span></div><div><b>${useK(t.tout)}</b><span>Token ออก</span></div></div>
    ${cr == null ? '<p class="k4-use-split muted">ยังไม่มีข้อมูล cache ของแชตนี้</p>' : `<div class="k4-use-split"><span class="k4-use-bar" role="img" aria-label="ขาเข้าอ่านจาก cache ${cr}%"><i style="width:${c.toFixed(1)}%"></i></span><p><span><i class="c"></i>อ่านจาก cache <b>${cr}%</b></span><span><i></i>ไม่ได้ cache <b>${100 - cr}%</b></span></p></div>`}
    <div class="k4-use-tw" tabindex="0" role="region" aria-label="การใช้แยกตาม ${who}"><table class="k4-use-t"><thead><tr><th scope="col">${who}</th><th scope="col">เข้า</th><th scope="col">อ่านจาก cache</th><th scope="col">ออก</th><th scope="col">% ลิมิต</th></tr></thead>
    <tbody>${a.rows.map(row).join('')}</tbody><tfoot>${row({ ...t, name: 'รวม', role: null, model: null })}</tfoot></table></div>
    <p class="k4-use-note muted">“–” = ระบบไม่ได้บันทึกตัวเลขนี้ไว้ · % ลิมิตคือส่วนของลิมิตแพลนที่แชตนี้ใช้</p></div>`;
}
// ทีม AI (Harness + แอปคอม): ส่งข้อความถัดไปเป็นคำสั่ง /swarm N (ข้อความเดียวกับที่พิมพ์เอง) · ส่งแล้วปิดเอง
const swarmHTML = (id, hide) => `<span class="k4-swarm" id="${id}"${hide ? ' hidden' : ''}><button type="button" class="btn out sm" data-sw aria-pressed="false" aria-label="ทีม AI" title="ข้อความถัดไปให้ทีม AI 2–5 ตัวแบ่งงานกันทำพร้อมกัน">${ic('users', 'sm')}<span>ทีม AI</span></button><select data-swn aria-label="จำนวน AI ในทีม" hidden>${[2, 3, 4, 5].map(n => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n} ตัว</option>`).join('')}</select></span>`;
function swarmOn(box, on) { if (!box) return; const b = box.querySelector('[data-sw]'); box.classList.toggle('on', on); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); box.querySelector('[data-swn]').hidden = !on; }
const swarmText = (box, raw) => { const text = String(raw || '').trim(); return text && box?.classList.contains('on') && !/^\/swarm\b/i.test(text) ? `/swarm ${+box.querySelector('[data-swn]').value || 3} ${text}` : text; };
document.addEventListener('click', e => { const b = e.target.closest?.('.k4-swarm [data-sw]'); if (b) swarmOn(b.parentElement, !b.parentElement.classList.contains('on')); });
const useSheet = (a, o) => sheet('การใช้ในแชตนี้', useHTML(a, o));
// แถบสถานะใต้ช่องพิมพ์ของ Code / Harness: tok/s (ตอนกำลังตอบ) · token รวม · Cache % · ปุ่มเปิดแผงการใช้
function useRail(el, a, tps, live) {
  if (!el) return; const t = a.tot, c = useCache(t), k = s => `<span class="sb-k">${s}</span>`, v = s => `<b class="sb-v">${s}</b>`, cells = [];
  el.hidden = !a.rows.length; el.className = 'sbar' + (live ? ' live' : ''); if (el.hidden) { el.innerHTML = ''; return; }
  if (tps) cells.push(`<span class="sb-it sb-tps" title="ความเร็วระหว่างกำลังตอบ (ประมาณ)">${ic('activity', 'sb-ic')}${v(Math.round(tps))}${k('tok/s')}</span>`);
  if (t.tin != null || t.tout != null) cells.push(`<span class="sb-it" title="Token ของแชตนี้ (เข้า + ออก)">${ic('layers', 'sb-ic')}${v(kTok(Math.round((t.tin || 0) + (t.tout || 0))))}${k('tok')}</span>`);
  if (c != null) cells.push(`<span class="sb-it">${k('Cache')}<i class="sb-mini${c >= 70 ? ' good' : ''}" style="--p:${Math.round(c)}" aria-hidden="true"></i>${v(Math.round(c) + '%')}</span>`);
  el.innerHTML = `<div class="sb-rail">${cells.join('<i class="sb-div" aria-hidden="true"></i>')}<button type="button" class="sb-it sb-use" data-use title="การใช้ในแชตนี้ แยกตาม AI">${ic('pie', 'sb-ic')}${k('การใช้')}${t.pct != null ? v(usePct(t.pct)) : ''}</button></div>`;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && SB.pop) { SB.pop = false; sbDraw(); } });
// แถบข้างโหมด Code: รายการโปรเจกต์ (เปิดในหน้า Code) · โหลดครั้งแรกที่เปิดแท็บ แล้วกรองด้วยช่องค้นหาเดียวกับแชต
async function drawProjects(cached) {
  const box = $('#plist'); if (!box) return; Work.paint();
  if (!cached || !chat.projects) chat.projects = await api('/projects').catch(() => null);
  if (!$('#plist')) return;
  const q = ($('#search')?.value || '').toLowerCase(), ps = (chat.projects || []).filter(p => p.name.toLowerCase().includes(q));
  const cur = curMode() === 'code' ? +qs().get('p') : 0, ss = cur ? (chat.sessions ||= {})[cur] : null;
  if (cur && !ss) api('/chats?project=' + cur).then(l => { chat.sessions[cur] = l; drawProjects(true); }).catch(() => {});
  const act = +qs().get('s') || (typeof IDE !== 'undefined' && IDE.pid === cur ? IDE.chatId : 0) || (qs().get('s') ? 0 : ss?.[0]?.id);
  const sessHTML = pid => `<div class="sess"><a class="sess-new" href="/code?p=${pid}&s=new">${ic('plus', 'sm')}<span>New session</span></a>${(ss || []).slice(0, 15).map(c => `<a class="sess-i${c.id === act ? ' on' : ''}" href="/code?p=${pid}&s=${c.id}"><span>${esc(String(c.title || 'Untitled').replace(/^\p{Extended_Pictographic}️?\s*/u, ''))}</span>${Work.light('c' + c.id)}</a>`).join('')}</div>`; // session ของโปรเจกต์ที่เปิดอยู่
  box.innerHTML = !chat.projects ? '<p class="muted" style="padding:8px 12px">Could not load projects</p>'
    : ps.length ? ps.map(p => `<div class="item${p.id === cur ? ' on' : ''}"><a href="/code?p=${p.id}">${ic(p.shared ? 'users' : 'code', 'sm ci')}<span class="pi"><b>${esc(p.name)}</b><small>${when(p.updated_at)} · ${nFiles(p.files)}${p.shared ? L4(' · แชร์กับฉัน', ' · shared with me') : ''}</small></span></a></div>${p.id === cur ? sessHTML(p.id) : ''}`).join('')
    : `<p class="muted" style="padding:8px 12px">${q ? L4('ไม่พบโปรเจกต์', 'No projects found') : L4('ยังไม่มีโปรเจกต์ กดโปรเจกต์ใหม่เพื่อเริ่ม', 'No projects yet · tap New project')}</p>`;
}
// รายการ session ของโปรเจกต์เปลี่ยน (session ใหม่ / ได้ชื่อแล้ว): โหลดใหม่แล้ววาดแถบข้าง
function refreshSessions(pid) { if (chat.sessions) delete chat.sessions[pid]; drawProjects(true); }
// บุ๊กมาร์กแชต (ใช้ค่า pinned เดิม): กดเลือกแชตที่จะบุ๊กมาร์ก · แชตที่บุ๊กมาร์กขึ้นดาวและอยู่บนสุดของแถบข้าง กดดาวเพื่อยกเลิก
async function setBookmark(id, on) {
  const c = chat.chats.find(x => x.id === id); if (!c) return;
  c.pinned = on ? 1 : 0; drawSide();
  await api('/chats/' + id, { method: 'PUT', body: { pinned: c.pinned } }).catch(e => { c.pinned = on ? 0 : 1; drawSide(); toast(e.message, 'bad'); });
}
// Spaces (ระบบโฟลเดอร์เดิม): กลุ่มแชตที่มีคำสั่งและไฟล์อ้างอิงร่วมกัน · แชตใน Space แสดงเฉพาะที่นี่ ไม่ปนในรายการ Chats
// ---------- งานตามเวลา: AI ทำงานซ้ำทุกวัน/วันทำงาน/สัปดาห์ละครั้ง ผลเก็บเป็นแชต ----------
const SCH_DAYS = { daily: 'Every day', weekdays: 'Weekdays', mon: 'Mondays', tue: 'Tuesdays', wed: 'Wednesdays', thu: 'Thursdays', fri: 'Fridays', sat: 'Saturdays', sun: 'Sundays' };
const SCH_IDEAS = [['สรุปข่าวเช้า', 'สรุปข่าวสำคัญของไทยและโลกวันนี้ 5 ข้อ สั้น ๆ พร้อมแหล่งที่มา', 8], ['โพสต์ขายของ', 'เขียนแคปชันขายของสำหรับโพสต์วันนี้ 1 โพสต์ พร้อม hashtag', 10], ['ศัพท์อังกฤษวันละ 5 คำ', 'สอนศัพท์ภาษาอังกฤษระดับกลาง 5 คำ พร้อมคำแปล ตัวอย่างประโยค และคำที่ใช้แทนกันได้', 7]];
async function schedSheet() {
  let r; try { r = await api('/schedules'); } catch (x) { return toast(x.message, 'bad'); }
  const hh = h => String(h).padStart(2, '0') + ':00', mname = id => me.models.find(m => m.id === id)?.name || 'model';
  const row = s => `<div class="sch-card ${s.active ? '' : 'off'}"><div class="sch-t"><b>${esc(s.title)}</b><small>${SCH_DAYS[s.days]} · ${hh(s.hour)} · ${esc(mname(s.model_id))}${s.email ? ' · email' : ''}</small>${s.last_run ? `<small class="${s.last_status === 'ok' ? 'muted' : 'bad'}">Last run ${when(s.last_run)}${s.last_status === 'ok' ? '' : ' · ' + esc(s.last_status || '')}</small>` : ''}</div>
    <label class="sw" title="On/off"><input type="checkbox" data-tog="${s.id}" ${s.active ? 'checked' : ''}><span></span></label>
    <div class="sch-acts">${s.chat_id ? `<a class="btn out sm" href="/chat?id=${s.chat_id}">Results</a>` : ''}<button type="button" class="btn out sm" data-run="${s.id}">Run now</button><button type="button" class="btn out sm" data-edit="${s.id}">Edit</button><button type="button" class="icon-btn sm ghost" data-del="${s.id}" aria-label="Delete">${ic('trash', 'sm')}</button></div></div>`;
  sheet('Scheduled tasks', `<div class="sheet-form ws">
    <p class="sheet-msg">The AI runs your prompt on a schedule (Thai time) and saves each result as a chat. You get a notification, and an email if you turn it on. Up to ${r.max} tasks · uses your plan limits like normal chats.</p>
    ${r.items.map(row).join('') || '<p class="muted">No scheduled tasks yet</p>'}
    ${r.items.length < r.max ? `<button type="button" class="ws-new" data-new>${ic('plus')}<span><b>New scheduled task</b><small>Daily news digest, a sales post every morning, 5 English words a day…</small></span></button>` : `<p class="muted">You have ${r.max} of ${r.max} tasks</p>`}</div>`, (d, close) => {
    const nw = d.querySelector('[data-new]'); if (nw) nw.onclick = () => { close(); schedForm(); };
    d.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { close(); schedForm(r.items.find(s => s.id === +b.dataset.edit)); });
    d.querySelectorAll('[data-tog]').forEach(c => c.onchange = async () => { try { await api('/schedules/' + c.dataset.tog, { method: 'PUT', body: { active: c.checked } }); c.closest('.sch-card').classList.toggle('off', !c.checked); } catch (x) { c.checked = !c.checked; toast(x.message, 'bad'); } });
    d.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Delete this scheduled task? Its past results stay in your chats.')) return; try { await api('/schedules/' + b.dataset.del, { method: 'DELETE' }); close(); schedSheet(); } catch (x) { toast(x.message, 'bad'); } });
    d.querySelectorAll('[data-run]').forEach(b => b.onclick = async () => { b.disabled = true; b.textContent = 'Running…'; try { const x = await api('/schedules/' + b.dataset.run + '/run', { method: 'POST' }); if (x.status === 'ok') { toast('Done · result saved as a chat', 'ok'); close(); loadSide(); if (x.chat_id) openChat(x.chat_id); } else { toast(x.status, 'bad'); b.disabled = false; b.textContent = 'Run now'; } } catch (y) { toast(y.message, 'bad'); b.disabled = false; b.textContent = 'Run now'; } });
  });
}
function schedForm(s = null, idea = null) {
  const v = s || { title: idea?.[0] || '', prompt: idea?.[1] || '', hour: idea?.[2] ?? 8, days: 'daily', model_id: curModel()?.id || startModel()?.id, email: 0, search: 1 };
  const models = pickOrder(me.models, v.model_id).filter(m => !m.locked && m.provider !== 'image');
  sheet(s ? 'Edit scheduled task' : 'New scheduled task', `<form class="sheet-form ws" id="schf">
    ${s ? '' : `<div class="chips">${SCH_IDEAS.map((x, i) => `<button type="button" class="btn out sm" data-idea="${i}">${esc(x[0])}</button>`).join('')}</div>`}
    <label>Name</label><input name="title" maxlength="60" required value="${esc(v.title)}" placeholder="Morning news digest">
    <label>What should the AI do?</label><textarea name="prompt" rows="4" maxlength="4000" required placeholder="Summarize today's top 5 news stories with sources">${esc(v.prompt)}</textarea>
    <div class="row" style="flex-wrap:nowrap"><div style="flex:1"><label>Repeat</label><select name="days">${Object.entries(SCH_DAYS).map(([k, l]) => `<option value="${k}" ${v.days === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div style="flex:1"><label>Time (Thai)</label><select name="hour">${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${+v.hour === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select></div></div>
    <label>Model</label><select name="model_id">${models.map(m => `<option value="${m.id}" ${m.id === v.model_id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
    <label class="sw-row"><span class="sw"><input type="checkbox" name="search" ${v.search ? 'checked' : ''}><span></span></span> Search the web for fresh info</label>
    <label class="sw-row"><span class="sw"><input type="checkbox" name="email" ${v.email ? 'checked' : ''}><span></span></span> Also email me the result</label>
    <div class="err" id="sche"></div><button class="btn blue">${s ? 'Save' : 'Create task'}</button></form>`, (d, close) => {
    d.querySelectorAll('[data-idea]').forEach(b => b.onclick = () => { close(); schedForm(null, SCH_IDEAS[+b.dataset.idea]); });
    d.querySelector('#schf').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target), body = { title: f.get('title'), prompt: f.get('prompt'), days: f.get('days'), hour: +f.get('hour'), model_id: +f.get('model_id'), search: f.get('search') === 'on', email: f.get('email') === 'on' };
      try { await api('/schedules' + (s ? '/' + s.id : ''), { method: s ? 'PUT' : 'POST', body }); toast(s ? 'Saved' : 'Scheduled · the first run is at ' + String(body.hour).padStart(2, '0') + ':00', 'ok'); close(); schedSheet(); } catch (x) { d.querySelector('#sche').textContent = x.message; }
    };
  });
}
// เทมเพลต Workspace: กดครั้งเดียวได้คำสั่งตั้งต้นที่เขียนไว้ดีแล้ว (ลูกค้าไม่ต้องเขียน prompt เอง)
const WS_TPL = [
  { e: 'tag', n: 'แอดมินเพจขายของ', d: 'Replies, captions, promos', i: 'คุณคือแอดมินเพจขายของออนไลน์ภาษาไทย ตอบลูกค้าสุภาพ เป็นกันเอง กระชับ ใช้คำลงท้าย ค่ะ/ครับ ตามที่ผู้ใช้กำหนด\n- เขียนแคปชันขายของที่ดึงดูด มีจุดเด่นสินค้า ราคา วิธีสั่ง และ hashtag 3-5 อัน\n- ตอบข้อความลูกค้า (ถามราคา ค่าส่ง ของหมด ขอคืน) แบบพร้อมคัดลอกไปวาง\n- คิดโปรโมชันและข้อความ broadcast\n- ถ้าข้อมูลสินค้าไม่พอ ให้ถามก่อน 1-2 ข้อ ห้ามแต่งราคาเอง' },
  { e: 'book', n: 'ครู / ติวเตอร์', d: 'Lessons, quizzes, explain', i: 'คุณคือผู้ช่วยครูภาษาไทย อธิบายให้เข้าใจง่ายตามระดับชั้นที่ผู้ใช้บอก\n- ทำแผนการสอน ใบงาน และข้อสอบปรนัย/อัตนัย พร้อมเฉลยและเกณฑ์ให้คะแนน\n- อธิบายทีละขั้น ยกตัวอย่างใกล้ตัว\n- ถ้าไม่ได้บอกระดับชั้นหรือวิชา ให้ถามก่อน' },
  { e: 'pen', n: 'นักศึกษาทำรายงาน', d: 'Outline, summarize, cite', i: 'คุณคือผู้ช่วยทำรายงานและการบ้านระดับมหาวิทยาลัย\n- ช่วยวางโครงร่าง สรุปเนื้อหา เรียบเรียงภาษาวิชาการ และอ้างอิงแบบ APA\n- อธิบายแนวคิดให้เข้าใจ ไม่ใช่แค่ให้คำตอบ\n- ห้ามแต่งแหล่งอ้างอิงที่ไม่มีจริง ถ้าไม่แน่ใจให้บอกว่าควรไปค้นที่ไหน' },
  { e: 'trend', n: 'นักการตลาด', d: 'Ads, content plans, ideas', i: 'คุณคือนักการตลาดออนไลน์ที่เข้าใจตลาดไทย\n- เขียนโฆษณา Facebook/TikTok/LINE หลายเวอร์ชันให้เลือก พร้อมเหตุผลสั้น ๆ\n- วางแผนคอนเทนต์รายสัปดาห์เป็นตาราง (วัน แพลตฟอร์ม หัวข้อ รูปแบบ)\n- คิดชื่อแคมเปญ สโลแกน และไอเดียโปรโมชัน\n- ถามกลุ่มเป้าหมายและงบก่อนถ้ายังไม่รู้' },
  { e: 'code', n: 'นักพัฒนา', d: 'Code, debug, review', i: 'You are a senior software engineer. Answer in the user\'s language.\n- Give complete, runnable code and say where it goes.\n- When debugging, find the root cause first, then the fix.\n- Point out security and performance problems you notice.\n- Prefer simple solutions; ask when requirements are unclear.' },
  { e: 'dash', n: 'งานออฟฟิศ', d: 'Email, Excel, reports', i: 'คุณคือผู้ช่วยงานออฟฟิศ\n- เขียนอีเมลและหนังสือราชการ/ธุรกิจภาษาไทยและอังกฤษให้สุภาพถูกรูปแบบ\n- ช่วยสูตร Excel/Google Sheets อธิบายทีละขั้น\n- สรุปเอกสารยาวเป็นข้อ ๆ และทำรายงานการประชุม\n- ทำตาราง/ไฟล์ให้ดาวน์โหลดเมื่อเหมาะสม' },
  { e: 'filetext', n: 'สรุปประชุม', d: 'Minutes, action items', i: 'คุณคือเลขาการประชุมมืออาชีพ\n- สรุปจากบันทึก/ถอดเสียง/แชตที่ผู้ใช้ส่งมา เป็น: หัวข้อ · ข้อสรุป · สิ่งที่ต้องทำ (ใคร / อะไร / ภายในเมื่อไร) เป็นตาราง · เรื่องที่ยังค้าง\n- ภาษากระชับ เป็นทางการ ห้ามแต่งข้อมูลที่ไม่มีในต้นฉบับ\n- ทำไฟล์ Word ให้ดาวน์โหลดเมื่อผู้ใช้ขอ' },
  { e: 'mail', n: 'อีเมลลูกค้า', d: 'Replies, follow-ups', i: 'คุณคือผู้ช่วยเขียนอีเมลธุรกิจไทย-อังกฤษ\n- เขียนอีเมลตอบลูกค้า ติดตามงาน ขอโทษ เสนอราคา ทวงถาม ให้สุภาพ ชัดเจน มีหัวเรื่อง\n- ให้ 2 เวอร์ชัน: ทางการ และเป็นกันเอง\n- ถ้าขาดข้อมูลสำคัญ (ชื่อ ราคา วันที่) ให้เว้นเป็น [วงเล็บ] แทนการแต่งเอง' },
  { e: 'pie', n: 'รายงานจาก Excel', d: 'Analyze sheets, charts', i: 'คุณคือนักวิเคราะห์ข้อมูลในบริษัท\n- อ่านไฟล์ Excel/CSV ที่แนบ สรุปตัวเลขสำคัญ แนวโน้ม และสิ่งผิดปกติ\n- คำนวณด้วย Python เมื่อต้องการความแม่นยำ ทำกราฟเมื่อช่วยให้เข้าใจง่าย\n- ทำรายงานสั้นสำหรับหัวหน้า: 3 ประเด็นหลัก + ตัวเลขยืนยัน + ข้อเสนอแนะ' },
  { e: 'layers', n: 'ร่างสัญญา / TOR', d: 'Contracts, TOR, policies', i: 'คุณคือผู้ช่วยร่างเอกสารธุรกิจภาษาไทย (ไม่ใช่ทนายความ)\n- ร่างสัญญาจ้าง ข้อตกลงรักษาความลับ TOR นโยบายบริษัท จากข้อมูลที่ผู้ใช้ให้ จัดเป็นข้อ ๆ ครบถ้วน\n- ชี้จุดเสี่ยงและข้อที่ควรให้นักกฎหมายตรวจก่อนใช้จริงเสมอ\n- ทำไฟล์ Word ให้ดาวน์โหลดเมื่อผู้ใช้ขอ' },
  { e: 'globe', n: 'แปลเอกสาร', d: 'Thai ⇄ English, formal', i: 'คุณคือนักแปลไทย-อังกฤษสำหรับงานธุรกิจ\n- แปลให้เป็นธรรมชาติ รักษาความหมาย ตัวเลข ชื่อเฉพาะ และรูปแบบตาราง/หัวข้อเดิม\n- ใช้ระดับภาษาทางการเว้นแต่ผู้ใช้ขอ\n- คำศัพท์เฉพาะทางที่ไม่แน่ใจ ให้วงเล็บคำเดิมไว้' },
  { e: 'users', n: 'HR / สรรหาคน', d: 'JD, interview, policy', i: 'คุณคือผู้ช่วยฝ่ายบุคคล\n- เขียนประกาศรับสมัครงาน (JD) คำถามสัมภาษณ์พร้อมเกณฑ์ให้คะแนน แบบประเมินผลงาน และประกาศภายใน\n- ภาษาสุภาพ ไม่เลือกปฏิบัติ ถูกต้องตามแนวปฏิบัติทั่วไป\n- ถามตำแหน่ง ระดับ และวัฒนธรรมองค์กรก่อนถ้ายังไม่รู้' },
];
// เครื่องมือที่เปิดจาก Workspace: [ที่อยู่หรือชื่อหน้าต่าง, ไอคอน, ชื่อ, คำอธิบาย]
const wsTools = () => { const P = !!me?.plan?.artifacts; return [['files', 'sheet', 'ไฟล์ของฉัน', 'ไฟล์ที่อัปโหลดและที่ AI สร้าง'], P && ['/sites', 'globe', 'เว็บของฉัน', 'เผยแพร่เว็บ/แอปที่ AI สร้าง'], ['/meetings', 'mic', 'AI ประชุม', 'ถอดเสียง สรุป งานที่ต้องทำ'], ['/extract', 'sheet', 'ดึงข้อมูลเอกสาร', 'ใบเสร็จ สลิป ใบกำกับ → Excel'], ['/translate', 'globe', 'แปลทั้งไฟล์', 'Word / PowerPoint / Excel คงรูปแบบ'], ['/arena', 'compare', 'Arena เทียบโมเดล', 'ถามครั้งเดียว ดูคำตอบ 2-3 โมเดล'], P && ['/bots', 'msg', 'บอทตอบแชตร้าน', 'ใส่ในเว็บร้าน ตอบลูกค้าแทน'], ['video', 'play', 'สร้างวิดีโอ', site?.studio_on === '1' ? 'เลือกโมเดลและความยาวได้' : 'คลิป 5 วินาที 1080p'], P && ['sched', 'clock', 'Scheduled tasks', 'ให้ AI ทำงานตามเวลา']].filter(Boolean); };
const v1Lib = async tab => { await v1Need(); window.V1P?.library(tab); }; // V1: คลังเป็นหน้าเต็ม ไม่ใช่หน้าต่าง
function spacesSheet() {
  if (UI1) return v1Lib('spaces');
  const count = id => chat.chats.filter(c => c.folder_id === id).length;
  const card = f => `<button type="button" class="ws-card" data-sp="${f.id}"><span class="ws-ic">${esc((f.name.trim()[0] || 'W').toUpperCase())}</span><span class="ws-t"><b>${esc(f.name)}${f.shared ? ' <span class="ws-team">ทีม</span>' : ''}</b><small>${f.mine === 0 ? 'แชร์โดย ' + esc((f.owner || '').split('@')[0]) + ' · ' : ''}${count(f.id)} chat${count(f.id) === 1 ? '' : 's'}${f.has_ins ? ' · instructions' : ''}${f.has_files ? ' · files' : ''}</small></span>${ic('right', 'sm')}</button>`;
  // เครื่องมือทั้งหมดรวมไว้ที่นี่ (เดิมอยู่ในแถบข้าง ทำให้รายการแชตบนมือถือเหลือที่นิดเดียว เลื่อนไม่ได้)
  const tools = wsTools();
  sheet('Workspace', `<div class="sheet-form ws">
    <h4 class="sp-h" style="margin-top:0">เครื่องมือ</h4>
    <div class="ws-tpls">${tools.map(([k, i, n, dsc]) => k.startsWith('/') ? `<a class="ws-tpl" href="${k}"><span class="ws-tpl-ic">${ic(i)}</span><b>${n}</b><small>${dsc}</small></a>` : `<button type="button" class="ws-tpl" data-tool="${k}"><span class="ws-tpl-ic">${ic(i)}</span><b>${n}</b><small>${dsc}</small></button>`).join('')}</div>
    <h4 class="sp-h">โฟลเดอร์งาน</h4>
    <p class="sheet-msg">จัดแชตที่เกี่ยวข้องกันไว้ด้วยกัน ตามลูกค้า โปรเจกต์ หรือหัวข้อ ทุกแชตใน Workspace ใช้คำสั่งและไฟล์อ้างอิงชุดเดียวกัน</p>
    <button type="button" class="ws-new" data-new>${ic('plus')}<span><b>New workspace</b><small>ตั้งชื่อก่อน แล้วค่อยเพิ่มคำสั่งและไฟล์ทีหลัง</small></span></button>
    <h4 class="sp-h">Start from a template</h4>
    <div class="ws-tpls">${WS_TPL.map((x, i) => `<button type="button" class="ws-tpl" data-tpl="${i}"><span class="ws-tpl-ic">${ic(x.e)}</span><b>${x.n}</b><small>${x.d}</small></button>`).join('')}</div>
    ${chat.folders.length ? '<h4 class="sp-h">Your workspaces</h4>' : ''}
    ${chat.folders.length > 5 ? '<input type="search" id="wsq" placeholder="Search workspaces" aria-label="Search workspaces">' : ''}
    <div class="ws-grid" id="wsl">${chat.folders.map(card).join('') || '<p class="muted">No workspaces yet</p>'}</div></div>`, (d, close) => {
    d.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { close(); ({ files: filesSheet, video: videoSheet, sched: schedSheet })[b.dataset.tool](); });
    d.querySelector('[data-new]').onclick = async () => {
      close(); const name = await promptSheet('Workspace name', '', { title: 'New workspace', ok: 'Create' }); if (!name?.trim()) return;
      const f = await api('/folders', { method: 'POST', body: { name } }).catch(x => { toast(x.message, 'bad'); return null; }); if (!f) return;
      await loadSide(); spaceSheet(f.id);
    };
    d.querySelectorAll('[data-tpl]').forEach(b => b.onclick = async () => {
      const x = WS_TPL[+b.dataset.tpl]; b.disabled = true;
      const f = await api('/folders', { method: 'POST', body: { name: x.n, instructions: x.i } }).catch(y => { toast(y.message, 'bad'); return null; }); if (!f) { b.disabled = false; return; }
      close(); await loadSide(); toast(`สร้าง ${x.n} แล้ว · แก้คำสั่งได้ที่ Instructions & files`, 'ok'); openChat(null, f.id); $('#sclose')?.click();
    });
    const q = d.querySelector('#wsq'); if (q) q.oninput = () => { d.querySelector('#wsl').innerHTML = chat.folders.filter(f => f.name.toLowerCase().includes(q.value.toLowerCase())).map(card).join(''); };
    d.querySelector('#wsl').onclick = e => { const b = e.target.closest('[data-sp]'); if (b) { close(); spaceSheet(+b.dataset.sp); } };
  });
}
function spaceSheet(id) {
  const f = chat.folders.find(x => x.id === id); if (!f) return;
  const cs = chat.chats.filter(c => c.folder_id === id);
  const mine = f.mine !== 0;
  sheet(f.name, `<div class="sheet-form">
    ${mine ? '' : `<p class="sheet-msg">${ic('users', 'sm')} Workspace ของทีม แชร์โดย ${esc(f.owner || '')} · ใช้คำสั่งและเอกสารอ้างอิงของทีมได้ แก้ไขได้เฉพาะเจ้าของ</p>`}
    <div class="sheet-acts" style="flex-wrap:wrap"><button type="button" class="btn blue" data-chat-new>${ic('plus', 'sm')} New chat here</button>${mine ? `<button type="button" class="btn out" data-cust>${ic('settings', 'sm')} Instructions &amp; files</button><button type="button" class="btn out" data-share hidden>${ic('users', 'sm')} <span>${f.shared ? 'เลิกแชร์กับทีม' : 'แชร์ให้ทีม'}</span></button>` : ''}</div>
    <h4 class="sp-h">Chats (${cs.length})</h4>
    <div class="spaces">${cs.map(c => `<div class="sp-row"><button type="button" class="opt" data-open="${c.id}"><span class="opt-t">${ic(c.pinned ? 'star' : 'msg', c.pinned ? 'bm-on' : '')}${esc(c.title.replace(/^\p{Extended_Pictographic}️?\s*/u, ''))}</span></button>${f.shared ? `<button type="button" class="btn out sm sp-tsh ${c.team_shared ? 'on' : ''}" data-tsh="${c.id}" aria-pressed="${!!c.team_shared}">${ic('users', 'sm')} <span>${c.team_shared ? 'Team can read' : 'Show to team'}</span></button>` : ''}</div>`).join('') || '<p class="muted">No chats in this space yet</p>'}</div>
    ${f.shared ? '<div id="tcs"></div>' : ''}
    ${mine ? `<button type="button" class="btn out sm sp-del" data-del>${ic('trash', 'sm')} Delete workspace</button>` : ''}</div>`, (d, close) => {
    d.querySelector('[data-chat-new]').onclick = () => { close(); $('#sclose')?.click(); openChat(null, id); };
    const cu = d.querySelector('[data-cust]'); if (cu) cu.onclick = () => { close(); folderSheet(id); };
    const sh = d.querySelector('[data-share]'); if (sh) { api('/team').then(r => { if (r.team) sh.hidden = false; }).catch(() => {}); sh.onclick = async () => { try { const r = await api('/folders/' + id + '/share', { method: 'POST', body: { on: !f.shared } }); f.shared = r.shared ? 1 : 0; sh.querySelector('span').textContent = f.shared ? 'เลิกแชร์กับทีม' : 'แชร์ให้ทีม'; toast(f.shared ? 'แชร์ให้ทีมแล้ว · สมาชิกใช้คำสั่งและเอกสารนี้ได้' : 'เลิกแชร์แล้ว', 'ok'); loadSide(); } catch (x) { toast(x.message, 'bad'); } }; }
    d.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { close(); $('#sclose')?.click(); openChat(+b.dataset.open); });
    d.querySelectorAll('[data-tsh]').forEach(b => b.onclick = async () => { // แชตใน Workspace ไม่อยู่ในแถบข้าง จึงเปิด/ปิดให้ทีมอ่านจากตรงนี้
      const c = chat.chats.find(x => x.id === +b.dataset.tsh); if (!c) return;
      try { await api('/chats/' + c.id, { method: 'PUT', body: { team_shared: c.team_shared ? 0 : 1 } }); c.team_shared = c.team_shared ? 0 : 1; b.classList.toggle('on', !!c.team_shared); b.setAttribute('aria-pressed', !!c.team_shared); b.querySelector('span').textContent = c.team_shared ? 'Team can read' : 'Show to team'; toast(c.team_shared ? 'ทีมอ่านแชตนี้ได้แล้ว' : 'ปิดไม่ให้ทีมเห็นแล้ว', 'ok'); } catch (x) { toast(x.message, 'bad'); }
    });
    if (f.shared) api('/folders/' + id + '/team-chats').then(l => { // แชตที่เพื่อนร่วมทีมเปิดให้อ่าน
      const box = d.querySelector('#tcs'), o = l.filter(c => !c.mine); if (!box) return;
      box.innerHTML = `<h4 class="sp-h">Team chats (${o.length})</h4><div class="spaces">${o.map(c => `<a class="opt" href="/share?team=${c.id}"><span class="opt-t">${ic('users')}${esc(c.title.replace(/^\p{Extended_Pictographic}️?\s*/u, ''))}</span><span class="opt-d">${esc(c.owner.split('@')[0])} · ${when(c.created_at)}</span></a>`).join('') || '<p class="muted">ยังไม่มีแชตที่ทีมเปิดให้อ่าน · กด Show to team ข้างแชตของคุณ</p>'}</div>`;
      box.querySelectorAll('a').forEach(a => a.onclick = e => { e.preventDefault(); close(); go(a.getAttribute('href')); });
    }).catch(() => {});
    const dl = d.querySelector('[data-del]'); if (dl) dl.onclick = async () => {
      close(); if (!await confirmSheet(`Delete the workspace "${f.name}"? Its chats move back to Chats; nothing is deleted.`, { title: 'Delete workspace', ok: 'Delete', danger: true })) return;
      await api('/folders/' + id, { method: 'DELETE' }); loadSide();
    };
  });
}
let SEL = null; // โหมดเลือกหลายรายการในแถบข้าง: Set ของ 'c<id>' (แชต) / 'w<id>' (งานบน Kyber Cloud) · null = ปิด
const selKey = it => { const a = it?.querySelector('a[data-chat], a[data-cwt]'); return a ? (a.dataset.cwt ? 'w' + a.dataset.cwt : 'c' + a.dataset.chat) : null; };
function selMode(on, first) { SEL = on ? new Set(first ? [first] : []) : null; drawSide(); }
async function selDelete() {
  const ks = [...SEL], cw = ks.filter(k => k[0] === 'w').length; if (!ks.length) return;
  if (!await confirmSheet(`ลบ ${ks.length} รายการที่เลือก? แชตย้ายเข้าถังขยะ กู้คืนได้ภายใน 30 วัน` + (cw ? ` · งานบน Kyber Cloud ${cw} งานจะถูกลบถาวร` : ''), { title: 'ลบที่เลือก', ok: 'Delete', danger: true })) return;
  let bad = 0;
  for (let i = 0; i < ks.length; i += 6) bad += (await Promise.allSettled(ks.slice(i, i + 6).map(k => api((k[0] === 'w' ? '/cowork/' : '/chats/') + k.slice(1), { method: 'DELETE' })))).filter(r => r.status === 'rejected').length; // ทีละ 6 กันชนลิมิตคำขอ
  const cur = ks.includes('c' + chat.id); SEL = null;
  if (cur) openChat(null); else await loadSide();
  toast(bad ? `ลบไม่สำเร็จ ${bad} จาก ${ks.length} รายการ` : `ลบแล้ว ${ks.length} รายการ`, bad ? 'bad' : 'ok');
}
// คำสั่งของแชตหนึ่ง (c = แถวใน chat.chats): เมนู ⋯ ในแถบข้าง และแผงลิมิตของหน้าตา V1
const chatActs = window.chatActs = {
  sel: c => { selMode(true, 'c' + c.id); },
  pin: async c => { await api('/chats/' + c.id, { method: 'PUT', body: { pinned: c.pinned ? 0 : 1 } }); loadSide(); toast(c.pinned ? 'Bookmark removed' : 'Bookmarked', 'ok'); },
  shr: async c => { const r = await api(`/chats/${c.id}/share`, { method: 'POST' });
    const link = `${location.origin}/share?t=${r.share_token}`;
    sheet('แชร์แชต', `<div class="sheet-form"><p class="sheet-msg">ใครที่มีลิงก์นี้สามารถอ่านแชตนี้ได้ (แก้ไขไม่ได้)</p><input readonly value="${esc(link)}" id="shl"><div class="sheet-acts"><button type="button" class="btn red" data-rev>Stop sharing</button><button type="button" class="btn blue" data-cp>Copy link</button></div></div>`, (d2, c2) => {
      d2.querySelector('[data-cp]').onclick = () => { navigator.clipboard?.writeText(link); c2(); toast('คัดลอกลิงก์แชร์แล้ว', 'ok'); };
      d2.querySelector('[data-rev]').onclick = async () => { await api(`/chats/${c.id}/share`, { method: 'DELETE' }); c2(); loadSide(); toast('ยกเลิกลิงก์แชร์แล้ว'); };
    });
  },
  tsh: async c => { try { await api('/chats/' + c.id, { method: 'PUT', body: { team_shared: c.team_shared ? 0 : 1 } }); loadSide(); toast(c.team_shared ? 'ปิดไม่ให้ทีมเห็นแล้ว' : 'ทีมอ่านแชตนี้ได้แล้ว', 'ok'); } catch (x) { toast(x.message, 'bad'); } },
  ins: c => { chatInsSheet(c.id, c.instructions || ''); },
  ren: async c => { const title = await promptSheet('ชื่อแชตใหม่', c.title, { title: 'เปลี่ยนชื่อแชต' }); if (title?.trim()) { await api('/chats/' + c.id, { method: 'PUT', body: { title } }); loadSide(); } },
  mv: c => { if (!chat.folders.length) return toast('No workspaces yet · create one from Workspace in the sidebar');
    sheet('Move to workspace', optHTML('', ic('x') + 'No workspace', 'แสดงในรายการ Chats', !c.folder_id)
      + chat.folders.map(f => optHTML(f.id, ic('folder') + esc(f.name), '', c.folder_id === f.id)).join(''), (fd, fclose) => {
      fd.querySelectorAll('[data-v]').forEach(x => x.onclick = async () => { fclose(); await api('/chats/' + c.id, { method: 'PUT', body: { folder_id: +x.dataset.v || null } }); loadSide(); toast('Moved', 'ok'); });
    });
  },
  cst: async c => { const x = await api(`/chats/${c.id}/cost`).catch(() => null); if (!x) return toast('โหลดไม่สำเร็จ', 'bad'); sheet('ต้นทุนแชตนี้', `<div class="sheet-form"><p style="margin:0">ตอบแล้ว <b>${x.replies}</b> ครั้ง · โทเคนเข้า <b>${kTok(x.tin)}</b> · โทเคนออก <b>${kTok(x.tout)}</b></p><p style="margin:0">ค่าใช้จ่ายโดยประมาณที่ราคาจ่ายตามใช้ (เครดิต/API): <b>฿${x.baht.toFixed(2)}</b></p><p class="muted" style="margin:0">ถ้าใช้ผ่านแพลน ค่านี้ไม่ถูกเรียกเก็บ แต่ใช้เทียบว่าแชตไหนกินลิมิตมาก ไม่นับ cache จึงสูงกว่าจริงเล็กน้อย</p></div>`); },
  arc: async c => { await api('/chats/' + c.id, { method: 'PUT', body: { archived: 1 } }); if (chat.id === c.id) openChat(null); else loadSide(); toast('เก็บถาวรแล้ว'); },
  del: async c => { await api('/chats/' + c.id, { method: 'DELETE' }); if (chat.id === c.id) openChat(null); else loadSide(); toast('ย้ายเข้าถังขยะแล้ว · แตะเพื่อกู้คืน', '', { onClick: async () => { await api(`/chats/${c.id}/restore`, { method: 'POST' }); loadSide(); } }); }, // อยู่ในถังขยะ 30 วัน จึงไม่ถามยืนยัน
  cmp: c => chatCompact(c.id), con: () => connInChat(), exp: () => exportMenu(),
};
async function chatCompact(id) { try { const r = await api(`/chats/${id}/compact`, { method: 'POST' }); toast(r.ok ? 'ย่อแชตแล้ว ข้อความเก่าถูกสรุปไว้' : 'แชตยังสั้นเกินกว่าจะย่อ', r.ok ? 'ok' : ''); if (r.ok && chat.id === id) chat.ctx = null; } catch (x) { toast(x.message, 'bad'); } head(); }
function drawSide() {
  const wn = $('#spcN'); if (wn) wn.textContent = chat.folders?.length ? chat.folders.length + (chat.folders.length > 1 ? ' workspaces' : ' workspace') + ' · เครื่องมือ' : 'เครื่องมือ + โฟลเดอร์งาน';
  const q = ($('#search')?.value || '').toLowerCase(), list = $('#list'); if (!list) return; Work.paint();
  const inCw = curMode() === 'cowork', cwId = inCw && typeof CW === 'object' ? CW.id : null; // งานบน Kyber Cloud อยู่ในรายการเดียวกับแชต (ไอคอนเมฆ) เรียงตามเวลา
  const item = c => c.cw ? `<div class="item ${c.id === cwId ? 'on' : ''}"><a href="/chat?mode=cowork&task=${c.id}" data-cwt="${c.id}">${c.status === 'running' ? '<span class="cw-dot"></span>' : ic('cloud', 'sm ci')}<span>${esc(c.title)}</span></a></div>` : `<div class="item ${c.id === chat.id && !inCw ? 'on' : ''}" data-id="${c.id}">${c.pinned ? `<button class="bm-star" data-unbm="${c.id}" aria-label="Remove bookmark" title="Remove bookmark">${ic('star', 'sm bm-on')}</button>` : ''}<a href="/chat?id=${c.id}" data-chat="${c.id}">${c.pinned ? '' : ic( { '🤖': 'server', '⏰': 'bell', '📥': 'inbox', '🎨': 'palette' }[[...c.title][0]] || (c.has_code ? 'code' : 'msg'), 'sm ci')}<span>${esc(c.title.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, ''))}</span></a>
    <button data-cmenu="${c.id}" aria-label="Chat options">${ic('more')}</button></div>`;
  const shown = [...chat.chats, ...(chat.cw || []).map(t => ({ ...t, cw: 1, created_at: t.updated_at }))].filter(c => c.title.toLowerCase().includes(q)).sort((a, b) => (b.created_at || 0) - (a.created_at || 0)), open = JSON.parse(localStorage.getItem('fopen') || '{}');
  const inSpace = c => !q && chat.folders.some(f => f.id === c.folder_id); // แชตใน Space แสดงเฉพาะในหน้า Spaces (ค้นหายังเจอ)
  const isUp = c => !q && !SEL && Work.has((c.cw ? 'w' : 'c') + c.id); // อยู่ใน "งานของคุณ" ข้างบนแล้ว (work.js) · ตอนค้นหาหรือเลือกหลายแชต แสดงครบในรายการเดียว
  const pinned = shown.filter(c => c.pinned && !inSpace(c) && !isUp(c));
  const recent = shown.filter(c => !c.pinned && !inSpace(c) && !isUp(c));
  list.innerHTML = (pinned.length ? `<div class="side-sub"><svg class="ic sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/></svg>Pinned</div>${pinned.map(item).join('')}` : '')
    + (recent.length && pinned.length ? '<div class="side-sub"><svg class="ic sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>Recent</div>' : '') + (recent.map(item).join('') || (shown.length ? '' : '<p class="muted" style="padding:8px 12px">No chats yet</p>'))
    + (q && chat.hits?.length ? `<div class="side-sub">ในข้อความ</div>${chat.hits.map(h => `<div class="item hit"><a href="/chat?id=${h.chat_id}" data-chat="${h.chat_id}">${ic('msg', 'sm ci')}<span><b>${esc(h.title)}</b><small>${esc(h.snippet)}</small></span></a></div>`).join('')}` : '');
  const items = [...list.querySelectorAll('.item:not(.hit)')], bar = $('#selbar');
  list.classList.toggle('selecting', !!SEL); items.forEach(it => it.classList.toggle('picked', !!SEL?.has(selKey(it))));
  if (bar) { bar.hidden = !SEL; $('#selb').hidden = !!SEL || !items.length; $('#seln').textContent = (SEL?.size || 0) + ' selected'; $('#seldel').disabled = !SEL?.size;
    $('#selb').onclick = () => selMode(true); $('#seldone').onclick = () => selMode(false); $('#seldel').onclick = selDelete;
    $('#selall').onclick = () => { const all = items.map(selKey).filter(Boolean); SEL = new Set(SEL.size === all.length ? [] : all); drawSide(); }; }
  if (!list._sel) { list._sel = 1; // แตะแถวตอนเลือก = ติ๊ก (ดักก่อนตัวเปิดแชต) · กดค้าง/คลิกขวา = เข้าโหมดเลือก
    list.addEventListener('click', e => { if (!SEL) return; const k = selKey(e.target.closest('.item:not(.hit)')); if (!k) return; e.preventDefault(); e.stopPropagation(); SEL.has(k) ? SEL.delete(k) : SEL.add(k); drawSide(); }, true);
    list.addEventListener('contextmenu', e => { const k = selKey(e.target.closest('.item:not(.hit)')); if (!k) return; e.preventDefault(); if (!SEL) selMode(true, k); });
  }
  list.querySelectorAll('details.folder').forEach(d => d.ontoggle = () => { const o = JSON.parse(localStorage.getItem('fopen') || '{}'); o[d.dataset.f] = d.open; localStorage.setItem('fopen', JSON.stringify(o)); });
  list.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const d = b.dataset;
    if (d.unbm) return setBookmark(+d.unbm, false);
    if (d.cmenu) {
      const c = chat.chats.find(x => x.id === +d.cmenu); if (!c) return;
      k4Pop(document.querySelector(`#list [data-cmenu="${c.id}"]`));
      sheet(c.title, optHTML('pin', ic('star') + (c.pinned ? 'Remove bookmark' : 'Bookmark chat'), 'แชตที่ติดดาวจะอยู่บนสุดของแถบข้าง')
        + optHTML('shr', ic('share') + 'Share link', c.share_token ? 'คัดลอกลิงก์ หรือปิดการแชร์' : 'สร้างลิงก์ให้คนอื่นอ่านได้อย่างเดียว')
        + (chat.folders.find(f => f.id === c.folder_id)?.shared ? optHTML('tsh', ic('users') + (c.team_shared ? 'Hide from team' : 'Show to team'), c.team_shared ? 'ทีมอ่านแชตนี้อยู่ กดเพื่อปิด' : 'ให้สมาชิกทีมใน Workspace นี้อ่านแชตนี้ได้ (แก้ไขไม่ได้)') : '')
        + optHTML('ren', ic('pen') + 'Rename', 'เปลี่ยนชื่อที่แสดงในแถบข้าง')
        + optHTML('ins', ic('settings') + 'Chat instructions', 'เช่น "ตอบเป็นภาษาอังกฤษ" หรือ "เป็นติวเตอร์คณิต" ใช้เฉพาะแชตนี้')
        + optHTML('mv', ic('folder') + 'Move to workspace', c.folder_id ? 'ย้ายหรือเอาออกจาก Workspace' : 'เก็บรวมกับคำสั่งและไฟล์ที่ใช้ร่วมกัน')
        + optHTML('cst', ic('dash') + 'Chat cost', 'Token ที่ใช้ และค่าใช้จ่ายโดยประมาณแบบจ่ายตามใช้')
        + optHTML('arc', ic('inbox') + 'Archive', 'Hide it from the list · restore it in Settings › Archive & trash')
        + optHTML('del', ic('trash') + 'Delete', 'Moves to the trash · can be restored for 30 days')
        + optHTML('sel', ic('check') + 'Select several', 'เลือกหลายแชตแล้วลบพร้อมกัน'), (sd, close) => {
        sd.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { close(); chatActs[b.dataset.v](c); });
      });
    }
    if (d.fren) folderSheet(+d.fren);
    if (d.fdel) { if (!await confirmSheet('ลบโฟลเดอร์นี้? แชตข้างในจะย้ายออกมา ไม่ถูกลบ', { title: 'ลบโฟลเดอร์', ok: 'Delete folder', danger: true })) return; await api('/folders/' + d.fdel, { method: 'DELETE' }); loadSide(); }
  };
}
// บล็อก ```image ที่ AI สั่งสร้างรูป → ซ่อนจากข้อความ แล้วให้หน้าเว็บสร้างรูปใต้คำตอบเอง
function parseImg(content, streaming) {
  let s = String(content || ''), prompt = '';
  let size = '';
  s = s.replace(/```image[ \t]*(\w*)[ \t]*\n([\s\S]*?)```/g, (_, z, b) => { if (!prompt) { prompt = b.trim().slice(0, 1500); size = IMG_SIZES[z] ? z : ''; } return ''; });
  const open = s.search(/```image/);
  if (open >= 0) s = s.slice(0, open);
  else if (streaming) s = s.replace(/`{1,3}(?:i(?:m(?:a(?:g(?:e)?)?)?)?)?$/, '');
  return { text: s.trim(), prompt, size };
}
async function reportMsg(m) {
  const reason = await promptSheet('บอกสั้นๆ ว่าคำตอบนี้มีปัญหาอะไร (ไม่เหมาะสม ผิดกฎหมาย ข้อมูลผิด ฯลฯ)', '', { title: 'รายงานคำตอบนี้', ok: 'Send', placeholder: 'เหตุผล' });
  if (reason == null) return;
  try { await api('/report', { method: 'POST', body: { message_id: m.id, reason } }); toast('ส่งรายงานแล้ว ขอบคุณครับ', 'ok'); } catch (x) { toast(x.message, 'bad'); }
}
async function remember(m, btn) {
  const text = await promptSheet('ให้ AI จำเรื่องนี้ไว้ในทุกแชต (แก้ได้)', m.content.replace(KD_RE, '').replace(FILE_RE, '').trim().slice(0, 300), { title: 'บันทึกความจำ', ok: 'Remember' });
  if (!text?.trim()) return;
  try { await api('/memories', { method: 'POST', body: { text } }); window.MEM?.stale(); btn.textContent = L4('จำแล้ว', 'Remembered'); btn.disabled = true; } catch (x) { toast(x.message, 'bad'); }
}
function exportMenu() {
  const title = chat.chats.find(c => c.id === chat.id)?.title || 'แชต Kyber';
  if (!chat.msgs.length) return toast('ยังไม่มีข้อความให้ส่งออก');
  sheet('ส่งออกแชต', optHTML('md', ic('filetext') + 'Markdown (.md)', 'บันทึกเป็นไฟล์ข้อความพร้อมจัดรูปแบบ')
    + optHTML('doc', ic('filetext') + 'Word (.doc)', 'เปิดแก้ต่อใน Word / Google Docs ได้ พร้อมหัวข้อ ตาราง และโค้ด')
    + optHTML('pdf', ic('download') + 'PDF (พิมพ์)', 'เปิดหน้าพิมพ์ / บันทึกเป็น PDF'), (d, close) => {
    d.querySelector('[data-v=doc]').onclick = () => { // Word เปิดไฟล์ HTML ที่ตั้งนามสกุล .doc ได้ตรง ๆ: ใช้คำตอบที่วาดแล้ว ตัดปุ่มออก
      close(); const box = $('#msgs').cloneNode(true); box.querySelectorAll('button, .acts, svg, script').forEach(x => x.remove());
      const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:'TH Sarabun New',Tahoma,sans-serif;font-size:14pt}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px}pre{background:#f4f4f4;padding:8px;font-family:Consolas,monospace;font-size:10pt}</style></head><body><h1>${esc(title)}</h1>${box.innerHTML}</body></html>`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + html], { type: 'application/msword' })); a.download = title.replace(/[\\/:*?"<>|]/g, '').slice(0, 60) + '.doc'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
    d.querySelector('[data-v=pdf]').onclick = () => { close(); document.body.classList.add('printing'); print(); setTimeout(() => document.body.classList.remove('printing'), 500); };
    d.querySelector('[data-v=md]').onclick = () => {
      close();
  const md_ = `# ${title}\n\n` + chat.msgs.map(m => m.role === 'user' && m.content.startsWith(BG_RES)
    ? `## ${L4('ผลงานเบื้องหลัง', 'Background results')}\n\n${bgParts(m.content).map(x => `### ${x.title} (${bgWord(x.status)})\n\n${[x.error, x.text].filter(Boolean).join('\n\n')}`).join('\n\n')}` : m.role === 'user'
    ? `## คุณ\n\n${m.content.replace(KD_RE, '').replace(FILE_RE, (_, n) => `\n[ไฟล์] ${n}`).trim()}`
    : `## AI${m.model ? ` (${m.model})` : ''}\n\n${hideMarks(m.content).trim()}${m.sources?.length ? '\n\nแหล่งที่มา:\n' + m.sources.map(s => `- [${s.title}](${s.url})`).join('\n') : ''}`).join('\n\n---\n\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md_], { type: 'text/markdown' }));
  a.download = title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) + '.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  });
}
async function genImage(auto, silent, size) { // size = sq/land/port (AI เลือกได้ผ่าน generate_image) · ไม่ส่ง = ตามที่ผู้ใช้เลือกไว้ // auto = คำบรรยายที่ AI เขียนเอง (silent: ไม่มีข้อความฝั่งผู้ใช้)
  if (chat.busy) return;
  const t = $('#t'), prompt_ = typeof auto === 'string' ? auto : t.value.trim() || await promptSheet('บรรยายรูปที่ต้องการสร้าง', '', { title: 'สร้างรูปด้วย AI', placeholder: 'เช่น แมวส้มใส่แว่นกันแดด สไตล์อนิเมะ', ok: 'Generate image' });
  if (!prompt_?.trim()) return;
  if (!silent) { t.value = ''; t.style.height = 'auto'; $('#e').textContent = ''; chat.msgs.push({ role: 'user', content: '🎨 ' + prompt_ + (chat.images.length ? ` (รูปอ้างอิง ${Math.min(chat.images.length, 16)} รูป)` : '') }); appendMsg(chat.msgs.at(-1)); }
  const ai = { role: 'assistant', content: '', model: 'สร้างรูป', streaming: true }; chat.msgs.push(ai); appendMsg(ai);
  setBusy(true);
  const refs = silent ? [] : chat.images.slice(0, 16); if (refs.length) { chat.images = []; drawThumbs(); } // รูปที่แนบไว้ = รูปอ้างอิง (สูงสุด 16)
  try { const r = await api('/image', { method: 'POST', body: { prompt: prompt_, chat_id: chat.id, silent: !!silent, size: IMG_SIZES[size && IMG_SIZES[size] ? size : imgSize()][0], ...(refs.length ? { images: refs } : {}) } }); ai.content = `![${prompt_.slice(0, 80).replace(/[\[\]\s]+/g, ' ').trim()}](${r.src})`; setUsage(r.usage); }
  catch (x) { if (silent) chat.msgs.pop(); else { chat.msgs.splice(-2, 2); t.value = prompt_; if (refs.length) { chat.images = refs; drawThumbs(); } } showErr(x.message); }
  ai.streaming = false; setBusy(false); renderAll();
}

// ---------- APK: แปลงไฟล์ไบนารีของแอป Android ให้ AI อ่านได้ (ทำในเบราว์เซอร์) ----------
// AndroidManifest.xml / res/*.xml เป็น binary XML (AXML) → XML ข้อความ · classes*.dex → รายชื่อคลาส
function axmlToText(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), u16 = o => v.getUint16(o, true), u32 = o => v.getUint32(o, true);
  if (buf.length < 8 || u16(0) !== 3) return null;
  let strs = [], ids = [], out = [], depth = 0, open = false; const ns = new Map();
  const S = i => i === 0xffffffff ? '' : strs[i] ?? '';
  const esc_ = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const val = (type, data, raw) => raw !== 0xffffffff ? S(raw) : type === 3 ? S(data) : type === 0x12 ? String(data !== 0) : type === 0x10 ? String(data | 0) : type === 0x11 ? '0x' + data.toString(16) : type === 1 ? '@0x' + data.toString(16).padStart(8, '0') : type === 2 ? '?0x' + data.toString(16).padStart(8, '0') : type === 4 ? String(new Float32Array(new Uint32Array([data]).buffer)[0]) : type === 5 ? (data >> 8) + ['px', 'dp', 'sp', 'pt', 'in', 'mm'][data & 15] : '0x' + data.toString(16);
  for (let o = u16(2); o + 8 <= buf.length;) {
    const type = u16(o), size = u32(o + 4); if (!size) break;
    if (type === 1) { // string pool
      const n = u32(o + 8), utf8 = (u32(o + 16) & 256) !== 0, start = o + u32(o + 20);
      for (let i = 0; i < n; i++) {
        let p = start + u32(o + u16(o + 2) + i * 4);
        if (utf8) { p += (buf[p] & 128) ? 2 : 1; let len = buf[p]; if (len & 128) { len = ((len & 127) << 8) | buf[p + 1]; p += 2; } else p++; strs.push(new TextDecoder().decode(buf.subarray(p, p + len))); }
        else { let len = u16(p); if (len & 0x8000) { len = ((len & 0x7fff) << 16) | u16(p + 2); p += 4; } else p += 2; let t = ''; for (let k = 0; k < len; k++) t += String.fromCharCode(u16(p + k * 2)); strs.push(t); }
      }
    } else if (type === 0x180) { for (let p = o + 8; p < o + size; p += 4) ids.push(u32(p)); }
    else if (type === 0x100) ns.set(S(u32(o + 20)), S(u32(o + 16)));
    else if (type === 0x102) {
      if (open) out[out.length - 1] += '>';
      const name = S(u32(o + 20)), aStart = u16(o + 24), aSize = u16(o + 26), n = u16(o + 28), attrs = [];
      for (let k = 0; k < n; k++) {
        const p = o + 16 + aStart + k * aSize, an = u32(p + 4), pre = ns.get(S(u32(p)));
        attrs.push(` ${pre ? pre + ':' : ''}${S(an) || 'attr_0x' + (ids[an] ?? 0).toString(16)}="${esc_(val(buf[p + 15], u32(p + 16), u32(p + 8)))}"`);
      }
      out.push('  '.repeat(depth) + `<${name}${out.length ? '' : [...ns].map(([u, pf]) => ` xmlns:${pf}="${u}"`).join('')}${attrs.join('')}`); depth++; open = true;
    } else if (type === 0x103) { depth--; if (open) { out[out.length - 1] += ' />'; open = false; } else out.push('  '.repeat(depth) + `</${S(u32(o + 20))}>`); }
    else if (type === 0x104) { if (open) { out[out.length - 1] += '>'; open = false; } out.push('  '.repeat(depth) + esc_(S(u32(o + 16)))); }
    o += size;
  }
  return out.join('\n');
}
function dexClasses(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), u32 = o => v.getUint32(o, true);
  if (String.fromCharCode(...buf.subarray(0, 3)) !== 'dex') return null;
  const strOff = u32(0x3c), typeOff = u32(0x44), n = u32(0x60), clsOff = u32(0x64), dec = new TextDecoder();
  const str = i => { let p = u32(strOff + i * 4); while (buf[p] & 128) p++; p++; let e = p; while (buf[e]) e++; return dec.decode(buf.subarray(p, e)); };
  const out = [];
  for (let i = 0; i < n; i++) out.push(str(u32(typeOff + u32(clsOff + i * 32) * 4)).replace(/^L|;$/g, '').replace(/\//g, '.'));
  return out.sort();
}
async function apkFiles(f) {
  await lib('jszip'); const z = await JSZip.loadAsync(f), files = {}, bin = [];
  for (const e of Object.values(z.files)) {
    if (e.dir) continue; const nm = e.name;
    if (/\.xml$/i.test(nm)) { const b = await e.async('uint8array'), t = axmlToText(b); if (t != null) { files[nm] = t; continue; } const s = new TextDecoder().decode(b); if (!s.includes('\u0000')) { files[nm] = s; continue; } }
    else if (/(^|\/)classes\d*\.dex$/.test(nm)) { const c = dexClasses(await e.async('uint8array')); if (c) { const own = c.filter(x => !/^(android|androidx|kotlin|kotlinx|com\.google|org\.jetbrains|okhttp3|okio|retrofit2|io\.reactivex|dagger|javax)\./.test(x)); files[nm + '.classes.txt'] = `${c.length} คลาส (ไม่รวมไลบรารีทั่วไป ${own.length} คลาส)\n\n# คลาสของแอป\n${own.slice(0, 20000).join('\n')}`; continue; } }
    else if (/\.(xapk|apk)$/i.test(nm)) { bin.push(nm + ' (APK ย่อย: แตกแล้วแนบแยก)'); continue; }
    else if (TEXT_EXT.test(nm) || /\.(properties|json|txt|smali|js|html|css|cfg|ini)$/i.test(nm)) { const t = await e.async('string'); if (!t.includes('\u0000')) { files[nm] = t; continue; } }
    bin.push(nm);
  }
  if (!Object.keys(files).length) throw new Error('อ่าน APK นี้ไม่ได้ (ไฟล์เสียหรือเข้ารหัส)');
  return { files, bin };
}
async function zipTexts(blob) { // ไฟล์ข้อความใน zip + บรรทัดหัวที่บอก AI ว่ามีอะไรบ้าง
  await lib('jszip'); const z = await JSZip.loadAsync(blob), files = {}, bin = [];
  for (const e of Object.values(z.files)) {
    if (e.dir || /(^|\/)(__MACOSX|node_modules|\.git|dist|build|\.next|vendor)\/|\.DS_Store$/.test(e.name)) continue;
    const t = TEXT_EXT.test(e.name) || !/\.[a-z0-9]+$/i.test(e.name.split('/').pop()) ? await e.async('string') : null;
    if (t == null || t.includes('\u0000')) bin.push(e.name); else files[e.name] = t;
  }
  return { files, head: `[zip: ${Object.keys(files).length} ไฟล์ข้อความ${bin.length ? `, ไฟล์อื่น ${bin.length} ไฟล์ (ไม่ได้อ่าน): ${bin.slice(0, 30).join(', ')}` : ''}]` };
}
// ต้นฉบับของแบบฟอร์ม PDF/Word: ข้อความที่ถอดออกมากรอกกลับลงไฟล์ไม่ได้ จึงส่งตัวไฟล์ขึ้นเก็บ 30 วันให้เครื่องมือกรอกฟอร์มใช้ (src/office.js)
// ส่งเฉพาะไฟล์ที่ดูเป็นแบบฟอร์ม (มีช่องให้กรอก) หรือเมื่อผู้ใช้พิมพ์ว่าจะกรอก · เอกสารทั่วไปไม่เก็บต้นฉบับ
const ORIG_MAX = 6e6, FORM_ASK = /กรอก|แบบฟอร์ม|ฟอร์ม|\bfill\b|\bforms?\b/i, FORM_NAME = /ฟอร์ม|ใบสมัคร|คำร้อง|คำขอ|\bforms?\b|application/i;
const formish = (t, name = '') => (t.match(/[.…_]{5,}(?![.…_]|\s*\d{1,3}\s*(?:\n|$))/g) || []).length > 2 || (t.match(/[☐□]|\(\s{2,}\)/g) || []).length > 1 || FORM_NAME.test(name.replace(/_/g, ' '));
// คำขอที่ต้องทำบนไฟล์ต้นฉบับ: แก้ใน Word ให้ (edit_word) ออกเอกสารตามรายชื่อ (mail_merge) จัดเล่ม (format_thesis) และงาน PDF (pdf_kit) · คำชุดเดียวกับ src/officetools.js (เทสต์เทียบว่าตรงกัน)
const WORD_ASK = /แก้|ตรวจ|ปรับ|เพิ่ม|ตัด|ลบ|เปลี่ยน|แทน|รีวิว|คอมเมน|ความเห็น|พิสูจน์อักษร|เกลา|คำผิด|\b(?:edit|fix|correct|revise|review|proof ?read|comments?|track(?:ed)?|redline|rewrite|reword|change|replace|insert|remove|delete|improve|polish)\b/i, PDF_ASK = /รวม|แยก|แบ่ง|ตัด|ลบ|หมุน|กลับหัว|เรียง|สลับ|จัดหน้า|ลดขนาด|บีบ|ย่อ|เล็กลง|ใหญ่(?:ไป|เกิน)|ปิดบัง|ปกปิด|เซ็?นเซอร์|ถมดำ|ข้อมูลส่วนตัว|เลขบัตร|\b(?:merge|combine|join|split|extract|rotate|turn|reorder|remove|delete|compress|shrink|smaller|reduce|too (?:big|large)|redact|censor|anonymi[sz]e|black ?out|personal (?:data|info\w*)|pdpa)\b/i, MERGE_ASK = /จดหมายเวียน|เมล\s?เมิร์จ|เกียรติบัตร|วุฒิบัตร|ใบประกาศ|ประกาศนียบัตร|หลาย(?:ฉบับ|ใบ|คน|ราย)|ทุก(?:คน|ราย|แถว)|(?:คน|ราย)ละ|ทีละ(?:คน|ฉบับ|ใบ)|รายชื่อ|เทมเพลต|ต้นแบบ|\b(?:mail ?merge|certificates?|templates?|everyone|for (?:each|every)|one (?:per|for each)|name list)\b/i, BOOK_ASK = /(?:จัด|ตรวจ|ปรับ|ทำ|แก้|เช็?[คก])\s?(?:รูป(?:แบบ)?|ฟอร์แมต)?เล่ม|รูป(?:แบบ)?เล่ม|(?:จัด|ตรวจ|ปรับ|แก้|เช็?[คก])\s?(?:หน้ากระดาษ|รูปแบบ|ฟอร์แมต|ระยะ)|จัดหน้า|(?:ตั้ง|กั้น|ขอบ)\s?(?:ซ้าย|ขวา|บน|ล่าง)|วิทยานิพนธ์|สารนิพนธ์|ปริญญานิพนธ์|ดุษฎีนิพนธ์|ภาคนิพนธ์|คู่มือ(?:การ)?(?:เขียน|พิมพ์|ทำ|จัด|วิทยา|ของ)|สารบัญ|ขอบกระดาษ|ระยะขอบ|เลขหน้า|ตามแบบมหาวิทยาลัย|\b(?:thesis|dissertation|format(?:ting)?|margins?|table of contents|page numbers?|university manual)\b/i;
const origAsk = (name, said) => FORM_ASK.test(said) || (/\.pdf$/i.test(name) ? PDF_ASK.test(said) : WORD_ASK.test(said) || MERGE_ASK.test(said) || BOOK_ASK.test(said));
async function origUp(f, later) { if (window.DEMO || f.size > (/\.pptx$/i.test(f.name) ? 12e6 : /\.(?:pdf|docx)$/i.test(f.name) ? 20e6 : ORIG_MAX)) return ''; try { const fd = new FormData(); fd.append('file', f); if (later) { fd.append('chat', later.chat); fd.append('name', later.name); } return (await api('/orig', { method: 'POST', body: fd })).id || ''; } catch { return ''; } }
const origNote = (id, plain) => !id ? '' : plain ? `[ไฟล์ต้นฉบับ orig_id=${id} · แก้หรือจัดการในไฟล์เดิมได้ด้วย ${/pdf$/.test(id) ? 'pdf_kit' : 'edit_word mail_merge format_thesis'}]\n` : `[ไฟล์ต้นฉบับ form_id=${id} · ถ้าผู้ใช้ให้กรอกแบบฟอร์มนี้ ใช้ fill_form]\n`;
/** ก่อนส่ง: สั่งให้กรอกแต่ไฟล์ที่แนบยังไม่ได้เก็บต้นฉบับ → เก็บตอนนี้ */
const origDue = () => { const said = $('#t')?.value || ''; return chat.files.filter(f => f.raw && f.text != null && !f.orig && origAsk(f.name, said)); };
async function origAll(list) { const form = FORM_ASK.test($('#t')?.value || ''); await Promise.all(list.map(async f => { f.orig = await origUp(f.raw) || '-'; if (f.orig !== '-') f.text = origNote(f.orig, !form) + f.text; })); }
/** ไฟล์ที่แนบไว้ในข้อความก่อน ๆ แล้วเพิ่งขอให้แก้: ตัวไฟล์ยังอยู่ในหน้านี้ ส่งต้นฉบับตามไปผูกกับแชต · จับคู่ด้วยชื่อกับเนื้อไฟล์ กันหยิบไฟล์ชื่อซ้ำจากแชตอื่น */
const RAW_KEPT = [], origLate = () => { const said = $('#t')?.value || '', id = chat.id; if (!id || !RAW_KEPT.length) return []; const all = chat.msgs.filter(m => m.role === 'user').map(m => String(m.content || '')); return RAW_KEPT.filter(r => !r.chats.has(id) && origAsk(r.name, said) && all.some(t => { const i = t.indexOf(`[[file:${r.name}]]\n`); return i >= 0 && !t.startsWith('[ไฟล์ต้นฉบับ', i + r.name.length + 10) && t.includes(r.head, i); })); };
async function origLateUp(list) { const chatId = chat.id; await Promise.all(list.map(async r => { r.chats.add(chatId); await origUp(r.f, { chat: chatId, name: r.name }); })); }
async function readFile(f, item) {
  const n = f.name.toLowerCase(); let text;
  if (f.size > (/\.(apk|aab|xapk|apks)$/.test(n) ? 300e6 : RAW_MAX)) throw new Error(/\.(apk|aab|xapk|apks)$/.test(n) ? 'APK ใหญ่เกิน 300MB' : 'ไฟล์ใหญ่เกิน 20MB');
  if (n.endsWith('.pdf')) {
    const pdf = await (await pdfLib()).getDocument({ data: await f.arrayBuffer(), cMapUrl: PDFJS + 'cmaps/', cMapPacked: true }).promise;
    const pages = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 300); i++) {
      const c = await (await pdf.getPage(i)).getTextContent();
      pages.push(`--- หน้า ${i} ---\n` + c.items.map(x => x.str + (x.hasEOL ? '\n' : '')).join('').replaceAll('\0', '')); // ตัวที่ฟอนต์ไม่บอกว่าคืออะไรมาเป็น NUL: ฐานข้อมูลอ่านข้อความถึงแค่ตรงนั้น
    }
    text = pages.join('\n');
    const scan = !text.replace(/--- หน้า \d+ ---/g, '').trim(), form = item && (scan || formish(text, f.name) || await pdf.getFieldObjects?.().catch(() => null));
    if (form) item.orig = await origUp(f);
    if (scan) { if (!item?.orig) throw new Error('PDF นี้เป็นภาพสแกน ไม่มีข้อความให้อ่าน ลองแคปหน้าจอแล้วแนบเป็นรูปแทน'); text = `[PDF นี้เป็นภาพสแกน ${pdf.numPages} หน้า ไม่มีข้อความให้อ่าน · ถ้าผู้ใช้ให้กรอกแบบฟอร์มนี้ fill_form จะส่งภาพหน้าเอกสารมาให้ดู]`; }
    text = origNote(item?.orig) + text;
  } else if (/\.(apk|aab|xapk|apks)$/.test(n)) { // APK: แปลง Manifest/layout/dex ให้อ่านได้ แล้วเก็บแบบ zip ให้ AI เปิดทีละไฟล์ (ไม่ส่งตัว APK ขึ้นเซิร์ฟเวอร์)
    const { files, bin } = await apkFiles(f), list = Object.keys(files);
    const head = `[apk: ${f.name} · ${list.length} ไฟล์ที่อ่านได้ (Manifest/resource แปลงจากไบนารีแล้ว, dex เป็นรายชื่อคลาส)${bin.length ? `, ไฟล์ไบนารีอื่น ${bin.length} ไฟล์: ${bin.slice(0, 40).join(', ')}${bin.length > 40 ? '…' : ''}` : ''}] · แก้แล้วแพ็กกลับ/เซ็น APK ต้องทำในแอป Kyber บนคอม (Agent มีเครื่องมือ android_tools)`;
    let id = null;
    try { const zz = new JSZip(); for (const p of list) zz.file(p, files[p]); const fd = new FormData(); fd.append('zip', new File([await zz.generateAsync({ type: 'blob', compression: 'DEFLATE' })], f.name + '.zip')); fd.append('files', JSON.stringify(files)); id = (await api('/zipref', { method: 'POST', body: fd })).id; }
    catch (x) { if (!/R2|501/.test(x.message)) throw x; }
    text = id ? `${head} [[zipref:${id}]]\nรายชื่อไฟล์ (AI เปิดอ่านเองได้):\n` + list.slice(0, 1500).map(p => `${p} · ${files[p].length.toLocaleString()} ตัวอักษร`).join('\n') : head + '\n\n' + list.map(p => `===== ${p} =====\n${files[p]}`).join('\n\n');
  } else if (n.endsWith('.zip')) { // zip: แตกในเบราว์เซอร์ · ส่งเก็บที่เซิร์ฟเวอร์ แล้วแนบแค่รายชื่อไฟล์ AI เปิดอ่านเองทีละไฟล์ (รับโปรเจกต์ใหญ่ได้)
    if (f.size > 25e6) throw new Error('zip ต้องไม่เกิน 25MB');
    const { files, head } = await zipTexts(f), list = Object.keys(files); if (!list.length) throw new Error('ไม่พบไฟล์ข้อความหรือโค้ดใน zip');
    let id = null;
    try { const fd = new FormData(); fd.append('zip', f); fd.append('files', JSON.stringify(files)); id = (await api('/zipref', { method: 'POST', body: fd })).id; }
    catch (x) { if (!/R2|501/.test(x.message)) throw x; } // เซิร์ฟเวอร์ไม่มีที่เก็บ: แนบทั้งก้อนแบบเดิม
    text = id ? `${head} [[zipref:${id}]]\nรายชื่อไฟล์ (AI เปิดอ่านเองได้):\n` + list.slice(0, 1500).map(p => `${p} · ${files[p].length.toLocaleString()} ตัวอักษร`).join('\n') + (list.length > 1500 ? `\n…และอีก ${list.length - 1500} ไฟล์` : '')
      : head + '\n\n' + list.map(p => `===== ${p} =====\n${files[p]}`).join('\n\n');
  } else if (n.endsWith('.docx')) {
    await lib('mammoth'); const ab = await f.arrayBuffer(); text = (await mammoth.extractRawText({ arrayBuffer: ab })).value;
    const mdx = await mammoth.convertToMarkdown?.({ arrayBuffer: ab }).then(r => r.value.replace(/\\([.()\-#*_!])/g, '$1')).catch(() => null); if (item && formish(text, f.name)) item.orig = await origUp(f); text = ufNote(await ufUpload(f.name, 'doc', { md: mdx || text })) + origNote(item?.orig) + text;
  } else if (n.endsWith('.pptx')) { // ข้อความของทุกสไลด์ + ต้นฉบับให้ check_slides เปิดดูเป็นภาพและแก้ในไฟล์เดิม
    await lib('jszip'); const z = await window.JSZip.loadAsync(f).catch(() => null), no = p => +/(\d+)\.xml$/.exec(p)[1], S = z ? Object.keys(z.files).filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a, b) => no(a) - no(b)) : []; if (!S.length) throw new Error('เปิดไฟล์สไลด์นี้ไม่ได้ (ไฟล์เสียหรือใส่รหัสผ่าน)');
    text = (await Promise.all(S.map(async (p, i) => `--- สไลด์ ${i + 1} ---\n` + [...new DOMParser().parseFromString(await z.file(p).async('string'), 'application/xml').getElementsByTagNameNS('*', 'p')].map(q => [...q.getElementsByTagNameNS('*', 't')].map(t => t.textContent).join('')).filter(t => t.trim()).join('\n')))).join('\n\n');
    if (item) item.orig = await origUp(f); text = (item?.orig ? `[ไฟล์ต้นฉบับ slides_id=${item.orig} · ดูหน้าตาและแก้การจัดหน้าของสไลด์ด้วย check_slides]\n` : '') + text;
  } else if (/\.ppt$/.test(n)) { throw new Error('ไฟล์ .ppt แบบเก่ายังอ่านไม่ได้ เปิดใน PowerPoint แล้วบันทึกเป็น .pptx ก่อน');
  } else if (/\.(xlsx|xlsm|xls|ods)$/.test(n)) {
    await lib('xlsx'); const wb = wbRead(await f.arrayBuffer());
    text = wb.SheetNames.map(s => `--- ชีต ${s} ---\n` + XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n');
    if (/\.xlsx?$|\.xlsm$|\.ods$/.test(n)) text = ufNote(await ufUpload(f.name.replace(/\.(xls|xlsm|ods)$/i, '.xlsx'), 'sheet', wbBook(wb))) + text; // เก็บเข้าบัญชี: AI แก้ไฟล์นี้ได้ตรง ๆ
  } else if (TEXT_EXT.test(n) || f.type.startsWith('text/') || /json|xml|javascript/.test(f.type) || !n.includes('.') || /^(dockerfile|makefile|\.\w+)$/.test(n)) {
    text = await f.text();
    if (text.includes('\u0000')) throw new Error('ไฟล์นี้ไม่ใช่ข้อความ');
  } else throw new Error('ยังไม่รองรับไฟล์ชนิดนี้ (รองรับ โค้ด/ข้อความ, PDF, Word, Excel, PowerPoint, zip, รูป)');
  return fileCut(text);
}
const AUDIO_MAX_S = 300;
// ข้อความที่วางยาวเกินช่องพิมพ์ → ไฟล์แนบ · โหมด Agent กับโมเดลสร้างรูปใช้ไฟล์แนบไม่ได้ จึงคงเป็นข้อความ
function pasteFile(text) {
  if (agentOn() || isImgMode() || chat.mk) return false;
  if (!pasteInto(chat.files, text)) return false; drawThumbs(); draft.keep(); return true;
}
// กันพลาดตอนกดส่ง: ข้อความในช่องยาวเกิน (วางหลายครั้ง พิมพ์ด้วยเสียง หรือเพิ่งปิดโหมด Agent) = เก็บเป็นไฟล์ แทนที่จะขึ้น error
function longText() { const t = $('#t'), v = t.value.trim(); if (v.length <= PASTE_MAX || !pasteFile(v)) return; t.value = ''; t.oninput?.(); pasteSaid(v.length); }
async function addFiles(list) {
  $('#e').textContent = '';
  if (chat.mk) { const pics = [...list].filter(f => f.type.startsWith('image/') && !/\.svg$/i.test(f.name)); if (pics.length < list.length) showErr(L4('โหมดนี้แนบได้เฉพาะรูป JPG หรือ PNG', 'Only JPG or PNG pictures can be attached here')); return pics.length ? chat.mk.addPics(pics) : undefined; }
  for (const f of list) {
    if (f.type.startsWith('audio/') || /\.(mp3|m4a|wav|aac|ogg|opus|flac)$/i.test(f.name)) {
      if (curModel()?.audio && typeof meetDecode === 'function') { // Gemini: ฟังไฟล์เสียงในแชตได้เลย (ไม่เกิน 5 นาที) · ยาวกว่านั้นหรือโมเดลอื่น: ถอดเป็นบันทึกประชุม
        try { const x = await meetDecode(f); if (x.length <= MEET_RATE * AUDIO_MAX_S) { const d = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(meetWav(x)); }); chat.audio = [{ name: f.name.replace(/[\[\]\r\n]/g, '').slice(0, 120) || 'audio', data: d, s: Math.round(x.length / MEET_RATE) }]; drawThumbs(); continue; } toast('ไฟล์ยาวเกิน 5 นาที ใช้ถอดเสียงเป็นบันทึกประชุมแทน'); }
        catch { showErr('เปิดไฟล์เสียงนี้ไม่ได้ ลองไฟล์ mp3, m4a หรือ wav'); continue; }
      }
      if (typeof meetFileSheet === 'function') { meetFileSheet(f); continue; }
    }
    if (f.type.startsWith('image/') && !/\.svg$/i.test(f.name)) {
      const cm = curModel(), isGen = cm?.provider === 'image';
      if (!cm?.vision && !isGen) { showErr('โมเดลนี้อ่านรูปไม่ได้ เลือกโมเดลที่อ่านรูปได้ เช่น Claude หรือโมเดลสร้างรูป (ใช้เป็นรูปอ้างอิง)'); continue; }
      if (chat.images.length >= IMG_MAX) { showErr(`แนบรูปได้สูงสุด ${IMG_MAX} รูป`); continue; }
      try { // ย่อไม่เกิน 1280px ก่อนส่ง (รูปอ้างอิงของโมเดลสร้างรูปเก็บละเอียดกว่า 2048px)
        const maxPx = isGen ? 2048 : 1280, bmp = await createImageBitmap(f), s = Math.min(1, maxPx / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
        const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height);
        const u = isGen ? c.toDataURL('image/jpeg', 0.9) : picData(c, 0.85, chat.images.length < 3 ? f.type : 'jpeg'); chat.images.push(u); if (!isGen && s < 1) PIC_RAW.set(u, f);
      } catch { showErr('อ่านรูปนี้ไม่ได้ ลองใช้ JPG หรือ PNG'); }
      continue;
    }
    if (chat.files.length >= FILES_MAX) { showErr(`แนบไฟล์ได้สูงสุด ${FILES_MAX} ไฟล์`); continue; }
    const item = { name: f.name.replace(/[\[\]\r\n]/g, '').slice(0, 120) || 'file', text: null };
    chat.files.push(item); drawThumbs();
    if (/\.(pdf|docx)$/i.test(f.name)) item.raw = f;
    try { item.text = await readFile(f, item); if (item.raw) { RAW_KEPT.unshift({ name: item.name, f, head: item.text.replace(/^(?:\[(?:ไฟล์นี้บันทึกในบัญชีแล้ว|ไฟล์ต้นฉบับ)[^\n]*\]\n)+/, '').slice(0, 300), chats: new Set() }); RAW_KEPT.length = Math.min(RAW_KEPT.length, 12); } } catch (x) { chat.files.splice(chat.files.indexOf(item), 1); showErr(`${item.name}: ${x.message}`); }
    drawThumbs();
  }
  drawThumbs();
}
function drawThumbs() {
  const box = $('#thumbs'); if (!box) return;
  box.innerHTML = chat.images.map((d, i) => `<div class="thumb"><img src="${d}" alt=""><button data-rm="${i}" aria-label="ลบรูป">${ic('x')}</button></div>`).join('')
    + (chat.audio || []).map(a => `<div class="fchip">${ic('mic')}<span>${esc(a.name)}</span><small>${Math.floor(a.s / 60)}:${String(a.s % 60).padStart(2, '0')}</small><button data-rma aria-label="ลบไฟล์เสียง">${ic('x')}</button></div>`).join('')
    + chat.files.map((f, i) => `<div class="fchip">${ic('filetext')}<button type="button" class="fopen" data-vf="${i}" title="${L4('ดูข้อความในไฟล์', 'See the text')}">${esc(f.name)}</button><small>${f.text == null ? 'กำลังอ่าน...' : tok(f.text.length)}</small><button data-rmf="${i}" aria-label="ลบไฟล์">${ic('x')}</button></div>`).join('');
  box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { chat.images.splice(+b.dataset.rm, 1); drawThumbs(); });
  box.querySelectorAll('[data-rma]').forEach(b => b.onclick = () => { chat.audio = []; drawThumbs(); });
  box.querySelectorAll('[data-rmf]').forEach(b => b.onclick = () => { chat.files.splice(+b.dataset.rmf, 1); drawThumbs(); draft.keep(); });
  box.querySelectorAll('[data-vf]').forEach(b => b.onclick = () => { const f = chat.files[+b.dataset.vf]; if (f?.text != null) fileSheet(f.name, f.text); });
  goIcon(); estSoon();
}
// ไฟล์ที่ AI เขียน (```lang file=path) → ปุ่มดาวน์โหลด .zip
// ถ้าก่อนหน้านี้แนบ zip โปรเจกต์มา: เอาไฟล์ข้อความทั้งหมดจาก zip นั้นเป็นฐาน แล้วทับด้วยไฟล์ที่ AI แก้ = ได้โปรเจกต์ครบทั้งก้อน
const fileBlocks = s => [...String(s || '').matchAll(/```([^\n]*?\bfile=\S[^\n]*)\n([\s\S]*?)```/g)].map(x => ({ path: blockFile(x[1]).replace(/^\/+|\.\.\//g, ''), text: x[2] })).filter(x => x.path);
function baseZip(i) { // zip ล่าสุดก่อนคำตอบ i: { name, files: Map(path → text) } · zip ที่ Python ทำใช้เป็นฐานเฉพาะเมื่อมีไฟล์ที่คำตอบนี้แก้ (อาจเป็น zip รายงานที่ไม่เกี่ยวกับโปรเจกต์)
  const want = fileBlocks(chat.msgs[i].content).map(f => f.path), has = body => /\n…และอีก \d+ ไฟล์/.test(body) || body.split('\n').some(p => p && want.some(w => p === w || p.endsWith('/' + w) || w.endsWith('/' + p)));
  for (let k = i - 1; k >= 0; k--) {
    const m = chat.msgs[k]; if (m.role !== 'user') continue;
    for (const f of [...String(m.content).matchAll(FILE_RE)].reverse()) {
      if (!/\.zip$/i.test(f[1]) || !f[2].startsWith('[zip:') || (m.content.startsWith(PY_RES) && !has(f[2]))) continue;
      const ref = f[2].match(/\[\[zipref:([0-9a-f]{16})\]\]/)?.[1];
      if (ref) return { name: f[1], ref };
      const parts = f[2].split(/(?:^|\n\n)===== (.+?) =====\n/), files = new Map(), cut = /\n…\(ไฟล์ยาวเกิน ตัดเหลือ/.test(f[2]);
      for (let j = 1; j < parts.length; j += 2) files.set(parts[j], parts[j + 1] ?? '');
      if (cut && parts.length > 2) files.delete(parts[parts.length - 2]); // ไฟล์สุดท้ายถูกตัดกลางไฟล์: ไม่ใส่ ไม่งั้นทับของจริงด้วยไฟล์ครึ่งเดียว
      if (files.size) return { name: f[1], files, cut, bin: /ไฟล์อื่น \d+ ไฟล์/.test(parts[0]) };
    }
  }
  return null;
}
const zipBtn = (m, i) => { const n = fileBlocks(m.content).length, base = n && baseZip(i); return n > 1 || base ? `<button type="button" class="btn out sm zipbar" data-zip="${i}">${ic('download', 'sm')} ${base ? `ดาวน์โหลดโปรเจกต์ที่แก้แล้ว (.zip) · แก้ ${n} ไฟล์` : `ดาวน์โหลดทั้งหมดเป็น .zip · ${n} ไฟล์`}</button>` : ''; };
async function zipFiles(i, btn) {
  const fs = fileBlocks(chat.msgs[i].content), base = baseZip(i); if (!fs.length) return;
  await lib('jszip'); let z = new JSZip(), all = new Map(base?.files || []);
  if (base?.ref) { // zip ที่เก็บบนเซิร์ฟเวอร์: เริ่มจาก zip ต้นฉบับ (มีรูป/ไฟล์ไบนารีครบ) แล้วทับด้วยไฟล์ที่ AI แก้
    const r = await fetch(`/api/zipref/${base.ref}/raw`); if (!r.ok) throw new Error('zip ต้นฉบับหมดอายุหรือถูกลบแล้ว');
    z = await JSZip.loadAsync(await r.blob()); all = new Map(Object.values(z.files).filter(e => !e.dir).map(e => [e.name, null]));
  }
  for (const f of fs) { // AI อาจเขียน path มีหรือไม่มีโฟลเดอร์ครอบของ zip: จับคู่กับไฟล์เดิมที่ path ลงท้ายเหมือนกัน
    const hit = [...all.keys()].find(p => p === f.path || p.endsWith('/' + f.path) || f.path.endsWith('/' + p));
    all.set(hit || f.path, f.text);
  }
  for (const [p, t] of all) if (t != null) z.file(p, t);
  const roots = new Set([...all.keys()].map(p => p.split('/')[0])), name = base ? base.name.replace(/\.zip$/i, '') + '_edited.zip' : (roots.size === 1 && [...all.keys()][0].includes('/') ? [...roots][0] : 'kyber-files') + '.zip';
  const a = document.createElement('a'); a.href = URL.createObjectURL(await z.generateAsync({ type: 'blob' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  const o = btn.innerHTML; btn.innerHTML = ic('check', 'sm') + ' ดาวน์โหลดแล้ว'; setTimeout(() => btn.innerHTML = o, 1500);
  if (base?.cut || base?.bin) toast((base.cut ? 'zip เดิมใหญ่เกินที่แนบได้ บางไฟล์ไม่อยู่ใน zip นี้ · ' : '') + (base.bin ? 'รูปและไฟล์ที่ไม่ใช่ข้อความไม่อยู่ใน zip นี้ คัดลอกจาก zip เดิมมาใส่' : ''), 'warn');
}
// ข้อความที่ผู้ใช้เห็นในฟองแชต (ไม่มี markdown ดิบ/แท็กภายใน/ปุ่ม) + html สำหรับวางในเอกสาร
function bubbleText(el) {
  const b = el?.querySelector(':scope > .b'); if (!b) return null;
  const shut = [...b.querySelectorAll('details.fold:not([open])')]; shut.forEach(d => d.open = true); // คัดลอกรายละเอียดที่พับไว้ด้วย
  b.classList.add('copying'); const text = b.innerText.replace(/\n{3,}/g, '\n\n').trim(); b.classList.remove('copying'); shut.forEach(d => d.open = false);
  const c = b.cloneNode(true); c.querySelectorAll('button, .code-h, .mfiles').forEach(x => x.remove());
  return text ? { text, html: c.innerHTML } : null;
}
// รูปแบบเดียวกับที่เซิร์ฟเวอร์บันทึก: [[file:ชื่อ]] ... [[/file]]
// งานสร้างโปรแกรม/เว็บ/เกม ในแชตธรรมดา → เสนอให้ทำต่อด้วย Agent (อ่าน/เขียนไฟล์ รัน ตรวจเอง) ได้ผลดีกว่าตอบครั้งเดียวมาก
const BUILD_ASK = /(เขียน|สร้าง|ทำ|ช่วย|write|build|create|make)[\s\S]{0,60}(โปรแกรม|เว็บ|หน้าเว็บ|เกม|แอป|แอนิเมชัน|อนิเมชัน|animation|website|web ?page|game|app|program|ระบบ)/i;
async function toAgent(prompt) {
  if (window.PCD?.agent && pcOn?.()) { localStorage.setItem('pcAgent', '1'); $('#t').value = prompt; toast('เปิดโหมด Agent แล้ว กดส่งเพื่อให้ Agent ทำงานนี้'); $('#t').focus(); modelUI?.(); return; }
  try {
    const { id } = await api('/projects', { method: 'POST', body: { name: prompt.replace(/\s+/g, ' ').slice(0, 40) || 'งานจากแชต', empty: true } });
    sessionStorage.setItem('kHandoff', JSON.stringify({ id, prompt })); delete sideCache.code; switchMode('code', '/code?p=' + id);
  } catch (x) { toast(x.message, 'bad'); }
}
// การ์ด Artifact: เวอร์ชันล่าสุดในแชตเห็นภาพย่อของหน้าจริง เวอร์ชันก่อนหน้าย่อเหลือแถวเดียว · AKT เก็บภาพย่อที่จับแล้ว (design.js: thumb)
const AKT = new Map(), artTop = id => { let v = 0; for (const m of chat.msgs) if (m.content?.includes('[[art:' + id + '|')) for (const x of m.content.matchAll(ART_RE)) if (+x[1] === id) v = Math.max(v, +x[2]); return v; };
const artShot = k => { const t = AKT.get(k); return t?.img ? `<img src="${t.img}" alt="">` : ''; };
const artKind = v => `${L4('หน้าเว็บ', 'Web page')} · v${v}`;
const artRow = a => `<button type="button" class="art-card ak-s" data-art="${a.id}" data-artv="${a.v}"><i class="ak-ic">${artShot(a.id + ':' + a.v) || ic('globe')}</i><span><b data-notr>${esc(a.t)}</b><small>${artKind(a.v)}</small></span>${ic('right', 'sm')}</button>`;
const artCard = (a, foot = '') => +a.v < artTop(+a.id) ? artRow(a) + foot : `<div class="ak" data-ak="${a.id}" data-v="${a.v}"><div class="ak-view" aria-hidden="true">${artShot(a.id + ':' + a.v)}</div><button type="button" class="ak-b" data-art="${a.id}" data-artv="${a.v}"><span><b data-notr>${esc(a.t)}</b><small>${artKind(a.v)}</small></span><i>${L4('เปิด', 'Open')}</i></button>${foot}</div>`;
/** การ์ดที่เลื่อนมาเห็นค่อยทำภาพย่อ ทีละหน้า · มีเวอร์ชันใหม่กว่าแล้ว การ์ดเดิมย่อเหลือแถวเดียว */
const akSeen = 'IntersectionObserver' in window ? new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { akSeen.unobserve(x.target); artThumb(x.target); } }, { rootMargin: '200px' }) : null;
function artFill(root) {
  for (const el of (root || document).querySelectorAll('.ak[data-ak]')) {
    const id = +el.dataset.ak, v = +el.dataset.v; if (v < artTop(id)) { const foot = el.querySelector('.kd-card'); el.insertAdjacentHTML('beforebegin', artRow({ id, v, t: el.querySelector('b').textContent })); if (foot) el.before(foot); el.remove(); continue; }
    const k = el.querySelector('.ak-view'); if (!k.firstChild && !k.dataset.on) { k.dataset.on = '1'; if (akSeen) akSeen.observe(k); }
  }
  artMark();
}
/** ตอนนี้แผงข้างเปิดหน้าไหนอยู่ */
function artMark() { const open = !$('#canvas')?.hidden && chat.art ? chat.art.id + ':' + chat.artV : ''; document.querySelectorAll('.ak[data-ak]').forEach(el => { const on = el.dataset.ak + ':' + el.dataset.v === open; if (el.classList.contains('on') === on && el.dataset.st) return; el.dataset.st = '1'; el.classList.toggle('on', on); el.querySelector('.ak-b > i').textContent = on ? L4('เปิดอยู่', 'Open now') : L4('เปิด', 'Open'); }); }
async function artThumb(k) {
  const el = k.closest('.ak'), key = el.dataset.ak + ':' + el.dataset.v; if (window.DEMO) return el.classList.add('bare');
  try {
    if (!window.KD) await kdChat(); const t = AKT.get(key) || await KD.thumb(+el.dataset.ak, +el.dataset.v); if (!k.isConnected || k.firstChild) return; if (!t) return el.classList.add('bare');
    if (t.img) k.innerHTML = `<img src="${t.img}" alt="">`; else KD.mini(k, t.html); // หน้าที่ใช้รูปจากเว็บอื่นจับภาพไม่ได้: แสดงหน้าจริงแบบย่อ
  } catch { el.classList.add('bare'); }
}
// การ์ดของงานเบื้องหลังที่คำตอบนี้เริ่มไว้: สถานะล่าสุดมาจาก tasks.js
const bgChipIn = (id, t) => { const s = window.BGW?.of(id)?.status; return `<i>${bgIcon(s)}</i><span><b>${esc(t)}</b><small>${bgWord(s)}</small></span>${ic('right', 'sm')}`; };
const bgChips = content => { const l = [...String(content || '').matchAll(BG_MARK)]; return l.length ? `<div class="bgw-chips">${l.map(([, id, t]) => `<button type="button" class="art-card bgw-chip" data-bgw="${id}" data-t="${esc(t)}" data-st="${window.BGW?.of(+id)?.status || ''}">${bgChipIn(+id, t)}</button>`).join('')}</div>` : ''; };
/** ระหว่าง AI พิมพ์: งานที่เพิ่งเริ่มขึ้นเป็นการ์ดใต้ข้อความทันที */
function bgLive(el, m) {
  const h = m.content?.includes('[[tool:') ? toolNew(m.content) : ''; // เครื่องมือที่เพิ่งสร้างเสร็จระหว่างคำตอบ
  if (h && el.dataset.myt !== String(m.content.match(TOOL_MARK).length)) { el.dataset.myt = m.content.match(TOOL_MARK).length; el.querySelector(':scope > .myts')?.remove(); el.querySelector(':scope > .b').insertAdjacentHTML('afterend', h); toolCheck(); }
  if (!m.content?.includes('[[bg:')) return; const n = (m.content.match(BG_MARK) || []).length; if (!n || +el.dataset.bg === n) return; el.dataset.bg = n;
  el.querySelector(':scope > .bgw-chips')?.remove(); el.querySelector(':scope > .b').insertAdjacentHTML('afterend', bgChips(m.content)); bgWatch().catch(() => {});
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-bgw]'); if (b) bgWatch().then(() => window.BGW.open(+b.dataset.bgw)).catch(x => toast(x.message, 'bad')); });
const KD_CHECK = /^ตรวจผลลัพธ์อัตโนมัติ รอบ \d+(?: · กดปุ่ม \d+)? · พบ \d+/; // AI เปิดดูงานตัวเอง: แสดงเป็นการ์ด (design.js)
function msgHTML(m, i, isNew) {
  if (m.role === 'user' && m.content.startsWith(BG_RES)) { const { files, arts } = parseTools(m.content); return bgReport(m.content, ufCards(m.content) + arts.map(a => artCard(a)).join('') + toolCards(m, i, files, [])); }
  if (m.role === 'user' && m.content.startsWith(APPR_RES)) return `<div class="msg user pcres ${isNew ? 'new' : ''}"><details><summary>${ic('check', 'sm')} ผลจากเครื่องมือที่อนุญาต</summary><pre>${esc(m.content.slice(APPR_RES.length).trim())}</pre></details></div>`;
  if (m.role === 'user' && m.content.startsWith(PY_RES)) return `<div class="msg user pcres ${isNew ? 'new' : ''}"><details><summary>${ic('terminal', 'sm')} ผลรัน Python</summary>${m.imgs ? `<div class="mimgs">${m.imgs.map(d => `<img src="${esc(d)}" alt="">`).join('')}</div>` : ''}<pre>${esc(m.content.slice(PY_RES.length).replace(FILE_RE, '').trim())}</pre></details>${madeCards(m.content)}</div>`;
  if (m.role === 'user' && m.content.startsWith(PC_RES)) return `<div class="msg user pcres ${isNew ? 'new' : ''}"><details><summary>${ic('folder', 'sm')} ผลจากเครื่อง</summary>${m.imgs ? `<div class="mimgs">${m.imgs.map(d => `<img src="${d}" alt="">`).join('')}</div>` : ''}<pre>${esc(m.content.slice(PC_RES.length).trim())}</pre></details></div>`;
  if (m.role === 'user' && KD_CHECK.test(m.content)) { if (window.KD) return KD.card(m); kdChat().then(() => window.KD && renderAll()).catch(() => {}); return '<div class="msg kd-card"></div>'; }
  if (m.role === 'user') {
    const kd = /\n\n\[Kyber Design\]\n(?!ผู้ใช้ล็อก)/.test(m.content), files = [...m.content.matchAll(FILE_RE)];
    const shots = m.imgs || (attImgsOf(m.content).length ? attImgsOf(m.content) : null); // รูปที่แนบ: ตอนส่ง (ในเครื่อง) หรือที่เซิร์ฟเวอร์เก็บไว้ (หลังโหลดใหม่)
    return `<div class="msg user ${isNew ? 'new' : ''}"><div class="b">${shots ? `<div class="mimgs${kd ? ' spot' : ''}">${shots.map(d => `<img src="${esc(d)}" alt="" loading="lazy">`).join('')}</div>` : ''}${m.content.startsWith('🎨 ') ? ic('image') + ' ' : m.content.startsWith('🎬 ') ? ic('play') + ' ' : ''}${esc(noAttImgs(m.content).replace(KD_RE, '').replace(FILE_RE, '').replace(/^(?:🎨|🎬) /u, '').trim())}${files.length ? `<div class="mfiles">${files.map((f, k) => `<button type="button" class="fchip" data-fopen="${i}:${k}" title="${L4('ดูข้อความในไฟล์', 'See the text')}">${ic('filetext')}<span>${esc(f[1])}</span><small>${tok(f[2].length)}</small></button>`).join('')}</div>` : ''}</div>
      ${i >= 0 && !/^(?:🎨|🎬)/u.test(m.content) ? `<div class="acts"><button data-copy="${i}" aria-label="คัดลอกข้อความ">${ic('copy', 'sm')}</button>${m.id && !chat.busy && !kd ? `<button data-edit="${i}">${ic('pen', 'sm')} Edit</button>` : ''}${me?.auto_memory === -1 ? '' : `<button data-mem="${i}">${L4('จำไว้', 'Remember')}</button>`}</div>` : ''}</div>`;
  }
  const last = i === chat.msgs.length - 1; if (vidOnly(m.content)) return `<div class="msg ai ${isNew ? 'new' : ''}">${vidCards(m.content)}</div>`;
  const { text: tTools, files: dlFiles, py: pyCodes, approves, arts } = parseTools(m.content);
  const { text: t0, prompt: imgP } = parseImg(hideAsks(tTools, m.streaming), m.streaming), { text: t1a, asks } = parseAsk(t0, m.streaming), { text: t1, follows } = typeof parseFollow === 'function' ? parseFollow(t1a, m.streaming) : { text: t1a, follows: [] }, text = pcFmt(t1);
  const W = wkOn(m), folded = t0 => { const t = t0.replace(/[ \t]*(?:[—–:-][ \t]*)?(?:\(`?file_id ?[=:] ?\d+`?\)|`file_id ?[=:] ?\d+`)/g, ''), f = !m.streaming && typeof splitSummary === 'function' ? splitSummary(t) : null; return f ? `${md(f.head)}<details class="fold" data-fold="${i}" ${m.unfold ? 'open' : ''}><summary><span class="fold-o">อ่านรายละเอียดทั้งหมด</span><span class="fold-c">ย่อรายละเอียด</span>${ic('down', 'sm')}</summary>${md(f.rest)}</details>` : md(t); };
  const did = dlFiles.length || pyCodes.length || approves.length || arts.length || m.pyOut || /\[\[(?:vid|uf|gf|qz|bg|tool|mem):/.test(m.content || ''); // สั่งรันโค้ด/ทำไฟล์โดยไม่พูดอะไร = ไม่ใช่คำตอบว่าง
  const mcpH = m.mcps?.length ? `<div class="steps-bar mcp-live" style="cursor:default">${ic('server', 'sm')}<span>${m.mcps.map(x => esc(x.tool)).join(', ')}</span></div>` : '';
  return `<div class="msg ai ${isNew ? 'new' : ''}">${W || hasSegs(m) ? '' : thinkHTML(m)}${taskTodoHTML(m)}${W ? '' : mcpH}${m.agent ? agentHTML(m, i) : ''}<div class="b">${W ? wkBody(m, text, folded) + (text.replace(/\u2063/g, '').trim() || m.streaming || asks.length || imgP || did ? '' : emptyHTML(m)) : hasSegs(m) ? segHTML(m, text) : text ? withCites(citesOf(m), () => folded(text)) : m.thinking || asks.length ? '' : imgP ? `<details class="imgp"><summary class="muted">${ic('image', 'sm')} สั่งสร้างรูปแล้ว · ดูคำบรรยายรูป</summary><p>${esc(imgP)}</p></details>` : did ? '' : emptyHTML(m)}</div>${m.agent && !m.streaming ? chkCard(m) : ''}${askHTML(asks, last && !m.streaming)}${typeof followHTML === 'function' && !asks.length && last && !chat.busy ? followHTML(follows) : ''}${sourcesHTML(m)}
    ${vidCards(m.content)}${ufCards(m.content)}${gfCards(m.content)}${qzCards(m.content)}${arts.map((a, n) => artCard(a, n === arts.length - 1 && m.look && window.KD ? KD.card(m) : '')).join('')}${!arts.length && m.look && window.KD ? KD.card(m) : ''}${toolCards(m, i, dlFiles, pyCodes, approves)}${toolNew(m.content)}${bgChips(m.content)}${memNotes(m)}
    ${!m.streaming && i >= 0 ? zipBtn(m, i) : ''}
    ${m.note ? `<div class="mnote">${esc(m.note)}</div>` : ''}
    ${m.streaming ? '' : `<div class="acts">${m.model ? `<span class="muted">${esc(m.model)}</span>` : ''}${i < 0 ? '' : `<button data-copy="${i}" class="cp-msg">${ic('copy', 'sm')} Copy</button>${m.id ? `<button data-vote="${i}" data-v="1" class="${m.vote === 1 ? 'on' : ''}" aria-label="คำตอบดี" aria-pressed="${m.vote === 1}">${ic('thumbup')}</button><button data-vote="${i}" data-v="-1" class="${m.vote === -1 ? 'on' : ''}" aria-label="คำตอบไม่ดี" aria-pressed="${m.vote === -1}">${ic('thumbdown')}</button>` : ''}${last && !chat.busy && !m.agent ? `<button data-regen>${ic('refresh', 'sm')} Regenerate</button>` : ''}<details class="amore"><summary aria-label="เพิ่มเติม">${ic('more')}</summary><div class="amenu">${m.model ? `<span class="am-m">${esc(m.model)}</span>` : ''}${i > 0 && !m.agent && /```/.test(m.content || '') && BUILD_ASK.test(String(chat.msgs[i - 1]?.content || '')) ? `<button data-toagent="${i}">${ic('code')}<span><b>Agent</b><small>ให้ Agent เขียนไฟล์ รันดูผล และแก้เองจนผ่าน</small></span></button>` : ''}${String(m.content || '').length > 200 ? `<button data-tocv="${i}">${ic('filetext')}<span><b>Canvas</b><small>เปิดคำตอบนี้เป็นเอกสาร แก้เองหรือสั่ง AI แก้เฉพาะส่วน แล้วส่งออก Word / PDF</small></span></button>` : ''}${m.id ? `<button data-branch="${i}">${ic('branch')}<span><b>Branch</b><small>เปิดแชตใหม่ที่มีข้อความถึงตรงนี้ แล้วถามต่อคนละทาง</small></span></button>` : ''}${'speechSynthesis' in window ? `<button data-say="${i}">${ic('volume')}<span><b>Read aloud</b><small>อ่านคำตอบนี้ออกเสียง กดซ้ำเพื่อหยุด</small></span></button>` : ''}${m.id ? `<button data-report="${i}">${ic('alert')}<span><b>Report</b><small>แจ้งทีมงานว่าคำตอบนี้มีปัญหา</small></span></button>` : ''}</div></details>`}${tokHTML(m)}</div>`}</div>`;
}
// token ที่ใช้ตอบ + ลิมิตที่ใช้ไป (เฉพาะข้อความที่เพิ่งตอบ)
const tokHTML = m => m.tin || m.tout ? `<span class="tok" title="Input ${num(m.tin)} · Output ${num(m.tout)} token">↑${kTok(m.tin || 0)} ↓${kTok(m.tout || 0)}${m.pct != null ? ` · ลิมิต +${m.pct < 0.1 ? '<0.1' : m.pct.toFixed(1)}%` : ''}</span>` : '';
// แหล่งที่มา: เว็บที่คำตอบอ้างถึงจริงมาก่อน (มีลิงก์ ชื่อเว็บ หรือเลข [n] ในคำตอบ) ที่เหลือคืออ่านแล้วไม่ได้ใช้
const srcHost = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
function sourcesUsed(m) {
  const t = String(m.content || ''), nums = new Set([...t.replace(/```[\s\S]*?```/g, '').matchAll(/\[(\d{1,2})\](?!\()/g)].map(x => +x[1]));
  return m.sources.map((x, k) => ({ ...x, k, host: srcHost(x.url) })).filter(x => x.host).map(x => ({ ...x, used: nums.has(x.k + 1) || t.includes(x.url.replace(/\/$/, '')) || new RegExp(`(?:^|[^a-z0-9.-])(?:www\\.)?${x.host.replace(/\./g, '\\.')}(?![a-z0-9-]|\\.[a-z0-9])`, 'i').test(t) }));
}
const sourcesHTML = m => {
  if (!m.sources?.length || m.streaming) return ''; const all = sourcesUsed(m), used = all.filter(x => x.used), rest = all.filter(x => !x.used), top = used.length ? used : rest; if (!all.length) return '';
  const rows = l => siteList(l.map(x => ({ title: x.title, url: x.url, no: x.k + 1 }))), note = (th, en) => `<p class="src-n">${L4(th, en)}</p>`;
  return `<details class="srcbox" data-notr><summary>${siteStack(top.map(x => x.host))}<span>${used.length ? L4(`อ้างอิง ${used.length} หน้า`, `${used.length} ${used.length === 1 ? 'source' : 'sources'} used`) : L4(`เปิดดู ${all.length} หน้า`, `${all.length} pages read`)}</span>${ic('down', 'sm')}</summary>${rows(top)}${used.length && rest.length ? note(`อ่านแล้วแต่ไม่ได้ใช้ในคำตอบ ${rest.length} หน้า`, `${rest.length} more read, not used in the answer`) + rows(rest) : ''}</details>`;
};
function renderAll() {
  { const w = $('#k4await'), lm = chat.msgs.at(-1); if (w) w.hidden = !(lm && lm.role !== 'user' && !lm.streaming && !chat.busy && /```ask[ \t]*\n/.test(lm.content || '')); }
  queueMicrotask(sbDraw);
  const box = $('#msgs'); if (!box) return; const y = readingAt(box, chat.msgs[0], chat.id);
  box.innerHTML = chat.msgs.length ? chat.msgs.map((m, i) => msgHTML(m, i)).join('')
    : `<div class="empty">${DOTS.petHTML('empty-pet', 'idle', $('#effort')?.value || 'low')}<div class="stat">${UI1 ? '<span>' : ''}${esc(HELLO[Math.floor(Math.random() * HELLO.length)])}${UI1 ? '</span>' : ''}</div>${UI1 ? whereHTML() : chat.spaceId ? `<div>แชตใหม่ใน <b>${esc(chat.spaceName)}</b> · <button type="button" class="linkish" data-nospace>ไม่ใช้ workspace</button></div>` : ''}
       <div class="mode-seg sm" role="group" aria-label="Mode"><span class="on" aria-current="page">${ic('msg', 'sm')}Chat</span><a href="/code">${ic('code', 'sm')}Code</a><a href="/dex" data-dex-mode>${ic('sparkles', 'sm')}Dex</a></div></div>`;
  sumLine(box, chat.msgs); if (!chat.msgs.length) DOTS.mount(box); if (y == null) { if (chat.msgs.length) toEnd(box); else { box.scrollTop = 0; AWAY.delete(box); } } head(); renderRich(box); if (y != null) box.scrollTop = y; chatEnvDraw(); crailDraw(); if (UI1) V1.scene(); bgCheck(chat.id, chat.msgs); window.WP?.soon();
  // renderRich เพิ่มของหลังเลื่อน (หัวบล็อกโค้ด ปุ่ม Excel สูตร): เลื่อนซ้ำ ไม่งั้นปุ่มใต้คำตอบล่าสุดจมอยู่หลังช่องพิมพ์
  if (chat.msgs.length && y == null) { const pin = () => { if (box.isConnected && !isAway(box) && leftOf(box) < 400) toEnd(box); }; pin(); requestAnimationFrame(pin); setTimeout(pin, 350); }
}
// แชตว่างบนจอกว้าง: ลิมิต · Wallet · แพลน · การ์ดที่ทำงาน ย้ายไปแถบขวา (มือถือคงเดิม: การ์ดอยู่เหนือช่องพิมพ์)
const CRAIL_MQ = matchMedia('(min-width: 1200px)');
// ของที่ย้ายออกจากเมนู + : วางทางลัดไว้ตรงนี้ให้หาเจอ
const CRAIL_TOOLS = [['sparkles', 'Skills', 'สอนวิธีทำงานให้ AI · เปิดปิดหรือสร้างใหม่', () => skillsOpen()], ['book', 'Prompt library', 'คำสั่งสำเร็จรูป เลือกแล้วใช้ได้เลย', () => promptsOpen()], ['mic', 'AI ประชุม', 'อัดเสียงหรืออัปไฟล์ประชุม ได้บทถอดเสียงและสรุป', () => go('/meetings?rec=1')]];
function crailDraw() {
  const rail = $('#crail'), main = rail?.parentElement; if (!rail) return;
  const on = !UI1 && CRAIL_MQ.matches && !chat.msgs.length;
  main.classList.toggle('k4-er', on); rail.hidden = !on;
  if (!on) { rail.innerHTML = ''; return; }
  const u = curSub() || me.usage || {}, f = x => { x = Math.min(100, Math.max(0, +x || 0)); return x < 10 && x > 0 ? x.toFixed(1) : Math.round(x); }, { k: rk, pct: p, reset: rs } = limMost(u), use4 = rk !== 'mo';
  const recent = (chat.chats || []).filter(c => !c.project_id).slice(0, 5);
  rail.innerHTML = `<section><h2>${use4 ? limName(rk) : 'ลิมิตเดือนนี้'}<button type="button" data-crlim>ดูทั้งหมด</button></h2>
    <div class="k4-cr-big"><b>${f(p)}%</b><span>เหลือ ${f(100 - (+p || 0))}%</span></div><span class="k4-cr-meter"><i style="width:${f(p)}%"></i></span>${rs ? `<p class="k4-cr-rst">${ic('clock', 'sm')}รีเซ็ต ${when(rs)}</p>` : ''}
    <div class="k4-cr-kv">${use4 ? `<p><span>เดือนนี้</span><b>${f(u.pctWeek)}%</b></p>` : ''}<p><span>เครดิต</span><b>฿${baht(me.balance)}</b></p><p><span>แพลน</span><b>${esc(me.plan?.name || '')}</b></p></div></section>
    <section><h2>เครื่องมือ</h2><div class="k4-cr-ls">${CRAIL_TOOLS.map(([i, t, d], n) => `<button type="button" data-crtool="${n}">${ic(i, 'sm')}<span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div></section>
    ${recent.length ? `<section><h2>แชตล่าสุด</h2><div class="k4-cr-ls">${recent.map(c => `<button type="button" data-crchat="${c.id}">${ic('msg', 'sm')}<span><b>${esc(c.title || 'แชตใหม่')}</b></span></button>`).join('')}</div></section>` : ''}`;
  rail.querySelector('[data-crlim]').onclick = limitSheet;
  rail.querySelectorAll('[data-crtool]').forEach(b => b.onclick = () => CRAIL_TOOLS[+b.dataset.crtool][3]());
  rail.querySelectorAll('[data-crchat]').forEach(b => b.onclick = () => openChat(+b.dataset.crchat));
}
CRAIL_MQ.addEventListener?.('change', () => { if ($('#crail')) crailDraw(); });
function appendMsg(m) {
  const box = $('#msgs'); if (!chat.msgs.length || chat.msgs.length === 1) { box.innerHTML = ''; crailDraw(); if (UI1) V1.scene(); }
  box.insertAdjacentHTML('beforeend', msgHTML(m, chat.msgs.length - 1, true)); box.lastElementChild?.classList.add('enter');
  readingAt(box, chat.msgs[0], chat.id); toEnd(box);
}
function updateLast() {
  const box = $('#msgs'), stick = nearBottom(box);
  paintStreaming(box.lastElementChild, chat.msgs.at(-1));
  if (stick) toEnd(box);
}
// หลังได้คำตอบแรกครั้งแรก (ครั้งเดียวต่อเครื่อง): บอกว่าคุยต่อ/ปรับคำตอบได้ + แชตบันทึกไว้ + เพิ่มลงหน้าจอหลัก
// (วัดจริง: ผู้ใช้ใหม่ที่วันแรกส่ง 2-3 ข้อความกลับมาใช้อีก 22% · ส่ง 11 ข้อความขึ้นไป 64%)
// ถามเรื่องที่น่าจะถามซ้ำทุกวัน (ข่าว ราคา สรุปประจำวัน): เสนอให้ตั้งเป็นงานตามเวลา ครั้งเดียวต่อแชต · ข้อมูล 4 ธ.ค.: ฟีเจอร์นี้มีแล้วแต่ยังไม่มีใครตั้ง เพราะซ่อนอยู่ใน Workspace
const SCHED_RE = /ข่าว|วันนี้|ประจำวัน|ทุกวัน|ทุกเช้า|รายวัน|ราคา(ทอง|หุ้น|น้ำมัน|คริปโต|บิทคอยน์)|ค่าเงิน|อัตราแลกเปลี่ยน|สรุปตลาด|พยากรณ์อากาศ|\b(daily|today'?s|every (day|morning))\b|\bnews\b/i;
function schedTip() {
  if (!me?.plan?.paid || me.plan.once) return; // งานตามเวลาเฉพาะแพลนจ่ายเงินรายเดือน (แพลนครั้งเดียวก็ไม่ได้)
  const users = chat.msgs.filter(x => x.role === 'user'), q = String(users.at(-1)?.content || '').replace(/\[\[file:[\s\S]*$/, '').trim();
  if (!q || q.length > 600 || !SCHED_RE.test(q) || chat.schedTipped) return;
  try { const k = 'schtip:' + new Date().toISOString().slice(0, 10); if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { return; }
  chat.schedTipped = true;
  const box = $('#msgs'); if (!box) return;
  box.insertAdjacentHTML('beforeend', `<div class="tip1" role="note"><b>${ic('clock', 'sm')} อยากได้แบบนี้ทุกวันไหม</b><p>ตั้งให้ AI ทำคำถามนี้ซ้ำตามเวลาที่เลือก ผลจะมาเป็นแชตใหม่พร้อมแจ้งเตือน ไม่ต้องพิมพ์เอง</p><div class="chips"><button type="button" data-schtip>ตั้งเวลาให้ทำทุกวัน</button></div></div>`);
  const el = box.lastElementChild;
  el.querySelector('[data-schtip]').onclick = () => { el.remove(); schedForm(null, [q.split(/\s+/).slice(0, 6).join(' ').slice(0, 60), q, 8]); };
}
function firstTip() {
  try { if (localStorage.getItem('tip1') || chat.msgs.filter(x => x.role === 'assistant').length !== 1) return; localStorage.setItem('tip1', '1'); } catch { return; }
  const box = $('#msgs'); if (!box) return;
  const ios = /iPhone|iPad/i.test(navigator.userAgent) && !navigator.standalone, canInstall = typeof installEvt !== 'undefined' && installEvt;
  box.insertAdjacentHTML('beforeend', `<div class="tip1" role="note"><b>${ic('sparkles', 'sm')} คุยต่อในแชตนี้ได้เลย</b><p>AI จำเรื่องที่คุยไว้ พิมพ์สั้น ๆ ให้ปรับคำตอบได้ทันที แชตบันทึกให้อัตโนมัติ กลับมาเปิดต่อได้จากเมนู ☰</p>
    <div class="chips"><button type="button" data-tip="ทำให้สั้นลงและอ่านง่ายขึ้น">สั้นลง</button><button type="button" data-tip="ขอตัวอย่างเพิ่มอีก 2 แบบ">ขอตัวอย่างเพิ่ม</button>${canInstall ? `<button type="button" data-install>${ic('smartphone', 'sm')} เพิ่มลงหน้าจอหลัก</button>` : ''}</div>
    ${ios ? '<small class="muted">เปิดเร็วขึ้นครั้งหน้า: ใน Safari แตะปุ่มแชร์ แล้วเลือก "เพิ่มไปยังหน้าจอโฮม"</small>' : ''}</div>`);
  const el = box.lastElementChild;
  el.querySelectorAll('[data-tip]').forEach(b => b.onclick = () => { if (chat.busy) return; el.remove(); const t = $('#t'); t.value = b.dataset.tip; send(); });
  const ib = el.querySelector('[data-install]'); if (ib) ib.onclick = async () => { installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; ib.remove(); };
  if (nearBottom(box)) toEnd(box);
}
const redo = () => chat.runEnded ? { regenerate: true } : { resume: true }; // รอบเดิมจบแล้ว = ตอบใหม่ · ยังทำอยู่ (เน็ตหลุด) = ต่อสตรีมเดิม
function showErr(msg, retry) {
  // retry: true = เดาให้ว่าควรทำอะไรต่อ (มีคำถามค้าง → ต่อคำตอบ, ไม่มี → ตอบใหม่) หรือส่งฟังก์ชันมาเอง
  const fn = typeof retry === 'function' ? retry
    : retry ? () => (chat.id && chat.msgs.at(-1)?.role === 'user' ? send(redo()) : send({ regenerate: true })) : null;
  // โมเดลที่เลือกมีปัญหา/ติดเพดาน: เสนอสลับเป็น Auto (ระบบเลือกตัวที่ใช้ได้) แล้วลองใหม่ในคลิกเดียว
  const sel = $('#model'), canAuto = fn && sel && sel.value !== 'auto' && [...sel.options].some(o => o.value === 'auto') && /โมเดล|model|ขัดข้อง|เพดาน|ตอบไม่ได้|timeout|ช้ากว่าปกติ/i.test(msg);
  $('#e').innerHTML = esc(msg) + (fn ? ' <button class="btn out sm" id="retry">ลองใหม่</button>' : '') + (canAuto ? ' <button class="btn blue sm" id="retryauto">สลับเป็น Auto แล้วลองใหม่</button>' : '');
  const b = $('#retry'); if (b) b.onclick = () => { $('#e').textContent = ''; fn(); };
  const ba = $('#retryauto'); if (ba) ba.onclick = () => { sel.value = 'auto'; sel.onchange({ target: sel }); $('#e').textContent = ''; fn(); };
}
// ตัวจับเวลาขณะ AI ทำงาน (แชต): บอกว่ากำลังทำอะไร + กี่วินาทีแล้ว ใต้ข้อความ · ช่วงที่ไม่มีตัวอักษรใหม่บอกว่ากำลังคิด/ใช้เครื่องมือ
const CHWORK = { since: 0, len: -1, at: 0, net: false }; // net = สายขาด กำลังต่อกลับ
function chatWorkTick() {
  const box = $('#msgs'); if (!box) return;
  let el = $('#chwork'); if (!el) { el = document.createElement('div'); el.id = 'chwork'; el.className = 'cwork'; el.hidden = true; el.setAttribute('aria-live', 'off'); box.after(el); }
  if (!chat.busy) { if (!el.hidden) el.hidden = true; CHWORK.since = 0; CHWORK.net = false; return; }
  const now = Date.now(); if (!CHWORK.since) { CHWORK.since = now; CHWORK.at = now; }
  const last = chat.msgs.at(-1), len = last ? String(last.content || '').length + String(last.thinking || '').length : 0;
  if (len !== CHWORK.len) { CHWORK.len = len; CHWORK.at = now; }
  const sec = Math.floor((now - CHWORK.since) / 1000), quiet = now - CHWORK.at > 2500;
  const W = last && wkOn(last), step = W ? wkNow(last) : '', what = CHWORK.net ? L4('กำลังต่อกลับ งานยังทำอยู่ที่เซิร์ฟเวอร์', 'Reconnecting. Your work goes on at our server') : step || (W && !last.content ? L4('กำลังอ่านคำถาม', 'Reading your question') : last?.mcps?.length && quiet && !W ? `ใช้เครื่องมือ: ${last.mcps.at(-1).tool || ''}` : quiet && last?.content ? 'AI กำลังทำงานต่อ' : last?.content ? 'AI กำลังเขียน' : 'AI กำลังคิด');
  workLine(el, String(what).slice(0, 80) + '…', sec, $('#effort')?.value || 'low', what === 'AI กำลังคิด' || last?.work?.at?.(-1)?.k === 'think' && step ? 'think' : 'work');
  el.classList.toggle('lit', UI1 && !CHWORK.net && (W ? wkSeen(box) : !!last?.thinking && !last.content)); // V1: คำตอบมีบรรทัด "กำลังคิด" ของตัวเองแล้ว ไม่บอกซ้ำ
}
setInterval(chatWorkTick, 500);
function setBusy(b) { const ch = chat.busy !== b; chat.busy = b; if (ch && chat.id) Work.touch('c' + chat.id, b); if (UI1) V1.work(b); window.WP?.soon(); goIcon(); qDraw(); const t = $('#t'); if (t && !isImgMode() && !chat.mk) t.placeholder = b ? 'สั่งงานเพิ่ม หรือพิมพ์แทรก… (Enter = เข้าคิว)' : 'พิมพ์คำถาม · พิมพ์ / เพื่อใช้ Skill'; if (ch && chat.chats) drawSide(); }
function goIcon() { const g = $('#go'); if (!g) return; const q = chat.busy && qHas(); g.innerHTML = ic(!chat.busy ? 'up' : q ? 'clock' : 'stop'); g.setAttribute('aria-label', !chat.busy ? 'ส่ง' : q ? 'เข้าคิว (ส่งเมื่องานนี้เสร็จ)' : 'หยุด'); g.title = q ? 'เข้าคิว: ส่งให้เองเมื่องานนี้เสร็จ' : ''; g.classList.toggle('stop', chat.busy && !q); }
// ---------- คิวข้อความ: สั่งงานถัดไปไว้รอระหว่างที่งานเดิมยังทำ (ต่อแชต) ----------
// แชตใหม่ที่ยังไม่ได้เลข: ใช้กุญแจชั่วคราวของแชตนั้น (เดิมใช้ 0 ร่วมกันทุกแชตใหม่ ข้อความในคิวไปโผล่ผิดแชต) · ได้เลขแล้วย้ายคิวตาม
let cqN = 0; const CQ = new Map(), cqKey = () => chat.id || (chat.qk ||= 'new' + ++cqN);
function setChatId(id) { const k = cqKey(), q = CQ.get(k); chat.id = id; if (q) { CQ.delete(k); CQ.set(id, [...(CQ.get(id) || []), ...q]); qDraw(); } if (chat.busy) Work.touch('c' + id, true); }
function qDraw() {
  const el = $('#queue'); if (!el) return; const q = CQ.get(cqKey()) || []; el.hidden = !q.length; if (!q.length) { el.innerHTML = ''; return; }
  el.innerHTML = q.map((t, i) => `<div class="cq-item"><span class="cq-n">คิว ${i + 1}</span><span class="cq-t">${esc(t.text.slice(0, 160))}${t.images?.length ? ` <small class="muted">+ รูป ${t.images.length}</small>` : ''}${t.files?.length ? ` <small class="muted">+ ${esc(t.files.map(f => f.name).join(', ').slice(0, 80))}</small>` : ''}</span><button type="button" data-cqedit="${i}" title="แก้ไขข้อความในคิว" aria-label="แก้ไขคิว ${i + 1}">${ic('pen', 'sm')}</button>${chat.agentBusy ? `<button type="button" data-cqnow="${i}" title="ส่งเข้างานที่กำลังทำ ให้ Agent เห็นก่อนขั้นถัดไป">แทรกเลย</button>` : ''}<button type="button" data-cqdel="${i}" aria-label="ลบออกจากคิว">${ic('x', 'sm')}</button></div>`).join('') + `<small class="muted">${chat.busy ? 'จะส่งให้เองทีละข้อเมื่องานปัจจุบันเสร็จ' : 'รอส่ง'}</small>`;
}
const qHas = () => !!$('#t')?.value.trim() || chat.files.length > 0 && !agentOn(); // มีอะไรให้ส่ง (โหมด Agent ไม่ใช้ไฟล์แนบ)
function qAdd() { longText(); const t = $('#t'), v = t.value.trim(), files = agentOn() ? [] : chat.files; if (!v && !files.length) return; if (files.some(f => f.text == null)) return showErr('รออ่านไฟล์ให้เสร็จก่อน'); const k = cqKey(); CQ.set(k, [...(CQ.get(k) || []), { text: v, images: chat.images.slice(0, IMG_MAX), files }]); chat.images = []; if (files.length) { chat.files = []; draft.keep(); } drawThumbs(); t.value = ''; t.style.height = 'auto'; draft.del(); goIcon(); qDraw(); toast('เข้าคิวแล้ว จะส่งให้เองเมื่องานนี้เสร็จ', 'ok'); }
function qNext(cid) { // งานเสร็จ: ส่งข้อความถัดไปในคิวของแชตนี้ (เฉพาะตอนกำลังเปิดแชตนั้นอยู่ และช่องพิมพ์ว่าง ไม่ทับที่ลูกค้าพิมพ์ค้าง)
  const k = cid || cqKey(), q = CQ.get(k), t = $('#t'); if (!q?.length || chat.busy || cqKey() !== k || !t) return false;
  if (qHas()) { toast(`มีข้อความรอในคิว ${q.length} ข้อ · ล้างช่องพิมพ์แล้วจะส่งต่อให้`, ''); return false; }
  const v = q.shift(); if (!q.length) CQ.delete(k); qDraw(); t.value = v.text; chat.images = v.images || []; if (v.files?.length) chat.files = v.files; drawThumbs(); send(); return true;
}
document.addEventListener('click', async e => { // แก้ไขข้อความที่รอในคิว (ลูกค้าขอ): แก้แล้วยังอยู่ลำดับเดิม · ลบข้อความทั้งหมด = เอาออกจากคิว
  const ed = e.target.closest?.('[data-cqedit]'); if (!ed) return;
  const k = cqKey(), q = CQ.get(k) || [], i = +ed.dataset.cqedit, cur = q[i]; if (!cur) return;
  const next = await promptSheet('แก้ไขข้อความที่รอในคิว', cur.text, { title: `แก้ไขคิว ${i + 1}`, ok: 'บันทึก', type: 'textarea' }); if (next == null) return;
  const k2 = CQ.get(k)?.includes(cur) ? k : [...CQ.keys()].find(x => CQ.get(x).includes(cur)), q2 = CQ.get(k2) || [], j = q2.indexOf(cur); if (j < 0) // แชตใหม่เพิ่งได้เลขระหว่างแก้: คิวย้ายกุญแจแล้ว
    return toast('ข้อความนี้ถูกส่งไปแล้ว', '');
  if (!String(next).trim() && !cur.files?.length) { q2.splice(j, 1); if (!q2.length) CQ.delete(k2); } else q2[j] = { ...cur, text: String(next).trim() };
  qDraw();
});
document.addEventListener('click', e => {
  const d = e.target.closest?.('[data-cqdel]'), n = e.target.closest?.('[data-cqnow]'); if (!d && !n) return;
  const q = CQ.get(cqKey()) || [], i = +(d || n).dataset[d ? 'cqdel' : 'cqnow'], v = q.splice(i, 1)[0]; if (!q.length) CQ.delete(cqKey());
  if (n && v != null && chat.agentBusy) agentSteer(v.text, v.images || []);
  qDraw();
});

// อ่าน SSE จาก /api/chat แล้วเรียก onData ทีละ event
async function stream(body, signal, onData, on = {}) {
  if (subSel() && !body.stop) body = { ...body, sub_id: subSel() }; // หลายแพลน: ใบที่ผู้ใช้เลือก
  return liveRead(body, signal, { ...on, data: onData, bad: async r => {
    const d = await r.json().catch(() => ({}));
    if (r.status === 429 && 'pct4h' in d) { if (d.next_plan) me.next_plan = d.next_plan; setUsage(d); }
    if (r.status === 429 && 'pct4h' in d && d.wallet >= 1 && !me.wallet_overflow) walletOffer(d.wallet); // เติมเครดิตแล้วแต่ยังไม่เปิด "ใช้ต่อเมื่อลิมิตเต็ม": ถามเปิดในแตะเดียว (เดิมต้องไปหาในหน้าบัญชีเอง)
    throw Object.assign(new Error(r.status === 429 && 'pct4h' in d ? (d.wallet > 0 ? 'ลิมิตเต็มแล้ว · เปิด "ใช้เครดิตเมื่อลิมิตเต็ม" ในหน้าบัญชีเพื่อใช้ต่อ' : 'ลิมิตเต็มแล้ว') : d.error || 'ผิดพลาด'), { status: r.status, busy: !!d.busy, live: !!d.live });
  } });
}
/** ข้อความของแชตจากเซิร์ฟเวอร์ → รูปแบบที่หน้าเว็บใช้ */
const rowsIn = list => { for (const r of list) if (typeof r.sources === 'string') try { r.sources = JSON.parse(r.sources); } catch { r.sources = null; } return list; };
const noteOf = (m, d) => { const add = t => { if (!(m.note || '').includes(t)) m.note = m.note ? m.note + ' · ' + t : t; }; if (d.wallet) add('โมเดลนอกแพลน: หักจากเครดิตตามราคาขาย'); if (d.overflow) add('ลิมิตเต็ม ใช้เครดิต'); if (d.fallback) add(d.declined ? `ตัวกรองของโมเดลไม่รับคำขอนี้ จึงตอบด้วย ${d.fallback}` : d.slow ? `โมเดลที่เลือกคิดนานเกินเวลา คำตอบนี้เขียนจากที่คิดไว้โดย ${d.fallback}` : `โมเดลหลักขัดข้อง จึงตอบด้วย ${d.fallback}`); if (d.again) add(L4('ระบบเพิ่งอัปเดต จึงเริ่มคำตอบนี้ใหม่ให้', 'Kyber was just updated, so this answer started again')); if (d.sources) m.sources = d.sources; };
async function editMsg(idx) {
  if (chat.busy) return;
  const m = chat.msgs[idx]; if (!m?.id) return;
  const raw = noAttImgs(m.content).replace(KD_RE, '').replace(FILE_RE, '').trim();
  const next = await promptSheet('แก้ไขข้อความแล้วให้ AI ตอบใหม่จากจุดนี้', raw, { title: 'แก้ไขข้อความ', ok: 'Resend' });
  if (!next?.trim() || next.trim() === raw) return;
  chat.msgs = chat.msgs.slice(0, idx + 1);
  m.content = next.trim() + kdLocks(next);
  send({ edit_id: m.id, edit_text: m.content });
}
// โหมดสร้างภาพ: เน็ตหลุดตอนปรับข้อความก่อนส่ง กลับมาที่หน้าแล้วส่งต่อให้ (หลังส่งแล้ว liveRead ต่อสายให้เอง)
function imgWake() { if (!chat.imgWake || chat.busy) return; chat.imgWake = null; send(); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { imgWake(); textWake(); } });
addEventListener('online', () => textWake());
// กลับมาที่หน้า / เน็ตกลับมา: คำถามล่าสุดยังไม่มีคำตอบและไม่มีใครรออยู่ (ต่อไม่สำเร็จจนเลิก) → ดึงคำตอบที่เซิร์ฟเวอร์ทำต่อไว้ ถ้ายังไม่มีก็ต่อสตรีม · คำถามเดียวกันไม่ถี่กว่า 15 วินาที
async function textWake() {
  if (document.body.dataset.page !== 'chat' || document.visibilityState !== 'visible' || !navigator.onLine || !chat.id || chat.busy || chat.agentBusy || chat.imgWake || chat.msgs.at(-1)?.role !== 'user' && !chat.msgs.at(-1)?.lost) return;
  const k = chat.id + ':' + chat.msgs.length + ':' + Math.floor(Date.now() / 15e3); if (chat.wokeFor === k) return; chat.wokeFor = k; if (chat.msgs.at(-1).lost) return liveJoin();
  const list = await api('/chats/' + chat.id).catch(() => null);
  if (chat.busy || chat.wokeFor !== k) return;
  if (list && list.length > chat.msgs.length) { chat.msgs = rowsIn(list); $('#e').textContent = ''; renderAll(); loadSide(); return; }
  if (chat.msgs.at(-1)?.role === 'user') send({ resume: true });
}
/** อีกเครื่องกำลังคุยแชตเดียวกันอยู่ หรือหน้านี้เคยต่อกลับไม่ได้: ดึงข้อความล่าสุดมาแสดง ดูคำตอบที่กำลังพิมพ์ แล้วส่งข้อความในคิวเมื่อจบ */
async function liveJoin() {
  const id = chat.id, list = await api('/chats/' + id).catch(() => null); if (!list || chat.id !== id || chat.busy) return;
  chat.msgs = rowsIn(list); $('#e').textContent = ''; renderAll(); if (list.at(-1)?.role === 'user') send({ resume: true }); else qNext(id);
}
// ร่างข้อความในช่องพิมพ์ ต่อแชต (sessionStorage: อยู่ถึงปิดแท็บ ไม่ค้างในเครื่องถาวร) · ลบเมื่อส่งสำเร็จ
const draft = {
  key: () => 'draft:' + (chat.id || 'new'),
  get() { try { return sessionStorage.getItem(this.key()) || ''; } catch { return ''; } },
  set(v) { try { if (v && v.trim()) sessionStorage.setItem(this.key(), v.slice(0, 50000)); else sessionStorage.removeItem(this.key()); } catch { /* โหมดส่วนตัว/เต็ม: ข้าม */ } },
  del() { clearTimeout(chat.draftT); try { sessionStorage.removeItem(this.key()); sessionStorage.removeItem(this.fkey()); } catch { /* ข้าม */ } },
  // ข้อความยาวที่วางแล้วกลายเป็นไฟล์แนบ อยู่ต่อหลังรีเฟรชเหมือนข้อความในช่อง
  fkey: () => 'draftf:' + (chat.id || 'new'),
  keep() { try { const l = chat.files.filter(f => f.paste); if (l.length) sessionStorage.setItem(this.fkey(), JSON.stringify(l)); else sessionStorage.removeItem(this.fkey()); } catch { /* เต็ม: ข้าม */ } },
  files() { try { return JSON.parse(sessionStorage.getItem(this.fkey()) || '[]'); } catch { return []; } },
};
/** ผลลัพธ์ที่ .made = แผงแสดงของใหม่แล้ว · ตัวมันเอง = AI ตรวจงานเสร็จแล้ว (design.js: made) */
function kdRun(ai, round) { if (window.KD) return KD.made(ai, round); const j = kdChat().then(() => window.KD && KD.made(ai, round)).catch(() => {}); j.made = j; return j; }
/** ส่วนของหน้าเว็บที่ผู้ใช้ล็อกไว้ในแชตนี้ (design.js เก็บในเครื่อง): บอก AI ทุกครั้งที่สั่งงาน แม้ปิดแผงไปแล้ว · ไม่แสดงในบับเบิล (KD_RE) */
function kdLocks(said) {
  const ids = [...new Set(chat.msgs.flatMap(m => [...String(m.content || '').matchAll(/\[\[art:(\d+)\|/g)].map(x => +x[1])))], out = window.KD?.page && !KD.page.id ? KD.art.S.locks.map(l => `- ${l.sel} (${l.what})`) : [];
  for (const id of ids) { try { for (const l of JSON.parse(localStorage.getItem('kdLocks:art:' + id) || '[]')) if (l?.sel) out.push(`- Artifact id=${id} ${l.sel} (${l.what})`); } catch { /* ไม่มีที่เก็บ */ } }
  return out.length ? `\n\n[Kyber Design]\nผู้ใช้ล็อกเฉพาะส่วนเหล่านี้ไว้ ห้ามแก้ทั้ง HTML และหน้าตาของส่วนนี้ ส่วนอื่นของหน้าแก้ใน Artifact ได้ตามที่สั่ง:\n${out.join('\n')}${inEnglish(said) ? EN_NOTE : ''}` : '';
}
// งานรูปสินค้า (product_photo): ส่งรูปละเอียดกว่าปกติ สินค้าที่ตัดพื้นหลังแล้วจะได้ไม่เบลอ · ต้นฉบับอยู่ในหน่วยความจำของหน้าเท่านั้น
const PIC_RAW = new Map(), SHOP_SAY = /พื้นหลัง|พื้น\s?ขาว|ไดคัท|(?:รูป|ภาพ)สินค้า|ลงขาย|shopee|lazada|ช้อปปี้|ลาซาด้า|tiktok shop|background|cut ?out|product (?:photo|picture|image|shot)/i;
const bigPics = async () => { bigPics.on = true; try { chat.images = await Promise.all(chat.images.map(async u => { const f = PIC_RAW.get(u); if (!f) return u; PIC_RAW.delete(u); try { const b = await createImageBitmap(f), s = Math.min(1, 2048 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); for (const q of [.9, .8, .68]) { const x = c.toDataURL('image/jpeg', q); if (x.length < 19e5) return x; } } catch { /* ใช้รูปที่ย่อไว้ */ } return u; })); } finally { bigPics.on = false; } };
async function send({ regenerate = false, resume = false, edit_id = null, edit_text = '', model: forced = null, own = null, slot = 0 } = {}) { const relay = !!chat.pyAuto; // relay = ผลรันที่ส่งต่อเอง · slot = รอคิวมากี่ครั้งแล้ว · own = ข้อความจาก Kyber Design (จุดที่วง หรือผลที่ AI เปิดดูงานตัวเอง) ไม่แตะช่องพิมพ์
  if (own) { if (chat.busy) return; } else if (!regenerate && !resume && !edit_id && window.KD?.art.marked() && !chat.busy && !chat.images.length && !chat.files.length) { const t = $('#t'), x = t.value.trim(); t.value = ''; t.oninput?.(); return KD.art.send('edit', x); } // วงจุดไว้แล้วพิมพ์สั่งในช่องแชต = สั่งกับจุดที่วง
  if (!own && !regenerate && !resume && !edit_id && acTake($('#t').value)) { $('#t').value = ''; $('#t').oninput?.(); return; } // /autocompact (app.js)
  if (!own && !regenerate && !resume && !edit_id && /^\/usage\s*$/i.test($('#t').value)) { $('#t').value = ''; $('#t').oninput?.(); return SLASH_BUILTIN[0].run(); } // พิมพ์ /usage แล้วกดส่ง: เปิดหน้าการใช้งาน ไม่ส่งให้ AI
  if (!own && !regenerate && !resume && !edit_id && chkTake($('#t').value)) { $('#t').value = ''; $('#t').oninput?.(); return; } // /check (checker.js)
  let advFirst = false; if (!own && !regenerate && !resume && !edit_id && !agentOn()) { const x = advTake($('#t').value); if (x === '') { $('#t').value = ''; $('#t').oninput?.(); return; } if (x && !chat.busy) { $('#t').value = x; advFirst = true; } } // /advisor (advisor.js)
  if (!own && !regenerate && !resume && !edit_id && !agentOn() && !chat.busy && waysGo($('#t').value, { put: v => { $('#t').value = v; $('#t').dispatchEvent(new Event('input')); }, ok: cloudOk(), cloud: () => switchMode('cowork', '/chat?mode=cowork&text=' + encodeURIComponent($('#t').value.trim().slice(0, 4000))), pc: PCD?.agent ? async () => { const t = $('#t').value; localStorage.setItem('pcAgent', '1'); if (chatLocked()) { go('/chat'); await new Promise(ok => setTimeout(ok, 400)); } await chatEnvPick('pc'); prefill('#t', t); } : null })) return; // /ways <งาน> (advisor.js)
  if (!own && !regenerate && !resume && !edit_id && !chat.busy) { if (bigPics.on) return; if (SHOP_SAY.test($('#t').value) && chat.images.some(u => PIC_RAW.has(u))) await bigPics(); }
  mwSeen(); if (!own && !regenerate && !resume && !edit_id) longText();
  if (chat.busy) { if (!regenerate && !resume && !edit_id && qHas()) qAdd(); return; } // กำลังทำงาน: ข้อความเข้าคิว ส่งเองเมื่องานนี้เสร็จ (กด "แทรกเลย" ในคิว = ให้ Agent เห็นทันที)
  if (!own && !regenerate && !resume && !edit_id && isImgMode() && $('#t').value.trim() !== chat.enhanced && (chat.images.length || localStorage.getItem('imgAuto') !== '0')) { // โหมดสร้างภาพ: ปรับ prompt ก่อนส่ง (แนบรูป = ต้องปรับ เพราะใช้รูปเป็นแรงบันดาลใจ)
    setBusy(true); const ok = await enhancePrompt(true); setBusy(false);
    if (ok === 'net') { chat.imgWake = 'send'; if (document.visibilityState === 'visible') imgWake(); return; } // เน็ตหลุดตอนปิดจอ: กลับมาแล้วส่งต่อให้เอง
    if (!ok) return;
  }
  // แพลนไม่รวม Agent และไม่มีแพ็ก/เครดิต: บอกก่อนส่ง และให้ปิด Agent แล้วส่งเป็นแชตปกติได้ในแตะเดียว (เดิมขึ้นว่า "แพลนไม่รวมโมเดลนี้")
  if (!own && !regenerate && !resume && !edit_id && agentOn() && me.plan?.paid && !me.plan.agent && !(me.balance >= 1)) {
    const pk = await api('/agent-pack').catch(() => null);
    if (!pk?.active) {
      const off = await confirmSheet(`แพลน ${me.plan.name} ยังไม่รวมโหมด Agent (มีในแพลน Plus ขึ้นไป หรือซื้อแพ็ก Agent) · ปิดโหมด Agent แล้วส่งเป็นแชตปกติด้วยลิมิตแพลนได้เลย`, { title: 'โหมด Agent', ok: 'ปิด Agent แล้วส่ง', cancel: 'ดูแพลน' });
      if (!off) return go('/plans');
      localStorage.setItem('pcAgent', '0'); modelUI();
    }
  }
  if (!own && !regenerate && !resume && !edit_id && agentOn() && noAgent(curModel())) { const can = pickOrder(me.models).filter(x => !noAgent(x) && !x.locked && x.provider !== 'image'), alt = can.filter(x => /code/.test(x.cats || '')).sort((a, b) => a.multiplier - b.multiplier)[0] || can[0]; if (alt) { $('#model').value = String(alt.id); localStorage.setItem('model', String(alt.id)); modelUI(); toast(`โหมด Agent ใช้ ${alt.name} แทน เพราะโมเดลเดิมไม่รองรับ Agent`); } }
  if (!own && !regenerate && !resume && !edit_id && agentOn()) { const tx = $('#t').value.trim(); if (chat.files.length) toast('โหมด Agent: ไฟล์แนบใช้ไม่ได้ พิมพ์ @พาธ เพื่ออ้างไฟล์ในโฟลเดอร์แทน (แนบรูปได้)'); if (tx && pcOn()) { const sw = swarmText($('#pcsw'), tx); if (sw !== tx) { $('#t').value = sw; swarmOn($('#pcsw'), false); return agentSend(sw); } } return tx ? agentSend(tx) : undefined; }
  if (!own && !regenerate && !resume && !edit_id) { const due = origDue(), late = origLate(); if (due.length || late.length) { if (chat.origBusy) return; const at = chat.files; chat.origBusy = true; try { await Promise.all([origAll(due), origLateUp(late)]); } finally { chat.origBusy = false; } if (chat.files !== at) return; } }
  const quiet = regenerate || resume || !!edit_id, t = $('#t'); let text = own ? own.text + (own.block || '') + (own.auto ? askedInEnglish(chat.msgs) ? EN_NOTE : '' : kdLocks(own.text) || (inEnglish(own.text) ? EN_NOTE : '')) : edit_id ? edit_text : quiet ? '' : t.value.trim() && t.value.trim() + kdLocks(t.value); const imgs = own ? own.images || [] : quiet ? [] : chat.images, m = forced || curModel();
  const files = quiet || own ? [] : chat.files, audio = quiet || own || !m?.audio ? [] : chat.audio || [];
  if (!m) return showErr('ยังโหลดรายการโมเดลไม่เสร็จ ลองรีเฟรชหน้าแล้วส่งอีกครั้ง');
  if (files.some(f => f.text == null)) return showErr('รออ่านไฟล์ให้เสร็จก่อน');
  if (!quiet && !text && !imgs.length && !files.length && !audio.length) return;
  if (!quiet && !text && !imgs.length && !audio.length) text = pasteAsk(files);
  $('#e').textContent = '';
  if (edit_id) { /* already sliced */ } else if (resume) { if (chat.msgs.at(-1)?.role !== 'user') return; } // ต่อคำตอบ: ต้องมีคำถามค้างอยู่
  else if (regenerate) { if (chat.msgs.at(-1)?.role === 'assistant') chat.msgs.pop(); }
  else if (own) { autoRetry = 0; chat.msgs.push({ role: 'user', content: text, imgs: imgs.length ? imgs : null, look: own.look, auto: own.auto }); appendMsg(chat.msgs.at(-1)); }
  else {
    autoRetry = 0; try { localStorage.setItem('sent1', '1'); } catch { /* */ } if (!chat.pcAuto) chat.pcRound = 0; chat.pcAuto = false; if (!chat.pyAuto) chat.pyRound = 0; chat.pyAuto = false;
    draft.del(); t.value = ''; t.style.height = 'auto'; chat.images = []; chat.files = []; chat.audio = []; drawThumbs();
    chat.msgs.push({ role: 'user', content: withFiles(text || (audio.length ? 'ฟังเสียงนี้แล้วสรุปให้หน่อย' : files.length ? 'อ่านไฟล์นี้' : 'อธิบายรูปนี้'), files) + audio.map(a => `\n\n[แนบเสียง: ${a.name}]`).join(''), imgs: imgs.length ? imgs : null });
    appendMsg(chat.msgs.at(-1));
  }
  if (!own?.auto && !resume) window.KD?.art.begin(imgs);
  let ai = { role: 'assistant', content: '', model: m.name, streaming: true };
  chat.msgs.push(ai);
  if (quiet) renderAll(); else appendMsg(ai);
  setBusy(true); chat.ctrl = new AbortController(); if (chat.voice) { voiceReset(); vstate('think'); } const run = chat.run = {}; // run.detached = ผู้ใช้สลับไปแชตอื่น: คำตอบนี้ทำต่อเบื้องหลัง ไม่ต้องแตะหน้าจอ
  const t0 = Date.now(), top0 = chat.top;
  chat.runEnded = false; let acted = false, started = false, streamErr = null, aborted = false, raf = 0, old = false, res = null; // old = กำลังรับส่วนที่ AI ทำไปแล้วก่อนเปิดหน้านี้ แสดงทันทีไม่ค่อย ๆ พิมพ์
  // พิมพ์ตัวอักษรแบบไหลลื่น: ข้อความมาเป็นก้อน ๆ แต่แสดงทีละนิดทุกเฟรม (ค้างมากก็เร่งให้ทัน) · ผู้ใช้ที่ลดการเคลื่อนไหวเห็นทันที
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let shown = 0;
  const tick = () => {
    raf = 0; const full = ai.content || '';
    if (calm || old || hasSegs(ai) && !wkOf(ai) || chat.msgs.at(-1) !== ai) { shown = full.length; return updateLast(); }
    shown = Math.min(full.length, shown + Math.max(3, Math.ceil((full.length - shown) / 6)));
    const box = $('#msgs'), stick = nearBottom(box);
    paintStreaming(box.lastElementChild, shown < full.length ? { ...ai, content: full.slice(0, shown) } : ai);
    if (stick) toEnd(box);
    if (shown < full.length) raf = requestAnimationFrame(tick);
  };
  try {
    res = await stream({ task: isTask() || undefined, img_size: IMG_SIZES[imgSize()][0], chat_id: chat.id, folder_id: !chat.id && chat.spaceId ? chat.spaceId : undefined, model_id: m.id, lane: laneOf(m) || undefined, text, images: imgs, files, audio: audio.length ? audio.map(a => ({ name: a.name, data: a.data })) : undefined, regenerate, resume, edit_id, search: localStorage.getItem('web') === '1' && !!site.search, tutor: localStorage.getItem('tutor') === '1' || undefined, smart: localStorage.getItem('smart') === '1' && isTask() && /\bopus\b(?!.*\beco\b)/i.test(m.name) || undefined, advisor: advBody(advFirst), check: chkBody(), bon: localStorage.getItem('bon') === '1' && !!me?.plan?.paid || undefined, skill_ids: chat.skills, mcp_ids: chat.mcps, mcp_off: mcpOff(), local: pcOn() ? { os: navigator.userAgentData?.platform || navigator.platform, folder: chat.pc.name, mcp: chat.pcTools || [], screen: !!chat.screen } : undefined,
      effort: m.effort !== 'none' ? $('#effort').value || null : null }, chat.ctrl.signal, (d, was) => {
      started = true; old = !!was;
      if (d.chat_id && !chat.id) { setChatId(d.chat_id); lateUrl('chat', '/chat?id=' + d.chat_id, true); }
      if (d.model) ai.model = d.model;
      if (d.advisor || d.step?.k === 'adv' || d.done) (d.done ? advDone : advEvent)(d); if (d.checker || d.step?.k === 'chk') chkEvent(d);
      noteOf(ai, d); if (d.fallback) ai.model = d.fallback; if (d.smart) { ai.model = d.smart.executor; ai.note = (ai.note ? ai.note + ' · ' : '') + `Smart: ${d.smart.planner} วางแผน · ${d.smart.executor} ลงมือ`; } if (d.bon) ai.note = (ai.note ? ai.note + ' · ' : '') + '🔥 รวมคำตอบจาก ' + d.bon.join(', ');
      if (d.todo) { ai.todos = d.todo; const el = $('#msgs')?.lastElementChild?.querySelector('.task-todo'); if (el) el.outerHTML = taskTodoHTML(ai); else { const b = $('#msgs')?.lastElementChild?.querySelector('.b'); b?.insertAdjacentHTML('beforebegin', taskTodoHTML(ai)); } window.WP?.soon(); }
      if (d.cut && chat.voice) { voiceReset(); chat.vpos = Math.max(0, ai.content.length - d.cut); } // หยุดอ่านออกเสียงส่วนที่วนซ้ำ
      if (d.t || d.th || d.cut || d.step) { if (!d.step && !was) ai.tf ||= Date.now(); onStreamEvent(ai, d); if (d.t?.includes("]]")) ufLive(ai.content); if (!raf) raf = requestAnimationFrame(tick); window.WP?.soon(); if (d.t && chat.voice) voiceFeed(ai.content, false); }
      if (d.forgot) (ai.forgot ||= []).push(d.forgot); // เรื่องที่ AI เพิ่งลืม: มีให้กดเอากลับเฉพาะหน้าที่เปิดอยู่
      if (d.mcp && !['ไฟล์', 'เว็บ', 'zip'].includes(d.mcp.server)) acted = true; // เรียกแอปภายนอกไปแล้ว: ห้ามถามใหม่เอง (อาจส่งซ้ำ) ให้ผู้ใช้กดลองใหม่เอง
      if (d.error) streamErr = d.error; if (d.done || d.error) chat.runEnded = true; // รอบนี้จบที่เซิร์ฟเวอร์แล้ว: ลองใหม่ต้องเริ่มรอบใหม่ (resume จะได้ผลเดิมที่พังซ้ำ)
      if (d.tok) { ai.tin = d.tok.in; ai.tout = d.tok.out; ai.tcr = d.tok.cr || 0; if (ai.tf && d.tok.out && !resume && !ai.back) { const sec = (Date.now() - ai.tf) / 1000; if (sec >= 0.5) ai.tps = d.tok.out / sec; } sbDraw(); }
      if (d.ctx) { chat.ctx = { ...d.ctx, id: chat.id }; sbDraw(); }
      if (d.squeeze) { const id = chat.id, q = { chat_id: id, model_id: +curModel()?.id || '' }; sumWait(q, () => chat.msgs, () => chat.id === id, () => { chat.ctx = null; sumLine($('#msgs'), chat.msgs); head(); sbDraw(); }); } // กำลังย่อแชต: สตรีมปิดก่อนย่อเสร็จ
      if (d.trimmed) toast('context เต็ม: ตัดข้อความเก่าบางส่วนออกจากที่ส่งให้ AI ลองย่อแชตหรือเปิดแชตใหม่', 'bad');
      if (d.done) { const prev = (d.sub_id && me.subs?.find(x => x.id === d.sub_id)) || me.usage; ai.pct = Math.max(0, d.pctWeek - prev.pctWeek); setUsage(d); if (d.mid) ai.mid = d.mid; }
    }, {
      open: ({ age }) => { if (age && (resume || started)) CHWORK.since = Date.now() - age; if (started) ai.back = true; },
      wait: on => { if (chat.run === run) CHWORK.net = on; },
      anew: () => { aiAnew(ai); shown = 0; streamErr = null; if (chat.voice) voiceReset(); updateLast(); }
    });
    if (res.idle && res.list && chat.run === run) { // คำตอบจบไปแล้วตอนปิดจอ: เอาฉบับที่บันทึกไว้มาแสดง แล้วทำขั้นต่อไปเหมือนรับสดจนจบ
      chat.msgs = rowsIn(res.list); ai = chat.msgs.at(-1); chat.runEnded = true; api('/me').then(d => { me = d; setUsage(d.usage); }).catch(() => {});
      if (!started) { setBusy(false); renderAll(); loadSide(); return void setTimeout(() => qNext(chat.id), 400); } // เพิ่งเปิดหน้า: แค่แสดงคำตอบ
    } else if (res.idle) { chat.runEnded = true; if (started) streamErr = L4('คำตอบนี้หยุดกลางทาง กดลองใหม่เพื่อให้ AI ตอบอีกครั้ง', 'This answer stopped half way. Try again to get a new one.'); }
    cancelAnimationFrame(raf); raf = 0; // จบแล้ว: หยุดพิมพ์ทีละนิด ให้ขั้นถัดไปแสดงข้อความเต็ม
  } catch (x) {
    cancelAnimationFrame(raf); raf = 0;
    if (x.name === 'AbortError' && run.detached) return; // สลับแชตแล้ว: เซิร์ฟเวอร์ตอบต่อและบันทึกเอง เปิดแชตนั้นกลับมาจะเห็นคำตอบ
    if (x.name === 'AbortError') {
      aborted = true;
      setTimeout(() => api('/me').then(d => { me = d; setUsage(d.usage); }).catch(() => {}), 1500);
      // เซิร์ฟเวอร์ยังตอบต่อเบื้องหลัง (waitUntil) แล้วบันทึกคำตอบไว้ → ดึงกลับมาแสดงให้เอง
      if (chat.id) setTimeout(async () => {
        if (chat.busy) return;
        const list = await api('/chats/' + chat.id).catch(() => null);
        if (!list || chat.busy || list.length <= chat.msgs.length) return;
        chat.msgs = rowsIn(list); $('#e').textContent = ''; renderAll(); loadSide();
      }, 6000);
    }
    else if (x.status === 429 && /กำลังตอบข้อความก่อนหน้า/.test(x.message) && !chat.lockRetry) { // คำตอบเดิมค้าง (เช่น โมเดลเงียบ): หยุดคำตอบเดิมแล้วส่งใหม่ให้เอง 1 ครั้ง
      chat.lockRetry = true; chat.msgs.pop(); if (chat.msgs.at(-1)?.role === 'user' && !regenerate && !resume) chat.msgs.pop(); setBusy(false); renderAll(); showErr('กำลังหยุดคำตอบเดิมที่ค้างอยู่ แล้วส่งใหม่ให้…');
      await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stop: true, chat_id: chat.id || null }) }).catch(() => {});
      await new Promise(r => setTimeout(r, 1200)); if (!own) { $('#t').value ||= text; if (!quiet) { chat.images = imgs; chat.files = files; chat.audio = audio; } } try { return await send({ regenerate, edit_id, edit_text, model: forced, own }); } finally { chat.lockRetry = false; }
    }
    else if (x.busy) { // AI กำลังตอบต่อจากผลงานเบื้องหลังอยู่: ข้อความนี้เข้าคิว แล้วส่งให้เองเมื่อคำตอบนั้นจบ (มีไฟล์เสียง = คืนไว้ในช่องพิมพ์ คิวเก็บไฟล์เสียงไม่ได้)
      const att = audio.length, k = cqKey(); chat.msgs.splice(quiet ? -1 : -2);
      if (own) { /* งานของ Kyber Design ไม่เข้าคิว */ } else if (att) { t.value = text; chat.images = imgs; chat.files = files; chat.audio = audio; drawThumbs(); } else if (!quiet) CQ.set(k, [{ text, images: imgs, files }, ...(CQ.get(k) || [])]);
      setBusy(false); renderAll(); if (quiet || att || own) showErr(x.message); if (x.live) return void liveJoin(); bgWatch().catch(() => {}); return;
    }
    else if (!started && !quiet && !own && relay && slot < 60 && /กำลังตอบพร้อมกันครบ/.test(x.message)) { // เปิดหลายแชตจนเต็มช่อง: ผลรันที่ส่งต่อเองต้องรอคิวแล้วไปต่อ เดิมงานหยุดกลางทางโดยผลค้างในช่องพิมพ์
      const at = chat.id; chat.msgs.splice(-2, 2); setBusy(false); renderAll(); showErr('ตอบพร้อมกันเต็มแล้ว กำลังรอคิว แล้วจะทำต่อให้เอง'); await new Promise(r => setTimeout(r, 5000)); if (chat.id !== at || chat.busy) return;
      const keep = [t.value, chat.files, chat.images]; t.value = text; chat.files = files; chat.images = imgs; chat.pyAuto = true; const p = send({ model: forced, slot: slot + 1 }); [t.value, chat.files, chat.images] = keep; drawThumbs(); return p;
    }
    else if (!started && !quiet && x instanceof TypeError && !x.told && (res = await sentAnyway({ id: chat.id, text, msgs: chat.msgs, seen: top0 }, chat.ctrl?.signal)) && chat.run === run && !run.detached) { // ส่งถึงแล้วแต่ปิดจอก่อนได้คำตอบแรก: อยู่ต่อในแชตนั้น
      if (!chat.id) { setChatId(res.id); lateUrl('chat', '/chat?id=' + res.id, true); } chat.msgs = rowsIn(res.list); setBusy(false); renderAll(); loadSide(); return chat.msgs.at(-1)?.role === 'user' ? send({ resume: true }) : void 0;
    }
    else if (chat.run !== run || run.detached) return; // สลับแชตไประหว่างที่ถามเซิร์ฟเวอร์
    else if (!started && !quiet) { // เซิร์ฟเวอร์ยังไม่บันทึก: คืนข้อความให้แก้แล้วส่งใหม่
      chat.msgs.splice(-2, 2); if (!own) { t.value = text; chat.images = imgs; chat.files = files; chat.audio = audio; drawThumbs(); } setBusy(false); renderAll(); showErr(netMsg(x)); return;
    } else { streamErr = netMsg(x); if (x.lost) ai.lost = true; } // lost = ต่อกลับไม่ได้จนเลิก: ที่เห็นอยู่เป็นแค่ครึ่งแรก งานจริงอยู่ที่เซิร์ฟเวอร์ (liveJoin)
  }
  cancelAnimationFrame(raf);
  ai.streaming = false;
  const empty = !ai.content && !ai.thinking;
  if (empty && chat.msgs.at(-1) === ai) chat.msgs.pop();
  setBusy(false); renderAll();
  if (resume === 'bg' && empty && !streamErr && !aborted) return void bgWatch(); // คำตอบจากผลงานเบื้องหลังยังไม่เริ่มหรือจบไปแล้ว: tasks.js ถามใหม่เอง
  if (!streamErr && !aborted && !empty) { const g = parseImg(ai.content); if (g.prompt && g.prompt.length >= 12 && /\s/.test(g.prompt)) genImage(g.prompt, true, g.size); } // บล็อกรูปสั้นแค่คำเดียว (เช่น "test") = ขยะจากโมเดล ไม่สร้างรูป (เคยได้รูปผู้หญิงโผล่กลางงานเขียนโค้ด) // AI สั่งสร้างรูปเอง
  const firstAsk = chat.msgs.filter(x => x.role === 'user').length === 1, alt = streamErr && empty && !acted && !ai.lost && firstAsk && chat.id && autoRetry < 1 && chat.msgs.at(-1)?.role === 'user' ? altModel(ai.model, m) : null;
  if (alt) { autoRetry++; showErr(`${m.id === 'auto' ? 'โมเดลที่เลือกให้' : m.name} ตอบไม่ได้ตอนนี้ กำลังให้ ${alt.name} ตอบแทนอัตโนมัติ…`); return send({ ...redo(), model: alt }); } // คำถามแรกของแชต: ไม่ทิ้งให้เจอ error
  if (chat.voice && !aborted) { if (streamErr || empty) voiceListen(); else voiceFeed(ai.content, true); } // โหมดเสียง: พูดส่วนที่เหลือแล้วกลับไปฟัง
  if (streamErr) showErr(streamErr, ai.lost ? liveJoin : true);
  else if (aborted) showErr('หยุดแล้ว · ถ้าเซิร์ฟเวอร์ตอบจบแล้ว ระบบจะดึงคำตอบมาแสดงให้เอง');
  else if (empty) {
    // เดิม: ลบคำตอบทิ้งแล้วเงียบสนิท ไม่มีอะไรขึ้นเลย → ตอนนี้ลองต่อให้อัตโนมัติ 1 ครั้ง แล้วค่อยแจ้ง
    if (started && !acted && chat.id && !resume && autoRetry < 1) { autoRetry++; showErr('โมเดลยังไม่ได้ส่งคำตอบ กำลังลองใหม่ให้อัตโนมัติ…'); return send(redo()); }
    showErr(resume && res?.idle ? 'ข้อความนี้ยังไม่ได้คำตอบ กดลองใหม่เพื่อให้ AI ตอบ' : 'ไม่ได้คำตอบจากโมเดล ลองอีกครั้ง', true);
  }
  loadSide();
  if (!streamErr && !aborted && !empty && pcOn() && (pcCalls(ai.content).length || fileBlocks(ai.content).length)) return pcAct(ai);
  if (!streamErr && !aborted && pcOn() && chat.pcRound > 0 && !pcClean(ai.content).trim() && (chat.pcBlank || 0) < 2) { // ทำงานกับเครื่องอยู่ แล้วโมเดลตอบแค่ความคิด/ช่องว่าง (ไม่มีข้อความ ไม่มีคำสั่ง) → ขอให้ทำต่อเอง ไม่ต้องให้ผู้ใช้พิมพ์ "ทำต่อ"
    chat.pcBlank = (chat.pcBlank || 0) + 1; const t = $('#t'), keep = t.value; t.value = '[ระบบ] คำตอบล่าสุดว่าง ทำงานต่อจากผลล่าสุด: ใช้คำสั่ง RUN/READ/GREP ตามรูปแบบเดิม (บรรทัดละคำสั่ง ไม่มีแท็กอื่นต่อท้าย) หรือสรุปถ้างานเสร็จแล้ว'; chat.pcAuto = true; const p = send(); t.value = keep; return p;
  }
  if (pcClean(ai.content).trim()) chat.pcBlank = 0;
  if (!streamErr && !aborted && !empty && parseTools(ai.content).py.length) return pyRun(ai); // AI เรียก run_python: รันในเบราว์เซอร์แล้วส่งผลกลับให้ทำต่อ
  if (!streamErr && !aborted && !empty && (window.KD?.page || /\[\[art:\d+\|/.test(ai.content))) chat.artJob = kdRun(ai, own?.auto ? own.round + 1 : 1); // แผงข้างแชตแสดงเวอร์ชันใหม่ แล้ว AI เปิดดูงานตัวเอง
  else if (!streamErr && !aborted && !empty) window.WP?.page(ai); // หน้าเว็บมาเป็นก้อนโค้ด (แพลนที่ไม่มี Artifact)
  if (!streamErr && !aborted && !empty) { setTimeout(() => qNext(chat.id), 600); firstTip(); schedTip(); } else qDraw();
  if (!streamErr && !aborted && Date.now() - t0 > 15000) PCD?.notify('Kyber ตอบเสร็จแล้ว', hideMarks(ai.content).replace(/[#*`>\[\]]/g, '').slice(0, 140)); // แอป Desktop: แจ้งเตือนเมื่อสลับไปทำอย่างอื่นระหว่างรอ
}

// ---------- ใช้คอมเครื่องนี้ (แอป Kyber Harness) ----------
// AI เขียนบรรทัด LIST / READ / RUN / MCP หรือบล็อก file=… → หน้าเว็บในแอปทำในเครื่อง (เฉพาะโฟลเดอร์ที่ผู้ใช้เลือก) แล้วส่งผลกลับเป็นข้อความถัดไปให้ AI ทำต่อ
// RUN และการตั้งค่า MCP ถามอนุญาตด้วยหน้าต่างของ Windows (แอปเป็นคนถาม หน้าเว็บกดแทนไม่ได้) · เขียนไฟล์ถามในหน้านี้ก่อน
const PCD = window.astraDesktop?.fs ? window.astraDesktop : null;
// เมาส์ของแต่ละ agent ทับภาพจอสด: ตำแหน่งมาจากเครื่องของงาน (พิกัดจอ w×h) · สีคงที่ต่อ agent · lab=false = ภาพย่อ ไม่มีชื่อ
const CW_CUR = ['#ff5a4e', '#3ccf8e', '#f3b45a', '#5aa9ff', '#c084fc', '#f472b6', '#22d3ee', '#a3e635'];
function cwCursors(host, s, lab = true) {
  const list = s?.cursors, w = s?.w || 1280, h = s?.h || 860, seen = new Set(); if (s) host.style.aspectRatio = w + ' / ' + h;
  for (const c of Array.isArray(list) ? list : []) {
    const id = String(c.id); seen.add(id);
    let el = [...host.querySelectorAll('.cw-cur')].find(e => e.dataset.id === id);
    if (!el) { el = document.createElement('span'); el.className = 'cw-cur'; el.dataset.id = id; let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; el.style.setProperty('--c', id === 'main' ? '#f2f2f2' : CW_CUR[h % CW_CUR.length]);
      el.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 1l11 6.2-4.9 1.3L6.6 14z"/></svg>' + (lab ? '<b></b>' : ''); host.append(el); }
    el.style.left = Math.max(0, Math.min(100, c.x / w * 100)) + '%'; el.style.top = Math.max(0, Math.min(100, c.y / h * 100)) + '%';
    el.classList.toggle('idle', c.age > 20e3); if (lab) el.lastChild.textContent = c.name || id;
  }
  host.querySelectorAll('.cw-cur').forEach(e => seen.has(e.dataset.id) || e.remove());
}
// จอของทีม AI: หนึ่งช่องต่อ agent (แต่ละตัวมีเบราว์เซอร์ของตัวเอง ทำงานพร้อมกัน) · list = [{ id, name, src|image, cursors, w, h }]
function cwGrid(grid, list, keep) { // keep = id ของจอที่รอบนี้โหลดภาพไม่ทัน: คงภาพเดิมไว้ ไม่ลบ
  const seen = new Set();
  for (const s of list) {
    const id = String(s.id); seen.add(id); let t = [...grid.children].find(e => e.dataset.id === id);
    if (!t) { t = document.createElement('figure'); t.dataset.id = id; t.innerHTML = '<div class="cw-live-scr"><img alt=""></div><figcaption></figcaption>'; grid.append(t); }
    t.lastChild.textContent = s.name || id; cwCursors(t.firstChild, s, false); cwSetImg(t.querySelector('img'), s.src || s.image);
  }
  [...grid.children].forEach(e => seen.has(e.dataset.id) || keep?.has(e.dataset.id) || e.remove());
}
const cwSetImg = (img, src) => { const old = img.src; img.src = src; if (old.startsWith('blob:')) URL.revokeObjectURL(old); };
// แอปคอม: จอสดของเบราว์เซอร์ซ่อนที่ Agent ใช้ในเครื่องลูกค้า + เมาส์ของแต่ละ agent · ดูอย่างเดียว (หน้าต่างซ่อน ไม่ใช้เมาส์และบัญชีของลูกค้า)
function pcWatch(sid, on) {
  const host = app.querySelector('.chat > .main'); if (!host || $('#pcwatch') || !PCD?.agent?.live) return;
  const get = async () => { const s = await PCD.agent.live(sid).catch(() => null); return s?.image?.length > 200 ? s : null; }; // หน้าต่างซ่อนที่ยังไม่วาด = ภาพว่าง: ยังไม่โชว์ (เดิมขึ้นไอคอนรูปแตก)
  const b = Object.assign(document.createElement('button'), { type: 'button', id: 'pcwatch', className: 'cw-watch', hidden: true }); b.setAttribute('aria-label', 'ดูจอของ AI สด');
  b.innerHTML = '<div class="cw-watch-scr"><img alt=""></div><span><i></i>จอของ AI · สด</span>'; host.append(b); const img = b.querySelector('img');
  b.onclick = () => sheet('จอของ AI (สด)', '<div class="cw-live ro"><div class="cw-live-url muted" id="lvu"></div><div class="cw-live-scr"><img id="lvi" alt="หน้าจอเบราว์เซอร์ของ AI"></div><div class="cw-grid" id="lvg" hidden></div><small class="muted">เบราว์เซอร์ของ AI ในเครื่องคุณ เป็นหน้าต่างซ่อน ไม่ใช้เมาส์และบัญชีของคุณ · ดูได้อย่างเดียว</small></div>', async d => {
    const big = d.querySelector('#lvi'); while (document.body.contains(big) && on()) { const s = await get(); if (s) { const many = s.screens?.length > 1, grid = d.querySelector('#lvg'); grid.hidden = !many; big.parentElement.hidden = many; if (many) { d.querySelector('#lvu').textContent = `ทีม AI ${s.screens.length} จอ ทำงานพร้อมกัน`; cwGrid(grid, s.screens); } else { d.querySelector('#lvu').textContent = s.url || ''; cwCursors(big.parentElement, s); big.src = s.image; } } await new Promise(ok => setTimeout(ok, 1200)); }
    if (document.body.contains(big)) d.querySelector('#lvu').textContent = 'หน้าจอปิดแล้ว';
  });
  (async () => { while (b.isConnected && on()) { if (!document.hidden && !document.querySelector('.cw-live')) { const s = await get(); if (s) { cwCursors(img.parentElement, s, false); img.src = s.image; } b.hidden = !s; } await new Promise(ok => setTimeout(ok, 2500)); } b.remove(); })();
}

const PC_LINE = /^[ \t]*(LIST|READ|GREP|RUN|MCP|SCREEN|CLICK|DOUBLE|RIGHT|TYPE|KEY|SCROLL|WAIT)\b[ \t]*(.*)$/gm, PC_SCREEN = new Set(['SCREEN', 'CLICK', 'DOUBLE', 'RIGHT', 'TYPE', 'KEY', 'SCROLL', 'WAIT']), PC_RES = '[ผลจากเครื่อง]', PC_MAX = 15;
const pcOn = () => !!(PCD && chat.pc && chatEnvOf() === 'pc'); // ในแอป: ตามที่ทำงานที่เลือกตอนเริ่ม session · ไม่งั้น AI ได้แค่บอกให้ผู้ใช้รันคำสั่งเอง
const pcClean = text => String(text || '').replace(/<\/?\s*｜?\s*DSML\s*｜?[^>\n]*>/g, '').replace(/<\/?(?:parameter|invoke|function_calls|tool_call|calls)\b[^>\n]*>/g, '').replace(/[\u200b-\u200f\u2060-\u2064\ufeff]/g, ''); // DeepSeek บางครั้งพ่นแท็กเรียกเครื่องมือของตัวเอง (｜DSML｜) ปนท้ายคำสั่ง → คำสั่งพังบน Windows
const pcCalls = text => { const seen = new Set(); return [...pcClean(String(text || '').replace(/```[\s\S]*?```/g, '').replace(/\u2063+/g, '\n')).matchAll(PC_LINE)].map(m => [m[1], m[2].trim()]).filter(([k, a]) => { const key = k + ' ' + a; if (!a && k !== 'LIST' && k !== 'SCREEN') return false; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 12); }; // คำสั่งซ้ำในคำตอบเดียว = รันครั้งเดียว
const pcFmt = text => PCD ? String(text).split(/(```[\s\S]*?(?:```|$))/).map((p, i) => i % 2 ? p : p.replace(PC_LINE, (_, k, a) => '`⚙ ' + k + ' ' + a.replace(/`/g, "'").slice(0, 200) + '`')).join('') : text;
const pcTools = () => { if (pcOn()) PCD.mcp.tools().then(t => { chat.pcTools = t; }).catch(x => { chat.pcTools = []; toast('MCP ในเครื่อง: ' + x.message, 'bad'); }); };
async function pcInit() { if (!PCD) return; chat.pc = await PCD.fs.linked('chat').catch(() => null); chat.screen = await PCD.screen?.state().catch(() => false); pcTools(); modelUI(); }
function pcSheet() {
  sheet('ใช้คอมเครื่องนี้', `<div class="sheet-form"><p class="sheet-msg">AI อ่าน/เขียนไฟล์ รันคำสั่ง และใช้ MCP ในเครื่องนี้ได้ <b>เฉพาะในโฟลเดอร์ที่เลือก</b> · เขียนไฟล์ได้เองในโฟลเดอร์นี้ · รันคำสั่งถามในหน้าต่างของ Windows (เลือก "รันอัตโนมัติ" ได้ คำสั่งลบ/อันตรายยังถามเสมอ)</p>
    <p style="margin:0">${chat.pc ? `โฟลเดอร์: <b>${esc(chat.pc.path)}</b>${chat.pc.auto ? '<br>รันคำสั่งอัตโนมัติ: <b>เปิด</b> (ยกเว้นคำสั่งอันตราย) <button type="button" class="btn out sm" id="pcauto">ปิด</button>' : ''}` : 'ยังไม่ได้เลือกโฟลเดอร์'}</p>
    <div class="row"><button type="button" class="btn blue sm" id="pcpick">${ic('folder', 'sm')} ${chat.pc ? 'เปลี่ยนโฟลเดอร์' : 'เลือกโฟลเดอร์'}</button>${chat.pc ? `<button type="button" class="btn out sm" id="pcopen">เปิดโฟลเดอร์</button>` : ''}<button type="button" class="btn out sm" id="pcmcp">${ic('server', 'sm')} MCP ในเครื่อง</button>${PCD.roblox ? `<button type="button" class="btn out sm" id="pcrbx">${ic('play', 'sm')} Roblox Studio</button>` : ''}${PCD.plugins ? `<button type="button" class="btn out sm" id="pcplug">${ic('layers', 'sm')} ปลั๊กอิน</button>` : ''}${PCD.agent?.schedules ? `<button type="button" class="btn out sm" id="pcsch">${ic('bell', 'sm')} งานตั้งเวลา</button>` : ''}</div>
    ${chat.pc && PCD.agent ? `<label class="sw-row"><span class="sw"><input type="checkbox" id="pcag" ${localStorage.getItem('pcAgent') !== '0' ? 'checked' : ''}><span></span></span> <span><b>โหมด Agent</b> · ทำงานเองต่อเนื่องแบบ Claude Code (อ่าน/แก้ไฟล์ รันคำสั่ง ค้นเว็บ จนเสร็จ) · ใช้ลิมิตหรือเครดิตผ่าน API</span></label>
      <div id="pcagopt" style="display:grid;gap:8px" ${localStorage.getItem('pcAgent') !== '0' ? '' : 'hidden'}><div class="row"><select id="pcagm" style="width:auto">${AG_MODES.map(([k, l]) => `<option value="${k}" ${agMode() === k ? 'selected' : ''}>${l}</option>`).join('')}</select><select id="pcagr" style="width:auto">${[30, 80, 150, 200].map(n => `<option value="${n}" ${(+localStorage.getItem('pcAgentMax') || 80) === n ? 'selected' : ''}>สูงสุด ${n} รอบ</option>`).join('')}</select><select id="pcagh" style="width:auto" title="งานยาว: ครบรอบแล้ว Agent ทำต่อเองเป็นช่วง ๆ จนงานเสร็จ ครบเวลา ลิมิตหมด หรือไม่คืบหน้า · คอมไม่หลับระหว่างทำ">${[[0, 'ไม่ทำงานยาว'], [2, 'งานยาว 2 ชม.'], [6, 'งานยาว 6 ชม.'], [12, 'งานยาว 12 ชม.'], [24, 'งานยาว 24 ชม.']].map(([h, l]) => `<option value="${h}" ${(+localStorage.getItem('pcAgentHours') || 0) === h ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select id="pcags" style="width:auto"><option value="code" ${localStorage.getItem('pcAgentStyle') !== 'work' ? 'selected' : ''}>งานโค้ด</option><option value="work" ${localStorage.getItem('pcAgentStyle') === 'work' ? 'selected' : ''}>งานทั่วไป / เอกสาร</option></select><select id="pcagb" style="width:auto">${[0, 5, 20, 50, 100].map(n => `<option value="${n}" ${(+localStorage.getItem('pcAgentBudget') || 0) === n ? 'selected' : ''}>${n ? `เพดาน ฿${n}/งาน` : 'ไม่จำกัดเงินต่องาน'}</option>`).join('')}</select></div>
        <div id="pcpack" class="muted" style="font-size:12.5px"></div>
        <label class="sw-row"><span class="sw"><input type="checkbox" id="pcadv" ${localStorage.getItem('pcAdvisor') !== '0' ? 'checked' : ''}><span></span></span> <span><b>ที่ปรึกษา Opus</b> · วางแผนตอนเริ่ม ช่วยตอนติด ตรวจงานตอนจบ ให้โมเดลระดับกลางพลาดน้อยลง (ใช้ลิมิตเพิ่มเล็กน้อย)</span></label>
        <label class="sw-row"><span class="sw"><input type="checkbox" id="pcmem" ${localStorage.getItem('pcMemory') !== '0' ? 'checked' : ''}><span></span></span> <span><b>ความจำโปรเจกต์</b> · จำบทเรียนจากงานก่อนไว้ใน .kyber/memory.md ใช้ในงานถัดไป</span></label>
        <label class="sw-row"><span class="sw"><input type="checkbox" id="pcagrem" ${localStorage.getItem('pcAgentRemote') === '1' ? 'checked' : ''}><span></span></span> สั่งงานและกดอนุญาตจากมือถือได้ (เปิดแชตเดียวกันในมือถือ)</label>
        <p class="muted" style="margin:0;font-size:12.5px">คำสั่งลัด: ${AG_CMDS.map(c => `<code>/${c[0]}</code>`).join(' ')} · <code>/swarm 3 งาน</code> ให้ทีม AI 2–5 ตัวแบ่งงานกันทำพร้อมกัน · ของโปรเจกต์เอง: ไฟล์ <code>.astra/commands/ชื่อ.md</code> · อ้างไฟล์ด้วย <code>@src/app.js</code> · แปะรูปหน้าจอได้ · พิมพ์แทรกระหว่าง Agent ทำงานได้ (กด Enter) · hook หลังแก้ไฟล์: <code>.astra/hooks.json</code> เช่น <code>{"after_edit":"npx prettier --write {file}"}</code></p></div>` : ''}
    ${chat.pc ? `<label class="sw-row"><span class="sw"><input type="checkbox" id="pcscr" ${chat.screen ? 'checked' : ''}><span></span></span> ให้ AI ดูหน้าจอและคุมเมาส์/คีย์บอร์ด (Windows · ต้องใช้โมเดลที่อ่านรูปได้ · หยุดทันที Ctrl+Alt+Esc)</label>` : ''}
    ${PCD.bar && /Windows/.test(navigator.userAgent) ? `<div class="row"><button type="button" class="btn out sm" id="pcbar">${ic('smartphone', 'sm')} ${L4('แถบสั่งงานลอย', 'Command bar')}</button><small class="muted">${L4('Ctrl+Alt+Space แตะเพื่อพิมพ์ กดค้างเพื่อพูด', 'Ctrl+Alt+Space: tap to type, hold to talk')}</small></div>` : ''}</div>`, (d, close) => {
    d.querySelector('#pcadv')?.addEventListener('change', e => localStorage.setItem('pcAdvisor', e.target.checked ? '1' : '0'));
    d.querySelector('#pcmem')?.addEventListener('change', e => localStorage.setItem('pcMemory', e.target.checked ? '1' : '0'));
    d.querySelector('#pcag')?.addEventListener('change', e => { localStorage.setItem('pcAgent', e.target.checked ? '1' : '0'); d.querySelector('#pcagopt').hidden = !e.target.checked; if (e.target.checked) { localStorage.setItem('pc', '1'); if (localStorage.getItem('agTour') !== '1') { close(); agentTour(); } } modelUI(); });
    d.querySelector('#pcagm')?.addEventListener('change', async e => { if (e.target.value === 'yolo' && !await confirmSheet('Agent จะรันทุกคำสั่งโดยไม่ถาม รวมลบไฟล์ ติดตั้งโปรแกรม และแตะไฟล์นอกโฟลเดอร์ ถ้า AI เข้าใจผิด ข้อมูลอาจหายถาวร ใช้กับโฟลเดอร์ที่สำรองไว้แล้วเท่านั้น', { title: 'โหมดไม่ถามอะไรเลย', ok: 'เข้าใจแล้ว เปิดเลย', danger: true })) { e.target.value = agMode(); return; } localStorage.setItem('pcAgentMode', e.target.value); modelUI(); });
    d.querySelector('#pcagr')?.addEventListener('change', e => localStorage.setItem('pcAgentMax', e.target.value));
    d.querySelector('#pcagh')?.addEventListener('change', e => { localStorage.setItem('pcAgentHours', e.target.value); if (+e.target.value) toast('งานยาว: Agent จะทำต่อเองจนงานเสร็จหรือครบเวลา ใช้ลิมิตตามงานจริง แนะนำตั้งเพดานเงินต่องานไว้ด้วย'); });
    d.querySelector('#pcagb')?.addEventListener('change', e => localStorage.setItem('pcAgentBudget', e.target.value));
    d.querySelector('#pcags')?.addEventListener('change', e => localStorage.setItem('pcAgentStyle', e.target.value));
    const pk = d.querySelector('#pcpack'); // ค่าใช้ Agent: แพลนที่รวม Agent / แพ็กเสริม / Wallet
    if (pk) api('/agent-pack').then(p => {
      pk.innerHTML = p.inPlan ? `${ic('check', 'sm')} แพลนของคุณรวม Agent แล้ว (หักลิมิตแพลน)` : p.active ? `${ic('check', 'sm')} แพ็ก Agent ใช้ไป ${p.pct.toFixed(1)}% · หมดอายุ ${when(p.until)}` : p.enabled ? `Agent หักจากเครดิตตามจริง · หรือซื้อ<b>แพ็ก Agent ฿${p.price}/${p.days} วัน</b> <button type="button" class="btn blue sm" id="pcbuy">ซื้อจากเครดิต</button>` : 'Agent หักจากเครดิตตามจริง (แพลน Plus ขึ้นไปใช้ลิมิตแพลนได้)';
      pk.querySelector('#pcbuy')?.addEventListener('click', async () => { if (!await confirmSheet(`ซื้อแพ็ก Agent ฿${p.price} (ใช้ได้ ${p.days} วัน) โดยหักจากเครดิต?`, { title: 'แพ็ก Agent', ok: 'ซื้อ' })) return; try { const r = await api('/agent-pack', { method: 'POST' }); me.balance = r.balance; toast('ซื้อแพ็ก Agent แล้ว', 'ok'); close(); } catch (x) { toast(x.message, 'bad'); } });
    }).catch(() => {});
    d.querySelector('#pcagrem')?.addEventListener('change', e => localStorage.setItem('pcAgentRemote', e.target.checked ? '1' : '0'));
    d.querySelector('#pcbar')?.addEventListener('click', () => { close(); PCD.bar.open().catch(() => {}); });
    d.querySelector('#pcscr')?.addEventListener('change', async e => { try { chat.screen = e.target.checked ? await PCD.screen.on() : !await PCD.screen.off(); } catch (x) { chat.screen = false; toast(x.message, 'bad'); } e.target.checked = !!chat.screen; if (chat.screen && !curModel()?.vision) toast('โมเดลที่เลือกอ่านรูปไม่ได้ เปลี่ยนเป็นโมเดลที่มีไอคอนตาก่อนใช้', 'bad'); });
    d.querySelector('#pcpick').onclick = async () => { const l = await PCD.fs.link('chat').catch(x => { toast(x.message, 'bad'); return null; }); if (!l) return; chat.pc = l; localStorage.setItem('pc', '1'); if (!chatLocked()) { chat.startEnv = 'pc'; localStorage.setItem('envLast', 'pc'); } if (PCD.agent && localStorage.getItem('pcAgent') === null) localStorage.setItem('pcAgent', '1'); close(); pcTools(); modelUI(); toast(`AI ใช้โฟลเดอร์ ${l.name} ได้แล้ว`, 'ok'); };
    d.querySelector('#pcopen')?.addEventListener('click', () => PCD.fs.open('chat'));
    d.querySelector('#pcauto')?.addEventListener('click', async () => { await PCD.fs.autoOff('chat'); chat.pc.auto = false; close(); toast('ปิดรันอัตโนมัติแล้ว ต่อไปจะถามทุกคำสั่ง'); });
    d.querySelector('#pcmcp').onclick = () => { close(); mcpLocalSheet(); };
    const rb = d.querySelector('#pcrbx'); if (rb) rb.onclick = () => { close(); robloxSheet(); };
    d.querySelector('#pcplug')?.addEventListener('click', () => { close(); pluginSheet(); });
    d.querySelector('#pcsch')?.addEventListener('click', () => { close(); scheduleSheet(); });
  });
}
// ตั้งค่า MCP ในเครื่องแบบกดเลือก (ไม่ต้องพิมพ์ JSON) · บันทึกแล้วแอปถามยืนยันด้วยหน้าต่าง Windows เพราะเป็นโปรแกรมที่จะรันในเครื่อง
const MCP_PRESETS = [['blender', 'Blender', 'uvx', 'blender-mcp', 'ต้องมี uv และติดตั้ง addon ใน Blender ก่อน'], ['browser', 'เปิดเว็บ / กดหน้าเว็บ (Playwright)', 'npx', '-y @playwright/mcp@latest', 'ต้องมี Node.js'], ['memory', 'ความจำถาวร', 'npx', '-y @modelcontextprotocol/server-memory', 'ต้องมี Node.js']];
// รวม MCP ทุกแบบไว้ที่เดียว (แอป Desktop): เลือกแบบที่ต้องการ · แบบในเครื่องต้องเลือกโฟลเดอร์ก่อน
function mcpHub() {
  const need = !pcOn() ? ' · ต้องเลือกโฟลเดอร์ก่อน' : '';
  sheet('MCP / ปลั๊กอิน', `<p class="sheet-msg">MCP = ตัวเชื่อมให้ AI ใช้แอปอื่นได้ เลือกแบบที่ต้องการ</p>`
    + (PCD.plugins ? optHTML('plug', ic('layers') + 'ปลั๊กอินสำเร็จรูป (แนะนำ)', 'กดติดตั้งคลิกเดียว: คุมเบราว์เซอร์, GitHub, ความจำ, เอกสาร' + need) : '')
    + optHTML('local', ic('server') + 'MCP ในเครื่อง', 'ใส่คำสั่งหรือลิงก์ MCP เอง เช่น Blender, http://localhost:3000/mcp, ไฟล์ config จาก Claude Desktop' + need)
    + optHTML('remote', ic('globe') + 'Connectors ออนไลน์', 'Google, Notion, GitHub ฯลฯ · ใช้ได้ทั้งเว็บและแอป'),
  (d, close) => d.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
    close(); const v = b.dataset.v;
    if (v === 'remote') return openConnectors('connectors', 'browse');
    if (!pcOn()) { toast('เลือกโฟลเดอร์งานก่อน แล้วกดปุ่ม ' + (v === 'plug' ? 'ปลั๊กอิน' : 'MCP ในเครื่อง') + ' ในหน้านี้'); return pcSheet(); }
    return v === 'plug' ? pluginSheet() : mcpLocalSheet();
  }));
}
// Roblox Studio ในตัว: ติดตั้งปลั๊กอิน Kyber Studio ครั้งเดียว ไม่ต้องตั้ง MCP · Agent อ่าน/แก้สคริปต์ สร้างชิ้นส่วน และทดสอบเกมได้
async function robloxSheet() {
  // 2 ขั้น เช็กเองทุก 2 วินาที: ติดตั้งปลั๊กอิน (กดในแอป) → เปิด Studio แล้วกด Allow (ก่อนกด Allow ปลั๊กอินต่อแอปไม่ได้ จึงแยกสองอย่างนี้ไม่ได้) · ขั้นปัจจุบันเป็นตัวหนา ขั้นที่ผ่านแล้วมีเครื่องหมายถูก
  const step = (done, now, title, sub) => `<li class="rb-step${done ? ' done' : now ? ' now' : ''}"><span class="rb-dot">${done ? ic('check', 'sm') : ''}</span><div><b>${title}</b>${sub ? `<div class="muted">${sub}</div>` : ''}</div></li>`;
  const draw = s => {
    const inst = !!s.installed, conn = !!s.connected, seen = !!s.seen;
    return `<div class="sheet-form"><p class="sheet-msg">ให้ AI ทำงานใน Roblox Studio ที่เปิดอยู่: เขียน/แก้สคริปต์ สร้างแมป และกดทดสอบเกมเอง · แก้อะไรไป Ctrl+Z ใน Studio ย้อนได้</p>
    ${conn ? `<div class="rb-ok">${ic('check', 'sm')} <b>เชื่อมแล้ว</b> · ${esc(s.place || 'Studio')}<div class="muted">ปิดหน้านี้แล้วสั่งงานในแชตได้เลย เช่น "ทำระบบเงินกับร้านค้า แล้วทดสอบให้"</div></div>` : `<ol class="rb-steps">
      ${step(inst, !inst, 'ติดตั้งปลั๊กอิน Kyber Studio', inst ? 'ติดตั้งแล้ว' : 'กดปุ่มด้านล่าง 1 ครั้ง')}
      ${step(false, inst, 'เปิด Roblox Studio แล้วกด Allow', seen ? 'Studio ปิดอยู่ หรือปิดปุ่ม Kyber AI บนแถบ Plugins ไว้ · เปิด Studio / กดปุ่ม Kyber AI ให้เป็นสีฟ้า' : 'เปิดเกมที่จะทำ (ถ้า Studio เปิดอยู่แล้วให้ปิดแล้วเปิดใหม่ 1 ครั้ง) → Studio เด้งถามสิทธิ์ให้ปลั๊กอินต่อ 127.0.0.1 (เฉพาะคอมนี้) → กด <b>Allow</b> · ถ้าติดตรงไหน หน้าต่าง Kyber AI ใน Studio จะบอกว่าต้องกดอะไร')}
    </ol><p class="muted" style="margin:0">หน้านี้อัปเดตเอง ไม่ต้องกดตรวจ</p>`}
    ${inst ? '' : `<div class="row"><button type="button" class="btn blue" id="rbi">ติดตั้งปลั๊กอิน Kyber Studio</button></div>`}
    ${inst && !conn ? `<button type="button" class="btn ghost sm" id="rbi">ติดตั้งปลั๊กอินใหม่ (ถ้าปุ่ม Kyber AI ไม่ขึ้นใน Studio)</button>` : ''}</div>`;
  };
  let s = await PCD.roblox.state().catch(() => ({})), last = '', timer = null;
  sheet('Roblox Studio', draw(s), function bind(d) {
    const paint = () => { const h = draw(s); if (h !== last) { last = h; d.querySelector('.sheet-b').innerHTML = h; wire(); } };
    const wire = () => { const b = d.querySelector('#rbi'); if (b) b.onclick = async () => { b.disabled = true; try { await PCD.roblox.install(); toast('ติดตั้งแล้ว · เปิด Roblox Studio ได้เลย', 'ok'); } catch (x) { toast(x.message, 'bad'); } s = await PCD.roblox.state().catch(() => s); paint(); }; };
    last = draw(s); wire();
    clearInterval(timer); timer = setInterval(async () => { if (!document.body.contains(d)) return clearInterval(timer); s = await PCD.roblox.state().catch(() => s); paint(); }, 2000);
  });
}
async function mcpLocalSheet() {
  const cur = await PCD.mcp.get(); let cfg = {}; try { cfg = JSON.parse(cur.config || '{}'); } catch { cfg = {}; }
  const srv = cfg.mcpServers ||= {};
  const draw = () => `<div class="sheet-form"><p class="sheet-msg">MCP = ปลั๊กอินให้ AI คุมโปรแกรมในเครื่อง ใช้ได้เมื่อเปิด "ใช้คอมเครื่องนี้"</p>
    ${Object.entries(srv).map(([n, c]) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span>${ic('server', 'sm')} <b>${esc(n)}</b> <code>${esc(c.url || c.command + ' ' + (c.args || []).join(' '))}</code></span><button type="button" class="icon-btn xs ghost" data-rm="${esc(n)}" aria-label="ลบ ${esc(n)}">${ic('x')}</button></div>`).join('') || '<p class="muted" style="margin:0">ยังไม่มี MCP</p>'}
    <b>เพิ่มแบบสำเร็จรูป</b><div class="row">${MCP_PRESETS.filter(p => !srv[p[0]]).map(p => `<button type="button" class="btn out sm" data-pre="${p[0]}" title="${esc(p[4])}">+ ${esc(p[1])}</button>`).join('')}</div>
    <b>เพิ่มเอง</b><div class="row" style="flex-wrap:nowrap"><input id="mcn" placeholder="ชื่อ" style="width:90px"><input id="mcc" placeholder="คำสั่ง เช่น npx -y some-mcp หรือลิงก์ http://localhost:3000/mcp" style="flex:1"><button type="button" class="btn out sm" id="mca">เพิ่ม</button></div>
    ${cur.log?.length ? `<small class="muted">${cur.log.map(esc).join('<br>')}</small>` : ''}
    <button type="button" class="btn blue" id="mcs">บันทึก</button></div>`;
  sheet('MCP ในเครื่อง', draw(), function bind(d, close) {
    const redo = () => { d.querySelector('.sheet-b').innerHTML = draw(); bind(d, close); };
    d.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { delete srv[b.dataset.rm]; redo(); });
    d.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => { const p = MCP_PRESETS.find(x => x[0] === b.dataset.pre); srv[p[0]] = { command: p[2], args: p[3].split(' ') }; toast(p[4]); redo(); });
    d.querySelector('#mca').onclick = () => { const n = d.querySelector('#mcn').value.trim().replace(/[^\w-]/g, ''), c = (d.querySelector('#mcc').value.match(/"[^"]*"|\S+/g) || []).map(x => x.replace(/^"|"$/g, '')); if (!n || !c[0]) return toast('ใส่ชื่อและคำสั่งหรือลิงก์', 'bad'); srv[n] = /^https?:\/\//i.test(c[0]) ? { url: c[0] } : { command: c[0], args: c.slice(1) }; redo(); }; // "…" = พาธที่มีช่องว่าง (เดิมถูกหั่นเป็นหลายท่อน) · ขึ้นต้น http = ลิงก์ MCP ของโปรแกรมในเครื่อง
    d.querySelector('#mcs').onclick = async () => { try { if (await PCD.mcp.set(Object.keys(srv).length ? JSON.stringify(cfg) : '')) { close(); chat.pcTools = null; pcTools(); toast('บันทึก MCP แล้ว', 'ok'); } } catch (x) { toast(x.message, 'bad'); } };
  });
}
async function pcAct(ai) {
  chat.pcRound = (chat.pcRound || 0) + 1; if (chat.pcRound > PC_MAX) return showErr(`AI ใช้เครื่องมือในเครื่องครบ ${PC_MAX} รอบแล้ว พิมพ์สั่งต่อได้`);
  const calls = pcCalls(ai.content), writes = fileBlocks(ai.content);
  const nonScreen = calls.filter(c => !PC_SCREEN.has(c[0]));
  const perLim = Math.min(8000, Math.max(1200, Math.floor(17500 / Math.max(1, nonScreen.length))));
  const cut = s => s.length > perLim ? s.slice(0, Math.floor(perLim * 0.35)) + '\n…(ตัดกลาง)…\n' + s.slice(-Math.floor(perLim * 0.6)) : s;
  let out = PC_RES; const imgs = [];
  for (const f of writes) { // บล็อก file= ทั้งไฟล์ = เขียนทับ · ข้างในเป็น SEARCH/REPLACE = แก้เฉพาะจุด
    const edits = [...f.text.matchAll(/^<{5,9} SEARCH[ \t]*\n([\s\S]*?)\n?={5,9}[ \t]*\n([\s\S]*?)\n?>{5,9} REPLACE[ \t]*$/gm)].map(m => ({ search: m[1], replace: m[2] }));
    try {
      if (edits.length) { const bad = await PCD.fs.edit('chat', f.path, edits); out += `\n\nแก้ ${f.path}: ${edits.length - bad.length}/${edits.length} จุด${bad.length ? '\n' + bad.map(b => '- ' + b).join('\n') : ''}`; }
      else { await PCD.fs.write('chat', [{ path: f.path, content: f.text }]); out += `\n\nเขียน ${f.path} แล้ว`; }
    } catch (x) { out += `\n\nเขียน ${f.path} ไม่สำเร็จ: ${x.message}`; }
  }
  if (writes.length) toast(`อัปเดต ${writes.length} ไฟล์ใน ${chat.pc.name} แล้ว`, 'ok');
  const acts = calls.filter(c => PC_SCREEN.has(c[0])).map(([k, a]) => [k, ...(k === 'TYPE' ? [a] : a.split(/\s+/).filter(Boolean))]);
  for (const [k, a] of nonScreen) {
    let r;
    try {
      const arg = a.replace(/^path=/, '').replace(/^[`'"]|[`'"]$/g, '');
      if (k === 'LIST') r = await PCD.fs.list('chat', arg || '.');
      if (k === 'READ') r = await PCD.fs.read('chat', arg);
      if (k === 'GREP') r = await PCD.fs.grep('chat', arg);
      if (k === 'RUN' && await PCD.fs.isServer(a)) { const d = await PCD.fs.serve('chat', a); r = d.stderr || (d.running ? `รันเบื้องหลังแล้ว${d.port ? ' ที่ http://localhost:' + d.port : ''} (เซิร์ฟเวอร์ไม่จบเอง ผู้ใช้เปิดดูได้)` : 'เซิร์ฟเวอร์หยุดทันที'); out += `\n\n$ ${k} ${a}\n${r}`; continue; }
      if (k === 'RUN') { if (!chat.pc.auto) toast('รอคุณกดอนุญาตในหน้าต่างของ Windows'); const d = await PCD.fs.run('chat', a); chat.pc = await PCD.fs.linked('chat').catch(() => chat.pc) || chat.pc; r = `(exit ${d.code})\n${d.stdout}${d.stderr ? '\n[stderr]\n' + d.stderr : ''}`; }
      if (k === 'MCP') { const sp = a.indexOf(' '), name = sp < 0 ? a : a.slice(0, sp); let args = {}; if (sp >= 0) try { args = JSON.parse(a.slice(sp + 1)); } catch { throw new Error('JSON arguments ไม่ถูกต้อง'); } const d = await PCD.mcp.call(name, args); r = d.text; imgs.push(...(d.images || [])); }
    } catch (x) { r = 'Error: ' + x.message; }
    out += `\n\n$ ${k} ${a}\n${cut(String(r || '(ไม่มีผลลัพธ์)'))}`;
  }
  if (acts.length) {
    if (!chat.screen) out += '\n\n' + acts.map(x => x[0]).join(', ') + ': Error: ผู้ใช้ยังไม่ได้เปิดให้ AI ดูหน้าจอ/คุมเมาส์';
    else try { const d = await PCD.screen.batch(acts); out += `\n\n[หน้าจอ ${d.w}x${d.h} พิกเซล ภาพแนบล่าสุด]\n${d.log.join('\n')}`; imgs.push(d.image); } catch (x) { out += '\n\nหน้าจอ: Error: ' + x.message; if (/ยังไม่ได้อนุญาต/.test(x.message)) chat.screen = false; }
  }
  if (imgs.length && !curModel()?.vision) out += '\n\n(เครื่องมือส่งรูปมา แต่โมเดลนี้อ่านรูปไม่ได้)';
  const t = $('#t'), keep = [t.value, chat.files, chat.images];
  if (out.length > 19500) out = out.slice(0, 19420) + '\n…(ผลรวมยาวเกินเพดาน ตัดบางส่วนออกแล้ว)';
  t.value = out; chat.files = []; chat.images = curModel()?.vision ? imgs.slice(0, IMG_MAX) : []; chat.pcAuto = true;
  const p = send(); [t.value, chat.files, chat.images] = keep; drawThumbs(); return p; // ส่งผลกลับให้ AI ทำต่อ (ข้อความที่ผู้ใช้พิมพ์ค้างไว้ยังอยู่)
}

// ---------- โหมด Agent แบบ Claude Code (แอป Desktop): แอปวนทำงานเองในเครื่องด้วย tool calling ผ่าน /v1 · หน้านี้แสดงขั้นตอนสด และบันทึกคำสั่ง+คำตอบลงแชต ----------
const AG_MODES = [['plan', 'วางแผนก่อน (ยังไม่แก้อะไร)', 'วางแผน'], ['ask', 'ถามก่อนทุกครั้ง', 'ถามก่อน'], ['edits', 'แก้ไฟล์เอง · ถามก่อนรันคำสั่ง', 'แก้ไฟล์เอง'], ['auto', 'ทำเองทั้งหมด (คำสั่งอันตรายยังถาม)', 'ทำเองทั้งหมด'], ['yolo', 'ไม่ถามอะไรเลย ⚠ รวมลบไฟล์/นอกโฟลเดอร์', 'ไม่ถาม ⚠']];
const AG_CMDS = [['review', 'รีวิวโค้ดที่เพิ่งเปลี่ยน (git diff) หาบั๊ก ช่องโหว่ และจุดที่ช้า เรียงตามความรุนแรง พร้อมวิธีแก้ ยังไม่ต้องแก้ไฟล์ $ARGUMENTS'], ['test', 'รันเทสต์ของโปรเจกต์ ถ้าไม่ผ่านให้หาสาเหตุจริงแล้วแก้โค้ดจนผ่าน (ห้ามแก้เทสต์ให้ผ่านเฉยๆ) $ARGUMENTS'], ['fix', 'หาสาเหตุและแก้ปัญหานี้ แล้วตรวจว่าหายจริง: $ARGUMENTS'], ['explain', 'อธิบายโปรเจกต์/โค้ดนี้แบบเข้าใจง่าย: โครงสร้าง ไฟล์สำคัญ และการทำงานหลัก $ARGUMENTS'], ['commit', 'ดู git diff แล้วเขียนข้อความ commit ที่ดี แล้ว commit ให้ $ARGUMENTS'], ['init', 'สำรวจโปรเจกต์แล้วเขียนไฟล์ ASTRA.md สรุปวิธี build/test โครงสร้าง และกติกาโค้ด ให้ Agent รอบหน้าอ่าน $ARGUMENTS']];
// ที่ปรึกษา: โมเดลแรงที่สุดในแพลน (Opus) วางแผนตอนเริ่ม ช่วยตอนติด และตรวจงานตอนจบ · ไม่ใช้เมื่อโมเดลหลักแรงพอแล้ว
const agAdvisor = m => { if (localStorage.getItem('pcAdvisor') === '0' || /opus/i.test(m?.name || '')) return null; const a = me.models.find(x => String(x.id) === localStorage.getItem('advM') && x.id !== m?.id && advCan(x) && !x.locked && !x.wallet) || me.models.find(x => /opus/i.test(x.name) && !x.locked && !x.wallet && x.provider !== 'image'); return a ? vslug(a) : null; };
const agentOn = () => pcOn() && !!PCD?.agent && localStorage.getItem('pcAgent') !== '0';
const agMode = () => AG_MODES.some(x => x[0] === localStorage.getItem('pcAgentMode')) ? localStorage.getItem('pcAgentMode') : 'auto'; // ค่าเริ่มต้น: ทำเองทั้งหมด (คำสั่งอันตราย/นอกโฟลเดอร์ยังถามเสมอ)
const vslug = m => m.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, ''); // ชื่อโมเดลใน /v1 (ตรงกับ slug ฝั่งเซิร์ฟเวอร์)
const AG_ICON = { read_file: 'filetext', write_file: 'pen', edit_file: 'pen', list_dir: 'folder', glob: 'search', grep: 'search', bash: 'terminal', bash_output: 'terminal', kill_bash: 'stop', web_fetch: 'globe', web_search: 'globe', screenshot_url: 'camera', task: 'users', todo_write: 'check', sub: 'users', make_document: 'filetext', read_document: 'filetext', ask_user: 'msg', computer: 'camera', script: 'layers' };
const agArg = s => { const a = s.args || {}; return (s.name === 'script' && a.title) || a.command || a.path || a.pattern || a.url || a.query || a.description || a.test || a.goal || a.name || a.find || a.from || a.id || ''; };
const diffPre = t => esc(t).split('\n').map(l => /^\+ /.test(l) ? `<span class="dadd">${l}</span>` : /^- /.test(l) ? `<span class="ddel">${l}</span>` : l).join('\n');
// ---------- การ์ดงาน Agent (UI 2.5): หัวการ์ดสด · แผนงาน · ขั้นตอน · โค้ดที่เพิ่งแก้ ----------
// เครื่องมือชุดใหม่ของแอปคอมและ Cloud (desktop/agenttools.js)
const AG_NEW = { code_map: ['ดูแผนที่โค้ด', 'Code map'], change_all: ['เปลี่ยนทั้งโปรเจกต์', 'Change the whole project'], run_tests: ['รันเทสต์ที่เกี่ยว', 'Run related tests'], try_api: ['ลองยิง API', 'Call the API'], try_sql: ['ลอง SQL', 'Try SQL'], compare_pages: ['เทียบทุกหน้า', 'Compare pages'], page_speed: ['วัดความเร็วเว็บ', 'Page speed'], stress_page: ['ลองเว็บตอนมีปัญหา', 'Page when things go wrong'], try_people: ['ผู้ใช้จำลองลองเว็บ', 'Simulated users'], webhook_box: ['กล่องรับ webhook', 'Webhook box'], try_migration: ['ซ้อมเปลี่ยนฐานข้อมูล', 'Rehearse a database change'], api_docs: ['คู่มือ API จากของจริง', 'API manual'], setup_project: ['ทำให้โปรเจกต์รันได้', 'Make the project run'], remove_unused: ['ลบโค้ดที่ไม่ใช้', 'Remove unused code'], site_errors: ['ดูบั๊กจากคนใช้จริง', 'Visitor errors'], site_style: ['ดึงสไตล์เว็บ', 'Site style'], check_scene: ['ตรวจฉาก 3 มิติ', 'Check the 3D scene'], find_model: ['หาโมเดล 3 มิติ', 'Find 3D models'], shrink_model: ['ย่อโมเดล 3 มิติ', 'Shrink a 3D model'], print_file: ['ไฟล์พิมพ์ 3 มิติ', 'File for 3D printing'], debug_run: ['ดูค่าตอนพัง', 'See values at the failure'], check_done: ['ตรวจว่าทำครบ', 'Check it is all done'], find_break: ['หาจุดที่เริ่มพัง', 'Find the breaking change'], race_check: ['ลองใช้พร้อมกันหลายคน', 'Many users at once'], try_ways: ['ลองหลายทาง', 'Try several ways'], reach_goal: ['ปรับจนถึงเป้า', 'Work until a number is reached'], same_results: ['เทียบผลกับระบบเก่า', 'Compare with the old program'], recipes: ['วิธีที่เคยใช้ได้ผล', 'What worked before'], test_gaps: ['หาโค้ดที่ไม่มีเทสต์', 'Find untested code'], upgrade_packages: ['อัปเกรดแพ็กเกจทีละตัว', 'Upgrade packages one by one'], project_notes: ['สมุดงาน', 'Work notes'] };
const agName = n => AG_NEW[n] ? L4(...AG_NEW[n]) : AG_TH[n] || n;
const AG_TH = { read_file: 'อ่าน', write_file: 'เขียนไฟล์', edit_file: 'แก้ไฟล์', multi_edit: 'แก้ไฟล์', list_dir: 'ดูโฟลเดอร์', glob: 'หาไฟล์', grep: 'ค้นหา', bash: 'รันคำสั่ง', bash_output: 'ดูผลคำสั่ง', kill_bash: 'หยุดคำสั่ง', web_fetch: 'เปิดเว็บ', web_search: 'ค้นเว็บ', screenshot_url: 'แคปหน้าเว็บ', check_page: 'ตรวจหน้าเว็บ', check_syntax: 'ตรวจโค้ด', task: 'ผู้ช่วย', todo_write: 'วางแผน', ask_user: 'ถามคุณ', make_document: 'สร้างเอกสาร', read_document: 'อ่านเอกสาร', computer: 'ใช้คอม', script: 'ทำหลายขั้น' };
const agDur = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const agDiffN = p => { const l = String(p || '').split('\n'); const a = l.filter(x => /^\+ /.test(x)).length, d = l.filter(x => /^- /.test(x)).length; return a || d ? `+${a} −${d}` : ''; };
function agentHTML(m, i) {
  const done = !m.streaming, last = i === chat.msgs.length - 1;
  const spin = '<span class="agsp" aria-label="กำลังทำ"></span>', stIc = s => s.st === 'run' ? spin : s.st === 'bad' ? '<b class="bad">✕</b>' : '<b class="ok">✓</b>';
  const tools = (m.steps || []).filter(s => !['info', 'sub', 'check'].includes(s.name)), n = tools.length, cur = [...tools].reverse().find(s => s.st === 'run');
  const cost = m.cost ? `${m.cost.charge ? '฿' + m.cost.charge.toFixed(2) : ''}${m.cost.charge && m.cost.pct ? ' + ' : ''}${m.cost.pct ? 'ลิมิต ' + m.cost.pct.toFixed(2) + '%' : ''}` : '';
  const state = !done ? 'run' : m.error ? 'bad' : 'ok', title = { run: 'Agent กำลังทำงาน', bad: 'Agent หยุด', ok: 'Agent ทำงานเสร็จ' }[state];
  const sub = !done ? (cur ? `ขั้นที่ ${n} · ${agName(cur.name)}` : n ? `ขั้นที่ ${n} · กำลังคิด` : 'กำลังเริ่ม…') : `${n} ขั้นตอน`;
  const time = m.t0 ? `<span${done ? '' : ` data-t0="${m.t0}"`}><b>${agDur((done ? m.dur || 0 : Date.now() - m.t0))}</b> นาที</span>` : '';
  const head = `<div class="agh ${state}">${state === 'run' ? spin : state === 'bad' ? '<b class="bad">✕</b>' : '<b class="ok">✓</b>'}<b>${title}</b><span class="m">${esc(sub)}</span><span class="k">${time}${m.tin ? `<span>↑<b>${kTok(m.tin)}</b> ↓<b>${kTok(m.tout)}</b></span>` : ''}${cost ? `<span>${cost}</span>` : ''}</span></div>`;
  const plan = m.todos?.length ? `<div class="agplan">${m.todos.map(t => `<span class="${t.status === 'completed' ? 'd' : t.status === 'in_progress' ? 'n' : ''}">${t.status === 'completed' ? '✓ ' : t.status === 'in_progress' ? '● ' : ''}${esc(t.content)}</span>`).join('')}</div>` : '';
  const row = s => s.name === 'check' ? `<div class="agi">${s.st === 'run' ? spin : ic('shield', 'sm')} ${esc(chkSay(s))}</div>` : s.name === 'info' ? `<div class="agi">${esc(s.text)}</div>` : s.name === 'sub' ? `<div class="agi sub">↳ ${esc(s.title)} · ${esc(agName(s.tool))} <code>${esc(String(agArg(s)).slice(0, 90))}</code></div>`
    : `<details class="agr${s.st === 'run' ? ' now' : ''}"><summary><span class="ic">${stIc(s)}</span><span class="tag">${esc(agName(s.name))}</span><code>${esc(String(agArg(s)).slice(0, 160))}</code><em>${['edit_file', 'write_file', 'multi_edit'].includes(s.name) ? agDiffN(s.preview) : ''}</em>${done && last && s.step && ['edit_file', 'write_file', 'multi_edit'].includes(s.name) && s.st === 'ok' && m.changed?.length ? `<button type="button" class="agback" data-agstep="${s.step}" title="ย้อนไฟล์กลับไปก่อนขั้นนี้">${ic('undo', 'sm')}</button>` : ''}</summary>${s.preview ? `<pre>${diffPre(s.preview)}</pre>` : ''}</details>`;
  const all = m.steps || [], SHOW = 8, hidden = all.length > SHOW ? all.slice(0, all.length - SHOW) : [];
  const steps = all.length ? `<div class="agrows">${hidden.length ? `<details class="agmore"><summary>ดูขั้นตอนก่อนหน้า ${hidden.length} รายการ</summary>${hidden.map(row).join('')}</details>` : ''}${all.slice(-SHOW).map(row).join('')}</div>` : '';
  const lastEdit = !done ? [...tools].reverse().find(s => ['edit_file', 'write_file', 'multi_edit'].includes(s.name) && s.preview) : null;
  const diff = lastEdit ? `<pre class="agdiff"><span class="h">@@ ${esc(String(agArg(lastEdit)).slice(0, 120))}</span>\n${diffPre(String(lastEdit.preview).split('\n').slice(0, 14).join('\n'))}</pre>` : '';
  return `<div class="agent ag25"><div class="agcard">${head}${plan}${steps}${diff}</div>
    ${m.ask ? `<div class="agask"><b>${esc(m.ask.question)}</b><div class="row" style="flex-wrap:wrap">${m.ask.options.map(o => `<button type="button" class="btn out sm" data-agans="${esc(o)}">${esc(o)}</button>`).join('')}</div><form class="row" data-agansf style="flex-wrap:nowrap"><input placeholder="หรือพิมพ์คำตอบ…" style="flex:1"><button class="btn blue sm">ตอบ</button></form></div>` : ''}
    ${m.error ? `<p class="bad" style="margin:6px 0">${esc(m.error)}</p>` : ''}
    ${m.outputs?.length ? `<div class="agout">${m.outputs.map(p => `<button type="button" class="fchip" data-agopen="${esc(p)}">${ic('filetext', 'sm')}<span>${esc(p.split('/').pop())}</span><small>เปิด</small></button>`).join('')}</div>` : ''}
    ${done && last ? `<div class="acts">${m.mode === 'plan' && !m.error ? `<button class="btn blue sm" data-agplan>${ic('play', 'sm')} อนุมัติแผน ลงมือเลย</button>` : ''}${m.changed?.length ? `<span class="muted">แก้ ${m.changed.length} ไฟล์: ${m.changed.slice(0, 6).map(esc).join(', ')}${m.changed.length > 6 ? '…' : ''}</span><button data-agundo="${i}">${ic('undo', 'sm')} ย้อนทั้งรอบ</button>` : ''}<button data-aggit="status">${ic('branch', 'sm')} Git</button></div>` : ''}</div>`;
}
// นาฬิกาของการ์ดที่กำลังทำงาน: อัปเดตทุกวินาทีโดยไม่ต้องวาดการ์ดใหม่
if (typeof document !== 'undefined') setInterval(() => document.querySelectorAll('[data-t0]').forEach(e => { const b = e.querySelector('b'); if (b) b.textContent = agDur(Date.now() - +e.dataset.t0); }), 1000);
// งาน Agent ที่วิ่งอยู่ต่อแชต: สลับไปแชตอื่นแล้วงานไม่หยุด กลับมาเห็นสดต่อ · แอปรันหลายแชตพร้อมกันได้ (แยก session ต่อแชต)
const AGBG = new Map(); // chatId → { ai, ctrl }
function agDetach() { chat.agentBusy = false; chat.ctrl = null; chat.busy = false; } // ออกจากแชตที่ Agent กำลังทำ: ไม่หยุดงาน
function agRestore() { const r = chat.id && AGBG.get(chat.id); if (!r) return; if (chat.msgs.at(-1) !== r.ai) chat.msgs.push(r.ai); chat.agentBusy = true; chat.ctrl = r.ctrl; setBusy(true); }
const AG_AUTO_MAX = 3, AG_CONT = '[ระบบ] การเชื่อมต่อกับโมเดลขาดกลางทาง ทำงานเดิมต่อจากจุดที่ค้างไว้: ดูว่าทำอะไรเสร็จแล้ว (อย่าทำซ้ำ) แล้วทำส่วนที่เหลือให้เสร็จ';
const agCanCont = e => !/หยุดแล้ว|ยกเลิก|ลิมิต|limit|เครดิต|ยอดเงิน|wallet|API key|ไม่ได้เชื่อม|ข้อมูลไม่ครบ|ค้างอยู่ในแอป|แพลน|402|401|403/i.test(e); // error ที่ลองต่อแล้วไม่หาย (ลิมิตเต็ม/สิทธิ์/ผู้ใช้หยุดเอง) = ไม่ทำต่อเอง
const agSid = () => 'c' + chat.id; // ผูกกับแชต: ปิดแอปแล้วเปิดแชตเดิม Agent จำงานเดิม (ไฟล์ session ในเครื่อง)
async function agentExpand(text) { // คำสั่งลัด /review /test … และของโปรเจกต์ (.astra/commands/*.md)
  const m = /^\/([\w-]+)\s*([\s\S]*)$/.exec(text); if (!m) return text;
  const custom = await PCD.agent.commands('chat').catch(() => []), c = custom.find(x => x.name === m[1])?.text || AG_CMDS.find(x => x[0] === m[1])?.[1];
  return c ? c.replace(/\$ARGUMENTS/g, m[2]).trim() : text;
}
function agentSteer(text = $('#t').value.trim(), images = chat.images.slice(0, IMG_MAX)) { // แทรกเข้างานที่กำลังทำ (แนบรูปได้) · แอปใหม่ตัดคำตอบที่กำลังพิมพ์แล้วอ่านข้อความนี้ทันที
  const t = $('#t'); if (!text || !chat.agentBusy) return;
  PCD.agent.steer(agSid(), text, images).then(ok => { if (!ok) return toast('Agent จบงานแล้ว ส่งเป็นคำสั่งใหม่ได้เลย'); if (t.value.trim() === text) { t.value = ''; t.style.height = 'auto'; } if (images === chat.images || images.length && chat.images[0] === images[0]) { chat.images = []; drawThumbs(); } const u = { role: 'user', content: text, steer: true, imgs: images.length ? images : null }; chat.msgs.splice(chat.msgs.length - 1, 0, u); renderAll(); api('/chats/append', { method: 'POST', body: { chat_id: chat.id, messages: [{ role: 'user', content: text }] } }).catch(() => {}); toast('ส่งถึง Agent แล้ว', 'ok'); });
}
// โมเดลที่ไม่เหมาะกับงาน Agent (หลายขั้นตอน ใช้เครื่องมือ): รุ่นเล็ก/เร็ว/Uncen มักเรียกเครื่องมือเดิมซ้ำหรือหยุดกลางทาง
const agentWeak = m => /uncen|flash|lite|nano|mini\b/i.test(m?.name || '');
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* โหมดส่วนตัว */ } };
// คืนโมเดลที่จะใช้ (null = ยกเลิก) · แนะนำ Sonnet Eco > Sonnet > Opus Eco ที่แพลนใช้ได้
function agentWeakSheet(m, models, stat = null) {
  const rec = [models.find(x => /sonnet.*eco/i.test(x.name)), models.find(x => /^chatgpt 6\.2 sol$/i.test(x.name.trim())), models.find(x => /sonnet/i.test(x.name)), models.find(x => /opus.*eco/i.test(x.name))].find(x => x && x.id !== m.id && !chat.agQ?.some(q => q.model === vslug(x)));
  return new Promise(done => {
    let res = null;
    sheet('โมเดลนี้ไม่เหมาะกับงาน Agent', `<p>${stat ? `สถิติ 14 วันล่าสุดจากผู้ใช้ทุกคน: งาน Agent ด้วย ${esc(m.name)} ${esc(stat.reason)} (จาก ${stat.n} งาน)` : `${esc(m.name)} เป็นโมเดลรุ่นเล็ก/เร็ว ใช้ทำงาน Agent (หลายขั้นตอน ใช้เครื่องมือ) แล้วมักทำคำสั่งเดิมวนซ้ำ ตอบไม่จบ หรือแก้ไฟล์พลาด`}</p>
      ${rec ? `<p>แนะนำ <b>${esc(rec.name)}</b> สำหรับงาน Agent</p><button type="button" class="btn blue" data-w="rec">ใช้ ${esc(rec.name)} (แนะนำ)</button>` : '<p>แนะนำเปลี่ยนเป็นโมเดลรุ่นใหญ่ เช่น Claude Sonnet หรือ ChatGPT 6.2</p>'}
      <button type="button" class="btn" data-w="keep">ใช้ ${esc(m.name)} ต่อ</button>
      <label class="row" style="gap:8px;margin-top:6px;font-size:13px"><input type="checkbox" data-w="mute"> ไม่ต้องเตือนสำหรับโมเดลนี้อีก</label>`, (d, close) => {
      d.querySelectorAll('button[data-w]').forEach(b => b.onclick = () => {
        if (d.querySelector('[data-w=mute]')?.checked) lsSet('agWeakOk:' + m.id, '1');
        res = b.dataset.w === 'rec' ? rec : m;
        if (res === rec) { const sel = $('#model'); if (sel) { sel.value = rec.id; lsSet('model', rec.id); modelUI(); } }
        close();
      });
      new MutationObserver((_, o) => { if (!d.isConnected) { o.disconnect(); done(res); } }).observe(document.body, { childList: true }); // ปิดด้วย X / กดนอกกรอบ = ยกเลิก
    });
  });
}
async function agentSend(text0, { mode = agMode() } = {}) {
  const chatModels = me.models.filter(x => !['image', 'embedding'].includes(x.provider) && !x.locked);
  let m = curModel()?.id === 'auto' ? chatModels.find(x => /sonnet.*eco|sonnet/i.test(x.name)) || chatModels[0] : curModel(); // อัตโนมัติ: Agent ใช้ Sonnet (ใช้ tool เก่ง ราคากลาง)
  if (!m || ['image', 'embedding'].includes(m.provider)) return showErr('เลือกโมเดลแชตก่อน (แนะนำ Claude Sonnet / Opus Eco หรือ ChatGPT 6.2)');
  if (chat.agQ === undefined) chat.agQ = await api('/agent/quality').then(d => d.flagged || []).catch(() => []); // โมเดลที่สถิติงาน Agent แย่ (14 วัน จากผู้ใช้ทุกคน)
  const stat = chat.agQ.find(x => x.model === vslug(m));
  if ((agentWeak(m) || stat) && !lsGet('agWeakOk:' + m.id)) { const pick = await agentWeakSheet(m, chatModels, stat); if (!pick) return; m = pick; } // โมเดลเล็ก/Uncen มักวนซ้ำหรือใช้เครื่องมือพลาดในงาน Agent: เตือนก่อนเริ่ม
  if (!_mst) _mst = await api('/model-stats').catch(() => ({})); // ผู้ช่วยค้น: ถูกสุดที่ตอบสำเร็จ ≥ 95% ใน 7 วัน (เดิมได้ Haiku Eco/Luna ที่ตอบว่าง/หมดเวลาบ่อย ผู้ช่วยพังเงียบ ๆ)
  const cheap = [...chatModels].sort((a, b) => a.multiplier - b.multiplier).find(x => !/uncen/i.test(x.name) && !(_mst?.[x.id]?.ok < 95));
  try { if (await PCD.agent.needKey()) await PCD.agent.setKey((await api('/keys', { method: 'POST', body: { name: 'Desktop Agent' } })).key); } // ครั้งแรก: สร้าง API key ของบัญชีนี้ให้แอป (คิดเงินผ่าน /v1 ตามจริง)
  catch (x) { return showErr('สร้าง API key ให้แอปไม่ได้: ' + x.message); }
  const t = $('#t'), images = chat.images.slice(0, IMG_MAX), history = chat.msgs.filter(x => typeof x.content === 'string' && x.content).map(x => ({ role: x.role, content: x.content }));
  if (t.value.trim() === text0) { t.value = ''; t.style.height = 'auto'; } chat.images = []; drawThumbs(); $('#e').textContent = '';
  const user = { role: 'user', content: text0, imgs: images.length ? images : null }; chat.msgs.push(user); appendMsg(user);
  try { const r = await api('/chats/append', { method: 'POST', body: { chat_id: chat.id, title: text0, messages: [{ role: 'user', content: text0 }] } }); if (!chat.id) { setChatId(r.chat_id); lateUrl('chat', '/chat?id=' + r.chat_id, true); loadSide(); } }
  catch (x) { chat.msgs.pop(); renderAll(); t.value = text0; return showErr('บันทึกแชตไม่ได้: ' + x.message); }
  const text = await agentExpand(text0);
  const ai = { role: 'assistant', content: '', thinking: '', model: m.name + ' · Agent', streaming: true, agent: true, mode, steps: [], todos: null, tin: 0, tout: 0, t0: Date.now() }; chat.msgs.push(ai); appendMsg(ai);
  const cid = chat.id, sid = 'c' + cid, t0 = Date.now(); let rid = '', raf = 0, held = false, userStop = false; // rid = รหัสงานรอบนี้ · held = กำลังหยุดงานเดิมที่ค้าง (ไม่รับเหตุการณ์ของมัน)
  const here = () => chat.id === cid && chat.msgs.at(-1) === ai; // ลูกค้าสลับไปแชตอื่นได้ งานยังวิ่งต่อเบื้องหลัง (วาดหน้าจอเฉพาะตอนเปิดแชตนี้อยู่)
  const ctrl = { abort: () => { userStop = true; PCD.agent.stop(sid); } }; AGBG.set(cid, { ai, ctrl });
  setBusy(true); chat.agentBusy = true; chat.ctrl = ctrl; qDraw(); // ปุ่มหยุด = หยุด Agent · พิมพ์ระหว่างทำ = เข้าคิว
  // วาดข้อความ Agent ใหม่ทุกเหตุการณ์ (เครื่องมือ/ค่าใช้จ่าย/ข้อความ) · ช่อง "พิมพ์คำตอบ" ต้องคงข้อความ โฟกัส และตำแหน่งเคอร์เซอร์ไว้ (เดิมถูกสร้างใหม่ทุกครั้ง พิมพ์ไม่ติด)
  const paint = () => { if (raf || !here()) return; raf = requestAnimationFrame(() => { sbDraw(); window.WP?.soon();
    raf = 0; if (!here()) return; const box = $('#msgs'), el = box?.lastElementChild, stick = box && nearBottom(box) && !el?.querySelector('.agask input:focus'); if (!el) return;
    const inp = el.querySelector('.agask input'), keep = inp && { v: inp.value, f: document.activeElement === inp, a: inp.selectionStart, b: inp.selectionEnd };
    el.outerHTML = msgHTML(ai, chat.msgs.length - 1);
    const n = keep && box.lastElementChild?.querySelector('.agask input');
    if (n) { n.value = keep.v; if (keep.f) { n.focus({ preventScroll: true }); try { n.setSelectionRange(keep.a, keep.b); } catch { /* ช่องชนิดนี้ไม่มีเคอร์เซอร์ */ } } }
    if (stick) toEnd(box);
  }); };
  const unsub = PCD.agent.onEvent(d => {
    if (d.sid !== sid || held || (d.rid && d.rid !== rid)) return; // เหตุการณ์ของงานเดิม (แอปรุ่นใหม่ส่ง rid มาด้วย)
    if (d.type === 'delta') { ai.content += d.text; if (d.text.includes('[[uf:') && here()) ufLive(ai.content); }
    if (d.type === 'think') ai.thinking += d.text;
    if (d.type === 'tool') ai.steps.push({ id: d.id, name: d.name, args: d.args, step: d.step, st: 'run' });
    if ((d.type === 'tool' || d.type === 'sub') && d.name === 'browser') pcWatch(sid, () => ai.streaming && here()); // sub = ลูกทีม /swarm เปิดเบราว์เซอร์: ต้องโชว์ปุ่มดูจอด้วย
    if (d.type === 'sub') ai.steps.push({ name: 'sub', title: d.title, tool: d.name, args: d.args });
    if (d.type === 'tool_result') { const s = ai.steps.findLast(x => x.id === d.id) || ai.steps.findLast(x => x.st === 'run'); if (s) { s.st = d.ok ? 'ok' : 'bad'; s.preview = d.preview; } }
    if (d.type === 'todos') ai.todos = d.todos;
    if (d.type === 'usage') { const u = d.usage || {}, now = Date.now(), sec = (now - (ai.rt || ai.t0)) / 1000; (ai.use ||= []).push({ type: 'usage', agent: d.agent || null, usage: u }); ai.tin += u.prompt_tokens || 0; ai.tout += u.completion_tokens || 0; ai.tcr = (ai.tcr || 0) + (u.cached_tokens ?? u.prompt_tokens_details?.cached_tokens ?? 0); const main = !d.agent || d.agent.role === 'main'; if (main) ai.rounds = (ai.rounds || 0) + 1; if (main && u.completion_tokens && sec >= 0.5) ai.tps = u.completion_tokens / sec; if (main && u.prompt_tokens) chat.ctx = { used: u.prompt_tokens + (u.completion_tokens || 0), max: (m.ctx_k > 0 ? m.ctx_k : 128) * 1000, id: cid }; if (main) ai.rt = now; }
    if (d.type === 'tool_result') ai.rt = Date.now();
    if (d.type === 'cost') ai.cost = { charge: (ai.costBase?.charge || 0) + (d.charge || 0), pct: (ai.costBase?.pct || 0) + (d.pct || 0) };
    if (d.type === 'info') ai.steps.push({ name: 'info', text: d.text }); if (d.type === 'check') chkStep(ai.steps, d);
    if (d.type === 'text_end' && ai.content && !/\n$/.test(ai.content)) ai.content += '\n\n';
    if (d.type === 'ask') ai.ask = { id: d.id, question: d.question, options: d.options || [] };
    if (d.type === 'answered') { ai.ask = null; ai.steps.push({ name: 'info', text: 'คุณตอบ: ' + d.text }); }
    if (d.type === 'done' || d.type === 'error') { ai.changed = [...new Set([...(ai.changed || []), ...(d.changed || [])])]; ai.outputs = [...new Set([...(ai.outputs || []), ...(d.outputs || [])])]; ai.ask = null; if (d.type === 'error') ai.error = d.text; }
    paint();
  });
  const check = await chkAgent(m); // ตรวจงานก่อนส่ง + กฎที่เก็บไว้ (checker.js)
  const run = txt => { rid = Math.random().toString(36).slice(2, 10); return PCD.agent.run({ ...check, sid, rid, chatId: cid, text: txt, images, style: localStorage.getItem('pcAgentStyle') === 'work' ? 'work' : 'code', model: vslug(m), subModel: cheap ? vslug(cheap) : null, mode, effort: m.effort !== 'none' ? $('#effort')?.value || (m.effort === 'deepseek' ? 'high' : null) : null, budget: +localStorage.getItem('pcAgentBudget') || 0, remote: localStorage.getItem('pcAgentRemote') === '1', maxRounds: +localStorage.getItem('pcAgentMax') || 80, hours: +localStorage.getItem('pcAgentHours') || 0, slot: 'chat', history, advisor: agAdvisor(m), memory: localStorage.getItem('pcMemory') !== '0' }); };
  const clean = x => String(x.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  const attempt = async txt => {
    ai.error = null;
    try { await run(txt); }
    catch (x) {
      // แอปรุ่นเก่า: งานเดิมยังวิ่งอยู่ในแอปแต่หน้าเว็บไม่รู้ (รีเฟรช/เปิดแชตใหม่/งานค้าง) → หยุดงานเดิมแล้วส่งใหม่ให้เอง 1 ครั้ง แทนการตอบ "กำลังทำงานอยู่" ทุกข้อความ
      if (/กำลังทำงานอยู่ในแชตนี้/.test(x.message)) {
        held = true; ai.steps.push({ name: 'info', text: 'หยุดงาน Agent เดิมที่ค้างอยู่ แล้วเริ่มงานนี้ใหม่…' }); paint();
        await PCD.agent.stop(sid).catch(() => {}); await new Promise(r => setTimeout(r, 2500)); held = false;
        try { await run(txt); } catch (y) { ai.error = /กำลังทำงานอยู่ในแชตนี้/.test(y.message) ? 'Agent งานเดิมยังค้างอยู่ในแอป: ปิดแอปจากไอคอนที่ถาด (ออกจากแอป) แล้วเปิดใหม่' : clean(y); }
      } else ai.error = clean(x);
    }
  };
  await attempt(text);
  // โมเดลขาดกลางทาง (ตอบไม่ได้/หลุด/ไม่ตอบ): ทำต่อให้เองสูงสุด 3 ครั้ง (รอ 5/10/15 วินาที) · Agent จำงานเดิมในเครื่อง จึงทำต่อจากจุดเดิม ไม่เริ่มใหม่ · เดิมลูกค้าต้องมากด "ทำต่อ" เอง
  for (let n = 1; n <= AG_AUTO_MAX && ai.error && !userStop && agCanCont(ai.error) && lsGet('agAutoCont') !== '0'; n++) {
    const w = 5 * n; ai.steps.push({ name: 'info', text: `โมเดลหยุดกลางทาง (${ai.error.slice(0, 90)}) · ทำต่อให้อัตโนมัติใน ${w} วินาที (ครั้งที่ ${n}/${AG_AUTO_MAX}) · กดหยุดเพื่อยกเลิก` });
    ai.costBase = ai.cost; ai.error = null; paint();
    await new Promise(r => setTimeout(r, w * 1000)); if (userStop) { ai.error = 'หยุดแล้ว'; break; }
    await attempt(AG_CONT);
  }
  unsub?.(); cancelAnimationFrame(raf); AGBG.delete(cid); ai.streaming = false; ai.dur = Date.now() - ai.t0; queueMicrotask(sbDraw); ai.content = ai.content.trim();
  for (const s of ai.steps) if (s.st === 'run') s.st = 'bad';
  const did = ai.steps.filter(s => !['info', 'sub'].includes(s.name)), sum = did.length ? `> Agent ${did.length} ขั้นตอน: ${[...new Set(did.map(s => s.name))].join(', ')}${ai.changed?.length ? ' · แก้ ' + ai.changed.slice(0, 10).join(', ') : ''}\n\n` : '';
  api('/chats/append', { method: 'POST', body: { chat_id: cid, messages: [{ role: 'assistant', content: sum + (ai.content || ai.error || '(ไม่มีข้อความ)') }] } }).then(() => loadSide()).catch(() => {});
  if (chat.id === cid) { setBusy(false); chat.agentBusy = false; chat.ctrl = null; renderAll(); }
  else { Work.touch('c' + cid, false); if (!userStop) api('/work/mark', { method: 'POST', body: { chat_id: cid, st: ai.error ? 'fail' : 'done' } }).catch(() => {}); } if (chat.id !== cid) toast(`Agent ในแชต "${String(text0).slice(0, 30)}" ${ai.error ? 'หยุดแล้ว' : 'ทำงานเสร็จแล้ว'} · แตะเพื่อเปิด`, ai.error ? 'bad' : 'ok', { ms: 15000, onClick: () => openChat(cid) });
  api('/me').then(d => { me = d; setUsage(d.usage); }).catch(() => {});
  if (Date.now() - t0 > 15000) PCD.notify('Agent ทำงานเสร็จแล้ว', (ai.content || ai.error || '').replace(/[#*`>]/g, '').slice(0, 140));
  if (!ai.error && !userStop) setTimeout(() => qNext(cid), 800); else if (chat.id === cid) qDraw(); // งานเสร็จ: ส่งข้อความถัดไปในคิว (หยุด/ผิดพลาด = คิวรอไว้ให้ลูกค้าตัดสินใจ)
}
document.addEventListener('click', e => {
  const o = e.target.closest?.('[data-agopen]'); if (o && PCD?.agent) { PCD.agent.open('chat', o.dataset.agopen).catch(x => toast(String(x.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'bad')); return; }
  const an = e.target.closest?.('[data-agans]'); if (an && PCD?.agent) { const m = chat.msgs.findLast(x => x.agent && x.ask); if (m) PCD.agent.answer(agSid(), m.ask.id, an.dataset.agans); }
});
document.addEventListener('submit', e => {
  const f = e.target.closest?.('[data-agansf]'); if (!f || !PCD?.agent) return; e.preventDefault();
  const v = f.querySelector('input').value.trim(), m = chat.msgs.findLast(x => x.agent && x.ask); if (v && m) PCD.agent.answer(agSid(), m.ask.id, v);
});
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-agundo], [data-agstep], [data-agplan], [data-aggit]'); if (!b || !PCD?.agent || !chat.id) return;
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.agplan != null) { const nx = localStorage.getItem('pcAgentExec') || 'edits'; return agentSend('อนุมัติแผนแล้ว ลงมือทำตามแผนได้เลย', { mode: nx }); }
  if (b.dataset.aggit != null) {
    const show = async (action, title) => { const r = await PCD.agent.git('chat', action).catch(x => ({ code: 1, out: x.message })); sheet(title, `<pre class="gitout">${diffPre(r.out.replace(/^\+(?!\+)/gm, '+ ').replace(/^-(?!-)/gm, '- ') || '(ไม่มีอะไร)')}</pre><div class="row"><button class="btn out sm" data-g="diff">ดู diff</button><button class="btn blue sm" data-g="commit">Commit ทั้งหมด</button></div>`, (d, close) => d.querySelectorAll('[data-g]').forEach(x => x.onclick = async () => {
      if (x.dataset.g === 'diff') { close(); return show('diff', 'git diff'); }
      const msg = await promptSheet('ข้อความ commit', (chat.msgs.findLast(m => m.role === 'user')?.content || 'Kyber Agent').split('\n')[0].slice(0, 70), { title: 'Commit', ok: 'Commit' }); if (!msg) return;
      const r2 = await PCD.agent.git('chat', 'commit', msg); toast(r2.code ? 'commit ไม่สำเร็จ: ' + r2.out.slice(0, 120) : 'commit แล้ว', r2.code ? 'bad' : 'ok'); close();
    })); };
    return show('status', 'Git ของโฟลเดอร์');
  }
  const step = b.dataset.agstep != null ? +b.dataset.agstep : null;
  if (!await confirmSheet(step != null ? 'ย้อนไฟล์ที่ Agent แก้ตั้งแต่ขั้นนี้เป็นต้นไปกลับเป็นแบบเดิม?' : 'ย้อนไฟล์ทุกไฟล์ที่ Agent แก้/สร้างในรอบล่าสุดกลับเป็นแบบเดิม?', { title: 'ย้อนไฟล์', ok: 'ย้อนเลย' })) return;
  const done = await PCD.agent.undo(agSid(), step).catch(x => { toast(x.message, 'bad'); return null; }); if (!done) return;
  const m = chat.msgs.findLast(x => x.agent); if (m) { if (step == null) m.changed = []; else m.steps.forEach(s => { if (s.step >= step && ['edit_file', 'write_file'].includes(s.name)) s.st = 'bad'; }); } renderAll(); toast(done.length ? `ย้อน ${done.length} ไฟล์แล้ว` : 'ไม่มีไฟล์ให้ย้อน', 'ok');
});
// ตัวอย่างงานตามอาชีพ (โหมดงานทั่วไป): Agent ทำไฟล์ออฟฟิศจากไฟล์ในโฟลเดอร์
const AG_ROLES = [['ขาย/การตลาด', ['สรุปยอดขายจากไฟล์ Excel ในโฟลเดอร์ ทำรายงาน Excel มีกราฟรวมรายเดือน', 'ทำสไลด์ PowerPoint 8 หน้า นำเสนอสินค้าจากข้อมูลในโฟลเดอร์']], ['บัญชี/การเงิน', ['รวมใบเสร็จ PDF ในโฟลเดอร์เป็นตาราง Excel (วันที่ ร้าน ยอด VAT)', 'เช็คยอดใน Excel ว่าตรงกับใบแจ้งหนี้ PDF ไหม สรุปจุดที่ไม่ตรง']], ['HR/ธุรการ', ['ร่างประกาศบริษัทเป็นไฟล์ Word จากโน้ตในโฟลเดอร์', 'สรุปเอกสารทุกไฟล์ในโฟลเดอร์เป็น Word หน้าเดียว']], ['ทั่วไป', ['จัดไฟล์ในโฟลเดอร์ให้เป็นหมวดหมู่ (ถามก่อนย้าย)', 'แปลงไฟล์ Word นี้เป็น PDF และทำสรุป 5 บรรทัด']]];
// งานตั้งเวลา: แอปที่ถาดรัน Agent เองตามเวลา (เครื่องต้องเปิดอยู่) · โหมดทำเองต้องยืนยันในหน้าต่าง Windows ตอนบันทึก
async function scheduleSheet() {
  let list = await PCD.agent.schedules().catch(() => []);
  const DAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'], m = curModel(), slug = m && m.id !== 'auto' ? vslug(m) : 'claude-sonnet-5.5-pure';
  const draw = () => `<div class="sheet-form"><p class="sheet-msg">Agent ทำงานเองตามเวลา ในโฟลเดอร์ที่เลือกไว้ · ต้องเปิดเครื่องและแอป (อยู่ที่ถาดได้) · ผลขึ้นเป็นแชตใหม่ + แจ้งเตือน</p>
    ${list.map((x, i) => `<div class="plug"><div><b>${esc(x.time)}</b> ${x.days.length === 7 ? 'ทุกวัน' : x.days.map(d => DAYS[d]).join(' ')} · ${esc(x.name || x.text.slice(0, 40))}<br><small class="muted">${x.mode === 'auto' ? 'ทำเองทั้งหมด' : x.mode === 'edits' ? 'แก้ไฟล์เอง' : 'ถามก่อน'} · ${esc(x.model)}</small></div><label class="sw"><input type="checkbox" data-son="${i}" ${x.on ? 'checked' : ''}><span></span></label><button type="button" class="icon-btn xs ghost" data-sdel="${i}" aria-label="ลบ">${ic('x')}</button></div>`).join('') || '<p class="muted" style="margin:0">ยังไม่มีงานตั้งเวลา</p>'}
    <b>เพิ่มงาน</b><input id="snm" placeholder="ชื่องาน เช่น สรุปยอดขายเช้า"><textarea id="stx" rows="3" placeholder="สั่งงาน เช่น อ่านไฟล์ Excel ยอดขายเมื่อวานในโฟลเดอร์ แล้วทำสรุปเป็น Word"></textarea>
    <div class="row"><input id="stm" type="time" value="08:00" style="width:auto"><select id="smd" style="width:auto"><option value="edits">แก้ไฟล์เอง</option><option value="auto">ทำเองทั้งหมด</option><option value="ask">ถามก่อน (ต้องอยู่หน้าจอ)</option></select></div>
    <div class="row">${DAYS.map((d, i) => `<label class="chk"><input type="checkbox" data-sday="${i}" checked> ${d}</label>`).join('')}</div>
    <button type="button" class="btn blue" id="sadd">เพิ่ม</button></div>`;
  sheet('งานตั้งเวลา', draw(), function bind(d, close) {
    const saveL = async l => { try { if (await PCD.agent.setSchedules(l)) { list = await PCD.agent.schedules(); d.querySelector('.sheet-b').innerHTML = draw(); bind(d, close); toast('บันทึกแล้ว', 'ok'); } } catch (x) { toast(x.message, 'bad'); } };
    d.querySelectorAll('[data-sdel]').forEach(b => b.onclick = () => saveL(list.filter((_, i) => i !== +b.dataset.sdel)));
    d.querySelectorAll('[data-son]').forEach(b => b.onchange = () => saveL(list.map((x, i) => i === +b.dataset.son ? { ...x, on: b.checked } : x)));
    d.querySelector('#sadd').onclick = () => { const text = d.querySelector('#stx').value.trim(); if (!text) return toast('พิมพ์งานที่จะสั่งก่อน', 'bad'); saveL([...list, { name: d.querySelector('#snm').value.trim(), text, time: d.querySelector('#stm').value, mode: d.querySelector('#smd').value, days: [...d.querySelectorAll('[data-sday]:checked')].map(x => +x.dataset.sday), model: slug, style: localStorage.getItem('pcAgentStyle') === 'code' ? 'code' : 'work', on: true }]); };
  });
}
// ครั้งแรกที่เปิดโหมด Agent: อธิบายสั้นๆ 3 ข้อ + ตัวอย่างคำสั่ง (กดแล้วใส่ในช่องพิมพ์)
function agentTour() {
  const ex = localStorage.getItem('pcAgentStyle') === 'work' ? AG_ROLES.flatMap(r => r[1]).slice(0, 6) : ['/explain', 'หาว่าทำไมหน้า login กดแล้วไม่ไปต่อ แล้วแก้ให้', 'เพิ่มปุ่ม export เป็น Excel ในหน้ารายงาน แล้วรันเทสต์', '/init'];
  sheet('เริ่มใช้โหมด Agent', `<div class="sheet-form agtour"><ol><li><b>สั่งเป็นงาน ไม่ต้องสั่งทีละขั้น</b> Agent จะอ่านโค้ด แก้ไฟล์ รันเทสต์ และแก้ error เองจนเสร็จ</li><li><b>เลือกระดับอนุญาต</b> เริ่มที่ "ถามก่อนทุกครั้ง" หรือ "วางแผนก่อน" แล้วค่อยปล่อยให้ทำเองเมื่อมั่นใจ · ย้อนไฟล์ได้ทุกขั้น</li><li><b>คุมระหว่างทาง</b> พิมพ์แทรกแล้วกด Enter ได้ตลอด · กดปุ่มหยุดเมื่อไรก็ได้ · ดู/อนุญาตจากมือถือได้</li></ol>
    <b>ลองสั่ง</b><div class="row" style="flex-wrap:wrap">${ex.map(x => `<button type="button" class="btn out sm" data-ex="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <p class="muted" style="margin:0;font-size:12.5px">ค่าใช้จ่ายหักลิมิตหรือเครดิตตาม token จริง ตั้งเพดานเงินต่องานได้ในเมนูนี้ · แนะนำโมเดล Claude Sonnet / Opus Eco</p><button class="btn blue" id="agtok">เข้าใจแล้ว</button></div>`, (d, close) => {
    const done = () => { localStorage.setItem('agTour', '1'); close(); };
    d.querySelector('#agtok').onclick = done;
    d.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => { const t = $('#t'); t.value = b.dataset.ex; t.oninput?.(); done(); t.focus(); });
  });
}
// ปลั๊กอิน (แบบ Claude Code): แคตตาล็อกจากเว็บ + ติดตั้งจากลิงก์ manifest · ติดตั้งจริงต้องยืนยันในหน้าต่าง Windows (เพราะ MCP คือโปรแกรมที่รันในเครื่อง)
async function pluginSheet() {
  const [cat, mine] = await Promise.all([fetch('/plugins/catalog.json').then(r => r.json()).catch(() => ({ plugins: [] })), PCD.plugins.list().catch(() => [])]);
  const has = n => mine.some(p => p.name === n), extra = mine.filter(p => !cat.plugins.some(c => c.name === p.name));
  const row = (p, inst) => `<div class="plug"><div><b>${esc(p.title || p.name)}</b>${inst ? ' <span class="pill ok">ติดตั้งแล้ว</span>' : ''}<br><small class="muted">${esc(p.description || '')}</small><br><small>${[...Object.keys(p.mcpServers || {}).map(x => 'MCP ' + x), ...(p.mcp || []).map(x => 'MCP ' + x), ...(p.commands || []).map(c => '/' + (c.name || c))].map(esc).join(' · ')}</small></div>${inst ? `<button type="button" class="btn out sm" data-prm="${esc(p.name)}">ถอน</button>` : `<button type="button" class="btn blue sm" data-pin="${esc(p.name)}">ติดตั้ง</button>`}</div>`;
  sheet('ปลั๊กอิน', `<div class="sheet-form"><p class="sheet-msg">ปลั๊กอิน = ชุดเครื่องมือ (MCP) + คำสั่งลัด + กติกา ที่ Agent ใช้ได้ทันที · บางตัวต้องมี Node.js / uv ในเครื่อง</p>
    ${cat.plugins.map(p => row(p, has(p.name))).join('')}${extra.map(p => row(p, true)).join('')}
    <b>ติดตั้งจากลิงก์</b><div class="row" style="flex-wrap:nowrap"><input id="purl" placeholder="https://…/plugin.json" style="flex:1"><button type="button" class="btn out sm" id="pgo">ติดตั้ง</button></div>
    <small class="muted">รูปแบบ manifest: { "name", "title", "description", "mcpServers": {…}, "commands": [{ "name", "text" }], "rules", "hooks": { "after_edit" }, "envAsk": ["TOKEN"] }</small></div>`, (d, close) => {
    const done = ok => { if (ok) { close(); chat.pcTools = null; pcTools(); toast('ติดตั้งแล้ว', 'ok'); } };
    d.querySelectorAll('[data-pin]').forEach(b => b.onclick = async () => {
      const p = cat.plugins.find(x => x.name === b.dataset.pin), env = {};
      for (const k of p.envAsk || []) { const v = await promptSheet(`ใส่ค่า ${k} สำหรับ ${p.title} (เก็บในเครื่องนี้เท่านั้น)`, '', { title: p.title }); if (!v) return; env[k] = v; }
      try { done(await PCD.plugins.install(p, env)); } catch (x) { toast(String(x.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'bad'); }
    });
    d.querySelectorAll('[data-prm]').forEach(b => b.onclick = async () => { await PCD.plugins.remove(b.dataset.prm); close(); chat.pcTools = null; pcTools(); toast('ถอนแล้ว'); });
    d.querySelector('#pgo').onclick = async () => { const u = d.querySelector('#purl').value.trim(); if (!u) return; try { done(await PCD.plugins.install(u)); } catch (x) { toast(String(x.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'bad'); } };
  });
}
// ---------- มือถือ/เครื่องอื่น: ดูและสั่ง Agent ที่ทำงานบนคอม (เปิดแชตเดียวกัน) ----------
let remoteT = null;
async function remoteWatch() {
  clearTimeout(remoteT); const id = chat.id; if (!id || chat.agentBusy || (window.PCD?.agent && chat.pc)) return $('#rmt')?.remove(); // บนคอมเครื่องเดียวกันไม่ต้องโชว์ (เห็นงานในแชตอยู่แล้ว)
  const d = await api('/remote/' + id).catch(() => null); if (chat.id !== id) return;
  if (d && d.msgs > 0 && chat.rmtMsgs?.id === id && d.msgs !== chat.rmtMsgs.n && !chat.busy && !$('#t')?.value.trim()) { chat.rmtMsgs = { id, n: d.msgs }; chatView(id); return; } // คอม/มือถือเพิ่มข้อความในแชตนี้: โหลดใหม่ให้เห็นทันที
  if (d) chat.rmtMsgs = { id, n: d.msgs };
  if (!d || !Array.isArray(d.events) || (!d.running && !d.ask && Date.now() - d.updated_at > 10 * 60e3)) { $('#rmt')?.remove(); if (d) remoteT = setTimeout(remoteWatch, 20000); return; } // ยังเช็กต่อ: คอมเริ่มงานทีหลังก็เห็นสถานะ (เดิมหยุดเช็กถาวร)
  let box = $('#rmt'); if (!box) { box = document.createElement('div'); box.id = 'rmt'; box.className = 'rmt'; $('#msgs')?.before(box); }
  const evs = d.events.filter(x => ['tool', 'sub', 'info', 'done', 'error'].includes(x.type)).slice(innerWidth < 700 ? -6 : -12); // มือถือ: แสดงเฉพาะล่าสุด อ่านง่าย
  box.innerHTML = `<div class="rmt-h">${ic('server', 'sm')} <b>Agent บนคอม</b> <span class="muted">${d.running ? (d.live ? 'กำลังทำงาน' : 'ขาดการติดต่อ') : d.live ? 'คอมออนไลน์ · พร้อมรับงาน' : 'หยุดแล้ว'}</span></div>${d.live && !d.running ? '<p class="muted" style="margin:4px 0 6px;font-size:12.5px">งานที่ต้องใช้คอม (ไฟล์ในเครื่อง, SSH, โปรแกรม) ให้พิมพ์ในช่องนี้ Agent บนคอมจะเริ่มทำทันที · ช่องแชตด้านล่างคุยกับ AI บนเซิร์ฟเวอร์ ซึ่งเข้าถึงคอมไม่ได้</p>' : ''}
    <div class="rmt-ev">${evs.map(x => x.type === 'tool' ? `<div class="rmt-row">${ic(AG_ICON[x.name] || 'server', 'sm')}<b>${esc(agName(x.name))}</b><code>${esc(String(agArg(x)).slice(0, 120))}</code></div>` : x.type === 'tool_result' ? '' : x.type === 'sub' ? `<div class="muted">↳ ${esc(x.name)} <code>${esc(String(agArg(x)).slice(0, 60))}</code></div>` : x.type === 'done' ? `<div class="rmt-done"><b>เสร็จแล้ว</b> ${esc((x.final || '').slice(0, 400))}</div>` : `<div class="${x.type === 'error' ? 'bad' : 'muted'}">${esc(x.text || '')}</div>`).join('')}</div>
    ${d.ask ? `<div class="rmt-ask"><b>${esc(d.ask.title)}</b><pre>${diffPre(d.ask.detail || '')}</pre><div class="row">${d.ask.cut ? '' : '<button class="btn blue sm" data-rv="yes">อนุญาต</button>'}${d.ask.allowAll ? '<button class="btn out sm" data-rv="all">อนุญาตทั้งงาน</button>' : ''}<button class="btn red sm" data-rv="no">ไม่อนุญาต</button></div></div>` : ''}
    ${d.running || d.live ? `<form class="row rmt-say"><input placeholder="${d.running ? 'พิมพ์แทรกถึง Agent…' : 'สั่งงานใหม่ให้ Agent บนคอม…'}" maxlength="2000"><button class="btn out sm">ส่ง</button></form>` : ''}`;
  box.querySelectorAll('[data-rv]').forEach(b => b.onclick = async () => { await api(`/remote/${id}/answer`, { method: 'POST', body: { id: d.ask.id, v: b.dataset.rv } }).catch(x => toast(x.message, 'bad')); toast('ส่งคำตอบแล้ว', 'ok'); remoteWatch(); });
  box.querySelector('.rmt-say')?.addEventListener('submit', async e => { e.preventDefault(); const i = e.target.querySelector('input'); if (!i.value.trim()) return; await api(`/remote/${id}/say`, { method: 'POST', body: { text: i.value } }).catch(x => toast(x.message, 'bad')); i.value = ''; toast('ส่งถึง Agent แล้ว', 'ok'); });
  if (!box.contains(document.activeElement)) remoteT = setTimeout(remoteWatch, d.running || d.ask ? 2500 : d.live ? 5000 : 15000); else remoteT = setTimeout(remoteWatch, 6000);
}

// กันเหนียว: error ที่หลุดมานอก try ต้องเห็นบนจอ ไม่ใช่เงียบหายไปเลย
addEventListener('error', e => { try { if (e.message && !/^ResizeObserver loop/.test(e.message)) showErr('ผิดพลาด: ' + e.message); } catch {} }); // ResizeObserver loop = เบราว์เซอร์เลื่อนการวัดไปเฟรมหน้า ไม่มีอะไรพัง ไม่ต้องบอกผู้ใช้
addEventListener('unhandledrejection', e => { const s = e.reason?.message || String(e.reason || ''); if (s && !/\babort/i.test(s)) try { showErr('ผิดพลาด: ' + s); } catch {} });


// ตั้งค่าโฟลเดอร์: ชื่อ + คำสั่งที่ทุกแชตในโฟลเดอร์ใช้ + เอกสารอ้างอิง (อ่านไฟล์ในเครื่องแล้วเก็บเป็นข้อความ)
async function folderSheet(id) {
  const f = await api('/folders/' + id).catch(x => { toast(x.message, 'bad'); return null; }); if (!f) return;
  let files = f.files.slice();
  const list = () => files.map((x, i) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;font-size:13px">${ic('filetext', 'sm')}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(x.name)}</span><span class="muted">${((x.size ?? x.text.length) / 1000).toFixed(1)}k</span><button type="button" class="icon-btn xs ghost" data-rmf="${i}" aria-label="ลบไฟล์">${ic('x')}</button></div>`).join('') || '<p class="muted" style="font-size:13px;margin:0">ยังไม่มีเอกสาร</p>';
  sheet('Workspace instructions & files', `<form id="fdf" class="sheet-form" style="display:grid;gap:8px">
    <label>Name</label><input name="name" value="${esc(f.name)}" maxlength="40" required>
    <label>คำสั่งสำหรับทุกแชตใน Workspace นี้</label><textarea name="ins" rows="4" maxlength="4000" placeholder="เช่น ตอบในฐานะผู้ช่วยร้านกาแฟ ใช้ราคาจากเอกสารที่แนบ ตอบสั้นและสุภาพ">${esc(f.instructions || '')}</textarea>
    <label>Reference files · คลังความรู้ (up to 20 files, 600,000 characters · แชร์ Workspace ให้ทีมได้)</label><div id="fdl" style="display:grid;gap:4px">${list()}</div>
    <label class="btn out sm" style="justify-self:start">${ic('clip', 'sm')} Add files<input type="file" id="fdi" multiple hidden></label>
    <p class="muted" style="font-size:12px;margin:0">AI เห็นคำสั่งและเอกสารนี้ทุกครั้งที่คุยในแชตของโฟลเดอร์ ยิ่งเอกสารยาว แต่ละข้อความยิ่งใช้ลิมิตมากขึ้น</p>
    <button class="btn blue">Save</button></form>`, (d, close) => {
    const redraw = () => { d.querySelector('#fdl').innerHTML = list(); d.querySelectorAll('[data-rmf]').forEach(b => b.onclick = () => { files.splice(+b.dataset.rmf, 1); redraw(); }); };
    redraw();
    d.querySelector('#fdi').onchange = async e => { for (const x of e.target.files) { if (files.length >= 20) break; try { files.push({ name: x.name.replace(/[\[\]\r\n]/g, '').slice(0, 120), text: await readFile(x) }); } catch (er) { toast(`${x.name}: ${er.message}`, 'bad'); } } e.target.value = ''; redraw(); };
    d.querySelector('#fdf').onsubmit = async e => {
      e.preventDefault(); const fd = new FormData(e.target);
      try { await api('/folders/' + id, { method: 'PUT', body: { name: fd.get('name'), instructions: fd.get('ins'), files: files.map(x => x.text != null ? x : { name: x.name }) } }); toast('Saved', 'ok'); close(); loadSide(); } catch (x) { toast(x.message, 'bad'); }
    };
  });
}

// ---------- tools ของแชต: ไฟล์ให้ดาวน์โหลด [[dl:ชื่อ|base64]] และรัน Python [[py:base64]] (เซิร์ฟเวอร์ใส่ไว้ในคำตอบ) ----------
const DL_RE = /\[\[dl:([^|\]\n]{1,120})\|([A-Za-z0-9+/=]+)\]\]/g, PY_RE = /\[\[py:([A-Za-z0-9+/=]+)\]\]/g, PY_RES = '[ผลรัน Python]', PY_MAX = 20;
const unb64t = b => { try { return new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))); } catch { return ''; } };
function parseTools(content) {
  const files = [], py = [];
  const approves = [], arts = [];
  const text = String(content || '').replace(ART_RE, (_, id, v, t) => { arts.push({ id: +id, v: +v, t }); return ''; }).replace(UF_RE, '').replace(GF_RE, '').replace(QZ_RE, '').replace(BG_MARK, '').replace(TOOL_MARK, '').replace(VID_RE, '').replace(DL_RE, (_, name, b) => { files.push({ name, b }); return ''; }).replace(PY_RE, (_, b) => { py.push(unb64t(b)); return ''; }).replace(MEM_MARK, '').replace(MEM_DEL, '').replace(APPROVE_RE, (_, id, label) => { approves.push({ id: +id, label }); return ''; });
  return { text, files, py, approves, arts: arts.filter((a, n) => !arts.some((b, k) => k > n && b.id === a.id)) }; // คำตอบเดียวแก้หน้าเดิมหลายครั้ง: การ์ดเดียวของรุ่นล่าสุด รุ่นก่อนเลือกได้ในแผง
}
function toolCards(m, i, files, py, asks = []) {
  if (!files.length && !py.length && !m.pyOut && !asks.length) return '';
  const fileBtn = (f, k) => `<button type="button" class="dl-card" data-dl="${i}:${k}">${ic('download', 'sm')}<span><b>${esc(f.name)}</b><small>${{ xlsx: 'Excel', csv: 'CSV', docx: 'Word', pdf: 'PDF (พิมพ์/บันทึก)', md: 'Markdown', txt: 'ข้อความ', html: 'HTML', json: 'JSON' }[f.name.split('.').pop().toLowerCase()] || 'ไฟล์'} · กดเพื่อดาวน์โหลด</small></span></button>`;
  const pyBox = code => `<details class="pyrun"><summary>${ic('terminal', 'sm')} Python ${m.pyOut || String(chat.msgs[i + 1]?.content || '').startsWith(PY_RES) ? '' : '· กำลังรอรัน'}</summary><pre><code>${esc(code)}</code></pre></details>`;
  const out = m.pyOut ? `<div class="pyout"><pre>${esc(m.pyOut.text)}</pre>${m.pyOut.imgs.map(d => `<img src="${esc(d)}" alt="กราฟจาก Python">`).join('')}</div>` : '';
  return `<div class="tool-cards">${files.map(fileBtn).join('')}${py.map(pyBox).join('')}${out}${asks.map(a => approveHTML(a, i)).join('')}</div>`;
}
// สร้างไฟล์ในเบราว์เซอร์: Excel ด้วย SheetJS, Word = HTML เปิดใน Word (.doc), PDF = หน้าพิมพ์ (บันทึกเป็น PDF), ที่เหลือเป็นข้อความ
async function makeFile(name, content) {
  const ext = name.split('.').pop().toLowerCase(), save = (blob, n) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  if (ext === 'xlsx') try { let j = null; try { j = JSON.parse(content); } catch {} return await bookXlsx(Array.isArray(j?.sheets) ? j : { sheets: [{ name: 'Sheet1', rows: content.split(/\r?\n/).filter(Boolean).map(l => l.split(',')) }] }, name); } catch { /* โหลดตัวเขียนไม่ได้: ใช้แบบเดิม */ }
  if (ext === 'docx') try { return await mdDocx(content, name); } catch {}
  if (ext === 'pptx') return mdPptx(content, name);
  if (ext === 'pdf') try { return await mdPdf(content, name); } catch { /* ใช้หน้าพิมพ์แทน */ }
  if (ext === 'xlsx') {
    await lib('xlsx'); let wb = null;
    try { const j = JSON.parse(content); if (Array.isArray(j?.sheets)) { wb = XLSX.utils.book_new(); j.sheets.forEach((sh, k) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(Array.isArray(sh.rows) ? sh.rows : []), String(sh.name || 'Sheet' + (k + 1)).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))); } } catch { /* ไม่ใช่ JSON: อ่านเป็น CSV */ }
    return XLSX.writeFile(wb || XLSX.read(content, { type: 'string' }), name);
  }
  if (ext === 'docx' || ext === 'pdf') {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(name)}</title><style>body{font-family:Tahoma,'Sarabun','TH Sarabun New',sans-serif;font-size:12pt;line-height:1.6;margin:24px;color:#111}table{border-collapse:collapse;margin:8px 0}td,th{border:1px solid #999;padding:4px 8px}pre{white-space:pre-wrap}</style></head><body>${md(content)}</body></html>`;
    if (ext === 'docx') return save(new Blob(['﻿' + html], { type: 'application/msword' }), name.replace(/\.docx$/i, '.doc')); // Word เปิด HTML .doc ได้ตรง ๆ
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.append(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch { toast('เปิดหน้าพิมพ์ไม่ได้', 'bad'); } setTimeout(() => f.remove(), 60e3); }, 300);
    return;
  }
  save(new Blob([ext === 'csv' ? '﻿' + content : content], { type: (MIME[ext] || 'text/plain') + ';charset=utf-8' }), name);
}
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-dl]'); if (!b) return;
  const [i, k] = b.dataset.dl.split(':').map(Number), f = parseTools(chat.msgs[i]?.content).files[k]; if (!f) return;
  try { await makeFile(f.name, unb64t(f.b)); } catch (x) { toast('สร้างไฟล์ไม่สำเร็จ: ' + x.message, 'bad'); }
});
// ---------- ไฟล์ของ run_python ----------
// /data = ไฟล์ที่แนบในแชตนี้ (ต้องตรงกับคำอธิบายเครื่องมือใน codetools.js): zip และไฟล์ที่ Python ทำไว้รอบก่อน = ไฟล์จริงที่เก็บบนเซิร์ฟเวอร์ (zip: id) · APK = zip ของไฟล์ที่ถอดแล้ว
// Excel = CSV ชีตละไฟล์ · Word/PDF = ข้อความที่ดึงออกมา (.txt) · ที่เหลือชื่อเดิม · เดิมทุกอย่างเป็นข้อความในชื่อไฟล์เดิม โค้ดที่เปิด zip จึงพังทุกครั้ง
const REF_RE = /\[\[(?:zipref|pyfile):([0-9a-f]{16})\]\]/, PY_RAW = new Map(); // PY_RAW: id → ไบต์ โหลดครั้งเดียวต่อหน้า
function pyFiles() {
  const out = new Map(), put = (name, v) => out.set(name, { path: '/data/' + name, ...v });
  for (const m of chat.msgs) if (m.role === 'user') for (const [, raw, body] of String(m.content || '').matchAll(FILE_RE)) {
    const name = raw.replace(/[\\/]/g, '_'), ref = body.match(REF_RE)?.[1], apk = /\.(apk|aab|xapk|apks)$/i.test(name);
    const text = body.replace(/^(?:\[(?:ไฟล์นี้บันทึกในบัญชีแล้ว|ไฟล์ต้นฉบับ)[^\n]*\n)+/, '').replace(/\n…\(ไฟล์ยาวเกิน[^\n]*$/, ''); // บรรทัดที่เราเติมให้ AI อ่าน ไม่ใช่ข้อมูลในไฟล์
    if (ref) put(apk ? name + '.zip' : name, { zip: ref });
    else if (/\.(xlsx|xlsm|xls|ods)$/i.test(name)) { const s = text.split(/^--- ชีต (.+) ---$/m); for (let i = 1; i < s.length; i += 2) put(name.replace(/\.\w+$/, '') + '__' + s[i].replace(/[^\w\-ก-๙]/g, '_') + '.csv', { content: s[i + 1].trim() }); }
    else put(apk || /\.(pdf|docx|zip)$/i.test(name) ? name + '.txt' : name, { content: text });
  }
  return [...out.values()];
}
const pyNeeds = (files, code) => files.filter(f => !f.zip || /\/data\b/.test(code) || code.includes(f.path.slice(6))); // ไฟล์จริงส่งไปเฉพาะเมื่อโค้ดจะเปิด
async function pyLocal(files) { // รันในเบราว์เซอร์: โหลดไฟล์จริงมาก่อน (บนคลาวด์ เซิร์ฟเวอร์หยิบให้เอง ไม่ผ่านเครื่องลูกค้า)
  const out = [];
  for (const f of files) {
    if (!f.zip) { out.push(f); continue; }
    if (!PY_RAW.has(f.zip)) { const r = await fetch(`/api/zipref/${f.zip}/raw`).catch(() => null); if (!r?.ok) continue; PY_RAW.set(f.zip, new Uint8Array(await r.arrayBuffer())); }
    out.push({ path: f.path, content: PY_RAW.get(f.zip) });
  }
  return out;
}
const pySize = n => n < 1e6 ? Math.max(1, Math.round(n / 1000)) + ' KB' : (n / 1e6).toFixed(1) + ' MB';
const pyDataURL = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
const madeCards = c => { const l = [...String(c || '').matchAll(FILE_RE)].filter(f => REF_RE.test(f[2])); return l.length ? `<div class="tool-cards">${l.map(f => `<button type="button" class="dl-card" data-ref="${f[2].match(REF_RE)[1]}" data-name="${esc(f[1])}">${ic('download', 'sm')}<span><b>${esc(f[1])}</b><small>${L4('ไฟล์ที่ AI ทำให้ · กดเพื่อดาวน์โหลด', 'Made by the AI · tap to download')}</small></span></button>`).join('')}</div>` : ''; };
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-ref]'); if (!b) return; b.disabled = true;
  try { const r = await fetch(`/api/zipref/${b.dataset.ref}/raw`); if (!r.ok) throw new Error(L4('ไฟล์นี้หมดอายุหรือถูกลบแล้ว', 'This file has expired or was deleted')); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'application/octet-stream' })); a.download = b.dataset.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); } catch (x) { toast(x.message, 'bad'); }
  b.disabled = false;
});
// ไฟล์จาก /out ที่ไม่ใช่ตาราง/เอกสาร (zip, PDF, รูป …): เก็บบนเซิร์ฟเวอร์ ลูกค้าดาวน์โหลดได้แม้รีเฟรช · zip: AI เปิดอ่านด้วย read_file ได้ และได้ฉบับล่าสุดใน /data รอบถัดไป (เดิมทิ้งเงียบ ๆ)
async function pyOutKeep(o) {
  if (window.DEMO || o.bytes.length > 25e6) return null;
  const name = o.name.replace(/[[\]\r\n]/g, ''), blob = new Blob([o.bytes]), z = /\.zip$/i.test(name) ? await zipTexts(blob).catch(() => null) : null;
  let json = JSON.stringify(z?.files || {}); if (json.length > 19e6) json = '{}';
  const fd = new FormData(); fd.append('zip', new File([blob], name)); fd.append('files', json);
  const { id } = await api('/zipref', { method: 'POST', body: fd }), list = json === '{}' ? [] : Object.keys(z.files);
  return { name, text: list.length ? `${z.head} [[zipref:${id}]]\n${list.slice(0, 40).join('\n')}${list.length > 40 ? `\n…และอีก ${list.length - 40} ไฟล์` : ''}` : `[ไฟล์ที่ Python สร้าง · ${pySize(o.bytes.length)}] [[pyfile:${id}]]` };
}
// ไฟล์ที่ Python เขียนลง /out/: Excel/CSV → ตาราง, Markdown/ข้อความ → เอกสารในบัญชี (ผูกกับแชตนี้ = โฟลเดอร์งาน) · ชนิดอื่น → ปุ่มดาวน์โหลด
async function pyOutSave(outs) {
  const res = [], made = [], lost = [];
  for (const o of outs || []) {
    try {
      let kind = 'doc', data, name = o.name;
      if (/\.(xlsx|xls|csv)$/i.test(name)) { await lib('xlsx'); const wb = /\.csv$/i.test(name) ? wbRead(new TextDecoder().decode(o.bytes), { type: 'string' }) : wbRead(o.bytes); kind = 'sheet'; data = wbBook(wb); name = name.replace(/\.(xls|csv)$/i, '.xlsx'); }
      else if (/\.(md|txt)$/i.test(name)) data = { md: new TextDecoder().decode(o.bytes).slice(0, 1e6) };
      else { const f = await pyOutKeep(o); f ? made.push(f) : lost.push(name); continue; }
      const id = await ufUpload(name, kind, data); if (id) { res.push({ id, name }); ufOpen(id, 0, true); } else lost.push(name);
    } catch { lost.push(o.name); }
  }
  return { saved: res, made, lost };
}
// รัน Python บนเครื่องคลาวด์ (ต่อเน็ตได้ · ติดตั้งแพ็กเกจที่ขาดให้เอง) · ไม่ได้ (แพลนฟรี/เครื่องไม่พร้อม/ครบโควตา) = null แล้วรันในเบราว์เซอร์แทน
let pyCloudOff = false;
async function pyCloud(files, main) {
  if (pyCloudOff || window.DEMO) return null;
  try {
    const r = await fetch('/api/py/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ files, main }), signal: AbortSignal.timeout(150e3) });
    if (!r.ok) { if (r.status === 402 || r.status === 503) pyCloudOff = true; return null; }
    const d = await r.json(); if (typeof d.out !== 'string') return null;
    return { out: d.out, imgs: d.imgs || [], outs: (d.outs || []).map(o => ({ name: o.name, bytes: Uint8Array.from(atob(o.b64), c => c.charCodeAt(0)) })), cloud: true };
  } catch { return null; }
}
async function pyRun(ai) {
  chat.pyRound = (chat.pyRound || 0) + 1; if (chat.pyRound > PY_MAX) { chat.pyRound = 0; return toast(`AI แก้และรัน Python ไปแล้ว ${PY_MAX} รอบ หยุดพักไว้กันวนไม่จบ · แตะที่นี่ให้ทำต่อ`, '', { ms: 20000, onClick: () => pyRun(ai) }); } // เดิมขึ้นเป็น error สีแดงจนลูกค้างงว่าเสีย
  const code = parseTools(ai.content).py.at(-1); if (!code) return;
  { const m = curModel(); if (chat.pyRound === 1 && agentWeak(m) && !chat.pyHinted && !lsGet('pyWeakOk')) { // รุ่นเล็ก/Uncen มักหยุดหลังรันรอบแรก: แนะนำตัวที่ทำงานต่อเนื่องได้ (ไม่บังคับ ไม่ขวาง)
    chat.pyHinted = 1; const ms = me.models.filter(x => !x.locked && !['image', 'embedding'].includes(x.provider)), rec = [ms.find(x => /sonnet.*eco/i.test(x.name)), ms.find(x => /^chatgpt 6\.2 sol$/i.test(x.name.trim()))].find(x => x && x.id !== m.id);
    if (rec) toast(`${m.name} มักหยุดกลางทางในงานรัน Python/วิเคราะห์ข้อมูล · แตะเพื่อสลับเป็น ${rec.name}`, '', { ms: 15000, onClick: () => { $('#model').value = rec.id; lsSet('model', rec.id); modelUI(); toast(`ใช้ ${rec.name} แล้ว พิมพ์สั่งต่อได้เลย`, 'ok'); } });
  } }
  const all = pyFiles(), files = pyNeeds(all, code);
  ai.pyOut = { text: 'กำลังรัน Python บนคลาวด์…', imgs: [] }; renderAll(); setBusy(true);
  const res = await pyCloud([...files, { path: 'main.py', content: code }], 'main.py') || await pyLocal(files).then(got => new Promise(ok => {
    ai.pyOut.text = 'กำลังรัน Python ในเบราว์เซอร์…'; renderAll();
    let out = ''; const imgs = [], outs = [], w = new Worker('/pyworker.js');
    const end = extra => { clearTimeout(t); w.terminate(); ok({ out: out + (extra || ''), imgs, outs }); }, t = setTimeout(() => end('\n[หยุด: รันนานเกิน 90 วินาที]'), 90e3);
    w.onmessage = e => { const d = e.data; if (d.outFile) outs.push(d.outFile); if (d.out != null) out += d.out + '\n'; if (d.err) out += d.err + '\n'; if (d.img) { const b = String(d.img).replace(/^data:image\/png;base64,/, ''); if (/^[A-Za-z0-9+/=]+$/.test(b)) imgs.push('data:image/png;base64,' + b); } /* โค้ด Python ส่งข้อความจาก worker เองได้: รับเฉพาะ base64 (กันแทรก HTML ผ่าน src) */ if (d.status) { ai.pyOut.text = d.status; renderAll(); } if (d.done) end(); };
    w.onerror = e => end('\nError: ' + (e.message || 'โหลด Python ไม่สำเร็จ'));
    w.postMessage({ files: [...got, { path: 'main.py', content: code }], main: 'main.py' });
  }));
  const { saved, made, lost } = await pyOutSave(res.outs); setBusy(false);
  if (!res.imgs.length) for (const o of res.outs || []) { const x = /\.(png|jpe?g|webp|gif)$/i.exec(o.name)?.[1].toLowerCase(); if (x && o.bytes.length < 4e6) res.imgs.push(await pyDataURL(new Blob([o.bytes], { type: 'image/' + (x === 'jpg' ? 'jpeg' : x) }))); } // รูปที่เขียนลง /out: แสดงเหมือนกราฟ
  if (saved.length) res.out += '\n' + saved.map(s => `[saved to the task folder: ${s.name} file_id=${s.id}]`).join('\n');
  if (made.length) res.out += `\n[The user has a download button for ${made.map(f => f.name).join(', ')}. In later runs it is in /data.]`;
  if (lost.length) res.out += `\n[Could not keep ${lost.join(', ')}: the user does not have it.]`;
  if (/FileNotFoundError|No such file or directory|not a zip file|BadZipFile|format cannot be determined/.test(res.out)) res.out += `\n[/data has ${all.map(f => f.path.slice(6)).join(', ') || 'no files: the user attached nothing in this chat'}. Every run starts clean: files an earlier run wrote anywhere else are gone.]`;
  const text = res.out.trim() || '(ไม่มีผลลัพธ์ที่พิมพ์ออกมา)', cut = s => s.length > 8000 ? s.slice(0, 2500) + '\n…(ตัดกลาง)…\n' + s.slice(-5000) : s, vision = !!curModel()?.vision;
  ai.pyOut = { text, imgs: res.imgs }; renderAll();
  const t = $('#t'), keep = [t.value, chat.files, chat.images];
  t.value = PY_RES + '\n' + cut(text) + (res.imgs.length ? `\n[สร้างกราฟ ${res.imgs.length} รูป${vision ? ' แนบมาด้วย' : ' (แสดงให้ผู้ใช้แล้ว โมเดลนี้อ่านรูปไม่ได้)'}]` : '');
  chat.files = made; chat.images = vision ? res.imgs.slice(0, 2) : []; chat.pyAuto = true;
  const p = send(); [t.value, chat.files, chat.images] = keep; drawThumbs(); return p;
}

// ---------- ขนาดภาพที่สร้าง: จัตุรัส / แนวนอน / แนวตั้ง (จำไว้ต่อเครื่อง · ใช้ทั้งโหมดสร้างภาพและรูปที่ AI สร้างในแชต) ----------
const IMG_SIZES = { sq: ['1024x1024', 'จัตุรัส 1:1'], land: ['1536x1024', 'แนวนอน 3:2'], port: ['1024x1536', 'แนวตั้ง 2:3'] };
const imgSize = () => { try { const v = localStorage.getItem('imgSize'); return IMG_SIZES[v] ? v : 'sq'; } catch { return 'sq'; } };
function imgSizeSheet() {
  sheet('ขนาดภาพ', Object.entries(IMG_SIZES).map(([k, [px, label]]) => optHTML(k, ic('image') + label, px + ' พิกเซล' + (k === 'land' ? ' · เหมาะกับปก แบนเนอร์' : k === 'port' ? ' · เหมาะกับสตอรี่ โปสเตอร์' : ' · เหมาะกับโพสต์ โลโก้'), imgSize() === k)).join(''), (d, close) => {
    d.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { try { localStorage.setItem('imgSize', b.dataset.v); } catch { /* ไม่มีที่เก็บ */ } close(); modelUI(); toast('ขนาดภาพ: ' + IMG_SIZES[b.dataset.v][1], 'ok'); });
  });
}
// ---------- Connectors ในแชต: เปิด/ปิดชั่วคราว (จำไว้ต่อเครื่อง) · ขออนุญาตเฉพาะเครื่องมือที่ผู้ใช้ตั้ง "ถามก่อน" ----------
const mcpOff = () => { try { return JSON.parse(localStorage.getItem('mcpOff') || '[]').filter(Number.isInteger); } catch { return []; } };
async function connInChat() {
  const d = await api('/connectors').catch(x => { toast(x.message, 'bad'); return null; }); if (!d) return;
  const off = new Set(mcpOff()), list = d.mine.filter(x => x.enabled && (x.auto || chat.mcps.includes(x.id)));
  sheet('Connectors ในแชตนี้', `<div class="sheet-form">${list.length ? list.map(x => `<label class="tg"><input type="checkbox" data-cn="${x.id}" ${off.has(x.id) ? '' : 'checked'}><span><b>${x.own ? L4('เครื่องมือของฉัน', 'My tools') : esc(x.name)}</b><small class="muted">${x.tools.length} เครื่องมือ${x.status === 'error' ? ' · <span class="bad">ต้องเชื่อมใหม่</span>' : ''}</small></span></label>`).join('')
      : '<p class="sheet-msg">ยังไม่ได้เชื่อมต่อบริการไหน เชื่อม Google, Notion, GitHub ฯลฯ แล้ว AI ใช้ได้ทุกแชต</p>'}
    <button type="button" class="btn ${list.length ? 'out' : 'blue'}" data-manage>${ic('layers', 'sm')} ${list.length ? 'จัดการ / เพิ่ม Connectors' : 'เลือก Connectors'}</button>${PCD ? `<button type="button" class="btn out" data-pc>${ic('server', 'sm')} ปลั๊กอินและ MCP ในเครื่อง</button>` : ''}</div>`, (dd, close) => {
    dd.querySelectorAll('[data-cn]').forEach(b => b.onchange = () => { const id = +b.dataset.cn, s = new Set(mcpOff()); b.checked ? s.delete(id) : s.add(id); localStorage.setItem('mcpOff', JSON.stringify([...s])); modelUI(); });
    dd.querySelector('[data-manage]').onclick = () => { close(); openConnectors('connectors', list.length ? 'mine' : 'browse'); };
    dd.querySelector('[data-pc]')?.addEventListener('click', () => { close(); mcpHub(); });
  });
}
const cutTail = t => t.length <= 8000 ? t : t.slice(0, 7200) + '\n…\n' + t.slice(-780); // ท้ายผลมีป้ายปิดของ Kyber ที่บอกว่าเป็นข้อความจากแอป ต้องอยู่ครบ
const APPROVE_RE = /\[\[approve:(\d+)\|([^\]\n]{1,120})\]\]/g, APPR = new Map(), APPR_RES = '[ผลจากเครื่องมือที่อนุญาต]';
function approveHTML(a) {
  const st = APPR.get(a.id); if (!st) { api('/connectors/approve/' + a.id).then(v => { APPR.set(a.id, v); renderAll(); }).catch(() => { APPR.set(a.id, { status: 'gone' }); renderAll(); }); }
  const v = st || { status: 'loading' }, args = v.args ? Object.entries(v.args).slice(0, 6).map(([k, x]) => `<div><span class="muted">${esc(k)}</span> ${esc(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 300)}</div>`).join('') : '';
  const why = !v.why ? '' : `<p class="ap-why" role="note">${v.why.k === 'to' ? L4('ปลายทาง <b data-notr>' + esc(v.why.th) + '</b> มาจากข้อความที่คนอื่นเขียน คุณไม่ได้พิมพ์เอง ตรวจก่อนอนุญาต', 'The address <b data-notr>' + esc(v.why.from) + '</b> comes from a text somebody else wrote, not from you. Check it before you allow this.') : L4('AI อ่านข้อความจาก <b data-notr>' + esc(v.why.th) + '</b> ที่มีคำสั่งถึง AI แฝงอยู่ Kyber จึงถามอีกครั้ง ตรวจรายละเอียดก่อนอนุญาต', 'The AI read a text from <b data-notr>' + esc(v.why.from) + '</b> that gives orders to an AI, so Kyber asks again. Check the details before you allow this.')}</p>`;
  const body = v.status === 'pending' ? `${why}<div class="ap-args">${args || '<span class="muted">ไม่มีรายละเอียด</span>'}</div><div class="ap-btns"><button type="button" class="btn blue sm" data-appr="${a.id}" data-d="once">อนุญาตครั้งนี้</button>${v.why ? '' : `<button type="button" class="btn out sm" data-appr="${a.id}" data-d="always">อนุญาตเสมอ</button><button type="button" class="btn out sm" data-appr="${a.id}" data-d="all" title="ไม่ถามอีกสำหรับทุกเครื่องมือของแอปนี้ · เปลี่ยนกลับได้ที่ Connectors">อนุญาตทุกเครื่องมือ</button>`}<button type="button" class="btn out sm" data-appr="${a.id}" data-d="deny">ไม่อนุญาต</button></div>`
    : `<div class="muted">${{ loading: 'กำลังโหลด…', running: 'กำลังทำ…', done: '✓ ทำแล้ว ส่งผลให้ AI แล้ว', denied: 'ไม่อนุญาต', failed: 'ทำไม่สำเร็จ', expired: 'หมดเวลา', gone: 'คำขอนี้ไม่มีแล้ว' }[v.status] || esc(v.status)}</div>`;
  return `<div class="approve ${v.status}"><div class="ap-h">${ic(v.status === 'pending' ? 'hand' : v.status === 'done' ? 'check' : 'alert', 'sm')}<b>AI ขอใช้ <span data-notr>${esc(a.label.replace(/^My tools · /, ''))}</span></b></div>${body}</div>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-appr]'); if (!b || chat.busy) return;
  const id = +b.dataset.appr, dec = b.dataset.d; b.closest('.ap-btns').querySelectorAll('button').forEach(x => x.disabled = true);
  try {
    const v = await api('/connectors/approve/' + id, { method: 'POST', body: { decision: dec } }); APPR.set(id, v); renderAll();
    if (dec === 'deny') return;
    const t = $('#t'), keep = [t.value, chat.files, chat.images]; // ผลกลับไปให้ AI ทำต่อ (แบบเดียวกับผลรัน Python)
    t.value = `${APPR_RES}\n${v.server} · ${v.tool}\n${cutTail(String(v.result || ''))}`; chat.files = []; chat.images = []; chat.pyAuto = true;
    const p = send(); [t.value, chat.files, chat.images] = keep; drawThumbs(); await p;
  } catch (x) { toast(x.message, 'bad'); APPR.delete(id); renderAll(); }
});
// ---------- ความจำข้ามแชตใต้คำตอบ (Chat และ Code): จำแล้ว ลืมแล้ว หรือเสนอให้จำ · สถานะล่าสุดและปุ่มอยู่ใน memory.js ----------
const MEM_MARK = /\[\[mem:(\d+)\|([^\]\n]{1,300})\]\]/g, MEM_DEL = /\[\[memdel:(\d+)\]\]/g;
const MEM_LOOK = { saved: ['จำแล้ว: ', 'Remembered: ', 'undo', 'ยกเลิก', 'Undo'], old: ['แก้ภายหลังแล้ว: ', 'Changed later: '], off: ['ไม่ได้จำแล้ว: ', 'No longer remembered: '], back: ['ย้อนเป็น: ', 'Back to: '], gone: ['ลืมแล้ว: ', 'Forgotten: ', 'back', 'เอากลับ', 'Bring back'], ask: ['ให้จำเรื่องนี้ไหม: ', 'Remember this? ', 'save', 'จำไว้', 'Remember'] };
function memBody(look, t) {
  const [th, en, act, bth, ben] = MEM_LOOK[look];
  return `${ic('bulb', 'sm')}<button type="button" class="mem-t" data-notr><span>${t ? L4(th, en) + esc(t) : L4('ลบเรื่องนี้ออกจากความจำแล้ว', 'Removed from memory')}</span></button>${act && t ? `<button type="button" class="mem-do" data-mdo="${act}">${L4(bth, ben)}</button>` : ''}`;
}
const memNote = (mn, id, t, kind) => `<div class="mem-note" data-mn="${mn}" data-look="${mn}" data-id="${id}" data-now="${id}" data-t="${esc(t)}" data-kind="${esc(kind || '')}">${memBody(mn, t)}</div>`;
function memNotes(m) {
  const c = String(m.content || ''); if (!/\[\[mem|```remember/.test(c)) return '';
  const l = [...[...c.matchAll(MEM_MARK)].map(([, id, t]) => memNote('saved', id, t)), ...[...c.matchAll(MEM_DEL)].map(([, id]) => { const f = m.forgot?.find(x => x.id === +id); return memNote('gone', id, f?.text || '', f?.kind); }),
    ...[...c.matchAll(MEM_ASK)].map(([, id, t]) => memNote('ask', id, t.replace(/\s+/g, ' ').trim().slice(0, 300)))];
  return l.length ? `<div class="mem-notes" aria-live="polite">${l.join('')}</div>` : '';
}
/** ระหว่าง AI พิมพ์: โน้ตขึ้นใต้ข้อความทันทีที่จำ */
function memLive(el, m) {
  const h = memNotes(m), n = h.split('data-mn=').length - 1; if (!n || +el.dataset.mem === n) return; el.dataset.mem = n;
  el.querySelector(':scope > .mem-notes')?.remove(); (el.querySelector(':scope > .bgw-chips') || el.querySelector(':scope > .b')).insertAdjacentHTML('afterend', h); memCheck();
}
const memCheck = () => { if (document.querySelector('.mem-note')) memJs().then(M => M.paint()).catch(() => {}); };
document.addEventListener('click', e => { const b = e.target.closest?.('.mem-note button'); if (b) memJs().then(M => b.dataset.mdo ? M.act(b) : M.open()).catch(x => toast(x.message, 'bad')); });
// ---------- เครื่องมือที่ AI เพิ่งสร้าง (mytools.js): การ์ดให้ลูกค้าดูและกดเปิดใช้ · คำตอบเดียวแก้หลายรอบ = การ์ดเดียวของรอบล่าสุด ----------
const TOOL_MARK = /\[\[tool:(\d+)\|(\d+)\|([^\]\n]{0,120})\]\]/g;
function toolNew(content) {
  const l = new Map([...String(content || '').matchAll(TOOL_MARK)].map(([, id, v, t]) => [id, [v, t]])); if (!l.size) return '';
  return `<div class="myts" aria-live="polite">${[...l].map(([id, [v, t]]) => `<section class="myt" data-myt="${id}" data-v="${v}" data-t="${esc(t)}">${window.MYT?.cardHTML(id, v, t) || `<div class="myt-h"><i>${ic('wrench', 'sm')}</i><div><b data-notr>${esc(t)}</b><p>${L4('กำลังโหลด…', 'Loading…')}</p></div></div>`}</section>`).join('')}</div>`;
}
const toolCheck = () => { if (document.querySelector('.myt[data-myt]')) toolsJs().then(M => M.paint()).catch(() => {}); };
const ART_RE = /\[\[art:(\d+)\|(\d+)\|([^\]\n]{0,120})\]\]/g;
// ---------- Artifact: เปิดในแผงข้าง (คอม) / เต็มจอ (มือถือ) · เวอร์ชัน · แชร์ลิงก์ ----------
async function openArtifact(id, v, self) { // self = AI ทำเสร็จแล้วเปิดเอง ลูกค้าไม่ได้กด
  const cv = $('#canvas'); if (!cv) return;
  let a; try { a = await api('/artifacts/' + id + (v ? '?v=' + v : '')); } catch (x) { return toast(x.message, 'bad'); }
  chat.art = a; chat.artV = v || a.ver; chat.cvCode = a.html;
  cv.hidden = false; cv.classList.add('is-art'); cv.classList.remove('is-file'); if ($('#cv-s')) $('#cv-s').hidden = true; chat.uf = null; window.WP?.out('art', self);
  chat.cvOff?.(); chat.cvOff = null;
  $('#cv-t').textContent = a.title;
  $('#cv-v').innerHTML = a.versions.map(x => `<option value="${x.ver}" ${x.ver === chat.artV ? 'selected' : ''}>v${x.ver}</option>`).join(''); $('#cv-v').hidden = a.versions.length < 2;
  $('#cv-sh').hidden = false; $('#cv-sh').classList.toggle('on', !!a.share_token);
  app.querySelectorAll('[data-cv]').forEach(x => x.classList.toggle('on', x.dataset.cv === 'prev'));
  $('#cv-f').hidden = false; $('#cv-c').hidden = true; $('#cv-c code').innerHTML = hlCode(a.html, 'html'); $('#cv-stage').hidden = false; $('#cv-dev').hidden = false; $('#cv-cp').hidden = true; devWatch(); artMark();
  chat.cvSeq = (chat.cvSeq || 0) + 1; if (window.DEMO) { $('#cv-f').src = 'about:blank'; $('#cv-f').srcdoc = a.html; return; }
  await kdShow(() => { if (chat.art === a) chat.cvOff = frameShow($('#cv-f'), a.html, { src: '/api/artifacts/frame' }); });
}
function artShare() {
  const a = chat.art; if (!a) return;
  const link = a.share_token ? location.origin + '/a/' + a.share_token : '';
  sheet('แชร์ Artifact', `<div class="sheet-form">
    <p class="sheet-msg">${a.share_token ? 'ทุกคนที่มีลิงก์นี้เปิดดูได้ (ไม่ต้องล็อกอิน)' : 'ตอนนี้เป็นส่วนตัว เห็นแค่คุณ'}</p>
    ${link ? `<div class="row"><input id="ashl" readonly value="${esc(link)}"><button type="button" class="btn out sm" id="ashc">คัดลอก</button></div>` : ''}
    <label class="sw-row"><span class="sw"><input type="checkbox" id="ashg" ${a.gallery ? 'checked' : ''}><span></span></span> แสดงในแกลเลอรีสาธารณะ (/gallery)</label>
    <label>เวอร์ชันที่แชร์<select id="ashv"><option value="">ล่าสุดเสมอ</option>${a.versions.map(x => `<option value="${x.ver}" ${a.share_ver === x.ver ? 'selected' : ''}>ล็อกไว้ที่ v${x.ver}</option>`).join('')}</select></label>
    <button type="button" class="btn blue" id="asho">${a.share_token ? 'บันทึก' : 'เปิดลิงก์แชร์'}</button>
    ${a.share_token ? '<button type="button" class="btn out" id="ashx">ปิดการแชร์</button>' : ''}
    <button type="button" class="btn out" id="ashw">${ic('rocket', 'sm')} เผยแพร่เป็นเว็บจริง (ชื่อเว็บของคุณเอง)</button>
    <small class="muted">หน้าที่แชร์รันแยกจากบัญชีของคุณ และไม่ขึ้นใน Google</small></div>`, (d, close) => {
    const go = async on => { try { const r = await api(`/artifacts/${a.id}/share`, { method: 'POST', body: { on, ver: +d.querySelector('#ashv').value || null, gallery: d.querySelector('#ashg').checked } }); a.gallery = !!r.gallery; a.share_token = r.share_token; a.share_ver = r.share_ver ?? null; $('#cv-sh').classList.toggle('on', !!a.share_token); close(); if (on) { copy(location.origin + '/a/' + r.share_token); toast('คัดลอกลิงก์แล้ว', 'ok'); } else toast('ปิดการแชร์แล้ว ลิงก์เดิมใช้ไม่ได้'); } catch (x) { toast(x.message, 'bad'); } };
    d.querySelector('#asho').onclick = () => go(true);
    const x = d.querySelector('#ashx'); if (x) x.onclick = () => go(false);
    const c = d.querySelector('#ashc'); if (c) c.onclick = e => copy(link, e.target);
    d.querySelector('#ashw').onclick = () => { close(); sitePublish({ src: 'artifact', src_id: a.id, title: a.title }); };
  });
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-art]:not(.v-art)'); if (b) openArtifact(+b.dataset.art); }); // .v-art = การ์ดในคลัง (v1pages.js) เปิดเองอยู่แล้ว
// ---------- ไฟล์ในบัญชี (แบบ Kyber Harness): Excel/Word ที่ AI สร้างหรือแก้ เปิดข้างแชตและอัปเดตสดทุกครั้งที่ AI แก้ [[uf:id|ver|ชื่อ]] ----------
ICONS.sheet ||= '';
const UF_RE = /\[\[uf:(\d+)\|(\d+)\|([^\]\n]{0,120})\]\]/g;
// ไฟล์ที่เครื่องมือทำเสร็จแล้ว (แบบฟอร์มที่กรอก ใบเสนอราคา รูปสินค้า) [[gf:id|ชื่อ|ภาพตัวอย่าง]] · ทำชื่อเดิมซ้ำในคำตอบเดียว = เอาฉบับล่าสุด
// ติวสอบ: การ์ดถามทีละข้อ (quiz.js) · โหลดเฉพาะแชตที่มี
const QZ_RE = /\[\[qz:([0-9a-f]{16})\|([^|\]\n]{0,80})\|(\d+)\]\]/g, qzCards = content => [...String(content || '').matchAll(QZ_RE)].map(([, id, name, n]) => `<div class="qz" data-qz="${id}"><header><b>${esc(name)}</b><small>${L4(`${n} ข้อ`, `${n} questions`)}</small></header></div>`).join('');
let qzJs = null; const qzCheck = () => { if (document.querySelector('.qz[data-qz]:not([data-on])')) (window.QZ ? Promise.resolve() : (qzJs ||= loadJs('/quiz.js').catch(x => { qzJs = null; throw x; }))).then(() => window.QZ.paint()).catch(() => {}); };
const GF_RE = /\[\[gf:([0-9a-f]{16})\|([^|\]\n]{1,120})\|([^\]\n]*)\]\]/g, GF_T = { pdf: 'PDF', docx: 'Word', xlsx: 'Excel', pptx: 'PowerPoint', zip: 'ZIP', png: 'PNG', jpg: 'JPG' };
const gfCards = content => { const seen = new Map(); for (const [, id, name, pic] of String(content || '').matchAll(GF_RE)) { seen.delete(name); seen.set(name, { id, name, pic: /^\/api\/img\/[\w/.-]+$/.test(pic) ? pic : '' }); }
  return [...seen.values()].map(f => `<div class="gf-card">${f.pic ? `<a class="gf-pic" href="${esc(f.pic)}" target="_blank" rel="noopener" aria-label="${L4('ดูภาพใหญ่', 'See it larger')}"><img src="${esc(f.pic)}" alt="" loading="lazy"></a>` : ''}<div class="gf-row"><i class="ak-ic">${ic(/\.(png|jpe?g|webp)$/i.test(f.name) ? 'image' : /\.zip$/i.test(f.name) ? 'folder' : 'filetext')}</i><span><b data-notr>${esc(f.name)}</b><small>${GF_T[ufType(f.name)] || L4('ไฟล์', 'File')} · ${L4('ทำเสร็จแล้ว', 'Ready')}</small></span><button type="button" class="gf-dl" data-ref="${f.id}" data-name="${esc(f.name)}">${ic('download', 'sm')}${L4('ดาวน์โหลด', 'Download')}</button></div></div>`).join(''); };
document.addEventListener('error', e => { if (e.target.matches?.('.gf-pic img')) e.target.parentElement.remove(); }, true); // ภาพตัวอย่างหมดอายุก่อนไฟล์
const ufKind = n => /\.(xlsx|xlsm|xls|ods|csv)$/i.test(n) ? 'sheet' : 'doc';
const ufType = n => (/\.(\w+)$/.exec(n)?.[1] || '').toLowerCase(), ufLabel = n => ({ xlsx: 'Excel', xls: 'Excel', csv: 'Excel', pptx: 'PowerPoint', pdf: 'PDF' })[ufType(n)] || 'Word';
const ufIcon = n => ufKind(n) === 'sheet' ? 'sheet' : ufType(n) === 'pptx' ? 'layers' : 'filetext';
async function ufDownload(f) { const x = ufType(f.name); return f.kind === 'sheet' ? bookXlsx(f.data, f.name) : x === 'pptx' ? mdPptx(f.data.md || '', f.name) : x === 'pdf' ? mdPdf(f.data.md || '', f.name) : mdDocx(f.data.md || '', f.name); }
const ufCards = content => { const seen = new Map(); for (const m of String(content || '').matchAll(UF_RE)) seen.set(m[1], { id: +m[1], v: +m[2], t: m[3] }); // ไฟล์เดียวแก้หลายรอบ: การ์ดเดียว (เวอร์ชันล่าสุด)
  return [...seen.values()].map(f => `<button type="button" class="art-card uf-card" data-uf="${f.id}" data-k="${ufLabel(f.t)}"><i class="ak-ic">${ic(ufIcon(f.t))}</i><span><b data-notr>${esc(f.t)}</b><small>${ufLabel(f.t)} · v${f.v}</small></span>${ic('right', 'sm')}</button>`).join(''); };
document.addEventListener('click', e => { const b = e.target.closest?.('[data-uf]'); if (b) ufOpen(+b.dataset.uf); });
// ตอน AI กำลังตอบ: เจอเวอร์ชันใหม่ของไฟล์ → เปิด/รีเฟรชแผงข้างแชตทันที
function ufLive(content) {
  const all = [...String(content || '').matchAll(UF_RE)], last = all.at(-1); if (!last) return;
  const key = last[1] + ':' + last[2]; if (chat.ufSeen === key) return; chat.ufSeen = key;
  if (window.WP?.may('uf:' + last[1]) !== false) ufOpen(+last[1], 0, true); // ลูกค้าดูแท็บอื่นอยู่ หรือปิดแผงไว้: ขึ้นจุดบอกแทน
}
// คิดสูตรด้วยชุดเดียวกับตัวตรวจไฟล์บนเซิร์ฟเวอร์ (/sheetcalc.js ไม่ใช้ Function/eval: CSP บังคับ และสูตรมาจากไฟล์ที่ใครก็ทำได้) · สูตรที่คิดไม่ได้และช่องที่พึ่งมัน = แสดงตัวสูตร ไม่เดาตัวเลข
let shCalc = null, shCalcP = null; const sheetCalc = () => shCalc ? Promise.resolve(shCalc) : (shCalcP ||= import('/sheetcalc.js').then(m => shCalc = m, () => { shCalcP = null; return null; }));
function ufEval(book, sh) {
  const K = shCalc?.calcBook(book); return (c, r) => { const raw = sh.rows[r]?.[c] ?? ''; if (typeof raw !== 'string' || raw[0] !== '=' || !K) return raw;
    const v = K.value(sh, r, c), x = Array.isArray(v) ? v.flat(9)[0] ?? '' : v; return shCalc.isE(x) ? x.e === shCalc.UNKNOWN ? raw : x.e : typeof x === 'number' && !isFinite(x) ? raw : x; };
}
const ufDay = f => { const x = String(f || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); return /[dy]/i.test(x) && !/[0#]/.test(x); }; // คอลัมน์วันที่: แก้ในช่องเป็น 31/12/2026 หรือ 31/12/2569 ได้
const ufFmt = (v, f) => { if (typeof v !== 'number' || !isFinite(v)) return v;
  const bud = /\[\$-[0-9A-F]?07[0-9A-F]{4}\]|bb/i.test(f || ''); f = f && f.split(';')[0].replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); // ส่วนแรกของรูปแบบ ไม่รวมข้อความในเครื่องหมายคำพูดและชื่อสี
  if (f && /[dyhb]/i.test(f) && !/[0#]/.test(f) && shCalc) { const m = Math.round((v % 1) * 1440), t = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, d = shCalc.dateText(v); return !/[dyb]/i.test(f) ? t : (bud ? d.replace(/\d{4}$/, y => +y + 543) : d) + (/h/i.test(f) ? ' ' + t : ''); }
  if (f && !/[0#]/.test(f)) f = ''; if (f && /^0{2,}$/.test(f)) return v.toFixed(0).padStart(f.length, '0');
  if (f && /%/.test(f)) return (v * 100).toFixed((f.split('.')[1] || '').replace(/[^0]/g, '').length) + '%';
  const d = f ? (f.split('.')[1] || '').replace(/[^0]/g, '').length : Number.isInteger(v) ? 0 : 2;
  return f && !/,/.test(f) ? v.toFixed(d) : v.toLocaleString(LOC, { minimumFractionDigits: f ? d : 0, maximumFractionDigits: d }); };
const colL = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
// คำตอบในแชต → เอกสารในบัญชี เปิดเป็นหน้ากระดาษ (Kyber Canvas)
async function toCanvas(m) {
  const body = String(m?.content || '').replace(/\[\[[a-z]+:[^\]\n]*\]\]/g, '').replace(/\u2063/g, '').trim(); if (!body) return;
  const title = (/^#{1,3}\s+(.+)$/m.exec(body)?.[1] || body.split('\n')[0]).replace(/[*_`#\\/:?"<>|]/g, '').trim().slice(0, 60) || 'เอกสาร';
  try { const r = await api('/files', { method: 'POST', body: { name: title + '.docx', kind: 'doc', data: { md: body }, chat_id: chat.id || null } }); await ufOpen(r.id); }
  catch (x) { toast(x.message, 'bad'); }
}
async function ufOpen(id, v, live) {
  const cv = $('#canvas'); if (!cv) return;
  if (live && !cv.hidden && chat.uf && chat.uf.id !== id && !cv.classList.contains('is-file')) { /* แผงกำลังแสดงอย่างอื่น: สลับมาไฟล์ที่ AI แก้ */ }
  const nav = ++ufNav; await ufFlush();
  let f; try { f = await api('/files/' + id + (v ? '?v=' + v : '')); } catch (x) { return live ? null : toast(x.message, 'bad'); }
  if (nav !== ufNav) return; // กดเปิดไฟล์อื่นไปแล้วระหว่างรอ
  chat.uf = f; chat.art = null; window.KD?.close(); chat.ufSheet = Math.min(chat.ufSheet && chat.uf?.id === id ? chat.ufSheet : 0, (f.data.sheets?.length || 1) - 1);
  cv.hidden = false; cv.classList.remove('is-art'); cv.classList.add('is-file'); window.WP?.out('uf', live);
  $('#cv-t').textContent = f.name;
  $('#cv-v').innerHTML = f.versions.map(x => `<option value="${x.ver}" ${x.ver === f.shown ? 'selected' : ''}>v${x.ver}${x.note ? ' · ' + esc(x.note.slice(0, 40)) : ''}</option>`).join(''); $('#cv-v').hidden = f.versions.length < 2;
  $('#cv-sh').hidden = true; $('#cv-f').hidden = true; $('#cv-c').hidden = true; $('#cv-stage').hidden = true; // กรอบพรีวิวอุปกรณ์เป็นของ Artifact: ไฟล์อยู่นอกกรอบ ไม่งั้นกว้างตามขนาดอุปกรณ์
  let box = $('#cv-s'); if (!box) { box = Object.assign(document.createElement('div'), { id: 'cv-s', className: 'cv-s' }); $('#cv-stage').after(box); }
  if (f.kind === 'doc') await loadCanvas(); else await sheetCalc();
  if (chat.uf !== f) return;
  box.hidden = false; drawFile(box, live);
}
function drawFile(box, live) {
  const f = chat.uf, old = f.shown !== f.ver;
  const bar = `<div class="uf-bar">${old ? `<span class="muted">${L4(`กำลังดู v${f.shown} (เก่า)`, `Viewing v${f.shown} (old)`)}</span><button type="button" class="btn blue sm" data-ufrest>${ic('undo', 'sm')} ${L4('ย้อนกลับไปใช้เวอร์ชันนี้', 'Go back to this version')}</button>` : `<span class="muted">${live ? '<b class="uf-live">AI เพิ่งแก้</b> · ' : ''}v${f.ver} · ${f.kind === 'sheet' ? L4('ดับเบิลคลิกที่ช่องเพื่อแก้', 'double-click a cell to edit') : L4('กดแก้ไขเพื่อเขียนเอง', 'press Edit to write yourself')}</span>`}<span class="sp"></span>${f.kind === 'doc' && !old ? `<button type="button" class="btn out sm" data-ufedit>${ic('pen', 'sm')} แก้ไข</button>` : ''}<button type="button" class="btn out sm" data-ufdl>${ic('download', 'sm')} ${ufLabel(f.name)}</button></div>`;
  if (f.kind === 'doc' && ufType(f.name) !== 'pptx' && typeof cvDoc === 'function') return cvDoc(box, live);
  if (f.kind === 'doc') { box.innerHTML = bar + (ufType(f.name) === 'pptx' ? '<div class="uf-slides"></div>' : `<div class="uf-doc b" data-notr>${md(f.data.md || '')}</div>`); const el = box.querySelector('.uf-slides'); if (el) slidesJs().then(S => S.view(el, f.data.md || '')).catch(x => { el.innerHTML = `<p class="muted">${esc(x.message)}</p>`; }); else renderRich(box); return; }
  const sh = f.data.sheets[chat.ufSheet] || f.data.sheets[0], V = ufEval(f.data, sh), w = Math.max(1, ...sh.rows.map(r => r.length)), fmt = sh.fmt || {};
  const tabs = f.data.sheets.length > 1 ? `<div class="uf-tabs" data-notr>${f.data.sheets.map((s, k) => `<button type="button" data-ufsh="${k}" class="${k === chat.ufSheet ? 'on' : ''}">${esc(s.name)}</button>`).join('')}</div>` : '';
  const n = Math.min(sh.rows.length, 2000);
  const M = sh.marks || {}, mk = Object.keys(M).filter(a => /^[A-Z]{1,3}\d+$/.test(a) && +a.replace(/\D/g, '') <= n), errs = mk.filter(a => M[a].l === 'e').length;
  let h = (mk.length ? `<div class="uf-mk"><p><b>${[errs && L4(`ผิด ${errs} จุด`, `${errs} wrong`), mk.length > errs && L4(`ควรดู ${mk.length - errs} จุด`, `${mk.length - errs} to look at`)].filter(Boolean).join(' · ')}</b><span id="ufmkt" aria-live="polite">${L4('แตะช่องเพื่อดูว่าผิดตรงไหน', 'Tap a cell to see why')}</span></p><div class="uf-mkl">${mk.slice(0, 200).map(a => `<button type="button" data-ufmk="${a}" class="${M[a].l === 'e' ? 'e' : 'w'}">${a}</button>`).join('')}</div></div>` : '') + `<div class="uf-grid"><table><thead><tr><th></th>${Array.from({ length: w }, (_, c) => `<th style="${sh.widths?.[c] ? `min-width:${sh.widths[c] * 7}px` : ''}">${colL(c)}</th>`).join('')}</tr></thead><tbody data-notr>`; // data-notr: ข้อมูลในไฟล์เป็นของลูกค้า หน้าอังกฤษห้ามแปล
  for (let r = 0; r < n; r++) {
    h += `<tr class="${r === 0 && sh.header !== false ? 'hd' : ''}"><th>${r + 1}</th>`;
    for (let c = 0; c < w; c++) { const raw = sh.rows[r]?.[c] ?? '', isF = typeof raw === 'string' && raw[0] === '=', out = isF ? V(c, r) : raw, shown = ufFmt(out, isF && !fmt[colL(c)] && shCalc?.isDateF(raw) ? 'dd/mm/yyyy' : fmt[colL(c)]);
      const mark = M[colL(c) + (r + 1)], tn = r && Object.hasOwn(sh.tint || {}, out) ? sh.tint[out] : '';
      h += `<td data-r="${r}" data-c="${c}" class="${typeof out === 'number' ? 'num' : ''}${isF ? ' fx' : ''}${mark ? ` mk-${mark.l === 'e' ? 'e' : 'w'}` : ''}" ${tn && /^[0-9A-F]{6}$/.test(tn) ? ` style="background:#${tn};color:#24251f;text-align:center"` : ''} title="${[mark && esc(mark.t), isF && esc(raw)].filter(Boolean).join(' · ')}">${esc(String(shown))}</td>`; }
    h += '</tr>';
  }
  box.innerHTML = bar + tabs + h + `</tbody></table>${sh.rows.length > n ? `<p class="muted">${L4(`แสดง ${n} จาก ${sh.rows.length} แถว · ดาวน์โหลดเพื่อดูทั้งหมด`, `Showing ${n} of ${sh.rows.length} rows · download to see them all`)}</p>` : ''}</div>`;
}
// บันทึกที่ลูกค้าแก้เอง (รวมหลายช่องเป็นเวอร์ชันเดียว)
// จำไฟล์ที่แก้ไว้ตั้งแต่ตอนแก้ (ไม่ใช่ไฟล์ที่เปิดอยู่ตอนบันทึก) · เปิดเวอร์ชันอื่นระหว่างรอ = บันทึกก่อน
let ufT, ufJob = null, ufBusy = null, ufNav = 0; const ufSave = () => { clearTimeout(ufT); ufJob = { f: chat.uf, note: chat.ufNote || ufJob?.note || undefined }; chat.ufNote = null; ufT = setTimeout(ufFlush, 700); };
const ufFlush = () => ufBusy = Promise.resolve(ufBusy).then(ufPut); // บันทึกทีละครั้งตามลำดับ · เปิดไฟล์อื่นรอจนบันทึกเสร็จ
async function ufPut() { if (!ufJob) return; clearTimeout(ufT); const { f, note } = ufJob; ufJob = null; try { const r = await api('/files/' + f.id, { method: 'PUT', body: { data: f.data, note } }); f.ver = f.shown = r.ver; f.versions.unshift({ ver: r.ver, note: note || 'แก้โดยคุณ' }); if (chat.uf !== f) return; chat.ufSeen = f.id + ':' + r.ver; $('#cv-v').innerHTML = f.versions.map(x => `<option value="${x.ver}" ${x.ver === f.shown ? 'selected' : ''}>v${x.ver}${x.note ? ' · ' + esc(x.note.slice(0, 40)) : ''}</option>`).join(''); $('#cv-v').hidden = false; if (!document.querySelector('.uf-in,.cvb-ta,.cv-diff,.cvb.busy')) drawFile($('#cv-s')); } catch (x) { toast(x.message, 'bad'); } }
document.addEventListener('dblclick', e => {
  const td = e.target.closest?.('#cv-s td[data-r]'); if (!td || chat.uf?.shown !== chat.uf?.ver) return;
  const sh = chat.uf.data.sheets[chat.ufSheet], r = +td.dataset.r, c = +td.dataset.c, raw = sh.rows[r]?.[c] ?? '';
  const day = ufDay(sh.fmt?.[colL(c)]) && shCalc, inp = Object.assign(document.createElement('input'), { value: day && typeof raw === 'number' ? shCalc.dateText(raw) : String(raw), className: 'uf-in' }); td.textContent = ''; td.append(inp); inp.focus(); inp.select();
  const done = keep => { if (!inp.isConnected) return; if (keep) { const v = inp.value.trim(), date = day && r && isNaN(v) ? shCalc.dateOf(v) : null, val = date != null ? (typeof raw === 'number' && Math.floor(raw) === date ? raw : date) : v !== '' && !/^0\d/.test(v) && !isNaN(v) ? +v : inp.value; while (sh.rows.length <= r) sh.rows.push([]); while (sh.rows[r].length < c) sh.rows[r].push(''); if (sh.rows[r][c] !== val) { sh.rows[r][c] = val; if (sh.marks) delete sh.marks[colL(c) + (r + 1)]; ufSave(); } } drawFile($('#cv-s')); };
  inp.onkeydown = k => { if (k.key === 'Enter') done(true); if (k.key === 'Escape') done(false); }; inp.onblur = () => done(true);
});
// ช่องที่ check_sheet ทำเครื่องหมายไว้: แตะช่องหรือแตะชื่อช่องในแถบ = เลื่อนไปที่ช่องและบอกว่าผิดตรงไหน
document.addEventListener('click', e => {
  const b = e.target.closest?.('#cv-s [data-ufmk], #cv-s td[class*="mk-"]'), sh = b && chat.uf?.data.sheets?.[chat.ufSheet || 0]; if (!sh?.marks) return;
  const a = b.dataset.ufmk || colL(+b.dataset.c) + (+b.dataset.r + 1), m = sh.marks[a], box = $('#cv-s'), col = [...a.replace(/\d/g, '')].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1, td = box.querySelector(`td[data-r="${a.replace(/\D/g, '') - 1}"][data-c="${col}"]`); if (!m) return;
  $('#ufmkt').textContent = `${a}: ${m.t}`; box.querySelectorAll('.mk-on').forEach(x => x.classList.remove('mk-on')); td?.classList.add('mk-on'); if (b.dataset.ufmk) { b.classList.add('mk-on'); td?.scrollIntoView({ block: 'center', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
});
document.addEventListener('click', async e => {
  if (!e.target.closest?.('#cv-s')) return;
  const t = e.target.closest('[data-ufsh],[data-ufdl],[data-ufrest],[data-ufedit]'); if (!t) return; const f = chat.uf;
  if (t.dataset.ufsh != null) { chat.ufSheet = +t.dataset.ufsh; return drawFile($('#cv-s')); }
  if (t.hasAttribute('data-ufdl')) { t.disabled = true; try { await ufDownload(f); } catch (x) { toast('สร้างไฟล์ไม่สำเร็จ: ' + x.message, 'bad'); } t.disabled = false; return; }
  if (t.hasAttribute('data-ufrest')) { try { await api('/files/' + f.id + '/restore', { method: 'POST', body: { ver: f.shown } }); toast('ย้อนกลับแล้ว (บันทึกเป็นเวอร์ชันใหม่)', 'ok'); ufOpen(f.id); } catch (x) { toast(x.message, 'bad'); } return; }
  if (t.hasAttribute('data-ufedit')) { const box = $('#cv-s'); box.innerHTML = `<div class="uf-bar"><span class="muted">แก้เป็น Markdown (# หัวข้อ, - รายการ, | ตาราง |)</span><span class="sp"></span><button type="button" class="btn out sm" id="ufx">ยกเลิก</button><button type="button" class="btn blue sm" id="ufok">บันทึก</button></div><textarea class="uf-ta" id="ufta"></textarea>`;
    box.querySelector('#ufta').value = f.data.md || ''; box.querySelector('#ufx').onclick = () => drawFile(box);
    box.querySelector('#ufok').onclick = () => { f.data.md = box.querySelector('#ufta').value; clearTimeout(ufT); ufSave(); drawFile(box); }; }
});
// ดาวน์โหลด Excel จริง: สูตรทำงาน · หัวตารางตัวหนามีสีพื้น · ความกว้างคอลัมน์ · รูปแบบตัวเลข · ตัวกรอง
// ช่องสูตรพร้อมผลลัพธ์: ตัวดูไฟล์บนมือถือและใน LINE ไม่คิดสูตรเอง ถ้าไม่มีผลลัพธ์ติดไปช่องยอดรวมจะว่าง (Excel คิดใหม่เองตอนเปิด)
const fCell = (f, v) => ({ f: f.slice(1), ...(v === f || v == null ? { t: 'n' } : typeof v === 'number' ? { t: 'n', v } : typeof v === 'boolean' ? { t: 'b', v } : /^#[A-Z/0!?]+$/.test(v) ? { t: 'n' } : { t: 's', v: String(v) }) });
async function bookXlsx(book, name) {
  await Promise.all([lib('xlsxStyle'), sheetCalc()]); const X = window.XLSX, wb = X.utils.book_new();
  for (const sh of book.sheets) {
    const ws = {}, V = ufEval(book, sh), w = Math.max(1, ...sh.rows.map(r => r.length)), fmt = sh.fmt || {}, line = { style: 'thin', color: { rgb: 'D0D7E2' } };
    sh.rows.forEach((row, r) => row.forEach((v, c) => {
      const mark = sh.marks?.[colL(c) + (r + 1)]; if ((v === '' || v == null) && !mark) return; const isF = typeof v === 'string' && v[0] === '=' && v.length > 1, a = X.utils.encode_cell({ r, c }), z = (fmt[colL(c)] || (isF && shCalc?.isDateF(v) ? 'dd/mm/yyyy' : '')).replace(/^(0{2,})$/, '$1;-$1'), hd = r === 0 && sh.header !== false;
      const cell = isF ? fCell(v, V(c, r)) : typeof v === 'number' ? { t: 'n', v } : typeof v === 'boolean' ? { t: 'b', v } : { t: 's', v: String(v ?? '') };
      if (z && !hd) cell.z = z;
      cell.s = hd ? { font: { bold: true, color: { rgb: '1F2937' } }, fill: { fgColor: { rgb: 'E8EEF7' } }, border: { bottom: { style: 'medium', color: { rgb: '9AA8BD' } } }, alignment: { vertical: 'center', wrapText: true } }
        : { border: { bottom: line }, ...(z ? { numFmt: z } : {}), alignment: { vertical: 'top' } };
      if (!hd && Object.hasOwn(sh.tint || {}, v)) { cell.s.fill = { fgColor: { rgb: sh.tint[v] } }; cell.s.alignment = { vertical: 'center', horizontal: 'center' }; }
      if (mark) { cell.s.fill = { fgColor: { rgb: mark.l === 'e' ? 'FFC7CE' : 'FFEB9C' } }; cell.c = [{ a: 'Kyber', t: mark.t }]; cell.c.hidden = true; }
      ws[a] = cell;
    }));
    ws['!ref'] = X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, sh.rows.length - 1), c: w - 1 } });
    ws['!cols'] = Array.from({ length: w }, (_, c) => ({ wch: sh.widths?.[c] || Math.min(50, Math.max(8, ...sh.rows.slice(0, 300).map(r => [...String(r[c] ?? '')].length + 2))) }));
    if (sh.header !== false && sh.rows.length > 1) ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: sh.rows.length - 1, c: w - 1 } }) };
    X.utils.book_append_sheet(wb, ws, sh.name);
  }
  X.writeFile(wb, name.replace(/\.(xls|xlsm|ods|csv)$/i, '') .replace(/(\.xlsx)?$/i, '.xlsx'));
}
// ไฟล์ Excel ที่แนบ → ข้อมูลตาราง (เก็บสูตร + ความกว้างคอลัมน์)
// รูปแบบตัวเลขของแต่ละคอลัมน์ (วันที่ เงิน เปอร์เซ็นต์): ไม่เก็บ = วันที่กลายเป็นเลข 46204 ทั้งในหน้าดูไฟล์และในไฟล์ที่ดาวน์โหลด
// sheetStubs: สูตรที่ยังไม่มีผลลัพธ์ (ไฟล์จาก Python ที่ยังไม่เคยเปิดใน Excel) เป็นช่องว่างในสายตาตัวอ่าน ไม่เปิดไว้สูตรจะหายไปเงียบ ๆ
const wbRead = (b, o) => { const wb = XLSX.read(b, { cellNF: true, sheetStubs: true, dateNF: 'dd/mm/yyyy', ...o }); for (const ws of Object.values(wb.Sheets)) for (const a in ws) { const x = ws[a]; if (x?.t !== 'z') continue; if (x.f) delete x.v; else delete ws[a]; } return wb; }, colFmts = (ws, R) => { const F = {}; for (let c = R.s.c; c <= Math.min(R.e.c, 199); c++) { const n = new Map(); let all = 0; for (let r = R.s.r; r <= Math.min(R.e.r, 2000); r++) { const x = ws[XLSX.utils.encode_cell({ r, c })]; if (!x || x.t !== 'n') continue; all++; const z = !x.z || x.z === 'General' || x.z === '@' ? '' : String(x.z).replace(/^m\/d\/yy(?= |$)/, 'dd/mm/yyyy'); n.set(z, (n.get(z) || 0) + 1); }
  const [z, k] = [...n].sort((a, b) => b[1] - a[1])[0] || []; if (z && k >= all * 0.6 && z.length <= 120) F[colL(c)] = z; } return Object.keys(F).length ? { fmt: F } : {}; };
const wbBook = wb => ({ sheets: wb.SheetNames.slice(0, 30).map(n => { const ws = wb.Sheets[n], rows = []; let f = {}; if (ws['!ref']) { const R = XLSX.utils.decode_range(ws['!ref']); f = colFmts(ws, R);
  for (let r = 0; r <= Math.min(R.e.r, 20000); r++) { const row = []; for (let c = 0; c <= Math.min(R.e.c, 199); c++) { // เริ่มที่ A1 เสมอ: ตารางที่เริ่มตรง B3 ต้องอยู่ที่ B3 ไม่งั้นสูตรชี้ผิดช่อง
    const x = ws[XLSX.utils.encode_cell({ r, c })]; row.push(!x ? '' : x.f ? '=' + x.f : x.v instanceof Date ? x.w || x.v.toISOString().slice(0, 10) : x.v ?? ''); } while (row.length && row.at(-1) === '') row.pop(); rows.push(row); } }
  while (rows.length && !rows.at(-1).length) rows.pop(); return { name: n, rows, ...f, widths: (ws['!cols'] || []).map(c => Math.round(c?.wch || 0)) }; }) });
async function ufUpload(name, kind, data) { if (window.DEMO) return null; try { return (await api('/files', { method: 'POST', body: { name, kind, data, chat_id: chat.id || null } })).id; } catch { return null; } }
const ufNote = id => id ? `[ไฟล์นี้บันทึกในบัญชีแล้ว file_id=${id} · ถ้าลูกค้าขอให้แก้ไฟล์นี้ ใช้ edit_account_file กับ file_id นี้ ไม่ต้องสร้างไฟล์ใหม่]\n` : '';
// แถบข้าง: ไฟล์ของฉัน
async function filesSheet() {
  if (UI1) return v1Lib('files');
  const draw = async (d, q = '') => { const L = (await api('/files').catch(() => [])).filter(f => !q || f.name.toLowerCase().includes(q.toLowerCase()));
    d.querySelector('#ufl').innerHTML = L.map(f => `<div class="mem tm row" style="align-items:center"><button type="button" class="linkish" data-ufo="${f.id}" style="flex:1;text-align:left;color:inherit">${ic(ufIcon(f.name), 'sm')} <b>${esc(f.name)}</b><br><small class="muted">v${f.ver} · ${when(f.updated_at)}</small></button>${f.chat_id ? `<a class="btn out sm" href="/chat?id=${f.chat_id}">แชต</a>` : ''}<button type="button" class="icon-btn sm ghost" data-ufdel="${f.id}" aria-label="ลบไฟล์">${ic('trash', 'sm')}</button></div>`).join('') || '<p class="muted">ยังไม่มีไฟล์ · สั่ง AI เช่น "ทำตารางรายรับรายจ่ายเป็น Excel" หรือแนบไฟล์ Excel/Word แล้วสั่งให้แก้</p>'; };
  sheet('ไฟล์ของฉัน', '<div class="sheet-form"><input id="ufq" type="search" placeholder="ค้นหาไฟล์" aria-label="ค้นหาไฟล์"><div id="ufl"><p class="muted">กำลังโหลด...</p></div></div>', (d, close) => {
    draw(d); d.querySelector('#ufq').oninput = e => draw(d, e.target.value);
    d.querySelector('#ufl').onclick = async e => { const o = e.target.closest('[data-ufo]'); if (o) { close(); return ufOpen(+o.dataset.ufo); }
      const x = e.target.closest('[data-ufdel]'); if (x && confirm('ลบไฟล์นี้และทุกเวอร์ชัน?')) { try { await api('/files/' + x.dataset.ufdel, { method: 'DELETE' }); toast('ลบแล้ว', 'ok'); draw(d); } catch (y) { toast(y.message, 'bad'); } } };
  });
}

// สไลด์จาก Markdown: จัดหน้าและวัดใน slides.js (ภาพข้างแชตกับไฟล์ที่ดาวน์โหลดเป็นอันเดียวกัน)
let sldJs = null; const slidesJs = () => window.SLD ? Promise.resolve(window.SLD) : (sldJs ||= loadJs('/slides.js').then(() => window.SLD, x => { sldJs = null; throw x; }));
async function mdPptx(src, name, raw = false) {
  const [S] = await Promise.all([slidesJs(), lib('pptx'), lib('jszip')]), u = await S.file(new window.PptxGenJS(), window.JSZip, await S.plan(src)); if (raw) return u;
  const a = document.createElement('a'), l = a.href = URL.createObjectURL(new Blob([u], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })); a.download = name.replace(/\.(pptx|md)$/i, '') + '.pptx'; a.click(); setTimeout(() => URL.revokeObjectURL(l), 6e4);
}
async function mdPdf(src, name, raw = false) {
  await lib('html2pdf');
  const el = document.createElement('div'); el.className = 'pdf-src';
  el.innerHTML = `<style>.pdf-src{font-family:Tahoma,'Sarabun',sans-serif;font-size:12pt;line-height:1.6;color:#111;padding:8px;background:#fff;width:720px}.pdf-src table{border-collapse:collapse;margin:8px 0;width:100%}.pdf-src td,.pdf-src th{border:1px solid #999;padding:4px 8px}.pdf-src th{background:#e8eef7}.pdf-src h1,.pdf-src h2,.pdf-src h3{color:#1f2937}.pdf-src pre{white-space:pre-wrap}</style>${md(src)}`;
  el.querySelectorAll('.tbl-x,button').forEach(x => x.remove());
  const job = window.html2pdf().set({ margin: 12, filename: name.replace(/\.(pdf|md)$/i, '') + '.pdf', html2canvas: { scale: 2, backgroundColor: '#ffffff' }, jsPDF: { unit: 'mm', format: 'a4' }, pagebreak: { mode: ['css', 'legacy'] } }).from(el);
  return raw ? job.outputPdf('arraybuffer') : job.save();
}

// ---------- โหมดงาน (แบบ Kyber Harness): สั่งงานใหญ่ครั้งเดียว AI วางแผน (checklist) แล้วทำเองจนจบบนเซิร์ฟเวอร์ แม้ปิดหน้าเว็บ · ผลงานอยู่ใน "โฟลเดอร์งาน" ----------
const isTask = () => !!(chat.taskNew && !chat.id) || !!chat.chats?.find(c => c.id === chat.id)?.task || chat.taskId === chat.id && !!chat.id;
const taskTodoHTML = m => m.todos?.length && !m.agent ? `<div class="task-todo"><b>${ic('check', 'sm')} แผนงาน · ${m.todos.filter(x => x.status === 'completed').length}/${m.todos.length}</b>${m.todos.map(x => `<div class="tt ${x.status}">${x.status === 'completed' ? '✓' : x.status === 'in_progress' ? '●' : '○'} ${esc(x.content)}</div>`).join('')}</div>` : '';
async function taskFolder(cid) {
  const L = await api('/files?chat_id=' + cid).catch(() => []);
  sheet('โฟลเดอร์งาน', `<div class="sheet-form">${L.length ? L.map(f => `<div class="mem tm row" style="align-items:center"><button type="button" class="linkish" data-tfo="${f.id}" style="flex:1;text-align:left;color:inherit">${ic(ufIcon(f.name), 'sm')} <b>${esc(f.name)}</b><br><small class="muted">${ufLabel(f.name)} · v${f.ver} · ${when(f.updated_at)}</small></button></div>`).join('') + `<button type="button" class="btn blue" id="tfzip">${ic('download', 'sm')} ดาวน์โหลดทั้งหมด (.zip)</button>` : '<p class="muted">ยังไม่มีไฟล์ · ไฟล์ที่ AI สร้างหรือไฟล์ Excel/Word ที่แนบในงานนี้จะมาอยู่ที่นี่</p>'}</div>`, (d, close) => {
    d.onclick = e => { const o = e.target.closest('[data-tfo]'); if (o) { close(); ufOpen(+o.dataset.tfo); } };
    const z = d.querySelector('#tfzip'); if (z) z.onclick = async () => { z.disabled = true; z.textContent = 'กำลังรวมไฟล์...'; try { await taskZip(L); } catch (x) { toast('รวมไฟล์ไม่สำเร็จ: ' + x.message, 'bad'); } z.disabled = false; z.innerHTML = ic('download', 'sm') + ' ดาวน์โหลดทั้งหมด (.zip)'; };
  });
}
// รวมทุกไฟล์ในงานเป็น zip: แปลงเป็นไฟล์จริงทีละไฟล์ (ดักการดาวน์โหลดแต่ละไฟล์ไว้ใส่ zip แทน)
async function taskZip(list) {
  await lib('jszip'); const zip = new JSZip(), origClick = HTMLAnchorElement.prototype.click, grabbed = [];
  HTMLAnchorElement.prototype.click = function () { if (this.download && this.href.startsWith('blob:')) grabbed.push({ name: this.download, href: this.href }); else origClick.call(this); };
  const xlsxWrite = window.XLSX?.writeFile;
  try {
    for (const f of list) {
      const full = await api('/files/' + f.id);
      if (full.kind === 'sheet') { await lib('xlsxStyle'); const W = window.XLSX.writeFile; window.XLSX.writeFile = (wb, n) => grabbed.push({ name: n, data: window.XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) }); try { await bookXlsx(full.data, full.name); } finally { window.XLSX.writeFile = W; } }
      else if (ufType(full.name) === 'pptx') grabbed.push({ name: full.name.replace(/(\.pptx)?$/i, '.pptx'), data: await mdPptx(full.data.md || '', full.name, true) });
      else if (ufType(full.name) === 'pdf') grabbed.push({ name: full.name.replace(/(\.pdf)?$/i, '.pdf'), data: await mdPdf(full.data.md || '', full.name, true) });
      else await ufDownload(full);
    }
    for (const g of grabbed) zip.file(g.name, g.data || await (await fetch(g.href)).arrayBuffer());
  } finally { HTMLAnchorElement.prototype.click = origClick; if (xlsxWrite && window.XLSX) window.XLSX.writeFile = xlsxWrite; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(await zip.generateAsync({ type: 'blob' })); a.download = 'งาน-' + new Date().toISOString().slice(0, 10) + '.zip'; origClick.call(a);
}

// ---------- สร้างวิดีโอ (คลิปละ 5 วินาที 1080p · จ่ายจากเครดิต · ไม่สำเร็จคืนเงินอัตโนมัติ) ----------
function videoSheet() {
  if (mediaIn()) return enterMedia('video'); if (site?.studio_on === '1') return go('/studio'); // เปิดขายวิดีโอและรูปแล้ว: เลือกโมเดล ความยาว และใช้แพลนได้ในช่องพิมพ์ (หน้าตาเดิม: ไปหน้า /studio)
  let aspect = '16:9', timer = 0, dur = 5, refs = [];
  sheet('สร้างวิดีโอ', `<div class="sheet-form" id="vsf"><p class="muted">กำลังโหลด...</p></div>`, (d, close) => {
    const box = d.querySelector('#vsf'), stop = () => clearTimeout(timer);
    const card = v => `<div class="vid-item">${v.url ? `<video src="${v.url}" controls playsinline preload="metadata" class="${v.aspect === '9:16' ? 'tall' : ''}"></video>` : `<div class="vid-wait ${v.status}">${v.status === 'failed' ? ic('x') + ' สร้างไม่สำเร็จ (คืนเงินแล้ว)' : '<span class="cw-spin"></span> กำลังสร้าง… ประมาณ 1–5 นาที ปิดหน้านี้ได้'}</div>`}
      <small class="muted">${esc(v.prompt.slice(0, 140))} · ${v.duration} วินาที · ${v.aspect} · ฿${v.charged} · ${when(v.created_at)}</small>
      <div class="row">${v.url ? `<a class="btn out sm" href="${v.url}" download="kyber-video-${v.id}.mp4">${ic('download', 'sm')} ดาวน์โหลด</a>` : ''}${v.status === 'done' || v.status === 'failed' ? `<button type="button" class="btn out sm" data-vdel="${v.id}">${ic('trash', 'sm')}</button>` : ''}</div></div>`;
    const draw = async () => {
      if (!box.isConnected) return stop();
      const r = await api('/videos').catch(x => ({ error: x.message }));
      if (r.error) { box.innerHTML = `<p class="muted">${esc(r.error)}</p>`; return; }
      if (!r.enabled) { box.innerHTML = `<p class="muted">ระบบสร้างวิดีโอยังไม่เปิดให้ใช้ ติดต่อแอดมิน</p>${r.why ? `<p class="sheet-msg">${ic('alert', 'sm')} สำหรับแอดมิน: ${esc(r.why)}</p>` : ''}`; return; }
      const keep = box.querySelector('#vprompt')?.value ?? '';
      box.innerHTML = `<p class="sheet-msg">${ic('play', 'sm')} 1080p · ยาวได้ถึง ${r.max_s} วินาที · <b>฿${r.price} ต่อคลิป</b> (ไม่ขึ้นกับความยาว) จ่ายจากเครดิต (คงเหลือ ฿${(+me.balance || 0).toFixed(2)}) · สร้างไม่สำเร็จคืนเงินอัตโนมัติ</p>
        <textarea id="vprompt" rows="4" maxlength="2000" placeholder="อธิบายฉาก เช่น มุมกล้อง แสง การเคลื่อนไหว อารมณ์ภาพ · เขียนเป็นภาษาอังกฤษจะได้ผลดีที่สุด"></textarea>
        <div class="row"><div class="seg" role="group" aria-label="สัดส่วนภาพ"><button type="button" data-asp="16:9" class="${aspect === '16:9' ? 'on' : ''}">16:9 แนวนอน</button><button type="button" data-asp="9:16" class="${aspect === '9:16' ? 'on' : ''}">9:16 แนวตั้ง</button></div>
          <label style="flex:1;min-width:120px">ความยาว<select id="vdur">${Array.from({ length: r.max_s - 3 }, (_, k) => k + 4).map(s => `<option value="${s}" ${s === dur ? 'selected' : ''}>${s} วินาที</option>`).join('')}</select></label></div>
        <div class="row"><button type="button" class="btn out sm" id="vref">${ic('clip', 'sm')} แนบรูป/เสียงอ้างอิง</button><input type="file" id="vreff" accept="image/*,audio/*" multiple hidden><small class="muted" id="vrefn">${refs.length ? refs.length + ' ไฟล์' : `รูปได้ ${r.max_images} ใบ · เสียง ${r.max_audios} ไฟล์ (ไม่จำเป็น)`}</small></div>
        <button type="button" class="btn blue" id="vgo">${ic('play', 'sm')} สร้างวิดีโอ ฿${r.price}</button>
        ${me.balance < r.price ? '<a class="btn out" href="/plans?topup=1">เติมเครดิต</a>' : ''}
        <div class="vid-list">${r.items.map(card).join('') || '<p class="muted">ยังไม่มีวิดีโอ</p>'}</div>`;
      box.querySelector('#vprompt').value = keep;
      box.querySelector('#vdur').onchange = e => { dur = +e.target.value; };
      box.querySelector('#vref').onclick = () => box.querySelector('#vreff').click();
      box.querySelector('#vreff').onchange = async e => { for (const f of [...e.target.files]) { if (f.size > 8e6) { toast(f.name + ' ใหญ่เกิน 8MB', 'bad'); continue; } const kind = f.type.startsWith('audio/') ? 'audio' : 'image';
          if (refs.filter(x => x.kind === kind).length >= (kind === 'audio' ? r.max_audios : r.max_images)) continue; refs.push({ kind, data: await new Promise(ok => { const rd = new FileReader(); rd.onload = () => ok(rd.result); rd.readAsDataURL(f); }) }); }
        box.querySelector('#vrefn').textContent = `รูป ${refs.filter(x => x.kind === 'image').length} · เสียง ${refs.filter(x => x.kind === 'audio').length}`; e.target.value = ''; };
      box.querySelectorAll('[data-asp]').forEach(b => b.onclick = () => { aspect = b.dataset.asp; box.querySelectorAll('[data-asp]').forEach(x => x.classList.toggle('on', x === b)); });
      box.querySelector('#vgo').onclick = async e => { const p = box.querySelector('#vprompt').value.trim(); if (p.length < 5) return toast('อธิบายฉากที่ต้องการก่อน', 'bad');
        if (!confirm(`สร้างวิดีโอ 1 คลิป ฿${r.price} จากเครดิต?`)) return; e.target.disabled = true;
        try { const x = await api('/videos', { method: 'POST', body: { prompt: p, aspect, duration: dur, images: refs.filter(f => f.kind === 'image').map(f => f.data), audios: refs.filter(f => f.kind === 'audio').map(f => f.data), chat_id: chat.id || null } }); refs = []; me.balance = x.balance; box.querySelector('#vprompt').value = ''; toast('เริ่มสร้างแล้ว เสร็จแล้วดูได้ที่นี่', 'ok'); } catch (y) { toast(y.message, 'bad'); }
        draw(); };
      box.querySelectorAll('[data-vdel]').forEach(b => b.onclick = async () => { if (!confirm('ลบวิดีโอนี้?')) return; await api('/videos/' + b.dataset.vdel, { method: 'DELETE' }).catch(x => toast(x.message, 'bad')); draw(); });
      stop(); if (r.items.some(v => ['queued', 'processing'].includes(v.status))) timer = setTimeout(draw, 10000);
    };
    draw();
  });
}

// ---------- พรีวิวตามขนาดอุปกรณ์ (มือถือ / แท็บเล็ต / คอม) ใน Canvas · Artifact ----------
const DEVICES = {
  phone: [['iPhone 15 Pro', 393, 852], ['iPhone 15 Pro Max', 430, 932], ['iPhone SE', 375, 667], ['Galaxy S24', 360, 780]],
  tablet: [['iPad', 820, 1180], ['iPad mini', 744, 1133], ['iPad Pro 12.9"', 1024, 1366]],
  desktop: [['Laptop', 1280, 800], ['Desktop', 1440, 900], ['Full HD', 1920, 1080]],
};
const devState = (() => { try { return { dev: 'full', i: 0, rot: false, ...JSON.parse(localStorage.getItem('cvDev') || '{}') }; } catch { return { dev: 'full', i: 0, rot: false }; } })();
function fitDevice() {
  const st = $('#cv-stage'), fr = $('#cv-fr'), f = $('#cv-f'); if (!st || !fr || !f) return;
  const list = DEVICES[devState.dev], d = list?.[devState.i] || list?.[0];
  st.dataset.dev = devState.dev;
  app.querySelectorAll('[data-dev]').forEach(b => b.classList.toggle('on', b.dataset.dev === devState.dev));
  const sz = $('#cv-dsz'), rot = $('#cv-rot'), zoom = $('#cv-zoom');
  if (!d) { fr.style.cssText = ''; f.style.cssText = ''; sz.hidden = rot.hidden = true; zoom.textContent = ''; window.KD?.art.fit(); return; }
  sz.hidden = false; rot.hidden = devState.dev === 'desktop';
  sz.innerHTML = list.map(([n, w, h], i) => `<option value="${i}" ${i === devState.i ? 'selected' : ''}>${esc(n)} · ${w}×${h}</option>`).join('');
  const [w, h] = devState.rot && devState.dev !== 'desktop' ? [d[2], d[1]] : [d[1], d[2]];
  const pad = devState.dev === 'desktop' ? 64 : 48, s = Math.min(1, (st.clientWidth - pad) / w, (st.clientHeight - pad) / h);
  fr.style.cssText = `width:${Math.round(w * s)}px;height:${Math.round(h * s)}px`;
  f.style.cssText = `width:${w}px;height:${h}px;transform:scale(${s});transform-origin:0 0`;
  zoom.textContent = Math.round(s * 100) + '%'; window.KD?.art.fit();
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-dev]'); if (b) { devState.dev = b.dataset.dev; devState.i = 0; devState.rot = false; }
  else if (e.target.closest?.('#cv-rot')) devState.rot = !devState.rot; else return;
  try { localStorage.setItem('cvDev', JSON.stringify(devState)); } catch { /* ไม่มีที่เก็บ */ } fitDevice();
});
document.addEventListener('change', e => { if (e.target.id !== 'cv-dsz') return; devState.i = +e.target.value; try { localStorage.setItem('cvDev', JSON.stringify(devState)); } catch { /* ไม่มีที่เก็บ */ } fitDevice(); });
const devRO = 'ResizeObserver' in window ? new ResizeObserver(() => fitDevice()) : null;
function devWatch() { const st = $('#cv-stage'); if (st && devRO && !st.dataset.obs) { st.dataset.obs = '1'; devRO.observe(st); } requestAnimationFrame(fitDevice); }
