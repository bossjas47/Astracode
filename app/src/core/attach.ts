/** ไฟล์แนบที่เครื่องมืองานเอกสารต้องใช้ต้นฉบับ และรูปสินค้าที่ต้องส่งละเอียดกว่าปกติ · กติกาเดียวกับ public/chat.js (ORIG_MAX, FORM_ASK, WORD_ASK, PDF_ASK, SHOP_SAY) มีเทสต์เทียบ */
export const ORIG_MAX = 6e6, PDF_MAX = 20e6;
const FORM_ASK = /กรอก|แบบฟอร์ม|ฟอร์ม|\bfill\b|\bforms?\b/i;
const WORD_ASK = /แก้|ตรวจ|ปรับ|เพิ่ม|ตัด|ลบ|เปลี่ยน|แทน|รีวิว|คอมเมน|ความเห็น|พิสูจน์อักษร|เกลา|คำผิด|\b(?:edit|fix|correct|revise|review|proof ?read|comments?|track(?:ed)?|redline|rewrite|reword|change|replace|insert|remove|delete|improve|polish)\b/i;
const PDF_ASK = /รวม|แยก|แบ่ง|ตัด|ลบ|หมุน|กลับหัว|เรียง|สลับ|จัดหน้า|ลดขนาด|บีบ|ย่อ|เล็กลง|ใหญ่(?:ไป|เกิน)|ปิดบัง|ปกปิด|เซ็?นเซอร์|ถมดำ|ข้อมูลส่วนตัว|เลขบัตร|\b(?:merge|combine|join|split|extract|rotate|turn|reorder|remove|delete|compress|shrink|smaller|reduce|too (?:big|large)|redact|censor|anonymi[sz]e|black ?out|personal (?:data|info\w*)|pdpa)\b/i;
const SHOP_SAY = /พื้นหลัง|พื้น\s?ขาว|ไดคัท|(?:รูป|ภาพ)สินค้า|ลงขาย|shopee|lazada|ช้อปปี้|ลาซาด้า|tiktok shop|background|cut ?out|product (?:photo|picture|image|shot)/i;
/** ผู้ใช้สั่งให้กรอกฟอร์มไหม · ไฟล์ที่ยังไม่ได้เก็บต้นฉบับต้องส่งขึ้นไปก่อน ไม่งั้นเครื่องมือกรอกลงไฟล์จริงไม่ได้ */
export const wantsForm = (said: string): boolean => FORM_ASK.test(said);
/** ไฟล์ชื่อนี้ต้องมีต้นฉบับไหมเมื่อผู้ใช้สั่งแบบนี้: กรอกฟอร์ม แก้ใน Word จัดการ PDF */
export const wantsFile = (name: string, said: string): boolean => wantsForm(said) || (/\.pdf$/i.test(name) ? PDF_ASK : WORD_ASK).test(said);
export const wantsShop = (said: string): boolean => SHOP_SAY.test(said);
export const isForm = (name: string): boolean => /\.(pdf|docx)$/i.test(name);
export const keepMax = (name: string): number => (/\.pdf$/i.test(name) ? PDF_MAX : ORIG_MAX);
/** บรรทัดที่บอก AI ว่าเก็บต้นฉบับไว้แล้ว (หน้าเว็บที่ถอดไฟล์เติมให้) */
export const kept = (text: string): boolean => /^(?:\[[^\n]*\]\n)*\[ไฟล์ต้นฉบับ /.test(text);
