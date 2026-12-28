// ตรวจงานก่อนจบ (/check): เปิดแล้วโมเดลอีกตัวอ่านคำขอกับงานที่เสร็จ เจอจุดผิด = โมเดลที่เลือกแก้แล้วให้ตรวจซ้ำ · ฝั่งเซิร์ฟเวอร์: src/checker.js
// จุดที่น่าจะเกิดซ้ำเสนอเป็นกฎใต้คำตอบ เก็บแล้ว AI อ่านทุกครั้ง แม้ปิดการตรวจงาน (src/workrules.js)
/* global me, L4, api, esc, ic, sheet, toast, vendorLogo, SLASH_BUILTIN, isUncen, advGet, advSet, advMoney, advPaint, WK_REG, wkNo, wkLog, wkOf, send, codeSend, cwSend, cwChips, vslug, md, IDE, chat */
const CHK = { off: '', used: 0, list: null, rules: null, no: [], max: 40, wait: null, edit: null };
const chkOn = () => advGet('chk') === '1';
/** กฎเดียวกับ RANK · familyOf · canCheck ใน src/checker.js (tests/checker.test.mjs เทียบให้) */
const CHK_RANK = [/\b6\.2 sol\b/i, /\bhaiku 5\.5\b/i, /\bsonnet 5\.6\b/i, /\bdeepseek\b.*1214/i, /\bsol\b/i, /\bsonnet\b/i, /\bopus\b|\bastra\b/i, /\bgemini\b/i, /\bgrok\b/i];
const CHK_FAMILY = [['claude', /claude|opus|sonnet|haiku/i], ['gpt', /gpt|\b(?:sol|astra|luna)\b/i], ['gemini', /gemini/i], ['deepseek', /deepseek/i], ['grok', /grok/i], ['qwen', /qwen/i]];
const chkFam = m => CHK_FAMILY.find(([, re]) => re.test(m?.name || ''))?.[0] || String(m?.name || '').split(' ')[0].toLowerCase();
const chkRank = m => { const i = CHK_RANK.findIndex(re => re.test(m.name)); return i < 0 ? CHK_RANK.length : i; };
const chkCan = (m, main) => !!m && !['image', 'embedding', 'video', 'audio', 'tts'].includes(m.provider) && !isUncen(m) && chkRank(m) < CHK_RANK.length && !/\b(?:lite|fast)\b/i.test(m.name) && (!main?.name || chkFam(m) !== chkFam(main) || chkRank(main) === CHK_RANK.length);
const chkSorted = main => (me?.models || []).filter(m => chkCan(m, main) && !m.locked).sort((a, b) => chkRank(a) - chkRank(b));
const chkPick = main => { const l = chkSorted(main), id = +advGet('chkM'); return l.find(m => m.id === id) || l[0] || null; };
/** ส่งไปกับคำขอ · more = หน้า Code สั่งทำต่อเอง: นับการตรวจรวมทั้งงาน */
const chkBody = more => { if (!more) CHK.used = 0; CHK.off = ''; return chkOn() ? { id: +advGet('chkM') || 0, ...(CHK.used && { used: CHK.used }) } : undefined; };
const CHK_WHY = {
  uncen: () => L4('ใช้กับโมเดล Uncen ไม่ได้', 'Not available for Uncen models'), kind: () => L4('ไม่ใช้ตอนสร้างภาพ', 'Not used when making pictures'),
  plan: () => L4('แพลนนี้ไม่มีโมเดลอื่นที่ตรวจได้', 'Your plan has no other model that can check'), limit: () => L4('ลิมิตเต็ม พักการตรวจไว้ก่อน', 'Limit reached, checks are paused'),
};
/** ปุ่มเหนือช่องพิมพ์: ใครตรวจ · แตะ = ตั้งค่า */
function chkBar(m) {
  if (!chkOn()) return '';
  const auto = !m || m.id === 'auto', why = auto ? '' : isUncen(m) ? 'uncen' : m.provider === 'image' ? 'kind' : CHK.off, a = why ? null : chkPick(auto ? null : m), off = why || (a ? '' : 'plan');
  const t = off ? (CHK_WHY[off] || (() => L4('ตอนนี้ไม่มีโมเดลมาตรวจ', 'No model can check right now')))() : auto ? L4('ตรวจงานก่อนส่ง', 'Check before finishing') : L4(`ตรวจโดย <b data-notr>${esc(a.name)}</b>`, `Checked by <b data-notr>${esc(a.name)}</b>`);
  return `<span class="chkb" data-st="${off ? 'off' : 'on'}"><button type="button" class="chkb-m" data-chk="open" aria-haspopup="dialog">${ic('shield', 'sm')}<span>${t}</span></button><button type="button" class="chkb-x" data-chk="off" aria-label="${L4('ปิดการตรวจงาน', 'Turn the check off')}">${ic('x', 'sm')}</button></span>`;
}
const chkPaint = () => { advPaint(); if (typeof cwChips === 'function') cwChips(); }; // ปุ่มเหนือช่องพิมพ์ของ Chat, Code และ Kyber Cloud
function chkTurn(on, quiet) { advSet('chk', on ? '1' : '0'); CHK.off = ''; chkPaint(); if (!quiet) toast(on ? L4('เปิดตรวจงานแล้ว งานถัดไปจะมีโมเดลอีกตัวตรวจก่อนส่งให้คุณ', 'Check is on. A second model reads the next piece of work before you get it') : L4('ปิดการตรวจงานแล้ว', 'Check is off'), on ? 'ok' : ''); }
function chkCmd() { if (chkOn()) return chkSheet(); if (!chkSorted().length) return toast(CHK_WHY.plan(), 'bad'); chkTurn(true); }
/** ข้อความที่กำลังจะส่งเป็นคำสั่ง /check (ทำให้แล้ว ไม่ต้องส่ง) */
function chkTake(text) { const x = /^\/check(?:\s+(on|off|เปิด|ปิด))?$/i.exec(String(text || '').trim()); if (!x) return false; if (/^(?:off|ปิด)$/i.test(x[1] || '')) chkTurn(false); else chkCmd(); return true; }
/** เหตุการณ์จากเซิร์ฟเวอร์ระหว่างตอบ */
function chkEvent(d) {
  if (d.checker) { const off = d.checker.off || ''; if (off !== CHK.off) { CHK.off = off; for (const e of document.querySelectorAll('.chkb')) if (off) { e.dataset.st = 'off'; e.querySelector('.chkb-m span').textContent = (CHK_WHY[off] || CHK_WHY.plan)(); } } }
  if (d.step?.k === 'chk' && d.step.st && d.step.st !== 'run') CHK.used++;
}

// ---------- การ์ดใต้คำตอบ ----------
/** งานของ Agent (แอปคอม · Kyber Cloud) เก็บขั้นตอนอีกแบบ: ผลตรวจเป็นขั้น name 'check' (desktop/agent.js) */
const chkAg = m => !!(m.agent || m.cloud || m.cw), chkWork = m => !chkAg(m) ? wkOf(m) || [] : (m.steps || []).map(s => s.name === 'check' ? { ...s, k: 'chk' } : /^(?:edit_file|write_file|multi_edit|apply_patch|change_all|make_document|bash|script)$/.test(s.name) ? { k: 'edit', st: s.st } : null).filter(Boolean);
/** เหตุการณ์ type 'check' จาก Agent → ขั้นตอนใน list (รอบเดียวกันแทนตัวที่กำลังตรวจ) */
const chkRow = d => ({ name: 'check', id: d.id, st: d.st, app: d.app, n: d.n, again: d.again, rule: d.rule, r: d.r, b: d.b, pct: d.pct });
function chkStep(list, d) { const s = chkRow(d), i = list.findLastIndex(x => x.name === 'check' && x.id === d.id && x.st === 'run'); if (i < 0) list.push(s); else if (d.st === 'off') list.splice(i, 1); else list[i] = s; }
const chkSay = s => s.st === 'run' ? L4(`${s.app} กำลังตรวจงาน${s.again ? 'ซ้ำ' : ''}…`, `${s.app} is checking the work${s.again ? ' again' : ''}…`) : s.st === 'bad' ? L4(`${s.app} ตรวจไม่สำเร็จ`, `${s.app}: the check did not work`) : s.n ? L4(`${s.app} ตรวจพบ ${s.n} จุด`, `${s.app} found ${s.n} ${s.n === 1 ? 'fault' : 'faults'}`) : L4(`${s.app} ตรวจแล้ว ไม่พบจุดผิด`, `${s.app} found no faults`);
/** ส่งไปกับงานของแอปคอม: ใครตรวจ และกฎที่เก็บไว้ (โหลดไม่ได้ = ทำงานต่อโดยไม่มีกฎ) */
async function chkAgent(m) { if (isUncen(m)) return {}; const a = chkOn() ? chkPick(m) : null, r = await chkRules().catch(() => []); return { ...(a && { checker: { model: vslug(a), name: a.name } }), rules: r.filter(x => !x.pid).map(x => x.text) }; }
const chkSteps = m => chkWork(m).filter(s => s.k === 'chk' && s.st !== 'run' && s.st !== 'off');
const chkKey = t => String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const chkPid = () => typeof IDE === 'object' && IDE?.pid && document.querySelector('#cmsgs') ? IDE.pid : null;
/** กฎที่ยังไม่ได้ตอบ: เคยเก็บหรือเคยบอกว่าไม่ต้อง = ไม่ถามอีก */
function chkOffer(m) {
  const r = chkSteps(m).find(s => s.rule)?.rule; if (!r) return '';
  if (!CHK.rules) { chkRules().then(() => document.querySelectorAll(`.chkc[data-m="${wkNo(m)}"]`).forEach(e => chkRedraw(e, m))).catch(() => {}); return ''; }
  const k = chkKey(r); return CHK.no.some(x => chkKey(x) === k) || CHK.rules.some(x => chkKey(x.text) === k) || m._rule ? '' : r;
}
function chkCard(m) {
  const l = chkSteps(m); if (!l.length) return '';
  const good = l.filter(s => s.st === 'ok'), first = good[0], last = good.at(-1), tail = l.at(-1), n = last?.n || 0, twice = good.length > 1, sum = k => chkWork(m).reduce((a, s) => a + (s.k === 'chk' || s.k === 'mend' ? s[k] || 0 : 0), 0), pts = k => L4(`${k} จุด`, `${k} ${k === 1 ? 'fault' : 'faults'}`);
  const w = chkWork(m), mended = !!n && w.slice(w.findIndex(s => s.k === 'chk' && s.id === last.id) + 1).some(s => s.k === 'mend' ? s.n : /^(?:edit|write|page|file|del|all)$/.test(s.k) && s.st === 'ok'); // แก้หลังการตรวจครั้งสุดท้ายหรือยัง
  const st = !last || mended ? 'none' : n ? 'left' : 'ok';
  const say = !last ? L4('ตรวจไม่สำเร็จ งานนี้ยังไม่ได้ตรวจ', 'The check did not work, so this was not checked') : mended ? L4(`พบ ${pts(n)} แก้แล้ว แต่ยังไม่ได้ตรวจซ้ำ`, `Found ${pts(n)} and fixed, not checked again yet`)
    : !n ? twice && first.n ? L4(`พบ ${pts(first.n)} แก้ครบแล้ว`, `Found ${pts(first.n)}, all fixed`) : L4('ตรวจแล้ว ไม่พบจุดผิด', 'Checked, no faults found') : twice ? L4(`แก้แล้ว ยังเหลือ ${pts(n)}`, `Fixed, ${pts(n)} left`) : L4(`พบ ${pts(n)} ยังไม่ได้แก้`, `Found ${pts(n)}, not fixed yet`);
  const by = L4(`โดย ${esc(tail.app || '')}`, `By ${esc(tail.app || '')}`), cost = advMoney({ b: sum('b'), pct: sum('pct') }), rule = chkOffer(m), no = wkNo(m);
  return `<div class="chkc" data-m="${no}" data-st="${st}"><button type="button" class="wk-adv" ${chkAg(m) ? 'data-chk="see"' : `data-wk="${no}" data-wks="${tail.id}"`}><span class="advb-i">${ic(st === 'ok' ? 'shield' : 'alert', 'sm')}</span><span class="wk-m"><b>${say}</b><small data-notr>${[by, cost].filter(Boolean).join(' · ')}</small></span>${ic('right', 'sm')}</button>${st === 'left' ? `<div class="chkc-a"><button type="button" class="v-btn" data-chk="fix">${L4('แก้จุดที่เหลือ', 'Fix what is left')}</button></div>` : ''}${rule ? chkAsk(rule) : ''}</div>`;
}
const chkAsk = r => `<div class="chkc-r" role="group" aria-label="${L4('เสนอกฎ', 'Suggested rule')}"><p>${L4('ครั้งหน้าให้ AI จำไว้ไหม', 'Should the AI remember this next time?')}</p><p class="chkc-q" data-notr>${esc(r)}</p><div class="chkc-a"><button type="button" class="v-btn ink" data-chk="keep">${L4('จำไว้', 'Remember')}</button><button type="button" class="v-btn" data-chk="word">${L4('แก้คำก่อน', 'Edit first')}</button><button type="button" class="v-btn" data-chk="skip">${L4('ไม่ต้อง', 'No')}</button></div></div>`;
function chkRedraw(el, m) { const t = document.createElement('template'); t.innerHTML = chkCard(m); if (t.content.firstElementChild) el.replaceWith(t.content.firstElementChild); }
/** สิ่งที่ผู้ตรวจเขียนไว้ในงานของ Agent (แชตปกติเปิดในแผ่นขั้นตอนของคำตอบ) */
const chkSee = m => sheet(L4('ผลการตรวจ', 'What the check found'), '<div class="advs">' + chkSteps(m).map(s => `<section class="chks-s"><h4>${esc(chkSay(s))}</h4>${s.n && s.r ? `<div class="msg"><div class="b" data-notr>${md(s.r)}</div></div>` : ''}</section>`).join('') + '</div>');
async function chkFix(m) { // ส่งจุดที่ยังเหลือกลับให้โมเดลแก้ต่อ เป็นข้อความที่ผู้ใช้เห็น
  if (!chkAg(m)) await wkLog(m); const s = chkSteps(m).at(-1), r = s?.r || m._log?.[s?.id]?.r; if (!r) return toast(L4('โหลดรายการที่ตรวจพบไม่ได้ ลองใหม่อีกครั้ง', 'Could not load what the check found. Try again'), 'bad');
  const own = { own: true, text: `${L4('แก้จุดที่ผู้ตรวจยังพบอยู่', 'Fix what the check still finds')}\n\n${r}`, block: '' }; if (m.agent || m.cw) { const t = document.querySelector(m.cw ? '#cwt' : '#t'); if (!t) return; t.value = own.text; return m.cw ? cwSend() : send(); }
  return chkPid() ? codeSend(own) : send({ own });
}

// ---------- กฎที่เก็บไว้ ----------
const chkGot = r => { CHK.rules = r.rules || []; CHK.no = r.no || []; CHK.max = r.max || 40; return CHK.rules; };
const chkRules = () => CHK.rules ? Promise.resolve(CHK.rules) : CHK.wait ||= api('/rules').then(chkGot).finally(() => { CHK.wait = null; });
const chkSave = async (text, project, no) => chkGot(await api('/rules', { method: 'POST', body: { text, ...(project && { project }), ...(no && { st: 'no' }) } }));
async function chkAnswer(b, m, act) {
  const el = b.closest('.chkc'), box = b.closest('.chkc-r'), rule = chkSteps(m).find(s => s.rule)?.rule, pid = chkPid();
  if (act === 'word') { box.innerHTML = `<form class="chkc-f"><label>${L4('กฎที่จะให้จำ', 'The rule to remember')}<textarea name="text" rows="3" maxlength="200" required>${esc(rule)}</textarea></label><div class="chkc-a"><button class="v-btn ink">${L4('จำไว้', 'Remember')}</button><button type="button" class="v-btn" data-chk="back">${L4('ยกเลิก', 'Cancel')}</button></div></form>`; box.querySelector('textarea').focus(); return; }
  if (act === 'back') return chkRedraw(el, m);
  b.disabled = true;
  try {
    const text = act === 'form' ? box.querySelector('textarea').value.trim() : rule; await chkSave(text, pid, act === 'skip'); m._rule = 1; if (act === 'form' && chkKey(text) !== chkKey(rule)) chkSave(rule, 0, true).catch(() => {});
    box.outerHTML = act === 'skip' ? '' : `<p class="chkc-ok" role="status">${ic('check', 'sm')}<span>${pid ? L4('จำไว้แล้ว ใช้กับโปรเจกต์นี้', 'Saved for this project') : L4('จำไว้แล้ว ใช้กับทุกงาน', 'Saved for all work')}</span><button type="button" class="linkish" data-chk="open">${L4('ดูกฎทั้งหมด', 'See all rules')}</button></p>`;
  } catch (x) { b.disabled = false; toast(x.message, 'bad'); }
}

// ---------- แผ่นตั้งค่า ----------
function chkSheet() {
  CHK.edit = null;
  sheet(L4('ตรวจงานก่อนส่ง', 'Check before finishing'), '<div class="advs chks"></div>', d => {
    const box = d.querySelector('.chks'), pid = chkPid(), draw = () => {
      const sel = document.querySelector('#cmodel,#model')?.value, main = (me?.models || []).find(m => String(m.id) === sel) || null, l = CHK.list || chkSorted(), id = +advGet('chkM'), best = chkPick(main), rules = CHK.rules;
      const row = (v, on, logo, name, sub) => `<button type="button" role="radio" aria-checked="${on}" data-m="${v}">${logo}<span class="advs-n"><b>${name}</b><small>${sub}</small></span>${on ? ic('check', 'sm') : ''}</button>`;
      const price = m => m.est ? L4(`ประมาณ ${advMoney(m.est)} ต่อการตรวจหนึ่งครั้ง`, `About ${advMoney(m.est)} per check`) : CHK.list ? '' : L4('กำลังคิดราคา…', 'Working out the cost…'), known = l.some(m => m.id === id);
      box.innerHTML = `<p class="advs-p">${L4('งานเสร็จแล้ว โมเดลอีกตัวจะอ่านคำขอของคุณเทียบกับงาน ถ้าเจอจุดผิด โมเดลที่คุณเลือกจะแก้ แล้วให้ตรวจซ้ำ การตรวจใช้ลิมิตเพิ่ม และบอกค่าใช้จ่ายใต้คำตอบทุกครั้ง ข้อความทักทายหรือคำตอบสั้น ๆ จะไม่ถูกตรวจ', 'When the work is done, another model reads your request next to it. If it finds a fault, the model you chose fixes it and the work is checked again. Checks use extra limit, and the cost is shown under every answer. Greetings and short answers are not checked.')}</p>
      <label class="advs-row"><span>${L4('ตรวจงานก่อนส่งให้ฉัน', 'Check work before I get it')}</span><span class="sw"><input type="checkbox" data-on ${chkOn() ? 'checked' : ''}><span></span></span></label>
      <h4>${L4('ให้โมเดลไหนตรวจ', 'Which model checks')}</h4><div class="advs-l" role="radiogroup" aria-label="${L4('โมเดลที่ตรวจ', 'Checking model')}">${l.length ? row(0, !known, ic('sparkles', 'sm'), L4('เลือกให้อัตโนมัติ', 'Choose for me'), best ? L4(`ตอนนี้ใช้ <span data-notr>${esc(best.name)}</span>`, `Uses <span data-notr>${esc(best.name)}</span> now`) : L4('เลือกตัวที่เหมาะกับโมเดลที่ทำงาน', 'Picked to suit the model at work')) + l.map(m => row(m.id, m.id === id, vendorLogo(m.name, 'xs'), `<span data-notr>${esc(m.name)}</span>`, main && !chkCan(m, main) ? L4('ค่ายเดียวกับโมเดลที่ทำงานอยู่ จะใช้ตัวอื่นแทน', 'Same maker as the model at work, so another one is used') : price(m))).join('') : `<p class="advs-p">${CHK_WHY.plan()}</p>`}</div>
      <h4>${L4('กฎที่ให้จำ', 'Rules to remember')}</h4><p class="advs-p">${L4('เมื่อผู้ตรวจเจอเรื่องที่น่าจะเกิดซ้ำ จะถามคุณใต้คำตอบว่าให้จำไหม กฎที่เก็บไว้ AI อ่านทุกครั้ง แม้ปิดการตรวจงาน (ยกเว้นโมเดล Uncen)', 'When the check meets something likely to happen again, it asks under the answer whether to remember it. The AI reads these rules every time, also with the check off (not Uncen models).')}</p>
      ${rules ? `<ul class="chks-l">${rules.map(r => r.id === CHK.edit ? `<li><form class="chkc-f" data-id="${r.id}"><textarea name="text" rows="3" maxlength="200" required aria-label="${L4('แก้กฎ', 'Edit the rule')}">${esc(r.text)}</textarea><div class="chkc-a"><button class="v-btn ink">${L4('บันทึก', 'Save')}</button><button type="button" class="v-btn" data-r="stop">${L4('ยกเลิก', 'Cancel')}</button></div></form></li>`
        : `<li data-id="${r.id}"><div><span data-notr>${esc(r.text)}</span><small>${r.pid ? L4(`เฉพาะโปรเจกต์ <span data-notr>${esc(r.project || '')}</span>`, `Only <span data-notr>${esc(r.project || 'one project')}</span>`) : L4('ทุกงาน', 'All work')}</small></div><button type="button" class="advb-x" data-r="edit" aria-label="${L4('แก้กฎนี้', 'Edit this rule')}">${ic('pen', 'sm')}</button><button type="button" class="advb-x" data-r="del" aria-label="${L4('ลบกฎนี้', 'Delete this rule')}">${ic('trash', 'sm')}</button></li>`).join('')}</ul>
        ${rules.length < CHK.max ? `<form class="chks-a" data-new><input name="text" maxlength="200" required autocomplete="off" aria-label="${L4('กฎใหม่', 'New rule')}" placeholder="${pid ? L4('เพิ่มกฎให้โปรเจกต์นี้', 'Add a rule for this project') : L4('เช่น ราคาทุกตัวรวม VAT แล้ว', 'For example: every price includes VAT')}"><button class="v-btn">${L4('เพิ่ม', 'Add')}</button></form>` : `<p class="advs-p">${L4(`ครบ ${CHK.max} ข้อแล้ว ลบข้อที่ไม่ใช้ก่อนเพิ่ม`, `All ${CHK.max} rules are used. Delete one to add another`)}</p>`}` : `<p class="advs-p" role="status">${CHK.fail ? L4('โหลดกฎไม่ได้ ปิดแล้วเปิดหน้านี้ใหม่', 'Could not load the rules. Close and open this again') : L4('กำลังโหลดกฎ…', 'Loading the rules…')}</p>`}`;
    };
    const keep = sel => { draw(); box.querySelector(sel)?.focus({ preventScroll: true }); };
    CHK.fail = false; draw(); api('/checkers').then(r => { CHK.list = r; draw(); }).catch(() => { CHK.list ||= chkSorted(); draw(); }); CHK.rules = null; chkRules().then(draw, () => { CHK.fail = true; draw(); });
    box.addEventListener('change', e => { if (e.target.matches('[data-on]')) { chkTurn(e.target.checked, true); keep('[data-on]'); } });
    box.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.m) { advSet('chkM', b.dataset.m); chkPaint(); return keep(`[data-m="${b.dataset.m}"]`); }
      const id = +b.closest('[data-id]')?.dataset.id; if (b.dataset.r === 'edit') { CHK.edit = id; draw(); const t = box.querySelector('.chks-l textarea'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
      if (b.dataset.r === 'stop') { CHK.edit = null; keep(`[data-id="${id}"] [data-r=edit]`); }
      if (b.dataset.r === 'del') { b.disabled = true; try { chkGot(await api('/rules/' + id, { method: 'DELETE' })); toast(L4('ลบกฎแล้ว', 'Rule deleted'), 'ok'); keep('.chks-a input'); } catch (x) { b.disabled = false; toast(x.message, 'bad'); } }
    });
    box.addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, id = +f.dataset.id, text = f.elements.text.value.trim(), b = f.querySelector('button:not([type])'); if (!text) return; b.disabled = true;
      try { if (id) { chkGot(await api('/rules/' + id, { method: 'PUT', body: { text } })); CHK.edit = null; keep(`[data-id="${id}"] [data-r=edit]`); } else { await chkSave(text, pid); keep('.chks-a input'); } } catch (x) { b.disabled = false; toast(x.message, 'bad'); }
    });
    box.addEventListener('keydown', e => { if (e.key === 'Escape' && CHK.edit) { e.stopPropagation(); const id = CHK.edit; CHK.edit = null; keep(`[data-id="${id}"] [data-r=edit]`); } });
  });
}
SLASH_BUILTIN.push({ name: 'check', get description() { return chkOn() ? L4('เปิดอยู่: เลือกโมเดลที่ตรวจ ดูกฎที่เก็บไว้ หรือปิด', 'On: choose the checking model, see saved rules, or turn it off') : L4('ให้โมเดลอีกตัวตรวจงานก่อนส่งให้คุณ', 'Let a second model check the work before you get it'); }, run: chkCmd });
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-chk]'); if (!b) return; e.preventDefault(); const act = b.dataset.chk;
  if (act === 'off') { chkTurn(false); return document.querySelector('#t,#ct,#nt,#cwt')?.focus({ preventScroll: true }); } if (act === 'open') return chkSheet();
  const m = WK_REG.get(+b.closest('.chkc')?.dataset.m); if (!m) return; if (act === 'fix') chkFix(m); else if (act === 'see') chkSee(m); else chkAnswer(b, m, act);
});
document.addEventListener('submit', e => { const f = e.target.closest?.('.chkc .chkc-f'); if (!f) return; e.preventDefault(); const m = WK_REG.get(+f.closest('.chkc').dataset.m); if (m) chkAnswer(f.querySelector('button:not([type])'), m, 'form'); });
