// แพ็กหลายโมเดล: token นับตามราคาของโมเดลอ้างอิง · บอกว่าโมเดลไหนใช้แพ็กเร็ว/ช้ากว่า (ไม่บอกจำนวนต่อโมเดล)
function packRate(p) {
  const ref = p.per_model.find(m => m.id === p.ref_model); if (!ref || p.per_model.length < 2) return '';
  const words = p.per_model.map(m => m.name.split(' ')); let k = 0; while (words.every(w => w.length > k + 1 && w[k] === words[0][k])) k++; // ตัดคำนำหน้าที่ซ้ำกัน เช่น "DeepSeek 4.1"
  const short = m => m.name.split(' ').slice(k).join(' ');
  const parts = p.per_model.filter(m => m.id !== ref.id && m.tokens > 0).map(m => { const x = ref.tokens / m.tokens; return x >= 1.25 ? `${esc(short(m))} ใช้เร็วกว่า ~${x >= 3 ? Math.round(x) : Math.round(x * 10) / 10} เท่า` : x <= 0.8 ? `${esc(short(m))} ได้มากกว่า ~${1 / x >= 3 ? Math.round(1 / x) : Math.round(10 / x) / 10} เท่า` : `${esc(short(m))} ใกล้เคียงกัน`; });
  return parts.length ? `<p class="tp-rate">นับ token ตาม ${esc(short(ref))} · ${parts.join(' · ')}</p>` : '';
}
// Kyber: หน้าแพลน + ชำระเงิน + เติมเครดิต และหน้าราคาต่อ token (แยกจาก app.js · โหลดเฉพาะ plans.html / pricing.html)
// ---------- แพลน + ชำระเงิน + เติมเครดิต ----------
const PAY_STATUS = { pending: '<span class="warn">รออนุมัติ</span>', approved: '<span class="ok">สำเร็จ</span>', rejected: '<span class="bad">ไม่อนุมัติ</span>', refunded: '<span class="muted">คืนเงินแล้ว</span>' };
// สลิปถูกปฏิเสธ: ลูกค้าส่งให้แอดมินตรวจเอง (เช่นระบบอ่านบัญชีผู้รับผิด)
const askReview = async (id, btn) => { btn.disabled = true; try { await api('/pay/' + id + '/review', { method: 'POST' }); btn.outerHTML = '<span class="warn">ส่งให้แอดมินตรวจแล้ว</span>'; } catch (x) { toast(x.message, 'bad'); btn.disabled = false; } };
// แถวรอบย่อยในตารางเทียบ (มีเมื่อมีแพลนที่มีรอบย่อย)
const capRows = ps => ps.some(p => p.caps) ? [[L4('ใช้ได้ต่อรอบ 4 ชม.', 'Per 4-hour window'), p => p.caps?.h4 ? p.caps.h4 + '%' : L4('ไม่จำกัด', 'No cap')], [L4('ใช้ได้ต่อสัปดาห์', 'Per week'), p => p.caps?.d7 ? p.caps.d7 + '%' : L4('ไม่จำกัด', 'No cap')]] : [];
// ตารางเทียบแพลน: ราคา, จำนวนโมเดล, ข้อความโดยประมาณ, API, ที่นั่ง
const cmpTable = ps => ps.length < 2 ? '' : `<details class="faq v-cmp"${UI1 ? '' : ' style="max-width:920px;margin:14px auto"'}><summary>เปรียบเทียบแพลนแบบตาราง</summary><div class="tw"><table class="tbl cmp"><tr><th></th>${ps.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr>
  ${[['ราคา/เดือน', p => p.price ? k4Was(p, 'month', v => '฿' + baht(v)) + '฿' + baht(p.price) : 'ฟรี'], ['รายปี', p => p.price_year ? '฿' + baht(p.price_year) : '-'], ['จำนวนโมเดล', p => p.models?.length || 0], ...(ps.some(p => p.only) ? [[L4('ลิมิตใช้กับ', 'Limit covers'), p => p.only ? L4(`${esc(p.only)} เท่านั้น`, `${esc(p.only)} only`) : L4('ทุกค่าย', 'Every company')]] : []),
    [L4('ลิมิต', 'Limit'), p => p.req ? p.req.month.toLocaleString(LOC) + ' request/เดือน' : p.vs ? num(p.vs.x) + '× ' + esc(p.vs.of) : '-'], ...capRows(ps), [L4('โหมด Agent', 'Agent mode'), p => p.agent ? ic('check', 'sm ok') : '-'], ['Kyber Cloud', p => p.cloud ? ic('check', 'sm ok') : '-'], ['API key', p => p.price > 0 ? ic('check', 'sm ok') : '-'], ['API หักจากลิมิตแพลน', p => p.api_limit ? ic('check', 'sm ok') : '-'],
    ['ที่นั่ง', p => p.seats || 1], ['งบรวมทั้งทีม', p => p.shared_pool ? ic('check', 'sm ok') : '-']].map(([l, f]) => `<tr><th scope="row">${l}</th>${ps.map(p => `<td>${f(p)}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
const cmpOf = ps => ps.filter(p => p.price > 0 && !isTrial(p) && !(p.seats > 1 && !p.only && ps.some(x => x.seats > 1 && !x.only && teamFam(x) === teamFam(p) && x.price < p.price))).sort((a, b) => !!a.only - !!b.only || a.seats - b.seats || a.price - b.price); // V1: แพลนเดี่ยวก่อน แล้วแพลนทีมขนาดเล็กสุดของแต่ละตระกูล (ขนาดอื่นสิทธิ์เท่ากัน ราคาอยู่ในรายการแพลน) · แพลน 7 วันเทียบราคาต่อเดือนไม่ได้
// แถวแพลนตอนล็อกอินแล้ว ตาม design/mockups/kyber-4/billing.html: ชื่อ + คำอธิบาย + ราคา + ปุ่ม Choose ทางซ้าย · รายการสิทธิ์มีไอคอนทางขวา
const K4F = { gauge: '<path d="M4.5 17a8.5 8.5 0 1 1 15 0M12 13l4-4.5"/><circle cx="12" cy="13.5" r="1.2"/>', chat: '<path d="M20 12a7.5 7.5 0 0 1-11 6.6L4 20l1.4-4.6A7.5 7.5 0 1 1 20 12Z"/>', agent: '<rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 8V4.5M9.5 13v1.5M14.5 13v1.5M2.5 13v2M21.5 13v2"/><circle cx="12" cy="3.8" r=".9"/>',
  models: '<path d="M12 3.5 14 10l6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z"/>', image: '<rect x="3.500" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4.500 17 5-4.500 3.500 3 2.500-2 4.500 4"/>', cloud: '<path d="M7.5 18.5a4.5 4.5 0 0 1-.6-8.96 5.5 5.5 0 0 1 10.6 1.5A3.75 3.75 0 0 1 17 18.5z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M13.5 9.5l2 2"/>', off: '<circle cx="12" cy="12" r="8.5"/><path d="m6.200 6.200 11.600 11.600"/>' };
const k4F = n => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${K4F[n]}</svg>`;
function planCards(list, sel, period = 'month') {
  const L = L4, all = [...list].sort((a, b) => a.price - b.price), short = p => p.days > 0 && p.days <= 7, minMonthly = Math.min(...all.filter(p => !short(p)).map(p => p.price), Infinity);
  const fams = p => ['Claude', ['ChatGPT', /gpt/i], 'Gemini', 'DeepSeek'].map(f => Array.isArray(f) ? f : [f, new RegExp(f, 'i')]).filter(([, re]) => (p.models || []).some(m => re.test(m.name))).map(([n]) => n).join(', ');
  const feats = p => [
    p.req ? [`gauge`, `<b>${num(p.req.month)}</b> ${L('request ต่อเดือน', 'requests a month')}`] : k4Vs(p) && ['gauge', k4Vs(p)],
    ...planBuys(p).map(([n, t]) => [/^(ชม\.|hrs)/.test(t) ? 'agent' : 'chat', `<b>${n}</b> ${esc(t)}`]),
    (site.image || p.price >= minMonthly) && p.price >= minMonthly && ['image', L('สร้างภาพ', 'Image generation')],
    p.models?.length && ['models', L(`ครบ ${p.models.length} โมเดล`, `All ${p.models.length} models`) + (fams(p) ? ': ' + fams(p) : '')],
    capsPlan(p) && ['gauge', capsPlan(p)],
    p.agent && ['agent', L('โหมด Agent ทำงานจนเสร็จ', 'Agent mode that works until the job is done')],
    p.cloud && ['cloud', L('Kyber Cloud: AI ทำงานให้บนคลาวด์', 'Kyber Cloud: AI works for you in the cloud')],
    p.api_limit && ['key', L('API key ใช้ลิมิตแพลนได้', 'API keys can use your plan limit')],
    !p.agent && ['off', L('ไม่รวมโหมด Agent', 'Agent mode not included'), 1],
    p.once && ['off', L('ไม่รวม OpenDex, Artifact, เผยแพร่เว็บ, บอท และตั้งเวลางาน', 'OpenDex, Artifacts, publishing, chat bots and scheduled jobs not included'), 1],
  ].filter(Boolean);
  const amt = p => period === 'year' && p.price_year ? p.price_year : p.price, per = p => period === 'year' && p.price_year ? L('/ ปี', '/ year') : p.days && p.days !== 30 ? L(`/ ${p.days} วัน`, `/ ${p.days} days`) : L('/ เดือน', '/ month');
  const cur = p => me?.plan?.id === p.id && !(me.plan.expired);
  const row = p => `<article class="plan-row${cur(p) ? ' is-current' : ''}${sel === p.id ? ' k4-sel' : ''}">
      <div class="plan-id"><h3>${esc(p.name)}${p.featured ? `<span class="badge">${L('รายเดือนที่คนเลือกมากที่สุด', 'Most chosen monthly plan')}</span>` : ''}</h3>${p.description ? `<p>${esc(p.description)}</p>` : ''}
        <div class="plan-buy"><p class="cost"><b>${fmtPlanPrice(amt(p))}</b><span>${per(p)}</span></p><button type="button" class="k-btn small ${sel === p.id || (p.featured && !sel) ? 'primary' : 'secondary'}" data-plan="${p.id}">${sel === p.id ? 'Selected' : cur(p) ? 'Renew ' + esc(p.name) : 'Choose ' + esc(p.name)}</button>${cur(p) ? `<span class="current-tag">${k4i('check', 'icon check')}Current plan</span>` : ''}</div></div>
      <ul class="plan-feats">${feats(p).map(([ic0, t, off]) => `<li${off ? ' class="off"' : ''}>${k4F(ic0)}<span>${t}</span></li>`).join('')}</ul></article>`;
  return `<div class="k4 k4-inshop k4-bill"><div class="plan-list">${all.map(row).join('')}</div></div>`;
}
// Kyber 4.0 หน้า /plans ของคนที่ยังไม่ล็อกอิน (ตามดีไซน์ design/mockups/kyber-4/pricing.html) · ล็อกอินแล้วยังใช้หน้าเลือกแพลน + ชำระเงินเดิม
// ตัวเลขทั้งหมดมาจาก /api/plans: การ์ด = แพลนเดี่ยวราคาต่ำสุด 5 ใบ (มีแพลนแนะนำเสมอ) · ที่เหลือ = ตาราง "For heavy use" · แพลนหลายที่นั่ง = "For teams"
function plansGuest(plans) {
  const L = L4, byP = (a, b) => a.price - b.price, paid = plans.filter(p => p.price > 0);
  const hasYear = paid.some(p => p.price_year > 0);
  let period = 'month', open = false;
  const tick = v => v ? k4i('check', 'icon check') + `<span class="sr-only">${L('มี', 'Yes')}</span>` : '<span class="unavailable">—</span>';
  const cmp = ps => ps.length < 2 ? '' : `<section class="section k-wrap k4-cmpw" aria-labelledby="k4CmpH"><h2 id="k4CmpH">${L('เทียบแพลน', 'Side by side')}</h2><div class="k4-tw" tabindex="0" role="region" aria-labelledby="k4CmpH"><table class="k4-cmp"><thead><tr><th scope="col"><span class="sr-only">${L('รายการ', 'Feature')}</span></th>${ps.map(p => `<th scope="col">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>
    ${[[L('ราคาต่อเดือน', 'Price a month'), p => fmtPlanPrice(p.price)], hasYear && [L('ราคาต่อปี', 'Price a year'), p => p.price_year ? fmtPlanPrice(p.price_year) : '<span class="unavailable">—</span>'], [L('ลิมิต', 'Limit'), p => p.req ? num(p.req.month) + ' request' : p.vs ? num(p.vs.x) + '× ' + esc(p.vs.of) : '—'], [L('จำนวนโมเดล', 'Models'), p => p.models?.length || 0],
      [L('โหมด Agent', 'Agent mode'), p => tick(p.agent)], ['Kyber Cloud', p => tick(p.cloud)], [L('API Key หักจากลิมิตแพลน', 'API key on plan limit'), p => tick(p.api_limit)], [L('รีเซ็ตลิมิต', 'Limit reset'), () => L('ทุก 30 วัน', 'Every 30 days')], ...capRows(ps)].filter(Boolean).map(([l, f]) => `<tr><th scope="row">${l}</th>${ps.map(p => `<td>${f(p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
  const draw = () => {
    const per = period === 'year' ? p => p.price_year > 0 || !(p.price > 0) : () => true;
    const solo = plans.filter(p => !(p.seats > 1) && !p.only && per(p)).sort(byP), team = paid.filter(p => p.seats > 1 && per(p)).sort(byP), feat = solo.find(p => p.featured);
    let cards = solo.slice(0, 5); if (feat && !cards.includes(feat)) cards = [...cards.slice(0, 4), feat];
    const heavy = solo.filter(p => !cards.includes(p)), monthly = paid.filter(p => !(p.seats > 1) && (!p.days || p.days > 7)).sort(byP);
    const inc = feat ? [...planBuys(feat).map(([n, t]) => `${n} ${esc(t)}`), feat.agent && L('โหมด Agent ทำงานจนเสร็จ โดยใช้ลิมิตแพลน', 'Agent mode works on your task until it’s done, using your plan limit.'), feat.cloud && L('สั่งงานบน Kyber Cloud ดูจอสดและรับช่วงต่อได้', 'Run tasks in Kyber Cloud. Watch live and take over when you want.'), feat.api_limit && L('API key หักจากลิมิตแพลนได้', 'API keys can use your plan limit.'), L('ลิมิตรีเซ็ตทุก 30 วัน', 'Your limit resets every 30 days.')].filter(Boolean) : [];
    const perSeg = hasYear ? `<div class="currency" role="group" aria-label="${L('รอบบิล', 'Billing period')}"><button type="button" data-per="month" aria-pressed="${period === 'month'}">Monthly</button><button type="button" data-per="year" aria-pressed="${period === 'year'}">Yearly</button></div>` : '';
    page(`<div class="k4 k4-page k4-pricing">${k4Head({ here: '/plans' })}<main id="k4Main">
      <section class="bay" aria-labelledby="k4PlH">${k4Art('panorama')}${k4Art('bay')}<div class="bay-copy">
        <h1 id="k4PlH">${L('แพลนและ<em>ราคา</em>', 'Plans and <em>pricing</em>')}</h1><p>${L('จ่ายผ่าน PromptPay ไม่ต้องใช้บัตรเครดิต', 'Pay with PromptPay. No credit card needed.')}</p>
        <a class="k-btn small secondary" href="/pricing">See per-token pricing ${k4i('arrow')}</a></div></section>
      <section class="plans" id="plans" aria-labelledby="k4IndH"><div class="k-wrap">
        <div class="plan-head"><h2 id="k4IndH">${L('แพลน<span>ส่วนตัว</span>', 'Individual<span> plans</span>')}</h2><div class="display-options"><span class="rate">$1 = ฿${usdRate()}</span>${perSeg}${k4Cur()}</div></div>
        <div class="plan-grid${cards.length < 5 ? ' k4-few' : ''}">${cards.map(p => k4Plan(p, period)).join('')}</div>${k4PromoNote(plans)}
        <div class="plan-foot"><p class="plan-note">${k4i('info')}${L('ทุกโมเดลในแพลนใช้ลิมิตก้อนเดียวกัน โมเดลที่เก่งกว่าใช้ลิมิตเร็วกว่า', 'All models in a plan share one limit. Stronger models use it faster.')}</p>${feat ? `<button type="button" class="text-btn" id="about-plus" aria-controls="plus-details" aria-expanded="${open}">${L(`${esc(feat.name)} ได้อะไรบ้าง`, `What’s included in ${esc(feat.name)}?`)} ${k4i('chevron')}</button>` : ''}</div>
        ${feat ? `<div id="plus-details"${open ? '' : ' hidden'}><div class="plus-intro"><div class="providers" aria-hidden="true">${['claude', 'openai', 'gemini', 'deepseek'].map(n => `<span>${k4i(n, 'k-logo ' + n)}</span>`).join('')}</div>
          <h3>${feat.models?.length ? L(`ใช้ได้ ${feat.models.length} โมเดล`, `${feat.models.length} models`) : esc(feat.name)}</h3>${feat.description ? `<p>${esc(feat.description)}</p>` : ''}</div>
          <ul>${inc.map(t => `<li>${k4i('check')}${t}</li>`).join('')}</ul></div>` : ''}
        ${team.length || heavy.length ? `<div class="more-plans${team.length ? '' : ' k4-solo'}">
          ${team.length ? `<section class="for-teams" aria-labelledby="k4TeamH"><h2 id="k4TeamH">For teams</h2><div class="plan-grid">${team.map(p => k4Plan(p, period)).join('')}</div>
            <p class="plan-note k4-quote">${L('ทีมใหญ่กว่านี้ หรือต้องการใบแจ้งหนี้', 'Larger team or need an invoice?')} <button type="button" class="text-btn" id="quote">Request a quote</button></p></section>` : ''}
          ${heavy.length ? `<section aria-labelledby="k4HeavyH" class="heavy"><h2 id="k4HeavyH">For heavy use</h2>${k4PlanTable(heavy, period, L('แพลนสำหรับใช้หนัก', 'Heavy use plans'))}</section>` : ''}</div>` : ''}
        <p class="mobile-rate">${L(`ราคาดอลลาร์ใช้อัตรา $1 = ฿${usdRate()}`, `USD prices use an exchange rate of $1 = ฿${usdRate()}.`)}</p></div></section>
      ${cmp(monthly.filter(per))}
      <section class="k-faq section k-wrap" id="faq" aria-labelledby="k4FaqH"><h2 class="reveal" id="k4FaqH">${L('คำถามที่พบบ่อย', 'Frequently asked questions')}</h2>${k4Faq(FAQ)}</section>
      ${k4Closing(false)}</main>${k4Foot()}</div>`);
    k4Bind();
    $('#quote')?.addEventListener('click', () => quoteSheet(plans));
    const ab = $('#about-plus'); if (ab) ab.onclick = () => { open = !open; $('#plus-details').hidden = !open; ab.setAttribute('aria-expanded', String(open)); };
    app.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => { try { localStorage.setItem('cur', b.dataset.cur); } catch { /* ไม่มีที่เก็บ */ } draw(); });
    app.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { period = b.dataset.per; draw(); });
  };
  draw();
}
async function plansPage() {
  await Promise.all([k4Need(), UI1 && v1Need()]);
  const plans = planClock(await api('/plans'));
  const hasYear = plans.some(p => p.price_year > 0);
  if (!me && (qs().get('plan') || qs().get('topup') || qs().get('media'))) return go('/login?next=' + encodeURIComponent(here())); // ลิงก์ต่ออายุจากอีเมล/แจ้งเตือนตอนยังไม่ได้ล็อกอิน: ล็อกอินแล้วกลับมาที่แพลนและโค้ดเดิม (เดิมหลุดไปหน้าแชต)
  if (!me) return UI1 && window.V1P ? V1P.guest(plans, cmpTable(cmpOf(plans))) : plansGuest(plans);
  const [pays, tp, mt] = await Promise.all([api('/pay'), api('/token-packs').catch(() => null), api('/team/plans').catch(() => null)]), myTeam = mt?.plan || null; // tp = แพ็กเหมา Token · mt = ทีมที่คนนี้เป็นหัวหน้า
  if (mt && mt.first === false) for (const x of plans) delete x.offer; // เคยซื้อแพลน Business แล้ว: ส่วนลดเดือนแรกใช้ไม่ได้ จึงไม่โชว์
  if (mt?.clips === false) for (const x of plans) delete x.clips; // คลิปแถมให้ครั้งเดียวตอนซื้อ Business ครั้งแรก
  if (mt?.own && !plans.some(x => x.id === mt.own.id)) plans.push(mt.own); // แพลนทีมเดิมที่ปิดขายแล้ว: หัวหน้าทีมยังต่ออายุราคาเดิมได้
  const hasTeam = plans.some(x => x.seats > 1), wantPlan = +qs().get('plan') || null;
  const renewSub = me.subs?.find(x => x.id === +qs().get('sub') && x.plan_id === wantPlan) || null; // หลายแพลน: ต่ออายุใบนี้ (ไม่ใช่ซื้อใบใหม่)
  let aud = hasTeam && (qs().get('team') || me.plan.team && !plans.some(x => x.only && x.id === me.plan.id)) ? 'team' : plans.some(x => x.only && (qs().get('only') || x.id === me.plan.id || x.id === wantPlan)) ? 'only' : 'solo', sel = plans.find(x => x.id === wantPlan && x.price > 0)?.id || null, period = qs().get('period') === 'year' && plans.some(x => x.price_year > 0) ? 'year' : 'month', coupon = null, tab = qs().get('topup') ? 'topup' : qs().get('packs') && tp?.packs?.length ? 'packs' : 'plan';
  const ms = +qs().get('media') && UI1 ? await api('/studio').catch(() => null) : null, md = ms?.plans.find(x => x.id === +qs().get('media')); // แพลนวิดีโอและรูป: ใช้หน้าจ่ายเงินเดียวกัน แต่เป็นคนละแพลนกับแชต (id ขึ้นต้นด้วย m กันชนกัน)
  if (md && ms.paused) return go('/studio?plans=1&p=' + md.id); // พักขายชั่วคราว: ไม่ให้โอนเงินเข้ามาแล้วยังใช้ไม่ได้
  if (md) { sel = 'm' + md.id; plans.push({ id: sel, media: md.id, name: L4('แพลนวิดีโอและรูป ', 'Video and pictures ') + md.name, price: md.price, days: 30, ...(md.seats ? { per_seat: 1, seats: Math.max(md.seats[0], ms.team?.role === 'owner' ? ms.team.members.length : 1), seat_max: md.seats[1] } : { seats: 1 }) }); tab = 'plan'; period = 'month'; }
  if (sel && !plans.find(x => x.id === sel).price_year) period = 'month'; // ลิงก์ที่บอกรายปีมา แต่แพลนนี้ไม่มีราคารายปี
  // มาจากลิงก์ /topup?amt=… (ข้อความลิมิตเต็มใน Codex / Claude Code): เลือกยอดใน QR ให้แล้ว
  const amt0 = Math.min(50000, Math.max(+site.topup_min || 0, Math.round(+qs().get('amt')) || 100)), full = limMost(me.usage).pct >= 100;
  const overflow = async on => { try { await api('/me', { method: 'PUT', body: { wallet_overflow: on } }); me.wallet_overflow = on ? 1 : 0; toast(on ? L4('เปิดแล้ว กลับไปส่งคำสั่งเดิมได้เลย', 'On. Send your last prompt again.') : L4('ปิดแล้ว', 'Off'), 'ok'); } catch (x) { toast(x.message, 'bad'); } };
  let seats = md?.seats ? Math.floor(+qs().get('seats')) || 0 : 0; const seatsOf = p => p?.per_seat ? Math.max(p.seats || 3, Math.min(p.seat_max || 100, seats || p.seats || 3)) : 1;
  const priceOf = p => (period === 'year' && p.price_year ? p.price_year : p.price) * seatsOf(p);
  const payInfo = () => { // ข้อมูลบัญชีรับเงิน + QR Thai QR รูปนิ่ง (สแกนได้จากแอปธนาคารไหนก็ได้ ใส่ยอดเอง)
    const i = me.pay_info || {}, row = (l, v, cp) => v ? `<div class="pi-r"><span class="muted">${l}</span><b>${esc(v)}</b>${cp ? `<button type="button" class="btn out sm" data-cp="${esc(cp)}">Copy</button>` : ''}</div>` : '';
    if (!me.promptpay_id && !i.bank_account) return '';
    return `<div class="pay-info">${row('ชื่อบัญชี', i.bank_holder)}${row(i.bank_name || 'ธนาคาร', i.bank_account, String(i.bank_account || '').replace(/\D/g, ''))}${row('พร้อมเพย์', me.promptpay_id, me.promptpay_id)}
      <details ${tab === 'topup' ? 'open' : ''}><summary>สแกน Thai QR (โอนได้ทุกธนาคาร ใส่ยอดเอง)</summary><img class="thai-qr" src="/thai-qr.jpg" alt="Thai QR PromptPay" loading="lazy"></details>
      <p class="muted" style="font-size:13px;margin:8px 0 0">${tab === 'topup' ? `โอนเท่าไหร่ก็ได้ตั้งแต่ ฿${+site.topup_min || 10} ระบบเติมเครดิตตามยอดในสลิป` : 'ต้องโอนยอดตรงตามที่ระบุเป๊ะ'} · อัปโหลดสลิปภายใน 2 ชั่วโมงหลังโอน · สลิปใช้ได้ครั้งเดียว</p></div>`;
  };
  const qr = amount => me.promptpay_id ? `<p class="muted">สแกนจ่ายผ่าน PromptPay แล้วอัปโหลดสลิป</p><img class="qr" alt="QR PromptPay" src="https://promptpay.io/${encodeURIComponent(me.promptpay_id)}/${amount}.png">${payInfo()}` : `<p class="warn">ยังไม่ได้ตั้งค่า PromptPay</p>${payInfo()}`;
  const slipForm = label => `<form id="f" style="max-width:400px;margin:16px auto 0"><label>รูปสลิป</label><input type="file" name="slip" accept="image/*" required style="border-radius:20px">
    <div class="err" id="e"></div><button class="btn blue" style="width:100%">${label}</button><p class="muted" style="margin:12px 0 0">การชำระเงินถือว่ายอมรับ<a href="/terms">เงื่อนไขการคืนเงิน</a></p></form>`;
  let selPack = +qs().get('pack') || null;
  const fmtT = n => n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString() + ' ล้าน' : Math.round(n).toLocaleString();
  const packsHTML = () => { const L = L4, sp = tp.packs.find(x => x.id === selPack);
    const mine = tp.mine.length ? `<div class="k6-sh k7-sub0"><div><h2>${L('แพ็กของฉัน', 'My packs')}</h2></div></div>${tp.mine.map(c => `<div class="k7-payg"><p><b>${esc(c.note.replace(/^แพ็ก /, ''))}</b> ${c.per_model.map(m => esc(m.name)).join(' · ')}</p><span class="k7-left">${L('เหลือ', 'Left')} ~${fmtT(c.per_model.find(m => m.id === c.ref)?.tokens ?? c.per_model[0]?.tokens ?? 0)} token · ${L('หมดอายุ', 'expires')} ${when(c.expires_at)}</span></div>`).join('')}` : '';
    const row = p => `<article class="k7-row k7-pack${selPack === p.id ? ' sel' : ''}">
      <div class="k6-id"><h3>${esc(p.name)}</h3>${p.note ? `<p class="k6-note">${esc(p.note)}</p>` : ''}<p class="k6-tags">${p.per_model.map(m => esc(m.name) + (m.x ? ` <em class="k7-x">${L(`คุ้มขึ้น ~${m.x} เท่า`, `~${m.x}× better value`)}</em>` : '')).join(' <i>·</i> ')}</p>${packRate(p)}</div>
      <div class="k6-save">${p.discount && p.discount >= 1 ? `<b>${Math.round(p.discount)}%</b><span>${L('ถูกกว่าราคาปกติ', 'under the normal price')}</span>` : p.tokens > 0 ? `<b>฿${baht(Math.round(p.price / p.tokens * 1e8) / 100)}</b><span>${L('ต่อ 1 ล้าน token', 'per million tokens')}</span>` : ''}</div>
      <dl class="k7-buy"><div><dd>${fmtT(p.tokens)}</dd><dt>token</dt></div><div><dd>${p.days}</dd><dt>${L('วัน ใช้ได้นับจากวันซื้อ', 'days to use them')}</dt></div></dl>
      <div class="k7-cost"><p class="k7-price">${p.normal && p.normal > p.price ? `<s>฿${baht(p.normal)}</s> ` : ''}฿${baht(p.price)}</p><button type="button" class="btn ${selPack === p.id ? 'blue' : 'out'}" data-pack="${p.id}">${selPack === p.id ? ic('check', 'sm') + ' เลือกแล้ว' : 'ซื้อแพ็กนี้'}</button></div></article>`;
    return `<div class="k6 k7 k7-in"><p class="k6-sub k7-lead">จ่ายครั้งเดียว (โอน PromptPay หรือหักจากเครดิต) ใช้ได้ทั้งแชท, Kyber Code, Desktop และ API · ระบบหักจากแพ็กก่อนลิมิตแพลน · ไม่ต้องมีแพลนก็ซื้อได้</p>${mine}
      ${mine ? `<div class="k6-sh k7-sub"><div><h2>${L('ซื้อแพ็กเพิ่ม', 'Buy a pack')}</h2></div></div>` : ''}
      <div class="k4-buy${sp ? ' on' : ''}"><div class="k4-buy-l"><div class="k7-list">${tp.packs.map(row).join('')}</div>
        ${tp.packs.some(p => p.per_model.some(m => m.x)) ? '<p class="tp-rate k7-foot">เทียบกับจ่ายต่อ token ปกติ คิดจากสัดส่วน token ขาเข้า ขาออก และ cache ที่ลูกค้าใช้จริงใน 30 วันล่าสุด</p>' : ''}</div>
        ${sp ? `<div class="card pay k4-paycard" id="pay"><div class="k4-pay-h"><div class="k4-pay-n">${esc(sp.name)} · ${fmtT(sp.tokens)} token · ${sp.days} วัน</div><div class="price">฿${baht(sp.price)}</div></div>
          ${me.balance >= sp.price ? `<button class="btn blue" data-buy="${sp.id}" style="margin:12px 0">จ่ายจากเครดิตที่มี (฿${baht(me.balance)})</button><p class="muted">หรือโอนผ่าน PromptPay</p>` : ''}<div class="k4-qr">${qr(sp.price)}</div>${slipForm('ส่งสลิปซื้อแพ็ก')}</div>` : ''}</div>
      ${sp ? '' : '<p class="muted k7-hint">แตะ "ซื้อแพ็กนี้" เพื่อชำระเงิน</p>'}</div>`; };
  // ต่ออายุแพลนที่ใช้อยู่: บอกก่อนจ่ายว่าใช้ได้ถึงวันไหน และลิมิตรอบใหม่เริ่มเมื่อไหร่ (กติกาเดียวกับ applyPayment ใน billing.js)
  const roundNote = p => {
    const u = me.usage || {}, exp = +me.plan?.expires || 0, reset = +u.resetWeek || 0, now = Date.now(); if (!p || me.plan?.id !== p.id || !(exp > now) || me.subs?.length || me.plan.team && me.plan.team.role !== 'owner') return '';
    const add = (period === 'year' ? 365 : p.days || 30) * 864e5, over = u.pctWeek >= 100 && reset > now, to = when((over ? now + Math.max(0, exp - reset) : exp) + add);
    return `<p class="sub-note" id="rnote">${ic('refresh', 'sm')}<span>${over ? L4(`ลิมิตรอบนี้เต็มแล้ว จ่ายแล้ว<b>เริ่มลิมิตรอบใหม่ทันที</b> ใช้ได้ถึง ${to}`, `This month’s limit is used up. <b>A new limit starts as soon as you pay</b>, good until ${to}`) : L4(`ใช้ได้ต่อถึง ${to}${reset > now ? ` · ลิมิตรอบใหม่เริ่ม ${when(reset)} ตามเดิม` : ''}${u.pctWeek >= 80 ? ' · ถ้าอยากได้ลิมิตใหม่ทันที รอให้รอบนี้เต็มก่อนแล้วค่อยต่อ' : ''}`, `Good until ${to}${reset > now ? `. Your next limit still starts ${when(reset)}` : ''}${u.pctWeek >= 80 ? '. To get a new limit right away, renew once this one is used up' : ''}`)}</span></p>`;
  };
  // รอบ 4 ชม./รอบสัปดาห์ของแพลนที่กำลังจะจ่าย: บอกก่อนจ่ายเสมอ และบอกว่ารอบย่อยเต็มไม่ต้องต่ออายุ
  const onlyPay = p => p?.only ? `<p class="sub-note" id="onlynote">${ic('alert', 'sm')}<span>${onlyD(p, 1)}${p.caps ? '<br>' + capsShort(p) : ''}</span></p>` : '';
  const capsPay = p => {
    const c = p?.caps, u = me.usage || {}, own = me.plan?.id === p?.id, m = limMost(u); if (!c || p.only && !(own && m.k !== 'mo' && m.pct >= 100)) return '';
    const keep = own && u.capsAt > Date.now() ? u.capsAt : 0, txt = c.from > Date.now() ? L4(`ชำระก่อน 1 ม.ค. 2570 เวลา 00:00 น. ใช้ลิมิตแบบเดิมได้จนครบเวลาที่ซื้อ ยอดที่ชำระหลังจากนั้น ${capsLine(c)}`, `Pay before 1 Jan 2027, 00:00 (Thai time) and that time keeps the old rule. Payments after that: ${capsLine(c)}`)
      : keep ? L4(`ลิมิตแบบเดิมใช้ได้ถึง ${when(keep)} หลังจากนั้น ${capsLine(c)}`, `You keep the old rule until ${when(keep)}. After that, ${capsLine(c)}`) : p.only ? L4(`แพลนนี้${capsLine(c)}`, `This plan allows ${capsLine(c)}`) : L4(`แพลนนี้${capsLine(c)} ลิมิตรวมทั้งแพลนเท่าเดิม`, `This plan allows ${capsLine(c)}. The total stays the same`);
    return `<p class="sub-note" id="capnote">${ic('clock', 'sm')}<span>${txt}${own && m.k !== 'mo' && m.pct >= 100 ? L4(` · <b>${limName(m.k)}เต็มอยู่ ใช้ต่อได้ ${when(m.reset)}</b> การต่ออายุเพิ่มวัน แต่ไม่ได้เริ่มรอบนี้ใหม่`, `. <b>${limName(m.k)} is full and usable again ${when(m.reset)}</b>. Renewing adds days but does not restart this window`) : ''}</span></p>`;
  };
  const untilPay = p => period === 'month' && p?.next ? `<p class="sub-note" id="untilnote">${ic('clock', 'sm')}<span>${k4Until(p)}${L4(' การต่ออายุหลังจากวันนั้นใช้ราคาใหม่', '. Renewals after that date use the new price')}</span></p>` : '';
  const afterMedia = p => seatsOf(p) > 1 ? '/studio?team=1' : '/studio'; // แพลนทีม: ไปหน้าที่มีลิงก์เชิญต่อเลย
  const mediaPay = p => { // บอกก่อนจ่ายว่าต่ออายุ เปลี่ยนแพลน หรือเปิดใหม่ (กติกาเดียวกับ grantMedia)
    const now = ms.plan?.own ? ms.plan : null, same = now && now.id === p.media && now.seats === seatsOf(p), crew = ms.team?.role === 'owner' ? ms.team.members.length - 1 : 0;
    return [!now ? L4('แยกจากแพลนแชต ถือพร้อมกันได้ ลิมิตไม่ปนกัน', 'Separate from your chat plan. You can hold both, each with its own limit.') : same ? now.left_pct < 2 ? L4('ต่ออายุ เริ่มรอบใหม่ทันทีเพราะลิมิตรอบนี้หมดแล้ว', 'Renewal. A new month starts right away because this one is used up.') : L4(`ต่ออายุ เพิ่ม 30 วันต่อจาก ${when(now.until)}`, `Renewal. Adds 30 days after ${when(now.until)}.`) : L4(`เปลี่ยนจาก ${now.name}${now.seats > 1 ? ` ${now.seats} ที่นั่ง` : ''} เริ่มรอบใหม่ทันที ลิมิตที่เหลือยกมาใช้ในรอบแรก`, `Changes from ${now.name}${now.seats > 1 ? ` with ${now.seats} seats` : ''}. A new month starts right away and what is left moves into it.`),
      crew && seatsOf(p) < 2 ? L4(`คนในทีมอีก ${crew} คนจะใช้ลิมิตร่วมกับคุณไม่ได้`, `The other ${crew} in your team will no longer share your limit.`) : ''].filter(Boolean).map(t => `<p class="sub-note">${ic('layers', 'sm')}<span>${esc(t)}</span></p>`).join(''); };
  // แพลนทีม: ใครเป็นหัวหน้า ต่อแพลนเดิมที่ปิดขายแล้วได้ หรือเพิ่มคนโดยจ่ายเฉพาะวันที่เหลือ · small = แพลนเล็กกว่าจำนวนคนในทีม จ่ายไม่ได้
  const chatTeam = p => p?.seats > 1 && !p.media && !p.contact, tooSmall = p => chatTeam(p) && myTeam && mt.members > p.seats, growTo = p => chatTeam(p) && myTeam?.live ? mt.grow?.find(g => g.id === p.id) : null;
  const teamPay = p => !chatTeam(p) ? '' : [myTeam?.old && myTeam.id === p.id ? L4('แพลนเดิมของทีม ไม่เปิดขายให้ทีมใหม่แล้ว แต่ทีมของคุณต่ออายุราคาเดิมได้', 'Your team’s plan is no longer sold to new teams, but you can renew it at the same price.') : '',
    !myTeam ? L4(`${me.plan?.team ? 'คุณเป็นสมาชิกของทีมอื่นอยู่ การซื้อนี้เปิดทีมใหม่ ' : ''}หลังจ่ายแล้วคุณเป็นหัวหน้าทีม เชิญได้อีก ${p.seats - 1} คนที่หน้าบัญชี ทุกคนใช้ลิมิตก้อนเดียวกัน`, `${me.plan?.team ? 'You are a member of another team. This opens a new one. ' : ''}After you pay, you own the team. Invite ${p.seats - 1} more people on the Account page. Everyone shares one limit.`) : myTeam.live && myTeam.id !== p.id ? L4(`เปลี่ยนจาก ${esc(myTeam.name)} เริ่มนับวันใหม่วันนี้ วันที่เหลือของแพลนเดิมทบให้ตามมูลค่า`, `Changes from ${esc(myTeam.name)}. The days start again today, and the days left are added by value.`) : ''].filter(Boolean).map(t => `<p class="sub-note" data-tnote>${ic('users', 'sm')}<span>${t}</span></p>`).join('');
  const growCard = p => { const g = growTo(p); return g ? `<section class="k4c-card k4c-wal" id="tgrow"><div><h2>${L4('จ่ายเฉพาะวันที่เหลือ', 'Pay only for the days left')}</h2><p>${L4(`วันนี้ ฿${baht(g.now)} สำหรับ ${mt.days} วันที่เหลือ ใช้ได้ถึง ${when(myTeam.expires)} ตามเดิม ลิมิตของรอบนี้เพิ่มตามวันที่เหลือ`, `฿${baht(g.now)} today for the ${mt.days} days left. It still runs until ${when(myTeam.expires)}, and this month’s limit grows by the days left.`)}</p></div>${me.balance >= g.now ? `<button class="k-btn primary" type="button" data-growgo>${L4(`จ่าย ฿${baht(g.now)} จากเครดิต`, `Pay ฿${baht(g.now)} from credit`)}</button>` : `<a class="k-btn primary" href="/plans?topup=1&amt=${Math.ceil(g.now - me.balance)}">${L4('เติมเครดิตก่อน', 'Top up first')}</a>`}</section>` : ''; };
  let noOff = false; // ลบโค้ดส่วนลดเดือนแรกออกเอง: ไม่ใส่กลับให้ในแพลนเดิม
  const offPay = p => p?.offer && coupon?.code === p.offer.code ? `<p class="sub-note" id="offnote">${ic('percent', 'sm')}<span>${firstOffL(p)}</span></p>` : '';
  const clipsPay = p => p?.clips ? `<p class="sub-note" id="clipnote">${ic('play', 'sm')}<span><b>${clipsL(p.clips)}</b> ${clipsHow(p.clips)}</span></p>` : '';
  const draw = () => {
    const op = tab === 'plan' && !coupon && !noOff && !renewSub && plans.find(x => x.id === sel); if (op && firstOff(op, period)) coupon = { code: op.offer.code, kind: 'percent', value: op.offer.pct, discount: Math.round((op.price - op.offer.price) * 100) / 100, total: op.offer.price }; // ส่วนลดทีมแรก: ใส่ให้เลย เซิร์ฟเวอร์ตรวจสิทธิ์อีกครั้งตอนจ่าย
    const shown = plans.find(x => x.id === sel)?.price; // ราคาที่หน้านี้แสดงอยู่: ส่งไปกับการจ่ายเงิน เผื่อราคาเปลี่ยนระหว่างที่เปิดค้างไว้
    const p = plans.find(x => x.id === sel), total = p ? Math.max(0, priceOf(p) - (coupon?.discount || 0)) : 0;
    if (tab === 'plan' && p) { // หน้าจ่ายเงินของแพลนที่เลือก (ตาม design/mockups/kyber-4/checkout.html) · id ของฟอร์มและปุ่มคงเดิม
      const renew = renewSub && renewSub.plan_id === p.id, P = (th, en) => UI1 ? L4(th, en) : en, len = period === 'year' ? P('1 ปี', '1 year') : (p.days || 30) === 30 ? P('1 เดือน', '1 month') : (p.days || 30) + P(' วัน', ' days'); // P: หน้าตาเดิมเป็นอังกฤษล้วน V1 มีสองภาษา
      page(appNav('/plans') + `<div class="wrap k4-shop k4m k4s k4b k4c"><a class="k4c-back" ${p.media ? 'href="/studio?plans=1"' : 'href="/plans" data-back'}>${UI1 ? V1.icon('left', 18) : k4i('arrow', 'icon flip')}${p.media ? P('แพลนวิดีโอและรูป', 'Video and picture plans') : P('แพลนและเติมเงิน', 'Plans and top-up')}</a>
        <h1>${renew ? P('ต่ออายุ', 'Renew') : P('ชำระค่า', 'Pay for')} <em>${esc(p.name)}</em></h1>
        <ol class="k4c-steps" aria-label="${P('ขั้นตอนชำระเงิน', 'Payment steps')}"><li aria-current="step"><span>1</span>${P('โอน', 'Transfer')}</li><li><span>2</span>${P('ส่งสลิป', 'Upload slip')}</li><li><span>3</span>${P('เสร็จ', 'Done')}</li></ol>
        <div class="k4c-grid" id="pay"><div class="k4c-main">${growCard(p)}${tooSmall(p) ? `<section class="k4c-card" id="tsmall"><h2>${P('แพลนนี้เล็กกว่าทีมของคุณ', 'This plan is too small for your team')}</h2><p>${P(`ทีมของคุณมี ${mt.members} คน แพลนนี้ใช้ได้ ${p.seats} คน เลือกขนาดที่พอ หรือนำคนออกจากทีมก่อน`, `Your team has ${mt.members} people and this plan covers ${p.seats}. Pick a larger size, or remove people from the team first.`)}</p><p class="row"><a class="k-btn primary" href="/plans?team=1">${P('เลือกขนาดอื่น', 'Pick another size')}</a> <a class="k-btn secondary" href="/account#sec-team">${P('จัดการทีม', 'Manage the team')}</a></p></section>` : total > 0 ? `
          ${me.balance >= total ? `<section class="k4c-card k4c-wal"><div><h2>${growTo(p) ? P('จ่ายเต็มเดือนจากเครดิต', 'Pay for a full month from credit') : P('จ่ายจากเครดิต', 'Pay from credit')}</h2><p>${P(`มี ฿${baht(me.balance)} แพลนเริ่มใช้ได้ทันที`, `Balance ฿${baht(me.balance)}. The plan starts right away.`)}</p></div><button class="k-btn primary" id="wpay">${P(`จ่าย ฿${baht(total)} จากเครดิต`, `Pay ฿${baht(total)} from credit`)}</button></section>` : ''}
          <section class="k4c-card"><h2><span class="num">1</span>${P('สแกนแล้วโอน', 'Scan and transfer')}</h2><div class="k4c-scan"><div class="k4-qr">${qr(total)}</div>
            <div class="k4c-info"><p class="exact"><span>${P('โอนยอดนี้พอดี', 'Transfer exactly')}</span><b>฿${baht(total)}</b><button type="button" class="k4c-copy" data-cp="${total}">${P('คัดลอก', 'Copy')}</button></p>
            <p class="rule"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.1"/></svg>${P('ยอดต้องตรงทุกบาท สแกนได้จากแอปธนาคารไทยทุกแอป', 'The amount must match to the baht. Scan with any Thai banking app.')}</p></div></div></section>
          <section class="k4c-card"><h2><span class="num">2</span>${P('ส่งสลิป', 'Upload your slip')}</h2>${slipForm(P('ส่งสลิป', 'Send slip'))}<ul class="k4c-rules"><li>${P('ส่งภายใน 2 ชั่วโมงหลังโอน ช้ากว่านั้นแอดมินตรวจให้', 'Upload within 2 hours of the transfer. Our team checks later ones by hand.')}</li><li>${P('สลิปหนึ่งใบใช้ได้ครั้งเดียว', 'Each slip works once.')}</li></ul></section>`
          : `<section class="k4c-card"><h2>${P('ไม่ต้องจ่าย', 'Nothing to pay')}</h2><p>${P('โค้ดของคุณครอบคลุมแพลนนี้แล้ว', 'Your coupon covers this plan.')}</p><button class="k-btn primary" id="free">${P('เปิดใช้แพลนด้วยโค้ด', 'Activate free plan with coupon')}</button></section>`}</div>
          <aside class="k4c-card k4c-order"><h2>${P('รายการ', 'Order')}</h2>
            ${renew ? `<p class="sub-note">${ic('refresh', 'sm')}<span>ต่ออายุใบ <b>${esc(renewSub.name)}</b> (หมดอายุ ${when(renewSub.expires)}) · เพิ่มวันให้ใบเดิม ไม่ได้ซื้อใบใหม่</span></p>` : p.media ? mediaPay(p) : me.subs?.length ? `<p class="sub-note">${ic('layers', 'sm')}<span>คุณมีแพลน ${me.subs.length} ใบ · ใบนี้เป็น<b>ใบใหม่</b> ลิมิตแยก ใช้พร้อมกันได้ · อยากต่อเวลาใบเดิม กด "ต่ออายุใบนี้" ที่หน้าบัญชี</span></p>` : roundNote(p)}${offPay(p)}${clipsPay(p)}${teamPay(p)}${untilPay(p)}${onlyPay(p)}${capsPay(p)}
            <dl><div><dt>${esc(p.name)}</dt><dd>${len}</dd></div><div><dt>${P('ราคา', 'Price')}</dt><dd>${seatsOf(p) > 1 ? '' : k4Was(p, period)}${fmtPlanPrice(priceOf(p))}</dd></div>${coupon?.discount ? `<div><dt>${P('โค้ด', 'Coupon')} ${esc(coupon.code)}</dt><dd>−${fmtPlanPrice(coupon.discount)}</dd></div>` : ''}<div class="tot"><dt>${P('รวม', 'Total')}</dt><dd class="price">${fmtPlanPrice(total)}</dd></div></dl>
            ${getCur() === 'USD' && total > 0 ? `<p class="k4c-fine">${P(`จ่ายเป็นเงินบาท ยอดโอน PromptPay: ฿${baht(total)}`, `You pay in baht. PromptPay transfer amount: ฿${baht(total)}`)}</p>` : ''}
            ${p.per_seat ? `<div class="seat-row"><span>${P('จำนวนที่นั่ง', 'Seats')}</span><button type="button" class="btn out sm" data-seat="-1" aria-label="${P('ลดหนึ่งที่นั่ง', 'One seat fewer')}"${seatsOf(p) <= (p.seats || 3) ? ' disabled' : ''}>−</button><b id="seatn">${seatsOf(p)}</b><button type="button" class="btn out sm" data-seat="1" aria-label="${P('เพิ่มหนึ่งที่นั่ง', 'One more seat')}"${seatsOf(p) >= (p.seat_max || 100) ? ' disabled' : ''}>+</button><small class="muted">${P(`฿${baht(period === 'year' && p.price_year ? p.price_year : p.price)} ต่อคน อย่างน้อย ${p.seats || 3} ที่นั่ง`, `฿${baht(period === 'year' && p.price_year ? p.price_year : p.price)} per person, at least ${p.seats || 3} seats`)}</small></div>` : ''}
            <form id="cf" class="k4c-coupon"${p.media ? ' hidden' : ''}><input name="code" placeholder="${P('โค้ดส่วนลด', 'Coupon code')}" aria-label="${P('โค้ดส่วนลด', 'Coupon code')}" value="${esc(coupon?.code || qs().get('coupon') || '')}" autocapitalize="characters"><button class="btn out sm">${P('ใช้โค้ด', 'Apply')}</button></form>
            <div class="err" id="ce"></div>${curSegHTML()}</aside></div>
        ${footer()}</div>`);
      const bk = app.querySelector('[data-back]'); if (bk) bk.onclick = e => { e.preventDefault(); sel = null; coupon = null; draw(); scrollTo(0, 0); };
    } else if (UI1 && window.V1P) page(appNav('/plans') + V1P.shop({ plans, tab, aud, period, setPer: v => { period = v; coupon = null; }, setAud: v => { aud = v; }, packs: tab === 'packs' ? packsHTML() : '', hasPacks: tp?.packs?.length || tp?.mine?.length, amt0, full,
      over: me.plan?.paid && tab === 'topup' ? `<label class="sw-row v-over"${full ? ' data-full' : ''}><span class="sw"><input type="checkbox" id="tpov" ${me.wallet_overflow ? 'checked' : ''}><span></span></span><span><b>${L4('ใช้เครดิตต่อเมื่อลิมิตแพลนเต็ม', 'Keep going with credit when the plan is full')}</b><small>${full ? L4('ลิมิตเต็มอยู่ตอนนี้ เปิดแล้วใช้ต่อได้ทันที', 'Your plan is full now. Turn this on to keep going right away.') : L4('คิดตามราคาจริงต่อ token ปิดได้ทุกเมื่อ', 'Billed per token. Turn it off any time.')}</small></span></label>` : '',
      pay: tab === 'topup' ? `<div id="tq" class="k4-qr">${qr(amt0)}</div>${slipForm(L4('ส่งสลิปเติมเงิน', 'Send slip'))}` : '', cmp: tab === 'plan' ? cmpTable(cmpOf(plans)) : '',
      hist: pays.length ? `<section class="v-hist"><h2>${L4('ประวัติการชำระ', 'Payments')}</h2><div class="tw"><table class="tbl"><tr><th>${L4('วันที่', 'Date')}</th><th>${L4('รายการ', 'Item')}</th><th>${L4('ยอด', 'Amount')}</th><th>${L4('สถานะ', 'Status')}</th><th></th></tr>${pays.map(x => `<tr><td>${when(x.created_at)}</td><td>${x.kind === 'topup' ? L4('เติมเครดิต', 'Credit top-up') : x.kind === 'pack' ? esc(x.plan_name || 'Token pack') : esc(x.plan_name) + (x.period === 'year' ? L4(' (รายปี)', ' (yearly)') : '')}</td><td>฿${baht(x.amount)}</td><td>${PAY_STATUS[x.status] || esc(x.status)}</td><td>${x.status === 'approved' ? `<a href="/receipt?id=${x.id}">${L4('ใบเสร็จ', 'Receipt')}</a>` : x.status === 'rejected' && x.created_at > Date.now() - 30 * 864e5 ? (x.review ? `<span class="warn">${L4('รอแอดมินตรวจ', 'Being checked')}</span>` : `<button type="button" class="btn out sm" data-rv="${x.id}">${L4('ขอให้แอดมินตรวจ', 'Ask for a check')}</button>`) : ''}</td></tr>`).join('')}</table></div></section>` : '' }));
    else
    page(appNav('/plans') + `<div class="wrap k4-shop k4m k4s k4b"><section class="shop-hero"><h1>Plans and top-up</h1>
      <dl class="k4b-sum"><div><dt>Current plan</dt><dd>${esc(me.plan.name)}</dd>${me.plan.expires ? `<p>Expires ${when(me.plan.expires)}</p>` : ''}</div>
        ${me.usage ? `<div><dt>Limit used</dt><dd>${Math.round(+me.usage.pctWeek || 0)}%</dd><div class="meter" role="img" aria-label="${Math.round(+me.usage.pctWeek || 0)} percent of the monthly limit used"><i style="width:${Math.min(100, Math.max(0, +me.usage.pctWeek || 0))}%"></i></div>${me.usage.resetWeek ? `<p>Resets ${when(me.usage.resetWeek)}</p>` : ''}</div>` : ''}
        <div><dt>Credit</dt><dd>฿${baht(me.balance)}</dd><p><button type="button" class="k4b-link" data-tab="topup">Top up credit</button></p></div></dl>
      <div class="shop-ctl k4b-ctl"><div class="seg k4b-tabs"><button data-tab="plan" class="${tab === 'plan' ? 'on' : ''}">Buy plan</button>${tp?.packs?.length || tp?.mine?.length ? `<button data-tab="packs" class="${tab === 'packs' ? 'on' : ''}">Token packs</button>` : ''}<button data-tab="topup" class="${tab === 'topup' ? 'on' : ''}">Top up credit</button></div>${curSegHTML()}${tab === 'plan' && hasYear ? `<div class="seg"><button data-per="month" class="${period === 'month' ? 'on' : ''}">Monthly</button><button data-per="year" class="${period === 'year' ? 'on' : ''}">Yearly</button></div>` : ''}${tab === 'plan' && hasTeam ? `<div class="seg"><button data-aud="solo" class="${aud === 'solo' ? 'on' : ''}">Personal</button><button data-aud="team" class="${aud === 'team' ? 'on' : ''}">Team</button></div>` : ''}</div></section>
      ${tab === 'packs' ? packsHTML() : tab === 'plan' ? `
        ${aud === 'team' ? '<p class="muted" style="text-align:center;margin:-4px 0 16px">แพ็กเกจเดียว ใช้ร่วมกันหลายคน ซื้อแล้วคุณเป็นหัวหน้าทีม เชิญสมาชิกได้ที่หน้าบัญชี</p>' : ''}
        
        <div class="k4-buy${p ? ' on' : ''}"><div class="k4-buy-l">${planCards(plans.filter(x => x.price > 0 && (aud === 'team' ? x.seats > 1 : x.seats <= 1) && (period === 'month' || x.price_year > 0)), sel, period)}</div>
        ${p ? `<div class="card pay k4-paycard" id="pay">${renewSub && renewSub.plan_id === p.id ? `<p class="sub-note">${ic('refresh', 'sm')}<span>ต่ออายุใบ <b>${esc(renewSub.name)}</b> (หมดอายุ ${when(renewSub.expires)}) · เพิ่มวันให้ใบเดิม ไม่ได้ซื้อใบใหม่</span></p>` : me.subs?.length ? `<p class="sub-note">${ic('layers', 'sm')}<span>คุณมีแพลน ${me.subs.length} ใบ · ใบนี้เป็น<b>ใบใหม่</b> ลิมิตแยก ใช้พร้อมกันได้ · อยากต่อเวลาใบเดิม กด "ต่ออายุใบนี้" ที่หน้าบัญชี</span></p>` : roundNote(p)}${offPay(p)}${untilPay(p)}${onlyPay(p)}${capsPay(p)}<div class="k4-pay-h"><div class="k4-pay-n">${esc(p.name)} · ${period === 'year' ? '1 ปี' : (p.days || 30) + ' วัน'}</div>
          <div class="price">${coupon?.discount ? `<s class="muted" style="font-size:20px">${fmtPlanPrice(priceOf(p))}</s> ` : ''}${fmtPlanPrice(total)}${getCur() === 'USD' && total > 0 ? `<div class="muted" style="font-size:13px;margin-top:4px">ยอดโอน PromptPay: ฿${baht(total)}</div>` : ''}</div></div>${p.per_seat ? `<div class="seat-row"><span>จำนวนที่นั่ง</span><button type="button" class="btn out sm" data-seat="-1">−</button><b id="seatn">${seatsOf(p)}</b><button type="button" class="btn out sm" data-seat="1">+</button><small class="muted">฿${baht(period === 'year' && p.price_year ? p.price_year : p.price)} / คน · ขั้นต่ำ ${p.seats || 3} คน</small></div>` : ''}
          <form id="cf" class="row" style="max-width:400px;margin:0 auto;flex-wrap:nowrap"><input name="code" placeholder="โค้ดคูปอง" value="${esc(coupon?.code || qs().get('coupon') || '')}" autocapitalize="characters"><button class="btn out sm">Apply</button></form>
          <div class="err" id="ce"></div>
          ${me.balance >= total && total > 0 ? `<button class="btn blue" id="wpay" style="margin:12px 0">Pay from credit (฿${baht(me.balance)})</button><p class="muted">หรือโอนผ่าน PromptPay</p>` : ''}
          ${total > 0 ? `<div class="k4-qr">${qr(total)}</div>` + slipForm('ส่งสลิป') : '<button class="btn blue" id="free" style="margin-top:12px">Activate free plan with coupon</button>'}</div>` : ''}</div>
        ${cmpTable(plans.filter(x => x.price > 0 && (aud === 'team' ? x.seats > 1 : x.seats <= 1)))}
        ${p ? '' : '<p class="muted" style="text-align:center">แตะแพลนเพื่อชำระเงิน</p>'}
        <p class="shop-quote"><button type="button" class="btn out" id="quote">ขอใบเสนอราคาสำหรับองค์กร</button> <a class="btn out" href="/pricing">See per-token pricing</a></p>`
      : `<div class="k6 k7 k7-in k7-top"><div class="k7-amt">
          <label for="amt">จำนวนเงิน (บาท)</label><div class="k7-amt-in"><span>฿</span><input id="amt" type="number" inputmode="decimal" min="${+site.topup_min || 10}" max="50000" step="1" value="${amt0}"></div>
          <div class="k6-chips">${[100, 300, 500, 1000].map(v => `<button type="button" data-amt="${v}">฿${v}</button>`).join('')}</div>
          <p class="k6-sub">เครดิตใช้กับ API สำหรับนักพัฒนา ใช้ต่อเมื่อลิมิตแพลนเต็ม (เปิดได้ในหน้าบัญชี) และจ่ายค่าแพลน</p>
          ${me.plan?.paid ? `<div class="tp-over${full ? ' on' : ''}"><label class="sw-row"><span class="sw"><input type="checkbox" id="tpov" ${me.wallet_overflow ? 'checked' : ''}><span></span></span><span><b>${L4('ใช้เครดิตต่อเมื่อลิมิตแพลนเต็ม', 'Keep going with credit when the plan is full')}</b><small>${full ? L4(`ลิมิตเต็มอยู่ตอนนี้ เปิดแล้วใช้ API และแชตต่อได้ทันที (มี ฿${baht(me.balance)})`, `Your plan is full now. Turn this on to continue at once (฿${baht(me.balance)} left)`) : L4('คิดตามราคาขายต่อ token ปิดได้ทุกเมื่อ', 'Billed per token. Turn it off any time.')}</small></span></label></div>` : ''}</div>
        <div class="card pay k4-paycard"><div id="tq" class="k4-qr">${qr(amt0)}</div>${slipForm('ส่งสลิปเติมเงิน')}</div></div>`}
      ${pays.length ? `<div class="card k4-hist"><h2 class="k4-hist-t">ประวัติการชำระ</h2><div class="tw"><table class="tbl"><tr><th>วันที่</th><th>รายการ</th><th>ยอด</th><th>สถานะ</th><th></th></tr>
        ${pays.map(x => `<tr><td>${when(x.created_at)}</td><td>${x.kind === 'topup' ? 'เติมเครดิต' : x.kind === 'pack' ? esc(x.plan_name || 'แพ็ก Token') : esc(x.plan_name) + (x.period === 'year' ? ' (รายปี)' : '')}</td><td>฿${baht(x.amount)}</td><td>${PAY_STATUS[x.status] || esc(x.status)}</td><td>${x.status === 'approved' ? `<a href="/receipt?id=${x.id}">ใบเสร็จ</a>` : x.status === 'rejected' && x.created_at > Date.now() - 30 * 864e5 ? (x.review ? '<span class="warn">รอแอดมินตรวจ</span>' : `<button class="btn out sm" data-rv="${x.id}">ให้แอดมินตรวจ</button>`) : ''}</td></tr>`).join('')}</table></div></div>` : ''}
      ${footer()}</div>`);
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
    app.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => { localStorage.setItem('cur', b.dataset.cur); draw(); });
    app.querySelectorAll('[data-aud]').forEach(b => b.onclick = () => { aud = b.dataset.aud; if (aud === 'try') period = 'month'; sel = null; coupon = null; draw(); });
    app.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { period = b.dataset.per; coupon = null; if (sel && !plans.find(x => x.id === sel)?.price_year && period === 'year') sel = null; draw(); });
    app.querySelectorAll('[data-plan]').forEach(t => t.onclick = () => { const ask = plans.find(x => x.id === +t.dataset.plan); if (ask && planAsk(ask)) return go(k4Href(ask)); sel = +t.dataset.plan; coupon = null; noOff = false; if (period === 'year' && !plans.find(x => x.id === sel)?.price_year) period = 'month'; draw(); scrollTo(0, 0); }); // แพลนที่ไม่มีราคารายปี (ลอง 7 วัน) จ่ายตามรอบของมันเสมอ
    $('#cf')?.addEventListener('submit', async e => {
      e.preventDefault(); const code = new FormData(e.target).get('code').trim();
      if (!code) { coupon = null; noOff = true; return draw(); }
      try { coupon = await api('/coupon/check', { method: 'POST', body: { code, plan_id: sel, period, seats, shown } }); draw(); } catch (x) { $('#ce').textContent = x.message; }
    });
    const submit = async (fd, btn, errBox) => {
      btn.disabled = true;
      try { const r = await api('/pay', { method: 'POST', body: fd }); await loadMe(); if (r.approved && tab === 'topup' && full && !me.wallet_overflow && await confirmSheet(L4(`เติมแล้ว ตอนนี้มีเครดิต ฿${baht(me.balance)} แต่ลิมิตแพลนยังเต็มอยู่ ให้ใช้เครดิตต่อเลยไหม?`, `You now have ฿${baht(me.balance)} of credit, but your plan is still full. Keep going with it?`), { title: L4('ใช้เครดิตต่อ', 'Keep going with credit'), ok: L4('ใช้เครดิตต่อ', 'Use credit') })) await overflow(true); const mp = plans.find(x => x.id === sel && x.media); if (r.approved && mp && tab === 'plan') { toast(L4('ชำระเงินแล้ว แพลนเริ่มใช้ได้ทันที', 'Paid. Your plan starts now.'), 'ok'); go(afterMedia(mp)); } else if (r.approved) go(UI1 && (me.first?.ask || me.first?.goal) ? `/start?paid=${r.id}` : `/receipt?id=${r.id}`); else { toast(r.wait_bank ? 'ส่งสลิปแล้ว ธนาคารยังไม่ส่งข้อมูลสลิปนี้ ระบบจะตรวจซ้ำเองภายใน 5 นาที' : 'ส่งสลิปแล้ว รอแอดมินตรวจ', 'ok'); boot(); } }
      catch (x) { errBox.textContent = x.message; btn.disabled = false; if (x.data?.pay_id) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn out sm'; b.style.marginTop = '8px'; b.textContent = 'ให้แอดมินตรวจสลิปนี้'; b.onclick = () => askReview(x.data.pay_id, b); errBox.append(document.createElement('br'), b); } }
    };
    document.querySelectorAll('[data-seat]').forEach(b => b.onclick = () => { const p = plans.find(x => x.id === sel); seats = Math.max(p.seats || 3, Math.min(p.seat_max || 100, seatsOf(p) + +b.dataset.seat)); coupon = null; draw(); });
    const planFd = () => { const fd = new FormData(), mp = plans.find(x => x.id === sel)?.media; if (mp) { fd.append('kind', 'media'); fd.append('media_id', mp); if (seats || seatsOf(plans.find(x => x.id === sel)) > 1) fd.append('seats', seatsOf(plans.find(x => x.id === sel))); return fd; } fd.append('plan_id', sel); fd.append('period', period); if (shown > 0) fd.append('shown', shown); if (renewSub && renewSub.plan_id === sel) fd.append('sub_id', renewSub.id); if (seats) fd.append('seats', seats); if (coupon) fd.append('coupon', coupon.code); return fd; };
    $('#wpay')?.addEventListener('click', async e => { if (!await confirmSheet(`หัก ฿${baht(total)} จากเครดิตเพื่อเปิดแพลนนี้?`, { title: 'ยืนยันการชำระเงิน', ok: 'Pay now' })) return; if (p.media) { e.target.disabled = true; try { await api(`/studio/plans/${p.media}/buy`, { method: 'POST', body: { seats: seatsOf(p), shown: total } }); await loadMe(); return go(afterMedia(p)); } catch (x) { $('#ce').textContent = x.message; e.target.disabled = false; return; } } const fd = planFd(); fd.append('wallet', '1'); submit(fd, e.target, $('#ce')); });
    app.querySelector('[data-growgo]')?.addEventListener('click', async () => { if (await teamGrow(growTo(p), myTeam)) go('/account#sec-team'); });
    $('#free')?.addEventListener('click', e => submit(planFd(), e.target, $('#ce')));
    const ov = $('#tpov'); if (ov) ov.onchange = async () => { ov.disabled = true; await overflow(ov.checked); ov.checked = !!me.wallet_overflow; ov.disabled = false; };
    const amt = $('#amt');
    if (amt) {
      const upd = () => { $('#tq').innerHTML = qr(Math.max(0, Math.round(+amt.value || 0))); };
      amt.oninput = upd; app.querySelectorAll('[data-amt]').forEach(b => b.onclick = () => { amt.value = b.dataset.amt; upd(); });
    }
    app.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => copy(b.dataset.cp, b));
    app.querySelectorAll('[data-rv]').forEach(b => b.onclick = () => askReview(+b.dataset.rv, b));
    app.querySelectorAll('[data-pack]').forEach(b => b.onclick = () => { selPack = +b.dataset.pack; draw(); $('#pay')?.scrollIntoView({ behavior: 'smooth' }); });
    app.querySelectorAll('[data-buy]').forEach(b => b.onclick = async () => {
      const p = tp.packs.find(x => x.id === +b.dataset.buy); if (!p) return;
      if (!await confirmSheet(`ซื้อ ${p.name} ฿${baht(p.price)} (ใช้ได้ ${p.days} วัน) โดยหักจากเครดิต?`, { title: 'แพ็กเหมา Token', ok: 'ซื้อ' })) return;
      b.disabled = true;
      try { await api('/token-packs/' + p.id + '/buy', { method: 'POST' }); toast('ซื้อแพ็กแล้ว ใช้งานได้ทันที', 'ok'); await loadMe(); Object.assign(tp, await api('/token-packs')); draw(); }
      catch (x) { toast(x.message, 'bad'); b.disabled = false; }
    });

    $('#quote')?.addEventListener('click', () => quoteSheet(plans));
    $('#f')?.addEventListener('submit', e => {
      e.preventDefault(); const fd = tab === 'plan' ? planFd() : new FormData();
      if (tab === 'packs') { fd.append('kind', 'pack'); fd.append('pack_id', selPack); }
      fd.append('slip', new FormData(e.target).get('slip'));
      if (tab === 'topup') { fd.append('kind', 'topup'); fd.append('amount', Math.round(+amt.value || 0)); }
      submit(fd, e.submitter, $('#e'));
    });
    if (UI1) window.V1P?.shopBind();
  };
  draw();
  const cq = qs().get('coupon'); // ลิงก์จากอีเมล/แจ้งเตือนต่ออายุ: ใส่โค้ดให้เลย
  if (cq && sel && tab === 'plan') try { const c = await api('/coupon/check', { method: 'POST', body: { code: cq, plan_id: sel, period, shown: plans.find(x => x.id === sel)?.price } }); if (!(coupon?.discount > c.discount)) coupon = c; draw(); } catch (x) { toast(x.message, 'bad'); }
  if ((cq || wantPlan) && sel && tab === 'plan') scrollTo(0, 0); // ลิงก์ต่ออายุ: เลื่อนไปที่ช่องจ่ายเงินเลย แม้โค้ดหมดอายุแล้ว (เดิมโค้ดใช้ไม่ได้ = ค้างอยู่บนสุดของหน้า)
}


// ---------- หน้าราคาต่อ token · Kyber 4.0 (ตามดีไซน์ design/mockups/kyber-4/pricing.html · ตั้งค่าในหลังบ้าน → โมเดล / ตั้งค่า) ----------
// ตารางราคาทุกโมเดล (ราคาเราคู่ราคาทางการที่ขีดฆ่า) + ผลงานจริงของโมเดล (SHOWCASE ใน app.js) + เครื่องคิดเงิน · ราคาทั้งหมดมาจาก /api/pricing
async function pricing() {
  await Promise.all([k4Need(), UI1 && v1Need()]); const V = UI1 && window.V1P;
  const [d, lb] = await Promise.all([api('/pricing'), api('/leaderboard').catch(() => [])]);
  const L = L4;
  let per = 'M', famOn = '', query = '', all = false; try { per = localStorage.getItem('per') || (V ? 'Q' : 'M'); if (per === 'Q' && !V) per = 'M'; } catch { /* ไม่มีที่เก็บ */ }
  const unit = () => per === 'M' ? L('ต่อ 1M token', 'per 1M tokens') : L('ต่อ 1K token', 'per 1K tokens'), f = v => money(toCur(per === 'K' ? v / 1000 : v));
  const day = t => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: '2-digit' });
  const period = p => L('โปรโมชั่น', 'Promotion') + (p.start && p.end ? ` ${day(p.start)} – ${day(p.end)}` : p.end ? L(' ถึง ', ' until ') + day(p.end) : p.start ? L(' ตั้งแต่ ', ' from ') + day(p.start) : '');
  const fam = n => /uncen/i.test(n) ? 'Uncen' : k4Fam(n), fams = ['ChatGPT', 'Claude', 'Gemini', 'DeepSeek', 'Grok', 'Uncen', 'Other'].filter(k => d.models.some(m => fam(m.name) === k));
  // ถูกกว่าราคาทางการกี่ % (เทียบที่ Output เหมือนหน้าแรก) · ราคาทางการตั้งเป็น USD ต่อ 1M token ในหลังบ้าน
  const offPct = m => m.official?.in > 0 && m.official?.out > 0 && m.out > 0 ? Math.round((1 - m.out / (m.official.out * usdRate())) * 100) : 0;
  const cheapest = d.plans.filter(p => p.price > 0).sort((a, b) => a.price - b.price)[0];
  if (cheapest) try { localStorage.setItem('k5p', fmtPlanPrice(cheapest.price)); } catch { /* ไม่มีที่เก็บ */ }
  const pr = (m, k) => `${curSign()}${f(m[k])}`;
  const off = (m, k) => +m.official?.[k] > 0 ? `<s><span class="sr-only">Official price </span>${curSign()}${f(m.official[k] * usdRate())}</s>` : '';
  // ค่าใช้จ่ายต่อข้อความทั่วไป: ถูกมาก (ต่ำกว่า 0.1) บอกเป็น "กี่ข้อความต่อ 1 บาท/ดอลลาร์" จะอ่านง่ายกว่าเลขทศนิยมเล็กๆ
  const msgLine = m => { const v = toCur(m.req || (2000 * m.in + 500 * m.out) / 1e6); return v > 0 && v < 0.1 ? L(`≈ <b>${num(Math.floor(1 / v))} ข้อความ</b> ต่อ ${curSign()}1`, `≈ <b>${num(Math.floor(1 / v))} messages</b> per ${curSign()}1`) : L(`≈ <b>${curSign()}${money(v)}</b> ต่อข้อความ${m.req ? '' : 'ทั่วไป'}`, `≈ <b>${curSign()}${money(v)}</b> per ${m.req ? '' : 'typical '}message`); };
  const pills = m => `${m.promo ? `<span class="k4-pill sale">${L(`ลด ${m.promo.pct}%`, `${m.promo.pct}% off`)}</span>` : ''}${m.offer?.less ? `<span class="k4-pill sale">${L(`ลิมิต −${m.offer.less}%`, `Limit −${m.offer.less}%`)}</span>` : ''}${m.pricey ? '<span class="k4-pill hot">แพงพิเศษ</span>' : ''}`;
  const tags = m => [m.vision ? L('อ่านรูป', 'Vision') : '', m.effort ? 'Thinking' : '', L(`ใช้ลิมิต ×${m.multiplier}`, `Uses limit ×${m.multiplier}`) + (m.offer?.less ? L(` · ช่วงโปรใช้ลิมิตน้อยลง ${m.offer.less}%${m.offer.until ? ' ถึง ' + day(m.offer.until) : ''}`, ` · uses ${m.offer.less}% less of the limit${m.offer.until ? ' until ' + day(m.offer.until) : ' for now'}`) : m.lim != null && m.lim !== 1 ? L(` · หักจริง ×${m.lim}`, ` · billed ×${m.lim}`) : '')].filter(Boolean).join(' · ');
  const inPlans = m => [...new Set(m.plans.map(id => d.plans.find(p => p.id === id)).filter(Boolean).map(p => p.seats > 1 ? teamFam(p) : p.name))].map(esc).join(' · ') || L('ยังไม่อยู่ในแพลนไหน', 'Not in any plan yet');
  const tryBtn = (m, cls, t) => `<a class="k-btn ${cls}" href="/chat" data-try="${m.id}">${t}</a>`;
  const cell = (m, k, n) => `<td class="cost"><span class="colname" aria-hidden="true">${n}</span>${+m[k] > 0 ? pr(m, k) + off(m, k) : '<span class="unavailable">—</span>'}</td>`;
  // ราคาขั้นที่ 2 เมื่อหนึ่งคำขอยาวถึงเกณฑ์ของโมเดล: ต่อ 1M token เป็นแถวใต้ราคาปกติ · ต่อคำถามอยู่ในรายละเอียด · บรรทัดเหนือตารางเห็นทุกมุมมอง
  const longP = m => m.long && !m.req ? { in: m.in * m.long.in, cache: m.cache * m.long.in, cache_write: m.cache_write * m.long.in, out: m.out * m.long.out } : null, longCols = [['in', 'Input'], ['cache', 'Cache read'], ['cache_write', 'Cache write'], ['out', 'Output']];
  const longRow = m => { const p = per !== 'Q' && longP(m); return p ? `<tr class="k4-long"><th scope="row">${L(`ตั้งแต่ ${m.long.k}K token ต่อคำขอ`, `From ${m.long.k}K tokens per request`)}</th>${longCols.map(([k, n]) => `<td class="cost"><span class="colname" aria-hidden="true">${n}</span>${p[k] > 0 ? pr(p, k) : '<span class="unavailable">—</span>'}</td>`).join('')}<td></td></tr>` : ''; };
  const longDet = m => { const p = per === 'Q' && longP(m); return p ? `<p>${L(`ตั้งแต่ ${m.long.k}K token ต่อคำขอ`, `From ${m.long.k}K tokens per request`)}: ${longCols.filter(([k]) => p[k] > 0).map(([k, n]) => `${n} ${pr(p, k)}`).join(' · ')} ${L('ต่อ 1M token', 'per 1M tokens')}</p>` : ''; };
  const longNote = () => { const T = d.models.filter(longP); if (!T.length) return ''; const ks = T.map(m => m.long.k), k = [...ks].sort((a, b) => ks.filter(x => x === b).length - ks.filter(x => x === a).length)[0], M = T.find(m => m.long.k === k).long, r = v => Math.round(v * 2) / 2, odd = T.filter(m => m.long.k !== k).map(m => [esc(m.name), `${m.long.k}K`, r(m.long.out) === r(M.out) ? '' : ` Output ×${r(m.long.out)}`]);
    return `<p class="rate k4-longn">${L(`บางโมเดลคิดราคาสูงขึ้นทั้งคำขอเมื่อยาวตั้งแต่ ${k}K token: Input และ Cache ราว ×${r(M.in)} · Output ราว ×${r(M.out)}${odd.length ? ` (${odd.map(([n, x, o]) => `${n}: ตั้งแต่ ${x}${o && ',' + o}`).join(' · ')})` : ''} โมเดลอื่นราคาเดียวทุกความยาว${per === 'Q' ? ' แตะชื่อโมเดลเพื่อดูราคา' : ''}`, `Some models bill the whole request at a higher rate from ${k}K tokens: about ×${r(M.in)} on input and cache, about ×${r(M.out)} on output${odd.length ? ` (${odd.map(([n, x, o]) => `${n}: from ${x}${o && ',' + o}`).join('; ')})` : ''}. The others cost the same at any length.${per === 'Q' ? ' Tap a model for its rates.' : ''}`)}</p>`; };
  // แถวโมเดล: แตะชื่อเพื่อเปิดรายละเอียด (แท็ก ตัวคูณลิมิต แพลนที่มี ค่าต่อข้อความ ปุ่มลองใช้)
  const row = m => { const pct = offPct(m), id = 'k4m' + m.id;
    return `<tr data-fam="${fam(m.name)}"${m.promo ? ' class="k4-promo-row"' : ''}><th scope="row"><button type="button" class="k4-mx" aria-expanded="false" aria-controls="${id}"><div>${k4Logo(m.name)}<span class="k4-st-dot" data-st="${esc(m.name)}"></span>${esc(m.name)}${pills(m)}</div>${m.note ? `<small>${esc(m.note)}</small>` : ''}</button></th>
      ${m.req ? `<td colspan="4" class="request">${curSign()}${money(toCur(m.req))} <span>${L('ต่อ 1 request', 'per request')}</span></td>` : cell(m, 'in', 'Input') + cell(m, 'cache', 'Cache read') + cell(m, 'cache_write', 'Cache write') + cell(m, 'out', 'Output')}
      <td class="saving${pct > 0 ? '' : ' unavailable'}">${pct > 0 ? `<span>${L(`ถูกกว่า ${pct}%`, `${pct}% less`)}</span>` : '—'}</td></tr>${longRow(m)}
      <tr class="k4-mdet" id="${id}" hidden><td colspan="6"><div>${m.promo ? `<p class="k4-promo">${period(m.promo)} · ${L('ราคาปกติ', 'normally')} ${m.req ? '' : `Input ${curSign()}${f(m.promo.in)} · Output ${curSign()}${f(m.promo.out)}`}</p>` : ''}
        ${longDet(m)}<p>${tags(m)}</p><p>${L('อยู่ในแพลน', 'In plans')}: ${inPlans(m)}</p><p>${msgLine(m)}${m.req ? '' : ` <small>${L('(ถาม+ประวัติ ~2,000 token · ตอบ ~500 token)', '(question and history ~2,000 tokens · answer ~500 tokens)')}</small>`}</p>
        <p class="k4-stl"><span data-stl="${esc(m.name)}"></span></p>${tryBtn(m, 'secondary small', 'Try it')}</div></td></tr>`; };
  const rowQ = m => row(m).replace(/<\/th>[\s\S]*?<\/tr>/, () => '</th>' + V.qCells(m) + '</tr>').replace('colspan="6"', 'colspan="4"');
  const PREVIEW = 8;
  const rows = () => {
    const q = query.toLowerCase().trim(), hit = d.models.filter(m => (!famOn || fam(m.name) === famOn) && m.name.toLowerCase().includes(q)), pv = !famOn && !q, vis = pv && !all ? leadModels(hit, PREVIEW) : hit;
    $('#k4Rows').innerHTML = vis.map(per === 'Q' ? rowQ : row).join(''); $('.token-prices').hidden = !hit.length; $('#k4Empty').hidden = !!hit.length; $('#k4Clear').hidden = !query;
    $('#results-count').textContent = (vis.length === hit.length ? hit.length : L(`${vis.length} จาก ${hit.length}`, `${vis.length} of ${hit.length}`)) + L(' โมเดล', hit.length === 1 ? ' model' : ' models');
    const mo = $('#k4MoreM'); mo.hidden = !pv || hit.length <= PREVIEW; mo.setAttribute('aria-expanded', String(all)); mo.querySelector('span').textContent = all ? 'Show fewer models' : `Show all ${d.models.length} models`;
    app.querySelectorAll('.k4-mx').forEach(b => b.onclick = () => { const t = $('#' + b.getAttribute('aria-controls')), on = t.hidden; t.hidden = !on; b.setAttribute('aria-expanded', String(on)); });
    app.querySelectorAll('#k4Rows [data-try]').forEach(a => a.onclick = () => { try { localStorage.setItem('model', a.dataset.try); } catch { /* ไม่มีที่เก็บ */ } }); // เปิดแชตด้วยโมเดลนี้
    paintStatus();
  };
  let stMap = null;
  const paintStatus = () => { if (!stMap) return; app.querySelectorAll('[data-st]').forEach(x => { const s = stMap.get(x.dataset.st); if (s) x.classList.add(s === 'ok' ? 'ok' : 'bad'); });
    app.querySelectorAll('[data-stl]').forEach(x => { const s = stMap.get(x.dataset.stl); if (s) x.textContent = s === 'ok' ? L('สถานะ: ใช้งานได้ปกติ', 'Status: running normally') : L('สถานะ: มีปัญหา', 'Status: degraded'); }); };
  const show = SHOWCASE[0], sm = show && d.models.find(m => m.name.startsWith(show.model));
  const proof = () => !sm ? '' : `<section class="proof k-wrap section" aria-labelledby="k4ProofH"><div class="proof-copy reveal">
      <h2 id="k4ProofH">${L('ดูผลงานก่อนจ่าย', 'See it before you pay.')}</h2>
      <p class="subline">${L(`prompt เดียว ส่งครั้งเดียวผ่าน API ของเรา ${esc(show.model)} เขียนฉาก 3D นี้ในรอบเดียว`, `One prompt, sent once through the API. ${esc(show.model)} wrote this 3D scene in a single pass.`)}</p>
      <p class="unit-caption">${per === 'Q' ? L('ต่อ 1M token', 'per 1M tokens') : unit()}</p><dl><div><dt>Input</dt><dd>${pr(sm, 'in')}</dd></div>${+sm.cache > 0 ? `<div><dt>Cache read</dt><dd>${pr(sm, 'cache')}</dd></div>` : ''}<div><dt>Output</dt><dd>${pr(sm, 'out')}</dd></div></dl>
      <div class="actions">${tryBtn(sm, 'primary', `Try this model ${k4i('arrow')}`)}<a class="text-btn" href="/developers">API docs ${k4i('arrow', 'icon arrow')}</a></div></div>
    <figure class="k-showcase reveal"><div class="scene k4-scene"><iframe id="prImg" src="/showcase/${show.file}" title="${esc(L(show.alt_th, show.alt_en))}" sandbox="allow-scripts" loading="lazy" referrerpolicy="no-referrer"></iframe>
      <div class="model-label glass">${k4Logo(show.model)} ${esc(show.model)}</div><button type="button" class="drag" id="prLive">${k4i('rotate-ico', 'icon rotate-ico')} <span>${L('แตะเพื่อหมุนดู 3D', 'Tap to rotate in 3D')}</span></button></div>
      <figcaption><div class="byline"><strong><i class="status-dot"></i>${L('ผลลัพธ์จริงจากโมเดล ไม่ได้แก้', 'Raw model output, unedited')}</strong>${show.tokens ? `<span class="k-stat">${k4i('tokens', 'icon tokens')} ${num(show.tokens)} tokens</span>` : ''}${show.secs ? `<span class="k-stat">${k4i('clock', 'icon clock')} ${L(`${Math.round(show.secs / 60)} นาที`, `${Math.round(show.secs / 60)} min`)}</span>` : ''}</div><p><b>Prompt</b> “${esc(show.prompt)}”</p></figcaption></figure></section>`;
  const explain = [
    [L('Token คืออะไร', 'What is a token?'), L('หน่วยที่ AI ใช้นับข้อความ ภาษาไทยประมาณ 1–2 ตัวอักษรต่อ token ภาษาอังกฤษประมาณ 4 ตัวอักษรต่อ token ข้อความไทยยาวหนึ่งย่อหน้า (~300 ตัวอักษร) ≈ 200 token', 'The unit an AI counts text in. English is about 4 characters per token and Thai about 1–2. A 300-word English page is roughly 400 tokens.')],
    ['Input / Output ต่างกันยังไง', 'Input คือสิ่งที่ส่งให้ AI อ่าน (คำถาม ประวัติแชต ไฟล์แนบ) Output คือคำตอบที่ AI เขียน รวมถึงตอนที่ AI คิด (Thinking) โดยทั่วไป Output แพงกว่า'],
    ['Cache คืออะไร', 'ส่วนที่ AI เคยอ่านแล้วในแชตเดียวกัน เช่น ประวัติแชต ระบบจำไว้ จึงคิดราคาถูกกว่า Input ปกติมาก Cache write คือครั้งแรกที่บันทึกลง cache'],
    ...(d.models.some(longP) ? [[L('คำขอที่ยาวมากคิดราคาเท่าเดิมไหม', 'Do very long requests cost the same?'), L('โมเดลที่มีบรรทัด "ตั้งแต่ … token ต่อคำขอ" จะใช้ราคานั้นทั้งคำขอเมื่อยาวถึงเกณฑ์ นับรวมคำถาม ประวัติแชต ไฟล์แนบ และส่วนที่อ่านจาก cache ลิมิตแพลนก็ลดตามราคานี้ด้วย ถ้าแชตยาวมาก เปิดแชตใหม่หรือพิมพ์ /autocompact 200k ให้ระบบย่อแชตก่อนถึงเกณฑ์ โมเดลที่ไม่มีบรรทัดนี้ราคาเดียวตลอด', 'Models with a "From … tokens per request" rate use it for the whole request once the request is that long. The question, chat history, attached files and tokens read from cache all count, and your plan limit is used at that rate too. In a very long chat, start a new one or type /autocompact 200k so the chat is shortened before it gets there. Models without that rate have one price.')]] : []),
    ['จ่ายตามนี้จริงไหม', 'ในแพลนรายเดือน คุณจ่ายราคาแพลนคงที่ ตัวเลขในหน้านี้ใช้ดูว่าแต่ละโมเดลกินลิมิตมากน้อยแค่ไหน'],
  ];
  const seg = (k, opts, lab) => `<div class="currency${k === 'per' ? ' unit' : ''}" role="group" aria-label="${lab}">${opts.map(([v, t]) => `<button type="button" data-${k}="${v}" aria-pressed="${(k === 'per' ? per : famOn) === v}">${t}</button>`).join('')}</div>`;
  const draw = () => {
    page(`<div class="k4 k4-page k4-pricing">${k4Head({ here: '/pricing' })}<main id="k4Main">
      ${V ? V.priceHead(d.models.length) : `<section class="bay" aria-labelledby="k4PrH">${k4Art('panorama')}${k4Art('bay')}<div class="bay-copy">
        <h1 id="k4PrH">${L('ราคาต่อ <em>token</em>', 'Price per <em>token</em>')}</h1><p>${L(`${d.models.length} โมเดล ในบัญชีเดียว API key เดียว · จ่ายเป็นบาทผ่าน PromptPay`, `${d.models.length} models on one account and one API key. Billed in baht with PromptPay.`)}</p>
        <a class="k-btn small secondary" href="/plans">See monthly plans ${k4i('arrow')}</a></div></section>`}
      <section class="rates k-wrap section" id="models" aria-labelledby="k4RatesH">
        <div class="section-head"><div><h2 id="k4RatesH">${L('จ่ายตาม token', 'Pay per token')}</h2><p class="subline">${L('จ่ายจากเครดิต ใช้บนเว็บหรือผ่าน API ก็ได้ Kyber รองรับ API ทั้งแบบ OpenAI และ Anthropic', 'Paid from your credit, on the site or through the API. Kyber supports both OpenAI and Anthropic API formats.')}</p></div>
          <a class="k-btn secondary" href="/developers">Get an API key ${k4i('up-right')}</a></div>
        <div class="filters" id="k4Filters"><div class="providers-filter" role="group" aria-label="${L('กรองตามค่าย', 'Filter by provider')}"><button type="button" data-fam="" aria-pressed="${!famOn}">${UI1 ? L('ทั้งหมด', 'All') : 'All'}</button>${fams.map(k => `<button type="button" data-fam="${k}" aria-pressed="${famOn === k}">${['Other', 'Uncen'].includes(k) ? '' : k4Logo(k)}${k}</button>`).join('')}</div>
          <div class="search-box">${k4i('search')}<input type="search" id="k4Search" placeholder="${UI1 ? L('ค้นหาโมเดล', 'Search models') : 'Search models'}" aria-label="${UI1 ? L('ค้นหาโมเดล', 'Search models') : 'Search models'}" spellcheck="false" autocomplete="off" value="${esc(query)}"><button type="button" class="k-icon-btn" aria-label="Clear search" id="k4Clear" hidden>${k4i('close')}</button></div></div>
        <div class="quotes"><div class="table-options"><div class="k-legend"><strong>${per === 'Q' ? L('ค่าใช้จ่ายบน Kyber', 'Cost on Kyber') : L(`ราคา${unit()}`, `Price ${unit()}`)}</strong><span>${per === 'Q' ? `${L('ต่อคำถาม', 'Per question')} &nbsp; ${L('ต่อเดือน', 'Per month')}` : `Kyber &nbsp; <s>${L('ราคาทางการ', 'Official price')}</s>`}</span></div>
          <div class="display-options">${seg('per', V ? [['Q', L('ต่อคำถาม', 'Per question')], ['M', L('ต่อ 1M token', 'Per 1M tokens')]] : [['M', '1M'], ['K', '1K']], L('หน่วย', 'Token unit'))}${k4Cur()}</div></div>
          ${longNote()}<table class="token-prices${per === 'K' ? ' precise' : per === 'Q' ? ' perq' : ''}"><caption class="sr-only">${per === 'Q' ? L('ค่าใช้จ่ายต่อคำถามและต่อเดือน', 'Cost per question and per month') : L('ราคา Kyber เทียบราคาทางการ', 'Kyber rates and official prices')}</caption><thead><tr>${per === 'Q' ? `<th scope="col">${L('โมเดล', 'Model')}</th><th scope="col"><span class="sr-only">${L('ขนาด', 'Size')}</span></th><th scope="col">${L('ต่อคำถาม', 'Per question')}</th><th scope="col">${L('ต่อเดือน', 'Per month')}</th>` : `<th scope="col">${L('โมเดล', 'Model')}</th><th scope="col">Input</th><th scope="col">Cache read</th><th scope="col">Cache write</th><th scope="col">Output</th><th scope="col">${L('ประหยัด', 'Savings')}</th>`}</tr></thead><tbody id="k4Rows"></tbody></table></div>
        <div id="k4Empty" hidden><p>${L('ไม่มีโมเดลที่ตรงกับตัวกรอง', 'No models match these filters.')}</p><button type="button" class="text-btn" id="k4Reset">Clear filters ${k4i('close')}</button></div>
        <div class="results"><p id="results-count" role="status"></p><button type="button" class="text-btn" id="k4MoreM" aria-controls="k4Rows" aria-expanded="false"><span></span>${k4i('chevron')}</button></div>
        <p class="rate" id="price-note">${L(`คิดเงินเป็นบาท ราคาดอลลาร์ใช้อัตรา $1 = ฿${usdRate()} · ${per === 'Q' ? '' : 'ตัวเลขที่ขีดฆ่าคือราคาทางการ · '}โมเดลที่แพงกว่าใช้ลิมิตแพลนเร็วกว่า · แตะชื่อโมเดลเพื่อดูรายละเอียด`, `Billed in baht. USD prices use $1 = ฿${usdRate()}. ${per === 'Q' ? '' : 'The struck-through figure is the official price. '}Pricier models use your plan limit faster. Tap a model for details.`)}</p>
        ${d.note ? `<p class="rate k4-dnote">${esc(d.note)}</p>` : ''}</section>
      ${proof()}
      <section class="section k-wrap k4-two" aria-labelledby="k4CalcH"><div><h2 id="k4CalcH">${L('คำนวณค่าใช้จ่าย', 'Estimate your cost')}</h2><p class="subline">${L('เลือกโมเดล ใส่จำนวนข้อความและความยาว ยอดรวมคิดจากรายการราคาเดียวกับที่ระบบหักจริง', 'Pick a model and enter how much you send. The total comes from the same price list you are billed from.')}</p></div><div class="k4-calc">
        <div class="k4-form">
          <label class="k4-wide">${L('โมเดล', 'Model')}<select id="cm">${d.models.map(m => `<option value="${m.id}"${m === (d.models.find(isPick) || d.models[0]) ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
          <label>${L('ข้อความต่อวัน', 'Messages a day')}<input id="cn" type="number" inputmode="numeric" min="1" value="30"></label>
          <label>${L('คำถาม + ประวัติแชต (token/ข้อความ)', 'Question and history (tokens per message)')}<input id="ci" type="number" inputmode="numeric" min="0" value="2000"></label>
          <label>${L('คำตอบ (token/ข้อความ)', 'Answer (tokens per message)')}<input id="co" type="number" inputmode="numeric" min="0" value="500"></label>
          <label>${L('ส่วนที่โดน cache (%)', 'Cached share (%)')}<input id="cc" type="number" inputmode="numeric" min="0" max="100" value="50"></label>
        </div><div id="cr" class="k4-calc-r" aria-live="polite"></div></div></section>
      <section class="k-faq section k-wrap" aria-labelledby="k4ExH"><h2 id="k4ExH">${L('อธิบายราคา', 'How pricing works')}</h2>${k4Faq(explain)}</section>
      ${lb.length ? `<section class="section k-wrap k4-two" id="rank" aria-labelledby="k4RankH"><div><h2 id="k4RankH">${L('ความพอใจจากผู้ใช้จริง', 'What users rate highest')}</h2><p class="subline">${L('จากการกดถูกใจ/ไม่ถูกใจใต้คำตอบ 90 วันล่าสุด (โมเดลที่มีอย่างน้อย 5 คะแนน)', 'From thumbs up and down under answers in the last 90 days (models with at least 5 votes).')}</p></div>
        <div class="k4-tw"><table class="k4-cmp k4-lb"><thead><tr><th scope="col">#</th><th scope="col">${L('โมเดล', 'Model')}</th><th scope="col">${L('พอใจ', 'Satisfied')}</th><th scope="col">${L('คะแนน', 'Votes')}</th></tr></thead><tbody>${lb.map((x, i) => `<tr><td>${i + 1}</td><th scope="row">${esc(x.name)}</th><td>${x.pct}%</td><td>${num(x.votes)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
      ${k4Closing(false)}</main>${k4Foot()}</div>`);
    k4Bind(); rows(); if (V && per === 'Q') { $('.k4-page').insertAdjacentHTML('beforeend', V.priceDock()); V.priceBind(rows); }
    const se = $('#k4Search'); se.oninput = () => { query = se.value; rows(); };
    $('#k4Clear').onclick = () => { query = ''; se.value = ''; rows(); se.focus(); };
    $('#k4Reset').onclick = () => { query = ''; famOn = ''; se.value = ''; app.querySelectorAll('#k4Filters [data-fam]').forEach(x => x.setAttribute('aria-pressed', String(!x.dataset.fam))); rows(); };
    $('#k4MoreM').onclick = () => { all = !all; rows(); };
    app.querySelectorAll('#k4Filters [data-fam]').forEach(b => b.onclick = () => { famOn = b.dataset.fam; app.querySelectorAll('#k4Filters [data-fam]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); rows(); });
    app.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { per = b.dataset.per; try { localStorage.setItem('per', per); } catch { /* ไม่มีที่เก็บ */ } draw(); });
    app.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => { try { localStorage.setItem('cur', b.dataset.cur); } catch { /* ไม่มีที่เก็บ */ } draw(); });
    app.querySelectorAll('.proof [data-try]').forEach(a => a.onclick = () => { try { localStorage.setItem('model', a.dataset.try); } catch { /* ไม่มีที่เก็บ */ } });
    const lv = $('#prLive'); if (lv) lv.onclick = () => { const on = $('.proof .k4-scene').classList.toggle('live'); lv.querySelector('span').textContent = on ? L('เสร็จแล้ว', 'Done') : L('แตะเพื่อหมุนดู 3D', 'Tap to rotate in 3D'); };
    // จุดสถานะจริงรายโมเดล จากหน้า /status (ไม่รอก่อนวาดหน้า · ไม่มีข้อมูล = ไม่โชว์จุด)
    api('/status').then(st => { stMap = new Map((st?.models || []).map(m => [m.name, m.state])); paintStatus(); }).catch(() => {});
    // คำนวณที่เซิร์ฟเวอร์ (/pricing/calc) เพื่อไม่ต้องส่งราคาทุนโมเดลมาให้เบราว์เซอร์
    let calcT = 0, calcSeq = 0;
    const calc = () => {
      clearTimeout(calcT);
      calcT = setTimeout(async () => {
        const m = d.models.find(x => x.id === +$('#cm')?.value); if (!m) return;
        const seq = ++calcSeq; let r;
        try { r = await api('/pricing/calc', { method: 'POST', body: { model_id: m.id, n: $('#cn').value, i: $('#ci').value, o: $('#co').value, c: $('#cc').value } }); } catch { return; }
        if (seq !== calcSeq || !$('#cr')) return;
        const fit = d.plans.filter(p => m.plans.includes(p.id) && p.limit_week);
        $('#cr').innerHTML = `<dl class="k4-kpis"><div><dt>${L('ต่อข้อความ', 'Per message')}</dt><dd>${curSign()}${money(toCur(r.per1))}</dd></div><div><dt>${L('ต่อเดือน (30 วัน)', 'Per month (30 days)')}</dt><dd>${curSign()}${money(toCur(r.month))}</dd></div></dl>${r.long ? `<p class="rate">${L(`ข้อความนี้ยาวถึง ${r.long}K token ยอดนี้คิดราคาขั้นที่สูงขึ้นแล้ว`, `This message reaches ${r.long}K tokens, so the total uses the higher rate.`)}</p>` : ''}
        ${fit.length ? `<div class="k4-tw"><table class="k4-cmp"><thead><tr><th scope="col">${L('แพลน', 'Plan')}</th><th scope="col">${L('ราคา/เดือน', 'Price a month')}</th><th scope="col">${L('ใช้ลิมิตต่อเดือน', 'Limit used a month')}</th></tr></thead><tbody>${fit.map(p => { const pct = r.plans.find(x => x.id === p.id)?.pct || 0; return `<tr><th scope="row">${esc(p.name)}</th><td>${p.price ? fmtPlanPrice(p.price) : L('ฟรี', 'Free')}</td><td class="${pct > 100 ? 'k4-bad' : pct > 80 ? 'k4-warn' : 'k4-ok'}">${pct > 999 ? '>999' : Math.round(pct)}%${pct > 100 ? L(' (ไม่พอ)', ' (not enough)') : ''}</td></tr>`; }).join('')}</tbody></table></div>` : `<p class="rate">${L('โมเดลนี้ยังไม่อยู่ในแพลนไหน', 'This model is not in any plan yet.')}</p>`}`;
      }, 150);
    };
    ['#cm', '#cn', '#ci', '#co', '#cc'].forEach(s => $(s).oninput = calc); calc();
  };
  draw();
}

PAGES.plans = plansPage;
PAGES.pricing = pricing;

// ใบเสนอราคาองค์กร: กรอกข้อมูลบริษัท + แพลน + จำนวน แล้วเปิดหน้าพิมพ์ (บันทึกเป็น PDF จากเมนูพิมพ์ของเบราว์เซอร์) · ไม่บันทึกอะไรที่เซิร์ฟเวอร์
function quoteSheet(plans) {
  const paid = plans.filter(p => p.price > 0 && !p.once);
  sheet('ใบเสนอราคา', `<form id="qf" class="sheet-form" style="display:grid;gap:8px">
    <input name="company" placeholder="ชื่อบริษัท / หน่วยงาน" required maxlength="120"><input name="tax" placeholder="เลขประจำตัวผู้เสียภาษี (ถ้ามี)" maxlength="20">
    <textarea name="addr" rows="2" placeholder="ที่อยู่" maxlength="300"></textarea><input name="contact" placeholder="ผู้ติดต่อ / อีเมล" maxlength="120">
    <select name="plan">${paid.map(p => `<option value="${p.id}">${esc(p.name)}${p.per_seat ? ' (ราคาต่อคน · ขั้นต่ำ ' + (p.seats || 3) + ' คน)' : p.seats > 1 ? ` (${p.seats} ที่นั่ง)` : ''} · ฿${baht(p.price)}/เดือน${p.price_year ? ` · ฿${baht(p.price_year)}/ปี` : ''}</option>`).join('')}</select>
    <div class="row" style="flex-wrap:nowrap"><input name="qty" type="number" min="1" max="1000" value="1" aria-label="จำนวน" style="max-width:110px"><select name="period"><option value="month">รายเดือน</option><option value="year">รายปี</option></select><input name="n" type="number" min="1" max="36" value="1" aria-label="จำนวนรอบ" style="max-width:110px"></div>
    <p class="muted" style="font-size:12px;margin:0">จำนวนชุด (แพลนต่อคน = จำนวนคน) × จำนวนรอบ (เดือนหรือปี)</p><button class="btn blue">สร้างใบเสนอราคา (พิมพ์ / PDF)</button></form>`, (d, close) => {
    d.querySelector('#qf').onsubmit = e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), p = paid.find(x => x.id === +f.plan); if (!p) return;
      const year = f.period === 'year' && p.price_year, unit = year ? p.price_year : p.price, qty = Math.max(p.per_seat ? p.seats || 3 : 1, +f.qty || 1), n = Math.max(1, +f.n || 1), total = unit * qty * n;
      const no = 'Q' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(), today = new Date(), until = new Date(Math.min(Date.now() + 30 * 864e5, p.next && !year ? p.next.at - 1 : Infinity)), d8 = x => x.toLocaleDateString('th-TH', { dateStyle: 'long' });
      const w = window.open('', '_blank'); if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างใหม่ อนุญาต pop-up ก่อน', 'bad');
      w.document.write(`<!doctype html><meta charset="utf-8"><title>ใบเสนอราคา ${no}</title><style>body{font:14px/1.6 'Prompt',system-ui,sans-serif;color:#111;max-width:760px;margin:32px auto;padding:0 24px}h1{font-size:24px;margin:0}table{width:100%;border-collapse:collapse;margin:20px 0}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left}th:last-child,td:last-child{text-align:right}.r{display:flex;justify-content:space-between;gap:24px}.m{color:#666;font-size:12px}.t{font-size:18px;font-weight:700}@media print{body{margin:0}}</style>
        <div class="r"><div><h1>ใบเสนอราคา</h1><div class="m">Quotation</div></div><div style="text-align:right"><b>Kyber</b><div class="m">สร้างโดย Hypatia · ${esc(location.host)}</div></div></div>
        <div class="r" style="margin-top:20px"><div><b>เสนอ</b><br>${esc(f.company)}${f.tax ? `<br>เลขผู้เสียภาษี ${esc(f.tax)}` : ''}${f.addr ? `<br>${esc(f.addr)}` : ''}${f.contact ? `<br>ติดต่อ: ${esc(f.contact)}` : ''}</div><div style="text-align:right">เลขที่ ${no}<br>วันที่ ${d8(today)}<br>ยืนราคาถึง ${d8(until)}</div></div>
        <table><tr><th>รายการ</th><th>ราคาต่อหน่วย</th><th>จำนวน</th><th>รอบ</th><th>รวม (บาท)</th></tr><tr><td>แพลน ${esc(p.name)} ${year ? 'รายปี' : 'รายเดือน'}${p.seats > 1 ? ` (${p.seats} ที่นั่ง)` : ''}</td><td>${baht(unit)}</td><td>${qty}</td><td>${n} ${year ? 'ปี' : 'เดือน'}</td><td>${baht(total)}</td></tr>
        <tr><td colspan="4" class="t">ยอดรวม</td><td class="t">฿${baht(total)}</td></tr></table>
        <p class="m">ราคาตามหน้าเว็บ ณ วันที่ออกเอกสาร · ชำระโดยโอนผ่านพร้อมเพย์หรือบัญชีธนาคารที่ระบุในหน้าชำระเงิน · ออกใบเสร็จระบุชื่อบริษัทได้หลังชำระ</p>
        <p style="margin-top:48px">ผู้เสนอราคา ____________________ &nbsp;&nbsp; ผู้อนุมัติ ____________________</p>`);
      w.document.close(); setTimeout(() => w.print(), 300); close();
    };
  });
}
