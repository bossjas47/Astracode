// มือของ AI บนจอ Windows: รับรายการคำสั่ง (คลิก พิมพ์ กดปุ่ม เลื่อน เปิดโปรแกรม) ทำทีละข้อ รอจนจอนิ่งจริง แล้วคืนภาพหน้าจอล่าสุด
// กติกาที่บังคับในโค้ด: หยุดทันทีเมื่อผู้ใช้กดหยุด · ไม่แย่งเมาส์ตอนผู้ใช้กำลังใช้ · ก่อนส่ง ลบ จ่าย รหัสผ่าน ต้องได้รับอนุญาต (guard.js)
// เครื่องมีเมาส์จริงตัวเดียว: ทีม AI หลายตัวผลัดกันทำทีละชุด
const { riskOf, canAllowAll } = require('./guard');
const { parseUia } = require('./eyes');
const MAX_W = 1280, MAX_ACTS = 10;
const VK = { ctrl: 17, control: 17, cmd: 17, shift: 16, alt: 18, option: 18, win: 91, meta: 91, super: 91, enter: 13, return: 13, tab: 9, esc: 27, escape: 27, backspace: 8, delete: 46, del: 46, insert: 45, ins: 45, up: 38, down: 40, left: 37, right: 39, arrowup: 38, arrowdown: 40, arrowleft: 37, arrowright: 39, home: 36, end: 35, pageup: 33, pgup: 33, pagedown: 34, pgdn: 34, pgdown: 34, space: 32, capslock: 20, printscreen: 44, prtsc: 44, menu: 93, apps: 93, plus: 187, minus: 189, ';': 186, '=': 187, ',': 188, '-': 189, '.': 190, '/': 191, '`': 192, '[': 219, '\\': 220, ']': 221, "'": 222 };
const MODS = new Set([17, 16, 18, 91]);
// 'ctrl+shift+s' → รหัสปุ่มของ Windows ตามลำดับที่ต้องกด · 'ctrl++' = ctrl กับเครื่องหมายบวก
function keyCodes(combo) {
  const raw = String(combo ?? '').toLowerCase().trim(); if (!raw) throw new Error('ต้องบอกปุ่มที่จะกด');
  const parts = raw === '+' ? ['plus'] : raw.replace(/\+\s*\+$/, '+plus').split('+').map(x => x.trim());
  const codes = parts.map(k => { const f = /^f(\d{1,2})$/.exec(k); if (f && +f[1] >= 1 && +f[1] <= 24) return 111 + +f[1]; if (/^[a-z0-9]$/.test(k)) return k.toUpperCase().charCodeAt(0); if (Object.hasOwn(VK, k)) return VK[k]; throw new Error('ไม่รู้จักปุ่ม ' + combo); });
  const mods = codes.filter(c => MODS.has(c)), keys = codes.filter(c => !MODS.has(c)); if (keys.length > 1) throw new Error('กดได้ทีละชุด เช่น ctrl+s: ' + combo);
  return [...new Set(mods), ...keys];
}
// ปุ่มของแอป Kyber เอง: AI กดไม่ได้ (เปิดแถบสั่งงาน / หยุดฉุกเฉิน / ล็อกเครื่อง)
const RESERVED = [[17, 18, 32], [17, 18, 27], [18, 32]].map(a => a.sort().join());
const reserved = codes => RESERVED.includes([...codes].sort().join());
// OPEN: สคริปต์ โปรแกรมระบบ และไฟล์บนเครื่องอื่น เปิดไม่ได้
const badOpen = t => !/^https?:\/\//i.test(t) && (/^[\\/]{2}|\.(bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|scr|pif|msi|msp|com|hta|reg|lnk|url|cpl|jar)$/i.test(t) || /^(cmd|powershell|powershell_ise|pwsh|wscript|cscript|mshta|regedit|regedt32|rundll32|regsvr32|msiexec|wt|bash|wsl|schtasks|diskpart|format|shutdown)(\.exe)?$/i.test(t.split(/[\\/]/).pop() || '') || /^(?:javascript|vbscript|data|search-ms|ms-msdt|ms-officecmd|shell|file):/i.test(t));
// OPEN ด้วยชื่อในเมนู Start ("Google Chrome", "Microsoft Word", "เครื่องคิดเลข"): ตรงคำ → ขึ้นต้น → มีคำนั้น → ชื่อที่ขอยาวกว่าชื่อจริง · หน้าต่างคำสั่งและตัวแก้รีจิสทรีเปิดไม่ได้เหมือนกัน
const badApp = a => badOpen(String(a.id).split(/[\\/]/).pop()) || /powershell|terminal|command prompt|พร้อ?มท?์?คำสั่ง|รับคำสั่ง|registry|รีจิสทรี|regedit|\bprompt\b|\bbash\b|git cmd|\bwsl\b|ubuntu|debian|^run$|^เรียกใช้$/i.test(a.name + ' ' + a.id);
function pickApp(apps, target, exact = false) {
  const q = plain(target).replace(/\.exe$/, ''), best = f => apps.filter(a => f(plain(a.name))).sort((a, b) => a.name.length - b.name.length)[0]; if (!q) return null;
  return best(n => n === q) || (exact ? null : best(n => n.startsWith(q)) || best(n => n.includes(q)) || apps.filter(a => plain(a.name).length > 3 && q.includes(plain(a.name))).sort((a, b) => b.name.length - a.name.length)[0] || null);
}
const isPath = t => /[\\/:]|\.[a-z0-9]{2,5}$/i.test(t);
const MAP = { screenshot: 'SCREEN', click: 'CLICK', double_click: 'DOUBLE', right_click: 'RIGHT', move: 'MOVE', drag: 'DRAG', type: 'TYPE', key: 'KEY', scroll: 'SCROLL', wait: 'WAIT', open: 'OPEN' };
// คำสั่งจากเครื่องมือของ AI ({action:'click',…}) หรือจากหน้าแชต (['CLICK', x, y]) → รูปเดียวกัน
function readAct(x) {
  if (Array.isArray(x)) {
    const [k, ...r] = x, a = { k: String(k) };
    if (a.k === 'TYPE') a.text = r.join(' '); else if (a.k === 'KEY') a.keys = r.join(''); else if (a.k === 'WAIT') a.ms = r[0]; else if (a.k === 'OPEN') a.target = r.join(' '); else { [a.x, a.y] = r; if (a.k === 'DRAG') [, , a.x2, a.y2] = r; if (a.k === 'SCROLL') a.amount = r[2]; }
    return a;
  }
  return { k: MAP[x?.action] || '?' + String(x?.action ?? ''), x: x?.x, y: x?.y, x2: x?.x2, y2: x?.y2, text: x?.text, keys: x?.keys, amount: x?.amount, ms: x?.ms, target: x?.target, name: typeof x?.name === 'string' ? x.name.trim().slice(0, 120) : '', important: x?.important };
}
const POINTER = new Set(['CLICK', 'DOUBLE', 'RIGHT', 'MOVE', 'SCROLL', 'DRAG']), CLICKS = new Set(['CLICK', 'DOUBLE', 'RIGHT']);
const num = v => v !== null && v !== '' && v !== undefined && isFinite(v);
const plain = s => String(s || '').toLowerCase().replace(/&/g, '').replace(/\s+/g, ' ').replace(/[.…:*\s]+$/, '').trim();
// หาปุ่มจากชื่อ: ตรงทั้งคำก่อน แล้วค่อยขึ้นต้นด้วย แล้วค่อยมีคำนั้น · ซ้ำหลายอันในระดับเดียวกัน = ไม่เดา
function findNamed(items, name) {
  const q = plain(name); if (!q) return { err: 'ไม่ได้บอกชื่อปุ่ม' };
  for (const test of [n => n === q, n => n.startsWith(q), n => n.includes(q)]) {
    const hit = items.filter(i => i.name && test(plain(i.name))); if (!hit.length) continue;
    const spots = hit.filter((h, i) => hit.findIndex(o => Math.abs(o.x - h.x) < 12 && Math.abs(o.y - h.y) < 12) === i);
    if (spots.length === 1) return { item: spots[0] };
    const solid = spots.filter(s => ['Button', 'MenuItem', 'SplitButton', 'TabItem', 'CheckBox', 'RadioButton', 'Edit', 'ComboBox'].includes(s.type)); if (solid.length === 1) return { item: solid[0] };
    return { err: `มี "${name}" ${spots.length} จุด (${spots.slice(0, 5).map(s => `${s.type} ${s.x},${s.y}`).join(' · ')}) เลือกด้วยพิกัด x y` };
  }
  return { err: `ไม่เจอ "${name}" ในหน้าต่างหน้าสุด` };
}
const label = (a, el) => { const n = String(a.name || el?.name || '').slice(0, 60); return { CLICK: ['click', n], DOUBLE: ['double', n], RIGHT: ['right', n], MOVE: ['move', n], SCROLL: ['scroll', ''], DRAG: ['drag', ''], TYPE: ['type', String(a.text || '').replace(/\s+/g, ' ').slice(0, 60)], KEY: ['key', String(a.keys || '').slice(0, 30)], OPEN: ['open', String(a.target || '').slice(0, 60)], WAIT: ['wait', ''], SCREEN: ['look', ''] }[a.k] || ['look', '']; };

// host = screenhost.makeHost · stopped() · confirm({kind, what, all}) → 'yes' | 'all' | 'no' · app.away()/back() ย่อ/คืนหน้าต่างแอป
// bar.through(on) = แถบสั่งงานปล่อยคลิกทะลุ (AI กดปุ่มอนุญาตของตัวเองไม่ได้) · bar.dodge(จุด) = แถบหลบถ้าบังจุดที่จะกด · bar.letGo() = คืนโฟกัสให้โปรแกรมเดิม · tell([ทำอะไร, กับอะไร]) = ขึ้นสถานะ
function makeHands({ host, overlay = null, stopped = () => false, confirm = async () => 'no', app = {}, bar = {}, tell = () => {}, capture = null, dip = () => 0, now = Date.now, wait = ms => new Promise(r => setTimeout(r, ms)) }) {
  let apps = null, seen = '', chain = Promise.resolve(), started = false, held = false, size = null, sig = null;
  const halted = () => stopped() || !!sig?.aborted; // หยุดทั้งแอป (Ctrl+Alt+Esc) หรือหยุดงานนี้
  const scale = () => { const w = Math.min(MAX_W, size.W), h = Math.round(size.H * w / size.W), d = dip() || size.W; return { w, h, sx: size.W / w, sy: size.H / h, dx: d / w }; };
  const look = async () => {
    const s = await host.shot(MAX_W, 70); size = { W: s.W, H: s.H };
    if (s.bright <= 1 && capture) { const c = await capture().catch(() => null); if (c) return { ...s, image: c }; } // จอดำสนิท (เกมเต็มจอ/วิดีโอที่กันจับภาพ): ใช้ทางจับภาพอีกแบบ
    return s;
  };
  const allApps = async () => (apps && now() - apps.at < 10 * 60e3 ? apps : apps = { at: now(), list: await host.apps().catch(() => []) }).list;
  const front = async () => { const w = await host.fg().catch(() => null); return w ? w.id + '|' + w.title : ''; };
  // เปิดโปรแกรมหรือกดปุ่มมาแล้วพิมพ์ต่อทันที: หน้าต่างใหม่อาจยังโหลดอยู่ ตัวอักษรชุดแรกจะหาย → รอจนจอนิ่งและมีช่องพิมพ์รับโฟกัส
  // หน้าต่างย่อยที่ไม่มีช่องพิมพ์ (เช่น "Tip of the Day" ของ LibreOffice) เด้งมาบัง: ตัวอักษรจะหายไปในนั้น · เคล็ดลับ = ปิดให้ · อย่างอื่น = หยุดให้ AI ดูก่อน 1 ครั้งต่อหน้าต่าง
  let refused = '';
  const blocked = async field => {
    for (let i = 0; i < 2; i++) {
      const f = await host.fg().catch(() => null); if (!f?.dialog || f.id === refused || await field()) return '';
      if (i || !/^(tip of the day|เคล็ดลับประจำวัน)/i.test(f.title)) { refused = f.id; return f.title || 'ไม่มีชื่อ'; }
      await host.call('keys', '27'); await host.settle(200, 1500);
    }
    return '';
  };
  const readyToType = async () => {
    const field = async () => /^(Edit|Document|ComboBox|DataItem|Custom|Spinner)$/.test((await host.focus().catch(() => null))?.type || ''), fresh = await front() !== seen; if (!fresh && await field()) return '';
    if (fresh) await host.settle(300, 3000); for (const t0 = now(), max = fresh ? 1800 : 1200; now() - t0 < max && !halted() && !await field();) await wait(150); const b = await blocked(field); seen = await front(); return b;
  };
  const list = async s => parseUia(await host.elements(), s);
  // ผู้ใช้กำลังขยับเมาส์/พิมพ์เอง: รอจนหยุดราว 1 วินาที · หน้าจอเปลี่ยนจากที่ AI เห็น = ต้องดูใหม่ก่อน
  const yieldUser = async () => {
    let u = await host.user(), waited = false;
    for (const t0 = now(); u.quiet >= 0 && u.quiet < 1100 && now() - t0 < 60e3;) { if (halted()) return 'stop'; if (!waited) { waited = true; tell(['paused', '']); } await wait(250); u = await host.user(); }
    if (u.quiet < 0) return '';
    await host.call('begin'); return u.diff > 900 ? 'changed' : ''; // ~1.5% ของจอ
  };
  async function risky(a, x, y, el, o, spots) {
    const need = CLICKS.has(a.k) || a.k === 'DRAG' || a.k === 'TYPE' || a.k === 'KEY'; if (!need) return null;
    let focus = null;
    if (a.k === 'TYPE' || a.k === 'KEY') focus = await host.focus().catch(() => null);
    const arg = a.k === 'TYPE' ? [a.text] : a.k === 'KEY' ? [a.keys] : [x, y], q = riskOf([a.k, ...arg], { el, focus, said: a.important });
    if (!q || o.allowed?.has(q.kind)) return null;
    tell(['ask', q.what]);
    const at = CLICKS.has(a.k) ? el : focus, ans = await confirm({ ...q, all: canAllowAll(q.kind), text: a.k === 'TYPE' && q.kind !== 'login' ? String(a.text).slice(0, 400) : '' }, o);
    if (halted()) return 'stop';
    if (ans !== 'yes' && ans !== 'all') return 'no';
    if (ans === 'all' && canAllowAll(q.kind)) o.allowed?.add(q.kind);
    await bar.letGo?.(); if (spots) bar.dodge?.(spots);
    // ระหว่างรอคำตอบจออาจเปลี่ยน: ของที่จะกดต้องยังเป็นชิ้นเดิม ไม่งั้นที่ผู้ใช้อนุญาตไม่ใช่สิ่งที่จะเกิดขึ้น
    const same = CLICKS.has(a.k) ? await host.at(x, y).catch(() => null) : a.k === 'DRAG' ? at : await host.focus().catch(() => null);
    if (at && same && (at.name !== same.name || at.app !== same.app)) return 'moved';
    if (at && !same) return 'moved';
    await host.call('begin'); return null;
  }
  const one = async (...v) => { try { return await step(...v); } finally { bar.dodge?.(null); } };
  async function step(a, o, log, last) {
    const s = scale(), px = (x, y) => [Math.min(size.W - 1, Math.max(0, Math.round(x * s.sx))), Math.min(size.H - 1, Math.max(0, Math.round(y * s.sy)))];
    if (a.k[0] === '?') { log.push('ไม่รู้จักคำสั่ง ' + a.k.slice(1)); return; }
    if (a.k === 'SCREEN') return;
    if (a.k === 'WAIT') { tell(['wait', '']); for (let left = Math.min(10e3, Math.max(0, +a.ms || 1000)); left > 0 && !halted(); left -= 200) await wait(Math.min(200, left)); log.push(`WAIT ${+a.ms || 1000} ✓`); return; }
    let x, y, el = null, spots = null;
    if (POINTER.has(a.k)) {
      if (a.name && !(num(a.x) && num(a.y))) { // กดตามชื่อปุ่ม: เมนูที่เพิ่งเปิดอาจยังไม่ขึ้น รอได้ถึง 2.5 วินาที
        let f; for (const t0 = now(); ;) { f = findNamed((await list(s).catch(() => ({ items: [] }))).items, a.name); if (f.item || /จุด/.test(f.err) || now() - t0 > 2500 || halted()) break; await wait(200); }
        if (!f.item) { log.push(`${a.k} "${a.name}": ${f.err}`); return 'break'; }
        a.x = f.item.x; a.y = f.item.y;
      }
      if (!(num(a.x) && num(a.y))) { log.push(`${a.k}: ต้องมีพิกัด x y`); return; }
      if (a.k === 'DRAG' && !(num(a.x2) && num(a.y2))) { log.push('DRAG: ต้องมีพิกัดปลายทาง x2 y2'); return; }
      [x, y] = px(+a.x, +a.y); spots = [[+a.x * s.dx, +a.y * s.dx], ...(a.k === 'DRAG' ? [[+a.x2 * s.dx, +a.y2 * s.dx]] : [])]; bar.dodge?.(spots);
      if (CLICKS.has(a.k)) el = await host.at(x, y).catch(() => null); else if (a.k === 'DRAG') el = await host.at(...px(+a.x2, +a.y2)).catch(() => null);
    }
    let codes = null; if (a.k === 'KEY') { try { codes = keyCodes(a.keys); } catch (e) { log.push('KEY: ' + e.message); return; } if (reserved(codes)) { log.push(`KEY ${a.keys}: ปุ่มนี้เป็นของแอป Kyber กดไม่ได้`); return; } }
    if (a.k === 'TYPE' || a.k === 'KEY') await bar.letGo?.(); // ผู้ใช้กำลังพิมพ์ในแถบสั่งงาน: คืนโฟกัสก่อน ไม่งั้นตัวอักษรของ AI ไปลงแถบ
    if (a.k === 'TYPE') { const b = await readyToType(); if (b) { log.push(`TYPE: ยังไม่ได้พิมพ์ หน้าต่าง "${b.slice(0, 80)}" เด้งมาบังและไม่มีช่องให้พิมพ์ จัดการหน้าต่างนี้ก่อน`); return 'break'; } }
    const r = await risky(a, x, y, el, o, spots);
    if (r === 'stop') return r;
    if (r === 'no') { log.push(`${a.k}: ผู้ใช้ไม่อนุญาต ("${el?.name || a.keys || a.text || ''}") ห้ามหาทางอื่นทำแทน ให้ถามผู้ใช้หรือจบงานแค่นี้`); return 'break'; }
    if (r === 'moved') { log.push(`${a.k}: หน้าจอเปลี่ยนไประหว่างรอผู้ใช้อนุญาต ดูภาพใหม่ก่อน`); return 'break'; }
    tell(label(a, el)); await host.call('base');
    if (POINTER.has(a.k)) {
      overlay?.point(o.agent, +a.x * s.dx, +a.y * s.dx, a.k !== 'MOVE')?.catch?.(() => {}); // โชว์บนจอจริงว่า agent ตัวไหนกำลังกดตรงไหน (ไม่รอ)
      bar.through?.(true);
      try {
        if (CLICKS.has(a.k)) await host.call('click', x, y, a.k === 'RIGHT' ? 'r' : 'l', a.k === 'DOUBLE' ? 2 : 1);
        else if (a.k === 'MOVE') await host.call('move', x, y);
        else if (a.k === 'SCROLL') await host.call('wheel', x, y, Math.max(-30, Math.min(30, Math.round(+a.amount || 3))));
        else { const [u, v] = px(+a.x2, +a.y2); await host.call('drag', x, y, u, v); overlay?.point(o.agent, +a.x2 * s.dx, +a.y2 * s.dx)?.catch?.(() => {}); }
      } catch (e) { bar.through?.(false); throw e; }
      const back = wait(250).then(() => bar.through?.(false)); // โปรแกรมที่ช้ารับคลิกทีหลัง ถ้าแถบกลับมาก่อน คลิกจะหาย
      log.push(`${a.k}${a.name ? ` "${a.name}"` : ''} ${a.x} ${a.y}${a.k === 'DRAG' ? ` → ${a.x2} ${a.y2}` : ''}${CLICKS.has(a.k) && el?.name && !a.name ? ` (${el.type} "${el.name.slice(0, 60)}")` : ''} ✓`);
      await host.settle(a.k === 'MOVE' ? 60 : last ? 450 : 160, a.k === 'MOVE' ? 400 : last ? 2600 : 1500); await back;
    } else if (a.k === 'TYPE') {
      const t = String(a.text ?? '').slice(0, 20000); let i = 0; for (; i < t.length && !halted(); i += 400) await host.text(t.slice(i, i + 400)); if (halted()) return 'stop'; log.push(`TYPE ${t.length} ตัวอักษร ✓`); await host.settle(last ? 200 : 60, last ? 1500 : 500);
    } else if (a.k === 'KEY') { await host.call('keys', codes.join(',')); log.push(`KEY ${a.keys} ✓`); await host.settle(last ? 320 : 120, last ? 2600 : 1200); }
    else if (a.k === 'OPEN') {
      const t = String(a.target || '').trim(); if (!t) { log.push('OPEN: ต้องบอกโปรแกรม/ไฟล์/ลิงก์'); return; }
      if (badOpen(t)) { log.push('OPEN: ไม่อนุญาตให้เปิดสคริปต์หรือโปรแกรมระบบนี้'); return; }
      const direct = isPath(t), all = direct ? [] : await allApps(); let hit = pickApp(all, t, true), sent = false; const was = (await host.fg()).id;
      if (!hit) { try { await host.open(t); sent = true; } catch (e) { if (direct) { log.push(`OPEN ${t}: เปิดไม่ได้ (${e.message.slice(0, 120)})`); return 'break'; } hit = pickApp(all, t); } }
      if (!sent && !hit) { log.push(`OPEN: ไม่เจอโปรแกรม "${t}" ในเครื่องนี้ · ที่มี เช่น ${all.filter(a => !badApp(a)).slice(0, 40).map(a => a.name).join(', ')}`); return 'break'; }
      if (!sent) { if (badApp(hit)) { log.push('OPEN: ไม่อนุญาตให้เปิดสคริปต์หรือโปรแกรมระบบนี้'); return 'break'; } await host.open('shell:AppsFolder\\' + hit.id); }
      for (const t0 = now(); now() - t0 < 6000 && !halted() && (await host.fg()).id === was;) await wait(120); // รอหน้าต่างใหม่ขึ้นมาหน้าสุด
      log.push(`OPEN ${hit?.name || t} ✓`); await host.settle(700, 5000);
    } else log.push('ไม่รู้จักคำสั่ง ' + a.k);
  }
  async function batch(acts, o) {
    sig = o.signal || null; if (halted()) throw new Error('ยังไม่ได้อนุญาตให้ AI ควบคุมคอมพิวเตอร์ (หรือถูกหยุดแล้ว)');
    const t0 = now(), log = []; size = await host.size();
    const before = await host.fg().catch(() => null);
    if (await app.away?.()) { if (before?.id) await host.front?.(before.id).catch?.(() => {}); await host.settle(250, 1000); } // ย่อหน้าต่าง Kyber แล้ว Windows ดันโปรแกรมอื่นขึ้นมา: คืนโปรแกรมที่ผู้ใช้ใช้อยู่
    if (!started || !held) { await host.call('begin'); started = true; } held = !!o.hold;
    try {
      const todo = [].concat(acts || []).map(readAct).slice(0, MAX_ACTS);
      for (const [i, a] of todo.entries()) {
        if (halted()) { log.push('หยุดแล้ว (ผู้ใช้กดหยุด)'); break; }
        if (a.k !== 'SCREEN' && a.k !== 'WAIT') { const u = await yieldUser(); if (u === 'stop') { log.push('หยุดแล้ว (ผู้ใช้กดหยุด)'); break; } if (u === 'changed') { log.push('ผู้ใช้เพิ่งใช้เครื่องเอง หน้าจอเปลี่ยนไปแล้ว: ยังไม่ได้ทำคำสั่งที่เหลือ ดูภาพใหม่ก่อน'); break; } }
        const r = await one(a, o, log, i === todo.length - 1);
        if (r === 'stop') { log.push('หยุดแล้ว (ผู้ใช้กดหยุด)'); break; } if (r === 'break') break;
      }
    } catch (x) { log.push('Error: ' + x.message); }
    try {
      tell(['look', '']); const s = await look(), uia = o.uia ? await list(scale()).catch(x => ({ window: '', items: [], err: x.message })) : null; // รายชื่อปุ่มก่อนเปิดหน้าต่างแอปคืน ให้หน้าต่างเป้าหมายยังอยู่หน้าสุด
      seen = await front(); return { image: s.image, w: s.w, h: s.h, log, uia, front: seen.slice(seen.indexOf('|') + 1), ms: now() - t0 };
    } finally { if (!o.hold) await app.back?.(true); }
  }
  return {
    // o: { agent, uia, signal, hold (หน้าต่างแอปหลบไว้จนจบงาน), allowed (Set ของเรื่องที่อนุญาตทั้งงาน) }
    run(acts, o = {}) { const p = chain.then(() => batch(acts, o)); chain = p.catch(() => {}); return p; },
    warm: () => allApps().catch(() => {}), // อ่านรายชื่อโปรแกรมไว้ก่อนตอนเปิดแถบ
    async done(back = true) { held = started = false; overlay?.close?.(); await app.back?.(back); },
  };
}
module.exports = { makeHands, keyCodes, readAct, findNamed, badOpen, badApp, pickApp, reserved };
