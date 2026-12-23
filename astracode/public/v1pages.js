/* Kyber V1 · หน้าแรกและหน้าเข้าสู่ระบบ (โหลดเมื่อเปิดหน้านั้น ผ่าน v1Need ใน app.js)
   หน้าแรก = ตัวสินค้า: ช่องถามจริงอยู่ข้างล่างตลอด โฮโลแกรมไล่โลโก้ทุกค่าย แล้วกลายเป็นตัวแทนของหัวข้อที่กำลังอ่าน */
/* global V1, DOTS, L4, api, app, page, me, esc, num, money, toCur, curSign, usdRate, getCur, fmtPlanPrice, SHOWCASE, FAQ, k4i, k4Art, k4Head, k4Foot, k4Desk, k4Cur, k4Faq, k4Bind, k4Logo, k4Xf, k4RoundX, k4Per, k4Href, k4Amt, k4Lim, k4PromoNote, k4NoDl, bindInstall, auth, when, go */
'use strict';
window.V1P = (() => {
  const L = L4, vi = V1.icon, q = (s, r = app) => r.querySelector(s), qa = (s, r = app) => [...r.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)'), nap = ms => new Promise(r => setTimeout(r, ms));
  // หนึ่งคำถามทั่วไป = อ่าน 2,000 token (ครึ่งหนึ่งเคยอ่านแล้ว) ตอบ 500 token
  const askCost = m => (1000 * m.in + 1000 * (+m.cache > 0 ? m.cache : m.in) + 500 * m.out) / 1e6;
  const fmtAsk = v => '฿' + (v >= .1 ? v.toFixed(2) : v >= .01 ? v.toFixed(3) : v.toFixed(4));
  const seen = (el, fn, at = .35) => { if (!el) return; const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); fn(); } }, { threshold: at }); o.observe(el); };

  // ── หัวข้อที่ 1: แถบ effort ──
  const LV = ['instant', 'low', 'medium', 'high', 'max'], LVN = { instant: ['Instant', 'ตอบเลย ใช้น้อยที่สุด', 'Answers at once, uses the least'], low: ['Low', 'คิดนิดหน่อย', 'Thinks a little'], medium: ['Medium', 'พอดีสำหรับงานทั่วไป', 'Right for most work'], high: ['High', 'คิดหลายขั้น เหมาะกับงานยาก', 'Several steps, for hard work'], max: ['Max', 'คิดลึกที่สุด ใช้มากที่สุด', 'Thinks deepest, uses the most'] };
  const thinkHTML = () => `<div class="v-you"><div class="v-bub">${L('ต้นทุนชาไทยขึ้นจาก 18 เป็น 21 บาท ขายแก้วละ 45 วันละ 80 แก้ว ควรขึ้นราคาไหม', 'Our Thai tea now costs ฿21 a cup to make, up from ฿18. We sell 80 a day at ฿45. Should we raise the price?')}</div></div>
    <div class="v-effort"><div class="dial" id="hDial" role="slider" tabindex="0" aria-label="Effort" aria-valuemin="0" aria-valuemax="4"><canvas></canvas></div><div class="v-marks">${LV.map(l => `<button type="button" data-lv="${l}" aria-pressed="false">${LVN[l][0]}</button>`).join('')}</div></div><p class="v-lvn" aria-live="polite"></p>
    <div class="v-lvs">${[
      `<p>${L('ควรขึ้น กำไรหายไปแก้วละ 3 บาท ลองขยับเป็น 49 บาท', 'Yes. You now lose ฿3 on every cup. Try ฿49.')}</p>`,
      `<p>${L('ที่ 49 บาท กำไรต่อแก้วเพิ่มจาก 24 เป็น 28 บาท', 'At ฿49 the profit goes from ฿24 to ฿28 a cup.')}</p>`,
      `<table class="v-mini"><thead><tr><th>${L('ราคา', 'Price')}</th><th>${L('กำไรต่อแก้ว', 'Per cup')}</th><th>${L('ต่อวันที่ 80 แก้ว', 'Per day at 80 cups')}</th></tr></thead><tbody><tr><td>45</td><td>24</td><td>1,920</td></tr><tr class="hit"><td>49</td><td>28</td><td>2,240</td></tr><tr><td>55</td><td>34</td><td>2,720</td></tr></tbody></table>`,
      `<p>${L('ถ้าลูกค้าหายไปบ้าง ขายได้ตั้งแต่ <b>69 แก้วต่อวัน</b> ก็ยังกำไรมากกว่าไม่ขึ้นราคา', 'Some customers may leave. Sell at least <b>69 cups a day</b> and you still earn more than now.')}</p>`,
      `<p>${L('ทางที่เสี่ยงน้อย: ขึ้นเฉพาะแก้วใหญ่ก่อน 2 สัปดาห์ จดจำนวนแก้วทุกวัน ถ้าต่ำกว่า 69 แก้วติดกัน 3 วัน กลับไปราคาเดิม', 'The careful way: raise only the large cup for two weeks and count every day. Below 69 three days in a row, go back.')}</p>`].map(x => `<div class="v-lvp"><div>${x}</div></div>`).join('')}</div>`;

  // ── หัวข้อที่ 3: ทีม Dex แบ่งงาน แล้วหยุดถามก่อนเรื่องสำคัญ ──
  const TEAM = [['crystal', '#ff7a45', 'Lead', 'วางแผน แบ่งงาน', 'Plans and splits the work', 1.2], ['cat', '#58b7ff', 'Rae', 'เช็กราคาเค้กร้านใกล้ ๆ', 'Checks cake prices nearby', 4.6], ['fox', '#ff7aa2', 'Fin', 'ทำโปสเตอร์', 'Makes the poster', 5.2], ['ghost', '#d98cff', 'Nok', 'เขียนแคปชัน 3 แบบ', 'Writes three captions', 2.1], ['screen', '#3fd6a0', 'Pim', 'ใส่เมนูใหม่ในเว็บ', 'Adds it to the site', 5.3]];
  let run = 0; const X = { at: 0, end: '' };
  function team() {
    const h = q('#hTeam'); if (!h) return; const cap = 40, sum = { yes: 18.4, no: 14.2 }[X.end] ?? TEAM.reduce((s, d, i) => s + (i < X.at || (i === 4 && X.at === 4) ? d[5] : 0), 0);
    h.innerHTML = `<b class="v-tt">${L('เปิดตัวเค้กมะม่วงเสาร์นี้', 'Launch the mango cake this Saturday')}</b><ol>${TEAM.map(([g, c, n, th, en], i) => { const s = X.end || i < X.at ? 'done' : i === X.at ? i === 4 ? 'ask' : 'now' : 'wait'; return `<li data-s="${s}"><span class="v-face">${DOTS.face(DOTS.FACES[g] ? g : 'crystal', c, s === 'now' ? 'work' : 'still')}</span><span class="tx">${L(th, en)}<small>${n}</small></span><span class="end">${s === 'now' ? '<canvas class="dstrip" data-dots="strip" data-v="high" aria-hidden="true"></canvas>' : s === 'done' ? vi('check', 17) : s === 'ask' ? '<i class="v-reddot"></i>' : ''}</span></li>`; }).join('')}</ol>
      <p class="v-tsum"><span>${L('ใช้ไป', 'Spent')} <b>฿${sum.toFixed(2)}</b></span><span>${L(`จากเพดาน ฿${cap}`, `of a ฿${cap} cap`)}</span></p>${V1.bar(sum / cap)}`;
    const a = q('#hAsk'); a.hidden = !(X.end || X.at >= 4); a.innerHTML = X.end ? `<p class="v-okd">${vi(X.end === 'yes' ? 'check' : 'file', 20)}<span>${X.end === 'yes' ? L('เผยแพร่แล้ว ย้อนกลับได้ทุกเมื่อ', 'Published. You can go back any time.') : L('เก็บเป็นร่าง ลูกค้ายังไม่เห็น', 'Kept as a draft. Customers see nothing yet.')}</span></p><button type="button" class="v-btn" data-hx="again">${vi('refresh', 17)}${L('ดูอีกครั้ง', 'Watch again')}</button>`
      : `<div class="v-askt"><b>${L('Pim ขออนุญาต', 'Pim asks first')}</b><span>${L('เผยแพร่เว็บบ้านสวนฉบับใหม่ ลูกค้าเห็นทันทีหลังอนุมัติ', 'Publish the new version of the café site. Customers see it right after you approve.')}</span></div><div class="v-duo"><button type="button" class="v-btn ink" data-hx="yes">${L('อนุมัติ', 'Approve')}</button><button type="button" class="v-btn" data-hx="no">${L('ไม่อนุมัติ', 'Decline')}</button></div>`;
    window.DOTS?.mount?.(h);
  }
  async function play() { const k = ++run; X.at = 1; X.end = ''; team(); while (X.at < 4) { await nap(calm.matches ? 30 : 1300); if (k !== run || !q('#hTeam')) return; X.at++; team(); H.fig?.(); } }

  // ── หัวข้อที่ 4: แพลน 1 จุด = โควตา Free ทั้งเดือน ──
  const planRows = plans => `<ul class="v-prow">${plans.map(p => { const x = Math.round(k4Xf(p)) || 1, n = Math.min(x, 180); return `<li><a href="${k4Href(p)}"><b>${esc(p.name)}</b><span class="pr">${fmtPlanPrice(p.price > 0 ? k4Amt(p) : 0)}${p.price > 0 ? `<small>${k4Per(p)}</small>` : ''}</span><span class="v-cells" aria-hidden="true">${'<i></i>'.repeat(n)}</span><small class="v-lim">${p.price > 0 ? k4Lim(p) || esc(p.compare || '') : L('โควตาฟรีทุกเดือน', 'A free quota every month')}</small></a></li>`; }).join('')}</ul>`;

  // ── หัวข้อที่ 5: เปลี่ยนบรรทัดเดียว ──
  const API = 'https://kyber.hypatir.dev', SNIP = { Python: ['from openai import OpenAI', '', 'client = OpenAI(', `»    base_url="${API}/v1",`, '    api_key="YOUR_KEY",', ')'], JavaScript: ['import OpenAI from "openai";', '', 'const client = new OpenAI({', `»  baseURL: "${API}/v1",`, '  apiKey: "YOUR_KEY",', '});'], 'Claude Code': [`»export ANTHROPIC_BASE_URL="${API}"`, 'export ANTHROPIC_AUTH_TOKEN="YOUR_KEY"', 'claude'], curl: [`»curl ${API}/v1/chat/completions \\`, '  -H "Authorization: Bearer YOUR_KEY" \\', '  -H "Content-Type: application/json" \\', '  -d \'{"model": "MODEL", "messages": [{"role": "user", "content": "Hello"}]}\''] };
  const snip = k => `<header role="tablist">${Object.keys(SNIP).map(n => `<button type="button" role="tab" data-snip="${n}" aria-selected="${n === k}">${n}</button>`).join('')}<button type="button" class="v-rb" data-hx="copy" aria-label="${L('คัดลอกโค้ด', 'Copy code')}" title="${L('คัดลอก', 'Copy')}">${vi('copy', 18)}</button></header><pre tabindex="0"><code>${SNIP[k].map(l => `<span class="ln${l[0] === '»' ? ' hit' : ''}">${esc(l.replace('»', '')) || ' '}</span>`).join('')}</code></pre>`;

  const sect = (id, h, p, body) => `<section id="${id}" data-hsec><h2>${h}</h2>${p ? `<p class="v-ld">${p}</p>` : ''}${body}</section>`;
  const H = {};
  async function home() {
    const [plans, posts, pr] = await Promise.all([api('/plans').catch(() => []), api('/blog').catch(() => []), api('/pricing').catch(() => ({ models: [] }))]);
    const byP = (a, b) => a.price - b.price, solo = plans.filter(p => !(p.seats > 1) && !p.once).sort(byP), feat = solo.find(p => p.featured), first = solo.find(p => p.price > 0), price = first ? fmtPlanPrice(first.price) : '';
    if (price) try { localStorage.setItem('k5p', price); } catch { /* ไม่มีที่เก็บ */ }
    let cards = solo.slice(0, 5); if (feat && !cards.includes(feat)) cards = [...cards.slice(0, 4), feat];
    const MK = [['claude', 'Claude'], ['openai', 'ChatGPT'], ['gemini', 'Gemini'], ['deepseek', 'DeepSeek']].map(([k, n]) => [k, pr.models.find(m => m.name.startsWith(n) && m.official?.out > 0) || pr.models.find(m => m.name.startsWith(n))]).filter(x => x[1]); MK.push(['auto', null]);
    const vs = pr.models.filter(m => m.official?.in > 0 && m.official?.out > 0 && m.out > 0).map(m => ({ m, pct: Math.round((1 - m.out / (m.official.out * usdRate())) * 100) })).filter(x => x.pct > 0).slice(0, 6);
    const cost = (ours, off) => `<td>${curSign()}${money(toCur(ours))} <s><span class="sr-only">Official </span>${curSign()}${money(toCur(off * usdRate()))}</s></td>`;
    const vsRows = () => vs.map(({ m, pct }) => `<tr><th scope="row"><span>${V1.vlogo(m.name)}${esc(m.name)}</span></th>${cost(m.in, m.official.in)}${cost(m.out, m.official.out)}<td class="saving">${L(`ถูกกว่า ${pct}%`, `${pct}% less`)}</td></tr>`).join('');
    const x = SHOWCASE[0], dl = !k4NoDl(), cap = i => { const [, m] = MK[i]; return m ? `<b>${esc(m.name)}</b><span>${L(`ถามหนึ่งครั้งราว ${fmtAsk(askCost(m))}`, `About ${fmtAsk(askCost(m))} a question`)}</span>` : `<b>${L('Kyber เลือกโมเดลให้ก็ได้', 'Or let Kyber choose the model')}</b>`; };
    page(`<div class="k4 k4-page v-home">${k4Head({ here: '/', home: true })}<div class="v-field v-hfield" id="hField" aria-hidden="true"></div><main id="k4Main"><div class="v-holo" aria-hidden="true"><div class="v-glide"><canvas id="hHolo"></canvas></div></div>
      <section class="v-hero" aria-labelledby="k4Intro"><p class="v-cap1" id="hCap">${cap(0)}</p><h1 id="k4Intro"><span>${L('โมเดลตัวท็อปทุกค่าย', 'Every frontier model.')}</span> <span>${L('ในบัญชีเดียว', 'One account.')}</span></h1><p class="v-sub">${L('จ่ายเป็นบาทด้วย PromptPay เริ่มใช้ฟรี ไม่ต้องผูกบัตร', 'Pay in baht with PromptPay. Start free, no card needed.')}${price ? ` <a href="#plans" data-go>${L(`แพลนเริ่ม ${price}`, `Plans from ${price}`)}</a>` : ''}</p>${me ? `<a class="v-btn ink" id="hOpen" href="/chat">${L('เปิด Chat', 'Open Chat')}</a>` : ''}</section>
      <div class="v-tour">
      ${sect('features', L('ถามง่ายตอบเร็ว ถามยากคิดลึก', 'Quick on easy things. Deep on hard ones.'), L('แถบเดียวคุมทั้ง Chat, Code และ Dex ลองเลื่อนดูว่าคำตอบเปลี่ยนไปแค่ไหน', 'One dial for Chat, Code and Dex. Slide it and watch the answer change.'), thinkHTML())}
      ${x ? sect('build', L('บอกไอเดีย แล้วได้เว็บที่กดใช้ได้จริง', 'Say the idea. Get a page that works.'), L('Code เขียนให้ เปิดให้ลองในเบราว์เซอร์ แก้ต่อด้วยการพิมพ์ แล้วเผยแพร่ได้เลย', 'Code writes it, opens it in your browser, changes it when you ask, and puts it online.'), `<figure class="v-bx"><figcaption>${esc(x.prompt)}</figcaption><div class="v-scene k4-scene"><iframe id="pelImg" title="${esc(L(x.alt_th, x.alt_en))}" sandbox="allow-scripts" loading="lazy" referrerpolicy="no-referrer"></iframe></div><div class="v-bxf"><span>${V1.vlogo(x.model)}<b>${esc(x.model)}</b><small>${L('ผลลัพธ์จริงจากโมเดล ไม่ได้แก้', 'Raw model output, unedited')}${x.secs ? ` · ${L(`${Math.round(x.secs / 60)} นาที`, `${Math.round(x.secs / 60)} min`)}` : ''}</small></span><button type="button" class="v-btn" id="pelLive">${vi('rotate', 17)}<span>${L('หมุนดู 3D', 'Rotate in 3D')}</span></button></div></figure>`) : ''}
      ${sect('team', L('ทีม AI ที่ถามคุณก่อนทำเรื่องสำคัญ', 'An AI team that asks before anything final'), L('สั่งครั้งเดียว หัวหน้าทีมแบ่งงานให้ทุกตัว ทุกงานมีเพดานเงิน ถึงแล้วทีมหยุดรอคุณ', 'Ask once. The lead splits the work. Every job has a spending cap, and the team stops there to ask you.'), '<div class="v-flow" id="hTeam"></div><div class="v-askc" id="hAsk" hidden></div>')}
      ${sect('plans', L('แพลนรายเดือน เป็นเงินบาท', 'Monthly plans, in baht'), L('หนึ่งจุดคือโควตาแพลน Free ทั้งเดือน ทุกโมเดลใช้ลิมิตก้อนเดียวกัน', 'One dot is a whole month of the Free plan. Every model shares one limit.'), `<div id="plansBox">${planRows(cards)}</div>${k4PromoNote(plans)}<p class="v-actions"><a class="v-btn" href="/plans">${L('ดูทุกแพลน', 'See every plan')}</a>${k4Cur()}</p>`)}
      ${sect('api', L('เปลี่ยนบรรทัดเดียว โค้ดเดิมใช้ได้เลย', 'Change one line. Keep your code.'), L('API แบบ OpenAI และ Anthropic คีย์เดียวเรียกได้ทุกโมเดล จ่ายจากแพลนหรือ Wallet', 'OpenAI and Anthropic style APIs. One key for every model, paid from your plan or Wallet.'), `<div class="v-code" id="hSnip">${snip('Python')}</div>${vs.length ? `<div class="v-tw"><table class="v-vs"><caption>${L('ราคาต่อ 1M token เทียบราคาทางการ', 'Price per 1M tokens against the official price')}</caption><thead><tr><th scope="col">${L('โมเดล', 'Model')}</th><th scope="col">Input</th><th scope="col">Output</th><th scope="col"><span class="sr-only">${L('ประหยัด', 'Savings')}</span></th></tr></thead><tbody id="k4Vs">${vsRows()}</tbody></table></div><p class="v-note">$1 = ฿${usdRate()} · <a href="/pricing">${L('ดูราคาทุกโมเดล', 'See every model’s price')}</a></p>` : ''}<p class="v-actions"><a class="v-btn" href="/developers">${L('ดูคู่มือ API', 'Read the API guide')}</a></p>`)}
      </div>
      ${dl ? k4Desk() : ''}
      <section class="v-faqs" id="faq"><h2>${L('คำถามที่เจอบ่อย', 'Common questions')}</h2>${k4Faq(FAQ)}</section>
      ${posts.length ? `<section class="v-posts"><h2>${L('บทความล่าสุด', 'Latest posts')}</h2><div class="v-pgrid">${posts.slice(0, 3).map(p => `<a href="/blog/${encodeURIComponent(p.slug)}">${p.cover?.startsWith('/') ? `<img src="${esc(p.cover)}" alt="" loading="lazy">` : ''}<h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p><small>${when(p.created_at).split(' ')[0]}</small></a>`).join('')}</div></section>` : ''}
      <section class="v-last" id="start"><h2>${L('ข้อแรกของคุณคืออะไร', 'What will you ask first?')}</h2><p class="v-sub">${me ? L('พิมพ์ไว้ข้างล่างได้เลย', 'Type it below.') : L('สมัครฟรีหรือเข้าสู่ระบบ แล้วถามได้เลย', 'Sign up free or log in, then ask away.')}</p>${me ? '' : `<div id="homeAuth" class="home-auth v-abox"></div>`}</section>
      </main>${k4Foot()}
      <form class="v-isle v-cap v-hcap" id="hForm">${V1.plate()}<button type="button" class="v-rb v-lead" id="hLead" aria-haspopup="menu"></button><textarea id="hText" rows="1" maxlength="4000" placeholder="${L('ถามข้อแรกได้เลย', 'Ask your first question')}" aria-label="${L('คำถาม', 'Your question')}"></textarea><button class="send" aria-label="${L('ส่ง', 'Send')}">${vi('up')}</button></form></div>`);
    k4Bind(); bindHome({ MK, cap, cards, planRows: () => planRows(cards), vsRows, x });
  }
  function bindHome({ MK, cap, planRows: rows, vsRows, x }) {
    const cv = q('#hHolo'), form = q('#hForm'), ta = q('#hText'), lead = q('#hLead'), root = q('.v-home'), field = q('#hField'); let mi = 0, sec = '', lv = 'medium', pick = null, top = true;
    const live = () => cv.isConnected, size = () => cv.clientHeight, SEC = { features: ['auto', '', L('ถามข้อแรกได้เลย', 'Ask your first question'), 'sparkles'], build: ['web', '', L('อยากได้เว็บแบบไหน', 'What page do you want?'), 'code'], team: ['', '', L('ให้ทีมทำอะไรดี', 'What should the team do?'), 'users'], plans: ['baht', '', L('ถามข้อแรกได้เลย', 'Ask your first question'), 'sparkles'], api: ['braces', '', L('ถามข้อแรกได้เลย', 'Ask your first question'), 'terminal'] };
    const holo = V1.holo(cv, MK[0][0], { get y() { return size() / 2; }, get size() { return size() / 1.45 * (V1.wide ? .66 : .7); }, get power() { return sec === 'features' ? .16 + .84 * V1.RANK[lv] : .92; }, eyes: () => sec === 'team' && X.at < 4 ? 'L' : 'open' });
    const icon = () => { const s = SEC[sec]; lead.innerHTML = s ? vi(s[3], 22) : MK[mi][0] === 'auto' ? V1.vlogo('auto') : V1.vlogo(MK[mi][1].name); const l = L(`ให้ใครตอบ: ${MK[mi][1]?.name || 'อัตโนมัติ'}`, `Answered by ${MK[mi][1]?.name || 'Auto'}`); lead.setAttribute('aria-label', l); lead.title = l; ta.placeholder = s ? s[2] : L('ถามข้อแรกได้เลย', 'Ask your first question'); };
    H.fig = () => { if (!live()) return; const s = SEC[sec]; if (!s) return holo.show(MK[mi][0], 1); const d = TEAM[Math.min(X.at, 4)], k = sec === 'team' ? d[0] === 'crystal' ? 'auto' : `face:${d[0]}:${d[1]}` : s[0]; if (cv.dataset.k !== k) holo.show(cv.dataset.k = k, 1); };
    const turn = (i, way = 1) => { mi = (i + MK.length) % MK.length; if (SEC[sec]) return icon(); cv.dataset.k = ''; holo.show(MK[mi][0], way); const c = q('#hCap'); c.innerHTML = cap(mi); if (!calm.matches) c.animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); icon(); };
    const loop = () => setTimeout(() => { if (!live()) return; if (!calm.matches && !document.hidden && !sec && !pick && !q('.v-open', document) && scrollY < 200) turn(mi + 1); loop(); }, 3400); loop(); icon();
    const quiet = () => ['#hCap', '.v-hero h1 span:nth-child(1)', '.v-hero h1 span:nth-child(2)', '.v-hero .v-sub', '#hOpen'].map(s => q(s)).concat(cv), light = V1.glow(field, form, quiet(), .62), edge = V1.rim(form, () => ta.value ? .9 : .5);
    const onScroll = () => {
      if (!live()) return removeEventListener('scroll', onScroll); const t = scrollY < 90; if (t !== top) { top = t; light.to(t ? 1 : 0, t ? .9 : .45); field.classList.toggle('off', !t); }
      const m = innerHeight * .52, s = qa('[data-hsec]').filter(e => e.getBoundingClientRect().y < m).at(-1), past = s === qa('[data-hsec]').at(-1) && s?.getBoundingClientRect().bottom < innerHeight * .4, id = s && !past ? s.id : past ? 'end' : ''; root.classList.toggle('end', past);
      if (id === sec) return; sec = id; root.classList.toggle('split', !!SEC[sec]); cv.dataset.k = ''; H.fig(); icon();
    }; addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const think = v => { lv = v; const n = LV.indexOf(v); qa('.v-lvp').forEach((e, i) => { e.classList.toggle('on', i <= n); e.inert = i > n; }); qa('.v-marks button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === n))); q('.v-lvn').textContent = L(LVN[v][1], LVN[v][2]); const d = q('#hDial'); d.setAttribute('aria-valuenow', n); d.setAttribute('aria-valuetext', LVN[v][0]); };
    const D = DOTS.dial(q('#hDial'), { levels: LV, value: lv, onInput: v => think(v) }); think(lv); qa('.v-marks button').forEach(b => { b.onclick = () => D.set(b.dataset.lv); });
    X.at = 1; X.end = ''; team(); seen(q('#hTeam'), play, .45);
    const pf = q('#pelImg'); if (pf) { seen(pf, () => { pf.src = '/showcase/' + x.file; }, .01); q('#pelLive').onclick = () => { const on = q('.k4-scene').classList.toggle('live'); q('#pelLive span').textContent = on ? L('เสร็จแล้ว', 'Done') : L('หมุนดู 3D', 'Rotate in 3D'); }; }
    q('main').addEventListener('click', e => {
      const a = e.target.closest('[data-hx]')?.dataset.hx, s = e.target.closest('[data-snip]')?.dataset.snip, c = e.target.closest('[data-cur]')?.dataset.cur;
      if (a === 'yes' || a === 'no') { X.end = a; team(); } if (a === 'again') play(); if (a === 'copy') { const b = e.target.closest('button'); navigator.clipboard?.writeText(q('#hSnip code').innerText).then(() => { b.innerHTML = vi('check', 18); setTimeout(() => { b.innerHTML = vi('copy', 18); }, 1400); }).catch(() => {}); }
      if (s) { q('#hSnip').innerHTML = snip(s); q(`[data-snip="${s}"]`).focus({ preventScroll: true }); }
      if (c) { try { localStorage.setItem('cur', c); } catch { /* ไม่มีที่เก็บ */ } q('#plansBox').innerHTML = rows(); const v = q('#k4Vs'); if (v) v.innerHTML = vsRows(); qa('[data-cur]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cur === getCur()))); }
    });
    lead.onclick = () => V1.menu(lead, MK.map(([k, m], i) => [String(i), k === 'auto' ? 'sparkles' : k, m ? m.name : L('อัตโนมัติ', 'Automatic'), '', m ? fmtAsk(askCost(m)) : '', i === mi ? 'on' : '']), (v, p) => { p.close(); pick = +v; turn(+v, 1); ta.focus({ preventScroll: true }); }, { label: L('ให้ใครตอบ', 'Who should answer?'), w: 300 });
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 150) + 'px'; edge.wake?.(); }; ta.addEventListener('input', fit); ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
    form.onsubmit = e => { // คำถามตามไปถึงช่องแชต: ยังไม่ล็อกอิน = ผ่านหน้าเข้าสู่ระบบก่อน · คนกดส่งเองอีกครั้งในแชต
      e.preventDefault(); const t = ta.value.trim(); if (!t) return ta.focus(); const m = pick != null ? MK[pick][1] : null, code = sec === 'build', dex = sec === 'team', u = new URLSearchParams({ text: t }); if (m) try { localStorage.setItem('model', String(m.id)); } catch { /* ไม่มีที่เก็บ */ }
      const to = (code ? '/code?' : dex ? '/dex?' : '/chat?') + u; if (me) location.href = to; else location.href = '/login?next=' + encodeURIComponent(to);
    };
    const rp = q('#k4Replay'); if (rp) { let tm = []; rp.onclick = () => { tm.forEach(clearTimeout); tm = []; qa('.k-steps > div, .k-result').forEach((n, i) => { n.classList.add('waiting'); tm.push(setTimeout(() => n.classList.remove('waiting'), 260 + 510 * i)); }); }; }
    if (location.hash.length > 1) setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), 300);
    bindInstall(); if (!me && q('#homeAuth')) auth(q('#homeAuth'));
    const hide = new IntersectionObserver(es => { for (const e of es) e.target.dataset.on = e.isIntersecting ? 1 : ''; root.classList.toggle('form', !!q('.v-home [data-on="1"]')); }, { rootMargin: '0px 0px -80px' }); for (const e of [q('#homeAuth'), q('.k4-foot')]) if (e) hide.observe(e); // ฟอร์มหรือท้ายหน้าอยู่ในจอ: เก็บช่องถาม ไม่บังปุ่ม
  }

  // ── เข้าสู่ระบบ: โลโก้ K สว่างขึ้นตามที่กรอก ──
  let K = null;
  function login(mode) { // เรียกหลังวาดฟอร์มทุกครั้ง (auth ใน app.js)
    const cv = q('#lHolo'), box = q('.k4-abox'); if (!cv || !box) return; let p = .34; const inputs = qa('#f input'), pow = () => { const n = inputs.filter(i => i.type === 'checkbox' ? i.checked : i.value.length > (i.type === 'password' ? 7 : 5)).length; p = mode === 'verify' ? .9 : .34 + .5 * n / Math.max(1, inputs.length); };
    K = V1.holo(cv, 'kyber', { get y() { return cv.clientHeight / 2; }, get size() { return cv.clientHeight * .5; }, get power() { return p; } }); const f = q('#lField'); if (f) { f.insertAdjacentHTML('afterend', '<i class="v-lsrc" aria-hidden="true"></i>'); V1.glow(f, q('.v-lsrc'), [q('.k4-auth-t h1'), q('.k4-auth-t p'), box, cv].filter(Boolean), .6); }
    pow(); box.addEventListener('input', pow); return K;
  }
  return { home, login };
})();
