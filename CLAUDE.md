# Kyber

เว็บแชต AI + Code + OpenDex (เดิมชื่อ AstraCode) · production คือ https://kyber.hypatir.dev · repo นี้เป็น **สาธารณะ**
รายละเอียด แผนที่โค้ด และวิธีทำงาน: `HANDOFF.md` · หน้าตา: `DESIGN.md` · ผู้ใช้และสินค้า: `PRODUCT.md` · ตั้งค่า Worker: `astracode/README.md`
`docs/archive/` เป็นประวัติ ไม่ใช่กติกา

## ตอบเจ้าของ
- ภาษาไทย สั้น คำตอบมาก่อน ปิดท้ายด้วย "ข้ามไป" และ "ความเสี่ยง"
- ตัดสินใจเองแล้วทำให้จบ ถามเฉพาะข้อด้านล่าง

## ทุกครั้งที่มีอัปเดต
- ปล่อยสิ่งที่ลูกค้าเห็นหรือใช้ได้ ต้องประกาศให้ลูกค้าทราบ: เพิ่มเลขเวอร์ชันกับรายละเอียดใน `astracode/src/updates.js` ใน commit เดียวกัน (ขึ้นเองทั้งเว็บ แอปคอม แอปมือถือ) · ปล่อยหลายรอบในวันเดียวเติมข้อในเวอร์ชันเดิม

## ต้องถามก่อนเสมอ
- แก้ราคา ตัวคูณ (`multiplier`) หรือลิมิตแพลน
- ลบข้อมูลลูกค้า
- เรียกโมเดลจริงเพื่อทดสอบ ถ้ายังไม่ได้รับอนุญาตในงานนั้น และเมื่อจะใช้เกิน ฿100 ต่องาน

## ห้าม
- แตะ system prompt ของโมเดล Uncen
- ใส่อีเมล ข้อมูลลูกค้า หรือ secret ใน repo, commit, log หรือแชต และห้ามขอ secret ในแชต
- ใส่ชื่อหรือ id ของโมเดล AI ในข้อความ commit หรือในโค้ดส่วนที่บอกว่าใครเขียน
- ใช้ ChatGPT Plus หรือ Claude แบบรวมบัญชีเป็นผู้ให้บริการของ Kyber
- สร้าง PR ถ้าเจ้าของไม่ได้ขอ · rebase หรือ force-push

## ทำได้เลย
- push ขึ้น `main` (= deploy production) เมื่อเทสต์ผ่าน
- push ที่แตะ `desktop/` จะออก release แอปคอมเอง ให้บอกเจ้าของทุกครั้ง
- อ่าน D1 แบบยอดรวม · เขียน D1 เฉพาะค่าตั้งและข้อมูลระบบ

## ก่อน push (ใน `astracode/`)
```bash
npm run lint
npm test
CHROME_PATH=/opt/pw-browsers/chromium npm run e2e   # แก้หน้าเว็บ · E2E_ONLY=<regex> รันเฉพาะส่วน
```

## กับดักของโค้ด
- ไม่มี bundler และไม่มี npm dependency ฝั่งเว็บเป็น classic script ใช้ global ร่วมกัน ห้าม `export` · CSP ห้าม inline script
- CSS ทั้งเว็บอยู่ใน `public/style.css` ไฟล์เดียว เพิ่มกฎในหัวข้อของมัน
- ห้ามรัน `tools/pages.mjs` (จะทับ `<head>` ที่แก้มือไว้)
- คอลัมน์ D1 ใหม่: เพิ่มใน `NEW_COLS` + `SCHEMA_VER` + `SCHEMA_FINGERPRINT` (`src/core.js`) และ `schema.sql` · ตารางของ OpenDex เพิ่มใน `COLS` ของ `src/dex.js` ด้วย
- หน้าลูกค้าใช้ป้ายภาษาอังกฤษ มีตัวเลือกไทย · หลังบ้านเป็นไทย · placeholder ช่องแชตเป็นไทยโดยตั้งใจ
