import Storage from '@/ui/storage';
import { LAB } from './flag';

/** ถอดของบนจอแรกทีละอย่างเพื่อหาว่าอะไรทำให้ภาพแรกขึ้นช้า (gate.mjs สั่งผ่านลิงก์ lab?bare=…) · build ของลูกค้าว่างเสมอ */
export const bare: ReadonlySet<string> = new Set(LAB ? (Storage.getItemSync('bare') ?? '').split('.').filter(Boolean) : []);
export const strip = (v: string): void => { if (LAB) Storage.setItemSync('bare', v); };
