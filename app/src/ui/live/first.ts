import { useEffect, useState } from 'react';

/** ภาพแรกหลังเปิดแอปต้องมีแค่ช่องพิมพ์กับตัวหนังสือ: ของที่ GPU ต้องเตรียมตัวเพิ่ม (แสง ผลึก) มาในภาพถัดไป ไม่งั้นทั้งจอรอพร้อมกัน
 * บน emulator ตัววาดหนึ่งชนิดเตรียมราว 70 ms (gate.mjs only=trace บอกว่าใช้ชนิดไหนบ้าง) จอแรกจึงเลี่ยงวงกลมแท้ (มุม 22.9 แทน 23), ความโปร่งทั้งชิ้น และการตัดมุม */
let shown = false;
export function useShown(): boolean {
  const [on, set] = useState(shown);
  useEffect(() => { if (on) return; let next = 0; const first = requestAnimationFrame(() => { next = requestAnimationFrame(() => { shown = true; set(true); }); }); return () => { cancelAnimationFrame(first); cancelAnimationFrame(next); }; }, [on]);
  return on;
}
