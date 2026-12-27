/* global L4, S4, api, chat, curMode, esc, md, send, toast, V1 */
// การ์ดติวสอบในแชต (คู่กับ src/quiz.js): ถามทีละข้อ กดตอบแล้วตรวจทันที จบรอบบอกเรื่องที่ยังอ่อนและวันที่จะทบทวน
// โหลดเมื่อแชตมี [[qz:…]] (chat.js: qzCheck) · คำตอบและคะแนนอยู่ที่เซิร์ฟเวอร์ แชตวาดใหม่หรือเปิดเครื่องอื่นก็ต่อจากเดิม
window.QZ = (() => {
  const S = new Map(), AZ = 'กขคงจฉ', ic = n => V1.icon(n, 18); // S: เลขชุด → { d ข้อมูล, at ข้อที่เปิดอยู่ }
  const day = t => new Date(t).toLocaleDateString(L4('th-TH', 'en-GB'), { day: 'numeric', month: 'short' });
  const first = d => { const i = d.it.findIndex(x => x.ok === undefined); return i < 0 ? d.it.length : i; };
  const draw = id => { const s = S.get(id); if (s) document.querySelectorAll(`.qz[data-qz="${id}"]`).forEach(el => { el.innerHTML = s.err ? `<p class="qz-note" role="alert">${esc(s.err)}</p>` : html(s); el.dataset.on = '1'; if (s.d?.nx && el.nextElementSibling?.dataset.qz !== s.d.nx) { el.insertAdjacentHTML('afterend', `<div class="qz" data-qz="${s.d.nx}"></div>`); load(s.d.nx); } }); };
  const from = x => x.src ? `<small class="qz-src">${ic('filetext')}<span>${esc(x.src.file)}${x.src.page ? L4(` · หน้า ${x.src.page}`, ` · page ${x.src.page}`) : ''}<q>${esc(x.src.quote || '')}</q></span></small>` : '';
  function ask(x, busy) {
    const done = x.ok !== undefined, seen = x.v !== undefined; if (x.c) return `<div class="qz-c">${x.c.map((c, k) => `<button type="button" data-qzv="${k}" ${done || busy ? 'disabled' : ''} class="${done && k === x.a ? 'good' : done && k === x.v ? 'bad' : ''}"><i>${AZ[k]}</i><span>${md(c)}</span>${done && k === x.a ? `<em>${ic('check')}${L4('คำตอบที่ถูก', 'Right answer')}</em>` : done && k === x.v ? `<em>${ic('x')}${L4('ที่คุณเลือก', 'Your answer')}</em>` : ''}</button>`).join('')}</div>`;
    if (!seen) return `<form class="qz-f"><label class="sr-only" for="qz-in">${L4('คำตอบ', 'Answer')}</label><input id="qz-in" autocomplete="off" placeholder="${L4('พิมพ์คำตอบ', 'Type your answer')}" maxlength="300"><button class="v-btn ink" ${busy ? 'disabled' : ''}>${L4('ตรวจ', 'Check')}</button></form>`;
    return `<dl class="qz-o"><div><dt>${L4('คุณตอบ', 'You wrote')}</dt><dd>${esc(x.v || L4('ไม่ได้ตอบ', 'nothing'))}</dd></div><div><dt>${L4('เฉลย', 'Answer')}</dt><dd>${md(x.a)}</dd></div></dl>${done ? '' : `<p class="qz-note">${L4('เทียบกับเฉลยแล้วตรงกันไหม', 'Does yours match the answer?')}</p><div class="qz-b"><button type="button" class="v-btn" data-qzs="0">${L4('ยังไม่ตรง', 'Not quite')}</button><button type="button" class="v-btn ink" data-qzs="1">${L4('ตรง', 'It matches')}</button></div>`}`;
  }
  function end(d) {
    const u = d.sum, n = d.it.length, bad = d.it.filter(x => !x.ok).length, weak = u.topics.filter(t => t.pct < 80), next = u.due ? L4(`มี ${u.due} ข้อที่ควรทบทวนตอนนี้`, `${u.due} due for review now`) : u.fresh ? L4(`ยังมีข้อใหม่อีก ${u.fresh} ข้อ`, `${u.fresh} new questions left`) : u.next ? L4(`ทบทวนครั้งต่อไป ${day(u.next)}`, `Next review ${day(u.next)}`) : '';
    return `<p class="qz-sc"><b>${d.ok}/${n}</b><span>${L4('ข้อที่ถูกในรอบนี้', 'right in this round')}</span></p>
      <ul class="qz-t">${(weak.length ? weak : u.topics).slice(0, 4).map(t => `<li><span>${esc(t.t)}</span><i style="--p:${t.pct}%"></i><b>${t.pct}%</b></li>`).join('')}</ul>
      <p class="qz-note">${weak.length ? L4('เรื่องที่ควรอ่านเพิ่มอยู่บนสุด', 'The topic to read again is at the top') : L4('ทุกเรื่องถูกตั้งแต่ 80% ขึ้นไป', 'Every topic is at 80% or more')}${next ? ' · ' + next : ''}${u.exam ? L4(` · สอบวันที่ ${day(u.exam)}`, ` · exam on ${day(u.exam)}`) : ''}</p>
      <div class="qz-b">${bad ? `<button type="button" class="v-btn" data-qzteach>${L4(`สอนข้อที่ผิด ${bad} ข้อ`, `Explain the ${bad} I got wrong`)}</button>` : ''}<button type="button" class="v-btn ink" data-qznext>${L4('ทำรอบต่อไป', 'Next round')}</button></div>`.replace(d.nx ? / data-qznext/ : /$^/, ' disabled');
  }
  function html(s) {
    const { d } = s, n = d.it.length, x = d.it[s.at], done = x?.ok !== undefined;
    return `<header><span class="ak-ic">${ic('book')}</span><b>${esc(d.name)}</b><small aria-live="polite">${x ? L4(`ข้อ ${s.at + 1} จาก ${n}`, `${s.at + 1} of ${n}`) : L4('จบรอบแล้ว', 'Round finished')}</small></header>
      <nav aria-label="${L4('ข้อในรอบนี้', 'Questions in this round')}">${d.it.map((q, k) => `<button type="button" data-qzi="${k}" class="${q.ok === true ? 'good' : q.ok === false ? 'bad' : ''}" ${k === s.at ? 'aria-current="true"' : ''} ${q.ok === undefined && k !== first(d) && k !== s.at ? 'disabled' : ''} aria-label="${L4(`ข้อ ${k + 1}`, `Question ${k + 1}`)}${q.ok === true ? L4(' ถูก', ', right') : q.ok === false ? L4(' ผิด', ', wrong') : ''}"></button>`).join('')}</nav>
      ${x ? `<div class="qz-q"><small>${esc(x.t)}</small>${md(x.q)}</div>${ask(x, s.busy)}${done ? `<div class="qz-w ${x.ok ? 'good' : 'bad'}" role="status"><b>${ic(x.ok ? 'check' : 'x')}${x.ok ? L4('ถูก', 'Right') : L4('ยังไม่ถูก', 'Not right')}${x.due ? `<small>${x.ok ? L4(`เจอกันอีกครั้ง ${day(x.due)}`, `Back on ${day(x.due)}`) : L4('จะถามซ้ำรอบหน้า', 'Comes back next round')}</small>` : ''}</b>${x.why ? md(x.why) : ''}${from(x)}</div><div class="qz-b"><button type="button" class="v-btn ink" data-qzgo>${s.at + 1 < n ? L4('ข้อต่อไป', 'Next question') : L4('ดูผลรอบนี้', 'See the result')}</button></div>` : ''}` : end(d)}`;
  }
  async function load(id) { if (S.has(id)) return draw(id); S.set(id, { d: null }); try { const d = await api('/quiz/' + id); S.set(id, { d, at: first(d) }); } catch (x) { S.set(id, { err: x.message }); setTimeout(() => S.delete(id), 4e3); } draw(id); }
  const paint = () => document.querySelectorAll('.qz[data-qz]:not([data-on])').forEach(el => { const s = S.get(el.dataset.qz); if (!s) load(el.dataset.qz); else if (s.d || s.err) draw(el.dataset.qz); });
  async function reply(id, el, body) { // ตรวจที่เซิร์ฟเวอร์ แล้ววาดผลของข้อเดิม
    const s = S.get(id); if (!s?.d || s.busy) return; s.busy = true; el.querySelectorAll('[data-qzv], [data-qzs], .qz-f button').forEach(b => { b.disabled = true; });
    try { s.d = await api('/quiz/' + id, { method: 'POST', body: { i: s.at, ...body } }); } catch (x) { toast(x.message, 'bad'); } s.busy = false; draw(id); el.querySelector('[data-qzgo], .qz-b .ink')?.focus({ preventScroll: true });
  }
  const say = text => { if (chat.busy) return toast(L4('รอคำตอบนี้ให้จบก่อน', 'Wait for this answer to finish')); const t = document.querySelector('#t'); if (!t || curMode() !== 'chat') return; t.value = text; t.dispatchEvent(new Event('input', { bubbles: true })); send(); };
  document.addEventListener('submit', e => { const f = e.target.closest('.qz-f'); if (!f) return; e.preventDefault(); const el = f.closest('.qz'), v = f.querySelector('input').value.trim(); if (v) reply(el.dataset.qz, el, { v }); });
  document.addEventListener('click', async e => {
    const b = e.target.closest('.qz button'); if (!b || b.type === 'submit') return; const el = b.closest('.qz'), id = el.dataset.qz, s = S.get(id); if (!s?.d) return;
    if (b.dataset.qzv) return reply(id, el, { v: +b.dataset.qzv }); if (b.dataset.qzs) return reply(id, el, { self: b.dataset.qzs === '1' });
    if (b.dataset.qzi) { s.at = +b.dataset.qzi; return draw(id); }
    if ('qzgo' in b.dataset) { const later = s.d.it.findIndex((x, k) => k > s.at && x.ok === undefined); s.at = later >= 0 ? later : first(s.d); draw(id); el.querySelector('[data-qzv], .qz-f input, [data-qznext]')?.focus({ preventScroll: true }); return; }
    if ('qzteach' in b.dataset) return say(L4('ช่วยสอนข้อที่ตอบผิดในรอบนี้ให้เข้าใจ พร้อมตัวอย่าง:\n', 'Teach me the questions I got wrong in this round, with an example:\n') + s.d.it.filter(x => !x.ok).slice(0, 8).map((x, k) => `${k + 1}. ${x.q}\n${L4('ตอบ', 'Mine')}: ${x.c ? x.c[x.v] ?? '-' : x.v} · ${L4('เฉลย', 'Answer')}: ${x.c ? x.c[x.a] : x.a}${x.src ? ` (${x.src.file}${x.src.page ? L4(` หน้า ${x.src.page}`, ` page ${x.src.page}`) : ''})` : ''}`).join('\n'));
    if ('qznext' in b.dataset) { b.disabled = true; try { const d = await api(`/quiz/${id}/next`, { method: 'POST' }); S.set(d.id, { d, at: first(d) }); s.d.nx = d.id; draw(id); const to = el.nextElementSibling; to.querySelector('[data-qzv], .qz-f input')?.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } catch (x) { toast(x.message, 'bad'); b.disabled = false; } }
  });
  return { paint };
})();
