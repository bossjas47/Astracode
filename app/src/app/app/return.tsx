import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BASE } from '@/core/api';
import { session } from '@/ui/session';

/** ปลายทางของการล็อกอิน (https://kyber.hypatir.dev/app/return) · แลกตั๋วแล้วกลับหน้าแรก */
export default function Return() {
  const { t, s } = useLocalSearchParams<{ t?: string; s?: string }>(), [done, setDone] = useState(false);
  useEffect(() => { void session.handle(`${BASE}/app/return?t=${t}&s=${s}`).finally(() => setDone(true)); }, [t, s]);
  useEffect(() => { if (!done) return; if (router.canDismiss()) router.dismissTo('/'); else router.replace('/'); }, [done]); // แอปที่เปิดค้างไว้มีหน้าแรกอยู่ข้างใต้แล้ว: กลับไปหาตัวเดิม ไม่ซ้อนอีกหน้า
  return null;
}
