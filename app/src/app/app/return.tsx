import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BASE } from '@/core/api';
import { session } from '@/ui/session';

/** ปลายทางของการล็อกอิน (https://kyber.hypatir.dev/app/return) · แลกตั๋วแล้วกลับหน้าแรก */
export default function Return() {
  const { t, s } = useLocalSearchParams<{ t?: string; s?: string }>(), [done, setDone] = useState(false);
  useEffect(() => { void session.handle(`${BASE}/app/return?t=${t}&s=${s}`).finally(() => setDone(true)); }, [t, s]);
  return done ? <Redirect href="/" /> : null;
}
