// /autocompact: ผู้ใช้ตั้งเองว่าแชตยาวถึงกี่ context แล้วให้สรุปส่วนเก่า (แนะนำ 400k กดตกลงได้เลย) · ฝั่งเซิร์ฟเวอร์: compactSet ใน src/core.js, compact ใน src/ai.js
// โหลดเมื่อเรียกใช้ (app.js: acJs) จากคำสั่งในช่องพิมพ์ หน้า Context และหน้าตั้งค่า
/* global me, L4, api, esc, sheet, toast, acK */
window.ACOMP = (() => {
  const REC = 400e3, MIN = 50e3, MAX = 1e6, STEPS = [100e3, 200e3, 400e3, 800e3], UNIT = { k: 1e3, พัน: 1e3, หมื่น: 1e4, แสน: 1e5, m: 1e6, ล้าน: 1e6 };
  /** "400k" "0.5m" "200,000" "4 แสน" · เลขไม่มีหน่วยไม่เกิน 1000 = พัน · อ่านไม่ออก = NaN */
  const parse = s => { const x = /^([\d,]*\.?\d+)\s*(k|m|พัน|หมื่น|แสน|ล้าน)?\s*(?:tokens?|context|โทเคน)?$/i.exec(String(s || '').trim()); if (!x) return NaN; const n = parseFloat(x[1].replace(/,/g, '')); return Math.round(n * (x[2] ? UNIT[x[2].toLowerCase()] : n <= 1000 ? 1e3 : 1)); };
  const ok = n => n >= MIN && n <= MAX, range = () => L4('ใส่ได้ตั้งแต่ 50k ถึง 1M', 'Choose from 50k to 1M');
  const state = () => me.auto_compact === false ? L4('ตอนนี้ปิดอยู่', 'Off right now') : me.compact_at ? L4(`ตอนนี้ย่อที่ ${acK(me.compact_at)}`, `Now shortens at ${acK(me.compact_at)}`) : L4('ตอนนี้ใช้ค่าปกติ ย่อเมื่อคุยเกิน 20 ข้อความ', 'Now on the standard setting: shortens after 20 messages');
  async function save(body, say) {
    await api('/me', { method: 'PUT', body }); if ('compact_at' in body) { me.compact_at = body.compact_at || 0; me.auto_compact = true; } else me.auto_compact = body.auto_compact;
    toast(say, 'ok'); document.dispatchEvent(new CustomEvent('compactset'));
  }
  const set = n => save({ compact_at: n }, L4(`ตั้งแล้ว จะย่อแชตเมื่อ context ถึง ${acK(n)}`, `Set. Chats shorten when the context reaches ${acK(n)}`));
  const off = () => save({ auto_compact: false }, L4('ปิดการย่อแชตอัตโนมัติแล้ว', 'Chats no longer shorten by themselves'));
  const normal = () => save({ compact_at: null }, L4('กลับไปใช้ค่าปกติแล้ว', 'Back to the standard setting'));
  const bad = x => toast(x.message, 'bad');
  /** arg = ข้อความหลังคำสั่ง · ctx = { model, used } ของแชตที่เปิดอยู่ */
  function run(arg = '', ctx = {}) {
    const t = arg.trim(); if (!t) return open(ctx);
    if (/^(?:off|ปิด)$/i.test(t)) return off().catch(bad); if (/^(?:default|normal|ปกติ|ค่าปกติ)$/i.test(t)) return normal().catch(bad); if (/^(?:on|เปิด)$/i.test(t)) return set(me.compact_at || REC).catch(bad);
    const n = parse(t); if (ok(n)) return set(n).catch(bad); toast(range(), 'bad'); open(ctx);
  }
  function open({ model: m = null, used = 0 } = {}) {
    let n = me.compact_at || REC; const win = (m?.ctx_k > 0 ? m.ctx_k : 128) * 1e3, text = m && m.id !== 'auto' && m.provider !== 'image', est = new Map();
    sheet(L4('ย่อแชตอัตโนมัติ', 'Shorten long chats'), `<div class="acs"><p class="advs-p">${L4('พอแชตยาวถึงจำนวนนี้ ระบบจะสรุปส่วนเก่าให้แล้วคุยต่อได้เลย ข้อความเดิมยังอยู่ในแชตครบ', 'When a chat reaches this size, the older part is summed up and you go on. Every message stays in the chat.')}</p>
      <form class="acs-f"><label class="acs-n"><span>${L4('ย่อเมื่อ context ถึง', 'Shorten at')}</span><span class="acs-v"><input name="n" inputmode="decimal" autocomplete="off" maxlength="7" aria-describedby="acsi"><b aria-hidden="true">k</b></span></label>
      <div class="v-seg" role="group" aria-label="${L4('จำนวน context', 'Context size')}">${STEPS.map(x => `<button type="button" data-n="${x}">${acK(x)}${x === REC ? `<small>${L4('แนะนำ', 'Best')}</small>` : ''}</button>`).join('')}</div>
      <div class="acs-i" id="acsi" role="status"></div><button class="btn blue acs-go"></button></form>
      <div class="acs-o"><span data-st></span><button type="button" data-do="normal">${L4('ใช้ค่าปกติ', 'Use standard')}</button><button type="button" data-do="off">${L4('ปิด', 'Turn off')}</button></div></div>`, (d, close) => {
      const f = d.querySelector('form'), box = f.elements.n, info = d.querySelector('.acs-i'), go = d.querySelector('.acs-go'); let t = 0;
      const lines = () => {
        if (!ok(n)) return `<p class="acs-bad">${range()}</p>`; const top = Math.round(win * 0.75), e = est.get(n), out = [];
        if (text && n > top) out.push(L4(`<span data-notr>${esc(m.name)}</span> รับได้ ${acK(win)} จึงย่อที่ ${acK(top)}`, `<span data-notr>${esc(m.name)}</span> holds ${acK(win)}, so it shortens at ${acK(top)}`));
        else if (e?.pct > 0) out.push(L4(`ตอนแชตยาวเท่านี้ หนึ่งข้อความใช้ลิมิตราว ${e.pct}% กับ <span data-notr>${esc(e.name)}</span>`, `At this size one message uses about ${e.pct}% of your limit with <span data-notr>${esc(e.name)}</span>`));
        out.push(n > REC ? L4('ตั้งสูงขึ้น AI จำรายละเอียดได้มากขึ้น แต่ยิ่งคุยนานยิ่งช้าลงและกินลิมิตมากขึ้น', 'Higher keeps more detail, but late messages get slower and use more of your limit') : n < 200e3 ? L4('ตั้งต่ำประหยัดลิมิต แต่ AI จะลืมรายละเอียดช่วงต้นเร็วขึ้น', 'Lower saves your limit, but the AI loses early details sooner') : L4('AI จำรายละเอียดช่วงต้นได้นาน และยังเหลือที่ให้งานใหญ่', 'The AI keeps early details for long and still has room for long work'));
        if (used > 0) out.push(L4(`แชตนี้ใช้อยู่ ${acK(used)}`, `This chat is at ${acK(used)}`)); return out.map(x => `<p>${x}</p>`).join('');
      };
      const draw = typed => {
        if (!typed) box.value = String(Math.round(n / 100) / 10); info.innerHTML = lines(); go.disabled = !ok(n); go.textContent = ok(n) ? me.compact_at === n && me.auto_compact !== false ? L4(`ใช้ ${acK(n)} ต่อ`, `Keep ${acK(n)}`) : L4(`ใช้ ${acK(n)}`, `Use ${acK(n)}`) : L4('ใช้จำนวนนี้', 'Use this size');
        for (const b of d.querySelectorAll('[data-n]')) b.setAttribute('aria-pressed', String(+b.dataset.n === n)); d.querySelector('[data-st]').textContent = state();
        d.querySelector('[data-do=normal]').hidden = !me.compact_at && me.auto_compact !== false; d.querySelector('[data-do=off]').hidden = me.auto_compact === false;
        clearTimeout(t); const at = n; if (text && ok(at) && at <= win * 0.75 && !est.has(at)) t = setTimeout(() => api(`/estimate?model_id=${m.id}&at=${at}`).then(r => { est.set(at, r); if (n === at) info.innerHTML = lines(); }).catch(() => {}), typed ? 400 : 0);
      };
      const act = async p => { go.disabled = true; try { await p; close(); } catch (x) { bad(x); draw(true); } };
      box.oninput = () => { const v = box.value.trim(); n = /^[\d.]+$/.test(v) ? Math.round(parseFloat(v) * 1e3) : parse(v); draw(true); };
      f.onsubmit = e => { e.preventDefault(); if (ok(n)) act(set(n)); else box.focus(); };
      d.querySelector('.v-seg').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { n = +b.dataset.n; draw(); } };
      d.querySelector('.acs-o').onclick = e => { const b = e.target.closest('[data-do]'); if (b) act(b.dataset.do === 'off' ? off() : normal()); };
      draw();
    });
  }
  return { run, open, parse };
})();
