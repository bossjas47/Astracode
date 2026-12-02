// ---------- โหมด Kyber Harness (แบบ Claude Cowork): สั่งงานออฟฟิศ AI ทำเองจนจบ ----------
// เว็บ: รันในเครื่องเสมือนบนคลาวด์ (/api/cowork) · แอป Desktop: รันในเครื่องลูกค้า ในโฟลเดอร์ที่เลือก (astraDesktop.agent)
// โมเดลล็อก Claude Sonnet 5.5 Eco ทั้งสองแบบ · ใช้ได้เฉพาะแพลนที่เปิด Kyber Harness (Pro ขึ้นไป)
const CW_MODEL = 'Claude Sonnet 5.5';
const CW = { id: null, tasks: [], ev: [], files: [], status: 'idle', title: '', total: 0, poll: 0, pending: [], local: !!(window.astraDesktop?.agent), folder: null, busy: false };
const CW_TPL = [
  ['sheet', 'ปิดยอดรายเดือน', 'สรุปยอดขาย/รายจ่ายจากไฟล์ที่แนบ ทำ Excel สรุปรายเดือน (สูตรรวม กำไร % เติบโต + กราฟ) และรายงาน Word 1 หน้า'],
  ['filetext', 'ใบเสนอราคา', 'ทำใบเสนอราคาเป็น Excel (ราคาต่อหน่วย จำนวน รวม ส่วนลด VAT 7% ยอดสุทธิ เป็นสูตร) และ PDF ส่งลูกค้า จากรายการนี้:'],
  ['layers', 'สไลด์นำเสนอ', 'ทำสไลด์ PowerPoint 8-10 หน้าจากไฟล์ที่แนบ มีหน้าปก ตารางสรุปตัวเลข และหน้าสรุปข้อเสนอแนะ พร้อมโน้ตผู้พูด'],
  ['pie', 'วิเคราะห์ข้อมูล', 'วิเคราะห์ข้อมูลในไฟล์ที่แนบด้วย Python: แนวโน้ม กลุ่มขายดี/แย่ ค่าผิดปกติ ทำกราฟ PNG แล้วสรุปเป็นรายงาน Word'],
  ['globe', 'หาข้อมูลจากเว็บ', 'ค้นข้อมูลจากเว็บเรื่องต่อไปนี้ เปิดอ่านหลายแหล่ง แล้วสรุปเป็นรายงาน Word พร้อมตารางเปรียบเทียบและลิงก์อ้างอิง:'],
  ['folder', 'จัดไฟล์ในโฟลเดอร์', 'ดูไฟล์ทั้งหมดในโฟลเดอร์ที่เลือก จัดเข้าโฟลเดอร์ตามประเภท/ปี ตั้งชื่อให้เป็นระบบ (ถามก่อนลบหรือเขียนทับไฟล์) แล้วสรุปว่าย้ายอะไรไปไหน'],
];
const cwExt = p => (/\.(\w+)$/.exec(p)?.[1] || '').toLowerCase();
const cwIcon = p => ({ xlsx: 'sheet', csv: 'sheet', docx: 'filetext', pdf: 'filetext', pptx: 'layers', png: 'image', jpg: 'image', jpeg: 'image', md: 'filetext', txt: 'filetext', html: 'web' })[cwExt(p)] || 'file';
const cwOk = () => !!me?.plan?.cowork;
const cwModel = () => me.models.find(m => m.name === CW_MODEL) || me.models.find(m => /^Claude (Sonnet|Opus)/.test(m.name)); // ชื่อหลักไม่มีในแพลน: ใช้ Claude Sonnet/Opus ตัวอื่นที่มี
const TOOL_TH = { bash: 'Running command', read_file: 'Reading file', write_file: 'Writing file', edit_file: 'Editing file', list_dir: 'Looking at folder', glob: 'Finding files', grep: 'Searching files', web_search: 'Searching the web', web_fetch: 'Reading web page', browser: 'Using browser', make_document: 'Creating document', read_document: 'Reading document', todo_write: 'Updating plan', ask_user: 'Asking you' };

// ---------- รายการงาน (แถบข้าง) ----------
const cwLocalTasks = () => { try { return JSON.parse(localStorage.getItem('cw_local') || '[]'); } catch { return []; } };
const cwSaveLocal = list => { try { localStorage.setItem('cw_local', JSON.stringify(list.slice(0, 40))); } catch { /* เต็ม: ข้าม */ } };
async function cwLoadTasks() {
  CW.tasks = CW.local ? cwLocalTasks().map(t => ({ id: t.id, title: t.title, status: t.status, updated_at: t.updated_at })) : await api('/cowork').catch(() => []);
  const box = $('#cwlist'); if (!box) return;
  box.innerHTML = CW.tasks.map(t => `<a href="/chat?mode=cowork&task=${t.id}" data-cwt="${t.id}" class="${t.id === CW.id ? 'on' : ''}">${t.status === 'running' ? '<span class="cw-dot"></span>' : ''}<span>${esc(t.title)}</span></a>`).join('') || '<p class="muted cw-none">ยังไม่มีงาน</p>';
}
function coworkSide() {
  return `<button type="button" class="cw-new" id="cwnew">${ic('plus', 'sm')}<span>New task</span></button>
    <div class="list cw-list" id="cwlist"></div>
    <p class="muted cw-note">${ic('lock', 'sm')} ${CW.local ? 'งานรันในเครื่องนี้ ในโฟลเดอร์ที่คุณเลือก' : 'งานรันในเครื่องเสมือนส่วนตัวบนคลาวด์ ปิดเว็บได้ เสร็จแล้วแจ้งเตือน'}</p>`;
}

// ---------- หน้า Kyber Harness ----------
async function coworkView(id) {
  const host = $('#cwmain'); if (!host) return;
  clearTimeout(CW.poll); CW.id = id ? (CW.local ? String(id) : +id) : null; CW.ev = []; CW.files = []; CW.total = 0; CW.status = 'idle'; CW.title = '';
  host.innerHTML = `<div class="cw ${CW.id ? '' : 'cw-empty'}">
    <section class="cw-conv">
      <div class="bar cw-bar"><button class="menu-btn" id="cwmenu" aria-label="เมนู">${ic('menu')}</button><b id="cwtitle">${CW.id ? '' : 'Kyber Harness'}</b>${CW.local ? `<span class="cw-model">${ic('sparkles', 'sm')} ${CW_MODEL.replace('Claude ', '')}</span>` : `<button type="button" class="cw-model" id="cwmod" aria-label="เลือกโมเดล">${ic('sparkles', 'sm')} <span>${esc((CW.modelName || CW_MODEL).replace('Claude ', ''))}</span>${ic('down', 'sm')}</button>`}${CW.local ? '' : `<button type="button" class="icon-btn sm ghost" id="cwsched" aria-label="ตั้งเวลาให้ทำซ้ำ" title="ตั้งเวลาให้ทำซ้ำ">${ic('clock', 'sm')}</button>`}<button type="button" class="icon-btn sm ghost cw-paneb" id="cwpane" aria-label="Progress และไฟล์">${ic('layers', 'sm')}</button></div>
      <div class="cw-msgs" id="cwmsgs"></div>
      <form class="cw-box" id="cwform">
        <div class="cw-chips" id="cwchips"></div>
        <textarea id="cwt" rows="1" placeholder="${CW.id ? 'Reply…' : 'อธิบายงานที่ต้องการ…'}"></textarea>
        <div class="cw-acts"><button type="button" class="icon-btn" id="cwatt" aria-label="แนบไฟล์" ${CW.local ? 'hidden' : ''}>${ic('plus')}</button><input type="file" id="cwfile" multiple hidden>
          ${CW.local ? `<button type="button" class="btn out sm" id="cwfold">${ic('folder', 'sm')} <span id="cwfoldn">เลือกโฟลเดอร์</span></button>` : ''}
          <span class="sp"></span><button class="send" id="cwgo" aria-label="ส่ง">${ic('up')}</button></div>
      </form>
      <p class="cw-foot muted">AI อาจผิดพลาดได้ ตรวจผลงานสำคัญก่อนใช้ทุกครั้ง</p>
    </section>
    <aside class="cw-side" id="cwside">
      <details open><summary>Progress</summary><div id="cwprog" class="cw-prog"><p class="muted">ขั้นตอนจะขึ้นที่นี่ระหว่างทำงาน</p></div></details>
      <details open><summary>Artifacts</summary><div id="cwart"><p class="muted">ไฟล์ที่ AI สร้างจะอยู่ที่นี่</p></div></details>
      <details open><summary>Context</summary><div id="cwctx"></div></details>
    </aside></div>`;
  $('#cwmenu').onclick = () => openSide?.();
  $('#cwpane').onclick = () => $('#cwside').classList.toggle('open');
  const sc = $('#cwsched'); if (sc) sc.onclick = cwSchedule;
  const t = $('#cwt'); t.oninput = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 220) + 'px'; };
  t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#cwform').requestSubmit(); } };
  $('#cwform').onsubmit = e => { e.preventDefault(); CW.busy ? cwStop() : cwSend(); };
  if (!CW.local) { $('#cwatt').onclick = () => $('#cwfile').click(); $('#cwfile').onchange = e => { cwAttach([...e.target.files]); e.target.value = ''; }; }
  if (CW.local) { $('#cwfold').onclick = cwPickFolder; cwFolderName(); }
  host.ondragover = e => { if (!CW.local) e.preventDefault(); }; host.ondrop = e => { if (CW.local) return; e.preventDefault(); cwAttach([...e.dataTransfer.files]); };
  cwLoadTasks();
  $('#cwmod')?.addEventListener('click', cwPickModel);
  if (!cwOk()) return cwLocked();
  if (!cwModel()) { $('#cwmsgs').innerHTML = `<div class="cw-hello"><h2>Kyber Harness</h2><p class="muted">ยังไม่มีโมเดล ${CW_MODEL} ในแพลนของคุณ ติดต่อแอดมิน</p></div>`; return; }
  if (!CW.id) return cwHello();
  if (CW.local) { const L = cwLocalTasks().find(x => x.id === CW.id); if (!L) return cwHello(); CW.ev = L.events || []; CW.files = L.files || []; CW.title = L.title; CW.status = L.status === 'running' ? 'error' : L.status; cwPaint(); return; }
  await cwFetch(true);
}
function cwLocked() {
  $('#cwmsgs').innerHTML = `<div class="cw-hello"><div class="cw-logo">${ic('layers')}</div><h2>Kyber Harness</h2><p>มอบงานให้ AI ทำเองจนจบ: อ่านไฟล์ ค้นเว็บ ใช้เบราว์เซอร์ รันโค้ด แล้วส่งผลเป็นไฟล์ Excel / Word / PowerPoint / PDF</p><p class="muted">ใช้ได้กับแพลน Pro ขึ้นไป</p><a class="btn blue" href="/plans">${ic('sparkles', 'sm')} อัปเกรดเพื่อใช้ Kyber Harness</a></div>`;
  $('#cwform').hidden = true;
}
function cwHello() {
  const trial = me?.plan?.open?.feats?.includes('cowork') ? `<p class="cw-trial">${ic('clock', 'sm')} ทดลองใช้ฟรีถึง ${new Date(me.plan.open.until).toLocaleDateString(LOC, { dateStyle: 'medium' })} · หักลิมิตแพลนตามปกติ</p>` : '';
  $('#cwmsgs').innerHTML = `<div class="cw-hello"><div class="cw-logo">${ic('layers')}</div>${trial}<h2>วันนี้ให้ช่วยทำงานอะไร?</h2><p class="muted">${CW.local ? 'AI ทำงานในโฟลเดอร์ที่คุณเลือกบนเครื่องนี้ ถามก่อนรันคำสั่งเสี่ยง' : 'แนบไฟล์แล้วสั่งงาน AI วางแผน ทำทีละขั้นในเครื่องเสมือนของคุณ และส่งผลเป็นไฟล์'}</p>
    <div class="cw-tpl">${CW_TPL.filter(x => CW.local || x[0] !== 'folder').map(([i, n, p], k) => `<button type="button" data-cwtpl="${k}">${ic(i, 'sm')}<b>${esc(n)}</b><small>${esc(p.slice(0, 60))}…</small></button>`).join('')}</div></div>`;
  $('#cwmsgs').onclick = e => { const b = e.target.closest('[data-cwtpl]'); if (b) { const t = $('#cwt'); t.value = CW_TPL[+b.dataset.cwtpl][2] + ' '; t.focus(); t.oninput(); } };
  cwPanels();
}

// ---------- ไฟล์แนบ (คลาวด์) ----------
async function cwAttach(list) {
  for (const f of list.slice(0, 20)) {
    if (f.size > 8e6 || /^video\//.test(f.type)) { cwUpload(f); continue; } // วิดีโอ/ไฟล์ใหญ่: อัปตรงเข้าที่เก็บไฟล์ก่อน (ไม่เกิน ~95MB) แล้วแนบด้วยรหัส
    if (f.size > 15e6) { toast(f.name + ' ใหญ่เกิน 15MB', 'bad'); continue; }
    const buf = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    CW.pending.push({ name: f.name, b64: btoa(s), size: f.size });
  }
  cwChips();
}
// อัปโหลดไฟล์ใหญ่พร้อมแถบความคืบหน้า · ส่งงานได้เมื่ออัปเสร็จ
function cwUpload(f) {
  if (f.size > 90e6) return cwUploadBig(f);
  const item = { name: f.name, size: f.size, up: null, pct: 0 }; CW.pending.push(item); cwChips();
  const x = new XMLHttpRequest(); x.open('POST', '/api/cowork/upload'); x.setRequestHeader('content-type', f.type || 'application/octet-stream');
  x.upload.onprogress = e => { if (e.lengthComputable) { item.pct = Math.round(e.loaded / e.total * 100); cwChips(); } };
  x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch { /* ไม่ใช่ JSON */ } if (x.status === 200 && d.up) { item.up = d.up; item.pct = 100; } else { CW.pending.splice(CW.pending.indexOf(item), 1); toast(d.error || 'อัปโหลดไม่สำเร็จ', 'bad'); } cwChips(); };
  x.onerror = () => { CW.pending.splice(CW.pending.indexOf(item), 1); toast('อัปโหลดไม่สำเร็จ ลองใหม่', 'bad'); cwChips(); };
  x.send(f);
}
// ไฟล์ใหญ่ระดับ GB: แบ่งชิ้นละ 50MB อัปทีละ 3 ชิ้นพร้อมกัน (ชิ้นที่พลาดลองใหม่ 3 ครั้ง) แล้วรวมเป็นไฟล์เดียว
async function cwUploadBig(f) {
  if (f.size > 2e9) return toast(`${f.name} ใหญ่เกิน 2GB · ตัดเป็นหลายไฟล์ก่อน`, 'bad');
  const item = { name: f.name, size: f.size, up: null, pct: 0 }; CW.pending.push(item); cwChips();
  const fail = m => { CW.pending.splice(CW.pending.indexOf(item), 1); cwChips(); toast(m || 'อัปโหลดไม่สำเร็จ', 'bad'); };
  let st; try { st = await api('/cowork/upload/start', { method: 'POST', body: { name: f.name, size: f.size, type: f.type } }); } catch (x) { return fail(x.message); }
  const P = st.part, n = Math.ceil(f.size / P), done = new Array(n).fill(0), parts = [];
  const q = (step, extra = '') => `/api/cowork/upload/${step}?up=${encodeURIComponent(st.up)}&id=${encodeURIComponent(st.id)}${extra}`;
  const sendPart = i => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('PUT', q('part', '&n=' + (i + 1))); x.upload.onprogress = e => { done[i] = e.loaded; item.pct = Math.min(99, Math.round(done.reduce((a, b) => a + b, 0) / f.size * 100)); cwChips(); }; x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch { /* ข้าม */ } x.status === 200 && d.etag ? ok(d) : no(new Error(d.error || 'HTTP ' + x.status)); }; x.onerror = () => no(new Error('เน็ตหลุด')); x.send(f.slice(i * P, Math.min(f.size, (i + 1) * P))); });
  let next = 0;
  const worker = async () => { while (next < n) { const i = next++; let last; for (let k = 0; k < 3; k++) { try { parts[i] = await sendPart(i); last = null; break; } catch (e) { last = e; done[i] = 0; await new Promise(r => setTimeout(r, 1500 * (k + 1))); } } if (last) throw last; } };
  try { await Promise.all([worker(), worker(), worker()]); const d = await api(q('done').replace('/api', ''), { method: 'POST', body: { parts: parts.map(p => ({ n: p.n, etag: p.etag })) } }); item.up = d.up; item.pct = 100; cwChips(); }
  catch (x) { fetch(q('abort'), { method: 'POST' }).catch(() => {}); fail('อัปโหลดไม่สำเร็จ: ' + x.message); }
}
const cwChips = () => { const c = $('#cwchips'); if (c) c.innerHTML = CW.pending.map((f, i) => `<span class="fchip">${ic(cwIcon(f.name), 'sm')}<span>${esc(f.name)}${f.pct != null && f.pct < 100 ? ` · ${f.pct}%` : ''}</span><button type="button" data-cwrm="${i}" aria-label="เอาออก">${ic('x', 'sm')}</button></span>`).join(''); };
document.addEventListener('click', e => { const b = e.target.closest?.('[data-cwrm]'); if (b) { CW.pending.splice(+b.dataset.cwrm, 1); cwChips(); } });

// เลือกโมเดล: มาตรฐาน (Sonnet Eco) หรือแรงกว่าสำหรับงานยาก/รายงานใหญ่ (หักลิมิตมากกว่า)
async function cwPickModel() {
  let list = CW.models; if (!list) try { list = CW.models = await api('/cowork/models'); } catch (x) { return toast(x.message, 'bad'); }
  const cur = CW.modelId || list[0]?.id;
  sheet('โมเดลของ Kyber Harness', `<div class="opts">${list.map((m, i) => `<button type="button" class="opt ${m.id === cur ? 'on' : ''}" data-cwm="${m.id}"><b>${esc(m.name)}</b>${modelWarnHTML(m, { harness: true })}<small class="muted">${i === 0 ? 'มาตรฐาน คุ้มลิมิต เหมาะกับงานทั่วไป' : 'คิดลึกกว่า เหมาะกับรายงานใหญ่ งานวิเคราะห์ยาก · ใช้ลิมิตมากกว่า'}</small></button>`).join('')}</div>`, (d, close) => {
    d.querySelectorAll('[data-cwm]').forEach(b => b.onclick = () => { const m = list.find(x => x.id === +b.dataset.cwm); CW.modelId = m.id; CW.modelName = m.name; try { localStorage.setItem('cwModel', m.id); } catch { /* ไม่มีที่เก็บ */ } const s = $('#cwmod span'); if (s) s.textContent = m.name.replace('Claude ', ''); close(); toast('ข้อความถัดไปใช้ ' + m.name, 'ok'); });
  });
}
try { const v = +localStorage.getItem('cwModel'); if (v) CW.modelId = v; } catch { /* ไม่มีที่เก็บ */ }
// ผู้ใช้ควบคุมเบราว์เซอร์ของงานเอง (ล็อกอิน · แคปช่า): ภาพหน้าจอสด แตะเพื่อคลิก ช่องพิมพ์ ปุ่ม Enter/Tab/เลื่อน
document.addEventListener('click', e => { const b = e.target.closest?.('[data-cwlive]'); if (b) cwLive(b.dataset.cwlive); });
function cwLive(hid) {
  const base = `/api/cowork/${CW.id}/live?id=${encodeURIComponent(hid)}`; let alive = true, busy = false;
  sheet('เบราว์เซอร์ของงานนี้', `<div class="cw-live"><div class="cw-live-url muted" id="lvu"></div><div class="cw-live-scr"><img id="lvi" alt="หน้าจอเบราว์เซอร์ แตะเพื่อคลิก"></div>
    <form class="row" id="lvf"><input id="lvt" autocomplete="off" placeholder="พิมพ์ลงช่องที่เลือก (แตะช่องในภาพก่อน)" aria-label="พิมพ์"><button class="btn out sm">พิมพ์</button></form>
    <div class="row cw-live-keys">${[['Enter', 'Enter'], ['Tab', 'Tab'], ['Backspace', 'ลบ'], ['up', 'เลื่อนขึ้น'], ['down', 'เลื่อนลง'], ['back', 'ย้อนกลับ']].map(([k, l]) => `<button type="button" class="btn out sm" data-lvk="${k}">${l}</button>`).join('')}</div>
    <button type="button" class="btn blue" id="lvd">${ic('check', 'sm')} เสร็จแล้ว ให้ AI ทำต่อ</button><small class="muted">สิ่งที่คุณพิมพ์ส่งตรงเข้าเบราว์เซอร์ ไม่ถูกบันทึกและ AI ไม่เห็น · เบราว์เซอร์นี้เป็นของงานนี้เท่านั้น</small></div>`, (d, close) => {
    const img = d.querySelector('#lvi'), send = async x => { if (busy) return; busy = true; try { await api(base, { method: 'POST', body: x }); } catch (er) { toast(er.message, 'bad'); } busy = false; tick(); };
    const tick = async () => { if (!alive || !document.body.contains(img)) { alive = false; return; } try { const r = await fetch(base + '&t=' + Date.now()); if (!r.ok) throw new Error(); const u = decodeURIComponent(r.headers.get('x-url') || ''); d.querySelector('#lvu').textContent = u; const old = img.src; img.src = URL.createObjectURL(await r.blob()); if (old) URL.revokeObjectURL(old); } catch { d.querySelector('#lvu').textContent = 'หน้าจอปิดแล้ว'; } };
    const loop = async () => { while (alive && document.body.contains(img)) { await tick(); await new Promise(ok => setTimeout(ok, 1200)); } };
    img.onclick = e => { const r = img.getBoundingClientRect(); send({ type: 'click', x: Math.round((e.clientX - r.left) / r.width * 1280), y: Math.round((e.clientY - r.top) / r.height * 860) }); };
    d.querySelector('#lvf').onsubmit = e => { e.preventDefault(); const t = d.querySelector('#lvt'); if (t.value) { send({ type: 'type', text: t.value }); t.value = ''; } };
    d.querySelectorAll('[data-lvk]').forEach(b => b.onclick = () => { const k = b.dataset.lvk; send(k === 'up' ? { type: 'scroll', dy: -500 } : k === 'down' ? { type: 'scroll', dy: 500 } : k === 'back' ? { type: 'back' } : { type: 'key', key: k }); });
    d.querySelector('#lvd').onclick = async () => { alive = false; try { await api(`/cowork/${CW.id}/answer`, { method: 'POST', body: { ask_id: hid, text: 'done' } }); } catch (er) { toast(er.message, 'bad'); } close(); cwFetch(false); };
    loop();
  });
}
// ---------- ส่งงาน / ข้อความต่อ ----------
async function cwSend() {
  const t = $('#cwt'), text = t.value.trim(); if (!text) return;
  if (CW.local) return cwLocalSend(text);
  if (CW.pending.some(f => f.pct != null && !f.up)) return toast('รออัปโหลดไฟล์ให้เสร็จก่อน');
  const files = CW.pending.map(f => f.up ? { name: f.name, up: f.up } : { name: f.name, b64: f.b64 }); cwBusy(true);
  try {
    if (!CW.id) { const r = await api('/cowork', { method: 'POST', body: { prompt: text, files, model_id: CW.modelId } }); CW.id = r.id; setUrl('/chat?mode=cowork&task=' + r.id); if (r.queued) toast(`เครื่องเต็มชั่วคราว · คิวที่ ${r.queued} เริ่มเองเมื่อว่าง`); }
    else { const r = await api('/cowork/' + CW.id + '/say', { method: 'POST', body: { prompt: text, files, model_id: CW.modelId } }); if (r.queued) toast(`เครื่องเต็มชั่วคราว · คิวที่ ${r.queued} เริ่มเองเมื่อว่าง`); }
    t.value = ''; t.oninput(); CW.pending = []; cwChips(); $('.cw')?.classList.remove('cw-empty'); cwLoadTasks(); await cwFetch(true);
  } catch (x) { cwBusy(false); toast(x.message, 'bad'); }
}
async function cwFetch(full) {
  if (!CW.id || CW.local) return;
  let d; try { d = await api(`/cowork/${CW.id}?from=${full ? 0 : CW.total}`); } catch (x) { if (full) $('#cwmsgs').innerHTML = `<p class="muted">${esc(x.message)}</p>`; return; }
  if (full) CW.ev = []; CW.ev.push(...d.events); CW.total = d.total; CW.files = d.files; CW.status = d.status; CW.title = d.title; CW.error = d.error; CW.queue = d.queue;
  if (d.model && !CW.modelId) { CW.modelName = d.model; const s = $('#cwmod span'); if (s) s.textContent = d.model.replace('Claude ', ''); }
  const live = d.status === 'running' || d.status === 'queued';
  cwPaint(); cwBusy(live);
  clearTimeout(CW.poll); if (live) CW.poll = setTimeout(() => cwFetch(false), d.status === 'queued' ? 5000 : 2000); else cwLoadTasks();
}
async function cwStop() {
  if (CW.local) { window.astraDesktop.agent.stop('cw' + CW.id); return; }
  if (CW.id) await api('/cowork/' + CW.id + '/stop', { method: 'POST' }).catch(x => toast(x.message, 'bad'));
}
function cwBusy(on) { CW.busy = on; const b = $('#cwgo'); if (b) { b.innerHTML = ic(on ? 'stop' : 'up'); b.classList.toggle('stop', on); b.setAttribute('aria-label', on ? 'หยุด' : 'ส่ง'); } }

// ---------- วาดบทสนทนา + แผงขวา ----------
function cwPaint() {
  const box = $('#cwmsgs'); if (!box) return; const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  $('#cwtitle').textContent = CW.title || 'Kyber Harness'; document.title = (CW.title || 'Kyber Harness') + ' · Kyber';
  const res = new Map(CW.ev.filter(e => e.type === 'tool_result').map(e => [e.id, e])); let h = '';
  for (const e of CW.ev) {
    if (e.type === 'user' && /^\[แก้คลิปเอง\]/.test(e.text)) h += `<div class="msg user"><div class="b">${ic('pen', 'sm')} แก้คลิปเองแล้ว · เรนเดอร์ใหม่: ${esc((e.text.match(/only=\[([^\]]*)\]/) || [])[1]?.replace(/"/g, '').replace(/,/g, ', ') || 'ทุกคลิป')}</div></div>`; // คำสั่งภายในจากหน้าแก้คลิป: โชว์สั้นๆ
    else if (e.type === 'user') h += `<div class="msg user"><div class="b">${esc(e.text)}</div></div>`;
    else if (e.type === 'text') h += `<div class="cw-say">${md(e.text)}</div>`;
    else if (e.type === 'think') h += `<details class="cw-think"><summary>${ic('bulb', 'sm')} Thinking</summary><p>${esc(e.text.slice(0, 3000))}</p></details>`;
    else if (e.type === 'tool' && e.name !== 'todo_write') { const r = res.get(e.id), st = r ? (r.ok === false ? 'bad' : 'ok') : CW.status === 'running' ? 'run' : 'bad';
      h += `<details class="cw-tool ${st}"><summary>${st === 'run' ? '<span class="cw-spin"></span>' : ic(st === 'ok' ? 'check' : 'x', 'sm')} ${esc(TOOL_TH[e.name] || e.name)} <small>${esc(cwArg(e))}</small></summary><div class="cw-req"><small class="muted">Request</small><pre>${esc(JSON.stringify(e.args || {}, null, 2).slice(0, 4000))}</pre>${r?.preview ? `<small class="muted">Result</small><pre>${esc(String(r.preview).slice(0, 3000))}</pre>` : ''}</div></details>`; }
    else if (e.type === 'video') h += `<figure class="cw-shot"><video src="/api/cowork/${CW.id}/file?view=1&path=${encodeURIComponent(e.path)}"${CW.files.some(f => f.path === e.path.replace(/\.mp4$/, '.jpg')) ? ` poster="/api/cowork/${CW.id}/file?view=1&path=${encodeURIComponent(e.path.replace(/\.mp4$/, '.jpg'))}"` : ''} controls style="max-height:min(62vh,560px);width:auto;max-width:100%;display:block;margin:0 auto" playsinline preload="metadata"></video><figcaption class="muted">${esc(e.path)}</figcaption></figure>`;
    else if (e.type === 'shot') h += `<figure class="cw-shot"><img src="/api/cowork/${CW.id}/file?view=1&path=${encodeURIComponent(e.path)}" alt="ภาพหน้าจอเบราว์เซอร์" loading="lazy"><figcaption class="muted">${esc(e.path)}</figcaption></figure>`;
    else if (e.type === 'info') h += `<p class="cw-info muted">${esc(e.text)}</p>`;
    else if (e.type === 'ask') { const done = CW.ev.some(x => x.type === 'answered' && x.id === e.id) || CW.status !== 'running';
      h += `<div class="cw-ask ${done ? 'done' : ''}" data-askid="${esc(e.id || '')}"><b>${ic('msg', 'sm')} ${esc(e.question)}</b>${done ? '' : `<div>${(e.options || []).map(o => `<button type="button" class="btn out sm" data-cwans="${esc(o)}">${esc(o)}</button>`).join('')}</div><form class="row" data-cwansf><input placeholder="หรือพิมพ์คำตอบ…" maxlength="2000"><button class="btn blue sm">ตอบ</button></form>`}</div>`; }
    else if (e.type === 'handoff') { const done = CW.ev.some(x => x.type === 'answered' && x.id === e.id) || CW.status !== 'running';
      h += `<div class="cw-ask ${done ? 'done' : ''}"><b>${ic('hand', 'sm')} AI ขอให้คุณทำในเบราว์เซอร์: ${esc(e.reason)}</b>${done ? '' : `<p class="muted" style="margin:6px 0">เช่น ล็อกอินบัญชีของคุณ แล้วกดเสร็จ AI จะทำต่อในเบราว์เซอร์ที่ล็อกอินแล้ว · สิ่งที่คุณพิมพ์ AI ไม่เห็น</p><div><button type="button" class="btn blue sm" data-cwlive="${esc(e.id)}">${ic('eye', 'sm')} เปิดเบราว์เซอร์</button></div>`}</div>`; }
    else if (e.type === 'answered') h += `<div class="msg user"><div class="b">${esc(e.text)}</div></div>`;
    else if (e.type === 'end' && e.status !== 'done') h += `<p class="cw-info bad">${esc(e.error || 'หยุดแล้ว')}</p>`;
  }
  if (CW.status === 'running') h += `<p class="cw-working"><span class="cw-spin"></span> กำลังทำงาน… ${CW.local ? '' : 'ปิดหน้านี้ได้ เสร็จแล้วแจ้งเตือน'}</p>`;
  else if (CW.status === 'queued') h += `<p class="cw-working">${ic('clock', 'sm')} รอคิวที่ <b>${CW.queue || 1}</b> · เริ่มเองเมื่อมีเครื่องว่าง ปิดหน้านี้ได้</p>`;
  else if (CW.status === 'error' && !CW.local && CW.ev.some(e => e.type === 'tool')) h += `<button type="button" class="btn out sm cw-resume" id="cwresume">${ic('play', 'sm')} ทำต่อจากที่ค้างไว้</button>`;
  box.innerHTML = h || '<p class="muted">กำลังเริ่ม…</p>'; box.onclick = null; renderRich?.(box);
  $('#cwresume')?.addEventListener('click', () => { const t = $('#cwt'); t.value = 'ทำต่อจากที่ค้างไว้ ตรวจไฟล์ที่ทำไปแล้วก่อน แล้วทำส่วนที่เหลือให้เสร็จ'; cwSend(); });
  if (stick) box.scrollTop = box.scrollHeight;
  cwPanels();
}
const cwArg = e => { const a = e.args || {}; return String(a.command || a.path || a.url || a.query || a.action && (a.action + ' ' + (a.url || a.target || '')) || '').slice(0, 70); };
function cwPanels() {
  const todos = CW.ev.filter(e => e.type === 'todos').at(-1)?.todos || [];
  const spent = CW.ev.filter(e => e.type === 'usage' && e.usage?.astra).reduce((a, e) => ({ pct: a.pct + (e.usage.astra.week_pct || 0), thb: a.thb + (e.usage.astra.charge_thb || 0) }), { pct: 0, thb: 0 });
  const cost = spent.pct || spent.thb ? `<p class="cw-cost">${ic('pie', 'sm')}<span>งานนี้ใช้${spent.pct ? ` ลิมิตเดือน <b>${spent.pct < 0.1 ? '<0.1' : spent.pct.toFixed(1)}%</b>` : ''}${spent.pct && spent.thb ? ' ·' : ''}${spent.thb ? ` Wallet <b>฿${spent.thb.toFixed(2)}</b>` : ''}${CW.status === 'running' ? ' (กำลังนับ)' : ''}</span></p>` : '';
  $('#cwprog').innerHTML = cost + (todos.length ? `<div class="cw-dots">${todos.map(t => `<span class="${t.status}" title="${esc(t.content)}">${t.status === 'completed' ? ic('check', 'sm') : ''}</span>`).join('')}</div><ol class="cw-steps">${todos.map(t => `<li class="${t.status}">${esc(t.content)}</li>`).join('')}</ol>` : '<p class="muted">ขั้นตอนจะขึ้นที่นี่ระหว่างทำงาน</p>');
  const mine = CW.files.filter(f => f.by !== 'user' && !/(^|\/)\./.test(f.path)), inputs = CW.files.filter(f => f.by === 'user');
  const link = f => CW.local ? `<button type="button" class="cw-file" data-cwopen="${esc(f.path)}">` : `<a class="cw-file" href="/api/cowork/${CW.id}/file?path=${encodeURIComponent(f.path)}${/^(png|jpe?g|pdf)$/.test(cwExt(f.path)) ? '&view=1" target="_blank' : ''}" rel="noopener">`;
  const row = f => `${link(f)}${ic(cwIcon(f.path), 'sm')}<span>${esc(f.path.split('/').pop())}</span>${f.size ? `<small>${f.size > 1e6 ? (f.size / 1e6).toFixed(1) + 'MB' : Math.ceil(f.size / 1e3) + 'KB'}</small>` : ''}${CW.local ? '</button>' : '</a>'}`;
  const outRow = f => CW.local ? row(f) : `<div class="cw-file-row" style="display:flex;align-items:center;gap:4px">${row(f)}<button type="button" class="icon-btn xs ghost" data-cwshare="${esc(f.path)}" title="แชร์เป็นลิงก์" aria-label="แชร์ ${esc(f.path.split('/').pop())} เป็นลิงก์">${ic('share', 'sm')}</button></div>`;
  const hasClips = CW.local ? CW.ev.some(e => e.type === 'tool' && e.name === 'video_clip') : CW.files.some(f => f.path === 'clips/edit.json');
  $('#cwart').innerHTML = (hasClips ? `<button type="button" class="btn blue sm" id="cwclipedit" style="width:100%;margin-bottom:8px">${ic('pen', 'sm')} แก้คลิปเอง (เวลา ซับ สไตล์ แคปชัน)</button>` : '') + (mine.length ? mine.map(outRow).join('') : '<p class="muted">ไฟล์ที่ AI สร้างจะอยู่ที่นี่</p>');
  const conn = CW.ev.filter(e => e.type === 'info' && /^Connectors: /.test(e.text)).at(-1)?.text.slice(12).split(', ') || [];
  $('#cwctx').innerHTML = `<small class="muted">${CW.local ? 'Selected folder' : 'Workspace'}</small><div class="cw-file static">${ic(CW.local ? 'folder' : 'server', 'sm')}<span>${esc(CW.local ? CW.folder || 'ยังไม่ได้เลือก' : 'เครื่องเสมือนบนคลาวด์')}</span></div>
    ${CW.local && window.astraDesktop?.screen ? `<button type="button" class="cw-file" id="cwscreen">${ic('smartphone', 'sm')}<span>ควบคุมหน้าจอ: ${CW.screen ? 'เปิด' : 'ปิด'}</span><small>Windows</small></button>` : ''}
    ${CW.local ? '' : `<button type="button" class="cw-file" id="cwmem">${ic('bulb', 'sm')}<span>ความจำของ Harness</span><small>แก้ได้</small></button>`}
    <small class="muted">Connectors</small><div class="cw-file static">${ic('globe', 'sm')}<span>Web search</span></div>${CW.local ? '' : `<div class="cw-file static">${ic('web', 'sm')}<span>Browser</span></div><div class="cw-file static">${ic('image', 'sm')}<span>Image &amp; OCR</span></div>`}${conn.map(c => `<div class="cw-file static">${ic('server', 'sm')}<span>${esc(c)}</span></div>`).join('')}${CW.local ? '' : `<button type="button" class="cw-file" data-cwconn>${ic('plus', 'sm')}<span>เชื่อม Gmail / Drive / อื่น ๆ</span></button>`}
    ${inputs.length ? `<small class="muted">Working files</small>${inputs.map(row).join('')}` : ''}`;
}
document.addEventListener('click', e => {
  const o = e.target.closest?.('[data-cwopen]'); if (o && window.astraDesktop?.agent) window.astraDesktop.agent.open('chat', o.dataset.cwopen).catch(x => toast(String(x.message), 'bad'));
  const a = e.target.closest?.('[data-cwans]'); if (a) cwAnswer(a.closest('[data-askid]')?.dataset.askid, a.dataset.cwans);
  if (e.target.closest?.('[data-cwconn]')) openConnectors?.();
  if (e.target.closest?.('#cwscreen')) cwScreen();
  const n = e.target.closest?.('#cwnew'); if (n) { closeSide?.(); CW.pending = []; setUrl('/chat?mode=cowork'); coworkView(null); }
  const t = e.target.closest?.('[data-cwt]'); if (t) { e.preventDefault(); closeSide?.(); setUrl('/chat?mode=cowork&task=' + t.dataset.cwt); coworkView(t.dataset.cwt); }
});

// ---------- แอป Desktop: รันในเครื่อง ในโฟลเดอร์ที่เลือก (ช่อง "chat") ----------
async function cwFolderName() { try { CW.screen = !!await window.astraDesktop.screen?.state(); } catch { CW.screen = false; } try { const i = await window.astraDesktop.fs.linked('chat'); CW.folder = i?.name || null; } catch { CW.folder = null; } const n = $('#cwfoldn'); if (n) n.textContent = CW.folder || 'เลือกโฟลเดอร์'; cwPanels(); }
async function cwPickFolder() { try { const i = await window.astraDesktop.fs.link('chat'); if (i) { CW.folder = i.name; toast('ใช้โฟลเดอร์ ' + i.name, 'ok'); } } catch (x) { toast(x.message, 'bad'); } cwFolderName(); }
let cwSub = null;
async function cwLocalSend(text) {
  const D = window.astraDesktop, m = cwModel(); if (!m) return;
  if (!CW.folder) { await cwPickFolder(); if (!CW.folder) return; }
  try { if (await D.agent.needKey()) await D.agent.setKey((await api('/keys', { method: 'POST', body: { name: 'Desktop Agent' } })).key); } catch (x) { return toast('สร้าง API key ให้แอปไม่ได้: ' + x.message, 'bad'); }
  const list = cwLocalTasks(); let L = CW.id ? list.find(x => x.id === CW.id) : null;
  if (!L) { L = { id: Date.now().toString(36), title: text.replace(/\s+/g, ' ').slice(0, 80), events: [], files: [], status: 'idle', updated_at: Date.now() }; list.unshift(L); CW.id = L.id; setUrl('/chat?mode=cowork&task=' + L.id); }
  const history = L.events.filter(e => e.type === 'user' || e.type === 'text').map(e => ({ role: e.type === 'user' ? 'user' : 'assistant', content: e.text })).slice(-30);
  L.events.push({ type: 'user', text, t: Date.now() }); L.status = 'running'; CW.ev = L.events; CW.files = L.files; CW.title = L.title; CW.status = 'running'; cwSaveLocal(list);
  const t = $('#cwt'); t.value = ''; t.oninput(); $('.cw')?.classList.remove('cw-empty'); cwBusy(true); cwPaint(); cwLoadTasks();
  const sid = 'cw' + L.id; let buf = '', raf = 0; const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; cwPaint(); }); };
  const flush = () => { if (buf.trim()) L.events.push({ type: 'text', text: buf.trim(), t: Date.now() }); buf = ''; };
  cwSub?.(); cwSub = D.agent.onEvent(d => {
    if (d.sid !== sid) return;
    if (d.type === 'delta') { buf += d.text; const last = L.events.at(-1); if (last?.live) last.text = buf; else L.events.push({ type: 'text', text: buf, live: true }); }
    else { const last = L.events.at(-1); if (last?.live) { delete last.live; last.text = buf.trim(); buf = ''; } }
    if (d.type === 'tool') L.events.push({ type: 'tool', id: d.id, name: d.name, args: d.args });
    if (d.type === 'tool_result') L.events.push({ type: 'tool_result', id: d.id, ok: d.ok, preview: d.preview });
    if (d.type === 'todos') L.events.push({ type: 'todos', todos: d.todos });
    if (d.type === 'usage') L.events.push({ type: 'usage', usage: { astra: d.usage?.astra || null } }); // ค่าใช้จ่ายสะสม (แสดงที่แผงความคืบหน้า)
    if (d.type === 'info') L.events.push({ type: 'info', text: d.text });
    if (d.type === 'ask') { CW.askId = d.id; L.events.push({ type: 'ask', id: d.id, question: d.question, options: d.options }); }
    if (d.type === 'answered') L.events.push({ type: 'answered', id: CW.askId || '', text: d.text });
    if (d.type === 'done' || d.type === 'error') { L.files = [...new Set([...(d.outputs || []), ...(d.changed || [])])].map(p => ({ path: p, by: 'ai' })); CW.files = L.files; if (d.type === 'error') L.events.push({ type: 'end', status: 'error', error: d.text }); }
    paint();
  });
  try { await D.agent.run({ sid, chatId: null, text, images: [], style: 'work', model: vslug(m), subModel: null, mode: 'edits', history, slot: 'chat' }); }
  catch (x) { flush(); L.events.push({ type: 'end', status: 'error', error: String(x.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); }
  cwSub?.(); cwSub = null; const last = L.events.at(-1); if (last?.live) delete last.live;
  L.status = L.events.at(-1)?.type === 'end' ? 'error' : 'done'; L.updated_at = Date.now(); L.events = L.events.slice(-400); cwSaveLocal(list);
  CW.status = L.status; cwBusy(false); cwPaint(); cwLoadTasks(); D.notify?.('Kyber Harness เสร็จแล้ว', L.title);
}

// ตั้งเวลาให้ Kyber Harness ทำงานนี้ซ้ำ (เช่น ทุกวันจันทร์ 8 โมง ดึงยอดขายทำรายงานส่งอีเมล) · ใช้ระบบงานตามเวลาเดิม (cowork=1)
function cwSchedule() {
  const first = CW.ev.find(e => e.type === 'user')?.text || $('#cwt').value.trim();
  const hours = Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === 8 ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
  sheet('ตั้งเวลาให้ Kyber Harness ทำซ้ำ', `<form class="sheet-form" id="cwsf">
    <label>ชื่องาน<input name="title" maxlength="60" required value="${esc((CW.title || first).slice(0, 60))}"></label>
    <label>คำสั่ง (AI ทำในเครื่องเสมือนใหม่ทุกรอบ)<textarea name="prompt" rows="5" maxlength="4000" required>${esc(first)}</textarea></label>
    <div class="row"><label style="flex:1">เวลา (ไทย)<select name="hour">${hours}</select></label>
    <label style="flex:1">ทุก<select name="days"><option value="daily">วัน</option><option value="weekdays">วันทำงาน</option><option value="mon">วันจันทร์</option><option value="tue">วันอังคาร</option><option value="wed">วันพุธ</option><option value="thu">วันพฤหัส</option><option value="fri">วันศุกร์</option><option value="sat">วันเสาร์</option><option value="sun">วันอาทิตย์</option></select></label></div>
    <small class="muted">เสร็จแล้วแจ้งเตือน · ถ้าเชื่อม Gmail ไว้ สั่งในคำสั่งได้ เช่น "ส่งไฟล์ให้ boss@company.com" · ตั้งได้รวมกับงานตามเวลาอื่นไม่เกิน 3 งาน</small>
    <button class="btn blue">${ic('clock', 'sm')} บันทึก</button></form>`, (d, close) => {
    d.querySelector('#cwsf').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
      try { await api('/schedules', { method: 'POST', body: { title: f.get('title'), prompt: f.get('prompt'), hour: +f.get('hour'), days: f.get('days'), cowork: 1, search: true } }); close(); toast('ตั้งเวลาแล้ว · ดู/แก้ได้ที่เมนู Scheduled tasks', 'ok'); } catch (x) { toast(x.message, 'bad'); } };
  });
}

// ตอบคำถามที่ AI ถามระหว่างทำงาน (ปุ่มตัวเลือก หรือพิมพ์เอง)
async function cwAnswer(askId, text) {
  if (!text) return;
  if (CW.local) { if (CW.askId) { window.astraDesktop.agent.answer('cw' + CW.id, CW.askId, text); CW.askId = null; } return; }
  try { await api(`/cowork/${CW.id}/answer`, { method: 'POST', body: { ask_id: askId, text } }); CW.ev.push({ type: 'answered', id: askId, text }); cwPaint(); } catch (x) { toast(x.message, 'bad'); }
}
document.addEventListener('submit', e => { const f = e.target.closest?.('[data-cwansf]'); if (!f) return; e.preventDefault(); cwAnswer(f.closest('[data-askid]')?.dataset.askid, f.querySelector('input').value.trim()); });

// แอป Desktop (Windows): ให้ AI ควบคุมเมาส์/คีย์บอร์ด/ดูหน้าจอได้ในงาน Kyber Harness (แอปถามยืนยันทุกครั้งที่เปิด)
async function cwScreen() {
  const S = window.astraDesktop?.screen; if (!S) return;
  try { if (CW.screen) await S.off(); else await S.on(); CW.screen = !!await S.state(); toast(CW.screen ? 'เปิดให้ AI ควบคุมหน้าจอแล้ว (ใช้ได้เฉพาะ Windows)' : 'ปิดการควบคุมหน้าจอแล้ว', 'ok'); }
  catch (x) { toast(String(x.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'bad'); }
  cwPanels();
}

// ---------- AI ตัดคลิป: ลูกค้าแก้ clips/edit.json เอง (เวลา ซับ สไตล์ แคปชัน) แล้วสั่งเรนเดอร์ใหม่ · ส่งคลิปเข้า TikTok Auto (แอปคอม) ----------
const cwFileUrl = (p, view) => `/api/cowork/${CW.id}/file?${view ? 'view=1&' : ''}path=${encodeURIComponent(p)}`;
const tsec = s => { const v = String(s).trim(), m = v.match(/^(\d+):(\d+(?:\.\d+)?)$/); return m ? +m[1] * 60 + +m[2] : +v; };
const tfmt = x => { x = Math.max(0, +x || 0); return `${Math.floor(x / 60)}:${(x % 60).toFixed(1).padStart(4, '0')}`; };
document.addEventListener('click', e => { if (e.target.closest?.('#cwclipedit')) cwClipEditor(); });
// ที่อ่าน/เขียนไฟล์ของหน้าแก้คลิป: คลาวด์ = ไฟล์ของงาน · แอป Desktop = โฟลเดอร์ที่เลือก (เรนเดอร์บนคอมลูกค้า)
const clipIO = () => CW.local ? {
  read: async p => { const t = await window.astraDesktop.fs.read('chat', p); if (/^Error/.test(t)) throw new Error(t); return JSON.parse(t); },
  write: (p, text) => window.astraDesktop.fs.write('chat', [{ path: p, content: text }]),
  say: text => cwLocalSend(text), has: () => false,
} : {
  read: async p => (await fetch(cwFileUrl(p))).json(),
  write: (p, text) => api(`/cowork/${CW.id}/file`, { method: 'POST', body: { files: [{ name: p, text }] } }),
  say: text => api(`/cowork/${CW.id}/say`, { method: 'POST', body: { prompt: text } }).then(() => cwFetch(true)), has: p => CW.files.some(f => f.path === p),
};
async function cwClipEditor() {
  const io = clipIO(); let plan, tr;
  try { plan = await io.read('clips/edit.json'); } catch { return toast('อ่าน clips/edit.json ไม่ได้', 'bad'); }
  try { tr = await io.read('clips/transcript.json'); } catch { tr = null; }
  const st = plan.style || (plan.style = {}), tt = window.astraDesktop?.tiktok;
  const subsOf = c => (Array.isArray(c.subs) && c.subs.length ? c.subs : (tr?.lines || []).filter(l => l.e > c.start && l.t < c.end)).map(l => `${tfmt(l.t)} - ${tfmt(l.e)} | ${l.x}`).join('\n');
  const has = io.has;
  const card = (c, i) => `<div class="card clip-card" data-i="${i}" style="padding:12px;margin:0 0 12px">
    <div class="row" style="gap:12px;align-items:flex-start;flex-wrap:wrap">
      ${has(`clips/${c.id}.mp4`) ? `<video src="${cwFileUrl(`clips/${c.id}.mp4`, 1)}"${has(`clips/${c.id}.jpg`) ? ` poster="${cwFileUrl(`clips/${c.id}.jpg`, 1)}"` : ''} controls playsinline preload="metadata" style="width:200px;border-radius:12px;background:#000"></video>` : CW.local ? `<button type="button" class="btn out sm" data-cwopen="clips/${esc(c.id)}.mp4" style="width:150px">${ic('play', 'sm')} เปิดคลิปบนคอม</button>` : '<div class="muted" style="width:150px">ยังไม่ได้เรนเดอร์</div>'}
      <div style="flex:1;min-width:220px;display:grid;gap:6px">
        <label>ชื่อคลิป<input data-k="title" value="${esc(c.title || '')}"></label>
        <div class="form2"><label>เริ่ม (นาที:วินาที)<input data-k="start" value="${tfmt(c.start)}"></label><label>จบ<input data-k="end" value="${tfmt(c.end)}"></label></div>
        <div class="form2"><label>ภาพ<select data-k="fit"><option value="crop"${c.fit !== 'blur' ? ' selected' : ''}>ครอปเต็มจอ</option><option value="blur"${c.fit === 'blur' ? ' selected' : ''}>ทั้งภาพ + พื้นหลังเบลอ</option></select></label><label>ตำแหน่งครอป<select data-k="crop_x">${[[0, 'ซ้าย'], [0.25, 'ค่อนซ้าย'], [0.5, 'กลาง'], [0.75, 'ค่อนขวา'], [1, 'ขวา']].map(([v, l]) => `<option value="${v}"${(+c.crop_x || 0.5) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <label class="sw-row"><span class="sw"><input type="checkbox" data-k="remove_silence"${c.remove_silence ? ' checked' : ''}><span></span></span> ตัดช่วงเงียบ</label>
        <label>ข้อความบนปก<input data-k="cover_text" value="${esc(c.cover_text ?? c.title ?? '')}"></label>
        <label>ซับ (แก้ข้อความได้ · บรรทัดละ เวลาเริ่ม - เวลาจบ | ข้อความ)<textarea data-k="subs" rows="5" style="font-size:13px">${esc(subsOf(c))}</textarea></label>
        <label>แคปชันโพสต์<textarea data-k="caption" rows="3">${esc(c.caption || '')}</textarea></label>
        <label>แฮชแท็ก<input data-k="hashtags" value="${esc((c.hashtags || []).join(' '))}"></label>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn blue sm" data-render="${i}">บันทึกและเรนเดอร์คลิปนี้ใหม่</button>${has(`clips/${c.id}.mp4`) ? `<a class="btn out sm" href="${cwFileUrl(`clips/${c.id}.mp4`)}">ดาวน์โหลด</a>` : ''}${tt?.importClip && has(`clips/${c.id}.mp4`) ? `<button type="button" class="btn out sm" data-tt="${i}">ส่งไป TikTok Auto</button>` : ''}</div>
      </div></div></div>`;
  sheet('แก้คลิป', `<div class="sheet-form">
    <div class="card" style="padding:12px;margin:0 0 12px"><b>สไตล์ซับทุกคลิป</b><div class="form2" style="margin-top:6px"><label>ขนาดตัวอักษร<input type="number" id="ce-fs" min="40" max="160" value="${+st.font_size || 88}"></label><label>ตำแหน่ง<select id="ce-pos">${[['bottom', 'ล่าง'], ['middle', 'กลาง'], ['top', 'บน']].map(([v, l]) => `<option value="${v}"${(st.position || 'bottom') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="form2"><label>สีตัวอักษร<input type="color" id="ce-color" value="${esc(st.color || '#ffffff')}"></label><label>สีเน้น (ว่าง = ไม่ใช้)<input id="ce-hl" value="${esc(st.highlight || '')}" placeholder="#FFE14D"></label></div></div>
    ${(plan.clips || []).map(card).join('')}
    <button type="button" class="btn blue" id="ce-all">บันทึกและเรนเดอร์ใหม่ทุกคลิป</button><p class="muted" style="font-size:12.5px">เรนเดอร์ใหม่ใช้ลิมิตน้อยมาก (AI แค่สั่งเรนเดอร์ ไม่ได้คิดใหม่) · ถ้าอยากให้ AI เลือกช่วงใหม่ พิมพ์บอกในแชตได้เลย</p></div>`, (d, close) => {
    const sh = d.querySelector?.('.sheet') || d.closest?.('.sheet'); if (sh) sh.style.maxWidth = 'min(980px, 96vw)';
    const collect = () => {
      st.font_size = +d.querySelector('#ce-fs').value || 88; st.position = d.querySelector('#ce-pos').value; st.color = d.querySelector('#ce-color').value; st.highlight = d.querySelector('#ce-hl').value.trim();
      d.querySelectorAll('.clip-card').forEach(el => {
        const c = plan.clips[+el.dataset.i], v = k => el.querySelector(`[data-k="${k}"]`);
        c.title = v('title').value.trim(); c.start = tsec(v('start').value); c.end = tsec(v('end').value); c.fit = v('fit').value; c.crop_x = +v('crop_x').value; c.remove_silence = v('remove_silence').checked;
        c.cover_text = v('cover_text').value.trim(); c.caption = v('caption').value.trim(); c.hashtags = v('hashtags').value.split(/\s+/).filter(Boolean).map(h => h.startsWith('#') ? h : '#' + h);
        const subs = v('subs').value.split('\n').map(l => l.match(/^\s*([\d:.]+)\s*-\s*([\d:.]+)\s*\|\s*(.+)$/)).filter(Boolean).map(m => ({ t: tsec(m[1]), e: tsec(m[2]), x: m[3].trim() }));
        if (subs.length) c.subs = subs;
      });
      if (plan.clips.some(c => !(c.end > c.start))) throw new Error('เวลาจบต้องมากกว่าเวลาเริ่ม');
    };
    const save = async only => {
      try { collect(); } catch (x) { return toast(x.message, 'bad'); }
      try { await io.write('clips/edit.json', JSON.stringify(plan, null, 1)); } catch (x) { return toast('บันทึกไม่สำเร็จ: ' + x.message, 'bad'); }
      const ids = only ? [plan.clips[only].id] : plan.clips.map(c => c.id);
      close(); toast(CW.local ? 'กำลังเรนเดอร์บนคอมของคุณ' : 'กำลังเรนเดอร์ใหม่', 'ok');
      await io.say(`[แก้คลิปเอง] ลูกค้าแก้ clips/edit.json แล้ว เรนเดอร์ใหม่เฉพาะ ${ids.join(', ')} ด้วย video_clip action "render" only=${JSON.stringify(ids)} ห้ามแก้ edit.json เพิ่ม แล้วสรุปสั้นๆ`).catch(x => toast(x.message, 'bad'));
    };
    d.querySelectorAll('[data-render]').forEach(b => b.onclick = () => save(String(b.dataset.render)));
    d.querySelector('#ce-all').onclick = () => save(null);
    d.querySelectorAll('[data-tt]').forEach(b => b.onclick = async () => {
      const c = plan.clips[+b.dataset.tt], st0 = await tt.state(), acc = (st0.accounts || []).filter(a => a.folder);
      if (!acc.length) return toast('เปิด TikTok Auto ในแอปแล้วเพิ่มบัญชีและเลือกโฟลเดอร์คลิปก่อน', 'bad');
      const target = acc.length === 1 ? acc[0] : acc[Math.max(0, +(await promptSheet('ส่งไปบัญชีไหน (พิมพ์เลข)\n' + acc.map((a, i) => `${i + 1}. ${a.label}`).join('\n'), '1', { title: 'TikTok Auto' }) || 1) - 1)] || acc[0];
      b.disabled = true; b.textContent = 'กำลังส่ง…';
      try { const buf = await (await fetch(cwFileUrl(`clips/${c.id}.mp4`))).arrayBuffer(); await tt.importClip(target.id, `${c.id}-${CW.id}.mp4`, buf, [c.caption, (c.hashtags || []).join(' ')].filter(Boolean).join('\n\n')); toast(`ส่ง ${c.id} เข้าคิว TikTok Auto ของ ${target.label} แล้ว`, 'ok'); b.textContent = 'ส่งแล้ว'; }
      catch (x) { toast(String(x.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'bad'); b.disabled = false; b.textContent = 'ส่งไป TikTok Auto'; }
    });
  });
}

// ---------- แชร์ผลงานเป็นลิงก์ · ความจำของ Harness ----------
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-cwshare]');
  if (b) {
    e.preventDefault();
    try { const r = await api(`/cowork/${CW.id}/share`, { method: 'POST', body: { path: b.dataset.cwshare } }); await navigator.clipboard?.writeText(r.url).catch(() => {}); sheet('แชร์ผลงาน', `<div class="sheet-form"><p>ใครมีลิงก์นี้ดูไฟล์ได้โดยไม่ต้องล็อกอิน</p><input readonly value="${esc(r.url)}" onclick="this.select()"><div class="row" style="gap:8px"><a class="btn blue sm" href="${esc(r.url)}" target="_blank" rel="noopener">เปิดดู</a><button type="button" class="btn out sm" id="shoff">ยกเลิกลิงก์</button></div><p class="muted" style="font-size:12.5px">คัดลอกลิงก์ให้แล้ว</p></div>`, (d, close) => { d.querySelector('#shoff').onclick = async () => { await api('/cowork/share/' + r.token, { method: 'DELETE' }); close(); toast('ยกเลิกลิงก์แล้ว'); }; }); }
    catch (x) { toast(x.message, 'bad'); }
    return;
  }
  if (e.target.closest?.('#cwmem')) {
    const m = await api('/cowork/memory').catch(x => { toast(x.message, 'bad'); return null; }); if (!m) return;
    sheet('ความจำของ Kyber Harness', `<div class="sheet-form"><p class="muted" style="font-size:13px">สิ่งที่ Harness จำไว้ใช้ทุกงาน เช่น ชื่อแบรนด์ สีประจำแบรนด์ ข้อมูลบริษัท สไตล์ที่ชอบ · AI เพิ่มให้เองเมื่อเจอข้อมูลสำคัญ · แก้หรือลบได้</p><textarea id="memtx" rows="10" maxlength="${m.max}" placeholder="- แบรนด์ชื่อ ... สีหลัก #...\n- ชอบรายงานสั้น มีตารางสรุปก่อน">${esc(m.text)}</textarea><div class="row" style="gap:8px"><button type="button" class="btn blue" id="memsave">บันทึก</button><button type="button" class="btn out" id="memclr">ล้างทั้งหมด</button></div></div>`, (d, close) => {
      const save = async text => { await api('/cowork/memory', { method: 'PUT', body: { text } }); close(); toast('บันทึกแล้ว', 'ok'); };
      d.querySelector('#memsave').onclick = () => save(d.querySelector('#memtx').value);
      d.querySelector('#memclr').onclick = async () => { if (await confirmSheet('ล้างความจำทั้งหมดของ Harness?', { title: 'ล้างความจำ', ok: 'ล้าง' })) save(''); };
    });
  }
});
