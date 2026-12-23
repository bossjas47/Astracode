// แผงสลับฉาก (ไม่ใช่ส่วนของสินค้า)
'use strict';
(() => {
  const el = document.getElementById('demo'), st = { motion: 'full', glass: 'auto', g: 0 }; let now = location.hash.slice(1) || 'new';
  const sets = [
    ['แชต', { new: 'แชตใหม่', talk: 'บทสนทนา', think: 'คิดแล้วเขียน', effort: 'โมเดลและความคิด', plus: 'เมนูบวก', chats: 'รายการแชต ค้นหา', limit: 'ลิมิตใกล้หมด' }],
    ['Code', { code: 'เริ่มโปรเจกต์', build: 'กำลังสร้าง', site: 'ตัวอย่างเว็บ', files: 'ไฟล์', talkc: 'คุยแก้ต่อ', ship: 'เผยแพร่' }],
    ['Dex', { dex: 'ทีมและงานใหม่', plan: 'แผนก่อนเริ่ม', job: 'ทีมกำลังทำ', desk: 'โต๊ะงาน', ask: 'ขออนุมัติ', done: 'งานเสร็จ', mate: 'หน้าของ Dex หนึ่งตัว', newdex: 'สร้าง Dex' }],
    ['งานของ Dex', { tasks: 'งานที่รอคุณ', taskpick: 'เลือกภาพ', taskcap: 'ชนเพดาน', sched: 'ตารางเวลา', schedtype: 'พิมพ์เพื่อตั้งเวลา', schedset: 'ปรับเวลา', works: 'ผลงาน', workopen: 'เปิดหนึ่งชิ้น', workedit: 'สั่งแก้', workv2: 'เทียบเวอร์ชัน' }],
    ['หน้าแรก เข้าสู่ระบบ', { home: 'หน้าแรก', login: 'เข้าสู่ระบบ', code2: 'ใส่รหัส', signup: 'สมัคร' }],
    ['แพลน จ่ายเงิน', { plans: 'แพลน', topup: 'เติม Wallet', pay: 'จ่ายด้วย PromptPay', paid: 'จ่ายสำเร็จ', slipbad: 'สลิปไม่ผ่าน', packs: 'แพ็กเสริม', plansout: 'แพลน ยังไม่ล็อกอิน' }],
    ['ราคา API', { prices: 'ราคาต่อคำถาม', tokens: 'ราคาต่อโทเคน', api: 'หน้า API', newkey: 'สร้างคีย์', apiout: 'API ยังไม่ล็อกอิน' }],
    ['บัญชี ทีม', { account: 'บัญชีและการใช้งาน', team: 'ทีม' }],
    ['คลังของฉัน', { workspace: 'Workspace', artifacts: 'Artifacts', artopen: 'เปิดหนึ่งชิ้น', artshare: 'แชร์', bookmarks: 'ที่บันทึก', myfiles: 'ไฟล์', libfind: 'ค้นทั้งคลัง' }],
    ['เว็บของฉัน Arena', { mysites: 'เว็บของฉัน', site2: 'เว็บที่ปิดอยู่', arena: 'Arena', arenago: 'โหวตคำตอบ' }],
  ], flat = sets.flatMap(([, o], i) => Object.keys(o).map(k => [k, i])), at = () => flat.findIndex(x => x[0] === now), nameOf = k => sets[flat.find(x => x[0] === k)?.[1]]?.[1][k] || '';
  const g = (k, items, cur) => `<div class="g">${items.map(([v, l]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
  const draw = () => {
    const n = flat.length, i = at(), on = el.classList.contains('on'), y = el.querySelector('#demop')?.scrollTop || 0, to = d => flat[(Math.max(i, 0) + d + n) % n][0];
    el.innerHTML = `<button aria-expanded="${on}" aria-controls="demop">${on ? 'ปิด' : 'ฉาก'}</button><div id="demop"><p>แผงของม็อกอัป ไม่ใช่ส่วนของเว็บ</p><div class="w"><a href="#${to(-1)}" data-stay aria-label="ฉากก่อนหน้า">&lt;</a><b>${i + 1}/${n}<span>${nameOf(now)}</span></b><a href="#${to(1)}" data-stay aria-label="ฉากถัดไป">&gt;</a></div>${sets.map(([t, o], j) => `<button class="h" data-k="set" data-v="${j}" aria-expanded="${st.g === j}">${t}<i>${Object.keys(o).length}</i></button>${st.g === j ? `<div class="l">${Object.entries(o).map(([k, l]) => `<a href="#${k}"${k === now ? ' aria-current="true"' : ''}>${l}</a>`).join('')}</div>` : ''}`).join('')}<p>ธีม</p>${g('theme', [['light', 'สว่าง'], ['dark', 'มืด']], document.documentElement.dataset.mode)}<p>ภาษา</p>${g('lang', [['th', 'ไทย'], ['en', 'English']], document.documentElement.lang)}<p>การเคลื่อนไหว</p>${g('motion', [['full', 'เต็ม'], ['still', 'นิ่ง'], ['lite', 'ประหยัด']], st.motion)}<p>แก้ว</p>${g('glass', [['auto', 'ออโต้'], ['lens', 'หักแสง'], ['frost', 'ฝ้า']], st.glass)}</div>`; el.querySelector('#demop').scrollTop = y;
  };
  st.g = flat[at()]?.[1] ?? 0; el.setAttribute('aria-label', 'แผงสลับฉากของม็อกอัป'); draw();
  el.addEventListener('click', e => {
    const b = e.target.closest('button,a'); if (!b) return;
    if (b.tagName === 'A') { const stay = 'stay' in b.dataset, back = b.getAttribute('aria-label'); if (b.getAttribute('href') === location.hash) V1.scene(b.hash.slice(1)); if (innerWidth < 900 && !stay) { el.classList.remove('on'); setTimeout(draw, 0); } if (stay) setTimeout(() => el.querySelector(`[aria-label="${back}"]`)?.focus(), 60); return; }
    const { k, v } = b.dataset; if (!k) el.classList.toggle('on'); if (k === 'set') st.g = st.g === +v ? -1 : +v; if (k === 'theme') V1.theme(v); if (k === 'lang') V1.setLang(v); if (k === 'motion') { st.motion = v; if (v === 'still') document.documentElement.dataset.motion = 'still'; else delete document.documentElement.dataset.motion; V1.setGlass(v === 'lite' ? 'solid' : 'auto'); } if (k === 'glass') { st.glass = v; V1.pin(v === 'auto' ? '' : v); } draw(); if (k) el.querySelector(`[data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true });
  });
  document.addEventListener('pointerdown', e => { if (el.classList.contains('on') && !el.contains(e.target) && innerWidth < 900) { el.classList.remove('on'); draw(); } });
  addEventListener('v1scene', e => { now = e.detail; const j = flat[at()]?.[1]; if (j !== undefined) st.g = j; draw(); }); if (/[?&]clean\b/.test(location.search)) el.dataset.hide = '';
  // ม็อกอัปรุ่นใหม่มาระหว่างเปิดอยู่: กลับมาที่ฉาก ธีม ภาษา และข้อความเดิม
  const hot = window.claude?.hot, say = document.getElementById('say'), back = d => { if (!d?.scene) return; if (d.lang !== document.documentElement.lang) V1.setLang(d.lang); V1.theme(d.theme); if (d.scene !== now) V1.scene(d.scene); if (d.say && /new|talk/.test(d.scene)) { say.value = d.say; say.dispatchEvent(new Event('input', { bubbles: true })); } draw(); };
  hot?.snapshot?.(() => ({ scene: now, theme: V1.S.theme, lang: document.documentElement.lang, say: say.value })); addEventListener('v1ready', () => hot?.ready ? hot.ready(back) : back(hot?.data), { once: true });
})();
