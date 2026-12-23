// ตัวเลขที่ประกาศอยู่บนเว็บจริง (หน้าราคาและหน้าแพลน) ใช้ร่วมกันทุกหน้าของม็อกอัป · ของคน ร้าน และยอดใช้เป็นตัวอย่าง
'use strict';
const PRICE = { // บาทต่อ 1 ล้าน token: [ถาม, ตอบ, อ่านซ้ำจากความจำ, เขียนความจำ, แพงขึ้นเมื่อยาวเกิน 272K]
  luna: [.4542, 2.265, .0455, .4542, 1], sol61: [12.075, 60.375, .605, 15.095, 1], sol: [12.35, 61.65, .6175, 15.4375, 1], terra: [5.175, 25.875, .954, 6.47, 1], astra63: [51.75, 258.75, 5.175, 64.6875, 1], astra: [51.75, 258.75, 5.175, 64.6875, 1],
  haiku: [1.38, 6.9, .196, 1.73, 1], sonnet: [23, 115, 5.87, 28.7373, 1], opus: [46, 230, 9.78, 57.5128, 1],
  gflash: [6.47, 32.34, 2.34, 4.7, 1], helium: [3.14, 10.17, .313, 1.56], hydrogen: [22.71, 113.81, 7.43, 22.71, 1], argon: [20.7, 103.5, 12.36, 25.88, 1], carbon: [33.6, 161, 33.65, 33.65, 1], gemini: [55.3, 168, 33.55, 33.55, 1],
  flash: [4.4, 17.6, .09, 0], money: [22.71, 113.81, 2.34, 22.71, 1], law: [22.71, 113.81, 2.34, 22.71, 1],
  dsu: [10, 35, 1.95, 0], dsup: [10, 35, .38, 0], dsux: [10, 16, 3.5, 10.2], solu61: [12, 56, .6, 15, 1], solu: [12, 56, .6, 15, 1], astrau6: [60, 280, 6, 75, 1], astrau: [48, 224, 2.4, 60, 1], qwen: [.7601, 3.78, .227, .95], hunyuan: [4.2, 16.995, .195, .3923],
};
// หนึ่งคำถาม = ถามพร้อมประวัติ 2,000 token (อ่านซ้ำจากความจำครึ่งหนึ่ง) ตอบ 500 token · สูตรเดียวกับเครื่องคิดเลขบนหน้าราคา
const perAsk = (id, ask = 2000, ans = 500, mem = .5) => { const p = PRICE[id]; return (ask * (1 - mem) * p[0] + ask * mem * p[2] + ans * p[1]) / 1e6; };
const fmtAsk = v => v >= .1 ? '฿' + v.toFixed(2) : v >= .01 ? '฿' + v.toFixed(3) : '฿' + v.toFixed(4);
// แพลน: q = โควตาเทียบกับ Free ทั้งเดือน · c = ข้อความเทียบบนเว็บจริง · once = ซื้อได้ครั้งเดียว · days = อายุ
const PLANS = [
  { id: 'free', n: 'Free', p: 0, q: 1, s: ['ใช้ได้ทุกโมเดล จ่ายจาก Wallet ตามที่ใช้จริง', 'Every model, paid from your Wallet as you go'], c: [], no: ['agent', 'api'] },
  { id: 'lite', n: 'Lite', p: 169, y: 1690, q: 8, s: ['แพลนรายเดือนราคาประหยัด', 'The budget monthly plan'], c: [['DeepSeek Flash', 105, 'd'], ['DeepSeek Uncen', 85, 'd']], no: ['agent'] },
  { id: 'plus', n: 'Plus', p: 349, y: 3490, q: 16, s: ['เริ่มต้นคุ้มสุด', 'The best value to start with'], c: [['Claude Sonnet', 19, 'd'], ['DeepSeek Flash', 220, 'd']] },
  { id: 'pro', n: 'Pro', p: 749, y: 7490, q: 35, s: ['เหมาะเขียนโค้ดและทำงานทุกวัน', 'Built for daily coding and work'], c: [['Claude Sonnet', 40, 'd'], ['agent', '43–103', 'm']] },
  { id: 'max', n: 'Max', p: 1490, y: 14900, q: 70, s: ['สำหรับคนใช้หนักทั้งวัน', 'For heavy use, all day'], c: [['Claude Sonnet', 80, 'd'], ['agent', '86–206', 'm']] },
  { id: 'max5', n: 'Max x5', p: 3390, y: 33900, q: 158, s: ['โปรเจกต์ใหญ่ รัน agent ต่อเนื่อง', 'Big projects, agents running all day'], c: [['Claude Sonnet', 185, 'd'], ['agent', '193–471', 'm']] },
  { id: 'eternal', n: 'Eternal', p: 6790, y: 67900, q: 317, s: ['งบสูงสุด เหมาะทีมและงานอัตโนมัติ', 'The largest budget, for teams and automation'], c: [['Claude Sonnet', 375, 'd'], ['agent', '386–943', 'm']] },
];
const TRIAL = [
  { id: 'go', n: 'Go', p: 69, q: 3, days: 7, once: 1, s: ['ลองโมเดลและลิมิตเท่าแพลน Plus 7 วัน', 'Plus models and limits for 7 days'], c: [['Claude Sonnet', 16, 'd']], no: ['agent'] },
  { id: 'max7', n: 'Max 7 วัน', en: 'Max, 7 days', p: 499, q: 23, days: 7, s: ['Max เต็มสัปดาห์ ใช้ได้ทุกโมเดลรวม Uncen', 'A full week of Max, every model, Uncen too'], c: [['Claude Sonnet', 120, 'd'], ['agent', '28–69', 'w']] },
];
const TEAMP = [
  { id: 'team3', n: 'Team 3', p: 1090, y: 10900, q: 51, seats: 3, s: ['งบรวม 3 คน', 'One budget for 3 people'], c: [] },
  { id: 'team5', n: 'Team 5', p: 1790, y: 17900, q: 84, seats: 5, s: ['งบรวม 5 คน', 'One budget for 5 people'], c: [] },
];
const PACKS = { uncen: [['S', '50M', 109], ['M', '150M', 339], ['L', '400M', 899]], gemini: [['S', '10M', 89], ['M', '30M', 269], ['L', '80M', 719]], claude: [['S', '7.5M', 99], ['M', '22M', 299], ['L', '60M', 799]] }; // แพ็ก 7 วัน
const plname = p => L === 'en' && p.en || p.n, money0 = v => '฿' + v.toLocaleString('en-US');
