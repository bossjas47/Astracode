/* global L4, esc */
// บัญชี AI ของลูกค้าเองใน OpenDex (Claude Code, Codex …) · ไฟล์นี้คิดเลขและเขียน HTML อย่างเดียว ไม่เรียกเครือข่ายและไม่แตะหน้าเว็บ (dex.js เป็นคนวาดและรับคลิก) จึงเทสต์ตรงได้
// บัญชีหนึ่งใบ: { id, prog, name, by, label, st: in|out|missing|unknown, busy, lim: [{ k, name?, used, reset }], at, tells, rest, one } · มาจากแอปคอม (astraDesktop.accts) และ GET /api/dex/accounts
// ชื่อโปรแกรมและชื่อค่ายเป็นตัวหนังสือธรรมดา ไม่ใช้โลโก้ของเขา และไม่เขียนให้เข้าใจว่าเขารับรองเรา
const DXA = (() => {
  const MIN = 6e4, KS = ['5h', 'day', 'week', 'month', 'other'];

  // ---------- เวลา: ข้อความใน <time> เติมและเปลี่ยนเองโดย tick() หน้าจึงไม่ต้องวาดใหม่ทุกนาที ----------
  const two = n => String(n).padStart(2, '0'), hm = t => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
  /** อีกนานเท่าไร: "6 d 15 h" "1 h 58 m" "3 min" · ปัดขึ้นเป็นนาที ไม่มีคำว่าศูนย์ */
  function span(ms) {
    const m = Math.max(1, Math.ceil(ms / MIN)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24, r = m % 60;
    if (d) return L4(`${d} วัน${h ? ` ${h} ชม.` : ''}`, `${d} d${h ? ` ${h} h` : ''}`);
    if (h) return L4(`${h} ชม.${r ? ` ${r} นาที` : ''}`, `${h} h${r ? ` ${r} m` : ''}`);
    return L4(`${r} นาที`, `${r} min`);
  }
  /** เวลาจริงบนนาฬิกา: วันนี้ "14:35" · ในหกวัน "Tue 07:07" · ไกลกว่านั้น "12 Jan 07:07" */
  function clock(t, now) {
    const a = new Date(t), days = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5); if (!days) return hm(t);
    if (days > 0 && days < 7) return L4('อา. จ. อ. พ. พฤ. ศ. ส.', 'Sun Mon Tue Wed Thu Fri Sat').split(' ')[a.getDay()] + ' ' + hm(t);
    return `${a.getDate()} ${L4('ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.', 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec').split(' ')[a.getMonth()]} ${hm(t)}`;
  }
  function ago(t, now) {
    const m = Math.floor(Math.max(0, now - t) / MIN), h = Math.floor(m / 60), d = Math.floor(h / 24);
    return m < 1 ? L4('เมื่อสักครู่', 'just now') : h < 1 ? L4(`${m} นาทีที่แล้ว`, `${m} min ago`) : d < 1 ? L4(`${h} ชม. ที่แล้ว`, `${h} h ago`) : L4(`${d} วันที่แล้ว`, `${d} d ago`);
  }
  const SAY = { in: (t, now) => span(t - now), at: clock, ago };
  const time = (t, k) => `<time datetime="${new Date(t).toISOString()}" data-aa="${k}" data-t="${t}"></time>`;
  /** เติมเวลาทุกจุดในกรอบ · คืน true เมื่อมีเวลาที่รอเพิ่งผ่านไป (ต้องวาดใหม่) */
  function tick(root, now) {
    let over = false;
    for (const e of root?.querySelectorAll('[data-aa]') || []) { const t = +e.dataset.t, k = e.dataset.aa, s = SAY[k](t, now); if (k === 'in' && t <= now) over = true; if (e.textContent !== s) e.textContent = s; }
    return over;
  }

  // ---------- ลิมิต ----------
  /** เหลือกี่ % (เลขเต็ม): ยังเหลือนิดเดียวไม่บอกว่าหมด ใช้ไปนิดเดียวไม่บอกว่าเต็ม */
  const leftOf = used => { const u = Math.max(0, Math.min(100, +used || 0)), l = Math.round(100 - u); return u < 100 && !l ? 1 : u > 0 && l === 100 ? 99 : l; };
  const level = left => left <= 0 ? 'none' : left <= 20 ? 'low' : 'ok';
  /** วงแหวน = ช่วงสั้นที่สุด (5 ชั่วโมง ไม่มีก็รายวัน) · ที่เหลือเป็นแถบ สั้นไปยาว · ค่ายที่แยกลิมิตตามโมเดล วงแหวนคือโมเดลที่เหลือน้อยสุด */
  function windows(a, now) {
    const all = (a.lim || []).filter(w => w && Number.isFinite(+w.used)).map(w => { const past = !!w.reset && w.reset <= now, left = past ? 100 : leftOf(w.used); return { k: KS.includes(w.k) ? w.k : 'other', name: String(w.name || ''), left, reset: past ? null : w.reset || null, fresh: past || !(+w.used > 0) }; });
    const near = all.filter(w => w.k === '5h').length ? all.filter(w => w.k === '5h') : all.filter(w => w.k === 'day');
    const ring = near.find(w => !w.name) || [...near].sort((x, y) => x.left - y.left)[0] || null;
    return { ring, bars: all.filter(w => w !== ring).sort((x, y) => KS.indexOf(x.k) - KS.indexOf(y.k) || !!x.name - !!y.name || x.name.localeCompare(y.name)) };
  }
  /** ลิมิตเต็มอยู่ไหม · until = กลับมาเมื่อไร (null = ไม่รู้) · known=false = ค่ายไม่บอก until คือเวลาที่เราจะดูใหม่ */
  function full(a, now) {
    if (a.rest && !(a.rest.until <= now)) return { until: a.rest.until || null, known: !!a.rest.known && !!a.rest.until };
    const f = (a.lim || []).filter(w => w && !w.name && +w.used >= 100 && !(w.reset && w.reset <= now)); if (!f.length) return null;
    const known = f.every(w => w.reset); return { until: known ? Math.max(...f.map(w => w.reset)) : null, known };
  }
  /** สถานะเดียวที่สำคัญที่สุด: missing · out · full · in · check (กำลังตรวจ) · ask (ยังไม่เคยตรวจ) */
  const state = (a, now) => a.st === 'missing' || a.st === 'out' ? a.st : full(a, now) ? 'full' : a.st === 'in' ? 'in' : a.busy ? 'check' : 'ask';
  /** ชื่อที่ใช้ทั่วหน้า: "Claude Code · Work" */
  const title = a => !a ? '' : !a.name ? a.label || L4('บัญชี AI', 'AI account') : !a.label || a.label === a.name ? a.name : a.label.startsWith(a.name) ? a.label : `${a.name} · ${a.label}`;

  // ---------- รายการ ----------
  /** ค่ายเดียวกันอยู่ติดกัน ตามลำดับโปรแกรมที่แอปส่งมา แล้วเรียงตามชื่อที่ลูกค้าตั้ง (2 มาก่อน 10) */
  function sorted(list, progs = []) {
    const bys = [...new Set([...progs, ...list].map(x => x.by))], ps = [...new Set([...progs.map(p => p.id), ...list.map(a => a.prog)])];
    return [...list].sort((x, y) => bys.indexOf(x.by) - bys.indexOf(y.by) || ps.indexOf(x.prog) - ps.indexOf(y.prog) || String(x.label).localeCompare(String(y.label), undefined, { numeric: true }) || (x.id < y.id ? -1 : 1));
  }
  const groups = (list, progs) => { const m = new Map(); for (const a of sorted(list, progs)) m.set(a.by, [...(m.get(a.by) || []), a]); return [...m].map(([by, l]) => ({ by, list: l })); };
  /** เซิร์ฟเวอร์รู้ทุกเครื่องแต่ช้ากว่า แอปบนเครื่องนี้รู้สดกว่า: รวมเป็นรายการเดียว · gone = เพิ่งเอาออกจากเครื่องนี้ */
  function merge(server, here, gone = new Set()) {
    const m = new Map((server?.list || []).filter(a => !gone.has(a.id)).map(a => [a.id, { ...a, dexes: a.dexes || [] }]));
    for (const a of here?.list || []) if (!gone.has(a.id)) m.set(a.id, { dexes: [], ...m.get(a.id), ...a, pc: here.pc || m.get(a.id)?.pc, here: true, online: true, agreed: !!server?.agreed?.[a.by] });
    return [...m.values()];
  }
  const pcs = list => new Set(list.map(a => a.pc).filter(Boolean)).size;
  const count = (list, now) => { const n = { all: list.length, in: 0, full: 0, out: 0 }; for (const a of list) { const s = state(a, now); n[s === 'in' || s === 'full' ? s : 'out']++; } return n; };

  // ---------- ข้อความยินยอม ทีละค่าย ----------
  const RULE = {
    Anthropic: () => L4('ลิมิตของแพลน Anthropic คิดจากการใช้งานปกติของคนคนเดียว บัญชีต้องเป็นของคุณคนเดียว', 'Anthropic sets its plan limits for ordinary use by one person. The account must be yours alone.'),
    OpenAI: () => L4('OpenAI ต้องการให้แอปแบบเสียเงินขออนุญาตก่อนให้ลูกค้าใช้แพลน ChatGPT ในแอป ตอนนี้ Kyber ยังไม่ได้รับอนุญาต บัญชีจึงอาจถูกจำกัดหรือปิดได้ และห้ามใช้วิธีเลี่ยงลิมิตของ OpenAI ส่วนการใช้ API key ไม่มีข้อนี้', 'OpenAI wants paid apps to get its approval before customers use a ChatGPT plan in them. Kyber does not have that approval yet, so the account can be limited or closed. Do not work around the limits of OpenAI. An API key does not have this rule.'),
    Google: () => L4('Google ห้ามใช้บัญชีร่วมกันหรือรวมบัญชีของหลายคน', 'Google does not allow people to share an account or to pool several of them.'),
    GitHub: () => L4('GitHub ให้มีบัญชีฟรีได้คนละ 1 บัญชี', 'GitHub allows one free account per person.'),
    Alibaba: () => L4('Coding Plan และ Token Plan ใช้ได้เฉพาะงานเขียนโค้ดที่คุณสั่งเอง ห้ามตั้งให้ทำงานอัตโนมัติโดยไม่มีคนดู', 'The Coding Plan and the Token Plan are for coding that you start yourself. Automatic work that nobody watches is not allowed.'),
  };
  /** ก่อนสลับไปอีกบัญชีของค่ายเดียวกัน · ห้ามไว้ชัดในข้อกำหนดมีแค่ OpenAI ค่ายอื่นบอกว่าอาจผิด */
  const again = by => by === 'OpenAI' ? L4('OpenAI ห้ามใช้อีกบัญชีเพื่อเลี่ยงลิมิต บัญชีอาจถูกจำกัดหรือระงับ คุณเป็นคนตัดสินใจและรับผิดชอบเอง', 'OpenAI forbids working around its limits with another account, and can limit or ban it. You decide, and you are responsible.') : L4(`การใช้อีกบัญชีเพื่อเลี่ยงลิมิตอาจผิดข้อกำหนดของ ${by} และบัญชีอาจถูกจำกัดหรือระงับ คุณเป็นคนตัดสินใจและรับผิดชอบเอง`, `Using another account to work around a limit may break the terms of ${by}, and the account can be limited or banned. You decide, and you are responsible.`);
  /** { risk, rule, more } · ความเสี่ยงโดนแบนมาก่อนเสมอ */
  const consent = by => ({
    risk: L4(`${by} อาจจำกัดหรือระงับบัญชีนี้ ถ้าเกิดขึ้น Kyber กู้คืนให้ไม่ได้`, `${by} can limit or ban this account. If that happens, Kyber cannot get it back.`),
    rule: RULE[by]?.() || L4(`การใช้งานเป็นไปตามข้อกำหนดของ ${by}`, `Use follows the terms of ${by}.`),
    more: [L4('บัญชีนี้เป็นของคุณเอง และคุณเป็นผู้รับผิดชอบการใช้งาน', 'This is your own account, and you are responsible for how it is used.'),
      L4(`ข้อความสั่งงานและไฟล์ของงานนั้นจะถูกส่งให้ ${by}`, `The job text and the files that belong to the job are sent to ${by}.`),
      L4(`Kyber ไม่เห็นรหัสผ่านของคุณ คุณล็อกอินในโปรแกรมของ ${by} เอง`, `Kyber does not see your password. You sign in inside the program made by ${by}.`)],
  });
  const terms = by => { const c = consent(by); return `<p class="aaRisk"><b>${esc(c.risk)}</b></p><p>${esc(c.rule)}</p><ul class="aaTerms">${c.more.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`; };

  // ---------- วาด ----------
  // จุดไฟสองแถว แถวละ 50 = 100 จุด หนึ่งจุดคือ 1% · วาดด้วยเส้นประ จึงมีแค่สี่เส้นต่อวง (เลื่อน .1 ให้รอยต่อของวงตกในช่องว่าง ไม่งั้นจุดล่างสุดซ้อนกัน)
  const dash = (n, w) => `${w} ${(1 - w).toFixed(2)} `.repeat(n) + '0 99', halves = n => [Math.ceil(n / 2), Math.floor(n / 2)];
  const ringSvg = n => `<svg viewBox="0 0 96 96" aria-hidden="true">${halves(n).map((k, i) => { const c = `cx="48" cy="48" r="${45 - i * 6.2}" pathLength="50" stroke-dashoffset="-.1"`; return `<circle ${c} stroke-dasharray=".64 .36"/><circle ${c} class="on" stroke-dasharray="${dash(k, .64)}"/>`; }).join('')}</svg>`;
  const barSvg = n => `<svg class="aaBar" viewBox="0 0 300 10" aria-hidden="true">${halves(n).map((k, i) => { const p = `d="M0 ${2 + i * 6}H300" pathLength="50"`; return `<path ${p} stroke-dasharray=".67 .33"/><path ${p} class="on" stroke-dasharray="${dash(k, .67)}"/>`; }).join('')}</svg>`;
  const WIN = { '5h': () => L4('5 ชั่วโมง', '5 hours'), day: () => L4('รายวัน', 'Daily'), week: () => L4('รายสัปดาห์', 'Weekly'), month: () => L4('รายเดือน', 'Monthly'), other: () => L4('ลิมิต', 'Limit') };
  const winName = w => (WIN[w.k] || WIN.other)() + (w.name ? ` · ${w.name}` : ''), leftText = n => L4(`เหลือ ${n}%`, `${n}% left`);
  const resets = w => w.reset ? `<span class="aaWhen"><span>${L4('รีเซ็ตใน', 'resets in')} ${time(w.reset, 'in')}</span> <span>${time(w.reset, 'at')}</span></span>` : w.fresh ? L4('ยังไม่ได้ใช้ในรอบนี้', 'not used in this round') : '';
  const back = f => !f?.until ? '' : f.known ? `<span>${L4('กลับมา', 'back')} ${time(f.until, 'at')}</span> <span>(${L4('อีก', 'in')} ${time(f.until, 'in')})</span>` : `<span>${L4('ดูอีกครั้ง', 'checked again at')} ${time(f.until, 'at')}</span>`;
  const DOTS4 = '<i class="aaRun" aria-hidden="true"><u></u><u></u><u></u><u></u></i>';
  const word = (s, a) => ({ in: L4('ล็อกอินแล้ว', 'Signed in'), full: L4('ลิมิตเต็ม', 'Limit reached'), out: L4('ยังไม่ได้ล็อกอิน', 'Signed out'), missing: L4(`คอมเครื่องนี้ยังไม่มี ${a.name}`, `${a.name} is not installed`), check: L4('กำลังตรวจ…', 'Checking…'), ask: L4('ยังไม่ได้ตรวจ', 'Not checked yet') })[s];
  const quiet = a => a.tells !== false ? L4('ยังไม่มีตัวเลขลิมิต กดตรวจใหม่เพื่ออ่าน', 'No limit numbers yet. Check again to read them.') : a.prog === 'codex' ? L4('Codex บอกลิมิตหลังทำงานแรกเสร็จ', 'Codex reports its limits after its first job.')
    : L4('ค่ายนี้ไม่บอกลิมิตที่เหลือ ถ้างานชนลิมิตจะขึ้นให้เห็นตรงนี้', 'This company does not report limits. When a job reaches one, it shows here.');
  /** การ์ดของบัญชีหนึ่งใบ · o = { btn, face(dex), signing(id), pcs } ปุ่มที่ต้องใช้แอปมีเฉพาะบัญชีของคอมเครื่องนี้ (a.here) · pcs = มีบัญชีอยู่กี่เครื่อง */
  function card(a, now, o) {
    const s = state(a, now), { ring, bars } = windows(a, now), wait = a.here && s !== 'in' && s !== 'full' && o.signing?.(a.id), seen = (s === 'in' || s === 'full' || s === 'check' || s === 'ask') && (ring || bars.length);
    const win = (w, bar) => `<li><b>${esc(winName(w))}</b>${bar ? `<em data-lv="${level(w.left)}">${leftText(w.left)}</em><div data-lv="${level(w.left)}">${barSvg(w.left)}</div>` : ''}<small>${resets(w)}</small></li>`;
    const lim = seen ? `<div class="aaLim">${ring ? `<div class="aaDial" data-lv="${level(ring.left)}" role="img" aria-label="${esc(winName(ring))}: ${leftText(ring.left)}">${ringSvg(ring.left)}<p><b>${ring.left}<i>%</i></b>${L4('เหลือ', 'left')}</p></div>` : ''}<ul>${ring ? win(ring) : ''}${bars.map(w => win(w, 1)).join('')}</ul></div>` : s === 'in' || s === 'full' || s === 'ask' ? `<p class="aaNone">${quiet(a)}</p>` : '';
    const say = wait ? `${DOTS4}<span>${L4('รอคุณทำในหน้าต่างของโปรแกรมให้เสร็จ', 'Waiting for you to finish in the window')}</span>` : `${s === 'check' ? DOTS4 : '<i class="aaSq" aria-hidden="true"></i>'}<span>${esc(word(s, a))}${s === 'full' && full(a, now).until ? ' · ' + back(full(a, now)) : ''}</span>`;
    const acts = !a.here ? s === 'out' || s === 'missing' ? `<p class="small">${L4('ล็อกอินได้ในแอป Kyber บนคอมเครื่องนั้น', 'Sign in from the Kyber app on that computer.')}</p>` : '' : s === 'missing' ? `<div class="actions">${o.btn('aainstall:' + a.prog, '', L4(`ติดตั้ง ${esc(a.name)}`, `Install ${esc(a.name)}`), 'pill')}</div>` : s === 'out' || wait ? `<div class="actions">${o.btn('aalogin:' + a.id, '', wait ? L4('เปิดหน้าต่างอีกครั้ง', 'Open the window again') : L4('ล็อกอิน', 'Sign in'), 'pill')}</div>` : '';
    const dx = a.dexes || [], used = dx.length ? `<span class="aaDex" data-notr>${dx.slice(0, 3).map(o.face).join('')}<span>${esc(dx.slice(0, 2).map(d => d.name).join(', '))}${dx.length > 2 ? ` +${dx.length - 2}` : ''}</span></span>` : '';
    return `<li class="aaIt card" data-id="${esc(a.id)}" data-st="${s}"><div class="aaHead"><div><h3>${esc(a.name)}</h3>${a.label && a.label !== a.name ? `<p class="aaMine">${esc(a.label)}</p>` : ''}</div>${a.here || a.online ? o.btn('aacheck:' + a.id, 'redo', '', a.busy ? 'busy' : '', L4('ตรวจใหม่: ', 'Check again: ') + title(a)) : ''}${o.btn('aamenu:' + a.id, 'more', '', '', L4('ตัวเลือกของ ', 'Options for ') + title(a))}</div>
      <p class="aaSt">${say}</p>${lim}${acts}<div class="aaFoot"><small>${a.busy ? L4('กำลังตรวจ…', 'Checking…') : a.at ? `${L4('ตรวจ', 'Checked')} ${time(a.at, 'ago')}` : ''}${o.pcs > 1 && a.pc ? ` · <span class="aaMine">${esc(a.pc)}</span>` : ''}</small>${used}</div></li>`;
  }
  /** โปรแกรมให้เลือก: ชื่อ ค่าย มีในเครื่องหรือยัง · โปรแกรมที่เก็บล็อกอินชุดเดียวและเพิ่มไปแล้ว กดไม่ได้พร้อมเหตุผล */
  const programs = (progs, list, o) => `<ul class="aaProgs">${progs.map(p => { const n = list.filter(a => a.prog === p.id && a.here).length, shut = p.one && n > 0;
    return `<li><button type="button" class="wide" data-act="aaprog:${esc(p.id)}"${shut ? ' disabled' : ''}><span class="grow"><b>${esc(p.name)}</b><small>${esc(p.by)}${shut ? ` · ${L4('มีได้บัญชีเดียวต่อผู้ใช้คอมหนึ่งคน เพิ่มไว้แล้ว', 'one account per computer user, already added')}` : n ? ` · ${L4(`${n} บัญชี`, `${n} account${n === 1 ? '' : 's'}`)}` : ''}</small></span><small>${p.has ? L4('มีในเครื่องแล้ว', 'Installed') : L4('ยังไม่มีในเครื่อง', 'Not installed yet')}</small>${shut ? '' : o.icon('next')}</button></li>`; }).join('')}</ul>`;
  /** บอกว่าตัวเลขมาจากไหน และเพิ่มบัญชีได้ที่ไหน · v ดู page() */
  function notice(v) {
    const pc = v.desktop?.pc ? `<b class="aaMine">${esc(v.desktop.pc)}</b>` : L4('คอมของคุณ', 'your computer'), get = v.phone ? '' : `<a class="pill" href="/#download">${L4('ดาวน์โหลดแอปบนคอม', 'Get the desktop app')}</a>`, box = (h, p, a = '') => `<div class="card aaNote"><h3>${h}</h3><p>${p}</p>${a ? `<div class="actions">${a}</div>` : ''}</div>`;
    if (v.old) return box(L4('แอปรุ่นนี้ยังไม่มีบัญชี AI', 'This version of the app has no AI accounts yet'), L4('อัปเดตแอป Kyber แล้วเปิดหน้านี้อีกครั้ง: คลิกขวาไอคอน Kyber ที่ถาด เลือกออก แล้วเปิดใหม่ หรือโหลดรุ่นใหม่', 'Update the Kyber app, then open this page again: right-click the Kyber tray icon, choose quit and open it again, or download the new version.'), get);
    if (v.here) return '';
    if (!v.desktop) return box(L4('เพิ่มบัญชีได้ในแอป Kyber บนคอม', 'Accounts are added in the Kyber app on your computer'), L4('โปรแกรมของแต่ละค่ายทำงานบนคอมของคุณ เปิดแอป ไปที่ OpenDex แล้วเลือก บัญชี AI', 'The programs run on your own computer. Open the app, go to OpenDex and choose AI accounts.'), get);
    if (!v.desktop.ok) return box(L4('แอปบนคอมต้องอัปเดตก่อน', 'The app on your computer needs an update'), L4(`แอป Kyber บน ${pc} เป็นรุ่นที่ยังไม่มีบัญชี AI เปิดแอปแล้วอัปเดตเป็นรุ่นใหม่`, `The Kyber app on ${pc} is a version without AI accounts. Open it and update it to the new version.`), get);
    if (!v.desktop.online) return box(L4('แอปบนคอมไม่ได้เปิดอยู่', 'The app on your computer is not running'), `${L4(`แอป Kyber บน ${pc} เห็นล่าสุด`, `The Kyber app on ${pc} was last seen`)} ${v.desktop.seen ? time(v.desktop.seen, 'ago') : ''}${v.list.length ? L4(' ตัวเลขด้านล่างเป็นของตอนนั้น และงานที่ใช้บัญชีเหล่านี้จะเริ่มเมื่อเปิดแอป', '. The numbers below are from then, and jobs on these accounts start when you open the app.') : L4(' เปิดแอปเพื่อเพิ่มบัญชี', '. Open it to add accounts.')}`);
    return `<p class="small aaFrom">${L4(`อ่านจากแอป Kyber บน ${pc} ซึ่งเปิดอยู่ตอนนี้ เพิ่มและเอาบัญชีออกได้ในแอปนั้น`, `Read from the Kyber app on ${pc}, which is running now. Add and remove accounts there.`)}</p>`;
  }
  const how = open => `<details class="aaHow"${open ? ' open' : ''}><summary>${L4('ทำงานอย่างไร', 'How it works')}</summary><ul>${[L4('โปรแกรมของแต่ละค่ายทำงานบนคอมของคุณ ด้วยบัญชีที่คุณล็อกอินไว้เอง เพิ่มได้ไม่จำกัดจำนวน', 'The program of each company runs on your computer with the account you signed in yourself. You can add as many as you like.'), L4('ข้อความสั่งงานและไฟล์ของงานนั้นถูกส่งให้ค่ายของบัญชีที่ใช้', 'The job text and its files go to the company of the account that does the job.'), L4('ลิมิตเต็มกลางงาน Dex หยุดแล้วถามคุณ หรือทำตามที่คุณตั้งไว้', 'When a limit is full in the middle of a job, the Dex stops and asks you, or does what you chose for it.'), L4('Kyber ไม่ย้ายงานไปอีกบัญชีของค่ายเดียวกันเอง และไม่ใช้บัญชีของคุณกับคนอื่น', 'Kyber never moves a job to another account of the same company by itself, and never uses your account for anyone else.')].map(t => `<li>${t}</li>`).join('')}</ul></details>`;
  /** ทั้งหน้า · v = { list, progs, desktop, here (มีสะพานในแอปนี้), old, phone, loading, err, filter } · o ดู card() · o.card ว่าง = เปลือกหน้าอย่างเดียว (ใช้เทียบว่าต้องวาดใหม่ทั้งหน้าไหม) */
  function page(v, now, o) {
    const n = count(v.list, now), many = v.list.length > 6, one = o.card || (a => card(a, now, o));
    const head = `<div class="aaTop"><div><h1>${L4('บัญชี AI', 'AI accounts')}</h1><p class="aaIntro">${L4('ใช้ Claude Code, Codex และโปรแกรม AI อื่นของคุณเองเป็นสมองของ Dex งานที่ใช้บัญชีเหล่านี้ไม่หักลิมิต Kyber', 'Use your own Claude Code, Codex and other AI programs as the brain of a Dex. Jobs on these accounts take nothing from your Kyber limit.')}</p></div>${v.here && v.list.length ? `<div class="actions">${v.list.length > 1 ? o.btn('aacheck:', 'redo', L4('ตรวจทั้งหมด', 'Check all'), 'pill') : ''}${o.btn('aaadd', 'plus', L4('เพิ่มบัญชี', 'Add account'), 'primary')}</div>` : ''}</div>`;
    if (v.loading) return head + `<p class="small" role="status">${L4('กำลังโหลด…', 'Loading…')}</p>`;
    const err = v.err ? `<div class="card aaNote" role="alert"><h3>${L4('โหลดบัญชีไม่สำเร็จ', 'Could not load the accounts')}</h3><p>${esc(v.err)}</p><div class="actions">${o.btn('aaagain', 'redo', L4('ลองใหม่', 'Try again'), 'pill')}</div></div>` : '';
    const note = v.err && !v.here && !v.old ? '' : notice(v); // โหลดไม่สำเร็จ = ยังไม่รู้ว่าแอปเป็นอย่างไร
    if (!v.list.length) return head + err + note + (v.here ? `<h2>${L4('เลือกโปรแกรมที่จะเพิ่ม', 'Choose a program to add')}</h2>${programs(v.progs, v.list, o)}` : '') + how(true);
    const pick = v.filter && v.filter !== 'all' && many ? v.filter : 'all', shown = v.list.filter(a => pick === 'all' || (s => pick === 'out' ? s !== 'in' && s !== 'full' : s === pick)(state(a, now)));
    const chips = many ? `<div class="actions aaChips" role="group" aria-label="${L4('แสดงบัญชี', 'Show accounts')}">${[['all', L4('ทั้งหมด', 'All')], ['in', L4('พร้อมใช้', 'Ready')], ['full', L4('ลิมิตเต็ม', 'Limit reached')], ['out', L4('ยังไม่พร้อม', 'Not ready')]].map(([k, t]) => o.btn('aashow:' + k, '', `${t} <b>${n[k]}</b>`, 'chip' + (pick === k ? ' on' : '')).replace('<button', `<button aria-pressed="${pick === k}"`)).join('')}</div>` : '';
    const gs = groups(shown, v.progs), big = gs.filter(g => g.list.length > 1), lone = gs.filter(g => g.list.length < 2), sets = lone.length > 1 ? [...big, { by: L4('ค่ายอื่น', 'Other companies'), list: lone.flatMap(g => g.list) }] : gs; // ค่ายที่มีบัญชีเดียวอยู่รวมแถวกัน ไม่กินคนละแถว
    const ul = l => `<ul class="aaList">${l.map(one).join('')}</ul>`, list = !shown.length ? `<p class="small">${L4('ไม่มีบัญชีในกลุ่มนี้', 'No accounts in this group.')}</p>` : many && big.length ? sets.map(g => `<section><h2 class="aaBy">${esc(g.by)} <small>${g.list.length}</small></h2>${ul(g.list)}</section>`).join('') : ul(sorted(shown, v.progs));
    return head + err + note + chips + list + how(false);
  }

  // ---------- แผ่นเพิ่มบัญชี · s = { step: prog|install|name|terms|wait|done, prog (แถวโปรแกรม), label, id, by, busy, err } ----------
  const INSIDE = ['gemini', 'qwen']; // สองตัวนี้ล็อกอินในหน้าของโปรแกรมเอง หน้าต่างแค่เปิดโปรแกรม
  function step(s, v, o) { // → [หัวเรื่อง, เนื้อ]
    const p = s.prog, err = `<p class="small aaErr" role="alert">${esc((o.say || String)(s.err || '')).replace(/nodejs\.org/, '<a href="https://nodejs.org" target="_blank" rel="noopener">nodejs.org</a>')}</p>`, off = s.busy ? ' disabled' : '', go = (act, t, cls = 'primary') => o.btn(act, '', t, cls).replace('<button', '<button' + off);
    if (s.step === 'install') return [L4(`ติดตั้ง ${esc(p.name)}`, `Install ${esc(p.name)}`), `<p>${L4(`คอมเครื่องนี้ยังไม่มี ${esc(p.name)} นี่คือคำสั่งติดตั้งของ ${esc(p.by)}`, `${esc(p.name)} is not on this computer yet. This is the install command of ${esc(p.by)}:`)}</p><pre class="code aaCmd">${esc(p.install || '')}</pre><div class="actions">${go('aainstallgo', s.sent ? L4('เปิดหน้าต่างอีกครั้ง', 'Open the window again') : L4('ติดตั้งตอนนี้', 'Install now'), s.sent ? 'pill' : 'primary')}${go('aacopy', L4('คัดลอกคำสั่ง', 'Copy the command'), 'pill')}</div>${err}<p class="small aaWait">${s.sent ? DOTS4 + L4('รอการติดตั้ง หน้านี้ไปต่อเองเมื่อมีโปรแกรมในเครื่องแล้ว', 'Waiting for the install. This page goes on by itself when the program is there.') : L4('ปุ่มติดตั้งเปิดหน้าต่างเทอร์มินัลแล้วรันคำสั่งนี้ หรือคัดลอกไปรันเองก็ได้', 'The install button opens a terminal window and runs this command. You can also copy it and run it yourself.')}</p>`];
    if (s.step === 'name') return [L4('ตั้งชื่อบัญชี', 'Name this account'), `<form id="aaName"><label>${L4(`ชื่อของบัญชี ${esc(p.name)}`, `Name for this ${esc(p.name)} account`)}<input name="label" required maxlength="40" autocomplete="off" value="${esc(s.label || '')}"></label><p class="small">${L4('คุณเห็นคนเดียว ใช้แยกบัญชีออกจากกัน ไม่ต้องใส่อีเมล', 'Only you see it, to tell your accounts apart. No email address needed.')}</p>${err}<button class="primary"${off}>${s.agreed ? L4(`ไปหน้าล็อกอินของ ${esc(p.by)}`, `Open the ${esc(p.by)} sign-in`) : L4('ต่อไป', 'Next')}</button>${s.agreed ? `<div class="actions">${s.key ? go('aakeygo', L4('ใช้ API key แทน', 'Use an API key instead'), 'pill') : ''}${o.btn('aaterms:' + p.by, '', L4(`อ่านเงื่อนไขของ ${esc(p.by)} อีกครั้ง`, `Read the terms for ${esc(p.by)} again`), 'small')}</div>` : ''}</form>`];
    if (s.step === 'terms') return [L4(`ก่อนใช้บัญชี ${esc(s.by)}`, `Before you use your ${esc(s.by)} account`), `<form id="aaTerms">${terms(s.by)}<label class="tick"><input type="checkbox" name="ok" required><span>${L4('ฉันเข้าใจว่าบัญชีนี้อาจถูกจำกัดหรือระงับ และยอมรับความเสี่ยงนั้นเอง', 'I understand that this account can be limited or banned, and I accept that risk.')}</span></label>${err}<button class="primary" name="how" value="login" disabled>${s.save ? L4('ยอมรับและบันทึก', 'Accept and save') : L4(`ไปหน้าล็อกอินของ ${esc(s.by)}`, `Open the ${esc(s.by)} sign-in`)}</button>${s.key ? `<button class="pill" name="how" value="key" disabled>${L4('ใช้ API key แทน', 'Use an API key instead')}</button>` : ''}</form>`];
    if (s.step === 'wait') return [L4(`ล็อกอิน ${esc(p.name)}`, `Sign in to ${esc(p.name)}`), `<p class="aaWait">${DOTS4}<b>${L4('รอคุณทำในหน้าต่างให้เสร็จ', 'Waiting for you to finish in the window')}</b></p><p>${s.how === 'key' ? L4('ใส่คีย์ในหน้าต่างเล็กของแอป คีย์ถูกส่งตรงเข้าโปรแกรม Codex และ Kyber ไม่เก็บไว้', 'Type the key in the small window of the app. It goes straight to the Codex program, and Kyber does not store it.') : INSIDE.includes(p.id) ? L4(`${esc(p.name)} เปิดในหน้าต่างใหม่แล้ว เลือกวิธีล็อกอินในโปรแกรม เสร็จแล้วปิดหน้าต่างได้`, `${esc(p.name)} has started in a new window. Choose how to sign in inside the program, then close that window.`) : L4(`หน้าต่างล็อกอินของ ${esc(p.by)} เปิดแล้ว ล็อกอินด้วยบัญชีของคุณเอง`, `The sign-in window of ${esc(p.by)} is open. Sign in there with your own account.`)} ${L4('หน้านี้ไปต่อเอง', 'This page goes on by itself.')}</p>${err}<div class="actions">${go((s.how === 'key' ? 'aakey:' : 'aalogin:') + s.id, L4('เปิดหน้าต่างอีกครั้ง', 'Open the window again'), 'pill')}${o.btn('close', '', L4('ทำทีหลัง', 'Do it later'), 'small')}</div>`];
    if (s.step === 'done') return [L4('พร้อมใช้แล้ว', 'Ready to use'), `<p><b class="aaMine">${esc(title(s.acct))}</b> ${L4('ล็อกอินแล้ว ให้ Dex ตัวไหนใช้', 'is signed in. Which Dex should use it?')}</p>${o.dexes(s.acct)}${err}<div class="actions">${o.btn('close', '', L4('เลือกทีหลัง', 'Choose later'), 'pill')}</div>`];
    return [L4('เพิ่มบัญชี', 'Add an account'), `<p>${L4('เลือกโปรแกรมที่คุณมีบัญชีอยู่แล้ว', 'Choose a program you already have an account for.')}</p>${programs(v.progs, v.list, o)}${err}`];
  }

  // ---------- สมองของ Dex ----------
  /** กลุ่มที่สองในช่องเลือกโมเดล · cur = บัญชีที่ Dex ใช้อยู่ (อาจถูกเอาออกไปแล้ว ยังต้องเห็นชื่อ) */
  function options(list, progs, now, cur) {
    const rows = sorted(list, progs).map(a => [a.id, title(a) + ({ out: L4(' (ยังไม่ได้ล็อกอิน)', ' (signed out)'), missing: L4(' (ยังไม่มีในเครื่อง)', ' (not installed)'), full: L4(' (ลิมิตเต็ม)', ' (limit reached)') }[state(a, now)] || '')]);
    if (cur?.id && !list.some(a => a.id === cur.id)) rows.unshift([cur.id, title(cur) + (cur.gone ? L4(' (เอาออกแล้ว)', ' (removed)') : '')]);
    return rows.length ? `<optgroup label="${L4('บัญชี AI ของฉัน', 'My AI accounts')}">${rows.map(([id, t]) => `<option value="acct:${esc(id)}"${cur?.id === id ? ' selected' : ''}>${esc(t)}</option>`).join('')}</optgroup>` : '';
  }
  const FULL = () => ({ ask: L4('หยุดแล้วถามฉัน', 'Stop and ask me'), wait: L4('รอแล้วทำต่อเอง', 'Wait, then go on by itself'), other: L4('ทำต่อด้วยบัญชีของค่ายอื่น', 'Go on with an account of another company'), kyber: L4('ทำต่อด้วยโมเดล Kyber', 'Go on with the Kyber model') });
  const AMODEL = () => ({ '': L4('ตามที่ตั้งไว้ในโปรแกรม', 'As set in the program'), opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku' });

  // ---------- งานหยุดเพราะลิมิตเต็มหรือหลุดล็อกอิน ----------
  const kyber = f => f.kyber === 'Auto' ? L4('โมเดล Kyber', 'a Kyber model') : L4(`${f.kyber} ของ Kyber`, `${f.kyber} on Kyber`);
  /** ปุ่มของงานที่หยุดรอ · f = { run, acct, until, known, others, kyber } · o = { btn, now, always (ติ๊กไว้), brief (การ์ดเล็กบนกระดาน), waits (เลือกรอไว้แล้ว) } */
  function choices(f, o) {
    const id = f.run, b = o.btn, past = f.until && f.until <= o.now, main = o.waits ? b(`aago:${id}:again`, '', L4('ลองตอนนี้เลย', 'Try again now'), 'pill') : past ? b(`aago:${id}:again`, '', L4('ทำต่อเลย', 'Go on now'), 'primary') : b(`aago:${id}:wait`, '', L4('รอแล้วทำต่อเอง', 'Wait and go on by itself'), 'primary');
    if (o.brief) return `<div class="actions">${main}${b(`aalist:${id}`, '', L4('ทางเลือกอื่น', 'Other choices'), 'pill')}</div>`;
    const ready = a => a.agreed !== false && a.online !== false, other = (f.others || []).filter(a => !a.same).sort((x, y) => ready(y) - ready(x)), same = (f.others || []).filter(a => a.same), more = other.length > 1 || same.length; // ปุ่มตรง = บัญชีที่เริ่มได้ทันที
    return `<div class="actions aaGo">${main}${other[0] ? b(`aago:${id}:acct:${other[0].id}`, '', `<span>${L4('ทำต่อด้วย ', 'Go on with ')}<span class="aaMine">${esc(title(other[0]))}</span></span>`, 'pill') : ''}${f.kyber ? b(`aago:${id}:kyber`, '', f.kyber === 'Auto' ? L4('ทำต่อด้วยโมเดล Kyber', 'Go on with a Kyber model') : L4('ทำต่อด้วย ', 'Go on with ') + esc(kyber(f)), 'pill') : ''}${more ? b(`aaothers:${id}`, '', L4('บัญชีอื่น…', 'Another account…'), 'pill') : ''}${b(`aago:${id}:stop`, '', L4('หยุดงานนี้', 'Stop this job'), 'small')}</div>
      <label class="tick aaMem"><input type="checkbox" data-aamem="${id}"${o.always ? ' checked' : ''}><span>${L4('ทำแบบนี้ทุกครั้งสำหรับ Dex ตัวนี้', 'Do this every time for this Dex')}<small>${f.kyber ? L4('ใช้กับการรอ บัญชีของค่ายอื่น และโมเดล Kyber (หักจากลิมิต Kyber)', 'For waiting, an account of another company and the Kyber model. The Kyber model takes from your Kyber limit.') : L4('ใช้กับการรอและบัญชีของค่ายอื่น', 'For waiting and an account of another company.')}</small></span></label>`;
  }
  const fullTitle = f => f.name ? L4(`${title(f.acct)} ใช้ลิมิตของ ${f.name} ครบแล้ว`, `${title(f.acct)} has reached its ${f.name} limit`) : L4(`${title(f.acct)} ใช้ลิมิตครบแล้ว`, `${title(f.acct)} has reached its limit`); // name = เต็มเฉพาะโมเดลนั้น
  // ใช้บัญชีไม่ได้: f.st = out (หลุดล็อกอิน) missing (ไม่มีโปรแกรมแล้ว) gone (บัญชีถูกเอาออก) · บอกให้ตรงเหตุ และให้ปุ่มที่แก้ได้จริงมาก่อน
  const outOf = f => f.st === 'missing' || f.st === 'gone' ? f.st : 'out';
  const outTitle = f => ({ out: L4(`${title(f.acct)} หลุดล็อกอิน`, `${title(f.acct)} is signed out`), missing: L4(`คอมของคุณไม่มี ${f.acct.name} แล้ว`, `${f.acct.name} is not installed on your computer any more`), gone: L4(`${title(f.acct)} ไม่อยู่ในคอมของคุณแล้ว`, `${title(f.acct)} is not on your computer any more`) })[outOf(f)];
  const outDo = (f, here) => ({ out: here ? L4('ล็อกอินใหม่ แล้วกดลองใหม่', 'Sign in again, then press Try again.') : L4('ล็อกอินในแอป Kyber บนคอมของคุณ แล้วกดลองใหม่', 'Sign in again in the Kyber app on your computer, then press Try again.'), missing: here ? L4('ติดตั้งใหม่ แล้วกดลองใหม่', 'Install it again, then press Try again.') : L4('ติดตั้งในแอป Kyber บนคอมของคุณ แล้วกดลองใหม่', 'Install it again from the Kyber app on your computer, then press Try again.'), gone: L4('เลือกทางอื่นเพื่อทำต่อ', 'Choose another way to go on.') })[outOf(f)];
  function outActs(f, o) {
    const b = o.btn, s = outOf(f), fix = !o.here ? '' : s === 'out' ? b('aalogin:' + f.acct.id, '', o.signing ? L4('เปิดหน้าต่างอีกครั้ง', 'Open the window again') : L4('ล็อกอิน', 'Sign in'), 'primary') : s === 'missing' && o.prog ? b('aainstall:' + o.prog, '', L4(`ติดตั้ง ${esc(f.acct.name)}`, `Install ${esc(f.acct.name)}`), 'primary') : '';
    return `<div class="actions aaGo">${fix}${s === 'gone' ? '' : b(`aago:${f.run}:again`, '', L4('ลองใหม่', 'Try again'), fix ? 'pill' : 'primary')}${o.brief && s !== 'gone' ? '' : b('aaothers:' + f.run, '', L4('ทางเลือกอื่น', 'Other choices'), s === 'gone' ? 'primary' : 'pill')}${o.brief ? '' : b(`aago:${f.run}:stop`, '', L4('หยุดงานนี้', 'Stop this job'), 'small')}</div>`;
  }
  const kept = f => f.started === false ? L4('งานยังไม่ได้เริ่ม', 'The job has not started yet.') : L4('งานหยุดไว้ตรงนี้ ไฟล์ที่ทำแล้วยังอยู่ครบ', 'The job stopped here. The files made so far are kept.');
  const fullWhen = (f, now) => !f.until ? L4('ค่ายไม่ได้บอกว่าลิมิตกลับมาเมื่อไร', 'The company did not say when the limit is back.') : f.until <= now ? L4('ลิมิตน่าจะกลับมาแล้ว', 'The limit should be back by now.') : f.known ? L4(`ลิมิตกลับมา ${time(f.until, 'at')} (อีก ${time(f.until, 'in')})`, `The limit is back at ${time(f.until, 'at')} (in ${time(f.until, 'in')}).`) : L4(`ค่ายไม่ได้บอกว่ากลับมาเมื่อไร ถ้าเลือกรอ งานจะลองใหม่ ${time(f.until, 'at')}`, `The company did not say when it is back. If you wait, the job tries again at ${time(f.until, 'at')}.`);
  /** การ์ดในแชตและกล่องเรื่องที่รอ · c = การ์ดที่มี full หรือ signin · o = { btn, icon, who (HTML หน้าและชื่อ Dex), now, always, here (บัญชีอยู่ในคอมเครื่องนี้), signing } */
  function stop(c, o) {
    const f = c.full || c.signin, id = f.run;
    if (c.full) return `<div class="card approve aaStop" data-run="${id}"><div class="row kicker mini">${o.who} · ${o.icon('clock')} ${L4('ลิมิตเต็ม', 'Limit reached')}</div><h3 data-notr>${esc(fullTitle(f))}</h3><p>${kept(f)} ${fullWhen(f, o.now)}</p>${choices(f, o)}</div>`;
    return `<div class="card approve aaStop" data-run="${id}"><div class="row kicker mini">${o.who} · ${o.icon('lock')} ${outOf(f) === 'out' ? L4('ต้องล็อกอิน', 'Sign-in needed') : L4('ใช้บัญชีไม่ได้', 'Account not available')}</div><h3 data-notr>${esc(outTitle(f))}</h3><p>${L4('งานรออยู่', 'The job is waiting.')} ${outDo(f, o.here)}</p>${o.signing ? `<p class="small aaWait">${DOTS4}${L4('รอคุณทำในหน้าต่างให้เสร็จ', 'Waiting for you to finish in the window')}</p>` : ''}${outActs(f, o)}</div>`;
  }
  /** แผ่นที่สอง: เลือกเอง · บัญชีของค่ายเดียวกันอยู่แยก ลูกค้าต้องกดเอง · o.out = ใช้บัญชีไม่ได้ (ไม่ใช่ลิมิตเต็ม): มีโมเดล Kyber ในรายการ และไม่มีคำเตือนเรื่องเลี่ยงลิมิต */
  function others(f, o) {
    const li = (how, t, sub) => `<li>${o.btn(`aago:${f.run}:${how}`, '', `<span class="grow aaMine"><b>${esc(t)}</b><small>${esc(sub)}</small></span>`, 'wide')}</li>`, row = a => li('acct:' + a.id, title(a), a.by + (a.agreed === false ? L4(' · ต้องอ่านและยอมรับเงื่อนไขก่อน', ' · read and accept its terms first') : '') + (a.online === false ? L4(' · คอมเครื่องนั้นปิดอยู่ งานเริ่มเมื่อเปิดแอป', ' · that computer is off, the job starts when its app is open') : ''));
    const own = o.out && f.kyber ? `<h2>Kyber</h2><ul class="aaProgs">${li('kyber', f.kyber === 'Auto' ? L4('โมเดล Kyber', 'Kyber model') : kyber(f), L4('หักจากลิมิต Kyber', 'Takes from your Kyber limit'))}</ul>` : '', other = (f.others || []).filter(a => !a.same), same = (f.others || []).filter(a => a.same), by = esc(f.acct.by);
    return `${own}${other.length ? `<h2>${o.out ? L4('บัญชีของค่ายอื่น', 'Accounts of other companies') : L4('ค่ายอื่น', 'Other companies')}</h2><ul class="aaProgs">${other.map(row).join('')}</ul>` : ''}${same.length ? `<h2>${L4(`อีกบัญชีของ ${by}`, `Another account of ${by}`)}</h2>${o.out ? '' : `<p class="aaRisk">${esc(again(f.acct.by))}</p>`}<ul class="aaProgs">${same.map(row).join('')}</ul>` : ''}${other.length || same.length || own ? '' : `<p>${L4('ไม่มีบัญชีอื่นที่พร้อมใช้ตอนนี้', 'No other account is ready right now.')}</p>`}`;
  }
  /** งานที่พักไว้ (ข้อความล้วน ใช้ได้ทั้งในการ์ดของงานและบนกระดาน) */
  const paused = (r, now) => r.why === 'signin' ? ({ missing: L4('พักไว้: ไม่มีโปรแกรมในคอมแล้ว', 'Paused: the program is not installed any more'), gone: L4('พักไว้: บัญชีถูกเอาออกแล้ว', 'Paused: the account was removed') })[r.lim?.st] || L4('พักไว้: รอล็อกอิน', 'Paused: sign-in needed') : L4('พักไว้: ลิมิตเต็ม', 'Paused: limit reached') + (!r.resume_at ? '' : r.resume_at > now ? L4(` · ทำต่อเอง ${clock(r.resume_at, now)}`, ` · goes on by itself at ${clock(r.resume_at, now)}`) : L4(' · กำลังจะทำต่อ', ' · about to go on'));

  return { span, clock, ago, time, tick, leftOf, level, windows, full, state, title, sorted, groups, merge, count, pcs, consent, terms, card, page, programs, step, options, FULL, AMODEL, stop, choices, others, paused, fullTitle, outTitle, outDo, outActs, fullWhen, winName, word, back };
})();
