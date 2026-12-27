// ถามด่วนของแอปคอม: หน้านี้เปิดในกล่องลอยเมื่อกดปุ่มลัด (เริ่มต้น Alt+Space) · ถามผ่าน /api/chat ด้วยบัญชีและโมเดลเดียวกับหน้าแชต
// สะพาน window.astraDesktop.quick (desktop/preload-web.js): ctx, shot, size, close, open, paste, onShow
const D = window.astraDesktop?.quick, $ = s => document.querySelector(s);
// คำถาม + ข้อความที่เลือก → ข้อความที่ส่งให้ AI (ไม่มีคำถาม = ให้ AI อธิบายข้อความนั้น)
const quickPrompt = (q, sel) => { q = String(q || '').trim(); sel = String(sel || '').trim(); return sel ? `${q || 'อธิบายข้อความนี้สั้น ๆ'}\n\n"""\n${sel}\n"""` : q; };
// ยาวเกินที่แชตรับเป็นข้อความ (20,000 ตัวอักษร): ส่งส่วนที่ยาวเป็นไฟล์แนบ → { text, files }
const quickParts = (q, sel) => {
  const all = quickPrompt(q, sel); q = String(q || '').trim(); sel = String(sel || '').trim(); if (all.length <= 20000) return { text: all, files: [] };
  const files = []; if (sel) files.push({ name: 'ข้อความที่เลือก.txt', text: sel.slice(0, 600000) }); if (q.length > 20000 || !sel) { files.unshift({ name: 'ข้อความที่วาง.txt', text: q.slice(0, 600000) }); q = ''; }
  return { text: q || (sel && files.length < 2 ? 'อธิบายข้อความในไฟล์นี้สั้น ๆ' : 'ทำตามข้อความในไฟล์นี้'), files };
};
if (typeof document !== 'undefined') (() => {
  try { document.documentElement.dataset.theme = localStorage.getItem('theme') === 'light' ? 'light' : 'dark'; } catch { /* โหมดส่วนตัว */ }
  if (!D) return location.replace('/chat'); // เปิดในเบราว์เซอร์ธรรมดา: ไม่มีกล่องลอย
  const t = $('#t'), out = $('#out'), hint = $('#hint'); let sel = '', chatId = null, answer = '', ctrl = null;
  const fit = () => { t.style.height = 'auto'; t.style.height = Math.min(132, t.scrollHeight) + 'px'; D.size($('#q').scrollHeight + 2); };
  const tip = (m, bad) => { hint.textContent = m || 'Enter ส่ง · Esc ปิด'; hint.classList.toggle('bad', !!bad); };
  const busy = on => { $('#go').classList.toggle('stop', on); $('#go').setAttribute('aria-label', on ? 'หยุด' : 'ส่ง'); };
  const reset = async () => { ctrl?.abort(); ctrl = null; chatId = null; answer = ''; t.value = ''; out.hidden = $('#acts').hidden = true; out.textContent = ''; $('#see').checked = false; busy(false); tip();
    const c = await D.ctx().catch(() => null); sel = c?.text || ''; $('#sel').hidden = !sel; $('#selt').textContent = sel.replace(/\s+/g, ' ').slice(0, 200); fit(); t.focus(); };
  async function ask() {
    const { text, files } = quickParts(t.value, sel); if (!text) return;
    let images = []; if ($('#see').checked) { tip('กำลังจับภาพจอ…'); const s = await D.shot().catch(() => null); if (s) images = [s]; else tip('จับภาพจอไม่ได้ ส่งแต่ข้อความ', true); }
    ctrl = new AbortController(); answer = ''; out.hidden = false; out.textContent = '…'; $('#acts').hidden = true; busy(true); if (!hint.classList.contains('bad')) tip('กำลังตอบ…'); fit();
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctrl.signal, body: JSON.stringify({ chat_id: chatId, model_id: +localStorage.getItem('model') || 'auto', text, images, files }) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(r.status === 401 ? 'ยังไม่ได้ล็อกอิน เปิดหน้าต่าง Kyber แล้วล็อกอินก่อน' : r.status === 429 && 'pct4h' in d ? 'ลิมิตเต็มแล้ว' : d.error || 'ส่งไม่สำเร็จ (' + r.status + ')'); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let i; while ((i = buf.indexOf('\n\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 2); if (!line.startsWith('data: ')) continue; const d = JSON.parse(line.slice(6));
          if (d.chat_id) chatId = d.chat_id; if (d.type === 'delta') { answer += d.text; out.textContent = answer.replace(/\[\[[a-z]+:[^\]\n]*\]\]/g, '').trimStart(); out.scrollTop = out.scrollHeight; fit(); } if (d.type === 'error') throw new Error(d.message || d.error || 'โมเดลตอบไม่ได้'); } }
      answer = out.textContent.trim(); $('#see').checked = false; t.value = ''; sel = ''; $('#sel').hidden = true; tip(answer ? 'ถามต่อได้เลย · Esc ปิด' : 'ไม่มีคำตอบ ลองใหม่', !answer);
    } catch (e) { if (e.name !== 'AbortError') { tip(e.message, true); if (!answer) out.hidden = true; } else tip(); }
    ctrl = null; busy(false); $('#acts').hidden = !answer && !chatId; $('#paste').hidden = $('#copy').hidden = !answer; $('#open').hidden = !chatId; fit(); t.focus();
  }
  $('#f').onsubmit = e => { e.preventDefault(); if (ctrl) ctrl.abort(); else ask(); };
  t.oninput = fit;
  t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#f').requestSubmit(); } };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); ctrl?.abort(); D.close(); } });
  $('#see').onchange = () => t.focus(); // ติ๊กแล้วกด Enter ส่งได้เลย
  $('#selx').onclick = () => { sel = ''; $('#sel').hidden = true; fit(); t.focus(); };
  $('#paste').onclick = () => D.paste(answer);
  $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(answer); tip('Copied'); } catch { tip('คัดลอกไม่ได้', true); } };
  $('#open').onclick = () => D.open(chatId);
  D.onShow(reset); reset();
})();
