// ไอคอนแอป หน้าเปิด และไอคอนแจ้งเตือน จากโลโก้ผลึกตัวเดียวกับเว็บ (astracode/tools/logo.mjs อ่านรูปและสีจาก public/dots.js) → assets/*.png
// รันซ้ำเมื่อเว็บเปลี่ยนโลโก้: node tools/icons.mjs (ต้องมี Playwright)
import { createRequire } from 'node:module';
import { dots, tight, TILE } from '../../astracode/tools/logo.mjs';

const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), b = await chromium.launch(), p = await b.newPage();
const art = (inner, box = 512, back = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}" width="1024" height="1024">${back ? `<rect width="${box}" height="${box}" fill="${back}"/>` : ''}${inner}</svg>`;
const SAFE = 17; // ใหญ่สุดที่ทุกมุมของผลึกอยู่ในวงกลม 66 จาก 108 ส่วน ซึ่ง Android ทุกยี่ห้อไม่ตัด (เกิน 17.4 มุมล่างหลุดวง)
const FILES = {
  icon: art(dots(21), 512, TILE), // iOS และเครื่องที่ไม่มีไอคอนแบบปรับรูปทรง ระบบตัดมุมเอง
  'adaptive-foreground': art(dots(SAFE)),
  'adaptive-monochrome': art(dots(SAFE, { mono: '#ffffff' })),
  'splash-icon': art(dots(29, { glow: false })), 'splash-icon-dark': art(dots(29)),
  notification: art(tight('#ffffff'), 16), // Android ย่อเหลือ 24dp ใช้แต่รูปร่าง: จุดชิดกันจึงคม
};
for (const [name, svg] of Object.entries(FILES)) { await p.setViewportSize({ width: 1024, height: 1024 }); await p.setContent(`<body style="margin:0;background:transparent">${svg}`); await p.screenshot({ path: new URL(`../assets/${name}.png`, import.meta.url).pathname, omitBackground: true }); }
await b.close(); console.log(Object.keys(FILES).length, 'ไฟล์');
