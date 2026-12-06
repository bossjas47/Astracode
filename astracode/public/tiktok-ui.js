// TikTok Auto (Beta): หน้าควบคุมในแอป Kyber Desktop · งานจริงทำใน Desktop (tiktok-electron.js) ผ่าน window.astraDesktop.tiktok
async function tiktokPage() {
  const tt = window.astraDesktop?.tiktok;
  const shell = body => page(nav() + `<div class="wrap tt-wrap k4-pg k4-tool"><section class="shop-hero"><h1>TikTok Auto <span class="pill">Beta</span></h1><p class="muted">โพสต์คลิปขายของลง TikTok ให้อัตโนมัติ · AI ดูคลิป เดาสินค้า เขียนแคปชัน ปักตะกร้า และตั้งเวลาโพสต์หลายบัญชี</p></section>${body}${footer()}</div>`);
  if (!tt) return shell(`<div class="card k4-gate"><b>ใช้ได้ในแอป Kyber Desktop เท่านั้น</b><p class="muted">ระบบเปิด TikTok ในเบราว์เซอร์บนคอมของคุณเอง (ล็อกอินเอง รหัสไม่ออกจากเครื่อง) จึงต้องเปิดหน้านี้จากแอป Desktop (Windows / Linux) และเปิดคอมค้างไว้ตอนให้โพสต์</p><a class="btn blue k4-pri" href="/#download">ดาวน์โหลดแอป Desktop</a></div>`);
  if (!me) return go('/login?next=/tiktok');
  let st = await tt.state().catch(e => ({ error: e.message })), open = new Set(), models = await (tt.models ? tt.models().catch(() => []) : []);
  const opts = (cur, dflt) => `<option value="">อัตโนมัติ (${dflt})</option>` + models.map(m => `<option value="${esc(m.id)}" ${m.id === cur ? 'selected' : ''}>${esc(m.id)}${m.multiplier ? ' ×' + m.multiplier : ''}</option>`).join('');
  const settingsOf = a => a.settings || {};
  const draw = () => {
    if (st.error) return shell(`<div class="card"><p class="err">${esc(st.error)}</p><p class="muted">อัปเดตแอป Desktop เป็นเวอร์ชันล่าสุดแล้วลองใหม่</p></div>`);
    if (!st.allowed) return shell(`<div class="card"><b>ใช้ได้กับแพลนที่ชำระเงิน</b><p class="muted">อัปเกรดแพลนเพื่อเปิด TikTok Auto</p><a class="btn blue" href="/plans">ดูแพลน</a></div>`);
    if (!st.consent) return shell(`<div class="card tt-consent"><b>ก่อนเริ่มใช้ โปรดอ่าน</b><ul>
        <li>ระบบควบคุมเว็บ TikTok แทนคุณ ซึ่ง<b>ขัดกับเงื่อนไขการใช้งานของ TikTok</b> บัญชีอาจถูกจำกัดการมองเห็นหรือถูกระงับ Kyber ไม่รับผิดชอบความเสียหายต่อบัญชี</li>
        <li>แนะนำให้<b>ทดลองกับบัญชีรอง</b>ก่อน และตั้งจำนวนโพสต์ต่อวันให้พอดี</li>
        <li>ถ้า TikTok ขอยืนยันตัวตน (CAPTCHA) ระบบจะ<b>หยุดบัญชีนั้นและแจ้งคุณ</b> ให้กดผ่านเอง ระบบไม่หลบหรือแก้ CAPTCHA ให้</li>
        <li>รหัสและการล็อกอิน TikTok <b>อยู่ในคอมนี้เท่านั้น</b> เมื่อโพสต์ล้ม แอปส่งภาพหน้าจอของขั้นที่ล้มให้ Kyber เพื่อแก้ระบบ (ไม่มีรหัสหรือคุกกี้)</li>
        <li>AI เดาสินค้าจากคลิป อาจปักตะกร้าผิดได้ ถ้าไม่แน่ใจจะโพสต์โดยไม่ปักตะกร้า</li></ul>
        <button class="btn blue" id="ttok">ยอมรับและเริ่มใช้</button></div>`), $('#ttok').onclick = async () => { st = { ...st, ...await tt.consent() }; draw(); };
    const acc = a => { const s = settingsOf(a), on = open.has(a.id);
      return `<div class="card tt-acc" data-id="${a.id}"><div class="tt-head"><div><b>${esc(a.label)}</b> ${a.paused ? `<span class="pill bad">หยุด: ${a.paused === 'captcha' ? 'รอยืนยันตัวตน' : 'หลุดล็อกอิน'}</span>` : ''}
          <div class="muted">${a.folder ? esc(a.folder) : 'ยังไม่เลือกโฟลเดอร์'} · รอโพสต์ ${a.pending} คลิป · วันนี้ ${a.today}/${s.perDay}</div></div>
          <div class="row"><button class="btn out sm" data-act="show">เปิดหน้าต่าง</button><button class="btn out sm" data-act="login">ล็อกอิน</button><button class="btn out sm" data-act="folder">เลือกโฟลเดอร์</button>${a.paused ? '<button class="btn blue sm" data-act="resume">ทำต่อ</button>' : ''}<button class="btn out sm" data-act="now" ${a.pending && a.folder ? '' : 'disabled'}>โพสต์ตอนนี้ 1 คลิป</button><button class="btn out sm" data-act="more">${on ? 'ซ่อนตั้งค่า' : 'ตั้งค่า'}</button></div></div>
        ${on ? `<form class="ed-f tt-set"><div class="form2">
          <div><label>ชื่อบัญชี (ไว้ดูเอง)</label><input name="label" value="${esc(a.label)}" maxlength="40"></div>
          <div><label>โพสต์สูงสุดต่อวัน</label><input name="perDay" type="number" min="1" max="50" value="${s.perDay}"></div>
          <div><label>เว้นระยะระหว่างโพสต์ (นาที)</label><input name="gapMin" type="number" min="10" max="600" value="${s.gapMin}"></div>
          <div><label>เริ่มโพสต์ได้ตั้งแต่</label><input name="from" type="time" value="${esc(s.from)}"></div><div><label>หยุดโพสต์หลัง</label><input name="to" type="time" value="${esc(s.to)}"></div></div>
          <label>รายชื่อสินค้าในร้าน/ตะกร้า (บรรทัดละ 1 ชื่อ ตรงกับชื่อใน TikTok Shop) · AI เลือกจากรายการนี้</label><textarea name="products" rows="6">${esc((a.products || []).join('\n'))}</textarea>
          <label>สไตล์แคปชัน (ไม่บังคับ) เช่น เป็นกันเอง ใส่อีโมจิ เน้นโปร</label><input name="style" value="${esc(a.style || '')}" maxlength="500">
          <div class="form2" style="margin-top:12px"><div><label>โมเดลเขียนแคปชัน + เดาสินค้า</label><select name="captionModel">${opts(a.captionModel, 'Gemini 3.8 Flash')}</select></div>
          <div><label>โมเดล AI ช่วยดูหน้าจอ (เมื่อหาปุ่มไม่เจอ)</label><select name="assistModel">${opts(a.assistModel, 'Gemini 4 Hydrogen')}</select></div></div>
          <label class="sw-row" style="margin-top:10px"><span class="sw"><input type="checkbox" name="assistOn" ${a.assistOff ? '' : 'checked'}><span></span></span> ให้ AI ช่วยดูหน้าจอเมื่อหน้า TikTok เปลี่ยน (เสียค่า AI เฉพาะตอนติด · ไม่กดปุ่มลบ/ออกจากระบบ/ชำระเงิน · ไม่แก้ CAPTCHA)</label>
          <div class="row" style="margin-top:12px"><button class="btn blue sm">บันทึก</button><button type="button" class="btn red sm" data-act="remove">ลบบัญชี</button></div></form>` : ''}</div>`; };
    shell(`<div class="card tt-top"><div><b>${st.running ? '<span class="k4-dot"></span> ทำงานอยู่' : 'หยุดอยู่'}</b> <span class="muted">${st.running ? 'โพสต์ตามคิวและเวลาที่ตั้ง · เปิดคอมและแอปค้างไว้' : 'กดเริ่มเพื่อโพสต์อัตโนมัติ'}</span></div>
        <div class="row"><button class="btn ${st.running ? 'red' : 'blue'}" id="ttrun">${st.running ? 'หยุด' : 'เริ่มอัตโนมัติ'}</button><button class="btn out" id="ttadd">+ เพิ่มบัญชี TikTok</button></div></div>
      ${st.accounts.length ? st.accounts.map(acc).join('') : '<div class="card muted">ยังไม่มีบัญชี กด "+ เพิ่มบัญชี TikTok" แล้วล็อกอินในหน้าต่างที่เปิดขึ้น จากนั้นเลือกโฟลเดอร์คลิปและใส่รายชื่อสินค้า</div>'}
      <div class="card"><b>ประวัติการทำงาน</b><div class="tt-log">${(st.log || []).map(l => `<div class="${l.kind}"><span class="muted">${when(l.at)}${l.acc ? ' · ' + esc(l.acc) : ''}</span> ${esc(l.text)}</div>`).join('') || '<span class="muted">ยังไม่มี</span>'}</div></div>`);
    $('#ttrun').onclick = async e => { e.target.disabled = true; try { st = { ...st, ...await tt.run(!st.running) }; } catch (x) { toast(x.message, 'bad'); } draw(); };
    $('#ttadd').onclick = async () => { const label = prompt('ชื่อบัญชีนี้ (ไว้ดูเอง เช่น ร้านหลัก)', '') ?? null; if (label === null) return; st = { ...st, ...await tt.add(label) }; toast('ล็อกอิน TikTok ในหน้าต่างที่เปิดขึ้น', 'ok'); draw(); };
    app.querySelectorAll('.tt-acc').forEach(card => {
      const id = card.dataset.id;
      card.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
        const act = b.dataset.act; b.disabled = true;
        try {
          if (act === 'more') { open.has(id) ? open.delete(id) : open.add(id); }
          else if (act === 'show') await tt.show(id);
          else if (act === 'login') await tt.login(id);
          else if (act === 'folder') st = { ...st, ...await tt.folder(id) };
          else if (act === 'resume') st = { ...st, ...await tt.update(id, { resume: true }) };
          else if (act === 'now') { toast('กำลังโพสต์ 1 คลิป…'); st = { ...st, ...await tt.now(id) }; }
          else if (act === 'remove') { if (!await confirmSheet('ลบบัญชีนี้ออกจาก TikTok Auto? (ไม่ลบคลิปในเครื่อง)', { title: 'ลบบัญชี', ok: 'ลบ', danger: true })) { b.disabled = false; return; } st = { ...st, ...await tt.remove(id) }; }
        } catch (x) { toast(x.message, 'bad'); }
        draw();
      });
      const f = card.querySelector('.tt-set');
      if (f) f.onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); st = { ...st, ...await tt.update(id, { label: d.label, style: d.style, captionModel: d.captionModel || '', assistModel: d.assistModel || '', assistOff: !d.assistOn, products: String(d.products || '').split('\n'), settings: { perDay: +d.perDay, gapMin: +d.gapMin, from: d.from, to: d.to } }) }; toast('บันทึกแล้ว', 'ok'); draw(); };
    });
  };
  draw();
  tt.onEvent(async ev => { if (ev.type === 'step') return; st = { ...st, ...await tt.state().catch(() => ({})) }; if (!document.querySelector('.tt-set:focus-within')) draw(); });
}
PAGES.tiktok = tiktokPage;
