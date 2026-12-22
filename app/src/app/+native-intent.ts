import { BASE } from '@/core/api';

/** ลิงก์จากนอกแอป · หน้ารับตั๋วล็อกอินเปิดได้ทาง App Links (https ที่ผูกกับลายเซ็นแอป) เท่านั้น แอปอื่นส่งมาทาง scheme ไม่ได้ */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return /^[^?#]*app\/return/i.test(path) && !path.startsWith(BASE + '/app/return?') ? '/' : path;
}
