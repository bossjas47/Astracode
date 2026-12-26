import { useEffect, useState } from 'react';

/** ภาพแรกหลังเปิดแอปต้องมีแค่ช่องพิมพ์กับตัวหนังสือ: ของที่ GPU ต้องเตรียมตัวเพิ่ม (แสง ผลึก) มาในภาพถัดไป ไม่งั้นทั้งจอรอพร้อมกัน (วัดด้วย gate.mjs "เปิดซ้ำ") */
let shown = false;
export function useShown(): boolean {
  const [on, set] = useState(shown);
  useEffect(() => { if (on) return; let next = 0; const first = requestAnimationFrame(() => { next = requestAnimationFrame(() => { shown = true; set(true); }); }); return () => { cancelAnimationFrame(first); cancelAnimationFrame(next); }; }, [on]);
  return on;
}
