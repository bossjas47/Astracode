// อัปเดตที่ประกาศให้ลูกค้า (กติกาของเจ้าของ 28 ธ.ค. 2569: มีอัปเดตเมื่อไรต้องบอกลูกค้าพร้อมเลขเวอร์ชันและรายละเอียด)
// เพิ่มรายการบนสุดใน commit เดียวกับงานที่ปล่อย ประกาศจึงขึ้นพร้อมของจริงเสมอ · ใช้ชุดเดียวกันทุกที่:
//   หน้าต่างบนเว็บและแอปคอม (app.js: updateNote → updates-ui.js) · แผ่นในแอปมือถือ (app/src/ui/Updates.tsx) · กระดิ่ง · หน้า /blog?c=1
// วิธีเขียน: เฉพาะสิ่งที่ลูกค้าเห็นหรือใช้ได้แล้ว ภาษากึ่งทางการ ไม่เกิน 6 ข้อ · ไม่มีชื่อผู้ให้บริการ ต้นทุน หรือตัวเลขการใช้งานของลูกค้า
// ปล่อยหลายรอบในวันเดียว = เติมข้อในเวอร์ชันของวันนั้น ไม่ขึ้นเลขใหม่ (คนที่ปิดไปแล้วไม่โดนซ้ำ) · at = เวลาที่ขึ้นเว็บจริงโดยประมาณ ห้ามเป็นอนาคต
// หน้าต่างประกาศ (public/updates-ui.js): ภาพด้านบน = art (ชื่อการ์ดใน TILE สามแถว) · h = หัวข้อที่อ่านต่อจาก "Kyber 1.1" · s = หนึ่งบรรทัด · hi = จุดเด่นพอดี 3 ข้อ (สั้นพอให้จบในบรรทัดเดียวบนมือถือ) · go = งานที่กดแล้วลองได้ทันที
//   go: say = ข้อความที่ไปรอในช่องพิมพ์ของแชต (file = ต้องแนบไฟล์ก่อนส่ง, tool = เครื่องมือที่ข้อความนี้ต้องปลุกได้ เทสต์ตรวจให้) หรือ href = เปิดหน้านั้น
//   แก้ art แล้วรัน node tools/updateart.mjs เพื่อถ่ายภาพเดียวกันให้แอปมือถือ (public/img/up/)
/** @typedef {{ th: string, en: string }} Txt
 *  @type {{ v: string, at: number, t: Txt, d: Txt[], h: Txt, s: Txt, art: string[][], hi: (Txt & { i: string })[], go: { t: Txt, l: (Txt & { i: string, say?: Txt, file?: string, tool?: string, href?: string })[] }[] }[]} ใหม่สุดก่อน */
export const UPDATES = [
  { v: '1.1', at: Date.parse('2026-12-28T07:42:00+07:00'),
    t: { th: 'เครื่องมืองานเอกสาร 14 อย่าง เครื่องมือเขียนโค้ดใหม่ และแอป Android รุ่นทดลอง', en: '14 tools for office work, new coding tools, and an Android app in beta' },
    h: { th: 'ทำงานเอกสารให้คุณได้แล้ว', en: 'does your office work' },
    s: { th: 'แนบไฟล์ในแชตแล้วบอกว่าอยากได้อะไร Kyber แก้ให้แล้วส่งไฟล์กลับมาใช้ต่อได้เลย', en: 'Attach a file in Chat, say what you need, and get the finished file back.' },
    art: [['pdf', 'bill', 'rota', 'quiz'], ['dash', 'word', 'refs', 'cells'], ['gaps', 'app', 'up', 'slide']],
    hi: [
      { i: 'dash', th: 'ทำแดชบอร์ดที่กดกรองได้จาก Excel', en: 'Dashboards from your Excel files' },
      { i: 'pen', th: 'แก้ Word แล้วให้คุณกดรับทีละจุด', en: 'Word edits you accept one by one' },
      { i: 'code', th: 'หาโค้ดที่ยังไม่มีเทสต์และแพ็กเกจที่เก่า', en: 'Spots untested code, old packages' },
    ],
    go: [
      { t: { th: 'แนบไฟล์แล้วส่งได้เลย', en: 'Attach a file and send' }, l: [
        { i: 'dash', th: 'ทำแดชบอร์ดจาก Excel', en: 'Dashboard from an Excel file', file: '.xlsx', tool: 'make_dashboard', say: { th: 'ทำแดชบอร์ดจากไฟล์ Excel ที่แนบ ให้แตะกราฟแล้วกรองข้อมูลได้ และบอกตัวเลขที่ผิดปกติ', en: 'Make a dashboard from the attached Excel file. Let me tap a chart to filter it, and point out unusual numbers.' } },
        { i: 'sheet', th: 'ตรวจสูตรและตัวเลขใน Excel', en: 'Check formulas and numbers in Excel', file: '.xlsx', tool: 'check_sheet', say: { th: 'ตรวจไฟล์ Excel ที่แนบ หาสูตรที่ผิด แถวที่ตกหล่นจากยอดรวม และข้อมูลซ้ำ', en: 'Check the attached Excel file for wrong formulas, rows left out of the totals, and duplicates.' } },
        { i: 'pen', th: 'แก้ Word แบบติดตามการแก้ไข', en: 'Edit Word with tracked changes', file: '.docx', tool: 'edit_word', say: { th: 'ตรวจทานไฟล์ Word ที่แนบ แก้คำผิดและประโยคที่อ่านยาก โดยทำเป็นการติดตามการแก้ไข', en: 'Review the attached Word file. Fix mistakes and hard-to-read sentences as tracked changes.' } },
        { i: 'lock', th: 'ลบข้อมูลส่วนตัวออกจาก PDF', en: 'Remove personal details from a PDF', file: '.pdf', tool: 'pdf_kit', say: { th: 'ลบเลขบัตรประชาชน เบอร์โทร และที่อยู่ออกจากไฟล์ PDF ที่แนบ แล้วส่งไฟล์ใหม่กลับมา', en: 'Remove ID numbers, phone numbers and addresses from the attached PDF, then send me the new file.' } },
        { i: 'filetext', th: 'กรอกแบบฟอร์มลงในไฟล์เดิม', en: 'Fill in a form', file: '.pdf, .docx', tool: 'fill_form', say: { th: 'กรอกแบบฟอร์มที่แนบ ข้อมูลไหนยังขาดให้ถามฉันก่อน', en: 'Fill in the attached form. Ask me first for anything that is missing.' } },
        { i: 'compare', th: 'เทียบเอกสารสองฉบับ', en: 'Compare two documents', file: '.docx, .pdf', tool: 'compare_docs', say: { th: 'เทียบเอกสารสองฉบับที่แนบ บอกว่าข้อไหนเปลี่ยนไปและตัวเลขไหนต่างกัน', en: 'Compare the two attached documents and list the clauses and numbers that changed.' } },
        { i: 'monitor', th: 'ตรวจสไลด์ก่อนนำเสนอ', en: 'Check slides before you present', file: '.pptx', tool: 'check_slides', say: { th: 'ตรวจสไลด์ที่แนบทุกหน้า หาตัวหนังสือล้นและรูปที่ทับกัน แล้วแก้ให้', en: 'Check every slide in the attached deck for text that overflows and pictures that overlap, then fix them.' } },
        { i: 'image', th: 'ทำรูปสินค้าพื้นขาว', en: 'Product photos on white', file: '.jpg, .png', tool: 'product_photo', say: { th: 'ลบพื้นหลังรูปสินค้าที่แนบ ทำเป็นพื้นขาว ขนาดสำหรับลงขายออนไลน์', en: 'Remove the background from the attached product photos and put them on white, sized for online shops.' } },
        { i: 'book', th: 'ติวสอบจากไฟล์เรียน', en: 'Study from your own files', file: '.pdf', tool: 'quiz', say: { th: 'ออกข้อสอบจากไฟล์เรียนที่แนบ 10 ข้อ แล้วตรวจให้ฉันทีละข้อ', en: 'Make a 10-question quiz from the attached study file and mark my answers.' } },
      ] },
      { t: { th: 'พิมพ์สั่งได้เลย', en: 'Just ask' }, l: [
        { i: 'bank', th: 'ออกใบเสนอราคาหรือใบเสร็จ', en: 'Quotation or receipt', tool: 'make_bill', say: { th: 'ออกใบเสนอราคาให้ลูกค้า ข้อมูลไหนยังขาดให้ถามฉันก่อน', en: 'Make a quotation for my customer. Ask me first for anything that is missing.' } },
        { i: 'check', th: 'ตรวจบรรณานุกรม จัดเป็น APA', en: 'Check a reference list, APA style', tool: 'check_refs', say: { th: 'ตรวจบรรณานุกรมข้างล่างนี้ว่างานแต่ละชิ้นมีอยู่จริงไหม แล้วจัดเป็นรูปแบบ APA\n\n', en: 'Check that each work in this reference list exists, then put the list in APA style.\n\n' } },
        { i: 'users', th: 'จัดตารางเวร', en: 'Plan a rota', tool: 'make_schedule', say: { th: 'จัดตารางเวรเดือนหน้าให้ทีมของฉัน ถามจำนวนคน กะ และเงื่อนไขก่อนเริ่ม', en: 'Plan next month\u2019s shifts for my team. Ask me about the people, the shifts and the conditions first.' } },
        { i: 'wallet', th: 'คำนวณภาษีหรือค่าผ่อน', en: 'Thai income tax or a loan', tool: 'thai_money', say: { th: 'คำนวณภาษีเงินได้บุคคลธรรมดาของปีนี้ให้หน่อย ถามรายได้กับค่าลดหย่อนก่อน', en: 'Work out my Thai personal income tax for this year. Ask me about my income and deductions first.' } },
        { i: 'shield', th: 'ค้นตัวบทกฎหมายไทย', en: 'Look up a Thai law', tool: 'thai_law', say: { th: 'กฎหมายว่าอย่างไรเรื่องเงินประกันห้องเช่าที่เจ้าของไม่ยอมคืน ขอมาตราที่เกี่ยวข้อง', en: 'What does Thai law say when a landlord keeps the deposit? Show me the sections.' } },
      ] },
      { t: { th: 'ในคอมและมือถือ', en: 'On your computer and phone' }, l: [
        { i: 'terminal', th: 'หาโค้ดที่ไม่มีเทสต์ อัปเกรดแพ็กเกจ', en: 'Untested code, package upgrades', href: '/coding' },
        { i: 'smartphone', th: 'ลองแอป Android ตัวใหม่', en: 'Try the new Android app', href: '/download/android-beta' },
      ] },
    ],
    d: [
      { th: 'แนบไฟล์ในแชตแล้วให้ AI ตรวจ Excel ตรวจสไลด์ เทียบเอกสารสองฉบับ หรือกรอกแบบฟอร์ม PDF และ Word ลงในไฟล์เดิม', en: 'Attach a file in Chat and ask the AI to check an Excel file or slides, compare two documents, or fill in a PDF or Word form.' },
      { th: 'แก้ Word แบบติดตามการแก้ไขให้กดรับทีละจุด และรวม แยก ลดขนาด หรือลบเลขบัตร เบอร์โทร และที่อยู่ออกจาก PDF ก่อนส่งต่อ', en: 'Edit Word files with tracked changes you accept one by one. Merge, split or shrink PDFs, or remove ID numbers, phone numbers and addresses from them.' },
      { th: 'ทำแดชบอร์ดจาก Excel ที่แตะกราฟแล้วกรองข้อมูลได้ และตรวจบรรณานุกรมว่างานที่อ้างมีอยู่จริง พร้อมจัดเป็นรูปแบบ APA', en: 'Turn an Excel file into a dashboard that filters when you tap a chart, and check that the works in a reference list exist, then get them in APA style.' },
      { th: 'ออกใบเสนอราคาและใบเสร็จ ลบพื้นหลังรูปสินค้า จัดตารางเวร คำนวณภาษีและค่าผ่อน ค้นตัวบทกฎหมายไทย และติวสอบจากไฟล์เรียน', en: 'Make quotations and receipts, clean up product photos, plan a rota, work out Thai tax and loans, look up Thai laws, and study from your own files.' },
      { th: 'ในแอปคอมและโปรแกรมเขียนโค้ดที่ต่อกับ Kyber: หาโค้ดที่ยังไม่มีเทสต์ และอัปเกรดแพ็กเกจทีละตัว ตัวที่ทำให้พังจะถอยกลับพร้อมบอกสาเหตุ', en: 'In the desktop app and coding programs connected to Kyber: find code no test covers, and upgrade packages one at a time, rolling back any that break.' },
      { th: 'แอป Android ตัวใหม่เปิดให้ทดลองแล้ว ดาวน์โหลดได้จากหน้าแรกของเว็บ', en: 'The new Android app is open for testing. Download it from the home page.' },
    ] },
];
const num = v => String(v).split('.').map(Number), newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const KEEP = 30 * 864e5, seenOf = u => { try { return String(JSON.parse(u.prefs || '{}').upd || ''); } catch { return ''; } };
/** อัปเดตที่บัญชีนี้ยังไม่เห็น: ใหม่กว่าวันสมัคร ไม่เกิน 30 วัน ไม่เกิน 3 เวอร์ชัน */
export const unseenUpdates = (u, now = Date.now(), list = UPDATES) => { const seen = seenOf(u); return list.filter(x => x.at > u.created_at && x.at > now - KEEP && (!seen || newer(x.v, seen))).slice(0, 3).map(({ v, at, t, d }) => ({ v, at, t, d })); }; // เท่าที่แอปมือถือรุ่นแรกอ่านเป็น ส่วนที่เหลือหน้าต่างดึงจาก /api/updates
/** อัปเดตสำหรับกระดิ่ง (th/en ในรายการเดียว) */
export const updateNotices = (u, now = Date.now(), list = UPDATES) => list.filter(x => x.at > u.created_at && x.at > now - KEEP).slice(0, 5).map(x => ({ t: x.at, kind: 'update', text: `อัปเดต Kyber ${x.v}: ${x.t.th}`, en: `Kyber ${x.v} update: ${x.t.en}`, href: '/blog?c=1', v: x.v }));
/** จำว่าบัญชีนี้เห็นถึงเวอร์ชันไหนแล้ว (ใน users.prefs) · รับเฉพาะเวอร์ชันที่มีจริง และไม่ถอยกลับ */
export async function sawUpdate(env, u, v, list = UPDATES) {
  if (!list.some(x => x.v === v)) return false; const seen = seenOf(u); if (seen && !newer(v, seen)) return true;
  await env.DB.prepare("UPDATE users SET prefs=json_set(CASE WHEN json_valid(prefs) THEN prefs ELSE '{}' END,'$.upd',?) WHERE id=?").bind(v, u.id).run(); return true;
}
/** ผู้ใช้แก้สไตล์คำตอบ: เขียน prefs ทับทั้งก้อน จึงต้องพกเวอร์ชันที่เห็นแล้วไปด้วย */
export const keepSeen = (u, p) => { const v = seenOf(u); return v ? { ...p, upd: v } : p; };
