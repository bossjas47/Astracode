import Storage from '@/ui/storage';
import { LAB } from './flag';
/** build ทดสอบ: วาดหน้าเว็บด้วย CPU เพราะการ์ดจอจำลองของ emulator ปิดตัวเองเมื่อวาดหน้าเว็บของเรา · ตั้งด้วย dev.hypatir.kyber://lab?softweb=1 (tools/pages.mjs) */
export const softWeb = (): boolean => LAB && Storage.getItemSync('labSoftWeb') === '1';
export const setSoftWeb = (on: boolean): void => { if (LAB) Storage.setItemSync('labSoftWeb', on ? '1' : '0'); };
