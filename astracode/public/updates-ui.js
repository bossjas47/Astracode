/* global L4, V1, DOTS, sheet, esc, me, go */
/* หน้าต่างประกาศอัปเดต · โหลดเมื่อมีอัปเดตที่ยังไม่เห็นหรือแตะประกาศในกระดิ่ง (app.js: openUpdates) · ข้อมูลจาก src/updates.js
   บน = ผลงานตัวอย่างของเครื่องมือที่ออกใหม่ (การ์ดใน TILE วาดด้วย HTML กับจุดไฟ) · ล่าง = หัวข้อ จุดเด่น 3 ข้อ แล้วเลือกงานลองได้เลย */
const UPDW = (() => {
  const L = L4, X = o => esc(L4(o.th, o.en));
  /** จุดไฟเรียงเป็นตาราง: rows = แถวของตัวเลข 0-9 (ระดับสี), s = ระยะต่อจุด · แต่ละคอลัมน์ขึ้นไล่กัน */
  const dots = (rows, s, cls = '', by = 'c') => { const w = rows[0].length, h = rows.length, g = {}; rows.forEach((r, y) => [...r].forEach((v, x) => { if (v !== '.') (g[by === 'c' ? x : y] ||= []).push(`<rect class="d${v}" x="${x * s}" y="${y * s}" width="${s - 2}" height="${s - 2}"/>`); }));
    return `<svg class="v-uad ${cls}" width="${w * s - 2}" height="${h * s - 2}" viewBox="0 0 ${w * s - 2} ${h * s - 2}">${Object.entries(g).map(([i, a]) => `<g style="--i:${i}">${a.join('')}</g>`).join('')}</svg>`; };
  /** กราฟแท่งจากจุด: ค่า 1-8 ต่อแท่ง แท่งละสองจุด · hot = แท่งที่ถูกแตะ */
  const bars = (vals, hot) => dots(Array.from({ length: 8 }, (_, y) => vals.map((v, i) => (v >= 8 - y ? i === hot ? '22' : '11' : '00') + (i < vals.length - 1 ? '.' : '')).join('')), 8);
  // ลาย QR สมมติ: มีมุมสามด้านให้รู้ว่าเป็น QR แต่ข้างในเป็นจุดคงที่ที่สแกนไม่ได้
  const QR = ['111.1.111', '1.1.111.1', '111..1111', '..1.1..1.', '1.11.11.1', '.1..1.1..', '111.11.11', '1.1..1.1.', '111.1.1.1'];
  const NUM = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111', '.': '00001' };
  const digits = v => { const out = ['', '', '', '', '']; for (const c of v) { const g = NUM[c], w = g.length / 5; for (let y = 0; y < 5; y++) out[y] += g.slice(y * w, y * w + w).replace(/0/g, '0') + '.'; } return out.map(r => r.slice(0, -1)); };
  const row = (k, t, v = '') => `<li class="${k}" style="--i:0">${t}${v ? `<i>${v}</i>` : ''}</li>`, rows = l => `<ul>${l.map((r, i) => row(...r).replace('--i:0', '--i:' + i)).join('')}</ul>`;
  const ok = V1.icon('check', 15), back = V1.icon('undo', 15);
  const bar = w => `<s style="width:${w}px"></s>`;
  // โลโก้ของเว็บสมมติ: จุดไฟเก้าจุดในกรอบสี (ไม่ใช้โลโก้จริงของใคร)
  const MK = ['.1.111.1.', '11.1.111.', '1.1.1.1.1', '1111..111', '..1.1.1..', '1.11111.1', '.1.1.1.1.', '11.11...1', '1..11.111'], mk = (n, s = 6) => `<span class="mk m${n % 6}">${dots(MK[n].match(/.{3}/g), s)}</span>`;
  const TILE = {
    dash: () => `<b>${L('ยอดขาย สาขาสยาม', 'Sales, Siam branch')}</b><strong>฿128,400</strong>${bars([3, 5, 4, 6, 8, 7], 4)}`,
    word: () => `<b>${L('สัญญาเช่า.docx', 'Lease.docx')}</b><p>${L('แจ้งล่วงหน้า <del>30</del> <ins>60 วัน</ins> ก่อนย้ายออก', 'Give <del>30</del> <ins>60 days</ins> notice before leaving')}</p><p>${L('<del>ค่ามัดจำ</del> <ins>เงินประกัน</ins> 2 เดือน', '<del>Advance</del> <ins>Deposit</ins> of 2 months')}</p><span class="yes">${ok}${L('รับการแก้ไข', 'Accept')}</span>`,
    pdf: () => `<b>${L('ใบสมัคร.pdf', 'Application.pdf')}</b>${rows([['', L('ชื่อ', 'Name'), '<u></u>'], ['', L('เลขบัตร', 'ID no.'), '<u></u>'], ['', L('โทร', 'Phone'), '<u></u>'], ['', L('ที่อยู่', 'Address'), '<u></u>']])}`,
    refs: () => `<b>${L('บรรณานุกรม 24 รายการ', '24 references')}</b>${rows([['yes', ok + L('มีอยู่จริง', 'Exists'), '22'], ['yes', ok + L('แก้ปีให้', 'Year fixed'), '1'], ['no', V1.icon('search', 15) + L('ไม่พบ', 'Not found'), '1']])}`,
    bill: () => `<b>${L('ใบเสนอราคา', 'Quotation')}</b><strong>฿18,725</strong><div>${dots(QR, 8, 'qr', 'r')}<small>${L('รวม VAT 7% แล้ว', 'VAT 7% included')}</small></div>`,
    gaps: () => `<b>cart.ts</b>${rows([['yes', ok + 'total()'], ['yes', ok + 'discount()'], ['no', V1.icon('alert', 15) + 'refund()']])}<small>${L('refund ยังไม่มีเทสต์', 'refund has no test')}</small>`,
    up: () => `<b>package.json</b>${rows([['yes', ok + 'react', '19'], ['yes', ok + 'nanoid', '6'], ['no', back + 'chalk', '4']])}<small>${L('ถอยตัวที่ทำพังกลับ', 'The one that broke is back')}</small>`,
    rota: () => `<b>${L('ตารางเวร มกราคม', 'January rota')}</b>${dots(['1213121', '2131213', '3121312', '1312131', '2113213'], 21, 'big')}`,
    app: () => `${DOTS.logo(64)}<b>${L('แอป Android', 'Android app')}</b><small>${L('เวอร์ชัน 2.0', 'Version 2.0')}</small>`,
    quiz: () => `<b>${L('ข้อ 3 จาก 10', 'Question 3 of 10')}</b>${rows([['', L('ก', 'A'), bar(72)], ['yes', L('ข', 'B') + bar(88), ok], ['', L('ค', 'C'), bar(54)]])}`,
    cells: () => `<b>${L('ยอดรวม.xlsx', 'Totals.xlsx')}</b>${dots(['111111', '111111', '111211', '111111'], 27, 'big')}<small>${L('D3 สูตรไม่นับแถวสุดท้าย', 'D3 leaves out the last row')}</small>`,
    slide: () => `<b>${L('สไลด์ 4 จาก 12', 'Slide 4 of 12')}</b><div>${bars([4, 6, 5, 8], 3)}</div><small>${L('ตัวหนังสือล้น แก้แล้ว', 'Text overflow fixed')}</small>`,
    cert: () => `<div><small>${L('ขอมอบเกียรติบัตรให้', 'This certifies that')}</small><b>${L('สมหญิง ใจดี', 'Mary Lee')}</b>${bar(92)}</div><small>${L('240 คน 240 ใบ', '240 names, 240 files')}</small>`,
    stat: () => `<b>${L('ความพึงพอใจ', 'Satisfaction')}</b><strong>x\u0304 4.21</strong>${dots(['1111110000', '2222222222', '1111000000', '1100000000', '1000000000'], 19, 'big', 'r')}<small>S.D. 0.62 · p = 0.003</small>`,
    net: () => `<b>${L('ลองตอนมีปัญหา', 'When things fail')}</b>${rows([['yes', ok + L('เน็ตช้า', 'Slow net')], ['yes', ok + L('ข้อมูลว่าง', 'Empty list')], ['no', V1.icon('alert', 15) + L('เซิร์ฟเวอร์ล่ม', 'Server down')]])}<small>${L('หน้าค้างที่ "กำลังโหลด"', 'Stuck on "Loading"')}</small>`,
    run: () => `<b>${L('โปรเจกต์ที่โหลดมา', 'Downloaded project')}</b>${rows([['yes', ok + 'Node', '22'], ['yes', ok + L('แพ็กเกจ', 'Packages'), '148'], ['yes', ok + L('ฐานข้อมูล', 'Database')]])}<span class="yes">${ok}${L('เปิดหน้าเว็บได้', 'It runs')}</span>`,
    chk: () => `<b>${L('AI อีกตัวตรวจแล้ว', 'Checked by a second AI')}</b><p><del>${L('ยอด &gt; 500', 'total &gt; 500')}</del> <ins>${L('ยอด ≥ 500', 'total ≥ 500')}</ins></p><p>30% → <ins>28%</ins></p><span class="yes">${ok}${L('แก้ครบ 2 จุด', 'Both fixed')}</span>`,
    work: () => `<b>${L('งานของคุณ', 'Your jobs')}</b>${rows([['w1', L('ร้านกาแฟ', 'Coffee shop'), L('กำลังทำ', 'Working')], ['w2', L('รายงาน', 'Report'), L('รอคุณ', 'Needs you')], ['w3', L('ใบเสร็จ', 'Receipts'), L('เสร็จ', 'Done')]])}`,
    board: () => `<b>${L('กระดาน OpenDex', 'OpenDex board')}</b>${dots(['222.111.333', '222.111.333', '...........', '111.222.333', '111.222.333', '...........', '111.....333', '111.....333'], 16, 'big')}<small>${L('การ์ดย้ายช่องเอง', 'Cards move by themselves')}</small>`,
    rule: () => `<b>${L('จำไว้เป็นกฎ', 'Kept as a rule')}</b><p>${L('คำว่า “ครบ 500” ให้นับ 500 พอดีด้วย', '“From 500” includes exactly 500')}</p>`,
    wait: () => `<b>${L('รอคุณตอบ', 'Needs you')}</b><p>${L('ส่งใบเสนอราคาให้ลูกค้าเลยไหม', 'Send the quotation now?')}</p><span class="yes">${L('อนุมัติ', 'Approve')}</span>`,
    desk: () => `<b>${L('บนคอมของคุณ', 'On your computer')}</b>${rows([['', 'Coder', bar(44)], ['', 'Designer', bar(30)], ['', 'Tester', bar(54)]])}<small>${L('คนละสำเนาโฟลเดอร์', 'Each in its own copy')}</small>`,
    three: () => `<div>${dots(digits('3'), 17, 'big')}<b>${L('งานพร้อมกัน<br>บนคอมเครื่องเดียว', 'jobs at once<br>on one computer')}</b></div>`,
    sw: () => `<div><b>/check</b><s></s></div><small>${L('ตรวจงานก่อนส่ง เปิดอยู่', 'Check before finishing is on')}</small>`,
    ask: () => `<p>${L('เสาร์นี้ฝนตกไหม', 'Will it rain on Saturday?')}</p><div>${mk(0)}${mk(1)}${mk(2)}</div><small>${L('ค้นเว็บ · อ่าน 3 หน้า', 'Searched · read 3 pages')}</small>`,
    found: () => `<b>${L('แหล่งที่มา 4 เว็บ', '4 sources')}</b>${rows([['', mk(1) + L('พยากรณ์อากาศ', 'Weather Now')], ['', mk(0) + L('ข่าวเช้า', 'Morning News')], ['', mk(3) + L('คู่มือรถไฟฟ้า', 'Rail Guide')], ['', mk(4) + L('ร้านหนังสือ', 'Book Shop')]])}`,
    cite: () => `<p>${L('วันเสาร์ฝนตกร้อยละ 60 ของพื้นที่', 'Rain over 60% of the area on Saturday')} <span class="cx">${mk(1, 5)}2</span></p><small>${L('กดแล้วเปิดหน้าต้นทาง', 'Tap to open the source')}</small>`,
    marks: () => `<div>${MK.map((_, i) => mk(i, 11)).join('')}</div>`,
    page: () => `<b>${L('หน้าที่ AI ทำ', 'Page made by AI')}</b><div>${[2, 4].map(n => `<span>${mk(n, 8)}${bar(48)}${bar(34)}</span>`).join('')}</div><small>${L('ใส่โลโก้ของแต่ละเว็บให้', 'With the logo of each site')}</small>`,
    credit: () => `<b>${L('เครดิต', 'Credit')}</b><strong>฿120</strong><small>${L('เดิมชื่อ Wallet ยอดเท่าเดิม', 'Was Wallet, same balance')}</small>`,
    side: () => `<b>${L('แชตกับงาน ข้างกัน', 'Chat and work together')}</b><div><span>${bar(20) + bar(30) + bar(24) + bar(28)}</span><span><i><s></s><s></s><s></s></i>${dots(['11111', '11211', '22211', '11111'], 14)}</span></div><small>${L('คุยต่อได้ระหว่างดูผลงาน', 'Keep talking while you look')}</small>`,
    plan: () => `<b>${L('แผน 2 จาก 4', 'Plan, 2 of 4')}</b>${rows([['yes', L('อ่านเมนูร้าน', 'Read the menu')], ['yes', L('เช็กวันหยุด', 'Check holidays')], ['now', L('เขียนหน้าจอง', 'Write the page')], ['', L('ลองบนมือถือ', 'Try on a phone')]])}`,
    diff: () => `<b>wage.py</b><p><del>hours - 8</del><ins>max(hours - 8, 0)</ins></p><small>${L('เห็นบรรทัดที่ถูกแก้', 'See the line that changed')}</small>`,
    fixed: () => `<b>${L('ยอดขาย.xlsx', 'Sales.xlsx')}</b>${rows([['', 'C3', '<del>19</del> 91'], ['', 'E7', L('รวมครบ', 'Full sum')]])}<small>${L('บอกทุกช่องที่ถูกแก้', 'Every changed cell')}</small>`,
    live: () => `<div>${dots(['1111111', '0110111', '1111111', '1101111'], 15)}<s></s></div><span class="yes">${V1.icon('rocket', 16)}Publish</span>`,
    acct: () => { const on = (n, k) => `<circle cx="48" cy="48" r="41" pathLength="24" class="${k}" stroke-dasharray="${'.62 .38 '.repeat(n)}0 99"/>`;
      return `<b>${L('บัญชีงาน', 'Work account')}</b><div><svg viewBox="0 0 96 96">${on(24, '')}${on(15, 'on')}</svg><p><strong>64%</strong><small>${L('รีเซ็ต 17:30', 'Resets 17:30')}</small></p></div>`; },
    accts: () => `<b>${L('บัญชี AI ของคุณ', 'Your AI accounts')}</b>${rows([['', L('งาน', 'Work'), '64%'], ['', L('ส่วนตัว', 'Personal'), '100%'], ['no', L('ร้าน', 'Shop'), L('เต็ม', 'Full')]])}<small>${L('มีกี่บัญชีก็เพิ่มได้', 'Add as many as you have')}</small>`,
    full: () => `<b>${L('ลิมิตเต็ม งานหยุดรอ', 'Limit full, job waits')}</b>${rows([['', L('ใช้บัญชีค่ายอื่น', 'Another company')], ['', L('ใช้โมเดล Kyber', 'A Kyber model')]])}<span class="yes">${L('รอแล้วทำต่อเอง', 'Wait, then go on')}</span>`,
    math: () => `<b>${L('ค่างวดต่อเดือน', 'Monthly payment')}</b><p><i>A</i> = <span><u><i>P</i> · <i>r</i></u><u>1 − (1 + <i>r</i>)<sup>−<i>n</i></sup></u></span></p><small>${L('สูตรแสดงครบทุกบรรทัด', 'Every line of a formula')}</small>`,
    tried: () => `<b>${L('ลองรันก่อนส่ง', 'Run before you get it')}</b>${rows([['yes', ok + L('ยอดรวมตรง', 'Totals match')], ['yes', ok + L('ไฟล์ว่าง', 'Empty file')], ['fix', ok + L('ปัดเศษ', 'Rounding'), L('แก้แล้ว', 'fixed')]])}<small>${L('AI ตรวจงานตัวเอง', 'The AI checks its work')}</small>`,
    icons: () => `<b>${L('หน้าเว็บที่ AI ทำ', 'A page made by AI')}</b><svg class="shop" viewBox="0 0 164 84" fill="none"><rect width="164" height="84" rx="13" fill="#f3e6cf"/><circle cx="136" cy="21" r="8" fill="#e58a3c"/><path d="M0 70h164v1a13 13 0 0 1-13 13H13A13 13 0 0 1 0 71z" fill="#cfd8bd"/><rect x="36" y="32" width="80" height="39" rx="3" fill="#fffdf7"/><path d="M31 20h90l6 15a8 8 0 0 1-16 0 8 8 0 0 1-16 0 8 8 0 0 1-16 0 8 8 0 0 1-16 0 8 8 0 0 1-16 0 8 8 0 0 1-16 0z" fill="#1c6b4b"/><path d="M47 20h15l1 15a8 8 0 0 1-16 0zM77 20h14l4 15a8 8 0 0 1-16 0z" fill="#8cc9a6"/><rect x="45" y="48" width="33" height="15" rx="2" fill="#a9d3df"/><rect x="88" y="46" width="19" height="25" rx="2" fill="#7a4a2a"/><circle cx="103" cy="59" r="1.5" fill="#f3e6cf"/></svg><div><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg></i><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg></i><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4h2.7l1.6 4-2 1.5a11 11 0 0 0 5.7 5.7l1.5-2 4 1.6v2.7a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4z"/></svg></i></div><small>${L('ใช้ไอคอนที่วาดจริง', 'With drawn icons')}</small>`,
    mend: () => `<b>${L('คำที่หลุดภาษา', 'A slip of language')}</b><p>${L('ลูกค้า<del>關心</del> <ins>สนใจ</ins> รุ่นใหม่', 'Customers <del>關心</del> <ins>like</ins> the new model')}</p><span class="yes">${ok}${L('แก้ก่อนถึงคุณ', 'Fixed for you')}</span>`,
    goal: () => `<b>${L('เปิดหน้าแรก (วินาที)', 'Home page (seconds)')}</b><svg viewBox="0 0 176 96">${[[4.2, 76], [2.9, 52], [3.4, 61], [1.6, 29], [0.9, 16]].map(([v, h], i) => `<rect x="${i * 36}" y="${92 - h}" width="28" height="${h}" rx="4" class="${i === 4 ? 'hit' : i === 2 ? 'off' : ''}" style="--i:${i}"/><text x="${i * 36 + 14}" y="${86 - h}" text-anchor="middle">${v}</text>`).join('')}<path d="M0 73.5h176"/></svg><small>${L('รอบ 5 ถึงเป้า ต่ำกว่า 1', 'Round 5 met the target')}</small>`,
    folk: () => `<b>${L('ผู้ใช้จำลองสั่งซื้อ', 'Simulated users, one order')}</b>${rows([['yes', ok + L('คนเน็ตช้า', 'Weak signal')], ['yes', ok + L('จอเล็ก', 'Small phone')], ['no', V1.icon('alert', 15) + L('ผู้สูงอายุ', 'Older person')]])}<small>${L('ติดขั้น 3 ปุ่มเล็กเกินไป', 'Stuck at step 3: tiny button')}</small>`,
    cutp: () => `<b>${L('ตัดเหล็ก 6 เมตร', 'Cutting 6 m tubes')}</b><div>${['1112223', '11112', '2222'].map(r => `<p>${[...r].map(n => `<s class="k${n}"></s>`).join('')}</p>`).join('')}</div><small>${L('16 เส้น เศษ 5.5%', '16 tubes, 5.5% waste')}</small>`,
    route: () => `<b>${L('ส่งของวันศุกร์', 'Friday deliveries')}</b><svg viewBox="0 0 176 104"><path class="r1" d="M84 58 60 20 22 30 30 64Z"/><path class="r2" d="M84 58 118 14 158 34 146 72Z"/><path class="r3" d="M84 58 64 92 112 96Z"/>${[[60, 20], [22, 30], [30, 64]].map(c => `<circle class="r1" cx="${c[0]}" cy="${c[1]}" r="6"/>`).join('')}${[[118, 14], [158, 34], [146, 72]].map(c => `<circle class="r2" cx="${c[0]}" cy="${c[1]}" r="6"/>`).join('')}${[[64, 92], [112, 96]].map(c => `<circle class="r3" cx="${c[0]}" cy="${c[1]}" r="6"/>`).join('')}<rect x="77" y="51" width="14" height="14" rx="3"/></svg><small>${L('3 คัน รวม 152 กม.', '3 vehicles, 152 km')}</small>`,
    port: () => `<b>${L('ย้ายภาษาของโค้ด', 'Moving code over')}</b><p><span>PHP</span>${V1.icon('right', 15)}<span>Node</span></p>${rows([['yes', ok + L('ตรงกัน', 'Same'), '33'], ['no', V1.icon('alert', 15) + L('ปัดเศษต่าง', 'Rounding'), '1']])}`,
    past: () => `<b>${L('เคยเจอแล้ว', 'Seen before')}</b><p>${L('วันที่เลื่อนไป 1 วัน เพราะเวลาไทยกับ UTC', 'Dates one day off: Thai time and UTC')}</p><span class="yes">${ok}${L('ใช้วิธีเดิมได้ผล', 'Same fix worked')}</span>`,
    win: () => `<b>${L('ลิมิตของคุณ', 'Your limit')}</b>${rows([['', L('รอบ 4 ชั่วโมง', '4 hours'), '35%'], ['', L('รอบสัปดาห์', 'Week'), '48%'], ['', L('ทั้งเดือน', 'Month'), '62%']])}`,
    span: () => `<b>${L('วันที่ 11 จาก 30', 'Day 11 of 30')}</b>${dots(['111111', '111120', '000000', '000000', '000000'], 24)}`,
    again: () => `<b>${L('รอบ 4 ชั่วโมงเต็ม', '4-hour window full')}</b><strong>14:30</strong><small>${L('ใช้ต่อได้ตามเวลานี้', 'You can go on at this time')}</small>`,
    same: () => `<b>${L('ที่ยังเหมือนเดิม', 'Still the same')}</b>${rows([['yes', ok + L('ราคาแพลน', 'Plan prices')], ['yes', ok + L('ลิมิตทั้งเดือน', 'Monthly limits')], ['yes', ok + L('รอบที่จ่ายไว้แล้ว', 'Time already paid')]])}`,
    cli: () => `<b>${L('Codex ในคอมคุณ', 'Codex on your computer')}</b><p>codex -m gpt-6.2-sol</p>${rows([['yes', ok + L('แก้ไฟล์', 'Edits files')], ['yes', ok + L('รันคำสั่ง', 'Runs commands')], ['yes', ok + L('รันเทสต์', 'Runs tests')]])}`,
    names: () => `<b>${L('ชื่อโมเดลที่ใช้ได้', 'Model names that work')}</b>${rows([['', 'gpt-6.3-astra'], ['', 'gpt-6.2-sol'], ['', 'gpt-6-luna']])}`,
    glow: () => `<b>Glow</b><strong>฿259</strong><p><del>฿349</del> ${L('ถึง 6 ม.ค.', 'until 6 Jan')}</p><small>${L('ราคาต่อเดือน', 'Per month')}</small>`,
    sizes: () => `<b>${L('เลือกได้ 6 ขนาด', 'Six sizes')}</b>${rows([['', 'Glow', '฿259'], ['', 'Beam', '฿699'], ['', 'Flare', '฿1,490'], ['', 'Blaze', '฿3,490']])}<small>${L('และ Radiant กับ Zenith', 'and Radiant and Zenith')}</small>`,
    crew: () => `<b>Business</b>${rows([['', L('3 คน', '3 people'), '฿1,047'], ['', L('5 คน', '5 people'), '฿1,745'], ['', L('10 คน', '10 people'), '฿3,490'], ['', L('15 คน', '15 people'), '฿4,990']])}<small>${L('ราคาต่อเดือน ทั้งทีม', 'Per month, whole team')}</small>`,
    seat: () => `<b>${L('ต่อคนต่อเดือน', 'Per person a month')}</b><strong>฿349</strong><small>${L('ลิมิตเฉลี่ยเท่าแพลน Plus', 'Average limit of Plus')}</small>`,
    grow: () => `<b>${L('เพิ่มคนกลางเดือน', 'Add people mid-month')}</b><p>${L('จาก 3 เป็น 5 คน', 'From 3 to 5 people')}</p><strong>฿349</strong><small>${L('เหลือ 15 วัน จ่ายแค่ 15 วัน', '15 days left, pay for 15')}</small>`,
    pool: () => `<b>${L('ลิมิตของทีมเดือนนี้', 'Team limit this month')}</b>${rows([['', L('น้ำ', 'Nam'), '17%'], ['', L('บีม', 'Beam'), '50%'], ['', L('ฟ้า', 'Fah'), '6%']])}`,
    kite: () => `<img src="/img/up/s-kite.webp" alt=""><b>${V1.icon('play', 15)} ${L('คลิป 720p', '720p clip')}</b>`,
    wok: () => `<img src="/img/up/s-wok.webp" alt=""><b>${V1.icon('play', 15)} ${L('คลิปอาหาร', 'Food clip')}</b>`,
    fruit: () => `<img src="/img/up/s-oranges.webp" alt=""><b>${L('รูป 4K', '4K picture')}</b>`,
    river: () => `<img src="/img/up/s-market.webp" alt=""><b>${L('ภาพวาด', 'Illustration')}</b>`,
    makes: () => `<b>${L('เลือกได้ 13 โมเดล', '13 models')}</b>${rows([['', 'Seedance 2.6'], ['', 'Kling 4.5'], ['', 'Nano Banana 3']])}`,
    frame: () => `<b>Frame</b><strong>฿499</strong><small>${L('ราคาต่อเดือน', 'Per month')}</small>`,
    ver: v => dots(digits(v), 26, 'big'),
  };
  const art = x => { const cols = x.art?.length ? x.art : [['ver']]; return `<div class="v-ua${x.art?.length ? '' : ' one'}" aria-hidden="true">${cols.map((c, i) => `<div class="v-uac" style="--c:${i}">${c.filter(k => TILE[k]).map(k => `<div class="v-uat t-${k}">${TILE[k](x.v)}</div>`).join('')}</div>`).join('')}</div>`; };
  const name = x => `Kyber ${esc(x.v)}${x.h ? ' ' : ': '}${X(x.h || x.t)}`;
  const ic = (n, s) => V1.icon(n, s);
  /** l = เวอร์ชันที่จะแสดง ใหม่สุดก่อน · เนื้อเต็มของตัวใหม่สุด ที่เหลือเป็นบรรทัดสรุป */
  function open(l) {
    const x = l[0], hi = x.hi?.length ? x.hi : x.d.slice(0, 3), can = !!x.go?.length, in_ = `/login?next=`;
    const task = (g, i, r, j) => `<li><button type="button" data-go="${i}.${j}">${ic(r.i, 22)}<span>${X(r)}</span>${r.file ? `<small>${esc(r.file)}</small>` : ic('right', 18)}</button></li>`;
    sheet(L('อัปเดตใหม่ของ Kyber', 'What\u2019s new in Kyber'), `${art(x)}<div class="v-ub" data-notr>
      <div class="v-u1"><h2>Kyber ${esc(x.v)}<br>${X(x.h || x.t)}</h2>${x.s ? `<p class="v-us">${X(x.s)}</p>` : ''}<ul class="v-uh">${hi.map(h => `<li>${h.i ? ic(h.i, 24) : '<i></i>'}<span>${X(h)}</span></li>`).join('')}</ul>
        <p class="v-uv"><a href="/blog?c=1">${L(`Kyber ${esc(x.v)} มีอะไรใหม่ทั้งหมด`, `Everything new in Kyber ${esc(x.v)}`)}</a></p>${l.slice(1).map(o => `<p class="v-uv"><a href="/blog?c=1">${name(o)}</a></p>`).join('')}</div>
      ${can ? `<div class="v-u2" hidden><h2 tabindex="-1">${L('อยากให้ช่วยงานไหน', 'What can we help with?')}</h2><p class="v-us">${x.go.some(g => g.l.some(r => r.say)) ? L('เลือกแล้วข้อความจะรออยู่ในช่องพิมพ์ แก้ก่อนส่งได้', 'Your message will be waiting in the box. Change it before you send.') : L('กดแล้วเปิดหน้าที่ใช้ได้เลย', 'Each one opens the page where you use it.')}</p>${x.go.map((g, i) => `<h3>${X(g.t)}</h3><ul class="v-ug">${g.l.map((r, j) => task(g, i, r, j)).join('')}</ul>`).join('')}</div>` : ''}
      </div><div class="v-updf">${can ? `<button type="button" class="v-btn ink" data-try>${L('เลือกงานที่จะลอง', 'Choose something to try')}</button>` : `<a class="v-btn ink" href="/blog?c=1">${L('ดูรายละเอียด', 'See the details')}</a>`}<button type="button" class="v-btn" data-ok>${L('ไว้ก่อน', 'Not now')}</button></div>`, (d, close) => {
      d.classList.add('v-updbg'); const q = s => d.querySelector(s), box = q('.sheet');
      q('[data-ok]').onclick = () => { if (!box.classList.contains('pick')) return close(); view(0); q('[data-try]').focus({ preventScroll: true }); }; if (!can) return;
      const view = n => { box.classList.toggle('pick', !!n); q('.v-u1').hidden = !!n; q('.v-u2').hidden = !n; q('[data-try]').hidden = !!n; q('[data-ok]').textContent = n ? L('ย้อนกลับ', 'Back') : L('ไว้ก่อน', 'Not now'); q('.v-ub').scrollTop = 0; };
      q('[data-try]').onclick = () => { view(1); q('.v-u2 h2').focus({ preventScroll: true }); };
      box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.go.split('.'), r = x.go[i].l[j], to = r.href || '/chat?text=' + encodeURIComponent(L4(r.say.th, r.say.en)); close(); go(me || r.href ? to : in_ + encodeURIComponent(to)); });
    });
  }
  return { open, art };
})();
window.UPDW = UPDW;
