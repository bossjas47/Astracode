// ธีม (Auto / Light / Dark) และขนาดตัวอักษรของแชต: โหลดก่อนหน้าแสดงผลเพื่อไม่ให้หน้ากะพริบ
(() => {
  const root = document.documentElement, mq = matchMedia('(prefers-color-scheme: light)'), get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  // หน้าตา V1 (v1.js + หัวข้อ "Kyber V1" ใน style.css) · กลับชุดเดิม: เปิดหน้าไหนก็ได้ด้วย ?ui=4 (กลับมา V1: ?ui=1) หรือปิดทั้งเว็บด้วยค่าตั้ง ui_v1 = 0 (app.js boot จำไว้ที่ uisrv)
  try { const u = new URLSearchParams(location.search).get('ui'); if (u === '4') localStorage.setItem('ui', '4'); else if (u === '1') localStorage.removeItem('ui'); } catch { /* ไม่มีที่เก็บ */ }
  const V = get('ui') !== '4' && get('uisrv') !== '4'; root.classList.toggle('v1', V);
  const apply = () => {
    const pref = get('theme') || 'light', t = pref === 'auto' ? (mq.matches ? 'light' : 'dark') : pref;
    root.dataset.theme = t;
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = V ? (t === 'light' ? '#f1f1ee' : '#121311') : t === 'light' ? '#f6f7fb' : '#000000';
    // เอฟเฟกต์กระจก: auto = ปิดเบลอบนเครื่องสเปกต่ำ (RAM ≤ 4GB หรือ ≤ 4 คอร์) หรือเมื่อระบบขอลดความโปร่งใส
    const fx = get('fx') || 'auto', weak = navigator.deviceMemory <= (V ? 2 : 4) || (!V && navigator.hardwareConcurrency <= 4) || matchMedia('(prefers-reduced-transparency: reduce)').matches; // V1 วัดความลื่นเองแล้วลดแก้วเป็นขั้น
    root.toggleAttribute('data-lite', fx === 'off' || (fx === 'auto' && weak));
    const fs = get('fsize') || 'm';
    root.style.setProperty('--msgfs', ({ s: '14.5px', m: '16.5px', l: '18px', xl: '20px' })[fs] || '16.5px');
    // สไตล์ที่ลูกค้าเลือกเองใน Settings → Appearance (ต่อเครื่อง): สีหลัก ฟอนต์ ความแน่น มุมโค้ง ขนาดตัวอักษร · ค่าเริ่มต้น = ไม่ใส่ attribute
    for (const k of ['accent', 'font', 'density', 'radius']) { const v = get('ui_' + k); if (v && /^[a-z]{2,12}$/.test(v)) root.dataset[k] = v; else delete root.dataset[k]; }
    if (['s', 'l', 'xl'].includes(fs)) root.dataset.ts = fs; else delete root.dataset.ts;
    root.toggleAttribute('data-nopet', get('pet') === '0'); // Settings → Appearance → Mascot: ปิด
  };
  // ขอข้อมูลที่หน้าแรกต้องใช้ตั้งแต่หัวหน้า ขนานไปกับการโหลด CSS/JS (เดิมรอ app.js โหลดเสร็จก่อนค่อยเริ่มขอ) · app.js api() ใช้ผลนี้ครั้งเดียว
  try {
    const p = location.pathname, li = get('li') === '1', want = ['/me', '/settings/public'];
    if (li && p === '/chat') { want.push('/chats', '/folders'); const id = new URLSearchParams(location.search).get('id'); if (/^\d+$/.test(id || '')) want.push('/chats/' + id); }
    else if (li && p === '/dex') { const q = new URLSearchParams(location.search), id = q.get('id') || '0'; want.push('/dex', '/dex/inbox'); if (/^\d+$/.test(id) && (q.get('tab') || 'Chat') === 'Chat' && !q.get('view')) want.push('/dex/thread/' + id); }
    else if (li && !/^\/(admin|share|preview|node-runner|p\/)/.test(p)) want.push(p.startsWith('/code') ? '/projects' : '/chats');
    want.push(...({ '/': ['/plans', '/blog', '/pricing'], '/plans': ['/plans'], '/pricing': ['/pricing'], '/coding': ['/plans', '/pricing'] }[p] || [])); // ข้อมูลหลักของหน้าสาธารณะ
    if (li) want.push(...({ '/plans': ['/pay'], '/account': ['/wallet', '/memories', '/usage/daily', '/team'] }[p] || []));
    window.__pre = Object.fromEntries([...new Set(want)].map(k => [k, fetch('/api' + k, { credentials: 'same-origin' })]));
  } catch { /* เบราว์เซอร์เก่า: app.js ขอเองตามปกติ */ }
  // ฟอนต์จาก Google ไม่บล็อกการวาดหน้า (หน้าโหลดด้วย media=print แล้วสลับเป็น all เมื่อโหลดเสร็จ · ตัวอักษรเหมือนเดิมเมื่อฟอนต์มาถึง)
  const fl = document.querySelector('link[data-fonts]'); if (fl) { const on = () => { fl.media = 'all'; }; if (fl.sheet) on(); else fl.addEventListener('load', on); }
  // มาจากลิงก์โพสต์ (?from=แท็ก ที่สร้างในหลังบ้าน › ลิงก์โพสต์) หรือเว็บไหน: จำไว้ส่งตอนสมัคร · นับการเปิดวันละครั้งต่อเครื่องต่อลิงก์ · โพสต์ล่าสุดทับของเดิม
  const q = new URLSearchParams(location.search), ua = navigator.userAgent, bot = /bot|crawl|spider|slurp|preview|lighthouse/i.test(ua), put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ไม่มีที่เก็บ */ } };
  const REF = { facebook: /(^|\.)(facebook\.com|fb\.(com|me))$|katana/, instagram: /(^|\.)instagram\.com$/, threads: /(^|\.)threads\.(net|com)$/, google: /(^|\.)google\.[a-z.]+$|googlequicksearchbox/, bing: /(^|\.)bing\.com$/, duckduckgo: /(^|\.)duckduckgo\.com$/, youtube: /(^|\.)(youtube\.com|youtu\.be)$/, tiktok: /(^|\.)tiktok\.com$/, line: /(^|\.)line\.me$/, x: /(^|\.)(t\.co|x\.com|twitter\.com)$/, pantip: /(^|\.)pantip\.com$/, github: /(^|\.)github\.(com|io)$/, reddit: /(^|\.)reddit\.com$/, discord: /(^|\.)discord\.com$/, chatgpt: /(^|\.)(chatgpt|openai)\.com$/, perplexity: /(^|\.)perplexity\.ai$/, claude: /(^|\.)claude\.ai$/ }; // ชื่อต้องตรงกับ REFS ใน src/links.js
  const APPS = [[/FBA[NV]|FB_IAB/, 'facebook'], [/Instagram/, 'instagram'], [/\bLine\//, 'line'], [/musical_ly|Bytedance|trill/i, 'tiktok']]; // เบราว์เซอร์ในแอปมักไม่บอกหน้าต้นทาง
  let host = '', tag = ''; try { host = new URL(document.referrer).hostname; } catch { /* พิมพ์ที่อยู่เอง หรือแอปไม่ส่งมา */ }
  const outside = host !== location.hostname;
  if (!bot) try {
    tag = /^(?!ref-|artifact$)[a-z0-9][a-z0-9_-]{1,31}$/.exec(q.get('from') || '')?.[0] || '';
    const back = /^(accounts\.google\.com|access\.line\.me)$/.test(host), site = !outside || back || get('li') === '1' ? '' : Object.keys(REF).find(k => REF[k].test(host)) || (host ? '' : APPS.find(([r]) => r.test(ua))?.[1]), t = tag || (site ? 'ref-' + site : '');
    if (t) {
      const old = JSON.parse(get('src') || 'null'), now = Date.now(), day = Math.floor((now + 252e5) / 864e5) + ':', seen = (get('srcv') || '').startsWith(day) ? get('srcv').slice(day.length).split(',') : [];
      if (tag || !old || now - old.at > 30 * 864e5) put('src', JSON.stringify({ t, at: now }));
      if (!seen.includes(t)) { put('srcv', day + [...seen, t].join(',')); fetch('/api/v', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t }) }).catch(() => {}); }
    }
  } catch { /* เบราว์เซอร์เก่า: ไม่นับ */ }
  // ยังไม่เคยเลือกภาษา = อังกฤษ (ภาษาหลักของเว็บ) · เลือกไทยได้จากปุ่มสลับภาษา · บอตค้นหาได้หน้าไทยเสมอ
  // มาจากโพสต์ของเรา (โพสต์ภาษาไทย) หรือเปิดหน้า /coding จากข้างนอก = ไทย · ลิงก์กำหนดเองได้ด้วย ?lang=en
  const ask = bot || get('lang') ? '' : /^(th|en)$/.exec(q.get('lang') || '')?.[0] || (outside && (tag || location.pathname === '/coding') ? 'th' : ''); if (ask) put('lang', ask);
  const lg = get('lang') || ask;
  window.LANG = lg ? (lg === 'en' ? 'en' : 'th') : (bot ? 'th' : 'en');
  if (window.LANG === 'en') document.write('<script src="/i18n-en.js"><\/script>' + (get('li') !== '1' && /^\/($|coding|plans|pricing|models|blog|gallery|status|terms|privacy)/.test(location.pathname) ? '' : '<script src="/i18n-en2.js"><\/script>') + '<script src="/i18n.js"><\/script>'); // แปลทั้งเว็บเป็นอังกฤษ (โหลดแบบซิงก์ เพื่อไม่ให้เห็นภาษาไทยแวบก่อน)
  root.lang = window.LANG; root.setAttribute('translate', 'no'); // กัน Chrome แปลหน้าซ้อนกับระบบแปลของเว็บเอง (ทำให้ DOM เปลี่ยนวนจนค้าง)
  apply(); mq.addEventListener?.('change', apply);
  window.applyTheme = apply;
  addEventListener('DOMContentLoaded', apply);
})();
