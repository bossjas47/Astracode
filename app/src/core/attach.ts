/** ไฟล์แนบที่เครื่องมืองานเอกสารต้องใช้ต้นฉบับ และรูปสินค้าที่ต้องส่งละเอียดกว่าปกติ · กติกาเดียวกับ public/chat.js (ORIG_MAX, FORM_ASK, SHOP_SAY) มีเทสต์เทียบ */
export const ORIG_MAX = 6e6;
const FORM_ASK = /กรอก|แบบฟอร์ม|ฟอร์ม|\bfill\b|\bforms?\b/i;
const SHOP_SAY = /พื้นหลัง|พื้น\s?ขาว|ไดคัท|(?:รูป|ภาพ)สินค้า|ลงขาย|shopee|lazada|ช้อปปี้|ลาซาด้า|tiktok shop|background|cut ?out|product (?:photo|picture|image|shot)/i;
/** ผู้ใช้สั่งให้กรอกฟอร์มไหม · ไฟล์ที่ยังไม่ได้เก็บต้นฉบับต้องส่งขึ้นไปก่อน ไม่งั้นเครื่องมือกรอกลงไฟล์จริงไม่ได้ */
export const wantsForm = (said: string): boolean => FORM_ASK.test(said);
export const wantsShop = (said: string): boolean => SHOP_SAY.test(said);
export const isForm = (name: string): boolean => /\.(pdf|docx)$/i.test(name);
/** บรรทัดที่บอก AI ว่าเก็บต้นฉบับไว้แล้ว (หน้าเว็บที่ถอดไฟล์เติมให้) */
export const kept = (text: string): boolean => /^(?:\[[^\n]*\]\n)*\[ไฟล์ต้นฉบับ /.test(text);
