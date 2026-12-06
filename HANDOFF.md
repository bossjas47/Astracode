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
- **UI:** แท็บ "เงินสด / Runway" ใน `public/admin.js` สไตล์อยู่ใน `public/ui3.css`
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

## 5. งานค้าง / ต้องตามต่อ

1. **Kimi K3.1 Pro (model id 83) ทดสอบแล้วไม่ผ่าน ยังปิดอยู่ (`active=0`):**
   - ผลจาก cron 05:00 UTC 6 ธ.ค.: ไม่ผ่านทั้ง 4 ข้อ ผู้ให้บริการตอบ `400 This model is unavailable on the selected Channel.` ค่าใช้จ่าย ฿0
   - ค่าตั้ง: `api_model=kimi-k3.1-pro`, `base_url=https://api.maxplus-ai.cc/uncensored-models/v1`, `key_name=UNCEN_KEY`
   - 05:08 UTC ย้ายไปช่องทาง `https://api.maxplus-ai.cc/chinese-specials/v1` + `CN_KEY` (ช่องเดียวกับ GLM 5.4, MiniMax M4, Qwen 4 Max) แล้วตั้งคิวทดสอบใหม่ให้ cron 06:00 UTC · ถ้ายังไม่ผ่าน ย้อนค่าเดิมได้ด้วย `UPDATE models SET base_url='https://api.maxplus-ai.cc/uncensored-models/v1', key_name='UNCEN_KEY' WHERE id=83`
   - **สาเหตุ:** ช่องทาง uncensored-models ของ MaxPlus ไม่มีโมเดลนี้ ต้องถาม MaxPlus ว่า Kimi K3.1 Pro อยู่ช่องทาง (`base_url`) ไหน ใช้ชื่อ `api_model` อะไร และต้องใช้ key ไหน แล้วแก้ค่าตั้งในหลังบ้าน ถ้าเปลี่ยน key หรือ host ต้องให้เจ้าของทำ
   - **ทดสอบซ้ำ:** กดปุ่ม "ทดสอบ" ในหลังบ้าน หรือตั้งคิว `settings.model_probe='83'` แล้วรอ cron รอบถัดไปแล้วอ่าน `settings.model_probe_result`
   - **ถ้าผ่านครบ:** `UPDATE models SET active=1 WHERE id=83` ห้ามแตะราคา (`price_in/out` ยังเป็น null และ `multiplier`=1 ให้แจ้งเจ้าของว่ายังไม่ได้ตั้งราคา)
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
