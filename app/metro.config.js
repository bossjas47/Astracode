// โค้ดของหน้าจอหนึ่งเริ่มทำงานเมื่อถูกใช้ครั้งแรก ไม่ใช่ทั้งหมดตอนเปิดแอป (inlineRequires · ค่าเริ่มต้นของ Expo คือปิด)
// โมดูลที่ต้องทำงานตั้งแต่เปิดแอปให้ import แบบไม่รับค่า: import './x'
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname), usual = config.transformer.getTransformOptions;
config.transformer.getTransformOptions = async (...a) => { const o = await usual(...a); return { ...o, transform: { ...o.transform, inlineRequires: true } }; };
module.exports = config;
