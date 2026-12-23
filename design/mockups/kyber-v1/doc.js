// Kyber V1 · โครงของทุกหน้าที่เลื่อนอ่าน (หน้าแรก เข้าสู่ระบบ แพลน เติมเงิน ราคา API บัญชี …)
// กติกาเดียว: เนื้อหาอยู่ข้างบน สิ่งที่ต้องกดต่อไปอยู่ในแก้วข้างล่างเสมอ และแสงอยู่ที่นั่น · หน้าที่มีฉากเปิด แสงแผ่เต็มจอแล้วหดกลับเมื่อเริ่มเลื่อนอ่าน
'use strict';
Object.assign(DICT, {
  sitenav: ['เมนูของเว็บ', 'Site menu'], jump: ['{0} แตะเพื่อข้ามไปหัวข้ออื่น', '{0}. Jump to another section'], insec: ['ในหน้านี้', 'On this page'],
  g_me: ['บัญชีของฉัน', 'My account'], g_mine: ['ของที่ทำไว้', 'Things I made'], g_dev: ['สำหรับนักพัฒนา', 'For developers'], home: ['หน้าแรก', 'Home'], login: ['เข้าสู่ระบบ', 'Log in'], start: ['เริ่มใช้ฟรี', 'Start free'],
  d_account: ['บัญชีและการใช้งาน', 'Account and usage'], d_plans: ['แพลน', 'Plans'], d_topup: ['เติมเงิน', 'Top up'], d_prices: ['ราคาโมเดล', 'Model prices'], d_api: ['API', 'API'], arena: ['Arena', 'Arena'],
});
const DOC = {}, docEl = $('#doc'), actEl = $('#act'), leadEl = $('#lead'), navEl = $('#nav'), sayLine = $('#dock > .line'); // DOC[ชื่อ] = { title, icon, html(), mount(), bar(), hero, power(), … }
const DV = { v: -1, zone: '', run: 0, tm: [] }, dnow = () => DOC[S.doc] || {};
const later = (fn, ms) => { const r = DV.run, id = setTimeout(() => { if (r === DV.run) fn(); }, ms); DV.tm.push(id); return id; }; // ตั้งเวลาไว้กับหน้านี้: ออกจากหน้าแล้วเลิกเอง
const dkill = () => { DV.run++; DV.tm.forEach(clearTimeout); DV.tm = []; };

/* ── แสงของหน้าเอกสาร: 1 = เต็มจอ · 0 = เหลือไฟรอบขอบช่องล่าง ── */
function shine(v, sec = .01) {
  v = v < .02 ? 0 : v; if (v === DV.v) return; const was = DV.v; DV.v = v; if (v) field.classList.remove('off'); F.to(v, sec); if (!v && !F.ext) field.classList.add('off');
  root.classList.toggle('lit', v > .04); const m = v > .5 ? 'clear' : 'calm'; if (root.dataset.mood !== m) Glass.mood(m); if (was <= 0 !== !v || was < 0) R.wake();
}
const restOf = () => Math.max(0, scr.scrollHeight - scr.clientHeight - scr.scrollTop);
function docScroll() {
  if (S.page !== 'doc' || !S.doc) return; const d = dnow(), y = scr.scrollTop, h = $('.dh h1', docEl);
  root.classList.toggle('titled', !!h && h.getBoundingClientRect().bottom < 58); under();
  if (d.hero) { const T = Math.min(scr.clientHeight * .3, 250), a = 1 - y / T, b = d.finale ? 1 - restOf() / T : 0, z = b > a ? 'end' : 'top'; if (z !== DV.zone) { DV.zone = z; F.lay(); } shine(clamp(Math.max(a, b))); }
  d.scroll?.(y);
}
scr.addEventListener('scroll', docScroll, { passive: true });

PAGE.doc = {
  at: () => dnow().at || 'doc', home: () => dnow().at, power: () => dnow().power?.() ?? .5, hello: () => {},
  quiet: () => { const off = DV.zone === 'end' ? restOf() : 0; return $$('[data-q]', docEl).map(e => e.getBoundingClientRect()).filter(r => r.width && r.bottom - off > -80 && r.y - off < innerHeight + 80).map(r => box({ x: r.x, y: r.y - off, width: r.width, height: r.height }, 30, { pad: 6, soft: wide() ? 110 : 84 })); },
  top: () => dnow().at === 'dex' ? PAGE.dex.top() : '', list: el => dnow().at === 'dex' ? PAGE.dex.list(el) : docList(el), get newKey() { return dnow().at === 'dex' ? PAGE.dex.newKey : 'newchat'; }, get newIcon() { return dnow().at === 'dex' ? PAGE.dex.newIcon : 'newchat'; },
  hint: () => dnow().hint?.() || '', send: q => dnow().send?.(q), type: v => dnow().type?.(v), submit: () => { if (actEl.hidden) return false; dnow().submit?.(); return true; },
  leave: () => { if (docEl.hidden) return; dnow().leave?.(); dkill(); docEl.hidden = true; docEl.innerHTML = ''; docEl.className = ''; actEl.hidden = true; actEl.innerHTML = ''; sayLine.hidden = false; leadEl.hidden = true; $('#plus').hidden = $('#mic').hidden = $('#go').hidden = false; root.removeAttribute('data-pub'); root.classList.remove('lit', 'titled'); S.doc = ''; delete root.dataset.doc; say.value = ''; grow(); },
};

/* ── เปิดหน้า ── */
function openDocPage(k, o = {}) {
  const d = DOC[k]; if (!d) return toast(t('nomock', t(k))); if (S.open) closePanel(false); hidePop(); if (d.pub) S.guest = true; else if (!d.both) S.guest = false;
  goPage('doc', true); toNew(true); S.doc = root.dataset.doc = k; S.scene = root.dataset.scene = 'talk'; $('#hello').hidden = true; root.toggleAttribute('data-pub', !!d.pub || !!d.both && !!S.guest);
  Object.assign(DV, { v: -1, zone: 'top' }); docEl.hidden = false; d.enter?.(o); drawAll(); scr.scrollTop = 0; y0 = 0; if (d.hero) { F.lay(); shine(1, d.bloom ?? 1.1); } else shine(0, .8); docScroll(); if (o.to) goSec(o.to, true);
  if (!calm.matches && !o.still) docEl.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 460, easing: SPRING });
  if (location.hash.slice(1) !== k) history.replaceState(null, '', '#' + k); dispatchEvent(new CustomEvent('v1scene', { detail: k }));
}
window.Doc = { open: openDocPage };
function drawDoc() { // วาดใหม่ทั้งหน้า (เปลี่ยนภาษา เปลี่ยนขนาดจอข้ามเส้น) โดยไม่ขยับที่ที่อ่านอยู่
  const d = dnow(), y = scr.scrollTop; if (!d.html) return; dkill(); docEl.className = d.cls || ''; docEl.innerHTML = d.html(); text(docEl); drawBar(); drawNav(); d.mount?.(); scr.scrollTop = y; if (d.hero) F.lay();
}
function drawBar() { // ช่องล่าง: ช่องพิมพ์ของเว็บ หรือแถวของหน้านั้นเอง
  const d = dnow(), b = d.bar?.(); actEl.hidden = !b; sayLine.hidden = !!b; if (b) { actEl.innerHTML = b; text(actEl); actEl.className = 'line dact ' + (d.barCls || ''); } const lead = !b && d.lead?.(); leadEl.hidden = !lead; if (lead) leadEl.innerHTML = lead; $('#plus').hidden = $('#mic').hidden = true; $('#go').hidden = !b && !!d.search; hint(); drawGo(); d.barred?.();
}
const all2 = drawAll; drawAll = () => { all2(); if (S.page === 'doc' && S.doc) drawDoc(); }; // eslint-disable-line no-func-assign
const goSec = (id, now) => { const e = document.getElementById(id); if (e) scr.scrollTo({ top: Math.max(0, scr.scrollTop + e.getBoundingClientRect().y - (wide() ? 88 : 76) - inset('--st')), behavior: now || calm.matches ? 'instant' : 'smooth' }); };
Object.assign(ACT, { sec: b => { if (S.open) closePanel(false); goSec(b.dataset.v); }, lead: b => dnow().leadDo?.(b), nav: (b, e) => S.open === 'nav' ? closePanel() : openPanel('nav', e.detail === 0) });

/* ── แคปซูลบน: ชื่อหน้า โผล่เมื่อหัวเรื่องเลื่อนพ้นจอ แตะแล้วข้ามไปหัวข้ออื่น ── */
const dp2 = drawPick; drawPick = () => { // eslint-disable-line no-func-assign
  if (S.page !== 'doc') return dp2(); const f = $('#pick > .face'), d = dnow(), s = d.parts?.(); f.innerHTML = `${ic(d.icon || 'doc', 18)}<span class="nm">${t(d.title || 'home')}</span>${s ? `<span class="car">${ic('down', 16)}</span>` : ''}`; f.style.paddingInlineEnd = s ? '' : '18px'; f.setAttribute('aria-label', s ? t('jump', t(d.title)) : t(d.title || 'home')); f.setAttribute('aria-expanded', S.open === 'pick');
};
const pp2 = pickPanel; pickPanel = page => { // eslint-disable-line no-func-assign
  if (S.page !== 'doc') return pp2(page); const now = [...(dnow().parts?.() || [])].reverse().find(([id]) => document.getElementById(id)?.getBoundingClientRect().y < 150)?.[0];
  $('#pick > .panel').innerHTML = `<div class="phead"><span>${t('insec')}</span><button type="button" class="rb" data-do="close" data-al="close">${ic('x')}</button></div><div class="scroll secs">${(dnow().parts?.() || []).map(([id, l]) => `<button type="button" class="it tap" data-do="sec" data-v="${id}"><span class="tx">${l}</span>${id === now ? `<span class="end">${ic('check', 18)}</span>` : ''}</button>`).join('')}</div>`;
};
const ap = ACT.pick; ACT.pick = (b, e) => { if (S.page === 'doc' && !dnow().parts) return scr.scrollTo({ top: 0, behavior: calm.matches ? 'instant' : 'smooth' }); ap(b, e); };

/* ── เกาะซ้ายของหน้าเอกสาร ── */
const DLIST = [['g_me', [['account', 'gear', 'd_account'], ['team', 'users', 'd_team'], ['plans', 'sparkles', 'd_plans'], ['topup', 'wallet', 'd_topup']]], ['g_mine', [['workspace', 'folder', 'workspace'], ['artifacts', 'layers', 'artifacts'], ['bookmarks', 'star', 'bookmarks'], ['mysites', 'globe', 'mysites'], ['arena', 'compare', 'arena']]], ['g_dev', [['api', 'terminal', 'd_api'], ['prices', 'tag', 'd_prices']]]];
function docList(el) { el.innerHTML = DLIST.map(([g, a]) => `<div class="lbl">${t(g)}</div>${a.filter(([k]) => k !== 'team' || AC.team).map(([k, i, l]) => `<button type="button" class="it tap${S.doc === k ? ' on' : ''}" data-do="doc" data-v="${k}"${S.doc === k ? ' aria-current="page"' : ''}>${ic(i)}<span class="tx">${t(l)}</span></button>`).join('')}`).join(''); }

/* ── แถบบนของหน้าสาธารณะ ── */
const NAVS = [['plans', 'sparkles', 'd_plans'], ['prices', 'tag', 'd_prices'], ['api', 'terminal', 'd_api']];
function drawNav() {
  if (!root.hasAttribute('data-pub')) return; const f = $('.face', navEl), on = S.doc;
  f.innerHTML = `<button type="button" class="brand tap" data-do="doc" data-v="home" aria-label="Kyber, ${t('home')}">${logo(26)}<span>Kyber</span></button><span class="links">${NAVS.map(([k, , l]) => `<button type="button" class="tap" data-do="doc" data-v="${k}"${on === k ? ' aria-current="page"' : ''}>${t(l)}</button>`).join('')}<button type="button" class="tap" data-do="todo" data-n="${t('desktop')}">${t('desktop')}</button></span><span class="grow"></span><button type="button" class="tap lang" data-do="lang" data-v="${L === 'th' ? 'en' : 'th'}" lang="${L === 'th' ? 'en' : 'th'}">${L === 'th' ? 'EN' : 'ไทย'}</button>${on === 'login' ? '' : `<button type="button" class="tap in" data-do="doc" data-v="login">${t('login')}</button><button type="button" class="btn ink st" data-do="signup">${t('start')}</button>`}<button type="button" class="rb mb" data-do="nav" data-al="sitenav" aria-expanded="${S.open === 'nav'}">${ic(S.open === 'nav' ? 'x' : 'list2')}</button>`; text(f);
}
function navPanel() { $('.panel', navEl).innerHTML = `<div class="scroll">${NAVS.map(([k, i, l]) => `<button type="button" class="it tap" data-do="doc" data-v="${k}">${ic(i)}<span class="tx">${t(l)}</span></button>`).join('')}${it('todo', 'monitor', t('desktop'))}<div class="sep"></div><div class="npair">${seg('lang', [['th', 'ไทย'], ['en', 'English']], L)}${seg('theme', [['light', t('light')], ['dark', t('dark')]], mode())}</div><button type="button" class="btn ink" data-do="signup">${t('start')}</button></div>`; const m = $('.mb', navEl); if (m) m.innerHTML = ic('x'); }
WHERE.nav = ['#nav', navPanel, '#nav .mb'];
const cp2 = closePanel; closePanel = back => { const was = S.open; cp2(back); if (was === 'nav') { const m = $('.mb', navEl); if (m) m.innerHTML = ic('list2'); } }; // eslint-disable-line no-func-assign
const th0 = ACT.theme; ACT.theme = b => { th0(b); if (S.open === 'nav') { navPanel(); $(`#nav [data-do=theme][data-v=${mode()}]`)?.focus({ preventScroll: true }); } };

/* ── ชิ้นเล็กที่หน้าเอกสารใช้ร่วมกัน ── */
const dhead = (h, p = '', q) => `<header class="dh"><h1><span${q ? ' data-q' : ''}>${h}</span></h1>${p ? `<p><span${q ? ' data-q' : ''}>${p}</span></p>` : ''}</header>`;
const cellsOf = (n, on, cls = '') => `<span class="cells ${cls}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i < on ? ' class="on"' : ''}></i>`).join('')}</span>`;
const faqHTML = l => `<div class="faq">${l.map(([q, a]) => `<details><summary>${q}${ic('plus', 20)}</summary><p>${a}</p></details>`).join('')}</div>`;
const inView = (el, fn, at = .35) => { const o = new IntersectionObserver(([x]) => { if (x.isIntersecting) { o.disconnect(); fn(); } }, { root: scr, threshold: at }); o.observe(el); return o; };
const clearDock = e => { const o = e.getBoundingClientRect().bottom + 14 - dock.getBoundingClientRect().y; if (o > 0) scr.scrollBy({ top: Math.min(o, e.getBoundingClientRect().y - 90), behavior: calm.matches ? 'instant' : 'smooth' }); }; // ของที่เพิ่งกางออกต้องไม่จมอยู่หลังช่องล่าง
let lt = 0; new ResizeObserver(() => { if (S.page !== 'doc') return; clearTimeout(lt); lt = setTimeout(() => F.lay(), 50); }).observe(dock); // ช่องล่างเปลี่ยนขนาด: แสงจัดตำแหน่งใหม่
let dw = innerWidth; addEventListener('resize', () => { if ((dw >= 900) !== wide() && S.page === 'doc') drawDoc(); dw = innerWidth; docScroll(); });
