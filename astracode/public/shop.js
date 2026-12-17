// แพ็กหลายโมเดล: token นับตามราคาของโมเดลอ้างอิง · บอกว่าโมเดลไหนใช้แพ็กเร็ว/ช้ากว่า (ไม่บอกจำนวนต่อโมเดล)
function packRate(p) {
  const ref = p.per_model.find(m => m.id === p.ref_model); if (!ref || p.per_model.length < 2) return '';
  const words = p.per_model.map(m => m.name.split(' ')); let k = 0; while (words.every(w => w.length > k + 1 && w[k] === words[0][k])) k++; // ตัดคำนำหน้าที่ซ้ำกัน เช่น "DeepSeek 4.1"
  const short = m => m.name.split(' ').slice(k).join(' ');
  const parts = p.per_model.filter(m => m.id !== ref.id && m.tokens > 0).map(m => { const x = ref.tokens / m.tokens; return x >= 1.25 ? `${esc(short(m))} ใช้เร็วกว่า ~${x >= 3 ? Math.round(x) : Math.round(x * 10) / 10} เท่า` : x <= 0.8 ? `${esc(short(m))} ได้มากกว่า ~${1 / x >= 3 ? Math.round(1 / x) : Math.round(10 / x) / 10} เท่า` : `${esc(short(m))} ใกล้เคียงกัน`; });
  return parts.length ? `<p class="tp-rate">นับ token ตาม ${esc(short(ref))} · ${parts.join(' · ')}</p>` : '';
}
// Kyber: หน้าแพลน + ชำระเงิน + เติม Wallet และหน้าราคาต่อ token (แยกจาก app.js · โหลดเฉพาะ plans.html / pricing.html)
// ---------- แพลน + ชำระเงิน + เติม Wallet ----------
const PAY_STATUS = { pending: '<span class="warn">รออนุมัติ</span>', approved: '<span class="ok">สำเร็จ</span>', rejected: '<span class="bad">ไม่อนุมัติ</span>', refunded: '<span class="muted">คืนเงินแล้ว</span>' };
// สลิปถูกปฏิเสธ: ลูกค้าส่งให้แอดมินตรวจเอง (เช่นระบบอ่านบัญชีผู้รับผิด)
const askReview = async (id, btn) => { btn.disabled = true; try { await api('/pay/' + id + '/review', { method: 'POST' }); btn.outerHTML = '<span class="warn">ส่งให้แอดมินตรวจแล้ว</span>'; } catch (x) { toast(x.message, 'bad'); btn.disabled = false; } };
// ตารางเทียบแพลน: ราคา, จำนวนโมเดล, ข้อความโดยประมาณ, API, ที่นั่ง
const cmpTable = ps => ps.length < 2 ? '' : `<details class="faq" style="max-width:920px;margin:14px auto"><summary>เปรียบเทียบแพลนแบบตาราง</summary><div class="tw"><table class="tbl cmp"><tr><th></th>${ps.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr>
  ${[['ราคา/เดือน', p => p.price ? '฿' + baht(p.price) : 'ฟรี'], ['รายปี', p => p.price_year ? '฿' + baht(p.price_year) : '-'], ['จำนวนโมเดล', p => p.models?.length || 0],
    ['ใช้ได้มากกว่า Free', p => p.req ? p.req.month.toLocaleString(LOC) + ' request/เดือน' : p.x_free > 1 ? p.x_free.toLocaleString(LOC) + ' เท่า' : '-'], ['API key', p => p.price > 0 ? ic('check', 'sm ok') : '-'], ['API หักจากลิมิตแพลน', p => p.api_limit ? ic('check', 'sm ok') : '-'],
    ['ที่นั่ง', p => p.seats || 1], ['งบรวมทั้งทีม', p => p.shared_pool ? ic('check', 'sm ok') : '-']].map(([l, f]) => `<tr><th scope="row">${l}</th>${ps.map(p => `<td>${f(p)}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
// Kyber 4.0 หน้า /plans: แถวแพลนคั่นด้วยเส้น (แนวเดียวกับ /pricing) · ใช้ทั้งหน้าแขกและหน้าเลือกแพลนตอนล็อกอิน
function planBuys(p) { // แตก compare เป็นคู่ [ตัวเลข, คำอธิบาย] · แยกไม่ออกคืนข้อความเดิม
  const L = L4, out = [];
  for (const part of String(p.compare || '').split(' · ')) {
    let m = part.match(/^(?:แชต )?(.+?) ~([\d,.–-]+) ข้อความ\/วัน/); if (m) { out.push(['~' + m[2], L(`ข้อความ ${m[1]} ต่อวัน`, `${m[1]} messages a day`)]); continue; }
    m = part.match(/^งาน Agent ~([\d,.–-]+) งาน(\/เดือน|ใน 7 วัน)/); if (m) out.push(['~' + m[1], m[2] === '/เดือน' ? L('งาน Agent ต่อเดือน', 'Agent jobs a month') : L('งาน Agent ใน 7 วัน', 'Agent jobs in 7 days')]);
  }
  return out;
}
function planLadder(list, { sel, period = 'month', shop = false } = {}) {
  const L = L4, promo = p => p.price > 0 && !p.once && promoOn(), xf = p => promo(p) ? Math.round(p.x_free * site.promo.xweek) : p.x_free;
  const maxX = Math.max(1, ...list.map(p => xf(p) || 1)), short = p => p.days > 0 && p.days <= 7;
  const cost = p => `<p class="k7-price">${fmtPlanPrice(period === 'year' && p.price_year ? p.price_year : p.price)}<small>${period === 'year' && p.price_year ? L('/ ปี', '/ year') : p.days && p.days !== 30 ? L(`/ ${p.days} วัน`, `/ ${p.days} days`) : L('/ เดือน', '/ month')}</small></p>${period === 'year' && p.price_year && p.price_year < p.price * 12 ? `<p class="k7-off">${L(`ประหยัด ${Math.round((1 - p.price_year / (p.price * 12)) * 100)}% เทียบรายเดือน`, `${Math.round((1 - p.price_year / (p.price * 12)) * 100)}% less than monthly`)}</p>` : ''}`;
  const cta = p => shop ? `<button type="button" class="btn ${sel === p.id || (p.featured && !sel) ? 'blue' : 'out'}">${sel === p.id ? ic('check', 'sm') + ' ' + L('เลือกแล้ว', 'Selected') : L('เลือก ', 'Choose ') + esc(p.name)}</button>`
    : `<a class="btn ${p.featured ? 'blue' : 'out'}" href="${me ? `/plans?plan=${p.id}` : '/login?next=' + encodeURIComponent('/plans?plan=' + p.id)}">${L('เลือก ', 'Choose ') + esc(p.name)}</a>`;
  const at = p => `data-plan="${p.id}"${shop ? ' tabindex="0" role="button"' : ''}`;
  const row = p => { const b = planBuys(p), inc = [p.agent && L('โหมด Agent', 'Agent mode'), p.cloud && 'Kyber Cloud', p.api_limit && L('API Key หักจากลิมิตแพลน', 'API key on plan limit'), p.models?.length && L(`${p.models.length} โมเดล`, `${p.models.length} models`), p.price >= 1490 && !p.once && L('แถม Claude Eco เทียบเท่า $100 ทุกเดือน', 'Claude Eco worth $100 every month')].filter(Boolean);
    return `<article class="k7-row${p.featured ? ' feat' : ''}${sel === p.id ? ' sel' : ''}" ${at(p)}>
      <div class="k6-id">${p.featured ? `<p class="k6-by"><span class="k6-dot ok"></span>${L('คนส่วนใหญ่เริ่มที่แพลนนี้', 'Most people start here')}</p>` : ''}<h3>${esc(p.name)}</h3>${p.description ? `<p class="k6-note">${esc(p.description)}</p>` : ''}<p class="k6-tags">${inc.join(' <i>·</i> ')}</p></div>
      <div class="k6-save">${p.req ? `<b>${num(p.req.month)}</b><span>${L('request ต่อเดือน', 'requests a month')}</span>` : p.x_free > 1 ? `<b>${num(xf(p))}×</b><span>${L('ของโควตา Free', 'the Free allowance')}${promo(p) ? ' · ' + L(`ช่วงโปร ปกติ ${num(p.x_free)}×`, `promo, normally ${num(p.x_free)}×`) : ''}</span><i class="k7-bar"><i style="width:${Math.max(4, Math.round(Math.sqrt(xf(p) / maxX) * 100))}%"></i></i>` : ''}</div>
      <dl class="k7-buy">${p.seats > 1 ? `<div><dd>${fmtPlanPrice(Math.round((period === 'year' && p.price_year ? p.price_year : p.price) / p.seats))}</dd><dt>${L('ต่อที่นั่ง', 'per seat')}</dt></div><div><dd>${p.seats}</dd><dt>${p.shared_pool ? L('ที่นั่ง ใช้งบรวมกัน', 'seats on one shared budget') : L('ที่นั่ง แยกโควตาต่อคน', 'seats, separate quotas')}</dt></div>` : b.length ? b.slice(0, 2).map(([n, t]) => `<div><dd>${n}</dd><dt>${esc(t)}</dt></div>`).join('') : p.compare ? `<div><dt>${esc(p.compare)}</dt></div>` : ''}</dl>
      <div class="k7-cost">${cost(p)}${cta(p)}</div></article>`; };
  const mini = p => `<div class="${sel === p.id ? 'sel' : ''}" ${at(p)}><div><h3>${esc(p.name)}</h3>${p.description ? `<p class="k6-note">${esc(p.description)}</p>` : ''}${p.once ? `<p class="k6-tags">${L('ซื้อได้ครั้งเดียวต่อบัญชี', 'One purchase per account')}</p>` : ''}</div><div class="k7-cost">${cost(p)}${cta(p)}</div></div>`;
  const byP = (a, b) => a.price - b.price, main = list.filter(p => !short(p)).sort(byP), tr = list.filter(short).sort(byP);
  return `<div class="k7-list">${main.map(row).join('')}</div>${tr.length ? `<div class="k6-sh k7-sub"><div><h2>${L('ลองก่อน 7 วัน', 'Try a week first')}</h2><p>${L('จ่ายครั้งเดียว ไม่ต่ออายุเอง', 'Seven days, paid once. No renewal.')}</p></div></div><div class="k7-two">${tr.map(mini).join('')}</div>` : ''}`;
}
function plansGuest(plans) {
  const L = L4, paid = plans.filter(p => p.price > 0), solo = paid.filter(p => p.seats <= 1), team = paid.filter(p => p.seats > 1), free = plans.find(p => !(p.price > 0));
  const hasYear = paid.some(p => p.price_year > 0), monthly = solo.filter(p => !p.days || p.days > 7), low = monthly.reduce((a, p) => !a || p.price < a.price ? p : a, null), feat = solo.find(p => p.featured) || monthly[0];
  const nModels = Math.max(0, ...paid.map(p => p.models?.length || 0)), offM = feat?.price_year ? 12 - feat.price_year / feat.price : 0;
  let period = 'month';
  const tick = v => v ? ic('check', 'sm ok') : '<span class="muted">—</span>';
  const table = ps => ps.length < 2 ? '' : `<section class="k6-sec"><div class="k6-sh"><div><h2>${L('เทียบแพลน', 'Side by side')}</h2></div></div><div class="tw k7-tw"><table class="k7-cmp"><tr><th></th>${ps.map(p => `<th scope="col">${esc(p.name)}</th>`).join('')}</tr>
    ${[[L('ราคาต่อเดือน', 'Price a month'), p => fmtPlanPrice(p.price)], hasYear && [L('ราคาต่อปี', 'Price a year'), p => p.price_year ? fmtPlanPrice(p.price_year) : '—'], [L('โควตาเทียบ Free', 'Allowance vs Free'), p => p.req ? num(p.req.month) + ' request' : p.x_free > 1 ? num(p.x_free) + '×' : '—'], [L('จำนวนโมเดล', 'Models'), p => p.models?.length || 0],
      [L('โหมด Agent', 'Agent mode'), p => tick(p.agent)], ['Kyber Cloud', p => tick(p.cloud)], [L('API Key หักจากลิมิตแพลน', 'API key on plan limit'), p => tick(p.api_limit)], [L('รีเซ็ตลิมิต', 'Limit reset'), () => L('ทุก 30 วัน', 'Every 30 days')]].filter(Boolean).map(([l, f]) => `<tr><th scope="row">${l}</th>${ps.map(p => `<td>${f(p)}</td>`).join('')}</tr>`).join('')}</table></div></section>`;
  const draw = () => {
    const per = period === 'year' ? p => p.price_year > 0 : () => true;
    page(nav() + `<div class="k6 k7"><section class="k6-head"><h1>${L('งบก้อนเดียว', 'One budget.')} <span>${L('ใช้ได้ทุกโมเดล', 'Every model.')}</span></h1>
      <p class="k6-lead">${L('แพลนคือโควตารายเดือนที่ใช้กับโมเดลไหนก็ได้ ทั้ง Claude, ChatGPT, Gemini และ DeepSeek โมเดลที่เก่งกว่าใช้โควตาเร็วกว่า จ่ายผ่าน PromptPay ไม่ต้องใช้บัตร', 'A plan is a monthly allowance you spend on any model: Claude, ChatGPT, Gemini, DeepSeek. Stronger models use it faster. Pay by PromptPay, no card.')}</p>
      <div class="k6-facts">${low ? `<div><b class="g">${fmtPlanPrice(low.price)}</b><span>${L('แพลนรายเดือนถูกสุด', 'lowest monthly plan')}</span></div>` : ''}${nModels ? `<div><b>${nModels}</b><span>${L('โมเดลในแพลนที่ชำระเงิน', 'models in paid plans')}</span></div>` : ''}${offM >= 1 && Number.isInteger(offM) ? `<div><b>${L(offM + ' เดือน', offM + (offM > 1 ? ' months' : ' month'))}</b><span>${L('ฟรีเมื่อจ่ายรายปี', 'free when you pay yearly')}</span></div>` : ''}</div></section>
      <section class="k6-sec"><div class="k6-sh"><div><h2>${L('แพลนส่วนตัว', 'Personal plans')}</h2><p>${L('เลขตัวใหญ่คือโควตาที่ได้ เทียบกับบัญชี Free', 'The big number is how far the allowance goes compared with a Free account.')}</p></div>
        <div class="k6-tools">${hasYear ? `<div class="seg"><button type="button" data-per="month" class="${period === 'month' ? 'on' : ''}">Monthly</button><button type="button" data-per="year" class="${period === 'year' ? 'on' : ''}">Yearly</button></div>` : ''}${curSegHTML()}</div></div>
        ${planLadder(solo.filter(per), { period })}</section>
      ${team.filter(per).length ? `<section class="k6-sec"><div class="k6-sh"><div><h2>Team</h2><p>${L('แพ็กเกจเดียว ใช้งบรวมกันหลายคน หัวหน้าทีมตั้งเพดานต่อคน และเปิดปิด API ได้', 'One shared budget. The owner sets a cap per member and switches API access on or off.')}</p></div></div>${planLadder(team.filter(per), { period })}
        <div class="k7-payg"><p><b>${L('ทีมใหญ่กว่านี้ หรือต้องการใบแจ้งหนี้', 'Larger team or an invoice?')}</b> ${L('ขอใบเสนอราคาตามจำนวนที่นั่งได้', 'Ask for a quote with your seat count.')}</p><button type="button" class="btn out" id="quote">${L('ขอใบเสนอราคา', 'Request a quote')}</button></div></section>` : ''}
      <section class="k6-sec"><div class="k6-sh"><div><h2>${L('หรือจ่ายเท่าที่ใช้', 'Or pay only for what you use')}</h2></div></div>
        <div class="k7-payg"><p><b>${L('บัญชี Free ฿0', 'Free account, ฿0.')}</b> ${free?.description ? esc(free.description) : L('เติม Wallet แล้วใช้ได้ทุกโมเดล คิดตาม token ที่ใช้จริง', 'Top up your Wallet and every model bills per token at the listed price.')}</p><a class="k6-tl" href="/pricing">${L('ดูราคาต่อ token', 'See per-token prices')}</a></div></section>
      ${table(monthly.filter(per))}
      <section class="k6-end"><h2>${feat ? L(`เริ่มที่ ${esc(feat.name)}`, `Start with ${esc(feat.name)}.`) : L('เริ่มใช้งาน', 'Get started.')} <span>${L('ลิมิตเต็มค่อยขยับขึ้น', 'Move up when you hit the limit.')}</span></h2><div><a class="btn blue" href="${feat ? '/login?next=' + encodeURIComponent('/plans?plan=' + feat.id) : '/login'}">${feat ? L('เลือก ', 'Choose ') + esc(feat.name) : 'Sign up'}</a><a class="btn out" href="/pricing">${L('ดูราคาต่อ token', 'See per-token prices')}</a></div></section>
      ${footer()}</div>`);
    $('#quote')?.addEventListener('click', () => quoteSheet(plans));
    app.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => { localStorage.setItem('cur', b.dataset.cur); draw(); });
    app.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { period = b.dataset.per; draw(); });
  };
  draw();
}
async function plansPage() {
  const plans = await api('/plans');
  const hasYear = plans.some(p => p.price_year > 0);
  if (!me && qs().get('plan')) return go('/login?next=' + encodeURIComponent(here())); // ลิงก์ต่ออายุจากอีเมล/แจ้งเตือนตอนยังไม่ได้ล็อกอิน: ล็อกอินแล้วกลับมาที่แพลนและโค้ดเดิม (เดิมหลุดไปหน้าแชต)
  if (!me) return plansGuest(plans);
  const [pays, tp] = await Promise.all([api('/pay'), api('/token-packs').catch(() => null)]); // tp = แพ็กเหมา Token
  const hasTeam = plans.some(x => x.seats > 1), wantPlan = +qs().get('plan') || null;
  const renewSub = me.subs?.find(x => x.id === +qs().get('sub') && x.plan_id === wantPlan) || null; // หลายแพลน: ต่ออายุใบนี้ (ไม่ใช่ซื้อใบใหม่)
  let aud = hasTeam && (qs().get('team') || me.plan.team) ? 'team' : 'solo', sel = plans.find(x => x.id === wantPlan && x.price > 0)?.id || null, period = qs().get('period') === 'year' && plans.some(x => x.price_year > 0) ? 'year' : 'month', coupon = null, tab = qs().get('topup') ? 'topup' : qs().get('packs') && tp?.packs?.length ? 'packs' : 'plan';
  let seats = 0; const seatsOf = p => p?.per_seat ? Math.min(100, Math.max(p.seats || 3, seats || p.seats || 3)) : 1;
  const priceOf = p => (period === 'year' && p.price_year ? p.price_year : p.price) * seatsOf(p);
  const payInfo = () => { // ข้อมูลบัญชีรับเงิน + QR Thai QR รูปนิ่ง (สแกนได้จากแอปธนาคารไหนก็ได้ ใส่ยอดเอง)
    const i = me.pay_info || {}, row = (l, v, cp) => v ? `<div class="pi-r"><span class="muted">${l}</span><b>${esc(v)}</b>${cp ? `<button type="button" class="btn out sm" data-cp="${esc(cp)}">Copy</button>` : ''}</div>` : '';
    if (!me.promptpay_id && !i.bank_account) return '';
    return `<div class="pay-info">${row('ชื่อบัญชี', i.bank_holder)}${row(i.bank_name || 'ธนาคาร', i.bank_account, String(i.bank_account || '').replace(/\D/g, ''))}${row('พร้อมเพย์', me.promptpay_id, me.promptpay_id)}
      <details ${tab === 'topup' ? 'open' : ''}><summary>สแกน Thai QR (โอนได้ทุกธนาคาร ใส่ยอดเอง)</summary><img class="thai-qr" src="/thai-qr.jpg" alt="Thai QR PromptPay" loading="lazy"></details>
      <p class="muted" style="font-size:13px;margin:8px 0 0">${tab === 'topup' ? `โอนเท่าไหร่ก็ได้ตั้งแต่ ฿${+site.topup_min || 10} ระบบเติม Wallet ตามยอดในสลิป` : 'ต้องโอนยอดตรงตามที่ระบุเป๊ะ'} · อัปโหลดสลิปภายใน 15 นาทีหลังโอน · สลิปใช้ได้ครั้งเดียว</p></div>`;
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
    return `<div class="k6 k7 k7-in"><p class="k6-sub k7-lead">จ่ายครั้งเดียว (โอน PromptPay หรือ Wallet) ใช้ได้ทั้งแชท, Kyber Code, Desktop และ API · ระบบหักจากแพ็กก่อนลิมิตแพลน · ไม่ต้องมีแพลนก็ซื้อได้</p>${mine}
      ${mine ? `<div class="k6-sh k7-sub"><div><h2>${L('ซื้อแพ็กเพิ่ม', 'Buy a pack')}</h2></div></div>` : ''}
      <div class="k4-buy${sp ? ' on' : ''}"><div class="k4-buy-l"><div class="k7-list">${tp.packs.map(row).join('')}</div>
        ${tp.packs.some(p => p.per_model.some(m => m.x)) ? '<p class="tp-rate k7-foot">เทียบกับจ่ายต่อ token ปกติ คิดจากสัดส่วน token ขาเข้า ขาออก และ cache ที่ลูกค้าใช้จริงใน 30 วันล่าสุด</p>' : ''}</div>
        ${sp ? `<div class="card pay k4-paycard" id="pay"><div class="k4-pay-h"><div class="k4-pay-n">${esc(sp.name)} · ${fmtT(sp.tokens)} token · ${sp.days} วัน</div><div class="price">฿${baht(sp.price)}</div></div>
          ${me.balance >= sp.price ? `<button class="btn blue" data-buy="${sp.id}" style="margin:12px 0">จ่ายด้วย Wallet (มี ฿${baht(me.balance)})</button><p class="muted">หรือโอนผ่าน PromptPay</p>` : ''}<div class="k4-qr">${qr(sp.price)}</div>${slipForm('ส่งสลิปซื้อแพ็ก')}</div>` : ''}</div>
      ${sp ? '' : '<p class="muted k7-hint">แตะ "ซื้อแพ็กนี้" เพื่อชำระเงิน</p>'}</div>`; };
  const draw = () => {
    const p = plans.find(x => x.id === sel), total = p ? Math.max(0, priceOf(p) - (coupon?.discount || 0)) : 0;
    page(nav() + `<div class="wrap k4-shop"><section class="shop-hero"><h1>${tab === 'topup' ? 'เติมเงิน Wallet' : tab === 'packs' ? 'แพ็กเหมา Token' : 'เลือกแพลน'}</h1>
      <div class="k6-facts k7-facts"><div><b>${esc(me.plan.name)}</b><span>${me.plan.expires ? `แพลนปัจจุบัน · หมดอายุ ${when(me.plan.expires)}` : 'แพลนปัจจุบัน'}</span></div><div><b>฿${baht(me.balance)}</b><span>Wallet</span></div></div>
      <div class="shop-ctl"><div class="seg"><button data-tab="plan" class="${tab === 'plan' ? 'on' : ''}">Buy plan</button>${tp?.packs?.length || tp?.mine?.length ? `<button data-tab="packs" class="${tab === 'packs' ? 'on' : ''}">Token packs</button>` : ''}<button data-tab="topup" class="${tab === 'topup' ? 'on' : ''}">Top up Wallet</button></div>${tab === 'plan' && hasYear ? `<div class="seg"><button data-per="month" class="${period === 'month' ? 'on' : ''}">Monthly</button><button data-per="year" class="${period === 'year' ? 'on' : ''}">Yearly</button></div>` : ''}${tab === 'plan' && hasTeam ? `<div class="seg"><button data-aud="solo" class="${aud === 'solo' ? 'on' : ''}">Personal</button><button data-aud="team" class="${aud === 'team' ? 'on' : ''}">Team</button></div>` : ''}${curSegHTML()}</div>
      <a class="shop-link" href="/pricing">${ic('tag', 'sm')} ดูราคาต่อ token ของแต่ละโมเดล</a></section>
      ${tab === 'packs' ? packsHTML() : tab === 'plan' ? `
        ${aud === 'team' ? '<p class="muted" style="text-align:center;margin:-4px 0 16px">แพ็กเกจเดียว ใช้ร่วมกันหลายคน ซื้อแล้วคุณเป็นหัวหน้าทีม เชิญสมาชิกได้ที่หน้าบัญชี</p>' : ''}
        
        <div class="k4-buy${p ? ' on' : ''}"><div class="k4-buy-l"><div class="k6 k7">${planLadder(plans.filter(x => x.price > 0 && (aud === 'team' ? x.seats > 1 : x.seats <= 1) && (period === 'month' || x.price_year > 0)), { sel, period, shop: true })}</div></div>
        ${p ? `<div class="card pay k4-paycard" id="pay">${renewSub && renewSub.plan_id === p.id ? `<p class="sub-note">${ic('refresh', 'sm')}<span>ต่ออายุใบ <b>${esc(renewSub.name)}</b> (หมดอายุ ${when(renewSub.expires)}) · เพิ่มวันให้ใบเดิม ไม่ได้ซื้อใบใหม่</span></p>` : me.subs?.length ? `<p class="sub-note">${ic('layers', 'sm')}<span>คุณมีแพลน ${me.subs.length} ใบ · ใบนี้เป็น<b>ใบใหม่</b> ลิมิตแยก ใช้พร้อมกันได้ · อยากต่อเวลาใบเดิม กด "ต่ออายุใบนี้" ที่หน้าบัญชี</span></p>` : ''}<div class="k4-pay-h"><div class="k4-pay-n">${esc(p.name)} · ${period === 'year' ? '1 ปี' : (p.days || 30) + ' วัน'}</div>
          <div class="price">${coupon?.discount ? `<s class="muted" style="font-size:20px">${fmtPlanPrice(priceOf(p))}</s> ` : ''}${fmtPlanPrice(total)}${getCur() === 'USD' && total > 0 ? `<div class="muted" style="font-size:13px;margin-top:4px">ยอดโอน PromptPay: ฿${baht(total)}</div>` : ''}</div></div>${p.per_seat ? `<div class="seat-row"><span>จำนวนที่นั่ง</span><button type="button" class="btn out sm" data-seat="-1">−</button><b id="seatn">${seatsOf(p)}</b><button type="button" class="btn out sm" data-seat="1">+</button><small class="muted">฿${baht(period === 'year' && p.price_year ? p.price_year : p.price)} / คน · ขั้นต่ำ ${p.seats || 3} คน</small></div>` : ''}
          <form id="cf" class="row" style="max-width:400px;margin:0 auto;flex-wrap:nowrap"><input name="code" placeholder="โค้ดคูปอง" value="${esc(coupon?.code || qs().get('coupon') || '')}" autocapitalize="characters"><button class="btn out sm">Apply</button></form>
          <div class="err" id="ce"></div>
          ${me.balance >= total && total > 0 ? `<button class="btn blue" id="wpay" style="margin:12px 0">Pay with Wallet (฿${baht(me.balance)})</button><p class="muted">หรือโอนผ่าน PromptPay</p>` : ''}
          ${total > 0 ? `<div class="k4-qr">${qr(total)}</div>` + slipForm('ส่งสลิป') : '<button class="btn blue" id="free" style="margin-top:12px">Activate free plan with coupon</button>'}</div>` : ''}</div>
        ${cmpTable(plans.filter(x => aud === 'team' ? x.seats > 1 : x.seats <= 1))}
        ${p ? '' : '<p class="muted" style="text-align:center">แตะแพลนเพื่อชำระเงิน</p>'}
        <p class="shop-quote"><button type="button" class="btn out" id="quote">ขอใบเสนอราคาสำหรับองค์กร</button></p>`
      : `<div class="k6 k7 k7-in k7-top"><div class="k7-amt">${site.topup_promo ? `<p class="k6-by k7-promo"><span class="k6-dot ok"></span><b>${esc(site.topup_promo.label)}</b>&nbsp;· เติมตั้งแต่ ฿${site.topup_promo.min} แถมเพิ่ม ${site.topup_promo.pct}% เข้า Wallet อัตโนมัติ</p>` : ''}
          <label for="amt">จำนวนเงิน (บาท)</label><div class="k7-amt-in"><span>฿</span><input id="amt" type="number" inputmode="decimal" min="${+site.topup_min || 10}" max="50000" step="1" value="${Math.max(+site.topup_min || 0, 100)}"></div>
          <div class="k6-chips">${[100, 300, 500, 1000].map(v => `<button type="button" data-amt="${v}">฿${v}</button>`).join('')}</div>
          <p class="k6-sub">เงินใน Wallet ใช้กับ API สำหรับนักพัฒนา ใช้ต่อเมื่อลิมิตแพลนเต็ม (เปิดได้ในหน้าบัญชี) และจ่ายค่าแพลน</p></div>
        <div class="card pay k4-paycard"><div id="tq" class="k4-qr">${qr(Math.max(+site.topup_min || 0, 100))}</div>${slipForm('ส่งสลิปเติมเงิน')}</div></div>`}
      ${pays.length ? `<div class="card k4-hist"><h2 class="k4-hist-t">ประวัติการชำระ</h2><div class="tw"><table class="tbl"><tr><th>วันที่</th><th>รายการ</th><th>ยอด</th><th>สถานะ</th><th></th></tr>
        ${pays.map(x => `<tr><td>${when(x.created_at)}</td><td>${x.kind === 'topup' ? 'เติม Wallet' : x.kind === 'pack' ? esc(x.plan_name || 'แพ็ก Token') : esc(x.plan_name) + (x.period === 'year' ? ' (รายปี)' : '')}</td><td>฿${baht(x.amount)}</td><td>${PAY_STATUS[x.status] || esc(x.status)}</td><td>${x.status === 'approved' ? `<a href="/receipt?id=${x.id}">ใบเสร็จ</a>` : x.status === 'rejected' && x.created_at > Date.now() - 30 * 864e5 ? (x.review ? '<span class="warn">รอแอดมินตรวจ</span>' : `<button class="btn out sm" data-rv="${x.id}">ให้แอดมินตรวจ</button>`) : ''}</td></tr>`).join('')}</table></div></div>` : ''}
      ${footer()}</div>`);
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
    app.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => { localStorage.setItem('cur', b.dataset.cur); draw(); });
    app.querySelectorAll('[data-aud]').forEach(b => b.onclick = () => { aud = b.dataset.aud; sel = null; coupon = null; draw(); });
    app.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { period = b.dataset.per; coupon = null; if (sel && !plans.find(x => x.id === sel)?.price_year && period === 'year') sel = null; draw(); });
    app.querySelectorAll('[data-plan]').forEach(t => t.onclick = () => { sel = +t.dataset.plan; coupon = null; draw(); $('#pay')?.scrollIntoView({ behavior: 'smooth' }); });
    $('#cf')?.addEventListener('submit', async e => {
      e.preventDefault(); const code = new FormData(e.target).get('code').trim();
      if (!code) { coupon = null; return draw(); }
      try { coupon = await api('/coupon/check', { method: 'POST', body: { code, plan_id: sel, period, seats } }); draw(); } catch (x) { $('#ce').textContent = x.message; }
    });
    const submit = async (fd, btn, errBox) => {
      btn.disabled = true;
      try { const r = await api('/pay', { method: 'POST', body: fd }); await loadMe(); if (r.approved) go(`/receipt?id=${r.id}`); else { toast(r.wait_bank ? 'ส่งสลิปแล้ว ธนาคารยังไม่ส่งข้อมูลสลิปนี้ ระบบจะตรวจซ้ำเองภายใน 5 นาที' : 'ส่งสลิปแล้ว รอแอดมินตรวจ', 'ok'); boot(); } }
      catch (x) { errBox.textContent = x.message; btn.disabled = false; if (x.data?.pay_id) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn out sm'; b.style.marginTop = '8px'; b.textContent = 'ให้แอดมินตรวจสลิปนี้'; b.onclick = () => askReview(x.data.pay_id, b); errBox.append(document.createElement('br'), b); } }
    };
    document.querySelectorAll('[data-seat]').forEach(b => b.onclick = () => { const p = plans.find(x => x.id === sel); seats = Math.min(100, Math.max(p.seats || 3, seatsOf(p) + +b.dataset.seat)); coupon = null; draw(); });
    const planFd = () => { const fd = new FormData(); fd.append('plan_id', sel); fd.append('period', period); if (renewSub && renewSub.plan_id === sel) fd.append('sub_id', renewSub.id); if (seats) fd.append('seats', seats); if (coupon) fd.append('coupon', coupon.code); return fd; };
    $('#wpay')?.addEventListener('click', async e => { if (!await confirmSheet(`ตัดเงิน ฿${baht(total)} จาก Wallet เพื่อเปิดแพลนนี้?`, { title: 'ยืนยันการชำระเงิน', ok: 'Pay now' })) return; const fd = planFd(); fd.append('wallet', '1'); submit(fd, e.target, $('#ce')); });
    $('#free')?.addEventListener('click', e => submit(planFd(), e.target, $('#ce')));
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
      if (!await confirmSheet(`ซื้อ ${p.name} ฿${baht(p.price)} (ใช้ได้ ${p.days} วัน) โดยหักจาก Wallet?`, { title: 'แพ็กเหมา Token', ok: 'ซื้อ' })) return;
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
  };
  draw();
  const cq = qs().get('coupon'); // ลิงก์จากอีเมล/แจ้งเตือนต่ออายุ: ใส่โค้ดให้เลย
  if (cq && sel && tab === 'plan') try { coupon = await api('/coupon/check', { method: 'POST', body: { code: cq, plan_id: sel, period } }); draw(); } catch (x) { toast(x.message, 'bad'); }
  if ((cq || wantPlan) && sel && tab === 'plan') $('#pay')?.scrollIntoView({ block: 'center' }); // ลิงก์ต่ออายุ: เลื่อนไปที่ช่องจ่ายเงินเลย แม้โค้ดหมดอายุแล้ว (เดิมโค้ดใช้ไม่ได้ = ค้างอยู่บนสุดของหน้า)
}


// ---------- หน้าราคาต่อ token · Kyber 4.0 (ตั้งค่าในหลังบ้าน → โมเดล / ตั้งค่า) ----------
// พื้นกระดาษ + เส้นคั่นบาง ไม่มีการ์ด · จุดขาย: ผลงานจริงของโมเดล (SHOWCASE ใน app.js) และ % ที่ถูกกว่าราคาทางการ
async function pricing() {
  const [d, lb] = await Promise.all([api('/pricing'), api('/leaderboard').catch(() => [])]);
  const L = L4;
  let per = localStorage.getItem('per') || 'M', famOn = '';
  const unit = () => per === 'M' ? L('ต่อ 1M token', 'per 1M tokens') : L('ต่อ 1K token', 'per 1K tokens'), f = v => money(toCur(per === 'M' ? v : v / 1000));
  const planName = id => d.plans.find(p => p.id === id)?.name;
  const day = t => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: '2-digit' });
  const period = p => 'โปรโมชั่น' + (p.start && p.end ? ` ${day(p.start)} – ${day(p.end)}` : p.end ? 'ถึง ' + day(p.end) : p.start ? 'ตั้งแต่ ' + day(p.start) : '');
  const fam = n => ['ChatGPT', 'Claude', 'Gemini', 'DeepSeek'].find(k => n.startsWith(k)) || 'Other';
  const fams = ['ChatGPT', 'Claude', 'Gemini', 'DeepSeek', 'Other'].filter(k => d.models.some(m => fam(m.name) === k));
  // ถูกกว่าราคาทางการกี่ % (เทียบที่ Output เหมือนหน้าแรก) · ราคาทางการตั้งเป็น USD ต่อ 1M token ในหลังบ้าน
  const offPct = m => m.official?.in > 0 && m.official?.out > 0 && m.out > 0 ? Math.round((1 - m.out / (m.official.out * usdRate())) * 100) : 0;
  const vs = d.models.filter(m => offPct(m) > 0 && !m.req), rest = d.models.filter(m => !vs.includes(m));
  const best = Math.max(0, ...vs.map(offPct)), cheapest = d.plans.filter(p => p.price > 0).sort((a, b) => a.price - b.price)[0];
  const pr = (m, k) => `${m.promo ? `<s class="muted">${curSign()}${f(m.promo[k])}</s> ` : ''}${curSign()}${f(m[k])}`;
  const off = (m, k) => +m.official?.[k] > 0 ? `<s>${curSign()}${f(m.official[k] * usdRate())}</s>` : '';
  // ค่าใช้จ่ายต่อข้อความทั่วไป: ถูกมาก (ต่ำกว่า 0.1) บอกเป็น "กี่ข้อความต่อ 1 บาท/ดอลลาร์" จะอ่านง่ายกว่าเลขทศนิยมเล็กๆ
  const msgLine = m => { const v = toCur(m.req || (2000 * m.in + 500 * m.out) / 1e6); return v > 0 && v < 0.1 ? L(`≈ <b>${num(Math.floor(1 / v))} ข้อความ</b> ต่อ ${curSign()}1`, `≈ <b>${num(Math.floor(1 / v))} messages</b> per ${curSign()}1`) : L(`≈ <b>${curSign()}${money(v)}</b> ต่อข้อความ${m.req ? '' : 'ทั่วไป'}`, `≈ <b>${curSign()}${money(v)}</b> per ${m.req ? '' : 'typical '}message`); };
  const pills = m => `${m.promo ? `<span class="pill sale">ลด ${m.promo.pct}%</span>` : ''}${m.pricey ? '<span class="pill hot">แพงพิเศษ</span>' : ''}`;
  const tags = m => [m.vision ? L('อ่านรูป', 'Vision') : '', m.effort ? 'Thinking' : '', L(`ใช้ลิมิต ×${m.multiplier}`, `Uses limit ×${m.multiplier}`) + (m.lim != null && m.lim !== 1 ? L(` · หักจริง ×${m.lim}`, ` · billed ×${m.lim}`) : '')].filter(Boolean).join(' <i>·</i> ');
  const inPlans = m => m.plans.map(planName).filter(Boolean).map(esc).join(' · ') || L('ยังไม่อยู่ในแพลนไหน', 'Not in any plan yet');
  const by = m => `<p class="k6-by"><span class="k6-dot" data-st="${esc(m.name)}"></span><span data-stl="${esc(m.name)}"></span>${fam(m.name) === 'Other' ? '' : fam(m.name)}</p>`;
  const tryBtn = (m, cls, t) => `<a class="btn ${cls}" href="/chat" data-try="${m.id}">${t}</a>`;
  // โมเดลที่มีราคาทางการ: เลข % ตัวใหญ่ + ราคาเราเหนือราคาทางการที่ขีดฆ่า
  const row = m => `<article class="k6-row${m.promo ? ' promo' : ''}" data-fam="${fam(m.name)}">
    <div class="k6-id">${by(m)}<h3>${esc(m.name)} ${pills(m)}</h3>${m.promo ? `<p class="sale-t">${period(m.promo)}</p>` : ''}${m.note ? `<p class="k6-note">${esc(m.note)}</p>` : ''}<p class="k6-tags">${tags(m)}</p><p class="k6-plans">${inPlans(m)}</p></div>
    <div class="k6-save"><b>${offPct(m)}%</b><span>${L('ถูกกว่าราคาทางการ', 'under the official price')}</span></div>
    <dl class="k6-pr"><div><dt>Input</dt><dd>${pr(m, 'in')}</dd>${off(m, 'in')}</div><div><dt>Cache read</dt><dd>${pr(m, 'cache')}</dd>${off(m, 'cache')}</div><div><dt>Output</dt><dd>${pr(m, 'out')}</dd>${off(m, 'out')}</div>${m.cache_write ? `<div class="k6-cw"><dt>Cache write</dt><dd>${pr(m, 'cache_write')}</dd>${off(m, 'cache_write')}</div>` : ''}</dl>
    <div class="k6-act">${tryBtn(m, 'blue', 'Try it')}<span class="k6-msg">${msgLine(m)}</span></div></article>`;
  // โมเดลอื่น: บรรทัดเดียว กดเปิดดูรายละเอียด
  const line = m => `<details class="k6-line${m.promo ? ' promo' : ''}" data-fam="${fam(m.name)}"><summary><span class="k6-n"><span class="k6-dot" data-st="${esc(m.name)}"></span><b>${esc(m.name)}</b> ${pills(m)}</span>
    ${m.req ? `<span class="k6-req">${curSign()}${money(toCur(m.req))} <small>${L('ต่อ 1 request', 'per request')}</small></span>` : `<span class="k6-c"><small>Input</small>${pr(m, 'in')}</span><span class="k6-c k6-cc"><small>Cache read</small>${pr(m, 'cache')}</span><span class="k6-c"><small>Output</small>${pr(m, 'out')}</span>`}</summary>
    <div class="k6-more">${m.promo ? `<p class="sale-t">${period(m.promo)}</p>` : ''}${m.note ? `<p class="k6-note">${esc(m.note)}</p>` : ''}
      <p class="k6-tags">${tags(m)}${!m.req && m.cache_write ? ` <i>·</i> Cache write ${pr(m, 'cache_write')}` : ''}</p><p class="k6-plans">${inPlans(m)}</p>
      <p class="k6-msg">${msgLine(m)}${m.req ? '' : ` <small class="muted">${L('(ถาม+ประวัติ ~2,000 token · ตอบ ~500 token)', '(question and history ~2,000 tokens · answer ~500 tokens)')}</small>`}</p>${tryBtn(m, 'out', 'Try it')}</div></details>`;
  const show = SHOWCASE[0], sm = show && d.models.find(m => m.name.startsWith(show.model));
  const proof = () => !sm ? '' : `<section class="k6-sec"><div class="k6-sh"><div><h2>${L('ดูผลงานก่อนจ่าย', 'See it before you pay')}</h2><p>${L('prompt เดียว ส่งครั้งเดียวผ่าน API ของเรา ที่เห็นคือสิ่งที่โมเดลตอบกลับมา', 'One prompt, sent once through our API. What you see is what the model returned.')}</p></div></div>
    <div class="k6-proof"><div>${by(sm)}<h3>${esc(show.model)}</h3><p class="k6-note">${L('เขียนฉาก 3D ทั้งฉากนี้จาก prompt เดียวในรอบเดียว', 'It wrote this whole 3D scene from a single prompt in one pass.')}</p>
      <dl class="k6-big"><div><dt>Input</dt><dd>${pr(sm, 'in')}</dd></div><div><dt>Cache read</dt><dd>${pr(sm, 'cache')}</dd></div><div><dt>Output</dt><dd>${pr(sm, 'out')}</dd></div></dl><p class="k6-per">${unit()}</p>
      <div class="k6-pa">${tryBtn(sm, 'blue k6-gr', L('ลองโมเดลนี้', 'Try this model'))}<a class="k6-tl" href="/developers">${L('วิธีเรียก API', 'API and specs')}</a></div></div>
      <div class="k6-stage"><div class="k6-fr"><iframe id="prImg" src="/showcase/${show.file}" title="${esc(L(show.alt_th, show.alt_en))}" sandbox="allow-scripts" loading="lazy" referrerpolicy="no-referrer"></iframe><button type="button" class="k5-live" id="prLive">${L('แตะเพื่อหมุนดู 3D', 'Tap to rotate in 3D')}</button></div>
        <p><span><b>Prompt</b> “${esc(show.prompt)}”</span><span>${num(show.tokens)} tokens · ${Math.round(show.secs / 60)} ${L('นาที', 'min')} · <span class="k6-raw">${L('ไม่ได้แก้', 'unedited')}</span></span></p></div></div></section>`;
  const tools = () => `<div class="k6-tools"><div class="k6-chips" role="group" aria-label="${L('ค่ายโมเดล', 'Model family')}"><button type="button" data-fam="" class="${famOn ? '' : 'on'}">All</button>${fams.map(k => `<button type="button" data-fam="${k}" class="${famOn === k ? 'on' : ''}">${k}</button>`).join('')}</div>
    <div class="seg" style="margin:0" role="group" aria-label="หน่วย"><button data-per="M" class="${per === 'M' ? 'on' : ''}">1M</button><button data-per="K" class="${per === 'K' ? 'on' : ''}">1K</button></div>${curSegHTML()}</div>`;
  const draw = () => {
    page(k5Top(cheapest ? fmtPlanPrice(cheapest.price) : '', false, '/pricing') + `<div class="k6"><section class="k6-head">
      <p class="k6-crumb"><a href="/">Home</a> / Pricing</p>
      <h1>${L('ราคาต่อ token', 'Price per million tokens.')} <span>${L('พร้อมผลงานจริงให้ดู', 'With the output to prove it.')}</span></h1>
      <p class="k6-lead">${L('ราคาของทุกโมเดลใน Kyber คิดตาม token จ่ายเป็นเงินบาท ราคาของเราวางคู่กับราคาทางการ และมีคำตอบจริงที่ไม่ได้แก้ของโมเดลให้ดูคุณภาพก่อนจ่าย', 'Every model on Kyber, priced per token and billed in baht. Each price sits next to the official one, with a real, unedited answer so you can judge the quality before you pay.')}</p>
      <div class="k6-facts">${best ? `<div><b class="g">${best}%</b><span>${L('ถูกกว่าราคา API ทางการสูงสุด', 'largest saving against an official API price')}</span></div>` : ''}<div><b>${d.models.length}</b><span>${L('โมเดล ในบัญชีเดียว API key เดียว', 'models on one account and one API key')}</span></div><div><b>฿ · $</b><span>${L(`จ่ายเป็นบาทผ่าน PromptPay ดูเป็นดอลลาร์ได้ที่ ฿${usdRate()}`, `charged in baht by PromptPay, shown in dollars at ฿${usdRate()}`)}</span></div></div></section>
      ${proof()}
      <section class="k6-sec" id="models"><div class="k6-sh"><div><h2>${vs.length ? L('ถูกกว่า API ทางการ', 'Cheaper than the official API') : L('ราคาทุกโมเดล', 'Every model')}</h2><p>${L(`ราคา${unit()} เป็น${getCur() === 'USD' ? 'ดอลลาร์ ($)' : 'บาท (฿)'} ตัวเลขที่ขีดฆ่าคือราคาทางการ โมเดลที่แพงกว่าจะใช้ลิมิตแพลนเร็วกว่า`, `Prices ${unit()} in ${getCur() === 'USD' ? 'dollars ($)' : 'baht (฿)'}. The struck-through figure is the official price. Pricier models use your plan limit faster.`)}</p></div>${tools()}</div>
        ${vs.map(row).join('')}</section>
      ${rest.length ? `<section class="k6-sec"><div class="k6-sh"><div><h2>${vs.length ? L('โมเดลอื่นทั้งหมด', 'Every other model') : ''}</h2><p>${L('แตะที่ชื่อโมเดลเพื่อดูรายละเอียด บางโมเดลขายเหมาต่อ request', 'Tap a model for details. Some models are sold at a flat price per request.')}</p></div></div>${rest.map(line).join('')}</section>` : d.models.length ? '' : '<p class="muted">ยังไม่มีโมเดล</p>'}
      ${d.note ? `<p class="muted" style="text-align:center;margin:28px auto 0;max-width:640px;white-space:pre-wrap">${esc(d.note)}</p>` : ''}
      <section class="k6-sec k6-two"><div><h2>คำนวณค่าใช้จ่าย</h2><p class="k6-sub">${L('เลือกโมเดล ใส่จำนวนข้อความและความยาว ยอดรวมคิดจากรายการราคาเดียวกับที่ระบบหักจริง', 'Pick a model and enter how much you send. The total comes from the same price list you are billed from.')}</p></div><div class="calc">
        <div class="form2">
          <div><label>โมเดล</label><select id="cm">${d.models.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></div>
          <div><label>ข้อความต่อวัน</label><input id="cn" type="number" inputmode="numeric" min="1" value="30"></div>
          <div><label>คำถาม + ประวัติแชต (token/ข้อความ)</label><input id="ci" type="number" inputmode="numeric" min="0" value="2000"></div>
          <div><label>คำตอบ (token/ข้อความ)</label><input id="co" type="number" inputmode="numeric" min="0" value="500"></div>
          <div><label>ส่วนที่โดน cache (%)</label><input id="cc" type="number" inputmode="numeric" min="0" max="100" value="50"></div>
        </div><div id="cr" class="calc-r" aria-live="polite"></div></div></section>
      <section class="k6-sec k6-two"><div><h2>อธิบายราคา</h2></div><div>${[
        ['Token คืออะไร', L('หน่วยที่ AI ใช้นับข้อความ ภาษาไทยประมาณ 1–2 ตัวอักษรต่อ token ภาษาอังกฤษประมาณ 4 ตัวอักษรต่อ token ข้อความไทยยาวหนึ่งย่อหน้า (~300 ตัวอักษร) ≈ 200 token', 'The unit an AI counts text in. English is about 4 characters per token and Thai about 1–2. A 300-word English page is roughly 400 tokens.')],
        ['Input / Output ต่างกันยังไง', 'Input คือสิ่งที่ส่งให้ AI อ่าน (คำถาม ประวัติแชต ไฟล์แนบ) Output คือคำตอบที่ AI เขียน รวมถึงตอนที่ AI คิด (Thinking) โดยทั่วไป Output แพงกว่า'],
        ['Cache คืออะไร', 'ส่วนที่ AI เคยอ่านแล้วในแชตเดียวกัน เช่น ประวัติแชต ระบบจำไว้ จึงคิดราคาถูกกว่า Input ปกติมาก Cache write คือครั้งแรกที่บันทึกลง cache'],
        ['จ่ายตามนี้จริงไหม', 'ในแพลนรายเดือน คุณจ่ายราคาแพลนคงที่ ตัวเลขในหน้านี้ใช้ดูว่าแต่ละโมเดลกินลิมิตมากน้อยแค่ไหน'],
      ].map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></section>
      ${lb.length ? `<section class="k6-sec k6-two" id="rank"><div><h2>ความพอใจจากผู้ใช้จริง</h2><p class="k6-sub">จากการกดถูกใจ/ไม่ถูกใจใต้คำตอบ 90 วันล่าสุด (โมเดลที่มีอย่างน้อย 5 คะแนน)</p></div><div class="tw"><table class="tbl"><tr><th>#</th><th>โมเดล</th><th>พอใจ</th><th>คะแนน</th></tr>${lb.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.name)}</td><td>${x.pct}%</td><td class="muted">${num(x.votes)}</td></tr>`).join('')}</table></div></section>` : ''}
      <section class="k6-end"><h2>${L('เริ่มด้วย key เดียว', 'Start with one key.')} <span>${L('จ่ายเท่าที่ใช้', 'Pay only for what you use.')}</span></h2><div><a class="btn blue" href="/developers">${L('รับ API key', 'Get an API key')}</a><a class="btn out" href="/plans">${L('ดูแพลนรายเดือน', 'See monthly plans')}</a></div></section>
      ${footer()}</div>`);
    k5TopBind();
    const filt = () => app.querySelectorAll('.k6-row, .k6-line').forEach(x => x.hidden = !!famOn && x.dataset.fam !== famOn);
    app.querySelectorAll('.k6-chips [data-fam]').forEach(b => b.onclick = () => { famOn = b.dataset.fam; app.querySelectorAll('.k6-chips [data-fam]').forEach(x => x.classList.toggle('on', x === b)); filt(); }); filt();
    app.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { per = b.dataset.per; localStorage.setItem('per', per); draw(); });
    app.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => { localStorage.setItem('cur', b.dataset.cur); draw(); });
    app.querySelectorAll('[data-try]').forEach(a => a.onclick = () => { try { localStorage.setItem('model', a.dataset.try); } catch { /* ไม่มีที่เก็บ */ } }); // เปิดแชตด้วยโมเดลนี้
    const lv = $('#prLive'); if (lv) lv.onclick = () => { const st = lv.parentElement.classList.toggle('live'); lv.textContent = st ? L('เสร็จแล้ว', 'Done') : L('แตะเพื่อหมุนดู 3D', 'Tap to rotate in 3D'); };
    // จุดสถานะจริงรายโมเดล จากหน้า /status (ไม่รอก่อนวาดหน้า · ไม่มีข้อมูล = ไม่โชว์จุด)
    api('/status').then(st => { const by = new Map((st?.models || []).map(m => [m.name, m.state]));
      app.querySelectorAll('[data-st]').forEach(x => { const s = by.get(x.dataset.st); if (s) x.classList.add(s === 'ok' ? 'ok' : 'bad'); });
      app.querySelectorAll('[data-stl]').forEach(x => { const s = by.get(x.dataset.stl); if (s) x.textContent = (s === 'ok' ? 'Live' : L('มีปัญหา', 'Degraded')) + (x.nextSibling?.textContent ? ' ·\u00a0' : ''); }); }).catch(() => {});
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
        $('#cr').innerHTML = `<div class="kpis"><div class="kpi"><div class="muted">ต่อข้อความ</div><div class="stat">${curSign()}${money(toCur(r.per1))}</div></div>
        <div class="kpi"><div class="muted">ต่อเดือน (30 วัน)</div><div class="stat">${curSign()}${money(toCur(r.month))}</div></div></div>
        ${fit.length ? `<div class="tw"><table class="tbl"><tr><th>แพลน</th><th>ราคา/เดือน</th><th>ใช้ลิมิตต่อเดือน</th></tr>${fit.map(p => { const pct = r.plans.find(x => x.id === p.id)?.pct || 0; return `<tr><td>${esc(p.name)}</td><td>${p.price ? fmtPlanPrice(p.price) : 'ฟรี'}</td><td class="${pct > 100 ? 'bad' : pct > 80 ? 'warn' : 'ok'}">${pct > 999 ? '>999' : Math.round(pct)}%${pct > 100 ? ' (ไม่พอ)' : ''}</td></tr>`; }).join('')}</table></div>` : '<p class="muted">โมเดลนี้ยังไม่อยู่ในแพลนไหน</p>'}`;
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
      const no = 'Q' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(), today = new Date(), until = new Date(Date.now() + 30 * 864e5), d8 = x => x.toLocaleDateString('th-TH', { dateStyle: 'long' });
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
