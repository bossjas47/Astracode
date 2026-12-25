import { Link } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { L, lang } from '@/i18n';
import { LAB } from '@/lab/flag';
import { Button, LightField, Pet, Press, Txt } from './bits';
import { prefs } from './prefs';
import { session } from './session';
import { useTheme } from './theme';

/** เข้าสู่ระบบในเบราว์เซอร์ของเครื่อง: อีเมล Google LINE และ 2FA ใช้ได้ทุกแบบ */
export function Login({ error }: { error?: string }) {
  const { c } = useTheme(), { width: w, height: h } = useWindowDimensions(), inset = useSafeAreaInsets(), [busy, wait] = useState(false), [stuck, setStuck] = useState(false);
  const go = () => { wait(true); setStuck(false); void session.login().catch(e => { if (LAB) console.log('KYBER_LAB ' + JSON.stringify({ at: 'login-failed', why: String(e).slice(0, 120) })); setStuck(true); }).finally(() => wait(false)); };
  return (
    <View style={{ flex: 1, backgroundColor: c.ground }}>
      <LightField w={w} h={h} dock={inset.bottom + 60} effort="high" />
      <View style={{ position: 'absolute', top: inset.top + 6, right: 10 }}><Press label={L('Switch to Thai', 'เปลี่ยนเป็นภาษาอังกฤษ')} onPress={() => prefs.set('lang', lang() === 'th' ? 'en' : 'th')} testID="lang" style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 14, justifyContent: 'center' }}><Txt kind="label" tone="body">{lang() === 'th' ? 'English' : 'ไทย'}</Txt></Press></View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingBottom: h * 0.24, gap: 8 }}>
        <Pet size={128} mood={error ? 'fail' : 'idle'} />
        <Txt kind="start" accessibilityRole="header">Kyber</Txt>
        <Txt tone="body" style={{ textAlign: 'center' }}>{L('Many AI models in one place. Send a question, lock your phone, and get a notice when the answer is ready.', 'หลายโมเดล AI ในที่เดียว ส่งคำถามแล้วล็อกจอได้ คำตอบเสร็จแล้วแจ้งให้')}</Txt>
        {stuck && <Txt kind="small" tone="red" style={{ textAlign: 'center' }} accessibilityLiveRegion="assertive">{L('The phone browser could not be opened. Turn on a browser such as Chrome, then try again.', 'เปิดเบราว์เซอร์ของเครื่องไม่ได้ เปิดใช้เบราว์เซอร์ เช่น Chrome แล้วลองใหม่')}</Txt>}
        {error && !stuck && <Txt kind="small" tone="red" style={{ textAlign: 'center' }} accessibilityLiveRegion="assertive">{error === 'offline' ? L('No connection. Try again.', 'ต่อเน็ตไม่ได้ ลองใหม่') : L('The login link had expired. Try again.', 'ลิงก์ล็อกอินหมดอายุแล้ว ลองใหม่อีกครั้ง')}</Txt>}
      </View>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: inset.bottom + 16, paddingHorizontal: 16, alignItems: 'center' }}><View style={{ width: '100%', maxWidth: 520, gap: 8 }}>
        <Button main title={L('Log in', 'เข้าสู่ระบบ')} busy={busy} onPress={go} testID="login" style={{ minHeight: 56 }} />
        {LAB && <Link href="/lab" style={{ minHeight: 44, textAlign: 'center', color: c.ink }}>Open the streaming test</Link>}
      </View></View>
    </View>
  );
}
