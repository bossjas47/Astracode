// Kyber V1 · ชิ้นงานตัวอย่าง (Artifacts) ทุกชิ้นกดใช้ได้จริง และมีหน้าตาของตัวเอง คนละโลกกัน
// วาดใน shadow root ที่กว้าง 360 แล้วย่อขึ้นกำแพง · ตอนเปิดใช้ขนาดจริง · v = เวอร์ชันที่กำลังดู
'use strict';
const ACSS0 = `*{box-sizing:border-box;margin:0}:host{display:block;container-type:inline-size}button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}ul,ol{list-style:none;padding:0}.pg{position:relative;overflow:hidden;font:400 16px/1.55 Mitr,Anuphan,sans-serif;font-variant-numeric:tabular-nums}:focus-visible{outline:3px solid currentColor;outline-offset:2px}output{display:block}`;

/* 1 เครื่องคิดกำไร: แก้วคือกราฟ แต่ละชั้นสูงตามเงินจริง */
const PROFIT = {
  css: `.pg{background:#eaf4bd;color:#23350f;padding:26px 24px 28px}h1{font-size:18px;font-weight:500;line-height:1.35}
.big{font-size:86px;font-weight:600;line-height:1;letter-spacing:-.035em;margin-top:4px}.big small{font-size:32px;letter-spacing:0;margin-inline-end:4px}
.mid{display:grid;gap:20px;margin-top:18px}.v2 .mid{grid-template-columns:112px minmax(0,1fr);gap:16px;align-items:end}
.cup{position:relative;height:216px;display:none}.v2 .cup{display:block}
.straw{position:absolute;left:60%;top:0;width:10px;height:150px;border-radius:5px;rotate:13deg;background:repeating-linear-gradient(#e2543a 0 13px,#fffdf0 13px 26px)}
.gl{position:absolute;inset:34px 0 0;clip-path:polygon(0 0,100% 0,84% 100%,16% 100%);background:#fffdf0;display:flex;flex-direction:column-reverse}
.gl i{display:grid;place-items:center;overflow:hidden;font-style:normal;font-size:14px;line-height:1;white-space:nowrap;transition:height .5s cubic-bezier(.3,1.35,.5,1)}
.gl .a{background:#f0862f}.gl .b{background:#f7dc7c}.gl .c{background:#b98a5c}.gl .d{background:#8cc63f;font-weight:600}
.slice{position:absolute;left:-7px;top:14px;width:46px;rotate:-18deg}
.row{display:flex;align-items:center;gap:4px;min-height:50px;border-top:1.5px solid #23350f22}.row:first-child{border:0}.row span{flex:1;min-width:0;font-size:14px;line-height:1.3;white-space:nowrap}.row i{display:block;width:11px;height:11px;border-radius:3px;margin-inline-end:7px;display:inline-block;vertical-align:-.05em}
.row b{min-width:42px;text-align:center;font-size:19px;font-weight:600}.row button{position:relative;width:32px;height:32px;border-radius:50%;background:#23350f;color:#eaf4bd}.row button::before,.row button.p::after{content:'';position:absolute;left:10px;right:10px;top:14.800px;height:2.4px;border-radius:2px;background:currentColor}.row button.p::after{rotate:90deg}
.day{margin-top:16px;font-size:16px;line-height:1.5}.day b{font-weight:600}
.cups{display:grid;grid-template-columns:repeat(20,1fr);gap:5px 4px;margin-top:10px}.cups i{aspect-ratio:.8;clip-path:polygon(0 0,100% 0,82% 100%,18% 100%);background:#8cc63f;transition:background .3s}.cups .r{background:#b98a5c}
@container (min-width:560px){.pg{padding:38px 44px 42px}.v2 .mid{grid-template-columns:210px 1fr;gap:44px}.cup{height:330px}.straw{height:230px;width:15px}.gl{inset:48px 0 0}.gl i{font-size:17px}.slice{width:72px;left:-10px;top:18px}.big{font-size:128px}.row{min-height:62px}.row span{font-size:18px}.row b{font-size:24px;min-width:64px}.row button{width:44px;height:44px}.row button::before,.row button.p::after{left:15px;right:15px;top:21px}.cups{grid-template-columns:repeat(30,1fr)}.day,h1{font-size:20px}}`,
  html: v => `<div class="${v > 1 ? 'v2' : ''}"><h1>${th('กำไรต่อแก้ว', 'Profit per cup')}</h1><output class="big"></output><div class="mid"><div class="cup"><span class="straw"></span><div class="gl"><i class="a"></i><i class="b"></i>${v > 2 ? '<i class="c"></i>' : ''}<i class="d"></i></div><svg class="slice" viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="22" fill="#f2c318"/><circle cx="23" cy="23" r="18" fill="#fff6c9"/><path d="M23 7v32M9 15l28 16M9 31l28-16" stroke="#f2c318" stroke-width="3"/></svg></div>
<div>${[['p', th('ราคา', 'Price')], ['a', th('วัตถุดิบ', 'Filling')], ['b', th('ค่าแก้ว', 'Cup')], ...v > 2 ? [['r', th('ค่าเช่า/วัน', 'Rent/day')], ['n', th('ขาย/วัน', 'Cups/day')]] : []].map(([k, l]) => `<div class="row"><span>${l}</span><button type="button" data-k="${k}" data-d="-1" aria-label="${th('ลด', 'Less')}: ${l}"></button><b data-o="${k}"></b><button type="button" class="p" data-k="${k}" data-d="1" aria-label="${th('เพิ่ม', 'More')}: ${l}"></button></div>`).join('')}</div></div>${v > 2 ? '<p class="day"></p>' : ''}${v > 3 ? '<div class="cups" aria-hidden="true"></div>' : ''}</div>`,
  run(r, v) {
    const s = { p: 45, a: 14, b: 4, r: 300, n: 60 }, by = { p: 1, a: 1, b: 1, r: 50, n: 5 }, q = x => r.querySelector(x), draw = () => {
      const m = s.p - s.a - s.b, rent = v > 2 ? s.r / s.n : 0, g = m - rent, be = m > 0 ? Math.ceil(s.r / m) : 0, h = (k, x, l) => { const e = q('.gl .' + k); if (!e) return; const pc = Math.max(0, x) / Math.max(1, s.p) * 100; e.style.height = pc + '%'; e.textContent = pc > 9 ? l : ''; };
      q('.big').innerHTML = `<small>฿</small>${Math.round(g * 10) / 10}`; for (const k in s) { const e = q(`[data-o=${k}]`); if (e) e.textContent = s[k]; } h('a', s.a, s.a); h('b', s.b, s.b); h('c', rent, Math.round(rent)); h('d', g, th('กำไร', 'profit'));
      if (v > 2) q('.day').innerHTML = v > 3 ? m > 0 && be <= s.n ? th(`<b>${be} แก้วแรกจ่ายค่าเช่า</b> ที่เหลือเป็นกำไรวันละ <b>฿${Math.round(g * s.n).toLocaleString('en-US')}</b>`, `<b>The first ${be} cups pay the rent.</b> The rest is <b>฿${Math.round(g * s.n).toLocaleString('en-US')}</b> a day.`) : th('ราคานี้ยังไม่คุ้มค่าเช่า', 'This price does not cover the rent yet.') : th(`วันละ <b>฿${Math.round(g * s.n).toLocaleString('en-US')}</b>`, `<b>฿${Math.round(g * s.n).toLocaleString('en-US')}</b> a day`);
      if (v > 3) q('.cups').innerHTML = Array.from({ length: Math.min(120, s.n) }, (_, i) => `<i${i < be ? ' class="r"' : ''}></i>`).join('');
    }; r.querySelectorAll('.row button').forEach(b => { b.onclick = () => { const k = b.dataset.k; s[k] = clamp(s[k] + b.dataset.d * by[k], k === 'n' ? 5 : 0, k === 'r' ? 3000 : 200); draw(); }; }); draw();
  },
};

/* 2 กราฟยอดขาย: ใช้สีของธีมที่เปิดอยู่ */
const CHART = {
  css: `:host{color:var(--ink)}.pg{background:var(--solid);padding:22px 18px 14px;font-family:var(--sans)}h1{font-size:19px;font-weight:600;line-height:1.35}p{font-size:14.5px;color:var(--muted);margin-bottom:8px}svg{display:block;max-width:100%}@container (min-width:560px){.pg{padding:34px 36px 26px}h1{font-size:26px}p{font-size:17px}}`,
  html: v => `<h1>${th('ยอดขาย 4 สัปดาห์', 'Four weeks of sales')}</h1><p>${v > 1 ? th('แก้วต่อสัปดาห์ มะนาวโซดาโตเร็วที่สุด', 'Cups a week. Lime soda grew fastest.') : th('แก้วต่อสัปดาห์', 'Cups a week')}</p><div class="c"></div>`,
  run(r) { const c = r.querySelector('.c'), draw = () => { const w = c.clientWidth; if (w) c.innerHTML = L === 'th' ? plot(w, .74, 420) : Object.entries({ 'ชาไทย': 'Thai tea', 'มะนาวโซดา': 'Lime soda', 'กาแฟเย็น': 'Iced coffee', 'โกโก้': 'Cocoa', 'สัปดาห์': 'Week' }).reduce((x, [a, b]) => x.replaceAll(a, b), plot(w, .74, 420)); }, o = new ResizeObserver(draw); o.observe(c); draw(); return () => o.disconnect(); },
};

/* 3 วงล้อสุ่มเมนู */
const DRINKS = [['ชาไทย', 'Thai tea'], ['มะนาวโซดา', 'Lime soda'], ['กาแฟเย็น', 'Iced coffee'], ['แตงโมปั่น', 'Melon'], ['โกโก้', 'Cocoa'], ['มะม่วงปั่น', 'Mango'], ['น้ำลำไย', 'Longan'], ['สตรอว์เบอร์รี', 'Berry']];
const WHEEL = {
  css: `.pg{background:#ff7a59;color:#3b1220;padding:26px 24px 26px;text-align:center}h1{font-size:25px;font-weight:600;line-height:1.3}
.w{position:relative;width:min(300px,100%);aspect-ratio:1;margin:18px auto 0}.w::before{content:'';position:absolute;left:50%;top:-9px;translate:-50% 0;border:13px solid transparent;border-top:21px solid #3b1220;border-bottom:0;z-index:2}
.d{position:absolute;inset:0;border-radius:50%;box-shadow:0 0 0 9px #3b1220;transition:rotate 3.4s cubic-bezier(.12,.72,.08,1)}.d.idle{animation:turn 70s linear infinite}@keyframes turn{to{rotate:360deg}}
.d span{position:absolute;left:50%;top:50%;width:50%;height:26px;margin-top:-13px;padding-inline:0 16px;transform-origin:0 50%;text-align:end;font-size:14.5px;line-height:26px;font-weight:500;white-space:nowrap}.d .l{color:#fff}
.go{position:absolute;inset:0;margin:auto;width:86px;height:86px;border-radius:50%;background:#3b1220;color:#ffe3b8;font-size:19px;font-weight:600;z-index:1;transition:scale .2s}.go:active{scale:.93}
output{min-height:34px;margin-top:20px;font-size:20px;font-weight:500;line-height:34px}@container (min-width:560px){.w{width:400px}.d span{font-size:18px}h1{font-size:34px}.pg{padding:38px}}@media (prefers-reduced-motion:reduce){.d.idle{animation:none}}`,
  html: v => { const l = DRINKS.slice(0, v > 1 ? 8 : 6), n = l.length, C = ['#fff1d0', '#ffc23d', '#fff1d0', '#1d6b4c']; return `<h1>${th('วันนี้ดันเมนูไหนดี', 'What do we push today?')}</h1><div class="w"><div class="d idle" style="background:conic-gradient(from ${-180 / n}deg,${l.map((_, i) => `${C[i % 4]} ${i * 360 / n}deg ${(i + 1) * 360 / n}deg`).join(',')})">${l.map((x, i) => `<span${i % 4 === 3 ? ' class="l"' : ''} style="rotate:${i * 360 / n - 90}deg">${th(...x)}</span>`).join('')}</div><button type="button" class="go">${th('หมุน', 'Spin')}</button></div><output role="status">${v > 1 ? th('ครั้งก่อนได้ มะนาวโซดา', 'Last time: lime soda') : ''}</output>`; },
  run(r, v) { const d = r.querySelector('.d'), o = r.querySelector('output'), n = v > 1 ? 8 : 6; let a = 0; r.querySelector('.go').onclick = () => { const i = Math.random() * n | 0; d.classList.remove('idle'); o.textContent = ''; a += 360 * 5 - ((a % 360) + i * 360 / n) % 360 + (Math.random() - .5) * 22; d.style.rotate = a + 'deg'; clearTimeout(r._t); r._t = setTimeout(() => { if (v > 1) o.textContent = th(...DRINKS[i]); }, calm.matches ? 60 : 3450); }; return () => clearTimeout(r._t); },
};

/* 4 ป้ายปิดร้าน: แตะแล้วแกว่ง */
const SIGN = {
  css: `.pg{background:#16407a;color:#16407a;padding:0 26px 40px;min-height:380px;display:grid;justify-items:center;align-content:center}.v1{align-content:center;padding-top:40px}
.nail{width:12px;height:12px;border-radius:50%;background:#f3c34a;margin-top:26px}.h{transform-origin:50% -52px;margin-top:52px;position:relative;width:100%;animation:sway 7s ease-in-out infinite}.h.hit{animation:swing 2.6s cubic-bezier(.3,.6,.4,1)}
@keyframes sway{50%{rotate:.8deg}0%,100%{rotate:-.8deg}}@keyframes swing{12%{rotate:9deg}32%{rotate:-7deg}52%{rotate:4deg}72%{rotate:-2deg}88%{rotate:1deg}}
.h svg{position:absolute;left:0;right:0;bottom:calc(100% - 8px);width:100%;height:62px;overflow:visible}.b{display:block;width:100%;border-radius:18px;background:#fff6df;padding:20px 20px 24px;text-align:center;line-height:1.1;box-shadow:0 18px 0 -8px #0d2b55}
.b b{display:block;white-space:nowrap;font-size:min(88px,27cqw);font-weight:600;letter-spacing:-.03em;color:#d8402a;line-height:1.05}.b span{display:block;font-size:30px;font-weight:600}.b small{display:block;margin-top:12px;font-size:17px;font-weight:400;line-height:1.45}.v1 .b{box-shadow:none}
@container (min-width:560px){.pg{min-height:520px}.h{width:440px}.b b{font-size:138px}.b span{font-size:46px}.b small{font-size:23px}}@media (prefers-reduced-motion:reduce){.h,.h.hit{animation:none}}`,
  html: v => { const b = v > 1 ? `<span>${th('ปิดร้าน', 'Closed')}</span><b>${th('3 วัน', '3 days')}</b><span>${th('เจอกันวันอังคาร', 'Back on Tuesday')}</span>${v > 2 ? `<small>${th('ฝนหยุดเร็ว เราเปิดเร็ว', 'If the rain stops early, so do we.')}</small>` : ''}` : `<span>${th('ร้านปิดสามวัน เปิดอีกทีวันอังคาร', 'Closed for three days, open again on Tuesday')}</span>`; return v > 2 ? `<i class="nail"></i><div class="h"><svg viewBox="0 0 300 62" preserveAspectRatio="none" aria-hidden="true"><path d="M24 62 150 2l126 60" fill="none" stroke="#f3c34a" stroke-width="3" vector-effect="non-scaling-stroke"/></svg><button type="button" class="b" aria-label="${th('แตะให้ป้ายแกว่ง', 'Tap to swing the sign')}">${b}</button></div>` : `<div class="v1" style="display:grid;width:100%"><div class="b">${b}</div></div>`; },
  run(r) { const h = r.querySelector('.h'); if (h) h.querySelector('button').onclick = () => { h.classList.remove('hit'); h.offsetWidth; h.classList.add('hit'); h.onanimationend = () => h.classList.remove('hit'); }; },
};

/* 5 จับเวลาอ่านหนังสือ: เทียนสั้นลงตามเวลา */
const CANDLE = {
  css: `.pg{background:#1b2147;color:#ffe7b8;padding:26px 24px 26px;text-align:center}h1{font-size:18px;font-weight:500}output{font-size:74px;font-weight:500;line-height:1.05;letter-spacing:-.03em}
.sc{position:relative;height:226px;margin:6px -24px 0;overflow:hidden}.sc::after{content:'';position:absolute;inset:auto 0 0;height:22px;background:#10142f}
.gw{position:absolute;left:50%;bottom:calc(var(--h) * var(--z,1) - 60px);width:340px;height:340px;translate:-50% 38%;background:radial-gradient(circle,#ffcf7a66,#ffcf7a00 62%);opacity:.35;transition:opacity .5s}.on .gw{opacity:1;animation:gl 2.3s ease-in-out infinite}
.cd{position:absolute;left:50%;bottom:22px;width:66px;height:calc(var(--h) * var(--z,1));translate:-50% 0;border-radius:14px 14px 0 0;background:linear-gradient(90deg,#f7dba0,#fff4d8 40%,#e7bf7c);transition:height 1s linear}.cd::before{content:'';position:absolute;left:50%;top:-11px;width:4px;height:13px;margin-left:-2px;border-radius:2px;background:#4b3a2a}
.fl{position:absolute;left:50%;top:-50px;width:26px;height:44px;margin-left:-13px;border-radius:50% 50% 50% 50%/66% 66% 34% 34%;background:radial-gradient(ellipse at 50% 78%,#fffbe8 18%,#ffcf5e 46%,#ff8a3c 82%);transform-origin:50% 100%;scale:.001;opacity:0;transition:scale .4s cubic-bezier(.3,1.5,.5,1),opacity .2s}.on .fl{scale:1;opacity:1;animation:fk 1.3s ease-in-out infinite}
@keyframes fk{0%,100%{transform:skewX(-2deg) scaleY(1)}35%{transform:skewX(4deg) scaleY(1.09)}70%{transform:skewX(-4deg) scaleY(.94)}}@keyframes gl{50%{opacity:.82}}
.r{display:flex;justify-content:center;gap:8px;margin-top:18px}.r button{min-height:46px;padding:0 24px;border-radius:23px;background:#ffe7b8;color:#1b2147;font-weight:600}.r button+button{background:#ffffff1c;color:#ffe7b8}
@container (min-width:560px){output{font-size:112px}.sc{height:330px;--z:1.7}.cd{width:96px}.gw{width:520px;height:520px}}@media (prefers-reduced-motion:reduce){.on .fl,.on .gw{animation:none}}`,
  html: v => `<div class="${v > 1 ? '' : 'plain'}"><h1>${th('อ่านให้จบเล่มนี้', 'Read until the candle ends')}</h1><output role="timer"></output>${v > 1 ? '<div class="sc"><i class="gw"></i><div class="cd"><i class="fl"></i></div></div>' : ''}<div class="r"><button type="button" class="s"></button><button type="button" class="z">${th('เริ่มใหม่', 'Reset')}</button></div></div>`,
  run(r, v, o) { let left = o.wall ? 872 : 1500, on = !!o.wall, id = 0; const q = x => r.querySelector(x), box = q('.pg'), draw = () => { q('output').textContent = `${String(left / 60 | 0).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`; box.classList.toggle('on', on); box.style.setProperty('--h', 26 + 122 * left / 1500 + 'px'); q('.s').textContent = on ? th('พัก', 'Pause') : th('เริ่มอ่าน', 'Start'); }, tick = () => { if (!r.host.isConnected) return clearInterval(id); if (on && left > 0) { left--; draw(); } }; if (!o.wall) id = setInterval(tick, 1000); q('.s').onclick = () => { on = !on; draw(); }; q('.z').onclick = () => { left = 1500; on = false; draw(); }; draw(); return () => clearInterval(id); },
};

/* 6 ทริปน่าน: แตะวัน จุดเดินไปตามทาง */
const NANT = [[[88, 158], [['วัดภูมินทร์', 'Wat Phumin'], ['พิพิธภัณฑ์น่าน', 'Nan National Museum'], ['เดินเล่นในเมือง', 'A walk in town']]], [[196, 118], [['ดอยเสมอดาว', 'Doi Samer Dao'], ['ฝนตก: พิพิธภัณฑ์กับร้านกาแฟ', 'If it rains: the museum and a café']]], [[292, 72], [['บ่อเกลือ', 'Bo Kluea salt wells'], ['ซื้อเกลือกลับบ้าน', 'Take some salt home']]]];
const TRIP = {
  css: `.pg{background:#fbead2;color:#1f3f35}svg{display:block;width:100%}.t{padding:22px 24px 0}h1{font-size:26px;font-weight:600;line-height:1.25}.ds{display:flex;gap:6px;padding:16px 24px 0}.ds button{flex:1;min-height:44px;border-radius:14px;background:#1f3f3514;font-weight:500;font-size:15px}.ds [aria-pressed=true]{background:#1f3f35;color:#fbead2}
ul{padding:12px 24px 26px}li{padding:11px 0;border-top:1.5px solid #1f3f3522;font-size:17px;line-height:1.45}li:first-child{border:0;font-weight:600;font-size:20px}.pin{transition:translate .8s cubic-bezier(.3,1.25,.5,1)}.v1 svg{display:none}
@container (min-width:560px){.pg>div{display:grid;grid-template-columns:1.25fr 1fr;grid-template-rows:auto auto 1fr}.pg>div svg{grid-row:1/4;height:100%;object-fit:cover}h1{font-size:32px}}`,
  html: v => `<div class="${v > 1 ? '' : 'v1'}"><svg viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#f6c69b" d="M0 0h360v220H0z"/><circle cx="286" cy="44" r="22" fill="#fff3d6"/><path fill="#b9cfae" d="M0 104c40-26 74-34 118-10s66-28 112-34 82 14 130-6v166H0z"/><path fill="#7fa98a" d="M0 142c52-24 92-8 138-14s74-34 126-30 66 8 96-8v130H0z"/><path fill="#3f7560" d="M0 182c44-18 104-22 158-10s92-22 202-20v68H0z"/><path d="M88 158C120 176 150 96 196 118s56-6 96-46" fill="none" stroke="#fff8ea" stroke-width="3.500" stroke-dasharray="1 9" stroke-linecap="round"/>${NANT.map(([[x, y]]) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff8ea"/>`).join('')}<g class="pin"><path d="M0-34c10 0 17 7 17 16C17-6 0 0 0 0s-17-6-17-18c0-9 7-16 17-16z" fill="#d8402a"/><circle cy="-18" r="6" fill="#fff8ea"/></g></svg><div class="t"><h1>${th('น่าน 3 วัน 2 คืน', 'Three days in Nan')}</h1></div><div class="ds">${[1, 2, 3].map(d => `<button type="button" data-d="${d - 1}">${th('วันที่ ' + d, 'Day ' + d)}</button>`).join('')}</div><ul></ul></div>`,
  run(r) { const set = i => { r.querySelectorAll('.ds button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); r.querySelector('.pin').style.translate = `${NANT[i][0][0]}px ${NANT[i][0][1] - 4}px`; r.querySelector('ul').innerHTML = NANT[i][1].map(x => `<li>${th(...x)}</li>`).join(''); }; r.querySelectorAll('.ds button').forEach((b, i) => { b.onclick = () => set(i); }); set(0); },
};

/* หน้าเว็บงานวิ่ง (ใช้ในหน้าเว็บของฉัน) */
const RUNP = {
  css: `.pg{background:#ffb03b;color:#4a1608;min-height:100%}.k{position:relative;overflow:hidden}.k svg{display:block;width:100%;aspect-ratio:1.5}.b{padding:26px 26px 40px}h1{font-size:clamp(36px,11cqw,84px);font-weight:600;line-height:1.12;letter-spacing:-.02em;text-wrap:balance}p{font-size:19px;margin-top:10px}.go{display:inline-block;margin-top:20px;padding:14px 28px;border-radius:99px;background:#4a1608;color:#ffe2b0;font-size:19px;font-weight:600}.f{display:grid;grid-template-columns:repeat(3,1fr);margin-top:30px;border-top:2px solid #4a1608}.f b{display:block;font-size:30px;font-weight:600;padding-top:12px}.f span{font-size:15px}@container (min-width:700px){.pg{display:grid;grid-template-columns:1fr 1fr;align-items:center}.k svg{aspect-ratio:.86}.b{padding:50px}}`,
  html: v => `<div class="k">${THUMB.run}</div><div class="b"><h1>${th('วิ่งรอบหมู่บ้าน', 'Run round the village')}</h1><p>${th('อาทิตย์ 17 มกราคม เริ่ม 6 โมงเช้า', 'Sunday 17 January, 6 am')}</p><button type="button" class="go">${th('สมัครฟรี', 'Join for free')}</button>${v > 1 ? `<div class="f"><div><b>5</b><span>${th('กิโลเมตร', 'km')}</span></div><div><b>2</b><span>${th('จุดน้ำ', 'water stops')}</span></div><div><b>120</b><span>${th('เสื้อ', 'shirts')}</span></div></div>` : ''}</div>`,
};

/* รายการ: k = แชตที่ทำชิ้นนี้ · v = เวอร์ชันจากเก่าไปใหม่ พร้อมสิ่งที่เปลี่ยน */
const ART0 = () => [
  { id: 'profit', a: PROFIT, n: ['เครื่องคิดกำไรต่อแก้ว', 'Profit per cup'], when: ['วันนี้', 'today'], k: 'c9', v: [['ช่องกรอก 3 ช่อง', 'Three numbers in, one out'], ['วาดแก้วให้เห็นต้นทุน', 'Costs drawn as a cup'], ['รวมค่าเช่าต่อวัน', 'Daily rent added'], ['นับแก้วที่จ่ายค่าเช่า', 'Cups that pay the rent']], on: true, lock: 0, tok: 'k7m2q9' },
  { id: 'sales', a: CHART, n: ['กราฟยอดขาย', 'Sales chart'], when: ['วันนี้', 'today'], k: 'talk', v: [['กราฟเส้น 4 เมนู', 'Four lines'], ['บอกว่าเมนูไหนโต', 'Names the winner']] },
  { id: 'wheel', a: WHEEL, n: ['สุ่มเมนูแนะนำ', 'Menu wheel'], when: ['เมื่อวาน', 'yesterday'], k: 'c9', v: [['วงล้อ 6 เมนู', 'Six drinks'], ['8 เมนู บอกผลใต้ล้อ', 'Eight drinks and a result']] },
  { id: 'sign', a: SIGN, n: ['ป้ายปิดร้าน', 'Closed sign'], when: ['20 ธ.ค.', '20 Dec'], k: 'c3', v: [['ข้อความล้วน', 'Text only'], ['ตัวเลขใหญ่', 'Big number'], ['แขวนกับตะปู แตะแล้วแกว่ง', 'Hangs from a nail and swings']], on: true, lock: 2, tok: 'p4x8wd' },
  { id: 'candle', a: CANDLE, n: ['เทียนอ่านหนังสือ', 'Reading candle'], when: ['18 ธ.ค.', '18 Dec'], k: 'c8', v: [['นาฬิกา 25 นาที', 'A 25 minute timer'], ['เทียนสั้นลงตามเวลา', 'A candle that burns down']] },
  { id: 'trip', a: TRIP, n: ['ทริปน่าน 3 วัน', 'Three days in Nan'], when: ['15 ธ.ค.', '15 Dec'], k: 'c5', v: [['รายการต่อวัน', 'A list for each day'], ['เพิ่มแผนที่กับแผนวันฝน', 'A map and a rain plan']] },
];
let ART = ART0(); const artOf = id => ART.find(a => a.id === id);
function putArt(host, a, v, o = {}) { // วางลงกรอบ · เรียกซ้ำเพื่อเปลี่ยนเวอร์ชัน
  const r = host.shadowRoot || host.attachShadow({ mode: 'open' }); r._off?.(); r.innerHTML = `<style>${ACSS0}${a.css}</style><div class="pg" lang="${L}">${a.html(v)}</div>`; r._off = a.run?.(r, v, o) || null; return r;
}
