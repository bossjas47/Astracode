import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';
import { Stats } from '@/core/stats';
import { prefs } from './prefs';
import { session } from './session';
import Storage from './storage';

export const stats = new Stats({ get: () => Storage.getItemSync('stats'), set: v => Storage.setItemSync('stats', v) }, () => prefs.get('stats') !== false);
const ver = `${Constants.expoConfig?.version ?? '0.0.0'} (${Platform.OS === 'ios' ? Constants.expoConfig?.ios?.buildNumber ?? 1 : Constants.expoConfig?.android?.versionCode ?? 1})`, os = `${Platform.OS} ${parseInt(String(Platform.Version), 10)}`; // Android = เลข API
const flush = () => { if (session.state.at === 'in') void stats.flush(n => session.api('/api/app/stats', { body: { ver, os, ...n } })); };
/** เรียกครั้งเดียวที่รากของแอป */
export function count(): () => void {
  if (Platform.OS === 'web') return () => {};
  stats.start();
  const a = AppState.addEventListener('change', s => { if (s === 'active') { stats.front(true); flush(); } else if (s === 'background') stats.front(false); }), off = session.subscribe(flush);
  flush();
  return () => { a.remove(); off(); };
}
