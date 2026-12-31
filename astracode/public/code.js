// Kyber: โหมด Code ใช้ตัวแปรกลางจาก app.js
// เปิดในหน้าเดียวกับแชต (chat.js: switchMode) · วาดลงฝั่งขวา #cmain ข้างแถบข้าง
if (typeof UI1 === 'undefined') window.UI1 = false; // แท็บที่เปิดค้างไว้ตั้งแต่ก่อนมีหน้าตา V1 ยังใช้ app.js ตัวเก่า: วาดแบบเดิมต่อจนกว่าจะโหลดหน้าใหม่
if (typeof frameFeed === 'undefined') Object.assign(window, { FRAME_BOX: 'allow-scripts allow-modals allow-forms allow-popups', frameFeed: (f, o) => { let first = true; return { lost: false, start() { f.src = o.src || '/preview.html'; }, async on(d) { if (d?.ready && first) { first = false; f.contentWindow.postMessage({ html: await o.html(o.page) }, '*'); } } }; } }); // แท็บเก่าอีกแบบ: app.js ก่อนมีตัวส่งหน้าตัวอย่าง (frameFeed) ส่งครั้งเดียวเหมือนเดิม
function codeDispatch() { return qs().get('p') ? codeView(qs().get('p')) : codeHome(); }
let kdJs = null; const kdLoad = () => window.KD ? Promise.resolve() : (kdJs ||= loadJs('/designkit.js').then(() => loadJs('/design.js')).catch(() => { kdJs = null; })); // Kyber Design: โหลดไม่ได้ก็ใช้โปรเจกต์ต่อได้
let runJs = null; const needRun = () => window.KRUN ? Promise.resolve() : (runJs ||= loadJs('/console.js').catch(x => { runJs = null; throw x; })); // แผงรัน: Console · Terminal · Problems
const codeHost = () => $('#cmain') || app;
const needCM = () => (window.CM ? Promise.resolve() : (window.cmJs ||= loadJs('/cm.js').catch(x => { window.cmJs = null; throw x; }))).then(() => { if (!wrap) { wrap = new CM.Compartment(); ghostC = new CM.Compartment(); } }); // ตัวแก้โค้ด (ใหญ่) โหลดเมื่อเปิดโปรเจกต์ครั้งแรก
const IDE = {
  pid: null, name: '', files: new Map(), states: new Map(), open: [], active: null, view: null,
  dirty: new Set(), saveT: null, status: '', closed: new Set(),
  chatId: null, msgs: [], busy: false, ctrl: null, 
  worker: null, frame: null, logs: [], runTab: 'out', pane: 'code', agent: localStorage.getItem('agent') === '1', skills: JSON.parse(localStorage.getItem('cskills') || '[]'), mcps: JSON.parse(localStorage.getItem('cmcps') || '[]'),
};
const TREE_RE = /\n\n\[ไฟล์ทั้งหมดในโปรเจกต์\]\n[\s\S]*?(?=\n\n\[\[file:|$)/;
const CHECK_RE = /\n\n\[คำสั่งตรวจ\]\n[\s\S]*?(?=\n\n\[ไฟล์ทั้งหมดในโปรเจกต์\]|\n\n\[\[file:|$)/;
const IGNORE = /(^|\/)(__MACOSX|\.git|node_modules|\.DS_Store|dist|build)(\/|$)/;
const kb = n => n > 1024 ? Math.round(n / 102.4) / 10 + ' KB' : n + ' B';

// ---------- หน้าเริ่มโปรเจกต์ใหม่ (แบบ Claude Code): พิมพ์สิ่งที่อยากสร้าง → สร้างโปรเจกต์ + เปิดตัวแก้โค้ดในหน้าเดิม + AI เริ่มทำทันที ----------
const TPLS = [['auto', 'Auto', 'เลือกให้จากสิ่งที่พิมพ์'], ['starter', 'Web', 'HTML / CSS / JS'], ['tailwind', 'Tailwind', 'HTML + Tailwind CSS'], ['react', 'React', 'ไม่ต้องติดตั้ง'], ['node', 'Node.js', 'package.json + เทอร์มินัล'], ['python', 'Python', 'รันในเบราว์เซอร์'],
  ['landing', 'Landing page', 'หน้าขายของ'], ['dashboard', 'Dashboard', 'กราฟ Chart.js'], ['game', 'Game', 'Canvas'], ['linebot', 'LINE Bot', 'Node.js'], ['discordbot', 'Discord Bot', 'Node.js'], ['empty', 'Blank', 'โปรเจกต์ว่าง']];
const CODE_IDEAS = [['Landing page', 'ทำหน้าเว็บขายกาแฟ มีเมนู ราคา และปุ่มสั่งผ่าน LINE'], ['Todo app', 'แอป Todo ด้วย React เพิ่ม ลบ ติ๊กเสร็จ และจำไว้ในเครื่อง'], ['Game', 'เกมงูบน Canvas เล่นบนมือถือได้ด้วยการปัด']];
// เดาแม่แบบจากคำสั่ง (Auto)
const tplFor = t => /discord/i.test(t) ? 'discordbot' : /line ?bot|ไลน์ ?บอท|บอท ?line/i.test(t) ? 'linebot' : /react/i.test(t) ? 'react' : /python|ไพทอน|\.py\b|pandas/i.test(t) ? 'python'
  : /node|express|api server|เซิร์ฟเวอร์/i.test(t) ? 'node' : /tailwind/i.test(t) ? 'tailwind' : /เกม|game|canvas/i.test(t) ? 'game' : /dashboard|แดชบอร์ด|กราฟ|chart/i.test(t) ? 'dashboard' : 'starter';
const nameFor = t => { // ชื่อโปรเจกต์จากบรรทัดแรกของคำสั่ง (ตัดคำสั่งนำหน้า, ไม่เกิน 40 ตัวอักษร ตัดที่ช่องว่างถ้ามี)
  let s = String(t).split('\n')[0].replace(/^(ช่วย|ขอ|อยากได้|please|make|build|create)\s*/i, '').replace(/^(ทำ|สร้าง|เขียน)\s*/, '').trim();
  if (s.length > 40) { const cut = s.slice(0, 40), sp = cut.lastIndexOf(' '); s = sp > 15 ? cut.slice(0, sp) : cut; }
  return s || 'โปรเจกต์ใหม่';
};
async function codeHome() {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  document.title = 'Kyber Code';
  const host = codeHost(); host.innerHTML = UI1 ? codeHomeV1() : `<div class="cs-wrap"><div class="bar cs-bar"><button class="menu-btn" type="button" data-side aria-label="เมนู">${ic('menu')}</button><div class="ctitle"><b>${ic('code', 'sm')}Code</b></div><button class="lim" data-lim aria-label="ลิมิตการใช้งาน">${limHTML(me.usage || {})}</button><button type="button" class="k4-ib" id="csth" aria-label="Switch theme" title="Switch theme"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg></button></div><div class="cstart"><div class="cs-in">
    <h1 class="cs-h">What will you <em>build?</em></h1>
    <div class="mode-seg sm" role="group" aria-label="Mode"><a href="/chat">${ic('msg', 'sm')}Chat</a><span class="on" aria-current="page">${ic('code', 'sm')}Code</span></div>
    <form class="cbox cs-box" id="nf"><textarea id="nt" rows="3" placeholder="อธิบายสิ่งที่อยากสร้าง เช่น เว็บร้านกาแฟ มีเมนูและปุ่มสั่งซื้อ" aria-label="สิ่งที่อยากสร้าง"></textarea>
      <div id="natts" class="catts" hidden></div><div id="nflags" class="cflags"></div>
      <div class="crow"><button type="button" class="cb" id="nplus" aria-label="เครื่องมือและตัวเลือก" aria-haspopup="dialog">${ic('plus')}</button><button type="button" class="cb pick" id="nmdl" aria-haspopup="dialog"></button><button type="button" class="cb pick" id="neff" aria-haspopup="dialog"></button><span id="npick" class="envw"></span>
        <button class="send" id="ngo" aria-label="เริ่มสร้าง">${ic('up')}</button></div>
      <select id="nmodel" hidden>${modelOpts(localStorage.getItem('model'))}</select>
      <select id="neffort" hidden>${EFFORTS.map(([v]) => `<option value="${v}">${v}</option>`).join('')}</select></form>
    <div class="err" id="ne"></div>
    <p class="cs-foot"><button type="button" class="repo-chip" id="nrepo"></button> · <button type="button" class="linkish" id="nempty">Start with an empty editor</button> · <button type="button" class="linkish" id="nall">All projects</button></p>
    <section class="cs-rec" id="csrec" hidden><div class="cs-rec-h"><h2>Recent projects</h2><input type="search" id="csq" placeholder="Search projects..." aria-label="Search projects"><button type="button" class="cs-newp" id="csnew">${ic('plus', 'sm')}New project</button></div><div id="csl"></div></section>
  </div></div></div>`;
  host.querySelector('[data-side]').onclick = () => openSide(); host.querySelector('[data-lim]').onclick = e => UI1 ? V1.ring(e.currentTarget) : limitSheet();
  if (!UI1) $('#csth').onclick = () => { const dark = document.documentElement.dataset.theme !== 'dark'; try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* ไม่มีที่เก็บ */ } if (window.applyTheme) window.applyTheme(); else document.documentElement.dataset.theme = dark ? 'dark' : 'light'; };
  { // โปรเจกต์ล่าสุดใต้ช่องพิมพ์ (ตาม mockup code-v2): ค้นชื่อได้ · กดแถวเพื่อเปิด
    const recDraw = UI1 ? codeCards : ps => { const q = ($('#csq')?.value || '').toLowerCase(), l = ps.filter(p => p.name.toLowerCase().includes(q)).slice(0, 8);
      $('#csl').innerHTML = l.length ? l.map(p => `<a class="cs-row" href="/code?p=${p.id}">${ic(p.shared ? 'users' : 'code', 'cs-row-i')}<span class="cs-row-t"><b>${esc(p.name)}</b><small>${nFiles(p.files)}${p.shared ? L4(' · แชร์กับฉัน', ' · shared with me') : ''}</small></span><time>${when(p.updated_at)}</time></a>`).join('') : '<p class="muted">No projects match</p>'; };
    api('/projects').then(ps => { if (!$('#csrec') || !ps?.length) return; $('#csrec').hidden = false; recDraw(ps); if (!UI1) $('#csq').oninput = () => recDraw(ps); }).catch(() => {});
    if (!UI1) $('#csnew').onclick = () => $('#nempty').click();
  }
  if (!window.CM && !window.DEMO) setTimeout(() => prefetch('/cm.js'), 1500); // ตัวแก้โค้ดพร้อมก่อนกดส่ง
  const ta = $('#nt'), grow = () => { ta.style.height = 'auto'; ta.style.height = Math.max(UI1 ? 44 : 0, Math.min(ta.scrollHeight, UI1 ? 188 : 260)) + 'px'; };
  ta.oninput = grow; if (!isPhone()) ta.focus();
  { const t0 = qs().get('text'); if (t0 && !ta.value) { ta.value = t0.slice(0, 8000); grow(); history.replaceState(null, '', here().split('?')[0]); } } // มาจากช่องถามหน้าแรก
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !isPhone()) { e.preventDefault(); $('#nf').requestSubmit(); } };
  host.querySelectorAll('[data-idea]').forEach(b => b.onclick = () => { ta.value = b.dataset.idea; grow(); ta.focus(); });
  // โมเดล / ระดับความคิด / เครื่องมือ: ใช้ค่าเดียวกับกล่อง AI ในตัวแก้โค้ด (จำไว้ต่อเครื่อง)
  const curM = () => me.models.find(x => x.id === +$('#nmodel').value) || startModel();
  const ui = () => {
    if (!UI1) codeEnvDraw('#npick', null, on => setCloud(on), false); else { if (IDE.cloud && !codeCloudOk()) IDE.cloud = false; $('#npick').innerHTML = V1.pickRow(IDE.cloud ? 'cloud' : 'globe', L4('รันใน', 'Runs in'), esc(IDE.cloud ? ENVS.cloud[1] : L4('เบราว์เซอร์', 'the browser')), 'data-nenv'); }
    const m = curM(), efs = modelEfforts(m);
    if (!UI1) $('#nmdl').innerHTML = mdlHTML(m);
    $('#neff').hidden = !efs.length;
    $('#neffort').value = effortFor(m, $('#neffort').value);
    effChip($('#neff'), $('#neffort').value); if (UI1) { const f = V1.pickFace(m, $('#neffort').value); $('#nmdl').innerHTML = f.mdl; $('#neff').innerHTML = f.eff; V1.wake(.7); }
    $('#nflags').innerHTML = advBar(m) + chkBar(m)
      + (IDE.agent ? `<button type="button" class="flag agent-on" data-nf="agent">${ic('sparkles', 'sm')}Agent ON${ic('x', 'sm')}</button>` : '')
      + (_skillsCache ? IDE.skills.map(id => { const sk = _skillsCache.find(x => x.id === id); return sk ? `<button type="button" class="flag" data-nf="sk" data-id="${id}">${ic('sparkles', 'sm')}${esc(sk.name)}${ic('x', 'sm')}</button>` : ''; }).join('') : '')
      + (_mcpCache ? IDE.mcps.map(id => { const mc = _mcpCache.find(x => x.id === id); return mc ? `<button type="button" class="flag" data-nf="mc" data-id="${id}">${ic('server', 'sm')}${esc(mc.name)}${ic('x', 'sm')}</button>` : ''; }).join('') : '');
  };
  IDE.cloud = localStorage.getItem('ccloud') === '1' && codeCloudOk();
  $('#neffort').value = localStorage.getItem('effort') || '';
  $('#nmodel').onchange = e => { localStorage.setItem('model', e.target.value); ui(); };
  $('#neffort').onchange = e => { localStorage.setItem('effort', e.target.value); ui(); };
  $('#nmdl').onclick = () => modelSheet('#nmodel'); $('#neff').onclick = e => effortSheet('#neffort', curM(), e.currentTarget);
  if (UI1) { $('#nmdl').onclick = $('#neff').onclick = e => V1.picker('#nmodel', e.currentTarget, { from: $('#nPick'), cover: true, align: 'center', byKey: e.detail === 0 }); $('#npick').onclick = e => { const b = e.target.closest('[data-nenv]'); if (b) V1.menu(b, ['web', ...(codeCloudOk() ? ['cloud'] : []), ...(DESK ? ['pc'] : [])].map(k => [k, ENVS[k][0], ENVS[k][1], ENVS[k][3], k === (IDE.cloud ? 'cloud' : 'web') ? ic('check', 'sm') : '']), (k, a) => { a.close(); if (k === 'pc') openLocal(); else setCloud(k === 'cloud'); }, { w: 320, align: 'center' }); }; codeHomeLight(); }
  const setSkills = ids => { IDE.skills = ids; localStorage.setItem('cskills', JSON.stringify(ids)); ui(); }, setMcps = ids => { IDE.mcps = ids; localStorage.setItem('cmcps', JSON.stringify(ids)); ui(); };
  const setAgent = on => { IDE.agent = on; localStorage.setItem('agent', on ? '1' : '0'); ui(); }, setCloud = on => { IDE.cloud = on; localStorage.setItem('ccloud', on ? '1' : '0'); ui(); };
  $('#nflags').onclick = e => {
    const f = e.target.closest('[data-nf]'); if (!f) return; const k = f.dataset.nf, id = +f.dataset.id;
    if (k === 'agent') setAgent(false); else if (k === 'cloud') setCloud(false);
    else if (k === 'sk') setSkills(IDE.skills.filter(x => x !== id)); else if (k === 'mc') setMcps(IDE.mcps.filter(x => x !== id));
  };
  $('#nplus').onclick = () => sheet('เครื่องมือ', optHTML('agent', ic('sparkles') + 'โหมด Agent (งานยาว): ' + (IDE.agent ? 'เปิด' : 'ปิด'), me.plan.paid ? 'AI ทำงานต่อเนื่องได้ถึง 20 รอบต่อคำสั่ง · ใช้ลิมิตมากกว่าปกติ' : 'ใช้ได้กับแพลนที่ชำระเงิน', IDE.agent)
    + optHTML('skl', ic('sparkles') + 'Skills', 'เลือก Skill ให้ AI ใช้ในโหมด Code (สูงสุด 3)')
    + optHTML('mcp', ic('server') + 'Remote MCP', 'เชื่อมต่อ GitHub หรือ Remote MCP (สูงสุด 3)')
    + optHTML('clone', ic('branch') + 'Clone จาก GitHub', 'ดึง repo มาเป็นโปรเจกต์ใหม่')
    + (DESK ? optHTML('local', ic('folder') + 'เปิดโฟลเดอร์ในเครื่อง', 'ไฟล์ในโฟลเดอร์ขึ้นมาเป็นโปรเจกต์ AI แก้ไฟล์จริงในเครื่อง') : ''), (d, close) => d.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
    close(); const v = b.dataset.v;
    if (v === 'agent') { if (!me.plan.paid) return toast('โหมด Agent ใช้ได้กับแพลนที่ชำระเงิน', 'bad'); setAgent(!IDE.agent); }
    if (v === 'cloud') setCloud(!IDE.cloud);
    if (v === 'skl') skillsSheet(IDE.skills, setSkills);
    if (v === 'mcp') mcpSheet(IDE.mcps, setMcps);
    if (v === 'clone') cloneSheet();
    if (v === 'local') openLocal();
  }));
  const repoUI = () => { const rp = codeRepo(), b = $('#nrepo'); b.innerHTML = UI1 && !rp ? `${V1.icon('branch', 18)}<b>${L4('ยังไม่ผูก GitHub', 'No GitHub repo')}</b>${V1.icon('down', 16)}` : rp ? `${ic('branch', 'sm')}<span>${esc(rp.repo.split('/').pop())} · ${esc(rp.branch || 'main')}</span><i class="rc-x" data-clear title="ไม่ใช้ repo">${ic('x', 'sm')}</i>` : `${ic('branch', 'sm')}<span>เชื่อม GitHub repo</span>`; b.classList.toggle('on', !!rp); };
  $('#nrepo').onclick = e => { if (e.target.closest('[data-clear]')) { setCodeRepo(null); return repoUI(); } repoPicker(rp => { setCodeRepo(rp); repoUI(); ta.focus(); }); };
  repoUI();
  ui(); if (IDE.skills.length) loadSkills().then(ui).catch(() => {}); if (IDE.mcps.length) loadMcps().then(ui).catch(() => {});
  const files = [], drawFiles = () => attChips($('#natts'), { images: [], files }, drawFiles); // ข้อความยาวที่วางมา (รายละเอียดงาน) ส่งไปพร้อมคำสั่งแรกเป็นไฟล์แนบ
  longPaste(ta, t => { const ok = pasteInto(files, t); if (ok) drawFiles(); return ok; });
  const create = async (body, prompt) => {
    const r = await api('/projects', { method: 'POST', body }); delete sideCache.code; openProject(r.id, prompt, files);
  };
  $('#nf').onsubmit = async e => {
    e.preventDefault(); const t = ta.value.trim() || pasteAsk(files), about = files.length ? `${ta.value} ${files[0].text.slice(0, 2000)}`.trim() : t; if (!t) return ta.focus(); if (acTake(t)) { ta.value = ''; ta.oninput?.(); return; } if (/^\/advisor\s*(?:on|off|เปิด|ปิด)?$/i.test(t)) { advTake(t); ta.value = ''; ta.oninput?.(); return; } if (chkTake(t)) { ta.value = ''; ta.oninput?.(); return; } if (!IDE.cloud && waysGo(t, { put: v => { ta.value = v; ta.oninput?.(); }, ok: codeCloudOk(), cloud: () => setCloud(true) })) return;
    const btn = $('#ngo'); btn.disabled = true; $('#ne').textContent = '';
    try { const rp = codeRepo(); if (rp) await cloneRepo(rp, t, $('#ne'), files); else await create({ name: nameFor(about), template: tplFor(about) }, t); }
    catch (x) { $('#ne').textContent = x.message; btn.disabled = false; }
  };
  $('#nempty').onclick = async e => { e.target.disabled = true; try { await create({ name: 'โปรเจกต์ใหม่', template: 'starter' }); } catch (x) { $('#ne').textContent = x.message; e.target.disabled = false; } };
  $('#nall').onclick = projectsSheet;
}
// หน้าเริ่มของ V1: แสงจากช่องพิมพ์ โฮโลแกรมของสิ่งที่จะสร้าง และโปรเจกต์ล่าสุดเป็นการ์ด (id เดิมทุกตัว ตัวจัดการใน codeHome ใช้ร่วมกัน)
const V1_IDEAS = () => [['web', L4('เว็บร้านกาแฟ มีเมนูกับปุ่มสั่งซื้อ', 'A café site with a menu and an order button')], ['dash', L4('แดชบอร์ดยอดขายจากไฟล์ CSV', 'A sales dashboard from a CSV file')], ['game', L4('เกมงู เล่นบนมือถือด้วยนิ้วเดียว', 'A snake game you play with one thumb')], ['book', L4('หน้าจองคิวร้านตัดผม', 'A booking page for a barber shop')]];
const codeFig = s => /เกม|งู|game|snake|play/i.test(s) ? 'game' : /แดช|กราฟ|ยอดขาย|สถิติ|dash|chart|stat|csv/i.test(s) ? 'dash' : /จอง|คิว|นัด|ปฏิทิน|book|calendar|schedule/i.test(s) ? 'book' : /เงิน|บัญชี|รายจ่าย|money|budget|invoice/i.test(s) ? 'baht' : /api|bot|script|สคริปต์/i.test(s) ? 'braces' : 'web';
const codeHomeV1 = () => `<div class="cs-wrap v-cs"><div class="v-field" id="cField" aria-hidden="true"></div><div class="bar cs-bar v-row1"><button class="menu-btn v-isle v-rnd" type="button" data-side aria-label="${L4('เมนู', 'Menu')}">${V1.plate()}${V1.icon('side')}</button><div class="v-isle v-pickc" id="nPick">${V1.plate()}<button type="button" class="cb" id="nmdl" aria-haspopup="dialog"></button><button type="button" class="cb" id="neff" aria-haspopup="dialog"></button></div><button type="button" class="lim v-isle v-rnd v-ring" data-lim aria-label="${L4('ลิมิต', 'Limit')}">${V1.ringHTML()}</button></div>
  <div class="cstart"><div class="cs-in"><canvas class="v-figc" id="cfig" aria-hidden="true"></canvas><h1 class="cs-h"><span>${L4('วันนี้สร้างอะไรดี?', 'What will you build?')}</span></h1><div class="v-where"><span id="npick"></span><button type="button" class="v-pickl" id="nrepo"></button></div><section class="cs-rec" id="csrec" aria-label="${L4('โปรเจกต์ล่าสุด', 'Recent projects')}" hidden><div id="csl" class="v-cards"></div></section><p class="cs-foot"><button type="button" class="v-txt" id="nall">${L4('โปรเจกต์ทั้งหมด', 'All projects')}</button><button type="button" class="v-txt" id="nempty">${L4('เริ่มจากไฟล์ว่าง', 'Start with an empty editor')}</button></p></div></div>
  <div class="compose"><form class="cbox v-isle v-cap" id="nf">${V1.plate()}<div class="v-top"><div class="err" id="ne"></div><div id="natts" class="catts" hidden></div><div id="nflags" class="cflags"></div></div><textarea id="nt" rows="1" placeholder="${esc(V1_IDEAS()[0][1])}" aria-label="${L4('สิ่งที่อยากสร้าง', 'What to build')}"></textarea><div class="crow"><button type="button" class="cb" id="nplus" aria-label="${L4('เครื่องมือและตัวเลือก', 'Tools and options')}" aria-haspopup="dialog">${V1.icon('plus', 22)}</button><button class="send" id="ngo" aria-label="${L4('เริ่มสร้าง', 'Start building')}">${V1.icon('up')}</button></div>
    <select id="nmodel" hidden>${modelOpts(localStorage.getItem('model'))}</select><select id="neffort" hidden>${EFFORTS.map(([v]) => `<option value="${v}">${v}</option>`).join('')}</select></form></div></div>`;
const codeCards = ps => { const box = $('#csl'); box.innerHTML = ps.slice(0, 4).map(p => `<a class="v-pcard" href="/code?p=${p.id}"><canvas data-fig="${codeFig(p.name)}" aria-hidden="true"></canvas><b>${esc(p.name)}</b><small>${p.shared ? L4('แชร์กับฉัน', 'Shared with me') + ' · ' : ''}${V1.since(p.updated_at)}</small></a>`).join(''); box.querySelectorAll('canvas').forEach(c => V1.thumb(c, c.dataset.fig)); };
function codeHomeLight() {
  const cv = $('#cfig'), ta = $('#nt'), ideas = V1_IDEAS(); let i = 0; const h = V1.holo(cv, 'web', { y: 92, size: 118, power: .62 });
  V1.glow($('#cField'), $('#nf'), [$('.v-cs .cs-h span'), $('.v-cs .v-where'), cv], .56);
  const next = () => { if (!cv.isConnected) return; if (!document.hidden && !ta.value && cv.offsetParent) { i = (i + 1) % ideas.length; h.show(ideas[i][0], 1); ta.placeholder = ideas[i][1]; } setTimeout(next, 4600); }; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(next, 4600);
  ta.addEventListener('input', () => { const k = codeFig(ta.value); if (ta.value && cv.dataset.k !== k) h.show(cv.dataset.k = k, 1); }); // พิมพ์ถึงอะไร โครงเปลี่ยนตาม
}
async function openLocal() { // แอปคอม: โปรเจกต์ใหม่ที่ผูกกับโฟลเดอร์ในเครื่อง ไฟล์ในโฟลเดอร์ขึ้นมาเป็นไฟล์ในโปรเจกต์ · เรียกจากเมนู + และการ์ด "คอมของฉัน"
  try {
    const { id } = await api('/projects', { method: 'POST', body: { name: 'โฟลเดอร์ในเครื่อง', empty: true } });
    const l = await DESK.link('p:' + id).catch(x => { toast(x.message, 'bad'); return null; });
    if (!l) { await api('/projects/' + id, { method: 'DELETE' }); return; }
    await api('/projects/' + id, { method: 'PUT', body: { name: l.name.slice(0, 60) } }); delete sideCache.code; openProject(id);
  } catch (x) { toast(x.message, 'bad'); }
}
// เปิดโปรเจกต์ในหน้าเดิม (ไม่โหลดหน้าใหม่) · prompt = ส่งให้ AI เริ่มทำทันที
function openProject(id, prompt, files) { leaveIDE(); lateUrl('code', '/code?p=' + id); codeView(id, prompt, files); } // files = ไฟล์แนบของคำสั่งแรก
function projectsSheet() {
  api('/projects').then(list => sheet('Projects', `<div class="sheet-form">${list.length > 6 ? '<input id="psearch" type="search" placeholder="Search projects" aria-label="Search projects" autocomplete="off">' : ''}
    <div class="plist">${list.map(p => `<div class="prow" data-name="${esc(p.name.toLowerCase())}"><a href="/code?p=${p.id}" data-close><b>${esc(p.name)}${p.shared ? ' <span class="pill">shared</span>' : ''}</b><small class="muted">${nFiles(p.files)} · ${kb(p.size)} · ${when(p.updated_at)}</small></a>
      ${p.shared ? '' : `<button type="button" class="icon-btn xs ghost" data-ren="${p.id}" aria-label="Rename">${ic('pen', 'sm')}</button><button type="button" class="icon-btn xs ghost" data-del="${p.id}" aria-label="Delete">${ic('trash', 'sm')}</button>`}</div>`).join('') || '<p class="muted">No projects yet</p>'}</div></div>`, (d, close) => {
    d.querySelector('#psearch')?.addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); d.querySelectorAll('.prow').forEach(r => r.hidden = !!q && !r.dataset.name.includes(q)); });
    d.querySelectorAll('[data-close]').forEach(a => a.addEventListener('click', close));
    d.querySelectorAll('[data-ren]').forEach(b => b.onclick = async () => {
      const p = list.find(x => x.id === +b.dataset.ren); close(); const name = await promptSheet('ตั้งชื่อโปรเจกต์ใหม่', p.name, { title: 'Rename project' });
      if (name?.trim()) { await api('/projects/' + p.id, { method: 'PUT', body: { name } }); delete sideCache.code; navRecents(); }
      projectsSheet();
    });
    d.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      close(); if (await confirmSheet('ลบโปรเจกต์นี้? ไฟล์และแชตทั้งหมดจะหายถาวร', { title: 'Delete project', ok: 'Delete forever', danger: true })) { await api('/projects/' + b.dataset.del, { method: 'DELETE' }); delete sideCache.code; navRecents(); }
      projectsSheet();
    });
  })).catch(x => toast(x.message, 'bad'));
}
// repo ที่เลือกไว้บนหน้า New project (แบบ Claude Code: ชิปเหนือช่องพิมพ์) · จำไว้ต่อเครื่อง
const codeRepo = () => { try { const r = JSON.parse(localStorage.getItem('codeRepo') || 'null'); return r?.repo ? r : null; } catch { return null; } };
const setCodeRepo = r => { try { r ? localStorage.setItem('codeRepo', JSON.stringify(r)) : localStorage.removeItem('codeRepo'); } catch { /* ไม่มีที่เก็บ */ } };
// เลือก repo: รายการ repo ของผู้ใช้ (แตะเดียว) หรือพิมพ์เอง · ยังไม่เชื่อม GitHub ใส่ token ได้ในหน้าต่างเดียวกัน · onPick({ repo, branch, size })
async function repoPicker(onPick, title = 'เลือก GitHub repo') {
  const g = await api('/github').catch(() => ({})), repos = g.connected ? await api('/github/repos').catch(() => []) : [];
  sheet(title, `<form id="cf2" class="sheet-form">
    ${repos.length ? `<div class="repo-pick">${repos.map(x => `<button type="button" class="repo-it" data-repo="${esc(x.full_name)}" data-br="${esc(x.branch || '')}" data-size="${+x.size || 0}">${ic('branch', 'sm')}<span><b>${esc(x.full_name)}</b>${x.description ? `<small class="muted">${esc(x.description.slice(0, 80))}</small>` : ''}</span>${x.private ? '<i class="pill">private</i>' : ''}</button>`).join('')}</div><small class="muted">แตะ repo เพื่อเลือก หรือพิมพ์เองด้านล่าง</small>` : ''}
    <label>Repo</label><input name="repo" placeholder="owner/repo หรือลิงก์ GitHub" required>
    <label>Branch (เว้นว่าง = ค่าเริ่มต้น)</label><input name="branch" placeholder="main">
    ${g.connected ? `<p class="muted">เชื่อม GitHub แล้ว (${esc(g.login || '')})</p>` : `<label>GitHub token (ครั้งแรกครั้งเดียว · จำเป็นสำหรับ repo ส่วนตัว)</label><input name="token" type="password" autocomplete="off" placeholder="github_pat_...">`}
    <p class="muted" id="cmsg"></p><button class="btn blue">เลือก repo นี้</button></form>`, (d, close) => {
    d.querySelectorAll('[data-repo]').forEach(b => b.onclick = () => { close(); onPick({ repo: b.dataset.repo, branch: b.dataset.br, size: +b.dataset.size || 0 }); });
    d.querySelector('#cf2').onsubmit = async e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), msg = d.querySelector('#cmsg');
      try { if (f.token?.trim()) { msg.textContent = 'กำลังเชื่อม GitHub...'; await api('/github', { method: 'PUT', body: { token: f.token.trim() } }); } close(); onPick({ repo: f.repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, ''), branch: f.branch.trim(), size: 0 }); }
      catch (x) { msg.innerHTML = `<span class="bad">${esc(x.message)}</span>`; }
    };
  });
}
// ดึง repo มาเป็นโปรเจกต์ใหม่ แล้วเปิด (prompt = ส่งให้ AI ทำต่อทันที) · ขึ้น % ระหว่างดึงไฟล์: ประมาณจากขนาด repo (GitHub บอกเป็น KB)
// ดึงจริงเป็นคำขอเดียวจึงไม่รู้ % จริง: เดินถึง 95% ตามเวลาที่คาด แล้วเป็น 100% เมื่อเสร็จ
async function cloneRepo(rp, prompt, msgEl, files) {
  const say = t => { if (msgEl) msgEl.textContent = t; };
  let id, timer;
  try {
    say('กำลังสร้างโปรเจกต์...');
    id = (await api('/projects', { method: 'POST', body: { name: rp.repo.split('/').pop() || 'repo', empty: true } })).id;
    say('กำลังเชื่อม repo...'); await api(`/projects/${id}/github`, { method: 'POST', body: { repo: rp.repo, branch: rp.branch || '' } });
    const t0 = Date.now(), est = 3 + (rp.size || 2000) / 600; // วินาทีโดยประมาณ (~600KB/วินาที + เวลาเริ่ม)
    const tick = () => say(`กำลังดึงไฟล์จาก GitHub... ${Math.min(95, Math.round(95 * (1 - Math.exp(-(Date.now() - t0) / 1000 / est * 2))))}%`);
    tick(); timer = setInterval(tick, 300);
    await api(`/projects/${id}/github/pull`, { method: 'POST', body: {} });
    clearInterval(timer); say('กำลังดึงไฟล์จาก GitHub... 100%');
    delete sideCache.code; openProject(id, prompt, files);
  } catch (x) { clearInterval(timer); if (id) api('/projects/' + id, { method: 'DELETE' }).catch(() => {}); throw x; }
}
// Clone จาก GitHub (เมนู): เลือก repo แล้วดึงเป็นโปรเจกต์ใหม่ พร้อมแสดง %
function cloneSheet() {
  repoPicker(rp => {
    sheet('Clone from GitHub', `<div class="sheet-form"><p class="sheet-msg">${esc(rp.repo)}${rp.branch ? ' · ' + esc(rp.branch) : ''}</p><p class="muted" id="clp">เริ่ม...</p></div>`, (d, close) => {
      cloneRepo(rp, null, d.querySelector('#clp')).then(close).catch(x => { d.querySelector('#clp').innerHTML = `<span class="bad">${esc(x.message)}</span>`; });
    });
  }, 'Clone from GitHub');
}
// ออกจากตัวแก้โค้ด (ไป New project / โปรเจกต์อื่น): หยุดคำตอบที่ค้าง บันทึกไฟล์ ปิดตัวรัน
function leaveIDE() {
  IDE.gen = (IDE.gen || 0) + 1; // งานของหน้านี้ที่ยังค้าง (โหลดโปรเจกต์ ใช้การแก้ไข ตรวจผล รันเทสต์) ดูเลขนี้แล้วหยุดเอง ไม่ไปทำต่อในโปรเจกต์ที่เพิ่งเปิด
  if (!IDE.pid) return;
  if (IDE.busy) codeStop();
  const kept = (IDE.queue || []).map(q => q.text).filter(Boolean).join('\n\n');
  if (kept) { (IDE.kept ||= {})[IDE.pid] = kept; toast('ข้อความที่เข้าคิวไว้ยังไม่ได้ส่ง · เปิดโปรเจกต์นี้อีกครั้งจะรออยู่ในช่องพิมพ์'); }
  Object.assign(IDE, { busy: false, cloudJob: null, queue: [], att: null, task: null, resyncing: false, reader: null }); // คิวและรูปที่แนบไว้เป็นของโปรเจกต์นี้ (เดิมไปส่งต่อในโปรเจกต์ถัดไป)
  if (IDE.dirty.size) saveNow();
  if (IDE.node) for (const j of IDE.node.jobs.values()) j({ code: 130, stdout: '', stderr: 'ออกจากโปรเจกต์แล้ว', files: [] });
  IDE.node?.f.remove(); IDE.node = null; IDE.termBusy = false; IDE.round = 99;
  if (IDE.worker) { IDE.worker.terminate(); IDE.worker = null; }
  document.querySelector('.tmenu')?.remove(); document.querySelector('.sheet-bg')?.remove(); window.KD?.reset();
  IDE.pid = null;
}
function codeRoute() {
  const p = +qs().get('p'), s = qs().get('s');
  if (p && p === IDE.pid && $('#cmain .ide')) return s ? openSession(s) : undefined; // โปรเจกต์เดิม: สลับ session ในที่ ไม่โหลดตัวแก้โค้ดใหม่
  leaveIDE(); return codeDispatch();
}

// ---------- ตัวแก้โค้ด ----------
const edLight = () => document.documentElement.dataset.theme === 'light';
const edTheme = () => edLight() ? CM.EditorView.theme({ // ธีมขาว: ใช้สีไฮไลต์ตั้งต้นของ CodeMirror (ไม่ใส่ oneDark)
  '&': { height: '100%', backgroundColor: 'transparent' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 'var(--cfs, 12px)', lineHeight: '1.6', fontVariantLigatures: 'contextual' },
  '.cm-content': { paddingTop: '10px', paddingBottom: '40px', caretColor: '#c25b3a' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#c25b3a', borderLeftWidth: '2px' },
  '.cm-gutters': { backgroundColor: 'rgba(20,16,12,.03)', borderRight: '1px solid rgba(20,16,12,.08)', color: '#a39a8d' },
  '.cm-activeLine': { backgroundColor: 'rgba(194,91,58,.06)' }, '.cm-activeLineGutter': { backgroundColor: 'rgba(194,91,58,.1)', color: '#6a6256' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': { backgroundColor: 'rgba(194,91,58,.22)' },
  '.cm-panels': { backgroundColor: '#f2ede5', color: '#1d1a16' }, '.cm-ghost': { color: '#a39a8d', cursor: 'pointer' },
}, { dark: false }) : CM.EditorView.theme({
  '&': { height: '100%', backgroundColor: 'transparent' }, // พื้นหลังไล่เฉดอยู่ที่ .ide-editor
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 'var(--cfs, 12px)', lineHeight: '1.6', fontVariantLigatures: 'contextual' },
  '.cm-content': { paddingTop: '10px', paddingBottom: '40px', caretColor: '#7dcfff' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#7dcfff', borderLeftWidth: '2px' },
  '.cm-gutters': { backgroundColor: 'rgba(255,255,255,.025)', borderRight: '1px solid rgba(255,255,255,.06)', color: '#4f5a78' },
  '.cm-activeLine': { backgroundColor: 'rgba(125,207,255,.05)' },
  '.cm-activeLineGutter': { backgroundColor: 'rgba(125,207,255,.08)', color: '#9fb4e8' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': { backgroundColor: 'rgba(122,162,247,.28)' },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': { backgroundColor: 'rgba(122,162,247,.22)', outline: '1px solid rgba(122,162,247,.5)' },
  '.cm-panels': { backgroundColor: '#1a1f2e', color: '#e6ebff' },
  '.cm-ghost': { color: '#5f6b8c', cursor: 'pointer' },
}, { dark: true });
let wrap, ghostC; // สร้างหลังโหลด cm.js (needCM)
// เติมโค้ดอัตโนมัติ: AI เดาต่อจากเคอร์เซอร์ (Tab หรือแตะข้อความเทาเพื่อรับ)
const ghostExt = () => localStorage.getItem('ghost') === '0' || window.DEMO ? [] : CM.ghost((prefix, suffix) => api('/complete', { method: 'POST', body: { prefix, suffix, path: IDE.active } }).then(r => r.text));
function extensions(path) {
  return [
    edTheme(), CM.basicSetup, ...(edLight() ? [] : [CM.oneDark]), CM.lang(path), CM.EditorView.contentAttributes.of({ 'aria-label': 'ตัวแก้ไขโค้ด', 'aria-multiline': 'true' }), // ธีมของเราไว้ก่อน oneDark เพื่อให้ชนะ
    wrap.of(localStorage.getItem('wrap') === '0' ? [] : CM.EditorView.lineWrapping), ghostC.of(ghostExt()),
    CM.keymap.of([CM.indentWithTab, { key: 'Mod-s', preventDefault: true, run: () => { saveNow(); return true; } }]),
    CM.EditorView.updateListener.of(u => { if (u.docChanged) { markDirty(path); lintSoon(path); } if (u.selectionSet || u.docChanged) { const b = $('#selai'); if (b) b.hidden = u.state.selection.main.empty; sbPos(u.state); } }),
  ];
}
// ---------- ตรวจ error ตอนพิมพ์ (JS / JSON / HTML / CSS) · แถบใต้ตัวแก้ไข แตะเพื่อไปบรรทัดนั้น ----------
const lineAt = (s, i) => s.slice(0, Math.max(0, i)).split('\n').length;
function lintText(path, src) {
  const out = [], ext = (path.split('.').pop() || '').toLowerCase();
  if (src.length > 400e3) return out;
  if (ext === 'json') { try { JSON.parse(src); } catch (e) { const m = /position (\d+)/.exec(e.message), l = /line (\d+)/.exec(e.message); out.push({ line: l ? +l[1] : m ? lineAt(src, +m[1]) : jsonLine(src), msg: L4('JSON ไม่ถูกต้อง: ', 'Invalid JSON: ') + e.message.split(', "')[0].slice(0, 100) }); } }
  if (/^(m?js|cjs)$/.test(ext)) { // ตรวจไวยากรณ์ด้วยตัวแปลภาษาของเบราว์เซอร์ (ไม่รันโค้ด) · บรรทัด import/export ถูกเว้นไว้เพราะ Function() ไม่รับ
    const body = src.split('\n').map(l => { const x = l.trimStart(); return /^import\s+[^(]/.test(x) || /^export\s*(\{|\*)/.test(x) ? '' : l.replace(/^(\s*)export\s+(default\s+)?/, '$1'); }).join('\n');
    const bad = jsSyntaxLine(body); if (bad) out.push({ line: bad, msg: L4('JavaScript: ไวยากรณ์ไม่ถูกต้อง (syntax error)', 'JavaScript: syntax error') });
  }
  if (/^html?$/.test(ext)) { // แท็กเปิด-ปิดไม่ครบ (ข้าม void tag / script / style / comment)
    const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr|!doctype)$/i, OPT = /^(p|li|td|th|tr|option|html|head|body|tbody|thead|dt|dd)$/, stack = [];
    const clean = src.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' ')).replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2\s*>)/gi, (m, o, n, code, c) => o + code.replace(/[^\n]/g, ' ') + c); // i<count ในสคริปต์ไม่ใช่แท็ก
    const re = /<(\/)?([a-zA-Z][\w-]*)[^>]*?(\/)?>/g; let m;
    while ((m = re.exec(clean))) { const tag = m[2].toLowerCase(); if (VOID.test(tag) || m[3]) continue;
      if (!m[1]) stack.push({ tag, i: m.index }); else { const k = stack.map(x => x.tag).lastIndexOf(tag); if (k < 0) out.push({ line: lineAt(src, m.index), msg: L4(`HTML: มีแท็กปิด </${tag}> แต่ไม่มีแท็กเปิด`, `HTML: </${tag}> closes a tag that was never opened`) }); else { for (const x of stack.slice(k + 1)) if (!OPT.test(x.tag)) out.push({ line: lineAt(src, x.i), msg: L4(`HTML: <${x.tag}> ไม่มีแท็กปิด (ก่อน </${tag}>)`, `HTML: <${x.tag}> has no closing tag (before </${tag}>)`) }); stack.length = k; } } }
    for (const s of stack.filter(x => !OPT.test(x.tag)).slice(-3)) out.push({ line: lineAt(src, s.i), msg: L4(`HTML: <${s.tag}> ไม่มีแท็กปิด`, `HTML: <${s.tag}> has no closing tag`) });
  }
  if (ext === 'css') { let d = 0, i = 0; for (const ch of src.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))) { if (ch === '{') d++; else if (ch === '}') { d--; if (d < 0) { out.push({ line: lineAt(src, i), msg: L4('CSS: มี } เกิน', 'CSS: one } too many') }); d = 0; } } i++; } if (d > 0) out.push({ line: lineAt(src, src.length), msg: L4(`CSS: ขาด } อีก ${d} ตัว`, `CSS: ${d} missing }`) }); }
  return out.slice(0, 5);
}
function jsonLine(src) { // ข้อความ error ของ JSON ไม่มีตำแหน่ง: แปลทีละบรรทัดเพิ่มขึ้น หาบรรทัดแรกที่ไม่ใช่ "จบก่อนเวลา"
  const lines = src.split('\n'); if (lines.length > 3000) return 1;
  for (let n = 1; n <= lines.length; n++) { const pre = lines.slice(0, n).join('\n'); try { JSON.parse(pre); } catch (e) { const pos = /position (\d+)/.exec(e.message); if (!(/end of|Unterminated string/i.test(e.message) || (pos && +pos[1] >= pre.trimEnd().length))) return n; } }
  return lines.length;
}
// ตรวจไวยากรณ์ JS ด้วยตัวแยกคำของ CodeMirror (lezer) ไม่ใช้ new Function: หน้าเว็บบังคับ CSP ห้าม eval · คืนเลขบรรทัดแรกที่พัง หรือ 0
function jsSyntaxLine(src) {
  let parser; try { const l = CM.lang('x.js'); parser = (Array.isArray(l) ? l[0] : l).language.parser; } catch { return 0; }
  const errsOf = t => { const e = []; parser.parse(t).iterate({ enter: n => { if (n.type.isError) e.push(n.from); } }); return e; };
  const all = errsOf(src); if (!all.length) return 0;
  const lines = src.split('\n'); if (lines.length > 3000) return 1;
  for (let n = 1; n <= lines.length; n++) { // พิมพ์ถึงบรรทัด n แล้วพังก่อนท้ายข้อความ = พังที่บรรทัดนี้ (พังตรงท้าย = แค่ยังพิมพ์ไม่ครบ)
    const pre = lines.slice(0, n).join('\n'), end = pre.trimEnd().length;
    if (errsOf(pre).some(x => x < end)) return n;
  }
  let last = lines.length; while (last > 1 && !lines[last - 1].trim()) last--; // พังที่ท้ายไฟล์: ชี้บรรทัดสุดท้ายที่มีเนื้อหา
  return last;
}
let lintT = 0;
function lintSoon(path, ms = 700) {
  clearTimeout(lintT);
  lintT = setTimeout(() => {
    const bar = $('#lintbar'); if (!bar || !IDE.view || IDE.active !== path) return;
    const probs = isImg(path) ? [] : lintText(path, IDE.view.state.doc.toString());
    lintOne(path, probs); bar.hidden = !probs.length;
    bar.innerHTML = probs.map(p => `<button type="button" data-line="${p.line}">${ic('alert', 'sm')}<b>${L4('บรรทัด', 'Line')} ${p.line}</b><span data-notr>${esc(p.msg)}</span></button>`).join(''); bar.parentElement.style.setProperty('--lint-h', bar.offsetHeight + 'px');
    bar.onclick = e => { const b = e.target.closest('[data-line]'); if (!b) return; const ln = IDE.view.state.doc.line(Math.min(+b.dataset.line, IDE.view.state.doc.lines)); IDE.view.dispatch({ selection: { anchor: ln.from }, scrollIntoView: true }); IDE.view.focus(); };
  }, ms);
}
// ---------- แท็บ Problems: ปัญหาทั้งโปรเจกต์ในที่เดียว (ไวยากรณ์ทุกไฟล์ · error จากเทอร์มินัล · error ตอนรัน) แตะเพื่อไปบรรทัดนั้น ----------
IDE.lintMap = new Map(); IDE.probRun = []; IDE.probCon = [];
function lintAll() { IDE.lintMap = new Map(); let n = 0; for (const p of IDE.files.keys()) { if (isImg(p) || n++ > 400) continue; const l = lintText(p, content(p)); if (l.length) IDE.lintMap.set(p, l); } drawProblems(); }
function lintOne(path, list) { if (list.length) IDE.lintMap.set(path, list); else IDE.lintMap.delete(path); drawProblems(); }
const drawProblems = () => window.KRUN?.problems();
function gotoLine(path, line) {
  if (!has(path)) return; if (IDE.active !== path) openFile(path); if (isPhone()) setPane('code');
  if (!line || !IDE.view) return; const ln = IDE.view.state.doc.line(Math.min(Math.max(1, +line), IDE.view.state.doc.lines));
  IDE.view.dispatch({ selection: { anchor: ln.from }, scrollIntoView: true }); IDE.view.focus();
}
// ชี้ไฟล์:บรรทัด จากผลลัพธ์ของคำสั่ง (node / tsc / eslint / python / jest) เก็บเฉพาะไฟล์ที่มีในโปรเจกต์
function parseProblems(text, exists) {
  const out = [], seen = new Set(), clean = p => String(p).replace(/^(?:\/term\/p\d+|\/work|\/pyrun\/project|file:\/\/)?\/*/, '').replace(/^\.\//, '');
  const lastErr = (/^\s*([A-Z]\w*(?:Error|Exception)\b.*)$/m.exec(text.split('\n').reverse().join('\n')) || [])[1] || '';
  const add = (p, line, msg) => { p = clean(p); const k = p + ':' + line; if (!exists(p) || seen.has(k) || out.length >= 50) return; seen.add(k); out.push({ path: p, line: +line || 0, msg: (msg || lastErr || 'error').trim().slice(0, 300), src: 'term' }); };
  for (const m of text.matchAll(/File "([^"]+)", line (\d+)/g)) add(m[1], m[2], lastErr);
  for (const m of text.matchAll(/([\w./@+-]+\.[a-zA-Z]{1,6})\((\d+),\d+\):\s*(?:error|warning)\s*(?:TS\d+:\s*)?(.*)/g)) add(m[1], m[2], m[3]);
  for (const m of text.matchAll(/(?:^|[\s(])((?:\/|\.\/)?[\w./@+-]+\.[a-zA-Z]{1,6}):(\d+)(?::\d+)?\)?(?::\s*(.*))?/gm)) add(m[1], m[2], m[3] && !/^\d/.test(m[3]) ? m[3] : '');
  return out;
}
function problemsFromOutput(text) { IDE.probRun = parseProblems(String(text || ''), has); drawProblems(); }
// ---------- ค้นหาไฟล์ (Ctrl+P / ⌘P): พิมพ์บางส่วนของชื่อ · ↑↓ เลือก · Enter เปิด · "ไฟล์:12" = ไปบรรทัด 12 ----------
function fuzzy(q, p) {
  const s = p.toLowerCase(), base = s.slice(s.lastIndexOf('/') + 1); if (!q) return 1;
  if (base.startsWith(q)) return 1000 - base.length; if (base.includes(q)) return 800 - base.indexOf(q) - base.length / 10; if (s.includes(q)) return 600 - s.indexOf(q) / 10;
  let i = 0, run = 0, score = 0; for (const ch of s) { if (ch === q[i]) { i++; run++; score += run * 2; if (i === q.length) return 100 + score - s.length / 10; } else run = 0; }
  return -1;
}
function quickOpen() {
  if (!$('.ide') || $('.qopen')) return;
  const d = document.createElement('div'); d.className = 'qopen-bg';
  d.innerHTML = `<div class="qopen" role="dialog" aria-label="ค้นหาไฟล์"><input id="qoi" placeholder="พิมพ์ชื่อไฟล์ · ไฟล์:12 = ไปบรรทัด 12" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="ชื่อไฟล์"><div class="qol" id="qol" role="listbox"></div><p class="muted qoh"><kbd>↑</kbd><kbd>↓</kbd> เลือก · <kbd>Enter</kbd> เปิด · <kbd>Esc</kbd> ปิด</p></div>`;
  document.body.append(d);
  const inp = d.querySelector('#qoi'), list = d.querySelector('#qol'); let hits = [], sel = 0;
  const close = () => { d.remove(); IDE.view?.focus(); };
  const draw = () => {
    const [q0, ln] = inp.value.trim().split(':'), q = (q0 || '').toLowerCase();
    const files = [...IDE.files.keys()], rec = (IDE.recent || []).filter(has);
    hits = (q ? files.map(p => [p, fuzzy(q, p)]).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).map(x => x[0]) : [...rec, ...files.filter(p => !rec.includes(p)).sort()]).slice(0, 50);
    sel = Math.min(sel, Math.max(0, hits.length - 1)); list.dataset.line = ln || '';
    list.innerHTML = hits.length ? hits.map((p, i) => { const k = p.lastIndexOf('/'); return `<button type="button" role="option" class="qo${i === sel ? ' on' : ''}" aria-selected="${i === sel}" data-qo="${i}">${icon(p)}<b>${esc(p.slice(k + 1))}</b><span>${esc(k > 0 ? p.slice(0, k) : '')}</span>${!q && rec.includes(p) ? '<em>ล่าสุด</em>' : ''}</button>`; }).join('') : '<p class="muted" style="padding:12px 14px;margin:0">ไม่พบไฟล์</p>';
    list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  const pick = i => { const p = hits[i]; if (!p) return; const ln = +list.dataset.line || 0; close(); drawer(false); gotoLine(p, ln); };
  inp.oninput = () => { sel = 0; draw(); };
  inp.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, hits.length - 1); draw(); } else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); } else if (e.key === 'Enter') { e.preventDefault(); pick(sel); } else if (e.key === 'Escape') close(); };
  list.onclick = e => { const b = e.target.closest('[data-qo]'); if (b) pick(+b.dataset.qo); };
  d.onclick = e => { if (e.target === d) close(); };
  draw(); inp.focus();
}
function stateFor(path) {
  let s = IDE.states.get(path);
  if (!s) { s = CM.EditorState.create({ doc: isImg(path) ? '' : IDE.files.get(path) ?? '', extensions: extensions(path) }); IDE.states.set(path, s); }
  return s;
}
// รูปในโปรเจกต์ = ไฟล์ข้อความที่เนื้อหาเป็น data URL (ย่อด้วยเบราว์เซอร์ก่อนเก็บ ไม่เกิน ~420KB) · ไม่ sync ขึ้น GitHub
const IMG_RE = /\.(png|jpe?g|gif|webp|bmp|ico|avif)$/i, isImg = p => IMG_RE.test(p), isDataImg = t => typeof t === 'string' && t.startsWith('data:image/');
const content = p => IDE.over?.has(p) ? IDE.over.get(p) : isImg(p) ? IDE.files.get(p) ?? '' : (p === IDE.active ? IDE.view.state : IDE.states.get(p))?.doc.toString() ?? IDE.files.get(p) ?? '';
const readDataUrl = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('อ่านรูปไม่ได้')); r.readAsDataURL(f); });
// ย่อรูป (ด้านยาวสุด 1024px) เป็น JPEG ให้ไม่เกิน limit ตัวอักษรของ data URL · รับ data URL หรือ Blob
function shrinkImage(src, { max = 1024, limit = 420000 } = {}) {
  return new Promise((ok, no) => {
    const url = typeof src === 'string' ? src : URL.createObjectURL(src), img = new Image();
    img.onload = () => {
      if (typeof src !== 'string') URL.revokeObjectURL(url);
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      let w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k)), q = .86, out;
      const draw = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); return c; };
      let c = draw(); out = c.toDataURL('image/jpeg', q);
      while (out.length > limit && q > .45) { q -= .1; out = c.toDataURL('image/jpeg', q); }
      while (out.length > limit && w > 64) { w = Math.round(w * .75); h = Math.round(h * .75); c = draw(); out = c.toDataURL('image/jpeg', .7); }
      ok({ data: out, w, h });
    };
    img.onerror = () => no(new Error('อ่านรูปไม่ได้'));
    img.src = url;
  });
}
// ไฟล์รูปที่ผู้ใช้อัปโหลด → { path, content } (เก็บในโฟลเดอร์ images/ · เล็กพออยู่แล้วคงรูปเดิม ไม่งั้นย่อเป็น .jpg)
async function imageFile(f) {
  const d = await readDataUrl(f), base = f.name.replace(/^.*\//, '');
  if (d.length <= 420000) return { path: 'images/' + base, content: d };
  const r = await shrinkImage(d); return { path: 'images/' + base.replace(/\.\w+$/, '') + '.jpg', content: r.data };
}
const has = p => IDE.over ? IDE.over.has(p) : IDE.files.has(p);

function markDirty(path) {
  IDE.dirty.add(path); setStatus('ยังไม่บันทึก');
  clearTimeout(IDE.saveT); IDE.saveT = setTimeout(saveNow, 1200);
}
async function saveNow() {
  clearTimeout(IDE.saveT);
  const paths = [...IDE.dirty]; if (!paths.length) return;
  setStatus('กำลังบันทึก...');
  const pid = IDE.pid, items = paths.map(p => [p, content(p)]); // จับค่าไว้ก่อน: ออกจากโปรเจกต์ระหว่างบันทึก ไฟล์ที่เหลือต้องไปโปรเจกต์เดิม
  for (const [p, c] of items) {
    try { await api(`/projects/${pid}/file`, { method: 'PUT', body: { path: p, content: c } }); if (IDE.pid !== pid) continue; IDE.files.set(p, c); toDisk([{ path: p, content: c }]); if (content(p) === c) IDE.dirty.delete(p); }
    catch (x) { setStatus('บันทึกไม่ได้: ' + x.message, true); return; }
  }
  setStatus(IDE.dirty.size ? 'ยังไม่บันทึก' : 'บันทึกแล้ว ✓'); drawTabs(); syntaxCheck(); lintAll();
}
// แถบ "กำลังทำงาน" ใต้ข้อความ AI: เห็นตลอดช่วงที่ AI ยังทำงาน รวมช่วงเงียบระหว่างรอบ (คิด, ใช้เครื่องมือ, สร้างรูป, รันตรวจผล)
// ผู้ใช้จะได้ไม่เข้าใจว่าค้างแล้วกดหยุด · อัปเดตทุกครึ่งวินาทีจากสถานะที่มีอยู่แล้ว ไม่ต้องแก้ทุกจุดที่ทำงาน
const WORK = { since: 0, lastLen: -1, lastTok: 0, off: 0 };
function workTick() {
  const box = $('#cmsgs'); if (!box) return;
  let el = $('#cwork'); if (!el) { el = document.createElement('div'); el.id = 'cwork'; el.className = 'cwork'; el.hidden = true; el.setAttribute('aria-live', 'polite'); box.after(el); }
  const now = Date.now(), stepping = /(\.\.\.|…)$/.test(IDE.status || '') && !/^(ยังไม่บันทึก)/.test(IDE.status || ''), on = IDE.busy || stepping;
  if (on) WORK.off = 0; else if (!WORK.off && WORK.since) WORK.off = now;
  const show = on || (WORK.off && now - WORK.off < 1500); // ช่วงต่อระหว่างรอบสั้นๆ ไม่ให้แถบกะพริบหาย
  if (!show) { if (!el.hidden) el.hidden = true; WORK.since = 0; WORK.off = 0; return; }
  if (!WORK.since) WORK.since = now;
  const last = IDE.msgs.at(-1), len = last ? String(last.content || '').length + String(last.thinking || '').length : 0;
  if (len !== WORK.lastLen) { WORK.lastLen = len; WORK.lastTok = now; }
  const quiet = now - WORK.lastTok, sec = Math.floor((now - WORK.since) / 1000);
  const what = stepping ? IDE.status.replace(/(\.\.\.|…)$/, '') : !IDE.busy ? 'กำลังเตรียมขั้นต่อไป' : last && wkOn(last) && wkNow(last) ? wkNow(last) : last?.thinking && !last?.content ? 'AI กำลังคิด' : quiet > 2500 ? 'AI กำลังทำงานต่อ' : 'AI กำลังเขียน';
  workLine(el, what + '…', sec, $('#ceffort')?.value || 'low');
  el.classList.toggle('lit', UI1 && !stepping && !!last && (wkOn(last) ? wkSeen(box) : !!last.thinking && !last.content));
}
setInterval(workTick, 500);
function setStatus(t, bad) { IDE.status = t; const s = $('#ide-status'); if (s) { s.textContent = t; s.classList.toggle('bad', !!bad); } }

// ไฟล์ที่เปิดล่าสุด (เรียงใหม่สุดก่อน เก็บต่อโปรเจกต์ในเครื่อง) แสดงเป็นชิปบนต้นไม้ไฟล์
function drawRecent() {
  const el = $('#recent'); if (!el) return;
  const list = (IDE.recent || []).filter(has).slice(0, 5);
  el.innerHTML = (IDE.filter || '').trim() || list.length < 2 ? '' : `<span class="muted">เปิดล่าสุด</span>${list.map(p => `<button type="button" data-file="${esc(p)}" class="${p === IDE.active ? 'on' : ''}">${esc(p.split('/').pop())}</button>`).join('')}`;
  el.querySelectorAll('[data-file]').forEach(b => b.onclick = () => openFile(b.dataset.file));
}
function openFile(path) {
  if (!has(path)) return;
  IDE.recent = [path, ...(IDE.recent || []).filter(x => x !== path)].slice(0, 8);
  try { localStorage.setItem('recent:' + IDE.pid, JSON.stringify(IDE.recent)); } catch { /* ไม่มีที่เก็บ ไม่เป็นไร */ }
  if (IDE.active && IDE.view) IDE.states.set(IDE.active, IDE.view.state);
  IDE.view.setState(stateFor(path)); showImg(path); lintSoon(path, 0);
  IDE.active = path;
  if (!IDE.open.includes(path)) IDE.open.push(path);
  drawTabs(); drawTree(); drawRecent(); setPane('code'); drawer(false); sbPos(IDE.view?.state);
}
// ดูรูปในโปรเจกต์ (แทนตัวแก้ไขข้อความ)
function showImg(path) {
  const v = $('#imgview'), main = $('.ide-main'); if (!v || !main) return;
  const raw = path ? IDE.files.get(path) : '', d = isImg(path || '') ? raw : '', on = isDataImg(d), bin = !on && isDataBin(raw);
  v.hidden = !on && !bin; main.classList.toggle('isimg', on || bin);
  if (bin) { // ไฟล์ไบนารี (ฟอนต์ เสียง PDF ...): แสดงข้อมูลแทนตัวแก้ข้อความ
    v.innerHTML = `<div class="iv-box"><div class="iv-meta"><b>${esc(path)}</b><span class="muted">ไฟล์ไบนารี · ~${Math.round(raw.length / 1365)}KB</span></div><p class="muted" style="margin:0 0 10px;font-size:12.5px">แก้ในตัวแก้โค้ดไม่ได้ ใช้ในโค้ดด้วยพาธ ${esc(path)} · ส่งออก zip ได้ไฟล์จริง</p><div class="row"><a class="btn out sm" href="${esc(raw)}" download="${esc(path.split('/').pop())}">Download</a><button class="btn red sm" id="ivdel">Delete</button></div></div>`;
    $('#ivdel').onclick = async () => { if (!await confirmSheet(`ลบ ${path} ?`, { title: 'ยืนยันการลบ', ok: 'Delete', danger: true })) return; try { await delFile(path); dropFile(path); refresh(); } catch (x) { setStatus(x.message, true); } };
    return;
  }
  if (!on) return;
  v.innerHTML = `<div class="iv-box"><img alt="${esc(path)}" src="${esc(d)}"><div class="iv-meta"><b>${esc(path)}</b><span class="muted" id="ivsz">~${Math.round(d.length / 1365)}KB</span></div>
    <p class="muted" style="margin:0 0 10px;font-size:12.5px">ใช้ในโค้ดด้วย &lt;img src="${esc(path)}"&gt; หรือ url(${esc(path)})</p><div class="row"><button class="btn out sm" id="ivcp">Copy path</button><button class="btn red sm" id="ivdel">Delete</button></div></div>`;
  const im = v.querySelector('img'); im.onload = () => { const z = $('#ivsz'); if (z) z.textContent = `${im.naturalWidth}×${im.naturalHeight}px · ~${Math.round(d.length / 1365)}KB`; };
  $('#ivcp').onclick = e => copy(path, e.target);
  $('#ivdel').onclick = async () => {
    if (!await confirmSheet(`ลบ ${path} ?`, { title: 'ยืนยันการลบ', ok: 'Delete', danger: true })) return;
    try { await delFile(path); dropFile(path); refresh(); } catch (x) { setStatus(x.message, true); }
  };
}
function closeTab(path) {
  IDE.open = IDE.open.filter(p => p !== path);
  if (IDE.active === path) { if (IDE.view) IDE.states.set(path, IDE.view.state); const n = IDE.open.at(-1) || [...IDE.files.keys()][0]; IDE.active = null; if (n) openFile(n); else { IDE.view.setState(CM.EditorState.create({ doc: '' })); showImg(null); } }
  drawTabs();
}
function drawTabs() {
  const t = $('#tabs'); if (!t) return;
  t.innerHTML = IDE.open.map(p => `<div class="tab ${p === IDE.active ? 'on' : ''}" data-open="${esc(p)}">${icon(p)}<span>${IDE.dirty.has(p) ? '● ' : ''}${esc(p.split('/').pop())}</span><button data-close="${esc(p)}" aria-label="ปิด">${ic('x')}</button></div>`).join('');
  t.querySelectorAll('[data-open]').forEach(x => x.onclick = e => { if (!e.target.dataset.close) openFile(x.dataset.open); });
  t.querySelectorAll('[data-close]').forEach(x => x.onclick = () => closeTab(x.dataset.close));
  t.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// ---------- ต้นไม้ไฟล์ ----------
function drawTree() {
  const root = {}, touched = aiTouched();
  for (const b of document.querySelectorAll('.ide-act [data-act="files"], .ide-nav [data-pane-btn="files"]')) { if (touched.size) b.dataset.n = touched.size; else delete b.dataset.n; }
  const q = (IDE.filter || '').trim().toLowerCase();
  for (const p of [...IDE.files.keys()].sort().filter(x => !q || x.toLowerCase().includes(q))) { let n = root; const parts = p.split('/'); parts.forEach((x, i) => { if (i === parts.length - 1) (n.__f ||= []).push(p); else n = n[x] ||= {}; }); }
  const row = (depth, inner) => `<div class="trow" style="--d:${depth};padding-left:${6 + depth * 14}px">${inner}</div>`; // --d = ระดับโฟลเดอร์ ใช้วาดเส้นโครงต้นไม้
  const walk = (n, prefix, depth) => Object.keys(n).filter(k => k !== '__f').sort().map(d => {
    const full = prefix + d + '/', closed = !q && IDE.closed.has(full);
    return row(depth, `<button class="tname" data-fold="${esc(full)}">${ic(closed ? 'right' : 'down', 'sm')}${ic('folder')} ${esc(d)}</button><button class="tmore" data-dmenu="${esc(full)}" aria-label="ตัวเลือกโฟลเดอร์">${ic('more')}</button>`)
      + (closed ? '' : walk(n[d], full, depth + 1));
  }).join('') + (n.__f || []).map(p => row(depth, `<button class="tname ${p === IDE.active ? 'on' : ''}" data-file="${esc(p)}">${icon(p)} ${esc(p.split('/').pop())}${touched.has(p) ? `<i class="tb ${touched.get(p)}" title="${touched.get(p) === 'A' ? 'AI สร้างไฟล์นี้' : 'AI แก้ไฟล์นี้'}">${touched.get(p)}</i>` : ''}</button><button class="tmore" data-fmenu="${esc(p)}" aria-label="ตัวเลือกไฟล์">${ic('more')}</button>`)).join('');
  $('#tree').innerHTML = walk(root, '', 0) || `<p class="muted" style="padding:12px">${q ? 'ไม่พบไฟล์ที่ตรงกับคำค้น' : 'ยังไม่มีไฟล์'}</p>`;
  $('#tree').querySelectorAll('[data-file]').forEach(b => b.onclick = () => openFile(b.dataset.file));
  $('#tree').querySelectorAll('[data-fold]').forEach(b => b.onclick = () => { const f = b.dataset.fold; IDE.closed.has(f) ? IDE.closed.delete(f) : IDE.closed.add(f); drawTree(); });
  $('#tree').querySelectorAll('[data-fmenu]').forEach(b => b.onclick = () => menu(b, b.dataset.fmenu, false));
  $('#tree').querySelectorAll('[data-dmenu]').forEach(b => b.onclick = () => menu(b, b.dataset.dmenu, true));
}
if (typeof fileIcon !== 'function') loadJs('/fileicons.js').then(() => { if ($('.ide')) { drawTree(); drawTabs(); } }).catch(() => {}); // โลโก้ภาษา: โหลดไม่ได้ = ใช้ไอคอนเส้นเดิม
const icon = p => { const fi = typeof fileIcon === 'function' && fileIcon(p); if (fi) return fi; const e = p.split('.').pop().toLowerCase(), k = { html: 'web', htm: 'web', css: 'palette', js: 'filecode', mjs: 'filecode', ts: 'filecode', tsx: 'filecode', jsx: 'filecode', py: 'py', json: 'braces2', md: 'filetext', png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', bmp: 'image', ico: 'image', avif: 'image' }[e] || 'file'; return ic(k, 'f-' + e.replace(/[^a-z0-9]/g, '')); };
function menu(btn, path, folder) {
  const open = document.querySelector('.tmenu'), same = open && open.previousElementSibling === btn.closest('.trow');
  open?.remove(); if (same) return; // กดซ้ำที่ปุ่มเดิม = ปิดเมนู
  const m = document.createElement('div'); m.className = 'tmenu';
  m.innerHTML = folder ? '<button data-a="new">+ ไฟล์ในโฟลเดอร์นี้</button><button data-a="nfold">+ โฟลเดอร์ย่อย</button><button data-a="ren">Rename folder</button><button data-a="del" class="bad">Delete folder</button>'
    : `<button data-a="ren">Rename / Move</button><button data-a="dup">Duplicate</button><button data-a="del" class="bad">Delete</button>`;
  btn.closest('.trow').after(m);
  m.onclick = async e => {
    const a = e.target.dataset.a; if (!a) return; m.remove();
    try {
      if (a === 'new') return newFile(path);
      if (a === 'nfold') return newFolder(path);
      if (a === 'dup') { const to = await promptSheet('ชื่อไฟล์สำเนา', path.replace(/(\.\w+)?$/, '-copy$1'), { title: 'ทำสำเนาไฟล์', ok: 'Create' }); if (to) await writeFiles([{ path: to, content: content(path) }]); return; }
      if (a === 'del') {
        if (!await confirmSheet(`ลบ ${path} ?`, { title: 'ยืนยันการลบ', ok: 'Delete', danger: true })) return;
        await saveNow();
        await delFile(path);
        for (const p of [...IDE.files.keys()]) if (folder ? p.startsWith(path) : p === path) dropFile(p);
        return refresh();
      }
      if (a === 'ren') {
        const to = await promptSheet(folder ? 'ชื่อโฟลเดอร์ใหม่ (พาธเต็ม)' : 'ชื่อไฟล์ใหม่ (ใส่ / เพื่อย้ายเข้าโฟลเดอร์)', folder ? path.slice(0, -1) : path, { title: 'เปลี่ยนชื่อ / ย้าย' });
        if (!to || to === path) return;
        await saveNow();
        await api(`/projects/${IDE.pid}/rename`, { method: 'POST', body: { from: path, to: folder ? to.replace(/\/?$/, '/') : to.endsWith('/') ? to + path.split('/').pop() : to } });
        if (IDE.local) await DESK.rename(lkey(), path, folder ? to.replace(/\/$/, '') : to).catch(x => setStatus('ย้ายไฟล์ในเครื่องไม่ได้: ' + x.message, true));
        return reload(folder ? null : to);
      }
    } catch (x) { setStatus(x.message, true); }
  };
}
function dropFile(p) { IDE.files.delete(p); IDE.states.delete(p); IDE.dirty.delete(p); if (IDE.open.includes(p)) closeTab(p); }
async function newFile(dir = '') {
  const p = await promptSheet('ระบุพาธและชื่อไฟล์ (เช่น src/app.js)', dir, { title: 'สร้างไฟล์ใหม่', ok: 'Create' }); if (!p || p.endsWith('/')) return;
  return createFile(p);
}
async function createFile(p) {
  if (has(p)) return openFile(p);
  try { await writeFiles([{ path: p, content: '' }]); openFile(p); } catch (x) { setStatus(x.message, true); }
}
// โฟลเดอร์ในโปรเจกต์ = พาธของไฟล์ จึงสร้างโฟลเดอร์ว่างด้วยไฟล์ .gitkeep (git เก็บโฟลเดอร์ว่างไม่ได้ ใช้วิธีเดียวกัน)
async function newFolder(parent = '') {
  const n = await promptSheet('ชื่อโฟลเดอร์ (เช่น src หรือ src/utils)', parent, { title: 'สร้างโฟลเดอร์ใหม่', ok: 'Create' }); if (!n) return;
  return createFolder(n);
}
async function createFolder(n) {
  const dir = n.trim().replace(/^\/+|\/+$/g, '');
  if (!dir || /\.\.|\/\/|[\\<>:"|?*\x00-\x1f]/.test(dir)) return setStatus('ชื่อโฟลเดอร์ไม่ถูกต้อง', true);
  if ([...IDE.files.keys()].some(p => p.startsWith(dir + '/'))) { IDE.closed.delete(dir + '/'); return drawTree(); }
  try { await writeFiles([{ path: dir + '/.gitkeep', content: '' }]); IDE.closed.delete(dir + '/'); drawTree(); } catch (x) { setStatus(x.message, true); }
}
// แผ่น "New" (มือถือ): พิมพ์ชื่อแล้วสร้างได้เลย · เลือกโฟลเดอร์ปลายทาง · แตะชนิดไฟล์เพื่อเติมนามสกุล · อัปโหลด / zip อยู่แถวล่าง
const NEW_EXT = ['html', 'css', 'js', 'ts', 'tsx', 'py', 'json', 'md'];
function addSheet() {
  const dirs = [...new Set([...IDE.files.keys()].flatMap(p => { const a = p.split('/').slice(0, -1); return a.map((_, i) => a.slice(0, i + 1).join('/')); }))].sort();
  sheet('New', `<div class="seg nw-kind" role="group" aria-label="ชนิด"><button type="button" data-k="file" class="on">${ic('file', 'sm')} File</button><button type="button" data-k="dir">${ic('folder', 'sm')} Folder</button></div>
    <form class="nw-in" id="nwf"><span class="nw-ico" id="nwico">${ic('file')}</span><input id="nwn" placeholder="ชื่อไฟล์ เช่น app.js" aria-label="ชื่อ" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><button class="btn blue sm" id="nwgo" disabled>Create</button></form>
    <div class="nw-row" id="nwext" role="group" aria-label="ชนิดไฟล์">${NEW_EXT.map(e => `<button type="button" data-e="${e}">${icon('x.' + e)} .${e}</button>`).join('')}</div>
    <small class="muted nw-l">สร้างไว้ใน</small><div class="nw-row" id="nwdir" role="group" aria-label="โฟลเดอร์ปลายทาง">${['', ...dirs].map((d, i) => `<button type="button" data-d="${esc(d)}" class="${i ? '' : 'on'}">${ic('folder', 'sm')} ${d ? esc(d) : 'โปรเจกต์ (บนสุด)'}</button>`).join('')}</div>
    <div class="nw-more"><button type="button" data-go="#upl">${ic('up')}<b>Upload</b><small>ไฟล์จากเครื่อง</small></button><button type="button" data-go="#zin">${ic('inbox')}<b>Import zip</b><small>แตกไฟล์ zip</small></button><button type="button" data-go="#zout">${ic('download')}<b>Export zip</b><small>โหลดเป็น zip</small></button></div>`, (d, close) => {
    const inp = d.querySelector('#nwn'); let kind = 'file', dir = '';
    const sync = () => { const v = inp.value.trim(); d.querySelector('#nwgo').disabled = !v; d.querySelector('#nwico').innerHTML = kind === 'dir' ? ic('folder') : icon(v || 'x'); d.querySelectorAll('[data-e]').forEach(b => b.classList.toggle('on', v.toLowerCase().endsWith('.' + b.dataset.e))); };
    d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { kind = b.dataset.k; d.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); d.querySelector('#nwext').hidden = kind === 'dir'; inp.placeholder = kind === 'dir' ? 'ชื่อโฟลเดอร์ เช่น components' : 'ชื่อไฟล์ เช่น app.js'; sync(); inp.focus(); });
    d.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { const base = inp.value.trim().replace(/\.[^./]*$/, '') || (b.dataset.e === 'html' ? 'index' : 'new'); inp.value = base + '.' + b.dataset.e; sync(); inp.focus(); inp.setSelectionRange(0, base.length); });
    d.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { dir = b.dataset.d; d.querySelectorAll('[data-d]').forEach(x => x.classList.toggle('on', x === b)); });
    d.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { close(); $(b.dataset.go)?.click(); });
    inp.oninput = sync;
    d.querySelector('#nwf').onsubmit = e => { e.preventDefault(); const v = inp.value.trim().replace(/^\/+/, ''); if (!v) return; const p = (dir ? dir + '/' : '') + v; close(); if (kind === 'dir') createFolder(p); else if (!p.endsWith('/')) createFile(p); };
    setTimeout(() => inp.focus(), 60);
  });
}
async function writeFiles(files, fromDisk, pid = IDE.pid) { // นำเข้าหลายไฟล์ แล้วอัปเดตหน้าจอ
  await api(`/projects/${pid}/import`, { method: 'POST', body: { files } });
  if (IDE.pid !== pid) return; // สลับโปรเจกต์ระหว่างบันทึก: ไฟล์ลงโปรเจกต์เดิมแล้ว ไม่แตะหน้าจอของโปรเจกต์ที่เปิดอยู่
  if (!fromDisk) toDisk(files);
  showFiles(files); setStatus('บันทึกแล้ว ✓');
}
/** ใส่เนื้อหาใหม่ของไฟล์ในตัวแก้โค้ด (บันทึกบนเซิร์ฟเวอร์แล้ว): แทนที่เฉพาะช่วงที่ต่าง เคอร์เซอร์และตำแหน่งเลื่อนของผู้ใช้จึงอยู่ที่เดิม */
function showFiles(files) {
  const diff = (doc, text) => { const a = doc.toString(), b = text.replace(/\r\n?/g, '\n'), n = Math.min(a.length, b.length); let s = 0, e = 0; while (s < n && a[s] === b[s]) s++; while (e < n - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++; return { from: s, to: a.length - e, insert: b.slice(s, b.length - e) }; };
  for (const f of files) {
    IDE.files.set(f.path, f.content);
    const s = IDE.states.get(f.path);
    if (f.path === IDE.active) IDE.view.dispatch({ changes: diff(IDE.view.state.doc, f.content) });
    else if (s) IDE.states.set(f.path, s.update({ changes: diff(s.doc, f.content) }).state);
    IDE.dirty.delete(f.path);
  }
  refresh(); lintAll();
}
async function reload(openPath) {
  const d = await api('/projects/' + IDE.pid), before = [...IDE.files.keys()];
  IDE.files = new Map(d.files.map(f => [f.path, f.content])); IDE.states.clear(); IDE.dirty.clear();
  if (IDE.local) { toDisk(d.files); for (const p of before) if (!has(p)) mirror(() => DESK.remove(lkey(), p)); } // ย้อนเวอร์ชัน / git pull / ย้ายไฟล์: ให้โฟลเดอร์ในเครื่องตรงกับโปรเจกต์
  IDE.open = IDE.open.filter(has);
  const a = openPath && has(openPath) ? openPath : has(IDE.active) ? IDE.active : IDE.open[0] || [...IDE.files.keys()][0];
  IDE.active = null; if (a) openFile(a); refresh();
}
function refresh() { drawTree(); drawTabs(); }

// ---------- อัปโหลด / zip ----------
async function uploadFiles(list) {
  const out = [], skip = [];
  for (const f of list) try { if (/^image\/(?!svg)/.test(f.type) || IMG_RE.test(f.name)) { out.push(await imageFile(f)); continue; } const r = await fileEntry(f.name, new Uint8Array(await f.arrayBuffer())); r.file ? out.push(r.file) : skip.push([f.name, r.why]); } catch (x) { skip.push([f.name, x.message]); }
  importReport('อัปโหลดไฟล์', out.length ? await writeChunks(out, skip) : 0, skip);
}
// ไฟล์ไบนารีอื่นที่ไม่ใช่รูป (ฟอนต์ เสียง วิดีโอ PDF ...) เก็บเป็น data URL ถ้าไม่ใหญ่เกิน ไม่ให้หายตอนนำเข้า · ส่งออก zip เป็นไฟล์จริงเหมือนเดิม
const BIN_MIME = { glb: 'model/gltf-binary', hdr: 'application/octet-stream', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', eot: 'application/vnd.ms-fontobject', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', pdf: 'application/pdf', wasm: 'application/wasm', zip: 'application/zip' };
const BIN_RE = /\.(glb|hdr|woff2?|ttf|otf|eot|mp3|wav|ogg|m4a|mp4|webm|mov|pdf|wasm|zip|gz|tgz|rar|7z|jar|class|exe|dll|so|dylib|bin|dat|db|sqlite3?|psd|ai|sketch|fig|xlsx?|docx?|pptx?|keystore|jks|p12|pfx)$/i;
const BIN_MAX = 370e3; // base64 แล้วยังไม่เกิน 500KB ต่อไฟล์
const isDataBin = t => typeof t === 'string' && /^data:[\w.+/-]*;base64,/.test(t);
const b64u8 = u => { let x = ''; for (let i = 0; i < u.length; i += 0x8000) x += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(x); };
const looksBinary = u => { const n = Math.min(u.length, 8000); for (let i = 0; i < n; i++) if (u[i] === 0) return true; return false; };
// แปลงไฟล์หนึ่งไฟล์ (bytes) เป็นรายการที่เก็บในโปรเจกต์ได้ · คืน { file } หรือ { why }
async function fileEntry(path, u) {
  if (IMG_RE.test(path)) {
    const ext = path.split('.').pop().toLowerCase(), mime = { jpg: 'jpeg', jpeg: 'jpeg', ico: 'x-icon' }[ext] || ext;
    let d = `data:image/${mime};base64,` + b64u8(u);
    if (d.length > 420000) try { d = (await shrinkImage(d)).data; } catch { return { why: 'รูปเปิดไม่ได้' }; }
    return d.length > PF_MAX ? { why: 'รูปใหญ่เกิน ย่อแล้วยังเกิน 500KB' } : { file: { path, content: d } };
  }
  if (BIN_RE.test(path) || looksBinary(u)) {
    if (u.length > BIN_MAX && /\.glb$/i.test(path)) return glbEntry(path, u);
    if (u.length > BIN_MAX) return { why: 'ไฟล์ไบนารีใหญ่เกิน 370KB' };
    return { file: { path, content: `data:${BIN_MIME[path.split('.').pop().toLowerCase()] || 'application/octet-stream'};base64,` + b64u8(u) } };
  }
  const t = new TextDecoder('utf-8').decode(u).replace(/^﻿/, '');
  return t.length > PF_MAX ? { why: 'ไฟล์ข้อความใหญ่เกิน 500KB' } : { file: { path, content: t } };
}
// โมเดล .glb ที่ใหญ่เกิน: ย่อในเครื่องผู้ใช้ด้วยตัวเดียวกับเครื่องมือ shrink_model (/glb.js) จนลงช่อง · ไม่ย้ายหรือปรับขนาดโมเดล
const kbOf = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB', GLB_IN = 60e6; let shrunk = [];
let clipPick = null; // ท่าที่เลือกไว้ ใช้ต่อกับโมเดลอื่นในชุดนำเข้าเดียวกัน
const pickClips = (path, list, fits) => new Promise(done => {
  const on = new Set(); for (const re of [/idle|stand/i, /walk/i, /run/i, /jump/i, /attack|slash|shoot/i, /death|die/i]) { const c = list.filter(x => re.test(x)).sort((a, b) => a.length - b.length)[0]; if (c && on.size < fits) on.add(c); } if (!on.size) on.add(list[0]);
  const count = () => L4(`เก็บ ${on.size} ท่าแล้วนำเข้า`, `Keep ${on.size} and add the model`), show = [...on, ...list.filter(c => !on.has(c))]; let left = null; const end = v => { clearInterval(left); done(v); };
  sheet(L4('เลือกท่าเคลื่อนไหวที่จะเก็บ', 'Choose the animations to keep'), `<div class="sheet-form"><p class="sheet-msg"><b>${esc(path.split('/').pop())}</b> ${L4(`มี ${list.length} ท่า ทำให้ไฟล์ใหญ่เกิน 370KB เก็บได้ราว ${fits} ท่า`, `has ${list.length} animations, which makes the file over 370 KB. About ${fits} fit.`)}</p><div class="clip-l" role="group" aria-label="${L4('ท่าเคลื่อนไหว', 'Animations')}" data-notr>${show.map((c, i) => `<button type="button" data-c="${i}" aria-pressed="${on.has(c)}">${esc(c)}</button>`).join('')}</div><div class="acts"><button type="button" class="btn blue" id="clipgo">${count()}</button></div></div>`, (d, close) => {
    d.querySelector('.clip-l').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = show[+b.dataset.c]; on.has(c) ? on.delete(c) : on.add(c); b.setAttribute('aria-pressed', on.has(c)); const g = d.querySelector('#clipgo'); g.textContent = count(); g.disabled = !on.size; };
    d.querySelector('#clipgo').onclick = () => { end([...on]); close(); }; left = setInterval(() => { if (!d.isConnected) end(null); }, 250);
  });
});
async function glbEntry(path, u) {
  if (u.length > GLB_IN) return { why: L4('โมเดลใหญ่เกิน 60MB', 'The model is over 60 MB') };
  setStatus(L4(`กำลังย่อ ${path.split('/').pop()} (${kbOf(u.length)})...`, `Making ${path.split('/').pop()} smaller (${kbOf(u.length)})...`)); await new Promise(r => setTimeout(r, 30));
  try { if (!window.KGLB) await loadJs('/glb.js'); } catch { return { why: L4('โมเดลใหญ่เกิน 370KB และโหลดตัวย่อไม่ได้ ลองใหม่อีกครั้ง', 'The model is over 370 KB and the part that makes it smaller did not load. Try again.') }; }
  try {
    const G = KGLB.glbKit(), D = await G.pack(G.read(u), async () => { throw Error('missing'); }), was = G.facts(D), web = G.web(), go = clips => G.fit({ tex: 1024, tris: was.tris > 50000 ? 50000 : 0, clips }, BIN_MAX, o => G.shrink(D, o, web)), n = was.clips.length; let bare = 0;
    if (n > 1) { const { animations, ...json } = D.json; const b = await G.shrink({ json, bin: D.bin }, { tex: 1024, tris: 0 }, web); bare = G.write(b.json, b.bin).length; }
    let { r, out, tight } = await go([]); if (tight && n > 1 && out.length > bare * 1.6) { // ที่ใหญ่คือท่าเคลื่อนไหว: ให้คนเลือกท่าที่จะเก็บ
      const each = Math.max(1, (out.length - Math.min(bare, out.length * .9)) / n), fits = Math.max(1, Math.min(n - 1, Math.floor((BIN_MAX - Math.min(bare, BIN_MAX * .5)) / each))), had = (clipPick || []).filter(c => was.clips.includes(c)), keep = had.length ? had : await pickClips(path, was.clips, fits); if (!keep?.length) return { why: L4(`โมเดลมี ${n} ท่าเคลื่อนไหวจึงใหญ่เกิน 370KB และยังไม่ได้เลือกท่าที่จะเก็บ`, `The model has ${n} animations, which makes it over 370 KB, and none were chosen to keep`) };
      clipPick = keep; ({ r, out, tight } = await go(keep)); if (tight) return { why: L4(`เก็บ ${keep.length} ท่าแล้วยังใหญ่ ${kbOf(out.length)} (เก็บได้ไม่เกิน 370KB) ลองเลือกท่าให้น้อยลง`, `Still ${kbOf(out.length)} with ${keep.length} animations (370 KB at most). Choose fewer.`) };
    }
    if (tight || out.length > BIN_MAX) return { why: L4(`โมเดลย่อแล้วยังใหญ่ ${kbOf(out.length)} (เก็บได้ไม่เกิน 370KB) ใช้โมเดลที่เรียบกว่านี้ หรือให้ AI โหลดจากลิงก์`, `Still ${kbOf(out.length)} after making it smaller (370 KB at most). Use a simpler model, or let the AI load it from a link.`) };
    shrunk.push([path, u.length, out.length]); return { file: { path, content: `data:${BIN_MIME.glb};base64,` + b64u8(out) } };
  } catch (e) { console.warn('glb', path, e); return { why: L4('เปิดโมเดลไม่ได้ ไฟล์อาจเสียหรือไม่ครบ', 'The model cannot be opened. The file may be damaged or cut off.') }; }
}
const PF_MAX = 500e3, PF_COUNT = 1000, PF_BYTES = 20e6;
// ส่งขึ้นเซิร์ฟเวอร์ทีละชุด (กันคำขอใหญ่เกิน) · ชุดที่ไม่ผ่านไม่ทำให้ชุดอื่นหาย
async function writeChunks(files, skip) {
  let done = 0, chunk = [], size = 0;
  const flush = async () => {
    if (!chunk.length) return; const c = chunk; chunk = []; size = 0;
    try { await writeFiles(c); done += c.length; } catch (x) { for (const f of c) skip.push([f.path, x.message]); }
    setStatus(`กำลังนำเข้า ${done}/${files.length} ไฟล์...`);
  };
  for (const f of files) { if (chunk.length >= 60 || size + f.content.length > 2.5e6) await flush(); chunk.push(f); size += f.content.length; }
  await flush(); return done;
}
// สรุปหลังนำเข้า: บอกทุกไฟล์ที่ไม่ได้เข้า พร้อมเหตุผล (เดิมขึ้นแค่แถบสถานะแป๊บเดียว ผู้ใช้เลยคิดว่าไฟล์หาย)
function importReport(title, done, skip) {
  setStatus(`นำเข้า ${done} ไฟล์` + (skip.length ? ` · ไม่ได้นำเข้า ${skip.length}` : ''), skip.length > 0 && !done);
  const small = shrunk.filter(x => !skip.some(k => k[0] === x[0])), note = small.length ? ((n, a, b) => ' · ' + L4(`ย่อโมเดล ${small.length > 1 ? small.length + ' ไฟล์' : n} จาก ${a} เหลือ ${b}`, `${small.length > 1 ? small.length + ' models' : n} made smaller, ${a} to ${b}`))(small[0][0].split('/').pop(), kbOf(small.reduce((a, x) => a + x[1], 0)), kbOf(small.reduce((a, x) => a + x[2], 0))) : ''; shrunk = []; clipPick = null;
  if (!skip.length) return toast(`นำเข้า ${done} ไฟล์แล้ว${note}`, 'ok');
  const by = new Map(); for (const [p, why] of skip) (by.get(why) || by.set(why, []).get(why)).push(p);
  sheet(title, `<div class="sheet-form"><p class="sheet-msg">นำเข้าแล้ว <b>${done}</b> ไฟล์ · ไม่ได้นำเข้า <b>${skip.length}</b> ไฟล์${esc(note)}</p>
    ${[...by].map(([why, ps]) => `<details class="imp-skip"${by.size === 1 ? ' open' : ''}><summary><b>${esc(why)}</b> <span class="muted">${ps.length} ไฟล์</span></summary><ul>${ps.slice(0, 80).map(x => `<li>${esc(x)}</li>`).join('')}${ps.length > 80 ? `<li class="muted">และอีก ${ps.length - 80} ไฟล์</li>` : ''}</ul></details>`).join('')}
    <p class="muted" style="font-size:12.5px;margin:0">node_modules / ไฟล์ build ติดตั้งหรือสร้างใหม่ได้ด้วย npm install / npm run build ในเทอร์มินัล</p></div>`);
}
async function importZip(file) {
  setStatus('กำลังแตก zip...');
  await lib('jszip');
  let z; try { z = await JSZip.loadAsync(file); } catch { return setStatus('เปิด zip ไม่ได้ (ไฟล์เสียหรือไม่ใช่ zip)', true); }
  const skip = [], ALWAYS = /(^|\/)(__MACOSX|\.git|node_modules|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)/;
  const norm = n => n.replace(/\\/g, '/').replace(/^(\.?\/)+/, '').split('/').map(seg => seg.replace(/[<>:"|?*\x00-\x1f]/g, '_').trim()).filter(Boolean).join('/'); // zip จาก Windows ใช้ \ · ตัดอักษรที่ใช้ในชื่อไฟล์ไม่ได้
  let entries = Object.values(z.files).filter(e => !e.dir).map(e => ({ e, name: norm(e.name) })).filter(x => x.name);
  let junk = 0; entries = entries.filter(x => ALWAYS.test(x.name) ? (junk++, false) : true);
  const roots = new Set(entries.map(x => x.name.split('/')[0]));
  if (roots.size === 1 && entries.every(x => x.name.includes('/'))) for (const x of entries) x.name = x.name.split('/').slice(1).join('/'); // zip ที่มีโฟลเดอร์ครอบชั้นเดียว
  const isNode = entries.some(x => /(^|\/)package\.json$/.test(x.name)), BUILT = /(^|\/)(dist|build|\.next|\.nuxt|\.output|\.svelte-kit|coverage|\.cache|\.parcel-cache|\.turbo)\//;
  const out = [], have = new Map([...IDE.files].map(([k, v]) => [k, v.length]));
  for (const { e, name } of entries) {
    if (isNode && BUILT.test(name)) { skip.push([name, 'ไฟล์ที่ build แล้ว (สร้างใหม่ได้)']); continue; } // โปรเจกต์ Node: dist/build เป็นผลลัพธ์ ไม่ใช่โค้ดต้นฉบับ
    if (name.length > 200) { skip.push([name, 'ชื่อไฟล์/พาธยาวเกิน 200 ตัวอักษร']); continue; }
    const r = await fileEntry(name, await e.async('uint8array'));
    if (!r.file) { skip.push([name, r.why]); continue; }
    const next = new Map(have); next.set(name, r.file.content.length);
    if (next.size > PF_COUNT || [...next.values()].reduce((a, b) => a + b, 0) > PF_BYTES) { skip.push([name, 'เกินขีดจำกัดโปรเจกต์ (1,000 ไฟล์ / 20MB)']); continue; }
    have.set(name, r.file.content.length); out.push(r.file);
  }
  if (junk) skip.push([`${junk} ไฟล์ใน node_modules / .git / __MACOSX`, 'ไฟล์ระบบ / แพ็กเกจ (ไม่ต้องนำเข้า)']);
  if (!out.length) return importReport('นำเข้า zip', 0, skip.length ? skip : [['(zip ว่าง)', 'ไม่พบไฟล์']]);
  importReport('นำเข้า zip', await writeChunks(out, skip), skip);
}
async function exportZip() {
  await saveNow(); await lib('jszip');
  const z = new JSZip(); for (const p of IDE.files.keys()) isDataBin(content(p)) && (isImg(p) || BIN_RE.test(p) || !/\.(txt|md|html?|css|js|json|svg)$/i.test(p)) ? z.file(p, content(p).split(',')[1], { base64: true }) : z.file(p, content(p));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await z.generateAsync({ type: 'blob' })); a.download = IDE.name.replace(/[^\wก-๙-]+/g, '_') + '.zip';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- รันโค้ด ----------
// หน้าตัวอย่างรันใน iframe แบบ sandbox (ไม่มี allow-same-origin) จึงเรียก localStorage, sessionStorage หรือ document.cookie แล้วเกิด SecurityError ทำให้สคริปต์ของเกมล้มตั้งแต่ต้นและปุ่มไม่ทำงาน · ใส่ตัวแทน: ไปหน้าอื่นของงานหรือโหลดหน้าใหม่แล้วของยังอยู่ (ฝากไว้ใน window.name ของกรอบทันทีที่เขียน เว้นช่วง 20 เท่าของเวลาที่ใช้ฝาก: เบราว์เซอร์อาจเปลี่ยนโปรเซสตอนย้ายหน้า รอถึง pagehide ไม่ทัน) กดรันใหม่ = เริ่มว่าง (preview.html ล้างให้)
const STORAGE_SHIM = storeShim(true);
// ฉาก 3D: ภาพใน canvas ถูกล้างทันทีที่ขึ้นจอ ถ่ายทีหลังได้ภาพว่าง AI จึงไล่แก้ฉากที่ไม่ได้พัง · KEEP_GL ให้ WebGL เก็บภาพไว้ (ใส่เฉพาะรอบที่รันเพื่อจับภาพ เพราะเครื่องช้าลงนิดหน่อย) · ส่วน CAPTURE อ่าน canvas ในเฟรมเดียวกับที่หน้าเพิ่งวาดเสร็จ (rAF ของเราต่อคิวหลังของหน้า) เผื่อฉากที่ไม่ใช่ WebGL
const KEEP_GL = `<script>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){return g.call(this,t,/webgl/.test(t)?{...o,preserveDrawingBuffer:true}:o)}}<\/script>`;
/** รันในหน้าตัวอย่าง: ฝังเฉพาะชิ้นฟอนต์ของ Google Fonts ที่หน้าใช้จริงลงในภาพที่จับ ไม่งั้นภาพออกมาเป็นฟอนต์เครื่อง (AI เห็นผิดจากของจริง) */
const capFonts = async () => {
  if (window.kFonts != null) return window.kFonts; const norm = u => String(u || '').replace(/\s/g, '').toUpperCase().replace(/(\+|-)0+(?=[0-9A-F])/g, '$1'), name = n => String(n).replace(/['"]/g, '').trim();
  const live = [...document.fonts].filter(f => f.status === 'loaded'), css = [...document.querySelectorAll('link[rel~=stylesheet]')].map(l => l.href), out = []; let size = 0;
  for (const t of document.querySelectorAll('style')) for (const m of t.textContent.matchAll(/@import\s+(?:url\()?\s*["']?([^"')\s;]+)/g)) css.push(m[1]);
  if (!live.length) return ''; for (const h of new Set(css.filter(u => /^https:\/\/fonts\.googleapis\.com\//.test(u)))) for (const b of (await (await fetch(h)).text()).match(/@font-face\s*{[^}]*}/g) || []) {
    const get = k => (new RegExp(k + '\\s*:\\s*([^;}]+)').exec(b) || [])[1] || '', u = (/url\(([^)]+)\)/.exec(b) || [])[1]?.replace(/['"]/g, ''); if (!u || !live.some(f => name(f.family) === name(get('font-family')) && norm(f.unicodeRange) === norm(get('unicode-range')) && String(f.weight) === get('font-weight').trim() && f.style === (get('font-style').trim() || 'normal'))) continue;
    const a = new Uint8Array(await (await fetch(u)).arrayBuffer()); if ((size += a.length) > 1.5e6) break; let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); out.push(b.replace(/url\([^)]+\)/, 'url(data:font/woff2;base64,' + btoa(s) + ')'));
  }
  return window.kFonts = out.join('');
};
const CAPTURE = `<script>(()=>{const kF=${capFonts};const v=x=>{try{return typeof x==='string'?x:x instanceof Error?String(x):x instanceof Element?x.outerHTML.replace(/ data-kdf?="[^"]*"/g,'').slice(0,300):typeof x==='function'?String(x).slice(0,300):JSON.stringify(x)??String(x)}catch{return String(x)}},src=/kp:\\/([^\\s?:)]+)(?:\\?(\\d+))?:(\\d+):\\d+/,pos=m=>m?{f:m[1],b:+m[2]||0,n:+m[3],rel:window.kRel}:null;let left=200;const at=()=>left--<=0?null:pos(src.exec(new Error().stack||'')),s=(t,a,at,line)=>parent.postMessage({log:t,msg:a.map(v).join(' '),at,line},'*');for(const k of ['log','info','warn','error','debug'])console[k]=(...a)=>s(k,a,at());addEventListener('message',async e=>{if(e.source!==parent||typeof e.data?.kev!=='string')return;try{s('out',[await(0,eval)(e.data.kev)])}catch(x){s('error',[String(x)])}});addEventListener('error',e=>{if(e.message)s('error',[e.message],pos(src.exec(e.filename+':'+e.lineno+':0')),e.lineno)});addEventListener('unhandledrejection',e=>s('error',[String(e.reason)],pos(src.exec(e.reason?.stack||''))));addEventListener('load',()=>parent.postMessage({loaded:1},'*'));addEventListener('message',e=>{if(e.source!==parent||!e.data||!e.data.shot)return;const O=e.data;const done=(img,err)=>parent.postMessage({shotResult:img||null,err:err||null,text:(document.body&&document.body.innerText||'').slice(0,3000)},'*');const go=()=>{let did=0;const snap=()=>{if(did++)return;try{window.__ky3?.again?.()}catch{}const cs=[...document.querySelectorAll('canvas')];for(const c of cs){let u='data:,';try{u=c.toDataURL()}catch{}c.toDataURL=()=>u}const b=document.body,bg=getComputedStyle(b).backgroundColor;Promise.race([kF().catch(()=>''),new Promise(r=>setTimeout(r,3000,''))]).then(fontEmbedCSS=>htmlToImage.toJpeg(b,{fontEmbedCSS,quality:.8,pixelRatio:O.ratio||Math.min(2,devicePixelRatio||1),skipFonts:true,width:Math.max(b.scrollWidth,innerWidth),height:Math.min(Math.max(b.scrollHeight,innerHeight),O.tall||2400),backgroundColor:bg==='rgba(0, 0, 0, 0)'?'#fff':bg})).then(img=>done(img)).catch(x=>done(null,String(x&&x.message||x))).finally(()=>cs.forEach(c=>delete c.toDataURL))};requestAnimationFrame(snap);setTimeout(snap,400)};if(window.htmlToImage)return go();const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/html-to-image@1.11.13/dist/html-to-image.js';sc.integrity='sha384-Tha/42qsYmpYmQ07pX+nJzkKumO0BzKJxK/uzVc7xyBQxVCUgQBhQIG8L7vXK+9C';sc.crossOrigin='anonymous';sc.onload=go;sc.onerror=()=>done(null,'โหลดตัวจับภาพไม่ได้');document.head.appendChild(sc)})})()<\/script>`;
const REL = '<script>window.kRel=/:1:\\d+\\)?$/m.test(new Error().stack||"");document.currentScript.remove()</script>'; // เบราว์เซอร์นับบรรทัดจากต้นสคริปต์ หรือจากต้นหน้า
const log = (type, msg, o) => KRUN.log(type, msg, o);
/** ตั้งชื่อสคริปต์ในหน้า HTML ตามไฟล์และบรรทัดที่เริ่ม: คอนโซลและการแตะชิ้นส่วน 3 มิติย้อนกลับมาหาบรรทัดจริงได้ */
const nameScripts = (html, file) => html.replace(/(<script\b(?![^>]*\bsrc\s*=)(?:(?![^>]*\btype\s*=)|(?=[^>]*\btype\s*=\s*["']?(?:module|text\/javascript)\b))[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, a, body, z, at) => body.trim() ? `${a}${body}\n//# sourceURL=kp:/${encodeURI(file)}?${html.slice(0, at + a.length).split('\n').length}\n${z}` : m);
/** บรรทัดที่เบราว์เซอร์บอก → ไฟล์และบรรทัดจริง · o = { f: ไฟล์จาก sourceURL, b: บรรทัดของไฟล์ที่สคริปต์เริ่ม (0 = ไฟล์ .js ที่ฝังโดยมีบรรทัดว่างนำหน้า), n: บรรทัดที่รายงาน, rel: นับจากต้นสคริปต์ } */
function srcAt(o, built, hasF, get) {
  if (!o?.f || !o.n) return null; let path; try { path = decodeURI(o.f); } catch { return null; } if (!hasF(path)) return null; let n = o.n;
  if (!o.rel && !(o.b === 1 && /\.m?js$/i.test(path))) { const h = built || '', k = h.indexOf(`//# sourceURL=kp:/${o.f}${o.b ? '?' + o.b : ''}\n`); if (k < 0) return null; n -= h.slice(0, h.lastIndexOf('<script', k)).split('\n').length - 1; }
  const line = o.b ? o.b + n - 1 : n - 1; return line > 0 && line <= String(get(path)).split('\n').length ? { path, line } : null;
}
// งาน 3 มิติ: scene3d.js จำฉากในหน้าตัวอย่างไว้ ให้แตะชิ้นแล้วสั่งแก้ได้ (Kyber Design) · โหลดเฉพาะหน้าที่ใช้ three.js โหลดไม่ได้ก็ใช้หน้าต่อได้
const is3D = t => /\bTHREE\.|["'\/@]three["'\/@.]/.test(t); let k3Js = null;
const k3Load = () => window.KSCENE ? Promise.resolve() : (k3Js ||= loadJs('/scene3d.js').catch(() => { k3Js = null; })), k3Tag = () => window.KSCENE ? `<script>${KSCENE.TAP3D}<\/script>` : '';
const ide3D = () => [...IDE.files].some(([p, t]) => /\.(?:html?|m?js)$/i.test(p) && is3D(content(p) ?? t));
// ไฟล์ที่โค้ดในหน้าโหลดเอง (.glb .json เสียง วิดีโอ รูปที่สคริปต์สร้าง) · ตัวเดียวกับ src/pagefiles.js ทุกตัวอักษร แก้ที่นั่นแล้วคัดลอกมา
/* pagefiles */
function fileShim(files, dir = '', base = '') {
  const bin = t => /^data:[\w.+/-]*;base64,/.test(t), all = [...files].map(([p, t]) => [p, String(t ?? '')]), js = all.map(([p, t]) => bin(t) ? '' : /\.(?:m?js|json|gltf)$/i.test(p) ? t : /\.html?$/i.test(p) ? (t.match(/<script\b[\s\S]*?<\/script>/gi) || []).join('\n') : '').join('\n'), code = js + all.map(([p, t]) => /\.html?$/i.test(p) ? t : '').join('\n');
  const named = (p, t) => { const n = p.split('/').pop(), ext = n.split('.').pop().replace(/\W/g, ''); return t.includes(n) || new RegExp(`(?:\\}|['"\`])\\.${ext}\\b`, 'i').test(t); }; // ชื่อไฟล์ตรง ๆ หรือชื่อที่ต่อขึ้นมาเอง เช่น `m/${name}.png`
  const MIME = { json: 'application/json', gltf: 'model/gltf+json', svg: 'image/svg+xml', csv: 'text/csv', xml: 'text/xml', html: 'text/html', htm: 'text/html' }, F = {}; let room = 14e6;
  for (const [p, t] of all) { const ext = p.split('.').pop().toLowerCase(); if (/(?:^|\/)\.|(?:^|\/)node_modules\//.test(p) || /^(?:m?js|css|scss|jsx|tsx?|vue|svelte|md|py|lock)$/.test(ext) || (t.startsWith('data:image/') ? !named(p, js) : !bin(t) && !named(p, code)) || (room -= t.length) < 0) continue; F[p] = bin(t) ? t : [MIME[ext] || 'text/plain', t]; }
  if (!Object.keys(F).length) return '';
  const run = (F, D) => {
    // b = โฟลเดอร์ของหน้า · หน้าอยู่ในโฟลเดอร์ย่อยจริง (/shop/) = นับจากรากของงาน ../data.json และ /data.json จึงถูกไฟล์ · /preview/ คือรากของหน้าตัวอย่างในเบราว์เซอร์ที่เปลี่ยนที่อยู่ไม่ได้
    const at = u => { try { const b = new URL('.', document.baseURI).href, e = D && '/' + encodeURI(D), in1 = e && b.endsWith(e), r = in1 ? b.slice(0, 1 - e.length) : b, h = new URL(u, document.baseURI).href.split(/[?#]/)[0], r0 = [r, r.replace(/\/preview\/$/, '/')].find(x => h.startsWith(x)); if (!r0) return 0; const p = decodeURIComponent(h.slice(r0.length)), k = (in1 ? [p] : [D + p, p]).find(x => Object.prototype.hasOwnProperty.call(F, x)); return k ? F[k] : 0; } catch { return 0; } };
    const url = v => typeof v === 'string' ? v : 'data:' + v[0] + ';charset=utf-8,' + encodeURIComponent(v[1]), sw = u => { const v = at(u); return v ? url(v) : u; };
    const res = v => { let b, m; if (typeof v === 'string') { const i = v.indexOf(','), s = atob(v.slice(i + 1)); m = v.slice(5, i).split(';')[0]; b = new Uint8Array(s.length); for (let n = 0; n < s.length; n++) b[n] = s.charCodeAt(n); } else { m = v[0]; b = new TextEncoder().encode(v[1]); } return new Response(b, { headers: { 'content-type': m, 'content-length': String(b.length) } }); };
    const f0 = window.fetch; window.fetch = function (q, i) { const v = /^get$/i.test((i && i.method) || (q && q.method) || 'get') && at(q instanceof Request ? q.url : String(q)); return v ? Promise.resolve(res(v)) : f0.apply(this, arguments); };
    const X = XMLHttpRequest.prototype, o0 = X.open; X.open = function (m, u, ...r) { return o0.call(this, m, /^get$/i.test(m) ? sw(u) : u, ...r); };
    for (const [C, a] of [[HTMLImageElement, 'src'], [HTMLMediaElement, 'src'], [HTMLSourceElement, 'src'], [HTMLVideoElement, 'poster']]) { const d = Object.getOwnPropertyDescriptor(C.prototype, a); if (d && d.set) Object.defineProperty(C.prototype, a, { ...d, set(u) { d.set.call(this, sw(u)); } }); }
    const A = window.Audio; window.Audio = function (u) { const a = new A(); if (u !== undefined) { a.preload = 'auto'; a.src = u; } return a; }; window.Audio.prototype = A.prototype;
    const T = /^(?:img|audio|video|source|track|embed)$/i, fix = e => { if (T.test(e.tagName)) for (const a of ['src', 'poster']) { const s = e.getAttribute(a), v = s && !/^(?:data|blob):/.test(s) && at(s); if (v) { e.setAttribute(a, url(v)); if (/^source$/i.test(e.tagName) && e.parentNode && e.parentNode.load) e.parentNode.load(); } } };
    new MutationObserver(L => { for (const m of L) if (m.type === 'attributes') fix(m.target); else for (const n of m.addedNodes) if (n.nodeType === 1) { fix(n); n.querySelectorAll('img,audio,video,source,track,embed').forEach(fix); } }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'poster'] });
  };
  return `${base && `<base href="${base}">`}<script>{const __name=f=>f;(${run})(${JSON.stringify(F).replace(/</g, '\\u003c')},${JSON.stringify(dir)});document.currentScript.remove()}<\/script>`;
}
// localStorage, sessionStorage และ document.cookie แทนของจริง: หน้าใน sandbox เรียกแล้วเกิดข้อผิดพลาด สคริปต์หยุดทั้งหน้า · ใช้ได้ครบแบบของจริง (localStorage.ชื่อ และ Object.keys(localStorage) ด้วย)
// keep = จำข้ามหน้าไว้ในชื่อกรอบ (window.name) เฉพาะหน้าที่อยู่ในกรอบของเรา (หน้าตัวอย่าง ลิงก์แชร์) · เว็บที่เผยแพร่ห้ามใช้: เว็บอื่นที่เปิดต่อในแท็บเดียวกันอ่านชื่อของแท็บได้
// เขียนทันทีที่ค่าเปลี่ยน: เบราว์เซอร์สลับโปรเซสตอนย้ายหน้าครั้งแรก เขียนตอนหน้าปิดไม่ทัน · พักระหว่างครั้ง 20 เท่าของเวลาที่เขียน ข้อมูลก้อนใหญ่จึงไม่ทำให้หน้าหน่วง · public/preview.html มีตัวเดียวกันทุกตัวอักษร
function pageStore(keep) {
  const M = {}; let K = {}, timer = 0, rest = 0; keep = keep && window.parent !== window;
  if (keep) try { if (window.name.startsWith('kyber:')) K = JSON.parse(window.name.slice(6)); } catch (e) { K = {}; }
  const save = () => { const o = {}; for (const n in M) if (M[n].size) o[n] = Object.fromEntries(M[n]); try { if (/^(?:kyber:|$)/.test(window.name)) window.name = Object.keys(o).length ? 'kyber:' + JSON.stringify(o) : ''; } catch (e) { rest = 1e4; } };
  const soon = () => { if (keep && !timer) timer = setTimeout(() => { const t = performance.now(); timer = 0; rest = 0; save(); rest = rest || (performance.now() - t) * 20; }, rest); };
  const map = n => { const m = M[n] = new Map(Object.entries(K[n] || {})); for (const f of ['set', 'delete', 'clear']) { const g = m[f]; m[f] = (...a) => { soon(); return g.apply(m, a); }; } return m; };
  const box = n => {
    const m = map(n), api = { getItem: k => m.has(String(k)) ? m.get(String(k)) : null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); }, clear: () => { m.clear(); }, key: i => [...m.keys()][i] ?? null };
    return new Proxy(api, { get: (t, k) => k === 'length' ? m.size : k in t ? t[k] : m.get(k), set: (t, k, v) => { m.set(String(k), String(v)); return true; }, has: (t, k) => k in t || m.has(k), deleteProperty: (t, k) => { m.delete(k); return true; }, ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (t, k) => m.has(k) ? { value: m.get(k), writable: true, enumerable: true, configurable: true } : undefined });
  };
  try { localStorage.getItem('_'); } catch (e) { for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, { configurable: true, value: box(n) }); }
  try { document.cookie.length; } catch (e) {
    const m = map('cookie'), gone = s => { const a = /;\s*max-age\s*=\s*(-?\d+)/i.exec(s), x = /;\s*expires\s*=\s*([^;]+)/i.exec(s); return a ? +a[1] <= 0 : !!x && Date.parse(x[1]) < Date.now(); };
    Object.defineProperty(document, 'cookie', { configurable: true, get: () => [...m].map(([k, v]) => k + '=' + v).join('; '), set: s => { const p = String(s).split(';')[0], i = p.indexOf('='), k = p.slice(0, i).trim(); if (i < 1) return; if (gone(String(s))) m.delete(k); else m.set(k, p.slice(i + 1).trim()); } });
  }
  if (keep && Object.keys(M).length) { addEventListener('beforeunload', save); addEventListener('pagehide', save); }
}
/** บรรทัดเดียวเสมอ: เลขบรรทัดของข้อผิดพลาดในหน้าลูกค้าจึงไม่เลื่อน */
function storeShim(keep) { return `<script>{const __name=f=>f;(${String(pageStore).replace(/\n\s*/g, ' ')})(${keep ? 1 : 0})}<\/script>`; }
/** ใส่สคริปต์ต้น <head> · หน้าที่ไม่มี <head> ใส่หลัง <html> หรือหลัง doctype: อะไรที่มาก่อน doctype ทำให้เบราว์เซอร์ใช้กติกาหน้าเว็บยุคเก่า เลย์เอาต์เพี้ยน */
function intoHead(html, add) { const re = [/<head(?:\s[^>]*)?>/i, /<html(?:\s[^>]*)?>/i, /<!doctype[^>]*>/i].find(x => x.test(html)); return re ? html.replace(re, m => m + add) : add + html; }
/* /pagefiles */
function buildHtml(htmlPath, jsPath, forExport = false) {
  const entryIsMod = jsPath && /\bmjs$|\bexport\s|\bimport\s/m.test(content(jsPath));
  let html = htmlPath ? content(htmlPath) : `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script${entryIsMod ? ' type="module"' : ''} src="${jsPath}"></script></body></html>`;
  const dirOf = f => f ? f.replace(/[^/]*$/, '') : '', from = (f, b = '') => forExport ? '' : `\n//# sourceURL=kp:/${encodeURI(f)}${b && '?' + b}`; // ชื่อไฟล์จริงของแต่ละสคริปต์: Console จึงบอกไฟล์และบรรทัดได้
  if (htmlPath && !forExport) html = nameScripts(html, htmlPath);
  const resolveFrom = (baseDir, ref) => {
    if (/^([a-z]+:|\/\/|#)/i.test(ref)) return null;
    const out = []; for (const x of (ref.startsWith('/') ? ref.slice(1) : baseDir + ref).split('?')[0].split('/')) { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x); }
    const p = out.join('/');
    if (has(p)) return p;
    for (const ext of ['.js', '.mjs']) if (has(p + ext)) return p + ext;
    return p;
  };
  const up = forExport || !htmlPath ? '' : '../'.repeat(htmlPath.split('/').length - 1); // หน้าในโฟลเดอร์ย่อยอยู่ที่ที่อยู่ของโฟลเดอร์นั้นจริง (frameURL)
  const rewriteMod = (code, baseDir, self) => (self ? code.replace(/\bimport\.meta\.url\b/g, () => `new URL(${JSON.stringify(up + self)},document.baseURI).href`) : code)
    .replace(/(\b(?:import|export)\b[\s\S]*?\bfrom\s*['"])([^'"]+)(['"])/g, (m, a, ref, b) => { const rp = resolveFrom(baseDir, ref); return rp && has(rp) ? `${a}@proj/${rp}${b}` : m; })
    .replace(/(\bimport\s*['"])([^'"]+)(['"])/g, (m, a, ref, b) => { const rp = resolveFrom(baseDir, ref); return rp && has(rp) ? `${a}@proj/${rp}${b}` : m; })
    .replace(/(\bimport\s*\(\s*['"])([^'"]+)(['"]\s*\))/g, (m, a, ref, b) => { const rp = resolveFrom(baseDir, ref); return rp && has(rp) ? `${a}@proj/${rp}${b}` : m; });
  const toB64 = str => { const u = new TextEncoder().encode(str); let b = ''; for (const x of u) b += String.fromCharCode(x); return btoa(b); };
  const imports = {};
  for (const fp of IDE.files.keys()) {
    if (/\.m?js$/i.test(fp)) imports['@proj/' + fp] = 'data:text/javascript;base64,' + toB64(rewriteMod(content(fp), dirOf(fp), fp) + from(fp, 1));
  }
  const importMap = Object.keys(imports).length ? `<script type="importmap">${JSON.stringify({ imports })}<\/script>` : '';
  const deferred = [], kd = !forExport && !!htmlPath && window.KDK; if (kd) html = kd.mark(html); // เลขกำกับแท็ก: จุดที่วงบนหน้าตัวอย่างย้อนกลับมาหาบรรทัดในไฟล์ได้
  const dir = dirOf(htmlPath);
  html = html.replace(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi, (m, href) => { const fp = resolveFrom(dir, href); return fp && has(fp) && /stylesheet/i.test(m) ? `<style${kd ? ` data-kdf="${esc(fp)}"` : ''}>\n${content(fp)}\n</style>` : m; })
    .replace(/<img\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*)>/gi, (m, a, src, b) => { const fp = resolveFrom(dir, src); return fp && has(fp) && /\.svg$/i.test(fp) ? `<img${a}src="data:image/svg+xml;base64,${toB64(content(fp))}"${b}>` : fp && isImg(fp) && isDataImg(IDE.files.get(fp)) ? `<img${a}src="${IDE.files.get(fp)}"${b}>` : m; })
    .replace(/<script\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (m, a, src, b) => {
      const fp = resolveFrom(dir, src);
      if (!fp || !has(fp)) return m;
      const isMod = /\btype\s*=\s*["']module["']/i.test(a + b);
      const body = isMod ? rewriteMod(content(fp), dirOf(fp), fp) : content(fp);
      const tag = `<script${(a + b).replace(/\s+defer\b(=["']?[^"'\s>]*["']?)?/gi, '')}>\n${body.replace(/<\/script/gi, '<\\/script')}${from(fp)}\n</script>`;
      if (!isMod && /\bdefer\b/i.test(a + b)) { deferred.push(tag); return ''; } // defer ใช้กับสคริปต์ฝังไม่ได้ → ย้ายไปท้าย body (ลำดับเดิม)
      return tag;
    })
    .replace(/<script\b([^>]*\btype\s*=\s*["']module["'][^>]*)>([\s\S]*?)<\/script>/gi, (m, attrs, body) => /src=/.test(attrs) ? m : `<script${attrs}>${rewriteMod(body, dir).replace(/<\/script/gi, '<\\/script')}</script>`);
  if (deferred.length) html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, deferred.join('\n') + '\n</body>') : html + deferred.join('\n');
  html = html.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, ref) => { const fp = resolveFrom(dir, ref); return fp && isDataBin(IDE.files.get(fp)) ? `url(${q}${IDE.files.get(fp)}${q})` : m; }); // รูป / ฟอนต์ใน CSS
  if (!forExport) html = html.replace(/<iframe\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*)>/gi, (m, a, src, b) => { const fp = resolveFrom(dir, src); return fp && fp !== htmlPath && /\.html?$/i.test(fp) && has(fp) ? `<iframe${a}srcdoc="${esc(intoHead(buildHtml(fp, null, true), STORAGE_SHIM))}"${b}>` : m; }); // หน้าของโปรเจกต์ที่ฝังซ้อนในหน้านี้: ใส่เนื้อหาไปเลย (กรอบซ้อนใน sandbox มาขอหน้าจากเว็บเราไม่ได้)
  const headAdd = (forExport ? '' : STORAGE_SHIM + CAPTURE + (kd ? kd.script() + (ide3D() ? k3Tag() : '') : '')) + fileShim([...IDE.files.keys()].map(p => [p, content(p)]), dir) + (forExport ? '' : REL) + importMap;
  return intoHead(html, headAdd);
}
// สิ่งที่ปุ่ม Run รันได้จากไฟล์ที่เปิดอยู่: [ไฟล์ html] หรือ [null, ไฟล์ js] · null = โปรเจกต์นี้ยังไม่มีอะไรให้รันบนหน้าเว็บ
const runTarget = (p = IDE.active || '') => /\.html?$/i.test(p) ? [p] : has('index.html') ? ['index.html'] : /\.m?js$/i.test(p) ? [null, p] : null;
async function run(forShot) { // forShot === true: รันเพื่อจับภาพให้ AI ตรวจ (ปุ่ม Run ส่ง event มา ไม่นับ)
  await saveNow(); IDE.loading = false;
  const p = (forShot === true && IDE.show) || IDE.active || '';
  IDE.logs = []; IDE.probCon = []; drawProblems(); KRUN.draw(); if (isPhone()) showRun(true);
  if (/\.py$/i.test(p)) return runPython(p);
  // ไฟล์ HTML รันตัวเอง ไฟล์อื่นรัน index.html ของโปรเจกต์ ถ้าไม่มี index.html ค่อยรัน .js เดี่ยวๆ
  const target = runTarget(p);
  if (!target) { runTab('con'); return log('error', 'รันได้เฉพาะไฟล์ HTML, JavaScript หรือ Python (หรือโปรเจกต์ที่มี index.html)'); }
  runTab('out');
  const box = $('#out'); box.innerHTML = '';
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', FRAME_BOX);
  f.title = 'ผลลัพธ์';
  if (window.KDK && ide3D()) await k3Load(); const start = target[0] || 'index.html', make = p => { const h = p === start ? buildHtml(...target) : buildHtml(p); return forShot === true ? h.replace(STORAGE_SHIM, () => STORAGE_SHIM + KEEP_GL) : h; }; let html = make(start);
  KRUN.built(html); IDE.feed = null; if (window.DEMO) f.srcdoc = html; // หน้าเดโมไม่มี /preview.html
  else {
    let at = start; IDE.pending = true; IDE.feed = frameFeed(f, { page: start, pages: () => [...IDE.files.keys()].filter(p => /\.html?$/i.test(p)), say: (t, k) => { if (k !== 'error') toast(t); log(k, t); }, html(p, moved) {
      IDE.pending = false; if (!moved) return html; html = make(p); KRUN.built(html); IDE.loading = true; IDE.shotWait?.({ err: 'หน้าเปลี่ยนไปแล้ว' }); IDE.shotWait = null; window.KD?.ran(p === start ? target[0] : p); if (p !== at) log('info', `▶ ${at = p}`); return html; // หน้าข้างในกดลิงก์ไปหน้าอื่น หรือโหลดตัวเองใหม่
    } }); IDE.feed.start();
  }
  IDE.frame = f; IDE.loading = true; box.append(f); window.KD?.ran(target[0]); fitOut();
  log('info', `▶ รัน ${target[0] || target[1]}`);
}
addEventListener('message', e => {
  if (!IDE.frame || e.source !== IDE.frame.contentWindow) return;
  IDE.feed?.on(e.data); if (e.data?.loaded) IDE.loading = false;
  if (e.data?.kd) window.KD?.hear(e.data.kd);
  if ('shotResult' in (e.data || {})) { IDE.shotWait?.(e.data); IDE.shotWait = null; }
  if (e.data?.log) log(['error', 'warn', 'out'].includes(e.data.log) ? e.data.log : 'log', e.data.msg, { src: e.data.at, line: +e.data.line || 0, own: true });
});
// รัน Python บนคลาวด์ก่อน (ต่อเน็ตได้ · ติดตั้งแพ็กเกจให้เอง) · แพลนฟรี/เครื่องไม่พร้อม = รันในเบราว์เซอร์แทน (Pyodide)
let idePyCloudOff = false;
async function runPython(main) {
  runTab('con');
  if (window.DEMO) return log('warn', 'หน้าเดโมรัน Python ไม่ได้ (sandbox ห้ามโหลดไฟล์ Python) บนเว็บจริงใช้ได้');
  if (!idePyCloudOff && !IDE.running) {
    IDE.running = true; runSay.t = 'กำลังรันบนคลาวด์...'; log('info', `▶ python ${main} (คลาวด์)`);
    try {
      const r = await fetch('/api/py/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ main, files: [...IDE.files.keys()].map(p => ({ path: p, content: content(p) })) }), signal: AbortSignal.timeout(150e3) });
      if (r.ok) {
        const d = await r.json(); IDE.running = false;
        if (d.out) log(d.code ? 'error' : 'log', d.out.replace(/\n$/, ''), { own: true, at: d.code ? parseProblems(d.out, has).at(-1) : null });
        for (const src of d.imgs || []) log('img', src);
        if (d.outs?.length) log('info', 'ไฟล์ใน /out: ' + d.outs.map(o => o.name).join(', ') + ' (สั่งในแชตให้ AI บันทึกเข้าโปรเจกต์ได้)');
        runSay.t = `จบการทำงาน · ${(d.ms / 1000).toFixed(1)} วิ บนคลาวด์`; return;
      }
      if (r.status === 402 || r.status === 503) idePyCloudOff = true; else log('warn', (await r.json().catch(() => ({}))).error || 'รันบนคลาวด์ไม่สำเร็จ ลองในเบราว์เซอร์แทน');
    } catch { log('warn', 'เชื่อมเครื่องคลาวด์ไม่ได้ รันในเบราว์เซอร์แทน'); }
    IDE.running = false;
  }
  if (!IDE.worker) {
    IDE.worker = window.DEMO_PYWORKER ? new Worker(DEMO_PYWORKER) : new Worker('/pyworker.js');
    IDE.worker.onmessage = e => {
      const d = e.data;
      if (d.status) runSay.t = d.status;
      if (d.out != null) log('log', d.out, { own: true });
      if (d.err != null) log('error', d.err, { own: true, at: parseProblems(d.err, has).at(-1) });
      if (d.done) { runSay.t = 'จบการทำงาน'; IDE.running = false; }
    };
    IDE.worker.onerror = e => { log('error', 'โหลด Python ไม่ได้: ' + (e.message || 'ตรวจการเชื่อมต่อ')); IDE.worker = null; };
  }
  IDE.running = true; runSay.t = 'กำลังเริ่ม...';
  log('info', `▶ python ${main}`);
  IDE.worker.postMessage({ main, files: [...IDE.files.keys()].map(p => ({ path: p, content: content(p) })) });
}
const runSay = { set t(v) { const s = $('#run-status'); if (s) { s.textContent = v; $('.ide-run').toggleAttribute('data-live', /กำลัง|\.\.\.$/.test(v)); } } }; // สถานะบนหัวแผงรัน
function stopCode() {
  if (IDE.local) DESK.kill();
  if (IDE.node?.jobs.size) { for (const j of IDE.node.jobs.values()) j({ code: 130, stdout: '', stderr: 'หยุดแล้ว (ต้องติดตั้งแพ็กเกจใหม่)', files: [] }); IDE.node.f.remove(); IDE.node = null; termOut('■ หยุดแล้ว\n', 'err'); }
  if (IDE.worker && IDE.running) { IDE.worker.terminate(); IDE.worker = null; IDE.running = false; log('warn', '■ หยุดแล้ว'); runSay.t = 'หยุดแล้ว'; }
  if (IDE.frame) { IDE.frame.remove(); IDE.frame = null; $('#out').innerHTML = '<p class="muted" style="padding:16px">หยุดแล้ว กด รัน เพื่อรันใหม่</p>'; }
}
// Preview ตามขนาดอุปกรณ์ (แบบเดียวกับ Artifact): ย่อ iframe ให้พอดีพื้นที่ · ใช้รายการรุ่น DEVICES จาก chat.js
IDE.dev = (() => { try { return { dev: 'full', i: 0, rot: false, ...JSON.parse(localStorage.getItem('cdDev') || '{}') }; } catch { return { dev: 'full', i: 0, rot: false }; } })();
const saveDev = () => { try { localStorage.setItem('cdDev', JSON.stringify(IDE.dev)); } catch { /* ไม่มีที่เก็บ */ } fitOut(); };
function fitOut() {
  const st = $('#out'), bar = $('#dvbar'), f = IDE.frame; if (!st || !bar) return;
  const v = IDE.dev, list = DEVICES[v.dev], d = list?.[v.i] || list?.[0];
  st.dataset.dev = d ? v.dev : 'full';
  bar.querySelectorAll('[data-cdev]').forEach(b => b.classList.toggle('on', b.dataset.cdev === st.dataset.dev));
  $('#dvsz').hidden = !d; $('#dvrot').hidden = !d || v.dev === 'desktop'; $('#dvzoom').textContent = '';
  if (d) $('#dvsz').innerHTML = list.map(([n, w, h], i) => `<option value="${i}" ${d === list[i] ? 'selected' : ''}>${esc(n)} · ${w}×${h}</option>`).join('');
  if (!f || f.parentNode !== st) return;
  if (!d || !st.clientWidth) { f.style.cssText = ''; window.KD?.fit(); return; }
  const [w, h] = v.rot && v.dev !== 'desktop' ? [d[2], d[1]] : [d[1], d[2]], s = Math.min(1, (st.clientWidth - 32) / w, (st.clientHeight - 32) / h);
  f.style.cssText = `width:${w}px;height:${h}px;left:${Math.round((st.clientWidth - w * s) / 2)}px;top:${Math.round((st.clientHeight - h * s) / 2)}px;transform:scale(${s})`;
  $('#dvzoom').textContent = Math.round(s * 100) + '%'; window.KD?.fit();
}
function runTab(t, open = true) { // จอกว้าง: Preview อยู่แผงขวา ไม่ใช่แท็บในแผงล่าง
  const wide = !isPhone();
  if (wide && t === 'out') return setRight('prev');
  if (wide && open) showRun(true);
  IDE.runTab = t; $('#out').hidden = !wide && t !== 'out'; $('#console').hidden = t !== 'con'; $('#term').hidden = t !== 'term'; $('#probs').hidden = t !== 'prob'; if (t === 'prob') drawProblems();
  if ($('#dvbar')) $('#dvbar').hidden = !wide && t !== 'out'; if (t === 'out') requestAnimationFrame(fitOut);
  document.querySelectorAll('[data-rtab]').forEach(b => { b.classList.toggle('on', b.dataset.rtab === t); b.setAttribute('aria-pressed', b.dataset.rtab === t); }); $('.ide-run').dataset.tab = t; if (t === 'term') KRUN.termEmpty(); if (t === 'con' && $('#con-l')) $('#con-l').scrollTop = 1e7;
}
const remeasure = () => requestAnimationFrame(() => { IDE.view?.requestMeasure(); fitOut(); });
// แผงล่าง (Problems / Console / Terminal) · มือถือ = หน้า Preview
function showRun(on) { const ide = $('.ide'); if (!ide) return; ide.dataset.run = on ? '1' : ''; $('#tgpanel')?.setAttribute('aria-pressed', !!on); if (on && isPhone() && !ide.hasAttribute('data-split')) setPane('run'); remeasure(); } // แบ่งจอ: ผลลัพธ์อยู่ใต้โค้ดอยู่แล้ว ไม่ต้องสลับหน้า
// แผงขวา (จอกว้าง): ai = แชต AI · prev = Preview · '' = ซ่อน · จำเฉพาะ ai / ซ่อน
function setRight(k) {
  const ide = $('.ide'); if (!ide) return;
  if (k !== 'prev') { try { localStorage.setItem('ideRight', k || 'off'); } catch { /* ไม่มีที่เก็บ */ } }
  ide.dataset.right = k; $('#tgai')?.setAttribute('aria-pressed', !!k); if (UI1) ideTab(k === 'prev' ? 'prev' : 'code'); document.querySelector('.ide-act [data-act="run"]')?.classList.toggle('on', k === 'prev'); placeRun(); remeasure();
}
function placeRun() { const r = $('.ide-run'), to = UI1 && !isPhone() && $('.ide').dataset.right === 'prev' ? $('.ide-prev') : $('.ide-main'); if (r && to && r.parentNode !== to) to.append(r); } // แท็บผลลัพธ์บนจอกว้าง: แผงรันอยู่ใต้หน้าเว็บ
// Preview: จอกว้างอยู่ในแผงขวา · มือถืออยู่ในแท็บ Output ของหน้า Preview (ย้าย iframe = โหลดใหม่ จึงรันซ้ำให้)
function placeOut() {
  placeRun();
  const host = isPhone() ? $('.ide-run') : $('.ide-prev'), out = $('#out'); if (!host || !out || out.parentNode === host) return;
  const live = !!IDE.frame; if (isPhone()) host.insertBefore(out, $('#console')); else host.append(out); out.before($('#dvbar'));
  runTab(isPhone() ? 'out' : IDE.runTab === 'out' || !IDE.runTab ? 'con' : IDE.runTab, false); if (live) run();
}
const LANGS = { js: 'JavaScript', mjs: 'JavaScript', jsx: 'JavaScript JSX', ts: 'TypeScript', tsx: 'TypeScript JSX', py: 'Python', html: 'HTML', htm: 'HTML', css: 'CSS', json: 'JSON', md: 'Markdown', sh: 'Shell', yml: 'YAML', yaml: 'YAML', sql: 'SQL', go: 'Go', rs: 'Rust', php: 'PHP', java: 'Java', txt: 'Plain Text' };
function sbPos(st) { // แถบสถานะ: ตำแหน่งเคอร์เซอร์ + ภาษา
  const el = $('#sbpos'); if (!el || !st) return; const h = st.selection.main.head, l = st.doc.lineAt(h);
  el.textContent = `Ln ${l.number}, Col ${h - l.from + 1}`; const e = (IDE.active || '').split('.').pop().toLowerCase(); $('#sblang').textContent = IDE.active ? LANGS[e] || e.toUpperCase() : '';
}
const setLim = u => { if (UI1) return V1.drawRing(); for (const b of document.querySelectorAll('#clim, #sblim')) b.innerHTML = limHTML(u); };
// ลิ้นชักไฟล์ (มือถือ): ปุ่มเมนูมุมซ้ายบน / แท็บ "ไฟล์" ด้านล่าง
function drawer(on) { const ide = $('.ide'); if (!ide) return; ide.dataset.drawer = on ? '1' : ''; $('#burger')?.setAttribute('aria-expanded', !!on); }
// รูปแบบ AI บนมือถือ (ผู้ใช้เลือกในตั้งค่า): page = หน้าแยก · sheet = แผ่นลอยทับโค้ด · bar = แถบสั่งเร็วใต้โค้ด + แผ่นลอย · split = แบ่งจอบน-ล่าง
const aiMode = () => 'page'; // มือถือเหลือแบบเดียว: AI เป็นหน้าแยก (แผ่นลอย / แถบสั่งเร็ว / แบ่งจอ เลิกใช้)
const isPhone = () => matchMedia('(max-width: 999px)').matches;
const barAuto = () => true; // แถบสั่งเร็ว = ทำอัตโนมัติทั้งหมด: ใช้การแก้ไข รันคำสั่งที่ AI ขอ แล้วรัน+จับภาพตรวจผลให้ AI แก้ต่อ (สูงสุด 3 รอบ)
function openAI(on = true) {
  const ide = $('.ide'); if (!ide) return; const m = aiMode();
  if (!isPhone() || m === 'page') return setPane(on ? 'ai' : 'code');
  if (m === 'split') { setPane('code'); if (on) $('#ct')?.focus(); return; }
  ide.dataset.ai = on ? '1' : ''; if (on) setTimeout(() => $('#ct')?.focus(), 320);
}
function applyEditorPrefs() {
  document.documentElement.style.setProperty('--cfs', (+localStorage.getItem('cfont') || 12) + 'px');
  const ide = $('.ide'); if (ide) { ide.dataset.aimode = aiMode(); ide.dataset.ai = ''; }
  IDE.view?.requestMeasure();
}
function editorSettings() {
  const fs = +localStorage.getItem('cfont') || 12, wrapOn = localStorage.getItem('wrap') !== '0';
  sheet('ตั้งค่าตัวแก้ไข', `<label for="fsr">ขนาดตัวอักษรในตัวแก้ไข <b id="fsv">${fs}px</b></label><input type="range" id="fsr" min="10" max="18" step="1" value="${fs}" style="padding:0;min-height:32px">
    <label class="tg" style="margin-top:12px"><input type="checkbox" id="wrp" ${wrapOn ? 'checked' : ''}><span><b>ตัดบรรทัดยาว</b><small class="muted">ข้อความที่ยาวเกินจอจะขึ้นบรรทัดใหม่</small></span></label>`, (d, close) => {
    d.querySelector('#fsr').oninput = e => { localStorage.setItem('cfont', e.target.value); d.querySelector('#fsv').textContent = e.target.value + 'px'; applyEditorPrefs(); };
    d.querySelector('#wrp').onchange = e => { if (e.target.checked !== (localStorage.getItem('wrap') !== '0')) $('#wrapb').click(); };
  });
}
function setPane(p) {
  if (p === 'ai' && isPhone() && aiMode() !== 'page') { openAI(); p = 'code'; }
  IDE.pane = p; const ide = $('.ide'); if (!ide) return;
  ide.dataset.pane = p;
  document.querySelectorAll('[data-pane-btn]').forEach(b => b.classList.toggle('on', b.dataset.paneBtn === p));
  if (p === 'code') requestAnimationFrame(() => IDE.view?.requestMeasure());
}

// ---------- เทอร์มินัล Node.js (almostnode ใน iframe sandbox: เข้าถึง cookie / API ของผู้ใช้ไม่ได้) ----------
// ข้อความนอกบล็อกโค้ด · ตัวคั่นที่มองไม่เห็น (\u2063 หน้าขั้นตอนหรือความคิดรอบใหม่) = ขึ้นบรรทัดใหม่ เดิมคำสั่งที่ตามหลังตัวคั่นไม่ถูกรันเลย
const bareText = text => String(text || '').replace(/```[\s\S]*?```/g, '').replace(/\u2063+/g, '\n');
// บรรทัด RUN ทุกคำสั่งในข้อความ: { at, end, cmd } · มี heredoc (<<'EOF' … EOF) = รวมบรรทัดถัดไปจนถึงตัวปิด · ยังไม่มีตัวปิด (กำลังพิมพ์) = ถึงท้ายข้อความ
function runSpans(t) {
  const out = [], re = /(^|\n|\u2063)[ \t]*RUN[ \t]+([^\n\u2063]+)/g;
  for (let m; (m = re.exec(t));) {
    let end = re.lastIndex, cmd = m[2].trim(); const h = /<<-?\s*(['"]?)([A-Za-z_]\w*)\1/.exec(cmd);
    if (h && t[end] === '\n') { const rest = t.slice(end + 1), x = new RegExp(`(?:^|\\n)[ \\t]*${h[2]}[ \\t]*(?=\\n|\\u2063|$)`).exec(rest), n = x ? x.index + x[0].length : rest.length; cmd += '\n' + rest.slice(0, n); end += 1 + n; }
    out.push({ at: m.index + m[1].length, end, cmd }); re.lastIndex = end;
  }
  return out;
}
const runsOf = text => [...new Set(runSpans(bareText(text)).map(r => r.cmd))].slice(0, 3); // คำสั่งเดิมซ้ำในคำตอบเดียว = รันครั้งเดียว
const cmdHead = c => c.includes('\n') ? c.slice(0, c.indexOf('\n')) + ' …' : c; // คำสั่งหลายบรรทัด: แสดงบรรทัดแรก
const swapRuns = (t, f) => { let o = '', i = 0; for (const r of runSpans(t)) { o += t.slice(i, r.at) + f(r.cmd); i = r.end; } return o + t.slice(i); };
function nodeFrame() {
  if (IDE.node) return IDE.node.ready;
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-scripts'); f.hidden = true; f.title = 'เทอร์มินัล';
  IDE.node = { f, jobs: new Map() };
  IDE.node.ready = new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('เปิดเทอร์มินัลไม่ได้ ลองรีเฟรชหน้า')), 30000);
    IDE.node.onReady = () => { clearTimeout(t); ok(); };
  });
  f.src = '/node-runner'; document.body.append(f);
  return IDE.node.ready;
}
addEventListener('message', e => {
  const n = IDE.node; if (!n || e.source !== n.f.contentWindow) return;
  const d = e.data || {};
  if (d.nodeReady) return n.onReady();
  const job = n.jobs.get(d.id); if (!job) return;
  if (job.quiet) { if (d.out || d.err) job.text += (d.out || '') + (d.err || ''); if (d.done) { n.jobs.delete(d.id); job(d); } return; } // รันเทียบกับไฟล์ก่อนแก้: ไม่ขึ้นในเทอร์มินัล
  if (d.out || d.err) { job.streamed = true; if (d.out) termOut(d.out); if (d.err) termOut(d.err, 'err'); }
  if (d.done) { n.jobs.delete(d.id); if (!job.streamed) { termOut(d.stdout || ''); termOut(d.stderr || '', 'err'); } job(d); } // บางคำสั่งไม่ส่งผลระหว่างทาง
});
const termOut = (text, cls) => KRUN.termOut(text, cls);
// ---------- จัดรูปแบบโค้ด (Prettier: โหลดจาก CDN เมื่อกดครั้งแรก ตรวจ SRI) + ตรวจไวยากรณ์ ----------
const PRET = 'https://cdn.jsdelivr.net/npm/prettier@3.3.3/';
Object.assign(LIBS, {
  prStd: [PRET + 'standalone.js', 'sha384-92h6ALm8/lHpNGn6MfGlgZ+I8c/4yn/nSN8dV9ZmDxqbP9L93gk/Jj2i0LtV+AVd'], prBabel: [PRET + 'plugins/babel.js', 'sha384-LVGbDV/P7cLtPieWR5eaG37eUXcUZWd+WiDayBt6n6/teTUJlQngL9TYCOVT3ZRj'],
  prEstree: [PRET + 'plugins/estree.js', 'sha384-mNSKm0X7oH5iPYdbWeG0lmp0/RQ9VlHbsLaVbkkCPFep276FSXr8YrErabQmjcIJ'], prHtml: [PRET + 'plugins/html.js', 'sha384-VCy7LKCQow/T2yndLoIV5EJejLOuAjN751ZhVr3Ht99t2BncwdQuvukah28BeS03'],
  prCss: [PRET + 'plugins/postcss.js', 'sha384-FUOoCpwcTLZEOGwXBLpirv3vYTBa8H30d595o52TC4oHV5F3nLVFNGuxn+O8EHPC'], prMd: [PRET + 'plugins/markdown.js', 'sha384-5ufuUgoSsr/2oihBZ5d+c+yt0qaUmzLtUz41VZNJ4txtyJ6mBve3ZwuKoq/IygYX'],
});
const PARSERS = [[/\.(m?jsx?|cjs)$/i, 'babel', ['prBabel', 'prEstree']], [/\.json$/i, 'json', ['prBabel', 'prEstree']], [/\.(css|scss|less)$/i, 'css', ['prCss']], [/\.html?$/i, 'html', ['prHtml', 'prBabel', 'prEstree', 'prCss']], [/\.(md|markdown)$/i, 'markdown', ['prMd']]];
const parserOf = path => PARSERS.find(x => x[0].test(path || ''));
const PLUGIN_NAMES = { prBabel: 'babel', prEstree: 'estree', prHtml: 'html', prCss: 'postcss', prMd: 'markdown' };
async function prettierOpts(path, load) {
  const pr = parserOf(path); if (!pr) return null;
  if (load) { await lib('prStd'); for (const k of pr[2]) await lib(k); } else if (!window.prettier || pr[2].some(k => !loading[k])) return null; // ตรวจไวยากรณ์เฉพาะเมื่อโหลดตัวจัดรูปแบบแล้ว (ไม่โหลดเองให้เปลืองเน็ต)
  return { parser: pr[1], plugins: pr[2].map(k => window.prettierPlugins[PLUGIN_NAMES[k]]), tabWidth: 2 };
}
const errLine = e => e?.loc?.start?.line || +(/\((\d+):\d+\)/.exec(e?.message || '') || [])[1] || null;
async function formatActive() {
  const path = IDE.active; if (!path || !parserOf(path)) return toast('ไฟล์ชนิดนี้ยังจัดรูปแบบไม่ได้ (รองรับ JS, JSON, CSS, HTML, Markdown)');
  const b = $('#fmtb'); b.disabled = true; setStatus('กำลังจัดรูปแบบ...');
  try {
    const opt = await prettierOpts(path, true), src = content(path), out = await prettier.format(src, opt);
    if (out !== src) { IDE.view.dispatch({ changes: { from: 0, to: IDE.view.state.doc.length, insert: out } }); toast('จัดรูปแบบแล้ว', 'ok'); } else toast('โค้ดเป็นระเบียบอยู่แล้ว');
    IDE.synErr = null; setStatus(IDE.dirty.size ? 'ยังไม่บันทึก' : 'บันทึกแล้ว ✓');
  } catch (x) { synFail(path, x); }
  finally { b.disabled = false; }
}
function synFail(path, x) { const ln = errLine(x); IDE.synErr = { path, ln }; setStatus(`⚠ ไวยากรณ์ผิด${ln ? ' บรรทัด ' + ln : ''}: ${String(x.message || x).split('\n')[0].replace(/\s*\(\d+:\d+\)$/, '').slice(0, 80)}`, true); }
async function syntaxCheck() { // หลังบันทึก: ไฟล์ที่เปิดอยู่ผิดไวยากรณ์ไหม (แตะแถบสถานะเพื่อไปบรรทัดที่ผิด)
  const path = IDE.active; if (!path || isImg(path)) return;
  const was = IDE.synErr; IDE.synErr = null;
  try {
    const src = content(path);
    if (/\.json$/i.test(path)) JSON.parse(src); else { const opt = await prettierOpts(path, false); if (opt) await prettier.format(src, opt); }
    if (was) setStatus(IDE.dirty.size ? 'ยังไม่บันทึก' : 'บันทึกแล้ว ✓');
  } catch (x) { const m = /position (\d+)/.exec(x.message); if (m && x instanceof SyntaxError) x.loc = { start: { line: content(path).slice(0, +m[1]).split('\n').length } }; synFail(path, x); }
}
// รันคำสั่ง: ส่งไฟล์โปรเจกต์ไปด้วย ไฟล์ที่คำสั่งสร้าง/แก้ (ยกเว้น node_modules) จะถูกบันทึกกลับเข้าโปรเจกต์
// ---------- เทอร์มินัลจริงบน Kyber Cloud: bash ในเครื่อง Linux ของผู้ใช้ (node / python / git / ต่อเน็ต) ----------
// ส่งเฉพาะไฟล์ที่เปลี่ยนจากครั้งก่อน · cd ติดไปคำสั่งถัดไป · ไฟล์ที่คำสั่งสร้าง/แก้/ลบ บันทึกกลับเข้าโปรเจกต์ · ไม่มีสิทธิ์ = ใช้เทอร์มินัลในเบราว์เซอร์
const termCloud = () => !window.DEMO && !IDE.local && codeCloudOk() && localStorage.getItem('termWhere') !== 'browser';
function termPrompt() {
  const w = $('#twhere'); if (!w) return;
  w.hidden = IDE.local || !codeCloudOk(); w.innerHTML = termCloud() ? `${ic('server', 'sm')} Kyber Cloud` : `${ic('globe', 'sm')} เบราว์เซอร์`;
  w.title = termCloud() ? 'รันบนเครื่อง Linux จริงของคุณบน Kyber Cloud · แตะเพื่อสลับไปรันในเบราว์เซอร์' : 'รันในเบราว์เซอร์ (node จำลอง) · แตะเพื่อสลับไปรันบน Kyber Cloud';
  const ps = $('#tps'); if (ps) ps.textContent = (termCloud() && IDE.tcwd ? IDE.tcwd + ' ' : '') + '$';
}
async function cloudTerm(cmd) {
  await saveNow(); showRun(true); runTab('term');
  termOut(`${IDE.tcwd ? IDE.tcwd + ' ' : ''}$ ${cmdHead(cmd)}\n`, 'cmd'); runSay.t = IDE.tsent ? 'กำลังรันบน Kyber Cloud...' : 'กำลังเปิดเครื่องบน Kyber Cloud (ครั้งแรก ~20 วินาที)...';
  const all = [...IDE.files.keys()].map(p => ({ path: p, content: content(p) }));
  const send = full => { const sent = full ? null : IDE.tsent; return api('/cloud-term', { method: 'POST', body: { project_id: IDE.pid, cmd, cwd: IDE.tcwd || '', full: !sent, files: sent ? all.filter(f => sent.get(f.path) !== f.content) : all, del: sent ? [...sent.keys()].filter(p => !IDE.files.has(p)) : [] } }); };
  let d; const pid0 = IDE.pid;
  try { d = await send(false); if (d.need_sync) d = await send(true); }
  catch (x) { runSay.t = ''; termOut(x.message + '\n', 'err'); return { code: 1, stdout: '', stderr: x.message, away: !x.status || [402, 429].includes(x.status) || x.status >= 500 }; } // away = ไม่ได้รันเลย (เครื่องยังไม่พร้อม ครบจำนวนครั้ง เน็ตหลุด)
  if (IDE.pid !== pid0) return { code: 130, stdout: '', stderr: 'ออกจากโปรเจกต์แล้ว' }; // เปิดโปรเจกต์อื่นระหว่างรัน: ห้ามเขียนไฟล์ลงโปรเจกต์ใหม่
  IDE.tsent = new Map(all.map(f => [f.path, f.content]));
  runSay.t = '';
  if (d.out) termOut(d.out.endsWith('\n') ? d.out : d.out + '\n', d.code ? 'err' : '');
  termOut(`[exit ${d.code}${d.ms ? ` · ${(d.ms / 1000).toFixed(1)} s` : ''}]\n`, d.code ? 'err' : 'muted', !!d.out); // มีผลลัพธ์แล้ว: ปุ่ม Fix with AI อยู่ใต้ผลลัพธ์ปุ่มเดียว
  IDE.tcwd = d.cwd || ''; termPrompt();
  const changed = (d.changed || []).filter(f => PATH_OK(f.path) && f.path !== '.env' && content(f.path) !== f.content);
  const gone = (d.deleted || []).filter(p => has(p));
  if (changed.length) { await writeFiles(changed); for (const f of changed) IDE.tsent.set(f.path, f.content); }
  for (const p of gone) { await delFile(p).catch(() => {}); dropFile(p); IDE.tsent.delete(p); }
  if (gone.length) refresh();
  if (changed.length || gone.length) termOut(`บันทึกเข้าโปรเจกต์: ${[...changed.map(f => f.path), ...gone.map(p => 'ลบ ' + p)].slice(0, 12).join(', ')}${changed.length + gone.length > 12 ? ' …' : ''}\n`, 'muted');
  problemsFromOutput(d.out || '');
  return { code: d.code, stdout: d.out || '', stderr: '' }; // เครื่องคลาวด์รวมสองช่องมาแล้ว: ใส่ซ้ำใน stderr = AI ได้ข้อความเดิมสองรอบ
}
async function nodeRun(cmd) { try { return await nodeRun1(cmd); } finally { KRUN.termEnd(); } }
async function nodeRun1(cmd) {
  if (IDE.local) return localRun(cmd);
  if (termCloud()) { const d = await cloudTerm(cmd); if (!d.away) return d; termOut(L4('เครื่องคลาวด์ยังไม่พร้อม รันในเบราว์เซอร์แทน', 'The cloud computer is not ready. Running it in the browser instead.') + '\n', 'muted'); }
  if (window.DEMO) { termOut(`$ ${cmdHead(cmd)}\nหน้าเดโมรันเทอร์มินัลไม่ได้ บนเว็บจริงใช้ได้\n`, 'err'); return { code: 1, stdout: '', stderr: 'หน้าเดโมรันเทอร์มินัลไม่ได้' }; }
  await saveNow(); showRun(true); runTab('term');
  termOut(`$ ${cmdHead(cmd)}\n`, 'cmd'); runSay.t = 'กำลังรัน...';
  try { await nodeFrame(); } catch (x) { termOut(x.message + '\n', 'err'); return { code: 1, stdout: '', stderr: x.message, away: true }; }
  const id = Math.random().toString(36).slice(2);
  const files = [...IDE.files.keys()].map(p => ({ path: p, content: content(p) }));

  const pid0 = IDE.pid, d = await new Promise(ok => { IDE.node.jobs.set(id, ok); IDE.node.f.contentWindow.postMessage({ id, cmd, files }, '*'); });
  if (IDE.pid !== pid0) return d;
  termOut(`[exit ${d.code}]\n`, d.code ? 'err' : 'muted'); runSay.t = '';
  const changed = (d.files || []).filter(f => PATH_OK(f.path) && f.path !== '.env' && content(f.path) !== f.content);
  const gone = (d.gone || []).filter(p => has(p)); // คำสั่งลบไฟล์ (rm / fs.rmSync) → ลบออกจากโปรเจกต์ด้วย
  if (changed.length) await writeFiles(changed);
  for (const p of gone) { await delFile(p).catch(() => {}); dropFile(p); } if (gone.length) refresh();
  if (changed.length || gone.length) termOut(`บันทึกเข้าโปรเจกต์: ${[...changed.map(f => f.path), ...gone.map(p => 'ลบ ' + p)].slice(0, 12).join(', ')}\n`, 'muted');
  return d;
}
// ---------- โฟลเดอร์ในเครื่อง (เปิดในแอป Kyber Harness): ไฟล์ในโปรเจกต์ = ไฟล์จริงในโฟลเดอร์ · RUN รันใน terminal ของเครื่อง ----------
// โปรเจกต์ยังอยู่บนเซิร์ฟเวอร์ครบ (ประวัติ เวอร์ชัน แชต เปิดจากมือถือได้) แอปเขียนตามลงเครื่อง และดึงไฟล์ที่แก้ด้วยโปรแกรมอื่นกลับขึ้นมาเมื่อกลับมาที่หน้าต่าง
const DESK = window.astraDesktop?.fs;
const lkey = () => 'p:' + IDE.pid;
const mirror = fn => { if (IDE.local) fn().catch(x => setStatus('เขียนไฟล์ลงเครื่องไม่ได้: ' + x.message, true)); };
const toDisk = files => mirror(() => DESK.write(lkey(), files.map(f => ({ path: f.path, content: f.content }))));
async function delFile(path) { await api(`/projects/${IDE.pid}/file?path=${encodeURIComponent(path)}`, { method: 'DELETE' }); mirror(() => DESK.remove(lkey(), path)); }
async function syncDisk(first) {
  if (!IDE.local || IDE.syncing || IDE.busy) return; IDE.syncing = true;
  try {
    await saveNow();
    const { files, skipped } = await DESK.scan(lkey()), disk = new Map(files.map(f => [f.path, f.content])), skip = new Set(skipped);
    const up = files.filter(f => !has(f.path) || content(f.path) !== f.content); // ใหม่/แก้ในเครื่อง → ขึ้นโปรเจกต์ (ในเครื่องชนะ)
    const gone = [...IDE.files.keys()].filter(p => !disk.has(p) && !skip.has(p)), delHere = IDE.seen ? gone.filter(p => IDE.seen.has(p)) : [];
    const down = gone.filter(p => !delHere.includes(p)); // มีในโปรเจกต์แต่ยังไม่มีในเครื่อง (เพิ่งเชื่อม / สร้างจากเครื่องอื่น) → เขียนลงเครื่อง ไม่ลบอะไรทิ้ง
    for (let i = 0; i < up.length; i += 40) await writeFiles(up.slice(i, i + 40), true);
    for (const p of delHere) { await api(`/projects/${IDE.pid}/file?path=${encodeURIComponent(p)}`, { method: 'DELETE' }); dropFile(p); }
    if (down.length) await DESK.write(lkey(), down.map(p => ({ path: p, content: content(p) })));
    IDE.seen = new Set([...disk.keys(), ...down]);
    if (delHere.length) refresh();
    if (first && skipped.length) toast(`ข้าม ${skipped.length} ไฟล์ในเครื่อง (ไบนารี / ใหญ่เกิน 500KB / เกิน 1,000 ไฟล์ หรือ 20MB) · ไฟล์ยังอยู่ในเครื่องครบ`);
    if (up.length || delHere.length) setStatus(`ซิงก์จากเครื่อง ${up.length + delHere.length} ไฟล์ ✓`);
  } catch (x) { setStatus('ซิงก์โฟลเดอร์ในเครื่องไม่ได้: ' + x.message, true); }
  finally { IDE.syncing = false; }
}
async function localRun(cmd) {
  if (await DESK.isServer(cmd.split('\n')[0])) return localServe(cmd);
  await saveNow(); showRun(true); runTab('term');
  termOut(`$ ${cmdHead(cmd)}\n`, 'cmd');
  if (cmd.includes('\n') && osName() === 'win') { const stderr = 'This is a Windows shell, so a heredoc (<<EOF) does not work here. Write the script to a file and run that file.'; termOut(stderr + '\n[exit 1]\n', 'err'); return { code: 1, stdout: '', stderr }; }
  runSay.t = 'กำลังรันในเครื่อง...';
  const d = await DESK.run(lkey(), cmd, o => { if (o.out) termOut(o.out); if (o.err) termOut(o.err, 'err', true); }).catch(x => ({ code: 1, stdout: '', stderr: x.message }));
  if (d.denied) termOut(d.stderr + '\n', 'err', true);
  termOut(`[exit ${d.code}]\n`, d.code ? 'err' : 'muted');
  runSay.t = '';
  await syncDisk(); // คำสั่งสร้าง/แก้ไฟล์ (build, format, codegen) → ขึ้นโปรเจกต์
  return d;
}
// dev server (npm run dev ฯลฯ): รันค้างเบื้องหลังในเครื่อง ไม่รอให้จบ · ผลลัพธ์ไหลเข้า Terminal · ปุ่ม 🌐 บนหัวจอ = เปิดพรีวิว / หยุด
async function localServe(cmd) {
  await saveNow(); showRun(true); runTab('term'); termOut(`$ ${cmd}  (รันเบื้องหลัง)\n`, 'cmd'); IDE.srvLog = '';
  const d = await DESK.serve(lkey(), cmd).catch(x => ({ code: 1, stderr: x.message }));
  if (d.stderr) { termOut(d.stderr + '\n', 'err', true); return { code: 1, stdout: '', stderr: d.stderr }; }
  const msg = d.running ? `เซิร์ฟเวอร์รันอยู่เบื้องหลัง${d.port ? ' ที่ http://localhost:' + d.port : ' (ยังไม่เห็นพอร์ตใน 20 วินาทีแรก)'} · เปิดพรีวิว/หยุดได้ที่ปุ่ม 🌐 ด้านบน` : 'เซิร์ฟเวอร์หยุดทำงานทันที ดู error ด้านบน';
  termOut(msg + '\n', d.running ? 'muted' : 'err'); srvUI();
  return { code: d.running ? 0 : 1, stdout: msg + '\n' + (IDE.srvLog || '').slice(-3000), stderr: '' };
}
async function srvUI() {
  const b = $('#srvb'); if (!b) return;
  const sv = IDE.local ? await DESK.serveInfo(lkey()).catch(() => null) : null; b.hidden = !sv;
  if (sv) b.innerHTML = `${ic('globe', 'sm')} ${sv.port ? ':' + sv.port : 'server'}`;
  b.onclick = async () => { const a = await sheetPick(`${sv.cmd}${sv.port ? ' · http://localhost:' + sv.port : ''}`, [...(sv.port ? [['open', 'เปิดพรีวิว']] : []), ['stop', 'หยุดเซิร์ฟเวอร์']]); if (a === 'open') DESK.preview(sv.port); if (a === 'stop') { await DESK.serveStop(lkey()); setTimeout(srvUI, 500); } };
}
if (DESK) {
  DESK.onServe?.(d => { if (!IDE.local || d.k !== lkey()) return; const t = d.out || d.err; if (t) { termOut(t, d.err ? 'err' : '', true); IDE.srvLog = ((IDE.srvLog || '') + t).slice(-20000); } if (d.port || d.exit != null) { if (d.exit != null) termOut(`[เซิร์ฟเวอร์หยุด exit ${d.exit}]\n`, 'muted'); srvUI(); } });
  DESK.onChanged?.(k => { if (IDE.local && k === lkey()) syncDisk(); }); // แก้ไฟล์ด้วยโปรแกรมอื่น → ขึ้นโปรเจกต์ทันที
}
async function linkLocal() {
  if (IDE.local) {
    IDE.local = await DESK.linked(lkey()).catch(() => IDE.local) || IDE.local;
    const a = await sheetPick(`เชื่อมกับโฟลเดอร์ในเครื่อง: ${IDE.local.path}`, [['open', 'เปิดโฟลเดอร์'], ['sync', 'ซิงก์ตอนนี้'], ...(IDE.local.auto ? [['auto', 'ปิดรันคำสั่งอัตโนมัติ (ตอนนี้เปิดอยู่ ยกเว้นคำสั่งอันตราย)']] : []), ['off', 'เลิกเชื่อม (ไฟล์ในเครื่องและในโปรเจกต์ยังอยู่ครบ)']]);
    if (a === 'auto') { await DESK.autoOff(lkey()); IDE.local.auto = false; toast('ปิดรันอัตโนมัติแล้ว ต่อไปจะถามทุกคำสั่ง'); }
    if (a === 'open') DESK.open(lkey()); if (a === 'sync') syncDisk(true);
    if (a === 'off') { DESK.unwatch(lkey()); DESK.serveStop(lkey()); await DESK.unlink(lkey()); IDE.local = null; IDE.seen = null; localUI(); toast('เลิกเชื่อมโฟลเดอร์แล้ว'); }
    return;
  }
  const l = await DESK.link(lkey()); if (!l) return;
  IDE.local = l; IDE.seen = null; localUI(); DESK.watch(lkey()); toast(`เชื่อม ${l.name} แล้ว · ไฟล์ในเครื่องจะทับไฟล์ชื่อเดียวกันในโปรเจกต์`, 'ok'); await syncDisk(true);
}
function localUI() { const b = $('#localb'); if (b) { b.hidden = !DESK; b.innerHTML = `${ic('folder', 'sm')} ${IDE.local ? esc(IDE.local.name) : 'โฟลเดอร์ในเครื่อง'}`; b.classList.toggle('blue', !!IDE.local); b.classList.toggle('out', !IDE.local); } }
const sheetPick = (title, opts) => new Promise(ok => { sheet(title, opts.map(([k, t]) => `<button type="button" class="opt" data-v="${k}">${esc(t)}</button>`).join(''), (d, close) => d.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { close(); ok(b.dataset.v); })); }); // ปิดแผ่นโดยไม่เลือก = ไม่ทำอะไร
if (DESK) addEventListener('focus', () => { if (IDE.local && document.querySelector('.ide')) syncDisk(); });
const PATH_OK = p => p && !p.startsWith('node_modules/') && p.length < 200;
// AI สั่ง RUN: ใช้การแก้ไขของข้อความนั้นก่อน แล้วรัน แล้วส่งผลกลับให้ AI
// AI สั่งสร้างรูปด้วยบรรทัด `IMAGE <คำบรรยาย> -> images/ชื่อ.jpg` → เรียก /api/image สร้างรูป ย่อ เก็บเป็นไฟล์ในโปรเจกต์ แล้วส่งผลกลับให้ AI ใส่ลงโค้ดต่อเอง
const IMG_LINE = /^[\u2063 \t]*IMAGE[ \t]+(.+?)[ \t]*(?:->|→)[ \t]*(\S+)[ \t]*$/gm;
const imagesOf = text => [...bareText(text).matchAll(IMG_LINE)].map(m => {
  let path = m[2].replace(/^[`'"]|[`'",.]+$/g, '').replace(/^\/+/, '').replace(/[^\w./-]/g, '_').replace(/\.\./g, '_');
  if (!path.includes('/')) path = 'images/' + path;
  return { prompt: m[1].trim().slice(0, 1500), path: path.replace(/\.\w+$/, '') + '.jpg' };
}).slice(0, 2);
async function imagesForAI(msg, list) {
  msg.imgdone = true; drawAI();
  let text = '[ผลการสร้างรูป]'; const g = IDE.gen, pid = IDE.pid;
  for (const it of list) {
    if (IDE.gen !== g) return; setStatus('กำลังสร้างรูป ' + it.path + '...');
    try {
      const r = await api('/image', { method: 'POST', body: { prompt: it.prompt, inline: true } });
      const sm = await shrinkImage(r.src); await writeFiles([{ path: it.path, content: sm.data }], false, pid);
      if (r.usage) { me.usage = r.usage; setLim(r.usage); }
      text += `\n\nสร้างแล้ว: ${it.path} (${sm.w}x${sm.h}px, ~${Math.round(sm.data.length / 1365)}KB) ใช้ใน HTML ด้วย <img src="${it.path}"> หรือใน CSS ด้วย url(${it.path})`;
    } catch (x) { text += `\n\nสร้าง ${it.path} ไม่สำเร็จ: ${x.message}`; }
  }
  if (IDE.gen !== g) return;
  setStatus('บันทึกแล้ว ✓'); IDE.round = (IDE.round ?? 0) + 1; setPane('ai');
  IDE.applyNext = true;
  if (IDE.round <= 5) await codeSend({ text: text + '\n\nใส่รูปลงในโค้ดตามที่ต้องการ แล้วสรุปสั้นๆ ถ้าสร้างรูปไม่สำเร็จให้ใช้ CSS หรือ SVG แทน' });
}
const runCut = s => s.length > 60000 ? s.slice(0, 20000) + '\n…(ตัดกลาง)…\n' + s.slice(-40000) : s; // เซิร์ฟเวอร์ย่อต่อให้เหลือ error กับสรุป (src/logs.js)
// หลัง AI แก้ไฟล์: โปรเจกต์มี scripts.test → รัน npm test เอง ไม่ผ่านส่งผลให้ AI แก้ (สูงสุด 2 รอบต่อคำสั่ง) · true = รันแล้ว
async function autoTest() {
  let ts = ''; try { ts = JSON.parse(IDE.files.get('package.json') || '{}').scripts?.test || ''; } catch { /* package.json พัง */ }
  if (!ts || /no test specified/.test(ts) || (IDE.round ?? 0) >= 2) return false;
  const g = IDE.gen; setStatus('กำลังรัน npm test...'); const d = await nodeRun('npm test').catch(x => ({ code: 1, stderr: x.message })); if (IDE.gen !== g) return true;
  if (d.away) { setStatus(L4('บันทึกแล้ว · ยังรันเทสต์ไม่ได้ตอนนี้', 'Saved · tests could not run right now')); return false; } // ไม่ได้รัน ไม่ใช่เทสต์ไม่ผ่าน: ห้ามส่งให้ AI แก้
  if (d.code === 0) { setStatus('เทสต์ผ่าน ✓'); toast('npm test ผ่าน ✓', 'ok'); return true; }
  const was = await failedBefore('npm test', d); if (IDE.gen !== g) return true; if (was.all) { setStatus('บันทึกแล้ว ✓'); toast(L4(`เทสต์ที่ไม่ผ่าน ${was.old.length} ข้อพังอยู่ก่อนแก้ครั้งนี้แล้ว`, `${was.old.length} failing ${was.old.length === 1 ? 'test was' : 'tests were'} already failing before this change`)); return true; }
  const out = (d.stdout || '') + (d.stderr ? '\n[stderr]\n' + d.stderr : ''); IDE.round = (IDE.round ?? 0) + 1; setPane('ai');
  await codeSend({ text: `[ผลการรันเทสต์อัตโนมัติ]\n$ npm test\n(exit ${d.code})\n${runCut(out) || '(ไม่มีผลลัพธ์)'}${oldNote(was)}\n\nเทสต์ไม่ผ่าน แก้โค้ดให้ผ่าน (ห้ามแก้หรือลบเทสต์เพื่อให้ผ่าน เว้นแต่เทสต์ผิดจริง) แล้วสรุปสั้นๆ` });
  return true;
}
// เทสต์ไม่ผ่าน: รันคำสั่งเดิมกับไฟล์ก่อนแก้ (IDE.base) เงียบ ๆ ในเบราว์เซอร์ แล้วบอก AI ว่าข้อไหนพังอยู่ก่อนแล้ว · { old: [ชื่อ], all: พังมาก่อนทุกข้อ }
const TEST_CMD = /\bnode\b[^\n;&|]*--test\b|\bnpm\s+(?:run\s+)?t(?:est)?\b/, testFails = t => new Set(String(t).replace(/\u001b\[[\d;]*m/g, '').split('\n').map(l => /^\s*(?:✖|not ok \d+ -)\s+(?!failing tests)(.+?)(?:\s+\([\d.]+ms\))?\s*$/.exec(l)?.[1]).filter(Boolean));
async function failedBefore(cmd, d) {
  const now = testFails((d.stdout || '') + '\n' + (d.stderr || '')), base = IDE.base, none = { old: [], all: false }; if (!d.code || !now.size || !base?.size || !TEST_CMD.test(cmd) || IDE.local || termCloud() || !IDE.node) return none;
  const files = [...IDE.files.keys()].filter(p => base.get(p) !== null).map(p => ({ path: p, content: base.has(p) ? base.get(p) : content(p) })); for (const [p, c] of base) if (c !== null && !IDE.files.has(p)) files.push({ path: p, content: c });
  const id = Math.random().toString(36).slice(2), text = await new Promise(ok => { const job = x => ok(job.text || (x.stdout || '') + (x.stderr || '')); job.quiet = true; job.text = ''; IDE.node.jobs.set(id, job); setTimeout(() => { if (IDE.node?.jobs.delete(id)) ok(''); }, 20000); IDE.node.f.contentWindow.postMessage({ id, cmd, files }, '*'); });
  const was = testFails(text), old = [...now].filter(x => was.has(x)); return { old, all: old.length === now.size };
}
const oldNote = b => b.old.length ? `\n\nพังอยู่ก่อนแก้ครั้งนี้แล้ว ${b.old.length} ข้อ (ไม่ได้เกิดจากงานนี้ ไม่ต้องแก้ถ้าผู้ใช้ไม่ได้ขอ): ${b.old.slice(0, 20).join(' · ')}` : '';
async function runForAI(msg, cmds) {
  const g = IDE.gen, bad = await applyChanges(changesOf(msg.content, undefined, activeRef()), msg); if (IDE.gen !== g) return;
  if (bad.length) { drawAI(); return feedBack(bad); } // ไฟล์พัง: ไม่รันคำสั่ง ส่งกลับให้ AI แก้ก่อน
  msg.ran = true; drawAI();
  let text = '[ผลการรันคำสั่ง]';
  for (const cmd of cmds) { const d = await nodeRun(cmd); if (IDE.gen !== g) return; const was = await failedBefore(cmd, d); text += `\n\n$ ${cmdHead(cmd)}\n(exit ${d.code})\n${runCut((d.stdout || '') + (d.stderr ? '\n[stderr]\n' + d.stderr : '')) || '(ไม่มีผลลัพธ์)'}${oldNote(was)}`; if (IDE.gen !== g) return; }
  IDE.round = (IDE.round ?? 0) + 1; setPane('ai');
  if (IDE.round <= (IDE.agent ? 12 : 5)) await codeSend({ text: text + '\n\nดูผลแล้วแก้ต่อถ้ายังมีปัญหา ถ้าผ่านแล้วให้สรุปสั้นๆ' });
}

// ---------- AI: ปุ่มด้านล่างแบบเดียวกับหน้าแชต ----------
document.addEventListener('kyber:mst', () => { if (document.querySelector('#cmodel')) cUI(); }); // สถิติโมเดลโหลดเสร็จ: วาดป้ายใหม่เฉพาะตอนเปิดหน้าโปรเจกต์ (หน้ารายการโปรเจกต์ไม่มีช่องเลือกโมเดล)
// ---------- ที่ทำงานของ AI ในหน้า Code: ในเบราว์เซอร์ (ค่าเริ่มต้น) · Kyber Cloud (Agent รัน npm / python / git ได้จริงในเครื่องแยก) ----------
const codeCloudOk = () => cloudOk() || !!me?.plan?.agent || me?.role === 'admin';
// เลือกได้ตอนเริ่ม session เท่านั้น: หน้าเริ่มโปรเจกต์ = การ์ด (เบราว์เซอร์ · คอมของฉัน · Kyber Cloud) · ในโปรเจกต์ session ว่าง = การ์ดเล็ก
// ส่งข้อความแรกแล้ว = ป้ายมีกุญแจ แตะ = เริ่ม session ใหม่ในโปรเจกต์นี้ (เลือกพาบริบทไปได้)
const codeLocked = () => !!(IDE.msgs?.length || IDE.chatId || IDE.busy);
function codeEnvDraw(pickSel, badgeSel, set, inProject) {
  const pick = $(pickSel); if (!pick) return;
  if (inProject && IDE.chatId && !IDE.cloudJob && IDE.cloud) IDE.cloud = false; // session เดิมที่ทำในเบราว์เซอร์ (มีประวัติแชต) = เบราว์เซอร์เสมอ
  if (IDE.cloud && !codeCloudOk()) IDE.cloud = false;
  const locked = inProject && codeLocked(), cur = IDE.cloud ? 'cloud' : 'web', badge = badgeSel && $(badgeSel);
  if (badge) badge.innerHTML = locked ? envBadgeHTML(cur, badgeSel.slice(1) + 'b') : '';
  pick.hidden = locked; pick.innerHTML = locked ? '' : envCardsHTML(cur, inProject ? ['web', 'cloud'] : ['web', 'pc', 'cloud'], {}, codeCloudOk);
  if (!locked) bindEnvCards(pick, k => { if (k === 'pc') return DESK ? openLocal() : null; set(k === 'cloud'); }, codeCloudOk);
  else badge.firstElementChild.onclick = () => envNewSheet(cur, ['web', 'cloud'], async (k, carry) => {
    if (IDE.busy) return toast('งานใน session นี้ยังทำอยู่ รอให้เสร็จหรือกดหยุดก่อนเริ่ม session ใหม่', 'bad');
    const text = carry ? carryText(IDE.msgs) : '';
    setUrl(`/code?p=${IDE.pid}&s=new`); await openSession('new'); sessionsChanged();
    IDE.cloud = k === 'cloud'; localStorage.setItem('ccloud', IDE.cloud ? '1' : '0'); cUI();
    if (text) prefill('#ct', text);
  }, '', codeCloudOk);
}
/** งานนี้ต้องทำใน Cloud: session ที่ทำในเบราว์เซอร์ไปแล้วเปิด session ใหม่ ข้อความที่พิมพ์ไว้ตามไปด้วย */
async function codeToCloud(text) {
  if (codeLocked()) { setUrl(`/code?p=${IDE.pid}&s=new`); await openSession('new'); sessionsChanged(); }
  IDE.cloud = true; localStorage.setItem('ccloud', '1'); cUI(); prefill('#ct', text);
}
const codeEnvRedraw = () => codeEnvDraw('#cpick', '#cenvw', on => { IDE.cloud = on; localStorage.setItem('ccloud', on ? '1' : '0'); cUI(); }, true);
const cloudModel = () => laneId(me.models.find(m => m.id === +$('#cmodel')?.value)) || 0; // งานคลาวด์รับเฉพาะ id: เปิด Ultra fast ไว้ก็ส่ง id ของช่องนั้น
function cUI() {
  codeEnvRedraw();
  const m = me.models.find(x => x.id === +$('#cmodel').value) || startModel();
  if (!UI1) $('#cmdl').innerHTML = mdlHTML(m);
  const mw = $('#cmwarn'); if (mw) mw.innerHTML = modelWarnHTML(m, { harness: true, sel: '#cmodel' }); // หน้าโค้ด = งาน Harness เสมอ
  const efs = modelEfforts(m);
  $('#ceff').hidden = !efs.length;
  $('#ceffort').value = effortFor(m, $('#ceffort').value);
  effChip($('#ceff'), $('#ceffort').value); effChip($('#beff'), $('#ceffort').value); if (UI1) { const f = V1.pickFace(m, $('#ceffort').value); $('#cmdl').innerHTML = f.mdl; $('#ceff').innerHTML = f.eff; }
  $('#bmdl').innerHTML = $('#cmdl').innerHTML; $('#beff').hidden = !efs.length; // แถบสั่งเร็วใช้ค่าเดียวกับกล่อง AI
  $('#cflags').innerHTML = advBar(m) + chkBar(m)
    + (/\bopus\b(?!.*\beco\b)/i.test(m?.name || '') ? `<button type="button" class="flag${localStorage.getItem('smart') === '1' ? ' on' : ''}" data-flag="smart" title="Opus วางแผนและตรวจ · ChatGPT 6.2 Sol ลงมือแก้ไฟล์ · ประหยัดลิมิตในงานหลายรอบ">${ic('sparkles', 'sm')}Smart ${localStorage.getItem('smart') === '1' ? 'เปิด' : 'ปิด'}</button>` : '')
    + (IDE.bgJob ? `<button type="button" class="flag agent-on" data-flag="bgagent" title="Agent กำลังทำงานบนเซิร์ฟเวอร์ · แตะเพื่อดู">${ic('server', 'sm')}${IDE.bgJob.role === 'lead' ? `ทีม Agent · ${AG_LABEL[IDE.bgJob.status]} · เสร็จ ${(IDE.bgJob.team || []).filter(k => k.role === 'worker' && !['waiting', 'queued', 'running', 'stopping'].includes(k.status)).length}/${(IDE.bgJob.team || []).filter(k => k.role === 'worker').length}` : `Agent ทำงานอยู่ · รอบ ${IDE.bgJob.rounds}/20`}</button>` : '')
    + (IDE.agent ? `<button type="button" class="flag agent-on" data-flag="agent" title="โหมด Agent เปิดอยู่: ทำงานต่อเนื่องได้ถึง 20 รอบ · แตะเพื่อปิด">${ic('sparkles', 'sm')}Agent ON</button>` : '')
    + (IDE.skills.length && _skillsCache ? IDE.skills.map(id => { const sk = _skillsCache.find(x => x.id === id); return sk ? `<button type="button" class="flag" data-flag="sk" data-sid="${id}">${ic('sparkles', 'sm')}${esc(sk.name)}${ic('x', 'sm')}</button>` : ''; }).join('') : '')
    + (IDE.mcps.length && _mcpCache ? IDE.mcps.map(id => { const mc = _mcpCache.find(x => x.id === id); return mc ? `<button type="button" class="flag" data-flag="mc" data-mid="${id}">${ic('server', 'sm')}${esc(mc.name)}${ic('x', 'sm')}</button>` : ''; }).join('') : '');
}
function setOpt(k, on) { localStorage.setItem(k, on ? '1' : '0'); if (k === 'auto') IDE.autoMode = on; else IDE.autoApply = on; }
// สมาชิกโปรเจกต์: เจ้าของเชิญ/ลบได้ · สมาชิกกดออกจากโปรเจกต์ได้ · แก้ไฟล์เดียวกันพร้อมกัน = บันทึกหลังสุดชนะ
// Agent เบื้องหลัง: ส่งงานให้เซิร์ฟเวอร์ทำเองทั้งชุด (ปิดแอปได้) · ดูสถานะ/หยุด/โหลดไฟล์ใหม่
const AG_LABEL = { queued: 'รอคิว', running: 'กำลังทำงาน', stopping: 'กำลังหยุด', done: 'เสร็จแล้ว', stopped: 'หยุดแล้ว', limit: 'หยุดเพราะลิมิต', failed: 'ไม่สำเร็จ', timeout: 'หมดเวลา', waiting: 'รอคิว (ไฟล์ชนกัน)', team: 'ทีมกำลังทำงาน', reviewing: 'กำลังตรวจรวม', plan: 'รอยืนยันแผน', planned: 'ในแผน' };
const agBusy = j => ['queued', 'running', 'stopping', 'team', 'reviewing', 'plan'].includes(j?.status);
const AG_ROLE = { worker: 'ลูกทีม', review: 'ผู้ตรวจ' };
// แผงทีม: ลูกทีมแต่ละตัว (สถานะ, ไฟล์, รอบ) + หยุดรายตัว
// แผนของหัวหน้ารอยืนยัน: แก้ชื่อ/คำสั่ง/ไฟล์ หรือเอางานย่อยออก แล้วกดเริ่มทีม
const planForm = j => `<p class="sheet-msg"><b>หัวหน้าแบ่งงานเสร็จแล้ว รอคุณยืนยัน</b><br><small class="muted">${esc(j.prompt.slice(0, 120))}</small></p><div id="agplan" data-id="${j.id}">${(j.team || []).filter(k => k.status === 'planned').map(k => { const p = JSON.parse(k.plan || '{}'); return `<div class="mem tm" style="display:block" data-k="${k.id}"><label class="sw-row" style="margin:0 0 6px"><span class="sw"><input type="checkbox" data-keep checked><span></span></span><input data-title value="${esc(p.title || '')}" maxlength="80" style="flex:1"></label><textarea data-prompt rows="3" maxlength="4000">${esc(p.prompt || '')}</textarea><input data-files value="${esc(JSON.parse(k.scope || '[]').join(', '))}" placeholder="ไฟล์ที่แก้ได้ คั่นด้วย ," style="margin-top:6px"></div>`; }).join('')}</div><div class="row"><button type="button" class="btn blue" id="agstart">เริ่มทีม</button><button type="button" class="btn red sm" id="agx">ยกเลิกแผน</button></div>`;
const mName = id => me.models.find(x => x.id === id)?.name || 'โมเดล #' + id;
const agModels = () => me.models.filter(x => !['image', 'embedding'].includes(x.provider) && !x.wallet);
// ห้องทำงานแบบการ์ตูน (isometric): หัวหน้า + ลูกทีม + ผู้ตรวจ นั่งโต๊ะของตัวเอง · กำลังทำ = พิมพ์ + บับเบิลสถานะ · เสร็จ = ✓ · รอ = zzz
const AG_SKIN = ['#f2c9a0', '#e0ac7e', '#c68b5e', '#f5d3b5', '#d9a273', '#eabf94', '#b97d52'], AG_HAIR = ['#2b2b33', '#6b3e26', '#1d1d22', '#a0522d', '#3a2a1a', '#d4a24c', '#4a3020'], AG_SHIRT = ['#3b82f6', '#22c55e', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#ef4444'];
function agStage(j) {
  const crew = [{ role: 'lead', title: 'หัวหน้าทีม', status: j.role === 'lead' ? (j.team?.length ? (j.status === 'reviewing' ? 'done' : 'idle') : 'running') : j.status, doing: j.role === 'lead' ? (j.team?.length ? '' : j.doing || 'กำลังวางแผน') : j.doing, model_id: j.model_id }, ...(j.team || [])].slice(0, 7);
  // จุดวางโต๊ะบนพื้นแบบ isometric (หัวหน้าอยู่หลังสุดตรงกลาง)
  const spots = [[180, 92], [96, 128], [264, 128], [138, 160], [222, 160], [60, 176], [300, 176]];
  const iso = (x, y, w, d, h, top, l, r) => `<path d="M${x} ${y - h}l${w} ${w / 2}l${-d} ${d / 2}l${-w} ${-w / 2}z" fill="${top}"/><path d="M${x - d} ${y - h + d / 2}l${w} ${w / 2}v${h}l${-w} ${-w / 2}z" fill="${l}"/><path d="M${x + w - d} ${y - h + w / 2 + d / 2}l${d} ${-d / 2}v${h}l${-d} ${d / 2}z" fill="${r}"/>`;
  const person = (k, i) => {
    const [x, y] = spots[i], on = ['running', 'queued', 'reviewing'].includes(k.status), done = ['done'].includes(k.status), sleep = !on && !done;
    return `<g class="ag-p ${on ? 'on' : done ? 'done' : 'zz'}" transform="translate(${x} ${y})" style="--d:${i * 0.17}s">
      <g transform="translate(0 -27)">
        <rect x="-6" y="8" width="12" height="13" rx="5" fill="${AG_SHIRT[i]}"/>
        <circle cx="0" cy="2" r="7.5" fill="${AG_SKIN[i]}"/><path d="M-7.6 1a7.6 7.6 0 0 1 15.2 0q-3-4-7.6-4t-7.6 4z" fill="${AG_HAIR[i]}"/>
        ${sleep ? '<path d="M-3.4 3h2M1.6 3h2" stroke="#333" stroke-width="1" stroke-linecap="round"/>' : '<circle cx="-2.4" cy="3" r=".9" fill="#222"/><circle cx="2.6" cy="3" r=".9" fill="#222"/>'}
        ${done ? '<path d="M-1.5 5.6q1.5 1.4 3 0" stroke="#222" stroke-width=".8" fill="none"/>' : ''}
        <g class="arm"><rect x="-10" y="13" width="8" height="3.2" rx="1.6" fill="${AG_SHIRT[i]}"/></g><g class="arm r"><rect x="2" y="13" width="8" height="3.2" rx="1.6" fill="${AG_SHIRT[i]}"/></g>
      </g>
      ${iso(-5, 4, 30, 20, 12, '#a0714a', '#7d5636', '#664429')}
      <g transform="translate(-24 -16)"><rect x="0" y="0" width="13" height="9" rx="1.5" fill="#1e293b"/><rect class="scr" x="1.5" y="1.4" width="10" height="6.2" rx="1" fill="${on ? '#60a5fa' : '#334155'}"/></g>
      ${done ? '<g transform="translate(13 -44)"><circle r="6" fill="#22c55e"/><path d="M-2.6 0l1.8 1.9 3.4-3.6" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>' : ''}
      ${sleep ? '<text class="zzz" x="8" y="-38" font-size="9" fill="#94a3b8">z z</text>' : ''}
    </g>`;
  };
  const bubbles = crew.map((k, i) => { const [x, y] = spots[i], on = ['running', 'queued', 'reviewing'].includes(k.status); const t = on ? (k.doing || (k.role === 'review' ? 'กำลังตรวจรวม' : 'กำลังทำงาน')) : k.status === 'done' ? 'เสร็จแล้ว' : k.status === 'waiting' ? 'รอคิว' : ''; return t ? `<span class="ag-b ${on ? 'on' : ''}" style="left:${x / 3.6}%;top:${(y - 44) / 2.3}%" title="${esc((k.title || '') + ' · ' + t)}">${esc(t.length > 34 ? t.slice(0, 33) + '…' : t)}</span>` : ''; }).join('');
  return `<div class="ag-stage" role="img" aria-label="ภาพทีม Agent กำลังทำงาน"><svg viewBox="0 0 360 230" aria-hidden="true">
      <path d="M180 40l170 85-170 85-170-85z" fill="#efe6d8"/><path d="M180 40l170 85-170 85-170-85z" fill="url(#agfl)" opacity=".35"/>
      <path d="M10 125V50L180 -35v75z" fill="#e4dccf"/><path d="M350 125V50L180 -35v75z" fill="#d8cfc1"/>
      <path d="M232 18l64 32v34l-64-32z" fill="#9cc3e6" opacity=".7"/><path d="M232 18l64 32M264 34v34" stroke="#fff" stroke-width="1.4"/>
      <g transform="translate(70 34)"><circle r="9" fill="#fff" stroke="#8b8478"/><path class="clk" d="M0 0v-6" stroke="#333" stroke-width="1.3" stroke-linecap="round"/><path d="M0 0h4" stroke="#333" stroke-width="1.3"/></g>
      <g transform="translate(118 30)"><path d="M0 0l26 13v16L0 16z" fill="#7c5a3d"/><path d="M3 4l6 3v9l-6-3zM11 8l5 2.5v9L11 17zM18 11.5l5 2.5v9l-5-2.5z" fill="#c084fc"/></g>
      <g transform="translate(330 150)"><path d="M-6 0h12l-2 12h-8z" fill="#c2410c"/><circle cx="0" cy="-6" r="8" fill="#16a34a"/><circle cx="-6" cy="-12" r="5" fill="#22c55e"/><circle cx="6" cy="-13" r="5" fill="#15803d"/></g>
      <defs><pattern id="agfl" width="24" height="12" patternUnits="userSpaceOnUse"><path d="M0 6l12-6 12 6-12 6z" fill="none" stroke="#bfae96" stroke-width=".6"/></pattern></defs>
      ${crew.map(person).join('')}
    </svg>${bubbles}</div>`;
}
// ลิมิตเดือนที่งานนี้ใช้ไปแล้ว (อัปเดตทุกครั้งที่ดึงสถานะ ระหว่าง Agent ยังทำอยู่)
const agUsed = j => j?.used_pct > 0 ? ` · ใช้ลิมิตเดือนไป <b class="ag-used">${j.used_pct < 0.1 ? '<0.1' : j.used_pct}%</b>` : '';
const teamRows = j => (j.team || []).map(k => `<div class="mem tm"><span><b>${AG_ROLE[k.role] || k.role}</b> ${esc(k.role === 'review' ? 'ตรวจรวมผลงาน' : k.title)}<br><small class="muted">${AG_LABEL[k.status] || k.status}${k.rounds ? ' · ' + k.rounds + ' รอบ' : ''}${k.used_pct > 0 ? ` · ${k.used_pct < 0.1 ? '<0.1' : k.used_pct}%` : ''} · ${esc(mName(k.model_id))}${k.scope ? ' · ' + esc(JSON.parse(k.scope).join(', ')) : ''}</small>${k.doing && ['running', 'queued'].includes(k.status) ? `<br><small class="ag-doing">${esc(k.doing)}</small>` : ''}</span>${['queued', 'running'].includes(k.status) ? `<button type="button" class="btn out sm" data-agstop="${k.id}">หยุด</button>` : ''}</div>`).join('');
async function bgAgentSheet() {
  if (!me.plan.paid) return toast('Agent เบื้องหลังใช้ได้กับแพลนที่ชำระเงิน', 'bad');
  let timer = 0;
  const draw = async d => {
    const jobs = await api('/agent?project=' + IDE.pid).catch(() => []), busy = jobs.find(agBusy), box = d.querySelector('.sheet-b'); if (!box) return clearInterval(timer);
    if (busy?.status === 'plan' && box.querySelector(`#agplan[data-id="${busy.id}"]`)) return; // กำลังแก้แผน: ไม่วาดทับ
    if (!busy && box.querySelector('#agp')) return; // ฟอร์มสั่งงานเปิดอยู่: ไม่วาดทับทุก 5 วิ (ข้อความ/สวิตช์ที่เลือกจะหาย)
    const m = $('#cmodel')?.value;
    box.innerHTML = `<div class="sheet-form">
      ${busy?.status === 'plan' ? planForm(busy) : busy ? `<p class="sheet-msg"><b>${AG_LABEL[busy.status]}</b>${busy.role === 'lead' ? (busy.team?.length ? ` · ทีม ${busy.team.filter(k => k.role === 'worker').length} ตัว` : ' · หัวหน้ากำลังแบ่งงาน') : ` · รอบที่ ${busy.rounds}/20`}${agUsed(busy)}<br><small class="muted">${esc(busy.prompt.slice(0, 120))}</small></p>${agStage(busy)}${busy.role !== 'lead' && busy.doing ? `<p class="ag-doing">${ic('sparkles', 'sm')} ${esc(busy.doing)}</p>` : ''}${teamRows(busy)}<button type="button" class="btn red sm" id="agx">${busy.role === 'lead' ? 'หยุดทั้งทีม' : 'หยุดงานนี้'}</button>`
        : `<textarea id="agp" rows="4" maxlength="4000" placeholder="อธิบายงานให้ละเอียด เช่น ทำหน้า Contact พร้อมฟอร์ม ใส่ลิงก์ในเมนู และปรับสไตล์ให้เข้ากับหน้าแรก"></textarea>
           <label class="sw-row"><span class="sw"><input type="checkbox" id="agteam"><span></span></span> ทีม Agent: หัวหน้าแบ่งงาน ลูกทีมทำพร้อมกันสูงสุด 5 ตัว แล้วตรวจรวม เหมาะกับงานใหญ่หลายไฟล์</label>
           <div id="agms" class="form2" hidden><div><label>โมเดลหัวหน้า (วางแผน + ตรวจรวม)</label><select id="aglead">${agModels().map(x => `<option value="${x.id}" ${x.id === +m ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div><div><label>โมเดลลูกทีม</label><select id="agwork"><option value="">อัตโนมัติ (ถูกและเร็ว เช่น DeepSeek 4.1 Flash)</option>${agModels().map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></div></div><label class="sw-row" id="agcfw"><span class="sw"><input type="checkbox" id="agconfirm" checked><span></span></span> ให้ฉันตรวจแผนก่อนเริ่ม (ปิดถ้าจะสั่งแล้วปิดแอปเลย)</label>${pushOK() && Notification.permission !== 'denied' ? '<label class="sw-row"><span class="sw"><input type="checkbox" id="agpush" checked><span></span></span> แจ้งเตือนเข้ามือถือเมื่อเสร็จ</label>' : ''}<p class="muted" id="agest" style="margin:0;font-size:13px"></p><button type="button" class="btn blue" id="agg">เริ่มให้ Agent ทำ</button><p class="muted" style="margin:0;font-size:12.5px">ใช้โมเดลและระดับการคิดที่เลือกอยู่ · ใช้ลิมิตแพลนตามจริง · แก้ไขย้อนกลับได้จาก "ประวัติโปรเจกต์"</p>`}
      ${jobs.filter(j => !agBusy(j)).slice(0, 4).map(j => `<div class="mem tm" style="display:block"><b>${AG_LABEL[j.status] || j.status}</b> · ${j.rounds} รอบ${agUsed(j)} · ${when(j.created_at)}<br><small class="muted">${esc(j.prompt.slice(0, 100))}</small>${j.summary ? `<br><small>${esc(j.summary.slice(0, 220))}</small>` : ''}${j.chat_id ? ` <a href="/chat?id=${j.chat_id}">ดูรายละเอียด</a>` : ''}${['stopped', 'limit', 'timeout', 'failed'].includes(j.status) && !busy && j.role !== 'research' ? ` <button type="button" class="btn out sm" data-agres="${j.id}">ทำต่อจากที่หยุด</button>` : ''}</div>`).join('')}
    </div>`;
    box.querySelector('#agg')?.addEventListener('click', async e => {
      const typed = box.querySelector('#agp').value.trim(); if (typed.length < 10) return toast('อธิบายงานให้ละเอียดขึ้นอีกหน่อย', 'bad');
      e.target.disabled = true; const prompt = (await clarifyRun(box.querySelector('.sheet-form'), 'agent', typed, { project_id: IDE.pid }))?.slice(0, 4000); if (prompt == null) { e.target.disabled = false; return; } if (box.querySelector('#agpush')?.checked) pushState().then(on => on || enablePush()).catch(x => toast(x.message, 'bad')); await saveNow();
      const team = box.querySelector('#agteam')?.checked, lead = team ? +box.querySelector('#aglead').value : +m; // ระดับความคิดตามโมเดลที่ทำงานจริง: หัวหน้าทีมอาจไม่ใช่โมเดลที่เปิดอยู่
      try { await api('/agent', { method: 'POST', body: { project_id: IDE.pid, model_id: lead, worker_model_id: team ? +box.querySelector('#agwork').value || null : null, effort: effortFor(me.models.find(x => x.id === lead), $('#ceffort')?.value || ''), prompt, team: box.querySelector('#agteam')?.checked, confirm: box.querySelector('#agconfirm')?.checked, check: chkBody() } }); toast('ส่งงานให้ Agent แล้ว ปิดแอปได้เลย จะอีเมลเมื่อเสร็จ', 'ok'); agWatch(); draw(d); } catch (x) { toast(x.message, 'bad'); e.target.disabled = false; }
    });
    const est = async () => { const el = box.querySelector('#agest'); if (!el) return; const team = box.querySelector('#agteam').checked; const r = await api('/agent/estimate', { method: 'POST', body: { project_id: IDE.pid, team, model_id: team ? +box.querySelector('#aglead').value : +m, worker_model_id: team ? +box.querySelector('#agwork').value || null : null } }).catch(() => null); el.textContent = r?.ok ? `ประเมินคร่าวๆ: ใช้ประมาณ ${r.low}–${r.high}% ของลิมิตเดือน (ขึ้นกับความยากของงาน)` : ''; };
    const tg = box.querySelector('#agteam'); if (tg) { tg.onchange = () => { box.querySelector('#agms').hidden = !tg.checked; est(); }; box.querySelector('#aglead').onchange = box.querySelector('#agwork').onchange = est; est(); } // เปิดทีม = เลือกโมเดลหัวหน้า/ลูกทีมได้
    box.querySelectorAll('[data-agres]').forEach(b => b.onclick = async () => { b.disabled = true; try { await saveNow(); await api(`/agent/${b.dataset.agres}/resume`, { method: 'POST' }); toast('สั่งทำต่อแล้ว ปิดแอปได้', 'ok'); agWatch(); draw(d); } catch (x) { toast(x.message, 'bad'); b.disabled = false; } });
    box.querySelector('#agx')?.addEventListener('click', async () => { await api(`/agent/${busy.id}/stop`, { method: 'POST' }).catch(() => {}); draw(d); });
    box.querySelector('#agstart')?.addEventListener('click', async e => {
      const tasks = [...box.querySelectorAll('#agplan [data-k]')].filter(r => r.querySelector('[data-keep]').checked).map(r => ({ id: +r.dataset.k, title: r.querySelector('[data-title]').value, prompt: r.querySelector('[data-prompt]').value, files: r.querySelector('[data-files]').value }));
      e.target.disabled = true; try { const r = await api(`/agent/${busy.id}/start`, { method: 'POST', body: { tasks } }); toast(`เริ่มทีม ${r.tasks} งานแล้ว ปิดแอปได้`, 'ok'); box.innerHTML = ''; agWatch(); draw(d); } catch (x) { toast(x.message, 'bad'); e.target.disabled = false; }
    });
    box.querySelectorAll('[data-agstop]').forEach(b => b.onclick = async () => { await api(`/agent/${b.dataset.agstop}/stop`, { method: 'POST' }).catch(() => {}); draw(d); });
  };
  sheet('Agent บนเซิร์ฟเวอร์', '<p class="muted">กำลังโหลด...</p>', d => { draw(d); timer = setInterval(() => draw(d), 5000); new MutationObserver((_, o) => { if (!document.contains(d)) { clearInterval(timer); o.disconnect(); } }).observe(document.body, { childList: true }); });
}
// Agent บนคลาวด์: สั่งงาน → เครื่องเสมือนทำเอง (แก้ไฟล์ + รันคำสั่ง) → ดูความคืบหน้าสด → เสร็จแล้วโหลดไฟล์ใหม่
const CL_LABEL = { running: 'กำลังทำ', done: 'เสร็จ', partial: 'เสร็จบางส่วน', failed: 'ไม่สำเร็จ' };
const clLine = e => e.type === 'tool' ? `⚙ ${esc(e.name)} ${esc(e.args?.command || e.args?.path || e.args?.pattern || e.args?.url || '')}` : e.type === 'tool_result' ? `<span class="${e.ok ? 'muted' : 'bad'}">  ${esc(String(e.preview || '').split('\n').slice(0, 3).join(' ⏎ ').slice(0, 240))}</span>` : e.type === 'text' ? esc(e.text) : e.type === 'info' ? `<span class="muted">${esc(e.text)}</span>` : '';
// ข้อความของงานคลาวด์ในแชต: Thinking + ขั้นตอน (เปิดดูผลคำสั่งได้) + คำตอบ + ไฟล์ที่เปลี่ยน · สร้างใหม่จาก events ทุกครั้งที่ดึง
function cloudApply(m, j) {
  const steps = new Map(); let th = '', txt = [], todos = null;
  for (const e of j.events || []) {
    if (e.type === 'think') th += e.text;
    else if (e.type === 'text') txt.push(e.text);
    else if (e.type === 'todos') todos = e.todos;
    else if (e.type === 'tool') steps.set(e.id, { name: e.name, args: e.args || {}, st: 'run' });
    else if (e.type === 'tool_result' && steps.has(e.id)) Object.assign(steps.get(e.id), { st: e.ok ? 'ok' : 'bad', out: e.preview });
    else if (e.type === 'info') steps.set('i' + steps.size, { name: 'info', text: e.text });
    else if (e.type === 'check') { if (e.st === 'off') steps.delete(e.id); else steps.set(e.id, chkRow(e)); } // ผลตรวจแทนแถวที่กำลังตรวจ
  }
  Object.assign(m, { use: (j.events || []).filter(e => e.type === 'usage'), thinking: th, content: txt.join('\n\n') || j.final || '', steps: [...steps.values()], todos, status: j.status, error: j.error, changed: j.changed || [], streaming: j.status === 'running', model: j.model || m.model });
}
function cloudMsgHTML(m) {
  const arg = a => a.command || a.path || a.pattern || a.url || a.query || '';
  const st = s => s.st === 'run' ? '<span class="agsp" aria-label="กำลังทำ"></span>' : s.st === 'bad' ? '<b class="bad">✕</b>' : '<b class="ok">✓</b>';
  const steps = (m.steps || []).map(s => s.name === 'check' ? `<div class="agstep">${s.st === 'run' ? st(s) : ic('shield', 'sm')} ${esc(chkSay(s))}</div>` : s.name === 'info' ? `<div class="agstep muted">${esc(s.text)}</div>` : `<details class="agstep"><summary>${st(s)} <b>${esc(s.name)}</b> <code>${esc(String(arg(s.args)).slice(0, 140))}</code></summary>${s.out ? `<pre>${esc(s.out)}</pre>` : ''}</details>`).join('');
  const todos = m.todos?.length ? `<div class="agtodo">${m.todos.map(t => `<div class="${t.status}">${t.status === 'completed' ? '☑' : t.status === 'in_progress' ? '▶' : '☐'} ${esc(t.content)}</div>`).join('')}</div>` : '';
  const n = (m.steps || []).filter(s => !['info', 'check'].includes(s.name)).length;
  return `<div class="msg ai">${thinkHTML(m)}<div class="agent">${todos}${steps ? `<details class="agsteps" ${m.streaming ? 'open' : ''}><summary>${ic('terminal', 'sm')} Agent บนคลาวด์ ${n} ขั้นตอน</summary>${steps}</details>` : m.streaming ? `<div class="agstep muted"><span class="agsp"></span> กำลังเปิดเครื่องบนคลาวด์ (ครั้งแรก ~20 วินาที)…</div>` : ''}</div>
    <div class="b">${m.content ? md(m.content) : ''}</div>${m.streaming ? '' : chkCard(m)}${m.error ? `<p class="bad" style="margin:6px 0">${esc(m.error)}</p>` : ''}
    ${m.streaming ? '' : `<div class="acts"><span class="muted">${esc(m.model || '')} · คลาวด์${m.changed?.length ? ` · แก้ ${m.changed.length} ไฟล์: ${m.changed.slice(0, 6).map(esc).join(', ')} (ย้อนได้ที่ ประวัติโปรเจกต์)` : ''}</span></div>`}</div>`;
}
async function cloudSend(job, own) {
  const t = $('#ct'), files = job || own ? [] : IDE.att?.files || [], text = job ? job.prompt : own || t.value.trim() || pasteAsk(files) || (files.length ? 'ดูรูป/ไฟล์ที่แนบ' : ''); if (!text) return;
  if (!job && !own && IDE.att?.images.length) toast(L4('Agent บนคลาวด์ยังไม่รับรูปแนบ อัปโหลดรูปเข้าโปรเจกต์แล้วบอกชื่อไฟล์แทน', 'The cloud agent does not take attached pictures yet. Upload them to the project and name the file.')); // เดิมรูปหายไปเฉย ๆ
  const ai = { role: 'assistant', cloud: true, content: '', streaming: true, steps: [] }, g = IDE.gen;
  try {
    if (!job) { await saveNow(); job = await api('/cloud-agent', { method: 'POST', body: { project_id: IDE.pid, prompt: text, files: files.map(f => ({ name: f.name, text: f.text })), model_id: cloudModel(), effort: $('#ceffort')?.value || null, check: chkBody() } }); if (!own) { t.value = ''; if (files.length) { IDE.att.files = []; drawAtt(); } } }
  } catch (x) { return toast(x.message, 'bad'); }
  if (IDE.gen !== g) return; // ออกจากโปรเจกต์ไปแล้ว งานทำต่อบนคลาวด์ เปิดกลับมาแล้วเห็นต่อ
  IDE.msgs.push({ role: 'user', content: withFiles(text, files) }, ai); IDE.busy = true; IDE.cloudJob = job.id; Work.touch('', true); $('#cgo').innerHTML = ic('stop'); $('#cgo').classList.add('stop'); drawAI();
  let fails = 0;
  for (;;) {
    const j = await api('/cloud-agent/' + job.id).catch(() => null); if (IDE.gen !== g) return;
    if (j) { fails = 0; cloudApply(ai, j); const b = $('#cmsgs'), stick = b && nearBottom(b), last = b?.lastElementChild; if (last && IDE.msgs.at(-1) === ai) { last.outerHTML = cloudMsgHTML(ai); renderRich(b); if (stick) toEnd(b); } cuUse(); if (j.status !== 'running') break; }
    else if (++fails > 20) { ai.streaming = false; ai.error = 'ติดต่อเซิร์ฟเวอร์ไม่ได้ · งานยังทำต่อบนคลาวด์ ดูได้ที่ ประวัติงานบนคลาวด์'; break; }
    await new Promise(ok => setTimeout(ok, 2500));
  }
  IDE.busy = false; Work.seen(['a' + IDE.cloudJob]); IDE.cloudJob = null; $('#cgo').innerHTML = ic('up'); $('#cgo').classList.remove('stop'); drawAI();
  if (ai.changed?.length && !IDE.busy) reloadFiles().catch(() => {});
}
function cloudSheet() {
  let timer = 0, view = 0, was = '';
  const draw = async d => {
    if (!document.contains(d)) return clearInterval(timer);
    const box = d.querySelector('#clb');
    if (view) {
      const j = await api('/cloud-agent/' + view).catch(x => ({ error: x.message })); if (j.error) { box.innerHTML = `<p class="bad">${esc(j.error)}</p>`; return; }
      const log = j.events.map(clLine).filter(Boolean).join('\n');
      box.innerHTML = `<button type="button" class="btn out sm" id="clback">← รายการงาน</button> <b>${CL_LABEL[j.status] || j.status}</b> · ${esc(j.model || '')}${j.status === 'running' ? ' <button type="button" class="btn out sm" id="clstop">หยุด</button>' : ''}
        <p class="muted" style="margin:8px 0">${esc(j.prompt)}</p><pre class="cl-log" style="max-height:44vh;overflow:auto;white-space:pre-wrap;font-size:12px">${log || 'กำลังเปิดเครื่อง (ครั้งแรกอาจ ~20 วินาที)…'}</pre>
        ${j.final ? `<div class="sheet-msg">${esc(j.final)}</div>` : ''}${j.error ? `<p class="bad">${esc(j.error)}</p>` : ''}${j.changed?.length ? `<p class="muted">ไฟล์ที่เปลี่ยน: ${j.changed.map(esc).join(', ')} · ย้อนได้ที่ ประวัติโปรเจกต์</p>` : ''}`;
      const pre = box.querySelector('.cl-log'); pre.scrollTop = pre.scrollHeight;
      box.querySelector('#clback').onclick = () => { view = 0; draw(d); };
      box.querySelector('#clstop')?.addEventListener('click', async () => { await api(`/cloud-agent/${view}/stop`, { method: 'POST' }).catch(() => {}); toast('สั่งหยุดแล้ว ไฟล์ที่ทำถึงตรงนั้นจะเข้าโปรเจกต์'); });
      if (was === 'running' && j.status !== 'running') { toast(`Agent บนคลาวด์${CL_LABEL[j.status]}: ${j.changed.length} ไฟล์`, j.status === 'done' ? 'ok' : 'bad'); if (j.changed.length && !IDE.busy) reloadFiles().catch(() => {}); }
      was = j.status; return;
    }
    if (box.querySelector('#clf textarea')?.value || d.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA') return; // กำลังพิมพ์งาน: ไม่วาดทับ
    const jobs = await api('/cloud-agent?project=' + IDE.pid).catch(() => []), busy = jobs.find(j => j.status === 'running');
    box.innerHTML = (busy ? '' : `<form class="sheet-form" id="clf"><textarea name="prompt" rows="4" maxlength="20000" required placeholder="เช่น เพิ่มหน้า login แล้วรัน npm test ให้ผ่าน"></textarea><button class="btn blue">${ic('sparkles', 'sm')} เริ่มงานบนคลาวด์</button><p class="muted" style="margin:0">ทำเองทั้งหมดในเครื่องแยก (ลบทิ้งหลังจบ) สูงสุด 30 นาที · ค่าโมเดลหักตามจริง · ไฟล์ .env ไม่ถูกส่ง</p></form>`)
      + (jobs.length ? jobs.map(j => optHTML(j.id, `${CL_LABEL[j.status] || j.status} · ${esc(j.prompt.slice(0, 60))}`, esc(j.model || '') + (j.error ? ' · ' + esc(j.error.slice(0, 80)) : ''))).join('') : '<p class="muted">ยังไม่มีงาน</p>');
    box.querySelector('#clf')?.addEventListener('submit', async e => {
      e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true;
      try { await saveNow(); const r = await api('/cloud-agent', { method: 'POST', body: { project_id: IDE.pid, prompt: e.target.prompt.value, model_id: cloudModel() } }); view = r.id; was = 'running'; draw(d); } catch (x) { toast(x.message, 'bad'); b.disabled = false; }
    });
    box.querySelectorAll('.opt[data-v]').forEach(o => o.onclick = () => { view = +o.dataset.v; was = ''; draw(d); });
  };
  sheet('Agent บนคลาวด์', '<div id="clb"><p class="muted">กำลังโหลด...</p></div>', d => { draw(d); timer = setInterval(() => draw(d), 4000); });
}
// ดูสถานะงาน Agent ตลอดที่เปิดหน้า Code: ขึ้นป้าย + พอเสร็จโหลดไฟล์ใหม่ให้อัตโนมัติ
let agPoll = 0;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && IDE.pid) agWatch().catch(() => {}); }); // กลับมาที่แอป: เช็กงาน Agent ใหม่ทันที
// เตือนครั้งเดียวต่อระดับ: ลิมิตเกินครึ่ง เกิน 80% หรือเครดิต (ผู้ใช้ไม่มีแพลน) ต่ำกว่า ฿10
function lowWarn(u) {
  const most = limMost(u), p = most.pct, k = p >= 100 ? 'full' : p >= 80 ? 'hi' : !me.plan?.paid && me.balance > 0 && me.balance < 10 ? 'wal' : '';
  if (!k && me.plan?.paid && !u.req && u.pctWeek >= 50 && u.resetWeek) { // ครึ่งทาง: ครั้งเดียวต่อรอบ แตะแล้วไปดูว่าใช้กับโมเดลไหน
    const r = String(Math.round(u.resetWeek / 36e5)); try { if (localStorage.getItem('halfC') === r) return; localStorage.setItem('halfC', r); } catch { return; }
    return void toast(L4(`ใช้ลิมิตแพลนไป ${Math.floor(u.pctWeek)}% แล้ว · แตะเพื่อดูว่าใช้กับโมเดลไหน`, `${Math.floor(u.pctWeek)}% of your plan limit used · Tap to see which models used it`), '', { onClick: () => go('/account') });
  }
  const wk = k && k + (k === 'wal' ? '' : most.k + (most.reset || '')); if (!k || IDE.warned === wk) return; IDE.warned = wk;
  toast(k === 'wal' ? `เครดิตเหลือ ฿${(+me.balance).toFixed(2)} · เติมได้ที่เมนู เติมเงิน` : k === 'full' ? most.k === 'mo' ? 'ลิมิตเต็มแล้ว · เติมเครดิตเพื่อใช้ต่อ หรืออัปเกรดแพลน' : L4(`${limName(most.k)}เต็มแล้ว · ใช้ต่อได้ ${when(most.reset)} หรือใช้เครดิตต่อได้ทันที`, `${limName(most.k)} full · usable again ${when(most.reset)}, or keep going with credit`) : most.k === 'mo' ? `ใช้ลิมิตไปแล้ว ${Math.round(p)}%` : L4(`${limName(most.k)}ใช้ไปแล้ว ${Math.round(p)}%`, `${limName(most.k)}: ${Math.round(p)}% used`), k === 'hi' ? '' : 'bad');
}
async function agWatch() {
  clearInterval(agPoll);
  const tick = async () => {
    const jobs = await api('/agent?project=' + IDE.pid).catch(() => null); if (!jobs) return; // เน็ตหลุด (เช่นปิดจอ) ≠ งานจบ: คงสถานะเดิมไว้ ลองใหม่รอบหน้า
    const busy = jobs.find(agBusy), prev = IDE.bgJob;
    IDE.bgJob = busy || null; if (!!busy !== !!prev || busy?.rounds !== prev?.rounds || JSON.stringify(busy?.team?.map(k => k.status)) !== JSON.stringify(prev?.team?.map(k => k.status))) cUI();
    if (prev && !busy) { const j = jobs.find(x => x.id === prev.id); clearInterval(agPoll); if (j) { toast(`Agent ${AG_LABEL[j.status] || j.status}: ${(JSON.parse(j.changed || '[]')).length} ไฟล์ที่เปลี่ยน`, j.status === 'done' ? 'ok' : ''); if (!IDE.busy) reloadFiles().catch(() => {}); } }
    else if (!busy) clearInterval(agPoll);
  };
  await tick(); if (IDE.bgJob) agPoll = setInterval(tick, 8000);
}
// โหลดไฟล์ทั้งหมดจากเซิร์ฟเวอร์ใหม่ (หลังย้อนทั้งโปรเจกต์)
async function reloadFiles() {
  const d = await api('/projects/' + IDE.pid), keep = IDE.active;
  IDE.files = new Map(d.files.map(f => [f.path, f.content])); IDE.states.clear(); IDE.dirty.clear(); IDE.open = IDE.open.filter(has); IDE.active = null;
  refresh(); const first = has(keep) ? keep : [...IDE.files.keys()][0]; if (first) openFile(first);
}
async function projectHistory() {
  const pts = await api(`/projects/${IDE.pid}/restorepoints`), label = { edit: 'ก่อนแก้ไข', import: 'ก่อนนำเข้า', git: 'ก่อน Pull', restore: 'ก่อนย้อนกลับ' };
  const lbl = s => s.startsWith('cp:') ? 'จุดบันทึก: ' + s.slice(3) : label[s] || s;
  sheet('ประวัติโปรเจกต์', `<button type="button" class="btn blue sm" id="cpnew" style="margin:0 0 10px">${ic('star', 'sm')} บันทึกจุดนี้ (ตั้งชื่อ)</button>` + (pts.length ? `<p class="muted" style="margin:0 0 10px">เลือกจุดเวลา แล้วไฟล์ที่เปลี่ยนหลังจุดนั้นจะย้อนกลับ (ไฟล์ใหม่ที่เพิ่งสร้างจะยังอยู่ · ย้อนกลับของการย้อนได้จากรายการนี้)</p>${pts.map(x => optHTML(x.ts, (x.source.startsWith('cp:') ? '★ ' : '') + when(x.ts), `${esc(lbl(x.source))} · ${x.files} ไฟล์`)).join('')}` : '<p class="muted">ยังไม่มีประวัติ</p>'), (d, close) => {
    d.querySelector('#cpnew').onclick = async () => { const name = await promptSheet('ชื่อจุดบันทึก เช่น "หน้าแรกเสร็จ"', '', { title: 'บันทึกจุดนี้', ok: 'Save' }); if (!name?.trim()) return; try { await saveNow(); await api(`/projects/${IDE.pid}/checkpoint`, { method: 'POST', body: { name } }); close(); toast('บันทึกจุดแล้ว ย้อนกลับมาได้จากประวัติโปรเจกต์', 'ok'); } catch (x) { toast(x.message, 'bad'); } };
    d.querySelectorAll('.opt[data-v]').forEach(b => b.onclick = async () => {
      if (!await confirmSheet('ย้อนไฟล์ในโปรเจกต์ไปสถานะก่อนเวลานี้?', { title: 'ย้อนโปรเจกต์', ok: 'Undo' })) return;
      try { await saveNow(); const r = await api(`/projects/${IDE.pid}/restore`, { method: 'POST', body: { ts: +b.dataset.v } }); close(); await reloadFiles(); toast(`ย้อนแล้ว ${r.restored} ไฟล์`, 'ok'); } catch (x) { toast(x.message, 'bad'); }
    });
  });
}
// เมตร context บนหัวแท็บ AI: นับตั้งแต่ก่อนส่งข้อความแรก (คำสั่งระบบ + ไฟล์โปรเจกต์) อัปเดตเมื่อเปลี่ยนโมเดล/แชต/ตอบเสร็จ
let ctxT = 0;
function ctxMeter() {
  clearTimeout(ctxT); ctxT = setTimeout(async () => {
    const b = $('#cctx'); if (!b || window.DEMO) return;
    const q = new URLSearchParams({ project_id: IDE.pid, model_id: $('#cmodel')?.value || '' }); if (IDE.chatId) q.set('chat_id', IDE.chatId); if (IDE.skills?.length) q.set('skills', IDE.skills.join(','));
    const r = await api('/context?' + q).catch(() => null); if (!r) return;
    const k = n => n >= 1e6 ? (n / 1e6).toFixed(2).replace(/0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
    const pct = Number.isFinite(r.pct) ? r.pct : r.max ? r.used / r.max * 100 : 0;
    const left = Math.max(0, 100 - Math.round(pct)); window.acUsed = () => IDE.chatId ? r.used : 0; // หน้าตั้งค่าย่อแชต (autocompact.js)
    b.hidden = false; b.className = 'ctxm ctxh ' + (pct >= 90 ? 'bad' : pct >= 70 ? 'warn' : ''); b.title = `AI จำบทสนทนาได้อีก ${left}% (ใช้ ${k(r.used)} จาก ${k(r.max)} token) · แตะดูรายละเอียด`;
    b.innerHTML = `<i class="ctxr" style="--p:${Math.min(100, Math.max(0, pct)).toFixed(1)}"></i><span>Context เหลือ ${left}%</span>`;
  }, 400);
}
function codeTools() {
  sheet('เครื่องมือ AI', optHTML('check', ic('camera') + 'ให้ AI ดูผลลัพธ์ตอนนี้', 'รันโปรเจกต์ จับภาพหน้าจอ แล้วส่งให้ AI ตรวจ')
    + optHTML('skl', ic('sparkles') + 'Skills', 'เปิด/ปิด Skill เฉพาะในโหมด Code (สูงสุด 3)')
    + (optHTML('bgagent', ic('server') + 'Sub-agent · ทีม Agent ทำงานแทน' + newPill('team'), me.plan.paid ? 'สั่งแล้วปิดแอปได้ Agent แก้ไฟล์และสร้างรูปให้เองสูงสุด 20 รอบ เสร็จแล้วส่งอีเมล · ไม่รันโค้ด ตรวจผลเองตอนจบ' : 'ใช้ได้กับแพลนที่ชำระเงิน')) // Sub-agent: ทีม Agent บนเซิร์ฟเวอร์ (หัวหน้า + ลูกทีม) เปิดให้ทุกคน (แพลนจ่ายเงินใช้ได้)
    + (codeCloudOk() ? optHTML('cloudlog', ic('undo') + 'ประวัติงานบน Kyber Cloud', 'ดูงานเก่า / log เต็ม') : '')
    + optHTML('agent', ic('sparkles') + 'โหมด Agent (งานยาว)', me.plan.paid ? 'AI ทำงานต่อเนื่องได้ถึง 20 รอบต่อคำสั่ง ปิดจอได้ กลับมาดูผล · ใช้ลิมิตมากกว่าปกติ' : 'ใช้ได้กับแพลนที่ชำระเงิน', IDE.agent)
    + optHTML('mcp', ic('server') + 'Remote MCP', 'เชื่อมต่อ GitHub หรือ Remote MCP (สูงสุด 3)')
    + optHTML('rules', ic('filetext') + 'กฎประจำโปรเจกต์', IDE.instructions ? 'ตั้งค่าไว้แล้ว · แตะเพื่อแก้ไข' : 'กำหนด Stack หรือข้อกำหนดให้ AI ทำตามทุกแชต')
    + optHTML('audit', ic('activity') + 'ตรวจหน้าเว็บ (ความเร็ว / SEO / การเข้าถึง)', 'ให้คะแนนพร้อมรายการที่ควรแก้ แล้วส่งให้ AI แก้ได้ในคลิกเดียว')
    + optHTML('hist', ic('undo') + 'ประวัติโปรเจกต์ / ย้อนทั้งโปรเจกต์', 'ย้อนไฟล์ทั้งหมดไปสถานะก่อนช่วงเวลาที่เลือก')
    + optHTML('exphtml', ic('download') + 'ส่งออก HTML ไฟล์เดียว', 'รวม HTML/CSS/JS เป็นไฟล์เดียวพร้อมเปิดใช้งาน')
    + optHTML('term', ic('terminal') + 'เปิดเทอร์มินัล', IDE.local ? 'รันคำสั่งใน terminal ของเครื่องนี้ (ถามก่อนทุกครั้ง)' : 'พิมพ์คำสั่ง npm / node เอง')
    + (DESK ? optHTML('local', ic('folder') + (IDE.local ? 'โฟลเดอร์ในเครื่อง: ' + esc(IDE.local.name) : 'เชื่อมกับโฟลเดอร์ในเครื่อง'), 'AI แก้ไฟล์จริงในเครื่อง · RUN รันใน terminal ของเครื่อง · แก้ด้วยโปรแกรมอื่นก็ซิงก์ขึ้นมา', !!IDE.local) : ''),
    (d, close) => d.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
      close(); const v = b.dataset.v;
      if (v === 'autoapply' || v === 'auto') { setOpt(v, !(v === 'auto' ? IDE.autoMode : IDE.autoApply)); cUI(); }
      if (v === 'bgagent') { seen('team'); return bgAgentSheet(); }
      if (v === 'cloud') { IDE.cloud = !IDE.cloud; localStorage.setItem('ccloud', IDE.cloud ? '1' : '0'); cUI(); return toast(IDE.cloud ? 'Agent บนคลาวด์: พิมพ์งานในแชตแล้วส่งได้เลย' : 'ปิด Agent บนคลาวด์', 'ok'); }
      if (v === 'cloudlog') return cloudSheet();
      if (v === 'agent') { if (!me.plan.paid) return toast('โหมด Agent ใช้ได้กับแพลนที่ชำระเงิน', 'bad'); IDE.agent = !IDE.agent; localStorage.setItem('agent', IDE.agent ? '1' : '0'); cUI(); toast(IDE.agent ? 'เปิดโหมด Agent: งานยาวได้ถึง 20 รอบ' : 'ปิดโหมด Agent', 'ok'); if (IDE.agent && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); }
      if (v === 'check') { IDE.round = 0; check().catch(x => $('#ce').textContent = x.message); }
      if (v === 'mcp') mcpSheet(IDE.mcps, ids => { IDE.mcps = ids; localStorage.setItem('cmcps', JSON.stringify(ids)); cUI(); });
      if (v === 'skl') skillsSheet(IDE.skills, ids => { IDE.skills = ids; localStorage.setItem('cskills', JSON.stringify(ids)); cUI(); });
      if (v === 'hist') projectHistory().catch(x => $('#ce').textContent = x.message);
      if (v === 'audit') auditSheet();
      if (v === 'rules') {
        sheet('กฎประจำโปรเจกต์', `<form class="sheet-form" id="rf"><p class="sheet-msg">AI จะอ่านกฎนี้ทุกครั้งที่สั่งงานในโปรเจกต์นี้ (เช่น Stack, สไตล์โค้ด, ข้อห้าม) · หรือสร้างไฟล์ <code>ASTRA.md</code> ในโปรเจกต์ AI จะอ่านให้อัตโนมัติเช่นกัน</p><textarea name="instructions" rows="5" maxlength="3000" placeholder="เช่น ใช้ Vanilla JS + Tailwind CSS, ตอบสั้นๆ">${esc(IDE.instructions || '')}</textarea><div class="sheet-acts"><button type="button" class="btn out" data-c>Cancel</button><button class="btn blue">Save rule</button></div></form>`, (sd, sclose) => {
          sd.querySelector('[data-c]').onclick = sclose;
          sd.querySelector('#rf').onsubmit = async ev => {
            ev.preventDefault(); const ins = new FormData(ev.target).get('instructions');
            await api('/projects/' + IDE.pid, { method: 'PUT', body: { instructions: ins } });
            IDE.instructions = ins; sclose(); toast('บันทึกกฎโปรเจกต์แล้ว', 'ok');
          };
        });
      }
      if (v === 'prm') promptLibSheet(p => { const ct = $('#ct'); ct.value = p + ct.value; ct.oninput(); ct.focus(); });
      if (v === 'exphtml') { const hp = has('index.html') ? 'index.html' : (/\.html?$/i.test(IDE.active || '') ? IDE.active : null); const jp = !hp && /\.m?js$/i.test(IDE.active || '') ? IDE.active : null; if (!hp && !jp) return toast('ต้องมี index.html หรือไฟล์ .html/.js', 'bad'); const out = buildHtml(hp, jp, true); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out], { type: 'text/html;charset=utf-8' })); a.download = (IDE.name || 'kyber').replace(/[^\wก-๙-]+/g, '_') + '.html'; a.click(); toast('ส่งออกไฟล์ HTML แล้ว', 'ok'); }
      if (v === 'local') return linkLocal().catch(x => toast(x.message, 'bad'));
      if (v === 'term') { showRun(true); runTab('term'); setTimeout(() => $('#term-i')?.focus(), 50); }
    }));
}

// ---------- AI ----------
// บล็อกโค้ดที่ AI ตั้งใจให้เป็นไฟล์: ใช้ ```lang path=ชื่อ ตามที่สั่ง · โมเดลบางตัวไม่ทำตาม จึงรับรูปแบบใกล้เคียงด้วย (ชื่อไฟล์ใน info string หรือหัวข้อบรรทัดเหนือบล็อก เช่น ## `index.html`)
const NOT_FILE_LANG = /^(?:bash|sh|shell|zsh|console|cmd|powershell|ps1|diff|patch|text|txt|log|output)$/i;
const FILE_NAME = /^[\w][\w./-]{0,150}\.[A-Za-z0-9]{1,8}$/;
// ---------- แก้ไฟล์แบบ SEARCH/REPLACE (ประหยัด token กว่าส่งทั้งไฟล์) ----------
// บล็อก path=… ที่ข้างในเป็น <<<<<<< SEARCH / ======= / >>>>>>> REPLACE (ได้หลายคู่) → คำนวณเนื้อหาใหม่จากไฟล์ปัจจุบัน
const EDIT_RE = /^<{5,9} SEARCH[ \t]*\n([\s\S]*?)\n?={5,9}[ \t]*\n([\s\S]*?)\n?>{5,9} REPLACE[ \t]*$/gm;
const isEditBody = t => /^<{5,9} SEARCH[ \t]*$/m.test(t) && /^>{5,9} REPLACE[ \t]*$/m.test(t);
// หาตำแหน่งข้อความเดิม: ตรงตัว → ไม่สนช่องว่างท้ายบรรทัด → ไม่สนการเยื้อง (ต้องพบแบบเดียวเท่านั้น)
function findBlock(text, search) {
  const tryAt = (norm) => {
    const T = text.split('\n'), S = search.split('\n'), hits = [];
    for (let i = 0; i + S.length <= T.length; i++) if (S.every((l, k) => norm(T[i + k]) === norm(l))) hits.push(i);
    if (hits.length !== 1) return hits.length ? -1 : null;
    const i = hits[0]; let from = 0; for (let k = 0; k < i; k++) from += T[k].length + 1;
    let to = from; for (let k = 0; k < S.length; k++) to += T[i + k].length + (k < S.length - 1 ? 1 : 0); // ไม่รวมขึ้นบรรทัดใหม่หลังบรรทัดสุดท้ายของส่วนที่พบ
    return { from, to };
  };
  const exact = text.indexOf(search);
  if (exact >= 0) return text.indexOf(search, exact + 1) >= 0 ? -1 : { from: exact, to: exact + search.length };
  for (const norm of [l => l.replace(/\s+$/, ''), l => l.trim()]) { const r = tryAt(norm); if (r) return r; }
  return null;
}
// ใช้ทุกคู่ตามลำดับ · คืน { content } หรือ { error } · ใช้ซ้ำได้ (ถ้าข้อความใหม่อยู่ในไฟล์แล้ว ถือว่าใช้แล้ว)
function applyEdits(cur, body) {
  let out = cur ?? '', n = 0;
  for (const m of body.matchAll(EDIT_RE)) {
    const search = m[1].replace(/\r/g, ''), rep = m[2].replace(/\r/g, '');
    if (!search.trim()) { if (cur == null && n === 0) { out = rep + '\n'; n++; continue; } return { error: 'ส่วน SEARCH ว่างเปล่า (ใช้ได้เฉพาะสร้างไฟล์ใหม่)' }; }
    if (cur == null) return { error: 'ไฟล์นี้ยังไม่มี แต่ใช้ SEARCH/REPLACE (ไฟล์ใหม่ให้ส่งทั้งไฟล์)' };
    if (rep.trim() && rep.includes(search.trim()) && out.includes(rep.trim())) continue; // แบบแทรกเพิ่ม (REPLACE มี SEARCH อยู่ในตัว) ที่ใช้ไปแล้ว: ไม่งั้นจะแทรกซ้ำทุกครั้งที่คำนวณใหม่
    const at = findBlock(out, search);
    if (at && at !== -1) { out = out.slice(0, at.from) + rep + out.slice(at.to); n++; continue; }
    if (rep.trim() && out.includes(rep.trim())) continue; // ใช้ไปแล้ว
    return { error: at === -1 ? `ข้อความใน SEARCH ซ้ำหลายที่ในไฟล์ (ระบุบรรทัดรอบข้างให้ชัดขึ้น): ${search.split('\n')[0].slice(0, 80)}` : `ไม่พบข้อความใน SEARCH ในไฟล์นี้ (ต้องตรงกับไฟล์ปัจจุบัน): ${search.split('\n')[0].slice(0, 80)}` };
  }
  return { content: out.replace(/\n?$/, '\n') };
}
// ตรวจก่อนเขียนทับ: คืนข้อความปัญหา หรือ '' ถ้าผ่าน · ตรวจเฉพาะสิ่งที่ตัดสินได้แน่ (JSON, JS ธรรมดา, ไฟล์หดผิดปกติ) เพื่อไม่ปฏิเสธไฟล์ที่ถูกต้อง
const AsyncFn = Object.getPrototypeOf(async function () {}).constructor;
function problemOf(path, next, cur) {
  if (/\.json$/i.test(path)) { try { JSON.parse(next); } catch (e) { return `JSON ไม่ถูกต้อง: ${e.message}`; } }
  else if (/\.(?:js|mjs|cjs)$/i.test(path) && !/^\s*(?:import|export)\b/m.test(next) && !/<\/?[A-Za-z][\w.-]*[\s>/]/.test(next)) { // ไม่มี import/export/JSX/HTML ในไฟล์ → ลอง parse ได้ตรงๆ
    try { new AsyncFn(next); } catch (e) { if (e instanceof SyntaxError) return `JavaScript มี syntax error: ${e.message}`; }
  }
  if (cur && cur.length > 2000 && next.length < cur.length * 0.5 && !/\.(?:md|txt|csv|log)$/i.test(path)) return `ไฟล์หดลงเหลือ ${Math.round(next.length / cur.length * 100)}% ของเดิม (${cur.length} → ${next.length} ตัวอักษร) อาจถูกตัดกลางทาง`;
  return '';
}
// โมเดลบางตัวส่งโค้ดทั้งไฟล์โดยไม่ใส่ path= : ถ้าเป็นบล็อกเดียว ภาษาตรงกับไฟล์ที่เปิดอยู่ และยาวพอ (≥60% ของไฟล์เดิม) ให้เสนอเป็นการ์ด "ใช้กับไฟล์นี้" (ไม่ใช้อัตโนมัติ)
const LANG_EXT = { javascript: 'js', js: 'js', jsx: 'js', typescript: 'ts', ts: 'ts', tsx: 'ts', python: 'py', py: 'py', html: 'html', htm: 'html', css: 'css', json: 'json', markdown: 'md', md: 'md', yaml: 'yml', yml: 'yml', xml: 'xml', sql: 'sql', java: 'java', c: 'c', cpp: 'cpp', go: 'go', rust: 'rs', rs: 'rs', php: 'php', ruby: 'rb', rb: 'rb' };
const looseCode = text => [...String(text || '').matchAll(/```([^\n`]*)\n([\s\S]*?)\n?```/g)].filter(m => { const info = m[1].trim(); return info && !/\b(?:path|version)=/.test(info) && !NOT_FILE_LANG.test(info.split(/\s+/)[0]) && !/^(?:ask|mermaid|math|remember *\d*)$/i.test(info); });
/** บล็อกโค้ดทีละบล็อก [ทั้งบล็อก, หัว, เนื้อ] · บล็อกที่มี path= ปิดที่บรรทัดซึ่งมีแต่ ``` และนับบล็อกซ้อน (README มีตัวอย่างคำสั่ง) ไม่งั้นไฟล์ขาดครึ่งตั้งแต่ ``` ตัวแรกในเนื้อ */
function* fileFences(text) {
  const open = /```([^\n`]*)\n/g; let m;
  while ((m = open.exec(text))) {
    const from = open.lastIndex; let end = -1, stop = -1;
    if (/\bpath=/.test(m[1])) { const line = /^[ \t]*```([^\n`]*)$/gm; line.lastIndex = from; for (let x, deep = 0; (x = line.exec(text));) { if (/\bpath=/.test(x[1])) { end = stop = x.index; break; } if (x[1].trim()) deep++; else if (deep) deep--; else { end = x.index; stop = line.lastIndex; break; } } }
    if (stop < 0) { end = text.indexOf('```', from); if (end < 0) return; stop = end + 3; }
    yield Object.assign([text.slice(m.index, stop), m[1], text.slice(from, end).replace(/\n$/, '')], { index: m.index }); open.lastIndex = stop;
  }
}
function changesOf(text, getFile = p => has(p) ? content(p) : null, active = null) {
  const map = new Map();
  text = String(text || '');
  let last = 0;
  for (const m of fileFences(text)) {
    const info = m[1].trim(), before = text.slice(last, m.index); last = m.index + m[0].length; if (/\bversion=\d/.test(info)) continue; // แบบให้เลือกของ Kyber Design ไม่ใช่ไฟล์
    let path = info.match(/\bpath=([^\s`]+)/)?.[1];
    if (!path) {
      const [lang, ...rest] = info.split(/\s+/);
      if (NOT_FILE_LANG.test(lang)) continue;
      path = rest.map(x => x.replace(/^(?:file|filename|title|name)=["']?|["']$/g, '')).find(x => FILE_NAME.test(x));
      if (!path) { // บรรทัดไม่ว่างสุดท้ายเหนือบล็อก: หัวข้อหรือตัวหนาที่ขึ้นต้นด้วยชื่อไฟล์
        const line = before.split('\n').map(x => x.trim()).filter(Boolean).at(-1) || '';
        const f = line.length < 160 && line.match(/^(?:#{1,6}\s*|\*{1,2}|(?:file|ไฟล์)\s*[:：]?\s*)?[`*]*([\w][\w./-]{0,150}\.[A-Za-z0-9]{1,8})[`*]*(?=$|[\s:：(（\-–—])/i);
        if (f && FILE_NAME.test(f[1]) && !/^https?:/i.test(f[1])) path = f[1];
      }
    }
    const body = m[2].replace(/`\u2064/g, '`'); // ``` ในไฟล์ที่ถูกคั่นไว้ตอนส่ง (codetools.js hide)
    if (path && isEditBody(body)) {
      const prev = map.get(path), cur = prev && !prev.error ? prev.content : getFile(path), r = applyEdits(cur, body);
      map.set(path, r.error ? { path, error: r.error, edit: true } : { path, content: r.content, edit: true });
    } else if (path) map.set(path, { path, content: body.replace(/\n?$/, '\n') });
  }
  for (const m of text.matchAll(/^DELETE path=(\S+)/gm)) map.set(m[1], { path: m[1], del: true });
  if (!map.size && active) { // เดาไฟล์จากบล็อกเดียวที่ไม่มี path=
    const loose = looseCode(text), cur = getFile(active.path);
    if (loose.length === 1 && cur != null && cur.length > 0) {
      const lang = loose[0][1].trim().split(/\s+/)[0].toLowerCase(), ext = (active.path.match(/\.([^.\/]+)$/)?.[1] || '').toLowerCase(), body = loose[0][2];
      if (LANG_EXT[lang] && LANG_EXT[lang] === ext && body.length >= cur.length * 0.6 && !isEditBody(body)) map.set(active.path, { path: active.path, content: body.replace(/\n?$/, '\n'), guess: true });
    }
  }
  return [...map.values()];
}
function lineDiff(a, b) {
  const A = a.split('\n'), B = b.split('\n'); let s = 0;
  while (s < A.length && s < B.length && A[s] === B[s]) s++;
  let ea = A.length, eb = B.length;
  while (ea > s && eb > s && A[ea - 1] === B[eb - 1]) { ea--; eb--; }
  const x = A.slice(s, ea), y = B.slice(s, eb), n = x.length, m = y.length, ops = [];
  if (n * m > 4e6) { x.forEach(l => ops.push(['-', l])); y.forEach(l => ops.push(['+', l])); }
  else { // LCS ระดับบรรทัด
    const t = new Int32Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i * (m + 1) + j] = x[i] === y[j] ? t[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(t[(i + 1) * (m + 1) + j], t[i * (m + 1) + j + 1]);
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && x[i] === y[j]) { ops.push([' ', x[i]]); i++; j++; }
      else if (j < m && (i === n || t[i * (m + 1) + j + 1] >= t[(i + 1) * (m + 1) + j])) ops.push(['+', y[j++]]);
      else ops.push(['-', x[i++]]);
    }
  }
  return { before: A.slice(Math.max(0, s - 3), s), ops, after: A.slice(ea, ea + 3), start: s, add: ops.filter(o => o[0] === '+').length, del: ops.filter(o => o[0] === '-').length };
}
// สถานะ "ใช้แล้ว" ของการแก้ไขในข้อความ AI: เก็บถาวรในฐานข้อมูล (messages.applied = path ที่ใช้แล้ว) ไม่ใช่แค่ในหน่วยความจำ
// รีเฟรชแล้วการ์ดยังขึ้น "ใช้แล้ว ✓" แม้ไฟล์ถูกแก้ต่อในข้อความหลัง (SEARCH เดิมหาไม่เจอแล้ว) และไม่ชวนให้ Apply ของเก่าทับของใหม่
function appliedSet(m) { let a = m.applied; if (typeof a === 'string') { try { a = JSON.parse(a); } catch { a = null; } m.applied = a; } return new Set(Array.isArray(a) ? a : []); }
function saveApplied(m) { if (m?.id) api(`/messages/${m.id}/applied`, { method: 'POST', body: { paths: m.applied?.length ? m.applied : null } }).catch(() => {}); }
function markApplied(m, path) { if (!m) return; const s = appliedSet(m); if (s.has(path)) return; s.add(path); m.applied = [...s]; saveApplied(m); }
function changeCards(m, i) {
  const ch = changesOf(m.content, undefined, activeRef()); if (!ch.length) return '';
  const done = appliedSet(m);
  return `<div class="changes">${ch.map((c, k) => {
    if (done.has(c.path) && (c.error || (has(c.path) ? content(c.path) : null) !== c.content)) return `<div class="chg"><span class="cpath" data-openf="${esc(c.path)}" role="button" tabindex="0" title="เปิดไฟล์">${icon(c.path)} ${esc(c.path)}</span><span class="muted">ใช้แล้ว ✓</span></div>`; // ใช้แล้ว แต่ไฟล์ถูกแก้ต่อภายหลัง
    if (c.error) return `<div class="chg"><span class="cpath">${icon(c.path)} ${esc(c.path)}</span><span class="bad" title="${esc(c.error)}">แก้ไม่ได้</span><span class="muted" style="font-size:12px">${esc(c.error.slice(0, 90))}</span></div>`;
    const cur = has(c.path) ? content(c.path) : null;
    const same = c.del ? cur == null : cur === c.content;
    const pv = same ? m._prev?.find(x => x.path === c.path) : null; // ใช้แล้ว: นับบรรทัดที่เปลี่ยนจากก่อนแก้
    const d = !c.del && cur != null && !same ? lineDiff(cur, c.content) : pv?.existed && !c.del ? lineDiff(pv.prev, cur) : null;
    const tag = c.del ? '<span class="bad">ลบ</span>' : cur == null || (pv && !pv.existed) ? '<span class="ok">ไฟล์ใหม่</span>' : d ? `<span class="ok">+${d.add}</span> <span class="bad">−${d.del}</span>` : '';
    return `<div class="chg"><span class="cpath" data-openf="${esc(c.path)}" role="button" tabindex="0" title="เปิดไฟล์">${icon(c.path)} ${esc(c.path)}</span>${tag}
      ${same ? '<span class="muted">ใช้แล้ว ✓</span>' : `${c.del ? '' : `<button data-diff="${i}:${k}">View diff</button>`}<button class="ap" data-apply="${i}:${k}">${c.del ? 'Delete file' : c.guess ? 'Apply to this file' : 'Apply'}</button>`}</div>`;
  }).join('')}<div class="row" style="padding:2px 6px">${ch.filter(c => needsApply(c) && !done.has(c.path)).length > 1 ? `<button class="btn blue sm" data-applyall="${i}">Apply all</button>` : ''}</div></div>`;
}
// ---------- ตรวจการแก้ของ AI: แก้ให้เลย (ไม่ต้องกดรับ) แล้วสรุป "N ไฟล์ +a −b" · ตรวจทีละไฟล์/ทีละส่วน ย้อนได้ทุกส่วน ----------
const nLines = t => t ? t.split('\n').length - (t.endsWith('\n') ? 1 : 0) : 0;
function aiEditStats(m) { // เทียบไฟล์ก่อน AI แก้ (m._prev) กับตอนนี้ · ไฟล์ที่ย้อนครบแล้วไม่นับ
  const files = (m?._prev || []).map(p => {
    const cur = has(p.path) ? content(p.path) : null;
    if (!p.existed) return cur == null ? null : { ...p, cur, kind: 'A', add: nLines(cur), del: 0 };
    if (cur == null) return { ...p, cur, kind: 'D', add: 0, del: nLines(p.prev) };
    if (cur === p.prev) return null;
    const d = lineDiff(p.prev, cur); return { ...p, cur, kind: 'M', add: d.add, del: d.del };
  }).filter(Boolean);
  return files.length ? { files, add: files.reduce((a, f) => a + f.add, 0), del: files.reduce((a, f) => a + f.del, 0) } : null;
}
function aiSumHTML(m, i) { // การ์ดไฟล์ที่ AI แก้ในรอบนี้: Keep = รับไว้ (ปิดการ์ด) · View diff = ดู/ย้อนทีละส่วน · Undo = ย้อนทั้งรอบ
  if (m.streaming) return '';
  if (!m._prev?.length) return m.kept ? `<div class="aisum kept">${ic('check', 'sm')} Kept</div>` : '';
  const s = aiEditStats(m); if (!s) return '';
  return `<div class="aisum"><div class="aisum-h"><span class="aisum-t">${s.files.length} ${s.files.length > 1 ? 'files' : 'file'} changed</span><b class="ok">+${s.add}</b><b class="bad">−${s.del}</b></div>
    <div class="aisum-l">${s.files.slice(0, 8).map(f => { const k = f.path.lastIndexOf('/'); return `<button type="button" data-openf="${esc(f.path)}" title="${esc(f.path)}">${icon(f.path)}<span class="an">${esc(f.path.slice(k + 1))}</span><span class="ad">${esc(k > 0 ? f.path.slice(0, k) : '')}</span><i class="tb ${f.kind}">${f.kind}</i><b class="ok">+${f.add}</b><b class="bad">−${f.del}</b></button>`; }).join('')}${s.files.length > 8 ? `<span class="muted am">+${s.files.length - 8} more</span>` : ''}</div>
    <div class="aisum-a"><button type="button" class="btn blue sm" data-keep="${i}">Keep</button><button type="button" class="btn out sm" data-review="${i}">View diff</button><button type="button" class="btn out sm" data-revert="${i}">${ic('undo', 'sm')} Undo</button></div></div>`;
}
function aiTouched() { // ไฟล์ที่ AI แก้ใน session นี้ (ยังต่างจากก่อนแก้) → 'A' ไฟล์ใหม่ · 'M' แก้
  const first = new Map();
  for (const m of IDE.msgs || []) for (const p of m._prev || []) if (!first.has(p.path)) first.set(p.path, p);
  const out = new Map();
  for (const [path, p] of first) { if (!has(path)) continue; if (!p.existed) out.set(path, 'A'); else if (content(path) !== p.prev) out.set(path, 'M'); }
  return out;
}
async function revertMsg(msg, ask = true) {
  if (!msg?._prev?.length) return false;
  if (ask && !await confirmSheet(`ย้อน ${msg._prev.length} ไฟล์กลับเป็นแบบก่อน AI แก้ในรอบนี้?`, { title: 'ย้อนการแก้ทั้งหมด', ok: 'Undo all' })) return false;
  const writes = [], dels = [];
  for (const p of msg._prev) { if (p.existed) writes.push({ path: p.path, content: p.prev }); else if (has(p.path)) dels.push(p.path); }
  if (writes.length) await writeFiles(writes);
  for (const dp of dels) { await delFile(dp); dropFile(dp); }
  delete msg._prev; msg.applied = null; saveApplied(msg); refresh(); drawAI(); toast('ย้อนกลับไฟล์เรียบร้อย', 'ok'); return true;
}
function reviewSheet(i) {
  const m = IDE.msgs[i]; if (!m?._prev?.length) return;
  const line = (cls, sign, t) => `<div class="dl ${cls}"><span>${sign}</span>${esc(t) || ' '}</div>`;
  sheet('ตรวจการแก้ของ AI', '<div id="rvb" class="rvb"></div>', (d, close) => {
    d.querySelector('.sheet')?.classList.add('rv-sheet');
    const box = d.querySelector('#rvb');
    const draw = () => {
      const s = aiEditStats(m); if (!s) { close(); drawAI(); toast('ย้อนครบทุกส่วนแล้ว', 'ok'); return; }
      box.innerHTML = `<p class="rv-sum">${s.files.length} ไฟล์ · <b class="ok">+${s.add}</b> <b class="bad">−${s.del}</b> · ใช้แล้วทั้งหมด ไม่ชอบส่วนไหนกด Undo เฉพาะส่วนนั้น</p>` + s.files.map((f, fi) => {
        let body;
        if (f.kind === 'M') {
          const H = /^data:/.test(f.cur) ? null : hunksOf(f.prev.split('\n'), f.cur.split('\n'));
          body = !H ? '<p class="muted rv-note">ไฟล์นี้ใหญ่หรือเป็นรูป แสดงทีละส่วนไม่ได้ ย้อนได้ทั้งไฟล์</p>' : H.hunks.map((h, hi) => {
            const a = h.ops[0], z = h.ops.at(-1), ctx = k => k >= 0 && k < H.ops.length && H.ops[k][0] === '=' ? line('', ' ', H.ops[k][1]) : '';
            return `<div class="rv-hunk">${ctx(a - 2)}${ctx(a - 1)}${h.ops.map(k => line(H.ops[k][0] === '+' ? 'add' : 'del', H.ops[k][0], H.ops[k][1])).join('')}${ctx(z + 1)}${ctx(z + 2)}<div class="rv-hact"><button type="button" class="btn out sm" data-rvh="${fi}:${hi}">${ic('undo', 'sm')} Undo this</button></div></div>`;
          }).join('');
        } else if (f.kind === 'A') body = /^data:/.test(f.cur) ? '<p class="muted rv-note">ไฟล์ใหม่ (รูป)</p>' : f.cur.replace(/\n$/, '').split('\n').slice(0, 30).map(t => line('add', '+', t)).join('') + (nLines(f.cur) > 30 ? `<div class="dl muted">… อีก ${nLines(f.cur) - 30} บรรทัด</div>` : '');
        else body = '<p class="muted rv-note">AI ลบไฟล์นี้</p>';
        return `<section class="rv-file"><header><i class="tb ${f.kind}">${f.kind}</i><button type="button" class="rv-path" data-rvopen="${esc(f.path)}" title="เปิดไฟล์">${esc(f.path)}</button><b class="ok">+${f.add}</b><b class="bad">−${f.del}</b><span class="sp"></span><button type="button" class="btn out sm" data-rvf="${fi}">${f.kind === 'A' ? 'Delete file' : f.kind === 'D' ? 'Restore file' : 'Undo file'}</button></header><div class="rv-diff">${body}</div></section>`;
      }).join('') + `<div class="rv-foot"><button type="button" class="btn out" data-rvall>${ic('undo', 'sm')} Undo all</button><button type="button" class="btn blue" data-rvok>Done</button></div>`;
    };
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.rvok != null) return close();
      if (b.dataset.rvopen) { close(); if (has(b.dataset.rvopen)) { openFile(b.dataset.rvopen); } return; }
      if (b.dataset.rvall != null) { close(); return revertMsg(m); }
      const s = aiEditStats(m); if (!s) return draw();
      b.disabled = true;
      try {
        if (b.dataset.rvh) {
          const [fi, hi] = b.dataset.rvh.split(':').map(Number), f = s.files[fi]; if (!f || f.kind !== 'M') return draw();
          const H = hunksOf(f.prev.split('\n'), f.cur.split('\n')); if (!H || !H.hunks[hi]) return draw();
          await writeFiles([{ path: f.path, content: pickHunks(H, new Set(H.hunks.map((_, k) => k).filter(k => k !== hi))) }]);
        } else if (b.dataset.rvf) {
          const f = s.files[+b.dataset.rvf]; if (!f) return draw();
          if (f.kind === 'A') { await delFile(f.path); dropFile(f.path); } else await writeFiles([{ path: f.path, content: f.prev }]);
        }
        refresh(); drawAI(); draw();
      } catch (x) { b.disabled = false; toast(x.message, 'bad'); }
    };
    draw();
  });
}
const activeRef = () => IDE.active && has(IDE.active) && !isImg(IDE.active) ? { path: IDE.active } : null;
const needsApply = c => !c.error && !c.guess && (c.del ? has(c.path) : !has(c.path) || content(c.path) !== c.content);
// ใช้การแก้ไขทั้งหมดของข้อความนี้ · คืนรายการที่ใช้ไม่ได้ (SEARCH ไม่ตรง / ไฟล์ไม่ผ่านการตรวจ) เพื่อส่งกลับให้ AI แก้เอง
// แก้ไม่ได้เพราะ SEARCH ไม่ตรง: แนบบรรทัดที่ใกล้ที่สุดในไฟล์ปัจจุบัน (พร้อมเลขบรรทัด) ไปกับข้อความให้ AI แก้ในรอบเดียว ไม่ต้องอ่านทั้งไฟล์ใหม่
function nearHint(c, msg) {
  if (!has(c.path) || !/SEARCH/.test(c.error || '')) return '';
  const body = [...String(msg?.content || '').matchAll(/```[^\n`]*\bpath=([^\s`]+)[^\n]*\n([\s\S]*?)```/g)].find(m => m[1] === c.path)?.[2]?.replace(/`\u2064/g, '`') || '';
  const key = (body.match(/^<{5,9} SEARCH[ \t]*\n([\s\S]*?)\n={5,9}/m)?.[1] || '').split('\n').map(l => l.trim()).filter(l => l.length >= 6).sort((a, b) => b.length - a.length)[0];
  if (!key) return '';
  const L = content(c.path).split('\n'), words = new Set(key.toLowerCase().match(/[\w$]+/g) || []); let best = -1, score = 1;
  L.forEach((l, i) => { const t = l.trim(); let s = t.includes(key) ? 1e5 : 0; if (!s) for (const w of t.toLowerCase().match(/[\w$]+/g) || []) if (words.has(w)) s++; if (s > score) { score = s; best = i; } });
  if (best < 0) return '';
  const from = Math.max(0, best - 5), to = Math.min(L.length, best + 6);
  return `\n  บรรทัดที่ใกล้ที่สุดในไฟล์ตอนนี้ (คัดลอก SEARCH จากตรงนี้ให้ตรงทุกตัวอักษร):\n${L.slice(from, to).map((l, i) => `  ${from + i + 1}| ${l}`).join('\n')}`;
}
async function applyChanges(ch, msg) {
  const bad = [], put = [], g = IDE.gen, one = async c => { try { await apply(c, msg, false); } catch (x) { if (x.problem) bad.push(`${c.path}: ${x.message}`); else throw x; } };
  // หลายไฟล์ลงพร้อมกันในคำขอเดียว (เปลี่ยนชื่อทั้งโปรเจกต์ 100 ไฟล์ = บันทึกครั้งเดียว) · ถ้าเซิร์ฟเวอร์ไม่รับทั้งก้อน ค่อยลงทีละไฟล์
  const flush = async () => { const l = put.splice(0); if (l.length < 2) { for (const c of l) await one(c); return; } try { await putAll(l, msg); } catch { for (const c of l) if (IDE.gen === g && !appliedSet(msg).has(c.path)) await one(c); } };
  for (const c of ch) {
    if (IDE.gen !== g) return []; // ออกจากโปรเจกต์นี้ไปแล้ว
    if (msg && appliedSet(msg).has(c.path)) continue; // ใช้ไปแล้ว (จำไว้ในฐานข้อมูล): ไม่ทำซ้ำ ไม่แจ้งว่าแก้ไม่ได้
    if (c.error) { bad.push(`${c.path}: ${c.error}${nearHint(c, msg)}`); continue; }
    if (!needsApply(c)) { if (msg) markApplied(msg, c.path); continue; }
    if (c.del) { await flush(); await one(c); continue; }
    const why = problemOf(c.path, c.content, has(c.path) ? content(c.path) : null); if (why) bad.push(`${c.path}: ${why}`); else put.push(c);
  }
  await flush(); if (IDE.gen !== g) return [];
  if (bad.length && IDE.gen === g) { msg.rejected = bad; $('#ce').textContent = 'มีไฟล์ที่ยังไม่ถูกใช้: ' + bad.length + ' ไฟล์'; drawAI(); }
  return bad;
}
// ส่งปัญหากลับให้ AI (ไม่เกิน 3 รอบ) · AI ต้อง READ ไฟล์ก่อนแก้ซ้ำ
async function feedBack(bad) {
  if (!bad.length || (IDE.round ?? 0) >= 3) return;
  IDE.round = (IDE.round ?? 0) + 1;
  await codeSend({ text: `การแก้ไขบางไฟล์ยังไม่ถูกใช้ ไม่มีอะไรถูกเขียนทับในไฟล์เหล่านี้:\n${bad.map(x => '- ' + x).join('\n')}\n\nถ้ามีบรรทัดที่ใกล้ที่สุดแนบมา คัดลอกจากตรงนั้นได้เลยไม่ต้องอ่านใหม่ ไม่งั้นอ่านไฟล์ที่เกี่ยวข้องก่อน แล้วส่งการแก้ที่ถูกต้องใหม่ (ข้อความเดิมที่จะแทนต้องตรงกับเนื้อหาจริงของไฟล์ทุกตัวอักษร ถ้าเปลี่ยนเกือบทั้งไฟล์ให้ส่งทั้งไฟล์)` });
}
// จำไฟล์ก่อนแก้ของข้อความนี้ (ใช้ตอน Undo และเทียบผลเทสต์)
function noteBefore(c, msg) {
  if (!msg) return; msg._prev ||= []; const cur = has(c.path) ? content(c.path) : null;
  IDE.task?.touched.add(c.path); IDE.base ||= new Map(); if (!IDE.base.has(c.path)) IDE.base.set(c.path, cur);
  if (!msg._prev.some(x => x.path === c.path)) msg._prev.push({ path: c.path, existed: cur != null, prev: cur ?? '' });
}
async function putAll(list, msg) {
  const pid = IDE.pid; for (const c of list) noteBefore(c, msg); await writeFiles(list.map(c => ({ path: c.path, content: c.content })));
  if (msg) { msg.applied = [...new Set([...appliedSet(msg), ...list.map(c => c.path)])]; saveApplied(msg); }
  if (IDE.pid === pid) { refresh(); drawAI(); }
}
async function apply(c, msg, force = true) {
  if (!c.del && !force) { const why = problemOf(c.path, c.content, has(c.path) ? content(c.path) : null); if (why) throw Object.assign(new Error(why), { problem: true }); }
  if (!c.del) return putAll([c], msg);
  noteBefore(c, msg); const pid = IDE.pid; if (!has(c.path)) return;
  await delFile(c.path); if (IDE.pid === pid) dropFile(c.path);
  markApplied(msg, c.path); if (IDE.pid !== pid) return;
  refresh(); drawAI();
}
// diff ทีละบรรทัด (LCS) แบ่งเป็นจุดๆ ให้เลือกรับ/ไม่รับทีละจุด · ไฟล์ใหญ่มาก (เกิน ~4 ล้านคู่บรรทัด) คืน null แล้วใช้แบบรวมก้อนเดียว
function hunksOf(a, b) {
  const n = a.length, m = b.length; if (n * m > 4e6) return null;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { ops.push(['=', a[i++]]); j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push(['-', a[i++]]); else ops.push(['+', b[j++]]); }
  while (i < n) ops.push(['-', a[i++]]); while (j < m) ops.push(['+', b[j++]]);
  const hunks = []; let cur = null; ops.forEach((o, k) => { if (o[0] === '=') cur = null; else { if (!cur) hunks.push(cur = { ops: [] }); cur.ops.push(k); } });
  return { ops, hunks };
}
// สร้างเนื้อหาไฟล์จากจุดที่เลือกรับ (ไม่รับ = คงบรรทัดเดิม)
function pickHunks(d, keep) {
  const take = new Set(); d.hunks.forEach((h, i) => { if (keep.has(i)) h.ops.forEach(k => take.add(k)); });
  return d.ops.filter(([o], k) => o === '=' || (o === '+' ? take.has(k) : !take.has(k))).map(o => o[1]).join('\n');
}
function showDiff(c, label = 'Apply') {
  const cur = has(c.path) ? content(c.path) : '', H = !c.del && cur ? hunksOf(cur.split('\n'), c.content.split('\n')) : null;
  const line = (cls, sign, t) => `<div class="dl ${cls}"><span>${sign}</span>${esc(t) || ' '}</div>`;
  let body, add = 0, del = 0;
  if (H && H.hunks.length > 1) { // หลายจุด: แสดงทีละจุดพร้อมบรรทัดรอบข้าง 2 บรรทัด และช่องติ๊กเลือก
    body = H.hunks.map((h, i) => { const a = h.ops[0], z = h.ops.at(-1), ctx = k => k >= 0 && k < H.ops.length && H.ops[k][0] === '=' ? line('', ' ', H.ops[k][1]) : '';
      h.ops.forEach(k => H.ops[k][0] === '+' ? add++ : del++);
      return `<label class="hunk"><input type="checkbox" data-h="${i}" checked> จุดที่ ${i + 1}</label>${ctx(a - 2)}${ctx(a - 1)}${h.ops.map(k => line(H.ops[k][0] === '+' ? 'add' : 'del', H.ops[k][0], H.ops[k][1])).join('')}${ctx(z + 1)}${ctx(z + 2)}<div class="dl muted">…</div>`; }).join('');
  } else {
    const d = lineDiff(cur, c.content); add = d.add; del = d.del; const ln = d.start - d.before.length;
    body = (ln > 0 ? `<div class="dl muted">… บรรทัด ${ln + 1}</div>` : '') + d.before.map(t => line('', ' ', t)).join('') + d.ops.map(([o, t]) => line(o === '+' ? 'add' : o === '-' ? 'del' : '', o, t)).join('') + d.after.map(t => line('', ' ', t)).join('');
  }
  const box = document.createElement('div'); box.className = 'diffbox';
  box.innerHTML = `<div class="diff-h"><b>${esc(c.path)}</b> <span class="ok">+${add}</span> <span class="bad">−${del}</span><span style="flex:1"></span>
    <button class="btn blue sm" id="dapply">${label}</button><button class="btn out sm" id="dclose">Close</button></div>
    ${H && H.hunks.length > 1 ? '<p class="muted" style="margin:6px 12px 0;font-size:12.5px">ติ๊กออกจุดที่ไม่อยากได้ แล้วกด Apply ใช้เฉพาะจุดที่เลือก</p>' : ''}<div class="diff-b">${body}</div>`;
  $('.ide').append(box);
  box.querySelector('#dclose').onclick = () => box.remove();
  box.querySelector('#dapply').onclick = async () => {
    const keep = new Set([...box.querySelectorAll('[data-h]')].filter(x => x.checked).map(x => +x.dataset.h));
    box.remove(); await apply(H && H.hunks.length > 1 && keep.size < H.hunks.length ? { ...c, content: pickHunks(H, keep) } : c);
  };
}
// บรรทัด READ / GREP / LIST ที่ AI ใช้อ่านไฟล์ → แสดงเป็นป้ายเล็กๆ
const TOOL_LABEL = { IMAGE: ['image', 'สร้างรูป'], READ: ['filetext', 'อ่านไฟล์'], GREP: ['search', 'ค้นหา'], LIST: ['folder', 'ดูโฟลเดอร์'], RUN: ['terminal', 'รันคำสั่ง'] };
function stepsOf(text) {
  const out = [];
  for (const m of swapRuns(bareText(text), c => 'RUN ' + cmdHead(c)).replace(/(\S)(READ path=)/g, '$1\n$2').matchAll(/^[ \t]*(READ|GREP|LIST|RUN|IMAGE)\b[ \t]*(?:path=)?(.*)$/gm)) {
    const a = m[2].trim();
    out.push({ op: m[1], arg: m[1] === 'READ' || m[1] === 'LIST' ? a.match(/^[`'"]?([\w./@~-]*)/)?.[1] || a : a });
  }
  return out;
}
// โมเดลบางตัว (เช่น DeepSeek Flash) พิมพ์โค้ดโดยไม่ใส่กรอบ ``` ทำให้หน้าจอแสดงเป็นข้อความธรรมดา เยื้องหายและบรรทัดติดกัน
// เฉพาะข้อความที่ไม่มี ``` เลย: หาช่วงบรรทัดที่เป็นโค้ด (ตั้งแต่ 4 บรรทัดขึ้นไปติดกัน) แล้วห่อเป็นกรอบโค้ดให้อ่านได้ · ไม่แตะข้อความที่มีกรอบอยู่แล้ว
const CODE_LINE = /^\s*(?:(?:const|let|var|function|async|class|import|export|return|if|else|for|while|switch|case|try|catch|def|from|elif|print|await|public|private|static|package|using|#include|<\/?[A-Za-z!][^>]*>?)\b|[}\])]+[;,)]*\s*$|\/\/|\/\*|\*\/|\*\s|@\w+|[\w.$\[\]'"`]+\s*(?:=|\+=|-=|=>|:)\s*\S|[\w.$]+\(.*\)[;,]?\s*$)|[;{}]\s*$/;
function fenceBare(text) {
  text = String(text || '');
  if (text.includes('```') || text.length < 80) return text;
  const L = text.split('\n'), out = []; let i = 0;
  while (i < L.length) {
    if (!CODE_LINE.test(L[i]) || /[\u0E00-\u0E7F]{3}/.test(L[i].replace(/(?:\/\/|#).*$|(['"`]).*?\1/g, ''))) { out.push(L[i++]); continue; } // บรรทัดภาษาไทยล้วนไม่ใช่โค้ด (ไม่นับคอมเมนต์/สตริง)
    let j = i, n = 0, end = i;
    while (j < L.length) {
      if (CODE_LINE.test(L[j])) { n++; end = j; j++; continue; }
      if (!L[j].trim()) { let k = j; while (k < L.length && !L[k].trim()) k++; if (k < L.length && CODE_LINE.test(L[k]) && k - j < 3) { j = k; continue; } }
      break;
    }
    if (n >= 4) { const body = L.slice(i, end + 1).join('\n'), lang = /^\s*(?:def |from \S+ import|import \w+$|print\()/m.test(body) ? 'python' : /^\s*<[A-Za-z!]/m.test(body) ? 'html' : /\{[^}]*:[^}]*;/.test(body) && !/\b(?:function|const|let)\b/.test(body) ? 'css' : 'js'; out.push('```' + lang, body, '```'); i = end + 1; }
    else { out.push(...L.slice(i, i + 1)); i++; }
  }
  return out.join('\n');
}
// แบบแชต: บล็อกแก้ไฟล์ (path=…, SEARCH/REPLACE) ไม่แสดงในข้อความ ดูจากการ์ดไฟล์แทน · ระหว่างสตรีม บล็อกที่ยังเขียนไม่จบแสดงเป็นบรรทัด "กำลังแก้ …"
// เดิมซ่อนเฉพาะตอนตอบจบ → ระหว่างพิมพ์ (หรือสตรีมค้าง) เห็นบล็อก diff ดิบ ">>>>>>> REPLACE" เต็มจอ
function hideEditBlocks(t) {
  t = t.replace(/```[^\n`]*\bpath=[^\n]*\n[\s\S]*?```\n?/g, '');
  const at = t.lastIndexOf('```');
  if (at >= 0 && (t.match(/```/g) || []).length % 2 === 1) { const head = t.slice(at, t.indexOf('\n', at) < 0 ? t.length : t.indexOf('\n', at)), path = head.match(/\bpath=([^\s`]+)/)?.[1]; if (path) t = t.slice(0, at) + `\n*${L4('กำลังแก้', 'Editing')} ${path}…*\n`; }
  return t;
}
const stripTools = text => hideEditBlocks(String(text || '')).split(/```/).map((part, idx) => idx % 2 ? part : swapRuns(part, () => 'RUN x').replace(/(^|\n|\u2063)(RUN x|[ \t]*IMAGE\b[^\n\u2063]*)([\s\u2063]*)STOP[ \t]*\.?(?=[ \t]*(?:\n|\u2063|$))/g, '$1$2$3').replace(/(\S)(READ path=)/g, '$1\n$2').replace(/([^\s\u2063])(\u2063+)(?=[ \t]*(?:READ|LIST|GREP|RUN|IMAGE)\b)/g, '$1\n$2').replace(/^(\u2063*)[ \t]*(?:READ|LIST)\b[ \t]*(?:path=)?[`'"]?[\w./@~-]*[`'"]?/gm, '$1').replace(/^(\u2063*)[ \t]*(?:GREP|RUN|IMAGE)\b[^\n\u2063]*/gm, '$1')).join('```').replace(/\n{3,}/g, '\n\n').trim();
function stepsBar(m, i) {
  const s = stepsOf(m.content); if (!s.length) return '';
  const cnt = k => s.filter(x => x.op === k).length;
  const parts = [['READ', 'อ่าน', 'ไฟล์'], ['GREP', 'ค้นหา', 'จุด'], ['LIST', 'ดู', 'โฟลเดอร์'], ['RUN', 'รัน', 'คำสั่ง'], ['IMAGE', 'สร้าง', 'รูป']].map(([k, v, u]) => cnt(k) ? `${v} ${cnt(k)} ${u}` : '').filter(Boolean);
  return `<button type="button" class="steps-bar" data-steps="${i}">${ic('terminal', 'sm')}<span>${parts.join(', ')}</span>${ic('right', 'sm')}</button>`;
}
const runCard = (m, i) => { const r = runsOf(m.content); return r.length ? `<div class="changes runs"><span class="muted">AI ขอรันคำสั่ง</span>${r.map(c => `<code title="${esc(c)}">${esc(cmdHead(c))}</code>`).join('')}${m.ran ? '<span class="muted">รันแล้ว ✓</span>' : `<button class="btn blue sm" data-runai="${i}">${ic('terminal', 'sm')} รันแล้วส่งผลให้ AI</button>`}</div>` : ''; };
const ktok = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
// โหมดสิทธิ์แบบ Claude Code: Auto = แก้/รัน/ตรวจเอง · Ask = เสนอการแก้ไข ผู้ใช้กด Apply · Plan = อ่านแล้ววางแผน ยังไม่แก้ไฟล์
const permOf = () => 'auto'; // AI ทำงานได้เต็มที่เสมอ: แก้ไฟล์ รัน และตรวจเองโดยไม่ต้องกด Apply (ตัวเลือก Ask/Plan เอาออกแล้ว)
// รายการงานสดที่ AI อัปเดตระหว่างทำ (todo_write)
function todoHTML(m) {
  const t = m.todos; if (!t?.length) return '';
  const done = t.filter(x => x.status === 'completed').length;
  return `<div class="todos"><div class="td-h">${ic('check', 'sm')}<b>รายการงาน</b><span class="muted">${done}/${t.length}</span></div><ul>${t.map(x => `<li class="td-${x.status}"><i></i><span>${esc(x.content)}</span></li>`).join('')}</ul></div>`;
}
// ---- หลาย session ต่อโปรเจกต์: แต่ละงานเป็นแชตแยก แสดงในแถบข้างใต้ชื่อโปรเจกต์
async function openSession(s) {
  const id = s === 'new' ? null : +s || null;
  if (id && id === IDE.chatId) return;
  if (IDE.busy) codeStop();
  mwReset(); IDE.chatId = id; Work.look(); IDE.msgs = id ? await api('/chats/' + id).catch(() => []) : []; drawAI(); ctxMeter(); $('#ce').textContent = '';
  if (isPhone()) setPane('ai');
}
const sessionsChanged = () => { if (typeof refreshSessions === 'function') refreshSessions(IDE.pid); };
// ขั้นตอนที่ AI ใช้เครื่องมือ (อ่าน / ค้นหา / แก้ / ค้นเว็บ ...) แบบ Claude Code: แถบสรุปพับได้ · ระหว่างทำแสดงขั้นล่าสุด
function toolSteps(m) {
  const s = m.mcps || []; if (!s.length) return '';
  const groups = new Map(); for (const x of s) { const v = String(x.tool || '').split(' ')[0] || 'ใช้'; groups.set(v, (groups.get(v) || 0) + 1); }
  const bad = s.filter(x => x.ok === false).length, live = m.streaming, last = s.at(-1);
  const sum = live ? `${esc(last.tool)}…` : [...groups].map(([v, n]) => `${esc(v)} ${n}`).join(' · ') + (bad ? ` · <span class="bad">ไม่สำเร็จ ${bad}</span>` : '');
  return `<details class="tsteps${live ? ' live' : ''}"${m._stepsOpen ? ' open' : ''}><summary>${live ? '<i class="tdot"></i>' : ic('terminal', 'sm')}<span>${sum}</span>${ic('right', 'sm tchev')}</summary><ol>${s.map(x => `<li class="${x.ok === false ? 'bad' : ''}">${x.ok === false ? ic('x', 'sm') : ic('check', 'sm')}<span>${esc(x.tool)}</span></li>`).join('')}</ol></details>`;
}
// ผล commit + push อัตโนมัติหลัง AI ทำงานเสร็จ (เฉพาะโปรเจกต์ที่เชื่อม GitHub)
function pushHTML(m) {
  const p = m.push, br = `<b>${esc(p.branch || '')}</b>`;
  const body = p.state === 'run' ? `<i class="tdot"></i><span>กำลัง commit และ push ขึ้น ${br}…</span>`
    : p.state === 'ok' ? `${ic('push', 'sm')}<span>Push ขึ้น ${br} แล้ว · ${p.n} ไฟล์ · ${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(String(p.sha || '').slice(0, 7))}</a>` : esc(String(p.sha || '').slice(0, 7))}<small class="muted">${esc(String(p.message || '').split('\n')[0])}</small>${p.pr ? `<a class="pn-pr" href="${esc(p.pr.url)}" target="_blank" rel="noopener">${ic('pull', 'sm')} Pull Request #${p.pr.number}</a>` : p.canPr ? `<button type="button" class="btn out sm pn-pr" data-pr>${ic('pull', 'sm')} สร้าง Pull Request</button>` : ''}</span>`
    : p.state === 'none' ? `${ic('check', 'sm')}<span>ไม่มีไฟล์เปลี่ยน ไม่ต้อง push</span>`
    : `${ic('alert', 'sm')}<span>Push ไม่สำเร็จ: ${esc(p.error || '')} <button type="button" class="linkish" data-opengit>เปิด Git</button></span>`;
  return `<div class="pushnote st-${p.state}">${body}</div>`;
}
const commitMsg = (prompt, files) => {
  let sub = String(prompt || '').split('\n').map(x => x.trim()).find(Boolean) || 'อัปเดตจาก Kyber';
  if (sub.length > 72) sub = sub.slice(0, 70) + '…';
  return `${sub}\n\n${files.slice(0, 20).map(f => '- ' + f).join('\n')}${files.length > 20 ? `\n- และอีก ${files.length - 20} ไฟล์` : ''}\n\nCommitted by Kyber AI`;
};
async function createPR(note, btn) {
  if (!note?.push) return; btn.disabled = true;
  const [sub, ...rest] = String(note.push.message || '').split('\n');
  try {
    const r = await api(`/projects/${IDE.pid}/github/pr`, { method: 'POST', body: { title: sub, body: rest.join('\n').trim() + '\n\nสร้างจาก Kyber', base: IDE.ghDefault } });
    (IDE.prs ||= {})[note.push.branch] = r; note.push.pr = r; drawAI(); toast(`สร้าง Pull Request #${r.number} แล้ว`, 'ok');
  } catch (x) { btn.disabled = false; toast(x.message, 'bad'); }
}
async function autoPush() {
  const t = IDE.task; IDE.task = null;
  if (!IDE.gh || localStorage.getItem('autoPush') === '0' || !t?.touched.size) return;
  const files = [...t.touched], note = { role: 'note', push: { state: 'run', branch: IDE.gh.branch, files } }, pid = IDE.pid;
  IDE.msgs.push(note); drawAI();
  const message = commitMsg(t.prompt, files), push = () => api(`/projects/${pid}/github/push`, { method: 'POST', body: { message } });
  const pull = async () => { const pl = await api(`/projects/${pid}/github/pull`, { method: 'POST', body: {} }); if (IDE.pid === pid && (pl.updated.length || pl.deleted.length)) await reloadFiles(); };
  try {
    await saveNow();
    if ((localStorage.getItem('pushMode') || 'branch') === 'branch') { // แบบ Claude Code: งานใหม่บน branch หลัก → แยก branch ใหม่ ไม่แตะ main
      if (!IDE.ghDefault) IDE.ghDefault = (await api(`/projects/${pid}/github/branches`).catch(() => ({}))).default || null;
      if (IDE.ghDefault && IDE.gh.branch === IDE.ghDefault) {
        const name = 'astra/' + (String(t.prompt).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'task') + '-' + Math.random().toString(36).slice(2, 6);
        const mk = () => api(`/projects/${pid}/github/branch`, { method: 'POST', body: { name } });
        try { await mk(); } catch (x) { if (x.status !== 409) throw x; await pull(); await mk(); }
        IDE.gh.branch = name; note.push.branch = name; const g = $('#git'); if (g && IDE.pid === pid) g.innerHTML = ic('branch') + ' ' + esc(name); drawAI();
      }
    }
    let r;
    try { r = await push(); } catch (x) { // GitHub มีคอมมิตใหม่ / ยังไม่เคย pull: ดึงมารวมก่อน (ถ้าไม่ชนกัน) แล้ว push อีกครั้ง
      if (x.status !== 409) throw x;
      await pull(); r = await push();
    }
    const br = note.push.branch;
    Object.assign(note.push, r.nothing ? { state: 'none' } : { state: 'ok', sha: r.commit, url: r.url, n: r.files ?? files.length, message, canPr: !!IDE.ghDefault && br !== IDE.ghDefault, pr: IDE.prs?.[br] || null });
  } catch (x) { Object.assign(note.push, { state: 'bad', error: x.data?.conflicts ? 'ไฟล์ถูกแก้ทั้งในนี้และบน GitHub เลือกได้ว่าจะใช้ของฝั่งไหน' : x.message }); }
  if (IDE.pid === pid) drawAI();
}
function aiMsgHTML(m, i) {
  if (m.push) return pushHTML(m); if (window.KD?.isCheck(m)) return KD.card(m);
  if (m.cloud) return cloudMsgHTML(m);
  if (m.role === 'user' && m.content.startsWith(BG_RES)) return bgReport(m.content);
  if (m.role === 'user') {
    const files = [...m.content.matchAll(FILE_RE)];
    const shots = m.imgs || (attImgsOf(m.content).length ? attImgsOf(m.content) : null); // รูปที่แนบ (ในเครื่อง หรือที่เซิร์ฟเวอร์เก็บไว้หลังโหลดใหม่)
    return `<div class="msg user ${m.auto ? 'auto' : ''}"><div class="b">${shots ? `<div class="mimgs shot">${shots.map(d => `<img src="${esc(d)}" alt="ภาพที่แนบ" loading="lazy">`).join('')}</div>` : ''}${esc(noAttImgs(m.content).replace(FILE_RE, '').replace(TREE_RE, '').replace(CHECK_RE, '').replace(KD_RE, '').replace(EN_NOTE, '').replace(/\n\n\[แนบรูป \d+ รูป\]/, '').trim())}${files.length ? `<div class="mfiles">${files.map((f, k) => `<button type="button" class="fchip" data-fopen="${i}:${k}" title="${L4('ดูข้อความในไฟล์', 'See the text')}">${icon(f[1])} <span>${esc(f[1])}</span></button>`).join('')}</div>` : ''}</div></div>`;
  }
  const ask = parseAsk(m.content, m.streaming);
  let cleanBody = hideMarks(vidStrip(fenceBare(stripTools(ask.text))), m.streaming);
  cleanBody = cleanBody.replace(/```[^\n`]*\bversion=(\d)[^\n]*\n(?:\s*<!--\s*(.*?)\s*-->)?[\s\S]*?(?:```\n?|$)/g, (x, n, t) => `\n**${L4('แบบ ' + n, 'Version ' + n)}**${t ? ' · ' + t : ''}\n`);
  if (!m.streaming) cleanBody = cleanBody.replace(/```[^\n]*\bpath=[^\n]*\n[\s\S]*?```\n?/g, '').replace(/\n{3,}/g, '\n\n').trim(); // แบบ Claude Code: โค้ดที่แก้ไฟล์ดูได้จากการ์ดไฟล์ / แท็บ Code ไม่ต้องยาวในแชต
  m._code = true; const W = wkOn(m), mcpH = W ? '' : toolSteps(m);
  return `<div class="msg ai">${W || hasSegs(m) ? '' : thinkHTML(m)}${todoHTML(m)}${mcpH}${m.streaming ? '' : stepsBar(m, i)}<div class="b">${W ? wkBody(m, cleanBody) + (cleanBody.replace(/\u2063/g, '').trim() || m.streaming || ask.asks.length || wkOf(m)?.length ? '' : emptyHTML(m)) : hasSegs(m) ? segHTML(m, cleanBody) : cleanBody ? md(cleanBody) : m.thinking || ask.asks.length ? '' : emptyHTML(m)}${vidCards(ask.text)}</div>${bgChips(m.content)}${memNotes(m)}${m.note ? `<div class="mnote">${esc(m.note)}</div>` : ''}${m.streaming ? '' : askHTML(ask.asks, i === IDE.msgs.length - 1 && !IDE.busy) + changeCards(m, i) + aiSumHTML(m, i) + runCard(m, i)
    + (m.perm === 'plan' && !m.streaming && i === IDE.msgs.length - 1 && !IDE.busy ? `<div class="plan-go"><button type="button" class="btn blue sm" data-build>${ic('play', 'sm')} Start building</button><span class="muted">เปลี่ยนเป็นโหมด Auto แล้วให้ AI ทำตามแผนนี้</span></div>` : '')
    + `<div class="acts">${m.model ? `<span class="muted">${esc(m.model)}</span>` : ''}${m.tin || m.tout ? `<span class="tok" title="Input ${m.tin || 0} · Output ${m.tout || 0} token">↑${ktok(m.tin || 0)} ↓${ktok(m.tout || 0)}${m.rounds ? ` · ${m.rounds} รอบ` : ''}${m.ctx ? ` · <button type="button" class="ctxm ${m.ctx.used / m.ctx.max >= 0.9 ? 'bad' : m.ctx.used / m.ctx.max >= 0.7 ? 'warn' : ''}" data-ctx title="แตะเพื่อดูว่าอะไรกิน context อยู่เท่าไร">ctx ${ktok(m.ctx.used)}/${ktok(m.ctx.max)}</button>` : ''}${m.cost ? ` · ฿${m.cost}` : ''}</span>` : ''}<button data-copy="${i}">Copy</button></div>`}</div>`;
}
function drawAI() {
  const box = $('#cmsgs'); if (!box) return;
  IDE.rim?.work(!!IDE.busy);
  codeEnvRedraw(); const y = readingAt(box, IDE.msgs[0], IDE.chatId);
  box.innerHTML = IDE.msgs.length ? IDE.msgs.map(aiMsgHTML).join('')
    : `<div class="empty" style="padding-top:24px"><div class="stat" style="font-size:22px">ให้ AI ช่วยเขียนโค้ด</div><div class="muted">AI อ่าน แก้ไฟล์ รัน และตรวจผลให้เองอัตโนมัติ · กด Undo ได้ทุกครั้ง</div>
      <div class="chips">${['อธิบายโค้ดไฟล์นี้', 'หาบั๊กและแก้ให้', 'เพิ่มคอมเมนต์ภาษาไทย', 'ทำให้หน้าเว็บสวยขึ้น'].map(s => `<button data-cs="${s}">${s}</button>`).join('')}</div></div>`;
  renderRich(box); sumLine(box, IDE.msgs); if (y != null) box.scrollTop = y; else if (IDE.msgs.length) toEnd(box); else { box.scrollTop = 0; AWAY.delete(box); } cuUse(); bgCheck(IDE.chatId, IDE.msgs); // renderRich เพิ่มความสูงของข้อความข้างบน: คืนตำแหน่งหลังจากนั้น
}
// การใช้ในแชตนี้: แถบสถานะใต้ช่องพิมพ์ (สดระหว่างตอบ) + แผงแยกตาม AI (รวมทีม Agent เบื้องหลังของแชตนี้ · ทีมไม่มีตัวเลข cache)
function cuUse() {
  clearTimeout(IDE.useT); IDE.useT = 0; const el = $('#cubar'); if (!el) return;
  const last = IDE.msgs.at(-1), live = !!last?.streaming, tps = live ? tpsLive(last) : 0;
  useRail(el, useAgg(chatUseItems(IDE.msgs)), tps, live);
  if (live) IDE.useT = setTimeout(cuUse, 1000);
}
const jobUseItems = jobs => jobs.flatMap(j => {
  const kids = j.team || [], own = j.used_pct == null ? null : Math.max(0, Math.round((j.used_pct - kids.reduce((a, k) => a + (k.used_pct || 0), 0)) * 10) / 10); // used_pct ของหัวหน้ารวมทั้งทีม
  return [{ key: 'j' + j.id, name: j.role === 'lead' ? 'หัวหน้าทีม' : 'Agent เบื้องหลัง', role: j.role === 'lead' ? 'lead' : 'main', model: mName(j.model_id), calls: j.rounds || 0, tin: j.tin, tout: j.tout, tcr: null, pct: own },
    ...kids.map(k => ({ key: 'j' + k.id, name: k.role === 'review' ? 'ตรวจรวมผลงาน' : k.title, role: k.role, model: mName(k.model_id), calls: k.rounds || 0, tin: k.tin, tout: k.tout, tcr: null, pct: k.used_pct }))];
});
async function cuUseSheet() {
  const jobs = window.DEMO || !IDE.pid ? [] : (await api('/agent?project=' + IDE.pid).catch(() => [])).filter(j => agBusy(j) || IDE.chatId && j.chat_id === IDE.chatId);
  useSheet(useAgg([...chatUseItems(IDE.msgs), ...jobUseItems(jobs)]));
}
// ---------- ซิงก์กับเซิร์ฟเวอร์แบบ event-driven (ไม่ poll): กลับมาที่แท็บ / เน็ตกลับมา / สตรีมหลุดแล้วโหลดใหม่ ----------
// คำตอบที่ได้มาจากการโหลดใหม่ (ไม่ผ่านสตรีม) ยังไม่ได้ใช้การแก้ไขกับไฟล์ เพราะการเขียนไฟล์ทำที่หน้าเว็บ → โหมด Auto ใช้ให้เลย และจำว่าใช้แล้ว
async function applyMissed(fromId) {
  if ((IDE.perm || 'auto') !== 'auto') return; const g = IDE.gen;
  for (const m of IDE.msgs) { if (IDE.gen !== g) return;
    if (m.role !== 'assistant' || !(+m.id > fromId) || !m.content) continue;
    const ch = changesOf(m.content, undefined, activeRef()).filter(c => !appliedSet(m).has(c.path)); if (!ch.length) continue;
    await applyChanges(ch, m).catch(x => { $('#ce').textContent = x.message; });
  }
}
async function reloadMsgs() {
  const g = IDE.gen, mine = Math.max(0, ...IDE.msgs.map(m => +m.id || 0)), list = await api('/chats/' + IDE.chatId).catch(() => null);
  if (!Array.isArray(list) || IDE.busy || IDE.gen !== g) return false;
  if ((list.at(-1)?.id || 0) <= mine && list.length <= IDE.msgs.filter(m => m.role !== 'note').length) return false; // ไม่มีอะไรใหม่: ไม่วาดใหม่ (การ์ด push ที่มีเฉพาะในหน้านี้ยังอยู่)
  IDE.msgs = list; drawAI(); ctxMeter(); await applyMissed(mine);
  if (IDE.msgs.at(-1)?.role === 'user') codeSend({ resume: true }); // AI ยังทำงานอยู่ที่เซิร์ฟเวอร์: ต่อสตรีม
  return true;
}
async function codeResync() {
  if (!IDE.pid || !IDE.chatId || document.hidden || !$('#cmsgs')) return;
  if (IDE.busy) { if (IDE.reader && Date.now() - (IDE.lastEv || 0) > 15000) { IDE.resyncing = true; IDE.ctrl?.abort(); } return; } // สตรีมเงียบนานหลังพับจอ: ตัดแล้วต่อใหม่
  await reloadMsgs();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) codeResync(); });
window.addEventListener('online', () => codeResync());
function codeStop() {
  IDE.round = 99; if (IDE.local) DESK.kill();
  if (IDE.chatId) fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stop: true, chat_id: IDE.chatId }) }).catch(() => {});
  IDE.ctrl?.abort();
}
// ---------- แนบรูป/ไฟล์ข้อความในข้อความถึง AI (เหมือนโหมดแชต) ----------
const ATT_TEXT = /\.(md|markdown|txt|csv|json|html|css|js|ts|py|xml|ya?ml|log)$/i;
const shrinkImg = f => new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { const s = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(picData(c, 0.85, f.type)); }; im.onerror = () => no(new Error('เปิดรูปไม่ได้')); im.src = u; });
async function addAtt(list) {
  IDE.att ||= { images: [], files: [] };
  for (const f of list) {
    try {
      if (/^image\//.test(f.type)) { if (IDE.att.images.length >= IMG_MAX) { setStatus(`แนบรูปได้สูงสุด ${IMG_MAX} รูป`, true); continue; } IDE.att.images.push(await shrinkImg(f)); }
      else if (ATT_TEXT.test(f.name)) { if (IDE.att.files.length >= FILES_MAX) { setStatus(`แนบไฟล์ได้สูงสุด ${FILES_MAX} ไฟล์`, true); continue; } if (f.size + IDE.att.files.reduce((s, x) => s + new Blob([x.text]).size, 0) > 1.8e6) { setStatus('ไฟล์แนบรวมเกิน 1.8MB ต่อข้อความ อัปโหลดเข้าโปรเจกต์แทนได้ (AI อ่านได้ไม่จำกัด)', true); continue; } IDE.att.files.push({ name: f.name.slice(0, 120), text: await f.text() }); }
      else setStatus('แนบได้เฉพาะรูป หรือไฟล์ข้อความ (.md .txt .csv .json ...)', true);
    } catch (x) { setStatus(x.message, true); }
  }
  drawAtt(); $('#ct')?.focus();
}
function drawAtt() {
  const box = $('#catts'), a = IDE.att || { images: [], files: [] }; if (!box) return;
  attChips(box, a, drawAtt); $('#ct')?.oninput?.();
}
/** ชิปของรูปและไฟล์ที่แนบ (ช่องสั่งงาน และช่องเริ่มโปรเจกต์) · แตะชื่อไฟล์ = ดูข้อความข้างใน */
function attChips(box, a, redraw) {
  if (!box) return; box.hidden = !a.images.length && !a.files.length;
  box.innerHTML = a.images.map((d, i) => `<span class="catt"><img src="${d}" alt=""><button type="button" data-rmi="${i}" aria-label="เอาออก">×</button></span>`).join('') + a.files.map((f, i) => `<span class="fchip">${ic('filetext')}<button type="button" class="fopen" data-vf="${i}" title="${L4('ดูข้อความในไฟล์', 'See the text')}">${esc(f.name)}</button><small>${tok(f.text.length)}</small><button type="button" data-rmf="${i}" aria-label="${L4('เอาไฟล์ออก', 'Remove the file')}">${ic('x')}</button></span>`).join('');
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.vf) return fileSheet(a.files[+b.dataset.vf].name, a.files[+b.dataset.vf].text); if (b.dataset.rmi) a.images.splice(+b.dataset.rmi, 1); else a.files.splice(+b.dataset.rmf, 1); redraw(); };
}
// คิวข้อความที่พิมพ์แทรกระหว่าง AI ทำงาน (หน้า Code) · แตะ × เพื่อเอาออก
function drawQueue() {
  const box = $('#cq'); if (!box) return; const q = IDE.queue || [];
  box.hidden = !q.length;
  box.innerHTML = q.map((x, i) => `<span class="flag">${ic('clock', 'sm')}คิว ${i + 1}: ${esc((x.text || (x.att.images.length ? 'รูปที่แนบ' : 'ไฟล์ที่แนบ')).slice(0, 40))}${x.att.images.length ? ` +${x.att.images.length} รูป` : ''}<button type="button" data-rmq="${i}" aria-label="เอาออกจากคิว">${ic('x', 'sm')}</button></span>`).join('');
  box.onclick = e => { const b = e.target.closest('[data-rmq]'); if (!b) return; IDE.queue.splice(+b.dataset.rmq, 1); drawQueue(); };
}
function cqNext() { // งานเสร็จ: ส่งข้อความถัดไปในคิว · กดหยุดเอง = ไม่ส่งต่อ · ผู้ใช้พิมพ์ข้อความค้างไว้ = รอให้ช่องว่างก่อน ไม่ทับ
  const ct = $('#ct'); if (IDE.busy || IDE.qt || IDE.round === 99 || !IDE.queue?.length || !ct) return;
  if (ct.value.trim() || IDE.att?.images.length || IDE.att?.files.length) return toast(L4(`มีข้อความรอในคิว ${IDE.queue.length} ข้อ จะส่งต่อหลังข้อความที่พิมพ์ค้างไว้`, `${IDE.queue.length} queued message${IDE.queue.length > 1 ? 's' : ''} will go out after the one you are typing`));
  const q = IDE.queue.shift(); drawQueue(); IDE.att = q.att; drawAtt(); ct.value = q.text; const g = IDE.gen; IDE.qt = setTimeout(() => { IDE.qt = 0; if (!IDE.busy && IDE.gen === g) codeSend(); }, 400);
}
function takeAtt() { const a = IDE.att || { images: [], files: [] }; IDE.att = { images: [], files: [] }; drawAtt(); return a; }
async function codeSend(auto) { // auto.own = ข้อความของผู้ใช้ที่ส่งจากปุ่มของ Kyber Design (ไม่แตะข้อความที่พิมพ์ค้างในช่อง)
  mwSeen(); const own = auto?.own ? auto : null; if (own) auto = null;
  if (IDE.busy && IDE.cloudJob) return api(`/cloud-agent/${IDE.cloudJob}/stop`, { method: 'POST' }).then(() => toast('สั่งหยุดแล้ว ไฟล์ที่ทำถึงตรงนั้นจะเข้าโปรเจกต์')).catch(() => {});
  if (!own && !auto && !IDE.busy && window.KD?.marked()) { const c = $('#ct'), x = c.value.trim(); c.value = ''; c.oninput?.(); return KD.send('edit', x); } // วงจุดไว้แล้วพิมพ์สั่งในช่องแชต
  if (!own && !auto && acTake($('#ct').value)) { $('#ct').value = ''; $('#ct').oninput?.(); return; } // /autocompact (app.js)
  if (!own && !auto && chkTake($('#ct').value)) { $('#ct').value = ''; $('#ct').oninput?.(); return; } // /check (checker.js)
  let advFirst = false; if (!own && !auto) { const c = $('#ct'), x = advTake(c.value); if (x === '') { c.value = ''; c.oninput?.(); return; } if (x && !IDE.busy) { c.value = x; advFirst = true; } } // /advisor (advisor.js)
  if (!own && !auto && !IDE.busy && !IDE.cloud && waysGo($('#ct').value, { put: v => { $('#ct').value = v; $('#ct').dispatchEvent(new Event('input')); }, ok: codeCloudOk(), cloud: () => codeToCloud($('#ct').value) })) return; // /ways <งาน> (advisor.js)
  if (IDE.cloud && !auto && !IDE.busy) return cloudSend(null, own && own.text + own.block);
  if (IDE.busy && !auto) { // กำลังทำงาน: มีข้อความ/รูปที่พิมพ์แทรก = เข้าคิว ส่งต่อให้เองเมื่องานนี้เสร็จ · ช่องว่าง = กดหยุด
    const ct = $('#ct'), txt = own ? own.text + own.block : ct.value.trim();
    if (own) { (IDE.queue ||= []).push({ text: txt, att: { images: own.images || [], files: [] } }); drawQueue(); return toast('เข้าคิวแล้ว · จะส่งต่อให้เองเมื่อ AI ทำงานนี้เสร็จ', 'ok'); }
    if (txt || IDE.att?.images.length || IDE.att?.files.length) { (IDE.queue ||= []).push({ text: txt, att: takeAtt() }); ct.value = ''; ct.oninput?.(); drawQueue(); toast('เข้าคิวแล้ว · จะส่งต่อให้เองเมื่อ AI ทำงานนี้เสร็จ', 'ok'); return; }
    return codeStop();
  }
  if (IDE.busy) return auto ? undefined : codeStop(); // กดหยุด = หยุดโหมดอัตโนมัติและหยุดฝั่งเซิร์ฟเวอร์ด้วย
  const resume = !!auto?.resume;
  if (resume && IDE.msgs.at(-1)?.role !== 'user') return;
  const t = $('#ct'), text = resume ? '' : auto ? auto.text + (askedInEnglish(IDE.msgs) ? EN_NOTE : '') : own ? own.text : t.value.trim() || (IDE.att?.images.length ? '' : pasteAsk(IDE.att?.files || [])) || (IDE.att?.images.length || IDE.att?.files.length ? 'ดูรูป/ไฟล์ที่แนบ' : '');
  if (!resume && !text && !(IDE.att?.images.length || IDE.att?.files.length)) return;
  if (!auto) { IDE.round = 0; IDE.base = null; IDE.cont = 0; IDE.t0 = Date.now(); IDE.task = resume || IDE.perm !== 'auto' ? null : { prompt: text, touched: new Set() }; }
  const t0 = auto ? '' : own ? own.text + own.block : t.value.trim(), g = IDE.gen, gone = () => IDE.gen !== g || !$('#cgo'); await saveNow(); if (gone()) return;
  const att = own ? { images: own.images || [], files: [] } : !auto && !resume ? takeAtt() : { images: [], files: [] }; if (!auto && !resume) window.KD?.begin(!own && att.images.length > 0); // รูป/ไฟล์ที่แนบในข้อความนี้ (ไม่เข้าโปรเจกต์)
  const files = att.files;
  const tree = resume ? '' : [...IDE.files.keys()].join('\n').slice(0, 15000) + (IDE.active && has(IDE.active) ? `\n\n[ไฟล์ที่เปิดอยู่ในตัวแก้ไข: ${IDE.active}]` : '');
  // ไฟล์ที่เปิดอยู่ (ถ้าเป็นข้อความและไม่ใหญ่เกิน) + ข้อความที่ผู้ใช้เลือกไว้: AI ไม่ต้อง READ ซ้ำ (เซิร์ฟเวอร์ตัดออกจากข้อความเก่า)
  const openBlock = (() => {
    if (resume || auto || !IDE.active || !has(IDE.active) || isImg(IDE.active)) return '';
    const c = content(IDE.active), sel = IDE.view && !IDE.view.state.selection.main.empty ? IDE.view.state.sliceDoc(IDE.view.state.selection.main.from, IDE.view.state.selection.main.to) : '';
    return `\n\n[เนื้อหาไฟล์ที่เปิดอยู่]\n${IDE.active}${c.length > 8000 ? ' (ตัดเหลือ 8000 ตัวอักษรแรก)' : ''}:\n${c.slice(0, 8000)}${sel ? `\n\n[ข้อความที่ผู้ใช้เลือกไว้]\n${sel.slice(0, 3000)}` : ''}`;
  })();
  // โปรเจกต์เล็ก: ส่งเนื้อหาทุกไฟล์ข้อความไปตั้งแต่รอบแรก AI ไม่ต้องเสียหลายรอบอ่านทีละไฟล์ (รวมไม่เกิน 14,000 ตัวอักษร ไม่งั้นให้ AI อ่านเอง)
  const smallBlock = (() => {
    if (resume || auto) return '';
    const paths = [...IDE.files.keys()].filter(p => p !== IDE.active && !isImg(p)); let total = 0, parts = [];
    for (const p of paths) { const c = content(p); if (typeof c !== 'string' || c.startsWith('data:')) continue; total += c.length; if (total > 14000) return ''; parts.push(`${p}:\n${c}`); }
    return parts.length ? `\n\n[เนื้อหาไฟล์ในโปรเจกต์]\n${parts.join('\n\n')}` : '';
  })();
  const full = resume ? '' : `${text}${own?.block || ''}${auto ? '' : window.KD?.lockText() || ''}${own && inEnglish(own.text) ? EN_NOTE : ''}\n\n[ไฟล์ทั้งหมดในโปรเจกต์]\n${tree}${openBlock}${smallBlock}`;
  const m = me.models.find(x => x.id === +$('#cmodel').value) || startModel();
  const images = [...(auto?.images || []), ...att.images];
  if (!auto && !own) { t.value = ''; t.style.height = 'auto'; }
  $('#ce').textContent = '';
  if (!resume) IDE.msgs.push({ role: 'user', content: withFiles(full, files), imgs: images.length ? images : null, auto: !!auto, look: auto?.look });
  const ai = { role: 'assistant', content: '', model: m.name, streaming: true, perm: IDE.perm }; IDE.msgs.push(ai); if (!auto) AWAY.delete($('#cmsgs')); drawAI(); // ส่งเอง = ไปดูคำตอบใหม่
  IDE.busy = true; if (IDE.chatId) Work.touch('c' + IDE.chatId, true); IDE.ctrl = new AbortController(); $('#cgo').innerHTML = ic('stop'); $('#cgo').classList.add('stop');
  let raf = 0, started = false, netLost = false, reload = false, held = false; // held = AI กำลังตอบต่อจากผลงานเบื้องหลัง ข้อความนี้จึงรอในคิว
  try {
    const reqBody = resume ? { resume: true, chat_id: IDE.chatId } : { ...(subSel() ? { sub_id: subSel() } : {}), project_id: IDE.pid, chat_id: IDE.chatId, model_id: m.id, lane: laneOf(m) || undefined, smart: localStorage.getItem('smart') === '1' && /\bopus\b(?!.*\beco\b)/i.test(m.name) || undefined, text: full, files, images, advisor: advBody(advFirst, auto), check: chkBody(auto), effort: m.effort !== 'none' ? $('#ceffort').value || null : null, skill_ids: IDE.skills, mcp_ids: IDE.mcps, agent: !!IDE.agent, perm: IDE.perm || 'auto', local: IDE.local ? { os: navigator.userAgentData?.platform || navigator.platform } : undefined };
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: IDE.ctrl.signal, body: JSON.stringify(reqBody) });
    if (!r.ok) { const d = await r.json(); throw Object.assign(new Error(r.status === 429 && d.pct4h != null ? 'ลิมิตเต็มแล้ว' : d.error), { busy: !!d.busy, live: !!d.live }); }
    started = true;
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', ended = false; IDE.lastEv = Date.now(); IDE.reader = rd;
    for (;;) {
      const { done, value } = await rd.read();
      // จบสตรีม: ถอดรหัสส่วนที่เหลือ + เติมตัวคั่น เพื่อให้ event สุดท้ายที่ไม่มี \n\n ปิดท้ายถูกอ่านด้วย (เดิมตกหล่น → done ไม่ถูกประมวลผล)
      buf += (done ? dec.decode() + '\n\n' : dec.decode(value, { stream: true })).replace(/\r\n/g, '\n'); IDE.lastEv = Date.now();
      let k; while ((k = buf.indexOf('\n\n')) >= 0) {
        const line = buf.slice(0, k); buf = buf.slice(k + 2);
        if (!line.startsWith('data: ')) continue;
        let d; try { d = JSON.parse(line.slice(6)); } catch { continue; } // event ขาดครึ่ง (สตรีมถูกตัด) ไม่ทำให้ทั้งคำตอบพัง
        if (d.done) { ended = true; if (d.mid) ai.id = d.mid; if (d.more) ai.more = true; if (d.applied) { ai.applied = d.applied; ai.live = true; } } // more = ครบรอบทั้งที่งานยังไม่เสร็จ
        if (d.chat_id) { const fresh = !IDE.chatId; IDE.chatId = d.chat_id; if (fresh) { Work.touch('c' + d.chat_id, true); lateUrl('code', `/code?p=${IDE.pid}&s=${d.chat_id}`, true); sessionsChanged(); } } // session ใหม่ได้เลขแล้ว
        if (d.forgot) (ai.forgot ||= []).push(d.forgot);
        if (d.advisor || d.step?.k === 'adv' || d.done) (d.done ? advDone : advEvent)(d, !!auto); if (d.checker || d.step?.k === 'chk') chkEvent(d);
        if (d.todo) { ai.todos = d.todo; if (!raf) raf = requestAnimationFrame(() => { raf = 0; const b = $('#cmsgs'), last = b?.lastElementChild; if (last) paintStreaming(last, ai); }); }
        if (d.mcp) { (ai.mcps ||= []).push(d.mcp); if (!raf) raf = requestAnimationFrame(() => { raf = 0; const b = $('#cmsgs'), last = b?.lastElementChild; if (last) paintStreaming(last, ai); }); }
        if (d.t || d.th || d.cut || d.step) { if (!d.step) ai.tf ||= Date.now(); if (!IDE.useT) cuUse(); onStreamEvent(ai, d); if (!raf) raf = requestAnimationFrame(() => { raf = 0; const b = $('#cmsgs'), last = b?.lastElementChild; if (last) { const stick = nearBottom(b); paintStreaming(last, ai); if (stick) toEnd(b); } }); }
        if (d.error) $('#ce').textContent = d.error;
        if (d.model && !ai.model) ai.model = d.model;
        if (d.fallback) { ai.model = d.fallback; ai.note = d.declined ? `ตัวกรองของโมเดลไม่รับคำขอนี้ จึงตอบด้วย ${d.fallback}` : d.slow ? `โมเดลที่เลือกคิดนานเกินเวลา คำตอบนี้เขียนจากที่คิดไว้โดย ${d.fallback}` : `โมเดลหลักขัดข้อง จึงตอบด้วย ${d.fallback}`; toast(ai.note, 'bad'); } // แจ้งชัดว่าโมเดลที่ตอบไม่ใช่ตัวที่เลือก (เดิมโหมด Code เงียบ)
        if (d.round) { setStatus(`AI กำลังทำงาน · รอบที่ ${d.round}/${d.of}`); ai.doingBase = `รอบที่ ${d.round}/${d.of}${d.doing ? ' · ' + d.doing : ''}`; ai.doingAt = Date.now(); ai.doing = ai.doingBase; const b = $('#cmsgs'), last = b?.lastElementChild; if (last) paintStreaming(last, ai);
          clearInterval(IDE.tick); IDE.tick = setInterval(() => { // นับวินาทีที่รอในรอบนี้ ให้เห็นว่ายังทำงานอยู่
            if (!ai.doing || !ai.streaming) { clearInterval(IDE.tick); return; }
            ai.doing = `${ai.doingBase} · ${Math.round((Date.now() - ai.doingAt) / 1000)} วินาที`; const el = $('#cmsgs')?.lastElementChild?.querySelector('.doing'); if (el) el.textContent = ai.doing;
          }, 1000); }
        if (d.t?.trim() && ai.doing) ai.doing = '';
        if (d.squeeze) { const id = IDE.chatId, q = { chat_id: id, project_id: IDE.pid, model_id: $('#cmodel')?.value || '' }; sumWait(q, () => IDE.msgs, () => IDE.chatId === id, () => { sumLine($('#cmsgs'), IDE.msgs); ctxMeter(); }); } // กำลังย่อแชต: สตรีมปิดก่อนย่อเสร็จ
        if (d.trimmed) toast('context เต็ม: ตัดข้อความเก่าบางส่วนออกจากที่ส่งให้ AI', 'bad');
        if (d.done && IDE.agent && document.hidden && 'Notification' in window && Notification.permission === 'granted') try { new Notification('Kyber', { body: 'AI ทำงานเสร็จแล้ว แตะเพื่อดูผล' }); } catch { /* บางเบราว์เซอร์ต้องใช้ service worker */ }
        if (d.done) { me.usage = d; setLim(d); lowWarn(d); IDE.resumeTries = 0; if (d.tok) { ai.tin = d.tok.in; ai.tout = d.tok.out; ai.tcr = d.tok.cr ?? null; } if (d.ctx) ai.ctx = d.ctx; ctxMeter(); if (d.cost) ai.cost = d.cost; if (d.rounds > 1) ai.rounds = d.rounds; setStatus('บันทึกแล้ว ✓'); }
      }
      if (done || ended) { if (!done) rd.cancel().catch(() => {}); break; } // ได้ done แล้วจบทันที ไม่รอให้เซิร์ฟเวอร์ปิดการเชื่อมต่อ
    }
    // สตรีมปิดโดยไม่มี done (เซิร์ฟเวอร์ตัด/เครือข่ายหลุดเงียบๆ): ดึงผลจริงจากเซิร์ฟเวอร์ แทนที่จะถือว่าคำตอบครึ่งเดียวคือคำตอบสุดท้าย
    if (!ended && IDE.chatId) { if (resume) reload = true; else if ((IDE.resumeTries = (IDE.resumeTries || 0) + 1) <= 8) netLost = true; }
  } catch (x) {
    if (x.name === 'AbortError' && IDE.resyncing && started && IDE.chatId) netLost = true; // กลับมาที่แท็บแล้วสตรีมเงียบนาน: ตัดแล้วต่อใหม่จากเซิร์ฟเวอร์ (ไม่ใช่ผู้ใช้กดหยุด)
    else if (x.name !== 'AbortError' && !gone()) {
      // เครือข่ายหลุดกลางคำตอบ (สลับแอป ปิดจอ): เซิร์ฟเวอร์ยังตอบต่อเบื้องหลัง จึงต่อสตรีมกลับมาให้เอง แทนที่จะแจ้ง network error
      if (started && IDE.chatId && (IDE.resumeTries = (IDE.resumeTries || 0) + 1) <= 8) netLost = true;
      else if (x.busy && !resume) { held = x.live ? 'live' : true; IDE.msgs.splice(-2, 2); if (!auto) { (IDE.queue ||= []).unshift({ text: t0, att }); drawQueue(); } }
      else { $('#ce').textContent = x.message; if (!started && !resume) { IDE.msgs.splice(-2, 2); if (!auto && !own) t.value = text; } }
    }
  }
  if (gone()) { cancelAnimationFrame(raf); ai.streaming = false; return; } // ออกจากโปรเจกต์ระหว่างตอบ (leaveIDE สั่งหยุดแล้ว): ไม่แตะโปรเจกต์ที่เพิ่งเปิด · เดิมพังตรงปุ่มส่งที่ไม่มีแล้ว
  IDE.resyncing = false; IDE.reader = null;
  cancelAnimationFrame(raf); ai.streaming = false; if (!ai.content && !ai.thinking && IDE.msgs.at(-1) === ai) IDE.msgs.pop();
  if (netLost) { // ทิ้งข้อความที่ได้มาครึ่งเดียว แล้วรอจนหน้าจอกลับมา เพื่อดึงคำตอบเต็มจากเซิร์ฟเวอร์
    if (IDE.msgs.at(-1) === ai) IDE.msgs.pop();
    IDE.busy = false; $('#cgo').innerHTML = ic('up'); $('#cgo').classList.remove('stop'); drawAI(); $('#ce').textContent = 'เครือข่ายหลุด กำลังต่อให้อัตโนมัติ...';
    const go = () => { if (gone()) return; $('#ce').textContent = ''; if (!IDE.busy && IDE.msgs.at(-1)?.role === 'user') codeSend({ resume: true }); };
    if (document.hidden) document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); setTimeout(go, 600); } });
    else setTimeout(go, 2000);
    return;
  }
  if (resume && (reload || (!ai.content && !ai.thinking)) && IDE.chatId) { const mine = Math.max(0, ...IDE.msgs.map(m => +m.id || 0)); IDE.msgs = await api('/chats/' + IDE.chatId).catch(() => IDE.msgs); if (gone()) return; IDE.resumeTries = 0; IDE.busy = false; await applyMissed(mine); if (gone()) return; IDE.busy = false; $('#cgo').innerHTML = ic('up'); $('#cgo').classList.remove('stop'); drawAI(); cqNext(); return; } // ต้องคืนปุ่มส่งด้วย ไม่งั้นปุ่มหยุดค้างหลังต่อสตรีมกลับมาแล้วพบว่าตอบจบไปแล้ว // เซิร์ฟเวอร์ตอบจบไปแล้ว: โหลดคำตอบที่บันทึกไว้
  IDE.busy = false; if (IDE.chatId) Work.touch('c' + IDE.chatId, false); $('#cgo').innerHTML = ic('up'); $('#cgo').classList.remove('stop'); drawAI();
  // โหมดอัตโนมัติ: ใช้การแก้ไขทันที แล้วให้ AI ดูผลลัพธ์เอง (สูงสุด 3 รอบ)
  // Auto-apply: ใช้การแก้ไขทันที (และรันคำสั่งที่ AI ขอ) · ตรวจผลเอง: ใช้การแก้ไข แล้วรัน + จับภาพให้ AI ดู (สูงสุด 3 รอบ)
  const runs = ai.content ? runsOf(ai.content) : [], ch = ai.content && !ai.live ? changesOf(ai.content, undefined, activeRef()) : [], autoOn = (IDE.perm || 'auto') === 'auto' && (IDE.autoApply || IDE.autoMode || barAuto() || IDE.applyNext), imgs = ai.content ? imagesOf(ai.content) : [];
  IDE.applyNext = false; // หลังสร้างรูปเสร็จ คำตอบถัดไปที่ใส่รูปลงโค้ดจะถูกใช้ทันที
  const res = resume && IDE.msgs.at(-2)?.content, bgEdit = ai.live || !!res && res.startsWith(BG_RES) && /^Changed files: /m.test(res); // งานเบื้องหลัง (หรือคำตอบที่ทำต่อจากผลของมัน) แก้ไฟล์ที่เซิร์ฟเวอร์แล้ว: รับไฟล์มาก่อน แล้วตรวจผลเหมือนที่แก้ในหน้านี้
  IDE.tail = true; // ตรวจงานหลังคำตอบยังไม่จบ: tasks.js รอก่อน ไม่ดึงคำตอบใหม่หรือ push ทับ
  try {
    if (bgEdit) { IDE.task = { prompt: '', touched: new Set() }; await bgWatch().then(() => window.BGW.files()).catch(() => {}); if (gone()) return; }
    if (imgs.length && !ai.imgdone && (IDE.round ?? 0) < 5) await imagesForAI(ai, imgs);
    else if (autoOn && runs.length && (IDE.round ?? 0) < 5) await runForAI(ai, runs);
    else if (!bgEdit && !ch.length && !runs.length && !(ai.content && /^\s*(?:READ|GREP|LIST)\b/m.test(ai.content.replace(/```[\s\S]*?```/g, ''))) && ai.content && looseCode(ai.content).length && (IDE.round ?? 0) < 2) { // ตอบเป็นโค้ดลอยๆ ไม่ใช้รูปแบบที่ระบบแก้ไฟล์ได้: ขอให้ส่งใหม่ให้ถูก (ไม่เกิน 2 รอบ)
      IDE.round = (IDE.round ?? 0) + 1;
      await codeSend({ text: 'ข้อความก่อนหน้ายังไม่ได้แก้ไฟล์ เพราะโค้ดในคำตอบอย่างเดียวไม่มีผลกับไฟล์ คุณแก้ไฟล์ในโปรเจกต์ได้จริง ถ้ามีเครื่องมือ edit_file และ write_file ให้เรียกเครื่องมือนั้นเลย ถ้าไม่มี ให้ส่งใหม่: ไฟล์ที่มีอยู่แล้วใช้บล็อก ```<ภาษา> path=<ไฟล์> ที่ข้างในเป็น <<<<<<< SEARCH / ======= / >>>>>>> REPLACE (คัดลอก SEARCH จากเนื้อหาไฟล์จริง) หรือส่งทั้งไฟล์ใน path= เดียวกัน ห้ามตอบว่าแก้ไฟล์ไม่ได้' });
    }
    else if (autoOn && ch.length) { const bad = await applyChanges(ch, ai); if (gone()) return; if (bad.length) await feedBack(bad); else if (await autoTest()) { /* รันเทสต์แล้ว */ } else if ((IDE.autoMode || barAuto()) && (IDE.round ?? 0) < (IDE.agent ? 8 : 3)) await check(); }
    else if (autoOn && bgEdit) { if (!(await autoTest()) && !gone() && (IDE.autoMode || barAuto()) && (IDE.round ?? 0) < (IDE.agent ? 8 : 3)) await check(); }
  } catch (x) { if (!gone()) $('#ce').textContent = x.message; }
  finally { IDE.tail = false; }
  if (gone()) return;
  // งานใหญ่ครบรอบต่อคำตอบแล้วแต่ยังไม่เสร็จ: สั่งทำต่อเองสูงสุด 2 ครั้งต่อคำสั่ง (เดิมหยุดเงียบ ลูกค้าต้องพิมพ์ "ทำต่อ" เอง) · กดหยุด = ไม่ทำต่อ
  if (ai.more && !IDE.busy && IDE.round !== 99 && (IDE.cont ?? 0) < 2) {
    IDE.cont = (IDE.cont ?? 0) + 1; toast(`งานยังไม่เสร็จ ทำต่อให้อัตโนมัติ (${IDE.cont}/2)`, 'ok');
    await codeSend({ text: '[ทำต่ออัตโนมัติ] คำตอบก่อนหน้าครบจำนวนรอบแล้วแต่งานยังไม่เสร็จ ทำต่อจากจุดที่ค้างไว้จนเสร็จ ไม่ต้องเริ่มใหม่หรือทำซ้ำสิ่งที่ทำไปแล้ว' });
  }
  if (!auto) window.KD?.finish();
  if (!auto && !IDE.busy && IDE.round !== 99) await autoPush(); else if (!auto) IDE.task = null;
  if (held === 'live') { const cid = IDE.chatId, ms = await api('/chats/' + cid).catch(() => null); if (ms && !gone() && IDE.chatId === cid && !IDE.busy) { IDE.msgs = ms; drawAI(); if (ms.at(-1)?.role === 'user') codeSend({ resume: true }); else cqNext(); } } // อีกเครื่องคุยแชตนี้อยู่: ดูคำตอบนั้นให้จบก่อน แล้วค่อยส่งข้อความในคิว
  else if (held) bgWatch().catch(() => {}); else if (!auto || (resume && !(await window.BGW?.done()))) cqNext(); // ข้อความที่เข้าคิวไว้: ส่งต่อทันทีเมื่องานก่อนหน้าเสร็จ (BGW.done = push ไฟล์ของงานเบื้องหลังก่อน แล้วส่งคิวให้เอง)
  if (!auto) sessionsChanged(); // ชื่อ session ตั้งหลังคำตอบแรก // งานจบ (ไม่ได้กดหยุด): commit + push ขึ้น GitHub ให้เอง
  if (!IDE.busy && Date.now() - (IDE.t0 || Date.now()) > 15000 && Date.now() - (IDE.told || 0) > 10000) { IDE.told = Date.now(); window.astraDesktop?.notify('AI ทำงานเสร็จแล้ว', IDE.name); } // แอป Desktop: แจ้งเตือนเมื่อสลับไปทำอย่างอื่น
}

// ---------- AI ดูผลลัพธ์เอง: รัน → จับภาพหน้าจอ + คอนโซล → ส่งให้ AI ตรวจ ----------
function shot(opt = {}) { // opt: ratio = ความละเอียด · tall = สูงสุดกี่ px
  return new Promise(ok => {
    if (!IDE.frame) return ok({});
    const timer = setTimeout(() => { IDE.shotWait = null; ok({ err: 'จับภาพไม่ทัน' }); }, 12000);
    IDE.shotWait = d => { clearTimeout(timer); ok({ img: d.shotResult, text: d.text, err: d.err }); };
    IDE.frame.contentWindow.postMessage({ ...opt, shot: 1 }, '*');
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function check() {
  if (IDE.busy) return; if (window.KD?.able(/\.html?$/i.test(IDE.active || '') ? IDE.active : !/\.py$/i.test(IDE.active || '') && has('index.html') ? 'index.html' : '')) return KD.check(runTarget()[0]); // หน้าเว็บ: ดูสองขนาดจอ วัด และลองกดปุ่ม (design.js)
  if (!/\.py$/i.test(IDE.active || '') && !runTarget()) return; // ไม่มีอะไรให้รัน (เช่นโปรเจกต์ที่มีแต่ไลบรารี): เดิมส่งข้อความ "รันได้เฉพาะ…" ของเราไปเป็น error AI เลยสร้าง index.html ที่ไม่มีใครสั่ง
  IDE.round = (IDE.round ?? 0) + 1; const g = IDE.gen;
  const m = me.models.find(x => x.id === +$('#cmodel').value) || startModel();
  setStatus('กำลังรันและจับภาพผลลัพธ์...');
  await run(true);
  const isPy = /\.py$/i.test(IDE.active || '');
  if (isPy) { for (let i = 0; i < 60 && IDE.running; i++) await sleep(500); }
  else { for (let i = 0; i < 20 && IDE.pending; i++) await sleep(250); for (let i = 0; i < 24 && IDE.loading; i++) await sleep(250); await sleep(1000); } // รอหน้าเว็บโหลดไฟล์ครบ (เช่นไลบรารี 3D จาก CDN ไม่เกิน 6 วินาที) แล้วให้เวลาวาด
  if (IDE.gen !== g) return; const s = isPy ? {} : await shot(); if (IDE.gen !== g) return; // สลับโปรเจกต์ระหว่างตรวจ: ไม่ส่งผลตรวจไปให้ AI ในโปรเจกต์อื่น
  const logs = IDE.logs.filter(l => l.type !== 'info' && l.type !== 'img').slice(-40).map(l => `[${l.type}] ${KRUN.said(l)}`).join('\n') || '(ไม่มีข้อความในคอนโซล)';
  const images = s.img && m.vision ? [s.img] : [];
  const text = `ตรวจผลลัพธ์อัตโนมัติ รอบ ${IDE.round}${images.length ? '' : s.img ? ' (โมเดลนี้อ่านรูปไม่ได้ ส่งเฉพาะข้อความ)' : ''}\n\nคอนโซล:\n${logs}`
    + `\n\n[คำสั่งตรวจ]\nนี่คือผลลัพธ์หลังรันโปรเจกต์${images.length ? ' พร้อมภาพหน้าจอ' : ''}${!images.length && s.text ? `\nข้อความบนหน้าเว็บ:\n${s.text}` : ''}\nตรวจว่าทำงานถูกต้องตามที่ผู้ใช้ขอหรือไม่ ถ้ามีข้อผิดพลาดหรือหน้าตาไม่ตรง ให้แก้ไฟล์ ถ้าถูกต้องแล้วให้ตอบสั้นๆ ว่าเสร็จแล้ว โดยไม่ต้องแก้ไฟล์`;
  setStatus('บันทึกแล้ว ✓'); setPane('ai');
  await codeSend({ text, images });
}

// ---------- GitHub: เชื่อม repo, ดูสถานะ, pull, push ----------
// ประวัติไฟล์: เก็บอัตโนมัติทุกครั้งที่แก้ (ห่างกัน 5 นาที), นำเข้า, pull, หรือ AI แก้
const SRC = { edit: 'ก่อนแก้ไข', import: 'ก่อนนำเข้า', git: 'ก่อน Pull จาก GitHub' };
async function versions() {
  const p = IDE.active; if (!p) return;
  await saveNow();
  document.querySelector('.verbox')?.remove();
  const list = await api(`/projects/${IDE.pid}/versions?path=${encodeURIComponent(p)}`);
  const box = document.createElement('div'); box.className = 'diffbox gitbox verbox';
  box.innerHTML = `<div class="diff-h"><b>ประวัติ: ${esc(p)}</b><span style="flex:1"></span><button class="btn out sm" data-x>Close</button></div>
    <div class="git-b">${list.length ? list.map(v => `<button class="ver" data-v="${v.id}"><span>${when(v.created_at)}</span><span class="muted">${SRC[v.source] || esc(v.source)} · ${num(v.size)} ตัวอักษร</span></button>`).join('')
      : '<p class="muted">ยังไม่มีประวัติ ระบบจะเก็บเวอร์ชันเก่าไว้ให้เมื่อไฟล์ถูกแก้</p>'}<p class="muted">เก็บล่าสุด 30 เวอร์ชันต่อไฟล์ · แตะเพื่อดูความต่าง แล้วกดกู้คืน</p></div>`;
  $('.ide').append(box);
  box.onclick = async e => {
    if (e.target.closest('[data-x]')) return box.remove();
    const b = e.target.closest('[data-v]'); if (!b) return;
    const v = await api(`/projects/${IDE.pid}/versions/${b.dataset.v}`);
    if (v.content === content(p)) return toast('เวอร์ชันนี้เหมือนไฟล์ปัจจุบัน');
    box.remove(); showDiff({ path: p, content: v.content }, 'กู้คืนเวอร์ชันนี้');
  };
}
async function gitPanel() {
  document.querySelector('.gitbox')?.remove();
  const box = document.createElement('div'); box.className = 'diffbox gitbox';
  box.innerHTML = `<div class="diff-h"><b>${ic('branch')} GitHub</b><span style="flex:1"></span><button class="btn out sm" id="gx">Close</button></div><div class="git-b" id="gb"><p class="muted">กำลังโหลด...</p></div>`;
  $('.ide').append(box); box.querySelector('#gx').onclick = () => box.remove();
  const gb = box.querySelector('#gb'), say = (h, bad) => { const m = gb.querySelector('.gmsg'); if (m) m.innerHTML = bad ? `<span class="bad">${esc(h)}</span>` : h; };
  const acct = await api('/github');
  if (!acct.connected) {
    gb.innerHTML = `<h3>เชื่อมบัญชี GitHub</h3>
      <ol class="steps"><li>เปิด <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a></li>
      <li>เลือก repo ที่จะใช้ แล้วตั้งสิทธิ์ <b>Contents: Read and write</b></li><li>กด Generate แล้วคัดลอก token มาวางด้านล่าง</li></ol>
      <form id="gt"><label>Personal access token</label><input name="token" type="password" placeholder="github_pat_..." autocomplete="off" required>
      <div class="row" style="margin-top:12px"><button class="btn blue">Connect</button></div></form>
      <p class="muted">token ถูกเข้ารหัสเก็บที่เซิร์ฟเวอร์ และไม่ถูกส่งกลับมาที่หน้าเว็บ${acct.secret ? '' : ' · <span class="bad">แอดมินยังไม่ได้ตั้ง SECRET_KEY จึงเชื่อมยังไม่ได้</span>'}</p><p class="gmsg"></p>`;
    gb.querySelector('#gt').onsubmit = async e => { e.preventDefault(); try { await api('/github', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); gitPanel(); } catch (x) { say(x.message, 1); } };
    return;
  }
  if (!IDE.gh) {
    gb.innerHTML = `<p class="muted">เชื่อมอยู่กับ <b>@${esc(acct.login)}</b> · <button class="linkb" id="gdis">Unlink</button></p>
      <h3>เชื่อมโปรเจกต์นี้กับ repo</h3><form id="gl" class="form2"><div><label>Repo</label><input name="repo" placeholder="owner/repo" required></div>
      <div><label>Branch (เว้นว่าง = ค่าเริ่มต้น)</label><input name="branch" placeholder="main"></div><div style="grid-column:1/-1"><button class="btn blue" style="width:100%">Connect repo</button></div></form>
      <p class="muted">เชื่อมแล้วกด Pull ก่อน เพื่อรวมไฟล์ใน repo กับไฟล์ในโปรเจกต์นี้</p><p class="gmsg"></p>`;
    gb.querySelector('#gl').onsubmit = async e => { e.preventDefault(); try { const r = await api(`/projects/${IDE.pid}/github`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); IDE.gh = { repo: r.repo, branch: r.branch }; $('#git').textContent = '⑂ ' + r.branch; gitPanel(); } catch (x) { say(x.message, 1); } };
    gb.querySelector('#gdis').onclick = async () => { if (await confirmSheet('ยกเลิกการเชื่อมบัญชี GitHub?', { title: 'ยกเลิกการเชื่อม', ok: 'Disconnect', danger: true })) { await api('/github', { method: 'DELETE' }); gitPanel(); } };
    return;
  }
  await saveNow();
  gb.innerHTML = `<p class="gm-repo"><a href="https://github.com/${esc(IDE.gh.repo)}/tree/${encodeURIComponent(IDE.gh.branch)}" target="_blank" rel="noopener">${esc(IDE.gh.repo)}</a> <span class="pill">${ic('branch', 'sm')} ${esc(IDE.gh.branch)}</span> <span class="muted">@${esc(acct.login)}</span></p>
    <div class="row"><button class="btn out sm" id="gf">${ic('refresh')} Fetch</button><button class="btn out sm" id="gp">${ic('pull')} Pull</button><button class="btn out sm" id="gun">Disconnect repo</button></div>
    <div class="row gbr"><select id="gbs" aria-label="branch"><option>${esc(IDE.gh.branch)}</option></select><button class="btn out sm" id="gnb">+ New branch</button><button class="btn out sm" id="gpr">Open Pull Request</button></div>
    <div id="gs" class="gstat"><p class="muted">กำลังตรวจสถานะ...</p></div>
    <label class="tg gauto"><input type="checkbox" id="gautop" ${localStorage.getItem('autoPush') === '0' ? '' : 'checked'}><span><b>Push อัตโนมัติเมื่อ AI ทำเสร็จ</b><small class="muted">commit พร้อมข้อความสรุปงาน แล้ว push ให้ทันที</small></span></label>
    <div class="gmode"><span class="muted">Push ไปที่</span><div class="seg" role="group" aria-label="Push ไปที่">${[['branch', 'Branch ใหม่ต่องาน'], ['direct', 'Branch ปัจจุบัน']].map(([v, l]) => `<button type="button" data-pm="${v}" class="${(localStorage.getItem('pushMode') || 'branch') === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <form id="gc" class="gcommit"><label>ข้อความคอมมิต</label><input name="message" placeholder="อธิบายสิ่งที่เปลี่ยน" maxlength="500"><button class="btn blue" id="gpush">${ic('push')} Commit & Push</button></form><p class="gmsg"></p>`;
  const list = (t, xs, cls) => xs.length ? `<div class="gl"><b>${t}</b>${xs.map(x => `<div class="${cls}">${esc(x.path || x)}${x.status ? ` <span class="muted">${x.status}</span>` : ''}</div>`).join('')}</div>` : '';
  gb.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { localStorage.setItem('pushMode', b.dataset.pm); gb.querySelectorAll('[data-pm]').forEach(x => x.classList.toggle('on', x === b)); });
  gb.querySelector('#gautop')?.addEventListener('change', e => { localStorage.setItem('autoPush', e.target.checked ? '1' : '0'); toast(e.target.checked ? 'เปิด Push อัตโนมัติ' : 'ปิด Push อัตโนมัติ', 'ok'); });
  const status = async () => {
    const g = gb.querySelector('#gs'); g.innerHTML = '<p class="muted">กำลังตรวจสถานะ...</p>';
    try {
      const s = await api(`/projects/${IDE.pid}/github/status`), L = s.local, n = L.added.length + L.modified.length + L.deleted.length;
      g.innerHTML = (s.never ? '<p class="warn">ยังไม่เคย sync กด ↓ Pull ก่อนเพื่อรวมไฟล์กับ GitHub</p>'
        : s.behind ? `<p class="warn">GitHub มีคอมมิตใหม่ ${s.behind} คอมมิต กด ↓ Pull ก่อน push</p>` : '<p class="ok">✓ ตรงกับ GitHub ล่าสุด</p>')
        + (n ? `<p>แก้ในนี้ ${n} ไฟล์ ที่ยังไม่ได้ push</p>` : '<p class="muted">ไม่มีไฟล์ที่ยังไม่ได้ push</p>')
        + list('เพิ่ม', L.added, 'ga') + list('แก้ไข', L.modified, 'gmo') + list('ลบ', L.deleted, 'gd') + list('เปลี่ยนบน GitHub', s.remote, 'gmo');
      gb.querySelector('#gpush').disabled = s.never || s.behind > 0 || !n;
    } catch (x) { g.innerHTML = `<p class="bad">${esc(x.message)}</p>`; }
  };
  const pull = async resolve => {
    say('กำลังดึงไฟล์จาก GitHub...');
    try {
      const r = await api(`/projects/${IDE.pid}/github/pull`, { method: 'POST', body: { resolve } });
      await reload();
      say(`<span class="ok">✓ Pull แล้ว: อัปเดต ${r.updated.length} · ลบ ${r.deleted.length} ไฟล์${r.conflicts.length ? ` · ไฟล์ชนกัน ${r.conflicts.length} ใช้${resolve === 'remote' ? 'ของ GitHub' : 'ของเรา'}` : ''}</span>${r.skippedCount ? `<br><span class="muted">ข้าม ${r.skippedCount} ไฟล์ (รูป/ไบนารี/ใหญ่เกิน 500KB) ไฟล์เหล่านี้ยังอยู่บน GitHub ตามเดิม</span>` : ''}`);
      status();
    } catch (x) {
      const c = x.data?.conflicts;
      if (!c) return say(x.message, 1);
      say(`<span class="warn">ไฟล์ถูกแก้ทั้งในนี้และบน GitHub:</span>${c.map(p => `<div class="gmo">${esc(p)}</div>`).join('')}
        <div class="row" style="margin-top:8px"><button class="btn out sm" id="gr">Use GitHub's</button><button class="btn out sm" id="gk">Keep ours</button></div>`);
      gb.querySelector('#gr').onclick = () => pull('remote'); gb.querySelector('#gk').onclick = () => pull('local');
    }
  };
  const setBranch = br => { IDE.gh.branch = br; $('#git').innerHTML = $('#sbgit').innerHTML = ic('branch') + ' ' + esc(br); };
  api(`/projects/${IDE.pid}/github/branches`).then(b => {
    const sel = gb.querySelector('#gbs'); IDE.gh.default = b.default;
    sel.innerHTML = b.branches.map(n => `<option ${n === b.current ? 'selected' : ''}>${esc(n)}</option>`).join('');
    sel.onchange = async () => {
      if (!await confirmSheet(`สลับไป branch "${sel.value}"? ต้อง Pull ใหม่เพื่อรวมไฟล์`, { title: 'สลับ Branch', ok: 'Switch' })) { sel.value = IDE.gh.branch; return; }
      try { await api(`/projects/${IDE.pid}/github/switch`, { method: 'POST', body: { branch: sel.value } }); setBranch(sel.value); gitPanel(); } catch (x) { say(x.message, 1); }
    };
  }).catch(x => say(x.message, 1));
  gb.querySelector('#gnb').onclick = async () => {
    const name = await promptSheet('ชื่อ branch ใหม่ (สร้างจากคอมมิตที่ sync ล่าสุด)', 'feature/', { title: 'สร้าง Branch ใหม่', ok: 'Create' }); if (!name?.trim()) return;
    try { await api(`/projects/${IDE.pid}/github/branch`, { method: 'POST', body: { name: name.trim() } }); setBranch(name.trim()); gitPanel(); } catch (x) { say(x.message, 1); }
  };
  gb.querySelector('#gpr').onclick = () => {
    say(`<form id="prf" class="gcommit"><label>Pull Request: ${esc(IDE.gh.branch)} → <input name="base" value="${esc(IDE.gh.default || 'main')}" style="display:inline;width:140px;min-height:32px"></label>
      <input name="title" placeholder="หัวข้อ PR" maxlength="200" required><textarea name="body" rows="3" placeholder="รายละเอียด (ไม่ใส่ก็ได้)"></textarea><button class="btn blue sm">Create PR</button></form>`);
    gb.querySelector('#prf').onsubmit = async e => {
      e.preventDefault();
      try { const r = await api(`/projects/${IDE.pid}/github/pr`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); say(`<span class="ok">✓ สร้าง PR #${r.number} แล้ว</span> · <a href="${esc(r.url)}" target="_blank" rel="noopener">เปิดบน GitHub</a>`); }
      catch (x) { say(x.message, 1); }
    };
  };
  gb.querySelector('#gf').onclick = status;
  gb.querySelector('#gp').onclick = () => pull();
  gb.querySelector('#gun').onclick = async () => { if (!await confirmSheet('ยกเลิกการเชื่อม repo? ไฟล์ในโปรเจกต์ยังอยู่ครบ', { title: 'ยกเลิกการเชื่อม Repo', ok: 'Disconnect' })) return; await api(`/projects/${IDE.pid}/github`, { method: 'DELETE' }); IDE.gh = null; $('#git').textContent = '⑂ Git'; gitPanel(); };
  gb.querySelector('#gc').onsubmit = async e => {
    e.preventDefault(); await saveNow(); e.submitter.disabled = true; say('กำลัง push...');
    try {
      const r = await api(`/projects/${IDE.pid}/github/push`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      say(r.nothing ? 'ไม่มีอะไรเปลี่ยน' : `<span class="ok">✓ Push แล้ว ${r.files} ไฟล์</span> · <a href="${esc(r.url)}" target="_blank" rel="noopener">ดูคอมมิต</a>`);
      e.target.reset(); status();
    } catch (x) { say(x.message, 1); e.submitter.disabled = false; }
  };
  status();
}

// หน้าโปรเจกต์ของ V1: แชตอยู่ซ้าย งาน (ผลลัพธ์ / โค้ด) เป็นแผ่นทึบทางขวา · ปุ่มเดิมทุกปุ่ม แค่ย้ายที่ · มือถือยังเป็นทีละหน้าเหมือนเดิม
function ideTab(v) { document.querySelectorAll('.ide-bar .v-seg [data-iv]').forEach(b => b.setAttribute('aria-pressed', b.dataset.iv === v)); }
function ideV1() {
  const ide = $('.ide'), h = ide.querySelector('.ide-ai .ai-h'), pk = Object.assign(document.createElement('div'), { id: 'cPick', className: 'v-isle v-pickc' }), lim = $('#clim'), f = $('#cf');
  pk.innerHTML = V1.plate(); pk.append($('#cmdl'), $('#ceff')); lim.className = 'lim v-isle v-rnd v-ring'; h.insertAdjacentHTML('afterbegin', `<a class="v-isle v-rnd v-bk" href="/code" aria-label="${L4('กลับไปหน้าโปรเจกต์', 'Back to projects')}">${V1.plate()}${V1.icon('left')}</a>`); h.append(pk, lim);
  const bk = ide.querySelector('.ide-back'), mo = $('#idemore'); for (const [b, i] of [[bk, 'left'], [mo, 'dots']]) { b.classList.add('v-isle', 'v-rnd'); b.innerHTML = V1.plate() + V1.icon(i); }
  ide.querySelector('.ide-bar').insertAdjacentHTML('afterbegin', V1.seg('iv', [['prev', L4('ผลลัพธ์', 'Preview')], ['code', L4('โค้ด', 'Code')]], 'code', L4('มุมมอง', 'View')));
  ide.querySelector('.ide-bar .v-seg').onclick = e => { const k = e.target.closest('[data-iv]')?.dataset.iv; if (k === 'code') $('#pclose').click(); else if (k) { if (IDE.frame) setRight('prev'); else run(); } };
  f.classList.add('v-isle', 'v-cap'); f.insertAdjacentHTML('afterbegin', V1.plate() + '<div class="v-top"></div>'); const top = f.querySelector('.v-top'); top.append($('#ce'), $('#cmwarn'), $('#cq'), $('#catts'), $('#cflags')); f.append($('#cplus').parentElement); $('#cplus').innerHTML = V1.icon('plus', 22); $('#cgo').innerHTML = V1.icon('up');
  V1.dim(); IDE.rim = V1.rim(f, () => V1.RANK[$('#ceffort')?.value] ?? .3); const nav = ide.querySelector('.ide-nav'); nav.classList.add('v-isle'); nav.insertAdjacentHTML('afterbegin', V1.plate());
  new ResizeObserver(() => requestAnimationFrame(() => { const h = ide.querySelector('.ide-ai .compose')?.offsetHeight; if (h) ide.style.setProperty('--v-dock', h + 'px'); })).observe(ide.querySelector('.ide-ai .compose')); V1.after(); V1.drawRing();
}
const ideRing = () => ({ html: `<div class="v-sep"></div><div class="v-lbl">${esc(IDE.name)}</div>${[!$('#cctx').hidden && ['cctx', 'activity', L4('ความจำของแชตนี้', 'Chat memory'), esc($('#cctx').textContent.trim())], ['cnew', 'newchat', L4('แชตใหม่ในโปรเจกต์นี้', 'New chat in this project')], ['chist', 'clock', L4('แชตก่อนหน้า', 'Earlier chats')], ['pubb', 'rocket', L4('เผยแพร่เป็นเว็บ', 'Publish as a website')], ['git', 'branch', 'GitHub', IDE.gh ? esc(IDE.gh.branch) : ''], ['idemore', 'dots', L4('อื่น ๆ ของโปรเจกต์', 'More for this project')]].filter(Boolean).map(r => V1.item(...r)).join('')}`, act: v => { V1.close(false); $('#' + v)?.click(); } });

// ---------- หน้าหลักโหมด Code ----------
async function codeView(id, prompt, files) {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  if (!prompt) try { const h = JSON.parse(sessionStorage.getItem('kHandoff') || 'null'); if (h?.id === +id) { prompt = h.prompt; sessionStorage.removeItem('kHandoff'); } } catch { /* ไม่มีงานส่งต่อ */ } // ปุ่ม "ทำต่อด้วย Agent" ในแชต
  const g = IDE.gen, left = () => IDE.gen !== g, [d] = await Promise.all([api('/projects/' + id), needCM(), needRun(), kdLoad()]); if (left()) return; // กดเปิดโปรเจกต์อื่นระหว่างโหลด
  IDE.node?.f.remove(); IDE.node = null; // เทอร์มินัลของโปรเจกต์ก่อน
  Object.assign(IDE, { tcwd: '', tsent: null, termBusy: false, ghDefault: null, prs: {}, pid: d.id, name: d.name, instructions: d.instructions || '', gh: d.gh, files: new Map(d.files.map(f => [f.path, f.content])), states: new Map(), open: [], active: null,
    dirty: new Set(), filter: '', recent: (() => { try { return JSON.parse(localStorage.getItem('recent:' + d.id) || '[]'); } catch { return []; } })(), msgs: [], chatId: null, busy: false, logs: [], frame: null });
  if (IDE.worker) { IDE.worker.terminate(); IDE.worker = null; }
  const saved = localStorage.getItem('model');
  const pane0 = isPhone() ? 'ai' : 'code', right0 = (() => { const v = localStorage.getItem('ideRight'); return v ? (v === 'ai' ? 'ai' : '') : localStorage.getItem('ideNoAi') ? '' : 'ai'; })(); // มือถือเปิดที่ AI เสมอ
  const pico = d => `<svg class="ic sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="${d}"/></svg>`; // ไอคอนปุ่มซ่อนแผง ซ้าย / ล่าง / ขวา
  codeHost().innerHTML = `<div class="ide view" data-pane="${pane0}" data-right="${right0}" data-nofiles="${localStorage.getItem('ideNoFiles') ? 1 : ''}">
    <header class="ide-bar"><button type="button" class="icon-btn sm ide-burger" id="burger" aria-label="เมนูไฟล์" aria-expanded="false">${ic('menu')}</button><a class="icon-btn sm ide-back" href="/code" aria-label="กลับไปหน้าโปรเจกต์">‹</a><b class="pname">${esc(d.name)}</b><span id="ide-status" class="muted"></span><span style="flex:1"></span><button type="button" class="ide-cmd" id="cmdk" title="ค้นหาไฟล์ (Ctrl+P)">${ic('search', 'sm')}<span>ค้นหาไฟล์</span><kbd>Ctrl P</kbd></button><span style="flex:1"></span><button type="button" class="icon-btn sm ide-tg" id="tgfiles" aria-label="ซ่อน/เปิดแผงไฟล์" title="ซ่อน/เปิดแผงไฟล์" aria-pressed="${!localStorage.getItem('ideNoFiles')}">${pico('M9 4v16')}</button><button type="button" class="icon-btn sm ide-tg" id="tgpanel" aria-label="ซ่อน/เปิดแผงล่าง" title="ซ่อน/เปิดแผงล่าง (Problems / Console / Terminal)" aria-pressed="false">${pico('M3 14h18')}</button><button type="button" class="icon-btn sm ide-tg" id="tgai" aria-label="ซ่อน/เปิดแผงขวา" title="ซ่อน/เปิดแผง AI" aria-pressed="${!!right0}">${pico('M15 4v16')}</button>
      <button class="btn out sm" id="srvb" hidden></button><button class="btn out sm" id="localb" hidden title="ไฟล์ในโปรเจกต์ = ไฟล์จริงในโฟลเดอร์นี้ · RUN รันในเครื่อง"></button><button class="btn out sm" id="git" aria-label="GitHub">${ic('branch')} ${d.gh ? esc(d.gh.branch) : 'Git'}</button><button class="btn out sm ide-pub" id="pubb" aria-label="เผยแพร่เป็นเว็บ" title="เผยแพร่เป็นเว็บที่ใครก็เปิดได้">${ic('rocket')}<span>Publish</span></button><button class="btn blue sm" id="run" aria-label="รัน">${ic('play')} Run</button><button type="button" class="icon-btn sm ide-more" id="idemore" aria-label="เมนูโปรเจกต์" aria-haspopup="dialog">${ic('more')}</button></header>
    <div class="ide-body">
      <nav class="ide-act" aria-label="แถบกิจกรรม">${[['files', 'file', 'Explorer'], ['find', 'search', 'Search'], ['git', 'branch', 'Git'], ['run', 'play', 'Preview'], ['hist', 'clock', 'History']].map(([k, i, t]) => `<button type="button" data-act="${k}" title="${t}" aria-label="${t}">${ic(i)}</button>`).join('')}<span style="flex:1"></span><button type="button" data-act="set" title="Editor settings" aria-label="Editor settings">${ic('settings')}</button></nav>
      <aside class="ide-files">
        <div class="ex-h"><span>Explorer</span><button type="button" class="icon-btn sm" id="fadd2" aria-label="เพิ่มไฟล์" title="New file / folder / upload" aria-haspopup="dialog">${ic('plus', 'sm')}</button></div>
        <div class="dr-tabs"><button type="button" data-dr="ai" aria-label="AI">${ic('sparkles')}</button><button type="button" data-dr="files" class="on" aria-label="ไฟล์">${ic('folder')}</button><button type="button" data-dr="find" aria-label="ค้นหาทั้งโปรเจกต์">${ic('search')}</button><button type="button" data-dr="git" aria-label="GitHub">${ic('branch')}</button><a href="/account" aria-label="บัญชี">${ic('user')}</a><button type="button" id="fadd" class="dr-add" aria-label="เพิ่มไฟล์" aria-haspopup="dialog">${ic('plus')}</button></div>
        <div class="dr-head"><div><b>${esc(d.name)}</b><div class="dr-links"><a href="/code" class="dr-back">‹ Projects</a><a href="/chat" class="dr-exit">Exit Code mode</a></div></div><button type="button" class="icon-btn sm" id="edset" aria-label="ตั้งค่าตัวแก้ไข">${ic('settings')}</button></div>
        <div class="dr-find"><input id="tfilter" type="search" placeholder="ค้นหาชื่อไฟล์" aria-label="ค้นหาชื่อไฟล์" autocomplete="off"></div><div id="recent" class="recent"></div>
        <div id="tree" class="tree"></div>
        <div class="ftools"><button class="btn out sm" id="nfile">+ File</button><button class="btn out sm" id="nfold">+ Folder</button><button class="btn out sm" id="gfind">${ic('search', 'sm')} ทั้งโปรเจกต์</button><button class="btn out sm" id="upl">Upload</button>
        <button class="btn out sm" id="zin">Import zip</button><button class="btn out sm" id="zout">Export zip</button>
        <input type="file" id="uplf" multiple hidden><input type="file" id="zinf" accept=".zip,application/zip" hidden></div></aside>
      <div class="ide-scrim" id="idescrim"></div>
      <section class="ide-main"><div class="ide-tabs" id="tabs"></div>
        <div class="ide-tools"><button id="split" aria-label="แบ่งจอ: โค้ดกับผลลัพธ์" aria-pressed="false">${ic('layers', 'sm')} แบ่งจอ</button><button id="undo" aria-label="ย้อนกลับ">${ic('undo')}</button><button id="redo" aria-label="ทำซ้ำ">${ic('redo')}</button><button id="find" aria-label="ค้นหาในไฟล์" title="ค้นหาในไฟล์ (Ctrl+F)">${ic('search')}</button><button id="qopenb" class="qopenb" title="ค้นหาไฟล์ (Ctrl+P)" aria-label="ค้นหาไฟล์">${ic('file', 'sm')} ไฟล์<kbd>Ctrl P</kbd></button>
          <span class="tsp"></span><div class="tmore-wrap"><button type="button" id="toolmore" class="toolmore" aria-label="เครื่องมืออื่น" aria-haspopup="menu" aria-expanded="false" title="เครื่องมืออื่น">${ic('more')}</button><div class="toolmenu" id="toolmenu" role="menu" hidden><button type="button" id="qopenm" role="menuitem">${ic('file', 'sm')} ค้นหาไฟล์<kbd>Ctrl P</kbd></button><button type="button" id="probm" role="menuitem">${ic('alert', 'sm')} Problems</button>
          <button id="fmtb" aria-label="จัดรูปแบบโค้ด" title="จัดรูปแบบโค้ด (Prettier)">${ic('code', 'sm')} จัดรูป</button><button id="wrapb" aria-label="ตัดบรรทัด">${ic('filetext', 'sm')} ตัดบรรทัด</button><button id="ghostb" aria-pressed="${localStorage.getItem('ghost') !== '0'}" title="ให้ AI เดาโค้ดต่อขณะพิมพ์ (ใช้ลิมิตเล็กน้อย)">${ic('sparkles', 'sm')} AI เดา ${localStorage.getItem('ghost') === '0' ? 'ปิด' : 'เปิด'}</button><button id="hist" aria-label="ประวัติไฟล์">${ic('activity', 'sm')} History</button></div></div><button id="save" aria-label="บันทึก">${ic('check', 'sm')} Save</button></div>
        <div id="editor" class="ide-editor"></div><div id="lintbar" class="lintbar" hidden></div><div id="imgview" class="imgview" hidden></div>
        <button type="button" class="sel-ai" id="selai" hidden>${ic('sparkles', 'sm')} ถาม / แก้ส่วนที่เลือก</button><button type="button" class="sel-ai ask-ai" id="askai">${ic('sparkles', 'sm')} Ask AI</button>
        <form class="cmdbar" id="cmdbar"><div class="cmd-opts"><button type="button" id="bmdl" aria-haspopup="dialog"></button><button type="button" id="beff" aria-haspopup="dialog"></button><span class="muted">อัตโนมัติ: แก้ไฟล์ · รัน · ตรวจผล</span></div>
          <div class="cmd-in"><input id="cmdi" placeholder="สั่ง AI แก้ไฟล์นี้ เช่น เพิ่มปุ่มรีเซ็ต" aria-label="สั่ง AI" autocomplete="off"><button aria-label="ส่ง">${ic('up')}</button></div></form>
        <div class="mkeys" id="mkeys"><button type="button" data-mv="undo" aria-label="ย้อนกลับ">${ic('undo', 'sm')}</button><button type="button" data-mv="redo" aria-label="ทำซ้ำ">${ic('redo', 'sm')}</button><button type="button" data-mv="L" aria-label="เลื่อนซ้าย">←</button><button type="button" data-mv="R" aria-label="เลื่อนขวา">→</button><button type="button" data-mv="U" aria-label="ขึ้นบรรทัดบน">↑</button><button type="button" data-mv="D" aria-label="ลงบรรทัดล่าง">↓</button>${[['Tab', '  '], ['{ }', '{}', 1], ['( )', '()', 1], ['[ ]', '[]', 1], ['=>', ' => '], [';', ';'], ['" "', '""', 1], ["' '", "''", 1], ['< >', '<>', 1], ['/', '/'], ['=', ' = '], [':', ':'], ['.', '.'], [',', ','], ['!', '!'], ['&', '&'], ['|', '|'], ['+', '+'], ['-', '-'], ['*', '*'], ['$', '$'], ['#', '#'], ['` `', '``', 1]].map(([l, v, o]) => `<button type="button" data-ins="${esc(v)}" data-off="${o || 0}">${esc(l)}</button>`).join('')}</div>
        <div class="ide-run">${KRUN.html()}
          <div class="dvbar" id="dvbar"><div class="seg" role="group" aria-label="ขนาดหน้าจอ Preview">${[['full', 'expand', 'Fit'], ['phone', 'smartphone', 'Phone'], ['tablet', 'tablet', 'Tablet'], ['desktop', 'monitor', 'Desktop']].map(([k, i, t]) => `<button type="button" data-cdev="${k}" title="${t}" aria-label="${t}">${ic(i, 'sm')}<span>${t}</span></button>`).join('')}</div><select id="dvsz" aria-label="รุ่นอุปกรณ์" hidden></select><button type="button" class="icon-btn sm ghost" id="dvrot" aria-label="หมุนจอ" title="หมุนจอ" hidden>${ic('rotate', 'sm')}</button><small class="muted" id="dvzoom"></small><button type="button" class="kc-chip" id="conb">${ic('terminal', 'sm')}<span>Console</span><i></i></button></div>
          <div id="out" class="run-out"><p class="muted" style="padding:16px">กด รัน เพื่อดูผล</p></div>${KRUN.panes()}</div></section>
      <aside class="ide-prev"><div class="ai-h"><b class="ai-t">${ic('play')} Preview</b><span class="sp"></span><button type="button" class="icon-btn sm" id="prel" aria-label="รันใหม่" title="รันใหม่">${ic('refresh', 'sm')}</button><button type="button" class="icon-btn sm" id="pfull" aria-label="ขยายเต็มจอ" title="ขยายเต็มจอ">${ic('expand', 'sm')}</button><button type="button" class="icon-btn sm" id="pclose" aria-label="ปิด Preview">${ic('x')}</button></div></aside>
      <aside class="ide-ai"><div class="ai-h"><b class="ai-t">${ic('sparkles')} AI</b><button type="button" class="ctxm" id="cctx" hidden title="context ที่ใช้อยู่ · แตะดูรายละเอียด"></button><span class="sp"></span><button class="icon-btn sm" id="chist" aria-label="ประวัติแชตโปรเจกต์" title="ประวัติแชต">${ic('more')}</button><button class="icon-btn sm" id="cnew" aria-label="แชตใหม่">${ic('newchat')}</button>
        <button type="button" class="icon-btn sm" id="aiclose" aria-label="ปิดแผง AI">${ic('x')}</button>
        <select id="cmodel" hidden>${modelOpts(saved)}</select>
        <select id="ceffort" hidden>${EFFORTS.map(([v]) => `<option value="${v}">${v}</option>`).join('')}</select></div>
        <div id="cmsgs" class="msgs"></div>
        <div class="compose"><div class="err" id="ce"></div>
          <div id="cpick" class="envpick compact" hidden></div><form id="cf" class="cbox"><div id="catts" class="catts" hidden></div><input type="file" id="catt" multiple hidden accept="image/png,image/jpeg,image/webp,.md,.markdown,.txt,.csv,.json,.html,.css,.js,.ts,.py,.xml,.yml,.yaml,.log"><textarea id="ct" rows="1" placeholder="สั่ง AI เช่น เพิ่มปุ่มรีเซ็ต" aria-label="ข้อความถึง AI"></textarea>
            <div id="cmwarn"></div><div id="cq" class="cflags" hidden></div><div id="cflags" class="cflags"></div><div class="crow"><button type="button" class="cb" id="cplus" aria-label="เครื่องมือ">${ic('plus')}</button><span id="cenvw" class="envw"></span><button type="button" class="cb" id="cup" aria-label="แนบรูปหรือไฟล์ในข้อความ" title="แนบรูป / ไฟล์ .md ให้ AI อ่าน">${ic('clip')}</button><button type="button" class="cb pick" id="cmdl" aria-haspopup="dialog"></button><button type="button" class="cb pick" id="ceff" aria-haspopup="dialog"></button>
              <button class="send" id="cgo" aria-label="ส่ง">${ic('up')}</button></div></form><div class="sbrow"><button class="lim" id="clim" aria-label="ลิมิตการใช้งาน"></button><div class="sbar" id="cubar" hidden></div></div></div></aside>
    </div>
    <footer class="ide-sb"><button type="button" id="sbgit">${ic('branch', 'sm')} ${d.gh ? esc(d.gh.branch) : 'Git'}</button><button type="button" id="sbprob" title="Problems">${ic('alert', 'sm')} <span id="sbprobn">0</span></button><span style="flex:1"></span><span id="sbpos"></span><span id="sblang"></span><button type="button" id="sblim" aria-label="ลิมิตการใช้งาน"></button></footer>
    <nav class="ide-nav">${[['ai', 'sparkles', 'AI'], ['files', 'folder', 'Files'], ['code', 'code', 'Code'], ['run', 'play', 'Preview']].map(([k, i, l]) => `<button data-pane-btn="${k}" class="${k === pane0 ? 'on' : ''}"><span>${ic(i)}</span>${l}</button>`).join('')}</nav></div>`;

  if (UI1) ideV1();
  IDE.view = new CM.EditorView({ parent: $('#editor'), state: CM.EditorState.create({ doc: '' }) });
  const first = has('index.html') ? 'index.html' : [...IDE.files.keys()][0];
  if (first) openFile(first); else refresh();
  placeOut(); if (!IDE.mqWatch) { IDE.mqWatch = true; matchMedia('(max-width: 999px)').addEventListener('change', () => { if ($('.ide')) placeOut(); }); }
  if (pane0 === 'ai') setPane('ai'); // มือถือเปิดที่บทสนทนา
  setStatus('บันทึกแล้ว ✓'); applyEditorPrefs(); setTimeout(lintAll, 300);
  if (!IDE.qkey) { IDE.qkey = true; document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p' && $('.ide')) { e.preventDefault(); quickOpen(); } }); }
  if (!IDE.menuClose) { IDE.menuClose = true; document.addEventListener('click', e => { if (!e.target.closest('.tmenu, .tmore')) document.querySelector('.tmenu')?.remove(); }); }
  $('#nfold').onclick = () => newFolder();
  $('#tfilter').oninput = e => { IDE.filter = e.target.value; drawTree(); drawRecent(); }; $('#edset').onclick = editorSettings; $('#aiclose').onclick = () => openAI(false);
  // จอกว้าง: ซ่อน/เปิดช่องแชต AI และช่องไฟล์ (จำค่าไว้ในเครื่อง)
  $('#tgfiles').onclick = e => { const ide = $('.ide'), off = !ide.dataset.nofiles; ide.dataset.nofiles = off ? '1' : ''; e.currentTarget.setAttribute('aria-pressed', !off); try { off ? localStorage.setItem('ideNoFiles', '1') : localStorage.removeItem('ideNoFiles'); } catch { /* ไม่มีที่เก็บ */ } remeasure(); };
  $('#tgpanel').onclick = () => showRun(!$('.ide').dataset.run); $('#tgai').onclick = () => setRight($('.ide').dataset.right ? '' : 'ai');
  $('#cmdk').onclick = () => quickOpen(); $('#fadd2').onclick = addSheet; $('#sbgit').onclick = () => gitPanel(); $('#sbprob').onclick = () => runTab('prob'); $('#sblim').onclick = limitSheet;
  $('#prel').onclick = () => run(); $('#pclose').onclick = () => { $('.ide').classList.remove('prev-full'); setRight(localStorage.getItem('ideRight') === 'off' ? '' : 'ai'); }; $('#pfull').onclick = () => { $('.ide').classList.toggle('prev-full'); remeasure(); };
  $('.ide-act').onclick = e => { const k = e.target.closest('[data-act]')?.dataset.act; if (k === 'files') $('#tgfiles').click(); else if (k === 'find') $('#gfind').click(); else if (k === 'git') gitPanel(); else if (k === 'run') { if ($('.ide').dataset.right === 'prev') $('#pclose').click(); else if (IDE.frame) setRight('prev'); else run(); } else if (k === 'hist') $('#hist').click(); else if (k === 'set') editorSettings(); };
  $('#cmdbar').onsubmit = e => { e.preventDefault(); const i = $('#cmdi'), v = i.value.trim(); if (!v || IDE.busy) return; $('#ct').value = v; $('#ct').dispatchEvent(new Event('input')); i.value = ''; openAI(true); codeSend(); };

  $('#cmodel').onchange = e => { localStorage.setItem('model', e.target.value); cUI(); ctxMeter(); };
  $('#cubar').onclick = e => { if (e.target.closest('[data-use]')) cuUseSheet(); };
  $('#cctx').onclick = () => ctxSheet({ chatId: IDE.chatId, projectId: IDE.pid, modelId: +$('#cmodel')?.value || null, skills: IDE.skills, onCompact: ctxMeter, onPickModel: id => { $('#cmodel').value = id; $('#cmodel').onchange({ target: $('#cmodel') }); } });
  IDE.cloud = localStorage.getItem('ccloud') === '1' && codeCloudOk();
  if (!window.DEMO) api('/cloud-agent?project=' + IDE.pid).then(l => { const j = l.find(x => x.status === 'running'); if (j && !IDE.busy && !left()) { IDE.cloud = true; cUI(); cloudSend(j); } }).catch(() => {});
  $('#ceffort').value = localStorage.getItem('effort') || ''; $('#ceffort').onchange = e => { localStorage.setItem('effort', e.target.value); cUI(); };
  $('#cmdl').onclick = $('#bmdl').onclick = () => modelSheet('#cmodel'); $('#ceff').onclick = $('#beff').onclick = e => effortSheet('#ceffort', me.models.find(x => x.id === +$('#cmodel').value) || startModel(), e.currentTarget); $('#clim').onclick = () => UI1 ? V1.ring($('#clim'), ideRing) : limitSheet(); $('#cplus').onclick = codeTools; $('#cup').onclick = () => $('#catt').click(); $('#ct').addEventListener('paste', e => { const fs = [...(e.clipboardData?.files || [])].filter(f => /^image\//.test(f.type)); if (fs.length) { e.preventDefault(); addAtt(fs); } }); longPaste($('#ct'), t => { if (window.KD?.marked()) return false; const a = IDE.att ||= { images: [], files: [] }, ok = pasteInto(a.files, t); if (ok) drawAtt(); return ok; }); $('#catt').onchange = async e => { await addAtt([...e.target.files]); e.target.value = ''; };
  $('#cflags').onclick = e => { const f = e.target.closest('[data-flag]')?.dataset.flag; if (f === 'smart') { localStorage.setItem('smart', localStorage.getItem('smart') === '1' ? '0' : '1'); cUI(); return; } if (f === 'cloud') { IDE.cloud = false; localStorage.setItem('ccloud', '0'); cUI(); return; } if (f === 'bgagent') { bgAgentSheet(); return; } if (f === 'agent') { IDE.agent = false; localStorage.setItem('agent', '0'); toast('ปิดโหมด Agent', 'ok'); cUI(); return; } if (f === 'sk') { IDE.skills = IDE.skills.filter(x => x !== +e.target.closest('[data-sid]').dataset.sid); localStorage.setItem('cskills', JSON.stringify(IDE.skills)); cUI(); }
    else if (f === 'mc') { IDE.mcps = IDE.mcps.filter(x => x !== +e.target.closest('[data-mid]').dataset.mid); localStorage.setItem('cmcps', JSON.stringify(IDE.mcps)); cUI(); } else if (f) { setOpt(f, false); cUI(); } };
  setLim(me.usage); lowWarn(me.usage); agWatch().catch(() => {}); Promise.all([loadSkills(), loadMcps()]).then(() => cUI()); cUI();
  document.querySelectorAll('[data-pane-btn]').forEach(b => b.onclick = () => { if (b.dataset.paneBtn === 'run') { if (UI1 && !IDE.frame) return run(); showRun(true); } if (b.dataset.paneBtn === 'ai') return openAI(!(aiMode() !== 'page' && isPhone() && $('.ide').dataset.ai)); setPane(b.dataset.paneBtn); });
  $('#burger').onclick = () => drawer(!$('.ide').dataset.drawer); $('#idescrim').onclick = () => drawer(false);
  document.querySelectorAll('[data-dr]').forEach(b => b.onclick = () => { const k = b.dataset.dr; if (k === 'files') return; drawer(false); if (k === 'ai') openAI(true); else if (k === 'find') $('#gfind').click(); else if (k === 'git') $('#git').click(); });
  $('.ide-files').addEventListener('click', e => { if (e.target.closest('.dr-back, .dr-exit, .dr-tabs a')) drawer(false); });
  $('#twhere').onclick = () => { localStorage.setItem('termWhere', termCloud() ? 'browser' : 'cloud'); termPrompt(); toast(termCloud() ? 'เทอร์มินัลรันบน Kyber Cloud (Linux จริง)' : 'เทอร์มินัลรันในเบราว์เซอร์'); $('#term-i').focus(); }; termPrompt();
  $('#term-f').onsubmit = async e => { e.preventDefault(); const i = $('#term-i'), cmd = i.value.trim(); if (!cmd || IDE.termBusy) return; i.value = ''; KRUN.past('term', cmd); if (/^(clear|cls)$/i.test(cmd)) return KRUN.termClear(); IDE.termBusy = true; try { await nodeRun(cmd); } finally { IDE.termBusy = false; i.focus(); } };
  $('#run').onclick = run; $('#git').onclick = () => gitPanel(); $('#stop').onclick = stopCode; KRUN.mount(); $('#conb').onclick = () => { if ($('.ide').dataset.run && IDE.runTab === 'con') return showRun(false); runTab('con'); };
  $('#hiderun').onclick = () => { $('.ide').classList.remove('run-full'); $('#rfull')?.classList.remove('on'); showRun(false); setPane('code'); };
  document.querySelectorAll('[data-rtab]').forEach(b => b.onclick = () => runTab(b.dataset.rtab));
  // แบ่งจอบนมือถือ: โค้ดด้านบน ผลลัพธ์ด้านล่าง (จำค่าไว้)
  const splitSet = on => { $('.ide').toggleAttribute('data-split', on); $('#split').classList.toggle('on', on); $('#split').setAttribute('aria-pressed', on); try { localStorage.setItem('codeSplit', on ? '1' : '0'); } catch { /* ไม่มีที่เก็บ */ } requestAnimationFrame(() => IDE.view?.requestMeasure()); };
  $('#split').onclick = () => { const on = !$('.ide').hasAttribute('data-split'); splitSet(on); if (on && !IDE.frame) run(); };
  try { if (localStorage.getItem('codeSplit') === '1') splitSet(true); } catch { /* ไม่มีที่เก็บ */ }
  $('#undo').onclick = () => { CM.undo(IDE.view); IDE.view.focus(); }; $('#redo').onclick = () => { CM.redo(IDE.view); IDE.view.focus(); };
  $('#find').onclick = () => CM.openSearchPanel(IDE.view); $('#save').onclick = saveNow;
  const tmenu = on => { // วางเมนูแบบ fixed ติดปุ่ม ⋯ (แถบเครื่องมือเลื่อนแนวนอนได้ เมนูจะไม่ถูกตัด) · พื้นที่ด้านล่างไม่พอ (มือถือ แถบอยู่ล่าง) = เปิดขึ้นบน
    const m = $('#toolmenu'), b = $('#toolmore'); m.hidden = !on; b.setAttribute('aria-expanded', on); if (!on) return;
    const r = b.getBoundingClientRect(), h = m.offsetHeight, w = m.offsetWidth;
    m.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
    m.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - 6 - h) : r.bottom + 6) + 'px';
  };
  $('#toolmore').onclick = e => { e.stopPropagation(); tmenu($('#toolmenu').hidden); };
  $('#toolmenu').addEventListener('click', e => { if (e.target.closest('button') && e.target.closest('button').id !== 'ghostb') tmenu(false); });
  document.addEventListener('click', e => { if (!e.target.closest('.tmore-wrap')) $('#toolmenu') && tmenu(false); });
  $('#qopenb').onclick = $('#qopenm').onclick = () => quickOpen();
  $('#probm').onclick = () => { showRun(true); runTab('prob'); };
  $('#wrapb').onclick = () => { const on = localStorage.getItem('wrap') === '0'; localStorage.setItem('wrap', on ? '1' : '0'); IDE.view.dispatch({ effects: wrap.reconfigure(on ? CM.EditorView.lineWrapping : []) }); for (const [p, s] of IDE.states) if (p !== IDE.active) IDE.states.set(p, s.update({ effects: wrap.reconfigure(on ? CM.EditorView.lineWrapping : []) }).state); };
  $('#ghostb').onclick = e => {
    const on = localStorage.getItem('ghost') === '0'; localStorage.setItem('ghost', on ? '1' : '0');
    e.target.textContent = 'AI เดา ' + (on ? 'เปิด' : 'ปิด'); e.target.setAttribute('aria-pressed', on);
    IDE.view.dispatch({ effects: ghostC.reconfigure(ghostExt()) });
    for (const [p, st] of IDE.states) if (p !== IDE.active) IDE.states.set(p, st.update({ effects: ghostC.reconfigure(ghostExt()) }).state);
  };
  $('#hist').onclick = () => versions().catch(x => setStatus(x.message, true));
  $('#nfile').onclick = () => newFile();
  $('#upl').onclick = () => $('#uplf').click(); $('#uplf').onchange = async e => { try { await uploadFiles([...e.target.files]); } catch (x) { setStatus(x.message, true); } e.target.value = ''; };
  $('#pubb').onclick = async () => { await saveNow(); sitePublish({ src: 'project', src_id: IDE.pid, title: IDE.name }); };
  $('#zin').onclick = () => $('#zinf').click(); $('#zinf').onchange = async e => { try { await importZip(e.target.files[0]); } catch (x) { setStatus('zip: ' + x.message, true); } e.target.value = ''; };
  $('#zout').onclick = () => exportZip().catch(x => setStatus(x.message, true));
  $('#cnew').onclick = () => { setUrl(`/code?p=${IDE.pid}&s=new`); openSession('new'); sessionsChanged(); };
  IDE.perm = 'auto';
  $('#chist').onclick = async () => {
    const list = await api('/chats?project=' + IDE.pid).catch(() => []);
    if (!list.length) return toast('ยังไม่มีประวัติแชตในโปรเจกต์นี้');
    sheet('ประวัติแชตในโปรเจกต์', list.map(c => optHTML(c.id, ic('msg') + esc(c.title), c.id === IDE.chatId ? 'กำลังเปิดอยู่' : '', c.id === IDE.chatId)).join(''), (d, close) => {
      d.querySelectorAll('[data-v]').forEach(b => b.onclick = async () => {
        close(); mwReset(); IDE.chatId = +b.dataset.v; IDE.msgs = await api('/chats/' + IDE.chatId).catch(() => []); drawAI(); ctxMeter();
      });
    });
  };
  $('#idemore').onclick = async () => { const k = await sheetPick(IDE.name, [['git', 'Git'], ['pub', 'Publish'], ['hist', 'History'], ['set', 'Editor settings'], ['zip', 'Export zip'], ['exit', 'Exit Code mode']]); if (k === 'exit') return go('/chat'); $({ git: '#git', pub: '#pubb', hist: '#hist', set: '#edset', zip: '#zout' }[k])?.click(); };
  $('#fadd').onclick = addSheet;
  $('#askai').onclick = () => { setPane('ai'); $('#ct')?.focus(); };
  if (window.visualViewport && !IDE.kbWatch) { IDE.kbWatch = true; visualViewport.addEventListener('resize', () => { const ide = $('.ide'); if (ide) ide.dataset.kb = visualViewport.height < innerHeight - 120 ? '1' : ''; }); } // คีย์บอร์ดขึ้น = ซ่อนแถบล่าง ให้โค้ดเต็มจอ
  $('#dvbar').onclick = e => { const b = e.target.closest('[data-cdev]'); if (b) IDE.dev = { dev: b.dataset.cdev, i: 0, rot: false }; else if (e.target.closest('#dvrot')) IDE.dev.rot = !IDE.dev.rot; else return; saveDev(); };
  $('#dvsz').onchange = e => { IDE.dev.i = +e.target.value; saveDev(); };
  if ('ResizeObserver' in window) new ResizeObserver(fitOut).observe($('#out')); new MutationObserver(fitOut).observe($('#out'), { childList: true }); fitOut();
  $('#rfull').onclick = e => { $('.ide').classList.toggle('run-full'); e.currentTarget.classList.toggle('on'); };
  $('.ide-run').addEventListener('click', e => {
    const b = e.target.closest('[data-fix]'); if (!b) return; if (IDE.busy) return toast(L4('AI กำลังทำงานอยู่ รอให้จบก่อน', 'The AI is working. Wait until it finishes.'));
    setPane('ai'); IDE.round = 0;
    codeSend({ text: `ช่วยแก้ error นี้ให้หน่อย (กำลังเปิดไฟล์ ${IDE.active || '-'}):\n\`\`\`\n${b.dataset.fix}\n\`\`\`` });
  });
  $('#mkeys').onmousedown = e => e.preventDefault();
  $('#mkeys').onclick = e => {
    const mv = e.target.closest('[data-mv]')?.dataset.mv, v = IDE.view;
    if (mv && v) { // ย้อน/ทำซ้ำ และเลื่อนเคอร์เซอร์ (คีย์บอร์ดมือถือไม่มีปุ่มลูกศร)
      const r = v.state.selection.main;
      if (mv === 'undo') CM.undo(v); else if (mv === 'redo') CM.redo(v);
      else if (mv === 'L' || mv === 'R') v.dispatch({ selection: { anchor: Math.max(0, Math.min(v.state.doc.length, r.head + (mv === 'R' ? 1 : -1))) } });
      else v.dispatch({ selection: { anchor: v.moveVertically(r, mv === 'D').head }, scrollIntoView: true });
      return v.focus();
    }
    const b = e.target.closest('[data-ins]'); if (!b || !IDE.view) return;
    const ins = b.dataset.ins, off = +b.dataset.off || 0, { from, to } = IDE.view.state.selection.main;
    IDE.view.dispatch({ changes: { from, to, insert: ins }, selection: { anchor: from + ins.length - off } });
    IDE.view.focus();
  };
  $('#selai').onclick = () => {
    const st = IDE.view?.state, sel = st?.selection.main; if (!sel || sel.empty) return;
    const code = st.sliceDoc(sel.from, sel.to), l1 = st.doc.lineAt(sel.from).number, l2 = st.doc.lineAt(sel.to).number;
    const ct = $('#ct'); setPane('ai');
    ct.value = `จากไฟล์ \`${IDE.active}\` บรรทัด ${l1}${l2 > l1 ? '-' + l2 : ''}:\n\`\`\`\n${code}\n\`\`\`\nช่วย`;
    ct.oninput(); ct.focus();
  };
  $('#fmtb').onclick = formatActive;
  $('#ide-status')?.addEventListener('click', () => { const e = IDE.synErr; if (!e) return; if (e.path !== IDE.active) openFile(e.path); if (e.ln) { const ln = Math.min(e.ln, IDE.view.state.doc.lines); IDE.view.dispatch({ selection: { anchor: IDE.view.state.doc.line(ln).from }, scrollIntoView: true }); IDE.view.focus(); } });
  $('#gfind').onclick = () => {
    document.querySelector('.gsearch')?.remove();
    const box = document.createElement('div'); box.className = 'diffbox gitbox gsearch';
    box.innerHTML = `<div class="diff-h"><b>${ic('search', 'sm')} ค้นหาทั้งโปรเจกต์</b><span style="flex:1"></span><button class="btn out sm" data-x>Close</button></div>
      <div class="git-b"><input id="gf-i" placeholder="พิมพ์คำหรือชื่อฟังก์ชันที่ต้องการค้นหา..." autofocus>
      <div class="row" style="margin-top:8px;flex-wrap:nowrap"><input id="gf-w" placeholder="แทนที่ด้วย..." aria-label="แทนที่ด้วย" style="flex:1"><button class="btn out sm" id="gf-rep" disabled>แทนที่ทั้งหมด</button></div><div id="gf-r" style="margin-top:10px"></div></div>`;
    $('.ide').append(box);
    const inp = box.querySelector('#gf-i'), res = box.querySelector('#gf-r');
    setTimeout(() => inp.focus(), 30);
    box.onclick = e => { if (e.target.closest('[data-x]')) box.remove(); };
    const repB = box.querySelector('#gf-rep'), repI = box.querySelector('#gf-w');
    repB.onclick = async () => { // แทนที่ทุกที่ในโปรเจกต์ (ไม่สนตัวพิมพ์เล็กใหญ่ เหมือนการค้นหา) แล้วบันทึกอัตโนมัติ · ย้อนกลับได้จากประวัติไฟล์
      const q = inp.value.trim(), rep = repI.value; if (!q) return;
      const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), todo = [];
      for (const fp of IDE.files.keys()) { if (isImg(fp) || isDataBin(IDE.files.get(fp))) continue; const c = content(fp), n = (c.match(re) || []).length; if (n) todo.push([fp, c, n]); }
      const total = todo.reduce((a, x) => a + x[2], 0); if (!total) return toast('ไม่พบคำที่ค้นหา');
      if (!await confirmSheet(`แทนที่ "${q}" ด้วย "${rep}" ${total} จุดใน ${todo.length} ไฟล์?`, { title: 'แทนที่ทั้งโปรเจกต์', ok: 'Replace all' })) return;
      for (const [fp, c] of todo) {
        const next = c.replace(re, () => rep);
        if (fp === IDE.active) IDE.view.dispatch({ changes: { from: 0, to: IDE.view.state.doc.length, insert: next } });
        else { IDE.files.set(fp, next); IDE.states.delete(fp); }
        markDirty(fp);
      }
      toast(`แทนที่ ${total} จุดแล้ว`, 'ok'); inp.oninput(); drawTabs();
    };
    inp.oninput = () => {
      const q = inp.value.trim().toLowerCase(); repB.disabled = !q;
      if (!q) { res.innerHTML = '<p class="muted">พิมพ์คำที่ต้องการค้นหา</p>'; return; }
      const hits = [];
      for (const fp of IDE.files.keys()) {
        if (isImg(fp) || isDataBin(IDE.files.get(fp))) continue;
        const lines = content(fp).split('\n');
        for (let i = 0; i < lines.length && hits.length < 80; i++) {
          if (lines[i].toLowerCase().includes(q)) hits.push({ fp, ln: i + 1, txt: lines[i].trim().slice(0, 120) });
        }
      }
      res.innerHTML = hits.length ? hits.map(h => `<button class="ver" data-go="${esc(h.fp)}" data-ln="${h.ln}"><b>${esc(h.fp)}:${h.ln}</b><span class="muted">${esc(h.txt)}</span></button>`).join('') : '<p class="muted">ไม่พบคำที่ค้นหา</p>';
      res.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
        openFile(b.dataset.go);
        const ln = Math.min(+b.dataset.ln, IDE.view.state.doc.lines), pos = IDE.view.state.doc.line(ln).from;
        IDE.view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
        IDE.view.focus(); box.remove();
      });
    };
  };
  IDE.autoMode = true; IDE.autoApply = true; // โหมด Code ใช้การแก้ไขและรันทดสอบอัตโนมัติเสมอ (ปิดไม่ได้)
  const ct = $('#ct');
  ct.oninput = () => { ct.style.height = 'auto'; ct.style.height = ct.scrollHeight + 'px'; if (IDE.busy && !IDE.cloudJob) $('#cgo').innerHTML = ic(ct.value.trim() || IDE.att?.images.length || IDE.att?.files.length ? 'clock' : 'stop'); }; // กำลังทำงาน: มีข้อความ = ปุ่มเข้าคิว (นาฬิกา) · ว่าง = ปุ่มหยุด
  slashSkills(ct, () => IDE.skills, ids => { IDE.skills = ids; localStorage.setItem('cskills', JSON.stringify(ids)); cUI(); });
  ct.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); $('#cf').requestSubmit(); } };
  $('#cf').onsubmit = e => { e.preventDefault(); codeSend(); };
  const answer = e => { const a = askAnswer(e); if (a != null && !IDE.busy) { e.preventDefault?.(); ct.value = a; codeSend(); } return a != null; };
  $('#cmsgs').onkeydown = e => { answer(e); }; // ห้าม return ค่า: on-handler ที่คืน false = ยกเลิกปุ่มที่กด → ช่องพิมพ์ในรายการข้อความพิมพ์ไม่ได้
  $('#cmsgs').onclick = async e => {
    if (answer(e)) return;
    const fo = e.target.closest('[data-fopen]'); if (fo) { const [i, k] = fo.dataset.fopen.split(':'), f = [...String(IDE.msgs[+i]?.content || '').matchAll(FILE_RE)][+k]; if (f) fileSheet(f[1], f[2]); return; }
    if (e.target.closest('[data-opengit]')) return $('#git').click();
    if (e.target.closest('[data-build]')) { IDE.perm = 'auto'; const t = $('#ct'); t.value = 'ทำตามแผนนี้ได้เลย'; t.dispatchEvent(new Event('input')); return codeSend(); }
    const pr = e.target.closest('[data-pr]'); if (pr) return createPR(IDE.msgs[[...$('#cmsgs').children].indexOf(pr.closest('.pushnote'))], pr);
    const of = e.target.closest('[data-openf]'); if (of && has(of.dataset.openf)) { openFile(of.dataset.openf); return; }
    const sm = e.target.closest('.tsteps summary'); if (sm) { const k = [...$('#cmsgs').children].indexOf(sm.closest('.msg')); if (IDE.msgs[k]) IDE.msgs[k]._stepsOpen = !sm.parentElement.open; return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ctx != null) return $('#cctx').click();
    if (b.classList.contains('cp-code')) return copy(b.closest('.code').querySelector('code').textContent, b);
    if (b.dataset.copy) return copy(hideMarks(IDE.msgs[+b.dataset.copy].content).trim(), b);
    if (b.dataset.cs) { ct.value = b.dataset.cs; ct.focus(); return; }
    if (b.dataset.runai) { if (IDE.busy) return; b.disabled = true; const m = IDE.msgs[+b.dataset.runai]; IDE.round = 0; try { await runForAI(m, runsOf(m.content)); } catch (x) { $('#ce').textContent = x.message; } return; }
    const ref = (b.dataset.diff || b.dataset.apply || '').split(':').map(Number);
    const c = ref.length === 2 ? changesOf(IDE.msgs[ref[0]].content, undefined, activeRef())[ref[1]] : null;
    try {
      if (b.dataset.diff) { if (c.error) { toast(c.error, 'bad'); return; } showDiff(c); }
      if (b.dataset.apply) {
        if (c.error) { toast(c.error, 'bad'); return; }
        const why = c.del ? '' : problemOf(c.path, c.content, has(c.path) ? content(c.path) : null);
        if (why && !await confirmSheet(`${why}\n\nเขียนทับต่อไหม?`, { title: 'ตรวจพบปัญหาในไฟล์', ok: 'เขียนทับ', danger: true })) return;
        b.disabled = true; await apply(c, IDE.msgs[ref[0]]);
      }
      if (b.dataset.steps != null) {
        const steps = stepsOf(IDE.msgs[+b.dataset.steps]?.content);
        sheet('ขั้นตอนการทำงาน', `<div class="step-tl">${steps.map(s => `<div class="step-i"><span class="step-ic">${ic(TOOL_LABEL[s.op][0], 'sm')}</span><div><b>${TOOL_LABEL[s.op][1]}</b><code>${esc(s.arg || '/')}</code></div></div>`).join('')}</div>`);
        return;
      }
      if (b.dataset.revert != null) return revertMsg(IDE.msgs[+b.dataset.revert]);
      if (b.dataset.review != null) return reviewSheet(+b.dataset.review);
      if (b.dataset.keep != null) { const m = IDE.msgs[+b.dataset.keep]; if (m) { delete m._prev; m.kept = true; drawAI(); drawTree(); } return; }
      if (b.dataset.applyall) { b.disabled = true; const m = IDE.msgs[+b.dataset.applyall], bad = await applyChanges(changesOf(m.content, undefined, activeRef()), m); if (bad.length) toast(bad[0], 'bad'); }
    } catch (x) { $('#ce').textContent = x.message; drawAI(); }
  };
  drawAI();
  $('#localb').onclick = () => linkLocal().catch(x => toast(x.message, 'bad'));
  if (IDE.kept?.[d.id]) { const t = $('#ct'); t.value = IDE.kept[d.id]; delete IDE.kept[d.id]; t.dispatchEvent(new Event('input')); } // ข้อความที่ยังไม่ได้ส่งตอนออกไป (leaveIDE)
  const lk = DESK ? await DESK.linked(lkey()).catch(() => null) : null; if (left()) return; IDE.local = lk; IDE.seen = null; localUI();
  if (IDE.local) { syncDisk(true); DESK.watch(lkey()); srvUI(); }
  const chats = await api('/chats?project=' + IDE.pid).catch(() => []); if (left()) return; // เปิดแชตล่าสุดของโปรเจกต์
  ctxMeter();
  const want = qs().get('s'), sess = want === 'new' ? null : chats.find(c => c.id === +want) || (want ? null : chats[0]); // ?s= เลือก session · new = เริ่มใหม่
  if (sess) { IDE.chatId = sess.id; Work.look(); const ms = await api('/chats/' + sess.id).catch(() => []); if (left()) return; IDE.msgs = ms; drawAI(); if (IDE.msgs.at(-1)?.role === 'user') codeSend({ resume: true }); }
  else if (prompt && IDE.pid === d.id) { // มาจากหน้าเริ่มโปรเจกต์: AI เริ่มทำตามที่พิมพ์ทันที
    openAI(true); const t = $('#ct'); t.value = prompt; t.dispatchEvent(new Event('input')); if (files?.length) { IDE.att = { images: [], files: [...files] }; drawAtt(); } codeSend();
  }
}
addEventListener('beforeunload', e => { if (IDE.dirty.size) { saveNow(); e.preventDefault(); } });

// ตรวจหน้าเว็บจากไฟล์ในโปรเจกต์ (ไม่ต้องรัน): หาจุดที่ทำให้ช้า / ไม่ติด Google / ใช้ยากสำหรับผู้พิการ
function auditProject(files) {
  const html = [...files.keys()].filter(p => /\.html?$/i.test(p)).sort((a, b) => (b === 'index.html') - (a === 'index.html'));
  const out = { speed: [], seo: [], a11y: [] }; if (!html.length) return null;
  const kb = n => (n / 1024).toFixed(0) + ' KB';
  for (const p of html) {
    const doc = new DOMParser().parseFromString(files.get(p), 'text/html'), at = html.length > 1 ? ` (${p})` : '';
    if (!doc.title?.trim()) out.seo.push('ไม่มี <title>' + at);
    else if (doc.title.length > 65) out.seo.push(`<title> ยาว ${doc.title.length} ตัวอักษร (ควรไม่เกิน 60)` + at);
    if (!doc.querySelector('meta[name=description]')?.content?.trim()) out.seo.push('ไม่มี meta description' + at);
    if (!doc.querySelector('meta[name=viewport]')) out.seo.push('ไม่มี meta viewport: มือถือจะแสดงผลเล็กผิดปกติ' + at);
    if (!doc.documentElement.getAttribute('lang')) out.a11y.push('<html> ไม่มี lang (เช่น lang="th")' + at);
    const h1 = doc.querySelectorAll('h1').length; if (h1 !== 1) out.seo.push(`มี <h1> ${h1} อัน (ควรมี 1 อัน)` + at);
    if (!doc.querySelector('meta[property="og:title"],meta[property="og:image"]')) out.seo.push('ไม่มี og:title / og:image: แชร์ลง Facebook/LINE ไม่มีรูปตัวอย่าง' + at);
    const noAlt = doc.querySelectorAll('img:not([alt])').length; if (noAlt) out.a11y.push(`รูป ${noAlt} รูปไม่มี alt` + at);
    const noLazy = [...doc.querySelectorAll('img')].slice(2).filter(i => i.getAttribute('loading') !== 'lazy').length; if (noLazy) out.speed.push(`รูป ${noLazy} รูปไม่ได้ใส่ loading="lazy"` + at);
    const blocking = [...doc.head?.querySelectorAll('script[src]:not([defer]):not([async]):not([type=module])') || []].length; if (blocking) out.speed.push(`สคริปต์ ${blocking} ไฟล์ใน <head> บล็อกการแสดงผล (ใส่ defer)` + at);
    const btn = [...doc.querySelectorAll('button,a')].filter(b => !b.textContent.trim() && !b.getAttribute('aria-label') && !b.querySelector('img[alt]')).length; if (btn) out.a11y.push(`ปุ่ม/ลิงก์ ${btn} อันไม่มีข้อความหรือ aria-label` + at);
    const inputs = [...doc.querySelectorAll('input:not([type=hidden]):not([type=submit]),select,textarea')].filter(i => !i.getAttribute('aria-label') && !(i.id && doc.querySelector(`label[for="${CSS.escape(i.id)}"]`)) && !i.closest('label')).length; if (inputs) out.a11y.push(`ช่องกรอก ${inputs} ช่องไม่มี label` + at);
    const ext = doc.querySelectorAll('script[src^="http"],link[rel=stylesheet][href^="http"]').length; if (ext > 4) out.speed.push(`โหลดไฟล์จากเว็บอื่น ${ext} ไฟล์` + at);
  }
  for (const [p, c] of files) { if (/^data:image/.test(c) && c.length > 300e3) out.speed.push(`รูป ${p} ใหญ่ ${kb(c.length * 0.75)} (ควรย่อให้ต่ำกว่า 200 KB)`); else if (/\.(js|css)$/.test(p) && c.length > 150e3) out.speed.push(`${p} ใหญ่ ${kb(c.length)}`); }
  const score = list => Math.max(0, 100 - list.length * 12);
  return { ...out, scores: { speed: score(out.speed), seo: score(out.seo), a11y: score(out.a11y) } };
}
function auditSheet() {
  const r = auditProject(IDE.files); if (!r) return toast('ไม่พบไฟล์ HTML ในโปรเจกต์', 'bad');
  const all = [...r.speed, ...r.seo, ...r.a11y], col = n => n >= 90 ? 'ok' : n >= 60 ? 'warn' : 'bad';
  const sec = (k, t) => `<div style="margin:10px 0"><b>${t}</b> <span class="pill ${col(r.scores[k])}">${r.scores[k]}</span>${r[k].length ? `<ul style="margin:6px 0 0;padding-left:20px;font-size:13px">${r[k].map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted" style="margin:4px 0 0;font-size:13px">ผ่านทุกข้อ</p>'}</div>`;
  sheet('ตรวจหน้าเว็บ', sec('speed', 'ความเร็ว') + sec('seo', 'SEO / แชร์ลงโซเชียล') + sec('a11y', 'การเข้าถึง') + (all.length ? '<button class="btn blue" id="aufix" style="width:100%;margin-top:8px">ให้ AI แก้ทั้งหมด</button>' : ''), (d, close) => {
    d.querySelector('#aufix')?.addEventListener('click', () => { close(); const ct = $('#ct'); ct.value = 'แก้ปัญหาจากการตรวจหน้าเว็บต่อไปนี้ โดยไม่เปลี่ยนหน้าตาและข้อความเดิม:\n' + all.map(x => '- ' + x).join('\n'); ct.oninput?.(); setPane('ai'); ct.focus(); });
  });
}
