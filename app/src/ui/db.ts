import * as SQLite from 'expo-sqlite';
import type { Db } from '@/core/cache';

const nameOf = (user: number) => `kyber-${user}.db`;
/** ฐานข้อมูลในเครื่องของผู้ใช้หนึ่งคน (ไม่ขึ้นข้อมูลสำรองของ Google: allowBackup=false) */
export function openDb(user: number): Db {
  const ready = SQLite.openDatabaseAsync(nameOf(user));
  return { exec: async s => (await ready).execAsync(s), run: async (s, a) => (await ready).runAsync(s, a), all: async <T>(s: string, a: (string | number | null)[] = []) => (await ready).getAllAsync<T>(s, a) };
}
/** ออกจากระบบ: ไม่เหลือแชตในเครื่อง · ไฟล์ยังเปิดอยู่จึงล้างตารางแทนการลบไฟล์ */
export async function wipeDb(db: Db): Promise<void> { await db.exec('DELETE FROM chats; DELETE FROM bodies; DELETE FROM kv; VACUUM;').catch(() => {}); }
