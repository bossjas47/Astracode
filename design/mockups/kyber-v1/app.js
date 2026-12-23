// Kyber V1 (ม็อกอัป) · โครงร่วมของทุกหน้า + หน้าแชต · หน้าอื่นอยู่ใน code.js dex.js doc.js แล้วเสียบเข้า PAGE · ไม่มีการเรียกโมเดลจริง คำตอบทุกข้อเป็นตัวอย่าง
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, stage = $('#stage');
let L = 'th';
const t = (k, ...a) => { let s = DICT[k] ? DICT[k][L === 'th' ? 0 : 1] : k; a.forEach((v, i) => { s = s.replace(`{${i}}`, v); }); return s; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const XI = { doc: '<path d="M13.8 3.5H8a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.7z"/><path d="M13.8 3.5v5.200H19"/>', deep: '<path d="M11.500 20.500H7.500a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v3"/><circle cx="15.600" cy="15.600" r="3.400"/><path d="m18.100 18.100 2.400 2.400M8 8h6M8 11.700h2.500"/>', brush: '<path d="M20 4c-4 1.600-7.700 4.700-10.300 8.500l2.700 2.700C16.200 12.500 18.800 8.300 20 4z"/><path d="M9.300 13.100c-2.300-.3-3.900.9-4.200 3.100-.2 1.300-.7 2.200-1.800 2.900 3.600 1.300 7.700.2 8.100-3.500"/>', grow: '<path d="M14 4.500h5.500V10M10 19.500H4.500V14M19.500 4.500 13.500 10.500M4.500 19.500l6-6"/>', laptop: '<rect x="5" y="5" width="14" height="10" rx="2"/><path d="M2.5 18.5h19"/>', cloud: '<path d="M7.5 18.5h9.3a4 4 0 0 0 .6-7.95 5.6 5.6 0 0 0-10.7-1.2A4.6 4.6 0 0 0 7.5 18.5z"/>', left: '<path d="m14.500 6-6 6 6 6"/>', side: '<rect x="3.5" y="4.5" width="17" height="15" rx="4"/><path d="M9.5 4.5v15"/>', wave: '<path d="M4.5 10.5v3M8.25 7v10M12 9.5v5M15.75 5v14M19.5 10v4"/>', halt: '<rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor"/>', dots: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="2.6"/>', send: '<path d="M12 19V5.5M6 11.2l6-6 6 6"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>', bolt: '<path d="M13 3 5.5 13.5H11L10 21l8-11h-5.5z"/>', plug: '<path d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4"/>', box: '<rect x="4" y="4.5" width="16" height="5" rx="1.5"/><path d="M5.5 9.5v8a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-8M10 13h4"/>', open: '<path d="M7 11V8a5 5 0 0 1 9.6-2"/><rect x="5" y="11" width="14" height="9.5" rx="3"/>' };
const ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${XI[n] || ICONS[n]}</svg>`;
let lid = 0;
const logo = s => { const i = 'k' + ++lid; return `<svg width="${s}" height="${s}" viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="112" fill="#0e1116"/><defs><linearGradient id="${i}g" gradientUnits="userSpaceOnUse" x1="160" y1="316" x2="400" y2="76"><stop offset="0" stop-color="#14b8d9"/><stop offset=".5" stop-color="#4b4fe0"/><stop offset="1" stop-color="#d9409a"/></linearGradient><clipPath id="${i}c"><rect y="120" width="512" height="272"/></clipPath><clipPath id="${i}a"><rect x="160" y="120" width="400" height="272"/></clipPath></defs><g transform="translate(-34 0)"><g clip-path="url(#${i}c)"><path d="M250 236 430 446" stroke="#eef0f6" stroke-width="58"/><path d="M140 336 400 76" stroke="url(#${i}g)" stroke-width="58" clip-path="url(#${i}a)"/><path fill="#eef0f6" d="M148 0h58v512h-58z"/></g></g></svg>`; };
const vi = (v, s = 18) => v ? `<svg class="ic v" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${VENDOR[v]}</svg>` : ic('sparkles', s);
const text = (r = document) => { $$('[data-t]', r).forEach(e => { e.textContent = t(e.dataset.t); }); $$('[data-al]', r).forEach(e => { const s = t(e.dataset.al); e.setAttribute('aria-label', s); if (e.tagName === 'BUTTON') e.title = s; }); $$('[data-ph]', r).forEach(e => { e.placeholder = t(e.dataset.ph); }); };

const LOOK = {
  light: { stops: ['#ffd0b8', '#f2844f', '#c3441e', '#74210a'].map(hex), off: [221, 220, 213], knob: '#ffffff', edge: { track: '#f3f2ec', line: 'rgba(25,26,24,.13)', shade: 'rgba(40,30,20,.28)' } },
  dark: { stops: ['#4f2617', '#c3441e', '#ff885d', '#ffe4d6'].map(hex), off: [64, 66, 62], knob: '#2b2c29', edge: { track: '#1a1b19', line: 'rgba(255,255,255,.13)', shade: 'rgba(0,0,0,.6)' } },
};
const FIELD = { // off/offA = ช่องไฟที่ดับ · t0→t1 = ไล่สีจากปลายแสงถึงแหล่งไฟ · haze/glow = แสงฟุ้งแบบปุ่มเลื่อน
  light: { stops: LOOK.light.stops, off: [200, 197, 187], offA: .34, t0: .02, t1: 1, haze: hex('#d95f2e'), hazeA: .2, glow: .62 },
  dark: { stops: LOOK.dark.stops, off: [66, 68, 63], offA: .5, t0: .06, t1: .98, haze: hex('#ff6a35'), hazeA: .2, glow: .5 },
};

const PAGE = { chat: {} }, here = () => PAGE[S.page]; // แต่ละหน้าบอกเฉพาะส่วนที่ต่างจากแชต: side list hello plus ring send hint reset
const S = { page: 'chat', scene: 'new', open: '', model: 'opus', level: 'high', lane: '', last: {}, sixth: 'ashborn', used: 38, wallet: 150, resetIn: ['9 วัน', '9 days'], job: null, queue: [], clips: [], web: false, mode: '', conn: new Set(['google', 'notion']), chat: '', where: 'w_chat', folder: 'f1', sel: null, view: 'list', find: false, theme: 'light', glass: 'auto', cards: new Set(['f1']), hello: 0, low: false };
const model = (id = S.model) => MODELS.find(m => m.id === id), mname = (m = model()) => L === 'en' && m.en || m.name, mshort = (m = model()) => L === 'en' && m.en || m.short, power = () => here().power ? here().power() : model().levels.length ? RANK[S.level] ?? .3 : .2, wide = () => innerWidth >= 900, touch = matchMedia('(pointer: coarse)');
const mode = () => root.dataset.mode, chatOf = id => CHATS.find(c => c.id === id), nap = ms => new Promise(r => setTimeout(r, ms));

/* ── ชิ้นเล็กที่ใช้ซ้ำ ── */
const chip9 = (lv, s = 15) => { const n = Math.round((RANK[lv] ?? 0) * 9), o = [6, 7, 3, 8, 4, 0, 5, 1, 2].slice(0, n); return `<svg class="chip9" width="${s}" height="${s}" viewBox="0 0 15 15" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<rect x="${i % 3 * 5 + .75}" y="${(i / 3 | 0) * 5 + .75}" width="3.5" height="3.5"${o.includes(i) ? ' class="on"' : ''}/>`).join('')}</svg>`; };
const pips = (n, of = 5) => `<span class="pips" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`;
const gauge = p => { const n = Math.max(1, Math.round(p * 24)); return `<svg class="gauge${p <= .2 ? ' low' : ''}" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<rect x="20.6" y="3.6" width="2.8" height="2.8" transform="rotate(${i * 15 + 7.5} 22 22)"${i < n ? ' class="on"' : ''}/>`).join('')}</svg>`; };
const bar = p => { const n = Math.round(p * 40); return `<div class="dots" aria-hidden="true">${Array.from({ length: 40 }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</div>`; };
const it = (act, icon, label, sub = '', end = '', cls = '') => `<button type="button" class="it tap ${cls}" data-do="${act.split(':')[0]}"${act.includes(':') ? ` data-v="${act.split(':')[1]}"` : ''}${act === 'todo' ? ` data-n="${esc(label)}"` : ''}>${icon ? ic(icon) : ''}<span class="tx">${label}${sub ? `<span class="sub">${sub}</span>` : ''}</span>${end ? `<span class="end">${end}</span>` : ''}</button>`;
const seg = (act, items, cur, attr = 'aria-pressed') => `<div class="seg" role="group">${items.map(([k, l]) => `<button type="button" data-do="${act}" data-v="${k}" ${attr}="${k === cur}">${l}</button>`).join('')}</div>`;

/* ── แสง ── */
const box = (r, rad, m) => ({ x: r.x - stage.getBoundingClientRect().x, y: r.y - stage.getBoundingClientRect().y, w: r.width, h: r.height, r: rad, ...m });
const field = $('#field'), dock = $('#dock');
const dockBox = () => { const r = dock.getBoundingClientRect(), h = $('#dock > .line:not([hidden])').getBoundingClientRect().height; return { x: r.x, y: r.bottom - h, width: r.width, height: h }; };
const F = lightField(field, {
  src: () => box(dockBox(), 29), look: () => FIELD[mode()], power,
  quiet: () => { if (here().quiet) return here().quiet(); const a = $('#hello h1 span')?.getBoundingClientRect(), b = $('#hello .where')?.getBoundingClientRect(), c = $('#hero').getBoundingClientRect(); if (!a || !a.width) return []; const x = Math.min(a.x, b.x + 10), r = Math.max(a.right, b.right - 10); return [box({ x, y: a.y, width: r - x, height: b.bottom - a.y - 6 }, 30, { pad: 4, soft: 104 }), box({ x: c.x + 16, y: c.y + 18, width: c.width - 32, height: c.height - 24 }, 40, { pad: 4, soft: 70 })]; },
  settled: v => { if (!v) { field.classList.add('off'); R.flash(); } },
});
const R = rimLight($('#rim'), dock, { look: () => FIELD[mode()], power, left: () => 1 - S.used / 100, on: () => S.scene === 'talk' && !(S.page === 'doc' && F.ext > .35) });
let pinned = '', timer = 0;
const lite = () => root.hasAttribute('data-lite');
function tier() { const solid = lite() || matchMedia('(prefers-reduced-transparency: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches; Glass.set(solid || S.glass === 'solid' ? 'solid' : pinned || (S.glass === 'auto' && fine && Glass.can() && !calm.mq.matches ? 'lens' : 'frost')); root.toggleAttribute('data-still', calm.matches); }
// วัดความลื่นจริงสามจังหวะ (แสงแผ่เต็มจอ เลื่อนอ่านครั้งแรก เปิดแผงครั้งแรก): ช้ากว่า 38 ภาพต่อวินาทีเมื่อไร ลดจากเลนส์เป็นแก้วฝ้าให้เอง
const asked = new Set();
function probe(when) { if (asked.has(when) || pinned || Glass.tier !== 'lens' || calm.matches || document.hidden) return; asked.add(when); const d = []; let a = 0; const f = ms => { if (a) d.push(ms - a); a = ms; if (d.length < 26) return requestAnimationFrame(f); d.sort((x, y) => x - y); if (d[13] > 26 && !pinned) { pinned = 'frost'; tier(); } }; if (when === 'start') F.wake(.8); requestAnimationFrame(f); }

/* ── แก้วชิ้นเดียวเปลี่ยนรูป: แผ่นแก้วพองจากกรอบเดิมไปกรอบใหม่ เนื้อหาไม่ถูกยืด ── */
const SPRING = getComputedStyle(root).getPropertyValue('--spring').trim() || 'ease-out';
function morph(isle, change, from) {
  const tray = isle.id === 'tray', live = isle.classList.contains('open') && (tray || isle.id === 'pick') ? $(':scope > .panel', isle) : null, ghost = live && !calm.matches ? live.cloneNode(true) : null, rolls = ghost ? $$('.scroll,.names', live).map(e => [e.scrollTop, e.scrollLeft]) : []; if (ghost) { ghost.removeAttribute('id'); const c = $$('canvas', live); $$('canvas', ghost).forEach((x, i) => { x.width = c[i].width; x.height = c[i].height; if (c[i].width) x.getContext('2d').drawImage(c[i], 0, 0); }); $$('[id]', ghost).forEach(x => x.removeAttribute('id')); }
  const p = $(':scope > .plate', isle), a = from || p.getBoundingClientRect(), ra = getComputedStyle(from ? isle : p).borderTopLeftRadius; p.getAnimations().forEach(x => x.cancel()); change(); const b = isle.getBoundingClientRect(), rb = getComputedStyle(p).borderTopLeftRadius;
  if (calm.matches || !a.width || !b.width) { Glass.fit(p); return; }
  const shut = tray && !isle.classList.contains('open'), o = shut ? { duration: 230, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' } : { duration: 460, easing: SPRING }; p.dataset.busy = ''; p.style.removeProperty('backdrop-filter');
  p.animate([{ top: a.y - b.y + 'px', height: a.height + 'px' }, { top: '0px', height: b.height + 'px' }], tray && !shut ? { duration: 400, easing: SPRING } : o); if (shut) p.animate([{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0 }], o);
  const an = p.animate([{ left: a.x - b.x + 'px', width: a.width + 'px', borderRadius: ra }, { left: '0px', width: b.width + 'px', borderRadius: rb }], tray && !shut ? { duration: 540, easing: SPRING } : o);
  const gone = !tray && !isle.classList.contains('open'), hug = `inset(${Math.max(0, b.y - a.y)}px ${Math.max(0, a.right - b.right)}px ${Math.max(0, a.bottom - b.bottom)}px ${Math.max(0, b.x - a.x)}px round ${rb})`;
  if (ghost) { // รายการชุดเก่ายังอยู่ครู่หนึ่งแล้วจาง แก้วจึงไม่ว่างเปล่าระหว่างเปลี่ยนรูป
    ghost.className = 'panel ghost'; ghost.inert = true; ghost.setAttribute('aria-hidden', 'true'); ghost.style.cssText = `left:${a.x - b.x}px;top:${a.y - b.y}px;width:${a.width}px;height:${a.height}px`; isle.append(ghost); $$('.scroll,.names', ghost).forEach((e, i) => { e.style.scrollBehavior = 'auto'; [e.scrollTop, e.scrollLeft] = rolls[i]; });
    const dx = gone ? 0 : isle.dataset.go === 'back' ? 26 : -26; if (!tray) ghost.animate([{ clipPath: `inset(0px round ${ra})` }, { clipPath: hug }], { ...o, fill: 'forwards' }); if (gone) $('.hero canvas', ghost)?.animate([{ transform: 'none' }, { transform: 'translateY(-104px) scale(.16)' }], { duration: 240, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }); /* โลโก้หดกลับเข้าแคปซูล */
    (shut ? ghost.animate([{ opacity: 1, clipPath: 'inset(0 round 24px)' }, { opacity: 0, offset: .55 }, { opacity: 0, clipPath: `inset(${Math.max(0, b.y - a.y)}px ${Math.max(0, a.right - b.right)}px 0 0 round 22px)` }], o) : ghost.animate([{ opacity: 1 }, { opacity: 0, transform: `translateX(${dx}px)` }], { duration: gone ? 210 : 170, easing: 'ease-out', fill: 'forwards' })).finished.then(() => ghost.remove(), () => ghost.remove());
  }
  if (tray && !shut) $('#traym').animate([{ clipPath: `inset(${Math.max(0, a.y - b.y)}px ${Math.max(0, b.right - a.right)}px 0 0 round ${ra})` }, { clipPath: `inset(0 round ${rb})` }], { duration: 500, easing: SPRING });
  const box = !tray && $(':scope > .panel, :scope > .sidein', isle); if (box && ghost && !gone) { box.animate([{ opacity: 0, transform: `translateX(${isle.dataset.go === 'back' ? -30 : 30}px)` }, { opacity: 1, transform: 'none' }], { duration: 380, easing: SPRING }); box.animate([{ clipPath: `inset(0px 0px ${Math.max(0, b.bottom - a.bottom)}px round 28px)` }, { clipPath: 'inset(0px round 28px)' }], o); } else if (box && box.offsetWidth) { const c = box.getBoundingClientRect(), cut = `${Math.max(0, a.y - c.y)}px ${Math.max(0, c.right - a.right)}px ${Math.max(0, c.bottom - a.bottom)}px ${Math.max(0, a.x - c.x)}px`; box.animate([{ clipPath: `inset(${cut} round 24px)`, opacity: 0 }, { opacity: 1, offset: .28 }, { clipPath: 'inset(0px round 28px)', opacity: 1 }], { duration: 460, easing: SPRING }); }
  const end = () => { if (shut) p.getAnimations().forEach(x => x.cancel()); delete p.dataset.busy; if (isle.isConnected) Glass.fit(p); }; an.finished.then(end, () => {});
}

/* ── แคปซูลโมเดล ── */
let D = null, HG = null, noteT = 0;
function drawPick() {
  const m = model(), f = $('#pick > .face'), ln = S.lane ? ic(S.lane === 'ultra' ? 'bolt' : 'open', 17) : '', lv = m.levels.length || ln ? `<span class="lv">${ln}${m.levels.length ? `${chip9(S.level)}<span>${LEVEL[S.level][0]}</span>` : ''}</span>` : '';
  f.innerHTML = `${vi(m.v, 18)}<span class="nm">${wide() ? mname(m) : mshort(m)}</span>${lv}`; f.style.paddingInlineEnd = lv ? '' : '18px'; f.setAttribute('aria-label', `${t('model')}: ${mname(m)}${m.levels.length ? ', ' + LEVEL[S.level][0] : ''}${S.lane ? ', ' + t(S.lane) : ''}`); f.setAttribute('aria-expanded', S.open === 'pick');
}
/* หน้าแรก: โลโก้โฮโลแกรม · ปัดเลือกรุ่น · แถบความคิด · แถวค่าย (เลนส์เลื่อนตามนิ้ว)   หน้าสอง: ทุกรุ่น + ค้นหา */
const kin = v => MODELS.filter(m => m.v === v), mlabel = m => m.v ? m.n : mname(m), SLOTS = () => ['', 'claude', 'openai', 'gemini', 'deepseek', S.sixth], onePage = () => S.open === 'pick' && !$('#mlist');
function pickPanel(page) {
  const p = $('#pick > .panel'), x = `<button type="button" class="rb" data-do="close" data-al="close">${ic('x')}</button>`; D = HG = null; clearTimeout(noteT);
  if (page === 'all') { p.innerHTML = `<div class="phead mall"><button type="button" class="rb" data-do="mpage" data-v="" data-al="backm">${ic('left', 22)}</button><span data-t="allmodels"></span>${x}</div><div class="scroll mlist" id="mlist"></div><label class="find low">${ic('search', 19)}<input id="mq" type="search" data-ph="findmodel" data-al="findmodel" autocomplete="off" enterkeyhint="search"></label>`; return drawModels(); }
  p.innerHTML = `<div class="ptop"><span class="lanes" id="lanes"></span><span class="use" id="use"></span><span class="end">${x}</span></div>
<div class="hero"><canvas aria-hidden="true"></canvas><div class="names" id="names" role="radiogroup" data-al="versions"></div></div><p class="mnote" id="mnote" aria-live="polite"></p>
<div class="effort"><div class="dial" id="dial" role="slider" tabindex="0" aria-valuemin="0"><canvas></canvas></div><div class="marks" id="marks"></div></div>
<div class="pfoot"><div class="makers" id="makers" role="radiogroup" data-al="makers"><i class="lens"></i></div><button type="button" class="rb more" data-do="mpage" data-v="all" data-al="allmodels">${ic('search', 21)}</button></div>`;
  drawNames(); drawMakers(); drawEffort(); drawLanes(); note(about());
  HG = hologram($('.hero canvas', p), { look: () => LOOK[mode()], mode, power: () => model().levels.length ? power() : .62, y: 126, size: 146 }); HG.show(model().v || 'auto'); HG.open(22);
}
function note(a) { const e = $('#mnote'), s = Array.isArray(a) ? a[L === 'th' ? 0 : 1] : a; if (!e || e.textContent === s) return; e.textContent = s; if (!calm.matches) e.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'ease-out' }); }
const about = (m = model()) => m.shaky ? t('shaky') : m.note;
/* ชื่อรุ่น: เลื่อนแบบแถบโหมดของกล้อง ตัวที่อยู่กลาง = ตัวที่เลือก */
let nmBusy = 0;
function drawNames(way = 0) {
  const h = $('#names'), m = model(), l = kin(m.v); h.innerHTML = l.map(k => `<button type="button" role="radio" class="nmb" data-do="ver" data-id="${k.id}" aria-checked="${k === m}" tabindex="${k === m ? 0 : -1}" aria-label="${mname(k)}"><span>${mlabel(k)}</span></button>`).join('');
  const b = $$('.nmb', h); h.style.setProperty('--a', `calc(50% - ${b[0].offsetWidth / 2}px)`); h.style.setProperty('--b', `calc(50% - ${b.at(-1).offsetWidth / 2}px)`); center(false);
  if (way && !calm.matches) h.animate([{ opacity: 0, translate: way * 34 + 'px 0' }, { opacity: 1, translate: '0 0' }], { duration: 360, easing: SPRING });
}
const center = soft => { const h = $('#names'), b = $('.nmb[aria-checked=true]', h); h.style.setProperty('--w', b.offsetWidth / 2 - 6 + 'px'); nmBusy = soft ? performance.now() + 420 : 0; h.scrollTo({ left: b.offsetLeft + b.offsetWidth / 2 - h.clientWidth / 2, behavior: soft && !calm.matches ? 'smooth' : 'instant' }); };
function nearName() { const h = $('#names'), c = h.scrollLeft + h.clientWidth / 2; let n = null, d = 1e9; for (const b of $$('.nmb', h)) { const x = Math.abs(b.offsetLeft + b.offsetWidth / 2 - c); if (x < d) { d = x; n = b; } } return n; }
/* แถวค่าย: ขอบหน้าของเลนส์ไปถึงก่อนขอบหลัง จึงยืดแล้วหดเหมือนหยดน้ำ */
function drawMakers() { const h = $('#makers'); $$('button', h).forEach(b => b.remove()); h.insertAdjacentHTML('beforeend', SLOTS().map(v => { const on = v === model().v, m = kin(v)[0], n = v ? m.maker : mname(m); return `<button type="button" role="radio" data-do="maker" data-v="${v}" aria-checked="${on}" tabindex="${on ? 0 : -1}" aria-label="${n}" title="${n}">${vi(v, 23)}</button>`; }).join('')); lens(SLOTS().indexOf(model().v), 0); }
function lens(i, way) { const e = $('#makers > .lens'); e.dataset.way = way; e.style.setProperty('--a', i); e.style.setProperty('--b', i); }
function drawModels() {
  const q = ($('#mq')?.value || '').trim().toLowerCase(), g = {}; let l = MODELS; if (q) l = l.filter(m => [m.name, m.en, m.maker, ...m.note].join(' ').toLowerCase().includes(q)); l.forEach(m => (g[m.v] ||= []).push(m));
  const row = m => `<button type="button" class="mrow tap" data-do="model" data-id="${m.id}" aria-pressed="${m.id === S.model}"><span class="tx">${mlabel(m)}${q ? `<span class="sub">${m.note[L === 'th' ? 0 : 1]}</span>` : ''}</span>${m.shaky ? `<span class="tagx">${t('shaky1')}</span>` : ''}${m.wallet ? '<span class="tagx">Wallet</span>' : ''}${m.id === S.model ? `<span class="ok">${ic('check', 19)}</span>` : ''}${m.x ? `<span class="x num" aria-label="${t('uselimit')} ${m.x}">×${m.x}</span>` : ''}</button>`;
  $('#mlist').innerHTML = (Object.entries(g).map(([v, a], i) => `<section>${v ? `<h3>${vi(v, 18)}<span>${a[0].maker}</span>${i === (g[''] ? 1 : 0) ? `<small>${t('uselimit')}</small>` : ''}</h3>` : ''}${a.map(m => m.v ? row(m) : row(m).replace('<span class="tx">', `${vi('', 18)}<span class="tx">`)).join('')}</section>`).join('') || `<p class="empty">${t('nomodel')}</p>`) + `<div class="sep"></div>${it('doc:prices', 'tag', t('pricing'), '', '', 'more')}`;
}
function drawEffort() {
  const m = model(), has = m.levels.length > 0, i = m.levels.indexOf(S.level), lv = LEVEL[S.level], b = BAR[S.level] ?? 0, el = $('#dial'); if (!el) return;
  const n = has ? Math.min(5, Math.max(1, Math.round((b + m.cost) / 2) + (S.lane === 'ultra' ? 1 : 0))) : m.cost; $('#use').innerHTML = `<span class="what">${t(m.wallet ? 'usewallet' : 'uselimit')}</span> ${pips(n)}<span class="sr">${n}/5</span>`;
  el.parentElement.classList.toggle('none', !has); el.tabIndex = has ? 0 : -1; el.setAttribute('aria-disabled', !has); if (!has) { $('#marks').innerHTML = `<p>${t('noeffort')}</p>`; return; }
  el.setAttribute('aria-label', t('effort')); el.setAttribute('aria-valuemax', m.levels.length - 1); el.setAttribute('aria-valuenow', i); el.setAttribute('aria-valuetext', lv[0]);
  $('#marks').innerHTML = m.levels.map(v => `<button type="button" tabindex="-1" data-do="level" data-v="${v}" aria-pressed="${v === S.level}">${LEVEL[v][0]}</button>`).join('');
  if (!D) { D = dial(el, { levels: m.levels, value: S.level, look: () => LOOK[mode()], onInput: v => { S.level = v; drawEffort(); drawPick(); note([LEVEL[v][1], LEVEL[v][2]]); HG?.wake(); F.wake(.7); R.wake(); } }); D.id = m.id; } else if (D.id !== m.id) { D.id = m.id; D.load(m.levels, S.level); }
}
/* ช่อง Ultra fast / Fewer refusals: มีเฉพาะบางรุ่น ปิดอยู่ = ไอคอน เปิดอยู่ = ไอคอนกับชื่อ */
function drawLanes(ask) {
  const m = model(), p = $('#pick > .panel'); $('.ask', p)?.remove(); p.toggleAttribute('data-ask', !!ask); $('#lanes').innerHTML = [['ultra', 'bolt'], ['refuse', 'open']].filter(([k]) => m[k]).map(([k, i]) => `<button type="button" class="lanb" data-do="lane" data-v="${k}" aria-pressed="${S.lane === k}" aria-label="${t(k)}" title="${t(k)}">${ic(i, 20)}<b>${t(k)}</b></button>`).join('');
  if (ask) { p.insertAdjacentHTML('beforeend', `<div class="ask"><p>${t('askrefuse')}</p><div class="duo"><button type="button" class="btn" data-do="lane" data-v="">${t('cancel')}</button><button type="button" class="btn ink" data-do="lane" data-v="refuse!">${t('accept')}</button></div></div>`); $('.ask .btn', p).focus({ preventScroll: true }); }
}
function setModel(id, quiet) {
  const m = model(id), was = model(); if (m === was) return; const hop = m.v !== was.v, o = SLOTS(), l = kin(m.v); S.model = id; S.last[m.v] = id; if (m.levels.length && !m.levels.includes(S.level)) S.level = m.def; if (!m[S.lane]) S.lane = ''; if (!o.includes(m.v)) S.sixth = m.v;
  drawPick(); drawModes(); F.wake(.7); if (!onePage()) return;
  const way = hop ? Math.sign(o.indexOf(m.v) - o.indexOf(was.v)) || 1 : Math.sign(l.indexOf(m) - l.indexOf(was));
  if (hop) { drawNames(way); $$('#makers button').forEach(b => { const on = b.dataset.v === m.v; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); lens(o.indexOf(m.v), way); } else $$('#names .nmb').forEach(b => { const on = b.dataset.id === id; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; if (on) $('#names').style.setProperty('--w', b.offsetWidth / 2 - 6 + 'px'); });
  HG.show(m.v || 'auto', way); HG.pull(way); drawEffort(); drawLanes(); note(about());
}

/* ── วงกลมขวาบน ── */
const left = () => Math.round(100 - S.used), pct = c => (c / 10).toFixed(1); // ลิมิตรายเดือน · หนึ่งข้อความใช้ราว 0.1 ถึง 0.6%
const meterHTML = () => { const l = left(); return `<div class="meter ${l <= 20 ? 'low' : ''}"><div><span>${t('month')}</span><b class="num">${l}%</b></div>${bar(l / 100)}<small><span>${t('reset', S.resetIn[L === 'th' ? 0 : 1])}</span><span>Pro · Wallet ${money0(S.wallet)}</span></small></div>`; };
function drawRing() {
  const f = $('#ring > .face'), l = left(); f.classList.toggle('low', l <= 20); f.innerHTML = gauge(l / 100) + (l <= 20 ? `<span class="pc num">${l}%</span>` : ic('dots', 20)); f.setAttribute('aria-label', t('ring', l)); f.title = t('ring', l); f.setAttribute('aria-expanded', S.open === 'ring');
}
function ringPanel() {
  if (here().ring) return here().ring(); const talk = S.scene === 'talk', c = S.chat && chatOf(S.chat);
  $('#ring > .panel').innerHTML = `<div class="phead"><span>${t('limit')}</span><button type="button" class="rb" data-do="close" data-al="close">${ic('x')}</button></div><div class="scroll">
${meterHTML()}
<div class="duo"><button type="button" class="btn" data-do="doc" data-v="topup">${ic('wallet', 18)}${t('topup')}</button><button type="button" class="btn" data-do="doc" data-v="plans">${t('upgrade')}</button></div>
${talk ? `<div class="sep"></div><div class="lbl">${esc(c?.n || S.title || t('untitled'))}</div><div class="quad">${[['share', 'share'], ['bookmark', 'star'], ['rename', 'pen'], ['move', 'folder']].map(([k, i]) => `<button type="button" class="tap" data-do="${k === 'share' ? 'share' : 'todo'}" data-n="${t(k)}">${ic(i)}${t(k)}</button>`).join('')}</div>
${it('todo', 'activity', t('context'), t('ctxsub'), `<b style="font-weight:600;color:var(--ink)">${t('compact')}</b>`)}${it('todo', 'filetext', t('instr'))}${it('todo', 'plug', t('conn'), [...S.conn].map(k => t('c_' + k)).join(', ') || t('connnone'))}${it('todo', 'tag', t('cost'), t('costsub'))}${it('todo', 'download', t('exportc'), t('exportsub'))}<div class="sep"></div>${it('todo', 'box', t('archive'))}${it('delthis', 'trash', t('del'), '', '', 'danger')}` : `<div class="sep"></div>${it('todo', 'refresh', t('buyreset'))}${it('doc:account', 'activity', t('history'))}<p style="font-size:13px;line-height:1.6;color:var(--quiet);padding:6px 14px 14px">${t('limitnote')}</p>`}</div>`;
}

/* ── เกาะซ้าย ── */
const side = $('#side'); side.tabIndex = -1;
function drawSide() {
  const b = $('.sidein', side);
  if (S.view === 'account') { b.innerHTML = accountHTML(); text(b); return; }
  b.innerHTML = `<div class="shead">${S.find ? `<label class="find">${ic('search', 19)}<input id="q" type="search" data-ph="searchph" data-al="search" autocomplete="off" enterkeyhint="search" value="${esc(S.q || '')}"></label><button type="button" class="rb" data-do="find" data-al="close">${ic('x')}</button>` : `<button type="button" class="rb" data-do="fold" data-al="fold" aria-expanded="true">${ic('side')}</button><span class="logo">${logo(24)}Kyber</span><button type="button" class="rb" data-do="find" data-al="search">${ic('search')}</button>`}</div>
${S.find ? '' : `<div class="nav" role="group" aria-label="${t('sections')}">${[['chat', 'msg'], ['code', 'code'], ['dex', 'users']].map(([k, i]) => `<button type="button" class="it tap"${(here().at?.() || S.page) === k ? ' aria-current="page"' : ''} data-do="page" data-v="${k}">${ic(i)}<span class="tx">${t(k)}</span></button>`).join('')}</div><div class="sep"></div>
${here().top ? here().top() : `<div class="nav wide" style="flex-direction:column"><button type="button" class="it tap" data-do="new">${ic('newchat')}<span class="tx">${t('newchat')}</span></button></div><div class="trio">${[['workspace', 'folder'], ['artifacts', 'layers'], ['bookmarks', 'star']].map(([k, i]) => `<button type="button" class="tap" data-do="doc" data-v="${k}">${ic(i, 19)}${t(k)}</button>`).join('')}</div>`}`}
<div id="list"></div>
<div class="sfoot">${S.sel ? `<div style="display:flex;align-items:center;gap:6px;padding-inline-start:10px"><span style="flex:1;font-weight:600;white-space:nowrap" id="seln" role="status"></span><button type="button" class="act" data-do="selall">${t('all')}</button><button type="button" class="act" style="color:var(--red)" data-do="seldel">${ic('trash', 18)}</button><button type="button" class="btn ink" style="flex:none" data-do="seldone">${t('done')}</button></div>` : `<div style="display:flex;gap:6px;align-items:center"><button type="button" class="me tap" data-do="account"><span class="av">${MEA()}</span><span class="tx"><b>${ME()}</b><small>Pro · Wallet ${money0(S.wallet)}</small></span></button><button type="button" class="btn ink narrow" style="flex:none" data-do="new">${ic(here().newIcon || 'newchat', 19)}${t(here().newKey || 'newchat')}</button></div>`}</div>`;
  text(b); drawList();
}
const near = (s, q) => { const i = s.toLowerCase().indexOf(q); if (i < 18) return s; let n = 0; const w = words(s); for (let k = 0; k < w.length; k++) { if (n >= i - 12) return '…' + w.slice(k).join('').trimStart(); n += w[k].length; } return s; };
function drawList() {
  const el = $('#list'); if (!el) return; if (here().list && !(S.find && S.page === 'doc')) return here().list(el); const q = (S.q || '').trim().toLowerCase(), hit = s => { const i = s.toLowerCase().indexOf(q); return i < 0 ? '' : esc(s.slice(0, i)) + `<mark>${esc(s.slice(i, i + q.length))}</mark>` + esc(s.slice(i + q.length)); };
  const row = (c, title, sub) => `<div class="chat${c.id === S.chat && !S.sel ? ' on' : ''}"><button type="button" class="tap" data-do="${S.sel ? 'tick' : 'chat'}" data-id="${c.id}"${S.sel ? ` role="checkbox" aria-checked="${S.sel.has(c.id)}"` : ''}>${S.sel ? `<span class="box">${ic('check', 15)}</span>` : ''}<span style="flex:1;min-width:0"><span class="nm" style="display:block">${title || esc(c.n)}</span>${sub ? `<span class="in">${sub}</span>` : ''}</span>${c.g === 'run' && !q ? `<canvas class="strip" data-strip></canvas>` : c.i ? ic(c.i, 17) : ''}</button>${S.sel ? '' : `<button type="button" class="rb more" data-do="rowmenu" data-id="${c.id}" aria-haspopup="menu" aria-label="${t('more')}: ${esc(c.n)}">${ic('dots', 19)}</button>`}</div>`;
  let h = '';
  if (q) { const a = CHATS.filter(c => hit(c.n)), b = CHATS.filter(c => !hit(c.n) && hit(c.x)); h = (a.length ? `<div class="lbl">${t('byname')}</div>${a.map(c => row(c, hit(c.n))).join('')}` : '') + (b.length ? `<div class="lbl">${t('intext')}</div>${b.map(c => row(c, '', hit(near(c.x, q)))).join('')}` : '') || `<p class="empty">${t('nofound', esc(S.q))}</p>`; } else {
    const g = (k, l) => { const a = CHATS.filter(c => c.g === k); return a.length ? `<div class="lbl">${t(l)}</div>${a.map(c => row(c)).join('')}` : ''; };
    h = g('run', 'running') + g('pin', 'pinned') + `<div class="lbl">${t('folders')}</div>` + FOLDERS.map(f => { const o = S.cards.has(f.id); return `<div class="fold"${o ? ' data-open' : ''}><button type="button" class="it tap" data-do="folder" data-id="${f.id}" aria-expanded="${o}">${ic('folder')}<span class="tx">${f.n}</span><span class="car">${ic('right', 17)}</span></button>${o ? `<div class="kids">${CHATS.filter(c => c.f === f.id).map(c => row(c)).join('')}</div>` : ''}</div>`; }).join('') + g('today', 'today') + g('week', 'week');
  }
  el.innerHTML = h; $$('[data-strip]', el).forEach(c => strip(c, { look: () => LOOK[mode()], power: () => .8 }).run(true)); const n = $('#seln'); if (n && S.sel) n.textContent = t('selected', S.sel.size);
}
const ME = () => L === 'th' ? 'มะปราง' : 'Maprang', MEA = () => L === 'th' ? 'ม' : 'M';
const accountHTML = () => `<div class="shead"><button type="button" class="rb" data-do="account" data-al="back">${ic('undo')}</button><span class="logo" style="padding:0">${t('account')}</span></div><div class="scroll" style="flex:1">
<div class="me" style="padding-block:6px 10px"><span class="av">${MEA()}</span><span class="tx"><b>${ME()}</b><small>Pro · Wallet ${money0(S.wallet)}</small></span></div>
<div class="lbl">${t('theme')}</div><div style="padding:0 4px">${seg('theme', [['light', t('light')], ['dark', t('dark')], ['auto', t('auto')]], S.theme)}</div><div class="lbl">${t('glassq')}</div><div style="padding:0 4px">${seg('glass', [['auto', t('g_auto')], ['frost', t('g_frost')], ['solid', t('g_solid')]], S.glass)}</div><div class="lbl">${t('lang')}</div><div style="padding:0 4px 8px">${seg('lang', [['th', 'ไทย'], ['en', 'English']], L)}</div><div class="sep"></div>
${[['gear', 'settings', 'doc:account'], ['wallet', 'topup', 'doc:topup'], ['sparkles', 'plans', 'doc:plans'], ['tag', 'prices', 'doc:prices'], ['terminal', 'api', 'doc:api'], ['monitor', 'desktop', 'todo']].map(([i, k, a]) => it(a, i, t(k))).join('')}<div class="sep"></div>${[['msg', 'admin'], ['alert', 'bug'], ['book', 'help']].map(([i, k]) => it('todo', i, t(k))).join('')}${it('doc:home', 'logout', t('logout'))}</div>`;
const behind = (on, keep) => { for (const e of stage.children) if (e !== keep && !/^(scrim|pop|toast)$/.test(e.id)) e.inert = on; };
function drawer(on) { side.classList.toggle('in', on); $('#scrim').classList.toggle('in', on); behind(on, side); if (on) side.focus({ preventScroll: true }); else if (side.contains(document.activeElement) || document.activeElement === document.body) $('#menu > .face').focus({ preventScroll: true }); }
function shift(change) { // เนื้อหาย้ายที่เพราะเกาะซ้ายหรือ Canvas เปิดปิด: ทุกชิ้นเลื่อนจากที่เดิมไปที่ใหม่พร้อมกัน
  const a = [$('#pick'), dock, thread, $('#hello'), $('#ring'), $('#doc')].map(e => [e, e.getBoundingClientRect().x]); change(); if (calm.matches) return;
  for (const [e, x] of a) { const dx = x - e.getBoundingClientRect().x; if (Math.abs(dx) > 1) e.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 460, easing: SPRING }); }
}
function fold(on) { // คอม: เกาะซ้ายหดเป็นปุ่มกลมที่มุมเดิม และเนื้อหาเลื่อนมากลางจอ
  const m = $('#menu'), a = (on ? side : m).querySelector('.plate').getBoundingClientRect(); shift(() => root.classList.toggle('folded', on)); morph(on ? m : side, () => {}, a); if (S.scene === 'new') F.lay(); $(on ? '#menu > .face' : '#side [data-do=fold]')?.focus({ preventScroll: true });
}

/* ── ช่องพิมพ์ ── */
const say = $('#say');
function drawGo() { const b = $('#go'), has = say.value.trim() || S.clips.length, k = S.page === 'doc' ? 'send' : S.job ? has ? 'queue' : 'stop' : has ? 'send' : 'voice'; if (b.dataset.k !== k) { b.dataset.k = k; b.innerHTML = ic({ queue: 'clock', stop: 'halt', send: 'send', voice: 'wave' }[k], k === 'send' ? 23 : 22); } b.setAttribute('aria-label', t(k)); b.title = t(k); }
function grow() { say.style.height = '44px'; const h = Math.min(188, say.scrollHeight); say.style.height = Math.max(44, h) + 'px'; say.style.overflowY = say.scrollHeight > 190 ? 'auto' : 'hidden'; }
/* เมนูปุ่มบวก: ไอคอนกับชื่อ ไม่มีคำอธิบาย ไม่มีสวิตช์ · เลือกแล้วเมนูปิด ไอคอนย้ายไปอยู่ข้างปุ่มบวก · ลึกได้ชั้นเดียว */
const TOOL = { web: 'globe', deep: 'deep', image: 'brush' }, CONN = ['google', 'notion', 'canva', 'github'], tray = $('#tray'), traym = $('#traym');
function plusPanel(page) {
  const row = (act, icon, label, v = '', on, end = '') => `<button type="button" class="it tap" role="${on == null ? 'menuitem' : 'menuitemcheckbox'}"${on == null ? '' : ` aria-checked="${on}"`} data-do="${act}" data-v="${v}">${icon ? ic(icon, 22) : `<span class="tick">${on ? ic('check', 19) : ''}</span>`}<span class="tx">${label}</span>${icon && on ? ic('check', 19) : end}</button>`, sep = '<div class="sep" role="separator"></div>';
  traym.innerHTML = here().plus && page !== 'conn' ? here().plus(page, row, sep) : page === 'conn'
    ? `<button type="button" class="it tap head" role="menuitem" data-do="sub" data-v="">${ic('left', 19)}<span class="tx">Connectors</span></button>${sep}${CONN.map(k => row('conn', '', t('c_' + k), k, S.conn.has(k))).join('')}${sep}<button type="button" class="it tap" role="menuitem" data-do="todo" data-n="${t('managec')}">${ic('gear', 19)}<span class="tx">${t('managec')}</span></button>`
    : (touch.matches ? [['camera', 'camera'], ['photos', 'image'], ['files', 'doc']].map(([k, i]) => row('attach', i, t(k), k)).join('') : row('attach', 'clip', t('addfiles'), 'files')) + sep
      + Object.keys(TOOL).map(k => row('tool', TOOL[k], t(k), k, k === 'web' ? S.web : S.mode === k)).join('') + row('sub', 'plug', t('connectors'), 'conn', null, ic('right', 17));
  $$('.it', traym).forEach((e, i, l) => e.style.setProperty('--i', l.length - i));
}
let slashAt = 0;
function slashPanel() { const q = say.value.slice(1).toLowerCase(), l = SLASH.filter(s => s.join(' ').toLowerCase().includes(q)); slashAt = clamp(slashAt, 0, Math.max(0, l.length - 1)); $('#dock > .panel').innerHTML = `<div class="lbl" style="padding-top:4px">Skills, prompts, commands</div>${l.map((s, i) => `<button type="button" class="it tap${i === slashAt ? ' on' : ''}" data-do="slash" data-i="${i}">${ic(s[2][0] === '/' ? 'terminal' : 'sparkles')}<span class="tx">${s[L === 'th' ? 0 : 1]}</span><kbd>${s[2]}</kbd></button>`).join('') || `<p class="empty">${t('nofound', esc(say.value))}</p>`}<div class="sep" style="margin-bottom:0"></div>`; $('#dock > .panel').setAttribute('aria-label', 'Skills'); }
const offName = k => { const n = t(k); return t('turnoff', L === 'th' && /^[A-Z]/.test(n) ? ' ' + n : n); };
function drawModes() {
  const x = i => `<button type="button" class="rb" data-do="unclip" data-v="${i}" aria-label="${t('remove')}">${ic('x', 17)}</button>`, el = $('#clips');
  el.innerHTML = S.clips.map((f, i) => f.i === 'image' ? `<div class="shot${f.x2 ? ' x2' : ''}${f.x2 === 1 ? ' now' : ''}"><button type="button" class="im" data-do="shotmenu" data-v="${i}" aria-haspopup="menu" aria-label="${t('photoopt', esc(f.n))}">${SHOP}</button>${x(i)}</div>` : `<div class="clip">${ic(f.i, 18)}<span>${esc(f.n)}</span>${x(i)}</div>`).join(''); el.hidden = !S.clips.length;
  $('#ons').innerHTML = [S.web && 'web', S.mode].filter(Boolean).map(k => `<button type="button" class="on1" data-do="off" data-v="${k}" title="${offName(k)}" aria-label="${offName(k)}">${ic(TOOL[k], 20)}${ic('x', 18)}</button>`).join(''); hint(); drawGo();
}
const pickIcon = b => { b.classList.add('gone'); return $('.ic', b).getBoundingClientRect(); };
function fly(from, el) { if (from && el && !calm.matches) { const b = el.getBoundingClientRect(); el.animate([{ transform: `translate(${from.x + from.width / 2 - b.x - b.width / 2}px,${from.y + from.height / 2 - b.y - b.height / 2}px)`, backgroundColor: 'transparent' }, { transform: 'none' }], { duration: 480, easing: SPRING }); } } // ไอคอนที่เลือกเดินทางจากเมนูไปที่ของมัน
function drawQueue() { const el = $('#queue'); el.hidden = !S.queue.length; el.innerHTML = S.queue.map((q, i) => `<div>${ic('clock', 18)}<span class="nm">${esc(q)}</span><button type="button" class="btn" data-do="qnow" data-i="${i}">${t('q_now')}</button><button type="button" class="rb" data-do="qx" data-i="${i}" aria-label="${t('remove')}">${ic('x', 18)}</button></div>`).join('') + `<small>${t('q_note')}</small>`; }
function drawNotice() { const el = $('#notice'); el.hidden = !S.low; if (S.low) el.innerHTML = `<span class="tx"><b>${t('low', left())}</b>${t('lowsub', S.resetIn[L === 'th' ? 0 : 1])}</span><span class="duo"><button type="button" class="btn" data-do="cheap">${t('cheaper')}</button><button type="button" class="btn" data-do="ring">${t('seelimit')}</button></span>`; }
new ResizeObserver(() => { if (S.open !== 'slash') root.style.setProperty('--dock', dock.offsetHeight + (wide() ? 20 : 8) + 'px'); }).observe(dock);

/* ── เปิดปิดแผง: ทีละหนึ่ง งอกจากปุ่มที่แตะ กลับไปที่ปุ่มเดิม ── */
const WHERE = { pick: ['#pick', () => pickPanel(), '#pick > .face'], ring: ['#ring', ringPanel, '#ring > .face'], plus: ['#tray', () => { tray.dataset.go = ''; plusPanel(); }, '#plus'], slash: ['#dock', slashPanel, '#say'] };
function openPanel(name, byKey) {
  if (S.open === name) return; if (S.open) closePanel(false); hidePop(); setTimeout(probe, 80, 'panel'); const [sel, build, btn] = WHERE[name], isle = $(sel); S.open = name; slim(false); $('#catch').hidden = false;
  morph(isle, () => { isle.classList.add('open'); build(); text(isle); }); $(btn)?.setAttribute('aria-expanded', true); dock.classList.toggle('lift', name === 'plus'); if (name === 'slash') return;
  const p = $(':scope > .panel', isle); (byKey ? $('#makers [aria-checked=true]', p) || $('button,input,[tabindex="0"]', p) : p).focus({ preventScroll: true });
}
function closePanel(back = true) {
  if (!S.open) return; const [sel, , btn] = WHERE[S.open], isle = $(sel), was = S.open; S.open = ''; $('#catch').hidden = true; morph(isle, () => isle.classList.remove('open')); $(btn)?.setAttribute('aria-expanded', false); dock.classList.remove('lift'); if (was === 'pick') { drawPick(); D = null; } if (back && was !== 'slash') $(btn)?.focus({ preventScroll: true }); const f = $(':scope > .face', isle); if (f && !calm.matches) f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 60, fill: 'backwards' });
}

/* ── เมนูเล็กและข้อความแจ้ง ── */
let popFrom = null, popDone = null;
function pop(items, btn, done) {
  const p = $('#pop'), again = popFrom === btn; hidePop(); if (again) return; popFrom = btn; popDone = done; btn.setAttribute('aria-expanded', true); p.innerHTML = items.map(x => x === '-' ? '<div class="sep"></div>' : typeof x === 'string' ? x : it(...x)).join(''); $$('.it', p).forEach(b => b.setAttribute('role', 'menuitem')); p.hidden = false;
  const s = stage.getBoundingClientRect(), b = btn.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, sf = k => 8 + inset(k), x = clamp(b.left - s.x + w > s.width - sf('--sr') ? b.right - s.x - w : b.left - s.x, sf('--sl'), s.width - w - sf('--sr')), dn = b.bottom + 6 + h < s.bottom - sf('--sb'), y = clamp(dn ? b.bottom - s.y + 6 : b.top - s.y - h - 6, sf('--st'), Math.max(sf('--st'), s.height - h - sf('--sb'))); p.style.cssText = `left:${x}px;top:${y}px;--ox:${b.x + b.width / 2 - s.x - x}px;--oy:${dn ? '0px' : h + 'px'}`; $('.it', p).focus({ preventScroll: true });
}
function hidePop() { const p = $('#pop'); if (p.hidden) return; p.hidden = true; popFrom?.setAttribute('aria-expanded', false); if (popFrom?.isConnected && p.contains(document.activeElement)) popFrom.focus({ preventScroll: true }); popFrom = null; }
let tt = 0;
function toast(msg, act, fn) { const e = $('#toast'); clearTimeout(tt); e.hidden = true; e.offsetWidth; e.innerHTML = `<span>${esc(msg)}</span>${act ? `<button type="button">${esc(act)}</button>` : ''}`; e.hidden = false; if (act) $('button', e).onclick = () => { e.hidden = true; fn(); }; tt = setTimeout(() => { e.hidden = true; }, act ? 6500 : 4200); }
const inset = k => parseFloat(getComputedStyle(root).getPropertyValue(k)) || 0; // รอยบากและขีดล่างจอ
const copy = s => { const no = () => toast(t('nocopy')); try { navigator.clipboard.writeText(s).then(() => toast(t('copied')), no); } catch { no(); } };

/* ── บทสนทนา ── */
const thread = $('#thread'), scr = $('#scroll');
const fileHTML = (n, sub) => `<div class="file"><i>CSV</i><span>${esc(n)}<small>${sub}</small></span></div>`;
const WI = { w_chat: 'msg', w_pc: 'laptop', w_cloud: 'cloud' };
// ปุ่มบอกค่าปัจจุบัน + บอกว่าแตะแล้วเปลี่ยนได้: ไอคอน · คำนำ · ค่า · ลูกศร
const pickline = (act, icon, pre, val, tip) => `<button type="button" class="pickline tap" data-do="${act}" aria-haspopup="menu" title="${tip}" aria-label="${tip}: ${val}">${ic(icon, 17)}<span>${pre ? `<span class="pre">${pre} </span>` : ''}<b>${val}</b></span>${ic('down', 16)}</button>`;
const whereBtn = lock => pickline(lock ? 'wherelock' : 'where', WI[S.where], t('wherein'), t(S.where), t('where')), folderBtn = () => { const f = FOLDERS.find(x => x.id === S.folder); return pickline('wfolder', 'folder', f ? t('keepin') : '', f ? f.n : t('nofolder'), t('whichfolder')); };
function titleHTML(n) { return `<header class="title${n ? '' : ' bare'}">${n ? `<h1>${esc(n)}</h1>` : ''}<p>${whereBtn(true)}${folderBtn()}</p></header>`; }
const meta = () => { const p = $('.title p', thread); if (p) p.innerHTML = whereBtn(true) + folderBtn(); };
function addTurn(q, files = '') {
  $$('.turn.last', thread).forEach(e => { e.classList.remove('last'); $('.next', e)?.remove(); $('[data-do=goon]', e)?.remove(); }); const e = document.createElement('article'); e.className = 'turn last';
  e.innerHTML = `<div class="you">${files ? `<div class="files">${files}</div>` : ''}<div class="brow"><div class="youact"><button type="button" class="act" data-do="copyq" data-al="copy">${ic('copy', 17)}</button><button type="button" class="act" data-do="editq">${ic('pen', 17)}<span data-t="edit"></span></button><button type="button" class="act" data-do="todo" data-n="${t('remember')}"><span data-t="remember"></span></button></div>${q ? `<div class="bub">${esc(q)}</div>` : ''}</div></div><div class="ans"></div>`; text(e); thread.append(e); return e;
}
const thinkHTML = (m, sec, key) => `<button type="button" class="think tap" data-do="thought" aria-expanded="false">${vi(m.v, 17)}<b>${mname(m)}</b>${sec ? `<span class="num">${t('thought', sec)}</span>` : ''}<span class="car">${ic('right', 16)}</span></button><div class="thought" hidden><ol>${TOPIC[key].map(x => `<li>${x}</li>`).join('')}</ol></div>`;
const actsHTML = cost => `<div class="acts"><button type="button" class="act" data-do="copya" data-al="copy">${ic('copy', 18)}</button><button type="button" class="act" data-do="rate" data-al="good">${ic('thumbup', 18)}</button><button type="button" class="act" data-do="rate" data-al="bad">${ic('thumbdown', 18)}</button><button type="button" class="act" data-do="again" data-al="again">${ic('refresh', 18)}</button><button type="button" class="act" data-do="ansmenu" data-al="more" aria-haspopup="menu">${ic('dots', 19)}</button><span class="cost num">${t('used', pct(cost))}</span></div>`;
const nextHTML = () => `<div class="next"><div class="lbl" style="padding-inline:4px">${t('next')}</div>${NEXT.map(x => `<button type="button" data-do="next">${ic('right', 17)}${x}</button>`).join('')}</div>`;
function finished(turn, key, { m = model(), sec = 8, cost = 1, web, next } = {}) { const a = $('.ans', turn); turn.dataset.key = key; a.innerHTML = thinkHTML(m, sec, key) + `<div class="md">${ANSWER[key]()}</div>` + (web ? `<button type="button" class="note tap" data-do="todo" data-n="${t('sources')}" style="min-height:44px;margin-top:4px">${ic('globe', 17)}${t('sources')}${ic('right', 15)}</button>` : '') + actsHTML(cost) + (next ? nextHTML() : ''); text(a); }

const seg1 = 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'word' }) : null, words = s => seg1 ? [...seg1.segment(s)].map(x => x.segment) : s.match(/[฀-๿]{1,6}|[^฀-๿]/g) || [];
function plan(html) { // แตกคำตอบเป็นขั้น ๆ: วางกล่องเปล่าเมื่อถึงคิวของมัน แล้วเติมทีละคำ (ภาษาไทยตัดที่ขอบคำ ไม่ตัดกลางคำ)
  const tpl = document.createElement('template'), md = document.createElement('div'), ops = []; tpl.innerHTML = html; text(tpl.content); md.className = 'md';
  (function walk(src, dst) { for (const n of src.childNodes) if (n.nodeType === 3) { if (n.data.trim() || src !== tpl.content) for (const w of words(n.data)) ops.push([dst, w]); } else { const deep = n.matches('svg,button,header,thead,style'), c = n.cloneNode(deep); ops.push([dst, c]); if (!deep) walk(n, c); } })(tpl.content, md); return { md, ops };
}
function run(turn, key, o = {}) { // คิด → เขียน → จบ
  const a = $('.ans', turn), m = model(), think = m.levels.length ? { '': 0, low: 2, medium: 3, on: 3, high: 5, xhigh: 6, max: 8 }[S.level] : 0, job = S.job = { turn, key, sec: 0, phase: 'think', stop: false }; turn.dataset.key = key; R.work(true); drawGo();
  a.setAttribute('aria-busy', true); a.innerHTML = `<div class="run" role="status"><canvas class="pal" aria-hidden="true"></canvas><div class="tx"><b><span data-t="thinking"></span> <span class="num sec"></span></b><div class="topic">${TOPIC[key][0]}</div><canvas class="strip" aria-hidden="true"></canvas></div></div>`; text(a);
  const pal = $('.pal', a), st = strip($('.strip', a), { look: () => LOOK[mode()], power: () => Math.max(.35, power()) }); st.run(true); let mood = 'think'; mascot(pal, () => ({ id: 'crystal', m: mood, p: power() }));
  if (o.from && !calm.matches) { const b = pal.getBoundingClientRect(), f = o.from, k = f.width / b.width; pal.animate([{ transform: `translate(${f.x - b.x}px,${f.y - b.y}px) scale(${k})` }, { transform: 'none' }], { duration: 820, easing: SPRING, fill: 'backwards' }); pal.style.transformOrigin = '0 0'; }
  let made = null; const P = { get md() { return (made ||= plan(ANSWER[key]())).md; }, get ops() { return (made ||= plan(ANSWER[key]())).ops; } }, hold = o.hold, t0 = performance.now(), need = Math.max(think, .7) * 1000 + (o.from ? 500 : 0); let i = 0, last = t0, owe = 0;
  setTimeout(() => S.job === job && P.md, 1250); const clean = () => { if (made) $$('.hot', P.md).forEach(x => x.replaceWith(x.textContent)); made?.md.normalize(); };
  job.end = how => { if (S.job !== job) return; S.job = null; st.run(false); R.work(false); a.removeAttribute('aria-busy'); clearTimeout(job.tm); if (job.phase === 'think') { a.innerHTML = thinkHTML(m, job.sec, key); } setTimeout(clean, 800);
    if (how === 'stop') { const n = document.createElement('div'); n.className = 'note'; n.style.flexWrap = 'wrap'; n.innerHTML = `<span data-t="stopped"></span><button type="button" class="btn" style="flex:none;min-height:40px" data-do="goon"><span data-t="goon"></span></button>`; text(n); a.append(n); turn._more = () => { n.remove(); S.job = job; job.stop = false; job.phase = 'write'; if (!P.md.isConnected) a.append(P.md); R.work(true); drawGo(); last = performance.now(); requestAnimationFrame(write); }; } else { const c = o.cost || Math.max(1, Math.round(m.cost * .4)); S.used = Math.min(97, S.used + c / 10); a.insertAdjacentHTML('beforeend', actsHTML(c)); text(a); R.flash(); drawRing(); }
    if (S.title === t('untitled') || !S.title) S.title = ''; drawGo(); downBtn(); if (S.queue.length && how !== 'stop') { const q = S.queue.shift(); drawQueue(); setTimeout(() => send(q, true), 500); } };
  function write(ms) {
    if (S.job !== job || job.stop) return; owe += Math.min(80, ms - last) / 1000 * 46; last = ms;
    for (; owe >= 1 && i < P.ops.length; i++) { const [dst, n] = P.ops[i], code = dst.closest('pre,table'); owe -= typeof n === 'string' ? code ? .25 : n.trim() ? 1 : .2 : 0; if (typeof n !== 'string') dst.append(n); else if (code || calm.matches || !n.trim()) dst.append(n); else { const s = document.createElement('span'); s.className = 'hot'; s.textContent = n; dst.append(s); if (i % 40 === 0) $$('.hot', P.md).slice(0, -60).forEach(x => x.replaceWith(x.textContent)); } }
    if (i >= P.ops.length) return job.end('done'); requestAnimationFrame(write); downBtn();
  }
  const tick = () => { if (S.job !== job || job.phase !== 'think') return; const s = (performance.now() - t0) / 1000; job.sec = Math.max(1, Math.round(s)); const e = $('.sec', a); if (e) e.textContent = s < 1 ? '' : t('secs', Math.floor(s)); const tp = $('.topic', a), k = TOPIC[key][Math.min(TOPIC[key].length - 1, Math.floor(s / Math.max(1.4, think / TOPIC[key].length)))]; if (tp && tp.textContent !== k) { tp.textContent = k; tp.classList.remove('in-a'); tp.offsetWidth; tp.classList.add('in-a'); } if (hold === 'think' || s * 1000 < need) { job.tm = setTimeout(tick, 200); return; } mood = 'done'; job.tm = setTimeout(() => { if (S.job !== job) return; job.phase = 'write'; st.run(false); a.innerHTML = thinkHTML(m, think ? job.sec : 0, key); a.append(P.md); last = performance.now(); requestAnimationFrame(write); }, calm.matches ? 0 : 520); };
  tick(); return job;
}
function stop() { const j = S.job; if (!j) return; j.stop = true; j.end('stop'); say.focus({ preventScroll: true }); }
function toTurn(e, smooth) { const y = e.offsetTop - (wide() ? 76 : 68) - inset('--st'); scr.scrollTo({ top: Math.max(0, y), behavior: smooth && !calm.matches ? 'smooth' : 'instant' }); }
function guess(q) { for (const k of ['promo', 'rain', 'sign', 'sales']) if (q === ASK[k]) return k; return 'any'; }

function send(q, queued) {
  q = (q ?? say.value).trim(); const files = S.clips; if (!q && !files.length) return; if (S.job) { S.queue.push(q); say.value = ''; grow(); drawQueue(); drawGo(); return; }
  if (S.open) closePanel(false); if (here().send) return here().send(q, files, queued); const first = S.scene === 'new', a = say.getBoundingClientRect(), hero = first && $('#hero').getBoundingClientRect(); if (first) { S.title = !q ? files[0]?.n || t('untitled') : q.length > 34 ? words(q).reduce((s, w) => (s + w).length <= 32 ? s + w : s, '') : q; S.chat = ''; thread.innerHTML = titleHTML(''); text(thread); toTalk(); }
  const e = addTurn(q, files.map(f => f.i === 'image' ? `<div class="shot big">${SHOP}</div>` : f.i === 'filetext' ? `<div class="file"><i>CSV</i><span>${esc(f.n)}</span></div>` : `<div class="clip" style="padding-inline-end:14px">${ic(f.i, 17)}<span>${esc(f.n)}</span></div>`).join('')), b = $('.bub', e); if (!queued) { say.value = ''; S.clips = []; grow(); drawModes(); }
  e.classList.add('fresh'); $('.title.bare', thread)?.classList.toggle('in-a', first);
  toTurn(first ? thread : e, !first); if (!calm.matches && !queued) { const r = b.getBoundingClientRect(); b.animate([{ transform: `translate(${a.x - r.x - 12}px,${a.y - r.y}px)`, backgroundColor: 'transparent' }, { transform: 'none' }], { duration: first ? 620 : 480, easing: 'cubic-bezier(.22,.8,.3,1)' }); }
  if (touch.matches) say.blur(); run(e, guess(q), { from: hero }); drawList(); drawRing();
}
/* ช่วงเวลาหลักของดีไซน์: แสงทั้งจอหดกลับเข้าช่องพิมพ์ / แผ่ออกมาใหม่ */
function toTalk() { S.scene = root.dataset.scene = 'talk'; F.to(0, 1); setTimeout(() => { if (S.scene === 'talk') $('#hello').hidden = true; }, 420); setTimeout(() => S.scene === 'talk' && Glass.mood('calm'), calm.matches ? 0 : 640); }
function toNew(fast, place) {
  here().leave?.();
  if (S.job) { S.job.stop = true; clearTimeout(S.job.tm); S.job = null; R.work(false); } const was = S.scene, go = () => { $('#hello').hidden = false; S.scene = root.dataset.scene = 'new'; S.chat = ''; S.title = ''; S.where = place || 'w_chat'; thread.innerHTML = ''; thread.classList.remove('gone'); scr.scrollTop = 0; field.classList.remove('off'); drawHello(); drawList(); drawRing(); drawGo(); $('#down').hidden = true; slim(false); R.wake(); Glass.mood('clear'); F.lay(); F.to(1, fast ? .01 : 1.15); };
  closeCanvas(); if (was === 'talk' && !calm.matches && !fast) { thread.classList.add('gone'); setTimeout(go, 160); } else go();
}
function drawHello() { $('#extra').innerHTML = ''; if (here().hello) return here().hello(); $('#hello h1').innerHTML = `<span>${HELLO[S.hello][L === 'th' ? 0 : 1]}</span>`; $('.where').innerHTML = whereBtn() + folderBtn(); }
mascot($('#hero'), () => ({ id: 'crystal', m: 'idle', p: power() }));

/* เลื่อนอ่านบนมือถือ: แถบย่อเอง แตะหรือเลื่อนกลับก็ขยาย */
let y0 = 0;
const hint = () => { say.placeholder = here().hint ? here().hint() : root.classList.contains('slim') ? 'ถามต่อ' : S.mode === 'image' ? 'อยากได้ภาพแบบไหน' : S.mode === 'deep' ? 'ค้นลึกเรื่องอะไรดี' : S.web ? 'ถามแล้วค้นเว็บให้' : innerWidth < 420 ? 'พิมพ์คำถาม · / ใช้ Skill' : 'พิมพ์คำถาม · พิมพ์ / เพื่อใช้ Skill'; }, slim = v => { root.classList.toggle('slim', v); hint(); };
let moved = false; for (const [k, f] of [['wheel', () => true], ['touchmove', () => true], ['pointerdown', e => e.target === scr], ['keydown', e => /^(Arrow(Up|Down)|Page|Home|End| )/.test(e.key)]]) scr.addEventListener(k, e => { if (f(e)) moved = true; }, { passive: true });
const downBtn = () => { $('#down').hidden = S.scene !== 'talk' || S.page === 'doc' || scr.inert || !moved && !S.job || scr.scrollHeight - scr.scrollTop - scr.clientHeight < 260; };
const under = () => root.classList.toggle('under', scr.scrollTop > 8);
scr.addEventListener('scroll', () => { if (scr.inert) return; const y = scr.scrollTop, d = y - y0; under(); probe('scroll'); if (Math.abs(d) > 14) { if (!wide() && S.scene === 'talk' && S.page !== 'doc') slim(d > 0 && moved && y > 90 && !say.value && !S.clips.length && !S.queue.length && !S.low && !S.job && document.activeElement !== say); y0 = y; } downBtn(); hideQuote(); }, { passive: true });

/* เลือกข้อความในคำตอบ → ถามต่อจากตรงนั้น */
const hideQuote = () => { $('#quote').hidden = true; };
document.addEventListener('pointerup', e => setTimeout(() => { const s = getSelection(), x = s.toString().trim(), n = s.anchorNode?.parentElement?.closest('.md'); if (!x || !n || e.target.closest?.('#quote')) return hideQuote(); const r = s.getRangeAt(0).getBoundingClientRect(), p = stage.getBoundingClientRect(), q = $('#quote'); q.innerHTML = ['explain', 'translate', 'askon'].map(k => `<button type="button" class="tap" data-do="quote" data-v="${k}">${t(k)}</button>`).join(''); q.hidden = false; q.style.left = clamp(r.x + r.width / 2 - q.offsetWidth / 2 - p.x, 8, p.width - q.offsetWidth - 8) + 'px'; q.style.top = clamp(r.bottom - p.y + 8, 60, p.height - 60) + 'px'; q._x = x; }, 10));

/* Canvas */
let cvFrom = null; // ปิดแล้วโฟกัสกลับไปที่การ์ดหรือปุ่มที่เปิด
function openCanvas() { const c = $('#canvas'); if (c.hidden) cvFrom = document.activeElement; c.innerHTML = `<header><b>กราฟยอดขาย</b><button type="button" class="rb" data-do="copycode" data-al="copy">${ic('copy')}</button><button type="button" class="rb" data-do="todo" data-n="${t('download')}" data-al="download">${ic('download')}</button><button type="button" class="rb" data-do="todo" data-n="${t('share')}" data-al="share">${ic('share')}</button><button type="button" class="rb" data-do="closecanvas" data-al="close">${ic('x')}</button></header><div class="bar2">${seg('cv', [['p', t('preview')], ['c', 'Code']], 'p')}<span>${t('versions')}</span></div><div class="body"></div>`; text(c); const was = c.hidden; if (was) { c.hidden = false; if (wide()) shift(() => { root.classList.add('canvas'); if (innerWidth < 1200 && !root.classList.contains('folded')) { root.classList.add('folded'); c.dataset.folded = ''; } }); else behind(true, c); } /* จอกลาง: พับเกาะซ้ายให้ก่อน ที่คุยจะได้ไม่แคบ ปิด Canvas แล้วกางคืน */ drawPlot(); if (!was) return; if (!calm.matches) c.animate([{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: SPRING }); $('[data-do=closecanvas]', c).focus({ preventScroll: true }); }
const drawPlot = () => { const b = $('#canvas .body'); if (b && !$('#canvas').hidden && $('#canvas [data-v=p]').getAttribute('aria-pressed') === 'true') b.innerHTML = plot(b.clientWidth - 36, .92, Math.max(300, Math.min(470, b.clientHeight - 60))); };
function closeCanvas() { const c = $('#canvas'); if (c.hidden) return; const mine = c.contains(document.activeElement) || document.activeElement === document.body; if (root.classList.contains('canvas')) shift(() => { c.hidden = true; root.classList.remove('canvas'); if ('folded' in c.dataset) { delete c.dataset.folded; root.classList.remove('folded'); } }); else { c.hidden = true; behind(false); } if (mine && cvFrom?.isConnected) cvFrom.focus({ preventScroll: true }); cvFrom = null; }

/* ── คำสั่งทั้งหมด ── */
const PLACES = ['w_chat', 'w_pc', 'w_cloud'];
function goPage(p, quiet) { // แชต Code Dex ใช้แก้ว ช่องพิมพ์ และแสงชุดเดียวกัน เปลี่ยนเฉพาะเนื้อหา
  if (S.job) { S.job.stop = true; clearTimeout(S.job.tm); S.job = null; R.work(false); } here().leave?.(); S.page = root.dataset.page = p; S.find = false; S.q = ''; S.sel = null; S.view = 'list'; if (quiet) return; toNew(true); drawAll(); location.hash.slice(1) !== p && history.replaceState(null, '', '#' + (p === 'chat' ? 'new' : p));
  if (!calm.matches) for (const e of [$('#hello'), $('#list')]) e?.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 420, easing: SPRING });
  dispatchEvent(new CustomEvent('v1scene', { detail: p === 'chat' ? 'new' : p }));
}
const openDoc = (k, o) => window.Doc ? Doc.open(k, o) : toast(t('nomock', t(k)));
function newChat(place) { if (!wide() && side.classList.contains('in')) drawer(false); if (S.open) closePanel(false); if (S.page === 'doc') return goPage(here().home?.() || 'chat'); S.hello = (S.hello + 1) % HELLO.length; toNew(false, place); if (!touch.matches) say.focus({ preventScroll: true }); }
const todo = b => { if (S.open) closePanel(false); hidePop(); toast(t('nomock', b.dataset.n || b.textContent.trim())); };
const ACT = {
  todo, page: b => { if (!wide() && side.classList.contains('in')) drawer(false); goPage(b.dataset.v); }, doc: b => { if (S.open) closePanel(false); hidePop(); if (!wide() && side.classList.contains('in')) drawer(false); openDoc(b.dataset.v, { to: b.dataset.to, plan: b.dataset.plan }); }, menu: () => wide() ? fold(false) : drawer(true), fold: () => wide() ? fold(true) : drawer(false), shut: () => drawer(false), close: () => closePanel(),
  new: () => newChat(),
  pick: (b, e) => { $('#pick').dataset.go = ''; openPanel('pick', e.detail === 0); }, ring: (b, e) => openPanel('ring', e.detail === 0), plus: (b, e) => { if (!slid) S.open === 'plus' ? closePanel() : openPanel('plus', e.detail === 0); }, sub: (b, e) => { const v = b.dataset.v; tray.dataset.go = v ? 'in' : 'back'; morph(tray, () => plusPanel(v)); if (e.detail === 0) $(v ? '.head' : '[data-do=sub]', traym).focus({ preventScroll: true }); else traym.focus({ preventScroll: true }); },
  conn: b => { const k = b.dataset.v; S.conn.has(k) ? S.conn.delete(k) : S.conn.add(k); const on = S.conn.has(k); b.setAttribute('aria-checked', on); $('.tick', b).innerHTML = on ? ic('check', 19) : ''; },
  mpage: (b, e) => turnPick(b.dataset.v, e.detail === 0), model: (b, e) => { setModel(b.dataset.id); turnPick('', e.detail === 0); }, ver: b => { setModel(b.dataset.id); center(true); }, level: b => D.set(b.dataset.v),
  maker: b => { const v = b.dataset.v; if (v !== model().v) setModel(S.last[v] || (kin(v).find(m => m.top) || kin(v)[0]).id); },
  lane: b => { const v = b.dataset.v; if (v === 'refuse' && S.lane !== 'refuse') return drawLanes(true); const on = v === 'refuse!' ? 'refuse' : v && S.lane !== v ? v : v ? '' : S.lane; S.lane = on; drawLanes(); drawEffort(); drawPick(); note(v && on ? t(on + '2') : about()); HG?.pull(.6); $(`#lanes [data-v=${v.replace('!', '') || 'refuse'}]`)?.focus({ preventScroll: true }); },
  find: () => { S.find = !S.find; S.q = ''; drawSide(); $(S.find ? '#q' : '#side [data-do=find]').focus({ preventScroll: true }); }, folder: b => { const i = b.dataset.id; S.cards.has(i) ? S.cards.delete(i) : S.cards.add(i); drawList(); $(`#list [data-do=folder][data-id=${i}]`).focus({ preventScroll: true }); },
  account: () => { S.view = S.view === 'list' ? 'account' : 'list'; drawSide(); $('.sidein > *', side) && $$('.sidein > *', side).forEach(e => e.classList.add('in-a')); $('[data-do=account]', side).focus({ preventScroll: true }); },
  chat: b => { const c = chatOf(b.dataset.id); if (!wide()) drawer(false); if (S.page === 'doc') { goPage('chat', true); toNew(true); drawAll(); } if (c.id === 'talk') openTalk(); else { S.chat = c.id; openTalk(c); } },
  rowmenu: b => { const c = chatOf(b.dataset.id); pop([['pin', 'pin', t(c.g === 'pin' ? 'unpin' : 'pinit')], ['todo', 'star', t('bookmark')], ['share', 'share', t('share')], ['todo', 'pen', t('rename')], ['todo', 'folder', t('move')], ['todo', 'users', t('team')], ['todo', 'box', t('archive')], ['select', 'check', t('select')], '-', ['delrow', 'trash', t('del'), '', '', 'danger']], b); $('#pop')._id = c.id; },
  pin: () => { const c = chatOf($('#pop')._id); hidePop(); c.g = c.g === 'pin' ? c.f ? '' : 'today' : 'pin'; drawList(); }, delrow: () => { const id = $('#pop')._id; hidePop(); trash([id]); }, delthis: () => { closePanel(false); const id = S.chat; ACT.new(); if (id) trash([id]); },
  select: () => { const id = $('#pop')._id; hidePop(); S.sel = new Set([id]); drawSide(); }, tick: b => { const i = b.dataset.id; S.sel.has(i) ? S.sel.delete(i) : S.sel.add(i); drawList(); $(`#list [data-id=${i}]`).focus({ preventScroll: true }); }, selall: () => { S.sel = new Set(CHATS.map(c => c.id)); drawList(); }, seldel: () => { const a = [...S.sel]; S.sel = null; if (a.length) trash(a); drawSide(); }, seldone: () => { S.sel = null; drawSide(); },
  share: b => { if (S.open) closePanel(false); hidePop(); copy(t('sharelink')); }, theme: b => { S.theme = b.dataset.v; theme(); drawSide(); $(`#side [data-do=theme][data-v=${S.theme}]`)?.focus({ preventScroll: true }); }, glass: b => { setGlass(b.dataset.v); drawSide(); $(`#side [data-do=glass][data-v=${S.glass}]`)?.focus({ preventScroll: true }); }, lang: b => setLang(b.dataset.v),
  where: b => pop([`<div class="lbl">${t('where')}</div>`, ...PLACES.map(k => ['popset', WI[k], t(k), t(k + '2'), S.where === k ? ic('check', 18) : ''])], b, k => { S.where = PLACES[k]; drawHello(); F.lay(); }),
  wherelock: b => pop([`<div class="lbl">${t('w_locked')}</div>`, ...PLACES.map(k => ['popset', WI[k], S.where === k ? t(k) : t('w_new', t(k)), S.where === k ? t('w_now') : t(k + '2'), S.where === k ? ic('check', 18) : ''])], b, k => { if (PLACES[k] !== S.where) newChat(PLACES[k]); }),
  wfolder: b => pop([`<div class="lbl">${t('whichfolder')}</div>`, ...FOLDERS.map(f => ['popset', 'folder', f.n, '', S.folder === f.id ? ic('check', 18) : '']), ['popset', 'x', t('nofolder'), '', S.folder ? '' : ic('check', 18)]], b, k => { S.folder = [...FOLDERS.map(f => f.id), ''][k]; if (S.scene === 'new') { drawHello(); F.lay(); } else meta(); }), popset: b => { const f = popDone, k = $$('#pop .it').indexOf(b); hidePop(); f?.(k); },
  attach: b => { const k = b.dataset.v, m = model(), from = pickIcon(b); S.clips.push(k === 'files' ? { i: 'filetext', n: 'ยอดขายร้านน้ำ.csv' } : { i: 'image', n: k === 'photos' ? 'หน้าร้าน.jpg' : 'ภาพถ่าย.jpg' }); closePanel(false); drawModes(); fly(from, $('#clips').lastElementChild); say.focus({ preventScroll: true }); if (S.scene === 'new') F.lay(); if (k !== 'files' && !m.img) toast(t('noimg', mname(m)), t('useinst', mshort(model('opus'))), () => { setModel('opus', true); drawPick(); }); },
  tool: b => { const k = b.dataset.v, from = pickIcon(b); const was = k === 'web' ? S.web : S.mode === k; S.web = k === 'web' && !was; S.mode = k === 'web' || was ? '' : k; closePanel(false); drawModes(); fly(from, $(`#ons [data-v=${k}]`)); say.focus({ preventScroll: true }); }, off: b => { if (b.dataset.v === 'web') S.web = false; else S.mode = ''; drawModes(); say.focus({ preventScroll: true }); },
  unclip: b => { S.clips.splice(+b.dataset.v, 1); morph(dock, drawModes); say.focus({ preventScroll: true }); if (S.scene === 'new') F.lay(); }, shotmenu: b => { pop([['sharpen', 'grow', t('sharp')], '-', ['shotoff', 'trash', t('remove'), '', '', 'danger']], b); $('#pop')._id = +b.dataset.v; }, shotoff: () => { const i = $('#pop')._id; hidePop(); S.clips.splice(i, 1); morph(dock, drawModes); if (S.scene === 'new') F.lay(); }, sharpen: () => { const f = S.clips[$('#pop')._id]; hidePop(); if (f) { f.x2 = 1; drawModes(); f.x2 = 2; } }, slash: b => pickSlash(+b.dataset.i),
  mic: () => { toast(t('v_off')); }, qx: b => { S.queue.splice(+b.dataset.i, 1); morph(dock, drawQueue); }, qnow: b => { const q = S.queue.splice(+b.dataset.i, 1)[0]; drawQueue(); if (S.job) { S.job.stop = true; S.job.end('stop'); } send(q, true); }, cheap: () => { setModel('luna', true); S.level = 'low'; S.low = false; morph(dock, drawNotice); drawPick(); toast(t('switched', mname())); }, down: () => scr.scrollTo({ top: scr.scrollHeight, behavior: calm.matches ? 'instant' : 'smooth' }),
  copyq: b => copy($('.bub', b.closest('.turn')).textContent), copya: b => copy($('.md', b.closest('.ans')).innerText), copycode: () => copy(CODE), editq: b => { say.value = $('.bub', b.closest('.turn')).textContent; grow(); drawGo(); say.focus(); }, rate: b => { b.style.color = 'var(--accent-text)'; toast(t('thanks')); }, again: b => { if (S.job) return; const e = b.closest('.turn'); $$('.turn', thread).slice($$('.turn', thread).indexOf(e) + 1).forEach(x => x.remove()); e.classList.add('last'); run(e, e.dataset.key || 'any'); toTurn(e, true); },
  ansmenu: b => pop([['m_canvas', 'layers', t('m_canvas')], ['todo', 'terminal', t('m_agent')], ['todo', 'branch', t('m_branch')], ['todo', 'volume', t('m_read')], ['todo', 'download', t('exportc'), t('exportsub')], '-', ['todo', 'alert', t('m_report')]], b), m_canvas: () => { hidePop(); openCanvas(); }, canvas: openCanvas, closecanvas: closeCanvas, cv: b => { $$('#canvas .seg button').forEach(x => x.setAttribute('aria-pressed', x === b)); if (b.dataset.v === 'p') drawPlot(); else $('#canvas .body').innerHTML = `<pre>${paint(CODE)}</pre>`; },
  thought: b => { const o = b.getAttribute('aria-expanded') === 'true', p = b.nextElementSibling; b.setAttribute('aria-expanded', !o); p.hidden = o; p.classList.add('in-a'); }, next: b => { say.value = b.textContent.trim(); grow(); drawGo(); send(); }, goon: b => b.closest('.turn')._more(), retry: b => { const e = b.closest('.turn'); if (b.dataset.auto) setModel('auto', true); drawPick(); run(e, e.dataset.key); }, hang: () => { $('#voice').hidden = true; behind(false); $('#go').focus(); },
  run: async b => { const box = b.closest('.codeb'); if (box.nextElementSibling?.classList.contains('out')) return; const o = document.createElement('div'); o.className = 'codeb out in-a'; o.innerHTML = `<div style="padding:14px 16px"><canvas class="strip" style="width:120px;height:20px;display:block"></canvas></div>`; box.after(o); const s = strip($('canvas', o), { look: () => LOOK[mode()], power: () => .8 }); s.run(true); await nap(1100); s.run(false); o.innerHTML = '<div style="padding:12px 14px 4px"></div>'; let w = 0; const put = () => { if (o.clientWidth !== w) { w = o.clientWidth; o.firstChild.innerHTML = plot(w - 28); } }; put(); new ResizeObserver(put).observe(o); }, // กว้างเปลี่ยน (เปิด Canvas หมุนจอ) = วาดกราฟใหม่ให้พอดี
  quote: b => { const q = $('#quote'), x = q._x.length > 60 ? q._x.slice(0, 58) + '…' : q._x; hideQuote(); getSelection().removeAllRanges(); S.clips.push({ i: 'msg', n: `“${x}”` }); drawModes(); say.value = b.dataset.v === 'askon' ? '' : t(b.dataset.v); grow(); drawGo(); say.focus(); },
};
function trash(ids) { const keep = CHATS.map((c, i) => [c, i]).filter(([c]) => ids.includes(c.id)); keep.forEach(([c]) => CHATS.splice(CHATS.indexOf(c), 1)); drawList(); toast(t('deleted', ids.length), t('undo'), () => { keep.forEach(([c, i]) => CHATS.splice(i, 0, c)); drawList(); }); }
function pickSlash(i) { const q = say.value.slice(1).toLowerCase(), s = SLASH.filter(x => x.join(' ').toLowerCase().includes(q))[i]; if (!s) return; closePanel(false); say.value = ''; if (s[2] === '/usage') { grow(); return openPanel('ring'); } if (s[2] === '/compact') { grow(); return toast(t('compact')); } S.clips.push({ i: 'sparkles', n: s[L === 'th' ? 0 : 1] }); drawModes(); grow(); say.focus(); }
function openTalk(c) { // เปิดแชตเก่า: ใช้บทสนทนาตัวอย่างชุดเดียวกัน
  if (S.job) { S.job.stop = true; clearTimeout(S.job.tm); S.job = null; R.work(false); } S.chat = c ? c.id : 'talk'; S.folder = 'f1'; thread.innerHTML = titleHTML(c ? c.n : chatOf('talk')?.n || 'ยอดขาย 4 สัปดาห์ของร้านน้ำ');
  if (c) finished(addTurn(c.x), c.a || 'any', { sec: 3 }); else { finished(addTurn(ASK.sales, fileHTML('ยอดขายร้านน้ำ.csv', 'CSV · 4 แถว')), 'sales', { m: model('opus'), sec: 8, cost: 2 }); finished(addTurn(ASK.rain), 'rain', { m: model('gemini'), sec: 5, cost: 1, web: true, next: true }); }
  text(thread); moved = false; if (S.scene === 'new') toTalk(); if (!calm.matches) { thread.classList.remove('in-a'); thread.offsetWidth; thread.classList.add('in-a'); } scr.scrollTop = 0; y0 = 0; under(); drawList(); drawRing(); drawGo(); R.wake(); downBtn();
}

document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || !stage.contains(b)) return; ACT[b.dataset.do]?.(b, e); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#pop') && !popFrom?.contains(e.target)) hidePop(); });
$('#catch').addEventListener('pointerdown', e => { e.preventDefault(); closePanel(false); });
dock.addEventListener('submit', e => { e.preventDefault(); if (here().submit?.()) return; ({ voice: voiceOn, stop, send: () => send(), queue: () => send() })[$('#go').dataset.k](); });
say.addEventListener('input', () => { grow(); drawGo(); F.ripple(); if (here().type) return here().type(say.value); if (say.value[0] === '/' && !say.value.includes('\n')) { slashAt = 0; if (S.open !== 'slash') openPanel('slash'); else morph(dock, slashPanel); } else if (S.open === 'slash') closePanel(false); });
say.addEventListener('focus', () => { slim(false); if (S.open === 'plus') closePanel(false); });
document.addEventListener('focusin', e => { if (S.open && S.open !== 'slash' && stage.contains(e.target) && !$(WHERE[S.open][0]).contains(e.target) && !e.target.closest('#pop') && !(S.open === 'plus' && e.target.id === 'plus')) closePanel(false); });
say.addEventListener('keydown', e => { if (S.open === 'slash') { const n = $$('#dock > .panel .it').length; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); slashAt = (slashAt + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; return slashPanel(); } if (e.key === 'Enter' && n) { e.preventDefault(); return pickSlash(slashAt); } } if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !touch.matches) { e.preventDefault(); if (say.value.trim() || S.clips.length) send(); } });
document.addEventListener('input', e => { if (e.target.id === 'mq') { drawModels(); $('#mlist').scrollTop = 0; } if (e.target.id === 'q') { S.q = e.target.value; drawList(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('#voice').hidden) return ACT.hang(); if (!$('#pop').hidden) return hidePop(); if (S.open === 'pick' && !onePage()) return turnPick('', true); if (S.open) return closePanel(); if (S.find) return ACT.find(); if (side.classList.contains('in')) return drawer(false); if (S.sel) return ACT.seldone(); if (!$('#canvas').hidden) return closeCanvas(); if (S.job) return stop(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (wide() && root.classList.contains('folded')) fold(false); if (!wide()) drawer(true); S.view = 'list'; S.find = true; S.q = ''; drawSide(); $('#q').focus(); }
  if (S.open === 'pick') pickKeys(e);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const h = e.target.closest?.('#pop,#mlist,#list,.panel .scroll,#traym'); if (!h || e.target.closest('[role=slider],textarea')) return; const a = $$('button:not([tabindex="-1"])', h).filter(x => x.offsetWidth && !x.classList.contains('more')), i = a.indexOf(e.target.closest('button')); if (i < 0 && h !== traym) return; e.preventDefault(); a[i < 0 ? e.key === 'ArrowDown' ? 0 : a.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length].focus(); }
  if (S.open === 'plus' && traym.contains(e.target)) { const l = $$('.it', traym), b = e.target.closest('.it'); if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); l.at(e.key === 'Home' ? 0 : -1).focus(); } if (e.key === 'ArrowRight' && b?.dataset.do === 'sub' && b.dataset.v || e.key === 'ArrowLeft' && $('.head', traym)) { e.preventDefault(); (e.key === 'ArrowLeft' ? $('.head', traym) : b).click(); } }
});
/* แผงโมเดล: พลิกหน้า · คีย์บอร์ด · ปัดชื่อรุ่น · ลากเลนส์ */
function turnPick(page, byKey, typed) {
  const k = $('#pick'); k.dataset.go = page ? 'in' : 'back'; morph(k, () => { pickPanel(page); text(k); }); if (page) { const q = $('#mq'); if (typed != null) { q.value = typed; drawModels(); } $('#mlist [aria-pressed=true]')?.scrollIntoView({ block: 'center' }); if (byKey || !touch.matches) q.focus({ preventScroll: true }); else $('#pick > .panel').focus({ preventScroll: true }); } else (byKey || !touch.matches ? $('#makers [aria-checked=true]') || $('#pick > .panel') : $('#pick > .panel')).focus({ preventScroll: true });
}
function pickKeys(e) {
  if (e.target.id === 'mq' && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) { const l = $$('#mlist .mrow'); e.preventDefault(); if (l.length) e.key === 'Enter' ? l[0].click() : l.at(e.key === 'ArrowDown' ? 0 : -1).focus(); return; }
  const g = e.target.closest?.('#names,#makers'), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (g && (d || e.key === 'Home' || e.key === 'End')) { e.preventDefault(); const l = $$('button', g), i = l.indexOf(e.target.closest('button')), b = l[d ? clamp(i + d, 0, l.length - 1) : e.key === 'Home' ? 0 : l.length - 1]; b.click(); (g.id === 'names' ? $('#names [aria-checked=true]') : b).focus({ preventScroll: true }); return; }
  if (onePage() && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); turnPick('all', true, e.key); }
}
document.addEventListener('scroll', e => { if (e.target.id !== 'names') return; const h = e.target, b = nearName(); if (!b || performance.now() < nmBusy) return; const x = (b.offsetLeft + b.offsetWidth / 2 - h.scrollLeft - h.clientWidth / 2) / Math.max(60, b.offsetWidth); HG?.pull(x * .9); if (b.dataset.id !== S.model) { navigator.vibrate?.(6); setModel(b.dataset.id); } }, true);
let grab = null; // {h = แถวที่จับ, id = นิ้ว, x = จุดเริ่ม, at = ตำแหน่งเลื่อนเดิม, moved}
document.addEventListener('pointerdown', e => { const h = e.target.closest?.('#names,#makers'); if (!h || e.button) return; if (h.id === 'names' && e.pointerType !== 'mouse') return; grab = { h, id: e.pointerId, x: e.clientX, at: h.scrollLeft, moved: false }; });
document.addEventListener('pointermove', e => {
  if (!grab || e.pointerId !== grab.id) return; const { h } = grab, dx = e.clientX - grab.x; if (!grab.moved) { if (Math.abs(dx) < 6) return; grab.moved = true; h.setPointerCapture(e.pointerId); h.classList.add('drag'); }
  if (h.id === 'names') { h.scrollLeft = grab.at - dx; return; }
  const r = h.getBoundingClientRect(), n = SLOTS().length, f = clamp((e.clientX - r.x) / r.width * n - .5, 0, n - 1), l = $('.lens', h); l.style.setProperty('--a', f); l.style.setProperty('--b', f); const v = SLOTS()[Math.round(f)]; if (v !== model().v) { navigator.vibrate?.(6); const a = f; ACT.maker({ dataset: { v } }); l.style.setProperty('--a', a); l.style.setProperty('--b', a); }
});
for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, e => { if (!grab || e.pointerId !== grab.id) return; const { h, moved } = grab; grab = null; if (!moved) return; h.classList.remove('drag'); if (h.id === 'makers') lens(SLOTS().indexOf(model().v), 0); else center(true); const eat = x => { x.stopPropagation(); x.preventDefault(); }; h.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => h.removeEventListener('click', eat, true), 60); });

/* แตะค้างที่ปุ่มบวก ลากไปที่รายการ แล้วปล่อย = เลือกในจังหวะเดียว */
let hold = 0, slid = false, hot = null;
const heat = b => { if (b === hot) return; hot?.classList.remove('on'); hot = b; if (b) { b.classList.add('on'); navigator.vibrate?.(6); } };
$('#plus').addEventListener('pointerdown', e => { clearTimeout(hold); slid = false; if (e.button || S.open === 'plus') return; hold = setTimeout(() => { slid = true; openPanel('plus'); navigator.vibrate?.(10); }, 240); });
$('#plus').addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointermove', e => { if (slid) heat(document.elementFromPoint(e.clientX, e.clientY)?.closest('#traym .it') || null); }, { passive: true });
for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, () => { clearTimeout(hold); if (!slid) return; const b = k === 'pointerup' && hot; heat(null); if (b) b.click(); setTimeout(() => { slid = false; }, 60); });
function voiceOn() { const v = $('#voice'); v.innerHTML = `<canvas class="pal" aria-hidden="true"></canvas><h2>${t('v_listen')}</h2><p>${t('v_p')}</p><canvas class="strip"></canvas><small>${t('v_off')}</small><div class="duo"><button type="button" class="btn ink" style="min-width:150px" data-do="hang">${t('hang')}</button></div>`; v.setAttribute('aria-label', t('voice')); v.hidden = false; behind(true, v); mascot($('.pal', v), () => ({ id: 'crystal', m: 'idle', p: .9 })); strip($('.strip', v), { look: () => LOOK[mode()], power: () => .8 }).run(true); $('[data-do=hang]').focus(); }

/* เมาส์บนคอม: แสงตามปลายเมาส์ในหน้าแชตใหม่ */
let mx1 = 0, my1 = 0, mraf = 0;
stage.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || calm.matches || S.scene !== 'new' && !(S.page === 'doc' && F.ext > .5)) return; mx1 = e.clientX; my1 = e.clientY; if (!mraf) mraf = requestAnimationFrame(() => { mraf = 0; const s = stage.getBoundingClientRect(); F.point(mx1 - s.x, my1 - s.y, !document.elementFromPoint(mx1, my1)?.closest('.isle,#pop')); }); }, { passive: true });
stage.addEventListener('pointerleave', () => F.point(0, 0, false));

/* ── ธีม ภาษา ความแรงของแก้ว ── */
const darkmq = matchMedia('(prefers-color-scheme: dark)');
function theme() { root.dataset.mode = S.theme === 'auto' ? darkmq.matches ? 'dark' : 'light' : S.theme; F.theme(); R.wake(); D?.wake(); }
darkmq.addEventListener('change', theme);
new MutationObserver(() => { const v = root.dataset.theme; if (v === 'dark' || v === 'light') { S.theme = v; theme(); if (S.view === 'account') drawSide(); } }).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); // ปุ่มธีมของหน้าต่างที่เปิดดู
function setGlass(v) { S.glass = v; root.toggleAttribute('data-lite', v === 'solid'); tier(); if (S.scene === 'new') { F.lay(); F.to(1, .01); } }
function setLang(v) { L = v; root.lang = v; text(); drawAll(); if (S.scene === 'talk') $$('.turn', thread).forEach(e => { const c = $('.cost', e); if (c) c.textContent = t('used', c.textContent.replace(/[^\d.]/g, '')); }); if (S.open) { WHERE[S.open][1](); text($(WHERE[S.open][0])); } }
let drawAll = () => { $('#menu > .face').innerHTML = ic('side'); $('#plus').innerHTML = ic('plus', 24); $('#mic').innerHTML = ic('mic', 21); $('#down').innerHTML = ic('down'); hint(); drawPick(); drawRing(); drawSide(); drawHello(); drawModes(); drawQueue(); drawNotice(); text(); if (S.scene === 'new') F.lay(); };
for (const q of [calm.mq, matchMedia('(prefers-reduced-transparency: reduce)')]) q.addEventListener('change', tier);
let rw = innerWidth; addEventListener('resize', () => { requestAnimationFrame(drawPlot); if ((rw >= 900) !== wide()) { side.classList.remove('in'); $('#scrim').classList.remove('in'); const cv = $('#canvas'); behind(!wide() && !cv.hidden, cv); root.classList.toggle('canvas', wide() && !cv.hidden); drawPick(); } rw = innerWidth; });

/* ── ฉาก (#new #talk #think #effort #plus #chats #limit) ── */
function reset() { clearTimeout(timer); here().leave?.(); if (S.job) { S.job.stop = true; clearTimeout(S.job.tm); S.job = null; R.work(false); } if (S.open) closePanel(false); hidePop(); hideQuote(); closeCanvas(); if (!$('#voice').hidden) { $('#voice').hidden = true; behind(false); } $('#toast').hidden = true; if (side.classList.contains('in')) drawer(false); Object.assign(S, { queue: [], clips: [], web: false, mode: '', lane: '', used: 38, wallet: 150, resetIn: ['9 วัน', '9 days'], low: false, sel: null, find: false, q: '', view: 'list', last: {}, sixth: 'ashborn', where: 'w_chat', folder: 'f1' }); say.value = ''; grow(); slim(false); }
const SCENE = {
  new: () => { if (S.scene === 'talk') toNew(); },
  talk: () => openTalk(),
  think: h => { if (S.scene === 'talk') toNew(true); timer = setTimeout(() => { say.value = ASK.promo; grow(); drawGo(); timer = setTimeout(() => { send(); if (h) S.job.hold = h; }, calm.matches ? 0 : 650); }, calm.matches ? 0 : 500); },
  effort: () => { if (S.scene === 'talk') toNew(true); timer = setTimeout(() => openPanel('pick'), calm.matches ? 0 : 420); },
  plus: () => { openTalk(); timer = setTimeout(() => openPanel('plus'), calm.matches ? 0 : 420); },
  chats: () => { if (S.scene === 'new') openTalk(); if (root.classList.contains('folded')) fold(false); drawSide(); if (!wide()) drawer(true); else timer = setTimeout(() => { S.find = true; S.q = 'ฝน'; drawSide(); }, 250); },
  limit: () => { Object.assign(S, { used: 92, resetIn: ['3 วัน', '3 days'], low: true }); openTalk(chatOf('c3')); const e = addTurn(ASK.sign), m = model(); e.dataset.key = 'closed'; $('.ans', e).innerHTML = `<div class="oops" role="alert"><b>${ic('alert', 20)}${t('err', mname(m))}</b><p>${t('errp')}</p><div class="duo"><button type="button" class="btn ink" data-do="retry">${ic('refresh', 18)}${t('retry')}</button><button type="button" class="btn" data-do="retry" data-auto="1">${t('retryauto')}</button></div></div>`; drawAll(); requestAnimationFrame(() => toTurn(e)); setTimeout(() => toTurn(e), 60); },
};
let cur = '';
function scene(name, h) { if (!SCENE[name]) name = 'new'; reset(); const p = SCENE[name].page || 'chat'; if (p !== S.page) { goPage(p, true); toNew(true); } if (cur === 'limit' || name !== 'limit') { S.model = 'opus'; S.level = 'high'; } cur = name; drawAll(); SCENE[name](h); window.dispatchEvent(new CustomEvent('v1scene', { detail: name })); }
addEventListener('hashchange', () => scene(location.hash.slice(1)));

function boot() { // เรียกจากไฟล์สุดท้าย ทุกหน้าลงทะเบียนครบแล้ว
  say.dataset.ph = ''; say.removeAttribute('data-ph'); Glass.start(); Glass.mood('clear'); tier(); drawAll(); theme(); F.lay();
Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1200))]).then(() => { /* ฟอนต์มาช้า หน้าก็เริ่มได้ */ F.lay(); F.to(1, 1.25); R.size(); const h = location.hash.slice(1); if (h && h !== 'new') scene(h); else { cur = 'new'; setTimeout(probe, 1500, 'start'); } setTimeout(() => words('อุ่นเครื่องตัดคำ'), 900); window.dispatchEvent(new Event('v1ready')); });
}
document.fonts?.addEventListener?.('loadingdone', () => { if (S.scene === 'new') F.lay(); });
window.V1 = { S, F, R, scene, run, send, setModel, setLang, setGlass, theme: v => { S.theme = v; theme(); drawSide(); }, pin: v => { pinned = v; tier(); }, openPanel, closePanel, openCanvas, drawAll: () => drawAll(), goPage, boot };
