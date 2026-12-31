// ความจำข้ามแชต (คู่กับ src/memory.js): สถานะของโน้ตใต้คำตอบ และหน้าจัดการความจำ
// โหลดเมื่อแชตมีโน้ตความจำ หรือเปิดหน้าจัดการ (app.js: memJs) · หน้าจัดการชุดเดียวใช้ในหน้าบัญชี (mount) และเป็นแผ่นจากที่อื่น (open)
window.MEM = (() => {
  const MAX = 100, S = { rows: null, seen: new Set(), did: new Map() }; // rows = ทุกเรื่องของบัญชี · seen = โน้ตที่เทียบกับเซิร์ฟเวอร์แล้ว · did = ผลของปุ่มที่กดในหน้านี้ (แชตวาดใหม่แล้วไม่ย้อน)
  let wait = null;
  const load = fresh => S.rows && !fresh ? Promise.resolve(S.rows) : (wait ||= api('/memories').then(r => { S.rows = r; return r; }).finally(() => { wait = null; }));
  const post = body => api('/memories', { method: 'POST', body }).then(r => { S.rows = null; return r; });

  // ---------- โน้ตใต้คำตอบ (HTML จาก memNote ใน chat.js) ----------
  const key = el => [el.dataset.mn, el.dataset.id, el.dataset.t].join('|');
  /** หน้าตาของโน้ตตามความจำตอนนี้: [แบบ, เลข, ข้อความ] */
  function lookOf(el) {
    const { mn, t } = el.dataset, id = +el.dataset.id, d = S.did.get(key(el)); if (d) return d;
    if (!S.rows || mn === 'gone') return [mn, id, t];
    const rows = S.rows.filter(x => !x.gone); // gone = เพิ่งลบในหน้าจัดการที่เปิดอยู่
    if (mn === 'ask') { const r = rows.find(x => x.text === t); return r ? ['saved', r.id, t] : [mn, id, t]; }
    const r = rows.find(x => x.id === id); return [!r ? 'off' : r.text === t ? 'saved' : 'old', id, t];
  }
  function dress(el) { const [look, id, t] = lookOf(el); if (el.dataset.look !== look) el.innerHTML = memBody(look, t); Object.assign(el.dataset, { look, now: id }); }
  const notes = () => [...document.querySelectorAll('.mem-note')];
  async function paint() {
    const list = notes(); list.forEach(dress); if (list.every(el => S.seen.has(key(el)))) return;
    list.forEach(el => S.seen.add(key(el))); await load(true).catch(() => {}); notes().forEach(dress);
  }
  /** ปุ่มในโน้ต: ยกเลิก · เอากลับ · จำไว้ */
  async function act(b) {
    const el = b.closest('.mem-note'), { id, t, kind, now } = el.dataset, k = key(el), todo = b.dataset.mdo; b.disabled = true;
    try {
      if (todo === 'undo') { const r = await api(`/memories/${now || id}/undo`, { method: 'POST', body: { text: t } }); S.rows = null; S.did.set(k, r.text ? ['back', +now, r.text] : ['off', +now, t]); }
      else { const r = await post({ text: t, kind, replaces: todo === 'save' ? +id || undefined : undefined }); S.did.set(k, ['saved', r.id, t]); }
    } catch (x) { if (x.status === 409) S.did.set(k, ['old', +now, t]); else { b.disabled = false; toast(x.message, 'bad'); } }
    notes().filter(x => key(x) === k).forEach(dress); if (!b.isConnected) el.querySelector('.mem-t')?.focus();
  }

  // ---------- หน้าจัดการ ----------
  const KINDS = [['you', L4('เกี่ยวกับคุณ', 'About you')], ['like', L4('แบบที่คุณชอบ', 'How you like things done')], ['work', L4('งานที่ทำอยู่', 'What you work on')], ['', L4('อื่น ๆ', 'Other')]];
  const MODES = [[1, L4('จำเอง', 'Auto'), L4('AI จำเรื่องที่ใช้ได้นานจากแชต Code และ OpenDex เช่น ชื่อ งานที่ทำ หรือแบบที่คุณชอบ ทุกครั้งที่จำจะมีปุ่มยกเลิกใต้คำตอบ', 'The AI remembers lasting things from Chat, Code and OpenDex, such as your name, your work and how you like things done. Each time it does, you can undo it under the answer.')],
    [0, L4('ถามก่อน', 'Ask first'), L4('AI เสนอเรื่องที่น่าจำไว้ใต้คำตอบ และบันทึกเมื่อคุณกดเท่านั้น', 'The AI suggests what to remember under its answer and saves it only when you tap.')],
    [-1, L4('ปิด', 'Off'), L4('AI ไม่ใช้เรื่องด้านล่าง ไม่จำเรื่องใหม่ และไม่ค้นแชตเก่า เรื่องที่จำไว้แล้วยังอยู่จนกว่าคุณจะลบ', 'The AI does not use the facts below, remember new ones or search older chats. What is saved stays until you delete it.')]];
  const day = t => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
  const link = r => !r.chat_id ? '' : ` <a href="${r.project_id ? `/code?p=${r.project_id}&s=${r.chat_id}` : '/chat?id=' + r.chat_id}" data-notr>${esc(r.chat)}</a>`;
  const from = r => [{ chat: L4('จากแชต', 'From chat') + link(r), code: L4('จาก Code', 'From Code') + link(r), cloud: L4('จาก Kyber Cloud', 'From Kyber Cloud'), dex: L4('จาก OpenDex', 'From OpenDex'), user: L4('คุณบันทึกเอง', 'Saved by you'), import: L4('นำเข้ามา', 'Imported') }[r.src], day(r.updated_at || r.created_at)].filter(Boolean).join(' · ');
  const btn = (m, label, icon) => `<button type="button" class="mem-i" data-m="${m}" aria-label="${esc(label)}">${ic(icon, 'sm')}</button>`;
  const pick = (cur = '') => `<select name="kind" aria-label="${L4('หมวด', 'Group')}">${KINDS.map(([k, l]) => `<option value="${k}"${k === (cur || '') ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const rowHTML = (r, edit) => r.gone ? `<li class="mem-r" data-id="${r.id}"><div><p class="muted">${L4('ลบแล้ว', 'Deleted')}</p></div><button type="button" class="btn out sm" data-m="back">${L4('เอากลับ', 'Bring back')}</button></li>`
    : edit === r.id ? `<li class="mem-r" data-id="${r.id}"><form class="mem-e"><textarea name="text" rows="3" maxlength="300" required aria-label="${L4('แก้เรื่องนี้', 'Edit this fact')}">${esc(r.text)}</textarea><div>${pick(r.kind)}<button type="button" class="btn out sm" data-m="stop">${L4('ไม่แก้', 'Cancel')}</button><button class="btn blue sm">${L4('บันทึก', 'Save')}</button></div></form></li>`
      : `<li class="mem-r" data-id="${r.id}"><div><p data-notr>${esc(r.text)}</p><small>${from(r)}</small></div>${btn('edit', L4('แก้: ', 'Edit: ') + r.text, 'pen')}${btn('del', L4('ลบ: ', 'Delete: ') + r.text, 'trash')}</li>`;
  // ---------- วิธีที่เคยใช้ได้ผล (คลังวิธีแก้ src/recipes.js): ดูและลบได้ AI เป็นคนเก็บเมื่อแก้ปัญหาแล้วตรวจผ่าน ----------
  async function ways(el) {
    let l; try { l = await api('/recipes'); } catch { return; } let ask = 0, all = false; const back = { chat: L4('จากแชต', 'From chat'), code: L4('จาก Code', 'From Code'), program: L4('จากแอปคอม Kyber Cloud หรือโปรแกรมที่ต่อไว้', 'From the desktop app, Kyber Cloud or a connected program') };
    const sure = (label, a, b) => `<div class="mem-b" role="alert"><span>${label}</span><button type="button" class="btn out sm" data-w="keep">${a}</button><button type="button" class="btn sm mem-no" data-w="yes">${b}</button></div>`;
    const row = r => `<li class="mem-r" data-id="${r.id}">${ask === r.id ? sure(L4('ลบวิธีนี้ เอากลับไม่ได้', 'Delete this one? This cannot be undone.'), L4('ไม่ลบ', 'Keep it'), L4('ลบ', 'Delete')) : `<details><summary data-notr>${esc(r.title)}</summary><div data-notr>${r.signs ? `<p><b>${L4('อาการ', 'Signs')}</b> ${esc(r.signs)}</p>` : ''}<div class="mem-s">${esc(r.steps)}</div></div></details><button type="button" class="mem-i" data-w="del" aria-label="${esc(L4('ลบ: ', 'Delete: ') + r.title)}">${ic('trash', 'sm')}</button><small>${[esc(r.stack), back[r.src], day(r.at), r.good ? L4(`ใช้ซ้ำได้ผล ${r.good} ครั้ง`, `Worked again ${r.good} times`) : ''].filter(Boolean).join(' · ')}</small>`}</li>`;
    const draw = () => {
      el.hidden = false; el.innerHTML = `<h4>${L4('วิธีที่เคยใช้ได้ผล', 'What worked before')}</h4><p class="mem-d">${L4('เมื่อ AI แก้ปัญหาที่หาสาเหตุยากได้และตรวจแล้วว่าผ่าน จะเก็บวิธีไว้ที่นี่ เจออาการเดิมอีก โมเดลไหนก็หยิบไปใช้ได้ เป็นของบัญชีนี้เท่านั้น คนอื่นไม่เห็น และหยุดตามสวิตช์ความจำด้านบน', 'When the AI solves a problem that was hard to pin down and a check passes, it keeps the way here. If the same trouble comes back, any model can use it. It belongs to this account only, nobody else sees it, and it follows the memory switch above.')}</p>
        ${l.length ? `<ul>${l.slice().reverse().map(row).join('')}</ul>${all ? sure(L4(`ลบทั้ง ${l.length} วิธี เอากลับไม่ได้`, `Delete all ${l.length}? This cannot be undone.`), L4('ไม่ลบ', 'Keep them'), L4('ลบทั้งหมด', 'Delete all')) : l.length > 1 ? `<div class="mem-b"><button type="button" class="linkish" data-w="all">${L4('ลบทั้งหมด', 'Delete all')}</button></div>` : ''}` : `<p class="mem-d">${L4('ยังไม่มีวิธีที่เก็บไว้', 'Nothing kept yet.')}</p>`}`;
    };
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-w]'), what = b?.dataset.w; if (!b) return; const id = +b.closest('[data-id]')?.dataset.id || 0;
      if (what === 'del') { ask = id; all = false; } else if (what === 'all') { all = true; ask = 0; } else if (what === 'keep') { ask = 0; all = false; }
      else { b.disabled = true; try { await api(id ? '/recipes/' + id : '/recipes', { method: 'DELETE', body: id ? undefined : { all: true } }); l = id ? l.filter(r => r.id !== id) : []; ask = 0; all = false; } catch (x) { b.disabled = false; return toast(x.message, 'bad'); } }
      draw(); (el.querySelector('[data-w=keep]') || el.querySelector(id ? `[data-id="${id}"] [data-w=del]` : '[data-w=all]') || el.querySelector('summary, h4'))?.focus?.();
    });
    draw();
  }
  async function mount(el) {
    let q = '', edit = 0, box = ''; // box = ส่วนที่เปิดอยู่ใต้รายการ (นำเข้า หรือยืนยันลบทั้งหมด)
    const $q = s => el.querySelector(s), live = () => S.rows.filter(r => !r.gone), find = b => S.rows.find(r => r.id === +b.closest('[data-id]').dataset.id);
    el.classList.add('mem-ui'); el.innerHTML = `<div class="seg" role="group" aria-label="${L4('ให้ AI จำอย่างไร', 'How the AI remembers')}">${MODES.map(([v, l]) => `<button type="button" data-mode="${v}">${l}</button>`).join('')}</div><p class="mem-d"></p>
      <form class="mem-add"><input name="text" maxlength="300" required autocomplete="off" placeholder="${L4('เพิ่มเอง เช่น ผมทำเว็บด้วย Next.js', 'Add one, e.g. I build sites with Next.js')}" aria-label="${L4('เพิ่มเรื่องที่อยากให้จำ', 'Add a fact to remember')}"><button class="btn out sm">${L4('เพิ่ม', 'Add')}</button></form>
      <input type="search" class="mem-q" hidden placeholder="${L4('ค้นในความจำ', 'Search memory')}" aria-label="${L4('ค้นในความจำ', 'Search memory')}"><div class="mem-l" aria-live="polite"><p class="mem-d">${L4('กำลังโหลด…', 'Loading…')}</p></div><div class="mem-f"></div><section class="mem-w" aria-label="${L4('วิธีที่เคยใช้ได้ผล', 'What worked before')}" hidden></section>`; ways($q('.mem-w'));
    const mode = () => { const m = MODES.find(x => x[0] === (me.auto_memory ?? 1)) || MODES[0]; el.querySelectorAll('[data-mode]').forEach(b => { const on = +b.dataset.mode === m[0]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $q('.mem-d').textContent = m[2]; };
    function list() {
      const all = live(), w = q.toLowerCase().trim(), hit = S.rows.filter(r => !w || r.gone || r.text.toLowerCase().includes(w)), groups = KINDS.map(([k, l]) => [l, hit.filter(r => (r.kind || '') === k)]).filter(g => g[1].length);
      $q('.mem-q').hidden = all.length <= 8 && !w;
      $q('.mem-l').innerHTML = groups.map(([l, rs]) => `<section>${groups.length > 1 || rs[0].kind ? `<h4>${l}</h4>` : ''}<ul>${rs.map(r => rowHTML(r, edit)).join('')}</ul></section>`).join('')
        || `<p class="mem-d">${w ? L4('ไม่มีเรื่องที่ตรงกับคำนี้', 'Nothing matches') : L4('ยังไม่มีเรื่องที่จำไว้ เล่าให้ AI ฟังในแชตได้เลย เช่น “ผมชื่อบอส ทำเว็บด้วย React ชอบโค้ดสั้น ๆ”', 'Nothing yet. Tell the AI in a chat, e.g. “I’m Sam, I build sites with React and like short code”.')}</p>`;
      foot(all.length); notes().forEach(dress);
    }
    function foot(n) {
      const line = `<div class="mem-b"><small>${L4(`${n} จาก ${MAX} เรื่อง ใช้ร่วมกันในแชต Code, Kyber Cloud และ OpenDex`, `${n} of ${MAX}, shared by Chat, Code, Kyber Cloud and OpenDex`)}</small>`;
      $q('.mem-f').innerHTML = box === 'clr' ? `${line}</div><div class="mem-b" role="alert"><span>${L4(`ลบทั้ง ${n} เรื่อง เอากลับไม่ได้`, `Delete all ${n}? This cannot be undone.`)}</span><button type="button" class="btn out sm" data-m="shut">${L4('ไม่ลบ', 'Keep them')}</button><button type="button" class="btn sm mem-no" data-m="clear">${L4('ลบทั้งหมด', 'Delete all')}</button></div>`
        : `${line}<button type="button" class="linkish" data-m="imp" aria-expanded="${box === 'imp'}">${L4('นำเข้าจาก ChatGPT หรือ Claude', 'Import from ChatGPT or Claude')}</button>${n ? `<button type="button" class="linkish" data-m="clr">${L4('ลบทั้งหมด', 'Delete all')}</button>` : ''}</div>${box === 'imp' ? `<form class="mem-e mem-imp"><p class="mem-d">${L4('พิมพ์ใน ChatGPT หรือ Claude ว่า “แสดงทุกอย่างที่คุณจำเกี่ยวกับฉัน บรรทัดละเรื่อง” แล้วคัดลอกคำตอบมาวางที่นี่ เรื่องที่ซ้ำจะข้ามให้', 'In ChatGPT or Claude, ask “List everything you remember about me, one item per line”, then paste the answer here. Duplicates are skipped.')}</p><textarea name="text" rows="6" required aria-label="${L4('ข้อความที่คัดลอกมา', 'The text you copied')}"></textarea><div><button type="button" class="btn out sm" data-m="shut">${L4('ปิด', 'Close')}</button><button class="btn blue sm">${L4('นำเข้า', 'Import')}</button></div></form>` : ''}`;
    }
    const reload = async () => { await load(true); if (el.isConnected) list(); };
    const run = async (b, fn) => { b.disabled = true; try { S.did.clear(); await fn(); } catch (x) { toast(x.message, 'bad'); } b.disabled = false; };
    const DO = {
      edit: b => { edit = find(b).id; list(); const t = $q('.mem-e textarea'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); },
      stop: () => { const id = edit; edit = 0; list(); $q(`[data-id="${id}"] [data-m=edit]`)?.focus(); },
      del: b => run(b, async () => { const r = find(b); await api('/memories/' + r.id, { method: 'DELETE' }); r.gone = true; list(); $q(`[data-id="${r.id}"] [data-m=back]`)?.focus(); }),
      back: b => run(b, async () => { const r = find(b), n = await api('/memories', { method: 'POST', body: { text: r.text, kind: r.kind } }); Object.assign(r, { id: n.id, gone: false }); list(); }),
      imp: () => { box = box === 'imp' ? '' : 'imp'; foot(live().length); $q('.mem-imp textarea')?.focus(); },
      clr: () => { box = 'clr'; foot(live().length); $q('[data-m=shut]').focus(); },
      shut: () => { const was = box; box = ''; foot(live().length); $q(`[data-m=${was}]`)?.focus(); },
      clear: b => run(b, async () => { await api('/memories', { method: 'DELETE', body: { all: true } }); box = ''; await reload(); }),
    };
    el.addEventListener('click', e => {
      const m = e.target.closest('[data-mode]'), b = e.target.closest('[data-m]');
      if (m) { const was = me.auto_memory; me.auto_memory = +m.dataset.mode; mode(); api('/me', { method: 'PUT', body: { auto_memory: me.auto_memory } }).catch(x => { me.auto_memory = was; mode(); toast(x.message, 'bad'); }); } else if (b) DO[b.dataset.m](b);
    });
    el.addEventListener('submit', e => {
      e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), b = f.querySelector('.btn:not([type])');
      if (f.matches('.mem-add')) run(b, async () => { const r = await post({ text: v.text }); if (r.dup) toast(L4('จำเรื่องนี้ไว้อยู่แล้ว', 'Already remembered')); f.reset(); await reload(); });
      else if (f.matches('.mem-imp')) run(b, async () => { const r = await api('/memories/import', { method: 'POST', body: v }); box = ''; toast(r.skipped ? L4(`นำเข้า ${r.added} เรื่อง ข้าม ${r.skipped} เรื่องที่ซ้ำหรือเก็บไม่ได้`, `${r.added} imported, ${r.skipped} skipped`) : L4(`นำเข้า ${r.added} เรื่อง`, `${r.added} imported`), 'ok'); await reload(); });
      else run(b, async () => { const id = edit, r = S.rows.find(x => x.id === id), n = await api('/memories/' + id, { method: 'PUT', body: v }); Object.assign(r, { text: n.text, kind: n.kind, updated_at: Date.now() }); edit = 0; list(); $q(`[data-id="${id}"] [data-m=edit]`)?.focus(); });
    });
    el.addEventListener('keydown', e => { if (e.key === 'Escape' && (edit || box)) { e.stopPropagation(); (edit ? DO.stop : DO.shut)(); } });
    $q('.mem-q').addEventListener('input', e => { q = e.target.value; list(); });
    mode();
    try { await reload(); } catch (x) { $q('.mem-l').innerHTML = `<p class="mem-d">${esc(x.message)}</p>`; }
  }
  const open = () => sheet(L4('ความจำ', 'Memory'), '<div></div>', (d, close) => { mount(d.querySelector('.sheet-b > div')); d.addEventListener('click', e => { if (e.target.closest('.mem-r a')) close(); }); });
  return { paint, act, mount, open, stale: () => { S.rows = null; } };
})();
