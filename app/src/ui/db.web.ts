import type { Db } from '@/core/cache';
// หน้าตัวอย่างในเบราว์เซอร์ไม่มีที่เก็บแชต
export const openDb = (_user: number): Db => ({ exec: async () => {}, run: async () => {}, all: async () => [] });
export const wipeDb = async (_db: Db): Promise<void> => {};
