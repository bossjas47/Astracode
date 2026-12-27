import Storage from 'expo-sqlite/kv-store';

/** ที่เก็บค่าตั้งแบบอ่านได้ทันที · เบราว์เซอร์ (หน้าตัวอย่าง) ใช้ storage.web.ts */
export default Storage as { getItemSync(k: string): string | null; setItemSync(k: string, v: string): void };
