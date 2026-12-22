# Kyber: วิธีทำงานและแผนที่โค้ด

อัปเดต 22 ธ.ค. 2569 · กติกาสั้นอยู่ใน `CLAUDE.md` ไฟล์นี้ขยายความ · ประวัติทุกรอบอยู่ใน `docs/archive/`

**ดูแลไฟล์นี้ให้สั้น:** เขียนเฉพาะสิ่งที่ยังจริงและดูจากโค้ดไม่ออก สถานะรายวัน ผลเทสต์ และเลข commit อยู่ใน git อยู่แล้ว ข้อไหนเลิกจริงให้ลบ

## 1. กติกาของเจ้าของ

- ตอบเจ้าของเป็นภาษาไทย ห้วน ตอบก่อน ไม่เกริ่น ปิดท้ายด้วยสิ่งที่ข้ามและความเสี่ยง
- นอกจากข้อห้ามและข้อ "ต้องถามก่อน" ให้ตัดสินใจเอง ทั้งดีไซน์ วิธีทำ และขอบเขตเทสต์ ทำให้จบแทนการรายงานว่าข้ามอะไร
- ห้ามแตะ system prompt ของโมเดล Uncen
- ห้ามใส่อีเมลหรือข้อมูลลูกค้าใน repo, commit, log หรือ output ของ workflow ที่คนอื่นเห็นได้ ถ้าต้องดึงข้อมูลรายคนให้เข้ารหัส แล้วลบไฟล์ดึงข้อมูลชั่วคราวทุกครั้ง
- ห้ามขอ secret หรือ API key ในแชต รวมถึง keystore, Firebase, FCM และคีย์ MCP
- ห้ามใส่ชื่อหรือ id ของโมเดล AI ที่เขียนโค้ดลงใน commit message
- **ต้องถามก่อนเสมอ:**
  - แก้ราคา, ตัวคูณ (`multiplier`) หรือลิมิตแพลน
  - ลบข้อมูลลูกค้า
  - ใช้โมเดลจริงทดสอบเมื่อยังไม่ได้รับอนุญาตในงานนั้น และทุกครั้งที่รวมเกิน ฿100 ต่องาน
- **ทำได้เลย:** push ขึ้น `main` เมื่อเทสต์ผ่าน · แก้จุดเดียวไม่ต้องไล่เทสต์ทั้งชุด · เขียน D1 เฉพาะการตั้งค่าและข้อมูลระบบ (ไม่รวมราคาและข้อมูลลูกค้า)
- ไม่เอาเครดิตทดลองฟรี

## 2. เทสต์และ deploy

ใน `astracode/`:

| คำสั่ง | ตรวจอะไร | รันเมื่อ |
|---|---|---|
| `npm run lint` | eslint ของ `src` (ไฟล์ใน `public/` ใส่ชื่อเพิ่มเอง) | ทุกครั้ง |
| `npm test` | unit: node:test + D1 จำลอง | ทุกครั้ง |
| `npm run e2e` | เปิดทุกหน้าและ flow หลักใน Chromium กับ API จำลอง | แก้ `public/` |
| `npm run uicheck` | 16 หน้า × สว่าง/มืด × คอม/มือถือ | แก้ CSS หลายหน้า |
| `npm run agentcheck` | คิวงาน Agent | แก้ Agent |

- ในเครื่อง cloud ใส่ `CHROME_PATH=/opt/pw-browsers/chromium` · e2e เร็วขึ้นถ้าแบ่งด้วย `E2E_ONLY` แล้วรันพร้อมกัน
- push ที่ `main` และแตะ `astracode/**` = deploy ผ่าน `.github/workflows/deploy.yml` ราว 8–9 นาที แก้ `container/` ราว 25–30 นาที และ Kyber Cloud ตอบ 503 ช่วงสั้น ๆ
- ตรวจว่าขึ้นแล้ว: `GET /api/version` ต้องตรง commit บน `main` ถ้า workflow พังให้แก้จนผ่าน
- push ที่แตะ `desktop/` ออก GitHub release ของแอปคอมอัตโนมัติ บอกเจ้าของทุกครั้ง
- push ที่แตะ `mobile/` เข้า `main` ปล่อยแอป Android ตัวเดิมให้ลูกค้าทันที
- `app/`: `npm run typecheck` และ `npm test` · push ที่แตะโฟลเดอร์นี้ (ทุกสาขา `claude/**` และ `main`) สั่ง `app.yml` ให้สร้าง APK, build iOS Simulator และบนสาขางานวัดบน emulator ผลอยู่ใน artifact ไม่ปล่อยให้ใคร
- คอลัมน์ใหม่ที่ทุกคำขอต้องใช้ (เช่นตาราง `usage`) เพิ่มใน D1 ก่อน deploy โค้ดเก่าไม่พังเพราะคอลัมน์เกิน
- push ถูกปฏิเสธ: `git fetch` แล้ว `git merge --no-edit` ห้าม rebase และ force-push

## 3. ทำงานกับ production อย่างปลอดภัย

- **D1:** อ่านแบบยอดรวมเท่านั้น ใช้ Cloudflare MCP หรือ `wrangler d1 execute astracode --remote`
- **หน้าที่ต้องล็อกอิน:** ใช้บัญชีทดสอบ `uicheck@kyber.test` (user id 672, Pro, `no_report=1`) สร้างแถว `sessions` อายุสั้น (token = SHA-256 ของ cookie `sid`) เก็บค่า sid นอก repo และลบแถวเมื่อตรวจเสร็จ
- **ยิง `/v1` จริง:** ใช้ network secret ของ environment ห้ามเขียนคีย์ลงไฟล์

## 4. แผนที่โค้ด

```
เบราว์เซอร์  public/*.html + *.js (classic script ใช้ global ร่วมกัน)
   │ /api/* · /v1/* · /s/<ชื่อเว็บ>/
Worker       src/worker.js (router, CSP, cron)
   ├─ D1 (schema.sql + NEW_COLS) · R2 SLIPS (สลิป รูป เสียง เว็บลูกค้า backup)
   ├─ Durable Objects: ChatRun (แชต), คิว Dex, AgentBox → Cloudflare Container
   └─ ผู้ให้บริการโมเดล (base_url + ชื่อคีย์อยู่ในตาราง models)
```

| เรื่อง | ฝั่งเซิร์ฟเวอร์ | หน้าเว็บ |
|---|---|---|
| auth แพลน ลิมิต | `core.js`, `user.js`, `passkey.js` | `app.js`, `account.js` |
| แชต เรียกโมเดล บันทึกการใช้ | `ai.js` (`callModelGuard` → `callModelTidy` → `callModelRaw`, `logUsage`), `context.js`, `clarify.js` | `chat.js` |
| API สาธารณะ | `api.js`, `apiplus.js`, `apihelp.js` (ข้อความลิมิต เตือน ชื่อโมเดลเก่า โมเดลแทน) | `pages.js` (developers) |
| จ่ายเงิน แพ็ก Wallet | `billing.js`, `packs.js`, `credits.js`, `renew.js`, `trial.js` | `shop.js` |
| Code และ GitHub | `projects.js`, `edits.js`, `codetools.js` | `code.js`, `cm.js` |
| Agent, Deep research, Cloud | `agent.js`, `harness.js`, `cloud.js`, `cowork.js` | `chat.js`, `cowork.js` |
| OpenDex | `dex.js` (คิวและแผน), `dex*.js` แยกตามเรื่อง | `dex.js` (shadow root), `dexreplay.js` |
| เว็บลูกค้า | `sites.js`, `siteapi.js`, `sitealerts.js` | `pages.js` |
| ไฟล์ เอกสาร ประชุม | `files.js`, `canvas.js`, `meetings.js` | `chat.js`, `canvas.js`, `pages.js` |
| หลังบ้าน ต้นทุน | `admin.js`, `runway.js`, `funds.js`, `modelpnl.js`, `toolcost.js` | `admin.js` |
| งานตามเวลา | `jobs.js`, `schedules.js`, `push.js` | |
| แอปมือถือ 2.0 | `appapi.js` (โทเคน ตั๋วล็อกอิน ซิงก์แชต กล่องรวม), `push.js` (แจ้งเตือนตามชนิด), `ChatRun` ใน `jobs.js` (ต่อสตรีม) | `/app/auth`, `/app/return` ใน `app.js` |

แอปคอม `desktop/` (Electron) · แอปมือถือตัวที่ลูกค้าใช้อยู่ `mobile/` (WebView ของเว็บจริง) · แอปมือถือ 2.0 `app/` (Expo + TypeScript ยังไม่ปล่อย) · เครื่องของเราเอง `astracode/vps/` · `desktop/vskills/` เป็นส่วนหนึ่งของสินค้า

แผนแอปมือถือ 2.0 (ทำก่อน): `docs/APP-PLAN.md` · แผนแอปคอม 1.0: `docs/DESKTOP-PLAN.md`

แอปคอมคุมจอ (Windows): `screenhost.js` (PowerShell ตัวเดียวเปิดค้าง: เมาส์ คีย์บอร์ด ภาพจอ รายชื่อปุ่ม) → `hands.js` (ทำทีละชุด รอจอนิ่ง) → `guard.js` (อะไรต้องถามก่อน) · `bar.js` แถบสั่งงานลอย · `main.js` ต่อกับ Agent

## 5. สิ่งที่ดูจากโค้ดไม่ออก

- **ชื่อ:** Harness = โปรแกรมบนคอม · Kyber Cloud = ที่ทำงานหนึ่งของ Chat · ชื่อเดิม `astracode`, `cowork` ใน D1, R2, cookie และ `sk-astra-*` ต้องคงไว้
- **โหมดแชต:** `chat.js` ตั้ง `data-page` ตามโหมด กฎ CSS ของแชตต้องครอบทั้ง `chat` และ `cowork`
- **ภาษา:** ป้ายหน้าลูกค้าเป็นอังกฤษ ข้อความใหม่เขียนสองภาษาด้วย `L4(th, en)` ของเดิมอยู่ในพจนานุกรม `i18n-en.js` เช็กคำที่ขาดด้วย `window.i18nMissing()` · placeholder ช่องแชตเป็นไทย มีเทสต์บังคับ
- **แถบสั่งงานของแอปคอม:** ต้องไม่ติดในภาพจอ (สั่งซ้ำทุกครั้งที่แสดง) · คืนโฟกัสให้โปรแกรมเดิมหลัง `setFocusable(false)` เสมอ · บังปุ่มที่ AI จะกดต้องหลบ (`dodge`) · ทดสอบได้เฉพาะ Windows จริง: workflow `desktop-win-test.yml` รันเองเมื่อ push ที่แตะ `desktop/` บนสาขางาน ใส่ `[live]` ในข้อความ commit = งานจริงกับโมเดลจริง (มีค่าใช้จ่าย ต้องขออนุญาตก่อน) `[film]` = เทียบกับรุ่นบน `main` พร้อมอัดหน้าจอ
- **ดีไซน์:** `/pricing` และ `/plans` เป็น 4.0 ตาม mockup ที่เจ้าของอนุมัติแล้ว อย่ารื้อโครงโดยไม่ถาม · รายชื่อหน้า 4.0 อยู่ที่ `K4_PAGES` ใน `app.js` ต้องตรงกับ `data-page` ใน `style.css` · `public/showcase/*.txt` เป็นผลงานดิบของโมเดล ห้ามแก้
- **แอปมือถือ 2.0:**
  - โทเคน `kya_…` อยู่ในตาราง `sessions` เดียวกับเว็บ (`app=1`) หน้าเว็บที่เปิดในแอปเป็น session ลูก (`parent`) ยกเลิกแอปแล้วหน้าเว็บและแจ้งเตือนของเครื่องนั้นหยุดด้วย · ทั้งสองแบบไม่มีสิทธิ์แอดมิน และสร้างสิ่งที่ใช้ต่อได้หลังถูกยกเลิกไม่ได้ เพิ่มเส้นทางที่ออกกุญแจหรือโทเคนถาวรเมื่อไร ใส่ใน `OUTLIVES` (`worker.js`)
  - ตั๋วล็อกอินออกได้ทางเดียวคือปุ่มยืนยันบน `/app/auth` และกลับเข้าแอปทาง App Links เท่านั้น ห้ามเพิ่มทางลัด
  - `chats.updated_at` มาจากทริกเกอร์ในฐานข้อมูล โค้ดไม่ต้องเขียนเอง
- **แชตทำต่อเบื้องหลัง:** คำตอบวิ่งใน Durable Object ค่าที่ `runChat` ต้องใช้ต้องอยู่ใน `J` · `resume` ใช้เมื่อเน็ตหลุดเท่านั้น รอบที่จบด้วย error ต้อง `regenerate`
- **OpenDex:**
  - Dex แบบ apps ทำงานเมื่อสั่ง จะตรวจเองเมื่อเปิด "Check on its own" ใน Studio หรือเป็น Inbox/มี Focus และเชื่อมแอปแล้ว
  - ขั้นในแผนทำตามลำดับ ขั้นถัดไปรอจนขั้นก่อนปิด · เต็มงบวัน = `queued` + `hold_until` ถึงเที่ยงคืนไทย ไม่ใช่หยุด
  - ค่าใช้จ่ายของงานนับจาก `usage.ref` ห้ามนับจากช่วงเวลา · เงินลงวันที่งานทำเสร็จ ไม่ใช่วันที่สั่ง
  - ทุกอย่างที่ส่งออกข้างนอกหรือย้อนไม่ได้ต้องผ่านการ์ดอนุมัติ
- **ข้อผิดพลาดของ `/v1`:**
  - Codex แสดงข้อความของเราเฉพาะ `429 usage_limit_reached` + header `x-codex-promo-message` แบบอื่นขึ้นข้อความกลางๆ หรือลองซ้ำ 5 รอบ · Claude Code ต้องมี `x-should-retry: false` ไม่งั้นค้างเงียบเกิน 1 นาที
  - ลิงก์จ่ายเงินสั้น: `/topup?amt=100` → หน้า Plans แท็บเติมเงินพร้อม QR ตามยอด
  - โมเดลแทน (ชื่อเก่า หรือสวิตช์ต่อ key `flex`) ต้องไม่แพงกว่าในวิธีคิดเงินของคำขอนั้น อยู่ในแพลนใบเดิม และเป็นโมเดลที่ key อนุญาต
  - ผลวัด: หลังบ้าน › API › "เจอ error แล้วกลับมาไหม"
- **เผยแพร่เว็บ:** จองเลขเวอร์ชันก่อนอัปไฟล์ · แถวที่ `files='[]'` คือเวอร์ชันที่อัปไม่จบ
- **เงิน:** `cost` เป็นบาทต้นทุนจริง `units` คือหน่วยลิมิต · ต้นทุนเครื่องมือบันทึกไว้แต่ไม่คิดลูกค้า

## 6. ค้างที่เจ้าของ

- ตั้ง secret `RESEND_KEY` ของ Worker: อีเมลทุกชนิดยังไม่ออก
- ตั้ง Discord webhook หรือ LINE ในหลังบ้านเพื่อรับเตือนเร็ว
- แอปมือถือ push: `GOOGLE_SERVICES_JSON` ใน GitHub และ service account ในหลังบ้าน
- ตัดสินใจ: ซ่อนป้าย Kyber บนเว็บลูกค้า, รางวัล Arena, ลิมิตแพลน Lite, คิดค่าเครื่องมือ, ข้อเสนอราคาในหน้า "กำไรต่อโมเดล"
