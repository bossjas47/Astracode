import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { L } from '@/i18n';
import { Button, Pet, Txt } from './bits';
import { lockedOut } from './lock';
import { prefs } from './prefs';
import { useTheme } from './theme';
import { usePref } from './usePref';

const AWAY = 60e3;
/** ล็อกแอป: ปิดทับทั้งจอตอนเปิดแอป และเมื่อกลับมาหลังออกไปเกินหนึ่งนาที */
export function Gate({ onShut }: { onShut: (shut: boolean) => void }) {
  const on = usePref('lock') === true, { c } = useTheme(), [shut, set] = useState(() => prefs.get('lock') === true), left = useRef(0), asking = useRef(false);
  const ask = async () => { if (asking.current) return; asking.current = true; try { if (!await lockedOut(L('Unlock Kyber', 'ปลดล็อก Kyber'))) set(false); } finally { asking.current = false; } };
  useEffect(() => { if (shut) void ask(); }, []);
  useEffect(() => { if (!on) return set(false); const a = AppState.addEventListener('change', s => { if (s === 'background') left.current = Date.now(); else if (s === 'active' && left.current && !asking.current) { const gone = Date.now() - left.current; left.current = 0; if (gone > AWAY) { set(true); void ask(); } } }); return () => a.remove(); }, [on]);
  const down = on && shut;
  useEffect(() => { onShut(down); if (down) Keyboard.dismiss(); return () => onShut(false); }, [down, onShut]); // ของข้างใต้ต้องพิมพ์ใส่ไม่ได้ และโปรแกรมอ่านจอต้องไม่อ่าน (_layout.tsx)
  useEffect(() => { if (!down) return; const b = BackHandler.addEventListener('hardwareBackPress', () => { BackHandler.exitApp(); return true; }); return () => b.remove(); }, [down]);
  if (!down) return null;
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: c.ground, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }]} accessibilityViewIsModal><Pet size={110} mood="sleep" /><Txt kind="head">{L('Kyber is locked', 'Kyber ล็อกอยู่')}</Txt><Button main title={L('Unlock', 'ปลดล็อก')} icon="lock" onPress={() => void ask()} testID="unlock" /></View>;
}
