/* global $, AGBG, CW, IDE, L4, api, chat, curMode, drawProjects, drawSide, esc, ic, me */
// งานของคุณ: ส่วนบนสุดของแถบข้าง บอกว่าแชต Code งานบน Cloud และ Dex ตัวไหนกำลังทำ รอคุณ หรือเสร็จแล้วยังไม่ได้เปิดดู
// ข้อมูลจาก /api/work (src/workstate.js) รวมกับสิ่งที่หน้านี้รู้เองก่อนเซิร์ฟเวอร์ (คำตอบที่กำลังมา, Agent บนคอม)
// วาดลงทุกกล่อง [data-work] ของหน้า · แชต/Code วางไว้เหนือรายการแชต หน้าอื่นวางบนสุดของเมนู
const Work = (() => {
  const SRC = { chat: 'Chat', code: 'Code', cloud: 'Cloud', dex: 'Dex' }, RANK = { ask: 0, done: 1, fail: 1, run: 2 }, CKEY = 'yourwork';
  const word = { ask: () => L4('รอคุณ', 'Needs you'), run: () => L4('กำลังทำ', 'Working'), done: () => L4('เสร็จแล้ว', 'Finished'), fail: () => L4('ไม่สำเร็จ', 'Failed') };
  let rows = [], got = 0, timer = 0, all = false, last = new Map(), loading = null, keys = '';
  const quietly = f => { try { return f(); } catch { return null; } };
  /** แชตหรืองานที่เปิดอยู่ตรงหน้า (แท็บซ่อนอยู่ = ไม่มีใครดู) */
  const front = () => document.hidden || typeof curMode !== 'function' ? '' : curMode() === 'cowork' ? (typeof CW === 'object' && CW.id ? 'w' + CW.id : '') : curMode() === 'code' ? (typeof IDE === 'object' && IDE.chatId ? 'c' + IDE.chatId : '') : chat.id ? 'c' + chat.id : '';
  /** สิ่งที่หน้านี้รู้เอง: มาก่อนรอบถัดไปของเซิร์ฟเวอร์ */
  function local() {
    const out = new Map(), at = Date.now(), title = id => (chat.chats || []).find(c => c.id === id)?.title || (chat.id === id && String(chat.msgs?.find(m => m.role === 'user')?.content || '').slice(0, 80)) || '';
    if (typeof chat === 'object' && chat.busy && chat.id) out.set('c' + chat.id, { src: 'chat', url: '/chat?id=' + chat.id, chat_id: chat.id, title: title(chat.id) });
    if (typeof AGBG === 'object') for (const id of AGBG.keys()) out.set('c' + id, { src: 'chat', url: '/chat?id=' + id, chat_id: id, title: title(id) });
    if (typeof IDE === 'object' && IDE.busy && IDE.chatId && !IDE.cloudJob) out.set('c' + IDE.chatId, { src: 'code', url: `/code?p=${IDE.pid}&s=${IDE.chatId}`, chat_id: IDE.chatId, title: (chat.sessions?.[IDE.pid] || []).find(c => c.id === IDE.chatId)?.title || String(IDE.msgs?.find(m => m.role === 'user')?.content || '').slice(0, 80), project: (chat.projects || []).find(p => p.id === IDE.pid)?.name || '' });
    for (const [k, v] of out) out.set(k, { k, st: 'run', at, ...v });
    return out;
  }
  const clean = t => String(t || '').replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '').trim();
  function list() {
    const mine = typeof chat === 'object' ? quietly(local) || new Map() : new Map(), out = new Map();
    for (const r of rows) out.set(r.k, r);
    for (const [k, r] of mine) { const had = out.get(k); if (!had) out.set(k, r); else if (had.st !== 'ask' && had.st !== 'run') out.set(k, { ...had, ...r, title: had.title || r.title }); }
    return [...out.values()].filter(r => clean(r.title)).sort((a, b) => RANK[a.st] - RANK[b.st] || b.at - a.at);
  }
  const ago = t => { const m = Math.floor((Date.now() - t) / 6e4), h = Math.floor(m / 60), d = Math.floor(h / 24); return m < 1 ? L4('เมื่อกี้', 'now') : m < 60 ? L4(m + ' นาที', m + 'm') : h < 24 ? L4(h + ' ชม.', h + 'h') : L4(d + ' วัน', d + 'd'); };
  const what = n => { const [k, v] = String(n || '').split(/:(.*)/s); return k === 'ok' ? L4(`ขอใช้ ${v}`, `asks to use ${v}`) : k === 'pc' ? L4('ขอทำบนคอมของคุณ', 'asks to act on your computer') : k === 'plan' ? L4('ดูแผนก่อนเริ่ม', 'plan to approve') : k === 'cap' ? L4('ถึงวงเงินของงาน', 'reached the job cap') : k === 'bg' ? L4(`งานเบื้องหลัง ${v} งาน`, `${v} in the background`) : ''; };
  const light = st => `<i class="yw-m" data-st="${st}" aria-hidden="true">${st === 'run' ? '<u></u><u></u><u></u><u></u>' : ''}</i>`;
  function row(r, now) {
    const where = r.src === 'chat' ? '' : r.src === 'code' ? r.project || 'Code' : r.src === 'dex' && r.project ? r.project : SRC[r.src], sub = [r.st === 'ask' || r.note ? what(r.note) : '', where].filter(Boolean).map(esc).join(' · '), over = r.st === 'done' || r.st === 'fail';
    const go = r.src === 'chat' && r.chat_id ? ` data-chat="${r.chat_id}"` : r.src === 'cloud' && r.k[0] === 'w' ? ` data-cwt="${r.k.slice(1)}"` : '';
    return `<div class="yw-i${r.k === now ? ' on' : ''}" data-st="${r.st}" data-yw="${r.k}"><a href="${esc(r.url)}"${go}>${light(r.st)}<span class="tx"><span><b>${esc(clean(r.title))}</b><time>${ago(r.at)}</time></span><small><em>${word[r.st]()}</em>${sub ? ' · ' + sub : ''}</small></span></a>${over ? `<button type="button" data-ywx="${r.k}" aria-label="${L4('เอาออกจากรายการ', 'Clear from the list')}" title="${L4('เอาออกจากรายการ', 'Clear from the list')}">${ic('check', 'sm')}</button>` : ''}</div>`;
  }
  function html(only = () => true) {
    const l = list().filter(only); if (!l.length) return '';
    const max = Math.max(3, Math.min(6, Math.floor((innerHeight - 580) / 50))), now = front(), show = all || l.length <= max ? l : l.slice(0, max), over = l.filter(r => r.st === 'done' || r.st === 'fail').length;
    return `<div class="yw-h"><h2>${L4('งานของคุณ', 'Your work')}</h2>${over > 1 ? `<button type="button" data-ywclear>${L4('เอาที่เสร็จแล้วออก', 'Clear finished')}</button>` : ''}</div>${show.map(r => row(r, now)).join('')}${show.length < l.length || all && l.length > max ? `<button type="button" class="yw-more" data-ywall aria-expanded="${all}">${all ? L4('ย่อรายการ', 'Show fewer') : L4(`ดูทั้งหมด ${l.length} งาน`, `Show all ${l.length}`)}</button>` : ''}`;
  }
  /** จุดบนปุ่มเปิดเมนู ตอนแถบข้างปิดอยู่ */
  function badge(l) {
    const asks = l.filter(r => r.st === 'ask').length, over = l.filter(r => r.st === 'done' || r.st === 'fail').length;
    for (const b of document.querySelectorAll('#menu, #sideon, .v-menub')) {
      b.dataset.ywl ||= b.getAttribute('aria-label') || ''; const say = asks ? L4(`${asks} งานรอคุณ`, `${asks} waiting for you`) : over ? L4(`${over} งานเสร็จแล้ว`, `${over} finished`) : '';
      if (say) b.dataset.ywn = asks ? 'ask' : 'done'; else delete b.dataset.ywn; b.setAttribute('aria-label', b.dataset.ywl + (say ? ' · ' + say : ''));
    }
  }
  function paint() {
    const l = list(), hidden = typeof chat === 'object' && !!($('#search')?.value || '').trim();
    for (const el of document.querySelectorAll('[data-work]')) {
      const h = hidden ? '' : html(); if (el._h !== h) { el._h = h; el.innerHTML = h; el.hidden = !h; }
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (const r of l) if (last.size && last.get(r.k) !== r.st && r.st !== 'run') el.querySelector(`[data-yw="${r.k}"]`)?.animate?.([{ background: 'var(--v-wash)' }, { background: 'transparent' }], { duration: 1600, easing: 'ease-out' }); // เพิ่งเปลี่ยนเป็นรอคุณหรือเสร็จ
    }
    last = new Map(l.map(r => [r.k, r.st])); badge(l); dispatchEvent(new CustomEvent('kyber-work'));
  }
  function draw() {
    paint(); const k = list().map(r => r.k + r.st).join(); if (k !== keys) { keys = k; if ($('#list') && typeof drawSide === 'function' && chat.chats) drawSide(); if ($('#plist') && chat.projects) drawProjects(true); } // เรื่องที่ขึ้นข้างบนแล้วไม่ซ้ำในรายการข้างล่าง
  }
  function seen(ks) { ks = ks.filter(k => /^[acdjw]\d+$/.test(k)); if (!ks.length) return; rows = rows.filter(r => !ks.includes(r.k)); keep(); draw(); api('/work/seen', { method: 'POST', body: { keys: ks }, keepalive: true }).catch(() => {}); }
  /** เรื่องที่จบแล้วและเปิดอยู่ตรงหน้า = เห็นแล้ว */
  function look() { const k = front(), over = k ? rows.filter(x => (x.k === k || 'c' + x.chat_id === k) && (x.st === 'done' || x.st === 'fail')) : []; if (over.length) seen(over.map(x => x.k)); }
  const keep = () => quietly(() => sessionStorage.setItem(CKEY, JSON.stringify({ u: me.email, at: got, rows })));
  async function load() {
    if (window.DEMO || !me || document.hidden) return; clearTimeout(timer);
    loading ||= api('/work').then(d => { rows = Array.isArray(d?.items) ? d.items : []; got = Date.now(); keep(); }).catch(() => {}).finally(() => { loading = null; });
    await loading; look(); draw(); timer = setTimeout(load, list().some(r => r.st === 'run') ? 15e3 : 120e3); // ไม่มีอะไรวิ่งอยู่ = ถามห่าง ๆ พอ
  }
  /** หน้าบอกว่ามีอะไรเปลี่ยน: เริ่มงาน จบงาน เปิดแชตอื่น */
  function touch(k, on) {
    const mine = k && on && typeof chat === 'object' && quietly(local)?.get(k); if (mine) rows = [...rows.filter(r => r.k !== k), { ...rows.find(r => r.k === k), ...mine }]; // ออกจากแชตที่ยังตอบอยู่: แถวต้องไม่หายระหว่างรอเซิร์ฟเวอร์
    if (k && !on) rows = rows.filter(r => r.k !== k || r.st === 'ask'); look(); draw(); clearTimeout(timer); timer = setTimeout(load, on ? 15e3 : 2600);
  }
  quietly(() => { const c = JSON.parse(sessionStorage.getItem(CKEY) || 'null'); if (c && me && c.u === me.email && Date.now() - c.at < 6e5) { rows = c.rows; got = c.at; } });
  document.addEventListener('click', e => {
    const at = e.composedPath?.()[0] || e.target, go = at.closest?.('.yw-i:is([data-st=done], [data-st=fail]) a'); if (go) return setTimeout(seen, 0, [go.parentElement.dataset.yw]); // กดเปิดดู = เห็นแล้ว (หน้าอื่นเปลี่ยนหน้าทันที จึงใช้ keepalive)
    const b = at.closest?.('[data-ywx], [data-ywall], [data-ywclear]'); if (!b) return; e.preventDefault();
    if (b.dataset.ywx) return seen([b.dataset.ywx]);
    if ('ywclear' in b.dataset) return seen(list().filter(r => r.st === 'done' || r.st === 'fail').map(r => r.k));
    all = !all; draw();
  });
  const wake = () => { if (!document.hidden && Date.now() - got > 5e3) load(); };
  addEventListener('focus', wake); document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  return { paint, draw, load, touch, seen, look, list, html, has: k => last.has(k), light: k => last.has(k) ? light(last.get(k)) : '', start() { draw(); if (Date.now() - got > 5e3) load(); } };
})();
