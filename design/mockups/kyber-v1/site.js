// เว็บตัวอย่างที่ AI สร้างในหน้า Code: ร้านกาแฟบ้านสวน (แต่งขึ้นทั้งหมด วาดเองทั้งหมด)
// โค้ดที่โชว์ในแท็บโค้ดคือโค้ดชุดเดียวกับที่กำลังแสดงในตัวอย่าง · อยู่ใน shadow root จึงไม่ปนกับหน้าของ Kyber
'use strict';
const CUP = (c, top, steam = '') => `<svg viewBox="0 0 120 96" aria-hidden="true"><ellipse cx="58" cy="86" rx="42" ry="6" fill="#1f3a2b" opacity=".14"/><path d="M22 34h68c1 28-8 48-34 48S21 62 22 34z" fill="${c}"/><path d="M88 42c18-4 24 22-2 28" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/><ellipse cx="56" cy="34" rx="34" ry="9" fill="${top}"/><path d="M30 46c1 16 6 26 14 31" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"/>${steam}</svg>`;
const GLASS = (a, b, ice) => `<svg viewBox="0 0 120 96" aria-hidden="true"><ellipse cx="60" cy="89" rx="30" ry="5" fill="#1f3a2b" opacity=".14"/><path d="M36 14h48l-6 74H42z" fill="${b}"/><path d="M38 34h44l-4 54H42z" fill="${a}"/>${ice ? '<path d="m46 38 12-5 6 11-12 6zM64 47l11-3 3 11-11 4z" fill="#fff" opacity=".72"/>' : ''}<path d="M36 14h48l-1 8H37z" fill="#fff" opacity=".55"/><path d="M70 2 62 40" stroke="#e2543a" stroke-width="5" stroke-linecap="round"/><path d="M45 28l3 48" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/></svg>`;
const CAKE = `<svg viewBox="0 0 120 96" aria-hidden="true"><ellipse cx="60" cy="84" rx="50" ry="8" fill="#1f3a2b" opacity=".14"/><ellipse cx="60" cy="80" rx="48" ry="8" fill="#fff"/><path d="M20 76V46l58-24c14 5 22 14 22 24v30z" fill="#ffd564"/><path d="M20 46l58-24c14 5 22 14 22 24z" fill="#fff6dc"/><path d="M20 58h80v8H20z" fill="#fff6dc"/><path d="M70 30c5-10 17-9 19-3 2 7-9 12-14 11-4 0-7-4-5-8z" fill="#f0862f"/><path d="M80 24c0-6 4-9 9-9-1 5-4 8-9 9z" fill="#2f6b43"/></svg>`;
const CAKEY = CAKE.replace('fill="#ffd564"', 'fill="#efaf2b"'); // ใช้บนพื้นเหลือง
const STEAM = '<path d="M46 20c-6-7 5-9 0-17M62 20c-6-7 5-9 0-17" fill="none" stroke="#1f3a2b" stroke-width="3.500" stroke-linecap="round" opacity=".22"/>';
const GARDEN = `<svg viewBox="0 0 640 460" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<path fill="#bfe3c4" d="M0 0h640v460H0z"/><circle cx="502" cy="112" r="58" fill="#ffd564"/><path d="M0 330c96-54 190-48 300-14s226 30 340-26v170H0z" fill="#8cc79a"/><path d="M0 382c120-34 250-26 356-6s196 12 284-14v98H0z" fill="#4f9a66"/>
<path d="M96 460c8-90 4-170-14-256l44-10c10 84 14 172 10 266z" fill="#8a5a3c"/><path d="M118 250c26-22 54-34 88-38l4 16c-32 6-58 20-84 44z" fill="#8a5a3c"/>
<path d="M-60 60C-40-40 60-70 130-40c60-50 170-30 186 34 46 14 50 84 6 104-14 46-84 60-120 30-34 36-104 34-128-4C10 160-70 130-60 60z" fill="#2f6b43"/><path d="M-30 80c14-46 70-60 110-36 34-34 104-22 118 16 40-6 70 26 58 58-18 30-70 34-96 10-30 30-92 26-112-8C10 138-44 122-30 80z" fill="#3f8354"/>
<g fill="#f0862f"><path d="M66 176c-14-4-20 12-14 24 6 11 22 10 26-2 3-9-2-19-12-22zM176 148c-14-4-20 12-14 24 6 11 22 10 26-2 3-9-2-19-12-22zM262 120c-12-3-17 10-12 21 5 9 19 8 22-2 3-8-2-16-10-19z"/></g><path d="M66 176c0-14 2-24 6-34M176 148c0-10 2-18 6-26M262 120c0-9 2-15 5-21" stroke="#2f6b43" stroke-width="4" fill="none" stroke-linecap="round"/>
<g transform="translate(330 250)"><ellipse cx="120" cy="188" rx="146" ry="16" fill="#1f3a2b" opacity=".18"/><path d="M14 74h214l-14 18H28z" fill="#a86b45"/><path d="M52 90 34 188M190 90l18 98M120 90v98" stroke="#7d4c30" stroke-width="11" stroke-linecap="round"/><path d="M6 66h230a8 8 0 0 1 0 16H6a8 8 0 0 1 0-16z" fill="#c68557"/>
<path d="M58 34h40c0 20-5 32-20 32S58 54 58 34z" fill="#fff"/><path d="M97 40c12-2 14 14-1 17" stroke="#fff" stroke-width="5" fill="none"/><ellipse cx="78" cy="35" rx="20" ry="5" fill="#6b4028"/><path d="M72 24c-5-6 4-8 0-15M84 24c-5-6 4-8 0-15" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
<path d="M140 20h32l-4 46h-24z" fill="#ffe7a8"/><path d="M141 34h30l-3 32h-24z" fill="#f0862f"/><path d="M162 8l-5 30" stroke="#e2543a" stroke-width="4" stroke-linecap="round"/><path d="M190 66c-2-20 8-34 22-40 6 16 2 32-10 40z" fill="#2f6b43"/><path d="M182 66h30l-4 0z" fill="#fff"/></g>
<g fill="#fff"><path d="M560 424c8 0 14 5 14 12h-28c0-7 6-12 14-12z" opacity=".5"/></g><g fill="#ffd564"><circle cx="40" cy="430" r="6"/><circle cx="250" cy="440" r="5"/><circle cx="596" cy="400" r="6"/><circle cx="310" cy="424" r="4"/></g></svg>`;
const MENU = [ // id, ชื่อ, ราคา, รูป, คำอธิบาย
  ['latte', 'ลาเต้น้ำผึ้งป่า', 75, CUP('#f4f0e4', '#c99a6b', STEAM), 'ร้อน หวานน้อย'], ['mango', 'กาแฟมะม่วงสกัดเย็น', 90, GLASS('#6b4028', '#ffc34d', 1), 'เย็น เปรี้ยวหวาน'], ['cocoa', 'โกโก้นมโอ๊ต', 80, GLASS('#7a4a30', '#efe0c8', 1), 'เย็น ไม่ใส่นมวัว'],
];
const SWEET = ['cake', 'เค้กมะม่วงบ้านสวน', 95, CAKE, 'ทำใหม่ทุกเช้า'];
const card = ([id, n, p, art, d]) => `<li class="item" data-b="card"><div class="art" data-b="img">${art}</div><h3 data-b="h">${n}</h3><p data-b="p">${d}</p><div class="buy"><b data-b="p">฿${p}</b><button type="button" data-add="${id}" data-p="${p}" data-b="btn" aria-label="เพิ่ม ${n}">เพิ่ม</button></div></li>`;
const SITE = {
  html: (sweet, bar) => `<header class="top"><strong data-b="h">บ้านสวน</strong><nav><a href="#menu" data-b="p">เมนู</a><a href="#visit" data-b="p">แวะมา</a></nav><button type="button" class="cart" data-b="btn">ตะกร้า <b>0</b></button></header>
<section class="hero"><div class="pic" data-b="img">${GARDEN}</div><div class="say"><h1 data-b="h">กาแฟใต้ต้นมะม่วง</h1><p data-b="p">คั่วเอง ชงทีละแก้ว นั่งได้ทั้งบ่าย</p><a class="cta" href="#menu" data-b="btn">สั่งกาแฟ</a></div></section>
<section class="menu" id="menu"><h2 data-b="h">เมนูวันนี้</h2><ul>${[...MENU, ...(sweet ? [SWEET] : [])].map(card).join('')}</ul></section>
<section class="visit" id="visit"><div><h2 data-b="h">เปิดทุกวัน 8:00 ถึง 17:00</h2><p data-b="p">จอดรถใต้ร่มไม้ได้ 12 คัน พาน้องหมามาได้</p></div><a class="cta" href="#visit" data-b="btn">ดูแผนที่</a></section>
${bar ? `<div class="order" hidden><span><b class="n">0</b> รายการ</span><strong class="sum">฿0</strong><button type="button">ยืนยันออเดอร์</button></div>` : ''}`,
  css: `:root {
  --leaf: #2f6b43;
  --deep: #1f3a2b;
  --mango: #ffd564;
  --chili: #e2543a;
  --milk: #fffdf6;
}
body { margin: 0; background: var(--milk); color: var(--deep);
  font: 400 16px/1.6 Mitr, sans-serif; }
.top { display: flex; align-items: center; gap: 18px;
  padding: 14px 20px; }
.top strong { font-size: 21px; font-weight: 600; color: var(--leaf); }
.top nav { display: flex; gap: 16px; margin-left: auto; }
.top a { color: inherit; text-decoration: none; }
.cart { border: 0; border-radius: 99px; padding: 9px 16px;
  background: var(--mango); color: inherit; font: inherit; }
.hero { position: relative; margin: 0 12px; border-radius: 28px;
  overflow: hidden; min-height: clamp(470px, 57cqw, 680px); display: grid;
  background: #bfe3c4; }
.hero .pic, .hero svg { position: absolute; inset: 0;
  width: 100%; height: 100%; }
.say { position: relative; align-self: start; justify-self: end;
  width: 45%; padding: 34px 30px 0 0; }
.say h1 { margin: 0; font-size: clamp(34px, 6.6cqw, 68px);
  line-height: 1.16; font-weight: 600; text-wrap: balance; }
.say p { margin: 10px 0 18px; font-size: 18px; max-width: 18em; }
.cta { display: inline-block; padding: 12px 24px; border-radius: 99px;
  background: var(--chili); color: #fff; text-decoration: none;
  font-weight: 500; font-size: 17px; }
.menu { padding: 42px 20px 10px; }
.menu h2, .visit h2 { margin: 0 0 16px; font-size: 28px;
  font-weight: 600; line-height: 1.3; }
.menu ul { list-style: none; margin: 0; padding: 0; display: grid;
  gap: 14px; grid-template-columns: repeat(auto-fit, minmax(196px, 1fr)); }
.item { border-radius: 24px; background: #fff; padding: 14px;
  box-shadow: 0 10px 26px -16px rgb(31 58 43 / .4); }
.art { border-radius: 16px; background: #e4f1dd; padding: 12px; }
.art svg { display: block; width: 100%; height: 116px; }
.item h3 { margin: 12px 0 0; font-size: 18px; font-weight: 500; }
.item p { margin: 0; color: #4f6b5a; font-size: 15px; }
.buy { display: flex; align-items: center;
  justify-content: space-between; margin-top: 10px; }
.buy b { font-weight: 600; font-size: 19px; }
.buy button { border: 0; border-radius: 99px; padding: 9px 18px;
  background: var(--leaf); color: #fff; font: 500 15px Mitr; }
.visit { display: flex; flex-wrap: wrap; align-items: center;
  justify-content: space-between; gap: 18px; margin: 34px 12px 12px;
  padding: 30px 28px; border-radius: 28px; background: var(--leaf);
  color: #fff; }
.visit h2 { margin: 0; } .visit p { margin: 4px 0 0; }
.visit .cta { background: var(--mango); color: var(--deep); }
@container (max-width: 560px) {
  .top nav { display: none; } .cart { margin-left: auto; }
  .hero { min-height: 576px; }
  .hero .pic { inset: auto 0 0; height: 336px; }
  .hero svg { overflow: visible; }
  .say { width: auto; justify-self: stretch; padding: 30px 24px 0; }
  .menu ul { grid-template-columns: 1fr 1fr; gap: 10px; }
  .art svg { height: 88px; } .item { padding: 10px; border-radius: 20px; }
  .item h3 { font-size: 16px; line-height: 1.35; }
  .visit h2 { font-size: 24px; }
  .buy button { padding: 9px 13px; }
}`,
  bar: `.order { position: sticky; bottom: 12px; margin: 0 12px 12px;
  display: flex; align-items: center; gap: 14px; padding: 10px 10px
  10px 22px; border-radius: 99px; background: var(--deep); color: #fff; }
.order strong { margin-left: auto; font-size: 20px; }
.order button { border: 0; border-radius: 99px; padding: 12px 20px;
  background: var(--mango); color: var(--deep); font: 500 16px Mitr; }`,
  js: `const cart = new Map();

function add(id, price) {
  const row = cart.get(id) || { n: 0, price };
  row.n++;
  cart.set(id, row);
  draw();
}

function draw() {
  let n = 0, sum = 0;
  for (const row of cart.values()) {
    n += row.n;
    sum += row.n * row.price;
  }
  document.querySelector('.cart b').textContent = n;
  const bar = document.querySelector('.order');
  bar.hidden = n === 0;
  bar.querySelector('.n').textContent = n;
  bar.querySelector('.sum').textContent = '฿' + sum;
}

for (const b of document.querySelectorAll('[data-add]')) {
  b.onclick = () => add(b.dataset.add, +b.dataset.p);
}`,
};
// วางเว็บลงกรอบตัวอย่าง: มีแถบสั่งซื้อและของหวานหรือไม่ แล้วแต่รอบที่แก้
function putSite(host, { sweet = true, bar = true } = {}) {
  const r = host.shadowRoot || host.attachShadow({ mode: 'open' }), css = (SITE.css + (bar ? SITE.bar : '')).replace(':root', ':host').replace('body {', '.page {');
  r.innerHTML = `<style>*{box-sizing:border-box}:host{display:block;container-type:inline-size}.page{min-height:100%}button{cursor:pointer}[hidden]{display:none!important}.order b{font-weight:600}.top b{font-weight:600}:focus-visible{outline:3px solid #2f6b43;outline-offset:2px}${css}</style><div class="page" lang="th">${SITE.html(sweet, bar)}</div>`;
  const cart = new Map(), q = s => r.querySelector(s), draw = () => { let n = 0, sum = 0; for (const x of cart.values()) { n += x.n; sum += x.n * x.p; } q('.cart b').textContent = n; const o = q('.order'); if (o) { o.hidden = !n; q('.n').textContent = n; q('.sum').textContent = '฿' + sum; } };
  r.querySelectorAll('[data-add]').forEach(b => { b.onclick = () => { const x = cart.get(b.dataset.add) || { n: 0, p: +b.dataset.p }; x.n++; cart.set(b.dataset.add, x); draw(); }; });
  r.querySelectorAll('a[href^="#"]').forEach(a => { a.onclick = e => { e.preventDefault(); q(a.getAttribute('href'))?.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); }; });
  return r;
}
// ภาพย่อของโปรเจกต์อื่น: วาดเอง คนละโลกกัน
const THUMB = {
  cafe: `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#bfe3c4" d="M0 0h160v100H0z"/><circle cx="126" cy="24" r="13" fill="#ffd564"/><path d="M0 74c26-12 50-10 78-3s58 5 82-6v35H0z" fill="#4f9a66"/><path d="M-14 16C-6-12 24-14 40-6c18-12 44-4 44 14 12 6 8 26-6 28-8 12-26 12-34 4-10 10-30 6-36-4C-10 34-20 34-14 16z" fill="#2f6b43"/><path d="M22 100c2-26 1-44-3-62l12-2c3 20 4 42 3 64z" fill="#8a5a3c"/><circle cx="20" cy="42" r="5" fill="#f0862f"/><circle cx="52" cy="36" r="5" fill="#f0862f"/><path d="M84 70h58v5H84z" fill="#c68557"/><path d="M92 75v18M134 75v18" stroke="#7d4c30" stroke-width="4"/><path d="M98 58h13c0 8-2 12-7 12s-6-4-6-12z" fill="#fff"/><path d="M120 54h10l-1 16h-8z" fill="#f0862f"/></svg>`,
  dash: `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#12233f" d="M0 0h160v100H0z"/><path fill="#1c3459" d="M10 10h66v34H10zM84 10h66v34H84zM10 52h140v38H10z"/><path d="M20 82V66h10v16zM38 82V60h10v22zM56 82V68h10v14zM74 82V57h10v25zM92 82V63h10v19zM110 82V58h10v24zM128 82V54h10v28z" fill="#6fc3ff"/><path d="M128 82V54h10v28z" fill="#ffd166"/><path d="M18 34c10-4 14-12 24-9s14 2 26-7" fill="none" stroke="#7be0c3" stroke-width="3.500" stroke-linecap="round"/><path d="M94 20h22v5H94z" fill="#fff"/><path d="M94 30h42v4H94z" fill="#5c7aa6"/></svg>`,
  game: `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#4a2a6b" d="M0 0h160v100H0z"/><g fill="#6b3f96"><path d="M0 60h20v20H0zM40 60h20v20H40zM80 60h20v20H80zM120 60h20v20h-20zM20 40h20v20H20zM60 40h20v20H60zM100 40h20v20h-20zM140 40h20v20h-20zM0 20h20v20H0zM40 20h20v20H40zM80 20h20v20H80zM120 20h20v20h-20zM20 0h20v20H20zM60 0h20v20H60zM100 0h20v20h-20zM140 0h20v20h-20zM20 80h20v20H20zM60 80h20v20H60zM100 80h20v20h-20zM140 80h20v20h-20z"/></g><path d="M20 40h60v20h40V20h20" fill="none" stroke="#8ff0a4" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/><circle cx="140" cy="18" r="2.600" fill="#23123a"/><circle cx="52" cy="80" r="7" fill="#ff6f61"/><path d="M52 73c0-4 3-6 6-6" stroke="#8ff0a4" stroke-width="3" fill="none"/></svg>`,
  book: `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#f7dce2" d="M0 0h160v100H0z"/><path fill="#fff" d="M28 14h104v72H28z"/><path fill="#c2355b" d="M28 14h104v16H28z"/><g fill="#f0c6cf"><path d="M36 38h16v12H36zM56 38h16v12H56zM76 38h16v12H76zM96 38h16v12H96zM36 54h16v12H36zM76 54h16v12H76zM96 54h16v12H96zM36 70h16v10H36zM56 70h16v10H56z"/></g><path fill="#c2355b" d="M56 54h16v12H56z"/><path d="m60 60 3 3 6-6" stroke="#fff" stroke-width="2.200" fill="none"/></svg>`,
  run: `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#ffb03b" d="M0 0h160v100H0z"/><path d="M-10 92C40 40 70 96 110 52s40-20 64-40" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/><path d="M-10 92C40 40 70 96 110 52s40-20 64-40" fill="none" stroke="#d1471f" stroke-width="2.500" stroke-dasharray="7 7"/><circle cx="110" cy="52" r="9" fill="#d1471f"/><circle cx="110" cy="52" r="3.500" fill="#fff"/></svg>`,
};
