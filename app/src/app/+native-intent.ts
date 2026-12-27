import { enters } from '@/core/links';
import { isShare } from '@/core/shared';
import { LAB } from '@/lab/flag';
import { arrived } from '@/ui/share';

/** ลิงก์จากนอกแอป: รับเฉพาะที่อยู่ในรายการ (core/links.ts) อย่างอื่นแค่เปิดแอปขึ้นมา · แอปและเว็บไหนก็เรียก scheme ของเราได้ */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (enters(path, LAB)) return path;
  if (!initial && isShare(path)) arrived();
  return initial ? '/' : ''; // แอปเปิดอยู่แล้ว: ไม่เปิดหน้าใหม่ซ้อน หน้าแชตมารับของที่แชร์เอง
}
