// แถบคำสั่ง Ctrl+K (ทุกหน้า): กล่องเดียวค้นแชต (ถึงเนื้อหา) ไฟล์ Artifacts Skills โปรเจกต์ และสั่งงาน เช่น เปลี่ยนโมเดล เติมเงิน แชตใหม่ใน Workspace
// โหลดเมื่อเรียกครั้งแรก (app.js: openCmdk) ใช้ตัวช่วยของ app.js: $, api, esc, ic, go, me, toast
const cmdkNorm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
// ทุกคำที่พิมพ์ต้องอยู่ในชื่อ คำอธิบาย หรือคำค้น · เรียง: ขึ้นต้นชื่อ > อยู่ในชื่อ > ที่อื่น
function cmdkRank(items, q) {
  const ws = cmdkNorm(q).split(' ').filter(Boolean); if (!ws.length) return items.slice();
  return items.map((it, i) => { const t = cmdkNorm(it.t), all = t + ' ' + cmdkNorm(it.s) + ' ' + cmdkNorm(it.k);
    return ws.every(w => all.includes(w)) ? [t.startsWith(ws[0]) ? 0 : ws.every(w => t.includes(w)) ? 1 : 2, i, it] : null; })
    .filter(Boolean).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
let cmdkData = null, cmdkAt = 0;
async function cmdkLoad() { // รายการที่ค้นในเครื่อง: โหลดครั้งเดียวต่อ 60 วินาที
  if (cmdkData && Date.now() - cmdkAt < 60e3) return cmdkData;
  const get = p => api(p).catch(() => []), inChat = typeof chat !== 'undefined';
  const [chats, folders, files, arts, skills, projs] = await Promise.all([inChat && chat.chats?.length ? chat.chats : get('/chats'), inChat && chat.folders ? chat.folders : get('/folders'), get('/files'), get('/artifacts'), get('/skills'), get('/projects')]);
  cmdkAt = Date.now(); return cmdkData = { chats: Array.isArray(chats) ? chats : [], folders: Array.isArray(folders) ? folders : [], files: Array.isArray(files) ? files : [], arts: Array.isArray(arts) ? arts : [], skills: Array.isArray(skills) ? skills : [], projs: Array.isArray(projs) ? projs : [] };
}
function cmdkItems(D) {
  const here = !!$('#cmain') && typeof openChat === 'function', onChat = here && typeof curMode === 'function' && curMode() === 'chat';
  const open = (k, fn) => () => onChat && typeof window[fn] === 'function' ? window[fn]() : go('/chat?open=' + k);
  const theme = () => { const n = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; try { localStorage.setItem('theme', n); } catch { /* โหมดส่วนตัว */ } document.documentElement.dataset.theme = n; };
  const setModel = m => () => { try { localStorage.setItem('model', m.id); } catch { /* โหมดส่วนตัว */ } const s = onChat && $('#model'); if (s && [...s.options].some(o => +o.value === m.id)) { s.value = m.id; s.dispatchEvent(new Event('change', { bubbles: true })); toast('ใช้ ' + m.name, 'ok'); } else go('/chat'); };
  const cmds = [
    { ic: 'newchat', t: 'New chat', s: 'เริ่มแชตใหม่', k: 'แชตใหม่ งานใหม่', run: () => here ? openChat(null) : go('/chat') },
    { ic: 'code', t: 'Code', s: 'เขียนโค้ดและโปรเจกต์', k: 'โค้ด โปรเจกต์ ide', run: () => go('/code') },
    { ic: 'wallet', t: 'Top up', s: 'เติมเงินเข้า Wallet', k: 'เติมเงิน wallet promptpay', run: () => go('/plans?topup=1') },
    { ic: 'layers', t: 'Plans', s: 'ดูแพลนและอัปเกรด', k: 'แพลน ราคา upgrade อัปเกรด', run: () => go('/plans') },
    { ic: 'user', t: 'Account', s: 'บัญชี การใช้งาน และการตั้งค่า', k: 'บัญชี ตั้งค่า settings usage', run: () => go('/account') },
    { ic: 'wrench', t: 'My tools', s: L4('เครื่องมือที่ AI เขียนให้คุณ', 'Tools the AI wrote for you'), k: 'tools เครื่องมือ สร้างเครื่องมือ make tool', run: () => openTools() },
    { ic: 'bulb', t: 'Memory', s: L4('สิ่งที่ AI จำเกี่ยวกับคุณ', 'What the AI remembers about you'), k: 'memory ความจำ จำ ลืม', run: () => memorySheet() },
    { ic: 'filetext', t: 'My files', s: 'ไฟล์ที่อัปโหลดและที่ AI สร้าง', k: 'ไฟล์ files', run: open('files', 'filesSheet') },
    { ic: 'code', t: 'Artifacts', s: 'หน้าเว็บและแอปที่ AI สร้าง', k: 'artifact', run: open('arts', 'artsSheet') },
    { ic: 'folder', t: 'Workspaces', s: 'โฟลเดอร์งานพร้อมคำสั่งและไฟล์', k: 'workspace โฟลเดอร์ space', run: open('spaces', 'spacesSheet') },
    { ic: 'star', t: 'Saved answers', s: 'คำตอบที่บุ๊กมาร์กไว้', k: 'bookmark บุ๊กมาร์ก', run: open('saved', 'bookmarksSheet') },
    { ic: 'sparkles', t: 'Skills', s: 'สอนวิธีทำงานให้ AI · เปิดปิดหรือสร้างใหม่', k: 'skill สกิล', run: open('skills', 'skillsOpen') },
    { ic: 'book', t: 'Prompt library', s: 'คำสั่งสำเร็จรูป เลือกแล้วใช้ได้เลย', k: 'prompt พรอมต์ คำสั่งสำเร็จรูป คลัง', run: open('prompts', 'promptsOpen') },
    { ic: 'mic', t: 'AI ประชุม', s: 'อัดเสียงหรืออัปไฟล์ประชุม ได้บทถอดเสียงและสรุป', k: 'meeting ประชุม ถอดเสียง อัดเสียง', run: () => go('/meetings?rec=1') },
    { ic: 'layers', t: 'Connectors', s: 'เชื่อม Google, Notion, GitHub และ MCP', k: 'connector mcp เชื่อมต่อ google notion github', run: () => go('/chat?open=connectors') },
    ...(onChat && typeof exportMenu === 'function' && typeof chat !== 'undefined' && chat.id ? [{ ic: 'download', t: 'Export chat', s: 'บันทึกแชตนี้เป็น Markdown หรือ PDF', k: 'export ส่งออก บันทึก markdown pdf', run: () => exportMenu() }] : []),
    { ic: 'trash', t: 'Trash', s: 'แชตที่ลบใน 30 วัน', k: 'ถังขยะ ลบ', run: open('bin', 'binSheet') },
    { ic: 'play', t: 'Real jobs, step by step', s: 'Watch what the AI did and play with the result', k: 'try demo example ดูงานจริง ตัวอย่าง ลอง ทดลอง', run: () => go('/try') },
    { ic: 'code', t: 'Coding tools', s: 'Claude Code, Codex, OpenCode, Cline, Cursor', k: 'claude code codex opencode cline cursor ต่อ เชื่อม เขียนโค้ด terminal', run: () => go('/coding') },
    { ic: 'braces', t: 'API', s: 'คีย์และเอกสารสำหรับนักพัฒนา', k: 'developers key คีย์', run: () => go('/developers') },
    { ic: 'activity', t: 'Status', s: 'สถานะโมเดลตอนนี้', k: 'สถานะ ล่ม', run: () => go('/status') },
    { ic: 'msg', t: 'Support', s: 'ติดต่อทีมงาน', k: 'ช่วยเหลือ ติดต่อ แจ้งปัญหา', run: () => go('/support') },
    { ic: 'palette', t: 'Switch theme', s: 'สลับธีมสว่าง / มืด', k: 'ธีม theme dark light มืด สว่าง', run: theme },
  ].map(x => ({ ...x, g: 'คำสั่ง' }));
  const models = (me?.models || []).filter(m => !m.locked).map(m => ({ g: 'โมเดล', ic: 'cpu', t: 'เปลี่ยนเป็น ' + m.name, k: 'model โมเดล switch ' + (m.provider || ''), run: setModel(m) }));
  const spaces = D.folders.map(f => ({ g: 'Workspace', ic: 'folder', t: 'แชตใหม่ใน ' + f.name, k: 'workspace โฟลเดอร์ new chat', run: () => onChat ? openChat(null, f.id) : go('/chat?space=' + f.id) }));
  const chats = D.chats.map(c => ({ g: 'แชต', ic: 'msg', t: c.title || L4('แชตไม่มีชื่อ', 'Untitled chat'), run: () => here ? openChat(c.id) : go('/chat?id=' + c.id) }));
  const projs = D.projs.map(p => ({ g: 'โปรเจกต์', ic: 'filecode', t: p.name, s: 'เปิดใน Code', k: 'project code เปิดโปรเจกต์', run: () => go('/code?p=' + p.id) }));
  const files = D.files.map(f => ({ g: 'ไฟล์', ic: f.kind === 'sheet' ? 'sheet' : 'filetext', t: f.name, run: () => onChat && typeof openFile === 'function' ? openFile(f.id) : go('/chat?open=uf:' + f.id) }));
  const arts = D.arts.map(a => ({ g: 'Artifacts', ic: 'code', t: a.title, run: () => onChat && typeof openArtifact === 'function' ? openArtifact(a.id) : go('/chat?open=art:' + a.id) }));
  const skills = D.skills.map(s => ({ g: 'Skills', ic: 'sparkles', t: s.name, s: String(s.description || '').slice(0, 80), k: 'skill', run: () => {
    if (onChat && Array.isArray(chat.skills)) { if (!chat.skills.includes(s.id)) chat.skills.push(s.id); try { localStorage.setItem('skills', JSON.stringify(chat.skills)); } catch { /* โหมดส่วนตัว */ } if (typeof modelUI === 'function') modelUI(); toast('เปิดใช้ Skill ' + s.name, 'ok'); }
    else { try { const L = JSON.parse(localStorage.getItem('skills') || '[]'); if (!L.includes(s.id)) L.push(s.id); localStorage.setItem('skills', JSON.stringify(L)); } catch { /* โหมดส่วนตัว */ } go('/chat'); } } }));
  return { cmds, rest: [...models, ...spaces, ...chats, ...projs, ...files, ...arts, ...skills] };
}
function cmdkOpen(q0 = '') {
  if ($('#cmdk')) return $('#cmdk input').focus();
  const last = document.activeElement, bg = document.createElement('div'); bg.id = 'cmdk'; bg.className = 'cmdk-bg';
  bg.innerHTML = `<div class="cmdk" role="dialog" aria-modal="true" aria-label="ค้นหาและสั่งงาน"><label class="cmdk-in">${ic('search')}<input type="text" role="combobox" aria-expanded="true" aria-controls="cmdk-l" aria-autocomplete="list" placeholder="ค้นแชต ไฟล์ Skills หรือพิมพ์คำสั่ง เช่น เติมเงิน" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></label><div class="cmdk-l" id="cmdk-l" role="listbox" aria-label="ผลลัพธ์"></div></div>`;
  document.body.append(bg);
  const inp = bg.querySelector('input'), list = bg.querySelector('.cmdk-l'); let shown = [], sel = 0, D = null, hits = [], hitQ = '', T = null, seq = 0;
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey, true); last?.focus?.(); };
  const draw = () => {
    const q = inp.value.trim(), I = D ? cmdkItems(D) : { cmds: cmdkItems({ chats: [], folders: [], files: [], arts: [], skills: [], projs: [] }).cmds, rest: [] };
    const base = q ? [...cmdkRank(I.cmds, q), ...cmdkRank(I.rest, q)].slice(0, 30) : [...I.cmds.slice(0, 6), ...I.rest.filter(x => x.g === 'แชต').slice(0, 5)];
    const seen = new Set(base.filter(x => x.cid).map(x => x.cid));
    shown = [...base, ...(q && hitQ === q ? hits.filter(h => !seen.has(h.cid)) : [])]; sel = Math.min(sel, Math.max(0, shown.length - 1));
    let g = ''; list.innerHTML = shown.map((x, i) => `${x.g !== g ? `<div class="cmdk-g" role="presentation">${esc(g = x.g)}</div>` : ''}<button type="button" role="option" id="cmdk-o${i}" data-i="${i}" aria-selected="${i === sel}" class="${i === sel ? 'on' : ''}">${ic(x.ic, 'sm')}<span><b${['คำสั่ง', 'โมเดล', 'Workspace'].includes(x.g) ? '' : ' data-notr'}>${esc(x.t)}</b>${x.s ? `<small${x.cid ? ' data-notr' : ''}>${esc(x.s)}</small>` : ''}</span></button>`).join('')
      || `<p class="cmdk-e">${!D ? 'กำลังโหลด…' : q.length < 2 ? 'พิมพ์เพื่อค้นหา' : hitQ === q ? 'ไม่พบ "' + esc(q) + '"' : 'กำลังค้นในเนื้อหาแชต…'}</p>`;
    inp.setAttribute('aria-activedescendant', shown.length ? 'cmdk-o' + sel : '');
  };
  const move = d => { if (!shown.length) return; sel = (sel + d + shown.length) % shown.length; list.querySelectorAll('[data-i]').forEach((b, i) => { b.classList.toggle('on', i === sel); b.setAttribute('aria-selected', i === sel); }); list.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); inp.setAttribute('aria-activedescendant', 'cmdk-o' + sel); };
  const run = i => { const x = shown[i]; if (!x) return; close(); try { x.run(); } catch (e) { toast(e.message, 'bad'); } };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); run(sel); }
    else if (e.key === 'Tab') { e.preventDefault(); inp.focus(); }
  };
  document.addEventListener('keydown', onKey, true);
  bg.onpointerdown = e => { if (e.target === bg) close(); };
  list.onclick = e => { const b = e.target.closest('[data-i]'); if (b) run(+b.dataset.i); };
  list.onpointermove = e => { const b = e.target.closest('[data-i]'); if (b && +b.dataset.i !== sel) { sel = +b.dataset.i; list.querySelectorAll('[data-i]').forEach((x, i) => { x.classList.toggle('on', i === sel); x.setAttribute('aria-selected', i === sel); }); } };
  inp.oninput = () => { sel = 0; draw(); clearTimeout(T); const q = inp.value.trim(), n = ++seq; if (q.length < 2) return;
    T = setTimeout(async () => { const r = await api('/chats/search?q=' + encodeURIComponent(q)).catch(() => []); if (n !== seq || !bg.isConnected) return; // ค้นในเนื้อหาแชต
      const here = !!$('#cmain') && typeof openChat === 'function', one = new Map(); for (const h of Array.isArray(r) ? r : []) if (!one.has(h.chat_id)) one.set(h.chat_id, h);
      hits = [...one.values()].map(h => ({ g: 'ในเนื้อหาแชต', ic: 'search', cid: h.chat_id, t: h.title || 'แชตไม่มีชื่อ', s: String(h.snippet || '').replace(/\s+/g, ' ').slice(0, 110), run: () => here ? openChat(h.chat_id) : go('/chat?id=' + h.chat_id) })); hitQ = q; draw(); }, 250); };
  inp.value = q0; draw(); inp.focus();
  cmdkLoad().then(d => { D = d; if (bg.isConnected) { draw(); if (inp.value.trim().length >= 2) inp.oninput(); } });
}
