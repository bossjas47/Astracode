import type { Db } from '@/core/cache';
// หน้าตัวอย่างในเบราว์เซอร์: จำเฉพาะค่าเดี่ยว ๆ (ร่างข้อความ) ในหน่วยความจำ ไม่มีที่เก็บแชต
const kv = new Map<string, string>();
export const openDb = (_user: number): Db => ({
  exec: async () => {},
  run: async (sql: string, a: unknown[] = []) => { if (/^INSERT INTO kv/.test(sql)) kv.set(String(a[0]), String(a[1])); else if (/^DELETE FROM kv WHERE/.test(sql)) kv.delete(String(a[0])); },
  all: async <T>(sql: string, a: unknown[] = []) => (/^SELECT v FROM kv/.test(sql) && kv.has(String(a[0])) ? [{ v: kv.get(String(a[0])) }] : []) as T[],
});
export const wipeDb = async (_db: Db): Promise<void> => kv.clear();
