// อัปเดตที่ประกาศให้ลูกค้า (กติกาของเจ้าของ 28 ธ.ค. 2569: มีอัปเดตเมื่อไรต้องบอกลูกค้าพร้อมเลขเวอร์ชันและรายละเอียด)
// เพิ่มรายการบนสุดใน commit เดียวกับงานที่ปล่อย ประกาศจึงขึ้นพร้อมของจริงเสมอ · ใช้ชุดเดียวกันทุกที่:
//   หน้าต่างบนเว็บและแอปคอม (app.js: updateNote) · แผ่นในแอปมือถือ (app/src/ui/Updates.tsx) · กระดิ่ง · หน้า /blog?c=1
// วิธีเขียน: เฉพาะสิ่งที่ลูกค้าเห็นหรือใช้ได้แล้ว ภาษากึ่งทางการ ไม่เกิน 6 ข้อ · ไม่มีชื่อผู้ให้บริการ ต้นทุน หรือตัวเลขการใช้งานของลูกค้า
// ปล่อยหลายรอบในวันเดียว = เติมข้อในเวอร์ชันของวันนั้น ไม่ขึ้นเลขใหม่ (คนที่ปิดไปแล้วไม่โดนซ้ำ) · at = เวลาที่ขึ้นเว็บจริงโดยประมาณ ห้ามเป็นอนาคต
/** @type {{ v: string, at: number, t: { th: string, en: string }, d: { th: string, en: string }[] }[]} ใหม่สุดก่อน */
export const UPDATES = [
  { v: '1.1', at: Date.parse('2026-12-28T07:42:00+07:00'),
    t: { th: 'เครื่องมืองานเอกสาร 12 อย่าง และแอป Android รุ่นทดลอง', en: '12 tools for office work, and a new Android app in beta' },
    d: [
      { th: 'แนบไฟล์ในแชตแล้วให้ AI ตรวจ Excel ตรวจสไลด์ เทียบเอกสารสองฉบับ หรือกรอกแบบฟอร์ม PDF และ Word ลงในไฟล์เดิม', en: 'Attach a file in Chat and ask the AI to check an Excel file or slides, compare two documents, or fill in a PDF or Word form.' },
      { th: 'ให้ AI แก้หรือตรวจทานไฟล์ Word โดยทำเป็นการติดตามการแก้ไข เปิดใน Word แล้วกดรับหรือไม่รับได้ทีละจุด', en: 'Have the AI edit or review a Word file with tracked changes. Open it in Word and accept or reject each one.' },
      { th: 'รวม แยก จัดหน้า และลดขนาด PDF หรือลบเลขบัตร เบอร์โทร และที่อยู่ออกจากไฟล์จริงก่อนส่งต่อ', en: 'Merge, split, reorder and shrink PDF files, or remove ID numbers, phone numbers and addresses from a file before you send it on.' },
      { th: 'ออกใบเสนอราคา ใบแจ้งหนี้ และใบเสร็จ ลบพื้นหลังรูปสินค้า และจัดตารางเวรตามเงื่อนไข', en: 'Make quotations, invoices and receipts, remove the background of product photos, and plan a rota that meets your rules.' },
      { th: 'คำนวณภาษีบุคคล ค่าผ่อนบ้านและรถ ค้นตัวบทกฎหมายไทย และติวสอบจากไฟล์เรียน', en: 'Work out Thai income tax and loan payments, look up the text of Thai laws, and study for exams from your own files.' },
      { th: 'แอป Android ตัวใหม่เปิดให้ทดลองแล้ว ดาวน์โหลดได้จากหน้าแรกของเว็บ', en: 'The new Android app is open for testing. Download it from the home page.' },
    ] },
];
const num = v => String(v).split('.').map(Number), newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const KEEP = 30 * 864e5, seenOf = u => { try { return String(JSON.parse(u.prefs || '{}').upd || ''); } catch { return ''; } };
/** อัปเดตที่บัญชีนี้ยังไม่เห็น: ใหม่กว่าวันสมัคร ไม่เกิน 30 วัน ไม่เกิน 3 เวอร์ชัน */
export const unseenUpdates = (u, now = Date.now(), list = UPDATES) => { const seen = seenOf(u); return list.filter(x => x.at > u.created_at && x.at > now - KEEP && (!seen || newer(x.v, seen))).slice(0, 3); };
/** อัปเดตสำหรับกระดิ่ง (th/en ในรายการเดียว) */
export const updateNotices = (u, now = Date.now(), list = UPDATES) => list.filter(x => x.at > u.created_at && x.at > now - KEEP).slice(0, 5).map(x => ({ t: x.at, kind: 'update', text: `อัปเดต Kyber ${x.v}: ${x.t.th}`, en: `Kyber ${x.v} update: ${x.t.en}`, href: '/blog?c=1' }));
/** จำว่าบัญชีนี้เห็นถึงเวอร์ชันไหนแล้ว (ใน users.prefs) · รับเฉพาะเวอร์ชันที่มีจริง และไม่ถอยกลับ */
export async function sawUpdate(env, u, v, list = UPDATES) {
  if (!list.some(x => x.v === v)) return false; const seen = seenOf(u); if (seen && !newer(v, seen)) return true;
  await env.DB.prepare("UPDATE users SET prefs=json_set(CASE WHEN json_valid(prefs) THEN prefs ELSE '{}' END,'$.upd',?) WHERE id=?").bind(v, u.id).run(); return true;
}
/** ผู้ใช้แก้สไตล์คำตอบ: เขียน prefs ทับทั้งก้อน จึงต้องพกเวอร์ชันที่เห็นแล้วไปด้วย */
export const keepSeen = (u, p) => { const v = seenOf(u); return v ? { ...p, upd: v } : p; };
