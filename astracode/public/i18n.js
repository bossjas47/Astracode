// ภาษาอังกฤษทั้งเว็บ: แปลข้อความไทยที่ปรากฏบนหน้าตาม i18n-en.js (โหลดเฉพาะเมื่อเลือก English) ทั้งตอนวาดหน้าและตอนที่หน้าเปลี่ยนภายหลัง
// ข้อความที่ผู้ใช้เขียน (แชต ไฟล์ ชื่อโปรเจกต์ ฯลฯ) ไม่แปล · ข้อความที่ยังไม่มีคำแปลคงเป็นไทย และรายการอยู่ที่ i18nMissing() ในคอนโซล
(() => {
  if (window.LANG !== 'en') return; // ใช้เมื่อเลือก English เท่านั้น
  const D = window.I18N_EN || {}, keys = Object.keys(D).sort((a, b) => b.length - a.length), TH = /[ก-ฺเ-๛]/, missing = new Set();
  const re = keys.length ? new RegExp(keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : null, cache = new Map();
  // I18N_WHOLE: ต้องตรงทั้งข้อความ · # รับค่าอะไรก็ได้ แต่ถ้าข้อความที่เหลือสั้น ค่าต้องไม่ใช่คำไทย ('# ตัว' รับเฉพาะตัวเลข · 'คิว #' รับที่ไม่มีไทย) ไม่งั้นไปตัดกลางชื่อหรือประโยคของลูกค้า
  const W = window.I18N_WHOLE || {}, plain = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const slot = k => k.replace(/[# ]/g, '').length > 7 ? '([^]*?)' : k[0] === '#' ? '([\\d.,:×–-]+)' : /[:"·]/.test(k) ? '([^]*?)' : '([^ก-ฺเ-๛]*?)';
  const slots = Object.keys(W).filter(k => k.includes('#')).sort((a, b) => b.replace(/#/g, '').length - a.replace(/#/g, '').length) // ตัวที่ข้อความคงที่ยาวกว่าได้ก่อน ไม่งั้น 'ชวนแล้ว # คน' กลืน 'ชวนแล้ว 5 คน · จ่ายแล้ว 2 คน'
    .map(k => [new RegExp('^' + k.split('#').map(plain).join(slot(k)) + '$'), W[k]]);
  // แถบสถานะเติม … ท้ายข้อความเอง: หาคำแปลของข้อความเดียวกันที่ไม่มีจุด หรือใช้จุดคนละแบบ ("AI กำลังเขียน…" เคยค้างเป็นไทย)
  const dots = t => { const m = t.match(/^(.+?)\s?(?:…|\.{3})$/); if (m) for (const k of [m[1], m[1] + '…', m[1] + '...']) { const en = W[k] || D[k]; if (en) return en.replace(/\s?(?:…|\.{3})$/, '') + '…'; } return ''; };
  const whole = t => { t = t.replace(/\s+/g, ' '); if (W[t]) return W[t]; if (t.length > 600) return ''; const d = dots(t); if (d) return d; for (const [r, en] of slots) { const m = t.match(r); let i = 0; if (m) return en.replace(/#/g, () => value(m[++i])); } return ''; };
  const value = v => { const t = v.trim(); return TH.test(t) ? v.replace(t, () => D[t] || whole(t) || t) : v; }; // ค่าข้างใน: แปลเฉพาะที่รู้จักทั้งคำ (ชื่อไฟล์ของลูกค้าต้องคงเดิม)
  // แปลทีละชิ้น: ไทยไม่เว้นวรรคระหว่างคำ ชิ้นอังกฤษที่ชนกันจึงต้องเว้นให้ (เดิมได้ "In progressTask") · ข้อความบนหน้าเว็บต้องมีคำแปลทั้งก้อนใน i18n-en2.js เสมอ (tests/english.test.mjs คุม)
  const join = s => {
    let end = -1, left = '';
    return s.replace(re, (m, at) => {
      const next = at + m.length, before = at === end ? left : s[at - 1] || '', gap = /[\w%)]/.test(before) && /^[\w(]/.test(D[m]);
      const out = (gap ? ' ' : '') + D[m] + (/\w$/.test(D[m]) && /\w/.test(s[next] || '') ? ' ' : '');
      end = next; left = out.slice(-1); return out;
    });
  };
  const tr = s => {
    if (!s || !TH.test(s)) return s;
    const t = s.trim(); if (D[t]) return s.replace(t, D[t]);
    let o = cache.get(s); if (o !== undefined) return o;
    const w = whole(t); if (w) { o = s.replace(t, () => w); cache.set(s, o); return o; }
    o = re ? join(s) : s;
    if (TH.test(o)) { missing.add(t); o = s; } // แปลไม่ครบ = คงข้อความไทยเดิมทั้งก้อน (ไม่ให้ไทยปนอังกฤษ)
    cache.set(s, o); return o;
  };
  // ส่วนที่เป็นเนื้อหาของผู้ใช้/โค้ด: ไม่แปล (ยกเว้นข้อความสถานะของระบบที่อยู่ในนั้น)
  const SKIP = 'script,style,pre,code,textarea,.msg .b,.msg.user,.cm-editor,.term,.console,[data-notr],.tname,.mem>span,.fchip,.item>a>span,.pname,.dr-head>div>b,.imgview'
    + ',.think-b,.cw-think,.cw-say,.cw-user,.ctitle,#cwtitle,.sess-i>span,.kinfo>b,.prow b,.v-pcard>b,.cs-row-t>b,.v-folder h2,.v-fins,.v-papers,.v-crow>span,.v-fopen b,.v-art>b,.v-saved,.v-pickl b,.v-side .v-lbl,.v-menu .v-lbl,.site-name>b,[data-open] .opt-t'; // ชื่อแชต ไฟล์ โปรเจกต์ แฟ้ม คีย์ เว็บ ที่ลูกค้าตั้งเอง (คนไทยจำนวนมากใช้หน้าอังกฤษตามค่าเริ่มต้น)
  const KEEP = '.waitx,.think-s,.steps-bar,.mem>span small,.mem>span .btn', LABELS = 'textarea,input,select,button,.tw,.cm-content'; // LABELS: ป้ายกำกับบนตัวควบคุมเป็นข้อความของระบบเสมอ แม้อยู่ในเนื้อหาของลูกค้า
  const skip = el => !!el && !!el.closest(SKIP) && !el.closest(KEEP);
  const ATTR = ['placeholder', 'aria-label', 'title', 'alt'];
  const labels = n => { for (const a of ATTR) if (n.hasAttribute?.(a) && !(a === 'placeholder' && /^c?t$/.test(n.id))) { const v = n.getAttribute(a); if (TH.test(v)) { const t = tr(v); if (t !== v) n.setAttribute(a, t); } } }; // placeholder ช่องแชต (#t, #ct) เป็นไทยโดยตั้งใจ
  const doNode = n => {
    if (n.nodeType === 3) { const p = n.parentElement; if (!p || skip(p)) return; if (n.__en === n.nodeValue) return; const v = tr(n.nodeValue); if (v !== n.nodeValue) { n.__en = v; n.nodeValue = v; } return; }
    if (n.nodeType !== 1) return; if (skip(n)) { if (n.matches(LABELS)) labels(n); n.querySelectorAll(LABELS).forEach(labels); n.querySelectorAll(KEEP).forEach(doNode); return; }
    labels(n);
    for (const c of n.childNodes) doNode(c);
  };
  const setTitle = () => { const t = document.title; if (!TH.test(t)) return; const v = tr(t); if (v !== t) document.title = v; }; // ตั้งซ้ำค่าเดิม = MutationObserver วนไม่จบ หน้าค้าง
  let pending = 0;
  const run = () => { pending = 0; doNode(document.body); setTitle(); };
  window.i18nMissing = () => [...missing];
  window.i18nText = tr; // ที่ที่ตัวเฝ้าหน้ามองไม่เห็น เช่น กรอบของ Dex (shadow root)
  new MutationObserver(ms => {
    for (const m of ms) { if (m.type === 'characterData') doNode(m.target); else if (m.type === 'attributes') doNode(m.target); else m.addedNodes.forEach(doNode); }
    setTitle();
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  addEventListener('DOMContentLoaded', run); if (document.body) run();
  document.documentElement.lang = 'en';
})();
