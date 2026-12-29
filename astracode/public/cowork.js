// ---------- โหมด Kyber Cloud (แบบ Claude Cowork): สั่งงานออฟฟิศ AI ทำเองจนจบ ----------
// เว็บ: รันในเครื่องเสมือนบนคลาวด์ (/api/cowork) · แอป Desktop: รันในเครื่องลูกค้า ในโฟลเดอร์ที่เลือก (astraDesktop.agent)
// โมเดลล็อก Claude Sonnet 5.5 Eco ทั้งสองแบบ · ใช้ได้เฉพาะแพลนที่เปิด Kyber Cloud (Plus ขึ้นไป)
if (typeof UI1 === 'undefined') window.UI1 = false; // แท็บที่เปิดค้างไว้ตั้งแต่ก่อนมีหน้าตา V1 ยังใช้ app.js ตัวเก่า: วาดแบบเดิมต่อจนกว่าจะโหลดหน้าใหม่
const CW_MODEL = 'Claude Sonnet 5.5';
const CW = { id: null, tasks: [], ev: [], files: [], status: 'idle', title: '', total: 0, poll: 0, pending: [], local: false, folder: null, busy: false };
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
const cwModel = () => me.models.find(m => m.name === CW_MODEL) || me.models.filter(m => /^Claude (Sonnet|Opus)/.test(m.name)).sort((a, b) => a.multiplier - b.multiplier)[0]; // ชื่อหลักไม่มีในแพลน: ใช้ Claude Sonnet/Opus ตัวอื่นที่มี
const TOOL_TH = { bash: 'Running command', read_file: 'Reading file', write_file: 'Writing file', edit_file: 'Editing file', list_dir: 'Looking at folder', glob: 'Finding files', grep: 'Searching files', web_search: 'Searching the web', web_fetch: 'Reading web page', browser: 'Using browser', make_document: 'Creating document', read_document: 'Reading document', todo_write: 'Updating plan', ask_user: 'Asking you', script: 'Doing several steps' };

// ---------- รายการงาน (แถบข้าง) ----------
const cwLocalTasks = () => { try { return JSON.parse(localStorage.getItem('cw_local') || '[]'); } catch { return []; } };
const cwSaveLocal = list => { try { localStorage.setItem('cw_local', JSON.stringify(list.slice(0, 40))); } catch { /* เต็ม: ข้าม */ } };
async function cwLoadTasks() { chat.cw = await api('/cowork').catch(() => chat.cw || []); CW.tasks = chat.cw; drawSide(); } // รายการงานอยู่ในแถบข้างของ Chat

// ---------- หน้า Kyber Cloud ----------
async function coworkView(id) {
  const host = $('#cwmain'); if (!host) return;
  clearTimeout(CW.poll); CW.id = id ? (CW.local ? String(id) : +id) : null; CW.ev = []; CW.files = []; CW.total = 0; CW.status = 'idle'; CW.title = '';
  host.innerHTML = `<div class="cw ${CW.id ? '' : 'cw-empty'}${localStorage.getItem('cwSideOff') ? ' cw-noside' : ''}">
    <section class="cw-conv">
      <div class="bar cw-bar"><button class="menu-btn" id="cwmenu" aria-label="เมนู">${ic('menu')}</button><b id="cwtitle">${CW.id || UI1 ? '' : 'Chat'}</b><span id="cwenvb" class="envb"></span>${CW.local ? `<span class="cw-model">${ic('sparkles', 'sm')} ${CW_MODEL.replace('Claude ', '')}</span>` : `<button type="button" class="cw-model" id="cwmod" aria-label="เลือกโมเดล">${ic('sparkles', 'sm')} <span>${esc((CW.modelName || CW_MODEL).replace('Claude ', ''))}</span>${ic('down', 'sm')}</button>`}${CW.local ? '' : `<button type="button" class="icon-btn sm ghost" id="cwsched" aria-label="ตั้งเวลาให้ทำซ้ำ" title="ตั้งเวลาให้ทำซ้ำ">${ic('clock', 'sm')}</button>`}<button type="button" class="icon-btn sm ghost cw-paneb" id="cwpane" aria-label="Progress และไฟล์">${ic('layers', 'sm')}</button></div>
      <div class="cw-msgs" id="cwmsgs"></div>
      <form class="cw-box" id="cwform">
        <div class="cw-chips" id="cwchips"></div>
        <textarea id="cwt" rows="1" placeholder="${CW.id ? 'Reply…' : L4('อธิบายงานที่ต้องการ…', 'Describe the job…')}"></textarea>
        <div class="cw-acts"><button type="button" class="icon-btn" id="cwatt" aria-label="แนบไฟล์" ${CW.local ? 'hidden' : ''}>${ic('plus')}</button><input type="file" id="cwfile" multiple hidden>
          ${CW.local ? `<button type="button" class="btn out sm" id="cwfold">${ic('folder', 'sm')} <span id="cwfoldn">เลือกโฟลเดอร์</span></button>` : ''}
          <span id="cwpick" class="envw" hidden></span>${swarmHTML('cwsw')}
          <span class="sp"></span><button class="send" id="cwgo" aria-label="ส่ง">${ic('up')}</button></div>
      </form><div class="sbar" id="cwbar" hidden></div>
      <p class="cw-foot muted">AI อาจผิดพลาดได้ ตรวจผลงานสำคัญก่อนใช้ทุกครั้ง</p>
    </section>
    <aside class="cw-side" id="cwside">
      <details open><summary>Progress</summary><div id="cwprog" class="cw-prog"><p class="muted">ขั้นตอนจะขึ้นที่นี่ระหว่างทำงาน</p></div></details>
      <details open><summary>Artifacts</summary><div id="cwart"><p class="muted">ไฟล์ที่ AI สร้างจะอยู่ที่นี่</p></div></details>
      <details open id="cwused"><summary>การใช้ในแชตนี้</summary><div id="cwuse"></div></details>
      <details open><summary>Context</summary><div id="cwctx"></div></details>
    </aside></div>`;
  if (UI1) cwV1();
  $('#cwmenu').onclick = () => openSide?.();
  $('#cwpane').onclick = () => { // จอกว้าง: ซ่อน/เปิดแถบขวา (จำค่าไว้) · จอแคบ: แผ่นเลื่อนขึ้นแบบเดิม
    if (!matchMedia('(min-width: 901px)').matches) return $('#cwside').classList.toggle('open');
    const off = $('.cw').classList.toggle('cw-noside'); try { off ? localStorage.setItem('cwSideOff', '1') : localStorage.removeItem('cwSideOff'); } catch {}
  };
  const sc = $('#cwsched'); if (sc) sc.onclick = cwSchedule;
  const t = $('#cwt'); t.oninput = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 220) + 'px'; };
  longPaste(t, x => { if (CW.local || CW.pending.length >= FILES_MAX) return false; cwAttach([new File([x], pasteName(CW.pending.map(f => f.name)), { type: 'text/plain' })]); return true; }); // ข้อความยาวเกิน 20,000 ตัวอักษร = ไฟล์แนบ (เดิมเซิร์ฟเวอร์ตัดท้ายทิ้ง)
  const pre = !CW.id && qs().get('text'); if (pre) { t.value = pre.slice(0, 4000); setTimeout(() => t.oninput(), 0); history.replaceState(null, '', '/chat?mode=cowork'); } // ลิงก์จากหน้าอื่น (เช่น Kyber Cut) ใส่คำสั่งเริ่มต้นให้ ลูกค้ากดส่งเอง
  t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#cwform').requestSubmit(); } };
  $('#cwform').onsubmit = e => { e.preventDefault(); CW.busy ? cwStop() : cwSend(); };
  $('#cwbar').onclick = e => { if (!e.target.closest('[data-use]')) return; const s = $('#cwside'), d = $('#cwused'); s.classList.add('open'); d.open = true; d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  if (!CW.local) { $('#cwatt').onclick = () => $('#cwfile').click(); $('#cwfile').onchange = e => { cwAttach([...e.target.files]); e.target.value = ''; }; }
  if (CW.local) { $('#cwfold').onclick = cwPickFolder; cwFolderName(); }
  host.ondragover = e => { if (!CW.local) e.preventDefault(); }; host.ondrop = e => { if (CW.local) return; e.preventDefault(); cwAttach([...e.dataTransfer.files]); };
  cwLoadTasks();
  $('#cwmod')?.addEventListener('click', cwPickModel);
  if (!cwOk()) return cwLocked();
  cwEnvDraw(); cwChips();
  if (!cwModel()) { $('#cwmsgs').innerHTML = `<div class="cw-hello"><h2>Kyber Cloud</h2><p class="muted">ยังไม่มีโมเดล ${CW_MODEL} ในแพลนของคุณ ติดต่อแอดมิน</p></div>`; return; }
  if (!CW.id) return cwHello();
  if (CW.local) { const L = cwLocalTasks().find(x => x.id === CW.id); if (!L) return cwHello(); CW.ev = L.events || []; CW.files = L.files || []; CW.title = L.title; CW.status = L.status === 'running' ? 'error' : L.status; cwPaint(); return; }
  await cwFetch(true);
}
function cwV1() { // หน้าตา V1: แถวบนเป็นปุ่มแก้วแยกชิ้น ช่องพิมพ์เป็นแคปซูล (ปุ่มเดิมทุกปุ่ม)
  for (const [id, i] of [['#cwmenu', 'side'], ['#cwsched', 'clock'], ['#cwpane', 'layers']]) { const b = $(id); if (!b) continue; b.classList.add('v-isle', 'v-rnd'); b.innerHTML = V1.plate() + V1.icon(i); }
  const m = $('#cwmod'), f = $('#cwform'); if (m) { m.classList.add('v-isle'); m.insertAdjacentHTML('afterbegin', V1.plate()); }
  f.classList.add('v-isle', 'v-cap'); f.insertAdjacentHTML('afterbegin', V1.plate() + '<div class="v-top"></div>'); f.querySelector('.v-top').append($('#cwchips')); $('#cwatt').innerHTML = V1.icon('plus', 22); CW.rim = V1.rim(f); V1.after();
  new ResizeObserver(() => requestAnimationFrame(() => { if (!f.offsetHeight) return; const b = $('#cwmsgs'), end = b && b.scrollHeight - b.scrollTop - b.clientHeight < 40; f.closest('.cw')?.style.setProperty('--v-cwd', f.offsetHeight + 'px'); if (end) toEnd(b); })).observe(f); // ที่ว่างท้ายบทสนทนาเท่าความสูงจริงของช่องพิมพ์
}
function cwLocked() { // แพลนที่ไม่รวม Kyber Cloud: ชวนเพิ่ม Add-on (หรืออัปเกรด) · ซื้อเสร็จเปิดหน้าเริ่มงานต่อทันที
  $('#cwmsgs').innerHTML = `<div class="cw-hello"><div class="cw-logo cw-logo-cloud">${ic('cloud')}</div><h2>Kyber Cloud</h2><p>ให้ AI ทำงานบนเครื่องส่วนตัวบนคลาวด์จนจบ: อ่านไฟล์ ค้นเว็บ ใช้เบราว์เซอร์ รันโค้ด แล้วส่งผลเป็นไฟล์ Excel / Word / PowerPoint / PDF · ไฟล์ในไดรฟ์อยู่ถาวร</p><p class="muted">รวมอยู่ในแพลน Plus ขึ้นไป · แพลน ${esc(me.plan.name)} เพิ่มเป็น Add-on รายเดือนได้</p><button type="button" class="btn blue" id="cwaddon">${ic('cloud', 'sm')} เพิ่ม Kyber Cloud</button><button type="button" class="linkish" id="cwback">กลับไปแชต</button></div>`;
  $('#cwform').hidden = true;
  $('#cwaddon').onclick = () => cloudAddonSheet(() => coworkView(null));
  $('#cwback').onclick = () => switchMode('chat', '/chat');
}
// ที่ทำงาน: งานใหม่ = การ์ด 3 ใบ (Kyber Cloud ถูกเลือก · เลือกอื่น = ไปเริ่มแชตแบบนั้น พาข้อความที่พิมพ์ไปด้วย)
// งานที่เริ่มแล้ว = ป้าย Kyber Cloud มีกุญแจ · แตะ = เริ่ม session ใหม่ (เลือกพาบริบทไปได้)
function cwEnvDraw() {
  const pick = $('#cwpick'), badge = $('#cwenvb'); if (!pick || !badge) return;
  const locked = !!CW.id || !!CW.busy;
  badge.innerHTML = locked ? envBadgeHTML('cloud', 'cwenvbtn') : '';
  pick.hidden = locked; pick.innerHTML = locked ? '' : envCardsHTML('cloud', ['chat', 'pc', 'cloud']);
  if (!locked) bindEnvCards(pick, async k => { const t = $('#cwt')?.value.trim(); await chatNewOn(k, false); if (t) prefill('#t', t); });
  else $('#cwenvbtn').onclick = () => envNewSheet('cloud', ['chat', 'pc', 'cloud'], async (k, carry) => {
    const text = carry ? carryText(CW.ev.filter(e => e.type === 'user' || e.type === 'text').map(e => ({ role: e.type === 'user' ? 'user' : 'assistant', content: e.text }))) : '';
    if (k === 'cloud') { setUrl('/chat?mode=cowork'); await coworkView(null); if (text) prefill('#cwt', text); return; }
    await chatNewOn(k, false); if (text) prefill('#t', text);
  });
}
const cwLeave = () => { $('.cw')?.classList.remove('cw-empty'); if (UI1) { $('#cwField')?.remove(); V1.dim(); } };
function cwHelloV1() { // V1: หน้าเริ่มแบบเดียวกับ Chat และ Code · โฮโลแกรมก้อนเมฆ คำถาม ที่ทำงาน แล้วช่องพิมพ์
  const open = me?.plan?.open; $('#cwField')?.remove(); $('#cwmsgs').insertAdjacentHTML('beforebegin', '<div class="v-field" id="cwField" aria-hidden="true"></div>');
  $('#cwmsgs').innerHTML = `<div class="v-cwst"><canvas class="v-figc" aria-hidden="true"></canvas><h1><span>${L4('วันนี้ให้ช่วยทำงานอะไร?', 'What should we get done?')}</span></h1><p>${L4('AI ทำงานบนคอมของมันเองจนเสร็จ แล้วส่งไฟล์กลับมาให้คุณ', 'The AI works on its own cloud computer until the job is done, then sends you the files')}</p><div class="v-where">${V1.pickRow('cloud', L4('ทำงานใน', 'Working in'), 'Kyber Cloud', 'id="cwwhere"')}</div>${open?.feats?.includes('cowork') ? `<p class="v-cwfree">${L4(`ใช้ฟรีถึง ${new Date(open.until).toLocaleDateString(LOC, { dateStyle: 'medium' })} หักลิมิตแพลนตามปกติ`, `Free to use until ${new Date(open.until).toLocaleDateString(LOC, { dateStyle: 'medium' })}, counted against your plan limit`)}</p>` : ''}</div>`;
  $('#cwwhere').onclick = e => V1.menu(e.currentTarget, ['chat', ...(PCD ? ['pc'] : []), 'cloud'].map(k => [k, ENVS[k][0], ENVS[k][1], ENVS[k][3], k === 'cloud' ? ic('check', 'sm') : '']), async (k, a) => { a.close(); if (k === 'cloud') return; const t = $('#cwt')?.value.trim(); await chatNewOn(k, false); if (t) prefill('#t', t); }, { w: 320, align: 'center', label: L4('ทำงานใน', 'Working in') });
  const cv = $('.v-cwst canvas'); V1.holo(cv, 'cloud', { y: 92, size: 118, power: .62 }); V1.glow($('#cwField'), $('#cwform'), [$('.v-cwst h1 span'), $('.v-cwst p'), $('.v-cwst .v-where'), cv], .56); cwPanels();
}
function cwHello() { // หน้าเริ่มแบบเดียวกับ Chat: หัวข้อ + แท็บ Chat/Code + ช่องพิมพ์
  AWAY.delete($('#cwmsgs')); $('#cwmsgs').scrollTop = 0;
  if (UI1) return cwHelloV1();
  const trial = me?.plan?.open?.feats?.includes('cowork') ? `<p class="cw-trial">${ic('clock', 'sm')} ทดลองใช้ฟรีถึง ${new Date(me.plan.open.until).toLocaleDateString(LOC, { dateStyle: 'medium' })} · หักลิมิตแพลนตามปกติ</p>` : '';
  $('#cwmsgs').innerHTML = `<div class="cw-hello cw-start">${trial}<h2>วันนี้ให้ช่วยทำงานอะไร?</h2>
    <div class="mode-seg sm" role="group" aria-label="Mode"><span class="on" aria-current="page">${ic('msg', 'sm')}Chat</span><a href="/code">${ic('code', 'sm')}Code</a></div></div>`;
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
const cwChips = () => { const c = $('#cwchips'); if (c) c.innerHTML = chkBar(me?.models?.find(m => m.id === CW.modelId) || me?.models && cwModel() || { id: 'auto', name: '' }) + CW.pending.map((f, i) => `<span class="fchip">${ic(cwIcon(f.name), 'sm')}<span>${esc(f.name)}${f.pct != null && f.pct < 100 ? ` · ${f.pct}%` : ''}</span><button type="button" data-cwrm="${i}" aria-label="เอาออก">${ic('x', 'sm')}</button></span>`).join(''); };
document.addEventListener('click', e => { const b = e.target.closest?.('[data-cwrm]'); if (b) { CW.pending.splice(+b.dataset.cwrm, 1); cwChips(); } });

// เลือกโมเดล: มาตรฐาน (Sonnet Eco) หรือแรงกว่าสำหรับงานยาก/รายงานใหญ่ (หักลิมิตมากกว่า)
async function cwPickModel() {
  let list = CW.models; if (!list) try { list = CW.models = await api('/cowork/models'); } catch (x) { return toast(x.message, 'bad'); }
  const cur = CW.modelId || list[0]?.id;
  sheet('โมเดลบน Kyber Cloud', `<p class="env-sub">ทุกโมเดลในแพลนของคุณ ใช้ Agent ตัวเดียวกับแอปบนคอม</p><div class="opts">${list.map((m, i) => { const mm = me.models?.find(x => x.id === m.id); return `<button type="button" class="opt ${m.id === cur ? 'on' : ''}" data-cwm="${m.id}"><b>${esc(m.name)}</b><small class="muted">${i === 0 ? 'แนะนำ · มาตรฐาน คุ้มลิมิต เหมาะกับงานทั่วไป' : esc(mm?.note || '')}</small>${modelWarnHTML(m, { harness: true })}</button>`; }).join('')}</div>`, (d, close) => {
    d.querySelectorAll('[data-cwm]').forEach(b => b.onclick = () => { const m = list.find(x => x.id === +b.dataset.cwm); CW.modelId = m.id; CW.modelName = m.name; try { localStorage.setItem('cwModel', m.id); } catch { /* ไม่มีที่เก็บ */ } const s = $('#cwmod span'); if (s) s.textContent = m.name.replace('Claude ', ''); cwChips(); close(); toast('ข้อความถัดไปใช้ ' + m.name, 'ok'); });
  });
}
try { const v = +localStorage.getItem('cwModel'); if (v) CW.modelId = v; } catch { /* ไม่มีที่เก็บ */ }
// ผู้ใช้ควบคุมเบราว์เซอร์ของงานเอง (ล็อกอิน · แคปช่า): ภาพหน้าจอสด แตะเพื่อคลิก ช่องพิมพ์ ปุ่ม Enter/Tab/เลื่อน
document.addEventListener('click', e => { const b = e.target.closest?.('[data-cwlive]'); if (b) cwLive(b.dataset.cwlive); });
// ภาพจอเบราว์เซอร์ของ AI 1 ภาพจากเครื่องของงาน · null = ไม่มีจอ (cwCursors, cwSetImg อยู่ใน chat.js ใช้ร่วมกับแอปคอม)
async function cwShot(tid, id) {
  const r = await fetch(`/api/cowork/${tid}/live?id=${encodeURIComponent(id)}&t=${Date.now()}`); if (!r.ok) return null;
  let c = []; try { c = JSON.parse(decodeURIComponent(r.headers.get('x-cursors') || '') || '[]'); } catch { /* เครื่องรุ่นเก่าไม่ส่ง */ }
  const many = !Array.isArray(c) && c; // ทีม AI มีจอแยกต่อ agent: { c: เมาส์ในจอนี้, s: รายชื่อจอ, a: จอที่ส่งมา }
  return { src: URL.createObjectURL(await r.blob()), url: decodeURIComponent(r.headers.get('x-url') || ''), cursors: many ? many.c : c, screens: many ? many.s : null, agent: many ? many.a : 'main', w: 1280, h: 860 };
}
// hid = id ที่ AI ส่งต่อให้ (ควบคุมได้ทันที) · 'watch' = ดูจอของ AI สด ดูอย่างเดียวจนกด "ให้ฉันทำเอง" (ช่วงนั้น id = 'user')
function cwLive(hid) {
  const watch = hid === 'watch', tid = CW.id; let id = hid, taking = false, alive = true, busy = false; const base = () => `/api/cowork/${tid}/live?id=${encodeURIComponent(id)}`;
  const take = async on => { try { await api(`/cowork/${tid}/takeover`, { method: 'POST', body: { on } }); return true; } catch (er) { if (on) toast(er.message, 'bad'); return false; } };
  sheet(watch ? 'จอของ AI (สด)' : 'เบราว์เซอร์ของงานนี้', `<div class="cw-live${watch ? ' ro' : ''}"><div class="cw-live-url muted" id="lvu"></div><div class="cw-live-scr"><img id="lvi" alt="หน้าจอเบราว์เซอร์ แตะเพื่อคลิก"></div><div class="cw-grid" id="lvg" hidden></div>
    <form class="row" id="lvf"><input id="lvt" autocomplete="off" placeholder="พิมพ์ลงช่องที่เลือก (แตะช่องในภาพก่อน)" aria-label="พิมพ์"><button class="btn out sm">พิมพ์</button></form>
    <div class="row cw-live-keys">${[['Enter', 'Enter'], ['Tab', 'Tab'], ['Backspace', 'ลบ'], ['up', 'เลื่อนขึ้น'], ['down', 'เลื่อนลง'], ['back', 'ย้อนกลับ']].map(([k, l]) => `<button type="button" class="btn out sm" data-lvk="${k}">${l}</button>`).join('')}</div>
    ${watch ? `<button type="button" class="btn out" id="lvtake">${ic('hand', 'sm')} ให้ฉันทำเอง</button><small class="muted" id="lvhint">AI กำลังทำงานในเบราว์เซอร์นี้ · กด "ให้ฉันทำเอง" เมื่อต้องล็อกอิน แก้ captcha หรือตัดสินใจเอง</small>` : ''}
    <button type="button" class="btn blue" id="lvd"${watch ? ' hidden' : ''}>${ic('check', 'sm')} ${watch ? 'AI ทำต่อ' : 'เสร็จแล้ว ให้ AI ทำต่อ'}</button><small class="muted" id="lvpriv"${watch ? ' hidden' : ''}>สิ่งที่คุณพิมพ์ส่งตรงเข้าเบราว์เซอร์ ไม่ถูกบันทึกและ AI ไม่เห็น · เบราว์เซอร์นี้เป็นของงานนี้เท่านั้น</small></div>`, (d, close) => {
    const mode = on => { taking = on; id = on ? 'user' : 'watch'; d.querySelector('.cw-live').classList.toggle('ro', !on); d.querySelector('#lvtake').hidden = d.querySelector('#lvhint').hidden = on; d.querySelector('#lvd').hidden = d.querySelector('#lvpriv').hidden = !on; };
    if (watch) d.querySelector('#lvtake').onclick = async e => { const b = e.currentTarget; b.disabled = true; if (await take(true)) mode(true); b.disabled = false; tick(); };
    const img = d.querySelector('#lvi'), send = async x => { if (busy || (watch && !taking)) return; busy = true; try { await api(base().slice(4), { method: 'POST', body: x }); } catch (er) { toast(er.message, 'bad'); } busy = false; tick(); };
    const tick = async () => { if (!alive || !document.body.contains(img)) { alive = false; return; } try { const s = await cwShot(tid, id); if (!s) throw new Error(); const grid = d.querySelector('#lvg'), many = watch && !taking && s.screens?.length > 1; grid.hidden = !many; img.parentElement.hidden = many;
      if (many) { // โหลดทุกจอพร้อมกัน · จอที่โหลดไม่ทันคงภาพเดิม · จอเปล่า (หัวหน้าทีมไม่ได้เปิดเว็บ) ไม่โชว์
        const got = await Promise.all(s.screens.map(async sc => { const x = sc.id === s.agent ? s : await cwShot(tid, 'watch:' + sc.id).catch(() => null); return x && { ...x, id: sc.id, name: sc.name }; }));
        const blank = x => x?.url === 'about:blank', list = got.filter(x => x && !blank(x)), keep = new Set(s.screens.filter((sc, i) => !got[i]).map(sc => String(sc.id))); got.filter(blank).forEach(x => URL.revokeObjectURL(x.src));
        if (alive) { cwGrid(grid, list, keep); d.querySelector('#lvu').textContent = `ทีม AI ${grid.children.length} จอ ทำงานพร้อมกัน`; } else list.forEach(x => URL.revokeObjectURL(x.src)); return; }
      d.querySelector('#lvu').textContent = s.url; cwCursors(img.parentElement, watch && !taking ? s : null); cwSetImg(img, s.src); } catch { d.querySelector('#lvu').textContent = 'หน้าจอปิดแล้ว'; } };
    const loop = async () => { while (alive && document.body.contains(img)) { await tick(); await new Promise(ok => setTimeout(ok, 1200)); } if (taking) { taking = false; take(false); } }; // ปิดแผงทั้งที่ยังคุมอยู่ = คืนให้ AI ไม่งั้น AI รอจนครบเวลา
    img.onclick = e => { const r = img.getBoundingClientRect(); send({ type: 'click', x: Math.round((e.clientX - r.left) / r.width * 1280), y: Math.round((e.clientY - r.top) / r.height * 860) }); };
    d.querySelector('#lvf').onsubmit = e => { e.preventDefault(); const t = d.querySelector('#lvt'); if (t.value) { send({ type: 'type', text: t.value }); t.value = ''; } };
    d.querySelectorAll('[data-lvk]').forEach(b => b.onclick = () => { const k = b.dataset.lvk; send(k === 'up' ? { type: 'scroll', dy: -500 } : k === 'down' ? { type: 'scroll', dy: 500 } : k === 'back' ? { type: 'back' } : { type: 'key', key: k }); });
    d.querySelector('#lvd').onclick = async () => { if (watch) { await take(false); mode(false); cwFetch(false); return tick(); } alive = false; try { await api(`/cowork/${CW.id}/answer`, { method: 'POST', body: { ask_id: hid, text: 'done' } }); } catch (er) { toast(er.message, 'bad'); } close(); cwFetch(false); };
    loop();
  });
}
// ---------- ส่งงาน / ข้อความต่อ ----------
async function cwSend() {
  if (chkTake($('#cwt').value)) { $('#cwt').value = ''; $('#cwt').oninput(); return; } // /check (checker.js)
  const t = $('#cwt'), text = swarmText($('#cwsw'), t.value.trim() || (!CW.local && CW.pending.length ? L4('ทำตามไฟล์ที่แนบ', 'Follow the attached file') : '')); if (!text) return;
  if (CW.local) return cwLocalSend(text);
  if (CW.pending.some(f => f.pct != null && !f.up)) return toast('รออัปโหลดไฟล์ให้เสร็จก่อน');
  const files = CW.pending.map(f => f.up ? { name: f.name, up: f.up } : { name: f.name, b64: f.b64 }); cwBusy(true);
  try {
    if (!CW.id) { const r = await api('/cowork', { method: 'POST', body: { prompt: text, files, model_id: CW.modelId, check: chkBody() } }); CW.id = r.id; lateUrl('cowork', '/chat?mode=cowork&task=' + r.id); if (r.queued) toast(`เครื่องเต็มชั่วคราว · คิวที่ ${r.queued} เริ่มเองเมื่อว่าง`); }
    else { const r = await api('/cowork/' + CW.id + '/say', { method: 'POST', body: { prompt: text, files, model_id: CW.modelId, check: chkBody() } }); if (r.queued) toast(`เครื่องเต็มชั่วคราว · คิวที่ ${r.queued} เริ่มเองเมื่อว่าง`); }
    t.value = ''; t.oninput(); CW.pending = []; cwChips(); swarmOn($('#cwsw'), false); cwLeave(); cwEnvDraw(); cwLoadTasks(); await cwFetch(true); if ($('#cwmsgs')) toEnd($('#cwmsgs')); // ส่งเอง = ไปดูข้อความใหม่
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
function cwBusy(on) { CW.busy = on; CW.rim?.work(on); const b = $('#cwgo'); if (b) { b.innerHTML = ic(on ? 'stop' : 'up'); b.classList.toggle('stop', on); b.setAttribute('aria-label', on ? 'หยุด' : 'ส่ง'); } }

// ---------- วาดบทสนทนา + แผงขวา ----------
const CW_RUN = new WeakMap(); // เหตุการณ์ตรวจงาน → รอบงานของมัน (การ์ดใบเดิมทุกครั้งที่วาดใหม่)
function cwPaint() {
  const box = $('#cwmsgs'); if (!box) return; const stick = nearBottom(box);
  $('#cwtitle').textContent = CW.title || 'Chat'; if (curMode() === 'cowork') document.title = (CW.title || 'Chat') + ' · Kyber';
  const res = new Map(CW.ev.filter(e => e.type === 'tool_result').map(e => [e.id, e])); let h = '', th = '';
  let run = { cw: true, steps: [] }; const card = () => { const c = chkCard(run); run = { cw: true, steps: [] }; return c; }; // การ์ดผลตรวจ ท้ายงานแต่ละรอบ (checker.js)
  const lastTool = new Map(CW.ev.filter(e => e.type === 'tool').map(e => [e.id, e])); // ขั้นที่ขึ้นก่อนตอนโมเดลยังสตรีมคำสั่ง ถูกแทนด้วยตัวจริงที่ id เดียวกัน
  for (const [i, e] of CW.ev.entries()) {
    if (e.type === 'user') h += card(); else if (e.type === 'tool') run.steps.push({ name: e.name, st: res.get(e.id)?.ok === false ? 'bad' : 'ok' });
    if (e.type === 'check') { if (!CW_RUN.has(e)) CW_RUN.set(e, run); run = Object.assign(CW_RUN.get(e), { steps: run.steps }); chkStep(run.steps, e); if (e.st !== 'run' && e.st !== 'off') h += `<p class="cw-info muted">${ic('shield', 'sm')} ${esc(chkSay(e))}</p>`; continue; }
    if (e.type === 'user' && /^\[แก้คลิปเอง\]/.test(e.text)) h += `<div class="msg user"><div class="b">${ic('pen', 'sm')} แก้คลิปเองแล้ว · เรนเดอร์ใหม่: ${esc((e.text.match(/only=\[([^\]]*)\]/) || [])[1]?.replace(/"/g, '').replace(/,/g, ', ') || 'ทุกคลิป')}</div></div>`; // คำสั่งภายในจากหน้าแก้คลิป: โชว์สั้นๆ
    else if (e.type === 'user') h += `<div class="msg user"><div class="b">${esc(e.text)}</div></div>`;
    else if (e.type === 'text') h += `<div class="cw-say">${md(vidStrip(e.text))}${vidCards(e.text)}</div>`;
    else if (e.type === 'think') { th += e.text; if (CW.ev[i + 1]?.type === 'think') continue; h += `<details class="cw-think" ${i === CW.ev.length - 1 && CW.status === 'running' ? 'open' : ''}><summary>${ic('bulb', 'sm')} Thinking</summary><p>${esc(th.slice(-3000))}</p></details>`; th = ''; } // ความคิดมาเป็นช่วง ๆ: รวมเป็นกล่องเดียว เปิดไว้ขณะยังคิด
    else if (e.type === 'tool' && e.name !== 'todo_write' && lastTool.get(e.id) === e) { const r = res.get(e.id), st = r ? (r.ok === false ? 'bad' : 'ok') : CW.status === 'running' ? 'run' : 'bad';
      h += `<details class="cw-tool ${st}"><summary>${st === 'run' ? '<span class="cw-spin"></span>' : ic(st === 'ok' ? 'check' : 'x', 'sm')} ${esc(TOOL_TH[e.name] || e.name)} <small>${esc(cwArg(e))}</small></summary><div class="cw-req"><small class="muted">Request</small><pre>${esc(JSON.stringify(e.args || {}, null, 2).slice(0, 4000))}</pre>${r?.preview ? `<small class="muted">Result</small><pre>${esc(String(r.preview).slice(0, 3000))}</pre>` : ''}</div></details>`; }
    else if (e.type === 'video') h += `<figure class="cw-shot"><video src="/api/cowork/${CW.id}/file?view=1&path=${encodeURIComponent(e.path)}"${CW.files.some(f => f.path === e.path.replace(/\.mp4$/, '.jpg')) ? ` poster="/api/cowork/${CW.id}/file?view=1&path=${encodeURIComponent(e.path.replace(/\.mp4$/, '.jpg'))}"` : ''} controls style="max-height:min(62vh,560px);width:auto;max-width:100%;display:block;margin:0 auto" playsinline preload="metadata"></video><figcaption class="muted">${esc(e.path)}</figcaption></figure>`;
    else if (e.type === 'shot') h += `<figure class="cw-shot"><img src="/api/cowork/${CW.id}/file?view=1&path=${encodeURIComponent(e.path)}" alt="ภาพหน้าจอเบราว์เซอร์" loading="lazy"><figcaption class="muted">${esc(e.path)}</figcaption></figure>`;
    else if (e.type === 'info') h += `<p class="cw-info muted">${esc(e.text)}</p>`;
    else if (e.type === 'ask') { const done = CW.ev.some(x => x.type === 'answered' && x.id === e.id) || CW.status !== 'running';
      h += `<div class="cw-ask ${done ? 'done' : ''}" data-askid="${esc(e.id || '')}"><b>${ic('msg', 'sm')} ${esc(e.question)}</b>${done ? '' : `<div>${(e.options || []).map(o => `<button type="button" class="btn out sm" data-cwans="${esc(o)}">${esc(o)}</button>`).join('')}</div><form class="row" data-cwansf><input placeholder="หรือพิมพ์คำตอบ…" maxlength="2000"><button class="btn blue sm">ตอบ</button></form>`}</div>`; }
    else if (e.type === 'handoff') { const done = CW.ev.some(x => x.type === 'answered' && x.id === e.id) || CW.status !== 'running';
      h += `<div class="cw-ask ${done ? 'done' : ''}"><b>${ic('hand', 'sm')} AI ขอให้คุณทำในเบราว์เซอร์: ${esc(e.reason)}</b>${done ? '' : `<p class="muted" style="margin:6px 0">เช่น ล็อกอินบัญชีของคุณ แล้วกดเสร็จ AI จะทำต่อในเบราว์เซอร์ที่ล็อกอินแล้ว · สิ่งที่คุณพิมพ์ AI ไม่เห็น</p><div><button type="button" class="btn blue sm" data-cwlive="${esc(e.id)}">${ic('eye', 'sm')} เปิดเบราว์เซอร์</button></div>`}</div>`; }
    else if (e.type === 'takeover') h += `<p class="cw-info muted">${ic('hand', 'sm')} ${e.on ? 'คุณรับช่วงเบราว์เซอร์ AI รออยู่' : 'คืนเบราว์เซอร์ให้ AI แล้ว'}</p>`;
    else if (e.type === 'answered') h += `<div class="msg user"><div class="b">${esc(e.text)}</div></div>`;
    else if (e.type === 'end' && e.status !== 'done') h += `<p class="cw-info bad">${esc(e.error || 'หยุดแล้ว')}</p>`;
  }
  if (CW.status !== 'running' && CW.status !== 'queued') h += card();
  if (CW.status === 'running') h += `<p class="cw-working"><span class="cw-spin"></span> กำลังทำงาน… ${CW.local ? '' : 'ปิดหน้านี้ได้ เสร็จแล้วแจ้งเตือน'}</p>`;
  else if (CW.status === 'queued') h += `<p class="cw-working">${ic('clock', 'sm')} รอคิวที่ <b>${CW.queue || 1}</b> · เริ่มเองเมื่อมีเครื่องว่าง ปิดหน้านี้ได้</p>`;
  else if (CW.status === 'error' && !CW.local && CW.ev.some(e => e.type === 'tool')) h += `<button type="button" class="btn out sm cw-resume" id="cwresume">${ic('play', 'sm')} ทำต่อจากที่ค้างไว้</button>`;
  box.innerHTML = h || '<p class="muted">กำลังเริ่ม…</p>'; box.onclick = null; renderRich?.(box);
  $('#cwresume')?.addEventListener('click', () => { const t = $('#cwt'); t.value = 'ทำต่อจากที่ค้างไว้ ตรวจไฟล์ที่ทำไปแล้วก่อน แล้วทำส่วนที่เหลือให้เสร็จ'; cwSend(); });
  if (stick) toEnd(box);
  cwPanels(); cwWatch();
}
// จอของ AI สด: ภาพย่อมุมขวาบนขณะงานบน Kyber Cloud ใช้เบราว์เซอร์ · แตะเพื่อขยาย ดูสด หรือรับช่วงทำเอง
const cwWatchOn = () => CW.status === 'running' && !CW.local && !!CW.id && CW.ev.some(e => (e.type === 'tool' && e.name === 'browser') || (e.type === 'info' && /: browser( |$)/.test(e.text || ''))); // info "<งาน>: browser <url>" = ลูกทีม /swarm บน Cloud เปิดเบราว์เซอร์
function cwWatch() {
  const host = $('#cwmsgs')?.parentElement; let b = $('#cwwatch');
  if (!host || !cwWatchOn()) { b?.remove(); return; }
  if (b) return;
  b = Object.assign(document.createElement('button'), { type: 'button', id: 'cwwatch', className: 'cw-watch', hidden: true }); b.setAttribute('aria-label', 'ดูจอของ AI สด');
  b.innerHTML = '<div class="cw-watch-scr"><img alt=""></div><span><i></i>จอของ AI · สด</span>'; b.onclick = () => cwLive('watch'); host.append(b);
  const img = b.querySelector('img'), tid = CW.id;
  (async () => { while (b.isConnected && CW.id === tid && cwWatchOn()) {
    if (!document.hidden && !document.querySelector('.cw-live')) try { const s = await cwShot(tid, 'watch'); if (s) { cwCursors(img.parentElement, s, false); cwSetImg(img, s.src); b.hidden = false; } else b.hidden = true; } catch { /* เน็ตสะดุด: รอบหน้าลองใหม่ */ }
    await new Promise(ok => setTimeout(ok, 2500)); } b.remove(); })();
}
// การใช้ในแชตนี้ (แถบขวา) + แถบสถานะใต้ช่องพิมพ์ · tok/s: แอปคอม = ประมาณจากข้อความที่สตรีม · คลาวด์ = token ออกเฉลี่ยตั้งแต่เริ่มรอบนี้
function cwUse() {
  const a = useAgg(useFromEvents(CW.ev, { name: 'Kyber Cloud', model: CW.modelName || CW_MODEL })), out = a.tot.tout || 0, run = CW.status === 'running', now = Date.now();
  if (!run) CW.run0 = null; else if (!CW.run0) CW.run0 = { t: now, out };
  const live = CW.ev.at(-1)?.live ? CW.ev.at(-1) : null, tps = live && CW.sf ? tpsLive({ streaming: 1, tf: CW.sf, content: live.text }) : run && CW.run0 && out > CW.run0.out && now - CW.run0.t > 1500 ? (out - CW.run0.out) / ((now - CW.run0.t) / 1000) : 0;
  const box = $('#cwuse'); if (box) box.innerHTML = useHTML(a);
  useRail($('#cwbar'), a, tps, run);
}
const cwArg = e => { const a = e.args || {}; return String(e.name === 'script' && a.title || a.command || a.path || a.url || a.query || a.action && (a.action + ' ' + (a.url || a.target || '')) || '').slice(0, 70); };
function cwPanels() {
  const todos = CW.ev.filter(e => e.type === 'todos').at(-1)?.todos || [];
  const spent = CW.ev.filter(e => e.type === 'usage' && e.usage?.astra).reduce((a, e) => ({ pct: a.pct + (e.usage.astra.week_pct || 0), thb: a.thb + (e.usage.astra.charge_thb || 0) }), { pct: 0, thb: 0 });
  const cost = spent.pct || spent.thb ? `<p class="cw-cost">${ic('pie', 'sm')}<span>งานนี้ใช้${spent.pct ? `ลิมิตเดือน <b>${spent.pct < 0.1 ? '<0.1' : spent.pct.toFixed(1)}%</b>` : ''}${spent.pct && spent.thb ? ' ·' : ''}${spent.thb ? `${spent.pct ? ' ' : ''}เครดิต <b>฿${spent.thb.toFixed(2)}</b>` : ''}${CW.status === 'running' ? ' (กำลังนับ)' : ''}</span></p>` : '';
  cwUse();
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
    ${CW.local ? '' : `<button type="button" class="cw-file" id="cwmem">${ic('bulb', 'sm')}<span>${L4('ความจำ', 'Memory')}</span><small>${L4('ใช้ร่วมกับแชต', 'Shared with Chat')}</small></button>`}
    <small class="muted">Connectors</small><div class="cw-file static">${ic('globe', 'sm')}<span>Web search</span></div>${CW.local ? '' : `<div class="cw-file static">${ic('web', 'sm')}<span>Browser</span></div><div class="cw-file static">${ic('image', 'sm')}<span>Image &amp; OCR</span></div>`}${conn.map(c => `<div class="cw-file static">${ic('server', 'sm')}<span>${esc(c)}</span></div>`).join('')}${CW.local ? '' : `<button type="button" class="cw-file" data-cwconn>${ic('plus', 'sm')}<span>เชื่อม Gmail / Drive / อื่น ๆ</span></button>`}
    ${inputs.length ? `<small class="muted">Working files</small>${inputs.map(row).join('')}` : ''}`;
}
document.addEventListener('click', e => {
  const o = e.target.closest?.('[data-cwopen]'); if (o && window.astraDesktop?.agent) window.astraDesktop.agent.open('chat', o.dataset.cwopen).catch(x => toast(String(x.message), 'bad'));
  const a = e.target.closest?.('[data-cwans]'); if (a) cwAnswer(a.closest('[data-askid]')?.dataset.askid, a.dataset.cwans);
  if (e.target.closest?.('[data-cwconn]')) openConnectors?.();
  if (e.target.closest?.('#cwscreen')) cwScreen();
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
  const t = $('#cwt'); t.value = ''; t.oninput(); swarmOn($('#cwsw'), false); cwLeave(); cwBusy(true); cwPaint(); toEnd($('#cwmsgs')); cwLoadTasks();
  const sid = 'cw' + L.id; let buf = '', raf = 0; const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; cwPaint(); }); };
  const flush = () => { if (buf.trim()) L.events.push({ type: 'text', text: buf.trim(), t: Date.now() }); buf = ''; };
  cwSub?.(); cwSub = D.agent.onEvent(d => {
    if (d.sid !== sid) return;
    if (d.type === 'delta') { buf += d.text; const last = L.events.at(-1); if (last?.live) last.text = buf; else { L.events.push({ type: 'text', text: buf, live: true }); CW.sf = Date.now(); } }
    else { const last = L.events.at(-1); if (last?.live) { delete last.live; last.text = buf.trim(); buf = ''; } }
    if (d.type === 'tool') L.events.push({ type: 'tool', id: d.id, name: d.name, args: d.args });
    if (d.type === 'tool_result') L.events.push({ type: 'tool_result', id: d.id, ok: d.ok, preview: d.preview });
    if (d.type === 'todos') L.events.push({ type: 'todos', todos: d.todos });
    if (d.type === 'usage') L.events.push({ type: 'usage', agent: d.agent || null, usage: d.usage || null }); // การใช้ต่อ agent (แผงการใช้ในแชตนี้ + ความคืบหน้า)
    if (d.type === 'info') L.events.push({ type: 'info', text: d.text }); if (d.type === 'check') L.events.push(d);
    if (d.type === 'ask') { CW.askId = d.id; L.events.push({ type: 'ask', id: d.id, question: d.question, options: d.options }); }
    if (d.type === 'answered') L.events.push({ type: 'answered', id: CW.askId || '', text: d.text });
    if (d.type === 'done' || d.type === 'error') { L.files = [...new Set([...(d.outputs || []), ...(d.changed || [])])].map(p => ({ path: p, by: 'ai' })); CW.files = L.files; if (d.type === 'error') L.events.push({ type: 'end', status: 'error', error: d.text }); }
    paint();
  });
  try { await D.agent.run({ sid, chatId: null, text, images: [], style: 'work', model: vslug(m), subModel: null, mode: 'edits', history, slot: 'chat', ...await chkAgent(m) }); }
  catch (x) { flush(); L.events.push({ type: 'end', status: 'error', error: String(x.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); }
  cwSub?.(); cwSub = null; const last = L.events.at(-1); if (last?.live) delete last.live;
  L.status = L.events.at(-1)?.type === 'end' ? 'error' : 'done'; L.updated_at = Date.now(); L.events = L.events.slice(-400); cwSaveLocal(list);
  CW.status = L.status; cwBusy(false); cwPaint(); cwLoadTasks(); D.notify?.('Kyber Cloud เสร็จแล้ว', L.title);
}

// ตั้งเวลาให้ Kyber Cloud ทำงานนี้ซ้ำ (เช่น ทุกวันจันทร์ 8 โมง ดึงยอดขายทำรายงานส่งอีเมล) · ใช้ระบบงานตามเวลาเดิม (cowork=1)
function cwSchedule() {
  const first = CW.ev.find(e => e.type === 'user')?.text || $('#cwt').value.trim();
  const hours = Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === 8 ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
  sheet('ตั้งเวลาให้ Kyber Cloud ทำซ้ำ', `<form class="sheet-form" id="cwsf">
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

// แอป Desktop (Windows): ให้ AI ควบคุมเมาส์/คีย์บอร์ด/ดูหน้าจอได้ในงาน Kyber Cloud (แอปถามยืนยันทุกครั้งที่เปิด)
async function cwScreen() {
  const S = window.astraDesktop?.screen; if (!S) return;
  try { if (CW.screen) await S.off(); else await S.on(); CW.screen = !!await S.state(); toast(CW.screen ? 'เปิดให้ AI ควบคุมหน้าจอแล้ว (ใช้ได้เฉพาะ Windows)' : 'ปิดการควบคุมหน้าจอแล้ว', 'ok'); }
  catch (x) { toast(String(x.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'bad'); }
  cwPanels();
}

// ---------- AI ตัดคลิป: ลูกค้าแก้ clips/edit.json เอง (เวลา ซับ สไตล์ แคปชัน) แล้วสั่งเรนเดอร์ใหม่ · ส่งคลิปเข้า TikTok Auto (แอปคอม) ----------
const cwFileUrl = (p, view) => `/api/cowork/${CW.id}/file?${view ? 'view=1&' : ''}path=${encodeURIComponent(p)}`;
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
// ตัวตัดต่อ v2 (แบบ CapCut): ไทม์ไลน์ clips/<id>.kproj.json · พรีวิวและส่งออกในเครื่องลูกค้า · ยังไม่มีไทม์ไลน์ = สร้างจาก edit.json + บทถอดเสียงในเบราว์เซอร์
async function cwClipEditor() {
  const io = clipIO(); let plan, tr;
  try { plan = await io.read('clips/edit.json'); } catch { return toast('อ่าน clips/edit.json ไม่ได้', 'bad'); }
  try { tr = await io.read('clips/transcript.json'); } catch { tr = null; }
  try { for (const f of ['/clipkit.js', '/clipcanvas.js', '/clipeditor.js']) if (!document.querySelector(`script[src="${f}"]`)) await loadJs(f); } catch (x) { return toast(x.message, 'bad'); }
  const projects = [];
  for (const c of (plan.clips || []).filter(c => c.end > c.start || c.ranges?.length)) {
    let proj = null; try { proj = await io.read(`clips/${c.id}.kproj.json`); } catch { /* ยังไม่มี */ }
    if (!proj?.video?.length && c.kind === 'photos') continue; // วิดีโอจากรูป: ต้องสร้างด้วย action "photos" ก่อน
    if (!proj?.video?.length) proj = ClipKit.fromPlan({ source: plan.source, info: { duration: tr?.duration || c.end, width: tr?.width, height: tr?.height }, transcript: c.subs?.length ? { lines: c.subs } : tr, clip: c, music: null });
    proj.title ||= c.title || c.id; projects.push({ id: c.id, title: c.title || c.id, proj });
  }
  if (!projects.length) return toast('ยังไม่มีคลิปใน clips/edit.json', 'bad');
  const tt = window.astraDesktop?.tiktok;
  ClipEditor.open({ projects,
    resolve: p => !CW.local && CW.files?.some(f => f.path === p) ? cwFileUrl(p, 1) : null,
    pickLocal: (name, kind) => new Promise(ok => { // ไฟล์ในเครื่อง: ให้ลูกค้ากดเลือกเอง (เบราว์เซอร์ต้องให้ผู้ใช้กด)
      const ov = document.createElement('div'); ov.className = 'ov'; ov.style.cssText = 'position:fixed;inset:0;z-index:9200;background:rgba(0,0,0,.65);display:grid;place-items:center';
      ov.innerHTML = `<div style="background:var(--carbon);color:var(--porcelain);border-radius:16px;padding:22px;width:min(420px,92vw);display:grid;gap:12px"><b>${{ audio: 'เลือกเพลงประกอบ', media: 'เลือกภาพหรือวิดีโอ (B-roll)' }[kind] || 'เลือกไฟล์วิดีโอต้นฉบับ'}</b>${name ? `<div class="muted" style="font-size:13px">${esc(name.split('/').pop())}</div>` : ''}<input type="file" accept="${{ audio: 'audio/*', media: 'image/*,video/*' }[kind] || 'video/*'}"><button type="button" class="btn out">ยกเลิก</button></div>`;
      document.body.appendChild(ov);
      ov.querySelector('input').onchange = e => { const f = e.target.files[0]; ov.remove(); if (!f) return ok(null); const url = URL.createObjectURL(f); ok(kind === 'video' ? url : { url, name: f.name, type: f.type }); };
      ov.querySelector('button').onclick = () => { ov.remove(); ok(null); };
    }),
    save: (id, proj) => io.write(`clips/${id}.kproj.json`, JSON.stringify(proj)),
    reload: id => io.read(`clips/${id}.kproj.json`),
    say: (text, id) => io.say(`[แก้คลิป ${id}] ลูกค้าขอในตัวตัดต่อ: ${text}\nแก้ไฟล์ clips/${id}.kproj.json โดยตรง (ไทม์ไลน์ v2 ตามรูปแบบในคำอธิบายเครื่องมือ video_clip) ห้ามสร้างไทม์ไลน์ใหม่ทับงานที่ลูกค้าแก้ไว้ ห้ามเรนเดอร์ แล้วสรุปสั้นๆ ว่าแก้อะไร`),
    exportTo: tt ? async (blob, name, proj, id) => {
      const st0 = await tt.state(), acc = (st0.accounts || []).filter(a => a.folder); if (!acc.length) throw new Error('เปิด TikTok Auto ในแอปแล้วเพิ่มบัญชีก่อน');
      const c = (plan.clips || []).find(x => x.id === id) || {};
      await tt.importClip(acc[0].id, name, await blob.arrayBuffer(), [proj.caption || c.caption, (proj.hashtags || c.hashtags || []).join(' ')].filter(Boolean).join('\n\n'));
    } : null,
  });
}

// ---------- แชร์ผลงานเป็นลิงก์ · ความจำ ----------
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-cwshare]');
  if (b) {
    e.preventDefault();
    try { const r = await api(`/cowork/${CW.id}/share`, { method: 'POST', body: { path: b.dataset.cwshare } }); await navigator.clipboard?.writeText(r.url).catch(() => {}); sheet('แชร์ผลงาน', `<div class="sheet-form"><p>ใครมีลิงก์นี้ดูไฟล์ได้โดยไม่ต้องล็อกอิน</p><input readonly value="${esc(r.url)}" onclick="this.select()"><div class="row" style="gap:8px"><a class="btn blue sm" href="${esc(r.url)}" target="_blank" rel="noopener">เปิดดู</a><button type="button" class="btn out sm" id="shoff">ยกเลิกลิงก์</button></div><p class="muted" style="font-size:12.5px">คัดลอกลิงก์ให้แล้ว</p></div>`, (d, close) => { d.querySelector('#shoff').onclick = async () => { await api('/cowork/share/' + r.token, { method: 'DELETE' }); close(); toast('ยกเลิกลิงก์แล้ว'); }; }); }
    catch (x) { toast(x.message, 'bad'); }
    return;
  }
  if (e.target.closest?.('#cwmem')) memorySheet(); // ความจำชุดเดียวกับแชต
});
