// ตรวจไฟล์อัปเดตกับค่าที่เซิร์ฟเวอร์ Kyber ยืนยัน ก่อนให้ติดตั้ง
// ไฟล์อัปเดตอยู่ที่ GitHub Release และยังไม่ได้เซ็นรับรอง: ถ้ามีคนเปลี่ยนไฟล์ใน Release ได้ แอปจะติดตั้งโค้ดของเขาเอง
// → workflow เขียนรุ่น + sha512 ของไฟล์ที่ build จริงลงฐานข้อมูลของเว็บ (คนละระบบกับ Release) แอปติดตั้งเฉพาะไฟล์ที่ตรงกัน · ตรวจไม่ได้ = ไม่ติดตั้ง รอรอบถัดไป
const crypto = require('crypto'), fs = require('fs');
const sha512 = file => new Promise((ok, no) => { const h = crypto.createHash('sha512'); fs.createReadStream(file).on('data', d => h.update(d)).on('end', () => ok(h.digest('base64'))).on('error', no); });
async function pinOk(info, { site, fetchFn = fetch, platform = process.platform } = {}) {
  try {
    const r = await fetchFn(site + '/api/desktop/pin', { signal: AbortSignal.timeout(15e3) }); if (!r.ok) return false;
    const p = (await r.json())?.[{ win32: 'win', linux: 'linux' }[platform]];
    return !!p?.sha512 && !!info?.downloadedFile && p.version === info.version && p.sha512 === await sha512(info.downloadedFile);
  } catch { return false; }
}
module.exports = { pinOk, sha512 };
