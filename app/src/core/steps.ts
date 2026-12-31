import { money } from './advisor.ts';
import { SEG_MARK } from './mark.ts';

/** ขั้นตอนที่ AI ทำระหว่างตอบ (astracode/src/steps.js) · ส่งซ้ำได้ ให้ทับด้วย id · g = มาก่อนข้อความช่วงที่เท่าไร */
export type Step = {
  id: number | string;
  k: string;
  q?: string;
  g: number;
  st?: 'run' | 'ok' | 'bad' | 'ask' | 'off';
  /** จำนวนหน้าที่เจอ บรรทัดที่เขียน หรือจุดผิด */
  n?: number;
  hosts?: string[];
  /** ค้นเว็บ: เลข [n] ในคำตอบนับต่อกันทุกครั้งที่ค้น (sites.ts) */
  no?: number;
  app?: string;
  /** ถามที่ปรึกษา: จ่ายไปเท่าไร (บาท หรือ % ของลิมิต) · full = ถามครบแล้ว ไม่ได้ถามจริง */
  b?: number; pct?: number; full?: number;
  /** ตรวจงาน: รอบที่ตรวจซ้ำหลังแก้ */
  again?: number;
  /** เช็กแพ็กเกจ: ต้องแก้กี่ตัว เช็กไม่ได้กี่ตัว */
  bad?: number; err?: number;
  /** วัดรูป: ข้อความกี่บรรทัด · ลองใช้หน้าเว็บ: มีกี่ขั้น ติดที่ขั้นไหน หรือหยุดก่อนขั้นไหนเพราะจ่ายเงินหรือลบจริง */
  of?: number; halt?: number; held?: number;
  /** เช็กแหล่งอ้างอิง: แก้ให้ตรงกับแหล่งแล้วกี่จุด · วัดความเร็ว: of กับ was = วินาทีของครั้งนี้กับครั้งก่อน */
  fx?: number; was?: number;
  /** ดึงสไตล์จากเว็บ: ฟอนต์และสีหลัก */
  font?: string; cols?: string[];
  /** งานเอกสาร: ช่องที่ยังว่าง · ข้อที่เพิ่ม · รอบนี้ถาม ตรวจ หรือสรุป · จุดที่แก้แล้ว · จำนวนขนาดของรูป */
  left?: number; add?: number; what?: string; done?: number; sizes?: number; gone?: number; size?: string; files?: number; charts?: number; fix?: number; none?: number;
  /** เหลือที่ยังไม่ตรงหรือคำสั่งที่จะพัง · สถานการณ์ที่หน้าเว็บพัง · ข้อมูลที่จะหาย · เส้นทางที่ได้คำตอบจริง · ที่อยู่รับ webhook */
  fail?: number; broke?: number; lost?: number; good?: number; url?: string;
  /** เริ่มที่กี่ ms นับจากเริ่มคำตอบ และใช้กี่ ms */
  at: number;
  ms?: number;
} & Detail;
/** รายละเอียดของหนึ่งขั้น: คำสั่งที่ส่ง ผลที่ได้ (rn = ความยาวเต็มเมื่อถูกตัด) หน้าเว็บที่เจอ และภาพหน้าจอ [pc|phone, ที่อยู่รูป] */
export type Detail = { a?: Record<string, string>; r?: string; rn?: number; l?: [string, string][]; p?: [string, string][]; gone?: number };

type L2 = [th: string, en: string];
/** ชนิด: ไอคอน, กำลังทำ, ทำแล้ว, หลายครั้ง (# = จำนวน) · ต้องตรงกับ WK_K ใน astracode/public/steps.js (มีเทสต์เทียบ) */
export const KINDS: Record<string, { icon: string; doing: L2; done: L2; many?: L2 }> = {
  think: { icon: '', doing: ['กำลังคิด', 'Thinking'], done: ['คิด', 'Thought'] },
  words: { icon: 'search', doing: ['กำลังเลือกคำค้น', 'Choosing search words'], done: ['เลือกคำค้น', 'Chose search words'] },
  search: { icon: 'globe', doing: ['กำลังค้นเว็บ', 'Searching the web'], done: ['ค้นเว็บ', 'Searched the web'], many: ['ค้นเว็บ # ครั้ง', '# web searches'] },
  open: { icon: 'web', doing: ['กำลังเปิดหน้าเว็บ', 'Opening a page'], done: ['อ่านหน้าเว็บ', 'Read a page'], many: ['อ่านเว็บ # หน้า', 'read # pages'] },
  read: { icon: 'filetext', doing: ['กำลังอ่านไฟล์', 'Reading a file'], done: ['อ่านไฟล์', 'Read a file'], many: ['อ่าน # ไฟล์', 'read # files'] },
  list: { icon: 'folder', doing: ['กำลังดูรายการไฟล์', 'Listing files'], done: ['ดูรายการไฟล์', 'Listed files'] },
  find: { icon: 'search', doing: ['กำลังค้นในไฟล์', 'Searching files'], done: ['ค้นในไฟล์', 'Searched files'], many: ['ค้นในไฟล์ # ครั้ง', '# file searches'] },
  edit: { icon: 'pen', doing: ['กำลังแก้ไฟล์', 'Editing a file'], done: ['แก้ไฟล์', 'Edited a file'], many: ['แก้ไฟล์ # จุด', '# edits'] },
  write: { icon: 'filecode', doing: ['กำลังเขียนไฟล์', 'Writing a file'], done: ['เขียนไฟล์', 'Wrote a file'], many: ['เขียน # ไฟล์', 'wrote # files'] },
  del: { icon: 'trash', doing: ['กำลังลบไฟล์', 'Deleting a file'], done: ['ลบไฟล์', 'Deleted a file'] },
  page: { icon: 'layers', doing: ['กำลังทำชิ้นงาน', 'Making the piece'], done: ['ทำชิ้นงาน', 'Made the piece'] },
  file: { icon: 'download', doing: ['กำลังสร้างไฟล์', 'Creating a file'], done: ['สร้างไฟล์', 'Created a file'] },
  python: { icon: 'py', doing: ['กำลังเขียนโค้ด Python', 'Writing Python'], done: ['เขียนโค้ด Python', 'Wrote Python'] },
  image: { icon: 'image', doing: ['กำลังสร้างรูป', 'Making a picture'], done: ['สร้างรูป', 'Made a picture'] },
  video: { icon: 'play', doing: ['กำลังสร้างวิดีโอ', 'Making a video'], done: ['สร้างวิดีโอ', 'Made a video'] },
  recipe: { icon: 'bulb', doing: ['กำลังดูวิธีที่เคยใช้ได้ผล', 'Looking up what worked before'], done: ['ดูวิธีที่เคยใช้ได้ผล', 'Looked up what worked before'] },
  keep: { icon: 'bulb', doing: ['กำลังเก็บวิธีแก้ไว้ใช้ครั้งหน้า', 'Keeping how it was solved'], done: ['เก็บวิธีแก้ไว้ใช้ครั้งหน้า', 'Kept how it was solved'] },
  mem: { icon: 'star', doing: ['กำลังจำ', 'Remembering'], done: ['จำไว้', 'Remembered'] },
  chats: { icon: 'msg', doing: ['กำลังค้นแชตเก่า', 'Searching earlier chats'], done: ['ค้นแชตเก่า', 'Searched earlier chats'] },
  tool: { icon: 'wrench', doing: ['กำลังสร้างเครื่องมือ', 'Building a tool'], done: ['สร้างเครื่องมือ', 'Built a tool'] },
  bg: { icon: 'layers', doing: ['กำลังส่งงานไปทำเบื้องหลัง', 'Starting background work'], done: ['งานเบื้องหลัง', 'Background work'] },
  app: { icon: 'server', doing: ['กำลังใช้แอป', 'Using an app'], done: ['ใช้แอป', 'Used an app'], many: ['ใช้แอป # ครั้ง', 'used apps # times'] },
  test: { icon: 'monitor', doing: ['กำลังเปิดหน้าเว็บหาจุดผิด', 'Opening the page to look for errors'], done: ['เปิดหน้าเว็บหาจุดผิด', 'Opened the page to look for errors'] },
  try: { icon: 'play', doing: ['กำลังลองรันโปรแกรม', 'Trying the program'], done: ['ลองรันโปรแกรม', 'Tried the program'] },
  check: { icon: 'check', doing: ['กำลังอ่านทวนโค้ด', 'Reading the code again'], done: ['อ่านทวนโค้ด', 'Read the code again'] },
  plan: { icon: 'bulb', doing: ['กำลังวางแผน', 'Planning'], done: ['วางแผน', 'Planned'] },
  ask: { icon: 'users', doing: ['กำลังถามหลายโมเดลพร้อมกัน', 'Asking several models'], done: ['ถามหลายโมเดลพร้อมกัน', 'Asked several models'] },
  swap: { icon: 'refresh', doing: ['กำลังเปลี่ยนโมเดล', 'Changing the model'], done: ['โมเดลหลักขัดข้อง เปลี่ยนไปใช้', 'The model failed, changed to'] },
  pen: { icon: 'refresh', doing: ['กำลังให้รุ่นที่เขียนไวรับช่วง', 'Handing over to a quicker model'], done: ['โมเดลคิดนานเกินเวลา ให้เขียนจากที่คิดไว้โดย', 'The model thought too long, answer written from its notes by'] },
  guard: { icon: 'shield', doing: ['กำลังกันข้อความที่สั่ง AI', 'Blocking a text that gives orders to the AI'], done: ['กันข้อความที่สั่ง AI จาก', 'Blocked orders to the AI in a text from'], many: ['กันข้อความที่สั่ง AI # ครั้ง', 'blocked orders to the AI # times'] },
  adv: { icon: 'bulb', doing: ['กำลังถามที่ปรึกษา', 'Asking the advisor'], done: ['ถามที่ปรึกษา', 'Asked the advisor'], many: ['ถามที่ปรึกษา # ครั้ง', 'asked the advisor # times'] },
  chk: { icon: 'shield', doing: ['กำลังตรวจงาน', 'Checking the work'], done: ['ตรวจงาน', 'Checked the work'], many: ['ตรวจงาน # ครั้ง', 'checked the work # times'] },
  mend: { icon: 'pen', doing: ['กำลังแก้จุดที่ตรวจเจอ', 'Fixing what the check found'], done: ['แก้จุดที่ตรวจเจอ', 'Fixed what the check found'] },
  see: { icon: 'monitor', doing: ['กำลังเปิดเว็บดูหน้าจอจริง', 'Opening the site to look at it'], done: ['เปิดเว็บดูหน้าจอจริง', 'Looked at the site'], many: ['เปิดดูเว็บ # หน้า', 'looked at # pages'] },
  pkg: { icon: 'layers', doing: ['กำลังเช็กแพ็กเกจ', 'Checking packages'], done: ['เช็กแพ็กเกจ', 'Checked packages'], many: ['เช็กแพ็กเกจ # ครั้ง', 'checked packages # times'] },
  fix: { icon: 'search', doing: ['กำลังหาวิธีแก้ error นี้', 'Looking up this error'], done: ['หาวิธีแก้ error', 'Looked up the error'], many: ['หาวิธีแก้ # ครั้ง', 'looked up # errors'] },
  docs: { icon: 'filetext', doing: ['กำลังเปิดคู่มือของรุ่นที่ใช้', 'Reading the docs for this version'], done: ['อ่านคู่มือตรงรุ่น', 'Read the docs for this version'], many: ['อ่านคู่มือ # ครั้ง', 'read docs # times'] },
  use: { icon: 'monitor', doing: ['กำลังลองใช้หน้าเว็บ', 'Trying the page'], done: ['ลองใช้หน้าเว็บ', 'Tried the page'], many: ['ลองใช้หน้าเว็บ # รอบ', 'tried the page # times'] },
  rule: { icon: 'image', doing: ['กำลังวัดตำแหน่งกับขนาดจากรูป', 'Measuring your picture'], done: ['วัดตำแหน่งกับขนาดจากรูป', 'Measured your picture'], many: ['วัดรูป # ครั้ง', 'measured # pictures'] },
  many: { icon: 'layers', doing: ['กำลังค้นหลายอย่างในครั้งเดียว', 'Looking up many things at once'], done: ['ค้นหลายอย่างในครั้งเดียว', 'Looked up many things at once'], many: ['ค้นหลายอย่างพร้อมกัน # รอบ', 'many look-ups at once # times'] },
  helper: { icon: 'users', doing: ['กำลังเรียกผู้ช่วย', 'Starting a helper'], done: ['แบ่งงานให้ผู้ช่วย', 'Gave a part to a helper'], many: ['ผู้ช่วย # คน', '# helpers'] },
  match: { icon: 'image', doing: ['กำลังเทียบกับรูปต้นแบบ', 'Comparing with your picture'], done: ['เทียบกับรูปต้นแบบ', 'Compared with your picture'], many: ['เทียบกับรูป # รอบ', 'compared # times'] },
  sec: { icon: 'shield', doing: ['กำลังตรวจความปลอดภัยของโค้ด', 'Checking the code for security'], done: ['ตรวจความปลอดภัยของโค้ด', 'Checked the code for security'], many: ['ตรวจความปลอดภัย # รอบ', 'checked security # times'] },
  map: { icon: 'folder', doing: ['กำลังดูแผนที่โค้ด', 'Looking at the code map'], done: ['ดูแผนที่โค้ด', 'Looked at the code map'], many: ['ดูแผนที่โค้ด # ครั้ง', 'used the code map # times'] },
  all: { icon: 'pen', doing: ['กำลังเปลี่ยนทั้งโปรเจกต์', 'Changing the whole project'], done: ['เปลี่ยนทั้งโปรเจกต์', 'Changed the whole project'], many: ['เปลี่ยนทั้งโปรเจกต์ # ครั้ง', '# project-wide changes'] },
  tests: { icon: 'check', doing: ['กำลังเลือกเทสต์ที่เกี่ยว', 'Choosing the tests of this change'], done: ['เลือกเทสต์ที่เกี่ยว', 'Chose the tests of this change'], many: ['รันเทสต์ที่เกี่ยว # รอบ', 'ran the related tests # times'] },
  api: { icon: 'server', doing: ['กำลังลองยิง API', 'Calling the API'], done: ['ลองยิง API', 'Called the API'], many: ['ลองยิง API # รอบ', 'tried the API # times'] },
  sql: { icon: 'server', doing: ['กำลังลอง SQL บนฐานข้อมูลจำลอง', 'Trying the SQL on a test database'], done: ['ลอง SQL บนฐานข้อมูลจำลอง', 'Tried the SQL on a test database'], many: ['ลอง SQL # รอบ', 'tried SQL # times'] },
  pics: { icon: 'image', doing: ['กำลังถ่ายทุกหน้าเทียบก่อนและหลังแก้', 'Comparing every page before and after'], done: ['เทียบทุกหน้าก่อนและหลังแก้', 'Compared every page before and after'], many: ['เทียบทุกหน้า # รอบ', 'compared every page # times'] },
  speed: { icon: 'clock', doing: ['กำลังวัดความเร็วเว็บ', 'Measuring the page speed'], done: ['วัดความเร็วเว็บ', 'Measured the page speed'], many: ['วัดความเร็ว # รอบ', 'measured speed # times'] },
  errs: { icon: 'monitor', doing: ['กำลังดูบั๊กจากคนใช้จริง', 'Reading errors from real visitors'], done: ['ดูบั๊กจากคนใช้จริง', 'Read errors from real visitors'] },
  style: { icon: 'palette', doing: ['กำลังวัดสไตล์ของ', 'Measuring the style of'], done: ['ดึงสไตล์จาก', 'Took the style of'], many: ['ดึงสไตล์ # เว็บ', 'took the style of # sites'] },
  scene: { icon: 'cube', doing: ['กำลังตรวจฉาก 3 มิติ', 'Checking the 3D scene'], done: ['ตรวจฉาก 3 มิติ', 'Checked the 3D scene'], many: ['ตรวจฉาก 3 มิติ # รอบ', 'checked the 3D scene # times'] },
  lib3d: { icon: 'cube', doing: ['กำลังหาโมเดล 3 มิติ', 'Looking for 3D models'], done: ['หาโมเดล 3 มิติ', 'Looked for 3D models'], many: ['หาโมเดล 3 มิติ # ครั้ง', 'looked for 3D models # times'] },
  glb: { icon: 'cube', doing: ['กำลังย่อโมเดล', 'Shrinking the model'], done: ['ย่อโมเดล', 'Shrank the model'] },
  print3d: { icon: 'cube', doing: ['กำลังทำไฟล์พิมพ์ 3 มิติ', 'Making the file for 3D printing'], done: ['ทำไฟล์พิมพ์ 3 มิติ', 'Made the file for 3D printing'] },
  make3d: { icon: 'cube', doing: ['กำลังสร้างโมเดล 3 มิติ', 'Making a 3D model'], done: ['สร้างโมเดล 3 มิติ', 'Made a 3D model'] },
  cite: { icon: 'check', doing: ['กำลังเปิดลิงก์ที่อ้างเพื่อเช็กตัวเลข', 'Opening the cited links to check them'], done: ['เช็กแหล่งอ้างอิง', 'Checked the sources'], many: ['เช็กแหล่งอ้างอิง # รอบ', 'checked sources # times'] },
  sheet: { icon: 'sheet', doing: ['กำลังตรวจไฟล์ทีละช่อง', 'Checking every cell'], done: ['ตรวจไฟล์', 'Checked the file'], many: ['ตรวจไฟล์ # ครั้ง', 'checked files # times'] },
  cmp: { icon: 'compare', doing: ['กำลังเทียบเอกสารทีละข้อ', 'Comparing the documents'], done: ['เทียบเอกสาร', 'Compared the documents'], many: ['เทียบเอกสาร # ครั้ง', 'compared documents # times'] },
  form: { icon: 'pen', doing: ['กำลังกรอกแบบฟอร์ม', 'Working on the form'], done: ['แบบฟอร์ม', 'Form'], many: ['แบบฟอร์ม # รอบ', 'worked on the form # times'] },
  bill: { icon: 'filetext', doing: ['กำลังทำเอกสาร', 'Making the document'], done: ['ทำเอกสาร', 'Made the document'], many: ['ทำเอกสาร # ฉบับ', 'made # documents'] },
  money: { icon: 'wallet', doing: ['กำลังคำนวณ', 'Calculating'], done: ['คำนวณ', 'Calculated'], many: ['คำนวณ # ครั้ง', '# calculations'] },
  law: { icon: 'bank', doing: ['กำลังเปิดตัวบทกฎหมาย', 'Reading the law'], done: ['อ่านกฎหมาย', 'Read the law'], many: ['อ่านกฎหมาย # ครั้ง', 'read the law # times'] },
  quiz: { icon: 'book', doing: ['กำลังเตรียมคำถาม', 'Preparing questions'], done: ['ติวสอบ', 'Study coach'], many: ['ติวสอบ # รอบ', '# study rounds'] },
  deck: { icon: 'layers', doing: ['กำลังเปิดดูทุกสไลด์', 'Looking at every slide'], done: ['ตรวจสไลด์', 'Checked the slides'], many: ['ตรวจสไลด์ # ไฟล์', 'checked # decks'] },
  word: { icon: 'pen', doing: ['กำลังแก้ในไฟล์ Word', 'Editing the Word file'], done: ['แก้ไฟล์ Word', 'Edited the Word file'], many: ['แก้ไฟล์ Word # รอบ', 'edited the Word file # times'] },
  dash: { icon: 'trend', doing: ['กำลังทำแดชบอร์ด', 'Building the dashboard'], done: ['ทำแดชบอร์ด', 'Built the dashboard'], many: ['ทำแดชบอร์ด # รอบ', 'built dashboards # times'] },
  refs: { icon: 'book', doing: ['กำลังตรวจบรรณานุกรม', 'Checking the references'], done: ['ตรวจบรรณานุกรม', 'Checked the references'], many: ['ตรวจบรรณานุกรม # รอบ', 'checked references # times'] },
  merge: { icon: 'copy', doing: ['กำลังออกเอกสารทีละคน', 'Making a document for each person'], done: ['ออกเอกสารตามรายชื่อ', 'Made a document for each person'], many: ['ออกเอกสารตามรายชื่อ # รอบ', 'made documents from a list # times'] },
  stats: { icon: 'trend', doing: ['กำลังคำนวณสถิติแบบสอบถาม', 'Computing the survey statistics'], done: ['คำนวณสถิติแบบสอบถาม', 'Computed the survey statistics'], many: ['คำนวณสถิติแบบสอบถาม # รอบ', 'computed survey statistics # times'] },
  join: { icon: 'sheet', doing: ['กำลังรวมไฟล์ Excel', 'Joining the spreadsheets'], done: ['รวมไฟล์ Excel', 'Joined the spreadsheets'], many: ['รวมไฟล์ Excel # รอบ', 'joined spreadsheets # times'] },
  thesis: { icon: 'book', doing: ['กำลังเทียบเล่มกับคู่มือ', 'Checking the book against the manual'], done: ['จัดเล่ม', 'Formatted the book'], many: ['จัดเล่ม # รอบ', 'worked on the book # times'] },
  stress: { icon: 'alert', doing: ['กำลังลองหน้าเว็บตอนมีปัญหา', 'Trying the page when things go wrong'], done: ['ลองหน้าเว็บตอนมีปัญหา', 'Tried the page when things go wrong'], many: ['ลองหน้าเว็บตอนมีปัญหา # รอบ', 'tried the page with problems # times'] },
  hook: { icon: 'inbox', doing: ['กำลังเปิดกล่องรับ webhook', 'Working on the webhook box'], done: ['กล่องรับ webhook', 'Webhook box'], many: ['กล่องรับ webhook # ครั้ง', 'used the webhook box # times'] },
  mig: { icon: 'server', doing: ['กำลังซ้อมเปลี่ยนฐานข้อมูล', 'Rehearsing the database change'], done: ['ซ้อมเปลี่ยนฐานข้อมูล', 'Rehearsed the database change'], many: ['ซ้อมเปลี่ยนฐานข้อมูล # รอบ', 'rehearsed the database change # times'] },
  manual: { icon: 'book', doing: ['กำลังเรียกทุกเส้นทางเพื่อเขียนคู่มือ API', 'Calling every route for the API manual'], done: ['เขียนคู่มือ API', 'Wrote the API manual'], many: ['เขียนคู่มือ API # รอบ', 'wrote the API manual # times'] },
  pdf: { icon: 'filetext', doing: ['กำลังจัดการ PDF', 'Working on the PDF'], done: ['จัดการ PDF', 'Worked on the PDF'], many: ['จัดการ PDF # รอบ', 'worked on PDFs # times'] },
  photo: { icon: 'image', doing: ['กำลังลบพื้นหลังและจัดรูป', 'Cutting out the background'], done: ['ทำรูปสินค้า', 'Product pictures'], many: ['ทำรูปสินค้า # ชุด', '# sets of product pictures'] },
  best: { icon: 'trend', doing: ['กำลังคำนวณแผนที่คุ้มที่สุด', 'Computing the best plan'], done: ['คำนวณแผนที่คุ้มที่สุด', 'Computed the best plan'], many: ['คำนวณแผน # รอบ', 'computed the plan # times'] },
  people: { icon: 'users', doing: ['กำลังให้คน 8 แบบลองใช้เว็บ', 'Different people are trying the page'], done: ['ให้คนหลายแบบลองใช้เว็บ', 'Different people tried the page'], many: ['ให้คนหลายแบบลองใช้เว็บ # รอบ', 'different people tried the page # times'] },
  rota: { icon: 'clock', doing: ['กำลังหาตารางที่ผ่านทุกเงื่อนไข', 'Looking for a schedule that fits'], done: ['จัดตาราง', 'Made the schedule'], many: ['จัดตาราง # รอบ', 'made the schedule # times'] },
  pass: { icon: 'refresh', doing: ['กำลังเปลี่ยนโมเดล', 'Changing the model'], done: ['ตัวกรองของโมเดลไม่รับคำขอนี้ เปลี่ยนไปใช้', "The model's filter declined this request, changed to"] },
};
/** ชื่อช่องของคำสั่งที่ AI ส่ง */
export const FIELDS: Record<string, L2> = {
  path: ['ไฟล์', 'File'], filename: ['ไฟล์', 'File'], query: ['คำค้น', 'Search words'], url: ['ลิงก์', 'Link'], pattern: ['คำที่หา', 'Pattern'], glob: ['เฉพาะไฟล์', 'Files'], content: ['เนื้อหา', 'Content'], html: ['เนื้อหา', 'Content'],
  old_string: ['ข้อความเดิม', 'Before'], new_string: ['ข้อความใหม่', 'After'], replace_all: ['แทนทุกจุด', 'Replace all'], law: ['กฎหมาย', 'Law'], section: ['มาตรา', 'Section'], find: ['คำที่หา', 'Words'], old: ['ฉบับเดิม', 'Earlier version'],
  new: ['ฉบับใหม่', 'Later version'], form: ['แบบฟอร์ม', 'Form'], values: ['ค่าที่กรอก', 'Values'], data: ['ข้อมูล', 'Data'], kind: ['ชนิด', 'Kind'], items: ['รายการ', 'Items'], file_id: ['ไฟล์', 'File'], sheet: ['ชีต', 'Sheet'],
  subject: ['วิชา', 'Subject'], questions: ['คำถาม', 'Questions'], do: ['คำสั่ง', 'Action'], topic: ['เรื่อง', 'Topic'], answers: ['คำตอบ', 'Answers'], code: ['โค้ด', 'Code'], prompt: ['คำสั่ง', 'Prompt'], title: ['ชื่อ', 'Title'],
  text: ['ข้อความ', 'Text'], instructions: ['รายละเอียดงาน', 'Brief'], offset: ['เริ่มที่บรรทัด', 'From line'], from_line: ['เริ่มที่บรรทัด', 'From line'], to_line: ['ถึงบรรทัด', 'To line'], limit: ['จำนวนบรรทัด', 'Lines'],
  start: ['เริ่มที่ตัวอักษร', 'From character'], action: ['คำสั่ง', 'Action'], question: ['คำถาม', 'Question'], packages: ['แพ็กเกจ', 'Packages'], registry: ['แหล่ง', 'Registry'], device: ['ขนาดจอ', 'Screen'],
  files: ['ไฟล์ที่ให้อ่าน', 'Files to read'], error: ['ข้อความ error', 'Error text'], package: ['แพ็กเกจ', 'Package'], context: ['กำลังทำอะไรอยู่', 'What was being done'], from: ['ย้ายจากรุ่น', 'Moving from version'],
  steps: ['ขั้นที่ลองทำ', 'Steps tried'], picture: ['รูปที่เทียบ', 'Picture number'], picture_url: ['ลิงก์รูปที่เทียบ', 'Picture link'], part: ['เฉพาะส่วน', 'Only this part'], width: ['ความกว้างจอ', 'Screen width'],
};
const APP = KINDS.app!;
/** ชนิดที่แอปยังไม่รู้จัก (เซิร์ฟเวอร์ใหม่กว่าแอป) แสดงเป็นการใช้แอป */
export const kindOf = (s: Step) => KINDS[s.k] ?? APP;

/** ข้อความหนึ่งข้อความที่มีขั้นตอน */
export type Working = { content: string; thinking: string; work: Step[]; streaming?: boolean; model?: string };
export type Lang = 'th' | 'en';
const pick = (l: L2, lang: Lang) => l[lang === 'th' ? 0 : 1];

/** รับขั้นตอนจากสตรีม: ขั้นเดิมส่งซ้ำพร้อมข้อมูลเพิ่ม · คืนลิสต์ใหม่ (ให้ React เห็นว่าเปลี่ยน) */
export function putStep(work: Step[], s: Step): Step[] {
  const i = work.findIndex(x => x.id === s.id);
  return i < 0 ? [...work, s] : work.map((x, k) => k === i ? { ...x, ...s } : x);
}

/** ขั้นตอนที่บันทึกไว้กับข้อความ (คอลัมน์ messages.work เป็น JSON) */
export function readWork(v: unknown): Step[] {
  if (typeof v === 'string') try { v = JSON.parse(v); } catch { return []; }
  return Array.isArray(v) ? v.filter((s): s is Step => !!s && typeof s === 'object' && typeof s.k === 'string' && Number.isFinite(s.g) && Number.isFinite(s.at)) : [];
}

/**
 * คำตอบที่เซิร์ฟเวอร์ไม่ได้ส่งขั้นตอนมา (รุ่นเก่า หรือแชตเก่า): สร้างขั้น "คิด" จากความคิดที่เก็บไว้ หน้าจอจึงใช้เส้นเวลาแบบเดียวทุกคำตอบ
 * at/ms = 0 ไม่รู้เวลา จึงไม่แสดงเวลา
 */
export function stepsFromThinking(thinking: string, streaming = false, typing = false): Step[] {
  const th = thinking.split('\u0001');
  return th.flatMap((t, g): Step[] => t.trim() ? [{ id: 'th' + g, k: 'think', g, at: 0, q: streaming && g === th.length - 1 && !typing ? '' : topicOf(t), st: streaming && g === th.length - 1 && !typing ? 'run' : 'ok' }] : []);
}

/** เหตุการณ์เก่า {mcp:{server,tool,ok}} → ขั้นตอน · ป้ายของเซิร์ฟเวอร์เป็นไทย ("ค้นเว็บ …", "เปิด …") */
export function stepFromMcp(m: { server: string; tool: string; ok: boolean }, id: string, g: number, at: number): Step {
  const base = { id, g, at, ms: 0, st: m.ok ? 'ok' as const : 'bad' as const }, tool = String(m.tool ?? '');
  const at1 = (word: string) => tool.startsWith(word + ' ') ? tool.slice(word.length + 1) : null;
  if (m.server === 'เว็บ' || m.server === 'ไฟล์') {
    const map: [string, string][] = [['ค้นเว็บ', 'search'], ['เปิด', 'open'], ['อ่าน', 'read'], ['ค้นหา', 'find'], ['แก้', 'edit'], ['เขียน', 'write'], ['ลบ', 'del']];
    for (const [w, k] of map) { const q = at1(w); if (q != null) return { ...base, k, q: k === 'open' ? q.replace(/^https?:\/\/(?:www\.)?/, '').replace(/\/$/, '') : q }; }
    return { ...base, k: m.server === 'เว็บ' ? 'search' : 'read', q: tool };
  }
  return { ...base, k: 'app', app: m.server, q: tool };
}

export const topicOf = (s: string): string => {
  const heads = [...s.matchAll(/\*\*([^*\n]{3,90})\*\*/g)];
  if (heads.length) return heads.at(-1)![1]!.trim();
  return (s.replace(/\*\*/g, '').split(/\n+/).map(x => x.trim()).filter(x => x.length > 3).at(-1) ?? '').slice(-90);
};

export const thoughtOf = (m: Working, s: Step): string => m.thinking.split('\u0001')[s.g] ?? '';

/** เวลาที่ใช้ เช่น "12 s", "1 min 5 s" */
export function span(ms: number, lang: Lang): string {
  const s = Math.max(0, Math.round(ms / 1000)), S = lang === 'th' ? 'วิ' : 's', M = lang === 'th' ? 'นาที' : 'min';
  return s < 60 ? `${s} ${S}` : `${Math.floor(s / 60)} ${M}${s % 60 ? ` ${s % 60} ${S}` : ''}`;
}

/** ชื่อขั้น: "Searching the web" ตอนทำ "Searched the web" เมื่อเสร็จ */
export function word(s: Step, lang: Lang, run = s.st === 'run'): string {
  if (s.k === 'app' && s.app) return lang === 'th' ? (run ? `กำลังใช้ ${s.app}` : `ใช้ ${s.app}`) : (run ? `Using ${s.app}` : `Used ${s.app}`);
  if (s.k === 'adv' && s.app) return lang === 'th' ? (run ? `กำลังถาม ${s.app}` : `ถาม ${s.app}`) : (run ? `Asking ${s.app}` : `Asked ${s.app}`);
  if (s.k === 'chk' && s.app) return lang === 'th' ? `${s.app} ${run ? 'กำลังตรวจ' : 'ตรวจ'}${s.again ? 'ซ้ำ' : 'งาน'}` : run ? `${s.app} is checking ${s.again ? 'again' : 'the work'}` : `${s.app} checked ${s.again ? 'again' : 'the work'}`;
  const k = kindOf(s);
  return pick(run ? k.doing : k.done, lang);
}

/** หัวข้อของความคิด · ระหว่างคิดอ่านจากข้อความที่กำลังมา */
export const topic = (m: Working, s: Step): string => (s.st === 'run' ? topicOf(thoughtOf(m, s)) : s.q || topicOf(thoughtOf(m, s))).replace(/[`*_#]/g, '');

/** บรรทัดรอง: เกิดอะไรขึ้นในขั้นนั้น */
export function info(s: Step, lang: Lang): string {
  const run = s.st === 'run', n = s.n ?? 0, th = lang === 'th', o: string[] = [];
  if (s.st === 'ask') o.push(th ? 'รอคุณอนุญาต' : 'Waiting for your permission');
  else if (s.st === 'off') o.push(th ? 'หยุดก่อนเสร็จ' : 'Stopped before it finished');
  if (s.k === 'search') {
    if (run) o.push(s.hosts?.length ? (th ? 'กำลังเปิด' : 'Opening') : th ? 'กำลังหาเว็บที่ตรงกับคำถาม' : 'Looking for pages that match'); // ชื่อกับโลโก้ของเว็บอยู่ข้างหลัง (sitesOf)
    else if (s.st === 'bad') o.push(th ? 'ไม่เจอหน้าที่ตรงกับคำถาม' : 'No page matched');
    else if (s.st === 'ok' && s.n != null) o.push(th ? `เจอ ${n} หน้า` : `${n} ${n === 1 ? 'page' : 'pages'}`);
  } else if (s.k === 'test' && !run) o.push(n ? (th ? `เจอจุดผิด ${n} จุด` : `${n} ${n === 1 ? 'error' : 'errors'} found`) : s.st === 'ok' ? (th ? 'ไม่เจอจุดผิด' : 'No errors') : '');
  else if (s.k === 'adv' && !run) o.push(s.full ? (th ? 'ถามครบจำนวนที่ตั้งไว้แล้ว โมเดลตัดสินใจเอง' : 'All questions used, so the model decided alone') : s.st === 'bad' ? (th ? 'ไม่ได้คำแนะนำ โมเดลทำต่อเอง' : 'No advice this time, the model went on alone') : '', money(s, lang));
  else if (s.k === 'chk' && !run && s.st !== 'off') o.push(s.st === 'bad' ? (th ? 'ตรวจไม่สำเร็จ' : 'The check did not work') : n ? (th ? `พบ ${n} จุด` : `Found ${n} ${n === 1 ? 'fault' : 'faults'}`) : th ? 'ไม่พบจุดผิด' : 'No faults found', money(s, lang));
  else if (s.k === 'mend' && s.st === 'ok') o.push(n ? (th ? `แก้ ${n} แห่ง` : `${n} ${n === 1 ? 'place' : 'places'} changed`) : th ? 'ยังแก้ไม่ได้' : 'Could not fix it', s.app ? (th ? `โดย ${s.app}` : `By ${s.app}`) : '', s.app ? money(s, lang) : '');
  else if (s.k === 'see' && s.st === 'ok') o.push(n ? (th ? `หน้านี้มีข้อผิดพลาด ${n} จุด` : `${n} ${n === 1 ? 'error' : 'errors'} on the page`) : '');
  else if (s.k === 'pkg' && s.st === 'ok') o.push(s.err ? (th ? `เช็กไม่ได้ ${s.err} ตัว` : `${s.err} could not be checked`) : s.bad ? (th ? `ต้องแก้ ${s.bad} ตัว` : `${s.bad} to fix`) : th ? 'ใช้ได้ทุกตัว' : 'All good');
  else if (s.k === 'map' && s.st === 'ok' && s.n != null) o.push(th ? `ใช้อยู่ ${n} จุด` : `used in ${n} ${n === 1 ? 'place' : 'places'}`);
  else if (s.k === 'all' && s.st === 'ok') o.push(th ? `แก้ ${n} ไฟล์` : `${n} ${n === 1 ? 'file' : 'files'} changed`);
  else if (s.k === 'tests' && s.st === 'ok') o.push(th ? `${n} ไฟล์` : `${n} ${n === 1 ? 'file' : 'files'}`);
  else if (s.k === 'api' && s.st === 'ok') o.push(n ? (th ? `ยิง ${s.of} คำขอ เจอ ${n} จุดที่ต้องแก้` : `${s.of} requests, ${n} to fix`) : th ? `ตอบถูกครบ ${s.of} คำขอ` : `All ${s.of} answers are right`);
  else if (s.k === 'sql' && s.st === 'ok') o.push(n ? (th ? `ลอง ${s.of} คำสั่ง เจอ ${n} จุดที่ต้องดู` : `${s.of} statements, ${n} to look at`) : th ? `ผ่านครบ ${s.of} คำสั่ง` : `All ${s.of} statements are fine`);
  else if (s.k === 'pics' && s.st === 'ok') o.push(!s.of ? (th ? 'เก็บหน้าก่อนแก้ไว้แล้ว' : 'Kept the pages from before') : n ? (th ? `ดู ${s.of} หน้า เปลี่ยนโดยไม่ได้สั่ง ${n} หน้า` : `${s.of} pages, ${n} changed without being asked`) : th ? `ดู ${s.of} หน้า ไม่มีหน้าไหนเปลี่ยนโดยไม่ตั้งใจ` : `${s.of} pages, none changed by accident`);
  else if (s.k === 'speed' && s.st === 'ok') o.push(s.was ? (th ? `เนื้อหาหลักขึ้นใน ${s.of} วินาที เดิม ${s.was}` : `Main content in ${s.of} s, was ${s.was}`) : th ? `เนื้อหาหลักขึ้นใน ${s.of} วินาที` : `Main content in ${s.of} s`, n ? (th ? `มีจุดที่ทำให้ช้า ${n} จุด` : `${n} ${n === 1 ? 'thing slows' : 'things slow'} it down`) : '');
  else if (s.k === 'errs' && s.st === 'ok') o.push(n ? (th ? `เจอ ${n} ปัญหา` : `${n} ${n === 1 ? 'problem' : 'problems'}`) : th ? 'ยังไม่มีปัญหา' : 'No problems');
  else if (s.k === 'cite' && !run) o.push(s.st === 'bad' ? (th ? 'เปิดแหล่งอ้างอิงไม่ได้' : 'The sources could not be opened') : s.fx ? (th ? `แก้ให้ตรงกับแหล่งแล้ว ${s.fx} จุด` : `${s.fx} corrected to match the source`) : '', n ? (th ? `ยังไม่พบในแหล่ง ${n} จุด` : `${n} not found in the source`) : s.st === 'ok' && !s.fx ? (th ? `ตัวเลข ${s.of} ตัวตรงกับแหล่งที่อ้าง` : `${s.of} numbers match the sources`) : '');
  else if (s.k === 'style' && s.st === 'ok') o.push(s.font ? (th ? `ฟอนต์ ${s.font}` : `Font ${s.font}`) : '', s.cols?.length ? (th ? `สี ${s.cols.join(' ')}` : `Colours ${s.cols.join(' ')}`) : '');
  else if (s.k === 'sheet' && s.st === 'ok') { const wrong = s.bad ?? 0; o.push(n ? [wrong > 0 && (th ? `ผิด ${wrong} จุด` : `${wrong} wrong`), n > wrong && (th ? `ควรดู ${n - wrong} จุด` : `${n - wrong} to look at`)].filter(Boolean).join(' · ') : th ? 'ไม่เจอจุดผิด' : 'Nothing wrong found'); }
  else if (s.k === 'cmp' && s.st === 'ok') o.push(n ? (th ? `ต่างกัน ${n} จุด` : `${n} ${n === 1 ? 'difference' : 'differences'}`) : th ? 'เหมือนกันทุกข้อ' : 'No differences');
  else if (s.k === 'form' && s.st === 'ok') o.push(s.of != null ? (th ? `เจอช่องว่าง ${s.of} ช่อง` : `${s.of} ${s.of === 1 ? 'blank' : 'blanks'} found`) : th ? `กรอก ${s.n} ช่อง` : `${s.n} filled`, s.left ? (th ? `ยังว่าง ${s.left} ช่อง` : `${s.left} still empty`) : '');
  else if (s.k === 'quiz' && s.st === 'ok') o.push(s.add ? (th ? `เพิ่ม ${s.add} ข้อ ทุกข้อมีที่มาในไฟล์` : `${s.add} added, each one found in the file`) : '', s.what === 'ask' ? (th ? `ถามรอบนี้ ${s.n} ข้อ` : `${s.n} in this round`) : s.what === 'mark' ? (th ? `ตรวจ ${s.n} ข้อ` : `${s.n} marked`) : '');
  else if (s.k === 'deck' && s.st === 'ok') o.push(th ? `${s.n} สไลด์` : `${s.n} slides`, !s.bad ? (th ? 'ไม่พบจุดผิด' : 'nothing wrong') : s.done ? (th ? `แก้ ${s.done} จาก ${s.bad} จุด` : `${s.done} of ${s.bad} fixed`) : th ? `${s.bad} จุดที่ควรดู` : `${s.bad} to look at`);
  else if (s.k === 'word' && s.st === 'ok' && s.n) o.push(th ? `${s.n} จุด รอคุณกดรับหรือไม่รับใน Word` : `${s.n} ${s.n === 1 ? 'change' : 'changes'} to accept or reject in Word`);
  else if (s.k === 'dash' && s.st === 'ok') o.push(s.n ? (th ? `${s.n} จุดที่ควรตรวจดู` : `${s.n} ${s.n === 1 ? 'thing' : 'things'} worth checking`) : (th ? `${s.charts ?? 1} กราฟ` : `${s.charts ?? 1} ${(s.charts ?? 1) > 1 ? 'charts' : 'chart'}`));
  else if (s.k === 'merge' && s.st === 'ok') o.push(s.n ? (th ? `${s.n} ฉบับ` : `${s.n} ${s.n === 1 ? 'document' : 'documents'}`) : (th ? 'ยังไม่ได้ทำ รอบอกว่าช่องไหนใช้ข้อมูลอะไร' : 'Not made yet: it needs to know what goes where'));
  else if (s.k === 'stats' && s.st === 'ok') o.push((th ? `${s.n} ตาราง` : `${s.n} ${s.n === 1 ? 'table' : 'tables'}`));
  else if (s.k === 'join' && s.st === 'ok') o.push((th ? `${s.n} แถว` : `${s.n} rows`));
  else if (s.k === 'thesis' && s.st === 'ok') o.push(s.of ? (th ? `แก้แล้ว เหลือ ${s.fail} จาก ${s.of} เรื่อง` : `Fixed, ${s.fail} of ${s.of} points left`) : s.fail ? (th ? `ไม่ตรง ${s.fail} เรื่อง` : `${s.fail} ${s.fail === 1 ? 'point differs' : 'points differ'}`) : (th ? 'ตรงทุกข้อที่ตรวจ' : 'Everything checked is right'));
  else if (s.k === 'stress' && s.st === 'ok') o.push(s.broke ? (th ? `มีปัญหา ${s.broke} จาก ${s.of} สถานการณ์` : `${s.broke} of ${s.of} situations go wrong`) : (th ? `ผ่านครบ ${s.of} สถานการณ์` : `All ${s.of} situations are fine`));
  else if (s.k === 'hook' && s.st === 'ok') o.push(s.n ? (th ? `${s.n} คำขอ` : `${s.n} ${s.n === 1 ? 'request' : 'requests'}`) : s.url ? (th ? 'เปิดที่อยู่ให้แล้ว' : 'The address is open') : '');
  else if (s.k === 'mig' && s.st === 'ok') o.push(s.fail ? (th ? `คำสั่งที่จะพัง ${s.fail} จุด` : `${s.fail} ${s.fail === 1 ? 'statement fails' : 'statements fail'}`) : s.lost ? (th ? `ข้อมูลจะหาย ${s.lost} จุด` : `Data would be lost in ${s.lost} ${s.lost === 1 ? 'place' : 'places'}`) : (th ? 'ขึ้นและถอยกลับได้ ข้อมูลอยู่ครบ' : 'Works both ways, no data lost'));
  else if (s.k === 'manual' && s.st === 'ok') o.push((th ? `${s.of} เส้นทาง ได้คำตอบจริง ${s.good}` : `${s.of} routes, ${s.good} with a real answer`));
  else if (s.k === 'refs' && s.st === 'ok') o.push(th ? `${n} รายการ` : `${n} ${n === 1 ? 'entry' : 'entries'}`, s.fix ? (th ? `ต้องแก้ ${s.fix}` : `${s.fix} to correct`) : '', s.none ? (th ? `หาไม่พบ ${s.none}` : `${s.none} not found`) : '');
  else if (s.k === 'pdf' && s.st === 'ok') o.push(s.gone ? (th ? `ลบข้อมูลส่วนตัว ${s.gone} จุด` : `${s.gone} personal ${s.gone === 1 ? 'detail' : 'details'} taken out`) : s.size ? s.size : (s.files ?? 0) > 1 ? (th ? `${s.files} ไฟล์` : `${s.files} files`) : '');
  else if (s.k === 'photo' && s.st === 'ok') o.push(th ? `${s.n} รูป · ${s.sizes} ขนาด` : `${s.n} photo${n > 1 ? 's' : ''} · ${s.sizes} size${(s.sizes ?? 0) > 1 ? 's' : ''}`, s.bad ? (th ? `มี ${s.bad} จุดที่ควรดู` : `${s.bad} to look at`) : '');
  else if (s.k === 'rota' && s.st === 'ok') o.push(s.bad ? (th ? `เงื่อนไขขัดกัน ${s.bad} ข้อ` : `${s.bad} ${s.bad === 1 ? 'condition clashes' : 'conditions clash'}`) : th ? 'ผ่านครบทุกเงื่อนไข' : 'Every condition is met');
  else if (s.k === 'law' && s.st === 'ok' && n) o.push(th ? `${n} มาตรา` : `${n} ${n === 1 ? 'section' : 'sections'}`);
  else if (s.k === 'match' && s.st === 'ok') o.push(th ? `เหมือน ${s.n} จาก 100` : `${s.n} of 100 alike`);
  else if (s.k === 'rule' && s.st === 'ok') o.push(th ? `กล่องสี ${s.n} ชิ้น ข้อความ ${s.of} บรรทัด` : `${s.n} shapes, ${s.of} lines of text`);
  else if (s.k === 'use' && s.st === 'ok') o.push(s.halt ? (th ? `ติดที่ขั้น ${s.halt} จาก ${s.of}` : `Stuck at step ${s.halt} of ${s.of}`) : s.held ? (th ? `หยุดก่อนขั้น ${s.held} เพราะเป็นการจ่ายเงินหรือลบของจริง` : `Stopped before step ${s.held}: it pays or deletes for real`) : th ? `ผ่านครบ ${s.of} ขั้น` : `All ${s.of} steps worked`);
  else if (s.k === 'many' && !run && n) o.push(th ? `ค้นและเปิดดู ${n} ครั้ง` : `${n} ${n === 1 ? 'look-up' : 'look-ups'}`, s.st === 'bad' ? (th ? 'หยุดกลางทาง' : 'Stopped part way') : '');
  else if (s.k === 'sec' && s.st === 'ok') o.push(n ? (th ? `เจอ ${n} จุดที่ควรแก้` : `${n} ${n === 1 ? 'thing' : 'things'} to fix`) : th ? 'ไม่เจอจุดเสี่ยง' : 'Nothing found');
  else if (/^(?:fix|docs)$/.test(s.k) && !run) o.push(s.st === 'bad' ? (th ? 'ไม่เจอข้อมูลที่ตรง' : 'Nothing that matches') : '');
  else if (s.st === 'bad') o.push(th ? 'ไม่สำเร็จ' : 'Did not work');
  else if (n > 1 && /^(?:write|edit|page|file|python|tool)$/.test(s.k)) o.push(th ? `${n} บรรทัด` : `${n} lines`);
  return o.filter(Boolean).join(' · ');
}

/** บรรทัดเดียวของช่วงที่ทำเสร็จแล้ว: "Thought · 2 web searches · read 3 pages" */
export function summary(list: Step[], lang: Lang): string {
  const by = new Map<string, Step[]>();
  for (const s of list) by.set(s.k, [...(by.get(s.k) ?? []), s]);
  if (by.size > 1) by.delete('words');
  const out = [...by].map(([k, l]) => {
    const w = KINDS[k] ?? APP;
    if (k === 'think') return lang === 'th' ? 'คิด' : 'Thought';
    if (l.length > 1 && w.many) return pick(w.many, lang).replace('#', String(l.length));
    return k === 'app' && new Set(l.map(s => s.app)).size === 1 ? word(l[0]!, lang, false) : pick(w.done, lang) + (/^(?:swap|pass)$/.test(k) && l.at(-1)!.q ? ' ' + l.at(-1)!.q : ''); // "เปลี่ยนไปใช้" ต้องบอกว่าไปใช้ตัวไหน
  });
  const more = out.length - 4;
  return out.slice(0, 4).map((t, i) => i && !by.has('app') ? t[0]!.toLowerCase() + t.slice(1) : i ? t : t[0]!.toUpperCase() + t.slice(1)).join(' · ') + (more > 0 ? (lang === 'th' ? ` และอีก ${more} อย่าง` : ` and ${more} more`) : '');
}
/** เวลาทั้งช่วง */
export const spanOf = (list: Step[]): number => list.length ? Math.max(...list.map(s => s.at + (s.ms ?? 0))) - Math.min(...list.map(s => s.at)) : 0;

export type Part = { kind: 'steps'; steps: Step[]; live: boolean } | { kind: 'text'; text: string; last: boolean };
/** เนื้อคำตอบ: ขั้นตอน · ข้อความ · ขั้นตอน · ข้อความ ตามลำดับที่เกิดจริง (เทียบ wkBody ของเว็บ) · body = ข้อความที่ตัดเครื่องหมายภายในออกแล้ว */
export function partsOf(m: Working, body = m.content): Part[] {
  const parts = body.split(SEG_MARK).map(t => t.replaceAll('\u2063', '').trim()), last = parts.reduce((a, t, i) => t ? i : a, -1);
  const n = Math.max(parts.length, ...m.work.map(s => s.g + 1)), out: Part[] = [];
  let buf: Step[] = [];
  for (let i = 0; i < n; i++) {
    buf.push(...m.work.filter(s => s.g === i));
    const text = parts[i];
    if (!text) continue;
    if (buf.length) out.push({ kind: 'steps', steps: buf, live: false });
    buf = [];
    out.push({ kind: 'text', text, last: i === last });
  }
  if (buf.length) out.push({ kind: 'steps', steps: buf, live: !!m.streaming });
  else if (m.streaming && !m.work.length && last < 0) out.push({ kind: 'steps', steps: [], live: true });
  return out;
}

export type Row = Step | { id: string; k: 'say'; st: 'ok'; q: string; g: number; at: number; ms?: number; text: string };
/** ทุกขั้นในแผ่น "What the AI did" รวมข้อความที่ AI บอกระหว่างทำ (ไม่รวมคำตอบสุดท้าย) */
export function allRows(m: Working, body = m.content): Row[] {
  const parts = body.split(SEG_MARK), end = m.work.at(-1)?.g ?? 0, out: Row[] = [];
  for (let i = 0; i <= Math.max(end, parts.length - 1); i++) {
    out.push(...m.work.filter(s => s.g === i));
    const t = (parts[i] ?? '').replace(/```[\s\S]*?(?:```|$)/g, ' ').replace(/[*_#>`]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
    if (t && i < end) out.push({ id: 's' + i, k: 'say', st: 'ok', q: t.slice(0, 160), g: i, at: 0, text: parts[i]!.trim() });
  }
  return out;
}

/** สิ่งที่ AI ทำอยู่ตอนนี้ (บรรทัดเหนือช่องพิมพ์) · '' = กำลังพิมพ์ตอบ */
export function now(m: Working, lang: Lang): string {
  const s = m.work.filter(x => x.st === 'run').at(-1);
  return s ? `${word(s, lang)}${s.q && s.k !== 'think' ? ` ${s.q}` : ''}` : '';
}
