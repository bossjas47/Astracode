// อัปเดตที่ประกาศให้ลูกค้า (กติกาของเจ้าของ 28 ธ.ค. 2569: มีอัปเดตเมื่อไรต้องบอกลูกค้าพร้อมเลขเวอร์ชันและรายละเอียด)
// เพิ่มรายการบนสุดใน commit เดียวกับงานที่ปล่อย ประกาศจึงขึ้นพร้อมของจริงเสมอ · ใช้ชุดเดียวกันทุกที่:
//   หน้าต่างบนเว็บและแอปคอม (app.js: updateNote → updates-ui.js) · แผ่นในแอปมือถือ (app/src/ui/Updates.tsx) · กระดิ่ง · หน้า /blog?c=1
// วิธีเขียน: เฉพาะสิ่งที่ลูกค้าเห็นหรือใช้ได้แล้ว ภาษากึ่งทางการ ไม่เกิน 6 ข้อ · ไม่มีชื่อผู้ให้บริการ ต้นทุน หรือตัวเลขการใช้งานของลูกค้า
// ปล่อยหลายรอบในวันเดียว = เติมข้อในเวอร์ชันของวันนั้น ไม่ขึ้นเลขใหม่ (คนที่ปิดไปแล้วไม่โดนซ้ำ) · at = เวลาที่ขึ้นเว็บจริงโดยประมาณ ห้ามเป็นอนาคต
//   ข้อยกเว้น: รอบที่สองของวันมีเรื่องที่ทุกคนต้องเห็น (เช่น เปลี่ยนชื่อ) = เลขใหม่ ตั้ง at เป็นต้นวันถัดไป ระบบไม่ประกาศก่อนเวลานั้น ลูกค้าจึงเจอหน้าต่างไม่เกินวันละครั้ง (วันถัดไปมีเลขอื่นรออยู่แล้ว = เลื่อนไปอีกวัน ไม่เกินสองวัน)
// หน้าต่างประกาศ (public/updates-ui.js): ภาพด้านบน = art (ชื่อการ์ดใน TILE สามแถว) · h = หัวข้อที่อ่านต่อจาก "Kyber 1.1" · s = หนึ่งบรรทัด · hi = จุดเด่นพอดี 3 ข้อ (สั้นพอให้จบในบรรทัดเดียวบนมือถือ) · go = งานที่กดแล้วลองได้ทันที
//   go: say = ข้อความที่ไปรอในช่องพิมพ์ของแชต (file = ต้องแนบไฟล์ก่อนส่ง, tool = เครื่องมือที่ข้อความนี้ต้องปลุกได้, kind = ชนิดงานที่ข้อความนี้ต้องถูกจับได้ (visual, program) เทสต์ตรวจให้) หรือ href = เปิดหน้านั้น
//   แก้ art แล้วรัน node tools/updateart.mjs เพื่อถ่ายภาพเดียวกันให้แอปมือถือ (public/img/up/)
/** @typedef {{ th: string, en: string }} Txt
 *  @type {{ v: string, at: number, t: Txt, d: Txt[], h: Txt, s: Txt, art: string[][], hi: (Txt & { i: string })[], go: { t: Txt, l: (Txt & { i: string, say?: Txt, file?: string, tool?: string, kind?: string, href?: string })[] }[] }[]} ใหม่สุดก่อน */
export const UPDATES = [
  { v: '1.6.3', at: Date.parse('2027-01-05T00:05:00+07:00'),
    t: { th: 'แพลน Business สำหรับทีม 3 ถึง 20 คน ใช้ลิมิตก้อนเดียวกัน เพิ่มคนกลางเดือนได้ จ่ายเฉพาะวันที่เหลือ', en: 'Business plans for teams of 3 to 20 on one shared limit. Add people mid-month and pay only for the days left' },
    h: { th: 'แพลน Business สำหรับทีม', en: 'Business plans for teams' },
    s: { th: 'เลือกขนาดตามจำนวนคน ทุกคนใช้ลิมิตก้อนเดียวกัน ไม่มีรอบ 4 ชั่วโมงหรือรอบสัปดาห์', en: 'Pick a size for your team. Everyone shares one limit, with no 4-hour or weekly window.' },
    art: [['crew', 'pool', 'grow', 'seat'], ['pool', 'seat', 'crew', 'grow'], ['grow', 'crew', 'seat', 'pool']],
    hi: [
      { i: 'users', th: 'เลือกได้ 3, 5, 7, 10, 15 และ 20 คน', en: 'Sizes of 3, 5, 7, 10, 15 and 20' },
      { i: 'plus', th: 'เพิ่มคนกลางเดือน จ่ายตามวันที่เหลือ', en: 'Add people, pay for the days left' },
      { i: 'percent', th: '20 ทีมแรก ลด 15% และแถมคลิป AI', en: 'First 20 teams: 15% off, free clips' },
    ],
    go: [
      { t: { th: 'ใช้งานเป็นทีม', en: 'Work as a team' }, l: [
        { i: 'users', th: 'ดูแพลน Business', en: 'See the Business plans', href: '/plans?team=1' },
        { i: 'user', th: 'จัดการทีมของคุณ', en: 'Manage your team', href: '/account#sec-team' },
      ] },
    ],
    d: [
      { th: 'Business มีขนาด 3, 5, 7, 10, 15 และ 20 คน ราคาคนละ ฿349 ต่อเดือน ส่วนขนาด 15 คนราคา ฿4,990 ต่อเดือน ลิมิตเฉลี่ยต่อคนใกล้เคียงแพลน Plus และทุกคนใช้ก้อนเดียวกัน', en: 'Business comes in sizes of 3, 5, 7, 10, 15 and 20 at THB 349 per person a month, and THB 4,990 a month for 15. The average limit per person is close to Plus, shared by the whole team.' },
      { th: 'Business Pro สำหรับทีมที่ใช้งานหนักกว่า ราคาคนละ ฿749 ต่อเดือน ลิมิตเฉลี่ยต่อคนเท่าแพลน Pro มีขนาด 3, 5, 7, 10 และ 20 คน ทั้งสองแพลนไม่มีรอบ 4 ชั่วโมงหรือรอบสัปดาห์', en: 'Business Pro is for heavier work: THB 749 per person a month, with the average limit of Pro, in sizes of 3, 5, 7, 10 and 20. Neither plan has a 4-hour or weekly window.' },
      { th: '20 ทีมแรกที่ซื้อ Business หรือ Business Pro แบบรายเดือน ลด 15% ในเดือนแรก เดือนถัดไปเป็นราคาปกติ ส่วนลดขึ้นให้เองที่หน้าจ่ายเงินจนกว่าจะครบ 20 ทีม', en: 'The first 20 teams to buy Business or Business Pro by the month get 15% off the first month, then the normal price. The payment page applies it by itself until 20 teams have used it.' },
      { th: '20 ทีมแรกได้สร้างวิดีโอ AI ฟรีด้วย Business คนละ 3 คลิป Business Pro คนละ 6 คลิป ทั้งทีมใช้ร่วมกันภายใน 30 วัน คลิปละไม่เกิน 5 วินาที 720p ให้ครั้งเดียวตอนซื้อครั้งแรก', en: 'The first 20 teams also get free AI video clips, once: 3 per person on Business, 6 on Business Pro. The team shares them for 30 days. Up to 5 seconds each, 720p.' },
      { th: 'หัวหน้าทีมเห็นว่าแต่ละคนใช้ลิมิตไปกี่เปอร์เซ็นต์ และได้รับแจ้งเตือนเมื่อมีคนใช้เกินส่วนเฉลี่ย ถ้าลิมิตของทีมหมดก่อนครบรอบ ซื้อเพิ่มจากเครดิตแล้วใช้ต่อได้ทันที', en: 'The team owner sees what share of the limit each person used and is told when somebody goes over an even share. If it runs out early, more can be bought from credit.' },
      { th: 'ทีมโตขึ้นกลางเดือน หัวหน้าทีมเปลี่ยนเป็นขนาดที่ใหญ่ขึ้นได้ จ่ายจากเครดิตเฉพาะวันที่เหลือ ทีมที่ใช้ Team 3 หรือ Team 5 อยู่ ใช้ต่อและต่ออายุในราคาเดิมได้', en: 'When the team grows mid-month, the owner can move to a larger size and pays from credit for the days left only. Teams on Team 3 or Team 5 keep their plan and can renew it at the same price.' },
    ] },
  { v: '1.6.2', at: Date.parse('2027-01-04T00:05:00+07:00'),
    t: { th: 'แอป Android ตัวใหม่ เวอร์ชัน 2.0 ใช้ได้แล้ว และ Codex ใช้ชื่อโมเดลสั้นอย่าง gpt-6.2-sol กับ Kyber ได้ครบ', en: 'The new Android app, version 2.0, is out, and Codex works fully with short model names such as gpt-6.2-sol' },
    h: { th: 'แอป Android 2.0', en: 'the Android app 2.0' },
    s: { th: 'แอปทำขึ้นใหม่ทั้งตัว ลงทับแอปเดิมได้ แชตและการล็อกอินยังอยู่ ใช้กับ Android 7 ขึ้นไป', en: 'Built from scratch. It installs over the old app and keeps your chats and login. Android 7 or later.' },
    art: [['wait', 'cli', 'names', 'tried'], ['app', 'diff', 'wait', 'cli'], ['tried', 'names', 'cli', 'diff']],
    hi: [
      { i: 'smartphone', th: 'แอป Android 2.0 ลงทับแอปเดิมได้', en: 'Android 2.0 installs over the old app' },
      { i: 'lock', th: 'ล็อกแอปด้วยลายนิ้วมือหรือใบหน้า', en: 'Lock the app by fingerprint or face' },
      { i: 'terminal', th: 'Codex ใช้ gpt-6.2-sol ได้ครบ', en: 'gpt-6.2-sol works fully in Codex' },
    ],
    go: [
      { t: { th: 'แอปบนมือถือ', en: 'On your phone' }, l: [
        { i: 'smartphone', th: 'โหลดแอป Android 2.0', en: 'Get the Android app 2.0', href: '/download/android' },
      ] },
    ],
    d: [
      { th: 'แอป Android 2.0 ทำขึ้นใหม่ทั้งตัว ใช้กับ Android 7 ขึ้นไป ไฟล์ 76 MB ลงทับแอปเดิมได้ แชตและการล็อกอินยังอยู่ โหลดจากหน้าแรกของเว็บ หรือกดข้อความชวนอัปเดตในแอปเดิม', en: 'The Android app 2.0 is built from scratch for Android 7 or later, a 76 MB file. It installs over the old app and keeps your chats and login. Get it on the home page or from the message in the old app.' },
      { th: 'ในแอปใหม่ ส่งคำถามแล้วปิดจอได้ มีแจ้งเตือนเมื่อคำตอบเสร็จหรือมีงานรอคุณอนุญาต แยกเปิดปิดตามชนิด และล็อกแอปด้วยลายนิ้วมือ ใบหน้า หรือรหัสของเครื่องได้', en: 'In the new app you can send a question and turn the screen off. It tells you when the answer is ready or a job needs your permission, and it can lock with your fingerprint, face or screen lock.' },
      { th: 'Codex ใช้ชื่อโมเดลสั้น เช่น gpt-6.2-sol หรือ gpt-6.3-astra กับ Kyber ได้ครบ ทั้งแก้ไฟล์และรันคำสั่ง ชื่อเต็มใช้ได้เหมือนเดิม ไม่ต้องตั้งค่าใหม่', en: 'Codex now edits files and runs commands with short model names such as gpt-6.2-sol or gpt-6.3-astra. Full names work as before, with nothing to set up again.' },
      { th: 'gpt-6.2-sol ใน Codex กินลิมิตน้อยลง เราวัดกับงานเขียนโค้ด 4 งาน ใช้น้อยลง 3 งาน รวมทั้ง 4 งานลดลง 14% ผลจริงขึ้นกับงานที่สั่ง ราคาของโมเดลเท่าเดิม', en: 'gpt-6.2-sol in Codex uses less of your limit. Over 4 coding jobs we measured, 3 used less and the total fell by 14%. Your result depends on the job. The model price is unchanged.' },
      { th: 'รูปและคลิปที่สั่งสร้างผ่านการตรวจเนื้อหาก่อนส่งให้คุณทุกงาน สร้างเนื้อหา 18+ ไม่ได้ งานที่ถูกกันไม่หักเครดิตหรือลิมิต ถ้าคิดว่าตรวจผิด แจ้งทีมงานที่หน้าติดต่อเรา', en: 'Every picture and clip you make is now checked before you get it. 18+ content is not allowed, and a blocked job costs no credit or limit. If a block looks wrong, tell us on the Contact page.' },
      { th: 'เว็บ อีเมล หรือไฟล์ที่แอบสั่ง AI: Kyber ตัดคำสั่งที่ตรวจพบออก และถามคุณก่อนส่งข้อมูลไปที่อยู่ที่มาจากข้อความของคนอื่น ใช้ในแชต API และแอปคอม 0.26.3', en: 'Pages, mail or files may hide orders to an AI. Kyber cuts out the ones it finds and asks you before data goes to an address found in someone else\'s text. Chat, API, desktop app 0.26.3.' },
    ] },
  { v: '1.6.1', at: Date.parse('2027-01-03T00:05:00+07:00'),
    t: { th: 'AI ปรับงานจนถึงเป้าที่คุณตั้ง คำนวณแผนที่คุ้มที่สุด และให้ผู้ใช้จำลอง 8 แบบลองเว็บของคุณ', en: 'The AI works until your target is met, computes the best plan, and lets eight simulated users try your site' },
    h: { th: 'ทำจนถึงเป้าที่ตั้ง', en: 'works until your target is met' },
    s: { th: 'ตั้งเป้าเป็นตัวเลข ให้โปรแกรมคำนวณแผนที่คุ้มที่สุด แล้วให้คน 8 แบบลองเว็บก่อนลูกค้าจริง', en: 'Set a target number, get the best plan by calculation, and see eight kinds of people try your site first.' },
    art: [['goal', 'folk', 'cutp', 'past'], ['route', 'port', 'goal', 'folk'], ['past', 'cutp', 'route', 'port']],
    hi: [
      { i: 'trend', th: 'วัดทุกรอบ เก็บรอบที่ดีที่สุด', en: 'Measures and keeps the best round' },
      { i: 'layers', th: 'แผนที่คำนวณได้ พร้อมภาพและ Excel', en: 'Computed plans, with drawings and Excel' },
      { i: 'users', th: 'ผู้ใช้จำลอง 8 แบบลองเว็บให้', en: 'Eight simulated users try your site' },
    ],
    go: [
      { t: { th: 'หาแผนที่คุ้มที่สุด', en: 'Find the best plan' }, l: [
        { i: 'layers', th: 'ตัดเหล็กให้เหลือเศษน้อยที่สุด', en: 'Cut steel bars with the least waste', tool: 'best_plan', say: { th: 'วางแผนตัดเหล็กกล่องยาว 6 เมตรให้เหลือเศษน้อยที่สุด ต้องการ 72.5 ซม. 48 ท่อน 140 ซม. 24 ท่อน 55 ซม. 24 ท่อน ใบเลื่อยกินเส้นละ 2 มม. เส้นละ 320 บาท', en: 'Plan how to cut 6 m steel tubes with the least waste. I need 48 pieces of 72.5 cm, 24 of 140 cm and 24 of 55 cm. The saw takes 2 mm per cut and a tube costs 320 baht.' } },
        { i: 'pie', th: 'ผลิตอะไรกี่ชิ้นให้กำไรสูงสุด', en: 'What to make for the most profit', tool: 'best_plan', say: { th: 'ควรผลิตเค้กกับคุกกี้อย่างละกี่ชิ้นให้กำไรสูงสุด เค้กกำไร 120 บาท ใช้แป้ง 300 กรัม เตาอบ 40 นาที คุกกี้กล่องละ 45 บาท ใช้แป้ง 150 กรัม เตาอบ 12 นาที วันนี้มีแป้ง 12 กก. เตาอบ 8 ชั่วโมง และรับออร์เดอร์เค้กไว้แล้ว 5 ก้อน', en: 'How many cakes and boxes of cookies should I make for the most profit? A cake earns 120 baht, uses 300 g flour and 40 minutes of oven. A box of cookies earns 45 baht, uses 150 g flour and 12 minutes. I have 12 kg flour, 8 hours of oven, and 5 cakes are already ordered.' } },
        { i: 'clock', th: 'จัดลำดับงานบนเครื่องให้เสร็จเร็วสุด', en: 'Order jobs on machines to finish first', tool: 'best_plan', say: { th: 'จัดลำดับงานบนเครื่องให้เสร็จเร็วที่สุด มีเครื่องพิมพ์ 1 เครื่อง เครื่องตัด 1 เครื่อง งาน A พิมพ์ 40 นาที ตัด 20 นาที งาน B พิมพ์ 15 นาที ตัด 45 นาที งาน C พิมพ์ 30 นาที ตัด 10 นาที งาน D พิมพ์ 25 นาที ตัด 35 นาที เริ่ม 09:00', en: 'Put these jobs in the order that finishes first. One printer and one cutter. Job A: print 40 min, cut 20. Job B: print 15, cut 45. Job C: print 30, cut 10. Job D: print 25, cut 35. Start at 09:00.' } },
      ] },
      { t: { th: 'สำหรับคนเขียนโค้ด', en: 'For people who code' }, l: [
        { i: 'trend', th: 'ตั้งเป้าด้วย /goal ในหน้า Code', en: 'Set a target with /goal in Code', href: '/code' },
        { i: 'download', th: 'โหลดแอปคอมรุ่นล่าสุด', en: 'Get the latest desktop app', href: '/download' },
      ] },
    ],
    d: [
      { th: 'สั่งงานในแชตหรือหน้า Code แล้วปิดจอ สลับแอป หรือเน็ตหลุดได้ AI ทำงานต่อที่เซิร์ฟเวอร์ กลับมาเห็นงานเดิมต่อจากจุดที่ค้าง ไม่ต้องสั่งใหม่ แก้แล้ว: คำตอบหายท้ายงานยาว', en: 'Turn off the screen, switch apps or lose your signal while the AI works in Chat or Code. It goes on at our server, and you come back to the same work where it was. Fixed: long jobs ending empty.' },
      { th: 'พิมพ์ /goal แล้วตั้งเป้าเป็นตัวเลข AI แก้ วัดผล และเก็บรอบที่ดีที่สุดตามจำนวนรอบที่คุณให้ ยิ่งหลายรอบยิ่งใช้ลิมิตมาก และย้ายโค้ดไปอีกภาษาได้ โดยเทียบผลกับระบบเก่าทีละกรณี', en: 'Type /goal with a target number: the AI changes, measures and keeps the best round. More rounds use more limit. It can also move code to another language, checked against the old one case by case.' },
      { th: 'เส้นทางส่งของ แผนตัดไม้ตัดเหล็ก จำนวนที่ควรผลิต จัดคนเข้างาน และลำดับงานบนเครื่อง คำนวณด้วยโปรแกรม ได้หน้าแผนพร้อมภาพกับ Excel และบอกว่าพิสูจน์แล้วหรือยัง', en: 'Delivery routes, cutting plans, how much to make, who does what and job order are computed by a solver. You get a page with drawings and an Excel file, and are told if the answer is proven best.' },
      { th: 'ให้ผู้ใช้จำลอง 8 แบบ เช่น ผู้สูงอายุ คนเน็ตช้า และคนใช้โปรแกรมอ่านจอ ลองทำงานบนเว็บของคุณ แล้วบอกว่าใครติดขั้นไหนเพราะอะไร พร้อมภาพ ไม่มีการส่งข้อมูลจริง', en: 'Eight simulated users, such as an older person, someone on a weak signal and a screen reader user, try a job on your site. You see who gets stuck, where and why, with pictures. Nothing is really sent.' },
      { th: 'วิธีแก้ปัญหาที่ตรวจแล้วว่าผ่าน ถูกจำไว้ในบัญชีคุณ เจออาการเดิมอีก โมเดลไหนก็หยิบมาใช้ได้ ไม่มีใครอื่นเห็น ดูและลบได้ที่หน้าความจำ ปิดความจำไว้ก็จะไม่จำ', en: 'A fix that passed its check is kept on your account, so any model can use it when the same trouble returns. Nobody else sees it. View or delete it on the Memory page. With memory off, nothing is kept.' },
      { th: 'การตั้งเป้ากับการย้ายภาษาใช้ในแอปคอม 0.26 ขึ้นไป Kyber Cloud, Claude Code และ Codex แก้แล้ว: งาน Python ไม่ค้างเมื่อเปิดหลายแชต และ scipy กับกราฟไม่พังหลังลงแพ็กเกจเพิ่ม', en: 'Targets and moving code work in desktop app 0.26 or later, Kyber Cloud, Claude Code and Codex. Fixed: Python jobs no longer stop with several chats open, and scipy survives added packages.' },
    ] },
  { v: '1.6', at: Date.parse('2027-01-02T00:05:00+07:00'),
    t: { th: 'สร้างคลิปและรูปได้แล้ว เลือกได้ 13 โมเดล จ่ายเป็นแพลนรายเดือน หรือจ่ายทีละงานจากเครดิต', en: 'Make clips and pictures with 13 models, on a monthly plan or one job at a time from credit' },
    h: { th: 'สร้างคลิปและรูป', en: 'clips and pictures' },
    s: { th: 'พิมพ์สิ่งที่อยากเห็น เลือกโมเดล แล้วดูราคาก่อนกด ใช้ได้ทั้งหน้าวิดีโอและรูป และในแชต', en: 'Say what you want to see, pick a model, and see the price first. On its own page and in chat.' },
    art: [['kite', 'makes', 'fruit', 'frame'], ['fruit', 'wok', 'frame', 'kite'], ['frame', 'river', 'kite', 'makes']],
    hi: [
      { i: 'play', th: 'คลิป 10 โมเดล รูป 3 โมเดล', en: '10 clip models, 3 picture models' },
      { i: 'wallet', th: 'แพลนเริ่มเดือนละ ฿499', en: 'Plans from THB 499 a month' },
      { i: 'msg', th: 'สั่งจากในแชตได้เลย', en: 'Order them right in chat' },
    ],
    go: [
      { t: { th: 'เริ่มสร้าง', en: 'Start making' }, l: [
        { i: 'play', th: 'สร้างคลิปแรก', en: 'Make a first clip', href: '/studio' },
        { i: 'wallet', th: 'ดูแพลนวิดีโอและรูป', en: 'See the video and picture plans', href: '/studio?plans=1' },
      ] },
    ],
    d: [
      { th: 'คลิปเลือกได้ 10 โมเดล เช่น Seedance 2.6, Kling 4.5, Muse Video 2.0 และ MAGI 2.5 รูปเลือกได้ 3 โมเดล คือ ChatGPT Image 2.6, Nano Banana 3 และ Seedream 5.5', en: '10 clip models, such as Seedance 2.6, Kling 4.5, Muse Video 2.0 and MAGI 2.5, and 3 picture models: ChatGPT Image 2.6, Nano Banana 3 and Seedream 5.5.' },
      { th: 'สั่งได้ที่หน้าวิดีโอและรูป หรือในแชต: กดเครื่องหมายบวกแล้วเลือกสร้างวิดีโอ หรือบอก AI ว่าอยากได้อะไร งานที่ราคาสูง AI บอกราคาก่อนเริ่ม', en: 'Use the Video and pictures page, or stay in chat: press the plus sign, or tell the AI what you want. It tells you the price before an expensive job.' },
      { th: 'แพลนวิดีโอและรูปเริ่มเดือนละ ฿499 มีทั้งแบบคนเดียวและแบบทีม แยกจากแพลนแชตและถือคู่กันได้ แพลนเดิมของคุณไม่เปลี่ยน', en: 'Video and picture plans start at THB 499 a month, for one person or a team. They are separate from chat plans, you can hold both, and your present plan stays the same.' },
      { th: 'ไม่มีแพลนก็ใช้ได้ จ่ายทีละงานจากเครดิต เช่น คลิป 5 วินาที 720p ด้วย Seedance 2.6 Flash ราคา ฿8.50 หน้าจอบอกราคาก่อนกดทุกครั้ง', en: 'No plan needed: pay per job from credit. A 5-second 720p clip with Seedance 2.6 Flash is THB 8.50, and the page shows the price before you press.' },
      { th: 'งานที่ทำไม่สำเร็จคืนลิมิตหรือเครดิตให้เอง คลิปส่วนใหญ่ใช้เวลา 1 ถึง 12 นาทีตามโมเดลและความยาว ปิดหน้าไปก่อนได้', en: 'A failed job gives the limit or credit back by itself. Most clips take 1 to 12 minutes, depending on model and length. You can close the page meanwhile.' },
      { th: 'แพลนไม่ต่ออายุเอง ลิมิตเริ่มใหม่ทุก 30 วัน และ Kyber เตือนก่อนหมด 3 วัน', en: 'Plans never renew by themselves. The limit starts again every 30 days, and Kyber reminds you 3 days before the plan ends.' },
    ] },
  { v: '1.5.1', at: Date.parse('2027-01-01T00:06:00+07:00'),
    t: { th: 'แพลนเฉพาะโมเดล ChatGPT มี 6 ขนาด เริ่มที่ ฿259 ต่อเดือน ใช้ในแชต โค้ด และ Codex', en: 'Plans for ChatGPT models come in six sizes, from THB 259 a month, for chat, code and Codex' },
    h: { th: 'แพลนเฉพาะโมเดล ChatGPT', en: 'plans for ChatGPT models' },
    s: { th: 'Glow ราคาเปิดตัว ฿259 ต่อเดือน ถึงวันที่ 6 ม.ค. 2570 จากนั้น ฿349 มีให้เลือกอีก 5 ขนาด', en: 'Glow launches at THB 259 a month until 6 Jan 2027, then THB 349. Five more sizes to choose from.' },
    art: [['glow', 'names', 'cli', 'sizes'], ['sizes', 'glow', 'names', 'cli'], ['cli', 'sizes', 'glow', 'names']],
    hi: [
      { i: 'clock', th: 'Glow ฿259 ถึง 6 ม.ค. จากนั้น ฿349', en: 'Glow at THB 259 until 6 January' },
      { i: 'terminal', th: 'ใช้ในแชต โค้ด และ Codex ได้', en: 'Works in chat, code and Codex' },
      { i: 'check', th: 'แพลนเดิมยังมีครบ ราคาเท่าเดิม', en: 'All other plans stay at the same price' },
    ],
    go: [
      { t: { th: 'ดูแพลน', en: 'See the plans' }, l: [
        { i: 'percent', th: 'เลือกแพลน ChatGPT', en: 'Choose a ChatGPT-model plan', href: '/plans?only=1' },
        { i: 'terminal', th: 'ต่อ Codex กับ Kyber', en: 'Connect Codex to Kyber', href: '/coding' },
      ] },
    ],
    d: [
      { th: 'ราคาต่อเดือน: Glow ฿259 · Beam ฿699 · Flare ฿1,490 · Blaze ฿3,490 · Radiant ฿6,990 และ Zenith ฿17,500 สำหรับองค์กร เลือกได้ที่หน้าแพลน แท็บ ChatGPT', en: 'Per month: Glow THB 259, Beam THB 699, Flare THB 1,490, Blaze THB 3,490, Radiant THB 6,990, and Zenith THB 17,500 for organisations. Find them on the Plans page, under the ChatGPT tab.' },
      { th: 'Glow เป็นราคาเปิดตัว ฿259 ถึงสิ้นวันที่ 6 ม.ค. 2570 หลังจากนั้น ฿349 ต่อเดือน การต่ออายุหลังวันนั้นคิด ฿349', en: 'Glow is at its launch price of THB 259 until the end of 6 January 2027 (Thai time), then THB 349 a month. Renewals after that date cost THB 349.' },
      { th: 'ลิมิตของแพลนใช้กับโมเดล ChatGPT เท่านั้น เช่น 6.3 Astra, 6.2 Sol, 6 Luna และ ChatGPT Image 2.6 ส่วนโมเดลค่ายอื่นใช้ได้โดยหักจากเครดิต', en: 'The plan limit covers ChatGPT models only, such as 6.3 Astra, 6.2 Sol, 6 Luna and ChatGPT Image 2.6. Models from other companies are paid from your credit.' },
      { th: 'ใช้ได้ใน Chat, Code, OpenDex และต่อกับ Codex ด้วย API key · Kyber เป็นบริการอิสระ ไม่ใช่บริการของ OpenAI', en: 'Use them in Chat, Code and OpenDex, or connect Codex with an API key. Kyber is an independent service and is not run by OpenAI.' },
      { th: 'แพลนที่ชำระตั้งแต่ 1 ม.ค. 2570: Glow, Beam และ Flare ใช้ได้ไม่เกิน 20% ของลิมิตเดือนใน 4 ชั่วโมง และ 50% ในหนึ่งสัปดาห์ · Blaze มีเฉพาะรอบสัปดาห์ 50%', en: 'Paid from 1 January 2027: Glow, Beam and Flare allow up to 20% of the monthly limit in 4 hours and 50% in a week. Blaze only has the weekly window, 50%.' },
      { th: 'Radiant และ Zenith ไม่มีรอบ ใช้ลิมิตของเดือนได้ต่อเนื่อง · Zenith ใช้ลิมิตร่วมกันได้ 20 ที่นั่ง · แพลนเดิมทุกแพลนยังเปิดขาย ราคาและลิมิตเท่าเดิม', en: 'Radiant and Zenith have no windows, so you can use the whole month without a break. Zenith shares one limit across 20 seats. All other plans stay on sale with the same prices and limits.' },
    ] },
  { v: '1.5', at: Date.parse('2027-01-01T00:05:00+07:00'),
    t: { th: 'ให้ Dex ทำงานบนบัญชี AI ของคุณเองได้ และ AI ตรวจโค้ดกับหน้าเว็บของตัวเองก่อนส่ง', en: 'A Dex can work on your own AI accounts, and the AI checks its own code and pages before you get them' },
    h: { th: 'ใช้บัญชี AI ของคุณเองได้', en: 'works with your own AI accounts' },
    s: { th: 'Dex ทำงานผ่าน Claude Code, Codex และโปรแกรมอื่นในคอมได้ โค้ดและหน้าเว็บถูกตรวจก่อนถึงคุณ', en: 'A Dex works through Claude Code, Codex and more on your computer. Code and pages are checked first.' },
    art: [['accts', 'icons', 'full', 'mend'], ['tried', 'acct', 'icons', 'math'], ['full', 'mend', 'accts', 'tried']],
    hi: [
      { i: 'user', th: 'ต่อได้หลายค่าย ไม่จำกัดจำนวนบัญชี', en: 'Many companies, any number of accounts' },
      { i: 'shield', th: 'โค้ดถูกตรวจและแก้ก่อนถึงคุณ', en: 'Code is checked and fixed first' },
      { i: 'image', th: 'หน้าเว็บใช้ไอคอนที่วาดจริง', en: 'Web pages use drawn icons' },
    ],
    go: [
      { t: { th: 'ใช้บัญชี AI ของคุณ', en: 'Use your AI accounts' }, l: [
        { i: 'user', th: 'เพิ่มบัญชี AI ใน OpenDex', en: 'Add AI accounts in OpenDex', href: '/dex?tab=Accounts' },
        { i: 'download', th: 'โหลดแอปคอมรุ่นล่าสุด', en: 'Get the latest desktop app', href: '/download' },
      ] },
      { t: { th: 'ให้ AI สร้างให้', en: 'Let the AI build it' }, l: [
        { i: 'globe', th: 'ทำหน้าเว็บร้านกาแฟ', en: 'A web page for a coffee shop', kind: 'visual', say: { th: 'ทำหน้าเว็บร้านกาแฟให้หน่อย มีเมนู 6 อย่างพร้อมราคา เวลาเปิดร้าน และปุ่มโทรสั่ง เปิดบนมือถือต้องอ่านง่าย', en: 'Make a web page for a coffee shop with six drinks and prices, opening hours and a button to call. It has to read well on a phone.' } },
        { i: 'code', th: 'เขียนสคริปต์สรุปยอดขายจาก CSV', en: 'A script that sums up sales from a CSV', kind: 'program', say: { th: 'เขียนสคริปต์ Python อ่านไฟล์ CSV รายการขาย แล้วสรุปยอดขายรายวันกับสินค้าขายดี 5 อันดับ ถ้าเจอแถวที่ข้อมูลไม่ครบให้บอกว่าแถวไหน', en: 'Write a Python script that reads a CSV of sales and sums them up by day, with the five best sellers. If a row is incomplete, say which one.' } },
        { i: 'bank', th: 'คิดค่างวดกู้บ้านพร้อมสูตร', en: 'Home loan payment with the formula', tool: 'thai_money', say: { th: 'กู้บ้าน 3 ล้านบาท ดอกเบี้ย 4.5% ต่อปี ผ่อน 30 ปี ค่างวดเดือนละเท่าไร และดอกเบี้ยรวมเท่าไร ขอสูตรด้วย', en: 'What is the monthly payment on a 3 million baht home loan at 4.5% a year over 30 years, and the total interest? Show the formula.' } },
      ] },
    ],
    d: [
      { th: 'OpenDex (แพลน Lite ขึ้นไป) ให้ Dex ทำงานบนบัญชี AI ของคุณได้ กี่บัญชีก็ได้ ผ่าน Claude Code, Codex, Gemini CLI, Grok Build, Copilot CLI, Qwen Code, Kimi Code หรือ OpenCode ในคอม', en: 'OpenDex (Lite plan and up): a Dex can work on your own AI accounts, as many as you have, through Claude Code, Codex, Gemini CLI, Grok Build, Copilot CLI, Qwen Code, Kimi Code or OpenCode.' },
      { th: 'ใช้แอปคอมรุ่น 0.25 ขึ้นไป คุณล็อกอินเอง Kyber ไม่เห็นรหัสผ่านและไม่หักลิมิต บัญชีเต็มกลางงาน Dex หยุดถามก่อน การใช้บัญชีต้องทำตามเงื่อนไขของแต่ละค่าย ซึ่งคุณเป็นผู้รับผิดชอบ', en: 'Needs desktop app 0.25 or later. You sign in yourself, Kyber never sees your password and uses no limit. If an account fills up, the Dex asks. Following each company’s terms is up to you.' },
      { th: 'โค้ดที่ AI เขียนถูกตรวจหาจุดผิดและช่องโหว่ก่อนถึงคุณ แพลนแบบเสียเงินได้ลองรันโปรแกรมใหม่กับชุดทดสอบที่ AI เขียนด้วย เจอที่ผิดก็แก้ในคำตอบเดียวกัน', en: 'Code is checked for mistakes and security holes before you get it. On paid plans a new program is also run against tests the AI writes, and faults are fixed in the same answer.' },
      { th: 'หน้าเว็บใหม่มีภาพเปิดที่วาดให้ ใช้ไอคอนที่วาดจริงแทนอิโมจิ ปุ่มกับตัวหนังสือพอดีมือถือ และ AI เปิดดูหน้าที่ทำแล้วเก็บงานก่อนส่ง', en: 'New web pages open with a drawn picture, use drawn icons instead of emoji, and have buttons and text sized for phones. The AI looks at its page and tidies it first.' },
      { th: 'คำสั่งที่กำกับ AI เขียนใหม่ทั้งชุด เว้นช่องให้เติมแทนการแต่งข้อมูล สั่งความยาวไว้ก็นับให้ก่อนส่ง นิยายมีกติกาของตัวเอง คำภาษาอื่นที่หลุดกลางคำไทยถูกแก้โดยไม่หักลิมิตเพิ่ม', en: 'The AI’s instructions are rewritten: blanks instead of made-up facts, a length you ask for is counted, stories have their own rules. Stray foreign words in Thai are fixed at no cost to your limit.' },
      { th: 'หน้า Code เก็บไฟล์ที่มีตัวอย่างโค้ดข้างใน เช่น README ครบทั้งไฟล์ และทำต่อจนงานเสร็จ โมเดลที่คิดนานเกินไปจะหยุดคิดแล้วเขียนคำตอบ สูตรคณิตศาสตร์หลายบรรทัดแสดงครบ', en: 'Code saves files with code samples inside (a README, say) whole and goes on until the job is done. A model that thinks too long stops and writes. Long formulas are drawn in full.' },
    ] },
  { v: '1.4.1', at: Date.parse('2026-12-31T17:00:00+07:00'),
    t: { th: 'ลิมิตของบางแพลนมีรอบ 4 ชั่วโมงและรอบสัปดาห์ เริ่มกับแพลนที่ชำระตั้งแต่ 1 ม.ค. 2570 ราคาและลิมิตเดือนเท่าเดิม', en: 'Some plans get a 4-hour and a weekly limit window, for plans paid from 1 Jan 2027. Prices and monthly limits stay the same' },
    h: { th: 'ลิมิตแบบมีรอบ เริ่ม 1 ม.ค.', en: 'limit windows from 1 Jan' },
    s: { th: 'Plus และ Pro ใช้ได้ 20% ต่อ 4 ชั่วโมง และ 50% ต่อสัปดาห์ ราคาและลิมิตของเดือนเท่าเดิม', en: 'Plus and Pro: 20% per 4 hours and 50% per week. Prices and monthly limits stay the same.' },
    art: [['same', 'win', 'span', 'again'], ['win', 'span', 'again', 'same'], ['again', 'same', 'win', 'span']],
    hi: [
      { i: 'user', th: 'จ่ายไว้แล้ว ใช้แบบเดิมได้จนครบเวลา', en: 'Time already paid for keeps the old rule' },
      { i: 'percent', th: 'Go, Lite, Eternal และ Team ใช้แบบเดิม', en: 'Go, Lite, Eternal and Team: no change' },
      { i: 'clock', th: 'เห็นว่าเหลือเท่าไร เริ่มใหม่เมื่อไร', en: 'See what is left and when it resets' },
    ],
    go: [],
    d: [
      { th: 'มีผลกับแพลนที่ชำระตั้งแต่ 1 ม.ค. 2570 เวลา 00:00 น. สิ่งที่เพิ่มคือเพดานของแต่ละรอบ ส่วนราคาแพลน ลิมิตของเดือน และการหักลิมิตของแต่ละโมเดลไม่เปลี่ยน', en: 'Applies to plans paid from 00:00 on 1 January 2027 (Thai time). What is new is a cap for each window. Plan prices, monthly limits and what each model takes from the limit do not change.' },
      { th: 'Plus และ Pro ใช้ได้ไม่เกิน 20% ของลิมิตเดือนใน 4 ชั่วโมง และไม่เกิน 50% ในหนึ่งสัปดาห์ · Max และ Max x5 มีเฉพาะรอบสัปดาห์ 50% · Max 7 วัน มีเฉพาะรอบ 4 ชั่วโมง 20%', en: 'Plus and Pro: up to 20% of the monthly limit in 4 hours and 50% in a week. Max and Max x5: only the weekly window, 50%. Max 7 days: only the 4-hour window, 20%.' },
      { th: 'Go, Lite, Eternal, Team 3 และ Team 5 ไม่มีรอบเพิ่ม ใช้ลิมิตของแพลนได้ต่อเนื่องเหมือนเดิม', en: 'Go, Lite, Eternal, Team 3 and Team 5 get no extra window. You can use the whole limit of the plan without a break, as before.' },
      { th: 'แพลนที่ชำระไว้ก่อนเวลานั้นใช้แบบเดิมได้จนครบเวลาที่จ่ายไว้ รวมถึงสลิปที่ส่งก่อนเที่ยงคืนแต่ยังรอตรวจ ถ้าต่ออายุล่วงหน้า แบบใหม่เริ่มหลังเวลาเดิมหมด', en: 'Plans paid before that keep the old rule until the time you paid for ends, including slips sent before midnight that are still being checked. Renew early and the new rule starts after that time.' },
      { th: 'รอบ 4 ชั่วโมงเริ่มนับเมื่อส่งข้อความแรก เมื่อรอบไหนเต็ม รอให้ครบเวลาแล้วใช้ต่อได้ หรือใช้เครดิตต่อได้ทันที ลิมิตของเดือนส่วนที่ยังไม่ได้ใช้ยังอยู่จนจบรอบเดือน', en: 'The 4-hour window starts with your first message. When a window is full, go on after it resets, or use credit right away. The rest of your monthly limit stays yours until the month ends.' },
      { th: 'เราแบ่งเป็นรอบเพื่อไม่ให้ลิมิตทั้งเดือนหมดในงานเดียว ใช้เหมือนกันใน Chat, Code, OpenDex และ API หน้าเว็บบอกว่าแต่ละรอบใช้ไปกี่ % เริ่มใหม่เมื่อไร และเตือนก่อนเต็ม', en: 'The windows keep one job from using up a whole month. They work the same in Chat, Code, OpenDex and the API. The site shows how much of each is used, when it resets, and warns you before it fills.' },
    ] },
  { v: '1.4', at: Date.parse('2026-12-31T00:05:00+07:00'),
    t: { th: 'แถบงานข้างแชต เห็นผลงาน ไฟล์ที่ถูกแก้ แผน และแหล่งข้อมูลในที่เดียว', en: 'A work panel beside the chat: the result, the changed files, the plan and the sources in one place' },
    h: { th: 'เห็นงานของ AI ข้างแชต', en: 'puts the work beside the chat' },
    s: { th: 'ดูผลงาน ไฟล์ที่ถูกแก้ แผน และแหล่งข้อมูลของงานได้จากแถบด้านขวา', en: 'One panel on the right holds the result, the changed files, the plan and the sources.' },
    art: [['plan', 'fixed', 'live', 'found'], ['side', 'live', 'diff', 'plan'], ['diff', 'found', 'plan', 'fixed']],
    hi: [
      { i: 'expand', th: 'เปิดผลงานข้างแชต ชี้จุดแล้วสั่งแก้', en: 'Point at the result and ask for a fix' },
      { i: 'compare', th: 'เห็นบรรทัดหรือช่องที่ถูกแก้', en: 'See each line or cell that changed' },
      { i: 'percent', th: 'Opus และ Sonnet คำขอยาวไม่คิดเพิ่มแล้ว', en: 'Long Opus and Sonnet requests cost less' },
    ],
    go: [
      { t: { th: 'ลองกับงานจริง', en: 'Try it on a real job' }, l: [
        { i: 'globe', th: 'ทำหน้าเว็บจองโต๊ะร้าน', en: 'Build a table booking page', tool: 'web_search', say: { th: 'ค้นเว็บหาวันหยุดราชการไทยปี 2570 แล้วทำหน้าเว็บให้ลูกค้าจองโต๊ะร้านกาแฟ ปิดวันหยุดไว้ พร้อมอ้างอิง', en: 'Search the web for Thailand\u2019s public holidays in 2027, then build a page where customers book a caf\u00e9 table, with holidays closed and sources given.' } },
        { i: 'sheet', th: 'ตรวจสูตรและตัวเลขใน Excel', en: 'Check formulas and numbers in Excel', file: '.xlsx', tool: 'check_sheet', say: { th: 'ตรวจไฟล์ Excel ที่แนบ หาสูตรที่ผิด แถวที่ตกหล่นจากยอดรวม และข้อมูลซ้ำ', en: 'Check the attached Excel file for wrong formulas, rows left out of the totals, and duplicates.' } },
        { i: 'dash', th: 'ทำแดชบอร์ดจาก Excel', en: 'Dashboard from an Excel file', file: '.xlsx', tool: 'make_dashboard', say: { th: 'ทำแดชบอร์ดจากไฟล์ Excel ที่แนบ ให้แตะกราฟแล้วกรองข้อมูลได้ และบอกตัวเลขที่ผิดปกติ', en: 'Make a dashboard from the attached Excel file. Let me tap a chart to filter it, and point out unusual numbers.' } },
      ] },
    ],
    d: [
      { th: 'หน้าแชตบนเว็บและแอปคอมมีแถบงานด้านขวา รวมผลงาน ไฟล์ แผน และแหล่งข้อมูล จอกว้างเปิดเองเมื่อ AI เริ่มทำงาน (ปิดได้ในแท็บแผน) มือถือกดปุ่มข้างปุ่มสามจุด แอป Android รุ่นทดลองยังไม่มี', en: 'Chat on the web and in the desktop app has a work panel. It opens by itself on wide screens (switch: end of the Plan tab). On a phone, use the button by the three dots. Not in the Android beta yet.' },
      { th: 'ผลงาน: หน้าเว็บ เอกสาร ตาราง และสไลด์เปิดข้างแชต ชี้จุดหรือช่องที่อยากแก้แล้วสั่ง AI ต่อได้ และกด Publish หน้าเว็บจากแถบได้ (แพลน Lite ขึ้นไป)', en: 'Result: pages, documents, sheets and slides open beside the chat. Point at a part or a cell and tell the AI what to change, or publish a page from the panel (Lite plan and up).' },
      { th: 'ไฟล์: เทียบของเดิมกับของที่แก้ เป็นบรรทัดในโค้ดและเอกสาร เป็นช่องใน Excel พร้อมผลทดสอบและข้อความที่โค้ดพิมพ์ออกมา', en: 'Files: the old and the new side by side, line by line in code and documents, cell by cell in Excel, with test results and what the code printed.' },
      { th: 'แผน: เสร็จกี่ขั้น กำลังทำอะไร และเรื่องไหนรอคุณ ตอบหรืออนุมัติได้ในแถบ · แหล่งข้อมูล: เว็บที่ AI อ่าน หน้าที่ใช้ในคำตอบ ไฟล์ที่แนบ และความจำที่ AI เห็น', en: 'Plan: steps done, the step in progress and what waits for you. Answer right there. Sources: the sites read, the pages used in the answer, your files and the memories the AI sees.' },
      { th: 'ลิมิตแพลน: Claude Opus และ Sonnet ที่ยาวเกิน 272K ไม่คิดเพิ่ม แอปคอมและ Claude Code ที่ตั้งค่าใหม่ย่องานยาวเร็วขึ้น ลิมิตจึงหมดช้าลง ใช้ไปครึ่งหนึ่งมีคำเตือนพร้อมโมเดลที่เบากว่า', en: 'Plan limit: Claude Opus and Sonnet over 272K cost no extra. The desktop app and newly set up Claude Code shorten long work sooner, so your limit lasts longer. You get a notice from 50% used.' },
      { th: 'แก้อาการที่บางหน้าขึ้นว่า "Worker threw exception" ต้นเหตุอยู่ที่เซิร์ฟเวอร์ของเรา ถ้ามีเรื่องไม่คาดคิดอีกจะมีปุ่มลองใหม่ และหน้าแพลนบอกจำนวนข้อความจากการใช้จริงแล้ว', en: 'Fixed: some pages could show "Worker threw exception" because of our servers. If something unexpected happens now, you get a Try again button. The plans page shows message counts from real use.' },
    ] },
  { v: '1.3', at: Date.parse('2026-12-30T00:05:00+07:00'),
    t: { th: 'โลโก้เว็บในผลค้นหา กดเลขอ้างอิงเปิดหน้าต้นทางได้ และ Wallet เปลี่ยนชื่อเป็นเครดิต', en: 'Website logos in search results, citations that open the source, and Wallet is now called credit' },
    h: { th: 'เห็นว่าคำตอบมาจากเว็บไหน', en: 'shows where answers come from' },
    s: { th: 'ดูได้ทันทีว่า AI อ่านเว็บไหน และข้อมูลแต่ละข้อมาจากหน้าใด', en: 'See at a glance which sites the AI read and which page each fact came from.' },
    art: [['ask', 'marks', 'cite', 'page'], ['found', 'credit', 'cite', 'page'], ['marks', 'page', 'found', 'ask']],
    hi: [
      { i: 'globe', th: 'เห็นโลโก้ของเว็บที่ AI ค้นและอ่าน', en: 'Logos of the sites the AI reads' },
      { i: 'book', th: 'กดเลขอ้างอิงแล้วเปิดหน้าต้นทาง', en: 'Tap a number to open its source' },
      { i: 'wallet', th: 'Wallet ชื่อใหม่คือเครดิต ยอดเท่าเดิม', en: 'Wallet is now credit, same balance' },
    ],
    go: [
      { t: { th: 'พิมพ์สั่งได้เลย', en: 'Just ask' }, l: [
        { i: 'news', th: 'สรุปข่าววันนี้พร้อมแหล่งที่มา', en: 'Today\u2019s news with sources', tool: 'web_search', say: { th: 'ค้นเว็บแล้วสรุปข่าวเด่นในไทยวันนี้ 5 เรื่อง พร้อมอ้างอิงแต่ละเรื่อง', en: 'Search the web and sum up today\u2019s five main stories in Thailand, with a source for each.' } },
        { i: 'compare', th: 'เทียบตัวเลือกจากหลายเว็บ', en: 'Compare options across sites', tool: 'web_search', say: { th: 'ค้นเว็บแล้วเทียบหูฟังไร้สายไม่เกิน 3,000 บาทที่คนแนะนำมากในปีนี้ ทำเป็นตารางพร้อมอ้างอิง', en: 'Search the web and compare wireless earphones under 3,000 baht that people recommend this year, in a table with sources.' } },
        { i: 'image', th: 'ทำหน้าเว็บที่ใส่โลโก้จริง', en: 'Build a page with real logos', tool: 'web_search', say: { th: 'ค้นเว็บแล้วทำหน้าเว็บเทียบ React, Vue และ Svelte ใส่โลโก้ของแต่ละตัว พร้อมอ้างอิง', en: 'Search the web and build a page that compares React, Vue and Svelte, with the logo of each and sources.' } },
      ] },
      { t: { th: 'เครดิตของคุณ', en: 'Your credit' }, l: [
        { i: 'user', th: 'ดูเครดิตและประวัติ', en: 'See your credit and its history', href: '/account' },
        { i: 'wallet', th: 'เติมเครดิต', en: 'Top up credit', href: '/plans?topup=1' },
      ] },
    ],
    d: [
      { th: 'ค้นเว็บแล้วเห็นโลโก้ของแต่ละเว็บ รวมธนาคาร มหาวิทยาลัย และหน่วยงานไทย ทั้งในขั้นตอนที่ AI ทำและในแหล่งที่มา ใช้ได้ใน Chat, Code, OpenDex, Deep research และแอป Android รุ่นทดลอง', en: 'Web results show each site\u2019s logo, Thai banks and agencies included, in the AI\u2019s steps and in the sources. In Chat, Code, OpenDex, Deep research and the Android beta.' },
      { th: 'เลขอ้างอิงมีโลโก้ของเว็บ กดแล้วเปิดหน้าต้นทาง และเมื่อให้ AI ทำหน้าเว็บ สไลด์ หรือ Word จากข้อมูลที่ค้น AI ใส่โลโก้ของเว็บให้ได้ ไฟล์ Word มีรูปกับลิงก์ที่กดได้แล้ว', en: 'Numbers in an answer carry the site\u2019s logo and open its page. Pages, slides and Word files made from a search can show those logos, and Word files keep pictures and links.' },
      { th: 'หน้าตัวอย่างใน Code, Chat และ OpenDex ใช้ได้เหมือนเว็บจริง กดลิงก์ไปหน้าอื่น ส่งฟอร์ม หรือกดเริ่มใหม่แล้วหน้าไม่ว่างอีก หน้าที่บันทึกข้อมูลเปิดจากลิงก์แชร์ได้แล้ว และจำไว้จนปิดหน้า', en: 'Previews in Code, Chat and OpenDex work like a real site: links to other pages, forms and start-again buttons no longer leave it empty. Shared pages that save data now open and keep it until closed.' },
      { th: 'Wallet เปลี่ยนชื่อเป็นเครดิต ยอดเงิน ราคา และวิธีใช้เหมือนเดิม และยังแสดงเป็นบาท ส่วนยอดที่ใช้ได้กับโมเดลเดียวเรียกว่ายอดเฉพาะโมเดล และยอดที่ได้เพิ่มเรียกว่ายอดแถม', en: 'Wallet is now called credit. Your balance, the prices and how it works stay the same, still in baht. A balance for one model and a bonus have their own names.' },
      { th: 'ปุ่ม Publish เปลี่ยนจากรูปลูกโลกเป็นจรวด และทุกหน้าบอกตรงกันแล้วว่าเผยแพร่เว็บ แชร์ Artifact บอทตอบแชต และตั้งเวลางาน เริ่มใช้ได้ที่แพลน Lite ไม่รวมแพลน Go', en: 'The Publish button now shows a rocket. Every page now says that publishing, sharing Artifacts, chat bots and scheduled jobs start with the Lite plan. The Go plan does not include them.' },
      { th: 'ปุ่มบนกล่องโค้ดในแชตเห็นชัดในธีมสว่างและอยู่บรรทัดเดียวบนมือถือ กดดาวน์โหลดแล้วหน้าเว็บไม่โหลดใหม่หรือเปลี่ยนภาษาเองอีก และได้ชื่อไฟล์เต็ม ส่วน Publish (Lite) เปิดหน้าแพลน Lite', en: 'Code box buttons in Chat are clear in the light theme and fit one line on phones. Download keeps the full file name and no longer reloads the page in Thai. Publish (Lite) opens the Lite plan.' },
    ] },
  { v: '1.2', at: Date.parse('2026-12-29T00:30:00+07:00'),
    t: { th: 'AI ตัวที่สองตรวจงานก่อนส่ง เห็นสถานะทุกงานในที่เดียว และ Dex หลายตัวทำงานพร้อมกันบนคอมของคุณ', en: 'A second AI checks the work, one list for every job, and several Dex at once on your computer' },
    h: { th: 'ตรวจงานให้ก่อนส่งถึงคุณ', en: 'checks the work before you get it' },
    s: { th: 'เปิดด้วยคำสั่ง /check แล้ว AI อีกตัวจะอ่านงานทั้งชิ้น จุดที่ผิดถูกแก้ก่อนงานถึงมือคุณ', en: 'Turn on /check and a second AI reads the finished work. Faults get fixed before you see it.' },
    art: [['three', 'work', 'sw', 'desk'], ['chk', 'board', 'rule', 'wait'], ['desk', 'wait', 'work', 'three']],
    hi: [
      { i: 'shield', th: 'AI อีกตัวตรวจงาน จุดผิดถูกแก้ก่อนส่ง', en: 'A second AI checks, faults get fixed' },
      { i: 'layers', th: 'เห็นทุกงานว่ากำลังทำ รอคุณ หรือเสร็จ', en: 'Every job: working, waiting or done' },
      { i: 'monitor', th: 'Dex ทำงานพร้อมกันบนคอมของคุณ', en: 'Several Dex at once on your computer' },
    ],
    go: [
      { t: { th: 'ให้ AI อีกตัวตรวจงาน', en: 'Have the work checked' }, l: [
        { i: 'msg', th: 'เปิดตรวจงานในแชต', en: 'Turn on checking in Chat', href: '/chat?text=%2Fcheck' },
        { i: 'code', th: 'เปิดตรวจงานในหน้า Code', en: 'Turn on checking in Code', href: '/code?text=%2Fcheck' },
      ] },
      { t: { th: 'ทีม Dex', en: 'Your Dex team' }, l: [
        { i: 'layers', th: 'เปิดกระดานงานของ OpenDex', en: 'Open the OpenDex board', href: '/dex?tab=Tasks' },
        { i: 'monitor', th: 'ให้ Dex ทำงานบนคอมของคุณ', en: 'Let Dex work on your computer', href: '/dex?tab=Computer' },
      ] },
    ],
    d: [
      { th: 'พิมพ์ /check ในแชตหรือ Code เพื่อให้ AI อีกตัวตรวจงานก่อนส่ง จุดที่ผิดถูกแก้แล้วตรวจซ้ำ ปกติปิดไว้ เปิดแล้วหักลิมิตเพิ่มตามโมเดลที่ตรวจ', en: 'Type /check in Chat or Code to have a second AI check the work first. Faults get fixed and checked again. It is off by default, and checking uses some of your limit.' },
      { th: 'จุดผิดที่อาจเกิดซ้ำมีปุ่มให้เก็บเป็นกฎ กดรับครั้งเดียว AI จะทำตามในงานต่อไป ดู แก้ หรือลบกฎได้ทุกเมื่อ', en: 'A fault that could come back is offered as a rule. Accept it once and the AI follows it from then on. You can see, change or delete your rules at any time.' },
      { th: 'แถบข้างบอกสถานะทุกงานในที่เดียว ว่ากำลังทำ รอคุณ หรือเสร็จแล้วยังไม่ได้เปิดดู ทั้งแชต Code งานเบื้องหลัง Kyber Cloud และ OpenDex', en: 'The side list shows every job in one place: working, waiting for you, or finished and not opened yet. It covers Chat, Code, background work, Kyber Cloud and OpenDex.' },
      { th: 'OpenDex มีกระดานงานใหม่ การ์ดย้ายช่องเองตั้งแต่รอทำจนถึงเสร็จ พร้อมจอเล็กที่แสดงว่า Dex แต่ละตัวกำลังทำอะไร', en: 'OpenDex has a new board. Cards move by themselves from To do to Done, each with a small live screen of what that Dex is doing.' },
      { th: 'Dex ทำงานบนคอมของคุณพร้อมกันได้สูงสุด 3 งาน แต่ละงานมีสำเนาโฟลเดอร์และเบราว์เซอร์ของตัวเอง เสร็จแล้วรวมไฟล์กลับให้ แม้แก้ไฟล์เดียวกัน (แอปคอม 0.24.1 ขึ้นไป)', en: 'Up to three Dex jobs run at once on your computer, each with its own copy of the folder and its own browser. Their files are joined for you, even when they edit the same one (desktop app 0.24.1+)' },
      { th: 'หน้าแพลนเลื่อนเลือกแพลนได้เหมือนแถบ effort ตัวเลขเปลี่ยนตามทันที และเทียบทุกแพลนได้ด้านล่าง รวมแพลนลอง 7 วันและแพลนทีม ราคาและลิมิตเท่าเดิม', en: 'Slide to pick a plan, the same way you set effort, and see at once what it gives. Every plan is listed below, 7-day trials and team plans included. Prices and limits have not changed.' },
    ] },
  { v: '1.1', at: Date.parse('2026-12-28T15:00:00+07:00'),
    t: { th: 'เครื่องมืองานเอกสาร 18 อย่าง เครื่องมือเขียนโค้ดใหม่ 8 อย่าง และแอป Android รุ่นทดลอง', en: '18 tools for office work, 8 new coding tools, and an Android app in beta' },
    h: { th: 'ทำงานเอกสารให้คุณได้แล้ว', en: 'does your office work' },
    s: { th: 'แนบไฟล์ในแชตแล้วบอกว่าอยากได้อะไร Kyber แก้ให้แล้วส่งไฟล์กลับมาใช้ต่อได้เลย', en: 'Attach a file in Chat, say what you need, and get the finished file back.' },
    art: [['cert', 'rota', 'pdf', 'quiz'], ['dash', 'word', 'stat', 'cells'], ['run', 'net', 'app', 'up']],
    hi: [
      { i: 'copy', th: 'ทำเกียรติบัตรหลายร้อยใบจากรายชื่อ', en: 'Hundreds of certificates from a list' },
      { i: 'pie', th: 'คำนวณแบบสอบถาม พร้อมตารางบทที่ 4', en: 'Survey statistics with report tables' },
      { i: 'code', th: 'ทำโปรเจกต์ที่โหลดมาให้เปิดใช้ได้', en: 'Gets a downloaded project running' },
    ],
    go: [
      { t: { th: 'แนบไฟล์แล้วส่งได้เลย', en: 'Attach a file and send' }, l: [
        { i: 'copy', th: 'ทำเกียรติบัตรหรือจดหมายทั้งรายชื่อ', en: 'Certificates or letters for a list', file: '.docx, .xlsx', tool: 'mail_merge', say: { th: 'ทำเอกสารจากแบบ Word ที่แนบให้ครบทุกคนในรายชื่อ Excel ที่แนบ แล้วรวมเป็นไฟล์เดียวให้โหลด', en: 'Use the attached Word template to make one document for every person in the attached Excel list, and give me one file to download.' } },
        { i: 'pie', th: 'วิเคราะห์แบบสอบถาม ทำบทที่ 4', en: 'Analyse a questionnaire', file: '.xlsx', tool: 'survey_stats', say: { th: 'วิเคราะห์แบบสอบถามจากไฟล์ที่แนบ หาค่าเฉลี่ย S.D. ความเชื่อมั่น และเปรียบเทียบตามเพศกับอายุ แล้วทำตารางบทที่ 4', en: 'Analyse the attached questionnaire: mean, SD, reliability, and differences between groups, with the tables for my report.' } },
        { i: 'layers', th: 'รวม Excel หลายไฟล์ที่หัวไม่ตรงกัน', en: 'Join Excel files that do not match', file: '.xlsx', tool: 'join_sheets', say: { th: 'รวมไฟล์ Excel ที่แนบเป็นตารางเดียว หัวตารางไม่ตรงกันและบางชื่อสะกดต่างกัน แถวไหนจับคู่ไม่ได้ให้แยกไว้ให้ดู', en: 'Merge the attached Excel files into one table. The headings differ and some names are spelled differently. Show me the rows that have no match.' } },
        { i: 'book', th: 'ตรวจรูปแบบเล่มวิทยานิพนธ์', en: 'Check the layout of a thesis', file: '.docx', tool: 'format_thesis', say: { th: 'ตรวจรูปแบบเล่มวิทยานิพนธ์ที่แนบ ระยะขอบ หัวข้อ สารบัญ และเลขตาราง ตามคู่มือของมหาวิทยาลัย แล้วแก้ในไฟล์เดิม', en: 'Check the margins, headings, contents and table numbers of the attached thesis against my university\u2019s manual, and fix them in the same file.' } },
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
        { i: 'terminal', th: 'ทำโปรเจกต์ที่โหลดมาให้รันได้', en: 'Get a downloaded project running', href: '/coding' },
        { i: 'globe', th: 'ลองเว็บตอนเน็ตช้าหรือเซิร์ฟเวอร์ล่ม', en: 'Try your page on a slow or dead net', href: '/code' },
        { i: 'smartphone', th: 'ลองแอป Android ตัวใหม่', en: 'Try the new Android app', href: '/download/android-beta' },
      ] },
    ],
    d: [
      { th: 'ทำเกียรติบัตร จดหมาย หรือสัญญาครั้งละไม่เกิน 1,000 ฉบับจากแบบ Word กับรายชื่อใน Excel และรวม Excel หลายไฟล์ที่หัวหรือชื่อไม่ตรงกัน พร้อมคิดยอดค้างเป็นสูตรให้', en: 'Make up to 1,000 certificates, letters or contracts from a Word template and an Excel list, and join Excel files whose headings or spellings differ, with balances as formulas.' },
      { th: 'วิเคราะห์แบบสอบถาม (ค่าเฉลี่ย S.D. ความเชื่อมั่น t-test, ANOVA) พร้อมตารางบทที่ 4 ตรวจรูปแบบเล่มตามคู่มือมหาวิทยาลัย และตรวจบรรณานุกรมว่างานที่อ้างมีอยู่จริง', en: 'Analyse questionnaires (mean, SD, reliability, t-test, ANOVA) with report tables, check a thesis against the university\u2019s manual, and check that cited works exist.' },
      { th: 'ตรวจ Excel และสไลด์ เทียบเอกสาร กรอกแบบฟอร์ม แก้ Word แบบติดตามการแก้ไข ลบข้อมูลส่วนตัวออกจาก PDF ทำแดชบอร์ดที่กรองได้ วันที่กับสูตรใน Excel แสดงตรงกับไฟล์เดิม', en: 'Check Excel files and slides, compare documents, fill in forms, edit Word with tracked changes, clean up PDFs, and make dashboards. Dates and formulas in Excel files show as in the original.' },
      { th: 'ออกใบเสนอราคาและใบเสร็จ ลบพื้นหลังรูปสินค้า จัดตารางเวร คำนวณภาษีและค่าผ่อน ค้นตัวบทกฎหมายไทย และติวสอบจากไฟล์เรียน', en: 'Make quotations and receipts, clean up product photos, plan a rota, work out Thai tax and loans, look up Thai laws, and study from your own files.' },
      { th: 'งานโค้ด: ลองเว็บตอนเน็ตช้าหรือเซิร์ฟเวอร์ล่ม รับ webhook ซ้อมเปลี่ยนฐานข้อมูล เขียนคู่มือ API ทำโปรเจกต์ที่โหลดมาให้รันได้ และลบโค้ดที่ไม่มีใครใช้', en: 'For code: try a page on a slow or dead net, receive webhooks, rehearse database changes, write the API manual, get a project running, and remove unused code.' },
      { th: 'แอป Android ตัวใหม่เปิดให้ทดลองแล้ว ดาวน์โหลดได้จากหน้าแรกของเว็บ', en: 'The new Android app is open for testing. Download it from the home page.' },
    ] },
];
const num = v => String(v).split('.').map(Number), newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const KEEP = 30 * 864e5, seenOf = u => { try { return String(JSON.parse(u.prefs || '{}').upd || ''); } catch { return ''; } };
/** เวอร์ชันที่ถึงเวลาประกาศแล้ว: ของขึ้นเว็บก่อนได้ หน้าต่างและกระดิ่งขึ้นตามเวลา at */
export const outUpdates = (now = Date.now(), list = UPDATES) => list.filter(x => x.at <= now);
/** อัปเดตที่บัญชีนี้ยังไม่เห็น: ใหม่กว่าวันสมัคร ไม่เกิน 30 วัน ไม่เกิน 3 เวอร์ชัน */
export const unseenUpdates = (u, now = Date.now(), list = UPDATES) => { const seen = seenOf(u); return outUpdates(now, list).filter(x => x.at > u.created_at && x.at > now - KEEP && (!seen || newer(x.v, seen))).slice(0, 3).map(({ v, at, t, d }) => ({ v, at, t, d })); }; // เท่าที่แอปมือถือรุ่นแรกอ่านเป็น ส่วนที่เหลือหน้าต่างดึงจาก /api/updates
/** อัปเดตสำหรับกระดิ่ง (th/en ในรายการเดียว) */
export const updateNotices = (u, now = Date.now(), list = UPDATES) => outUpdates(now, list).filter(x => x.at > u.created_at && x.at > now - KEEP).slice(0, 5).map(x => ({ t: x.at, kind: 'update', text: `อัปเดต Kyber ${x.v}: ${x.t.th}`, en: `Kyber ${x.v} update: ${x.t.en}`, href: '/blog?c=1', v: x.v }));
/** จำว่าบัญชีนี้เห็นถึงเวอร์ชันไหนแล้ว (ใน users.prefs) · รับเฉพาะเวอร์ชันที่มีจริง และไม่ถอยกลับ */
export async function sawUpdate(env, u, v, list = UPDATES) {
  if (!list.some(x => x.v === v)) return false; const seen = seenOf(u); if (seen && !newer(v, seen)) return true;
  await env.DB.prepare("UPDATE users SET prefs=json_set(CASE WHEN json_valid(prefs) THEN prefs ELSE '{}' END,'$.upd',?) WHERE id=?").bind(v, u.id).run(); return true;
}
/** ผู้ใช้แก้สไตล์คำตอบ: เขียน prefs ทับทั้งก้อน จึงต้องพกเวอร์ชันที่เห็นแล้วไปด้วย */
export const keepSeen = (u, p) => { const v = seenOf(u); return v ? { ...p, upd: v } : p; };
