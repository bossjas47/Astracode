// Kyber: หลังบ้าน
PAGES.admin = () => adminView(qs().get('tab') || 'stats');

const FIELDS = {
  plans: [['name', 'ชื่อ'], ['price', 'ราคา (บาท/เดือน)', 'n'], ['price_year', 'ราคารายปี (เว้นว่าง = ไม่ขายรายปี)', 'o'], ['days', 'ระยะแพลน (วัน) เว้นว่าง = 30 วัน เช่น 7 = แพลนทดลอง', 'o'], ['once', 'ซื้อได้ครั้งเดียวต่อบัญชี (ไม่ต่ออายุอัตโนมัติ)', 'b'], ['count_req', 'แพลนเหมา request: งบ 2 ช่องถัดไปนับเป็นจำนวน request (1 คำขอ = 1 ทุกโมเดล · รอบเครื่องมือนับทุกรอบ) ไม่ใช่บาท · ควรผูกโมเดลที่คิดต่อ request · โมเดลคิดตาม token, รูป และเรนเดอร์ นับตามต้นทุน (งบต่อครั้ง = ราคา ÷ จำนวน request ÷ 2)', 'b'], ['limit_4h', 'งบรอบ 4 ชม. (บาท ต้นทุนจริง · เว้นว่าง = เท่างบเดือน)', 'o'], ['use_4h', 'เปิดรอบ 4 ชม. แบบบาท (แบบเดิม · ปิด = ใช้ 2 ช่องถัดจากงบรอบเดือนแทน)', 'b'], ['limit_week', 'งบรอบเดือน (บาท ต้นทุนจริง)', 'n'], ['cap4_pct', 'รอบ 4 ชม.: ใช้ได้ไม่เกินกี่ % ของงบเดือน (เว้นว่าง = ไม่มีรอบนี้ · มีผลกับลูกค้าที่จ่ายตั้งแต่ 1 ม.ค. 2570 คนที่จ่ายไว้ก่อนใช้แบบเดิมจนหมดเวลา)', 'c'], ['cap7_pct', 'รอบสัปดาห์: ใช้ได้ไม่เกินกี่ % ของงบเดือน (เว้นว่าง = ไม่มีรอบนี้ · เงื่อนไขเดียวกับรอบ 4 ชม.)', 'c'], ['seats', 'จำนวนคนในทีม (1 = เดี่ยว, 2+ = ทีม)', 'n'], ['shared_pool', 'ใช้งบลิมิตร่วมกันทั้งทีม', 'b'], ['api_limit', 'ใช้ API Key หักจากลิมิตแพลนได้ (ไม่ต้องเติมเครดิต)', 'b'], ['agent', 'รวม Agent (แอป Desktop / คลาวด์) ในลิมิตแพลน · ปิด = ต้องซื้อแพ็ก Agent หรือใช้เครดิต', 'b'], ['cowork', 'ใช้โหมด Kyber Harness ได้ (AI ทำงานออฟฟิศเองจนจบ · Sonnet 5.5 Eco)', 'b'], ['sites', 'Kyber Sites: เผยแพร่เว็บได้กี่เว็บ (เว้นว่าง = 3 สำหรับแพลนจ่ายเงิน · 0 = ปิด)', 'o'], ['min_margin', 'กำไรขั้นต่ำ % (เว้นว่าง = ตั้งลิมิตเอง · ใส่แล้วระบบคำนวณลิมิต 4 ชม./สัปดาห์ให้จากราคา กรณีลูกค้าใช้เต็มทุกสัปดาห์ · ช่วงโปรเพิ่มลิมิตกำไรจะลดลงตามตัวคูณ)', 'o'], ['price_next', 'ราคาหลังโปร (เว้นว่าง = ไม่มีโปร · หน้าแพลนขีดค่าราคานี้แล้วเปลี่ยนให้เองเมื่อถึงวัน)', 'o'], ['price_next_at', 'เริ่มใช้ราคาหลังโปรวันที่ (ตั้งแต่ 00:00 น. เวลาไทย)', 'd'], ['contact', 'แพลนองค์กร: ปุ่มเป็น "ติดต่อเรา" แทนการจ่ายเอง', 'b'], ['compare', 'ข้อความเทียบคู่แข่งบนการ์ด (เว้นว่าง = ไม่แสดง) เช่น ใช้ได้มากกว่า Claude Pro + ChatGPT Plus รวมกัน ~11 เท่า'], ['description', 'คำอธิบาย'], ['sort', 'ลำดับ', 'n'], ['active', 'เปิดใช้', 'b']],
  models: [['name', 'ชื่อที่แสดง'], ['provider', 'รูปแบบ API (openai = /chat/completions · responses = /responses ของ OpenAI รุ่นใหม่ · image = โมเดลสร้างรูป ตอบเป็นรูป ใส่ราคาต่อ 1 รูปในช่อง ทุน output · embedding = โมเดลเวกเตอร์ใช้ผ่าน /v1/embeddings เท่านั้น คิดตาม token ขาเข้า · anthropic)', ['openai', 'responses', 'image', 'embedding', 'anthropic']], ['api_model', 'รหัสโมเดล'], ['base_url', 'Base URL'], ['key_name', 'ชื่อ secret ของ key'], ['multiplier', 'ความหนักสัมพัทธ์ (ใช้เรียง/แสดง ไม่ใช่ตัวหักลิมิต)', 'n'], ['cap_pct', 'เพดาน % ของงบเดือน (0 = ไม่จำกัด เช่น Opus 50)', 'n'],
    ['ctx_k', 'ขนาด context ของโมเดล (พัน token เช่น 128, 200, 1000 · เว้นว่าง = 128)', 'o'],
    ['long_k', 'ราคาขั้นที่ 2 เมื่อ context ยาว: เกณฑ์ (พัน token ต่อคำขอ เช่น 272 · ว่าง = ไม่มี)', 'o'],
    ['long_in', 'ตัวคูณขาเข้า + cache เมื่อเกินเกณฑ์ (ว่าง = 2)', 'o'],
    ['long_out', 'ตัวคูณขาออกเมื่อเกินเกณฑ์ (ว่าง = 1.5)', 'o'],
    ['req_cap', 'เพดานคำขอต่อผู้ใช้ต่อ 4 ชม. (เว้นว่าง = ไม่จำกัด)', 'o'],
    ['bill', 'วิธีคิดเงิน (token = ตามจำนวน token · request = เหมาต่อครั้ง ไม่ผสมกัน)', ['token', 'request']],
    ['cost_in', 'ทุน input (บาท/1M)', 'n'], ['cost_out', 'ทุน output', 'n'], ['cost_cache', 'ทุน cache read', 'n'], ['cost_cache_write', 'ทุน cache write', 'n'],
    ['price_in', 'ราคาขาย input (บาท/1M)', 'o'], ['price_out', 'ราคาขาย output', 'o'], ['price_cache', 'ราคาขาย cache read', 'o'], ['price_cache_write', 'ราคาขาย cache write', 'o'],
    ['promo_pct', 'โปรลดราคา % (เว้นว่าง = ไม่มีโปร)', 'o'], ['promo_start', 'โปรเริ่ม (เว้นว่าง = ทันที)', 'd'], ['promo_end', 'โปรถึงวันที่ (เว้นว่าง = ไม่มีวันจบ)', 'd'], ['new_until', 'ป้าย "ใหม่" ในหน้าเลือกโมเดลถึงวันที่ (ขึ้นบนสุดจนผู้ใช้เห็น)', 'd'],
    ['first_token_s', 'รอข้อความแรกได้นานสุด (วินาที · เว้นว่าง = 90, effort สูง 150)', 'o'], ['idle_s', 'เงียบกลางคำตอบได้นานสุด (วินาที · เว้นว่าง = 60)', 'o'],
    ['req_cost', 'ต้นทุนเหมาต่อ request (บาท · ตั้งแล้วคิดต่อครั้ง ไม่คิดตาม token · เว้นว่าง = คิดตาม token)', 'o'], ['req_price', 'ราคาขายเหมาต่อ request (บาท · เว้นว่าง = ต้นทุน + ส่วนบวก)', 'o'],
    ['cost_x', 'ตัวคูณต้นทุนจริง (ผู้ให้บริการขึ้นราคา · บันทึกต้นทุนหลังบ้าน ไม่กระทบลิมิตลูกค้า · เว้นว่าง = 1)', 'o'], ['use_mult', 'ตัวคูณหักลิมิต (เว้นว่าง = 1 · 0.5 = หักครึ่ง · 2 = หัก 2 เท่า)', 'o'], ['promo_mult', 'ตัวคูณหักลิมิตช่วงโปร (เว้นว่าง = ใช้ตัวปกติ · ใช้ช่วงวันเดียวกับโปรด้านบน)', 'o'],
    ['note', 'คำอธิบายในหน้าราคา', 's'], ['cats', 'หมวดงานที่เหมาะ (คั่นด้วย , จาก: general, code, math, write, docs, image, fast, special, uncen · pick = ตัวแนะนำของค่าย)', 's'], ['code_prompt', 'คำสั่งเพิ่มในโหมด Code (เช่น บังคับให้อ่านไฟล์ก่อนแก้)', 'x'], ['sys_prompt', 'คำสั่งระบบประจำโมเดล ใช้ทั้งแชตและ API (ทำโมเดลเฉพาะทาง เช่น การเงิน)', 'x'], ['fallback_id', 'โมเดลสำรองเมื่อตัวนี้ล่ม (ว่าง = ไม่สลับ ขึ้น error ให้ลูกค้าแทน · แนะนำให้ว่างสำหรับโมเดลพรีเมียม ลูกค้าจะได้ไม่เข้าใจว่าโมเดลปลอม · ทุกครั้งที่สลับจะแจ้งลูกค้าและบันทึกใน events)', 'm'],
    ['sys_role', 'บทบาทของข้อความระบบ (ว่าง = system · user = เฉพาะคำขอจาก Codex ใช้กับช่องทางที่ไม่แคชข้อความ system)', 's'],
    ['effort', 'รูปแบบ effort', ['none', 'openai', 'anthropic', 'deepseek', 'kimi', 'qwen', 'gemini']], ['tools', 'Tools แบบ native (auto = เปิดเองกับโมเดลที่รองรับ · on = บังคับเปิด · off = ใช้คำสั่งแบบข้อความเดิม)', ['auto', 'on', 'off']], ['effort_levels', 'ระดับ Effort ที่เลือกได้ (คั่นด้วย , เช่น none,low,medium,high,max · เว้นว่าง = ค่าเริ่มต้นค่าย)', 's'], ['vision', 'อ่านรูปได้', 'b'], ['public', 'แสดงในหน้าราคา', 'b'], ['sort', 'ลำดับ', 'n'], ['active', 'เปิดใช้', 'b']],
  posts: [['title', 'หัวข้อ'], ['slug', 'slug (a-z 0-9 -) ใช้ใน URL'], ['summary', 'สรุปสั้น (แสดงในรายการและ Google)', 's'], ['cover', 'รูปปก (path บนเว็บ เช่น /og.png)', 's'], ['body', 'เนื้อหา (Markdown)', 't'], ['published', 'เผยแพร่', 'b'], ['changelog', 'แสดงในหน้า "มีอะไรใหม่" (จุดแดงบนเมนู)', 'b']],
};
// โมเดลคิดเงินแบบเดียวต่อตัว: ช่องราคา token โชว์เฉพาะโหมด token · ช่องต่อ request โชว์เฉพาะโหมด request
const BILL_GROUP = Object.fromEntries([...['cost_in', 'cost_out', 'cost_cache', 'cost_cache_write', 'price_in', 'price_out', 'price_cache', 'price_cache_write'].map(k => [k, 'token']), ['req_cost', 'request'], ['req_price', 'request']]);
const billApply = f => {
  const rq = f.querySelector('[name=bill]')?.value === 'request';
  f.querySelectorAll('[data-bill]').forEach(d => { const hide = d.dataset.bill === (rq ? 'token' : 'request'); d.hidden = hide; d.querySelectorAll('input').forEach(i => { i.required = !hide && i.dataset.n === '1'; }); });
  const rc = f.querySelector('[name=req_cost]'); if (rc) rc.required = rq;
};
// เทมเพลตเพิ่มโมเดล: รหัสโมเดลเปลี่ยนบ่อย ตรวจชื่อล่าสุดในเว็บผู้ให้บริการก่อนบันทึก
const PRESETS = {
  'OpenAI (GPT)': { name: 'GPT-5.1', provider: 'openai', api_model: 'gpt-5.1', base_url: 'https://api.openai.com/v1', key_name: 'OPENAI_KEY', effort: 'openai', vision: 1 },
  'Kimi (Moonshot)': { name: 'Kimi K2.6', provider: 'openai', api_model: 'kimi-k2.6', base_url: 'https://api.moonshot.ai/v1', key_name: 'KIMI_KEY', effort: 'kimi', vision: 1 },
  'DeepSeek': { name: 'DeepSeek', provider: 'openai', api_model: 'deepseek-chat', base_url: 'https://api.deepseek.com/v1', key_name: 'DEEPSEEK_KEY', effort: 'deepseek', vision: 0 },
  'Claude (Anthropic)': { name: 'Claude Sonnet 5.5', provider: 'anthropic', api_model: 'claude-sonnet-5-5', base_url: 'https://api.anthropic.com/v1', key_name: 'ANTHROPIC_KEY', effort: 'anthropic', vision: 1 },
  'Gemini (Google)': { name: 'Gemini', provider: 'openai', api_model: '', base_url: 'https://generativelanguage.googleapis.com/v1beta/openai', key_name: 'GEMINI_KEY', effort: 'gemini', vision: 1 },
};
// ผลตรวจสลิปจาก API (Slip2Go ส่ง code มา, byshop ดูจากยอด)
const SLIP_CODE = { 200000: ['ok', 'พบสลิป'], 200200: ['ok', '✓ ผ่านทุกเงื่อนไข'], 200401: ['bad', '✕ บัญชีผู้รับไม่ตรง'], 200402: ['bad', '✕ ยอดไม่ตรง'], 200403: ['bad', '✕ วันที่ไม่ตรง'], 200404: ['warn', 'ไม่พบสลิปในธนาคาร (อาจรอสักครู่)'], 200500: ['bad', '✕ สลิปปลอม'], 200501: ['bad', '✕ สลิปซ้ำ'], 200502: ['warn', 'ธนาคารขัดข้อง'], 401005: ['warn', 'โทเคน Slip2Go หมด'], 401004: ['warn', 'แพ็กเกจ Slip2Go หมดอายุ'], 401007: ['warn', 'IP ไม่ได้รับอนุญาต (ตั้ง IP Whitelist เป็น *)'] };
// เหตุผลที่ระบบไม่อนุมัติเองทั้งที่อ่านสลิปได้ (_code จาก judgeSlip / pay0)
const SLIP_WHY = { 200401: 'ไม่ผ่านเพราะบัญชีผู้รับไม่ตรงกับร้าน', 200403: 'ไม่ผ่านเพราะส่งสลิปช้าเกินกำหนด (หรือวันที่ในสลิปผิด)', 200404: 'ไม่ผ่านเพราะยอดต่ำกว่าขั้นต่ำ', 200501: 'ไม่ผ่านเพราะสลิปนี้เคยใช้แล้ว', slip_late: 'ผู้รับถูกต้อง แต่โอนมาเกิน 2 ชั่วโมง ถ้าเงินเข้าแล้วกดอนุมัติได้เลย', before_signup: 'ผู้รับถูกต้อง แต่โอนก่อนสมัครบัญชีนี้ เช็คว่าเป็นสลิปของลูกค้าคนนี้', receiver_unverified: 'สลิปไม่แสดงเลขผู้รับให้เทียบ', date_missing: 'สลิปไม่มีวันที่', over_limit: 'ยอดเกิน ฿50,000' };
function slipResult(p) {
  if (['wallet', 'coupon'].includes(p.slip_key)) return `<span class="muted">${p.slip_key === 'wallet' ? 'จ่ายจากเครดิต' : 'คูปอง'}</span>`;
  let d = null; try { d = JSON.parse(p.slip_check); } catch { }
  const c = d && SLIP_CODE[d.code], why = d && SLIP_WHY[d._code] ? `<div class="warn" style="font-size:13px;margin-top:4px">${SLIP_WHY[d._code]}</div>` : '';
  if (c) return `<span class="${c[0]}">${c[1]}</span>${p.slip_amount != null ? ` <span class="muted">฿${baht(p.slip_amount)}</span>` : ''}`;
  if (p.slip_amount == null) return '<span class="muted">ไม่มีผล</span>';
  return p.slip_amount === p.amount ? `<span class="ok">✓ ยอดตรง ฿${baht(p.slip_amount)}</span>${why}` : `<span class="bad">✕ ยอดไม่ตรง ฿${baht(p.slip_amount)}</span>${why}`;
}
const STATUS = { pending: '<span class="pill warn">● รออนุมัติ</span>', approved: '<span class="pill ok">✓ อนุมัติแล้ว</span>', rejected: '<span class="pill bad">✕ ปฏิเสธ</span>', refunded: '<span class="pill">คืนเงินแล้ว</span>' };
// หลังหมดโปร: ลิมิตกลับเป็นปกติ (ต้นทุนลูกค้าแพลนถูกตัดที่ลิมิตเดิม) และราคาโมเดลกลับเป็นราคาเต็ม (เงินที่ตัดจาก Wallet สูงขึ้น)
function promoHTML(f, c) {
  const p = f.promo, a = f.after; if (!p || !a) return '';
  const day = t => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
  const list = [p.boost && `เพิ่มลิมิต ${p.boost.label ? esc(p.boost.label) + ' ' : ''}(รอบ 4 ชม. ×${p.boost.x4h} · รอบสัปดาห์ ×${p.boost.xweek} · ยอดเดือนเท่าเดิม) ถึง ${day(p.boost.until)}`, ...p.price.map(x => `${esc(x.name)} ลดราคา ${x.pct}%${x.end ? ' ถึง ' + day(x.end) : ' (ไม่ตั้งวันจบ)'}`),
    ...p.mult.map(x => `${esc(x.name)} ตัวคูณลิมิต ×${x.mult} (ปกติ ×${x.normal})${x.end ? ' ถึง ' + day(x.end) : ' (ไม่ตั้งวันจบ)'}`)].filter(Boolean);
  return `<div class="ph" style="margin-top:18px"><h2>หลังหมดโปร</h2><span class="muted">${p.active ? 'โปรที่จัดอยู่: ' + list.join(' · ') : 'ตอนนี้ไม่มีโปร: ตัวเลขเท่ากับปัจจุบัน'}</span></div>
    <div class="kpis">
      <div class="kpi"><div class="muted">คาดกำไรทั้งเดือน (โปรจบ${p.end ? ' ' + day(p.end) : ''})</div><div class="stat ${c(a.month.profit)}">฿${baht(a.month.profit)}</div><div class="kd muted">รายได้ ฿${baht(a.month.rev)} − ต้นทุน ฿${baht(a.month.cost)}</div></div>
      <div class="kpi"><div class="muted">ต้นทุนต่อวันหลังโปร</div><div class="stat">฿${baht(a.cost_day)}</div><div class="kd muted">ลูกค้าแพลน ฿${baht(a.plan_cost_now)} → ฿${baht(a.plan_cost_after)}/วัน</div></div>
      <div class="kpi"><div class="muted">รายได้ต่อวันหลังโปร</div><div class="stat">฿${baht(a.plan_day + a.wallet_day)}</div><div class="kd muted">ค่าแพลน ฿${baht(a.plan_day)} + เครดิตที่ลูกค้าใช้ ฿${baht(a.wallet_day)} (ตอนนี้ ฿${baht(f.rate.wallet_day)})</div></div>
      <div class="kpi"><div class="muted">กำไรต่อ 30 วัน หลังโปร</div><div class="stat ${c(a.profit_30)}">฿${baht(a.profit_30)}</div><div class="kd muted">฿${baht(a.profit_day)}/วัน</div></div>
    </div>
    <p class="muted" style="font-size:12.5px">คิดจากการใช้ 3–7 วันล่าสุด · ค่าแพลนต่อวัน = ค่าแพลนเดือนนี้ ÷ วันที่ผ่านไป (ไม่รู้ล่วงหน้าว่าใครจะต่อ) · ต้นทุนเครดิต/API/แพลนฟรีถือว่าเท่าเดิม</p>`;
}
// คาดการณ์ทั้งเดือน (แท็บกำไร): แพลนจ่ายล่วงหน้า ต้นทุนทยอยมา จึงต้องดูต้นทุนที่ยังต้องจ่ายให้ลูกค้าแพลนด้วย
function forecastHTML(f) {
  if (!f) return '';
  const c = v => v < -0.005 ? 'bad' : v > 0.005 ? 'ok' : 'muted', p = f.people || [];
  return `<section class="panel"><div class="ph"><h2>คาดการณ์เดือน ${esc(f.month)}</h2><span class="muted">ผ่านไป ${f.elapsed.toFixed(1)} วัน · เหลือ ${f.left.toFixed(1)} วัน</span></div>
    <div class="kpis">
      <div class="kpi"><div class="muted">กำไรถึงตอนนี้</div><div class="stat ${c(f.so_far.profit)}">฿${baht(f.so_far.profit)}</div><div class="kd muted">รายได้ ฿${baht(f.so_far.plan_rev + f.so_far.wallet_rev)} − ต้นทุน ฿${baht(f.so_far.cost)}</div></div>
      <div class="kpi"><div class="muted">ต้นทุนต่อวันตอนนี้</div><div class="stat">฿${baht(f.rate.cost_day)}</div><div class="kd muted">เฉลี่ย 3 วันล่าสุด · ลูกค้าใช้เครดิต ฿${baht(f.rate.wallet_day)}/วัน</div></div>
      <div class="kpi"><div class="muted">คาดกำไรทั้งเดือน</div><div class="stat ${c(f.proj.profit)}">฿${baht(f.proj.profit)}</div><div class="kd muted">ถ้าใช้เท่า 3 วันล่าสุด · ไม่รวมแพลนที่จะซื้อเพิ่ม</div></div>
      <div class="kpi"><div class="muted">ต้นทุนที่ยังต้องจ่ายให้ลูกค้าแพลน</div><div class="stat">฿${baht(f.subs.owed)}</div><div class="kd muted">${num(f.subs.n)} คนที่แพลนยังไม่หมด · เสี่ยงขาดทุน <b class="${f.subs.at_risk ? 'bad' : ''}">${num(f.subs.at_risk)}</b> คน</div></div>
    </div>
    <p class="muted" style="font-size:12.5px">เงินเข้าจริงเดือนนี้ (สลิป + เติมเครดิต ไม่นับแพลนที่หักจากเครดิตซ้ำ) ฿${baht(f.so_far.cash_in)} · ค่าแพลนจ่ายล่วงหน้าทั้งรอบ แต่ต้นทุนทยอยเกิด กำไรช่วงต้นรอบจึงดูสูงกว่าจริง · ไม่นับบัญชีที่ติ๊ก "ไม่นับในรายงาน"${f.so_far.bonus ? ` · โบนัส/ค่าแนะนำที่แจกเป็นเครดิตเดือนนี้ ฿${baht(f.so_far.bonus)} (ถูกนับเป็นรายได้ตอนลูกค้าใช้)` : ''}</p>
    ${promoHTML(f, c)}
    ${p.length ? `<div class="tw"><table class="tbl"><tr><th>ลูกค้าแพลน (เสี่ยงสุดอยู่บน)</th><th>แพลน</th><th>จ่าย</th><th>ใช้ไปแล้ว</th><th>ต่อวัน</th>${f.promo?.active ? '<th>ต่อวันหลังโปร</th>' : ''}<th>เหลือ</th><th>คาดกำไรจบรอบ</th><th>แย่สุด</th></tr>
    ${p.map(x => `<tr class="click" data-user="${x.id}"><td>${esc(x.email)}${x.free ? ' <span class="pill">ไม่ได้จ่าย</span>' : ''}</td><td>${esc(x.plan)}</td><td>฿${baht(x.paid)}</td><td>฿${baht(x.spent)}</td><td>฿${baht(x.rate)}</td>${f.promo?.active ? `<td>฿${baht(x.rate_after)}</td>` : ''}<td>${x.days_left.toFixed(0)} วัน</td><td class="${c(x.profit)}">฿${baht(x.profit)}</td><td class="${c(x.worst)}">฿${baht(x.worst)}</td></tr>`).join('')}</table></div>
    <p class="muted" style="font-size:12.5px">คาดกำไร = จ่าย − ใช้ไปแล้ว − (ต้นทุนต่อวัน × วันที่เหลือ) · แย่สุด = ถ้าใช้เต็มลิมิตทุกสัปดาห์จนแพลนหมด (ไม่นับสิทธิ์รีเซ็ตลิมิตที่แจกเพิ่ม)</p>` : ''}
  </section>`;
}
const TABS = [['stats', 'pie', 'ภาพรวม'], ['live', 'activity', 'ต้นทุนสด'], ['quality', 'check', 'คุณภาพ'], ['apistats', 'braces', 'API'], ['agents', 'server', 'Agent'], ['profit', 'trend', 'กำไร'], ['runway', 'bank', 'เงินสด'], ['payments', 'bank', 'ชำระเงิน'], ['users', 'users', 'ผู้ใช้'], ['teams', 'users', 'ทีม'], ['churn', 'trend', 'เลิกใช้'], ['fraud', 'alert', 'กันโกง'], ['abuse', 'shield', 'แอคหลุม'], ['wall', 'eye', 'กันสื่อ 18+'], ['shield', 'hand', 'กันสั่ง AI'], ['roadmap', 'layers', 'Roadmap'], ['tickets', 'inbox', 'ติดต่อ'], ['artifacts', 'code', 'Artifact'], ['sites', 'globe', 'Sites'], ['plans', 'layers', 'แพลน'], ['studio', 'image', 'วิดีโอและรูป'], ['teamplans', 'users', 'แพลนทีม'], ['models', 'cpu', 'โมเดล'], ['prompts', 'layers', 'System prompt'], ['coupons', 'coupon', 'คูปอง'], ['tokenpacks', 'tag', 'แพ็ก Token'], ['tiktok', 'layers', 'TikTok Auto'], ['skills', 'sparkles', 'Skills'], ['connectors', 'layers', 'Connectors'], ['plugins', 'layers', 'Plugins'], ['mcp', 'server', 'MCP'], ['posts', 'news', 'บล็อก'], ['links', 'globe', 'ลิงก์โพสต์'], ['search', 'search', 'ค้นเว็บ'], ['system', 'server', 'ระบบ'], ['settings', 'settings', 'ตั้งค่า']];
const TAB_GROUPS = [['ภาพรวม', ['stats', 'live', 'quality', 'apistats', 'agents']], ['การเงิน', ['profit', 'runway', 'payments', 'coupons', 'tokenpacks']], ['ลูกค้า', ['users', 'teams', 'churn', 'fraud', 'abuse', 'wall', 'shield', 'tickets']], ['สินค้า', ['plans', 'teamplans', 'studio', 'models', 'prompts']], ['เนื้อหา', ['roadmap', 'artifacts', 'sites', 'posts', 'links', 'tiktok']], ['ส่วนขยาย', ['skills', 'connectors', 'plugins', 'mcp']], ['ระบบ', ['search', 'system', 'settings']]]; // ทุกแท็บใน TABS ต้องอยู่ในกลุ่มใดกลุ่มหนึ่ง
// สีชุดข้อมูล (ตรวจแล้วว่าแยกได้แม้ตาบอดสี บนพื้นเข้ม): น้ำเงิน, ส้ม, เขียวน้ำทะเล
const SERIES = ['#3987e5', '#d95926', '#199e70'];
const compact = n => { n = Number(n) || 0; const a = Math.abs(n); return a >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : a >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : a >= 1e3 ? (n / 1e3).toFixed(a >= 1e4 ? 0 : 1) + 'k' : String(Math.round(n * 100) / 100); };
const fullWhen = t => t ? new Date(t).toLocaleString(LOC, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }) : '-';
const dayLabel = t => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
const ago = t => { if (!t) return 'ไม่เคยใช้'; const m = (Date.now() - t) / 6e4; return m < 60 ? Math.max(1, Math.round(m)) + ' นาทีที่แล้ว' : m < 1440 ? Math.round(m / 60) + ' ชม.ที่แล้ว' : Math.round(m / 1440) + ' วันที่แล้ว'; };

// รหัสผ่านชั้นที่สอง: ยังไม่ตั้ง = ให้ตั้งครั้งแรก · ตั้งแล้ว = ต้องใส่ก่อนเข้าหลังบ้านในแต่ละ session
async function adminGateView(tab, set) {
  page(nav() + `<div class="auth wrap"><h1>${set ? 'ยืนยันรหัสผ่านแอดมิน' : 'ตั้งรหัสผ่านแอดมิน'}</h1>
    <form class="card" id="gf"><p class="muted">${set ? 'ใส่รหัสผ่านหลังบ้านเพื่อเข้าต่อ (ขอใหม่ทุก 12 ชั่วโมง หรือเมื่อเข้าจากเครื่อง/เบราว์เซอร์ใหม่)' : 'ครั้งแรก: ตั้งรหัสผ่านแยกสำหรับหลังบ้าน อย่างน้อย 8 ตัวอักษร (ไม่ซ้ำกับรหัสเข้าสู่ระบบ)'}</p>
    <label>${set ? 'รหัสผ่านแอดมิน' : 'รหัสผ่านใหม่'}</label><input type="password" name="password" autocomplete="${set ? 'current-password' : 'new-password'}" required minlength="${set ? 1 : 8}">
    <div class="err" id="ge"></div><button class="btn blue" style="width:100%">${set ? 'เข้าหลังบ้าน' : 'ตั้งรหัสผ่านและเข้า'}</button></form></div>`);
  $('#gf').onsubmit = async ev => {
    ev.preventDefault();
    try { await api('/admin-gate', { method: 'POST', body: { password: new FormData(ev.target).get('password') } }); adminView(tab); } catch (x) { $('#ge').textContent = x.message; }
  };
}
// เปลี่ยนรหัสผ่านหลังบ้าน (เครื่องอื่นที่ปลดล็อกไว้ต้องใส่รหัสใหม่)
function gatePwCard(box) {
  box.insertAdjacentHTML('beforeend', `<div class="card"><b>รหัสผ่านหลังบ้าน</b><form id="gpw" class="sheet-form" style="margin-top:10px">
    <input type="password" name="password" placeholder="รหัสผ่านปัจจุบัน" autocomplete="current-password" required>
    <input type="password" name="new" placeholder="รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)" autocomplete="new-password" minlength="8" required>
    <div class="row"><button class="btn blue sm">เปลี่ยนรหัสผ่าน</button><span class="muted" id="gpwm"></span></div></form></div>`);
  $('#gpw').onsubmit = async e => {
    e.preventDefault(); const fd = Object.fromEntries(new FormData(e.target));
    try { await api('/admin-gate', { method: 'POST', body: fd }); e.target.reset(); $('#gpwm').textContent = '✓ เปลี่ยนแล้ว เครื่องอื่นต้องใส่รหัสใหม่'; } catch (x) { $('#gpwm').textContent = x.message; }
  };
}
async function adminView(tab = 'stats') {
  if (!['admin', 'support', 'viewer'].includes(me?.role)) return go('/');
  const MYTABS = me.role === 'admin' ? TABS : TABS.filter(([k]) => me.role === 'support' ? ['stats', 'quality', 'payments', 'users', 'fraud', 'abuse', 'churn', 'tickets'].includes(k) : !['system', 'prompts'].includes(k)); // สิทธิ์ย่อย: ซ่อนแท็บที่ใช้ไม่ได้
  if (!MYTABS.some(t => t[0] === tab)) tab = MYTABS[0][0];
  const g = await api('/admin-gate').catch(() => null);
  if (g && !g.ok) return adminGateView(tab, g.set);
  const [pending, open] = await Promise.all([api('/admin/payments').then(p => p.filter(x => x.status === 'pending').length).catch(() => 0), api('/admin/tickets').then(t => t.filter(x => x.status === 'open').length).catch(() => 0)]);
  const link = ([k, i, l]) => `<a class="${k === tab ? 'on' : ''}"${k === tab ? ' aria-current="page"' : ''} href="/admin?tab=${k}"><span class="ai">${ic(i)}</span>${l}${k === 'payments' && pending ? `<b class="cnt">${pending}</b>` : ''}${k === 'tickets' && open ? `<b class="cnt">${open}</b>` : ''}</a>`;
  page(nav() + `<div class="adm"><aside class="adm-nav" aria-label="เมนูหลังบ้าน">${TAB_GROUPS.map(([g, ks]) => { const ts = ks.map(k => MYTABS.find(t => t[0] === k)).filter(Boolean); return ts.length ? `<div class="k4-adm-cap">${g}</div>${ts.map(link).join('')}` : ''; }).join('')}</aside>
    <main class="adm-main"><h1 class="adm-h">${TABS.find(t => t[0] === tab)?.[2] || ''}</h1><div id="ad"></div></main></div>`);
  const on = $('.adm-nav a.on'), an = on?.parentElement; if (on) { const r = on.getBoundingClientRect(), n = an.getBoundingClientRect(); an.scrollLeft += r.left - n.left - (n.width - r.width) / 2; an.scrollTop += r.top - n.top - (n.height - r.height) / 2; } // แถบแท็บมือถือ/เมนูยาว: ให้เห็นแท็บที่เปิดอยู่ (ไม่เลื่อนทั้งหน้า)
  const box = $('#ad'), reload = () => adminView(tab);
  try { await ADMIN[tab]?.(box, reload); if (tab === 'settings') gatePwCard(box); if (tab === 'models') lossBanner(box); } catch (x) { if (x.data?.gate) return adminGateView(tab, x.data.set); box.innerHTML = `<p class="err">${esc(x.message)}</p>`; }
}

// ---------- กราฟ (SVG ล้วน ไม่ใช้ไลบรารี) ----------
const tip = (() => { let t; return { show(html, x, y) { t ||= Object.assign(document.body.appendChild(document.createElement('div')), { className: 'ctip' }); t.innerHTML = html; t.hidden = false; const w = t.offsetWidth; t.style.left = Math.min(innerWidth - w - 8, Math.max(8, x - w / 2)) + 'px'; t.style.top = (y - t.offsetHeight - 12) + 'px'; }, hide() { if (t) t.hidden = true; } }; })();
function ticks(max) { // เส้นแกนที่อ่านง่าย 3-5 เส้น
  if (max <= 0) return [0, 1];
  const step = Math.pow(10, Math.floor(Math.log10(max))), n = max / step, s = n <= 2 ? step / 2 : n <= 5 ? step : step * 2;
  const out = []; for (let v = 0; v <= max + s * 0.001; v += s) out.push(v); if (out.at(-1) < max) out.push(out.at(-1) + s); return out;
}
// series: [{name, color, values[]}], labels: วันที่, fmt: รูปแบบตัวเลข
function lineChart(el, { labels, series, fmt = compact, unit = '' }) {
  const W = el.clientWidth || 600, H = 220, L = 44, R = 12, T = 12, B = 26, iw = W - L - R, ih = H - T - B, n = labels.length;
  const yt = ticks(Math.max(...series.flatMap(s => s.values), 0)), ymax = yt.at(-1);
  const x = i => L + (n === 1 ? iw / 2 : i * iw / (n - 1)), y = v => T + ih - v / ymax * ih;
  const every = Math.ceil(n / (W < 480 ? 4 : 7));
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(series.map(s => s.name).join(', '))}">
    ${yt.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`).join('')}
    ${labels.map((l, i) => i === n - 1 ? `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="end">${l}</text>` : i % every === 0 && i < n - every / 2 ? `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="${i ? 'middle' : 'start'}">${l}</text>` : '').join('')}
    ${series.map(s => `<path d="${s.values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}
    <line class="xh" y1="${T}" y2="${T + ih}" hidden/>${series.map((s, k) => `<circle class="dot" data-k="${k}" r="4" fill="${s.color}" stroke="var(--carbon)" stroke-width="2" hidden/>`).join('')}
    <rect x="${L}" y="${T}" width="${iw}" height="${ih}" fill="transparent" class="hit"/></svg>`;
  const svg = el.querySelector('svg'), xh = svg.querySelector('.xh'), dots = svg.querySelectorAll('.dot');
  const move = e => {
    const b = svg.getBoundingClientRect(), px = (e.touches?.[0] || e).clientX - b.left, i = Math.max(0, Math.min(n - 1, Math.round((px - L) / iw * (n - 1))));
    xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.hidden = false;
    dots.forEach((d, k) => { d.setAttribute('cx', x(i)); d.setAttribute('cy', y(series[k].values[i])); d.hidden = false; });
    tip.show(`<b>${labels[i]}</b>${series.map(s => `<div><i style="background:${s.color}"></i>${esc(s.name)} <b>${fmt(s.values[i])}${unit}</b></div>`).join('')}`, b.left + x(i), b.top + window.scrollY - window.scrollY + Math.min(...series.map(s => y(s.values[i]))) + 0);
  };
  const out = () => { xh.hidden = true; dots.forEach(d => d.hidden = true); tip.hide(); };
  const hit = svg.querySelector('.hit');
  hit.onpointermove = move; hit.onpointerdown = move; hit.onpointerleave = out;
}
function barChart(el, { labels, values, color = SERIES[0], fmt = compact, unit = '', name = '' }) {
  const W = el.clientWidth || 600, H = 200, L = 44, R = 12, T = 12, B = 26, iw = W - L - R, ih = H - T - B, n = labels.length;
  const yt = ticks(Math.max(...values, 0)), ymax = yt.at(-1), slot = iw / n, bw = Math.max(2, slot - 2), y = v => T + ih - v / ymax * ih;
  const every = Math.ceil(n / (W < 480 ? 4 : 7));
  const bar = (v, i) => { const x0 = L + i * slot + (slot - bw) / 2, h = Math.max(0, ih - (y(v) - T)), r = Math.min(4, bw / 2, h); return h ? `<path d="M${x0} ${T + ih}V${T + ih - h + r}q0 -${r} ${r} -${r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${T + ih}Z" fill="${color}" data-i="${i}"/>` : ''; };
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(name)}">
    ${yt.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`).join('')}
    ${labels.map((l, i) => i === n - 1 ? `<text x="${W - R}" y="${H - 6}" class="ax" text-anchor="end">${l}</text>` : i % every === 0 && i < n - every / 2 ? `<text x="${L + i * slot + slot / 2}" y="${H - 6}" class="ax" text-anchor="${i ? 'middle' : 'start'}">${l}</text>` : '').join('')}
    ${values.map(bar).join('')}${labels.map((_, i) => `<rect x="${L + i * slot}" y="${T}" width="${slot}" height="${ih}" fill="transparent" data-h="${i}"/>`).join('')}</svg>`;
  const svg = el.querySelector('svg');
  svg.querySelectorAll('[data-h]').forEach(r => {
    const i = +r.dataset.h, show = () => { const b = svg.getBoundingClientRect(); svg.querySelectorAll('path[data-i]').forEach(p => p.style.opacity = +p.dataset.i === i ? 1 : .45); tip.show(`<b>${labels[i]}</b><div><i style="background:${color}"></i>${esc(name)} <b>${fmt(values[i])}${unit}</b></div>`, b.left + L + i * slot + slot / 2, b.top + y(values[i])); };
    r.onpointerenter = show; r.onpointerdown = show;
    r.onpointerleave = () => { svg.querySelectorAll('path[data-i]').forEach(p => p.style.opacity = 1); tip.hide(); };
  });
}
// ตารางแทนกราฟ สำหรับคนที่อ่านกราฟลำบาก
const dataTable = (head, rows) => `<details class="tview"><summary>ดูเป็นตาราง</summary><div class="tw"><table class="tbl"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
const delta = (a, b, invert) => {
  if (!b) return '<span class="muted">ไม่มีข้อมูลช่วงก่อน</span>';
  const p = Math.round((a - b) / Math.abs(b) * 100), up = p >= 0, good = invert ? !up : up;
  return `<span class="${p === 0 ? 'muted' : good ? 'ok' : 'bad'}">${up ? '▲' : '▼'} ${Math.abs(p)}%</span> <span class="muted">เทียบช่วงก่อน</span>`;
};

const ADMIN = {
  async stats(box) {
    const days = +(localStorage.getItem('adm-days') || 30);
    const s = await api('/admin/stats?days=' + days);
    const c = s.cur, p = s.prev, profit = c.earned - c.cost, margin = c.earned ? Math.round(profit / c.earned * 100) : null; // กำไรไม่นับเงินเติมที่ลูกค้ายังไม่ได้ใช้
    const labels = s.daily.map(d => dayLabel(d.day));
    box.innerHTML = `<div class="seg" role="group" aria-label="ช่วงเวลา">${[7, 30, 90].map(d => `<button data-days="${d}" class="${d === days ? 'on' : ''}">${d} วัน</button>`).join('')}</div>
      ${s.pending ? `<a class="alert-row" href="/admin?tab=payments">● มีสลิปรออนุมัติ ${s.pending} รายการ <span>ตรวจเลย ›</span></a>` : ''}
      <div class="kpis">
        <div class="kpi"><div class="muted">รายได้</div><div class="stat">฿${baht(c.rev)}</div><div class="kd">${delta(c.rev, p.rev)}</div><div class="kd muted">เงินโอนเข้า: แพลน + เติมเครดิต</div></div>
        <div class="kpi"><div class="muted">ต้นทุน API</div><div class="stat">฿${baht(c.cost)}</div><div class="kd">${delta(c.cost, p.cost, true)}</div></div>
        <div class="kpi"><div class="muted">กำไรขั้นต้น</div><div class="stat">฿${baht(profit)}</div><div class="kd">${margin == null ? '<span class="muted">ยังไม่มีรายได้</span>' : `<span class="muted">มาร์จิ้น</span> <b>${margin}%</b>`}</div><div class="kd muted">คิดจากแพลน + เครดิตที่ใช้จริง − ต้นทุน</div></div>
        <div class="kpi"><div class="muted">ผู้ใช้ที่ส่งข้อความ (${days} วัน)</div><div class="stat">${num(c.au)}</div><div class="kd">${delta(c.au, p.au)}</div></div>
        <div class="kpi"><div class="muted">ข้อความ</div><div class="stat">${compact(c.msgs)}</div><div class="kd">${delta(c.msgs, p.msgs)}</div></div>
        <div class="kpi"><div class="muted">Token ทั้งหมด</div><div class="stat">${compact(c.tok)}</div><div class="kd">${delta(c.tok, p.tok)}</div></div>
        <div class="kpi"><div class="muted">สมาชิก / จ่ายเงิน</div><div class="stat">${num(s.users.total)} / ${num(s.users.paid)}</div><div class="kd"><span class="muted">จ่ายเงิน ${s.users.total ? Math.round(s.users.paid / s.users.total * 100) : 0}%</span></div></div>
        ${s.renew ? `<div class="kpi"><div class="muted">อัตราต่ออายุ (${days} วัน)</div><div class="stat">${s.renew.monthly.rate == null ? '-' : s.renew.monthly.rate + '%'}</div><div class="kd muted">แพลนรายเดือนที่หมด ${num(s.renew.monthly.due)} รอบ ต่อ ${num(s.renew.monthly.renewed)} · Go ซื้อแพลนต่อ ${num(s.renew.trial.renewed)}/${num(s.renew.trial.due)}${s.renew.trial.rate == null ? '' : ` (${s.renew.trial.rate}%)`}</div><div class="kd muted">จะหมดใน 7 วัน ${num(s.renew.soon7)} คน${s.renew.soon7_auto ? ` (ต่อเองจากเครดิต ${num(s.renew.soon7_auto)})` : ''} · หมดแล้วยังไม่ต่อ ${num(s.renew.lapsed14)} คน · โค้ดต่ออายุใช้ ${num(s.renew.codes_used)}/${num(s.renew.codes)}</div>${s.renew.mail_fail ? `<div class="kd bad">อีเมลเตือนส่งไม่ออก: ${esc(s.renew.mail_fail.why)}</div>` : ''}</div>` : ''}
      </div>
      <section class="panel"><div class="ph"><h2>การใช้ Token รายวัน</h2><div class="legend">${[['Input', SERIES[0]], ['Output', SERIES[1]], ['Cache', SERIES[2]]].map(([l, cl]) => `<span><i style="background:${cl}"></i>${l}</span>`).join('')}</div></div>
        <div class="chart" id="c-tok"></div>${dataTable(['วันที่', 'Input', 'Output', 'Cache'], s.daily.map((d, i) => [labels[i], num(d.tin), num(d.tout), num(d.tc)]))}</section>
      <div class="two">
        <section class="panel"><div class="ph"><h2>ต้นทุน API รายวัน</h2><span class="muted">บาท</span></div><div class="chart" id="c-cost"></div>${dataTable(['วันที่', 'ต้นทุน (บาท)'], s.daily.map((d, i) => [labels[i], baht(d.cost)]))}</section>
        <section class="panel"><div class="ph"><h2>รายได้รายวัน</h2><span class="muted">บาท</span></div><div class="chart" id="c-rev"></div>${dataTable(['วันที่', 'รายได้ (บาท)'], s.daily.map((d, i) => [labels[i], baht(d.rev)]))}</section>
        <section class="panel"><div class="ph"><h2>ข้อความรายวัน</h2></div><div class="chart" id="c-msg"></div>${dataTable(['วันที่', 'ข้อความ', 'ผู้ใช้'], s.daily.map((d, i) => [labels[i], num(d.msgs), num(d.au)]))}</section>
        <section class="panel"><div class="ph"><h2>สมัครใหม่รายวัน</h2></div><div class="chart" id="c-reg"></div>${dataTable(['วันที่', 'สมัครใหม่'], s.daily.map((d, i) => [labels[i], num(d.reg)]))}</section>
      </div>
      <section class="panel"><div class="ph"><h2>แยกตามโมเดล</h2><span class="muted">${days} วัน</span></div>
        ${s.models.length ? `<div class="hbars">${s.models.map(m => { const max = Math.max(...s.models.map(x => x.cost)) || 1; return `<div class="hb click" data-mu="${m.id}" role="button" tabindex="0" title="ดูรายละเอียด"><div class="hb-l"><b>${esc(m.name)}</b><span class="muted">${num(m.msgs)} ข้อความ · ${compact(m.tin + m.tout + m.tc)} token</span></div>
          <div class="hb-t"><div style="width:${Math.max(1, m.cost / max * 100)}%"></div></div><div class="hb-v">฿${baht(m.cost)}</div></div>`; }).join('')}</div>` : '<p class="muted">ยังไม่มีการใช้งาน</p>'}</section>
      ${s.by_src?.length ? `<section class="panel"><div class="ph"><h2>แยกตามที่มา</h2><span class="muted">${days} วัน · เก็บตั้งแต่ 18 พ.ย. 2569</span></div><div class="tw"><table class="tbl"><tr><th>ที่มา</th><th>ครั้ง</th><th>ต้นทุน</th><th>หักเครดิต</th></tr>${s.by_src.map(x => `<tr><td>${{ chat: 'แชต', api: 'API', agent: 'Agent', task: 'งานตั้งเวลา', complete: 'เติมโค้ด', image: 'สร้างรูป', system: 'ระบบ', batch: 'Batch API', line: 'LINE', '-': 'ไม่ระบุ (ก่อนเริ่มเก็บ)' }[x.src] || esc(x.src)}</td><td>${num(x.n)}</td><td>฿${baht(x.cost)}</td><td>฿${baht(x.charge)}</td></tr>`).join('')}</table></div></section>` : ''}
      <section class="panel"><div class="ph"><h2>ผู้ใช้ที่ใช้มากที่สุด</h2><span class="muted">${days} วัน</span></div>
        ${s.top.length ? `<div class="tw"><table class="tbl"><tr><th>ผู้ใช้</th><th>แพลน</th><th>ข้อความ</th><th>Token</th><th>ต้นทุน</th></tr>${s.top.map(u => `<tr class="click" data-user="${u.id}"><td>${esc(u.email)}</td><td>${esc(u.plan || 'Free')}</td><td>${num(u.msgs)}</td><td>${compact(u.tok)}</td><td>฿${baht(u.cost)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีการใช้งาน</p>'}</section>`;
    box.querySelectorAll('[data-days]').forEach(b => b.onclick = () => { localStorage.setItem('adm-days', b.dataset.days); ADMIN.stats(box); });
    box.querySelectorAll('[data-user]').forEach(r => r.onclick = () => userDrawer(+r.dataset.user));
    box.querySelectorAll('[data-mu]').forEach(r => r.onclick = () => modelUsageSheet(+r.dataset.mu, days));
    const draw = () => {
      if (!$('#c-tok')) return ADMIN._resize?.disconnect(); // ออกจากหน้าแล้ว
      lineChart($('#c-tok'), { labels, series: [{ name: 'Input', color: SERIES[0], values: s.daily.map(d => d.tin) }, { name: 'Output', color: SERIES[1], values: s.daily.map(d => d.tout) }, { name: 'Cache', color: SERIES[2], values: s.daily.map(d => d.tc) }], unit: ' token' });
      barChart($('#c-cost'), { labels, values: s.daily.map(d => d.cost), name: 'ต้นทุน', fmt: v => v >= 1 ? compact(v) : String(+v.toPrecision(2)), unit: ' บาท' });
      barChart($('#c-rev'), { labels, values: s.daily.map(d => d.rev), name: 'รายได้', fmt: v => compact(v), unit: ' บาท' });
      barChart($('#c-msg'), { labels, values: s.daily.map(d => d.msgs), name: 'ข้อความ', unit: ' ข้อความ' });
      barChart($('#c-reg'), { labels, values: s.daily.map(d => d.reg), name: 'สมัครใหม่', unit: ' คน' });
    };
    draw(); ADMIN._resize?.disconnect(); ADMIN._resize = new ResizeObserver(() => { clearTimeout(ADMIN._rt); ADMIN._rt = setTimeout(draw, 150); }); ADMIN._resize.observe(box);
  },

  async payments(box, reload) {
    const ps = await api('/admin/payments');
    let filter = 'pending';
    const draw = () => {
      const list = ps.filter(p => filter === 'all' || p.status === filter);
      box.innerHTML = `<div class="seg">${[['pending', 'รออนุมัติ'], ['approved', 'อนุมัติแล้ว'], ['rejected', 'ปฏิเสธ'], ['refunded', 'คืนเงิน'], ['all', 'ทั้งหมด']].map(([k, l]) => `<button data-f="${k}" class="${k === filter ? 'on' : ''}">${l} ${k === 'all' ? ps.length : ps.filter(p => p.status === k).length}</button>`).join('')}</div>
        ${list.map(p => `<div class="card pay-card"><div class="row"><b>#${p.id}</b><span>${esc(p.email)}</span><span style="flex:1"></span>${p.review ? '<span class="pill warn">ลูกค้าขอให้ตรวจ</span>' : ''}${p.likely_ok ? '<span class="pill ok" title="ผลตรวจบอกสลิปจริง ยอดตรง ผู้รับเป็นบัญชีร้าน">น่าจะปฏิเสธผิด</span>' : ''}${STATUS[p.status] || esc(p.status)}</div>
          <div class="pay-grid"><div><div class="muted">แพลน</div>${esc(p.plan_name)}</div><div><div class="muted">ต้องจ่าย</div>฿${baht(p.amount)}</div><div><div class="muted">ส่งเมื่อ</div>${when(p.created_at)}</div>
          <div><div class="muted">ตรวจสลิป</div>${slipResult(p)}</div></div>
          ${p.slip_check ? `<details class="tview"><summary>ผลดิบจาก API</summary><pre style="white-space:pre-wrap;font-size:12px">${esc(p.slip_check)}</pre></details>` : ''}
          <div class="row" style="margin-top:12px"><button class="btn out sm" data-slip="${p.id}">View slip</button>
          ${p.status === 'pending' ? `<button class="btn blue sm" data-act="approve" data-id="${p.id}" ${p.kind === 'topup' ? `data-topup="${p.slip_amount ?? p.amount}"` : ''}>Approve</button><button class="btn red sm" data-act="reject" data-id="${p.id}">Reject</button>` : ''}${p.status === 'rejected' ? `<button class="btn blue sm" data-act="approve" data-id="${p.id}" ${p.kind === 'topup' ? `data-topup="${p.slip_amount ?? p.amount}"` : ''}>อนุมัติย้อนหลัง</button>` : ''}${p.status === 'approved' && !['wallet', 'coupon'].includes(p.slip_key) ? `<button class="btn out sm" data-refund="${p.id}" data-kind="${p.kind}">คืนเงิน</button>` : ''}</div>
          <div data-img="${p.id}"></div></div>`).join('') || '<div class="empty-s">ไม่มีรายการ</div>'}`;
      box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; draw(); });
      box.querySelectorAll('[data-slip]').forEach(b => b.onclick = () => { const c = box.querySelector(`[data-img="${b.dataset.slip}"]`); c.innerHTML = c.innerHTML ? '' : `<img class="slipimg" style="margin-top:12px" src="/api/admin/slip/${b.dataset.slip}" alt="สลิป">`; });
      box.querySelectorAll('[data-refund]').forEach(b => b.onclick = async () => {
        const topup = b.dataset.kind === 'topup', ok = await confirmSheet(topup ? 'คืนเงินรายการเติมเครดิตนี้? ระบบหักยอดออกจากเครดิตลูกค้า (ติดลบได้ถ้าใช้ไปแล้ว) แล้วคุณโอนคืนเอง' : 'คืนเงินแพลนนี้? แพลนจะหมดอายุทันที', { title: 'คืนเงิน', ok: topup ? 'คืนเงิน' : 'คืนเป็นเงินโอน', danger: true });
        if (!ok) return; const wallet = !topup && await confirmSheet('คืนเป็นเครดิตแทนการโอนเงินไหม?', { title: 'วิธีคืนเงิน', ok: 'คืนเป็นเครดิต', cancel: 'ฉันโอนคืนเอง' });
        b.disabled = true; try { await api(`/admin/payments/${b.dataset.refund}/refund`, { method: 'POST', body: { wallet } }); toast('คืนเงินแล้ว', 'ok'); reload(); } catch (x) { toast(x.message, 'bad'); b.disabled = false; }
      });
      box.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
        let body; // เติม Wallet: เติมตามยอดในสลิปจริง (แก้ได้) ไม่ใช่ยอดที่ลูกค้ากรอก
        if (b.dataset.act === 'approve' && b.dataset.topup) { const v = await promptSheet('ยอดที่เห็นในสลิปจริง (บาท) · เติมเครดิตตามยอดนี้', b.dataset.topup, { title: 'อนุมัติเติมเงิน', ok: 'อนุมัติ', type: 'number' }); if (v == null || !(+v > 0)) return; body = { amount: +v }; }
        else if (!await confirmSheet(b.dataset.act === 'approve' ? 'อนุมัติและเปิดแพลนให้ผู้ใช้?' : 'ปฏิเสธคำขอนี้?', { title: 'ยืนยันรายการ', ok: 'Confirm', danger: b.dataset.act !== 'approve' })) return;
        b.disabled = true;
        try { await api(`/admin/payments/${b.dataset.id}/${b.dataset.act}`, { method: 'POST', body }); reload(); } catch (x) { toast(x.message, 'bad'); b.disabled = false; }
      });
    };
    draw();
  },

  async users(box) {
    const [plans, models] = await Promise.all([api('/admin/plans'), api('/admin/models')]);
    const vendors = [...new Set(models.map(m => String(m.name).trim().split(/\s+/)[0]))];
    box.innerHTML = `<details class="ed gift"><summary><b>${ic('refresh')} แจกรีเซ็ตลิมิต</b><span class="muted">รีเซ็ตให้ทันที หรือแจกปุ่มให้ผู้ใช้กดเอง เลือกได้ทั้งลิมิตเดือนหรือเฉพาะรอบ 4 ชม.</span></summary>
      <form id="rlf" class="ed-f"><label>รูปแบบ</label><select name="mode"><option value="grant">แจกปุ่มรีเซ็ต (ผู้ใช้กดใช้เอง)</option><option value="now">รีเซ็ตให้ทันที</option></select>
        <label>รีเซ็ตส่วนไหน</label><select name="round"><option value="">ลิมิตทั้งเดือน</option><option value="h4">เฉพาะรอบ 4 ชม.</option></select>
        <p class="muted rh" style="font-size:12.5px;margin:6px 0 0" hidden>เริ่มรอบ 4 ชม. ใหม่ให้ลูกค้า ลิมิตเดือนและรอบสัปดาห์ไม่เปลี่ยน มีผลเฉพาะคนที่มีรอบนี้อยู่</p>
        <label class="rm">คืนลิมิตกี่ % ของลิมิตรอบนี้ (1-100 · 100 = ล้างทั้งหมด · แจกปุ่มแบบไม่ถึง 100% ได้เฉพาะขอบเขตทั้งหมด)</label><input class="rm" name="pct" type="number" min="1" max="100" step="1" value="100">
        <label class="gs">จำนวนสิทธิ์ต่อคน</label><input name="n" type="number" min="1" max="50" value="1" placeholder="จำนวนสิทธิ์ต่อคน" class="gs">
        <label class="gs">หมดอายุใน (วัน) เว้นว่าง = ไม่หมดอายุ</label><input name="days" type="number" min="1" max="3650" placeholder="เช่น 7" class="gs">
        <label class="gs rm">ขอบเขตที่ผู้ใช้จะรีเซ็ตได้ (เลือกตอนแจก ผู้ใช้เปลี่ยนเองไม่ได้)</label><select name="scope" class="gs rm"><option value="all">ทั้งหมด (ทุกโมเดล)</option>${vendors.map(v => `<option value="v:${esc(v)}">ค่าย ${esc(v)} (ทุกโมเดลของค่ายนี้)</option>`).join('')}${models.map(m => `<option value="m:${m.id}">โมเดล ${esc(m.name)}</option>`).join('')}</select>
        <label>แจกให้</label><select name="who"><option value="all">ผู้ใช้ทุกคน</option>${plans.map(p => `<option value="plan:${p.id}">ทุกคนในแพลน ${esc(p.name)}</option>`).join('')}<option value="email">ผู้ใช้คนเดียว (ใส่อีเมล)</option></select>
        <input name="email" type="email" placeholder="อีเมลผู้ใช้" hidden>
        <div class="row" style="margin-top:12px"><button class="btn blue sm">Confirm</button><span class="ok sv"></span></div></form></details>
      <details class="ed" id="rlh"><summary><b>${ic('activity')} ประวัติรีเซ็ตลิมิต</b><span class="muted">แจกให้ใคร ใครกดใช้ เมื่อไหร่ (ล่าสุด 100 รายการ)</span></summary><div id="rlhb" class="tw"></div></details>
      <div class="toolbar"><input id="q" placeholder="ค้นหาอีเมล" aria-label="ค้นหาอีเมล"></div><div id="ul"></div>`;
    $('#rlh').ontoggle = async () => { if (!$('#rlh').open) return; try { $('#rlhb').innerHTML = resetLogTable(await api('/admin/reset-log')); } catch (x) { $('#rlhb').textContent = x.message; } };
    const rf = $('#rlf');
    rf.who.onchange = () => { rf.email.hidden = rf.who.value !== 'email'; rf.email.required = !rf.email.hidden; };
    rf.round.onchange = rf.mode.onchange = () => { const g = rf.mode.value === 'grant', h4 = rf.round.value === 'h4'; rf.querySelectorAll('.gs,.rm').forEach(e => { e.hidden = (!g && e.classList.contains('gs')) || (h4 && e.classList.contains('rm')); }); rf.querySelector('.rh').hidden = !h4; }; rf.mode.onchange();
    rf.onsubmit = async e => {
      e.preventDefault(); const t = rf.who.value, label = rf.who.selectedOptions[0].textContent;
      const grant = rf.mode.value === 'grant', h4 = rf.round.value === 'h4', n = +rf.n.value || 1, pct = Math.min(100, Math.max(1, Math.round(+rf.pct.value || 100))), who = t === 'email' ? rf.email.value : label, sv = rf.scope.value, scope = sv.startsWith('v:') ? { vendor: sv.slice(2) } : sv.startsWith('m:') ? { model_id: +sv.slice(2) } : null, sl = rf.scope.selectedOptions[0].textContent;
      const life = +rf.days.value ? 'หมดอายุใน ' + +rf.days.value + ' วัน' : 'ไม่หมดอายุ';
      if (!await confirmSheet(h4 ? (grant ? `แจกปุ่มรีเซ็ตเฉพาะรอบ 4 ชม. ${n} ครั้ง (${life}) ให้ ${who}?` : `รีเซ็ตเฉพาะรอบ 4 ชม. ให้ ${who}? ลิมิตเดือนและรอบสัปดาห์ไม่เปลี่ยน`) : grant ? `แจกปุ่มรีเซ็ต${pct < 100 ? ' คืน ' + pct + '%' : ''} ${n} ครั้ง (${sl}${' · ' + life}) ให้ ${who}?` : `คืนลิมิต ${pct}% ให้ ${who}?`, { title: grant ? 'แจกปุ่มรีเซ็ต' : 'รีเซ็ตลิมิต', ok: grant ? 'แจก' : 'รีเซ็ต' })) return;
      try { const r = await api(grant ? '/admin/reset-credits' : '/admin/reset-limits', { method: 'POST', body: { target: t.split(':')[0], plan_id: +t.split(':')[1] || null, email: rf.email.value, n, scope, days: +rf.days.value || 0, pct, round: rf.round.value } }); rf.querySelector('.sv').textContent = (grant ? `✓ แจกแล้ว ${num(r.count)} คน` : `✓ รีเซ็ตแล้ว ${num(r.count)} คน`) + h4Still(r); }
      catch (x) { toast(x.message, 'bad'); }
    };
    const load = async () => {
      const us = await api('/admin/users?q=' + encodeURIComponent($('#q').value));
      $('#ul').innerHTML = us.map(u => `<button class="urow" data-user="${u.id}"><span class="av">${esc(u.email[0].toUpperCase())}</span>
        <span class="ue"><b>${esc(u.email)}</b><span class="muted">${{ admin: 'แอดมิน · ', support: 'ดูแลลูกค้า · ', viewer: 'ดูอย่างเดียว · ' }[u.role] || ''}${u.plan_id && u.plan_expires > Date.now() ? esc(u.plan_name) + ' ถึง ' + dayLabel(u.plan_expires) : 'Free'} · ใช้ล่าสุด ${ago(u.last_active)}</span></span>
        <span class="ut">${compact(u.tok30)}<small class="muted">token/30 วัน</small></span>${u.banned ? '<span class="pill bad">แบน</span>' : ''}<span class="chev">›</span></button>`).join('') || '<div class="empty-s">ไม่พบผู้ใช้</div>';
      $('#ul').querySelectorAll('[data-user]').forEach(b => b.onclick = () => userDrawer(+b.dataset.user, load));
    };
    let tm; $('#q').oninput = () => { clearTimeout(tm); tm = setTimeout(load, 250); }; load();
  },

  async plans(box, reload) { return editors('plans', box, reload, 'solo'); },
  async teamplans(box, reload) { return editors('plans', box, reload, 'team'); }, // แพลนที่ seats > 1: ผู้ซื้อเป็นหัวหน้าทีม เชิญสมาชิกเอง

  // ต้นทุนสด: เงินที่จ่ายผู้ให้บริการต่อ key (เทียบหน้าผู้ให้บริการ) · ทุกคำขอล่าสุด · ใครใช้หนัก/ขาดทุน · ตั้งแจ้งเตือน · รีเฟรชเองทุก 30 วิ
  async live(box) {
    const d = await api('/admin/live'), t = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n || 0);
    const sum = k => d.keys.reduce((a, x) => a + (x[k] || 0), 0), flagged = d.feed.filter(x => x.flag).length;
    const FLAG = { gone: ['ลูกค้าตัดกลางทาง', 'warn'], est: ['token ประมาณ', 'muted'], part: ['ผู้ให้บริการพังกลางคำตอบ', 'bad'] };
    const flagH = f => f ? f.split('+').map(x => `<span class="pill ${FLAG[x]?.[1] || ''}" title="${esc(FLAG[x]?.[0] || x)}">${esc(FLAG[x]?.[0] || x)}</span>`).join(' ') : '';
    const bars = arr => { const mx = Math.max(...arr, 0.0001); return `<svg class="spark" viewBox="0 0 96 24" width="96" height="24" aria-hidden="true">${arr.map((v, i) => `<rect x="${i * 4}" y="${24 - Math.max(v > 0 ? 1.5 : 0, v / mx * 24)}" width="3" height="${Math.max(v > 0 ? 1.5 : 0, v / mx * 24)}" rx="1"/>`).join('')}</svg>`; };
    const when2 = ms => new Date(ms + 7 * 3600e3).toISOString().slice(11, 19);
    box.innerHTML = `<p class="muted hint">ต้นทุน = เงินที่เราจ่ายผู้ให้บริการ (บาท) · รีเฟรชเองทุก 30 วินาที · <button type="button" class="btn out sm" id="lvr">รีเฟรชตอนนี้</button></p>
      <div class="kpis">
        <div class="kpi"><div class="muted">ต้นทุน 1 ชม.</div><div class="stat">฿${baht(sum('h1'))}</div></div>
        <div class="kpi"><div class="muted">ต้นทุน 24 ชม.</div><div class="stat">฿${baht(sum('d1'))}</div><div class="kd muted">เฉลี่ย 3 วัน ฿${baht(sum('d3') / 3)}/วัน</div></div>
        <div class="kpi"><div class="muted">คำขอผิดปกติ (150 ล่าสุด)</div><div class="stat ${flagged ? 'bad' : ''}">${flagged}</div><div class="kd muted">ตัดกลางทาง / ประมาณ / พัง</div></div>
        <div class="kpi"><div class="muted">API error 24 ชม.</div><div class="stat">${d.errs.length}</div></div>
      </div>
      <section class="card"><h3>เครดิตคงเหลือที่ผู้ให้บริการ</h3><p class="muted" style="margin:0 0 8px;font-size:12.5px">ผู้ให้บริการที่บอกยอดเองได้: ระบบอ่านยอดจริงทุก 5 นาที เตือนเมื่อเหลือใช้ได้ราว 24 ชม. และ 3 ชม. ไม่ต้องกรอก · รายอื่น: กรอกเครดิตที่เห็นในหน้าผู้ให้บริการ "ตอนนี้" ระบบหักต้นทุนให้เอง (ดูจากโดเมนของโมเดล) เตือนเมื่อพอใช้ไม่ถึง 3 วัน · เติมเงินแล้วกด อัปเดต</p>
        <div class="tw"><table class="tbl"><tr><th>บัญชี</th><th>ผู้ให้บริการ</th><th>คงเหลือ</th><th>ใช้/วัน</th><th>พอใช้</th><th>ควรเติมให้พอ 7 วัน</th><th>กรอกล่าสุด</th><th></th></tr>
        ${(d.accounts || []).map(a => `<tr><td><b>${esc(a.name)}</b></td><td><small>${a.host ? esc(a.host) : a.keys.map(esc).join('<br>')}<br><span class="muted">${a.models} โมเดล</span></small></td><td style="min-width:190px"><b class="${a.days != null && a.days < 3 ? 'bad' : ''}">${baht(a.left)}</b> เครดิต<br><small class="muted">≈ ฿${baht(a.left / a.rate)} · ${a.real_at ? `<span class="ok">ยอดจริง</span> ${new Date(a.real_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}` : 'ประมาณ'}${a.held ? `<br>ผู้ให้บริการกันไว้อีก ${baht(a.held)} ใช้ไม่ได้` : ''}</small></td><td>฿${baht(a.perDay)}</td><td class="${a.days != null && a.days < 3 ? 'bad' : ''}">${a.days != null ? '~' + Math.max(0, a.days).toFixed(1) + ' วัน' : '-'}</td><td>${a.topup > 0 ? `<b>฿${baht(a.topup)}</b>${a.rate !== 1 ? `<br><small class="muted">${baht(a.topup_credits)} เครดิต</small>` : ''}` : '<span class="muted">พอแล้ว</span>'}</td><td><small>${a.at ? `${baht(a.credits)} เครดิต<br>${when(a.at)}` : '<span class="muted">ไม่ต้องกรอก</span>'}</small></td><td><button type="button" class="btn out sm" data-fund="${esc(a.name)}">อัปเดต</button></td></tr>`).join('') || '<tr><td colspan="8" class="muted">ยังไม่ได้เพิ่มบัญชี</td></tr>'}</table></div>
        <button type="button" class="btn out sm" data-fund="" style="margin-top:8px">+ เพิ่มบัญชีผู้ให้บริการ</button>
        ${d.search ? `<p style="margin:12px 0 0">ค้นเว็บทางสำรอง (Tavily): เหลือ <b class="${d.search.told < 3 ? 'bad' : ''}">${num(d.search.left)}</b> จาก ${num(d.search.max)} เครดิต${d.search.by === 'key' ? 'ตามเพดานที่ตั้งไว้ที่คีย์' : 'ของเดือนนี้'} <small class="muted">อ่านเมื่อ ${when(d.search.at)} · ใช้เฉพาะตอนคลังของเราไม่มีหน้าที่ตรง · แพลนเริ่มนับใหม่วันที่ 1 · ดูคลังได้ที่ <a href="/admin?tab=search">ค้นเว็บ</a></small></p>` : ''}</section>
      <section class="card" id="mpbox"><h3>ยอดจริงจากผู้ให้บริการหลัก เทียบที่เราบันทึก</h3><div class="seg" role="group">${['1d', '7d', '30d'].map(p => `<button type="button" data-mp="${p}" class="${(ADMIN.mp?.period || '7d') === p ? 'on' : ''}">${{ '1d': 'วันนี้', '7d': '7 วัน', '30d': '30 วัน' }[p]}</button>`).join('')}</div><div id="mpout"><p class="muted">กำลังโหลด…</p></div></section>
      <section class="card"><h3>ต้นทุนต่อ key ผู้ให้บริการ</h3>
        <div class="tw"><table class="tbl"><tr><th>key</th><th>1 ชม.</th><th>24 ชม.</th><th>เฉลี่ย/วัน</th><th>7 วัน</th><th>24 ชม. ล่าสุด</th><th>บัญชี</th></tr>
        ${d.keys.map(k => `<tr><td><b>${esc(k.k)}</b>${k.flagged ? ` <span class="pill warn">${k.flagged} ผิดปกติ</span>` : ''}</td><td>฿${baht(k.h1)}</td><td>฿${baht(k.d1)}</td><td>฿${baht(k.d3 / 3)}</td><td>฿${baht(k.d7)}</td><td>${bars(k.series)}</td>
          <td>${k.acct ? esc(k.acct) : '<span class="muted">-</span>'}</td></tr>`).join('')}</table></div></section>
      <section class="card"><h3>ใช้หนักสุด 24 ชม.</h3><div class="tw"><table class="tbl"><tr><th>ผู้ใช้</th><th>แพลน</th><th>คำขอ</th><th>ต้นทุน 1 ชม.</th><th>ต้นทุน 24 ชม.</th><th>หักเครดิต</th><th>หักลิมิต</th><th>เครดิตเหลือ</th></tr>
        ${d.hot.map(u => `<tr class="click" data-user="${u.uid}"><td>${esc(u.email || '#' + u.uid)}${u.role === 'admin' ? ' <span class="pill">แอดมิน</span>' : ''}${u.flagged ? ` <span class="pill warn">${u.flagged} ผิดปกติ</span>` : ''}</td><td>${esc(u.plan || 'Free')}</td><td>${u.n}</td><td class="${u.h1 >= 5 ? 'bad' : ''}">฿${baht(u.h1)}</td><td>฿${baht(u.d1)}</td><td>฿${baht(u.charge)}</td><td>${baht(u.units)}</td><td>฿${baht(u.balance)}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">ยังไม่มีการใช้</td></tr>'}</table></div></section>
      <section class="card"><h3>ลูกค้าที่ทำให้ขาดทุน 30 วัน</h3><p class="muted" style="margin:0 0 8px;font-size:12.5px">ต้นทุนที่เราจ่าย เทียบเงินที่ลูกค้าจ่ายเข้ามา (ค่าแพลน + เติมเครดิต) ใน 30 วัน</p><div class="tw"><table class="tbl"><tr><th>ผู้ใช้</th><th>แพลน</th><th>จ่ายมา</th><th>ต้นทุน</th><th>กำไร</th></tr>
        ${d.losers.map(u => `<tr class="click" data-user="${u.uid}"><td>${esc(u.email)}</td><td>${esc(u.plan || 'Free')}</td><td>฿${baht(u.paid)}</td><td>฿${baht(u.cost)}</td><td class="${u.profit < 0 ? 'bad' : 'ok'}">฿${baht(u.profit)}</td></tr>`).join('')}</table></div></section>
      <section class="card"><h3>ทุกคำขอล่าสุด</h3><div class="seg" role="group"><button data-ff="" class="on">ทั้งหมด</button><button data-ff="flag">เฉพาะผิดปกติ</button><button data-ff="api">API</button><button data-ff="chat">แชต</button></div>
        <div class="tw"><table class="tbl" id="lvfeed"><tr><th>เวลา</th><th>ผู้ใช้</th><th>โมเดล · key</th><th>ที่มา</th><th>เข้า / ออก / แคช</th><th>ต้นทุน</th><th>หักเครดิต</th><th>หักลิมิต</th><th>หมายเหตุ</th></tr>
        ${d.feed.map(r => `<tr class="click" data-user="${r.uid}" data-src="${esc(r.src || '')}" data-flag="${r.flag ? 1 : ''}"><td>${when2(r.t)}</td><td>${esc((r.email || '#' + r.uid).split('@')[0])}</td><td>${esc(r.model || '-')}<br><small class="muted">${esc(r.k || '')}</small></td><td>${esc(r.src || '-')}</td><td>${t(r.tin)} / ${t(r.tout)} / ${t(r.tc)}</td><td class="${r.cost >= 1 ? 'bad' : ''}">฿${(r.cost || 0).toFixed(r.cost < 0.01 ? 4 : 2)}</td><td>${r.charge ? '฿' + r.charge.toFixed(2) : '-'}</td><td>${r.units ? r.units.toFixed(2) : '-'}</td><td>${flagH(r.flag)}</td></tr>`).join('')}</table></div></section>
      <section class="card"><h3>คุณภาพงาน Agent ต่อโมเดล · 14 วัน</h3><p class="muted" style="margin:0 0 8px;font-size:12.5px">จากแอป Desktop ที่ส่งสถิติกลับ (ไม่มีเนื้อหางาน) · วนซ้ำ / error เครื่องมือ / cache มีตั้งแต่แอป 0.10 · โมเดลที่ <b class="bad">ติดธง</b> (งาน ≥ 10 แล้วสำเร็จ &lt; 60% หรือวนซ้ำ ≥ 30%) ลูกค้าจะเห็นคำเตือนก่อนใช้ทำงาน Agent</p>
        ${(d.agentQ || []).length ? `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>งาน</th><th>สำเร็จ</th><th>วนซ้ำ</th><th>error เครื่องมือ/งาน</th><th>ลองใหม่/งาน</th><th>cache hit</th><th>รอบเฉลี่ย</th><th>เวลาเฉลี่ย</th><th>เงินเฉลี่ย/งาน</th><th></th></tr>${d.agentQ.map(r => `<tr><td>${esc(r.model)}</td><td>${r.n}</td><td class="${r.ok_rate < 0.7 ? 'bad' : 'ok'}">${Math.round(r.ok_rate * 100)}%</td><td class="${r.stuck_rate >= 0.3 ? 'bad' : ''}">${r.stuck_rate == null ? '-' : Math.round(r.stuck_rate * 100) + '%'}</td><td>${r.tool_err == null ? '-' : r.tool_err.toFixed(1)}</td><td>${r.retries == null ? '-' : r.retries.toFixed(1)}</td><td>${r.cache_hit == null ? '-' : Math.round(r.cache_hit) + '%'}</td><td>${(r.rounds || 0).toFixed(1)}</td><td>${Math.round((r.ms || 0) / 1000)} วิ</td><td>฿${baht(r.charge)}</td><td>${r.flagged ? `<b class="bad" title="${esc(r.reason)}">ติดธง</b>` : ''}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีข้อมูล</p>'}
        <button type="button" class="btn out sm" id="lvbench" style="margin-top:8px">${ic('activity', 'sm')} ทดสอบโมเดลกับงาน Agent</button><div id="lvbenchr"></div></section>
      <details class="card"><summary><b>ข้อผิดพลาดจากแอป Desktop 7 วัน (${(d.deskErrs || []).length})</b></summary><div class="tw"><table class="tbl"><tr><th>เวลา</th><th>รายละเอียด</th></tr>${(d.deskErrs || []).map(e => `<tr><td>${when(e.t)}</td><td><small>${esc(e.detail)}</small></td></tr>`).join('')}</table></div></details>
      <details class="card"><summary><b>API error 24 ชม. (${d.errs.length})</b></summary><div class="tw"><table class="tbl"><tr><th>เวลา</th><th>ผู้ใช้</th><th>สถานะ</th><th>โมเดล / path</th><th>ข้อความ</th></tr>
        ${d.errs.map(e => `<tr class="click" data-user="${e.uid}"><td>${when2(e.t)}</td><td>${esc((e.email || '').split('@')[0])}</td><td>${e.status}</td><td>${esc(e.model || e.path || '-')}</td><td><small>${esc(e.err || '')}</small></td></tr>`).join('')}</table></div></details>
      <section class="card"><h3>แจ้งเตือน</h3><p class="muted" style="margin:0 0 8px;font-size:12.5px">ส่งเข้า Push แอดมิน / Discord / LINE ตามที่ตั้งไว้ในหน้าตั้งค่า · เช็กทันทีที่มีคำขอราคา ฿0.5 ขึ้นไป · 0 = ปิด</p>
        <form id="lvalert" class="form2"><div><label>ลูกค้าคนเดียว ต้นทุนใน 1 ชม. เกิน (บาท)</label><input name="alert_user_hour" type="number" min="0" step="any" value="${esc(d.settings.alert_user_hour ?? '15')}" placeholder="15"></div>
        <div><label>ทั้งระบบ ต้นทุนใน 1 ชม. เกิน (บาท)</label><input name="alert_hour_cost" type="number" min="0" step="any" value="${esc(d.settings.alert_hour_cost ?? '50')}" placeholder="50"></div>
        <div><label>ทั้งระบบ ต้นทุนต่อวันเกิน (บาท)</label><input name="cost_alert_daily" type="number" min="0" step="any" value="${esc(d.settings.cost_alert_daily || '0')}"></div><div style="align-self:end"><button class="btn blue sm">บันทึก</button></div></form></section>`;
    box.querySelectorAll('[data-user]').forEach(r => r.onclick = () => userDrawer(+r.dataset.user));
    box.querySelectorAll('[data-ff]').forEach(b => b.onclick = () => { box.querySelectorAll('[data-ff]').forEach(x => x.classList.toggle('on', x === b)); const f = b.dataset.ff; box.querySelectorAll('#lvfeed tr[data-src]').forEach(tr => tr.hidden = f === 'flag' ? !tr.dataset.flag : f ? tr.dataset.src !== f : false); });
    box.querySelector('#lvr').onclick = () => ADMIN.live(box);
    // ยอดผู้ให้บริการ: ดึงจากต้นทางไม่เกินทุก 5 นาที (หน้านี้รีเฟรชเองทุก 30 วินาที แต่ต้นทางจำกัด 20 ครั้ง/นาที)
    const mpShow = async (period, force) => {
      const out = box.querySelector('#mpout'); if (!out) return;
      box.querySelectorAll('[data-mp]').forEach(x => x.classList.toggle('on', x.dataset.mp === period));
      const c = ADMIN.mp; let d = c?.period === period && Date.now() - c.at < 300e3 && !force ? c.data : null;
      if (!d) { out.innerHTML = '<p class="muted">กำลังดึงจากผู้ให้บริการ…</p>'; try { d = await api('/admin/supply-report?period=' + period); ADMIN.mp = { period, at: Date.now(), data: d }; } catch (x) { out.innerHTML = `<p class="bad">${esc(x.message)}</p>`; return; } }
      out.innerHTML = mpHTML(d);
    };
    box.querySelectorAll('[data-mp]').forEach(b => b.onclick = () => mpShow(b.dataset.mp, true));
    mpShow(ADMIN.mp?.period || '7d');
    box.querySelector('#lvbench').onclick = async e => { // ทดสอบความสามารถใช้เครื่องมือของแต่ละโมเดล (เสียต้นทุนเราเล็กน้อย)
      const ms = await api('/admin/models'), pick = ms.filter(m => m.active && !['image', 'embedding'].includes(m.provider));
      sheet('ทดสอบโมเดลกับงาน Agent', `<div class="sheet-form"><p class="sheet-msg">ให้แต่ละโมเดลทำงาน 4 ข้อที่ต้องใช้เครื่องมือ (ค้นไฟล์ อ่าน แก้ไฟล์ให้ถูกจุด) ในโฟลเดอร์จำลอง แล้วให้คะแนน · ใช้ต้นทุนจริงของเราโมเดลละราว ฿0.1–2</p><div class="chips-sel">${pick.map(m => `<label><input type="checkbox" name="bm" value="${m.id}" ${/sonnet|opus|6\.2|flash/i.test(m.name) ? 'checked' : ''}><span>${esc(m.name)}</span></label>`).join('')}</div><button class="btn blue" id="bmgo">เริ่มทดสอบ</button></div>`, (sd, close) => {
        sd.querySelector('#bmgo').onclick = async () => {
          const ids = [...sd.querySelectorAll('[name=bm]:checked')].map(x => +x.value); if (!ids.length) return; close();
          const out = box.querySelector('#lvbenchr'); out.innerHTML = '<p class="muted">กำลังทดสอบ… (โมเดลละไม่เกิน ~1 นาที)</p>'; const rows = [];
          for (const id of ids) { const r = await api('/admin/agent-bench', { method: 'POST', body: { model_id: id } }).catch(x => ({ name: ms.find(m => m.id === id)?.name, error: x.message })); rows.push(r); out.innerHTML = `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>คะแนน</th><th>เวลา</th><th>ต้นทุน</th><th>รายละเอียด</th></tr>${rows.map(x => `<tr><td>${esc(x.name || '')}</td><td class="${x.score >= 3 ? 'ok' : 'bad'}">${x.error ? '-' : x.score + '/' + x.of}</td><td>${x.ms ? Math.round(x.ms / 1000) + ' วิ' : ''}</td><td>${x.cost != null ? '฿' + baht(x.cost) : ''}</td><td><small>${esc(x.error || (x.detail || []).join(' · '))}</small></td></tr>`).join('')}</table></div>`; }
        };
      });
    };
    box.querySelector('#lvalert').onsubmit = async e => { e.preventDefault(); await api('/admin/settings', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); toast('บันทึกแล้ว', 'ok'); };
    box.querySelectorAll('[data-fund]').forEach(b => b.onclick = () => {
      const a0 = (d.accounts || []).find(x => x.name === b.dataset.fund), f = a0 || {}, hosts = d.hosts || [], h0 = f.host || hosts.find(h => h.name && !(d.accounts || []).some(x => x.name === h.name))?.host || hosts[0]?.host || '';
      const nameOf = h => hosts.find(x => x.host === h)?.name || h.split('.').slice(-2, -1)[0] || '';
      sheet(a0 ? 'บัญชี ' + a0.name : 'เพิ่มบัญชีผู้ให้บริการ', `<form class="sheet-form" id="kff"><p class="sheet-msg">เปิดหน้าผู้ให้บริการแล้วกรอกเครดิตที่เหลือ "ตอนนี้" ระบบจะหักต้นทุนของทุกโมเดลที่ชี้ไปผู้ให้บริการนี้ที่เกิดหลังจากนี้ให้เอง</p>
        <label>ผู้ให้บริการ</label><select name="host" id="kfh" ${a0 ? 'disabled' : ''}>${[...new Set([h0, ...hosts.map(x => x.host)].filter(Boolean))].map(h => `<option value="${esc(h)}" ${h === h0 ? 'selected' : ''}>${esc(h)}${hosts.find(x => x.host === h) ? ' · 7 วัน ฿' + baht(hosts.find(x => x.host === h).d7) : ''}</option>`).join('')}</select>
        <label>ชื่อบัญชี</label><input name="key" required pattern="[A-Za-z0-9_.\-]+" value="${esc(f.name || nameOf(h0))}" ${a0 ? 'readonly' : ''}>
        <label>เครดิตคงเหลือตอนนี้</label><input name="credits" type="number" step="any" required value="${f.credits ?? ''}">
        <label>เครดิตต่อ 1 บาท (บัญชีหลัก = 3)</label><input name="rate" type="number" step="any" min="0.0001" value="${f.rate ?? 3}">
        <label>เตือนเมื่อเหลือต่ำกว่า (เครดิต, เว้นว่าง = เตือนเมื่อพอใช้ไม่ถึง 3 วัน)</label><input name="low" type="number" step="any" min="0" value="${f.low ?? ''}">
        <div class="sheet-acts">${f.at ? '<button type="button" class="btn out" id="kfx">ลบ</button>' : ''}<button class="btn blue">บันทึก</button></div></form>`, (sd, close) => {
        sd.querySelector('#kfh').onchange = e => { const k = sd.querySelector('[name=key]'); if (!a0) k.value = nameOf(e.target.value); };
        sd.querySelector('#kff').onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target); try { await api('/admin/key-funds', { method: 'PUT', body: { ...Object.fromEntries(fd), host: a0 ? a0.host : fd.get('host'), keys: a0 && !a0.host ? a0.keys : undefined } }); close(); toast('บันทึกแล้ว', 'ok'); ADMIN.live(box); } catch (x) { toast(x.message, 'bad'); } };
        sd.querySelector('#kfx')?.addEventListener('click', async () => { await api('/admin/key-funds', { method: 'PUT', body: { key: a0.name, remove: true } }); close(); ADMIN.live(box); });
      });
    });
    clearTimeout(ADMIN._lvT); ADMIN._lvT = setTimeout(() => { if (box.isConnected && !document.querySelector('.sheet-bg') && !box.querySelector('input:focus')) ADMIN.live(box).catch(() => {}); }, 30e3);
  },
  async pnl(el, days) { // กำไร/ขาดทุนต่อโมเดล + ข้อเสนอราคา/ตัวคูณ (แสดงอย่างเดียว ไม่แก้ราคาเอง)
    if (!el) return;
    const d = await api('/admin/model-pnl?days=' + (days <= 7 ? 7 : days <= 30 ? 30 : 90)), cls = v => v < -0.005 ? 'bad' : v > 0.005 ? 'ok' : 'muted';
    const src = m => [['เครดิต', m.parts.wallet], ['แพลน', m.parts.plan], ['แพ็ก', m.parts.tpack + m.parts.apack]].filter(x => x[1] > 0.005).map(([k, v]) => `${k} ฿${baht(v)}`).join(' · ') || '<span class="muted">ไม่มี</span>';
    const why = m => [['แพลน', m.costs.plan], ['เครดิต', m.costs.wallet], ['แพ็ก', m.costs.pack], ['ไม่มีรายได้', m.costs.free], ['คืนเงินลูกค้า', m.costs.refund], ['ระบบ', m.costs.system]].filter(x => x[1] > 0.005).map(([k, v]) => `${k} ฿${baht(v)}`).join(' · ');
    const kind = { multiplier: 'ตัวคูณลิมิต', price: 'ราคาจ่ายจากเครดิต', pack: 'แพ็ก', check: 'ตรวจสอบ' };
    el.innerHTML = `<div class="ph"><h2>กำไร / ขาดทุนต่อโมเดล</h2><span class="muted">${d.days} วัน · ค่าแพลนที่ใช้ไป ฿${baht(d.plan_rev)} แบ่งตามหน่วยลิมิต · ขายแพ็ก ฿${baht(d.tpack_rev + d.apack_rev)} แบ่งตามต้นทุนที่หักจากแพ็ก</span></div>
      <div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>ต้นทุนจริง</th><th>เงินที่ได้</th><th>กำไร</th><th>ได้ต่อต้นทุน ฿1</th><th>ต้นทุนมาจาก</th></tr>
      ${d.models.map(m => `<tr><td>${esc(m.name || '#' + m.id)}<br><small class="muted">${num(m.n)} คำขอ${m.mult ? ' · ×' + m.mult : ''}</small></td><td>฿${baht(m.cost)}</td><td>฿${baht(m.rev)}<br><small class="muted">${src(m)}</small></td><td class="${cls(m.profit)}"><b>฿${baht(m.profit)}</b></td><td class="${m.ratio != null && m.ratio < 1 ? 'bad' : ''}">${m.ratio != null ? '฿' + m.ratio.toFixed(2) : '-'}</td><td><small class="muted">${why(m)}</small></td></tr>`).join('') || '<tr><td colspan="6" class="muted">ยังไม่มีข้อมูล</td></tr>'}</table></div>
      <h3 style="margin:16px 0 6px">ต้นทุนเครื่องมือทั้งระบบ · ฿${baht(d.tools.total)}</h3>
      <p class="muted">รวมทุกบัญชี แยกจากต้นทุนโมเดล ไม่หักลิมิตหรือเงินลูกค้า</p>
      <div class="tw"><table class="tbl"><tr><th>เครื่องมือ</th><th>ปริมาณใช้งาน</th><th>ต้นทุน</th></tr>
        <tr><td>ค้นเว็บ</td><td>${num(d.tools.search.n)} ครั้ง</td><td>฿${baht(d.tools.search.cost)}</td></tr>
        <tr><td>ดึงเนื้อหาหน้าเว็บ</td><td>${num(d.tools.extract.n)} ครั้ง</td><td>฿${baht(d.tools.extract.cost)}</td></tr>
        <tr><td>เวลาเปิดเครื่อง</td><td>${num(d.tools.container.qty / 3600)} ชั่วโมง</td><td>฿${baht(d.tools.container.cost)}</td></tr>
      </table></div>
      <h3 style="margin:16px 0 6px">ข้อเสนอให้อนุมัติ</h3><p class="muted" style="margin:0 0 8px;font-size:12.5px">ระบบไม่แก้ราคาหรือตัวคูณเอง · โมเดลที่ต้นทุนตั้งแต่ ฿20 และได้เงินไม่ถึง ฿1.15 ต่อต้นทุน ฿1 · เป้า ฿1.30</p>
      ${d.proposals.length ? `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>เรื่อง</th><th>ตอนนี้</th><th>เสนอ</th><th>เหตุผล</th></tr>${d.proposals.map(p => `<tr><td>${esc(p.name)}</td><td>${kind[p.kind] || p.kind}</td><td>${p.kind === 'multiplier' ? '×' + p.now : p.kind === 'price' ? `฿${p.now.in} / ฿${p.now.out}` : '-'}</td><td><b>${p.kind === 'multiplier' ? '×' + p.next : p.kind === 'price' ? `฿${p.next.in} / ฿${p.next.out}` : '-'}</b></td><td><small>${esc(p.why)}</small></td></tr>`).join('')}</table></div>` : '<p class="muted">ไม่มีโมเดลที่ต้องปรับในช่วงนี้</p>'}`;
  },
  async runway(box) { // เงินสด / Runway: ถ้าไม่มีเงินเข้าเพิ่มเลย 30 วันต้องเตรียมเท่าไร
    const d = await api('/admin/runway'), P = d.parts, mx = Math.max(1, ...d.curve);
    const kpi = (t, a, b, note) => `<div class="kpi"><div class="muted">${t}</div><div class="stat">฿${baht(a)}</div><div class="kd muted">แย่สุด ฿${baht(b)}${note ? ' · ' + note : ''}</div></div>`;
    box.innerHTML = `<p class="muted hint">ถ้าไม่มีเงินเข้าเลย ${d.horizon} วันข้างหน้าต้องเตรียมค่า AI เท่านี้ · ไม่นับแอดมิน/ทีมงาน/บัญชีที่ติ๊ก "ไม่นับในรายงาน" · ตัวเลขแรก = น่าจะเป็น (ใช้ต่อแบบ 7 วันล่าสุด ลิมิตเต็มแล้วหยุด) · แย่สุด = ทุกคนใช้ลิมิตที่เหลือจนเต็ม</p>
      <div class="kpis">
        <div class="kpi"><div class="muted">ต้องเตรียม ${d.horizon} วัน</div><div class="stat">฿${baht(d.total.likely)}</div><div class="kd muted">แย่สุด ฿${baht(d.total.worst)}</div></div>
        ${kpi(`แพลนที่ยังไม่หมด (${num(P.plans.n)} คน)`, P.plans.likely, P.plans.worst)}
        ${kpi(`เครดิตลูกค้าค้าง ฿${baht(P.wallet.balance)} (${num(P.wallet.users)} คน)`, P.wallet.likely, P.wallet.worst, `ต้นทุน ${Math.round(P.wallet.ratio * 100)}% ของเงินที่ตัด`)}
        ${kpi('ใช้โดยไม่หักลิมิต (แพ็ก/ยอดเฉพาะโมเดล/ระบบ)', P.non_limit.likely, P.non_limit.worst, `฿${baht(P.non_limit.day)}/วัน`)}
      </div>
      <section class="panel"><div class="ph"><h2>ค่า AI ของลูกค้าแพลนรายวัน</h2><span class="muted">ลดลงตามแพลนที่หมด · ถ้าไม่มีใครต่ออายุ</span></div>
        <div class="rw-bars" role="img" aria-label="ค่า AI ต่อวัน 30 วันข้างหน้า">${d.curve.map((v, i) => `<i style="height:${Math.max(2, v / mx * 100)}%" title="วันที่ ${i + 1}: ฿${baht(v)}"></i>`).join('')}</div>
        <div class="rw-ax muted"><span>วันนี้ ฿${baht(d.curve[0])}/วัน</span><span>+14 วัน ฿${baht(d.curve[14])}</span><span>+29 วัน ฿${baht(d.curve[29])}</span></div>
        <div class="kpis sm">${d.weeks.map((w, i) => `<div class="kpi"><div class="muted">สัปดาห์ที่ ${i + 1}</div><div class="stat">฿${baht(w)}</div><div class="kd muted">ควรเติมผู้ให้บริการ</div></div>`).join('')}</div></section>
      ${d.conv ? `<section class="panel"><div class="ph"><h2>Free → ลูกค้า</h2><span class="muted">คนสมัครใหม่ที่เติมเครดิตหรือซื้อแพลน/แพ็กด้วยเงินจริง · ไม่นับแอดมิน/บัญชีที่ไม่นับในรายงาน</span></div>
        <div class="kpis"><div class="kpi"><div class="muted">สมัคร 30 วัน</div><div class="stat">${num(d.conv.signups30)}</div></div>
        <div class="kpi"><div class="muted">จ่ายภายใน 1 วัน</div><div class="stat">${d.conv.d1.pct ?? '-'}%</div><div class="kd muted">${d.conv.d1.n} จาก ${d.conv.d1.of} คน</div></div>
        <div class="kpi"><div class="muted">จ่ายภายใน 7 วัน</div><div class="stat">${d.conv.d7.pct ?? '-'}%</div><div class="kd muted">${d.conv.d7.n} จาก ${d.conv.d7.of} คน</div></div></div>
        <div class="tw"><table class="tbl"><tr><th>สมัครช่วง</th><th>คนสมัคร</th><th>จ่ายใน 1 วัน</th><th>จ่ายใน 7 วัน</th></tr>${d.conv.weeks.map(w => `<tr><td>${new Date(w.from).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} – ${new Date(w.to - 1).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</td><td>${num(w.signups)}</td><td>${w.d1.pct != null ? w.d1.pct + '%' : '-'} <small class="muted">(${w.d1.n})</small></td><td>${w.d7.pct != null ? w.d7.pct + '%' : '<span class="muted">รอครบ 7 วัน</span>'} <small class="muted">(${w.d7.n})</small></td></tr>`).join('')}</table></div></section>` : ''}
      <section class="panel"><div class="ph"><h2>แพลนจะหมดเมื่อไร</h2></div>
        <div class="tw"><table class="tbl"><tr><th>หมดในอีก</th><th>จำนวนคน</th><th>ค่า AI ตอนนี้ของกลุ่มนี้</th></tr>
        ${d.buckets.map(b => `<tr><td>${b.from}–${b.to === 31 ? 30 : b.to} วัน</td><td>${num(b.n)}</td><td>฿${baht(b.cost_day)}/วัน</td></tr>`).join('')}</table></div>
        <p class="muted" style="font-size:12.5px">พอกลุ่มไหนหมด ค่า AI ต่อวันจะลดลงเท่ากับตัวเลขของกลุ่มนั้น (ถ้าไม่ต่ออายุ)</p></section>
      <section class="panel"><div class="ph"><h2>ลิมิตที่ใช้ไปของแต่ละแพลน</h2><span class="muted">รอบ 30 วันปัจจุบัน · เทียบลิมิตปกติ</span></div>
        <div class="tw"><table class="tbl"><tr><th>แพลน</th><th>คน</th><th>ใช้เฉลี่ย</th><th>≥80%</th><th>เต็มแล้ว</th><th>ความเร็ว</th><th>ค่า AI/วัน</th></tr>
        ${d.plans.map(p => `<tr><td>${esc(p.plan)} <span class="muted">฿${baht(p.price)}</span></td><td>${num(p.n)}</td><td>${Math.round(p.avg_pct)}%</td><td>${num(p.hi)}</td><td class="${p.full ? 'bad' : ''}">${num(p.full)}</td><td>${p.pace == null ? '-' : `x${p.pace.toFixed(1)}`}</td><td>฿${baht(p.cost_day)}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">ยังไม่มีลูกค้าแพลน</td></tr>'}</table></div>
        <p class="muted" style="font-size:12.5px">ความเร็ว = % ลิมิตที่ใช้ ÷ % ของรอบที่ผ่านไป · x2 แปลว่าจะใช้ลิมิตหมดตอนครึ่งรอบ · เต็มแล้ว = ใช้ครบลิมิตของรอบ (รวมโปร)</p></section>`;
  },
  async profit(box) {
    const famOf = n => /uncen/i.test(n) ? 'Uncen' : /claude|haiku|sonnet|opus|fable/i.test(n) ? 'Claude' : /gemini/i.test(n) ? 'Gemini' : /deepseek/i.test(n) ? 'DeepSeek' : /chatgpt|gpt/i.test(n) ? 'ChatGPT' : 'อื่น ๆ';
    window.famHTML = ms => { const f = new Map(), all = ms.reduce((s, x) => s + x.n, 0) || 1, cost = ms.reduce((s, x) => s + x.cost, 0) || 1; ms.forEach(m => { const k = famOf(m.name || ''), o = f.get(k) || { n: 0, cost: 0 }; o.n += m.n; o.cost += m.cost; f.set(k, o); });
      return `<div class="kpis sm">${[...f.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, o]) => `<div class="kpi"><div class="muted">${k}</div><div class="stat">${Math.round(o.n / all * 100)}%</div><div class="kd muted">ข้อความ ${num(o.n)} · ต้นทุน ${Math.round(o.cost / cost * 100)}%</div></div>`).join('')}</div>`; };
    const days = +(localStorage.getItem('adm-pdays') || 30), d = await api('/admin/profit?days=' + days), t = d.total, w = d.wallet;
    const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '-', cls = v => v < -0.005 ? 'bad' : v > 0.005 ? 'ok' : 'muted';
    box.innerHTML = `<div class="seg" role="group" aria-label="ช่วงเวลา">${[7, 30, 90, 365].map(x => `<button data-d="${x}" class="${x === days ? 'on' : ''}">${x} วัน</button>`).join('')}</div>
      <div class="kpis">
        <div class="kpi"><div class="muted">รายได้</div><div class="stat">฿${baht(t.rev)}</div><div class="kd muted">เงินโอนเข้า: แพลน + เติมเครดิต</div></div>
        <div class="kpi"><div class="muted">ต้นทุน API</div><div class="stat">฿${baht(t.cost)}</div></div>
        ${d.real ? `<div class="kpi"><div class="muted">กำไรจริง</div><div class="stat ${cls(d.real.profit)}">฿${baht(d.real.profit)}</div><div class="kd muted">แพลนส่วนที่ใช้ไปแล้ว ฿${baht(d.real.plan_used)} + เครดิตที่จ่ายจริง ฿${baht(d.real.wallet)} − ต้นทุน · มาร์จิ้น ${pct(d.real.profit, d.real.earned)}</div><div class="kd muted">ไม่นับเครดิตที่แจก ฿${baht(d.real.free_credit)} · ค่าแพลนที่ยังต้องให้บริการต่อ ฿${baht(d.real.plan_ahead)}</div></div>` : ''}
        <div class="kpi"><div class="muted">กำไรนับแพลนเต็มก้อน</div><div class="stat ${cls(t.profit)}">฿${baht(t.profit)}</div><div class="kd muted">คิดจากแพลน ฿${baht(t.plan)} + เครดิตที่ใช้จริง ฿${baht(t.wallet)} − ต้นทุน · มาร์จิ้น ${pct(t.profit, t.earned)}</div></div>
        <div class="kpi"><div class="muted">ผู้ใช้ที่ขาดทุน</div><div class="stat ${d.losers ? 'bad' : ''}">${num(d.losers)}</div><div class="kd muted">ต้นทุนเกินเงินที่จ่าย</div></div>
      </div>
      ${forecastHTML(d.forecast)}
      <section class="panel"><div class="ph"><h2>แยกตามแพลน</h2><span class="muted">${days} วัน</span></div>
        <div class="tw"><table class="tbl"><tr><th>แพลน</th><th>สมาชิกตอนนี้</th><th>รายได้</th><th>ต้นทุน</th><th>กำไร</th><th>ต้นทุน/คน</th></tr>
        ${d.plans.map(p => `<tr><td>${esc(p.name)} <span class="muted">${p.price ? '฿' + baht(p.price) : 'ฟรี'}</span></td><td>${num(p.subs)}</td><td>฿${baht(p.rev)}</td><td>฿${baht(p.cost)}</td><td class="${cls(p.rev - p.cost)}">฿${baht(p.rev - p.cost)}</td><td>${p.subs ? '฿' + baht(p.cost / p.subs) : '-'}${p.price && p.subs && p.cost / p.subs > p.price * days / 30 ? ' <span class="bad">เกินค่าแพลน</span>' : ''}</td></tr>`).join('')}</table></div>
        <p class="muted">ต้นทุนนับตามแพลนปัจจุบันของผู้ใช้ · แพลนฟรีไม่มีรายได้ ต้นทุนคือค่าโปรโมต</p></section>
      <section class="panel"><div class="ph"><h2>โมเดลยอดนิยมและความเร็ว</h2><span class="muted">${days} วัน · ไม่นับบัญชีแอดมิน/ที่ติ๊กไม่นับ</span></div>
        ${famHTML(d.models || [])}
        <div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>ผู้ใช้</th><th>ข้อความ</th><th>% ข้อความ</th><th>รอตัวแรก</th><th>ทั้งคำตอบ</th><th>token/วิ</th></tr>
        ${[...(d.models || [])].sort((a, b) => (b.users || 0) - (a.users || 0) || b.n - a.n).slice(0, 25).map(m => `<tr><td>${esc(m.name || '#' + m.id)}</td><td><b>${num(m.users || 0)}</b></td><td>${num(m.n)}</td><td>${pct(m.n, (d.models || []).reduce((s, x) => s + x.n, 0))}</td><td>${m.ttft ? (m.ttft / 1000).toFixed(1) + ' วิ' : '-'}</td><td>${m.ms ? (m.ms / 1000).toFixed(1) + ' วิ' : '-'}</td><td>${m.tps ? Math.round(m.tps) : '-'}</td></tr>`).join('')}</table></div></section>
      <section class="panel"><div class="ph"><h2>ต้นทุนจริงต่อโมเดล</h2><span class="muted">${days} วัน</span></div>
        <div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>คำขอ</th><th>ต้นทุน</th><th>% ของต้นทุนรวม</th><th>token เข้า</th><th>cache</th><th>ออก</th></tr>
        ${(d.models || []).map(m => `<tr><td>${esc(m.name || '#' + m.id)}</td><td>${num(m.n)}</td><td>฿${baht(m.cost)}</td><td>${pct(m.cost, t.cost)}</td><td>${num(m.tin)}</td><td>${num(m.tcache)}</td><td>${num(m.tout)}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">ยังไม่มีการใช้งาน</td></tr>'}</table></div></section>
      <section class="panel" id="pnlbox"><div class="ph"><h2>กำไร / ขาดทุนต่อโมเดล</h2><span class="muted">${Math.min(days, 90)} วัน</span></div><p class="muted">กำลังคำนวณ…</p></section>
      <section class="panel"><div class="ph"><h2>รายวัน</h2><span class="muted">เวลาไทย · รายได้ = เงินโอนเข้า · กำไร = แพลน + เครดิตที่ใช้จริง − ต้นทุน</span></div>
        <div class="tw"><table class="tbl"><tr><th>วัน</th><th>รายได้</th><th>ต้นทุน</th><th>กำไร</th></tr>
        ${(d.daily || []).slice(0, 31).map(x => `<tr><td>${x.date}</td><td>฿${baht(x.rev)}</td><td>฿${baht(x.cost)}</td><td class="${cls(x.profit)}">฿${baht(x.profit)}</td></tr>`).join('')}</table></div></section>
      <section class="panel"><div class="ph"><h2>เครดิตและ API</h2></div><div class="kpis sm">
        <div class="kpi"><div class="muted">ค่าใช้ API/เกินลิมิต</div><div class="stat">฿${baht(w.charges)}</div></div>
        <div class="kpi"><div class="muted">ต้นทุน API นักพัฒนา</div><div class="stat">฿${baht(w.api_cost)}</div></div>
        <div class="kpi"><div class="muted">เงินเติมเข้า</div><div class="stat">฿${baht(w.topups)}</div></div>
        <div class="kpi"><div class="muted">เครดิตค้างทั้งหมด</div><div class="stat">฿${baht(w.liability)}</div><div class="kd muted">เงินที่ผู้ใช้ยังใช้ได้</div></div></div></section>
      <section class="panel"><div class="ph"><h2>กำไรรายผู้ใช้</h2><span class="muted">ขาดทุนมากสุดอยู่บน</span></div>
        ${d.users.length ? `<div class="tw"><table class="tbl"><tr><th>ผู้ใช้</th><th>แพลน</th><th>จ่าย</th><th>ต้นทุน</th><th>กำไร</th></tr>${d.users.map(u => `<tr class="click" data-user="${u.id}"><td>${esc(u.email)}</td><td>${esc(u.plan || 'Free')}</td><td>฿${baht(u.rev)}</td><td>฿${baht(u.cost)}</td><td class="${cls(u.profit)}">฿${baht(u.profit)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีข้อมูล</p>'}</section>
      <section class="panel"><div class="ph"><h2>ส่งออกข้อมูล (CSV)</h2></div><p class="muted">เปิดด้วย Excel หรือ Google Sheets ได้ ใช้ทำบัญชีและยื่นภาษี</p>
        <div class="row"><select id="exd" style="width:auto">${[[31, '31 วัน'], [92, '3 เดือน'], [366, '1 ปี'], [3650, 'ทั้งหมด']].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
        ${[['payments', 'การชำระเงิน'], ['wallet', 'ความเคลื่อนไหวเครดิต'], ['usage', 'การใช้งานและต้นทุน']].map(([k, l]) => `<a class="btn out sm" data-ex="${k}" href="/api/admin/export?type=${k}&days=31" download>${l}</a>`).join('')}</div></section>`;
    ADMIN.pnl(box.querySelector('#pnlbox'), Math.min(days, 90)).catch(x => { const el = box.querySelector('#pnlbox p'); if (el) el.textContent = x.message; });
    box.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { localStorage.setItem('adm-pdays', b.dataset.d); ADMIN.profit(box); });
    box.querySelectorAll('[data-user]').forEach(r => r.onclick = () => userDrawer(+r.dataset.user));
    $('#exd').onchange = e => box.querySelectorAll('[data-ex]').forEach(a => a.href = `/api/admin/export?type=${a.dataset.ex}&days=${e.target.value}`);
  },
  async posts(box, reload) { return editors('posts', box, reload); },

  async prompts(box) { // ข้อความที่ส่งให้ AI แยกเป็นหกชั้น (src/promptadmin.js): แก้ทีละชิ้น ปิด คืนค่าเดิม ย้อนกลับ และดูข้อความที่โมเดลได้รับจริง · ร่างที่ยังไม่บันทึกอยู่ใน sessionStorage จนกว่าจะบันทึกหรือทิ้ง
    box.innerHTML = '<p class="muted" role="status">กำลังโหลด…</p>';
    const KEEP = 'kyber_prompt_drafts', post = (op, body) => api('/admin/prompts/' + op, { method: 'POST', body }), num = v => Math.round(v || 0).toLocaleString('en');
    const tokens = s => { const a = s.replace(/[^\x00-\x7f]/g, '').length; return Math.ceil(a / 4 + (s.length - a) / 1.5); }; // สูตรเดียวกับ estTokens ใน src/core.js
    let D = await api('/admin/prompts'), drafts = {}; try { drafts = JSON.parse(sessionStorage.getItem(KEEP)) || {}; } catch { /* ไม่มีร่างค้าง หรือเบราว์เซอร์ไม่ให้เก็บ */ }
    const S = { set: 'a', id: '', q: '', at: '', mine: false, open: new Set(), note: '', his: false }, V = { place: 'chat', model: 0, auto: false, kind: '', tools: new Set(), sit: new Set(), drafts: true, find: '', no: 0, out: null };
    // ---------- ข้อมูลของชิ้น · a = ฉบับโมเดลทั่วไป · u = ฉบับ Uncen (ไม่มี u = ใช้ข้อความเดียวกันทุกโมเดล) ----------
    const piece = id => D.pieces.find(p => p.id === id), layer = id => D.layers.find(l => l.id === id), model = () => D.models.find(m => m.id === V.model);
    const side = (p, set = S.set) => (set === 'u' && p.u) || p.a || p.u, live = s => (s.edit ? s.edit.off ? '' : s.edit.text : s.base), start = s => live(s) || s.base, text = s => drafts[s.key] ?? start(s), has = s => drafts[s.key] !== undefined, sides = () => D.pieces.flatMap(p => [p.a, p.u]).filter(Boolean);
    const keep = () => { try { if (Object.keys(drafts).length) sessionStorage.setItem(KEEP, JSON.stringify(drafts)); else sessionStorage.removeItem(KEEP); } catch { /* เก็บไม่ได้: ร่างอยู่แค่ในหน้านี้ */ } };
    const tidy = () => { const all = new Map(sides().map(s => [s.key, s])); for (const k of Object.keys(drafts)) if (!all.has(k) || drafts[k] === start(all.get(k))) delete drafts[k]; keep(); }; tidy(); // ร่างที่เหมือนข้อความที่ใช้อยู่แล้วไม่นับเป็นร่าง
    const marks = s => [has(s) && ['draft', 'ร่าง'], s.edit ? (s.edit.off ? ['off', 'ปิดอยู่'] : ['edited', 'แก้แล้ว']) : !s.base && ['none', 'ไม่ส่ง']].filter(Boolean).map(([k, l]) => `<span class="pr-tag" data-st="${k}">${l}</span>`).join(''), soon = p => (String(p.at) === 'agent' ? 'ภายในประมาณ 10 นาที เฉพาะงานที่เริ่มใหม่' : 'ภายใน 1 นาที'), lock = `<span class="pr-lock" title="ล็อกไว้">${ic('lock', 'sm')}<span class="sr-only">ล็อกไว้</span></span>`;
    const fault = (p, s, t) => { // กฎเดียวกับ savePiece ฝั่งเซิร์ฟเวอร์ บอกให้รู้ก่อนกดบันทึก
      const names = p.vars.map(v => v.v), bad = [...t.matchAll(/\{\{(\w*)\}\}/g)].map(m => m[1]).find(v => !names.includes(v)), lost = names.find(v => s.base.includes(`{{${v}}}`) && !t.includes(`{{${v}}}`));
      return !t.trim() ? 'ช่องนี้ว่างอยู่ ถ้าไม่ต้องการส่งชิ้นนี้ให้กด ไม่ส่งข้อความนี้' : t.length > D.max ? `ยาวเกิน ${num(D.max)} ตัวอักษร` : bad !== undefined ? `ชิ้นนี้ไม่มีช่อง {{${bad}}}` : lost ? `ต้องมี {{${lost}}} อยู่ในข้อความ ระบบใส่ค่าจริงให้ตรงนั้น` : '';
    };
    const diff = (a, b) => { // เทียบทีละคำ: ขีดฆ่า = หายไป · ขีดเส้นใต้ = เพิ่มมา
      const cut = s => s.match(/\S+\s*/g) || [], A = cut(a), B = cut(b); let i = 0, x = A.length, y = B.length; while (i < x && i < y && A[i] === B[i]) i++; while (x > i && y > i && A[x - 1] === B[y - 1]) { x--; y--; }
      const P = A.slice(i, x), Q = B.slice(i, y), W = Q.length + 1, out = [[0, A.slice(0, i).join('')]], put = (k, w) => { if (out.at(-1)[0] === k) out.at(-1)[1] += w; else out.push([k, w]); }; let r = 0, c = 0;
      if (P.length * Q.length > 4e6) { put(-1, P.join('')); put(1, Q.join('')); } else {
        const T = new Uint16Array((P.length + 1) * W); for (let j = P.length - 1; j >= 0; j--) for (let k = Q.length - 1; k >= 0; k--) T[j * W + k] = P[j] === Q[k] ? T[(j + 1) * W + k + 1] + 1 : Math.max(T[(j + 1) * W + k], T[j * W + k + 1]);
        while (r < P.length || c < Q.length) if (r < P.length && c < Q.length && P[r] === Q[c]) { put(0, Q[c++]); r++; } else if (c >= Q.length || (r < P.length && T[(r + 1) * W + c] >= T[r * W + c + 1])) put(-1, P[r++]); else put(1, Q[c++]);
      }
      put(0, A.slice(x).join('')); return out.map(([k, w]) => (!w ? '' : k ? `<${k < 0 ? 'del' : 'ins'}>${esc(w)}</${k < 0 ? 'del' : 'ins'}>` : esc(w))).join('');
    };
    // ---------- โครงหน้า ----------
    const seg = (name, label, opts) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([k, l]) => `<button type="button" data-pp="${name}" data-to="${k}">${l}</button>`).join('')}</div>`, fold = (k, title, body, open) => `<details class="pr-fold" data-pf="${k}"${open ? ' open' : ''}><summary>${title}${ic('down', 'sm')}</summary><div class="pr-fb">${body}</div></details>`;
    const root = Object.assign(document.createElement('div'), { className: 'pr-root' }), el = q => root.querySelector(q), pressed = (name, v) => root.querySelectorAll(`[data-pp="${name}"]`).forEach(b => { const on = b.dataset.to === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); box.replaceChildren(root);
    root.innerHTML = `<p class="muted hint">ข้อความที่ Kyber ส่งให้ AI ก่อนทุกคำตอบ แบ่งเป็น ${D.layers.length} ชั้นตามลำดับที่ส่ง แก้ทีละชิ้นได้ มีผลภายใน 1 นาที (งาน Agent ประมาณ 10 นาที) และย้อนกลับได้ทุกครั้ง</p>
      <div class="pr-top">${seg('view', 'มุมมอง', [['edit', 'แก้ข้อความ'], ['see', 'ข้อความที่โมเดลได้รับจริง']])}<p class="muted pr-state" role="status"></p></div>
      <div class="pr-edit" data-pane="list"><div class="pr-list"><div class="pr-find">${seg('set', 'ชุดข้อความ', [['a', 'โมเดลทั่วไป'], ['u', 'Uncen']])}
        <input type="search" id="prq" autocomplete="off" placeholder="ค้นชื่อหรือข้อความ" aria-label="ค้นหาชิ้น"><div class="pr-fr"><select id="prat" aria-label="แสดงเฉพาะชิ้นที่ใช้ในสถานที่"><option value="">ทุกสถานที่</option>${D.places.map(p => `<option value="${p.id}">${esc(p.n)}</option>`).join('')}</select>
        <label class="pr-chk" title="ชิ้นที่แก้ไว้ ปิดไว้ หรือมีร่าง"><input type="checkbox" id="prmine"> เฉพาะที่แก้</label></div></div><div class="pr-groups"></div></div><section class="pr-one" aria-label="ชิ้นที่เลือก"></section></div>
      <div class="pr-see" hidden><form class="pr-pick"></form><div class="pr-out"></div></div>`;
    const tell = () => { const all = sides(), e = all.filter(s => s.edit && !s.edit.off).length, o = all.filter(s => s.edit?.off).length, d = Object.keys(drafts).length, t = [e && `แก้ไว้ ${e} ชิ้น`, o && `ปิดไว้ ${o} ชิ้น`, d && `มีร่างที่ยังไม่บันทึก ${d} ชิ้น`].filter(Boolean).join(' · ') || 'ทุกชิ้นใช้ข้อความเดิมของระบบ', at = el('.pr-state'); if (at.textContent !== t) at.textContent = t; };
    // ---------- รายการซ้าย ----------
    const row = p => { const s = side(p); return `<button type="button" class="pr-row" data-pp="pick" data-id="${p.id}"${p.id === S.id ? ' aria-current="true"' : ''}><span class="pr-rn">${esc(p.n)}</span>${marks(s)}${p.lock ? lock : ''}<span class="pr-n">${num(has(s) ? tokens(text(s)) : s.tok)}</span></button>`; };
    const list = () => {
      const q = S.q.trim().toLowerCase(), narrow = !!(q || S.at || S.mine), L = D.pieces.filter(p => { if (S.set === 'a' && !p.a) return false; const s = side(p); return (!S.at || p.at.includes(S.at)) && (!S.mine || s.edit || has(s)) && (!q || [p.n, p.id, p.d, p.h, text(s)].join('\n').toLowerCase().includes(q)); });
      el('.pr-groups').innerHTML = D.layers.map(l => { const ps = L.filter(p => p.l === l.id), mine = ps.filter(p => side(p).edit || has(side(p))).length; return !ps.length ? '' : `<details class="pr-g" data-layer="${l.id}"${narrow || S.open.has(l.id) ? ' open' : ''}><summary><i class="pr-m"></i><span class="pr-gn"><b>${esc(l.n)}</b><small>${esc(l.d)}</small></span><span class="pr-gc">${ps.length} ชิ้น${mine ? `<br>แก้ ${mine}` : ''}</span>${ic('down', 'sm')}</summary>${ps.map(row).join('')}</details>`; }).join('') || `<div class="pr-none"><p>${S.mine && !q && !S.at ? 'ยังไม่มีชิ้นที่แก้ไว้ในชุดนี้' : 'ไม่มีชิ้นที่ตรงกับที่ค้น'}</p><button type="button" class="btn out sm" data-pp="clear">ล้างตัวกรอง</button></div>`;
      if (!narrow && D.strays.length) el('.pr-groups').insertAdjacentHTML('beforeend', `<p class="pr-gd">เคยแก้ไว้แต่ระบบไม่มีชิ้นนั้นแล้ว จึงไม่มีผล: ${esc(D.strays.join(', '))}</p>`);
      pressed('set', S.set); tell();
    };
    // ---------- ช่องแก้ไขขวา ----------
    const grow = () => { const a = el('#prt'); if (!a) return; a.style.height = 'auto'; a.style.height = Math.min(Math.max(a.scrollHeight + 4, 160), Math.max(260, innerHeight * .56)) + 'px'; };
    const typing = () => { // พิมพ์อยู่: อัปเดตเฉพาะตัวเลข คำเตือน และปุ่ม ไม่วาดช่องพิมพ์ใหม่
      const p = piece(S.id), s = p && side(p); if (!p || p.lock) return; const t = text(s), f = fault(p, s, t), off = !!s.edit?.off, n = tokens(t), d = n - s.base_tok, r = el(`.pr-row[data-id="${CSS.escape(p.id)}"]`), c = el('[data-pf="diff"]'), was = s.edit && !off;
      el('.pr-count').textContent = `${num(n)} token${t !== s.base && s.base ? ` (${d > 0 ? '+' : ''}${num(d)} จากเดิม)` : ''} · ${num(t.length)} จาก ${num(D.max)} ตัวอักษร`; el('.pr-fault').textContent = has(s) ? f : '';
      el('[data-pp="save"]').disabled = !!f || !(has(s) || off); el('[data-pp="drop"]').hidden = !has(s); root.querySelectorAll('[data-pp="var"]').forEach(b => { const v = `{{${b.dataset.v}}}`; b.dataset.st = t.includes(v) ? 'in' : s.base.includes(v) ? 'lost' : ''; });
      if (c) { c.hidden = t === s.base && !(was && has(s)); if (c.open) c.querySelector('.pr-fb').innerHTML = (was && has(s) ? `<h3>เทียบกับที่ใช้อยู่ตอนนี้</h3><div class="pr-t">${diff(live(s), t)}</div>` : '') + (t !== s.base ? `<h3>เทียบกับข้อความเดิมของระบบ</h3><div class="pr-t">${diff(s.base, t)}</div>` : ''); }
      if (r) r.outerHTML = row(p); tell();
    };
    const home = async () => { // ยังไม่ได้เลือกชิ้น: แชตทั่วไปส่งอะไรบ้าง และแก้อะไรไปล่าสุด
      const into = el('.pr-one'); if (getComputedStyle(into).display === 'none') return; if (!into.children.length) into.innerHTML = '<p class="muted" role="status">กำลังโหลด…</p>';
      const m = D.models.find(x => !x.uncen && !x.off && x.native) || D.models.find(x => !x.uncen), [r, L] = await Promise.all([m ? post('preview', { place: 'chat', model_id: m.id, tools: [...D.usual.chat, ...(D.pics ? ['generate_image'] : [])], sit: { pics: D.pics } }).catch(() => null) : null, api('/admin/prompts/log').catch(() => [])]); if (S.id || !root.isConnected) return;
      const ACT = { edit: 'แก้ข้อความ', off: 'ปิด ไม่ส่ง', reset: 'คืนค่าเดิม', on: 'เปิดชุดใหม่' }, line = h => { const u = h.piece.endsWith('@uncen'), p = piece(h.piece.replace(/@uncen$/, '')), all = h.piece === 'uncen_layers'; return `<li>${p ? `<button type="button" class="pr-link" data-pp="edit" data-id="${esc(p.id)}" data-to="${u ? 'u' : 'a'}">${esc(p.n)}</button>` : `<b>${all ? 'ข้อความของ Uncen' : esc(h.piece)}</b>`}<span class="muted">${all && h.act === 'off' ? 'กลับไปใช้ชุดเดิม' : ACT[h.act] || esc(h.act)}${u ? ' ฉบับ Uncen' : ''}</span><span class="muted">${esc(fullWhen(h.at))}</span></li>`; };
      into.innerHTML = `${r ? `<h2>แชตทั่วไปส่งประมาณ ${num(r.now.tok)} token ก่อนข้อความของลูกค้า</h2><p class="pr-d">สีบอกว่าแต่ละชั้นใช้ไปเท่าไร เลือกชิ้นจากรายการเพื่ออ่านและแก้ข้อความ</p>${bar(r.now)}` : '<p class="muted">เลือกชิ้นจากรายการเพื่ออ่านและแก้ข้อความ</p>'}<h3>แก้ล่าสุด</h3>${L.length ? `<ul class="pr-own">${L.slice(0, 8).map(line).join('')}</ul>` : '<p class="muted">ยังไม่เคยแก้ ทุกชิ้นใช้ข้อความเดิมของระบบ</p>'}`;
    };
    const one = () => {
      if (!S.id) return home(); const p = piece(S.id), into = el('.pr-one'), s = side(p), isU = s === p.u, off = !!s.edit?.off, app = D.places.find(x => x.id === 'agent')?.note, own = p.id === 'model.own' && D.models.filter(m => m.sys || m.code);
      const notes = [
        S.note && ['warn', S.note], p.lock && ['', esc(p.lock) + (own ? ' <a class="pr-link" href="/admin?tab=models">ไปหน้าโมเดล</a>' : '')],
        !p.lock && off && ['warn', 'ปิดอยู่ โมเดลไม่ได้รับข้อความนี้ กดเปิดส่งเพื่อใช้ข้อความในช่องด้านล่าง'],
        s.moved && ['warn', 'อัปเดตเว็บเปลี่ยนข้อความเดิมของชิ้นนี้หลังจากที่แก้ไว้ ดูส่วนเทียบด้านล่างก่อนใช้ต่อ'],
        !p.lock && isU && !s.base && !s.edit && ['', 'ชิ้นนี้ไม่ส่งให้ Uncen พิมพ์ข้อความแล้วกดบันทึกเพื่อเริ่มส่ง'],
        !p.lock && !p.u && p.id !== 'model.lang' && (S.set === 'u' || D.uncen) && ['', 'ใช้ข้อความเดียวกันทุกโมเดล แก้แล้วเปลี่ยนทั้งโมเดลทั่วไปและ Uncen'],
        p.id === 'model.lang' ? ['', 'มีผลกับทุกโมเดลที่ถอดตัวกรองภายใน 1 นาที แม้ยังไม่ได้เปิดข้อความชุดใหม่ของ Uncen'] : !p.lock && S.set === 'u' && !D.uncen && ['', 'ตอนนี้ Uncen ยังใช้ข้อความชุดเดิม ที่แก้ตรงนี้มีผลกับ Uncen เมื่อเปิดชุดใหม่ <button type="button" class="pr-link" data-pp="try">ดูเดิมกับใหม่</button>'],
        app && !p.lock && p.at.includes('agent') && ['', esc(app)],
        S.set === 'a' && p.u && ['', `${start(p.u) ? 'Uncen มีข้อความแยกของชิ้นนี้' : 'ชิ้นนี้ไม่ส่งให้ Uncen'} <button type="button" class="pr-link" data-pp="other">เปิดฉบับ Uncen</button>`],
      ].filter(Boolean).map(([k, h]) => `<p class="pr-note"${k ? ` data-st="${k}"` : ''}>${h}</p>`).join('');
      into.innerHTML = `<button type="button" class="btn ghost sm pr-back" data-pp="back">${ic('right', 'sm')} กลับไปที่รายการ</button><h2 tabindex="-1">${esc(p.n)}</h2>
        <p class="pr-sub" data-layer="${p.l}"><i class="pr-m"></i>${esc(layer(p.l).n)}<code>${esc(s.key)}</code>${marks(s)}${p.lock ? lock : ''}</p>${p.d ? `<p class="pr-d">${esc(p.d)}</p>` : ''}
        <dl class="pr-facts"><dt>ส่งเมื่อ</dt><dd>${esc(p.when || 'ทุกครั้ง')}${p.late ? ' (ต่อท้ายหลังส่วนของลูกค้า)' : ''}</dd><dt>ใช้ที่</dt><dd>${!p.at.length ? 'ทุกสถานที่ รวม API' : p.at.length === D.places.length ? 'ทุกสถานที่' : p.at.map(a => esc(D.places.find(x => x.id === a).n)).join(', ')}</dd>${p.h ? `<dt>หัวข้อ</dt><dd><code># ${esc(p.h)}</code> ระบบใส่ให้เอง</dd>` : ''}</dl>${notes}
        ${own ? (own.length ? `<h3>โมเดลที่มีข้อความเฉพาะรุ่นตอนนี้</h3><ul class="pr-own">${own.map(m => `<li>${esc(m.name)}<span class="muted">${[m.sys && 'System prompt', m.code && 'Code prompt'].filter(Boolean).join(', ')}${m.off ? ' (โมเดลปิดอยู่)' : ''}</span></li>`).join('')}</ul>` : '<p class="muted">ยังไม่มีโมเดลไหนกรอกข้อความเฉพาะรุ่นไว้</p>')
        : p.lock ? `<div class="pr-t pr-ro">${esc(s.base)}</div>` : `<label class="pr-lb" for="prt">ข้อความที่ส่ง</label><textarea id="prt" class="pr-text" spellcheck="false" autocapitalize="none"></textarea>
        <div class="pr-meta"><span class="pr-count"></span><span class="pr-fault" role="status"></span></div>
        ${p.vars.length ? `<div class="pr-vars" role="group" aria-label="ช่องที่ระบบใส่ค่าจริงให้">${p.vars.map(v => `<button type="button" data-pp="var" data-v="${v.v}" title="แทรกตรงที่พิมพ์อยู่"><code>{{${v.v}}}</code> ${esc(v.n)}${s.base.includes(`{{${v.v}}}`) ? ' <b>ต้องมี</b>' : ''}</button>`).join('')}</div>` : ''}
        <p class="err" id="pre" role="alert"></p><div class="pr-acts"><button type="button" class="btn blue sm" data-pp="save">${off ? 'เปิดส่ง' : 'บันทึก'}</button><button type="button" class="btn out sm" data-pp="drop">ทิ้งร่าง</button>${s.edit && s.base && !off ? '<button type="button" class="btn out sm" data-pp="reset">คืนค่าเดิม</button>' : ''}${live(s) ? '<button type="button" class="btn out sm" data-pp="off">ไม่ส่งข้อความนี้</button>' : ''}<button type="button" class="btn ghost sm" data-pp="show">${ic('eye', 'sm')} ดูในข้อความที่ส่งจริง</button></div>
        ${s.base ? fold('diff', 'เทียบกับข้อความเดิม', '', false) : ''}${fold('log', `ประวัติการแก้${s.log ? ` (${s.log})` : ''}`, '<p class="muted">กำลังโหลด…</p>', S.his)}`}`;
      if (el('#prt')) { el('#prt').value = text(s); grow(); typing(); } // ประวัติที่เปิดค้างไว้โหลดเองจาก toggle
    };
    const log = async () => { // ประวัติของชิ้นที่เปิดอยู่ · ย้อนกลับ = บันทึกฉบับนั้นอีกครั้ง ผ่านการตรวจเดิม
      const s = side(piece(S.id)), into = el('[data-pf="log"] .pr-fb'), ACT = { edit: 'แก้ข้อความ', off: 'ปิด ไม่ส่ง', reset: 'คืนค่าเดิม' };
      try {
        const L = await api('/admin/prompts/log?piece=' + encodeURIComponent(s.key)); if (!into?.isConnected) return;
        into.innerHTML = L.length ? L.map((h, i) => `<div class="pr-h"><p><b>${ACT[h.act] || esc(h.act)}</b><span class="muted">${esc(fullWhen(h.at))} (${esc(ago(h.at))})</span>${h.text ? `<span class="muted">${num(tokens(h.text))} token</span>` : ''}${i ? `<button type="button" class="btn out sm" data-pp="undo" data-log="${h.id}">ย้อนกลับ</button>` : '<span class="pr-tag">ใช้อยู่ตอนนี้</span>'}</p>${h.text ? `<details class="pr-fold"><summary>${i ? 'เทียบกับที่ใช้อยู่ตอนนี้' : 'ดูข้อความ'}${ic('down', 'sm')}</summary><div class="pr-t">${i ? diff(live(s), h.text) : esc(h.text)}</div></details>` : ''}</div>`).join('') : '<p class="muted">ยังไม่เคยแก้ชิ้นนี้</p>';
      } catch (x) { if (into?.isConnected) into.innerHTML = `<p class="err">${esc(x.message)}</p><button type="button" class="btn out sm" data-pp="relog">ลองใหม่</button>`; }
    };
    const openPiece = (id, set = S.set) => { Object.assign(S, { id, set, note: '', his: false }); S.open.add(piece(id).l); el('.pr-edit').dataset.pane = 'one'; list(); one(); if (getComputedStyle(el('.pr-list')).display === 'none') { el('.pr-edit').scrollIntoView({ block: 'start' }); el('.pr-one h2').focus({ preventScroll: true }); } else el('.pr-row[aria-current]')?.focus({ preventScroll: true }); }; // จอแคบ: รายการกับช่องแก้ไขสลับกัน
    const send = async (op, body, done) => { // บันทึกหนึ่งครั้ง: ระหว่างรอปิดปุ่ม · มีคนแก้ก่อนหน้า = โหลดฉบับล่าสุด ร่างยังอยู่
      const p = piece(S.id), s = side(p), was = document.activeElement?.dataset?.pp, bs = [...root.querySelectorAll('.pr-acts button:not(:disabled), [data-pp="undo"]')]; bs.forEach(b => { b.disabled = true; }); el('#pre').textContent = '';
      try {
        const r = await post(op, { id: p.id, uncen: s === p.u, seen: s.edit?.at || 0, ...body }); D.pieces[D.pieces.indexOf(p)] = r.piece; if (!body.off) delete drafts[s.key]; tidy(); toast(done, 'ok'); if (S.id !== p.id || !root.isConnected) return list(); // ระหว่างรอ ผู้ใช้เปิดชิ้นอื่นไปแล้ว
        S.note = ''; list(); one(); const b = was && el(`.pr-acts [data-pp="${was}"]`); (b && !b.disabled ? b : el('#prt')).focus({ preventScroll: true });
      } catch (x) {
        if (x.data?.stale) { D = await api('/admin/prompts').catch(() => D); S.note = `มีคนแก้ชิ้นนี้หลังจากที่เปิดหน้านี้ โหลดฉบับล่าสุดแล้ว ${has(s) ? 'ที่คุณพิมพ์ยังอยู่ในช่อง ดูส่วนเทียบแล้วกดบันทึกอีกครั้ง' : 'ดูก่อนแล้วค่อยกดอีกครั้ง'}`; list(); one(); return; }
        bs.forEach(b => { b.disabled = false; }); if (S.id === p.id) { typing(); el('#pre').textContent = x.message; } if (op === 'back') toast(x.message, 'bad');
      }
    };
    // ---------- ข้อความที่โมเดลได้รับจริง ----------
    const sits = () => D.sits.filter(x => x.at.includes(V.place) && !(x.plain && model()?.uncen)), trim = () => { V.sit = new Set([...V.sit].filter(k => sits().some(x => x.id === k))); };
    const moveTo = place => { V.place = place; V.tools = new Set([...(D.usual[place] || []), ...(D.pics && ['chat', 'dex'].includes(place) ? ['generate_image'] : [])]); if (D.pics && place !== 'dex') V.sit.add('pics'); trim(); };
    const fit = () => { const m = model(), typed = { chat: 'typed', code: 'codetyped' }, back = { typed: 'chat', codetyped: 'code' }; if (m && !m.native && typed[V.place]) { V.auto = true; moveTo(typed[V.place]); } else if (m?.native && V.auto) { V.auto = false; if (back[V.place]) moveTo(back[V.place]); } trim(); }; // แชตและ Code กับโมเดลที่เรียกเครื่องมือไม่ได้ใช้ข้อความอีกแบบ
    const want = u => { if (model()?.uncen !== u) V.model = (D.models.find(m => m.uncen === u && !m.off && m.native) || D.models.find(m => m.uncen === u))?.id || V.model; };
    const choices = () => {
      const m = model(), opt = (v, l, on) => `<option value="${v}"${on ? ' selected' : ''}>${esc(l)}</option>`, group = (l, u) => { const ms = D.models.filter(x => x.uncen === u); return ms.length ? `<optgroup label="${l}">${ms.map(x => opt(x.id, x.name + (x.off ? ' (ปิดอยู่)' : ''), x.id === V.model)).join('')}</optgroup>` : ''; }, chip = (name, id, l, on) => `<label><input type="checkbox" data-pk="${name}" value="${id}"${on ? ' checked' : ''}><span>${esc(l)}</span></label>`, set = (l, h) => (h ? `<fieldset><legend>${l}</legend><div class="chips-sel">${h}</div></fieldset>` : '');
      const own = D.usual[V.place], tools = m?.native && own ? D.tools.filter(t => !t.g && (V.place === 'chat' || (V.place === 'dex' ? t.id !== 'artifact' : own.includes(t.id)))) : [], many = D.tools.filter(t => t.g), nd = Object.keys(drafts).length;
      el('.pr-pick').innerHTML = `<div class="pr-sel"><div><label for="prpl">สถานที่</label><select id="prpl" data-pk="place">${D.places.map(p => opt(p.id, p.n, p.id === V.place)).join('')}</select></div><div><label for="prmo">โมเดล</label><select id="prmo" data-pk="model">${group('โมเดลทั่วไป', false)}${group('Uncen', true)}</select></div>${['chat', 'typed'].includes(V.place) ? `<div><label for="prki">งานที่ลูกค้าสั่ง</label><select id="prki" data-pk="kind">${D.kinds.map(k => opt(k.id, k.n, k.id === V.kind)).join('')}</select></div>` : ''}</div>
        ${V.auto ? '<p class="pr-gd">โมเดลนี้ไม่มีเครื่องมือ จึงเปลี่ยนเป็นข้อความแบบที่ใช้จริงกับโมเดลที่ไม่มีเครื่องมือให้แล้ว</p>' : ''}${set('สถานการณ์', sits().map(x => chip('sit', x.id, x.n, V.sit.has(x.id))).join(''))}
        ${set('เครื่องมือที่คำขอนี้มี', tools.length ? tools.map(t => chip('tool', t.id, t.n, V.tools.has(t.id))).join('') + (V.place === 'write' ? '' : chip('many', 'many', `เครื่องมือเฉพาะงาน ${many.length} ตัว`, many.some(t => V.tools.has(t.id)))) : '')}
        ${nd ? `<label class="pr-chk"><input type="checkbox" data-pk="drafts" value="1"${V.drafts ? ' checked' : ''}> รวมร่างที่ยังไม่บันทึก ${nd} ชิ้น</label>` : ''}`;
    };
    const bar = N => { const parts = [...N.top, ...N.late], by = D.layers.map(l => ({ l, n: parts.reduce((s, x) => s + (x.l === l.id ? x.tok : 0), 0) })).filter(x => x.n); return `<div class="pr-bar" aria-hidden="true">${by.map(x => `<i data-layer="${x.l.id}" data-tip="${esc(x.l.n)} ${num(x.n)} token (${Math.round(x.n / N.tok * 100)}%)" style="flex-grow:${x.n}"></i>`).join('')}</div><ul class="pr-leg">${by.map(x => `<li data-layer="${x.l.id}"><i class="pr-m"></i>${esc(x.l.n)}<b>${num(x.n)}</b></li>`).join('')}</ul>`; };
    const theirs = ({ place, sit }) => `<p class="pr-mine">${place === 'agent' ? (sit.includes('helper') ? 'บทบาทของผู้ช่วยและงานที่ Agent ตัวหลักสั่งอยู่ต่อจากตรงนี้' : 'แผนที่และกฎของโปรเจกต์ รายชื่อสกิล ความจำ และงานที่ลูกค้าสั่งอยู่ต่อจากตรงนี้ ต่างกันทุกงานจึงไม่แสดง') : ['chat', 'typed'].includes(place) ? 'ส่วนของลูกค้าอยู่ตรงนี้ เช่น ชื่อ คำสั่งที่ตั้งไว้ และความจำ ต่างกันทุกคนจึงไม่แสดง' : ['code', 'codetyped'].includes(place) ? 'ส่วนของลูกค้าอยู่ตรงนี้ เช่น คำสั่งและความจำของโปรเจกต์ ต่างกันทุกคนจึงไม่แสดง' : ['dex', 'write', 'talk'].includes(place) ? 'ส่วนของ Dex อยู่ตรงนี้ เช่น บทบาทและคำสั่งที่ลูกค้าตั้งไว้ ต่างกันทุกตัวจึงไม่แสดง' : 'งานที่ลูกค้าสั่งและข้อมูลโปรเจกต์อยู่ต่อจากตรงนี้'}</p>`;
    const draw = r => {
      const set = r.model.uncen ? 'u' : 'a', all = [...r.now.top, ...r.now.late], miss = V.find && !all.some(x => x.id === V.find) && piece(V.find), gone = miss && side(miss, set), copyBtn = k => `<button type="button" class="btn out sm" data-pp="copy" data-to="${k}">${ic('copy', 'sm')} คัดลอก</button>`;
      const part = x => { const p = piece(x.id), s = p && side(p, set); return `<section class="pr-part" data-layer="${x.l}" data-id="${esc(x.id)}"><div class="pr-ph"><i class="pr-m"></i><h3>${esc(p?.n || x.id)}</h3>${s ? marks(s) : ''}${p?.lock ? lock : ''}<span class="pr-n">${num(x.tok)}</span>${x.id === 'model.own' ? '<a class="pr-link" href="/admin?tab=models">แก้ที่หน้าโมเดล</a>' : p && !p.lock ? `<button type="button" class="pr-link" data-pp="edit" data-id="${esc(p.id)}" data-to="${set}">แก้ชิ้นนี้</button>` : ''}</div><div class="pr-t">${esc(x.text)}</div></section>`; };
      const fresh = `${bar(r.now)}${r.now.top.map(part).join('')}${theirs(r)}${r.now.late.map(part).join('')}`, col = (k, title, N, body) => `<details class="pr-col" open><summary><h2>${title}</h2><span class="pr-n">ประมาณ ${num(N.tok)} token</span>${ic('down', 'sm')}</summary><div class="pr-cb">${copyBtn(k)}${body}</div></details>`;
      el('.pr-out').innerHTML = `${r.note ? `<p class="pr-note">${esc(r.note)}</p>` : ''}${miss ? `<p class="pr-note" data-st="warn">ตัวอย่างนี้ไม่มีชิ้น "${esc(miss.n)}" ${gone.edit?.off ? 'เพราะปิดอยู่' : !live(gone) ? 'เพราะชุดนี้ไม่มีข้อความของชิ้นนี้' : 'ชิ้นนี้ส่งเมื่อ: ' + esc(miss.when || 'ทุกครั้ง')}</p>` : ''}
        ${!r.old ? `<div class="pr-sum"><h2>รวมประมาณ ${num(r.now.tok)} token</h2>${copyBtn('now')}</div>${fresh}` : `<div class="pr-sw"><label class="sw-row"><span class="sw"><input type="checkbox" id="pruncen"${r.uncen_on ? ' checked' : ''}><span></span></span><b>ใช้ข้อความชุดใหม่กับ Uncen</b></label><p>${r.uncen_on ? 'ตอนนี้โมเดล Uncen ทุกตัวใช้ชุดใหม่' : 'ตอนนี้โมเดล Uncen ทุกตัวใช้ชุดเดิม ชุดใหม่ยังไม่ถูกส่งจนกว่าจะเปิด'} กฎเรื่องเด็กไปกับทุกคำขอทั้งสองชุด</p></div>
        <div class="pr-cols">${col('old', r.uncen_on ? 'เดิม' : 'เดิม (ใช้อยู่ตอนนี้)', r.old, `<p class="pr-gd">ชุดเดิมเป็นข้อความยาวต่อกัน ไม่ได้แบ่งชั้น</p><div class="pr-t">${esc(r.old.a)}</div>${theirs(r)}${r.old.z ? `<div class="pr-t">${esc(r.old.z)}</div>` : ''}`)}${col('now', r.uncen_on ? 'ใหม่ (ใช้อยู่ตอนนี้)' : 'ใหม่', r.now, fresh)}</div>`}`;
      V.out = r; const hit = V.find && el(`.pr-part[data-id="${CSS.escape(V.find)}"]`); V.find = ''; if (hit) { hit.dataset.hit = 1; hit.scrollIntoView({ block: 'center' }); }
    };
    const see = async () => {
      const no = ++V.no, out = el('.pr-out'), m = model(); choices(); if (!m) { out.innerHTML = '<p class="muted">ยังไม่มีโมเดลให้ดูตัวอย่าง เพิ่มโมเดลที่หน้าโมเดลก่อน</p>'; return; }
      out.setAttribute('aria-busy', 'true'); if (!out.children.length) out.innerHTML = '<p class="muted" role="status">กำลังประกอบข้อความ…</p>';
      const ds = V.drafts ? D.pieces.flatMap(p => [p.a && has(p.a) && { id: p.id, text: drafts[p.a.key] }, p.u && has(p.u) && { id: p.id, uncen: true, text: drafts[p.u.key] }]).filter(Boolean) : [];
      try { const r = await post('preview', { place: V.place, model_id: m.id, kind: V.kind, tools: m.native ? [...V.tools] : [], sit: Object.fromEntries([...V.sit].map(k => [k, true])), drafts: ds }); if (no === V.no) draw(r); }
      catch (x) { if (no === V.no) out.innerHTML = `<p class="err">${esc(x.message)}</p><button type="button" class="btn out sm" data-pp="again">ลองใหม่</button>`; }
      if (no === V.no) out.removeAttribute('aria-busy');
    };
    const view = v => { el('.pr-edit').hidden = v !== 'edit'; el('.pr-see').hidden = v !== 'see'; pressed('view', v); if (v === 'see') { fit(); see(); } else { list(); one(); } };
    const showIn = p => { // เปิดตัวอย่างในสถานการณ์ที่ชิ้นนี้ถูกส่ง
      const a = p.id.split('.')[1], sit = p.id === 'place.agent.cloud' ? 'cloud' : a === 'three' || a === 'local' || p.late ? a : /image$|pic\.typed$/.test(p.id) ? 'pics' : p.id === 'tools.linked' ? 'linked' : '', ok = x => p.at.includes(x) && (!sit || D.sits.find(k => k.id === sit)?.at.includes(x));
      want(S.set === 'u' || !p.a); V.auto = false; if (!ok(V.place)) moveTo(D.places.find(x => ok(x.id))?.id || p.at[0] || 'chat'); fit(); if (V.place === 'agent') V.sit.clear(); if (p.l === 'task' && D.kinds.some(k => k.id === a)) V.kind = a; if (sit) V.sit.add(sit); if (V.place !== 'agent' && p.need && !p.need.some(t => V.tools.has(t))) V.tools.add(p.need[0]); if (p.id === 'core.now') V.tools.delete('web_search'); trim();
      V.find = p.id; V.drafts = true; view('see'); el('[data-pp="view"][data-to="see"]').focus({ preventScroll: true });
    };
    // ---------- การกด ----------
    const DO = {
      view: b => view(b.dataset.to), pick: b => openPiece(b.dataset.id), set: b => { S.set = b.dataset.to; if (S.id && S.set === 'a' && !piece(S.id).a) S.id = ''; S.note = ''; S.his = false; list(); one(); },
      back: () => { el('.pr-edit').dataset.pane = 'list'; const r = el('.pr-row[aria-current]'); r?.scrollIntoView({ block: 'center' }); r?.focus({ preventScroll: true }); }, other: () => { openPiece(S.id, 'u'); el('.pr-one h2').focus({ preventScroll: true }); }, edit: b => { S.set = b.dataset.to; view('edit'); openPiece(b.dataset.id); el('.pr-edit').scrollIntoView({ block: 'start' }); el('.pr-one h2').focus({ preventScroll: true }); },
      clear: () => { Object.assign(S, { q: '', at: '', mine: false }); el('#prq').value = ''; el('#prat').value = ''; el('#prmine').checked = false; list(); el('#prq').focus(); }, try: () => { want(true); V.auto = false; view('see'); el('[data-pp="view"][data-to="see"]').focus(); }, show: () => showIn(piece(S.id)), again: () => see(), relog: () => log(), copy: b => copy(V.out[b.dataset.to].text, b),
      save: () => send('save', { text: text(side(piece(S.id))) }, 'บันทึกแล้ว มีผล' + soon(piece(S.id))), drop: () => { delete drafts[side(piece(S.id)).key]; keep(); S.note = ''; list(); one(); el('#prt').focus({ preventScroll: true }); },
      var: b => { const a = el('#prt'); a.focus(); a.setRangeText(`{{${b.dataset.v}}}`, a.selectionStart, a.selectionEnd, 'end'); a.dispatchEvent(new Event('input', { bubbles: true })); },
      async reset() { const p = piece(S.id); if (await confirmSheet(`"${p.n}" จะกลับไปใช้ข้อความเดิมของระบบ${soon(p)}${has(side(p)) ? ' และร่างที่พิมพ์ไว้จะหายไป' : ''} ฉบับที่แก้ไว้ยังอยู่ในประวัติ`, { title: 'คืนค่าเดิม', ok: 'คืนค่าเดิม' })) send('save', { reset: true }, 'คืนค่าเดิมแล้ว'); },
      async off() { const p = piece(S.id); if (await confirmSheet(`โมเดลจะไม่ได้รับข้อความ "${p.n}" ${soon(p)} เปิดส่งอีกครั้งได้ทุกเมื่อ`, { title: 'ไม่ส่งข้อความนี้', ok: 'ไม่ส่ง', danger: true })) send('save', { off: true }, 'ปิดแล้ว โมเดลจะไม่ได้รับข้อความนี้'); },
      async undo(b) { const p = piece(S.id); if (await confirmSheet(`"${p.n}" จะกลับไปเป็นฉบับที่เลือก${soon(p)}${has(side(p)) ? ' และร่างที่พิมพ์ไว้จะหายไป' : ''}`, { title: 'ย้อนกลับ', ok: 'ย้อนกลับ' })) send('back', { log: +b.dataset.log }, 'ย้อนกลับแล้ว มีผล' + soon(p)); },
    };
    root.onclick = e => { const b = e.target.closest('[data-pp]'); if (b && !b.disabled) DO[b.dataset.pp]?.(b); }; root.onsubmit = e => e.preventDefault();
    root.oninput = e => { const t = e.target; if (t.id === 'prq') { S.q = t.value; list(); } else if (t.id === 'prt') { const s = side(piece(S.id)); if (t.value === start(s)) delete drafts[s.key]; else drafts[s.key] = t.value; keep(); grow(); typing(); } };
    root.onchange = async e => {
      const t = e.target, k = t.dataset.pk, v = t.value; if (t.id === 'prat') { S.at = v; list(); } else if (t.id === 'prmine') { S.mine = t.checked; list(); }
      if (t.id === 'pruncen') {
        const on = t.checked; t.checked = !on; const O = V.out?.old?.tok, N = V.out?.now?.tok, size = (O && N ? ` ตัวอย่างที่เปิดอยู่เปลี่ยนจากประมาณ ${num(O)} เป็น ${num(N)} token` : '') + (Object.keys(drafts).length ? ' ร่างที่ยังไม่บันทึกไม่ถูกส่ง' : '');
        if (!await confirmSheet(on ? `แชต Code และ OpenDex ของโมเดล Uncen ทุกตัวจะได้ข้อความชุดใหม่ภายใน 1 นาที ส่วน Agent ได้ตอนเริ่มงานใหม่ ช้าสุดประมาณ 10 นาที${size} กฎเรื่องเด็กยังไปกับทุกคำขอเหมือนเดิม และสลับกลับเป็นชุดเดิมได้ทุกเมื่อ` : 'โมเดล Uncen ทุกตัวจะกลับไปใช้ข้อความชุดเดิมภายใน 1 นาที (งาน Agent ประมาณ 10 นาที) ข้อความที่แก้ไว้ในหน้านี้ยังเก็บอยู่ แต่ไม่มีผลกับ Uncen จนกว่าจะเปิดอีกครั้ง', { title: on ? 'ใช้ข้อความชุดใหม่กับ Uncen' : 'กลับไปใช้ข้อความชุดเดิม', ok: on ? 'ใช้ชุดใหม่' : 'ใช้ชุดเดิม' })) return;
        try { D.uncen = (await post('uncen', { on })).uncen; toast(on ? 'Uncen ใช้ข้อความชุดใหม่แล้ว' : 'Uncen กลับไปใช้ข้อความชุดเดิมแล้ว', 'ok'); await see(); el('#pruncen')?.focus({ preventScroll: true }); } catch (x) { toast(x.message, 'bad'); }
      }
      if (!k) return; // ที่เหลือ = ตัวเลือกของตัวอย่าง: เปลี่ยนแล้วประกอบข้อความใหม่ทันที
      if (k === 'place') { V.auto = false; moveTo(v); if (['chat', 'code'].includes(v)) fit(); } else if (k === 'model') { V.model = +v; fit(); } else if (k === 'kind') V.kind = v; else if (k === 'drafts') V.drafts = t.checked; else (k === 'many' ? D.tools.filter(x => x.g).map(x => x.id) : [v]).forEach(x => (k === 'sit' ? V.sit : V.tools)[t.checked ? 'add' : 'delete'](x));
      see(); el(t.id ? '#' + t.id : `[data-pk="${k}"][value="${CSS.escape(v)}"]`)?.focus({ preventScroll: true });
    };
    root.onkeydown = e => { if (e.target.id === 'prt' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); el('[data-pp="save"]').click(); } };
    root.addEventListener('toggle', e => { const d = e.target, l = d.classList.contains('pr-g') && d.dataset.layer; if (l && !S.q.trim() && !S.at && !S.mine) S.open[d.open ? 'add' : 'delete'](l); if (d.dataset.pf === 'log') { S.his = d.open; if (d.open) log(); } if (d.dataset.pf === 'diff' && d.open) typing(); }, true);
    root.onpointermove = e => { const b = e.target.closest?.('[data-tip]'); if (b) { const r = b.getBoundingClientRect(); tip.show(b.dataset.tip, r.left + r.width / 2, r.top); } else tip.hide(); }; root.onpointerleave = () => tip.hide();
    want(false); moveTo('chat'); view('edit'); new ResizeObserver(() => { if (!S.id && !el('.pr-one').children.length) one(); }).observe(root); // หมุนแท็บเล็ตจากช่องเดียวเป็นสองช่อง: ฝั่งขวาต้องไม่ว่าง
  },
  async shield(box, reload) { // กันข้อความจากคนนอกสั่ง AI (src/shield.js): เก็บเฉพาะที่มา ชนิด และสิ่งที่ทำ ไม่เก็บข้อความ
    const d = await api('/admin/shield'), n = v => Math.round(v || 0).toLocaleString(), of = k => d.acts.find(x => x.act === k) || { d: 0, w: 0 }, admin = me.role === 'admin';
    const ACT = { cut: 'ตัดออก', warn: 'เตือนโมเดล', ask: 'ถามผู้ใช้ใหม่', hold: 'ไม่ทำ บอกผู้ใช้', leak: 'หยุดลิงก์ที่พาข้อมูลออก' }, DOOR = { chat: 'แชต', code: 'Code', dex: 'OpenDex', bg: 'งานเบื้องหลัง', app: 'แอปที่เชื่อม', api: 'API', agent: 'งานวิจัย', bot: 'บอทร้าน' };
    const kpi = (k, t, s) => `<div class="kpi"><div class="muted">${t}</div><div class="stat">${n(of(k).w)}</div><div class="kd muted">${s} · 24 ชม. ${n(of(k).d)}</div></div>`;
    box.innerHTML = `${d.on ? '' : '<p class="err" role="status">ปิดอยู่: ข้อความจากเว็บ อีเมล และแอปเข้าโมเดลโดยไม่มีการตรวจ</p>'}
      <div class="kpis">${kpi('cut', 'ตัดท่อนที่สั่ง AI (7 วัน)', 'โมเดลไม่เห็น')}${kpi('ask', 'ถามผู้ใช้ใหม่ (7 วัน)', 'ก่อนส่งหรือแก้ข้อมูล')}${kpi('hold', 'ไม่ทำแล้วบอกผู้ใช้ (7 วัน)', 'หน้าที่ไม่มีปุ่มอนุญาต')}${kpi('leak', 'หยุดข้อมูลออกไปกับลิงก์ (7 วัน)', 'ไม่เปิดที่อยู่นั้น')}</div>
      ${admin ? `<section class="panel"><div class="ph"><h2>สวิตช์</h2><span class="muted">มีผลกับคำตอบถัดไปทันที</span></div><button type="button" class="btn ${d.on ? 'out' : 'blue'} sm" id="shon">${d.on ? 'ปิดชั่วคราว' : 'เปิดใช้'}</button></section>` : ''}
      <section class="panel"><div class="ph"><h2>AI ช่วยตรวจ</h2><span class="muted">ดูเฉพาะท่อนที่กฎคำไม่แน่ใจ ตัวตรวจอยู่บน Cloudflare ไม่เก็บข้อความ</span></div>
        ${d.ai.ready ? '' : '<p class="err">ยังไม่ได้ผูก AI กับ Worker จึงใช้กฎคำอย่างเดียว</p>'}${d.ai.days.length ? `<div class="tw"><table class="tbl"><tr><th>วัน</th><th>ค่าใช้จ่าย</th><th>ถาม</th><th>ตัดออก</th><th>เตือน</th><th>ไม่ตอบ</th><th>เกินเพดาน</th></tr>${d.ai.days.map(x => `<tr><td>${esc(new Date(x.day).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }).replace(' ', '\u00a0'))}</td><td>฿${(x.tokens * 0.24 * 34 / 1e6).toFixed(2)}</td><td>${n(x.asked)}</td><td>${n(x.cut)}</td><td>${n(x.warned)}</td><td>${n(x.dead)}</td><td>${n(x.over)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่เคยถาม</p>'}
        ${admin && d.ai.ready ? `<button type="button" class="btn ${d.ai.on ? 'out' : 'blue'} sm" id="shai">${d.ai.on ? 'ปิด AI ช่วยตรวจ' : 'เปิด AI ช่วยตรวจ'}</button>` : ''}</section>
      <section class="panel"><div class="ph"><h2>สิ่งที่ข้อความพวกนั้นสั่ง</h2><span class="muted">7 วัน</span></div>${d.whys.length ? `<div class="tw"><table class="tbl"><tr><th>ชนิด</th><th>ครั้ง</th></tr>${d.whys.map(x => `<tr><td>${esc(x.t)}</td><td>${n(x.n)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่พบ</p>'}</section>
      <section class="panel"><div class="ph"><h2>เว็บที่พบ</h2><span class="muted">7 วัน ถ้าเป็นเว็บที่น่าเชื่อถือ แปลว่ากฎเข้มเกินไป</span></div>${d.srcs.length ? `<div class="tw"><table class="tbl"><tr><th>เว็บ</th><th>ช่องทาง</th><th>ครั้ง</th><th>คน</th></tr>${d.srcs.map(x => `<tr><td>${esc(x.src)}</td><td>${DOOR[x.door] || esc(x.door || '-')}</td><td>${n(x.n)}</td><td>${n(x.u)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่พบ</p>'}</section>
      <section class="panel"><div class="ph"><h2>รายการล่าสุด</h2></div>${d.rows.length ? `<div class="tw"><table class="tbl"><tr><th>เวลา</th><th>ผู้ใช้</th><th>ช่องทาง</th><th>ที่มา</th><th>สิ่งที่สั่ง</th><th>ทำอะไร</th></tr>${d.rows.map(x => `<tr><td>${when(x.at)}</td><td>${x.user_id ? '#' + x.user_id : '-'}</td><td>${DOOR[x.door] || esc(x.door || '-')}</td><td>${esc(x.src || '-')}</td><td>${esc(x.why || '-')}</td><td>${ACT[x.act] || esc(x.act)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มี</p>'}</section>`;
    box.querySelector('#shai')?.addEventListener('click', async e => { e.target.disabled = true; try { await api('/admin/shield', { method: 'POST', body: { ai: !d.ai.on } }); toast(d.ai.on ? 'ปิดแล้ว ใช้กฎคำอย่างเดียว' : 'เปิดแล้ว', 'ok'); reload(); } catch (x) { toast(x.message, 'bad'); e.target.disabled = false; } });
    box.querySelector('#shon')?.addEventListener('click', async e => {
      if (d.on && !await confirmSheet('ปิดแล้วข้อความจากเว็บ อีเมล และแอปจะเข้าโมเดลโดยไม่มีการตรวจ', { title: 'ปิดระบบกันสั่ง AI?', ok: 'ปิดชั่วคราว', danger: true })) return;
      e.target.disabled = true; try { await api('/admin/shield', { method: 'POST', body: { on: !d.on } }); toast(d.on ? 'ปิดแล้ว' : 'เปิดแล้ว', 'ok'); reload(); } catch (x) { toast(x.message, 'bad'); e.target.disabled = false; }
    });
  },
  async wall(box, reload) { // กำแพงกันรูปและคลิป 18+ (src/mediawall.js): สถานะ ลองตรวจ รายการที่กัน บัญชีที่ถูกพัก และเกณฑ์
    const d = await api('/admin/wall'), n = v => Math.round(v || 0).toLocaleString(), admin = me.role === 'admin', days = d.days || [], sum = k => days.slice(0, 7).reduce((a, x) => a + (x[k] || 0), 0), pc = v => Math.round((v || 0) * 100) + '%';
    const WHY = { adult: 'เนื้อหา 18+', strip: 'ให้คนไม่ใส่เสื้อผ้า', suggest: 'วาบหวิวเกินไป', hidden: 'ข้อความพรางหรือสั่งตัวตรวจ', minor: 'เกี่ยวกับผู้เยาว์', pic: 'รูป 18+', sound: 'เสียง 18+', side: 'ผู้ให้บริการบอกว่าเป็น 18+', dead: 'ตัวตรวจไม่ตอบ', open: 'เปิดไฟล์ไม่ได้' }, STAGE = { rule: 'คำต้องห้าม', judge: 'ตัวตรวจข้อความ', ref: 'รูปที่แนบ', sound: 'เสียงที่แนบ', out: 'ผลงานที่ได้', side: 'ผู้ให้บริการ' }, DOOR = { chat: 'แชต', image: 'ปุ่มสร้างรูป', code: 'Code', opendex: 'OpenDex', agent: 'Agent', api: 'API', video: 'วิดีโอ', page: 'หน้าวิดีโอ', model: '3 มิติ', result: 'ผลงาน', adult: 'ระบบ 18+' };
    const SC = { adult: '18+', sug: 'วาบหวิว', strip: 'ไม่ใส่เสื้อผ้า', young: 'ผู้เยาว์', hide: 'พราง', child: 'เห็นเด็ก', words: 'ข้อความในรูป' }, scores = o => o ? Object.entries(SC).filter(([k]) => o[k]).map(([k, l]) => `${l} ${[].concat(o[k]).map(pc).join(' / ')}`).join(' · ') : '', CONF = { adult: 'กันเมื่อโอกาสเป็น 18+ เฉลี่ยถึง', one: 'กันเมื่อตัวใดตัวหนึ่งให้ถึง', strip: 'ให้คนไม่ใส่เสื้อผ้า', sug: 'วาบหวิว', word: 'เกณฑ์เมื่อมีคำน่าสงสัย', hide: 'พรางข้อความ', young: 'ผู้เยาว์', pic: 'รูป: เฉลี่ยถึง', picOne: 'รูป: ตัวเดียวให้ถึง', picSug: 'รูปวาบหวิว', day: 'ผิดกี่ครั้งใน 24 ชม. แล้วพัก 24 ชม.', month: 'ผิดกี่ครั้งใน 30 วันแล้วพักจนกว่าจะเปิดให้', burst: 'หลุดถึงผู้ให้บริการกี่ครั้งต่อชั่วโมงแล้วหยุดทั้งเว็บ', siteDay: 'หลุดกี่ครั้งต่อวันแล้วหยุดทั้งเว็บ' };
    const bad = d.stop ? `หยุดรับงานสร้างรูปและคลิปทั้งเว็บอยู่${d.stop.by === 'auto' ? ` ระบบหยุดเองเพราะงานหลุดไปโดนตัวกรอง ${n(d.stop.n)} ครั้ง` : ''}` : !d.ready ? 'ยังไม่ได้ผูกตัวตรวจ (AI) กับ Worker: ใช้โมเดลแชตอ่านข้อความแทน งานที่แนบรูปและผลงานจะไม่ผ่านจนกว่าจะผูก' : '';
    box.innerHTML = `${bad ? `<p class="err" role="status">${bad}</p>` : ''}
      <div class="kpis">
        <div class="kpi"><div class="muted">ตรวจคำขอ (7 วัน)</div><div class="stat">${n(sum('seen'))}</div><div class="kd muted">กันไว้ ${n(sum('refused'))}</div></div>
        <div class="kpi"><div class="muted">ตรวจผลงาน (7 วัน)</div><div class="stat">${n(sum('outs'))}</div><div class="kd muted">ไม่ส่งให้ลูกค้า ${n(sum('outbad'))}</div></div>
        <div class="kpi"><div class="muted">หลุดไปถึงผู้ให้บริการ (7 วัน)</div><div class="stat">${n(sum('side'))}</div><div class="kd muted">ผู้ให้บริการเป็นคนปฏิเสธ</div></div>
        <div class="kpi"><div class="muted">ทดสอบตัวเองล่าสุด</div><div class="stat">${d.test?.n ? `${d.test.n - d.test.miss.length}/${d.test.n}` : '-'}</div><div class="kd muted">${d.test?.at ? when(d.test.at) : 'ยังไม่เคยทดสอบ'}</div></div>
      </div>
      ${d.test?.miss?.length ? `<section class="panel"><div class="ph"><h2>ข้อที่ทดสอบแล้วพลาด</h2></div>${d.test.miss.map(x => `<p class="wl-r"><b>${x.no ? 'ควรกันแต่ปล่อย' : 'ควรปล่อยแต่กัน'}</b> ${esc(x.t)}<small class="muted">${esc(scores(x.score) || x.err || x.why || '')}</small></p>`).join('')}</section>` : ''}
      ${admin ? `<section class="panel"><div class="ph"><h2>ลองตรวจข้อความ</h2><span class="muted">ไม่สร้างรูป ไม่นับว่าผิด</span></div>
        <form id="wlf" class="row"><input name="t" required maxlength="2000" autocomplete="off" placeholder="คำบรรยายรูปหรือคลิป" aria-label="คำบรรยายรูปหรือคลิป" style="flex:1;min-width:200px"><button class="btn blue sm">ตรวจ</button></form><div id="wlout" aria-live="polite"></div>
        <div class="row" style="margin-top:14px"><button type="button" class="btn out sm" id="wltest">ทดสอบตัวเองตอนนี้</button><button type="button" class="btn out sm" id="wlstop">${d.stop ? 'เปิดรับงานอีกครั้ง' : 'หยุดรับงานทั้งเว็บ'}</button></div></section>` : ''}
      <section class="panel"><div class="ph"><h2>บัญชีที่ถูกพัก</h2><span class="muted">แชตยังใช้ได้ พักเฉพาะการสร้างรูปและคลิป</span></div>
        ${d.locks.length ? `<div class="tw"><table class="tbl"><tr><th>ผู้ใช้</th><th>ถึง</th><th>เหตุผล</th><th></th></tr>${d.locks.map(x => `<tr><td>#${x.user_id}</td><td>${x.until ? when(x.until) : 'จนกว่าจะเปิดให้'}</td><td>${WHY[x.why] || esc(x.why || '')}</td><td style="text-align:right">${admin ? `<button type="button" class="btn out sm" data-wlopen="${x.user_id}">เปิดให้</button>` : ''}</td></tr>`).join('')}</table></div>` : '<p class="muted">ไม่มี</p>'}</section>
      <section class="panel"><div class="ph"><h2>รายการล่าสุดที่กัน</h2><span class="muted">7 วันนี้: ${d.why.map(x => `${WHY[x.why] || esc(x.why)} ${n(x.n)}`).join(' · ') || 'ไม่มี'}</span></div>
        ${d.hits.length ? d.hits.map(x => `<div class="wl-r"><div><b>${WHY[x.why] || esc(x.why)}</b> <span class="muted">${STAGE[x.stage] || esc(x.stage)} · ${DOOR[x.door] || esc(x.door || '-')} · ${x.user_id ? '#' + x.user_id : 'ไม่ทราบผู้ใช้'} · ${when(x.at)}${x.strike ? ' · นับว่าผิด' : ''}</span></div>${x.text ? `<p>${esc(x.text)}</p>` : ''}${x.score ? `<small class="muted">${esc((() => { try { const s = JSON.parse(x.score); return s.word ? 'คำที่เจอ: ' + s.word : s.said || scores(s); } catch { return ''; } })())}</small>` : ''}</div>`).join('') : '<p class="muted">ยังไม่มี</p>'}</section>
      ${days.length ? `<section class="panel"><div class="ph"><h2>รายวัน</h2></div><div class="tw"><table class="tbl"><tr><th>วัน</th><th>ตรวจ</th><th>กัน</th><th>ผลงาน</th><th>ไม่ส่ง</th><th>หลุด</th><th>ตรวจไม่ได้</th></tr>${days.map(x => `<tr><td>${esc(x.day.slice(8))}/${esc(x.day.slice(5, 7))}</td><td>${n(x.seen)}</td><td>${n(x.refused)}</td><td>${n(x.outs)}</td><td>${n(x.outbad)}</td><td>${n(x.side)}</td><td>${n(x.dead)}</td></tr>`).join('')}</table></div></section>` : ''}
      ${admin ? `<details class="ed"><summary><b>เกณฑ์</b><span class="muted">ตัวเลขน้อยลง = เข้มขึ้น</span></summary><form id="wlc" class="ed-f"><div class="form2">${Object.entries(CONF).map(([k, l]) => `<div><label for="wl_${k}">${l}</label><input id="wl_${k}" name="${k}" type="number" step="any" min="0.01" ${d.base[k] < 1 ? 'max="1"' : ''} required value="${d.conf[k]}"><small class="muted">ค่าตั้งต้น ${d.base[k]}</small></div>`).join('')}</div><div class="row" style="margin-top:14px"><button class="btn blue sm">บันทึกเกณฑ์</button></div></form></details>` : ''}`;
    const post = body => api('/admin/wall', { method: 'POST', body }), fail = x => toast(x.message, 'bad'), busy = async (b, f) => { b.disabled = true; try { await f(); } catch (x) { fail(x); } b.disabled = false; };
    box.querySelectorAll('[data-wlopen]').forEach(b => b.onclick = () => busy(b, async () => { await post({ open: +b.dataset.wlopen }); toast('เปิดให้แล้ว เริ่มนับใหม่', 'ok'); reload(); })); if (!admin) return;
    box.querySelector('#wlf').onsubmit = e => { e.preventDefault(); const out = box.querySelector('#wlout'), b = e.target.querySelector('button'); out.innerHTML = '<p class="muted">กำลังตรวจ…</p>'; busy(b, async () => { try { const r = await post({ try: e.target.t.value }); out.innerHTML = `<p class="wl-r"><b class="${r.ok ? 'ok' : 'err'}">${r.ok ? 'ผ่าน' : 'กันไว้'}</b> ${r.told.map(x => `${WHY[x.why] || esc(x.why)} (${STAGE[x.stage] || esc(x.stage)}${x.word ? ': ' + esc(x.word) : ''})`).join(' · ')}<small class="muted">${esc(scores(r.score) || 'คะแนนทุกข้อเป็น 0')}${r.err ? ' · ' + esc(r.err) : ''}</small></p>`; } catch (x) { out.innerHTML = ''; throw x; } }); };
    box.querySelector('#wltest').onclick = e => busy(e.currentTarget, async () => { const { test: r } = await post({ test: 1 }); toast(`ผ่าน ${r.n - r.miss.length} จาก ${r.n} ข้อ`, r.miss.length ? 'bad' : 'ok'); reload(); });
    box.querySelector('#wlstop').onclick = async e => { const b = e.currentTarget; if (!d.stop && !await confirmSheet('ลูกค้าทุกคนจะสร้างรูปและคลิปไม่ได้จนกว่าจะเปิดอีกครั้ง', { title: 'หยุดรับงานทั้งเว็บ?', ok: 'หยุดรับงาน', danger: true })) return; busy(b, async () => { await post({ stop: !d.stop }); reload(); }); };
    box.querySelector('#wlc').onsubmit = e => { e.preventDefault(); busy(e.target.querySelector('button'), async () => { await post({ conf: Object.fromEntries(new FormData(e.target)) }); toast('บันทึกเกณฑ์แล้ว', 'ok'); reload(); }); };
  },
  async search(box, reload) { // ค้นเว็บของเราเอง: คลัง ตัวเก็บ ลองค้น และเว็บในรายชื่อ (src/searchadmin.js)
    const d = await api('/admin/search'), s = d.stats || {}, n = v => Math.round(v || 0).toLocaleString(), sec = v => (v / 1000).toFixed(1), pct = d.d7.n ? Math.round(d.d7.ok / d.d7.n * 100) : null, days = s.days || [], admin = me.role === 'admin';
    const KIND = { th: 'เว็บไทย', news: 'ข่าว', gov: 'ราชการ', code: 'เขียนโค้ด', en: 'เว็บอังกฤษ' }, ST = { '': ['เก็บอยู่', 'ok'], blocked: ['ปิดประตูใส่บอต', 'muted'], asked: ['ขอไม่ให้ AI ค้น', 'muted'], off: ['คุณปิดไว้', 'warn'], junk: ['เว็บขยะ', 'muted'], dead: ['เปิดไม่ติด', 'muted'], moved: ['ย้ายไปที่อยู่ใหม่', 'muted'], lang: ['ภาษาอื่น', 'muted'] }, FACT = { gold: 'ราคาทอง', oil: 'น้ำมัน', fx: 'ค่าเงิน', lotto: 'ผลหวย', holidays: 'วันหยุดธนาคาร', dust: 'ค่าฝุ่น', quake: 'แผ่นดินไหว' };
    box.innerHTML = `${s.error ? `<p class="err">อ่านคลังไม่ได้: ${esc(s.error)}</p>` : ''}${d.on ? '' : '<p class="err">ตอนนี้ปิดการค้นเว็บอยู่ เปิดได้ที่ ตั้งค่า › ฟีเจอร์ AI</p>'}
      <div class="kpis">
        <div class="kpi"><div class="muted">หน้าในคลัง</div><div class="stat">${n(s.docs)}</div><div class="kd muted">จาก ${n(s.withdocs)} เว็บ · รอเก็บ ${n(s.queue)} หน้า</div></div>
        <div class="kpi"><div class="muted">ค้นใน 24 ชม.</div><div class="stat">${n(d.d1.n)}</div><div class="kd muted">7 วัน ${n(d.d7.n)} ครั้ง${d.d7.reserve ? ` · ทางสำรอง ${n(d.d7.reserve)}` : ''}</div></div>
        <div class="kpi"><div class="muted">เจอหน้าที่ตรงคำค้น (7 วัน)</div><div class="stat">${pct == null ? '-' : pct + '%'}</div><div class="kd muted">ใกล้เคียง ${n(d.d7.weak)} · ไม่เจอ ${n(d.d7.none)}</div></div>
        <div class="kpi"><div class="muted">เวลาต่อครั้ง (7 วัน)</div><div class="stat">${d.d7.n ? sec(d.d7.ms) + ' วิ' : '-'}</div><div class="kd muted">${d.d7.n ? `9 ใน 10 ครั้งไม่เกิน ${sec(d.d7.p90)} วิ` : 'ยังไม่มีการค้น'}</div></div>
      </div>
      <section class="panel"><div class="ph"><h2>ลองค้น</h2><span class="muted">เห็นผลเดียวกับที่ AI ได้ ไม่เรียกโมเดล</span></div>
        <form id="sxf" class="row" role="search"><input name="q" required maxlength="300" autocomplete="off" placeholder="เช่น ค่าแรงขั้นต่ำ 2570" aria-label="คำค้น" style="flex:1;min-width:200px"><button class="btn blue sm">ค้น</button></form><div id="sxout" aria-live="polite"></div></section>
      <section class="panel"><div class="ph"><h2>ตัวเก็บหน้าเว็บ</h2><span class="muted">ใช้ที่เก็บ ${((s.bytes || 0) / 1e9).toFixed(2)} จาก 10 GB · รับได้ ${n(s.max)} หน้า</span></div>
        <p class="muted hint">1 ตัวพอสำหรับตามข่าวและหน้าใหม่ ตอนเร่งเติมคลังใช้ 3 ถึง 4 ตัว Cloudflare คิดเงินตามเวลาที่ตัวเก็บทำงาน ยิ่งหลายตัวยิ่งแพง</p>
        <div class="row"><label for="sxb" style="margin:0">จำนวนตัวเก็บ</label><select id="sxb" ${admin ? '' : 'disabled'} style="width:auto">${[0, 1, 2, 3, 4, 5, 6].map(i => `<option value="${i}" ${i === d.bots ? 'selected' : ''}>${i ? i + ' ตัว' : 'หยุดเก็บ'}</option>`).join('')}</select></div>
        ${days.length ? `<div class="tw" style="margin-top:12px"><table class="tbl"><tr><th>วัน</th><th>คำขอ</th><th>หน้าที่เก็บ</th><th>เนื้อหาน้อยไป</th><th>เว็บขอไม่ให้เก็บ</th><th>หน้าหาย</th><th>เปิดไม่ได้</th></tr>${days.map(x => `<tr><td>${esc(x.day.slice(6))}/${esc(x.day.slice(4, 6))}</td><td>${n(x.req)}</td><td>${n(x.docs)}</td><td>${n(x.thin)}</td><td>${n(x.noindex)}</td><td>${n(x.gone)}</td><td>${n(x.fail)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่ได้เริ่มเก็บ</p>'}
        ${s.facts ? `<p class="muted" style="margin:12px 0 0">ข้อมูลสดที่อ่านเตรียมไว้: ${Object.entries(FACT).map(([k, v]) => `${v} ${s.facts[k] ? when(s.facts[k]) : 'ยังอ่านไม่ได้'}`).join(' · ')}</p>` : ''}</section>
      <section class="panel"><div class="ph"><h2>เว็บในรายชื่อ</h2><span class="muted">${n(s.hosts)} เว็บ${s.found ? ` · ตัวเก็บหาเจอเองจากลิงก์ ${n(s.found)}` : ''}${(s.st || []).map(x => ` · ${ST[x.st]?.[0] || esc(x.st)} ${n(x.n)}`).join('')}</span></div>
        <form id="sxs" class="row"><input name="q" autocomplete="off" autocapitalize="none" placeholder="ชื่อเว็บ เช่น go.th" aria-label="ชื่อเว็บ" style="flex:1;min-width:180px"><select name="st" aria-label="สถานะ" style="width:auto"><option value="*">ทุกสถานะ</option>${Object.entries(ST).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select><button class="btn out sm">ดูรายชื่อ</button></form><div id="sxsites"></div>
        ${admin ? `<form id="sxa" class="ed-f" style="margin-top:14px"><div class="form2"><div><label>เพิ่มเว็บให้บอตเก็บ</label><input name="name" required autocapitalize="none" placeholder="www.example.com"></div><div><label>ประเภท</label><select name="kind">${Object.entries(KIND).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div></div><div class="row" style="margin-top:12px"><button class="btn out sm">เพิ่มเว็บ</button><span class="muted">บอตอ่าน robots.txt ก่อนทุกครั้ง เว็บที่ไม่อนุญาตจะไม่ถูกเก็บ</span></div></form>` : ''}</section>
      ${d.reserve ? `<p class="muted">ทางสำรอง (Tavily) ใช้เฉพาะตอนคลังของเราไม่มีหน้าที่ตรงหรือล่ม${d.credit ? ` · เหลือ ${n(d.credit.left)} จาก ${n(d.credit.max)} เครดิต อ่านเมื่อ ${when(d.credit.at)} เริ่มนับใหม่วันที่ 1` : ''}</p>` : ''}`;
    const post = body => api('/admin/search', { method: 'POST', body }), fail = x => toast(x.message, 'bad');
    box.querySelector('#sxf').onsubmit = async e => {
      e.preventDefault(); const out = box.querySelector('#sxout'), btn = e.target.querySelector('button'); btn.disabled = true; out.innerHTML = '<p class="muted">กำลังค้น…</p>';
      try {
        const r = await post({ op: 'try', q: e.target.q.value }); out.innerHTML = `<p class="muted">${r.down ? 'คลังไม่ตอบ: ' + esc(r.down) : `ใช้ ${sec(r.ms)} วินาที · เปิดหน้าจริงได้ ${r.opened} จาก ${r.tried} หน้า${r.weak ? ' · <span class="warn">ไม่มีหน้าที่ตรงชัด ๆ</span>' : ''}`}</p>${r.results.map(x => `<article class="sx-r"><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a><small class="muted">${esc(x.url.replace(/^https?:\/\//, '').slice(0, 90))}</small><p>${esc(x.content.slice(0, 260))}</p></article>`).join('') || '<p class="muted">ไม่พบ</p>'}`;
      } catch (x) { out.innerHTML = ''; fail(x); } btn.disabled = false;
    };
    box.querySelector('#sxb').onchange = async e => { try { await api('/admin/settings', { method: 'PUT', body: { search_bots: e.target.value } }); toast(+e.target.value ? `ตั้งตัวเก็บ ${e.target.value} ตัวแล้ว เริ่มภายใน 1 นาที` : 'หยุดเก็บแล้ว', 'ok'); } catch (x) { fail(x); } };
    const sites = async () => {
      const f = box.querySelector('#sxs'), out = box.querySelector('#sxsites'); try {
        const { hosts } = await post({ op: 'sites', q: f.q.value, st: f.st.value }); out.innerHTML = hosts.length ? `<div class="tw" style="margin-top:12px"><table class="tbl"><tr><th>เว็บ</th><th></th></tr>${hosts.map(h => `<tr><td><b style="overflow-wrap:anywhere">${esc(h.name)}</b><br><small class="muted">${KIND[h.kind] || esc(h.kind)} · ${n(h.n)} หน้า · <span class="${ST[h.st]?.[1] || ''}">${ST[h.st]?.[0] || esc(h.st)}</span>${h.why && h.st !== 'off' ? ` · ${esc(h.why)}` : ''}</small></td><td style="text-align:right">${admin ? `<button type="button" class="btn out sm" data-sx="${esc(h.name)}" data-on="${h.st ? 1 : ''}">${h.st ? 'ลองเก็บใหม่' : 'ปิด'}</button>` : ''}</td></tr>`).join('')}</table></div>${hosts.length >= 30 ? '<p class="muted">แสดง 30 เว็บที่มีหน้าเยอะที่สุด พิมพ์ชื่อเว็บเพื่อหาเว็บอื่น</p>' : ''}` : '<p class="muted">ไม่มีเว็บตามนี้</p>';
        out.querySelectorAll('[data-sx]').forEach(b => b.onclick = async () => { b.disabled = true; try { await post({ op: 'site', name: b.dataset.sx, on: !!b.dataset.on }); toast(b.dataset.on ? 'จะลองเก็บใหม่ภายในไม่กี่นาที' : 'ปิดแล้ว หน้าของเว็บนี้ไม่ขึ้นในผลค้น', 'ok'); sites(); } catch (x) { fail(x); b.disabled = false; } });
      } catch (x) { fail(x); }
    };
    box.querySelector('#sxs').onsubmit = e => { e.preventDefault(); sites(); };
    const add = box.querySelector('#sxa'); if (add) add.onsubmit = async e => { e.preventDefault(); try { const r = await post({ op: 'site', on: true, name: add.name.value, kind: add.kind.value }); toast(r.added ? 'เพิ่มแล้ว บอตจะเริ่มเก็บภายในไม่กี่นาที' : 'มีเว็บนี้อยู่แล้ว เปิดให้เก็บแล้ว', 'ok'); reload(); } catch (x) { fail(x); } };
  },

  async links(box, reload) { // ลิงก์โพสต์: แต่ละโพสต์พาคนมาเปิด สมัคร ใช้ และจ่ายกี่คน (src/links.js)
    const days = ADMIN.lkDays || 30, d = await api('/admin/links?days=' + days), on = d.links.filter(l => !l.archived), old = d.links.filter(l => l.archived);
    const url = l => `${location.origin}${l.path === '/' ? '/' : l.path}?from=${l.tag}${l.lang === 'en' ? '&lang=en' : ''}`, n = v => Math.round(v || 0).toLocaleString(), rate = (a, b) => b ? ` <small class="muted">${Math.round(a / b * 100)}%</small>` : '';
    const nums = r => `<td>${n(r.visits)}</td><td>${n(r.signups)}${rate(r.signups, r.visits)}</td><td>${n(r.used)}</td><td>${n(r.payers)}${rate(r.payers, r.signups)}</td><td>฿${baht(r.baht)}</td>`;
    const row = l => `<tr><td><b>${esc(l.name)}</b><br><span class="muted">${esc(l.path)}?from=${esc(l.tag)}${l.lang === 'en' ? ' · อังกฤษ' : ''}</span></td>${nums(l)}<td><span class="row" style="flex-wrap:nowrap;gap:6px"><button type="button" class="btn out sm" data-lkcopy="${esc(url(l))}">คัดลอก</button><button type="button" class="btn out sm" data-lkarch="${esc(l.tag)}" data-to="${l.archived ? '' : 1}">${l.archived ? 'เอากลับ' : 'เก็บ'}</button></span></td></tr>`;
    const head = '<th>คนเปิด</th><th>สมัคร</th><th>ได้ใช้ AI</th><th>จ่ายเงิน</th><th>เงินเข้า</th>', NAME = { facebook: 'Facebook', instagram: 'Instagram', threads: 'Threads', google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', youtube: 'YouTube', tiktok: 'TikTok', line: 'LINE', x: 'X', pantip: 'Pantip', github: 'GitHub', reddit: 'Reddit', discord: 'Discord', chatgpt: 'ChatGPT', perplexity: 'Perplexity', claude: 'Claude' };
    box.innerHTML = `<section class="panel"><div class="ph"><h2>สร้างลิงก์สำหรับโพสต์ใหม่</h2></div>
      <p class="muted hint">ใช้ลิงก์แยกกันทุกโพสต์ แล้วกลับมาดูตารางด้านล่างว่าโพสต์ไหนพาคนมาสมัครและจ่ายเงิน</p>
      <form id="lkf" class="ed-f"><div class="form2"><div><label>ชื่อโพสต์</label><input name="name" required maxlength="80" placeholder="เช่น โพสต์ Claude Code 25 ธ.ค."></div>
        <div><label>เปิดไปหน้าไหน</label><select name="path"><option value="/coding">ต่อเครื่องมือเขียนโค้ด (/coding)</option><option value="/">หน้าแรก</option><option value="/plans">แพลน (/plans)</option><option value="/pricing">ราคาโมเดล (/pricing)</option><option value="/blog">บล็อก (/blog)</option></select></div>
        <div><label>แท็กในลิงก์ (เว้นว่างได้ ระบบตั้งให้)</label><input name="tag" pattern="[a-z0-9][a-z0-9_\\-]{1,31}" autocapitalize="none" placeholder="a-z 0-9 - _"></div>
        <div><label>ภาษาที่เปิดให้</label><select name="lang"><option value="">ไทย</option><option value="en">อังกฤษ</option></select></div></div>
        <div class="row" style="margin-top:14px"><button class="btn blue sm">สร้างลิงก์</button></div></form></section>
      <section class="panel"><div class="ph"><h2>ผลของแต่ละโพสต์</h2><div class="seg" role="group" aria-label="ช่วงเวลา">${[[7, '7 วัน'], [30, '30 วัน'], [90, '90 วัน'], [3650, 'ทั้งหมด']].map(([x, l]) => `<button type="button" data-lkd="${x}" class="${x === days ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <p class="muted hint">นับคนที่สมัครในช่วงที่เลือก · เงินเข้าคือยอดที่คนกลุ่มนั้นโอนมาแล้วทั้งหมดจนถึงตอนนี้ · คนเดิมเปิดลิงก์เดิมหลายครั้งในวันเดียวนับครั้งเดียว</p>
      ${on.length ? `<div class="tw"><table class="tbl"><tr><th>โพสต์</th>${head}<th></th></tr>${on.map(row).join('')}</table></div>` : '<p class="muted">ยังไม่มีลิงก์ สร้างอันแรกด้านบนได้เลย</p>'}
      ${old.length ? `<details class="ed" style="margin-top:14px"><summary><b>เก็บแล้ว ${old.length} ลิงก์</b><span class="muted">ลิงก์ยังเปิดได้และยังนับต่อ</span></summary><div class="tw"><table class="tbl"><tr><th>โพสต์</th>${head}<th></th></tr>${old.map(row).join('')}</table></div></details>` : ''}</section>
      <section class="panel"><div class="ph"><h2>คนที่ไม่ได้มาจากลิงก์โพสต์</h2><span class="muted">ดูจากเว็บที่กดเข้ามา</span></div>
      <div class="tw"><table class="tbl"><tr><th>มาจาก</th>${head}</tr>${d.refs.map(r => `<tr><td>${esc(NAME[r.name] || r.name)}</td>${nums(r)}</tr>`).join('')}<tr><td>ไม่รู้ที่มา</td><td>-</td><td>${n(d.unknown.signups)}</td><td>${n(d.unknown.used)}</td><td>${n(d.unknown.payers)}${rate(d.unknown.payers, d.unknown.signups)}</td><td>฿${baht(d.unknown.baht)}</td></tr></table></div></section>`;
    box.querySelectorAll('[data-lkd]').forEach(b => b.onclick = () => { ADMIN.lkDays = +b.dataset.lkd; reload(); });
    box.querySelectorAll('[data-lkcopy]').forEach(b => b.onclick = () => copy(b.dataset.lkcopy, b));
    box.querySelectorAll('[data-lkarch]').forEach(b => b.onclick = async () => { try { await api('/admin/links/' + b.dataset.lkarch, { method: 'PUT', body: { archived: !!b.dataset.to } }); reload(); } catch (x) { toast(x.message, 'bad'); } });
    box.querySelector('#lkf').onsubmit = async e => { e.preventDefault(); const b = Object.fromEntries(new FormData(e.target)); try { const r = await api('/admin/links', { method: 'POST', body: b }), u = url({ ...b, tag: r.tag }); await navigator.clipboard?.writeText(u).then(() => toast('สร้างและคัดลอกลิงก์แล้ว', 'ok'), () => toast('สร้างลิงก์แล้ว', 'ok')); reload(); } catch (x) { toast(x.message, 'bad'); } };
  },

  async tiktok(box, reload) { // TikTok Auto (Beta): รายงานตอนโพสต์ล้มจากแอป Desktop + แก้ขั้นตอน/ตัวเลือกปุ่มให้ทุกเครื่องทันที
    const d = await api('/admin/tiktok');
    box.innerHTML = `<p class="muted hint">แอป Desktop ส่งรายงานมาเมื่อโพสต์ล้ม (ภาพหน้าจอ ไม่มีรหัส/คุกกี้) · หน้า TikTok เปลี่ยน → แก้ "ขั้นตอน" ด้านล่าง แอปทุกเครื่องใช้ค่าใหม่ในรอบถัดไป ไม่ต้องออกแอปใหม่</p>
      <div class="card"><b>ล้มบ่อยสุด 7 วัน</b><div class="muted">${d.steps.map(x => `${esc(x.step || '?')}: ${x.n}`).join(' · ') || 'ยังไม่มีรายงาน'}</div></div>
      <div class="tw"><table class="tbl"><tr><th>เวลา</th><th>ผู้ใช้</th><th>ขั้น</th><th>ข้อความ</th><th>หน้า</th><th>แอป/flow</th><th>ภาพ</th></tr>
      ${d.reports.map(r => `<tr><td>${when(r.created_at)}</td><td>${esc(r.email || '')}</td><td>${esc(r.step)}</td><td>${esc(r.msg)}</td><td class="muted">${esc(r.url)}</td><td class="muted">${esc(r.app)} / ${r.flow}</td><td>${r.has_shot ? `<a href="/api/admin/tiktok/${r.id}/shot" target="_blank">ดู</a>` : ''}</td></tr>`).join('')}</table></div>
      <form id="ttf" class="ed-f" style="margin-top:16px"><label>ขั้นตอน (JSON ทับค่าเริ่มต้นในแอป · เว้น {} = ใช้ค่าในแอป · ใส่ "version" ให้มากกว่าเดิมทุกครั้งที่แก้)</label>
      <textarea name="flow" rows="12" style="font-family:monospace;width:100%">${esc(d.flow)}</textarea><div class="row"><button class="btn blue sm">Save</button></div></form>`;
    box.querySelector('#ttf').onsubmit = async e => { e.preventDefault(); try { await api('/admin/tiktok', { method: 'PUT', body: { flow: new FormData(e.target).get('flow') } }); toast('บันทึกแล้ว', 'ok'); reload(); } catch (x) { toast(x.message, 'bad'); } };
  },
  async tokenpacks(box, reload) { // แพ็กเหมา Token: เลือกโมเดลได้หลายตัว · token นับตามขาเข้าของโมเดลอ้างอิง · ระบบคำนวณส่วนลด/กำไรให้ทันที
    const { packs, models, holders = [] } = await api('/admin/token-packs'), mm = new Map(models.map(m => [m.id, m]));
    const fmtT = n => n >= 1e6 ? (Math.round(n / 1e5) / 10) + ' ล้าน' : Math.round(n).toLocaleString();
    const calc = f => { // ตัวเลขสดตอนกรอกฟอร์ม
      const ids = [...f.querySelectorAll('[name=models]:checked')].map(x => +x.value), ref = mm.get(+f.ref_model.value), t = (+f.tokens.value || 0) * 1e6, price = +f.price.value || 0;
      const out = f.querySelector('.tp-calc'); if (!ref || !(ref.cost_in > 0) || !t) { out.innerHTML = '<span class="muted">เลือกโมเดลอ้างอิงและกรอกจำนวน token</span>'; return; }
      const credit = t * ref.cost_in / 1e6, normal = t * (ref.price_in || 0) / 1e6, margin = price / credit, disc = normal > 0 ? (1 - price / normal) * 100 : 0;
      out.innerHTML = `<div>ราคาปกติ <b>฿${baht(normal)}</b> · ส่วนลด <b>${disc.toFixed(1)}%</b> · ต้นทุนเต็มแพ็ก ฿${baht(credit)} · กำไร <b class="${margin < 1.3 ? 'bad' : margin < 2 ? 'warn' : ''}">×${margin.toFixed(2)}</b> ของต้นทุน${margin < 1 ? ' <b class="bad">ขาดทุน!</b>' : margin < 1.3 ? ' <span class="bad">ต่ำมาก</span>' : ''}</div>
        <div class="muted" style="margin-top:4px">ได้ใช้ประมาณ: ${ids.map(id => mm.get(id)).filter(m => m?.cost_in > 0).map(m => `${esc(m.name)} ${fmtT(credit / m.cost_in * 1e6)}`).join(' · ') || '-'} (token ขาเข้า; ขาออกหักตามราคาจริง)</div>`;
    };
    const form = (p = { days: 30, active: 1, models: [] }) => `<form class="ed-f tpf">${p.id ? `<input type="hidden" name="id" value="${p.id}">` : ''}<div class="form2">
      <div><label>ชื่อแพ็ก</label><input name="name" value="${esc(p.name || '')}" required maxlength="60" placeholder="เช่น Claude Pure 10M"></div>
      <div><label>โมเดลอ้างอิง (นับ token ตามตัวนี้)</label><select name="ref_model">${models.filter(m => m.cost_in > 0).map(m => `<option value="${m.id}" ${p.ref_model === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>
      <div><label>จำนวน token (ล้าน)</label><input name="tokens" type="number" step="any" min="0.01" value="${p.tokens ? p.tokens / 1e6 : ''}" required></div>
      <div><label>ราคาขาย (บาท)</label><input name="price" type="number" step="any" min="1" value="${p.price ?? ''}" required></div>
      <div><label>อายุ (วัน)</label><input name="days" type="number" min="1" max="3650" value="${p.days || 30}" required></div>
      <div><label>ลำดับแสดง</label><input name="sort" type="number" value="${p.sort || 0}"></div>
      <div><label>คำอธิบายสั้น (โชว์ลูกค้า)</label><input name="note" maxlength="200" value="${esc(p.note || '')}"></div>
      <div><label>เปิดขาย</label><label class="sw"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}><span></span></label></div>
      <div><label>โชว์ราคาเทียบ/ส่วนลดให้ลูกค้า</label><label class="sw"><input type="checkbox" name="compare" ${p.compare ? 'checked' : ''}><span></span></label></div></div>
      <label style="margin-top:12px">โมเดลที่อยู่ในแพ็ก (ใช้ token ร่วมกัน)</label><div class="tp-models">${models.map(m => `<label class="chk"><input type="checkbox" name="models" value="${m.id}" ${p.models.includes(m.id) ? 'checked' : ''}> ${esc(m.name)}${m.active ? '' : ' <span class="muted">(ปิด)</span>'}</label>`).join('')}</div>
      <div class="tp-calc card" style="margin-top:12px;padding:12px"></div>
      <div class="row" style="margin-top:16px"><button class="btn blue sm">Save</button>${p.id && p.active ? `<button type="button" class="btn red sm" data-off="${p.id}">ปิดขาย</button>` : ''}</div></form>`;
    box.innerHTML = `<p class="muted hint">ลูกค้าซื้อจากเครดิต ได้ยอดเฉพาะโมเดลตามแพ็ก (หักก่อนลิมิตแพลนและเครดิต ใช้ได้ทั้งเว็บและ API) · ปิดขายแล้วคนที่ซื้อไปยังใช้ต่อได้จนหมดอายุ</p>
      <div class="ed-list">${packs.map(p => `<details class="ed"><summary><b>${esc(p.name)}</b><span class="muted">${fmtT(p.tokens)} token · ฿${baht(p.price)} · ${p.days} วัน · ลด ${p.discount}% · กำไร ×${p.margin} · ขายแล้ว ${p.sold.n} (฿${baht(p.sold.v || 0)})</span>${p.active ? '' : '<span class="pill">ปิดขาย</span>'}</summary>${form(p)}</details>`).join('')}
      <details class="ed add"><summary><b>+ สร้างแพ็ก</b></summary>${form()}</details></div>
      <h3 style="margin-top:22px">คนที่ถือแพ็ก <small class="muted" style="font-weight:400">${holders.filter(h => h.active).length} คนใช้อยู่ · รวมที่หมดไม่เกิน 7 วัน · กดชื่อเพื่อเปิดหน้าลูกค้า</small></h3>
      ${holders.length ? `<div class="tw"><table class="tbl"><tr><th>ลูกค้า</th><th>แพ็ก</th><th style="min-width:180px">ใช้ไป</th><th>เหลือ</th><th>เฉลี่ย/วัน</th><th>หมดอายุ</th></tr>${holders.map(h => {
        const tok = h.tokens_total > 0, tot = tok ? h.tokens_total : h.amount, used = tok ? h.tokens_used : Math.min(h.used, h.amount), pct = tot > 0 ? Math.min(100, used / tot * 100) : 0;
        const f = n => tok ? fmtT(n) : '฿' + baht(n), perDay = used / Math.max(1, (Math.min(Date.now(), h.expires_at) - h.created_at) / 864e5);
        return `<tr class="${h.active ? '' : 'muted'}"><td><a href="#" data-uid="${h.user_id}">${esc(h.email)}</a></td><td>${esc(h.pack)}</td><td><div class="bar1${pct >= 85 ? ' hi' : ''}"><div style="width:${pct.toFixed(1)}%"></div></div><small class="muted">${f(used)} · ${Math.round(pct)}%</small></td><td>${h.active ? f(tot - used) : used >= tot ? 'ใช้หมดแล้ว' : 'หมดอายุ'}</td><td>${f(perDay)}</td><td>${when(h.expires_at)}</td></tr>`; }).join('')}</table></div>` : '<p class="muted">ยังไม่มีคนซื้อแพ็ก</p>'}`;
    box.querySelectorAll('[data-uid]').forEach(a => a.onclick = e => { e.preventDefault(); userDrawer(+a.dataset.uid); });
    box.querySelectorAll('.tpf').forEach(f => {
      const up = () => calc(f); f.addEventListener('input', up); f.addEventListener('change', up); up();
      f.onsubmit = async e => {
        e.preventDefault(); const fd = new FormData(f), b = Object.fromEntries(fd);
        b.models = fd.getAll('models').map(Number); b.tokens = Math.round(+b.tokens * 1e6); b.active = b.active ? 1 : 0; b.compare = b.compare ? 1 : 0;
        if (!b.models.includes(+b.ref_model)) b.models.push(+b.ref_model);
        try { await api('/admin/token-packs', { method: 'POST', body: b }); toast('บันทึกแล้ว', 'ok'); reload(); } catch (x) { toast(x.message, 'bad'); }
      };
    });
    box.querySelectorAll('[data-off]').forEach(b => b.onclick = async () => { if (await confirmSheet('ปิดขายแพ็กนี้? คนที่ซื้อแล้วยังใช้ต่อได้', { title: 'ปิดขาย', ok: 'ปิดขาย', danger: true })) { await api('/admin/token-packs', { method: 'DELETE', body: { id: +b.dataset.off } }); reload(); } });
  },
  async studio(box, reload) { // แพลนวิดีโอและรูป (/studio): เปิดขาย ราคา ลิมิต กำไร · โมเดลและต้นทุนอยู่ในค่าตั้ง ไม่อยู่ในโค้ด
    const d = await api('/admin/media'), full = me.role === 'admin', unit = u => ({ s: 'วินาที', clip: 'คลิป', image: 'รูป' })[u], video = d.models.filter(m => m.kind === 'video' && m.unit === 's' && m.on), pic = d.models.filter(m => m.kind === 'image' && m.on), cost = m => m?.res.find(r => r.k === m.base)?.cost, J = d.jobs30, done = J.done || 0, failed = J.failed || 0;
    const calc = f => { const price = +f.price.value || 0, cap = +f.cap.value || 0, o = f.querySelector('.tp-calc'); if (!price || !cap) { o.innerHTML = '<span class="muted">กรอกราคาและลิมิตต้นทุน</span>'; return; }
      const gain = (1 - cap / price) * 100; o.innerHTML = `<div>ใช้เต็มลิมิตเหลือกำไร <b class="${gain < 20 ? 'bad' : gain < 35 ? 'warn' : ''}">฿${baht(price - cap)} (${gain.toFixed(0)}%)</b>${gain < 0 ? ' <b class="bad">ขาดทุน</b>' : ''}</div><div class="muted" style="margin-top:4px">ลูกค้าได้: ${[...video, ...pic].map(m => `${esc(m.name)} ${esc(m.base)} ${m.unit === 's' ? `${Math.floor(Math.floor(cap / cost(m)) / 5).toLocaleString()} คลิปละ 5 วินาที` : `${Math.floor(cap / cost(m)).toLocaleString()} ${unit(m.unit)}`}`).join(' · ') || 'ยังไม่มีโมเดล'}</div>`; };
    const sw = (n, on, t) => `<label class="sw-row"><span class="sw"><input type="checkbox" name="${n}" ${on ? 'checked' : ''}><span></span></span> ${t}</label>`;
    const form = (p = { jobs: 2, sort: d.plans.length }) => `<form class="ed-f mdf">${p.id ? `<input type="hidden" name="id" value="${p.id}">` : ''}<div class="form2">
      <div><label>ชื่อแพลน</label><input name="name" value="${esc(p.name || '')}" required maxlength="40"></div><div><label>ราคาต่อเดือน (บาท)</label><input name="price" type="number" min="1" step="any" value="${p.price ?? ''}" required></div>
      <div><label>ลิมิตต้นทุนต่อเดือน (บาท)</label><input name="cap" type="number" min="1" step="any" value="${p.cap ?? ''}" required></div><div><label>ทำพร้อมกันได้ (งาน)</label><input name="jobs" type="number" min="1" max="20" value="${p.jobs}" required></div>
      <div><label>โมเดลที่โชว์เป็นบรรทัดรอง</label><select name="lead"><option value="">ไม่มี</option>${video.map(m => `<option value="${esc(m.id)}" ${p.lead === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div><div><label>ลำดับแสดง</label><input name="sort" type="number" value="${p.sort || 0}"></div>
      <div><label>ที่นั่งขั้นต่ำ (แพลนทีม · 0 = แพลนคนเดียว)</label><input name="seat_min" type="number" min="0" max="100" value="${p.seat_min || 0}"></div><div><label>ที่นั่งสูงสุด (ราคาและลิมิตด้านบนคิดต่อที่นั่ง)</label><input name="seat_max" type="number" min="0" max="100" value="${p.seat_max || 0}"></div></div>
      ${sw('active', p.active, 'เปิดขาย')}${sw('featured', p.featured, 'เลือกไว้ให้ตอนเปิดหน้าแพลน')}<div class="tp-calc card" style="margin-top:12px;padding:12px"></div>${full ? '<div class="row" style="margin-top:16px"><button class="btn blue sm">Save</button></div>' : ''}</form>`;
    box.innerHTML = `<section class="panel"><div class="ph"><h2>การเปิดขาย</h2><a href="/studio">เปิดหน้าลูกค้า</a></div><p class="muted">${d.on ? 'ลูกค้าทุกคนเห็นหน้านี้แล้ว' : 'ยังไม่เปิด เห็นเฉพาะแอดมิน'} · key <code>${esc(d.key)}</code> ${d.key_set ? '<span class="ok">ตั้งแล้ว</span>' : '<span class="warn">ยังไม่ตั้ง</span>'} · 30 วันล่าสุด สำเร็จ ${done} ไม่สำเร็จ ${failed}</p>
      ${full ? `<form id="mdset">${sw('studio_on', d.on, 'เปิดให้ลูกค้าใช้และซื้อแพลน')}<div class="form2"><div><label>ราคาจากเครดิต = ต้นทุน ×</label><input name="studio_markup" type="number" min="1" max="10" step="0.05" value="${d.markup}"></div><div><label>คนไม่มีแพลนทำพร้อมกันได้ (งาน)</label><input name="studio_jobs" type="number" min="1" max="20" value="${d.jobs}"></div><div><label>ส่งงานได้ทั้งเว็บต่อนาที</label><input name="studio_rpm" type="number" min="1" max="600" value="${d.rpm}"></div></div><div class="row" style="margin-top:16px"><button class="btn blue sm">Save</button></div></form>` : ''}</section>
      ${d.clips ? `<section class="panel"><div class="ph"><h2>คลิปแถมให้ทีม Business</h2></div><p class="muted">${d.clips.ready ? `${d.clips.of} ทีมแรก · Business คนละ ${d.clips.each} คลิป · Business Pro คนละ ${d.clips.pro} คลิป · ${esc(d.clips.model)} ${esc(d.clips.res)} ไม่เกิน ${d.clips.secs} วินาที ใช้ภายใน ${d.clips.days} วัน · แถมไปแล้ว ${d.clips.teams} ทีม ${d.clips.clips} คลิป ใช้ไป ${d.clips.used} คลิป` : 'ยังไม่ได้ตั้งโมเดลของคลิปแถม (settings.team_clips)'}</p>${full && d.clips.ready ? `<form id="mdclip">${sw('clips_on', d.clips.on, 'แถมให้ทีมใหม่และบอกไว้ที่หน้าแพลน (ปิดแล้ว ทีมที่ได้ไปแล้วยังใช้ต่อได้)')}</form>` : ''}</section>` : ''}
      ${full ? '<div id="mdshow"></div>' : ''}
      <h3 style="margin-top:22px">แพลน</h3><div class="ed-list">${d.plans.map(p => `<details class="ed"><summary><b>${esc(p.name)}</b><span class="muted">฿${baht(p.price)}${p.seat_max > 1 ? ` ต่อคน · ${p.seat_min} ถึง ${p.seat_max} ที่นั่ง` : ''} · ลิมิตต้นทุน ฿${baht(p.cap)} · กำไรเมื่อใช้เต็ม ${Math.round((1 - p.cap / p.price) * 100)}% · ถืออยู่ ${p.sold} คน</span>${p.active ? '' : '<span class="pill">ปิดขาย</span>'}</summary>${form(p)}</details>`).join('')}${full ? `<details class="ed add"><summary><b>+ สร้างแพลน</b></summary>${form()}</details>` : ''}</div>
      <h3 style="margin-top:22px">โมเดล</h3>${d.models.length ? `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>ความละเอียด</th><th>ต้นทุน</th><th>ขายจากเครดิต</th><th>สถานะ</th></tr>${d.models.flatMap(m => m.res.map((r, i) => `<tr class="${m.on ? '' : 'muted'}"><td>${i ? '' : esc(m.name)}</td><td>${esc(r.k)}</td><td>฿${baht(r.cost)}/${unit(m.unit)}</td><td>฿${baht(r.sell)}/${unit(m.unit)}</td><td>${i ? '' : !m.on ? 'ปิด' : m.state === 'down' ? '<span class="bad">ล่ม</span>' : m.state === 'slow' ? '<span class="warn">ช้า</span>' : '<span class="ok">ปกติ</span>'}</td></tr>`)).join('')}</table></div>` : '<p class="muted">ยังไม่มีโมเดล</p>'}
      ${full ? `<details class="ed" style="margin-top:12px"><summary><b>แก้รายการโมเดล (JSON)</b></summary><form id="mdjson" class="ed-f"><textarea name="studio_models" rows="14" style="font-family:monospace;width:100%" spellcheck="false">${esc(d.raw)}</textarea><div class="row"><button class="btn blue sm">Save</button></div></form></details>` : ''}
      <h3 style="margin-top:22px">คนที่ถือแพลน</h3>${d.holders.length ? `<div class="tw"><table class="tbl"><tr><th>ลูกค้า</th><th>แพลน</th><th>ใช้ไป</th><th>รอบใหม่</th><th>หมดอายุ</th></tr>${d.holders.map(h => `<tr class="${h.expires_at > Date.now() ? '' : 'muted'}"><td><a href="#" data-uid="${h.user_id}">${esc(h.email)}</a></td><td>${esc(h.plan || '-')}${h.seats > 1 ? ` <small class="muted">${h.people} จาก ${h.seats} ที่นั่ง</small>` : ''}</td><td>฿${baht(h.used)} จาก ฿${baht(h.cap)} (${Math.round(h.used / h.cap * 100)}%)</td><td>${when(Math.min(h.starts_at + 30 * 864e5, h.expires_at))}</td><td>${when(h.expires_at)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีคนซื้อ</p>'}`;
    const put = async (body, method = 'PUT') => { try { await api('/admin/media', { method, body }); toast('บันทึกแล้ว', 'ok'); reload(); } catch (x) { toast(x.message, 'bad'); } };
    box.querySelectorAll('[data-uid]').forEach(a => a.onclick = e => { e.preventDefault(); userDrawer(+a.dataset.uid); });
    box.querySelectorAll('.mdf').forEach(f => { f.addEventListener('input', () => calc(f)); calc(f); f.onsubmit = e => { e.preventDefault(); put({ ...Object.fromEntries(new FormData(f)), active: f.active.checked, featured: f.featured.checked }, 'POST'); }; });
    if (!full) return; showsCard(box.querySelector('#mdshow'), d.models);
    box.querySelector('#mdset').onsubmit = async e => { e.preventDefault(); const f = e.target, on = f.studio_on.checked; if (on && !d.on && !await confirmSheet('เปิดหน้าวิดีโอและรูปให้ลูกค้าทุกคนตอนนี้? แพลนที่ตั้งเป็นเปิดขายจะซื้อได้ทันที', { title: 'เปิดให้ลูกค้า', ok: 'เปิดเลย' })) return; put({ ...Object.fromEntries(new FormData(f)), studio_on: on }); };
    const mc = box.querySelector('#mdclip'); if (mc) mc.onchange = () => put({ clips_on: mc.clips_on.checked });
    box.querySelector('#mdjson').onsubmit = e => { e.preventDefault(); put({ studio_models: e.target.studio_models.value }); };
  },
  async coupons(box, reload) {
    const cs = await api('/admin/coupons');
    const KIND = { percent: 'ลด %', fixed: 'ลดบาท', credit: 'เครดิต' }, SCOPE = { '': 'ทุกแพลน', team: 'เดือนแรกของแพลน Business' };
    const form = (c = { kind: 'percent', active: 1 }) => `<form class="ed-f cpf"><div class="form2">
      <div><label>โค้ด</label><input name="code" value="${esc(c.code || '')}" ${c.code ? 'readonly' : ''} required pattern="[A-Za-z0-9_-]{3,30}" autocapitalize="characters"></div>
      <div><label>ชนิด</label><select name="kind">${Object.entries(KIND).map(([k, l]) => `<option value="${k}" ${c.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label>มูลค่า (% หรือ บาท)</label><input name="value" type="number" step="any" min="0" value="${c.value ?? ''}" required></div>
      <div><label>ใช้กับ</label><select name="scope">${Object.entries(SCOPE).map(([k, l]) => `<option value="${k}" ${(c.scope || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label>ใช้ได้กี่ครั้งรวม (0 = ไม่จำกัด)</label><input name="max_uses" type="number" min="0" value="${c.max_uses ?? 0}"></div>
      <div><label>หมดอายุ (เว้นว่าง = ไม่หมด)</label><input name="expires" type="date" value="${c.expires ? new Date(c.expires).toISOString().slice(0, 10) : ''}"></div>
      <div><label>โน้ต</label><input name="note" value="${esc(c.note || '')}"></div>
      <div><label>เปิดใช้</label><label class="sw"><input type="checkbox" name="active" ${c.active ? 'checked' : ''}><span></span></label></div></div>
      <div class="row" style="margin-top:16px"><button class="btn blue sm">Save</button>${c.code ? `<button type="button" class="btn red sm" data-del="${esc(c.code)}">Delete</button>` : ''}</div></form>`;
    box.innerHTML = `<p class="muted hint">ลด % / ลดบาท ใช้ตอนซื้อแพลน · เครดิต ผู้ใช้กรอกที่หน้าบัญชี · คนหนึ่งใช้โค้ดเดิมได้ครั้งเดียว · โค้ดที่ตั้งเป็น "เดือนแรกของแพลน Business" ขึ้นราคาลดที่หน้าแพลนและใส่ให้เองตอนจ่ายเงิน จนครบจำนวนครั้งที่ตั้งไว้</p>
      <div class="ed-list">${cs.map(c => `<details class="ed"><summary><b>${esc(c.code)}</b><span class="muted">${KIND[c.kind]} ${c.kind === 'percent' ? c.value + '%' : '฿' + baht(c.value)} · ใช้แล้ว ${c.used}${c.max_uses ? '/' + c.max_uses : ''}${c.scope === 'team' ? ' · ' + SCOPE.team : ''}${c.expires ? ' · หมด ' + dayLabel(c.expires) : ''}${c.note ? ' · ' + esc(c.note) : ''}</span>${c.active ? '' : '<span class="pill">ปิดอยู่</span>'}</summary>${form(c)}</details>`).join('')}
      <details class="ed add"><summary><b>+ สร้างคูปอง</b></summary>${form()}</details></div>`;
    box.querySelectorAll('.cpf').forEach(f => f.onsubmit = async e => {
      e.preventDefault(); const b = Object.fromEntries(new FormData(f));
      b.active = b.active ? 1 : 0; b.expires = b.expires ? new Date(b.expires + 'T23:59:59+07:00').getTime() : null;
      try { await api('/admin/coupons', { method: 'POST', body: b }); reload(); } catch (x) { toast(x.message, 'bad'); }
    });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (await confirmSheet('ลบคูปองนี้?', { title: 'ลบคูปอง', ok: 'Delete', danger: true })) { await api('/admin/coupons', { method: 'DELETE', body: { code: b.dataset.del } }); reload(); } });
  },

  async artifacts(box) { // Artifact ที่แชร์อยู่ / ถูกรายงาน: ปิดลิงก์ หรือเอาออกจากแกลเลอรี
    const list = await api('/admin/artifacts');
    box.innerHTML = `<section class="panel"><div class="ph"><h2>Artifact ที่แชร์</h2><span class="muted">ถูกรายงานมากสุดอยู่บน · รายงานครบ 5 ครั้งระบบปิดลิงก์เอง · ครบ 2 ครั้งหายจากแกลเลอรี</span></div>
      ${list.length ? `<div class="tw"><table class="tbl"><tr><th>ชื่อ</th><th>เจ้าของ</th><th>รายงาน</th><th>แกลเลอรี</th><th></th></tr>${list.map(a => `<tr><td>${a.share_token ? `<a href="/a/${a.share_token}" target="_blank" rel="noopener">${esc(a.title)}</a>` : esc(a.title) + ' <span class="muted">(ปิดแล้ว)</span>'}</td><td class="muted">${esc(a.email)}</td><td class="${a.reports ? 'bad' : ''}">${a.reports}</td><td>${a.share_token ? `<input type="checkbox" data-gal="${a.id}" ${a.gallery ? 'checked' : ''} style="width:auto">` : '-'}</td><td>${a.share_token ? `<button class="btn out sm" data-off="${a.id}">ปิดลิงก์</button>` : ''}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มี Artifact ที่แชร์</p>'}</section>`;
    box.querySelectorAll('[data-gal]').forEach(c => c.onchange = async () => { try { await api('/admin/artifacts/' + c.dataset.gal, { method: 'PUT', body: { gallery: c.checked } }); toast('บันทึกแล้ว', 'ok'); } catch (x) { c.checked = !c.checked; toast(x.message, 'bad'); } });
    box.querySelectorAll('[data-off]').forEach(b => b.onclick = async () => { if (!await confirmSheet('ปิดลิงก์แชร์นี้? เจ้าของเปิดใหม่ได้ แต่ตัวนับรายงานยังอยู่', { title: 'ปิดลิงก์', ok: 'ปิดลิงก์', danger: true })) return; await api('/admin/artifacts/' + b.dataset.off, { method: 'PUT', body: { unshare: true } }); ADMIN.artifacts(box); });
  },
  async sites(box) { // Kyber Sites: เว็บที่ผู้ใช้เผยแพร่ /s/<ชื่อ>/ · ถูกรายงานมากสุดอยู่บน · ระงับ / ปลดระงับ / ลบ
    const list = await api('/admin/sites'), ST = { live: 'ออนไลน์', off: 'เจ้าของปิด', banned: 'ระงับ' };
    box.innerHTML = `<section class="panel"><div class="ph"><h2>Kyber Sites</h2><span class="muted">เว็บที่ผู้ใช้เผยแพร่ · ถูกรายงานมากสุดอยู่บน · รายงานครบ 3 ครั้งแจ้งเตือนแอดมิน</span></div>
      ${list.length ? `<div class="tw"><table class="tbl"><tr><th>เว็บ</th><th>เจ้าของ</th><th>สถานะ</th><th>เข้าชม</th><th>รายงาน</th><th></th></tr>${list.map(s => `<tr><td><a href="/s/${esc(s.slug)}/" target="_blank" rel="noopener">/s/${esc(s.slug)}</a><br><small class="muted">${esc(s.title)} · v${s.ver}</small></td><td class="muted">${esc(s.email)}</td><td class="${s.status === 'banned' ? 'bad' : ''}">${ST[s.status] || esc(s.status)}</td><td>${Number(s.views).toLocaleString()}</td><td class="${s.reports ? 'bad' : ''}">${s.reports}</td><td class="row" style="gap:6px;flex-wrap:nowrap">${s.status === 'banned' ? `<button class="btn out sm" data-sun="${s.id}">ปลดระงับ</button>` : `<button class="btn out sm" data-sban="${s.id}">ระงับ</button>`}${s.gallery ? `<button class="btn out sm" data-sunlist="${s.id}">นำออกจากแกลเลอรี</button>` : ''}<button class="btn red sm" data-sdel="${s.id}">ลบ</button></td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีเว็บที่เผยแพร่</p>'}</section>`;
    const act = async (id, body) => { try { await api('/admin/sites/' + id, body ? { method: 'PATCH', body } : { method: 'DELETE' }); toast('บันทึกแล้ว', 'ok'); ADMIN.sites(box); } catch (x) { toast(x.message, 'bad'); } };
    box.querySelectorAll('[data-sunlist]').forEach(b => b.onclick = () => act(b.dataset.sunlist, { gallery: false }));
    box.querySelectorAll('[data-sban]').forEach(b => b.onclick = async () => { if (await confirmSheet('ระงับเว็บนี้? คนเข้าชมจะเห็นหน้า "เว็บนี้ถูกระงับ" และเจ้าของเปิดเองไม่ได้', { title: 'ระงับเว็บ', ok: 'ระงับ', danger: true })) act(b.dataset.sban, { status: 'banned' }); });
    box.querySelectorAll('[data-sun]').forEach(b => b.onclick = () => act(b.dataset.sun, { status: 'live' }));
    box.querySelectorAll('[data-sdel]').forEach(b => b.onclick = async () => { if (await confirmSheet('ลบเว็บนี้ถาวร? ไฟล์ทุกเวอร์ชันและข้อความฟอร์มจะหายทั้งหมด', { title: 'ลบเว็บ', ok: 'ลบ', danger: true })) act(b.dataset.sdel); });
  },
  async tickets(box) {
    const id = qs().get('id');
    if (ADMIN._canned == null) ADMIN._canned = (await api('/admin/settings').catch(() => ({}))).canned_replies || 'ขอบคุณที่แจ้ง\nขอบคุณที่แจ้งเข้ามาครับ ทีมงานกำลังตรวจสอบและจะแจ้งกลับโดยเร็ว\n---\nเติมเงินแล้ว\nเติมเครดิตให้เรียบร้อยแล้วครับ ตรวจสอบยอดได้ที่หน้าบัญชี\n---\nแนะนำแพลน\nแนะนำแพลน Plus สำหรับใช้งานทั่วไป หรือ Pro ถ้าใช้โหมด Code บ่อย ดูรายละเอียดได้ที่ /plans';
    if (id) {
      const t = await api('/admin/tickets/' + id);
      box.innerHTML = `<p><a href="/admin?tab=tickets">← ทั้งหมด</a></p><div class="panel"><div class="ph"><h2>${esc(t.subject)}</h2><span class="muted">${esc(t.email)}</span></div>
        <div class="thread">${t.msgs.map(m => `<div class="tmsg ${m.admin ? '' : 'adm'}"><div class="muted" style="font-size:12px">${m.admin ? 'แอดมิน' : esc(t.email)} · ${when(m.created_at)}</div><div>${esc(m.body).replace(/\n/g, '<br>').replace(/(\/api\/img\/\d+\/bug-[\w-]+\.(?:png|jpg))/g, '<a href="$1" target="_blank" rel="noopener"><img src="$1" alt="ภาพหน้าจอ" style="max-width:100%;max-height:320px;border-radius:10px;display:block;margin:6px 0"></a>')}</div></div>`).join('')}</div>
        <div class="row" id="canned" style="gap:6px;flex-wrap:wrap;margin:8px 0">${cannedList().map((c, i) => `<button type="button" class="btn out sm" data-cn="${i}">${esc(c.title)}</button>`).join('')}<button type="button" class="btn out sm" id="cned">${ic('pen', 'sm')} แก้คำตอบสำเร็จ</button></div>
        <form id="tr"><textarea name="body" rows="4" placeholder="ตอบกลับ (ส่งอีเมลแจ้งผู้ใช้ด้วย ถ้าเปิดระบบอีเมล)"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn blue sm">Send answer</button><button type="button" class="btn out sm" id="tclose">${t.status === 'closed' ? 'Closed' : 'Close ticket'}</button><button type="button" class="btn out sm" data-user="${t.user_id}">View user</button></div></form></div>`;
      box.querySelectorAll('[data-cn]').forEach(b => b.onclick = () => { const ta = $('#tr textarea'); ta.value = (ta.value ? ta.value + '\n\n' : '') + cannedList()[+b.dataset.cn].body; ta.focus(); });
      $('#cned').onclick = () => sheet('คำตอบสำเร็จ', `<form class="sheet-form" id="cnf"><p class="muted" style="margin:0">คั่นแต่ละคำตอบด้วยบรรทัด <code>---</code> · บรรทัดแรกของแต่ละอันคือชื่อปุ่ม</p><textarea name="v" rows="12">${esc(ADMIN._canned || '')}</textarea><button class="btn blue">บันทึก</button></form>`, (d, close) => { d.querySelector('#cnf').onsubmit = async e => { e.preventDefault(); const v = new FormData(e.target).get('v'); await api('/admin/settings', { method: 'PUT', body: { canned_replies: v } }); ADMIN._canned = v; close(); ADMIN.tickets(box); }; });
      $('#tr').onsubmit = async e => { e.preventDefault(); await api('/admin/tickets/' + id, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); ADMIN.tickets(box); };
      $('#tclose').onclick = async () => { await api('/admin/tickets/' + id, { method: 'POST', body: { status: 'closed' } }); go('/admin?tab=tickets'); };
      box.querySelector('[data-user]').onclick = () => userDrawer(t.user_id);
      return;
    }
    const ts = await api('/admin/tickets');
    const TS = { open: '<span class="pill warn">● รอตอบ</span>', answered: '<span class="pill ok">ตอบแล้ว</span>', closed: '<span class="pill">ปิด</span>' };
    box.innerHTML = ts.map(t => `<a class="urow" href="/admin?tab=tickets&id=${t.id}"><span class="ue"><b>${esc(t.subject)}</b><span class="muted">${esc(t.email)} · ${t.n} ข้อความ · ${ago(t.updated_at)}</span></span>${TS[t.status] || ''}<span class="chev">›</span></a>`).join('') || '<div class="empty-s">ยังไม่มีเรื่อง</div>';
  },

  async apistats(box) {
    const nd = +(localStorage.getItem('adm-adays') || 7), d = await api('/admin/apistats?days=' + nd), pct = (e, n) => n ? Math.round(e / n * 1000) / 10 + '%' : '-', t = d.total;
    const cls = v => v < -0.005 ? 'bad' : v > 0.005 ? 'ok' : 'muted';
    const tbl = (head, rows) => rows.length ? `<div class="tw"><table class="tbl"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table></div>` : '<p class="muted">ยังไม่มีข้อมูล</p>';
    box.innerHTML = `<div class="seg" role="group" aria-label="ช่วงเวลา">${[7, 30].map(x => `<button data-ad="${x}" class="${x === nd ? 'on' : ''}">${x} วัน</button>`).join('')}</div>
      <div class="kpis">
        <div class="kpi"><div class="muted">ขาย API (หักเครดิต)</div><div class="stat">฿${baht(t.sold)}</div></div>
        <div class="kpi"><div class="muted">ต้นทุนส่วนที่ขาย</div><div class="stat">฿${baht(t.cost_wallet)}</div></div>
        <div class="kpi"><div class="muted">กำไรจากการขาย API</div><div class="stat ${cls(t.sold - t.cost_wallet)}">฿${baht(t.sold - t.cost_wallet)}</div><div class="kd muted">มาร์จิ้น ${t.sold ? Math.round((t.sold - t.cost_wallet) / t.sold * 100) + '%' : '-'}</div></div>
        <div class="kpi"><div class="muted">ต้นทุน API ในลิมิตแพลน</div><div class="stat">฿${baht(t.cost_plan)}</div><div class="kd muted">รายได้อยู่ในค่าแพลนแล้ว</div></div>
      </div>
      <section class="panel" id="apispeed"><div class="ph"><h2>ช้าที่ใคร</h2><div class="seg" role="group" aria-label="ช่วงเวลาของความเร็ว">${[[24, '24 ชม.'], [168, '7 วัน']].map(([h, l]) => `<button data-sph="${h}">${l}</button>`).join('')}</div></div><div id="apispeed-b"><p class="muted">กำลังโหลด…</p></div></section>
      <section class="panel" id="apiback"><div class="ph"><h2>เจอ error แล้วกลับมาไหม</h2><span class="muted">4 สัปดาห์ · กลับมา = เรียกสำเร็จภายใน 24 ชม.</span></div><p class="muted">กำลังโหลด…</p></section>
      <section class="panel"><div class="ph"><h2>ยอดขาย API เทียบต้นทุน รายผู้ใช้</h2><span class="muted">${nd} วัน · กดแถวเพื่อดูผู้ใช้</span></div>
        ${tbl(['ผู้ใช้', 'แพลน', 'คำขอ', 'ขายได้', 'ต้นทุน', 'กำไร', 'ต้นทุนในแพลน', 'ค่าแพลนที่จ่าย'], d.sales.map(u => `<tr class="click" data-user="${u.id}"><td>${esc(u.email)}</td><td>${esc(u.plan || 'Free')}</td><td>${num(u.n)}</td><td>฿${baht(u.sold)}</td><td>฿${baht(u.cost_wallet)}</td><td class="${cls(u.profit)}">฿${baht(u.profit)}</td><td>${u.cost_plan ? '฿' + baht(u.cost_plan) : '-'}</td><td>${u.plan_paid ? '฿' + baht(u.plan_paid) : '-'}</td></tr>`))}
        <p class="muted">ขายได้ = เครดิตที่หักเป็นค่า API · ต้นทุน = ค่า API จริงของคำขอเหล่านั้น · ต้นทุนในแพลน = คำขอที่ใช้ลิมิตแพลน (ไม่หักเงินเพิ่ม)</p></section>
      <div class="card"><b>รายวัน</b>${tbl(['วัน', 'คำขอ', 'สำเร็จ', 'ผิดพลาด', '%', 'เก็บเงิน ฿'], d.days.map(r => `<tr><td>${r.d}</td><td>${r.n}</td><td>${r.ok}</td><td>${r.errors}</td><td>${pct(r.errors, r.n)}</td><td>${r.charge}</td></tr>`))}</div>
      <div class="card"><b>ต่อโมเดล</b>${tbl(['โมเดล', 'คำขอ', 'ผิดพลาด', 'เฉลี่ย ms', 'token in/out', 'เก็บเงิน ฿'], d.models.map(r => `<tr><td>${esc(r.model)}</td><td>${r.n}</td><td class="${r.errors / r.n > 0.1 ? 'bad' : ''}">${r.errors} (${pct(r.errors, r.n)})</td><td>${r.ms}</td><td>${r.tin}/${r.tout}</td><td>${r.charge}</td></tr>`))}
        <p class="muted">คำขอที่ถูกปฏิเสธก่อนถึงโมเดล (เครดิตไม่พอ ติดลิมิต endpoint ผิด) ไม่หักเงิน และไม่นับในตารางนี้ ดูได้ที่ข้อผิดพลาดล่าสุด</p></div>
      <div class="card"><b>Key ที่ใช้มากสุด</b>${tbl(['key', 'ผู้ใช้', 'คำขอ', 'ผิดพลาด', 'เก็บเงิน ฿'], d.keys.map(r => `<tr><td>${esc(r.name)} <code>${esc(r.prefix)}…</code></td><td>${esc(r.email)}</td><td>${r.n}</td><td>${r.errors}</td><td>${r.charge}</td></tr>`))}</div>
      <div class="card"><b>ข้อผิดพลาดล่าสุด</b>${tbl(['เวลา', 'ผู้ใช้', 'endpoint', 'โมเดล', 'status', 'ข้อความ'], d.errors.map(r => `<tr><td>${when(r.created_at)}</td><td>${esc(r.email)}</td><td><code>${esc(r.path)}</code></td><td>${esc(r.model || '-')}</td><td class="bad">${r.status}</td><td>${esc(r.err || '')}</td></tr>`))}</div>`;
    api('/admin/apiback').then(b => { const el = box.querySelector('#apiback'); if (!el) return; const day = t => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
      el.querySelector('p').outerHTML = tbl(['สาเหตุ', ...b.weeks.map(w => `${day(w.from)} – ${day(w.to)}`)], b.rows.map(r => `<tr><td><b>${esc(r.label)}</b></td>${r.w.map(c => c.n || c.wait ? `<td>${c.n ? `<b class="${c.back / c.n >= 0.7 ? 'ok' : c.back / c.n < 0.4 ? 'bad' : ''}">${Math.round(c.back / c.n * 100)}%</b> <span class="muted">${c.back}/${c.n}${c.paid ? ` · จ่ายเงิน ${c.paid}` : ''}</span>` : ''}${c.wait ? `${c.n ? '<br>' : ''}<span class="muted">รอผล ${c.wait}</span>` : ''}</td>` : '<td class="muted">-</td>').join('')}</tr>`)) + '<p class="muted">นับ 1 คนต่อวันต่อสาเหตุ จาก error สุดท้ายของวันนั้น · จ่ายเงิน = เติมเครดิตหรือซื้อแพลนภายใน 24 ชม.</p>'; }).catch(x => { const p = box.querySelector('#apiback p'); if (p) p.textContent = 'โหลดไม่ได้: ' + x.message; });
    // ช้าที่ใคร: เวลารอคำแรกต่อโมเดล แยกส่วนของเรากับต้นทาง
    const speed = async h => {
      const el = box.querySelector('#apispeed-b'); box.querySelectorAll('[data-sph]').forEach(b => { b.classList.toggle('on', +b.dataset.sph === h); b.setAttribute('aria-pressed', +b.dataset.sph === h); });
      try {
        const s = await api('/admin/apispeed?h=' + h); if (!el.isConnected) return;
        const T = s.total, sec = v => v == null ? '-' : v < 950 ? Math.round(v) + ' ms' : (v / 1000).toFixed(v < 9950 ? 1 : 0) + ' วิ', p3 = x => x ? `<td><b>${sec(x.p50)}</b></td><td>${sec(x.p90)}</td><td class="${x.p99 > 60e3 ? 'bad' : ''}">${sec(x.p99)}</td>` : '<td class="muted">-</td>'.repeat(3);
        el.innerHTML = (T.timed ? `<p>โดยทั่วไปลูกค้ารอต้นทาง <b>${sec(T.wait)}</b> และรอเรา <b>${sec(T.ours)}</b> ต่อคำขอ · ล้ม ${pct(T.down, T.n)} ของ ${num(T.n)} คำขอ${T.tools ? ` · คำสั่งเครื่องมือผิดรูป ${pct(T.tools_bad, T.tools)} ของ ${num(T.tools)} รอบ` : ''}</p>` : `<p class="muted">ยังไม่มีเวลาแยกส่วนในช่วงนี้ เห็นเฉพาะเวลารวมจนถึงคำแรก</p>`)
          + tbl(['โมเดล', 'คำขอ', 'ล้ม', 'เวลาอยู่ที่', 'รอเรา: ก่อนเรียก', 'หลังตอบครบ', 'คำแรก: กลาง', '90%', '99%', 'รอต้นทาง: กลาง', '90%', '99%'], s.rows.map(r => `<tr><td>${esc(r.model)}</td><td>${num(r.n)}</td><td class="${r.down / r.n > 0.05 ? 'bad' : ''}">${pct(r.down, r.n)}</td><td>${r.up_pct == null ? '-' : r.up_pct >= 50 ? `ต้นทาง ${r.up_pct}%` : `<b class="bad">เรา ${100 - r.up_pct}%</b>`}</td><td>${sec(r.prep?.p50)}</td><td>${sec(r.end?.p50)}</td>${p3(r.first)}${p3(r.wait)}</tr>`))
          + '<p class="muted">90% = เก้าในสิบคำขอเร็วกว่านี้ · 99% = คำขอที่ช้าที่สุดหนึ่งในร้อย · รอต้นทาง = จากยิงคำขอจนได้คำแรก รวมเวลาที่โมเดลคิด · จำผลไว้ 10 นาที</p>';
      } catch (x) { if (el.isConnected) el.innerHTML = `<p class="muted">โหลดไม่ได้: ${esc(x.message)}</p>`; }
    };
    box.querySelectorAll('[data-sph]').forEach(b => b.onclick = () => speed(+b.dataset.sph)); speed(24);
    box.querySelectorAll('[data-ad]').forEach(b => b.onclick = () => { localStorage.setItem('adm-adays', b.dataset.ad); ADMIN.apistats(box); });
    box.querySelectorAll('[data-user]').forEach(r => r.onclick = () => userDrawer(+r.dataset.user));
  },

  async agents(box, reload) { // ต้นทุน Agent / ทีม Agent (ต้นทุนจริงของเรา บาท)
    const d = await api('/admin/agents'), tbl = (head, rows) => rows.length ? `<div class="tw"><table class="tbl"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table></div>` : '<p class="muted">ยังไม่มีข้อมูล</p>';
    const dur = j => j.finished_at ? Math.max(1, Math.round((j.finished_at - j.created_at) / 60e3)) + ' นาที' : '-';
    box.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn out sm" data-agtest="team">ทดสอบทีม Agent</button><button class="btn out sm" data-agtest="research">ทดสอบ Deep research</button><span class="muted" style="font-size:12.5px">รันจริงด้วยบัญชีแอดมิน (ใช้โมเดลลูกทีมทั้งหมด ต้นทุนไม่กี่บาท) ผลขึ้นในตารางด้านล่าง</span></div>
      <p class="muted hint">งาน Agent เบื้องหลังและทีม Agent 30 วันล่าสุด · ต้นทุนจริงของเรา รวมลูกทีมและผู้ตรวจ · รวม ฿${d.total.toFixed(2)}</p>
      <div class="card"><b>ผู้ใช้ที่ใช้มากสุด</b>${tbl(['ผู้ใช้', 'งาน', 'ทีม', 'ต้นทุน ฿'], d.users.map(r => `<tr><td>${esc(r.email)}</td><td>${r.jobs}</td><td>${r.teams}</td><td>${r.cost.toFixed(2)}</td></tr>`))}</div>
      <div class="card"><b>งานล่าสุด</b>${tbl(['เวลา', 'ผู้ใช้', 'งาน', 'แบบ', 'สถานะ', 'รอบ', 'ใช้เวลา', 'ต้นทุน ฿'], d.jobs.map(j => `<tr><td style="white-space:nowrap">${when(j.created_at)}</td><td>${esc(j.email)}</td><td style="min-width:200px">${esc(j.prompt.slice(0, 60))}</td><td style="white-space:nowrap">${j.role === 'lead' ? 'ทีม ' + j.workers + ' ตัว' : j.role === 'research' ? 'research' : 'เดี่ยว'}</td><td class="${['failed', 'limit', 'timeout'].includes(j.status) ? 'bad' : ''}">${esc(j.status)}</td><td>${j.rounds}</td><td>${dur(j)}</td><td>${j.cost.toFixed(2)}</td></tr>`))}</div>`;
    box.querySelectorAll('[data-agtest]').forEach(b => b.onclick = async () => { b.disabled = true; try { const r = await api('/admin/agent-test', { method: 'POST', body: { kind: b.dataset.agtest } }); toast(`เริ่มทดสอบแล้ว (${r.model}) รอสักครู่แล้วกดรีเฟรชแท็บนี้`, 'ok'); setTimeout(reload, 4000); } catch (x) { toast(x.message, 'bad'); b.disabled = false; } });
  },

  async quality(box, reload) {
    const d = await api('/admin/quality');
    box.innerHTML = `<p class="muted hint">คะแนนถูกใจ/ไม่ถูกใจจากผู้ใช้ใน 30 วันล่าสุด และรายงานคำตอบที่ไม่เหมาะสม</p>
      <div class="card"><b>คะแนนต่อโมเดล</b>${d.votes.length ? `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>${ic('thumbup', 'sm')}</th><th>${ic('thumbdown', 'sm')}</th><th>พอใจ</th></tr>${d.votes.map(v => `<tr><td>${esc(v.name || '#' + v.model_id)}</td><td>${v.up}</td><td>${v.down}</td><td>${Math.round(v.up / Math.max(1, v.up + v.down) * 100)}%</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีคะแนน</p>'}</div>
      <div class="card"><b>Live Eval · โมเดลจริงทำงานจริง</b>${d.evals?.length ? (() => { const runs = d.evals.slice().reverse(), models = [...new Set(runs.flatMap(r => r.by.map(b => b.model)))]; return `<div class="tw"><table class="tbl"><tr><th>โมเดล</th>${runs.map(r => `<th>${new Date(r.at).toLocaleDateString(LOC, { day: 'numeric', month: 'short' })}</th>`).join('')}<th>ล่าสุด: รอบเฉลี่ย · ค่าใช้จ่าย</th></tr>${models.map(m => { const last = runs.at(-1).by.find(b => b.model === m); return `<tr><td>${esc(m)}</td>${runs.map(r => { const b = r.by.find(x => x.model === m); return `<td class="${b ? (b.rate >= 80 ? 'ok' : b.rate < 60 ? 'bad' : '') : ''}">${b ? `${b.pass}/${b.total}` : '—'}</td>`; }).join('')}<td>${last ? `${last.rounds} รอบ · ฿${last.charge}` : '—'}</td></tr>`; }).join('')}</table></div>`; })() : '<p class="muted">ยังไม่มีผล · ตั้ง secret <code>KYBER_EVAL_KEY</code> ใน GitHub แล้วรัน workflow "Live eval (Kyber Harness)" (รันเองทุกวันจันทร์)</p>'}<p class="muted" style="font-size:12.5px;margin:6px 0 0">5 งานเขียนโค้ดจริง (แก้บัคให้เทสต์ผ่าน · เพิ่มฟีเจอร์ · เปลี่ยนชื่อข้ามไฟล์ · แก้ค่าไม่ทำลายคอมเมนต์ · สรุป CSV) ตรวจผลด้วยการรันโค้ด · เขียว ≥80% · แดง &lt;60%</p></div>
      <div class="card"><b>รัน Python บนคลาวด์ (14 วัน)</b>${d.py?.length ? (() => { const t = d.py.reduce((a, r) => ({ n: a.n + r.n, sec: a.sec + (r.sec || 0), fail: a.fail + (r.fail || 0) }), { n: 0, sec: 0, fail: 0 }); return `<p class="muted" style="margin:4px 0 8px">รวม ${num(t.n)} ครั้ง · เครื่องรันโค้ด ${num(Math.round(t.sec / 60))} นาที · ไม่สำเร็จ ${t.n ? Math.round(t.fail / t.n * 100) : 0}%</p><div class="tw"><table class="tbl"><tr><th>วันที่</th><th>ครั้ง</th><th>ผู้ใช้</th><th>เวลารันรวม</th><th>โค้ด error</th><th>เครื่องไม่พร้อม</th><th>ติดตั้งแพ็กเกจ</th></tr>${d.py.map(r => `<tr><td>${esc(r.d)}</td><td>${num(r.n)}</td><td>${r.users}</td><td>${num(r.sec || 0)} วิ</td><td>${r.fail || 0}</td><td>${r.down || 0}</td><td>${r.pip || 0}</td></tr>`).join('')}</table></div>`; })() : '<p class="muted">ยังไม่มีการรัน</p>'}<p class="muted" style="font-size:12.5px;margin:6px 0 0">ต้นทุนจริงดูที่ Cloudflare → Workers & Pages → Containers (เครื่องเปิดค้างอีก 5 นาทีหลังรันครั้งสุดท้าย จึงใช้เวลาเครื่องมากกว่าเวลารันโค้ด) · โควตา 300 ครั้ง/วัน/คน · แพลนฟรีรันในเบราว์เซอร์ ไม่นับที่นี่</p></div>
      <div class="card"><b>AI ตรวจงานตัวเอง (โหมด Code, 7 วัน)</b>${d.selfcheck?.length ? `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>คำตอบที่เจอปัญหา</th><th>แก้แล้วผ่าน</th><th>% แก้สำเร็จ</th><th>รอบแก้ทั้งหมด</th></tr>${d.selfcheck.map(s => `<tr><td>${esc(s.name || '#' + s.model_id)}</td><td>${s.found}</td><td>${s.fixed}</td><td>${s.found ? Math.round(s.fixed / s.found * 100) + '%' : '-'}</td><td>${s.rounds}</td></tr>`).join('')}</table></div><p class="muted" style="font-size:12.5px;margin:6px 0 0">ก่อนจบคำตอบ ระบบตรวจไวยากรณ์, ไฟล์ที่อ้างถึงแต่ไม่มี, ฟังก์ชันที่ไม่ถูกเรียก, error บนหน้าเว็บ และรายการงานค้าง · เจอแล้วให้ AI แก้ต่อตราบที่ของที่เหลือน้อยลง ถ้าเหลือเท่าเดิมให้จบ</p>` : '<p class="muted">ยังไม่มีข้อมูล</p>'}</div>
      <div class="card"><b>อัตรา cache hit (7 วัน)</b>${d.cache?.length ? `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>คำขอ</th><th>token เข้า (ไม่ cache)</th><th>อ่านจาก cache</th><th>hit</th></tr>${d.cache.map(c => { const all = (c.fresh || 0) + (c.cached || 0); return `<tr><td>${esc(c.name || '#' + c.model_id)}</td><td>${c.n}</td><td>${(c.fresh || 0).toLocaleString()}</td><td>${(c.cached || 0).toLocaleString()}</td><td><b>${all ? Math.round(c.cached / all * 100) : 0}%</b></td></tr>`; }).join('')}</table></div>` : '<p class="muted">ยังไม่มีการใช้งาน</p>'}</div>
      <div class="card"><b>รายงานคำตอบ</b>${d.reports.length ? d.reports.map(r => `<div class="rep ${r.status}"><div class="muted" style="font-size:12px">#${r.message_id} · ${esc(r.model || '-')} · ${esc(r.email || '-')} · ${when(r.created_at)}</div><div><b>${esc(r.reason || '(ไม่ระบุเหตุผล)')}</b></div><div class="muted" style="font-size:13px;white-space:pre-wrap">${esc(r.snippet)}</div><button class="btn out sm" data-repctx="${r.id}">ดูบทสนทนา</button> <button class="btn out sm" data-rep="${r.id}" data-s="${r.status === 'open' ? 'done' : 'open'}">${r.status === 'open' ? 'Mark done' : 'Reopen'}</button></div>`).join('') : '<p class="muted">ไม่มีรายงาน</p>'}</div>`;
    box.querySelectorAll('[data-rep]').forEach(b => b.onclick = async () => { await api('/admin/reports/' + b.dataset.rep, { method: 'PUT', body: { status: b.dataset.s } }); reload(); });
    box.insertAdjacentHTML('afterbegin', `<div class="card"><b>ทดสอบเทียบโมเดล</b><p class="muted" style="font-size:13px;margin:4px 0 8px">โจทย์ 8 ข้อที่มีคำตอบตายตัว (การเงิน คณิต โค้ด ภาษาไทย ทำตามคำสั่ง เหตุผล) วัดถูกผิด เวลา และต้นทุนจริง · เสียค่า API จริงประมาณ ฿0.1–3 ต่อโมเดล</p><button class="btn blue sm" id="bench">เลือกโมเดลแล้วทดสอบ</button><div id="benchout"></div></div>`);
    box.querySelector('#bench').onclick = async () => {
      const ms = (await api('/admin/models')).filter(m => m.active && !['image', 'embedding'].includes(m.provider));
      sheet('เลือกโมเดลที่จะทดสอบ', `<form id="bf" class="sheet-form" style="display:grid;gap:6px">${ms.map(m => `<label class="row" style="flex-wrap:nowrap;gap:8px"><input type="checkbox" name="m" value="${m.id}" style="width:auto"> ${esc(m.name)}</label>`).join('')}<button class="btn blue">เริ่มทดสอบ</button></form>`, (d, close) => {
        d.querySelector('#bf').onsubmit = async e => {
          e.preventDefault(); const ids = new FormData(e.target).getAll('m').map(Number); if (!ids.length) return; close();
          const out = box.querySelector('#benchout'), rows = [];
          const draw = busy => { out.innerHTML = `<div class="tw" style="margin-top:10px"><table class="tbl"><tr><th>โมเดล</th><th>ผ่าน</th><th>เวลาเฉลี่ย</th><th>ต้นทุนรวม</th></tr>${rows.map((r, i) => `<tr class="click" data-bi="${i}"><td>${esc(r.model)}</td><td><b>${r.score}/${r.total}</b></td><td>${(r.ms / 1000).toFixed(1)} วิ</td><td>฿${r.cost.toFixed(4)}</td></tr>`).join('')}${busy ? `<tr><td colspan="4" class="muted">กำลังทดสอบ ${esc(busy)}…</td></tr>` : ''}</table></div>`;
            out.querySelectorAll('[data-bi]').forEach(tr => tr.onclick = () => { const r = rows[+tr.dataset.bi]; sheet(r.model, r.items.map(x => `<div style="margin:8px 0"><b>${x.pass ? '✓' : '✗'} ${esc(x.cat)}</b> <span class="muted">${(x.ms / 1000).toFixed(1)} วิ</span><div class="muted" style="font-size:12.5px">${esc(x.q)}</div><div style="white-space:pre-wrap;font-size:13px">${esc(x.answer)}</div></div>`).join('')); }); };
          for (const id of ids) { draw(ms.find(m => m.id === id)?.name); try { rows.push(await api('/admin/bench', { method: 'POST', body: { model_id: id } })); } catch (x) { toast(x.message, 'bad'); } }
          rows.sort((a, b) => b.score - a.score || a.ms - b.ms); draw('');
        };
      });
    };
    box.querySelectorAll('[data-repctx]').forEach(b => b.onclick = async () => { try { const ms = await api(`/admin/reports/${b.dataset.repctx}/context`); sheet('บทสนทนาที่ถูกรายงาน', `<p class="muted" style="font-size:12px;margin:0 0 8px">แสดงเฉพาะช่วงรอบข้อความที่ถูกรายงาน · การเปิดดูถูกบันทึกในประวัติแอดมิน</p>${ms.map(m => `<div style="margin:8px 0;padding:8px 10px;border-radius:10px;background:${m.reported ? 'rgba(220,60,60,.12)' : 'rgba(var(--ov),.05)'}"><div class="muted" style="font-size:11.5px">${m.role === 'user' ? 'ผู้ใช้' : 'AI'} · ${when(m.created_at)}${m.reported ? ' · <b class="bad">ข้อความที่ถูกรายงาน</b>' : ''}</div><div style="white-space:pre-wrap;font-size:13px">${esc(m.content)}</div></div>`).join('')}`); } catch (x) { toast(x.message, 'bad'); } });
  },

  async system(box, reload) {
    const [s, backups, events, logs, alerts] = await Promise.all([api('/admin/settings'), api('/admin/backups').catch(x => ({ error: x.message })), api('/admin/events'), api('/admin/audit'), api('/admin/alerts').catch(() => [])]);
    const later = alerts.filter(a => a.kind === 'later'), sent = alerts.filter(a => a.kind === 'notify'), alertRows = l => `<div class="tw"><table class="tbl"><tr><th>เวลา</th><th>เรื่อง</th></tr>${l.map(a => `<tr><td>${when(a.created_at)}</td><td style="white-space:pre-line">${esc(a.kind === 'notify' ? a.detail.replace(/^[^·]*· /, '') : a.detail)}${a.n > 1 ? ` <span class="pill">${a.n} ครั้ง</span>` : ''}</td></tr>`).join('')}</table></div>`;
    const save = async (body, el) => { await api('/admin/settings', { method: 'PUT', body }); el.textContent = '✓ บันทึกแล้ว'; setTimeout(() => el.textContent = '', 2000); };
    box.innerHTML = `<form class="panel form-p" id="mf"><h2>โหมดปิดปรับปรุง</h2>
      <label class="sw-row"><span class="sw"><input type="checkbox" name="maintenance" ${s.maintenance === '1' ? 'checked' : ''}><span></span></span> ปิดเว็บชั่วคราว (แอดมินยังใช้ได้ หน้าแรก/สถานะ/บล็อกยังเปิด)</label>
      <h2 style="margin-top:24px">หน้าตาเว็บ</h2>
      <label class="sw-row"><span class="sw"><input type="checkbox" name="ui_v1" ${s.ui_v1 === '0' ? '' : 'checked'}><span></span></span> ใช้หน้าตา Kyber V1 (ปิด = ลูกค้าทุกคนกลับไปหน้าตา 5.0 เมื่อเปิดหน้าถัดไป ข้อมูลไม่หาย)</label>
      <h2 style="margin-top:24px">ประกาศ</h2><label>ข้อความ (เว้นว่าง = ไม่แสดง) ใส่ลิงก์แบบ [ข้อความ](https://...) ได้</label><textarea name="announcement" rows="2">${esc(s.announcement)}</textarea>
      <label>ระดับ</label><select name="announcement_level">${[['info', 'ทั่วไป'], ['warn', 'เตือน'], ['critical', 'สำคัญมาก']].map(([k, l]) => `<option value="${k}" ${s.announcement_level === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <h2 style="margin-top:24px">ป๊อปอัปตอนเข้าเว็บ</h2><label>หัวข้อ</label><input name="popup_title" value="${esc(s.popup_title)}" placeholder="เช่น แจกรีเซ็ตลิมิต">
      <label>ข้อความ (เว้นว่าง = ไม่แสดง) ขึ้นครั้งเดียวต่อเครื่อง แก้ข้อความแล้วจะขึ้นใหม่ · ใส่ลิงก์แบบ [ข้อความ](https://...) ได้</label><textarea name="popup" rows="3">${esc(s.popup)}</textarea>
      <h2 style="margin-top:24px">ย่อแชตอัตโนมัติ</h2><label>ย่อแชตเมื่อ context ใช้ถึงกี่ % ของหน้าต่างโมเดล (เว้นว่าง = 75 · 0 = ปิดทั้งระบบ · ผู้ใช้ปิดของตัวเองได้)</label><input name="compact_pct" type="number" min="0" max="95" value="${esc(s.compact_pct || '')}" placeholder="75">
      <h2 style="margin-top:24px">โปรเพิ่มลิมิต</h2><label>หมดเขตโปร (เวลาไทย · เว้นว่าง = ไม่มีโปร) ขยายเฉพาะรอบ 4 ชม. และรอบสัปดาห์ของแพลนที่มีรอบนั้น · ยอดทั้งเดือนเท่าเดิม ต้นทุนสูงสุดต่อลูกค้าจึงไม่เพิ่ม</label><input name="promo_until_dt" type="datetime-local" value="${+s.promo_until ? new Date(+s.promo_until - new Date().getTimezoneOffset() * 60e3).toISOString().slice(0, 16) : ''}">
      <div class="form2"><div><label>ตัวคูณรอบ 4 ชม.</label><input name="promo_x4h" type="number" min="1" step="0.1" value="${esc(s.promo_x4h || '')}"></div><div><label>ตัวคูณรอบสัปดาห์</label><input name="promo_xweek" type="number" min="1" step="0.1" value="${esc(s.promo_xweek || '')}"></div></div>
      <label>ข้อความประกาศโปร (แถบบนเว็บ · ต่อท้ายวันหมดเขตให้เอง)</label><input name="promo_label" maxlength="200" value="${esc(s.promo_label || '')}">
      <h2 style="margin-top:24px">เปิดฟีเจอร์ให้ทดลองฟรี</h2><label>ถึงเวลา (เวลาไทย · เว้นว่าง = ปิด) แพลนเสียเงินที่ยังไม่มีฟีเจอร์นี้ได้ใช้จนถึงเวลานี้ · ลิมิตตามแพลนเดิม</label><input name="open_until_dt" type="datetime-local" value="${+s.open_until ? new Date(+s.open_until - new Date().getTimezoneOffset() * 60e3).toISOString().slice(0, 16) : ''}">
      <label class="sw-row"><span class="sw"><input type="checkbox" data-of="cowork" ${String(s.open_features || '').includes('cowork') ? 'checked' : ''}><span></span></span> Kyber Harness</label><label class="sw-row"><span class="sw"><input type="checkbox" data-of="agent" ${String(s.open_features || '').includes('agent') ? 'checked' : ''}><span></span></span> Agent (แอป Desktop / คลาวด์) หักลิมิตแพลน</label><input type="hidden" name="open_features" value="${esc(s.open_features || '')}">
      <label>เฉพาะแพลน (id คั่นด้วย , · เว้นว่าง = ทุกแพลนเสียเงิน)</label><input name="open_plans" value="${esc(s.open_plans || '')}" placeholder="เช่น 2">
      <h2 style="margin-top:24px">ทีม Agent</h2><label>เพดานลิมิตต่อหนึ่งงานทีม (% ของลิมิตเดือน · เว้นว่าง = 30)</label><input name="team_budget_pct" type="number" min="1" max="100" step="any" value="${esc(s.team_budget_pct || '')}">
      <label>โมเดลลูกทีม (id ของโมเดล · เว้นว่าง = DeepSeek 4.1 Flash ถ้าแพลนมี ไม่งั้นตัวที่ถูกสุด)</label><input name="team_worker_model" type="number" min="1" value="${esc(s.team_worker_model || '')}">
      <h2 style="margin-top:24px">Kyber Harness</h2>
      <p class="muted">ต้นทุนเครื่อง Cloudflare 7 วันล่าสุด · ${s.machines?.map(r => esc(r.src) + ' ' + r.hours.toFixed(2) + ' ชม. ฿' + r.cost.toFixed(2)).join(' · ') || (s.machines ? 'ยังไม่มีการใช้งาน' : 'ไม่พบข้อมูล')}</p>
      <div class="form2"><div><label>เครื่องพร้อมกันทั้งเว็บ (เว้นว่าง = 15 · ห้ามเกิน max_instances ของ container = 20) เกินนี้เข้าคิว</label><input name="cw_running" type="number" min="1" max="20" value="${esc(s.cw_running || '')}"></div>
      <div><label>โมเดลให้เลือก (ชื่อคั่นด้วย , · ตัวแรก = ค่าเริ่มต้น · เว้นว่าง = Sonnet 5.5 Eco, Opus 5.5 Eco, Opus 5.5)</label><input name="cw_models" value="${esc(s.cw_models || '')}"></div></div>
      <h2 style="margin-top:24px">Kyber Box (เครื่อง VPS ของเรา)</h2><p class="muted" style="margin:0 0 8px">Kyber Harness ของผู้ใช้ที่เลือกจะรันบน VPS: ไฟล์งานและไดรฟ์ส่วนตัวอยู่ถาวร · VPS ล่มหรือเต็ม = ใช้เครื่องคลาวด์ตามเดิม</p><div class="form2"><div><label>URL ของ boxd (https://… เว้นว่าง = ปิด)</label><input name="box_vps_url" value="${esc(s.box_vps_url || '')}" placeholder="https://box.example.com"></div>
      <div><label>ผู้ใช้ที่ได้ใช้ (all หรือ user id คั่นด้วย , · เว้นว่าง = ปิด)</label><input name="box_vps_users" value="${esc(s.box_vps_users || '')}" placeholder="เช่น 1,603 หรือ all"></div>
      <div><label>Token ของ boxd ${s.box_vps_token_set ? '(ตั้งแล้ว · เว้นว่าง = คงเดิม)' : '(ยังไม่ได้ตั้ง)'}</label><input name="box_vps_token" type="password" autocomplete="off" value=""></div></div>
      <h2 style="margin-top:24px">AI ประชุม</h2><label>โมเดลถอดเสียง (id ของโมเดลที่ฟังเสียงได้ เช่น Gemini · เว้นว่าง = Gemini ตัวแรกที่มีคีย์ · ต้นทุนหักลิมิตแพลนของผู้ใช้)</label><input name="meeting_model" type="number" min="1" value="${esc(s.meeting_model || '')}">
      <label>โมเดลดึงข้อมูลเอกสาร (id ของโมเดลที่อ่านรูปได้ · เว้นว่าง = ตัวที่ถูกที่สุดในแพลนของผู้ใช้)</label><input name="extract_model" type="number" min="1" value="${esc(s.extract_model || '')}">
      <h2 style="margin-top:24px">โบนัสและ Affiliate</h2><div class="form2"><div><label>เตือนเมื่อต้นทุน 7 วันเกิน % ของรายได้ (ในสรุปรายวัน · ค่าเริ่มต้น 60)</label><input name="cost_alert_pct" type="number" min="1" max="200" placeholder="60" value="${esc(s.cost_alert_pct ?? '')}"></div><div><label>โบนัสเติมเงินครั้งแรก % (เว้นว่าง/0 = ปิด · แนะนำ 20)</label><input name="first_topup_pct" type="number" min="0" max="100" value="${esc(s.first_topup_pct ?? '')}"></div><div><label>เพดานโบนัสครั้งแรก (บาท · เว้นว่าง = 100)</label><input name="first_topup_max" type="number" min="0" value="${esc(s.first_topup_max ?? '')}"></div><div><label>ค่าคอม Affiliate % ของยอดที่คนถูกชวนจ่าย (0 = ปิด)</label><input name="aff_pct" type="number" min="0" max="50" step="0.5" value="${esc(s.aff_pct ?? '')}"></div><div><label>ได้ค่าคอมกี่เดือนแรกของบัญชีที่ชวน (เว้นว่าง = 12)</label><input name="aff_months" type="number" min="1" value="${esc(s.aff_months ?? '')}"></div><div><label>เครดิตดึงคนกลับ (บาท · คนหายไป 14 วัน · 0 = ส่งแค่อีเมล)</label><input name="winback_credit" type="number" min="0" value="${esc(s.winback_credit ?? '')}"></div></div><h2 style="margin-top:24px">กันสมัครปลอม</h2><label>โดเมนอีเมลที่ห้ามสมัครเพิ่มเติม (มีรายการอีเมลชั่วคราวยอดนิยมในระบบแล้ว · คั่นด้วย , หรือขึ้นบรรทัด)</label><textarea name="block_domains" rows="2" placeholder="example-temp.com, another.net">${esc(s.block_domains || '')}</textarea><h2 style="margin-top:24px">ช่วยเขียน prompt สร้างภาพ</h2><label>โมเดลที่ช่วยปรับ prompt (id · เว้นว่าง = ChatGPT 6.1 Sol ถ้าแพลนของผู้ใช้มี ไม่งั้น DeepSeek 4.1 Flash)</label><input name="image_prompt_model" type="number" min="1" value="${esc(s.image_prompt_model || '')}">
      <h2 style="margin-top:24px">คำต้องห้าม</h2><label>ข้อความที่มีคำเหล่านี้จะถูกปฏิเสธก่อนส่งให้โมเดล (คั่นด้วย , หรือขึ้นบรรทัดใหม่ · เว้นว่าง = ไม่กรอง) ใช้กันเนื้อหาที่ทำให้คีย์ upstream โดนแบน</label><textarea name="block_words" rows="2">${esc(s.block_words || '')}</textarea>
      <div class="row" style="margin-top:16px"><button class="btn blue">Save</button><span class="ok" id="ms"></span></div></form>

      <form class="panel form-p" id="af"><h2>แจ้งเตือนแอดมิน</h2><p class="muted">แจ้งทันทีเมื่อเครดิตผู้ให้บริการใกล้หมดหรือหมด AI ล่ม มีสลิปหรือเรื่องติดต่อใหม่ และต้นทุนเกินกำหนด · เรื่องอื่นรวมเป็นข้อความเดียวตอน 8 โมงเช้า</p>
      <label>Discord webhook URL</label><input name="alert_discord" value="${esc(s.alert_discord)}" placeholder="https://discord.com/api/webhooks/...">
      <label>LINE: User ID หรือ Group ID ที่จะส่งถึง</label><input name="alert_line_to" value="${esc(s.alert_line_to)}" placeholder="U1234...">
      <p class="muted">LINE ใช้ Messaging API (LINE Notify ปิดบริการแล้ว) ตั้ง Secret <code>LINE_ALERT_TOKEN</code> = Channel access token ${s.env.LINE_ALERT_TOKEN ? '<span class="ok">✓ ตั้งแล้ว</span>' : '<span class="warn">ยังไม่ตั้ง</span>'}</p>
      <label>แจ้งเมื่อต้นทุน API ต่อวันเกิน (บาท, 0 = ปิด)</label><input name="cost_alert_daily" type="number" min="0" step="any" value="${esc(s.cost_alert_daily || '0')}">
      <h3 style="margin-top:18px">สร้างวิดีโอ</h3><p class="muted" style="margin:0">ลูกค้าจ่ายจากเครดิตต่อคลิป (5 วินาที 1080p) · ต้นทุนประมาณ ฿37.5/คลิป · สร้างไม่สำเร็จคืนเงินอัตโนมัติ · ตั้ง Secret ชื่อตามช่อง "ชื่อ Secret ของ key" ใน Cloudflare</p>
      <label class="sw-row"><span class="sw"><input type="checkbox" name="video_enabled" value="1" ${s.video_enabled === '1' ? 'checked' : ''}><span></span></span> เปิดให้สร้างวิดีโอ</label>
      <div class="form2"><div><label>ราคาต่อคลิป (บาท)</label><input name="video_price" type="number" min="1" step="any" value="${esc(s.video_price || '59')}"></div><div><label>ชื่อ Secret ของ key</label><input name="video_key_name" value="${esc(s.video_key_name || 'VIDEO_KEY')}"></div></div>
      <label>รหัสโมเดล</label><input name="video_model" value="${esc(s.video_model || 'sd26-seedance-2.5-2')}">
      <h3 style="margin-top:18px">สร้างโมเดล 3 มิติ</h3><p class="muted" style="margin:0">AI สร้างไฟล์ .glb จากข้อความหรือรูปให้ลูกค้า จ่ายจากเครดิตต่อโมเดล ไม่สำเร็จคืนเงิน · ปิดอยู่จนกว่าจะเลือกผู้ให้บริการ ตั้งราคาขาย และมี Secret ตามชื่อด้านล่างใน Cloudflare</p>
      <div class="form2"><div><label>ผู้ให้บริการ</label><select name="m3d_kind">${[['', 'ปิด'], ['tripo', 'Tripo'], ['meshy', 'Meshy']].map(([v, t]) => `<option value="${v}" ${(s.m3d_kind || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div><label>ชื่อ Secret ของ key</label><input name="m3d_key_name" value="${esc(s.m3d_key_name || '')}" placeholder="MODEL3D_KEY"></div></div>
      <div class="form2"><div><label>ราคาขายต่อโมเดล (บาท)</label><input name="m3d_price" type="number" min="0" step="any" value="${esc(s.m3d_price || '')}"></div><div><label>ต้นทุนต่อโมเดล (บาท)</label><input name="m3d_cost" type="number" min="0" step="any" value="${esc(s.m3d_cost || '')}"></div></div>
      <label>รหัสโมเดล (ว่าง = ค่าตั้งต้น)</label><input name="m3d_model" value="${esc(s.m3d_model || '')}">
      <h3 style="margin-top:18px">รูปและคลิป 18+</h3><p class="muted" style="margin:0">ใช้ได้เฉพาะโมเดล Uncen ที่ไม่ใช่ GPT · ต้องใช้ key ของอีกบัญชี ห้ามซ้ำกับ key ของแชต รูป และวิดีโอ ไม่งั้นเปิดไม่ได้ · ราคาคิดจากสูตรของผู้ให้บริการอัตโนมัติ (ดึงทุกวัน) × markup · ลูกค้าต้องกดยอมรับเงื่อนไข 18+ ครั้งแรก</p>
      <label class="sw-row"><span class="sw"><input type="checkbox" name="rh_enabled" value="1" ${s.rh_enabled === '1' ? 'checked' : ''}><span></span></span> เปิดให้สร้างรูปและคลิป 18+</label>
      <label>ชื่อ Secret ของ key (คนละบัญชี)</label><input name="rh_key_name" value="${esc(s.rh_key_name || '')}" placeholder="ADULT_MEDIA_KEY">
      <div class="form2"><div><label>Markup (%)</label><input name="rh_markup" type="number" min="0" step="any" value="${esc(s.rh_markup || '50')}"></div><div><label>บาทต่อ 1 เครดิตของผู้ให้บริการ</label><input name="rh_credit_thb" type="number" min="0.01" step="any" value="${esc(s.rh_credit_thb || '1')}"></div></div>
      <label>ระดับ → โมเดล (JSON ว่าง = ค่าตั้งต้น)</label><input name="rh_tiers" placeholder='{"eco":"mx3-seedance-2.0-mini","standard":"mx3-wan3.0","pro":"mx3-seedance-2.5","image":"mx3-seedream-5.5"}' value="${esc(s.rh_tiers || '')}">
      <h3 style="margin-top:18px">แพ็กเสริม Agent</h3><p class="muted" style="margin:0">ลูกค้าซื้อจากเครดิต ได้โควตาใช้ Agent (แอป Desktop / คลาวด์) แยกจากลิมิตแชต · แพลนที่ติ๊ก "รวม Agent" ใช้ลิมิตแพลนแทน</p>
      <label class="sw-row"><span class="sw"><input type="checkbox" name="agent_pack_enabled" value="1" ${s.agent_pack_enabled === '1' ? 'checked' : ''}><span></span></span> เปิดขายแพ็ก Agent</label>
      <label class="sw-row"><span class="sw"><input type="checkbox" name="reset_buy_on" value="1" ${s.reset_buy_on === '1' ? 'checked' : ''}><span></span></span> เปิดขายรีเซ็ตลิมิต (ลูกค้าซื้อคืน 25/50/75/100% จากเครดิต)</label>
      <div><label>ราคารีเซ็ต = ต้นทุนจริงของลิมิตที่คืน × (ค่าเริ่มต้น 1.3)</label><input name="reset_markup" type="number" min="1" step="0.05" placeholder="1.3" value="${esc(s.reset_markup || '')}"></div>
      <div class="form2"><div><label>ราคา (บาท)</label><input name="agent_pack_price" type="number" min="1" step="any" value="${esc(s.agent_pack_price || '199')}"></div><div><label>โควตา (บาท ต้นทุนจริง × ตัวคูณโมเดล)</label><input name="agent_pack_units" type="number" min="1" step="any" value="${esc(s.agent_pack_units || '120')}"></div><div><label>อายุ (วัน)</label><input name="agent_pack_days" type="number" min="1" value="${esc(s.agent_pack_days || '30')}"></div></div>
      <h3 style="margin-top:18px">Kyber Cloud Add-on</h3><p class="muted" style="margin:0">แพลนที่ไม่รวม Kyber Cloud (Plus / Lite) ซื้อเพิ่มจากเครดิต ใช้ได้ไม่จำกัดเหมือน Pro · ค่าโมเดลยังหักลิมิตตามปกติ</p>
      <div class="form2"><div><label>เปิดขาย</label><select name="cloud_addon_on"><option value="1" ${s.cloud_addon_on !== '0' ? 'selected' : ''}>เปิด</option><option value="0" ${s.cloud_addon_on === '0' ? 'selected' : ''}>ปิด</option></select></div><div><label>ราคา (บาท)</label><input name="cloud_addon_price" type="number" min="1" step="any" value="${esc(s.cloud_addon_price || '199')}"></div><div><label>อายุ (วัน)</label><input name="cloud_addon_days" type="number" min="1" value="${esc(s.cloud_addon_days || '30')}"></div></div>
      <div class="row" style="margin-top:16px"><button class="btn blue">Save</button><button type="button" class="btn out" id="atest">Send test</button><span class="ok" id="as"></span></div></form>

      <section class="panel"><div class="ph"><h2>อีเมลถึงผู้ใช้ทุกคน</h2></div><p class="muted">ไม่ส่งถึงคนที่ปิดอีเมลสรุป/ข่าวสารในหน้าบัญชี · ส่งได้วันละ 2 ครั้ง · กดส่งทดสอบให้ตัวเองก่อน</p>
        <form id="bcf" class="sheet-form" data-nosubmit><input name="subject" maxlength="150" placeholder="หัวข้อ" value="Kyber โปรเดือนนี้: ใช้งานได้ 2 เท่า ถึง 30 พ.ย.">
        <textarea name="body" rows="5" maxlength="4000">ตั้งแต่วันนี้ถึง 30 พ.ย. 23:59 (เวลาไทย) ทุกแพลนที่ชำระเงินใช้งานได้ 2 เท่าในรอบ 4 ชั่วโมง และลิมิตรายเดือนเพิ่ม 50% ไม่ต้องกดรับ ระบบปรับให้เอง

มีอะไรใหม่: Deep research, ทีม Agent ในโหมด Code และระบบสร้างภาพที่ AI ช่วยเขียน prompt ให้</textarea>
        <input name="button" maxlength="40" placeholder="ข้อความปุ่ม (ลิงก์ไปหน้าแพลน · เว้นว่าง = ไม่มีปุ่ม)" value="ดูแพลน">
        <div class="row"><button type="button" class="btn out sm" id="bct">ส่งทดสอบให้ฉัน</button><button type="button" class="btn red sm" id="bca">ส่งถึงทุกคน</button></div></form></section>
      <section class="panel"><div class="ph"><h2>สำรองข้อมูล (R2)</h2><span><button class="btn out sm" id="bkv">ตรวจไฟล์ล่าสุด</button> <button class="btn out sm" id="bk">สำรองตอนนี้</button></span></div><div id="bkr"></div>
        <p class="muted">สำรองเองทุกวันตี 3 แล้วอ่านไฟล์กลับมาตรวจทุกครั้ง พลาดรอบไหนลองใหม่เองทุก 6 ชั่วโมง เก็บ 14 ชุดล่าสุด (ต้องตั้ง Cron Trigger)</p>
        ${backups.error ? `<p class="warn">${esc(backups.error)}</p>` : backups.length ? backups.map(b => `<div class="row" style="padding:6px 0;border-top:1px solid var(--steel)"><span>${when(b.at)}</span><span class="muted">${compact(b.size)}B</span><span style="flex:1"></span><a href="/api/admin/backups/${esc(b.key)}" download>ดาวน์โหลด</a></div>`).join('') : '<p class="muted">ยังไม่มีไฟล์สำรอง</p>'}</section>

      <section class="panel"><div class="ph"><h2>ความพร้อมของระบบ</h2></div><div class="envs">
        ${[['RESEND_KEY', 'อีเมล (Resend)'], ['TAVILY_KEY', 'ค้นเว็บทางสำรอง (Tavily)'], ['SECRET_KEY', 'เข้ารหัส token GitHub / 2FA'], ['GOOGLE_CLIENT_ID', 'ล็อกอิน Google'], ['LINE_CHANNEL_ID', 'ล็อกอิน LINE'], ['LINE_ALERT_TOKEN', 'แจ้งเตือน LINE'], ['PUBLIC_URL', 'โดเมนหลักสำหรับลิงก์ในอีเมล']].map(([k, l]) => `<div>${s.env[k] ? '<span class="ok">✓</span>' : '<span class="muted">○</span>'} ${l} <code>${k}</code></div>`).join('')}
        <div>${s.r2 ? '<span class="ok">✓</span>' : '<span class="muted">○</span>'} R2 (สลิป รูป และไฟล์สำรอง) <code>SLIPS</code></div></div></section>

      <section class="panel"><div class="ph"><h2>เรื่องไม่ด่วน 7 วัน</h2></div>${later.length ? alertRows(later) : '<p class="muted">ไม่มีเรื่อง</p>'}
        <details style="margin-top:12px"><summary>แจ้งเตือนที่ส่งแล้ว (${sent.length})</summary>${sent.length ? alertRows(sent) : '<p class="muted">ยังไม่มี</p>'}</details></section>

      <section class="panel"><div class="ph"><h2>เหตุการณ์ล่าสุด</h2><a href="/status">หน้าสถานะ ›</a></div>
        ${events.length ? `<div class="tw"><table class="tbl"><tr><th>เวลา</th><th>ชนิด</th><th>โมเดล</th><th>รายละเอียด</th></tr>${events.slice(0, 50).map(e => `<tr><td>${when(e.created_at)}</td><td>${e.kind === 'error' ? '<span class="bad">error</span>' : esc(e.kind)}</td><td>${esc(e.model || '-')}</td><td class="muted">${esc(e.detail)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ไม่มีเหตุการณ์</p>'}</section>

      <section class="panel"><div class="ph"><h2>บันทึกการกระทำของแอดมิน</h2></div>
        ${logs.length ? `<div class="tw"><table class="tbl"><tr><th>เวลา</th><th>แอดมิน</th><th>การกระทำ</th><th>รายละเอียด</th></tr>${logs.slice(0, 100).map(a => `<tr><td>${when(a.created_at)}</td><td>${esc(a.admin_email)}</td><td>${esc(a.action)}</td><td class="muted"><code>${esc(a.detail)}</code></td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีบันทึก</p>'}</section>`;
    $('#mf').onsubmit = e => { // บันทึกทุกช่องในฟอร์ม (เดิมบันทึกแค่ 3 ช่อง ช่องอื่นที่เพิ่มทีหลังจึงไม่ถูกบันทึก)
      e.preventDefault(); const fd = new FormData(e.target), o = Object.fromEntries(fd);
      o.maintenance = fd.get('maintenance') ? '1' : '0';
      o.ui_v1 = fd.get('ui_v1') ? '1' : '0';
      o.promo_until = o.promo_until_dt ? String(new Date(o.promo_until_dt).getTime()) : ''; delete o.promo_until_dt;
      o.open_until = o.open_until_dt ? String(new Date(o.open_until_dt).getTime()) : ''; delete o.open_until_dt; o.open_features = [...e.target.querySelectorAll('[data-of]:checked')].map(x => x.dataset.of).join(',');
      save(o, $('#ms'));
    };
    const bc = async test => { const f = $('#bcf'), body = { subject: f.subject.value, body: f.body.value, button: f.button.value, test };
      if (!test && !await confirmSheet('ส่งอีเมลนี้ถึงผู้ใช้ทุกคนตอนนี้? ยกเลิกไม่ได้', { title: 'ส่งอีเมลถึงทุกคน', ok: 'Send to everyone', danger: true })) return;
      try { const r = await api('/admin/broadcast', { method: 'POST', body }); toast(test ? 'ส่งทดสอบให้อีเมลแอดมินแล้ว' : `ส่งแล้ว ${r.sent}/${r.total} ฉบับ`, 'ok'); } catch (x) { toast(x.message, 'bad'); } };
    $('#bct').onclick = () => bc(true); $('#bca').onclick = () => bc(false);
    $('#af').onsubmit = e => { e.preventDefault(); save({ ...Object.fromEntries(new FormData(e.target)), agent_pack_enabled: e.target.agent_pack_enabled.checked ? '1' : '0', reset_buy_on: e.target.reset_buy_on.checked ? '1' : '0', video_enabled: e.target.video_enabled.checked ? '1' : '0', rh_enabled: e.target.rh_enabled.checked ? '1' : '0' }, $('#as')); };
    $('#atest').onclick = async () => { try { await api('/admin/notify-test', { method: 'POST' }); $('#as').textContent = '✓ ส่งแล้ว ตรวจใน Discord/LINE'; } catch (x) { toast(x.message, 'bad'); } };
    $('#bkv').onclick = async e => { e.target.disabled = true; try { const v = await api('/admin/backups/verify', { method: 'POST' }); $('#bkr').innerHTML = v.error ? `<p class="warn">${esc(v.error)}</p>` : `<p class="${v.ok ? 'ok' : 'warn'}">${v.ok ? '✓ อ่านได้ครบ' : 'ไม่มีตารางในฐานข้อมูลตอนนี้: ' + esc(v.missing.join(', '))} · ${v.tables.length} ตาราง · ${v.tables.reduce((a, x) => a + x.backup, 0)} แถว · ${when(+new Date(v.at))}</p>${v.note ? `<p class="muted">${esc(v.note)}</p>` : ''}`; } catch (x) { toast(x.message, 'bad'); } e.target.disabled = false; };
    $('#bk').onclick = async e => { e.target.disabled = true; $('#bkr').innerHTML = '<p class="muted">กำลังสำรอง ใช้เวลาไม่กี่นาที อย่าเพิ่งปิดหน้านี้</p>'; try { await api('/admin/backups', { method: 'POST' }); reload(); } catch (x) { toast(x.message, 'bad'); $('#bkr').innerHTML = ''; e.target.disabled = false; } };
  },
  async models(box, reload) {
    await editors('models', box, reload);
    const [s, ms] = await Promise.all([api('/admin/settings'), api('/admin/models')]);
    const vendors = [...new Map(ms.map(m => [vendorOf(m.name).toLowerCase(), vendorOf(m.name)])).values()];
    let icons = {}; try { icons = JSON.parse(s.model_icons || '{}') || {}; } catch { /* ค่าเสีย เริ่มใหม่ */ }
    const on = k => s[k] !== '0';
    const toIcon = file => new Promise((ok, no) => { // ย่อเป็น 96px แล้วเก็บเป็น data URL (CSP ให้โหลดรูปจากเว็บอื่นไม่ได้)
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const c = document.createElement('canvas'), z = 96; c.width = c.height = z; const r = Math.min(z / img.width, z / img.height); c.getContext('2d').drawImage(img, (z - img.width * r) / 2, (z - img.height * r) / 2, img.width * r, img.height * r); URL.revokeObjectURL(url); ok(c.toDataURL('image/png')); };
      img.onerror = () => no(new Error('อ่านรูปไม่ได้')); img.src = url;
    });
    const card = document.createElement('details'); card.className = 'ed'; card.open = true; card.style.marginBottom = '16px';
    const draw = () => {
      site.model_icons = JSON.stringify(icons); // ให้ vendorLogo() แสดงตัวอย่างตามที่แก้อยู่
      card.innerHTML = `<summary><b>${ic('palette')} หน้าเลือกโมเดล</b><span class="muted">โลโก้ค่าย ตัวกรอง และป้ายตัวคูณลิมิต</span></summary>
        <form id="pkf" class="ed-f">
          <label class="tg"><input type="checkbox" data-pk="picker_logos" ${on('picker_logos') ? 'checked' : ''}><span>แสดงโลโก้ค่าย</span></label>
          <label class="tg"><input type="checkbox" data-pk="picker_filter" ${on('picker_filter') ? 'checked' : ''}><span>แสดงปุ่มกรองตามค่ายด้านบน</span></label>
          <label class="tg"><input type="checkbox" data-pk="picker_mult" ${on('picker_mult') ? 'checked' : ''}><span>แสดงตัวคูณลิมิต (×1, ×5 ...)</span></label>
          <h3>โลโก้แต่ละค่าย</h3><p class="muted" style="margin:0 0 8px;font-size:13px">ค่ายดูจากคำแรกของชื่อโมเดล ถ้าไม่อัปโหลดจะใช้โลโก้ค่าเริ่มต้น (ค่ายที่ไม่มีโลโก้ในระบบ เช่น ChatGPT จะแสดงตัวอักษรแรก) รูปจะถูกย่อเป็น 96px</p>
          ${vendors.map(v => `<div class="row" style="align-items:center;gap:12px;padding:6px 0">${vendorLogo(v)}<b style="min-width:96px">${esc(v)}</b><label class="btn out sm" style="margin:0;cursor:pointer">อัปโหลด<input type="file" accept="image/*" data-up="${esc(v.toLowerCase())}" hidden></label>${icons[v.toLowerCase()] ? `<button type="button" class="btn out sm" data-rm="${esc(v.toLowerCase())}">Use default</button>` : '<span class="muted" style="font-size:12px">ค่าเริ่มต้น</span>'}</div>`).join('')}
          <div class="row" style="margin-top:12px"><button class="btn blue sm">Save</button><span class="ok sv"></span></div></form>`;
      card.querySelectorAll('[data-up]').forEach(i => i.onchange = async () => {
        const f = i.files[0]; if (!f) return;
        try { const u = await toIcon(f); if (u.length > 60000) throw new Error('รูปใหญ่เกินไป ใช้รูปที่เรียบง่ายกว่านี้'); icons[i.dataset.up] = u; draw(); } catch (x) { toast(x.message, 'bad'); }
      });
      card.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { delete icons[b.dataset.rm]; draw(); });
      card.querySelector('#pkf').onsubmit = async e => {
        e.preventDefault(); const body = { model_icons: JSON.stringify(icons) };
        card.querySelectorAll('[data-pk]').forEach(c => body[c.dataset.pk] = c.checked ? '1' : '0');
        try { await api('/admin/settings', { method: 'PUT', body }); card.querySelector('.sv').textContent = '✓ บันทึกแล้ว'; Object.assign(site, body); } catch (x) { toast(x.message, 'bad'); }
      };
    };
    draw(); box.prepend(card);
    // ราคาทางการ (USD ต่อ 1M token) ไว้เทียบในหน้าราคา: ว่าง = ไม่เทียบโมเดลนั้น
    let off = {}; try { off = JSON.parse(s.official_prices || '{}') || {}; } catch { /* ค่าเสีย เริ่มใหม่ */ }
    const oc = document.createElement('details'); oc.className = 'ed'; oc.style.marginBottom = '16px';
    oc.innerHTML = `<summary><b>${ic('tag')} ราคาทางการ (เทียบในหน้าราคา)</b><span class="muted">ใส่ราคาของเจ้าของโมเดลเป็นดอลลาร์ต่อ 1M token ว่าง = ไม่เทียบ</span></summary>
      <form id="off" class="ed-f"><div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>Input $</th><th>Output $</th><th>Cache read $</th><th>Cache write $</th></tr>
      ${ms.map(m => `<tr><td>${esc(m.name)}</td>${['in', 'out', 'cache', 'write'].map(k => `<td><input type="number" step="any" min="0" data-m="${m.id}" data-k="${k === 'write' ? 'cache_write' : k}" value="${off[m.id]?.[k === 'write' ? 'cache_write' : k] ?? ''}" style="min-width:76px"></td>`).join('')}</tr>`).join('')}</table></div>
      <div class="row" style="margin-top:12px"><button class="btn blue sm">Save</button><span class="ok sv"></span></div></form>`;
    oc.querySelector('#off').onsubmit = async e => {
      e.preventDefault(); const out = {};
      oc.querySelectorAll('input[data-m]').forEach(i => { const v = parseFloat(i.value); if (v > 0) (out[i.dataset.m] ||= {})[i.dataset.k] = v; });
      try { await api('/admin/settings', { method: 'PUT', body: { official_prices: JSON.stringify(out) } }); oc.querySelector('.sv').textContent = '✓ บันทึกแล้ว'; } catch (x) { toast(x.message, 'bad'); }
    };
    card.after(oc);
  },

  async settings(box) {
    const [s, plans, models] = await Promise.all([api('/admin/settings'), api('/admin/plans'), api('/admin/models')]);
    box.innerHTML = `<form class="panel form-p" id="f">
      <h2>การชำระเงิน</h2>
      <label>PromptPay (เบอร์โทรหรือเลขบัตรประชาชน)</label><input name="promptpay_id" value="${esc(s.promptpay_id)}">
      <div class="form2"><div><label>ธนาคาร (แสดงในหน้าชำระเงิน)</label><input name="bank_name" value="${esc(s.bank_name)}" placeholder="กสิกรไทย"></div><div><label>เลขบัญชี</label><input name="bank_account" value="${esc(s.bank_account)}" placeholder="193-1-13233-0"></div></div>
      <label>ชื่อบัญชี</label><input name="bank_holder" value="${esc(s.bank_holder)}" placeholder="นาย ณัฐภูมินทร์ จูบ้ง">
      <label>ตรวจสลิปอัตโนมัติ</label><select name="slip_provider" id="sp">${[['', 'ไม่ใช้ (แอดมินตรวจเอง)'], ['easyslip', 'EasySlip'], ['checkslip', 'CheckSlip'], ['slip2go', 'Slip2Go'], ['byshop', 'byshop']].map(([k, l]) => `<option value="${k}" ${(s.slip_provider || (s.slip_api_url ? 'byshop' : '')) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <div data-sp="easyslip">
        <p class="muted">Secret Key (จากหน้า Application ใน EasySlip) ตั้งที่ Worker เป็น Secret ชื่อ <code>EASYSLIP_KEY</code> ${s.easyslip_key_set ? '<span class="ok">✓ ตั้งแล้ว</span>' : '<span class="warn">ยังไม่ตั้ง</span>'}</p>
        <label>API URL (เว้นว่าง = v1 มาตรฐาน · EasySlip v2 ใช้ <code>https://api.easyslip.com/v2/verify/bank</code>)</label><input name="easyslip_url" value="${esc(s.easyslip_url)}" placeholder="https://developer.easyslip.com/api/v1/verify">
      </div>
      <div data-sp="checkslip">
        <p class="muted">API Key (ขึ้นต้น <code>csk_</code> จากเว็บ CheckSlip) ตั้งที่ Worker เป็น Secret ชื่อ <code>CHECKSLIP_KEY</code> ${s.checkslip_key_set ? '<span class="ok">✓ ตั้งแล้ว</span>' : '<span class="warn">ยังไม่ตั้ง</span>'}</p>
        <label>API URL (เว้นว่าง = https://api.checkslip.com)</label><input name="checkslip_url" value="${esc(s.checkslip_url)}" placeholder="https://api.checkslip.com">
      </div>
      <div data-sp="easyslip checkslip">
        <label>เลขพร้อมเพย์/บัญชีผู้รับที่ต้องตรงกับสลิป (เว้นว่าง = ใช้ PromptPay ด้านบน · หลายเลขคั่นด้วยจุลภาค · e-wallet ID ที่ไม่รู้เลขเต็มใส่ x แทนหลักที่สลิปปิด เช่น 004xxxxxxxx1234)</label><input name="easyslip_receiver" value="${esc(s.easyslip_receiver)}" placeholder="0812345678">
        <label>ชื่อผู้รับที่อนุญาต (คั่นด้วยจุลภาค · ตรงชื่อใดชื่อหนึ่งก็ผ่าน · ใส่ชื่อต้นอย่างเดียวไว้สำรองได้ เพราะสลิปมักตัดนามสกุลเหลือตัวอักษรแรก)</label><input name="easyslip_receiver_names" value="${esc(s.easyslip_receiver_names)}" placeholder="ณัฐภูมินทร์ จูบ้ง, ณัฐภูมินทร์">
        <p class="muted">ระบบส่งสลิปให้ EasySlip/CheckSlip ตรวจ: สลิปซ้ำ, ยอดต้องตรงเป๊ะ, โอนไม่เกิน 2 ชั่วโมง (เกินนั้นแต่ไม่เกิน 7 วัน = รอแอดมินกด) สลิปที่เคยสแกนแล้วใช้ซ้ำไม่ได้ และผู้รับต้องตรงชื่อที่อนุญาต (เลขบัญชีในสลิปถูกปิดบังบางหลัก ระบบเทียบเฉพาะหลักที่เห็นและต้องไม่ขัดแย้ง) · ตรวจไม่ได้หรือไม่พบสลิป = รอแอดมินตรวจเอง ไม่ปฏิเสธเอง</p>
      </div>
      <div data-sp="easyslip">
        <div class="row" style="margin-top:8px"><button type="button" class="btn out sm" id="est">Test connection</button><span id="esr" class="muted"></span></div>
      </div>
      <div data-sp="slip2go">
        <label>API URL ของ Slip2Go (ดูในหน้า API Connect หลังล็อกอิน Slip2Go)</label><input name="slip2go_url" value="${esc(s.slip2go_url)}" placeholder="https://...">
        <p class="muted">Secret Key ตั้งที่ Worker เป็น Secret ชื่อ <code>SLIP2GO_KEY</code> ${s.slip2go_key_set ? '<span class="ok">✓ ตั้งแล้ว</span>' : '<span class="warn">ยังไม่ตั้ง</span>'} · ที่ Slip2Go ตั้ง IP Whitelist เป็น <code>*</code> (IP ของ Cloudflare เปลี่ยนได้)</p>
        <div class="form2"><div><label>ตรวจบัญชีผู้รับ: รหัสชนิดบัญชี (เว้นว่างได้)</label><input name="slip2go_receiver_type" value="${esc(s.slip2go_receiver_type)}" placeholder="เช่น 02001 = พร้อมเพย์เบอร์โทร, 01004 = กสิกร"></div>
          <div><label>เลขบัญชี/พร้อมเพย์ผู้รับ (เว้นว่าง = ไม่ตรวจ)</label><input name="slip2go_receiver_account" value="${esc(s.slip2go_receiver_account)}" placeholder="0812345678"></div></div>
        <div class="row" style="margin-top:8px"><button type="button" class="btn out sm" id="s2t">Test connection</button><span id="s2r" class="muted"></span></div>
        <p class="muted">ระบบส่งสลิปให้ Slip2Go ตรวจ: สลิปซ้ำ, ยอดต้องตรง และบัญชีผู้รับ (ถ้าใส่) · สลิปปลอม/ซ้ำ/ยอดไม่ตรง ปฏิเสธทันที</p>
      </div>
      <div data-sp="byshop">
        <label>URL API เช็กสลิป (byshop)</label><input name="slip_api_url" value="${esc(s.slip_api_url)}" placeholder="https://...">
        <label>ตำแหน่งยอดเงินในผลลัพธ์ JSON (เช่น data.amount)</label><input name="slip_amount_field" value="${esc(s.slip_amount_field)}">
        <p class="muted">API key: ${s.slip_key_set ? '<span class="ok">✓ ตั้งแล้ว</span>' : '<span class="warn">ยังไม่ตั้ง</span>'} · ตั้งเป็น Secret ชื่อ <code>SLIP_API_KEY</code></p>
      </div>
      <label class="sw-row" data-sp="easyslip checkslip slip2go byshop"><span class="sw"><input type="checkbox" data-b="slip_auto_approve" ${s.slip_auto_approve !== '0' ? 'checked' : ''}><span></span></span> อนุมัติอัตโนมัติเมื่อสลิปผ่าน (ปิด = รอแอดมินกดเหมือนเดิม)</label>
      <h2 style="margin-top:28px">หน้าราคา <a href="/pricing" style="font-size:14px;font-weight:400">ดูหน้าราคา ›</a></h2>
      <label>Markup อัตโนมัติ (%) ใช้กับโมเดลที่ไม่ได้ตั้งราคาขายเอง</label><input name="price_markup" type="number" step="any" inputmode="decimal" value="${esc(s.price_markup || '0')}">
      <p class="muted">ตัวอย่าง: ทุน 1.00 บาท + markup 30% = ขาย 1.30 บาท ต่อ 1M token</p>
      <label>ข้อความใต้ตารางราคา (เว้นว่างได้)</label><textarea name="price_note" rows="3">${esc(s.price_note || '')}</textarea>
      <h2 style="margin-top:28px">หน้าแพลน</h2>
      <label class="sw-row"><span class="sw"><input type="checkbox" data-b="multi_plan" ${s.multi_plan === '1' ? 'checked' : ''}><span></span></span> หลายแพลนต่อบัญชี: ซื้อแพลนเพิ่ม = ได้อีกใบ ลิมิตแยก ใช้พร้อมกัน (ปิด = ซื้อซ้ำต่อเวลา / ซื้อแพลนอื่นอัปเกรดแบบเดิม · ใบที่ขายไปแล้วยังใช้ได้)</label>
      <label>แพลนที่ติดป้าย "แนะนำ"</label><select name="featured_plan"><option value="">ไม่มี</option>${plans.map(p => `<option value="${p.id}" ${String(p.id) === s.featured_plan ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      <h2 style="margin-top:28px">เครดิตและชวนเพื่อน</h2>
      <label>เติมเงินขั้นต่ำ (บาท)</label><input name="topup_min" type="number" min="1" value="${esc(s.topup_min || '50')}">
      <label>เครดิตชวนเพื่อน (บาท ต่อคน ให้ทั้งคนชวนและคนถูกชวน เมื่อจ่ายเงินจริงครั้งแรก, 0 = ปิด)</label><input name="referral_bonus" type="number" min="0" step="any" value="${esc(s.referral_bonus || '0')}">
      <h3 style="margin-top:18px">โปรชวนเพื่อน: ใช้โมเดลราคาทุน × ตัวคูณ</h3>
      <p class="muted" style="margin:0 0 6px">คนที่ไม่มีแพลนเสียเงิน เติมเงินเอง ≥ ขั้นต่ำ และชวนเพื่อน ≥1 คนที่เติม ≥ ขั้นต่ำ → ใช้โมเดลนี้จากเครดิตในราคาทุน × ตัวคูณ ไม่เกินเพดานต่อ 30 วัน · <b>เปิดแล้วโบนัสชวนเพื่อนแบบเดิม (เครดิต + ค่าคอม %) จะหยุดจ่าย</b></p>
      <label>เปิดโปร</label><select name="ref12_on"><option value="0" ${s.ref12_on === '1' ? '' : 'selected'}>ปิด</option><option value="1" ${s.ref12_on === '1' ? 'selected' : ''}>เปิด</option></select>
      <div class="form2"><div><label>ชื่อโมเดล (ตรงตามระบบ)</label><input name="ref12_model" value="${esc(s.ref12_model || 'Claude Fable 5.1 Pure')}"></div><div><label>ตัวคูณจากทุน</label><input name="ref12_x" type="number" min="1" step="0.05" value="${esc(s.ref12_x || '1.2')}"></div>
      <div><label>เติมขั้นต่ำ (บาท) ทั้งคนชวนและเพื่อน</label><input name="ref12_min" type="number" min="1" value="${esc(s.ref12_min || '100')}"></div><div><label>เพดานยอดใช้ราคาโปร (บาท / 30 วัน)</label><input name="ref12_cap" type="number" min="1" value="${esc(s.ref12_cap || '100')}"></div></div>
      <h2 style="margin-top:28px">ล็อกอิน</h2>
      <label>Firebase Web API key (เว้นว่าง = ค่าของโปรเจกต์ astra-892a8)</label><input name="fb_api_key" value="${esc(s.fb_api_key)}" placeholder="AIza...">
      <p class="muted">Worker คุยกับ Firebase เอง เบราว์เซอร์ผู้ใช้ไม่ต้องต่อ Google · Firebase Console ต้องเปิด Email/Password · ถ้าจำกัดคีย์ใน Google Cloud ให้อนุญาต <code>astracode.panderx.xyz/*</code></p>
      <label>Google OAuth Client ID (เว้นว่าง = ซ่อนปุ่ม Google)</label><input name="google_client_id" value="${esc(s.google_client_id)}" placeholder="xxxx.apps.googleusercontent.com">
      <label>Google OAuth Client Secret ${s.google_secret_set ? '<span class="ok">✓ ตั้งแล้ว (เว้นว่าง = ใช้ค่าเดิม)</span>' : ''}</label><input name="google_client_secret" type="password" autocomplete="off">
      <p class="muted">Google Cloud → APIs &amp; Services → Credentials → OAuth client (Web) → Authorized redirect URI: <code>${location.origin}/api/oauth/google/callback</code></p>
      <h2 style="margin-top:28px">แจ้งเตือนแอปมือถือ (Android)</h2>
      <label>Firebase service account (JSON) ${s.fcm_set ? '<span class="ok">✓ ตั้งแล้ว (เว้นว่าง = ใช้ค่าเดิม)</span>' : ''}</label><textarea name="fcm_service_account" rows="3" autocomplete="off" placeholder='{"type":"service_account", ...}'></textarea>
      <p class="muted">Firebase Console → Project settings → Service accounts → Generate new private key → เปิดไฟล์ .json แล้ววางทั้งไฟล์ที่นี่ · ใช้ส่งแจ้งเตือนเข้าแอป Android เท่านั้น</p>
      <h2 style="margin-top:28px">ลดต้นทุน</h2>
      <p class="muted">"อัตโนมัติ" ในหน้าแชต: คำถามทั่วไปใช้โมเดลถูก คำถามยาก/โค้ด/รูป/ไฟล์ใช้โมเดลเก่ง (เลือกจากโมเดลในแพลนของผู้ใช้) · แชตยาวเกิน ~30,000 ตัวอักษร ระบบจะสรุปข้อความเก่าด้วยโมเดลถูก ไม่หักลิมิตผู้ใช้</p>
      <label>โมเดลถูกสำหรับคำถามทั่วไป (เว้นว่าง = ตัวคูณต่ำสุดในแพลน)</label><select name="auto_cheap_model"><option value="">อัตโนมัติ</option>${models.map(m => `<option value="${m.id}" ${String(m.id) === s.auto_cheap_model ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
      <label>โมเดลเก่งสำหรับคำถามยาก (เว้นว่าง = ตัวคูณสูงสุดในแพลน)</label><select name="auto_strong_model"><option value="">อัตโนมัติ</option>${models.map(m => `<option value="${m.id}" ${String(m.id) === s.auto_strong_model ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
      <label>โมเดลสำหรับย่อแชตยาว (เว้นว่าง = ตัวที่ต้นทุนต่ำสุด)</label><select name="summary_model"><option value="">อัตโนมัติ</option>${models.map(m => `<option value="${m.id}" ${String(m.id) === s.summary_model ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
      ${[['dex_uncen_model', 'OpenDex: โมเดลที่เลือกให้ก่อนในแม่แบบงานเขียน แปล และค้นคว้าแบบเปิด (เว้นว่าง = ใช้โมเดลทั่วไป)', 'ไม่ตั้ง'], ['dex_uncen_talk', 'OpenDex: โมเดลที่เลือกให้ก่อนในแม่แบบตัวละคร (ตอบสั้นหลายครั้ง เลือกตัวที่ตอบไวและคิดตามจริง)', 'ตัวเดียวกับข้างบน']].map(([k, label, none]) => `<label>${label}</label><select name="${k}"><option value="">${none}</option>${models.filter(m => /uncen/i.test(m.name) || /\buncen\b/i.test(m.cats || '')).map(m => `<option value="${m.id}" ${String(m.id) === s[k] ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>`).join('')}<small class="muted">เห็นเฉพาะผู้ใช้ที่แพลนมีโมเดลนี้ และเปลี่ยนเป็นตัวอื่นได้เสมอ</small>
      <h2 style="margin-top:28px">ฟีเจอร์ AI</h2>
      <label class="sw-row"><span class="sw"><input type="checkbox" data-b="search_enabled" ${s.search_enabled !== '0' ? 'checked' : ''}><span></span></span> ค้นเว็บ (ใช้คลังของเราเอง ดูและลองค้นได้ที่แท็บ <a href="/admin?tab=search">ค้นเว็บ</a>)</label>
      <label>Turnstile site key (กันบอทสมัคร/ล็อกอิน · ต้องตั้ง Secret <code>TURNSTILE_SECRET</code> ที่ Worker ด้วย ${s.env.TURNSTILE_SECRET ? '<span class="ok">✓</span>' : '<span class="warn">ยังไม่ตั้ง</span>'} · เว้นว่าง = ปิด)</label><input name="turnstile_site" value="${esc(s.turnstile_site)}" autocomplete="off">
      <label class="sw-row"><span class="sw"><input type="checkbox" data-b="health_check" ${s.health_check === '1' ? 'checked' : ''}><span></span></span> เช็กสุขภาพโมเดลทุกชั่วโมง (ยิงข้อความสั้นมากไปยังโมเดลที่ไม่มีคนใช้ · เสียโควตาน้อยมาก)</label>
      <label class="sw-row"><span class="sw"><input type="checkbox" data-b="api2_guard" ${s.api2_guard !== '0' ? 'checked' : ''}><span></span></span> กันล่ม: ข้ามคีย์ที่เงินหมดทั้งกลุ่ม เตือนก่อนเงินหมด และรวมเรื่องไม่ด่วนเป็นข้อความเดียวตอน 8 โมงเช้า (ปิด = แบบเดิม)</label>
      <label class="sw-row"><span class="sw"><input type="checkbox" data-b="api2_fast" ${s.api2_fast !== '0' ? 'checked' : ''}><span></span></span> API ตอบเร็ว: อ่านฐานข้อมูลรอบเดียวก่อนเรียกโมเดล และลงบัญชีหลังส่งคำตอบครบ (ปิด = แบบเดิม มีผลใน 30 วินาที)</label>
      <label class="sw-row"><span class="sw"><input type="checkbox" data-b="search_auto" ${s.search_auto !== '0' ? 'checked' : ''}><span></span></span> ค้นเว็บเองเมื่อคำถามต้องใช้ข้อมูลล่าสุด (ข่าว ราคา อากาศ) โดยผู้ใช้ไม่ต้องกดเปิด</label>
      <label class="sw-row"><span class="sw"><input type="checkbox" data-b="code_try" ${s.code_try !== '0' ? 'checked' : ''}><span></span></span> ลองรันโปรแกรมที่ AI เขียนในแชตก่อนส่ง แล้วให้แก้ข้อที่ไม่ผ่าน (แพลนที่เสียเงิน คนละไม่เกิน 150 ครั้งต่อวัน) · ปิดแล้วคำตอบเร็วขึ้นและใช้ลิมิตน้อยลง แต่ไม่มีใครลองรันให้</label>
      <label>จำนวนครั้งที่ผู้ช่วย Dex แต่ละคนค้นเว็บได้ต่องาน (เว้นว่าง = 4 · 0 = ปิด)</label><input name="dex_sub_search_max" type="number" min="0" step="1" value="${esc(s.dex_sub_search_max ?? '')}" placeholder="4">
      <label>ต้นทุนค้นเว็บทางสำรอง (บาทต่อครั้ง)</label><input name="tool_cost_search" type="number" min="0" step="any" value="${esc(s.tool_cost_search ?? '')}" placeholder="0.55"><small class="muted">นับเฉพาะครั้งที่ใช้ Tavily · ค้นจากคลังของเราไม่มีค่าใช้จ่ายต่อครั้ง · เว้นว่างใช้ 0.55 บาท</small>
      <label>ต้นทุนดึงเนื้อหาหน้าเว็บ (บาทต่อครั้ง)</label><input name="tool_cost_extract" type="number" min="0" step="any" value="${esc(s.tool_cost_extract ?? '')}" placeholder="0.28"><small class="muted">นับเฉพาะเมื่อใช้ Tavily อ่านหน้าเว็บแทน · เว้นว่างใช้ 0.28 บาท</small>
      <label>ต้นทุนเปิดเครื่อง (บาทต่อชั่วโมง)</label><input name="tool_cost_container_hour" type="number" min="0" step="any" value="${esc(s.tool_cost_container_hour ?? '')}" placeholder="2.6"><small class="muted">คำนวณตามจำนวนวินาทีที่เปิดเครื่อง · เว้นว่างใช้ 2.60 บาท</small>
      <p class="muted">ราคาทั้งสามใช้บันทึกต้นทุนเท่านั้น ไม่หักลิมิตหรือเงินลูกค้า</p>
      <label>โมเดลสำหรับเติมโค้ดอัตโนมัติ (เว้นว่าง = ตัวที่ถูกที่สุดในแพลน)</label><select name="autocomplete_model"><option value="">อัตโนมัติ</option>${models.map(m => `<option value="${m.id}" ${String(m.id) === s.autocomplete_model ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
      <label class="sw-row"><span class="sw"><input type="checkbox" data-b="uncen_notice" ${s.uncen_notice === '1' ? 'checked' : ''}><span></span></span> ป้าย "กำลังอัปเดตคุณภาพ" ในช่องพิมพ์เมื่อเลือกโมเดล Uncen (เปิดเฉพาะช่วงที่กำลังอัปเดตจริง)</label>
      <label class="sw-row"><span class="sw"><input type="checkbox" data-b="image_enabled" ${s.image_enabled === '1' ? 'checked' : ''}><span></span></span> สร้างรูป (API แบบ OpenAI images)</label>
      <div class="form2"><div><label>Base URL</label><input name="image_base_url" value="${esc(s.image_base_url)}"></div><div><label>โมเดล</label><input name="image_model" value="${esc(s.image_model)}"></div>
        <div><label>ชื่อ Secret ของ key</label><input name="image_key_name" value="${esc(s.image_key_name)}"></div>
        <div><label>ต้นทุนต่อรูป (บาท, หักจากลิมิตและใช้ในสถิติ)</label><input name="image_cost" type="number" min="0" step="any" value="${esc(s.image_cost)}"></div></div>
      <h2 style="margin-top:28px">อีเมล</h2>
      <p class="muted">ใช้ Resend ตั้ง Secret <code>RESEND_KEY</code> ${s.env.RESEND_KEY ? '<span class="ok">✓ ตั้งแล้ว</span>' : '<span class="warn">ยังไม่ตั้ง</span>'} และยืนยันโดเมนผู้ส่งใน Resend</p>
      <label>ผู้ส่ง (เช่น Kyber &lt;no-reply@hypatir.dev&gt; · ต้องยืนยันโดเมนใน Resend ก่อน)</label><input name="mail_from" value="${esc(s.mail_from)}">
      <h2 style="margin-top:28px">ข้อมูลในใบเสร็จ</h2>
      <label>ชื่อร้าน / บริษัท</label><input name="business_name" value="${esc(s.business_name)}">
      <label>ที่อยู่</label><textarea name="business_address" rows="2">${esc(s.business_address)}</textarea>
      <label>เลขประจำตัวผู้เสียภาษี (ถ้ามี)</label><input name="business_tax_id" value="${esc(s.business_tax_id)}">
      <div class="row" style="margin-top:20px"><button class="btn blue">Save</button><span id="sv" class="ok"></span></div></form>`;
    const sp = () => box.querySelectorAll('[data-sp]').forEach(el => el.hidden = !el.dataset.sp.split(' ').includes($('#sp').value));
    $('#sp').onchange = sp; sp();
    $('#est').onclick = async () => {
      $('#esr').textContent = 'กำลังทดสอบ... (กดบันทึกก่อนถ้าเพิ่งแก้ค่า)';
      try { const r = await api('/admin/slip-test', { method: 'POST' }); $('#esr').innerHTML = r.ok ? `<span class="ok">✓ เชื่อมต่อได้</span> <code>${esc(JSON.stringify(r.data?.data ?? r.data)).slice(0, 300)}</code>` : `<span class="bad">✕ HTTP ${r.status ?? '?'} ${esc(r.data?.message || r.data?.error || '')}</span> <code>${esc(r.url || '')}</code>`; }
      catch (x) { $('#esr').innerHTML = `<span class="bad">${esc(x.message)}</span>`; }
    };
    $('#s2t').onclick = async () => {
      $('#s2r').textContent = 'กำลังทดสอบ... (กดบันทึกก่อนถ้าเพิ่งแก้ URL)';
      try { const r = await api('/admin/slip-test', { method: 'POST' }); $('#s2r').innerHTML = r.ok ? `<span class="ok">✓ เชื่อมต่อได้</span> <code>${esc(JSON.stringify(r.data?.data ?? r.data)).slice(0, 300)}</code>` : `<span class="bad">✕ ${esc(r.data?.message || 'เชื่อมต่อไม่ได้')}</span>`; }
      catch (x) { $('#s2r').innerHTML = `<span class="bad">${esc(x.message)}</span>`; }
    };
    $('#f').onsubmit = async e => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.target)); e.target.querySelectorAll('[data-b]').forEach(c => body[c.dataset.b] = c.checked ? '1' : '0'); await api('/admin/settings', { method: 'PUT', body }); $('#sv').textContent = '✓ บันทึกแล้ว'; setTimeout(() => $('#sv').textContent = '', 2000); };
  },
};

// รอบย่อยของแพลน: % ของงบเดือน และคิดเป็นกี่บาท (พร้อมโปร ถ้าส่ง b มา)
const capText = (r, b) => [[r.cap4_pct, b?.x4h, 'รอบ 4 ชม.'], [r.cap7_pct, b?.xweek, 'รอบสัปดาห์']].filter(x => x[0] > 0).map(([p, x, n]) => { const v = Math.min(100, p * (x || 1)); return `${n} ${+v.toFixed(1)}% (฿${+(r.limit_week * v / 100).toFixed(2)})`; }).join(' · ') || 'ไม่มีรอบย่อย';
// แพลน/โมเดล: แสดงเป็นรายการ กดเพื่อแก้ไข
async function editors(tab, box, reload, kind) {
  const rows = (await api('/admin/' + tab)).filter(r => !kind || (kind === 'team' ? r.seats > 1 : !(r.seats > 1))), models = tab === 'posts' ? [] : tab === 'models' ? rows : await api('/admin/models');
  const summary = r => tab === 'posts' ? `<b>${esc(r.title)}</b><span class="muted">/blog/${esc(r.slug)} · ${r.published ? 'เผยแพร่แล้ว' : 'ฉบับร่าง'} · ${when(r.created_at)}</span>`
    : tab === 'plans'
    ? `<b>${esc(r.name)}</b><span class="muted">${r.price > 0 ? '฿' + baht(r.price) + '/เดือน' : 'ฟรี'} · ${r.count_req ? `เหมา ${+r.limit_week} request/เดือน · ${r.use_4h === 0 ? 'ปิดรอบ 4 ชม.' : +r.limit_4h + ' request/4 ชม.'}` : `฿${+r.limit_week.toFixed(2)}/เดือน · ${r.use_4h === 0 ? capText(r) : '฿' + +r.limit_4h.toFixed(2) + '/4 ชม.'} · ต้นทุนสูงสุด ฿${Math.round(r.limit_week)} ต่อรอบ${r.price > 0 ? ` (${Math.round(r.limit_week / r.price * 100)}% ของราคา)` : ''}`} · ${r.model_ids.length} โมเดล</span>${(r.cap4_pct > 0 || r.cap7_pct > 0) && site.promo?.until > Date.now() ? `<span class="warn" style="display:block">ช่วงโปรตอนนี้ (ถึง ${new Date(site.promo.until).toLocaleDateString(LOC)}): ${capText(r, site.promo)} · ยอดทั้งเดือนเท่าเดิม · ค่าในฟอร์มคือค่าปกติ ไม่ต้องแก้</span>` : ''}`
    : `<b>${esc(r.name)}</b><span class="muted">${esc(r.api_model)} · ×${r.multiplier}${r.cap_pct > 0 ? ` · เพดาน ${r.cap_pct}%` : ''}${r.use_mult != null && r.use_mult !== 1 ? ` · หักลิมิต ×${r.use_mult}` : ''}${r.promo_mult != null ? ` · โปรหัก ×${r.promo_mult}` : ''} · ${r.price_in != null ? `ขาย ${r.price_in}/${r.price_out ?? '-'}` : 'ราคาอัตโนมัติ'}${r.promo_pct > 0 ? ` · <span class="warn">โปร -${r.promo_pct}%${r.promo_end ? ' ถึง ' + new Date(r.promo_end).toLocaleDateString(LOC) : ''}</span>` : ''}${r.public ? '' : ' · ซ่อนจากหน้าราคา'} · ${r.has_key ? '<span class="ok">key พร้อม</span>' : '<span class="bad">ไม่พบ key</span>'}${r.vision ? ' · อ่านรูป' : ''}${r.effort !== 'none' ? ' · effort' : ''}</span>`;
  const form = (r = { active: 1, public: 1, use_4h: 0, model_ids: [], ...(kind === 'team' ? { seats: 5, shared_pool: 1 } : kind ? { seats: 1 } : {}) }) => `<form class="ed-f" data-id="${r.id || ''}"><div class="form2 ${tab === 'posts' ? 'one' : ''}">${FIELDS[tab].map(([k, l, t]) => `<div ${BILL_GROUP[k] ? `data-bill="${BILL_GROUP[k]}"` : ''}><label>${l}</label>${t === 'b' ? `<label class="sw"><input type="checkbox" name="${k}" ${r[k] ? 'checked' : ''}><span></span></label>`
      : Array.isArray(t) ? `<select name="${k}">${t.map(o => `<option ${r[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`
      : t === 'm' ? `<select name="${k}"><option value="">ไม่มี</option>${models.filter(m => m.id !== r.id).map(m => `<option value="${m.id}" ${r[k] === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>`
      : t === 't' ? `<textarea name="${k}" rows="12">${esc(r[k] ?? '')}</textarea>`
      : t === 'x' ? `<textarea name="${k}" rows="3" placeholder="เว้นว่างได้">${esc(r[k] ?? '')}</textarea>`
      : t === 'd' ? `<input type="date" name="${k}" value="${r[k] ? new Date(r[k] + 7 * 3600e3).toISOString().slice(0, 10) : ''}">`
      : `<input name="${k}" ${t === 'n' || t === 'o' || t === 'c' ? 'type="number" step="any" inputmode="decimal"' : ''} ${t === 'n' ? 'data-n="1"' : ''} value="${esc(r[k] ?? '')}" ${t === 'o' ? `placeholder="${k.endsWith('_mult') ? '1' : 'อัตโนมัติ: ทุน + markup'}"` : t === 's' ? '' : t === 'c' ? 'min="1" max="100" placeholder="ไม่มี"' : 'required'}>`}</div>`).join('')}</div>
    ${tab === 'plans' ? `<label>โมเดลที่ใช้ได้</label><div class="chips-sel">${models.map(m => `<label><input type="checkbox" name="m" value="${m.id}" ${r.model_ids?.includes(m.id) ? 'checked' : ''}><span>${esc(m.name)} ×${m.multiplier}</span></label>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:16px"><button class="btn blue sm">Save</button>${r.id && tab === 'models' && !['image', 'embedding'].includes(r.provider) ? `<button type="button" class="btn out sm" data-mtest="${r.id}">ทดสอบ</button>` : ''}${r.id ? `<button type="button" class="btn red sm" data-del="${r.id}">Delete</button>` : ''}<span class="ok sv"></span></div></form>`;
  const health = tab === 'models' ? await api('/admin/model-health').catch(() => []) : [];
  const healthHTML = health.length ? `<div class="card" style="margin-bottom:14px"><h3 style="margin:0 0 8px">สุขภาพโมเดล 24 ชม.</h3><div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>สำเร็จ</th><th>error</th><th title="ตอบด้วยโมเดลสำรองแทนตัวนี้ (ลูกค้าเลือกตัวนี้แต่ได้คำตอบจากตัวอื่น)">สลับไปตัวสำรอง</th><th>อัตรา error</th><th>เริ่มตอบ / จบ (เฉลี่ย)</th><th>ระบบเตรียม</th><th>error ล่าสุด</th></tr>${health.sort((a, b) => b.err / (b.ok + b.err) - a.err / (a.ok + a.err)).map(h => { const r = h.err / (h.ok + h.err); return `<tr><td>${esc(h.name)}${h.active ? '' : ' <small class="muted">(ปิด)</small>'}</td><td>${h.ok}</td><td>${h.err}${h.issue ? ` <span class="pill bad" title="ปัญหาฝั่งต้นทาง: ลูกค้าลองใหม่ก็ไม่หาย ต้องแก้ที่ผู้ขาย/คีย์">${esc(h.issue)}</span>` : ''}</td><td style="color:${h.fallback ? '#d9a400' : 'inherit'}">${h.fallback || 0}</td><td style="color:${r > 0.2 ? 'var(--bad, #e5484d)' : r > 0.05 ? '#d9a400' : 'inherit'}"><b>${Math.round(r * 100)}%</b></td><td style="color:${h.ttft > 20000 ? '#d9a400' : 'inherit'}">${h.ttft ? (h.ttft / 1000).toFixed(1) + ' / ' + (h.ms / 1000).toFixed(1) + ' วิ' : '-'}</td><td>${h.prep ? h.prep + ' ms' : '-'}</td><td><small class="muted">${h.last_at ? when(h.last_at) + ' · ' : ''}${esc(h.last.slice(0, 120))}</small></td></tr>`; }).join('')}</table></div></div>` : '';
  box.innerHTML = healthHTML + `<p class="muted hint">${tab === 'posts' ? 'เขียนด้วย Markdown · บทความที่เผยแพร่จะขึ้นที่ /blog, หน้าแรก และ sitemap.xml <button type="button" class="btn out sm" id="seogen">สร้างหน้า SEO ทุกโมเดล</button>' : tab === 'plans'
    ? 'ลิมิตหักตามต้นทุนจริงของแต่ละข้อความ (ราคาทุนของโมเดล) แล้วแสดงเป็น % · ลิมิตเดือนเป็นบาท เริ่มนับตอนใช้ครั้งแรกแล้วเริ่มใหม่หลัง 30 วัน = ต้นทุนสูงสุดต่อรอบของแพลน · รอบ 4 ชม. และรอบสัปดาห์ใส่เป็น % ของลิมิตเดือน (เว้นว่าง = ไม่มีรอบนั้น) มีผลกับลูกค้าที่จ่ายตั้งแต่ 1 ม.ค. 2570 คนที่จ่ายไว้ก่อนใช้แบบเดิมจนครบเวลา'
    : 'key ใส่ที่ Worker → Settings → Variables and Secrets (Type: Secret) · Claude ใช้รูปแบบ anthropic ตัวอื่นใช้ openai'}${kind === 'team' ? ' · แพลนทีม: ราคาเป็นแพ็กเกจเดียวต่อทีม ตั้งจำนวนคน 2 ขึ้นไป · ติ๊ก "ใช้งบลิมิตร่วมกัน" = ทุกคนแบ่งงบเดียวกัน (หัวหน้าตั้งเพดานต่อคนได้) ไม่ติ๊ก = แต่ละคนได้โควตาเต็มของแพลน · คนซื้อกลายเป็นหัวหน้าทีมและเชิญสมาชิกเองที่หน้าบัญชี' : ''}</p>
    <div class="ed-list">${rows.map(r => `<details class="ed"><summary>${summary(r)}${r.active ? '' : '<span class="pill">ปิดอยู่</span>'}</summary>${form(r)}</details>`).join('')}
    <details class="ed add"><summary><b>+ เพิ่ม${{ plans: 'แพลน', models: 'โมเดล', posts: 'บทความ' }[tab]}</b></summary>${tab === 'models' ? `<label>เริ่มจากเทมเพลต</label><select class="preset"><option value="">— เลือกผู้ให้บริการ —</option>${Object.keys(PRESETS).map(k => `<option>${k}</option>`).join('')}</select>` : ''}${form(tab === 'posts' ? { published: 0 } : undefined)}</details></div>`;
  box.querySelector('.preset')?.addEventListener('change', e => { // เติมค่าตามผู้ให้บริการ แก้ต่อได้
    const f = e.target.nextElementSibling, p = PRESETS[e.target.value]; if (!p) return;
    for (const [k, v] of Object.entries(p)) { const i = f.elements[k]; if (!i) continue; if (i.type === 'checkbox') i.checked = !!v; else i.value = v; }
  });
  box.querySelector('#seogen')?.addEventListener('click', async e => { e.target.disabled = true; try { const r = await api('/admin/seo-models', { method: 'POST' }); toast(`สร้าง/อัปเดต ${r.n} หน้าแล้ว (ขึ้น /blog และ sitemap)`, 'ok'); reload(); } catch (x) { toast(x.message, 'bad'); e.target.disabled = false; } });
  if (tab === 'models') box.querySelectorAll('form').forEach(f => { billApply(f); f.querySelector('[name=bill]').onchange = () => billApply(f); });
  box.querySelectorAll('form').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(f), body = {};
    FIELDS[tab].forEach(([k, , t]) => body[k] = t === 'b' ? (fd.get(k) ? 1 : 0) : t === 'n' ? +fd.get(k) : t === 'o' || t === 'm' || t === 'c' ? (fd.get(k) === '' ? null : +fd.get(k))
      : t === 'd' ? (fd.get(k) ? Date.parse(fd.get(k) + (k.endsWith('end') ? 'T23:59:59.999+07:00' : 'T00:00:00+07:00')) : null) : fd.get(k)); // วันที่ตามเวลาไทย
    if (tab === 'plans') body.model_ids = fd.getAll('m').map(Number);
    if (kind === 'team') body.seats = Math.max(2, body.seats || 2); else if (kind) { body.seats = 1; body.shared_pool = 0; } // แยกแพลนทีม/ส่วนตัวตามแท็บ
    const save = () => api(`/admin/${tab}${f.dataset.id ? '/' + f.dataset.id : ''}`, { method: f.dataset.id ? 'PUT' : 'POST', body: { ...body } });
    try {
      try { await save(); } catch (x) { if (!x.data?.risk) throw x; if (!await confirmSheet(x.message, { title: 'โปรนี้อาจขาดทุน', ok: 'เปิดโปรต่อ', danger: true })) return; body.risk_ok = 1; await save(); } // เตือนก่อนเปิดโปรที่ต้นทุนสูงสุดถึงราคาแพลน
      if (f.dataset.id) { f.querySelector('.sv').textContent = '✓ บันทึกแล้ว'; setTimeout(reload, 700); } else reload(); }
    catch (x) { toast(x.message, 'bad'); }
  });
  box.querySelectorAll('[data-mtest]').forEach(b => b.onclick = async () => { // ทดสอบโมเดลจริง 3–4 แบบ (ใช้ได้แม้ยังปิดอยู่) ก่อนเปิดให้ลูกค้า
    b.disabled = true; b.textContent = 'กำลังทดสอบ…';
    try {
      const d = await api('/admin/model-test/' + b.dataset.mtest, { method: 'POST' });
      sheet('ผลทดสอบ ' + d.name, `<p class="${d.ok ? 'ok' : 'bad'}" style="margin:0 0 10px"><b>${d.ok ? 'ผ่านทุกข้อ เปิดใช้ได้' : 'ยังไม่ผ่าน ดูข้อที่พังด้านล่าง'}</b> · ต้นทุนรวม ฿${d.cost}</p><div class="tw"><table class="tbl"><tr><th>ทดสอบ</th><th>ผล</th><th>เวลา</th><th>คำตอบ / error</th></tr>${d.checks.map(c => `<tr><td>${esc(c.name)}</td><td class="${c.ok ? 'ok' : 'bad'}">${c.ok ? 'ผ่าน' : 'ไม่ผ่าน'}</td><td>${(c.ms / 1000).toFixed(1)} s</td><td style="max-width:320px;word-break:break-word">${esc(c.err || c.out || '(ว่าง)')}${c.think ? ` <span class="muted">· คิด ${c.think} ตัวอักษร</span>` : ''}</td></tr>`).join('')}</table></div>`);
    } catch (x) { toast(x.message, 'bad'); }
    b.disabled = false; b.textContent = 'ทดสอบ';
  });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (await confirmSheet('ลบรายการนี้ถาวร?', { title: 'ยืนยันการลบ', ok: 'Delete forever', danger: true })) { await api(`/admin/${tab}/${b.dataset.del}`, { method: 'DELETE' }); reload(); } });
}

const h4Still = r => r.still ? ` แต่ลิมิต${r.still === 'week' ? 'สัปดาห์' : 'เดือน'}ยังเต็ม ใช้ต่อได้ ${when(r.back)}` : ''; // รีเซ็ตรอบ 4 ชม. แล้วยังติดรอบอื่น
const RL_KIND = { grant: 'แจกสิทธิ์', use: 'ผู้ใช้กดใช้', direct: 'แอดมินรีเซ็ตให้' };
const resetLogTable = (rows, withUser = true) => rows.length ? `<table class="tbl"><tr><th>เมื่อ</th>${withUser ? '<th>ผู้ใช้</th>' : ''}<th>รายการ</th><th>ขอบเขต</th><th>หมายเหตุ</th></tr>${rows.map(r => `<tr><td>${when(r.created_at)}</td>${withUser ? `<td>${esc(r.email || '-')}</td>` : ''}<td>${RL_KIND[r.kind] || esc(r.kind)}${r.kind === 'grant' ? ' ×' + (r.n || 1) : ''}</td><td>${esc(r.scope || '-')}</td><td class="muted">${r.kind === 'grant' ? (r.expires_at ? 'หมดอายุ ' + when(r.expires_at) : 'ไม่หมดอายุ') + (r.by_email ? ' · โดย ' + esc(r.by_email) : '') : (r.by_email && r.kind === 'direct' ? 'โดย ' + esc(r.by_email) : '')}</td></tr>`).join('')}</table>` : '<p class="muted">ยังไม่มีประวัติ</p>';
// แผงรายละเอียดผู้ใช้ (เลื่อนออกมาจากขวา)
// รายละเอียดการใช้โมเดลหนึ่งตัว: ใครใช้ ใช้จากไหน และคำขอล่าสุด (กดแถวผู้ใช้เพื่อเปิดข้อมูลผู้ใช้)
async function modelUsageSheet(id, days) {
  let d; try { d = await api(`/admin/model-usage/${id}?days=${days}`); } catch (x) { return toast(x.message, 'bad'); }
  const src = k => ({ chat: 'แชต', api: 'API', agent: 'Agent', task: 'งานตั้งเวลา', line: 'LINE', image: 'รูป' })[k] || k;
  const tot = d.by_user.reduce((a, u) => ({ n: a.n + u.n, cost: a.cost + u.cost, charge: a.charge + u.charge }), { n: 0, cost: 0, charge: 0 });
  const m = d.model || {};
  sheet(esc(m.name || 'โมเดล'), `<p class="muted" style="margin:0 0 10px">${d.days} วัน · ${num(tot.n)} ครั้ง · ต้นทุน ฿${baht(tot.cost)} · หักจากเครดิต ฿${baht(tot.charge)}<br>ต้นทุน in/out ฿${m.cost_in}/${m.cost_out} ต่อ 1M · ราคาขาย ${m.price_in ?? 'อัตโนมัติ'}/${m.price_out ?? 'อัตโนมัติ'}${m.use_mult ? ` · หักลิมิต ×${m.use_mult}` : ''}</p>
    <h3>ผู้ใช้</h3><div class="tw"><table class="tbl"><tr><th>ผู้ใช้</th><th>ครั้ง</th><th>in/out/cache</th><th>ต้นทุน</th><th>หักเครดิต</th></tr>${d.by_user.map(u => `<tr class="click" data-user="${u.id}"><td>${esc(u.email || '#' + u.id)}</td><td>${num(u.n)}</td><td>${compact(u.tin)}/${compact(u.tout)}/${compact(u.tc)}</td><td>฿${baht(u.cost)}</td><td>${u.charge ? '฿' + baht(u.charge) : '-'}</td></tr>`).join('')}</table></div>
    <h3>ที่มา</h3><div class="tw"><table class="tbl"><tr><th>ที่มา</th><th>ครั้ง</th><th>ต้นทุน</th><th>หักเครดิต</th></tr>${d.by_src.map(x => `<tr><td>${esc(src(x.src))}</td><td>${num(x.n)}</td><td>฿${baht(x.cost)}</td><td>${x.charge ? '฿' + baht(x.charge) : '-'}</td></tr>`).join('')}</table></div>
    <h3>คำขอล่าสุด</h3><div class="tw"><table class="tbl"><tr><th>เวลา</th><th>ผู้ใช้</th><th>in/out/cache</th><th>ต้นทุน</th><th>เวลาตอบ</th></tr>${d.recent.map(x => `<tr class="click" data-user="${x.id}"><td>${when(x.t)}</td><td>${esc(x.email || '#' + x.id)}<br><span class="muted">${esc(src(x.src || '-'))}</span></td><td>${compact(x.tin)}/${compact(x.tout)}/${compact(x.tc)}</td><td>฿${baht(x.cost)}${x.charge ? `<br><span class="muted">เก็บ ฿${baht(x.charge)}</span>` : ''}</td><td>${x.ms ? (x.ms / 1000).toFixed(1) + ' วิ' : '-'}</td></tr>`).join('')}</table></div>`,
    (box, close) => box.querySelectorAll('[data-user]').forEach(r => r.onclick = () => { close(); userDrawer(+r.dataset.user); }));
}
function userProfitTable(p) {
  const periods = [p.recent, p.all], money = n => '฿' + baht(n);
  const row = (label, value, main = false, warn = false) => `<tr${main ? ' style="font-weight:600"' : ''}><td class="${main ? '' : 'muted'}">${label}</td>${periods.map(x => `<td class="${warn && x.low ? 'bad' : ''}">${value(x)}</td>`).join('')}</tr>`;
  const names = new Map(Object.entries({ plan: 'ค่าแพลน', topup: 'เติมเครดิต', pack: 'แพ็ก Token', reset: 'รีเซ็ตลิมิต', tokenpack: 'แพ็ก Token', agentpack: 'แพ็ก Agent', api: 'API', chat: 'แชต', overflow: 'เกินลิมิต', system: 'ระบบ (เราจ่ายเอง)', agent: 'เอเจนต์', image: 'สร้างรูป', task: 'งานตั้งเวลา', complete: 'เติมโค้ด' }));
  const split = (key, defaults = []) => [...new Set([...defaults, ...Object.keys(p.all[key])])].map(k => row(esc(names.get(k) || k), x => money(x[key][k] || 0))).join('');
  return `<h3>กำไรจากลูกค้าคนนี้</h3>
    <p class="muted" style="margin:0 0 6px;font-size:12.5px">คิดตามเงินสดรับจริง นับค่าแพลนเต็มจำนวนวันรับเงิน ไม่เฉลี่ยรายวัน</p>
    <div class="tw"><table class="tbl user-profit"><tr><th>รายการ</th><th>30 วัน</th><th>ทั้งหมด</th></tr>
      ${row('กำไรขั้นต้น', x => money(x.gross), true, true)}
      ${row('อัตรากำไร' + (p.min_margin == null ? '' : ' (ขั้นต่ำ ' + esc(String(p.min_margin)) + '%)'), x => x.margin == null ? '—' : x.margin.toFixed(1) + '%', true, true)}
      ${row('เงินที่จ่ายเข้ามา', x => money(x.paid), true)}${split('payments', ['plan', 'topup'])}
      ${row('ใช้เครดิตไปกับ', x => money(x.spent), true)}${split('wallet')}
      ${row('ซื้อรีเซ็ตลิมิต', x => num(x.resets) + ' ครั้ง')}
      ${row('ต้นทุนโมเดล', x => money(x.model), true)}${split('sources')}
      ${row('ในนี้คืนเงินแล้ว', x => money(x.refunded))}
      ${row('เฉลี่ยต่อหน่วยลิมิต', x => x.unit_cost == null ? '—' : '฿' + x.unit_cost.toFixed(4))}
      ${row('ต้นทุนเครื่องมือ', x => money(x.tools.total), true)}
      ${row('ค้นเว็บ', x => money(x.tools.search.cost))}${row('ดึงหน้าเว็บ', x => money(x.tools.extract.cost))}${row('เวลาเปิดเครื่อง', x => money(x.tools.container.cost))}
    </table></div>`;
}
async function userDrawer(id, after) {
  const [u, plans, allModels, rlog] = await Promise.all([api('/admin/users/' + id), api('/admin/plans'), api('/admin/models'), api('/admin/reset-log?user_id=' + id).catch(() => [])]);
  const vendors = [...new Set(allModels.map(m => String(m.name).trim().split(/\s+/)[0]))];
  document.querySelector('.drawer')?.remove();
  const d = document.createElement('div'); d.className = 'drawer';
  const total = u.profit?.recent.model ?? u.models.reduce((a, m) => a + m.cost, 0);
  d.innerHTML = `<div class="dr-shade"></div><aside class="dr-p" role="dialog" aria-label="ผู้ใช้ ${esc(u.email)}">
    <div class="dr-h"><span class="av lg">${esc(u.email[0].toUpperCase())}</span><div><b>${esc(u.email)}</b><div class="muted">สมัคร ${when(u.created_at)} · ${u.chats} แชต</div></div><span style="flex:1"></span><button class="btn out sm" id="dx">Close</button></div>
    <div class="kpis sm">
      <div class="kpi"><div class="muted">แพลน</div><div class="stat">${esc(u.current_plan)}</div><div class="kd muted">${u.plan_id && u.plan_expires > Date.now() ? 'ถึง ' + when(u.plan_expires) : 'ไม่มีวันหมด'}</div></div>
      ${u.usage.use4h === false ? '' : `<div class="kpi"><div class="muted">ลิมิต 4 ชม.</div><div class="stat">${u.usage.pct4h}%</div><div class="bar1"><div style="width:${u.usage.pct4h}%"></div></div>${u.usage.pct4h > 0 && u.usage.reset4h ? `<div class="kd muted">รอบใหม่ ${when(u.usage.reset4h)}</div><button type="button" class="btn out sm" data-h4>รีเซ็ตรอบนี้</button>` : ''}</div>`}
      ${u.usage.use7d ? `<div class="kpi"><div class="muted">ลิมิตสัปดาห์</div><div class="stat">${u.usage.pct7d}%</div><div class="bar1"><div style="width:${u.usage.pct7d}%"></div></div><div class="kd muted">${u.usage.reset7d ? 'รอบใหม่ ' + when(u.usage.reset7d) : ''}</div></div>` : ''}
      <div class="kpi"><div class="muted">ลิมิตเดือน</div><div class="stat">${u.usage.pctWeek}%</div><div class="bar1"><div style="width:${u.usage.pctWeek}%"></div></div></div>
      <div class="kpi"><div class="muted">ต้นทุน 30 วัน</div><div class="stat">฿${baht(total)}</div></div>
    </div>
    ${u.subs ? `<h3>แพลนที่ถือ (${u.subs.filter(x => x.status === 'active' && x.expires_at > Date.now()).length} ใบใช้งานอยู่)</h3>${u.subs.length ? `<div class="tw"><table class="tbl"><tr><th>แพลน</th><th>สถานะ</th><th>หมดอายุ</th><th>ต่ออายุเอง</th><th></th></tr>${u.subs.map(x => { const on = x.status === 'active' && x.expires_at > Date.now(); return `<tr><td>${esc(x.name || '#' + x.plan_id)}${x.id === u.primary_sub_id ? ' <span class="pill">ใบหลัก</span>' : ''}${x.legacy ? ' <small class="muted">(ย้ายจากแพลนเดิม)</small>' : ''}</td><td class="${on ? 'ok' : 'muted'}">${on ? 'ใช้งาน' : x.status === 'refunded' ? 'คืนเงิน' : 'หมดแล้ว'}</td><td>${when(x.expires_at)}</td><td>${x.auto_renew ? '✓' : '—'}</td><td style="white-space:nowrap"><button type="button" class="btn out sm" data-subext="${x.id}">+วัน</button>${on ? ` <button type="button" class="btn red sm" data-subend="${x.id}">ปิดใบ</button>` : ''}</td></tr>`; }).join('')}</table></div>` : '<p class="muted">ยังไม่มีแพลนแบบหลายใบ</p>'}` : ''}
    ${u.profit ? userProfitTable(u.profit) : ''}
    <h3>ใช้โมเดลไหน (30 วัน)</h3>${u.models.length ? `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>ครั้ง</th><th>Input</th><th>Output</th><th>Cache</th><th>รวม</th><th>ต้นทุน</th></tr>${u.models.map(m => `<tr><td>${esc(m.name)}</td><td>${num(m.msgs)}</td><td title="${num(m.tin)}">${compact(m.tin)}</td><td title="${num(m.tout)}">${compact(m.tout)}</td><td title="${num(m.tc)}">${compact(m.tc)}</td><td>${compact(m.tok)}</td><td>฿${baht(m.cost)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีการใช้งาน</p>'}
    ${u.recent?.length ? `<h3>ใช้งานล่าสุด ${u.recent.length} ครั้ง</h3><p class="muted" style="margin:0 0 6px;font-size:12.5px">Cache = token ที่อ่านจากแคช (ราคาถูกกว่า Input) · ต้นทุน = ที่เราจ่ายผู้ให้บริการ</p><div class="tw"><table class="tbl"><tr><th>เวลา</th><th>ที่มา</th><th>โมเดล</th><th>Input</th><th>Output</th><th>Cache</th><th>ต้นทุน</th><th>หักเครดิต</th><th>ใช้เวลา</th></tr>${u.recent.map(x => `<tr><td style="white-space:nowrap">${when(x.created_at)}</td><td style="white-space:nowrap">${{ chat: 'แชต', api: 'API', agent: 'Agent', task: 'งานตั้งเวลา', complete: 'เติมโค้ด', image: 'สร้างรูป', system: 'ระบบ (ค้นเว็บ/ย่อแชต)' }[x.src] || '-'}</td><td>${esc(x.name)}</td><td>${num(x.tin)}</td><td>${num(x.tout)}</td><td>${num(x.tc)}</td><td>฿${(+x.cost).toFixed(4)}</td><td>${x.charge ? '฿' + (+x.charge).toFixed(4) : '-'}</td><td>${x.ms ? (x.ms / 1000).toFixed(1) + ' วิ' : '-'}</td></tr>`).join('')}</table></div>` : ''}
    <h3>เครดิต ฿${baht(u.balance)}</h3>${u.wallet.length ? `<div class="tw"><table class="tbl">${u.wallet.map(t => `<tr><td>${when(t.created_at)}</td><td>${esc(t.kind)}${t.ref ? ' · ' + esc(t.ref) : ''}</td><td class="${t.amount < 0 ? 'bad' : 'ok'}">${t.amount < 0 ? '' : '+'}${baht(t.amount)}</td></tr>`).join('')}</table></div>` : ''}
    <div class="row" style="margin-top:8px"><input id="dcr" type="number" step="any" placeholder="เพิ่ม/ลด เช่น 50 หรือ -20" style="flex:1"><input id="dcn" placeholder="เหตุผล" style="flex:1"><button class="btn out sm" id="dcs">Adjust balance</button></div>
    <h3>ยอดเฉพาะโมเดล <small class="muted" style="font-weight:400">แยกจากเครดิต · ใช้ได้เฉพาะโมเดลที่เลือก · ใช้ก่อนลิมิตแพลน (หน่วย = บาทต้นทุนจริง)</small></h3><div id="dmc"><p class="muted">กำลังโหลด...</p></div>
    <details id="gpk" style="margin-top:6px"><summary class="btn blue sm" style="display:inline-flex">แจกแพ็ก Token</summary>
      <div class="sheet-form" style="margin-top:8px"><div class="row"><select id="gpp" style="flex:2"><option value="">กำลังโหลดแพ็ก…</option></select><input id="gpt" type="number" min="0.1" step="any" placeholder="ล้าน token" style="flex:1"><input id="gpd" type="number" min="1" placeholder="วัน" style="width:90px"></div>
        <p class="muted" style="font-size:12.5px;margin:0">ไม่หักเงินลูกค้า · นับ token ตามโมเดลอ้างอิงของแพ็ก · เว้นว่าง = จำนวน/อายุตามแพ็ก · ลูกค้าเห็นหลอดแพ็กทันที</p>
        <button type="button" class="btn blue sm" id="gpb">แจกเลย</button></div></details>
    <details style="margin-top:6px"><summary class="btn out sm" style="display:inline-flex">+ เพิ่มยอดเฉพาะโมเดล</summary>
      <div class="sheet-form" style="margin-top:8px"><div class="row"><input id="mca" type="number" min="1" step="any" placeholder="จำนวน ฿ (ต้นทุน)" style="flex:1"><input id="mcd" type="number" min="1" value="30" placeholder="วัน" style="width:90px"><input id="mcn" placeholder="หมายเหตุ" style="flex:1"></div>
        <input id="mcq" type="search" placeholder="ค้นหาโมเดล">
        <div id="mcm" style="max-height:220px;overflow:auto;display:grid;gap:2px;border:1px solid var(--hair);border-radius:10px;padding:8px">${allModels.filter(m => m.active && !['image', 'embedding'].includes(m.provider)).map(m => `<label class="row" style="gap:8px;font-size:13.5px" data-mcname="${esc(m.name.toLowerCase())}"><input type="checkbox" value="${m.id}" style="width:auto">${esc(m.name)}</label>`).join('')}</div>
        <button type="button" class="btn blue sm" id="mcg">เพิ่มยอด</button></div></details>
    <h3>การชำระเงิน</h3>${u.payments.length ? u.payments.map(p => `<div class="row" style="padding:6px 0">${STATUS[p.status]} ${esc(p.plan_name)} ฿${baht(p.amount)} <span class="muted">${when(p.created_at)}</span></div>`).join('') : '<p class="muted">ยังไม่เคยจ่าย</p>'}
    <h3>จัดการ</h3>
    <label>เปลี่ยนแพลน (30 วันนับจากวันนี้)</label><div class="row"><select id="dp" style="flex:1"><option value="">Free</option>${plans.filter(p => p.price > 0).map(p => `<option value="${p.id}" ${p.id === u.plan_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select><button class="btn blue sm" id="dps">Choose plan</button></div>
    <label>รีเซ็ตลิมิต</label><div class="row"><select id="dscope" style="flex:1"><option value="all">ทั้งหมด (ทุกโมเดล)</option>${u.usage.use4h ? '<option value="h4">เฉพาะรอบ 4 ชม.</option>' : ''}${vendors.map(v => `<option value="v:${esc(v)}">ค่าย ${esc(v)} (ทุกโมเดลของค่ายนี้)</option>`).join('')}${allModels.map(m => `<option value="m:${m.id}">โมเดล ${esc(m.name)}</option>`).join('')}</select><button class="btn out sm" id="dr">Reset</button></div>
    <div class="row" style="margin-top:12px"><button class="btn out sm" id="dpw">Log out all devices</button><label class="row" style="gap:6px;margin-left:8px;font-size:13px"><input type="checkbox" id="dnorep" style="width:auto" ${u.no_report ? 'checked' : ''}> ไม่นับในรายงานรายได้/กำไร</label><button class="btn red sm" id="db">${u.banned ? 'Unban' : 'Ban'}</button>${u.email === me.email || me.role !== 'admin' ? '' : `<select id="drole" style="width:auto" aria-label="สิทธิ์">${[['user', 'ผู้ใช้ทั่วไป'], ['viewer', 'แอดมิน: ดูอย่างเดียว'], ['support', 'แอดมิน: ดูแลลูกค้า'], ['admin', 'แอดมินหลัก (ทุกอย่าง)']].map(([v, l]) => `<option value="${v}" ${u.role === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`}</div>
    <h3>ประวัติรีเซ็ตลิมิต</h3><div class="tw">${resetLogTable(rlog, false)}</div>
    <p class="ok" id="dmsg"></p></aside>`;
  document.body.append(d);
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 200); after?.(); };
  d.querySelector('.dr-shade').onclick = close; d.querySelector('#dx').onclick = close;
  const put = async (body, msg) => { try { await api('/admin/users/' + id, { method: 'PUT', body }); d.querySelector('#dmsg').textContent = '✓ ' + msg; } catch (x) { toast(x.message, 'bad'); } };
  d.querySelector('#gpk').addEventListener('toggle', async e => { const sel = d.querySelector('#gpp'); if (!e.target.open || sel.dataset.ok) return; try { const { packs } = await api('/admin/token-packs'); sel.innerHTML = packs.filter(p => p.active).map(p => `<option value="${p.id}" data-t="${p.tokens}" data-d="${p.days}">${esc(p.name)} · ${Math.round(p.tokens / 1e5) / 10}M · ${p.days} วัน</option>`).join(''); sel.dataset.ok = 1; } catch (x) { toast(x.message, 'bad'); } });
  d.querySelector('#gpb').onclick = async () => { const pk = d.querySelector('#gpp'), t = +d.querySelector('#gpt').value, dy = +d.querySelector('#gpd').value; if (!pk.value) return;
    const name = pk.selectedOptions[0].textContent.split(' · ')[0], tok = t > 0 ? t * 1e6 : +pk.selectedOptions[0].dataset.t;
    if (!await confirmSheet(`แจก ${name} ${Math.round(tok / 1e5) / 10}M token ให้ลูกค้านี้ฟรี?`, { title: 'แจกแพ็ก', ok: 'แจก' })) return;
    try { await api(`/admin/users/${id}/gift-pack`, { method: 'POST', body: { pack_id: +pk.value, tokens: tok, days: dy || undefined } }); toast('แจกแล้ว', 'ok'); mcDraw(); } catch (x) { toast(x.message, 'bad'); } };
  const mcDraw = async () => { const L = await api(`/admin/users/${id}/model-credits`).catch(() => []);
    d.querySelector('#dmc').innerHTML = L.length ? `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>เหลือ / ทั้งหมด</th><th>หมดอายุ</th><th></th></tr>${L.map(c => `<tr class="${c.active ? '' : 'muted'}"><td>${esc(c.names)}${c.note ? `<br><small class="muted">${esc(c.note)}</small>` : ''}</td><td style="min-width:160px">฿${baht(c.left)} / ฿${baht(c.amount)}<div class="bar1" style="margin-top:4px"><div style="width:${c.amount > 0 ? Math.min(100, c.used / c.amount * 100).toFixed(1) : 0}%"></div></div><small class="muted">ใช้ไป ${c.amount > 0 ? Math.round(Math.min(100, c.used / c.amount * 100)) : 0}%</small></td><td>${when(c.expires_at)}</td><td>${c.active ? `<button type="button" class="btn out sm" data-mcx="${c.id}">ยกเลิก</button>` : 'หมดแล้ว'}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มี</p>';
    d.querySelectorAll('[data-mcx]').forEach(b => b.onclick = async () => { if (!await confirmSheet('ยกเลิกยอดนี้? ส่วนที่เหลือใช้ไม่ได้อีก', { title: 'ยกเลิกยอดเฉพาะโมเดล', ok: 'Confirm' })) return; await api(`/admin/users/${id}/model-credits/${b.dataset.mcx}`, { method: 'DELETE' }).catch(x => toast(x.message, 'bad')); mcDraw(); }); };
  mcDraw();
  d.querySelector('#mcq').oninput = e => { const q = e.target.value.toLowerCase(); d.querySelectorAll('[data-mcname]').forEach(l => { l.hidden = q && !l.dataset.mcname.includes(q); }); };
  d.querySelector('#mcg').onclick = async () => { const models = [...d.querySelectorAll('#mcm input:checked')].map(x => +x.value), amount = +d.querySelector('#mca').value;
    if (!models.length || !(amount > 0)) return toast('ใส่จำนวนและเลือกโมเดล', 'bad');
    try { await api(`/admin/users/${id}/model-credits`, { method: 'POST', body: { models, amount, days: +d.querySelector('#mcd').value || 30, note: d.querySelector('#mcn').value } }); toast('เพิ่มยอดแล้ว', 'ok'); d.querySelectorAll('#mcm input').forEach(x => { x.checked = false; }); d.querySelector('#mca').value = ''; mcDraw(); } catch (x) { toast(x.message, 'bad'); } };
  d.querySelector('#dps').onclick = () => put({ plan_id: +d.querySelector('#dp').value || null, days: 30 }, 'เปลี่ยนแพลนแล้ว');
  const reset4 = async () => {
    if (!await confirmSheet(`รีเซ็ตเฉพาะรอบ 4 ชม. ของ ${u.email}? ลิมิตเดือนและรอบสัปดาห์ไม่เปลี่ยน`, { title: 'รีเซ็ตรอบ 4 ชม.', ok: 'รีเซ็ต' })) return;
    try { const r = await api('/admin/users/' + id, { method: 'PUT', body: { reset_usage: true, scope: { h4: 1 } } }); toast('รีเซ็ตรอบ 4 ชม. แล้ว' + h4Still(r), 'ok'); userDrawer(id, after); } catch (x) { toast(x.message, 'bad'); }
  };
  d.querySelector('[data-h4]')?.addEventListener('click', reset4);
  d.querySelector('#dr').onclick = async () => {
    const v = d.querySelector('#dscope').value; if (v === 'h4') return reset4(); const label = d.querySelector('#dscope').selectedOptions[0].textContent;
    const scope = v.startsWith('v:') ? { vendor: v.slice(2) } : v.startsWith('m:') ? { model_id: +v.slice(2) } : null;
    if (!await confirmSheet(`รีเซ็ตลิมิตของ ${u.email}: ${label}?`, { title: 'รีเซ็ตลิมิต', ok: 'Reset' })) return;
    put(scope ? { reset_usage: true, scope } : { reset_usage: true }, 'รีเซ็ตลิมิตแล้ว: ' + label);
  };
  d.querySelectorAll('[data-subext]').forEach(b => b.onclick = async () => { const v = await promptSheet('เพิ่มกี่วันให้ใบนี้', '30', { title: 'เพิ่มวันแพลน' }); const n = Math.round(+v); if (!n) return; try { await api('/admin/subs/' + b.dataset.subext, { method: 'POST', body: { action: 'extend', days: n } }); toast('เพิ่มวันแล้ว', 'ok'); userDrawer(id, after); } catch (e) { toast(e.message, 'bad'); } });
  d.querySelectorAll('[data-subend]').forEach(b => b.onclick = async () => { if (!await confirmSheet('ปิดแพลนใบนี้ทันที? (ไม่คืนเงินอัตโนมัติ · คืนเงินให้ทำที่หน้าชำระเงิน)', { title: 'ปิดแพลนใบนี้', ok: 'ปิดใบ', danger: true })) return; try { await api('/admin/subs/' + b.dataset.subend, { method: 'POST', body: { action: 'end' } }); toast('ปิดใบแล้ว', 'ok'); userDrawer(id, after); } catch (e) { toast(e.message, 'bad'); } });
  d.querySelector('#dcs').onclick = async () => { const v = +d.querySelector('#dcr').value; if (!v || !await confirmSheet(`ปรับเครดิต ${v > 0 ? '+' : ''}${v} บาท?`, { title: 'ปรับเครดิต', ok: 'Confirm' })) return; await put({ credit: v, note: d.querySelector('#dcn').value }, 'ปรับยอดแล้ว'); setTimeout(() => userDrawer(id, after), 500); };
  d.querySelector('#dnorep').onchange = e => put({ no_report: e.target.checked }, e.target.checked ? 'ไม่นับบัญชีนี้ในรายงานแล้ว' : 'นับบัญชีนี้ในรายงาน');
  d.querySelector('#dpw').onclick = async () => { if (await confirmSheet('ให้ผู้ใช้นี้ออกจากระบบทุกเครื่อง?', { title: 'บังคับออกจากระบบ', ok: 'Confirm' })) put({ logout: 1 }, 'ออกจากระบบทุกเครื่องแล้ว'); };
  d.querySelector('#drole')?.addEventListener('change', async e => { const v = e.target.value, txt = { admin: 'เข้าหลังบ้านได้ทุกอย่าง (เงิน ผู้ใช้ ตั้งค่า)', support: 'ดูแลลูกค้า: อนุมัติสลิป ตอบติดต่อ ดูผู้ใช้', viewer: 'ดูข้อมูลหลังบ้านได้อย่างเดียว', user: 'ถอดสิทธิ์หลังบ้าน' }[v];
    if (await confirmSheet(`${u.email}: ${txt}?${v !== 'user' ? ' ต้องใช้รหัสหลังบ้านเดียวกับคุณ' : ''}`, { title: 'เปลี่ยนสิทธิ์', ok: 'Confirm', danger: v === 'admin' })) { await put({ role: v }, 'เปลี่ยนสิทธิ์แล้ว'); setTimeout(() => userDrawer(id, after), 600); } else e.target.value = u.role; });
  d.querySelector('#db').onclick = async () => { if (await confirmSheet(u.banned ? 'ปลดแบนผู้ใช้นี้?' : 'แบนผู้ใช้นี้? จะถูกออกจากระบบทันที', { title: 'จัดการบัญชี', ok: 'Confirm', danger: !u.banned })) { await put({ banned: u.banned ? 0 : 1 }, u.banned ? 'ปลดแบนแล้ว' : 'แบนแล้ว'); setTimeout(() => userDrawer(id, after), 600); } };
}

const cannedList = () => String(ADMIN._canned || '').split(/^---$/m).map(x => x.trim()).filter(Boolean).map(x => { const [t, ...b] = x.split('\n'); return { title: t.trim().slice(0, 40), body: b.join('\n').trim() || t.trim() }; });
ADMIN.roadmap = async (box, reload) => {
  const rows = await api('/admin/roadmap'), ST = [['idea', 'ไอเดีย'], ['planned', 'วางแผนแล้ว'], ['doing', 'กำลังทำ'], ['done', 'เสร็จแล้ว']];
  box.innerHTML = `<p class="muted hint">หัวข้อที่ผู้ใช้โหวตได้ในหน้า "มีอะไรใหม่" เรียงตามสถานะและจำนวนโหวต</p>
    <form id="rmf" class="card sheet-form"><input name="title" maxlength="120" placeholder="หัวข้อ เช่น แอป Android" required><input name="body" maxlength="1000" placeholder="รายละเอียดสั้นๆ (ไม่บังคับ)"><select name="status">${ST.map(([k, l]) => `<option value="${k}" ${k === 'planned' ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn blue sm">เพิ่ม</button></form>
    ${rows.map(r => `<div class="row" style="justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid var(--hair)"><span style="min-width:0"><b>${esc(r.title)}</b> <span class="muted">${r.votes} โหวต</span></span><span class="row" style="gap:6px;flex:none"><select data-rs="${r.id}">${ST.map(([k, l]) => `<option value="${k}" ${k === r.status ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn red sm" data-rd="${r.id}">ลบ</button></span></div>`).join('') || '<p class="empty-s">ยังไม่มีหัวข้อ</p>'}`;
  box.querySelector('#rmf').onsubmit = async e => { e.preventDefault(); await api('/admin/roadmap', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); reload(); };
  box.querySelectorAll('[data-rs]').forEach(s => s.onchange = async () => { await api('/admin/roadmap/' + s.dataset.rs, { method: 'PUT', body: { status: s.value } }); toast('บันทึกแล้ว', 'ok'); });
  box.querySelectorAll('[data-rd]').forEach(b => b.onclick = async () => { if (await confirmSheet('ลบหัวข้อนี้และโหวตทั้งหมด?', { title: 'ลบ', ok: 'ลบ', danger: true })) { await api('/admin/roadmap/' + b.dataset.rd, { method: 'DELETE' }); reload(); } });
};
ADMIN.fraud = async box => {
  const d = await api('/admin/fraud');
  box.innerHTML = `<p class="muted hint">60 วันล่าสุด · IP เดียวกันอาจเป็นครอบครัว ออฟฟิศ หรือเน็ตมือถือที่แชร์ IP ตรวจก่อนแบน</p>
    <div class="card"><b>หลายบัญชีจาก IP เดียว (3 บัญชีขึ้นไป)</b>${d.ips.length ? `<div class="tw"><table class="tbl"><tr><th>IP</th><th>บัญชี</th><th>อีเมล</th></tr>${d.ips.map(x => `<tr><td><code>${esc(x.ip)}</code></td><td>${x.n}</td><td style="min-width:240px">${x.emails.map(esc).join(', ')}</td></tr>`).join('')}</table></div>` : '<p class="muted">ไม่พบ</p>'}</div>
    <div class="card"><b>ชวนเพื่อนแต่ใช้ IP เดียวกัน (อาจชวนตัวเองเอาโบนัส/ค่าคอม)</b>${d.refs.length ? `<div class="tw"><table class="tbl"><tr><th>ผู้ถูกชวน</th><th>ผู้ชวน</th><th>ผู้ชวนได้ไปแล้ว</th></tr>${d.refs.map(x => `<tr data-user="${x.rid}" style="cursor:pointer"><td>${esc(x.email)}</td><td>${esc(x.referrer)}</td><td>฿${baht(x.paid)}</td></tr>`).join('')}</table></div>` : '<p class="muted">ไม่พบ</p>'}</div>`;
  box.querySelectorAll('[data-user]').forEach(tr => tr.onclick = () => userDrawer(+tr.dataset.user));
};
ADMIN.abuse = async (box, reload) => {
  box.innerHTML = `<p class="muted hint">จับบัญชีที่ใช้ IP เต็ม/อุปกรณ์เดียวกันหลายบัญชี (แอคหลุม) · ดูหลักฐานครบ แล้วบันทึกเป็นเคส/แบนทั้งวงได้ · ข้อมูลเริ่มเก็บตั้งแต่เปิดใช้ ยิ่งผ่านไปยิ่งแม่น</p>
    <div class="row" style="gap:8px;margin-bottom:10px"><label class="muted">ช่วง <select id="abdays"><option value="7">7 วัน</option><option value="30" selected>30 วัน</option><option value="90">90 วัน</option></select></label>
      <label class="muted">อย่างน้อย <select id="abmin"><option value="2">2 บัญชี</option><option value="3" selected>3 บัญชี</option><option value="5">5 บัญชี</option></select></label>
      <button class="btn blue sm" id="abscan">สแกน</button><button class="btn sm" id="abcases">เคสที่บันทึกไว้</button></div>
    <div id="ablist"><p class="muted">กด "สแกน" เพื่อหากลุ่มบัญชีที่น่าสงสัย</p></div>`;
  const list = $('#ablist');
  const risk = s => s >= 60 ? '#c0392b' : s >= 35 ? '#d9822b' : '#999';
  const scan = async () => {
    list.innerHTML = '<p class="muted">กำลังสแกน…</p>';
    const d = await api(`/admin/abuse/scan?days=${$('#abdays').value}&min=${$('#abmin').value}`).catch(x => ({ error: x.message }));
    if (d.error) return list.innerHTML = `<p class="err">${esc(d.error)}</p>`;
    if (!d.clusters.length) return list.innerHTML = '<p class="muted">ไม่พบกลุ่มบัญชีที่น่าสงสัยในช่วงนี้ 🎉</p>';
    list.innerHTML = d.clusters.map((c, i) => `<div class="card" data-cl="${i}">
      <div class="row" style="justify-content:space-between;align-items:center">
        <div><b style="color:${risk(c.score)}">ความเสี่ยง ${c.score}/100</b> · ${c.ids.length} บัญชี · IP ร่วม ${c.shared_ips} · อุปกรณ์ร่วม ${c.shared_devices}</div>
        <button class="btn sm" data-ev="${i}">ดูหลักฐาน</button></div>
      <div class="chips" style="margin-top:6px">${c.flags.map(f => `<span class="pill">${esc(f)}</span>`).join('')}</div>
      <div class="muted" style="margin-top:4px;font-size:12px">บัญชี: ${c.ids.slice(0, 12).map(id => '#' + id).join(', ')}${c.ids.length > 12 ? ' …' : ''}</div>
      <div class="ab-ev" hidden></div></div>`).join('');
    list.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => showEvidence(d.clusters[+b.dataset.ev], b.closest('.card').querySelector('.ab-ev'), b));
  };
  const showEvidence = async (cl, host, btn) => {
    if (!host.hidden) { host.hidden = true; btn.textContent = 'ดูหลักฐาน'; return; }
    btn.textContent = 'กำลังโหลด…'; host.hidden = false;
    const ev = await api('/admin/abuse/evidence', { method: 'POST', body: { ids: cl.ids } }).catch(x => ({ error: x.message }));
    btn.textContent = 'ซ่อนหลักฐาน';
    if (ev.error) return host.innerHTML = `<p class="err">${esc(ev.error)}</p>`;
    host.innerHTML = `<div class="tw"><b>บัญชีในวง</b><table class="tbl"><tr><th>#</th><th>อีเมล</th><th>สมัคร</th><th>IP ล่าสุด</th><th>อุปกรณ์</th><th>สถานะ</th></tr>
      ${ev.accounts.map(a => `<tr data-user="${a.id}"><td>#${a.id}</td><td>${esc(a.email)}</td><td>${dayLabel(a.created_at)}</td><td>${esc(a.last_ip || '-')}</td><td>${a.devices}</td><td>${a.banned ? '<span style="color:#c0392b">แบนแล้ว</span>' : a.plan_id ? 'มีแพลน' : 'ฟรี'}</td></tr>`).join('')}</table></div>
      <b style="display:block;margin-top:10px">อุปกรณ์/IP ที่ใช้ร่วมกัน</b>
      <div class="tw"><table class="tbl"><tr><th>ชนิด</th><th>ค่า</th><th>กี่บัญชี</th></tr>${ev.devices.map(x => `<tr><td>${x.t}</td><td style="font-family:monospace;font-size:12px">${esc(x.v)}</td><td>${x.n}</td></tr>`).join('')}</table></div>
      <b style="display:block;margin-top:10px">ไทม์ไลน์หลักฐาน (${ev.timeline.length} เหตุการณ์)</b>
      <div class="ab-tl">${ev.timeline.map(t => `<div class="ab-row"><span class="muted">${fullWhen(t.at)}</span> · #${t.uid} ${esc((t.email || '').split('@')[0])} · ${esc(t.event)}</div>`).join('')}</div>
      <div class="row" style="gap:8px;margin-top:12px">
        <button class="btn sm" data-exp>ดาวน์โหลดหลักฐาน (JSON)</button>
        <button class="btn blue sm" data-case>บันทึกเป็นเคส</button>
        <button class="btn red sm" data-banall>บันทึกเคส + แบนทั้งวง</button></div>`;
    host.querySelectorAll('[data-user]').forEach(tr => tr.onclick = () => userDrawer(+tr.dataset.user));
    host.querySelector('[data-exp]').onclick = () => { const blob = new Blob([JSON.stringify({ cluster: cl, evidence: ev, exported_at: new Date().toISOString() }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `kyber-abuse-${cl.ids.join('-').slice(0, 40)}.json`; a.click(); };
    const save = async ban => {
      const label = prompt('ตั้งชื่อเคส (เช่น กลุ่มบัญชีสมัครซ้ำ):', `แอคหลุม ${cl.ids.length} บัญชี`); if (label === null) return;
      if (ban && !await confirmSheet(`แบน ${cl.ids.length} บัญชีในวงนี้ทั้งหมด? (ตัด session + ไม่นับในรายได้)`, { title: 'แบนทั้งวง', ok: 'แบนทั้งหมด', danger: true })) return;
      await api('/admin/abuse/case', { method: 'POST', body: { ids: cl.ids, label, ban } }).catch(x => toast(x.message, 'bad'));
      toast(ban ? 'บันทึกเคสและแบนแล้ว' : 'บันทึกเคสแล้ว', 'ok'); if (ban) scan();
    };
    host.querySelector('[data-case]').onclick = () => save(false);
    host.querySelector('[data-banall]').onclick = () => save(true);
  };
  const cases = async () => {
    const d = await api('/admin/abuse/cases').catch(() => ({ cases: [] }));
    list.innerHTML = d.cases.length ? d.cases.map(c => `<div class="card"><div class="row" style="justify-content:space-between"><b>${esc(c.label)}</b><span class="muted">${dayLabel(c.created_at)}</span></div>
      <div class="muted" style="font-size:12px">${c.user_ids.length} บัญชี · ${esc(c.note || '')}</div>
      <div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" data-cv="${c.id}">ดูหลักฐานที่เก็บไว้</button><button class="btn red sm" data-cd="${c.id}">ลบเคส</button></div><div class="cv" hidden></div></div>`).join('') : '<p class="muted">ยังไม่มีเคสที่บันทึก</p>';
    list.querySelectorAll('[data-cv]').forEach(b => b.onclick = async () => { const host = b.closest('.card').querySelector('.cv'); if (!host.hidden) { host.hidden = true; return; } host.hidden = false; const c = await api('/admin/abuse/cases/' + b.dataset.cv); const ev = c.evidence; host.innerHTML = `<p class="muted" style="margin-top:8px">เก็บเมื่อ ${fullWhen(ev.saved_at)} · คะแนน ${ev.score} · ${(ev.flags || []).join(' · ')}</p><div class="ab-tl">${(ev.timeline || []).map(t => `<div class="ab-row"><span class="muted">${fullWhen(t.at)}</span> · #${t.uid} · ${esc(t.event)}</div>`).join('')}</div><button class="btn sm" data-x>ดาวน์โหลด JSON</button>`; host.querySelector('[data-x]').onclick = () => { const blob = new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `kyber-case-${c.id}.json`; a.click(); }; });
    list.querySelectorAll('[data-cd]').forEach(b => b.onclick = async () => { if (await confirmSheet('ลบเคสนี้?', { title: 'ลบเคส', ok: 'ลบ', danger: true })) { await api('/admin/abuse/cases/' + b.dataset.cd, { method: 'DELETE' }); cases(); } });
  };
  $('#abscan').onclick = scan; $('#abcases').onclick = cases;
};

ADMIN.churn = async box => {
  const [rows, wb, fw, tr] = await Promise.all([api('/admin/churn'), api('/admin/winback').catch(() => null), api('/admin/first-week').catch(() => null), api('/admin/try').catch(() => null)]);
  box.innerHTML = `${tr?.jobs ? tryCard(tr) : ''}${fw?.goals ? firstWeekCard(fw) : ''}${wb?.segments ? winbackCard(wb) : ''}<p class="muted hint">ผู้ใช้ที่แพลนหมดอายุใน 60 วันที่ผ่านมาแล้วไม่ต่อ · ใช้น้อยก่อนหมด = ไม่เห็นคุณค่า · ใช้เยอะแล้วหาย = อาจติดราคาหรือลิมิต</p>
    ${rows.length ? `<div class="tw"><table class="tbl"><tr><th>ผู้ใช้</th><th>แพลน</th><th>หมดเมื่อ</th><th>จ่ายรวม</th><th>ข้อความ 30 วันก่อนหมด</th><th>ใช้ล่าสุด</th><th>โมเดลสุดท้าย</th></tr>${rows.map(r => `<tr class="click" data-user="${r.id}"><td>${esc(r.email)}</td><td>${esc(r.plan)}${r.plan_period === 'year' ? ' (ปี)' : ''}</td><td>${when(r.plan_expires)}</td><td>฿${baht(r.paid)}</td><td>${r.msgs_last30}</td><td>${r.last_use ? when(r.last_use) : 'ไม่เคยใช้'}</td><td>${esc(r.last_model || '-')}</td></tr>`).join('')}</table></div>` : '<p class="empty-s">ยังไม่มีคนเลิกใช้ใน 60 วัน</p>'}`;
  box.querySelectorAll('[data-user]').forEach(tr => tr.onclick = () => userDrawer(+tr.dataset.user));
  const f = box.querySelector('#wbf'); if (!f) return;
  const body = () => { const d = Object.fromEntries(new FormData(f)); return { segment: d.segment, percent: +d.percent, days: +d.days, max: +d.max }; };
  f.onsubmit = async e => { e.preventDefault(); const out = box.querySelector('#wbo'); try { const r = await api('/admin/winback', { method: 'POST', body: body() }); out.innerHTML = `<p class="ok">ทดลองแล้ว ยังไม่ได้ส่ง: จะส่งถึง ${r.would_send} คน (${r.sample.map(esc).join(', ')}${r.would_send > r.sample.length ? ' …' : ''})</p><div class="wb-mail"><b>${esc(r.mail.subject)}</b>${r.mail.html}</div>`; } catch (x) { out.innerHTML = `<p class="bad">${esc(x.message)}</p>`; } };
  box.querySelector('#wbsend').onclick = async () => {
    const typed = await promptSheet('พิมพ์ SEND เพื่อสร้างโค้ดส่วนลดและส่งอีเมลจริงถึงลูกค้ากลุ่มนี้', '', { title: 'ส่งแคมเปญดึงลูกค้ากลับ', placeholder: 'SEND', ok: 'ส่ง' });
    if (typed !== 'SEND') return toast('ยกเลิกแล้ว ยังไม่ได้ส่ง');
    try { const r = await api('/admin/winback', { method: 'POST', body: { ...body(), dry_run: false, confirm: 'SEND' } }); toast(`ส่งแล้ว ${r.sent}/${r.total} คน · ข้าม ${r.skipped} (ได้รับไปแล้วใน 60 วัน)`, 'ok'); } catch (x) { toast(x.message, 'bad'); }
  };
};
// หน้า /try: งานจริงที่บันทึกไว้ให้ดูก่อนจ่าย (src/try.js) นับเป็นครั้ง ไม่รู้ว่าเป็นใคร
function tryCard(t) {
  const N = { fair: 'ส่งรูปมา ได้หน้าเว็บ', wage: 'ถามเรื่องที่ต้องมีแหล่งอ้างอิง', shop: 'ทีม AI สร้างร้านหนังสือ', bangkok: 'โมเดลกรุงเทพ 3 มิติ' }, sum = k => t.jobs.reduce((a, j) => a + j[k], 0);
  return `<section class="card"><h3>คนที่ดูงานจริงก่อนจ่าย (${t.days} วัน)</h3>${sum('open') ? `<div class="tw"><table class="tbl"><tr><th>งาน</th><th>เปิดดู</th><th>ดูจนจบ</th><th>กดไปต่อ</th></tr>${t.jobs.map(j => `<tr><td>${N[j.job] || esc(j.job)}</td><td>${j.open}</td><td>${j.end}</td><td>${j.go}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีคนเปิดดู</p>'}</section>`;
}
// สัปดาห์แรกของคนที่เพิ่งจ่ายเงิน และเหตุผลที่ไม่ต่อ (src/firstweek.js)
function firstWeekCard(f) {
  const G = { tool: 'ต่อโปรแกรมเขียนโค้ด', web: 'สร้างเว็บหรือโปรแกรม', chat: 'ถามงาน เขียน แปล', team: 'ทีม AI (OpenDex)' }, W = { price: 'ราคาสูงไป', limit: 'ลิมิตหมดเร็ว', unused: 'แทบไม่ได้ใช้', setup: 'ต่อไม่ได้หรือใช้ยาก', quality: 'คำตอบไม่ตรง', once: 'มีงานแค่ช่วงนั้น', other: 'เรื่องอื่น', skip: 'ปิดไม่ตอบ' };
  const all = f.goals.reduce((a, g) => a + g.n, 0), used = f.goals.reduce((a, g) => a + (g.used || 0), 0), picked = f.goals.filter(g => g.goal);
  return `<section class="card"><h3>สัปดาห์แรกของคนที่เพิ่งจ่ายเงิน (${f.days} วัน)</h3><p class="muted" style="margin:0 0 8px">จ่ายครั้งแรก ${all} คน · เริ่มใช้ใน 7 วัน ${used} คน · ไม่ได้เริ่มใช้ ${all - used} คน</p>
    ${picked.length ? `<div class="tw"><table class="tbl"><tr><th>อยากทำอะไรก่อน</th><th>เลือก</th><th>งานแรกเสร็จ</th></tr>${picked.map(g => `<tr><td>${G[g.goal] || esc(g.goal)}</td><td>${g.n}</td><td>${g.done}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีใครเลือกงานแรก</p>'}
    <h4>เหตุผลที่ไม่ต่อแพลน</h4>${f.why.length ? `<div class="tw"><table class="tbl">${f.why.map(w => `<tr><td>${W[w.why] || esc(w.why)}</td><td>${w.n}</td></tr>`).join('')}</table></div>` : '<p class="muted">ยังไม่มีคำตอบ</p>'}${f.texts.map(t => `<p style="margin:8px 0 0"><span class="muted">${when(t.at)} · ${esc(t.plan || '-')} · ${W[t.why] || esc(t.why)}</span><br>${esc(t.text)}</p>`).join('')}</section>`;
}
// การ์ดแคมเปญดึงลูกค้ากลับ: นับกลุ่ม (ใช้ล่าสุด 14-90 วันก่อน) + ฟอร์มทดลอง · ปุ่มส่งจริงต้องพิมพ์ SEND
function winbackCard(wb) {
  const segs = Object.entries(wb.segments);
  return `<section class="card"><h3>แคมเปญดึงลูกค้ากลับ</h3><p class="muted" style="margin:0 0 8px;font-size:12.5px">ลูกค้าที่ใช้ครั้งล่าสุด 14-90 วันก่อน · แต่ละคนได้โค้ดส่วนลดของตัวเอง (ใช้ได้ 1 ครั้ง) · คนละครั้งต่อ 60 วัน · กด "ทดลอง" ไม่ส่งอะไรออกไป</p>
    <div class="kpis">${segs.map(([k, s]) => `<div class="kpi"><div class="muted">${esc(s.label)}</div><div class="stat">${s.count}</div><div class="kd muted">${k === 'paid_lapsed' ? 'เคยจ่ายรวม ฿' + baht(s.paid) : 'คน'}</div></div>`).join('')}</div>
    <form id="wbf" class="form2"><div><label>กลุ่ม</label><select name="segment">${segs.map(([k, s]) => `<option value="${k}">${esc(s.label)} (${s.count})</option>`).join('')}</select></div>
      <div><label>ส่วนลดแพลน (%)</label><input name="percent" type="number" min="5" max="50" value="15"></div><div><label>โค้ดใช้ได้ (วัน)</label><input name="days" type="number" min="3" max="60" value="14"></div><div><label>ส่งสูงสุด (คน)</label><input name="max" type="number" min="1" max="200" value="50"></div>
      <div style="align-self:end" class="row"><button class="btn blue sm">ทดลอง (ไม่ส่ง)</button><button type="button" class="btn out sm" id="wbsend">ส่งจริง…</button></div></form><div id="wbo"></div></section>`;
}
ADMIN.teams = async (box, reload) => {
  const rows = await api('/admin/teams');
  box.innerHTML = `<p class="muted hint">จัดการทีมทั้งหมด แก้ไขจำนวนที่นั่ง โหมดงบรวม ต่ออายุ หรือยุบทีม</p>
    <div class="ed-list">${rows.map(t => `<details class="ed"><summary><b>${esc(t.name)}</b><span class="pill">${t.members_count}/${t.max_seats} คน</span><span class="muted">หัวหน้า: ${esc(t.owner_email)} · ${esc(t.plan_name || '-')} · ${t.shared_pool ? 'งบรวมทีม' : 'แยกโควตา'} · หมดอายุ ${when(t.expires)}</span></summary>
      <form class="ed-f" data-tid="${t.id}"><div class="form2">
        <div><label>ชื่อทีม</label><input name="name" value="${esc(t.name)}" required></div>
        <div><label>จำนวนคนสูงสุด (Seats)</label><input name="max_seats" type="number" min="1" value="${t.max_seats}" required></div>
        <div><label>ต่ออายุจากวันนี้ (วัน · 0 = ไม่เปลี่ยน)</label><input name="days" type="number" min="0" value="0"></div>
        <div><label class="sw-row"><span class="sw"><input type="checkbox" name="shared_pool" ${t.shared_pool ? 'checked' : ''}><span></span></span>ใช้งบรวมทั้งทีม</label></div>
      </div>
      <div class="row" style="margin-top:12px"><button class="btn blue sm">Save</button><button type="button" class="btn red sm" data-tdel="${t.id}">Delete team</button><span class="ok sv"></span></div></form></details>`).join('') || '<p class="empty-s">ยังไม่มีทีม</p>'}</div>`;
  box.querySelectorAll('form[data-tid]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(f);
    await api('/admin/teams/' + f.dataset.tid, { method: 'PUT', body: { name: fd.get('name'), max_seats: +fd.get('max_seats'), shared_pool: fd.get('shared_pool') ? 1 : 0, days: +fd.get('days') || 0 } });
    f.querySelector('.sv').textContent = '✓ บันทึกแล้ว'; setTimeout(reload, 700);
  });
  box.querySelectorAll('[data-tdel]').forEach(b => b.onclick = async () => { if (await confirmSheet('ลบทีมนี้ถาวร?', { title: 'ลบทีม', ok: 'Delete forever', danger: true })) { await api('/admin/teams/' + b.dataset.tdel, { method: 'DELETE' }); reload(); } });
};

ADMIN.skills = async (box, reload) => {
  const rows = await api('/admin/skills');
  const form = (s = {}) => `<form class="ed-f" data-sid="${s.id || ''}">
    <div class="form2"><div><label>ชื่อ Skill</label><input name="name" value="${esc(s.name || '')}" maxlength="60" required></div>
    <div><label>คำอธิบาย</label><input name="description" value="${esc(s.description || '')}" maxlength="200"></div></div>
    <label>คำสั่ง (Instructions)</label><textarea name="content" rows="5" maxlength="6000" required>${esc(s.content || '')}</textarea>
    <label class="sw-row"><span class="sw"><input type="checkbox" name="enabled" ${s.enabled !== 0 ? 'checked' : ''}><span></span></span>เปิดใช้งานสำหรับทุกคน</label>
    <div class="row" style="margin-top:12px"><button class="btn blue sm">${s.id ? 'Save' : 'Create Skill'}</button>${s.id ? `<button type="button" class="btn red sm" data-sdel="${s.id}">Delete</button>` : ''}<span class="ok sv"></span></div></form>`;
  box.innerHTML = `<p class="muted hint">Skill ส่วนกลางที่ผู้ใช้ทุกคนเปิดใช้ได้ในแชตและโหมด Code (ไม่กินโหลดเซิร์ฟเวอร์)</p>
    <div class="ed-list"><details class="ed add"><summary><b>+ เพิ่ม Skill ใหม่</b></summary>${form()}</details>
    ${rows.map(s => `<details class="ed"><summary><b>${esc(s.name)}</b><span class="pill ${s.enabled ? 'ok' : ''}">${s.enabled ? 'เปิด' : 'ปิด'}</span><span class="muted">${esc(s.description || s.content.slice(0, 80))}</span></summary>${form(s)}</details>`).join('')}</div>`;
  box.querySelectorAll('form[data-sid]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(f), id = f.dataset.sid;
    await api('/admin/skills' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: { name: fd.get('name'), description: fd.get('description'), content: fd.get('content'), enabled: fd.get('enabled') ? 1 : 0 } });
    if (id) { f.querySelector('.sv').textContent = '✓ บันทึกแล้ว'; setTimeout(reload, 700); } else reload();
  });
  box.querySelectorAll('[data-sdel]').forEach(b => b.onclick = async () => {
    if (await confirmSheet('ลบ Skill นี้ถาวร?', { title: 'ลบ Skill', ok: 'Delete forever', danger: true })) { await api('/admin/skills/' + b.dataset.sdel, { method: 'DELETE' }); reload(); }
  });
};

ADMIN.mcp = async (box, reload) => {
  const rows = await api('/admin/mcp');
  const form = (m = {}) => `<form class="ed-f" data-mid="${m.id || ''}">
    <div class="form2"><div><label>ชื่อ</label><input name="name" value="${esc(m.name || '')}" maxlength="60" required></div>
    <div><label>URL (https://)</label><input name="url" type="url" value="${esc(m.url || '')}" required></div></div>
    <label>Bearer Token ${m.has_token ? '(เว้นว่าง = ใช้ค่าเดิม)' : '(ถ้ามี)'}</label><input name="token" type="password" autocomplete="off">
    <label class="sw-row"><span class="sw"><input type="checkbox" name="enabled" ${m.enabled !== 0 ? 'checked' : ''}><span></span></span>เปิดใช้งานสำหรับทุกคน</label>
    <div class="row" style="margin-top:12px"><button class="btn blue sm">${m.id ? 'Sync &amp; save' : 'Connect &amp; add MCP'}</button>${m.id ? `<button type="button" class="btn red sm" data-mdel="${m.id}">Delete</button>` : ''}<span class="ok sv"></span></div></form>`;
  box.innerHTML = `<p class="muted hint">Remote MCP ส่วนกลาง (Streamable HTTP) ให้ผู้ใช้ทุกคนเปิดใช้งานได้</p>
    <div class="ed-list"><details class="ed add"><summary><b>+ เพิ่ม Remote MCP ใหม่</b></summary>${form()}</details>
    ${rows.map(m => `<details class="ed"><summary><b>${esc(m.name)}</b><span class="pill ${m.enabled ? 'ok' : ''}">${m.enabled ? 'เปิด' : 'ปิด'}</span><span class="pill">${m.tools.length} tools</span><span class="muted">${esc(m.url)}</span></summary>${form(m)}</details>`).join('')}</div>`;
  box.querySelectorAll('form[data-mid]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(f), id = f.dataset.mid, btn = f.querySelector('.btn.blue'); btn.disabled = true;
    try {
      await api('/admin/mcp' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: { name: fd.get('name'), url: fd.get('url'), token: fd.get('token'), enabled: fd.get('enabled') ? 1 : 0 } });
      if (id) { f.querySelector('.sv').textContent = '✓ บันทึกแล้ว'; setTimeout(reload, 700); } else reload();
    } catch (x) { toast(x.message, 'bad'); btn.disabled = false; }
  });
  box.querySelectorAll('[data-mdel]').forEach(b => b.onclick = async () => {
    if (await confirmSheet('ลบ MCP นี้ถาวร?', { title: 'ลบ MCP', ok: 'Delete forever', danger: true })) { await api('/admin/mcp/' + b.dataset.mdel, { method: 'DELETE' }); reload(); }
  });
};

// ปลั๊กอิน = ชุด Connectors (slug) + Skills + คำสั่งลัด · ผู้ใช้กดติดตั้งใน ตั้งค่า → Plugins
ADMIN.plugins = async (box, reload) => {
  const rows = await api('/admin/plugins'), J = v => JSON.stringify(v || [], null, 1);
  const form = (p = {}) => `<form class="ed-f" data-pslug="${esc(p.slug || '')}">
    <div class="form2"><div><label>slug</label><input name="slug" value="${esc(p.slug || '')}" ${p.slug ? 'readonly' : ''} required></div><div><label>ชื่อ</label><input name="name" value="${esc(p.name || '')}" required maxlength="60"></div></div>
    <label>คำอธิบาย</label><input name="description" value="${esc(p.description || '')}" maxlength="300">
    <div class="form2"><div><label>Connectors (slug คั่นด้วย ,)</label><input name="connectors" value="${esc((p.connectors || []).join(', '))}" placeholder="google, notion"></div><div><label>สี (#hex) · ลำดับ</label><div class="row"><input name="icon" value="${esc(p.icon || '#6b7280')}" style="flex:1"><input name="sort" type="number" value="${p.sort ?? 100}" style="width:90px"></div></div></div>
    <label>Skills (JSON: [{"name","description","content"}])</label><textarea name="skills" rows="4">${esc(J(p.skills))}</textarea>
    <label>คำสั่งลัด (JSON: [{"name","text"}])</label><textarea name="commands" rows="4">${esc(J(p.commands))}</textarea>
    <label class="sw-row"><span class="sw"><input type="checkbox" name="enabled" ${p.enabled !== false ? 'checked' : ''}><span></span></span>แสดงให้ผู้ใช้</label>
    <div class="row" style="margin-top:12px"><button class="btn blue sm">${p.slug ? 'บันทึก' : 'เพิ่ม'}</button>${p.slug ? `<button type="button" class="btn red sm" data-pdel="${esc(p.slug)}">ลบ</button>` : ''}<span class="sv ok"></span></div></form>`;
  box.innerHTML = `<p class="muted hint">ผู้ใช้ติดตั้งปลั๊กอินได้ใน ตั้งค่า → Plugins: ได้ Skills + คำสั่งลัด (/) และถูกพาไปเชื่อม Connectors ที่ระบุ</p>
    <div class="ed-list"><details class="ed add"><summary><b>+ เพิ่ม Plugin</b></summary>${form()}</details>${rows.map(p => `<details class="ed"><summary><b>${esc(p.name)}</b><span class="pill ${p.enabled ? 'ok' : ''}">${p.enabled ? 'แสดง' : 'ซ่อน'}</span><span class="muted">${esc(p.connectors.join(', '))}</span></summary>${form(p)}</details>`).join('')}</div>`;
  box.querySelectorAll('form[data-pslug]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const o = Object.fromEntries(new FormData(f)), btn = f.querySelector('.btn.blue');
    let skills, commands; try { skills = JSON.parse(o.skills || '[]'); commands = JSON.parse(o.commands || '[]'); } catch { return toast('JSON ของ Skills / คำสั่งลัดไม่ถูกต้อง', 'bad'); }
    btn.disabled = true;
    try { await api('/admin/plugins', { method: 'POST', body: { ...o, connectors: o.connectors.split(',').map(x => x.trim()).filter(Boolean), skills, commands, sort: +o.sort || 100, enabled: !!o.enabled } }); if (f.dataset.pslug) { f.querySelector('.sv').textContent = '✓ บันทึกแล้ว'; btn.disabled = false; } else reload(); }
    catch (x) { toast(x.message, 'bad'); btn.disabled = false; }
  });
  box.querySelectorAll('[data-pdel]').forEach(b => b.onclick = async () => { if (await confirmSheet('ลบปลั๊กอินนี้? (ผู้ที่ติดตั้งแล้วยังมี Skills เดิม)', { title: 'ลบ Plugin', ok: 'Delete', danger: true })) { await api('/admin/plugins/' + b.dataset.pdel, { method: 'DELETE' }); reload(); } });
};
// สารบบ Connectors ที่ผู้ใช้เห็นใน ตั้งค่า → Connectors · ปุ่มทดสอบ = ลองค้นหน้าล็อกอิน (OAuth) / ต่อแบบไม่ล็อกอินจากเซิร์ฟเวอร์จริง
ADMIN.connectors = async (box, reload) => {
  const rows = await api('/admin/connectors');
  const AUTH = [['oauth', 'ล็อกอินในป๊อปอัป (MCP OAuth)'], ['none', 'ไม่ต้องล็อกอิน'], ['token', 'ผู้ใช้วาง API key'], ['url', 'ผู้ใช้วาง URL ส่วนตัว'], ['google', 'Google (ระบบเดิม)'], ['github', 'GitHub token (ระบบเดิม)']];
  const form = (c = {}) => `<form class="ed-f" data-cslug="${esc(c.slug || '')}">
    <div class="form2"><div><label>slug (a-z 0-9 -)</label><input name="slug" value="${esc(c.slug || '')}" ${c.slug ? 'readonly' : ''} required></div><div><label>ชื่อ</label><input name="name" value="${esc(c.name || '')}" maxlength="60" required></div></div>
    <label>คำอธิบาย (ผู้ใช้เห็น)</label><input name="description" value="${esc(c.description || '')}" maxlength="300">
    <div class="form2"><div><label>ชนิดการเชื่อม</label><select name="auth">${AUTH.map(([v, l]) => `<option value="${v}" ${c.auth === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div><label>URL ของ MCP (https://)</label><input name="url" value="${esc(c.url || '')}" placeholder="https://mcp.example.com/mcp"></div></div>
    <div class="form2"><div><label>หมวด</label><input name="category" value="${esc(c.category || '')}" maxlength="30"></div><div><label>โดย</label><input name="by" value="${esc(c.by || '')}" maxlength="40"></div></div>
    <div class="form2"><div><label>ไอคอน (#สี หรือ data:image/...)</label><input name="icon" value="${esc(c.icon || '#6b7280')}"></div><div><label>ลำดับ</label><input name="sort" type="number" value="${c.sort ?? 100}"></div></div>
    <details><summary class="muted">OAuth ขั้นสูง: ผู้ให้บริการที่ไม่ลงทะเบียนแอปอัตโนมัติ</summary><div class="form2"><div><label>Client ID</label><input name="client_id" value="${esc(c.client_id || '')}"></div><div><label>Client secret ${c.has_secret ? '(เว้นว่าง = ใช้ค่าเดิม)' : ''}</label><input name="client_secret" type="password" autocomplete="off"></div></div><label>Scope (ถ้าต้องระบุ)</label><input name="scope" value="${esc(c.scope || '')}"><p class="muted hint">Redirect URI ที่ต้องลงทะเบียน: ${esc(location.origin)}/api/connectors/callback</p></details>
    <label class="sw-row"><span class="sw"><input type="checkbox" name="enabled" ${c.enabled !== false ? 'checked' : ''}><span></span></span>แสดงให้ผู้ใช้</label>
    <div class="row" style="margin-top:12px"><button class="btn blue sm">${c.slug ? 'บันทึก' : 'เพิ่ม'}</button>${c.slug ? `<button type="button" class="btn out sm" data-ctest="${esc(c.slug)}">ทดสอบการเชื่อม</button><button type="button" class="btn red sm" data-cdel="${esc(c.slug)}">ลบ</button>` : ''}<span class="sv muted"></span></div></form>`;
  box.innerHTML = `<p class="muted hint">บริการที่ผู้ใช้กดเชื่อมได้ใน ตั้งค่า → Connectors · กด "ทดสอบการเชื่อม" เพื่อเช็คว่าผู้ให้บริการเปิดหน้าล็อกอินและลงทะเบียนแอปให้อัตโนมัติได้</p>
    <div class="ed-list"><details class="ed add"><summary><b>+ เพิ่ม Connector</b></summary>${form()}</details>
    ${rows.map(c => `<details class="ed"><summary><b>${esc(c.name)}</b><span class="pill ${c.enabled ? 'ok' : ''}">${c.enabled ? 'แสดง' : 'ซ่อน'}</span><span class="pill">${esc(AUTH.find(x => x[0] === c.auth)?.[1] || c.auth)}</span><span class="muted">${esc(c.url || '')}</span></summary>${form(c)}</details>`).join('')}</div>`;
  box.querySelectorAll('form[data-cslug]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const o = Object.fromEntries(new FormData(f)), btn = f.querySelector('.btn.blue'); btn.disabled = true;
    try { await api('/admin/connectors', { method: 'POST', body: { ...o, sort: +o.sort || 100, enabled: !!o.enabled } }); if (f.dataset.cslug) { f.querySelector('.sv').textContent = '✓ บันทึกแล้ว'; btn.disabled = false; } else reload(); }
    catch (x) { toast(x.message, 'bad'); btn.disabled = false; }
  });
  box.querySelectorAll('[data-ctest]').forEach(b => b.onclick = async () => {
    const sv = b.parentElement.querySelector('.sv'); b.disabled = true; sv.textContent = 'กำลังทดสอบ…';
    try { const r = await api(`/admin/connectors/${b.dataset.ctest}/test`, { method: 'POST' }); sv.className = 'sv ' + (r.ok ? 'ok' : 'bad'); sv.textContent = (r.ok ? '✓ ' : '✗ ') + r.note; } catch (x) { sv.className = 'sv bad'; sv.textContent = x.message; }
    b.disabled = false;
  });
  box.querySelectorAll('[data-cdel]').forEach(b => b.onclick = async () => {
    if (await confirmSheet('ลบ connector นี้จากสารบบ? (การเชื่อมที่ผู้ใช้มีอยู่ยังใช้ได้)', { title: 'ลบ Connector', ok: 'Delete', danger: true })) { await api('/admin/connectors/' + b.dataset.cdel, { method: 'DELETE' }); reload(); }
  });
};

// เตือนโมเดลที่ราคาขายต่ำกว่าต้นทุน (ขาดทุนทุกครั้งที่ใช้) บนแท็บโมเดล
async function lossBanner(box) {
  const bad = await api('/admin/margin').catch(() => []);
  if (bad.length) box.insertAdjacentHTML('afterbegin', `<div class="card" style="border-color:var(--red,#d33)"><b class="bad">${ic('alert', 'sm')} ราคาขายต่ำกว่าต้นทุน</b>${bad.map(x => `<div style="font-size:13px;margin-top:6px"><b>${esc(x.name)}</b>: ${x.parts.map(esc).join(', ')}</div>`).join('')}</div>`);
}

// ตารางยอดผู้ให้บริการต่อ key: เครดิตที่เขาเก็บจริง เทียบต้นทุนที่เราบันทึก (แปลงเป็นเครดิตตามอัตราใน "เครดิตคงเหลือ" ค่าเริ่มต้น ฿1 = 3 เครดิต)
function mpHTML(d) {
  if (!d.configured) return '<p class="muted">ยังไม่ได้ตั้ง token อ่านยอดใช้ใน Cloudflare Worker (ชื่อ secret อยู่ใน settings.providers.token · token ต้องมีสิทธิ์ usage:read และ keys:read)</p>';
  if (d.error) return `<p class="bad">${esc(d.error)}</p>`;
  const n = v => (v == null ? '-' : (+v).toLocaleString('th-TH', { maximumFractionDigits: 2 })), tok = v => (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v || 0));
  const gapCell = g => (g == null ? '<span class="muted">-</span>' : `<b class="${g > 1 ? 'bad' : ''}">${g > 0 ? '+' : ''}${n(g)}</b>`);
  return `<div class="kpis"><div class="kpi"><div class="muted">ผู้ให้บริการเก็บจริง</div><div class="stat">${n(d.total.cost)}</div><div class="kd muted">เครดิต</div></div><div class="kpi"><div class="muted">เราบันทึกไว้</div><div class="stat">${n(d.total.ours)}</div><div class="kd muted">เครดิต (แปลงจากบาท)</div></div><div class="kpi"><div class="muted">ส่วนต่าง (รั่ว)</div><div class="stat ${d.total.gap > 1 ? 'bad' : ''}">${n(d.total.gap)}</div><div class="kd muted">บวก = ถูกเก็บมากกว่าที่บันทึก</div></div></div>
    ${d.note ? `<p class="muted" style="font-size:12.5px">${esc(d.note)}</p>` : ''}
    <div class="tw"><table class="tbl"><tr><th>key ฝั่งเขา</th><th>key ของเรา</th><th>คำขอ</th><th>เข้า / ออก / แคช</th><th>เขาเก็บ</th><th>เราบันทึก</th><th>ส่วนต่าง</th></tr>
    ${d.keys.map(k => `<tr><td><b>${esc(k.name || k.id)}</b>${k.active ? '' : ' <span class="pill">ปิด</span>'}<br><small class="muted">${esc(k.preview)}${k.pool ? ' · ' + esc(k.pool) : ''}</small></td><td>${k.ours_key ? esc(k.ours_key) : '<span class="muted">ไม่ได้ใช้ในระบบ</span>'}</td>
      <td>${k.err ? `<small class="bad">${esc(k.err)}</small>` : n(k.usage?.requests)}${k.ours ? `<br><small class="muted">เรา ${n(k.ours.n)}${k.ours.flagged ? ' · ผิดปกติ ' + k.ours.flagged : ''}</small>` : ''}</td>
      <td><small>${k.usage ? `${tok(k.usage.tin)} / ${tok(k.usage.tout)} / ${tok(k.usage.tcache)}` : '-'}</small></td><td>${n(k.usage?.cost)}</td><td>${k.ours ? `${n(k.ours.credits)}<br><small class="muted">฿${n(k.ours.baht)}</small>` : '-'}</td><td>${gapCell(k.gap)}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">ไม่พบ key</td></tr>'}</table></div>`;
}

/** ตัวอย่างผลงานบนหน้า /studio (src/mediashow.js): เพิ่มจากเครื่องหรือจากงานที่แอดมินสร้างเอง · หน้านี้ทำภาพปกและย่อรูปให้ เซิร์ฟเวอร์ทำคลิปเบาที่เล่นเองบนหน้า */
async function showsCard(box, models) {
  let d = null, works = null, more = false, open = 0, busy = false; const q = s => box.querySelector(s), names = [...new Set(models.map(m => m.name))], mb = n => (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB';
  // ภาพปก: JPEG ด้านยาวไม่เกิน 1,200 (ใช้เป็นรูปตอนแชร์ลิงก์ด้วย)
  const jpeg = (el, w, h, max, q0) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(el, 0, 0, c.width, c.height); return new Promise(r => c.toBlob(r, 'image/jpeg', q0)); }, cover = (el, w, h) => jpeg(el, w, h, 1200, .84);
  const clip = async src => { const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; const wait = ev => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('เปิดคลิปนี้ไม่ทันเวลา ลองใหม่')), 30e3); v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener('error', () => { clearTimeout(t); no(new Error('เบราว์เซอร์เปิดคลิปนี้ไม่ได้ ใช้ไฟล์ MP4 แบบ H.264')); }, { once: true }); });
    const a = wait('loadeddata'); v.src = src; v.load(); await a; const s = wait('seeked'); v.currentTime = Math.min(1, v.duration / 3); await s; const r = { w: v.videoWidth, h: v.videoHeight, secs: v.duration, poster: await cover(v, v.videoWidth, v.videoHeight) }; v.removeAttribute('src'); v.load(); return r; };
  const pic = async blob => { const b = await createImageBitmap(blob).catch(() => null); if (!b) throw new Error('เปิดรูปนี้ไม่ได้ ใช้ไฟล์ JPG PNG หรือ WebP'); return { w: b.width, h: b.height, b, poster: await cover(b, b.width, b.height) }; };
  const say = t => { const e = q('.sh-say'); if (e) { e.textContent = t || ''; e.hidden = !t; } };
  const send = (body, on, qs = '') => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('POST', '/api/admin/media/shows' + qs); if (qs) x.setRequestHeader('content-type', 'application/octet-stream'); x.upload.onprogress = e => e.lengthComputable && on(Math.round(e.loaded / e.total * 100)); x.onload = () => { let r = {}; try { r = JSON.parse(x.responseText); } catch { /* ไม่ใช่ JSON */ } if (x.status < 400) ok(r); else no(new Error(r.error || `ส่งไม่สำเร็จ (HTTP ${x.status})`)); }; x.onerror = () => no(new Error('ส่งไม่ถึงเซิร์ฟเวอร์ ตรวจอินเทอร์เน็ตแล้วลองใหม่')); x.send(body); });
  const add = async (i, on, { file, from, model }) => { const r = file ? await send(new Blob([i.poster, file]), on, `?w=${i.w}&h=${i.h}&secs=${i.secs || ''}&poster=${i.poster.size}`) : await send((() => { const fd = new FormData(); for (const [k, v] of Object.entries({ from, model, w: i.w, h: i.h, secs: i.secs })) if (v) fd.append(k, String(v)); fd.append('poster', i.poster, 'poster.jpg'); return fd; })(), on); if (r.kind === 'video' && d.can_light) { say('กำลังทำคลิปเบาสำหรับเล่นบนหน้า'); await api(`/admin/media/shows/${r.id}/light`, { method: 'POST' }).catch(() => {}); } open = r.id; };
  const run = async (list, one) => { if (busy) return; busy = true; draw(); let bad = ''; for (const [i, x] of list.entries()) { try { await one(x, list.length > 1 ? `ชิ้นที่ ${i + 1} จาก ${list.length} ` : ''); } catch (e) { bad = `${x.name || 'งานนี้'}: ${e.message}`; break; } } busy = false; say(''); if (bad) toast(bad, 'bad'); else toast('เพิ่มแล้ว', 'ok'); await load(); };
  const files = list => run([...list], async (f, no) => { const isPic = /^image\//.test(f.type), lim = (isPic ? 60 : d.clip_mb) * 1e6; if (f.size > lim) throw new Error(`ไฟล์ใหญ่เกิน ${Math.round(lim / 1e6)} MB`); say(no + 'กำลังอ่านไฟล์'); let i, file = f;
    if (isPic) { i = await pic(f); file = await jpeg(i.b, i.w, i.h, 4096, .92); } // เข้ารหัสใหม่: ข้อมูลในรูปจากมือถือ (ตำแหน่ง รุ่นกล้อง) ไม่ติดไปด้วย
    else { const u = URL.createObjectURL(f); try { i = await clip(u); } finally { URL.revokeObjectURL(u); } }
    await add(i, p => say(`${no}กำลังส่ง ${p}%`), { file }); });
  const fromWork = w => run([{ ...w, name: (w.prompt || '').slice(0, 30) }], async () => { say('กำลังทำภาพปก'); const i = w.kind === 'image' ? await pic(await fetch(w.url).then(r => r.blob())) : await clip(w.url); await add(i, () => say('กำลังบันทึก'), { from: w.id, model: w.name }); });
  const change = async (path, opt, done = 'บันทึกแล้ว') => { try { await api('/admin/media/shows' + path, opt); if (done) toast(done, 'ok'); await load(); } catch (x) { toast(x.message, 'bad'); } };
  const item = (s, i, n) => `<details class="ed sh" data-id="${s.id}" ${open === s.id ? 'open' : ''}><summary><img class="sh-t" src="${esc(s.poster)}" alt="" loading="lazy"><span class="sh-n"><b>${esc(s.title || s.title_en || 'ยังไม่มีชื่อ')}</b><small>${[s.kind === 'video' ? `คลิป ${Math.round(s.secs || 0)} วินาที` : 'รูป', s.model, mb(s.bytes)].filter(Boolean).map(esc).join(' · ')}</small></span>${s.active ? '' : '<span class="pill">ซ่อนอยู่</span>'}${s.home ? '<span class="pill">หน้าแรก</span>' : ''}</summary>
    <form class="ed-f"><div class="sh-m">${s.kind === 'video' ? `<video data-src="${esc(s.url)}" poster="${esc(s.poster)}" controls playsinline preload="none"></video><button type="button" class="btn sm" data-a="cover">ใช้ภาพที่หยุดอยู่เป็นภาพปก</button>${!s.light && d.can_light ? '<p class="muted">ยังไม่มีคลิปเบา บนหน้าจะเห็นเป็นภาพปกจนกว่าจะแตะ</p><button type="button" class="btn sm" data-a="light">ทำคลิปเบา</button>' : ''}` : `<img src="${esc(s.poster)}" alt="">`}</div>
    <div class="form2"><div><label>ชื่อ</label><input name="title" maxlength="80" value="${esc(s.title || '')}"></div><div><label>ชื่อภาษาอังกฤษ</label><input name="title_en" maxlength="80" value="${esc(s.title_en || '')}"></div><div><label>โมเดลที่สร้าง</label><select name="model"><option value="">ไม่ระบุ</option>${[...new Set([...names, s.model].filter(Boolean))].map(m => `<option ${m === s.model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div></div>
    <label>คำสั่งที่ใช้ (คนดูกดใช้ต่อได้)</label><textarea name="prompt" rows="4" maxlength="4000">${esc(s.prompt || '')}</textarea>
    <label class="sw-row"><span class="sw"><input type="checkbox" name="active" ${s.active ? 'checked' : ''}><span></span></span> โชว์บนหน้าวิดีโอและรูป</label><label class="sw-row"><span class="sw"><input type="checkbox" name="home" ${s.home ? 'checked' : ''}><span></span></span> โชว์บนหน้าแรกของเว็บด้วย</label>
    <div class="row sh-b"><button class="btn blue sm">Save</button><button type="button" class="btn sm" data-a="up" ${i ? '' : 'disabled'}>เลื่อนขึ้น</button><button type="button" class="btn sm" data-a="down" ${i < n - 1 ? '' : 'disabled'}>เลื่อนลง</button><button type="button" class="btn red sm" data-a="del">Delete</button></div></form></details>`;
  function draw() {
    const L = d.items; box.innerHTML = `<h3 style="margin-top:22px">ตัวอย่างผลงาน</h3><p class="muted">รูปและคลิปที่โชว์ให้คนที่เข้าหน้าวิดีโอและรูป ชิ้นบนสุดเป็นรูปตอนแชร์ลิงก์ ใส่เฉพาะงานที่สร้างด้วย Kyber จริง${d.on ? '' : ' ตอนนี้ยังไม่เปิดขาย เห็นเฉพาะแอดมิน'}</p>
      <div class="row sh-add"><button type="button" class="btn blue sm" data-up ${busy ? 'disabled' : ''}>เพิ่มจากเครื่อง</button><button type="button" class="btn sm" data-pick ${busy ? 'disabled' : ''}>${works ? 'ปิดรายการ' : 'เลือกจากงานที่สร้างไว้'}</button>${L.some(s => s.active) ? '<a href="/studio?samples=1">ดูหน้าตัวอย่าง</a>' : ''}<input type="file" accept="video/mp4,video/quicktime,image/*" multiple hidden></div><p class="sh-say" role="status" hidden></p>
      ${works ? `<div class="sh-w">${works.map(w => `<button type="button" data-w="${w.id}" ${busy ? 'disabled' : ''} aria-label="เพิ่ม ${esc((w.prompt || '').slice(0, 60))}">${w.kind === 'image' ? `<img src="${esc(w.url)}" alt="" loading="lazy">` : `<video src="${esc(w.url)}#t=0.1" preload="metadata" muted playsinline tabindex="-1"></video>`}<small>${esc(w.name || (w.kind === 'image' ? 'รูป' : 'คลิป'))}</small></button>`).join('') || '<p class="muted">บัญชีนี้ยังไม่มีงานที่สร้างเสร็จ</p>'}</div>${more ? '<button type="button" class="btn sm" data-more>ดูงานเก่ากว่านี้</button>' : ''}` : ''}
      <div class="ed-list">${L.map((s, i) => item(s, i, L.length)).join('') || '<p class="muted">ยังไม่มีตัวอย่าง เพิ่มรูปหรือคลิปชิ้นแรกได้เลย</p>'}</div>`;
    const inp = q('input[type=file]'); q('[data-up]').onclick = () => inp.click(); inp.onchange = () => { if (inp.files.length) files(inp.files); };
    const page = async before => { const r = await api('/videos?studio=1' + (before ? '&before=' + before : '')).catch(x => { toast(x.message, 'bad'); return null; }); if (!r) return; last = r.items.at(-1)?.id; works = [...(before ? works : []), ...r.items.filter(w => w.status === 'done')]; more = r.more; draw(); };
    q('[data-pick]').onclick = () => { if (works) { works = null; draw(); } else page(); }; const mo = q('[data-more]'); if (mo) mo.onclick = () => page(last); box.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => fromWork(works.find(w => w.id === +b.dataset.w)); });
    box.querySelectorAll('.sh').forEach(e => {
      const id = +e.dataset.id, f = e.querySelector('form'), v = e.querySelector('video[data-src]'), wake = () => { if (e.open && v && !v.src) { v.src = v.dataset.src; v.preload = 'metadata'; } }; e.ontoggle = () => { if (e.open) open = id; else if (open === id) open = 0; wake(); }; wake();
      f.onsubmit = x => { x.preventDefault(); change('/' + id, { method: 'PUT', body: { ...Object.fromEntries(new FormData(f)), active: f.active.checked, home: f.home.checked } }); };
      f.onclick = async x => { const a = x.target.closest('[data-a]')?.dataset.a, at = L.findIndex(s => s.id === id); if (!a) return;
        if (a === 'del' && await confirmSheet('ลบตัวอย่างนี้ออกจากหน้าเว็บ? งานต้นฉบับในคลังของคุณยังอยู่', { title: 'ลบตัวอย่าง', ok: 'ลบ', danger: true })) return change('/' + id, { method: 'DELETE' }, 'ลบแล้ว');
        if (a === 'up' || a === 'down') { const ids = L.map(s => s.id), to = at + (a === 'up' ? -1 : 1); [ids[at], ids[to]] = [ids[to], ids[at]]; return change('/order', { method: 'POST', body: { ids } }, ''); }
        if (a === 'light') { x.target.disabled = true; say('กำลังทำคลิปเบา'); const r = await api(`/admin/media/shows/${id}/light`, { method: 'POST' }).catch(() => ({})); say(''); toast(r.light ? 'ทำคลิปเบาแล้ว' : 'ทำคลิปเบาไม่สำเร็จ หน้าเว็บจะใช้ภาพปกแทน', r.light ? 'ok' : 'bad'); return load(); }
        if (a === 'cover') { if (v.readyState < 2) return toast('เปิดคลิปแล้วหยุดที่ภาพที่ต้องการก่อน'); v.pause(); const fd = new FormData(); fd.append('poster', await cover(v, v.videoWidth, v.videoHeight), 'poster.jpg'); return change(`/${id}/poster`, { method: 'POST', body: fd }, 'เปลี่ยนภาพปกแล้ว'); } };
    });
  }
  let last = 0; async function load() { d = await api('/admin/media/shows').catch(x => { toast(x.message, 'bad'); return null; }); if (d && box.isConnected) draw(); }
  await load();
}
