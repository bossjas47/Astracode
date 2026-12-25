import { useSyncExternalStore } from 'react';
import { prefs } from '@/ui/prefs';
import type { Lang } from '@/core/steps';

// อังกฤษเป็นหลัก มีไทย · ข้อความเขียนสองภาษาตรงที่ใช้: L('English', 'ไทย') เหมือน L4 ของเว็บ
export const lang = (): Lang => prefs.get('lang') ?? 'en';
export const L = (en: string, th: string): string => lang() === 'th' ? th : en;
export const useLang = (): Lang => useSyncExternalStore(prefs.subscribe, lang, lang);
const locale = () => lang() === 'th' ? 'th-TH' : 'en-GB';
export const baht = (n: number) => '฿' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
export const time = (t: number) => new Date(t).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const day = (t: number) => new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
/** อีกนานเท่าไร: "3 h", "2 วัน" */
export const until = (t: number, now = Date.now()) => { const m = Math.max(1, Math.round((t - now) / 60e3)), h = Math.round(m / 60); return m < 60 ? L(`${m} min`, `${m} นาที`) : h < 48 ? L(`${h} h`, `${h} ชม.`) : L(`${Math.round(h / 24)} days`, `${Math.round(h / 24)} วัน`); };
