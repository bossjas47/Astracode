/* หน้า /try: กดดูงานที่ AI ทำบน Kyber จริงทีละขั้น แล้วเล่นผลงานได้ ไม่ต้องมีบัญชีหรือแพลน และไม่เรียกโมเดล
   ทุกงานเป็นบันทึกของงานที่ทีม Kyber สั่งจริง: เวลา คะแนน จำนวนจุดที่แก้ และราคา มาจากบันทึกของงานนั้น ห้ามแต่งเพิ่ม
   ข้อมูลหนัก (หน้าเว็บแต่ละรุ่น กล่องที่วัดจากรูป ผลค้นหา คำตอบ) อยู่ใน public/tryjobs/*.json · หน้าเว็บเปิดในกรอบ sandbox ของ /preview.html เท่านั้น
   src/try.js นับว่าเปิดกี่ครั้ง ดูจบกี่ครั้ง กดไปต่อกี่ครั้ง โดยไม่เก็บว่าเป็นใคร */
/* global V1, L4, api, me, site, siteLogo, page, app, esc, md, go, qs, k4Need, k4Head, k4Foot, k4Bind, k4Href, isTrial, fmtPlanPrice, UI1, PAGES */
const TRY = (() => {
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  /** รายการงาน: at = วินาทีจากตอนกดส่ง · v = ฉากที่แสดง [ชนิด, ค่า] · units = ลิมิตที่ใช้ (หน่วยเดียวกับลิมิตแพลน) */
  const jobs = L => [
    { id: 'fair', name: L('ส่งรูปมา ได้หน้าเว็บ', 'From a picture to a web page'), ask: 'ทำหน้าเว็บให้เหมือนรูปนี้', pic: '/tryjobs/fair.webp', alt: L('หน้าเว็บงานวัดที่ AI ทำจากรูป', 'The fair page the AI built from a picture'), model: 'ChatGPT 6.2 Sol', day: L('26 ธ.ค. 2569', '26 Dec 2026'), took: L('5 นาที 52 วินาที', '5 min 52 s'), baht: 4, lim: 2, data: '/tryjobs/fair.json', to: '/chat?text=', play: 1,
      sub: L('AI วัดรูป เขียนหน้าเว็บ เทียบกับรูปเอง แล้วแก้จนใกล้ที่สุด', 'The AI measures the picture, writes the page, compares it with the picture and corrects itself.'),
      steps: [
        { at: 0, h: L('ส่งรูปพร้อมข้อความ', 'A picture and one sentence'), p: L('แนบรูปหน้าเว็บที่อยากได้หนึ่งรูป แล้วพิมพ์ประโยคเดียว', 'One picture of the page we wanted, and one sentence.'), v: ['ask', '/tryjobs/ref.webp'] },
        { at: 24, h: L('วัดรูปเป็นตัวเลข', 'Measures the picture'), p: L('Kyber วัดตำแหน่ง ขนาด และสีจากรูป ได้กล่องสี 122 ชิ้นกับข้อความ 18 บรรทัด AI จึงเขียนตามตัวเลขจริง ในภาพคือ 101 ชิ้นแรกที่บันทึกไว้', 'Kyber measures positions, sizes and colours: 122 shapes and 18 lines of text. The AI writes from real numbers. The first 101 shapes in the record are drawn here.'), v: ['boxes'] },
        { at: 175, h: L('เขียนรุ่นแรก แล้วเทียบกับรูป', 'Writes the first version and compares it'), p: L('ถ่ายหน้าเว็บของตัวเองมาวางเทียบกับรูปที่ส่ง ได้ 88 จาก 100', 'It takes a picture of its own page and compares it with yours: 88 out of 100.'), v: ['page', 0], score: 88, diff: [L('หัวข้อกว้าง 265 px ในรูปกว้าง 249 px', 'The heading is 265 px wide, 249 px in the picture'), L('บางบรรทัดเลื่อนไป 5 px', 'Some lines are 5 px off'), L('ตัวอักษรบนปุ่ม 14 px ในรูป 16 px', 'Button text is 14 px, 16 px in the picture')] },
        { at: 214, h: L('แก้ 12 จุด แต่แย่ลง', 'Changes 12 places, and it gets worse'), p: L('เปลี่ยนฟอนต์และเพิ่มความหนาตัวอักษร พอเทียบใหม่เหลือ 84 AI จึงรู้ว่าทางนี้ผิด', 'It changes the font and thickens the letters. The new comparison says 84, so the AI knows this was the wrong way.'), v: ['page', 1], score: 84, diff: [L('ตัวอักษรดูซ้อนเป็นสองเส้น', 'The letters look doubled'), L('คำว่า ไม่มีใคร กว้าง 221 px ในรูป 268 px', 'The words ไม่มีใคร are 221 px wide, 268 px in the picture')] },
        { at: 252, h: L('แก้ใหม่ ได้ 89', 'Tries again: 89'), p: L('ถอยจากตัวอักษรที่หนาซ้อน ปรับขนาดกับตำแหน่ง แล้วเทียบอีกรอบ', 'It drops the doubled letters, corrects sizes and positions, and compares once more.'), v: ['page', 2], score: 89 },
        { at: 290, h: L('เก็บงานแล้วตอบ', 'Finishes and answers'), p: L('แก้อีกรุ่นแล้วส่งคำตอบ พร้อมบอกว่ารุ่นสุดท้ายนี้ยังไม่ได้เทียบกับรูป', 'One more version, then the answer. It says that this last version has not been compared with the picture yet.'), v: ['page', 3] },
        { at: 319, h: L('Kyber เปิดหน้าเว็บลองกดเอง', 'Kyber opens the page and tries it'), p: L('กดปุ่มในหน้า 6 ปุ่ม เจอ 2 จุดที่ใช้ไม่ได้ แล้วส่งกลับให้ AI แก้', 'It presses 6 buttons, finds 2 things that do not work and hands them back to the AI.'), v: ['page', 3], diff: [L('ลิงก์ วิธีมา ชี้ไปที่ที่ไม่มีในหน้า', 'The link วิธีมา points to a place that does not exist'), L('ปุ่ม ปิด ส่งฟอร์มที่ไม่มีอะไรรับ', 'The ปิด button sends a form that nothing receives')], bad: 1 },
        { at: 345, h: L('แก้เสร็จ ลองเล่นได้เลย', 'Fixed. Try it yourself'), p: L('แก้ทั้งสองจุด และปรับระยะกับขนาดตัวอักษรบนมือถือ งานเสร็จที่ 5:52 กดปุ่มและลิงก์ในหน้านี้ได้จริง', 'Both are fixed, and spacing and text size on phones are better. The job ended at 5:52. The buttons and links in this page work.'), v: ['page', 4] },
      ] },
    { id: 'wage', name: L('ถามเรื่องที่ต้องมีแหล่งอ้างอิง', 'A question that needs sources'), ask: 'ค่าแรงขั้นต่ำปี 2569 แต่ละจังหวัดเท่าไหร่ ขอตัวเลขพร้อมลิงก์ทางการ', tile: 1, model: 'ChatGPT 6.2 Sol', day: L('27 ธ.ค. 2569', '27 Dec 2026'), took: L('1 นาที 9 วินาที', '1 min 9 s'), baht: 0.5, lim: 0, data: '/tryjobs/wage.json', to: '/chat?text=',
      sub: L('ค้น 3 รอบ เปิดประกาศจริง แล้วเช็กตัวเลขกับหน้าที่อ้างก่อนส่ง', 'It searches three times, opens the official notice and checks its numbers against the pages it cites.'),
      steps: [
        { at: 0, h: L('ค้นเว็บรอบแรก', 'First search'), p: L('ได้ 7 หน้า ส่วนใหญ่เป็นข่าวและบทความ ยังไม่ใช่ลิงก์ทางการที่ขอไว้', 'Seven pages, mostly news and articles. None is the official link we asked for.'), v: ['web', 0, 'ค่าแรงขั้นต่ำปี 2569 แต่ละจังหวัดเท่าไหร่ ขอตัวเลขพร้อมลิงก์ทางการ'] },
        { at: 10, h: L('ค้นเฉพาะเว็บกระทรวงแรงงาน', 'Searches the ministry site only'), p: L('AI จำกัดการค้นไว้ที่ mol.go.th แล้วเจอหน้าอัตราค่าจ้างขั้นต่ำ', 'The AI limits the search to mol.go.th and finds the minimum wage page.'), v: ['web', 1, 'ประกาศ อัตราค่าจ้างขั้นต่ำ 2569 ฉบับ 14 site:mol.go.th 337 400'] },
        { at: 23, h: L('เปิดหน้าของกระทรวง', 'Opens the ministry page'), p: L('หน้านี้บอกว่าประกาศฉบับที่ 14 ใช้ตั้งแต่ 1 กรกฎาคม 2568', 'The page says that notice no. 14 has applied since 1 July 2025.'), v: ['quote', 'ตามประกาศคณะกรรมการค่าจ้าง เรื่อง อัตราค่าจ้างขั้นต่ำ (ฉบับที่ 14) ซึ่งได้ประกาศให้มีผลใช้บังคับ ตั้งแต่วันที่ 1 กรกฎาคม 2568 เป็นต้นไป', 'https://www.mol.go.th/อัตราค่าจ้างขั้นต่ำ'] },
        { at: 31, h: L('ค้นอีกรอบเพื่อเทียบตัวเลข', 'Searches again to compare numbers'), p: L('หาหน้าอื่นที่ลงตัวเลขครบทุกจังหวัด แล้วเปิดอ่านหนึ่งหน้า', 'It looks for other pages with every province, and opens one of them.'), v: ['web', 2, '"ค่าจ้างขั้นต่ำ" "337" "356" "ฉบับที่ 14" ราชกิจจานุเบกษา 2568 400 ทุกจังหวัด 17 อัตรา'] },
        { at: 61, h: L('เช็กตัวเลขกับหน้าที่อ้าง', 'Checks the numbers against the sources'), p: L('Kyber เปิดหน้าที่ AI อ้าง แล้วเทียบตัวเลขในคำตอบ', 'Kyber opens the pages the AI cites and compares the numbers in the answer.'), v: ['nums', [[9, L('ตัวเลขที่เทียบกับหน้าที่อ้าง', 'numbers compared with the cited pages')], [1, L('ตัวที่ไม่ตรง ถูกแก้ก่อนส่งคำตอบ', 'did not match and was corrected before the answer was sent')]]] },
        { at: 69, h: L('คำตอบพร้อมลิงก์ทางการ', 'The answer, with the official link'), p: L('เป็นคำตอบของวันที่ 27 ธ.ค. 2569 เช็กประกาศล่าสุดที่กระทรวงก่อนนำไปใช้', 'This is the answer of 27 Dec 2026. Check the latest notice before you use it.'), v: ['answer'] },
      ] },
    { id: 'shop', name: L('ทีม AI สร้างร้านหนังสือ', 'An AI team builds a bookstore'), ask: 'Build "Classic Shelf", a small online bookstore for six public-domain American novels: Moby-Dick, Adventures of Huckleberry Finn, The Scarlet Letter, Little Women, The Red Badge of Courage, The Call of the Wild. Helium writes the catalog with the exact Project Gutenberg ebook link for each book. Astra splits the site across 4 sub-agents (animated hero, book covers, sliding cart, page styles) and assembles one stunning page with rich motion graphics. Helium checks it once. Fast, one pass. No real payment.', pic: '/tryjobs/shop.webp', alt: L('เว็บร้านหนังสือที่ทีม AI ทำ', 'The bookstore site the AI team made'), model: 'OpenDex', day: L('20 ธ.ค. 2569', '20 Dec 2026'), took: L('7 นาที 22 วินาที', '7 min 22 s'), baht: 17, lim: null, data: '/tryjobs/shop.json', to: '/dex', play: 1,
      sub: L('หัวหน้าทีมแบ่งงาน คนหนึ่งทำข้อมูล อีกคนทำเว็บ แล้วตรวจกันเอง', 'The lead splits the work, one prepares the data, one builds the site, and they check each other.'),
      steps: [
        { at: 0, h: L('สั่งทีมครั้งเดียว', 'One request to the team'), p: L('บอกว่าอยากได้ร้านหนังสือแบบไหน และใครทำส่วนไหน', 'What kind of bookstore, and who does which part.'), v: ['ask'] },
        { at: 19, h: L('Lead แบ่งงานและประเมินราคา', 'Lead plans the work and the price'), p: L('แบ่งเป็น 3 ขั้น ประเมินไว้ ฿34 แล้วรอให้กดเริ่ม เรากดเริ่มที่ 0:44', 'Three steps, estimated at ฿34. It waits for a go. We pressed start at 0:44.'), v: ['team', 0, 44] },
        { at: 45, h: L('Helium ทำรายการหนังสือ', 'Helium writes the catalog'), p: L('หนังสือ 6 เล่ม พร้อมลิงก์อ่านฟรีของแต่ละเล่มที่ Project Gutenberg ใช้เวลา 17 วินาที', 'Six books, each with its free Project Gutenberg link, in 17 seconds.'), v: ['books', 45, 62] },
        { at: 65, h: L('Astra แยกเป็น 4 ตัวทำพร้อมกัน', 'Astra splits into 4 and works in parallel'), p: L('ส่วนบนของหน้า ปกหนังสือ ตะกร้า และสไตล์ เขียนพร้อมกัน แล้ว Kyber ประกอบเป็นหน้าเดียวที่ 5:52', 'Hero, book covers, cart and styles are written at the same time. Kyber puts them together at 5:52.'), v: ['team', 65, 352] },
        { at: 387, h: L('Helium ตรวจเจอจุดผิดจริง', 'Helium finds a real fault'), p: L('สินค้าหนึ่งเล่มใส่ได้มากสุด 99 แต่ปุ่มบวกยังดูเหมือนกดได้ตอนครบแล้ว Astra จึงเสนอวิธีแก้', 'The cart allows 99 copies of a book, but the plus button still looks active at 99. Astra proposes a fix.'), v: ['team', 370, 405] },
        { at: 423, h: L('Lead ส่งกลับให้แก้ใหม่', 'Lead sends it back'), p: L('วิธีแก้รอบแรกยังผิด Lead เห็นแล้วส่งกลับ ได้วิธีที่ถูกที่ 7:21 และรอให้เราอนุมัติก่อนเปลี่ยนไฟล์', 'The first fix was wrong. Lead noticed and sent it back. The right one came at 7:21 and waited for our approval.'), v: ['team', 405, 442] },
        { at: 442, h: L('เปิดร้านลองเล่นได้เลย', 'Open the shop'), p: L('นี่คือไฟล์ที่ทีมทำเสร็จ ปุ่มบวกตอนครบ 99 ยังไม่ได้แก้ เพราะตอนบันทึกเรายังไม่ได้อนุมัติ ลองหยิบใส่ตะกร้าได้ ไม่มีการจ่ายเงินจริง', 'This is the file the team made. The plus button at 99 is not fixed yet, because we had not approved the change when we saved it. Try the cart: no real payment.'), v: ['page', 0] },
      ] },
    { id: 'bangkok', name: L('โมเดลกรุงเทพ 3\u00a0มิติ ด้วย Codex', 'Bangkok in 3D, with Codex'), ask: 'อ่าน BRIEF.md กับ AGENTS.md แล้วทำเว็บนี้ให้เสร็จทั้งเว็บ เทสต์ต้องผ่าน เปิดดูภาพหน้าจอของตัวเองทั้งมือถือและคอม ทั้งกลางวันและกลางคืน แล้วแก้จนสวยจริงก่อนส่งงาน', pic: '/posts/bangkok-evening.webp', alt: L('โมเดลกรุงเทพ 3 มิติในเบราว์เซอร์', 'The 3D model of Bangkok in the browser'), model: 'Codex', day: L('24-25 ธ.ค. 2569', '24-25 Dec 2026'), took: L('3 ชั่วโมง 15 นาที', '3 h 15 min'), baht: 447, lim: null, to: '/coding',
      sub: L('สั่ง 7 รอบในโปรแกรมเขียนโค้ดที่ต่อกับ Kyber เห็นทั้งรอบที่พลาดและรอบที่ผ่าน', 'Seven requests in a coding tool connected to Kyber, including the rounds that went wrong.'),
      steps: [
        { r: 1, t: L('33 นาที · ฿29', '33 min · ฿29'), h: L('ได้เมืองครบ แต่หน้าตาไม่ผ่าน', 'The whole city, but the look fails'), p: L('รอบแรกใช้ ChatGPT 6.2 Sol ได้ตึก 155,316 หลัง เทสต์ผ่าน 16 ข้อ แต่หน้าตาเหมือนแดชบอร์ดสำเร็จรูป', 'Round one used ChatGPT 6.2 Sol: 155,316 buildings and 16 tests passed, but it looked like a ready-made dashboard.'), v: ['say', '/posts/bangkok-first.webp', ['สาเหตุคือระบบเลือกคนละรางขนาน เลยต้องอ้อมไปกลับที่ปลายสาย ผมจะแก้ให้เชื่อมในเขตชานชาลาแล้ววัดระยะซ้ำครับ']] },
        { r: 2, t: L('47 นาที · ฿161', '47 min · ฿161'), h: L('แม่น้ำกลับมา โมเดลเต็มจอ', 'The river is back, the model fills the screen'), p: L('เปลี่ยนเป็น ChatGPT 6.3 Astra แล้วบอกสิ่งที่เห็นว่าผิด AI ถ่ายภาพของตัวเองจนเจอต้นเหตุ', 'We switched to ChatGPT 6.3 Astra and said what looked wrong. The AI took pictures of its own work until it found the causes.'), v: ['say', '', ['ผมพบจุดต้นเหตุของภาพแล้ว: ระนาบ `deck` เดิมปูทับทั้งแผ่นไม้แทนรูปแม่น้ำ/คลองจริง และโครงหน้าแบ่งพื้นที่เป็น dashboard อย่างชัดเจน', 'ภาพรอบสองชี้ชัดว่าข้อมูลตึกและรางยังอยู่ แต่พื้นไม้/น้ำ/สวนหายเป็นสีขาว เพราะตัวสร้าง polygon ใช้ผล triangulate ผิดชนิด', 'แก้ต้นเหตุของพื้นขาวแล้วครับ ตอนนี้จะถ่ายภาพพร้อมเก็บ error ในคอนโซล เพื่อตรวจยืนยันวัสดุไม้ น้ำ และกลางคืนทำงานจริง']] },
        { r: 3, t: L('56 นาที · ฿154', '56 min · ฿154'), h: L('แสงเงาใหม่ แต่ไฟกลางคืนไม่ติด', 'New light and shadow, but the night is dark'), p: L('ตึกบังแดดกันเองแล้ว แต่หน้าต่างตอนกลางคืนมืดทั้งเมือง', 'Buildings now shade each other, but every window stays dark at night.'), v: ['say', '/posts/bangkok-dark.webp', []] },
        { r: 4, t: L('24 นาที · ฿53', '24 min · ฿53'), h: L('บอกสาเหตุให้ แล้วไฟติด', 'Told the causes, the lights come on'), p: L('รอบนี้เราไล่หาสาเหตุเองแล้วบอกไปครบทุกข้อ งานหยุดกลางทางเพราะโมเดลฝั่งเราไม่ว่าง จึงไปต่อในรอบที่ 5', 'This time we worked out the causes and listed them. The run stopped halfway because our model was busy, and round 5 went on from there.'), v: ['say', '', ['พบงานค้างจากรอบก่อน 4 ไฟล์และคำขอใน `requests/` ผมจะตรวจความสะอาดของ diff แล้ว commit ทั้งชุดเป็นฐานก่อนเริ่มแก้ข้อกำหนดใหม่', 'เทสต์เดิม 16 รายการและ build ผ่านแล้ว ขนาดทั้งเว็บ 4.09 MB gzip ต่อไปผมจะรัน Playwright ตรวจ console และภาพจริง']] },
        { r: 5, t: L('12 นาที · ฿12', '12 min · ฿12'), h: L('เก็บ 11 จุดที่เหลือ', 'The 11 points that were left'), p: L('แม่น้ำ ขบวนรถ และกล้องที่ตามรถ เป็นรอบที่ถูกที่สุด', 'River, trains and the camera that follows them. The cheapest round.'), v: ['say', '', ['เห็นโค้งเจ้าพระยากับรถบนรางแล้วครับ แต่ป้ายริมจอมือถือถูกตัด ผมจะเก็บจุดนี้ก่อนตรวจภาพสุดท้าย', 'ภาพสุดท้ายเห็นรถก่อนเข้าโค้งและป้ายมือถือไม่ถูกตัดแล้วครับ']] },
        { r: 6, t: L('15 นาที · ฿22', '15 min · ฿22'), h: L('รถไฟสี่ตู้เลี้ยวตามราง', 'Four-car trains that bend with the track'), p: L('ช่วงเย็นค่อย ๆ มืดลงแทนการกระโดดเป็นกลางคืน เทสต์เพิ่มจาก 16 เป็น 21 ข้อ', 'Evening now fades instead of jumping to night. Tests went from 16 to 21.'), v: ['say', '', ['พบว่าแนวรางสองสายแถวสยามบันทึกคนละทิศ และมีจุดหักสั้นมากตรงสถานี ผมจะจัดแนวร่วมก่อนคำนวณระยะรถ แล้วใช้แนวเดียวกันกับสะพานและชานชาลาครับ', 'เทสต์ใหม่ผ่านครบ 21 ข้อแล้วครับ']] },
        { r: 7, t: L('8 นาที · ฿15', '8 min · ฿15'), h: L('แสงเย็นกับหน้าจอมือถือ', 'Evening light and phones'), p: L('รอบสุดท้าย เทสต์ผ่าน 24 ข้อ เว็บเปิดให้ทุกคนหมุนดูได้ที่ bangkok.hypatir.dev', 'The last round: 24 tests passed. Anyone can turn the city around at bangkok.hypatir.dev.'), v: ['say', '/posts/bangkok-evening.webp', ['พบว่า 00:00 ถูกเลื่อนออกจากขีด และแดดที่ 2° เหลือเพียง 5.5% ครับ ผมจะปรับระยะเลขตามพื้นที่จริงและแก้แสงตามมุมดวงอาทิตย์'], 'https://bangkok.hypatir.dev/'] },
      ] },
  ];
  const seen = {}; // นับครั้งเดียวต่อการเปิดเว็บหนึ่งรอบ
  const tell = (job, what) => { const k = 'try:' + job + ':' + what; let had = seen[k]; try { had ||= sessionStorage.getItem(k); sessionStorage.setItem(k, '1'); } catch { /* ไม่มีที่เก็บ */ } seen[k] = 1; if (!had) fetch('/api/try', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ job, what }), keepalive: true }).catch(() => {}); };
  return { jobs, mmss, tell };
})();

PAGES.try = async () => {
  if (!UI1) return go('/plans');
  const L = L4, vi = V1.icon, q = s => app.querySelector(s), qa = s => [...app.querySelectorAll(s)], JOBS = TRY.jobs(L), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [plans] = await Promise.all([api('/plans').catch(() => []), k4Need()]);
  const trial = plans.filter(isTrial).sort((a, b) => a.price - b.price)[0], ready = !!me && (me.plan?.paid || me.balance >= 1), used = me && !ready ? await api('/pay').catch(() => []) : [];
  const week = trial && !(trial.once && used.some(p => p.plan_id === trial.id && p.status !== 'rejected')) ? trial : null; // แพลนลองซื้อได้ครั้งเดียว
  const host = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } }, bath = n => '฿' + (n < 1 ? n.toFixed(2) : n);
  const nb = t => t.replace(/ /g, '\u00a0'), meta = j => `${nb(j.model)}\u00a0· ${nb(j.took)}\u00a0· ${L('ราว', 'about')}\u00a0${bath(j.baht)}`; // ไม่ให้ตัวเลขกับหน่วยแยกบรรทัดกัน
  /** ปุ่มไปต่อของงานแต่ละแบบ: มีแพลนหรือเงินแล้วไปทำงานเดียวกันได้เลย ยังไม่มีไปแพลนที่ทำงานแบบนั้นได้ */
  const next = j => {
    if (j.id === 'bangkok') return ['/coding', L('ต่อ Codex กับ Kyber', 'Connect Codex to Kyber')];
    if (j.id === 'shop') return me?.plan?.paid && !me.plan.once ? ['/dex', L('เปิด OpenDex', 'Open OpenDex')] : ['/plans', L('ดูแพลนที่มี OpenDex', 'See plans with OpenDex')];
    if (ready) return [j.to + encodeURIComponent(j.ask), L('ถามแบบนี้ใน Chat', 'Ask this in Chat')];
    return week ? [k4Href(week), L(`ทำเองใน ${week.days} วัน ${fmtPlanPrice(week.price)}`, `Try it for ${week.days} days, ${fmtPlanPrice(week.price)}`)] : ['/plans', L('เลือกแพลน', 'Choose a plan')];
  };
  const tile = () => `<div class="v-tjtile" aria-hidden="true"><b>337–400</b><span>${L('บาทต่อวัน', 'baht a day')}</span><i>mol.go.th</i></div>`;
  const cover = j => j.tile ? tile() : `<img src="${j.pic}" alt="${esc(j.alt)}" width="960" height="640" loading="lazy">`;
  let unhook = () => {};

  function gallery() {
    unhook(); document.title = L('ดูงานจริงทีละขั้น ก่อนจ่ายเงิน · Kyber', 'Watch real jobs step by step · Kyber');
    const card = (j, big) => `<a class="v-tjc${big ? ' big' : ''}" href="/try?job=${j.id}" data-job="${j.id}">${cover(j)}<div><h2>${j.name}</h2><p>${j.sub}</p><small>${meta(j)}</small>${big ? `<span class="v-btn ink">${L('ดูทีละขั้น', 'Step through it')}</span>` : ''}</div></a>`;
    page(`<div class="k4 k4-page v-cod v-tj">${k4Head({ here: '/try' })}<main id="k4Main"><section class="v-tjh"><h1>${L('ดูงานจริงทีละขั้น<wbr>ก่อนจ่ายเงิน', 'Watch real jobs before you pay')}</h1><p class="v-sub">${L('บันทึกงานที่ทีม Kyber สั่งและ AI ทำจริง กดดูทีละขั้นแล้วลองเล่นผลงานได้ ไม่ต้องสมัครก่อน', 'Recordings of jobs our team gave and the AI really did. Step through them and play with the results. No account needed.')}</p></section>
      <section class="v-tjl">${JOBS.map((j, i) => card(j, !i)).join('')}</section><p class="v-note v-tjfine">${L('เวลาและราคาเป็นของวันที่ทำงานนั้น งานของคุณอาจเร็วหรือช้ากว่านี้ ราคาคิดแบบจ่ายตามที่ใช้', 'Times and prices are from the day of each job. Yours may be faster or slower. Prices are pay-as-you-go prices.')}</p></main>${k4Foot()}</div>`); k4Bind();
    qa('[data-job]').forEach(a => a.onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); history.pushState(0, '', a.getAttribute('href')); route(); });
  }

  async function player(j) {
    unhook(); document.title = j.name + ' · Kyber'; TRY.tell(j.id, 'open');
    let data = null, at = Math.min(j.steps.length - 1, Math.max(0, (+qs().get('step') || 1) - 1)), side = 'made', dev = 'pc', picked = false, full = false, hook = null, ended = false;
    const N = j.steps.length, [href, label] = next(j), when = s => s.r ? L(`รอบที่ ${s.r}`, `Round ${s.r}`) : TRY.mmss(s.at);
    page(`<div class="k4 k4-page v-cod v-tj">${k4Head({ here: '/try' })}<main id="k4Main"><section class="v-tjh in"><a class="v-tjback" href="/try">${vi('left', 18)}${L('งานทั้งหมด', 'All jobs')}</a><h1>${j.name}</h1><p class="v-sub">${L(`บันทึกงานจริงเมื่อ ${nb(j.day)}`, `Recorded on ${nb(j.day)}`)}\u00a0· ${meta(j)}</p></section>
      <section class="v-tjp"><div class="v-tjn"><button type="button" class="v-btn" id="tPrev" aria-label="${L('ขั้นก่อนหน้า', 'Previous step')}">${vi('left', 18)}</button><span class="v-tjdots" aria-hidden="true">${j.steps.map(() => '<i></i>').join('')}</span><span class="v-tjcount" id="tCount" aria-live="polite"></span><button type="button" class="v-btn ink" id="tNext"></button><a class="v-btn ink" id="tGo" href="${esc(href)}" hidden>${label}</a></div>
      <ol class="v-tjs">${j.steps.map((s, i) => `<li><button type="button" data-go-step="${i}"><time>${when(s)}</time><b>${s.h}</b></button><p>${s.p}${s.t ? `<small>${s.t}</small>` : ''}</p></li>`).join('')}</ol>
      <div class="v-tjv"><div id="tStage" class="v-tjstage" role="group" aria-label="${L('ภาพของขั้นนี้', 'This step')}"></div></div></section>
      <section class="v-tjend"><div><h2>${L('ทำงานแบบนี้เอง', 'Do a job like this')}</h2><p>${j.lim == null ? L(`งานนี้ใช้ราว ${bath(j.baht)} ตามราคาจ่ายตามที่ใช้`, `This job cost about ${bath(j.baht)} at pay-as-you-go prices.`) : L(`งานนี้ใช้ราว ${bath(j.baht)} ตามราคาจ่ายตามที่ใช้ หรือ${j.lim ? `ราว ${j.lim}%` : 'ไม่ถึง 1%'} ของลิ\u2060มิตแพลน 7 วันในเดือนธันวาคม 2569`, `This job cost about ${bath(j.baht)} at pay-as-you-go prices, or ${j.lim ? `about ${j.lim}%` : 'less than 1%'} of the 7-day plan limit in December 2026.`)}${j.id === 'shop' ? L(' OpenDex ใช้ได้ในแพลนรายเดือน', ' OpenDex comes with monthly plans.') : ''}</p></div><div class="v-actions"><a class="v-btn ink" href="${esc(href)}" data-next>${label}</a><a class="v-btn" href="/try">${L('ดูงานอื่น', 'More jobs')}</a></div></section></main>${k4Foot()}</div>`); k4Bind();
    const stage = q('#tStage'), S = () => j.steps[at], frame = () => stage.querySelector('iframe');
    if (j.data) { stage.innerHTML = '<div class="v-tjload"></div>'; data = await fetch(j.data).then(r => r.ok ? r.json() : null).catch(() => null); if (!stage.isConnected) return; }

    const DAMAGED = () => `<p class="v-tjmiss">${L('โหลดบันทึกของขั้นนี้ไม่ได้ ลองเปิดหน้าใหม่อีกครั้ง', 'This part of the recording did not load. Please reload the page.')}</p>`;
    const bar = s => { const two = j.id === 'fair'; return `<div class="v-tjbar">${two ? `<div class="v-seg" role="group" aria-label="${L('ดูอะไร', 'Show')}"><button type="button" data-side="made" aria-pressed="${side === 'made'}">${L('เว็บที่ได้', 'The page')}</button><button type="button" data-side="ref" aria-pressed="${side === 'ref'}">${L('รูปที่ส่ง', 'The picture')}</button></div>` : ''}<div class="v-seg" role="group" aria-label="${L('ขนาดจอ', 'Screen')}"><button type="button" data-dev="pc" aria-pressed="${dev === 'pc'}">${L('คอม', 'Computer')}</button><button type="button" data-dev="ph" aria-pressed="${dev === 'ph'}">${L('มือถือ', 'Phone')}</button></div><button type="button" class="v-rb" data-full aria-label="${L('เต็มจอ', 'Full screen')}" title="${L('เต็มจอ', 'Full screen')}">${vi('expand')}</button></div>`; };
    const say = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>');
    // เส้นเวลาของทีม: แถบ = ช่วงที่ทำงานจริง เวลาหลัง now ยังไม่เกิดจึงไม่แสดง
    const TEAM = [['Lead', [[0, 19], [405, 423]]], ['Helium', [[45, 62], [370, 387]]], ['Astra', [[65, 370], [387, 405], [423, 441]], [L('ส่วนบน', 'Hero'), L('ปกหนังสือ', 'Covers'), L('ตะกร้า', 'Cart'), L('สไตล์', 'Styles')]]], END = 442;
    const team = (from, now) => `<div class="v-tjteam">${TEAM.map(([n, runs, sub]) => `<div class="ln"><b>${n}</b><span class="tr">${runs.filter(r => r[0] < now).map(([a, b]) => `<i class="${b > from ? 'on' : ''}" style="left:${a / END * 100}%;width:${Math.max(1.2, (Math.min(b, now) - a) / END * 100)}%"></i>`).join('')}</span>${sub && now > 65 ? `<span class="sb">${sub.map(x => `<em>${x}</em>`).join('')}</span>` : ''}</div>`).join('')}<div class="ax" aria-hidden="true"><span>0:00</span><span>${TRY.mmss(END)}</span></div></div><p class="v-note">${L('แถบคือช่วงเวลาที่แต่ละตัวทำงาน สีส้มคือช่วงของขั้นนี้', 'Each bar is time spent working. Orange is the time in this step.')}</p>`;
    const BOOKS = [['Moby-Dick; or, The Whale', 'Herman Melville', 2701], ['Adventures of Huckleberry Finn', 'Mark Twain', 76], ['The Scarlet Letter', 'Nathaniel Hawthorne', 25344], ['Little Women', 'Louisa May Alcott', 514], ['The Red Badge of Courage', 'Stephen Crane', 73], ['The Call of the Wild', 'Jack London', 215]];
    const out = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${t}</a>`;
    const scenes = {
      ask: ([, pic]) => `<div class="v-tjask"><p>${esc(j.ask)}</p>${pic ? `<img src="${pic}" alt="${L('รูปที่ส่งให้ AI: หน้าเว็บงานวัด', 'The picture we sent: a page for a fair')}" width="1280" height="853">` : ''}</div>`,
      boxes: () => `<div class="v-tjbox"><img src="/tryjobs/ref.webp" alt="${L('รูปที่ส่ง มีกรอบรอบชิ้นที่วัดได้', 'The picture, with a frame around every measured shape')}" width="1280" height="853"><svg viewBox="0 0 1280 853" aria-hidden="true">${(data?.boxes || []).map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" style="animation-delay:${Math.min(1400, i * 14)}ms"/>`).join('')}</svg></div>`,
      page: s => !data?.pages?.[s[1]] ? DAMAGED() : bar() + `<div class="v-tjf d-${dev}" id="tFrame">${side === 'ref' ? `<img src="/tryjobs/ref.webp" alt="${L('รูปที่ส่ง', 'The picture we sent')}" width="1280" height="853">` : `<iframe title="${L('ผลงานของ AI', "The AI's work")}" sandbox="allow-scripts allow-modals allow-forms allow-popups"></iframe>`}</div>`,
      web: ([, n, words]) => `<div class="v-tjweb"><p>${vi('search', 18)}<span>${esc(words)}</span></p><ol>${(data?.found?.[n] || []).map(([t, u]) => `<li>${siteLogo(u)}<div>${out(u, esc(t))}<small>${esc(host(u))}</small></div></li>`).join('')}</ol></div>`,
      quote: ([, t, u]) => `<figure class="v-tjq"><blockquote>${esc(t)}</blockquote><figcaption>${siteLogo(u)}${out(u, esc(host(u)))}</figcaption></figure>`,
      nums: ([, rows]) => `<dl class="v-tjnum">${rows.map(([n, t]) => `<div><dt>${n}</dt><dd>${t}</dd></div>`).join('')}</dl>`,
      answer: () => data?.answer ? `<div class="v-tjans msgs"><div class="msg ai"><div class="b">${md(data.answer)}</div></div></div>` : DAMAGED(),
      team: ([, from, now]) => team(from, now),
      books: ([, from, now]) => team(from, now) + `<ul class="v-tjbooks">${BOOKS.map(([t, a, n]) => `<li>${out('https://www.gutenberg.org/ebooks/' + n, esc(t))}<small>${esc(a)}</small></li>`).join('')}</ul>`,
      say: ([, pic, lines, url]) => `${pic ? `<img class="v-tjpic" src="${pic}" alt="${L('ภาพหน้าจอของเว็บหลังรอบนี้', 'The site after this round')}" width="1440" height="900">` : ''}${lines.length ? `<div class="v-tjsay"><h3>${L('บางส่วนที่ AI เขียนระหว่างทำ', 'Some of what the AI wrote while working (in Thai)')}</h3>${lines.map(t => `<p lang="th">${say(t)}</p>`).join('')}</div>` : ''}${url ? `<p class="v-actions"><a class="v-btn ink" href="${url}" target="_blank" rel="noopener">${L('เปิดเว็บจริง', 'Open the live site')}</a></p>` : ''}`,
    };
    // หน้าเว็บของ AI อยู่ในกรอบที่แยก origin ของตัวเอง (preview.html รับ HTML ทาง postMessage เหมือนตัวอย่างใน Chat)
    function load(html) {
      const f = frame(); if (!f) return; if (hook) removeEventListener('message', hook);
      hook = e => { if (e.source === f.contentWindow && e.data?.ready) { f.contentWindow.postMessage({ html }, '*'); removeEventListener('message', hook); hook = null; } };
      addEventListener('message', hook); f.src = '/preview.html';
    }
    function fit() { // จอคอมวาดที่ 1280 px แล้วย่อให้พอดี จอมือถือวาดที่ 390 px
      const b = q('#tFrame'), f = frame(); if (!b || !f) return; f.style.cssText = ''; b.style.height = ''; const w = b.clientWidth;
      if (dev === 'pc') { const k = Math.min(1, w / 1280), H = full ? b.clientHeight / k : 853; f.style.cssText = `width:${w / k}px;height:${H}px;transform:scale(${k})`; if (!full) b.style.height = Math.round(853 * k) + 'px'; }
    }
    function setFull(on) { const b = q('.v-tjstage'); full = on; b.classList.toggle('full', on); document.documentElement.classList.toggle('v-tjlock', on); const x = stage.querySelector('[data-full]'); if (x) { x.innerHTML = vi(on ? 'x' : 'expand'); const t = on ? L('ออกจากเต็มจอ', 'Leave full screen') : L('เต็มจอ', 'Full screen'); x.setAttribute('aria-label', t); x.title = t; } fit(); }
    let drawn = '';
    function draw(focus) {
      const s = S(), last = at === N - 1, key = s.v.join('|') + side; if (full && s.v[0] !== 'page') setFull(false); if (!picked) dev = last && innerWidth < 700 ? 'ph' : 'pc';
      qa('.v-tjs > li').forEach((li, i) => { li.classList.toggle('on', i === at); li.classList.toggle('done', i < at); li.firstElementChild.toggleAttribute('aria-current', i === at); if (i === at) li.firstElementChild.setAttribute('aria-current', 'step'); });
      qa('.v-tjdots i').forEach((d, i) => d.classList.toggle('on', i <= at)); q('#tCount').textContent = L(`ขั้นที่ ${at + 1} จาก ${N}`, `Step ${at + 1} of ${N}`);
      q('#tPrev').disabled = !at; q('#tNext').hidden = last; q('#tGo').hidden = !last; q('#tNext').innerHTML = `${L('ถัดไป', 'Next')}${vi('right', 18)}`;
      if (key !== drawn || !stage.querySelector('.v-tjf')) { stage.innerHTML = `<div class="v-tjsc">${scenes[s.v[0]](s.v)}</div>`; drawn = key; if (s.v[0] === 'page' && side === 'made' && data) load(data.pages[s.v[1]]); }
      stage.querySelector('.v-tjnote')?.remove();
      if (s.score || s.diff) stage.insertAdjacentHTML('beforeend', `<div class="v-tjnote${s.bad ? ' bad' : ''}">${s.score ? `<p><b>${s.score}</b>${L('จาก 100 คะแนนความเหมือนกับรูป', 'out of 100 for likeness to the picture')}</p>` : ''}${s.diff ? `<ul>${s.diff.map(d => `<li>${d}</li>`).join('')}</ul>` : ''}</div>`);
      stage.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { side = b.dataset.side; draw(); stage.querySelector(`[data-side="${side}"]`)?.focus(); });
      stage.querySelectorAll('[data-dev]').forEach(b => b.onclick = () => { dev = b.dataset.dev; picked = true; stage.querySelectorAll('[data-dev]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); q('#tFrame').className = 'v-tjf d-' + dev; fit(); });
      const fb = stage.querySelector('[data-full]'); if (fb) fb.onclick = () => setFull(!full);
      fit(); if (last && !ended) { ended = true; TRY.tell(j.id, 'end'); }
      if (focus) history.replaceState(0, '', `/try?job=${j.id}${at ? `&step=${at + 1}` : ''}`);
    }
    const step = n => { const to = Math.min(N - 1, Math.max(0, n)); if (to === at) return; at = to; side = 'made'; draw(true); if (innerWidth < 900) { const y = q('.v-tjp').getBoundingClientRect().top + scrollY - 76; if (scrollY > y) scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' }); } };
    q('#tPrev').onclick = () => step(at - 1); q('#tNext').onclick = () => step(at + 1); qa('[data-go-step]').forEach(b => b.onclick = () => step(+b.dataset.goStep));
    qa('#tGo, [data-next]').forEach(a => a.addEventListener('click', () => TRY.tell(j.id, 'go')));
    const keys = e => { if (e.key === 'Escape' && full) return setFull(false); if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, select, [role=menu]')) return; if (e.key === 'ArrowRight') step(at + 1); else if (e.key === 'ArrowLeft') step(at - 1); };
    const size = () => { if (stage.isConnected) fit(); else unhook(); };
    addEventListener('keydown', keys); addEventListener('resize', size);
    unhook = () => { removeEventListener('keydown', keys); removeEventListener('resize', size); if (hook) removeEventListener('message', hook); document.documentElement.classList.remove('v-tjlock'); unhook = () => {}; };
    draw();
  }
  function route() { const j = JOBS.find(x => x.id === qs().get('job')); if (j) player(j); else gallery(); scrollTo(0, 0); }
  addEventListener('popstate', () => { if (location.pathname === '/try') route(); });
  route();
};
