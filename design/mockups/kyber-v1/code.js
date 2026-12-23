// Kyber V1 · หน้า Code · โครงแก้ว ช่องพิมพ์ และแสงชุดเดียวกับแชต
// หน้าเริ่ม: ภาพร่างโฮโลแกรมเปลี่ยนตามตัวอย่างในช่องพิมพ์ · ตอนสร้าง: เว็บก่อตัวจากจุดไฟ แล้วกลายเป็นเว็บจริงจากบนลงล่าง
// มือถือ: เว็บเต็มจอใต้แก้ว สลับ คุย เว็บ โค้ด ที่ปุ่มใกล้นิ้วโป้ง · คอม: คุยซ้าย งานขวา
'use strict';
Object.assign(DICT, {
  newproj: ['โปรเจกต์ใหม่', 'New project'], gh: ['GitHub', 'GitHub'], mysites: ['เว็บของฉัน', 'My sites'], skills: ['Skills', 'Skills'], projects: ['โปรเจกต์', 'Projects'], sharedme: ['แชร์กับฉัน', 'Shared with me'], nproj: ['ไม่พบโปรเจกต์ชื่อ “{0}”', 'No project called “{0}”'], recent: ['ทำต่อจากเดิม', 'Pick up where you left off'], findproj: ['ค้นหาโปรเจกต์', 'Search projects'],
  v_talk: ['คุย', 'Chat'], v_site: ['เว็บ', 'Site'], v_files: ['โค้ด', 'Code'], v_diff: ['สิ่งที่แก้', 'Changes'], views: ['มุมมอง', 'View'], work: ['งานของโปรเจกต์', 'Project work'], work_steps: ['ขั้นตอนที่กำลังทำ', 'What it is doing'],
  runin: ['รันใน', 'Runs in'], b_web: ['เบราว์เซอร์', 'Browser'], b_web2: ['เว็บและเกม เห็นผลทันที ไม่ใช้เครื่องเพิ่ม', 'Sites and games. Results at once, no machine needed.'], b_cloud: ['Kyber Cloud', 'Kyber Cloud'], b_cloud2: ['เครื่องจริงบนคลาวด์ ติดตั้งแพ็กเกจและรันเซิร์ฟเวอร์ได้', 'A real machine. Install packages and run servers.'], b_pc: ['โฟลเดอร์ในเครื่อง', 'Folder on this computer'], b_pc2: ['ใช้ได้ในแอปคอม', 'Needs the desktop app'],
  repo: ['Repo', 'Repo'], norepo: ['ยังไม่ผูก GitHub', 'No GitHub repo'], cloneurl: ['วางลิงก์ repo เพื่อ clone', 'Clone from a link'], empty: ['เริ่มจากไฟล์เปล่า', 'Start with empty files'],
  publish: ['เผยแพร่', 'Publish'], republish: ['อัปเดตเว็บ', 'Update site'], p_title: ['เผยแพร่เป็นเว็บ', 'Publish as a website'], p_addr: ['ที่อยู่เว็บ', 'Address'], p_free: ['ใช้ชื่อนี้ได้', 'This name is free'], p_taken: ['มีคนใช้ชื่อนี้แล้ว', 'This name is taken'], p_short: ['ใช้ a-z 0-9 และขีดกลาง อย่างน้อย 3 ตัว', 'Use a-z, 0-9 and hyphens, at least 3'], p_name: ['ชื่อที่แสดง', 'Display name'], p_note: ['ใครมีลิงก์ก็เปิดได้ เว็บรันแยกจากบัญชีของคุณ', 'Anyone with the link can open it. It runs apart from your account.'], p_going: ['กำลังส่งขึ้น', 'Sending it up'], p_live: ['เว็บออนไลน์แล้ว', 'Your site is live'], p_open: ['เปิดเว็บ', 'Open'], p_forms: ['ข้อความจากฟอร์ม', 'Form messages'], p_formsub: ['ยังไม่มีข้อความ', 'None yet'], p_manage: ['สถิติ เวอร์ชัน และการตั้งค่าเว็บ', 'Stats, versions and settings'], p_ver: ['เวอร์ชัน {0} · เมื่อกี้', 'Version {0} · just now'],
  building: ['กำลังสร้าง', 'Building'], editing: ['กำลังแก้', 'Editing'], built: ['ทำงาน {0} วินาที', 'worked for {0}s'], changed: ['แก้ {0} ไฟล์', '{0} files changed'], changed1: ['แก้ 1 ไฟล์', '1 file changed'], made: ['สร้าง 3 ไฟล์', '3 files made'], ready: ['เว็บพร้อมลองแล้ว', 'Ready to try'], keep: ['เก็บไว้', 'Keep'], kept: ['เก็บไว้แล้ว', 'Kept'], seediff: ['ดูสิ่งที่แก้', 'See changes'], revert: ['ย้อนกลับ', 'Undo'], reverted: ['ย้อนกลับแล้ว เว็บเป็นแบบก่อนแก้', 'Undone. The site is back to how it was.'], redo: ['ทำอีกครั้ง', 'Redo'], halted: ['หยุดแล้ว ส่วนที่ทำไว้ยังอยู่', 'Stopped. What was made is kept.'], resume: ['ทำต่อ', 'Continue'],
  point: ['ชี้จุดที่จะแก้', 'Point at a part'], pointing: ['แตะส่วนที่อยากแก้', 'Tap the part to change'], agent: ['โหมด Agent', 'Agent mode'], agent2: ['งานยาว ทำหลายรอบเอง', 'Long jobs, many rounds'], reload: ['โหลดใหม่', 'Reload'], openew: ['เปิดในแท็บใหม่', 'Open in a new tab'], d_phone: ['ขนาดมือถือ', 'Phone size'], d_tab: ['ขนาดแท็บเล็ต', 'Tablet size'], d_full: ['เต็มพื้นที่', 'Fit'], filelist: ['ไฟล์', 'Files'], newfile: ['เพิ่มไฟล์', 'Add file'], nochange: ['ยังไม่มีสิ่งที่แก้ในรอบนี้', 'No changes in this round'],
  thisproj: ['โปรเจกต์นี้', 'This project'], hist: ['ประวัติ', 'History'], rules: ['กฎ', 'Rules'], audit: ['ตรวจเว็บ', 'Check site'], term: ['เทอร์มินัล', 'Terminal'], exportz: ['ส่งออก', 'Export'], exportzs: ['ไฟล์ .zip หรือ HTML ไฟล์เดียว', 'A .zip or a single HTML file'], cloudjobs: ['งานที่ทำค้างบน Kyber Cloud', 'Jobs on Kyber Cloud'], shareproj: ['แชร์โปรเจกต์', 'Share project'], delproj: ['ลบโปรเจกต์', 'Delete project'], editset: ['ตั้งค่าตัวแก้โค้ด', 'Editor settings'],
  g_branch: ['Branch', 'Branch'], g_auto1: ['Push เองเมื่อ AI ทำเสร็จ', 'Push when the AI finishes'], g_wait: ['{0} ไฟล์รอ commit', '{0} files to commit'], g_msg: ['ข้อความ commit', 'Commit message'], g_push: ['Commit และ push', 'Commit and push'], g_pr: ['เปิด Pull Request', 'Open a pull request'], g_done: ['Push ขึ้น main แล้ว', 'Pushed to main'], h_now: ['ใช้อยู่ตอนนี้', 'In use'], h_back: ['กลับไปใช้', 'Use this'], h_note: ['ย้อนทั้งโปรเจกต์ได้ทุกรอบ ไฟล์ละ 30 เวอร์ชัน', 'Go back to any round. 30 versions kept per file.'], a_speed: ['ความเร็ว', 'Speed'], a_seo: ['SEO', 'SEO'], a_a11y: ['ใช้งานได้ทุกคน', 'Accessibility'], a_note: ['ตรวจจากหน้าตัวอย่างนี้', 'Measured on this preview'],
});
XI.target = '<circle cx="12" cy="12" r="7.500"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/>'; XI.phone = '<rect x="7" y="3" width="10" height="18" rx="3"/><path d="M11 18h2"/>'; XI.tablet = '<rect x="5" y="3.500" width="14" height="17" rx="3"/><path d="M11 17.500h2"/>'; XI.wide = '<rect x="3" y="5" width="18" height="12" rx="3"/><path d="M9 20.500h6"/>'; XI.out = '<path d="M13.500 4.500h6v6M19.500 4.500l-8 8M17 14v3a2.500 2.500 0 0 1-2.500 2.500H7A2.500 2.500 0 0 1 4.500 17V9.500A2.500 2.500 0 0 1 7 7h3"/>'; XI.git = '<circle cx="7" cy="6" r="2.300"/><circle cx="7" cy="18" r="2.300"/><circle cx="17" cy="9" r="2.300"/><path d="M7 8.300v7.400M17 11.300c0 3-4 3-7.500 4.200"/>'; XI.robot = '<rect x="5" y="8" width="14" height="11" rx="4"/><path d="M12 8V4.500M9.500 13v1.500M14.500 13v1.500M2.800 12.500v3M21.200 12.500v3"/>'; XI.rule = '<path d="M5 6.500h14M5 12h9M5 17.500h11"/>'; XI.gauge2 = '<path d="M4.500 17a8.500 8.500 0 1 1 15 0"/><path d="m12 14 3.500-4.500"/>';
TOOL.agent = 'robot';

const PROJ = [ // โปรเจกต์ตัวอย่าง (แต่งขึ้น)
  { id: 'cafe', n: 'ร้านกาแฟบ้านสวน', en: 'Garden café', when: ['เมื่อกี้', 'just now'], tasks: ['เพิ่มของหวานและแถบสั่งซื้อ', 'ทำหน้าแรก'] }, { id: 'dash', n: 'แดชบอร์ดยอดขาย', en: 'Sales dashboard', when: ['เมื่อวาน', 'yesterday'], git: 1, tasks: ['กราฟเทียบเดือนก่อน', 'อ่านไฟล์ CSV'] },
  { id: 'game', n: 'เกมงูบนมือถือ', en: 'Snake for phones', when: ['2 วันก่อน', '2 days ago'], tasks: ['ปัดนิ้วแทนปุ่มลูกศร'] }, { id: 'book', n: 'จองคิวตัดผม', en: 'Haircut booking', when: ['สัปดาห์ก่อน', 'last week'], git: 1, tasks: ['กันจองเวลาซ้อน'] }, { id: 'run', n: 'งานวิ่งหมู่บ้าน', en: 'Village fun run', when: ['สัปดาห์ก่อน', 'last week'], shared: 1, tasks: [] },
];
const IDEA = [['web', 'เว็บร้านกาแฟ มีเมนูกับปุ่มสั่งซื้อ'], ['dash', 'แดชบอร์ดยอดขายจากไฟล์ CSV'], ['game', 'เกมงู เล่นบนมือถือด้วยนิ้วเดียว'], ['book', 'หน้าจองคิวร้านตัดผม']];
const C = { proj: '', view: 'site', dev: 'full', file: 'index.html', st: { sweet: false, bar: false, css: '' }, was: null, round: 0, live: 0, up: 0, step: -1, steps: [], point: false, idea: 0, where: 'b_web', repo: '', sub: '', auto: true, card: null, job: null };
const pname = p => p[L === 'th' ? 'n' : 'en'];

/* ── โค้ดที่โชว์: ตรงกับเว็บที่กำลังแสดง ── */
const li = ([id, n, p, , d]) => `      <li class="item">
        <img class="art" src="art/${id}.svg" alt="">
        <h3>${n}</h3>
        <p>${d}</p>
        <div class="buy"><b>฿${p}</b>
          <button type="button" data-add="${id}" data-p="${p}">เพิ่ม</button></div>
      </li>`;
const SRC = {
  'index.html': st => [`<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <title>ร้านกาแฟบ้านสวน</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="top">
    <strong>บ้านสวน</strong>
    <nav><a href="#menu">เมนู</a> <a href="#visit">แวะมา</a></nav>
    <button type="button" class="cart">ตะกร้า <b>0</b></button>
  </header>

  <section class="hero">
    <img class="pic" src="art/garden.svg" alt="">
    <div class="say">
      <h1>กาแฟใต้ต้นมะม่วง</h1>
      <p>คั่วเอง ชงทีละแก้ว นั่งได้ทั้งบ่าย</p>
      <a class="cta" href="#menu">สั่งกาแฟ</a>
    </div>
  </section>

  <section class="menu" id="menu">
    <h2>เมนูวันนี้</h2>
    <ul>
${MENU.map(li).join('\n')}`, st.sweet && `+${li(SWEET)}`, `    </ul>
  </section>

  <section class="visit" id="visit">
    <div>
      <h2>เปิดทุกวัน 8:00 ถึง 17:00</h2>
      <p>จอดรถใต้ร่มไม้ได้ 12 คัน พาน้องหมามาได้</p>
    </div>
    <a class="cta" href="#visit">ดูแผนที่</a>
  </section>
`, st.bar && `+  <div class="order" hidden>
    <span><b class="n">0</b> รายการ</span>
    <strong class="sum">฿0</strong>
    <button type="button">ยืนยันออเดอร์</button>
  </div>`, `  <script src="app.js"></script>
</body>
</html>`],
  'style.css': st => [SITE.css, st.bar && '+' + SITE.bar, st.css && '+' + st.css],
  'app.js': () => [SITE.js],
};
// คืนรายการบรรทัด [ข้อความ, ใหม่ไหม] · ส่วนที่ขึ้นต้นด้วย + คือส่วนที่เพิ่งเพิ่มในรอบล่าสุด
const linesOf = (f, st = C.st) => { const old = C.was || st, o = SRC[f](old).filter(Boolean).map(x => x.replace(/^\+/, '')).join('\n').split('\n').length, out = []; for (const p of SRC[f](st)) { if (!p) continue; const add = p[0] === '+', fresh = add && !SRC[f](old).includes(p); for (const x of p.replace(/^\+/, '').split('\n')) out.push([x, fresh]); } return Object.assign(out, { old: o }); };
const diffOf = () => Object.keys(SRC).map(f => [f, linesOf(f).filter(l => l[1]).length]).filter(x => x[1]);
const esc2 = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const hl = (s, f) => /html$/.test(f) ? esc2(s).replace(/(&lt;\/?)([\w!-]+)|\s([\w-]+)=("[^"]*")/g, (m, a, tag, at, str) => tag ? `${a}<span class="k">${tag}</span>` : ` ${at}=<span class="s">${str}</span>`) : /css$/.test(f) ? esc2(s).replace(/(--[\w-]+)|(#[\da-f]{3,6}\b|\b\d*\.?\d+(?:px|em|%|cqw)?)/gi, (m, v, n) => v ? `<span class="k">${v}</span>` : `<span class="n">${n}</span>`) : esc2(s).replace(/('[^']*')|\b(const|let|for|of|function|return|new|if)\b|\b(\d+)\b/g, (m, str, k, n) => str ? `<span class="s">${str}</span>` : k ? `<span class="k">${k}</span>` : `<span class="n">${n}</span>`);

/* ── ภาพร่างจุดไฟ: อ่านกรอบจริงของทุกชิ้นในเว็บ แล้วจุดไฟตามนั้น · cut = เส้นที่เว็บจริงเปิดมาถึง (พิกเซล) ── */
function blueprint(cv, site, o) { // o: look() · from: 'below' | 'left' · only: [กรอบ] แก้เฉพาะบางส่วน
  const g = cv.getContext('2d'), P = 6; let W = 0, H = 0, Cn = 0, Rn = 0, N = 0, K, D, O, V, px, img, raf = 0, t0 = performance.now(), last = 0, cut = 0, goal = 0, gone = 0, scan = -1, done = null, lut, lk = null, alive = true;
  const pack = (c, a) => (Math.round(a * 255) << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0;
  function lay() {
    const b = cv.parentElement.getBoundingClientRect(), k = b.width / cv.parentElement.offsetWidth || 1; W = cv.parentElement.offsetWidth; H = Math.max(cv.parentElement.offsetHeight, site.offsetHeight); Cn = Math.ceil(W / P); Rn = Math.ceil(H / P); N = Cn * Rn; if (!N) return;
    cv.width = Cn * 3; cv.height = Rn * 3; cv.style.width = Cn * P + 'px'; cv.style.height = Rn * P + 'px'; img = g.createImageData(cv.width, cv.height); px = new Uint32Array(img.data.buffer); K = new Float32Array(N); D = new Float32Array(N); O = new Float32Array(N); V = new Float32Array(N);
    const put = (x0, y0, x1, y1, f) => { for (let j = Math.max(0, Math.round(y0 / P)); j < Math.min(Rn, Math.max(Math.round(y0 / P) + 1, Math.round(y1 / P))); j++) for (let i = Math.max(0, Math.round(x0 / P)); i < Math.min(Cn, Math.round(x1 / P)); i++) f(j * Cn + i, i, j); }, rel = r => [(r.x - b.x) / k, (r.y - b.y) / k, (r.right - b.x) / k, (r.bottom - b.y) / k], inOnly = r => !o.only || o.only.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    const els = [...site.shadowRoot.querySelectorAll('[data-b]')], order = { card: 0, img: 1, p: 2, h: 3, btn: 4 };
    for (const e of els.sort((x, y) => order[x.dataset.b] - order[y.dataset.b])) {
      const kind = e.dataset.b, r = rel(e.getBoundingClientRect()); if (r[2] - r[0] < 2 || !inOnly(r)) continue;
      if (kind === 'card' || kind === 'img') { const i0 = Math.round(r[0] / P), i1 = Math.round(r[2] / P) - 1, j0 = Math.round(r[1] / P), j1 = Math.round(r[3] / P) - 1, big = (r[2] - r[0]) * (r[3] - r[1]) > 6e4; put(...r, (n, i, j) => { const edge = i === i0 || i === i1 || j === j0 || j === j1, corner = (i === i0 || i === i1) && (j === j0 || j === j1); if (corner) { K[n] = 0; D[n] = 0; return; } if (edge) { K[n] = kind === 'img' ? .5 : .3; D[n] = 1; } else if (kind === 'img') { const u = (i - i0) / (i1 - i0), v = (j - j0) / (j1 - j0), w = .5 + .5 * Math.sin(u * (big ? 9 : 5) + v * (big ? 6 : 3) + Math.sin(v * 7 + u * 3) * .9); K[n] = .16 + .42 * w * (.5 + .5 * v); D[n] = .2 + .62 * w * (.4 + .6 * v); } }); } else if (kind === 'btn') put(...r, (n, i, j) => { K[n] = .84; D[n] = 1; }); else {
        const rg = document.createRange(); rg.selectNodeContents(e); for (const q of rg.getClientRects()) { const l = rel(q), h = l[3] - l[1], y = (l[1] + l[3]) / 2, m = kind === 'h' ? Math.max(P, h * .27) : P * .5; let gap = 0; put(l[0], y - m, l[2], y + m, (n, i, j) => { const s = i - Math.round(l[0] / P), wd = kind === 'h' ? 11 : 7; if ((s + (hash(s / wd | 0, 3) * 3 | 0)) % wd === wd - 1) { D[n] = 0; return; } K[n] = kind === 'h' ? .74 : .38; D[n] = 1; }); }
      }
    }
    for (let n = 0; n < N; n++) { const x = (n % Cn + .5) * P, y = ((n / Cn | 0) + .5) * P, vh = cv.parentElement.parentElement.clientHeight || 700, d = o.from === 'left' ? Math.hypot(x + 60, vh + 30 - y) / Math.hypot(W, vh) : o.only ? hash(n % 97, n / 97 | 0) * .4 : Math.abs(vh - y) / vh; O[n] = d * .95 + hash(n % Cn, n / Cn | 0) * .16; }
  }
  const at = n => (BLUE[((n / Cn | 0) & 31) << 5 | n % Cn & 31] + .5) / 256;
  function draw(now, dt) {
    const L0 = o.look(); if (L0 !== lk) { lk = L0; lut = Array.from({ length: 256 }, (_, i) => ramp(L0.stops, i / 255)); } const el = calm.matches ? 9 : (now - t0) / 1000, ex = Math.round(cut / P), w3 = cv.width; px.fill(0); let any = false;
    for (let n = 0; n < N; n++) {
      const i = n % Cn, j = n / Cn | 0, age = el - O[n] * 1.5; let on = 0, tone = 0; const below = j - ex;
      if (age > 0 && below >= 0 && !gone) {
        const lit = D[n] > at(n), crest = Math.exp(-age * 5.5), wave = calm.matches ? 0 : .5 + .5 * Math.sin(i * .11 - j * .07 + el * 2.1); if (lit) { on = Math.min(1, age * 5) * (.82 + .18 * wave); tone = K[n] * (.9 + .16 * wave) + crest * .5; } else { on = crest * .8 * (hash(i, j) > .55 ? 1 : 0); tone = .3 + crest * .3; }
        if (cut > 0 && below < 7) { const z = 1 - below / 7, r = hash(i + (el * 9 | 0), j); if (r < z * .95) { on = Math.max(on, .5 + .5 * z); tone = Math.max(tone, .45 + .5 * z); } }
      } else if (below < 0 && below > -9 && goal > cut && !gone) { const z = 1 + below / 9, r = hash(i, j + (el * 11 | 0)); if (r < z * .34) { on = z * .9; tone = .35 + .4 * z; } }
      if (scan >= 0) { const s = j * P - scan; if (s < 0 && s > -72) { const z = 1 + s / 72; if (at(n) < z * z * .75) { on = Math.max(on, z * .8); tone = .3 + .45 * z; } } }
      if (o.only && !gone && age > 0 && K[n]) any = true; let a = V[n]; a += (on - a) * Math.min(1, dt * (on > a ? 16 : 7)); if (a < .02) a = 0; else any = true; V[n] = a; if (!a) continue;
      const c = pack(lut[clamp(L0.t0 + (L0.t1 - L0.t0) * tone) * 255 | 0], Math.min(1, a)), q = j * 3 * w3 + i * 3; px[q] = px[q + 1] = px[q + w3] = px[q + w3 + 1] = c;
    }
    g.putImageData(img, 0, 0); return any;
  }
  function tick(ms) { raf = 0; if (!alive || !cv.isConnected) return; if (!N) { if (ms - last > 200) { last = ms; lay(); } raf = requestAnimationFrame(tick); return; } /* ยังไม่ถูกแสดง: รอจนมีขนาดจริง */ const dt = Math.min(.08, (ms - last) / 1000 || .016); if (ms - last < 30) { raf = requestAnimationFrame(tick); return; } last = ms; if (cut !== goal) { const v = Math.max(140, (goal - cut) * 2.6); cut = calm.matches || goal - cut < 2 ? goal : Math.min(goal, cut + v * dt); o.onCut?.(cut); if (cut === goal && done) { const f = done; done = null; f(); } } if (scan >= 0) { scan += Math.max(900, H * .8) * dt; if (scan > H + 90 || calm.matches) { scan = -1; const f = done; done = null; f?.(); } } const any = draw(performance.now(), dt); if (gone && !any) { alive = false; o.onGone?.(); return; } raf = requestAnimationFrame(tick); }
  lay(); raf = requestAnimationFrame(tick);
  return { get H() { return H; }, get cut() { return cut; }, relay() { const c = cut; lay(); cut = c; }, open(y) { goal = Math.max(cut, y); return new Promise(r => { if (goal === cut) r(); else done = r; }); }, scan() { scan = 0; return new Promise(r => { done = r; }); }, end() { gone = 1; }, kill() { alive = false; cancelAnimationFrame(raf); }, pause(v) { if (v) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; raf = requestAnimationFrame(tick); } } };
}

/* ── พื้นที่งาน ── */
const workEl = $('#work'), viewEl = $('#view'), shipEl = $('#ship'), liveEl = $('#live'); let B = null;
const siteEl = () => $('.site', workEl), screenEl = () => $('.screen', workEl);
function drawWork() {
  workEl.setAttribute('aria-label', t('work')); if (!$('.screen', workEl)) workEl.innerHTML = `<header class="wh"></header><div class="screen"><div class="frame"><div class="site"></div><canvas class="blue" aria-hidden="true"></canvas></div></div><div class="srcv" hidden></div>`;
  $('.wh', workEl).innerHTML = `<div class="devs" role="group">${[['phone', 'phone', 'd_phone'], ['tab', 'tablet', 'd_tab'], ['full', 'wide', 'd_full']].map(([k, i, l]) => `<button type="button" class="rb" data-do="dev" data-v="${k}" aria-pressed="${C.dev === k}" data-al="${l}">${ic(i)}</button>`).join('')}</div><button type="button" class="rb" data-do="point" aria-pressed="${C.point}" data-al="point">${ic('target')}</button><button type="button" class="rb" data-do="reload" data-al="reload">${ic('refresh')}</button><button type="button" class="rb" data-do="todo" data-n="${t('openew')}" data-al="openew">${ic('out')}</button>`; text($('.wh', workEl));
  workEl.dataset.view = C.view; workEl.dataset.dev = C.dev; const f = $('.srcv', workEl), on = C.view === 'files' || C.view === 'diff'; f.hidden = !on; screenEl().hidden = on; if (on) drawFiles();
}
function drawFiles() {
  const f = $('.srcv', workEl), d = Object.fromEntries(diffOf()), names = Object.keys(SRC);
  if (C.view === 'diff') { const l = names.filter(n => d[n]); f.innerHTML = `<div class="code diff" tabindex="0">${l.map(n => { const a = linesOf(n); let out = '', prev = -9; a.forEach(([s, on], i) => { if (!on && !(a[i + 1]?.[1] || a[i + 2]?.[1] || a[i - 1]?.[1] || a[i - 2]?.[1])) return; if (i !== prev + 1 && prev > 0) out += '<i class="cutl"></i>'; prev = i; out += `<li${on ? ' class="add"' : ''} data-n="${i + 1}"><code>${hl(s, n) || ' '}</code></li>`; }); return `<section><h3>${ic('filetext', 17)}${n}<span class="add num">+${d[n]}</span></h3><ol>${out}</ol></section>`; }).join('') || `<p class="empty">${t('nochange')}</p>`}</div>`; return; }
  f.innerHTML = `<div class="tree" role="tablist" aria-label="${t('filelist')}">${names.map(n => `<button type="button" class="tap" role="tab" data-do="file" data-v="${n}" aria-selected="${n === C.file}">${ic('filetext', 17)}<span>${n}</span>${d[n] ? `<small class="num">+${d[n]}</small>` : ''}</button>`).join('')}<button type="button" class="tap" data-do="todo" data-n="art">${ic('folder', 17)}<span>art</span><small class="num">${C.st.sweet ? 5 : 4}</small></button><button type="button" class="tap plus" data-do="todo" data-n="${t('newfile')}">${ic('plus', 17)}<span>${t('newfile')}</span></button></div><div class="code" tabindex="0" aria-label="${C.file}"><ol>${linesOf(C.file).map(([s, on], i) => `<li${on ? ' class="add"' : ''} data-n="${i + 1}"><code>${hl(s, C.file) || ' '}</code></li>`).join('')}</ol></div>`;
}
function putFrame() { const s = siteEl(); if (!s) return; const top = screenEl().scrollTop; putSite(s, C.st); if (C.st.css) s.shadowRoot.querySelector('style').append(C.st.css); screenEl().scrollTop = top; }
function drawTabs() {
  const l = wide() ? [['site', 'monitor'], ['files', 'code'], ['diff', 'compare']] : [['talk', 'msg'], ['site', 'monitor'], ['files', 'code']], cur = !wide() && C.view === 'diff' ? 'files' : wide() && C.view === 'talk' ? 'site' : C.view, i = l.findIndex(x => x[0] === cur), h = $('.tabs', viewEl), old = +h.style.getPropertyValue('--a') || 0;
  h.style.setProperty('--n', l.length); h.setAttribute('aria-label', t('views')); if (h.children.length !== l.length + 1 || h.dataset.k !== L + wide()) { h.dataset.k = L + wide(); h.innerHTML = `<i class="lens"></i>${l.map(([k, ico]) => `<button type="button" role="tab" data-do="view" data-v="${k}" aria-label="${t('v_' + k)}" title="${t('v_' + k)}">${wide() ? '' : ic(ico, 21)}<span>${t('v_' + k)}</span></button>`).join('')}`; } $$('button', h).forEach(b => b.setAttribute('aria-selected', b.dataset.v === cur));
  const e = $('.lens', h); e.dataset.way = Math.sign(i - old); h.style.setProperty('--a', i);
}
function setView(v, quiet) { // มือถือ: คุย เว็บ โค้ด ใช้ที่เดียวกัน · คอม: คุยอยู่ซ้ายเสมอ
  const was = C.view; if (wide() && v === 'talk') v = 'site'; C.view = v; root.dataset.view = v; if (C.point && v !== 'site') pointOff(); drawWork(); drawTabs(); const talk = !wide() && v === 'talk'; workEl.hidden = talk; scr.inert = !wide() && !talk; if (S.open === 'live' || S.open === 'ship') closePanel(false); drawLive(); slim(false); downBtn();
  if (!quiet && !calm.matches && was !== v) { const o = ['talk', 'site', 'files', 'diff'], w = o.indexOf(v) > o.indexOf(was) ? 1 : -1; (talk ? thread : v === 'site' ? $('.screen', workEl) : $('.srcv', workEl))?.animate([{ opacity: 0, translate: `${w * 26}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 340, easing: SPRING }); }
}
/* แคปซูลงาน (มือถือ): ขั้นที่กำลังทำ แตะเพื่อดูทั้งหมด · เสร็จแล้วกลายเป็นการ์ดสิ่งที่แก้ */
const todoHTML = () => `<ol class="todo">${C.steps.map((s, i) => `<li data-s="${i < C.step ? 'done' : i === C.step ? 'now' : 'wait'}"><i>${i < C.step ? ic('check', 16) : `<span class="tri">${'<b></b>'.repeat(9)}</span>`}</i><span>${s.n[L === 'th' ? 0 : 1]}</span>${s.f && i < C.step ? `<small class="num">${s.f} <em>+${s.add()}</em></small>` : ''}</li>`).join('')}</ol>`;
let liveM = 'work';
function drawLive() {
  const busy = !!C.job, card = (C.card || C.ready) && !busy && !wide() && C.view !== 'talk', f = $('.face', liveEl), s = C.steps[Math.min(C.step, C.steps.length - 1)]; liveEl.hidden = !(busy && !wide() && C.view !== 'talk') && !card; shipEl.hidden = !liveEl.hidden || !!C.job && wide() && C.round < 1;
  if (busy) { if (!$('canvas', f)) { f.innerHTML = `<canvas class="pal"></canvas><span class="tx"></span><b class="num"></b>`; mascot($('canvas', f), () => ({ id: 'crystal', m: liveM, p: power() })); } const x = $('.tx', f), n = s ? s.n[L === 'th' ? 0 : 1] : t('thinking'); if (x.textContent !== n) { x.textContent = n; x.classList.remove('in-a'); x.offsetWidth; x.classList.add('in-a'); } $('b', f).textContent = s ? `${Math.max(1, C.step + 1)}/${C.steps.length}` : ''; } else if (card) f.innerHTML = `<span class="cardf">${ic('check', 19)}</span><span class="tx">${C.ready ? t('ready') : changedText()}</span>`;
  f.setAttribute('aria-expanded', S.open === 'live'); if (S.open === 'live' && busy) { const p = $('.panel', liveEl); p.innerHTML = livePanelHTML(); }
  const ff = $('.face', shipEl), up = C.up && C.up < C.round; ff.innerHTML = `${ic(C.up && !up ? 'check' : 'globe', 19)}<span>${t(!C.up ? 'publish' : up ? 'republish' : 'p_live2')}</span>`; ff.setAttribute('aria-expanded', S.open === 'ship'); shipEl.dataset.s = C.up && !up ? 'live' : '';
}
DICT.p_live2 = ['ออนไลน์', 'Live'];
const changedText = () => { const d = diffOf(); return t(d.length === 1 ? 'changed1' : 'changed', d.length); };
const sumAdd = () => diffOf().reduce((s, x) => s + x[1], 0);
const livePanelHTML = () => C.job ? `<div class="phead"><span>${t(C.round ? 'editing' : 'building')}</span><button type="button" class="rb" data-do="close" data-al="close">${ic('x')}</button></div>${todoHTML()}<div class="duo"><button type="button" class="btn" data-do="cstop">${ic('halt', 18)}${t('stop')}</button><button type="button" class="btn" data-do="view" data-v="talk">${ic('msg', 18)}${t('v_talk')}</button></div>` : `<div class="phead"><span>${C.card ? C.card.n : ''}</span><button type="button" class="rb" data-do="close" data-al="close">${ic('x')}</button></div>${editsHTML()}`;
const editsHTML = () => `<div class="edits">${diffOf().map(([f, n]) => `<button type="button" class="tap" data-do="seefile" data-v="${f}">${ic('filetext', 18)}<span>${f}</span><small class="num">+${n}</small></button>`).join('')}<div class="duo"><button type="button" class="btn ink" data-do="ckeep">${t('keep')}</button><button type="button" class="btn" data-do="view" data-v="diff">${t('seediff')}</button><button type="button" class="btn sq" data-do="cundo" aria-label="${t('revert')}" title="${t('revert')}">${ic('undo', 19)}</button></div></div>`;
const madeHTML = () => `<section class="ecard"><header><b>${t('made')}</b><small class="num">+${Object.keys(SRC).reduce((s, f) => s + nLines(f), 0)}</small></header><div class="edits">${Object.keys(SRC).map(f => `<button type="button" class="tap" data-do="seefile" data-v="${f}">${ic('filetext', 18)}<span>${f}</span><small class="num">+${nLines(f)}</small></button>`).join('')}</div></section>`;
function drawCard() { // การ์ดสิ่งที่แก้ในบทสนทนา
  const e = C.card?.el; if (!e) return; const h = $('.ecard', e) || e.querySelector('.md').insertAdjacentElement('afterend', Object.assign(document.createElement('section'), { className: 'ecard' })), s = C.card.state; const d = diffOf();
  h.innerHTML = s === 'undone' ? `<header><b>${t('reverted')}</b><button type="button" class="btn" data-do="cundo">${t('redo')}</button></header>` : `<header><b>${s === 'kept' ? t('kept') + ' · ' : ''}${changedText()}</b><small class="num">+${sumAdd()}</small></header>${s === 'kept' ? '' : editsHTML()}`; h.dataset.s = s || '';
}

/* ── งานของ AI: คิด → ทำทีละขั้น → ตรวจ → สรุป ── */
const yOf = (sel, pad = 0) => { const e = siteEl().shadowRoot.querySelector(sel); return e ? e.getBoundingClientRect().bottom - $('.frame', workEl).getBoundingClientRect().top + pad : B.H; };
const nLines = f => linesOf(f).length;
const PLAN = {
  first: { say: 'เว็บพร้อมลองแล้ว', n: ['สร้างเว็บร้านกาแฟ', 'Built the café site'], steps: [{ n: ['วางโครงหน้าเว็บ', 'Lay out the page'], f: 'index.html', add: () => nLines('index.html'), wait: 1900 }, { n: ['วาดสวน จัดสี', 'Draw and colour'], f: 'style.css', add: () => nLines('style.css'), cut: () => yOf('.hero', 14) }, { n: ['เมนูและราคา', 'Menu and prices'], f: 'app.js', add: () => nLines('app.js'), cut: () => B.H }, { n: ['ตรวจผลทั้งหน้า', 'Check the page'], scan: 1 }], md: () => `<p><strong>เว็บพร้อมลองแล้ว</strong> กดเพิ่มเมนูได้จริง ตัวเลขในตะกร้าขยับตาม หน้าเดียวกันนี้จัดวางใหม่เองทั้งบนมือถือและคอม</p><ul><li>ภาพสวนและแก้วทั้งหมดวาดเป็น SVG ไม่ต้องหารูปเพิ่ม</li><li>ราคาเป็นตัวอย่าง แก้ได้ใน <code>index.html</code></li></ul>` },
  second: { n: ['เพิ่มของหวานและแถบสั่งซื้อ', 'Added dessert and an order bar'], set: { sweet: true, bar: true }, at: ['.item:last-child'], steps: [{ n: ['อ่านโค้ดเมนูเดิม', 'Read the current menu'], wait: 1300 }, { n: ['เพิ่มเค้กมะม่วง', 'Add mango cake'], f: 'index.html', add: () => linesOf('index.html').filter(l => l[1]).length, wait: 1700, apply: 1 }, { n: ['แถบสั่งซื้อ', 'Order bar'], f: 'style.css', add: () => linesOf('style.css').filter(l => l[1]).length, wait: 1100, tryit: 1 }, { n: ['ตรวจผลทั้งหน้า', 'Check the page'], scan: 1 }], md: () => '<p><strong>เพิ่มเค้กมะม่วงและแถบสั่งซื้อแล้ว</strong> แถบจะขึ้นล่างจอเมื่อหยิบชิ้นแรก รวมราคาให้เอง</p>' },
  mango: { n: ['เปลี่ยนสีหลักเป็นสีมะม่วง', 'Mango as the main colour'], set: { css: `.hero ~ .menu .buy button { background: var(--mango);\n  color: var(--deep); }\n.visit { background: #f7b733; color: var(--deep); }\n.visit .cta { background: var(--deep); color: #fff; }` }, at: ['.menu ul', '.visit'], steps: [{ n: ['หาสีที่ใช้อยู่', 'Find the colours'], wait: 1200 }, { n: ['เปลี่ยนสีปุ่ม', 'Recolour buttons'], f: 'style.css', add: () => linesOf('style.css').filter(l => l[1]).length, wait: 1700, apply: 1 }, { n: ['ตรวจความต่างสี', 'Check contrast'], scan: 1 }], md: () => '<p><strong>ปุ่มและแถบล่างเป็นสีมะม่วงแล้ว</strong> ตัวหนังสือบนสีเหลืองเปลี่ยนเป็นเขียวเข้มให้อ่านง่าย</p>' },
};
const CNEXT = ['เพิ่มเค้กมะม่วง แล้วทำแถบสั่งซื้อล่างจอ', 'เปลี่ยนสีหลักเป็นสีมะม่วง'];
function cTurn(e, key, o = {}) {
  const a = $('.ans', e), p = PLAN[key], m = model(), job = S.job = C.job = { turn: e, key, stop: false, t0: performance.now(), sec: 0 }; let still = false; e.dataset.ckey = key; C.card = null; C.steps = p.steps; C.step = -1; liveM = 'think'; $('.face', liveEl).innerHTML = ''; R.work(true); drawGo(); drawLive();
  a.setAttribute('aria-busy', true); a.innerHTML = `<div class="run" role="status"><canvas class="pal" aria-hidden="true"></canvas><div class="tx"><b><span>${t(key === 'first' ? 'building' : 'editing')}</span> <span class="num sec"></span></b><canvas class="strip" aria-hidden="true"></canvas></div></div><div class="todoh"></div>`;
  const pal = $('.pal', a), st = strip($('.strip', a), { look: () => LOOK[mode()], power: () => Math.max(.35, power()) }); st.run(true); mascot(pal, () => ({ id: 'crystal', m: liveM, p: power() })); if (o.from && !calm.matches) { const pal = wide() ? $('.pal', a) : $('canvas', liveEl), b = pal.getBoundingClientRect(), f = o.from, k = f.width / b.width; pal.animate([{ transform: `translate(${f.x - b.x}px,${f.y - b.y}px) scale(${k})`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 820, easing: SPRING, fill: 'backwards' }); pal.style.transformOrigin = '0 0'; }
  const show = () => { const h = $('.todoh', a); if (h) h.innerHTML = todoHTML(); drawLive(); }, tick = setInterval(() => { if (S.job !== job) return clearInterval(tick); if (still) return; job.sec = Math.max(1, Math.round((performance.now() - job.t0) / 1000)); const x = $('.sec', a); if (x) x.textContent = t('secs', job.sec); }, 500), ok = () => S.job === job && !job.stop, wait = ms => nap(calm.matches ? Math.min(ms, 260) : ms);
  job.end = how => { if (S.job !== job) return; S.job = C.job = null; clearInterval(tick); st.run(false); R.work(false); a.removeAttribute('aria-busy'); drawGo(); if (how === 'stop') { B?.pause(true); still = true; const n = document.createElement('div'); n.className = 'note'; n.style.flexWrap = 'wrap'; n.innerHTML = `<span data-t="halted"></span><button type="button" class="btn" style="flex:none;min-height:40px" data-do="goon"><span data-t="resume"></span></button>`; text(n); a.append(n); e._more = () => { n.remove(); S.job = C.job = job; job.stop = false; B?.pause(false); still = false; R.work(true); st.run(true); drawGo(); drawLive(); job.go(job.i); }; } drawLive(); };
  job.go = async from => {
    if (from < 0) { if (o.hold === 'think') return; await wait(key === 'first' ? 1300 : 900); if (!ok()) return; from = 0; }
    for (let i = from; i < p.steps.length; i++) {
      const s = p.steps[i]; job.i = i; C.step = i; liveM = 'work'; show(); if (o.hold === i) { B?.open(s.cut ? s.cut() * (o.part || 1) : 0); return; }
      if (key === 'first') { if (s.cut) { const y = s.cut(); await Promise.all([B.open(y), wait(2200)]); } else if (s.scan) { screenEl().scrollTo({ top: 0, behavior: calm.matches ? 'instant' : 'smooth' }); await wait(420); if (!ok()) return; await B.scan(); await wait(300); } else await wait(s.wait); } else if (s.scan) { B?.kill(); B = blueprint($('.blue', workEl), siteEl(), { look: () => FIELD[mode()], only: [[0, 0, 0, 0]] }); await B.scan(); B.end(); } else { if (s.apply) applySet(p); if (s.tryit) tryBar(); await wait(s.wait); }
      if (!ok()) return;
    }
    C.step = p.steps.length; C.round++; liveM = 'done'; const sec = job.sec || 1; job.end('done'); if (key === 'first') B?.end(); C.card = key === 'first' ? null : { el: a, n: p.n[L === 'th' ? 0 : 1], state: '' }; const cost = Math.max(1, Math.round(m.cost * .8)); S.used = Math.min(97, S.used + cost / 10); drawRing();
    a.innerHTML = `<button type="button" class="think tap" data-do="thought" aria-expanded="false">${vi(m.v, 17)}<b>${mname(m)}</b><span class="num">${t('built', sec)}</span><span class="car">${ic('right', 16)}</span></button><div class="thought steps" hidden>${todoHTML()}</div><div class="md">${p.md()}</div>${key === 'first' ? madeHTML() : ''}${actsHTML(cost)}${nextC()}`; text(a); drawCard(); drawSide(); drawLive(); drawTabs(); if (!wide() && C.view !== 'talk') { if (C.card) openPanel('live'); else { C.ready = true; drawLive(); setTimeout(() => { C.ready = false; drawLive(); }, calm.matches ? 1600 : 3400); } } R.flash(); if (S.queue.length) { const q = S.queue.shift(); drawQueue(); setTimeout(() => send(q, true), 600); }
  };
  show(); job.i = -1; job.go(-1); return job;
}
const nextC = () => { const l = CNEXT.filter((x, i) => i ? !C.st.css : !C.st.bar); return l.length ? `<div class="next"><div class="lbl" style="padding-inline:4px">${t('next')}</div>${l.map(x => `<button type="button" data-do="next">${ic('right', 17)}${x}</button>`).join('')}</div>` : ''; };
function applySet(p) { // ลงมือแก้จริงบนเว็บตัวอย่าง: ส่วนที่เปลี่ยนก่อตัวจากจุดไฟก่อน
  C.was = { ...C.st }; Object.assign(C.st, p.set); putFrame(); if (C.view === 'files' || C.view === 'diff') drawFiles(); const fr = $('.frame', workEl).getBoundingClientRect(), el = p.at.map(q => siteEl().shadowRoot.querySelector(q)).filter(Boolean), only = el.map(e => { const r = e.getBoundingClientRect(); return [r.x - fr.x, r.y - fr.y, r.right - fr.x, r.bottom - fr.y]; }); B?.kill(); screenEl().scrollTo({ top: Math.max(0, only[0][1] - 130), behavior: calm.matches ? 'instant' : 'smooth' });
  el.forEach(e => { e.style.transition = 'none'; e.style.opacity = 0; }); B = blueprint($('.blue', workEl), siteEl(), { look: () => FIELD[mode()], only }); const mine = B; setTimeout(() => { el.forEach(e => { e.style.transition = 'opacity .5s'; e.style.opacity = 1; }); mine.end(); }, calm.matches ? 0 : 1050);
}
function tryBar() { const r = siteEl().shadowRoot, b = r.querySelector('.item:last-child button'); if (!b) return; b.click(); const o = r.querySelector('.order'); if (o && !calm.matches) o.animate([{ translate: '0 90px' }, { translate: '0 0' }], { duration: 620, easing: SPRING }); }
const firstCut = v => siteEl().style.setProperty('--cut', v + 'px');

const headC = () => `<header class="title"><h1>${pname(PROJ[0])}</h1></header>`;
function openProject(o = {}) { // เข้าโปรเจกต์: คอมกางพื้นที่งานขวา มือถือเปิดเว็บเต็มจอ
  C.proj = 'cafe'; S.chat = ''; if (!wide() || S.scene === 'new') toTalk(); root.classList.add('studio'); if (wide() && innerWidth < 1200 && !root.classList.contains('folded')) { root.classList.add('folded'); C.folded = 1; } const fresh = workEl.hidden; workEl.hidden = false; if (fresh && wide() && !calm.matches) workEl.animate([{ opacity: 0, transform: 'translateX(70px)' }, { opacity: 1, transform: 'none' }], { duration: 620, easing: SPRING }); drawWork(); setView(wide() && C.view === 'talk' ? 'site' : o.view || C.view, true); drawTabs(); drawLive(); drawRing(); under();
}
function cReset() { B?.kill(); B = null; clearTimeout(ideaT); if (C.job) C.job.stop = true; Object.assign(C, { proj: '', view: 'site', dev: 'full', file: 'index.html', st: { sweet: false, bar: false, css: '' }, was: null, round: 0, up: 0, step: -1, steps: [], point: false, sub: '', card: null, job: null, pin: null, ready: false }); workEl.hidden = true; workEl.innerHTML = ''; scr.inert = false; root.classList.remove('studio', 'pointing'); delete root.dataset.view; if (C.folded) { C.folded = 0; root.classList.remove('folded'); } $('.face', liveEl).innerHTML = ''; }

/* ── หน้าเริ่ม ── */
let CH = null, ideaT = 0;
const cards = () => PROJ.filter(p => !p.shared).map(p => `<button type="button" class="pcard tap" data-do="proj" data-id="${p.id}"><span class="pic">${THUMB[p.id]}</span><b>${pname(p)}</b><small>${p.git ? ic('git', 14) : ''}${p.when[L === 'th' ? 0 : 1]}</small></button>`).join('');
function nextIdea(step = 1) { clearTimeout(ideaT); if (S.page !== 'code' || S.scene !== 'new') return; if (!say.value && !document.hidden) { C.idea = (C.idea + step + IDEA.length) % IDEA.length; CH?.show(IDEA[C.idea][0], step); say.classList.add('swap'); setTimeout(() => { hint(); say.classList.remove('swap'); }, 190); } ideaT = setTimeout(nextIdea, 4600); }
PAGE.code = {
  newKey: 'newproj', newIcon: 'plus',
  hint: () => S.scene === 'new' ? IDEA[C.idea][1] : C.point || C.pin ? 'แก้ตรงนี้เป็นอะไรดี' : root.classList.contains('slim') ? 'แก้อะไรต่อ' : 'บอกสิ่งที่อยากแก้',
  quiet: () => { const a = $('#hello h1 span')?.getBoundingClientRect(), b = $('#hello .where')?.getBoundingClientRect(), c = $('#show').getBoundingClientRect(); if (!a || !a.width) return []; const x = Math.min(a.x, b.x + 10), r = Math.max(a.right, b.right - 10); return [box({ x, y: a.y, width: r - x, height: b.bottom - a.y - 6 }, 30, { pad: 4, soft: 90 }), box({ x: c.x + c.width / 2 - 78, y: c.y + 12, width: 156, height: c.height - 20 }, 40, { pad: 4, soft: 70 })]; },
  hello() {
    const h = $('#show'); if (h.dataset.p !== 'code') { h.dataset.p = 'code'; h.innerHTML = '<canvas aria-hidden="true"></canvas>'; CH = hologram($('canvas', h), { look: () => LOOK[mode()], mode, power: () => .35 + .65 * power(), y: 162, size: 150 }); CH.show(IDEA[C.idea][0]); }
    $('#hello h1').innerHTML = `<span>${L === 'th' ? 'วันนี้สร้างอะไรดี?' : 'What will you build?'}</span>`; $('.where').innerHTML = pickline('cwhere', { b_web: 'globe', b_cloud: 'cloud', b_pc: 'laptop' }[C.where], t('runin'), t(C.where), t('runin')) + pickline('crepo', 'git', '', C.repo || t('norepo'), t('repo'));
    $('#extra').innerHTML = `<div class="recent" role="group" aria-label="${t('recent')}">${cards()}</div>`; clearTimeout(ideaT); ideaT = setTimeout(nextIdea, 4600); hint();
  },
  top: () => `<div class="nav wide" style="flex-direction:column"><button type="button" class="it tap" data-do="new">${ic('plus')}<span class="tx">${t('newproj')}</span></button></div><div class="trio">${[['gh', 'git'], ['mysites', 'globe'], ['skills', 'sparkles']].map(([k, i]) => `<button type="button" class="tap" data-do="${k === 'mysites' ? 'doc' : 'todo'}" data-v="${k}" data-n="${t(k)}">${ic(i, 19)}${t(k)}</button>`).join('')}</div>`,
  list(el) {
    const q = (S.q || '').trim().toLowerCase(), hit = p => !q || (p.n + p.en).toLowerCase().includes(q), row = p => { const o = C.proj === p.id || S.cards.has(p.id); return `<div class="fold proj${C.proj === p.id ? ' on' : ''}"${o ? ' data-open' : ''}><button type="button" class="it tap" data-do="proj" data-id="${p.id}"${C.proj === p.id ? ' aria-current="true"' : ''}><span class="pthumb">${THUMB[p.id]}</span><span class="tx">${pname(p)}<span class="sub">${C.proj === p.id && C.job ? t('building') : p.when[L === 'th' ? 0 : 1]}</span></span>${C.proj === p.id && C.job ? '<canvas class="strip" data-strip></canvas>' : p.git ? ic('git', 17) : ''}</button>${o && p.tasks.length && !q ? `<div class="kids">${p.tasks.slice(p.id === 'cafe' && C.round < 2 ? 1 : 0).map((x, i) => `<button type="button" class="it tap task${i || C.proj !== p.id ? '' : ' cur'}" data-do="${C.proj === p.id ? 'todo' : 'proj'}" data-id="${p.id}" data-n="${x}"><span class="tx">${x}</span></button>`).join('')}</div>` : ''}</div>`; };
    const a = PROJ.filter(p => !p.shared && hit(p)), b = PROJ.filter(p => p.shared && hit(p)); el.innerHTML = (a.length ? `<div class="lbl">${t('projects')}</div>${a.map(row).join('')}` : '') + (b.length ? `<div class="lbl">${t('sharedme')}</div>${b.map(row).join('')}` : '') || `<p class="empty">${t('nproj', esc(S.q))}</p>`; $$('[data-strip]', el).forEach(c => strip(c, { look: () => LOOK[mode()], power: () => .8 }).run(true));
  },
  plus: (page, row, sep) => (touch.matches ? [['photos', 'image'], ['files', 'doc']].map(([k, i]) => row('attach', i, t(k), k)).join('') : row('attach', 'clip', t('addfiles'), 'files')) + sep + (C.proj ? row('point', 'target', t('point')) : '') + row('tool', 'robot', t('agent'), 'agent', S.mode === 'agent') + row('todo', 'sparkles', t('skills'), '', null, ic('right', 17)).replace('data-v=""', `data-n="${t('skills')}"`) + row('sub', 'plug', t('connectors'), 'conn', null, ic('right', 17)),
  ring() {
    const p = $('#ring > .panel'), x = `<button type="button" class="rb" data-do="close" data-al="close">${ic('x')}</button>`, back = k => `<div class="phead sub"><button type="button" class="rb" data-do="rsub" data-v="" data-al="backm">${ic('left', 22)}</button><span>${t(k)}</span>${x}</div>`;
    if (C.sub === 'gh') { const n = diffOf().length || 3; p.innerHTML = `${back('gh')}<div class="scroll gh"><button type="button" class="it tap" data-do="todo" data-n="${t('g_branch')}">${ic('git')}<span class="tx">baan-suan<span class="sub">${t('g_branch')} main</span></span>${ic('down', 17)}</button><button type="button" class="it tap" role="switch" aria-checked="${C.auto}" data-do="gauto">${ic('refresh')}<span class="tx">${t('g_auto1')}</span><span class="sw"></span></button><div class="lbl">${t('g_wait', n)}</div><label class="box2"><span class="sr">${t('g_msg')}</span><input id="gmsg" value="${esc(C.card?.n || PLAN.first.n[L === 'th' ? 0 : 1])}"></label><div class="duo"><button type="button" class="btn ink" data-do="gpush">${t('g_push')}</button></div><div class="duo" style="padding-top:0"><button type="button" class="btn" data-do="todo" data-n="${t('g_pr')}">${t('g_pr')}</button></div></div>`; return; }
    if (C.sub === 'hist') { const v = [['เปลี่ยนสีหลักเป็นสีมะม่วง', 'Mango as the main colour', '14:41'], ['เพิ่มของหวานและแถบสั่งซื้อ', 'Added dessert and an order bar', '14:32'], ['สร้างเว็บร้านกาแฟ', 'Built the café site', '14:20']].slice(3 - Math.max(1, Math.min(3, C.round))); p.innerHTML = `${back('hist')}<div class="scroll"><ol class="vers">${v.map((h, i) => `<li${i ? '' : ' class="cur"'}><span class="tx">${h[L === 'th' ? 0 : 1]}<small class="num">${h[2]} · ${i ? '' : t('h_now')}</small></span>${i ? `<button type="button" class="btn" data-do="cback" data-v="${i}">${t('h_back')}</button>` : ''}</li>`.replace(' · </small>', '</small>')).join('')}</ol><p class="pnote">${t('h_note')}</p></div>`; return; }
    if (C.sub === 'audit') { p.innerHTML = `${back('audit')}<div class="scroll">${[['a_speed', 98], ['a_seo', 91], ['a_a11y', 100]].map(([k, v]) => `<div class="meter"><div><span>${t(k)}</span><b class="num">${v}</b></div>${bar(v / 100)}</div>`).join('')}<p class="pnote">${t('a_note')}</p></div>`; return; }
    const on = S.scene === 'talk'; p.innerHTML = `<div class="phead"><span>${t('limit')}</span>${x}</div><div class="scroll">${meterHTML()}${on ? '' : `<div class="duo"><button type="button" class="btn" data-do="doc" data-v="topup">${ic('wallet', 18)}${t('topup')}</button><button type="button" class="btn" data-do="doc" data-v="plans">${t('upgrade')}</button></div><p class="pnote">${t('limitnote')}</p>`}
${on ? `<div class="sep"></div><div class="lbl">${pname(PROJ[0])}</div><div class="quad">${[['gh', 'git'], ['hist', 'clock'], ['rules', 'rule'], ['audit', 'gauge2']].map(([k, i]) => `<button type="button" class="tap" data-do="${k === 'rules' ? 'todo' : 'rsub'}" data-v="${k}" data-n="${t(k)}">${ic(i)}${t(k)}</button>`).join('')}</div>${it('todo', 'activity', t('context'), t('ctxsub'), `<b style="font-weight:600;color:var(--ink)">${t('compact')}</b>`)}${it('todo', 'terminal', t('term'))}${it('todo', 'cloud', t('cloudjobs'))}${it('todo', 'download', t('exportz'), t('exportzs'))}${it('todo', 'share', t('shareproj'))}${it('todo', 'gear', t('editset'))}<div class="sep"></div>${it('todo', 'trash', t('delproj'), '', '', 'danger')}` : ''}</div>`;
  },
  send(q, files, queued) {
    const first = S.scene === 'new', a = say.getBoundingClientRect(), hero = first && $('#show').getBoundingClientRect(), pin = C.pin; if (first) { C.view = 'site'; thread.innerHTML = headC(); openProject({ view: wide() ? 'site' : 'site' }); } else if (S.job) return;
    const chip = pin ? `<div class="clip" style="padding-inline-end:14px">${ic('target', 17)}<span>${esc(pin.n)}</span></div>` : '', e = addTurn(q, chip + files.map(f => `<div class="clip" style="padding-inline-end:14px">${ic(f.i, 17)}<span>${esc(f.n)}</span></div>`).join('')); say.value = ''; S.clips = []; pointOff(true); grow(); drawModes(); e.classList.add('fresh'); toTurn(first ? thread : e, !first);
    if (!calm.matches && !queued && (wide() || C.view === 'talk')) { const b = $('.bub', e), r = b.getBoundingClientRect(); b.animate([{ transform: `translate(${a.x - r.x - 12}px,${a.y - r.y}px)`, backgroundColor: 'transparent' }, { transform: 'none' }], { duration: first ? 620 : 480, easing: 'cubic-bezier(.22,.8,.3,1)' }); } if (touch.matches) say.blur();
    if (first) { C.st = { sweet: false, bar: false, css: '' }; startBuild(e, hero); } else if (pin) cTurn(e, pinPlan(pin)); else cTurn(e, !C.st.bar ? 'second' : !C.st.css ? 'mango' : pinPlan({ n: 'h1', sel: '.say h1', k: 'h' })); drawSide(); drawRing();
  },
  leave: () => cReset(),
};
DICT.context = DICT.context || ['พื้นที่ความจำ', 'Memory'];
function startBuild(e, hero, o = {}) { // แสงยุบเข้าช่องพิมพ์ แล้วไหลขึ้นไปวาดโครงเว็บ
  putFrame(); firstCut(0); screenEl().scrollTop = 0; const go = () => { B?.kill(); firstCut(0); B = blueprint($('.blue', workEl), siteEl(), { look: () => FIELD[mode()], from: wide() ? 'left' : 'below', onCut: y => { firstCut(y); const s = screenEl(), v = y - s.clientHeight * .62; if (v > s.scrollTop && !s._user) s.scrollTop = v; }, onGone: () => siteEl()?.style.removeProperty('--cut') }); };
  (document.fonts?.load ? Promise.race([document.fonts.load('500 16px Mitr', 'กาแฟ'), nap(500)]) : nap(0)).then(() => { if (S.job?.turn === e) go(); }); return cTurn(e, 'first', { from: hero, ...o });
}
/* ชี้จุดที่จะแก้ (ของใหม่): แตะชิ้นส่วนในเว็บ กลายเป็นป้ายในช่องพิมพ์ */
const NAMES = { h: ['หัวข้อ', 'Heading'], p: ['ข้อความ', 'Text'], btn: ['ปุ่ม', 'Button'], img: ['ภาพ', 'Picture'], card: ['การ์ดเมนู', 'Menu card'] };
function pointOn() { if (!wide() && C.view !== 'site') setView('site'); C.point = true; root.classList.add('pointing'); $('[data-do=point]', workEl)?.setAttribute('aria-pressed', true); hint(); toast(t('pointing')); }
function pointOff(all) { C.point = false; root.classList.remove('pointing'); $('[data-do=point]', workEl)?.setAttribute('aria-pressed', false); $('.aim', workEl)?.remove(); if (all) { C.pin = null; S.clips = S.clips.filter(c => c.i !== 'target'); } hint(); }
function aim(e, lock) { const x = e.composedPath().find(n => n.dataset?.b); if (!x) return; const f = $('.frame', workEl), a = f.getBoundingClientRect(), r = x.getBoundingClientRect(); let m = $('.aim', f); if (!m) { m = document.createElement('i'); m.className = 'aim'; f.append(m); } m.style.cssText = `left:${r.x - a.x - 7}px;top:${r.y - a.y - 7}px;width:${r.width + 14}px;height:${r.height + 14}px`; m.classList.toggle('lock', !!lock); return x; }
function pinPlan(p) { const k = p.k, css = { h: 'color: var(--chili);', p: 'font-size: 1.15em;', btn: 'background: var(--mango); color: var(--deep);', img: 'border-radius: 40px;', card: 'outline: 3px solid var(--mango);' }[k]; PLAN.pin = { n: [`แก้${NAMES[k][0]}`, `Changed the ${NAMES[k][1].toLowerCase()}`], set: { css: (C.st.css ? C.st.css + '\n' : '') + `${p.sel} { ${css} }` }, at: [p.sel], steps: [{ n: ['หาส่วนที่ชี้', 'Find that part'], wait: 900 }, { n: [`แก้${NAMES[k][0]}`, `Change the ${NAMES[k][1].toLowerCase()}`], f: 'style.css', add: () => 1, wait: 1600, apply: 1 }], md: () => '<p><strong>แก้เฉพาะจุดที่ชี้แล้ว</strong> ส่วนอื่นของหน้าไม่เปลี่ยน</p>' }; return 'pin'; }
const selOf = x => { const r = siteEl().shadowRoot, it2 = x.closest('.item'); if (it2) { const n = [...it2.parentNode.children].indexOf(it2) + 1, b = `.item:nth-child(${n})`; return x === it2 ? b : `${b} ${x.className ? '.' + x.className.split(' ')[0] : x.tagName.toLowerCase()}`; } const s = x.closest('section,header'); return `.${s.className} ${x.className ? '.' + x.className.split(' ')[0] : x.tagName.toLowerCase()}`; };
workEl.addEventListener('pointermove', e => { if (C.point && e.pointerType === 'mouse') aim(e); });
workEl.addEventListener('click', e => { if (!C.point || !e.target.closest('.site')) return; e.preventDefault(); e.stopPropagation(); const x = aim(e, true); if (!x) return; const k = x.dataset.b, s = (k === 'img' || k === 'card' ? '' : x.textContent.trim()).slice(0, 22); C.pin = { k, sel: selOf(x), n: NAMES[k][L === 'th' ? 0 : 1] + (s ? ` “${s}”` : '') }; S.clips = S.clips.filter(c => c.i !== 'target').concat({ i: 'target', n: C.pin.n }); C.point = false; root.classList.remove('pointing'); $('[data-do=point]', workEl)?.setAttribute('aria-pressed', false); drawModes(); say.focus({ preventScroll: true }); }, true);

/* ── เผยแพร่ ── */
let slug = 'baan-suan';
function shipPanel() {
  const p = $('.panel', shipEl), x = `<button type="button" class="rb" data-do="close" data-al="close">${ic('x')}</button>`, up = C.up && C.up < C.round;
  if (C.up && !up) { p.innerHTML = `<div class="phead"><span></span>${x}</div><div class="online"><canvas class="pal" aria-hidden="true"></canvas><h2>${t('p_live')}</h2><button type="button" class="link tap" data-do="clink"><span>kyber.hypatir.dev/s/<b>${esc(slug)}</b></span>${ic('copy', 19)}</button><small>${t('p_ver', C.live)}</small><div class="duo"><button type="button" class="btn ink" data-do="todo" data-n="${t('p_open')}">${ic('out', 18)}${t('p_open')}</button><button type="button" class="btn" data-do="clink">${ic('share', 18)}${t('share')}</button></div></div><div class="sep"></div>${it('todo', 'msg', t('p_forms'), t('p_formsub'))}${it('doc', 'activity', t('p_manage')).replace('data-do="doc"', 'data-do="doc" data-v="mysites"')}<div style="height:8px"></div>`; mascot($('.pal', p), () => ({ id: 'crystal', m: 'done', p: 1 })); return; }
  p.innerHTML = `<div class="phead"><span>${t(up ? 'republish' : 'p_title')}</span>${x}</div><div class="form"><label for="slug">${t('p_addr')}</label><div class="addr"><span>/s/</span><input id="slug" value="${esc(slug)}" maxlength="40" autocapitalize="off" autocomplete="off" spellcheck="false"${up ? ' readonly' : ''}></div><small id="slugm" aria-live="polite"></small>${up ? '' : `<label for="pname">${t('p_name')}</label><div class="addr"><input id="pname" value="ร้านกาแฟบ้านสวน" maxlength="80"></div>`}<div class="duo"><button type="button" class="btn ink" data-do="pub">${t(up ? 'republish' : 'publish')}</button></div><p>${t('p_note')}</p></div>`; slugCheck();
}
function slugCheck() { const i = $('#slug'), m = $('#slugm'), b = $('[data-do=pub]', shipEl); if (!i) return; const v = i.value.trim().toLowerCase(), ok = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(v), taken = ['kyber', 'admin', 'test'].includes(v); m.innerHTML = C.up ? '' : ok && !taken ? `${ic('check', 16)}${t('p_free')}` : t(taken ? 'p_taken' : 'p_short'); m.className = ok && !taken ? 'ok' : 'bad'; b.disabled = !ok || taken; slug = v || slug; }
document.addEventListener('input', e => { if (e.target.id === 'slug') slugCheck(); });
WHERE.ship = ['#ship', shipPanel, '#ship > .face']; WHERE.live = ['#live', () => { $('.panel', liveEl).innerHTML = livePanelHTML(); }, '#live > .face'];

Object.assign(ACT, {
  proj: b => { const p = PROJ.find(x => x.id === b.dataset.id); if (p.id !== 'cafe') { if (!wide() || S.scene === 'talk') toast(t('onlycafe')); S.cards.has(p.id) ? S.cards.delete(p.id) : S.cards.add(p.id); drawList(); if (S.scene === 'new' && b.classList.contains('pcard')) toast(t('onlycafe')); return; } if (C.proj === 'cafe') { if (!wide()) drawer(false); return; } SCENE.site(); if (!wide()) drawer(false); },
  view: b => { const v = b.dataset.v; if (S.open) closePanel(false); if (v === 'talk' && wide()) return; setView(v); }, live: (b, e) => C.ready ? setView('talk') : openPanel('live', e.detail === 0), ship: (b, e) => openPanel('ship', e.detail === 0), cstop: () => { closePanel(false); stop(); },
  dev: b => { C.dev = b.dataset.v; const f = $('.frame', workEl), a = f.getBoundingClientRect(); drawWork(); if (!calm.matches) { const z = f.getBoundingClientRect(); f.animate([{ transform: `translateX(${a.x + a.width / 2 - z.x - z.width / 2}px) scaleX(${a.width / z.width})`, opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: SPRING }); } $(`[data-do=dev][data-v=${C.dev}]`, workEl).focus({ preventScroll: true }); },
  point: () => { if (S.open) closePanel(false); C.point ? pointOff() : pointOn(); }, reload: () => { putFrame(); const s = $('.site', workEl); if (!calm.matches) s.animate([{ opacity: .2 }, { opacity: 1 }], { duration: 360 }); }, file: b => { C.file = b.dataset.v; drawFiles(); $(`.tree [data-v="${C.file}"]`, workEl).focus({ preventScroll: true }); }, seefile: b => { C.file = b.dataset.v; if (S.open) closePanel(false); setView('files'); const c = $('.code', workEl), l = $('.add', c); if (l) c.scrollTop = l.offsetTop - 120; },
  ckeep: () => { if (S.open) closePanel(false); C.card.state = 'kept'; const e = C.card; drawCard(); C.card = null; C.was = null; drawLive(); if (C.view === 'files' || C.view === 'diff') drawFiles(); e.el.querySelector('.ecard').dataset.s = 'kept'; toast(t('kept')); },
  cundo: () => { const c = C.card; if (S.open) closePanel(false); if (!c) return; if (c.state === 'undone') { [C.st, C.was] = [c.next, c.prev]; c.state = ''; C.round++; } else { c.next = { ...C.st }; c.prev = C.was || { sweet: false, bar: false, css: '' }; if (!C.was) { toast(t('nomock', t('revert'))); return; } C.st = { ...C.was }; C.was = null; c.state = 'undone'; C.round--; } putFrame(); drawCard(); drawLive(); if (c.state === 'undone') { liveEl.hidden = true; shipEl.hidden = false; toast(t('reverted'), t('redo'), () => ACT.cundo()); } if (C.view === 'files' || C.view === 'diff') drawFiles(); },
  rsub: (b, e) => { const v = b.dataset.v, k = $('#ring'); k.dataset.go = v ? 'in' : 'back'; morph(k, () => { C.sub = v; PAGE.code.ring(); text(k); }); (e.detail === 0 ? $('button', $('#ring > .panel')) : $('#ring > .panel')).focus({ preventScroll: true }); }, gauto: b => { C.auto = !C.auto; b.setAttribute('aria-checked', C.auto); }, gpush: () => { closePanel(); toast(t('g_done')); }, cback: () => { closePanel(false); toast(t('nomock', t('h_back'))); },
  pub: async b => { b.disabled = true; b.innerHTML = `<canvas class="strip"></canvas><span>${t('p_going')}</span>`; strip($('canvas', b), { look: () => LOOK[mode()], power: () => .9 }).run(true); await nap(calm.matches ? 200 : 1500); if (S.open !== 'ship') return; C.up = Math.max(1, C.round); C.live++; drawLive(); morph(shipEl, () => { shipPanel(); text(shipEl); }); $('.panel', shipEl).focus({ preventScroll: true }); R.flash(); }, clink: () => copy(`https://kyber.hypatir.dev/s/${slug}`),
  cwhere: b => pop([`<div class="lbl">${t('runin')}</div>`, ...['b_web', 'b_cloud', 'b_pc'].map(k => ['popset', { b_web: 'globe', b_cloud: 'cloud', b_pc: 'laptop' }[k], t(k), t(k + '2'), C.where === k ? ic('check', 18) : ''])], b, k => { C.where = ['b_web', 'b_cloud', 'b_pc'][k]; drawHello(); F.lay(); }), crepo: b => pop([`<div class="lbl">GitHub</div>`, ...['', 'recipe-book', 'booking-web'].map(k => ['popset', k ? 'git' : 'x', k || t('norepo'), '', C.repo === k ? ic('check', 18) : '']), '-', ['todo', 'plus', t('cloneurl')]], b, k => { C.repo = ['', 'recipe-book', 'booking-web'][k]; drawHello(); F.lay(); }),
});
DICT.onlycafe = ['ม็อกอัปนี้เปิดได้เฉพาะร้านกาแฟบ้านสวน', 'Only the garden café opens in this mockup'];
// ขอเกี่ยวกับของเดิม: ปิดแผงวงกลมแล้วกลับหน้าแรกของแผง · หมุนจอหรือเปลี่ยนขนาด · เปลี่ยนภาษา
const ring0 = WHERE.ring[1]; WHERE.ring[1] = () => { if (S.open !== 'ring' || !C.keep) C.sub = ''; ring0(); };
const all0 = drawAll; drawAll = () => { all0(); if (S.page === 'code' && S.scene === 'talk') { drawWork(); drawTabs(); drawCard(); $$('.todoh', thread).forEach(h => { if (C.job) h.innerHTML = todoHTML(); }); $('.face', liveEl).innerHTML = ''; drawLive(); } };
let cw = wide(); addEventListener('resize', () => { if (cw === wide()) return; cw = wide(); if (S.page !== 'code' || S.scene !== 'talk') return; setView(cw && C.view === 'talk' ? 'site' : C.view, true); });
workEl.addEventListener('wheel', () => { const s = screenEl(); if (s) s._user = C.job?.key === 'first'; }, { passive: true }); workEl.addEventListener('touchmove', () => { const s = screenEl(); if (s) s._user = C.job?.key === 'first'; }, { passive: true });
let wy = 0; workEl.addEventListener('scroll', e => { const s = e.target; if (wide() || !s.classList?.contains('screen') && !s.classList?.contains('code')) return; const d = s.scrollTop - wy; if (Math.abs(d) > 14) { slim(!C.job && !C.ready && d > 0 && s.scrollTop > 60 && !say.value && !S.clips.length && !S.queue.length && document.activeElement !== say && !C.point); wy = s.scrollTop; } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && C.point) pointOff(); if (e.target.closest?.('.tabs,.tree') && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) { const l = $$('button', e.target.closest('.tabs,.tree')), i = l.indexOf(e.target.closest('button')), n = l[(i + (/Right|Down/.test(e.key) ? 1 : -1) + l.length) % l.length]; e.preventDefault(); n.focus(); if (n.getAttribute('role') === 'tab') n.click(); } });

/* ── ฉาก ── */
const cPage = f => Object.assign(f, { page: 'code' });
Object.assign(SCENE, {
  code: cPage(() => { if (S.scene === 'talk') toNew(true); }),
  build: cPage((h, part) => { if (S.scene === 'talk') toNew(true); timer = setTimeout(() => { say.value = IDEA[0][1]; grow(); drawGo(); timer = setTimeout(() => { S.clips = []; const q = say.value; say.value = q; PAGE.code.send(q, []); if (h != null && S.job) { const j = S.job; j.stop = true; clearTimeout(timer); S.job = C.job = null; startBuild(j.turn, null, { hold: h, part }); } }, calm.matches ? 0 : 900); }, calm.matches ? 0 : 600); }),
  site: cPage(() => { cReset(); C.round = 2; C.st = { sweet: true, bar: true, css: '' }; C.was = { sweet: false, bar: false, css: '' }; thread.innerHTML = headC(); C.view = 'site'; openProject({ view: 'site' }); putFrame(); siteEl().style.removeProperty('--cut'); const turn = (q, key, last) => { const e = addTurn(q), a = $('.ans', e), p = PLAN[key], m = model('opus'); C.steps = p.steps; C.step = p.steps.length; a.innerHTML = `<button type="button" class="think tap" data-do="thought" aria-expanded="false">${vi(m.v, 17)}<b>${mname(m)}</b><span class="num">${t('built', last ? 21 : 48)}</span><span class="car">${ic('right', 16)}</span></button><div class="thought steps" hidden>${todoHTML()}</div><div class="md">${p.md()}</div>${last ? '' : madeHTML()}${actsHTML(last ? 2 : 4)}${last ? nextC() : ''}`; text(a); return a; }; turn(IDEA[0][1], 'first'); const a = turn(CNEXT[0], 'second', true); C.card = { el: a, n: PLAN.second.n[L === 'th' ? 0 : 1], state: '' }; drawCard(); drawSide(); drawLive(); drawTabs(); drawRing(); drawGo(); scr.scrollTop = 0; requestAnimationFrame(() => toTurn($$('.turn', thread).at(-1))); R.wake(); }),
  files: cPage(() => { SCENE.site(); C.file = 'style.css'; setView('files', true); const c = $('.code', workEl), l = $('.add', c); if (l) c.scrollTop = l.offsetTop - 160; }),
  talkc: cPage(() => { SCENE.site(); if (!wide()) setView('talk', true); }),
  ship: cPage(() => { SCENE.site(); C.card = null; drawLive(); timer = setTimeout(() => openPanel('ship'), calm.matches ? 0 : 420); }),
});
