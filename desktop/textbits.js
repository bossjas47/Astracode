// คัดลอกจาก astracode/src/textbits.js (แอปคอมและเครื่องคลาวด์ใช้ CommonJS): แก้ที่ไฟล์นั้นแล้วสร้างใหม่ เทสต์ใน test/shared.test.js บอกคำสั่ง
// ของเล็ก ๆ ที่ตัวอ่านหน้าเว็บและตัวอ่านกระทู้ใช้ร่วมกัน (แอปคอมใช้ไฟล์นี้ด้วย ดู desktop/test/shared.test.js)
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', ndash: '-', mdash: '-', hellip: '...', lsquo: "'", rsquo: "'", sbquo: "'", ldquo: '"', rdquo: '"', bdquo: '"', copy: '©', reg: '®', trade: '™', deg: '°', times: '×', middot: '·', bull: '•', laquo: '«', raquo: '»', larr: '←', rarr: '→', zwnj: '', zwj: '', shy: '', euro: '€', pound: '£', yen: '¥', frac12: '1/2', plusmn: '±' };
const unent = s => String(s ?? '').replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z][a-z0-9]{1,7}));/gi, (m, d, h, n) => {
  if (n) return ENT[n] ?? ENT[n.toLowerCase()] ?? m;
  const c = d ? +d : parseInt(h, 16); try { return c === 160 ? ' ' : c ? String.fromCodePoint(c) : ''; } catch { return ''; }
});
const bareHost = h => String(h).toLowerCase().replace(/^www\d?\./, '');
module.exports = { unent, bareHost };
