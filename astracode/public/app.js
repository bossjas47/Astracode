// Kyber frontend — vanilla JS, hash router
const $ = s => document.querySelector(s);
const app = $('#app');
const UI1 = typeof V1 !== 'undefined' && V1.on; // หน้าตา V1 เปิดอยู่ (v1.js) · false = หน้าตา 5.0 เดิม
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const getCur = () => localStorage.getItem('cur') === 'USD' ? 'USD' : 'THB';
const usdRate = () => (+site.usd_rate > 0 ? +site.usd_rate : 34.5);
const curSign = () => getCur() === 'USD' ? '$' : '฿';
const toCur = thb => getCur() === 'USD' ? Number(thb || 0) / usdRate() : Number(thb || 0);
const fmtPlanPrice = thb => getCur() === 'USD' ? '$' + toCur(thb).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '฿' + baht(thb);
const curSegHTML = () => `<div class="seg" role="group" aria-label="สกุลเงิน" style="margin-left:6px"><button type="button" data-cur="THB" class="${getCur() === 'THB' ? 'on' : ''}">฿ THB</button><button type="button" data-cur="USD" class="${getCur() === 'USD' ? 'on' : ''}">$ USD</button></div>`;

const FB_PAGE = 'https://www.facebook.com/share/1cxdtuiuEt/'; // เพจ Facebook สำหรับติดต่อแอดมิน
const LOC = window.LANG === 'en' ? 'en-GB' : 'th-TH'; // รูปแบบตัวเลขและวันที่ตามภาษา
const BAHT_FMT = new Intl.NumberFormat(LOC, { maximumFractionDigits: 2 }); // สร้างครั้งเดียว: toLocaleString สร้างตัวจัดรูปแบบใหม่ทุกครั้งที่เรียก
const baht = n => BAHT_FMT.format((Math.round(Number(n || 0) * 100) / 100) || 0); // || 0 กัน "-0"
// ป้าย "ใหม่" ข้างฟีเจอร์ที่เพิ่งเพิ่ม: หายเมื่อกดใช้ครั้งแรก หรือหลังสิ้นปี 2026
const NEW_UNTIL = Date.UTC(2027, 0, 1);
const seen = k => { try { localStorage.setItem('seen:' + k, '1'); } catch { /* ไม่มีที่เก็บ */ } };
const newPill = k => { try { return Date.now() < NEW_UNTIL && !localStorage.getItem('seen:' + k) ? ' <span class="pill new">ใหม่</span>' : ''; } catch { return ''; } };
const num = n => Number(n || 0).toLocaleString(LOC);
const when = t => t ? new Date(t).toLocaleString(LOC, { dateStyle: 'medium', timeStyle: 'short' }) : '-';
const whenDay = t => new Date(t).toLocaleDateString(LOC, { dateStyle: 'medium' });
// ระหว่างรอคำตอบที่ยังไม่มีข้อความ/ความคิด: ข้อความวนเปลี่ยนทุก 3 วินาที (โมเดลสร้างรูปใช้ชุดข้อความของการวาดภาพ)
const WAIT = { text: ['กำลังทำอยู่นะ', 'กำลังคิด', 'กำลังไตร่ตรอง'], image: ['กำลังทำอยู่นะ', 'กำลังวาดภาพ', 'กำลังเก็บรายละเอียด'] };
const waitHTML = m => `<span class="waitx" role="status" aria-label="กำลังตอบ">${WAIT[m?.model === 'สร้างรูป' || (typeof me !== 'undefined' && me?.models?.find(x => x.name === m?.model)?.provider === 'image') ? 'image' : 'text'].map(t => `<span>${t}...</span>`).join('')}<small class="waitslow">ใช้เวลานานกว่าปกติ · ถ้ารอนานเกินไป กดปุ่มหยุด แล้วลองใหม่หรือเปลี่ยนโมเดล</small></span>`;
// ตอบจบแล้วแต่ไม่มีเนื้อหา (ต้นทางตัด/ปฏิเสธเงียบ ๆ): บอกผู้ใช้ แทนที่จะโชว์ "กำลังคิด" ค้างไว้
const emptyHTML = m => m.streaming ? waitHTML(m) : '<p class="muted">โมเดลไม่ได้ส่งคำตอบกลับมา อาจถูกระบบกรองของผู้ให้บริการปฏิเสธ ลองถามใหม่ เปลี่ยนคำถาม หรือเปลี่ยนโมเดล</p>';
// ไอคอนจาก Lucide (ISC license) — ic('name')
// ไอคอนชุด Kyber 3.0: กริด 24px เส้น 1.75 ปลายมน มุมโค้ง 3–4px
const ICONS = {"rocket":"<path fill=\"currentColor\" stroke=\"none\" fill-rule=\"evenodd\" d=\"M20.9 3.1c.3 0 .4.1.4.4-.2 5.7-2.6 9.7-6.7 12v2.3c0 .5-.2 1-.6 1.3l-2.2 1.7c-.3.2-.7.1-.7-.3l-.5-4.2-2.9-2.9-4.2-.5c-.4 0-.5-.4-.3-.7l1.7-2.2c.3-.4.8-.6 1.3-.6h2.3c2.3-4.1 6.3-6.5 12.4-6.3zM15 7.3a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z\"/><path class=\"fire\" fill=\"currentColor\" stroke=\"none\" d=\"M5.1 16.5h2.5V19H5.1zM2.3 19.3h2.5v2.5H2.3z\"/>","cube":"<path d=\"M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z\"/><path d=\"M3.3 7 12 12l8.7-5\"/><path d=\"M12 22V12\"/>","wrench":"<path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z\"/>","gear":"<path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","tablet":"<rect x=\"5\" y=\"3\" width=\"14\" height=\"18\" rx=\"3\"/><path d=\"M11 17.5h2\"/>","monitor":"<rect x=\"3\" y=\"4\" width=\"18\" height=\"12.5\" rx=\"3\"/><path d=\"M9 20.5h6M12 16.5v4\"/>","expand":"<path d=\"M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5\"/>","rotate":"<path d=\"M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9\"/><path d=\"M19.5 4.5V9H15\"/>","sheet":"<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"3.5\"/><path d=\"M4 10h16M4 15h16M10 4v16\"/>","copy":"<rect x=\"8.5\" y=\"8.5\" width=\"11.5\" height=\"11.5\" rx=\"3\"/><path d=\"M15.5 5.5V5a1.5 1.5 0 0 0-1.5-1.5H6.5a3 3 0 0 0-3 3V14A1.5 1.5 0 0 0 5 15.5h.5\"/>","thumbup":"<path d=\"M7.5 10.5v9.5\"/><path d=\"M7.5 10.5 11 4a2.3 2.3 0 0 1 2.6 2.8l-.6 3.2h5a2 2 0 0 1 2 2.4l-1.2 5.8a2.2 2.2 0 0 1-2.2 1.8H4.5v-9.5z\"/>","thumbdown":"<path d=\"M16.5 13.5V4\"/><path d=\"M16.5 13.5 13 20a2.3 2.3 0 0 1-2.6-2.8l.6-3.2H6a2 2 0 0 1-2-2.4l1.2-5.8A2.2 2.2 0 0 1 7.4 4h12.1v9.5z\"/>","volume":"<path d=\"M4 9.5v5h3.5l4.5 4V5.5l-4.5 4z\"/><path d=\"M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11\"/>","bulb":"<path d=\"M9 17.5h6M10 20.5h4\"/><path d=\"M9 14.5c-1.8-1.3-3-3.2-3-5.5a6 6 0 0 1 12 0c0 2.3-1.2 4.2-3 5.5z\"/>","bell":"<path d=\"M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z\"/><path d=\"M10 20.5a2 2 0 0 0 4 0\"/>","pin":"<path d=\"M12 16v4.5\"/><path d=\"M8.5 4h7l-1 5.2 3 3.8h-11l3-3.8z\"/>","share":"<path d=\"M12 14.5V4\"/><path d=\"m7.5 8.5 4.5-4.5 4.5 4.5\"/><path d=\"M5 13v4a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-4\"/>","mic":"<rect x=\"8.5\" y=\"3\" width=\"7\" height=\"11.5\" rx=\"3.5\"/><path d=\"M5.5 11.5a6.5 6.5 0 0 0 13 0\"/><path d=\"M12 18v3\"/>","book":"<path d=\"M5 18.5V6a2.5 2.5 0 0 1 2.5-2.5H19v13H7.5A2.5 2.5 0 0 0 5 19a1.5 1.5 0 0 0 1.5 1.5H19\"/>","msg":"<path d=\"M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17h0A1.5 1.5 0 0 1 4 15.5z\"/>","user":"<circle cx=\"12\" cy=\"8.5\" r=\"4\"/><path d=\"M4.5 20a7.5 7.5 0 0 1 15 0\"/>","menu":"<path d=\"M4 7.5h16M4 12h16M4 16.5h10\"/>","x":"<path d=\"M6.5 6.5l11 11M17.5 6.5l-11 11\"/>","check":"<path d=\"m5 12.5 4.5 4.5L19 7.5\"/>","plus":"<path d=\"M12 5v14M5 12h14\"/>","up":"<path d=\"M12 19V5.5\"/><path d=\"m6.5 11 5.5-5.5 5.5 5.5\"/>","stop":"<rect x=\"6.5\" y=\"6.5\" width=\"11\" height=\"11\" rx=\"2.5\" fill=\"currentColor\" stroke=\"none\"/>","down":"<path d=\"m6.5 9.5 5.5 5.5 5.5-5.5\"/>","right":"<path d=\"m9.5 6.5 5.5 5.5-5.5 5.5\"/>","newchat":"<path d=\"M20 12.5V17a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h4.5\"/><path d=\"m10 14 .6-3.1L17.8 3.7a1.8 1.8 0 0 1 2.5 2.5L13.1 13.4z\"/>","pen":"<path d=\"M4 20l1-4.2L15.6 5.2a2.3 2.3 0 0 1 3.2 3.2L8.2 19z\"/><path d=\"m13.5 7.3 3.2 3.2\"/>","trash":"<path d=\"M4.5 7h15\"/><path d=\"M9.5 7V5.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V7\"/><path d=\"M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7\"/>","more":"<circle cx=\"6\" cy=\"12\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"18\" cy=\"12\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/>","folder":"<path d=\"M3.5 7.5a3 3 0 0 1 3-3h2.6a2 2 0 0 1 1.5.7l1.3 1.6h5.6a3 3 0 0 1 3 3v6.7a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3z\"/>","file":"<path d=\"M14 3.5H8a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.5z\"/><path d=\"M14 3.5v5h5\"/>","filetext":"<path d=\"M14 3.5H8a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.5z\"/><path d=\"M14 3.5v5h5M9 13h6M9 16.5h4\"/>","filecode":"<path d=\"M14 3.5H8a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.5z\"/><path d=\"M14 3.5v5h5\"/><path d=\"m10 12.5-2 2 2 2M14 12.5l2 2-2 2\"/>","clip":"<path d=\"m19 11.5-6.8 6.8a4.6 4.6 0 0 1-6.5-6.5l7.2-7.2a3 3 0 0 1 4.3 4.3l-7 7a1.5 1.5 0 0 1-2.1-2.1l6.4-6.4\"/>","image":"<rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"3.5\"/><circle cx=\"9\" cy=\"10\" r=\"1.6\"/><path d=\"m4 17 4.6-4.2a2 2 0 0 1 2.7 0L20 20\"/>","globe":"<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5S9.7 5.9 12 3.5z\"/>","compare":"<rect x=\"3.5\" y=\"4\" width=\"17\" height=\"16\" rx=\"3.5\"/><path d=\"M12 4v16\"/>","download":"<path d=\"M12 4v10.5\"/><path d=\"m7.5 10 4.5 4.5 4.5-4.5\"/><path d=\"M5 16v1a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-1\"/>","code":"<path d=\"m8.5 7.5-4.5 4.5 4.5 4.5M15.5 7.5l4.5 4.5-4.5 4.5\"/>","tag":"<path d=\"M3.5 5.5v5.2a2 2 0 0 0 .6 1.4l7.6 7.6a2 2 0 0 0 2.8 0l5.2-5.2a2 2 0 0 0 0-2.8L12.1 4.1a2 2 0 0 0-1.4-.6H5.5a2 2 0 0 0-2 2z\"/><circle cx=\"8.3\" cy=\"8.3\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/>","news":"<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"3.5\"/><path d=\"M8 9h8M8 12.5h8M8 16h5\"/>","braces":"<path d=\"M8.5 4C6.6 4 6 5 6 6.8v2.4c0 1.4-.7 2.3-2 2.8 1.3.5 2 1.4 2 2.8v2.4C6 19 6.6 20 8.5 20M15.5 4c1.9 0 2.5 1 2.5 2.8v2.4c0 1.4.7 2.3 2 2.8-1.3.5-2 1.4-2 2.8v2.4c0 1.8-.6 2.8-2.5 2.8\"/>","activity":"<path d=\"M3.5 12h3.5l2.5-6 5 12 2.5-6h3.5\"/>","mail":"<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"14\" rx=\"3.5\"/><path d=\"m4.5 7.5 7.5 5.5 7.5-5.5\"/>","dash":"<rect x=\"3.5\" y=\"3.5\" width=\"7.5\" height=\"9\" rx=\"2.5\"/><rect x=\"13\" y=\"3.5\" width=\"7.5\" height=\"5\" rx=\"2.5\"/><rect x=\"13\" y=\"11\" width=\"7.5\" height=\"9.5\" rx=\"2.5\"/><rect x=\"3.5\" y=\"15\" width=\"7.5\" height=\"5.5\" rx=\"2.5\"/>","pie":"<path d=\"M12 3.5v8.5h8.5A8.5 8.5 0 0 0 12 3.5z\"/><path d=\"M19.4 15.5A8.5 8.5 0 1 1 8.5 4.3\"/>","trend":"<path d=\"m3.5 16.5 5.5-5.5 4 4 7-7\"/><path d=\"M15 8h5v5\"/>","bank":"<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"3\"/><circle cx=\"12\" cy=\"12\" r=\"2.3\"/>","users":"<circle cx=\"9\" cy=\"8.5\" r=\"3.5\"/><path d=\"M2.5 19.5a6.5 6.5 0 0 1 13 0\"/><path d=\"M15.5 5.2a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.3\"/>","inbox":"<rect x=\"3.5\" y=\"4\" width=\"17\" height=\"16\" rx=\"3.5\"/><path d=\"M3.5 13.5h4.5l1.5 2.5h5l1.5-2.5h4.5\"/>","layers":"<path d=\"m12 4 8.5 4.3L12 12.6 3.5 8.3z\"/><path d=\"m3.5 12.3 8.5 4.3 8.5-4.3\"/><path d=\"m3.5 16 8.5 4.3 8.5-4.3\"/>","cpu":"<rect x=\"6\" y=\"6\" width=\"12\" height=\"12\" rx=\"3\"/><path d=\"M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3\"/>","coupon":"<path d=\"M3.5 8a2.5 2.5 0 0 1 2.5-2.5h12A2.5 2.5 0 0 1 20.5 8v1.5a2.5 2.5 0 0 0 0 5V16a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 16v-1.5a2.5 2.5 0 0 0 0-5z\"/><path d=\"m14.5 9.5-5 5\"/>","settings":"<path d=\"M4 8h9M17 8h3M4 16h3M11 16h9\"/><circle cx=\"15\" cy=\"8\" r=\"2.2\"/><circle cx=\"9\" cy=\"16\" r=\"2.2\"/>","server":"<rect x=\"4\" y=\"4\" width=\"16\" height=\"7\" rx=\"2.5\"/><rect x=\"4\" y=\"13\" width=\"16\" height=\"7\" rx=\"2.5\"/><path d=\"M8 7.5h.01M8 16.5h.01\"/>","play":"<path d=\"M8 5.6v12.8a1 1 0 0 0 1.5.9l10-6.4a1 1 0 0 0 0-1.7l-10-6.4A1 1 0 0 0 8 5.6z\" fill=\"currentColor\" stroke=\"none\"/>","refresh":"<path d=\"M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9\"/><path d=\"M19.5 4.5V9H15\"/>","undo":"<path d=\"M9 14.5 4.5 10 9 5.5\"/><path d=\"M4.5 10H15a4.5 4.5 0 0 1 0 9h-3\"/>","redo":"<path d=\"m15 14.5 4.5-4.5L15 5.5\"/><path d=\"M19.5 10H9a4.5 4.5 0 0 0 0 9h3\"/>","camera":"<path d=\"M4 9a2.5 2.5 0 0 1 2.5-2.5h1.2L9 4.5h6l1.3 2h1.2A2.5 2.5 0 0 1 20 9v7.5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z\"/><circle cx=\"12\" cy=\"12.8\" r=\"3.3\"/>","search":"<circle cx=\"11\" cy=\"11\" r=\"6.5\"/><path d=\"m16 16 4 4\"/>","sparkles":"<path d=\"M11 3.5c.6 4.2 2.3 5.9 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.6 5.9-2.3 6.5-6.5z\"/><path d=\"M18 15.5c.3 1.7 1 2.4 2.5 2.5-1.5.3-2.2 1-2.5 2.5-.3-1.5-1-2.2-2.5-2.5 1.5-.1 2.2-.8 2.5-2.5z\"/>","branch":"<circle cx=\"7\" cy=\"18\" r=\"2.2\"/><circle cx=\"7\" cy=\"6\" r=\"2.2\"/><circle cx=\"17\" cy=\"7.5\" r=\"2.2\"/><path d=\"M7 8.2v7.6M17 9.7c0 3.6-4 4-8.5 6.5\"/>","pull":"<path d=\"M12 4v11\"/><path d=\"m7.5 10.5 4.5 4.5 4.5-4.5M5 20h14\"/>","push":"<path d=\"M12 15.5V4.5\"/><path d=\"m7.5 9 4.5-4.5L16.5 9M5 20h14\"/>","palette":"<path d=\"M12 20.5a8.5 8.5 0 1 1 8.5-8.5c0 2.2-1.8 3.5-3.8 3.5h-1.6a1.7 1.7 0 0 0-1.3 2.8 1.4 1.4 0 0 1-1.1 2.2z\"/><circle cx=\"8\" cy=\"11\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"11\" cy=\"7.5\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"15.5\" cy=\"8.5\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"/>","braces2":"<path d=\"M14 3.5H8a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.5z\"/><path d=\"M14 3.5v5h5\"/><path d=\"M10.5 12c-1 0-1.5.5-1.5 1.3 0 .9-.4 1.2-1 1.2.6 0 1 .3 1 1.2 0 .8.5 1.3 1.5 1.3M13.5 12c1 0 1.5.5 1.5 1.3 0 .9.4 1.2 1 1.2-.6 0-1 .3-1 1.2 0 .8-.5 1.3-1.5 1.3\"/>","py":"<path d=\"M14 3.5H8a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.5z\"/><path d=\"M14 3.5v5h5\"/><path d=\"M9 17v-4.5h2.2a1.5 1.5 0 0 1 0 3H9\"/>","web":"<path d=\"M14 3.5H8a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.5z\"/><path d=\"M14 3.5v5h5\"/><circle cx=\"12\" cy=\"14.5\" r=\"3\"/><path d=\"M9 14.5h6\"/>","smartphone":"<rect x=\"6.5\" y=\"3\" width=\"11\" height=\"18\" rx=\"3\"/><path d=\"M11 17.5h2\"/>","percent":"<path d=\"M18 6 6 18\"/><circle cx=\"7.5\" cy=\"7.5\" r=\"2.5\"/><circle cx=\"16.5\" cy=\"16.5\" r=\"2.5\"/>","wallet":"<rect x=\"3.5\" y=\"5.5\" width=\"17\" height=\"14\" rx=\"3.5\"/><path d=\"M3.5 9.5h17\"/><circle cx=\"16\" cy=\"14.5\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>","eye":"<path d=\"M2.8 12C4.7 8 8 5.5 12 5.5S19.3 8 21.2 12c-1.9 4-5.2 6.5-9.2 6.5S4.7 16 2.8 12z\"/><circle cx=\"12\" cy=\"12\" r=\"2.8\"/>","alert":"<path d=\"M10.3 4.6 3.5 16.5A2 2 0 0 0 5.2 19.5h13.6a2 2 0 0 0 1.7-3L13.7 4.6a2 2 0 0 0-3.4 0z\"/><path d=\"M12 9.5v3.5M12 16.3h.01\"/>","circle":"<circle cx=\"12\" cy=\"12\" r=\"8.5\"/>","terminal":"<rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"3.5\"/><path d=\"m8 9.5 2.5 2.5L8 14.5M12.5 15h3.5\"/>","lock":"<rect x=\"4.5\" y=\"10.5\" width=\"15\" height=\"10\" rx=\"3\"/><path d=\"M8 10.5V8a4 4 0 0 1 8 0v2.5\"/>","star":"<path d=\"m12 3.8 2.5 5.1 5.6.8-4 3.9 1 5.6L12 16.6l-5.1 2.6 1-5.6-4-3.9 5.6-.8z\"/>","flame":"<path d=\"M12 20.5a6 6 0 0 0 6-6c0-3.5-2.5-5.5-4-9-1 2.5-2 3.5-3.5 4.5C9 8.5 8.5 7.5 8.5 7 6.8 8.7 6 11 6 14.5a6 6 0 0 0 6 6z\"/>","logout":"<path d=\"M14 4.5H7.5a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3H14\"/><path d=\"M10.5 12H20M16.5 8.5 20 12l-3.5 3.5\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5V12l3 2\"/>","shield":"<path d=\"M12 3.5 5 6.2v5.6c0 4.2 2.9 7.3 7 8.7 4.1-1.4 7-4.5 7-8.7V6.2z\"/>","hand":"<path d=\"M8 12.5V6.5a1.5 1.5 0 0 1 3 0v5M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6.5 6.5 0 0 1-6.5 6.5h-.6a5 5 0 0 1-3.8-1.8L3.6 15.5a1.5 1.5 0 0 1 2.2-2L8 15.5\"/>"};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const EFFORTS = [['', 'Instant'], ['minimal', 'Minimal'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'Extra High'], ['max', 'Max'], ['on', 'Thinking']];
// ตัวอย่างงานบนหน้าแชตว่าง: [ไอคอน, ป้าย, ข้อความที่เติมให้] · ผู้ใช้ใหม่กดแล้วพิมพ์ต่อได้ทันที
const SUGGEST = [['pen', 'เขียนโพสต์ขายของ', 'ช่วยเขียนโพสต์ขายของลง Facebook ให้หน่อย ถามข้อมูลสินค้าที่จำเป็นจากฉันก่อนไม่เกิน 3 ข้อ แล้วค่อยเขียนให้ 2 แบบ'], ['globe', 'แปล / เกลาภาษา', 'ช่วยแปลหรือเกลาข้อความให้อ่านเป็นธรรมชาติ ถามก่อนว่าจะแปลจากภาษาอะไรเป็นภาษาอะไร แล้วรอข้อความจากฉัน'], ['clock', 'วางแผนงานสัปดาห์นี้', 'ช่วยวางแผนงานสัปดาห์นี้ให้หน่อย ถามก่อนว่าฉันมีงานอะไรบ้างและมีเวลาวันละกี่ชั่วโมง แล้วจัดตารางให้'], ['code', 'ทำเว็บหน้าเดียว', 'ช่วยทำหน้าเว็บแนะนำตัวแบบหน้าเดียวให้หน่อย ถามชื่อและสิ่งที่อยากใส่จากฉันก่อน แล้วเขียนโค้ด HTML ให้ทั้งไฟล์']]; // Kyber 3.0 งาน 4: แตะแล้วส่งเลย (ผู้ใช้ใหม่ 44% ไม่เคยส่งข้อความแรก) · AI ถามกลับก่อน = ได้คุยต่อหลายข้อความ // หน้าแชตว่าง: 3 อย่าง (ป้ายอังกฤษ · ข้อความที่เติมให้เป็นไทยตามผู้ใช้หลัก)
let me = null, installEvt = null, site = {};
// ข้อความสองภาษาจากหลังบ้าน: แอดมินพิมพ์ "ไทย || English" ในช่องข้อความ (ประกาศ คำอธิบายแพลน บล็อก ฯลฯ) หน้าเว็บเลือกฝั่งตามภาษาที่ตั้ง
// ใช้เฉพาะข้อมูลสาธารณะ ไม่แตะแชตหรือโค้ดของผู้ใช้ (ซึ่งมี || ได้ตามปกติ)
const biLang = v => typeof v === 'string' ? (v.includes(' || ') ? v.split(' || ')[window.LANG === 'en' ? 1 : 0].trim() : v)
  : Array.isArray(v) ? v.map(biLang) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, biLang(x)])) : v;
// ?next= ต้องเป็นเส้นทางในเว็บเราเท่านั้น (กัน open redirect เช่น //evil.com, https://evil.com, /\evil.com)
const safeNext = n => /^\/(?![\/\\])/.test(String(n || '')) && !/[\x00-\x20\\]/.test(n) ? n : '/chat'; // เบราว์เซอร์ตัด tab/newline ออกจาก URL: "/\t/evil" จะกลายเป็น "//evil"
// แถบที่เลื่อนข้างได้ (ซ่อน scrollbar): หมุนล้อเมาส์ = เลื่อนซ้าย-ขวา · เดิมบนคอมเลื่อนไม่ได้เลย (ได้แค่ทัชแพด/จอสัมผัส)
if (typeof document !== 'undefined') document.addEventListener('wheel', e => {
  if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  for (let el = e.target; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth <= el.clientWidth + 1) continue;
    const ox = getComputedStyle(el).overflowX; if (ox !== 'auto' && ox !== 'scroll') continue;
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return; // กล่องที่เลื่อนลงได้: ปล่อยเลื่อนลงตามปกติ
    const max = el.scrollWidth - el.clientWidth; if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
    el.scrollLeft += e.deltaY; e.preventDefault(); return;
  }
}, { passive: false });
async function api(path, opt = {}) {
  if (opt.body && !(opt.body instanceof FormData)) { opt.body = JSON.stringify(opt.body); opt.headers = { 'content-type': 'application/json' }; }
  const pre = !opt.method && !opt.body && window.__pre?.[path]; if (pre) delete window.__pre[path]; // คำขอที่ theme.js เริ่มไว้ตั้งแต่หัวหน้า (ใช้ครั้งเดียว)
  const r = (pre && await pre.catch(() => null)) || await fetch('/api' + path, opt);
  const json = r.headers.get('content-type')?.includes('json'), d = json ? await r.json().catch(() => null) : null;
  if (r.status === 401) { me = null; kcClear(); } // session หมด: ลบแคชแชตในเครื่องด้วย
  if (!r.ok) { // ไม่ใช่ JSON = error จาก Vercel/Cloudflare เอง โชว์รหัสกับต้นข้อความไว้หาสาเหตุ
    const raw = json ? '' : (await r.text().catch(() => '')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    errNote(`API ${opt.method || 'GET'} ${path.split('?')[0]} → ${r.status} ${d?.error || raw || ''}`);
    throw Object.assign(new Error(d?.error || (d?.need2fa ? 'ต้องใช้รหัส 2FA' : `ผิดพลาด (HTTP ${r.status}${raw ? ': ' + raw : ''})`)), { data: d, status: r.status });
  }
  if (/^\/(pricing|plans|settings\/public|status)(\/|\?|$)/.test(path) && (!opt.method || opt.method === 'GET')) return biLang(d);
  return d;
}

// error ล่าสุดในหน้า (แนบไปกับปุ่ม "แจ้งปัญหา" อัตโนมัติ)
if (typeof window !== 'undefined') window.__errs = window.__errs || [];
function errNote(m) { try { window.__errs.push(new Date().toTimeString().slice(0, 8) + ' ' + String(m).slice(0, 240)); if (window.__errs.length > 20) window.__errs.shift(); } catch { /* */ } }
if (typeof window !== 'undefined') addEventListener('error', e => errNote('JS: ' + (e.message || e.error?.message || 'error') + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')));
if (typeof window !== 'undefined') addEventListener('unhandledrejection', e => errNote('Promise: ' + (e.reason?.message || e.reason || '')));
// รูปที่ผู้ใช้แนบในข้อความ (เซิร์ฟเวอร์เก็บไว้แล้วอ้างเป็น ![รูปที่แนบ](/api/img/...)): แสดงเป็นรูปย่อ ไม่แสดงเป็นข้อความดิบ
const ATT_IMG_RE = /\n*!\[รูปที่แนบ\]\((\/api\/img\/\d+\/[\w-]+\.(?:png|jpg))\)/g;
const attImgsOf = s => [...String(s || '').matchAll(ATT_IMG_RE)].map(m => m[1]);
const noAttImgs = s => String(s || '').replace(ATT_IMG_RE, '');
// ---------- Markdown ----------
// แหล่งอ้างอิงของคำตอบที่กำลังวาด { no: { เลข: { title, url } }, hosts: Set ของเว็บที่เปิดจริง } · null = ไม่ทำลิงก์
let CITE = null;
const withCites = (c, draw) => { const was = CITE; CITE = c; try { return draw(); } finally { CITE = was; } };
/** เลขอ้างอิงที่กดเปิดหน้าต้นทางได้ (url กับ title escape แล้ว) · วงเล็บมองไม่เห็นแต่ติดไปตอนคัดลอกและตอนทำ Excel */
// เว็บที่ระบบค้นเจอหรือเปิดอ่านจริงในคำตอบนี้ · ที่อยู่ที่ AI เขียนเองใช้ได้แต่โลโก้ที่เคยเก็บไว้แล้ว: หน้าเว็บที่หลอก AI ให้แอบใส่ข้อมูลลูกค้าในชื่อเว็บ จะได้ไม่มีใครไปเปิดที่อยู่นั้นให้
const citeHas = u => !!CITE?.hosts.has(siteOf(u));
const citeChip = (n, url, title = '') => `<a class="s-c" href="${url}" target="_blank" rel="noopener" title="${title || url}" data-notr>${siteLogo(url, citeHas(url))}<i>[</i>${n}<i>]</i></a>`;
function inline(s) { // s escape แล้ว
  const codes = [], maths = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => `\u0004${maths.push([1, m]) - 1}\u0004`)
    .replace(/(^|[^$\\])\$([^$\s\n][^$\n]*?[^$\s\n]|[^$\s\n\d])\$/g, (all, pre, m) => `${pre}\u0004${maths.push([0, m]) - 1}\u0004`);
  s = s.replace(/!\[[^\]]*\]\((?:https:\/\/kyber\.hypatir\.dev)?\/logo\/([^)\s?]+)[^)\s]*\)/g, (_, h) => siteLogo(h, citeHas(h))); // AI ใส่โลโก้ในคำตอบเอง (ที่อยู่มากับผลค้นเว็บ)
  s = s.replace(/!\[([^\]]*)\]\(((?:\/api\/img\/[\w/.-]+)|(?:data:image\/(?:png|jpeg|webp);base64,[\w+/=]+))\)/g, '<figure class="genfig"><img class="gen" src="$2" alt="$1" loading="lazy"><button type="button" class="img-dl" aria-label="ดาวน์โหลดรูป" title="ดาวน์โหลดรูป">' + ic('download') + '</button></figure>'); // รูปที่ AI สร้าง + ปุ่มดาวน์โหลด (เฉพาะจากเว็บเรา)
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<i>$2</i>').replace(/(^|[\s(])_([^_\s](?:[^_\n]*[^_\s])?)_(?=$|[\s.,;:!?)])/g, '$1<i>$2</i>')
    .replace(/~~([^~]+)~~/g, '<s>$1</s>')
    .replace(/\[(?:\[(\d{1,2})\]|(\d{1,2}))\]\((https?:\/\/[^)\s]+)\)/g, (_, a, b, u) => citeChip(a || b, u))
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener">${citeHas(u) ? siteLogo(u) : ''}${t}</a>`);
  if (CITE) s = s.replace(/\[(\d{1,2})\](?!\(|:?\s*(?:<a |https?:))/g, (all, n) => { const x = CITE.no[n]; return x ? citeChip(n, esc(x.url), esc(x.title || '')) : all; });
  s = s.replace(/\u0004(\d+)\u0004/g, (_, i) => { const [blk, m] = maths[i]; return `<span class="${blk ? 'math-b' : 'math-i'}" data-tex="${m}">${m}</span>`; });
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}
const cells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
const isList = l => /^\s*([-*+]|\d+[.)])\s+/.test(l);
function blocks(text) {
  const L = esc(text).split('\n'); let out = '', i = 0;
  const half = k => k >= L.length - 2 && /^\s*\|\s+[^|]+\|/.test(L[k]) && /^\s*\|?[\s:|-]*$/.test(L[k + 1] || ''); // หัวตารางที่ AI ยังพิมพ์ไม่จบ: วาดเป็นตารางเลย ไม่โชว์ | ดิบ
  while (i < L.length) {
    const l = L[i]; let m;
    if (!l.trim()) { i++; continue; }
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { out += `<div class="h h${m[1].length}">${inline(m[2])}</div>`; i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out += '<hr>'; i++; continue; }
    if (half(i) || (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(L[i + 1] || ''))) {
      const head = cells(l); i += 2; const rows = [];
      while (i < L.length && /^\s*\|/.test(L[i])) { const r = cells(L[i++]); if (r.length > 1 || r[0]) rows.push(r.concat(Array(Math.max(0, head.length - r.length)).fill(''))); }
      out += `<div class="tw"><table><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
      continue;
    }
    if (/^&gt;\s?/.test(l)) { const q = []; while (i < L.length && /^&gt;\s?/.test(L[i])) q.push(L[i++].replace(/^&gt;\s?/, '')); out += CALLOUT_RE.test(q[0] || '') ? calloutHTML(q) : `<blockquote>${blocks_(q)}</blockquote>`; continue; }
    if (isList(l)) {
      const ol = /^\s*\d/.test(l), from = ol ? parseInt(l, 10) : 1, items = []; // ข้อที่เว้นบรรทัดคั่นเป็นคนละรายการ นับต่อจากเลขที่เขียนมา ไม่เริ่ม 1 ใหม่ทุกข้อ
      while (i < L.length && (isList(L[i]) || (/^\s{2,}\S/.test(L[i]) && items.length))) {
        if (isList(L[i]) && !/^\s{2,}/.test(L[i]) && /^\s*\d/.test(L[i]) !== ol) break; // เปลี่ยนชนิดรายการ
        const x = L[i++], sub = /^\s{2,}/.test(x);
        if (isList(x)) items.push(`<li class="${sub ? 'sub' : ''}">${inline(x.replace(/^\s*([-*+]|\d+[.)])\s+/, ''))}</li>`);
        else items[items.length - 1] = items.at(-1).replace(/<\/li>$/, '<br>' + inline(x.trim()) + '</li>');
      }
      out += ol ? `<ol${from > 1 ? ` start="${from}"` : ''}>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`; continue;
    }
    const p = [];
    while (i < L.length && L[i].trim() && !/^(#{1,4}\s|&gt;)/.test(L[i]) && !isList(L[i]) && !/^\s*\|.*\|\s*$/.test(L[i]) && !half(i)) p.push(inline(L[i++]));
    if (!p.length) p.push(inline(L[i++]));
    out += `<p>${p.join('<br>')}</p>`;
  }
  return out;
}
const blocks_ = lines => blocks(lines.join('\n').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"));
// ภาษาที่ # หรือ // ไม่ใช่คอมเมนต์ (สี CSS #fff, การหาร // ของ Python, URL ในคำสั่ง curl)
const NO_HASH = /^(css|s[ac]ss|less|html?|xml|svg|jsx?|tsx?|mjs|javascript|typescript|java|kotlin|swift|go|rust|rs|c|h|cpp|c\+\+|cs|csharp|dart|sql|vue|svelte)$/i, NO_SLASH = /^(bash|sh|shell|zsh|console|powershell|ps1|py|python|ya?ml|toml|ini|env|rb|ruby|sql|dockerfile|make(file)?)$/i;
function hlCode(raw, lang = '') {
  raw = String(raw); const re = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|elif|for|while|switch|case|break|continue|import|export|from|default|async|await|def|class|try|catch|finally|throw|new|typeof|in|of|as|pass|raise|with|yield|true|false|null|undefined|None|True|False|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|JOIN|ON|ORDER|BY|LIMIT)\b|\b(\d+(?:\.\d+)?)\b/g;
  let out = '', last = 0, m;
  while ((m = re.exec(raw))) {
    const hash = m[1]?.[0] === '#', slash = m[1]?.startsWith('//'), was = raw[m.index - 1] || '\n';
    if (hash && (NO_HASH.test(lang) || !/\s/.test(was) || /^#[\da-f]{3,8}\b/i.test(m[0])) || slash && (NO_SLASH.test(lang) || was === ':')) { re.lastIndex = m.index + (hash ? 1 : 2); continue; }
    if (m.index > last) out += esc(raw.slice(last, m.index));
    const cls = m[1] ? 'tk-c' : m[2] ? 'tk-s' : m[3] ? 'tk-k' : 'tk-n';
    out += `<span class="${cls}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(raw.slice(last));
}
// บรรทัดสุดท้ายที่ AI ยังพิมพ์ไม่จบ: ตัวหนา โค้ด และลิงก์ที่ยังไม่ปิด วาดให้เรียบร้อยเลย ไม่โชว์ ** ` ](https:// ดิบแวบขึ้นมา (2**3 และ 2 ** 3 ไม่ใช่ตัวหนา)
function tidyEnd(s) {
  const k = s.lastIndexOf('\n') + 1; let t = s.slice(k);
  if (!/[*`\]]/.test(t) || /``/.test(t) || !(s.split('```').length % 2)) return s; // ในกล่องโค้ดหรือบรรทัดรั้ว: ไม่แตะ
  t = t.replace(/(^|[^!])\[([^\]]+)\]\((?:h[^)\s]*)?$/, '$1$2');
  if (!(t.split('`').length % 2)) t = /`$/.test(t) ? t.slice(0, -1) : /`[^`\s][^`]*$/.test(t) ? t + '`' : t;
  const bare = t.replace(/`[^`]*`/g, c => '_'.repeat(c.length)), m = bare.split('**').length % 2 ? null : bare.match(/(^|[^0-9A-Za-z)\]*])\*\*([^\s*][^*]*)?\*?$/);
  if (m) t = t.slice(0, m.index + m[1].length) + (m[2] ? t.substr(m.index + m[1].length, 2 + m[2].length) + '**' : '');
  return s.slice(0, k) + t;
}
/** ชื่อไฟล์บนบรรทัดเปิดกล่องโค้ด (```csv file=data.csv) · AI บางตัวใส่เครื่องหมายคำพูด หรือชื่อมีเว้นวรรค ("ยอดขาย ธันวาคม.csv") ก็ได้ชื่อเต็ม ไม่มีชื่อ = '' */
const blockFile = info => { const t = /\bfile=(.+)/.exec(info)?.[1] || ''; return /^(["'])(.+?)\1/.exec(t)?.[2].trim() ?? (/^\S+\.\w{1,8}(?=\s|$)/.exec(t) || /^[^\s"'=][^"'=]*?\.[a-z]\w{0,7}(?=\s|$)/i.exec(t) || /^[^\s"'}]*/.exec(t))[0]; };
/** สูตรแบบ \( … \), \[ … \] และ $$ … $$ ที่ขึ้นหลายบรรทัด → $…$ หรือ $$…$$ บรรทัดเดียว (ตัววาดสูตรอ่านทีละบรรทัด) · โค้ดในบรรทัดและวงเล็บที่ไม่ใช่สูตรคงเดิม */
const TEX_LIKE = (c, short) => /\\[a-z]|[=^_+*/<>]|\d\s*-/i.test(c) || (short && /^[\sA-Za-z0-9.,'()-]{1,40}$/.test(c) && !/^\s*\d*\s*$/.test(c)); // short = \( … \) ตัวแปรเดี่ยว ๆ ก็นับ
const oneLineTex = c => { const l = c.split('\n'), quoted = l.length > 1 && l.slice(1).every(x => /^\s*>/.test(x) || !x.trim()); return l.map((x, i) => (quoted && i ? x.replace(/^\s*>/, '') : x)).join(' ').replace(/\s+/g, ' ').trim(); };
const mathLines = t => !/\\[[(]|\$\$/.test(t) ? t : t.replace(/`[^`\n]*`|\\\[((?:(?!\n\s*\n)[\s\S]){1,2000}?)\\\]|\$\$((?:(?!\n\s*\n|\$\$)[\s\S]){1,2000}?)\$\$|\\\(([^\n]{1,400}?)\\\)/g, (m, block, dd, inline) => {
  const c = block ?? dd ?? inline; if (c === undefined || (dd !== undefined && !dd.includes('\n')) || !TEX_LIKE(c, inline !== undefined)) return m;
  return inline !== undefined ? '$' + c.trim() + '$' : '$$' + oneLineTex(c) + '$$';
});
function md(s) {
  s = String(s).replace(/\u2063/g, '').replace(/^[ \t]*[\u200b-\u200d\u2060-\u2064\ufeff][ \t\u200b-\u200d\u2060-\u2064\ufeff]*$/gm, '') // ตัวคั่นและอักขระที่มองไม่เห็น: บรรทัดที่มีแค่นี้เคยกลายเป็นย่อหน้าเปล่า = ช่องว่างใหญ่ใต้ "คิดไป N วินาที"
   .replace(/!\[[^\]]*\]\((?:\/api\/img\/[\w/.-]+|data:image\/[^)]+)\)/g, m => m.replace(/\s*\n\s*/g, ' ')); // รูปที่ alt ขึ้นบรรทัดใหม่ (ข้อความเก่า) ยังแสดงได้
  const parts = tidyEnd(String(s)).split(/```/);
  return parts.map((part, i) => {
    if (!(i % 2)) return blocks(mathLines(part));
    const nl = part.indexOf('\n'), info = nl >= 0 ? part.slice(0, nl).trim() : '', lang = info.split(/\s/)[0];
    const file = blockFile(info); // AI ทำเป็นไฟล์ให้ดาวน์โหลด
    const raw = nl >= 0 ? part.slice(nl + 1) : part;
    if (/^follow-?ups?$/i.test(lang) && !file) return ''; // ปุ่มถามต่อ: หน้าแชตทำปุ่มเอง
    if (lang && !file && !raw.trim() && i < parts.length - 1) return ''; // บล็อกที่ปิดแล้วแต่ไม่มีโค้ด (โมเดลเปิดบล็อก artifact แล้วเปลี่ยนไปเรียกเครื่องมือ): ไม่วาดกล่องเปล่า
    if (/^chart$/i.test(lang) && !file) { const h = chartHTML(raw); if (h) return h; if (i === parts.length - 1 && !(parts.length % 2)) return `<div class="chart ch-wait muted">${ic('pie', 'sm')} กำลังวาดกราฟ…</div>`; }
    if (/^mermaid$/i.test(lang) && !file) return `<div class="mermaid-box"><div class="mermaid">${esc(raw.trim())}</div></div>`;
    const body = /^(json|csv|txt|text|md|markdown)$/i.test(lang) || file ? esc(raw) : hlCode(raw, lang);
    return `<div class="code ${file ? 'file' : ''}"><div class="code-h">${file ? `<span class="fname">${ic('filetext')} ${esc(file)}</span>` : `<span>${esc(lang || 'code')}</span>`}${/^(html|svg|xml)$/i.test(lang) ? `<button class="run-code">${ic('play')} Preview</button>` : ''}${/^html$/i.test(lang) && typeof me !== 'undefined' && me?.plan && !me.plan.artifacts && document.body.dataset.page === 'chat' ? `<button class="art-up" title="${L4('ตั้งแต่แพลน Lite ขึ้นไป: เก็บหน้านี้ไว้ในบัญชี แชร์ลิงก์ และเผยแพร่เป็นเว็บได้', 'From the Lite plan up: keep this page in your account, share its link and publish it as a website')}">${ic('rocket')} <span class="ch-wide">Publish (Lite)</span><span class="ch-slim" aria-hidden="true">Lite</span></button>` : ''}${/^(python|py)$/i.test(lang) && !file && pageName() === 'chat' ? `<button class="run-py">${ic('play')} Run</button>` : ''}<button class="cp-code">Copy</button><button class="dl-code ${file ? 'main' : ''}" data-name="${esc(file || info.match(/\bpath=(\S+)/)?.[1]?.split('/').pop() || '')}" data-code="${esc(lang)}" aria-label="${L4('ดาวน์โหลด', 'Download')}">${ic('download')}${file ? ' <span class="ch-wide">Download</span>' : ''}</button></div><pre tabindex="0"><code>${body}</code></pre></div>`;
  }).join('');
}
// ---------- กล่องเน้น (> [!TIP]) และกราฟจากบล็อก ```chart ----------
const CALLOUT = { tip: ['bulb', 'เคล็ดลับ'], note: ['circle', 'หมายเหตุ'], info: ['circle', 'ข้อมูล'], important: ['star', 'สำคัญ'], warning: ['alert', 'ระวัง'], caution: ['alert', 'ระวัง'], summary: ['sparkles', 'สรุป'], success: ['check', 'เรียบร้อย'] };
const CALLOUT_RE = /^\[!(tip|note|info|important|warning|caution|summary|success)\][ \t]*(.*)$/i;
function calloutHTML(q) {
  const m = q[0].match(CALLOUT_RE), k = m[1].toLowerCase(), [icon, label] = CALLOUT[k];
  const long = m[2].trim().length > 70, title = long ? '' : m[2].trim(), body = long ? [m[2].trim(), ...q.slice(1)] : q.slice(1); // ทั้งย่อหน้าอยู่บรรทัดเดียวกับป้าย = เนื้อความ ไม่ใช่หัวข้อ
  return `<div class="callout co-${k}" role="note"><div class="co-h">${ic(icon, 'sm')}<b>${title ? inline(title) : label}</b></div>${body.some(x => x.trim()) ? `<div class="co-b">${blocks_(body)}</div>` : ''}</div>`;
}
const chNum = (v, unit = '') => { const a = Math.abs(v), s = a >= 1e9 ? (v / 1e9).toLocaleString('th-TH', { maximumFractionDigits: 1 }) + 'B' : a >= 1e6 ? (v / 1e6).toLocaleString('th-TH', { maximumFractionDigits: 1 }) + 'M' : v.toLocaleString('th-TH', { maximumFractionDigits: 2 }); return unit ? (/^[฿$€£¥]$/.test(unit) ? unit + s : s + ' ' + unit) : s; };
function chTicks(lo, hi, n = 4) {
  if (hi === lo) hi = lo + 1;
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw) || raw;
  const a = Math.floor(lo / step) * step, out = []; for (let v = a; v <= hi + step * 1e-9; v += step) out.push(+v.toFixed(10)); if (out.at(-1) < hi) out.push(+(out.at(-1) + step).toFixed(10)); return out;
}
// ข้อมูลจาก AI → รูปแบบเดียว (ตัดของเสีย · ไม่เกิน 6 ชุด 40 หมวด)
function chartData(raw) {
  let o; try { o = JSON.parse(raw); } catch { return null; }
  if (!o || typeof o !== 'object') return null;
  let labels = Array.isArray(o.labels) ? o.labels.map(x => String(x ?? '').slice(0, 40)) : null;
  let series = Array.isArray(o.series) ? o.series : Array.isArray(o.data) ? [{ name: o.name || '', data: o.data }] : null;
  if (!series && Array.isArray(o.values)) series = [{ name: o.name || '', data: o.values }];
  if (!labels || !series) return null;
  labels = labels.slice(0, 40);
  series = series.slice(0, 6).map(s => ({ name: String(s?.name ?? '').slice(0, 40), data: labels.map((_, k) => { const v = Number(Array.isArray(s?.data) ? s.data[k] : NaN); return Number.isFinite(v) ? v : null; }) })).filter(s => s.data.some(v => v != null));
  if (!series.length || !labels.length) return null;
  let type = String(o.type || 'bar').toLowerCase(); if (!['bar', 'line', 'pie'].includes(type)) type = /area|time|trend/.test(type) ? 'line' : 'bar';
  if (type === 'pie' && (series.length > 1 || labels.length > 6 || series[0].data.some(v => v < 0))) type = 'bar'; // พายอ่านยากเมื่อชิ้นเยอะ/ติดลบ
  if (type === 'line' && labels.length < 2) type = 'bar';
  return { type, title: String(o.title || '').slice(0, 120), unit: String(o.unit || '').slice(0, 12), labels, series };
}
function chartHTML(raw) {
  const d = chartData(raw); if (!d) return null;
  const { type, title, unit, labels, series } = d, multi = series.length > 1, col = k => multi || type === 'pie' ? `var(--c${k + 1})` : 'var(--porcelain)', f = v => chNum(v, unit);
  const legend = multi ? `<div class="ch-lg">${series.map((s, k) => `<span><i style="background:${col(k)}"></i>${esc(s.name || 'ชุด ' + (k + 1))}</span>`).join('')}</div>` : '';
  const table = `<details class="ch-tbl"><summary>ดูเป็นตาราง</summary><div class="tw"><table><tr><th></th>${series.map((s, k) => `<th>${esc(s.name || (multi ? 'ชุด ' + (k + 1) : 'ค่า'))}</th>`).join('')}</tr>${labels.map((l, j) => `<tr><td>${esc(l)}</td>${series.map(s => `<td>${s.data[j] == null ? '–' : esc(f(s.data[j]))}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
  let plot = '';
  if (type === 'bar') { // แท่งแนวนอน: ป้ายภาษาไทยยาวได้ ไม่ต้องเอียง
    const all = series.flatMap(s => s.data).filter(v => v != null), lo = Math.min(0, ...all), hi = Math.max(0, ...all), span = hi - lo || 1, z = -lo / span * 100;
    plot = `<div class="ch-bars">${labels.map((l, j) => `<div class="ch-row"><div class="ch-l" title="${esc(l)}">${esc(l)}</div><div class="ch-g">${series.map((s, k) => { const v = s.data[j]; if (v == null) return '<div class="ch-t"></div>'; const w = Math.abs(v) / span * 100, x = v < 0 ? z - w : z; return `<div class="ch-t" title="${esc((multi ? (s.name || '') + ' · ' : '') + l + ': ' + f(v))}"><span class="ch-b${v < 0 ? ' neg' : ''}" style="left:${x.toFixed(2)}%;width:${Math.max(w, .6).toFixed(2)}%;background:${col(k)}"></span><em style="${v < 0 ? `right:${(100 - x).toFixed(2)}%` : `left:${(x + w).toFixed(2)}%`}">${esc(f(v))}</em></div>`; }).join('')}</div></div>`).join('')}</div>`;
  } else if (type === 'line') {
    const W = 400, H = 190, L = 44, R = 12, T = 10, B = 26, all = series.flatMap(s => s.data).filter(v => v != null);
    const tk = chTicks(Math.min(...all, all.every(v => v >= 0) && Math.min(...all) / Math.max(...all) < .5 ? 0 : Math.min(...all)), Math.max(...all)), lo = tk[0], hi = tk.at(-1);
    const X = j => L + (labels.length === 1 ? (W - L - R) / 2 : j * (W - L - R) / (labels.length - 1)), Y = v => T + (hi - v) / (hi - lo || 1) * (H - T - B);
    const every = Math.ceil(labels.length / 7);
    plot = `<svg class="ch-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title || 'กราฟเส้น')}">${multi ? '' : '<defs><linearGradient id="chg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".16"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'}${tk.map(v => `<line class="ch-grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ch-ax" x="${L - 6}" y="${Y(v) + 3.5}" text-anchor="end">${esc(chNum(v))}</text>`).join('')}${labels.map((l, j) => j % every && j !== labels.length - 1 ? '' : `<text class="ch-ax" x="${X(j)}" y="${H - 8}" text-anchor="${j === 0 ? 'start' : j === labels.length - 1 ? 'end' : 'middle'}">${esc(l.length > 12 ? l.slice(0, 11) + '…' : l)}</text>`).join('')}${series.map((s, k) => { const pts = s.data.map((v, j) => v == null ? null : [X(j), Y(v)]); const path = pts.reduce((a, p, j) => p ? a + (pts[j - 1] ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) : a, ''); const area = !multi && pts[0] && pts.every(Boolean) ? `<path class="ch-area" d="${path}L${pts.at(-1)[0].toFixed(1)} ${Y(lo)}L${pts[0][0].toFixed(1)} ${Y(lo)}Z" fill="url(#chg)"/>` : ''; return `${area}<path class="ch-line" d="${path}" stroke="${col(k)}"/>${pts.map((p, j) => p ? `<g class="ch-pt"><circle r="10" cx="${p[0]}" cy="${p[1]}" fill="transparent"/><circle class="ch-dot" r="4" cx="${p[0]}" cy="${p[1]}" fill="${col(k)}"/><title>${esc((multi ? (s.name || '') + ' · ' : '') + labels[j] + ': ' + f(s.data[j]))}</title></g>` : '').join('')}`; }).join('')}${!multi ? (() => { const s = series[0], j = s.data.map((v, j) => v == null ? -1 : j).filter(j => j >= 0).at(-1); return j == null ? '' : `<text class="ch-v" x="${X(j) - 6}" y="${Y(s.data[j]) - 9}" text-anchor="end">${esc(f(s.data[j]))}</text>`; })() : ''}</svg>`;
  } else { // พาย (โดนัท) ไม่เกิน 6 ชิ้น
    const v = series[0].data.map(x => x || 0), sum = v.reduce((a, b) => a + b, 0) || 1, C = 2 * Math.PI * 40; let off = 0;
    plot = `<div class="ch-donut"><svg viewBox="0 0 100 100" role="img" aria-label="${esc(title || 'กราฟวงกลม')}"><g transform="rotate(-90 50 50)">${v.map((x, j) => { const len = x / sum * C, gap = v.filter(Boolean).length > 1 ? Math.min(1.2, len / 2) : 0, s = `<circle class="ch-arc" cx="50" cy="50" r="40" fill="none" stroke="${col(j)}" stroke-width="16" stroke-dasharray="${Math.max(len - gap, 0).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"><title>${esc(labels[j] + ': ' + f(x) + ' (' + Math.round(x / sum * 100) + '%)')}</title></circle>`; off += len; return s; }).join('')}</g></svg><div class="ch-lg col">${labels.map((l, j) => `<span><i style="background:${col(j)}"></i>${esc(l)}<b>${Math.round(v[j] / sum * 100)}%</b>${unit === '%' ? '' : `<small>${esc(f(v[j]))}</small>`}</span>`).join('')}</div></div>`;
  }
  return `<figure class="chart ch-${type}">${title ? `<figcaption>${esc(title)}</figcaption>` : ''}${type === 'pie' ? '' : legend}${plot}${table}</figure>`;
}
// ```followups: คำถามต่อท้ายคำตอบ → ปุ่มกดถามต่อ (หน้าแชตแยกออกไปทำปุ่มเอง ที่อื่นซ่อนบล็อก)
function parseFollow(content, streaming) {
  let s = String(content || ''), qs = [];
  s = s.replace(/\n*```follow-?ups?[ \t]*\n([\s\S]*?)```[ \t]*/gi, (_, b) => { qs = b.split('\n').map(x => x.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '').replace(/^["“]|["”]$/g, '').trim()).filter(x => x && x.length <= 160).slice(0, 4); return ''; });
  const open = s.search(/```follow-?ups?[ \t]*(\n|$)/i);
  if (open >= 0) s = s.slice(0, open); // ยังพิมพ์ไม่จบ/ไม่ปิดบล็อก: ไม่โชว์ครึ่งๆ
  return { text: s.replace(/\s+$/, ''), follows: streaming ? [] : qs };
}
const followHTML = (qs, active = true) => qs?.length ? `<div class="fups"><span class="fups-h">${ic('msg', 'sm')} ถามต่อ</span>${qs.map(q => `<button type="button" data-ask="${esc(q)}" ${active ? '' : 'disabled'}>${esc(q)}${ic('right', 'sm')}</button>`).join('')}</div>` : '';
// คำตอบยาวที่ขึ้นต้นด้วย > [!SUMMARY]: โชว์สรุป แล้วพับรายละเอียด (กดเปิดได้)
const FOLD_MIN = 1400;
function splitSummary(text) {
  const m = String(text).match(/^\s*((?:>[^\n]*\n?)+)\n*/);
  if (!m || !/^>\s*\[!summary\]/i.test(m[1].trim()) || /```/.test(m[1])) return null;
  const rest = text.slice(m[0].length);
  return rest.replace(/\s/g, '').length >= FOLD_MIN ? { head: m[1], rest } : null;
}
// แยกบล็อกคำถามของ AI ให้ใช้ร่วมกันทั้งหน้า Chat และหน้า Code
if (typeof globalThis.parseAsk !== 'function') {
  const ASK_OPT_RE = /^(?:[-*•]|\d+[.)])\s+/;
  globalThis.parseAsk = function (content, streaming) {
    let s = String(content || ''); const asks = [];
    const block = (all, body) => {
      const lines = body.split('\n').map(x => x.trim()).filter(Boolean);
      const q = lines.filter(x => !ASK_OPT_RE.test(x)).join(' ').slice(0, 400);
      const opts = lines.filter(x => ASK_OPT_RE.test(x)).map(x => x.replace(ASK_OPT_RE, '').slice(0, 120)).slice(0, 8);
      if (!q || asks.length >= 4) return all;
      asks.push({ q, opts }); return '';
    };
    s = s.replace(/```ask[ \t]*\n([\s\S]*?)```/g, block);
    const open = s.search(/```ask[ \t]*(\n|$)/);
    if (open >= 0 && !s.slice(open + 6).includes('```')) {
      if (streaming) s = s.slice(0, open);
      else { const rest = s.slice(open).replace(/^```ask[ \t]*\n?/, ''), kept = block(s.slice(open), rest); s = s.slice(0, open) + kept; }
    }
    const i = s.search(/(```(?:json)?\s*)?\{\s*"questions?"\s*:/);
    if (i >= 0) {
      const raw = s.slice(i).replace(/^```(?:json)?\s*/, '').replace(/\s*```\s*$/, '');
      let o; try { o = JSON.parse(raw); } catch { return { text: (streaming ? s.slice(0, i) : s).trim(), asks }; }
      const list = (Array.isArray(o.questions) ? o.questions : [o]).filter(q => q && typeof q.question === 'string');
      const label = x => typeof x === 'string' ? x : x?.label ?? x?.text ?? x?.value ?? x?.title ?? '';
      if (list.length) { for (const q of list) asks.push({ q: q.question, opts: (q.options || q.choices || q.answers || []).map(label).filter(Boolean).slice(0, 8).map(String) }); s = s.slice(0, i); }
    }
    return { text: s.trim(), asks };
  };
}
// ---------- Thinking: กล่องเหตุผลที่ AI คิด (กดเพื่อขยาย) ----------
// ระหว่างคิด: แสดง "กำลังคิด" + เวลาที่นับสด + หัวข้อที่ AI กำลังคิดอยู่ (หัวข้อตัวหนาล่าสุด หรือประโยคล่าสุด) · คิดเสร็จ: "คิดไป N วินาที"
const thinkTopic = s => { const t = String(s || ''), hs = [...t.matchAll(/\*\*([^*\n]{3,90})\*\*/g)]; if (hs.length) return hs.at(-1)[1].trim(); const ls = t.replace(/\*\*/g, '').split(/\n+/).map(x => x.trim()).filter(x => x.length > 3); return (ls.at(-1) || '').slice(-90); };
const thinkLabel = (m, i = 1, n = 1) => {
  if (m.streaming && !m.content) { const tp = thinkTopic(m.thinking); return `<span class="shimmer">กำลังคิด</span>${m.t0 ? `<span class="think-t" data-t0="${m.t0}">${Math.max(0, Math.round((Date.now() - m.t0) / 1000))} วิ</span>` : ''}${tp ? `<span class="think-now">${esc(tp)}</span>` : ''}`; }
  return `คิดไป${m.thinkSec ? ` ${m.thinkSec} วินาที` : 'แล้ว'}${n > 1 ? ` · รอบที่ ${i}/${n}` : ''}`;
};
// ความคิด: หัวข้อตัวหนา = ขั้นตอน (มีจุดนำ) · รายการ - / * = จุด · `โค้ด` = ตัวพิมพ์โค้ด · ที่เหลือคงบรรทัดเดิม
const thinkText = s => esc(s).replace(/`([^`\n]{1,120})`/g, '<code>$1</code>').replace(/^[ \t]*[-*•][ \t]+/gm, '• ')
  .replace(/\*\*([^*\n]+)\*\*/g, '<b class="th-h">$1</b>').replace(/\n*(<b class="th-h">[^<]*<\/b>)\n*/g, '$1').trim(); // หัวข้อเป็นบล็อก: ตัดบรรทัดว่างรอบหัวข้อ (ระยะห่างใช้ CSS)
const thinkHTML = (m, i = 1, n = 1) => m.thinking ? `<details class="think${m.streaming && !m.content ? ' live' : ''}"><summary>${ic('sparkles', 'sm think-ic')}<span class="think-s">${thinkLabel(m, i, n)}</span>${ic('down', 'sm chev')}</summary><div class="think-b">${thinkText(m.thinking)}</div></details>` : '';
// นับวินาทีสดของกล่องที่กำลังคิด (ทุกกล่องในหน้า)
if (typeof document !== 'undefined' && !window.__thinkTick) window.__thinkTick = setInterval(() => { for (const e of document.querySelectorAll('.think-t[data-t0]')) e.textContent = Math.max(0, Math.round((Date.now() - +e.dataset.t0) / 1000)) + ' วิ'; }, 1000);
// บรรทัด "AI กำลังทำงาน" เหนือช่องพิมพ์ (แชต, Code): แถบไฟ + ข้อความ + เวลา · pet = อารมณ์ของมาสคอต (มีเฉพาะในแชต)
// วาดครั้งเดียวแล้วเปลี่ยนเฉพาะข้อความ เพราะถูกเรียกทุกครึ่งวินาทีและภาพต้องขยับต่อเนื่อง
function workLine(el, text, sec, level, pet) {
  if (!el.firstElementChild) { el.innerHTML = `${pet ? DOTS.petHTML('cw-pet', pet, level) : ''}${DOTS.stripHTML(level)}<span class="cw-w"></span><span class="muted"></span>`; DOTS.mount(el); }
  const [strip, pc] = [el.querySelector('.dstrip'), el.querySelector('.cw-pet')], w = el.querySelector('.cw-w'), t = el.lastElementChild;
  if (strip.dataset.v !== level) DOTS.mood(strip, '', level); if (pc && (pc.dataset.m !== pet || pc.dataset.v !== level)) DOTS.mood(pc, pet, level);
  if (el.dataset.w !== text) { el.dataset.w = text; w.textContent = text; }
  t.textContent = `${sec >= 60 ? Math.floor(sec / 60) + ' นาที ' : ''}${sec % 60} วิ`; el.hidden = false;
}
// ---------- งานเบื้องหลัง (src/bg.js): ส่วนที่แชต Code และหน้าแชร์ใช้ร่วมกัน ----------
// [[bg:เลข|ชื่อ]] ในคำตอบ = งานที่ AI เริ่มไว้ · ข้อความที่ขึ้นต้นด้วย BG_RES = ผลของงานที่ระบบส่งกลับให้ AI แยกงานละส่วนด้วย [[bgres:เลข|สถานะ|วินาที|ชื่อ]]
const BG_RES = '[ผลงานเบื้องหลัง]', BG_MARK = /\[\[bg:(\d+)\|([^\]\n]{0,160})\]\]/g;
const BG_ST = { queued: ['clock', 'รอคิว', 'Waiting'], running: ['', 'กำลังทำ', 'Working'], done: ['check', 'เสร็จแล้ว', 'Done'], failed: ['alert', 'ไม่สำเร็จ', 'Failed'], stopped: ['stop', 'หยุดแล้ว', 'Stopped'] };
const bgWord = s => BG_ST[s] ? L4(BG_ST[s][1], BG_ST[s][2]) : L4('งานเบื้องหลัง', 'Background task');
const bgIcon = s => s === 'running' ? '<i class="bgw-dots" aria-hidden="true"></i>' : ic(BG_ST[s]?.[0] || 'layers', 'sm');
const bgTime = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), p = n => String(n).padStart(2, '0'); return `${h ? h + ':' + p(m) : m}:${p(s % 60)}`; };
// เรื่องที่ AI เสนอให้จำ (เลข = เรื่องเดิมที่จะเขียนทับ) แสดงเป็นปุ่มใต้คำตอบ (chat.js: memNotes)
const MEM_ASK = /```remember[ \t]*(\d*)[ \t]*\n([\s\S]*?)```/g, hideAsks = (t, live) => { t = String(t || '').replace(MEM_ASK, '').replace(/```remember[\s\S]*$/, ''); return live ? t.replace(/`{1,3}(?:r(?:e(?:m(?:e(?:m(?:b(?:er?)?)?)?)?)?)?)?$/, '') : t; };
/** เครื่องหมายที่เซิร์ฟเวอร์ใส่ในคำตอบ (การ์ดไฟล์ ความจำ งานเบื้องหลัง เครื่องมือ) ไม่ใช่ข้อความ จึงไม่แสดงดิบ ๆ · live = กำลังพิมพ์: ซ่อนอันที่ยังมาไม่ครบด้วย */
const hideMarks = (t, live) => { t = hideAsks(t, live).replace(/\[([^\]\n]+)\]\((?:sandbox:|\/mnt\/data\/)[^)\n]*\)/g, '$1').replace(/\[\[(?:(?:bg|mem|memdel|tool|uf|art|vid|approve):\d[^\]\n]*|(?:dl|py|gf|qz):[^\]\n]*|adult-consent)\]\]/g, ''); return live ? t.replace(/\[\[(?:(?:bg|mem|memdel|tool|uf|gf|qz|art|dl|py|vid|approve)(?::[^\]\n]*\]?)?|[a-z-]{0,13})$/, '') : t; };
function bgParts(content) {
  const p = String(content || '').split(/^\[\[bgres:(\d+)\|(\w+)\|(\d+)\|([^\]\n]*)\]\]$/m), out = [];
  for (let k = 1; k < p.length; k += 5) {
    let error = '', files = '', cut = false;
    const text = p[k + 4].replace(/^\n/, '').replace(/^Problem: (.*)\n?/, (_, x) => { error = x; return ''; }).replace(/^Changed files: (.*)\n?/, (_, x) => { files = x; return ''; }).replace(/\n…\(cut; background check id=\d+ gives the full result\)/, () => { cut = true; return '…'; }).replace(/^\((?:stopped by the user|no result)\)/, '');
    out.push({ id: +p[k], status: p[k + 1], secs: +p[k + 2], title: p[k + 3], error, files, cut, text: hideMarks(text).trim() });
  }
  return out;
}
const bgBody = x => (x.error ? `<p class="bad">${esc(x.error)}</p>` : '') + (x.files ? `<p class="bgw-f">${ic('filecode', 'sm')}<span>${esc(x.files)}</span></p>` : '') + (x.text ? `<div class="b">${md(hideMarks(x.text))}</div>` : '');
const bgNone = () => `<p>${L4('งานนี้ไม่มีผลเป็นข้อความ', 'This task has no written result.')}</p>`;
/** ข้อความผลงานเบื้องหลัง: งานละแถว แตะเพื่ออ่านผล · cards = ไฟล์ที่งานทำไว้ · shared = หน้าแชร์ (เปิดฉบับเต็มไม่ได้) */
const bgReport = (content, cards = '', shared) => `<div class="msg ai bgrep">${bgParts(content).map(t => `<details class="bgw-r" data-st="${esc(t.status)}"><summary><i>${bgIcon(t.status)}</i><span><b>${esc(t.title)}</b><small>${bgWord(t.status)}${t.secs ? ' · ' + bgTime(t.secs) : ''}</small></span>${ic('down', 'sm')}</summary><div class="bgw-d">${bgBody(t) || bgNone()}${t.cut && !shared ? `<button type="button" class="linkish" data-bgw="${t.id}">${L4('อ่านฉบับเต็ม', 'Read the full result')}</button>` : ''}</div></details>`).join('')}${cards}</div>`;
// กล่องตัวเลือกจากบล็อก ```ask ที่ parseAsk() แยกออกมา
// ตัวเลือกของการ์ดคำถาม: "ชื่อ (Recommended) — คำอธิบาย" → [ชื่อ, คำอธิบาย, แนะนำไหม]
function askOpt(o) {
  let s = String(o).replace(/\*\*/g, '').trim(); const rec = /[(\[]\s*(recommended|แนะนำ)\s*[)\]]/i.test(s); s = s.replace(/\s*[(\[]\s*(recommended|แนะนำ)\s*[)\]]/i, '');
  const m = s.match(/^(.{1,60}?)\s+[—–]\s+(.+)$/) || s.match(/^(.{1,40}?)\s+-\s+(.+)$/) || s.match(/^([^:]{1,40}):\s+(.+)$/);
  return m ? [m[1].trim(), m[2].trim(), rec] : [s, '', rec];
}
function askHTML(asks, active = true) {
  if (!Array.isArray(asks) || !asks.length) return '';
  const dis = active ? '' : 'disabled';
  return `<div class="asks">${asks.map(a => `<div class="ask k4-ask"><div class="ask-top"><span class="ask-tag">${ic('msg', 'sm')}${active ? L4('รอคำตอบจากคุณ', 'Needs your answer') : L4('ตอบแล้ว', 'Answered')}</span><span class="ask-hint">${L4('เลือก 1 ข้อ', 'Pick one')}</span></div><div class="ask-q">${esc(a.q || '')}</div><div class="ask-o" role="radiogroup">${(a.opts || []).map(o => { const [t, d, rec] = askOpt(o); return `<button type="button" role="radio" aria-checked="false" data-askpick="${esc(t)}" ${dis}><i></i><span class="ask-ot"><b>${esc(t)}${rec ? `<em>${L4('แนะนำ', 'Recommended')}</em>` : ''}</b>${d ? `<small>${esc(d)}</small>` : ''}</span></button>`; }).join('')}</div><div class="ask-f"><button type="button" class="ask-l" data-ask="Skip this question and use your best judgment." ${dis}>${L4('ข้าม', 'Skip')}</button><button type="button" class="ask-l" data-askown ${dis}>${L4('พิมพ์เอง', 'Type my own')}</button><button type="button" class="ask-send" data-asksend disabled>${L4('ส่งคำตอบ', 'Send answer')}</button></div></div>`).join('')}</div>`;
}
// การ์ดคำถาม: เลือกตัวเลือกก่อนแล้วกด Send answer · Skip ส่งทันที · Type my own ย้ายไปช่องพิมพ์ · คืนข้อความที่จะส่ง หรือ null
function askAnswer(e) {
  const b = e?.target?.closest?.('button[data-ask], .ask button'); if (!b || b.disabled) return null;
  const card = b.closest('.ask'); if (!card) return b.dataset.ask ?? null;
  if (b.dataset.askpick !== undefined) { card.querySelectorAll('[data-askpick]').forEach(x => x.setAttribute('aria-checked', x === b)); const sb = card.querySelector('[data-asksend]'); if (sb) sb.disabled = false; return null; }
  if (b.dataset.askown !== undefined) { (document.querySelector('#t') || document.querySelector('#ct'))?.focus(); return null; }
  if (b.dataset.asksend !== undefined) return card.querySelector('[data-askpick][aria-checked="true"]')?.dataset.askpick ?? null;
  return b.dataset.ask ?? null;
}
// อัปเดตข้อความ AI ที่กำลังพิมพ์ โดยไม่ปิดกล่อง Thinking ที่ผู้ใช้เปิดไว้
// ความคิดหลายรอบ: thinking คั่นด้วย \u0001 และข้อความมีตัวคั่นมองไม่เห็น \u2063\u2063 ตรงจุดที่ความคิดรอบใหม่เริ่ม → แสดงเป็น Thinking · ข้อความ · Thinking · ข้อความ ตามลำดับจริง
const SEG_MARK = '\u2063\u2063';
const hasSegs = m => !!m.thinking && m.thinking.includes('\u0001');
function segHTML(m, text) {
  const th = String(m.thinking || '').split('\u0001'), parts = String(text || '').split(SEG_MARK), n = Math.max(th.length, parts.length);
  let h = '';
  for (let i = 0; i < n; i++) {
    const body = (parts[i] || '').trim(), last = i === n - 1;
    if (th[i]) h += thinkHTML({ thinking: th[i], streaming: !!m.streaming && last, content: body, thinkSec: i === 0 ? m.thinkSec : 0 }, i + 1, n);
    if (body) h += md(body);
  }
  return h || (m.streaming ? waitHTML(m) : '');
}
function paintStreaming(el, m) {
  const body = hideMarks(typeof stripTools === 'function' ? fenceBare(stripTools(m.content)) : m.content, true); // โหมด Code: ซ่อนบรรทัดคำสั่ง READ/GREP/RUN ระหว่างพิมพ์ด้วย
  if (typeof bgLive === 'function') { bgLive(el, m); memLive(el, m); }
  if (typeof wkPaint === 'function' && wkPaint(el, m, body)) { // เส้นเวลาของขั้นตอน (steps.js)
    if (m.todos?.length && typeof todoHTML === 'function' && el.closest('#cmsgs')) { const td = el.querySelector(':scope > .todos'), h = todoHTML(m); if (td) td.outerHTML = h; else el.querySelector(':scope > .b').insertAdjacentHTML('beforebegin', h); }
    return;
  }
  if (hasSegs(m)) { // คิดหลายรอบ: วาดใหม่ทั้งชุด แต่คงกล่องที่ผู้ใช้เปิดไว้ และตำแหน่งเลื่อนในกล่อง (เดิมหุบเองทุกครั้งที่มีข้อความใหม่)
    const b0 = el.querySelector('.b'), was = [...b0.querySelectorAll('.think')].map(d => ({ open: d.open, top: d.querySelector('.think-b')?.scrollTop || 0 }));
    el.querySelector(':scope > .think')?.remove(); b0.innerHTML = segHTML(m, body);
    [...b0.querySelectorAll('.think')].forEach((d, i) => { if (was[i]?.open) { d.open = true; const tb = d.querySelector('.think-b'); if (tb) tb.scrollTop = was[i].top; } });
    return;
  }
  let th = el.querySelector('.think');
  if (m.thinking && !th) { el.insertAdjacentHTML('afterbegin', thinkHTML(m)); th = el.querySelector('.think'); }
  if (th) {
    const b = th.querySelector('.think-b'), stick = !isAway(b) && b.scrollHeight - b.scrollTop - b.clientHeight < 40;
    b.innerHTML = thinkText(m.thinking); th.querySelector('.think-s').innerHTML = thinkLabel(m); th.classList.toggle('live', !!(m.streaming && !m.content));
    if (stick) toEnd(b);
  }
  if (m.todos?.length && typeof todoHTML === 'function' && el.closest('#cmsgs')) { const td = el.querySelector('.todos'), h = todoHTML(m); if (td) td.outerHTML = h; else el.querySelector('.b').insertAdjacentHTML('beforebegin', h); } // รายการงานสด (โหมด Code)
  if (m.mcps?.length && typeof toolSteps === 'function' && el.closest('#cmsgs')) { // โหมด Code: ขั้นตอนเครื่องมือแบบพับได้ (code.js)
    const ts = el.querySelector('.tsteps'), h = toolSteps(m);
    if (ts) ts.outerHTML = h; else el.querySelector('.b').insertAdjacentHTML('beforebegin', h);
  } else if (m.mcps?.length) {
    let mp = el.querySelector('.mcp-live');
    if (!mp) { el.querySelector('.b').insertAdjacentHTML('beforebegin', '<div class="steps-bar mcp-live" style="cursor:default"></div>'); mp = el.querySelector('.mcp-live'); }
    mp.innerHTML = `${ic('server', 'sm')}<span>${m.mcps.map(x => esc(x.tool)).join(', ')}</span>`;
  }
  el.querySelector('.b').innerHTML = body ? md(body) : m.thinking ? '' : waitHTML(m);
  let dg = el.querySelector('.doing'); // สถานะสดระหว่างรอรอบถัดไป เช่น "รอบที่ 3/6 · อ่าน a.js"
  if (m.doing) { if (!dg) { el.querySelector('.b').insertAdjacentHTML('afterend', '<div class="doing" role="status"></div>'); dg = el.querySelector('.doing'); } dg.textContent = m.doing; } else dg?.remove();
}
// นับเวลาคิด: จากความคิดคำแรก ถึงคำตอบคำแรก
function onStreamEvent(m, d) {
  if (d.step) wkStep(m, d.step);
  if (d.th) { m.thinking = (m.thinking || '') + d.th; m.t0 ||= Date.now(); }
  if (d.cut) m.content = m.content.slice(0, -d.cut); // โมเดลพิมพ์คำเดิมวน: เซิร์ฟเวอร์ตัดท้ายคำตอบออกแล้วให้ตอบใหม่
  if (d.t) { if (m.t0 && !m.thinkSec) m.thinkSec = Math.max(1, Math.round((Date.now() - m.t0) / 1000)); m.content += d.t; if (m.thinking || m.work) m.thinking = (m.thinking || '') + '\u0001'.repeat(d.t.split(SEG_MARK).length - 1); } // รอบคิดใหม่: เซิร์ฟเวอร์คั่นใน thinking ที่บันทึก แต่สตรีมส่งมาแค่ตัวคั่นในข้อความ
}
// ---------- อ่านคำตอบที่เซิร์ฟเวอร์กำลังทำ (แชตและหน้า Code) ----------
// ปิดจอ สลับแอป หรือเน็ตหลุด = สายขาด แต่งานที่เซิร์ฟเวอร์ทำต่อ: รอจนหน้าจอกับเน็ตกลับมา แล้วรับต่อจากเหตุการณ์ที่ค้างไว้ ของที่แสดงอยู่ไม่หาย ไม่เล่นใหม่ ไม่ขึ้น error
// gap = เงียบเกินนี้ทั้งที่เปิดหน้าอยู่ถือว่าสายตาย (เซิร์ฟเวอร์ส่งสัญญาณทุก 15 วินาที) · away, look = กลับมาที่หน้าแล้วเงียบมานานเท่าไร และรออีกเท่าไรก่อนต่อใหม่ · tries = ต่อไม่ได้ติดกันกี่ครั้งจึงบอกผู้ใช้
const LIVE_T = { gap: 45e3, away: 16e3, look: 2500, head: 25e3, tries: 40 };
/** รอ ms หรือจนหน้าจอ/เน็ตกลับมา หรือผู้ใช้กดหยุด */
const liveWake = (ms, signal) => new Promise(ok => {
  const end = () => { clearTimeout(t); document.removeEventListener('visibilitychange', seen); removeEventListener('online', seen); removeEventListener('pageshow', seen); signal?.removeEventListener('abort', end); ok(); }, seen = () => { if (!document.hidden) end(); }, t = setTimeout(end, ms);
  document.addEventListener('visibilitychange', seen); addEventListener('online', seen); addEventListener('pageshow', seen); signal?.addEventListener('abort', end); if (signal?.aborted) end();
});
const netMsg = x => x instanceof TypeError && !x.told ? L4('ส่งไม่ถึงเซิร์ฟเวอร์ เช็กอินเทอร์เน็ตแล้วลองใหม่', 'Could not reach the server. Check your internet and try again.') : x.message;
/**
 * body = คำขอ (resume = ดูคำตอบที่ทำอยู่) · on.data(เหตุการณ์, ของเก่าไหม) · on.open({ age }) ต่อสายได้ · on.wait(true|false) สายขาดกำลังต่อ · on.anew() คำตอบเริ่มใหม่ ให้ล้างของเดิม · on.bad(r) เซิร์ฟเวอร์ไม่รับ ให้โยน error
 * คืน { ended } = จบครบ · { idle, list } = จบไปแล้วตอนไม่อยู่ คำตอบอยู่ใน list (null = ยังไม่มีคำตอบ)
 */
async function liveRead(body, signal, on) {
  let b = body.resume ? { ...body, run: '-' } : body, cid = body.chat_id || null, n = 0, top = -1, run = null, live = false, fails = 0, asked = 0, bad = false, news = 0; // bad: เซิร์ฟเวอร์บอกแล้วว่ารอบนี้ไม่สำเร็จ = จบ ไม่ขอต่อ · news: ได้รอบใหม่กี่ครั้งแล้ว
  for (;;) {
    const ac = new AbortController(), cut = () => ac.abort(); let last = Date.now(), head = false, over = false, late = 0; signal?.addEventListener('abort', cut);
    const back = () => { if (document.hidden || Date.now() - last < LIVE_T.away) return; const at = last; clearTimeout(late); late = setTimeout(() => { if (!over && last === at) ac.abort(); }, LIVE_T.look); };
    const iv = setInterval(() => { if (!document.hidden && (head ? Date.now() - last > LIVE_T.gap : b !== body && Date.now() - last > LIVE_T.head)) ac.abort(); }, 3000); // คำขอแรกที่แนบรูปใหญ่ส่งนานได้ จึงไม่จับเวลา
    document.addEventListener('visibilitychange', back); addEventListener('online', back); addEventListener('pageshow', back);
    try {
      if (signal?.aborted) ac.abort();
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ac.signal, body: JSON.stringify(b) }); last = Date.now();
      if (!r.ok) { if (b.resume && (r.status >= 500 || r.status === 429 || r.status === 408)) throw new TypeError('HTTP ' + r.status); try { await on.bad(r); } catch (x) { x.told = true; throw x; } return { ended: true }; }
      if (b.resume && /json/.test(r.headers.get('content-type') || '')) { // ตัวรันจำรอบนี้ไม่ได้แล้ว: คำตอบอยู่ในแชต
        r.body?.cancel().catch(() => {}); if (body.resume === 'bg') return { idle: true, list: null };
        const list = await api('/chats/' + cid); if (signal?.aborted) ac.abort(); ac.signal.throwIfAborted?.();
        if (Array.isArray(list) && list.at(-1)?.role === 'assistant') return { idle: true, list };
        if (!live || ++asked > 4) return { idle: true, list: null }; throw new TypeError('not saved yet');
      }
      const id = r.headers.get('x-kyber-run'), from = +r.headers.get('x-kyber-from') || 0, len = +r.headers.get('x-kyber-len') || 0;
      if (n && (from !== n || id !== run)) { if (++news > 5) { r.body?.cancel().catch(() => {}); return { ended: false }; } n = 0; top = -1; on.anew?.(); } // คนละรอบ: ล้างของเดิมแล้วรับตั้งแต่ต้น
      run = id; head = live = true; on.wait?.(false); on.open?.({ age: +r.headers.get('x-kyber-age') || 0 });
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', end = false;
      while (!end) {
        const { done, value } = await rd.read(); last = Date.now(); end = done;
        buf += (done ? dec.decode() + '\n\n' : dec.decode(value, { stream: true })).replace(/\r\n/g, '\n'); // ปิดสายโดยเหตุการณ์สุดท้ายไม่มีบรรทัดว่างปิดท้าย: ยังอ่านได้
        let i; while ((i = buf.indexOf('\n\n')) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 2); if (!line.startsWith('data: ')) continue;
          let d; try { d = JSON.parse(line.slice(6)); } catch { continue; } // มาไม่ครบ: ขอใหม่ตอนต่อสาย
          n++; fails = asked = 0; if (d.chat_id) cid = d.chat_id; if (d.error) bad = true;
          try { on.data(d, n <= len); } catch (x) { x.told = true; throw x; }
          if (d.done) { over = true; rd.cancel().catch(() => {}); return { ended: true }; }
        }
      }
      if (bad) return { ended: true }; if (!cid || n <= Math.max(0, top)) return { ended: false }; top = n; // ปิดสายโดยไม่มีเหตุการณ์จบ: ขอต่ออีกครั้ง ไม่มีอะไรเพิ่ม = จบแล้ว
    } catch (x) {
      if (signal?.aborted) throw new DOMException('stopped', 'AbortError');
      if (x.told || x.status && x.status < 500) throw x; if (bad) return { ended: true };
      if (!cid || b === body && !live && !body.resume) throw x instanceof TypeError ? x : new TypeError(x.message); // ยังไม่ได้คำตอบแรก: ผู้เรียกถามเซิร์ฟเวอร์ว่ารับข้อความไปหรือยัง
      const off = document.hidden || !navigator.onLine; on.wait?.(true);
      if (!off && ++fails > LIVE_T.tries) throw Object.assign(new Error(L4('ต่อกลับไม่ได้ตอนนี้ งานยังทำอยู่ที่เซิร์ฟเวอร์ กดลองใหม่เมื่อเน็ตพร้อม', 'Could not reconnect. The work goes on at our server. Try again when you are back online.')), { lost: true });
      await liveWake(off ? 15e3 : asked ? 2000 * asked : Math.min(15e3, 250 * 2 ** Math.min(8, fails)), signal);
    } finally { over = true; clearInterval(iv); clearTimeout(late); signal?.removeEventListener('abort', cut); document.removeEventListener('visibilitychange', back); removeEventListener('online', back); removeEventListener('pageshow', back); }
    b = { resume: true, chat_id: cid, from: n, run: run || '-' };
  }
}
/** กดส่งแล้วปิดจอทันที: สายขาดก่อนได้คำตอบแรก แต่เซิร์ฟเวอร์อาจรับข้อความไปแล้ว · คืน { id, list } ของแชตที่มีข้อความนี้ หรือ null · seen = เลขแชตล่าสุดที่หน้านี้รู้จัก (แชตใหม่) */
async function sentAnyway({ id, pid, text, msgs, seen }, signal) {
  if (!document.hidden && !navigator.onLine) return null;
  while (document.hidden && !signal?.aborted) await liveWake(60e3, signal);
  const old = Math.max(0, ...msgs.map(m => Math.max(+m.id || 0, +m.mid || 0))), start = String(text || '').trim().slice(0, 200); if (!start || !id && seen == null) return null;
  for (let i = 0; i < 4 && !signal?.aborted; i++) {
    if (i) await liveWake(700 * i, signal);
    try {
      const at = id || Math.max(0, ...(await api('/chats' + (pid ? '?project=' + pid : ''))).map(c => +c.id)); if (!id && !(at > seen)) continue;
      const list = await api('/chats/' + at), q = list.filter(m => m.role === 'user').at(-1);
      if (q && +q.id > old && String(q.content).trim().startsWith(start)) return { id: at, list };
    } catch { /* เน็ตยังไม่กลับ: ถามใหม่ */ }
  }
  return null;
}
/** คำตอบเริ่มใหม่จากต้น: ล้างของที่แสดงอยู่ */
function aiAnew(m) { for (const k of Object.keys(m)) if (!['role', 'model', 'streaming', 'perm'].includes(k)) delete m[k]; m.content = ''; }
// คัดลอก: มี html = วางใน Word/Docs ได้หน้าตาเดิม ส่วนแอปแชตได้ข้อความล้วน · clipboard API ใช้ไม่ได้ (เบราว์เซอร์เก่า/ในแอป) ใช้ textarea แทน
async function copy(text, btn, html) {
  let ok = false;
  if (html && window.ClipboardItem) try { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]); ok = true; } catch { /* ไม่รองรับ html: ใช้ข้อความล้วน */ }
  if (!ok) try { await navigator.clipboard.writeText(text); ok = true; } catch { /* ไม่มีสิทธิ์ clipboard */ }
  if (!ok) { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* ไม่รองรับ */ } t.remove(); }
  if (!ok) return toast('คัดลอกไม่ได้ ลองกดค้างที่ข้อความแล้วเลือกคัดลอก', 'bad');
  btn = btn?.closest?.('button') || btn; if (!btn) return;
  const o = btn.innerHTML; btn.innerHTML = ic('check', 'sm') + ' คัดลอกแล้ว'; setTimeout(() => btn.innerHTML = o, 1500);
}

// ---------- การเข้าถึง (a11y): ใส่ชื่อให้ช่องกรอก/ตัวเลือกที่ไม่มีป้าย และทำให้ตารางที่เลื่อนได้โฟกัสด้วยแป้นพิมพ์ ----------
// ใช้ข้อความ label ที่อยู่ก่อนหน้าช่อง (หรือ placeholder) เป็นชื่อ · ทำงานกับทุกหน้า/แผ่นที่วาดทีหลังผ่าน MutationObserver
function a11yFix(root = document) {
  root.querySelectorAll('input:not([type=hidden]):not([aria-label]):not([aria-labelledby]), select:not([aria-label]):not([aria-labelledby]), textarea:not([aria-label]):not([aria-labelledby])').forEach(el => {
    if (el.id && root.querySelector(`label[for="${CSS.escape(el.id)}"]`) || el.closest('label') || el.title) return;
    let l = el.previousElementSibling; while (l && l.tagName !== 'LABEL') l = l.previousElementSibling && l.previousElementSibling.tagName === 'LABEL' ? l.previousElementSibling : null;
    const t = (l?.textContent || el.getAttribute('placeholder') || el.name || '').trim().slice(0, 80);
    if (t) el.setAttribute('aria-label', t);
  });
  root.querySelectorAll('.tw:not([tabindex])').forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'ตาราง เลื่อนได้'); });
}
let a11yT = 0;
if (typeof MutationObserver !== 'undefined') new MutationObserver(() => { clearTimeout(a11yT); a11yT = setTimeout(() => a11yFix(), 120); }).observe(document.documentElement, { childList: true, subtree: true });

// ---------- ส่วนที่ใช้ซ้ำ ----------
// แอป Kyber Harness รุ่นเก่า (0.2.x): ปุ่มเปิดหน้าต่าง "ทำงานในเครื่อง" (ครั้งแรกสร้าง API key ชื่อ Desktop) · รุ่นใหม่ (มี .fs) ทำงานในเครื่องจากแชต/Code ได้เลย จึงไม่ต้องมีปุ่มนี้
const osName = () => /Mac/i.test(navigator.platform) ? 'mac' : /Linux/i.test(navigator.platform) && !/Android/i.test(navigator.userAgent) ? 'linux' : 'win';
const deskLink = (cls = '') => window.astraDesktop && !window.astraDesktop.fs && me ? `<a class="${cls}" href="#" data-desk>${ic('code')}<span>ทำงานในเครื่อง</span></a>` : '';
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-desk]'); if (!b || !window.astraDesktop) return; e.preventDefault();
  try { let k = ''; if (await window.astraDesktop.needKey()) k = (await api('/keys', { method: 'POST', body: { name: 'Desktop' } })).key; await window.astraDesktop.openAgent(k); }
  catch (x) { toast(x.message, 'bad'); }
});
const navL = (h, t, i) => `<a class="l${curl().pathname === h ? ' on' : ''}" href="${h}">${ic(i)}<span>${t}</span></a>`;
// มุมขวาบน: ล็อกอินแล้ว = วงแหวนลิมิต (กดเปิดรายละเอียด) + ยอดเครดิต + ปุ่มบัญชี · ยังไม่ล็อกอิน = Log in + Get started free
const navRight = () => me
  ? `<div class="nav-r"><button type="button" class="nav-lim" aria-label="ลิมิตการใช้งาน">${limHTML(me.usage)}</button><button type="button" class="nav-bell" aria-label="การแจ้งเตือน">${ic('bell')}<i hidden></i></button><a class="nav-wal" href="/plans?topup=1" aria-label="เติมเครดิต (มี ฿${baht(me.balance)})"><span class="w-amt">฿${baht(me.balance)}</span><span class="w-add">${ic('wallet', 'sm')}+<span class="w-t">เติมเงิน</span></span></a><a class="nav-av" href="/account" aria-label="บัญชี ${esc(me.email)}">${esc((me.email || '?')[0].toUpperCase())}</a></div>`
  : curl().pathname === '/login' ? '<div class="nav-r"><a class="btn out sm" href="/">หน้าแรก</a></div>'
  : '<div class="nav-r"><a class="btn out sm nav-login" href="/login">Log in</a><a class="btn blue sm" href="/login">Get started free</a></div>';
// กระดิ่งแจ้งเตือน: โหลดครั้งเดียวต่อ 5 นาที จุดแดง = มีรายการใหม่กว่าที่เปิดดูล่าสุด
let notifs = null, notifAt = 0;
const notifSeen = () => { try { return +localStorage.getItem('notifSeen') || 0; } catch { return 0; } };
async function notifLoad() {
  if (!me) return [];
  if (!notifs || Date.now() - notifAt > 300e3) { notifs = await api('/notifications').catch(() => []); notifAt = Date.now(); }
  const dot = notifs.some(n => n.t > notifSeen()); document.querySelectorAll('.nav-bell i').forEach(i => i.hidden = !dot);
  return notifs;
}
async function notifSheet() {
  const list = await notifLoad(), seen = notifSeen();
  sheet('การแจ้งเตือน', list.length ? list.map(n => `<a class="notif ${n.kind}${n.t > seen ? ' new' : ''}" href="${esc(n.href)}"${n.v ? ` data-upd="${esc(n.v)}"` : ''}><span${n.en ? ' data-notr' : ''}>${esc(n.en ? L4(n.text, n.en) : n.text)}</span><small class="muted">${new Date(n.t).toLocaleString(LOC, { dateStyle: 'medium', timeStyle: 'short' })}</small></a>`).join('') : '<p class="muted">ยังไม่มีการแจ้งเตือน</p>');
  if (UI1) document.querySelectorAll('.notif[data-upd]').forEach(a => a.onclick = e => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); openUpdates([a.dataset.upd], false).then(ok => { if (!ok) go(a.href); }, () => go(a.href)); }); // แตะประกาศในกระดิ่ง: เปิดหน้าต่างเดิมอีกครั้ง
  try { localStorage.setItem('notifSeen', Date.now()); } catch { /* ไม่มีที่เก็บ */ }
  document.querySelectorAll('.nav-bell i').forEach(i => i.hidden = true);
}
const cfToken = () => document.querySelector('[name=cf-turnstile-response]')?.value || ''; // โทเคน Turnstile ที่วิดเจ็ตใส่ในฟอร์ม
// สลับภาษา ไทย / English (โหลดหน้าใหม่เพื่อใช้ภาษาใหม่ทั้งหน้า)
const langSeg = () => `<div class="seg langseg" role="group" aria-label="Language" data-notr><button type="button" data-lang="th" class="${window.LANG === 'en' ? '' : 'on'}">ไทย</button><button type="button" data-lang="en" class="${window.LANG === 'en' ? 'on' : ''}">English</button></div>`;
// แทน onclick=/onsubmit= ใน HTML (CSP ห้ามสคริปต์ inline): data-reload = โหลดหน้าใหม่ · data-select = เลือกข้อความในช่อง · data-nosubmit = ฟอร์มไม่ส่งเอง
document.addEventListener('click', e => { if (e.target.closest?.('[data-reload]')) location.reload(); else if (e.target.matches?.('input[data-select],textarea[data-select]')) e.target.select(); });
document.addEventListener('submit', e => { if (e.target.matches?.('form[data-nosubmit]')) e.preventDefault(); }, true);
document.addEventListener('click', e => { const b = e.target.closest?.('[data-lang="th"], [data-lang="en"]'); if (!b || b.dataset.lang === (window.LANG || 'th')) return; try { localStorage.setItem('lang', b.dataset.lang); } catch { /* ไม่มีที่เก็บ */ } location.reload(); });
// ทางลัดในแถบข้าง (UI 2.5): ของที่ลูกค้าหาไม่เจอเดิมซ่อนอยู่ในตั้งค่า ยกขึ้นมาไว้แถวเดียวกัน · onChat = หน้าแชตเปิดแผ่นในหน้าเดียว
const sideQuick = (onChat = false) => {
  const it = (tag, attrs, icon, t, sub = '') => `<${tag} class="qn" ${attrs}>${icon[0] === '<' ? icon : ic(icon, 'sm')}<span>${t}</span>${sub ? `<small${tag === 'button' && attrs.includes('spc') ? ' id="spcN"' : ''}>${sub}</small>` : ''}</${tag}>`;
  return `<nav class="side-qn" aria-label="ทางลัด">
    ${onChat ? it('button', 'type="button" id="spc"', 'folder', 'Workspace', 'เครื่องมือ + โฟลเดอร์') : it('a', 'href="/chat?open=spaces"', 'folder', 'Workspace')}
    ${me?.plan?.artifacts ? (onChat ? it('button', 'type="button" id="arts"', '<svg class="ic sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/></svg>', 'Artifacts') : it('a', 'href="/chat?open=arts"', 'code', 'Artifacts')) : ''}
    ${me ? `<${onChat ? 'button type="button" id="bms"' : 'a href="/chat?open=saved"'} class="qn"><svg class="ic sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v17l-6-4-6 4z"/></svg><span>Bookmarks</span></${onChat ? 'button' : 'a'}>` : ''}
    ${window.astraDesktop ? deskLink('qn') : ''}
  </nav>`;
};
// การ์ดโปรไฟล์ในเมนูข้าง: วงกลมตัวอักษร + อีเมล + แพลน (กดไปหน้าบัญชี)
// แถบข้างเดียวกับหน้าแชตทุกหน้า: จอกว้างแสดงค้างไว้ · มือถือเป็นลิ้นชักจากปุ่มเมนู
// ล็อกอินแล้ว = สลับ Chat / Code, แชตใหม่, แชตล่าสุด, แถวผู้ใช้ (เมนูบัญชี + ตั้งค่า) · ยังไม่ล็อกอิน = ลิงก์หน้าสาธารณะ + เข้าสู่ระบบ
// หน้าสาธารณะชุด Kyber 4.0: คนที่ยังไม่ล็อกอินได้แถบประกาศ + แถบเมนูลอย (k5Top) · คนล็อกอินแล้วยังได้เมนูข้างแบบแชตเหมือนเดิม · ต้องตรงกับรายชื่อ data-page ใน style.css
const K4_PAGES = ['home', 'pricing', 'login', 'developers', 'coding', 'blog', 'status', 'terms', 'security', 'support', 'gallery', 'notfound', 'share', 'plans', 'try'];
const nav = () => {
  if (UI1) return me ? V1.nav() : V1.head({ here: location.pathname });
  if (!me && K4_PAGES.includes(document.body.dataset.page)) { let pr = ''; try { pr = localStorage.getItem('k5p') || ''; } catch { /* ไม่มีที่เก็บ */ } return k5Top(pr, false, location.pathname); }
  const path = curl().pathname, inCode = path.startsWith('/code');
  const body = me ? `<div class="mode-seg" role="group" aria-label="Mode"><a href="/chat" class="${inCode ? '' : path === '/chat' ? 'on' : ''}">${ic('msg', 'sm')}<span>Chat</span></a><a href="/code" class="${inCode ? 'on' : ''}">${ic('code', 'sm')}<span>Code</span></a><a href="/dex" aria-label="Dex" data-dex-mode>${ic('sparkles', 'sm')}<span>Dex</span></a></div>
    <a class="side-new" href="${inCode ? '/code' : '/chat'}">${ic('plus', 'sm')}<span>${inCode ? L4('โปรเจกต์ใหม่', 'New project') : L4('แชตใหม่', 'New chat')}</span></a>
    ${inCode ? '' : sideQuick(false)}
    <div class="side-sec"><span>${inCode ? L4('โปรเจกต์', 'Projects') : L4('แชต', 'Chats')}</span></div>
    <div class="nav-recents" data-kind="${inCode ? 'code' : 'chat'}"><p class="muted">Loading…</p></div>
    <button type="button" class="side-user" data-acct aria-haspopup="menu" aria-expanded="false" title="${esc(me.email)}"><span class="av sm">${esc((me.email || 'A')[0].toUpperCase())}</span><span class="su-t"><b>${esc(me.email.split('@')[0])}</b><small>${esc(me.plan?.name || '')}</small></span>${ic('gear', 'sm')}</button>`
    : `${navL('/', 'Home', 'sparkles')}${navL('/pricing', 'Pricing', 'tag')}${navL('/plans', 'Plans', 'layers')}${navL('/developers', 'API', 'braces')}${window.astraDesktop ? '' : navL('/#download', 'Desktop app', 'download')}${navL('/blog', 'Blog', 'news')}${navL('/status', 'Status', 'activity')}
    <span class="sp"></span>${langSeg()}<a class="btn out" href="/login">Log in</a><a class="btn blue" href="/login">Get started free</a>`;
  return `<nav class="nav"><div class="nav-top"><button class="nav-btn" type="button" aria-label="Menu" aria-expanded="false">${ic('menu')}</button><a class="logo" href="/">Kyber<span class="v25">4.0</span></a>${navRight()}</div>
  <div class="nav-scrim"></div><div class="nav-panel"><div class="nav-head"><a class="logo" href="/">Kyber<span class="v25">4.0</span></a><button class="nav-btn nav-x" type="button" aria-label="Close menu">${ic('x')}</button></div>
  ${body}</div></nav>`;
};
// แชตล่าสุด / โปรเจกต์ในแถบข้างของหน้าอื่น (โหลดครั้งเดียวต่อ 60 วินาที)
const nFiles = n => L4(`${n} ไฟล์`, `${n} file${+n === 1 ? '' : 's'}`); // จำนวนไฟล์ของโปรเจกต์ (แถบข้าง, หน้า Code, แผ่นรายการโปรเจกต์)
let sideCache = {};
async function navRecents() {
  const box = document.querySelector('.nav-recents'); if (!box || !me) return;
  const kind = box.dataset.kind, hit = sideCache[kind];
  const rows = hit && Date.now() - hit.at < 60e3 ? hit.rows : await api(kind === 'code' ? '/projects' : '/chats').catch(() => null);
  if (rows) sideCache[kind] = { at: Date.now(), rows };
  if (!document.body.contains(box)) return;
  const clean = t => esc(String(t || '').replace(/^\p{Extended_Pictographic}️?\s*/u, ''));
  box.innerHTML = !rows ? '<p class="muted">Could not load</p>'
    : kind === 'code' ? (rows.slice(0, 15).map(p => `<a class="l" href="/code?p=${p.id}">${ic('code', 'sm')}<span>${clean(p.name)}</span></a>`).join('') || `<p class="muted">${L4('ยังไม่มีโปรเจกต์', 'No projects yet')}</p>`)
    : (rows.filter(c => !c.folder_id).sort((a, b) => (b.pinned || 0) - (a.pinned || 0)).slice(0, 15).map(c => `<a class="l" href="/chat?id=${c.id}">${ic(c.pinned ? 'star' : 'msg', c.pinned ? 'sm bm-on' : 'sm')}<span>${clean(c.title)}</span></a>`).join('') || `<p class="muted">${L4('ยังไม่มีแชต', 'No chats yet')}</p>`);
}
// เมนูบัญชี (แถวผู้ใช้ล่างแถบข้าง ทุกหน้า): ลิมิต, ตั้งค่า, แพลน, เติมเงิน, ติดต่อ, หลังบ้าน, ออกจากระบบ
function acctMenu(btn, host) {
  if (UI1) return V1.account(btn);
  const old = host?.querySelector('.acct-pop');
  if (old) { old.remove(); btn?.setAttribute('aria-expanded', 'false'); return; }
  const u = me.usage || {}, bar = (label, v) => `<div class="ap-bar"><span>${label}</span><span>${Math.round(v || 0)}%</span><i><b style="width:${Math.min(100, Math.max(2, v || 0))}%"></b></i></div>`;
  const pop = document.createElement('div'); pop.className = 'acct-pop'; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', 'Account menu');
  pop.innerHTML = `<div class="ap-head"><div class="ap-who"><span>${esc(me.email)}</span><em>${esc(me.plan?.name || '')}</em></div>${limRounds(u).map(r => bar(limName(r.k), r.pct)).join('')}</div>
    <button type="button" role="menuitem" data-ap="settings">${ic('settings')}<span>Settings</span></button>
    <a role="menuitem" href="/plans">${ic('layers')}<span>Plans &amp; upgrade</span></a>
    <a role="menuitem" href="/pricing">${ic('tag')}<span>Pricing (ราคาต่อโมเดล)</span></a>
    ${window.astraDesktop ? '' : `<a role="menuitem" href="/#download">${ic('download')}<span>Desktop app</span></a>`}
    <a role="menuitem" href="/developers">${ic('braces')}<span>API สำหรับนักพัฒนา</span></a>
    <a role="menuitem" href="/plans?topup=1">${ic('wallet')}<span>Top up</span><small>฿${baht(me.balance)}</small></a>
    <hr>
    <a role="menuitem" href="${FB_PAGE}" target="_blank" rel="noopener">${ic('msg')}<span>แชตกับแอดมิน (Facebook)</span></a>
    <button type="button" role="menuitem" data-ap="bug">${ic('alert')}<span>แจ้งปัญหา / บั๊ก</span></button>
    <a role="menuitem" href="/support">${ic('mail')}<span>Contact &amp; support</span></a>
    ${['admin', 'support', 'viewer'].includes(me.role) ? `<a role="menuitem" href="/admin">${ic('dash')}<span>Admin</span></a>` : ''}
    <button type="button" role="menuitem" data-ap="out" class="ap-out">${ic('logout')}<span>Log out</span></button>`;
  host.append(pop); btn?.setAttribute('aria-expanded', 'true'); pop.querySelector('[role=menuitem]')?.focus();
  const close = () => { pop.remove(); btn?.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', outside, true); };
  const outside = e => { if (!pop.contains(e.target) && !btn?.contains(e.target)) close(); };
  setTimeout(() => document.addEventListener('click', outside, true));
  pop.onkeydown = e => { if (e.key === 'Escape') { close(); btn?.focus(); } };
  pop.onclick = async e => {
    const it = e.target.closest('[role=menuitem]'); if (!it) return;
    close();
    if (it.dataset.ap === 'settings') { e.preventDefault(); settingsSheet(); }
    if (it.dataset.ap === 'bug') { e.preventDefault(); bugSheet(); }
    if (it.dataset.ap === 'out') { e.preventDefault(); await signOut(); }
  };
}
// ตั้งค่า (ทุกหน้า): แพลน, เติมเงิน, ลิมิต, บัญชี, แชต (ถังขยะ/ข้อความที่บันทึก), นักพัฒนา, แอปคอม, ช่วยเหลือ, ภาษา
// ตั้งค่า → Connectors / Skills / Plugins: โค้ดหน้านี้โหลดเมื่อเปิดครั้งแรก (ไม่ทำให้ทุกหน้าหนักขึ้น)
let connJs = null;
function openConnectors(tab, view) {
  connJs ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/connectors-ui.js'; s.onload = ok; s.onerror = () => { connJs = null; no(new Error('โหลดไม่สำเร็จ ลองใหม่')); }; document.head.append(s); });
  return connJs.then(() => window.connectorsPage(tab, view)).catch(x => toast(x.message, 'bad'));
}
const SET_TABS = [['gen', 'General'], ['look', 'Appearance'], ['ai', 'AI'], ['agent', 'Agent']]; // Agent = ค่าตั้งของ Agent ในแอปคอม (เก็บต่อเครื่อง) จึงโชว์เฉพาะในแอปคอม
let setJs = null;
function settingsSheet(tab = 'gen') {
  const tabs = SET_TABS.filter(([k]) => k !== 'agent' || window.astraDesktop?.agent);
  const row = (href, icon, t, d = '') => `<a class="opt" href="${href}"><span class="opt-t">${ic(icon)}${t}</span>${d ? `<span class="opt-d">${d}</span>` : ''}</a>`;
  const btn = (k, icon, t, d = '') => `<button type="button" class="opt" data-k="${k}"><span class="opt-t">${ic(icon)}${t}</span>${d ? `<span class="opt-d">${d}</span>` : ''}</button>`;
  const onChat = typeof binSheet === 'function'; // หน้าแชตเปิดถังขยะ/ข้อความที่บันทึกได้ทันที · หน้าอื่นพาไปเปิดที่หน้าแชต
  sheet('Settings', `<div class="seg set-tabs" role="tablist" aria-label="Settings">${tabs.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === 'gen'}" class="${k === 'gen' ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="set-pane" data-pane="more" hidden></div>
  <div class="sheet-form set-sheet" data-pane="gen">
    ${row('/dex', 'sparkles', 'OpenDex', 'Your AI team: plan, split work across helpers, build and watch your sites')}
    <h4>Plan &amp; usage</h4>
    ${row('/plans', 'layers', 'Plan · ' + esc(me.plan?.name || ''), 'ดูหรือเปลี่ยนแพลน')}
    ${row('/pricing', 'tag', 'Pricing', 'ราคาต่อ token ของทุกโมเดล + เครื่องคิดเลข')}
    ${row('/plans?topup=1', 'wallet', 'Top up · ฿' + baht(me.balance), 'PromptPay · for models outside your plan and when the limit is full')}
    ${btn('lim', 'clock', 'Usage limits', 'Monthly limit')}
    <h4>Account</h4>
    ${row('/account', 'user', 'Account &amp; security', 'Profile, 2FA, passkeys, memory')}
    <h4>Chats</h4>
    ${onChat ? btn('bin', 'trash', 'Archive &amp; trash', 'Deleted chats can be restored for 30 days') : row('/chat?open=bin', 'trash', 'Archive &amp; trash', 'Deleted chats can be restored for 30 days')}
    ${onChat ? btn('arts', 'code', 'Artifacts', 'หน้าเว็บที่ AI สร้างในแชตของคุณ') : row('/chat?open=arts', 'code', 'Artifacts', 'หน้าเว็บที่ AI สร้างในแชตของคุณ')}
    ${onChat ? btn('saved', 'book', 'Saved messages', 'คำตอบที่คุณบันทึกไว้') : row('/chat?open=saved', 'book', 'Saved messages', 'คำตอบที่คุณบันทึกไว้')}
    <h4>Connectors &amp; tools</h4>
    ${btn('mem', 'bulb', L4('ความจำ', 'Memory'), L4('สิ่งที่ AI จำเกี่ยวกับคุณและใช้ในทุกแชต แก้หรือลบได้', 'What the AI knows about you and uses in every chat. Edit or delete it here.'))}
    ${btn('tools', 'wrench', L4('เครื่องมือของฉัน', 'My tools'), L4('บอกว่าอยากได้เครื่องมืออะไร AI เขียน ลอง แล้วเรียกใช้เองได้ในทุกแชต', 'Say which tool you need. The AI writes it, tests it and can use it in every chat.'))}
    ${btn('conn', 'layers', 'Connectors · Skills · Plugins', 'เชื่อม Google, Notion, GitHub และอื่น ๆ ให้ AI ใช้ได้ในทุกแชต')}
    <h4>Developers &amp; apps</h4>
    ${row('/developers', 'braces', 'Developer API', 'API key และวิธีเรียกใช้แบบ OpenAI')}
    ${row('/arena', 'compare', 'Arena', 'Ask once, compare answers from 2-3 models side by side')}
    ${row('/tiktok', 'play', 'TikTok Auto (Beta)', 'Post product clips to TikTok automatically: AI captions, product basket, schedules')}
    ${window.astraDesktop ? '' : row('/#download', 'download', 'Desktop app', 'Windows · Linux: let the AI work with files on your computer')}
    <h4>Help</h4>
    <a class="opt" href="${FB_PAGE}" target="_blank" rel="noopener"><span class="opt-t">${ic('msg')}แชตกับแอดมิน (Facebook)</span><span class="opt-d">ตอบเร็วที่สุด</span></a>
    ${row('/support', 'mail', 'Contact &amp; support')}
    ${row('/pricing', 'tag', 'Pricing', 'Model prices per 1M tokens')}
    ${row('/blog?c=1', 'sparkles', 'What’s new')}
    ${row('/blog', 'news', 'Blog')}
    ${row('/status', 'activity', 'System status')}
    <h4>Language</h4>${langSeg()}
  </div>`, (d, close) => {
    d.querySelector('.sheet').classList.add('set-wide');
    const gen = d.querySelector('[data-pane=gen]'), more = d.querySelector('[data-pane=more]');
    const show = async k => { // แท็บอื่นโหลดโค้ดเมื่อเปิดครั้งแรก (ไม่ทำให้ทุกหน้าหนักขึ้น)
      d.querySelectorAll('.set-tabs button').forEach(b => { const on = b.dataset.tab === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      gen.hidden = k !== 'gen'; more.hidden = k === 'gen'; if (k === 'gen') return;
      more.dataset.tab = k; more.innerHTML = '<p class="muted">Loading…</p>';
      setJs ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/settings-ui.js'; s.onload = ok; s.onerror = () => { setJs = null; no(new Error('โหลดไม่สำเร็จ ลองใหม่')); }; document.head.append(s); });
      try { await setJs; if (more.dataset.tab === k && more.isConnected) window.settingsTab(k, more, close); } catch (x) { more.innerHTML = `<p class="muted">${esc(x.message)}</p>`; }
    };
    d.querySelector('.set-tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); };
    if (tabs.some(([k]) => k === tab) && tab !== 'gen') show(tab);
    d.querySelectorAll('a.opt').forEach(a => a.addEventListener('click', close));
    d.querySelector('[data-k=lim]').onclick = () => { close(); limitSheet(); };
    d.querySelector('[data-k=conn]').onclick = () => { close(); openConnectors(); }; d.querySelector('[data-k=tools]').onclick = () => { close(); openTools(); }; d.querySelector('[data-k=mem]').onclick = memorySheet;
    if (onChat) { d.querySelector('[data-k=bin]').onclick = () => { close(); binSheet(); }; d.querySelector('[data-k=saved]').onclick = () => { close(); bookmarksSheet(); }; d.querySelector('[data-k=arts]').onclick = () => { close(); artsSheet(); }; }
  });
}
document.addEventListener('click', e => { const b = e.target.closest?.('.nav [data-acct]'); if (!b || !me) return; e.stopPropagation(); acctMenu(b, b.closest('.nav-panel')); });
// เมนูข้าง: มือถือกดปุ่มเมนูเปิด/ปิดลิ้นชัก
document.addEventListener('click', e => {
  if (e.target.closest?.('.nav-lim') && me) return UI1 ? V1.ring(e.target.closest('.nav-lim')) : limitSheet();
  if (e.target.closest?.('.nav-bell') && me) return notifSheet();
  const n = e.target.closest?.('.nav'); if (!n) return;
  const open = e.target.closest('.nav-btn:not(.nav-x)') ? !n.classList.contains('open') : false;
  if (e.target.closest('.nav-btn, .nav-scrim, .nav-panel a')) { n.classList.toggle('open', open); n.querySelector('.nav-btn')?.setAttribute('aria-expanded', open); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelector('.nav.open')?.classList.remove('open'); });
// วาดซ้ำหน้าเดิม (เช่น สลับสกุลเงิน): ไม่เล่นแอนิเมชันเข้าหน้าซ้ำ และคงตำแหน่งที่เลื่อนอยู่
// ภาพเคลื่อนไหวประจำหน้า (เส้นบาง วนเงียบ ๆ · ลดการเคลื่อนไหว = ภาพนิ่งสถานะเสร็จ) · CSS: .k4-fig ใน style.css
const K4FIG = {
  dev: `<rect class="fr" x="20" y="24" width="240" height="152" rx="14"/><path class="fr" d="M20 54h240"/><circle class="dt" cx="40" cy="39" r="3"/><circle class="dt" cx="52" cy="39" r="3"/><circle class="dt" cx="64" cy="39" r="3"/><text class="ty" x="38" y="84">$ curl /v1/chat</text><rect class="ln l1" x="38" y="100" width="186" height="6" rx="3"/><rect class="ln l2" x="38" y="120" width="142" height="6" rx="3"/><rect class="ln l3" x="38" y="140" width="98" height="6" rx="3"/>`,
  lock: `<path class="fr" d="M16 124h78"/><circle class="in d1" cx="16" cy="124" r="3.5"/><circle class="in d2" cx="16" cy="124" r="3.5"/><circle class="in d3" cx="16" cy="124" r="3.5"/><path class="sh" d="M116 96V76a24 24 0 0 1 48 0v20"/><rect class="bd" x="96" y="96" width="88" height="68" rx="14"/><circle class="kh" cx="140" cy="124" r="5"/><path class="kh" d="M140 129v12"/><path class="ok" d="M214 118l10 10 20-22" pathLength="1"/>`,
  pulse: `<path class="fr" d="M10 100h76l12-36 18 72 14-52 8 16h132"/><path class="bt" d="M10 100h76l12-36 18 72 14-52 8 16h132" pathLength="1"/>`,
  meter: `<defs><clipPath id="k4mL"><rect x="14" y="60" width="126" height="80"/></clipPath><clipPath id="k4mR"><rect x="140" y="60" width="126" height="80"/></clipPath></defs><g clip-path="url(#k4mL)"><g class="tk dim">${Array.from({ length: 16 }, (_, i) => `<rect x="${-26 + i * 20}" y="96" width="8" height="8" rx="2"/>`).join('')}</g></g><g clip-path="url(#k4mR)"><g class="tk">${Array.from({ length: 16 }, (_, i) => `<rect x="${-26 + i * 20}" y="96" width="8" height="8" rx="2"/>`).join('')}</g></g><path class="gt" d="M140 66v68"/><rect class="fr" x="14" y="160" width="252" height="6" rx="3"/><rect class="fill" x="14" y="160" width="252" height="6" rx="3"/>`,
  talk: `<g class="b1"><rect class="fr" x="20" y="34" width="168" height="52" rx="18"/><rect class="ln" x="40" y="52" width="112" height="6" rx="3"/><rect class="ln" x="40" y="66" width="70" height="6" rx="3"/></g><g class="b2"><rect class="sol" x="92" y="112" width="168" height="52" rx="18"/><g class="dots"><circle cx="160" cy="138" r="4"/><circle cx="176" cy="138" r="4"/><circle cx="192" cy="138" r="4"/></g><g class="ans"><rect x="112" y="130" width="120" height="6" rx="3"/><rect x="112" y="144" width="76" height="6" rx="3"/></g></g>`,
  frames: `${[24, 100, 176].map((x, i) => `<g class="c c${i + 1}"><rect class="${i === 1 ? 'bd' : 'fr'}" x="${x}" y="${i === 1 ? 44 : 60}" width="80" height="100" rx="12"/><circle class="dt" cx="${x + 40}" cy="${i === 1 ? 82 : 98}" r="13"/><rect class="ln" x="${x + 14}" y="${i === 1 ? 112 : 128}" width="52" height="5" rx="2.5"/><rect class="ln" x="${x + 14}" y="${i === 1 ? 124 : 140}" width="34" height="5" rx="2.5"/></g>`).join('')}`,
  page: `<rect class="fr" x="66" y="20" width="148" height="160" rx="14"/><rect class="hd" x="84" y="42" width="84" height="9" rx="4.5"/>${[66, 84, 102, 120, 138].map((y, i) => `<rect class="ln l${i + 1}" x="84" y="${y}" width="${[112, 104, 112, 96, 60][i]}" height="5" rx="2.5"/>`).join('')}`,
  site: `<rect class="fr" x="20" y="24" width="240" height="152" rx="14"/><path class="fr" d="M20 54h240"/><circle class="dt" cx="40" cy="39" r="3"/><circle class="dt" cx="52" cy="39" r="3"/><rect class="fr" x="76" y="32" width="120" height="14" rx="7"/><rect class="hd b1" x="38" y="70" width="110" height="10" rx="5"/><rect class="ln b2" x="38" y="90" width="150" height="5" rx="2.5"/><rect class="sol b3" x="38" y="108" width="56" height="18" rx="9"/><rect class="fr b4" x="38" y="138" width="96" height="24" rx="8"/><rect class="fr b5" x="146" y="138" width="96" height="24" rx="8"/>`,
  wave: `${[26, 54, 84, 40, 96, 62, 110, 48, 78, 34, 58].map((h, i) => `<rect class="wv" style="animation-delay:${-i * .17}s" x="${37 + i * 20}" y="${100 - h / 2}" width="6" height="${h}" rx="3"/>`).join('')}`,
  scan: `<rect class="fr" x="20" y="36" width="92" height="128" rx="12"/>${[58, 74, 90, 106, 122].map((y, i) => `<rect class="ln st" x="34" y="${y}" width="${[52, 64, 44, 64, 36][i]}" height="5" rx="2.5"/>`).join('')}<path class="sc" d="M14 44h104"/><path class="fr" d="M126 100h22m-7-7 7 7-7 7"/><rect class="fr" x="162" y="52" width="100" height="96" rx="10"/><path class="fr" d="M162 84h100M162 116h100M204 52v96"/>${[0, 1, 2].map(r => `<rect class="ln cl r${r + 1}" x="172" y="${65 + r * 32}" width="22" height="6" rx="3"/><rect class="ln cl r${r + 1}" x="214" y="${65 + r * 32}" width="36" height="6" rx="3"/>`).join('')}`,
  swap: `<rect class="fr" x="18" y="40" width="104" height="120" rx="14"/><text class="gl" x="36" y="78">ก</text>${[96, 112, 128].map((y, i) => `<rect class="ln st" x="36" y="${y}" width="${[68, 56, 40][i]}" height="5" rx="2.5"/>`).join('')}<path class="fr" d="M130 100h20m-7-7 7 7-7 7"/><rect class="bd" x="158" y="40" width="104" height="120" rx="14"/><text class="gl g2" x="176" y="78">A</text>${[96, 112, 128].map((y, i) => `<rect class="ln l${i + 1}" x="176" y="${y}" width="${[68, 56, 40][i]}" height="5" rx="2.5"/>`).join('')}`,
};
const k4Fig = n => `<svg class="k4-fig f-${n}" viewBox="0 0 280 200" aria-hidden="true">${K4FIG[n]}</svg>`;
const page = html => { const again = !!app.querySelector('.view'), y = scrollY; app.innerHTML = `<div class="view${again ? ' still' : ''}${html.startsWith('<nav class="nav"') ? ' with-side' : ''}">${html}</div>`; navRecents(); if (app.querySelector('.k5-nav')) k5TopBind(); if (app.querySelector(UI1 ? '.k4' : '.k4-apph')) k4Bind(); if (UI1) V1.after(); if (again) scrollTo(0, y); let seen = 0; try { seen = +localStorage.getItem('clSeen') || 0; } catch { /* ไม่มีที่เก็บ */ } if (site?.cl_latest > seen) app.querySelector('#clnav')?.classList.add('dot'); if (me) notifLoad(); };

// หลอดแพ็กเหมา Token / ยอดเฉพาะโมเดล: เหลือเท่าไร ใช้ไปเท่าไร เฉลี่ยวันละเท่าไร พอใช้อีกกี่วัน (หน้าบัญชี + ป๊อปอัปลิมิต)
const tokFmt = n => n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString() + 'M' : n >= 1e3 ? Math.round(n / 1e3).toLocaleString() + 'K' : String(Math.round(n || 0));
function packMeter(c) {
  const tok = c.tokens_total > 0, total = tok ? c.tokens_total : c.amount, left = tok ? c.tokens : c.left, used = Math.max(0, total - left);
  const f = n => tok ? tokFmt(n) + ' token' : '฿' + (Math.round(n * 100) / 100).toLocaleString();
  const pct = total > 0 ? Math.max(0, Math.min(100, left / total * 100)) : 0, now = Date.now(), DAY = 864e5;
  const daysIn = Math.max(1, (now - (c.created_at || now)) / DAY), perDay = used / daysIn, daysLeft = Math.max(0, Math.ceil((c.expires_at - now) / DAY));
  const lasts = perDay > 0 ? left / perDay : Infinity;
  const fore = !(used > 0) ? 'ยังไม่ได้ใช้' : `ใช้เฉลี่ยวันละ ~${f(perDay)} · ${lasts >= daysLeft ? `พอใช้จนแพ็กหมดอายุ` : `ถ้าใช้แบบนี้ <b>พออีก ~${Math.max(1, Math.floor(lasts))} วัน</b>`}`;
  const exp = new Date(c.expires_at).toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
  return `<div class="pk-head"><b>${ic('tag', 'sm')} ${c.pack ? 'แพ็ก ' + esc(c.pack) : 'ยอดเฉพาะโมเดล'}</b><span class="muted">หมด ${exp} · อีก ${daysLeft} วัน</span></div>
    <div class="pk-num"><b>${tok ? tokFmt(left) : '฿' + (Math.round(left * 100) / 100).toLocaleString()}</b><span>${tok ? 'token ' : ''}เหลือ จาก ${f(total)}</span></div>
    <div class="pk-bar${pct < 15 ? ' low' : ''}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}" aria-label="แพ็กเหลือ ${Math.round(pct)}%"><i style="width:${pct.toFixed(1)}%"></i></div>
    <div class="pk-row"><span>ใช้ไป ${f(used)} (${Math.round(100 - pct)}%)</span><span>เหลือ ${Math.round(pct)}%</span></div>
    <div class="muted pk-note">${fore}<br>ใช้กับ ${esc(c.names)} · หักจากแพ็กก่อนลิมิตแพลนและเครดิต</div>`;
}
// รอบลิมิตที่แพลนนี้ใช้จริง เรียงสั้นไปยาว (เซิร์ฟเวอร์บอก use4h/use7d) · limMost = รอบที่ตัดสินว่าใช้ต่อได้ไหม: เต็มหลายรอบ = รอบที่จบช้าสุด ไม่งั้นรอบที่ใช้ไปมากสุด
const limRounds = u => [u?.use4h !== false && { k: 'h4', pct: +u?.pct4h || 0, reset: u?.reset4h, left: u?.req?.left4 }, u?.use7d && { k: 'w7', pct: +u.pct7d || 0, reset: u.reset7d }, { k: 'mo', pct: +u?.pctWeek || 0, reset: u?.resetWeek, left: u?.req?.left }].filter(Boolean);
const limMost = u => { const r = limRounds(u), f = r.filter(x => x.pct >= 100); return f.length ? f.reduce((a, b) => (b.reset || 0) >= (a.reset || 0) ? b : a) : r.reduce((a, b) => b.pct >= a.pct ? b : a); };
const limName = k => ({ h4: L4('รอบ 4 ชม.', '4-hour window'), w7: L4('รอบสัปดาห์', 'Weekly window'), mo: L4('รอบเดือน', 'Monthly window') })[k];
// รอบย่อยของแพลน เป็นประโยคเดียว (ก่อนจ่ายเงิน และหน้าบัญชี)
const capsLine = c => !c ? '' : [c.h4 && L4(`ใช้ได้ไม่เกิน ${c.h4}% ของลิมิตแพลนในแต่ละรอบ 4 ชั่วโมง`, `up to ${c.h4}% of the plan limit in each 4-hour window`), c.d7 && L4(`${c.h4 ? '' : 'ใช้ได้'}ไม่เกิน ${c.d7}%${c.h4 ? '' : ' ของลิมิตแพลน'} ในแต่ละสัปดาห์`, `up to ${c.d7}%${c.h4 ? '' : ' of the plan limit'} in each week`)].filter(Boolean).join(L4(' และ', ' and '));
const capsFrom = c => c?.from > Date.now() ? L4(' (เริ่มกับยอดที่ชำระตั้งแต่ 1 ม.ค. 2570)', ' (for payments made from 1 Jan 2027)') : '';
// บรรทัดสั้นบนแถบเลือกแพลน: จอเล็กต้องไม่ดันปุ่มจ่ายรายปีไปอยู่หลังแคปซูล (ข้อความเต็มอยู่ในรายการแพลนและหน้าจ่ายเงิน)
const capsShort = p => { const c = p?.caps; if (!(p?.price > 0) || p.req) return ''; if (!c) return L4('ไม่มีรอบ 4 ชั่วโมงหรือรอบสัปดาห์', 'No 4-hour or weekly window'); const l = [c.h4 && L4(`${c.h4}% ต่อ 4 ชั่วโมง`, `${c.h4}% per 4 hours`), c.d7 && L4(`${c.d7}% ต่อสัปดาห์`, `${c.d7}% per week`)].filter(Boolean).join(L4(' และ ', ' and ')); return L4('ใช้ลิมิตได้ ', 'Limit: up to ') + l + (c.from > Date.now() ? L4(' (ชำระตั้งแต่ 1 ม.ค.)', ' (paid from 1 Jan)') : ''); };
const capsPlan = p => !(p?.price > 0) || p.req ? '' : p.caps ? capsLine(p.caps).replace(/^u/, 'U') + capsFrom(p.caps) : L4('ใช้ลิมิตทั้งก้อนได้เลย ไม่มีรอบ 4 ชั่วโมงหรือรอบสัปดาห์', 'Use the whole limit whenever you like, with no 4-hour or weekly window');
const L4 = (th, en) => window.LANG === 'en' ? en : th; // ข้อความ 4.0 เขียนสองภาษาตรงนี้ ไม่ผ่านพจนานุกรม
const FAQ = [
  [L4('ใช้ฟรีได้ไหม', 'Is there a free plan?'), L4('สมัครไม่เสียเงิน แต่จะใช้ AI ได้ต้องมีแพลนหรือเติมเครดิตไว้ เติมเท่าที่จะใช้ก็ได้ ไม่ต้องซื้อแพลน', 'Signing up is free. To use the AI you need a plan or some credit. You can top up a small amount without buying a plan.')],
  ['ลิมิตนับยังไง', L4('แต่ละแพลนมีลิมิตรายเดือน แสดงเป็น % บนหน้าแชต เริ่มนับเมื่อส่งข้อความแรกและรีเซ็ตทุก 30 วัน ถ้าลิมิตเดือนเต็มก่อน ต่ออายุแพลนแล้วเริ่มรอบใหม่ได้ทันที', 'Each plan has a monthly limit, shown as a percentage in chat. It starts with your first message and resets every 30 days. If you use up the month early, renewing starts a new one right away.')],
  [L4('ทำไมบางแพลนมีรอบ 4 ชั่วโมงและรอบสัปดาห์', 'Why do some plans have 4-hour and weekly windows?'), L4('เพื่อให้ลิมิตอยู่กับคุณตลอดเดือน และไม่หมดไปกับงานชิ้นเดียว ลิมิตรวมของเดือนเท่าเดิม แพลน Plus และ Pro ใช้ได้ไม่เกิน 20% ของลิมิตแพลนในแต่ละรอบ 4 ชั่วโมง และไม่เกิน 50% ในแต่ละสัปดาห์ แพลน Max 7 วันมีเฉพาะรอบ 4 ชั่วโมง (20%) แพลน Max และ Max x5 มีเฉพาะรอบสัปดาห์ (50%) แพลน Go, Lite, Team และ Eternal ไม่มีรอบย่อย รอบไหนเต็ม หน้าแชตจะบอกเวลาที่ใช้ต่อได้ หรือใช้เครดิตต่อได้ทันที เริ่มกับยอดที่ชำระตั้งแต่ 1 มกราคม 2027 ยอดที่ชำระก่อนหน้านั้นใช้แบบเดิมจนครบเวลาที่ซื้อไว้', 'So your limit lasts the whole month instead of going to one job. The monthly total stays the same. Plus and Pro allow up to 20% of the plan limit in each 4-hour window and up to 50% in each week. Max 7 days has only the 4-hour window (20%). Max and Max x5 have only the weekly window (50%). Go, Lite, Team and Eternal have neither. When a window is full, chat shows when you can continue, or you can keep going with credit right away. This applies to payments made from 1 January 2027. Time you paid for earlier keeps the old rule until it ends.')],
  ['ทำไมแต่ละโมเดลใช้ลิมิตไม่เท่ากัน', 'โมเดลที่เก่งกว่ามีต้นทุนสูงกว่า จึงกิน % เร็วกว่า DeepSeek ใช้ได้เยอะที่สุด'],
  ['Instant / Low / High / Max คืออะไร', 'คือระดับความคิดของ AI: Instant ตอบทันทีไม่คิดก่อน ส่วน Low, High และ Max ให้ AI คิดก่อนตอบ ยิ่งสูงยิ่งตอบโจทย์ยากได้ดี แต่ช้ากว่าและใช้ลิมิตมากกว่า'],
  ['จ่ายเงินยังไง', 'เลือกแพลน (รายเดือน 30 วัน หรือรายปี 365 วัน) แล้วสแกน QR PromptPay อัปโหลดสลิป ระบบตรวจสลิปอัตโนมัติและเปิดแพลนให้ทันที (หรือแอดมินตรวจให้) หรือจ่ายจากเครดิตที่มีก็ได้'],
  ['แนบไฟล์อะไรได้บ้าง', 'โค้ดและไฟล์ข้อความแทบทุกชนิด, PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx) และรูป (เฉพาะโมเดลที่อ่านรูปได้) ครั้งละไม่เกิน 5 ไฟล์ ไฟล์ยาวจะใช้ลิมิตมากขึ้น และ PDF ที่เป็นภาพสแกนอ่านไม่ได้'],
  ['ต้องลงแอปไหม', 'ไม่ต้อง ใช้บนเว็บได้เลย · ถ้าอยากได้แอป มีให้โหลดสำหรับ Android, Windows และ Linux ในหน้าแรก'],
];
const installHTML = () => `<div class="grid">
  <div class="tile"><div style="font:600 19px var(--display)">iPhone / iPad</div><div class="muted">เปิดใน Safari → กดปุ่มแชร์ (สี่เหลี่ยมมีลูกศรขึ้น) → "เพิ่มไปยังหน้าจอโฮม"</div></div>
  <div class="tile"><div style="font:600 19px var(--display)">Android</div><div class="muted">โหลดแอป Kyber (ไฟล์ .apk) แล้วเปิดไฟล์เพื่อติดตั้ง · มีแจ้งเตือน พิมพ์ด้วยเสียง และแชร์ไฟล์เข้า Kyber</div><a class="btn blue sm" href="/download/android" style="margin-top:8px">${ic('download', 'sm')} ${L4('ดาวน์โหลดสำหรับ Android', 'Download for Android')}</a>
  ${installEvt ? `<button class="btn blue sm" id="install" style="margin-top:8px">${L4('ติดตั้งเลย', 'Install now')}</button>` : ''}</div></div>`;
function bindInstall() {
  const b = $('#install'); if (!b) return;
  b.onclick = async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; b.remove(); };
}

// ---------- หน้าแรก ----------
// งานจริงจากโมเดลบน Kyber ที่โชว์บนหน้าแรก: HTML ที่โมเดลตอบมาเก็บเป็น public/showcase/<file>.txt ห้ามแก้เนื้อไฟล์ · เปิดผ่าน /showcase/<file> (sandbox) · ว่าง = แสดงการ์ดตัวอย่างโค้ดแทน
// { file, model, prompt, alt_th, alt_en, tokens, secs }
const SHOWCASE = [
  { file: 'pelican-1', model: 'ChatGPT 6.3 Astra', prompt: 'Create a single self-contained HTML file with a beautiful animated 3D pelican riding a bicycle, built with Three.js. …', alt_th: 'นกกระทุง 3 มิติปั่นจักรยาน เขียนโดย ChatGPT 6.3 Astra', alt_en: '3D pelican riding a bicycle, written by ChatGPT 6.3 Astra', tokens: 30873, secs: 565 },
];
// แถบประกาศ + แถบเมนูลอยของ Kyber 4.0 (หน้าแรก และหน้า pricing) · home = อยู่หน้าแรก (ลิงก์เลื่อนในหน้า)
function k5Top(price, home, here) {
  if (UI1) return V1.head({ here: here || location.pathname, home });
  if (price) try { localStorage.setItem('k5p', price); } catch { /* ไม่มีที่เก็บ */ }
  const lk = (h, t) => `<a href="${h}"${here === h ? ' class="on" aria-current="page"' : ''}>${t}</a>`;
  const links = lk('/pricing', 'Pricing') + lk('/plans', 'Plans') + lk('/developers', 'API') + lk('/blog', 'Blog') + lk('/status', 'Status');
  const light = document.documentElement.dataset.theme === 'light';
  const tools = `${langSeg()}<div class="seg k5-theme" role="group" aria-label="Theme"><button type="button" data-k5t="light" class="${light ? 'on' : ''}">Light</button><button type="button" data-k5t="dark" class="${light ? '' : 'on'}">Dark</button></div>`;
  return `<div class="k5-bar"><span>${L4('Kyber 4.0 มาแล้ว', 'Kyber 4.0 is here.')}${price ? ' ' + L4(`แพลนเริ่ม ${price} ต่อเดือน`, `Plans from ${price} a month.`) : ''}</span><a href="${home ? '#plans" data-go' : '/plans"'}>See plans →</a></div>
    <header class="k5-nav"><div class="k5-wrap"><a class="k5-logo" href="/"><svg viewBox="100 110 300 292" aria-hidden="true"><g stroke="currentColor" stroke-width="58" fill="none"><line x1="143" y1="120" x2="143" y2="392"/><line x1="126" y1="316" x2="322" y2="120"/><line x1="216" y1="236" x2="350" y2="392"/></g></svg>Kyber</a>
      <nav class="k5-links">${links}</nav><div class="k5-tools">${tools}${me ? '<a class="btn blue" href="/chat">Open Chat</a>' : `<a class="btn out k5-in" href="/login">Log in</a><a class="btn blue" href="${home ? '#start" data-go' : '/#start"'}>Try it now</a>`}
      <button type="button" class="k5-burger" aria-label="Menu" aria-expanded="false"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 6h14M2 12h14"/></svg></button></div></div>
      <div class="k5-sheet" hidden><div class="k5-wrap">${links}${me ? '<a href="/account">My account</a>' : '<a href="/login">Log in</a>'}<div class="k5-row">${tools}</div></div></div></header>`;
}
function k5TopBind() {
  const bg = $('.k5-burger'), sh = $('.k5-sheet'); if (bg) bg.onclick = () => { sh.hidden = !sh.hidden; bg.setAttribute('aria-expanded', String(!sh.hidden)); };
  app.querySelectorAll('[data-k5t]').forEach(b => b.onclick = () => { try { localStorage.setItem('theme', b.dataset.k5t); } catch { /* ไม่มีที่เก็บ */ } window.applyTheme?.(); app.querySelectorAll('[data-k5t]').forEach(x => x.classList.toggle('on', x.dataset.k5t === b.dataset.k5t)); });
}
// ---------- Kyber 4.0 · หน้าสาธารณะ (หน้าแรก / pricing / plans) ตามดีไซน์ design/mockups/kyber-4 ----------
// ทุกอย่างอยู่ใต้ .k4 (style.css ส่วน "K4 shared") · ไอคอนและภาพวาดมาจาก public/k4art.js (โหลดเฉพาะ home/pricing/plans.html)
// ราคา ลิมิต ตัวคูณ และรายชื่อโมเดล มาจาก API เดิมทั้งหมด (/plans, /pricing) ห้ามใส่ตัวเลขเอง
const k4i = (id, cls = 'icon') => `<svg class="${cls}" aria-hidden="true"><use href="#k4-${id}"/></svg>`;
const k4Art = k => UI1 && !['defs', 'desk'].includes(k) ? '' : window.K4ART?.[k] || ''; // V1 ไม่ใช้ภาพวิวของธีม 4.0
// โหลดภาพและไอคอน 4.0 เมื่อหน้าแรกที่เปิดไม่ได้โหลดไว้ (เช่น เข้าจาก /status แล้วกดมาหน้าแรก)
const k4Need = () => window.K4ART ? Promise.resolve() : new Promise(r => { const s = document.createElement('script'); s.src = '/k4art.js'; s.onload = s.onerror = r; document.head.appendChild(s); });
// วิดีโอและรูป (studio.js): เปิดขายแล้ว หรือแอดมินลองก่อนเปิด · หน้าตาเดิมไม่มีโหมดนี้ในแชต
const mediaIn = () => !!UI1 && (site?.studio_on === '1' || me?.role === 'admin');
let v1Load = null; const v1Need = () => window.V1P ? Promise.resolve() : v1Load ||= new Promise(r => { const s = document.createElement('script'); s.src = '/v1pages.js'; s.onload = r; s.onerror = () => { v1Load = null; r(); }; document.head.appendChild(s); }); // หน้าแรกและหน้าเข้าสู่ระบบของ V1
const k4Pub = () => !me && !!window.K4ART;
const pubFoot = () => k4Pub() ? '' : footer();
const pubPage = (here, html) => { if (!k4Pub()) return page((me ? appNav(here) : nav()) + html); page(`<div class="k4 k4-page k4-pubh">${k4Head({ here })}</div>${html}<div class="k4 k4-pubf">${k4Foot()}</div>`); k4Bind(); };
// แถบหัวของหน้าที่ล็อกอินแล้ว · ยังโหลด k4art.js ไม่ได้ก็ใช้แถบเดิม
const appNav = here => UI1 ? (me ? V1.nav(here) : V1.head({ here })) : me && window.K4ART ? `<div class="k4 k4-page k4-pubh k4-apph">${k4Head({ here, app: true })}</div>` : nav();
const K4_LOGO = { ChatGPT: 'openai', Claude: 'claude', Gemini: 'gemini', DeepSeek: 'deepseek' };
const k4Fam = n => ['ChatGPT', 'Claude', 'Gemini', 'DeepSeek', 'Grok'].find(k => String(n || '').startsWith(k)) || 'Other';
const k4Logo = n => { const f = K4_LOGO[k4Fam(n)]; return f ? k4i(f, 'k-logo ' + f) : k4Fam(n) === 'Grok' ? `<svg class="k-logo grok" viewBox="0 0 24 24" aria-hidden="true">${VENDOR_SVG.x}</svg>` : k4i('other'); };
const k4NoDl = () => !!(window.astraDesktop || window.Capacitor?.isNativePlatform?.()); // ในแอปคอม/แอปมือถือ: ไม่ชวนดาวน์โหลดแอป
// แถบหัวของหน้าสาธารณะ 4.0 · home = อยู่หน้าแรก (ลิงก์เลื่อนในหน้า) · here = path ของหน้านี้ (ไฮไลต์เมนู)
function k4Head({ here = '', home = false } = {}) {
  if (UI1) return k4Art('defs') + (me && !home ? V1.nav(here) : V1.head({ here, home }));
  const a = (h, t) => `<a href="${h}"${here === h ? ' aria-current="page"' : ''}>${t}</a>`, dark = document.documentElement.dataset.theme === 'dark';
  if (me && arguments[0]?.app) { // ล็อกอินแล้ว (บัญชี แพลน ช่วยเหลือ API): ตาม billing.html / account.html
    const pct = Math.round(limMost(me.usage).pct), nm = esc(me.email.split('@')[0]), av = esc((me.email || 'A')[0].toUpperCase());
    return `${k4Art('defs')}<header class="site-head"><div class="k-wrap head-inner">
    <a class="brand" href="/chat" aria-label="Kyber">${k4i('mark', 'k-logo mark')}Kyber</a>
    <nav aria-label="Main" id="k4Nav">${a('/chat', 'Chat')}${a('/code', 'Code')}${a('/dex', 'OpenDex')}${a('/plans', 'Plans and top-up')}${a('/developers', 'API')}${a('/account', 'Account')}<span class="k4-navx">${a('/support', 'Support')}</span><span class="k4-navx">${langSeg()}</span></nav>
    <div class="head-actions"><button type="button" class="k-icon-btn k-switch" id="k4Theme" aria-label="${dark ? 'Use light theme' : 'Use dark theme'}">${k4i('moon', 'icon moon')}${k4i('sun', 'icon sun')}</button><button type="button" class="k-icon-btn nav-bell" aria-label="Notifications">${ic('bell')}<i hidden></i></button><span class="separator"></span>
      <button type="button" class="limit-chip nav-lim" aria-label="Limit used ${pct} percent"><span class="ring" style="--p:${pct}"></span>Limit ${pct}%</button>
      <a class="me-chip" href="/account"${here === '/account' ? ' aria-current="page"' : ''} title="${esc(me.email)}"><span class="avatar" aria-hidden="true">${av}</span><span>${nm}<small>${esc(me.plan?.name || '')}</small></span></a>
      <button type="button" class="k-icon-btn k-switch" id="k4NavToggle" aria-controls="k4Nav" aria-expanded="false" aria-label="Open navigation">${k4i('menu', 'icon menu')}${k4i('close', 'icon close')}</button></div></div></header>`;
  }
  const links = a(home ? '#features' : '/#features', 'Features') + (k4NoDl() ? '' : a(home ? '#download' : '/#download', 'Desktop')) + a('/plans', 'Plans') + a('/pricing', 'Pricing') + a('/developers', 'API');
  const acct = me ? '<a class="login" href="/account">My account</a>' : '<a class="login" href="/login">Log in</a>';
  const go = me ? `<a class="k-btn primary small" href="/chat">Open Chat ${k4i('up-right')}</a>` : `<a class="k-btn primary small" href="${home ? '#start" data-go' : '/#start"'}>Try it now ${k4i('up-right')}</a>`;
  return `${k4Art('defs')}<header class="site-head"><div class="k-wrap head-inner">
    <a class="brand" href="/" aria-label="Kyber home">${k4i('mark', 'k-logo mark')}Kyber</a>
    <nav aria-label="Main" id="k4Nav">${links}<span class="k4-navx">${acct}</span><span class="k4-navx">${langSeg()}</span></nav>
    <div class="head-actions"><span class="k4-langw">${langSeg()}</span><button type="button" class="k-icon-btn k-switch" id="k4Theme" aria-label="${dark ? 'Use light theme' : 'Use dark theme'}">${k4i('moon', 'icon moon')}${k4i('sun', 'icon sun')}</button><span class="separator"></span>${acct}${go}
      <button type="button" class="k-icon-btn k-switch" id="k4NavToggle" aria-controls="k4Nav" aria-expanded="false" aria-label="Open navigation">${k4i('menu', 'icon menu')}${k4i('close', 'icon close')}</button></div></div></header>`;
}
const k4Foot = () => `<footer class="k-wrap k4-foot"><div class="footer-top"><a class="brand" href="/" aria-label="Kyber home">${k4i('mark', 'k-logo mark')}Kyber</a>
  <nav aria-label="Footer">${[['/#features', 'ทำอะไรได้บ้าง', 'Features'], ...(k4NoDl() ? [] : [['/#download', 'แอปบนคอม', 'Download']]), ['/try', 'ดูงานจริง', 'Real jobs'], ['/plans', 'แพลน', 'Plans'], ...(site?.studio_on === '1' ? [['/studio', 'วิดีโอและรูป', 'Videos and pictures']] : []), ['/pricing', 'ราคาโมเดล', 'API pricing'], ['/coding', 'ใช้เขียนโค้ด', 'Coding tools'], ['/developers', 'คู่มือ API', 'API docs'], ['/blog', 'บล็อก', 'Blog'], ['/status', 'สถานะระบบ', 'Status'], ['/support', 'ติดต่อ', 'Contact'], ['/security', 'ความปลอดภัย', 'Security'], ['/terms', 'ข้อกำหนด', 'Terms'], ...(me ? [] : [['/login', 'เข้าสู่ระบบ', 'Log in']])].map(([h, th, en]) => `<a href="${h}">${L4(th, en)}</a>`).join('')}</nav></div>
  <div class="footer-bottom"><span>© ${new Date().getFullYear()} Hypatia · Kyber ${L4('(เดิมคือ AstraCode)', '(formerly AstraCode)')}</span><span class="k4-flang">${langSeg()}</span><a class="k4-st" href="/status" id="k4St" hidden><i class="status-dot"></i><span></span></a></div></footer>`;
// ปิดท้ายหน้า: ภาพชายฝั่ง + ปุ่มเริ่มใช้ · home = ปุ่มเลื่อนไปฟอร์มสมัครในหน้า
const k4Closing = home => `<section class="closing k-wrap reveal" aria-labelledby="k4CloseH"${home ? ' id="start"' : ''}>${k4Art('horizon')}<div>
  <h2 id="k4CloseH">${L4('เริ่มใช้ได้เลยวันนี้', 'Start today.')}</h2><p>${L4('ไม่ต้องใช้บัตรเครดิต', 'No credit card needed.')}</p>
  <div class="actions">${me ? `<a class="k-btn primary" href="/chat">Open Chat ${k4i('arrow')}</a>` : `<a class="k-btn primary" href="${home ? '#homeAuth" data-go' : '/#start"'}>Try it now ${k4i('arrow')}</a>`}<a class="k-btn secondary" href="/plans">View all plans</a></div></div></section>`;
const k4Faq = list => `<div class="faq-list reveal">${list.map(([q, a], i) => `<details name="k4faq"${i ? '' : ' open'}><summary>${q} ${k4i('plus', 'icon plus')}</summary><p>${a}</p></details>`).join('')}</div>`;
const k4Cur = () => `<div class="currency" role="group" aria-label="Currency"><button type="button" data-cur="THB" aria-pressed="${getCur() === 'THB'}">฿ THB</button><button type="button" data-cur="USD" aria-pressed="${getCur() === 'USD'}">$ USD</button></div>`;
// การ์ดแพลน (หน้าแรก + /plans): ตัวเลขทั้งหมดมาจาก /api/plans
const k4Promo = p => p.price > 0 && !p.once && !!p.caps && promoOn(); // โปรเพิ่มลิมิตขยายเฉพาะรอบ 4 ชม./รอบสัปดาห์ ยอดเดือนเท่าเดิม
const k4Xf = p => p.x_free;
const k4Amt = (p, period) => period === 'year' && p.price_year ? p.price_year : p.price;
const k4Per = (p, period) => !(p.price > 0) ? '' : period === 'year' && p.price_year ? L4('/ ปี', '/ year') : p.days && p.days !== 30 ? L4(`/ ${p.days} วัน`, `/ ${p.days} days`) : L4('/ เดือน', '/ month');
// ราคาโปรเปิดตัว: p.next = { price, at } จากเซิร์ฟเวอร์ (at = เวลาที่ราคาถัดไปเริ่มใช้) · หน้าที่เปิดค้างข้ามวันต้องได้ราคาใหม่เองเมื่อถึงเวลา
const planClock = ps => { for (const p of ps) if (p.next?.at) { const { price, next } = p, on = () => Date.now() < next.at; Object.defineProperties(p, { price: { get: () => on() ? price : next.price, enumerable: true }, next: { get: () => on() ? next : undefined, enumerable: true } }); } return ps; };
const k4Was = (p, period, f = fmtPlanPrice) => p.next?.price > p.price && !(period === 'year' && p.price_year) ? `<s class="k4-was"><span class="sr-only">${L4('หลังโปร ', 'After the offer ')}</span>${f(p.next.price)}</s> ` : '';
// ส่วนลดเดือนแรกของแพลน Business: p.offer มาจากเซิร์ฟเวอร์เฉพาะตอนที่ยังเหลือสิทธิ์ (src/teamoffer.js) · จ่ายรายปีไม่ใช้ส่วนลดนี้
const firstOff = (p, period) => period !== 'year' && p.offer?.price < p.price ? p.offer : null;
const firstOffL = p => { const o = p.offer, then = `<span class="k4-one">${L4('เดือนถัดไป ', 'then ')}${fmtPlanPrice(p.price)}</span>`; return o.left ? L4(`ลด ${o.pct}% เดือนแรก เหลืออีก ${o.left} ทีม ${then}`, `${o.pct}% off the first month, ${o.left} ${o.left === 1 ? 'place' : 'places'} left, ${then} a month`) : o.of ? L4(`${o.of} ทีมแรก ลด ${o.pct}% เดือนแรก ${then}`, `First ${o.of} teams: ${o.pct}% off the first month, ${then} a month`) : L4(`ลด ${o.pct}% เดือนแรก ${then}`, `${o.pct}% off the first month, ${then} a month`); };
// คลิปที่แถมให้ทีมแรก ๆ ที่ซื้อ Business: p.clips มาจากเซิร์ฟเวอร์เฉพาะตอนที่ยังเหลือสิทธิ์ (src/teamclips.js) · ได้ทั้งรายเดือนและรายปี
const clipsL = c => L4(`แถมสร้างวิดีโอ AI ${c.n} คลิป`, `${c.n} free AI video clips`);
const clipsWho = c => c.left ? L4(`เหลืออีก ${c.left} ทีม `, `${c.left} ${c.left === 1 ? 'team' : 'teams'} left: `) : L4(`${c.of} ทีมแรก `, `First ${c.of} teams: `);
const clipsOne = c => `${clipsWho(c)}${L4(`แถมสร้างวิดีโอ AI คนละ ${c.each} คลิป`, `${c.each} free AI video clips per person`)}`;
const clipsHow = c => L4(`ใช้ร่วมกันทั้งทีมภายใน ${c.days} วัน คลิปละไม่เกิน ${c.secs} วินาที ${esc(c.res)} ด้วย ${esc(c.model)} ให้ครั้งเดียวตอนซื้อครั้งแรก`, `Shared by the team for ${c.days} days. Up to ${c.secs} seconds each, ${esc(c.res)}, made with ${esc(c.model)}. Given once, with your first purchase.`);
const k4Until = p => { if (!(p.next?.price > p.price)) return ''; const d = new Date(p.next.at - 1).toLocaleDateString(window.LANG === 'en' ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' }); return L4(`ราคาเปิดตัวถึง ${d} จากนั้น ${fmtPlanPrice(p.next.price)} ต่อเดือน`, `Launch price until ${d}, then ${fmtPlanPrice(p.next.price)} a month`); };
const planAsk = p => !!p.contact && !(me && p.id === me.plan?.id); // แพลนองค์กร: คุยกับทีมก่อน · คนที่ใช้แพลนนี้อยู่แล้วต่ออายุเองได้
const k4Href = p => planAsk(p) ? (me ? '/support?about=' + encodeURIComponent(p.name) : FB_PAGE) : !(p.price > 0) ? (me ? '/chat' : '/login') : me ? `/plans?plan=${p.id}` : '/login?next=' + encodeURIComponent('/plans?plan=' + p.id);
const onlyD = (p, more) => p.only ? more ? L4(`ลิมิตใช้กับโมเดล ${esc(p.only)} โมเดลอื่นใช้เครดิต`, `Limit for ${esc(p.only)} models. Others use credit`) : L4(`ลิมิตใช้กับโมเดล ${esc(p.only)} เท่านั้น`, `The limit covers ${esc(p.only)} models only`) : ''; // แพลนที่ลิมิตใช้ได้กับโมเดลค่ายเดียว
const isTrial = p => p.price > 0 && p.days > 0 && p.days <= 7 && !(p.seats > 1); // แพลนลอง 7 วัน
// แตก compare ของแพลนเป็นคู่ [ตัวเลข, คำอธิบาย] เช่น ['~10–20', 'ข้อความ Claude Sonnet ต่อวัน'] · แยกไม่ออก = ไม่มีคู่ · ตัวเลขมาจากการใช้จริง วิธีวัดอยู่ใน HANDOFF.md
function planBuys(p) {
  const L = L4, out = [];
  for (const part of String(p.compare || '').split(' · ')) {
    let m = part.match(/^(?:แชต )?(.+?) ~([\d,.–-]+) ข้อความ\/วัน/); if (m) { out.push(['~' + m[2], L(`ข้อความ ${m[1]} ต่อวัน`, `${m[1]} messages a day`)]); continue; }
    m = part.match(/^โค้ดด้วย (.+?) ~([\d,.–-]+) ชม\.(\/เดือน| ใน 7 วัน)/); if (m) out.push(['~' + m[2], m[3] === '/เดือน' ? L(`ชม./เดือน เขียนโค้ดด้วย ${m[1]}`, `hrs/month coding with ${m[1]}`) : L(`ชม. ใน 7 วัน เขียนโค้ดด้วย ${m[1]}`, `hrs in 7 days coding with ${m[1]}`)]);
  }
  return out;
}
const k4Vs = p => p.vs?.x > 0 && p.vs.of !== p.name ? L4(`ลิมิต <b>${num(p.vs.x)}</b> เท่าของ ${esc(p.vs.of)}`, `<b>${num(p.vs.x)}×</b> the ${esc(p.vs.of)} limit`) : ''; // เทียบกับแพลนรายเดือนที่เล็กที่สุด (Free ไม่มีโควตาให้เทียบ)
// แพลนทีมตระกูลเดียวกัน ("Business 3", "Business 5") ต่างกันที่จำนวนคน · ราคาต่อคนเป็นต่อเดือนเสมอ
const teamFam = p => String(p.name).replace(/\s*\d+$/, '');
const perHead = (p, period) => { const v = (period === 'year' && p.price_year ? p.price_year / 12 : p.price) / Math.max(1, p.seats); return (Number.isInteger(v) ? '' : L4('ราว ', 'about ')) + fmtPlanPrice(Math.round(v)); };
const eachL = p => !p.each ? '' : p.each.x >= .98 && p.each.x < 1.06 ? L4(`ลิมิตเฉลี่ยต่อคนเท่าแพลน ${esc(p.each.of)}`, `On average each person gets the ${esc(p.each.of)} limit`) : L4(`ลิมิตเฉลี่ยต่อคนราว ${Math.round(p.each.x * 100)}% ของแพลน ${esc(p.each.of)}`, `On average each person gets about ${Math.round(p.each.x * 100)}% of the ${esc(p.each.of)} limit`);
// เพิ่มคนกลางเดือน: จ่ายเฉพาะวันที่เหลือ (src/teams.js) · g = แพลนที่จะเปลี่ยนไป · t = แพลนทีมตอนนี้
async function teamGrow(g, t) {
  if (!await confirmSheet(L4(`เปลี่ยนจาก ${t.name} เป็น ${g.name} ใช้ได้ ${g.seats} คน วันนี้จ่าย ฿${baht(g.now)} จากเครดิต ใช้ได้ถึง ${when(t.expires)} ตามเดิม ครั้งต่อไปต่ออายุ ฿${baht(g.price)} ต่อ${t.period === 'year' ? 'ปี' : 'เดือน'}`, `Change from ${t.name} to ${g.name} for ${g.seats} people. Pay ฿${baht(g.now)} from credit today. It still runs until ${when(t.expires)}, then renews at ฿${baht(g.price)} a ${t.period === 'year' ? 'year' : 'month'}.`), { title: L4('เพิ่มคนในทีม', 'Add people to the team'), ok: L4(`จ่าย ฿${baht(g.now)}`, `Pay ฿${baht(g.now)}`) })) return false;
  try { const r = await api('/team/grow', { method: 'POST', body: { plan_id: g.id, price: g.now } }); await loadMe(); toast(L4(`เปลี่ยนเป็น ${r.name} แล้ว ใช้ได้ ${r.seats} คน`, `You are on ${r.name} now, for ${r.seats} people`), 'ok'); return true; }
  catch (x) { toast(x.message, 'bad'); return false; }
}
async function growSheet(done) {
  let o; try { o = await api('/team/plans'); } catch (x) { return toast(x.message, 'bad'); }
  const t = o.plan, mineF = t && teamFam(t); o.grow.sort((a, b) => (teamFam(a) !== mineF) - (teamFam(b) !== mineF) || a.price - b.price); // ตระกูลเดิมก่อน แล้วค่อยตระกูลที่ลิมิตต่อคนมากกว่า
  const per = t?.period === 'year' ? L4('ปี', 'year') : L4('เดือน', 'month');
  sheet(L4('เพิ่มคนในทีม', 'Add people to the team'), `<div class="v-grow">${o.grow.length ? `<p>${L4(`จ่ายเฉพาะวันที่เหลือของรอบนี้ (${o.days} วัน) ใช้ได้ถึง ${when(t.expires)} ตามเดิม ลิมิตของรอบนี้เพิ่มตามวันที่เหลือ`, `Pay only for the ${o.days} days left. It still runs until ${when(t.expires)}, and this month’s limit grows by the days left.`)}</p>
    <ul>${o.grow.map(g => `<li><button type="button" data-grow="${g.id}"><b>${esc(g.name)}</b><span class="pr">฿${baht(g.now)}<small>${L4('วันนี้', 'today')}</small></span><small>${L4(`${g.seats} คน แล้ว${per}ละ ฿${baht(g.price)}`, `${g.seats} people, then ฿${baht(g.price)} a ${per}`)}</small></button></li>`).join('')}</ul>
    <p class="muted">${L4(`เครดิตที่มี ฿${baht(o.balance)}`, `Credit: ฿${baht(o.balance)}`)} · <a href="/plans?topup=1">${L4('เติมเครดิต', 'Top up')}</a></p>` : `<p>${L4('ทีมใช้แพลนใหญ่สุดอยู่แล้ว ต้องการมากกว่านี้ คุยกับทีมงานได้', 'You already have the largest plan. Talk to us if you need more.')} <a href="/support?about=Business">${L4('ติดต่อเรา', 'Contact us')}</a></p>`}</div>`, (d, close) => {
    d.querySelectorAll('[data-grow]').forEach(b => { b.onclick = async () => { const g = o.grow.find(x => x.id === +b.dataset.grow); if (o.balance < g.now) { close(); return go('/plans?topup=1&amt=' + Math.ceil(g.now - o.balance)); } close(); if (await teamGrow(g, t)) done?.(); }; }); // เครดิตไม่พอ: ไปหน้าเติมพร้อมยอดที่ขาด
  });
}
const k4Lim = p => p.req ? L4(`<b>${num(p.req.month)}</b> request ต่อเดือน`, `<b>${num(p.req.month)}</b> requests a month`)
  : planBuys(p).slice(0, 1).map(([n, t]) => `<b>${n}</b> ${esc(t)}`)[0] || k4Vs(p);
function k4Benefit(p, period = 'month') {
  if (!(p.price > 0)) return L4('ใช้ได้ทุกโมเดล จ่ายตามที่ใช้จริงจากเครดิต', 'Use every model and pay as you go from your credit.');
  const seats = p.seats > 1 ? (p.shared_pool ? L4(` ใช้งบรวมกัน ${p.seats} คน`, `, shared by ${p.seats} members.`) : L4(` สำหรับ ${p.seats} คน แยกโควตา`, ` for ${p.seats} members, each with their own quota.`)) : '';
  const lim = k4Lim(p) || esc(p.compare || p.description || ''), save = period === 'year' && p.price_year && p.price_year < p.price * 12 ? Math.round((1 - p.price_year / (p.price * 12)) * 100) : 0;
  return lim + seats + (p.featured && p.models?.length ? '<br>' + L4(`ใช้ได้ ${p.models.length} โมเดล`, `${p.models.length} models`) : '') + (save ? '<br>' + L4(`ประหยัด ${save}% เทียบรายเดือน`, `${save}% less than monthly`) : '');
}
const k4Plan = (p, period = 'month') => `<article class="k-plan${p.featured ? ' recommended' : ''}"><h3>${esc(p.name)}${p.featured ? '<span class="k-badge">Recommended</span>' : ''}</h3>
  <p class="k-price">${k4Was(p, period)}<span>${fmtPlanPrice(p.price > 0 ? k4Amt(p, period) : 0)}</span>${p.price > 0 ? `<span class="interval">${k4Per(p, period)}</span>` : ''}</p>
  <p class="benefit">${k4Benefit(p, period)}</p><a class="k-btn ${p.featured ? 'primary' : 'secondary'}" href="${k4Href(p)}">Choose ${esc(p.name)}</a></article>`;
const k4PlanRow = (p, period = 'month') => `<tr><th scope="row">${esc(p.name)}</th>
  <td>${p.req ? num(p.req.month) + ' req' : p.vs ? num(p.vs.x) + '× ' + esc(p.vs.of) : '—'}${p.seats > 1 ? ` <span>${L4(`ทั้งทีม ${p.seats} คน`, `${p.seats} seats`)}</span>` : ''}</td>
  <td>${k4Was(p, period)}${fmtPlanPrice(k4Amt(p, period))} <span class="interval">${k4Per(p, period)}</span></td>
  <td><a class="k-icon-btn" href="${k4Href(p)}" aria-label="Choose ${esc(p.name)}">${k4i('arrow', 'icon arrow')}</a></td></tr>`;
const k4PlanTable = (rows, period, cap) => `<table class="other-plans"><caption class="sr-only">${cap}</caption><thead><tr><th scope="col">Plan</th><th scope="col">${L4('ลิมิต', 'Limit')}</th><th scope="col">${L4('ราคา', 'Price')}</th><th scope="col"><span class="sr-only">Select</span></th></tr></thead><tbody>${rows.map(p => k4PlanRow(p, period)).join('')}</tbody></table>`;
const k4PromoNote = plans => plans.some(k4Promo) ? `<p class="plan-note k4-promo">${L4(`โปรถึง ${promoEnd()} · รอบ 4 ชม. ×${site.promo.x4h} และรอบสัปดาห์ ×${site.promo.xweek} ลิมิตเดือนเท่าเดิม`, `Promotion until ${promoEnd()}: 4-hour window ×${site.promo.x4h} and weekly window ×${site.promo.xweek}. The monthly limit stays the same.`)}</p>` : '';
// ผูกปุ่มของแถบหัว/ท้าย 4.0 (เรียกหลัง page()) · สลับธีม เมนูมือถือ ลิงก์เลื่อนในหน้า สถานะระบบที่ท้ายหน้า
function k4Bind() {
  const nav = $('#k4Nav'), tg = $('#k4NavToggle'), th = $('#k4Theme');
  const menu = open => { if (!nav || !tg) return; nav.classList.toggle('k-open', open); tg.setAttribute('aria-expanded', String(open)); tg.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation'); };
  if (tg) tg.onclick = () => menu(!nav.classList.contains('k-open'));
  nav?.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  app.querySelector('.k4')?.addEventListener('keydown', e => { if (e.key === 'Escape' && nav?.classList.contains('k-open')) { menu(false); tg.focus(); } });
  if (th) th.onclick = () => { const dark = document.documentElement.dataset.theme !== 'dark'; try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* ไม่มีที่เก็บ */ } window.applyTheme?.(); th.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme'); };
  app.querySelectorAll('.k4 [data-go]').forEach(a => a.onclick = e => { const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault(); menu(false); t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('arrive'); io.unobserve(x.target); } }), { threshold: 0.06 }); app.querySelectorAll('.k4 .reveal').forEach(n => io.observe(n)); }
  if ($('#k4St')) api('/status').then(d => { const b = $('#k4St'); if (!b || !d?.models?.length) return; const bad = d.models.filter(m => m.state !== 'ok').length; // สถานะโมเดลจริงจาก /status
    b.classList.toggle('warn', !!bad); b.querySelector('span').textContent = bad ? L4(`โมเดลมีปัญหา ${bad} ตัว`, `${bad} model${bad > 1 ? 's' : ''} with issues`) : L4('ทุกโมเดลทำงานปกติ', 'All models running normally'); b.hidden = false; }).catch(() => {});
}
// ส่วนแอปบนคอม (หรือแอปมือถือเมื่อเปิดจาก Android): ปุ่มหลักตามระบบของผู้เข้าชม · ลิงก์ดาวน์โหลดเดิมครบ
function k4Desk() {
  if (k4NoDl()) return '';
  const L = L4, droid = /Android/i.test(navigator.userAgent), os = droid ? 'android' : osName();
  const P = { android: ['Android', '/download/android', L('เวอร์ชัน 2.0 · Android 7 ขึ้นไป · ไฟล์ .apk · 76 MB', 'Version 2.0 · Android 7 or later · .apk file · 76 MB')], win: ['Windows', '/download/desktop', L('Windows 10 / 11 · ไฟล์ .exe', 'Windows 10 / 11 · .exe file')], linux: ['Linux', '/download/desktop?os=linux', 'AppImage'] };
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (os === 'mac' && navigator.maxTouchPoints > 1); // iPad รายงานตัวเป็น Mac
  const main = P[os] || P.win, others = Object.entries(P).filter(([k]) => ios || k !== (P[os] ? os : 'win'));
  const caps = droid ? [['phone', L('แจ้งเตือนเมื่อ Agent, Deep research และงานตั้งเวลาเสร็จ แม้ปิดแอป', 'Get notified when agents, deep research and scheduled tasks finish, even with the app closed.')], ['retry', L('พิมพ์ด้วยเสียง กดไมค์แล้วพูด', 'Dictate instead of typing.')], ['document', L('แชร์รูป ไฟล์ หรือข้อความจากแอปอื่นเข้า Kyber แล้วบันทึกไฟล์ที่ AI สร้างลงเครื่อง', 'Share photos, files or text into Kyber and save what the AI makes to your phone.')], ['screen', L('คอมทำงาน มือถือดูความคืบหน้าและกดอนุญาต', 'Watch your computer work and approve steps from your phone.')], ['check', L('ล็อกแอปด้วยลายนิ้วมือ ใบหน้า หรือรหัสล็อกจอของเครื่อง', 'Lock the app with your fingerprint, face or screen lock.')]]
    : [['terminal', L('แก้ไฟล์ รันคำสั่ง ทดสอบ และแก้ซ้ำเองจนผ่าน', 'Edit files, run commands and test changes.')], ['screen', L('คุมเมาส์ คีย์บอร์ด หน้าจอ ใน Excel, Blender และเบราว์เซอร์ · หยุดทันทีด้วย Ctrl+Alt+Esc', 'Work in Excel, Blender and your browser. Stop it at any time with Ctrl+Alt+Esc.')], ['document', L('สร้าง Word, Excel, PowerPoint, PDF จากไฟล์ในโฟลเดอร์', 'Make Word, Excel, PowerPoint and PDF files from the files in a folder.')], ['api-ico', L('ปลั๊กอิน MCP คลิกเดียว: เบราว์เซอร์, GitHub, Google, ความจำถาวร', 'One-click MCP plugins for your browser, GitHub, Google and long-term memory.')], ['phone', L('ดูความคืบหน้าและกดอนุญาตจากมือถือ', 'Check progress and approve steps from your phone.')], ['clock', L('งานตั้งเวลา เช่น สรุปยอดขายเป็น Excel ทุกเช้า 07:30', 'Schedule recurring tasks, like a sales summary every morning at 07:30.')]];
  const step = (t, a) => `<div>${k4i('check', 'icon check')}<code>${t}</code> <span>${a}</span></div>`;
  return `<section id="download" class="desktop section k-wrap${droid ? ' k4-droid' : ''}" aria-labelledby="k4DeskH">
    ${droid ? '' : `<div class="workspace reveal">${k4Art('desk')}<div class="k-agent glass" aria-label="${L('ตัวอย่างงานของ Agent บนคอม', 'Sample desktop agent task')}">
      <div class="agent-head">${k4i('folder')}<span>C:\\Accounting</span><button type="button" id="k4Replay" aria-label="Replay agent task" title="Replay task" class="k-icon-btn">${k4i('retry')}</button></div>
      <p class="request">${L('รวมใบเสร็จ PDF ทั้งโฟลเดอร์ ทำ Excel แล้วส่งสรุปเข้า Gmail', 'Merge every receipt PDF in the folder into Excel, then send the summary to Gmail')}</p>
      <div class="k-steps">${step('read_document', '<span lang="th">ใบเสร็จ/*.pdf</span>')}${step('bash', 'python <span lang="th">รวมยอด.py</span>')}${step('make_document', '<span lang="th">สรุปใบเสร็จ-พ.ย.xlsx</span>')}${step('computer', 'open excel · <span lang="th">ตรวจสูตร</span>')}${step('gmail_draft', '<span lang="th">ถึง บัญชี@บริษัท</span>')}</div>
      <div class="k-result">${k4i('mark', 'k-logo mark')}<p>${L('เสร็จแล้ว รวม <b>฿184,250</b> จาก 32 ใบ · VAT ถูกต้องทุกใบ · ร่างอีเมลรอให้กดส่ง', 'Done. <b>฿184,250</b> from 32 receipts. VAT checked and email draft ready to send.')}</p></div></div></div>`}
    <div class="desktop-copy reveal"><h2 id="k4DeskH">${droid ? L('Kyber บนมือถือ', 'Kyber for Android') : L('Kyber บนคอม', 'Kyber for desktop')}</h2>
      <p class="lede">${droid ? L('บัญชีเดียวกับเว็บ ลิมิตเดียวกัน พร้อมแจ้งเตือน พิมพ์ด้วยเสียง และแชร์ไฟล์จากแอปอื่น', 'The same account and limits as the web, with notifications, dictation and sharing from other apps.') : L('Agent ที่ทำงานกับไฟล์และโปรแกรมในเครื่องคุณ ใช้บัญชีและลิมิตเดียวกับเว็บ', 'An agent that works with the files and programs on your computer, using the same account and limits as the web.')}</p>
      <ul class="capabilities">${caps.map(([i, t]) => `<li>${k4i(i)}${t}</li>`).join('')}</ul>
      ${ios ? `<p class="k4-note">${L('<b>iPhone / iPad:</b> เปิดหน้านี้ใน Safari กดปุ่มแชร์ แล้วเลือก "เพิ่มไปยังหน้าจอโฮม" · แอปติดตั้งมีบน Android, Windows และ Linux', '<b>iPhone / iPad:</b> open this page in Safari, tap Share and choose “Add to Home Screen”. Installable apps are on Android, Windows and Linux.')}</p>`
        : `<a class="k-btn primary" href="${main[1]}">${k4i('download')} Download for ${main[0]}</a><p class="k4-note">${main[2]} · ${droid ? L('ฟรี · มีรุ่นใหม่แล้วแอปจะบอก', 'free, and the app tells you about new versions') : L('ฟรี · อัปเดตเอง', 'free, updates itself')}</p>`}
      ${droid ? `<p class="k4-note">${L('เปิดไฟล์ที่โหลดแล้วกดติดตั้ง · ครั้งแรก Android จะขอให้อนุญาตติดตั้งจากเบราว์เซอร์นี้', 'Open the downloaded file to install. The first time, Android asks you to allow installs from this browser.')}</p><p class="k4-note">${L('มีแอป Kyber อยู่แล้ว: ติดตั้งทับได้เลย แชตและการล็อกอินยังอยู่', 'Already have the Kyber app? Install over it. Your chats and login stay.')}</p>` : ''}${os === 'mac' && !ios ? `<p class="k4-note">${L('แอปบนคอมรองรับ Windows และ Linux · บน Mac ใช้งานผ่านเว็บได้ครบทุกอย่าง', 'The desktop app runs on Windows and Linux. On a Mac, everything works in the browser.')}</p>` : ''}
      <div class="platforms">${others.map(([, p]) => `<a href="${p[1]}">${p[0]}</a>`).join('')}<a href="/download/cli" title="${L('ใช้ใน VS Code / Terminal', 'Use it in VS Code or a terminal')}">CLI</a>${installEvt ? '<button type="button" id="install">Install web app</button>' : ''}</div>
      ${ios || droid ? '' : `<p class="k4-note k4-ios">${L('<b>iPhone / iPad:</b> เปิดใน Safari → แชร์ → "เพิ่มไปยังหน้าจอโฮม"', '<b>iPhone / iPad:</b> open Kyber in Safari, tap Share and choose “Add to Home Screen”.')}</p>`}</div></section>`;
}
async function landing() {
  await Promise.all([k4Need(), UI1 && v1Need()]); if (UI1 && window.V1P) return V1P.home();
  const [plans, posts, pr] = await Promise.all([api('/plans').then(planClock).catch(() => []), api('/blog').catch(() => []), api('/pricing').catch(() => ({ models: [] }))]);
  const L = L4, byP = (a, b) => a.price - b.price, cheapest = plans.filter(p => p.price > 0).sort(byP)[0], price = cheapest ? fmtPlanPrice(cheapest.price) : '';
  if (price) try { localStorage.setItem('k5p', price); } catch { /* ไม่มีที่เก็บ */ } // ราคาเริ่มต้นในแถบประกาศของหน้าสาธารณะอื่น (k5Top)
  // การ์ด 4 ใบ = แพลนเดี่ยวราคาต่ำสุด (มีแพลนแนะนำเสมอ) · ที่เหลือพับไว้ในตาราง "View all plans"
  const solo = plans.filter(p => !(p.seats > 1) && !p.only).sort(byP), feat = solo.find(p => p.featured);
  let cards = solo.slice(0, 4); if (feat && !cards.includes(feat)) cards = [...cards.slice(0, 3), feat];
  const rest = plans.filter(p => !cards.includes(p)).sort((a, b) => (a.seats > 1) - (b.seats > 1) || byP(a, b));
  // ถูกกว่าซื้อ API ทางการ: เฉพาะโมเดลที่ตั้งราคาทางการไว้และเราถูกกว่า (เรียงตามลำดับโมเดลในระบบ) · ทางการแปลงเป็นบาทด้วยอัตราเดียวกับหน้าราคา
  const vs0 = pr.models.filter(m => m.official?.in > 0 && m.official?.out > 0 && m.out > 0).map(m => ({ m, pct: Math.round((1 - m.out / (m.official.out * usdRate())) * 100) })).filter(x => x.pct > 0); const top6 = new Set(leadModels(vs0.map(x => x.m), 6)), vs = vs0.filter(x => top6.has(x.m));
  const cost = (l, ours, off) => `<td class="cost"><span class="colname">${l}</span>${curSign()}${money(toCur(ours))} <s><span class="sr-only">Official </span>${curSign()}${money(toCur(off * usdRate()))}</s></td>`;
  const vsRows = () => vs.map(({ m, pct }) => `<tr><th scope="row"><div>${k4Logo(m.name)}${esc(m.name)}</div></th>${cost('Input', m.in, m.official.in)}${cost('Output', m.out, m.official.out)}<td class="saving"><span>${L(`ถูกกว่า ${pct}%`, `${pct}% less`)}</span></td></tr>`).join('');
  const x = SHOWCASE[0], dl = !k4NoDl(), droid = /Android/i.test(navigator.userAgent);
  const card = (art, t, d, h) => `<article><div class="tool-art ${art[0]}" aria-hidden="true">${art[1]}</div><h3>${h ? `<a href="${h}">${t}</a>` : t}</h3><p>${d}</p></article>`;
  const lines = '<i></i><i></i><i></i>';
  const feats = [
    [['arena-art', `<div class="k-reply reply-1">${k4i('claude', 'k-logo claude')}Claude${lines}</div><div class="k-reply reply-2">${k4i('openai', 'k-logo openai')}ChatGPT${lines}</div><div class="k-pick">${k4i('check', 'icon check')}</div>`], L('Arena: เทียบโมเดล', 'Compare in Arena'), L('ถามครั้งเดียว ดูคำตอบ 2-3 โมเดลพร้อมกัน แล้วเลือกตัวที่เหมาะกับงาน', 'Ask once and compare answers from two or three models side by side. Pick the one that fits your task.'), '/arena'],
    [['research-art', '<div class="k-sheet sheet-1"></div><div class="k-sheet sheet-2"><i></i><i></i><i></i><i></i><div class="k-chart"><b></b><b></b><b></b><b></b><b></b></div></div><div class="lens"><span></span></div>'], 'Deep research', L('ค้นเว็บหลายหัวข้อพร้อมกัน แล้วเขียนรายงานพร้อมแหล่งอ้างอิง', 'Search the web across several topics at once. Get a report with sources you can follow up on.')],
    [['cloud-art', `${k4Art('cloud')}<div class="task glass">${k4i('check', 'icon check')} Done</div>`], L('Agent ทำงานจนเสร็จ', 'Cloud agents'), L('สั่งครั้งเดียวแล้วปิดแอปได้ ทำงานต่อบนเซิร์ฟเวอร์ ดูจอสดหรือรับช่วงต่อได้ เสร็จแล้วแจ้งเตือน', 'Give an agent a task and close the app. Watch live, take over or get notified when it’s done.')],
    [['office-art', ['Word', 'Excel', 'PDF'].map(n => `<div class="k-file">${k4i('document', 'icon document')}${n}</div>`).join('')], L('ทำเอกสารให้เลย', 'Create documents'), L('สร้างและแก้ Excel, Word, PowerPoint, PDF จากไฟล์ของคุณ', 'Turn your files into Word documents, Excel spreadsheets, PowerPoint slides and PDFs.')],
    [['browser-art', `<div class="browser"><div>${lines}</div>${k4i('code', 'icon code')}</div><div class="k-console">${k4i('terminal', 'icon terminal')}</div>`], L('เขียนโค้ดบนเว็บ', 'Code in the browser'), L('ให้ AI แก้ไฟล์ รันผล แล้ว push ขึ้น GitHub ได้เลย', 'Have your coding agent edit files, run your code and push changes to GitHub.'), '/code'],
    [['api-art', ['gemini', 'claude', 'openai', 'deepseek'].map(n => `<span class="node">${k4i(n, 'k-logo ' + n)}</span>`).join('') + `<div class="hub">${k4i('api-ico', 'icon api-ico')}</div>`], L('API สำหรับนักพัฒนา', 'Developer API'), L('ใช้ทุกโมเดลผ่าน API แบบ OpenAI และ Anthropic หักจากลิมิตแพลนได้', 'Use every model through OpenAI-compatible and Anthropic-compatible APIs on your plan limit.'), '/developers'],
  ];
  const plansBox = () => `<div class="plan-grid reveal${cards.length < 4 ? ' k4-few' : ''}">${cards.map(p => k4Plan(p)).join('')}</div>${k4PromoNote(plans)}`;
  page(`<div class="k4 k4-page k4-home-pg">${k4Head({ here: '/', home: true })}<main id="k4Main">
    <section class="k-hero k-wrap${x ? '' : ' k4-solo'}" aria-labelledby="k4Intro"><div class="pitch">
      <a href="#features" class="news" data-go><span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="currentColor"/></svg>${L('Kyber 4.0 มาแล้ว', 'Kyber 4.0 is here')} ${k4i('arrow', 'icon arrow')}</span></a>
      <h1 id="k4Intro"><span>${L('AI ชั้นนำ', 'Every frontier')}</span><span class="model-line">${L('ทุกตัว', 'model.')}<span class="providers" aria-hidden="true">${['claude', 'openai', 'gemini', 'deepseek'].map(n => `<span>${k4i(n, 'k-logo ' + n)}</span>`).join('')}</span></span><em>${L('ในบัญชีเดียว', 'One account.')}</em></h1>
      <p class="lede">${L('Claude, ChatGPT, Gemini และ DeepSeek ในที่เดียว เทียบคำตอบ ใช้ Agent เขียนโค้ด หรือสร้างงานด้วย API เดียว', 'Use Claude, ChatGPT, Gemini and DeepSeek in one workspace. Compare answers, run a coding agent or build with a single API.')}</p>
      <div class="actions">${me ? `<a class="k-btn primary" href="/chat">Open Chat ${k4i('arrow')}</a><a class="k-btn secondary" href="/account">My account</a>` : `<a class="k-btn primary" href="#start" data-go>Try it now ${k4i('arrow')}</a>`}${!dl ? '' : droid ? `<a class="k-btn secondary" href="/download/android">${k4i('download')} Download the Android app</a>` : `<a class="k-btn secondary" href="#download" data-go>${k4i('download')} Download the desktop app</a>`}</div>
      <p class="fineprint">${L('ไม่ต้องใช้บัตร', 'No card needed')}${cheapest ? ` <span>·</span> <a href="#plans" data-go>${L(`แพลนเริ่ม&nbsp;${price}`, `Plans from&nbsp;${price}`)}</a>&nbsp;${L('จ่ายผ่าน PromptPay', 'via PromptPay')}` : ''} <span>·</span> <a href="/kyber35">${L('ใหม่: Kyber 3.5 Extra', 'New: Kyber 3.5 Extra')}</a></p></div>
      ${x ? `<figure class="k-showcase"><div class="scene k4-scene"><iframe id="pelImg" title="${esc(L(x.alt_th, x.alt_en))}" sandbox="allow-scripts" loading="lazy" referrerpolicy="no-referrer"></iframe>
        <div class="model-label glass">${k4Logo(x.model)} ${esc(x.model)}</div><button type="button" class="drag" id="pelLive">${k4i('rotate-ico', 'icon rotate-ico')} <span>${L('แตะเพื่อหมุนดู 3D', 'Tap to rotate in 3D')}</span></button></div>
        <figcaption><div class="byline"><strong><i class="status-dot"></i>${L('ผลลัพธ์จริงจากโมเดล ไม่ได้แก้', 'Raw model output, unedited')}</strong>${x.tokens ? `<span class="k-stat">${k4i('tokens', 'icon tokens')} ${num(x.tokens)} tokens</span>` : ''}${x.secs ? `<span class="k-stat">${k4i('clock', 'icon clock')} ${L(`${Math.round(x.secs / 60)} นาที`, `${Math.round(x.secs / 60)} min`)}</span>` : ''}</div><p><b>Prompt</b> “${esc(x.prompt)}”</p></figcaption></figure>` : ''}
    </section>
    <section id="features" class="k-wrap section features" aria-labelledby="k4FeatH"><div class="section-head reveal"><h2 id="k4FeatH">${L('ทำอะไรได้บ้าง', 'What you can do')}</h2>
      <div class="carousel-controls"><button type="button" aria-label="Previous feature" class="k-icon-btn" aria-controls="k4Tools" disabled>${k4i('arrow', 'icon arrow')}</button><button type="button" aria-label="Next feature" class="k-icon-btn" aria-controls="k4Tools">${k4i('arrow', 'icon arrow')}</button></div></div>
      <div id="k4Tools" class="tool-row reveal" tabindex="0" aria-label="Kyber features" role="region">${feats.map(f => card(...f)).join('')}</div></section>
    ${dl ? k4Desk() : ''}
    <section id="plans" class="section plans" aria-labelledby="k4PlansH"><div class="k-wrap">
      <div class="section-head reveal"><div><h2 id="k4PlansH">${L('แพลนและราคา', 'Plans and pricing')}</h2><p class="subline">${L('จ่ายผ่าน PromptPay ไม่ต้องใช้บัตรเครดิต', 'Pay with PromptPay. No credit card needed.')}</p></div><span id="curBox">${k4Cur()}</span></div>
      <div id="plansBox">${plansBox()}</div>
      <div class="plan-foot"><p class="plan-note">${L('ทุกโมเดลในแพลนใช้ลิมิตก้อนเดียวกัน โมเดลที่เก่งกว่าใช้ลิมิตเร็วกว่า', 'All models share one limit. Stronger models use it faster.')}</p>${rest.length ? `<button type="button" class="text-btn" id="k4More" aria-controls="k4Extra" aria-expanded="false"><span>View all plans</span> ${k4i('chevron', 'icon chevron')}</button>` : `<a class="text-btn" href="/plans">View all plans ${k4i('arrow', 'icon arrow')}</a>`}</div>
      ${rest.length ? `<div id="k4Extra" hidden>${k4PlanTable(rest, 'month', L('แพลนอื่นของ Kyber', 'Additional Kyber plans'))}<p class="plan-note"><a href="/plans">${L('ดูรายละเอียดและเทียบทุกแพลน', 'See details and compare every plan')} →</a></p></div>` : ''}</div></section>
    ${vs.length ? `<section id="api" class="api section k-wrap" aria-labelledby="k4ApiH"><div class="api-intro reveal"><h2 id="k4ApiH">${L('ถูกกว่าซื้อ API ทางการ', 'Cheaper than the official API')}</h2>
      <p class="subline">${L('ใช้ทุกโมเดลผ่าน API แบบ OpenAI หรือ Anthropic เปลี่ยน base URL แล้วใช้โค้ดเดิมต่อได้ · API key หักจากลิมิตแพลนได้', 'Use every model through an OpenAI-compatible or Anthropic-compatible API. Change the base URL and keep your code. Your API keys can draw from your plan limit.')}</p>
      <a class="k-btn secondary" href="/developers">Get an API key ${k4i('up-right')}</a></div>
      <div class="api-table reveal"><div class="table-head"><p>${L('ราคาต่อ 1M token', 'Price per 1M tokens')}<br><span>Kyber &nbsp; <s>${L('ราคาทางการ', 'Official price')}</s></span></p>${k4Cur()}</div>
      <table class="token-prices"><caption class="sr-only">${L('ราคา Kyber เทียบราคาทางการ ต่อ 1M token', 'Kyber and official API prices per million tokens')}</caption><thead><tr><th scope="col">${L('โมเดล', 'Model')}</th><th scope="col">Input</th><th scope="col">Output</th><th scope="col">${L('ประหยัด', 'Savings')}</th></tr></thead><tbody id="k4Vs">${vsRows()}</tbody></table>
      <div class="rate"><span id="k4Rate">${L('อัตราแลกเปลี่ยน', 'Exchange rate')} &nbsp; $1 = ฿${usdRate()}</span> · <a href="/pricing">${L('ดูราคาทุกโมเดล', 'See every model’s price')} →</a></div></div></section>` : ''}
    <section class="k-faq section k-wrap" id="faq" aria-labelledby="k4FaqH"><h2 class="reveal" id="k4FaqH">${L('คำถามที่พบบ่อย', 'Frequently asked questions')}</h2>${k4Faq(FAQ)}</section>
    ${posts.length ? `<section class="section k-wrap k4-posts" aria-labelledby="k4PostH"><h2 id="k4PostH">${L('บทความล่าสุด', 'Latest posts')}</h2><div class="k4-post-grid">${posts.slice(0, 3).map(p => `<a class="k4-post" href="/blog/${encodeURIComponent(p.slug)}">${p.cover?.startsWith('/') ? `<img src="${esc(p.cover)}" alt="" loading="lazy">` : ''}<h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p><small>${whenDay(p.created_at)}</small></a>`).join('')}</div></section>` : ''}
    ${k4Closing(true)}
    ${me ? '' : `<section class="k-wrap k4-authw" aria-label="${L('เข้าสู่ระบบหรือสมัคร', 'Log in or sign up')}"><div id="homeAuth" class="home-auth"></div></section>`}
    </main>${k4Foot()}</div>`);
  k4Bind();
  // หมุนดู 3D: ปกติ iframe ไม่รับนิ้ว (เลื่อนหน้าผ่านได้) · แตะปุ่มเพื่อเปิดให้หมุน
  const pf = $('#pelImg'); if (pf && x) { pf.src = '/showcase/' + x.file; $('#pelLive').onclick = () => { const on = $('.k4-scene').classList.toggle('live'); $('#pelLive span').textContent = on ? L('เสร็จแล้ว', 'Done') : L('แตะเพื่อหมุนดู 3D', 'Tap to rotate in 3D'); }; }
  // แถบความสามารถ: ปุ่มเลื่อนซ้าย/ขวา + ลูกศรบนคีย์บอร์ด (เลื่อนด้วยนิ้ว/แทร็กแพดได้ตามปกติ)
  const row = $('#k4Tools'), [prev, next] = app.querySelectorAll('.carousel-controls button');
  if (row && prev && next) {
    const ends = () => { prev.disabled = row.scrollLeft < 2; next.disabled = row.scrollLeft >= row.scrollWidth - row.clientWidth - 2; };
    const step = d => { const w = row.children[1].offsetLeft - row.children[0].offsetLeft; row.scrollTo({ left: (Math.round(row.scrollLeft / w) + d) * w, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    prev.onclick = () => step(-1); next.onclick = () => step(1); row.addEventListener('scroll', ends, { passive: true }); new ResizeObserver(ends).observe(row);
    row.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } };
  }
  const rp = $('#k4Replay'); if (rp) { let tm = []; rp.onclick = () => { tm.forEach(clearTimeout); tm = []; app.querySelectorAll('.k-steps > div, .k-result').forEach((n, i) => { n.classList.add('waiting'); tm.push(setTimeout(() => n.classList.remove('waiting'), 260 + 510 * i)); }); }; }
  const more = $('#k4More'); if (more) more.onclick = () => { const ex = $('#k4Extra'); ex.hidden = !ex.hidden; more.setAttribute('aria-expanded', String(!ex.hidden)); more.querySelector('span').textContent = ex.hidden ? 'View all plans' : 'Show fewer plans'; };
  if (location.hash === '#download') setTimeout(() => $('#download')?.scrollIntoView(), 300);
  // สลับสกุลเงิน: วาดใหม่เฉพาะการ์ดแพลน ตารางแพลน และตารางเทียบราคา ไม่โหลดทั้งหน้า
  const bindCur = () => app.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => {
    try { localStorage.setItem('cur', b.dataset.cur); } catch { /* ไม่มีที่เก็บ */ }
    $('#plansBox').innerHTML = plansBox(); const ex = $('#k4Extra tbody'); if (ex) ex.innerHTML = rest.map(p => k4PlanRow(p)).join('');
    const v = $('#k4Vs'); if (v) v.innerHTML = vsRows();
    app.querySelectorAll('[data-cur]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cur === getCur())));
    app.querySelectorAll('#plansBox .reveal').forEach(n => n.classList.add('arrive'));
  });
  bindCur();
  bindInstall();
  if (!me && $('#homeAuth')) auth($('#homeAuth')); // ยังไม่ล็อกอิน: ฟอร์มเข้าสู่ระบบ/สมัครอยู่บนหน้าแรกเลย
}

// ---------- เข้าแอปมือถือ 2.0 (/app/auth?c=…&s=… เปิดจากแอป) ----------
// ล็อกอินบนหน้านี้ได้ทุกวิธี แล้วต้องกดยืนยันเองทุกครั้ง: เปิดลิงก์เฉย ๆ ต้องไม่ได้อะไรกลับไป เพราะแอปอื่นในเครื่องก็เปิดลิงก์นี้ด้วยรหัสของตัวเองได้
const APP_AUTH = /^\/app\/auth\?c=([a-f0-9]{64})&s=([a-f0-9]{16,64})$/;
const APP_LOGO = '<div class="k4m-app-logo"><img src="/icon.svg" alt="" width="36" height="36">Kyber</div>';
const appCard = (title, lead, body = '') => page(`<div class="auth wrap k4-auth k4m k4m-auth k4m-app"><div class="k4-auth-t">${APP_LOGO}<h1>${title}</h1><p class="k4-lead">${lead}</p></div><div class="k4-abox">${body}</div></div>`);
function appAuth() {
  const here = location.pathname + location.search, m = APP_AUTH.exec(here);
  if (!m) return appCard(L4('เปิดหน้านี้จากแอป', 'Open this from the app'), L4('ลิงก์นี้ไม่ครบ กลับไปที่แอป Kyber แล้วกดล็อกอินอีกครั้ง', 'This link is not complete. Go back to the Kyber app and tap Log in again.'));
  if (!me) return auth();
  const draw = (msg = '') => {
    appCard(L4('เข้าแอป Kyber', 'Log in to the app'), L4(`แอปในเครื่องนี้จะใช้บัญชี <b>${esc(me.email)}</b>`, `The app on this phone will use <b>${esc(me.email)}</b>`),
      `<ul class="k4m-app-list"><li>${L4('อ่านและส่งแชต ใช้แพลนและเครดิตของบัญชีนี้ได้', 'It can read and send your chats, and use your plan and credit.')}</li><li>${L4('ยกเลิกได้ทุกเมื่อที่หน้าบัญชี หัวข้ออุปกรณ์', 'You can log it out any time in My account, under devices.')}</li></ul>
      <p class="k4m-app-warn">${L4('ถ้าไม่ได้เพิ่งกดล็อกอินในแอป Kyber เอง ให้กดยกเลิก', 'If you did not just tap Log in inside the Kyber app, choose Cancel.')}</p>
      <div class="err" id="e" role="alert">${esc(msg)}</div><button type="button" class="btn blue k4-pri" id="appok">${L4('ใช้บัญชีนี้ในแอป', 'Use this account')}</button><button type="button" class="btn out" id="appno">${L4('ยกเลิก', 'Cancel')}</button>
      <button type="button" class="k4m-app-other" id="appsw">${L4('ใช้บัญชีอื่น', 'Use another account')}</button>`);
    $('#appno').onclick = () => appCard(L4('ยกเลิกแล้ว', 'Cancelled'), L4('แอปไม่ได้สิทธิ์ใด ๆ ปิดหน้านี้ได้เลย', 'The app did not get access. You can close this page.'));
    $('#appsw').onclick = async e => { e.currentTarget.disabled = true; await api('/logout', { method: 'POST' }).catch(() => {}); me = null; kcClear(); auth(); };
    $('#appok').onclick = async e => {
      const b = e.currentTarget; b.disabled = true; b.classList.add('loading'); $('#e').textContent = '';
      try {
        const r = await api('/app/confirm', { method: 'POST', body: { c: m[1], s: m[2] } });
        // App Links: Android ส่งต่อให้แอปที่ลายเซ็นตรงเท่านั้น · ไม่มีแอป = เปิดหน้า /app/return · เบราว์เซอร์ยอมเปิดแอปเฉพาะหลังการกดไม่กี่วินาที เน็ตช้าจึงต้องให้กดเปิดเอง (ลิงก์เดิม ใช้ได้ 2 นาที)
        const open = (title, lead) => appCard(title, lead, `<a class="btn blue k4-pri" id="appgo" href="${esc(r.url)}">${L4('เปิดแอป Kyber', 'Open the Kyber app')}</a>`);
        if (navigator.userActivation?.isActive === false) return open(L4('พร้อมแล้ว', 'You are all set'), L4('กดเพื่อกลับเข้าแอป', 'Tap to go back to the app.'));
        location.href = r.url;
        setTimeout(() => { if (document.body.contains(b)) open(L4('กำลังเปิดแอป', 'Opening the app'), L4('ถ้าแอปเปิดแล้ว ปิดหน้านี้ได้เลย ถ้ายังไม่เปิด กดปุ่มนี้', 'If the app is open, you can close this page. If not, tap the button.')); }, 2500);
      } catch (x) { if (!me) return auth(); b.disabled = false; b.classList.remove('loading'); $('#e').textContent = x.message; }
    };
  };
  draw();
}
// เครื่องไม่ส่งลิงก์ให้แอป (ยังไม่ได้ติดตั้ง หรือปิดการเปิดลิงก์ด้วยแอปไว้): บอกวิธีแก้ ไม่ส่งตั๋วทางอื่น · ลบตั๋วออกจากแถบที่อยู่และประวัติทันที
function appReturn() {
  history.replaceState(null, '', '/app/return');
  appCard(L4('กลับไปที่แอป', 'Go back to the app'), L4('แอปไม่ได้เปิดขึ้นมาเอง', 'The app did not open by itself.'),
    `<ol class="k4m-app-list"><li>${L4('เปิดแอป Kyber แล้วกดล็อกอินอีกครั้ง', 'Open the Kyber app and tap Log in again.')}</li><li>${L4('ถ้ายังกลับมาหน้านี้ ไปที่ การตั้งค่า › แอป › Kyber › เปิดโดยค่าเริ่มต้น แล้วเปิด "เปิดลิงก์ที่รองรับ"', 'If you land here again, open Settings › Apps › Kyber › Open by default, and turn on Open supported links.')}</li></ol>`);
}

// ---------- เข้าสู่ระบบ / สมัคร / ลืมรหัส / 2FA ----------
// มาจากลิงก์โพสต์ไหน (public/theme.js จำไว้) ส่งไปกับการสมัคร
const srcTag = () => { try { const s = JSON.parse(localStorage.getItem('src') || 'null'); return s && Date.now() - s.at < 90 * 864e5 ? String(s.t || '') : ''; } catch { return ''; } };
// เบราว์เซอร์ในแอป Facebook / Instagram / LINE / TikTok: Google ไม่ให้ล็อกอินในนั้น ต้องย้ายไปเบราว์เซอร์จริงก่อน
const inAppWeb = () => { const ua = navigator.userAgent, app = [[/\bLine\//, 'LINE'], [/Instagram/, 'Instagram'], [/FBA[NV]|FB_IAB/, 'Facebook'], [/musical_ly|Bytedance|trill/i, 'TikTok']].find(([r]) => r.test(ua))?.[1]; return app ? { app, android: /Android/i.test(ua) } : null; };
const openOutside = () => { // ลิงก์เดิมสำหรับเปิดในเบราว์เซอร์จริง: เครื่องนั้นไม่รู้ว่ามาจากโพสต์ไหน ภาษาอะไร จึงใส่ไปกับลิงก์
  const u = new URL(location.href), t = srcTag(); if (t && !t.startsWith('ref-')) u.searchParams.set('from', t); u.searchParams.set('lang', window.LANG); const r = localStorage.getItem('ref'); if (r) u.searchParams.set('ref', r); return u;
};
function auth(host = null) { // host = วางฟอร์มในหน้าอื่น (หน้าแรก) · ไม่ส่ง = หน้า /login เต็มหน้า
  const q = qs(), appBack = host ? '' : [location.pathname + location.search, q.get('next') || ''].find(x => APP_AUTH.test(x)) || ''; // มาจากแอปมือถือ: ล็อกอินเสร็จกลับไปหน้ายืนยัน
  const social = w => { const p = new URLSearchParams({ ...(ref ? { ref } : {}), ...(src ? { src } : {}), ...(appBack ? { flow: APP_AUTH.exec(appBack).slice(1).join('_') } : {}) }).toString(); return `/api/oauth/${w}${p ? '?' + p : ''}`; }; // flow: Google/LINE กลับมาหน้ายืนยันเอง
  if (q.get('ref')) localStorage.setItem('ref', q.get('ref'));
  const ref = localStorage.getItem('ref') || '', src = srcTag(), appWeb = inAppWeb();
  // mfa = Google/LINE ล็อกอินแล้วรอรหัส 2FA, code = อีเมลล็อกอินแล้วรอรหัส 2FA, verify = รอยืนยันอีเมล · Worker คุยกับ Firebase ให้ เบราว์เซอร์ไม่ต้องต่อ Google
  let mode = q.get('mfa') ? 'mfa' : 'login', msg = q.get('error') || '', cred = null;
  const forms = {
    login: () => `<label>อีเมล</label><input name="email" type="email" autocomplete="email" required>
      <div class="k4-lrow"><label>รหัสผ่าน</label><a href="#" data-m="forgot">${UI1 ? L4('ลืมรหัสผ่าน', 'Forgot password?') : 'Forgot password?'}</a></div><div class="k4-pw"><input name="password" type="password" autocomplete="current-password" required><button type="button" class="k4-show" aria-pressed="false">${UI1 ? L4('แสดง', 'Show') : 'Show'}</button></div>`,
    register: () => `<label>อีเมล</label><input name="email" type="email" autocomplete="email" required>
      <label>รหัสผ่าน (อย่างน้อย 8 ตัว)</label><div class="k4-pw"><input name="password" type="password" minlength="8" autocomplete="new-password" required><button type="button" class="k4-show" aria-pressed="false">${UI1 ? L4('แสดง', 'Show') : 'Show'}</button></div>
      ${ref ? `<p class="muted">ชวนโดยโค้ด <b>${esc(ref)}</b> · จ่ายครั้งแรกได้เครดิตทั้งคู่</p>` : ''}
      <label class="agree" style="display:flex;gap:10px;align-items:flex-start;margin:14px 0 4px;font-size:14px;line-height:1.5;cursor:pointer"><input type="checkbox" name="agree" id="agree" required style="margin-top:3px;flex:none"><span>ฉันอ่านและยอมรับ<a href="/terms" target="_blank" rel="noopener">เงื่อนไขการใช้บริการและนโยบายความเป็นส่วนตัว</a> รวมถึงจะไม่ใช้ AI เข้าถึงหรือทดสอบเจาะระบบที่ไม่ได้รับอนุญาต</span></label>`,
    forgot: () => `<p class="muted">ใส่อีเมลที่สมัครไว้ เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้</p><label>อีเมล</label><input name="email" type="email" autocomplete="email" required>`,
    verify: () => `<p>เราส่งลิงก์ยืนยันไปที่ <b>${esc(cred?.email)}</b> แล้ว กดลิงก์ในอีเมล แล้วกลับมากดปุ่มด้านล่าง</p><p class="muted">ไม่เห็นอีเมล? ดูในจดหมายขยะ</p>`,
    code: () => `<p class="muted">บัญชีนี้เปิด 2FA ไว้ ใส่รหัส 6 หลักจากแอป Authenticator</p><label>รหัส 2FA</label><input name="code" inputmode="numeric" autocomplete="one-time-code" required autofocus>`,
  };
  forms.mfa = forms.code;
  const title = { login: 'เข้าสู่ระบบ', register: 'สมัครสมาชิก', forgot: 'ลืมรหัสผ่าน', verify: 'ยืนยันอีเมล', code: 'ยืนยันตัวตน 2 ขั้น', mfa: 'ยืนยันตัวตน 2 ขั้น' };
  const btn = { login: 'Log in', register: 'Sign up', forgot: 'Send link', verify: 'Verified, log in', code: 'Confirm', mfa: 'Confirm' };
  if (UI1) Object.assign(btn, { login: L4('เข้าสู่ระบบ', 'Log in'), register: L4('สร้างบัญชี', 'Sign up'), forgot: L4('ส่งลิงก์', 'Send link'), verify: L4('ยืนยันแล้ว เข้าสู่ระบบ', 'Verified, log in'), code: L4('ยืนยัน', 'Confirm'), mfa: L4('ยืนยัน', 'Confirm') });
  // ล็อกอินด้วย Google/LINE กลับมาที่ /chat เสมอ: จำปลายทางไว้ให้ chatView พาไปต่อ (เช่นลิงก์ต่ออายุจากอีเมลที่เปิดตอนยังไม่ได้ล็อกอิน)
  try { q.get('next') && !appBack ? sessionStorage.setItem('next', q.get('next')) : sessionStorage.removeItem('next'); } catch {}
  const done = async () => { localStorage.removeItem('ref'); try { sessionStorage.removeItem('next'); } catch {} await loadMe(); if (appBack && location.pathname === '/app/auth') return appAuth(); go(safeNext(q.get('next'))); };
  const send = async (action, code) => {
    const r = await api('/auth', { method: 'POST', body: { ...cred, action, ref, src, code, cf: cfToken() } }).catch(x => { if (x.data?.need2fa) return { need2fa: true }; throw x; });
    if (r.verify) { if (action === 'check') throw new Error('ยังไม่ได้ยืนยัน กดลิงก์ในอีเมลก่อน'); mode = 'verify'; msg = ''; return draw(); }
    if (r.need2fa) { mode = 'code'; msg = ''; return draw(); }
    await done();
  };
  const draw = () => {
    const tabs = mode === 'login' || mode === 'register';
    const html = `<div class="auth ${host ? 'auth-inline' : 'wrap k4-auth k4m k4m-auth' + (appBack ? ' k4m-app' : '')}">${UI1 ? host ? '' : '<div class="v-field v-lfield" id="lField" aria-hidden="true"></div><canvas class="v-lholo" id="lHolo" aria-hidden="true"></canvas>' : host || appBack || !k4Pub() ? '' : `<aside class="k4 k4m-art" aria-label="What you get with a Kyber account">${k4Art('horizon')}<div class="k4-acard"><p>Every frontier model. <i>One account.</i></p><ul>${['Claude, ChatGPT, Gemini and DeepSeek in one workspace', 'No card needed to sign up', 'Paid plans are paid by PromptPay', 'Same account on the web, desktop, Android and CLI'].map(t => `<li>${k4i('check', 'icon check')}${t}</li>`).join('')}</ul></div></aside>`}${host && tabs ? '' : `<div class="k4-auth-t">${appBack ? APP_LOGO : ''}<h1>${appBack && mode === 'login' ? L4('ล็อกอินเข้าแอป', 'Log in to the app') : !host && mode === 'login' ? (UI1 ? L4('ยินดีต้อนรับกลับ', 'Welcome back') : 'Welcome back') : !host && mode === 'register' ? (UI1 ? L4('สร้างบัญชี Kyber', 'Create your account') : 'Create your account') : title[mode]}</h1>${host ? '' : `<p class="k4-lead">${appBack && tabs ? L4('ล็อกอินแล้วกดยืนยันอีกครั้ง แอปจึงเข้าบัญชีได้', 'Log in here, then confirm to open your account in the app.') : mode === 'login' ? (UI1 ? L4('ใช้บัญชีเดียวกันทั้งเว็บ แอปคอม มือถือ และ API', 'One account for the web, desktop, phone and API.') : 'Log in to pick up where you left off.') : mode === 'register' ? (UI1 ? L4('สมัครไม่เสียเงิน เลือกแพลนหรือเติมเครดิตทีหลังได้', 'Signing up is free. Pick a plan or top up when you are ready.') : 'Signing up is free. Pick a plan or top up when you are ready.') : 'Claude, ChatGPT, Gemini และ DeepSeek ในที่เดียว ใช้ได้ทั้งมือถือ เว็บ และแอปบนคอม'}</p>`}</div>`}
      <div class="k4-abox">${tabs ? `<div class="tabs"><button class="${mode === 'login' ? 'on' : ''}" data-m="login">${UI1 ? L4('เข้าสู่ระบบ', 'Log in') : 'Log in'}</button><button class="${mode === 'register' ? 'on' : ''}" data-m="register">${UI1 ? L4('สมัคร', 'Sign up') : 'Sign up'}</button></div>` : ''}
      <form class="card" id="f">${tabs && (site.google || site.line) ? `<div class="social">${site.google && appWeb ? appWebNote(appWeb) : site.google ? `<a class="btn out" href="${social('google')}"><svg class="k4-g" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="#4285f4" d="M22.6 12q0-1.1-.2-2H12v4.3h6a5.1 5.1 0 0 1-2.2 3.2l3.5 2.8a11.1 11.1 0 0 0 3.3-8.3"/><path fill="#34a853" d="M12 23a11.3 11.3 0 0 0 7.4-2.7l-3.6-2.8A6.8 6.8 0 0 1 5.7 14L2 16.8A11.3 11.3 0 0 0 12 23"/><path fill="#fbbc05" d="M5.7 14a6.5 6.5 0 0 1 0-4L2 7.2a11 11 0 0 0 0 9.6z"/><path fill="#ea4335" d="M12 5.5a6 6 0 0 1 4.3 1.7l3.2-3.2A11 11 0 0 0 2 7.2L5.7 10A6.7 6.7 0 0 1 12 5.5"/></svg>Continue with Google</a>` : ''}
        ${site.line ? `<a class="btn out line" href="${social('line')}">Continue with LINE</a>` : ''}<div class="or"><span>หรือ</span></div></div>` : ''}
      ${forms[mode]()}
      ${site.turnstile && ['login', 'register', 'forgot', 'verify', 'code'].includes(mode) ? '<div id="cft" style="margin:12px 0"></div>' : ''}<div class="err" id="e">${esc(msg)}</div><button class="btn blue k4-pri" style="width:100%">${btn[mode]}${host ? '' : ' ' + k4i('arrow')}</button>
      ${mode === 'verify' ? '<div class="row" style="justify-content:center;margin-top:12px"><button type="button" class="btn out sm" id="resend">Resend link</button><a href="#" data-m="login">ใช้อีเมลอื่น</a></div>' : ''}
      ${mode === 'login' && window.PublicKeyCredential ? '<button type="button" class="k4-pk" id="pkl"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="4"/><path d="M2.5 20a6.5 6.5 0 0 1 10.2-5.3M17.5 12.5a2.5 2.5 0 1 1 1.6 2.3V17l-1 1 1 1-1.6 1.6-1.4-1.4v-4.4a2.5 2.5 0 0 1 1.4-2.3Z"/></svg>' + (UI1 ? L4('ใช้ Passkey', 'Log in with a Passkey') : 'Log in with a Passkey') + '</button>' : ''}
      ${!tabs && mode !== 'verify' ? '<p style="text-align:center;margin:12px 0 0"><a href="#" data-m="login">กลับไปเข้าสู่ระบบ</a></p>' : ''}
      ${mode === 'register' ? '' : '<p class="muted" style="text-align:center;margin:12px 0 0">การใช้งานถือว่ายอมรับ<a href="/terms">เงื่อนไขและนโยบายความเป็นส่วนตัว</a></p>'}</form></div></div>`;
    if (host) { if (!document.body.contains(host)) return; host.innerHTML = html; } else if (appBack) page(html); else pubPage('/login', html); // เปิดจากแอป: ไม่มีเมนูเว็บและการ์ดแนะนำ
    if (UI1 && !host) v1Need().then(() => window.V1P?.login(mode));
    (host || app).querySelectorAll('[data-m]').forEach(b => b.onclick = e => { e.preventDefault(); mode = b.dataset.m; msg = ''; draw(); });
    if (site.turnstile && $('#cft')) { // กันบอท (เปิดเมื่อแอดมินตั้ง Turnstile)
      const go = () => window.turnstile.render('#cft', { sitekey: site.turnstile, theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', ...(UI1 && { size: 'flexible' }) });
      if (window.turnstile) go(); else { const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.onload = go; document.head.append(sc); }
    }
    const busy = (b, on) => { b.disabled = on; b.classList.toggle('loading', on); };
    (host || app).querySelectorAll('.k4-show').forEach(b => b.onclick = () => { const i = b.previousElementSibling, on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.textContent = UI1 ? on ? L4('ซ่อน', 'Hide') : L4('แสดง', 'Show') : on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', String(on)); });
    $('#pkl')?.addEventListener('click', async e => { const pb = e.currentTarget; busy(pb, true); $('#e').textContent = ''; try { await passkeyLogin(); await done(); } catch (x) { if (x.name !== 'NotAllowedError') $('#e').textContent = x.message; busy(pb, false); } });
    $('#inapp')?.addEventListener('click', e => { const u = openOutside(); if (appWeb.app === 'LINE') { u.searchParams.set('openExternalBrowser', '1'); location.href = u.href; } else if (appWeb.android) location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(u.href)};end`; else copy(u.href, e.currentTarget); });
    $('#resend')?.addEventListener('click', async e => {
      busy(e.target, true);
      try { await send('login'); } catch (x) { $('#e').textContent = x.message; busy(e.target, false); }
    });
    // สมัครด้วย Google / LINE ก็ต้องติ๊กยอมรับข้อตกลงก่อน
    if (mode === 'register') for (const l of document.querySelectorAll('#f .social a')) l.onclick = ev => { if ($('#agree')?.checked) return; ev.preventDefault(); $('#e').textContent = 'ติ๊กยอมรับเงื่อนไขการใช้บริการก่อนสมัคร'; $('#agree')?.focus(); };
    $('#f').onsubmit = async e => {
      e.preventDefault(); const b = e.submitter || $('#f .btn.blue'); busy(b, true); $('#e').textContent = '';
      const body = Object.fromEntries(new FormData(e.target));
      try {
        if (mode === 'mfa') { await api('/login/mfa', { method: 'POST', body: { ...body, token: q.get('mfa') } }); return await done(); }
        if (mode === 'forgot') { await api('/auth', { method: 'POST', body: { action: 'forgot', email: body.email, cf: cfToken() } }); $('#e').innerHTML = '<span class="ok">ถ้ามีบัญชีนี้ เราส่งลิงก์ไปที่อีเมลแล้ว (ดูในจดหมายขยะด้วย)</span>'; return busy(b, false); }
        if (mode === 'verify') return await send('check');
        if (mode === 'code') return await send('check', body.code);
        cred = { email: body.email, password: body.password }; // เก็บในหน่วยความจำหน้านี้เท่านั้น ใช้ตอนกด "ยืนยันแล้ว"
        await send(mode);
      } catch (x) { $('#e').textContent = x.message; busy(b, false); try { window.turnstile?.reset(); } catch { /* ไม่มีวิดเจ็ต */ } }
    };
  };
  draw();
}
const appWebNote = a => { const tap = a.app === 'LINE' || a.android; return `<div class="k4-inapp"><p>${L4(`Google ไม่ให้เข้าสู่ระบบในหน้าเว็บของแอป ${a.app} ${tap ? 'เปิดหน้านี้ในเบราว์เซอร์ก่อน' : 'กดเมนู ••• แล้วเลือกเปิดในเบราว์เซอร์ หรือคัดลอกลิงก์ไปวางใน Safari'} หรือใช้อีเมลกับรหัสผ่านด้านล่างได้เลย`, `Google does not allow signing in inside the ${a.app} app. ${tap ? 'Open this page in your browser first' : 'Tap ••• and choose to open it in your browser, or paste the link in Safari'}, or use an email and password below.`)}</p><button type="button" class="btn out" id="inapp">${tap ? L4('เปิดในเบราว์เซอร์', 'Open in browser') : L4('คัดลอกลิงก์', 'Copy link')}</button></div>`; };
// แคชแชตในเครื่อง: เปิดแชตเก่าได้ทันทีจากข้อมูลในเบราว์เซอร์ แล้วอัปเดตจากเซิร์ฟเวอร์ตามหลัง
// เก็บ 20 แชตล่าสุดของบัญชีที่ล็อกอินอยู่ · ลบทั้งหมดเมื่อออกจากระบบ, session หมด หรือเปลี่ยนบัญชี (เครื่องที่ใช้ร่วมกัน)
const KC = 'kc:', KC_MAX = 20, KC_BYTES = 3e5;
// ออกจากระบบ: ปิดแจ้งเตือนของเครื่องนี้ ล้าง key ของแอปคอม แคชแชต และข้อความที่พิมพ์ค้าง (คนถัดไปที่ใช้เครื่องนี้ต้องไม่ได้ของบัญชีเดิม)
const signOut = async () => {
  await disablePush().catch(() => {});
  try { await window.astraDesktop?.agent?.clearKey?.(); } catch { /* แอปคอมรุ่นเก่า */ }
  await api('/logout', { method: 'POST' }).catch(() => {});
  me = null; kcClear();
  try { Object.keys(sessionStorage).filter(k => k.startsWith('draft:')).forEach(k => sessionStorage.removeItem(k)); } catch { /* ไม่มีที่เก็บ */ }
  go('/');
};
const kcClear = () => { try { Object.keys(localStorage).filter(k => k.startsWith(KC)).forEach(k => localStorage.removeItem(k)); } catch { /* ไม่มีที่เก็บ */ } };
const kcRaw = id => { try { return localStorage.getItem(KC + 'c' + id); } catch { return null; } };
const kcPut = (id, list) => { try {
  let idx = JSON.parse(localStorage.getItem(KC + 'idx') || '[]').filter(x => x !== id); const s = JSON.stringify(list);
  if (list.at(-1)?.role !== 'assistant' || s.length > KC_BYTES) { localStorage.removeItem(KC + 'c' + id); return localStorage.setItem(KC + 'idx', JSON.stringify(idx)); } // ข้อความล่าสุดยังไม่มีคำตอบ = ไม่เก็บ (กันต่อสตรีมซ้ำจากข้อมูลเก่า)
  idx.unshift(id); for (const old of idx.splice(KC_MAX)) localStorage.removeItem(KC + 'c' + old);
  localStorage.setItem(KC + 'c' + id, s); localStorage.setItem(KC + 'idx', JSON.stringify(idx));
} catch { kcClear(); } }; // ที่เก็บเต็ม: ล้างแคชทั้งหมด
const kcOwner = () => { try { if (!me || localStorage.getItem(KC + 'own') !== me.email) { kcClear(); if (me) localStorage.setItem(KC + 'own', me.email); } } catch { /* */ } };
const loadMe = async () => { me = await api('/me').catch(() => null); kcOwner(); if (me?.plan) me.plan = biLang(me.plan); try { me ? localStorage.setItem('li', '1') : localStorage.removeItem('li'); } catch { /* ไม่มีที่เก็บ */ } }; // li = เคยล็อกอิน: theme.js ขอข้อมูลแชตล่วงหน้าเฉพาะคนที่ล็อกอิน

// ลูกค้าที่จ่ายไว้ก่อนมีรอบย่อย: บอกว่าแบบเดิมใช้ได้ถึงวันไหน
const capsNote = u => u?.capsAt > Date.now() && me?.plan?.caps ? L4(` · ลิมิตแบบเดิมใช้ได้ถึง ${when(u.capsAt)} รอบที่จ่ายหลังจากนั้น ${capsLine(me.plan.caps)}`, ` · You keep today’s rule until ${when(u.capsAt)}. After that, ${capsLine(me.plan.caps)}`) : '';
// ---------- แนบไฟล์: แปลงเป็นข้อความในเบราว์เซอร์ก่อนส่ง ----------
const CDN = 'https://cdn.jsdelivr.net/npm/', PDFJS = CDN + 'pdfjs-dist@3.11.174/';
const LIBS = { // ล็อกเวอร์ชัน + SRI: ถ้าไฟล์บน CDN ถูกแก้ เบราว์เซอร์จะไม่รัน
  pdf: [PDFJS + 'build/pdf.min.js', 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e'],
  pdfWorker: [PDFJS + 'build/pdf.worker.min.js', 'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2'],
  mammoth: [CDN + 'mammoth@1.8.0/mammoth.browser.min.js', 'sha384-/cXAMbzovUIKbBERjPmR3SnPTh8siWr5lsvFYj1Uq4XP0yaJUZJmsh0YXyGv5P0y'],
  jszip: [CDN + 'jszip@3.10.1/dist/jszip.min.js', 'sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG'],
  xlsx: [CDN + 'xlsx@0.18.5/dist/xlsx.full.min.js', 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw'],
  xlsxStyle: [CDN + 'xlsx-js-style@1.2.0/dist/xlsx.bundle.js', 'sha384-OUW9euuUyxyHcAhTqbhI+Iyb8LMssXt/cpz0yXhs9UWG2/R/uaWdakx/4cfww7Vb'], // เขียน Excel แบบมีสีพื้น/ตัวหนา/รูปแบบตัวเลข
  pptx: [CDN + 'pptxgenjs@3.12.0/dist/pptxgen.bundle.js', 'sha384-Cck14aA9cifjYolcnjebXRfWGkz5ltHMBiG4px/j8GS+xQcb7OhNQWZYyWjQ+UwQ'], // สไลด์ PowerPoint
  html2pdf: [CDN + 'html2pdf.js@0.10.2/dist/html2pdf.bundle.min.js', 'sha384-aBc0BOllaGWrQx51DYt978St/L7B+21jzNGc4N/jnGD0NxGwj8S/ftRgW0AkXIak'], // PDF จริง (วาดจากหน้าเว็บ ภาษาไทยไม่เพี้ยน)
  docx: [CDN + 'docx@8.5.0/build/index.umd.js', 'sha384-4xaIisuLEy2lo2HkB2C4rEf7v8jbTb2kuogX6TkuEt9feTWKBSFSOzsqNNbV+sKh'], // สร้าง Word .docx จริง
};
const FILE_MAX = 700000, FILES_MAX = 20, IMG_MAX = 20, RAW_MAX = 20e6, ATT_MAX = 1.8e6; // ตัวอักษรต่อไฟล์, จำนวนไฟล์, ขนาดไฟล์ดิบ
// วางข้อความยาวเกินที่ช่องแชตรับได้ (20,000 ตัวอักษร เท่าเซิร์ฟเวอร์) = แนบเป็นไฟล์ .txt ให้ทันที เดิมขึ้น error ตอนกดส่ง หรือถูกตัดท้ายทิ้งเงียบ ๆ
// take(ข้อความ) เก็บเป็นไฟล์แล้วคืน true · คืน false = ตอนนี้รับไฟล์ไม่ได้ ปล่อยเป็นข้อความตามเดิม · max(ช่อง) = เพดานของช่องนั้น (0 = ไม่ใช่ช่องแชต)
const PASTE_MAX = 20000, PASTE_MIN = 1000; // วางไม่กี่คำต่อท้ายข้อความที่ยาวอยู่แล้ว = ยังเป็นข้อความ
const pasteName = (used = []) => { const b = L4('ข้อความที่วาง', 'Pasted text'); let s = b + '.txt', n = 1; while (used.includes(s)) s = `${b} ${++n}.txt`; return s; };
const pasteSaid = n => toast(n > FILE_MAX ? L4(`ข้อความยาว ${n.toLocaleString()} ตัวอักษร แนบเป็นไฟล์ให้ ${FILE_MAX.toLocaleString()} ตัวแรก`, `The text has ${n.toLocaleString()} characters, so the first ${FILE_MAX.toLocaleString()} are attached as a file`)
  : L4(`ข้อความยาว ${n.toLocaleString()} ตัวอักษร แนบเป็นไฟล์ให้แล้ว`, `The text has ${n.toLocaleString()} characters, so it is attached as a file`), 'ok', { ms: 4000 });
const fileCut = t => t.length > FILE_MAX ? t.slice(0, FILE_MAX) + `\n…(ไฟล์ยาวเกิน ตัดเหลือ ${FILE_MAX.toLocaleString()} ตัวอักษรแรก)` : t;
function pasteInto(files, text) { // files = ไฟล์แนบของช่องนั้น ({name, text}) · false = ใส่เพิ่มไม่ได้แล้ว
  if (files.length >= FILES_MAX) return false; text = fileCut(text);
  if (new Blob([...files.map(f => f.text || ''), text]).size > ATT_MAX) { toast(L4('ไฟล์แนบรวมกันเกิน 1.8MB ต่อข้อความ แบ่งส่งทีละส่วน', 'The attached files are over 1.8 MB for one message. Send them in parts.'), 'bad'); return false; }
  files.push({ name: pasteName(files.map(f => f.name)), text, paste: true }); return true;
}
// ส่งแต่ไฟล์ที่วางมาโดยไม่พิมพ์อะไร: คำสั่งมักอยู่ในข้อความนั้นเอง
const pasteAsk = files => files.length && files.every(f => f.paste) ? L4('ทำตามข้อความในไฟล์นี้', 'Follow the text in this file') : '';
function longPaste(el, take, max = () => PASTE_MAX) {
  let was = null; const grab = t => { t = t.replace(/\r\n?/g, '\n').trim(); if (!t || !take(t)) return false; pasteSaid(t.length); return true; };
  el.addEventListener('paste', e => {
    const ta = e.target, lim = ta.matches?.('textarea') ? max(ta) : 0; if (!lim || e.defaultPrevented || e.clipboardData?.files.length) return;
    const t = e.clipboardData?.getData('text/plain') || '', a = ta.selectionStart, b = ta.selectionEnd;
    if (t.length < PASTE_MIN || ta.value.length - (b - a) + t.length <= lim || !grab(t)) return;
    e.preventDefault(); if (b > a) { ta.setRangeText('', a, b, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  // แป้นพิมพ์มือถือบางตัวใส่ข้อความจากคลิปบอร์ดโดยไม่มีเหตุการณ์ paste และการลากข้อความมาวาง: ดูว่าก้อนไหนเพิ่งเพิ่มเข้ามา
  el.addEventListener('beforeinput', e => { was = e.target.matches?.('textarea') ? e.target.value : null; });
  el.addEventListener('input', e => {
    const ta = e.target, p = was, v = ta.value; was = null; if (p == null || !/^insert/.test(e.inputType || '') || v.length - p.length < PASTE_MIN) return;
    const lim = max(ta); if (!lim || v.length <= lim) return;
    let i = 0, j = 0; while (i < p.length && p[i] === v[i]) i++; while (j < p.length - i && p[p.length - 1 - j] === v[v.length - 1 - j]) j++;
    if (!grab(v.slice(i, v.length - j))) return;
    ta.value = v.slice(0, i) + v.slice(v.length - j); ta.setSelectionRange(i, i); ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function fileSheet(name, text) { // ดูข้อความในไฟล์ที่แนบ (สิ่งที่ AI ได้อ่าน)
  const SHOW = 100000, t = String(text).replace(/ ?\[\[(?:zipref|pyfile):[0-9a-f]+\]\]/g, '');
  document.querySelector('.toast')?.remove(); // ข้อความแจ้งตอนวางไม่บังเนื้อหา
  sheet(name, `<p class="muted fview-n">${t.length.toLocaleString()} ${L4('ตัวอักษร', 'characters')}${t.length > SHOW ? L4(` · แสดง ${SHOW.toLocaleString()} ตัวแรก`, ` · showing the first ${SHOW.toLocaleString()}`) : ''}</p><div class="fview" tabindex="0">${esc(t.slice(0, SHOW))}</div><div class="sheet-acts"><button type="button" class="btn out" data-fcopy>${L4('คัดลอกทั้งหมด', 'Copy all')}</button></div>`,
    d => { d.querySelector('[data-fcopy]').onclick = () => navigator.clipboard.writeText(t).then(() => toast(L4('คัดลอกแล้ว', 'Copied'), 'ok'), () => toast(L4('คัดลอกไม่ได้', 'Could not copy'), 'bad')); });
}
const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|jsonc|xml|ya?ml|toml|ini|env|log|html?|css|scss|sass|less|m?js|cjs|jsx|ts|tsx|vue|svelte|py|ipynb|rb|php|java|kt|kts|swift|go|rs|c|h|cpp|hpp|cc|cs|m|mm|sh|bash|zsh|ps1|bat|sql|r|lua|luau|dart|scala|pl|ex|exs|erl|hs|clj|gradle|conf|cfg|properties|tex|srt|vtt|gd|tscn|tres)$/i;
const loading = {};
LIBS.katexCss = CDN + 'katex@0.16.11/dist/katex.min.css';
LIBS.katex = [CDN + 'katex@0.16.11/dist/katex.min.js', 'sha384-7zkQWkzuo3B5mTepMUcHkMB5jZaolc2xDwL6VFqjFALcbeS9Ggm/Yr2r3Dy4lfFg'];
LIBS.mermaid = [CDN + 'mermaid@10.9.8/dist/mermaid.min.js', 'sha384-N3QqR/7q+xm3BGX+CBbNI8AUmRRqcsDzToy+0z1NLDI0QmTKW8zvwLvqulJgk3dP']; // 10.9.4+ ปิดช่อง XSS ในป้ายข้อความของแผนภาพ
let katexCssLoaded = false;
async function renderRich(root = app) {
  root.querySelectorAll('.msg table:not([data-x])').forEach(tb => { // ตารางในคำตอบ: ดาวน์โหลดเป็นไฟล์ Excel ได้ (CSV + BOM ให้ Excel อ่านภาษาไทยถูก)
    tb.dataset.x = '1'; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn out sm tbl-x'; b.innerHTML = ic('download', 'sm') + ' Excel';
    b.onclick = () => { const csv = [...tb.rows].map(r => [...r.cells].map(c => { const v = c.innerText.trim(); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'table-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
    (tb.closest('.tw') || tb).after(b);
  });
  const maths = root.querySelectorAll('.math-b:not([data-done]), .math-i:not([data-done])');
  if (maths.length) {
    if (!katexCssLoaded) { katexCssLoaded = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = LIBS.katexCss; document.head.append(l); }
    await lib('katex').catch(() => null);
    if (window.katex) maths.forEach(el => {
      el.dataset.done = '1';
      try { katex.render(el.dataset.tex, el, { displayMode: el.classList.contains('math-b'), throwOnError: false }); } catch {}
    });
  }
  const diagrams = root.querySelectorAll('.mermaid:not([data-processed])');
  if (diagrams.length) {
    await lib('mermaid').catch(() => null);
    if (window.mermaid) {
      try { mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'strict' }); await mermaid.run({ nodes: [...diagrams] }); } catch {}
    }
  }
}

const lib = k => loading[k] ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = LIBS[k][0]; if (LIBS[k][1]) { s.integrity = LIBS[k][1]; s.crossOrigin = 'anonymous'; }
  s.onload = ok; s.onerror = () => { delete loading[k]; no(new Error('โหลดตัวอ่านไฟล์ไม่ได้ ลองใหม่อีกครั้ง')); };
  document.head.append(s);
});
async function pdfLib() {
  await lib('pdf');
  const o = pdfjsLib.GlobalWorkerOptions;
  if (!o.workerSrc) try { // โหลด worker แบบตรวจ SRI แล้วรันจาก blob
    const t = await (await fetch(LIBS.pdfWorker[0], { integrity: LIBS.pdfWorker[1] })).text();
    o.workerSrc = URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
  } catch { o.workerSrc = LIBS.pdfWorker[0]; }
  return pdfjsLib;
}
// ดาวน์โหลด Word .docx จริงจาก Markdown: หัวข้อ, ย่อหน้า, รายการ, ตาราง, ตัวหนา/เอียง, ลิงก์, รูปและโลโก้
const DOC_PIC = /!\[([^\]\n]*)\]\(\s*<?((?:https?:\/\/|\/(?:api|logo)\/|data:image\/)[^)\s>]+)>?[^)]*\)/, DOC_LINK = /\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/;
async function mdDocx(src, name) {
  await lib('docx'); const D = window.docx, kids = [], lines = String(src).replace(/\r/g, '').split('\n');
  // รูปโหลดมาก่อนทั้งหมด · เปิดไม่ได้ = เหลือแค่คำบรรยาย ไม่ทิ้งโค้ด Markdown ไว้ในไฟล์
  const pics = new Map(), urls = [...new Set([...String(src).matchAll(new RegExp(DOC_PIC, 'g'))].map(m => m[2]))].slice(0, 40);
  if (urls.length) { await loadOnce('/slides.js').catch(() => {}); await Promise.all(urls.map(async u => { const p = await window.SLD?.picture(u); if (p) pics.set(u, p); })); }
  const alone = t => new RegExp(`^(?:\\s*${DOC_PIC.source})+\\s*$`).test(t), plain = t => t.replace(new RegExp(DOC_PIC, 'g'), '$1').replace(new RegExp(DOC_LINK, 'g'), '$1');
  const image = ([, alt, url], solo, cell, o) => { // โลโก้: เดี่ยว ๆ 1 นิ้ว ในตาราง 36 px ในประโยคสูงพอดีบรรทัด · รูปใหญ่: เต็มความกว้างหน้า ในตารางย่อพอดีช่อง
    const p = pics.get(url); if (!p) return new D.TextRun({ text: alt, ...o }); const logo = Math.max(p.w, p.h) <= 160, [W, H] = cell ? logo ? [110, 36] : [150, 150] : !logo ? [600, 760] : solo ? [96, 96] : [110, 22], f = Math.min(1, W / p.w, H / p.h);
    return new D.ImageRun({ data: Uint8Array.from(atob(p.src.split(',')[1]), c => c.charCodeAt(0)), transformation: { width: Math.round(p.w * f), height: Math.round(p.h * f) }, altText: { name: alt || 'image', title: alt, description: alt } });
  };
  const runs = (t, o = {}, cell = false) => { const solo = alone(t); return String(t).split(/(!\[[^\]\n]*\]\([^)\n]+\)|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/).filter(Boolean).map(p => {
    const pic = p[0] === '!' && DOC_PIC.exec(p), a = p[0] === '[' && DOC_LINK.exec(p); if (pic) return image(pic, solo, cell, o); if (a) return new D.ExternalHyperlink({ link: a[2], children: [new D.TextRun({ text: a[1].replace(/\*\*/g, ''), color: '1D4ED8', underline: {}, ...o })] });
    return p.startsWith('**') ? new D.TextRun({ text: plain(p.slice(2, -2)), bold: true, ...o }) : p.startsWith('`') ? new D.TextRun({ text: p.slice(1, -1), font: 'Consolas', ...o }) : p.length > 2 && p[0] === '*' ? new D.TextRun({ text: plain(p.slice(1, -1)), italics: true, ...o }) : new D.TextRun({ text: p, ...o });
  }); };
  const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim());
  // บทในเล่มรายงานหรือวิทยานิพนธ์: ใช้ TH Sarabun New 16 หัวข้อสีดำ ตามที่เล่มไทยใช้กัน · ชื่อตารางกับหัวข้อต้องอยู่หน้าเดียวกับสิ่งที่ตามมา
  const book = /^\s*#\s+บทที่\s*\d/.test(src), beforeTable = i => { while (++i < lines.length && !lines[i].trim()); return /^\s*\|.*\|\s*$/.test(lines[i] || ''); };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], h = /^(#{1,4})\s+(.*)$/.exec(l);
    if (h) { kids.push(new D.Paragraph({ heading: [D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3, D.HeadingLevel.HEADING_4][h[1].length - 1], keepNext: true, children: runs(h[2]) })); continue; }
    if (/^\s*\|.*\|\s*$/.test(l)) { const rows = []; let side = []; while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(cells(lines[i])); else side = cells(lines[i]).map(c => (/^:-+:$/.test(c) ? D.AlignmentType.CENTER : /-:$/.test(c) ? D.AlignmentType.RIGHT : undefined)); i++; } i--;
      const w = Math.max(...rows.map(r => r.length)), long = Array.from({ length: w }, (_, c) => Math.max(...rows.map(r => Math.min(34, Math.max(6, plain(r[c] || '').replace(/[*`\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length + 1))))), all = long.reduce((x, y) => x + y, 0), b = { style: D.BorderStyle.SINGLE, size: 4, color: '999999' }, art = rows.some(r => r.some(x => DOC_PIC.test(x)));
      kids.push(new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, columnWidths: long.map(n => Math.round(9026 * n / all)), rows: rows.map((r, k) => new D.TableRow({ tableHeader: k === 0, cantSplit: true, children: Array.from({ length: w }, (_, c) => new D.TableCell({ verticalAlign: art ? D.VerticalAlign.CENTER : undefined, width: { size: Math.round(9026 * long[c] / all), type: D.WidthType.DXA }, borders: { top: b, bottom: b, left: b, right: b }, shading: k === 0 ? { fill: 'E8EEF7' } : undefined, children: [new D.Paragraph({ alignment: side[c], children: runs(r[c] ?? '', k === 0 ? { bold: true } : {}, true) })] })) })) }));
      kids.push(new D.Paragraph('')); continue; }
    const li = /^(\s*)[-*•]\s+(.*)$/.exec(l); if (li) { kids.push(new D.Paragraph({ bullet: { level: Math.min(3, li[1].length >> 1) }, children: runs(li[2]) })); continue; }
    const nl = /^(\s*)(\d+)[.)]\s+(.*)$/.exec(l); if (nl) { kids.push(new D.Paragraph({ indent: { left: 360 }, children: runs(nl[2] + '. ' + nl[3]) })); continue; }
    if (/^---+$/.test(l.trim())) { kids.push(new D.Paragraph({ border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: 'BBBBBB' } } })); continue; }
    if (l.trim()) kids.push(new D.Paragraph({ spacing: { after: 120 }, keepNext: beforeTable(i), alignment: alone(l) ? D.AlignmentType.CENTER : undefined, children: runs(l.replace(/^>\s?/, '')) }));
  }
  const doc = new D.Document({ styles: { default: { document: { run: book ? { font: 'TH Sarabun New', size: 32 } : { font: 'Tahoma', size: 22 } }, ...(book && Object.fromEntries([40, 36, 32, 32].map((size, n) => ['heading' + (n + 1), { run: { font: 'TH Sarabun New', size, bold: true, color: '000000' }, paragraph: { spacing: { before: n ? 240 : 0, after: 120 }, ...(!n && { alignment: D.AlignmentType.CENTER }) } }]))) } }, sections: [{ children: kids }] });
  const a = document.createElement('a'); a.href = URL.createObjectURL(await D.Packer.toBlob(doc)); a.download = name.replace(/\.(docx?|md|pdf)$/i, '') + '.docx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const tok = n => n > 1000 ? '~' + Math.round(n / 3 / 100) / 10 + 'k token' : '~' + Math.ceil(n / 3) + ' token';
const FILE_RE = /\n*\[\[file:([^\]\n]+)\]\]\n([\s\S]*?)\n\[\[\/file\]\]/g;
const KD_RE = /\n\n\[Kyber Design\]\n[\s\S]*?(?=\n\n\[ไฟล์ทั้งหมดในโปรเจกต์\]|\n\n\[\[file:|\n\n!\[รูปที่แนบ|\n\n\[แนบรูป|$)/g; // รายละเอียดจุดที่วงบนหน้าตัวอย่าง: ส่งให้ AI อ่าน ไม่แสดงในบับเบิล (Code และ Chat)
// ข้อความที่ระบบส่งแทนผู้ใช้ (ตรวจผลลัพธ์ ผลเทสต์ ฯลฯ) เขียนเป็นไทย: ผู้ใช้สั่งงานเป็นอังกฤษก็ได้คำตอบไทยกลับมา จึงบอกภาษาไปด้วย (Code และแชต)
const EN_NOTE = '\n\n[Write your reply in English.]', inEnglish = s => { const t = String(s || '').split('\n\n[')[0]; return /[a-z]{3}/i.test(t) && !/[ก-๙]/.test(t); };
const askedInEnglish = msgs => inEnglish((msgs || []).filter(x => x.role === 'user' && !x.auto && !/^(?:ตรวจผลลัพธ์อัตโนมัติ|\[ผล(?:งานเบื้องหลัง|รัน Python|จากเครื่อง))/.test(x.content || '')).at(-1)?.content);
const withFiles = (text, files) => text + files.map(f => `\n\n[[file:${f.name}]]\n${f.text}\n[[/file]]`).join('');

// เลื่อนตามคำตอบใหม่เฉพาะตอนผู้ใช้อยู่ท้ายบทสนทนา: เลื่อนขึ้นไปอ่านเองเมื่อไรหยุดตามทันที กลับลงมาถึงท้ายเมื่อไรตามต่อ
const AWAY = new WeakMap(); let handAt = -1e4; // กล่องบทสนทนา → { ตำแหน่งและระยะเลื่อนล่าสุด, กำลังอ่านข้างบน, ท้ายบทสนทนาช่วง 0.4 วิที่ผ่านมา } · เวลาล่าสุดที่ผู้ใช้ขยับเอง
for (const t of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(t, () => { handAt = performance.now(); }, { capture: true, passive: true });
const maxOf = b => b.scrollHeight - b.clientHeight, leftOf = b => maxOf(b) - b.scrollTop, noteTop = (b, on, log = [], pin = false) => AWAY.set(b, { top: b.scrollTop, max: maxOf(b), on, log, pin }); // pin = อยู่ท้ายสุดและยังไม่มีใครเลื่อนขึ้น
const lately = (b, o) => { const t = performance.now(); o.log = o.log.filter(x => t - x[0] < 400); o.log.push([t, maxOf(b)]); return o.log[0][1]; };
const toEnd = b => {
  b.scrollTop = b.scrollHeight; noteTop(b, false, [], true);
  if (!b.id) return;
  // ตัวที่ตั้งความสูงช่องพิมพ์ (--v-dock ฯลฯ) ต้องตั้งในเฟรมถัดไป ไม่งั้นกล่องนี้เปลี่ยนขนาดซ้อนในรอบวัดเดียวกัน แล้วเบราว์เซอร์แจ้ง "ResizeObserver loop"
  AWAY.ro ||= new ResizeObserver(es => { for (const e of es) { const at = e.target._box || e.target, o = AWAY.get(at); if (o?.pin && !o.on) toEnd(at); } }); // คีย์บอร์ดเปิดหรือช่องพิมพ์สูงขึ้น: ท้ายบทสนทนาต้องยังอยู่เหนือช่องพิมพ์
  if (!b._keep) { b._keep = true; AWAY.ro.observe(b); }
  const z = b.lastElementChild; if (z !== b._last) { if (b._last) AWAY.ro.unobserve(b._last); b._last = z; if (z) { z._box = b; AWAY.ro.observe(z); } } // ชิ้นสุดท้ายสูงขึ้นหรือถูกวาดใหม่ทีหลัง (เช่นการ์ดผลตรวจ): ต้องไม่จมใต้ช่องพิมพ์
}; // จดตำแหน่งทันที: คำตอบที่ไหลเร็วบนเครื่องช้าต้องไม่กลบการเลื่อนทีละนิดของนิ้ว
const followEnd = (root, sel) => {
  root.addEventListener('scroll', e => {
    const b = e.target; if (!b.matches?.(sel)) return; const o = AWAY.get(b); if (!o) return noteTop(b, false);
    const left = leftOf(b), end = lately(b, o);
    if (o.on && (left <= 1 || b.scrollTop > o.top && (left < 24 || b.scrollTop >= end - 2))) return toEnd(b); // ลงมาถึงท้าย (หรือท้ายเมื่อครู่ ถ้าข้อความใหม่เพิ่งต่อเข้ามา)
    const back = b.scrollTop < o.top - .5 && !(left <= 1 && maxOf(b) < o.max), up = back && performance.now() - handAt < 1500; // หน้าหดเองจนชิดท้าย ไม่ใช่ผู้ใช้เลื่อน
    noteTop(b, o.on || up, o.log, !back && (o.pin || left <= 1));
  }, { capture: true, passive: true });
  // รูปและวิดีโอที่โหลดเสร็จทีหลังดันเนื้อหาลง: หน้าที่อยู่ท้ายสุดต้องยังเห็นคำตอบล่าสุด (เปิดโปรเจกต์ที่ AI ตรวจผลด้วยภาพ)
  for (const t of ['load', 'loadedmetadata']) root.addEventListener(t, e => { const b = e.target.closest?.(sel), o = b && AWAY.get(b); if (o?.pin && !o.on) toEnd(b); }, true);
  for (const t of ['pointerdown', 'keydown']) root.addEventListener(t, e => { const b = e.target.closest?.(sel), o = b && AWAY.get(b); if (o) o.pin = false; }, { capture: true, passive: true }); // กดอะไรในบทสนทนาแล้ว (เช่นกางขั้นตอนที่มีรูป) = กำลังดูตรงนั้น
};
followEnd(document, '#msgs, #cmsgs, #cwmsgs, .think-b'); // .think-b = กล่องความคิดที่กำลังไหล
const isAway = b => { const o = AWAY.get(b); if (!o) return false; lately(b, o); return o.on && leftOf(b) > .3; }, nearBottom = b => !isAway(b) && leftOf(b) < 120;
// วาดบทสนทนาเดิมซ้ำ (คำตอบจบ กดโหวต ย้อนไฟล์): ถ้ากำลังอ่านข้างบนให้อยู่ที่เดิม · คืนตำแหน่งที่ต้องกลับไป หรือ null = ไปท้าย
const readingAt = (box, m, id) => { const k = box._chat, same = m && k && (k.m === m || k.id === id && k.text === m.content); box._chat = m && { m, id, text: m.content }; return same && isAway(box) ? box.scrollTop : null; };
// ---------- เงื่อนไขการใช้บริการ ----------
const TERMS = [
  ['1. บริการ', 'Kyber (เดิมคือ AstraCode) ซึ่งพัฒนาโดย Hypatia ให้บริการแชตกับโมเดล AI จากผู้ให้บริการหลายราย (เช่น OpenAI, Anthropic, Google, DeepSeek, Moonshot) ผ่านเว็บไซต์ รายชื่อโมเดลที่ใช้ได้ขึ้นอยู่กับแพลน และอาจเปลี่ยนแปลงได้ตามความพร้อมของผู้ให้บริการ'],
  ['2. บัญชีผู้ใช้', 'ผู้ใช้ต้องให้อีเมลที่ใช้งานได้ และรักษารหัสผ่านเป็นความลับ บัญชีหนึ่งใช้ได้หนึ่งคน ห้ามแชร์ ขาย หรือให้เช่าบัญชี หากพบการใช้งานผิดเงื่อนไข เราอาจระงับบัญชีโดยไม่คืนเงิน'],
  ['3. แพลนและการชำระเงิน', 'แพลนแบบชำระเงินมีอายุ 30 วัน (รายเดือน) หรือ 365 วัน (รายปี) นับจากวันที่ชำระเงินได้รับการอนุมัติ การต่ออายุแพลนเดิมจะบวกเวลาต่อจากวันหมดอายุเดิม ถ้าลิมิตรอบเดือนเต็มแล้วตอนชำระเงิน ระบบเริ่มลิมิตรอบใหม่ให้ทันที และนับเวลาใหม่จากวันนั้นแทนส่วนที่เหลือของรอบที่ใช้หมดแล้ว ชำระได้ทั้งผ่าน PromptPay (แนบสลิปเพื่อตรวจอัตโนมัติ/โดยแอดมิน) หรือหักจากเครดิตที่เติมไว้ สลิปปลอม สลิปซ้ำ หรือยอดไม่ตรงจะไม่ได้รับการอนุมัติ'],
  ['4. การคืนเงิน', 'ไม่คืนเงินหลังเปิดใช้แพลนแล้ว ยกเว้นกรณีระบบขัดข้องจนใช้งานไม่ได้ต่อเนื่องเกิน 72 ชั่วโมงโดยเป็นความผิดของเรา ซึ่งจะคืนเงินหรือชดเชยวันใช้งานตามสัดส่วน ติดต่อแอดมินภายใน 7 วันนับจากวันที่เกิดปัญหา'],
  ['4.1 เครดิตและ API', 'เครดิต (เดิมเรียกว่า Wallet) คือยอดเงินบาทในบัญชีของคุณ ใช้จ่ายค่าแพลน ค่า API สำหรับนักพัฒนา และค่าใช้งานเมื่อลิมิตแพลนเต็ม (ถ้าเปิดไว้) คิดตามราคาต่อ token ที่แสดงในหน้าราคา เครดิตไม่มีวันหมดอายุ แต่ถอนเป็นเงินสดไม่ได้ ส่วนที่ได้จากคูปองและการชวนเพื่อนไม่มีมูลค่าเป็นเงิน'],
  ['5. ลิมิตการใช้งาน', 'แต่ละแพลนมีลิมิตรายเดือน (รอบ 30 วัน) แสดงเป็น % ในหน้าแชต บางแพลนกำหนดสัดส่วนที่ใช้ได้ในแต่ละรอบ 4 ชั่วโมงและในแต่ละสัปดาห์ด้วย ตามที่แสดงในหน้าแพลนก่อนชำระเงิน โมเดลที่ต้นทุนสูงกว่าและโหมดคิด (Low / High / Max) ใช้ลิมิตมากกว่า จำนวนข้อความที่แสดงในหน้าแพลนเป็นค่าประมาณ เราอาจปรับลิมิต ราคา หรือโมเดลในแพลนได้ โดยจะแจ้งล่วงหน้าบนเว็บไซต์ การเปลี่ยนแปลงมีผลกับรอบที่ชำระครั้งถัดไป'],
  ['6. การใช้งานที่ห้าม', 'ห้ามใช้บริการเพื่อกิจกรรมที่ผิดกฎหมาย หลอกลวง ละเมิดสิทธิ์ผู้อื่น สร้างมัลแวร์ หรือเนื้อหาที่ผิดนโยบายของผู้ให้บริการ AI ห้ามใช้โปรแกรมอัตโนมัติยิงคำขอ หรือพยายามเลี่ยงลิมิต ห้ามสร้างรูปหรือคลิป 18+ และห้ามแก้รูปคนให้ไม่ใส่เสื้อผ้า บัญชีที่พยายามซ้ำจะถูกพักการสร้างรูปและคลิป'],
  ['6.1 เบราว์เซอร์ของ AI และการทดสอบความปลอดภัย', 'ในแอปคอม AI เปิดเว็บและกดใช้งานในเบราว์เซอร์ของตัวเองได้ ผู้ใช้ต้องกดยอมรับข้อตกลงก่อนใช้ครั้งแรก และรับผิดชอบต่อเว็บที่สั่งให้ AI เปิดและสิ่งที่ AI ทำบนเว็บนั้น ห้ามใช้ AI เข้าถึง ทดสอบเจาะ หรือรบกวนระบบที่ไม่ได้เป็นเจ้าของหรือไม่ได้รับอนุญาตจากเจ้าของ การทดสอบความปลอดภัย (เช่น SQL injection, XSS) และการรันโค้ดในหน้าเว็บทำได้เฉพาะเว็บในเครื่องหรือวงแลนของผู้ใช้ เบราว์เซอร์ของ AI ไม่เปิดเว็บหน่วยงานรัฐ ทหาร สถานศึกษา ธนาคาร การชำระเงิน และโรงพยาบาล ไม่พิมพ์รหัสผ่าน ข้อมูลบัตร หรือ OTP และไม่แก้ captcha หากฝ่าฝืน เราอาจระงับบัญชีโดยไม่คืนเงิน'],
  ['7. คำตอบจาก AI', 'คำตอบสร้างโดย AI อาจไม่ถูกต้อง ไม่ครบถ้วน หรือล้าสมัย ผู้ใช้ควรตรวจสอบก่อนนำไปใช้ โดยเฉพาะเรื่องการแพทย์ กฎหมาย และการเงิน เราไม่รับผิดชอบความเสียหายจากการนำคำตอบไปใช้'],
  ['8. การเปลี่ยนแปลงบริการ', 'เราอาจหยุดให้บริการชั่วคราวเพื่อปรับปรุงระบบ หรือเมื่อผู้ให้บริการ AI ขัดข้อง และอาจแก้ไขเงื่อนไขนี้ได้ การใช้งานต่อหลังแก้ไขถือว่ายอมรับเงื่อนไขใหม่'],
];
const PRIVACY = [
  ['ข้อมูลที่เราเก็บ', 'อีเมล (การยืนยันรหัสผ่านจัดการผ่าน Firebase Authentication เราไม่อ่านและไม่เก็บรหัสผ่านจริง) ประวัติแชต สถิติการใช้งาน (จำนวน token และเวลา) รูปสลิปการโอนเงิน และบัญชีใหม่มาจากโพสต์หรือเว็บไหน ส่วนจำนวนครั้งที่คนเปิดลิงก์โพสต์เก็บเป็นยอดรวมต่อวัน ไม่ผูกกับตัวบุคคล'],
  ['สถิติของแอปมือถือ', 'แอปมือถือส่งยอดรวมวันละครั้งว่าเปิดแอป ส่งข้อความ แตะแจ้งเตือน และแอปปิดตัวเองไปกี่ครั้ง พร้อมรุ่นของแอปและรุ่นของระบบในเครื่อง เพื่อดูว่ารุ่นไหนมีปัญหา เราเก็บเป็นยอดรวมต่อวัน ไม่มีข้อความแชตและไม่มีรหัสผู้ใช้ ปิดได้ในแอปที่หน้า ฉัน หัวข้อ เครื่องนี้'],
  ['เราใช้ข้อมูลทำอะไร', 'ใช้เพื่อให้บริการ คำนวณลิมิต ตรวจสอบการชำระเงิน และแก้ปัญหาการใช้งาน เราไม่ขายข้อมูลของคุณ'],
  ['การส่งข้อมูลให้ผู้ให้บริการ AI', 'ข้อความและรูปที่คุณส่งในแชตจะถูกส่งไปยังผู้ให้บริการ AI ของโมเดลที่คุณเลือก เพื่อสร้างคำตอบ ถ้าคุณเปิดที่ปรึกษา (/advisor) คำถาม บทสนทนาล่าสุด และไฟล์ที่เกี่ยวข้องจะถูกส่งไปยังผู้ให้บริการของโมเดลที่ปรึกษาด้วย ถ้าคุณเปิดตรวจงานก่อนส่ง คำสั่งของคุณ งานที่ได้ และไฟล์ที่เพิ่งแก้จะถูกส่งไปยังผู้ให้บริการของโมเดลที่ตรวจด้วย ผู้ให้บริการเหล่านั้นอยู่ต่างประเทศและมีนโยบายข้อมูลของตัวเอง โปรดอย่าส่งข้อมูลส่วนตัวที่อ่อนไหว เช่น เลขบัตรประชาชน หรือรหัสผ่าน'],
  ['การจัดเก็บ', 'ข้อมูลเก็บบน Cloudflare รูปที่แนบในแชตไม่ถูกเก็บไว้หลังส่งให้ AI แล้ว ไฟล์ PDF และ Word ที่ให้ AI กรอก แก้ หรือจัดการ และไฟล์ PowerPoint ที่แนบ เก็บต้นฉบับไว้ 30 วันเพื่อให้ทำในไฟล์เดิมได้ แล้วลบเอง ข้อสอบจากไฟล์เรียนกับผลการตอบ และข้อมูลร้านที่ใช้ออกใบเสนอราคาหรือใบเสร็จ เก็บในบัญชีของคุณ สั่งให้ AI ลบได้ และถูกลบพร้อมบัญชี กล่องรับ webhook ที่เปิดไว้ทดสอบ เก็บคำขอที่ระบบอื่นส่งเข้ามาไม่เกิน 100 รายการล่าสุด ให้เจ้าของกล่องเห็นคนเดียว แล้วลบทั้งกล่องภายใน 24 ชั่วโมงหรือเมื่อสั่งปิด'],
  ['สิทธิ์ของคุณ (PDPA)', 'ลบแชตได้เองทุกเมื่อจากเมนูด้านข้าง ดาวน์โหลดสำเนาข้อมูลทั้งหมด และลบบัญชีได้เองที่หน้าบัญชี การลบบัญชีจะลบแชต โปรเจกต์ ความจำ เครื่องมือ และ API key ทันที ข้อมูลการชำระเงินเก็บต่อตามที่กฎหมายกำหนด'],
  ['ความจำและคำสั่งส่วนตัว', 'AI จำเรื่องที่ใช้ได้นานจากแชต Code และ Kyber Cloud ของคุณ เช่น ชื่อ งานที่ทำ หรือรูปแบบคำตอบที่ชอบ ข้อความเหล่านี้และคำสั่งส่วนตัวถูกส่งไปยังผู้ให้บริการ AI พร้อมแชตของคุณ และเมื่อคุณถามถึงเรื่องที่เคยคุย AI ค้นแชตเก่าในบัญชีเดียวกันได้ ระบบไม่เก็บรหัสผ่าน คีย์ เลขบัตร หรือเลขประจำตัวประชาชนไว้ในความจำ และจะถามก่อนจำเรื่องสุขภาพ ศาสนา การเมือง หรือเรื่องทำนองนี้ คุณดู แก้ ลบ ให้ถามก่อนทุกครั้ง หรือปิดความจำได้ที่หน้าบัญชี'],
  ['เครื่องมือที่คุณสร้าง', 'โค้ดและข้อมูลที่เครื่องมือจดไว้เก็บในบัญชีของคุณ คีย์ที่คุณใส่เก็บแบบเข้ารหัสและส่งไปเฉพาะเว็บที่เขียนไว้บนการ์ดของเครื่องมือ ผู้ให้บริการ AI ได้รับโค้ดและผลที่เครื่องมือคืนมา แต่ไม่ได้รับคีย์ เมื่อคุณลบเครื่องมือ โค้ด คีย์ และข้อมูลที่จดไว้จะถูกลบทันที'],
  ['รูปและคลิปที่สั่งสร้าง', 'ระบบอัตโนมัติตรวจคำสั่ง ไฟล์ที่แนบ และผลงานก่อนส่งให้คุณ เพื่อกันเนื้อหา 18+ ตัวตรวจทำงานบน Cloudflare และไม่เก็บไฟล์ของคุณ คำสั่งที่ถูกกันเก็บไว้ไม่เกิน 90 วันเพื่อตรวจสอบเมื่อคุณแจ้งว่าเข้าใจผิด และถูกลบพร้อมบัญชี'],
  ['การกันข้อความที่แอบสั่ง AI', 'หน้าเว็บ อีเมล เอกสาร และข้อมูลจากแอปที่ AI เปิดอ่าน ผ่านการตรวจอัตโนมัติว่ามีคำสั่งแฝงถึง AI หรือไม่ ท่อนที่ไม่ชัดเจนอาจส่งให้ AI อีกตัวที่ทำงานบน Cloudflare ช่วยตรวจ ตัวตรวจไม่เก็บข้อความ และ Kyber บันทึกแค่ที่มา ชนิดของคำสั่ง และสิ่งที่ทำ ไม่เกิน 90 วัน'],
  ['การค้นเว็บ', 'AI ค้นด้วยระบบค้นของ Kyber เอง และระบบนี้ไม่บันทึกว่าใครค้นอะไร เว็บที่ถูกเปิดอ่านเห็นแค่ว่าคำขอมาจาก Kyber โลโก้ของเว็บในผลค้นส่งมาจากเซิร์ฟเวอร์ของเรา เบราว์เซอร์ของคุณจึงไม่ได้ติดต่อเว็บเหล่านั้น ถ้าคุณถามถึงเว็บหรือแบรนด์ไหน ระบบอาจเปิดเว็บนั้นตอนที่ถาม และส่งคำค้นบางคำไปที่ช่องค้นหาของเว็บนั้น คำค้นหรือบางคำในนั้นอาจถูกส่งไปที่แหล่งข้อมูลสาธารณะ เช่น Wikipedia ด้วย ถ้าคลังของเราไม่มีคำตอบ อาจส่งไปที่บริการค้นหาสำรอง (Tavily) เวลา AI เปิดหน้าเว็บให้เห็นภาพ หน้านั้นเปิดในเบราว์เซอร์เปล่าบน Cloudflare ที่ไม่ได้ล็อกอินบัญชีไหนไว้ และเวลาเช็กแพ็กเกจ ระบบส่งเฉพาะชื่อแพ็กเกจไปที่ npm หรือ PyPI เวลาหาวิธีแก้ error ระบบตัดที่อยู่ไฟล์และเลขบรรทัดออกก่อน แล้วค้นข้อความ error กับชื่อแพ็กเกจที่ GitHub และ Stack Overflow เวลาตรวจบรรณานุกรม ระบบส่งชื่อเรื่อง ชื่อผู้แต่ง และเลข DOI หรือ ISBN ของงานที่อ้างไปค้นที่ฐานข้อมูลสาธารณะ เช่น Crossref และ Open Library ทุกกรณีไม่มีชื่อหรืออีเมลของคุณติดไป ถ้าคุณยอมให้โปรแกรมเขียนโค้ดในเครื่องส่งโฟลเดอร์มาให้เครื่องมือของเราตรวจ เราเก็บไฟล์ชุดนั้นไว้ 2 ชั่วโมงแล้วลบ'],
  ['OpenDex บนคอมของคุณ', 'Dex ทำงานในโฟลเดอร์ที่คุณเลือกเท่านั้น และเริ่มเมื่อคุณอนุมัติ ถ้ามีหลายงานพร้อมกัน แอปทำสำเนาของโฟลเดอร์ไว้ในเครื่องของคุณและลบเมื่องานจบ ระหว่างที่คุณเปิดกระดานงาน แอปส่งภาพย่อของเบราว์เซอร์ที่ Dex ใช้มาแสดงให้คุณเห็นคนเดียว ภาพล่าสุดทับภาพเดิม และถูกลบเมื่องานจบ แอปไม่ส่งภาพหน้าจอของคุณในกระดานนี้'],
];
async function terms() {
  if (!me) await k4Need();
  const id = (g, i) => `tm-${g}-${i}`;
  const sec = (g, t, rows) => `<section class="k4m-tsec"><h2>${t}</h2>${rows.map(([h, p], i) => `<div class="k4m-trow" id="${id(g, i)}"><h3>${h}</h3><p>${p}</p></div>`).join('')}</section>`;
  const toc = (g, t, rows) => `<b>${t}</b>${rows.map(([h], i) => `<a href="#${id(g, i)}" data-tm="${id(g, i)}">${h}</a>`).join('')}`;
  pubPage('/terms', `<div class="wrap k4-pg k4m k4m-terms"><header class="k4m-thead"><h1>เงื่อนไขและความเป็นส่วนตัว</h1><p>มีผลตั้งแต่ 11 พฤศจิกายน 2569 · ปรับปรุงล่าสุด 28 ธันวาคม 2569 (เพิ่มเรื่องสถิติของแอปมือถือ การตรวจบรรณานุกรม และกล่องรับ webhook)</p></header>
    <div class="k4m-tgrid"><nav class="k4m-toc" aria-label="Contents">${toc(0, 'เงื่อนไขการใช้บริการ', TERMS)}${toc(1, 'นโยบายความเป็นส่วนตัว', PRIVACY)}</nav>
    <div>${sec(0, 'เงื่อนไขการใช้บริการ', TERMS)}${sec(1, 'นโยบายความเป็นส่วนตัว', PRIVACY)}
    <p class="k4m-tend">มีคำถามเกี่ยวกับเงื่อนไขนี้ ติดต่อแอดมิน</p></div></div>${pubFoot()}</div>`);
  app.querySelectorAll('[data-tm]').forEach(l => l.onclick = e => { e.preventDefault(); document.getElementById(l.dataset.tm)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
}
const footer = () => `<footer class="foot"><div><b>Kyber</b><span class="muted">AI ทุกตัวในมือถือเครื่องเดียว · สร้างโดย Hypatia</span></div>
  <div><a href="/#download">ดาวน์โหลดแอป (Android / Windows / Linux)</a><a href="/pricing">ราคาต่อ token</a><a href="/developers">API สำหรับนักพัฒนา</a><a href="/blog">บล็อก</a></div>
  <div><a href="/status">สถานะระบบ</a><a href="/support">${L4('ติดต่อเรา', 'Contact us')}</a><a href="/security">ความปลอดภัยของข้อมูล</a><a href="/terms">เงื่อนไขและความเป็นส่วนตัว</a></div>
  <p class="muted">© ${new Date().getFullYear()} Hypatia · Kyber (เดิมคือ AstraCode) สร้างโดย Hypatia</p></footer>`;


const money = v => v === 0 ? '0' : v < 0.01 ? v.toFixed(4) : v < 1 ? v.toFixed(3).replace(/0$/, '') : baht(v);
// ดาวน์โหลดโค้ด/ไฟล์จากคำตอบ AI (.xlsx แปลงจาก CSV, .doc เปิดใน Word จาก HTML)
const EXT = { javascript: 'js', js: 'js', typescript: 'ts', ts: 'ts', python: 'py', py: 'py', html: 'html', css: 'css', json: 'json', markdown: 'md', md: 'md', csv: 'csv', sql: 'sql', bash: 'sh', sh: 'sh', xml: 'xml', yaml: 'yml', yml: 'yml', lua: 'lua', java: 'java', go: 'go', rust: 'rs', php: 'php', svg: 'svg', txt: 'txt', text: 'txt' };
const MIME = { csv: 'text/csv', html: 'text/html', json: 'application/json', md: 'text/markdown', svg: 'image/svg+xml', doc: 'application/msword', js: 'text/javascript' };
async function downloadCode(b) {
  const text = b.closest('.code').querySelector('code').textContent;
  const name = (b.dataset.name || `code.${EXT[b.dataset.code?.toLowerCase()] || 'txt'}`).replace(/[\\/:*?"<>|]+/g, '_'), ext = name.split('.').pop().toLowerCase();
  if (ext === 'xlsx') { await lib('xlsx'); return XLSX.writeFile(XLSX.read(text, { type: 'string' }), name); }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ext === 'csv' ? '﻿' + text : text], { type: (MIME[ext] || 'text/plain') + ';charset=utf-8' })); // BOM: Excel อ่าน CSV ภาษาไทยได้
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// ดาวน์โหลดรูปที่ AI สร้าง (ทั้งรูปที่เก็บบนเซิร์ฟเวอร์และ data URL)
document.addEventListener('click', async e => {
  const b = e.target.closest('.img-dl'); if (!b) return;
  const src = b.closest('.genfig')?.querySelector('img')?.src; if (!src) return;
  try {
    const blob = await (await fetch(src)).blob(), ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg'), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `kyber-${Date.now()}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (x) { toast('ดาวน์โหลดรูปไม่ได้: ' + x.message, 'bad'); }
});
document.addEventListener('click', e => { const b = e.target.closest('.dl-code'); if (b) downloadCode(b).catch(x => toast('ดาวน์โหลดไม่ได้: ' + x.message, 'bad')); });

// ---------- ส่วนเลือกแบบแอปมือถือ (แชต + โหมด Code) ----------
// ลิมิตที่หัวจอ: แถบแสงสเปกตรัมขนาดเล็ก (ยิ่งใช้มากยิ่งเลื่อนไปปลายชมพู) + % ของรอบที่ใช้ไปมากกว่า
// หลายแพลน: ใบที่เลือกใช้ (0 = อัตโนมัติ: ใบหลักก่อน เต็มแล้วสลับใบ) · จำไว้ต่อเครื่อง
const subSel = () => { try { return +localStorage.getItem('subSel') || 0; } catch { return 0; } };
const curSub = () => { const s = me?.subs; if (!s || s.length < 2) return null; return s.find(x => x.id === subSel()) || s.find(x => x.primary) || s[0]; };
// ปุ่มเลือกโมเดลในช่องพิมพ์: จอแคบแสดงชื่อสั้น (ตัดชื่อค่ายออก เพราะโลโก้บอกค่ายแล้ว) · CSS สลับ .mn-f / .mn-s
const mdlHTML = m => { const lg = m ? vendorLogo(m.name, 'xs') : '', n = m?.name || 'เลือกโมเดล', sh = lg ? n.replace(/^\S+\s+(?=\S)/, '') : n; return `${lg}<span class="mn-f">${esc(n)}</span><span class="mn-s" aria-hidden="true">${esc(sh)}</span>${ic('down', 'sm')}`; };
const limHTML = u0 => { if (UI1) return V1.ringHTML(); const cs = curSub(), u = cs || u0, p = limMost(u).pct; return (cs ? `<span class="lname">${esc(cs.name)}</span>` : '') + limHTML0(u, p); };
const limHTML0 = (u, p) => { return `<span class="lim-k">Limit</span><i class="lmini ${p >= 100 ? 'full' : p >= 80 ? 'hi' : ''}" style="--p:${Math.min(100, p)}"><b></b></i>${Math.round(p)}%${me?.reset_credits > 0 ? '<i class="gdot" title="มีสิทธิ์รีเซ็ตลิมิต"></i>' : ''}`; };
const EFFORT_INFO = { // [ชื่อ, คำอธิบายไทย, อังกฤษ]
  '': ['Instant', 'ตอบทันที ไม่คิดก่อน เหมาะกับคำถามสั้น ๆ', 'Answers at once, without thinking first. Good for short questions'],
  minimal: ['Minimal', 'คิดเล็กน้อย เร็วมาก ใช้ลิมิตเพิ่มนิดเดียว', 'Thinks a little. Very fast, uses slightly more of your limit'],
  low: ['Low', 'คิดสั้น ๆ ก่อนตอบ เหมาะกับงานทั่วไป', 'Thinks briefly before answering. Good for everyday work'],
  medium: ['Medium', 'คิดปานกลาง สมดุลระหว่างความเร็วกับความแม่น', 'Balances speed and accuracy'],
  high: ['High', 'คิดละเอียด เหมาะกับโจทย์ยาก โค้ด และคณิต', 'Thinks in detail. Good for hard problems, code and maths'],
  xhigh: ['Extra High', 'คิดลึกพิเศษ เหมาะกับงานซับซ้อนหลายขั้น', 'Thinks extra deeply. Good for complex work with many steps'],
  max: ['Max', 'คิดเต็มที่ ช้าที่สุดและใช้ลิมิตมากที่สุด', 'Thinks as much as it can. Slowest, and uses the most of your limit'],
  on: ['Thinking', 'เปิดโหมดคิดก่อนตอบ รุ่นนี้มีแค่เปิดกับปิด', 'Thinks before answering. This model only has on and off'],
};
// openai: รุ่นที่ใช้ API แบบนี้ (ChatGPT, Gemini) คิดก่อนตอบเสมอ ไม่ส่งระดับ = ใช้ค่ากลางของรุ่น ไม่ใช่ตอบทันที จึงไม่มี Instant
const DEFAULT_EFFORTS = { openai: ['low', 'medium', 'high', 'xhigh'], anthropic: ['', 'low', 'medium', 'high', 'max'], deepseek: ['', 'low', 'medium', 'high', 'max'], kimi: ['', 'on'], qwen: ['', 'on'], gemini: ['', 'minimal', 'low', 'medium', 'high'], auto: ['', 'low', 'medium', 'high', 'max'] };
// ระดับการคิดที่ใช้กับโมเดลนี้: ผู้ใช้ที่ยังไม่เคยเลือกเอง (ไม่มี effort ในเครื่อง) เริ่มที่ Medium ถ้าโมเดลรองรับ
// (เดิมเริ่มที่ Instant = Claude/Fable ไม่คิดก่อนตอบ งานยากออกมาด้อยกว่าเรียกโมเดลตรง) · คนที่เคยเลือก Instant เองยังได้ Instant
// ระดับที่เลือกไว้แต่โมเดลนี้ไม่มี: ใช้ตัวที่ใกล้ความตั้งใจ (Instant → เบาสุด) แล้วกลับเป็นระดับเดิมเองเมื่อสลับกลับไปโมเดลที่มี
function effortFor(m, cur) {
  const efs = modelEfforts(m); if (!efs.length) return cur;
  let saved = null; try { saved = localStorage.getItem('effort'); } catch { /* ไม่มีที่เก็บ */ }
  const mid = efs.includes('medium') ? 'medium' : efs.includes('on') ? 'on' : efs.find(x => x) || efs[0];
  if (saved == null) return mid;
  if (efs.includes(saved)) return saved;
  if (!saved || efs.includes('')) return efs[0];
  return saved === 'max' && /\bmax\b/i.test(m.effort_levels || '') ? 'xhigh' : mid;
}
function modelEfforts(m) {
  if (!m || m.effort === 'none') return [];
  if (m.effort_levels && m.effort_levels.trim()) {
    const list = [...new Set(m.effort_levels.split(',').map(x => x.trim().toLowerCase()).map(x => x === 'none' || x === 'instant' ? '' : x).filter(x => x in EFFORT_INFO))];
    if (list.length) return m.effort === 'openai' && list.includes('xhigh') ? list.filter(x => x !== 'max') : list; // เซิร์ฟเวอร์ส่ง Max ของรุ่นพวกนี้เป็น xhigh: แสดงตัวเดียว
  }
  return DEFAULT_EFFORTS[m.effort] || ['', 'low', 'medium', 'high', 'max'];
}
// แผ่นเลือกจากด้านล่าง (สไตล์แอปมือถือ)
// เมนูแบบป๊อปเล็กตาม mockup chat-v2: เรียก k4Pop(ปุ่ม) ก่อน sheet() แล้วแผ่นถัดไปจะเปิดเป็นป๊อปติดปุ่มนั้น (รายการบรรทัดเดียว)
let K4_ANCHOR = null, K4_W = 290;
function k4Pop(el, w = 290) { K4_ANCHOR = el || null; K4_W = w; }
function k4Place(bg) {
  const a = K4_ANCHOR; K4_ANCHOR = null; if (!a || !a.isConnected) return; const r = a.getBoundingClientRect(), sh = bg.querySelector('.sheet'), up = r.top > innerHeight / 2;
  bg.classList.add('k4-plus'); sh.style.left = Math.max(8, Math.min(r.left, innerWidth - K4_W - 8)) + 'px'; if (K4_W !== 290) sh.style.width = K4_W + 'px';
  if (up) { sh.style.bottom = (innerHeight - r.top + 8) + 'px'; sh.style.maxHeight = Math.max(200, r.top - 24) + 'px'; } else { sh.style.top = (r.bottom + 8) + 'px'; sh.style.maxHeight = Math.max(200, innerHeight - r.bottom - 24) + 'px'; }
}
const loadJs = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('โหลดไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่')); document.head.append(s); });
/** สคริปต์ที่ประกาศชื่อระดับบนสุด: เรียกซ้อนกันก่อนโหลดเสร็จก็โหลดครั้งเดียว */
const ONCE = {}, loadOnce = src => ONCE[src] ||= loadJs(src).catch(e => { delete ONCE[src]; throw e; });
function sheet(title, html, bind) {
  document.querySelector('.sheet-bg')?.remove();
  const d = document.createElement('div'); d.className = 'sheet-bg';
  d.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-h"><b>${esc(title)}</b><button class="x" aria-label="ปิด">${ic('x')}</button></div><div class="sheet-b">${html}</div></div>`;
  const close = () => { if (d.classList.contains('out')) return; d.classList.add('out'); setTimeout(() => d.remove(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180); }; // ปิดแบบเลื่อนลง/จางหาย
  d.onclick = e => { if (e.target === d || e.target.closest('.x')) close(); };
  k4Place(d);
  d.onkeydown = e => { if (e.key === 'Escape') close(); };
  document.body.append(d); const sh = d.querySelector('.sheet'); sh?.setAttribute('tabindex', '-1'); (d.querySelector('.opt.on') || sh)?.focus({ preventScroll: true });
  bind?.(d, close);
}
// ---------- ถามกลับก่อนงานใหญ่: /api/clarify คืนคำถามแบบกดเลือก (หรือว่าง = เริ่มเลย) ----------
// clarifyRun(host, kind, text, o) → ข้อความงานที่ต่อท้ายคำตอบแล้ว · null = ผู้ใช้กดยกเลิก · o.en = ปุ่มภาษาอังกฤษ (หน้า Dex)
const CLARIFY_MARK = '[คำตอบก่อนเริ่มงาน]';
const clarifyOff = () => { try { return localStorage.getItem('clarify') === '0'; } catch { return false; } };
function clarifyText(text, answers) {
  const rows = answers.filter(a => a.a).map(a => `- ${a.q}: ${a.a}`);
  return rows.length ? `${text.trim()}\n\n${CLARIFY_MARK}\n${rows.join('\n')}` : text.trim();
}
async function clarifyRun(host, kind, text, o = {}) {
  if (clarifyOff() || text.includes(CLARIFY_MARK)) return text;
  const T = (o.en ?? window.LANG === 'en') ? { wait: 'Checking whether anything needs your call first…', head: 'A few quick choices before it starts', sub: 'It works on its own after this and can\u2019t ask you later.', rec: 'Suggested', other: 'Other…', go: 'Start', skip: 'Skip, start as written', never: 'Don\u2019t ask before big tasks' }
    : { wait: 'กำลังดูว่ามีอะไรต้องให้คุณเลือกก่อนไหม…', head: 'ขอถามสั้น ๆ ก่อนเริ่มงาน', sub: 'เริ่มแล้วจะทำเองจนจบ ถามคุณกลางทางไม่ได้', rec: 'แนะนำ', other: 'อื่น ๆ…', go: 'เริ่มงาน', skip: 'ข้าม เริ่มตามที่พิมพ์', never: 'ไม่ต้องถามก่อนงานใหญ่อีก' };
  const keep = [...host.children]; keep.forEach(n => { n.hidden = true; });
  const box = document.createElement('div'); box.className = 'clar'; box.innerHTML = `<p class="muted clar-wait">${esc(T.wait)}</p>`; host.prepend(box);
  const done = v => { box.remove(); keep.forEach(n => { n.hidden = false; }); return v; };
  let qs = [];
  try { qs = (await api('/clarify', { method: 'POST', body: { kind, text, project_id: o.project_id || null }, signal: AbortSignal.timeout(20e3) }))?.questions || []; } catch { qs = []; }
  if (!box.isConnected) return null; // ปิดหน้าต่างไประหว่างรอ
  if (!qs.length) return done(text);
  box.innerHTML = `${o.inSheet ? '' : `<b class="clar-h">${esc(T.head)}</b>`}<p class="muted clar-sub">${esc(T.sub)}</p>
    ${qs.map((q, i) => `<fieldset class="clar-q"><legend data-notr>${esc(q.q)}</legend><div class="clar-opts">${q.options.map((x, j) => `<label class="clar-o"><input type="radio" name="cq${i}" value="${esc(x)}"${j ? '' : ' checked'}><span><span data-notr>${esc(x)}</span>${j ? '' : ` <small>${esc(T.rec)}</small>`}</span></label>`).join('')}<label class="clar-o"><input type="radio" name="cq${i}" value=""><span>${esc(T.other)}</span></label></div><input class="clar-x" data-x="${i}" maxlength="200" hidden aria-label="${esc(q.q)}"></fieldset>`).join('')}
    <div class="clar-act"><button type="button" class="btn blue" data-cgo>${esc(T.go)}</button><button type="button" class="btn out sm" data-cskip>${esc(T.skip)}</button></div>
    <label class="clar-never"><input type="checkbox" data-cnever> ${esc(T.never)}</label>`;
  box.querySelectorAll('input[type=radio]').forEach(r => r.onchange = () => { const i = r.name.slice(2), x = box.querySelector(`[data-x="${i}"]`); x.hidden = r.value !== '' || !r.checked; if (!x.hidden) x.focus(); });
  box.querySelector('[data-cgo]').focus();
  return new Promise(res => {
    const fin = v => { if (box.querySelector('[data-cnever]')?.checked) { try { localStorage.setItem('clarify', '0'); } catch { /* โหมดส่วนตัว */ } } res(done(v)); };
    box.querySelector('[data-cskip]').onclick = () => fin(text);
    box.querySelector('[data-cgo]').onclick = () => fin(clarifyText(text, qs.map((q, i) => { const r = box.querySelector(`[name=cq${i}]:checked`); return { q: q.q, a: r?.value === '' ? box.querySelector(`[data-x="${i}"]`).value.trim() : r?.value || '' }; })));
    new MutationObserver((_, ob) => { if (!box.isConnected) { ob.disconnect(); res(null); } }).observe(document.body, { childList: true, subtree: true });
  });
}
// เปิดเป็นหน้าต่างของตัวเอง (หน้าที่ไม่มี sheet เปิดอยู่ เช่น Dex)
function clarifyAsk(kind, text, o = {}) {
  if (clarifyOff() || text.includes(CLARIFY_MARK)) return Promise.resolve(text);
  return new Promise(res => sheet((o.en ?? window.LANG === 'en') ? 'Before it starts' : 'ก่อนเริ่มงาน', '<div class="sheet-form"></div>', (d, close) => clarifyRun(d.querySelector('.sheet-form'), kind, text, { ...o, inSheet: true }).then(v => { if (v !== null) close(); res(v); })));
}
// ---------- AI ประชุม: เสียง → WAV 16kHz mono ช่วงละ 3 นาที → ส่งทีละช่วง (ถอดทันทีที่เซิร์ฟเวอร์) ----------
const MEET_RATE = 16000, MEET_SEG_S = 180;
function meetWav(f32) { // Float32 [-1,1] → WAV PCM16
  const b = new ArrayBuffer(44 + f32.length * 2), v = new DataView(b), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + f32.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, MEET_RATE, true); v.setUint32(28, MEET_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, f32.length * 2, true);
  for (let i = 0; i < f32.length; i++) { const x = Math.max(-1, Math.min(1, f32[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
  return new Blob([b], { type: 'audio/wav' });
}
function meetResample(x, from) { // linear · ใช้เมื่อเบราว์เซอร์เปิด AudioContext 16kHz ไม่ได้
  if (from === MEET_RATE) return x;
  const r = from / MEET_RATE, out = new Float32Array(Math.floor(x.length / r));
  for (let i = 0; i < out.length; i++) { const p = i * r, j = Math.floor(p), f = p - j; out[i] = (x[j] || 0) * (1 - f) + (x[j + 1] || 0) * f; }
  return out;
}
// คิวส่งช่วงเสียง: ทีละช่วงตามลำดับ · เน็ตหลุดลองใหม่ (สูงสุด 6 ครั้ง ห่างขึ้นเรื่อยๆ) · ช่วงที่ส่งไม่ถึงเก็บไว้ใน lost ส่งใหม่ได้
function meetUploader(id, onState) {
  const q = [], lost = []; let busy = false, sent = 0, failed = 0;
  const run = async () => {
    if (busy) return; busy = true;
    while (q.length) {
      const job = q[0]; let ok = false;
      for (let a = 0; a < 6 && !ok; a++) {
        try { const r = await fetch(`/api/meetings/${id}/seg/${job.n}?dur=${job.dur.toFixed(2)}`, { method: 'POST', body: job.blob, headers: { 'content-type': 'audio/wav' } }); const d = await r.json().catch(() => ({}));
          if (r.ok || r.status === 409) { ok = true; job.res = d; } else if (r.status < 500 && r.status !== 429) { job.res = { error: d.error || 'ส่งไม่สำเร็จ' }; break; } else throw new Error(d.error || r.status);
        } catch { await new Promise(r => setTimeout(r, Math.min(30e3, 2e3 * 2 ** a))); }
      }
      q.shift(); if (ok) sent++; else { failed++; lost.push(job); } onState?.({ sent, failed, left: q.length, last: job.res });
    }
    busy = false; onState?.({ sent, failed, left: 0, idle: true });
  };
  return { add(n, f32) { q.push({ n, dur: f32.length / MEET_RATE, blob: meetWav(f32) }); onState?.({ sent, failed, left: q.length }); run(); }, get pending() { return q.length || busy; }, lost, again() { failed -= lost.length; q.push(...lost.splice(0)); run(); }, drain: () => new Promise(r => { const t = setInterval(() => { if (!q.length && !busy) { clearInterval(t); r(); } }, 300); }) };
}
// ก่อนสรุป: มีช่วงที่ส่งไม่ถึงเซิร์ฟเวอร์ = ถามก่อน (เดิมสรุปไปเลยเหมือนได้เสียงครบ) · สรุปเท่าที่มี = บันทึกไว้ว่าขาดช่วงไหน
async function meetFinish(id, up, onAgain) {
  while (up.lost.length) {
    const why = up.lost[0].res?.error, go = await confirmSheet(`ส่งเสียงไม่สำเร็จ ${up.lost.length} ช่วง (ช่วงละ 3 นาที)${why ? ': ' + why : ' เน็ตอาจหลุด'} · ส่งอีกครั้งก่อนสรุปไหม`, { title: 'เสียงยังไม่ครบ', ok: 'ส่งอีกครั้ง', cancel: 'สรุปเท่าที่มี' });
    if (!go) break; onAgain?.(); up.again(); await up.drain();
  }
  return api(`/meetings/${id}/finish`, { method: 'POST', body: { missing: up.lost.map(j => j.n) } }).catch(() => {});
}
// อัดสด: เก็บ PCM จากไมค์ ตัดทุก 3 นาที · onLevel = ระดับเสียง 0..1
async function meetRecorder(id, { onLevel, onState } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
  let ac; try { ac = new AudioContext({ sampleRate: MEET_RATE }); } catch { ac = new AudioContext(); }
  const src = ac.createMediaStreamSource(stream), proc = ac.createScriptProcessor(4096, 1, 1), up = meetUploader(id, onState);
  let buf = [], len = 0, n = 0, paused = false, wake = null;
  try { wake = await navigator.wakeLock?.request('screen'); } catch { /* ไม่รองรับ */ }
  const flush = () => { if (!len) return; const all = new Float32Array(len); let o = 0; for (const c of buf) { all.set(c, o); o += c.length; } buf = []; len = 0; const x = meetResample(all, ac.sampleRate); if (x.length > MEET_RATE * 0.5) up.add(n++, x); };
  proc.onaudioprocess = e => { if (paused) return; const d = e.inputBuffer.getChannelData(0); buf.push(new Float32Array(d)); len += d.length; let pk = 0; for (let i = 0; i < d.length; i += 16) pk = Math.max(pk, Math.abs(d[i])); onLevel?.(pk); if (len >= ac.sampleRate * MEET_SEG_S) flush(); };
  src.connect(proc); proc.connect(ac.destination);
  return {
    get seconds() { return (n * MEET_SEG_S) + len / ac.sampleRate; }, up,
    pause(v) { paused = v; },
    async stop() { proc.disconnect(); src.disconnect(); stream.getTracks().forEach(t => t.stop()); flush(); await ac.close().catch(() => {}); try { await wake?.release(); } catch { /* ปล่อยแล้ว */ } await up.drain(); },
  };
}
// ไฟล์เสียง/วิดีโอ: ถอดรหัสในเบราว์เซอร์ (ได้ 16kHz ทันทีถ้าเบราว์เซอร์รองรับ) แล้วตัดช่วงส่ง
async function meetDecode(file) {
  const raw = await file.arrayBuffer(); let ac; try { ac = new AudioContext({ sampleRate: MEET_RATE }); } catch { ac = new AudioContext(); }
  try { const ab = await ac.decodeAudioData(raw); const ch = ab.numberOfChannels, x = new Float32Array(ab.length); for (let c = 0; c < ch; c++) { const d = ab.getChannelData(c); for (let i = 0; i < d.length; i++) x[i] += d[i] / ch; } return meetResample(x, ab.sampleRate); }
  finally { ac.close().catch(() => {}); }
}
async function meetProcessFile(file, onProgress) {
  if (file.size > 400e6) throw new Error('ไฟล์ใหญ่เกิน 400MB · ตัดไฟล์ให้สั้นลงก่อน');
  onProgress?.({ step: 'decode' });
  let x; try { x = await meetDecode(file); } catch { throw new Error('เปิดไฟล์เสียงนี้ไม่ได้ ลองไฟล์ mp3, m4a หรือ wav'); }
  const total = Math.ceil(x.length / (MEET_RATE * MEET_SEG_S)); if (total > 60) throw new Error('ไฟล์ยาวเกิน 3 ชั่วโมง');
  const m = await api('/meetings', { method: 'POST', body: { title: file.name.replace(/\.[^.]+$/, '').slice(0, 100) } });
  const up = meetUploader(m.id, st => onProgress?.({ step: 'upload', done: st.sent + st.failed, total, failed: st.failed }));
  for (let i = 0; i < total; i++) up.add(i, x.subarray(i * MEET_RATE * MEET_SEG_S, (i + 1) * MEET_RATE * MEET_SEG_S));
  x = null; await up.drain(); onProgress?.({ step: 'summary' });
  await meetFinish(m.id, up, () => onProgress?.({ step: 'upload', done: total - up.lost.length, total, failed: 0 }));
  return m.id;
}
// แนบไฟล์เสียงในแชต: ถามก่อนว่าจะถอดเป็นบันทึกประชุมไหม
function meetFileSheet(file) {
  sheet('ถอดเสียงไฟล์นี้', `<div class="sheet-form"><p class="sheet-msg"><b>${esc(file.name)}</b><br><small class="muted">${(file.size / 1e6).toFixed(1)}MB · ได้บทถอดความแยกคนพูด สรุป และงานที่ต้องทำ · หักลิมิตแพลนตามความยาว</small></p>
    <div class="meet-prog" id="mfp" hidden><div class="meter"><div class="fill" style="width:0%"></div></div><small class="muted" aria-live="polite"></small></div>
    <button type="button" class="btn blue" id="mfgo">${ic('mic', 'sm')} ถอดเสียงเป็นบันทึกประชุม</button><small class="muted">อย่าเพิ่งปิดหน้านี้จนกว่าจะส่งไฟล์ครบ</small></div>`, (d, close) => {
    d.querySelector('#mfgo').onclick = async e => {
      e.target.disabled = true; const pg = d.querySelector('#mfp'), bar = pg.querySelector('.fill'), lab = pg.querySelector('small'); pg.hidden = false;
      try {
        const id = await meetProcessFile(file, p => { if (p.step === 'decode') lab.textContent = 'กำลังอ่านไฟล์เสียง…'; else if (p.step === 'upload') { bar.style.width = Math.round(p.done / p.total * 90) + '%'; lab.textContent = `ถอดเสียงแล้ว ${p.done}/${p.total} ช่วง${p.failed ? ` · ไม่สำเร็จ ${p.failed}` : ''}`; } else { bar.style.width = '95%'; lab.textContent = 'กำลังสรุป…'; } });
        close(); go('/meetings?id=' + id);
      } catch (x) { e.target.disabled = false; lab.textContent = x.message; lab.className = 'bad'; }
    };
  });
}
// เผยแพร่ แต่เซิร์ฟเวอร์เจอคีย์หรือความลับในไฟล์ของเว็บ: บอกว่าอยู่ตรงไหน ให้ AI แก้หรือเผยแพร่ต่อ · คืนผลเผยแพร่ หรือ null เมื่อไม่เผยแพร่
async function pubSafe(path, body = {}) {
  const go = more => api(path, { method: 'POST', body: { ...body, ...more } });
  try { return await go(); } catch (x) {
    const l = x.data?.code === 'leak' ? x.data.leaks : null; if (!l) throw x;
    const box = document.querySelector('#ct') || document.querySelector('#t');
    return new Promise((ok, no) => sheet(L4('ยังไม่ได้เผยแพร่', 'Not published yet'), `<div class="sheet-form"><p class="sheet-msg">${L4('ไฟล์ของเว็บเปิดอ่านได้ทุกคน และในนั้นมีความลับอยู่', 'Anyone can read the files of a site, and these contain a secret')}</p>
      <ul class="leaks">${l.map(x => `<li>${ic('lock', 'sm')}<div><b>${esc(L4(x.th, x.t))}</b><small>${esc(x.file)} · ${L4('บรรทัด', 'line')} ${+x.line}</small></div></li>`).join('')}</ul>
      <p class="muted">${L4('ถ้าเป็นคีย์จริง ให้เอาออกจากโค้ด แล้วไปยกเลิกคีย์นี้กับเจ้าของบริการและสร้างใหม่', 'If the key is real, take it out of the code, then cancel it where you got it and make a new one')}</p>
      ${box ? `<button type="button" class="btn blue" data-fix>${L4('ให้ AI แก้ให้', 'Let the AI fix it')}</button>` : ''}<button type="button" class="btn ${box ? 'out' : 'blue'}" data-back>${L4('ยังไม่เผยแพร่', 'Don’t publish')}</button><button type="button" class="btn ghost" data-sure>${L4('เผยแพร่ทั้งอย่างนี้', 'Publish anyway')}</button></div>`, (d, close) => {
      const end = () => { mo.disconnect(); ok(null); }, mo = new MutationObserver(() => { if (!d.isConnected) end(); }); mo.observe(document.body, { childList: true });
      d.querySelector('[data-back]').onclick = close;
      d.querySelector('[data-sure]').onclick = async e => { e.target.disabled = true; mo.disconnect(); try { const r = await go({ sure: true }); close(); ok(r); } catch (z) { close(); no(z); } };
      if (box) d.querySelector('[data-fix]').onclick = () => { close(); box.value = L4('ก่อนเผยแพร่เจอความลับอยู่ในไฟล์ของเว็บ: ', 'Before publishing, a secret was found in the files of the site: ') + l.map(x => `${x.file} ${L4('บรรทัด', 'line')} ${x.line} (${L4(x.th, x.t)})`).join(', ') + L4(' ช่วยเอาออกจากโค้ด แล้วบอกว่าต้องทำอะไรต่อให้เว็บยังใช้ได้', '. Take it out of the code and tell me what to do so the site still works'); box.dispatchEvent(new Event('input', { bubbles: true })); box.focus(); };
    }));
  }
}
// Kyber Sites: เผยแพร่โปรเจกต์ (หน้า Code) หรือ Artifact เป็นเว็บจริงที่ /s/<ชื่อ>/ · มีเว็บจากต้นทางนี้แล้ว = อัปเดตเวอร์ชันใหม่
const PUB_GO = ic('rocket', 'sm') + ' เผยแพร่';
async function sitePublish({ src, src_id, title = '' }) {
  let d0; try { d0 = await api('/sites'); } catch (x) { return toast(x.message, 'bad'); }
  const url = s => location.origin + '/s/' + s.slug + '/', ex = d0.sites.find(s => s.src === src && s.src_id === +src_id);
  if (!d0.paid) return sheet('เผยแพร่เป็นเว็บ', `<div class="sheet-form"><p class="sheet-msg">เผยแพร่เว็บให้คนอื่นเข้าได้ตั้งแต่แพลน Lite ขึ้นไป</p><a class="btn blue" href="/plans">ดูแพลน</a></div>`);
  if (ex) return sheet('อัปเดตเว็บ', `<div class="sheet-form"><p class="sheet-msg">ต้นทางนี้เผยแพร่อยู่ที่</p><div class="row"><input readonly value="${esc(url(ex))}"><button type="button" class="btn out sm" id="spc">คัดลอก</button></div>
    <button type="button" class="btn blue" id="spu">${ic('rocket', 'sm')} อัปเดตเว็บเป็นเวอร์ชันล่าสุด</button><a class="btn out" href="${esc(url(ex))}" target="_blank" rel="noopener">เปิดเว็บ</a><a class="btn ghost" href="/sites">จัดการเว็บทั้งหมด</a>
    <small class="muted">ตอนนี้ v${ex.ver} · ย้อนกลับเวอร์ชันเก่าได้ที่หน้าเว็บของฉัน</small></div>`, (d, close) => {
    d.querySelector('#spc').onclick = e => copy(url(ex), e.target);
    d.querySelector('#spu').onclick = async e => { e.target.disabled = true; try { const r = await pubSafe(`/sites/${ex.id}/publish`); if (!r) return; close(); toast(`อัปเดตเว็บแล้ว (v${r.ver})`, 'ok'); } catch (x) { e.target.disabled = false; toast(x.message, 'bad'); } };
  });
  const full = d0.sites.length >= d0.quota, sug = String(title).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
  sheet('เผยแพร่เป็นเว็บ', `<div class="sheet-form"><p class="sheet-msg">ได้ลิงก์ที่ใครก็เปิดได้ทันที แก้แล้วกดอัปเดตได้ตลอด</p>
    ${full ? `<p class="bad">แพลนของคุณเผยแพร่ได้ ${d0.quota} เว็บ (ใช้ครบแล้ว) · ลบเว็บเก่าที่ <a href="/sites">เว็บของฉัน</a> ก่อน</p>` : ''}
    <label>ชื่อเว็บ (ภาษาอังกฤษ ตัวเลข และ -)<div class="site-slug"><span>${esc(location.host)}/s/</span><input id="sps" maxlength="40" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(sug.length >= 3 ? sug : '')}" placeholder="myshop"></div></label><small id="spm" class="muted" aria-live="polite"></small>
    <label>ชื่อที่แสดง<input id="spt" maxlength="80" value="${esc(title)}"></label>
    <button type="button" class="btn blue" id="spo" ${full ? 'disabled' : ''}>${PUB_GO}</button>
    <small class="muted">เว็บรันแยกจากบัญชีของคุณ (sandbox) · ฟอร์มที่ส่งไป <code>__form</code> เข้ากล่องข้อความที่หน้าเว็บของฉัน · ห้ามมีช่องรหัสผ่าน</small></div>`, (d, close) => {
    const inp = d.querySelector('#sps'), msg = d.querySelector('#spm'), btn = d.querySelector('#spo'); let tm;
    const check = () => { clearTimeout(tm); const v = inp.value.trim().toLowerCase(); if (!v) { msg.textContent = ''; return; } tm = setTimeout(async () => { try { const r = await api('/sites/check?slug=' + encodeURIComponent(v)); msg.textContent = r.ok ? '✓ ใช้ชื่อนี้ได้' : r.error; msg.className = r.ok ? 'ok' : 'bad'; } catch { /* ลองใหม่ตอนกด */ } }, 300); };
    inp.oninput = check; check();
    btn.onclick = async () => { btn.disabled = true; btn.textContent = 'กำลังเผยแพร่…';
      try { const r = await pubSafe('/sites', { slug: inp.value.trim().toLowerCase(), title: d.querySelector('#spt').value, src, src_id }); if (!r) return; close(); copy(url(r.site)); toast('เผยแพร่แล้ว · คัดลอกลิงก์ให้แล้ว', 'ok'); open(url(r.site), '_blank', 'noopener'); }
      catch (x) { btn.disabled = false; btn.innerHTML = PUB_GO; msg.textContent = x.message; msg.className = 'bad'; } };
  });
}
// ดู context แบบละเอียด: อะไรกินหน้าต่าง context ของโมเดลอยู่เท่าไร + ย่อแชต + เปิด/ปิดย่ออัตโนมัติ
const CTX_COLORS = { system: '#7aa2f7', instr: '#bb9af7', mem: '#2ac3de', skill: '#9ece6a', rules: '#e0af68', summary: '#73daca', files: '#f7768e', user: '#7dcfff', assistant: '#a9b1d6' };
async function ctxSheet({ chatId, modelId, projectId, skills = [], onCompact, onPickModel }) {
  const q = new URLSearchParams(); if (chatId) q.set('chat_id', chatId); if (modelId) q.set('model_id', modelId); if (projectId) q.set('project_id', projectId); if (skills.length) q.set('skills', skills.join(','));
  const [r, jobs] = await Promise.all([api('/context?' + q).catch(x => { toast(x.message, 'bad'); return null; }), projectId ? api('/agent?project=' + projectId).catch(() => []) : []]); if (!r) return;
  // Agent บนเซิร์ฟเวอร์ทำงานนอกแชตนี้: แสดง context ของงานล่าสุด (24 ชม.) แยกรายสมาชิก · ctx_peak = input ของรอบที่ใหญ่สุด
  const ag = jobs.find(j => j.role !== 'research' && Date.now() - j.created_at < 864e5), mctx = id => ((me.models.find(x => x.id === id)?.ctx_k || 128) * 1000);
  const agRows = ag ? [{ ...ag, title: ag.role === 'lead' ? 'หัวหน้าทีม' : 'Agent' }, ...(ag.team || []).map(k => ({ ...k, title: (k.role === 'review' ? 'ผู้ตรวจ' : 'ลูกทีม') + ' · ' + (k.title || '') }))] : [];
  const k = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n)), pm = (a, b) => b ? (a / b * 100).toFixed(a / b < 0.01 ? 2 : 1) + '%' : '-';
  // แถบบน: ใช้ไป / เผื่อคำตอบ / ว่าง เทียบทั้งหน้าต่าง context · แถบส่วนประกอบ: สัดส่วนจริงของสิ่งที่ใช้อยู่ (ไม่บังคับความกว้างขั้นต่ำจนส่วนเล็กดูเท่าส่วนใหญ่)
  const seg = (n, total, c, l) => n > 0 ? `<i style="width:${Math.max(n / total * 100, 0.6)}%;background:${c}" title="${esc(l)} ${k(n)}"></i>` : '';
  const meter = seg(r.used, r.max, 'var(--blue, #3b82f6)', 'ใช้ไป') + seg(r.reserve, r.max, 'rgba(var(--ov, 255,255,255), .18)', 'เผื่อคำตอบ');
  const est = r.parts.reduce((a, p) => a + p.tok, 0) || 1, parts = r.parts.map(p => `<i style="flex:${p.tok};background:${CTX_COLORS[p.k] || '#888'}" title="${esc(p.label)} ${k(p.tok)}"></i>`).join('');
  const t = r.tokens || {}, inAll = (t.fresh || 0) + (t.cw || 0) + (t.cr || 0), kp = (l, v, sub = '') => `<div class="cx-k"><small class="muted">${l}</small><b>${v}</b>${sub ? `<small class="muted">${sub}</small>` : ''}</div>`;
  sheet('Context ของแชตนี้', `<div class="sheet-form ctxs">
    <div class="cx-head"><b>${k(r.used)}</b><span class="muted"> / ${k(r.max)} token · ${r.pct}%</span></div>
    <small class="muted" style="margin-top:-6px">${r.model ? esc(r.model) + ' · ' : ''}${r.real ? 'ตัวเลขจริงจากผู้ให้บริการ (คำตอบล่าสุด)' : 'ประมาณจากจำนวนตัวอักษร'} · ส่งให้โมเดล ${r.msgs} ข้อความ${r.compacted ? ' · เคยย่อแชตแล้ว' : ''}</small>
    <div class="ctxbar meter">${meter}</div>
    <div class="cx-leg"><span><i style="background:var(--blue, #3b82f6)"></i>ใช้ไป ${k(r.used)}</span><span><i style="background:rgba(var(--ov, 255,255,255), .18)"></i>เผื่อคำตอบ ${k(r.reserve)}</span><span><i></i>ว่าง ${k(r.free)}</span></div>
    ${r.byModel?.length ? `<b style="margin-top:8px">Token ในแชตนี้ <small class="muted">ตัวเลขจริงจากผู้ให้บริการ · ${t.replies} คำตอบ</small></b>
    <div class="cx-kpis">${kp('Input', k(t.fresh), 'ส่งเข้าใหม่')}${kp('Cache write', k(t.cw), 'เขียนลง cache')}${kp('Cache read', k(t.cr), 'อ่านจาก cache')}${kp('Output', k(t.out), 'AI ตอบ')}${kp('ติด cache', t.hit == null ? '-' : t.hit + '%', inAll ? `${k(t.cr)} จาก ${k(inAll)} ขาเข้า` : '')}</div>
    ${t.known < t.replies ? `<small class="muted">คำตอบเก่า ${t.replies - t.known} ข้อความไม่มีข้อมูล cache (นับเป็น Input ทั้งหมด)</small>` : ''}
    ${r.byModel.length > 1 ? `<div class="tw"><table class="tbl cx-t"><tr><th>โมเดล</th><th>ตอบ</th><th>Input</th><th>C.write</th><th>C.read</th><th>Output</th><th>ติด cache</th></tr>${r.byModel.map(m => `<tr><td>${esc(m.name)}</td><td>${m.replies}</td><td>${k(m.fresh)}</td><td>${k(m.cw)}</td><td>${k(m.cr)}</td><td>${k(m.tout)}</td><td>${pm(m.cr, m.fresh + m.cw + m.cr)}</td></tr>`).join('')}</table></div>` : ''}` : ''}
    <b style="margin-top:8px">อะไรอยู่ใน context <small class="muted">ประมาณ</small></b>
    <div class="ctxbar">${parts}</div>
    <div class="tw"><table class="tbl">${r.parts.map(p => `<tr><td><span class="dot" style="background:${CTX_COLORS[p.k] || '#888'}"></span>${esc(p.label)}${p.detail ? `<br><small class="muted">${esc(p.detail)}</small>` : ''}</td><td>${k(p.tok)}</td><td class="muted">${pm(p.tok, est)}</td></tr>`).join('')}</table></div>
    <label class="sw-row"><span class="sw"><input type="checkbox" id="cxauto" ${me.auto_compact !== false ? 'checked' : ''}><span></span></span> ${L4('ย่อแชตยาวให้อัตโนมัติ', 'Shorten long chats automatically')}</label>
    <button type="button" class="acs-row" id="cxat" ${me.auto_compact === false ? 'hidden' : ''}><span>${L4('ย่อเมื่อ context ถึง', 'Shorten at')}</span><b>${me.compact_at ? acK(me.compact_at) : L4('ค่าปกติ', 'Standard')}</b>${ic('right', 'sm')}</button>
    ${r.models?.length > 1 ? `<b style="margin-top:6px">ถ้าคุยต่อด้วยโมเดลอื่น</b><div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>ขนาด context</th><th>เต็ม</th></tr>${r.models.map(m => { const p2 = Math.round(r.used / m.max * 1000) / 10; return `<tr ${onPickModel ? `data-pickm="${m.id}" style="cursor:pointer"` : ''} class="${m.id === r.model_id ? 'on' : ''}"><td>${esc(m.name)}${m.id === r.model_id ? ' <small class="muted">(ใช้อยู่)</small>' : ''}</td><td>${k(m.max)}</td><td class="${p2 >= 90 ? 'bad' : p2 >= 70 ? 'warn' : ''}">${p2}%</td></tr>`; }).join('')}</table></div>${onPickModel ? '<small class="muted">แตะแถวเพื่อสลับไปใช้โมเดลนั้น</small>' : ''}` : ''}
    ${agRows.length ? `<b style="margin-top:6px">Agent บนเซิร์ฟเวอร์ (งานล่าสุด · ${esc(ag.status)})</b><p class="muted" style="margin:0;font-size:12.5px">Agent ทำงานนอกแชตนี้ แต่ละตัวมี context แยกกัน · ตัวเลขจริงจากผู้ให้บริการ</p><div class="tw"><table class="tbl"><tr><th>สมาชิก</th><th>context สูงสุด</th><th>token เข้า/ออก</th></tr>${agRows.map(x => `<tr><td>${esc(x.title.slice(0, 40))}<br><small class="muted">${esc(me.models.find(m => m.id === x.model_id)?.name || '')}${x.doing ? ' · ' + esc(x.doing) : ''}</small></td><td>${x.ctx_peak ? `${k(x.ctx_peak)} / ${k(mctx(x.model_id))}<br><small class="muted">${(x.ctx_peak / mctx(x.model_id) * 100).toFixed(1)}%</small>` : '<span class="muted">ยังไม่เริ่ม</span>'}</td><td>${x.tin ? k(x.tin) + ' / ' + k(x.tout || 0) : '-'}</td></tr>`).join('')}</table></div>` : ''}
    ${chatId ? '<button type="button" class="btn blue sm" id="cxnow">ย่อแชตตอนนี้</button>' : ''}
    <p class="muted" style="margin:0;font-size:12.5px">ส่วนประกอบเป็นการประมาณจากจำนวนตัวอักษร (ภาษาไทยนับหนักกว่าอังกฤษ) · ติด cache = token ขาเข้าที่อ่านจาก cache ÷ ขาเข้าทั้งหมด ยิ่งสูงยิ่งถูกและเร็ว · ย่อแชต = สรุปข้อความเก่าเหลือ 2 ข้อความล่าสุด</p></div>`, (d, close) => {
    d.querySelectorAll('[data-pickm]').forEach(tr => tr.onclick = () => { close(); onPickModel(+tr.dataset.pickm); });
    d.querySelector('#cxat').onclick = () => acOpen(); d.querySelector('#cxauto').onchange = async e => { d.querySelector('#cxat').hidden = !e.target.checked; try { await api('/me', { method: 'PUT', body: { auto_compact: e.target.checked } }); me.auto_compact = e.target.checked; toast(e.target.checked ? 'เปิดย่อแชตอัตโนมัติ' : 'ปิดย่อแชตอัตโนมัติ', 'ok'); } catch (x) { e.target.checked = !e.target.checked; d.querySelector('#cxat').hidden = !e.target.checked; toast(x.message, 'bad'); } };
    const now = d.querySelector('#cxnow'); if (now) now.onclick = async () => { now.disabled = true; now.textContent = 'กำลังย่อ...'; try { const c = await api(`/chats/${chatId}/compact`, { method: 'POST' }); toast(c.ok ? 'ย่อแชตแล้ว' : 'แชตยังสั้นเกินกว่าจะย่อ', c.ok ? 'ok' : ''); close(); if (c.ok) onCompact?.(); } catch (x) { toast(x.message, 'bad'); now.disabled = false; now.textContent = 'ย่อแชตตอนนี้'; } };
  });
}
// V1: ช่องพิมพ์หรือแถบล่างที่ลอยอยู่ ณ ตอนนี้ (วัดทุกครั้ง เพราะช่องพิมพ์สูงขึ้นได้และแต่ละหน้าเก็บความสูงไว้คนละที่)
const lowBar = () => [...document.querySelectorAll('.compose, #cwform, .v-dock2, .v-hcap'), document.getElementById('dx')?.shadowRoot?.querySelector('#dock')].filter(e => e?.offsetHeight).map(e => e.getBoundingClientRect()).filter(r => r.top < innerHeight && r.bottom > innerHeight - 80).sort((a, b) => a.top - b.top)[0];
// ความจำข้ามแชต (memory.js): โหลดเมื่อแชตมีโน้ตความจำ หรือเปิดหน้าจัดการ
let memP = null; const memJs = () => window.MEM ? Promise.resolve(window.MEM) : (memP ||= loadJs('/memory.js').then(() => window.MEM, x => { memP = null; throw x; }));
// ย่อแชตอัตโนมัติ (/autocompact · autocompact.js): คำสั่งในช่องพิมพ์ แถวในหน้า Context และเส้นบอกในแชตว่าถึงไหนที่สรุปไว้แล้ว
const acK = n => n >= 1e6 ? +(n / 1e6).toFixed(2) + 'M' : +(n / 1e3).toFixed(1) + 'k';
let acP = null; const acJs = () => window.ACOMP ? Promise.resolve(window.ACOMP) : (acP ||= loadJs('/autocompact.js').then(() => window.ACOMP, x => { acP = null; throw x; }));
/** โมเดลกับ context ของแชตที่เปิดอยู่ (หน้าแชตและหน้า Code) */
const acHere = () => { const id = document.querySelector('#cmodel,#nmodel,#model')?.value, m = me?.models?.find(x => String(x.id) === id) || null; return { model: m, used: window.acUsed?.() || 0 }; };
const acOpen = (arg = '') => acJs().then(A => A.run(arg, acHere())).catch(x => toast(x.message, 'bad'));
/** ข้อความที่กำลังจะส่งเป็นคำสั่งนี้ไหม (ทำให้แล้ว ไม่ต้องส่งให้ AI) */
const acTake = text => { const x = /^\/autocompact(?:\s+(.*))?$/i.exec(String(text || '').trim()); if (x) acOpen(x[1] || ''); return !!x; };
/** เส้นใต้ข้อความสุดท้ายที่ถูกสรุป (m.sum จากเซิร์ฟเวอร์) */
function sumLine(box, msgs) { box?.querySelector('.sumln')?.remove(); const i = msgs.findIndex(m => m.sum), el = i < 0 ? null : box?.children[i]; el?.insertAdjacentHTML('beforeend', `<div class="sumln" data-notr><span>${L4('ข้อความด้านบนถูกสรุปแล้ว AI อ่านจากฉบับสรุป', 'Messages above were summed up. The AI reads the summary')}</span></div>`); }
/** เซิร์ฟเวอร์กำลังย่อแชตหลังตอบเสร็จ (done.squeeze): ถามเป็นระยะจนเสร็จ แล้วบอกในแชต · here = ยังเปิดแชตนี้อยู่ไหม */
function sumWait(q, get, here, done) {
  const idOf = m => +(m.id || m.mid) || 0, was = idOf(get().find(m => m.sum) || {}), // mid = คำตอบที่เพิ่งได้ในหน้านี้
    gaps = [5, 8, 14, 25, 40], next = () => { const s = gaps.shift(); if (s) setTimeout(async () => {
    if (!here()) return; const r = await api('/context?' + new URLSearchParams(q)).catch(() => null); if (!here()) return; const msgs = get(), last = r?.sum > 0 && msgs.findLast(m => idOf(m) > 0 && idOf(m) <= r.sum);
    if (!last || idOf(last) <= was) return next(); msgs.forEach(m => { delete m.sum; }); last.sum = 1; toast(me.compact_at && r.compact_at ? L4(`ย่อแชตแล้ว ถึง ${acK(me.compact_at)} ที่ตั้งไว้`, `Chat shortened at the ${acK(me.compact_at)} you set`) : L4('ย่อแชตแล้ว ข้อความเก่าถูกสรุปไว้', 'Chat shortened. Older messages were summed up'), 'ok'); done?.(r);
  }, s * 1000); }; next();
}
const memorySheet = () => memJs().then(M => M.open()).catch(x => toast(x.message, 'bad'));
// เครื่องมือของฉัน (mytools.js): การ์ดในแชต และแท็บ Tools ของ Connectors
let toolsP = null; const toolsJs = () => window.MYT ? Promise.resolve(window.MYT) : (toolsP ||= loadJs('/mytools.js').then(() => window.MYT, x => { toolsP = null; throw x; }));
const openTools = (id, v) => openConnectors('tools', { id, v });
function toast(msg, kind = '', o = {}) { // o.onClick = กดแล้วทำอะไร (ค้างนานขึ้น) · o.ms = เวลาแสดง
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg;
  if (o.onClick) { t.style.cursor = 'pointer'; t.style.pointerEvents = 'auto'; t.setAttribute('role', 'button'); t.onclick = () => { t.remove(); o.onClick(); }; }
  document.body.append(t); const low = UI1 && lowBar();
  if (low) { // ลอยเหนือช่องพิมพ์พอดี และไม่ล้นขอบจอ
    const half = t.offsetWidth / 2 + 16; t.style.bottom = Math.min(innerHeight - low.top + 14, innerHeight - 140) + 'px';
    t.style.left = Math.max(half, Math.min(innerWidth - half, (low.left + low.right) / 2)) + 'px';
  }
  setTimeout(() => t.remove(), o.ms || (o.onClick ? 9000 : 2800)); return t;
}
// ป้ายของหน้าต่างยืนยัน: โค้ดส่งมาเป็นอังกฤษ หน้าภาษาไทยเห็นเป็นไทย (เพิ่มคำใหม่ที่นี่ที่เดียว)
const SHEET_TH = { OK: 'ตกลง', Cancel: 'ยกเลิก', Skip: 'ข้าม', Save: 'บันทึก', Confirm: 'ยืนยัน', Create: 'สร้าง', Send: 'ส่ง', Resend: 'ส่งใหม่', 'Send to everyone': 'ส่งถึงทุกคน', 'Pay now': 'จ่ายเลย', Remember: 'จำไว้', Reset: 'รีเซ็ต', Switch: 'สลับ', Undo: 'ย้อนกลับ', 'Undo all': 'ย้อนทั้งหมด', 'Replace all': 'แทนที่ทั้งหมด', 'Generate image': 'สร้างรูป', 'Add skill': 'เพิ่ม Skill',
  Delete: 'ลบ', 'Delete forever': 'ลบถาวร', 'Delete folder': 'ลบโฟลเดอร์', 'Delete account forever': 'ลบบัญชีถาวร', Disconnect: 'ยกเลิกการเชื่อม', 'Revoke key': 'ยกเลิก key', 'Log out': 'ออกจากระบบ', 'Delete project': 'ลบโปรเจกต์', 'Rename project': 'เปลี่ยนชื่อโปรเจกต์', 'Delete workspace': 'ลบ workspace', 'New workspace': 'สร้าง workspace' };
const sheetWord = s => (window.LANG !== 'en' && typeof SHEET_TH[s] === 'string' ? SHEET_TH[s] : s);
function confirmSheet(msg, { title = 'ยืนยัน', ok = 'OK', cancel = 'Cancel', danger = false } = {}) {
  return new Promise(res => {
    let done = false;
    sheet(sheetWord(title), `<div class="sheet-form"><p class="sheet-msg">${esc(msg)}</p><div class="sheet-acts"><button type="button" class="btn out" data-c>${esc(sheetWord(cancel))}</button><button type="button" class="btn ${danger ? 'red' : 'blue'}" data-ok>${esc(sheetWord(ok))}</button></div></div>`, (d, close) => {
      const fin = v => { if (done) return; done = true; close(); res(v); };
      d.querySelector('[data-ok]').onclick = () => fin(true);
      d.querySelector('[data-c]').onclick = () => fin(false);
      d.querySelector('.x').onclick = () => fin(false);
      d.addEventListener('click', e => { if (e.target === d) fin(false); });
    });
  });
}
function promptSheet(msg, def = '', { title = 'กรอกข้อมูล', placeholder = '', ok = 'Save', cancel = 'Cancel', type = 'text' } = {}) {
  return new Promise(res => {
    let done = false;
    sheet(sheetWord(title), `<form class="sheet-form"><p class="sheet-msg">${esc(msg)}</p>${type === 'textarea' ? `<textarea name="val" rows="6" placeholder="${esc(placeholder)}">${esc(def)}</textarea>` : `<input name="val" type="${esc(type)}" value="${esc(def)}" placeholder="${esc(placeholder)}" required>`}<div class="sheet-acts"><button type="button" class="btn out" data-c>${esc(sheetWord(cancel))}</button><button class="btn blue">${esc(sheetWord(ok))}</button></div></form>`, (d, close) => {
      const inp = d.querySelector('[name=val]');
      setTimeout(() => { inp.focus(); inp.select(); }, 30);
      const fin = v => { if (done) return; done = true; close(); res(v); };
      d.querySelector('form').onsubmit = e => { e.preventDefault(); fin(inp.value); };
      d.querySelector('[data-c]').onclick = () => fin(null);
      d.querySelector('.x').onclick = () => fin(null);
      d.addEventListener('click', e => { if (e.target === d) fin(null); });
    });
  });
}
// ---------- ที่ทำงานของ AI (Chat / Code): แชตอย่างเดียว · ในเบราว์เซอร์ · คอมของฉัน · Kyber Cloud ----------
ICONS.cloud = '<path d="M7 18.5h10.2a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.3 9.4 4.6 4.6 0 0 0 7 18.5z"/>';
ICONS.laptop = '<rect x="4.5" y="5" width="15" height="10.5" rx="2.5"/><path d="M2.5 19h19"/>';
const ENVS = {
  chat: ['msg', 'Normal Chat', 'Normal Chat', 'แชต ค้นเว็บ ทำรูปและหน้าเว็บตัวอย่าง เร็วที่สุด'],
  web: ['globe', 'ในเบราว์เซอร์', 'เบราว์เซอร์', 'AI แก้ไฟล์ในโปรเจกต์ ดูตัวอย่างในหน้าเว็บ'],
  pc: ['laptop', 'Kyber Harness', 'Harness', 'แอปบนคอม ให้ AI ใช้ไฟล์และโปรแกรมในเครื่องคุณ'],
  cloud: ['cloud', 'Kyber Cloud', 'Kyber Cloud', 'เครื่องส่วนตัว 6 core · 16GB ไฟล์อยู่ถาวร ปิดแอปได้ งานยังทำต่อ'],
};
// ที่ทำงานเลือกได้ตอนเริ่ม session เท่านั้น: การ์ดตอนเริ่ม → ส่งข้อความแรกแล้วเป็นป้ายล็อก · เปลี่ยน = เริ่ม session ใหม่ (envNewSheet)
const cloudOk = () => !!me?.plan?.cowork;
const hasDesktop = () => !!window.astraDesktop;
const envTagHTML = (k, ok = cloudOk) => k !== 'cloud' ? '' : ok() ? `<span class="env-tag">${me.plan.cloud_addon ? 'Add-on' : 'รวมในแพลน'}</span>` : `<span class="env-tag lock">${ic('lock', 'sm')}Add-on</span>`;
// ตอนเริ่ม session: ปุ่มเล็กในช่องพิมพ์ บอกที่ทำงานปัจจุบัน · แตะ = แผ่นเลือก (Kyber Harness บนเว็บ = เลือกไม่ได้ มีปุ่มดาวน์โหลดแอป)
function envCardsHTML(cur, opts, status = {}) {
  const [i, , t] = ENVS[cur] || ENVS.chat;
  return `<button type="button" class="cb pick env-chip${cur === 'cloud' ? ' is-cloud' : ''}" data-cur="${cur}" data-opts="${opts}" data-st="${esc(JSON.stringify(status))}" aria-haspopup="dialog" aria-label="ให้ AI ทำงานที่ไหน: ${t}" title="ให้ AI ทำงานที่ไหน">${ic(i, 'sm')}<span>${t}</span>${ic('down', 'sm')}</button>`;
}
function bindEnvCards(box, pick, ok = cloudOk) {
  box.onclick = e => {
    const b = e.target.closest('.env-chip'); if (!b) return;
    const cur = b.dataset.cur, status = JSON.parse(b.dataset.st || '{}');
    const row = k => {
      const [i, t, , d] = ENVS[k], off = k === 'pc' && !hasDesktop(), on = k === cur && !off, st = status[k] ? `<small>${esc(status[k].text)}</small>` : `<small>${off ? 'ใช้ได้ในแอป Kyber Harness (Windows · Linux)' : d}</small>`;
      if (off) return `<div class="env-opt off" aria-disabled="true"><span class="env-ic">${ic(i)}</span><span class="env-tx"><b>${t}</b>${st}</span><a class="env-dl" href="/#download">${ic('download', 'sm')}ดาวน์โหลด</a></div>`;
      return `<button type="button" class="env-opt${on ? ' on' : ''}${k === 'cloud' ? ' is-cloud' : ''}" data-env="${k}" aria-pressed="${on}"><span class="env-ic">${ic(i)}</span><span class="env-tx"><b>${t}${envTagHTML(k, ok)}</b>${st}</span>${on ? ic('check', 'sm') : ''}</button>`;
    };
    sheet('ให้ AI ทำงานที่ไหน', `<div class="env-list">${b.dataset.opts.split(',').map(row).join('')}</div><p class="env-lockn">${ic('lock', 'sm')}ที่ทำงานล็อกเมื่อส่งข้อความแรก ถ้าจะเปลี่ยนให้เริ่ม session ใหม่</p>`, (d, close) => {
      d.querySelector('.sheet')?.classList.add('env-sheet');
      d.querySelector('.env-list').onclick = e => { const o = e.target.closest('button[data-env]'); if (!o) return; const k = o.dataset.env; close(); if (k === cur && !(k === 'pc' && !status.pc?.ok)) return; if (k === 'cloud' && !ok()) return cloudAddonSheet(() => pick('cloud')); pick(k); };
    });
  };
}
// ป้ายที่ทำงานของ session ที่เริ่มแล้ว (มีกุญแจ) · แตะ = envNewSheet
const envBadgeHTML = (cur, id) => { const [i, t] = ENVS[cur] || ENVS.chat; return `<button type="button" class="env-badge is-${cur}" id="${id}" aria-haspopup="dialog" title="session นี้ทำงาน${cur === 'chat' ? 'แบบ Normal Chat' : ': ' + t} · แตะเพื่อเริ่ม session ใหม่ที่อื่น">${ic(i, 'sm')}<span>${t}</span>${ic('lock', 'sm')}</button>`; };
// สรุปบริบทจาก session เดิม (ลูกค้าเลือกเองว่าจะพาไปไหม) · ใส่เป็นข้อความตั้งต้นในช่องพิมพ์ แก้/ลบได้ก่อนส่ง
function carryText(msgs) {
  const txt = m => (typeof m?.content === 'string' ? m.content : Array.isArray(m?.content) ? m.content.map(x => x?.text || '').join(' ') : '').replace(/\[\[file:[\s\S]*?\]\]/g, '').replace(/\s+/g, ' ').trim();
  const cut = (x, n) => x.length > n ? x.slice(0, n) + '…' : x;
  const us = (msgs || []).filter(m => m.role === 'user' && txt(m)), as = (msgs || []).filter(m => m.role === 'assistant' && txt(m));
  if (!us.length) return '';
  return `ทำต่อจากงานใน session ก่อน\n- งานที่ขอ: ${cut(txt(us[0]), 300)}${us.length > 1 ? `\n- ล่าสุดขอ: ${cut(txt(us.at(-1)), 300)}` : ''}${as.length ? `\n- AI ตอบล่าสุด: ${cut(txt(as.at(-1)), 600)}` : ''}\n\n`;
}
// session ที่เริ่มแล้ว: บอกที่ทำงาน + ปุ่มเริ่ม session ใหม่ที่อื่น · start(k, carry) · carry = ติ๊ก "พาบริบทไปด้วย" (จำค่าล่าสุด)
function envNewSheet(cur, opts, start, info = '', ok = cloudOk) {
  let carry = false; try { carry = localStorage.getItem('envCarry') === '1'; } catch { /* ไม่มีที่เก็บ */ }
  const [ci, ct] = ENVS[cur] || ENVS.chat;
  const row = k => {
    const [i, t] = ENVS[k];
    if (k === cur) return `<div class="env-opt cur" aria-disabled="true"><span class="env-ic">${ic(i)}</span><span class="env-tx"><b>${t}</b><small>ใช้อยู่ใน session นี้</small></span></div>`;
    if (k === 'pc' && !hasDesktop()) return `<div class="env-opt off" aria-disabled="true"><span class="env-ic">${ic(i)}</span><span class="env-tx"><b>session ใหม่บน ${t}</b><small>ใช้ได้ในแอป Kyber Harness</small></span><a class="env-dl" href="/#download">${ic('download', 'sm')}ดาวน์โหลด</a></div>`;
    return `<button type="button" class="env-opt${k === 'cloud' ? ' is-cloud' : ''}" data-env="${k}"><span class="env-ic">${ic(i)}</span><span class="env-tx"><b>session ใหม่${k === 'chat' ? 'แบบ ' : 'บน '}${t}${envTagHTML(k, ok)}</b><small>${ENVS[k][3]}</small></span>${ic('right', 'sm')}</button>`;
  };
  sheet(`session นี้ทำงาน${cur === 'chat' ? 'แบบ Normal Chat' : 'บน' + ct}`, `<p class="env-sub">${ic(ci, 'sm')} ที่ทำงานเลือกได้ตอนเริ่ม session เท่านั้น ถ้าจะเปลี่ยนให้เริ่ม session ใหม่ ${info}</p>
    <div class="env-list">${opts.map(row).join('')}</div>
    <label class="sw-row env-carry"><span class="sw"><input type="checkbox" id="envcarry" ${carry ? 'checked' : ''}><span></span></span><span>พาบริบทของ session นี้ไปด้วย<small>ใส่สรุปงานเดิมไว้ในช่องพิมพ์ แก้หรือลบได้ก่อนส่ง</small></span></label>`, (d, close) => {
    d.querySelector('.sheet')?.classList.add('env-sheet');
    d.querySelector('#envcarry').onchange = e => { try { localStorage.setItem('envCarry', e.target.checked ? '1' : '0'); } catch { /* ไม่มีที่เก็บ */ } };
    d.querySelector('.env-list').onclick = e => { if (e.target.closest('.env-dl')) return; const b = e.target.closest('button[data-env]'); if (!b) return; const k = b.dataset.env, c = d.querySelector('#envcarry').checked; close(); if (k === 'cloud' && !ok()) return cloudAddonSheet(() => start('cloud', c)); start(k, c); };
  });
}
// ใส่ข้อความตั้งต้นในช่องพิมพ์ (ไม่ทับข้อความที่พิมพ์ไว้)
const prefill = (sel, text) => { const t = $(sel); if (!t || !text || t.value.trim()) return; t.value = text; t.dispatchEvent(new Event('input')); t.focus(); };
// Kyber Cloud Add-on (แพลนที่ไม่รวม Kyber Cloud): ซื้อจากเครดิตในแตะเดียว · done() เรียกหลังซื้อสำเร็จ
async function cloudAddonSheet(done) {
  const info = await api('/cloud-addon').catch(() => null);
  if (!info?.enabled) return sheet('Kyber Cloud', `<div class="sheet-form"><p class="sheet-msg">Kyber Cloud ใช้ได้กับแพลน Plus ขึ้นไป</p><a class="btn blue" href="/plans">ดูแพลน</a></div>`);
  const rig = `<svg class="ca-rig" viewBox="0 0 300 140" aria-hidden="true"><defs><linearGradient id="caf" x1="0" x2="1"><stop offset="0" stop-color="var(--h1,#7fe3f2)"/><stop offset=".35" stop-color="var(--h2,#a9adff)"/><stop offset=".7" stop-color="var(--h3,#f2a3cf)"/><stop offset="1" stop-color="var(--h4,#f6dca0)"/></linearGradient></defs>
    <path d="M0 118h300M0 130h300" stroke="currentColor" opacity=".12"/><rect x="28" y="50" width="50" height="68" rx="8" fill="none" stroke="currentColor" opacity=".14"/><rect x="222" y="50" width="50" height="68" rx="8" fill="none" stroke="currentColor" opacity=".14"/>
    <rect x="96" y="22" width="108" height="96" rx="10" fill="var(--ca-box,#0e0e12)" stroke="url(#caf)" stroke-width="1.5"/>
    ${[34, 52, 70, 88].map((y, i) => `<rect x="108" y="${y}" width="84" height="13" rx="3" fill="currentColor" opacity=".08"/><rect x="114" y="${y + 4.5}" width="${[40, 28, 46, 34][i]}" height="4" rx="2" fill="currentColor" opacity=".35"/><circle cx="183" cy="${y + 6.5}" r="2.3" fill="${i === 3 ? 'var(--h2,#a9adff)' : '#3ccf8e'}" class="${i === 3 ? 'ca-blink' : ''}"/>`).join('')}</svg>`;
  const feats = ['เครื่องส่วนตัว 6 core · 16GB รันโค้ด เปิดเว็บ ทำไฟล์ Excel, PDF, สไลด์ และวิดีโอ', 'ไดรฟ์ /drive ไฟล์อยู่ถาวร ใช้ต่อได้ทุกงาน', 'เลือกโมเดลได้ทุกตัวในแพลน Agent ตัวเดียวกับแอปบนคอม', 'ปิดแอปได้ งานยังทำต่อ เสร็จแล้วแจ้งเตือน'];
  const until = info.until ? `<p class="ca-until">${ic('check', 'sm')} ใช้ได้ถึง ${new Date(info.until).toLocaleDateString(typeof LOC === 'string' ? LOC : 'th-TH', { dateStyle: 'medium' })} · ซื้อเพิ่ม = ต่อจากวันเดิม</p>` : '';
  sheet('Kyber Cloud Add-on', `<div class="ca">${rig}<p class="env-sub">${info.inPlan ? 'แพลนของคุณรวม Kyber Cloud อยู่แล้ว' : `แพลน ${esc(me.plan.name)} ยังไม่รวม Kyber Cloud เพิ่มได้เป็นรายเดือน ใช้ได้ไม่จำกัดเหมือน Pro`}</p>${until}
    <ul class="ca-feat">${feats.map(f => `<li>${ic('check', 'sm')}<span>${f}</span></li>`).join('')}</ul>
    <div class="ca-price"><b>฿${info.price}</b><span>/${info.days} วัน · หักจากเครดิต (มี ฿${baht(me.balance)})</span></div>
    <p class="ca-note muted">ค่าโมเดลระหว่างทำงานหักลิมิตแพลนตามปกติ</p>
    ${info.inPlan ? '' : `<button type="button" class="btn blue ca-buy" id="cabuy">${info.until ? 'ต่ออายุ' : 'เพิ่ม Cloud Add-on'} · ฿${info.price}</button>`}
    <a class="btn out ca-up" href="/plans">อัปเกรดเป็น Pro (รวม Kyber Cloud)</a></div>`, (d, close) => {
    d.querySelector('.sheet')?.classList.add('ca-sheet');
    d.querySelector('#cabuy')?.addEventListener('click', async e => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const r = await api('/cloud-addon', { method: 'POST' }); me.balance = r.balance; me.plan.cowork = true; me.plan.cloud_addon = r.until;
        close(); toast('เพิ่ม Kyber Cloud แล้ว ใช้ได้ถึง ' + new Date(r.until).toLocaleDateString('th-TH', { dateStyle: 'medium' }), 'ok'); done?.();
      } catch (x) { b.disabled = false; toast(x.message, 'bad'); if (/เครดิต|Wallet/.test(x.message)) setTimeout(() => { location.href = '/plans?topup=1'; }, 1400); }
    });
  });
}
const optHTML = (v, title, desc, on) => `<button class="opt ${on ? 'on' : ''}" data-v="${esc(v)}"><span class="opt-t">${title}</span><span class="opt-d">${desc}</span>${on ? `<i>${ic('check')}</i>` : ''}</button>`;
// ---------- ตัวเลือก (select) แบบกำหนดเอง: แทนเมนูเนทีฟของระบบ (วงกลมเรดิโอ) ด้วยแผ่นเลือกของเว็บในทุกหน้า ----------
// select ยังอยู่ในหน้าเหมือนเดิม (ค่า/เหตุการณ์ change ใช้ได้ตามปกติ) แค่เปลี่ยนวิธีเปิดรายการ · ใส่ data-native เพื่อใช้เมนูเนทีฟ
(() => {
  const pickable = e => { const s = e.target.closest?.('select'); return s && !s.multiple && !s.hidden && !s.disabled && s.dataset.native == null ? s : null; };
  const title = s => s.getAttribute('aria-label') || s.closest('label')?.textContent.trim().slice(0, 60) || s.previousElementSibling?.matches?.('label') && s.previousElementSibling.textContent.trim().slice(0, 60) || 'เลือกรายการ';
  const pick = s => {
    if (document.querySelector('.sel-bg')) return;
    const opts = [...s.options], d = document.createElement('div'); d.className = 'sheet-bg sel-bg'; // วางซ้อนบนแผ่นที่เปิดอยู่ ไม่ปิดแผ่นเดิม
    d.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title(s))}"><div class="sheet-h"><b>${esc(title(s))}</b><button type="button" class="x" aria-label="ปิด">${ic('x')}</button></div>
      <div class="sheet-b sel-sheet">${opts.map((o, i) => `<button type="button" class="opt ${i === s.selectedIndex ? 'on' : ''}" data-i="${i}" ${o.disabled ? 'disabled' : ''}><span class="opt-t">${esc(o.textContent.trim() || '—')}</span>${i === s.selectedIndex ? `<i>${ic('check')}</i>` : ''}</button>`).join('')}</div></div>`;
    d.onclick = e => { if (e.target === d || e.target.closest('.x')) d.remove(); };
    d.querySelectorAll('.opt[data-i]').forEach(b => b.onclick = () => {
      const i = +b.dataset.i; d.remove();
      if (i !== s.selectedIndex) { s.selectedIndex = i; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    document.body.append(d); d.querySelector('.opt.on')?.scrollIntoView({ block: 'center' });
  };
  let moved = false, sx = 0, sy = 0;
  document.addEventListener('touchstart', e => { const t = e.touches[0]; moved = false; sx = t.clientX; sy = t.clientY; }, { capture: true, passive: true });
  document.addEventListener('touchmove', e => { const t = e.touches[0]; if (Math.abs(t.clientX - sx) + Math.abs(t.clientY - sy) > 10) moved = true; }, { capture: true, passive: true });
  document.addEventListener('mousedown', e => { if (pickable(e)) e.preventDefault(); }, true);
  document.addEventListener('touchend', e => { const s = pickable(e); if (s && !moved && e.cancelable) { e.preventDefault(); pick(s); } }, { capture: true, passive: false });
  document.addEventListener('click', e => { const s = pickable(e); if (s) { e.preventDefault(); pick(s); } }, true);
  document.addEventListener('keydown', e => { const s = pickable(e); if (s && [' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); pick(s); } }, true);
})();
const pickTo = sel => (d, close) => d.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (me?.models.find(m => String(m.id) === b.dataset.v)?.locked) { close(); toast('โมเดลนี้ต้องเติมเครดิต (ขั้นต่ำ ฿1) แล้วจ่ายตามที่ใช้จริง'); return go('/plans?topup=1'); } const s = $(sel); s.value = b.dataset.v; s.dispatchEvent(new Event('change')); close(); });
// ---------- โลโก้ค่ายโมเดล: ค่าเริ่มต้นจาก Simple Icons (CC0) · แทนด้วยรูปที่อัปโหลดในหลังบ้านได้ (ค่าตั้ง model_icons) ----------
const VENDOR_SVG = {"deepseek":"<path d=\"M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45\"/>","claude":"<path d=\"m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z\"/>","gemini":"<path d=\"M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81\"/>","kimi":"<path d=\"M21.765.351C22.998.351 24 1.353 24 2.586S22.998 4.82 21.765 4.82h-1.974c-.15 0-.26-.12-.26-.26V2.586A2.237 2.237 0 0 1 21.765.35M9.41 13.388l8.447-8.377c.16-.16.07-.471-.14-.471h-4.55s-.1.02-.14.06l-9.099 9.029c-.14.14-.35.02-.35-.21V4.81c0-.15-.1-.27-.221-.27H.22c-.12 0-.22.12-.22.27v18.57c0 .15.1.27.22.27h3.137c.12 0 .22-.12.22-.27v-3.79c0-.08.03-.16.08-.21l2.826-2.796c.07-.07.16-.08.241-.03l7.546 5.551a8.9 8.9 0 0 0 4.018 1.493c.12.01.23-.11.23-.27V19.76c0-.14-.08-.25-.19-.26a5.8 5.8 0 0 1-2.355-.942l-6.533-4.73c-.14-.09-.15-.32-.03-.441\"/>","qwen":"<path d=\"M23.919 14.545 20.817 9.17l1.47-2.544a.56.56 0 0 0 0-.566l-1.633-2.83a.57.57 0 0 0-.49-.283h-6.207L12.487.402a.57.57 0 0 0-.49-.284H8.732a.56.56 0 0 0-.49.284L5.139 5.775h-2.94a.56.56 0 0 0-.49.284L.077 8.887a.56.56 0 0 0 0 .567L3.18 14.83l-1.47 2.545a.56.56 0 0 0 0 .566l1.634 2.83a.57.57 0 0 0 .49.283h6.205l1.47 2.545a.57.57 0 0 0 .49.284h3.266a.57.57 0 0 0 .49-.284l3.104-5.375h2.94a.57.57 0 0 0 .49-.283l1.634-2.828a.55.55 0 0 0-.004-.568M8.733.686l1.634 2.828-1.634 2.828H21.8L20.164 9.17H7.425L5.63 6.06Zm1.306 19.801-6.205-.002 1.634-2.83h3.265L2.201 6.344h3.267q3.182 5.517 6.367 11.032zm10.124-5.66L18.53 12l-6.532 11.315-1.634-2.83c2.129-3.673 4.25-7.351 6.373-11.028h3.592l3.102 5.374z\"/>","mistral":"<path d=\"M17.143 3.429v3.428h-3.429v3.429h-3.428V6.857H6.857V3.43H3.43v13.714H0v3.428h10.286v-3.428H6.857v-3.429h3.429v3.429h3.429v-3.429h3.428v3.429h-3.428v3.428H24v-3.428h-3.43V3.429z\"/>","meta":"<path d=\"M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z\"/>","x":"<path d=\"M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z\"/>","nvidia":"<path d=\"M8.948 8.798v-1.43a6.7 6.7 0 0 1 .424-.018c3.922-.124 6.493 3.374 6.493 3.374s-2.774 3.851-5.75 3.851c-.398 0-.787-.062-1.158-.185v-4.346c1.528.185 1.837.857 2.747 2.385l2.04-1.714s-1.492-1.952-4-1.952a6.016 6.016 0 0 0-.796.035m0-4.735v2.138l.424-.027c5.45-.185 9.01 4.47 9.01 4.47s-4.08 4.964-8.33 4.964c-.37 0-.733-.035-1.095-.097v1.325c.3.035.61.062.91.062 3.957 0 6.82-2.023 9.593-4.408.459.371 2.34 1.263 2.73 1.652-2.633 2.208-8.772 3.984-12.253 3.984-.335 0-.653-.018-.971-.053v1.864H24V4.063zm0 10.326v1.131c-3.657-.654-4.673-4.46-4.673-4.46s1.758-1.944 4.673-2.262v1.237H8.94c-1.528-.186-2.73 1.245-2.73 1.245s.68 2.412 2.739 3.11M2.456 10.9s2.164-3.197 6.5-3.533V6.201C4.153 6.59 0 10.653 0 10.653s2.35 6.802 8.948 7.42v-1.237c-4.84-.6-6.492-5.936-6.492-5.936z\"/>","openai":"<path fill-rule=\"evenodd\" d=\"M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z\"></path>","minimax":"<path fill-rule=\"evenodd\" d=\"M16.278 2c1.156 0 2.093.927 2.093 2.07v12.501a.74.74 0 00.744.709.74.74 0 00.743-.709V9.099a2.06 2.06 0 012.071-2.049A2.06 2.06 0 0124 9.1v6.561a.649.649 0 01-.652.645.649.649 0 01-.653-.645V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v7.472a2.037 2.037 0 01-2.048 2.026 2.037 2.037 0 01-2.048-2.026v-12.5a.785.785 0 00-.788-.753.785.785 0 00-.789.752l-.001 15.904A2.037 2.037 0 0113.441 22a2.037 2.037 0 01-2.048-2.026V18.04c0-.356.292-.645.652-.645.36 0 .652.289.652.645v1.934c0 .263.142.506.372.638.23.131.514.131.744 0a.734.734 0 00.372-.638V4.07c0-1.143.937-2.07 2.093-2.07zm-5.674 0c1.156 0 2.093.927 2.093 2.07v11.523a.648.648 0 01-.652.645.648.648 0 01-.652-.645V4.07a.785.785 0 00-.789-.78.785.785 0 00-.789.78v14.013a2.06 2.06 0 01-2.07 2.048 2.06 2.06 0 01-2.071-2.048V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v3.8a2.06 2.06 0 01-2.071 2.049A2.06 2.06 0 010 12.9v-1.378c0-.357.292-.646.652-.646.36 0 .653.29.653.646V12.9c0 .418.343.757.766.757s.766-.339.766-.757V9.099a2.06 2.06 0 012.07-2.048 2.06 2.06 0 012.071 2.048v8.984c0 .419.343.758.767.758.423 0 .766-.339.766-.758V4.07c0-1.143.937-2.07 2.093-2.07z\"></path>","hunyuan":"<path fill-rule=\"evenodd\" d=\"M12 0c6.627 0 12 5.373 12 12s-5.373 12-12 12S0 18.627 0 12 5.373 0 12 0zm1.652 1.123l-.01-.001c.533.097 1.023.233 1.41.404 6.084 2.683 7.396 9.214 1.601 14.338a3.781 3.781 0 01-5.337-.328 3.654 3.654 0 01-.884-3.044c-1.934.6-3.295 2.305-3.524 4.45-.204 1.912.324 4.044 2.056 5.634l.245.067C10.1 22.876 11.036 23 12 23c6.075 0 11-4.925 11-11 0-5.513-4.056-10.08-9.348-10.877zM2.748 6.21c-.178.269-.348.536-.51.803l-.235.394.078-.167A10.957 10.957 0 001 12c0 4.919 3.228 9.083 7.682 10.49l.214.065C3.523 18.528 2.84 14.149 6.47 8.68A2.234 2.234 0 102.748 6.21zm10.157-5.172c4.408 1.33 3.61 5.41 2.447 6.924-.86 1.117-2.922 1.46-3.708 2.238-.666.657-1.077 1.462-1.212 2.291A5.303 5.303 0 0112 12.258a5.672 5.672 0 001.404-11.169 10.51 10.51 0 00-.5-.052z\"></path>","zhipu":"<path fill-rule=\"evenodd\" d=\"M11.991 23.503a.24.24 0 00-.244.248.24.24 0 00.244.249.24.24 0 00.245-.249.24.24 0 00-.22-.247l-.025-.001zM9.671 5.365a1.697 1.697 0 011.099 2.132l-.071.172-.016.04-.018.054c-.07.16-.104.32-.104.498-.035.71.47 1.279 1.186 1.314h.366c1.309.053 2.338 1.173 2.286 2.523-.052 1.332-1.152 2.38-2.478 2.327h-.174c-.715.018-1.274.64-1.239 1.368 0 .124.018.23.053.337.209.373.54.658.96.8.75.23 1.517-.125 1.9-.782l.018-.035c.402-.64 1.17-.96 1.92-.711.854.284 1.378 1.226 1.099 2.167a1.661 1.661 0 01-2.077 1.102 1.711 1.711 0 01-.907-.711l-.017-.035c-.2-.323-.463-.58-.851-.711l-.056-.018a1.646 1.646 0 00-1.954.746 1.66 1.66 0 01-1.065.764 1.677 1.677 0 01-1.989-1.279c-.209-.906.332-1.83 1.257-2.043a1.51 1.51 0 01.296-.035h.018c.68-.071 1.151-.622 1.116-1.333a1.307 1.307 0 00-.227-.693 2.515 2.515 0 01-.366-1.403 2.39 2.39 0 01.366-1.208c.14-.195.21-.444.227-.693.018-.71-.506-1.261-1.186-1.332l-.07-.018a1.43 1.43 0 01-.299-.07l-.05-.019a1.7 1.7 0 01-1.047-2.114 1.68 1.68 0 012.094-1.101zm-5.575 10.11c.26-.264.639-.367.994-.27.355.096.633.379.728.74.095.362-.007.748-.267 1.013-.402.41-1.053.41-1.455 0a1.062 1.062 0 010-1.482zm14.845-.294c.359-.09.738.024.992.297.254.274.344.665.237 1.025-.107.36-.396.634-.756.718-.551.128-1.1-.22-1.23-.781a1.05 1.05 0 01.757-1.26zm-.064-4.39c.314.32.49.753.49 1.206 0 .452-.176.886-.49 1.206-.315.32-.74.5-1.185.5-.444 0-.87-.18-1.184-.5a1.727 1.727 0 010-2.412 1.654 1.654 0 012.369 0zm-11.243.163c.364.484.447 1.128.218 1.691a1.665 1.665 0 01-2.188.923c-.855-.36-1.26-1.358-.907-2.228a1.68 1.68 0 011.33-1.038c.593-.08 1.183.169 1.547.652zm11.545-4.221c.368 0 .708.2.892.524.184.324.184.724 0 1.048a1.026 1.026 0 01-.892.524c-.568 0-1.03-.47-1.03-1.048 0-.579.462-1.048 1.03-1.048zm-14.358 0c.368 0 .707.2.891.524.184.324.184.724 0 1.048a1.026 1.026 0 01-.891.524c-.569 0-1.03-.47-1.03-1.048 0-.579.461-1.048 1.03-1.048zm10.031-1.475c.925 0 1.675.764 1.675 1.706s-.75 1.705-1.675 1.705-1.674-.763-1.674-1.705c0-.942.75-1.706 1.674-1.706zm-2.626-.684c.362-.082.653-.356.761-.718a1.062 1.062 0 00-.238-1.028 1.017 1.017 0 00-.996-.294c-.547.14-.881.7-.752 1.257.13.558.675.907 1.225.783zm0 16.876c.359-.087.644-.36.75-.72a1.062 1.062 0 00-.237-1.019 1.018 1.018 0 00-.985-.301 1.037 1.037 0 00-.762.717c-.108.361-.017.754.239 1.028.245.263.606.377.953.305l.043-.01zM17.19 3.5a.631.631 0 00.628-.64c0-.355-.279-.64-.628-.64a.631.631 0 00-.628.64c0 .355.28.64.628.64zm-10.38 0a.631.631 0 00.628-.64c0-.355-.28-.64-.628-.64a.631.631 0 00-.628.64c0 .355.279.64.628.64zm-5.182 7.852a.631.631 0 00-.628.64c0 .354.28.639.628.639a.63.63 0 00.627-.606l.001-.034a.62.62 0 00-.628-.64zm5.182 9.13a.631.631 0 00-.628.64c0 .355.279.64.628.64a.631.631 0 00.628-.64c0-.355-.28-.64-.628-.64zm10.38.018a.631.631 0 00-.628.64c0 .355.28.64.628.64a.631.631 0 00.628-.64c0-.355-.279-.64-.628-.64zm5.182-9.148a.631.631 0 00-.628.64c0 .354.279.639.628.639a.631.631 0 00.628-.64c0-.355-.28-.64-.628-.64zm-.384-4.992a.24.24 0 00.244-.249.24.24 0 00-.244-.249.24.24 0 00-.244.249c0 .142.122.249.244.249zM11.991.497a.24.24 0 00.245-.248A.24.24 0 0011.99 0a.24.24 0 00-.244.249c0 .133.108.236.223.247l.021.001zM2.011 6.36a.24.24 0 00.245-.249.24.24 0 00-.244-.249.24.24 0 00-.244.249.24.24 0 00.244.249zm0 11.263a.24.24 0 00-.243.248.24.24 0 00.244.249.24.24 0 00.244-.249.252.252 0 00-.244-.248zm19.995-.018a.24.24 0 00-.245.248.24.24 0 00.245.25.24.24 0 00.244-.25.252.252 0 00-.244-.248z\"></path>"};
const VENDOR_ALIAS = { gemini: 'gemini', llama: 'meta', grok: 'x', moonshot: 'kimi', chatgpt: 'openai', gpt: 'openai', glm: 'zhipu' }; // openai/minimax/hunyuan/zhipu: LobeHub Icons (MIT)
const vendorOf = name => String(name || '').trim().split(/\s+/)[0] || '';
const customIcons = () => { try { return JSON.parse(site.model_icons || '{}') || {}; } catch { return {}; } };
function vendorLogo(name, cls = '') {
  if (site.picker_logos === '0') return '';
  const raw = vendorOf(name).toLowerCase(), k = VENDOR_ALIAS[raw] || raw, custom = customIcons()[raw];
  if (raw === 'อัตโนมัติ' || raw === 'auto') return `<span class="vlogo ${cls}">${ic('sparkles')}</span>`; // โหมด Auto ไม่ใช่ค่ายไหน: ใช้ไอคอนแทนตัวอักษรตัวแรก
  const inner = /^data:image\//.test(custom || '') ? `<img src="${esc(custom)}" alt="">` : VENDOR_SVG[k] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${VENDOR_SVG[k]}</svg>` : `<b>${esc((vendorOf(name)[0] || '?').toUpperCase())}</b>`;
  return `<span class="vlogo ${cls}">${inner}</span>`;
}
// ---------- โลโก้ของเว็บที่ค้นเจอ ----------
// ขอผ่านเซิร์ฟเวอร์ของเรา (/logo/<โดเมน> · src/sitelogo.js) เบราว์เซอร์ลูกค้าจึงไม่แตะเว็บนั้น · ระหว่างรอและเว็บที่ไม่มีโลโก้ = ตัวอักษรแรก
const LOGOS = new Map(); // โดเมน → true ได้โลโก้แล้ว · false ไม่มี · 0 ยังไม่เคยเก็บไว้ (วาดซ้ำจะไม่ขอใหม่และไม่กะพริบ)
const siteOf = s => { const h = String(s || '').trim().toLowerCase().replace(/^https?:\/\//, '').split(/[/?#\s]/)[0].replace(/^www\./, ''); return /^(?:[^.\s:@]+\.)+[^.\s:@\d]{2,}$/.test(h) && !/\.(?:html?|[cm]?[jt]sx?|css|php|py|vue|svelte|md|json|txt|pdf|csv|xlsx?|docx?)$/.test(h) ? h : ''; };
const siteLetter = h => { const p = h.split('.'), i = p.length > 2 && /^(?:docs?|m|en|th|blog|help|support|developers?|api|app|shop|news)$/.test(p[0]) ? 1 : 0; return (p[i][0] || '?').toUpperCase(); };
const siteLogo = (host, sure = true) => { const h = siteOf(host), ok = LOGOS.get(h); return h ? `<i class="s-lg" data-l="${esc(siteLetter(h))}"${ok ? ' data-ok=""' : ''} aria-hidden="true">${ok === false || ok === 0 && !sure ? '' : `<img src="/logo/${encodeURIComponent(h)}?only${ok || sure ? '' : '&kept'}" alt="" width="18" height="18" decoding="async">`}</i>` : ''; };
/** โลโก้ซ้อนกันเป็นกอง (หัวแถวที่ย่ออยู่) */
const siteStack = (hosts, max = 4) => { const l = [...new Set(hosts.map(siteOf).filter(Boolean))].slice(0, max); return l.length ? `<span class="s-st" aria-hidden="true">${l.map(h => siteLogo(h)).join('')}</span>` : ''; };
/** ชื่อเว็บพร้อมโลโก้เรียงในบรรทัด */
const siteNames = hosts => (hosts || []).map(h => `<span class="s-h">${siteLogo(h)}${esc(h)}</span>`).join(' ');
/** รายการหน้าเว็บ: [{ title, url, no }] · รับเฉพาะลิงก์ http(s) */
const siteList = rows => `<ul class="s-list" data-notr>${rows.filter(x => /^https?:/i.test(x.url)).map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.url)}">${siteLogo(x.url)}<span><b>${esc(x.title || siteOf(x.url))}</b><small>${x.no ? `<em>[${x.no}]</em>` : ''}${esc(x.sub || siteOf(x.url))}</small></span></a></li>`).join('')}</ul>`;
/** รูปมาถึงหรือไม่มีโลโก้: load/error ของรูปไม่ลอยขึ้นมาและไม่ข้าม shadow root จึงต้องดักที่รากของแต่ละที่ */
const logoWatch = root => { for (const ev of ['load', 'error']) root.addEventListener(ev, e => { const i = e.target, box = i.nodeName === 'IMG' && i.parentNode; if (!box || !box.classList?.contains('s-lg')) return; const [h, q] = i.getAttribute('src').slice(6).split('?'); LOGOS.set(decodeURIComponent(h), ev === 'load' || (/kept/.test(q) ? 0 : false)); if (ev === 'load') box.setAttribute('data-ok', ''); else i.remove(); }, true); };
logoWatch(document);
// ลำดับในหน้าเลือกโมเดล = ช่อง sort ในหลังบ้านอย่างเดียว (รุ่นใหม่มีแค่ป้าย "ใหม่" ไม่ลัดคิว: เดิมค่ายสลับที่กันทุกครั้งที่มีรุ่นใหม่) · โมเดลนอกแพลนต่อท้ายใน me.models จึงเรียงใหม่ตรงนี้ · public=0 = ปิดขายแล้ว ไม่ขึ้นในรายการ ยกเว้นตัวที่เลือกอยู่หรือมียอดเฉพาะโมเดลเหลือ
const bySort = ms => [...ms].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0)), pickOrder = (ms, keep = '') => bySort(ms.filter(m => m.public !== 0 || m.mcredit > 0 || String(m.id) === String(keep)));
const isPick = m => !!m?.pick || /(^|,)\s*pick\s*(,|$)/i.test(m?.cats || ''); // แอดมินติดหมวด pick = ตัวแนะนำของค่าย (แตะค่ายแล้วได้ตัวนี้ก่อน · ขึ้นก่อนในหน้าราคา)
// ยังไม่เคยเลือกโมเดล = ตัวแนะนำตัวแรกในแพลน ไม่ใช่ตัวแรกของรายการ (ตัวแรกคือรุ่นแรงสุดของค่ายแรก กินลิมิตเยอะ)
const startModel = (ms = me?.models || []) => { const l = ms.filter(m => !m.locked && !['image', 'embedding'].includes(m.provider)), own = l.filter(m => !m.wallet), by = a => pickOrder(a).find(m => isPick(m) && !isUncen(m)) || [...a].sort((x, y) => isUncen(x) - isUncen(y) || x.multiplier - y.multiplier)[0]; return by(own) || by(l) || ms[0]; };
const modelOpts = saved => { const l = bySort(me.models).filter(m => !m.locked), v = l.some(m => String(m.id) === saved) ? saved : String(startModel()?.id ?? ''); return l.map(m => `<option value="${m.id}" ${String(m.id) === v ? 'selected' : ''}>${esc(m.name)}</option>`).join(''); };
// รายการสั้นบนหน้าแรก/หน้าราคา/หน้า API: ตัวแรกกับตัวแนะนำของแต่ละค่าย (n ตัวแรกตรง ๆ จะเป็นค่ายเดียวทั้งหมด)
const leadModels = (l, n) => { const by = new Map(); for (const m of l) { const k = isUncen(m) ? '' : vendorOf(m.name); if (k && m.provider !== 'image') by.set(k, [...(by.get(k) || []), m]); } const top = new Set([...new Set([...by.values()].flatMap(g => [g.find(isPick), g[0]]).filter(m => m && !/^ashborn/i.test(m.name)).concat(l))].slice(0, n)); return l.filter(m => top.has(m)); };
// หมวดตามงาน (ช่อง cats ในหลังบ้าน) · โมเดลสร้างรูปเข้าหมวดรูปเอง
const catsOf = m => [...new Set([...String(m.cats || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean), ...(m.provider === 'image' ? ['image'] : [])])];
let _mst = null, _mstP = null; // คุณภาพจริงต่อโมเดล (เสถียร % · ลิมิตกี่เท่า) ดึงครั้งเดียวต่อหน้า
// ป้ายเตือนใต้กล่องพิมพ์ตามโมเดลที่เลือก (หน้าแชต + หน้าโค้ด)
// ตระกูล Uncen: กำลังปรับคุณภาพ · Harness (Agent/Code) + โมเดลที่ไม่เหมาะกับงานหลายขั้นตอน: เตือนว่าอาจพลาด
const isUncen = m => /uncen/i.test(m?.name || '');
const noAgent = m => /(^|,)\s*noagent\s*(,|$)/i.test(m?.cats || ''); // แอดมินติดหมวด noagent = ซ่อนจากโหมด Agent (เช่น GLM 5.4 ตอบยาวรวดเดียวแทนเรียกเครื่องมือ)
// โปรของโมเดล (จาก /api/me และ /api/pricing): จ่ายด้วยลิมิต = ใช้ลิมิตน้อยลง · จ่ายจากเครดิต = ราคาลด · หมดเวลาแล้วหายเอง
const offerNow = m => { const o = m?.offer; return !o || (o.until && o.until <= Date.now()) || !(m.wallet ? o.off : o.less) ? null : o; };
const offerDay = o => o.until ? new Date(o.until).toLocaleDateString(window.LANG === 'en' ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short' }) : '';
const offerTag = m => { const o = offerNow(m); return !o ? '' : m.wallet ? L4(`ลด ${o.off}%`, `${o.off}% off`) : L4(`ลิมิต −${o.less}%`, `Limit −${o.less}%`); };
const offerLine = m => { const o = offerNow(m), d = o && offerDay(o); return !o ? '' : (m.wallet ? L4(`ราคาลด ${o.off}%`, `${o.off}% off the price`) : L4(`ใช้ลิมิตน้อยลง ${o.less}%`, `Uses ${o.less}% less of your limit`)) + (d ? L4(` ถึง ${d}`, ` until ${d}`) : ''); };
const mulOf = m => { const o = !m.wallet && offerNow(m); return Math.round((+m.multiplier || 0) * (o ? 1 - o.less / 100 : 1) * 100) / 100; };
const mulHTML = m => { const x = mulOf(m); return x === +m.multiplier ? `×${m.multiplier}` : `<s>×${m.multiplier}</s> ×${x}`; };
const isPricey = m => /(^|,)\s*pricey\s*(,|$)/i.test(m?.cats || ''); // แอดมินติดหมวด pricey = ป้าย "แพงพิเศษ" (ต้นทุนผู้ให้บริการสูงผิดปกติ)
const harnessWeak = (m, flagged = []) => /uncen|flash|lite|nano|mini\b/i.test(m?.name || '') || flagged.some(x => x.model === m?.name?.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, ''));
// ตัวแนะนำแทนโมเดลที่ไม่เสถียร: ระดับเดียวกัน (Uncen แนะนำ Uncen, DeepSeek แนะนำ DeepSeek) ค่ายเดียวกันก่อน และงาน Agent ไม่แนะนำตัวที่ไม่เก่ง Agent
const famOf = n => String(n || '').trim().split(/\s+/)[0].toLowerCase();
function stableAlt(m, { harness = false, flagged = [] } = {}) {
  const ok = x => _mst?.[x.id]?.ok ?? 0, same = x => famOf(x.name) === famOf(m.name);
  return (me?.models || []).filter(x => x.id !== m.id && !x.locked && x.provider !== 'image' && ok(x) >= 95 && isUncen(x) === isUncen(m) && /deepseek/i.test(x.name) === /deepseek/i.test(m.name) && !(harness && (noAgent(x) || harnessWeak(x, flagged))))
    .sort((a, b) => same(b) - same(a) || ok(b) - ok(a))[0] || null;
}
// ป้ายเตือนโมเดลในช่องพิมพ์: แสดงอันเดียว (สำคัญสุดก่อน) พร้อมปุ่มเปลี่ยนโมเดลในคลิกเดียว · sel = <select> ของโมเดลในหน้านั้น
// เตือนแบบแนะนำ (ไม่เก่ง Agent / แพง) ขึ้นครั้งเดียวต่อแชต: mwSeen() ตอนส่งข้อความ · mwReset() ตอนเปิดแชตอื่น
const _mwSeen = new Set();
const mwReset = () => _mwSeen.clear();
const mwSeen = () => document.querySelectorAll('.mwarn[data-once]').forEach(el => { _mwSeen.add(el.dataset.once); el.remove(); });
const agentAlt = (m, flagged = []) => { const ok = (me?.models || []).filter(x => x.id !== m.id && !x.locked && x.provider !== 'image' && !noAgent(x) && !harnessWeak(x, flagged) && !isPricey(x)); return ok.find(x => /sonnet/i.test(x.name)) || ok[0] || null; };
function modelWarnHTML(m, { harness = false, flagged = [], sel = '' } = {}) {
  if (!m) return '';
  const st = _mst?.[m.id]; if (!_mst && !_mstP) _mstP = api('/model-stats').then(r => { _mst = r || {}; document.dispatchEvent(new Event('kyber:mst')); }).catch(() => {}); // สถิติจริง 7 วัน (โหลดครั้งเดียว แล้ววาดป้ายใหม่)
  let k, t, alt = null, once = false;
  if (harness && noAgent(m)) { k = 'weak'; t = 'โมเดลนี้ไม่รองรับโหมด Agent: ระบบจะใช้โมเดลอื่นทำงาน Agent แทน'; alt = agentAlt(m, flagged); once = true; }
  else if (st?.ok != null && st.ok < 90) { k = 'unstable'; t = `ไม่เสถียรชั่วคราว: 7 วันล่าสุดตอบสำเร็จ ${st.ok}% · ระบบจะสลับไปตัวสำรองให้เมื่อพลาด`; alt = stableAlt(m, { harness, flagged }); }
  else if (isPricey(m)) { k = 'pricey'; t = 'แพงพิเศษ: ราคาต่อ token สูงกว่าโมเดลทั่วไปหลายเท่า ใช้ลิมิตและเครดิตหมดเร็ว'; once = true; }
  else if (isUncen(m) && site?.uncen_notice === '1') { k = 'upd'; t = 'กำลังอยู่ระหว่างการอัปเดตคุณภาพ · Model จะตอบช้าลงและสะดุดเป็นบางครั้ง'; } // แอดมินเปิดปิดในหลังบ้าน (ตั้งค่า)
  if (!k) return '';
  const key = `${k}:${m.id}`; if (once && _mwSeen.has(key)) return '';
  return `<div class="mwarn mwarn-${k}" role="status"${once ? ` data-once="${key}"` : ''}>${ic('alert', 'sm')}<span>${t}</span>${alt && sel ? `<button type="button" class="mw-sw" data-mwsw="${alt.id}" data-sel="${sel}">เปลี่ยนเป็น ${esc(alt.name)}</button>` : ''}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-mwsw]'); if (!b) return; const s = document.querySelector(b.dataset.sel); if (s) { s.value = b.dataset.mwsw; s.dispatchEvent(new Event('change')); } });
// ---------- หน้าเลือกโมเดล (UI 2.5 Noir): ค้นหา · มุมมอง แนะนำ/ทั้งหมด/ค่าย · แถวโมเดลพร้อมสถานะจริงและตัวคูณลิมิต ----------
const PICK_GROUPS = [['code', 'สำหรับงานโค้ดและ Agent'], ['general', 'ใช้ประจำวัน'], ['write', 'งานเขียน'], ['docs', 'อ่านเอกสารและรูป'], ['math', 'คณิตและตรรกะ'], ['image', 'สร้างรูป']];
function modelSheet(which) {
  if (UI1) { const b = $({ '#model': '#mdl', '#nmodel': '#nmdl', '#cmodel': '#cmdl' }[which]); return V1.picker(which, b?.offsetParent ? b : document.activeElement, { from: b?.closest('.v-pickc'), cover: !!b?.offsetParent, align: 'center' }); }
  const cur = $(which).value, auto = $(which).querySelector('option[value="auto"]');
  const free = m => m.mcredit > 0 ? (m.mtokens ? `แพ็ก ~${m.mtokens >= 1e6 ? Math.round(m.mtokens / 1e5) / 10 + 'M' : Math.round(m.mtokens / 1e3) + 'K'} token` : `เหลือ ฿${m.mcredit}`) : me.plan?.free_models?.includes(m.id) ? 'ฟรีไม่จำกัด' : me.claude_credit && /^claude\b.*\beco$/i.test(m.name.trim()) ? `แถม ≈$${me.claude_credit.usd}` : '';
  const right = m => { const f = free(m); return f ? `<span class="np-free">${esc(f)}</span>` : site.picker_mult === '0' ? '' : `<span class="np-x">${mulHTML(m)}</span>`; };
  const tags = m => (offerNow(m) ? `<span class="np-off">${esc(offerTag(m))}</span>` : '') + (m.new_until > Date.now() ? '<span class="np-new">ใหม่</span>' : '') + (isPricey(m) ? '<span class="np-hot">แพงพิเศษ</span>' : '') + (_mst?.[m.id]?.ok != null && _mst[m.id].ok < 90 ? '<span class="np-upd">ไม่เสถียร</span>' : isUncen(m) && site?.uncen_notice === '1' ? '<span class="np-upd">กำลังอัปเดต</span>' : '') + (m.locked ? `<span class="np-lock">${ic('lock', 'sm')}</span>` : '');
  const line = m => esc(m.note || [m.wallet && 'จ่ายจากเครดิต', m.vision && 'อ่านรูป', m.effort !== 'none' && 'Thinking'].filter(Boolean).join(' · ') || 'ทั่วไป');
  const row = m => `<button type="button" class="np-row${String(m.id) === cur ? ' on' : ''}${m.locked ? ' lock' : ''}" data-v="${m.id}" data-q="${esc((m.name + ' ' + (m.note || '')).toLowerCase())}">${vendorLogo(m.name)}<span class="np-t"><b>${esc(m.name)}${tags(m)}</b><small><i class="np-dot" data-dot="${m.id}"></i>${line(m)}</small></span>${right(m)}${String(m.id) === cur ? `<i class="np-ck">${ic('check')}</i>` : ''}</button>`;
  const ms = pickOrder(me.models, cur).filter(m => !(which === '#model' && typeof agentOn === 'function' && agentOn() && noAgent(m))), groupOf = m => (PICK_GROUPS.find(([k]) => catsOf(m).includes(k)) || ['other'])[0];
  const views = {
    rec: () => [...PICK_GROUPS, ['other', 'อื่น ๆ']].map(([k, l]) => { const g = ms.filter(m => groupOf(m) === k); return g.length ? `<div class="np-sec">${l}</div>${g.map(row).join('')}` : ''; }).join(''),
    all: () => ms.map(row).join(''),
    price: () => `<div class="np-sec">ถูกไปแพง · นับจากตัวคูณลิมิตต่อ token</div>${[...ms].sort((x, y) => (free(x) ? 0 : mulOf(x)) - (free(y) ? 0 : mulOf(y))).map(row).join('')}`, // ลูกค้าขอ: เรียงตามราคาต่อ token
    vendor: () => [...new Map(ms.map(m => [vendorOf(m.name), 1])).keys()].map(v => `<div class="np-sec">${esc(v)}</div>${ms.filter(m => vendorOf(m.name) === v).map(row).join('')}`).join(''),
  };
  let view = 'rec'; try { view = localStorage.getItem('pickView') || 'rec'; } catch { /* */ } if (!views[view]) view = 'rec';
  sheet(which.endsWith('2') ? 'โมเดลที่ 2 (เทียบ)' : 'เลือกโมเดล', `<div class="np">
      <label class="np-search">${ic('search', 'sm')}<input type="search" placeholder="ค้นหาโมเดล หรือพิมพ์งานที่จะทำ…" aria-label="ค้นหาโมเดล" autocomplete="off"></label>
      <div class="np-seg" role="tablist" aria-label="มุมมอง">${[['rec', 'แนะนำ'], ['all', 'ทั้งหมด'], ['vendor', 'ค่าย'], ['price', 'ราคา']].map(([k, l]) => `<button type="button" role="tab" data-pv="${k}" aria-selected="${k === view}" class="${k === view ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${auto ? `<button type="button" class="np-auto${cur === 'auto' ? ' on' : ''}" data-v="auto"><span class="vlogo auto">${ic('sparkles')}</span><span class="np-t"><b>อัตโนมัติ</b><small>ระบบเลือกให้: ถามทั่วไปใช้โมเดลประหยัด โจทย์ยากหรือโค้ดใช้โมเดลเก่ง</small></span>${cur === 'auto' ? `<i class="np-ck">${ic('check')}</i>` : ''}</button>` : ''}
      <div class="np-list" id="npList">${views[view]()}</div>
      <p class="np-empty" hidden>ไม่พบโมเดลที่ตรงกับคำค้น</p>
      <a class="opt-more" href="/pricing">ดูราคาและรายละเอียดโมเดล →</a></div>`, (d, close) => {
    // สถานะจริง 7 วัน: สำเร็จ ≥95% เขียว · ≥80% เหลือง · ต่ำกว่านั้นแดง (ยังไม่มีข้อมูล = เทา)
    const paint = () => d.querySelectorAll('[data-dot]').forEach(e => { const s = _mst?.[e.dataset.dot]; if (!s?.ok) return; e.className = 'np-dot ' + (s.ok >= 95 ? 'g' : s.ok >= 80 ? 'y' : 'r'); e.title = `สำเร็จ ${s.ok}% ใน 7 วัน`; });
    const bind = () => { pickTo(which)(d, close); paint(); };
    const q = d.querySelector('.np-search input'), list = d.querySelector('#npList'), empty = d.querySelector('.np-empty');
    const filt = () => {
      const t = q.value.trim().toLowerCase(); let n = 0;
      list.querySelectorAll('.np-row').forEach(r => { const hit = !t || r.dataset.q.includes(t); r.hidden = !hit; if (hit) n++; });
      list.querySelectorAll('.np-sec').forEach(h => { let x = h.nextElementSibling, any = false; while (x && !x.classList.contains('np-sec')) { if (!x.hidden) any = true; x = x.nextElementSibling; } h.hidden = !any; });
      empty.hidden = n > 0;
    };
    d.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => {
      view = b.dataset.pv; try { localStorage.setItem('pickView', view); } catch { /* */ }
      d.querySelectorAll('[data-pv]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
      list.innerHTML = views[view](); bind(); filt();
    });
    q.oninput = filt;
    bind();
    if (!_mst) api('/model-stats').then(r => { _mst = r || {}; paint(); }).catch(() => {});
    d.querySelector('.sheet')?.classList.add('np-sheet');
  });
}
// ระดับความคิด: การ์ดแถบลาก (dots.js) · เปลี่ยนแล้วมีผลทันที การ์ดยังเปิดไว้ให้ลองระดับอื่น · จอกว้าง = ป๊อปที่ปุ่ม มือถือ = แผ่นล่าง
const EFFORT_SHORT = { xhigh: 'X-High' }, effName = v => (EFFORT_INFO[v] || EFFORT_INFO[''])[0];
const effChip = (b, v) => { b.innerHTML = `${DOTS.mini(v)}<span class="effn">${effName(v)}</span>${ic('down', 'sm')}`; b.title = 'Effort: ' + effName(v); b.setAttribute('aria-label', b.title); }; // ปุ่มเลือกระดับ · ที่แคบเหลือแค่จุดไฟ (.effn ซ่อนใน CSS) ชื่อยังอยู่ในป้าย
function effortSheet(sel, m, at) {
  if (UI1 && at) return V1.picker({ '#effort': '#model', '#neffort': '#nmodel', '#ceffort': '#cmodel' }[sel], at, { from: at.closest('.v-pickc'), cover: true, align: 'center' });
  const list = modelEfforts(m), s = $(sel); if (!list.length || !s) return;
  const sp = L4('ความเร็ว', 'Speed'), us = L4('ใช้ลิมิต', 'Limit use');
  let v = list.includes(s.value) ? s.value : list[0], happy = 0;
  const n = list.length, spot = i => `calc(18px + (100% - 36px) * ${n > 1 ? i / (n - 1) : .5})`; // ตรงกับจุดหยุดของแถบ
  if (innerWidth > 760) k4Pop(at, 396);
  sheet('ระดับความคิด', `<div class="efc"><div class="efc-t"><span class="efc-k">ระดับความคิด</span><span class="efc-m">${esc(m?.name || '')}</span><b></b></div>
    ${n > 1 ? `<div class="dial" role="slider" tabindex="0" aria-label="ระดับความคิด" aria-valuemin="0" aria-valuemax="${n - 1}"><canvas aria-hidden="true"></canvas></div>
    <div class="efc-s">${list.map((x, i) => `<button type="button" tabindex="-1" data-ef="${x}" style="left:${spot(i)}">${EFFORT_SHORT[x] || effName(x)}</button>`).join('')}</div>` : ''}
    <div class="efc-b"><div><p class="efc-d"></p><div class="efc-u"></div></div>${DOTS.petHTML('efc-pet')}</div></div>`, d => {
    d.querySelector('.sheet').classList.add('np-sheet', 'ef-sheet');
    const host = d.querySelector('.dial'), pet = d.querySelector('.efc-pet');
    const show = () => {
      d.querySelector('.efc-t b').textContent = effName(v); d.querySelector('.efc-d').textContent = (n > 1 ? '' : L4('โมเดลนี้มีระดับเดียว · ', 'This model has one level · ')) + L4(EFFORT_INFO[v][1], EFFORT_INFO[v][2]);
      d.querySelector('.efc-u').innerHTML = `<span>${sp}${DOTS.pips(DOTS.speed(v), sp)}</span><span>${us}${DOTS.pips(DOTS.cost(v), us)}</span>`;
      d.querySelectorAll('[data-ef]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ef === v));
      if (host) { host.setAttribute('aria-valuenow', list.indexOf(v)); host.setAttribute('aria-valuetext', effName(v)); }
      DOTS.mood(pet, happy ? 'done' : DOTS.RANK[v] >= .8 ? 'work' : 'idle', v);
    };
    const set = x => { v = x; clearTimeout(happy); happy = v && x === list.at(-1) ? setTimeout(() => { happy = 0; if (d.isConnected) show(); }, 1500) : 0; s.value = v; s.dispatchEvent(new Event('change')); show(); };
    show(); DOTS.mount(d);
    if (host) { const bar = DOTS.dial(host, { levels: list, value: v, onInput: set }); d.querySelectorAll('[data-ef]').forEach(b => { b.onclick = () => bar.set(b.dataset.ef); }); host.focus({ preventScroll: true }); }
  });
}

const BUILTIN_PROMPTS = [
  ['สรุปประเด็นสำคัญ', 'ช่วยสรุปข้อความต่อไปนี้เป็นข้อๆ กระชับ เข้าใจง่าย และดึงประเด็นสำคัญออกมา:\n\n'],
  ['แปลไทย-อังกฤษเป็นธรรมชาติ', 'ช่วยแปลข้อความนี้ให้เป็นภาษาที่สละสลวย เป็นธรรมชาติ ไม่แข็งทื่อ:\n\n'],
  ['รีวิวโค้ด & หาบั๊ก', 'ช่วยตรวจโค้ดนี้ หาบั๊ก จุดเสี่ยงด้านความปลอดภัย และจุดที่ควรปรับปรุงให้เร็วขึ้น:\n\n'],
  ['เขียน Unit Test', 'ช่วยเขียน Unit Test ที่ครอบคลุมทั้งกรณีปกติและ Edge Cases สำหรับโค้ดนี้:\n\n'],
  ['อธิบายโค้ดทีละขั้น', 'ช่วยอธิบายการทำงานของโค้ดนี้ทีละขั้นตอนแบบเข้าใจง่าย:\n\n'],
];
// คลัง Prompt: พรอมต์ของฉันเก็บบนเซิร์ฟเวอร์เป็น Skill แบบ "พรอมต์สำเร็จรูป" (as_text) จึงใช้ได้ทุกเครื่องและเลือกได้จาก / ด้วย
async function promptLibSheet(onPick) {
  const key = 'astra_prompts';
  try { // ย้ายพรอมต์เก่าที่เคยเก็บในเครื่องขึ้นเซิร์ฟเวอร์ครั้งเดียว
    const old = JSON.parse(localStorage.getItem(key) || '[]');
    if (old.length) { for (const [t, b] of old) await api('/skills', { method: 'POST', body: { name: String(t).slice(0, 60), content: b, as_text: true } }).catch(() => {}); localStorage.removeItem(key); }
  } catch { /* ไม่มีที่เก็บในเครื่อง */ }
  const draw = async force => {
    const mine = (await loadSkills(force)).filter(s => s.as_text && s.user_id);
    sheet('คลัง Prompt', `<div class="sheet-form">
      <form id="plf" class="row" style="flex-wrap:nowrap"><input name="t" placeholder="ชื่อ Prompt" style="max-width:130px" required maxlength="60"><input name="b" placeholder="ข้อความคำสั่ง..." required><button class="btn blue sm">Add</button></form>
      <p class="muted" style="margin:0;font-size:12px">พิมพ์ / ในช่องข้อความเพื่อเลือกพรอมต์ได้เร็วขึ้น</p>
      ${mine.length ? `<div class="muted" style="font-size:12px">Prompt ของฉัน</div>` + mine.map(p => `<div class="mem"><button type="button" class="linkb" style="flex:1;text-align:left;color:var(--porcelain)" data-use="m:${p.id}"><b>${esc(p.name)}</b> <span class="muted">${esc(p.content.slice(0, 50))}</span></button><button type="button" data-delp="${p.id}" aria-label="ลบ">${ic('x')}</button></div>`).join('') : ''}
      <div class="muted" style="font-size:12px">แนะนำ</div>
      ${BUILTIN_PROMPTS.map((p, i) => optHTML('b:' + i, ic('book') + esc(p[0]), esc(p[1].slice(0, 60)) + '...')).join('')}
    </div>`, (d, close) => {
      d.querySelector('#plf').onsubmit = async e => {
        e.preventDefault(); const fd = new FormData(e.target);
        try { await api('/skills', { method: 'POST', body: { name: fd.get('t').trim(), content: fd.get('b').trim(), as_text: true } }); draw(true); } catch (x) { toast(x.message, 'bad'); }
      };
      d.querySelectorAll('[data-delp]').forEach(b => b.onclick = async () => { await api('/skills/' + b.dataset.delp, { method: 'DELETE' }).catch(() => {}); draw(true); });
      d.querySelectorAll('[data-v],[data-use]').forEach(b => b.onclick = () => {
        const [kind, idx] = (b.dataset.v || b.dataset.use).split(':');
        const text = kind === 'm' ? mine.find(x => x.id === +idx)?.content : BUILTIN_PROMPTS[+idx]?.[1];
        close(); if (text) onPick(text);
      });
    });
  };
  draw(true);
}


let _skillsCache = null;
async function loadSkills(force) {
  if (!_skillsCache || force) _skillsCache = await api('/skills').catch(() => []);
  return _skillsCache;
}
// พิมพ์ / ที่ต้นช่องข้อความ = เลือก Skill (พิมพ์ต่อเพื่อค้นหา · ↑↓ Enter หรือแตะเพื่อเปิด/ปิด Skill นั้น · สูงสุด 3)
// ---------- /usage: ภาพรวม · โมเดล · ลิมิต (พิมพ์ /usage ในช่องแชต) ----------
const USAGE_COLORS = ['#338ced', '#e76624', '#00a888', '#8a8f98']; // 3 โมเดลที่ใช้มากสุด + อื่นๆ (สีตามลำดับคงที่ ไม่วนสี)
async function usageSheet(tab = 'ov', range = '7') {
  const nf = n => n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(Math.round(n || 0));
  const dshort = d => new Date(d + 'T00:00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
  const left = t => { if (!t) return ''; const ms = t - Date.now(); if (ms <= 0) return ' · รีเซ็ตแล้ว'; const h = ms / 36e5; return h >= 48 ? ` · รีเซ็ตอีก ${Math.floor(h / 24)} วัน` : ` · รีเซ็ตอีก ${Math.floor(h)}ชม. ${Math.floor(ms / 6e4) % 60}น.`; }; // ยังไม่เริ่มรอบ = ไม่ต้องบอกเวลา
  const cache = {};
  const load = async r => cache[r] ||= await api('/usage/summary?range=' + r);
  const seg = (items, cur, attr) => `<div class="uz-seg" role="tablist">${items.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === cur}" class="${k === cur ? 'on' : ''}" data-${attr}="${k}">${l}</button>`).join('')}</div>`;
  const tile = (l, v, sub, txt) => `<div class="uz-tile"><span>${l}</span><b class="${txt ? 'txt' : ''}">${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const ov = d => { const o = d.overview, sp = [o.split.chat && `แชต ${o.split.chat}%`, o.split.api && `API ${o.split.api}%`, o.split.agent && `Agent ${o.split.agent}%`].filter(Boolean).join(' · ');
    const mx = Math.max(...o.heat.map(h => h.t), 1), lv = t => !t ? '' : t / mx > .66 ? 'l4' : t / mx > .33 ? 'l3' : t / mx > .1 ? 'l2' : 'l1';
    const pad = (new Date(o.heat[0].d + 'T00:00:00').getDay() + 6) % 7; // ให้แถวตรงวันจันทร์–อาทิตย์
    return `<div class="uz-tiles">
      ${tile('แชต / งาน', o.sessions.toLocaleString(LOC), `แชต ${o.chats} · Agent ${o.jobs}`)}${tile('ข้อความ', o.messages.toLocaleString(LOC), `เฉลี่ย ${o.per_day.toLocaleString(LOC)} / วัน`)}${tile('Token รวม', nf(o.tokens), sp || '-')}
      ${tile('วันที่ใช้', o.active_days, o.streak > 1 ? `ต่อเนื่อง ${o.streak} วัน` : '')}${tile('Cache hit', o.cache_pct + '%', o.saved > 0 ? `ประหยัด ~฿${o.saved.toLocaleString(LOC)}` : 'ยิ่งสูงยิ่งถูก')}${tile('โมเดลที่ใช้บ่อย', o.favorite ? esc(o.favorite.name) : '-', o.favorite ? `${o.favorite.pct}% ของ token` : '', true)}</div>
      <div class="uz-hm-h"><span>กิจกรรม 26 สัปดาห์</span><span class="uz-lg">น้อย <i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> มาก</span></div>
      <div class="uz-hm" role="img" aria-label="กิจกรรมรายวัน 26 สัปดาห์">${'<i class="pad"></i>'.repeat(pad)}${o.heat.map(h => `<i class="${lv(h.t)}" title="${dshort(h.d)} · ${h.n} ข้อความ · ${nf(h.t)} token"></i>`).join('')}</div>`; };
  const md = d => { const m = d.models, tot = m.buckets.map(b => b.v.reduce((a, x) => a + x, 0)), mx = Math.max(...tot, 1), step = Math.pow(10, Math.floor(Math.log10(mx))), top = Math.ceil(mx / step) * step || 1, every = Math.ceil(m.buckets.length / 8);
    if (!tot.some(Boolean)) return '<p class="muted" style="margin:24px 0;text-align:center">ยังไม่มีการใช้งานในช่วงนี้</p>';
    const rest = m.list.slice(3);
    return `<div class="uz-chart"><div class="uz-y"><span>${nf(top)}</span><span>${nf(top / 2)}</span><span>0</span></div><div class="uz-plot"><i class="gl" style="top:0"></i><i class="gl" style="top:50%"></i>
      ${m.buckets.map((b, i) => `<button type="button" class="uz-bar" style="height:${tot[i] ? Math.max(1.5, tot[i] / top * 100) : 0}%" data-tip="${i}" aria-label="${dshort(b.d)} ${nf(tot[i])} token">${b.v.map((v, s) => v ? `<s style="flex:${v};background:${USAGE_COLORS[s]}"></s>` : '').reverse().join('')}</button>`).join('')}</div></div>
      <div class="uz-x">${m.buckets.map((b, i) => `<span>${i % every === 0 || i === m.buckets.length - 1 ? (m.weekly ? dshort(b.d) : +b.d.slice(8)) : ''}</span>`).join('')}</div>
      <div class="uz-tip" hidden></div>
      <div class="uz-ml">${m.list.slice(0, 3).map((x, i) => `<div class="uz-mr"><i style="background:${USAGE_COLORS[i]}"></i><span class="n">${esc(x.name)}</span><span class="s">${nf(x.tin)} in · ${nf(x.tout)} out · cache ${x.cache_pct}%</span><b>${x.pct}%</b></div>`).join('')}
      ${rest.length ? `<div class="uz-mr"><i style="background:${USAGE_COLORS[3]}"></i><span class="n">อื่นๆ (${rest.length} โมเดล)</span><span class="s">${nf(rest.reduce((a, x) => a + x.tin, 0))} in · ${nf(rest.reduce((a, x) => a + x.tout, 0))} out</span><b>${Math.round(rest.reduce((a, x) => a + x.pct, 0) * 10) / 10}%</b></div>` : ''}</div>`;
  };
  const qt = d => { const q = d.quotas, bar = (pct, low) => `<div class="pk-bar${low ? ' low' : ''}"><i style="width:${Math.max(0, Math.min(100, pct)).toFixed(1)}%"></i></div>`;
    const ST = { ok: ['ok', '✓ ปกติ'], partial: ['warn', '! บางตัวล่ม'], some: ['warn', L4('! ตอบได้บางคำขอ', '! Some requests only')], down: ['bad', '✕ ล่ม'] };
    const p = q.plan, rest = x => Math.max(0, Math.round(100 - (+x || 0)));
    return `<div class="uz-q">
      ${p ? `<div class="uz-qc"><h4>แพลน ${esc(p.name)} ${(p.use4h && p.pct4h >= 100) || (p.use7d && p.pct7d >= 100) || p.pctMonth >= 100 ? '<span class="uz-pill bad">✕ เต็ม</span>' : (p.use4h && p.pct4h >= 80) || (p.use7d && p.pct7d >= 80) || p.pctMonth >= 80 ? '<span class="uz-pill warn">! ใกล้เต็ม</span>' : '<span class="uz-pill ok">✓ ปกติ</span>'}</h4>
        ${p.use4h ? `<div class="uz-qr"><span>รอบ 4 ชม.</span><b>เหลือ ${rest(p.pct4h)}%${left(p.reset4h)}</b></div>${bar(rest(p.pct4h), rest(p.pct4h) < 15)}` : ''}${p.use7d ? `<div class="uz-qr"><span>รอบสัปดาห์</span><b>เหลือ ${rest(p.pct7d)}%${left(p.reset7d)}</b></div>${bar(rest(p.pct7d), rest(p.pct7d) < 15)}` : ''}
        <div class="uz-qr"><span>เดือนนี้</span><b>เหลือ ${rest(p.pctMonth)}%${left(p.resetMonth)}</b></div>${bar(rest(p.pctMonth), rest(p.pctMonth) < 15)}</div>` : `<div class="uz-qc"><h4>แพลน</h4><p class="muted" style="margin:0;font-size:13px">ยังไม่มีแพลนที่เสียเงิน</p><a class="btn blue sm" href="/plans" style="margin-top:10px">ดูแพลน</a></div>`}
      <div class="uz-qc"><h4>เครดิต <b class="uz-num">฿${baht(q.wallet.balance)}</b></h4><div class="uz-qr"><span>ใช้ไป 7 วัน</span><b>฿${baht(q.wallet.spent7)}</b></div><div class="uz-qr"><span>ใช้ต่อเมื่อลิมิตแพลนเต็ม</span><b>${q.wallet.overflow ? 'เปิดอยู่' : 'ปิดอยู่'}</b></div><a class="btn out sm" href="/plans?topup=1" style="margin-top:10px">เติมเงิน</a></div>
      ${q.packs.map(c => `<div class="uz-qc wide">${packMeter(c)}</div>`).join('')}
      ${q.status.length ? `<div class="uz-qc wide"><h4>สถานะโมเดล <small class="muted">ตอนนี้</small></h4><div class="uz-st">${q.status.map(s => `<div><b>${esc(s.name)}</b><span class="uz-pill ${ST[s.state][0]}">${ST[s.state][1]}</span>${s.state === 'partial' ? `<small class="muted">${s.down}/${s.total} ตัว · ระบบสลับตัวสำรองให้</small>` : ''}</div>`).join('')}</div></div>` : ''}</div>`;
  };
  let d = null, err = '';
  const body = () => `<div class="uz">
    <div class="uz-top">${seg([['ov', 'ภาพรวม'], ['md', 'โมเดล'], ['qt', 'ลิมิต']], tab, 'tab')}${tab === 'qt' ? `<button type="button" class="btn out sm" data-refresh>รีเฟรช</button>` : seg([['all', 'ทั้งหมด'], ['30', '30 วัน'], ['7', '7 วัน']], range, 'range')}</div>
    ${err ? `<p class="err">${esc(err)}</p>` : !d ? '<div class="uz-load"><span class="dots"><i></i><i></i><i></i></span></div>' : tab === 'ov' ? ov(d) : tab === 'md' ? md(d) : qt(d)}
    <div class="uz-foot"><span>${d ? 'ข้อมูลถึง ' + new Date(d.at).toLocaleString(LOC, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span><a href="/account#sec-usage">ดูเพิ่มที่หน้าบัญชี ›</a></div></div>`;
  sheet('การใช้งาน', body(), dlg => {
    dlg.querySelector('.sheet')?.classList.add('uz-sheet');
    const box = dlg.querySelector('.sheet-b'), paint = () => { box.innerHTML = body(); };
    const fetchNow = async () => { err = ''; try { d = await load(range); } catch (x) { err = x.message; } paint(); };
    box.addEventListener('click', async e => {
      const tb = e.target.closest('[data-tab]'), rg = e.target.closest('[data-range]'), rf = e.target.closest('[data-refresh]'), br = e.target.closest('[data-tip]');
      if (tb) { tab = tb.dataset.tab; try { localStorage.setItem('uzTab', tab); } catch { /* ไม่มีที่เก็บ */ } paint(); }
      else if (rg) { range = rg.dataset.range; d = cache[range] || null; paint(); if (!d) await fetchNow(); }
      else if (rf) { delete cache[range]; d = null; paint(); await fetchNow(); }
      else if (br && d) { // แตะแท่ง: ยอดของวัน/สัปดาห์นั้นแยกตามโมเดล
        const b = d.models.buckets[+br.dataset.tip], tip = box.querySelector('.uz-tip'), tot = b.v.reduce((a, x) => a + x, 0);
        tip.innerHTML = `<b>${d.models.weekly ? 'สัปดาห์ ' : ''}${dshort(b.d)}</b> · ${nf(tot)} token${b.v.map((v, i) => v ? `<div><i style="background:${USAGE_COLORS[i]}"></i>${esc(d.models.series[i])} ${nf(v)}</div>` : '').join('')}`;
        tip.hidden = false; box.querySelectorAll('.uz-bar.on').forEach(x => x.classList.remove('on')); br.classList.add('on');
      }
    });
    fetchNow();
  });
}
const SLASH_BUILTIN = [{ name: 'usage', description: 'ดูการใช้งาน ลิมิต แพ็ก และสถานะโมเดล', run: () => { let t = 'ov'; try { t = localStorage.getItem('uzTab') || 'ov'; } catch { /* ไม่มีที่เก็บ */ } usageSheet(t); } }];
SLASH_BUILTIN.push({ name: 'autocompact', get description() { return me?.auto_compact === false ? L4('ปิดอยู่: ตั้งว่าแชตยาวแค่ไหนแล้วให้สรุปส่วนเก่า', 'Off: choose when long chats are summed up') : me?.compact_at ? L4(`ย่อแชตเมื่อ context ถึง ${acK(me.compact_at)} แตะเพื่อเปลี่ยน`, `Shortens at ${acK(me.compact_at)}. Tap to change`) : L4('ตั้งว่า context ถึงเท่าไรแล้วให้ย่อแชต แนะนำ 400k', 'Choose the context size at which chats shorten. 400k is suggested'); }, run: () => acOpen() });
function slashSkills(t, get, set) {
  const pop = document.createElement('div'); pop.className = 'slash'; pop.hidden = true; pop.setAttribute('role', 'listbox');
  (t.closest('.compose') || t.parentNode).append(pop);
  let items = [], idx = 0, seq = 0;
  const hide = () => { pop.hidden = true; items = []; };
  const pick = s => {
    if (s.run) { t.value = ''; t.oninput?.(); hide(); s.run(); return; } // คำสั่งในตัว เช่น /usage
    if (s.as_text) { t.value = s.content; hide(); t.oninput?.(); t.focus(); t.setSelectionRange(t.value.length, t.value.length); return; } // พรอมต์สำเร็จรูป: ใส่ข้อความลงช่องพิมพ์
    const cur = new Set(get().map(Number));
    if (cur.has(s.id)) cur.delete(s.id); else if (cur.size >= 3) return toast('เปิด Skill ได้สูงสุด 3 อัน', 'bad'); else cur.add(s.id);
    set([...cur]); t.value = ''; t.oninput?.(); hide(); t.focus();
  };
  const draw = () => {
    const on = new Set(get().map(Number));
    pop.innerHTML = items.length ? items.map((s, i) => `<button type="button" role="option" class="${i === idx ? 'on' : ''}" data-i="${i}"><b>/${esc(s.name)}</b>${s.run || s.cmd ? '<i>คำสั่ง</i>' : s.as_text ? '<i>พรอมต์</i>' : on.has(s.id) ? '<i>✓</i>' : ''}<small>${esc(s.description || (s.content || '').slice(0, 70))}</small></button>`).join('') : '<p class="muted">ไม่พบ Skill ที่ตรงกัน</p>';
    pop.hidden = false;
    pop.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  t.addEventListener('input', async () => {
    const m = /^\/([^\s/]*)$/.exec(t.value); if (!m) return hide();
    const my = ++seq, q = m[1].toLowerCase(), all = await loadSkills();
    if (my !== seq) return;
    items = [...SLASH_BUILTIN.filter(s => !q || s.name.startsWith(q)), ...all.filter(s => !q || s.name.toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q))].slice(0, 8); idx = 0; draw();
  });
  t.addEventListener('keydown', e => {
    if (pop.hidden) return;
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return hide(); }
    if (!items.length) return;
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); idx = (idx + (k === 'ArrowDown' ? 1 : items.length - 1)) % items.length; draw(); }
    else if ((k === 'Enter' && !e.shiftKey) || k === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); pick(items[idx]); }
  }, true);
  pop.addEventListener('mousedown', e => e.preventDefault()); // ไม่ให้ช่องข้อความเสียโฟกัส
  pop.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) pick(items[+b.dataset.i]); });
  t.addEventListener('blur', () => setTimeout(hide, 150));
}
async function skillsSheet(selectedIds, onChange) {
  const sel = new Set((selectedIds || []).map(Number));
  const draw = async (force) => {
    const list = (await loadSkills(force)).filter(x => !x.as_text); // พรอมต์สำเร็จรูปอยู่ในคลัง Prompt
    sheet('Skills (เลือกได้สูงสุด 3)', `<div class="sheet-form">
      <details class="ed" style="background:var(--obsidian);border:1px solid var(--hair);border-radius:16px"><summary style="padding:12px 14px"><b>+ New Skill</b></summary>
        <form id="skf" class="sheet-form" style="padding:0 14px 14px">
          <input name="name" placeholder="ชื่อ Skill (เช่น nextjs-expert)" maxlength="60" required>
          <input name="description" placeholder="คำอธิบายสั้นๆ" maxlength="200">
          <textarea name="content" rows="4" maxlength="6000" placeholder="คำสั่งหรือกติกาให้ AI ทำตามเมื่อเปิด Skill นี้..." required></textarea>
          <select name="model_id" aria-label="โมเดลประจำ"><option value="">โมเดลประจำ: ใช้ตัวที่เลือกอยู่</option>${(me?.models || []).filter(m => !['image', 'embedding'].includes(m.provider)).map(m => `<option value="${m.id}">โมเดลประจำ: ${esc(m.name)}</option>`).join('')}</select>
          <button class="btn blue sm">Save Skill</button>
        </form>
      </details>
      ${list.map(s => `<div class="opt ${sel.has(s.id) ? 'on' : ''}" data-sk="${s.id}" style="cursor:pointer">
        <span class="opt-t">${ic('sparkles', 'sm')} ${esc(s.name)} ${s.user_id === 0 ? '<small class="pill" style="margin-left:6px">ระบบ</small>' : `<button type="button" class="linkb" data-shsk="${s.id}" style="margin-left:8px;font-size:12px">Share</button><button type="button" class="linkb" data-delsk="${s.id}" style="margin-left:8px;color:var(--red);font-size:12px">Delete</button>`}</span>
        <span class="opt-d">${esc(s.description || s.content.slice(0, 80))}</span>
        <i>${sel.has(s.id) ? ic('check') : ''}</i>
      </div>`).join('') || '<p class="muted">ยังไม่มี Skill</p>'}
    </div>`, (d) => {
      d.querySelector('#skf').onsubmit = async e => {
        e.preventDefault();
        try {
          const created = await api('/skills', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
          if (sel.size < 3) sel.add(created.id);
          onChange([...sel]); toast('สร้าง Skill แล้ว', 'ok'); draw(true);
        } catch (x) { toast(x.message, 'bad'); }
      };
      d.querySelectorAll('[data-shsk]').forEach(b => b.onclick = async e => { // ลิงก์แชร์ Skill: คนเปิดลิงก์จะได้ Skill นี้ไปใช้ในบัญชีตัวเอง
        e.stopPropagation();
        try { const r = await api(`/skills/${b.dataset.shsk}/share`, { method: 'POST' }); await copy(`${location.origin}/chat?skill=${r.token}`, b); toast('คัดลอกลิงก์แชร์ Skill แล้ว', 'ok'); } catch (x) { toast(x.message, 'bad'); }
      });
      d.querySelectorAll('[data-delsk]').forEach(b => b.onclick = async e => {
        e.stopPropagation();
        await api('/skills/' + b.dataset.delsk, { method: 'DELETE' });
        sel.delete(+b.dataset.delsk); onChange([...sel]); toast('ลบ Skill แล้ว'); draw(true);
      });
      d.querySelectorAll('[data-sk]').forEach(el => el.onclick = () => {
        const id = +el.dataset.sk;
        if (sel.has(id)) sel.delete(id);
        else if (sel.size >= 3) return toast('เปิดพร้อมกันได้สูงสุด 3 Skills');
        else { sel.add(id); skillModel(list.find(x => x.id === id)); }
        onChange([...sel]); draw(false);
      });
    });
  };
  draw(true);
}


// Skill ที่ผูกโมเดลประจำ: เปิดแล้วสลับไปโมเดลนั้นให้ (ถ้าแพลนหรือเครดิตใช้ได้)
function skillModel(s) {
  const el = document.querySelector('#model') || document.querySelector('#cmodel'); if (!s?.model_id || !el || +el.value === s.model_id) return;
  if (![...el.options].some(o => +o.value === s.model_id)) return toast('โมเดลประจำของ Skill นี้ไม่อยู่ในแพลนของคุณ ใช้โมเดลที่เลือกอยู่แทน');
  el.value = String(s.model_id); el.dispatchEvent(new Event('change')); toast(`สลับเป็น ${me.models.find(m => m.id === s.model_id)?.name || 'โมเดลประจำ'} ตาม Skill`, 'ok');
}
let _mcpCache = null;
async function loadMcps(force) {
  if (!_mcpCache || force) _mcpCache = await api('/mcp').catch(() => []);
  return _mcpCache;
}
async function mcpSheet(selectedIds, onChange) {
  const sel = new Set((selectedIds || []).map(Number));
  const draw = async (force) => {
    const list = await loadMcps(force);
    const gs = await api('/google').catch(() => ({}));
    sheet('Remote MCP (เลือกได้สูงสุด 3)', `<div class="sheet-form">
      ${gs.enabled ? `<div class="opt" style="cursor:default"><span class="opt-t">${ic('globe', 'sm')} Google: Gmail · Drive · Sheets · ปฏิทิน</span><span class="opt-d">${gs.connected ? `เชื่อมแล้ว ${esc(gs.email || '')} · แตะรายการ Google ด้านล่างเพื่อเปิดใช้ในแชต` : 'กดเชื่อมครั้งเดียว ให้ AI อ่าน/ส่งอีเมล ค้นไฟล์ แก้ตาราง ลงนัด แทนคุณ'}</span>
        <span class="row" style="margin-top:6px">${gs.connected ? '<button type="button" class="btn out sm" id="gdis">ยกเลิกการเชื่อม</button>' : '<a class="btn blue sm" href="/api/google/connect">เชื่อม Google</a>'}</span></div>` : ''}
      <details class="ed" style="background:var(--obsidian);border:1px solid var(--hair);border-radius:16px"><summary style="padding:12px 14px"><b>+ เชื่อมต่อ Remote MCP</b></summary>
        <form id="mcf" class="sheet-form" style="padding:0 14px 14px">
          <input name="name" placeholder="ชื่อ (เช่น GitHub, Notion)" maxlength="60" required>
          <input name="url" type="url" placeholder="https://api.githubcopilot.com/mcp/" required>
          <input name="token" type="password" placeholder="Bearer Token / PAT (ถ้ามี)" autocomplete="off">
          <button class="btn blue sm" id="mcb">Connect &amp; fetch tools</button>
        </form>
      </details>
      ${list.map(s => `<div class="opt ${sel.has(s.id) ? 'on' : ''}" data-mc="${s.id}" style="cursor:pointer">
        <span class="opt-t">${ic('server', 'sm')} ${esc(s.name)} <small class="pill" style="margin-left:6px">${s.tools.length} tools</small>${s.user_id === 0 ? '<small class="pill" style="margin-left:4px">ระบบ</small>' : `<button type="button" class="linkb" data-syncmc="${s.id}" style="margin-left:8px;font-size:12px">Sync</button><button type="button" class="linkb" data-delmc="${s.id}" style="margin-left:8px;color:var(--red);font-size:12px">Delete</button>`}</span>
        <span class="opt-d">${esc(s.url)}${s.tools.length ? ' · ' + esc(s.tools.slice(0, 4).join(', ')) + (s.tools.length > 4 ? '…' : '') : ''}</span>
        <i>${sel.has(s.id) ? ic('check') : ''}</i>
      </div>`).join('') || '<p class="muted">ยังไม่ได้เชื่อมต่อ MCP Server</p>'}
    </div>`, d => {
      d.querySelector('#gdis')?.addEventListener('click', async () => { if (!await confirmSheet('ยกเลิกการเชื่อม Google? AI จะเข้า Gmail/Drive/ปฏิทินไม่ได้อีก', { title: 'Google', ok: 'ยกเลิกการเชื่อม' })) return; await api('/google', { method: 'DELETE' }).catch(() => {}); toast('ยกเลิกการเชื่อม Google แล้ว'); draw(true); });
      d.querySelector('#mcf').onsubmit = async e => {
        e.preventDefault(); const btn = d.querySelector('#mcb'); btn.disabled = true; btn.textContent = 'กำลังเชื่อมต่อ...';
        try {
          const created = await api('/mcp', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
          if (sel.size < 3) sel.add(created.id);
          onChange([...sel]); toast(`เชื่อมต่อแล้ว (${created.tools.length} tools)`, 'ok'); draw(true);
        } catch (x) { toast(x.message, 'bad'); btn.disabled = false; btn.textContent = 'Connect & fetch tools'; }
      };
      d.querySelectorAll('[data-syncmc]').forEach(b => b.onclick = async e => {
        e.stopPropagation(); b.textContent = '...';
        try { const r = await api(`/mcp/${b.dataset.syncmc}/sync`, { method: 'POST' }); toast(`อัปเดตแล้ว (${r.tools.length} tools)`, 'ok'); draw(true); }
        catch (x) { toast(x.message, 'bad'); b.textContent = 'Sync'; }
      });
      d.querySelectorAll('[data-delmc]').forEach(b => b.onclick = async e => {
        e.stopPropagation();
        await api('/mcp/' + b.dataset.delmc, { method: 'DELETE' });
        sel.delete(+b.dataset.delmc); onChange([...sel]); toast('ลบ MCP แล้ว'); draw(true);
      });
      d.querySelectorAll('[data-mc]').forEach(el => el.onclick = () => {
        const id = +el.dataset.mc;
        if (sel.has(id)) sel.delete(id);
        else if (sel.size >= 3) return toast('เปิดพร้อมกันได้สูงสุด 3 MCP');
        else sel.add(id);
        onChange([...sel]); draw(false);
      });
    });
  };
  draw(true);
}

function limitSheet() {
  const u = me.usage, list = me.reset_list || [];
  const reset = list.length ? `<div class="rst"><div class="rst-h"><b>ปุ่มรีเซ็ตลิมิต</b></div>
    <p class="muted" style="font-size:13px;margin:6px 0 10px">แอดมินแจกสิทธิ์รีเซ็ตให้ กดปุ่มด้านล่างเพื่อใช้ (1 สิทธิ์ต่อครั้ง)</p>
    ${list.map(x => `<button class="btn blue rst-b" data-k="${esc(x.k)}"><span>รีเซ็ต: ${esc(x.label)}${x.exp ? `<small class="rst-e">หมดอายุ ${when(x.exp)}</small>` : ''}</span><span class="pill">เหลือ ${x.n}</span></button>`).join('')}<div class="err" id="rse"></div></div>` : '';
  // การ์ดต่อรอบ: % ตัวใหญ่ + แถบสีตามระดับ (ปกติ / ใกล้เต็ม / เต็ม) + เวลาที่เหลือก่อนรีเซ็ต
  const left = t => { if (!t) return 'เริ่มนับเมื่อส่งข้อความแรก'; const ms = t - Date.now(); if (ms <= 0) return 'รีเซ็ตแล้ว'; const h = ms / 3600e3; return `รีเซ็ตใน ${h < 1 ? Math.max(1, Math.round(ms / 60e3)) + ' นาที' : h < 48 ? Math.round(h) + ' ชม.' : Math.round(h / 24) + ' วัน'} · ${when(t)}`; };
  const card = (label, p, t, n) => { const v = Math.min(100, Math.max(0, +p || 0)), lv = v >= 100 ? 'full' : v >= 80 ? 'hi' : '', rest = Math.max(0, 100 - (v >= 10 ? Math.round(v) : v)), f = x => x < 10 && x > 0 ? x.toFixed(1) : Math.round(x);
    return `<div class="ls-card lq ${lv}"><div class="lq-top"><span class="lq-l">${label}</span><span class="lq-r">${lv === 'full' ? 'เต็มแล้ว' : n != null ? `เหลือ <b>${num(n)}</b> request` : `เหลือ <b>${f(rest)}%</b>`}</span></div><div class="lq-num"><b>${f(v)}</b><span>% ใช้ไปแล้ว</span></div><div class="ls-bar lq-bar" role="progressbar" aria-label="${label}" aria-valuenow="${Math.round(v)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${v}%"></i></div><div class="lq-t">${ic('clock', 'sm')}<span>${left(t)}</span></div></div>`; };
  const multi = me.subs?.length > 1, sel = subSel(), cs = curSub();
  const subCard = x => `<div class="ls-sub${x.id === cs?.id ? ' on' : ''}"><div class="ls-head"><span class="ls-plan">${esc(x.name)}${x.primary ? ' <span class="pill">ใบหลัก</span>' : ''}</span><span class="muted">หมดอายุ ${when(x.expires)}</span></div>
    ${limRounds(x).map(r => card(limName(r.k), r.pct, r.reset, r.left)).join('')}
    <div class="ls-sub-acts"><button type="button" class="btn sm ${sel === x.id ? 'blue' : 'out'}" data-subuse="${x.id}">${sel === x.id ? ic('check', 'sm') + ' ใช้ใบนี้อยู่' : 'ใช้ใบนี้'}</button>${x.primary ? '' : `<button type="button" class="btn out sm" data-subprim="${x.id}">ตั้งเป็นใบหลัก</button>`}</div></div>`;
  sheet('ลิมิตการใช้งาน', `<div class="ls">
    ${(me.model_credits || []).filter(c => c.pack).map(c => `<a class="ls-card ls-pack ls-pack-top" href="/plans?packs=1">${packMeter(c)}</a>`).join('')}
    ${multi ? `<div class="ls-head"><span class="ls-plan">แพลนของคุณ ${me.subs.length} ใบ</span><span class="muted">เครดิต ฿${baht(me.balance)}${me.wallet_overflow ? ' · ใช้ต่อเมื่อลิมิตเต็ม' : ''}</span></div>
    <button type="button" class="btn sm ${sel ? 'out' : 'blue'} ls-auto" data-subuse="0">${sel ? '' : ic('check', 'sm') + ' '}อัตโนมัติ: ใบหลักก่อน เต็มแล้วสลับใบถัดไป</button>
    ${me.subs.map(subCard).join('')}` : `<div class="ls-head"><span class="ls-plan">${esc(me.plan.name)}</span><span class="muted">เครดิต ฿${baht(me.balance)}${me.wallet_overflow ? ' · ใช้ต่อเมื่อลิมิตเต็ม' : ''}</span></div>
    ${limRounds(u).map(r => card(limName(r.k), r.pct, r.reset, r.left)).join('')}`}
    <p class="muted ls-note">${(cs || u).req ? 'แพลนนี้นับเป็นจำนวน request: ส่ง 1 ครั้ง = 1 request ทุกโมเดล AI เรียกเครื่องมือกี่รอบนับเท่านั้น' : 'ลิมิตคิดตามต้นทุนจริงของแต่ละข้อความ โมเดลที่เก่งกว่าใช้ลิมิตเร็วกว่า'}${limRounds(u).length > 1 && me.plan?.caps ? L4(` · รอบ 4 ชม. และรอบสัปดาห์แบ่งมาจากลิมิตเดือนก้อนเดียวกัน (${capsLine(me.plan.caps)})`, ` · The shorter windows share the same monthly limit (${capsLine(me.plan.caps)})`) : capsNote(u)}</p>${reset}
    ${me.plan?.team?.shared_pool ? `<p class="muted ls-note">${me.plan.team.role === 'owner' ? L4('ลิมิตนี้ทุกคนในทีมใช้ร่วมกัน ซื้อเพิ่มแล้วทุกคนใช้ต่อได้ทันที', 'Everyone in the team shares this limit. Buy more and the whole team can go on at once.') : L4('ลิมิตนี้ทุกคนในทีมใช้ร่วมกัน เต็มแล้วให้หัวหน้าทีมซื้อเพิ่มได้', 'Everyone in the team shares this limit. When it is full, the team owner can buy more.')}</p>` : ''}${me.plan?.reset_buy ? '<div class="rst" id="rbuy"><div class="rst-h"><b>ซื้อรีเซ็ตลิมิต</b></div><p class="muted" style="font-size:13px;margin:6px 0 10px">คืนลิมิตรอบนี้ทันที จ่ายจากเครดิต · คิดเงินเฉพาะส่วนที่ใช้ไปแล้วจริง</p><div class="rbuy-o muted" style="font-size:13px">กำลังคำนวณราคา…</div><div class="err" id="rbe"></div></div>' : ''}
    <div id="rsh"></div>
    <div class="ls-acts"><a class="btn out" href="/plans?topup=1">${ic('wallet', 'sm')} เติมเงิน</a><a class="btn ${list.length ? 'out' : 'blue'}" href="/plans">${ic('layers', 'sm')} อัปเกรดแพลน</a></div></div>`, (d, close) => {
      api('/limits/history').then(h => { if (h.length) d.querySelector('#rsh').innerHTML = `<details class="rst-h2"><summary>ประวัติรีเซ็ตลิมิต</summary>${h.map(r => `<div class="rst-row"><span>${r.kind === 'grant' ? 'ได้รับสิทธิ์ ' + esc(r.scope || '') + ' ×' + (r.n || 1) : r.kind === 'use' ? 'ใช้สิทธิ์ ' + esc(r.scope || '') : r.kind === 'buy' ? 'ซื้อรีเซ็ต ' + esc(r.scope || '') : 'แอดมินรีเซ็ตให้' + (/4 ชม/.test(r.scope) ? ' ' + esc(r.scope) : '')}</span><small>${when(r.created_at)}</small></div>`).join('')}</details>`; }).catch(() => {});
      d.querySelectorAll('[data-subuse]').forEach(b => b.onclick = () => { try { localStorage.setItem('subSel', b.dataset.subuse); } catch { /* ไม่มีที่เก็บ */ } const lim = $('#lim') || $('#clim'); if (lim) lim.innerHTML = limHTML(me.usage); close(); limitSheet(); });
      d.querySelectorAll('[data-subprim]').forEach(b => b.onclick = async () => { try { await api(`/subs/${b.dataset.subprim}/primary`, { method: 'POST' }); await loadMe(); toast('ตั้งเป็นใบหลักแล้ว', 'ok'); close(); limitSheet(); } catch (e) { toast(e.message, 'bad'); } });
      const rb = d.querySelector('#rbuy'); if (rb) api('/limits/buy').then(q => {
        const o = rb.querySelector('.rbuy-o'), opts = q.options.filter(x => x.units > 0);
        if (!opts.length) { o.textContent = 'ยังไม่ได้ใช้ลิมิตรอบนี้ ยังไม่ต้องรีเซ็ต'; return; }
        const seen = new Set(); o.className = 'rbuy-o'; o.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px';
        o.innerHTML = opts.filter(x => !seen.has(x.units) && seen.add(x.units)).map(x => `<button type="button" class="btn out" data-rbuy="${x.pct}" data-price="${x.price}" style="flex-direction:column;align-items:flex-start;height:auto;padding:10px 12px"><b>คืน ${x.restore_pct < x.pct ? x.restore_pct : x.pct}%</b><span class="muted" style="font-size:12.5px">฿${baht(x.price)}</span></button>`).join('');
        o.querySelectorAll('[data-rbuy]').forEach(btn => btn.onclick = async () => {
          const pct = +btn.dataset.rbuy, price = +btn.dataset.price;
          if (q.balance < price) { d.querySelector('#rbe').innerHTML = `เครดิตไม่พอ (มี ฿${baht(q.balance)} ต้องใช้ ฿${baht(price)}) · <a href="/plans?topup=1">เติมเงิน</a>`; return; }
          if (!await confirmSheet(`ซื้อรีเซ็ตลิมิต ${pct}% ราคา ฿${baht(price)}? หักจากเครดิตทันที`, { title: 'ซื้อรีเซ็ตลิมิต', ok: 'ซื้อ' })) return limitSheet(); // confirmSheet ปิดแผ่นนี้ไปแล้ว: เปิดกลับ
          try { const r = await api('/limits/buy', { method: 'POST', body: { pct, price } }); me.usage = r.usage; me.balance = r.balance; if (me.subs?.length > 1) await refreshUsage(); const lim = $('#lim') || $('#clim'); if (lim) lim.innerHTML = limHTML(me.usage); toast(`คืนลิมิต ${r.restore_pct}% แล้ว`, 'ok'); }
          catch (e) { toast(e.message, 'bad'); }
          limitSheet();
        });
      }).catch(() => rb.remove());
      d.querySelectorAll('.rst-b').forEach(btn => btn.onclick = async () => {
        const x = list.find(y => y.k === btn.dataset.k);
        if (!await confirmSheet(`รีเซ็ตลิมิต: ${x.label}? จะใช้ 1 สิทธิ์`, { title: 'รีเซ็ตลิมิต', ok: 'Reset' })) return limitSheet(); // confirmSheet ปิดแผ่นนี้ไปแล้ว: เปิดกลับ
        try {
          const r = await api('/limits/reset', { method: 'POST', body: { k: x.k } });
          me.reset_list = r.credits; me.reset_credits = r.left; me.usage = r.usage; if (me.subs?.length > 1) await refreshUsage(); const lim = $('#lim') || $('#clim'); if (lim) lim.innerHTML = limHTML(me.usage);
          toast('รีเซ็ตลิมิตแล้ว: ' + x.label);
        } catch (e) { toast(e.message, 'bad'); }
        limitSheet();
      });
    });
}

// ---------- หลายหน้า: แต่ละไฟล์ .html บอกชื่อหน้าใน <body data-page> ----------
// เดโม (ไฟล์เดียว) จำลอง URL ไว้ใน window.DEMO_URL แทนการเปลี่ยนหน้าจริง
const curl = () => window.DEMO ? (window.DEMO_URL ||= new URL('/', location.origin === 'null' ? 'http://demo' : location.origin)) : location;
const qs = () => new URLSearchParams(curl().search);
const here = () => curl().pathname + curl().search;
const pageName = () => window.DEMO ? (curl().pathname.replace(/^\/|\.html$/g, '').split('/')[0] || 'home') : document.body.dataset.page || 'home';
function setUrl(p, replace) {
  if (window.DEMO) window.DEMO_URL = new URL(p, curl().href);
  else history[replace ? 'replaceState' : 'pushState'](null, '', p);
}
// แถบคำสั่ง Ctrl+K / Cmd+K ทุกหน้า (มือถือ: ปัดลงจากแถบบนสุด) · โค้ดอยู่ใน cmdk.js โหลดเมื่อเรียกครั้งแรก
let cmdkJs = null;
const openCmdk = q => { if (!me || window.DEMO) return; (cmdkJs ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/cmdk.js'; s.onload = ok; s.onerror = () => { cmdkJs = null; no(new Error('load')); }; document.head.append(s); })).then(() => cmdkOpen(q)).catch(() => toast('โหลดไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่', 'bad')); };
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k' && me) { e.preventDefault(); openCmdk(); } });
{ let y0 = null, x0 = 0; // ปัดลงจากแถบหัวหน้าจอ (ไม่ชนการเลื่อนเนื้อหา: แถบหัวไม่เลื่อน)
  document.addEventListener('touchstart', e => { const t = e.touches[0]; y0 = e.touches.length === 1 && t.clientY < 64 && !e.target.closest('input,textarea,select,.sheet-bg,#cmdk') ? t.clientY : null; x0 = t.clientX; }, { passive: true });
  document.addEventListener('touchend', e => { if (y0 == null) return; const t = e.changedTouches[0]; if (t.clientY - y0 > 70 && Math.abs(t.clientX - x0) < 50) openCmdk(); y0 = null; }, { passive: true }); }
function go(p) { if (window.DEMO) { setUrl(p); boot(); } else location.href = p; }
const PAGES = {
  notfound: async () => { await Promise.all([k4Need(), UI1 && v1Need()]);
    if (UI1 && window.V1P) { pubPage('', `<div class="wrap k4-pg v-nfp"><canvas id="nfc" aria-hidden="true"></canvas><h1>${L4('ไม่พบหน้านี้', 'This page is not here')}</h1><p>${L4('ลิงก์อาจพิมพ์ผิด หรือหน้านี้ถูกย้ายไปแล้ว', 'The link may be mistyped, or the page has moved')}</p><div><a class="v-btn ink" href="/">${L4('ไปหน้าแรก', 'Go to the home page')}</a><a class="v-btn" href="/chat">${L4('เปิดแชต', 'Open Chat')}</a></div></div>`); return V1P.lost(); }
    pubPage('', `<div class="wrap k4-pg k4m k4m-nf"><section class="k4 k4m-art">${k4Art('horizon')}<div class="k4m-nf-n" aria-hidden="true">404</div>${window.DOTS?.petHTML('nf-pet', 'fail') || ''}</section><h1>ไม่พบหน้านี้</h1><p>ลิงก์อาจพิมพ์ผิด หรือหน้านี้ถูกย้ายไปแล้ว</p><div class="k4m-nf-a"><a class="btn blue k4-pri" href="/">Home</a><a class="btn out" href="/chat">Open Chat</a></div>${pubFoot()}</div>`); window.DOTS?.mount($('#app')); },
  home: () => landing(),
  login: () => curl().pathname === '/app/return' ? k4Need().then(appReturn) : curl().pathname === '/app/auth' ? k4Need().then(appAuth) : me ? go(safeNext(qs().get('next'))) : k4Need().then(() => auth()), // /app/auth และ /app/return ใช้หน้าตาเดียวกับ /login (data-page เดียวกัน)
  terms, // plans / pricing ลงทะเบียนใน shop.js
  share: async () => {
    const tok = qs().get('t'), tc = +qs().get('team'); // ?team=<id> = แชตที่เพื่อนร่วมทีมเปิดให้อ่าน (ต้องล็อกอินและอยู่ทีมเดียวกัน)
    if (!tok && !tc) return go('/');
    if (tc && !me) return go('/login?next=' + encodeURIComponent('/share?team=' + tc));
    const d = await api(tc ? '/team-chats/' + tc : '/share/' + encodeURIComponent(tok));
    document.title = d.title + ' · Kyber';
    if (!me) await k4Need();
    pubPage('', `<div class="wrap k4-share k4m k4m-share">
      <header class="k4-sh-head"><h1 class="k4-h2">${esc(d.title)}</h1><p>${when(d.created_at)} · ${tc ? esc(d.owner.split('@')[0]) + ' · ' + esc(d.workspace) + ' · ' + L4('แชตของทีม อ่านได้อย่างเดียว', 'Team chat, read only') : 'แชตที่แชร์'}</p></header>
      <div class="msgs" style="padding:0">${d.messages.map(m => m.role === 'user' && m.content.startsWith(BG_RES) ? bgReport(m.content, '', true) : m.role === 'user'
        ? `<div class="msg user"><div class="b">${esc(m.content.replace(KD_RE, '').replace(ATT_IMG_RE, '\n[รูปที่แนบ]').replace(FILE_RE, (_, n) => `[ไฟล์: ${n}]`).trim())}</div></div>`
        : `<div class="msg ai"><div class="b">${md(hideMarks(m.content))}</div>${m.model ? `<div class="acts"><span class="muted">${esc(m.model)}</span></div>` : ''}</div>`).join('')}</div>
      <div class="k4-sh-end"><h2>Kyber <span>AI ทุกตัวในมือถือเครื่องเดียว</span></h2><a class="btn blue k4-pri" href="${me ? '/chat' : '/login'}">${me ? L4('เปิด Kyber Chat', 'Open Kyber Chat') : L4('ลองใช้ Kyber', 'Try Kyber')}</a></div>
      ${pubFoot()}</div>`);
    app.querySelectorAll('.cp-code').forEach(b => b.onclick = () => copy(b.closest('.code').querySelector('code').textContent, b)); renderRich();
  },
};
const OPEN_IN_MAINTENANCE = ['home', 'login', 'terms', 'status', 'blog', 'pricing'];
const promoOn = () => site.promo?.until > Date.now();
const promoEnd = () => new Date(site.promo.until).toLocaleString(LOC, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
// แถบประกาศหลายอัน (โปรลิมิต · โปรเติมเงิน · ทดลองใกล้หมด) เรียงในกล่องเดียว ไม่ทับกัน
function annAdd(b) { let d = app.querySelector(':scope > .ann-dock'); if (!d) { d = document.createElement('div'); d.className = 'ann-dock'; app.prepend(d); } d.append(b); }
function offerStrip() { // โปรของโมเดล (เช่น ใช้ลิมิตน้อยลง 50%): บอกในหน้าแชตครั้งเดียวต่อโปร · มีแถบอื่นอยู่แล้ว = ไม่ซ้อน ในหน้าเลือกโมเดลยังมีป้าย
  if (!me || !['chat', 'cowork', 'account'].includes(pageName()) || app.querySelector(':scope > .ann-dock .ann')) return; const l = me.models.filter(m => !m.wallet && !m.locked && offerNow(m)); if (!l.length) return;
  const top = Math.max(...l.map(m => m.offer.less)), same = l.filter(m => m.offer.less === top && m.offer.until === l.find(x => x.offer.less === top).offer.until), key = `${same.map(m => m.id)}:${top}:${same[0].offer.until}`; try { if (localStorage.getItem('offerX') === key) return; } catch { /* ไม่มีที่เก็บ = โชว์ */ }
  const names = same.slice(0, 3).map(m => m.name.replace(/^Claude /, '')), b = document.createElement('div'), done = () => { try { localStorage.setItem('offerX', key); } catch { /* ไม่มีที่เก็บ */ } b.remove(); }; b.className = 'ann promo offer';
  b.innerHTML = `<span>${ic('sparkles', 'sm')} <b>${esc(names.length > 1 ? names.slice(0, -1).join(', ') + L4(' และ ', ' and ') + names.at(-1) : names[0])}</b> ${offerLine(same[0]).replace(/^Uses /, names.length > 1 ? 'use ' : 'uses ').replace('ลิมิต', 'ลิ\u2060มิต')}</span><button type="button" class="ann-go">${L4('ลองใช้', 'Try it')}</button><button type="button" aria-label="${L4('ปิด', 'Close')}">${ic('x')}</button>`;
  const [go1, x] = b.querySelectorAll('button'); x.onclick = done; go1.onclick = () => { done(); const s = $('#model'); if (s && [...s.options].some(o => +o.value === same[0].id)) { s.value = same[0].id; s.dispatchEvent(new Event('change')); modelSheet('#model'); } else { try { localStorage.setItem('model', same[0].id); } catch { /* ไม่มีที่เก็บ */ } go('/chat'); } };
  annAdd(b);
}
function trialStrip() { // คนทดลองใกล้หมด/หมดแล้ว: โค้ดอัปเกรด (จาก /api/me)
  const o = me?.trial_offer, today = new Date().toDateString(); if (!o || pageName() === 'plans') return;
  try { if (localStorage.getItem('trialX') === today) return; } catch { /* ไม่มีที่เก็บ = โชว์ */ }
  const left = Math.ceil((o.trial_end - Date.now()) / 864e5), b = document.createElement('div'); b.className = 'ann promo';
  b.innerHTML = `<span>${ic('sparkles', 'sm')} ${left > 0 ? L4(`แพลนทดลองเหลือ ${left} วัน`, `Your trial ends in ${left} day${left > 1 ? 's' : ''}`) : L4('แพลนทดลองหมดแล้ว', 'Your trial has ended')} · ${L4('อัปเกรดลด', 'upgrade and save')} ${o.pct}%${o.pct_high ? ` (${L4(`Pro ขึ้นไปลด ${o.pct_high}%`, `${o.pct_high}% from Pro up`)})` : ''} ${L4('ด้วยโค้ด', 'with code')} <b>${esc(o.code)}</b></span><a class="ann-go" href="/plans?coupon=${encodeURIComponent(o.code)}">${L4('เลือกแพลน', 'Choose a plan')}</a><button type="button" aria-label="Close">${ic('x')}</button>`;
  b.querySelector('button').onclick = () => { try { localStorage.setItem('trialX', today); } catch { /* ไม่มีที่เก็บ */ } b.remove(); }; // ปิดแล้วพักไว้หนึ่งวัน
  annAdd(b);
}
const FIRST_AT = ['chat', 'account', 'dex'];
function firstStrip() { // สัปดาห์แรกหลังจ่ายเงิน (จาก /api/me → first, src/firstweek.js): ยังไม่ได้เริ่ม · งานแรกค้างอยู่ · ถึงเวลาดูสรุป
  const o = me?.first; if (!o || o.why || !UI1 || !FIRST_AT.includes(pageName())) return false;
  const [t, go1, off] = o.sum ? [L4('ครบสัปดาห์แรกแล้ว ดูว่าใช้ไปเท่าไรและแพลนไหนพอดี', 'Your first week is up. See what you used and which plan fits'), L4('ดูสรุป', 'See it'), 'sum'] : o.ask ? [L4('จ่ายเงินเรียบร้อย ให้เราพาทำงานแรกจนเสร็จ', 'You are all set. Let us walk you through your first job'), L4('เริ่มเลย', 'Start'), 'ask'] : [o.goal === 'tool' ? L4('ยังต่อโปรแกรมเขียนโค้ดไม่เสร็จ', 'Your coding tool is not connected yet') : L4('งานแรกของคุณยังไม่เสร็จ', 'Your first job is not finished yet'), L4('ทำต่อ', 'Continue'), 'ask'];
  const b = document.createElement('div'); b.className = 'ann promo'; b.innerHTML = `<span>${ic('sparkles', 'sm')} ${t}</span><a class="ann-go" href="/start${o.sum ? '?sum=1' : ''}">${go1}</a><button type="button" aria-label="${L4('ปิด', 'Close')}">${ic('x')}</button>`;
  b.querySelector('button').onclick = () => { b.remove(); api('/first-week', { method: 'PUT', body: { off } }).catch(() => {}); }; annAdd(b); return true;
}
// แพลนหมดแล้วไม่ต่อ: ถามเหตุผลหนึ่งข้อ ครั้งเดียวต่อรอบแพลน (จำที่เซิร์ฟเวอร์ ปิดแล้วไม่ถามซ้ำแม้เปลี่ยนเครื่อง) · ตอบแล้วบอกทางไปต่อที่ตรงกับเหตุผล
function whySheet() {
  if (!me?.first?.why || !UI1 || !FIRST_AT.includes(pageName())) return; const W = [['price', L4('ราคาสูงไปสำหรับที่ใช้', 'It costs too much for what I use')], ['limit', L4('ลิ\u2060มิตหมดเร็ว', 'The limit ran out too fast')], ['unused', L4('แทบไม่ได้ใช้', 'I hardly used it')], ['setup', L4('ต่อโปรแกรมไม่ได้หรือใช้ยาก', 'I could not connect it, or it was hard to use')], ['quality', L4('คำตอบไม่ตรงกับที่ต้องการ', 'The answers were not what I needed')], ['once', L4('มีงานให้ทำแค่ช่วงนั้น', 'I only needed it for a while')], ['other', L4('เรื่องอื่น', 'Something else')]];
  setTimeout(() => { if (!FIRST_AT.includes(pageName()) || document.querySelector('.sheet-bg, .v-open, dialog[open]') || document.querySelector('#t')?.value) return; let sent = false; const send = (why, text) => { sent = true; me.first = null; return api('/first-week', { method: 'PUT', body: { why, text } }); };
    sheet(L4('แพลนหมดแล้ว ยังไม่ต่อเพราะอะไร', 'Your plan has ended. What kept you from renewing?'), `<p class="v-whyn">${L4('ตอบข้อเดียว เราใช้แก้ระบบให้ตรงจุด แชตและไฟล์ของคุณยังอยู่ครบ', 'One answer is enough. It tells us what to fix. Your chats and files are all still here.')}</p><div class="v-why">${W.map(([k, t]) => `<button type="button" class="v-btn" data-w="${k}">${t}</button>`).join('')}</div>`, (d, close) => {
      const mo = new MutationObserver(() => { if (!d.isConnected) { mo.disconnect(); if (!sent) send('skip').catch(() => {}); } }); mo.observe(document.body, { childList: true });
      const next = { price: ['/plans?topup=1', L4('เติมเครดิต จ่ายเท่าที่ใช้', 'Top up and pay for what you use')], limit: ['/start?sum=1', L4('ดูแพลนที่พอดีกับที่ใช้จริง', 'See the plan that fits your use')], unused: ['/start', L4('ดูงานที่ลองทำได้เลย', 'See jobs to try')], setup: ['/coding#steps', L4('ให้หน้าเว็บช่วยดูว่าติดตรงไหน', 'Let the page find where it stops')], quality: ['/support', L4('ส่งตัวอย่างให้ทีมงานดู', 'Send us an example')] };
      d.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const k = b.dataset.w, box = d.querySelector('.sheet-b'), n = next[k]; send(k).catch(() => {});
        box.innerHTML = `<form><label for="whyT">${L4('อยากบอกเพิ่มไหม (ไม่บังคับ)', 'Anything to add? (optional)')}</label><textarea id="whyT" name="t" maxlength="300" rows="3"></textarea><div class="v-why row2"><button class="v-btn ink">${L4('ส่ง', 'Send')}</button>${n ? `<a class="v-btn" href="${n[0]}">${n[1]}</a>` : ''}</div></form>`;
        box.querySelector('form').onsubmit = async e => { e.preventDefault(); const t = e.target.t.value.trim(); try { if (t) await send(k, t); toast(L4('ขอบคุณครับ ทีมงานได้รับแล้ว', 'Thank you. We have it'), 'ok'); close(); } catch (x) { toast(x.message, 'bad'); } }; });
    }); }, 1500);
}
function renewStrip() { // แพลนรายเดือนใกล้หมด (3 วัน) หรือหมดแล้วไม่เกิน 14 วัน: ปุ่มไปหน้าจ่ายเงินของแพลนเดิม ใส่โค้ดให้ถ้ามี (จาก /api/me)
  const o = me?.renew, key = `${o?.plan_id}:${o?.exp}:${o?.lapsed ? 1 : 0}`; if (!o || ['plans', 'admin', 'receipt'].includes(pageName())) return;
  try { if (localStorage.getItem('renewX') === key) return; } catch { /* ไม่มีที่เก็บ = โชว์ */ }
  const left = Math.ceil((o.exp - Date.now()) / 864e5), b = document.createElement('div'); b.className = 'ann promo';
  const link = `/plans?plan=${o.plan_id}${o.code ? '&coupon=' + encodeURIComponent(o.code) : ''}`;
  b.innerHTML = `<span>${ic('refresh', 'sm')} <b>${esc(o.name)}</b> <span>${o.lapsed ? L4('หมดอายุแล้ว แชตและไฟล์ยังอยู่ครบ', 'has ended. Your chats and files are still here') : left <= 1 ? L4('หมดอายุภายในวันนี้', 'ends today') : L4(`หมดอายุในอีก ${left} วัน`, `ends in ${left} days`)}</span>${o.code ? ` · <span>${L4('ต่ออายุลด', 'renew and save')}</span> ${o.pct}% <b>${esc(o.code)}</b>` : ''}</span><a class="ann-go" href="${link}">${L4('ต่ออายุแพลน', 'Renew plan')}</a><button type="button" aria-label="Close">${ic('x')}</button>`;
  b.querySelector('button').onclick = () => { try { localStorage.setItem('renewX', key); } catch { /* ไม่มีที่เก็บ */ } b.remove(); }; // ปิดแล้วไม่ขึ้นอีกจนสถานะเปลี่ยน (ใกล้หมด → หมดแล้ว หรือแพลนใหม่)
  annAdd(b);
}
// ป๊อปอัปประกาศจากแอดมิน: ขึ้นครั้งเดียวต่อข้อความ · ล็อกอินและมีสิทธิ์รีเซ็ต = มีปุ่มไปหน้าลิมิต
function popupNote() {
  const t = site.popup; let seen = ''; try { seen = localStorage.getItem('popup'); } catch { /* ไม่มีที่เก็บ */ }
  if (!t || seen === t || ['admin', 'code', 'receipt'].includes(pageName()) || document.querySelector('.sheet-bg')) return;
  const mark = () => { try { localStorage.setItem('popup', t); } catch { /* ไม่มีที่เก็บ */ } }, go = me && me.reset_list?.length;
  sheet(site.popup_title || 'ประกาศ', `<div class="pop-note">${t.split(/\n+/).map(l => `<p>${inline(esc(l))}</p>`).join('')}</div><div class="row" style="margin-top:14px;gap:8px">${go ? `<button class="btn blue" data-pgo>${ic('refresh', 'sm')} Use reset</button>` : ''}<button class="btn ${go ? 'out' : 'blue'}" data-pok>OK</button></div>`, (d, close) => {
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x, [data-pok], [data-pgo]')) mark(); }, true);
    d.querySelector('[data-pok]').onclick = close; const g = d.querySelector('[data-pgo]'); if (g) g.onclick = () => { close(); limitSheet(); };
  });
}
// "มีอะไรใหม่": โชว์ครั้งเดียวต่อเครื่องให้คนที่ล็อกอินแล้ว (จำใน localStorage kyberWhatsNew) · ใส่เฉพาะสิ่งที่ใช้ได้จริงแล้ว
// เปลี่ยน K4_WN เมื่อมีอัปเดตใหม่ คนที่เคยปิดไปแล้วจะเห็นอีกครั้งเดียว · ภาพอยู่ใน public/img/wn (style.css ส่วน "K4 whats new")
const K4_WN = UI1 ? 'v1' : '4.1-opendex'; // หน้าตา V1 มีหน้าต่างแนะนำของตัวเอง (v1pages.js: news)
function whatsNew() {
  let seen = ''; try { seen = localStorage.getItem('kyberWhatsNew') || ''; } catch { return; } // ไม่มีที่เก็บ = จำไม่ได้ ไม่โชว์ดีกว่าโชว์ทุกครั้ง
  if (!me || window.DEMO || seen === K4_WN || seen === 'v1' || ['admin', 'receipt', 'share', 'desktop-auth'].includes(pageName()) || document.querySelector('.sheet-bg, dialog[open]') || typeof HTMLDialogElement !== 'function') return;
  if (UI1) return void v1Need().then(() => { if (!document.querySelector('.sheet-bg, .v-open, dialog[open]')) window.V1P?.news(() => { try { localStorage.setItem('kyberWhatsNew', K4_WN); } catch { /* ไม่มีที่เก็บ */ } }); });
  const L = L4;
  // อัปเดต OpenDex: ภาพจริงจากหน้า /dex (public/img/wn) · ภาษาไทย/อังกฤษผ่าน L4
  const shot = f => `<img src="/img/wn/${f}.webp" width="1040" height="650" alt="" decoding="async">`;
  const slides = [
    ['wn-shot', shot('opendex-team'), 'OpenDex is open',
      L('สร้างทีม AI ของคุณเองในคลิกเดียว Lead วางแผน Coder เขียนเว็บ Designer ทำภาพ', 'Start an AI team in one click. Your Lead plans the job, your Coder builds the pages and your Designer makes the visuals.')],
    ['wn-shot', shot('opendex-warroom'), 'Watch the team work',
      L('งานใหญ่จะถูกแบ่งให้ผู้ช่วยหลายตัวเขียนพร้อมกัน ดูสดได้ใน War Room', 'Big jobs are split between helpers that write at the same time. Watch every one of them live in the War Room.')],
    ['wn-shot', shot('opendex-replay'), 'Share a replay',
      L('งานเสร็จแล้วแชร์เป็นลิงก์ replay ให้คนอื่นดูย้อนหลังได้ ข้อมูลส่วนตัวถูกตัดออกให้', 'Turn a finished run into a replay link anyone can watch. Emails, links and keys are removed for you.')],
    ['wn-shot', shot('opendex-review'), 'Your Dex learns',
      L('ให้ Dex รีวิวงานที่ทำเสร็จ แล้วกดเพิ่มคำแนะนำเข้า Studio งานถัดไปจะดีขึ้น', 'Ask a Dex to review a finished run, then add its suggested instructions to Studio so the next run is better.')],
  ];
  const n = slides.length, host = document.createElement('div');
  host.className = 'k4 k4-wn-host';
  host.innerHTML = `<dialog class="wn" aria-labelledby="k4WnT"><header><span class="k-pill" id="k4WnT">${L('ใหม่: OpenDex', 'New: OpenDex')}</span><span class="wn-count"></span><button type="button" class="k-icon-btn" data-wn-x aria-label="Close">${ic('x')}</button></header>
    <div class="wn-slides" aria-live="polite">${slides.map(([c, art, h, p], i) => `<article class="wn-slide"${i ? ' hidden' : ''}><div class="tool-art ${c}" aria-hidden="true">${art}</div><h3>${h}</h3><p>${p}</p></article>`).join('')}</div>
    <footer><div class="wn-dots" role="group" aria-label="Slide">${slides.map(([, , h], i) => `<button type="button" data-wn-go="${i}" aria-label="Slide ${i + 1}: ${h}"></button>`).join('')}</div><button type="button" class="k-btn secondary small" data-wn-back>Back</button><button type="button" class="k-btn primary small" data-wn-next>Next</button></footer></dialog>`;
  document.body.append(host);
  const dlg = host.querySelector('dialog'), q = s => host.querySelector(s); let at = 0;
  const show = k => { at = Math.max(0, Math.min(n - 1, k)); host.querySelectorAll('.wn-slide').forEach((s, i) => s.hidden = i !== at);
    host.querySelectorAll('[data-wn-go]').forEach((d, i) => d.setAttribute('aria-current', String(i === at)));
    q('[data-wn-back]').disabled = at === 0; q('[data-wn-next]').textContent = at === n - 1 ? 'Open OpenDex' : 'Next'; q('.wn-count').textContent = L(`${at + 1} จาก ${n}`, `${at + 1} of ${n}`); };
  host.querySelectorAll('[data-wn-go]').forEach(d => d.onclick = () => show(+d.dataset.wnGo));
  q('[data-wn-back]').onclick = () => show(at - 1);
  q('[data-wn-next]').onclick = () => { if (at < n - 1) return show(at + 1); dlg.close(); if (pageName() !== 'dex') location.href = '/dex'; };
  q('[data-wn-x]').onclick = () => dlg.close();
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { try { localStorage.setItem('kyberWhatsNew', K4_WN); } catch { /* ไม่มีที่เก็บ */ } host.remove(); });
  show(0); dlg.showModal(); q('[data-wn-next]').focus();
}
// อัปเดตใหม่ของ Kyber (src/updates.js → /api/me: updates): เลขเวอร์ชันกับรายละเอียด ขึ้นครั้งเดียวต่อบัญชี ย้อนดูได้ที่กระดิ่งและ /blog?c=1 · แอปมือถือตัวใหม่มีแผ่นของตัวเอง
let updT = 0;
// กำลังพิมพ์อยู่ไหม: มีข้อความค้างในช่อง หรือแตะช่องไว้บนมือถือ (บนคอมช่องแชตโฟกัสเองตั้งแต่เปิดหน้า จึงดูแค่ข้อความ)
const writing = () => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return !!document.querySelector('#t')?.value || !!a?.matches('input, textarea, select, [contenteditable]') && (!!a.value || matchMedia('(pointer: coarse)').matches); };
/** เปิดหน้าต่างประกาศอัปเดต · vs = เวอร์ชันที่จะแสดง (ใหม่สุดก่อน) · auto = ขึ้นเอง จึงเช็กอีกครั้งหลังโหลดเสร็จว่าไม่ทับอะไร */
const updBusy = () => !!document.querySelector('.sheet-bg, .v-open, dialog[open]') || writing();
async function openUpdates(vs, auto = true) {
  const [all] = await Promise.all([api('/updates'), window.UPDW ? 0 : loadJs('/updates-ui.js')]), l = all.filter(x => vs.includes(x.v)); if (!l.length || auto && updBusy()) return false;
  UPDW.open(l); return true;
}
function updateNote() {
  clearTimeout(updT); const l = me?.updates; if (!l?.length || !UI1 || window.DEMO || window.__kyberApp) return;
  try { if (localStorage.getItem('kyberWhatsNew') !== K4_WN) return; } catch { /* ไม่มีที่เก็บ */ } // เครื่องใหม่: แผ่นแนะนำหน้าตาขึ้นก่อน อัปเดตรอเปิดครั้งหน้า
  updT = setTimeout(() => { // รอหน้าวาดเสร็จ · ไม่ทับแผ่นอื่น ไม่ขัดคนที่กำลังพิมพ์หรือจ่ายเงิน (ขึ้นหน้าถัดไปแทน)
    if (!me?.updates?.length || !['home', 'chat', 'cowork', 'code', 'dex', 'account', 'developers', 'coding'].includes(pageName()) || updBusy()) return;
    openUpdates(l.map(x => x.v)).then(ok => { if (!ok) return; me.updates = []; api('/me', { method: 'PUT', body: { upd: l[0].v } }).catch(() => {}); }).catch(() => {}); // โหลดไม่ขึ้น: ยังไม่นับว่าเห็นแล้ว รอบหน้าลองใหม่
  }, 1200);
}
function banner() { if (location.pathname.startsWith('/app/')) return; // หน้าล็อกอินของแอปมือถือ: เหลือแค่เรื่องเดียว ไม่มีประกาศหรือป๊อปอัปมาบังปุ่มยืนยัน
  if (!(firstStrip() && me.first.sum)) trialStrip(); renewStrip(); offerStrip(); popupNote(); whatsNew(); whySheet(); updateNote(); // ประกาศจากแอดมิน: ปิดได้ จำไว้ว่าปิดข้อความไหน · โปรเพิ่มลิมิตที่ยังไม่หมดเขต แสดงก่อน (หายเองเมื่อหมดโปร)
  const t = promoOn() ? (site.promo.label || L4(`โปรเดือนนี้: ลิมิตเดือนเท่าเดิม ใช้ได้มากขึ้นในแต่ละรอบ (รอบ 4 ชม. ×${site.promo.x4h} · รอบสัปดาห์ ×${site.promo.xweek})`, `This month: the same monthly limit with more room in each window (4-hour ×${site.promo.x4h}, weekly ×${site.promo.xweek})`)) + ` ถึง ${promoEnd()}` : site.announcement; if (!t || localStorage.getItem('ann') === t || ['admin', 'code', 'receipt'].includes(pageName())) return;
  const b = document.createElement('div'); b.className = 'ann ' + (site.announcement_level || 'info');
  b.innerHTML = `<span>${promoOn() ? ic('sparkles', 'sm') + ' ' : ''}${inline(esc(t.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '')))}</span><button aria-label="ปิดประกาศ">${ic('x')}</button>`;
  b.querySelector('button').onclick = () => { localStorage.setItem('ann', t); b.remove(); };
  annAdd(b);
}
// ---------- หน้าตัวอย่างในกรอบ (public/preview.html): Code, Chat, แถบงาน และหน้าลองเล่น ใช้ร่วมกัน ----------
const FRAME_BOX = 'allow-scripts allow-modals allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads'; // เท่ากับเว็บที่เผยแพร่แล้ว (src/sites.js) · ไม่มี allow-same-origin
/** ที่อยู่ของหน้าหนึ่งในกรอบ: ตรงกับที่อยู่ของไฟล์บนเว็บจริง ลิงก์แบบ about.html ../ และ /about.html จึงไปถูกที่ */
const frameURL = p => '/preview/' + String(p ?? '').replace(/(^|\/)index\.html$/, '$1').split('/').map(encodeURIComponent).join('/');
/** หน้าที่เราแสดงแทนในกรอบ (หน้าที่ยังไม่มี หรือโหลดตัวเองใหม่ไม่หยุด) · js = สิ่งที่ปุ่มทำ */
const frameNote = (head, body, btn, js) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;min-height:100vh;box-sizing:border-box;display:grid;place-content:center;justify-items:center;padding:24px;text-align:center;font:16px/1.6 system-ui,sans-serif;color:#31322e;background:#f1f1ee}h1,p{margin:0;max-width:26em;overflow-wrap:anywhere}h1{font-size:18px;color:#191a18}button{margin-top:20px;min-height:44px;padding:0 22px;border:0;border-radius:22px;background:#191a18;color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer}button:focus-visible{outline:2px solid #4b4fe0;outline-offset:3px}</style><h1>${esc(head)}</h1><p>${esc(body)}</p><button type="button" onclick="${js}">${esc(btn)}</button><script>parent.postMessage({loaded:1},'*')<\/script>`;
/** คุยกับกรอบเปล่า: ส่งหน้าแรกเมื่อกรอบพร้อม แล้วส่งหน้าให้ใหม่ทุกครั้งที่หน้าข้างในกดลิงก์ ส่งฟอร์ม สั่ง location.href หรือโหลดตัวเองใหม่ (เดิมส่งครั้งเดียว: ได้หน้าขาว หรือ "refused to connect")
 *  o.html(page, moved) = HTML ของหน้านั้น (moved = หน้าข้างในไปเอง ไม่ใช่เราเปิดให้) · o.page = หน้าแรก · o.pages() = ทุกหน้าของงาน (ไม่มี = หน้าเดียว) · o.near = โฟลเดอร์ไม่ตรงก็หาให้ · o.go(page) = คนเรียกเปิดหน้านั้นเอง (คืน false = เปิดไม่ได้)
 *  o.src = กรอบของ Artifact · o.say(ข้อความ, ชนิด) = บอกผู้ใช้ (error = ให้ AI เห็นด้วย) · คืน { start, on(ข้อมูลจากกรอบ), lost = กำลังแสดงหน้าแทน } */
function frameFeed(f, o) {
  let cur = o.page || 'index.html', first = true, seq = 0; const dir = p => String(p).replace(/[^/]*$/, ''), bare = p => String(p).replace(/^\/+|\/+$/g, '').replace(/(^|\/)index\.html$/, '$1').replace(/\/$/, ''), src = p => o.src || frameURL(p);
  const pages = () => [...new Set([cur, ...(o.pages?.() || [])])], post = d => f.contentWindow?.postMessage({ ...d, pages: pages() }, '*'), name = x => String(x ?? '').split(/[?#]/)[0].replace(/^[./]+/, '').slice(0, 60);
  const find = at => { const p = String(at).replace(/^\/+|\/+$/g, ''), l = pages(), want = [p, p + '.html', (p && p + '/') + 'index.html']; return bare(p) === bare(cur) ? cur : want.find(x => l.includes(x)) || (o.near && p && want.slice(0, 2).map(x => l.find(y => y.endsWith('/' + x))).find(Boolean)) || null; };
  const load = u => { delete f.dataset.at; if (f.getAttribute('src')) try { return f.contentWindow.location.replace(u); } catch { /* กรอบยังไม่พร้อม: ใช้ src */ } f.src = u; }; // replace: ไม่เพิ่มประวัติ ปุ่มย้อนกลับของเบราว์เซอร์จึงไม่พากรอบไปหน้าเก่า
  const show = async (page, moved) => { const n = ++seq; cur = page; F.lost = false; const html = await o.html(page, moved); if (n === seq) post({ html, keep: moved }); };
  const note = (log, ...a) => { seq++; F.lost = true; o.say?.(log, 'error'); post({ keep: true, html: frameNote(...a) }); };
  const asks = n => o.src ? L4(`Artifact มีหน้าเดียว ยังไม่มีหน้า ${n}`, `An Artifact is a single page. There is no ${n}`) : L4(`งานนี้ยังไม่มีหน้า ${n}`, `There is no ${n} page yet`), more = () => o.src ? L4('สั่ง AI รวมไว้ในหน้านี้ได้', 'You can ask the AI to add it to this page.') : L4('สั่ง AI ทำเพิ่มได้', 'You can ask the AI to make it.');
  const unsent = ref => /(?:^|\/)__form$/.test(name(ref)) ? L4('ฟอร์มนี้จะเข้ากล่องข้อความของคุณเมื่อเผยแพร่เว็บแล้ว หน้าตัวอย่างไม่ได้ส่งจริง', 'Once the site is published, this form reaches your inbox. The preview does not send it.') : L4('หน้าตัวอย่างไม่มีเซิร์ฟเวอร์รับฟอร์มนี้', 'The preview has no server to receive this form') + (name(ref) ? ` (${name(ref)})` : '');
  const F = {
    lost: false,
    /** o.go เปิดหน้านี้ให้กรอบที่ไปรออยู่ที่ที่อยู่ของมันแล้ว: ส่งเลย ไม่โหลดซ้ำ ของที่หน้าก่อนเก็บไว้ (localStorage) จึงยังอยู่ */
    start() { const wait = f.dataset.at; delete f.dataset.at; if (wait === cur) { first = false; show(cur, true); } else load(src(cur)); },
    on(d) {
      if (!d || typeof d !== 'object') return; if (d.kyberBack) return load(src(cur));
      if (typeof d.miss === 'string') { const to = o.src ? null : find(d.at ?? d.miss); return to ? load(src(to)) : o.say?.(asks(name(d.miss) || '/') + ' ' + more(), 'warn'); } if (typeof d.form === 'string') return o.say?.(unsent(d.form), 'warn');
      if (!d.ready || (!first && !d.empty)) return; if (first) { first = false; return show(cur, false); }
      const t = Date.now(), hits = f.kHits = (f.kHits || []).filter(x => t - x < 5000); hits.push(t); // นับที่ตัวกรอบ: สองหน้าที่ส่งกันไปมาในแถบงานได้ feed ใหม่ทุกครั้ง
      if (hits.length > 8) { f.kHits = []; const s = L4('หน้านี้โหลดตัวเองใหม่ไม่หยุด', 'This page keeps reloading itself'); return note(L4(`${s} ตรวจ location.reload และ location.href ในโค้ด`, `${s}. Check location.reload and location.href in the code.`), s, L4('จึงหยุดไว้ให้ก่อน', 'It was stopped.'), L4('ลองอีกครั้ง', 'Try again'), 'location.reload()'); } // ไม่หยุดให้ = วนไม่จบ
      const at = o.src ? String(d.at || '').replace(/^api\/artifacts\//, '') : String(d.at || ''), back = [L4('กลับไปหน้าเดิม', 'Go back'), "parent.postMessage({kyberBack:1},'*')"], to = d.post ? null : find(at);
      if (d.post) return note(unsent(at), L4('ฟอร์มนี้ยังไม่ได้ส่ง', 'The form was not sent'), unsent(at), ...back); if (!to) return note(L4(`หน้านี้พาไป ${name(at) || '/'} ซึ่งไม่มีในงานนี้`, `This page goes to ${name(at) || '/'}, which is not part of this work`), asks(name(at) || '/'), more(), ...back);
      if (o.src ? !d.art : dir(at) !== dir(to)) return load(src(to)); // ยืนผิดโฟลเดอร์ (/shop แทน /shop/): ลิงก์ในหน้านั้นจะผิดหมด
      if (to !== cur && o.go) { f.dataset.at = to; if (o.go(to) === false) load(src(cur)); return; } show(to, true);
    },
  };
  return F;
}
/** ใช้กับกรอบที่มีหน้าเดียว · คืนฟังก์ชันเลิกฟัง */
function frameShow(f, html, o) { const feed = frameFeed(f, { say: (t, k) => { if (k !== 'error') toast(t); }, ...o, html: () => html }), on = e => { if (e.source === f.contentWindow) feed.on(e.data); }; addEventListener('message', on); feed.start(); return () => removeEventListener('message', on); }
// แสดงผล HTML/SVG จากโค้ดในแชต ใน sandbox แยก origin
function showPreview(code) {
  const html = /^\s*<svg/i.test(code) ? `<!doctype html><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">${code}</body>` : code;
  const d = document.createElement('div'); d.className = 'modal';
  d.innerHTML = `<div class="modal-b"><div class="modal-h"><b>แสดงผล</b><span class="sp"></span><button class="btn out sm" data-x>Close</button></div><iframe sandbox="${FRAME_BOX}" title="แสดงผล"></iframe></div>`;
  let off = null; const f = d.querySelector('iframe'), close = () => { d.remove(); off?.(); };
  if (window.DEMO) f.srcdoc = html; else off = frameShow(f, html);
  d.onclick = e => { if (e.target === d || e.target.dataset.x != null) close(); };
  document.body.append(d);
}
// โครงหน้าระหว่างโหลดข้อมูล (แสดงเมื่อช้ากว่า 250ms เพื่อไม่ให้กะพริบ)
const SKEL = '<div class="wrap skel"><div class="sk h"></div><div class="sk p"></div><div class="sk p s"></div><div class="sk b"></div><div class="sk b"></div></div>';
const dexOpen = () => { const s = String(site.opendex || '').trim(); return me?.role === 'admin' || !!(me?.plan?.paid && !me.plan.once && (s === 'all' || s.split(/[\s,]+/).includes(String(me.id)))); }; // บัญชีนี้ใช้ OpenDex ได้ (ตัวตัดสินจริงอยู่ที่ dexAllowed ฝั่งเซิร์ฟเวอร์)
async function boot() {
  // ค่าตั้ง ui_v1 = 0 ในหลังบ้าน: ทั้งเว็บกลับไปหน้าตาก่อน V1 (theme.js อ่านค่าที่จำไว้ก่อนวาดหน้า) · เปลี่ยนค่าแล้วโหลดใหม่ครั้งเดียว
  try { const off = site?.ui_v1 === '0'; if (site && 'search' in site && off !== (localStorage.getItem('uisrv') === '4')) { if (off) localStorage.setItem('uisrv', '4'); else localStorage.removeItem('uisrv'); if (localStorage.getItem('ui') !== '4') return location.reload(); } } catch { /* ไม่มีที่เก็บ */ }
  document.querySelector('.shade')?.remove();
  const skT = setTimeout(() => { if (!app.querySelector('.view')) app.innerHTML = nav() + SKEL; }, 250);
  setTimeout(() => { if (!app.querySelector('.view')) app.insertAdjacentHTML('beforeend', '<div class="k4-home"><section class="k4-fail k4-slow"><p class="muted">โหลดนานผิดปกติ</p><div class="k4-cta"><button class="btn out" data-reload>ลองใหม่</button></div></section></div>'); }, 8000);
  try {
    if (site.maintenance === '1' && me?.role !== 'admin' && !OPEN_IN_MAINTENANCE.includes(pageName()))
      page(nav() + `<section class="hero"><h1>ปิดปรับปรุงชั่วคราว</h1><p>เรากำลังอัปเกรดระบบ กลับมาใหม่อีกสักครู่ · <a href="/status">ดูสถานะระบบ</a></p></section>`);
    else await (PAGES[pageName()] || PAGES.home)();
    banner();
    // หน้าแชตสร้างสวิตช์ใหม่ได้ ใช้สถานะเดียวทั้งหน้าและขอแค่ครั้งเดียว
    if (document.querySelector('.mode-seg [data-dex-mode]') && dexOpen())
      api('/dex/inbox').then(r => document.documentElement.classList.toggle('dex-pending', r.needs > 0)).catch(() => {});
  }
  catch (x) {
    clearTimeout(skT);
    if (!me) return go('/login?next=' + encodeURIComponent(here()));
    page(nav() + `<div class="k4-home"><section class="k4-fail"><h1 class="k4-h2" role="alert">${esc(x.message)}</h1><div class="k4-cta"><button class="btn out" data-reload>ลองใหม่</button></div></section></div>`);
  }
}
if (window.DEMO) addEventListener('click', e => { // เดโม: ลิงก์ภายในเว็บสลับหน้าโดยไม่โหลดใหม่
  const a = e.target.closest('a[href^="/"]'); if (!a || e.defaultPrevented) return;
  e.preventDefault(); go(a.getAttribute('href'));
});
// ส่ง error ที่เกิดในเบราว์เซอร์ให้แอดมินเห็น (ไม่เกิน 5 รายการต่อการเปิดหน้า เฉพาะสคริปต์ของเว็บเอง ข้าม error ที่มาจาก API)
const errSent = new Set();
const reportErr = (msg, src) => {
  if (window.DEMO || errSent.size >= 5 || !msg || errSent.has(msg + src)) return; errSent.add(msg + src);
  const body = JSON.stringify({ msg: String(msg).slice(0, 300), src: String(src || '').slice(0, 200), page: location.pathname });
  try { navigator.sendBeacon?.('/api/clienterr', new Blob([body], { type: 'application/json' })) || fetch('/api/clienterr', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }); } catch { /* ส่งไม่ได้ก็ข้าม */ }
};
addEventListener('error', e => { if (e.filename?.startsWith(location.origin)) reportErr(e.message, `${e.filename.slice(location.origin.length)}:${e.lineno}:${e.colno}`); });
addEventListener('unhandledrejection', e => { const r = e.reason; if (r?.status || r?.name === 'AbortError') return; reportErr(r?.message || String(r), (r?.stack || '').split('\n').find(l => l.includes(location.origin))?.trim().replace(location.origin, '')); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
// รอให้สคริปต์ของหน้า (เช่น code.js) โหลดครบก่อน ไม่งั้นหน้านั้นยังไม่ได้ลงทะเบียนใน PAGES
const domReady = new Promise(r => document.readyState === 'loading' ? addEventListener('DOMContentLoaded', r) : r());
const loadSite = async () => { site = await api('/settings/public').catch(() => ({})); };

// ลายนิ้วมือเบราว์เซอร์ (เพื่อจับแอคหลุมที่สมัครหลายบัญชีจากเครื่องเดียว): ค่าหยาบๆ จาก canvas/หน้าจอ/timezone แล้ว hash · ส่งครั้งเดียวต่อวันต่อเครื่อง ไม่เก็บข้อมูลส่วนตัว
// ปุ่ม "แจ้งปัญหา": เล่าปัญหา + แนบภาพหน้าจอ (≤3) · แนบหน้า/แอป/เบราว์เซอร์/error ล่าสุดให้อัตโนมัติ → เข้าเรื่อง "ติดต่อ" ในหลังบ้าน
// รูปหน้าจอหรืองานออกแบบส่งเป็น PNG (ตัวหนังสือกับสีไม่เพี้ยน AI วัดขนาดจากรูปได้ตรง) · รูปถ่ายหรือรูปที่ PNG ใหญ่เกินไปส่งเป็น JPEG
const picData = (c, q = .85, type = '') => { if (!/jpe?g/i.test(type)) { const u = c.toDataURL('image/png'); if (u.length < 6e5) return u; } return c.toDataURL('image/jpeg', q); };
const shrinkShot = f => new Promise((res, rej) => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(im.src); res(c.toDataURL('image/jpeg', 0.85)); }; im.onerror = rej; im.src = URL.createObjectURL(f); });
function bugSheet() {
  const errs = (window.__errs || []).slice(-10), app = window.astraDesktop ? 'แอปบนคอม' : 'เว็บ';
  sheet('แจ้งปัญหา / บั๊ก', `<form class="sheet-form" id="bgf"><textarea name="text" rows="4" maxlength="4000" required placeholder="เกิดอะไรขึ้น ทำอะไรอยู่ตอนเจอ เช่น กดส่งแล้วขึ้น error / ตัวหนังสืออ่านไม่ออก"></textarea>
    <label class="muted" style="font-size:13px">ภาพหน้าจอ (ไม่บังคับ สูงสุด 3 ภาพ)</label><input type="file" name="img" accept="image/*" multiple>
    <label class="sw-row"><span class="sw"><input type="checkbox" name="meta" checked><span></span></span>แนบข้อมูลเครื่องให้ทีมงาน (หน้าเว็บ, ${esc(app)}, เบราว์เซอร์, error ล่าสุด ${errs.length} รายการ · ไม่มีรหัสผ่าน/ข้อความแชต)</label>
    <button class="btn blue">ส่งให้ทีมงาน</button><p class="muted" style="font-size:12.5px;margin:0">ทีมงานตอบกลับในหน้า <a href="/support">ติดต่อ</a> และแจ้งเตือนเมื่อมีคำตอบ</p></form>`, (d, close) => {
    d.querySelector('#bgf').onsubmit = async e => {
      e.preventDefault(); const f = e.target, btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'กำลังส่ง…';
      try {
        const images = []; for (const file of [...f.img.files].slice(0, 3)) images.push(await shrinkShot(file).catch(() => null));
        const ver = window.astraDesktop?.version ? await Promise.resolve(window.astraDesktop.version()).catch(() => '') : '';
        const meta = f.meta.checked ? { url: location.pathname + location.search, app: app + (ver ? ' ' + ver : ''), ua: navigator.userAgent, screen: `${innerWidth}×${innerHeight} @${devicePixelRatio}x`, theme: document.documentElement.dataset.theme, errors: errs } : null;
        await api('/bugreport', { method: 'POST', body: { text: f.text.value, images: images.filter(Boolean), meta } });
        close(); toast('ส่งให้ทีมงานแล้ว ขอบคุณที่ช่วยบอกครับ 🙏', 'ok');
      } catch (x) { toast(x.message, 'bad'); btn.disabled = false; btn.textContent = 'ส่งให้ทีมงาน'; }
    };
  });
}
// แอป Desktop รุ่นเก่า (ไม่ได้ปิดแอปจริงนาน อัปเดตเลยไม่ติดตั้ง): แถบแจ้งด้านบน + ปุ่มโหลดรุ่นใหม่ · ปิดได้ แสดงใหม่วันถัดไป
const verLt = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };
async function desktopUpdateBar() {
  try {
    const D = window.astraDesktop; if (!D?.version || document.getElementById('dupd')) return;
    if (localStorage.getItem('dupdOff') === new Date().toDateString()) return;
    const [mine, latest] = await Promise.all([Promise.resolve(D.version()).catch(() => ''), fetch('/api/desktop/latest').then(r => r.json()).then(d => d.version).catch(() => null)]);
    if (!mine || !latest || !verLt(mine, latest)) return;
    const b = document.createElement('div'); b.id = 'dupd'; b.className = 'dupd'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>แอปของคุณเป็นรุ่น <b>${esc(mine)}</b> · รุ่นใหม่ <b>${esc(latest)}</b> แก้บั๊ก Agent และเร็วขึ้น · วิธีอัปเดต: คลิกขวาไอคอน Kyber ที่ถาดมุมขวาล่าง → ออก แล้วเปิดใหม่ หรือ</span><a class="btn blue sm" href="/download/desktop?os=win">โหลดรุ่นใหม่</a><button type="button" aria-label="ปิด">${ic('x', 'sm')}</button>`;
    b.querySelector('button').onclick = () => { try { localStorage.setItem('dupdOff', new Date().toDateString()); } catch { /* */ } b.remove(); };
    document.body.prepend(b);
  } catch { /* ไม่ใช่แอป / ออฟไลน์ */ }
}
if (typeof window !== 'undefined' && window.astraDesktop) setTimeout(desktopUpdateBar, 3000);
async function sendFp() {
  try {
    if (!me || localStorage.getItem('fpd') === new Date().toDateString()) return;
    const c = document.createElement('canvas'); c.width = 200; c.height = 40; const x = c.getContext('2d');
    x.textBaseline = 'top'; x.font = '14px Arial'; x.fillStyle = '#069'; x.fillText('Kyber,fp!8', 2, 2); x.fillStyle = 'rgba(102,0,0,.5)'; x.fillRect(90, 10, 60, 20);
    const raw = [navigator.userAgent, navigator.language, screen.width + 'x' + screen.height, screen.colorDepth, new Date().getTimezoneOffset(), navigator.hardwareConcurrency || '', navigator.deviceMemory || '', navigator.platform, (navigator.languages || []).join(','), c.toDataURL().slice(-120)].join('|');
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    const fp = [...new Uint8Array(buf)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
    await api('/signal', { method: 'POST', body: { fp } }); localStorage.setItem('fpd', new Date().toDateString());
  } catch { /* ไม่สำคัญ ข้ามได้ */ }
}

// มิเตอร์ลิมิตเก่าค้าง: รีเซ็ต/เติมจากอีกหน้าต่าง (เว็บ ↔ แอปบนคอม) หน้าที่เปิดค้างไว้ยังโชว์ % เดิม → กลับมาที่หน้า/โฟกัสหน้าต่าง ดึงลิมิตใหม่ (ไม่เกินทุก 20 วินาที)
let meAt = Date.now();
async function refreshUsage() {
  if (!me || document.hidden || Date.now() - meAt < 20e3) return; meAt = Date.now();
  try { const m = await api('/me'); if (!m?.usage) return; Object.assign(me, { usage: m.usage, reset_credits: m.reset_credits, reset_list: m.reset_list, subs: m.subs ?? me.subs }); const lim = $('#lim') || $('#clim'); if (lim) lim.innerHTML = limHTML(me.usage); } catch { /* ออฟไลน์: ใช้ค่าเดิม */ }
}
addEventListener('focus', refreshUsage); document.addEventListener('visibilitychange', refreshUsage); setInterval(refreshUsage, 120e3);
if (UI1 && /^(home|login|register|pricing|plans|account|sites|notfound)$/.test(document.body?.dataset.page || '')) v1Need(); // โหลดคู่กับข้อมูลบัญชี ไม่ต้องต่อคิวกัน
Promise.all([loadMe(), loadSite(), domReady]).then(boot).then(sendFp);
// เริ่มโหลดหน้าถัดไปตั้งแต่นิ้วแตะลิงก์ (prerender) และโหลด HTML ล่วงหน้าเมื่อชี้/ใกล้แตะ · ไม่แตะ /api (ดาวน์โหลด, OAuth) และลิงก์ที่เปิดแท็บใหม่
if (!window.DEMO && !window.Capacitor && HTMLScriptElement.supports?.('speculationrules')) { // แอปมือถือ (WebView): หน้าที่ prerender แล้วได้ 404 ทำให้แอปขึ้นหน้า "เชื่อมต่อไม่ได้" จึงไม่ใช้
  const where = { and: [{ href_matches: '/*' }, { not: { href_matches: ['/api/*', '/v1/*', '/share*'] } }, { not: { selector_matches: '[download], [target=_blank], [data-new], [data-chat]' } }] };
  const sr = document.createElement('script'); sr.type = 'speculationrules';
  sr.textContent = JSON.stringify({ prerender: [{ where, eagerness: 'moderate' }], prefetch: [{ where, eagerness: 'eager' }] }); // ชี้/ใกล้แตะ = เตรียมหน้าไว้ทั้งหน้า (รวม JS) เปลี่ยนหน้าแล้วขึ้นทันที
  document.head.append(sr);
}
// service worker retired: remove any copy a visitor still has (sw.js also clears its caches)
if ('serviceWorker' in navigator && !window.DEMO) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => { if (!/push-sw\.js$/.test(r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || '')) r.unregister(); })).catch(() => {});
// Passkey (WebAuthn): ข้อมูลไบนารีส่งเป็น base64url
const pkB64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pkBin = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function passkeyLogin() {
  const o = await api('/passkey/login-options');
  const c = await navigator.credentials.get({ publicKey: { challenge: pkBin(o.challenge), rpId: o.rpId, userVerification: o.userVerification, timeout: o.timeout } });
  await api('/passkey/login', { method: 'POST', body: { id: c.id, clientDataJSON: pkB64(c.response.clientDataJSON), authenticatorData: pkB64(c.response.authenticatorData), signature: pkB64(c.response.signature) } });
}
async function passkeyAdd() {
  if (!window.PublicKeyCredential) throw new Error('เบราว์เซอร์นี้ไม่รองรับ Passkey');
  const o = await api('/passkey/register-options', { method: 'POST' });
  const c = await navigator.credentials.create({ publicKey: { ...o, challenge: pkBin(o.challenge), user: { ...o.user, id: pkBin(o.user.id) }, excludeCredentials: o.excludeCredentials.map(x => ({ ...x, id: pkBin(x.id) })) } });
  const pub = c.response.getPublicKey?.(); if (!pub) throw new Error('เบราว์เซอร์นี้สร้าง Passkey ได้แต่ส่ง public key ไม่ได้ ลองอัปเดตเบราว์เซอร์');
  await api('/passkey/register', { method: 'POST', body: { id: c.id, clientDataJSON: pkB64(c.response.clientDataJSON), publicKey: pkB64(pub), alg: c.response.getPublicKeyAlgorithm(), name: /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone/iPad' : /Android/.test(navigator.userAgent) ? 'Android' : /Mac/.test(navigator.userAgent) ? 'Mac' : /Windows/.test(navigator.userAgent) ? 'Windows' : 'อุปกรณ์' } });
}
// แจ้งเตือนเข้ามือถือ (Web Push): ใช้ service worker แยกที่รับแค่ push · iPhone ต้องเพิ่มเว็บลงหน้าจอโฮมก่อน
const pushOK = () => !!window.nativePush || 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; // nativePush = แอป Android (public/native.js)
async function pushReg() { return navigator.serviceWorker.register('/push-sw.js', { scope: '/push/' }); }
async function pushState() { if (window.nativePush) return nativePush.state(); if (!pushOK() || Notification.permission !== 'granted') return false; const r = await navigator.serviceWorker.getRegistration('/push/'); return !!(await r?.pushManager.getSubscription()); }
async function enablePush() {
  if (window.nativePush) return nativePush.on();
  if (!pushOK()) throw new Error(/iP(hone|ad)/.test(navigator.userAgent) ? 'iPhone/iPad: กดแชร์ → เพิ่มไปยังหน้าจอโฮม แล้วเปิดจากไอคอนนั้นก่อน' : 'เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน');
  if (await Notification.requestPermission() !== 'granted') throw new Error('ไม่ได้รับอนุญาตให้แจ้งเตือน เปิดได้ที่การตั้งค่าเว็บไซต์ของเบราว์เซอร์');
  const reg = await pushReg(), { key } = await api('/push/key');
  await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) });
  await api('/push/sub', { method: 'POST', body: sub.toJSON() });
}
async function disablePush() {
  if (window.nativePush) return nativePush.off();
  const r = await navigator.serviceWorker.getRegistration('/push/'), sub = await r?.pushManager.getSubscription();
  if (sub) { await api('/push/sub', { method: 'DELETE', body: { endpoint: sub.endpoint } }).catch(() => {}); await sub.unsubscribe(); }
}

// ---------- วิดีโอที่ AI สร้างในแชต / Code [[vid:id]]: การ์ดที่เช็กสถานะเองจนเสร็จ แล้วเล่นได้ทันที ----------
const VID_RE = /\[\[vid:(\d+)\]\]|\[\[adult-consent\]\]/g;
const vidStrip = t => String(t || '').replace(VID_RE, '');
const ADULT_TERMS = ['คุณอายุ 18 ปีบริบูรณ์ขึ้นไป', 'สื่อ 18+ อาจผิดกฎหมายในประเทศที่คุณอยู่ (ในไทย การผลิตหรือเผยแพร่สื่อลามกมีโทษตามประมวลกฎหมายอาญามาตรา 287 และ พ.ร.บ.คอมพิวเตอร์ฯ) คุณรับความเสี่ยงและรับผิดชอบการใช้และการเผยแพร่เองทั้งหมด', 'ห้ามเนื้อหาเกี่ยวกับผู้เยาว์หรือผู้ที่ดูอายุต่ำกว่า 18 ปีทุกรูปแบบ รวมถึงการ์ตูนและอนิเมะ ฝ่าฝืนจะถูกระงับบัญชีและอาจแจ้งเจ้าหน้าที่', 'ห้ามเลียนแบบบุคคลจริง (ดีปเฟก) และห้ามใช้รูปหรือเสียงของผู้อื่นโดยไม่ได้รับอนุญาต', 'ห้ามเนื้อหาที่ไม่ยินยอม การข่มขืน การล่วงละเมิด การแอบถ่าย หรือการแก้แค้นด้วยภาพลับ', 'หักจากเครดิตต่องาน สร้างไม่สำเร็จคืนให้อัตโนมัติ สื่อที่สร้างเก็บเป็นส่วนตัวในบัญชีคุณ'];
const vidCards = t => [...new Set([...String(t || '').matchAll(VID_RE)].map(m => m[1] || 'adult'))].map(id => id === 'adult'
  ? `<div class="vid-card adult-card" data-adult="1"><b>เงื่อนไขการสร้างรูปและคลิป 18+</b><ul>${ADULT_TERMS.map(x => `<li>${x}</li>`).join('')}</ul><label class="row"><input type="checkbox" class="adult-chk"> ฉันอายุ 18 ปีขึ้นไป อ่านและยอมรับเงื่อนไขและความเสี่ยงทางกฎหมายด้วยตัวเอง</label><button type="button" class="btn sm adult-ok" disabled>ยอมรับ</button></div>`
  : `<div class="vid-card" data-vid="${id}"><div class="vid-wait"><span class="cw-spin"></span> กำลังสร้าง… รูปไม่ถึงนาที คลิปประมาณ 1–5 นาที</div></div>`).join('');
const vidOnly = t => /^\s*\[\[vid:\d+\]\]\s*$/.test(t || ''); // สั่งตรงจากช่องพิมพ์ ไม่มีคำตอบของ AI
let ADULT_OK = null;
const adultDone = el => { el.dataset.ok = '1'; el.classList.add('done'); el.innerHTML = `<span class="muted">${ic('check', 'sm')} ยอมรับเงื่อนไข 18+ แล้ว · พิมพ์สั่งอีกครั้งได้เลย</span>`; };
async function adultInit() {
  const els = document.querySelectorAll('.adult-card:not([data-ok]):not([data-init])'); if (!els.length) return;
  els.forEach(el => { el.dataset.init = '1'; });
  if (ADULT_OK == null) ADULT_OK = (await api('/adult').catch(() => null))?.accepted ?? false;
  for (const el of els) {
    if (ADULT_OK) { adultDone(el); continue; }
    const chk = el.querySelector('.adult-chk'), btn = el.querySelector('.adult-ok');
    chk.onchange = () => { btn.disabled = !chk.checked; };
    btn.onclick = async () => { btn.disabled = true; const r = await api('/adult/accept', { method: 'POST', body: { confirm: true } }).catch(e => { toast(e.message); return null; }); if (r?.accepted) { ADULT_OK = true; document.querySelectorAll('.adult-card:not([data-ok])').forEach(adultDone); } else btn.disabled = false; };
  }
}
const VID_DONE = new Map();
async function vidPoll() {
  for (const el of document.querySelectorAll('.vid-card[data-vid]:not([data-ok])')) {
    const id = el.dataset.vid, known = VID_DONE.get(id);
    const v = known || await api('/videos/' + id).catch(() => null); if (!v) continue;
    if (v.status === 'done' || v.status === 'failed') VID_DONE.set(id, v);
    const img = v.kind === 'image', m3 = v.kind === 'model', what = img ? 'รูป' : m3 ? L4('โมเดล 3 มิติ', 'the 3D model') : 'วิดีโอ';
    if (m3 && v.status === 'done') { el.dataset.ok = '1'; el.innerHTML = `<div class="vid-wait">${ic('cube')} ${L4('โมเดล 3 มิติพร้อมแล้ว', '3D model ready')}</div><div class="row"><small class="muted">${v.tris ? (+v.tris).toLocaleString() + L4(' สามเหลี่ยม · ', ' triangles · ') : ''}${v.kb ? v.kb.toLocaleString() + ' KB · ' : ''}฿${v.charged}</small><a class="btn out sm" href="${esc(v.url)}" download>${ic('download', 'sm')} ${L4('ดาวน์โหลด .glb', 'Download .glb')}</a></div>`; continue; }
    if (m3 && v.status !== 'failed') { const w = el.querySelector('.vid-wait'); if (w) w.innerHTML = `<span class="cw-spin"></span> ${L4('กำลังสร้างโมเดล 3 มิติ… ประมาณ 1–3 นาที', 'Making the 3D model… about 1–3 minutes')}`; continue; }
    if (v.name) { vidStudio(el, v, img, !known); continue; }
    if (v.status === 'done') { el.dataset.ok = '1'; el.innerHTML = `${img ? `<img src="${v.url}" alt="" loading="lazy" class="${v.aspect === '9:16' ? 'tall' : ''}">` : `<video src="${v.url}" controls playsinline preload="metadata" class="${v.aspect === '9:16' ? 'tall' : ''}"></video>`}<div class="row"><small class="muted">${img ? '' : (v.duration || 5) + ' วินาที · '}${v.res ? v.res + ' · ' : ''}${v.aspect} · ฿${v.charged}</small><a class="btn out sm" href="${v.url}" download="kyber-${img ? 'image' : 'video'}-${v.id}">${ic('download', 'sm')} ดาวน์โหลด</a></div>`; }
    else if (v.status === 'failed') { el.dataset.ok = '1'; el.innerHTML = `<div class="vid-wait failed">${ic('x')} สร้าง${what}ไม่สำเร็จ (คืนเงินแล้ว)${v.error ? ': ' + esc(v.error.slice(0, 120)) : ''}</div>`; }
  }
}
// งานของโมเดลในหน้าวิดีโอและรูป: บอกโมเดล เวลาปกติ และสิ่งที่ใช้ไปจริง ทำต่อจากผลงานในช่องพิมพ์ของแชตได้
const vidAgo = t => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function vidStudio(el, v, img, first) {
  const plan = v.src === 'plan', gift = v.src === 'gift', used = gift ? L4('คลิปแถมของทีม', 'free team clip') : plan ? L4(`ใช้ลิมิต ${v.pct < .1 ? '<0.1' : Math.round(v.pct * 10) / 10}%`, `${v.pct < .1 ? '<0.1' : Math.round(v.pct * 10) / 10}% of limit`) : `฿${v.charged}`, facts = [v.name, !img && v.duration ? `${v.duration} ${L4('วินาที', 's')}` : '', v.res, v.aspect].filter(Boolean).map(esc).join(' · ');
  const [w, h] = String(v.aspect || '16:9').split(':').map(Number), a = w > 0 && h > 0 ? w / h : 16 / 9; el.style.setProperty('--a', a.toFixed(3)); el.classList.add('vst'); el.classList.toggle('tall', a < .95); el.classList.toggle('sq', a >= .95 && a < 1.2);
  if (v.status === 'done') {
    el.dataset.ok = '1'; const here = el.closest('#msgs') && typeof enterMedia === 'function' && mediaIn();
    el.innerHTML = `${img ? `<img src="${v.url}" alt="${esc(v.prompt.slice(0, 200))}" loading="lazy">` : `<video src="${v.url}" controls playsinline preload="metadata"></video>`}<p class="vid-f">${facts} · ${used}</p><div class="vid-b"><a class="btn out sm" href="${v.url}" download="kyber-${img ? 'image' : 'video'}-${v.id}.${img ? 'png' : 'mp4'}">${ic('download', 'sm')} ${L4('ดาวน์โหลด', 'Download')}</a>${here ? `${img ? `<button type="button" class="btn out sm" data-mk="clip">${ic('play', 'sm')} ${L4('ทำเป็นคลิป', 'Make a clip')}</button>` : ''}<button type="button" class="btn out sm" data-mk="again">${ic('refresh', 'sm')} ${L4('แก้แล้วสร้างอีก', 'Change and remake')}</button>` : ''}</div>`;
  } else if (v.status === 'failed') {
    el.dataset.ok = '1'; if (first && typeof chat !== 'undefined') chat.mk?.fresh(); // คืนลิมิตหรือเงินแล้ว: ตัวเลขในช่องพิมพ์ต้องตาม
    el.innerHTML = `<div class="vid-wait failed">${ic('x')} <span>${L4(`สร้าง${img ? 'รูป' : 'วิดีโอ'}ไม่สำเร็จ`, `The ${img ? 'picture' : 'clip'} didn’t work`)} (${gift ? L4('คืนคลิปแถมแล้ว', 'free clip given back') : plan ? L4('คืนลิมิตแล้ว', 'limit given back') : L4('คืนเงินแล้ว', 'money given back')})${v.error ? ': ' + esc(v.error.slice(0, 160)) : ''}</span></div>${el.closest('#msgs') && typeof enterMedia === 'function' && mediaIn() ? `<div class="vid-b"><button type="button" class="btn out sm" data-mk="again">${ic('refresh', 'sm')} ${L4('แก้แล้วลองใหม่', 'Edit and try again')}</button></div>` : ''}`;
  } else if (el.dataset.st !== v.status) {
    el.dataset.st = v.status; el.innerHTML = `<div class="vid-wait vid-dots"><span class="st-dots" aria-hidden="true"></span><p><b>${v.status === 'queued' ? L4('รอคิว', 'In line') : L4('กำลังสร้าง', 'Making it')}</b> <span data-vt="${v.created_at}">${vidAgo(v.created_at)}</span> · ${v.mins ? L4(`ปกติราว ${v.mins} นาที`, `usually about ${v.mins} min`) : img ? L4('ปกติไม่เกิน 2 นาที', 'usually under 2 min') : L4('ปกติ 1 ถึง 5 นาที', 'usually 1 to 5 min')}</p><small>${facts} · ${used}</small></div>`;
  }
  el.onclick = e => { const k = e.target.closest('[data-mk]')?.dataset.mk; if (k) enterMedia(k === 'clip' || !img ? 'video' : 'image', v, k === 'clip'); };
}
setInterval(() => { for (const e of document.querySelectorAll('.vid-card [data-vt]')) e.textContent = vidAgo(+e.dataset.vt); }, 1000);
setInterval(() => { if (document.querySelector('.vid-card[data-vid]:not([data-ok])') && document.visibilityState === 'visible') vidPoll(); }, 10000);
new MutationObserver(() => { if (document.querySelector('.adult-card:not([data-ok]):not([data-init])')) adultInit(); const el = document.querySelector('.vid-card[data-vid]:not([data-ok]):not([data-seen])'); if (el) { document.querySelectorAll('.vid-card:not([data-seen])').forEach(x => x.dataset.seen = '1'); setTimeout(vidPoll, 300); } }).observe(document.documentElement, { childList: true, subtree: true });

// แอปมือถือ (Capacitor): โหลดโค้ดเฉพาะแอป (ล็อกอินผ่านเบราว์เซอร์ของเครื่อง, บันทึกไฟล์, ปุ่มย้อนกลับ, ไมค์, ชวนอัปเดต)
if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) document.head.append(Object.assign(document.createElement('script'), { src: '/native.js' }));
