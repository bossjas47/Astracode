// เครื่องมืองานเอกสารบน emulator: การ์ดไฟล์ที่ทำเสร็จ ติวสอบ ต้นฉบับแบบฟอร์มและสไลด์ · รูปยี่สิบรูปในข้อความเดียว · แผ่นถามเหตุผลเมื่อแพลนหมด
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';
import { adb, dump, find, launch, PKG, see, sh, shot, sleep, tap, until } from './device.mjs';
import { shot as paint } from './world.mjs';

const start = async () => { sh('am force-stop ' + PKG); launch(); await see('#composer', 40e3); };
const down = () => sh('input swipe 360 1050 360 650 350'), count = id => (dump().match(new RegExp(`resource-id="${id}"`, 'g')) || []).length;
/** เลื่อนจนของชิ้นนี้อยู่กลางจอ ไม่จมใต้ช่องพิมพ์ */
const reach = async (label, times = 12) => { for (let i = 0; i < times; i++) { const at = find(dump(), label); if (at && at.y > 200 && at.y < 1200) return at; down(); await sleep(700); } return see(label, 4000); };

/** zip แบบไม่บีบอัด (ไฟล์สไลด์จำลอง) */
function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of Object.entries(files)) { const n = Buffer.from(name), d = Buffer.from(text), c = crc32(d), h = Buffer.alloc(30), e = Buffer.alloc(46); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(c, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26); e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); e.writeUInt32LE(c, 16); e.writeUInt32LE(d.length, 20); e.writeUInt32LE(d.length, 24); e.writeUInt16LE(n.length, 28); e.writeUInt32LE(at, 42); parts.push(h, n, d); dir.push(e, n); at += 30 + n.length + d.length; }
  const D = Buffer.concat(dir), z = Buffer.alloc(22), n = Object.keys(files).length; z.writeUInt32LE(0x06054b50, 0); z.writeUInt16LE(n, 8); z.writeUInt16LE(n, 10); z.writeUInt32LE(D.length, 12); z.writeUInt32LE(at, 16); return Buffer.concat([...parts, D, z]);
}
/** PDF หนึ่งหน้า มีข้อความตามบรรทัด */
function pdf(lines) {
  const body = 'BT /F1 14 Tf 60 760 Td 24 TL ' + lines.map(l => `(${l}) Tj T*`).join(' ') + ' ET', obj = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${body.length} >>\nstream\n${body}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let out = '%PDF-1.4\n'; const at = obj.map((o, i) => { const a = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return a; }), x = out.length; out += `xref\n0 6\n0000000000 65535 f \n${at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; return Buffer.from(out, 'latin1');
}
/** แชร์จริงจากแอปไฟล์ของเครื่อง: เลือกไฟล์ในโฟลเดอร์ (all = เลือกทุกไฟล์) แล้วส่งเข้า Kyber */
async function shareFrom(folder, name, all = false) {
  sh(`am start -a android.intent.action.VIEW -t vnd.android.document/directory -d content://com.android.externalstorage.documents/document/primary%3A${folder.replace('/', '%2F')}`);
  const at = await see(name, 30e3); await sleep(900); sh(`input swipe ${at.x} ${at.y} ${at.x} ${at.y} 1300`); await sleep(900); if (all) { await tap(/^(More options|ตัวเลือกเพิ่มเติม)$/, 10e3); await tap(/^(Select all|เลือกทั้งหมด)$/, 10e3); await sleep(900); }
  await tap(/^(Share|แชร์)$/, 15e3); await sleep(2500); for (let i = 0; i < 5 && !find(dump(), 'Kyber'); i++) { sh('input swipe 360 1250 360 500 300'); await sleep(1200); } await tap('Kyber', 8000);
}
const put = (dir, name, data, out) => { const f = join(out, name); writeFileSync(f, data); sh(`mkdir -p /sdcard/${dir}`); adb('push', f, `/sdcard/${dir}/${name}`); };

export async function office({ note, call }) {
  const bad = [], job = await call('/office'); await start(); await tap('#menu'); await sleep(900); await tap(/ใบเสนอราคาและติวสอบ/, 15e3); await sleep(2500);
  for (let i = 0; i < 6; i++) { sh('input swipe 360 500 360 1150 250'); await sleep(350); } await sleep(900); shot('o-top');
  await reach('#made-picture').catch(() => bad.push('ไม่เห็นภาพตัวอย่างของไฟล์')); shot('o-picture'); await reach('#made-get'); await tap('#made-get'); await see('#save-phone', 25e3).then(() => { if (!/ใบเสนอราคา เสื้อยืด 50 ตัว\.pdf/.test(dump())) bad.push('แผ่นบันทึกไม่มีชื่อไฟล์'); }, () => bad.push('ดาวน์โหลดไฟล์ไม่ได้')); shot('o-save'); sh('input keyevent KEYCODE_BACK'); await sleep(900);
  // ติวสอบ: ข้อเลือกตอบแตะตัวเลือก ข้อเขียนพิมพ์ตอบแล้วเทียบเฉลยเอง
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < 10 && !find(dump(), '#quiz-1') && !find(dump(), '#quiz-text'); k++) { down(); await sleep(700); }
    if (find(dump(), '#quiz-text')) { await reach('#quiz-text'); await tap('#quiz-text'); await see('#quiz-write', 10e3); await sleep(1500); sh('input text "mitochondrion"'); await sleep(900); shot('o-type'); await tap('#quiz-check'); await sleep(2500); await reach('#quiz-no'); shot('o-self'); await tap('#quiz-no'); } else { await reach('#quiz-1'); await tap('#quiz-1'); }
    await sleep(1500); await reach('#quiz-mark').catch(() => bad.push(`ข้อ ${i + 1}: ไม่เห็นผลตรวจ`)); shot('o-mark' + i); await reach('#quiz-go'); await tap('#quiz-go'); await sleep(900);
  }
  await reach('#quiz-end').catch(() => bad.push('ไม่เห็นผลท้ายรอบ')); shot('o-end'); await reach('#quiz-next'); await tap('#quiz-next'); await sleep(2500); const after = dump(); if (!/resource-id="quiz-[0-9a-f]{16}"/.test(after.replace('quiz-' + job.quiz, ''))) bad.push('ไม่เปิดรอบถัดไป'); shot('o-next');
  note('เครื่องมืองานเอกสาร: ภาพตัวอย่างและดาวน์โหลดไฟล์ · ติวสอบตอบจนจบรอบและเปิดรอบใหม่', !bad.length, bad.join(' · '));
}

/** แนบแบบฟอร์มและสไลด์: ถอดข้อความได้ และต้นฉบับขึ้นไปเก็บ · เอกสารทั่วไปไม่เก็บจนกว่าจะสั่งให้กรอก */
export async function forms({ note, state, out }) {
  const bad = [], P = 'http://schemas.openxmlformats.org/', slide = t => `<?xml version="1.0"?><p:sld xmlns:p="${P}presentationml/2006/main" xmlns:a="${P}drawingml/2006/main"><a:p><a:r><a:t>${t}</a:t></a:r></a:p></p:sld>`;
  put('Download/forms', 'join-form.pdf', pdf(['Name ....................', 'Phone ....................', 'Date ....................', 'Sign ....................']), out); put('Download/plain', 'letter.pdf', pdf(['Dear team', 'Thank you for the shirts.']), out); put('Download/deck', 'offer.pptx', zip({ '[Content_Types].xml': '<Types/>', 'ppt/presentation.xml': '<p/>', 'ppt/slides/slide1.xml': slide('Shirt offer'), 'ppt/slides/slide2.xml': slide('Price 129') }), out);
  sh('content call --uri content://media --method scan_volume --arg external_primary >/dev/null 2>&1 || true'); await start(); const n0 = (await state()).orig.length;
  const add = async (dir, name) => { await shareFrom('Download/' + dir, name); await see('#attached-file', 90e3); await sleep(1200); };
  await add('forms', 'join-form.pdf'); shot('m-form'); let s = await state(); if (s.orig.length !== n0 + 1 || s.orig.at(-1) !== 'pdf') bad.push('แบบฟอร์ม: เก็บต้นฉบับ ' + s.orig); await tap('#send'); await see('#act-copy', 90e3); s = await state(); const form = s.messages.filter(m => m.role === 'user').at(-1)?.text ?? ''; if (!/form_id=[0-9a-f]{16}\.pdf/.test(form) || !/Phone/.test(form)) bad.push('แบบฟอร์ม: ' + form.slice(0, 120));
  await add('deck', 'offer.pptx'); s = await state(); if (s.orig.at(-1) !== 'pptx') bad.push('สไลด์: เก็บต้นฉบับ ' + s.orig); await tap('#send'); await see('#act-copy', 90e3); s = await state(); const deck = s.messages.filter(m => m.role === 'user').at(-1)?.text ?? ''; if (!/slides_id=[0-9a-f]{16}\.pptx/.test(deck) || !/Price 129/.test(deck)) bad.push('สไลด์: ' + deck.slice(0, 160));
  const had = (await state()).orig.length; await add('plain', 'letter.pdf'); if ((await state()).orig.length !== had) bad.push('เอกสารทั่วไปถูกเก็บต้นฉบับทั้งที่ไม่ได้สั่ง'); await tap('#composer'); await sleep(900); sh('input text "please%sfill%sthis%sin"'); await sleep(600); await tap('#send'); await until('ส่งแล้ว', async () => /please fill this in/.test((await state()).messages.filter(m => m.role === 'user').at(-1)?.text ?? ''), 60e3); s = await state(); if (s.orig.length !== had + 1 || !/form_id=/.test(s.messages.filter(m => m.role === 'user').at(-1).text)) bad.push('สั่งให้กรอก: ไม่ได้เก็บต้นฉบับก่อนส่ง'); await see('#act-copy', 90e3);
  note('แนบแบบฟอร์ม PDF และสไลด์: อ่านข้อความได้และเก็บต้นฉบับ · เอกสารทั่วไปเก็บเมื่อสั่งให้กรอกเท่านั้น', !bad.length, bad.join(' · '));
}

/** รูปจากกล้องยี่สิบรูป (4000×3000) ในข้อความเดียว: แอปไม่ล้ม และเซิร์ฟเวอร์ได้ครบ */
export async function twenty({ note, state, out }) {
  const big = Buffer.from(paint(4000, 3000), 'base64'); for (let i = 1; i <= 20; i++) put('Pictures/many', `many-${String(i).padStart(2, '0')}.png`, big, out);
  sh('content call --uri content://media --method scan_volume --arg external_primary >/dev/null 2>&1 || true'); await start(); const at = Date.now(); await shareFrom('Pictures/many', 'many-01.png', true);
  const left = await until('ย่อรูปครบ', () => { const x = dump(); return /resource-id="attached-picture"/.test(x) && !/resource-id="picture-loading"/.test(x) && x; }, 240e3); await sleep(4000); shot('t-in'); void left;
  await tap('#send'); const n = await until('เซิร์ฟเวอร์ได้รูป', async () => (await state()).messages.filter(m => m.role === 'user').at(-1)?.pictures, 180e3), mem = +(sh(`dumpsys meminfo ${PKG}`).match(/TOTAL PSS:\s+(\d+)/)?.[1] ?? 0) >> 10; await sleep(3000); shot('t-sent');
  note('รูปจากกล้องยี่สิบรูปในข้อความเดียว: เซิร์ฟเวอร์ได้ครบ', n === 20, `ได้ ${n} รูป · ${Math.round((Date.now() - at) / 1000)} วินาที · หน่วยความจำ ${mem} MB`);
}

/** แพลนหมดแล้วไม่ต่อ: ถามเหตุผลหนึ่งข้อ บันทึกที่เซิร์ฟเวอร์ และไม่ถามซ้ำ */
export async function ended({ note, call, state }) {
  await call('/ended'); const bad = []; try {
    await start(); await see('#why', 15e3); await sleep(900); shot('w-ask'); await tap('#why-limit'); await see('#why-text'); await tap('#why-text'); await sleep(1500); sh('input text "ran%sout"'); await sleep(700); shot('w-type'); await tap('#why-send'); await sleep(2500); const s = await state(); if (s.why?.why !== 'limit' || s.why?.why_text !== 'ran out') bad.push('บันทึก: ' + JSON.stringify(s.why));
    await start(); await sleep(4500); if (find(dump(), '#why')) bad.push('ถามซ้ำ'); shot('w-after');
  } finally { await call('/renewed'); }
  note('แพลนหมดแล้วไม่ต่อ: ถามเหตุผลหนึ่งข้อ บันทึก และไม่ถามซ้ำ', !bad.length, bad.join(' · '));
}

/** อัปเดตของ Kyber: แผ่นขึ้นเองครั้งเดียวพร้อมเลขเวอร์ชัน บันทึกที่เซิร์ฟเวอร์ และอยู่ในกระดิ่งต่อ */
export async function updates({ note, call }) {
  await call('/joined?at=1'); const bad = []; try {
    await start(); await see('#updates', 20e3); await sleep(1200); shot('u-sheet'); if (!/Kyber \d+\.\d+/.test(dump())) bad.push('ไม่มีเลขเวอร์ชัน'); await tap('#updates-ok'); await sleep(2000); if (find(dump(), '#updates')) bad.push('ปิดไม่ได้');
    if (!(await call('/joined?at=1')).seen) bad.push('ไม่ได้บันทึกว่าเห็นแล้ว'); await start(); await sleep(6000); if (find(dump(), '#updates')) bad.push('ขึ้นซ้ำ'); shot('u-after');
    const { job } = await call('/joined?at=1&again=1'); await start(); await see('#updates-try', 20e3); await tap('#updates-try'); await see('#updates-job-0-0'); await sleep(700); shot('u-jobs'); sh('input keyevent 4'); await see('#updates-ok'); await tap('#updates-try'); await see('#updates-job-0-0'); await tap('#updates-job-0-0'); await sleep(3500); shot('u-job');
    const words = dump().match(/<node [^>]*resource-id="composer"[^>]*>/)?.[0].match(/ text="([^"]*)"/)?.[1] ?? ''; const heads = [job?.say?.th, job?.say?.en].filter(Boolean).map(x => x.slice(0, 20)); if (job?.href ? !find(dump(), '#web-close') : !heads.some(h => words.includes(h))) bad.push(job?.href ? 'ไม่ได้เปิดหน้าของงาน' : 'ข้อความของงานไม่อยู่ในช่องพิมพ์: ' + words.slice(0, 80)); if (find(dump(), '#updates')) bad.push('เลือกงานแล้วแผ่นไม่ปิด');
  } finally { await call('/joined'); }
  note('อัปเดตของ Kyber: แผ่นขึ้นครั้งเดียวพร้อมเลขเวอร์ชัน เลือกงานแล้วข้อความรอในช่องพิมพ์', !bad.length, bad.join(' · '));
}
