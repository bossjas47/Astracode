import { BASE } from '@/core/api';
import { isShare } from '@/core/shared';
import { arrived } from '@/ui/share';

/** ลิงก์จากนอกแอป · หน้ารับตั๋วล็อกอินเปิดได้ทาง App Links (https ที่ผูกกับลายเซ็นแอป) เท่านั้น แอปอื่นส่งมาทาง scheme ไม่ได้ */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (isShare(path)) { if (initial) return '/'; arrived(); return ''; } // แอปเปิดอยู่แล้ว: ไม่เปิดหน้าใหม่ซ้อน หน้าแชตมารับเอง
  return /^[^?#]*app\/return/i.test(path) && !path.startsWith(BASE + '/app/return?') ? '/' : path;
}
