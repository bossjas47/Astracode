import * as Crypto from 'expo-crypto';
import Constants from 'expo-constants';
import { getDevicePushTokenAsync } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { fetch } from 'expo/fetch';
import { useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';
import type { Fetch } from '@/core/api';
import { Session } from '@/core/session';
import { LAB } from '@/lab/flag';

/** โทเคน FCM ของเครื่อง (Android ไม่ต้องขอสิทธิ์) · รอไม่เกิน 4 วินาที เครื่องที่ไม่มีบริการของ Google ต้องล็อกอินได้ */
const push = async () => Platform.OS !== 'android' ? null : Promise.race([getDevicePushTokenAsync().then(t => typeof t.data === 'string' ? t.data : null), new Promise<null>(r => setTimeout(() => r(null), 4000))]);

const hex = (b: Uint8Array) => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');

/** การล็อกอินของแอป มีตัวเดียวทั้งแอป */
export const session = new Session({
  fetch: fetch as unknown as Fetch,
  store: { get: k => SecureStore.getItemAsync(k), set: (k, v) => SecureStore.setItemAsync(k, v), del: k => SecureStore.deleteItemAsync(k) },
  random: n => hex(Crypto.getRandomValues(new Uint8Array(n))),
  sha256: s => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, s),
  open: url => WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url)), // เครื่องที่ไม่มี Custom Tabs: เปิดในเบราว์เซอร์ธรรมดา
  name: Constants.deviceName ?? '',
  upgrade: Platform.OS === 'android',
  lang: Intl.DateTimeFormat().resolvedOptions().locale.startsWith('th') ? 'th' : 'en',
  push,
});
if (LAB) session.subscribe(() => console.log('KYBER_LAB ' + JSON.stringify({ at: 'session', state: session.state.at, ...('error' in session.state ? { error: session.state.error } : {}) }))); // ไม่มีโทเคนหรืออีเมล

export const useSession = () => useSyncExternalStore(session.subscribe, session.snapshot);
