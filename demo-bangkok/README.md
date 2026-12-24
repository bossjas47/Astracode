# รางกรุงเทพ

เว็บตัวอย่างที่ AI เขียนทั้งเว็บผ่าน API ของ Kyber ใช้ในคลิปและบทความบนบล็อก อยู่ที่ https://bangkok.hypatir.dev

- เป็นไฟล์นิ่งล้วน อยู่คนละ Worker และคนละโดเมนย่อยกับเว็บหลัก จึงไม่แตะบัญชีหรือข้อมูลลูกค้า
- `dist/` คือไฟล์ที่ขึ้นเว็บ push ขึ้น `main` เมื่อไหร่ `.github/workflows/demo-bangkok.yml` จะขึ้นเว็บให้
- `source/` คือโค้ดต้นฉบับทั้งหมด รวมบรีฟที่สั่งและข้อความที่สั่งเพิ่ม ถ้าจะ build ใหม่ต้องมี `source/data/Bangkok.osm.geojson.xz` ก่อน (ไฟล์กรุงเทพของ [BBBike](https://download.bbbike.org/osm/bbbike/Bangkok/) ราว 64 MB ไม่ได้เก็บไว้ใน repo) แล้วสั่ง `npm install && npm run build`

## สัญญาอนุญาตของส่วนที่ไม่ใช่ของเรา

- ข้อมูลแผนที่ใน `dist/city.json` และ `dist/blocks/` ดัดแปลงจาก [OpenStreetMap](https://www.openstreetmap.org/copyright) © ผู้ร่วมสร้าง OpenStreetMap เผยแพร่ต่อภายใต้ [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)
- ฟอนต์ Bai Jamjuree ใช้ตาม SIL Open Font License (`dist/fonts/OFL.txt`)
- three.js ใช้ตาม MIT License (`dist/main.js.LEGAL.txt`)
