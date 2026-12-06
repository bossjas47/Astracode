# Kyber Box (VPS)

เครื่องประจำตัวของ Kyber Harness บน VPS ของเราเอง ไฟล์งานและไดรฟ์ส่วนตัว (`/drive`) อยู่ถาวร
VPS ล่ม เต็ม หรือผู้ใช้ไม่อยู่ในรายชื่อ = Harness ใช้ Cloudflare Container ตามเดิม

## ติดตั้ง (บน VPS, root, มี Docker แล้ว)

1. Cloudflare Dashboard → Zero Trust → Networks → Tunnels → Create tunnel (Cloudflared) ตั้งชื่อ `kyber-box`
   แล้วคัดลอก token จากคำสั่งติดตั้ง (ข้อความยาวหลัง `--token`)
2. Public hostname: `box.<โดเมน>` → Service `HTTP` → `localhost:8787`
3. บน VPS:
   ```bash
   curl -fsSL https://raw.githubusercontent.com/bossjas47/Astracode/main/astracode/vps/install.sh -o install.sh
   CF_TUNNEL_TOKEN='<token>' bash install.sh
   ```
4. หลังบ้าน Kyber → ตั้งค่า → Kyber Box: ใส่ URL `https://box.<โดเมน>`, token ที่สคริปต์แสดง, ผู้ใช้ (`all` หรือ id คั่น `,`)

อัปเดตโค้ด: `bash /srv/kyber/src/astracode/vps/install.sh`

## ที่เก็บข้อมูล

- `/srv/kyber/data/u<user>/tasks/cw-<task>`: โฟลเดอร์งาน (`/work`)
- `/srv/kyber/data/u<user>/drive`: ไดรฟ์ส่วนตัว (`/drive`) ใช้ร่วมทุกงานของผู้ใช้
- โควตา 10GB ต่อผู้ใช้ (`QUOTA_GB`) · เปิดพร้อมกัน 6 เครื่อง (`CAP`) · เครื่องละ 4GB / 2 CPU · ว่าง 20 นาทีปิดเอง (ไฟล์ยังอยู่)

## ความปลอดภัย

- boxd ฟังเฉพาะ 127.0.0.1 เข้าได้ทาง Cloudflare Tunnel + token เท่านั้น (ไม่เปิดพอร์ต)
- เครื่องงานแต่ละเครื่องคุยกันเองไม่ได้ ห้ามพอร์ต 25, metadata (169.254/16) และเครือข่ายภายใน
- key ที่เครื่องงานใช้เรียก AI เป็น key ชั่วคราวต่อรอบ ถูกเพิกถอนเมื่อจบรอบ · token ของ Connectors ไม่ลงเครื่อง
- เครื่องงานเปิดการเชื่อมต่อใหม่เข้าตัว VPS ไม่ได้ (ssh และบริการอื่นบนเครื่อง)
- ลบงานในหน้า Harness = ลบโฟลเดอร์งานบนดิสก์ด้วย · เกินโควตาระหว่างรัน = ปิดเครื่อง · เขียนนอกโฟลเดอร์งานเกิน 5GB (`LAYER_GB`) = ปิดเครื่อง
- **ก่อนเปิดให้ลูกค้าทั่วไป** ต้องเปิด gVisor: `GVISOR=1 bash /srv/kyber/src/astracode/vps/install.sh` (Docker ธรรมดา root ในเครื่องงานใช้ kernel ร่วมกับ VPS) · ปิดกลับ: `GVISOR=0 bash install.sh`
