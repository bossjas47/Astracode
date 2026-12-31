// ที่ปรึกษา (/advisor): เปิดแล้วโมเดลที่เลือกทำงานเองเหมือนเดิม แต่ถามโมเดลที่เก่งกว่าได้เมื่อเจอจุดยาก · ฝั่งเซิร์ฟเวอร์: src/advisor.js
// /advisor = เปิด หรือเปิดหน้าตั้งค่าถ้าเปิดอยู่แล้ว · /advisor off = ปิด · /advisor ตามด้วยงาน = ถามก่อนเริ่มงานนั้นครั้งเดียว
/* global me, L4, api, esc, ic, sheet, toast, vendorLogo, SLASH_BUILTIN, isUncen, agentOn, modelUI, cUI */
const ADV = { live: null, list: null }; // live = สถานะของคำตอบล่าสุด { id, name, n, b, pct, ask, off }
const advGet = (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, advSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ไม่มีที่เก็บ */ } };
const advOn = () => advGet('adv') === '1', advMax = () => Math.min(5, Math.max(1, +advGet('advN', '3') || 3));
/** กฎเดียวกับ canAdvise / advSkip ฝั่งเซิร์ฟเวอร์ */
const advCan = m => !!m && m.provider !== 'image' && /\b(?:opus|astra)\b/i.test(m.name) && !/\b(?:fast|eco)\b/i.test(m.name) && !isUncen(m);
const advSkip = m => !m || m.id === 'auto' ? '' : isUncen(m) ? 'uncen' : m.provider === 'image' ? 'kind' : /\b(?:opus|astra)\b/i.test(m.name) ? 'strong' : '';
const advPick = () => { const l = (me?.models || []).filter(m => advCan(m) && !m.locked), id = +advGet('advM'); return l.find(m => m.id === id) || l.find(m => /\bastra\b/i.test(m.name)) || l[0] || null; };
/** ส่งไปกับคำขอ · first = ข้อความนี้สั่ง /advisor นำหน้า · more = หน้า Code สั่งทำต่อเอง: บอกว่าถามไปแล้วกี่ครั้ง ลิมิตจึงนับทั้งงาน */
const advBody = (first = false, more) => advOn() || first ? { id: advPick()?.id || 0, max: advOn() ? advMax() : 1, ...(first && { first: true }), ...(more && ADV.live?.n && { used: ADV.live.n }) } : undefined;
const advMoney = o => o?.b > 0 ? `฿${o.b < 0.1 ? o.b.toFixed(3) : o.b.toFixed(2)}` : o?.pct > 0 ? L4(`${o.pct < 0.1 ? '<0.1' : o.pct.toFixed(1)}% ของลิมิต`, `${o.pct < 0.1 ? '<0.1' : o.pct.toFixed(1)}% of the limit`) : '';
const ADV_WHY = {
  strong: () => L4('โมเดลที่เลือกเก่งระดับที่ปรึกษาอยู่แล้ว รอบนี้จึงไม่ถาม', 'The model you chose is already this strong, so it is not used'),
  uncen: () => L4('ใช้กับโมเดล Uncen ไม่ได้', 'Not available for Uncen models'),
  kind: () => L4('โมเดลสร้างภาพใช้ที่ปรึกษาไม่ได้', 'Not used when making pictures'),
  plan: () => L4('แพลนนี้ไม่มีโมเดลที่ปรึกษา เติมเครดิตแล้วใช้ได้', 'Your plan has no advisor model. Top up credit to use one'),
  limit: () => L4('ลิมิตเต็ม ที่ปรึกษาพักจนกว่าลิมิตจะคืน', 'Limit reached. The advisor rests until it resets'),
  none: () => L4('ตอนนี้ไม่มีโมเดลที่ปรึกษาให้ใช้', 'No advisor model is available right now'),
};
/** แถบเหนือช่องพิมพ์ · m = โมเดลที่เลือกอยู่ */
function advBar(m) {
  if (!advOn() || typeof agentOn === 'function' && agentOn()) return '';
  const v = ADV.live, a = v?.name && v.ask ? v : advPick(), off = advSkip(m) || (!v?.ask && v?.off) || (a ? '' : 'none'), ask = !!v?.ask;
  const sub = ask ? `${L4('กำลังถาม', 'Asking now')} · <span class="adv-s" data-t0="${v.ask}">${advSec(v.ask)}</span>` : off ? ADV_WHY[off]?.() || ADV_WHY.none()
    : v?.n ? L4(`คำตอบล่าสุดถาม ${v.n} ครั้ง`, `Asked ${v.n === 1 ? 'once' : v.n + ' times'} in the last answer`) + (advMoney(v) ? ` · ${advMoney(v)}` : '')
      : L4(`ถามเมื่อเจอจุดยาก สูงสุด ${advMax()} ครั้งต่อคำตอบ`, `Asked on hard points, up to ${advMax()} ${advMax() === 1 ? 'time' : 'times'} per answer`);
  return `<div class="advb" data-st="${ask ? 'ask' : off ? 'off' : 'on'}"><button type="button" class="advb-m" data-adv="open" aria-haspopup="dialog"><span class="advb-i">${ask ? '<i class="bgw-dots" aria-hidden="true"></i>' : a ? vendorLogo(a.name, 'xs') || ic('bulb', 'sm') : ic('bulb', 'sm')}</span><span class="advb-t"><b>${L4('ที่ปรึกษา', 'Advisor')}${a ? ` <span data-notr>${esc(a.name)}</span>` : ''}</b><small${ask ? ' role="status"' : ''}>${sub}</small></span></button><button type="button" class="advb-x" data-adv="off" aria-label="${L4('ปิดที่ปรึกษา', 'Turn the advisor off')}">${ic('x', 'sm')}</button></div>`;
}
const advSec = t => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return `${s} ${L4('วิ', 's')}`; };
/** วาดแถบใหม่ทุกที่ที่มีช่องพิมพ์: แชต · ตัวแก้โค้ด · หน้าแรกของ Code */
function advPaint() {
  if (document.querySelector('#flags') && typeof modelUI === 'function') modelUI();
  if (document.querySelector('#cflags') && typeof cUI === 'function') cUI();
  const n = document.querySelector('#nmodel'); n?.onchange?.({ target: n });
}
function advTurn(on, quiet) { advSet('adv', on ? '1' : '0'); ADV.live = null; advPaint(); if (!quiet) toast(on ? L4('เปิดที่ปรึกษาแล้ว', 'Advisor on') : L4('ปิดที่ปรึกษาแล้ว', 'Advisor off'), on ? 'ok' : ''); }
/** คำสั่ง /advisor จากเมนู / หรือพิมพ์แล้วส่ง */
function advCmd() {
  if (typeof agentOn === 'function' && agentOn()) { advSet('pcAdvisor', '1'); return toast(L4('โหมด Agent ในคอมมีที่ปรึกษาในตัว เปิดให้แล้ว', 'Agent mode has its own advisor. It is on now'), 'ok'); }
  if (advOn()) return advSheet();
  if (!advPick()) return toast(ADV_WHY.plan(), 'bad');
  advTurn(true);
}
/** ข้อความที่กำลังจะส่ง: null = ไม่ใช่คำสั่งนี้ · '' = เป็นคำสั่งและทำให้แล้ว ไม่ต้องส่ง · ข้อความ = งานที่ให้ถามที่ปรึกษาก่อน */
function advTake(text) {
  const x = /^\/advisor(?:\s+([\s\S]*))?$/i.exec(String(text || '').trim()); if (!x) return null; const t = (x[1] || '').trim();
  if (/^(?:off|ปิด)$/i.test(t)) { advTurn(false); return ''; } if (!t || /^(?:on|เปิด)$/i.test(t)) { advCmd(); return ''; }
  return t;
}
/** เหตุการณ์จากเซิร์ฟเวอร์ระหว่างตอบ */
function advEvent(d, more) { // more = หน้า Code สั่งทำต่อเองจากคำตอบเดิม: นับรวมกัน
  if (d.advisor) { ADV.live = d.advisor.off ? { off: d.advisor.off } : { n: 0, b: 0, pct: 0, ...(more && ADV.live?.name && ADV.live), ...d.advisor }; return advLive(); }
  const s = d.step; if (s?.k !== 'adv') return; if (s.full) { if (ADV.live) ADV.live.ask = 0; return advLive(); } const v = ADV.live ||= { n: 0, b: 0, pct: 0 }; if (s.app) v.name = s.app;
  if (s.st === 'run') { if (v.ask) return; v.ask = Date.now() - 0; } else if (v.ask || s.b || s.pct) { v.ask = 0; v.n = (v.n || 0) + 1; v.b = (v.b || 0) + (s.b || 0); v.pct = (v.pct || 0) + (s.pct || 0); }
  advLive();
}
const advDone = () => { if (ADV.live?.ask) { ADV.live.ask = 0; advLive(); } };
/** แก้เฉพาะแถบ ไม่วาดช่องพิมพ์ใหม่ทั้งช่องระหว่างที่ผู้ใช้อาจกำลังพิมพ์ */
function advLive() { for (const e of document.querySelectorAll('.advb')) { const sel = e.closest('form,.compose,#cmain')?.querySelector('#nmodel,#cmodel') || document.querySelector('#model'), t = document.createElement('template'); t.innerHTML = advBar((me?.models || []).find(m => String(m.id) === sel?.value)); if (t.content.firstElementChild) e.replaceWith(t.content.firstElementChild); else e.remove(); } }

function advSheet() {
  const opts = [[1, L4('1 ครั้ง', 'Once')], [3, L4('3 ครั้ง', '3 times')], [5, L4('5 ครั้ง', '5 times')]];
  sheet(L4('ที่ปรึกษา', 'Advisor'), '<div class="advs"></div>', d => {
    const box = d.querySelector('.advs'), draw = () => {
      const cur = advPick(), l = ADV.list || (me?.models || []).filter(m => advCan(m) && !m.locked);
      box.innerHTML = `<p class="advs-p">${L4('โมเดลที่คุณเลือกยังทำงานเองทั้งหมด พอเจอจุดยากจะส่งคำถามไปถามโมเดลที่เก่งกว่า แล้วทำต่อเอง ถ้าเป็นงานเขียนโค้ด ที่ปรึกษาจะอ่านงานที่เสร็จให้อีกรอบก่อนส่งถึงคุณ ค่าใช้จ่ายขึ้นให้เห็นทุกครั้ง', 'The model you chose still does all the work. When it meets a hard point it asks a stronger model one question, then goes on. If the job is code, the advisor also reads the finished work before you get it. You see the cost every time.')}</p>
      <label class="advs-row"><span>${L4('ใช้ที่ปรึกษา', 'Use an advisor')}</span><span class="sw"><input type="checkbox" data-on ${advOn() ? 'checked' : ''}><span></span></span></label>
      <h4>${L4('ถามโมเดลไหน', 'Which model to ask')}</h4><div class="advs-l" role="radiogroup" aria-label="${L4('โมเดลที่ปรึกษา', 'Advisor model')}">${l.map(m => `<button type="button" role="radio" aria-checked="${m.id === cur?.id}" data-m="${m.id}">${vendorLogo(m.name, 'xs')}<span class="advs-n"><b data-notr>${esc(m.name)}</b><small>${m.est ? L4(`ประมาณ ${advMoney(m.est)} ต่อคำถาม`, `About ${advMoney(m.est)} per question`) : ADV.list ? '' : L4('กำลังคิดราคา…', 'Working out the cost…')}</small></span>${m.id === cur?.id ? ic('check', 'sm') : ''}</button>`).join('') || `<p class="advs-p">${ADV_WHY.plan()}</p>`}</div>
      <h4>${L4('ถามได้มากสุดต่อคำตอบ', 'Most questions per answer')}</h4><div class="v-seg" role="group" aria-label="${L4('จำนวนครั้ง', 'How many')}">${opts.map(([n, t]) => `<button type="button" data-n="${n}" aria-pressed="${n === advMax()}">${t}</button>`).join('')}</div>
      <p class="advs-p">${L4('อยากให้ถามก่อนเริ่มงาน พิมพ์ <code>/advisor</code> ตามด้วยงาน เช่น <code>/advisor ออกแบบระบบจองคิวที่กันจองซ้ำ</code>', 'To ask before the work starts, type <code>/advisor</code> and the task, for example <code>/advisor design a booking system that cannot double book</code>')}</p>`;
    };
    draw(); api('/advisors').then(r => { ADV.list = r; draw(); }).catch(() => { ADV.list ||= (me?.models || []).filter(m => advCan(m) && !m.locked); draw(); });
    const keep = sel => { draw(); box.querySelector(sel)?.focus({ preventScroll: true }); };
    box.addEventListener('change', e => { if (e.target.matches('[data-on]')) { advTurn(e.target.checked, true); keep('[data-on]'); } });
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.m) { advSet('advM', b.dataset.m); keep(`[data-m="${b.dataset.m}"]`); } else { advSet('advN', b.dataset.n); keep(`[data-n="${b.dataset.n}"]`); } ADV.live = null; advPaint(); });
  });
}
SLASH_BUILTIN.push({ name: 'advisor', get description() { return advOn() ? L4('เปิดอยู่: เลือกที่ปรึกษา จำนวนครั้ง หรือปิด', 'On: choose the model, how often, or turn it off') : L4('ให้โมเดลนี้ถามโมเดลที่เก่งกว่าเมื่อเจอจุดยาก', 'Let this model ask a stronger one on hard points'); }, run: advCmd });
document.addEventListener('click', e => { const b = e.target.closest?.('[data-adv]'); if (!b) return; e.preventDefault(); if (b.dataset.adv === 'off') { advTurn(false); document.querySelector('#t,#ct,#nt')?.focus({ preventScroll: true }); } else advSheet(); });
setInterval(() => { for (const e of document.querySelectorAll('.adv-s')) e.textContent = advSec(+e.dataset.t0); }, 1000);

// ---------- /ways <งาน>: ลองหลายทางแล้วเก็บทางที่เทสต์ผ่าน ----------
// ทำในเครื่องที่มีโปรเจกต์และรันเทสต์ได้: Kyber Cloud หรือแอปคอม (try_ways ใน desktop/deeptools.js) · ในแชตและหน้า Code บนเบราว์เซอร์ให้เลือกที่ทำงานก่อน ข้อความที่พิมพ์อยู่ครบ
SLASH_BUILTIN.push({ name: 'ways', cmd: true, as_text: true, content: '/ways ', get description() { return L4('บั๊กแก้ยาก: ลองแก้ 2 ถึง 4 ทาง รันเทสต์ทุกทาง เก็บทางที่ผ่าน', 'Hard bugs: try 2 to 4 fixes, test each one, keep the one that passes'); } });
// /goal <งาน>: ปรับจนถึงตัวเลขที่ตั้ง (reach_goal ใน desktop/goalloop.js) · ผู้ใช้เป็นคนตั้งว่าลองได้ไม่เกินกี่รอบ
SLASH_BUILTIN.push({ name: 'goal', cmd: true, as_text: true, content: '/goal ', get description() { return L4('ตั้งเป้าเป็นตัวเลข เช่น เปิดต่ำกว่า 1 วินาที: แก้ วัด เก็บรอบที่ดีที่สุด จนถึงเป้าหรือครบรอบที่คุณให้', 'Set a number to reach, such as opening in under 1 second: change, measure and keep the best round until it is there or your rounds are used up'); } });
const waysTo = u => { location.href = u; };
const wayPlaces = go => `<h4>${L4('เลือกที่ทำงานที่รันโปรเจกต์ได้', 'Choose a place that can run the project')}</h4><div class="advs-l">
    <button type="button" data-w="cloud">${ic('cloud', 'sm')}<span class="advs-n"><b>Kyber Cloud</b><small>${go.ok ? L4('ทำต่อได้แม้ปิดแอป', 'Goes on with the app closed') : L4('ต้องมีแพลนที่รวม Cloud', 'Needs a plan with Cloud')}</small></span></button>
    <button type="button" data-w="pc">${ic('laptop', 'sm')}<span class="advs-n"><b>${L4('แอปคอม', 'Desktop app')}</b><small>${go.pc ? L4('ใช้โฟลเดอร์ในเครื่องนี้', 'Uses a folder on this computer') : L4('โหลดแอปแล้วพิมพ์คำสั่งเดิมในโหมด Agent', 'Get the app, then type the same line in Agent mode')}</small></span></button></div>`;
/** ready = ตรวจและใส่ข้อความก่อนไป คืน false = ยังไปไม่ได้ */
const wayPick = (d, close, go, ready = () => true) => d.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => { if (!ready()) return; close(); if (b.dataset.w === 'cloud') return go.ok ? go.cloud() : waysTo('/plans'); if (go.pc) go.pc(); else waysTo('/#download'); }; });
const GOAL_CAP = /(?:ไม่เกิน|สูงสุด|at most|up to|max(?:imum)?)\s*(\d{1,2})\s*(?:รอบ|ครั้ง|rounds?|tries|times)/i;
function goalGo(text, go) {
  const x = /^\s*\/goal(?:\s+([\s\S]*))?$/i.exec(text); if (!x) return false; const had = (x[1] || '').trim(), cap = GOAL_CAP.exec(had), job = had.replace(GOAL_CAP, '').replace(/[\s·,]+$/, '');
  sheet(L4('ปรับจนถึงเป้า', 'Work until a number is reached'), `<form class="advs advs-g" novalidate><p class="advs-p">${L4('AI แก้ทีละอย่าง วัดผลจริงทุกรอบ เก็บรอบที่ดีที่สุด และคืนรอบที่แย่ลงหรือทำให้ของเดิมพัง หยุดเมื่อถึงเป้าหรือครบรอบที่คุณให้', 'The AI changes one thing at a time and measures every round. It keeps the best one, puts back what is worse or breaks something, and stops at the target or when your rounds are used up.')}</p>
    <label for="goal-t">${L4('อะไรต้องดีขึ้น และเป้าเป็นตัวเลขเท่าไร', 'What should get better, and to what number')}</label><textarea id="goal-t" rows="3" maxlength="2000" placeholder="${L4('เช่น หน้าแรกเปิดช้า ทำให้เปิดต่ำกว่า 1 วินาที', 'For example: the home page is slow, make it open in under 1 second')}">${esc(job)}</textarea><p class="advs-e" id="goal-e" role="alert" hidden></p>
    <label for="goal-n">${L4('ลองได้ไม่เกินกี่รอบ', 'The most rounds it may try')}</label><input id="goal-n" type="number" inputmode="numeric" min="1" max="30" step="1" value="${Math.min(30, Math.max(1, +cap?.[1] || 5))}"><p class="advs-p">${L4('ทุกรอบใช้ลิมิตของแพลน ตั้งมากก็ใช้มาก ครบแล้วหยุดเองและบอกผลทุกรอบ', 'Every round uses your plan limit, so more rounds use more. It stops by itself and shows the result of each one.')}</p>${wayPlaces(go)}</form>`,
  (d, close) => {
    const t = d.querySelector('#goal-t'), n = d.querySelector('#goal-n'), e = d.querySelector('#goal-e'), bad = (el, m) => { e.textContent = m; e.hidden = false; el.after(e); for (const x of [t, n]) x.toggleAttribute('aria-invalid', x === el); el.setAttribute('aria-describedby', 'goal-e'); el.focus(); return false; }; d.querySelector('form').addEventListener('submit', ev => ev.preventDefault());
    wayPick(d, close, go, () => { const v = t.value.trim().replace(/\s*\n\s*/g, ' '), r = Math.round(+n.value); if (!/[\d๐-๙]/.test(v)) return bad(t, v ? L4('ใส่เป้าเป็นตัวเลขด้วย เช่น ต่ำกว่า 1 วินาที หรือไม่เกิน 200 KB', 'Add the number to reach, such as under 1 second or at most 200 KB') : L4('บอกว่าอะไรต้องดีขึ้น และเป้าเท่าไร', 'Say what should get better and to what number')); if (!(r >= 1 && r <= 30)) return bad(n, L4('ตั้งได้ 1 ถึง 30 รอบ', 'Set 1 to 30 rounds')); go.put(`/goal ${v} · ${L4('ไม่เกิน', 'at most')} ${r} ${L4('รอบ', r === 1 ? 'round' : 'rounds')}`); return true; });
    if (!job) t.focus();
  });
  return true;
}
/** คืน true เมื่อเป็น /ways หรือ /goal และยังส่งจากที่นี่ไม่ได้ · go = { cloud, pc, ok, put } ปุ่มเปลี่ยนที่ทำงาน และวิธีใส่ข้อความกลับในช่อง */
function waysGo(text, go) {
  if (goalGo(String(text || ''), go)) return true; const x = /^\s*\/ways(?:\s+([\s\S]*))?$/i.exec(String(text || '')); if (!x) return false; if (!(x[1] || '').trim()) { toast(L4('พิมพ์งานต่อท้าย เช่น /ways แก้ตะกร้าที่ยอดรวมผิด', 'Add the task, for example /ways fix the wrong cart total'), 'bad'); return true; }
  sheet(L4('ลองหลายทาง', 'Try several ways'), `<div class="advs"><p class="advs-p">${L4('AI จะคิดวิธีแก้ 2 ถึง 4 แบบ ทำแต่ละแบบในสำเนาของโปรเจกต์ รันเทสต์ทุกแบบ แล้วเก็บแบบที่ผ่าน เหมาะกับบั๊กที่แก้แล้วยังไม่หาย และใช้โทเคนมากกว่าการแก้ทางเดียว', 'The AI works out 2 to 4 fixes, makes each one in a copy of the project, runs the tests on all of them and keeps the one that passes. Good for a bug that keeps coming back. It uses more tokens than a single fix.')}</p>
    ${wayPlaces(go)}</div>`, (d, close) => wayPick(d, close, go));
  return true;
}
