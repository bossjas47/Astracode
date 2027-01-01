// ขั้นตอนที่ AI ทำระหว่างตอบ (src/steps.js ส่งมาสดและเก็บไว้กับคำตอบ): เส้นเวลาในช่องความคิด ใช้ทั้งแชตและ Code
// ระหว่างทำ: เห็นขั้นล่าสุดในคำตอบ · ทำเสร็จ: ยุบเหลือบรรทัดเดียว · แตะ = แผ่นเส้นเวลาทั้งหมด แตะซ้ำที่ขั้นไหน = คำสั่งที่ AI ส่งและผลที่ได้
const WK_K = { // ชนิด: [ไอคอน, กำลังทำ, ทำแล้ว, doing, done, นับในบรรทัดสรุป, count]
  think: ['', 'กำลังคิด', 'คิด', 'Thinking', 'Thought'],
  words: ['search', 'กำลังเลือกคำค้น', 'เลือกคำค้น', 'Choosing search words', 'Chose search words'],
  search: ['globe', 'กำลังค้นเว็บ', 'ค้นเว็บ', 'Searching the web', 'Searched the web', 'ค้นเว็บ # ครั้ง', '# web searches'],
  open: ['web', 'กำลังเปิดหน้าเว็บ', 'อ่านหน้าเว็บ', 'Opening a page', 'Read a page', 'อ่านเว็บ # หน้า', 'read # pages'],
  read: ['filetext', 'กำลังอ่านไฟล์', 'อ่านไฟล์', 'Reading a file', 'Read a file', 'อ่าน # ไฟล์', 'read # files'],
  list: ['folder', 'กำลังดูรายการไฟล์', 'ดูรายการไฟล์', 'Listing files', 'Listed files'],
  find: ['search', 'กำลังค้นในไฟล์', 'ค้นในไฟล์', 'Searching files', 'Searched files', 'ค้นในไฟล์ # ครั้ง', '# file searches'],
  edit: ['pen', 'กำลังแก้ไฟล์', 'แก้ไฟล์', 'Editing a file', 'Edited a file', 'แก้ไฟล์ # จุด', '# edits'],
  write: ['filecode', 'กำลังเขียนไฟล์', 'เขียนไฟล์', 'Writing a file', 'Wrote a file', 'เขียน # ไฟล์', 'wrote # files'],
  del: ['trash', 'กำลังลบไฟล์', 'ลบไฟล์', 'Deleting a file', 'Deleted a file'],
  page: ['layers', 'กำลังทำชิ้นงาน', 'ทำชิ้นงาน', 'Making the piece', 'Made the piece'],
  file: ['download', 'กำลังสร้างไฟล์', 'สร้างไฟล์', 'Creating a file', 'Created a file'],
  python: ['py', 'กำลังเขียนโค้ด Python', 'เขียนโค้ด Python', 'Writing Python', 'Wrote Python'],
  image: ['image', 'กำลังสร้างรูป', 'สร้างรูป', 'Making a picture', 'Made a picture'],
  video: ['play', 'กำลังสร้างวิดีโอ', 'สร้างวิดีโอ', 'Making a video', 'Made a video'],
  recipe: ['bulb', 'กำลังดูวิธีที่เคยใช้ได้ผล', 'ดูวิธีที่เคยใช้ได้ผล', 'Looking up what worked before', 'Looked up what worked before'], keep: ['bulb', 'กำลังเก็บวิธีแก้ไว้ใช้ครั้งหน้า', 'เก็บวิธีแก้ไว้ใช้ครั้งหน้า', 'Keeping how it was solved', 'Kept how it was solved'],
  mem: ['star', 'กำลังจำ', 'จำไว้', 'Remembering', 'Remembered'],
  chats: ['msg', 'กำลังค้นแชตเก่า', 'ค้นแชตเก่า', 'Searching earlier chats', 'Searched earlier chats'],
  tool: ['wrench', 'กำลังสร้างเครื่องมือ', 'สร้างเครื่องมือ', 'Building a tool', 'Built a tool'],
  bg: ['layers', 'กำลังส่งงานไปทำเบื้องหลัง', 'งานเบื้องหลัง', 'Starting background work', 'Background work'],
  app: ['server', 'กำลังใช้แอป', 'ใช้แอป', 'Using an app', 'Used an app', 'ใช้แอป # ครั้ง', 'used apps # times'],
  test: ['monitor', 'กำลังเปิดหน้าเว็บหาจุดผิด', 'เปิดหน้าเว็บหาจุดผิด', 'Opening the page to look for errors', 'Opened the page to look for errors'],
  try: ['play', 'กำลังลองรันโปรแกรม', 'ลองรันโปรแกรม', 'Trying the program', 'Tried the program'],
  check: ['check', 'กำลังอ่านทวนโค้ด', 'อ่านทวนโค้ด', 'Reading the code again', 'Read the code again'],
  plan: ['bulb', 'กำลังวางแผน', 'วางแผน', 'Planning', 'Planned'],
  ask: ['users', 'กำลังถามหลายโมเดลพร้อมกัน', 'ถามหลายโมเดลพร้อมกัน', 'Asking several models', 'Asked several models'],
  swap: ['refresh', 'กำลังเปลี่ยนโมเดล', 'โมเดลหลักขัดข้อง เปลี่ยนไปใช้', 'Changing the model', 'The model failed, changed to'],
  pen: ['refresh', 'กำลังให้รุ่นที่เขียนไวรับช่วง', 'โมเดลคิดนานเกินเวลา ให้เขียนจากที่คิดไว้โดย', 'Handing over to a quicker model', 'The model thought too long, answer written from its notes by'],
  guard: ['shield', 'กำลังกันข้อความที่สั่ง AI', 'กันข้อความที่สั่ง AI จาก', 'Blocking a text that gives orders to the AI', 'Blocked orders to the AI in a text from', 'กันข้อความที่สั่ง AI # ครั้ง', 'blocked orders to the AI # times'],
  adv: ['bulb', 'กำลังถามที่ปรึกษา', 'ถามที่ปรึกษา', 'Asking the advisor', 'Asked the advisor', 'ถามที่ปรึกษา # ครั้ง', 'asked the advisor # times'],
  chk: ['shield', 'กำลังตรวจงาน', 'ตรวจงาน', 'Checking the work', 'Checked the work', 'ตรวจงาน # ครั้ง', 'checked the work # times'],
  mend: ['pen', 'กำลังแก้จุดที่ตรวจเจอ', 'แก้จุดที่ตรวจเจอ', 'Fixing what the check found', 'Fixed what the check found'],
  see: ['monitor', 'กำลังเปิดเว็บดูหน้าจอจริง', 'เปิดเว็บดูหน้าจอจริง', 'Opening the site to look at it', 'Looked at the site', 'เปิดดูเว็บ # หน้า', 'looked at # pages'],
  pkg: ['layers', 'กำลังเช็กแพ็กเกจ', 'เช็กแพ็กเกจ', 'Checking packages', 'Checked packages', 'เช็กแพ็กเกจ # ครั้ง', 'checked packages # times'],
  fix: ['search', 'กำลังหาวิธีแก้ error นี้', 'หาวิธีแก้ error', 'Looking up this error', 'Looked up the error', 'หาวิธีแก้ # ครั้ง', 'looked up # errors'],
  docs: ['filetext', 'กำลังเปิดคู่มือของรุ่นที่ใช้', 'อ่านคู่มือตรงรุ่น', 'Reading the docs for this version', 'Read the docs for this version', 'อ่านคู่มือ # ครั้ง', 'read docs # times'],
  use: ['monitor', 'กำลังลองใช้หน้าเว็บ', 'ลองใช้หน้าเว็บ', 'Trying the page', 'Tried the page', 'ลองใช้หน้าเว็บ # รอบ', 'tried the page # times'],
  rule: ['image', 'กำลังวัดตำแหน่งกับขนาดจากรูป', 'วัดตำแหน่งกับขนาดจากรูป', 'Measuring your picture', 'Measured your picture', 'วัดรูป # ครั้ง', 'measured # pictures'],
  many: ['layers', 'กำลังค้นหลายอย่างในครั้งเดียว', 'ค้นหลายอย่างในครั้งเดียว', 'Looking up many things at once', 'Looked up many things at once', 'ค้นหลายอย่างพร้อมกัน # รอบ', 'many look-ups at once # times'],
  helper: ['users', 'กำลังเรียกผู้ช่วย', 'แบ่งงานให้ผู้ช่วย', 'Starting a helper', 'Gave a part to a helper', 'ผู้ช่วย # คน', '# helpers'],
  match: ['image', 'กำลังเทียบกับรูปต้นแบบ', 'เทียบกับรูปต้นแบบ', 'Comparing with your picture', 'Compared with your picture', 'เทียบกับรูป # รอบ', 'compared # times'],
  sec: ['shield', 'กำลังตรวจความปลอดภัยของโค้ด', 'ตรวจความปลอดภัยของโค้ด', 'Checking the code for security', 'Checked the code for security', 'ตรวจความปลอดภัย # รอบ', 'checked security # times'],
  map: ['folder', 'กำลังดูแผนที่โค้ด', 'ดูแผนที่โค้ด', 'Looking at the code map', 'Looked at the code map', 'ดูแผนที่โค้ด # ครั้ง', 'used the code map # times'],
  all: ['pen', 'กำลังเปลี่ยนทั้งโปรเจกต์', 'เปลี่ยนทั้งโปรเจกต์', 'Changing the whole project', 'Changed the whole project', 'เปลี่ยนทั้งโปรเจกต์ # ครั้ง', '# project-wide changes'],
  tests: ['check', 'กำลังเลือกเทสต์ที่เกี่ยว', 'เลือกเทสต์ที่เกี่ยว', 'Choosing the tests of this change', 'Chose the tests of this change', 'รันเทสต์ที่เกี่ยว # รอบ', 'ran the related tests # times'],
  api: ['server', 'กำลังลองยิง API', 'ลองยิง API', 'Calling the API', 'Called the API', 'ลองยิง API # รอบ', 'tried the API # times'],
  sql: ['server', 'กำลังลอง SQL บนฐานข้อมูลจำลอง', 'ลอง SQL บนฐานข้อมูลจำลอง', 'Trying the SQL on a test database', 'Tried the SQL on a test database', 'ลอง SQL # รอบ', 'tried SQL # times'],
  pics: ['image', 'กำลังถ่ายทุกหน้าเทียบก่อนและหลังแก้', 'เทียบทุกหน้าก่อนและหลังแก้', 'Comparing every page before and after', 'Compared every page before and after', 'เทียบทุกหน้า # รอบ', 'compared every page # times'],
  speed: ['clock', 'กำลังวัดความเร็วเว็บ', 'วัดความเร็วเว็บ', 'Measuring the page speed', 'Measured the page speed', 'วัดความเร็ว # รอบ', 'measured speed # times'],
  errs: ['monitor', 'กำลังดูบั๊กจากคนใช้จริง', 'ดูบั๊กจากคนใช้จริง', 'Reading errors from real visitors', 'Read errors from real visitors'],
  style: ['palette', 'กำลังวัดสไตล์ของ', 'ดึงสไตล์จาก', 'Measuring the style of', 'Took the style of', 'ดึงสไตล์ # เว็บ', 'took the style of # sites'],
  scene: ['cube', 'กำลังตรวจฉาก 3 มิติ', 'ตรวจฉาก 3 มิติ', 'Checking the 3D scene', 'Checked the 3D scene', 'ตรวจฉาก 3 มิติ # รอบ', 'checked the 3D scene # times'],
  lib3d: ['cube', 'กำลังหาโมเดล 3 มิติ', 'หาโมเดล 3 มิติ', 'Looking for 3D models', 'Looked for 3D models', 'หาโมเดล 3 มิติ # ครั้ง', 'looked for 3D models # times'],
  glb: ['cube', 'กำลังย่อโมเดล', 'ย่อโมเดล', 'Shrinking the model', 'Shrank the model'],
  print3d: ['cube', 'กำลังทำไฟล์พิมพ์ 3 มิติ', 'ทำไฟล์พิมพ์ 3 มิติ', 'Making the file for 3D printing', 'Made the file for 3D printing'],
  make3d: ['cube', 'กำลังสร้างโมเดล 3 มิติ', 'สร้างโมเดล 3 มิติ', 'Making a 3D model', 'Made a 3D model'],
  cite: ['check', 'กำลังเปิดลิงก์ที่อ้างเพื่อเช็กตัวเลข', 'เช็กแหล่งอ้างอิง', 'Opening the cited links to check them', 'Checked the sources', 'เช็กแหล่งอ้างอิง # รอบ', 'checked sources # times'],
  sheet: ['sheet', 'กำลังตรวจไฟล์ทีละช่อง', 'ตรวจไฟล์', 'Checking every cell', 'Checked the file', 'ตรวจไฟล์ # ครั้ง', 'checked files # times'],
  cmp: ['compare', 'กำลังเทียบเอกสารทีละข้อ', 'เทียบเอกสาร', 'Comparing the documents', 'Compared the documents', 'เทียบเอกสาร # ครั้ง', 'compared documents # times'],
  form: ['pen', 'กำลังกรอกแบบฟอร์ม', 'แบบฟอร์ม', 'Working on the form', 'Form', 'แบบฟอร์ม # รอบ', 'worked on the form # times'],
  bill: ['filetext', 'กำลังทำเอกสาร', 'ทำเอกสาร', 'Making the document', 'Made the document', 'ทำเอกสาร # ฉบับ', 'made # documents'],
  money: ['wallet', 'กำลังคำนวณ', 'คำนวณ', 'Calculating', 'Calculated', 'คำนวณ # ครั้ง', '# calculations'],
  law: ['bank', 'กำลังเปิดตัวบทกฎหมาย', 'อ่านกฎหมาย', 'Reading the law', 'Read the law', 'อ่านกฎหมาย # ครั้ง', 'read the law # times'],
  quiz: ['book', 'กำลังเตรียมคำถาม', 'ติวสอบ', 'Preparing questions', 'Study coach', 'ติวสอบ # รอบ', '# study rounds'],
  deck: ['layers', 'กำลังเปิดดูทุกสไลด์', 'ตรวจสไลด์', 'Looking at every slide', 'Checked the slides', 'ตรวจสไลด์ # ไฟล์', 'checked # decks'],
  word: ['pen', 'กำลังแก้ในไฟล์ Word', 'แก้ไฟล์ Word', 'Editing the Word file', 'Edited the Word file', 'แก้ไฟล์ Word # รอบ', 'edited the Word file # times'],
  dash: ['trend', 'กำลังทำแดชบอร์ด', 'ทำแดชบอร์ด', 'Building the dashboard', 'Built the dashboard', 'ทำแดชบอร์ด # รอบ', 'built dashboards # times'],
  refs: ['book', 'กำลังตรวจบรรณานุกรม', 'ตรวจบรรณานุกรม', 'Checking the references', 'Checked the references', 'ตรวจบรรณานุกรม # รอบ', 'checked references # times'],
  merge: ['copy', 'กำลังออกเอกสารทีละคน', 'ออกเอกสารตามรายชื่อ', 'Making a document for each person', 'Made a document for each person', 'ออกเอกสารตามรายชื่อ # รอบ', 'made documents from a list # times'],
  stats: ['trend', 'กำลังคำนวณสถิติแบบสอบถาม', 'คำนวณสถิติแบบสอบถาม', 'Computing the survey statistics', 'Computed the survey statistics', 'คำนวณสถิติแบบสอบถาม # รอบ', 'computed survey statistics # times'],
  join: ['sheet', 'กำลังรวมไฟล์ Excel', 'รวมไฟล์ Excel', 'Joining the spreadsheets', 'Joined the spreadsheets', 'รวมไฟล์ Excel # รอบ', 'joined spreadsheets # times'],
  thesis: ['book', 'กำลังเทียบเล่มกับคู่มือ', 'จัดเล่ม', 'Checking the book against the manual', 'Formatted the book', 'จัดเล่ม # รอบ', 'worked on the book # times'],
  stress: ['alert', 'กำลังลองหน้าเว็บตอนมีปัญหา', 'ลองหน้าเว็บตอนมีปัญหา', 'Trying the page when things go wrong', 'Tried the page when things go wrong', 'ลองหน้าเว็บตอนมีปัญหา # รอบ', 'tried the page with problems # times'],
  hook: ['inbox', 'กำลังเปิดกล่องรับ webhook', 'กล่องรับ webhook', 'Working on the webhook box', 'Webhook box', 'กล่องรับ webhook # ครั้ง', 'used the webhook box # times'],
  mig: ['server', 'กำลังซ้อมเปลี่ยนฐานข้อมูล', 'ซ้อมเปลี่ยนฐานข้อมูล', 'Rehearsing the database change', 'Rehearsed the database change', 'ซ้อมเปลี่ยนฐานข้อมูล # รอบ', 'rehearsed the database change # times'],
  manual: ['book', 'กำลังเรียกทุกเส้นทางเพื่อเขียนคู่มือ API', 'เขียนคู่มือ API', 'Calling every route for the API manual', 'Wrote the API manual', 'เขียนคู่มือ API # รอบ', 'wrote the API manual # times'],
  pdf: ['filetext', 'กำลังจัดการ PDF', 'จัดการ PDF', 'Working on the PDF', 'Worked on the PDF', 'จัดการ PDF # รอบ', 'worked on PDFs # times'],
  photo: ['image', 'กำลังลบพื้นหลังและจัดรูป', 'ทำรูปสินค้า', 'Cutting out the background', 'Product pictures', 'ทำรูปสินค้า # ชุด', '# sets of product pictures'],
  best: ['trend', 'กำลังคำนวณแผนที่คุ้มที่สุด', 'คำนวณแผนที่คุ้มที่สุด', 'Computing the best plan', 'Computed the best plan', 'คำนวณแผน # รอบ', 'computed the plan # times'],
  people: ['users', 'กำลังให้คน 8 แบบลองใช้เว็บ', 'ให้คนหลายแบบลองใช้เว็บ', 'Different people are trying the page', 'Different people tried the page', 'ให้คนหลายแบบลองใช้เว็บ # รอบ', 'different people tried the page # times'],
  rota: ['clock', 'กำลังหาตารางที่ผ่านทุกเงื่อนไข', 'จัดตาราง', 'Looking for a schedule that fits', 'Made the schedule', 'จัดตาราง # รอบ', 'made the schedule # times'],
  pass: ['refresh', 'กำลังเปลี่ยนโมเดล', 'ตัวกรองของโมเดลไม่รับคำขอนี้ เปลี่ยนไปใช้', 'Changing the model', "The model's filter declined this request, changed to"],
};
const WK_A = { path: ['ไฟล์', 'File'], filename: ['ไฟล์', 'File'], query: ['คำค้น', 'Search words'], url: ['ลิงก์', 'Link'], pattern: ['คำที่หา', 'Pattern'], glob: ['เฉพาะไฟล์', 'Files'], content: ['เนื้อหา', 'Content'], html: ['เนื้อหา', 'Content'], old_string: ['ข้อความเดิม', 'Before'], new_string: ['ข้อความใหม่', 'After'], replace_all: ['แทนทุกจุด', 'Replace all'], law: ['กฎหมาย', 'Law'], section: ['มาตรา', 'Section'], find: ['คำที่หา', 'Words'], old: ['ฉบับเดิม', 'Earlier version'], new: ['ฉบับใหม่', 'Later version'], form: ['แบบฟอร์ม', 'Form'], values: ['ค่าที่กรอก', 'Values'], data: ['ข้อมูล', 'Data'], kind: ['ชนิด', 'Kind'], items: ['รายการ', 'Items'], file_id: ['ไฟล์', 'File'], sheet: ['ชีต', 'Sheet'], subject: ['วิชา', 'Subject'], questions: ['คำถาม', 'Questions'], do: ['คำสั่ง', 'Action'], topic: ['เรื่อง', 'Topic'], answers: ['คำตอบ', 'Answers'], code: ['โค้ด', 'Code'], prompt: ['คำสั่ง', 'Prompt'], title: ['ชื่อ', 'Title'], text: ['ข้อความ', 'Text'], instructions: ['รายละเอียดงาน', 'Brief'], offset: ['เริ่มที่บรรทัด', 'From line'], from_line: ['เริ่มที่บรรทัด', 'From line'], to_line: ['ถึงบรรทัด', 'To line'], limit: ['จำนวนบรรทัด', 'Lines'], start: ['เริ่มที่ตัวอักษร', 'From character'], action: ['คำสั่ง', 'Action'], question: ['คำถาม', 'Question'], packages: ['แพ็กเกจ', 'Packages'], registry: ['แหล่ง', 'Registry'], device: ['ขนาดจอ', 'Screen'], files: ['ไฟล์ที่ให้อ่าน', 'Files to read'], error: ['ข้อความ error', 'Error text'], package: ['แพ็กเกจ', 'Package'], context: ['กำลังทำอะไรอยู่', 'What was being done'], from: ['ย้ายจากรุ่น', 'Moving from version'], steps: ['ขั้นที่ลองทำ', 'Steps tried'], picture: ['รูปที่เทียบ', 'Picture number'], picture_url: ['ลิงก์รูปที่เทียบ', 'Picture link'], part: ['เฉพาะส่วน', 'Only this part'], width: ['ความกว้างจอ', 'Screen width'] };
const WK_REG = new Map(); let WK_N = 0, WKS = null; // ข้อความที่มีขั้นตอนอยู่บนหน้า · แผ่นที่เปิดอยู่ { m, id, d, y }
const wkNo = m => { if (!m._wk) { m._wk = ++WK_N; if (WK_REG.size > 600) for (const k of [...WK_REG.keys()].slice(0, 300)) WK_REG.delete(k); } WK_REG.set(m._wk, m); return m._wk; };
/** ขั้นตอนของข้อความ (แปลงจาก JSON ที่โหลดมาครั้งแรก) · null = ไม่มี (คำตอบเก่า) */
function wkOf(m) {
  if (typeof m?.work === 'string') try { m.work = JSON.parse(m.work); } catch { m.work = null; }
  return Array.isArray(m?.work) && m.work.length ? m.work : null;
}
const wkPic = m => m.model === 'สร้างรูป' || (typeof me !== 'undefined' && me?.models?.find(x => x.name === m.model)?.provider === 'image');
/** ข้อความนี้แสดงแบบเส้นเวลาไหม · คำตอบที่เพิ่งเริ่มและยังไม่มีอะไรมาก็ใช่ */
const wkOn = m => !!wkOf(m) || !!(m.streaming && !m.agent && !m.cloud && !m.thinking && !m.content && !wkPic(m));
/** ขั้นตอนที่เซิร์ฟเวอร์ส่งมาสด: ขั้นเดิมส่งซ้ำพร้อมข้อมูลเพิ่ม */
function wkStep(m, s) {
  if (!Array.isArray(m.work)) m.work = []; const at = m.work.findIndex(x => x.id === s.id);
  if (at < 0) m.work.push(s); else Object.assign(m.work[at], s);
  m._w0 = Math.min(m._w0 ?? Infinity, Date.now() - s.at - (s.ms || 0)); // เวลาเริ่มของคำตอบ (ต่อสตรีมกลางทาง: ขั้นเก่ามาพร้อมกันหมด ใช้ค่าที่เร็วสุด)
}
const wkSec = ms => { const s = Math.round(ms / 1000); return s < 60 ? `${s} ${L4('วิ', 's')}` : `${Math.floor(s / 60)} ${L4('นาที', 'min')}${s % 60 ? ` ${s % 60} ${L4('วิ', 's')}` : ''}`; };
const wkThought = (m, s) => String(m.thinking || '').split('\u0001')[s.g] || '';
const wkWord = (s, run = s.st === 'run') => { const k = WK_K[s.k] || WK_K.app; if (s.k === 'app' && s.app) return run ? L4(`กำลังใช้ ${s.app}`, `Using ${s.app}`) : L4(`ใช้ ${s.app}`, `Used ${s.app}`); if (s.k === 'adv' && s.app) return run ? L4(`กำลังถาม ${s.app}`, `Asking ${s.app}`) : L4(`ถาม ${s.app}`, `Asked ${s.app}`); if (s.k === 'chk' && s.app) return run ? s.again ? L4(`${s.app} กำลังตรวจซ้ำ`, `${s.app} is checking again`) : L4(`${s.app} กำลังตรวจงาน`, `${s.app} is checking the work`) : s.again ? L4(`${s.app} ตรวจซ้ำ`, `${s.app} checked again`) : L4(`${s.app} ตรวจงาน`, `${s.app} checked the work`); return run ? L4(k[1], k[3]) : L4(k[2], k[4]); };
const wkTopic = (m, s) => (s.st === 'run' ? thinkTopic(wkThought(m, s)) : s.q || thinkTopic(wkThought(m, s))).replace(/[`*_#]/g, '');
/** บรรทัดรอง: เกิดอะไรขึ้นในขั้นนั้น */
function wkInfo(m, s) {
  const run = s.st === 'run', o = [];
  if (s.st === 'ask') o.push(L4('รอคุณอนุญาต', 'Waiting for your permission')); else if (s.st === 'off') o.push(L4('หยุดก่อนเสร็จ', 'Stopped before it finished'));
  if (s.k === 'search') { if (run) o.push(s.hosts?.length ? L4('กำลังเปิด', 'Opening') : L4('กำลังหาเว็บที่ตรงกับคำถาม', 'Looking for pages that match')); else if (s.st === 'bad') o.push(L4('ไม่เจอหน้าที่ตรงกับคำถาม', 'No page matched')); else if (s.st === 'ok') o.push(L4(`เจอ ${s.n} หน้า`, `${s.n} ${s.n === 1 ? 'page' : 'pages'}`)); }
  else if (s.k === 'test' && !run) o.push(s.n ? L4(`เจอจุดผิด ${s.n} จุด`, `${s.n} ${s.n === 1 ? 'error' : 'errors'} found`) : s.st === 'ok' ? L4('ไม่เจอจุดผิด', 'No errors') : '');
  else if (s.k === 'try' && !run && s.st !== 'off') o.push(!s.of ? L4('ลองรันไม่ได้ในรอบนี้', 'Could not run it this time') : s.n ? L4(`ทดสอบ ${s.of} กรณี ยังไม่ผ่าน ${s.n}`, `${s.of} cases tried, ${s.n} still failing`) : L4(`ทดสอบ ${s.of} กรณี ผ่านหมด`, `${s.of} cases tried, all passed`), s.fixed ? L4('แก้โค้ดในคำตอบให้แล้ว', 'Code in the answer corrected') : '');
  else if (s.k === 'adv' && !run) o.push(s.full ? L4('ถามครบจำนวนที่ตั้งไว้แล้ว โมเดลตัดสินใจเอง', 'All questions used, so the model decided alone') : s.st === 'bad' ? L4('ไม่ได้คำแนะนำ โมเดลทำต่อเอง', 'No advice this time, the model went on alone') : '', typeof advMoney === 'function' ? advMoney(s) : '');
  else if (s.k === 'chk' && !run && s.st !== 'off') o.push(s.st === 'bad' ? L4('ตรวจไม่สำเร็จ', 'The check did not work') : s.n ? L4(`พบ ${s.n} จุด`, `Found ${s.n} ${s.n === 1 ? 'fault' : 'faults'}`) : L4('ไม่พบจุดผิด', 'No faults found'), typeof advMoney === 'function' ? advMoney(s) : '');
  else if (s.k === 'mend' && s.st === 'ok') o.push(s.n ? L4(`แก้ ${s.n} แห่ง`, `${s.n} ${s.n === 1 ? 'place' : 'places'} changed`) : L4('ยังแก้ไม่ได้', 'Could not fix it'), s.app ? L4(`โดย ${s.app}`, `By ${s.app}`) : '', s.app && typeof advMoney === 'function' ? advMoney(s) : '');
  else if (s.k === 'see' && s.st === 'ok') o.push(s.n ? L4(`หน้านี้มีข้อผิดพลาด ${s.n} จุด`, `${s.n} ${s.n === 1 ? 'error' : 'errors'} on the page`) : '');
  else if (s.k === 'pkg' && s.st === 'ok') o.push(s.err ? L4(`เช็กไม่ได้ ${s.err} ตัว`, `${s.err} could not be checked`) : s.bad ? L4(`ต้องแก้ ${s.bad} ตัว`, `${s.bad} to fix`) : L4('ใช้ได้ทุกตัว', 'All good'));
  else if (s.k === 'map' && s.st === 'ok' && s.n != null) o.push(L4(`ใช้อยู่ ${s.n} จุด`, `used in ${s.n} ${s.n === 1 ? 'place' : 'places'}`));
  else if (s.k === 'all' && s.st === 'ok') o.push(L4(`แก้ ${s.n} ไฟล์`, `${s.n} ${s.n === 1 ? 'file' : 'files'} changed`));
  else if (s.k === 'tests' && s.st === 'ok') o.push(L4(`${s.n} ไฟล์`, `${s.n} ${s.n === 1 ? 'file' : 'files'}`));
  else if (s.k === 'api' && s.st === 'ok') o.push(s.n ? L4(`ยิง ${s.of} คำขอ เจอ ${s.n} จุดที่ต้องแก้`, `${s.of} requests, ${s.n} to fix`) : L4(`ตอบถูกครบ ${s.of} คำขอ`, `All ${s.of} answers are right`));
  else if (s.k === 'sql' && s.st === 'ok') o.push(s.n ? L4(`ลอง ${s.of} คำสั่ง เจอ ${s.n} จุดที่ต้องดู`, `${s.of} statements, ${s.n} to look at`) : L4(`ผ่านครบ ${s.of} คำสั่ง`, `All ${s.of} statements are fine`));
  else if (s.k === 'pics' && s.st === 'ok') o.push(!s.of ? L4('เก็บหน้าก่อนแก้ไว้แล้ว', 'Kept the pages from before') : s.n ? L4(`ดู ${s.of} หน้า เปลี่ยนโดยไม่ได้สั่ง ${s.n} หน้า`, `${s.of} pages, ${s.n} changed without being asked`) : L4(`ดู ${s.of} หน้า ไม่มีหน้าไหนเปลี่ยนโดยไม่ตั้งใจ`, `${s.of} pages, none changed by accident`));
  else if (s.k === 'speed' && s.st === 'ok') o.push(s.was ? L4(`เนื้อหาหลักขึ้นใน ${s.of} วินาที เดิม ${s.was}`, `Main content in ${s.of} s, was ${s.was}`) : L4(`เนื้อหาหลักขึ้นใน ${s.of} วินาที`, `Main content in ${s.of} s`), s.n ? L4(`มีจุดที่ทำให้ช้า ${s.n} จุด`, `${s.n} ${s.n === 1 ? 'thing slows' : 'things slow'} it down`) : '');
  else if (s.k === 'errs' && s.st === 'ok') o.push(s.n ? L4(`เจอ ${s.n} ปัญหา`, `${s.n} ${s.n === 1 ? 'problem' : 'problems'}`) : L4('ยังไม่มีปัญหา', 'No problems'));
  else if (s.k === 'style' && s.st === 'ok') o.push([s.font && L4(`ฟอนต์ ${s.font}`, `Font ${s.font}`), (s.cols || []).length && L4(`สี ${s.cols.join(' ')}`, `Colours ${s.cols.join(' ')}`)].filter(Boolean).join(' · '));
  else if (s.k === 'cite' && s.st !== 'run') o.push(s.st === 'bad' ? L4('เปิดแหล่งอ้างอิงไม่ได้', 'The sources could not be opened') : s.fx ? L4(`แก้ให้ตรงกับแหล่งแล้ว ${s.fx} จุด`, `${s.fx} corrected to match the source`) : '', s.n ? L4(`ยังไม่พบในแหล่ง ${s.n} จุด`, `${s.n} not found in the source`) : s.st === 'ok' && !s.fx ? L4(`ตัวเลข ${s.of} ตัวตรงกับแหล่งที่อ้าง`, `${s.of} numbers match the sources`) : '');
  else if (s.k === 'rule' && s.st === 'ok') o.push(L4(`กล่องสี ${s.n} ชิ้น ข้อความ ${s.of} บรรทัด`, `${s.n} shapes, ${s.of} lines of text`));
  else if (s.k === 'match' && s.st === 'ok') o.push(L4(`เหมือน ${s.n} จาก 100`, `${s.n} of 100 alike`));
  else if (s.k === 'use' && s.st === 'ok') o.push(s.halt ? L4(`ติดที่ขั้น ${s.halt} จาก ${s.of}`, `Stuck at step ${s.halt} of ${s.of}`) : s.held ? L4(`หยุดก่อนขั้น ${s.held} เพราะเป็นการจ่ายเงินหรือลบของจริง`, `Stopped before step ${s.held}: it pays or deletes for real`) : L4(`ผ่านครบ ${s.of} ขั้น`, `All ${s.of} steps worked`));
  else if (s.k === 'many' && !run && s.n) o.push(L4(`ค้นและเปิดดู ${s.n} ครั้ง`, `${s.n} ${s.n === 1 ? 'look-up' : 'look-ups'}`), s.st === 'bad' ? L4('หยุดกลางทาง', 'Stopped part way') : '');
  else if (s.k === 'sec' && s.st === 'ok') o.push(s.n ? L4(`เจอ ${s.n} จุดที่ควรแก้`, `${s.n} ${s.n === 1 ? 'thing' : 'things'} to fix`) : L4('ไม่เจอจุดเสี่ยง', 'Nothing found'));
  else if (/^(?:fix|docs)$/.test(s.k) && s.st !== 'run') o.push(s.st === 'bad' ? L4('ไม่เจอข้อมูลที่ตรง', 'Nothing that matches') : '');
  else if (s.k === 'sheet' && s.st === 'ok') o.push(s.n ? [s.bad && L4(`ผิด ${s.bad} จุด`, `${s.bad} wrong`), s.n > (s.bad || 0) && L4(`ควรดู ${s.n - (s.bad || 0)} จุด`, `${s.n - (s.bad || 0)} to look at`)].filter(Boolean).join(' · ') : L4('ไม่เจอจุดผิด', 'Nothing wrong found'));
  else if (s.k === 'cmp' && s.st === 'ok') o.push(s.n ? L4(`ต่างกัน ${s.n} จุด`, `${s.n} ${s.n === 1 ? 'difference' : 'differences'}`) : L4('เหมือนกันทุกข้อ', 'No differences'));
  else if (s.k === 'form' && s.st === 'ok') o.push(s.of != null ? L4(`เจอช่องว่าง ${s.of} ช่อง`, `${s.of} ${s.of === 1 ? 'blank' : 'blanks'} found`) : L4(`กรอก ${s.n} ช่อง`, `${s.n} filled`), s.left ? L4(`ยังว่าง ${s.left} ช่อง`, `${s.left} still empty`) : '');
  else if (s.k === 'quiz' && s.st === 'ok') o.push(s.add ? L4(`เพิ่ม ${s.add} ข้อ ทุกข้อมีที่มาในไฟล์`, `${s.add} added, each one found in the file`) : '', s.what === 'ask' ? L4(`ถามรอบนี้ ${s.n} ข้อ`, `${s.n} in this round`) : s.what === 'mark' ? L4(`ตรวจ ${s.n} ข้อ`, `${s.n} marked`) : '');
  else if (s.k === 'deck' && s.st === 'ok') o.push(L4(`${s.n} สไลด์`, `${s.n} slides`), !s.bad ? L4('ไม่พบจุดผิด', 'nothing wrong') : s.done ? L4(`แก้ ${s.done} จาก ${s.bad} จุด`, `${s.done} of ${s.bad} fixed`) : L4(`${s.bad} จุดที่ควรดู`, `${s.bad} to look at`));
  else if (s.k === 'word' && s.st === 'ok' && s.n) o.push(L4(`${s.n} จุด รอคุณกดรับหรือไม่รับใน Word`, `${s.n} ${s.n === 1 ? 'change' : 'changes'} to accept or reject in Word`));
  else if (s.k === 'dash' && s.st === 'ok') o.push(s.n ? L4(`${s.n} จุดที่ควรตรวจดู`, `${s.n} ${s.n === 1 ? 'thing' : 'things'} worth checking`) : L4(`${s.charts || 1} กราฟ`, `${s.charts || 1} ${s.charts > 1 ? 'charts' : 'chart'}`));
  else if (s.k === 'refs' && s.st === 'ok') o.push(L4(`${s.n} รายการ`, `${s.n} ${s.n === 1 ? 'entry' : 'entries'}`), s.fix ? L4(`ต้องแก้ ${s.fix}`, `${s.fix} to correct`) : '', s.none ? L4(`หาไม่พบ ${s.none}`, `${s.none} not found`) : '');
  else if (s.k === 'merge' && s.st === 'ok') o.push(s.n ? L4(`${s.n} ฉบับ`, `${s.n} ${s.n === 1 ? 'document' : 'documents'}`) : L4('ยังไม่ได้ทำ รอบอกว่าช่องไหนใช้ข้อมูลอะไร', 'Not made yet: it needs to know what goes where'));
  else if (s.k === 'stats' && s.st === 'ok') o.push(L4(`${s.n} ตาราง`, `${s.n} ${s.n === 1 ? 'table' : 'tables'}`));
  else if (s.k === 'join' && s.st === 'ok') o.push(L4(`${s.n} แถว`, `${s.n} rows`));
  else if (s.k === 'thesis' && s.st === 'ok') o.push(s.of ? L4(`แก้แล้ว เหลือ ${s.fail} จาก ${s.of} เรื่อง`, `Fixed, ${s.fail} of ${s.of} points left`) : s.fail ? L4(`ไม่ตรง ${s.fail} เรื่อง`, `${s.fail} ${s.fail === 1 ? 'point differs' : 'points differ'}`) : L4('ตรงทุกข้อที่ตรวจ', 'Everything checked is right'));
  else if (s.k === 'stress' && s.st === 'ok') o.push(s.broke ? L4(`มีปัญหา ${s.broke} จาก ${s.of} สถานการณ์`, `${s.broke} of ${s.of} situations go wrong`) : L4(`ผ่านครบ ${s.of} สถานการณ์`, `All ${s.of} situations are fine`));
  else if (s.k === 'hook' && s.st === 'ok') o.push(s.n ? L4(`${s.n} คำขอ`, `${s.n} ${s.n === 1 ? 'request' : 'requests'}`) : s.url ? L4('เปิดที่อยู่ให้แล้ว', 'The address is open') : '');
  else if (s.k === 'mig' && s.st === 'ok') o.push(s.fail ? L4(`คำสั่งที่จะพัง ${s.fail} จุด`, `${s.fail} ${s.fail === 1 ? 'statement fails' : 'statements fail'}`) : s.lost ? L4(`ข้อมูลจะหาย ${s.lost} จุด`, `Data would be lost in ${s.lost} ${s.lost === 1 ? 'place' : 'places'}`) : L4('ขึ้นและถอยกลับได้ ข้อมูลอยู่ครบ', 'Works both ways, no data lost'));
  else if (s.k === 'manual' && s.st === 'ok') o.push(L4(`${s.of} เส้นทาง ได้คำตอบจริง ${s.good}`, `${s.of} routes, ${s.good} with a real answer`));
  else if (s.k === 'pdf' && s.st === 'ok') o.push(s.gone ? L4(`ลบข้อมูลส่วนตัว ${s.gone} จุด`, `${s.gone} personal ${s.gone === 1 ? 'detail' : 'details'} taken out`) : s.size ? s.size : s.files > 1 ? L4(`${s.files} ไฟล์`, `${s.files} files`) : '');
  else if (s.k === 'photo' && s.st === 'ok') o.push(L4(`${s.n} รูป · ${s.sizes} ขนาด`, `${s.n} photo${s.n > 1 ? 's' : ''} · ${s.sizes} size${s.sizes > 1 ? 's' : ''}`), s.bad ? L4(`มี ${s.bad} จุดที่ควรดู`, `${s.bad} to look at`) : '');
  else if (s.k === 'best' && s.st === 'ok') o.push(s.bad ? L4('ทำไม่ได้ตามเงื่อนไข', 'Not possible as asked') : s.sure ? L4('พิสูจน์แล้วว่าดีที่สุด', 'Proven best') : s.gap != null ? L4(`ดีขึ้นได้อีกไม่เกิน ${s.gap}%`, `At most ${s.gap}% better exists`) : L4('ดีที่สุดที่หาได้', 'Best found'));
  else if (s.k === 'people' && s.st === 'ok' && s.of) o.push(s.broke ? L4(`ติด ${s.broke} จาก ${s.of} แบบ`, `${s.broke} of ${s.of} get stuck`) : L4(`ใช้ได้ครบ ${s.of} แบบ`, `All ${s.of} got through`));
  else if (s.k === 'rota' && s.st === 'ok') o.push(s.bad ? L4(`เงื่อนไขขัดกัน ${s.bad} ข้อ`, `${s.bad} ${s.bad === 1 ? 'condition clashes' : 'conditions clash'}`) : L4('ผ่านครบทุกเงื่อนไข', 'Every condition is met'));
  else if (s.k === 'law' && s.st === 'ok' && s.n) o.push(L4(`${s.n} มาตรา`, `${s.n} ${s.n === 1 ? 'section' : 'sections'}`));
  else if (s.st === 'bad') o.push(L4('ไม่สำเร็จ', 'Did not work'));
  else if (s.n > 1 && /^(?:write|edit|page|file|python|tool)$/.test(s.k)) o.push(L4(`${s.n} บรรทัด`, `${s.n} lines`));
  return o.filter(Boolean).join(' · ');
}
/** เว็บที่ขั้นนั้นเจอหรือเปิด: โลโก้กับชื่อ (รายชื่อสั้น ๆ ใต้หัวข้อ) */
const wkSites = s => s.st !== 'bad' && /^(?:search|fix|docs)$/.test(s.k) ? siteNames(s.hosts) : '';
/** เว็บของขั้นที่เปิดหน้าเดียว · ไฟล์ในโปรเจกต์ไม่ใช่เว็บ = '' */
const wkSite = s => /^(?:open|see|use|style)$/.test(s.k) ? siteOf(s.q) : '';
const wkIcon = s => s.st === 'run' ? '<i class="wk-i"><i class="bgw-dots" aria-hidden="true"></i></i>' : `<i class="wk-i">${s.st === 'bad' ? ic('alert', 'sm') : wkSite(s) ? siteLogo(wkSite(s)) : s.k === 'think' || s.k === 'say' ? '<i class="wk-dot"></i>' : ic((WK_K[s.k] || WK_K.app)[0], 'sm')}</i>`;
function wkRow(m, s) {
  const n = wkNo(m), run = s.st === 'run', time = run ? `<span class="wk-s" data-t0="${m._w0 + s.at}">${wkSec(Math.max(0, Date.now() - m._w0 - s.at))}</span>` : s.ms >= 950 ? `<span class="wk-s">${wkSec(s.ms)}</span>` : '';
  const topic = s.k === 'think' ? wkTopic(m, s) : s.k === 'say' ? s.q : '', info = s.k === 'say' ? '' : [esc(wkInfo(m, s)), wkSites(s)].filter(Boolean).join('&ensp;');
  const head = s.k === 'say' ? `<b data-notr>${esc(topic)}</b>` : s.k === 'think' ? `<b data-notr>${topic && !run ? esc(topic) : wkWord(s)}</b>` : `<b>${wkWord(s)}${s.q ? ` <q data-notr>${esc(s.q)}</q>` : ''}</b>`;
  return `<li class="wk-r" data-k="${esc(s.k)}" data-st="${esc(s.st || 'ok')}"><button type="button" data-wk="${n}" data-wks="${s.id}">${wkIcon(s)}<span class="wk-m">${head}${run && topic ? `<small data-notr>${esc(topic)}</small>` : info ? `<small data-notr>${info}</small>` : ''}</span>${time}${ic('right', 'sm')}</button></li>`;
}
/** ช่วงที่ไม่มีขั้นไหนทำอยู่: บอกว่ารออะไร */
const wkWait = m => { const w = wkOf(m); return `<li class="wk-r wk-w" data-st="run" role="status"><div>${wkIcon({ st: 'run' })}<span class="wk-m"><b data-notr>${w?.length ? L4('กำลังอ่านผลที่ได้มา', 'Reading what came back') : `${esc(m.model || 'AI')} ${L4('กำลังอ่านคำถาม', 'is reading your question')}`}</b><small class="waitslow">${L4('ใช้เวลานานกว่าปกติ ถ้ารอนานเกินไป กดปุ่มหยุดแล้วลองใหม่ หรือเปลี่ยนโมเดล', 'This is taking longer than usual. If it goes on, press stop and try again, or choose another model.')}</small></span></div></li>`; };
/** บรรทัดเดียวของช่วงที่ทำเสร็จแล้ว: "คิด · ค้นเว็บ 2 ครั้ง · อ่านเว็บ 3 หน้า" */
function wkSum(list) {
  const by = new Map(); for (const s of list) by.set(s.k, [...(by.get(s.k) || []), s]);
  if (by.size > 1) by.delete('words');
  const out = [...by].map(([k, l]) => { const w = WK_K[k] || WK_K.app; return k === 'think' ? L4('คิด', 'Thought') : l.length > 1 && w[5] ? L4(w[5], w[6]).replace('#', l.length) : k === 'app' && new Set(l.map(s => s.app)).size === 1 ? wkWord(l[0], false) : L4(w[2], w[4]) + (/^(?:swap|pass)$/.test(k) && l.at(-1).q ? ' ' + l.at(-1).q : ''); }); // "เปลี่ยนไปใช้" ต้องบอกว่าไปใช้ตัวไหน
  const more = out.length - 4; return out.slice(0, 4).map((t, i) => i && !by.has('app') ? t[0].toLowerCase() + t.slice(1) : i ? t : t[0].toUpperCase() + t.slice(1)).join(' · ') + (more > 0 ? L4(` และอีก ${more} อย่าง`, ` and ${more} more`) : '');
}
const wkSpan = list => Math.max(...list.map(s => s.at + (s.ms || 0))) - Math.min(...list.map(s => s.at));
function wkBlock(m, list, live) {
  const n = wkNo(m);
  if (!live) { const bad = list.filter(s => s.st === 'bad').length, ms = wkSpan(list), l = list.at(-1), icon = list.find(s => s.k !== 'think' && s.k !== 'words'), sites = siteStack([...list.map(wkSite), ...list.flatMap(s => (s.st !== 'bad' && s.k === 'search' && s.hosts) || [])], 3); return `<button type="button" class="wk-sum" data-wk="${n}" data-wkat="${list[0].id}">${sites || (icon ? ic((WK_K[icon.k] || WK_K.app)[0], 'sm') : ic('sparkles', 'sm'))}<span>${esc(wkSum(list))}${l.st === 'off' ? ` · ${L4('หยุดก่อนเสร็จ', 'stopped')}` : bad ? ` · ${L4(`ไม่สำเร็จ ${bad}`, `${bad} did not work`)}` : ''}${ms >= 950 ? ` · ${wkSec(ms)}` : ''}</span>${ic('right', 'sm')}</button>`; }
  const busy = list.some(s => s.st === 'run'), show = list.slice(-4), rest = list.length - show.length;
  return `<div class="wk-live">${rest ? `<button type="button" class="wk-more" data-wk="${n}">${L4(`ทำไปแล้วอีก ${rest} ขั้น`, `${rest} earlier ${rest === 1 ? 'step' : 'steps'}`)}${ic('right', 'sm')}</button>` : ''}<ol class="wk-l">${show.map(s => wkRow(m, s)).join('')}${busy ? '' : wkWait(m)}</ol></div>`;
}
/** การ์ดในคำตอบ: ที่ปรึกษาคนไหนตอบเรื่องอะไร ใช้ไปเท่าไร · แตะ = คำแนะนำเต็ม */
const wkAdv = (m, list) => list.filter(s => s.k === 'adv' && s.st === 'ok').map(s => `<button type="button" class="wk-adv" data-wk="${wkNo(m)}" data-wks="${s.id}"><span class="advb-i">${vendorLogo(s.app || '', 'xs') || ic('bulb', 'sm')}</span><span class="wk-m"><b>${L4(`คำแนะนำจาก <span data-notr>${esc(s.app || '')}</span>`, `Advice from <span data-notr>${esc(s.app || '')}</span>`)}</b><small data-notr>${[advMoney(s), esc(s.q || '')].filter(Boolean).join(' · ')}</small></span>${ic('right', 'sm')}</button>`).join('');
/** เนื้อคำตอบ: ขั้นตอน · ข้อความ · ขั้นตอน · ข้อความ ตามลำดับที่เกิดจริง · fin = วิธีวาดข้อความช่วงสุดท้าย (แชต: ย่อรายละเอียดได้) */
/** แหล่งอ้างอิงของคำตอบ (inline ใน app.js): เลขในรายการท้ายคำตอบมาก่อน ไม่มีจึงใช้ผลค้น · คำตอบเก่าที่ค้นหลายครั้งเริ่มนับ [1] ใหม่ทุกครั้ง (ไม่มี s.no) เลขเดียวหมายถึงได้หลายหน้า จึงไม่ทำลิงก์ */
function citesOf(m) {
  const no = {}, w = wkOf(m) || [], found = w.filter(s => s.k === 'search' && s.st === 'ok'), src = Array.isArray(m.sources) ? m.sources.filter(x => /^https?:/i.test(x?.url)) : [];
  for (const x of String(m.content || '').matchAll(/^[ \t]*(?:[-*][ \t]*)?\[(\d{1,2})\]:?[ \t]*(?:\[([^\n]*?)\]\()?(https?:\/\/[^\s)]+)/gm)) no[x[1]] ||= { title: x[2] || '', url: x[3] };
  if (found.length && (found.length === 1 || found.every(s => s.no))) src.forEach((x, k) => { no[k + 1] ||= x; });
  const hosts = new Set([...src.map(x => siteOf(x.url)), ...w.map(wkSite), ...w.flatMap(s => s.hosts || [])].filter(Boolean)); return hosts.size || Object.keys(no).length ? { no, hosts } : null;
}
function wkBody(m, text, fin) { return withCites(citesOf(m), () => wkParts(m, text, fin)); }
function wkParts(m, text, fin) {
  const w = wkOf(m) || [], parts = String(text || '').split(SEG_MARK).map(t => t.trim()), last = parts.reduce((a, t, i) => t ? i : a, -1), n = Math.max(parts.length, ...w.map(s => s.g + 1)); let h = '', buf = [];
  for (let i = 0; i < n; i++) {
    buf.push(...w.filter(s => s.g === i)); if (!parts[i]) continue;
    if (buf.length) h += wkBlock(m, buf, false) + wkAdv(m, buf); buf = [];
    h += `<div class="wk-t">${fin && i === last ? fin(parts[i]) : md(parts[i])}</div>`;
  }
  if (buf.length) h += wkBlock(m, buf, !!m.streaming) + (m.streaming ? '' : wkAdv(m, buf)); else if (m.streaming && !w.length && last < 0) h += wkBlock(m, [], true);
  return m.streaming || typeof chkCard !== 'function' ? h : h + chkCard(m);
}
/** สิ่งที่ AI ทำอยู่ตอนนี้ (บรรทัดเหนือช่องพิมพ์) · '' = กำลังพิมพ์ตอบ */
function wkNow(m) { const s = wkOf(m)?.filter(x => x.st === 'run').at(-1); return s ? `${wkWord(s)}${s.q && s.k !== 'think' ? ` ${s.q}` : ''}` : ''; }
const wkSeen = box => { const e = [...box.querySelectorAll('.wk-live')].at(-1)?.getBoundingClientRect(), b = box.getBoundingClientRect(); return !!e && e.bottom > b.top + 70 && e.top < b.bottom - 90; };

// แก้เฉพาะส่วนที่เปลี่ยน: วาดใหม่ทั้งก้อนทุกเฟรมทำให้ปุ่มที่กำลังกดหายไปใต้นิ้ว และแถบไฟกระตุก
function wkMorph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'open' && a.nodeName === 'DETAILS')) a.removeAttribute(name);
  wkKids(a, b);
}
function wkKids(a, b) { const x = [...a.childNodes], y = [...b.childNodes]; y.forEach((n, i) => { if (x[i]) wkMorph(x[i], n); else a.append(n); }); x.slice(y.length).forEach(n => n.remove()); }
const wkDraw = (el, html) => { const t = document.createElement('template'); t.innerHTML = html; wkKids(el, t.content); };
/** คำตอบที่กำลังมา: คืน true = วาดแล้ว */
function wkPaint(el, m, body) {
  if (!wkOn(m)) return false;
  el.querySelectorAll(':scope > .think, :scope > .mcp-live, :scope > .tsteps, :scope > .doing').forEach(x => x.remove());
  wkDraw(el.querySelector(':scope > .b'), wkBody(m, body)); if (WKS?.m === m) wkSheetSoon(); return true;
}

// ---------- แผ่นเส้นเวลา ----------
let wkT = 0; const wkSheetSoon = () => { wkT ||= setTimeout(() => { wkT = 0; if (WKS?.d.isConnected) wkSheetDraw(); else WKS = null; }, 220); };
/** ขั้นทั้งหมด รวมข้อความที่ AI บอกระหว่างทำ (ไม่รวมคำตอบสุดท้าย) */
function wkAll(m) {
  const w = wkOf(m) || [], parts = hideMarks(typeof stripTools === 'function' && m._code ? stripTools(m.content) : m.content, m.streaming).split(SEG_MARK), end = w.length ? w.at(-1).g : 0, out = [];
  for (let i = 0; i <= Math.max(end, parts.length - 1); i++) {
    out.push(...w.filter(s => s.g === i)); const t = (parts[i] || '').replace(/```[\s\S]*?(?:```|$)/g, ' ').replace(/[*_#>`]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
    if (t && i < end) out.push({ id: 's' + i, k: 'say', st: 'ok', q: t.slice(0, 160), g: i, text: parts[i].trim() });
  }
  return out;
}
const wkBox = (text, id) => { const long = text.length > 900 || text.split('\n').length > 16; return `<div class="wk-code${long && !WKS.full?.has(id) ? ' cut' : ''}" data-notr tabindex="0"><pre>${esc(text)}</pre></div>`; };
function wkDetail(m, s) {
  const st = { run: L4('กำลังทำ', 'Working'), ok: L4('เสร็จแล้ว', 'Done'), bad: L4('ไม่สำเร็จ', 'Did not work'), ask: L4('รอคุณอนุญาต', 'Waiting for your permission'), off: L4('หยุดก่อนเสร็จ', 'Stopped before it finished') }[s.st || 'ok'];
  const head = `<div class="wk-dh"><h3>${s.k === 'say' ? L4('AI บอกระหว่างทำ', 'What the AI said on the way') : `${wkWord(s)}${s.q && s.k !== 'think' ? ` <q data-notr>${esc(s.q)}</q>` : ''}`}</h3>${s.k === 'say' ? '' : `<p>${st}${s.ms >= 950 ? ` · ${wkSec(s.ms)}` : ''}</p>`}</div>`;
  if (s.k === 'say') return `${head}<div class="msg wk-say" data-notr><div class="b">${md(s.text)}</div></div>`;
  if (s.k === 'think') { const t = wkThought(m, s); return `${head}<div class="wk-th" data-notr>${t ? thinkText(t) : `<p>${L4('โมเดลนี้ไม่ส่งข้อความความคิดออกมา', 'This model does not show its thinking.')}</p>`}</div>`; }
  const d = { ...m._log?.[s.id], ...(s.a && { a: s.a }), ...(s.r && { r: s.r, rn: s.rn }), ...(s.l && { l: s.l }), ...(s.p && { p: s.p }) };
  const label = (key, id, long) => `<div class="wk-lb"><h4>${key}</h4>${long ? `<button type="button" data-wkfull="${id}">${WKS.full?.has(id) ? L4('ย่อ', 'Show less') : L4('แสดงทั้งหมด', 'Show all')}</button>` : ''}</div>`, big = t => t.length > 900 || t.split('\n').length > 16;
  if (!d.a && !d.r && !d.l && m._logErr) return `${head}<p class="wk-none">${L4('โหลดรายละเอียดไม่ได้', 'The details could not be loaded.')} <button type="button" class="linkish" data-wkretry>${L4('ลองใหม่', 'Try again')}</button></p>`;
  if (!d.a && !d.r && !d.l && m._logWait) return `${head}<p class="wk-none" role="status">${L4('กำลังโหลดรายละเอียด…', 'Loading the details…')}</p>`;
  const list = v => { try { const l = /^\[/.test(v) && JSON.parse(v); return Array.isArray(l) && l.every(x => typeof x === 'string') ? l.join(', ') : v; } catch { return v; } };
  const args = Object.entries(d.a || {}).map(([k, v]) => [k, /^(?:files|packages)$/.test(k) ? list(String(v)) : v]).filter(([k, v]) => !(s.k === 'adv' && k === 'question' && String(v).trim() === s.q)), isBig = ([k, v]) => /^(?:code|content|html|old_string|new_string|text|prompt|instructions|edits|query|url)$/.test(k) || String(v).length > 80, name = k => WK_A[k] ? L4(...WK_A[k]) : esc(k.replace(/_/g, ' '));
  const small = args.filter(x => !isBig(x)), large = args.filter(isBig), ask = L4('คำสั่งที่ AI ส่ง', 'What the AI asked for');
  return head
    + (d.p?.length ? `<div class="wk-shots" data-notr>${d.p.filter(([, u]) => /^\/api\/img\//.test(u)).map(([v, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" data-v="${esc(v)}"><img src="${esc(u)}" alt="${v === 'pc' ? L4('หน้าจอบนคอม', 'On a computer') : v === 'measure' ? L4('รูปต้นแบบกับกรอบที่วัดได้', 'Your picture with everything that was measured') : v === 'match' ? L4('รูปต้นแบบกับหน้าที่ทำ', 'Your picture next to the page') : L4('หน้าจอบนมือถือ', 'On a phone')}" loading="lazy"></a>`).join('')}</div>` : '')
    + (/^(?:adv|chk)$/.test(s.k) && s.b > 0 || s.pct > 0 ? `<dl class="wk-kv"><div><dt>${L4('ค่าใช้จ่าย', 'Cost')}</dt><dd>${advMoney(s)}</dd></div></dl>` : '')
    + (small.length ? `<dl class="wk-kv">${small.map(([k, v]) => `<div><dt>${name(k)}</dt><dd data-notr>${esc(v)}</dd></div>`).join('')}</dl>` : '')
    + large.map(([k, v], i) => label(large.length === 1 && !WK_A[k] ? ask : name(k), 'a' + i, big(String(v))) + wkBox(String(v), 'a' + i)).join('')
    + (d.l ? `${label(L4('หน้าที่เจอ', 'Pages found'))}${siteList(d.l.map(([title, url]) => ({ title, url, sub: String(url).replace(/^https?:\/\/(?:www\.)?/, '').slice(0, 90) })))}` : '')
    + (d.r ? `${s.k === 'chk' && !s.n && s.st === 'ok' ? `<p class="wk-none">${L4('อ่านคำขอเทียบกับงานแล้ว ไม่พบจุดผิด', 'Read the request next to the work and found no faults.')}</p>` : s.k === 'adv' || s.k === 'chk' ? `${label(s.k === 'chk' ? L4('จุดที่พบ', 'What was found') : L4('คำแนะนำ', 'The advice'))}<div class="msg wk-say" data-notr><div class="b">${md(d.r)}</div></div>` : label(L4('ผลที่ AI ได้กลับมา', 'What came back'), 'r', big(d.r)) + wkBox(d.r, 'r')}${d.rn ? `<p class="wk-none">${L4(`แสดง ${num(d.r.length)} จาก ${num(d.rn)} ตัวอักษร`, `Showing ${num(d.r.length)} of ${num(d.rn)} characters`)}</p>` : ''}` : s.st === 'run' ? `<p class="wk-none" role="status">${L4('ยังทำขั้นนี้อยู่ ผลจะขึ้นตรงนี้เมื่อเสร็จ', 'Still working. The result shows here when it is done.')}</p>` : d.l || !args.length && d.gone ? '' : `<p class="wk-none">${s.st === 'ask' ? L4('ผลจะมาหลังจากคุณกดอนุญาตในแชต', 'The result comes after you press Allow in the chat.') : s.ans || d.ans ? L4('ผลของขั้นนี้อยู่ในคำตอบ', 'The result of this step is in the answer.') : L4('ขั้นนี้ไม่มีผลเป็นข้อความ', 'This step has no written result.')}</p>`);
}
function wkSheetDraw() {
  const { m, d } = WKS, body = d.querySelector('.wk-sh'), all = wkAll(m), s = WKS.id != null ? all.find(x => String(x.id) === String(WKS.id)) : null, w = wkOf(m) || [];
  const scr = d.querySelector('.sheet-b'), stick = m.streaming && body.firstChild && scr.scrollHeight - scr.scrollTop - scr.clientHeight < 40; // ดูสดอยู่ท้ายสุด: ตามขั้นใหม่ไป
  d.querySelector('.wk-back').hidden = !s; d.querySelector('.sheet').dataset.view = s ? 'one' : 'all';
  wkDraw(body, s ? wkDetail(m, s) : `<p class="wk-tot">${m.streaming ? L4(`กำลังทำ · ${w.length} ขั้น`, `Working · ${w.length} steps`) : L4(`${w.length} ขั้น`, `${w.length} ${w.length === 1 ? 'step' : 'steps'}`)}${w.length ? ` · ${wkSec(m.streaming ? Date.now() - m._w0 : wkSpan(w))}` : ''}</p><ol class="wk-l">${all.map(x => wkRow(m, x)).join('')}${m.streaming && !w.some(x => x.st === 'run') ? wkWait(m) : ''}</ol>`);
  if (stick) scr.scrollTop = scr.scrollHeight;
}
async function wkLog(m) { // รายละเอียดของคำตอบที่โหลดกลับมา: ขอครั้งเดียวตอนเปิดดู
  const id = m.id || m.mid; if (m._log || m._logWait || !id || m.streaming || wkOf(m)?.some(s => s.a || s.r || s.l)) return;
  m._logWait = true; m._logErr = false; try { m._log = await api(`/messages/${id}/steps`); } catch { m._logErr = true; } m._logWait = false; window.WP?.soon(); if (WKS?.m === m && WKS.d.isConnected) wkSheetDraw();
}
function wkOpen(m, id, at) {
  const from = document.activeElement;
  sheet(L4('สิ่งที่ AI ทำ', 'What the AI did'), '<div class="wk-sh"></div>', (d, close) => {
    d.classList.add('wk-bg'); d.querySelector('.sheet-h').insertAdjacentHTML('afterbegin', `<button type="button" class="wk-back" aria-label="${L4('กลับไปดูทุกขั้น', 'Back to all steps')}">${ic('right')}</button>`);
    WKS = { m, d, id: id ?? null, y: 0, full: new Set(), one: id != null }; const sh = d.querySelector('.sheet'), scr = d.querySelector('.sheet-b');
    const show = (to, focus) => { if (to != null) { WKS.y = scr.scrollTop; WKS.full.clear(); } WKS.id = to; wkSheetDraw(); scr.scrollTop = to != null ? 0 : WKS.y; if (focus) (to != null ? d.querySelector('.wk-back') : d.querySelector(`[data-wks="${CSS.escape(String(focus))}"]`))?.focus({ preventScroll: true }); };
    d.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.matches('.wk-back')) { e.stopPropagation(); show(null, WKS.id); }
      else if (b.dataset.wks) { e.stopPropagation(); wkLog(m); show(b.dataset.wks, true); }
      else if (b.dataset.wkfull) { const k = b.dataset.wkfull; if (WKS.full.has(k)) WKS.full.delete(k); else WKS.full.add(k); wkSheetDraw(); }
      else if (b.dataset.wkretry !== undefined) wkLog(m);
    });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') { if (WKS.id != null && !WKS.one) { e.stopImmediatePropagation(); show(null, WKS.id); } else setTimeout(() => from?.isConnected && from.focus({ preventScroll: true }), 200); } }, true);
    if (id != null) wkLog(m); wkSheetDraw(); sh.setAttribute('aria-label', L4('สิ่งที่ AI ทำ', 'What the AI did'));
    if (id == null) { if (m.streaming) scr.scrollTop = scr.scrollHeight; else if (at) scr.scrollTop = Math.max(0, (d.querySelector(`[data-wks="${CSS.escape(String(at))}"]`)?.closest('li').offsetTop || 0) - 60); }
  });
}
if (typeof document !== 'undefined') {
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-wk]'); if (!b || b.closest('.wk-bg')) return; const m = WK_REG.get(+b.dataset.wk); if (m && !window.WP?.step(m, b)) wkOpen(m, b.dataset.wks ?? null, b.dataset.wkat); }); // แถบงานเปิดอยู่: ไปที่ขั้นนั้นในแท็บแผนแทนแผ่นลอย
  setInterval(() => { for (const e of document.querySelectorAll('.wk-s[data-t0]')) { const t = wkSec(Math.max(0, Date.now() - +e.dataset.t0)); if (e.textContent !== t) e.textContent = t; } }, 1000);
}
