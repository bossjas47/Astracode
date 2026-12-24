// เครื่องมือของฉัน (คู่กับ src/mytools.js): การ์ดใต้คำตอบเมื่อ AI สร้างเครื่องมือให้ และหน้าจัดการในแท็บ Tools ของ Connectors
// โหลดเมื่อแชตมีการ์ดเครื่องมือ หรือเปิดหน้าจัดการ (app.js: toolsJs) · ข้อความที่ AI หรือลูกค้าเขียนอยู่ใน data-notr
window.MYT = (() => {
  const got = new Map(), typed = new Map(), wait = new Map(); // got = เครื่องมือที่โหลดแล้วตาม "id|เวอร์ชัน" · typed = คีย์ที่พิมพ์ค้างไว้ (แชตวาดใหม่แล้วไม่หาย)
  const url = (id, more = '') => `/tools/${id}${more}`, post = (id, act, body, method = 'POST') => api(url(id, '/' + act), { method, body });
  const load = (id, v) => { const k = id + '|' + v; if (!wait.has(k)) wait.set(k, api(url(id, v ? '?v=' + v : '')).catch(x => { if (x.status === 404) return { gone: true }; throw x; }).then(t => { got.set(k, t); return t; }).finally(() => wait.delete(k))); return wait.get(k); };
  const forget = id => { for (const k of [...got.keys()]) if (k.startsWith(id + '|')) got.delete(k); };

  // ---------- คำที่ใช้ร่วมกัน ----------
  /** ค่าหนึ่งก้อนให้อ่านเป็นบรรทัดสั้น ๆ: { kg: 1, zone: 'BKK', cod: true } = kg 1 · zone BKK · cod */
  const brief = (v, n = 90, bare = false) => { // bare = มีช่องเดียวก็บอกแค่ค่า
    const one = x => x == null ? '-' : typeof x === 'object' ? JSON.stringify(x) : String(x), l = v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).filter(([, x]) => x !== false) : null;
    const s = !l ? one(v) : bare && l.length === 1 && l[0][1] !== true ? one(l[0][1]) : l.map(([k, x]) => x === true ? k : `${k} ${one(x)}`).join(' · ');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };
  const read = s => { try { return JSON.parse(s); } catch { return s; } };
  const fact = (icon, text) => `<li>${ic(icon, 'sm')}<span>${text}</span></li>`, hosts = t => t.hosts.map(h => `<b data-notr>${esc(h)}</b>`).join(', ');
  const facts = t => [
    t.hosts.length ? fact('globe', L4('ต่อเน็ตได้เฉพาะ ', 'Can only reach ') + hosts(t)) : fact('shield', L4('ทำงานในกล่องปิด ไม่ออกเน็ต', 'Runs in a closed box, without internet')),
    t.writes && fact('hand', t.ask ? L4('ส่งหรือแก้ข้อมูลข้างนอกได้ AI จึงถามคุณก่อนใช้ทุกครั้ง', 'It can send or change data outside, so the AI asks you before every run') : L4('ส่งหรือแก้ข้อมูลข้างนอกได้ และคุณตั้งไว้ว่าไม่ต้องถาม', 'It can send or change data outside, and you chose not to be asked')),
    t.keys.length && !t.keys.every(k => k.set) && fact('lock', t.writes ? L4('ต้องใส่คีย์ก่อนใช้', 'Needs a key first') : L4('ต้องใส่คีย์ก่อนใช้ จะลองให้ทันทีที่ใส่', 'Needs a key first. It is tried as soon as you enter it.')),
    t.keys.every(k => k.set) && t.tested.some(x => x.state === 'skip') && fact('alert', L4('ตัวอย่างที่ต้องส่งข้อมูลจริงยังไม่ได้ลอง', 'Examples that would send real data have not been tried')),
  ].filter(Boolean).join('');
  /** ตัวอย่างที่ลองแล้ว: ใส่อะไร ได้อะไร ให้ดูด้วยตาว่าคิดถูก */
  const tries = (t, n = 3) => {
    const ok = t.tested.filter(x => x.state === 'ok'); if (!ok.length) return '';
    return `<div class="myt-ex"><small>${ic('check', 'sm')}${L4(`ลองแล้วผ่าน ${ok.length} ตัวอย่าง`, `Tried on ${ok.length} example${ok.length > 1 ? 's' : ''}, passed`)}</small><ul data-notr>${ok.slice(0, n).map(x => `<li><span>${esc(brief(x.in, 90, true) || L4('ไม่ต้องใส่อะไร', 'nothing to enter'))}</span><b>${esc(brief(read(x.got)))}</b></li>`).join('')}</ul></div>`;
  };
  const keyForm = (t, id = t.id) => !t.keys.length ? '' : `<div class="myt-k">${t.keys.map(k => `<label><span><b data-notr>${esc(k.name)}</b>${k.about ? ` <span data-notr>${esc(k.about)}</span>` : ''}</span><input type="password" name="${esc(k.name)}" data-key="${id}" autocomplete="off" spellcheck="false" value="${esc(typed.get(id + k.name) || '')}" placeholder="${k.set ? L4('ใส่แล้ว พิมพ์ใหม่เมื่อจะเปลี่ยน', 'Entered. Type to replace it.') : L4('วางคีย์ที่นี่', 'Paste the key here')}"></label>`).join('')}<small>${L4(`เก็บแบบเข้ารหัส ส่งไปที่ ${esc(t.hosts.join(', '))} เท่านั้น AI ไม่เห็นคีย์`, `Stored encrypted and sent only to ${esc(t.hosts.join(', '))}. The AI never sees it.`)}</small></div>`;
  const keysIn = el => Object.fromEntries([...el.querySelectorAll('input[data-key]')].filter(i => i.value.trim()).map(i => [i.name, i.value.trim()]));
  document.addEventListener('input', e => { const i = e.target; if (i.dataset?.key) typed.set(i.dataset.key + i.name, i.value); });
  /** บันทึกคีย์ที่พิมพ์ไว้แล้วลองกับของจริง · คืนข้อความเมื่อลองไม่ผ่าน */
  async function saveKeys(t, el) {
    const keys = keysIn(el); if (!Object.keys(keys).length) return '';
    const r = await post(t.id, 'keys', { ver: t.shown, keys }, 'PUT'); for (const k of t.keys) typed.delete(t.id + k.name); forget(t.id); got.set(t.id + '|' + t.shown, Object.assign(t, r));
    return r.tested.find(x => x.state === 'fail')?.error || '';
  }
  /** วางข้อความในช่องพิมพ์ของแชต (หน้าอื่น = เปิดหน้าแชตพร้อมข้อความ) ผู้ใช้กดส่งเอง */
  async function toChat(text, fresh) {
    document.querySelector('.sheet-bg')?.remove(); const box = () => document.querySelector('#app #t');
    if (typeof openChat !== 'function' || !box()) { try { sessionStorage.setItem('draft:new', text); } catch { /* ไม่มีที่เก็บ */ } return go('/chat'); }
    if (fresh && chat.msgs.length) await openChat(null);
    const t = box(); t.value = text; t.dispatchEvent(new Event('input', { bubbles: true })); t.focus(); t.setSelectionRange(text.length, text.length);
  }

  // ---------- การ์ดใต้คำตอบ (ที่ว่างมาจาก toolNew ใน chat.js) ----------
  function cardHTML(id, v, title, note = '') {
    const t = got.get(id + '|' + v), head = about => `<div class="myt-h"><i>${ic('wrench', 'sm')}</i><div><b data-notr>${esc(t?.title || title)}</b>${about}</div></div>`, manage = `<button type="button" class="btn out sm" data-myd="manage">${L4('จัดการ', 'Manage')}</button>`;
    const quiet = (text, more = '') => head(`<p>${text}</p>`) + (more ? `<div class="myt-b">${more}</div>` : '');
    if (!t) return quiet(L4('กำลังโหลด…', 'Loading…'));
    if (t.bad) return quiet(esc(t.bad), `<button type="button" class="btn out sm" data-myd="again">${L4('ลองใหม่', 'Try again')}</button>`);
    if (t.gone) return quiet(L4('เครื่องมือหรือเวอร์ชันนี้ถูกลบไปแล้ว', 'This tool or version was deleted'));
    if (t.status === 'on' && t.ver === t.shown) return quiet(L4('เปิดใช้แล้ว AI เรียกเองได้ในทุกแชต', 'On. The AI can use it in every chat.'), `<button type="button" class="btn blue sm" data-myd="ask">${L4('ให้ AI ลองใช้', 'Let the AI try it')}</button>${manage}`);
    if (t.last > t.shown) return quiet(L4('มีเวอร์ชันใหม่กว่านี้แล้ว', 'There is a newer version'), manage);
    return `${head(`<p data-notr>${esc(t.about)}</p>`)}<form data-myf="${id}">${tries(t)}<ul class="myt-f">${facts(t)}</ul>${keyForm(t)}${note ? `<p class="myt-no" role="alert">${note}</p>` : ''}
      <div class="myt-b"><button class="btn blue sm">${t.ver ? L4('เปลี่ยนเป็นเวอร์ชันนี้', 'Switch to this version') : L4('ใช้เครื่องมือนี้', 'Use this tool')}</button><button type="button" class="btn out sm" data-myd="manage">${L4('ดูโค้ด', 'See the code')}</button></div></form>`;
  }
  const cards = id => [...document.querySelectorAll('.myt[data-myt]')].filter(c => !id || c.dataset.myt === String(id));
  const dress = (c, note) => { c.innerHTML = cardHTML(c.dataset.myt, c.dataset.v, c.dataset.t, note); };
  function paint() {
    for (const c of cards()) if (!got.has(c.dataset.myt + '|' + c.dataset.v)) fill(c);
  }
  async function fill(c) { const { myt: id, v } = c.dataset; try { await load(id, v); } catch (x) { got.set(id + '|' + v, { bad: x.message }); } cards(id).forEach(x => dress(x)); }
  const refresh = async id => { forget(id); await Promise.all(cards(id).map(fill)); };
  const FAILED = L4('ลองกับคีย์นี้แล้วไม่ผ่าน: ', 'Tried with this key and it failed: '), noteHTML = (text, error) => text + (error ? `<span data-notr>${esc(error)}</span>` : '');
  /** ลูกค้ากดใช้: เก็บคีย์ (ถ้ามี) ลอง แล้วเปิดใช้ · say(ข้อความ, error) แสดงเหตุที่ยังเปิดไม่ได้ แล้วคืนกล่องที่มีช่องคีย์ */
  async function use(t, el, say) {
    const bad = await saveKeys(t, el); if (bad) return void say(FAILED, bad);
    const miss = t.keys.find(k => !k.set); if (miss) return void say(L4('ใส่คีย์ก่อนเปิดใช้', 'Enter the key first')).querySelector(`input[name="${miss.name}"]`)?.focus();
    Object.assign(t, await post(t.id, 'use', { ver: t.shown })); forget(t.id); return true;
  }
  document.addEventListener('submit', async e => {
    const f = e.target.closest?.('form[data-myf]'); if (!f) return; e.preventDefault();
    const c = f.closest('.myt'), t = got.get(c.dataset.myt + '|' + c.dataset.v), b = f.querySelector('.btn.blue'); b.disabled = true;
    try { if (await use(t, f, (...a) => { dress(c, noteHTML(...a)); return c; })) { await refresh(t.id); c.querySelector('[data-myd=ask]')?.focus(); } } catch (x) { b.disabled = false; toast(x.message, 'bad'); }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-myd]'); if (!b) return; const c = b.closest('.myt'), { myt: id, v } = c.dataset;
    if (b.dataset.myd === 'manage') openTools(+id, +v);
    else if (b.dataset.myd === 'again') { got.delete(id + '|' + v); dress(c); fill(c); }
    else if (!chat.busy) { document.querySelector('#t').value = L4(`ลองใช้เครื่องมือ ${c.dataset.t} ให้ดูหน่อย`, `Try the tool ${c.dataset.t} and show me the result`); send(); }
  });

  // ---------- หน้าจัดการ: รายการ และหน้าของเครื่องมือหนึ่งตัว ----------
  const IDEAS = [[L4('เช็กว่าเว็บเปิดอยู่ไหม', 'Check that a site is up'), L4('รับที่อยู่เว็บ แล้วบอกว่าเปิดได้ไหม ตอบกลับในกี่มิลลิวินาที เว็บของฉันคือ ', 'Take a web address and tell me if it opens and how many milliseconds it takes. My site is ')],
    [L4('ดูเวอร์ชันล่าสุดบน npm', 'Latest version on npm'), L4('รับชื่อแพ็กเกจ npm แล้วบอกเวอร์ชันล่าสุด วันที่ออก และ license', 'Take an npm package name and tell me the latest version, its date and its license')],
    [L4('แปลงดอลลาร์เป็นบาท', 'Dollars to baht'), L4('รับจำนวนดอลลาร์ แล้วแปลงเป็นบาทตามเรตวันนี้ บวกค่าธรรมเนียมบัตร 2.5%', 'Take an amount in dollars and convert it to baht at today’s rate, plus a 2.5% card fee')],
    [L4('คิดค่าส่งของร้าน', 'Shipping cost'), L4('รับน้ำหนักกับจังหวัด แล้วคิดค่าส่งตามตารางของร้าน ตารางคือ ', 'Take the weight and the province and work out shipping from my price table. The table is ')]];
  const START = `export const tool = {
  name: 'parcel_price',
  title: 'ค่าส่งพัสดุ',
  about: 'คิดค่าส่งเป็นบาทจากน้ำหนักและปลายทาง',
  inputs: {
    kg: { type: 'number', about: 'น้ำหนัก (กก.)' },
    zone: { type: 'string', options: ['กรุงเทพ', 'ต่างจังหวัด'] },
  },
  tests: [{ in: { kg: 1, zone: 'กรุงเทพ' }, out: { baht: 35 } }],
};
export async function run({ kg, zone }) {
  if (kg <= 0) throw new Error('น้ำหนักต้องมากกว่า 0');
  return { baht: 35 + Math.ceil(kg - 1) * 15 + (zone === 'กรุงเทพ' ? 0 : 10) };
}
`;
  const ago = t => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
  const used = t => t.runs ? L4(`AI ใช้ไป ${num(t.runs)} ครั้ง ล่าสุด ${ago(t.last_run)}`, `Used ${num(t.runs)} time${t.runs > 1 ? 's' : ''}, last on ${ago(t.last_run)}`) : L4('AI ยังไม่เคยใช้', 'Not used by the AI yet');
  const state = t => t.status === 'new' ? L4('ยังไม่ได้เปิดใช้', 'Not turned on yet') : t.status === 'off' ? L4('ปิดอยู่', 'Off') : t.error ? `<span class="bad">${L4('ครั้งล่าสุดไม่สำเร็จ', 'The last run failed')}</span>` : t.last > t.ver ? L4('มีเวอร์ชันใหม่รออยู่', 'A new version is waiting') : used(t);
  const field = i => {
    const name = `<span data-notr>${esc(i.about || i.name)}</span>${i.optional ? ` <small>${L4('ไม่ใส่ก็ได้', 'optional')}</small>` : ''}`, v = i.now;
    if (i.type === 'boolean') return `<label class="tg"><input type="checkbox" name="${esc(i.name)}"${v ? ' checked' : ''}><span>${name}</span></label>`;
    if (i.options) return `<label>${name}<select name="${esc(i.name)}" data-notr>${i.optional ? '<option value=""></option>' : ''}${i.options.map(o => `<option${String(o) === String(v) ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    if (i.type === 'list') return `<label>${name}<textarea name="${esc(i.name)}" rows="3" placeholder="${L4('บรรทัดละหนึ่งค่า', 'One per line')}">${esc([].concat(v ?? []).join('\n'))}</textarea></label>`;
    return `<label>${name}<input name="${esc(i.name)}"${i.type === 'string' ? '' : ' inputmode="decimal"'} autocomplete="off" value="${esc(v ?? '')}"${i.optional ? '' : ' required'}></label>`;
  };
  const back = `<button type="button" class="linkish myt-back" data-y="list">${ic('right', 'sm')}${L4('เครื่องมือทั้งหมด', 'All tools')}</button>`;
  const editor = (code, id) => `<form class="myt-code" data-id="${id}"><textarea name="code" rows="18" maxlength="20000" spellcheck="false" autocapitalize="off" aria-label="${L4('โค้ดของเครื่องมือ', 'Code of the tool')}" data-notr>${esc(code)}</textarea><pre class="myt-no" role="alert" data-notr hidden></pre><div class="myt-b"><button class="btn blue sm">${L4('ลองแล้วบันทึก', 'Test and save')}</button><button type="button" class="btn out sm" data-y="${id ? 'noedit' : 'list'}">${L4('ไม่บันทึก', 'Cancel')}</button></div></form>`;

  async function mount(el, id = 0, ver = 0) {
    let D = null, t = null, open = {}; // open = ส่วนที่กำลังเปิดอยู่: edit, sure
    const $q = s => el.querySelector(s), put = (h, sel) => { if (!el.isConnected) return; el.innerHTML = h; $q(sel || '[data-first]')?.focus({ preventScroll: true }); };
    el.classList.add('myt-ui');
    const row = x => `<li class="myt-r" data-id="${x.id}"><button type="button" data-y="open"><b data-notr>${esc(x.title)}</b><small>${state(x)}</small></button><label class="tg"><input type="checkbox" role="switch" data-y="on"${x.status === 'on' ? ' checked' : ''} aria-label="${L4('เปิดใช้', 'Turn on')} ${esc(x.title)}"></label></li>`;
    async function list(focus) {
      id = 0; if (!D) { put(`<p class="myt-p">${L4('กำลังโหลด…', 'Loading…')}</p>`); D = await api('/tools'); }
      put(`${D.on ? `<form class="myt-ask"><label for="mytq">${L4('อยากให้ AI มีเครื่องมืออะไร', 'Which tool should the AI have?')}</label><textarea id="mytq" name="q" rows="3" maxlength="2000" required placeholder="${L4('เช่น รับชื่อแพ็กเกจ npm แล้วบอกเวอร์ชันล่าสุด', 'e.g. take an npm package name and tell me the latest version')}"></textarea>
        <div class="myt-idea">${IDEAS.map(([l], k) => `<button type="button" data-y="idea" data-n="${k}">${l}</button>`).join('')}</div>
        <div class="myt-b"><button class="btn blue sm">${L4('สร้างในแชต', 'Make it in a chat')}</button><button type="button" class="linkish" data-y="write">${L4('เขียนโค้ดเอง', 'Write the code myself')}</button></div></form>` : `<p class="myt-p">${L4('ตอนนี้ยังสร้างเครื่องมือไม่ได้ ลองใหม่ภายหลัง', 'Tools cannot be made right now. Try again later.')}</p>`}
        ${D.tools.length ? `<ul class="myt-l">${D.tools.map(row).join('')}</ul><p class="myt-p">${L4(`${D.tools.length} จาก ${D.max} ตัว ตัวที่เปิดไว้ใช้ได้ในแชต Code และ OpenDex`, `${D.tools.length} of ${D.max}. The ones turned on work in Chat, Code and OpenDex.`)}</p>`
          : `<p class="myt-p">${L4('AI จะเขียนโค้ด ลองกับตัวอย่าง แล้วส่งการ์ดให้คุณดูก่อนเปิดใช้ หลังจากนั้นมันเรียกใช้เองได้ในทุกแชต', 'The AI writes the code, tries it on examples and shows you a card before you turn it on. After that it can use the tool by itself in every chat.')}</p>`}`, focus);
    }
    async function one(n, v = 0, focus) {
      id = n; if (!t || t.id !== n || (v && t.shown !== v)) { put(`${back}<p class="myt-p">${L4('กำลังโหลด…', 'Loading…')}</p>`); t = await load(n, v || 0); got.delete(n + '|0'); }
      if (t.gone) { t = null; D = null; toast(L4('เครื่องมือนี้ถูกลบไปแล้ว', 'This tool was deleted')); return list(); }
      const live = t.status === 'on' && t.ver === t.shown, first = t.tested[0]?.in || {}, sample = t.inputs.map(i => field({ ...i, now: first[i.name] })).join('');
      put(`${back}<header class="myt-top"><div><h3 data-notr>${esc(t.title)}</h3><p data-notr>${esc(t.about)}</p></div><label class="tg"><input type="checkbox" role="switch" data-y="on" data-first${t.status === 'on' ? ' checked' : ''} aria-label="${L4('เปิดใช้', 'Turn on')} ${esc(t.title)}"></label></header>
        ${t.error && t.status === 'on' ? `<div class="myt-err"><p><b>${L4('ครั้งล่าสุดไม่สำเร็จ', 'The last run failed')}</b> <span data-notr>${esc(t.error)}</span></p><button type="button" class="btn out sm" data-y="fix">${L4('ให้ AI แก้', 'Let the AI fix it')}</button></div>` : ''}
        ${t.status === 'on' && !live ? `<div class="myt-err"><p>${L4(`กำลังดูเวอร์ชัน ${t.shown} ส่วนที่ AI ใช้อยู่คือเวอร์ชัน ${t.ver}`, `You are looking at version ${t.shown}. The AI uses version ${t.ver}.`)}</p><button type="button" class="btn blue sm" data-y="usever">${L4('ใช้เวอร์ชันนี้แทน', 'Use this one instead')}</button></div>` : ''}
        ${tries(t, 5)}<ul class="myt-f">${facts(t)}</ul>
        ${t.writes ? `<label class="tg myt-ask1"><input type="checkbox" role="switch" data-y="asks"${t.ask ? ' checked' : ''}><span><b>${L4('ถามก่อนใช้ทุกครั้ง', 'Ask me before every run')}</b><small class="muted">${L4('ปิดไว้ = AI ใช้ได้เลยในแชตและ Code ส่วน Dex ยังถามเสมอ', 'Off = the AI uses it right away in Chat and Code. A Dex always asks.')}</small></span></label>` : ''}
        ${t.keys.length ? `<form class="myt-s" data-part="keys"><h4>${L4('คีย์', 'Keys')}</h4>${keyForm(t)}<p class="myt-no" role="alert" hidden></p><div class="myt-b"><button class="btn out sm">${t.writes ? L4('บันทึกคีย์', 'Save the key') : L4('บันทึกแล้วลอง', 'Save and try')}</button></div></form>` : ''}
        <form class="myt-s" data-part="run"><h4>${L4('ลองใช้', 'Try it')}</h4><div class="myt-in">${sample}</div><div class="myt-b"><button class="btn out sm">${t.writes ? L4('ลองจริง', 'Run for real') : L4('ลอง', 'Run')}</button>${t.writes ? `<small>${L4('ครั้งนี้จะส่งข้อมูลจริง', 'This sends real data')}</small>` : ''}</div><div class="myt-out" aria-live="polite"></div></form>
        ${t.data?.length ? `<section class="myt-s"><h4>${L4('ข้อมูลที่เครื่องมือจดไว้', 'What the tool has saved')}</h4><ul class="myt-d">${t.data.map((d, k) => `<li><div data-notr><b>${esc(d.key)}</b><span>${esc(brief(d.value, 160))}</span></div><button type="button" class="mem-i" data-y="deldata" data-n="${k}" aria-label="${L4('ลบ', 'Delete')} ${esc(d.key)}">${ic('trash', 'sm')}</button></li>`).join('')}</ul><button type="button" class="linkish" data-y="cleardata">${L4('ล้างทั้งหมด', 'Clear all')}</button></section>` : ''}
        <section class="myt-s"><div class="myt-ch"><h4>${L4('โค้ด', 'Code')}</h4>${t.versions.length > 1 ? `<select data-y="ver" aria-label="${L4('เวอร์ชัน', 'Version')}">${t.versions.map(x => `<option value="${x.ver}"${x.ver === t.shown ? ' selected' : ''}>${L4('เวอร์ชัน', 'Version')} ${x.ver}${x.ver === t.ver && t.status !== 'new' ? L4(' ที่ใช้อยู่', ' in use') : ''} · ${ago(x.created_at)}</option>`).join('')}</select>` : ''}</div>
          ${open.edit ? editor(t.code, t.id) : `<pre class="myt-pre" tabindex="0" data-notr><code>${esc(t.code)}</code></pre><div class="myt-b"><button type="button" class="btn out sm" data-y="change">${L4('ให้ AI แก้', 'Let the AI change it')}</button><button type="button" class="btn out sm" data-y="edit">${L4('แก้เอง', 'Edit it myself')}</button></div>`}</section>
        <div class="myt-s">${open.sure ? `<div class="myt-err" role="alert"><p>${L4('ลบเครื่องมือนี้ พร้อมคีย์และข้อมูลที่จดไว้ เอากลับไม่ได้', 'Delete this tool with its keys and saved data? This cannot be undone.')}</p><button type="button" class="btn out sm" data-y="keep">${L4('ไม่ลบ', 'Keep it')}</button><button type="button" class="btn sm myt-red" data-y="del">${L4('ลบ', 'Delete')}</button></div>` : `<button type="button" class="linkish myt-del" data-y="sure">${L4('ลบเครื่องมือนี้', 'Delete this tool')}</button>`}</div>`, focus);
    }
    const again = async (focus, v = t.shown) => { t = null; D = null; await one(id, v, focus); await refresh(id); }; // หลังเปลี่ยนอะไร: โหลดใหม่ทั้งหน้านี้และการ์ดในแชต
    const run = async (b, fn) => { b.disabled = true; try { await fn(); } catch (x) { toast(x.message, 'bad'); } if (b.isConnected) b.disabled = false; };
    const flip = async (x, on) => { // สวิตช์เปิดปิด: ตัวที่ยังไม่เคยเปิดใช้เวอร์ชันล่าสุด
      if (!on) return api(url(x.id), { method: 'PATCH', body: { on: false } });
      return x.ver ? api(url(x.id), { method: 'PATCH', body: { on: true } }) : post(x.id, 'use', { ver: x.last });
    };
    const DO = {
      list: () => list(), write: () => put(`${back}<p class="myt-p">${L4('โมดูล JavaScript หนึ่งไฟล์ ไม่มี import ระบบจะรันตัวอย่างใน tests ก่อนบันทึก', 'One JavaScript module without imports. The examples in tests run before it is saved.')}</p>${editor(START, 0)}`, 'textarea'),
      idea: b => { const q = $q('#mytq'); q.value = IDEAS[+b.dataset.n][1]; q.focus(); q.setSelectionRange(q.value.length, q.value.length); },
      open: b => one(+b.closest('[data-id]').dataset.id),
      usever: () => use(t, el, (m, e = '') => { toast(m + e, 'bad'); return el; }).then(ok => ok && again()),
      fix: () => toChat(L4(`แก้เครื่องมือ #${t.id} ${t.title} ให้หน่อย ครั้งล่าสุดขึ้นว่า: ${t.error}`, `Please fix tool #${t.id} ${t.title}. The last run said: ${t.error}`)),
      change: () => toChat(L4(`แก้เครื่องมือ #${t.id} ${t.title}: `, `Change tool #${t.id} ${t.title}: `)),
      edit: () => { open.edit = true; return one(id, t.shown, '.myt-code textarea'); }, noedit: () => { open.edit = false; return one(id, t.shown, '[data-y=edit]'); },
      sure: () => { open.sure = true; return one(id, t.shown, '[data-y=keep]'); }, keep: () => { open.sure = false; return one(id, t.shown, '[data-y=sure]'); },
      del: async () => { await api(url(t.id), { method: 'DELETE' }); const n = t.id; t = D = null; open = {}; await refresh(n); toast(L4('ลบแล้ว', 'Deleted'), 'ok'); await list(); },
      deldata: async b => { await post(t.id, 'data', { key: t.data[+b.dataset.n].key }, 'DELETE'); await again('.myt-d button'); }, cleardata: async () => { await post(t.id, 'data', {}, 'DELETE'); await again(); },
    };
    el.addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (b && DO[b.dataset.y]) run(b, () => DO[b.dataset.y](b)); });
    el.addEventListener('change', e => {
      const b = e.target.closest('[data-y]'); if (!b) return; const y = b.dataset.y, li = b.closest('[data-id]');
      if (y === 'ver') return run(b, () => { open = {}; return one(id, +b.value, '[data-y=ver]'); });
      if (y === 'asks') return run(b, async () => { t = { ...t, ...await api(url(t.id), { method: 'PATCH', body: { ask: b.checked } }), shown: t.shown }; await again('[data-y=asks]'); });
      if (y === 'on') return run(b, async () => {
        const x = id ? t : D.tools.find(v => v.id === +li.dataset.id);
        try { await flip(x, b.checked); } catch (er) { b.checked = !b.checked; if (er.status === 409 && !id) { await one(x.id, x.last); $q('.myt-k input')?.focus(); } throw er; } // ยังไม่ได้ใส่คีย์: พาไปช่องคีย์
        if (id) return again(); D = null; await list(`[data-id="${x.id}"] input`); await refresh(x.id);
      });
    });
    el.addEventListener('submit', e => {
      e.preventDefault(); e.stopPropagation(); const f = e.target, b = f.querySelector('.btn'), no = f.querySelector('.myt-no');
      if (f.matches('.myt-ask')) return void toChat(L4('ทำเครื่องมือให้ AI ใช้: ', 'Make a tool for you to use: ') + f.q.value.trim(), true);
      if (f.matches('.myt-code')) return void run(b, async () => {
        no.hidden = true; let r;
        try { const n = +f.dataset.id; r = await api(n ? url(n) : '/tools', { method: n ? 'PUT' : 'POST', body: { code: f.code.value } }); } catch (x) { no.textContent = x.message; no.hidden = false; return no.scrollIntoView({ block: 'nearest' }); }
        open = {}; t = D = null; toast(L4('บันทึกแล้ว', 'Saved'), 'ok'); await one(r.id, r.shown); await refresh(r.id);
      });
      if (f.dataset.part === 'keys') return void run(b, async () => { if (!Object.keys(keysIn(f)).length) return f.querySelector('input').focus(); const bad = await saveKeys(t, f), v = t.shown; await again('[data-part=keys] input', v); if (bad) { const p = $q('[data-part=keys] .myt-no'); p.innerHTML = noteHTML(FAILED, bad); p.hidden = false; } else toast(t.tested.some(x => x.state === 'ok') ? L4('บันทึกแล้ว ลองกับคีย์นี้ผ่าน', 'Saved. It works with this key.') : L4('บันทึกคีย์แล้ว', 'Key saved'), 'ok'); });
      if (f.dataset.part === 'run') return void run(b, async () => {
        const input = {}; for (const i of t.inputs) { const x = f.elements[i.name]; input[i.name] = i.type === 'boolean' ? x.checked : x.value; if (input[i.name] === '') delete input[i.name]; }
        const out = $q('.myt-out'); out.innerHTML = `<p class="myt-p">${L4('กำลังลอง…', 'Running…')}</p>`; let r; try { r = await post(t.id, 'run', { ver: t.shown, input }); } catch (x) { out.innerHTML = ''; throw x; }
        out.innerHTML = `<pre class="${r.ok ? '' : 'myt-no'}" data-notr>${esc(r.ok ? r.text : r.error)}</pre><small>${r.ms < 1000 ? `${Math.max(1, Math.round(r.ms))} ms` : L4(`${(r.ms / 1000).toFixed(1)} วินาที`, `${(r.ms / 1000).toFixed(1)} s`)}${r.reqs ? ' · ' + L4(`ออกเน็ต ${r.reqs} ครั้ง`, `${r.reqs} web request${r.reqs > 1 ? 's' : ''}`) : ''}</small>${r.logs?.length ? `<details><summary>console</summary><pre data-notr>${esc(r.logs.join('\n'))}</pre></details>` : ''}`;
      });
    });
    try { await (id ? one(id, ver) : list()); } catch (x) { put(`<p class="bad">${esc(x.message)}</p>`); }
  }
  return { cardHTML, paint, mount };
})();
