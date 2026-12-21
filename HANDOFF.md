# Kyber: สรุปงานและแผนที่โค้ดสำหรับ AI ตัวถัดไป

อัปเดต 6 ธ.ค. 2569 · main อยู่ที่ `110027d` · deploy ล่าสุดผ่านครบทุกขั้น (lint, unit, e2e, uicheck, agentcheck, deploy Worker, image เครื่อง Cloud, smoke test)

อ่านไฟล์นี้ก่อนเริ่ม แล้วอ่าน `astracode/README.md` (ภาพรวมระบบ, bindings, secrets), `PRODUCT.md` และ `DESIGN.md` (ดีไซน์ UI) ก่อนแตะหน้าเว็บ

---

## 1. กติกาของเจ้าของโปรเจกต์ (ต้องทำตาม)

- ตอบเจ้าของเป็นภาษาไทย
- สไตล์ตอบ: ห้วนแบบ caveman + ponytail (สั้น ตอบก่อน ไม่เกริ่น) ปิดท้ายด้วยสิ่งที่ข้ามและความเสี่ยง (เจ้าของยืนยัน 6 ธ.ค. 2569)
- นอกจากข้อห้ามและข้อ "ต้องถามก่อน" ด้านล่าง ให้ตัดสินใจเอง: ดีไซน์ วิธีทำ และขอบเขตเทสต์ตามความเสี่ยงของงาน ถามเฉพาะเรื่องที่เจ้าของต้องตัดสิน (เจ้าของสั่ง 6 ธ.ค. 2569)
- ห้ามแตะ system prompt ของโมเดล Uncen
- ห้ามใส่อีเมลหรือข้อมูลลูกค้าใน repo, commit, log หรือ output ของ workflow ที่คนอื่นเห็นได้ ถ้าต้องดึงข้อมูลรายคนให้เข้ารหัส แล้วลบไฟล์ดึงข้อมูลชั่วคราวทุกครั้ง
- ห้ามขอ secret หรือ API key ในแชต
- ห้ามใส่ชื่อหรือ id ของโมเดล AI ที่เขียนโค้ดลงใน commit message
- **ต้องถามก่อนเสมอ:**
  - แก้ราคา, ตัวคูณ (`multiplier`) หรือลิมิตแพลน
  - ลบข้อมูลลูกค้า
  - ใช้เงินทดสอบโมเดลรวมเกิน ฿100 ต่องาน
- **ทำได้เลย:**
  - ทำอะไรเสร็จแล้ว push ขึ้น `main` ทันที ไม่ต้องรอถาม (เจ้าของสั่ง 6 ธ.ค. 2569) · ระวัง: push ที่แตะ `desktop/` จะออก GitHub release ของแอปคอมอัตโนมัติ ให้บอกเจ้าของในคำตอบทุกครั้ง
  - push ขึ้น `main` เมื่อเทสต์ของระบบที่แก้ผ่าน (เจ้าของสั่ง 6 ธ.ค. 2569: ไม่ได้แก้ระบบไหน ไม่ต้องเทสต์ระบบนั้น · lint กับ unit รันทุกครั้งเพราะเร็ว)
  - แก้จุดเดียว (เช่น CSS หน้าเดียว ข้อความ หรือปุ่มเดียว) ไม่ต้องไล่เทสต์ทั้งชุด: รัน lint แล้วตรวจเฉพาะจุดที่แก้ เช่น เปิดหน้านั้นดูด้วย Playwright MCP หรือรันเทสต์เฉพาะไฟล์ที่เกี่ยว (เจ้าของสั่ง 6 ธ.ค. 2569) · workflow `Deploy Worker` ยังรันเทสต์ครบก่อน deploy เองอยู่แล้ว
  - อ่าน D1 ผ่าน workflow ชั่วคราว
  - ตรวจหน้าที่ต้องล็อกอินบน production: มีบัญชีทดสอบ `uicheck@kyber.test` (user id 672, แพลน Pro, `no_report=1`, ไม่ใช่แอดมิน) · สร้างแถวใน `sessions` อายุสั้น (token = SHA-256 ของค่า cookie `sid`) แล้วตั้ง cookie ใน Playwright MCP · ลบแถว session เมื่อตรวจเสร็จ · environment ต้องอนุญาตโดเมน `kyber.hypatir.dev`
  - เขียน D1 เฉพาะการตั้งค่าและข้อมูลระบบ (ไม่รวมราคาและข้อมูลลูกค้า)
- เจ้าของชอบดีไซน์หน้า plans/pricing แบบเดิม และไม่เอาเครดิตทดลองฟรี

## 2. ตรวจก่อน push ทุกครั้ง (CI จะบล็อก deploy ถ้าไม่ผ่าน)

```bash
cd astracode
npm run lint                         # eslint src
npm test                             # unit 508 ตัว (node:test + D1 จำลองด้วย node:sqlite)
timeout 900 node tests/e2e.mjs       # e2e ผ่านเบราว์เซอร์จริง (Playwright)
npm run uicheck                      # 64 หน้าจอ: 16 หน้า × สว่าง/มืด × คอม/มือถือ
node tests/agentqueue.e2e.mjs        # agentcheck
```

หลัง push ให้ดูผล workflow `Deploy Worker` (`.github/workflows/deploy.yml`) ทุกครั้ง ถ้าพังต้องแก้จนผ่าน ถ้าแก้ `container/` จะ build image เครื่อง Cloud ด้วย ใช้เวลาราว 25–30 นาที

## 3. ภาพรวมสถาปัตยกรรม

```
เบราว์เซอร์ (public/*.html + *.js แบบ classic script ใช้ตัวแปร global ร่วมกัน ห้ามใช้ export)
   │  fetch /api/*  ·  /v1/*
   ▼
Cloudflare Worker  src/worker.js (router)
   ├─ core.js      auth, แพลน, ลิมิต, welcomeMail
   ├─ ai.js        เรียกโมเดลทุกเจ้า, callModelGuard → callModelTidy → callModelRaw
   ├─ api.js       /v1 (OpenAI + Anthropic compatible)
   ├─ admin.js     /api/admin/*
   ├─ user.js      /api/* ของผู้ใช้ (รวม /api/cloud-term)
   ├─ jobs.js      cron ทุกชั่วโมง (0 * * * *)
   ├─ cloud.js     Durable Object AgentBox → Cloudflare Container (container/server.js)
   └─ ...          (รายชื่อไฟล์ทั้งหมดอยู่ใน astracode/README.md)
   │
   ├─ D1 `astracode`  (schema.sql; คอลัมน์ใหม่เพิ่มเองผ่าน ensureCols)
   ├─ R2  สลิป, รูป, backup
   └─ ผู้ให้บริการ AI: MaxPlus (maxplus-ai.cc), AIHub (aihub.top), Codely (codelypixverse.com) ฯลฯ
VPS (ทางเลือก): vps/boxd.js + vps/install.sh = Kyber Box รันงาน Harness บนเครื่องเราเอง
Desktop: desktop/ (Electron) · Mobile: mobile/
ชื่อ (เจ้าของสั่ง 6 ธ.ค. 2569): Harness = โปรแกรมบนคอม (แอป Desktop) ไม่ใช่หน้าเว็บ · Kyber Cloud = ที่ทำงานหนึ่งของ Chat (เลือกจากปุ่มในช่องพิมพ์) · หน้า Harness เดิม (cowork.js, `/chat?mode=cowork`) ยุบเป็นส่วนของ Chat: แถบข้างเดียวกัน งาน Cloud อยู่ในรายการแชต (ไอคอนเมฆ)
```

## 4. งานรอบนี้ (/goal 6 ข้อ) ทั้งหมดขึ้น main แล้ว

### ข้อ 1: หน้า "เงินสด / Runway" ในหลังบ้าน (`5aa389b`)
- **Backend:** `src/runway.js` มี `runway(env)` (เงินที่ต้องเตรียมใน 30 วัน แยกแพลนค้าง / Wallet ค้าง / การใช้ที่ไม่หักลิมิต แสดงทั้งกรณีน่าจะเป็นและกรณีแย่สุด, แพลนที่จะหมดในช่วง 0–7/7–14/14–21/21–30 วัน, % ลิมิตที่ใช้) และ `simulate()`
- **Route:** `GET /api/admin/runway` (`src/admin.js`)
- **UI:** แท็บ "เงินสด / Runway" ใน `public/admin.js` สไตล์อยู่ใน `public/style.css` (CSS ทั้งเว็บรวมเป็นไฟล์เดียวแล้ว แบ่งส่วนด้วยหัวข้อ `==== ชื่อไฟล์เดิม ====`)
- **เทสต์:** `tests/runway.test.mjs`
- ไม่นับ admin และบัญชีที่ติ๊ก `no_report`

### ข้อ 2: ยอดคงเหลือผู้ให้บริการ (`ada9cd3`)
- **Backend:** `src/funds.js`
  - `PROVIDERS`: โดเมนของ MaxPlus, AIHub และ Codely
  - `fundAccounts()`: รวมยอดใช้จริงของทุก key ที่ `base_url` ชี้ไปโดเมนนั้นอัตโนมัติ
  - `fundAlert()`: เตือนก่อนหมดราว 3 วัน (`ALERT_DAYS`) และบอกยอดที่ควรเติมสำหรับ 7 วัน (`TOPUP_DAYS`)
- ค่าตั้งเก็บใน `settings.key_funds` (JSON) แก้ได้ผ่าน `PUT /api/admin/key-funds`
- cron ใน `src/jobs.js` ส่งเตือนไป Discord
- **เทสต์:** `tests/funds.test.mjs`

### ข้อ 3: กำไร/ขาดทุนต่อโมเดล + เงินรั่วของแพ็ก (`8211999`)
- **Backend:** `src/modelpnl.js`
  - `modelPnl(env, days)`: รายได้ต่อโมเดล = เงินที่ตัดจาก Wallet + ส่วนแบ่งค่าแพลน + ส่วนแบ่งแพ็ก Token และแพ็ก Agent เทียบกับต้นทุนจริง
  - `proposals()`: ข้อเสนอราคาหรือตัวคูณใหม่เป็นรายการ ระบบไม่แก้ราคาเอง
- **Route:** `GET /api/admin/model-pnl?days=7|30|90`
- **ที่มาของต้นทุน Uncen Pro ฿288:** ส่วนใหญ่เป็นการใช้เครดิตแพ็กที่ลูกค้าซื้อล่วงหน้าไว้ ส่วนที่รั่วจริงคือคำขอที่ใช้เกินเครดิตแพ็กแล้วไม่ถูกคิดเงิน (พบราว ฿71 ใน 60 วัน)
- **แก้แล้ว** ใน `src/credits.js` → `payModelCredit()`:
  - ส่วนที่เกินเครดิตตัดจาก Wallet ตามราคาขาย
  - โมเดลสำรอง (fallback) จ่ายจากแพ็ก
  - ไม่ใช้เครดิตถ้าคำขอเดียวแพงกว่าเครดิตที่เหลือ
- **เทสต์:** `tests/modelpnl.test.mjs`, `tests/modelcredit.test.mjs`
- **ตรวจกับข้อมูลจริง 6 ธ.ค. (Uncen Pro id 54 ผ่าน API, 7 วัน, ยอดรวม):** ต้นทุน ฿1,407 = แพลน ฿528.61 + Wallet ฿266.16 (เก็บได้ ฿656.76) + เครดิตแพ็กที่ลูกค้าซื้อไว้ ฿454.11 + คำตอบที่ผู้ให้บริการพังแล้วไม่คิดเงิน ฿70.25 + คำตอบพังกลางทาง ฿87.88 (คิดเฉพาะ output ที่ส่งถึง ผ่านแถว `bill-out` แยก ตั้งใจไว้แบบนี้) · รวมตรงทุกบาท ไม่พบส่วนที่รั่ว
- ⚠️ **รอเจ้าของอนุมัติ:** ข้อเสนอราคาในหลังบ้าน → กำไรต่อโมเดล อย่าแก้ราคาเองเด็ดขาด

### ข้อ 4: เปลี่ยนผู้ใช้ Free เป็นลูกค้า (`d186e90`, `afd94c5`)
- **Backend:** `/api/me` (`src/worker.js`) ส่ง `starter` = แพลนเสียเงินที่ถูกที่สุด (Go ฿69) เมื่อผู้ใช้ Free ไม่มีเงินใน Wallet ไม่มีแพ็ก และไม่มีการเชื่อมต่อที่ใช้อยู่
- **UI แชต:** `public/chat.js` → `starterHTML()` แสดงกล่อง "เติม Wallet / ซื้อ Go ฿69" ตั้งแต่เปิดหน้าแชต
- **อีเมลต้อนรับ:** `src/core.js` → `welcomeMail()` เรียกตอนสมัคร และตอนยืนยันอีเมลใน `src/user.js`
- **ข้อความ:** แก้ทุกจุดที่เคยบอกว่า Free ใช้ได้ฟรี ได้แก่ `public/app.js` (FAQ หน้าแรก), `plans.html` และ `i18n-en.js`
- **สถิติ:** `conversion()` ใน `src/runway.js` แสดง % ของคนสมัครที่เติมเงินหรือซื้อแพลนภายใน 1 และ 7 วัน (อยู่ในแท็บ Runway)
- **เทสต์:** `tests/freeconvert.test.mjs`

### ข้อ 5: ความเสถียร (`530d179`, `b50c45f`)
- **error 400 ของโมเดล 41/42 (สไตล์ GPT):** `src/ai.js`
  - `callModelTidy()`, `tidyMsgs()` และ `tidyToolNames()` แก้ชื่อเครื่องมือที่มีจุดหรือยาวเกิน 64 ตัว แล้วแปลงกลับเป็นชื่อเดิมก่อนส่งให้ลูกค้า
  - จัดการผลเครื่องมือที่ไม่มีการเรียกนำ, การเรียกที่ไม่มีผล และ id ที่ไม่ตรงกัน
- **โมเดล 77 (abliterated):** `strayLead()` ตัดตัวอักษรเกินหน้าคำตอบ เช่น "rBoth" → "Both"
- **โมเดล 35/77 ที่ยังทำ 400 ซ้ำไม่ได้:** `src/api.js` → `reqShape()` บันทึกโครงคำขอ (เช่น `[m4 u2 a1 tc1 t1 img1 tools2 mt8000 0k]`) ลง events ตอนผู้ให้บริการตอบ 400 โดยไม่เก็บข้อความลูกค้า
- **ปุ่ม "ทดสอบ" ในฟอร์มโมเดลหลังบ้าน:**
  - เรียก `POST /api/admin/model-test/:id` → `src/modeltest.js` → `testModel()`
  - ทดสอบ 4 ข้อ: ตอบข้อความ, ภาษาไทย, เรียกเครื่องมือ, การคิด
- **คิวทดสอบผ่าน cron:** ใส่ id ใน `settings.model_probe` (คั่นด้วยจุลภาค สูงสุด 5) แล้ว cron รอบถัดไปจะรัน `probeQueued()` และเก็บผลไว้ที่ `settings.model_probe_result`
- **ลบไฟล์ tenixe แล้ว**
- **test ที่ผลไม่แน่นอน (ช่วงต้นเดือนตามเวลาไทย):** แก้ใน `tests/profit.test.mjs`, `core.test.mjs` และ `smoke.test.mjs`
- **เทสต์ใหม่:** `tests/tidy.test.mjs`, `tests/modeltest.test.mjs`

### ข้อ 6: หน้า Code (`4014933`)
- **Terminal จริงบน Kyber Cloud:**
  - **หน้าเว็บ:** `public/code.js` → `termCloud()`, `cloudTerm()` และ `termPrompt()` ส่งเฉพาะไฟล์ที่เปลี่ยน และส่งทั้งโปรเจกต์ใหม่เมื่อได้ `need_sync` ปุ่มสลับ Kyber Cloud ↔ ในเบราว์เซอร์ใช้ `localStorage.termWhere`
  - **Worker:** `POST /api/cloud-term` (`src/user.js`) → `termApi()` ใน `src/cloud.js` (สิทธิ์ผ่าน `cloudTermOk`, จำกัด 1,000 คำสั่งต่อวัน, ข้อมูลไม่เกิน 25 MB) → Durable Object `term:<uid>` → `/sh`
  - **คอนเทนเนอร์:** `container/server.js` route `/sh` → `container/shexec.js` → `shExec()` รัน bash ใน `/term/p<pid>` ตั้ง timeout 120 วินาที และตัดผลลัพธ์ที่ 200 KB แล้วส่งไฟล์ที่เปลี่ยนหรือลบกลับมา
  - เครื่องปิดเองหลังว่าง 20 นาที (`TERM_IDLE`)
- **แท็บ Problems:**
  - ฟังก์ชัน: `lintAll()`, `problems()`, `drawProblems()`, `parseProblems()`, `problemsFromOutput()`
  - แยก error ได้หลายรูปแบบ: Python traceback, tsc และ `path:line:col`
- **Ctrl/⌘+P:** `quickOpen()` และ `fuzzy()` เปิดไฟล์ล่าสุดก่อน และพิมพ์ `ไฟล์:บรรทัด` เพื่อกระโดดไปบรรทัดได้
- **เมนู ⋯ (`#toolmenu`):** ย้ายปุ่มจัดรูป, ตัดบรรทัด, AI เดา, History และ Problems มาไว้ในเมนูนี้ สไตล์อยู่ใน `public/style.css`
- **เทสต์:** `tests/term.test.mjs` (รัน bash จริง + ตรวจสิทธิ์) และ flow ใหม่ใน `tests/e2e.mjs`

### งานก่อนหน้าในวันเดียวกัน (อ้างอิง)
- `7597e72`, `875e8e5`: Kyber Box บน VPS (`vps/boxd.js`, `vps/install.sh`, `tests/boxd.test.mjs`) ดูขั้นตอนเปิดใช้ใน `vps/README.md`
- `1569cf2`, `f53161c`, `b50c45f`: เลือกที่ทำงานของ AI (ในเบราว์เซอร์ / Kyber Cloud) ตอนเริ่ม session และแก้ตัวเลือกโมเดลบนมือถือ
- `6af9d1a`: หน้า Code รีวิวการแก้ของ AI ทีละ hunk, แบ่งจอ, แถบไอคอนด้านข้าง
- `8dbba68`: Harness ส่งเครื่องมือชื่อ browser ซ้ำ ทำให้ทุกคำขอได้ 400 (แก้แล้ว)

### แผนรอบถัดไป ส่วนที่ 1 (6 ธ.ค. 2569)

เจ้าของตัดสินใจแล้ว (ถามตอบในแชต):

- ปุ่มไม่ต้องแปลเป็นไทย คงภาษาอังกฤษได้ แต่**คำอธิบายใต้ปุ่ม/ในเมนูต้องเป็นภาษาไทย** และเพิ่มคู่แปลใน `public/i18n-en.js`
- เลขรุ่นในแอปคง "Kyber 3.5" ทุกจุด (Kyber 4 เป็นชื่อดีไซน์ภายใน)
- % ลิมิตแพลนแสดงที่เดียว: แถว `.sbrow` ใต้ช่องพิมพ์ (ปุ่ม `#lim` ในแชต, `#clim` ใน Code) ไม่แสดงที่หัวแชตและแถบข้าง
- ชื่อโมเดลบนจอแคบและแผง AI ของ Code ตัดชื่อค่ายออก (`mdlHTML` ใน `public/app.js`)
- พื้นหลัง Mode Chat และ Mode Code มีแสง hologram จาง (ท้ายส่วน `ui4-chat.css` ใน `public/style.css`)

สิ่งที่ทำ:

- **ป้ายเตือนโมเดล** (`modelWarnHTML` ใน `public/app.js`): แสดงอันเดียว มีปุ่ม "เปลี่ยนเป็น …" · เตือนแบบแนะนำขึ้นครั้งเดียวต่อแชต (`mwSeen` ตอนส่ง, `mwReset` ตอนเปิดแชตอื่น)
- **ป้าย "กำลังอัปเดตคุณภาพ" ของ Uncen:** เปิดปิดที่หลังบ้าน → ตั้งค่า → ฟีเจอร์ AI (setting `uncen_notice`, ค่าเริ่มต้นปิด)
- **ปุ่มใต้คำตอบ:** Copy, ดี, ไม่ดี, Regenerate อยู่บรรทัดเดียว ที่เหลืออยู่ในเมนู ⋯ (`details.amore`)
- **CSS ไฟล์เดียว:** `public/style.css` รวม 9 ไฟล์เดิมตามลำดับโหลด แบ่งส่วนด้วย `==== ชื่อไฟล์เดิม ====` · ตัดกฎที่ไม่มี class/id ในซอร์สแล้ว 250 กฎ · หน้า HTML ใน `public/` แก้มือ (`tools/pages.mjs` ไม่ตรงกับไฟล์จริงแล้ว อย่ารันทับ)
- **แคชแชตในเครื่อง** (`kc*` ใน `public/app.js`): 20 แชตล่าสุดใน `localStorage` คีย์ขึ้นต้น `kc:` · เปิดแชตเก่าขึ้นทันทีแล้วอัปเดตตามเซิร์ฟเวอร์ · ลบเมื่อ logout, ได้ 401 หรือเปลี่ยนบัญชี
- **ความเร็วที่วัดได้** (จำลองมือถือ: 4G 9 Mbps, หน่วง 150 ms, CPU ช้าลง 4 เท่า, เครื่องทดสอบในตัว): เปิดแชตแล้วพิมพ์ได้ใน 1.2–1.4 วินาที เป้าคือ 1 วินาที · เวลาที่เหลือคือการแปล CSS/JS ก้อนใหญ่และวาดหน้า ไม่ใช่การดาวน์โหลด · ยังไม่ได้แยกโค้ดเสียง/สร้างภาพออกจาก `chat.js` (วัดแล้วได้คืนราว 15 KB หลังบีบอัด ไม่คุ้มความเสี่ยง) · Kyber Cloud, Code และ Connectors โหลดเมื่อใช้อยู่แล้ว

### แผนรอบถัดไป ส่วนที่ 2 (6 ธ.ค. 2569)

- **Kyber Canvas** (`public/canvas.js` โหลดเมื่อเปิดไฟล์เอกสาร, `src/canvas.js`, เทสต์ `tests/canvas.test.mjs`)
  - เอกสารในบัญชี (ตาราง `user_files` ชนิด `doc`) เปิดเป็นหน้ากระดาษข้างแชต · กดย่อหน้าเพื่อแก้เป็น Markdown ของย่อหน้านั้น
  - เลือกข้อความ → แถบ "สั้นลง / ทางการขึ้น / แปล / ขยายความ / ตรวจคำผิด / สั่งเอง" → `POST /api/canvas/rewrite` (หักลิมิตแพลน, `usage.src='canvas'`) → แสดงส่วนต่างระดับคำ ลูกค้ากด "ใช้การแก้นี้" ก่อนจึงบันทึก
  - ทุกการแก้เป็นเวอร์ชันใหม่ มีหมายเหตุ เช่น `AI: สั้นลง` · ย้อนเวอร์ชันและส่งออก Word / PDF ใช้ของเดิม
  - เปิดจากคำตอบ: เมนู ⋯ ใต้คำตอบ → Canvas (คำตอบยาวเกิน 200 ตัวอักษร)
- **แถบคำสั่ง Ctrl+K** (`public/cmdk.js` โหลดเมื่อเรียกครั้งแรก, ตัวเรียกอยู่ใน `public/app.js`)
  - ทุกหน้าที่ล็อกอิน · มือถือ: ปัดลงจากแถบบนสุดของจอ (64px แรก)
  - ค้นแชต (ชื่อ และเนื้อหาผ่าน `/api/chats/search`), ไฟล์, Artifacts, Skills, โปรเจกต์ Code · คำสั่ง เช่น เปลี่ยนโมเดล เติมเงิน แชตใหม่ใน Workspace
  - ลิงก์ใหม่ที่หน้าแชตรับ: `/chat?open=uf:<id>`, `/chat?open=art:<id>`, `/chat?space=<id>`

- **ถามด่วนของแอปคอม** (แอป 0.17.0: `desktop/quick.js`, ส่วน "ถามด่วน" ใน `desktop/main.js`, หน้าเว็บ `public/quick.html` + `quick.js` + `quick.css`)
  - ปุ่มลัดเริ่มต้น `Alt+Space` · เปลี่ยนหรือปิดได้ที่ไอคอนถาด → ถามด่วน (`settings.quickKey`)
  - กล่องลอยเปิดหน้า `/quick` ของเว็บ ใช้บัญชีและโมเดลเดียวกับหน้าแชต ถามผ่าน `/api/chat` จึงได้แชตจริง ("เปิดเป็นแชต" เปิดแชตนั้นในหน้าต่างหลัก)
  - ข้อความที่เลือก: Linux อ่านจาก selection · Windows ยืมคลิปบอร์ดกด Ctrl+C แล้วคืนของเดิม (ไม่ยืมถ้าคลิปบอร์ดมีไฟล์)
  - "ดูจอนี้" จับภาพเมื่อติ๊กแล้วส่งเท่านั้น · "วางกลับ" กด Ctrl+V ให้ (Linux ต้องมี `xdotool` ไม่มี = คัดลอกไว้แล้วแจ้งให้กดวางเอง)
  - `quick.css` เป็นไฟล์แยกจาก `style.css` โดยตั้งใจ: กล่องต้องขึ้นทันที
  - ลองแล้วใน container (Electron บนจอจำลอง): แอปเริ่มไม่มี error จองปุ่มได้ กล่องเปิด `/quick` กลางจอ · **ยังไม่ได้ลองบน Windows จริง** (Ctrl+C / Ctrl+V ผ่าน PowerShell และการคืนโฟกัส)

- **ดู AI ทำงานสดบน Kyber Cloud แล้วรับช่วงต่อ** (`container/browser.js`, `container/server.js`, `src/cloud.js`, `src/cowork.js`, `public/cowork.js`)
  - งานที่ AI ใช้เบราว์เซอร์: มีภาพย่อ "จอของ AI · สด" มุมขวาบนของงาน (ดึง `GET /api/cowork/:id/live?id=watch` ทุก 2.5 วินาที) · แตะเพื่อขยายดู (อ่านอย่างเดียว)
  - "ให้ฉันทำเอง" → `POST /api/cowork/:id/takeover {on:true}` · AI รอที่การใช้เบราว์เซอร์ครั้งถัดไป (นานสุด 15 นาที) ผู้ใช้ควบคุมด้วย id `user` · "AI ทำต่อ" หรือปิดแผง → `{on:false}` แล้ว AI ได้หมายเหตุว่าผู้ใช้เข้ามาทำเอง ให้อ่านหน้าใหม่
  - วิดีโอย้อนหลัง: เก็บภาพทุกครั้งที่ AI ใช้เบราว์เซอร์ (สูงสุด 240 ภาพ) จบงานรวมเป็น `browser-replay.mp4` ด้วย ffmpeg แล้วส่ง event `video` (ต้องมีอย่างน้อย 3 ภาพ)
  - แก้บั๊กเดิม: คลิก/พิมพ์ในแผงเบราว์เซอร์ตอน AI ส่งต่อ (handoff) ถูกส่งไป `/api/api/...` จึงไม่ถึงเครื่อง ตอนนี้ถึงแล้ว
  - ลองแล้วในเครื่องพัฒนา: โมดูลเบราว์เซอร์กับ Chromium จริง (ดูสด, รับช่วง, คืน, วิดีโอ) และหน้าเว็บกับเครื่องจำลอง · ยังไม่ได้ลองกับงานจริงบน Cloud

- **แถบปุ่มใต้ช่องพิมพ์ไม่ทับกัน** (7 ธ.ค. 2569): `crowFit()` ใน `public/chat.js` วัดว่าแถบล้นจริง แล้วใส่ `.fit1` → `.fit3` ย่อป้ายเป็นไอคอนทีละขั้น (ทีม AI → ที่ทำงาน → ป้ายโหมด) · เดิมป้ายโหมดถูกตัดครึ่งและดูเหมือนทับปุ่ม "ทีม AI" ในแอปคอม
- เจ้าของอนุญาต (7 ธ.ค. 2569): ใช้ AI จริงทดสอบได้ แต่ต้องถามก่อนทุกครั้ง

- **ตรวจสลิปซ้ำอัตโนมัติ** (7 ธ.ค. 2569 · `recheckSlips` ใน `src/billing.js`, cron `*/5 * * * *` ใน `wrangler.toml`, เทสต์ใน `tests/slip.test.mjs`)
  - สาเหตุที่ "บางทีตรวจไม่ได้" (ข้อมูล 2–7 ธ.ค. หลังย้ายมา EasySlip v2): สลิปธนาคารกรุงเทพตอบ `slip is pending ... try again` (7 รายการ รอแอดมินเฉลี่ย 40–80 นาที) · ผู้รับแบบ `EWALLETID` เทียบเลขไม่ได้ (3 รายการ) · คำขอผิดรูปแบบ "Please provide either a payload string..." (2 รายการ ยังไม่รู้สาเหตุ) · QR อ่านไม่ได้ (รูปครอป/เบลอ)
  - แก้แล้ว: รายการที่ค้างเพราะธนาคารยังไม่พร้อม ถูกตรวจซ้ำทุก 5 นาที นาน 3 ชั่วโมง · ผ่าน = อนุมัติเอง · อายุสลิปนับจากเวลาที่ลูกค้าส่ง
  - `slip_check` เก็บ `_code` (เหตุผลที่ระบบตัดสิน) ไว้ดูย้อนหลัง · ข้อความ pending ไม่นับเป็น "ระบบตรวจพัง" แล้ว
  - ยังไม่แก้: ผู้รับแบบ `EWALLETID` (ต้องให้เจ้าของใส่เลข e-wallet ของร้านในช่องบัญชีผู้รับ) และคำขอผิดรูปแบบ (เอกสาร EasySlip เปิดจาก container ไม่ได้)

- **เมนู + ข้างช่องแชตเหลือของที่คนใช้** (7 ธ.ค. 2569 · เจ้าของเลือกเอง)
  - เมนู + เหลือ `TOOL_ORDER = ['pc', 'mcp', 'img', 'ups', 'web', 'rsch']` ใน `public/chat.js`
  - ย้ายไปแถบคำสั่ง Ctrl+K (`public/cmdk.js`): Skills, Prompt library, AI ประชุม, Connectors, Export chat
  - ตัดทางเข้า: โหมดติวเตอร์, โหมดเทพ, คุยด้วยเสียง (ลบข้อความโฆษณาในหน้าแรกและ `/kyber35` แล้ว) · โค้ดฝั่งเซิร์ฟเวอร์ยังอยู่ ยังไม่ลบ
  - Connectors ยังอยู่ในเมนู + ด้วย เพราะเคยมีลูกค้าหาไม่เจอ

- **ทดสอบ AI จริงบน production** (7 ธ.ค. 2569 · บัญชีทดสอบ · ค่าใช้จ่าย ฿0 ตามที่ระบบรายงาน)
  - Canvas: แก้ 3 แบบผ่าน (สั้นลง, ทางการ, คำสั่งเอง) · เพิ่มโมเดลสำรองให้ `/api/canvas/rewrite` (เดิมผู้ให้บริการล่ม = error ทันที)
  - Kyber Cloud: งานเปิดเว็บ 3 หน้าเสร็จปกติ แต่ **จอสด, รับช่วงต่อ, วิดีโอย้อนหลังยังไม่ทำงาน** เพราะ production รันงานบน Kyber Box (VPS, `box_vps_users=all`) และ image บน VPS เป็นของเก่า · deploy ไม่อัปเดต VPS

- **แถบขวาของแชตว่าง** (7 ธ.ค. 2569 · `crailDraw()` ใน `public/chat.js`): เพิ่มทางลัดเครื่องมือ (Skills, Prompt library, AI ประชุม = ของที่ย้ายออกจากเมนู +) และแชตล่าสุด 5 รายการ ใต้ลิมิต · ขึ้นเฉพาะจอ ≥1200px

- **เมาส์แยกต่อ agent บนจอสดของ Kyber Cloud** (7 ธ.ค. 2569)
  - `container/browser.js`: จำจุดล่าสุดที่แต่ละ agent กด/พิมพ์ (`point`, `aim`, `cursorList`) · `browserTool(a, root, onShot, who)` ทำทีละคำสั่ง ไม่ให้ agent หลายตัวกดแทรกกัน
  - ทีม AI ส่งตัวตนมากับการเรียกเครื่องมือ: `desktop/swarm.js` → `callTool(nm, x, { agent })` → `container/server.js`
  - ตำแหน่งส่งถึงหน้าเว็บทาง header `x-cursors` (ผ่าน `vps/boxd.js`, `src/cloud.js`, `src/cowork.js`) · `cwCursors()` ใน `public/cowork.js` วาดทับจอสดและภาพย่อ · ซ่อนตอนผู้ใช้คุมเอง
  - ยังไม่ทำ: เมาส์ในวิดีโอย้อนหลัง · ใช้ได้บน production เมื่อ VPS อัปเดต image (ข้อเดียวกับจอสด)
  - **แอปคอม (เครื่องลูกค้า):** `desktop/browse.js` จำเมาส์ต่อ agent + `live()` (ภาพจอของหน้าต่างซ่อน) · IPC `desk:agentLive` · `astraDesktop.agent.live(sid)` · หน้าแชตเรียก `pcWatch()` ใน `public/chat.js` เมื่อ Agent ใช้เครื่องมือ browser · ดูอย่างเดียว ไม่มีรับช่วงต่อ · ต้องใช้แอปรุ่นที่มี `agent.live` (รุ่นเก่าไม่ขึ้น ไม่พัง)
 - **เมาส์ลอยทับจอจริง (แอปคอม · โหมดคุมคอมทั้งเครื่อง):** `desktop/overlay.js` = หน้าต่างใสทับจอหลัก คลิกทะลุ ไม่รับโฟกัส `setContentProtection` (ไม่ติดในภาพที่ส่งให้ AI) · `screenRun` ใน `main.js` เรียก `overlay.point(agent, x, y, คลิก?)` ก่อนขยับเมาส์จริง และทำทีละชุด (`screenChain`) เพราะเครื่องมีเมาส์จริงตัวเดียว · ซ่อนเองเมื่อเงียบ 90 วิ / กดหยุด · ยังไม่ได้ลองบน Windows จริง (ลองแล้วบน Electron + Xvfb)
 - **Settings 4 แท็บ** (`settingsSheet(tab)` ใน `app.js` · เนื้อหาแท็บใน `public/settings-ui.js` โหลดเมื่อเปิด): General · Appearance (ต่อเครื่อง: `theme`, `ui_accent`, `ui_font`, `fsize`, `ui_density`, `ui_radius`, `fx` → `theme.js` ใส่ `data-accent/font/density/radius/ts` ที่ `<html>` · กฎ CSS อยู่ท้าย `style.css`) · AI (ต่อบัญชี: `users.prefs` JSON = tone/length/lang/name ผ่าน `PUT /api/me {prefs}` → `styleBlock()` ใน `src/ai.js` ต่อท้าย system ของแชตเว็บเท่านั้น ไม่แตะ API และ Agent) · Agent (โชว์เฉพาะแอปคอม · คีย์ `pcAgent*` ชุดเดียวกับแผงในหน้าแชต)
 - **เบราว์เซอร์แยกต่อ agent (ทีม AI ทำพร้อมกันจริง):** แอปคอม `createBrowsers()` ใน `desktop/browse.js` = หน้าต่างซ่อน + partition แยกต่อ agent (เกิน 5 ตัว ใช้ของหัวหน้าร่วม) · `live()` คืน `screens[]` · Cloud `container/browser.js` = แท็บแยกต่อ agent (`slotOf`/`pageOf`, คิวต่อแท็บ) · `liveShot('watch:<id>')` ขอจอของ agent ตัวนั้น · มีหลายจอ header `x-cursors` เป็น `{c,s,a}` (จอเดียวยังเป็น array เหมือนเดิม) · หน้าเว็บวาดเป็นตารางด้วย `cwGrid()` ใน `chat.js` · "ให้ฉันทำเอง" และวิดีโอย้อนหลังยังเป็นของแท็บหัวหน้า (วิดีโอรวมภาพทุกแท็บตามลำดับเวลา) · Cloud ใช้ได้เมื่อ VPS รัน install.sh
 - **หน้าแพลน:** แถวคุณสมบัติมีไอคอน (`.pl-li` ใน `planTiles()`) · `/api/plans` ส่ง `agent`, `cloud` เพิ่ม (มาจาก `plans.agent`, `plans.cowork`)
  - `cwCursors`, `cwSetImg` ย้ายมาอยู่ `public/chat.js` ใช้ร่วมกันทั้ง Cloud และแอปคอม
  - โหมด `computer` (คุมจอจริงของลูกค้า) ใช้เมาส์จริงตัวเดียว ไม่มีเมาส์แยก

## 5. งานค้าง / ต้องตามต่อ
- **ต้องให้เจ้าของทำ (7 ธ.ค. 2569):** รัน `bash /srv/kyber/src/astracode/vps/install.sh` บน VPS เพื่ออัปเดต image ของ Kyber Box แล้วทดสอบจอสด/รับช่วงต่อ/`browser-replay.mp4` อีกรอบ
- **ต้องให้เจ้าของทำ (7 ธ.ค. 2569):** บัญชีผู้ให้บริการเงินหมดตั้งแต่ ~08:08 น.: key `SEEK_KEY` (DeepSeek) และช่องของ ChatGPT 6.1 Sol · ตอนนี้ระบบสลับไปโมเดลสำรองให้เอง

1. **Kimi K3.1 Pro (id 83) เปิดใช้แล้ว (`active=1`) 6 ธ.ค. 07:10 UTC:**
   - ช่องทางเดิม `uncensored-models` ไม่มีโมเดลนี้ → ย้ายไป `https://api.maxplus-ai.cc/chinese-specials/v1` + `CN_KEY`
   - ช่องทางนี้ไม่รับฟิลด์ `thinking` → แก้ใน `src/ai.js` (`NO_EXTRA`, `UNSUPPORTED_RE`): เจอ 400 unsupported_parameter แล้วตัดฟิลด์เสริมแล้วส่งใหม่ จำไว้ต่อโมเดล · test อยู่ใน `tests/tidy.test.mjs`
   - ทดสอบรอบ cron 07:00 UTC ผ่าน 4/4 (ข้อความ, ไทย, เครื่องมือ, คิด) ค่าทดสอบ ฿0.006
   - ราคาขายยังว่าง (`price_in/out` = null): Wallet คิดราคาเป็นต้นทุน × (1 + `price_markup` 50%) = in ฿3.92 / out ฿19.64 ต่อ 1M token · อยู่ใน 11 แพลน ตัวคูณ ×1 · ถ้าเจ้าของจะตั้งราคาเองต้องให้เจ้าของทำ
2. **โมเดล 35/77 ที่ตอบ 400 เป็นครั้งคราว:** ดู events ที่ขึ้นต้นด้วย `api: [m.. ] upstream 400` เพื่อหารูปแบบคำขอที่ทำให้พัง
3. **Opus ผ่าน MaxPlus นับ token สูงผิดปกติ:**
   - ข้อความเดียวกัน 37,200 ตัวอักษร: `claude-opus-5.5` รายงานราว 41,000 token (input + cache ซ้อนกัน) ส่วน `claude-opus-5.5-pure` รายงาน 12,000–17,600
   - ตอนข้อความสั้นสองตัวนับใกล้กัน
   - ⚠️ `/v1/messages/count_tokens` ของเราเป็นค่าประมาณจากจำนวนตัวอักษร (`estTokens` ใน `src/api.js`) ไม่ใช่ tokenizer จริง ห้ามใช้เป็นฐานเทียบ
   - แนะนำให้ถามผู้ให้บริการ MaxPlus
4. **ข้อเสนอราคา/ตัวคูณ** ในหลังบ้าน → กำไรต่อโมเดล รอเจ้าของอนุมัติ
5. **Kyber Box:** ตรวจกับเจ้าของว่าหมุน (rotate) token ของ boxd และ Cloudflare Tunnel ที่เคยหลุดในแชตแล้วหรือยัง ก่อนเปิดให้ลูกค้าใช้ (แผนอยู่ใน `vps/README.md`)
6. **งานเก่าที่ยังไม่จบ** (จากรายการงานก่อนหน้า):
   - Browser agent / Tutor / Arena / Voice
   - สแกนบั๊กแบบ static ของ harness/cloud/Code/v1
   - bench DeepSeek 4.1 Flash เทียบ Sonnet 5.5 (งบ ฿100)
   - profile ต่อตระกูลโมเดล
   - TikTok auto-poster ส่วน Electron driver และ Mock Studio

## 6. วิธีทำงานกับข้อมูลจริงอย่างปลอดภัย

- **อ่าน D1:**
  1. สร้าง workflow ชั่วคราวใน `.github/workflows/` บน branch ทำงานเท่านั้น โดยตั้ง trigger `on.push.paths` เป็นไฟล์ workflow นั้นเอง
  2. ใช้ secret `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` และ `npx wrangler@4.162.0 d1 execute astracode --remote --json --command "..."`
  3. ถ้ามีข้อมูลรายคน ให้เข้ารหัส output ก่อนพิมพ์ใน log แล้วถอดรหัสในเครื่อง
  4. ลบไฟล์ workflow และไฟล์ที่ดึงมาทุกครั้ง **ก่อน push ขึ้น main** (ดูตัวอย่างได้จาก commit "Remove one-off D1 workflow")
- **ยิง `/v1` จริง:** `https://kyber.hypatir.dev/v1` ใช้ API key ของเจ้าของที่ตั้งเป็น network secret ของ environment ห้ามเขียน key ลงไฟล์
- **งบทดสอบโมเดล:** รวมไม่เกิน ฿100 ต่องาน ถ้าจะเกินต้องถามก่อน

## 7. Git

- branch ทำงาน: `ccr-84ca511c-jo3r38` ส่วน main คือ production (push แล้ว deploy อัตโนมัติ)
- ท้าย commit message:
  ```
  Co-Authored-By: <ชื่อ AI ที่ทำงาน>
  Claude-Session: <ลิงก์ session>
  ```
- อย่าสร้าง PR ถ้าเจ้าของไม่ได้ขอ

## 7 ธ.ค. 2569 · ราคาโมเดล + เทสต์จอ AI ด้วยแอปจริง
- D1 `models` (เจ้าของยืนยันแล้ว): ต้นทุน id 54, 72 ตามผู้ให้บริการ (ราคาขายเดิม) · id 68 Uncen Lite ปิด (`active=0`, ต้นทุนผู้ให้บริการขึ้น 12 เท่า) · เพิ่ม id 84 `Qwen 4 35B Uncen Lite` (ราคาขายว่าง = ต้นทุน +50%, แพลนชุดเดียวกับ id 79) และเป็นตัวสำรองแทน 68 · id 13, 15 ต้นทุนช่อง Claude Cursor Ultra ใหม่ · id 12 Haiku ย้ายไปช่อง Ultra (`CLAUDE_ULTRA_KEY`) เพราะคีย์ช่องเดิมตอบ 403 "not bound to this Channel"
- Haiku (id 12) ยัง `public=0`: ใช้ในแชตได้ แต่โหมด Agent ของแอปคอมเรียกผ่าน `/v1` ไม่ได้ (404) · id 36 Claude Sonnet 5.5 ผู้ให้บริการตอบ `model_access_restricted` ตอนเทสต์
- เทสต์แอป Desktop จริงบน Linux: ตัวเปิดใน scratchpad ตั้ง proxy, cookie บัญชี uicheck, แทนกล่องยืนยันของระบบ แล้ว `require` `desktop/main.js` ตรงๆ · ขับหน้าต่างผ่าน CDP พอร์ต 9333 · งาน `/swarm 3` ด้วย ChatGPT 6.2 Sol Fast เสร็จใน ~1.5 นาที
- บั๊กที่เทสต์จริงเจอและแก้แล้ว (`public/chat.js`): ลูกทีมส่งเหตุการณ์ `sub` ปุ่มดูจอสดจึงไม่ขึ้นในโหมดทีม · ภาพย่อขึ้นไอคอนรูปแตกเมื่อหน้าต่างซ่อนยังไม่วาด
- เทสต์ Kyber Cloud จริง (บัญชี uicheck, `/swarm 3`, ChatGPT 6.2 Sol Fast): จอแยกต่อ agent + เมาส์ทำงานบน VPS · บั๊กที่เจอและแก้: ปุ่มจอสดไม่ขึ้นในโหมดทีม (Cloud ส่งงานลูกทีมเป็น `info` "<งาน>: browser <url>") · ภาพจอค้าง 20 วิ แล้ว 404 เมื่อ Chromium บน VPS ไม่วาดแท็บ (สาเหตุแท้ยังไม่ยืนยัน จำลองด้วย Chromium 153 ในเครื่อง dev ไม่ติด) → `container/browser.js` จำกัดเวลาถ่าย 2.5 วิ + ส่งภาพล่าสุดของจอนั้นแทน, ไม่นับแท็บเปล่าของหัวหน้า · หน้าเว็บโหลดทุกจอพร้อมกัน คงภาพเดิมของจอที่ไม่ตอบ
- ⚠️ โค้ด container รอบนี้ยังไม่อยู่บน VPS จนกว่าเจ้าของรัน `vps/install.sh` อีกครั้ง · ทุก deploy ที่แก้ `container/` Kyber Cloud ตอบ 503 ราว 2-3 นาที (รอบแรกของ workflow ยังไม่มี `AGENTBOX`)

## 7 ธ.ค. 2569 · cache ของ Claude + ภาพเคลื่อนไหวประจำหน้า

- **cache ของ Claude ต่ำ ไม่ได้เกิดจากโค้ดเรา** ทดสอบจริงผ่าน `/v1/messages` (บัญชีทดสอบ ใช้เงิน ฿15.29):
  - ช่วง 19–27 พ.ย. อ่าน cache ได้ 11–24% (ชื่อโมเดลตอนนั้นลงท้าย `-eco`) · ตั้งแต่ 29 พ.ย. ได้ 57–79% ค่าเฉลี่ย 30 วันจึงออกมา 34–36%
  - ช่อง Kiro (id 35, 36): ส่งคำขอเดิมซ้ำ 5 ครั้ง ห่างกัน 15 วินาที อ่าน cache ได้ 0–47% ไม่คงที่ · เนื้อหาใน `system` ไม่ถูก cache เลย (0 ทั้ง 2 ครั้ง) · เว้น 7 นาที = 0 (cache 1 ชม. ไม่ทำงาน)
  - คำขอที่ไม่เคยส่งมาก่อนก็รายงานว่าอ่าน cache ได้ราว 10K token และ `input_tokens` ของคำขอเดิมเปลี่ยนไปมา (22K–32K) ช่อง Pure (id 71) เป็นแบบเดียวกัน = ตัวเลข cache มาจากผู้ให้บริการ ไม่ใช่ prefix cache จริง
  - ทางแก้อยู่ที่ผู้ให้บริการ (MaxPlus) ไม่ใช่ `src/ai.js`
- **ภาพเคลื่อนไหวประจำหน้า**: `k4Fig(name)` ใน `public/app.js` (dev, lock, pulse, meter, talk) วางใน hero ของ Developers, Security, Status, Pricing, Support ด้วย class `k4-phf` · CSS อยู่ท้าย `public/style.css` · หน้า Chat/Code/Cloud ตอนว่างมีเคอร์เซอร์กะพริบท้ายคำทักทาย · หน้า Plans ไม่แตะ
- **ซ่อน/เปิดแถบข้าง (จอกว้างกว่า 760px, จำค่าใน localStorage)**:
  - แถบซ้าย Chat/Code/Cloud: ปุ่ม `#sideoff` ในหัวแถบ, ที่จับ `#sideon` ริมจอ, class `.chat.side-off`, คีย์ `sideOff` (`sideOff()` ใน `public/chat.js`)
  - Kyber Cloud แถบขวา: ปุ่ม `#cwpane`, class `.cw-noside`, คีย์ `cwSideOff`
  - หน้า Code ตอนเปิดโปรเจกต์ (1000px ขึ้นไป): ปุ่ม `#tgai` และ `#tgfiles` บนแถบหัว, `data-noai` / `data-nofiles` บน `.ide`, คีย์ `ideNoAi` / `ideNoFiles` · ตอนซ่อน `.ide-body` ใช้ flex แทน grid · layout แชตที่จอแคบกว่า 1280px ช่องไฟล์เป็นแท็บ จึงไม่มีปุ่ม `#tgfiles`
- ภาพเคลื่อนไหวชุดสอง: frames (Gallery), page (Blog), site, wave, talk, scan, swap (หน้าเครื่องมือ ขนาด 190px) · Kyber Cut, Arena, Recap ยังไม่มี
- บัญชีทดสอบ 672 มีโปรเจกต์ Code ว่าง 1 อันจากการตรวจปุ่ม

## 7 ธ.ค. 2569 · เจาะระบบตัวเองแล้วอุดช่องโหว่

ตรวจด้วยการอ่านโค้ดทั้งระบบและยิงจากภายนอกแบบไม่ล็อกอิน ไม่พบช่องเข้าบัญชีคนอื่นหรือหลังบ้าน ที่แก้แล้ว:

- **Wallet ระหว่างคำขอรัน**: ของขวัญ ซื้อแพ็ก ซื้อแพลนด้วย Wallet และรีเซ็ตลิมิต ตอบ 409 ถ้ามีคำขอ AI ของบัญชีนั้นกำลังรัน (`walletIdle` ใน `src/core.js` เช็กล็อก `chatlock:` และ `walletlock:` ในคำสั่งตัดเงินเดียวกัน)
- **งบแชตที่จ่ายจาก Wallet**: อ่านยอดจริงตอนเริ่มตอบ ช่องแรกใช้ได้ครึ่งยอด ช่องที่ 2–3 ช่องละ 1/4 (เดิมทุกช่องได้เต็มยอด) แบบเดียวกับ `/v1`
- **`/api/connectors/go`**: รับเฉพาะคำขอที่เปิดจากหน้าเว็บเราเอง (`Sec-Fetch-Site: same-origin` หรือ Referer ของเรา)
- **สิทธิ์เครื่องมือ connector**: ค่าเริ่มต้นของเครื่องมือที่แก้หรือส่งข้อมูลออก = ถามก่อน เครื่องมืออ่าน = อนุญาต ผู้ใช้ตั้ง "อนุญาตเสมอ" รายเครื่องมือได้เหมือนเดิม `/v1/mcp/*` ไม่ให้เครื่องมือที่ยังเป็น "ถามก่อน"
- **`/v1/mcp/*`, `POST /v1/plugins`, `/v1/remote/push`**: ใช้ได้เฉพาะ key ชื่อ `Desktop Agent` หรือ `Cloud Agent`
- **`/v1/adult`**: key ต้องเป็นของงานใน `cowork_tasks` จริง และติดเพดาน Wallet รายวัน ผู้ใช้ตั้งชื่อ key ขึ้นต้น `Cloud Agent` ไม่ได้
- **ทีม**: `/api/team/add` ส่งคำเชิญแทนการดึงเข้าทีมทันที
- **Skill จากลิงก์**: แสดงเนื้อหาให้กดยืนยันก่อนนำเข้า
- **`tools` ของ `/v1/messages`**: ตัดเครื่องมือที่รันฝั่งผู้ให้บริการ (`web_search`, `web_fetch`, `code_execution`, `mcp_toolset`)
- **หลังบ้าน**: `key_name` ของโมเดลและค่าตั้ง `*_key_name` ตั้งเป็น secret ของระบบไม่ได้ (`SYS_SECRET` ใน `src/admin.js`)
- **อื่น ๆ**: `next` หลังล็อกอินไม่รับอักขระควบคุม คูปองลองได้ 20 ครั้งต่อชั่วโมง `/api/context` ไม่อ่านโปรเจกต์คนอื่น `/api/mcp` ไม่ส่ง URL ของ server กลาง อีเมลแจ้ง lead ของบอทไม่เกิน 50 ฉบับต่อวันต่อบอท คืนเงินรายการเติมแล้วดึงโบนัสเติมครั้งแรกกลับ

ยังไม่ได้แก้ (ต้องให้เจ้าของตัดสินใจ):

- Kyber Sites อยู่บนโดเมนหลัก ต้องมีโดเมนแยก
- API โหมดแพลนยิงขนานตอนลิมิตใกล้เต็มยังทะลุได้เล็กน้อย และงบรายเดือนของ key ทะลุได้เท่าจำนวนคำขอขนาน
- โบนัสเติมครั้งแรกและค่าแนะนำยังปั่นได้ด้วยบัญชีสำรอง
- ค่าใช้จ่ายอื่นจาก Wallet (วิดีโอ, Kyber Cut, งานตั้งเวลา) ยังไม่เช็กคำขอที่กำลังรัน
- `/handoff` (ถ้าตั้ง `PUBLIC_URL`), การรวมบัญชี LINE, VPS ที่ไม่มี `GVISOR=1`

## 7 ธ.ค. 2569 · Rework หน้า Code ระยะ 1 (มือถือ)

เจ้าของอนุมัติแบบแล้ว (mockup อยู่ในแชต): โครงเดียวแบบ VS Code + AI ด้านขวาบนคอม · มือถือสั่ง AI เป็นหลัก · เลิกโหมด "แชตกว้าง" · ไอคอนไฟล์เป็นโลโก้ภาษาจริง · offline เก็บไว้ทำใน app mobile

ทำแล้ว (จอ ≤999px):
- แถบล่าง 4 หน้าตายตัว AI · Files · Code · Preview · เปิดที่ AI เสมอ · `aiMode()` คืน `page` อย่างเดียว (ตัวเลือก "รูปแบบ AI บนมือถือ" ถูกถอด · CSS ของ sheet/bar/split ยังค้างอยู่ ลบได้ตอนทำระยะ 2)
- แถบบน: กลับ · ชื่อโปรเจกต์ · Run · `#idemore` (Git, Publish, History, Editor settings, Export zip, Exit Code mode)
- Files เป็นหน้าเต็ม แถว 44px (ไม่ใช่ลิ้นชักแล้ว · `drawer()` ยังอยู่แต่ไม่มีผลบนมือถือ)
- Code: ปุ่มลอย `#askai` · คีย์บอร์ดขึ้น (`data-kb`) = ซ่อนแถบล่าง
- Preview: แถบ `#dvbar` จำลองขนาดจอ Fit / Phone / Tablet / Desktop + เลือกรุ่น + หมุน (`fitOut()` ใน `code.js` ใช้ `DEVICES` จาก `chat.js` · จำค่าใน `cdDev`) ใช้ได้ทั้งมือถือและคอม · ปุ่ม `#rmob` เดิมถูกถอด
- `public/fileicons.js`: โลโก้ 50 ภาษา/เครื่องมือ (Simple Icons, CC0) โหลดแบบ lazy จาก `code.js` · นามสกุลที่ไม่รู้จักใช้ไอคอนเส้นเดิม
- `tests/uicheck.mjs` เพิ่ม `SHOTS_THEME` และ `SHOTS_ONLY='/code?p=PROJ'` ไว้ถ่ายภาพหน้าเดียว

ยังไม่ทำ:
- ระยะ 2 (คอม): activity bar, แผงล่าง, status bar, ปุ่มซ่อนแผง 3 ปุ่ม, ถอด `clayout` / `data-layout="chat"`
- ระยะ 3: การ์ดไฟล์ที่ AI แก้ (Keep / View diff / Undo)
- Console / Terminal / Problems บนมือถือยังเป็นแถวแท็บเดิม ไม่ใช่แผ่นลอยตาม mockup

## 7 ธ.ค. 2569 · Rework หน้า Code ระยะ 2 (คอม)

จอ ≥1000px เป็นโครงเดียวแบบ VS Code · โหมด "แชตกว้าง" ถูกถอดทั้ง JS และ CSS (`chatLayout`, `setRp`, `clayout`, `crp`, `data-layout`, `data-rp`, `.rp-tabs`, `data-aimode`)

- แถบบน: กลับ · ชื่อ · `#cmdk` (Ctrl P) · ปุ่มซ่อนแผง 3 ปุ่ม `#tgfiles` / `#tgpanel` / `#tgai` · Publish · Run
- `.ide-act` activity bar: Explorer, Search, Git, Preview, History, Editor settings · เมนูหลักของแอป (`.side`) ซ่อนในหน้าโปรเจกต์
- Explorer: หัว `.ex-h` + ปุ่ม `+` เปิด `addSheet()` (แผ่น New เดียวกับมือถือ) · `.ftools` ซ่อนทุกจอ แต่ยังอยู่ใน DOM เพราะปุ่มอื่นสั่ง `.click()` ผ่านมัน
- แผงขวา `data-right` = `ai` | `prev` | ว่าง (`setRight()` · จำใน `ideRight`) · Preview ย้ายจากแท็บ Output มาอยู่ `.ide-prev` บนจอกว้าง: `placeOut()` ย้าย `#dvbar` + `#out` ตาม breakpoint แล้วรันซ้ำ
- แผงล่าง `data-run`: Console / Terminal / Problems · `runTab('out')` บนจอกว้าง = เปิด Preview แผงขวา
- `.ide-sb` status bar: branch, จำนวน Problems, Ln/Col, ภาษา, Limit (`setLim()` อัปเดตทั้ง `#clim` และ `#sblim`)
- ข้อความ AI ซ่อนบล็อกแก้ไฟล์ดิบเสมอ (เดิมทำเฉพาะโหมดแชต)

ยังไม่ทำ: ลากปรับขนาดแผง · AI กับ Preview เปิดพร้อมกันบนจอกว้างมาก · badge จำนวนไฟล์ที่เปลี่ยนบนไอคอน Git · ระยะ 3 (การ์ด Keep / View diff / Undo)

## 7 ธ.ค. 2569 · Rework หน้า Code ระยะ 3 + ถอดป้ายเตือนโมเดล

- การ์ดไฟล์ที่ AI แก้ (`aiSumHTML` ใน `code.js`): รายการไฟล์พร้อมโลโก้ +/− และปุ่ม Keep / View diff / Undo · Keep = ลบ `m._prev` แล้วขึ้น "Kept" (เก็บในหน่วยความจำ ไม่ลง D1) · ปุ่มในแผ่นตรวจ diff เป็นอังกฤษ
- ตัวเลขไฟล์ที่ AI แก้บนแท็บ Files (มือถือ) เคยเป็นจุดเหลืองว่าง แก้แล้ว
- เจ้าของสั่งถอดป้าย "Model นี้ไม่เก่งงาน Agent / เขียนโค้ดหลายขั้นตอน" ออกจาก `modelWarnHTML` (`app.js`) ทุกหน้า · ป้ายอื่น (ไม่รองรับ Agent, ไม่เสถียร, แพงพิเศษ, Uncen) ยังอยู่

## 7 ธ.ค. 2569 · แผน Mobile App (ยังไม่เริ่มทำ รอเจ้าของสั่ง)

เจ้าของเลือก: Android ก่อน · แจก APK จากเว็บก่อน (ขายแพลน/เติมเงินด้วยสลิปได้เหมือนเดิม ไม่ลงร้าน) · รุ่นแรกมี push, แชร์เข้า Kyber, เปิดโฟลเดอร์ในเครื่อง + offline · ไม่เอาล็อกลายนิ้วมือ

ของที่มีแล้ว: `mobile/` เป็น Capacitor 6 เปล่า (`server.url` ยังชี้โดเมนเก่า `astracode.panderx.xyz`, `appId` `xyz.panderx.astracode`) ยังไม่มีโฟลเดอร์ `android/`

ลำดับงาน:
1. **เปลือกแอป + APK อัตโนมัติ** — แก้ `server.url` เป็น `https://kyber.hypatir.dev` · สร้าง `android/` · workflow ใหม่ build APK ที่เซ็นแล้วเมื่อ `mobile/` เปลี่ยน แล้วออก GitHub release แบบเดียวกับแอปคอม · หน้าดาวน์โหลดบนเว็บ · แอปเช็กเวอร์ชันแล้วชวนอัปเดต · ต้องแก้ในเปลือก: ล็อกอิน Google (Google บล็อก WebView ต้องเปิดผ่าน Custom Tabs แล้ว deep link กลับ), อัปโหลด/ดาวน์โหลดไฟล์, ไมค์, ปุ่ม back
2. **แชร์เข้า Kyber** — intent filter รับข้อความ/รูป/ไฟล์ แล้วส่งเข้าหน้าแชตทางเดียวกับ share target ของเว็บ
3. **Push** — Web Push ใช้ใน WebView ไม่ได้ ต้องใช้ FCM: ตาราง token ใน D1 + ฟังก์ชันส่งคู่กับ Web Push เดิม
4. **โฟลเดอร์ในเครื่อง + offline** — สะพานแบบเดียวกับ `window.astraDesktop` ของแอปคอม (หน้า Code รองรับโฟลเดอร์จริงอยู่แล้วผ่าน `#localb`) ใช้ตัวเลือกโฟลเดอร์ของ Android · offline: เก็บเปลือกเว็บ + ไฟล์โปรเจกต์ไว้ในเครื่อง แก้โค้ดได้ แล้ว sync เมื่อมีเน็ต · AI ใช้ไม่ได้ตอน offline

ต้องได้จากเจ้าของ (ห้ามส่งในแชต): keystore เซ็น APK เป็น GitHub secret · โปรเจกต์ Firebase + service account เป็น secret ของ Worker · ยืนยัน `appId` (เสนอ `dev.hypatir.kyber` เปลี่ยนไม่ได้หลังลงร้าน)

ความเสี่ยง: APK นอกร้านจะขึ้นคำเตือน Play Protect ตอนติดตั้ง · ถ้าลง Play Store ภายหลังต้องซ่อนหน้าซื้อหรือใช้ Play Billing · ข้อ 4 เป็นงานใหญ่สุดและต้องทดสอบบนเครื่องจริง ซึ่ง session บนคลาวด์ทำไม่ได้ (ทดสอบได้แค่ emulator ใน CI)

## 7 ธ.ค. 2569 · Mobile App ขั้น 1 เริ่มแล้ว (เปลือก Android)

- `mobile/capacitor.config.json`: `appId` `dev.hypatir.kyber` · `server.url` `https://kyber.hypatir.dev`
- `mobile/android/` สร้างด้วย `cap add android` (commit ไว้ใน repo) · ไอคอนและ splash ใช้ `astracode/public/icon-512.png`
- `.github/workflows/mobile.yml`: push ที่แตะ `mobile/` = build APK แล้วอัปขึ้น GitHub release แท็ก `mobile-latest` · มี secret `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` = `Kyber.apk` เซ็นจริง · ไม่มี = `Kyber-debug.apk`
- ยังไม่ทำในขั้น 1: ล็อกอิน Google ในแอป, อัปโหลด/ดาวน์โหลดไฟล์, ไมค์, หน้าดาวน์โหลดบนเว็บ, แจ้งเวอร์ชันใหม่

## 7 ธ.ค. 2569 · Mobile App ขั้น 1 ที่เหลือ + ขั้น 2 (ยังไม่ได้ลองบนเครื่องจริง)

- APK เซ็นจริงแล้ว: เจ้าของสร้าง keystore เองใน Termux ใส่ secret 4 ตัวแล้ว · ลิงก์ `/download/android` · workflow ตรวจ secret ก่อน build และบอกสาเหตุใน annotation
- `astracode/public/native.js` (โหลดจาก `app.js` เฉพาะในแอป ผ่าน `window.Capacitor`): ล็อกอิน Google/LINE, ปุ่มย้อนกลับ, บันทึกไฟล์ลง Download, ครอบ `webkitSpeechRecognition`, ชวนอัปเดต
- ล็อกอิน Google/LINE ในแอป: เปิด `/api/oauth/<who>?app=<sha256 ของรหัสลับ>` ในเบราว์เซอร์ของเครื่อง → server ส่งกลับ `dev.hypatir.kyber://auth?t=<ตั๋ว>` (`appTicket` ใน `src/move.js`) → แอปเปิด `/handoff?t=&v=<รหัสลับ>` · ตั๋วใช้ได้ครั้งเดียว 2 นาที และต้องมีรหัสลับ (แอปอื่นดักลิงก์ไปใช้ไม่ได้)
- `MainActivity.java`: ตัวดาวน์โหลดของเครื่องสำหรับลิงก์ http · รับแชร์ (SEND / SEND_MULTIPLE): ข้อความ → `/chat?text=` · ไฟล์ → POST `/share-in` แล้วเปิดหน้าที่ตอบกลับ
- `/api/app/android` อ่าน `version.txt` ใน release `mobile-latest` (เลข run ของ workflow = `versionCode`) · ไม่มีเน็ต = `mobile/www/offline.html`
- ยังไม่ทำ: ขั้น 3 push (รอโปรเจกต์ Firebase จากเจ้าของ) · ขั้น 4 โฟลเดอร์ในเครื่อง (ต้องทำสะพานแบบ `window.astraDesktop.fs` ด้วย SAF) · เชื่อม Google ให้ AI ใช้ (gconn) ในแอปยังไม่รองรับ
- แถบข้างแชต: โหมดเลือกหลายแชตแล้วลบพร้อมกัน (`SEL`, `selMode`, `selDelete` ใน `chat.js`) · ลบทีละแชตไม่ถามยืนยัน มี toast กู้คืน

## 7 ธ.ค. 2569 · Mobile App ขั้น 3 push (FCM) โค้ดพร้อม รอเจ้าของใส่กุญแจ

- `src/push.js`: ตาราง `fcm_tokens` · `POST/DELETE /api/push/fcm` · `sendFcm` (HTTP v1, JWT RS256) ถูกเรียกจาก `sendPush` เดิม จึงได้ทุกเหตุการณ์ที่ Web Push ส่งอยู่แล้ว
- service account เก็บใน settings คีย์ `fcm_service_account` (หลังบ้าน › ตั้งค่า › แจ้งเตือนแอปมือถือ) ไม่ส่งกลับออก API
- แอป: `window.nativePush` ใน `native.js` ต่อกับปุ่มแจ้งเตือนเดิมในหน้าบัญชี · ปลั๊กอิน push ใส่เฉพาะตอน build ที่มี secret `GOOGLE_SERVICES_JSON` (workflow ตรวจ package name ให้)
- เจ้าของต้องทำ: secret `GOOGLE_SERVICES_JSON` ใน GitHub · วาง service account JSON ในหลังบ้าน

## 7 ธ.ค. 2569 · สลิปที่ระบบไม่ตรวจให้: สาเหตุและที่แก้

- ข้อมูล 30 วัน (378 สลิป): สาเหตุหลักที่ต้องให้แอดมินกด = ผู้รับในสลิปเป็น `EWALLETID` 15 หลัก (ปิดเลขกลาง) เทียบกับพร้อมเพย์/เลขบัญชีร้านไม่ได้ → `receiver_unverified`
- แก้: `receiverMaskMatches` ใน `src/billing.js` · ตั้งเลขแบบมี x ใน `easyslip_receiver` (เช่น `004xxxxxxxx1234`) · อนุมัติเองเมื่อหลักที่เห็นตรง + ชื่อและนามสกุลตรง (`receiverNameStrict`)
- เตือนแอดมินซ้ำ: `slipRemind` (15 นาที / 3 ชั่วโมง) เรียกจาก cron 5 นาที · push สลิปเปิด `/admin?tab=payments`
- EasySlip v2: ถ้ารูปแบบหลักและสำรองไม่ผ่านทั้งคู่ เก็บคำตอบของรูปแบบหลักไว้ (เดิม `VALIDATION_ERROR` ของรูปแบบสำรองบังสาเหตุจริง)
- ยังไม่รู้สาเหตุ: สลิปธนาคารกรุงเทพ `SLIP_PENDING` ที่ตรวจซ้ำแล้วไม่ผ่านเอง (7 รายการใน 7 วัน แอดมินกดเองเฉลี่ย 47 นาที) · `INVALID_QR` ที่เป็นสลิปจริง

## 8 ธ.ค. 2569 · /goal 5 งาน: เสถียรภาพโมเดล (งาน 3) และต่ออายุ (งาน 1)

### งาน 3: เสถียรภาพโมเดล

- **Opus 5.5 Pure (id 70) ตอบ 502:** ต้นทางของช่อง `claude-secret` ที่ MaxPlus ตอบ `error code: 502` เองในวันที่ 8 ธ.ค. (Opus 5 Pure id 85 เป็นพร้อมกัน ส่วน Sonnet/Haiku บนคีย์เดียวกันปกติ) ยิงจริงซ้ำช่วงสายวันเดียวกันตอบได้แล้ว จึงไม่ใช่บั๊กฝั่งเรา
- **เตือนแอดมิน:** `notify()` ใน `src/billing.js` ส่งอีเมลหาแอดมินเมื่อ Discord, LINE และ push ไม่ถึงใครเลย (ไม่เกิน 6 ฉบับต่อชั่วโมง) และบันทึกทุกการเตือนลง `events` ชนิด `notify` พร้อมช่องทางที่ส่งถึง (`ไม่ถึงใคร` = ยังไม่มีช่องทางไหนทำงาน)
- **โมเดลล่ม:** cron รายชั่วโมงใน `src/jobs.js` เตือนเมื่อโมเดลมี error ตั้งแต่ 3 ครั้งและไม่มีคำตอบสำเร็จเลยใน 1 ชั่วโมง เตือนซ้ำทุก 6 ชั่วโมงต่อโมเดล
- **502/504:** `busyRetry` ลองซ้ำครั้งเดียวแล้วสลับโมเดลสำรอง (เดิมลูกค้ารอราว 14 วินาที)
- **ข้อความ "no active subscription / balance is zero":** นับเป็นเงินต้นทางหมด (`supplyIssue`, `DEAD_SQL`, `CREDIT_SQL`)
- **เทสต์:** `tests/reqmodels.test.mjs` (โมเดลคิดต่อ request แบบ id 88/89/90 ทั้งแชตเว็บและ `/v1/chat/completions` ที่ Harness ใช้)
- ⚠️ **เจ้าของต้องทำ:** DeepSeek Uncen (id 31) กับ DeepSeek 4.1 Flash Codely สำรอง (id 52) ใช้คีย์ `CODELY_KEY` ที่ต้นทางตอบว่าไม่มี subscription และเงินเป็นศูนย์มาอย่างน้อยตั้งแต่ 1 ธ.ค. (error รวมกว่า 2,400 ครั้งใน 7 วัน ลูกค้าถูกสลับไป DeepSeek Uncen Pro) ต้องเติมเงินกับผู้ขายหรือปิดโมเดล
- ⚠️ **เจ้าของต้องทำ:** ตั้ง Discord webhook หรือ LINE ในหลังบ้าน › ตั้งค่า เพื่อให้เตือนถึงเร็วกว่าอีเมล

### งาน 1: ต่ออายุ

ตัวเลขก่อนแก้ (ยอดรวมจาก D1 วันที่ 8 ธ.ค. 2569 เริ่มขายแพลน 16 พ.ย.):

| ตัววัด | ค่า |
|---|---|
| คนที่เคยซื้อแพลน | 163 คน ซื้อซ้ำ 28 คน (17%) |
| ยอดขายแพลนรายสัปดาห์ (16 พ.ย., 23 พ.ย., 30 พ.ย.) | 67, 78, 34 รายการ |
| Go (฿69 / 7 วัน) ที่หมดแล้ว | 108 คน ซื้อแพลนต่อ 16 คน (Lite 4, Plus 8, Pro 3) |
| Go ที่หมดแล้วไม่ซื้อต่อ | 94 คน: 48 คนเลิกใช้ภายใน 2 วันหลังซื้อ, 14 คนเติม Wallet แทน, 12 คนยังเข้ามาใช้ |
| โค้ดอัปเกรดหลังทดลอง (UP…) | ออก 101 ใช้ 4 |
| โค้ดต่ออายุ (RENEW…) | ออก 6 ใช้ 0 |
| เปิดต่ออายุอัตโนมัติ | 1 คน |
| อัตราต่ออายุตามสูตรหลังบ้าน (30 วัน) | แพลนรายเดือน 1 จาก 5 รอบ · Go ซื้อแพลนต่อ 14 จาก 103 |
| แพลนรายเดือนที่จะหมดใน 14 วัน | 19 คน (รอบแรกเริ่มหมด 16 ธ.ค.) |

จุดที่คนหลุด: แพลนรายเดือนยังไม่ถึงรอบหมดอายุรอบแรก ข้อมูลที่มีคือ Go ซึ่งครึ่งหนึ่งเลิกใช้ใน 2 วันแรก และในแอปไม่มีจุดเตือนต่ออายุเลย มีแค่อีเมลครั้งเดียวที่ไม่มีปุ่ม

ที่แก้:

- **ในแอป:** `/api/me` ส่ง `renew` (จาก `src/renew.js` → `renewOffer`) ตั้งแต่ 3 วันก่อนหมดถึง 14 วันหลังหมด · `renewStrip()` ใน `public/app.js` แสดงแถบพร้อมปุ่ม Renew plan ไป `/plans?plan=<id>&coupon=<โค้ด>`
- **อีเมลก่อนหมด:** มีปุ่ม Renew plan ไปหน้าจ่ายเงินของแพลนเดิม
- **อีเมลหลังหมด:** `lapsedReminders` ส่งครั้งเดียวเมื่อแพลนหมดแล้ว 1 ชั่วโมงถึง 2 วัน
- **อีเมลดึงคนกลับ:** คนที่เคยจ่ายแพลนได้หัวข้อและปุ่มต่ออายุของแพลนเดิม
- **หน้าแพลน:** ลิงก์ `?plan=` ที่ไม่มีโค้ดเลื่อนไปที่ช่องจ่ายเงินเอง
- **หลังบ้าน:** การ์ด "อัตราต่ออายุ" ในหน้าภาพรวม (`renewStats`) และบรรทัดเตือนเมื่ออีเมลส่งไม่ออก (`events` ชนิด `mailfail`)
- **เทสต์:** `tests/renew.test.mjs`
- ไม่ได้แก้ราคา ส่วนลด หรือลิมิต ส่วนลดที่ใช้คือโค้ด RENEW 10% เดิม

### ผลตรวจหลังขึ้น production (8 ธ.ค.)

- **การเตือนถึงแอดมิน:** `events` ชนิด `notify` ขึ้น `push:1` ทุกครั้ง (มีแอดมิน 1 เครื่องรับ push) เตือน "โมเดลล่ม: DeepSeek Uncen" ออกตามรอบ cron 05:00 UTC
- **แถบต่ออายุ:** ตรวจด้วยบัญชี uicheck (ตั้งวันหมดเป็นอีก 2 วัน แล้วคืนค่าเดิม) แถบขึ้นทั้งจอคอมและมือถือ กดแล้วไป `/plans?plan=6` และช่องจ่ายเงินอยู่ในจอ
- ⚠️ **เจ้าของต้องทำ (สำคัญ):** `events` ชนิด `mailfail` บอกว่า Worker ยังไม่มี `RESEND_KEY` อีเมลทุกชนิดจึงไม่ออกเลย รวมอีเมลเตือนต่ออายุและอีเมลดึงคนกลับ ตอนนี้ช่องเตือนต่ออายุที่ทำงานจริงคือแถบในแอปกับ push ใส่ `RESEND_KEY` ที่ Cloudflare › Worker astracode › Settings › Variables and Secrets และตั้ง `mail_from` เป็นโดเมนที่ยืนยันกับ Resend แล้ว
- **ตรวจซ้ำช่วงเย็น 8 ธ.ค.:** ใน 24 ชั่วโมงมีการเตือนแอดมิน 8 ครั้ง ถึงทาง push ทุกครั้ง (`push:1`) รวมเตือน "โมเดลล่ม" 1 ครั้งเวลา 05:00 UTC · `mailfail` ล่าสุด 05:00 UTC ยังเป็น "ยังไม่ได้ตั้ง RESEND_KEY"
- **งานดึงคนกลับส่ง push ด้วย** (`src/jobs.js` ขั้น `winback`): เดิมมีแต่อีเมล ตอนนี้คนที่เปิดแจ้งเตือนไว้ได้ push พร้อมลิงก์ไปหน้าจ่ายเงินของแพลนเดิม · ถ้าอีเมลและ push ไม่ถึงทั้งคู่ ระบบคืนสิทธิ์ 60 วัน (`winback:<id>`) เพื่อให้แคมเปญในหลังบ้านส่งถึงคนนั้นได้หลังตั้งคีย์
- **แคมเปญดึงคนกลับในหลังบ้าน** (`winbackRun`): ไม่มี `RESEND_KEY` จะตอบ error ทันที ไม่ออกโค้ดและไม่ใช้สิทธิ์ 60 วันของลูกค้าทิ้ง
- **ลิงก์ต่ออายุตอนยังไม่ได้ล็อกอิน** (`plansPage` ใน `public/shop.js`): เดิม `/plans?plan=…` แสดงรายการแพลนกับปุ่ม Sign up แล้วหลังล็อกอินไปหน้าแชต แพลนและโค้ดหาย ตอนนี้ไป `/login?next=…` แล้วกลับมาที่ช่องจ่ายเงินของแพลนเดิม · ล็อกอินด้วย Google/LINE กลับมาที่ `/chat` เสมอ หน้า login จึงจำปลายทางใน `sessionStorage` คีย์ `next` แล้ว `chatView` พาไปต่อ
- **ลิงก์ต่ออายุที่โค้ดหมดอายุ:** เดิมขึ้นข้อความ error แล้วค้างบนสุดของหน้า บนมือถือมองไม่เห็นช่องจ่ายเงิน ตอนนี้เลื่อนไปที่ช่องจ่ายเงินเสมอ
- ตรวจบน production ด้วยบัญชี uicheck ทั้งจอคอมและมือถือ: `/plans?plan=6` และ `/plans?plan=6&coupon=…` ถึงช่องจ่ายเงินทั้งตอนล็อกอินอยู่และตอนต้องล็อกอินก่อน

## 8 ธ.ค. 2569 · MiniMax M4 ย้ายช่องทาง

- โมเดล id 81 ย้ายจาก `chinese-specials` + `CN_KEY` ไป `https://api.maxplus-ai.cc/minimax-api-key-officials/v1` + `MINIMAX_APIKEY` (เจ้าของสั่ง)
- ต้นทุนต่อ 1M token เปลี่ยนจาก in 2.62 / out 7.87 / cache 0.5268 / cache write 1.05 เป็น in 1.67 / out 6.67 / cache 0.0333 / cache write 1.67 (เจ้าของอนุมัติ) ราคา Wallet และการกินลิมิตของลูกค้าลดตามสัดส่วน
- ทดสอบจริงด้วยบัญชี uicheck: แชตตอบใน 9 วินาที งาน Harness เล็กจบ `done` ใน 22 วินาที ต้นทุนรวม ฿0.02
- ย้อนกลับ: ตั้ง `base_url`, `key_name` และต้นทุน 4 ช่องของ id 81 กลับเป็นค่าเดิมข้างบน

## 8 ธ.ค. 2569 · /goal งาน 5: ตรวจทั้ง repo

ตรวจ 5 ส่วน (หลังบ้าน, เงินและลิมิต, หน้าเว็บ, แอปคอม/มือถือ/sandbox, โค้ดที่ไม่ได้ใช้) พบ 51 ข้อ ทุกข้อที่แก้อ่านโค้ดยืนยันก่อน เทสต์ใหม่อยู่ใน `tests/repoaudit.test.mjs` และ `desktop/test/agent.test.js`

### ร้ายแรง (แก้ครบ)

| # | ปัญหา | ที่แก้ |
|---|---|---|
| 1 | แอปคอม: หน้า Kyber Sites (`/s/`), ลิงก์แชร์ Harness (`/h/`) และวิดเจ็ตบอท (`/w/`) เป็นเนื้อหาที่ผู้ใช้เขียนเอง แต่เรียกสะพานของแอป (อ่านเขียนไฟล์ รันคำสั่ง) ได้ | `desktop/main.js` `USER_CONTENT` เพิ่ม 3 พาธ ลิงก์ `kyber://` ที่ชี้พาธพวกนี้เปิด `/chat` แทน |
| 2 | แอปคอม: หน้าเว็บส่ง `preApproved` เองเพื่อข้ามหน้าต่างยืนยันโหมด auto / yolo ได้ | `desk:agentRun` ตั้ง `preApproved: false` เสมอ งานจากมือถือและคิวภายในยังใช้ได้ |
| 3 | แอปคอม: เขียนไฟล์ `.bat` / `.hta` / `.lnk` ลงโฟลเดอร์งานแล้วสั่งเปิดได้ = รันโปรแกรม | `desk:agentOpen` ไม่เปิดไฟล์ที่รันได้ เปิดโฟลเดอร์ให้ดูแทน |
| 4 | แชต: เครดิตแพ็กหรือเครดิต Claude เหลือ ฿0.01 ก็ตอบได้ทั้งคำตอบ (สูงสุด 1.2M token) ส่วนเกินไม่ถูกคิดถ้า Wallet ว่าง | `src/ai.js` เช็กค่า input ของแต่ละรอบกับเครดิตที่เหลือ ถ้าไม่พอและลิมิตแพลนยังเหลือ คำตอบนั้นหักลิมิตแทน ไม่งั้นแจ้งว่าเครดิตไม่พอ |
| 5 | Agent เบื้องหลัง: รอบที่ถูกตัดที่ 150 วินาทีไม่ถูกคิดเงิน แต่งานส่วนที่ได้ยังถูกนำไปใช้ | `src/agent.js` ประมาณ usage ของรอบนั้นแล้วหักลิมิต (ทั้งลูกทีมและหัวหน้าทีม) |

### สำคัญ (แก้ครบ)

| # | ปัญหา | ที่แก้ |
|---|---|---|
| 6 | คืนเงินรายการแพ็ก: โค้ดปิดแพลนด้วย id แพ็ก ถ้า id ตรงกับแพลนของลูกค้า แพลนถูกปิดไปด้วย | `src/admin.js` ทางปิดแพลนทำเฉพาะรายการแพลน |
| 7 | ทีมงาน role viewer อ่านกุญแจลับ Web Push (`vapid_jwk`), Discord webhook และยอดเงิน key ได้จาก `/api/admin/settings` | `vapid_jwk` ไม่ส่งให้ใครเลย ปลายทางแจ้งเตือนและ `key_funds` ส่งให้แอดมินหลักเท่านั้น |
| 8 | Connector: MCP ของคนอื่นอ้าง `issuer` เป็นของผู้ให้บริการจริง แล้วเขียนทับ client ที่ลงทะเบียนไว้ในแคชของทุกคนได้ | `src/connectors.js` ใช้ `issuer` จาก metadata เฉพาะเมื่อ origin ตรงกับที่ดึงมา |
| 9 | ต่ออายุทีมด้วยจำนวนที่นั่งใหม่: ที่นั่งใหม่ได้เวลาที่เหลือทั้งหมด (ซื้อ 1 เดือน 100 ที่นั่ง ได้ 100 ที่นั่งทั้งปี) | `src/billing.js` แปลงเวลาที่เหลือตามที่นั่ง-วันที่จ่ายไว้ ⚠️ เปลี่ยนสิ่งที่ลูกค้าทีมได้เมื่อเปลี่ยนจำนวนที่นั่งตอนต่ออายุ |
| 10 | กดหยุดกลางรอบเครื่องมือรอบที่ 2 ขึ้นไป: รอบนั้นไม่ถูกคิด | `src/ai.js` ประมาณ usage ของรอบที่หยุด |
| 11 | สองคำขอพร้อมกันตอนเครดิตใกล้หมดหักเครดิตส่วนเดียวกัน ส่วนเกินไม่ถูกคิดจาก Wallet | `src/credits.js` `takeCredit` หักแบบมีเงื่อนไขในคำสั่งเดียว |
| 12 | แชต: โค้ด Python ในเบราว์เซอร์ส่งค่า `img` เองได้ และค่านั้นถูกใส่ใน `<img src>` โดยไม่ escape = รันสคริปต์ในหน้า Kyber ด้วยสิทธิ์ผู้ใช้ | `public/chat.js` รับเฉพาะ base64 และ escape ทุกจุดที่แสดง |
| 13 | ออกจากระบบแล้ว แอปคอมยังเก็บ API key ของบัญชีเดิม คนถัดไปใช้เครื่องเดียวกันถูกคิดเงินเข้าบัญชีเดิม | `signOut()` ใน `public/app.js` ล้าง key (`desk:agentClearKey`) แคชแชต และข้อความที่พิมพ์ค้าง |
| 14 | ออกจากระบบแล้ว push ของบัญชีเดิมยังเข้าเครื่อง | `signOut()` ปิด push ของเครื่องนั้นก่อน |
| 15 | mermaid 10.9.3 มีช่อง XSS ในป้ายข้อความ | อัปเป็น 10.9.8 (แฮช SRI คำนวณจากแพ็กเกจ npm ใช้วิธีเดียวกันได้แฮชเดิมของ 10.9.3) และตั้ง `securityLevel: 'strict'` |
| 16 | แอปคอม: โปรเจกต์ที่มีแค่ hook `before_bash` รันได้โดยไม่ถามเลย และ hook ที่ถูกแก้ทีหลังไม่ถามใหม่ | ยืนยันและจำทั้ง `after_edit` และ `before_bash` |
| 17 | แอปคอม: symlink ในโฟลเดอร์งานที่ชี้ออกนอก นับเป็นในโฟลเดอร์ | `inside()` เทียบพาธจริง |
| 18 | แอปคอม: หน้าต่างยืนยัน MCP และปลั๊กอินไม่โชว์ `env` และตัดรายการที่ 2000 ตัวอักษร | โชว์ `env` ทุกตัว รายการยาวเกิน 4000 ปฏิเสธแทนการตัด |

### ข้อย่อยที่แก้ไปด้วย

- `/api/cloud-addon` และ `/api/agent-pack`: กดซื้อพร้อมกันจ่ายสองครั้งได้รอบเดียว หรือทับแพ็กที่ยังเหลือ
- สลิปที่ถูกปฏิเสธแล้วแอดมินอนุมัติทีหลัง: โค้ดส่วนลดไม่ถูกนับว่าใช้
- ทีมงาน support ใส่ยอดอนุมัติเกินสลิปได้ถึง ฿50,000
- วิดีโอ: เช็กสถานะซ้อนกันทำให้คืนเงินซ้ำได้
- รายงานยอดเงิน key: ช่อง "7 วัน" รวมทั้งหมดตั้งแต่วันที่กรอกยอด
- เวลาเรนเดอร์ Cloud ไม่ถูกนับกับแพลนใบใหม่ในโหมดหลายแพลน
- เสียงประชุม: ลบไม่ครบเมื่อเลขช่วงไม่เรียง
- Artifact ที่แชร์ของบัญชีถูกแบนยังเปิดได้
- งานตั้งเวลา: กด "รันตอนนี้" พร้อมกันได้หลายรอบ
- CSV ของ Kyber Sites: ข้อความขึ้นต้น `= + - @` ถูก Excel รันเป็นสูตร
- แอปคอม: `@ไฟล์` อ่านโฟลเดอร์พี่น้องที่ชื่อขึ้นต้นเหมือนกัน · `screenOk` ถูกคอมเมนต์ทิ้งทั้งบรรทัด · `test/usage.test.js` ไม่เคยถูกรัน
- Android: รับแชร์เฉพาะ `content://` · `allowBackup="false"`

### โค้ดที่ไม่ได้ใช้ (ลบแล้ว)

`ringOf` (`src/abuse.js`), `taskSheet` + `TASK_TPL` + CSS `.task-tpl`, ฟังก์ชันบรรทัดเดียว 8 ตัวใน `public/`, `remoteTools` (`desktop/main.js`), `click` (`desktop/tiktok.js`), import ทั้งบรรทัด 2 จุด, ไฟล์ `astracode/chat.out`

### ที่ยังไม่แก้ พร้อมเหตุผล

| ข้อ | เหตุผล |
|---|---|
| `autoRun` ของแอปคอมเปิดเป็นค่าเริ่มต้น และรายการคำสั่งอันตรายยังบาง | ค่าเริ่มต้นเป็นการตัดสินใจของเจ้าของ |
| ไม่มี code signing ของตัวติดตั้งและอัปเดตแอปคอม | ต้องซื้อใบรับรอง |
| Kyber Box: ไม่มีโควตาดิสก์ตายตัว, gVisor เป็นตัวเลือก, container รันเป็น root, `boxd` ไม่เช็กป้ายผู้ใช้ | ต้องแก้และทดสอบบน VPS จริง |
| API key ของแอปคอมเก็บเป็นข้อความธรรมดาใน settings | ย้ายไป `safeStorage` ต้องมีทางย้ายค่าเดิม ควรทำเป็นงานแยก |
| ซื้อรีเซ็ตลิมิตแล้วช่วง 4 ชั่วโมงถูกล้างไปด้วย | เป็นพฤติกรรมของลิมิตแพลน ต้องถามเจ้าของก่อน |
| โค้ดส่วนลดส่วนตัว (UP…, RENEW…) ไม่ผูกเจ้าของ และลดได้ทั้งยอดรายปี | เป็นเงื่อนไขโปรโมชัน ต้องถามเจ้าของก่อน |
| แพลนที่สลิปอนุมัติพร้อมกับ cron ต่ออายุอัตโนมัติ อาจได้ 30 วันจากการจ่ายสองครั้ง | ต้องตรงจังหวะเดียวกันพอดี ตอนนี้เปิดต่ออายุอัตโนมัติ 1 คน |
| token push ถูกผูกใหม่กับคนที่ส่งมาล่าสุด | จำเป็นเมื่อเปลี่ยนบัญชีบนเครื่องเดิม และ token เป็นความลับ |
| `/s/<slug>/__db` รับข้อมูลจากคนนอกได้ทุกเว็บ และ `/share-in` ไม่มีงานลบไฟล์ | ต้องออกแบบสวิตช์เปิดปิดต่อเว็บและงานลบ มีเพดานต่อ IP อยู่แล้ว |
| ลิงก์เชื่อมแอปคอมส่ง key ผ่าน query ไป `127.0.0.1` | ต้องแก้แอปคอมและเว็บพร้อมกัน รุ่นเก่าจะเชื่อมไม่ได้ |
| ปุ่มสร้างโค้ดของขวัญกดซ้ำได้ | มีหน้าต่างยืนยันก่อนตัดเงินทุกครั้ง |
| `container/server.js` ส่ง key ไปทุก `f.url` | ผู้เรียกคือ Worker ของเราเท่านั้น |
| โฟลเดอร์ `astracode/demo/` (3,678 บรรทัด) ไม่มีใครเรียก | มีแขนง `window.DEMO` ราว 25 จุดในหน้าเว็บ ลบแล้วเดโมใช้ไม่ได้ ให้เจ้าของตัดสิน |
| import ที่ไม่ได้ใช้ราว 30 ชื่อ, สคริปต์ bench และจับภาพ 5 ไฟล์ | ไม่มีผลกับการทำงาน สคริปต์เป็นของรันมือ |
| `GET /api/cowork/shares` ไม่มีหน้าไหนเรียก | เป็นทาง API ที่ client รุ่นเก่าอาจเรียก |

ส่วนที่ผู้ตรวจอ่านไม่ครบ: `src/admin.js` ช่วง CRUD แพลนและโมเดล, `src/api.js` นอกบรรทัด 60 ถึง 360, `src/cloud.js`, `src/redhot.js` นอกทางซื้อ, `public/clip*.js`, `container/`, `vps/`


## 8 ธ.ค. 2569 · /goal งาน 4: ความเร็วและมือถือ

### พื้นหลังแชตลดระดับเองบนเครื่องอ่อน (`public/bg.js` › `start`)

- จับเวลาวาดจริงทุกเฟรม ถ้างานวาดกินเธรดหลักเกินราว 1 ใน 4 จะลดทีละขั้น: ความละเอียด canvas (1 → 0.7 → 0.5 → 0.35) → เฟรมเรต (30 → 20 → 15) → ภาพนิ่ง ตาราง `LV`
- ระดับที่ได้จำใน `localStorage` คีย์ `kbgq` ต่อฉากและความกว้างจอ เปิดครั้งหน้าไม่ต้องวัดใหม่ · เครื่องที่ `theme.js` ติดป้าย `data-lite` เริ่มที่ 0.5 · ภาพนิ่งที่จำไว้เกิน 7 วันจะลองขยับใหม่
- ลดถึงขั้น 0.5 ลงไป `html.kbg-lite` ปิดเบลอของแถบบน (เบลอทับภาพที่ขยับแพงมากเมื่อไม่มี GPU)
- ผู้ใช้ที่ตั้ง "ลดการเคลื่อนไหว": เดิมวาด 24 เฟรมรวดเดียวตอนเปิดหน้า (หน้าค้าง) ตอนนี้วาดครั้งละไม่เกินราว 8 ms แล้วค่อยแสดง · ย่อขยายหน้าต่างแล้วภาพนิ่งไม่หายเป็นจอดำแล้ว
- วัดด้วย `node tests/bench/bg-fps.mjs [CPU_X] [วินาที]` (เบราว์เซอร์ headless วาดด้วย CPU ล้วน = โหมดซอฟต์แวร์) ค่าเฉลี่ย 10 ฉาก:

| สภาพ | ตัวชี้วัด | ก่อน | หลัง |
|---|---|---|---|
| มือถือ CPU ช้าลง 4 เท่า | เธรดหลักที่ใช้วาด | 58% | 13% |
| | เวลาวาดต่อเฟรม (มัธยฐาน) | 58.7 ms | 6.0 ms |
| | เฟรมที่ช้าสุด | 215 ms | 28 ms |
| คอม CPU ช้าลง 4 เท่า | เธรดหลักที่ใช้วาด | 52% | 15% |
| | เวลาวาดต่อเฟรม (มัธยฐาน) | 71.6 ms | 6.7 ms |
| มือถือ ไม่หน่วง CPU | เธรดหลักที่ใช้วาด | 38% | 18% |
| คอม ไม่หน่วง CPU | เธรดหลักที่ใช้วาด | 45% | 19% |

- เครื่องที่ช้าลง 4 เท่า: 3 ฉากหนัก (ocean, forest, waves) จบที่ภาพนิ่ง ที่เหลือขยับ 15 ถึง 30 เฟรมต่อวินาทีที่ความละเอียดต่ำ · เครื่องที่มี GPU เวลาวาดต่ำกว่างบอยู่แล้ว จึงได้คุณภาพเต็มเหมือนเดิม
- **วัดซ้ำหลังขึ้น production (8 ธ.ค. เย็น) ในโหมดซอฟต์แวร์ ทั้ง 10 ฉาก จอมือถือและจอคอม:** เกณฑ์ "ไม่กระตุก" = ไม่มีเฟรมไหนกินเธรดหลักเกิน 50 ms
  - ไม่หน่วง CPU: เฟรมช้าสุด 25 ms · เธรดหลักที่ใช้วาด 13 ถึง 26% · 16 จาก 20 ฉากวิ่ง 30 เฟรมต่อวินาที (paper ขยับช้าโดยออกแบบ, forest กับ waves บนจอคอมลดเป็น 20)
  - CPU ช้าลง 4 เท่า: เฟรมช้าสุด 44 ms (มือถือ 28 ms) · เธรดหลักที่ใช้วาดไม่เกิน 23% · ฉากหนักจบที่ภาพนิ่ง ที่เหลือ 17 ถึง 33 เฟรมต่อวินาที · ก่อนแก้เฟรมช้าสุด 215 ms และใช้เธรดหลัก 58%

### ความเร็วหน้า chat / code บนมือถือ

- `bg.js` (68 KB, 18 KB หลังบีบอัด) เดิมทุกคนโหลดทุกครั้งที่เปิดแชต ตอนนี้โหลดเฉพาะคนที่ตั้งพื้นหลัง (`loadBg` ใน `public/chat.js`) · หน้าบัญชียังโหลดตามเดิมเพราะใช้วาดภาพตัวอย่าง
- **เลขเวอร์ชันของ CSS/JS เปลี่ยนจากเลข commit เป็นแฮชเนื้อหาของแต่ละไฟล์** (`fileV` ใน `src/worker.js` ใช้ ETag ของไฟล์) · เดิมทุก deploy ทุกคนต้องโหลด CSS/JS ใหม่ทั้งชุด แม้ deploy นั้นไม่ได้แตะหน้าเว็บ ตอนนี้โหลดใหม่เฉพาะไฟล์ที่เนื้อหาเปลี่ยน · ถาม ETag ไม่ได้ = ใช้เลข commit แบบเดิม
- `baht()` ใน `public/app.js` ใช้ตัวจัดรูปแบบตัวเดียว (เดิมสร้างใหม่ทุกครั้งที่เรียก)
- วัดด้วย `[WARM=1] node tests/bench/page-load.mjs` (4G ช้า 1.6 Mbps, หน่วง 150 ms, CPU ช้าลง 4 เท่า) · ตัววัดแก้ให้ไฟล์ที่โหลดพร้อมกันแบ่งความเร็วสายกัน และเพิ่มหน้า code, เวลาที่หน้าค้าง (tbt), ขนาดไฟล์ (kb):

| หน้า | ตัวชี้วัด | ก่อน | หลัง |
|---|---|---|---|
| chat เปิดครั้งแรก | CSS/JS ที่โหลด | 253 KB | 236 KB |
| | เห็นเนื้อหาแรก | 2312 ms | 2200 ms |
| | เวลาที่หน้าค้าง | 214 ms | 191 ms |
| chat เปิดหลัง deploy ที่ไม่ได้แก้ไฟล์หน้าเว็บ | แชตพร้อมใช้ | 2126 ms (โหลดใหม่ทั้งชุด) | 870 ms (ใช้ไฟล์ในเครื่อง) |
| code เปิดครั้งแรก | หน้าพร้อมใช้ | 2244 ms | 2261 ms (ไม่เปลี่ยน) |
| code เปิดหลัง deploy ที่ไม่ได้แก้ไฟล์หน้าเว็บ | หน้าพร้อมใช้ | 2244 ms | 841 ms |

- ยังไม่ทำ: เวลาเปิดครั้งแรกของ chat และ code ติดที่ขนาดไฟล์ (`style.css` 71 KB, `app.js` 76 KB, `chat.js` 92 KB, `code.js` 72 KB หลังบีบอัด) ต้องแยกไฟล์ซึ่งเป็นงานใหญ่และเสี่ยงพัง · ไฟล์ที่โหลดทีหลัง (เช่น `cm.js`) ยังถามเซิร์ฟเวอร์ซ้ำ 1 รอบต่อการเปิดหน้า

### แอป Android (`mobile/`)

- แป้นพิมพ์: `windowSoftInputMode="adjustResize"` หน้าเว็บหดตามแป้นพิมพ์ ช่องพิมพ์ไม่ถูกบัง
- แถบสถานะและแถบนำทางของเครื่องเป็นสีดำตามธีม Noir (เดิมเป็นเทาเมื่อเครื่องอยู่โหมดสว่าง) · พื้นหน้าต่างดำ ไม่มีแวบขาวก่อนหน้าเว็บขึ้น
- ปุ่มย้อนกลับ: ปิดแถบคำสั่ง (Ctrl+K) และแถบแชตด้านข้างก่อน แล้วค่อยย้อนหน้า (`public/native.js` ซึ่งมากับเว็บ ไม่ต้องลง APK ใหม่)
- รับแชร์เฉพาะ `content://` และ `allowBackup="false"` (จากงาน 5)
- ⚠️ ทั้งหมดนี้ยังไม่ได้ลองบนเครื่องจริง container นี้รัน Android ไม่ได้ ยืนยันได้แค่ APK build ผ่าน · WebView รุ่นเก่ามาก (ไม่มี web message listener) Capacitor จะเปิดสะพานให้ทุกหน้ารวมหน้าที่ผู้ใช้เขียนเอง ยังไม่ได้ตั้งรุ่น WebView ขั้นต่ำ

## 8 ธ.ค. 2569 · /goal งาน 2: หน้าแรก Noir

- mockup ที่เจ้าของอนุมัติ: https://claude.ai/artifact/QQiW6UihtKoJJHi8KqqMUH (จอคอม 1440 และมือถือ 390)
- โค้ด: `landing()`, `dlBand()`, `planTiles()` ใน `public/app.js` และบล็อก "หน้าแรก Noir" ใน `public/style.css` · กฎใหม่ทั้งหมดอยู่ใต้ `.k4-home` หน้าอื่นที่ใช้คลาส `k4-` ร่วมกัน (`/plans`, หน้าบัญชี, ร้านค้า) จึงหน้าตาเดิม
- จุดเปลี่ยนขนาดจอ: ≥ 1240 px เลย์เอาต์กว้าง · 861–1239 px ขนาดกลาง · ≤ 860 px มือถือ (h1 36 px ที่จอ 390 px)
- สิ่งที่เปลี่ยน:
  - hero: หัวข้อ 88 px สองโทนเต็มความกว้าง ข้อความและปุ่มอยู่ซ้าย การ์ดตัวอย่างแชตอยู่ขวา · ลบแสงตามเมาส์และเอฟเฟกต์เลื่อนแล้วโผล่ (`homeFx`) เหลือการเคลื่อนไหวเดียวคือมาตรวัดลิมิตในการ์ดเติมขึ้นและคำตอบค่อย ๆ โผล่ (ปิดเมื่อระบบขอลดการเคลื่อนไหว)
  - ฟีเจอร์: แถวแบบบัญชี (หมวด 220 px + รายการ 2 คอลัมน์)
  - แพลน: แถวกว้าง ชื่อ · ลิมิตกับแถบ · ราคา อยู่บรรทัดเดียว แพลนแนะนำกางเป็น 2 คอลัมน์ · แพลนที่ไม่มีตัวคูณลิมิต (Free) แสดงข้อความ `compare` แทนแถบ เฉพาะหน้าแรก (`.pl-x0` ซ่อนในหน้าอื่น)
  - ตารางราคา: เพิ่มคอลัมน์ "ถูกกว่า" เป็น % ตัวใหญ่ · มือถือเรียงเป็นแถวซ้อน
  - คำถามที่พบบ่อย: ข้อแรกเปิดไว้ · ปุ่มเข้าสู่ระบบในหน้าแรกเป็นสีขาวเรียบ ไม่มีขอบรุ้ง
- ตรวจด้วยภาพที่ 1440, 1100, 390, 320 px ธีมมืดและธีมสว่าง ไม่มีส่วนล้นจอ · `/plans` หน้าตาเดิม
- ต่างจาก mockup: แถบข้างจริงกว้าง 280 px (mockup 264 px) เนื้อหาจึงกว้าง 1032 px แทน 1048 px · บรรทัดสถานะโมเดลและปุ่มดาวน์โหลดเปลี่ยนตามสถานะจริงและระบบของผู้ชม
- ยังไม่ทำ: กฎ `[data-page=home]` เก่าใน `style.css` ไม่มีผลแล้ว (หน้าแรกไม่มี `data-page`) ยังไม่ได้ลบ

## 8 ธ.ค. 2569 · MCP ในเครื่องรับลิงก์ได้

- **แอปคอม (`desktop/mcp.js`):** เดิมต่อ MCP ได้แค่แบบรันคำสั่ง ตอนนี้ใส่ลิงก์ได้ เช่น `{ "url": "http://localhost:3000/mcp", "headers": {…} }` (Streamable HTTP ตอบได้ทั้ง JSON และ SSE) · รับ `https://` ทุกที่ ส่วน `http://` รับเฉพาะเครื่องนี้และวงแลน (`mcpUrl`)
- **หน้าตั้งค่า (`mcpLocalSheet` ใน `public/chat.js`):** ช่อง "เพิ่มเอง" พิมพ์ลิงก์ได้ · พาธที่มีช่องว่างครอบด้วย `"…"` ได้ (เดิมถูกหั่นเป็นหลายท่อน)
- **บั๊กย่อยที่แก้:**
  - เครื่องมือที่ทำงานเกิน 60 วินาทีถูกตัดทิ้ง (ค่าเริ่มต้นของ SDK) ตอนนี้ให้ 10 นาที · ฝั่งเว็บ (`mcpRpc` ใน `src/ai.js`) เดิมตัดที่ 10 วินาที ตอนนี้ 60 วินาทีสำหรับ `tools/call`
  - โปรแกรม MCP ปิดตัวกลางทาง: เดิมใช้ไม่ได้จนกว่าจะบันทึกค่าใหม่ ตอนนี้เปิดใหม่แล้วเรียกซ้ำเอง · แบบลิงก์: โปรแกรมปลายทางเปิดใหม่ก็เริ่ม session ใหม่เอง
  - เปิด MCP ไม่ทัน 3 นาที: เดิมโปรเซสค้างอยู่ ตอนนี้ปิดให้
  - server ที่ส่งรายการเครื่องมือหลายหน้าได้ครบ (เดิมได้หน้าแรก) · ชื่อเครื่องมือยาวที่ถูกตัดแล้วชนกันไม่ทับกันแล้ว
  - ค่า MCP ที่ไม่มีทั้ง `command` และ `url` บันทึกไม่ได้ (เดิมบันทึกได้และหน้ายืนยันขึ้น "undefined")
- **เว็บ:** ใส่ลิงก์ localhost ในหน้า Connectors ยังไม่ได้ เพราะเซิร์ฟเวอร์เข้าเครื่องผู้ใช้ไม่ได้ ข้อความ error บอกให้ไปตั้งในแอปคอมแทน
- ยังไม่ทำ: server แบบ SSE รุ่นเก่า (`GET /sse`) · ปลั๊กอิน (`cleanPlugin`) ยังรับเฉพาะแบบคำสั่ง · แอปคอมรุ่นเก่าที่ยังไม่อัปเดตจะต่อลิงก์ไม่ได้

## แถบ Select ในแถบข้าง + ไอคอนฟันเฟือง (8 ธ.ค. 2026)

- บัค: กด Select ในรายการแชตแล้วไม่มีปุ่ม All / Delete / Done สาเหตุคือแถบลอย "อธิบายตรงนี้" ของข้อความใช้ class `selbar` ชื่อเดียวกับแถบ `#selbar` ของแถบข้าง ตัวจับ `selectionchange` ใน `public/chat.js` จึงลบ `#selbar` ทิ้งทุกครั้งที่แตะจอ แก้โดยให้ค้นด้วย `.selbar:not(#selbar)`
- แถวบัญชีท้ายแถบข้าง (`public/app.js` และ `public/chat.js`) เปลี่ยนลูกศรขึ้นเป็น `ic('gear')` ไอคอนใหม่ใน `ICONS`
- ตรวจด้วยบัญชีทดสอบบน production ก่อนแก้ (แถบหาย) และหลังแก้ (ปุ่มครบ เลือกได้ 27 รายการ)

## Gemini ฟังไฟล์เสียงในแชต (8 ธ.ค. 2026)

- โมเดลที่ `hearsAudio(m)` เป็นจริง (`src/core.js`: provider `openai` และชื่อหรือ `api_model` มีคำว่า gemini) รับไฟล์เสียงในแชตปกติได้ รายการโมเดลที่ส่งให้หน้าเว็บมีธง `audio`
- หน้าแชต (`addFiles` ใน `public/chat.js`): ถอดรหัสไฟล์ในเบราว์เซอร์เป็น WAV 16kHz mono (ใช้ `meetDecode` + `meetWav` เดิม) ส่งใน `audio: [{ name, data }]` ได้ 1 ไฟล์ ยาวไม่เกิน 5 นาที ไฟล์ยาวกว่านั้นหรือโมเดลอื่นไปหน้าถอดเสียงประชุมเหมือนเดิม
- เซิร์ฟเวอร์ (`src/ai.js`): ตรวจ WAV base64 ไม่เกิน `AUDIO_B64` แล้วต่อ `input_audio` ท้ายข้อความล่าสุดใน `callModelRaw` เฉพาะรอบแรก ตัวสำรองที่ฟังไม่ได้จะได้ข้อความบอกแทน
- shortcut: ไม่เก็บไฟล์เสียงลงประวัติ (เก็บแค่ `[แนบเสียง: ชื่อ]`) กดตอบใหม่หรือถามต่อโมเดลจะไม่ได้ยินไฟล์เดิม ถ้าลูกค้าต้องการค่อยเก็บลง R2
- **ปิดอยู่** ด้วย `AUDIO_CHAT = false` ใน `src/core.js` ทดสอบจริง 8 ธ.ค. กับ Gemini 3.8 Flash (pool `gemini-max`): คำขอมีเสียงครบ แต่โมเดลตอบว่าไม่มีไฟล์ และต้นทางนับ base64 เป็น token (เสียง 4 วินาที = 48,500 token) · ถอดเสียงประชุมด้วยไฟล์เดียวกันก็ล้ม (`The upstream service could not complete this stream.` 2 ครั้ง) ทั้งที่ 2 ธ.ค. ยังถอดได้ · เมื่อต้นทางรับ `input_audio` ได้ให้เปลี่ยนเป็น `true` แล้วทดสอบซ้ำ
- โหมด Agent และโมเดล "อัตโนมัติ" ยังไม่รับเสียง

## DeepSeek 4.1 Flash Request (8 ธ.ค. 2026)

- model id 91 ใน D1: `deepseek-v4.1-flash-1017` pool `ai-model-request` คีย์ `CHINESE_REQUEST` คิดต่อ request ต้นทุน ฿0.0392 ราคาขาย ฿0.24 ตัวคูณ 1 แพลนชุดเดียวกับ Kimi K3 Request (เจ้าของสั่งและอนุมัติแบบราคา)
- ทดสอบ pelican ผ่าน `/v1/chat/completions` effort max: 216 วินาที, ออก 27,545 token, ต้นทางคิด 1 request · ต้นทางสลับตำแหน่งขึ้นบรรทัดรอบแท็ก `<svg` และ `</svg>` (ได้ `<\nsvg`) โค้ดฝั่งเราไม่ได้แตะข้อความส่วนนี้
- ซ่อมอัตโนมัติแล้ว: `fixTagBreak` ใน `src/ai.js` (ครอบ `callModelTidy` ใน `callModelGuard` ใช้กับทุกโมเดล ทั้งแชตและ API) ย้ายขึ้นบรรทัดกลับไปหน้า `<` เฉพาะแท็ก svg, html, !doctype, ?xml, head, body, script, style, div · เทสต์อยู่ใน `tests/audio.test.mjs`

## อัปเดตแอปคอม: ตรวจไฟล์ก่อนติดตั้ง (8 ธ.ค. 2026)

- ที่มา: มีคนวิจารณ์ว่าแอปดึงอัปเดตจาก GitHub Release, ไม่ได้เซ็น, อัปเดตอัตโนมัติ ถ้า Release โดนเปลี่ยนไฟล์ เครื่องลูกค้ารันโค้ดนั้นเลย ตรวจแล้วจริง (`electron-updater` + `provider: generic` ชี้ `releases/download/desktop-latest`, `CSC_IDENTITY_AUTO_DISCOVERY: false`)
- อุด: workflow `desktop.yml` เขียนรุ่น + sha512 ของตัวติดตั้งที่ build จริงลง D1 setting `desktop_pin` (ด้วย `CLOUDFLARE_API_TOKEN` เดิม) ก่อนอัปไฟล์ · เว็บตอบที่ `GET /api/desktop/pin` · แอป (`desktop/updatepin.js`, เรียกใน `autoUpdate` ของ `main.js`) ติดตั้งอัปเดตเฉพาะไฟล์ที่รุ่นและ sha512 ตรง ตรวจไม่ได้หรือไม่ตรง = ไม่ติดตั้ง ลองใหม่รอบถัดไป (3 ชม.)
- กันได้: ไฟล์ใน Release ถูกเปลี่ยนโดยคนที่ไม่มีสิทธิ์รัน workflow พร้อม secret · ไฟล์รุ่นเก่าที่อ้างเลขรุ่นใหม่
- กันไม่ได้: คนที่ push เข้า `main` ได้ (เขาแก้โค้ดแอปหรือ workflow ได้เอง) · การติดตั้งครั้งแรกจากลิงก์ดาวน์โหลด · ทางแก้ที่เหลือคือใบรับรอง code signing ของ Windows ที่เจ้าของถือเอง
- เริ่มมีผลกับแอปรุ่น 0.17.1 ขึ้นไป · ปิดอัปเดตฉุกเฉินได้โดยลบค่า `desktop_pin` ใน D1

## ไฟล์ติดตั้งและอัปเดตย้ายไป R2 (8 ธ.ค. 2026)

- เหตุผล: เจ้าของอยากปิด repo เป็น private ได้ ไฟล์ใน GitHub Release ของ repo private โหลดไม่ได้ถ้าไม่ล็อกอิน
- R2 bucket `astracode` คีย์ `dl/<ชื่อไฟล์>`: workflow `desktop.yml` อัป exe, blockmap, AppImage, `astra-cli.zip`, `latest*.yml` (yml ทีหลังสุด) · `mobile.yml` อัป `Kyber.apk`, `version.txt`
- เว็บ (`dlFile` / `dlText` ใน `src/worker.js`): `/download/desktop?os=`, `/download/desktop/<ไฟล์>` (ช่องอัปเดตของแอป รองรับ Range ช่วงเดียว), `/download/android`, `/download/cli`, `/api/desktop/latest`, `/api/app/android` อ่าน R2 ก่อน ไม่มีไฟล์จึงส่งต่อไป GitHub Release
- แอปคอมรุ่น 0.17.2 ขึ้นไปดึงอัปเดตจาก `https://kyber.hypatir.dev/download/desktop` (`useMultipleRangeRequest: false`) · รุ่น ≤ 0.17.1 ยังดึงจาก GitHub Release จึงยังอัป Release คู่ไปด้วย
- **ก่อนปิด repo เป็น private:** รอให้เครื่องลูกค้าขึ้น 0.17.2 ก่อน (เครื่องที่ยังเป็นรุ่นเก่าจะอัปเดตเองไม่ได้อีก ต้องโหลดตัวติดตั้งใหม่จากเว็บ) · ลบ fallback ไป GitHub ใน `dlFile` ได้หลังปิด

## แจกสิทธิ์รีเซ็ตแบบบางส่วน + ป๊อปอัปตอนเข้าเว็บ (12 ธ.ค. 2026)

- `reset_grants.pct` (1-99 = คืนลิมิตบางส่วน · ว่าง = รีเซ็ตเต็ม) · คอลัมน์สร้างเองใน `creditsInit`
- หลังบ้าน หน้าผู้ใช้ › แจกรีเซ็ตลิมิต: ช่อง % ใช้ได้ทั้งโหมดแจกปุ่มและโหมดรีเซ็ตทันที · แจกปุ่มแบบไม่ถึง 100% ได้เฉพาะขอบเขตทั้งหมด (ทุกโมเดล)
- ลูกค้าเห็นปุ่ม "รีเซ็ต: ทุกโมเดล คืน 10%" (`k = 'p:10'`) · กดแล้วเพิ่มแถว usage หน่วยติดลบ แบบเดียวกับซื้อรีเซ็ต · ยังไม่ได้ใช้ลิมิตรอบนี้ = ปฏิเสธและไม่ตัดสิทธิ์
- ป๊อปอัป: settings `popup_title`, `popup` (หลังบ้าน › ตั้งค่า ใต้ "ประกาศ") · ขึ้นครั้งเดียวต่อข้อความต่อเครื่อง (`localStorage.popup`) · ลูกค้าที่มีสิทธิ์รีเซ็ตเห็นปุ่ม Use reset ไปหน้าลิมิต

## รอบหาบัคหลังบ้านและหน้าบ้าน (16 ธ.ค. 2026)

- ลิมิต: ผลรวมหน่วยติดลบถูกตัดที่ 0 ใน `usageStatus` (ทั้งรอบ 4 ชม. และรอบเดือน) · รีเซ็ตแบบค่าย/โมเดลหลังเคยคืนลิมิตบางส่วนจะเติมแถวชดเชยให้ผลรวมเป็น 0 · ผู้ใช้กดรีเซ็ตเองไม่เริ่มรอบใหม่ให้ทีมลิมิตรวม (`resetUsage(..., team=false)`) และแถว `src='reset'` ไม่ลดงบรวมของทีม
- โค้ดของขวัญ: `used_at` มีเศษสุ่ม กันคำขอซ้อนในมิลลิวินาทีเดียวกันได้เงินสองรอบ
- `/download/*`: รองรับ `Range: bytes=N-`
- หลังบ้าน: `cost_alert_pct` ไม่หายตอนบันทึก · CSV การชำระเงินแสดง "คืนเงิน" · แก้ MCP กลางโดยเว้น token ใช้ค่าเดิม (เฉพาะ URL เดิม) · ลิ้นชักผู้ใช้ได้ `no_report` และ `primary_sub_id` · รายได้หน้า Overview นับแพ็ก Token ที่จ่ายด้วยสลิป · โหมดหลายแพลน: เลือก Free ขณะยังมีใบใช้งานอยู่ถูกปฏิเสธพร้อมบอกให้กดปิดใบ
- หน้าบ้าน: ข้อผิดพลาดตอนกดรีเซ็ต/ซื้อรีเซ็ตเป็น toast และแผ่นลิมิตเปิดกลับ · เสียงที่แนบไม่ติดไปแชตอื่นและคืนมาเมื่อส่งไม่สำเร็จ · ป๊อปอัปนับว่าเห็นเมื่อกดปุ่ม · สไตล์แถบเลือกหลายแชตผูกกับ `#selbar`
- ซื้อรีเซ็ต (`/api/limits/buy`): คืนลิมิต + ตัดเงิน + บันทึกบัญชีอยู่ใน batch เดียว และถูกปฏิเสธ (409) ถ้ามีแถว `src='reset'` ใหม่แทรกหลังคำนวณราคา คำขอซ้อนจึงถูกหักเงินครั้งเดียว
- ยังไม่แก้: `localStorage` บางจุดไม่มี try/catch (กระทบเฉพาะเบราว์เซอร์ที่บล็อก storage ทั้งหมด)

## Kyber 4.0 หน้าแรก (17 ธ.ค. 2026)

- เจ้าของขอปรับ UI เป็น 4.0 ให้ดูทางการและรับลูกค้าต่างชาติ · รอบนี้ทำเฉพาะหน้าแรก หน้าอื่นยังเป็นธีมเดิม
- โครงหน้า: `landing()` ใน `public/app.js` · แถบดำบนสุด (`.k5-bar`), แถบเมนูบน (`.k5-nav`, ไม่ใช้ `nav()` แถบข้าง), hero กลางหน้า (`.k5-hero`), ลายเส้น (`.k5-fan`) · ส่วนล่าง (ทำอะไรได้บ้าง, แพลน, ดาวน์โหลด, เทียบราคา, FAQ, ฟอร์มเข้าสู่ระบบ) ใช้โค้ดเดิม
- สไตล์: บล็อก "Kyber 4.0 · หน้าแรก" ท้าย `public/style.css` ครอบเฉพาะ `[data-page=home]` · พื้นกระดาษ `#f9f9f7` หัวข้อ serif (Newsreader + Noto Serif Thai) สีเน้นเขียว `#0b8a60` · ฟอนต์เพิ่มใน `public/home.html` โดยตรง (ไม่ได้รัน `tools/pages.mjs`; ถ้ารันต้องเพิ่มฟอนต์ในตัวสร้างด้วย)
- `public/theme.js`: ยังไม่เคยเลือกธีม หน้าแรกเป็นสว่าง หน้าอื่นมืดเหมือนเดิม · ยังไม่เคยเลือกภาษา ใช้ภาษาเครื่อง (ไทย = ไทย, อื่น = อังกฤษ, บอตค้นหา = ไทย) มีผลทั้งเว็บ
- ข้อความใหม่ของ hero เขียนสองภาษาในโค้ด (`L(th, en)`) · ราคา USD โดยประมาณคิดตายตัว 33 บาท (เจ้าของเลือก) แสดงเฉพาะภาษาอังกฤษ
- แก้บัคเดิม: `public/i18n.js` ตั้ง `document.title` ซ้ำค่าเดิมใน MutationObserver ทำให้หน้าแรกโหมดอังกฤษค้าง (ชื่อหน้าแปลไม่ครบ) · เพิ่มคำแปลอังกฤษของหน้าแรก 66 รายการใน `public/i18n-en.js`
- ยังไม่ทำ: หน้าอื่น (แชต, แพลน, ราคา, เข้าสู่ระบบ) ยังเป็นธีมเดิม · ข้อความ SEO คงที่และ meta ของหน้าแรกยังเป็นไทย · เนื้อหาจาก D1 (ประกาศ, FAQ บางข้อ) ไม่มีคำแปล

## Kyber 4.0 เพิ่มเติม (17 ธ.ค. 2026 · อยู่บน branch ทำงานเท่านั้น ยังไม่ขึ้น main)

- งาน 4.0 ทั้งหมดห้ามขึ้น `main` จนกว่าเจ้าของสั่งชัดเจน · บน `main` มี revert สองตัว (`93f9e21`, `2e1c266`) ต้อง revert ตัว revert ก่อนถึงจะเอา 4.0 กลับขึ้นได้
- หน้าแรก: Liquid Glass (กระจกเฉพาะของที่ลอย) · ใต้หัวข้อเป็น pelican 3D ผลงานจริงของโมเดล (`SHOWCASE` ใน `app.js`, ไฟล์ดิบ `public/showcase/*.txt` ห้ามแก้, เปิดผ่าน route `/showcase/<ชื่อ>` ใน `worker.js`)
- ภาษาเริ่มต้นของเว็บเป็นอังกฤษ (`theme.js`) · ชุดทดสอบเบราว์เซอร์ตั้ง `localStorage.lang = th` เอง
- หน้า `/pricing` เขียนใหม่เป็น 4.0 (`pricing()` ใน `shop.js`, CSS คลาส `.k6-*`): เจ้าของสั่งเองเมื่อ 17 ธ.ค. ทับกฎ "ชอบดีไซน์ pricing เดิม" เฉพาะหน้านี้ · หน้า `/plans` ยังเป็นแบบเดิม
- แถบประกาศ + แถบเมนูลอยใช้ร่วมกันผ่าน `k5Top()` / `k5TopBind()` · ข้อความ 4.0 เขียนสองภาษาด้วย `L4(th, en)` ไม่ผ่านพจนานุกรม
- ธีมเริ่มต้นสว่างทั้งเว็บ (เจ้าของเลือกเมื่อ 17 ธ.ค.) คนที่เคยเลือกธีมเองไม่กระทบ
- หน้าสาธารณะอื่น (login, developers, blog, status, terms, security, support, gallery, 404, share, plans) ใช้โทน 4.0 แล้ว: รายชื่ออยู่ที่ `K4_PAGES` ใน `app.js` และต้องตรงกับรายชื่อ `data-page` ใน `style.css` · คนยังไม่ล็อกอินได้แถบเมนูลอย คนล็อกอินแล้วได้เมนูข้างแบบแชตเหมือนเดิม (มี e2e ตรวจ)
- โหมดอังกฤษ: หน้าสาธารณะแปลครบแล้ว (เช็กด้วย `window.i18nMissing()`), คำอธิบายโมเดลแปลในพจนานุกรม ถ้าแก้คำอธิบายในหลังบ้านต้องเพิ่มคำแปลใหม่
- หน้า `/plans` ออกแบบใหม่แบบ `/pricing` แล้ว (เจ้าของอนุมัติ mockup 17 ธ.ค.): `planLadder()`, `planBuys()`, `plansGuest()` ใน `shop.js`, CSS คลาส `.k7-*` · หน้าแขกเป็นแถวคั่นด้วยเส้น แยก Personal, ลองก่อน 7 วัน, Team, จ่ายตามใช้, ตารางเทียบ · หน้าเลือกแพลนตอนล็อกอินใช้ `planLadder(..., { shop: true })` แทน `planTiles()` ส่วนจ่ายเงิน (QR, สลิป, คูปอง, Wallet, Token packs) logic เดิมทั้งหมด · `planBuys()` แยกตัวเลขจากข้อความ `compare` ของแพลนด้วย regex ถ้าแก้รูปแบบข้อความในแอดมินจนแยกไม่ออก จะแสดงข้อความเดิมแทน · `planTiles()` ยังใช้ในหน้าแรกเวอร์ชันเก่า
- แท็บ Token packs และ Top up Wallet ของ `/plans` (ตอนล็อกอิน) ทำใหม่แล้ว: แพ็กเป็นแถว `.k7-row.k7-pack` กับการ์ดจ่ายเงินลอยข้าง (`.k4-buy`), เติมเงินเป็นสองคอลัมน์ `.k7-top` · ส่วนหัวใช้ `.k6-facts.k7-facts` แทน `.shop-cur` · id และ data attribute เดิมคงไว้ (`#amt`, `[data-amt]`, `#tq`, `#f`, `[data-pack]`, `[data-buy]`) logic จ่ายเงินไม่เปลี่ยน · แพ็กที่ไม่มีส่วนลดแสดงราคาต่อ 1 ล้าน token (คิดจาก price / tokens)
- ค้าง: แชตและโหมด Cowork ทำ 4.0 แล้ว (แก้ CSS อย่างเดียวในบล็อก "Kyber 4.0 · หน้าแชต" ท้าย `style.css` · `chat.js` ตั้ง `data-page` ตามโหมด จึงต้องใส่ทั้ง `chat` และ `cowork`) · Code / บัญชี ยังไม่ทำ 4.0
- 18 ธ.ค. 2026: เจ้าของสั่งขึ้น production ทั้งหมด · Kyber 4.0 + แชตของทีมอยู่บน `main` แล้ว (commit `13ee805` · merge แบบ `-s ours` ทับ revert สองตัวบน main) · ตรวจบนเว็บจริงด้วยบัญชีทดสอบแล้ว
- แชตของทีม (18 ธ.ค.): สมาชิกเปิดแชตใน Workspace ที่แชร์กับทีมให้เพื่อนร่วมทีมอ่านได้ (ปิดเป็นค่าเริ่มต้น เปิดทีละแชตจากเมนู ⋯ › Show to team) · คอลัมน์ `chats.team_shared` · `GET /api/folders/:id/team-chats`, `GET /api/team-chats/:id` ใน `worker.js` · อ่านที่ `/share?team=<id>` · ย้ายแชตออกจาก Workspace, เลิกแชร์ Workspace หรือออกจากทีม = ทีมไม่เห็นทันที · เทสต์ใน `tests/team.test.mjs` · ภาพตัวอย่าง: `SHOTS_TEAM=1` ใน uicheck

## 19 ธ.ค. 2569 · OpenDex v2: ทีม Dex (deploy แล้ว)

ทำตาม `design/mockups/kyber-4/opendex-v2.html` · production ยังเป็นของเดิม (OpenDex ระยะ 1 ถูก revert ออกจาก main แล้ว) **ห้าม deploy จนกว่าเจ้าของสั่ง**

- **โครงข้อมูล:** `dexes.role` (lead/site/repo/inbox/release/research/design/custom) · `dex_items.kind='task'` = งานที่ต้องเรียกโมเดล (planned/queued/working/done/failed/stopped) มี `job_id`, `from_dex`, `thread`, `est` · `dex_msgs` = ข้อความในเธรดของแต่ละ Dex (who 0 = ผู้ใช้) · `dex_jobs` = งานที่หลาย Dex ทำร่วมกัน (cap, hops, status)
- **คิวงาน:** ทุกข้อความ/การ์ดที่สั่งทำ = task เข้าคิว → `kick()` ปลุก Durable Object `ChatRun` ชื่อ `dex:<user id>` (`J.dex_user`) → `drain()` ทำทีละงาน · ไม่มี DO (ทดสอบ) = ทำในคำขอ · cron ปลุกคิวที่ค้างเกิน 10 นาที และคืนงาน working ที่ค้างเกิน 15 นาทีเข้าคิว
- **ส่งงานต่อ:** โมเดลตอบบล็อก ```dex `{"cards":[],"handoff":{"to","task"}}` → สร้าง task ให้ Dex ปลายทางใน job เดียวกัน (ตัวรับเห็นผลขั้นก่อนใน prompt) · ส่งต่อได้ไม่เกิน 6 ทอดต่อ job (`JOB_HOPS`) · ผู้ใช้พิมพ์ `@ชื่อ Dex` = ส่งงานให้ตัวนั้นตรงๆ
- **Lead:** ไม่ทำงานเอง ตอบแผน `{"title","plan":[{task,to,est}]}` → job สถานะ planned ไม่มีอะไรรันจนผู้ใช้กด Start (`POST /api/dex/job/:id` action start/stop/raise) · ทำทีละขั้นตามลำดับ · จบแล้วคิว task `key='summary'` ให้ Lead สรุป
- **เพดาน:** เพดานรายวันต่อ Dex (เดิม) + เพดานต่อ job (ค่าเริ่ม = งบรายวันของ Lead/ตัวที่ส่งต่อ) · ถึงแล้ว job หยุด สถานะ `stopped/cap` รอผู้ใช้เพิ่มเพดาน · ค่าใช้หักลิมิตแพลนผ่าน `chat()` เหมือนเดิม
- **หน้า `/dex`:** Chat (เธรด + การ์ดอนุมัติ/แผนในเธรด + @mention) · Tasks (Needs you / Suggested / In progress / Done + กรอง All/Mine/Lead's plan) · Create (`GET /api/dex/create`: Artifact ในแชตของ Dex, รายงานของงานที่เสร็จ, Kyber Site) · Computer (`GET /api/dex/computer`: แอปเดสก์ท็อปที่เห็นล่าสุด + งาน Kyber Cloud ล่าสุด แค่แสดงสถานะ ยังไม่ให้ Dex สั่งเครื่อง) · Usage · หน้าโปรไฟล์บอท 7 แบบ
- **ทดสอบ:** `tests/dex.test.mjs` (ส่งต่อ, @mention, แผน Lead รอ Start, เพดาน job, จำกัด 6 ทอด) · e2e flow OpenDex
- **ยังไม่ได้ทำ:** Designer ที่ใช้โมเดลรูปยังไม่ได้ทดสอบกับโมเดลจริง · ยังไม่ได้ทดสอบทั้งทีมกับโมเดลจริงบน production
- **ใช้เครื่องจริง (Computer):** ตั้งต่อ Dex ในแท็บ Computer (`dexes.computer` = `{"place":"cloud","project_id"}` หรือ `{"place":"desktop"}` · Lead ใช้ไม่ได้) → prompt บอกว่ามีเครื่อง โมเดลตอบ `"computer":{"task"}` → แถว `dex_runs` สถานะ `ask` + การ์ดอนุมัติ (`dex_items.approval_id` ติดลบ = id ของ `dex_runs`) · ขอได้ครั้งละงานต่อ Dex
  - อนุมัติ Kyber Cloud = เรียก `cloudApi` POST `/api/cloud-agent` ภายใน (เงื่อนไขแพลน/Cloud Add-on/งานละเครื่องเหมือนเดิม) · `syncRuns()` (GET `/api/dex*` และ cron) ดู `cloud_jobs` จบแล้วโพสต์รายงาน + ไฟล์ที่แก้ลงเธรด
  - อนุมัติ My computer = `queued` · แอปเดสก์ท็อปดึงทาง `/v1/dex/next` (key ชื่อ `Desktop Agent` เท่านั้น) ทุก 20 วิ เมื่อผู้ใช้เปิด "ให้ OpenDex ใช้เครื่องนี้" ที่ถาด (ยืนยัน + เลือกโฟลเดอร์ = ช่อง `dex`) · รัน Agent โหมด auto ในโฟลเดอร์นั้น ส่งผล `/v1/dex/done` · กด Stop บนเว็บ → แอปเห็นตอนเช็กรอบถัดไปแล้วหยุด · ไม่มีใครรับ 1 วัน / วิ่งเกิน 3 ชม. = failed
  - รูปบอท 7 ตัวเจนด้วย GPT: ต้นฉบับ 512px `design/mockups/kyber-4/bots/*.webp` · ที่ใช้จริง 192px `public/img/dex/<glyph>.webp` (สีที่เลือกเป็นขอบรอบรูป)
  - ทดสอบ: `tests/dex.test.mjs` เคส "a Dex asks to use a computer…" (คลาวด์ + เดสก์ท็อป + key อื่นโดน 403 + หยุดงาน)
  - ขั้นใน job ที่ขอใช้เครื่อง: ขั้นนั้นเป็น `waiting` (`dex_runs.task_id` ชี้ขั้น) · job ไม่เดินต่อ/Lead ไม่สรุปจนงานบนเครื่องจบ · `runEnded` ปิดขั้นด้วยผลจริง (จบ/ล้มเหลว/ไม่อนุมัติ/หมดอายุ) แล้ว `advance` + `kick` · prior ของขั้นถัดไปรวมขั้นที่ stopped/failed ด้วย (Lead รู้ว่าไม่ได้ทำ)
  - หน้า /dex: ระหว่างมีงานบนเครื่องหรือ job ยังวิ่ง เช็กซ้ำทุก 8 วิ (งานทั่วไป 3.5 วิ) · อยู่ท้ายเธรด = เลื่อนตามข้อความใหม่
  - วิดีโอโปร: อัดจากหน้า /dex จริง (Worker จริง + โมเดลจำลอง) แล้วตัดต่อด้วย HyperFrames · สคริปต์อัดและโปรเจกต์วิดีโออยู่นอก repo (scratchpad ของ session)
  - แอปเดสก์ท็อปต้องออกรุ่นใหม่ถึงจะใช้ My computer ได้ (แก้ `desktop/main.js`, `preload-web.js` · ยังไม่ปล่อย)
- **19 ธ.ค. key `Gemini_Max` ย้าย pool เป็น Gemini VIP:** maxplus ผูก key กับ channel → base_url ของ 10 โมเดลที่ใช้ key นี้เปลี่ยน `/gemini-max/v1` → `/gemini-vip/v1` (ถ้าไม่เปลี่ยน = 403 "not bound to this Channel" และระบบจำว่าล่ม 3 นาที) · ทุนใหม่ตามหน้า pool (บาท/1M, ≥272K คูณ long_in/long_out): Flash id 9 = 3.13/3.91/1.56/3.13 · Argon id 10 = 5.23/18.24/2.61/13.04 · Carbon id 17 = 10.43/52.3/2.61/14.33 · Hydrogen id 18,27,28 = 3.91/19.53/1.56/4.91 · Neon id 40 = 25.54/127.8/2.55/31.93 · Helium เพิ่มใหม่ id 113 (ปิดอยู่, ทุน 2.09/6.78/0.2086/1.04, ราคาขายยังว่าง = ทุน+markup 50%, ตัวคูณคัดลอกจาก Hydrogen 5.7) · ยังไม่ได้ราคา Flash High (id 19,29,30) · ราคาขาย cache แก้แล้วตามสั่ง: id 9 read 2.34 / write 4.70, id 27,28 read 2.34 · เทส pelican: Helium วาดอ่อน (medium ฿0.022, xhigh ฿0.058) Hydrogen ดีมาก (฿0.30–0.40) แต่ pool gemini-vip ปฏิเสธ prompt "Generate an SVG of a pelican riding a bicycle" ด้วยข้อความ "violates our content safety policy" ทุกครั้ง (ระบบยังไม่นับเป็น error จึงไม่สลับโมเดลสำรอง)
- **19 ธ.ค. key `Claude_Native` ย้าย pool เป็น Claude Secret:** base_url ของ id 12, 35, 36 เปลี่ยนเป็น `/claude-secret/v1` (ทั้ง 3 ยังปิดอยู่) · ทุน Haiku id 12 ใหม่ = 0.2605/1.30/0.1304/0.523, req 0.0261, ≥272K คูณ 2.02/1.51 · ราคาขาย cache read ของ Haiku ปรับ 0.138 → 0.196 (ทุน+50%) ตามสั่ง · ทุน Sonnet id 36 ใหม่ = 7.81/39.06/3.91/10.43, req 0.0261, ≥272K คูณ 2.01/1.50 (แพงขึ้นจาก pool เก่า · ราคาขาย cache read ปรับ 2.3013 → 5.87 (ทุน+50%) ตามสั่ง) · ยังไม่มีราคา Opus ใน pool นี้ · ทุน Opus id 35 = 13.04/65.21/6.52/16.30, req 0.0261, ≥272K คูณ 2.0/1.5 · ราคาขาย cache read Opus ปรับ 4.5988 → 9.78 ตามสั่ง · เทสรวมผ่านครบ (ping + pelican medium: Haiku ฿0.02, Sonnet ฿0.57, Opus ฿1.16) · **Claude ทั้ง 3 ตัวเปิดใช้งานแล้ว (active=1)** ส่วน auto_cheap/strong ยังเป็น 9/94
- **19 ธ.ค. Helium (id 113) วาดแย่ในแชตแต่ดีผ่าน API:** ผ่าน /v1 แบบไม่มี system prompt ได้ภาพระดับเดียวกับหน้าโชว์ของ maxplus ส่วนในแชต (system ~4.6K token + "Match length to the question" + เครื่องมือ artifact) Helium ทำแบบมินิมอล · แก้ด้วย `models.sys_prompt` ของ id 113 (ย่อหน้า "Visual work: ... give it your full effort ...") ไม่ต้อง deploy → แชต medium 2/2 รอบได้ฉากเต็ม (ต้นทุน ฿0.13–0.15 ต่อรอบ) · **Helium เปิดแล้ว** ราคาขาย = ทุน+50% (3.14/10.17/0.313/1.56) public=1, สำรอง = id 18, อยู่ใน 11 แพลนเดียวกับ Hydrogen · ตัวคูณ 5.7 → 2.0 ตามสั่ง (สัดส่วนทุนเทียบ Hydrogen)
- **19 ธ.ค. เจ้าของสั่งปิด Claude ทั้ง 3 ตัว (Haiku id 12, Opus id 35, Sonnet id 36 · ผ่าน maxplus):** `active=0` · ย้าย `auto_cheap_model` 12→9 (Gemini 3.8 Flash) และ `auto_strong_model` 36→94 (ChatGPT 6.2 Sol) ไม่งั้น Auto จะเลือกตัวที่ตัวคูณสูงสุด (Gemini 4 Neon 37.6) · AIHub: เพิ่ม id 112 "Gemini 4 Hydrogen · AIHub (test)" (key `Aihub_gemini`, ปิดอยู่, ทุน/ราคายังคัดลอกจาก id 18 · ทุนจริงประมาณ in ฿8.28 / cache ฿0.28 / out ฿27.6 ต่อ 1M ที่ ¥1≈฿4.6, กลุ่ม S086 ×0.8 รายงาน input เกิน +50%) · ทดสอบ pelican ผ่าน แต่รอบหนึ่งไม่ตอบใน 60 วิ → ถ้าจะใช้ตั้ง `first_token_s` ~150 · กลุ่ม Claude ของ AIHub (S033/S013) เป็นพูลบัญชี Claude Max/ต้องสงสัย ไม่ใช้
- **ทดสอบกับโมเดลจริง 19 ธ.ค. (บัญชี uicheck · ฿0.29 + ทดสอบซ้ำ ฿1.12) · แก้แล้ว deploy main a4f384a · Designer สร้างรูปจริงบน production ผ่าน:**
  - Dex เฝ้าเว็บที่ชี้โดเมน Kyber เอง (รวม Kyber Site `/s/...`) ได้ 522 เพราะ Worker ดึงโดเมนตัวเองผ่านเน็ตไม่ได้ → `ownFetch` ส่งเข้า handler ของ Worker ตรง
  - Designer ไม่สร้างรูปจริง: บล็อก ```image ในแชตปกติให้หน้าเว็บสร้าง แต่ Dex ไม่มีหน้าเว็บ → `askModel` เรียก `imageGen` เอง เก็บ `data.image` ในรายงาน + ลิงก์ในผลของขั้น · prompt ของ role design บอกว่าสร้างรูปได้เลยไม่ต้องขออนุมัติ
  - Auto เลือก Sonnet ที่ล่ม → Dex ที่ตั้ง Auto ลองซ้ำหนึ่งครั้งด้วย `auto_cheap_model`
  - ในแผนของ Lead ตัวทำขั้นส่งงานซ้ำให้ Dex ที่มีขั้นรออยู่แล้ว (รูปซ้ำ/ค่าใช้จ่ายเพิ่ม) → `handoff` ไม่สร้างงานถ้าตัวรับมีขั้นค้างในแผน + prompt บอกให้ทำแค่ขั้นตัวเอง
  - Researcher ตอบไทยปนจีนกับคำขอภาษาอังกฤษ → prompt บอกให้ตอบภาษาเดียวกับคำขอ · ผลของขั้นก่อนส่งต่อ 1500 ตัวอักษร (เดิม 700 ทำให้ Lead เห็นข้อมูลขาด)
  - ที่ผ่านแล้วบน production: Lead วางแผน, Edit plan, Start, ส่งผลต่อขั้น, Lead สรุป, ขออนุมัติใช้ Kyber Cloud → รัน 68 วิ → รายงานกลับเธรด, Dex GitHub ขึ้นการ์ดให้ต่อ GitHub · ยังไม่ได้ลอง: พรีวิว/Publish Kyber Site (uicheck ไม่มีเว็บ)
- **เพิ่ม 19 ธ.ค. (ข้อ 4-10 ของรายการที่ขาด · deploy แล้ว main 133f07a, desktop 0.17.3 ออกแล้ว):**
  - Edit plan: `POST /api/dex/job/:id` action `edit` {steps:[{dex_id,task,est}], cap} · แก้ได้ตอน planned หรือหยุดที่เพดาน · ลบขั้นที่ยังไม่ทำแล้วใส่ใหม่ตามลำดับ (คิวทำตาม id) · ไม่เกิน `STEP_MAX` 10 ขั้น · Lead รับขั้นไม่ได้
  - ขั้นใน job ที่ขออนุมัติแอป (`[[approve:id]]`) เป็น `waiting` เหมือนขอใช้เครื่อง · การ์ดมี `dex_items.step_id` · `stepUpdate` ต่อท้ายผล (อนุมัติ/ไม่อนุมัติ/ตัดสินในแชต/หมดอายุ/Not now) แล้ว `stepSettle` ปิดขั้นเมื่อไม่มีอะไรค้าง (มีผลสำเร็จอย่างน้อยหนึ่ง = done ไม่งั้น stopped) · อนุมัตินอก job = โพสต์ผลลงเธรดโดยไม่เรียกโมเดล
  - Kyber Site: Dex ที่เฝ้า URL `/s/<slug>/` ของตัวเอง ใช้โปรเจกต์ต้นทางบน Kyber Cloud ได้โดยไม่ต้องตั้งเครื่อง · งานคลาวด์จบและแก้ไฟล์ของโปรเจกต์ที่เป็นต้นทางของเว็บ = สร้างพรีวิว (`sitePreview` ใน sites.js, R2 `sites/<id>/pv/<token>/`, เปิดที่ `/s/<slug>~<token>/` noindex) + การ์ด `publish:<site id>` → Publish = `sitePublish` (เวอร์ชันใหม่) · เว็บจาก Artifact: โมเดลตอบ `"edits":[{find,replace}]` → Artifact เวอร์ชันใหม่ + พรีวิว · คอลัมน์ `sites.preview` (SCHEMA_VER 2026-12-19b)
  - ตัวเฝ้าแบบโค้ดอยู่ใน `src/dexwatch.js` (เขียนโดย Astra 6.3 ผ่าน Codex แล้วตรวจ/แก้): เว็บไล่ได้ 25 หน้า ลึก 2 ชั้น ไม่เกิน 60 คำขอ ตรวจลิงก์ ไฟล์ (รูป/สคริปต์/CSS) หน้าช้า ฟอร์ม (ส่งจริงเฉพาะฟอร์ม GET · ไม่ POST เด็ดขาด) · หน้าแรกย้ายโดเมนตามไปได้ · Dex ชนิด `github` (`watch`=owner/name) ใช้ `users.gh_token` เช็ก check ที่ล้ม, PR ค้างเกิน 7 วัน, issue ใหม่, Dependabot alerts ไม่เรียกโมเดล
  - ใช้เครื่อง: Dex ขอค้างได้ 3 งาน (`RUN_MAX`) · Kyber Cloud ทีละงานต่อคน: งานที่อนุมัติตอนเครื่องไม่ว่าง = `queued` แล้ว `syncRuns` เริ่มให้ (รอเกิน 1 วัน = failed) · ความคืบหน้า: คลาวด์อ่านจาก `cloud_jobs.events` (เครื่องมือล่าสุด) · เดสก์ท็อปส่ง `note` มากับการเช็กหยุด → `dex_runs.progress` (ต้องออกแอปรุ่นใหม่)
  - แจ้งเตือนทันที (`alert`, ไม่เกิน 8/ชม./คน): การ์ดรออนุมัติ/ขอเผยแพร่ · การ์ด urgent/security · แผนของ Lead พร้อม · job จบ · job หยุดที่เพดาน

## 19 ธ.ค. 2569 · OpenDex ระยะ 1 (Preview)

ผู้ช่วยเบื้องหลัง ("Dex") ที่ทำงานตอนผู้ใช้ไม่อยู่ หน้า `/dex` ตาม `design/mockups/kyber-4/opendex.html`

- **ไฟล์:** `src/dex.js` (ตาราง `dexes`, `dex_items` สร้างเองตอนเรียกครั้งแรก · API `/api/dex*` · `cronDex` รันทุกชั่วโมงจาก `jobs.js`), `public/dex.js` + `public/dex.html` (หน้าเว็บอยู่ใน Shadow DOM จึงใช้ CSS ของ mockup ได้ตรงตัว ไม่ชนกับ `style.css`), เทส `tests/dex.test.mjs` และหนึ่งข้อใน `tests/e2e.mjs`
- **Dex มี 2 แบบ:** `url` = ตัวเฝ้าเว็บเป็นโค้ดธรรมดา (เว็บล่ม, ลิงก์เสีย, กลับมาแล้ว) ไม่เรียกโมเดล · `apps` = เรียกโมเดลตามรอบ ใช้ connectors ที่ผู้ใช้เชื่อมไว้กับค้นเว็บ
- **เรียกโมเดลเมื่อไร:** Dex แบบ `apps` ตามรอบ, ผู้ใช้กดให้จัดการการ์ด หรือพิมพ์คำสั่ง · วิ่งผ่าน `chat()` เดิม จึงหักลิมิตแพลนเหมือนพิมพ์เอง · งบต่อวันต่อ Dex นับจาก `usage.units`
- **ประตูอนุมัติ:** `chat()` รับ `dex: 1` → `connTools(strict)` ทำให้เครื่องมือที่แก้/ส่งข้อมูลต้องรออนุมัติเสมอ แม้ผู้ใช้เคยกด "อนุญาตเสมอ" · กดอนุมัติในหน้า Approvals = เซิร์ฟเวอร์ทำตามคำขอเดิมผ่าน `approvalRoutes`
- **เปิดให้ใคร:** แอดมินเสมอ · คนอื่นต้องเป็นแพลนจ่ายเงินและ `settings.opendex` = `all` หรือรายการ user id (ค่าเริ่มต้นว่าง = ปิด)
- **ยังไม่ได้ทำ:** เปิดให้ลูกค้า (`settings.opendex` ยังเป็น 672) · ทดสอบทั้งทีมกับโมเดลจริง · ข้อที่เหลือในรายการเดิมทำแล้ว (ดูหัวข้อ 'เพิ่ม 19 ธ.ค.')

## 19 ธ.ค. 2569 · สตรีมแชตเงียบตอนโมเดลคิดนาน (รอ deploy)

- **อาการ:** ChatGPT 6.3 Astra ระดับ xhigh คิด 10 นาทีก่อนตัวอักษรแรก ระหว่างนั้น `/api/chat` ไม่ส่งอะไรเลย การเชื่อมต่อหลุดที่ ~5 นาที (เทสด้วย Node fetch และ curl) server ทำต่อจนเสร็จและคิดเงิน แต่ผู้ใช้ไม่เห็นคำตอบจนกว่าจะรีเฟรช
- **แก้:** `ChatRun` (src/jobs.js) ส่ง SSE comment `: ping` ทุก 15 วิเมื่อไม่มี event (วนรอใน pull เพราะ pull ที่ไม่ enqueue ทำให้สตรีมค้าง) และทางสำรองไม่มี DO ใน `src/ai.js` ส่งแบบเดียวกันด้วย setInterval · ช่วงเวลาปรับได้ด้วย `env.SSE_PING_MS` (ใช้ในเทสต์ แบบเดียวกับ /v1 ที่มีอยู่แล้ว) · ตัวอ่านทุกตัว (chat.js, code.js, pages.js, quick.js, dex.js, schedules.js) ข้ามบรรทัดที่ไม่ขึ้นต้นด้วย `data: ` อยู่แล้ว
- เทสต์ใหม่ใน tests/core.test.mjs (ไม่มีการแก้ = fail) · ทั้งชุด 595 pass


## 20 ธ.ค. 2569 · OpenDex ระยะ 2: Studio, sub-agent, webhook, OpenAPI, Public API
- **Studio** (`src/dexcreative.js`, UI ใน `public/dex.js` หน้า `studio`): ปรับต่อ Dex ได้ทุกอย่าง คำสั่งเอง (8,000 ตัว), บุคลิก, โทน, ภาษา, รูปแบบคำตอบ, โมเดล, effort (ช่องแสดงเฉพาะระดับที่โมเดลรองรับ ตรงกับ `dexSettings`), temperature, sub-agent 0–4, ความจำ, เครื่องมือ, แอปที่เชื่อม, skill, API ที่นำเข้า, กฎ allow/ask/deny · ทุกการบันทึกเป็นเวอร์ชัน (`dex_versions`) ย้อนกลับได้ · ส่งออก/นำเข้าการ์ด `kyber.dex/1` (ไม่มี secret/ประวัติ/ความจำ) · แม่แบบ 7 ตัว (`src/dextpl.js`)
- **Sub-agent** (`src/dexsub.js`): Dex แตกงานย่อยได้สูงสุด 4 ตัวพร้อมกัน ใช้โมเดลและ effort ของ Dex เอง เครื่องมือแค่ web_search/web_fetch · ค่าใช้นับรวมในเพดานรายวันของ Dex · lock แยก `chatlock:uid:x0..x3`
- **Webhook เข้า** (`src/dexhook.js`, `/hooks/dex/:token`): โทเคน 43 ตัว เก็บแค่ SHA-256 · verify ได้ 3 แบบ (Kyber signature, GitHub, none) · 10 ครั้ง/นาทีต่อ Dex, 60 ต่อผู้ใช้, 64 KiB · payload เก็บ 7 วัน ส่งให้โมเดลแบบ "ข้อมูล ไม่ใช่คำสั่ง" · **event ออก**: สูงสุด 5 subscription ต่อ Dex ลงชื่อ `X-Dex-Signature` ส่งซ้ำ 1/4/12 ชม. (cron `*/5` เรียก `sweepOutbox`)
- **OpenAPI** (`src/dexopenapi.js`, `src/dexnet.js`): นำเข้าสเปก JSON 3.0/3.1 ≤512 KiB ≤40 operation · GET รันทันที, คำขอเขียนสร้างการ์ดอนุมัติ `act:` ทุกครั้ง · credential เข้ารหัส ใส่ตอนส่งเท่านั้น
- **กฎ/ความจำ/บันทึกการตัดสินใจ** (`src/dexrules.js`)
- **Public API** (`src/dexpublic.js`, `src/dexspec.js`): `/v1/dex*` ด้วย API key สิทธิ์เท่าเจ้าของ (ไม่รวมไฟล์ เครื่องคอม Desktop Agent) 120 ครั้ง/นาทีต่อ key · สเปกสาธารณะ `/v1/dex/openapi.json` · คู่มือในหน้า /developers แท็บคู่มือ
- เทสต์: `tests/dex*.test.mjs` และฉากใช้งานจริง `tests/dexscenario.test.mjs` · ภาพหน้าจอ Studio: `node tests/studioshot.mjs <dir>`
- **ความเสี่ยงที่รู้อยู่**: (1) ถ้าไม่ได้ผูก `DEX_EGRESS` การเรียก API ภายนอกใช้ fetch ของ Worker หลังเช็ก DNS ผ่าน DoH (กัน DNS rebinding ไม่ได้ 100%) (2) URL webhook มีโทเคนใน path: ถ้าเปิด log ระดับ URL ใน Cloudflare observability โทเคนจะเห็นใน log ให้หมุน URL ได้ที่ Studio → Webhooks (3) rate limit ใช้ตาราง `rate` ใน D1 ทนการยิงหนักมากไม่ได้เท่า Durable Object
- **schema ครั้งเดียวต่อ isolate** (`schemaOnce` ใน `src/core.js`): migration ของ dex* เช็กแถว `settings` `schema:<ชื่อ>` (hash ของ SQL) แทนการรัน CREATE/ALTER ราว 40 คำสั่งทุก cold start · แก้ SQL แล้ว hash เปลี่ยน ระบบรัน migration ใหม่เอง
- **รายงานส่งต่อในทีม** ยาวได้ 8,000 ตัว (`REPORT_MAX`) ขั้นถัดไปเห็นรายงานก่อนหน้า 6,000 ตัว
- **ทดสอบจริง (19 ธ.ค. 2569, บัญชี uicheck)**: ทีม Lead (Opus 5.5 high) + Helium (Gemini 4 Helium medium, sub-agent 4) + Astra (ChatGPT 6.3 Astra medium) สร้างร้าน Classic Shelf เผยแพร่ที่ `/s/classic-shelf` (project 506, site 5) ค่าโมเดลรวม ฿2.65 · **ข้อจำกัดที่เจอ**: ไฟล์ HTML ยาว ~38 KB ส่งต่อให้ผู้ตรวจผ่านรายงานไม่ได้ทั้งไฟล์ (ถูกตัดที่ 6,000 ตัว) ผู้ตรวจจึงแจ้งการ์ด "index.html ถูกตัด" แทนการตรวจ ถ้าจะให้ตรวจโค้ดยาวได้ ต้องส่งต่อเป็นไฟล์/artifact แทนข้อความรายงาน
- **งานทีมกับไฟล์ยาว (20 ธ.ค. 2569)**: ขั้นที่ได้ไฟล์โค้ดยาวจากขั้นก่อน เคยล้มทุกครั้งด้วยเหตุ 2 ชั้น: (1) Dex ที่ตั้งค่าใน Studio รับผลขั้นก่อนเป็น JSON ภายในเพดาน 20,000 ตัวของ `compileDex` → "Studio prompt unavailable" (แก้: ใช้ `priorSection` นอกเพดาน) (2) `/api/chat` รับข้อความไม่เกิน 20,000 ตัว → แก้ให้คำขอของ OpenDex (ctx.dexPolicy/ctx.studio ตั้งจากเซิร์ฟเวอร์เท่านั้น) รับได้ 200,000 · เทสใน `tests/dexfiles.test.mjs` รันงานทีมผ่าน /api/chat จริง
- **งานค้าง 'working'**: ถ้า Durable Object ที่รันงานหายหลังโมเดลตอบแล้ว งานค้าง · `recoverTasks` คืนเข้าคิวหลัง 15 นาที และตอนนี้เรียกจาก cron ทุก 5 นาที (เดิมทุกชั่วโมง)
- **ช่องว่างที่ยังเหลือ**: ไฟล์ที่ทีมสร้าง (`dex_items.files`) ยังไม่มีปุ่มดาวน์โหลด/เผยแพร่ใน UI · เธรดตัดข้อความยาว · ทางเดียวตอนนี้คือแชตของ Dex (`dexes.chat_id`, GET /api/chats/:id) · ทดสอบรอบ 3: Lead=ChatGPT 6.3 Astra (Opus 5.5 ล่มทั้ง pool claude-secret) เว็บที่ได้เผยแพร่ทับ `/s/classic-shelf` (ver 2) ค่าโมเดลรวม 3 รอบ ~฿1.4

## 20 ธ.ค. 2569 · Sub-agent ประกอบไฟล์เอง (slot assembly)
- **การทำงาน** (`src/dexslot.js` ฟังก์ชันล้วน · ใช้ใน `think()` ของ `src/dex.js`): งานโค้ด Dex เขียนโครงไฟล์ในคำตอบแรก วางป้าย `<!-- slot:ชื่อ -->` หรือ `/* slot:ชื่อ */` (ใน `<style>`/`<script>`) แล้วส่ง `"subagents":[{"task","slot"}|{"task","file"}]` พร้อม `"contract"` (ชื่อ id/class/ฟังก์ชัน/ข้อมูลที่ทุกชิ้นต้องใช้) · ผู้ช่วยได้ contract + โครง + บอกว่าช่องอยู่ใน CSS/JS/HTML · เซิร์ฟเวอร์ใส่โค้ดแทนป้ายเอง (รอบเดียว ไม่แทนซ้ำ) · Dex ตรวจไฟล์ที่ประกอบแล้วและแก้ด้วย `"fixes":[{"file","find","replace"}]` (find ต้องเจอพอดีหนึ่งที่) · ยังมีช่องว่าง/การแก้ใช้ไม่ได้ = ตรวจอีกหนึ่งรอบเท่านั้น แล้วรายงาน "Not finished: ..." · Dex ไม่ต้องเขียนไฟล์ใหม่ทั้งไฟล์ (ถ้าเขียนมาเองครบ ใช้ไฟล์นั้น)
- **กันปัญหา**: ชื่อช่องเทียบแบบไม่สนตัวพิมพ์/ช่องว่าง · ชื่อไม่ตรงโครง = งานธรรมดา · ช่องละหนึ่งผู้ช่วย · แกะ `<style>`/`<script>` ที่ห่อมาเกิน · หน้าเต็มในช่อง HTML เหลือเฉพาะเนื้อ `<body>` · HTML ในช่อง CSS/JS = ไม่ใส่ (ป้ายยังอยู่ให้ Dex แก้) · `</script` ในโค้ด → `<\/script` · เตือน id ซ้ำ, ชื่อตัวแปรระดับบนสุดซ้ำข้ามชิ้น, ป้ายซ้ำ, ไฟล์เกิน 120,000 ตัว · ไม่มีบล็อกโค้ด = ถือว่าไม่ส่ง (ไม่เดาจากข้อความ)
- **ไฟล์ของงาน**: เก็บใน `dex_items.files` ทุกงานที่มี task (เดิมเฉพาะงานใน job) · ดาวน์โหลด `GET /api/dex/item/:id/files` (รายการ) และ `/file?name=` (ส่งเป็นไฟล์แนบ `text/plain` + nosniff เสมอ HTML ของโมเดลจึงไม่รันบนโดเมน Kyber) · ลิงก์ "Files:" ใต้รายงานในเธรด
- **Studio**: "Helper effort" (`extra_json.subEffort`, ไม่ตั้ง = เท่ากับ Dex) ตรวจกับระดับที่โมเดลรองรับ · เปลี่ยนโมเดลแล้วค่าเดิมใช้ไม่ได้ = กลับเป็นค่าเริ่มต้น
- ทดสอบ: `tests/dexslot.test.mjs`
- **ทดสอบจริงรอบ 5–9 (20 ธ.ค., ChatGPT 6.3 Astra)**: โมเดลไม่ยอมแตกงานถ้ารอบเดียวกันยังมีแบบฟอร์ม "สรุป + cards/handoff" → งานที่สั่งให้ใช้ sub-agent ได้รอบวางแผนอย่างเดียว (`splitNow` ใน `src/dex.js`) · ผู้ช่วยมักส่งโค้ดไม่ครอบ ``` → รับโค้ดดิบที่ดูเป็นโค้ดของช่องนั้นจริง (`codeOf(text, ctx)`) · โมเดลบางรอบส่งแค่โครงไม่มีรายการ subagents → เซิร์ฟเวอร์เปิดผู้ช่วยตามป้ายเอง (`autoParts`) · รอบ 9: Astra 5.1 นาที (วางแผน 1.5 · ผู้ช่วย 4 ตัวพร้อมกัน 3.3 · ตรวจ 0.3) ประกอบ index.html 82 KB จาก 4 ชิ้น เผยแพร่ `/s/classic-shelf/` ver 3

## ต้นทุนเครื่องมือ · กำไรรายลูกค้า · แชร์ทีม Dex · แกลเลอรี OpenDex (20 ธ.ค. 2569, deploy 8fa2764)
- เขียนโดย ChatGPT 6.3 Astra (medium) ผ่าน Codex 5 งานคู่ขนาน แล้วรวม/รีวิว/เทส (683 ผ่าน)
- `src/toolcost.js`: ตาราง `tool_usage` (search / extract / container) · ราคาต้นทุนตั้งต้น ฿0.55 / ฿0.28 / ฿2.6 ต่อชม. แก้ได้ที่ settings `tool_cost_*` · **ไม่คิดเงินลูกค้า** (ถ้าจะคิด = เรื่องราคา ต้องถามเจ้าของ)
- ค้นเว็บ: บันทึกทุกครั้งที่ Tavily ตอบ OK · ผู้ช่วย (sub-agent) ค้นได้ไม่เกิน `dex_sub_search_max` (ค่าเริ่ม 4) ต่อรอบ
- เครื่อง: `AgentBox.meter()` ใน `src/cloud.js` จดเวลาเครื่องเปิดใน DO storage ตัดรอบทุก 5 นาที ช่วงเดียวไม่เกิน 900 วินาที · เครื่อง VPS (Kyber Box) ไม่นับ · ยังไม่ได้ยืนยันกับเครื่องจริงบน Cloudflare
- หลังบ้าน: หน้ากำไรมีบรรทัดต้นทุนเครื่องมือ · หน้าผู้ใช้มีบล็อก "กำไรจากลูกค้าคนนี้" (30 วัน/ทั้งหมด)
- `src/dexteam.js`: ลิงก์ `/dex/team/<token>` (ตาราง `dex_teams`) snapshot ตัดข้อมูลส่วนตัวฝั่งเซิร์ฟเวอร์ · สำเนาเริ่มแบบหยุดพัก · จำกัด 20 ลิงก์/คน · คัดลอก 10 ครั้ง/ชม.
- ปุ่ม Publish ไฟล์ .html ในเธรด Dex → Kyber Site (`sites.dex_task`, `dex_made`) · ป้าย "Made with OpenDex · รายงาน" · `/dex/gallery` เฉพาะเว็บที่เจ้าของเปิด `gallery` · **ยังไม่มีตัวเลือกซ่อนป้าย (รอเจ้าของตัดสิน)**

## OpenDex: War Room · Replay · Retro (20 ธ.ค. 2569, deploy 840cd6e)
- โค้ดหลัก `astracode/src/dexlive.js` · ตาราง `dex_lanes` (เลนสดของผู้ช่วย idx 0–3, แถว idx -1 = ขั้นของงาน + ข้อความสดของ Dex หลัก · ลบเมื่อเกิน 14 วันใน cronDex), `dex_replays`, `dex_retros`
- War Room: `GET /api/dex/live/:taskId` · ผู้ช่วยเขียนความคืบหน้าไม่ถี่กว่า 1.2 วิ/เลน (`ticker` ใน dexsub.js) · ขั้น think → split → assemble → check → done/failed
- Replay: `POST /api/dex/item/:id/replay` (เจ้าของกดเอง, งานต้องจบแล้ว, สูงสุด 50 ลิงก์/คน, ลิงก์เดียวต่องาน) · `GET/DELETE /api/dex/replays` (ยกเลิกได้แม้แพลนหมด) · หน้า `/dex/replay/<token>` + `public/dexreplay.js` · snapshot ผ่าน `scrubText` (ตัดอีเมล ลิงก์ เบอร์ คีย์)
- Retro: `POST /api/dex/item/:id/retro` ใช้โมเดลของ Dex · เงินนับเข้างบรายวันของ Dex (แถว log) · กด Add to Studio = ต่อท้าย `custom` ผ่าน `commit(..., 'retro')` มีเวอร์ชันย้อนได้ · Studio `retro: true` = ทบทวนอัตโนมัติหลังทุกงาน (ค่าเริ่มต้นปิด)
- Frontend ทำโดย Codex (Astra 6.3 medium) · เทส `tests/dexlive.test.mjs` · ทั้งชุด 690 ผ่าน
- ยังไม่ได้ตรวจบน production ด้วยงานจริง (ต้องใช้โมเดล = ต้องถามเจ้าของก่อน)

## เปิด OpenDex ให้ทุกแพลนเสียเงิน (20 ธ.ค. 2569, deploy 88f7142)
- settings `opendex` = `all` (เดิม 672) · แพลนฟรียังใช้ไม่ได้ (`paid()` ใน dex.js)
- ทางเข้า: สวิตช์ Chat | Code | Dex ในแถบซ้าย (app.js + chat.js), ลิงก์ OpenDex ใน `#k4Nav` ถัดจาก Code, แถวบนสุดของเมนูบัญชี (แสดงให้ทุกคนที่ล็อกอิน)
- คนที่ใช้ไม่ได้เข้า /dex = หน้าแนะนำ (คลิป `public/vid/opendex-{plan,subs,site}.mp4`, ปุ่ม Upgrade → /plans, ลิงก์ Gallery) · `GET /api/dex` ส่ง `paid`, `demo_replay` (ตั้งใน settings `dex_demo_replay` = `/dex/replay/<token>`; ยังไม่ได้ตั้ง)
- ผู้ใช้ใหม่ที่ยังไม่มี Dex: ปุ่ม "Start with a ready team" สร้าง Lead + Coder + Designer

## หน้าต่าง "มีอะไรใหม่" ของ OpenDex (20 ธ.ค. 2569)
- `whatsNew()` ใน `public/app.js`: `K4_WN = '4.1-opendex'` ทุกคนที่ล็อกอินเห็นอีกครั้งเดียวต่อเครื่อง 4 สไลด์ (ทีมเริ่มต้น · War Room · Replay · Review) ปุ่มสุดท้าย "Open OpenDex" พาไป `/dex` (แพลนฟรีเจอหน้าแนะนำ/อัปเกรด)
- ภาพจริงจากหน้า /dex ใน `public/img/wn/opendex-*.webp` (1040x650 = 2x ของกรอบ 520px) ถ่ายจาก harness ในเครื่อง ไม่มีข้อมูลลูกค้า · อัปเดตครั้งหน้า: เปลี่ยน `K4_WN` แล้วเปลี่ยน slides
- แก้บั๊ก dexlive: ข้อความ stage ไม่ทับ tail ของ lane หลัก, ตัด ``` ออกจาก lane/replay, title replay ไม่ซ้ำกับ ask, ลิงก์ site ใน live ใช้ `siteUrl`

## OpenDex: Preview · Inbox/push · Schedule · Spending (20 ธ.ค. 2569)
เขียนโดย Astra 6.3 ผ่าน Codex 4 งานคู่ขนาน (worktree `w8`) แล้วผมรวม/แก้ชน/รีวิว/เทส
- **Preview + ชี้แก้** (`src/dexpreview.js`): `GET /api/dex/item/:id/preview?name=&pick=1` เสิร์ฟ HTML ของงานด้วย CSP `sandbox allow-scripts allow-forms allow-popups` (ไม่มี allow-same-origin = origin ทึบ อ่าน cookie ของ Kyber ไม่ได้) · `connect-src 'none'` · รูป/ฟอนต์/CSS จาก https ได้ · inline .css/.js ของงานเดียวกัน · `POST .../revise {name, selector, html, note}` สร้างงานใหม่ `rev_of` (คอลัมน์ใหม่ `dex_items.rev_of`, cols:117) 20/ชม. · `GET .../revision` ให้ UI เทียบ diff · `secure()` ใน worker.js คง `x-frame-options: SAMEORIGIN` เฉพาะ response ที่ CSP ขึ้นต้นด้วย `sandbox `
- **แจ้งเตือน/Inbox** (`src/dexnotify.js`): `notify(env, uid, kind, {...})` แทน `alert()` เดิม ลิงก์ตรง `/dex?item=<card>` หรือ `/dex?id=&task=` · ตาราง `dex_prefs` (approvals/finished/failed, ช่วงเงียบเวลาไทย เก็บยอดไว้ส่งสรุปตอน cron รายชั่วโมง) · `GET/POST /api/dex/prefs`, `GET /api/dex/inbox`, `GET /api/dex/inbox/:id` · จุดนับบนปุ่ม Dex ใน Chat|Code|Dex · `/api/me` มี `id` เพิ่ม
- **ตั้งเวลา** (`src/dexsched.js`): `dex_schedules` + `dex_sched_runs` · รันจาก cron `*/5` (worker.js) · 10 ต่อคน · กันยิงซ้ำ 20 ชม. · เกินงบวันนั้น = ข้าม + แจ้ง · ล้ม 3 ครั้งติด/หมดสิทธิ์ OpenDex = หยุด · แท็บ Schedule ใน /dex + Upcoming ในหน้า All Dexes
- **ค่าใช้จ่าย** (`src/dexcost.js`): `GET /api/dex/costs?days=7|30|90` · `spentToday` ย้ายมาที่นี่ (dex.js re-export) · แจ้งเตือนงบ 80%/100% ครั้งเดียวต่อ Dex ต่อวัน (`dex_budget_alerts`) ผ่าน `sendPush` ตรง (ยังไม่ผ่าน prefs/ช่วงเงียบ) · หน้า `/dex?view=spending`
- เทสต์: `tests/dexpreview|dexnotify|dexsched|dexcost.test.mjs` · ทั้งชุด 714 ผ่าน · e2e ตก 3 ตัวเดิมที่ตกมาก่อน (admin profit, selection bar 2 แถบ, ถังขยะ 30 วัน)
- ยังไม่ได้ทดสอบกับโมเดลจริงและ push บนมือถือจริง

## แก้แอปมือถือ (20 ธ.ค. 2569, deploy 066141c)
- แท็บ Computer ใน /dex ลิงก์ไป `/download` (404) · speculation rules prerender หน้านั้น WebView ของ Android มองว่าโหลดหน้าหลักล้มเหลว เลยขึ้นหน้า offline · แก้เป็น `/#download`, ซ่อนลิงก์ในแอป และปิด speculation rules เมื่อมี `window.Capacitor`
- แถบต่ออายุแพลนปิดได้ (`localStorage renewX` = plan:exp:lapsed) · ซ่อนแถบประกาศเมื่อเปิดแถบข้าง/drawer บนมือถือ
- **ทดสอบโมเดลจริง 21 ธ.ค. (uicheck, รวม ≈฿0.45):** ชี้แก้ #hero-title บนไฟล์ 82 KB ของ Astra ครั้งแรกเจอบั๊ก (โมเดลส่งมาเฉพาะ element แล้วเขียนทับทั้งไฟล์ เหลือ 122 ไบต์ งาน 201) แก้ใน b3aeed0: ขอเฉพาะ element แล้ว `splice()` กลับตาม id หรือภาพ element · หาไม่เจอ = fail ไม่แตะไฟล์ · ทดสอบซ้ำ (งาน 204) เปลี่ยนแค่บรรทัดเดียว ฿0.17 · ตั้งเวลา: Run now (งาน 202) และรอบอัตโนมัติ 10:15 (งาน 203) รันตรงเวลา ลบตารางทดสอบแล้ว · Spending แสดงยอดจริง · push บนมือถือจริงยังไม่ได้ทดสอบ

## OpenDex: เชื่อม API ด้วยคีย์ที่ปลอดภัย (deploy d174694)
- เชื่อมจากเอกสาร (`src/dexconnect.js`): ลูกค้าส่งลิงก์ docs ใน chat หรือกด "Connect from docs" ใน Studio · Dex ร่าง OpenAPI เก็บเป็น `dex_specs.status='draft'` (Dex ยังใช้ไม่ได้) · การ์ด `connect` ในเธรดให้ใส่คีย์แล้วกด Connect / Test / Discard
- คีย์ (`src/dexvault.js`): `looksSecret` ดักคีย์ในข้อความแชต งาน และ Public API → 422 `{secret:true}` ไม่บันทึก ไม่ส่งให้โมเดล · ตู้คีย์ `dex_vault` (เข้ารหัสด้วย seal, แสดงแค่ 4 ตัวท้าย) · ส่วน Keys ใน Studio > Tools and APIs
- เว็บเรียก API (`src/siteapi.js`): `POST /s/<slug>/__api/<spec>/<op>` · เจ้าของเปิดทีละ operation ที่ /sites#apis-<id> · ล็อก origin, จำกัดต่อ IP/นาที/วัน (สูงสุด 600/นาที, 100000/วัน), สวิตช์ปิด · log ไม่เก็บ args · SDK `kyber.api(spec, op, args)` (body ส่งใน `args.body`)
- `OWN_HOSTS` เพิ่ม `astracode.panderx.xyz` (โดเมนสำรองของ Kyber เอง เดิมหลุดตัวกัน SSRF)
- `demo-shop/`: API ร้านขนมจำลอง (Baan Bakery) สำหรับเดโม่/คลิป · worker แยก `baan-bakery-api` ที่ `bakery-api.panderx.xyz` · KV `7b20af7fa24d47488d922f44ef013a6e` · ใน repo มีแค่ SHA-256 ของคีย์ · deploy ผ่าน `.github/workflows/demo-shop.yml` (deploy แล้ว)
- route wildcard ของ panderx.xyz ชี้มา Kyber จึงต้องมีทางผ่าน `bakery-api.panderx.xyz` ใน worker.js และ Kyber เรียกร้านผ่าน service binding `DEMO_SHOP` (เรียกผ่านโดเมนจะวนกลับมาตัวเอง ได้ 522)
- `readDocs` ตามลิงก์ `openapi.json`/`swagger.json` ในหน้า docs (โฮสต์เดียวกัน) แล้วใช้ spec นั้นตรงๆ ไม่ให้โมเดลร่าง
- manifest เก็บรูปร่างผลลัพธ์ (`returns`) ของแต่ละ operation และส่งให้ Dex ในพรอมต์ ไม่งั้นโมเดลเดา field เอง (เช่น `available`) แล้วเว็บตรวจข้อมูลไม่ผ่าน
- Kyber Sites อยู่ใน sandbox: Origin เป็น `null` ไม่มี Referer · `ownOrigin` ยอมรับแบบนี้ ปฏิเสธ origin จริงที่ไม่ใช่ host และ Referer ต้องเป็น `/` หรือ `/s/<slug>/`
- argument ที่เป็น `null` นับเป็นไม่ได้ใส่ (เว็บที่โมเดลเขียนชอบส่ง `{category:null}`)
- รายงานงานในเธรดตัดบล็อกโค้ดออก (ไฟล์โหลดจากปุ่มได้อยู่แล้ว)
- คลิปโปรโมท: Dex "Baker" (id 28) ของบัญชีทดสอบ, เว็บ site 7 `/s/dex-467e3579-11d/` เปิด listProducts + createOrder ไว้

## OpenDex Connections · แจ้งเตือนเว็บ · หน้า Sites อังกฤษ (21 ธ.ค. 2569, deploy 2463e34)
เขียนโดย Astra 6.3 ผ่าน Codex 2 งานคู่ขนาน (worktree `w10`) แล้วผมรวม/แก้ชน/เทส
- **Connections ใน Studio** (Tools and APIs ข้าง Keys): ดู/เปิดปิดการเชื่อมต่อ ตั้งสิทธิ์ทีละเครื่องมือ Allow / Ask first / Never (ใช้ `perms_json` เดิม) · ปุ่ม Add connection ใช้ flow เดิมของหน้า Account · Dex แต่ละตัวเลือกได้ว่าใช้การเชื่อมต่อไหน (ตรวจฝั่งเซิร์ฟเวอร์) · `GET /api/connectors?studio=1` เรียก MCP/OAuth ผ่าน `connectorFetch` (`src/dexconn.js`, ตรวจ DNS ทุกคำขอ) และ URL ที่มีคีย์ถูกปฏิเสธ · คอลัมน์ใหม่ `mcp_servers.credential_hint`
- **แจ้งเตือนเว็บ** (`src/sitealerts.js`): เว็บเรียกคำสั่งที่ไม่ใช่ GET สำเร็จ → `notify(kind 'site_write')` ตาม prefs/ช่วงเงียบ · ไม่ใส่ args/ผลลัพธ์ · 1 ครั้ง/นาที/เว็บ ที่เหลือรวมเป็น "and N more" (ตาราง `site_api_alerts`) · คอลัมน์ `dex_prefs.site_write`, `held_site_write`
- **Connected APIs**: ตาราง Recent calls 50 รายการ (`GET /api/sites/:id/apis/log`) · ปุ่ม Turn off all API access (`{stop_all:true}` ปิด cfg และลบสิทธิ์ทุกคำสั่ง)
- หน้า /sites และ sheet ทั้งหมดเป็นภาษาอังกฤษแล้ว
- webhook ขาเข้ามีอยู่แล้ว (`src/dexhook.js` ดูหัวข้อ OpenDex ระยะ 2) ไม่ได้ทำซ้ำ
- SCHEMA_VER `2026-12-21m`, `cols:123` · เทส 748+ ผ่าน · e2e ตก 3 ตัวเดิม

## หน้าบ้านใช้ง่ายขึ้น รอบ 1 (21 ธ.ค. 2569, deploy a3f734e)
- `/api/dex` อ่านรายการพร้อมกัน (`Promise.all`) ยกเว้น `approvalsOf` → `jobsOf` ที่ต้องตามลำดับ (การอนุมัติเดินงานต่อก่อนอ่านสถานะ) · หน้า /dex ไม่เรียก `/api/dex` ซ้ำตอนเปิด (`load(false, true)`) · วัดจาก US (IAD → D1 HKG): `/api/dex` 8.3 → 6.3 วินาที หน้าพร้อม ~22 → ~16 วินาที · ลูกค้าในไทยใกล้ D1 จะเร็วกว่านี้มาก
- `/api/chats` ไม่แสดงแชตเบื้องหลังของ Dex (ชื่อขึ้นต้น `◆ `) · เทส `tests/chatlist.test.mjs`
- placeholder ช่องแชตภาษาไทยเป็นความตั้งใจ (`tests/onboarding.test.mjs` ห้ามข้อความอังกฤษเดิม) อย่าแปล
- ยังเหลือ: เมนูนำทาง 3 แบบไม่เหมือนกัน (Chat/Dex มี sidebar ใหม่, /sites sidebar KYBER 4.0, /account แถบบน) · ถ้าจะให้ Worker อยู่ใกล้ D1 เสมอ ลอง `[placement] mode = "smart"` ใน wrangler.toml (ยังไม่ได้ทำ)

## ถามกลับก่อนงานใหญ่ (Agent เบื้องหลัง · Deep research · งานของ Dex)
- `POST /api/clarify` (`src/clarify.js`): โมเดลถูก (setting `clarify_model` → DeepSeek 4.1 Flash → ถูกสุดในแพลน) ตอบ JSON คำถาม 0–3 ข้อ ตัวเลือก 2–4 · ปิดทั้งระบบด้วย setting `clarify_on=0`
- พัง / ช้าเกิน 14 วิ / ลิมิตเต็ม / เกิน 40 ครั้งต่อชม. = ไม่ถาม เริ่มงานต่อเลย · ค่าโมเดลนับลิมิตผู้ใช้แบบเดียวกับปุ่มช่วยเขียน prompt (logUsage)
- หน้าเว็บ: `clarifyRun` / `clarifyAsk` ใน `public/app.js` · ใช้ใน `code.js` (Agent), `chat.js` (Deep research), `dex.js` (แท็บ Tasks หรือข้อความ ≥120 ตัวอักษร)
- คำตอบต่อท้ายคำสั่งงานใต้ `[คำตอบก่อนเริ่มงาน]` (เจอแล้วไม่ถามซ้ำ) · ผู้ใช้ติ๊ก "ไม่ต้องถามอีก" = localStorage `clarify=0`
- ทดสอบ prompt กับ GPT: งานเล็ก (แก้สีปุ่ม) ไม่ถาม · งานกว้าง (ทำเว็บร้านกาแฟ, เปรียบเทียบรถ EV) ถาม 2–3 ข้อ

## งานต่อเนื่องในทีม Dex (ธ.ค. 2026)
- งานใหม่ในเธรดเดิมจะได้ไฟล์ล่าสุดจากงานก่อนหน้าในเธรดนั้น (`lastThreadFiles` ใน `src/dex.js`, ย้อนหลัง 14 วัน) ใส่เป็น prior step ให้แก้ต่อ ไม่เริ่มใหม่
- prompt สั่งให้ส่งไฟล์ทั้งไฟล์เมื่อแก้ไฟล์ของขั้นก่อน
- สรุปในเธรดตัดโค้ดบล็อกยาว (>240 ตัวอักษร) และตัด alt ของรูปที่สร้าง · prompt รูปไม่ส่งผลค้นเว็บให้โมเดลรูป

## ความเร็วและช่องพิมพ์ของ OpenDex (ธ.ค. 2026)
- `/api/dex` ส่ง header `server-timing` (setup, sync, stale, approvals, jobs, reads, views) ไว้ดูว่าขั้นไหนช้า · ทดสอบจากเครื่องไกลแต่ละคำสั่ง D1 ~230ms
- ขั้นของ job อ่านรวมคำสั่งเดียว · syncRuns กับการปิดการ์ดค้างทำพร้อมกัน · การ์ดอนุมัติยังตรวจทีละใบ (กัน stepUpdate ชนกัน)
- สลับแท็บใช้ข้อมูล /dex ที่โหลดไม่เกิน 20 วิ แล้วรีเฟรชเบื้องหลัง · เธรด/inbox/ตารางโหลดพร้อมกัน
- ช่องพิมพ์ไม่ถูกสร้างใหม่ถ้าหน้าตาเหมือนเดิมหรือกำลังพิมพ์อยู่ (เดิมรอบเช็กงานทำข้อความสลับลำดับ)
- เว็บที่เผยแพร่มี console error จาก Cloudflare Web Analytics (beacon ส่งจาก origin null ไม่ได้) · ปิดด้วย no-transform ได้แต่จะเสียการบีบอัด จึงปล่อยไว้
