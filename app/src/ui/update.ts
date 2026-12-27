import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import { BASE } from '@/core/api';
import { L } from '@/i18n';
import { kyber } from './kyber';
import { confirm } from './overlay';
import Storage from './storage';

const mine = Constants.expoConfig?.android?.versionCode ?? 0, AGAIN = 12 * 3600e3;
/** รุ่นทดลอง (app.yml สั่งด้วยมือ) ตามรุ่นทดลองที่ใหม่กว่า จนกว่าตัวจริงจะใหม่กว่า */
export const BETA = process.env.EXPO_PUBLIC_BETA === '1';
/** APK จากเว็บเราไม่มีร้านคอยอัปเดตให้: ถามเลขรุ่นไม่เกินครึ่งวันครั้ง ชวนครั้งเดียวต่อรุ่น */
export async function offerUpdate(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const [at, told] = (Storage.getItemSync('update') ?? '0:0').split(':').map(Number) as [number, number];
  if (Date.now() - at < AGAIN) return;
  const build = (path: string) => kyber.api<{ build: number | null }>(path).then(r => r.build ?? 0, () => 0), [real, trial] = await Promise.all([build('/api/app/android'), BETA ? build('/api/app/beta') : 0]);
  if (!real && !trial) return;
  const to = real > mine ? { build: real, path: '/download/android' } : { build: trial, path: '/download/android-beta' }, next = to.build > mine && to.build !== told;
  Storage.setItemSync('update', `${Date.now()}:${next ? to.build : told}`);
  if (next && await confirm({ title: L('A new version is ready', 'มีแอปเวอร์ชันใหม่'), text: L('It is installed over this one. Your chats and login stay.', 'ติดตั้งทับตัวนี้ได้เลย แชตและการล็อกอินยังอยู่'), ok: L('Download', 'ดาวน์โหลด') })) await Linking.openURL(BASE + to.path).catch(() => {});
}
