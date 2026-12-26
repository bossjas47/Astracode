// ตั้งค่า → Appearance / AI / Agent (โหลดเมื่อเปิดแท็บครั้งแรก) · ใช้ของ app.js: api, toast, esc, me
// Appearance + Agent เก็บต่อเครื่อง (localStorage) · AI เก็บกับบัญชี (PUT /api/me) ใช้ได้ทุกเครื่อง
(() => {
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { if (v == null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* โหมดส่วนตัว: ใช้ได้แค่รอบนี้ */ } };
  const row = (t, d, ctl, cls = '', tag = 'div') => `<${tag} class="set-row ${cls}"><span class="set-l"><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span>${ctl}</${tag}>`;
  const seg = (key, opts, cur, name) => `<div class="seg" role="group" aria-label="${name}" data-seg="${key}">${opts.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${cur === k}" class="${cur === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const sel = (key, opts, cur, name) => `<select data-sel="${key}" aria-label="${name}">${opts.map(([k, l]) => `<option value="${k}" ${String(cur) === String(k) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const sw = (key, on, name) => `<span class="sw"><input type="checkbox" data-sw="${key}" aria-label="${name}" ${on ? 'checked' : ''}><span></span></span>`;
  const segPick = (host, fn) => host.addEventListener('click', e => { const b = e.target.closest('[data-seg] button'); if (!b) return; const g = b.parentElement; g.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); fn(g.dataset.seg, b.dataset.v); });

  // ---------- Appearance ----------
  const ACCENTS = [['', 'Kyber', '#ee5a27'], ['violet', 'Violet', '#a5a8ff'], ['blue', 'Blue', '#6cb6ff'], ['teal', 'Teal', '#3fd0c2'], ['green', 'Green', '#5fd38d'], ['amber', 'Amber', '#f3b45a'], ['coral', 'Coral', '#ff8a73'], ['pink', 'Pink', '#f58fc0']];
  const LOOK = { theme: 'light', ui_accent: '', ui_font: '', fsize: 'm', ui_density: '', ui_radius: '', fx: 'auto', pet: '' }; // ค่าเริ่มต้น
  function look(host) {
    const v = k => get(k) ?? LOOK[k];
    host.innerHTML = `<div class="set-prev" aria-hidden="true"><div class="msg user"><div class="b">สรุปยอดขายเดือนนี้ให้หน่อย</div></div><p>ยอดขายรวม ฿128,400 เพิ่มขึ้น 12% จากเดือนก่อน ดูรายละเอียดได้ใน <a>รายงานฉบับเต็ม</a></p><div class="row"><span class="btn blue sm">Primary</span><span class="btn out sm">Secondary</span></div></div>
      ${row('Theme', '', seg('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], v('theme'), 'Theme'))}
      ${row('Accent color', L4('ลิงก์ รายการที่เลือก และแสงตอน AI คิด', 'Links, the selected item and the light while the AI thinks'), `<div class="set-sw" role="group" aria-label="Accent color">${ACCENTS.map(([k, l, c]) => `<button type="button" data-ac="${k}" title="${l}" aria-label="${l}" aria-pressed="${v('ui_accent') === k}" class="${v('ui_accent') === k ? 'on' : ''}" style="--s:${c}"></button>`).join('')}</div>`)}
      ${row('Font', '', seg('ui_font', [['', 'Kyber'], ['system', 'System'], ['inter', 'Inter'], ['mono', 'Mono']], v('ui_font'), 'Font'))}
      ${row('Text size', 'ขนาดตัวอักษรของข้อความแชตและเนื้อหา', seg('fsize', [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']], v('fsize'), 'Text size'))}
      ${row('Density', 'ระยะห่างของรายการและข้อความ', seg('ui_density', [['compact', 'Compact'], ['', 'Default'], ['roomy', 'Roomy']], v('ui_density'), 'Density'))}
      ${row('Corners', '', seg('ui_radius', [['sharp', 'Sharp'], ['soft', 'Soft'], ['', 'Round']], v('ui_radius'), 'Corners'))}
      ${row('Glass effect', 'Auto ปิดเบลอเองบนเครื่องสเปกต่ำ', seg('fx', [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']], v('fx'), 'Glass effect'))}
      ${row('Mascot', L4('ผลึกในหน้าเริ่มแชตและตอน AI กำลังคิด', 'The crystal on a new chat and while the AI thinks'), seg('pet', [['', 'On'], ['0', 'Off']], v('pet'), 'Mascot'))}
      <div class="set-foot"><small>บันทึกในเครื่องนี้เท่านั้น</small><button type="button" class="btn out sm" data-reset>Reset</button></div>`;
    const apply = () => window.applyTheme?.();
    segPick(host, (k, val) => { put(k, val); apply(); });
    host.querySelector('.set-sw').onclick = e => { const b = e.target.closest('[data-ac]'); if (!b) return; host.querySelectorAll('[data-ac]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); put('ui_accent', b.dataset.ac); apply(); };
    host.querySelector('[data-reset]').onclick = () => { for (const k of Object.keys(LOOK)) put(k, null); apply(); look(host); toast('Appearance reset', 'ok'); };
  }

  // ---------- AI ----------
  function ai(host, close) {
    const p = { ...(me.prefs || {}) };
    const save = async body => { try { await api('/me', { method: 'PUT', body }); return true; } catch (x) { toast(x.message, 'bad'); return false; } };
    host.innerHTML = `
      ${row('What should the AI call you?', '', `<input type="text" data-callme maxlength="40" value="${esc(p.name || '')}" placeholder="เช่น บอส" aria-label="What should the AI call you?">`)}
      ${row('Tone', 'น้ำเสียงของคำตอบ', seg('tone', [['', 'Default'], ['friendly', 'Friendly'], ['formal', 'Formal'], ['direct', 'Direct']], p.tone || '', 'Tone'))}
      ${row('Answer length', '', seg('length', [['short', 'Short'], ['', 'Balanced'], ['long', 'Detailed']], p.length || '', 'Answer length'))}
      ${row('Reply language', 'Auto = ตอบตามภาษาที่คุณพิมพ์', seg('lang', [['', 'Auto'], ['th', 'ไทย'], ['en', 'English']], p.lang || '', 'Reply language'))}
      ${row('Custom instructions', 'ส่งไปกับทุกแชต เช่น อาชีพ งานที่ทำ รูปแบบคำตอบที่ชอบ', `<textarea data-custins rows="5" maxlength="3000" aria-label="Custom instructions" placeholder="เช่น ฉันเป็นเจ้าของร้านกาแฟ ตอบเป็นข้อ ๆ พร้อมตัวอย่าง">${esc(me.instructions || '')}</textarea><div class="set-foot"><small data-cnt></small><button type="button" class="btn blue sm" data-setsave>Save</button></div>`, 'wide')}
      ${row(L4('ความจำ', 'Memory'), L4('AI จำเรื่องที่ใช้ได้นาน เช่น ชื่อ งานที่ทำ แบบที่ชอบ แล้วใช้ในทุกแชต', 'The AI remembers lasting things, such as your name, work and preferences, and uses them in every chat'), seg('auto_memory', [['1', L4('จำเอง', 'Auto')], ['0', L4('ถามก่อน', 'Ask first')], ['-1', L4('ปิด', 'Off')]], String(me.auto_memory ?? 1), L4('ความจำ', 'Memory')))}
      ${row('Auto-compact long chats', 'แชตยาวมาก: สรุปส่วนเก่าให้อัตโนมัติ คุยต่อได้ไม่สะดุด', sw('auto_compact', me.auto_compact, 'Auto-compact long chats'), '', 'label')}
      ${row(L4('ย่อเมื่อ context ถึง', 'Shorten at'), L4('แนะนำ 400k หรือพิมพ์ /autocompact ในช่องแชต', '400k is suggested. You can also type /autocompact in a chat'), `<button type="button" class="btn out sm" data-ac>${me.compact_at ? acK(me.compact_at) : L4('ค่าปกติ', 'Standard')}</button>`)}
      <div class="set-foot"><small>บันทึกกับบัญชี ใช้ได้ทุกเครื่อง มีผลกับข้อความถัดไป</small><button type="button" class="btn out sm" data-mem>${L4('ดูสิ่งที่จำไว้', 'See what it remembers')}</button></div>`;
    const savePrefs = async () => { if (await save({ prefs: p })) me.prefs = { ...p }; };
    segPick(host, async (k, val) => {
      if (k === 'auto_memory') { if (await save({ [k]: +val })) me[k] = +val; else ai(host, close); return; }
      if (val) p[k] = val; else delete p[k]; savePrefs();
    });
    const name = host.querySelector('[data-callme]'); name.onchange = () => { const n = name.value.trim(); if (n) p.name = n; else delete p.name; savePrefs(); };
    const ins = host.querySelector('[data-custins]'), cnt = host.querySelector('[data-cnt]'), count = () => { cnt.textContent = ins.value.length + ' / 3000'; }; ins.oninput = count; count();
    host.querySelector('[data-setsave]').onclick = async () => { if (await save({ instructions: ins.value })) { me.instructions = ins.value; toast('Saved', 'ok'); } };
    host.querySelectorAll('[data-sw]').forEach(c => { c.onchange = async () => { const k = c.dataset.sw, on = c.checked; if (await save({ [k]: on })) me[k] = on; else c.checked = !on; }; });
    host.querySelector('[data-mem]').onclick = memorySheet; host.querySelector('[data-ac]').onclick = () => acOpen();
  }

  // ---------- Agent (แอปคอม) : คีย์ชุดเดียวกับแผง "ทำงานกับคอม" ในหน้าแชต ----------
  const MODES = [['plan', 'วางแผนก่อน (ยังไม่แก้อะไร)'], ['ask', 'ถามก่อนทุกครั้ง'], ['edits', 'แก้ไฟล์เอง · ถามก่อนรันคำสั่ง'], ['auto', 'ทำเองทั้งหมด (คำสั่งอันตรายยังถาม)'], ['yolo', 'ไม่ถามอะไรเลย (รวมลบไฟล์/นอกโฟลเดอร์)']];
  function agent(host) {
    const D = window.astraDesktop, on = (k, def) => (get(k) ?? def) === '1';
    host.innerHTML = `
      ${row('Permission mode', 'Agent ต้องขออนุญาตก่อนทำอะไรบ้าง', sel('pcAgentMode', MODES, MODES.some(x => x[0] === get('pcAgentMode')) ? get('pcAgentMode') : 'auto', 'Permission mode'))}
      ${row('After a plan is approved', 'โหมดที่ใช้ลงมือทำหลังคุณอนุมัติแผน', sel('pcAgentExec', MODES.slice(1, 4), get('pcAgentExec') || 'edits', 'After a plan is approved'))}
      ${row('Work type', '', seg('pcAgentStyle', [['code', 'Code'], ['work', 'Documents']], get('pcAgentStyle') === 'work' ? 'work' : 'code', 'Work type'))}
      ${row('Max rounds', 'จำนวนรอบสูงสุดต่อคำสั่ง', sel('pcAgentMax', [30, 80, 150, 200].map(n => [n, n]), +get('pcAgentMax') || 80, 'Max rounds'))}
      ${row('Long tasks', 'ครบรอบแล้วทำต่อเองเป็นช่วง ๆ จนเสร็จหรือครบเวลา คอมไม่หลับระหว่างทำ', sel('pcAgentHours', [[0, 'Off'], [2, '2 ชม.'], [6, '6 ชม.'], [12, '12 ชม.'], [24, '24 ชม.']], +get('pcAgentHours') || 0, 'Long tasks'))}
      ${row('Spend cap per task', 'หยุดเองเมื่อใช้เงินถึงเพดาน', sel('pcAgentBudget', [[0, 'No cap'], [5, '฿5'], [20, '฿20'], [50, '฿50'], [100, '฿100']], +get('pcAgentBudget') || 0, 'Spend cap per task'))}
      ${row('Opus advisor', 'วางแผนตอนเริ่ม ช่วยตอนติด ตรวจงานตอนจบ (ใช้ลิมิตเพิ่มเล็กน้อย)', sw('pcAdvisor', on('pcAdvisor', '1'), 'Opus advisor'), '', 'label')}
      ${row('Project memory', 'จำบทเรียนจากงานก่อนไว้ใน .kyber/memory.md', sw('pcMemory', on('pcMemory', '1'), 'Project memory'), '', 'label')}
      ${row('Approve from phone', 'สั่งงานและกดอนุญาตจากมือถือได้ (เปิดแชตเดียวกันในมือถือ)', sw('pcAgentRemote', on('pcAgentRemote', '0'), 'Approve from phone'), '', 'label')}
      ${D?.screen ? row('Screen control', 'ให้ AI เห็นหน้าจอและคุมเมาส์/คีย์บอร์ด · หยุดทันที: Ctrl+Alt+Esc', '<span class="set-state" data-scr>…</span>') : ''}
      ${D?.bar && /Windows/.test(navigator.userAgent) ? row('Command bar', 'แถบลอยสั่ง AI จากโปรแกรมไหนก็ได้ · Ctrl+Alt+Space แตะเพื่อพิมพ์ กดค้างเพื่อพูด', '<button type="button" class="btn out sm" data-cbar>Open</button>') : ''}
      <div class="set-foot"><small>บันทึกในเครื่องนี้เท่านั้น ใช้กับ Agent ในแอปคอม</small></div>`;
    host.addEventListener('change', e => { const s = e.target.closest('[data-sel]'), c = e.target.closest('[data-sw]'); if (s) put(s.dataset.sel, s.value); if (c) put(c.dataset.sw, c.checked ? '1' : '0'); });
    segPick(host, put);
    const scr = host.querySelector('[data-scr]');
    const draw = async () => { const ok = await D.screen.state().catch(() => false); scr.innerHTML = ok ? 'Allowed <button type="button" class="btn out sm" data-off>Revoke</button>' : 'Not allowed'; const b = scr.querySelector('[data-off]'); if (b) b.onclick = async () => { await D.screen.off().catch(() => {}); draw(); }; };
    if (scr) draw();
    const cb = host.querySelector('[data-cbar]'); if (cb) cb.onclick = () => D.bar.open().catch(() => {});
  }

  window.settingsTab = (tab, host, close) => ({ look, ai, agent })[tab]?.(host, close);
})();
