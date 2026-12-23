// Kyber V1 · งานของทีม Dex: เรื่องที่รอคุณอยู่บนสุด ตอบได้ที่ช่องล่างด้วยนิ้วโป้ง
// ช่องล่างเปลี่ยนตามเรื่องที่กำลังดู: ส่งหรือไม่ส่ง = ปุ่ม · เลือกภาพ = เลนส์ · ขอเพดานเพิ่ม = แถบไฟ · ไม่มีเรื่องรอ = ช่องสั่งงาน
// ทุกอย่างเป็นตัวอย่าง ไม่มีอีเมลถูกส่งและไม่มีการเรียกโมเดลจริง
'use strict';
Object.assign(DICT, {
  tq_h: ['งานของทีม', 'Team tasks'], tq_r: ['กำลังทำ', 'Running'], tq_n: ['ต่อคิว', 'Up next'], tq_s: ['ทีมแนะนำ', 'The team suggests'], tq_d: ['เสร็จแล้ว', 'Done'], tq_w: ['รอคุณ', 'Waiting for you'],
  tq_a: ['{0} เรื่องรอคุณ', '{0} waiting for you'], tq_a0: ['ไม่มีเรื่องรอคุณ', 'Nothing is waiting for you'], tq_r1: ['กำลังทำ {0}', '{0} running'], tq_n1: ['ต่อคิว {0}', '{0} queued'],
  tq_add: ['สั่งงานใหม่', 'New task'], tq_asks: ['{0} ถามคุณ', '{0} asks you'], tq_ph: ['สั่งงาน แล้ว Lead เลือกคนทำ', 'New task. Lead picks who does it'], tq_ph1: ['สั่งงาน {0}', 'New task for {0}'], tq_who: ['ให้ใครทำ', 'Who does it'], tq_any: ['ให้ Lead เลือก', 'Let Lead pick'], tq_left: ['เหลือ ฿{0}', '฿{0} left'],
  tq_no: ['ไม่ส่ง', 'Don’t send'], tq_yes: ['ส่งเลย', 'Send'], tq_sent: ['ส่งใน 6 วินาที ยังเลิกได้', 'Sends in 6 seconds. You can still stop it.'], tq_kept: ['ไม่ส่งแล้ว ร่างยังอยู่ใน Gmail', 'Not sent. The draft stays in Gmail.'], tq_edit: ['แก้คำตอบ', 'Edit the reply'], tq_reply: ['คำตอบที่ {0} ร่างไว้', 'The reply {0} wrote'], tq_from: ['ส่งจาก Gmail ของร้าน ส่งแล้วเรียกคืนไม่ได้', 'Goes out from the shop’s Gmail. It can’t be taken back.'],
  tq_use: ['ใช้แบบ {0}', 'Use {0}'], tq_used: ['{0} ทำต่อด้วยแบบ {1}', '{0} goes on with {1}'], tq_two: ['สองแบบ', 'Two covers'], tq_pub: ['ยังไม่ขึ้นเพจ Fin จะปรับขนาดให้แล้วถามอีกครั้ง', 'Nothing is posted yet. Fin fits it to the page and asks again.'],
  tq_cap: ['หยุดที่เพดาน ฿{0}', 'Stopped at its ฿{0} cap'], tq_new: ['เพดานใหม่', 'New cap'], tq_go: ['ทำต่อ', 'Continue'], tq_end: ['จบงาน', 'End job'], tq_stop1: ['หยุดแค่นี้', 'Stop here'], tq_keep: ['เก็บที่เสร็จ {0} ชิ้น', 'Keep the {0} done'], tq_step: ['เสร็จ {0} จาก {1} ขั้น', '{0} of {1} steps done'], tq_rest: ['ที่เหลือราว ฿{0}', 'The rest is about ฿{0}'], tq_raise: ['เพดานของงานนี้', 'Cap for this job'], tq_on: ['{0} ทำต่อแล้ว', '{0} is running again'], tq_ended: ['จบงานแล้ว เก็บของที่เสร็จไว้ในผลงาน', 'Job ended. What was finished is in Created.'],
  tq_now: ['ทำเลย', 'Do it now'], tq_hold: ['หยุดไว้', 'Stop'], tq_held: ['คุณหยุดไว้', 'You stopped it'], tq_start: ['เริ่ม ฿{0}', 'Start, ฿{0}'], tq_skip: ['ไม่เอา', 'No thanks'], tq_skd: ['เอาออกแล้ว', 'Removed'], tq_wait: ['รอ {0} ทำงานก่อนหน้า', 'After {0}’s current task'], tq_none: ['ยังไม่มีงานวิ่งอยู่', 'Nothing is running'],
  tq_dn: ['{0} งานใน 7 วัน', '{0} tasks in 7 days'], tq_see: ['ดูผลงาน', 'See the work'], tq_pickd: ['{0} รับงานแล้ว', '{0} has it'], tq_open: ['เปิดงานนี้', 'Open the job'],
});
for (const [k, v] of [['q_0', .02], ['q_20', .4], ['q_40', .68], ['q_60', 1]]) RANK[k] = v;

/* ── ข้อมูลตัวอย่าง: วันพุธที่ 23 ธ.ค. เวลา 13:24 ── */
const TQ0 = () => ({
  i: 0, add: false, far: false, who: 'lead', open: '', pick: 0, cap: 20, edit: false, cur: -1,
  ask: [
    { id: 'mail', k: 'mail', who: 'nok', n: ['ส่งอีเมลตอบคุณฝน', 'Send a reply to Fon'], from: ['คุณฝน', 'Fon'], q: ['เค้กมะม่วงมีวันเสาร์นี้ไหมคะ อยากจองไว้ 2 ชิ้นค่ะ', 'Is the mango cake on this Saturday? I’d like to keep two slices.'], a: ['มีค่ะ เสาร์นี้ขายวันแรก วันละ 20 ชิ้น จองให้คุณฝน 2 ชิ้นแล้วนะคะ มารับได้ตั้งแต่ 10 โมงค่ะ', 'Yes! Saturday is the first day, 20 slices a day. Two are kept for you. Come by any time from 10 am.'] },
    { id: 'pick', k: 'pick', who: 'fin', n: ['ใช้ภาพไหนขึ้นปกเพจ', 'Which cover for the page?'] },
    { id: 'cap', k: 'cap', who: '', team: ['rae', 'fin', 'pim'], n: ['เมนูหน้าฝน', 'Rainy season menu'], used: 40, done: 3, all: 5, left: [['fin', ['ทำป้ายตั้งโต๊ะ', 'Table sign'], 8], ['pim', ['ใส่ในเว็บ', 'Add it to the site'], 6]] },
  ],
  run: [{ id: 'flour', who: 'rae', n: ['เทียบแป้งเค้ก 3 ยี่ห้อ', 'Compare three cake flours'], cost: 3.6, p: .38, sec: 34, live: [['หาร้านที่ขายส่ง', 'Finding wholesalers'], ['อ่านฉลากยี่ห้อที่ 1', 'Reading label 1 of 3'], ['อ่านฉลากยี่ห้อที่ 2', 'Reading label 2 of 3'], ['อ่านฉลากยี่ห้อที่ 3', 'Reading label 3 of 3'], ['สรุปเป็นตาราง', 'Writing the table']] }],
  next: [
    { id: 'thanks', who: 'nok', n: ['เขียนโพสต์ขอบคุณลูกค้าสิ้นปี', 'Write a year-end thank-you post'], why: ['รอคุณตอบเรื่องอีเมล', 'Waits for your answer on the email'], after: 'mail', cost: 1.5, sec: 22, live: [['อ่านโพสต์ปีก่อน', 'Reading last year’s post'], ['เขียนแบบสั้น', 'Writing a short one'], ['เขียนแบบยาว', 'Writing a long one']] },
    { id: 'hours', who: 'pim', n: ['แก้เวลาเปิดร้านช่วงปีใหม่', 'Set the New Year opening hours'], why: ['วันนี้ 22:00 หลังร้านปิด', 'Today at 22:00, after closing'], cost: 2.6, sec: 20, live: [['เปิดหน้าแวะมา', 'Opening the visit page'], ['แก้เวลา 31 ธ.ค. ถึง 2 ม.ค.', 'Changing 31 Dec to 2 Jan'], ['ลองดูบนมือถือ', 'Checking on a phone']] },
    { id: 'month', who: 'rae', n: ['สรุปยอดขายเดือนธันวาคม', 'Sum up December sales'], why: ['พฤ. 31 ธ.ค. 20:00', 'Thu 31 Dec, 20:00'], cost: 6.2, sec: 30, live: [['อ่านชีตยอดขาย', 'Reading the sales sheet'], ['เทียบกับพฤศจิกายน', 'Comparing with November'], ['เขียนสรุป', 'Writing it up']] },
  ],
  sug: [
    { id: 'sign', who: 'fin', n: ['ทำป้ายวันละ 20 ชิ้นไว้หน้าร้าน', 'Make a “20 slices a day” sign'], why: ['เค้กหมดก่อนบ่ายสามสองวันติด ลูกค้าถามซ้ำ 7 ครั้ง', 'Cakes sold out before 3 pm two days running. Seven people asked.'], cost: 6, sec: 26, live: [['ร่างป้าย', 'Sketching the sign'], ['วางตัวเลขใหญ่', 'Setting the big number'], ['ทำไฟล์พิมพ์ A5', 'Making an A5 print file']] },
    { id: 'review', who: 'nok', n: ['ร่างคำตอบรีวิวใหม่ 3 รายการ', 'Draft replies to 3 new reviews'], why: ['มีรีวิวใหม่ตั้งแต่เมื่อวาน ยังไม่มีใครตอบ', 'They came in yesterday and nobody has answered.'], cost: 1, sec: 18, live: [['อ่านรีวิว', 'Reading the reviews'], ['ร่างทีละข้อ', 'Drafting each reply']] },
  ],
  week: [['พฤ', 'Thu'], ['ศ', 'Fri'], ['ส', 'Sat'], ['อา', 'Sun'], ['จ', 'Mon'], ['อ', 'Tue'], ['วันนี้', 'Today']].map((d, i) => ({ d, l: [
    [['fin', 'post', 3.9], ['nok', 'chat', 2.8], ['pim', 'site', .6]], [['fin', 'post', 4.1], ['nok', 'chat', 3.2], ['pim', 'site', .6]], [['nok', 'chat', 2.4], ['pim', 'site', .6]], [['nok', 'chat', 3.4], ['rae', 'box', 4.8], ['pim', 'site', .6]],
    [['fin', 'post', 3.8], ['nok', 'chat', 2.9], ['rae', 'sales', 5.4], ['pim', 'site', .6]], [['fin', 'post', 4], ['nok', 'chat', 3.1], ['lead', 'cake', 18.4], ['pim', 'site', .6]], [['fin', 'post', 3.7], ['nok', 'chat', 1.1]],
  ][i] })),
});
const DONEN = { post: ['โพสต์เมนูประจำวัน', 'Menu post of the day'], chat: ['ตอบแชตลูกค้าเมื่อคืน', 'Answered last night’s chats'], site: ['เช็กเว็บหลังปิดร้าน', 'Checked the site after closing'], box: ['หาร้านกล่องเค้กราคาส่ง', 'Found wholesale cake boxes'], sales: ['สรุปยอดขายสัปดาห์นี้', 'Summed up the week’s sales'], cake: ['เปิดตัวเค้กมะม่วงเสาร์นี้', 'Launched the mango cake'] };
const TQW = { post: 'w-daily', chat: 'w-chat', box: 'w-box', sales: 'w-sales', cake: 'w-cake' }; // งานที่มีของให้ดูในหน้าผลงาน
let TQ = TQ0(); const tqNow = () => TQ.ask[TQ.i], tqSt = id => TQ.ask.some(a => a.who === id) ? 'ask' : TQ.run.some(r => r.who === id) ? 'work' : 'idle';
function tqCount() { return TQ.ask.length + (DX.stage === 'ask' ? 1 : 0); }
const tqStates = () => { if (!DX.stage) TEAM.forEach(d => { d.st = d.st0 || tqSt(d.id); }); if (S.page === 'doc') { drawList(); drawRing(); $$('.trio .ping').forEach(p => p.toggleAttribute('hidden', !tqCount())); } };
const COVER = [
  () => `<span class="cov ca">${LEAFS}<b>เค้กมะม่วง</b><small>เริ่มเสาร์นี้ ชิ้นละ 95 บาท</small><i class="ck">${CAKEY}</i></span>`,
  () => `<span class="cov cb">${GARDEN}<b>เค้กมะม่วง</b><small>กินใต้ต้นมะม่วงของเรา</small></span>`,
];
const stackOf = (l, cls = 'sm') => `<span class="stack">${l.map(k => bead(mate(k), '', cls)).join('')}</span>`;

/* ── การ์ดเรื่องที่รอคุณ: เห็นของจริงก่อนตอบเสมอ ── */
const TQB = {
  mail: a => `<p class="tqq"><small>${li2(a.from)} <span class="num">12:48</span></small>${li2(a.q)}</p>${TQ.edit ? `<textarea class="tin" id="tqed" rows="5" maxlength="2000" aria-label="${t('tq_edit')}">${esc(a.own ?? li2(a.a))}</textarea>` : `<div class="tqa"><p>${esc(a.own ?? li2(a.a))}</p><button type="button" class="rb" data-do="tqedit" data-al="tq_edit">${ic('pen', 18)}</button></div>`}<p class="fine">${t('tq_from')}</p>`,
  pick: () => `<div class="tqp" role="group" aria-label="${t('tq_two')}">${COVER.map((f, i) => `<button type="button" data-do="tqcov" data-v="${i}" aria-pressed="${TQ.pick === i}" aria-label="${'AB'[i]}">${f()}<em>${'AB'[i]}</em></button>`).join('')}</div><p class="fine">${t('tq_pub')}</p>`,
  cap: a => `<p class="tqs2"><span>${t('tq_step', a.done, a.all)}</span><span class="num">${t('spent')} ฿${a.used}</span></p>${tqDots(a)}<ul class="tql">${a.left.map(([k, n, c]) => `<li>${bead(mate(k), '', 'xs')}<span class="tx">${li2(n)}</span><span class="num">${th('ราว', 'about')} ฿${c}</span></li>`).join('')}</ul>`,
};
const tqNeed = a => a.left.reduce((s, x) => s + x[2], 0);
const tqDots = a => { const n = tqNeed(a), top = a.used + TQ.cap; return `<div class="tqd" role="img" aria-label="${t('spent')} ฿${a.used}, ${t('tq_new')} ฿${top}">${Array.from({ length: 100 }, (_, i) => `<i${i < a.used ? ' class="on"' : i < top ? ` class="${i < a.used + n ? 'need' : 'room'}"` : ''}></i>`).join('')}</div>`; };
const tqCard = (a, i) => `<article class="tqc${i === TQ.i ? ' cur' : ''}" data-id="${a.id}" data-i="${i}"><header>${a.who ? bead(mate(a.who), 'ask', 'md') : stackOf(a.team, 'sm')}<div><h2>${li2(a.n)}</h2><p>${a.who ? t(a.k === 'mail' ? 'a_want' : 'tq_asks', mate(a.who).n) : t('tq_cap', a.used)}</p></div></header><div class="tqb">${TQB[a.k](a)}</div></article>`;

/* ── งานที่เดินอยู่: แถบจุดสีของคนทำ แตะแล้วเห็นทีละขั้น ── */
const tqAt = r => Math.min(r.live.length - 1, r.p * r.live.length | 0), tqWho = r => mate(r.live[tqAt(r)][2] || r.who);
const tqLive = r => `<i>${esc(tqWho(r).n)}</i> ${li2(r.live[tqAt(r)])}`;
const tqBar = r => { const n = 24, k = Math.max(1, Math.round(r.p * n)), d = tqWho(r); return `<span class="dots own tqg" style="--c:${d.c};--k:${TONES[d.c]}">${Array.from({ length: n }, (_, i) => `<i${i < k ? ` class="on${i === k - 1 ? ' tip' : ''}"` : ''}></i>`).join('')}</span>`; };
const tqRow = r => `<div class="tqr${TQ.open === r.id ? ' on' : ''}${r.fresh ? ' fresh' : ''}" data-id="${r.id}"><button type="button" class="tqh" data-do="tqopen" data-v="${r.id}" aria-expanded="${TQ.open === r.id}">${bead(tqWho(r), 'work', 'md')}<span class="tx"><b>${esc(li2(r.n))}</b><small>${tqLive(r)}</small></span><span class="end num">${baht(r.cost * r.p)}</span></button>${tqBar(r)}${TQ.open === r.id ? `<div class="tqm"><ol>${r.live.map((x, i) => `<li data-s="${i < tqAt(r) ? 'done' : i === tqAt(r) ? 'now' : ''}">${i < tqAt(r) ? ic('check', 17) : '<i></i>'}${li2(x)}</li>`).join('')}</ol><div class="duo"><button type="button" class="btn sm" data-do="todo" data-n="${t('tq_open')}">${t('tq_open')}</button><button type="button" class="btn sm" data-do="tqstop" data-v="${r.id}">${t('tq_hold')}</button></div></div>` : ''}</div>`;
const tqWait = r => `<div class="tqr${r.fresh ? ' fresh' : ''}" data-id="${r.id}"><div class="tqh">${bead(mate(r.who), '', 'md')}<span class="tx"><b>${esc(li2(r.n))}</b><small><i>${esc(mate(r.who).n)}</i> ${li2(r.why)}</small></span><button type="button" class="rb go2" data-do="tqnow" data-v="${r.id}" aria-label="${t('tq_now')}: ${esc(li2(r.n))}" title="${t('tq_now')}">${ic('play', 19)}</button></div></div>`;
const tqSug = r => `<div class="tqr" data-id="${r.id}"><div class="tqh top">${bead(mate(r.who), '', 'md')}<span class="tx"><b>${li2(r.n)}</b><small>${li2(r.why)}</small><span class="duo"><button type="button" class="btn sm ink" data-do="tqstart" data-v="${r.id}">${t('tq_start', r.cost)}</button><button type="button" class="btn sm" data-do="tqskip" data-v="${r.id}">${t('tq_skip')}</button></span></span></div></div>`;
const tqAll = () => TQ.week.reduce((s, d) => s + d.l.length, 0), tqFlat = () => TQ.week.flatMap((d, i) => d.l.map(x => ({ d, i, x }))), tqName = x => Array.isArray(x[1]) ? x[1] : DONEN[x[1]];
const tqWeek = () => `<div class="tqk" tabindex="0" role="slider" aria-label="${t('tq_d')}" aria-valuemin="1" aria-valuemax="${tqAll()}">${TQ.week.map(d => `<div><span>${d.l.map(([k]) => bead(mate(k), '', 'xs')).join('')}</span><b>${li2(d.d)}</b></div>`).join('')}</div><div class="tqrd" aria-live="polite"></div>`;
const tqSum = () => [TQ.ask.length ? `<b>${t('tq_a', TQ.ask.length)}</b>` : t('tq_a0'), TQ.run.length ? t('tq_r1', TQ.run.length) : '', TQ.next.length ? t('tq_n1', TQ.next.length) : ''].filter(Boolean).map(x => `<span class="nw">${x}</span>`).join(' ');

/* ── ขยับ ── */
const tqTo = (i, now) => { const d = $('.tqdk .deck', docEl), e = d && $$(':scope > *', d)[i]; if (e && d.scrollWidth > d.clientWidth + 4) d.scrollTo({ left: e.offsetLeft - (d.clientWidth - e.offsetWidth) / 2, behavior: now || calm.matches ? 'instant' : 'smooth' }); };
function tqGo(i) { // ดูเรื่องถัดไป: ช่องล่างเปลี่ยนตาม
  if (i === TQ.i || !TQ.ask[i]) return; TQ.i = i; if (TQ.edit) tqEditEnd(); $$('.tqc', docEl).forEach((c, k) => c.classList.toggle('cur', k === i)); morph(dock, drawBar); R.wake();
}
const tqEditEnd = () => { const a = TQ.ask.find(x => x.k === 'mail'), e = $('#tqed', docEl); if (a && e) a.own = e.value.trim() || a.own; TQ.edit = false; const b = $('.tqc[data-id=mail] .tqb', docEl); if (b && a) { b.innerHTML = TQB.mail(a); text(b); } };
const tqSnap = () => { const s = JSON.stringify(TQ); return () => { TQ = JSON.parse(s); tqPaint(); }; };
function tqPaint() { TQ.i = clamp(TQ.i, 0, Math.max(0, TQ.ask.length - 1)); tqStates(); if (S.doc === 'tasks') { morph(dock, () => drawDoc()); [...TQ.run, ...TQ.next].forEach(r => { r.fresh = 0; }); } }
function tqOut(fn) { // การ์ดที่ตอบแล้วยุบลงไปเป็นแถวในงานที่กำลังทำ
  const c = $('.tqc.cur', docEl); if (!c || calm.matches) return fn(); c.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(70px) scale(.86)' }], { duration: 300, easing: 'cubic-bezier(.4,0,.7,.2)', fill: 'forwards' }).finished.then(() => S.doc === 'tasks' && fn());
}
const tqFree = id => !TQ.run.some(r => r.who === id) && !TQ.ask.some(a => a.who === id);
const tqRun = r => { r.p ||= 0; r.fresh = 1; TQ.run.unshift(r); };
function tqPull() { for (const r of [...TQ.next]) if (r.after && !TQ.ask.some(a => a.id === r.after) && !TQ.run.some(x => x.id === r.after || x.who === r.who)) { TQ.next.splice(TQ.next.indexOf(r), 1); tqRun(r); } }
const tqFor = q => /โปสเตอร์|ภาพ|รูป|ออกแบบ|ป้าย|โลโก้|poster|picture|design|logo|sign/i.test(q) ? 'fin' : /เว็บ|หน้าเมนู|site|web|page/i.test(q) ? 'pim' : /โพสต์|แคปชัน|ตอบ|อีเมล|ข้อความ|เขียน|post|caption|reply|write|email/i.test(q) ? 'nok' : 'rae';
function tqAdd(q) {
  const m = TEAM.find(d => new RegExp('^@?' + d.n + '[\\s,:]', 'i').test(q)), who = m ? m.id : TQ.who === 'lead' ? tqFor(q) : TQ.who, n = m ? q.replace(/^\S+\s*/, '') : q; const r = { id: 'x' + Date.now(), who, n: [n, n], cost: 2, sec: 24, live: [['อ่านงาน', 'Reading the task'], ['ลงมือทำ', 'Working on it'], ['ตรวจอีกรอบ', 'Checking it']] };
  if (tqFree(who)) tqRun(r); else { r.why = [t('tq_wait', mate(who).n), t('tq_wait', mate(who).n)]; r.after = TQ.run.find(x => x.who === who)?.id || TQ.ask.find(a => a.who === who)?.id; r.fresh = 1; TQ.next.unshift(r); }
  say.value = ''; grow(); if (touch.matches) say.blur(); TQ.add = false; tqPaint(); R.flash(); const e = $(`.tqr[data-id=${r.id}]`, docEl); if (e) { const y = e.getBoundingClientRect(); if (y.top < 90 || y.bottom > innerHeight - dock.offsetHeight - 30) scr.scrollBy({ top: y.top - innerHeight * .4, behavior: calm.matches ? 'instant' : 'smooth' }); } toast(t('tq_pickd', mate(who).n));
}
function tqTick() { // งานเดินต่อระหว่างที่เปิดหน้านี้ แตะเฉพาะตัวหนังสือและจุดที่เปลี่ยน
  later(() => {
    if (!document.hidden) for (const r of [...TQ.run]) {
      const was = tqAt(r); r.p = Math.min(1, r.p + .5 / r.sec); const e = $(`.tqr[data-id=${r.id}]`, docEl); if (r.p >= 1) { TQ.run.splice(TQ.run.indexOf(r), 1); TQ.week[6].l.push([tqWho({ ...r, p: .99 }).id, r.n, r.cost]); if (TQ.open === r.id) TQ.open = ''; TQ.cur = -1; tqPull(); R.flash(); tqPaint(); return; }
      if (!e) continue; $('.end', e).textContent = baht(r.cost * r.p); const g = $('.tqg', e), k = Math.max(1, Math.round(r.p * 24)); if ($$('.on', g).length !== k) g.outerHTML = tqBar(r); if (tqAt(r) !== was) { $('small', e).innerHTML = tqLive(r); const b = $('.bead', e), d = tqWho(r); b.outerHTML = bead(d, 'work', 'md'); if (TQ.open === r.id) $$('.tqm li', e).forEach((l, i) => { const s = i < tqAt(r) ? 'done' : i === tqAt(r) ? 'now' : ''; if (l.dataset.s !== s) { l.dataset.s = s; const x = l.firstElementChild; x.outerHTML = s === 'done' ? ic('check', 17) : '<i></i>'; } }); R.wake(); }
    }
    tqTick();
  }, 500);
}
function tqRead(i) { // กองหน้าทีม: แตะหน้าไหนก็บอกงานของตัวนั้น
  const l = tqFlat(), k = i < 0 ? l.length - 1 : clamp(i, 0, l.length - 1), h = $('.tqk', docEl), o = l[k]; if (!o || !h) return; TQ.cur = k; $$('.bead', h).forEach((b, j) => b.classList.toggle('sel', j === k)); const n = li2(tqName(o.x)), who = mate(o.x[0]); h.setAttribute('aria-valuenow', k + 1); h.setAttribute('aria-valuetext', `${li2(o.d.d)}, ${who.n}, ${n}, ${baht(o.x[2])}`);
  $('.tqrd', docEl).innerHTML = `<span class="tx"><b>${esc(n)}</b><small>${esc(who.n)} ${li2(o.d.d)} <span class="num">${baht(o.x[2])}</span></small></span>${TQW[o.x[1]] ? `<button type="button" class="btn sm" data-do="doc" data-v="works" data-to="${TQW[o.x[1]]}">${t('tq_see')}</button>` : ''}`;
}

Object.assign(DOC, { tasks: {
  title: 'tasks', icon: 'tasks', at: 'dex', cls: 'tkp', parts: () => [['t-ask', t('tq_w')], ['t-run', t('tq_r')], ['t-next', t('tq_n')], ['t-sug', t('tq_s')], ['t-done', t('tq_d')]].filter(([id]) => document.getElementById(id)),
  power: () => tqNow()?.k === 'cap' && !TQ.add && !TQ.far ? RANK['q_' + TQ.cap] : .6,
  enter(o) { Object.assign(TQ, { add: !!o.add, far: false, edit: false, open: '', cur: -1 }); if (o.id) TQ.i = Math.max(0, TQ.ask.findIndex(a => a.id === o.id)); },
  html: () => `${dhead(t('tq_h'), tqSum())}${TQ.ask.length ? `<section id="t-ask" class="tqdk" aria-label="${t('tq_w')}"><div class="dck"><div class="deck" style="--n:${TQ.ask.length}">${TQ.ask.map(tqCard).join('')}</div></div></section>` : ''}
<div class="tq2"><section id="t-run"><h2>${t('tq_r')}</h2>${TQ.run.length ? `<div class="grp">${TQ.run.map(tqRow).join('')}</div>` : `<p class="ld">${t('tq_none')}</p>`}</section>
${TQ.next.length ? `<section id="t-next"><h2>${t('tq_n')}</h2><div class="grp">${TQ.next.map(tqWait).join('')}</div></section>` : ''}
${TQ.sug.length ? `<section id="t-sug"><h2>${t('tq_s')}</h2><div class="grp">${TQ.sug.map(tqSug).join('')}</div></section>` : ''}<section id="t-done"><h2>${t('tq_dn', tqAll())}</h2>${tqWeek()}</section></div>`,
  mount() {
    tqTo(TQ.i, true); tqRead(TQ.cur); tqTick(); const d = $('.tqdk .deck', docEl); d?.addEventListener('scroll', () => { clearTimeout(TQ._sc); TQ._sc = setTimeout(() => { if (S.doc !== 'tasks' || d.scrollWidth <= d.clientWidth + 4) return; const m = d.getBoundingClientRect().x + d.clientWidth / 2, w = $$(':scope > *', d), c = x => { const r = x.getBoundingClientRect(); return Math.abs(r.x + r.width / 2 - m); }; if (w.length) tqGo(w.indexOf(w.reduce((a, b) => c(b) < c(a) ? b : a))); }, 80); }, { passive: true });
    d?.addEventListener('click', e => { const c = e.target.closest('.tqc'); if (c && !c.classList.contains('cur')) { tqTo(+c.dataset.i); tqGo(+c.dataset.i); } });
    const k = $('.tqk', docEl), near = e => { const b = $$('.bead', k); let m = 0, best = 1e9; b.forEach((x, i) => { const r = x.getBoundingClientRect(), q = Math.hypot(e.clientX - r.x - r.width / 2, (e.clientY - r.y - r.height / 2) * .8); if (q < best) { best = q; m = i; } }); return m; }; for (const ev of ['pointermove', 'pointerdown']) k.addEventListener(ev, e => { const i = near(e); if (i !== TQ.cur) tqRead(i); });
    k.addEventListener('keydown', e => { const n = tqAll(), i = { ArrowLeft: TQ.cur - 1, ArrowDown: TQ.cur - 1, ArrowRight: TQ.cur + 1, ArrowUp: TQ.cur + 1, Home: 0, End: n - 1 }[e.key]; if (i === undefined) return; e.preventDefault(); e.stopPropagation(); tqRead(clamp(i, 0, n - 1)); });
  },
  bar() {
    const a = tqNow(); if (!a || TQ.add || TQ.far) return ''; const plus = `<button type="button" class="rb fnd" data-do="tqadd" data-al="tq_add">${ic('plus', 22)}</button>`;
    if (a.k === 'mail') return `${plus}<button type="button" class="btn" data-do="tqno">${t('tq_no')}</button><button type="submit" class="btn ink">${t('tq_yes')}</button>`;
    if (a.k === 'pick') return `${plus}<div class="lrow abx" role="radiogroup" aria-label="${t('tq_two')}" style="--n:2"><i class="lens"></i>${['A', 'B'].map((x, i) => `<button type="button" role="radio" data-do="lpick" data-i="${i}">${x}</button>`).join('')}</div><button type="submit" class="btn ink">${t('tq_use', 'AB'[TQ.pick])}</button>`;
    return pbar(t('tq_raise'), [['q_0', th('หยุด', 'Stop')], ['q_20', '+20'], ['q_40', '+40'], ['q_60', '+60']], `${plus}<span class="pi">${tqPi(a)}</span>`, `<button type="submit" class="btn ink">${t(TQ.cap ? 'tq_go' : 'tq_end')}</button>`);
  },
  barred() {
    const a = tqNow(); if (!a || TQ.add || TQ.far) return; if (a.k === 'pick') lrow($('#act .abx'), { n: 2, cur: TQ.pick, pick: i => tqCov(i) });
    if (a.k === 'cap') pdial(['q_0', 'q_20', 'q_40', 'q_60'], 'q_' + TQ.cap, v => { TQ.cap = +v.slice(2); $('#act .pi').innerHTML = tqPi(a); $('#act .btn.ink').textContent = t(TQ.cap ? 'tq_go' : 'tq_end'); const d = $('.tqd', docEl); if (d) d.outerHTML = tqDots(a); });
  },
  scroll() { // การ์ดพ้นจอแล้วต้องกดตอบไม่ได้ ช่องล่างจึงกลายเป็นช่องสั่งงาน
    const d = $('.tqdk', docEl), f = !!d && d.getBoundingClientRect().bottom < 190; if (f === TQ.far) return; TQ.far = f; if (!TQ.add) morph(dock, drawBar);
  },
  lead() { leadEl.setAttribute('aria-label', t('tq_who')); return bead(mate(TQ.who), '', 'xs'); },
  leadDo: b => pop([`<div class="lbl">${t('tq_who')}</div>`, ...TEAM.map(d => `<button type="button" class="it tap" data-do="tqset" data-v="${d.id}">${bead(d, '', 'xs')}<span class="tx">${d.id === 'lead' ? t('tq_any') : esc(d.n)}</span><span class="end num">${d.id === TQ.who ? ic('check', 18) : t('tq_left', Math.floor(CAPS[d.cap] - d.used))}</span></button>`)], b),
  hint: () => TQ.who === 'lead' ? t('tq_ph') : t('tq_ph1', mate(TQ.who).n), send: q => tqAdd(q), submit: () => tqYes(), leave() { clearTimeout(TQ._sc); clearTimeout(TQ._bl); TQ.add = false; tqStates(); },
} });
const tqPi = a => TQ.cap ? `<small>${t('tq_new')}</small><b class="num">฿${a.used + TQ.cap}</b>` : `<small>${t('tq_stop1')}</small><b class="s">${t('tq_keep', a.done)}</b>`;
const tqCov = i => { TQ.pick = i; $$('.tqp button', docEl).forEach((b, k) => b.setAttribute('aria-pressed', k === i)); const b = $('#act .btn.ink'); if (b) b.textContent = t('tq_use', 'AB'[i]); };
function tqYes() {
  if (!tqNow() || TQ.far) return; if (TQ.edit) tqEditEnd(); const a = tqNow(), back = tqSnap(); if (a.k !== 'cap' || TQ.cap) { R.flash(); }
  if (a.k === 'cap' && !TQ.cap) return tqOut(() => { TQ.ask.splice(TQ.i, 1); tqPaint(); toast(t('tq_ended'), t('undo'), back); });
  tqOut(() => {
    TQ.ask.splice(TQ.i, 1); if (a.k === 'pick') tqRun({ id: 'cover', who: 'fin', n: ['ทำปกเพจขนาดจริง', 'Make the page cover'], cost: 2.4, sec: 20, live: [['ขยายภาพที่เลือก', 'Enlarging your pick'], ['ปรับให้พอดีมือถือ', 'Fitting it to phones'], ['ตรวจตัวหนังสือ', 'Checking the text']] });
    if (a.k === 'cap') { TQ.capped = a.used + TQ.cap; tqRun({ id: 'rain', who: 'fin', n: a.n, cost: 14, sec: 30, live: [['ร่างป้ายตั้งโต๊ะ', 'Sketching the table sign', 'fin'], ['ทำไฟล์พิมพ์', 'Making the print file', 'fin'], ['ใส่เมนูในเว็บ', 'Adding the menu to the site', 'pim'], ['ลองดูบนมือถือ', 'Checking on a phone', 'pim']] }); }
    tqPull(); tqPaint(); toast(a.k === 'mail' ? t('tq_sent') : a.k === 'pick' ? t('tq_used', 'Fin', 'AB'[TQ.pick]) : t('tq_on', li2(a.n)), t('undo'), back);
  });
}
Object.assign(ACT, {
  tqadd: () => { TQ.add = true; morph(dock, drawBar); say.focus({ preventScroll: true }); }, tqset: b => { hidePop(); TQ.who = b.dataset.v; leadEl.innerHTML = bead(mate(TQ.who), '', 'xs'); hint(); say.focus({ preventScroll: true }); },
  tqno: () => { if (TQ.edit) tqEditEnd(); const back = tqSnap(); tqOut(() => { TQ.ask.splice(TQ.i, 1); tqPull(); tqPaint(); toast(t('tq_kept'), t('undo'), back); }); },
  tqedit: () => { TQ.edit = true; const b = $('.tqc[data-id=mail] .tqb', docEl); b.innerHTML = TQB.mail(TQ.ask.find(a => a.k === 'mail')); text(b); const e = $('#tqed'); e.style.height = e.scrollHeight + 2 + 'px'; e.focus({ preventScroll: true }); e.setSelectionRange(e.value.length, e.value.length); },
  tqcov: b => { const i = +b.dataset.v, h = $('#act .abx'); if (tqNow()?.k === 'pick' && h) lput(h, i); tqCov(i); },
  tqopen: b => { const id = b.dataset.v; TQ.open = TQ.open === id ? '' : id; $$('#t-run .tqr', docEl).forEach(e => { const r = TQ.run.find(x => x.id === e.dataset.id); e.outerHTML = tqRow(r); }); const e = $(`.tqr[data-id=${id}]`, docEl); $('.tqh', e).focus({ preventScroll: true }); if (TQ.open) clearDock(e); },
  tqstop: b => { const i = TQ.run.findIndex(r => r.id === b.dataset.v), [r] = TQ.run.splice(i, 1); r.why = DICT.tq_held; r.after = ''; r.fresh = 1; TQ.open = ''; TQ.next.unshift(r); tqPaint(); }, tqnow: b => { const i = TQ.next.findIndex(r => r.id === b.dataset.v), [r] = TQ.next.splice(i, 1); tqRun(r); tqPaint(); R.flash(); },
  tqstart: b => { const back = tqSnap(), i = TQ.sug.findIndex(r => r.id === b.dataset.v), [r] = TQ.sug.splice(i, 1); if (tqFree(r.who)) tqRun(r); else { r.why = [t('tq_wait', mate(r.who).n), t('tq_wait', mate(r.who).n)]; r.after = TQ.run.find(x => x.who === r.who)?.id || TQ.ask.find(a => a.who === r.who)?.id; r.fresh = 1; TQ.next.unshift(r); } tqPaint(); R.flash(); toast(t('tq_pickd', mate(r.who).n), t('undo'), back); },
  tqskip: b => { const back = tqSnap(); TQ.sug = TQ.sug.filter(r => r.id !== b.dataset.v); tqPaint(); toast(t('tq_skd'), t('undo'), back); },
});
// ปิดแป้นพิมพ์โดยไม่ได้พิมพ์อะไร = กลับไปที่เรื่องที่รอคุณ
say.addEventListener('blur', () => { if (S.doc !== 'tasks' || !TQ.add) return; clearTimeout(TQ._bl); TQ._bl = setTimeout(() => { if (S.doc === 'tasks' && TQ.add && !say.value.trim() && $('#pop').hidden && !dock.contains(document.activeElement) && TQ.ask.length) { TQ.add = false; morph(dock, drawBar); } }, 260); });
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || S.doc !== 'tasks' || S.open || !$('#pop').hidden) return; if (TQ.edit) { e.preventDefault(); tqEditEnd(); $('[data-do=tqedit]', docEl)?.focus({ preventScroll: true }); } else if (TQ.add && TQ.ask.length) { e.preventDefault(); say.value = ''; grow(); TQ.add = false; morph(dock, drawBar); $('#act .fnd')?.focus({ preventScroll: true }); } });
docEl.addEventListener('input', e => { if (e.target.id === 'tqed') { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 2 + 'px'; } });

/* หน้าย่อยของ Dex ใช้แถบซ้ายและงบของทีมชุดเดียวกับหน้า Dex */
Object.defineProperty(PAGE.doc, 'ring', { get: () => dnow().at === 'dex' ? PAGE.dex.ring : undefined });
for (const k of ['mate', 'newdex', 'xback']) { const f = ACT[k]; ACT[k] = (b, e) => { if (S.page === 'doc') goPage('dex'); return f(b, e); }; }
tqStates();
Object.assign(SCENE, {
  tasks: Object.assign(() => { TQ = TQ0(); openDocPage('tasks', { still: true }); }, { page: 'doc' }), taskpick: Object.assign(() => { TQ = TQ0(); openDocPage('tasks', { still: true, id: 'pick' }); }, { page: 'doc' }), taskcap: Object.assign(() => { TQ = TQ0(); openDocPage('tasks', { still: true, id: 'cap' }); }, { page: 'doc' }),
});
