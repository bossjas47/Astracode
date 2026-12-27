// หน้าตัวอย่างในเบราว์เซอร์ (npm run web) กับเซิร์ฟเวอร์ทดสอบ tools/dev.mjs เท่านั้น · ไฟล์นี้ไม่เข้าแอปที่ปล่อย: Metro เลือก .web.ts เฉพาะตอนทำหน้าเว็บ
import { useSyncExternalStore } from 'react';
import type { Fetch } from '@/core/api';
import { Session } from '@/core/session';

const token = new URLSearchParams(location.search).get('token');
if (token) localStorage.setItem('login', JSON.stringify({ token, user: { id: 1, email: 'test@kyber.test' } }));
export const session = new Session({
  fetch: ((u: string, i: RequestInit) => fetch(u, i)) as unknown as Fetch,
  store: { get: async k => localStorage.getItem(k), set: async (k, v) => localStorage.setItem(k, v), del: async k => localStorage.removeItem(k) },
  random: n => 'a'.repeat(n * 2), sha256: async () => 'a'.repeat(64), open: async url => window.open(url), name: 'Browser', upgrade: false, lang: 'en', push: async () => null,
});
export const useSession = () => useSyncExternalStore(session.subscribe, session.snapshot);
