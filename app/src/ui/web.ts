import { router } from 'expo-router';
/** ส่วนของเว็บที่เปิดด้วยปุ่มในหน้า ไม่มีที่อยู่ของตัวเอง: แอปสั่งเปิดให้หลังหน้าโหลดเสร็จ · เฉพาะรายการนี้ ไม่รับโค้ดจากที่อื่น */
export const RUN = {
  connectors: "openConnectors('connectors', 'mine')", skills: "openConnectors('skills')", tools: "openConnectors('tools')", upscale: "toolAct('ups')", export: "toolAct('exp')", artifacts: 'artsSheet()', spaces: 'spacesSheet()', settings: 'settingsSheet()',
} as const;
export type Run = keyof typeof RUN;
/** เปิดหน้าเว็บของเราในแอปแบบล็อกอินแล้ว (หน้าจอ src/app/web.tsx) */
export const openWeb = (path: string, title = 'Kyber', run?: Run) => router.push({ pathname: '/web', params: { path, title, ...(run ? { run } : {}) } });
