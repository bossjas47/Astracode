import { useSyncExternalStore } from 'react';
import { until as untilOf } from '@/core/limits';
import { prefs } from '@/ui/prefs';
import type { Lang } from '@/core/steps';

// อังกฤษเป็นหลัก มีไทย · ข้อความเขียนสองภาษาตรงที่ใช้: L('English', 'ไทย') เหมือน L4 ของเว็บ
export const lang = (): Lang => prefs.get('lang') ?? 'en';
export const L = (en: string, th: string): string => lang() === 'th' ? th : en;
export const useLang = (): Lang => useSyncExternalStore(prefs.subscribe, lang, lang);
const locale = () => lang() === 'th' ? 'th-TH' : 'en-GB';
export { baht } from '@/core/limits';
export const time = (t: number) => new Date(t).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const day = (t: number) => new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
/** อีกนานเท่าไร: "3 h", "2 วัน" */
export const until = (t: number): string => untilOf(t, lang());
